import {defineConfig,loadEnv,type Plugin} from 'vite';
import react from '@vitejs/plugin-react';
import {readFileSync,readdirSync,rmSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {audioIndex} from '../../tools/audio-index.mjs';
// The Android APK carries no sounds: they are downloaded from VITE_AUDIO_BASE on first use.
const stripAudio=():Plugin=>({name:'strip-audio',apply:'build',closeBundle(){const dist=fileURLToPath(new URL('./dist',import.meta.url));for(const entry of readdirSync(dist,{recursive:true,withFileTypes:true}))if(entry.isFile()&&/\.(wav|mp3|ogg|m4a|flac)$/i.test(entry.name))rmSync(entry.parentPath+'/'+entry.name);}});
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd());
  // Native builds talk to the home server through the tunnel; refuse to package an app that would call /v1 inside itself or over plain HTTP.
  if((mode==='android'||mode==='ios')&&!/^https:\/\/[^/]+$/.test(env.VITE_API_BASE??''))throw new Error(`${mode} build needs VITE_API_BASE=https://<tunnel-domain> in apps/client/.env.${mode} or the CI environment`);
  if(mode==='android'&&!/^https:\/\/\S+[^/]$/.test(env.VITE_AUDIO_BASE??''))throw new Error('android build needs VITE_AUDIO_BASE=https://<where-sounds-are-published>, without a trailing slash, in apps/client/.env.android');
  const audioUrls=mode==='android'?Object.fromEntries(audioIndex().map(item=>[item.assetUrl,env.VITE_AUDIO_BASE+'/'+item.file])):{};
  // Shown in the menu so a tester can tell which build is actually installed. iOS CI passes its version; the Gradle value stays the fallback.
  const version=process.env.VITE_APP_VERSION??/versionName "([^"]+)"/.exec(readFileSync(new URL('./android/app/build.gradle',import.meta.url),'utf8'))?.[1]??'dev';
  return {plugins:[react(),...(mode==='android'?[stripAudio()]:[])],define:{'import.meta.env.VITE_APP_VERSION':JSON.stringify(version),'import.meta.env.VITE_AUDIO_URLS':JSON.stringify(audioUrls)},server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/v1':{target:'http://127.0.0.1:4174'}}}};
});
