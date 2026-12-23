// subs.mjs — 从 App 这期故事的分段音频算出逐句字幕时间，写 subs.json（给画面）和 字幕.srt（上传 B 站用）。
// 每段的起点来自 master/manifest.json；段内按标点切句，句子边界吸附到段内最近的停顿（silencedetect）。
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const ID = 'story-mystery-bookshop-letter-01', VOICE = '御姐音';
const DIR = path.join(ROOT, 'content-work/lectures/audio', ID, VOICE);
const segs = JSON.parse(fs.readFileSync(path.join(DIR, 'segments.json'), 'utf8')).segments;
const man = JSON.parse(fs.readFileSync(path.join(DIR, 'master/manifest.json'), 'utf8'));
const start = Object.fromEntries(man.segments.map(s => [s.id, s.start_s]));
const MAX = 30; // 一行最多字数，超过就在逗号处再切

const dur = f => +spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout.trim();
function silences(f) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'silencedetect=n=-42dB:d=0.16', '-f', 'null', '-'], { encoding: 'utf8' });
  const out = [], re = /silence_start: ([\d.]+)[\s\S]*?silence_end: ([\d.]+)/g; let m;
  while ((m = re.exec(r.stderr))) out.push((+m[1] + +m[2]) / 2);
  return out;
}
const len = s => s.replace(/[，。！？；：、“”‘’「」…—\s]/g, '').length;
function split(text) {
  const parts = text.match(/[^。！？；]+[。！？；…]*[”’」]?/g) || [text];
  const out = [];
  for (let p of parts.map(s => s.trim()).filter(Boolean)) {
    while (len(p) > MAX) {
      const cuts = [...p.matchAll(/[，：、]/g)].map(m => m.index + 1).filter(i => i < p.length - 2);
      if (!cuts.length) break;
      const mid = p.length / 2, cut = cuts.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a));
      out.push(p.slice(0, cut)); p = p.slice(cut);
    }
    out.push(p);
  }
  return out;
}

const cues = [];
for (const s of segs) {
  const f = path.join(DIR, 'segments', `${s.id}.wav`), D = dur(f), sil = silences(f), chunks = split(s.text);
  const total = chunks.reduce((a, c) => a + len(c), 0);
  let acc = 0, prev = 0;
  chunks.forEach((c, k) => {
    acc += len(c);
    let b = k === chunks.length - 1 ? D : (D * acc) / total;
    if (k < chunks.length - 1) {
      const near = sil.filter(x => x > prev + 0.4 && Math.abs(x - b) < 1.4).sort((x, y) => Math.abs(x - b) - Math.abs(y - b))[0];
      if (near !== undefined) b = near;
    }
    cues.push({ seg: s.id, part: s.part, a: +(start[s.id] + prev).toFixed(2), b: +(start[s.id] + b).toFixed(2), text: c });
    prev = b;
  });
}
// 句尾多停一会儿，但不压到下一句
for (let i = 0; i < cues.length; i++) {
  const next = cues[i + 1] ? cues[i + 1].a : cues[i].b + 2;
  cues[i].b = +Math.min(next - 0.08, cues[i].b + 0.6).toFixed(2);
}
const total = man.duration_seconds;
fs.writeFileSync(path.join(HERE, 'subs.json'), JSON.stringify({ id: ID, voice: VOICE, duration: total, cues }, null, 1) + '\n');
const ts = x => { const ms = Math.round(x * 1000), h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(ms % 1000).padStart(3, '0')}`; };
fs.writeFileSync(path.join(HERE, '字幕.srt'), cues.map((c, i) => `${i + 1}\n${ts(c.a)} --> ${ts(c.b)}\n${c.text.replace(/[，。；]$/, '')}\n`).join('\n'));
const longest = cues.reduce((a, c) => Math.max(a, len(c.text)), 0);
console.log(`${cues.length} cues from ${segs.length} segments · longest ${longest} chars · audio ${total}s`);
