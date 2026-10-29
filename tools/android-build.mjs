import {copyFile,mkdir,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url)),release=process.argv.includes('--release');
const paths=JSON.parse(await readFile(new URL('../.tools/android-paths.json',import.meta.url),'utf8'));
// A release APK without the fixed keystore would be unsigned (or signed differently) and could never update earlier installs.
if(release&&!existsSync(root+'apps/client/android/keystore.properties')){console.error('Missing apps/client/android/keystore.properties; see docs/deployment/内网穿透内测部署.md');process.exit(1);}
const tasks=release?['assembleRelease']:['testDebugUnitTest','assembleDebug'];
const child=spawn('cmd.exe',['/d','/c','.\\gradlew.bat','--no-daemon',...tasks],{cwd:root+'apps/client/android',env:{...process.env,JAVA_HOME:paths.jdk,ANDROID_HOME:paths.sdk,ANDROID_SDK_ROOT:paths.sdk,GRADLE_USER_HOME:paths.gradle_cache},stdio:'inherit'});
child.on('exit',async code=>{
  if(code===0&&release){await mkdir(root+'releases/android',{recursive:true});await copyFile(root+'apps/client/android/app/build/outputs/apk/release/app-release.apk',root+'releases/android/眠屿-release.apk');console.log('Copied to releases/android/眠屿-release.apk');}
  process.exit(code??1);
});
