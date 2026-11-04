const MAX_AUDIO_BYTES = 64 * 1024 * 1024;
const MAX_EVENT_CHARS = 8 * 1024 * 1024;

function serviceError(code: number) {
  const reason =
    code === 40402003
      ? "文本超过服务限制，请缩短后重试"
      : code === 45000000
        ? "请检查音色、资源开通状态、额度与并发限制"
        : code === 55000000
          ? "服务暂时不可用，请稍后重试"
          : "请在豆包语音控制台核对账号、额度和请求参数";
  return new Error(`豆包语音合成失败（${code}），${reason}`);
}

export async function readSeedAudio(response: Response, signal: AbortSignal): Promise<Uint8Array> {
  signal.throwIfAborted();
  if (!response.body) throw new Error("豆包语音未返回响应流");
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks: Uint8Array[] = [];
  let pending = "";
  let audioBytes = 0;
  let finished = false;
  let cancelled = false;
  const cancel = () => {
    cancelled = true;
    void reader.cancel().catch(() => undefined);
  };
  signal.addEventListener("abort", cancel, { once: true });

  const consumeLine = (line: string) => {
    if (!line.trim()) return;
    if (line.length > MAX_EVENT_CHARS) throw new Error("豆包语音响应数据过大");
    let event: unknown;
    try {
      event = JSON.parse(line);
    } catch {
      throw new Error("豆包语音返回了无效的 JSON 数据");
    }
    if (!event || typeof event !== "object" || !("code" in event) || typeof event.code !== "number")
      throw new Error("豆包语音响应缺少有效状态码");
    if (event.code !== 0 && event.code !== 20000000) throw serviceError(event.code);
    if ("data" in event && event.data !== null && event.data !== undefined && event.data !== "") {
      if (typeof event.data !== "string") throw new Error("豆包语音返回了无效的音频数据");
      let binary: string;
      try {
        binary = atob(event.data);
      } catch {
        throw new Error("豆包语音返回了无效的音频编码");
      }
      audioBytes += binary.length;
      if (audioBytes > MAX_AUDIO_BYTES) throw new Error("合成音频过大，请分段生成");
      chunks.push(Uint8Array.from(binary, character => character.charCodeAt(0)));
    }
    finished = event.code === 20000000;
  };

  try {
    signal.throwIfAborted();
    while (!finished) {
      const { value, done } = await reader.read();
      signal.throwIfAborted();
      pending += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let start = 0;
      let newline: number;
      while (!finished && (newline = pending.indexOf("\n", start)) !== -1) {
        consumeLine(pending.slice(start, newline));
        start = newline + 1;
      }
      pending = pending.slice(start);
      if (!finished && pending.length > MAX_EVENT_CHARS) throw new Error("豆包语音响应数据过大");
      if (done) {
        if (!finished && pending.trim()) consumeLine(pending);
        break;
      }
    }
    signal.throwIfAborted();
    if (!finished) throw new Error("豆包语音连接提前结束，音频不完整，请重试");
    if (!audioBytes) throw new Error("豆包语音未返回音频，请检查文本与音色");
    const audio = new Uint8Array(audioBytes);
    let offset = 0;
    for (const chunk of chunks) {
      audio.set(chunk, offset);
      offset += chunk.length;
    }
    return audio;
  } finally {
    signal.removeEventListener("abort", cancel);
    if (!cancelled) await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
