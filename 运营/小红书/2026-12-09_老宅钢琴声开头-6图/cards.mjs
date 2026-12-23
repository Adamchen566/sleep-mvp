// 6 cards: 睡前故事｜钢琴搬走了，老宅还在响（W3 周三，AI 故事 B）。node cards.mjs [card numbers...]
// 引文取自 content-work/lectures/scripts/I-文学/怪谈/story-folklore-oldhouse-piano-01.txt 第 3、7、9、33、35、41、43 行（原文照录，只删了个别连接词以外不改字）。
// 时长取自 apps/client/public/content-test/catalog.json（1,053,200 ms，约 18 分钟）。停在“这架琴还在吗”，不剧透琴声来源。不提 App。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,paper,render,rnd,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('222 190 210','#2a2030','#120d16');
// 底部一排很淡的琴键，和几颗小光点
const KEYS=`<svg style="position:absolute;left:0;top:1330px;opacity:.10" width="1080" height="110">${Array.from({length:21},(_,i)=>`<rect x="${i*52}" y="0" width="50" height="110" fill="rgb(240 230 236)"/>`).join('')}${Array.from({length:21},(_,i)=>[1,2,4,5,6].includes(i%7)?`<rect x="${i*52-15}" y="0" width="30" height="66" fill="#120d16"/>`:'').join('')}</svg><svg style="position:absolute;inset:0;opacity:.5" width="1080" height="1300">${Array.from({length:26},(_,i)=>`<circle cx="${(rnd(i+90)*1080).toFixed(0)}" cy="${(rnd(i+390)*1250).toFixed(0)}" r="${(1.2+rnd(i+690)*2.4).toFixed(1)}" fill="rgb(255 230 240 / ${(0.12+rnd(i+990)*0.35).toFixed(2)})"/>`).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{fog:1080,...o,extra:KEYS});
const cards=[
 ()=>P(`
  ${label(T,'AI 写的睡前故事 · 第 5 个',200)}
  ${head('钢琴搬走了，<br>老宅里<br>还在响同一段曲子',290,96)}
  ${text(`约 18 分钟　·　温和怪谈　·　${em(T,'不吓人')}`,800,40)}
  ${text('开头 3 段在后面，翻着看',900,42,FOAM)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`),
 ()=>P(`
  ${label(T,'开场第一句')}
  ${paper(T,200,330,'钢琴已经搬走了，<br>老宅里却仍在傍晚响起同一段曲子，<br>连中间那一下停顿都一样。',42)}
  ${text(`这是 8 个故事里的 ${em(T,'⑤')}，归在“温和怪谈”。<br>“怪谈”只是有点奇怪：<br>没有鬼，没有吓人的声音，<br>最后有一个很日常的解释。`,620)}`),
 ()=>P(`
  ${label(T,'开头 · 第 1 段')}
  ${head('第一晚',200,88)}
  ${paper(T,400,560,'许清来老宅帮忙整理照片。<br>第一晚听见琴声，她以为房东在弹，<br>房东却说，<br>自己只认得几个琴键。<br>曲子隔着窗传过来，轻轻的。<br>有一处弹得不熟，停一下，才又接上。',40)}`),
 ()=>P(`
  ${label(T,'开头 · 第 2 段')}
  ${head('老宅琴声',200,88)}
  ${paper(T,400,480,'“不过，你听见的，<br>大概就是大家说的老宅琴声。”<br>以前来住的客人也听过。<br>有的人说从楼上传来，<br>有的人觉得在走廊后面。',40)}
  ${text('住客把它写在留言本里，<br>渐渐就成了老宅的一件小传闻。',960)}`),
 ()=>P(`
  ${label(T,'开头 · 第 3 段')}
  ${head('一张旧照片',200,88)}
  ${paper(T,400,480,'回廊还没装现在的灯。<br>靠墙放着一架旧钢琴，<br>琴上盖着深色布，<br>布角压着一个装花的小瓶子。<br>“这架琴还在吗？”许清问。',40)}`),
 ()=>P(`
  ${label(T,'你猜')}
  ${head('琴已经搬走了，<br>琴声是从哪来的？',200,92)}
  ${text('故事讲到三分之二，答案就说清楚了；<br>后面是喝茶、收照片、各自休息。',540)}
  ${pill(T,'评论区写下你的猜测',820)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
