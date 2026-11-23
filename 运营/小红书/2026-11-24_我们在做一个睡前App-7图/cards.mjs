// 7 cards, 1080x1440: 我们在做一个睡前 App（知集软件自我介绍）。node cards.mjs [card numbers...]
// 事实来源：问卷数字 .opc/evidence/survey-26-20261028（26 份；挑内容费时 11 人；最怕越听越精神 13 人）；
// 功能来自 B站/2026-11-24_产品亮相/口播稿.md 里核对过的 App 真实操作，以及 packages/playback/src/clock.ts（定时 5–240 分钟，最后 10 秒淡出）。
// 第 4 周前不提下载、内测、链接。
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",FOAM='#f1faf7',SOFT='rgba(226,240,238,.84)',MUTE='rgba(206,226,226,.58)';
const ACC='140 184 226',PINK='232 184 196',GOLD='222 205 160';
const bg=rgb=>`radial-gradient(120% 70% at 50% 8%,color-mix(in srgb,rgb(${rgb}) 26%,#0a1e28) 0%,#081820 58%,#040c11 100%)`;
// 固定的柔光点，给背景一点层次（不随机，重跑结果一样）
const DOTS=[[120,1180,180,.10],[930,260,140,.09],[820,1240,90,.12],[300,520,60,.08],[980,760,70,.07]];
const dots=rgb=>DOTS.map(([x,y,r,a])=>`<div style="position:absolute;left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;border-radius:50%;background:radial-gradient(circle,rgb(${rgb} / ${a}) 0%,transparent 70%)"></div>`).join('');
const page=(inner,rgb=ACC)=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:${bg(rgb)};color:${FOAM}">${dots(rgb)}${inner}</body>`;
const kicker=(n,t,rgb=ACC)=>`<div style="position:absolute;left:96px;top:120px;font:500 38px/1.2 ${SANS};color:rgb(${rgb})">${n} · ${t}</div>`;
const head=(t,top=210)=>`<div style="position:absolute;left:96px;top:${top}px;width:888px;font:600 96px/1.32 ${SERIF};color:${FOAM};text-wrap:pretty">${t}</div>`;
const body=(t,top)=>`<div style="position:absolute;left:96px;top:${top}px;width:888px;font:400 46px/1.75 ${SANS};color:${SOFT};text-wrap:pretty">${t}</div>`;
const foot=t=>`<div style="position:absolute;left:96px;bottom:80px;width:888px;font:400 30px/1.6 ${SANS};color:${MUTE}">${t}</div>`;
const bar=(label,n,of,top,rgb)=>`
 <div style="position:absolute;left:96px;top:${top}px;width:888px;font:400 42px/1.4 ${SANS};color:${SOFT}">${label}</div>
 <div style="position:absolute;left:96px;top:${top+76}px;width:888px;height:56px;border-radius:28px;background:rgba(255,255,255,.07)"></div>
 <div style="position:absolute;left:96px;top:${top+76}px;width:${Math.round(888*n/of)}px;height:56px;border-radius:28px;background:rgb(${rgb} / .85)"></div>
 <div style="position:absolute;left:${96+Math.round(888*n/of)+24}px;top:${top+76}px;font:700 50px/56px ${SANS};color:rgb(${rgb})">${n} 人</div>`;
// 泡泡示意：大小代表音量
const bubble=(x,y,r,label,rgb,a=.8)=>`<div style="position:absolute;left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;border-radius:50%;background:radial-gradient(circle at 40% 35%,rgb(${rgb} / ${a}) 0%,rgb(${rgb} / ${a*.45}) 70%,rgb(${rgb} / ${a*.2}) 100%);display:flex;align-items:center;justify-content:center;font:500 ${Math.round(r*.42)}px/1 ${SANS};color:#0b1b24">${label}</div>`;
const check=(ok,t,top)=>`
 <div style="position:absolute;left:96px;top:${top}px;width:64px;height:64px;border-radius:50%;border:3px solid ${ok?`rgb(${ACC})`:'rgba(206,226,226,.5)'};font:700 40px/58px ${SANS};text-align:center;color:${ok?`rgb(${ACC})`:MUTE}">${ok?'✓':'…'}</div>
 <div style="position:absolute;left:190px;top:${top-2}px;width:794px;font:400 44px/1.55 ${SANS};color:${ok?SOFT:MUTE};text-wrap:pretty">${t}</div>`;

