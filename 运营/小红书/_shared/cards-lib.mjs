// 小红书 3:4 图卡公用部分（1080x1440）。各篇的 cards.mjs 引用这里，再写自己的卡片。
// 画面不要太干净：渐变底 + 固定柔光点 + 薄雾带 + 细颗粒，可选一道光束。全部确定性，重跑结果一样。
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {join} from 'path';
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');

export const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",KAI="'KaiTi','STKaiti','Noto Serif SC',serif";
export const FOAM='#f3f1ea',SOFT='rgba(232,236,236,.84)',MUTE='rgba(214,222,226,.58)';
export const rnd=i=>{const x=Math.sin(i*12.9898+4.1)*43758.5453;return x-Math.floor(x)};

// 主题：acc 强调色（"r g b"），top/mid 底色
export const theme=(acc,top='#1d3446',mid='#0c1b27')=>({acc,top,mid});
const DOTS=[[150,1230,180,.09],[930,260,140,.10],[860,1310,90,.10],[260,560,60,.06],[1000,860,70,.07],[540,120,40,.08],[700,1100,30,.10]];
const GRAIN=`<svg style="position:absolute;inset:0;opacity:.08;mix-blend-mode:screen" width="1080" height="1440"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 0 0 0 1 0"/></filter><rect width="1080" height="1440" filter="url(#g)"/></svg>`;
export const beamAt=(T,x,y,deg,a)=>`<div style="position:absolute;left:${x-900}px;top:${y-900}px;width:1800px;height:1800px;background:conic-gradient(from ${deg}deg at 50% 50%,rgb(${T.acc} / ${a}) 0deg,transparent 14deg,transparent 346deg,rgb(${T.acc} / ${a}) 360deg);-webkit-mask:radial-gradient(circle,#000 0%,#000 30%,transparent 62%)"></div>`;
export const page=(T,inner,{beam=null,fog=1180,extra=''}={})=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:radial-gradient(110% 60% at 78% 18%,${T.top} 0%,${T.mid} 52%,#050b11 100%);color:${FOAM}">${beam?beamAt(T,...beam):''}${extra}${DOTS.map(([x,y,r,a])=>`<div style="position:absolute;left:${x-r}px;top:${y-r}px;width:${2*r}px;height:${2*r}px;border-radius:50%;background:radial-gradient(circle,rgb(${T.acc} / ${a}) 0%,transparent 70%)"></div>`).join('')}<div style="position:absolute;left:0;top:${fog}px;width:1080px;height:260px;background:linear-gradient(180deg,transparent,rgb(196 208 214 / .07) 50%,transparent)"></div>${GRAIN}${inner}</body>`;

const at=(top,w=888,left=96)=>`position:absolute;left:${left}px;top:${top}px;width:${w}px`;
export const label=(T,t,top=110)=>`<div style="${at(top)};font:500 38px/1.3 ${SANS};color:rgb(${T.acc})">${t}</div>`;
export const head=(t,top=200,size=84,col=FOAM)=>`<div style="${at(top)};font:600 ${size}px/1.36 ${SERIF};color:${col}">${t}</div>`;
export const text=(t,top,size=42,col=SOFT,w=888,left=96)=>`<div style="${at(top,w,left)};font:400 ${size}px/1.75 ${SANS};color:${col}">${t}</div>`;
export const em=(T,t)=>`<span style="color:rgb(${T.acc})">${t}</span>`;
export const box=(T,t,top,size=40)=>`<div style="${at(top)};padding:30px 40px;box-sizing:border-box;border-radius:28px;background:rgb(${T.acc} / .12);font:400 ${size}px/1.65 ${SANS};color:${FOAM}">${t}</div>`;
export const pill=(T,t,top,size=46)=>`<div style="position:absolute;left:96px;top:${top}px;padding:22px 44px;border-radius:999px;background:rgb(${T.acc});color:#14110a;font:700 ${size}px/1.2 ${SANS}">${t}</div>`;
export const chip=(T,t,size=40)=>`<span style="display:inline-block;margin:0 18px 22px 0;padding:14px 30px;border-radius:999px;border:2px solid rgb(${T.acc} / .7);color:rgb(${T.acc});font:500 ${size}px/1.2 ${SANS}">${t}</span>`;
export const foot=t=>`<div style="position:absolute;left:96px;bottom:70px;width:888px;font:400 30px/1.6 ${SANS};color:${MUTE}">${t}</div>`;
// 纸面引文（横线纸），fs 字号，行高固定 76px
export const paper=(T,top,h,inner,fs=44)=>`<div style="position:absolute;left:96px;top:${top}px;width:888px;height:${h}px;border-radius:20px;background:repeating-linear-gradient(180deg,transparent 0 74px,rgb(196 208 214 / .10) 74px 76px),rgb(${T.acc} / .06);border:2px solid rgb(${T.acc} / .18);box-sizing:border-box"></div><div style="position:absolute;left:146px;top:${top+30}px;width:800px;font:400 ${fs}px/76px ${KAI};color:${FOAM}">${inner}</div>`;

// 出图：检查溢出、文字块互压、贴边，然后存 01.jpg…
export async function render(cards,R){
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
 const p=await b.newPage({viewport:{width:1080,height:1440}});p.on('pageerror',e=>console.log('pageerror',e.message));
 const want=process.argv.slice(2).map(Number),f=join(R,'_card.html');
 for(let i=0;i<cards.length;i++){
  if(want.length&&!want.includes(i+1))continue;
  writeFileSync(f,cards[i]());await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForLoadState('load');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
  const rep=await p.evaluate(()=>{
   const els=[...document.querySelectorAll('div')].filter(d=>d.textContent.trim()&&!d.style.borderRadius.includes('50%'));
   const box=e=>{const g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect()};
   const own=els.filter(e=>![...e.querySelectorAll('div')].some(c=>c.textContent.trim()));
   const r=own.map(e=>[e.textContent.trim().slice(0,12),box(e)]);const o=[];
   for(let i=0;i<r.length;i++)for(let j=i+1;j<r.length;j++){const a=r[i][1],c=r[j][1];if(a.left<c.right&&c.left<a.right&&a.top<c.bottom-4&&c.top<a.bottom-4)o.push(r[i][0]+' × '+r[j][0]);}
   const edge=r.filter(([,q])=>q.right>990||q.bottom>1380||q.left<90).map(([t,q])=>t+' '+Math.round(q.right)+','+Math.round(q.bottom));
   return {o,edge};
  });
  if(rep.o.length)console.log('card',i+1,'overlap',rep.o);
  if(rep.edge.length)console.log('card',i+1,'edge',rep.edge);
  await p.screenshot({path:join(R,String(i+1).padStart(2,'0')+'.jpg'),type:'jpeg',quality:94});
 }
 await b.close();
 try{unlinkSync(f)}catch{}
}
