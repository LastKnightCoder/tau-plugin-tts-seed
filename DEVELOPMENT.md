# 开发与验证

独立插件仓库：https://github.com/LastKnightCoder/tau-plugin-tts-seed 。依赖正式 npm SDK 0.48.0 与 UI 0.5.0；使用公共 TTS 接口和声明式表单，不依赖 Tau 私有模块，主仓库通过 Git 子模块固定版本。

```sh
pnpm install --frozen-lockfile
pnpm test
pnpm build
```

构建输出 `dist/tau.tts-seed-0.1.0.zip`。产物格式 3，统一声明 desktop、android、ios；最低客户端版本以 manifest.json 为准。该声明表示共用可移植协议，不代替设备验证。

`src/stream.test.ts` 只覆盖流式协议的分片、终态、错误和取消边界，使用合成音频字节，不向官方服务发送请求。另可指定 Tau 源码路径运行实际构建包的宿主集成验证：

```powershell
$env:TAU_HOST_ROOT = "D:\coding\editor"
pnpm exec vitest run --config validation/vitest.host.config.ts
```

宿主验证使用真实 PluginHost、RendererTTSRegistry、包求值器和移动 TTS 会话适配器；厂商服务使用流式响应夹具。它不证明真实账号、Electron 原生网络、Android 或 iOS 真机行为，Electron 网络另行验证。真实密钥只能在客户端账号表单中输入，不写入代码、测试或报告。

## 官方协议依据

调研日期：2026-11-04。当前[HTTP 单向流式语音合成](https://docs.volcengine.com/docs/doubao-voice/unidirectional-streaming-text-to-speech-http?lang=zh)更新于 2026-10-27；[官方音色表](https://docs.volcengine.com/docs/doubao-voice/tone-list-3?lang=zh)更新于 2026-10-13。

- POST `https://openspeech.bytedance.com/api/v3/tts/unidirectional`。
- 新版鉴权使用 `X-Api-Key`、`X-Api-Resource-Id: seed-tts-2.0`，每次请求生成 `X-Api-Request-Id`。资源 ID 决定模型和计费，不把它误放进请求体的 model；后者供复刻音色选择版本。
- 正文、speaker、audio_params 放在 req_params。additions 必须是 JSON 序列化后的字符串；语音指令放 context_texts 数组且只传一个值。音调使用 additions.post_process.pitch。
- speed/volume 的倍率转成 `(倍率 - 1) * 100`，夹在 [-50,100]；pitch 使用 [-12,12] 整数。音频固定 MP3、24000 Hz，逐块独立解码 base64 后按原顺序拼接。
- 官方 Python 示例逐行解析 JSON，code=0 为数据事件，code=20000000 为成功结束；新页面的响应字段总述只提 code=0，终态处理以其 Python 示例及[原 V3 响应说明](https://docs.volcengine.com/docs/doubao-voice/http-chunked-sse-unidirectional-streaming-v3?lang=zh)为依据。收到终态前断流报错，不能交付部分音频。
- 使用 HTTP Chunked 路径，没有使用 SSE 路径或 WebSocket；Tau 的 TTS 合同在完成后返回整份音频，不对外宣称边生成边播放。
- 请求总超时 120 秒，音频上限 64 MiB，单事件上限 8 Mi 字符；这些是插件内存与交互边界，不是厂商限制。取消会终止响应读取，异常也释放 reader。
- 错误只返回本地提示、HTTP 状态和厂商数字状态码，不回显服务端正文、鉴权头或请求文本；不会自动重试收费请求。自定义地址只接受 HTTPS，并拒绝重定向。

## 跨端边界

提供方只使用 `context.fetch`、`context.tts.register`、`context.settings.register`。同一个账号与模型实例固定配置；插件不维护全局当前账号。设置由两端渲染和保存；取消、停用、会话释放由宿主生命周期信号贯穿。

用户安装入口与客户端版本限制由 Tau 的插件分发流程决定。GitHub Release 提供统一 ZIP，插件中心的首次提交与仓库绑定单独进行；绑定后，正式标签会自动提交到插件中心。

## 标签发行

1. 同步修改 package.json、manifest.json 的版本和 CHANGELOG.md，执行上述类型、协议测试与构建检查。
2. 提交源码并推送 main 分支；创建对应的 `v<版本>` 标签并推送。
3. `.github/workflows/release.yml` 校验标签版本，使用正式锁文件安装依赖、执行测试、检查类型并构建，然后发布 GitHub Release ZIP；预发布版本标记为 prerelease。正式版本另由同一工作流提交到已绑定的插件中心仓库。
4. 确认工作流成功、Release 标签和附件一致后，在主仓库提交子模块指针。已发布版本使用新版本修复，不移动旧标签或覆盖附件。

## 本地验证记录

2026-11-04 使用正式 npm 依赖及冻结锁文件验证：

- `pnpm build`：TypeScript 检查及格式 3 ZIP 构建通过。
- `pnpm test`：11 项流式分片、终态、错误与取消检查通过。
- 上述宿主验证命令：desktop/android/ios 三种环境通过，覆盖实际构建包注册、表单、账号快照、音色、参数及停用取消。
- Tau 现有 TTS 回归：SDK 会话 8 项、移动会话 5 项、桌面中继与生命周期 4 项通过。
- 真实 Electron 隐藏窗口：加载实际构建产物，通过 `createBridgeFetch` → IPC → `FetchServer` → 本地 HTTP 夹具验证两账号合成及停用取消，结束后原生传输数为零；官方 HTTPS 地址仅在验证执行器中映射到本地服务，不向官方发送请求。
- 插件 Oxlint 与格式检查、主仓库插件进程边界检查通过；文档链接由 `pnpm check:docs` 校验。

真实豆包账号、Android/iOS 真机和视觉验收未执行。跨端环境验证不等于应用商店发行、插件中心上架或厂商调用成功。
