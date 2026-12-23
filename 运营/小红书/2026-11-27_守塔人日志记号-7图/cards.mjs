// 7 cards, 1080x1440: 守塔人日志里的记号（知集软件，W1 AI 故事）。node cards.mjs [card numbers...]
// 故事是 App 里的《灯塔守护人的航海日志》（content-work/lectures/scripts/I-文学/悬疑/story-mystery-lighthouse-log-01.txt），
// 引文都取自稿子前半段。只给线索、不揭晓答案（答案下周揭晓）。不提 App、下载、内测、链接。
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",KAI="'KaiTi','STKaiti','Noto Serif SC',serif";
const FOAM='#f3f1ea',SOFT='rgba(232,236,236,.84)',MUTE='rgba(214,222,226,.58)';
const LAMP='242 198 122',SEA='140 186 214',FOG='196 208 214';
const bg=`radial-gradient(110% 60% at 78% 18%,#1d3446 0%,#0c1b27 52%,#050b11 100%)`;
// 灯塔的光束（固定角度），一层薄雾
const beam=(x,y,deg,a)=>`<div style="position:absolute;left:${x-900}px;top:${y-900}px;width:1800px;height:1800px;background:conic-gradient(from ${deg}deg at 50% 50%,rgb(${LAMP} / ${a}) 0deg,transparent 14deg,transparent 346deg,rgb(${LAMP} / ${a}) 360deg);-webkit-mask:radial-gradient(circle,#000 0%,#000 30%,transparent 62%)"></div>`;
// 固定的柔光点（不随机，重跑结果一样）
const DOTS=[[150,1230,180,.09],[930,260,140,.10],[860,1310,90,.10],[260,560,60,.06],[1000,860,70,.07],[540,120,40,.08],[700,1100,30,.10]];
const dots=rgb=>DOTS.map(([x,y,r,a])=>`<div style="position:absolute;left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;border-radius:50%;background:radial-gradient(circle,rgb(${rgb} / ${a}) 0%,transparent 70%)"></div>`).join('');
const GRAIN=`<svg style="position:absolute;inset:0;opacity:.08;mix-blend-mode:screen" width="1080" height="1440"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><rect width="1080" height="1440" filter="url(#g)"/></svg>`;
const fogBand=y=>`<div style="position:absolute;left:0;top:${y}px;width:1080px;height:260px;background:linear-gradient(180deg,transparent,rgb(${FOG} / .07) 50%,transparent)"></div>`;
const page=(inner,{b=null,fog=1180}={})=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:${bg};color:${FOAM}">${b?beam(...b):''}${dots(LAMP)}${fogBand(fog)}${GRAIN}${inner}</body>`;
const label=(t,top=110)=>`<div style="position:absolute;left:96px;top:${top}px;font:500 38px/1.2 ${SANS};color:rgb(${LAMP})">${t}</div>`;
const foot=t=>`<div style="position:absolute;left:96px;bottom:70px;width:888px;font:400 30px/1.6 ${SANS};color:${MUTE}">${t}</div>`;
// 记号：三个点、一个圈
const mark=(s=1)=>{const col=`rgb(${LAMP})`,r=11*s,gap=44*s,R0=22*s;const w=gap*2+r*2+40*s+R0*2+4;return `<svg width="${w}" height="${R0*2+8}" viewBox="0 0 ${w} ${R0*2+8}">${[0,1,2].map(i=>`<circle cx="${r+i*gap}" cy="${R0+4}" r="${r}" fill="${col}"/>`).join('')}<circle cx="${gap*2+r*2+40*s+R0}" cy="${R0+4}" r="${R0-3*s}" fill="none" stroke="${col}" stroke-width="${5*s}"/></svg>`};
// 日志纸：暗色纸面 + 横线
const paper=(top,h,inner,fs=44)=>`<div style="position:absolute;left:96px;top:${top}px;width:888px;height:${h}px;border-radius:20px;background:repeating-linear-gradient(180deg,transparent 0 74px,rgb(${FOG} / .10) 74px 76px),rgb(${LAMP} / .06);border:2px solid rgb(${LAMP} / .18);box-sizing:border-box"></div><div style="position:absolute;left:146px;top:${top+30}px;width:800px;font:400 ${fs}px/76px ${KAI};color:${FOAM}">${inner}</div>`;
// 灯塔剪影
const tower=(x,y,s=1)=>`<svg style="position:absolute;left:${x}px;top:${y}px" width="${140*s}" height="${420*s}" viewBox="0 0 140 420"><polygon points="44,90 96,90 112,420 28,420" fill="#0a1620" stroke="rgb(${LAMP} / .35)" stroke-width="2"/><rect x="40" y="56" width="60" height="36" fill="rgb(${LAMP} / .9)"/><polygon points="34,56 106,56 70,22" fill="#0a1620" stroke="rgb(${LAMP} / .35)" stroke-width="2"/><rect x="56" y="380" width="28" height="40" fill="rgb(${LAMP} / .25)"/></svg>`;
const M=`<span style="color:rgb(${LAMP})">•••○</span> `;

