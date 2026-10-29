import {describe,it,expect} from 'vitest';
import {nightOf,shouldAsk,suggestReading,type ListeningSession} from '../../apps/client/src/services/night';
import {localRecommendation} from '../../apps/client/src/services/recommendations';
import {catalog,manuscripts} from '../../apps/client/src/data/catalog';

const at=(text:string)=>new Date(text).getTime();
const night=(over:Partial<ListeningSession>={}):ListeningSession=>({key:'k'.repeat(20),startedAt:at('2026-10-29T23:10:00'),contentIds:['nature-rain-01'],mood:null,playedMs:25*60000,state:'open',...over});
describe('night bookkeeping',()=>{
  it('keeps 23:30 and 00:30 in the same night',()=>{expect(nightOf(at('2026-10-29T23:30:00'))).toBe('2026-10-29');expect(nightOf(at('2026-10-30T00:30:00'))).toBe('2026-10-29');expect(nightOf(at('2026-10-30T13:00:00'))).toBe('2026-10-30');});
  it('asks about a night only the next morning and only after real listening',()=>{const morning=at('2026-10-30T07:30:00');
    expect(shouldAsk(night(),morning)).toBe(true);expect(shouldAsk(night(),at('2026-10-30T01:00:00'))).toBe(false);expect(shouldAsk(night({playedMs:3*60000}),morning)).toBe(false);expect(shouldAsk(night({state:'skipped'}),morning)).toBe(false);expect(shouldAsk(null,morning)).toBe(false);});
});
describe('reading suggestion',()=>{
  it('follows a loved topic, offers gentle stories for 想听故事 and keeps horror out unless asked',()=>{
    expect(suggestReading(manuscripts,{},null,'2026-10-29')).toBeNull();
    expect(suggestReading(manuscripts,{'knowledge/history':80},null,'2026-10-29')?.category).toBe('history');
    const story=suggestReading(manuscripts,{},'story','2026-10-29');expect(story?.kind).toBe('fiction');expect(story?.category).not.toBe('horror');
    expect(suggestReading(manuscripts,{'fiction/horror':95},'story','2026-10-29')?.category).toBe('horror');});
});
describe('offline recommendation with tonight mood',()=>{
  const base={weights:{},favorites:[],current:[],recentIds:[]};
  it('quiet trims to two softer layers and explains itself',()=>{const r=localRecommendation(catalog,{...base,mood:'quiet'});expect(r.layers.length).toBeLessThanOrEqual(2);expect(r.layers.every(l=>l.gain===.3)).toBe(true);expect(r.why).toMatch(/^今晚只要安静/);});
  it('racing leads with steady noise while no mood keeps nature first',()=>{expect(localRecommendation(catalog,{...base,mood:'racing'}).layers[0].contentId).toMatch(/^noise-/);expect(localRecommendation(catalog,base).layers[0].contentId).toMatch(/^nature-/);});
});
