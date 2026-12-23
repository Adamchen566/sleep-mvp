// 6 cards: 睡前故事，我们分了3档（W3 周日；原排“评论问答 A”，读不到评论时的替代篇，讲我们怎么给故事分档）。node cards.mjs [card numbers...]
// 三档定义取自 content-work/lectures/助眠内容设计.md 第六节和 选题白名单.md“刺激度”；每个故事的档位取自各自 *.review.md（①②③=2，④⑤=3，⑥⑦⑧=1）。
// 编号沿用 11-23「AI写的8个睡前故事，你想听哪个？」。不提 App、下载、内测、链接。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,render,rnd,SANS,SERIF,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('232 196 150','#262238','#100e1a');
const L={1:'168 210 200',2:'232 196 150',3:'206 180 230'};
const STAR=`<svg style="position:absolute;inset:0;opacity:.55" width="1080" height="1440">${Array.from({length:36},(_,i)=>`<circle cx="${(rnd(i+44)*1080).toFixed(0)}" cy="${(rnd(i+344)*1200).toFixed(0)}" r="${(1.2+rnd(i+644)*2.6).toFixed(1)}" fill="rgb(255 236 210 / ${(0.12+rnd(i+944)*0.4).toFixed(2)})"/>`).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:STAR});
const N='①②③④⑤⑥⑦⑧';
const list=(lv,items,top)=>`<div style="position:absolute;left:96px;top:${top}px;width:888px;padding:30px 36px;box-sizing:border-box;border-radius:28px;background:rgb(${L[lv]} / .09);border:2px solid rgb(${L[lv]} / .3)">${items.map(([n,t])=>`<div style="font:500 42px/1.9 ${SANS};color:${FOAM}"><span style="color:rgb(${L[lv]});font-weight:700;margin-right:18px">${N[n-1]}</span>${t}</div>`).join('')}</div>`;
const lv=(k,name,desc,items)=>P(`
  ${label(T,`第 ${k} 档`)}
  <div style="position:absolute;left:96px;top:200px;font:600 88px/1.36 ${SERIF};color:rgb(${L[k]})">${name}</div>
  ${text(desc,360)}
  ${list(k,items,700)}`);
const cards=[
 ()=>P(`
  ${label(T,'我们在做什么 · 第 3 周',200)}
  ${head('8 个睡前故事，<br>我们分了 3 档',290,100)}
  ${text(`按“听完会不会更精神”来分：<br>${em(T,'1 平静　2 有一点钩子　3 自己选了再听')}`,640,42)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[1080,1440,290,.10]}),
 ()=>lv(1,'平静','没有谜，也没有危机。<br>就是一件很小的事，慢慢讲完。<br>想安静睡，就听这一档。',[[6,'雪天里的面包房'],[7,'月球基地的第一个春天'],[8,'星际货船上的夜班']]),
 ()=>lv(2,'有一点钩子','有个小谜：一封信、一本日志、一只表。<br>前三分之二就解开，<br>后面只剩收尾。',[[1,'旧书店里夹着的一封信'],[2,'灯塔守护人的航海日志'],[3,'雪夜山庄里消失的怀表']]),
 ()=>lv(3,'自己选了再听','有点奇怪的气氛，淡淡的不安。<br>没有惊吓，结尾都会解释清楚。<br>我们不拿它推荐给想马上睡的人。',[[4,'山村客栈的第十三间房'],[5,'老宅里每晚准时响起的钢琴声']]),
 ()=>P(`
  ${label(T,'怎么用')}
  ${head('不是越低越好',200,88)}
  ${text(`今天很累：${em(T,'1 档')}<br>脑子停不下来，想有点东西抓住注意力：${em(T,'2 档')}<br>时间还早，就想听点特别的：${em(T,'3 档')}`,480,40)}
  ${box(T,'这是我们写故事时给自己定的分法，<br>不是说听了哪档就一定睡得着。',900,38)}`),
 ()=>P(`
  ${label(T,'最后')}
  ${head('你睡前<br>能接受到几档？',200,100)}
  ${text('评论区说个数字，<br>也可以说说你最怕故事里出现什么。',500)}
  ${pill(T,'1 ／ 2 ／ 3',800,48)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构；本文由 AI 辅助整理')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
