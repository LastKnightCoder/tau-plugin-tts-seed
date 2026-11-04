import type { TTSVoice } from "@tau/plugins";

export const SEED_TTS_MODEL = "seed-tts-2.0";
export const SEED_TTS_BASE_URL = "https://openspeech.bytedance.com";

const voices = [
  ["zh_female_vv_uranus_bigtts", "Vivi 2.0", "通用场景"],
  ["zh_female_xiaohe_uranus_bigtts", "小何 2.0", "通用场景"],
  ["zh_male_m191_uranus_bigtts", "云舟 2.0", "通用场景"],
  ["zh_male_taocheng_uranus_bigtts", "小天 2.0", "通用场景"],
  ["zh_male_liufei_uranus_bigtts", "刘飞 2.0", "通用场景"],
  ["zh_female_sophie_uranus_bigtts", "魅力苏菲 2.0", "通用场景"],
  ["zh_female_qingxinnvsheng_uranus_bigtts", "清新女声 2.0", "通用场景"],
  ["zh_female_cancan_uranus_bigtts", "知性灿灿 2.0", "角色扮演"],
  ["zh_female_tianmeixiaoyuan_uranus_bigtts", "甜美小源 2.0", "通用场景"],
  ["zh_female_tianmeitaozi_uranus_bigtts", "甜美桃子 2.0", "通用场景"],
  ["zh_female_shuangkuaisisi_uranus_bigtts", "爽快思思 2.0", "通用场景"],
  ["zh_female_linjianvhai_uranus_bigtts", "邻家女孩 2.0", "通用场景"],
  ["zh_male_shaonianzixin_uranus_bigtts", "少年梓辛 2.0", "通用场景"],
  ["zh_female_yingyujiaoxue_uranus_bigtts", "Tina老师 2.0", "教育场景"],
  ["zh_female_kefunvsheng_uranus_bigtts", "暖阳女声 2.0", "客服场景"],
  ["zh_female_xiaoxue_uranus_bigtts", "儿童绘本 2.0", "有声阅读"],
  ["zh_male_ruyayichen_uranus_bigtts", "儒雅逸辰 2.0", "视频配音"],
  ["zh_male_wennuanahu_uranus_bigtts", "温暖阿虎 2.0", "通用场景"],
  ["zh_male_shenyeboke_uranus_bigtts", "深夜播客 2.0", "通用场景"],
  ["zh_male_baqiqingshu_uranus_bigtts", "霸气青叔 2.0", "有声阅读"],
  ["zh_male_xuanyijieshuo_uranus_bigtts", "悬疑解说 2.0", "有声阅读"],
  ["zh_female_shaoergushi_uranus_bigtts", "少儿故事 2.0", "有声阅读"],
  ["en_male_tim_uranus_bigtts", "Tim", "美式英语"],
  ["en_female_dacey_uranus_bigtts", "Dacey", "美式英语"],
  ["en_female_stokie_uranus_bigtts", "Stokie", "美式英语"],
] as const;

export function getSeedVoices(): TTSVoice[] {
  return voices.map(([id, name, description]) => ({ id, name, description, type: "system" }));
}
