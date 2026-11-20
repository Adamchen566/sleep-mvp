import {copyFile,mkdir,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
// --release: the sideloaded APK we host (direct flavor). --play: the store build without self-update, as an AAB for Google Play
// and an APK for Chinese stores. Both are signed with the same key.
const root=fileURLToPath(new URL('../',import.meta.url)),play=process.argv.includes('--play'),release=play||process.argv.includes('--release');
const paths=JSON.parse(await readFile(new URL('../.tools/android-paths.json',import.meta.url),'utf8'));
// A release APK without the fixed keystore would be unsigned (or signed differently) and could never update earlier installs.
if(release&&!existsSync(root+'apps/client/android/keystore.properties')){console.error('Missing apps/client/android/keystore.properties; see docs/deployment/内网穿透内测部署.md');process.exit(1);}
const tasks=play?['bundlePlayRelease','assemblePlayRelease']:release?['assembleDirectRelease']:['testDirectDebugUnitTest','assembleDirectDebug'];
const child=spawn('cmd.exe',['/d','/c','.\\gradlew.bat','--no-daemon',...tasks],{cwd:root+'apps/client/android',env:{...process.env,JAVA_HOME:paths.jdk,ANDROID_HOME:paths.sdk,ANDROID_SDK_ROOT:paths.sdk,GRADLE_USER_HOME:paths.gradle_cache},stdio:'inherit'});
child.on('exit',async code=>{
  const out=root+'apps/client/android/app/build/outputs/',copies=play?[['bundle/playRelease/app-play-release.aab','眠屿-store.aab'],['apk/play/release/app-play-release.apk','眠屿-store.apk']]:release?[['apk/direct/release/app-direct-release.apk','眠屿-release.apk']]:[];
  if(code===0&&copies.length){await mkdir(root+'releases/android',{recursive:true});for(const [from,to] of copies){await copyFile(out+from,root+'releases/android/'+to);console.log('Copied to releases/android/'+to);}}
  process.exit(code??1);
});
