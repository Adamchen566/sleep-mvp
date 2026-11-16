import {copyFile,mkdir,readFile,readdir,rm,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {audioIndex} from './audio-index.mjs';
// Only spoken content is published; looping sounds are packaged in the app. Stage: copy each recording to releases/audio-publish under its
// published name, then upload that folder to the server with ordinary file-transfer tools, so no server or storage key ever passes through
// this project. Check: confirm each file is really reachable at the VITE_AUDIO_BASE an app build will use.
const out=fileURLToPath(new URL('../releases/audio-publish/',import.meta.url)),[flag,base]=process.argv.slice(2),index=audioIndex().filter(item=>!item.packaged);
if(flag==='--check'){
  if(!/^https:\/\/\S+[^/]$/.test(base??'')){console.error('Usage: node tools/publish-audio.mjs --check https://<base-without-trailing-slash>');process.exit(1);}
  let bad=0;
  for(const item of index){const expected=(await stat(item.source)).size;const response=await fetch(base+'/'+item.file,{method:'HEAD'}).catch(error=>({ok:false,status:error.message,headers:new Headers()}));const size=Number(response.headers.get('content-length'));if(!response.ok||size!==expected){bad++;console.error(`${item.assetUrl}: ${response.status}, ${size} bytes, expected ${expected}`);}}
  console.log(`${index.length-bad}/${index.length} recordings reachable at ${base}`);process.exit(bad?1:0);
}
if(flag!==undefined&&flag!=='--prune'){console.error('Usage: node tools/publish-audio.mjs [--prune | --check https://<base>]');process.exit(1);}
await mkdir(out,{recursive:true});let bytes=0;
for(const item of index){
  const data=await readFile(item.source);
  // A Git LFS pointer or an edited file must not go out under the hash the app will verify against.
  if(createHash('sha256').update(data).digest('hex')!==item.sha256){console.error(`${item.assetUrl}: contents do not match its catalog SHA-256. Run git lfs pull, or re-import it.`);process.exit(1);}
  await copyFile(item.source,out+item.file);bytes+=data.length;
}
console.log(`Staged ${index.length} recordings, ${(bytes/1048576).toFixed(1)} MB, in ${out}`);
// Files from earlier catalogs stay by default: an older build still installed on a phone asks for them by name.
const current=new Set(index.map(item=>item.file)),stale=(await readdir(out)).filter(name=>!current.has(name));
if(flag==='--prune'){for(const name of stale)await rm(out+name);console.log(`Removed ${stale.length} files no longer in the catalog`);}
else if(stale.length)console.log(`${stale.length} other files are no longer in the catalog. Once no installed build needs them, remove them with --prune.`);
