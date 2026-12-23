// 7 cards, 1080x1440: 睡不着听什么声音（改版，知集软件）。纯干货，不放 App、不提下载/内测/链接。node cards.mjs [card numbers...]
// 和 11-22 沐离旧版的区别：5 种情况（新增“喜欢听人说话”，来自 11-24 笔记评论区）、每种配一条示意波形、开头先讲音量和“别一直换”。
// 只讲声音怎么选，不说疗效，不写“治失眠”“秒睡”。
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",FOAM='#f1faf7',SOFT='rgba(226,240,238,.84)',MUTE='rgba(206,226,226,.58)';
const RAIN='150 190 232',BROWN='222 196 150',PAGE='200 214 170',VOICE='232 184 196',TIMER='167 229 211';
const bg=rgb=>`radial-gradient(120% 70% at 50% 8%,color-mix(in srgb,rgb(${rgb}) 26%,#0a1e28) 0%,#081820 58%,#040c11 100%)`;
// 固定的柔光点（不随机，重跑结果一样）
const DOTS=[[140,1220,190,.10],[940,240,150,.09],[860,1300,90,.12],[260,560,60,.07],[990,820,70,.07],[540,120,40,.08]];
const dots=rgb=>DOTS.map(([x,y,r,a])=>`<div style="position:absolute;left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;border-radius:50%;background:radial-gradient(circle,rgb(${rgb} / ${a}) 0%,transparent 70%)"></div>`).join('');
// 细颗粒：SVG 噪点，压一点透明度
const GRAIN=`<svg style="position:absolute;inset:0;opacity:.07;mix-blend-mode:screen" width="1080" height="1440"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><rect width="1080" height="1440" filter="url(#g)"/></svg>`;
const page=(inner,rgb=RAIN)=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:${bg(rgb)};color:${FOAM}">${dots(rgb)}${GRAIN}${inner}</body>`;
const foot=t=>`<div style="position:absolute;left:96px;bottom:70px;width:888px;font:400 30px/1.6 ${SANS};color:${MUTE}">${t}</div>`;

// 示意波形（不是真实音频，只表达“长什么样”）。确定性伪随机。
const rnd=i=>{const x=Math.sin(i*12.9898+4.1)*43758.5453;return x-Math.floor(x)};
const W=888,H=180,M=H/2;
const wave={
 rain:()=>Array.from({length:110},(_,i)=>{const h=26+rnd(i)*34;const x=6+i*8;return `<line x1="${x}" y1="${M-h/2}" x2="${x}" y2="${M+h/2}"/>`}).join(''),
 brown:()=>{let d=`M0 ${M}`;for(let x=0;x<=W;x+=8)d+=` L${x} ${(M+Math.sin(x/70)*30+Math.sin(x/23+1)*8).toFixed(1)}`;return `<path d="${d}" fill="none"/>`},
 page:()=>{const marks=[90,300,330,560,760];let s=`<line x1="0" y1="${M}" x2="${W}" y2="${M}" opacity=".35"/>`;marks.forEach((m,k)=>{for(let j=0;j<6;j++){const h=12+rnd(k*9+j)*44;const x=m+j*8;s+=`<line x1="${x}" y1="${M-h/2}" x2="${x}" y2="${M+h/2}"/>`}});return s},
 voice:()=>{const groups=[[20,190],[240,430],[480,560],[610,860]];let s='';let n=0;groups.forEach(([a,b])=>{for(let x=a;x<=b;x+=8){const env=Math.sin(Math.PI*(x-a)/(b-a));const h=8+env*(40+rnd(n++)*70);s+=`<line x1="${x}" y1="${M-h/2}" x2="${x}" y2="${M+h/2}"/>`}});return s},
 timer:()=>Array.from({length:110},(_,i)=>{const x=6+i*8;const f=x<640?1:Math.max(0,1-(x-640)/240);const h=(26+rnd(i+300)*34)*f+2;return `<line x1="${x}" y1="${M-h/2}" x2="${x}" y2="${M+h/2}"/>`}).join(''),
};
const waveBox=(kind,rgb,top,label)=>`
 <div style="position:absolute;left:96px;top:${top}px;width:${W}px;height:${H}px;border-radius:24px;background:rgb(${rgb} / .07)"></div>
 <svg style="position:absolute;left:96px;top:${top}px" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" stroke="rgb(${rgb})" stroke-width="5" stroke-linecap="round">${wave[kind]()}</svg>
 <div style="position:absolute;left:96px;top:${top+H+14}px;width:${W}px;text-align:right;font:400 28px/1.4 ${SANS};color:${MUTE}">${label}</div>`;

// 情况卡：如果你 → 示意波形 → 试试 → 为什么 → 小提示
const card=(n,rgb,kind,waveLabel,when,what,why,tip)=>page(`
 <div style="position:absolute;left:96px;top:110px;font:500 38px/1.2 ${SANS};color:rgb(${rgb})">情况 ${n} / 5</div>
 <div style="position:absolute;left:96px;top:196px;font:400 42px/1.4 ${SANS};color:${SOFT}">如果你</div>
 <div style="position:absolute;left:96px;top:262px;width:888px;font:600 92px/1.3 ${SERIF};color:${FOAM}">${when}</div>
 ${waveBox(kind,rgb,440,waveLabel)}
 <div style="position:absolute;left:96px;top:720px;font:400 42px/1.4 ${SANS};color:${SOFT}">试试</div>
 <div style="position:absolute;left:96px;top:786px;width:888px;font:600 80px/1.3 ${SERIF};color:rgb(${rgb})">${what}</div>
 <div style="position:absolute;left:96px;top:930px;width:888px;font:400 42px/1.7 ${SANS};color:${SOFT}">${why}</div>
 <div style="position:absolute;left:96px;bottom:96px;width:888px;padding:28px 40px;box-sizing:border-box;border-radius:28px;background:rgb(${rgb} / .12);font:400 36px/1.6 ${SANS};color:${FOAM}">${tip}</div>`,rgb);

