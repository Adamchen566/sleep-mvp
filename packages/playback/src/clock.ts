export const DEFAULT_DURATION_MS=30*60_000;
export const FADE_MS=10_000;
export function remainingMs(deadlineMs:number,nowMs:number):number{return Math.max(0,deadlineMs-nowMs);}
export function deadlineAfterChange(oldDeadline:number,now:number,trigger:'manual'|'auto',committed:boolean):number{
  return committed&&trigger==='manual'?now+DEFAULT_DURATION_MS:oldDeadline;
}
/** Wall time catches suspended browsers; monotonic time prevents clock rollback extending a session. */
export class SessionClock {
  private wallStarted=0;private monotonicStarted=0;private elapsed=0;private duration=0;
  constructor(private wall=()=>Date.now(),private mono=()=>performance.now()){}
  start(durationMs=DEFAULT_DURATION_MS){this.wallStarted=this.wall();this.monotonicStarted=this.mono();this.elapsed=0;this.duration=durationMs;}
  remaining(){if(!this.duration)return 0;this.elapsed=Math.max(this.elapsed,this.wall()-this.wallStarted,this.mono()-this.monotonicStarted);return Math.max(0,this.duration-this.elapsed);}
  get total(){return this.duration;}
  clear(){this.duration=0;this.elapsed=0;}
}
