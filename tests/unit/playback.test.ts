import {describe,it,expect} from 'vitest';
import {SessionClock,deadlineAfterChange,remainingMs} from '../../packages/playback/src/clock';
import {validateLayers,RevisionGate,TRACK_HEADROOM,MAX_LAYERS} from '../../packages/playback/src/controller';
describe('deadlines',()=>{
  it('resets only committed manual switches',()=>{expect(deadlineAfterChange(1800000,300000,'auto',true)).toBe(1800000);expect(deadlineAfterChange(1800000,300000,'manual',false)).toBe(1800000);expect(deadlineAfterChange(1800000,300000,'manual',true)).toBe(2100000);expect(remainingMs(1,2)).toBe(0);});
  it('counts paused and suspended time without extending on clock rollback',()=>{let wall=10000,mono=0;const clock=new SessionClock(()=>wall,()=>mono);clock.start(1000);wall+=400;mono+=400;expect(clock.remaining()).toBe(600);wall-=5000;mono+=300;expect(clock.remaining()).toBe(300);mono+=400;expect(clock.remaining()).toBe(0);});
  it('wall clock catches sleep when browser monotonic time stops',()=>{let wall=0;const clock=new SessionClock(()=>wall,()=>0);clock.start(1000);wall=1100;expect(clock.remaining()).toBe(0);});
  it('explicit restart replaces an expired session',()=>{let time=0;const c=new SessionClock(()=>time,()=>time);c.start(100);time=200;expect(c.remaining()).toBe(0);c.start();expect(c.remaining()).toBe(1800000);});
});
describe('composition and switching',()=>{
  const layer=(id:string)=>({contentId:id,gain:0.5,loop:true});
  it('rejects more than MAX_LAYERS tracks, duplicates and nonfinite volume',()=>{expect(()=>validateLayers(Array.from({length:MAX_LAYERS},(_,i)=>layer('s'+i)))).not.toThrow();expect(()=>validateLayers(Array.from({length:MAX_LAYERS+1},(_,i)=>layer('s'+i)))).toThrow();expect(()=>validateLayers([layer('a'),layer('a')])).toThrow();expect(()=>validateLayers([{...layer('a'),gain:NaN}])).toThrow();});
  it('only accepts the newest asynchronous switch',()=>{const gate=new RevisionGate();const old=gate.next(),latest=gate.next();expect(gate.current(old)).toBe(false);expect(gate.current(latest)).toBe(true);});
  it('fixed three-track headroom caps coherent peaks without changing other layers',()=>{expect(3*TRACK_HEADROOM).toBeCloseTo(Math.pow(10,-1/20),8);});
});
