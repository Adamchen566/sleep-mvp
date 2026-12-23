// 7 cards: 我们怎么挑 AI 写的睡前故事（W2 周一，我们在做什么 A）。node cards.mjs [card numbers...]
// 规矩来自 content-work/AGENTS.md 和 content-work/lectures/助眠内容设计.md；数字来自 B站开发记录第1期发布说明。不提 App、下载、内测、链接。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,paper,render,SANS,FOAM} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('170 206 238','#1c2c48','#0d1626');
const n=(k,t)=>label(T,`规矩 ${k} / 5 · ${t}`);
const cards=[
 ()=>page(T,`
  ${label(T,'我们在做什么 · 幕后',200)}
  ${head('AI 写了<br>差不多 14 万字，<br>我们只留下一篇',290,104)}
  ${text(`10 月底那一轮：${em(T,'43 篇、139,944 字')}，<br>真正听完、点头的只有 1 篇。`,780,44)}
  ${text('后来定了 5 条规矩，往后翻',1000,42,FOAM)}
  ${foot('知集软件 · 一个做睡前声音的小团队')}`,{beam:[1080,1440,290,.12]}),
 ()=>page(T,`
  ${n(1,'第一句就得让人想听下一句')}
  ${head('不用节目名、<br>不用自我介绍开场',200,80)}
  ${text('第一句放一个具体的、有点怪的小细节：',470)}
  ${paper(T,580,250,'守塔人的旧日志里，几乎每天都画着<br>三个点、一个圈，旁边却写着：周，咳嗽。',40)}
  ${text('这个钩子，后面必须有交代。<br>不能为了让人听下去，编一个不存在的谜。',900)}`),
 ()=>page(T,`
  ${n(2,'不吓人')}
  ${head('可以有谜，<br>不能有危险',200,88)}
  ${text('没有犯罪、没有受害者。<br>不用惊吓、威胁，<br>也不写“听到最后才知道”。',480)}
  ${box(T,`每个故事标一个刺激度：<br>${em(T,'1')} 平静　${em(T,'2')} 有一点钩子<br>${em(T,'3')} 只在你自己选的时候出现`,860,38)}
  ${foot('灯塔那个故事是 2：只有一个暗号和一封旧信')}`),
 ()=>page(T,`
  ${n(3,'重要的事放在前 2/3')}
  ${head('很多人会在<br>最后一段睡着',200,88)}
  ${text('所以谜底、冲突，都要在前面讲完。<br>不能让睡着的人错过关键的那一句。',480)}
  <div style="position:absolute;left:96px;top:760px;width:888px;height:90px;display:flex;border-radius:20px;overflow:hidden;font:600 36px/90px ${SANS};text-align:center;color:#0d1626">
   <div style="width:10%;background:rgb(${T.acc})"></div><div style="width:60%;background:rgb(${T.acc} / .75)">主体：讲完这件事</div><div style="width:30%;background:rgb(${T.acc} / .3);color:${FOAM}">渐弱</div></div>
  ${text('入场约 10%　主体约 60%　渐弱约 30%',880,34,'rgba(214,222,226,.7)')}`),
 ()=>page(T,`
  ${n(4,'最后三成，只剩画面')}
  ${head('不再出现<br>新的人名和数字',200,88)}
  ${text('只写光线、温度、声音，句子越来越短，<br>停顿是前面的 1.5 倍。',480)}
  ${paper(T,720,330,'今天的灯，已经点过了。<br>今天的平安，已经说过了。<br>晚安。',44)}
  ${text('结尾不提问，也不预告下一集。',1110)}`),
 ()=>page(T,`
  ${n(5,'开头就说清楚')}
  ${head('AI 写的、AI 读的、<br>人物是虚构的',200,84)}
  ${text('第一句之后马上说：<br>“本期内容由人工智能撰写，<br>并由合成语音朗读。这是原创虚构故事。”',480)}
  ${box(T,'不假装是真人讲的，<br>也不让人以为故事里的岛和人真的存在。',860)}`),
 ()=>page(T,`
  ${label(T,'按这 5 条改完')}
  ${head('现在先放出<br>8 个故事',200,96)}
  ${text('最短约 11 分钟，最长约 28 分钟。<br>还在改，也还在试听。',500)}
  ${pill(T,'你睡前听故事，最怕遇到哪种？',760,42)}
  ${text('评论区说说，我们下一篇照着改。',880)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
