import {describe,it,expect} from 'vitest';
import {nightOf,shouldAsk,suggestReading,type ListeningSession} from '../../apps/client/src/services/night';
import {recommend} from '../../apps/client/src/services/recommendations';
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
describe('on-device recommendation',()=>{
  const now=at('2026-11-16T23:00:00'),base={weights:{},favorites:[],current:[],recentIds:[],now},nights=[...Array(30)].map((_,day)=>now+day*86400000);
  const item=(id:string|null)=>catalog.find(c=>c.id===id)!;
  it('quiet trims to two softer layers and explains itself',()=>{const r=recommend(catalog,{...base,mood:'quiet'});expect(r.layers.length).toBeLessThanOrEqual(2);expect(r.layers.every(l=>l.gain===.3)).toBe(true);expect(r.why).toMatch(/^今晚只要安静/);});
  it('racing leads with steady noise while no mood keeps nature first',()=>{expect(recommend(catalog,{...base,mood:'racing'}).layers[0].contentId).toMatch(/^noise-/);expect(recommend(catalog,base).layers[0].contentId).toMatch(/^nature-/);});
  it('plays three different looping sounds, and no voice, for a listener who asked for no spoken topic',()=>{
    for(const mood of [null,'racing','tired'] as const){const r=recommend(catalog,{...base,mood});expect(r.voiceId).toBeNull();expect(r.layers).toHaveLength(3);expect(r.layers.every(l=>l.loop)).toBe(true);expect(new Set(r.layers.map(l=>item(l.contentId).category)).size).toBe(3);}});
  it('gives 想听故事 a gentle story over a soft two-sound bed, even with no interests set',()=>{
    const r=recommend(catalog,{...base,mood:'story'}),voice=item(r.voiceId);expect(voice.kind).toBe('fiction');expect(voice.category).toBe('daily');
    expect(r.layers[0]).toEqual({contentId:voice.id,gain:.85,loop:false});expect(r.layers.slice(1)).toHaveLength(2);expect(r.layers.slice(1).every(l=>l.loop&&l.gain===.25)).toBe(true);expect(r.why).toMatch(/^今晚想听点故事，选了《/);expect(r.why).toContain(voice.title);});
  it('recommends a recording from a topic the listener asked for, and tonight\'s state can still overrule it',()=>{
    const weights={'knowledge/history':80};const r=recommend(catalog,{...base,weights});expect(item(r.voiceId).category).toBe('history');expect(r.why).toContain('按你喜欢的历史');
    expect(recommend(catalog,{...base,weights,mood:'quiet'}).voiceId).toBeNull();expect(item(recommend(catalog,{...base,weights,mood:'story'}).voiceId).kind).toBe('fiction');});
  it('keeps suspense for those who asked for it and never recommends an explicit-only recording',()=>{
    for(const time of nights)expect(item(recommend(catalog,{...base,now:time,mood:'story'}).voiceId).stimulation).toBe(1);
    expect(nights.every(time=>item(recommend(catalog,{...base,now:time,mood:'story',weights:{'fiction/suspense':90,'fiction/daily':30}}).voiceId).category==='suspense')).toBe(true);
    const manual=new Set(catalog.filter(c=>c.manualOnly).map(c=>c.id));expect(manual.size).toBeGreaterThan(5);
    for(const time of nights)for(const mood of [null,'story'] as const)expect(recommend(catalog,{...base,now:time,mood,weights:{'fiction/horror':100,'interview/talk':100,'asmr/clock':100}}).layers.some(l=>manual.has(l.contentId))).toBe(false);});
  it('brings something new before repeating what was just heard',()=>{
    const weights={'knowledge/economy':80},first=recommend(catalog,{...base,weights}).voiceId!;const next=recommend(catalog,{...base,weights,heard:{[first]:{at:now-3600000,ms:item(first).durationMs}}}).voiceId!;
    expect(next).not.toBe(first);expect(item(next).category).toBe('economy');
    // A minute of it does not count as having heard it.
    expect(recommend(catalog,{...base,weights,heard:{[first]:{at:now-3600000,ms:60000}}}).voiceId).toBe(first);});
  it('changes the recording on 换一组 and matches its length to the sleep timer',()=>{
    const first=recommend(catalog,{...base,mood:'story'});expect(recommend(catalog,{...base,mood:'story',recentIds:first.layers.map(l=>l.contentId)}).voiceId).not.toBe(first.voiceId);
    const weights={'knowledge/science':80};for(const time of nights){expect(item(recommend(catalog,{...base,now:time,weights,timerMinutes:15}).voiceId).durationMs).toBeLessThan(15*60000);expect(item(recommend(catalog,{...base,now:time,weights,timerMinutes:60}).voiceId).durationMs).toBeGreaterThan(40*60000);}});
});
