import { definePlugin } from "@tau/plugins";
import { SEED_TTS_MODEL } from "./catalog";
import { createSeedInstance, parseConfig } from "./provider";

declare const __PLUGIN_META__: { id: string; name: string; version: string };

const plugin = definePlugin({
  ...__PLUGIN_META__,
  create: () => ({
    activate(context) {
      context.tts.register({
        id: context.pluginId,
        name: __PLUGIN_META__.name,
        create: (config, model) => createSeedInstance(context.fetch, config, model),
      });
      context.settings.register({
        id: "tts",
        title: __PLUGIN_META__.name,
        target: "tts",
        models: [{ id: SEED_TTS_MODEL, label: "Seed TTS 2.0" }],
        form: {
          groups: [
            {
              title: "账号",
              description: "需开通「语音合成 2.0 字符版」。朗读文本会发送到豆包语音服务。",
              link: { label: "控制台", url: "https://console.volcengine.com/speech/new/" },
              fields: [
                {
                  key: "apiKey",
                  label: "API Key",
                  type: "secret",
                  description: "在新版豆包语音控制台的「API Key 管理」中获取",
                },
                {
                  key: "baseUrl",
                  label: "服务地址",
                  type: "url",
                  optional: true,
                  placeholder: "https://openspeech.bytedance.com",
                  summary: true,
                  description: "留空使用官方地址；代理须提供相同的语音合成接口",
                },
              ],
            },
            {
              title: "朗读方式",
              fields: [
                {
                  key: "contextText",
                  label: "语音指令",
                  type: "text",
                  optional: true,
                  placeholder: "请用温暖、自然的语气朗读",
                  description: "用于支持指令遵循的音色；留空使用音色默认表现",
                },
                {
                  key: "customVoiceId",
                  label: "补充音色 ID",
                  type: "text",
                  optional: true,
                  description: "填写官方音色库中属于 Seed TTS 2.0 的音色 ID，可补充预置列表",
                },
                {
                  key: "customVoiceName",
                  label: "补充音色名称",
                  type: "text",
                  optional: true,
                  description: "留空使用音色 ID",
                },
              ],
            },
          ],
          beforeSave: async values => ({ ...values, ...parseConfig(values) }),
        },
      });
    },
  }),
});

export default plugin;
