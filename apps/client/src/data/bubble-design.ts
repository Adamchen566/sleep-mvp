import {catalog} from './catalog';
import type {Content} from '@sleep/contracts';
import {fitLayers} from '@sleep/playback';
export type Point={x:number;y:number};
export type BubbleItem={id:string;volume:number;position:Point|null};
export type BubbleScene={version:1;active:BubbleItem[]};
export const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n));
export const defaults:BubbleScene={version:1,active:[{id:'nature-rain-01',volume:64,position:null},{id:'nature-fire-01',volume:46,position:null},{id:'asmr-pages-01',volume:30,position:null}]};
export const isSpoken=(id:string)=>catalog.find(c=>c.id===id)?.loop===false;
export const fitMix=(items:BubbleItem[])=>fitLayers(items,item=>isSpoken(item.id));
export function validateScene(value:unknown):BubbleScene{if(!value||typeof value!=='object'||!Array.isArray((value as BubbleScene).active))return structuredClone(defaults);const seen=new Set<string>();return{version:1,active:fitMix((value as BubbleScene).active.filter(x=>x&&catalog.some(c=>c.id===x.id)&&!seen.has(x.id)&&seen.add(x.id))).map(x=>({id:x.id,volume:clamp(Number.isFinite(x.volume)?x.volume:50,0,100),position:x.position&&Number.isFinite(x.position.x)&&Number.isFinite(x.position.y)?{x:clamp(x.position.x,0,1),y:clamp(x.position.y,0,1)}:null}))};}
export const categoryKey=(c:Content)=>c.kind+'/'+(c.category??c.id);
export const prefLabel=(v:number)=>v<20?'少推荐':v<45?'偶尔听':v<70?'喜欢':v<90?'很喜欢':'最常听';
export function decodeWeights(tokens:string[]){const out:Record<string,number>={};for(const token of tokens){const match=/^w:([^:]+):(\d{1,3})$/.exec(token);if(match)out[match[1]]=clamp(Number(match[2]),0,100);}return out;}
export function encodeWeight(tokens:string[],key:string,value:number){return [...tokens.filter(t=>!t.startsWith('w:'+key+':')),'w:'+key+':'+clamp(Math.round(value),0,100)];}
// rgb is the orb colour in the deep-sea palette: water sky-blue, wood kelp, fire coral, paper sand, noise lavender.
export function visual(c:Content){const k=c.category??c.id;const map:Record<string,{label:string;icon:string;rgb:string;theme:string}>={rain:{label:'下雨',icon:'cloud-rain',rgb:'168 200 232',theme:'rain'},fire:{label:'篝火',icon:'campfire',rgb:'244 197 168',theme:'fire'},pages:{label:'翻书',icon:'book-open',rgb:'217 203 163',theme:'book'},ocean:{label:'海浪',icon:'waves',rgb:'140 184 226',theme:'ocean'},waves:{label:'海浪',icon:'waves',rgb:'140 184 226',theme:'ocean'},wind:{label:'晚风',icon:'wind',rgb:'190 222 214',theme:'wind'},forest:{label:'森林',icon:'tree',rgb:'125 190 172',theme:'forest'},stream:{label:'溪流',icon:'drop',rgb:'167 229 211',theme:'stream'}};const byKind:Record<string,string>={noise:'200 184 224',asmr:'217 203 163',knowledge:'178 198 236',fiction:'232 184 196',interview:'190 214 222'};return map[k]??{label:c.title,icon:c.kind==='interview'?'user-circle':c.kind==='noise'?'fan':c.kind==='asmr'?'hand':'book-open',rgb:byKind[c.kind]??'200 184 224',theme:c.kind==='noise'?'fan':'book'};}
export function defaultPoint(index:number,mobile:boolean):Point{return (mobile?[{x:.29,y:.28},{x:.68,y:.49},{x:.32,y:.76}]:[{x:.255,y:.49},{x:.565,y:.39},{x:.795,y:.64}])[index%3];}
// With more than three sounds, an unplaced bubble takes the grid cell farthest (in pixels) from every bubble already on screen.
export function openSpot(placed:Point[],mobile:boolean,width:number,height:number):Point{const cols=mobile?3:4,rows=mobile?4:3;let best={x:.5,y:.5},score=-1;for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const p={x:(c+.5)/cols,y:(r+.5)/rows},d=Math.min(Infinity,...placed.map(q=>Math.hypot((p.x-q.x)*width,(p.y-q.y)*height)));if(d>score){score=d;best=p;}}return best;}
