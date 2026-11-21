// 9 cards, 1080x1440, for the Xiaohongshu image note. node cards.mjs [card numbers...]
import {createRequire} from 'module';
import {writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const SERIF="'Noto Serif SC',serif",SANS="'Microsoft YaHei UI','Noto Sans SC',sans-serif",FOAM='#f1faf7',SOFT='rgba(226,240,238,.82)',MUTE='rgba(206,226,226,.6)',MINT='167 229 211';
const VOICES=[
 {name:'甜妹音',rgb:'167 229 211',who:'二十岁出头，明亮，说话带着笑意',genre:'宁静科幻',title:'月球基地的第一个春天',hook:'月球上的第一个春天，<br>是林小满伸出手，<br>拨亮了一格灯光。',next:'圆窗外是灰白色的大地，窗内有一片草莓，叶子底下刚刚藏起几颗花苞。'},
 {name:'御姐音',rgb:'226 190 204',who:'三十岁左右，像深夜电台在读听众来信',genre:'温和悬疑',title:'旧书店里夹着的一封信',hook:'那封夹在旧书里的信，<br>没有写收信人的名字，<br>只写着：<br>给坐在窗边的人。',next:'雨水沿着窗玻璃往下滑，藤椅旁的茶还温着。信封没有封口，也没有邮票。'},
 {name:'青年音',rgb:'168 200 232',who:'二十五岁左右，清澈温和',genre:'慢旅行',title:'穿过雪原的夜车',hook:'这趟穿过雪原的夜车，<br>给你留的是<br>一张铺好的床，<br>整夜都不用换乘。',next:'雪落在棚外，脚下是干燥的地垫。过道里的暖光一直铺到房间门前。'},
 {name:'老教授音',rgb:'200 184 224',who:'像慈祥的爷爷，在睡前讲一段往事',genre:'温和悬疑',title:'灯塔守护人的航海日志',hook:'守塔人的旧日志里，<br>几乎每天都画着<br>三个点、一个圈，<br>旁边却写着：<br>周，咳嗽。',next:'风向、海况都记得清楚，只有末尾这一行，既像记号，又像在惦记一个人。'},
 {name:'老奶奶音',rgb:'222 205 160',who:'慈祥的奶奶，慢悠悠讲很老的故事',genre:'温和悬疑',title:'雪夜山庄里消失的怀表',hook:'怀表不见了，<br>周先生却说，<br>它大概只是<br>找了个地方歇着。',next:'雪已经盖住山庄的栏杆。他正给窗边的花浇水，伸手摸向背心口袋，才发觉里面空了。'},
];
const orb=(rgb,s,css='')=>`<i style="display:block;flex:none;width:${s}px;height:${s}px;border-radius:50%;background:radial-gradient(circle at 34% 28%,#fff 0%,rgb(${rgb}) 46%,rgb(${rgb} / .62) 100%);box-shadow:0 0 ${s*.4}px rgb(${rgb} / .5);${css}"></i>`;
const bg=(rgb=MINT)=>`radial-gradient(120% 70% at 50% 8%,color-mix(in srgb,rgb(${rgb}) 24%,#0a1e28) 0%,#081820 58%,#040c11 100%)`;
const page=(inner,rgb)=>`<!doctype html><meta charset=utf-8><body style="margin:0;width:1080px;height:1440px;position:relative;overflow:hidden;background:${bg(rgb)};color:${FOAM}">${inner}</body>`;
const foot=(t,c=MUTE)=>`<div style="position:absolute;left:80px;right:80px;bottom:62px;font:400 28px/1.5 ${SANS};color:${c}">${t}</div>`;
const spots=[[160,80,110],[160,460,70],[160,800,110],[160,270,330],[160,650,330]];
const cards=[
 // 1 cover
 ()=>page(`${VOICES.map((v,i)=>{const [s,x,y]=spots[i];return `<div style="position:absolute;left:${x}px;top:${y}px;width:${s}px">${orb(v.rgb,s)}<div style="margin-top:16px;text-align:center;white-space:nowrap;display:flex;justify-content:center;font:500 32px/1 ${SANS};color:rgb(${v.rgb})">${v.name}</div></div>`;}).join('')}
  <div style="position:absolute;left:70px;right:40px;top:640px;font:500 104px/1.3 ${SERIF};white-space:nowrap">我让 AI<br>写睡前故事<br>还配了 5 种声音</div>
  <div style="position:absolute;left:74px;top:1100px;font:400 46px/1.4 ${SANS};color:${SOFT}">你想让谁，给你讲到睡着？</div>
  ${foot('AI 撰写 · 合成语音朗读 · 故事虚构 · 节目制作中')}`),
 // 2 the voices
 ()=>page(`<div style="position:absolute;left:80px;top:100px;font:500 76px/1.25 ${SERIF}">5 个 AI 声音<br>各有各的讲法</div>
  <div style="position:absolute;left:80px;right:70px;top:340px;display:flex;flex-direction:column;gap:30px">${VOICES.map(v=>`<div style="display:flex;align-items:center;gap:36px;height:154px;padding:0 36px;border-radius:30px;background:rgb(255 255 255 / .055);border:1.5px solid rgb(${v.rgb} / .3)">${orb(v.rgb,84)}<div><div style="font:500 44px/1.2 ${SERIF};color:rgb(${v.rgb})">${v.name}</div><div style="margin-top:12px;font:400 31px/1.3 ${SANS};color:${SOFT}">${v.who}</div></div></div>`).join('')}</div>
  ${foot('声音由 AI 合成，人物是虚构的，没有模仿真人。')}`),
 // 3-7 one story each
 ...VOICES.map((v,i)=>()=>page(`<div style="position:absolute;left:80px;top:90px;display:flex;align-items:center;gap:26px">${orb(v.rgb,92)}<div><div style="font:500 42px/1.2 ${SERIF};color:rgb(${v.rgb})">${v.name}</div><div style="margin-top:8px;font:400 29px/1.2 ${SANS};color:${MUTE}">${v.genre}</div></div></div>
  <div style="position:absolute;right:80px;top:112px;font:300 58px/1 ${SERIF};color:rgb(${v.rgb} / .55)">${i+1}/5</div>
  <div style="position:absolute;left:80px;right:80px;top:230px;bottom:210px;display:flex;flex-direction:column;justify-content:center"><div style="font:500 76px/1.5 ${SERIF};white-space:nowrap">${v.hook}</div><div style="margin-top:56px;padding-top:40px;border-top:2px solid rgb(${v.rgb} / .35);font:400 38px/1.75 ${SERIF};color:${SOFT}">${v.next}</div></div>
  <div style="position:absolute;left:80px;bottom:128px;font:500 38px/1.3 ${SERIF};color:rgb(${v.rgb})">《${v.title}》</div>
  ${foot('AI 撰写 · 合成语音朗读 · 故事虚构 · 制作中')}`,v.rgb)),
 // 8 AI recommendation, on real stills
 ()=>page(`<div style="position:absolute;left:80px;top:84px;font:500 72px/1.3 ${SERIF}">不知道听什么？<br>告诉它今晚的状态</div>
  <div style="position:absolute;left:84px;top:296px;font:400 38px/1.4 ${SANS};color:${SOFT}">让 AI 配一组声音，再说明为什么这样配</div>
  <img src="素材/app-moods.jpg" style="position:absolute;left:80px;top:400px;width:430px;height:764px;border-radius:40px;border:2px solid rgb(${MINT} / .35)">
  <img src="素材/app-home.jpg" style="position:absolute;right:80px;top:400px;width:430px;height:764px;border-radius:40px;border:2px solid rgb(${MINT} / .35)">
  <div style="position:absolute;left:510px;width:60px;top:750px;text-align:center;font:400 44px/1 ${SANS};color:rgb(${MINT})">→</div>
  <div style="position:absolute;left:80px;right:80px;top:1196px;padding:22px 30px;border-radius:24px;background:rgb(${MINT} / .12);border:1.5px solid rgb(${MINT} / .4);font:500 33px/1.45 ${SANS};color:rgb(${MINT})">AI 推荐调试中，图中组合由本地规则配出<br>App 内测画面，还没开放下载</div>`),
 // 9 ask
 ()=>page(`<div style="position:absolute;left:80px;top:150px;display:flex;gap:24px">${VOICES.map(v=>orb(v.rgb,92)).join('')}</div>
  <div style="position:absolute;left:80px;right:60px;top:340px;font:500 92px/1.4 ${SERIF}">你想听<br>AI 讲什么故事？</div>
  <div style="position:absolute;left:84px;top:680px;font:400 46px/1.7 ${SANS};color:${SOFT}">选一个声音，再说一个题材。<br>呼声最高的，我先做。</div>
  <div style="position:absolute;left:84px;top:960px;font:400 36px/1.7 ${SANS};color:${MUTE}">节目还在制作中，App 叫眠屿，内测中。<br>放松用的声音和故事，不是治疗。</div>
  ${foot('群屿软件 · 故事和声音均由 AI 生成')}`),
];
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1080,height:1440}});p.on('pageerror',e=>console.log('pageerror',e.message));
const want=process.argv.slice(2).map(Number),f=join(R,'_card.html');
for(let i=0;i<cards.length;i++){
 if(want.length&&!want.includes(i+1))continue;
 writeFileSync(f,cards[i]());await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForLoadState('load');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
 const over=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>d.scrollWidth>d.clientWidth+1||d.getBoundingClientRect().right>1081||d.getBoundingClientRect().bottom>1441).map(d=>d.textContent.slice(0,20)));
 if(over.length)console.log('card',i+1,'overflow',over);
 await p.screenshot({path:join(R,String(i+1).padStart(2,'0')+'.jpg'),type:'jpeg',quality:94});
}
await b.close();
