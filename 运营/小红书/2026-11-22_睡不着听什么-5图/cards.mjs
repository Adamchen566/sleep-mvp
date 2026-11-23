// 5 cards, 1080x1440: 睡不着时听什么声音（按情况选）。纯干货，不放 App 截图、不提下载。node cards.mjs [card numbers...]
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",FOAM='#f1faf7',SOFT='rgba(226,240,238,.84)',MUTE='rgba(206,226,226,.58)',MINT='167 229 211';
const bg=rgb=>`radial-gradient(120% 70% at 50% 8%,color-mix(in srgb,rgb(${rgb}) 24%,#0a1e28) 0%,#081820 58%,#040c11 100%)`;
const page=(inner,rgb=MINT)=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:${bg(rgb)};color:${FOAM}">${inner}</body>`;
const num=(n,rgb)=>`<div style="position:absolute;left:96px;top:120px;font:500 40px/1 ${SANS};color:rgb(${rgb})">${n} / 4</div>`;
// 情况 → 听什么 → 为什么 → 怎么用
const card=(n,rgb,when,what,why,how)=>page(`
 ${num(n,rgb)}
 <div style="position:absolute;left:96px;top:230px;font:400 44px/1.4 ${SANS};color:${SOFT}">如果你是</div>
 <div style="position:absolute;left:96px;top:300px;width:890px;font:600 92px/1.3 ${SERIF};color:${FOAM}">${when}</div>
 <div style="position:absolute;left:96px;top:560px;width:888px;height:2px;background:rgb(${rgb} / .35)"></div>
 <div style="position:absolute;left:96px;top:620px;font:400 44px/1.4 ${SANS};color:${SOFT}">试试</div>
 <div style="position:absolute;left:96px;top:690px;width:890px;font:600 80px/1.3 ${SERIF};color:rgb(${rgb})">${what}</div>
 <div style="position:absolute;left:96px;top:930px;width:888px;font:400 42px/1.7 ${SANS};color:${SOFT}">${why}</div>
 <div style="position:absolute;left:96px;bottom:110px;width:888px;padding:30px 40px;box-sizing:border-box;border-radius:28px;background:rgb(${rgb} / .12);font:400 36px/1.6 ${SANS};color:${FOAM}">${how}</div>`,rgb);
const cards=[
 ()=>page(`
  <div style="position:absolute;left:96px;top:260px;font:600 128px/1.3 ${SERIF};color:${FOAM}">睡不着<br>听什么声音？</div>
  <div style="position:absolute;left:96px;top:640px;font:400 54px/1.5 ${SANS};color:${SOFT}">按 4 种情况分好了</div>
  <div style="position:absolute;left:96px;top:820px;font:400 44px/2.1 ${SANS};color:${SOFT}">
   <div>① 脑子停不下来</div><div>② 周围有动静</div><div>③ 太安静反而慌</div><div>④ 怕响一整夜</div>
  </div>
  <div style="position:absolute;left:96px;bottom:110px;padding:20px 42px;border-radius:999px;background:rgb(${MINT});color:#06242a;font:700 46px/1.2 ${SANS}">先收藏，睡前翻出来</div>`),
 ()=>card(1,'168 200 232','脑子停不下来','均匀的雨声','屋檐、车顶、露台上的雨，<br>没有忽大忽小，也没有旋律，<br>耳朵不用跟着它走。','音量调到刚好听见就行，<br>比你觉得“够了”再小一点。'),
 ()=>card(2,'222 205 160','周围有动静','棕噪音','室友、车声、空调响。<br>棕噪音比白噪音低沉，<br>没有“嘶嘶”的刺耳感。','放在离枕头远一点的地方，<br>能盖住动静就行，不用贴着耳朵。'),
 ()=>card(3,'226 190 204','太安静反而慌','有人在轻轻做事','翻书、写字、刷子刷过的声音，<br>或者一段慢慢讲的睡前故事。<br>像房间里有人陪着。','选内容平淡的，<br>听不完也没关系。'),
 ()=>card(4,MINT,'怕响一整夜','定个时','先定 30 分钟试试。<br>到点前一两分钟慢慢变小，<br>不容易被突然的安静惊醒。','手机里的“睡眠定时”就能做到，<br>大多数播放器都有。'),
];
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1080,height:1440}});p.on('pageerror',e=>console.log('pageerror',e.message));
const want=process.argv.slice(2).map(Number),f=join(R,'_card.html');
for(let i=0;i<cards.length;i++){
 if(want.length&&!want.includes(i+1))continue;
 writeFileSync(f,cards[i]());await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForLoadState('load');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
 const over=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>d.scrollWidth>d.clientWidth+1||d.getBoundingClientRect().right>1081||d.getBoundingClientRect().bottom>1441).map(d=>d.textContent.trim().slice(0,20)));
 if(over.length)console.log('card',i+1,'overflow',over);
 await p.screenshot({path:join(R,String(i+1).padStart(2,'0')+'.jpg'),type:'jpeg',quality:94});
}
await b.close();
try{unlinkSync(f)}catch{}