const chip=(t,rgb)=>`<span style="display:inline-block;margin:0 18px 22px 0;padding:14px 30px;border-radius:999px;border:2px solid rgb(${rgb} / .7);color:rgb(${rgb});font:500 40px/1.2 ${SANS}">${t}</span>`;

const cards=[
 // 1 封面
 ()=>page(`
  <div style="position:absolute;left:96px;top:200px;font:400 46px/1.4 ${SANS};color:${SOFT}">睡前干货 · 先收藏</div>
  <div style="position:absolute;left:96px;top:300px;width:900px;font:600 128px/1.3 ${SERIF};color:${FOAM}">睡不着<br>听什么声音？</div>
  <div style="position:absolute;left:96px;top:660px;font:400 52px/1.5 ${SANS};color:${SOFT}">5 种情况，对照着选一种</div>
  <div style="position:absolute;left:96px;top:820px;width:900px">
   ${chip('① 脑子停不下来',RAIN)}${chip('② 周围有动静',BROWN)}<br>${chip('③ 太安静反而慌',PAGE)}${chip('④ 想听人说话',VOICE)}<br>${chip('⑤ 怕响一整夜',TIMER)}
  </div>
  ${foot('往后翻，每种配了一条示意波形')}`),
 // 2 通用的两条
 ()=>page(`
  <div style="position:absolute;left:96px;top:110px;font:500 38px/1.2 ${SANS};color:rgb(${TIMER})">先说两条通用的</div>
  <div style="position:absolute;left:96px;top:210px;width:888px;font:600 96px/1.32 ${SERIF};color:${FOAM}">越挑越精神，<br>问题常常不在声音</div>
  <div style="position:absolute;left:96px;top:560px;width:888px;font:600 52px/1.4 ${SANS};color:rgb(${TIMER})">1  音量，刚好听见就行</div>
  <div style="position:absolute;left:96px;top:640px;width:888px;font:400 42px/1.7 ${SANS};color:${SOFT}">比你觉得“够了”再小一点。<br>声音是垫在底下的，不是让你去听的。</div>
  <div style="position:absolute;left:96px;top:900px;width:888px;font:600 52px/1.4 ${SANS};color:rgb(${TIMER})">2  选定一种，别一直换</div>
  <div style="position:absolute;left:96px;top:980px;width:888px;font:400 42px/1.7 ${SANS};color:${SOFT}">每换一次都要拿起手机、重新判断。<br>先听满十分钟，再决定要不要换。</div>`,TIMER),
 ()=>card(1,RAIN,'rain','示意：密、匀、没有起伏','脑子停不下来','均匀的雨声','屋檐、车顶、帐篷上的雨。<br>一直是那个样子，没有旋律，<br>耳朵不用跟着它走。','避开带雷声的版本，<br>雷声一响，人反而会醒一下。'),
 ()=>card(2,BROWN,'brown','示意：低、厚、慢慢起伏','周围有动静','棕噪音','室友、车声、空调响。<br>棕噪音比白噪音低沉，<br>没有“嘶嘶”的刺耳感。','放在离枕头远一点的地方，<br>能盖住动静就行，不用贴着耳朵。'),
 ()=>card(3,PAGE,'page','示意：大部分安静，偶尔一点轻响','太安静反而慌','有人在轻轻做事','翻书、写字、刷子扫过纸面。<br>像房间里有人陪着，<br>又不用你搭理。','选节奏慢的，<br>声音之间留白多一点更好。'),
 ()=>card(4,VOICE,'voice','示意：一段一段，中间有停顿','想听人说话','慢慢讲的、听过的内容','评论区有人说睡前会听相声、剧情吐槽。<br>想听人声的话，挑语速慢、<br>情节平淡、或者已经知道结局的。','追剧情的内容容易越听越精神，<br>睡前换成听过很多遍的那种。'),
 // 7 定时 + 互动
 ()=>page(`
  <div style="position:absolute;left:96px;top:110px;font:500 38px/1.2 ${SANS};color:rgb(${TIMER})">情况 5 / 5</div>
  <div style="position:absolute;left:96px;top:196px;font:400 42px/1.4 ${SANS};color:${SOFT}">如果你</div>
  <div style="position:absolute;left:96px;top:262px;width:888px;font:600 92px/1.3 ${SERIF};color:${FOAM}">怕响一整夜</div>
  ${waveBox('timer',TIMER,440,'示意：到点前慢慢变小')}
  <div style="position:absolute;left:96px;top:720px;font:400 42px/1.4 ${SANS};color:${SOFT}">试试</div>
  <div style="position:absolute;left:96px;top:786px;width:888px;font:600 80px/1.3 ${SERIF};color:rgb(${TIMER})">定个时，先 30 分钟</div>
  <div style="position:absolute;left:96px;top:930px;width:888px;font:400 42px/1.7 ${SANS};color:${SOFT}">到点前慢慢变小，<br>比“啪”一下停掉更不容易被惊醒。<br>大多数播放器都有睡眠定时。</div>
  <div style="position:absolute;left:96px;top:1210px;padding:20px 42px;border-radius:999px;background:rgb(${TIMER});color:#06242a;font:700 44px/1.2 ${SANS}">你是第几种？评论区说编号</div>`,TIMER),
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
