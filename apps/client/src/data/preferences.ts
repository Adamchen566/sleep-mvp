import type {Content} from '@sleep/contracts';
import {categoryKey,encodeWeight} from './bubble-design';
import {interests,INTEREST_WEIGHT} from '../services/night';
import {ASKED,soundNames} from '../services/recommendations';

// The preference page asks only what the recommender uses (docs/product/首版内容推荐算法.md):
// which spoken topics may be offered at all (a topic counts as asked for at ASKED and above) and which looping sounds come first.
// Each is a single on/off choice: on writes the same weight the first-run interests did, off returns the category to the neutral 50.
export type Choice={key:string;label:string};
const NEUTRAL=50,kindOrder:Record<string,number>={nature:0,noise:1,asmr:2};
const topicNames=Object.fromEntries(interests);
const offered=(catalog:Content[])=>catalog.filter(c=>!!c.approval&&!c.manualOnly);
const unique=(items:Content[])=>items.filter((c,i)=>items.findIndex(o=>categoryKey(o)===categoryKey(c))===i);
/** Spoken topics that have at least one recording the recommender may pick. */
export const voiceChoices=(catalog:Content[]):Choice[]=>unique(offered(catalog).filter(c=>!c.loop)).map(c=>({key:categoryKey(c),label:topicNames[categoryKey(c)]??c.category??c.title}));
/** Looping-sound categories, nature first, then noise, then ASMR. */
export const bedChoices=(catalog:Content[]):Choice[]=>unique(offered(catalog).filter(c=>c.loop&&!!c.category)).sort((a,b)=>(kindOrder[a.kind]??3)-(kindOrder[b.kind]??3)).map(c=>({key:categoryKey(c),label:soundNames[c.category!]??c.title}));
export const isOn=(weights:Record<string,number>,key:string)=>(weights[key]??NEUTRAL)>=ASKED;
export const toggleChoice=(tokens:string[],weights:Record<string,number>,key:string)=>encodeWeight(tokens,key,isOn(weights,key)?NEUTRAL:INTEREST_WEIGHT);
