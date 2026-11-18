import type {Layer} from '@sleep/contracts';
export {SessionClock,DEFAULT_DURATION_MS,FADE_MS} from './clock';
export const TRACK_HEADROOM=Math.pow(10,-1/20)/3;
// Product rule: five sounds at most, and only one spoken item, because two voices cannot both be followed.
export const MAX_LAYERS=5;
export const MAX_SPOKEN=1;
/** Trims a mix saved under an older limit, keeping the earliest entries. */
export function fitLayers<T>(items:T[],spoken:(item:T)=>boolean):T[]{let voices=0;return items.filter(item=>!spoken(item)||voices++<MAX_SPOKEN).slice(0,MAX_LAYERS);}
// Up to three sounds keep the original headroom; beyond that each track shares it so the mix still cannot clip.
export const trackHeadroom=(count:number)=>TRACK_HEADROOM*3/Math.max(3,count);
// Spoken files are delivered at -16 LUFS with peaks at -1.5 dBTP, like a podcast, so they skip the loop headroom. 0.8 keeps
// their peaks at 0.67, leaving room for the loops beneath (at most 0.30 together, from -12 dBFS peaks) without clipping.
export const SPOKEN_GAIN=0.8;
export const layerHeadroom=(loop:boolean,count:number)=>loop?trackHeadroom(count):SPOKEN_GAIN;
export function validateLayers(layers:Layer[]):void{
  if(layers.length>MAX_LAYERS)throw new Error('最多同时播放'+MAX_LAYERS+'种声音，请先移除一种。');
  if(layers.filter(x=>!x.loop).length>MAX_SPOKEN)throw new Error('人声内容一次只能播放一条。');
  if(new Set(layers.map(x=>x.contentId)).size!==layers.length)throw new Error('这条声音已经在组合中了。');
  for(const x of layers)if(!x.contentId||!Number.isFinite(x.gain)||x.gain<0||x.gain>1)throw new Error('声音或音量设置无效。');
}
export class RevisionGate {private revision=0;next(){return ++this.revision;}current(id:number){return id===this.revision;}get value(){return this.revision;}}
