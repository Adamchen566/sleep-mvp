import type {Layer} from '@sleep/contracts';
export {SessionClock,DEFAULT_DURATION_MS,FADE_MS} from './clock';
export const TRACK_HEADROOM=Math.pow(10,-1/20)/3;
export function validateLayers(layers:Layer[]):void{
  if(layers.length>3)throw new Error('最多同时播放3种声音，请先移除或替换一种。');
  if(new Set(layers.map(x=>x.contentId)).size!==layers.length)throw new Error('这条声音已经在组合中了。');
  for(const x of layers)if(!x.contentId||!Number.isFinite(x.gain)||x.gain<0||x.gain>1)throw new Error('声音或音量设置无效。');
}
export class RevisionGate {private revision=0;next(){return ++this.revision;}current(id:number){return id===this.revision;}get value(){return this.revision;}}
