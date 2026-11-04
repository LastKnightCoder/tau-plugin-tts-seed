import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it, vi } from "vitest";
import * as sdk from "@tau/plugins";
import { PluginHost, createMemoryStorage } from "@tau/test-host";
import { evaluatePortablePluginPackage } from "@tau/test-rendering";
import { RendererTTSRegistry } from "@tau/test-registry";
import { openMobilePluginTTS } from "@tau/test-mobile-tts";

const pointer = JSON.parse(readFileSync("dist/tau-build-tau.tts-seed.json", "utf8"));
const directory = path.join("dist", pointer.directory);
const artifact = {
  manifest: JSON.parse(readFileSync(path.join(directory, "manifest.json"), "utf8")),
  code: readFileSync(path.join(directory, "main.js"), "utf8"),
};

for (const platform of ["desktop", "android", "ios"] as const)
  it(`${platform}：实际安装包注册、账号隔离、合成及停用取消`, async () => {
    const environment = {
      platform,
      input: { coarsePointer: platform !== "desktop", finePointer: platform === "desktop" },
    };
    const definition = evaluatePortablePluginPackage(
      artifact,
      { "@tau/plugins": sdk },
      {
        appVersion: "1.0.0",
        profiles: ["web-v1"],
        environment,
      }
    );
    const registry = new RendererTTSRegistry();
    const requests: {
      key: string | null;
      body: {
        req_params: {
          text: string;
          audio_params: Record<string, unknown>;
          additions: string;
        };
      };
      signal?: AbortSignal | null;
    }[] = [];
    let form: sdk.ProviderForm | undefined;
    let markStarted!: () => void;
    const started = new Promise<void>(resolve => {
      markStarted = resolve;
    });
    const cancelBody = vi.fn();
    const host = new PluginHost({
      workspaceId: "seed-tts-validation",
      environment,
      storage: createMemoryStorage(),
      tts: registry,
      settings: {
        register(_context, settings) {
          expect(settings.target).toBe("tts");
          expect(settings.models).toEqual([{ id: "seed-tts-2.0", label: "Seed TTS 2.0" }]);
          form = settings.form;
          if (form) sdk.assertProviderForm(form);
          return { dispose: vi.fn(), open: vi.fn() };
        },
      },
      fetch: async (input, init) => {
        const headers = new Headers(init?.headers);
        expect(String(input)).toBe("https://openspeech.bytedance.com/api/v3/tts/unidirectional");
        expect(headers.get("X-Api-Resource-Id")).toBe("seed-tts-2.0");
        expect(headers.get("X-Api-Request-Id")).toMatch(/^[0-9a-f-]{36}$/);
        const body = JSON.parse(String(init?.body));
        requests.push({ key: headers.get("X-Api-Key"), body, signal: init?.signal });
        if (body.req_params.text === "等待取消") {
          markStarted();
          return new Response(new ReadableStream({ cancel: cancelBody }));
        }
        return new Response('{"code":0,"data":"AP8Q"}\n{"code":20000000,"data":null}\n');
      },
    });
    try {
      host.registerTrusted(definition);
      await host.enable("tau.tts-seed");
      const beforeSave = form?.beforeSave;
      if (!beforeSave) throw new Error("插件没有提供账号保存表单");
      const configA = {
        ...(await beforeSave(
          { apiKey: " fixture-a ", contextText: "温柔朗读" },
          new AbortController().signal
        )),
      };
      const configB = await beforeSave(
        { apiKey: "fixture-b", customVoiceId: "official-new-voice", customVoiceName: "补充声音" },
        new AbortController().signal
      );
      await expect(
        beforeSave({ apiKey: "a", baseUrl: "http://example.test" }, new AbortController().signal)
      ).rejects.toMatchObject({ name: "ProviderFieldError", key: "baseUrl" });

      const open = async (config: sdk.JsonValue, session: string) => {
        if (platform !== "desktop")
          return openMobilePluginTTS(
            { tts: registry },
            { pluginId: "tau.tts-seed", config, modelId: "seed-tts-2.0" }
          );
        const signal = new AbortController().signal;
        const info = await registry.execute(
          { kind: "open", session, pluginId: "tau.tts-seed", config, modelId: "seed-tts-2.0" },
          signal
        );
        return {
          info,
          voices: () => registry.execute({ kind: "voices", session }, signal),
          synthesize: (request: sdk.TTSSynthesizeRequest) =>
            registry.execute({ kind: "synthesize", session, request }, signal),
          dispose: () => registry.execute({ kind: "close", session }, signal),
        };
      };
      const accountA = await open(configA, "a");
      const accountB = await open(configB, "b");
      configA.apiKey = "修改后的凭据";
      expect(accountA.info).toMatchObject({ canClone: false });
      await expect(accountA.voices()).resolves.toContainEqual(
        expect.objectContaining({ id: "zh_female_vv_uranus_bigtts" })
      );
      await expect(accountB.voices()).resolves.toContainEqual(
        expect.objectContaining({ id: "official-new-voice", name: "补充声音" })
      );
      expect(requests).toHaveLength(0);
      for (const account of [accountA, accountB])
        await expect(
          account.synthesize({
            text: "你好",
            voiceId: "zh_female_vv_uranus_bigtts",
            options: { speed: 1.5, volume: 0.5, pitch: -3 },
          })
        ).resolves.toEqual({ audio: new Uint8Array([0, 255, 16]), mime: "audio/mpeg" });
      expect(requests.map(request => request.key)).toEqual(["fixture-a", "fixture-b"]);
      expect(requests[0].body.req_params.audio_params).toMatchObject({
        format: "mp3",
        speech_rate: 50,
        loudness_rate: -50,
      });
      expect(JSON.parse(requests[0].body.req_params.additions)).toEqual({
        context_texts: ["温柔朗读"],
        post_process: { pitch: -3 },
      });

      const pending = accountA.synthesize({
        text: "等待取消",
        voiceId: "zh_female_vv_uranus_bigtts",
      });
      const rejected = expect(pending).rejects.toMatchObject({ name: "AbortError" });
      await started;
      await host.disable("tau.tts-seed");
      await rejected;
      expect(requests.at(-1)?.signal?.aborted).toBe(true);
      expect(cancelBody).toHaveBeenCalledOnce();
      await accountA.dispose();
      await accountB.dispose();
    } finally {
      await host.dispose();
    }
  });
