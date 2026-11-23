// timeline.js — 第 8 支「OPC 风格 · AI 睡前故事」的唯一时间表。画面（index.html）和声音（bed.mjs）都从这里读。
// 按 Documents/26.7/02-目标/OPC创业/OPC宣传片品牌风格说明.md（草案）：痛点 → 笨办法 → 黄色光标演示真实界面 → 诚实交代 → 落版。
// 纯 ES 模块。单位都是秒。

export const DUR = 19;

// 口播：VoiceStudio“我的声音”克隆合成（每句 3 个 seed 里取时长居中的一版）。at = 放在片子的第几秒。
export const VOICE = [
  { file: 'audio/voice/v1.wav', at: 0.15, len: 2.64, text: '凌晨一点，脑子还停不下来。' },
  { file: 'audio/voice/v2.wav', at: 3.1, len: 1.77, text: '刷视频，越刷越清醒。' },
  { file: 'audio/voice/v3.wav', at: 5.4, len: 3.67, text: '我做了个小 App，睡前故事是 AI 写、AI 读的。' },
  { file: 'audio/voice/v4.wav', at: 10.0, len: 2.69, text: '定好时间，到点声音慢慢变小。' },
  { file: 'audio/voice/v5.wav', at: 13.4, len: 1.66, text: '现在安卓内测，免费。' },
];

// 垫底：App 里的“露台夏雨”，很轻
export const BED = { file: 'nature-rain-01.mp3', ss: 90 };

// 段落与事件
export const EV = {
  PAIN: 0, LAZY: 2.95,          // 痛点 → 笨办法
  PHONE: 5.0,                   // 手机（真实截图：声音库·故事）从下面推上来
  TAP_TAB: 6.9,                 // 光标点“故事”分类
  TAP_ITEM: 8.5,                // 光标点《旧书店里夹着的一封信》，推近
  SWAP: 9.7,                    // 换成“睡眠定时”截图
  TAP_TIMER: 11.3,              // 光标点“从现在起 30 分钟”
  HONEST: 13.1,                 // 诚实交代
  CLICK_END: 15.5,              // 光标点一下，收拢成落版
  BRAND: 15.9,
};
// 光标点击（音效也读这一份）：click
export const CLICKS = [EV.TAP_TAB, EV.TAP_ITEM, EV.TAP_TIMER, EV.CLICK_END];
// 卡片落定（音效：pop）
export const POPS = [EV.PHONE + 0.55, EV.HONEST + 0.35];

// 真实截图（1080×2400，releases/android/商店素材）里要点的位置
export const SHOT = {
  library: { file: 'assets/library.png', tab: [740, 648], item: [92, 1064], focus: [540, 1064] },   // 4-故事.png：故事分类；点第一条《修书铺的最后一盏灯》左边的选择圈，不挡标题
  timer: { file: 'assets/timer.png', button: [820, 2208], focus: [540, 1900] },   // 5-睡眠定时.png；点按钮右侧，不挡字
};

export const TEXT = {
  pain: ['凌晨一点，', '脑子还停不下来'],
  lazy: ['刷视频，', '越刷越清醒'],
  cap1: '睡前故事：AI 写，AI 读',
  cap2: '定好时间，到点慢慢变小',
  honest: ['安卓内测中', '免费'],
  brand: '眠屿',
  tagline: '沉下去，慢慢地。',
  sign: '一个人做的 · 知集软件',
  note: '故事由 AI 撰写、AI 合成语音朗读 · 口播为 AI 克隆声音',
};

export const SHOTS = [
  { id: 'pain', t0: 0, t1: EV.LAZY },
  { id: 'lazy', t0: EV.LAZY, t1: EV.PHONE },
  { id: 'story', t0: EV.PHONE, t1: EV.SWAP },
  { id: 'timer', t0: EV.SWAP, t1: EV.HONEST },
  { id: 'honest', t0: EV.HONEST, t1: EV.CLICK_END },
  { id: 'brand', t0: EV.CLICK_END, t1: DUR },
];
export const HOLDS = [[17.2, DUR]];
export const DROPS = [];
