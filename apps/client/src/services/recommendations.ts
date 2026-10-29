import type {Content,Layer} from '@sleep/contracts';
import {api} from './api';
import {categoryKey} from '../data/bubble-design';
export type Mood='racing'|'tired'|'story'|'quiet';
export const moods:[Mood,string][]=[['racing','停不下来'],['tired','有点累'],['story','想听故事'],['quiet','只要安静']];
export type RecommendationInput={weights:Record<string,number>;favorites:string[];current:Layer[];recentIds:string[];mood?:Mood|null};
export type RecommendationResult={source:'deepseek'|'rule';reason:string;why?:string;cached:boolean;model:string|null;layers:Layer[];candidateVersion:string};
// Mirrors apps/api/src/recommendations.ts so the offline fallback reacts to tonight's mood the same way.
const moodBoost:Record<Mood,Record<string,number>>={racing:{noise:.15,'nature/rain':.06,'nature/ocean':.06,'nature/stream':.06,asmr:-.08},tired:{nature:.12,noise:-.04},story:{'asmr/pages':.1,'asmr/writing':.08,'nature/fire':.06},quiet:{'noise/brown':.1,'noise/pink':.08,nature:.04,asmr:-.1}};
const moodText:Record<Mood,string>={racing:'思绪停不下来',tired:'有点累',story:'想听点故事',quiet:'只要安静'};
const soundNames:Record<string,string>={rain:'雨声',ocean:'海浪',stream:'溪流',forest:'林间声',wind:'风声',fire:'篝火',tapping:'轻敲',pages:'翻页',brushing:'刷擦',writing:'书写',white:'白噪音',pink:'粉红噪音',brown:'棕色噪音'};
const soundName=(c:Content)=>soundNames[c.category??'']??c.title;
export function localRecommendation(catalog:Content[],input:RecommendationInput):RecommendationResult{
  const mood=input.mood??null,limit=mood==='quiet'?2:3;
  const pool=catalog.filter(c=>!!c.approval&&!c.manualOnly&&['nature','noise','asmr'].includes(c.kind));
  const boost=(c:Content)=>mood?(moodBoost[mood][categoryKey(c)]??0)+(moodBoost[mood][c.kind]??0):0;
  const score=(c:Content)=>(input.weights[categoryKey(c)]??50)/100+(input.favorites.includes(c.id)?.10:0)-(input.current.some(x=>x.contentId===c.id)?.04:0)-(input.recentIds.includes(c.id)?.12:0)+boost(c);
  const kindOrder=(c:Content)=>({nature:0,noise:1,asmr:2} as Record<string,number>)[c.kind]??3,ranked=[...pool].sort((a,b)=>score(b)-score(a)||kindOrder(a)-kindOrder(b)||a.id.localeCompare(b.id)),selected:Content[]=[];
  for(const strict of [true,false])for(const c of ranked)if(selected.length<limit&&!selected.some(p=>categoryKey(p)===categoryKey(c)||(strict&&p.kind===c.kind)))selected.push(c);
  const explicit=selected.filter(c=>(input.weights[categoryKey(c)]??50)>50).sort((a,b)=>input.weights[categoryKey(b)]-input.weights[categoryKey(a)])[0],lead=explicit??selected[0],rest=selected.filter(c=>c!==lead).map(soundName);
  const why=lead?(mood?`今晚${moodText[mood]}，`:'')+(explicit?`以你偏好的${soundName(lead)}为主`:`从${soundName(lead)}开始`)+(rest.length?`，配上${rest.join('和')}`:'')+(mood==='quiet'?'，只留两层、音量放低':'')+'。':'';
  return {source:'rule',reason:'network_error',why,cached:false,model:null,candidateVersion:'local',layers:selected.map(c=>({contentId:c.id,gain:input.current.find(l=>l.contentId===c.id)?.gain??(mood==='quiet'?.3:.45),loop:c.loop}))};
}
export async function requestRecommendation(catalog:Content[],input:RecommendationInput):Promise<RecommendationResult>{
  try{const {mood,...rest}=input;const result=await api<RecommendationResult>('/recommendations','POST',{requestId:crypto.randomUUID(),...rest,...(mood?{mood}:{})});const allowed=new Set(catalog.filter(c=>!!c.approval&&!c.manualOnly&&['nature','noise','asmr'].includes(c.kind)).map(c=>c.id));if(!['deepseek','rule'].includes(result.source)||!Array.isArray(result.layers)||result.layers.length<1||result.layers.length>3||new Set(result.layers.map(l=>l.contentId)).size!==result.layers.length||!result.layers.every(l=>allowed.has(l.contentId)&&typeof l.gain==='number'&&Number.isFinite(l.gain)&&l.gain>=0&&l.gain<=1&&typeof l.loop==='boolean'))throw new Error('Invalid recommendation');return {...result,why:typeof result.why==='string'&&result.why.length<=80?result.why:undefined};}
  catch{return localRecommendation(catalog,input);}
}
