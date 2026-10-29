import type {Content,Layer} from '@sleep/contracts';
import {api} from './api';
import {categoryKey} from '../data/bubble-design';
export type RecommendationInput={weights:Record<string,number>;favorites:string[];current:Layer[];recentIds:string[]};
export type RecommendationResult={source:'deepseek'|'rule';reason:string;cached:boolean;model:string|null;layers:Layer[];candidateVersion:string};
export function localRecommendation(catalog:Content[],input:RecommendationInput):RecommendationResult{
  const pool=catalog.filter(c=>!!c.approval&&!c.manualOnly&&['nature','noise','asmr'].includes(c.kind));
  const score=(c:Content)=>(input.weights[categoryKey(c)]??50)/100+(input.favorites.includes(c.id)?.10:0)-(input.current.some(x=>x.contentId===c.id)?.04:0)-(input.recentIds.includes(c.id)?.12:0);
  const kindOrder=(c:Content)=>({nature:0,noise:1,asmr:2} as Record<string,number>)[c.kind]??3,ranked=[...pool].sort((a,b)=>score(b)-score(a)||kindOrder(a)-kindOrder(b)||a.id.localeCompare(b.id)),selected:Content[]=[];
  for(const strict of [true,false])for(const c of ranked)if(selected.length<3&&!selected.some(p=>categoryKey(p)===categoryKey(c)||(strict&&p.kind===c.kind)))selected.push(c);
  return {source:'rule',reason:'network_error',cached:false,model:null,candidateVersion:'local',layers:selected.map(c=>({contentId:c.id,gain:input.current.find(l=>l.contentId===c.id)?.gain??.45,loop:c.loop}))};
}
export async function requestRecommendation(catalog:Content[],input:RecommendationInput):Promise<RecommendationResult>{
  try{const result=await api<RecommendationResult>('/recommendations','POST',{requestId:crypto.randomUUID(),...input});const allowed=new Set(catalog.filter(c=>!!c.approval&&!c.manualOnly&&['nature','noise','asmr'].includes(c.kind)).map(c=>c.id));if(!['deepseek','rule'].includes(result.source)||!Array.isArray(result.layers)||result.layers.length<1||result.layers.length>3||new Set(result.layers.map(l=>l.contentId)).size!==result.layers.length||!result.layers.every(l=>allowed.has(l.contentId)&&typeof l.gain==='number'&&Number.isFinite(l.gain)&&l.gain>=0&&l.gain<=1&&typeof l.loop==='boolean'))throw new Error('Invalid recommendation');return result;}
  catch{return localRecommendation(catalog,input);}
}
