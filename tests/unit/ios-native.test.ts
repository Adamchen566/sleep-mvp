import {describe,expect,it} from 'vitest';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import * as tar from 'tar';
import {applyNative} from '../../tools/ios-apply-native.mjs';

const native=resolve('apps/client/ios-native');
const sources=readdirSync(join(native,'SleepAudio')).filter(name=>name.endsWith('.swift'));
function withTemplate(run:(root:string)=>void){
  const root=mkdtempSync(join(tmpdir(),'sleep-ios-'));
  try{tar.x({sync:true,file:resolve('node_modules/@capacitor/cli/assets/ios-pods-template.tar.gz'),cwd:root});run(root);}finally{rmSync(root,{recursive:true,force:true});}
}
const projectPath=(root:string)=>join(root,'App','App.xcodeproj','project.pbxproj');

describe('iOS project wiring',()=>{
  it('compiles every Swift source in the App target and keeps background audio enabled',()=>withTemplate(root=>{
    applyNative(root);
    const project=readFileSync(projectPath(root),'utf8'),phase=/504EC3001FED79650016851F[^\n]*= \{[\s\S]*?files = \(([\s\S]*?)\);/.exec(project)![1];
    for(const name of sources){expect(phase).toContain(`/* ${name} in Sources */`);expect(project).toContain(`path = ${name};`);}
    expect(project).toContain('path = "../../ios-native/SleepAudio";');
    expect(project).not.toMatch(/IPHONEOS_DEPLOYMENT_TARGET = 15/);
    expect(project.match(/VERSIONING_SYSTEM = "apple-generic";/g)).toHaveLength(2);
    expect(readFileSync(join(root,'App','App','Info.plist'),'utf8')).toMatch(/<key>UIBackgroundModes<\/key>\s*<array>\s*<string>audio<\/string>/);
    expect(readFileSync(join(root,'App','App','Base.lproj','Main.storyboard'),'utf8')).toContain('customClass="MainViewController" customModule="App"');
    expect(readFileSync(join(root,'App','App.xcodeproj','xcshareddata','xcschemes','App.xcscheme'),'utf8')).toContain('BlueprintName="App"');
    expect(readFileSync(join(root,'App','App','Assets.xcassets','AppIcon.appiconset','AppIcon-512@2x.png')).equals(readFileSync(join(native,'resources','AppIcon-1024.png')))).toBe(true);
  }));
  it('changes nothing when applied a second time',()=>withTemplate(root=>{
    applyNative(root);const first=readFileSync(projectPath(root),'utf8'),plist=readFileSync(join(root,'App','App','Info.plist'),'utf8');
    applyNative(root);expect(readFileSync(projectPath(root),'utf8')).toBe(first);expect(readFileSync(join(root,'App','App','Info.plist'),'utf8')).toBe(plist);
  }));
  it('exposes every method the web layer calls on the SleepAudio plugin',()=>{
    const contract=readFileSync(resolve('apps/client/src/audio/native.ts'),'utf8'),plugin=readFileSync(join(native,'SleepAudio','SleepAudioPlugin.swift'),'utf8');
    const methods=[...contract.match(/type NativePlugin=\{(.*)\};/)![1].matchAll(/(?:^|;)(\w+)\(/g)].map(match=>match[1]).filter(name=>name!=='addListener');
    expect(methods).toEqual(['configure','switchTo','pause','resume','stop','setGain','setPaused','setTimer','preview','snapshot']);
    for(const name of methods){expect(plugin).toContain(`CAPPluginMethod(name: "${name}"`);expect(plugin).toContain(`@objc func ${name}(_ call: CAPPluginCall)`);}
    expect(plugin).toContain('jsName = "SleepAudio"');
  });
});
