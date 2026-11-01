import {describe,it,expect} from 'vitest';
import {validateScene,defaults,encodeWeight,decodeWeights,categoryKey} from '../../apps/client/src/data/bubble-design';
import {catalog} from '../../apps/client/src/data/catalog';
import {MAX_LAYERS} from '../../packages/playback/src/controller';
describe('bubble design state and preference separation',()=>{
  it('restores quiet empty scenes, rejects unknown and duplicate IDs and clamps values',()=>{expect(validateScene(null)).toEqual(defaults);expect(validateScene({active:[]})).toEqual({version:1,active:[]});expect(validateScene({active:[{id:'missing',volume:80},{id:'nature-rain-01',volume:120,position:{x:-1,y:4}},{id:'nature-rain-01',volume:20}]})).toEqual({version:1,active:[{id:'nature-rain-01',volume:100,position:{x:0,y:1}}]});});
  it('never restores more than MAX_LAYERS actual tracks',()=>{expect(validateScene({active:catalog.slice(0,MAX_LAYERS+2).map(c=>({id:c.id,volume:50,position:null}))}).active).toHaveLength(MAX_LAYERS);});
  it('restores at most one spoken item from an older saved scene',()=>{const spoken=catalog.filter(c=>!c.loop).slice(0,2).map(c=>({id:c.id,volume:80,position:null}));expect(spoken).toHaveLength(2);expect(validateScene({active:[...spoken,{id:'nature-rain-01',volume:50,position:null}]}).active.map(x=>x.id)).toEqual([spoken[0].id,'nature-rain-01']);});
  it('every voice item in the catalog counts as spoken',()=>{for(const c of catalog)if(['knowledge','fiction','interview'].includes(c.kind))expect(c.loop,c.id).toBe(false);});
  it('updates one category preference without changing legacy interests or volume',()=>{const key=categoryKey(catalog.find(c=>c.id==='nature-rain-01')!);const initial=structuredClone(defaults);const encoded=encodeWeight(['雨声','w:nature/rain:30'],key,95);expect(encoded).toEqual(['雨声','w:nature/rain:95']);expect(decodeWeights(encoded)[key]).toBe(95);expect(defaults).toEqual(initial);});
});
