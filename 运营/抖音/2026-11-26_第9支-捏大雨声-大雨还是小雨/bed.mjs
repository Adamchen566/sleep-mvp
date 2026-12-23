#!/usr/bin/env node
// bed.mjs — 做整条音轨（audio/final.wav）：App 里的真实雨声 + 开头一句口播；并导出雨声逐帧的起伏（env.js）。
// 雨声的增益 = 气泡里的音量数字 / 100 × 一个固定系数，和 App 一样是正比关系；数字读 timeline.js 的 volAt()，和画面是同一份。
// 用法：node bed.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUR, RAIN, VOICE, EV, FADE, volAt } from './timeline.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const APP = path.resolve(HERE, '../../../apps/client/public/content-test/audio');
const SR = 48000, FPS = 30, TARGET_LUFS = -13.5;
const RAIN_FULL_DB = -20.6;   // 音量数字 100 时雨声的平均电平（dBFS）；85 时约 −22，30 时约 −31
const VOICE_DB = -20;         // 口播有声部分的平均电平：比开头的雨声（30）高约 11 dB，听得清

const decode = (file, ss, dur) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(ss), '-t', String(dur), '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2);
};
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
const smooth = x => x * x * (3 - 2 * x);
const db = v => 20 * Math.log10(Math.max(v, 1e-9)), lin = d => Math.pow(10, d / 20);
const rmsOf = (pcm, gate = 0) => { let s = 0, n = 0; for (let i = 0; i < pcm.length; i++) { const v = pcm[i]; if (Math.abs(v) >= gate) { s += v * v; n++; } } return Math.sqrt(s / Math.max(n, 1)); };

const N = Math.round(DUR * SR), out = new Float32Array(N * 2), hop = SR / FPS;

// 雨声
const rain = decode(path.join(APP, RAIN.file), RAIN.ss, DUR + 0.1), kRain = lin(RAIN_FULL_DB) / rmsOf(rain);
const mono = new Float32Array(N);
let g = 0;
for (let i = 0; i < N && i * 2 + 1 < rain.length; i++) {
  if (i % 48 === 0) { const t = i / SR; g = kRain * (volAt(t) / 100) * seg(t, 0, 0.15) * (1 - smooth(seg(t, EV.MERGE, EV.MERGE + FADE))); }   // 每毫秒更新一次增益
  out[i * 2] += rain[i * 2] * g; out[i * 2 + 1] += rain[i * 2 + 1] * g; mono[i] = (rain[i * 2] + rain[i * 2 + 1]) * 0.5;
}

// 口播
const voice = decode(path.join(HERE, VOICE.file), 0, 30), kVoice = lin(VOICE_DB) / rmsOf(voice, 0.01);
const v0 = Math.round(VOICE.t0 * SR), vn = voice.length >> 1, edge = Math.round(0.01 * SR);
for (let i = 0; i < vn && v0 + i < N; i++) {
  const f = Math.min(1, i / edge, (vn - 1 - i) / edge) * kVoice;
  out[(v0 + i) * 2] += voice[i * 2] * f; out[(v0 + i) * 2 + 1] += voice[i * 2 + 1] * f;
}
console.log(`rain: ×${kRain.toFixed(2)} at 100 · voice: ${(vn / SR).toFixed(3)}s from ${VOICE.t0}s, ×${kVoice.toFixed(2)} (raw ${db(rmsOf(voice, 0.01)).toFixed(1)} dBFS)`);

// 雨声逐帧的起伏（0–1）：这一帧比这条雨声平常的响度高出多少。和音量数字无关，只让气泡跟着雨点轻轻动。
const rms = [];
for (let f = 0; f < Math.round(DUR * FPS); f++) { let s = 0; for (let i = 0; i < hop; i++) { const v = mono[Math.floor(f * hop + i)] || 0; s += v * v; } rms.push(Math.sqrt(s / hop)); }
const live = rms.filter(v => v > 1e-5).sort((a, b) => a - b), q = p => live[Math.min(live.length - 1, Math.floor(live.length * p))] || 0;
const lo = q(0.5), hi = q(0.97);
let prev = 0;
const env = rms.map(v => { const x = Math.max(0, Math.min(1, (v - lo) / (hi - lo + 1e-9))); prev = Math.max(x, prev * 0.72); return +prev.toFixed(3); });

let peak = 0; for (const v of out) peak = Math.max(peak, Math.abs(v));
const norm = peak > 0.95 ? 0.95 / peak : 1;
const pcm16 = Buffer.alloc(out.length * 2);
for (let i = 0; i < out.length; i++) pcm16.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i] * norm)) * 32767), i * 2);
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + pcm16.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm16.length, 40);
const raw = path.join(HERE, 'audio/bed.wav'), fin = path.join(HERE, 'audio/final.wav');
fs.writeFileSync(raw, Buffer.concat([head, pcm16]));

// 整条用一个总增益提到目标响度（各部分之间的比例不变），再用限幅器把峰值压住。
const stat = file => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }); const m = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(), p = [...r.stderr.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].pop(); return { I: m ? +m[1] : NaN, peak: p ? +p[1] : NaN }; };
const I = stat(raw).I, gain = TARGET_LUFS - I;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.76:attack=2:release=60:level=0`, '-ar', String(SR), '-c:a', 'pcm_s16le', fin]);
const F = stat(fin);
console.log(`audio/final.wav · ${DUR}s · raw peak ${peak.toFixed(3)} · ${I} LUFS → gain ${gain.toFixed(2)} dB → ${F.I} LUFS · true peak ${F.peak} dBFS`);

fs.writeFileSync(path.join(HERE, 'env.js'), `// 由 bed.mjs 生成：雨声从片头起逐帧的起伏（0–1），气泡跟着它轻轻动。\nexport const ENV_FPS = ${FPS};\nexport const ENV = ${JSON.stringify(env)};\n`);
console.log(`env.js · ${env.length} frames`);
