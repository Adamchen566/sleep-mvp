// 11-30 那篇的另一个封面：用现在的数（81 篇、约 40 万字）代替 10 月底的“43 篇、约 14 万字”。只有第 1 张不同，2–7 张用上一级目录的。
// 出处：content-work/lectures/index.json（81 篇，汉字 401,309）；content-work/lectures/配音交接.md（11-04 版：81 篇、401,961 字，用户认可过的只有旧书店一篇）。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,foot,render,FOAM} from '../../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('170 206 238','#1c2c48','#0d1626');
const cards=[
 ()=>page(T,`
  ${label(T,'我们在做什么 · 幕后',200)}
  ${head('AI 写了<br>40 多万字，<br>我们只留下一篇',290,104)}
  ${text(`这两个月：${em(T,'81 篇')}睡前故事和讲堂，<br>${em(T,'约 40 万字')}，从头听完、点头的只有 1 篇。`,780,44)}
  ${text('后来定了 5 条规矩，往后翻',1000,42,FOAM)}
  ${foot('知集软件 · 一个做睡前声音的小团队')}`,{beam:[1080,1440,290,.12]}),
];
await render(cards,R);
