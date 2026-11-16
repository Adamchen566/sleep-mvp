import {defineConfig,loadEnv,type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import {cpSync,readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {audioIndex} from '../../tools/audio-index.mjs';
// A native app packages the looping sounds and no other audio: spoken content is downloaded from VITE_AUDIO_BASE on first use.
// Each packaged file is checked against its catalog SHA-256, so a Git LFS pointer or an edited file fails the build instead of shipping.
const packageAudio=(index:ReturnType<typeof audioIndex>):Plugin=>({name:'package-audio',apply:'build',closeBundle(){
  const from=fileURLToPath(new URL('./public',import.meta.url)),dist=fileURLToPath(new URL('./dist',import.meta.url)),packaged=new Map(index.filter(item=>item.packaged).map(item=>[resolve(item.source),item]));
  cpSync(from,dist,{recursive:true,filter:source=>!/\.(wav|mp3|ogg|m4a|flac)$/i.test(source)||packaged.has(resolve(source))});
  for(const item of packaged.values())if(createHash('sha256').update(readFileSync(dist+item.assetUrl)).digest('hex')!==item.sha256)throw new Error(`${item.assetUrl} does not match its catalog SHA-256. Run git lfs pull, or re-import it.`);
}});
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd()),native=mode==='android'||mode==='ios';
  // Native builds reach the server over the internet; refuse to package an app that would call /v1 inside itself or over plain HTTP.
  if(native&&!/^https:\/\/[^/]+$/.test(env.VITE_API_BASE??''))throw new Error(`${mode} build needs VITE_API_BASE=https://<server-domain> in apps/client/.env.${mode} or the CI environment`);
  if(native&&!/^https:\/\/\S+[^/]$/.test(env.VITE_AUDIO_BASE??''))throw new Error(`${mode} build needs VITE_AUDIO_BASE=https://<where-spoken-audio-is-published>, without a trailing slash, in apps/client/.env.${mode} or the CI environment`);
  const index=native?audioIndex():[],audioUrls=Object.fromEntries(index.filter(item=>!item.packaged).map(item=>[item.assetUrl,env.VITE_AUDIO_BASE+'/'+item.file]));
  // Shown in the menu so a tester can tell which build is actually installed. iOS CI passes its version; the Gradle value stays the fallback.
  const version=process.env.VITE_APP_VERSION??/versionName "([^"]+)"/.exec(readFileSync(new URL('./android/app/build.gradle',import.meta.url),'utf8'))?.[1]??'dev';
  return {plugins:[react(),...(native?[packageAudio(index)]:[])],build:{copyPublicDir:!native},define:{'import.meta.env.VITE_APP_VERSION':JSON.stringify(version),'import.meta.env.VITE_AUDIO_URLS':JSON.stringify(audioUrls)},server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/v1':{target:'http://127.0.0.1:4174'}}}};
});
