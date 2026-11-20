import {Capacitor,registerPlugin} from '@capacitor/core';
import {getLocal,setLocal} from '../storage/local';
import {api} from './api';

export type AppRelease={versionCode:number;versionName:string;minSupportedCode:number;url:string;sha256:string;bytes:number;notes:string};
export type FoundUpdate={release:AppRelease;level:'available'|'required'};
type UpdatePlugin={info():Promise<{versionCode:number;versionName:string}>;download(input:{url:string;sha256:string}):Promise<void>;install(input:{sha256:string}):Promise<{started:boolean}>;addListener(name:'progress',callback:(state:{percent:number})=>void):Promise<{remove():Promise<void>}>};
const plugin=registerPlugin<UpdatePlugin>('AppUpdate');
const CHECK_EVERY=24*3600000;
// The sideloaded Android build only. Store builds leave the native plugin out (stores forbid self-update); iOS and the web update elsewhere.
export const canUpdate=Capacitor.getPlatform()==='android'&&Capacitor.isPluginAvailable('AppUpdate');
export function updateLevel(installed:number,release:AppRelease|null):FoundUpdate['level']|null{return !release||release.versionCode<=installed?null:installed<release.minSupportedCode?'required':'available';}
// At most once a day unless asked. A failed check throws and is not remembered, so the next launch tries again.
export async function findUpdate(force=false):Promise<FoundUpdate|null>{
  if(!canUpdate)return null;
  const {versionCode}=await plugin.info(),saved=await getLocal<{at:number;release:AppRelease|null}|null>('update-check',null);
  let release=saved?.release??null;
  if(force||!saved||Date.now()-saved.at>=CHECK_EVERY){release=await api<AppRelease>('/app/latest');await setLocal('update-check',{at:Date.now(),release});}
  const level=updateLevel(versionCode,release);return level&&release?{release,level}:null;
}
// Returns false when Android first needs "install unknown apps" allowed; its settings page has been opened and the caller should ask for another try.
export async function downloadAndInstall(release:AppRelease,progress:(percent:number)=>void){
  const listener=await plugin.addListener('progress',state=>progress(state.percent));
  try{await plugin.download({url:new URL(release.url,import.meta.env.VITE_API_BASE).href,sha256:release.sha256});}finally{await listener.remove();}
  return (await plugin.install({sha256:release.sha256})).started;
}
