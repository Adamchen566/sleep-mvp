import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const publicRoot=fileURLToPath(new URL('../apps/client/public',import.meta.url));
// Looping sounds (nature, noise, ASMR) are packaged in the app, so it plays offline from the first launch. Spoken content is far larger:
// it is published under its SHA-256 and downloaded on first use, so a changed recording is a new file and a phone never keeps a stale copy.
export function audioIndex(){
  const manifest=JSON.parse(readFileSync(publicRoot+'/audio/manifest.json','utf8')),catalog=JSON.parse(readFileSync(publicRoot+'/content-test/catalog.json','utf8'));
  return [...manifest.assets.map(asset=>({assetUrl:'/audio/'+asset.file,sha256:asset.sha256,packaged:true})),...catalog.assets.map(asset=>({assetUrl:asset.assetUrl,sha256:asset.sha256,packaged:asset.loop!==false}))]
    .map(({assetUrl,sha256,packaged})=>({assetUrl,sha256,packaged,source:publicRoot+assetUrl,file:sha256+assetUrl.slice(assetUrl.lastIndexOf('.'))}));
}
// CI fetches from Git LFS only what a native build packages: git lfs pull --include="$(node tools/audio-index.mjs --lfs-include)"
if(process.argv[1]===fileURLToPath(import.meta.url)&&process.argv[2]==='--lfs-include')console.log(audioIndex().filter(item=>item.packaged).map(item=>'apps/client/public'+item.assetUrl).join(','));
