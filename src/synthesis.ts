import type { TTSAudio, TTSSynthesizeRequest } from "@tau/plugins";
import { SEED_TTS_BASE_URL, SEED_TTS_MODEL } from "./catalog";
import type { SeedConfig } from "./provider";
import { readSeedAudio } from "./stream";

const SYNTHESIZE_TIMEOUT_MS = 120_000;

function boundedOption(value: number | undefined, fallback: number, min: number, max: number) {
  if (value === undefined) return fallback;
  if (!Number.isFinite(value)) throw new Error("语音参数必须为有限数字");
  return Math.min(max, Math.max(min, value));
}

export async function synthesizeSeed(
  fetch: typeof globalThis.fetch,
  config: SeedConfig,
  request: TTSSynthesizeRequest,
  signal: AbortSignal
): Promise<TTSAudio> {
  signal.throwIfAborted();
  if (!request.text.trim()) throw new Error("请输入要朗读的文字");
  const voiceId = request.voiceId.trim();
  if (!voiceId) throw new Error("请选择音色");
  const speed = boundedOption(request.options?.speed, 1, 0.5, 2);
  const volume = boundedOption(request.options?.volume, 1, 0.5, 2);
  const pitch = Math.round(boundedOption(request.options?.pitch, 0, -12, 12));
  const additions = {
    ...(config.contextText ? { context_texts: [config.contextText] } : {}),
    ...(pitch ? { post_process: { pitch } } : {}),
  };
  const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(SYNTHESIZE_TIMEOUT_MS)]);
  try {
    const response = await fetch(
      `${config.baseUrl || SEED_TTS_BASE_URL}/api/v3/tts/unidirectional`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Api-Key": config.apiKey,
          "X-Api-Resource-Id": SEED_TTS_MODEL,
          "X-Api-Request-Id": crypto.randomUUID(),
        },
        body: JSON.stringify({
          req_params: {
            text: request.text,
            speaker: voiceId,
            audio_params: {
              format: "mp3",
              sample_rate: 24000,
              speech_rate: Math.round((speed - 1) * 100),
              loudness_rate: Math.round((volume - 1) * 100),
            },
            ...(Object.keys(additions).length ? { additions: JSON.stringify(additions) } : {}),
          },
        }),
        signal: requestSignal,
        redirect: "error",
      }
    );
    requestSignal.throwIfAborted();
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      const reason =
        response.status === 401 || response.status === 403
          ? "请检查 API Key、语音合成 2.0 开通状态及音色授权"
          : response.status === 429
            ? "请求过于频繁或额度不足，请检查控制台后重试"
            : "请检查服务地址与控制台状态后重试";
      throw new Error(`豆包语音请求失败（HTTP ${response.status}），${reason}`);
    }
    return { audio: await readSeedAudio(response, requestSignal), mime: "audio/mpeg" };
  } catch (error) {
    signal.throwIfAborted();
    if (requestSignal.aborted) throw new Error("豆包语音合成超时，请缩短文本后重试");
    if (error instanceof TypeError) throw new Error("连接豆包语音服务失败，请检查网络与服务地址");
    throw error;
  }
}
