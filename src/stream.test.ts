import { describe, expect, it, vi } from "vitest";
import { readSeedAudio } from "./stream";

const audio = JSON.stringify({ code: 0, data: "AP8Q", message: "你好" });
const finish = JSON.stringify({ code: 20000000, data: null });
const signal = () => new AbortController().signal;

function response(text: string, chunkSize: number) {
  const bytes = new TextEncoder().encode(text);
  let offset = 0;
  return new Response(
    new ReadableStream({
      pull(controller) {
        if (offset >= bytes.length) return controller.close();
        controller.enqueue(bytes.slice(offset, offset + chunkSize));
        offset += chunkSize;
      },
    })
  );
}

describe("Seed HTTP 流式音频的终态与分片边界", () => {
  it.each([1, 7, 4096])("跨 %i 字节分片、中文和 CRLF，逐事件解码后拼接", async chunkSize => {
    const result = await readSeedAudio(
      response(`\r\n${audio}\r\n${audio}\n${finish}`, chunkSize),
      signal()
    );
    expect(result).toEqual(new Uint8Array([0, 255, 16, 0, 255, 16]));
  });

  it("有音频但未收到成功终态时拒绝返回半截结果", async () => {
    await expect(readSeedAudio(response(`${audio}\n`, 11), signal())).rejects.toThrow("音频不完整");
  });

  it("收到成功终态后立即释放连接，无需等待远端关闭", async () => {
    const cancel = vi.fn();
    const res = new Response(
      new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode(`${audio}\n${finish}\n`));
        },
        cancel,
      })
    );
    await expect(readSeedAudio(res, signal())).resolves.toEqual(new Uint8Array([0, 255, 16]));
    expect(cancel).toHaveBeenCalledOnce();
    expect(res.body?.locked).toBe(false);
  });

  it("服务端后续报错时丢弃已有音频，错误不回显远端正文", async () => {
    const error = JSON.stringify({ code: 45000000, message: "机密请求和凭据" });
    await expect(readSeedAudio(response(`${audio}\n${error}\n`, 13), signal())).rejects.toThrow(
      "豆包语音合成失败（45000000）"
    );
    await expect(readSeedAudio(response(`${error}\n`, 4096), signal())).rejects.not.toThrow(
      "机密请求和凭据"
    );
  });

  it.each([
    ["不是 JSON\n", "无效的 JSON"],
    ['{"data":"AP8Q"}\n', "状态码"],
    ['{"code":0,"data":"%%%"}\n', "音频编码"],
    [`${finish}\n`, "未返回音频"],
  ])("拒绝异常响应：%s", async (text, message) => {
    await expect(readSeedAudio(response(text, 4096), signal())).rejects.toThrow(message);
  });

  it("取消等待中的读取时中止 reader，并返回 AbortError", async () => {
    const cancel = vi.fn();
    const res = new Response(new ReadableStream({ cancel }));
    const controller = new AbortController();
    const pending = readSeedAudio(res, controller.signal);
    const rejected = expect(pending).rejects.toMatchObject({ name: "AbortError" });
    controller.abort();
    await rejected;
    expect(cancel).toHaveBeenCalledOnce();
    expect(res.body?.locked).toBe(false);
  });
});
