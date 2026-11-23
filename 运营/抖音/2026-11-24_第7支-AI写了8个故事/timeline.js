// timeline.js — 「我让 AI 写了 8 个睡前故事」的唯一时间表。画面（index.html）和声音（bed.mjs）都从这里读。
// 纯 ES 模块：不碰 DOM，也不用 Node API。单位都是秒。

export const DUR = 17;

// 8 个故事，编号和小红书 2026-11-24 那篇 9 图一致。rgb 按类型配色。
export const STORIES = [
  { n: 1, title: '旧书店里夹着的一封信', genre: '温和悬疑', rgb: '226 190 204' },
  { n: 2, title: '灯塔守护人的航海日志', genre: '温和悬疑', rgb: '226 190 204' },
  { n: 3, title: '雪夜山庄里消失的怀表', genre: '温和悬疑', rgb: '226 190 204' },
  { n: 4, title: '山村客栈的第十三间房', genre: '温和怪谈', rgb: '200 184 224' },
  { n: 5, title: '老宅里每晚准时响起的钢琴声', genre: '温和怪谈', rgb: '200 184 224' },
  { n: 6, title: '雪天里的面包房', genre: '治愈', rgb: '222 205 160' },
  { n: 7, title: '月球基地的第一个春天', genre: '宁静科幻', rgb: '168 200 232' },
  { n: 8, title: '星际货船上的夜班', genre: '宁静科幻', rgb: '168 200 232' },
];

const L = 'content-work/lectures/audio';
// 声音片段：kind=me 是 VoiceStudio“我的声音”克隆合成的口播；kind=story 是 App 里故事的原音频（取一小段）。
// file 是仓库根目录下的路径（me 的是本目录下的路径）；ss/len 是从源文件取的区间；at 是放在片子的第几秒。
export const CLIPS = [
  { kind: 'me', file: 'audio/voice/a.wav', ss: 0, len: 2.38, at: 0.15, text: '我让 AI 写了 8 个睡前故事。' },
  { kind: 'story', n: 2, file: `${L}/story-mystery-lighthouse-log-01/御姐音/segments/001.wav`, ss: 5.9, len: 2.75, at: 2.75, text: '“旁边却写着：周，咳嗽。”' },
  { kind: 'story', n: 1, file: `${L}/story-mystery-bookshop-letter-01/御姐音/segments/001.wav`, ss: 4.65, len: 2.45, at: 5.8, text: '“只写着：给坐在窗边的人。”' },
  { kind: 'story', n: 7, file: `${L}/story-scifi-moonspring-01/甜妹音/segments/001.wav`, ss: 0.75, len: 2.2, at: 8.55, text: '“月球上的第一个春天，”' },
  { kind: 'me', file: 'audio/voice/b.wav', ss: 0, len: 2.78, at: 11.05, text: '你想先听哪个？评论区说编号。' },
];

// 垫底的声音：App 里的“露台夏雨”
export const BED = { label: '下雨', file: 'nature-rain-01.mp3', ss: 60 };

export const EV = {
  RING: 0.1,       // 8 个小气泡依次冒出来
  CTA: 10.95,      // 8 个气泡重新亮起，问句
  MERGE: 14.3,     // 收成品牌圆点
  BRAND: 14.8,
};
export const FADE = 2.2;

const sm = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const k = (t, a, b) => sm((t - a) / (b - a));
// 雨声相对音量（0–1）：有人声时压低，结尾淡出
export const bedAt = t => 0.34 * (1 - k(t, EV.MERGE, EV.MERGE + FADE));

export const TEXT = {
  hook: '我让 AI 写了 8 个睡前故事',
  cta: '你想先听哪个？',
  cta2: '评论区说编号 1–8',
  brand: '眠屿',
  tagline: '沉下去，慢慢地。',
  note: '故事由 AI 撰写，AI 合成语音朗读，原创虚构',
  note2: '口播为 AI 克隆声音 · 眠屿 App 安卓内测中',
};

export const SHOTS = [
  { id: 'eight', t0: 0, t1: 2.7 },
  { id: 'n2', t0: 2.7, t1: 5.7 },
  { id: 'n1', t0: 5.7, t1: 8.45 },
  { id: 'n7', t0: 8.45, t1: EV.CTA },
  { id: 'ask', t0: EV.CTA, t1: EV.MERGE },
  { id: 'brand', t0: EV.MERGE, t1: DUR },
];
export const HOLDS = [[15.6, DUR]];
export const DROPS = [];
