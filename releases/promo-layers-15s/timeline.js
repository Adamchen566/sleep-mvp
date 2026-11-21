// timeline.js — 「一层一层叠声音」的唯一时间表。页面（画面）和 bed.mjs（声音）都从这里读。
// 纯 ES 模块：不碰 DOM，也不用 Node API。

export const DUR = 15;

// 四层声音，全部是 App 里的真实素材。label 是 App 气泡上显示的字（分类名；没有分类名的用标题）。
// vol 是气泡里的音量数字：前三层是 App 首次打开的默认组合（64 / 46 / 30），第四层 45 是片子自己加的。
// k 是每条素材的电平补偿（原始电平差很多），让同样的音量数字听起来大致相当；pulse 是气泡跟着声音起伏的幅度。
export const LAYERS = [
  { id: 'rain', at: 0, label: '下雨', title: '露台夏雨', color: '#a8c8e8', vol: 64, file: 'nature-rain-01.mp3', ss: 20, k: 3.1, pulse: 0.35 },
  { id: 'fire', at: 2.9, label: '篝火', title: '枝火低鸣', color: '#f4c5a8', vol: 46, file: 'nature-fire-01.mp3', ss: 2, k: 8, pulse: 1 },
  { id: 'pages', at: 5.7, label: '翻书', title: '书页轻翻', color: '#d9cba3', vol: 30, file: 'asmr-pages-01.mp3', ss: 0, k: 6.1, pulse: 1 },
  { id: 'purr', at: 8.5, label: '猫咪呼噜', title: '猫咪呼噜', color: '#d9cba3', vol: 45, file: 'asmr-purring-01.mp3', ss: 10, k: 3, pulse: 0.8 },
];

export const TEXT = {
  hook: '听到第几层，你想闭眼？',
  cta: '第几层？评论区告诉我。',
  brand: '眠屿',
  tagline: '沉下去，慢慢地。',
  note: '四层声音都在眠屿 App 里 · 安卓内测中',
};

export const EV = {
  CTA: 11.3,     // 顶上的问句换成“评论区告诉我”
  MERGE: 12.7,   // 四个气泡收拢成品牌圆点，声音同时开始淡出
  BRAND: 13.4,   // 品牌字出现
};
export const FADE = 2.1; // 结尾声音淡出的时长（从 MERGE 起）

export const SHOTS = [
  { id: 'layer1', t0: 0, t1: 2.9 },
  { id: 'layer2', t0: 2.9, t1: 5.7 },
  { id: 'layer3', t0: 5.7, t1: 8.5 },
  { id: 'layer4', t0: 8.5, t1: 12.7 },
  { id: 'brand', t0: 12.7, t1: DUR },
];

// 刻意的停留：落版定格。
export const HOLDS = [[14.3, DUR]];
export const DROPS = [];
