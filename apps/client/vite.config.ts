import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
import {readFileSync} from 'node:fs';
export default defineConfig(({mode})=>{
  // Native builds talk to the home server through the tunnel; refuse to package an app that would call /v1 inside itself or over plain HTTP.
  if((mode==='android'||mode==='ios')&&!/^https:\/\/[^/]+$/.test(loadEnv(mode,process.cwd()).VITE_API_BASE??''))throw new Error(`${mode} build needs VITE_API_BASE=https://<tunnel-domain> in apps/client/.env.${mode} or the CI environment`);
  // Shown in the menu so a tester can tell which build is actually installed. iOS CI passes its version; the Gradle value stays the fallback.
  const version=process.env.VITE_APP_VERSION??/versionName "([^"]+)"/.exec(readFileSync(new URL('./android/app/build.gradle',import.meta.url),'utf8'))?.[1]??'dev';
  return {plugins:[react()],define:{'import.meta.env.VITE_APP_VERSION':JSON.stringify(version)},server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/v1':{target:'http://127.0.0.1:4174'}}}};
});
