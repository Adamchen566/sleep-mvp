// 7 cards: 睡前悬疑不吓人？我们给AI定了5条规矩（W3 周一，我们在做什么 A；W3 主线“让 AI 写不吓人的悬疑”）。node cards.mjs [card numbers...]
// 规矩取自 content-work/lectures/助眠内容设计.md 第二节、第四节 3–4、“首句 hook”一节，以及 选题白名单.md 的温和悬疑 / 温和怪谈。
// 例子只用题目和第一句，不剧透谜底。不提 App、下载、内测、链接。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,chip,foot,paper,render,rnd,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('168 206 226','#1a2a3a','#0b141e');
// 一盏灯照出的几圈淡光，和一些很淡的小点
const RINGS=`<svg style="position:absolute;inset:0" width="1080" height="1440">${[180,300,440,600].map((r,i)=>`<circle cx="900" cy="230" r="${r}" fill="none" stroke="rgb(168 206 226 / ${(0.10-i*0.02).toFixed(2)})" stroke-width="2"/>`).join('')}${Array.from({length:30},(_,i)=>`<circle cx="${(rnd(i+70)*1080).toFixed(0)}" cy="${(rnd(i+370)*1300).toFixed(0)}" r="${(1.2+rnd(i+670)*2.4).toFixed(1)}" fill="rgb(220 236 244 / ${(0.12+rnd(i+970)*0.35).toFixed(2)})"/>`).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:RINGS});
const rule=(k,t)=>label(T,`规矩 ${k} / 5`)+head(t,200,88);
const cards=[
 ()=>P(`
  ${label(T,'我们在做什么 · 第 3 周',200)}
  ${head('睡前听悬疑，<br>怎么才能<br>不吓人？',290,104)}
  ${text(`我们让 AI 写睡前悬疑，<br>先给它定了 ${em(T,'5 条规矩')}。`,760,44)}
  ${foot('故事由 AI 撰写；本文由 AI 辅助整理')}`,{beam:[1080,1440,290,.10]}),
 ()=>P(`
  ${label(T,'先说为什么')}
  ${head('悬疑，<br>适合睡前听吗？',200,88)}
  ${text('有人就喜欢睡前猜点什么。<br>可悬疑一不小心，就会越听越精神；<br>或者突然吓一跳，彻底醒了。',500)}
  ${box(T,'所以 AI 动笔之前，<br>我们先把“不能写什么”说清楚。',900,40)}`),
 ()=>P(`
  ${rule(1,'谜题要小')}
  ${text(`只能是${em(T,'失物、旧信、密码、一个误会')}。<br>没有凶杀，没有受害者。`,470)}
  ${text('我们的故事里，谜题是这样的：',720,36,MUTE)}
  <div style="position:absolute;left:96px;top:800px;width:900px">${chip(T,'一封没写收信人的信')}<br>${chip(T,'一只不见了的怀表')}<br>${chip(T,'日志里每天重复的记号')}</div>`),
 ()=>P(`
  ${rule(2,'前 2/3 就解开')}
  ${text('线索在中间讲，<br>答案在故事前三分之二说清楚。',470)}
  ${box(T,'很多人听到后面就睡着了，<br>不能让他们错过答案。',720,40)}
  ${label(T,'规矩 3 / 5',960)}
  ${text(`最后三分之一${em(T,'只剩安静')}：<br>不出新人名、新数字，<br>雨停了，大家喝茶，说晚安。`,1030,42)}`),
 ()=>P(`
  ${rule(4,'怪谈也不吓人')}
  ${text('可以有一点民俗气氛、淡淡的不安。<br>但没有惊吓桥段，<br>也没有突然的音效。',470)}
  ${box(T,`结尾一定要解释清楚：<br>是${em(T,'误会')}，是${em(T,'温情')}，<br>或者只是${em(T,'自然现象')}。`,830,40)}
  ${text('“怪谈”是有点奇怪，不是鬼故事。',1140,36,SOFT)}`),
 ()=>P(`
  ${rule(5,'第一句可以勾人，<br>但不吊着你')}
  ${text('比如这一句：',560,36,MUTE)}
  ${paper(T,640,330,'钢琴已经搬走了，<br>老宅里却仍在傍晚响起同一段曲子，<br>连中间那一下停顿都一样。',42)}
  ${text('不说“听到最后才知道”，<br>结尾也不预告下一集。',1030)}`),
 ()=>P(`
  ${label(T,'最后')}
  ${head('你睡前<br>敢听悬疑吗？',200,100)}
  ${text('评论区说说你睡前一般听什么。<br>这周三，讲上面那个钢琴故事的开头。',500)}
  ${pill(T,'敢 ／ 不敢 ／ 看情况',800,44)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构；本文由 AI 辅助整理')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
