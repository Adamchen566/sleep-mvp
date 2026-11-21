// Records the real app (Vite on :5191, isolated browser profile, API blocked so no account or key is touched) frame by frame.
//   node capture.mjs            full take into frames/, plus frames.json (which sounds played at what volume, per frame)
//   node capture.mjs 7.6 12 25  same take, but only saves stills at those seconds into stills/
import {createRequire} from 'module';
import {mkdirSync,readFileSync,writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const T=JSON.parse(readFileSync(join(R,'timeline.json'),'utf8'));
const FPS=30,FRAMES=30*FPS,stills=process.argv.slice(2).map(Number),outDir=join(R,stills.length?'stills':'frames');
mkdirSync(outDir,{recursive:true});
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--autoplay-policy=no-user-gesture-required','--mute-audio','--hide-scrollbars']});
const ctx=await browser.newContext({viewport:{width:432,height:768},deviceScaleFactor:2.5,hasTouch:true,locale:'zh-CN',timezoneId:'Asia/Shanghai'});
const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
page.on('pageerror',e=>console.log('pageerror',e.message));
await page.route('**/v1/**',r=>r.abort());
await page.addInitScript({path:join(R,'clock.js')});
await page.goto('http://127.0.0.1:5191');
await page.addStyleTag({content:'.toast{display:none!important}'}); // The "AI 暂不可用" toast is true here but not part of the story; the badge still reads 按你的偏好组合.
await page.addScriptTag({path:join(R,'overlay.js')});
await page.evaluate(t=>__promo.build(t),T);
const step=(n=1)=>page.evaluate(n=>{for(let i=0;i<n;i++)__clock.step(1000/30);},n);
const center=async sel=>{const b=await page.locator(sel).first().boundingBox();return [b.x+b.width/2,b.y+b.height/2];};
const touch=(type,pts)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((q,id)=>({x:q[0],y:q[1],id}))});
const tapAt=async([x,y])=>{await touch('touchStart',[[x,y]]);await wait(40);await touch('touchEnd',[]);await wait(160);};
const engine=()=>page.evaluate(()=>window.__sleepTest?.diagnostics?.().status);

// Off camera: a first-time listener picks what they like, then clears the stage. Nothing here is on film.
await wait(1500);await step(10);await wait(500);
for(const name of ['雨声','棕色噪音']){await tapAt(await center(`button[aria-pressed]:text-is("${name}")`));await step(6);await wait(120);}
await tapAt(await center('.interests-sheet .btn.mint'));await wait(1200);await step(30);await wait(800);await step(30);
await tapAt(await center('button[aria-label="自定义声音组合"]'));await step(30);await wait(300);
await tapAt(await center('button[aria-label="清空当前所有声音"]'));await step(10);await wait(300);
await tapAt(await center('button[aria-label="完成组合"]'));await step(30);await wait(300);await step(45);await wait(200);

// The take. Actions are keyed to seconds in timeline.json.
const at=s=>Math.round(s*FPS);
const moodBtn=await center('button.mood:has-text("停不下来")');
const rings=[];// {x,y,from,to}
const ring=(x,y,from,to)=>rings.push({x,y,from,to});
ring(moodBtn[0],moodBtn[1],T.tapMood-.28,T.tapMood+.3);
let pinch=null,log=[];
for(let f=0;f<FRAMES;f++){
  const t=f/FPS;
  if(f===at(T.tapMood)){
    await tapAt(moodBtn);
    for(let i=0;i<80;i++){await wait(60);if((await page.locator('.bubble').count())>=3&&await engine()==='playing')break;}
    console.log('recommendation:',await page.locator('.now-title').innerText(),'|',await engine());
  }
  if(f===at(T.pinch[0])){
    const [cx,cy]=await center(`[data-id="${T.pinchId}"]`);pinch={cx,cy};
    await touch('touchStart',[[cx-T.pinchFrom,cy-T.pinchFrom]]);await wait(30);
    await touch('touchStart',[[cx-T.pinchFrom,cy-T.pinchFrom],[cx+T.pinchFrom,cy+T.pinchFrom]]);await wait(30);
  }
  if(pinch&&t>T.pinch[0]&&t<=T.pinch[1]){
    const u=(t-T.pinch[0])/(T.pinch[1]-T.pinch[0]),d=T.pinchFrom+(T.pinchTo-T.pinchFrom)*(u*u*(3-2*u));
    await touch('touchMove',[[pinch.cx-d,pinch.cy-d],[pinch.cx+d,pinch.cy+d]]);pinch.d=d;await wait(6);
  }
  if(pinch&&t>T.pinch[1]&&!pinch.done){await touch('touchEnd',[]);pinch.done=true;await wait(20);}
  if(f===at(T.tapTimer)-9){const c=await center('.timer-pill');ring(c[0],c[1],T.tapTimer-.28,T.tapTimer+.3);}
  if(f===at(T.tapTimer)){const c=await center('.timer-pill');await tapAt(c);}
  if(f===at(T.tapThirty)-9){const c=await center('button[aria-label="30分钟"]');ring(c[0],c[1],T.tapThirty-.28,T.tapThirty+.3);}
  if(f===at(T.tapThirty)){const c=await center('button[aria-label="30分钟"]');await tapAt(c);}
  await step(1);await wait(4);
  const touches=[];
  for(const r of rings){if(t>=r.from&&t<=r.to){const u=(t-r.from)/(r.to-r.from);touches.push({x:r.x,y:r.y,a:Math.min(1,u*5)*Math.min(1,(1-u)*3.5),s:1.12-.2*Math.min(1,u*2)+.25*Math.max(0,u-.5)});}}
  if(pinch&&t>=T.pinch[0]-.15&&t<=T.pinch[1]+.2){const d=pinch.d??T.pinchFrom,a=Math.min(1,(t-T.pinch[0]+.15)*6)*Math.min(1,(T.pinch[1]+.2-t)*6);touches.push({x:pinch.cx-d,y:pinch.cy-d,a},{x:pinch.cx+d,y:pinch.cy+d,a});}
  await page.evaluate(([t,touches])=>{__clock.step(0);__promo.render(t,touches);},[t,touches]);
  log.push(await page.evaluate(()=>[...document.querySelectorAll('[data-id]')].map(e=>[e.dataset.id,+e.querySelector('.bubble-volume').textContent])));
  if(!stills.length||stills.some(s=>Math.round(s*FPS)===f)){
    const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:96,clip:{x:0,y:0,width:432,height:768,scale:2.5}});
    writeFileSync(join(outDir,stills.length?`s-${t.toFixed(2)}.jpg`:String(f+1).padStart(4,'0')+'.jpg'),Buffer.from(data,'base64'));
  }
  if(f%90===0)console.log(`${f}/${FRAMES}`);
}
if(!stills.length)writeFileSync(join(R,'frames.json'),JSON.stringify(log));
console.log('now card:',await page.locator('.now-card').innerText());
await browser.close();
