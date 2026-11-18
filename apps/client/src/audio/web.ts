import type {AudioEngine,Content,Layer,PlaybackSnapshot,Trigger} from '@sleep/contracts';
import {SessionClock,DEFAULT_DURATION_MS,FADE_MS,TRACK_HEADROOM,layerHeadroom,validateLayers,RevisionGate} from '@sleep/playback';
import {StreamPool,type StreamingAsset} from './stream';
type Track={source:AudioBufferSourceNode|MediaElementAudioSourceNode;gain:GainNode;startedAt:number;offset:number;media?:HTMLAudioElement};
export class WebAudioEngine implements AudioEngine {
  private context:AudioContext|null=null;private master:GainNode|null=null;private offsets=new Map<string,number>();
  private buffers=new Map<string,AudioBuffer>();private tracks=new Map<string,Track>();
  private streams=new StreamPool(()=>this.audio());private preparedStreams=new Map<string,StreamingAsset>();
  private listeners=new Set<(state:PlaybackSnapshot)=>void>();private gate=new RevisionGate();
  private clock=new SessionClock();private resetOnResume=true;private previewSource:AudioBufferSourceNode|null=null;
  private previewToken=0;private chosenMs=DEFAULT_DURATION_MS;private state:PlaybackSnapshot={status:'idle',revision:0,layers:[],remainingMs:0,durationMs:DEFAULT_DURATION_MS,previewing:false,error:null};
  constructor(private catalog:Content[]){
    setInterval(()=>this.tick(),200);
    document.addEventListener('visibilitychange',()=>this.tick());
    window.addEventListener('pageshow',()=>this.tick());
    if('mediaSession' in navigator){
      navigator.mediaSession.setActionHandler('play',()=>{void this.resume().catch(()=>{});});
      navigator.mediaSession.setActionHandler('pause',()=>{void this.pause();});
      navigator.mediaSession.setActionHandler('stop',()=>{void this.stop();});
    }
  }
  private audio(){if(!this.context){this.context=new AudioContext();this.master=this.context.createGain();this.master.connect(this.context.destination);this.context.addEventListener('statechange',()=>{if(this.context?.state==='interrupted' as AudioContextState){void this.pause();}this.tick();});}return this.context;}
  private emit(){this.state.revision=this.gate.value;for(const callback of this.listeners)callback(structuredClone(this.state));if('mediaSession' in navigator)navigator.mediaSession.playbackState=this.state.status==='playing'?'playing':'paused';}
  subscribe(callback:(state:PlaybackSnapshot)=>void){this.listeners.add(callback);callback(structuredClone(this.state));return()=>{this.listeners.delete(callback);};}
  async snapshot(){this.tick();return structuredClone(this.state);}
  async unlock(){await this.audio().resume();}
  private async buffer(id:string){if(this.buffers.has(id))return this.buffers.get(id)!;const content=this.catalog.find(x=>x.id===id);if(!content)throw new Error('这条声音暂时不能播放，请换一种。');const response=await fetch(content.assetUrl);if(!response.ok)throw new Error('声音加载失败，请检查网络后重试。');const buffer=await this.audio().decodeAudioData(await response.arrayBuffer());this.buffers.set(id,buffer);return buffer;}
  private async prepare(id:string){const content=this.catalog.find(c=>c.id===id);if(!content)throw new Error('声音不存在');if(!content.loop){const stream=await this.streams.prepare(id,content.assetUrl);this.preparedStreams.set(id,stream);}else await this.buffer(id);}
  private clearTracks(preservePosition=false){for(const [id,track] of this.tracks){if(preservePosition&&this.context)this.offsets.set(id,track.media?track.media.currentTime:track.offset+this.context.currentTime-track.startedAt);if(track.media){track.media.onended=null;track.media.onerror=null;track.media.pause();}else{const source=track.source as AudioBufferSourceNode;source.onended=null;try{source.stop();}catch{}}track.source.disconnect();track.gain.disconnect();}this.tracks.clear();}
  private async startTrack(layer:Layer){const context=this.audio(),gain=context.createGain();gain.gain.value=layer.gain*layerHeadroom(layer.loop,this.state.layers.length);gain.connect(this.master!);const stream=this.preparedStreams.get(layer.contentId);
    if(stream){const {element,source}=stream;source.connect(gain);element.loop=layer.loop;element.currentTime=Math.min(this.offsets.get(layer.contentId)??0,Math.max(0,element.duration-.01));const track:Track={source,gain,startedAt:context.currentTime,offset:element.currentTime,media:element};this.tracks.set(layer.contentId,track);element.onended=()=>{if(this.tracks.get(layer.contentId)===track)void this.continueFinite(layer.contentId);};element.onerror=()=>{if(this.tracks.get(layer.contentId)!==track)return;this.clearTracks(true);this.state.status='paused';this.state.error='音频播放中断，请重试。';this.emit();};await element.play();return;}
    const buffer=this.buffers.get(layer.contentId);if(!buffer){gain.disconnect();throw new Error('声音尚未加载');}const source=context.createBufferSource();source.buffer=buffer;source.loop=layer.loop;source.connect(gain);const offset=(this.offsets.get(layer.contentId)??0)%buffer.duration;source.start(0,offset);this.tracks.set(layer.contentId,{source,gain,startedAt:context.currentTime,offset});}
  private async startTracks(){await Promise.all(this.state.layers.map(layer=>this.startTrack(layer)));}
  private prune(){const active=new Set(this.state.layers.map(l=>l.contentId));for(const id of this.buffers.keys())if(!active.has(id))this.buffers.delete(id);for(const id of this.preparedStreams.keys())if(!active.has(id))this.preparedStreams.delete(id);this.streams.releaseExcept(active);}
  private async continueFinite(id:string){if(this.state.status!=='playing'||this.clock.remaining()<=0)return;const revision=this.gate.value,old=this.catalog.find(c=>c.id===id),next=this.catalog.find(c=>c.kind===old?.kind&&c.id!==id&&!c.loop)??old;if(!next)return;try{await this.prepare(next.id);if(!this.gate.current(revision)||this.state.status!=='playing'||this.clock.remaining()<=0)return;const index=this.state.layers.findIndex(l=>l.contentId===id);if(index<0)return;const track=this.tracks.get(id);track?.source.disconnect();track?.gain.disconnect();if(track?.media){track.media.onended=null;track.media.onerror=null;track.media.pause();}this.tracks.delete(id);const layer={...this.state.layers[index],contentId:next.id,loop:false};this.state.layers[index]=layer;this.offsets.delete(next.id);await this.startTrack(layer);this.prune();this.emit();}catch{this.state.error='续播暂不可用';this.emit();}}
  private fadeSchedule(){if(!this.context||!this.master)return;const now=this.context.currentTime,left=this.clock.remaining()/1000;this.master.gain.cancelScheduledValues(now);if(left<=0){this.master.gain.setValueAtTime(0,now);return;}this.master.gain.setValueAtTime(Math.min(1,left/(FADE_MS/1000)),now);if(left>FADE_MS/1000)this.master.gain.setValueAtTime(1,now+left-FADE_MS/1000);this.master.gain.linearRampToValueAtTime(0,now+left);}
  private tick(){if(!['idle','error','ended'].includes(this.state.status)){this.state.remainingMs=this.clock.remaining();if(this.state.remainingMs<=0&&this.clock.total>0){this.clearTracks();this.cancelPreview();this.state.status='ended';this.state.previewing=false;this.master?.gain.setValueAtTime(0,this.context?.currentTime??0);}}
    this.emit();}
  private cancelPreview(){this.previewToken++;if(this.previewSource){this.previewSource.onended=null;try{this.previewSource.stop();}catch{}this.previewSource.disconnect();this.previewSource=null;}this.state.previewing=false;}
  async switchTo(layers:Layer[],trigger:Trigger){
    validateLayers(layers);this.cancelPreview();const id=this.gate.next(),previous=this.state.status;
    const playing=previous==='playing'||(previous==='loading'&&this.tracks.size>0);
    this.audio();if(playing)await this.context!.resume();
    if(!layers.length){await this.stop();this.state.layers=[];this.emit();return this.snapshot();}
    this.state.status='loading';this.state.error=null;this.emit();
    try{
      await Promise.all(layers.map(x=>this.prepare(x.contentId)));
      if(!this.gate.current(id))return this.snapshot();
      // Stop old sources before starting new ones, keeping the sounding track count <= 3.
      if(playing&&this.master){this.master.gain.cancelScheduledValues(this.context!.currentTime);this.master.gain.setTargetAtTime(0,this.context!.currentTime,0.008);await new Promise(r=>setTimeout(r,40));if(!this.gate.current(id))return this.snapshot();}
      const oldLayers=this.state.layers.map(x=>({...x}));this.clearTracks(true);const oldOffsets=new Map(this.offsets);this.offsets=new Map([...oldOffsets].filter(([contentId])=>layers.some(x=>x.contentId===contentId)));this.state.layers=layers.map(x=>({...x}));
      if(playing){try{await this.startTracks();}catch(error){this.clearTracks();this.state.layers=oldLayers;this.offsets=oldOffsets;await this.startTracks();throw error;}if(!this.gate.current(id))return this.snapshot();if(trigger==='manual'){this.clock.start(this.chosenMs);this.state.durationMs=this.chosenMs;}this.resetOnResume=false;this.state.status='playing';this.fadeSchedule();}
      else{this.resetOnResume=trigger==='manual'||this.resetOnResume;this.state.status='paused';}
      this.prune();this.state.remainingMs=this.clock.remaining();this.emit();return this.snapshot();
    }catch(error){if(this.gate.current(id)){this.state.status=playing?'playing':previous==='idle'?'idle':'paused';this.state.error=error instanceof Error?error.message:'声音加载失败，请重试。';this.emit();}throw error;}
  }
  async pause(){this.gate.next();this.cancelPreview();if(this.state.status==='playing'||this.state.status==='loading'){this.clearTracks(true);this.state.status=this.clock.remaining()===0&&!this.resetOnResume?'ended':'paused';}this.tick();}
  async resume(){this.cancelPreview();const revision=this.gate.next(),context=this.audio();await context.resume();if(!this.state.layers.length)throw new Error('先选择一种想听的声音。');await Promise.all(this.state.layers.map(l=>this.prepare(l.contentId)));if(!this.gate.current(revision))return;this.tick();const expired=this.clock.remaining()<=0||this.state.status==='ended',reset=this.resetOnResume||expired;if(expired)this.offsets.clear();this.clearTracks();try{await this.startTracks();}catch(error){this.clearTracks();this.state.status='paused';this.state.error='音频播放失败，请重试。';this.emit();throw error;}if(!this.gate.current(revision))return;if(reset){this.clock.start(this.chosenMs);this.state.durationMs=this.chosenMs;this.resetOnResume=false;}this.state.status='playing';this.state.error=null;this.fadeSchedule();this.tick();const title=this.catalog.find(x=>x.id===this.state.layers[0]?.contentId)?.title;if('mediaSession' in navigator&&typeof MediaMetadata!=='undefined')navigator.mediaSession.metadata=new MediaMetadata({title:title??'眠屿',artist:'今晚，听点喜欢的'});}
  async stop(){this.gate.next();this.clearTracks();this.cancelPreview();this.clock.clear();this.resetOnResume=true;this.state.status='ended';this.state.remainingMs=0;this.master?.gain.setValueAtTime(0,this.context?.currentTime??0);this.emit();}
  async setGain(id:string,gain:number){validateLayers([{contentId:id,gain,loop:true}]);const layer=this.state.layers.find(x=>x.contentId===id);if(!layer)return;layer.gain=gain;this.tracks.get(id)?.gain.gain.setTargetAtTime(gain*layerHeadroom(layer.loop,this.state.layers.length),this.audio().currentTime,0.025);this.emit();}
  async setTimer(minutes:number){if(!Number.isInteger(minutes)||minutes<5||minutes>240)throw new Error('定时只能在5到240分钟之间。');this.chosenMs=minutes*60_000;this.clock.start(this.chosenMs);this.state.durationMs=this.chosenMs;this.resetOnResume=false;this.fadeSchedule();this.tick();}
  async preview(id:string){const resumeAfter=this.state.status==='playing';this.cancelPreview();const token=this.previewToken;this.clearTracks();this.state.status='paused';this.state.previewing=true;this.emit();try{const context=this.audio();await context.resume();const buffer=await this.buffer(id);if(token!==this.previewToken)return;const source=context.createBufferSource(),gain=context.createGain();source.buffer=buffer;gain.gain.value=TRACK_HEADROOM*0.7;source.connect(gain);gain.connect(context.destination);this.previewSource=source;source.start();source.stop(context.currentTime+Math.min(5,buffer.duration));source.onended=()=>{if(token!==this.previewToken)return;this.previewSource=null;this.state.previewing=false;this.tick();if(resumeAfter&&this.clock.remaining()>0)void this.resume();else this.emit();};}catch(error){this.state.previewing=false;this.state.error='试听加载失败，请重试。';this.emit();throw error;}}
  diagnostics(){return{...this.state,contextState:this.context?.state??'uninitialized',soundingTracks:this.tracks.size,contextTime:this.context?.currentTime??0,masterGain:this.master?.gain.value??0,bufferedIds:[...this.buffers.keys()],streamingTracks:[...this.tracks].filter(([,t])=>!!t.media).map(([id,t])=>({id,currentTime:t.media!.currentTime,duration:t.media!.duration,paused:t.media!.paused})),bufferedBytes:[...this.buffers.values()].reduce((n,b)=>n+b.length*b.numberOfChannels*4,0)};}
  debugSeek(id:string,seconds:number){const track=this.tracks.get(id);if(!track?.media||!Number.isFinite(seconds))throw new Error('Not a streaming track');track.media.currentTime=Math.max(0,Math.min(seconds,track.media.duration-.01));}
  /** Development-only caller is attached by main.tsx; never exposed in release builds. */
  debugDuration(ms:number){if(ms<100||ms>30000)throw new Error('Debug duration outside range');this.clock.start(ms);this.resetOnResume=false;this.state.durationMs=ms;this.fadeSchedule();this.tick();}
}
