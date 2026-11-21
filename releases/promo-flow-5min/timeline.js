// timeline.js — 「一次完整的使用」的唯一时间表。画面（index.html）和声音（mix.mjs）都从这里读。
// 纯 ES 模块：不碰 DOM，也不用 Node API。单位都是秒。

// App 里的真实数值（都核对过代码或在真实 App 里跑过）
export const APP = {
  storyLen: 286.54,      // 《终点站的花盆》的实际时长（fiction-daily-02.mp3）
  timerMin: 5,           // 片里把睡眠定时设成 5 分钟（App 允许的最小值）
  defaultTimerMin: 30,   // App 默认的睡眠定时
  fade: 10,              // 定时结束前最后 10 秒，总音量直线降到 0（packages/playback 的 FADE_MS）
  loopHeadroom: Math.pow(10, -1 / 20) / 3, // 环境声每条的余量（TRACK_HEADROOM）
  spokenGain: 0.8,       // 人声的余量（SPOKEN_GAIN）
  white: { id: 'noise-white-02', title: '白噪音·宽声像', vol: 45 },
  story: { id: 'fiction-daily-02', title: '终点站的花盆', vol: 85 },
  next: { id: 'fiction-daily-01', title: '修书铺的最后一盏灯', vol: 85 }, // 故事播完后 App 自动接的下一条
  beds: [{ id: 'asmr-pages-02', label: '翻书', vol: 25 }, { id: 'nature-fire-01', label: '篝火', vol: 25 }],
};

// 操作的时间点（手指落下的那一刻）
export const T = {
  PLAY: 0.9,     // 打开后声音开始播（之前显示“正在准备声音…”）
  MENU: 4.6,     // 点右上角菜单
  TIMER: 6.4,    // 点“睡眠定时”
  DRAG0: 8.0,    // 开始拖动时长滑杆
  DRAG1: 9.6,    // 拖到 5 分钟
  SET: 10.6,     // 点“从现在起 5 分钟”
  TASTE: 12.4,   // 点“声音偏好”
  MOOD: 14.2,    // 点“想听故事”
  SHUF: 15.8,    // 点“按这些换一组”：定时从这一刻重新计 5 分钟
  CLOSE: 18.0,   // 关掉菜单
};
T.STORY0 = T.SHUF + 0.25;                 // 故事开始出声（留 0.25 秒加载）
T.STORY1 = T.STORY0 + APP.storyLen;       // 故事播完
T.NEXT0 = T.STORY1 + 0.3;                 // 下一条故事开始出声
T.TIMER_END = T.SHUF + APP.timerMin * 60; // 定时结束
T.FADE0 = T.TIMER_END - APP.fade;         // 开始变小
T.CARD = T.TIMER_END + 2.8;               // 落版

export const DUR = Math.ceil((T.CARD + 4.2) * 30) / 30;   // 落版停 4 秒多，取整到帧

// 片子自己加的说明文字（不是 App 界面）。画面上方一小行，App 的弹层打开时不显示。
export const TEXT = {
  open: '打开 App，接着播上次的声音',
  story: '《终点站的花盆》· AI 撰写 · AI 合成语音',
  next: '这条播完了，App 自动接着播下一条',
  fade: '最后 10 秒，声音慢慢变小',
  ended: '定时结束，全部安静',
  brand: '眠屿',
  tagline: '沉下去，慢慢地。',
  note: '故事由 AI 撰写，AI 合成语音 · 安卓内测中',
};

// 片里开头那段白噪音比 App 的真实比例提高了这么多分贝（否则在手机上几乎听不见）。其余声音都是 App 的真实比例。
export const WHITE_BOOST_DB = 10;

export const SHOTS = [
  { id: 'open', t0: 0, t1: T.MENU },
  { id: 'timer', t0: T.MENU, t1: T.TASTE },
  { id: 'taste', t0: T.TASTE, t1: T.CLOSE + 0.4 },
  { id: 'story', t0: T.CLOSE + 0.4, t1: T.STORY1 },
  { id: 'ending', t0: T.STORY1, t1: T.CARD },
  { id: 'card', t0: T.CARD, t1: DUR },
];

// 刻意的停留：听故事的这几分钟里画面只有气泡在浮动，和 App 实际的样子一致；最后是落版定格。
export const HOLDS = [[T.CLOSE + 0.4, T.CARD], [T.CARD + 1, DUR]];
export const DROPS = [];