const cards=[
 // 1 封面
 ()=>page(`
  <div style="position:absolute;left:96px;top:200px;font:400 46px/1.4 ${SANS};color:${SOFT}">知集软件 · 先介绍一下我们</div>
  <div style="position:absolute;left:96px;top:300px;width:900px;font:600 120px/1.32 ${SERIF};color:${FOAM}">我们在做一个<br>睡前听声音的<br>App</div>
  <div style="position:absolute;left:96px;top:820px;width:888px;font:400 44px/1.8 ${SANS};color:${SOFT}">名字叫「眠屿」<br>雨声、白噪音、AI 写的睡前故事<br>只想做好一件事：不用挑，打开就响</div>
  ${bubble(830,1170,120,'雨声',ACC,.75)}${bubble(680,1260,78,'翻书',GOLD,.7)}${bubble(940,1320,56,'故事',PINK,.7)}
  ${foot('往后翻：为什么做 · 能做什么 · 做到哪了')}`),
 // 2 为什么做
 ()=>page(`
  ${kicker('01','为什么做')}
  ${head('睡前找声音，<br>越找越精神')}
  ${body('我们问了 26 个人睡前听什么：',580)}
  ${bar('最烦的是挑内容太费时间、找不到想听的',11,26,720,ACC)}
  ${bar('听睡前故事，最在意别越听越精神',13,26,940,PINK)}
  ${foot('来源：2026 年 10 月我们做的 26 份问卷')}`,PINK),
 // 3 打开就响
 ()=>page(`
  ${kicker('02','打开就响')}
  ${head('什么都不用挑')}
  ${body('打开它，直接接着放你上次听的那一组。<br><br>不知道听什么，点“换一组”，按你的偏好重新配一组声音。',400)}
  <div style="position:absolute;left:96px;top:800px;padding:22px 52px;border-radius:999px;border:3px solid rgb(${ACC});font:600 46px/1.2 ${SANS};color:rgb(${ACC})">换一组</div>
  <div style="position:absolute;left:96px;top:1010px;width:888px;padding:28px 36px;box-sizing:border-box;border-radius:28px;border:2px solid rgba(206,226,226,.25);font:400 36px/1.6 ${SANS};color:${MUTE}">说实话：“换一组”现在是按本地规则配的，AI 推荐还在调试中。</div>`),
 // 4 泡泡
 ()=>page(`
  ${kicker('03','一个泡泡是一种声音')}
  ${head('嫌吵，<br>两根手指一捏')}
  ${body('泡泡变小，声音跟着变小；想要大雨，就把它捏大。<br>想再叠一层，长按空白处加进来。',600)}
  ${bubble(330,1130,170,'雨声',ACC,.8)}${bubble(640,1060,96,'翻书',GOLD,.75)}${bubble(820,1210,118,'海浪',ACC,.55)}${bubble(560,1290,62,'白噪音',PINK,.6)}`),
 // 5 AI 故事
 ()=>page(`
  ${kicker('04','AI 睡前故事',PINK)}
  ${head('8 个故事，<br>AI 写、AI 读')}
  ${body('悬疑 3 个 · 怪谈 2 个 · 治愈 1 个 · 科幻 2 个<br>都是慢慢讲、不吓人的那种，最长约 28 分钟。<br><br>上一篇笔记放了它们的第一句，<br>还没投票的可以去评论区说编号。',600)}
  ${foot('故事由 AI 撰写，AI 合成语音朗读，原创虚构')}`,PINK),
 // 6 定时
 ()=>page(`
  ${kicker('05','睡着了也不用管')}
  ${head('定个时，<br>最后慢慢变小')}
  ${body('5 分钟到 4 小时，按 5 分钟调。<br>到点前的最后 10 秒，声音一点点变小，不会“啪”一下没了，把人吵醒。',600)}
  <div style="position:absolute;left:96px;top:1080px;width:888px;height:160px">
   <svg width="888" height="160" viewBox="0 0 888 160"><path d="M0 40 H700 L888 150" fill="none" stroke="rgb(${ACC})" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M700 40 V150" stroke="rgba(206,226,226,.35)" stroke-width="3" stroke-dasharray="8 10"/></svg>
  </div>
  <div style="position:absolute;left:96px;top:1250px;font:400 32px/1.4 ${SANS};color:${MUTE}">音量</div>
  <div style="position:absolute;left:700px;top:1250px;width:284px;text-align:right;font:400 32px/1.4 ${SANS};color:${MUTE}">最后 10 秒</div>`),
 // 7 做到哪了 + 这个号发什么
 ()=>page(`
  ${kicker('06','做到哪了，说实话',GOLD)}
  ${check(true,'声音叠加、捏泡泡调音量、定时淡出，都能用了',250)}
  ${check(true,'8 个 AI 睡前故事已经放进去了',400)}
  ${check(false,'AI 推荐还在调试，现在是本地规则',550)}
  ${check(false,'很多地方还粗糙，在一点点改',700)}
  <div style="position:absolute;left:96px;top:880px;width:888px;height:2px;background:rgba(206,226,226,.2)"></div>
  ${body('这个号每晚 20:30 更新：<br>睡前干货、声音清单、AI 故事、投票。',920)}
  <div style="position:absolute;left:96px;top:1170px;padding:20px 42px;border-radius:999px;background:rgb(${GOLD});color:#2a2214;font:700 44px/1.2 ${SANS}">你睡前一般听什么？</div>`,GOLD),
];
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1080,height:1440}});p.on('pageerror',e=>console.log('pageerror',e.message));
const want=process.argv.slice(2).map(Number),f=join(R,'_card.html');
for(let i=0;i<cards.length;i++){
 if(want.length&&!want.includes(i+1))continue;
 writeFileSync(f,cards[i]());await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForLoadState('load');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
 const over=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>d.textContent.trim()&&(d.scrollWidth>d.clientWidth+1||d.getBoundingClientRect().right>1081||d.getBoundingClientRect().bottom>1441)).map(d=>d.textContent.trim().slice(0,20)));
 if(over.length)console.log('card',i+1,'overflow',over);
 // 有文字的块不能互相压住
 const hits=await p.evaluate(()=>{const els=[...document.querySelectorAll('div')].filter(d=>d.children.length===0||d.querySelector('br')).filter(d=>d.textContent.trim()&&!d.style.borderRadius.includes('50%'));const r=els.map(e=>[e.textContent.trim().slice(0,12),e.getBoundingClientRect()]);const o=[];for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i][1],c=r[j][1];if(a.left<c.right&&c.left<a.right&&a.top<c.bottom-4&&c.top<a.bottom-4)o.push(r[i][0]+' × '+r[j][0]);}return o;});
 if(hits.length)console.log('card',i+1,'overlap',hits);
 await p.screenshot({path:join(R,String(i+1).padStart(2,'0')+'.jpg'),type:'jpeg',quality:94});
}
await b.close();
try{unlinkSync(f)}catch{}
