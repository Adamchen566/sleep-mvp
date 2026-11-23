// timeline.js — 「AI 故事 · 灯塔日志」的唯一时间表。画面（index.html）和声音（bed.mjs）都从这里读。
// 纯 ES 模块：不碰 DOM，也不用 Node API。单位都是秒。

export const DUR = 29.5;

// 故事：App 里这期节目（AI 撰写、御姐音合成朗读）的第 1 段和第 3 段原音频，连起来是：日志里的怪记号 → 林岚接班、读到这一行。
// 第 2 段是“本期内容由人工智能撰写……”的声明，片里不播，改成落版文字。
const SEG = 'content-work/lectures/audio/story-mystery-lighthouse-log-01/御姐音/segments';
export const STORY = {
  id: 'story-mystery-lighthouse-log-01', title: '灯塔守护人的航海日志', genre: '温和悬疑', voice: '御姐音', minutes: 28,
  color: '#e8b8c4',   // App 里故事气泡的颜色（bubble-design.ts：fiction 232 184 196）
  // file：仓库根目录下的路径；ss：从这一段的第几秒开始取；at：放在片子的第几秒；speech：片中有人声的区间（silencedetect 实测）
  parts: [
    { file: `${SEG}/001.wav`, ss: 0.6, at: 0, len: 8.1, speech: [0.16, 8.01] },
    { file: `${SEG}/003.wav`, ss: 0.2, at: 8.5, len: 14.6, speech: [8.6, 22.9] },
  ],
};
// 字幕：一句一屏，按 silencedetect 量到的停顿切换（不是逐字对齐）
export const SUBS = [
  { lines: ['守塔人的旧日志里，', '几乎每天都画着三个点、一个圈，', '旁边却写着：周，咳嗽。'], t0: 0.0, t1: 8.3 },
  { lines: ['林岚刚来接班。', '前任陈伯把小屋打扫干净，'], t0: 8.45, t1: 13.15 },
  { lines: ['留下钥匙和一本厚日志。'], t0: 13.2, t1: 15.3 },
  { lines: ['风向、海况都记得清楚，', '只有末尾这一行，'], t0: 15.35, t1: 20.2 },
  { lines: ['既像记号，', '又像在惦记一个人。'], t0: 20.25, t1: 23.2 },
];

// 垫底的声音：App 里的“海浪起伏”，和故事一起播。label 是 App 气泡上的字（bubble-design.ts：ocean → 海浪）
export const BED = { label: '海浪', title: '海浪起伏', color: '#8cb8e2', file: 'sound-sea-waves-01.mp3', ss: 30 };

export const EV = {
  CTA: 23.3,      // 问句
  MERGE: 26.6,    // 两个气泡收成品牌圆点
  BRAND: 27.1,    // 品牌字
};
export const FADE = 2.4;   // 结尾海浪淡出（从 MERGE 起）

// 海浪相对音量（0–1）：人声在的时候压低，问句时抬起来一点，结尾淡出
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const k = (t, a, b) => sm((t - a) / (b - a));
export const bedAt = t => (0.32 + 0.38 * k(t, 22.8, 24.0)) * (1 - k(t, EV.MERGE, EV.MERGE + FADE));

export const TEXT = {
  top: '我让 AI 写了个睡前故事',
  meta: '《灯塔守护人的航海日志》· 温和悬疑',
  cta: ['你猜，“周，咳嗽”', '是什么意思？'],
  cta2: '完整版约 28 分钟，在眠屿 App 里',
  brand: '眠屿',
  tagline: '沉下去，慢慢地。',
  note: '故事由 AI 撰写，AI 合成语音朗读，原创虚构',
  note2: '眠屿 App · 安卓内测中',
};

export const SHOTS = [
  { id: 'hook', t0: 0, t1: 8.45 },
  { id: 'island', t0: 8.45, t1: EV.CTA },
  { id: 'guess', t0: EV.CTA, t1: EV.MERGE },
  { id: 'brand', t0: EV.MERGE, t1: DUR },
];
export const HOLDS = [[27.6, DUR]];   // 落版定格
export const DROPS = [];
