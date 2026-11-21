// Real app (Vite on :5191, isolated profile, API blocked) stepped frame by frame, for the phone shown in the video.
// Also saves clean stills, without any overlay, for the Xiaohongshu card.
import {createRequire} from 'module';
import {mkdirSync,writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SCALE=1.6,FPS=30,wait=ms=>new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--autoplay-policy=no-user-gesture-required','--mute-audio','--hide-scrollbars']});
const ctx=await browser.newContext({viewport:{width:432,height:768},deviceScaleFactor:2.5,hasTouch:true,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
page.on('pageerror',e=>console.log('pageerror',e.message));
await page.route('**/v1/**',r=>r.abort());
await page.addInitScript({path:'D:/sleep/sleep-mvp/运营/抖音/2026-10-31_宣传片-30s/clock.js'});
await page.goto('http://127.0.0.1:5191');
await page.addStyleTag({content:'.toast{display:none!important}'});
const step=(n=1)=>page.evaluate(n=>{for(let i=0;i<n;i++)__clock.step(1000/30);},n);
const center=async sel=>{const b=await page.locator(sel).first().boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((q,id)=>({x:q[0],y:q[1],id}))});
const tapAt=async([x,y])=>{await touch('touchStart',[[x,y]]);await wait(40);await touch('touchEnd',[]);await wait(160);};
const shot=async(file,scale=SCALE)=>{const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:92,clip:{x:0,y:0,width:432,height:768,scale}});writeFileSync(file,Buffer.from(data,'base64'));};
await wait(1500);await step(10);await wait(500);
for(const name of ['雨声','棕色噪音']){await tapAt(await center(`button[aria-pressed]:text-is("${name}")`));await step(6);await wait(120);}
await tapAt(await center('.interests-sheet .btn.mint'));await wait(1200);await step(30);await wait(800);await step(30);
await tapAt(await center('button[aria-label="自定义声音组合"]'));await step(30);await wait(300);
await tapAt(await center('button[aria-label="清空当前所有声音"]'));await step(10);await wait(300);
await tapAt(await center('button[aria-label="完成组合"]'));await step(30);await wait(300);await step(45);await wait(200);

// clips: name -> seconds, actions at seconds within the clip
const out=join(R,'phone');mkdirSync(out,{recursive:true});mkdirSync('D:/sleep/sleep-mvp/运营/小红书/2026-10-31_AI写睡前故事-9图/素材',{recursive:true});
const volumes=[];
async function clip(name,seconds,actions=[]){
 const dir=join(out,name);mkdirSync(dir,{recursive:true});
 for(let f=0;f<Math.round(seconds*FPS);f++){
  const t=f/FPS;for(const a of actions)if(Math.round(a.at*FPS)===f)await a.run();
  for(const a of actions)if(a.each&&t>=a.from&&t<=a.to)await a.each((t-a.from)/(a.to-a.from));
  await step(1);await wait(4);await page.evaluate(()=>__clock.step(0));
  await shot(join(dir,String(f+1).padStart(4,'0')+'.jpg'));
  volumes.push([name,f,await page.evaluate(()=>[...document.querySelectorAll('[data-id]')].map(e=>[e.dataset.id,+e.querySelector('.bubble-volume').textContent]))]);
 }
 console.log(name,'done');
}
const rings={};writeFileSync(join(R,'rings.json'),'{}');
const note=(clipName,at,x,y)=>{(rings[clipName]??=[]).push({at,x,y});};
// app: the moods and bubbles, then a real pinch.
let pinch=null;const pinchFrom=30,pinchTo=38;
await clip('app',17,[
{at:3.2,run:async()=>{await shot('D:/sleep/sleep-mvp/运营/小红书/2026-10-31_AI写睡前故事-9图/素材/app-moods.jpg',2.5);const c=await center('button.mood:has-text("停不下来")');note('app',3.2,c[0],c[1]);await tapAt(c);for(let i=0;i<80;i++){await wait(60);if((await page.locator('.bubble').count())>=3)break;}await wait(500);}},
 {at:9,run:async()=>{const [cx,cy]=await center('[data-id="nature-rain-01"]');pinch={cx,cy};(rings.pinch??=[]).push({from:9,to:12,cx,cy,pinchFrom,pinchTo});await touch('touchStart',[[cx-pinchFrom,cy-pinchFrom]]);await wait(30);await touch('touchStart',[[cx-pinchFrom,cy-pinchFrom],[cx+pinchFrom,cy+pinchFrom]]);await wait(30);}},
 {from:9,to:12,each:async u=>{if(!pinch)return;const e=u*u*(3-2*u),d=pinchFrom+(pinchTo-pinchFrom)*e;await touch('touchMove',[[pinch.cx-d,pinch.cy-d],[pinch.cx+d,pinch.cy+d]]);await wait(6);}},
 {at:12.1,run:async()=>{await touch('touchEnd',[]);await wait(30);}},
]);
await shot('D:/sleep/sleep-mvp/运营/小红书/2026-10-31_AI写睡前故事-9图/素材/app-home.jpg',2.5);
// timer: open the real sheet and pick 30.
await clip('timer',7,[
 {at:.8,run:async()=>{const c=await center('.timer-pill');note('timer',.8,c[0],c[1]);await tapAt(c);}},
 {at:5,run:async()=>{await shot('D:/sleep/sleep-mvp/运营/小红书/2026-10-31_AI写睡前故事-9图/素材/app-timer.jpg',2.5);const c=await center('button[aria-label="30分钟"]');note('timer',5,c[0],c[1]);await tapAt(c);}},
]);
// library: the real sound list scrolling.
await clip('library',7,[
 {at:.5,run:async()=>{const c=await center('button[aria-label="自定义声音组合"]');note('library',.5,c[0],c[1]);await tapAt(c);}},
 {from:2,to:6.4,each:async u=>{await page.evaluate(y=>{const s=document.querySelector('.sheet-body');if(s)s.scrollTop=y;},(u*u*(3-2*u))*900);}},
]);
writeFileSync(join(R,'rings.json'),JSON.stringify(rings));writeFileSync(join(R,'volumes.json'),JSON.stringify(volumes));
await browser.close();
