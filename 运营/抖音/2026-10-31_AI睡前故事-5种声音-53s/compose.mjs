// Renders the 1080x1920 picture and the 3:4 cover. node compose.mjs [seconds...]: with seconds, only stills. node compose.mjs cover: cover only.
import {createRequire} from 'module';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url)),B=join(R,'..','..','B站','2026-10-31_开发记录第1期');
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const arg=process.argv.slice(2);
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
if(arg[0]==='cover'){
 const T=JSON.parse(readFileSync(join(R,'timeline.json'),'utf8')),people=T.rows.filter(r=>r.kind==='story');
 const orb=(rgb,s,x,y)=>`<i style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0%,rgb(${rgb}) 46%,rgb(${rgb} / .62) 100%);box-shadow:0 0 ${s*.36}px rgb(${rgb} / .5)"></i>`;
 const spots=[[180,100,90],[180,450,70],[180,800,90],[180,275,350],[180,625,350]];
 const html=`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:radial-gradient(120% 80% at 50% 26%,#163a4a 0%,#081820 60%,#040c11 100%)">
 ${people.map((p,i)=>{const [s,x,y]=spots[i];return orb(p.rgb,s,x,y)+`<div style="position:absolute;left:${x}px;width:${s}px;top:${y+s+14}px;text-align:center;font:500 34px/1 'Microsoft YaHei UI',sans-serif;color:rgb(${p.rgb});white-space:nowrap;display:flex;justify-content:center">${p.voice}</div>`;}).join('')}
 <div style="position:absolute;left:70px;right:70px;top:760px;font:500 96px/1.36 'Noto Serif SC',serif;color:#f4fbf8;white-space:nowrap">我让 AI 写睡前故事<br>还配了 5 种声音</div>
 <div style="position:absolute;left:74px;top:1130px;font:400 44px/1.5 'Microsoft YaHei UI',sans-serif;color:rgba(220,236,236,.84)">打开声音，听听你喜欢哪个</div>
 <div style="position:absolute;left:74px;top:1290px;font:400 30px/1.4 'Microsoft YaHei UI',sans-serif;color:rgba(200,222,222,.6)">AI 撰写 · 合成语音 · 故事虚构</div></body>`;
 const f=join(R,'cover.html');writeFileSync(f,html);
 const p=await b.newPage({viewport:{width:1080,height:1440}});await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForTimeout(400);
 await p.screenshot({path:join(R,'封面.jpg'),type:'jpeg',quality:94});await b.close();process.exit(0);
}
const T=JSON.parse(readFileSync(join(R,'timeline.json'),'utf8')),rings=JSON.parse(readFileSync(join(B,'rings.json'),'utf8'));
const count=readdirSync(join(B,'phone','app')).length,stills=arg.map(Number),out=join(R,stills.length?'stills':'frames');mkdirSync(out,{recursive:true});
const html=join(R,'page.html');writeFileSync(html,'<!doctype html><meta charset=utf-8><body style="margin:0;background:#040c11"><script src="page.js"></script></body>');
const p=await b.newPage({viewport:{width:1080,height:1920}}),cdp=await p.context().newCDPSession(p);
p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('file:///'+html.replace(/\\/g,'/'));await p.waitForFunction(()=>window.film);
await p.evaluate(([T,r,c])=>film.build(T,r,c),[T,rings,count]);
const shoot=async(t,file)=>{await p.evaluate(async t=>{const w=film.render(t);if(w)await film.setPhone(w);},t);const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:93,clip:{x:0,y:0,width:1080,height:1920,scale:1}});writeFileSync(file,Buffer.from(data,'base64'));};
if(stills.length)for(const s of stills)await shoot(s,join(out,`s-${s.toFixed(1).padStart(5,'0')}.jpg`));
else{const frames=Math.round(T.total*30);for(let f=0;f<frames;f++){await shoot(f/30,join(out,String(f+1).padStart(5,'0')+'.jpg'));if(f%300===0)console.log(`${f}/${frames}`);}}
await b.close();
