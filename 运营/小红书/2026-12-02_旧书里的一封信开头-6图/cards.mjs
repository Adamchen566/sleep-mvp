// 6 cards: 睡前故事｜旧书里夹着一封信，开头3段（W2 周三，AI 故事 B）。node cards.mjs [card numbers...]
// 原计划“投票第一的故事”，11-23 那篇没有收到票，改讲第 1 个《旧书店里夹着的一封信》。
// 引文取自 content-work/lectures/scripts/I-文学/悬疑/story-mystery-bookshop-letter-01.txt 开头；时长取自 catalog.json（约 11.6 分钟）。不提 App。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,paper,render,SANS,FOAM,SOFT} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('232 190 150','#2a2420','#16110e');
// 雨痕：窗玻璃上的细线，固定位置
const RAIN=`<svg style="position:absolute;inset:0;opacity:.18" width="1080" height="1440">${Array.from({length:46},(_,i)=>{const x=(i*97)%1080+((i*31)%40),y=(i*173)%1300,l=60+(i*37)%140;return `<line x1="${x}" y1="${y}" x2="${x-6}" y2="${y+l}" stroke="rgb(210 220 230)" stroke-width="2" stroke-linecap="round"/>`}).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:RAIN});
const LIST=['旧书里的信，只写着“给坐在窗边的人”','守塔人的日志里，每天都画着三个点、一个圈','怀表不见了，主人却说它只是去歇着了','客栈的第十三间房，雨夜里亮着灯','钢琴搬走了，老宅里还在响同一段曲子','小女孩给面包房送回了一只面包','月球上的第一个春天','星际货船货单背面的一张照片'];
const cards=[
 ()=>P(`
  ${label(T,'AI 写的睡前故事 · 第 1 个',200)}
  ${head('旧书里夹着一封信，<br>只写着：<br>给坐在窗边的人',290,92)}
  ${text(`约 12 分钟　·　雨夜书店　·　${em(T,'不吓人')}`,800,40)}
  ${text('开头 3 段在后面，翻着看',900,42,FOAM)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`),
 ()=>P(`
  ${label(T,'上次问大家想听哪个')}
  ${head('没等到票，<br>那就从第 1 个讲',200,88)}
  <div style="position:absolute;left:96px;top:500px;width:888px;font:400 36px/1.95 ${SANS};color:${SOFT}">${LIST.map((t,i)=>`<div style="${i?'':`color:rgb(${T.acc});font-weight:600`}">${i+1}　${t}</div>`).join('')}</div>`),
 ()=>P(`
  ${label(T,'开头 · 第 1 段')}
  ${head('书店打烊以后',200,88)}
  ${paper(T,400,560,'陈叔的书店已经打烊。<br>雨水沿着窗玻璃往下滑，<br>藤椅旁的茶还温着。<br>小禾在灯下翻开一本草木书，<br>信封就夹在里面，<br>没有封口，也没有邮票。',44)}`),
 ()=>P(`
  ${label(T,'开头 · 第 2 段')}
  ${head('给坐在窗边的人',200,88)}
  ${paper(T,400,480,'小禾看了看窗边。<br>那里摆着陈叔常坐的藤椅，旁边是矮桌。<br>矮桌的木面上，留着一个浅浅的杯印。<br>“是给您的信吗？”她把信封递过去。',40)}
  ${text('陈叔看过信，却想不起是谁写的。',960)}`),
 ()=>P(`
  ${label(T,'开头 · 第 3 段')}
  ${head('纸上只有几句话',200,88)}
  ${paper(T,400,410,'窗边的座位，已经替你留好了。<br>下雨也不用急，到了就坐一会儿。<br>书在手边，茶在老地方。',42)}
  ${text('下面没有署名，只有一片用铅笔画的小叶子。<br>叶尖有点歪，旁边还留着擦过的浅痕。',880)}`),
 ()=>P(`
  ${label(T,'你猜')}
  ${head('这封信，<br>是谁写的？',200,104)}
  ${text('后面没有坏人，也没有吓人的地方。<br>只是一场雨、一家书店，<br>和一张被认出来的纸。',540)}
  ${pill(T,'评论区写下你的猜测',880)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
