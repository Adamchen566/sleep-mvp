import {describe,expect,it} from 'vitest';
import {catalog} from '../../apps/client/src/data/catalog';
import {decodeWeights} from '../../apps/client/src/data/bubble-design';
import {voiceChoices,bedChoices,isOn,toggleChoice} from '../../apps/client/src/data/preferences';
import {recommend} from '../../apps/client/src/services/recommendations';

describe('preference page choices',()=>{
  it('offers only topics the recommender can pick, without horror',()=>{
    const keys=voiceChoices(catalog).map(c=>c.key);
    expect(keys).toContain('knowledge/history');
    expect(keys).not.toContain('fiction/horror');
    expect(bedChoices(catalog).every(c=>!c.key.startsWith('fiction')&&!c.key.startsWith('knowledge'))).toBe(true);
  });
  it('turning a topic on is what lets a voice into 换一组, and turning it off takes it back out',()=>{
    let tokens:string[]=[];
    const voice=()=>recommend(catalog,{weights:decodeWeights(tokens),favorites:[],current:[],recentIds:[],now:Date.UTC(2026,10,19)}).voiceId;
    expect(voice()).toBeNull();
    tokens=toggleChoice(tokens,decodeWeights(tokens),'knowledge/history');
    expect(isOn(decodeWeights(tokens),'knowledge/history')).toBe(true);
    expect(catalog.find(c=>c.id===voice())?.category).toBe('history');
    tokens=toggleChoice(tokens,decodeWeights(tokens),'knowledge/history');
    expect(voice()).toBeNull();
  });
});
