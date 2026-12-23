// 6 cards: 睡前故事｜旧书里那封信是谁写的（W3 周五，故事揭晓 B；接 12-02「旧书里夹着一封信，开头3段」）。node cards.mjs [card numbers...]
// 引文和情节取自 content-work/lectures/scripts/I-文学/悬疑/story-mystery-bookshop-letter-01.txt 第 33–83 行（引号里的原文照录）。
// 12-02 那篇没发的话，这篇也先不发。配色沿用 12-02。不提 App。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,paper,render,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('232 190 150','#2a2420','#16110e');
const RAIN=`<svg style="position:absolute;inset:0;opacity:.18" width="1080" height="1440">${Array.from({length:46},(_,i)=>{const x=(i*97)%1080+((i*31)%40),y=(i*173)%1300,l=60+(i*37)%140;return `<line x1="${x}" y1="${y}" x2="${x-6}" y2="${y+l}" stroke="rgb(210 220 230)" stroke-width="2" stroke-linecap="round"/>`}).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:RAIN});
const cards=[
 ()=>P(`
  ${label(T,'AI 写的睡前故事 · 揭晓',200)}
  ${head('旧书里那封信，<br>是谁写的？',290,104)}
  ${text('上次讲了开头，问大家猜一猜。<br>答案来了，往后翻。',640,44)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[1080,1440,290,.10]}),
 ()=>P(`
  ${label(T,'先回顾一下')}
  ${head('信上只有几句话',200,88)}
  ${paper(T,400,300,'窗边的座位，已经替你留好了。<br>下雨也不用急，到了就坐一会儿。<br>书在手边，茶在老地方。',42)}
  ${text('没有署名，只有一片铅笔画的小叶子。<br>开书店的陈叔，也想不起是谁写的。',770)}`),
 ()=>P(`
  ${label(T,'线索')}
  ${head('两处小地方',200,88)}
  ${text(`${em(T,'一')}　扉页的旧章旁边，有个铅笔画的圆圈。<br>　　陈叔说，那是店里以前的借阅书，<br>　　画圆圈的，可以坐在窗边看。`,470,40)}
  ${text(`${em(T,'二')}　信纸背面，是一张没画完的叶子。<br>　　和书里那片叶子一样，<br>　　边上都有一个浅浅的缺口。`,830,40)}`),
 ()=>P(`
  ${label(T,'一张旧相片')}
  ${head('窗边，<br>有人在削铅笔',200,88)}
  ${text('相片上的书店，还没换现在的窗帘。<br>藤椅旁挤着几把小椅子，桌上铺着画纸。<br>穿浅色开衫的人低头削铅笔，<br>面前也摆着那本草木书。',500,40)}
  ${box(T,`“这是${em(T,'梁阿姨')}。那会儿，她常来画画。”`,960,40)}`),
 ()=>P(`
  ${label(T,'答案')}
  ${head('信是梁阿姨写的',200,88)}
  ${text('写给当时刚搬来的一位邻居。<br>邻居想来画画，又怕来晚了没座位，<br>梁阿姨就在画剩的纸背面留了言，<br>夹进借给她的书里。',470,40)}
  ${text(`“茶在老地方”，说的是${em(T,'后面那只柜台')}：<br>窗边的矮桌太小，茶壶只能放过去。`,850,40)}
  ${text('信上没写名字，因为书本来就要送到她手上。',1060,36,MUTE)}`),
 ()=>P(`
  ${label(T,'最后')}
  ${head('信早就送到了',200,100)}
  ${paper(T,400,330,'“她当然看到了。<br>还把信带来了，说往后坐哪儿都行，<br>靠窗最好。”',42)}
  ${text('你有没有在书里，<br>给谁留过一张纸条？',800)}
  ${pill(T,'评论区说说',1010)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
