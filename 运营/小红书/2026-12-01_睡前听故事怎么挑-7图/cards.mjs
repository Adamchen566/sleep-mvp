// 7 cards: 睡前听故事越听越精神？挑这5种（W2 周二，睡前干货 C）。node cards.mjs [card numbers...]
// 依据 content-work/lectures/助眠内容设计.md 第一、二节（“刚刚好区间”、结构规则、BBC 航海天气预报的经验）。只讲怎么选，不说疗效。不提 App。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,render,SANS,FOAM,SOFT} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('186 214 160','#1d3236','#0c1a1c');
const n=(k,t)=>label(T,`第 ${k} 种 / 5 · ${t}`);
const col=(t,body,hi)=>`<div style="flex:1;padding:26px 18px;border-radius:24px;background:${hi?`rgb(${T.acc} / .18)`:'rgb(255 255 255 / .04)'};border:2px solid ${hi?`rgb(${T.acc} / .7)`:'rgb(255 255 255 / .08)'}"><div style="font:600 44px/1.3 ${SANS};color:${hi?`rgb(${T.acc})`:FOAM}">${t}</div><div style="margin-top:18px;font:400 32px/1.6 ${SANS};color:${SOFT}">${body}</div></div>`;
const cards=[
 ()=>page(T,`
  ${label(T,'睡前干货 · 先收藏',200)}
  ${head('睡前听故事，<br>怎么越听<br>越精神了？',290,112)}
  ${text('问题常常出在选的内容上。<br>挑这 5 种，比较不容易“听上头”。',820,44)}
  ${foot('往后翻')}`,{beam:[1080,1440,290,.10]}),
 ()=>page(T,`
  ${label(T,'先看一个区间')}
  ${head('睡前的内容，<br>要“刚刚好”',200,88)}
  <div style="position:absolute;left:96px;top:520px;width:888px;display:flex;gap:16px">
   ${col('太无聊','注意力飘走，<br>又回到烦心事上')}
   ${col('刚刚好','愿意听，<br>不用费力跟上；<br>漏听几句<br>也无所谓',1)}
   ${col('太有趣','想知道后面<br>怎样，舍不得睡')}
  </div>
  ${text('下面 5 种，都是往中间那格靠。',1000)}`),
 ()=>page(T,`
  ${n(1,'漏听几句也没关系的')}
  ${head('人物少，<br>情节简单',200,96)}
  ${text('睡前不是考试，用不着记住谁是谁。<br>一迷糊漏了一段，接着听也能跟上，<br>这样的才适合。',500)}
  ${box(T,'不太适合：人物关系复杂、<br>要前后对照线索的推理故事。',900)}`),
 ()=>page(T,`
  ${n(2,'已经知道结局的')}
  ${head('听过很多遍的，<br>反而最好',200,90)}
  ${text('结局知道了，就不会惦记“后来呢”。<br>评论区有人说睡前会听相声，<br>老段子听熟了，包袱都知道，也是这个道理。',500)}
  ${box(T,'新故事留到白天听，<br>睡前放听过的那几个。',940)}`),
 ()=>page(T,`
  ${n(3,'每一集都讲完的')}
  ${head('不追更，<br>不留钩子',200,96)}
  ${text('连载的结尾常常停在“正要揭晓”的地方，<br>听完反而更想往下翻。',500)}
  ${box(T,`选一集讲完一件事的。<br>结尾${em(T,'不提问、不预告下一集')}的更好。`,800)}`),
 ()=>page(T,`
  ${n(4,'越往后越慢的')}
  ${head('后半段<br>只剩画面和声音',200,90)}
  ${text('好的睡前内容，后面不会再出现<br>新人名、新数字，<br>句子越来越短，停顿越来越长。',500)}
  ${box(T,'英国 BBC 的航海天气预报，<br>几十年来被很多人当成睡前背景音：<br>格式固定、和你无关、声音平稳。<br>（这是很多人的经验，不是实验结论）',820,36)}`),
 ()=>page(T,`
  ${n(5,'定好时的')}
  ${head('先定 30 分钟',200,100)}
  ${text('到点前慢慢变小，<br>比“啪”一下停掉更不容易被惊醒。<br>没睡着的话，再续一次就行。',440)}
  ${pill(T,'你睡前一般听什么？评论区说说',820,42)}
  ${foot('本文由 AI 辅助整理')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
