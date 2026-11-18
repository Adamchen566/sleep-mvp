import {describe,it,expect} from 'vitest';
import {SessionClock,deadlineAfterChange,remainingMs} from '../../packages/playback/src/clock';
import {validateLayers,fitLayers,RevisionGate,TRACK_HEADROOM,MAX_LAYERS,SPOKEN_GAIN,layerHeadroom,trackHeadroom} from '../../packages/playback/src/controller';
describe('deadlines',()=>{
  it('resets only committed manual switches',()=>{expect(deadlineAfterChange(1800000,300000,'auto',true)).toBe(1800000);expect(deadlineAfterChange(1800000,300000,'manual',false)).toBe(1800000);expect(deadlineAfterChange(1800000,300000,'manual',true)).toBe(2100000);expect(remainingMs(1,2)).toBe(0);});
  it('counts paused and suspended time without extending on clock rollback',()=>{let wall=10000,mono=0;const clock=new SessionClock(()=>wall,()=>mono);clock.start(1000);wall+=400;mono+=400;expect(clock.remaining()).toBe(600);wall-=5000;mono+=300;expect(clock.remaining()).toBe(300);mono+=400;expect(clock.remaining()).toBe(0);});
  it('wall clock catches sleep when browser monotonic time stops',()=>{let wall=0;const clock=new SessionClock(()=>wall,()=>0);clock.start(1000);wall=1100;expect(clock.remaining()).toBe(0);});
  it('explicit restart replaces an expired session',()=>{let time=0;const c=new SessionClock(()=>time,()=>time);c.start(100);time=200;expect(c.remaining()).toBe(0);c.start();expect(c.remaining()).toBe(1800000);});
});
describe('composition and switching',()=>{
  const layer=(id:string)=>({contentId:id,gain:0.5,loop:true});
  it('rejects more than MAX_LAYERS tracks, duplicates and nonfinite volume',()=>{expect(()=>validateLayers(Array.from({length:MAX_LAYERS},(_,i)=>layer('s'+i)))).not.toThrow();expect(()=>validateLayers(Array.from({length:MAX_LAYERS+1},(_,i)=>layer('s'+i)))).toThrow();expect(()=>validateLayers([layer('a'),layer('a')])).toThrow();expect(()=>validateLayers([{...layer('a'),gain:NaN}])).toThrow();});
  it('allows five sounds with at most one spoken item',()=>{expect(MAX_LAYERS).toBe(5);const spoken=(id:string)=>({...layer(id),loop:false});expect(()=>validateLayers([spoken('a'),layer('b'),layer('c'),layer('d'),layer('e')])).not.toThrow();expect(()=>validateLayers([spoken('a'),spoken('b')])).toThrow('人声');});
  it('trims an older saved mix to the current limits, keeping the earliest entries',()=>{const items=['v1','a','v2','b','c','d','e'],fitted=fitLayers(items,x=>x.startsWith('v'));expect(fitted).toEqual(['v1','a','b','c','d']);});
  it('only accepts the newest asynchronous switch',()=>{const gate=new RevisionGate();const old=gate.next(),latest=gate.next();expect(gate.current(old)).toBe(false);expect(gate.current(latest)).toBe(true);});
  it('plays spoken audio without the loop headroom and still leaves room for four loops',()=>{expect(layerHeadroom(false,5)).toBe(SPOKEN_GAIN);expect(layerHeadroom(true,5)).toBe(trackHeadroom(5));const spokenPeak=Math.pow(10,-1.5/20)*SPOKEN_GAIN,loopPeaks=4*Math.pow(10,-12/20)*trackHeadroom(5);expect(spokenPeak+loopPeaks).toBeLessThan(1);});
  it('fixed three-track headroom caps coherent peaks without changing other layers',()=>{expect(3*TRACK_HEADROOM).toBeCloseTo(Math.pow(10,-1/20),8);});
});
