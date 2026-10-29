import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const paths=JSON.parse(await readFile(new URL('../.tools/android-paths.json',import.meta.url),'utf8'));
const child=spawn('cmd.exe',['/d','/c','.\\gradlew.bat','--no-daemon','testDebugUnitTest','assembleDebug'],{cwd:root+'apps/client/android',env:{...process.env,JAVA_HOME:paths.jdk,ANDROID_HOME:paths.sdk,ANDROID_SDK_ROOT:paths.sdk,GRADLE_USER_HOME:paths.gradle_cache},stdio:'inherit'});
child.on('exit',code=>process.exit(code??1));
