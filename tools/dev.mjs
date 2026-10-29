import {spawn} from 'node:child_process';
const children=[spawn(process.execPath,['--env-file-if-exists=.env','apps/api/src/server.ts'],{stdio:'inherit'}),spawn(process.execPath,['node_modules/vite/bin/vite.js','--config','apps/client/vite.config.ts','apps/client'],{stdio:'inherit'})];
let stopping=false;
const stop=(code=0)=>{if(stopping)return;stopping=true;for(const child of children)child.kill();process.exitCode=code;};
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>stop());
for(const child of children){child.on('error',()=>stop(1));child.on('exit',code=>stop(code??0));}
