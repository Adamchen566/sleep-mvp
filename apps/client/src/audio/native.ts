import {registerPlugin} from '@capacitor/core';
import type {AudioEngine,Layer,PlaybackSnapshot,Trigger} from '@sleep/contracts';
type NativePlugin={configure(input:{catalog:{id:string;title:string;url:string;loop:boolean;durationMs:number}[]}):Promise<void>;switchTo(input:{layers:Layer[];trigger:Trigger}):Promise<PlaybackSnapshot>;pause():Promise<void>;resume():Promise<void>;stop():Promise<void>;setGain(input:{contentId:string;gain:number}):Promise<void>;setPaused(input:{contentId:string;paused:boolean}):Promise<void>;setTimer(input:{minutes:number}):Promise<void>;preview(input:{assetId:string}):Promise<void>;snapshot():Promise<PlaybackSnapshot>;addListener(name:string,callback:(state:PlaybackSnapshot)=>void):Promise<{remove():Promise<void>}>};
const plugin=registerPlugin<NativePlugin>('SleepAudio');
export class NativeAudioEngine implements AudioEngine {
  constructor(catalog:{id:string;title:string;assetUrl:string;loop:boolean;durationMs:number}[]){this.ready=plugin.configure({catalog:catalog.map(c=>({id:c.id,title:c.title,url:import.meta.env.VITE_AUDIO_URLS[c.assetUrl]??c.assetUrl,loop:c.loop,durationMs:c.durationMs}))});}
  private ready:Promise<void>;
  async switchTo(layers:Layer[],trigger:Trigger){await this.ready;return plugin.switchTo({layers,trigger});}
  async pause(){await this.ready;await plugin.pause();}async resume(){await this.ready;await plugin.resume();}async stop(){await this.ready;await plugin.stop();}
  async setGain(contentId:string,gain:number){await this.ready;await plugin.setGain({contentId,gain});}async setPaused(contentId:string,paused:boolean){await this.ready;await plugin.setPaused({contentId,paused});}async setTimer(minutes:number){await this.ready;await plugin.setTimer({minutes});}
  async preview(assetId:string){await this.ready;await plugin.preview({assetId});}async snapshot(){await this.ready;return plugin.snapshot();}
  subscribe(callback:(state:PlaybackSnapshot)=>void){let disposed=false;let subscription:{remove():Promise<void>}|null=null;void this.ready.then(async()=>{const listener=await plugin.addListener('state',callback);if(disposed){await listener.remove();return;}subscription=listener;callback(await plugin.snapshot());});return()=>{disposed=true;void subscription?.remove();};}
}
