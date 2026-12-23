// 7 cards: 睡前故事｜8个故事按今晚的状态挑（W1 周日，替代原排的“8 个故事投票结果”：11-23 那篇 0 评论，没有票）。node cards.mjs [card numbers...]
// 编号沿用 11-23「AI写的8个睡前故事，你想听哪个？」；简介和时长取自 apps/client/public/content-test/catalog.json（durationMs 四舍五入到分钟）。
// 不剧透结局，不提 App、下载、内测、链接。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,render,rnd,SANS,SERIF,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('232 196 150','#2a2234','#120e18');
const G={悬疑:'226 190 204',怪谈:'200 184 224',治愈:'222 205 160',科幻:'168 200 232'};
const STAR=`<svg style="position:absolute;inset:0;opacity:.55" width="1080" height="1440">${Array.from({length:40},(_,i)=>`<circle cx="${(rnd(i+40)*1080).toFixed(0)}" cy="${(rnd(i+340)*1200).toFixed(0)}" r="${(1.2+rnd(i+640)*2.6).toFixed(1)}" fill="rgb(255 236 210 / ${(0.12+rnd(i+940)*0.4).toFixed(2)})"/>`).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:STAR});
// 一个故事：编号、名字、类型和时长、一句话
const item=(n,genre,title,min,line,top)=>{const c=G[genre];return `
 <div style="position:absolute;left:96px;top:${top}px;width:888px;padding:30px 36px;box-sizing:border-box;border-radius:28px;background:rgb(${c} / .09);border:2px solid rgb(${c} / .28)">
  <div style="display:flex;align-items:baseline;gap:22px"><span style="font:700 52px/1 ${SANS};color:rgb(${c})">${'①②③④⑤⑥⑦⑧'[n-1]}</span><span style="font:600 48px/1.3 ${SERIF};color:${FOAM}">${title}</span></div>
  <div style="margin-top:14px;font:500 30px/1.3 ${SANS};color:rgb(${c})">温和${genre} · 约 ${min} 分钟</div>
  <div style="margin-top:14px;font:400 36px/1.6 ${SANS};color:${SOFT}">${line}</div>
 </div>`};
const cards=[
 ()=>P(`
  ${label(T,'睡前故事 · 8 个',200)}
  ${head('8 个睡前故事，<br>按今晚的状态挑',290,100)}
  ${text('上周问大家想听哪个，没等到票😂<br>换个办法：你今晚是什么状态，<br>就听哪一个。',620,44)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[1080,1440,290,.10]}),
 ()=>P(`
  ${label(T,'状态一')}
  ${head('想早点睡，<br>挑短的',200,88)}
  ${item(3,'悬疑','雪夜山庄里消失的怀表',11,'怀表不见了，主人却说它只是去歇着了。',470)}
  ${item(7,'科幻','月球基地的第一个春天',11,'月球上的第一个春天，是拨亮一格灯光。',750)}
  ${item(8,'科幻','星际货船上的夜班',11,'货单背面贴着一张照片，照片里有个空位。',1030)}`),
 ()=>P(`
  ${label(T,'状态二')}
  ${head('想猜点什么，<br>又不想被吓到',200,88)}
  ${item(1,'悬疑','旧书店里夹着的一封信',12,'信里没写收信人，只写着“给坐在窗边的人”。',500)}
  ${item(2,'悬疑','灯塔守护人的航海日志',28,'日志里几乎每天都画着三个点、一个圈。',790)}
  ${text('悬疑也是慢慢讲的，没有吓人的地方，<br>谜底都很暖。',1080,36,SOFT)}`),
 ()=>P(`
  ${label(T,'状态三')}
  ${head('时间还早，<br>想听长一点、慢一点的',200,84)}
  ${item(4,'怪谈','山村客栈的第十三间房',26,'这间房从不租给客人，雨夜里却亮着灯。',500)}
  ${item(5,'怪谈','老宅里每晚准时响起的钢琴声',18,'钢琴搬走了，老宅里还在响同一段曲子。',790)}
  ${text('“怪谈”只是有点奇怪，不是鬼故事。',1080,36,SOFT)}`),
 ()=>P(`
  ${label(T,'状态四')}
  ${head('今天有点累，<br>想听暖一点的',200,88)}
  ${item(6,'治愈','雪天里的面包房',19,'一个来取面包的小女孩，<br>给面包房送回了一只面包。',500)}
  ${box(T,'没有谜要猜。<br>就是下雪天，一家小面包房里的事。',860,40)}`),
 ()=>P(`
  ${label(T,'8 个故事都守着的几条')}
  ${head('为什么说<br>这 8 个适合睡前',200,88)}
  ${text(`${em(T,'1')}　讲得慢，没有大喊大叫和吓人的声音<br>${em(T,'2')}　重要的事在前面讲完，后面只剩画面<br>${em(T,'3')}　结尾不留钩子，不用惦记“后来呢”`,500,42)}
  ${text('这是我们写故事时定的规矩，<br>不是说听了就一定睡得着。',900,36,MUTE)}`),
 ()=>P(`
  ${label(T,'最后')}
  ${head('你今晚<br>是哪种状态？',200,100)}
  ${text('评论区说编号，也可以只说状态。<br>下周三先讲 ① 旧书里那封信的开头。',500)}
  ${pill(T,'① 到 ⑧，你想先听哪个？',800,44)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构；本文由 AI 辅助整理')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
