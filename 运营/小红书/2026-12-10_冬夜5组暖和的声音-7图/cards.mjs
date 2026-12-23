// 7 cards: 冬夜睡不着？5组暖和的声音（W3 周四，声音清单 C）。node cards.mjs [card numbers...]
// 声音名都取自声音库素材（apps/client/public/content-test/catalog.json）：炉火余响、室内听风、列车车厢、棕噪音、机械钟滴答、粉噪音、铅笔素描、通风底声、树冠风声、枝火低鸣。
// 和 11-28（猫咪呼噜+炉火余响）、12-03（雨落篷布+枝火低鸣）的组合都不重复。音量条是建议的大小关系，不是实测值。图里不提 App。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,chip,foot,render,rnd,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('240 196 150','#1c2636','#0c111a');
// 窗外的小雪点
const SNOW=`<svg style="position:absolute;inset:0" width="1080" height="1440">${Array.from({length:70},(_,i)=>`<circle cx="${(rnd(i+5)*1080).toFixed(0)}" cy="${(rnd(i+505)*1400).toFixed(0)}" r="${(1.5+rnd(i+805)*3.5).toFixed(1)}" fill="rgb(236 242 250 / ${(0.08+rnd(i+1105)*0.30).toFixed(2)})"/>`).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:SNOW});
const PAD='150 176 214';
const bar=(name,role,pct,top,rgb)=>`
 <div style="position:absolute;left:96px;top:${top}px;width:888px;font:600 46px/1.3 ${SANS};color:${FOAM}">${name}<span style="margin-left:20px;font:400 32px/1.3 ${SANS};color:${MUTE}">${role}</span></div>
 <div style="position:absolute;left:96px;top:${top+80}px;width:888px;height:26px;border-radius:13px;background:rgb(255 255 255 / .07)"></div>
 <div style="position:absolute;left:96px;top:${top+80}px;width:${Math.round(888*pct)}px;height:26px;border-radius:13px;background:rgb(${rgb})"></div>`;
const combo=(k,scene,a,b,pa,pb,why,tip)=>P(`
 ${label(T,`第 ${k} 组 / 5`)}
 ${head(scene,200,84)}
 ${bar(a,'主声',pa,500,T.acc)}
 ${bar(b,'垫在下面',pb,660,PAD)}
 ${text('音量大致这个比例',800,32,MUTE)}
 ${text(why,880)}
 ${box(T,tip,1110,38)}`);
const cards=[
 ()=>P(`
  ${label(T,'声音清单 · 先收藏',200)}
  ${head('冬天的晚上，<br>试试这 5 组<br>暖和的声音',290,104)}
  <div style="position:absolute;left:96px;top:760px;width:900px">${chip(T,'① 屋外起风')}${chip(T,'② 雪原上的夜车')}<br>${chip(T,'③ 老钟慢慢走')}${chip(T,'④ 灯下画画')}<br>${chip(T,'⑤ 林子里的小屋')}</div>
  ${foot('往后翻，每组都写了音量怎么配')}`,{beam:[1080,1440,290,.10]}),
 ()=>combo(1,'屋外起风，<br>屋里生着炉子','炉火余响','室内听风',.6,.45,'风在窗外一阵一阵地过，<br>隔着墙，听起来很远。<br>炉火只剩一点余响，偶尔轻轻响一下。','风声当底，别开大，听得出“外面在刮风”就够。'),
 ()=>combo(2,'夜车，<br>穿过一片雪原','列车车厢','棕噪音',.65,.45,'车厢的低鸣一直在，很稳，<br>像车在雪地里不紧不慢地开。<br>棕噪音再往下垫一层，屋里的杂声就远了。','两种都偏低沉，整体音量再小一点。'),
 ()=>combo(3,'屋里只有<br>一只老钟在走','机械钟滴答','粉噪音',.45,.5,'滴答声很规律，<br>不用去听，它也一直在。<br>粉噪音铺在下面，让滴答不那么“扎耳”。','介意滴答声的人，这组直接跳过。'),
 ()=>combo(4,'有人在灯下，<br>慢慢画画','铅笔素描','通风底声',.55,.45,'铅笔在纸上沙沙地走，<br>停一会儿，又接着画。<br>通风底声像暖气在很低地响。','铅笔声小一点，比底声稍响就行。'),
 ()=>combo(5,'林子里的小屋，<br>外面树在晃','树冠风声','枝火低鸣',.6,.35,'风从树顶上过去，沙沙一片；<br>屋里的小火，偶尔“噼”一下。<br>像冬天在山里过夜。','火声别开大，噼啪声一多反而分心。'),
 ()=>P(`
  ${label(T,'最后三条')}
  ${head('冬天听声音，<br>记住这三条',200,88)}
  ${text(`${em(T,'1')}　被窝里听，音量比白天再小一点<br>${em(T,'2')}　风声、火声开小，别盖过主声<br>${em(T,'3')}　选定一组今晚就别换了`,500,42)}
  ${pill(T,'你最想听哪一组？评论区说编号',900,42)}
  ${foot('本文由 AI 辅助整理；声音组合是使用建议，不是治疗')}`,{beam:[0,0,110,.08]}),
];
await render(cards,R);
