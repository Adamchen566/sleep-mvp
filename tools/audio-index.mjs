import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
const publicRoot=fileURLToPath(new URL('../apps/client/public',import.meta.url));
// Sounds are published under their SHA-256, so a changed sound is a new file and a phone never keeps a stale copy.
export function audioIndex(){
  const manifest=JSON.parse(readFileSync(publicRoot+'/audio/manifest.json','utf8')),catalog=JSON.parse(readFileSync(publicRoot+'/content-test/catalog.json','utf8'));
  return [...manifest.assets.map(asset=>({assetUrl:'/audio/'+asset.file,sha256:asset.sha256})),...catalog.assets.map(asset=>({assetUrl:asset.assetUrl,sha256:asset.sha256}))]
    .map(({assetUrl,sha256})=>({assetUrl,sha256,source:publicRoot+assetUrl,file:sha256+assetUrl.slice(assetUrl.lastIndexOf('.'))}));
}
