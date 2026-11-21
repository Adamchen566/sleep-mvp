#!/usr/bin/env node
// mix.mjs — 用 App 里的真实音频，按 App 的增益算法做整条音轨（audio/final.wav）。用法：node mix.mjs
// 增益 = 气泡音量/100 × 余量（环境声用 loopHeadroom，人声用 spokenGain），和 apps/client/src/audio/web.ts 的 startTrack 一致。
// 例外只有一处：开头独奏的白噪音额外提高 WHITE_BOOST_DB（见 timeline.js）。
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUR, T, APP, WHITE_BOOST_DB } from './timeline.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const A = id => path.resolve(HERE, '../../../apps/client/public/content-test/audio', id + '.mp3');
const TARGET_LUFS = -14.5, f = n => n.toFixed(3), ms = s => Math.round(s * 1000);
const loop = v => (v / 100) * APP.loopHeadroom, voice = v => (v / 100) * APP.spokenGain;

const whiteLen = T.SHUF + 0.3 - T.PLAY, bedLen = T.TIMER_END - T.STORY0, nextLen = T.TIMER_END - T.NEXT0;
const inputs = [
  ['-ss', '10', '-t', f(whiteLen), '-i', A(APP.white.id)],
  ['-i', A(APP.story.id)],
  ...APP.beds.map(b => ['-stream_loop', '-1', '-t', f(bedLen), '-i', A(b.id)]),
  ['-t', f(nextLen), '-i', A(APP.next.id)],
].flat();
const st = 'aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo';
const delay = s => `adelay=${ms(s)}:all=1`;
const chains = [
  `[0:a]${st},volume=${f(loop(APP.white.vol) * 10 ** (WHITE_BOOST_DB / 20))},afade=t=in:d=0.4,afade=t=out:st=${f(whiteLen - 0.3)}:d=0.3,${delay(T.PLAY)}[w]`,
  `[1:a]${st},volume=${f(voice(APP.story.vol))},${delay(T.STORY0)}[s]`,
  ...APP.beds.map((b, i) => `[${2 + i}:a]${st},volume=${f(loop(b.vol))},afade=t=in:d=0.3,${delay(T.STORY0)}[b${i}]`),
  `[${2 + APP.beds.length}:a]${st},volume=${f(voice(APP.next.vol))},${delay(T.NEXT0)}[n]`,
];
const labels = ['[w]', '[s]', ...APP.beds.map((_, i) => `[b${i}]`), '[n]'].join('');
// 定时结束前 10 秒总音量直线降到 0（afade 的默认曲线 tri 就是直线），之后补静音到片长。
const master = gain => `${labels}amix=inputs=${3 + APP.beds.length}:normalize=0:duration=longest,afade=t=out:st=${f(T.FADE0)}:d=${APP.fade},apad,atrim=0:${f(DUR)},volume=${gain.toFixed(2)}dB,alimiter=limit=0.84:attack=3:release=80:level=0[out]`;
const ff = (graph, map, out) => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', ...inputs, '-filter_complex', graph, '-map', map, ...out], { encoding: 'utf8', maxBuffer: 1 << 28 }); if (r.status !== 0) { console.error(r.stderr.slice(-2000)); throw new Error('ffmpeg failed'); } return r.stderr; };
const lufs = text => +[...text.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()[1];
const measure = gain => lufs(ff([...chains, master(gain), '[out]ebur128[m]'].join(';'), '[m]', ['-f', 'null', '-']));

// 先量一遍整条的响度，再用一个总增益提到目标值；所有声音之间的比例不变。
const I0 = measure(0), gain = TARGET_LUFS - I0;
const fin = path.join(HERE, 'audio/final.wav');
ff([...chains, master(gain)].join(';'), '[out]', ['-ar', '48000', '-c:a', 'pcm_s16le', fin]);
const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', fin, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 28 });
const peak = [...r.stderr.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].pop();
console.log(`audio/final.wav · ${DUR.toFixed(3)}s · before ${I0} LUFS → master gain ${gain.toFixed(2)} dB → ${lufs(r.stderr)} LUFS · true peak ${peak ? peak[1] : '?'} dBFS`);
console.log(`gains: white ×${(loop(APP.white.vol) * 10 ** (WHITE_BOOST_DB / 20)).toFixed(3)} (app ×${loop(APP.white.vol).toFixed(3)}) · story ×${voice(APP.story.vol).toFixed(3)} · beds ×${loop(25).toFixed(3)}`);
console.log(`times: story ${T.STORY0.toFixed(2)}–${T.STORY1.toFixed(2)} · next ${T.NEXT0.toFixed(2)} · fade ${T.FADE0.toFixed(2)} · timer end ${T.TIMER_END.toFixed(2)} · card ${T.CARD.toFixed(2)}`);
