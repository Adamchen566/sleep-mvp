// 6 cards: 睡前想听悬疑？挑这种不吓人的（W3 周六，睡前干货 C）。node cards.mjs [card numbers...]
// 依据 content-work/lectures/助眠内容设计.md 第二节（结尾不提问、不预告）、第四节 3–4（谜题只涉及失物、旧信、密码、误会；没有惊吓桥段和突然的音效）。
// 给听众挑内容用，不限于我们自己的故事；时长一条是建议，不是研究结论。不说疗效，不提 App。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,chip,foot,render,rnd,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('150 214 200','#1a2c2c','#0b1516');
// 右上角一盏小台灯的光，和很淡的小点
const LAMP=`<svg style="position:absolute;inset:0" width="1080" height="1440"><defs><radialGradient id="g" cx="50%" cy="0%" r="80%"><stop offset="0" stop-color="rgb(150 214 200)" stop-opacity=".14"/><stop offset="1" stop-color="rgb(150 214 200)" stop-opacity="0"/></radialGradient></defs><path d="M820 60 L1080 520 L560 520 Z" fill="url(#g)"/>${Array.from({length:28},(_,i)=>`<circle cx="${(rnd(i+33)*1080).toFixed(0)}" cy="${(rnd(i+333)*1300).toFixed(0)}" r="${(1.2+rnd(i+633)*2.4).toFixed(1)}" fill="rgb(220 244 236 / ${(0.12+rnd(i+933)*0.35).toFixed(2)})"/>`).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:LAMP});
const step=(k,t)=>label(T,`第 ${k} 看 / 4`)+head(t,200,88);
const cards=[
 ()=>P(`
  ${label(T,'睡前干货 · 先收藏',200)}
  ${head('睡前想听悬疑？<br>挑这种<br>不吓人的',290,104)}
  ${text(`听之前看 ${em(T,'4 个地方')}，<br>就知道它适不适合睡前。`,760,44)}
  ${foot('本文由 AI 辅助整理')}`,{beam:[1080,1440,290,.10]}),
 ()=>P(`
  ${step(1,'谜题是什么')}
  ${text('看简介里的谜题有多大。',470)}
  <div style="position:absolute;left:96px;top:580px;width:900px">${chip(T,'一封信')}${chip(T,'一只表')}${chip(T,'一个记号')}${chip(T,'一个误会')}</div>
  ${text(`这种${em(T,'可以')}。`,760)}
  ${text('凶案、失踪、追杀、复仇：<br>再好听，也留到白天吧。',860)}`),
 ()=>P(`
  ${step(2,'结尾有没有钩子')}
  ${text('结尾留悬念、预告下一集的，<br>听完更想知道“后来呢”。',470)}
  ${box(T,`挑${em(T,'一集讲完一件事')}的。<br>答案最好在前面就说清楚，<br>后面只剩收尾。`,760,40)}`),
 ()=>P(`
  ${step(3,'开头一两分钟的声音')}
  ${text('先听一下开头：',470)}
  <div style="position:absolute;left:96px;top:570px;width:900px">${chip(T,'尖叫')}${chip(T,'急促的配乐')}${chip(T,'突然的大响声')}</div>
  ${text('有一样就换。<br>睡前要的是平平稳稳地讲，<br>不是被吓一跳。',760)}`),
 ()=>P(`
  ${step(4,'时长和定时')}
  ${text(`睡前挑${em(T,'短一点')}的，一个小谜讲完就好；<br>长的留给周末下午。`,470)}
  ${box(T,'再定个时，先 30 分钟，<br>到点让声音慢慢变小。',760,40)}
  ${text('这是我们的建议，不是研究结论。',1000,36,MUTE)}`),
 ()=>P(`
  ${label(T,'最后')}
  ${head('你睡前听过<br>最不吓人的悬疑<br>是哪个？',200,96)}
  ${text('评论区推荐一个，<br>说说它为什么适合睡前。',640)}
  ${pill(T,'评论区等你推荐',880)}
  ${foot('本文由 AI 辅助整理')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
