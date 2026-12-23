// bed.mjs — 整条音轨 audio/final.wav：App 里这期故事的原音频（御姐音 master）+ 很轻的雨声垫底。没有配乐和音效。
// 雨声比人声低约 18 LU，开头 3 秒淡入，收尾段分两步收小，片尾 6 秒淡出。最后统一到 −15 LUFS、真峰值 ≤ −2 dBTP。
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../..');
const VOICE = path.join(ROOT, 'content-work/lectures/audio/story-mystery-bookshop-letter-01/御姐音/master/story-mystery-bookshop-letter-01-御姐音.wav');
const RAIN = path.join(ROOT, 'apps/client/public/content-test/audio/nature-rain-01.mp3');
const { DUR } = JSON.parse(fs.readFileSync(path.join(HERE, 'timing.json'), 'utf8'));
const TARGET = -15;

const n = 6, xf = 4; // 6 段雨声交叉淡化接起来，避开循环接缝
const inputs = ['-i', VOICE, ...Array.from({ length: n }, () => ['-i', RAIN]).flat()];
let chain = '', last = '[1:a]';
for (let i = 2; i <= n; i++) { chain += `${last}[${i}:a]acrossfade=d=${xf}:c1=qsin:c2=qsin[r${i}];`; last = `[r${i}]`; }
const fadeOut = DUR - 6;
// 跟画面一致：收尾段（438 秒起）雨声降到 0.65，故事说“雨渐渐小了”（499.8 秒）以后再降到 0.4
const rainGain = 'if(lt(t,438),1,if(lt(t,478),1-0.35*(t-438)/40,if(lt(t,500),0.65,if(lt(t,530),0.65-0.25*(t-500)/30,0.4))))';
const graph = chain +
  `${last}atrim=0:${DUR},asetpts=N/SR/TB,aformat=sample_rates=48000:channel_layouts=stereo,volume=-18dB,` +
  `volume='${rainGain}':eval=frame,afade=t=in:d=3,afade=t=out:st=${fadeOut}:d=6[rain];` +
  `[0:a]aformat=sample_rates=48000:channel_layouts=stereo,apad=whole_dur=${DUR}[v];` +
  `[v][rain]amix=inputs=2:normalize=0:duration=first[m]`;
const raw = path.join(HERE, 'audio/mix.wav'), fin = path.join(HERE, 'audio/final.wav');
execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', graph, '-map', '[m]', '-c:a', 'pcm_s24le', raw]);

const stat = f => { const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', f, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8' }); const m = [...r.stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop(), p = [...r.stderr.matchAll(/Peak:\s+(-?[\d.]+) dBFS/g)].pop(); return { I: m ? +m[1] : NaN, peak: p ? +p[1] : NaN }; };
const A = stat(raw), gain = TARGET - A.I;
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', raw, '-af', `volume=${gain.toFixed(2)}dB,alimiter=limit=0.70:attack=3:release=80:level=0`, '-ar', '48000', '-c:a', 'pcm_s16le', fin]);
const F = stat(fin);
console.log(`audio/final.wav · ${DUR}s · mix ${A.I} LUFS → +${gain.toFixed(2)} dB → ${F.I} LUFS · true peak ${F.peak} dBFS`);
