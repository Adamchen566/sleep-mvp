import {defineConfig,loadEnv} from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig(({mode})=>{
  // The Android build talks to the home server through the tunnel; refuse to package an APK that would call /v1 inside itself or over plain HTTP.
  if(mode==='android'&&!/^https:\/\/[^/]+$/.test(loadEnv(mode,process.cwd()).VITE_API_BASE??''))throw new Error('Android build needs VITE_API_BASE=https://<tunnel-domain> in apps/client/.env.android');
  return {plugins:[react()],server:{host:'127.0.0.1',port:5173,strictPort:true,proxy:{'/v1':{target:'http://127.0.0.1:4174'}}}};
});
