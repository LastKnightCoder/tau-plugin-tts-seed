# Doubao Seed TTS

Read notes aloud and generate podcasts with Doubao Seed TTS 2.0. On both desktop and mobile, you can pick voices, adjust speaking speed, and use voice instructions to guide the delivery tone.

## Getting Started

1. In the [Doubao Speech Console](https://console.volcengine.com/speech/new/), enable "Speech Synthesis 2.0 Character Edition" (语音合成 2.0 字符版) and get an API key under "API Key Management".
2. Install and enable the plugin, then open **Settings** on the plugin details page to add an account and enter your API Key. You can leave the service URL blank.
3. On desktop, select the account, Seed TTS 2.0, and a voice in **Settings › Voice**; on mobile, select them in **Me › Voice › Text-to-Speech**, then play a sample.

Multiple accounts are supported. Save an account first, then select it in Voice settings.

## Choosing a Voice

Built-in presets include Chinese voices such as Vivi, Xiaohe (小何), Yunzhou (云舟), Xiaotian (小天), and Late-Night Podcast (深夜播客), as well as English voices Tim, Dacey, and Stokie. To use another voice, enter an additional voice ID and name in the account settings, save, and refresh the voice list. Copy voice IDs from the Seed TTS 2.0 list in the [official voice library](https://docs.volcengine.com/docs/doubao-voice/tone-list-3?lang=zh).

Voice availability depends on what is enabled and authorized on your account. Custom voice IDs must belong to Seed TTS 2.0; voice cloning training and cloned voice models are outside the scope of this plugin.

## Adjusting Playback

You can enter a style instruction such as "Please read in a warm, natural tone" in **Voice instructions**, which takes effect on voices that support instruction following; leave it blank for default delivery. Write the text to read directly in the body and use punctuation for pauses.

Supports 0.5–2x speed, 0.5–2x volume, and pitch adjustment from -12 to 12; out-of-range values are clamped to the nearest bound. Output is synthesized as MP3 and handed off to Tau for playback or saving.

## Connection Issues

- Authentication failed: Verify that you are using an API Key from the new Doubao Speech Console, that "Speech Synthesis 2.0 Character Edition" is enabled, and that the selected voice is authorized.
- Quota or concurrency limit reached: Check your balance, quota, and concurrency usage in the console and try again later.
- Synthesis timed out or audio too large: Shorten the text or generate it in segments. The plugin never treats truncated audio as a successful result.
- Using a proxy: Enter an HTTPS base URL in the service URL field. The proxy must support the official endpoint paths, authentication headers, and streaming responses.

Text to be read aloud and voice instructions are sent to the configured service URL, and usage is billed by Volcengine. API keys are stored through Tau's account settings and are not synced with plugin data.
