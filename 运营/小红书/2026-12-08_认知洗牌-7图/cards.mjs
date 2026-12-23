// 7 cards: 睡不着脑子停不下来？试试认知洗牌（W3 周二，睡前干货 C）。node cards.mjs [card numbers...]
// 方法和出处取自 content-work/lectures/助眠内容设计.md 第一节（Beaudoin 等，SLEEP 2016，154 名大学生；证据初步）和第四节 7“认知洗牌”。
// 示例描写是我们自己写的。只讲方法，不说疗效；不提 App、下载、内测、链接。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,chip,foot,render,rnd,SANS,SERIF,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('190 216 178','#1e2a24','#0d1410');
// 散落的几张“牌”：很淡的圆角方块，角度各不相同
const DECK=`<svg style="position:absolute;inset:0" width="1080" height="1440">${Array.from({length:12},(_,i)=>{const x=(rnd(i+11)*1000).toFixed(0),y=(rnd(i+211)*1300).toFixed(0),a=(rnd(i+411)*60-30).toFixed(0);return `<rect x="${x}" y="${y}" width="96" height="132" rx="12" transform="rotate(${a} ${x} ${y})" fill="rgb(190 216 178 / .035)" stroke="rgb(190 216 178 / .12)" stroke-width="2"/>`}).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:DECK});
const thing=(name,line,top)=>`
 <div style="position:absolute;left:96px;top:${top}px;width:888px;padding:28px 36px;box-sizing:border-box;border-radius:26px;background:rgb(${T.acc} / .08);border:2px solid rgb(${T.acc} / .25)">
  <div style="font:600 46px/1.3 ${SERIF};color:${FOAM}">${name}</div>
  <div style="margin-top:12px;font:400 36px/1.6 ${SANS};color:${SOFT}">${line}</div>
 </div>`;
const cards=[
 ()=>P(`
  ${label(T,'睡前干货 · 先收藏',200)}
  ${head('脑子停不下来？<br>试试<br>“认知洗牌”',290,104)}
  ${text('一个一个地想普通的东西，<br>想到哪算哪。',760,44)}
  ${foot('本文由 AI 辅助整理；这是睡前小方法，不是治疗')}`,{beam:[1080,1440,290,.10]}),
 ()=>P(`
  ${label(T,'它是什么')}
  ${head('每次只想<br>一个普通的东西',200,88)}
  ${text(`在脑子里把它描两三句，<br>过一会儿，${em(T,'换一个毫不相干的')}。<br>再描两三句，再换。`,500)}
  ${box(T,'不用连成故事，也不用想得好。<br>想不下去了，就直接换下一个。',860,40)}`),
 ()=>P(`
  ${label(T,'示范一下')}
  ${head('像这样',200,88)}
  ${thing('一只白瓷杯','杯口有一圈很细的釉，摸上去是凉的。',380)}
  ${thing('一片银杏叶','像一把小扇子，边上有一点卷。',640)}
  ${thing('一扇木门','门把手上的漆，磨掉了一小块。',900)}
  ${text('三样东西之间，没有任何关系。',1170,36,MUTE)}`),
 ()=>P(`
  ${label(T,'想不出来的时候')}
  ${head('给自己<br>定一个小规则',200,88)}
  ${text(`按一个偏旁找，比如${em(T,'“木”字旁')}：`,480)}
  <div style="position:absolute;left:96px;top:570px;width:900px">${chip(T,'椅子')}${chip(T,'梳子')}${chip(T,'桥')}${chip(T,'松树')}</div>
  ${text(`或者按一种颜色找，比如${em(T,'白色')}：`,760)}
  <div style="position:absolute;left:96px;top:850px;width:900px">${chip(T,'粉笔')}${chip(T,'云')}${chip(T,'米粒')}${chip(T,'白瓷杯')}</div>
  ${text('只用来找下一个，不用把它们串起来。',1060,36,MUTE)}`),
 ()=>P(`
  ${label(T,'要避开的')}
  ${head('带情绪的东西，<br>直接跳过',200,88)}
  <div style="position:absolute;left:96px;top:500px;width:900px">${chip(T,'医院')}${chip(T,'考试')}${chip(T,'前任')}${chip(T,'钱')}</div>
  ${text('想到这些，脑子又会开始转。<br>换成手边最普通的东西：<br>一只杯子、一块橡皮、一把勺子。',680)}`),
 ()=>P(`
  ${label(T,'这个方法哪来的')}
  ${head('有人研究过，<br>但证据还很初步',200,88)}
  ${text(`研究者 Beaudoin 等人提出，<br>2016 年在睡眠学术会议 SLEEP 上报告过：<br>${em(T,'154 名')}睡前想太多的大学生，<br>用它和另一种常用方法效果相当。`,500,40)}
  ${box(T,'目前只见于会议报告和二手报道。<br>把它当成睡前的小游戏就好。',920,38)}`),
 ()=>P(`
  ${label(T,'最后')}
  ${head('今晚<br>从哪个开始？',200,100)}
  ${text('评论区说一个你想到的普通东西，<br>越普通越好。',500)}
  ${pill(T,'我先来：一把木梳子',780,44)}
  ${foot('本文由 AI 辅助整理；这是睡前小方法，不是治疗')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