const cards=[
 // 1 封面
 ()=>page(`
  ${label('AI 写的睡前故事 · 悬疑，但不吓人',200)}
  <div style="position:absolute;left:96px;top:290px;width:860px;font:600 112px/1.32 ${SERIF};color:${FOAM}">守塔人的日志里<br>每天都画着<br>同一个记号</div>
  <div style="position:absolute;left:96px;top:800px">${mark(2.2)}</div>
  <div style="position:absolute;left:96px;top:960px;font:600 72px/1.3 ${SERIF};color:rgb(${LAMP})">你猜是什么？</div>
  ${tower(830,960,0.95)}
  ${foot('往后翻，4 条线索都在图里')}`,{b:[897,1015,250,.22],fog:1120}),
 // 2 故事开头
 ()=>page(`
  ${label('故事开头')}
  <div style="position:absolute;left:96px;top:200px;width:888px;font:600 84px/1.35 ${SERIF};color:${FOAM}">一座小岛，<br>一座灯塔，<br>一本旧日志</div>
  <div style="position:absolute;left:96px;top:560px;width:888px;font:400 42px/1.75 ${SANS};color:${SOFT}">林岚坐补给船来到鹭屿接班。<br>前任守塔人陈伯搬去了对岸的镇上，<br>留下一串钥匙和一本深绿封面的旧本子，<br>封面上写着：<span style="color:rgb(${LAMP})">航海日志</span>。</div>
  ${paper(900,330,'东北风，三级。海面平静。能见度好。<br>今天风停了。海像一面镜子。<br>煮了一锅鱼汤，太咸。')}
  ${foot('日志写得很平常，直到最后一行')}`),
 // 3 线索 1
 ()=>page(`
  ${label('线索 1 / 4 · 每一天的最后一行')}
  <div style="position:absolute;left:96px;top:200px;width:888px;font:600 80px/1.35 ${SERIF};color:${FOAM}">几乎每一天，<br>最后一行都画着</div>
  <div style="position:absolute;left:96px;top:420px">${mark(2.6)}</div>
  <div style="position:absolute;left:96px;top:580px;width:888px;font:400 42px/1.7 ${SANS};color:${SOFT}">三个点，一个圈。<br>有些日子，圈旁边还写着几个字：</div>
  ${paper(760,400,`${M}周，晚了。<br>${M}周，咳嗽。<br>${M}周，今日无，明日托阿海去看。<br>${M}周，好了。`,40)}
  ${foot('“周”是谁？')}`),
 // 4 线索 2
 ()=>page(`
  ${label('线索 2 / 4 · 窗台上的马灯')}
  <div style="position:absolute;left:96px;top:200px;width:888px;font:600 80px/1.35 ${SERIF};color:${FOAM}">屋里早就通了电，<br>窗台上却放着<br>一盏马灯</div>
  <svg style="position:absolute;left:720px;top:560px" width="260" height="360" viewBox="0 0 260 360"><defs><radialGradient id="l"><stop offset="0" stop-color="rgb(${LAMP})" stop-opacity=".55"/><stop offset="1" stop-color="rgb(${LAMP})" stop-opacity="0"/></radialGradient></defs><circle cx="100" cy="190" r="120" fill="url(#l)"/><path d="M70 60 Q100 20 130 60" fill="none" stroke="rgb(${LAMP} / .7)" stroke-width="6"/><rect x="62" y="70" width="76" height="22" rx="6" fill="rgb(${LAMP} / .5)"/><path d="M68 92 L60 250 L140 250 L132 92 Z" fill="rgb(${LAMP} / .18)" stroke="rgb(${LAMP} / .7)" stroke-width="5"/><ellipse cx="100" cy="180" rx="16" ry="30" fill="rgb(${LAMP})"/><rect x="52" y="250" width="96" height="30" rx="8" fill="rgb(${LAMP} / .5)"/><rect x="176" y="120" width="56" height="160" rx="10" transform="rotate(8 204 200)" fill="rgb(196 160 112 / .55)" stroke="rgb(${LAMP} / .5)" stroke-width="3"/></svg>
  <div style="position:absolute;left:96px;top:580px;width:600px;font:400 42px/1.75 ${SANS};color:${SOFT}">灯罩擦得很亮，<br>灯里的油是满的。<br>旁边靠着一块巴掌大的<br>小木板，一边被手<br>摸得很光滑。</div>
  <div style="position:absolute;left:96px;top:1040px;width:888px;padding:30px 40px;box-sizing:border-box;border-radius:28px;background:rgb(${SEA} / .12);font:400 40px/1.65 ${SANS};color:${FOAM}">这扇窗正对着海那边的<span style="color:rgb(${LAMP})">青螺岛</span>。<br>白天能看见一间矮房子，晚上只剩一片黑。</div>`,{fog:1240}),
 // 5 线索 3
 ()=>page(`
  ${label('线索 3 / 4 · 灯塔会眨眼睛')}
  <div style="position:absolute;left:96px;top:200px;width:888px;font:600 80px/1.35 ${SERIF};color:${FOAM}">镇上的小孩说，<br>灯塔会眨眼睛</div>
  <div style="position:absolute;left:96px;top:450px;width:888px;font:400 42px/1.75 ${SANS};color:${SOFT}">每天晚上九点左右，灯塔底下<br>有一点小小的光：</div>
  <div style="position:absolute;left:96px;top:620px;width:888px;font:600 64px/1.4 ${KAI};color:rgb(${LAMP})">一闪，一闪，一闪，<br>暗三下。</div>
  <div style="position:absolute;left:96px;top:840px;width:888px;font:400 42px/1.75 ${SANS};color:${SOFT}">不是顶上的主灯。主灯怎么闪是固定的，<br>船靠它认灯塔，一点都不能变。</div>
  <div style="position:absolute;left:96px;top:1080px;width:888px;padding:30px 40px;box-sizing:border-box;border-radius:28px;background:rgb(${SEA} / .12);font:400 40px/1.65 ${SANS};color:${FOAM}">还有：青螺岛上住着一个老爷子，<br>姓<span style="color:rgb(${LAMP})">周</span>，一个人。</div>`,{b:[960,1440,300,.12],fog:1250}),
 // 6 线索 4
 ()=>page(`
  ${label('线索 4 / 4 · 日志最后一页')}
  <div style="position:absolute;left:96px;top:200px;width:888px;font:600 80px/1.35 ${SERIF};color:${FOAM}">最后一页没有天气，<br>只有一行字</div>
  ${paper(480,250,'雾散的那天，<br>去看第七级台阶。替我问声好。')}
  <div style="position:absolute;left:96px;top:800px;width:888px;font:400 42px/1.75 ${SANS};color:${SOFT}">墨水比前面的都新。<br>偏偏从这一天起，海上起了雾，<br>一连好几天都没有散。</div>
  ${foot('林岚没有急着去找。陈伯写的是“雾散的那天”。')}`,{fog:1000}),
 // 7 你猜
 ()=>page(`
  ${label('该你猜了')}
  <div style="position:absolute;left:96px;top:220px">${mark(2.6)}</div>
  <div style="position:absolute;left:96px;top:380px;width:888px;font:600 84px/1.4 ${SERIF};color:${FOAM}">三个点是什么？<br>那个圈又是什么？</div>
  <div style="position:absolute;left:96px;top:660px;width:888px;font:400 42px/1.75 ${SANS};color:${SOFT}">把 4 条线索连起来：<br>“周”、马灯和小木板、九点的“暗三下”，<br>还有第七级台阶。</div>
  <div style="position:absolute;left:96px;top:960px;padding:22px 44px;border-radius:999px;background:rgb(${LAMP});color:#1a1206;font:700 46px/1.2 ${SANS}">评论区写下你的猜测</div>
  <div style="position:absolute;left:96px;top:1090px;width:888px;font:400 40px/1.6 ${SANS};color:${SOFT}">答案下周揭晓。</div>
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{b:[1080,0,200,.14],fog:1180}),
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
 const hits=await p.evaluate(()=>{const els=[...document.querySelectorAll('div')].filter(d=>d.textContent.trim()&&!d.style.borderRadius.includes('50%'));const r=els.map(e=>{const g=document.createRange();g.selectNodeContents(e);return [e.textContent.trim().slice(0,12),g.getBoundingClientRect()]});const o=[];for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i][1],c=r[j][1];if(a.left<c.right&&c.left<a.right&&a.top<c.bottom-4&&c.top<a.bottom-4)o.push(r[i][0]+' × '+r[j][0]);}return o;});
 if(hits.length)console.log('card',i+1,'overlap',hits);
 // 文字超出右边距或压到底边
 const edge=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>d.textContent.trim()).map(d=>{const g=document.createRange();g.selectNodeContents(d);const rr=g.getBoundingClientRect();return [d.textContent.trim().slice(0,12),Math.round(rr.right),Math.round(rr.bottom)]}).filter(([,r,bt])=>r>990||bt>1380));
 if(edge.length)console.log('card',i+1,'edge',edge);
 await p.screenshot({path:join(R,String(i+1).padStart(2,'0')+'.jpg'),type:'jpeg',quality:94});
}
await b.close();
try{unlinkSync(f)}catch{}
