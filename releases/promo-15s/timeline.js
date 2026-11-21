// timeline.js — 眠屿宣传片的唯一时间表。页面（画面）和 bed.mjs（声床）都从这里读时间和音量曲线。
// 纯 ES 模块：不碰 DOM，也不用 Node API。

export const DUR = 17.6;

// 口播句段：来自 audio/narration.json（逐句合成后按下面的起点拼接，时长是实测值）。
// s1 是用户自己录的这一句（audio/voice/s1-user.wav：裁掉首尾空白、降噪、提到和其他几句相同的音量），后面留 0.84 秒空白再接下一句。
export const SEG = {
  s1: { t0: 0.35, t1: 2.41, lines: ['为了让你睡着，', '我做了这个…'] },
  s2: { t0: 3.25, t1: 5.427, lines: ['白噪音、翻书声、', '睡前故事。'] },
  s3: { t0: 8.85, t1: 10.697, lines: ['气泡多大，', '声音就多大。'] },
  s4: { t0: 11.35, t1: 13.637, lines: ['懒得挑？点一下，', '配好一组。'] },
  s5: { t0: 14.3, t1: 16.13, lines: ['时间到，', '它们自己退场。'] },
};

// AI 人声故事的原声片段：《雪天里的面包房》第 011 段的第一句（老奶奶音，App 里就是这条配音）。
// 在口播空档里完整露出，之后继续在口播底下播，并在 SLIDE 被调小。
export const STORY = {
  title: '雪天里的面包房', line: '架上的面包还热着。', tag: '《雪天里的面包房》· AI 撰写 · AI 合成语音',
  at: 5.65,            // 片中开始播放的时间
  src: 0.35,           // 取自第 011 段的这个位置
  speech: [5.73, 8.44], // 这句话实际出声的区间（silencedetect 实测：段内 0.43–3.135 秒）
};

// 画面事件。句内停顿是实测锚点：s4 停顿后 12.43 秒起“点一下”。其余按句级同步，不声称对到某个字。
export const EV = {
  BORN: 0.25,      // 主角亮起
  ASMR: 3.95,      // 翻书声气泡冒出
  STORY: 4.75,     // 故事气泡冒出
  PINCH: 9.05,     // 两指捏大主角
  SLIDE: 10.05,    // 单指下滑，把故事调小
  SHUFFLE: 12.43,  // 点“换一组”
  ZERO: 14.5,      // 定时归零
  EXIT1: 15,     // 第一个气泡退场
  EXIT2: 15.45,    // 第二个气泡退场
  LOGO: 15.9,      // 主角缩成品牌圆点
};

// 音量曲线的关键点（0–100，和气泡里的数字一致）。画面的气泡大小和声床的增益读同一份。
// 换一组之后的 45 是 App 推荐函数的真实返回值（gain 0.45）。
export const VOL = {
  hero: [[0, 40], [EV.PINCH, 72], [EV.SHUFFLE + 0.1, 45]],
  story: [[0, 60], [EV.SLIDE, 25]],
  pages: 30, rain: 45, purr: 45,
};
export const VOL_SPRING = { freq: 1.5, damp: 1 };

export const SHOTS = [
  { id: 'born', t0: 0, t1: 3.1 },
  { id: 'layers', t0: 3.1, t1: 5.6 },
  { id: 'story', t0: 5.6, t1: 8.7 },
  { id: 'size', t0: 8.7, t1: 11.2 },
  { id: 'shuffle', t0: 11.2, t1: 14.1 },
  { id: 'timer', t0: 14.1, t1: 15.9 },
  { id: 'brand', t0: 15.9, t1: DUR },
];

// 刻意的停留：落版定格。
export const HOLDS = [[16.9, DUR]];
export const DROPS = [];
