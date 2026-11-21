#!/usr/bin/env node
// bed.mjs — 用 App 里的真实声音做整条音轨（audio/final.wav），并导出每层声音逐帧的起伏（env.js）。
// 时间、音量和电平补偿都读 timeline.js，和画面是同一份数。用法：node bed.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUR, LAYERS, EV, FADE } from './timeline.js';
import { seg, ease } from './motion.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '../../../apps/client/public/content-test/audio');
const SR = 48000, FPS = 30, TARGET_LUFS = -13.5;

const decode = (file, ss, dur) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(ss), '-t', String(dur), '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2);
};
const law = v => Math.pow(Math.max(v, 0) / 100, 1.5);                         // 音量数字 → 增益
const endFade = t => 1 - ease.inOutCubic(seg(t, EV.MERGE, EV.MERGE + FADE));   // 结尾一起淡出

const N = Math.round(DUR * SR), out = new Float32Array(N * 2), hop = SR / FPS, env = {};
for (const L of LAYERS) {
  const pcm = decode(path.join(APP, L.file), L.ss, DUR - L.at + 0.1), i0 = Math.round(L.at * SR), n = Math.min(pcm.length >> 1, N - i0);
  const fadeIn = L.at === 0 ? 0.2 : 0.35, base = L.k * law(L.vol), mono = new Float32Array(N);
  let g = 0;
  for (let i = 0; i < n; i++) {
    if (i % 48 === 0) { const t = (i0 + i) / SR; g = base * seg(t, L.at, L.at + fadeIn) * endFade(t); }   // 每毫秒更新一次增益
    const l = pcm[i * 2] * g, r = pcm[i * 2 + 1] * g;
    out[(i0 + i) * 2] += l; out[(i0 + i) * 2 + 1] += r; mono[i0 + i] = (pcm[i * 2] + pcm[i * 2 + 1]) * 0.5;
  }
  // 逐帧起伏：这一帧的响度比这条声音平常的响度高出多少（0–1）。稳定的雨声几乎是平的，火星和翻页会跳出来。
  const rms = [];
  for (let f = 0; f < Math.round(DUR * FPS); f++) { let s = 0; for (let i = 0; i < hop; i++) { const v = mono[Math.floor(f * hop + i)] || 0; s += v * v; } rms.push(Math.sqrt(s / hop)); }
  const live = rms.filter(v => v > 1e-5).sort((a, b) => a - b), q = p => live[Math.min(live.length - 1, Math.floor(live.length * p))] || 0;
  const lo = q(0.5), hi = q(0.97);
  let prev = 0;
  env[L.id] = rms.map(v => { const x = Math.max(0, Math.min(1, (v - lo) / (hi - lo + 1e-9))); prev = Math.max(x, prev * 0.72); return +prev.toFixed(3); });   // 立刻起、慢慢落
  console.log(`${L.title}: ${(n / SR).toFixed(2)}s from ${L.at.toFixed(2)}s · gain ×${base.toFixed(2)}`);
}

let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
const norm = peak > 0.95 ? 0.95 / peak : 1;
const pcm16 = Buffer.alloc(out.length * 2);
for (let i = 0; i < out.length; i++) pcm16.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] * norm)) * 32767), i * 2);
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + pcm16.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm16.length, 40);
const raw = path.join(HERE, 'audio/bed.wav'), fin = path.join(HERE, 'audio/final.wav');
fs.writeFileSync(raw, Buffer.concat([head, pcm16]));

// 整条提到 −14 LUFS，再用限幅器把峰值压在 −1.5 dB 以内。
const lufs = file => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }); const m = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(); return m ? +m[1] : NaN; };
const I = lufs(raw), gain = TARGET_LUFS - I;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.76:attack=2:release=60:level=0`, '-ar', String(SR), '-c:a', 'pcm_s16le', fin]);
console.log(`audio/final.wav · ${DUR}s · raw peak ${peak.toFixed(3)} · ${I} LUFS → gain ${gain.toFixed(2)} dB → ${lufs(fin)} LUFS`);

fs.writeFileSync(path.join(HERE, 'env.js'), `// 由 bed.mjs 生成：每层声音从片头起逐帧的起伏（0–1），气泡跟着它跳。\nexport const ENV_FPS = ${FPS};\nexport const ENV = ${JSON.stringify(env)};\n`);
console.log('env.js · ' + Object.entries(env).map(([k, v]) => `${k} ${v.length}`).join(' · '));
