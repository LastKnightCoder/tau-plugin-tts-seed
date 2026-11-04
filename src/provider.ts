import { ProviderFieldError, type JsonValue, type TTSInstance } from "@tau/plugins";
import { getSeedVoices, SEED_TTS_BASE_URL, SEED_TTS_MODEL } from "./catalog";
import { synthesizeSeed } from "./synthesis";

export function parseConfig(value: JsonValue) {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new ProviderFieldError("apiKey", "请填写豆包语音 API Key");
  const read = (key: string) => (typeof value[key] === "string" ? value[key].trim() : "");
  const apiKey = read("apiKey");
  if (!apiKey || /[\r\n]/.test(apiKey))
    throw new ProviderFieldError("apiKey", "请填写有效的豆包语音 API Key");
  const baseUrl = read("baseUrl").replace(/\/+$/, "");
  try {
    const url = new URL(baseUrl || SEED_TTS_BASE_URL);
    if (url.protocol !== "https:" || url.username || url.password || url.search || url.hash)
      throw new Error();
  } catch {
    throw new ProviderFieldError("baseUrl", "服务地址须为 HTTPS，且不含账号、查询参数或锚点");
  }
  const customVoiceId = read("customVoiceId");
  if (customVoiceId && !/^[A-Za-z0-9_-]{1,200}$/.test(customVoiceId))
    throw new ProviderFieldError("customVoiceId", "音色 ID 仅支持字母、数字、下划线和连字符");
  return {
    apiKey,
    baseUrl,
    contextText: read("contextText"),
    customVoiceId,
    customVoiceName: read("customVoiceName"),
  };
}

export type SeedConfig = ReturnType<typeof parseConfig>;

export function createSeedInstance(
  fetch: typeof globalThis.fetch,
  value: JsonValue,
  model: string
): TTSInstance {
  const config = parseConfig(value);
  if (model !== SEED_TTS_MODEL) throw new Error("请选择 seed-tts-2.0 语音模型");
  return {
    textInstructions:
      "只输出待朗读的自然语言正文，使用标点控制停顿；不要输出 Markdown、SSML、情绪标签或 <#1.2#> 等停顿标记。语气由账号设置中的语音指令控制。",
    async getVoices(signal) {
      signal.throwIfAborted();
      const voices = getSeedVoices();
      if (config.customVoiceId && !voices.some(voice => voice.id === config.customVoiceId))
        voices.push({
          id: config.customVoiceId,
          name: config.customVoiceName || config.customVoiceId,
          description: "账号配置的 Seed TTS 2.0 音色",
          type: "custom",
        });
      return voices;
    },
    synthesize: (request, signal) => synthesizeSeed(fetch, config, request, signal),
  };
}
