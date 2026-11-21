#!/usr/bin/env node
// bed.mjs — 用 App 里的真实声音做声床（audio/bed.wav），并导出故事片段的响度包络（story-env.js）。
// 时间和音量曲线都读 timeline.js，和画面是同一份数。用法：node bed.mjs
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUR, EV, VOL, VOL_SPRING, STORY } from './timeline.js';
import { springTo, seg, ease } from './motion.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '../../../apps/client/public/content-test/audio');
const STORY_SEG = path.resolve(HERE, '../../../content-work/lectures/audio/story-healing-snow-bakery-01/老奶奶音/segments/011.wav');
const SR = 48000;

const decode = (file, ss, dur) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(ss), '-t', String(dur), '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2);
};
const curve = keys => t => (Array.isArray(keys) ? springTo(t, keys, VOL_SPRING) : keys);
const law = v => Math.pow(Math.max(v, 0) / 100, 1.5);              // 音量数字 → 增益
const endFade = t => 1 - ease.inOutCubic(seg(t, EV.ZERO, EV.ZERO + 1.6)); // 定时结束后的淡出（片里压缩成 1.6 秒，App 里是 10 秒）
const sw = EV.SHUFFLE;

// k 是每条素材各自的补偿（原始电平差很多），让 vol 相同时听感大致相当。
const tracks = [
  { name: '白噪音·宽声像', file: path.join(APP, 'noise-white-02.mp3'), ss: 10, at: 0, k: 3.1, vol: curve(VOL.hero), gate: t => seg(t, EV.BORN, EV.BORN + 1.2) * (1 - seg(t, sw, sw + 0.5)) },
  { name: '白噪音·集中声像', file: path.join(APP, 'noise-white-01.mp3'), ss: 10, at: sw - 0.1, k: 3.1, vol: curve(VOL.hero), gate: t => seg(t, sw, sw + 0.5) * endFade(t) },
  { name: '书页轻翻', file: path.join(APP, 'asmr-pages-01.mp3'), ss: 0, at: EV.ASMR, k: 6, vol: curve(VOL.pages), gate: t => seg(t, EV.ASMR, EV.ASMR + 0.4) * (1 - seg(t, sw + 0.05, sw + 0.45)) },
  { name: '雪天里的面包房', file: STORY_SEG, ss: STORY.src, at: STORY.at, k: 3.4, vol: curve(VOL.story), gate: t => seg(t, STORY.at, STORY.at + 0.08) * (1 - seg(t, sw + 0.13, sw + 0.5)) },
  { name: '露台夏雨', file: path.join(APP, 'nature-rain-01.mp3'), ss: 20, at: sw + 0.3, k: 5.3, vol: curve(VOL.rain), gate: t => seg(t, sw + 0.3, sw + 0.9) * endFade(t) * (1 - seg(t, EV.EXIT1, EV.EXIT1 + 0.4)) },
  { name: '猫咪呼噜二', file: path.join(APP, 'asmr-purring-02.mp3'), ss: 10, at: sw + 0.45, k: 5.5, vol: curve(VOL.purr), gate: t => seg(t, sw + 0.45, sw + 1.0) * endFade(t) * (1 - seg(t, EV.EXIT2, EV.EXIT2 + 0.4)) },
];

const N = Math.round(DUR * SR), out = new Float32Array(N * 2);
for (const tr of tracks) {
  const pcm = decode(tr.file, tr.ss, DUR - tr.at + 0.1), i0 = Math.round(tr.at * SR), n = Math.min(pcm.length >> 1, N - i0);
  let g = 0;
  for (let i = 0; i < n; i++) {
    if (i % 48 === 0) { const t = (i0 + i) / SR; g = tr.k * law(tr.vol(t)) * tr.gate(t); }   // 每毫秒更新一次增益
    out[(i0 + i) * 2] += pcm[i * 2] * g; out[(i0 + i) * 2 + 1] += pcm[i * 2 + 1] * g;
  }
  console.log(`${tr.name}: ${(n / SR).toFixed(2)}s from ${tr.at.toFixed(2)}s`);
}
let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
const norm = peak > 0.89 ? 0.89 / peak : 1;
const pcm16 = Buffer.alloc(out.length * 2);
for (let i = 0; i < out.length; i++) pcm16.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] * norm)) * 32767), i * 2);
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + pcm16.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm16.length, 40);
fs.writeFileSync(path.join(HERE, 'audio/bed.wav'), Buffer.concat([head, pcm16]));
console.log(`audio/bed.wav · ${DUR}s · peak ${peak.toFixed(3)}${norm < 1 ? ` (scaled ×${norm.toFixed(3)})` : ''}`);

// 故事片段的响度包络：每帧一个 0–1 的值，画面里故事气泡跟着它起伏。
const FPS = 30, story = decode(STORY_SEG, STORY.src, DUR - STORY.at), hop = SR / FPS, env = [];
for (let f = 0; f * hop < story.length / 2; f++) { let s = 0; for (let i = 0; i < hop; i++) { const v = story[Math.floor(f * hop + i) * 2] || 0; s += v * v; } env.push(Math.sqrt(s / hop)); }
const mx = Math.max(...env) || 1, sm = env.map((_, i) => (env[i - 1] ?? env[i]) * 0.25 + env[i] * 0.5 + (env[i + 1] ?? env[i]) * 0.25).map(v => +Math.min(1, Math.sqrt(v / mx)).toFixed(3));
fs.writeFileSync(path.join(HERE, 'story-env.js'), `// 由 bed.mjs 生成：故事片段从 STORY.at 起每帧的响度（0–1）。\nexport const STORY_ENV_FPS = ${FPS};\nexport const STORY_ENV = ${JSON.stringify(sm)};\n`);
console.log(`story-env.js · ${sm.length} frames`);
