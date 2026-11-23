// timeline.js — 「AI 故事 · 旧书店的信」的唯一时间表。画面（index.html）和声音（bed.mjs）都从这里读。
// 纯 ES 模块：不碰 DOM，也不用 Node API。单位都是秒。

export const DUR = 28;

// 故事：App 里这期节目（AI 撰写、御姐音合成朗读）的第 1 段和第 3 段原音频，连起来是：信 → 书店 → 小禾翻到信封。
// 第 2 段是“本期内容由人工智能撰写……”的声明，片里不播，改成落版文字。
// （第一版用的是第 1、4 段，跳过了介绍书店和陈叔的第 3 段，用户说“这几句话很莫名其妙”。）
const SEG = 'content-work/lectures/audio/story-mystery-bookshop-letter-01/御姐音/segments';
export const STORY = {
  id: 'story-mystery-bookshop-letter-01', title: '旧书店里夹着的一封信', genre: '温和悬疑', voice: '御姐音', minutes: 12,
  color: '#e2becc',
  // file：仓库根目录下的路径；ss：从这一段的第几秒开始取（跳过段首静音）；at：放在片子的第几秒；speech：片中有人声的区间（silencedetect 实测）
  parts: [
    { file: `${SEG}/001.wav`, ss: 0.37, at: 0, len: 6.9, speech: [0.15, 6.8] },
    { file: `${SEG}/003.wav`, ss: 0.75, at: 7.4, len: 13.75, speech: [7.52, 20.95] },
  ],
};
// 字幕：一句一屏，按 silencedetect 量到的停顿切换（不是逐字对齐）
export const SUBS = [
  { lines: ['那封夹在旧书里的信，', '没有写收信人的名字，', '只写着：给坐在窗边的人。'], t0: 0.0, t1: 7.3 },
  { lines: ['陈叔的书店已经打烊。', '雨水沿着窗玻璃往下滑，'], t0: 7.4, t1: 11.6 },
  { lines: ['藤椅旁的茶还温着。'], t0: 11.65, t1: 14.1 },
  { lines: ['小禾在灯下翻开一本草木书，', '信封就夹在里面，'], t0: 14.15, t1: 18.85 },
  { lines: ['没有封口，', '也没有邮票。'], t0: 18.9, t1: 21.2 },
];

// 垫底的雨声：App 里的“露台夏雨”，和故事一起播（App 里可以把故事和声音叠在一起听）
export const RAIN = { label: '下雨', title: '露台夏雨', color: '#a8c8e8', file: 'nature-rain-01.mp3', ss: 40 };

export const EV = {
  CTA: 21.3,      // 问句：你猜，信是谁写的？
  MERGE: 25.0,    // 两个气泡收成品牌圆点
  BRAND: 25.5,    // 品牌字
};
export const FADE = 2.6;   // 结尾雨声淡出（从 MERGE 起）

// 雨声相对音量（0–1）：人声在的时候压低，问句时抬起来一点，结尾淡出
const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const k = (t, a, b) => sm((t - a) / (b - a));
export const rainAt = t => (0.32 + 0.38 * k(t, 20.8, 22.0)) * (1 - k(t, EV.MERGE, EV.MERGE + FADE));

export const TEXT = {
  top: '我让 AI 写了个睡前故事',
  meta: `《旧书店里夹着的一封信》· 温和悬疑`,
  cta: '你猜，信是谁写的？',
  cta2: '完整版约 12 分钟，在眠屿 App 里',
  brand: '眠屿',
  tagline: '沉下去，慢慢地。',
  note: '故事由 AI 撰写，AI 合成语音朗读，原创虚构',
  note2: '眠屿 App · 安卓内测中',
};

export const SHOTS = [
  { id: 'hook', t0: 0, t1: 7.4 },
  { id: 'shop', t0: 7.4, t1: EV.CTA },
  { id: 'guess', t0: EV.CTA, t1: EV.MERGE },
  { id: 'brand', t0: EV.MERGE, t1: DUR },
];
export const HOLDS = [[26.0, DUR]];   // 落版定格
export const DROPS = [];
