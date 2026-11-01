import {copyFile,mkdir,readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {audioIndex} from './audio-index.mjs';
// Stage: copy every sound to releases/audio-publish under its published name, then upload that folder with the storage provider's own tool,
// so no storage key ever passes through this project. Check: confirm each file is really reachable at the VITE_AUDIO_BASE an APK will use.
const out=fileURLToPath(new URL('../releases/audio-publish/',import.meta.url)),[flag,base]=process.argv.slice(2),index=audioIndex();
if(flag==='--check'){
  if(!/^https:\/\/\S+[^/]$/.test(base??'')){console.error('Usage: node tools/publish-audio.mjs --check https://<base-without-trailing-slash>');process.exit(1);}
  let bad=0;
  for(const item of index){const expected=(await stat(item.source)).size;const response=await fetch(base+'/'+item.file,{method:'HEAD'}).catch(error=>({ok:false,status:error.message,headers:new Headers()}));const size=Number(response.headers.get('content-length'));if(!response.ok||size!==expected){bad++;console.error(`${item.assetUrl}: ${response.status}, ${size} bytes, expected ${expected}`);}}
  console.log(`${index.length-bad}/${index.length} sounds reachable at ${base}`);process.exit(bad?1:0);
}
await mkdir(out,{recursive:true});let bytes=0;
for(const item of index){
  const data=await readFile(item.source);
  // A Git LFS pointer or an edited file must not go out under the hash the app will verify against.
  if(createHash('sha256').update(data).digest('hex')!==item.sha256){console.error(`${item.assetUrl}: contents do not match its catalog SHA-256. Run git lfs pull, or re-import it.`);process.exit(1);}
  await copyFile(item.source,out+item.file);bytes+=data.length;
}
console.log(`Staged ${index.length} sounds, ${(bytes/1048576).toFixed(1)} MB, in ${out}`);
