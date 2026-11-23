// 9 cards, 1080x1440: AI 写的 8 个睡前故事，只看第一句，你想听哪个？node cards.mjs [card numbers...]
// 故事、第一句、音色、时长都来自 App 的 catalog.json 和 content-work/lectures（时长四舍五入到分钟）。图里不提 App、不放下载信息。
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",FOAM='#f1faf7',SOFT='rgba(226,240,238,.84)',MUTE='rgba(206,226,226,.58)';
const bg=rgb=>`radial-gradient(120% 70% at 50% 8%,color-mix(in srgb,rgb(${rgb}) 26%,#0a1e28) 0%,#081820 58%,#040c11 100%)`;
const page=(inner,rgb)=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:${bg(rgb)};color:${FOAM}">${inner}</body>`;
const GENRE={悬疑:'226 190 204',怪谈:'200 184 224',治愈:'222 205 160',科幻:'168 200 232'};
const S=[
 ['温和悬疑','旧书店里夹着的一封信','那封夹在旧书里的信，没有写收信人的名字，只写着：给坐在窗边的人。','御姐音',12],
 ['温和悬疑','灯塔守护人的航海日志','守塔人的旧日志里，几乎每天都画着三个点、一个圈，旁边却写着：周，咳嗽。','御姐音',28],
 ['温和悬疑','雪夜山庄里消失的怀表','怀表不见了，周先生却说，它大概只是找了个地方歇着。','御姐音',11],
 ['温和怪谈','山村客栈的第十三间房','客栈的第十三间房从不租给客人，可一到雨夜，里面就亮着灯，还传出翻书声。','青年音',26],
 ['温和怪谈','老宅里每晚准时响起的钢琴声','钢琴已经搬走了，老宅里却仍在傍晚响起同一段曲子，连中间那一下停顿都一样。','老奶奶音',18],
 ['治愈','雪天里的面包房','雪天里，一个来取面包的小女孩，给这家面包房送回了一只面包。','老奶奶音',19],
 ['宁静科幻','月球基地的第一个春天','月球上的第一个春天，是林小满伸出手，拨亮了一格灯光。','甜妹音',11],
 ['宁静科幻','星际货船上的夜班','星际货船的货单背面，贴着一张照片，照片里的空位，正等着货舱里的一副木架。','青年音',11],
];
const rgbOf=g=>GENRE[Object.keys(GENRE).find(k=>g.includes(k))];
const card=(i,[genre,title,line,voice,min])=>{const rgb=rgbOf(genre);return page(`
 <div style="position:absolute;left:96px;top:110px;font:700 150px/1 ${SANS};color:rgb(${rgb} / .9)">${i}</div>
 <div style="position:absolute;left:300px;top:128px;padding:12px 30px;border-radius:999px;border:2px solid rgb(${rgb} / .6);font:500 38px/1.2 ${SANS};color:rgb(${rgb})">${genre}</div>
 <div style="position:absolute;left:96px;top:360px;font:400 40px/1.4 ${SANS};color:${MUTE}">第一句</div>
 <div style="position:absolute;left:96px;top:430px;width:888px;font:500 76px/1.6 ${SERIF};color:${FOAM};text-wrap:pretty">“${line}”</div>
 <div style="position:absolute;left:96px;bottom:200px;width:888px;height:2px;background:rgb(${rgb} / .3)"></div>
 <div style="position:absolute;left:96px;bottom:110px;width:888px;font:400 40px/1.5 ${SANS};color:${SOFT}">《${title}》</div>
 <div style="position:absolute;left:96px;bottom:60px;width:888px;font:400 32px/1.5 ${SANS};color:${MUTE}">${voice} · 约 ${min} 分钟</div>`,rgb);};
const cards=[
 ()=>page(`
  <div style="position:absolute;left:96px;top:200px;font:400 50px/1.4 ${SANS};color:${SOFT}">我让 AI 写了 8 个睡前故事</div>
  <div style="position:absolute;left:96px;top:300px;font:600 124px/1.32 ${SERIF};color:${FOAM}">只看第一句<br>你想听哪个？</div>
  <div style="position:absolute;left:96px;top:690px;width:888px;font:400 42px/1.9 ${SANS};color:${SOFT}">
   悬疑 3 个 · 怪谈 2 个 · 治愈 1 个 · 科幻 2 个<br>都是慢慢讲、不吓人的那种
  </div>
  <div style="position:absolute;left:96px;top:930px;padding:20px 42px;border-radius:999px;background:rgb(226 190 204);color:#2a1620;font:700 46px/1.2 ${SANS}">评论区说编号 1–8</div>
  <div style="position:absolute;left:96px;bottom:80px;width:888px;font:400 30px/1.6 ${SANS};color:${MUTE}">故事由 AI 撰写，AI 合成语音朗读，原创虚构</div>`,'226 190 204'),
 ...S.map((s,i)=>()=>card(i+1,s)),
];
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1080,height:1440}});p.on('pageerror',e=>console.log('pageerror',e.message));
const want=process.argv.slice(2).map(Number),f=join(R,'_card.html');
for(let i=0;i<cards.length;i++){
 if(want.length&&!want.includes(i+1))continue;
 writeFileSync(f,cards[i]());await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForLoadState('load');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
 const over=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>d.scrollWidth>d.clientWidth+1||d.getBoundingClientRect().right>1081||d.getBoundingClientRect().bottom>1441).map(d=>d.textContent.trim().slice(0,20)));
 if(over.length)console.log('card',i+1,'overflow',over);
 // 第一句和底部标题不能相撞
 const clash=await p.evaluate(()=>{const d=[...document.querySelectorAll('div')];const q=d.find(x=>x.textContent.startsWith('“'));const t=d.find(x=>x.textContent.startsWith('《'));return q&&t&&q.getBoundingClientRect().bottom>t.getBoundingClientRect().top-90;});
 if(clash)console.log('card',i+1,'quote too long');
 await p.screenshot({path:join(R,String(i+1).padStart(2,'0')+'.jpg'),type:'jpeg',quality:94});
}
await b.close();
try{unlinkSync(f)}catch{}
