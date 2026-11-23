#!/usr/bin/env node
// bed.mjs — 做整条音轨（audio/final.wav）：App 里这期故事的两段原音频 + 垫底的海浪。没有配乐和音效。
// 并导出人声和雨声逐帧的起伏（env.js），画面里两个气泡分别跟着它们动。用法：node bed.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUR, STORY, BED, bedAt } from './timeline.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..'), APP = path.join(ROOT, 'apps/client/public/content-test/audio');
const SR = 48000, FPS = 30, TARGET_LUFS = -14.0;
const VOICE_DB = -20, BED_FULL_DB = -24;   // 人声有声部分的平均电平；海浪在 bedAt=1 时的平均电平（实际 0.32 → 约 −34，比人声低 14 dB）

const decode = (file, ss, dur) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(ss), '-t', String(dur), '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2);
};
const lin = d => Math.pow(10, d / 20);
const rmsOf = (pcm, gate = 0) => { let s = 0, n = 0; for (const v of pcm) if (Math.abs(v) >= gate) { s += v * v; n++; } return Math.sqrt(s / Math.max(n, 1)); };
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

const N = Math.round(DUR * SR), out = new Float32Array(N * 2), vMono = new Float32Array(N), rMono = new Float32Array(N);

// 故事人声：两段用同一个增益（保持 App 里的相对响度）
const parts = STORY.parts.map(p => ({ ...p, pcm: decode(path.join(ROOT, p.file), p.ss, p.len) }));
const kV = lin(VOICE_DB) / rmsOf(Float32Array.from(parts.flatMap(p => Array.from(p.pcm))), 0.01);
for (const p of parts) {
  const n = p.pcm.length >> 1, a = Math.round(p.at * SR), edge = Math.round(0.02 * SR);
  for (let i = 0; i < n && a + i < N; i++) {
    const f = Math.min(1, i / edge, (n - 1 - i) / edge) * kV, l = p.pcm[i * 2] * f, r = p.pcm[i * 2 + 1] * f;
    out[(a + i) * 2] += l; out[(a + i) * 2 + 1] += r; vMono[a + i] = (l + r) / 2;
  }
}

// 海浪
const rain = decode(path.join(APP, BED.file), BED.ss, DUR + 0.1), kR = lin(BED_FULL_DB) / rmsOf(rain);
let g = 0;
for (let i = 0; i < N && i * 2 + 1 < rain.length; i++) {
  if (i % 48 === 0) { const t = i / SR; g = kR * bedAt(t) * seg(t, 0, 0.1); }
  out[i * 2] += rain[i * 2] * g; out[i * 2 + 1] += rain[i * 2 + 1] * g; rMono[i] = (rain[i * 2] + rain[i * 2 + 1]) / 2;
}

// 逐帧起伏（0–1）
const envOf = mono => {
  const hop = SR / FPS, rms = [];
  for (let f = 0; f < Math.round(DUR * FPS); f++) { let s = 0; for (let i = 0; i < hop; i++) { const v = mono[Math.floor(f * hop + i)] || 0; s += v * v; } rms.push(Math.sqrt(s / hop)); }
  const live = rms.filter(v => v > 1e-5).sort((a, b) => a - b), q = p => live[Math.min(live.length - 1, Math.floor(live.length * p))] || 0;
  const lo = q(0.3), hi = q(0.97); let prev = 0;
  return rms.map(v => { const x = Math.max(0, Math.min(1, (v - lo) / (hi - lo + 1e-9))); prev = Math.max(x, prev * 0.75); return +prev.toFixed(3); });
};
const envV = envOf(vMono), envR = envOf(rMono);

const pcm16 = Buffer.alloc(out.length * 2);
for (let i = 0; i < out.length; i++) pcm16.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[i])) * 32767), i * 2);
const head = Buffer.alloc(44);
head.write('RIFF', 0); head.writeUInt32LE(36 + pcm16.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
head.writeUInt32LE(SR, 24); head.writeUInt32LE(SR * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm16.length, 40);
const raw = path.join(HERE, 'audio/bed.wav'), fin = path.join(HERE, 'audio/final.wav');
fs.writeFileSync(raw, Buffer.concat([head, pcm16]));

const stat = file => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }); const m = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(), p = [...r.stderr.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].pop(); return { I: m ? +m[1] : NaN, peak: p ? +p[1] : NaN }; };
const I = stat(raw).I, gain = TARGET_LUFS - I;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.72:attack=2:release=60:level=0`, '-ar', String(SR), '-c:a', 'pcm_s16le', fin]);
const F = stat(fin);
console.log(`audio/final.wav · ${DUR}s · ${I} LUFS → gain ${gain.toFixed(2)} dB → ${F.I} LUFS · true peak ${F.peak} dBFS`);

fs.writeFileSync(path.join(HERE, 'env.js'), `// 由 bed.mjs 生成：人声（V）和海浪（R）逐帧的起伏（0–1）。\nexport const ENV_FPS = ${FPS};\nexport const ENV_V = ${JSON.stringify(envV)};\nexport const ENV_R = ${JSON.stringify(envR)};\n`);
console.log(`env.js · ${envV.length} frames`);
