// Wires apps/client/ios-native into a generated Capacitor iOS project (CocoaPods template). Safe to re-run.
// The Swift sources stay in ios-native and are only referenced, so regenerating the project cannot lose them.
import {copyFileSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const client=fileURLToPath(new URL('../apps/client/',import.meta.url));
const native=join(client,'ios-native');
// Vite's default build target is iOS 16.4 and the API client needs AbortSignal.timeout, so older systems would break at runtime.
const deploymentTarget='16.4';
const mainGroup='504EC2FB1FED79650016851F',sourcesPhase='504EC3001FED79650016851F',appTarget='504EC3031FED79650016851F';
const id=name=>createHash('md5').update('sleep-ios:'+name).digest('hex').slice(0,24).toUpperCase();

function insertAfter(text,pattern,line){
  const match=pattern.exec(text);if(!match)throw new Error('iOS project does not match the expected template: '+pattern);
  const end=match.index+match[0].length;return text.slice(0,end)+line+text.slice(end);
}
function patchProject(text,sources){
  const group=id('group');
  for(const name of sources){
    const file=id('file:'+name),build=id('build:'+name);
    if(text.includes(build))continue;
    text=insertAfter(text,/\/\* Begin PBXBuildFile section \*\/\n/,`\t\t${build} /* ${name} in Sources */ = {isa = PBXBuildFile; fileRef = ${file} /* ${name} */; };\n`);
    text=insertAfter(text,/\/\* Begin PBXFileReference section \*\/\n/,`\t\t${file} /* ${name} */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ${name}; sourceTree = "<group>"; };\n`);
    text=insertAfter(text,new RegExp(sourcesPhase+'[^\\n]*= \\{[\\s\\S]*?files = \\(\\n'),`\t\t\t\t${build} /* ${name} in Sources */,\n`);
  }
  if(!text.includes(group)){
    const children=sources.map(name=>`\t\t\t\t${id('file:'+name)} /* ${name} */,\n`).join('');
    text=insertAfter(text,/\/\* Begin PBXGroup section \*\/\n/,`\t\t${group} /* SleepAudio */ = {\n\t\t\tisa = PBXGroup;\n\t\t\tchildren = (\n${children}\t\t\t);\n\t\t\tname = SleepAudio;\n\t\t\tpath = "../../ios-native/SleepAudio";\n\t\t\tsourceTree = SOURCE_ROOT;\n\t\t};\n`);
    text=insertAfter(text,new RegExp(mainGroup+'[^\\n]*= \\{[\\s\\S]*?children = \\(\\n'),`\t\t\t\t${group} /* SleepAudio */,\n`);
  }
  text=text.replace(/IPHONEOS_DEPLOYMENT_TARGET = [\d.]+;/g,`IPHONEOS_DEPLOYMENT_TARGET = ${deploymentTarget};`);
  // agvtool in the Codemagic workflow only updates version numbers under Apple Generic versioning.
  if(!text.includes('VERSIONING_SYSTEM'))text=text.replace(/(\t+)TARGETED_DEVICE_FAMILY = ([^;]+);\n/g,'$1TARGETED_DEVICE_FAMILY = $2;\n$1VERSIONING_SYSTEM = "apple-generic";\n');
  return text;
}
const scheme=`<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="1500" version="1.7">
   <BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES">
      <BuildActionEntries>
         <BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES">
            <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="${appTarget}" BuildableName="App.app" BlueprintName="App" ReferencedContainer="container:App.xcodeproj"/>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" shouldUseLaunchSchemeArgsEnv="YES"/>
   <LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.DebuggerFoundation.Launcher.LLDB" launchStyle="0" useCustomWorkingDirectory="NO" ignoresPersistentStateOnLaunch="NO" debugDocumentVersioning="YES" allowLocationSimulation="YES">
      <BuildableProductRunnable runnableDebuggingMode="0">
         <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="${appTarget}" BuildableName="App.app" BlueprintName="App" ReferencedContainer="container:App.xcodeproj"/>
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction buildConfiguration="Release" shouldUseLaunchSchemeArgsEnv="YES" savedToolIdentifier="" useCustomWorkingDirectory="NO" debugDocumentVersioning="YES">
      <BuildableProductRunnable runnableDebuggingMode="0">
         <BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="${appTarget}" BuildableName="App.app" BlueprintName="App" ReferencedContainer="container:App.xcodeproj"/>
      </BuildableProductRunnable>
   </ProfileAction>
   <AnalyzeAction buildConfiguration="Debug"/>
   <ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/>
</Scheme>
`;
export function applyNative(iosRoot){
  const app=join(iosRoot,'App'),projectPath=join(app,'App.xcodeproj','project.pbxproj');
  const sources=readdirSync(join(native,'SleepAudio')).filter(name=>name.endsWith('.swift')).sort();
  writeFileSync(projectPath,patchProject(readFileSync(projectPath,'utf8'),sources));
  const plistPath=join(app,'App','Info.plist');let plist=readFileSync(plistPath,'utf8');
  if(!plist.includes('UIBackgroundModes'))plist=insertAfter(plist,/<dict>\n/,'\t<key>UIBackgroundModes</key>\n\t<array>\n\t\t<string>audio</string>\n\t</array>\n');
  writeFileSync(plistPath,plist);
  const boardPath=join(app,'App','Base.lproj','Main.storyboard');
  writeFileSync(boardPath,readFileSync(boardPath,'utf8').replace('customClass="CAPBridgeViewController" customModule="Capacitor"','customClass="MainViewController" customModule="App" customModuleProvider="target"'));
  const schemes=join(app,'App.xcodeproj','xcshareddata','xcschemes');mkdirSync(schemes,{recursive:true});writeFileSync(join(schemes,'App.xcscheme'),scheme);
  const assets=join(app,'App','Assets.xcassets');
  copyFileSync(join(native,'resources','AppIcon-1024.png'),join(assets,'AppIcon.appiconset','AppIcon-512@2x.png'));
  for(const name of ['splash-2732x2732.png','splash-2732x2732-1.png','splash-2732x2732-2.png'])copyFileSync(join(native,'resources','splash-2732.png'),join(assets,'Splash.imageset',name));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  applyNative(resolve(process.argv[2]??join(client,'ios')));
  console.log('iOS native sources, background audio, scheme and brand assets are applied.');
}
