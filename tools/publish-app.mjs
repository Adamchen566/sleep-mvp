import {copyFile,mkdir,readFile,rename,stat,writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseArgs} from 'node:util';
// Offers the release APK to installed apps: copies it where the API serves it, then switches latest.json last so a client never sees a half-copied release.
const root=fileURLToPath(new URL('../',import.meta.url));
const {values}=parseArgs({options:{notes:{type:'string'},min:{type:'string'},apk:{type:'string',default:root+'releases/android/眠屿-release.apk'},dir:{type:'string',default:resolve(root,process.env.APP_RELEASE_DIR??'data/app-releases')}}});
const fail=message=>{console.error(message);process.exit(1);};
if(!values.notes)fail('Usage: node tools/publish-app.mjs --notes "这次更新了什么" [--min <lowest versionCode still allowed>]');
const gradle=await readFile(root+'apps/client/android/app/build.gradle','utf8');
const versionCode=Number(/versionCode (\d+)/.exec(gradle)?.[1]),versionName=/versionName "([^"]+)"/.exec(gradle)?.[1];
if(!existsSync(values.apk))fail('Missing '+values.apk+'; run npm run android:release first.');
const bytes=(await stat(values.apk)).size;
// The APK holds the looping sounds (about 140 MB). Much more than that means spoken audio was packaged too, and it belongs on the server.
if(bytes>300*1048576)fail(`APK is ${(bytes/1048576).toFixed(0)} MB. Spoken audio must not be in it; build with npm run android:sync.`);
const latestPath=resolve(values.dir,'latest.json'),previous=existsSync(latestPath)?JSON.parse(await readFile(latestPath,'utf8')):null;
// Android refuses downgrades, so a lower number could never reach anyone; fix forward with a new versionCode.
if(previous&&versionCode<previous.versionCode)fail(`versionCode ${versionCode} is lower than the published ${previous.versionCode}.`);
const minSupportedCode=values.min===undefined?previous?.minSupportedCode??0:Number(values.min);
if(!Number.isInteger(minSupportedCode)||minSupportedCode<0||minSupportedCode>versionCode)fail('--min must be between 0 and '+versionCode);
const sha256=createHash('sha256').update(await readFile(values.apk)).digest('hex');
await mkdir(values.dir,{recursive:true});await copyFile(values.apk,resolve(values.dir,`mianyu-${versionCode}.apk`));
await writeFile(latestPath+'.tmp',JSON.stringify({versionCode,versionName,minSupportedCode,sha256,bytes,notes:values.notes},null,2));await rename(latestPath+'.tmp',latestPath);
console.log(`Published ${versionName} (${versionCode}), ${(bytes/1048576).toFixed(1)} MB, ${sha256}`);
