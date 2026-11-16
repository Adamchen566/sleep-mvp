import {getLocal,setLocal} from '../storage/local';
import {api} from './api';
import type {Mood} from './recommendations';

export type Rating='fast'|'ok'|'none';
export type ListeningSession={key:string;startedAt:number;contentIds:string[];mood:Mood|null;playedMs:number;state:'open'|'rated'|'skipped'};
export const ratings:[Rating,string][]=[['fast','合适'],['ok','一般'],['none','不合适']];
// How far one answer moves the weight of every sound category heard that night.
export const ratingShift:Record<Rating,number>={fast:6,ok:2,none:-8};
// Playback separated by less than this counts as the same night.
export const SESSION_GAP=4*3600000;
// A "night" runs from noon to noon in local time, so a mood picked at 23:30 still holds at 00:30.
export function nightOf(time:number){const d=new Date(time-12*3600000);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
export async function loadMood(){const saved=await getLocal<{night:string;mood:Mood}|null>('tonight-mood',null);return saved&&saved.night===nightOf(Date.now())?saved.mood:null;}
export const saveMood=(mood:Mood|null)=>setLocal('tonight-mood',mood?{night:nightOf(Date.now()),mood}:null);
export const loadSession=()=>getLocal<ListeningSession|null>('listening-session',null);
export const saveSession=(session:ListeningSession|null)=>setLocal('listening-session',session);
// Ask the next morning only: the night is over (5+ hours since it began) and at least 10 minutes were actually heard.
export const shouldAsk=(session:ListeningSession|null,now=Date.now())=>!!session&&session.state==='open'&&session.playedMs>=10*60000&&now-session.startedAt>=5*3600000;
export const submitRating=(session:ListeningSession,rating:Rating)=>api('/ratings','POST',{sessionKey:session.key,rating,contentIds:session.contentIds,mood:session.mood,playedMs:Math.round(session.playedMs)});
export const loadOnboarded=()=>getLocal<boolean>('onboarding:v1',false);
export const saveOnboarded=()=>setLocal('onboarding:v1',true);
// First-run interests become starting preference weights. The spoken topics are the categories spoken content is filed under, so they also decide which recordings are recommended.
export const interests:[string,string][]=[['nature/rain','雨声'],['nature/ocean','海浪'],['nature/stream','溪流'],['nature/forest','林间'],['nature/fire','篝火'],['noise/white','白噪音'],['noise/pink','粉红噪音'],['noise/brown','棕色噪音'],['asmr/pages','翻书'],['knowledge/economy','经济'],['knowledge/technology','科技'],['knowledge/history','历史'],['knowledge/science','科普'],['knowledge/business','商业'],['fiction/daily','温和故事'],['fiction/suspense','悬疑故事'],['interview/talk','访谈']];
export const INTEREST_WEIGHT=80;
// A manuscript worth reading tonight: a loved topic (weight 70+), or a gentle story when the mood is "想听故事". Horror only for those who asked for it.
export function suggestReading<T extends {id:string;kind:string;category?:string}>(items:T[],weights:Record<string,number>,mood:Mood|null,night:string):T|null{
  const score=(m:T)=>{const key=m.kind+'/'+(m.category??m.id),story=mood==='story'&&m.kind==='fiction';return (weights[key]??(story?50:0))+(story?30:0)-(m.category==='horror'&&(weights[key]??0)<70?100:0);};
  const ranked=items.map(m=>({m,s:score(m)})).filter(x=>x.s>=70).sort((a,b)=>b.s-a.s);if(!ranked.length)return null;
  const top=ranked.filter(x=>x.s===ranked[0].s).map(x=>x.m);let h=0;for(const ch of night)h=(h*31+ch.charCodeAt(0))>>>0;return top[h%top.length];
}
