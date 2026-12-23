// timeline.js — 第 9 支「捏大雨声 · 大雨还是小雨」（第 4 支重做）的唯一时间表。画面（index.html）和声音（bed.mjs）都从这里读。
// 纯 ES 模块：不碰 DOM，也不用 Node API。单位都是秒。

export const DUR = 12;

// 片里唯一的声音素材：App 里的雨声。label 是 App 气泡上显示的字。
export const RAIN = { id: 'rain', label: '下雨', title: '露台夏雨', color: '#a8c8e8', file: 'nature-rain-01.mp3', ss: 20 };

// 开头这句口播：总纲 11-26 的开头句。用户北京 11-26 22:05 说“克隆并直接发”，所以没等真声录音，用 VoiceStudio 里用户自己的克隆声音“我的声音”合成（AI 合成语音）。
// len 是 audio/voice/s1.wav 的实测时长。
export const VOICE = { text: '睡觉听雨，你要大雨，还是小雨？', file: 'audio/voice/s1.wav', t0: 0.25, len: 2.686 };

// 气泡里的音量数字（0–100）。App 里两指捏气泡就是改这个数，气泡直径和它成正比，声音增益也和它成正比。
export const VOLS = { start: 30, big: 85, small: 12, mid: 50 };

export const EV = {
  UP: 2.5, UP1: 3.6,       // 两指张开：30 → 85
  DOWN: 5.2, DOWN1: 6.4,   // 两指并拢：85 → 12
  CTA: 7.5,                // 顶上的问句换成“留个数字”
  MID: 7.8, MID1: 8.9,     // 两指再张开一点：12 → 50
  MERGE: 10.0,             // 气泡收成品牌圆点，雨声同时开始淡出
  BRAND: 10.6,             // 品牌字出现
};
export const FADE = 1.8;   // 结尾雨声淡出的时长（从 MERGE 起）

// 此刻的音量数字。画面的气泡大小、数字和声音的增益都读这一个函数。
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const k = (t, a, b) => sm((t - a) / (b - a));
export const volAt = t => VOLS.start
  + (VOLS.big - VOLS.start) * k(t, EV.UP, EV.UP1)
  + (VOLS.small - VOLS.big) * k(t, EV.DOWN, EV.DOWN1)
  + (VOLS.mid - VOLS.small) * k(t, EV.MID, EV.MID1);

export const TEXT = {
  hook: VOICE.text,
  cta: '大雨还是小雨？评论区说。',
  caps: ['雨声', '捏大，雨就大', '捏小，雨就远了', '你要哪种？'],
  brand: '眠屿',
  tagline: '沉下去，慢慢地。',
  note: '雨声来自眠屿 App · 安卓内测中',
  ai: '开头人声为 AI 合成',
};

export const SHOTS = [
  { id: 'ask', t0: 0, t1: 2.3 },
  { id: 'big', t0: 2.3, t1: 5.0 },
  { id: 'small', t0: 5.0, t1: EV.CTA },
  { id: 'yours', t0: EV.CTA, t1: EV.MERGE },
  { id: 'brand', t0: EV.MERGE, t1: DUR },
];

// 刻意的停留：落版定格。
export const HOLDS = [[11.4, DUR]];
export const DROPS = [];
