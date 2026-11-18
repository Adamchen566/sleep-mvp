import type {Content,Layer} from '@sleep/contracts';
import {categoryKey} from '../data/bubble-design';
import {interests,nightOf} from './night';
export type Mood='racing'|'tired'|'story'|'quiet';
export const moods:[Mood,string][]=[['racing','停不下来'],['tired','有点累'],['story','想听故事'],['quiet','只要安静']];
/** When each spoken item was last heard and for how long in total. Kept on this device only. */
export type Heard=Record<string,{at:number;ms:number}>;
export type RecommendationInput={weights:Record<string,number>;favorites:string[];current:Layer[];recentIds:string[];mood?:Mood|null;heard?:Heard;timerMinutes?:number;now?:number};
export type Recommendation={layers:Layer[];why:string;voiceId:string|null};

// The first-version recommender. It runs on the phone, calls no AI service and sends nothing anywhere. It answers "what should play
// tonight" with at most one spoken item over a small bed of looping sounds, using only what the listener has told the app: topic
// preferences (first-run interests, sliders, morning ratings), favourites, tonight's state, and what was heard or suggested recently.
// Every score is on the 0–1 scale of a preference weight, so each adjustment below reads as "worth this many preference points".

// A topic chosen as an interest starts at 80, so 70 and above means the listener asked for it.
export const ASKED=70;
const FAVOURITE=.10,IN_MIX=.04,JUST_SUGGESTED=.12;
// Spoken content is not replayed like a sound: something new comes first, and something just heard waits about two weeks.
const UNHEARD=.15,HEARD=.30,HEARD_FADES_MS=14*86400000;
// A recording about as long as the sleep timer fits best (the library is made in 15- and 60-minute lengths); four times longer or shorter earns nothing.
const LENGTH_FIT=.08;
// Small enough to never outrank a real preference or a clear length mismatch, large enough to rotate near-equal choices from night to night.
const NIGHTLY_VARIETY=.03;
const VOICE_GAIN=.85,BED_GAIN=.25,MIX_GAIN=.45,QUIET_GAIN=.3;
// Tonight's state nudges the looping sounds per kind or category.
const moodBoost:Record<Mood,Record<string,number>>={racing:{noise:.15,'nature/rain':.06,'nature/ocean':.06,'nature/stream':.06,asmr:-.08},tired:{nature:.12,noise:-.04},story:{'asmr/pages':.1,'asmr/writing':.08,'nature/fire':.06},quiet:{'noise/brown':.1,'noise/pink':.08,nature:.04,asmr:-.1}};
const moodText:Record<Mood,string>={racing:'思绪停不下来',tired:'有点累',story:'想听点故事',quiet:'只要安静'};
export const soundNames:Record<string,string>={rain:'雨声',ocean:'海浪',stream:'溪流',forest:'林间声',wind:'风声',fire:'篝火',tapping:'轻敲',pages:'翻页',brushing:'刷擦',writing:'书写',white:'白噪音',pink:'粉红噪音',brown:'棕色噪音',train:'列车声',car:'车内声',boat:'船舱声',ventilation:'通风声',purring:'猫咪呼噜'};
const soundName=(c:Content)=>soundNames[c.category??'']??c.title;
const topicNames=Object.fromEntries(interests);
const hash=(text:string)=>{let h=0;for(const ch of text)h=(h*31+ch.charCodeAt(0))>>>0;return h;};

export function recommend(catalog:Content[],input:RecommendationInput):Recommendation{
  const mood=input.mood??null,now=input.now??Date.now(),timer=input.timerMinutes??30,heard=input.heard??{},night=nightOf(now);
  const weight=(c:Content)=>input.weights[categoryKey(c)]??50;
  const shared=(c:Content)=>weight(c)/100+(input.favorites.includes(c.id)?FAVOURITE:0)-(input.current.some(x=>x.contentId===c.id)?IN_MIX:0)-(input.recentIds.includes(c.id)?JUST_SUGGESTED:0);
  const offered=catalog.filter(c=>!!c.approval&&!c.manualOnly);

  // 1. One spoken item, or none. "只要安静" never gets a voice. "想听故事" gets a story even from someone who set no interests.
  //    Otherwise a voice appears only for topics the listener asked for. Suspense needs to be asked for in every case, and the
  //    explicit-only items (怪谈, stimulation 3) are already marked manualOnly in the catalog.
  const spoken=mood==='quiet'?[]:offered.filter(c=>!c.loop&&((c.stimulation??1)<2||weight(c)>=ASKED)&&(mood==='story'?c.kind==='fiction':weight(c)>=ASKED));
  const freshness=(c:Content)=>{const h=heard[c.id];return !h||h.ms<Math.min(600000,c.durationMs/2)?UNHEARD:-HEARD*Math.max(0,1-(now-h.at)/HEARD_FADES_MS);};
  const lengthFit=(c:Content)=>LENGTH_FIT*Math.max(0,1-Math.abs(Math.log2(c.durationMs/60000/timer))/2);
  const variety=(c:Content)=>NIGHTLY_VARIETY*(hash(c.id+'|'+night)%1000)/1000;
  const voiceScore=(c:Content)=>shared(c)+freshness(c)+lengthFit(c)+variety(c);
  const voice=[...spoken].sort((a,b)=>voiceScore(b)-voiceScore(a)||a.id.localeCompare(b.id))[0]??null;

  // 2. The looping sounds: three on their own, two under a voice or when the night should be quiet, never two from one category.
  const boost=(c:Content)=>mood?(moodBoost[mood][categoryKey(c)]??0)+(moodBoost[mood][c.kind]??0):0;
  const kindOrder=(c:Content)=>({nature:0,noise:1,asmr:2} as Record<string,number>)[c.kind]??3;
  const ranked=offered.filter(c=>c.loop).sort((a,b)=>shared(b)+boost(b)-shared(a)-boost(a)||kindOrder(a)-kindOrder(b)||a.id.localeCompare(b.id));
  const limit=voice||mood==='quiet'?2:3,bed:Content[]=[];
  for(const strict of [true,false])for(const c of ranked)if(bed.length<limit&&!bed.some(p=>categoryKey(p)===categoryKey(c)||(strict&&p.kind===c.kind)))bed.push(c);

  // 3. One sentence the listener can check against what they told the app.
  const tonight=mood&&!(voice&&mood==='story')?`今晚${moodText[mood]}，`:'',names=bed.map(soundName);
  let why='';
  if(voice)why=(mood==='story'?'今晚想听点故事，选了':tonight+`按你喜欢的${topicNames[categoryKey(voice)]??'内容'}，选了`)+`《${voice.title}》`+(names.length?`，配上${names.join('和')}`:'')+'。';
  else if(bed.length){const explicit=bed.filter(c=>weight(c)>50).sort((a,b)=>weight(b)-weight(a))[0],lead=explicit??bed[0],rest=bed.filter(c=>c!==lead).map(soundName);
    why=tonight+(explicit?`以你偏好的${soundName(lead)}为主`:`从${soundName(lead)}开始`)+(rest.length?`，配上${rest.join('和')}`:'')+(mood==='quiet'?'，只留两层、音量放低':'')+'。';}
  const gain=(c:Content,fallback:number)=>input.current.find(l=>l.contentId===c.id)?.gain??fallback;
  return {voiceId:voice?.id??null,why,layers:[...(voice?[{contentId:voice.id,gain:gain(voice,VOICE_GAIN),loop:false}]:[]),...bed.map(c=>({contentId:c.id,gain:gain(c,voice?BED_GAIN:mood==='quiet'?QUIET_GAIN:MIX_GAIN),loop:true}))]};
}
