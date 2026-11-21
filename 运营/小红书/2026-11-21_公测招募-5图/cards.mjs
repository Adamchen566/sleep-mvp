// 5 cards, 1080x1440, for the Xiaohongshu public-beta recruitment note. node cards.mjs [card numbers...]
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SHOTS='file:///D:/sleep/sleep-mvp/releases/android/商店素材/';
const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",FOAM='#f1faf7',SOFT='rgba(226,240,238,.82)',MUTE='rgba(206,226,226,.6)',MINT='167 229 211';
const bg=(rgb=MINT)=>`radial-gradient(120% 70% at 50% 8%,color-mix(in srgb,rgb(${rgb}) 24%,#0a1e28) 0%,#081820 58%,#040c11 100%)`;
const page=(inner,rgb)=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:${bg(rgb)};color:${FOAM}">${inner}</body>`;
// phone: screenshot in a rounded frame. w = frame width; the screenshot is 1080x2400.
const phone=(file,w,x,y)=>`<div style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${Math.round(w*2400/1080)}px;border-radius:46px;overflow:hidden;border:3px solid rgba(255,255,255,.16);box-shadow:0 30px 90px rgba(0,0,0,.55),0 0 120px rgb(${MINT} / .10)"><img src="${SHOTS}${file}" style="display:block;width:100%;height:100%"></div>`;
const dot=`<i style="display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:18px;background:rgb(${MINT});box-shadow:0 0 14px rgb(${MINT} / .7);vertical-align:middle"></i>`;
const note=t=>`<div style="position:absolute;left:80px;bottom:64px;width:330px;font:400 24px/1.6 ${SANS};color:${MUTE}">${t}</div>`;
// inner card: situation label on the left, what you can do in serif, full phone on the right
const inner=(file,rgb,label,lines,small)=>page(`
 <div style="position:absolute;left:80px;top:300px;width:340px">
  <div style="font:400 32px/1.4 ${SANS};color:rgb(${rgb})">${label}</div>
  <div style="margin-top:34px;font:500 62px/1.42 ${SERIF};color:${FOAM}">${lines.join('<br>')}</div>
  ${small?`<div style="margin-top:44px;font:400 28px/1.6 ${SANS};color:${SOFT}">${small}</div>`:''}
 </div>
 ${phone(file,576,440,80)}`,rgb);
const cards=[
 // 1 cover
 ()=>page(`
  <div style="position:absolute;left:80px;top:104px;font:500 104px/1.3 ${SERIF};color:${FOAM};white-space:nowrap">为了让你睡着，<br>我做了这个 App</div>
  <div style="position:absolute;left:80px;top:418px;padding:18px 38px;border-radius:999px;background:rgb(${MINT});color:#06242a;font:700 44px/1.2 ${SANS};white-space:nowrap">找 20 位安卓用户公测</div>
  <div style="position:absolute;left:80px;top:640px;width:330px;font:400 36px/1 ${SANS};color:${SOFT}">
   <div style="margin-bottom:40px">${dot}全部免费</div>
   <div style="margin-bottom:40px">${dot}没有广告</div>
   <div style="white-space:nowrap">${dot}不用手机号</div>
  </div>
  <div style="position:absolute;left:80px;top:900px;width:330px;font:400 30px/1.6 ${SANS};color:${MUTE}">在 Google Play 公测<br>想试的评论区说一声</div>
  ${phone('1-主页.png',560,450,580)}
  <div style="position:absolute;left:0;right:0;bottom:0;height:150px;background:linear-gradient(to bottom,rgba(4,12,17,0),rgba(4,12,17,.92))"></div>
  ${note('人声为 AI 配音<br>放松用的声音，不是治疗')}`),
 // 2 layering
 ()=>inner('2-添加声音.png','168 200 232','脑子停不下来',['放一层雨声','再叠一层','翻书声'],'每一层的音量<br>都可以自己调'),
 // 3 library
 ()=>inner('3-声音库.png',MINT,'周围有动静',['挑一层声音','盖一盖'],'自然声 27 条<br>噪音 11 条<br>ASMR 11 条'),
 // 4 stories
 ()=>inner('4-故事.png','226 190 204','想有人说话陪着',['挑一条','睡前故事','闭眼听'],'故事和知识<br>由 AI 撰写<br>AI 合成语音'),
 // 5 timer
 ()=>inner('5-睡眠定时.png','222 205 160','怕响一整夜',['定个时间','到点自己停'],'5 分钟到 4 小时<br>到点后声音<br>慢慢变小'),
];
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1080,height:1440}});p.on('pageerror',e=>console.log('pageerror',e.message));
const want=process.argv.slice(2).map(Number),f=join(R,'_card.html');
for(let i=0;i<cards.length;i++){
 if(want.length&&!want.includes(i+1))continue;
 writeFileSync(f,cards[i]());await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForLoadState('load');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
 const bad=await p.evaluate(()=>[...document.images].filter(i=>!i.naturalWidth).map(i=>i.src));
 if(bad.length)console.log('card',i+1,'image missing',bad);
 const over=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>!d.querySelector('img')&&(d.scrollWidth>d.clientWidth+1||d.getBoundingClientRect().right>1081)).map(d=>d.textContent.trim().slice(0,20)));
 if(over.length)console.log('card',i+1,'overflow',over);
 await p.screenshot({path:join(R,String(i+1).padStart(2,'0')+'.jpg'),type:'jpeg',quality:94});
}
await b.close();
try{unlinkSync(f)}catch{}
