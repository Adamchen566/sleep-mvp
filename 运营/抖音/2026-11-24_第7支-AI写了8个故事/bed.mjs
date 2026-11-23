#!/usr/bin/env node
// bed.mjs — 做整条音轨（audio/final.wav）：两句克隆口播 + 三小段 App 故事原声 + 垫底雨声。没有配乐和音效。
// 每段人声单独拉到同一个平均电平（克隆口播和故事原声响度一致），并导出人声逐帧起伏（env.js）。用法：node bed.mjs
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUR, CLIPS, BED, bedAt } from './timeline.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..'), APP = path.join(ROOT, 'apps/client/public/content-test/audio');
const SR = 48000, FPS = 30, TARGET_LUFS = -14.0, VOICE_DB = -20, BED_FULL_DB = -24;

const decode = (file, ss, dur) => {
  const buf = execFileSync('ffmpeg', ['-v', 'error', '-ss', String(ss), '-t', String(dur), '-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-'], { maxBuffer: 1 << 28 });
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength >> 2);
};
const lin = d => Math.pow(10, d / 20);
const rmsOf = (pcm, gate = 0) => { let s = 0, n = 0; for (const v of pcm) if (Math.abs(v) >= gate) { s += v * v; n++; } return Math.sqrt(s / Math.max(n, 1)); };
const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));

const N = Math.round(DUR * SR), out = new Float32Array(N * 2), vMono = new Float32Array(N);
const log = [];
for (const c of CLIPS) {
  const file = c.kind === 'me' ? path.join(HERE, c.file) : path.join(ROOT, c.file);
  const pcm = decode(file, c.ss, c.len), k = lin(VOICE_DB) / rmsOf(pcm, 0.01);
  const n = pcm.length >> 1, a = Math.round(c.at * SR), edge = Math.round(0.03 * SR);
  for (let i = 0; i < n && a + i < N; i++) {
    const f = Math.min(1, i / edge, (n - 1 - i) / edge) * k, l = pcm[i * 2] * f, r = pcm[i * 2 + 1] * f;
    out[(a + i) * 2] += l; out[(a + i) * 2 + 1] += r; vMono[a + i] = (l + r) / 2;
  }
  log.push(`${c.kind}${c.n ?? ''} ${c.at}–${(c.at + n / SR).toFixed(2)}s ×${k.toFixed(2)}`);
}

const bed = decode(path.join(APP, BED.file), BED.ss, DUR + 0.1), kB = lin(BED_FULL_DB) / rmsOf(bed);
let g = 0;
for (let i = 0; i < N && i * 2 + 1 < bed.length; i++) {
  if (i % 48 === 0) { const t = i / SR; g = kB * bedAt(t) * seg(t, 0, 0.1); }
  out[i * 2] += bed[i * 2] * g; out[i * 2 + 1] += bed[i * 2 + 1] * g;
}

const hop = SR / FPS, rms = [];
for (let f = 0; f < Math.round(DUR * FPS); f++) { let s = 0; for (let i = 0; i < hop; i++) { const v = vMono[Math.floor(f * hop + i)] || 0; s += v * v; } rms.push(Math.sqrt(s / hop)); }
const live = rms.filter(v => v > 1e-5).sort((a, b) => a - b), q = p => live[Math.min(live.length - 1, Math.floor(live.length * p))] || 0;
const lo = q(0.3), hi = q(0.97); let prev = 0;
const env = rms.map(v => { const x = Math.max(0, Math.min(1, (v - lo) / (hi - lo + 1e-9))); prev = Math.max(x, prev * 0.75); return +prev.toFixed(3); });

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
console.log(log.join('\n'));
console.log(`audio/final.wav · ${DUR}s · ${I} LUFS → gain ${gain.toFixed(2)} dB → ${F.I} LUFS · true peak ${F.peak} dBFS`);
fs.writeFileSync(path.join(HERE, 'env.js'), `// 由 bed.mjs 生成：人声逐帧的起伏（0–1）。\nexport const ENV_FPS = ${FPS};\nexport const ENV_V = ${JSON.stringify(env)};\n`);
