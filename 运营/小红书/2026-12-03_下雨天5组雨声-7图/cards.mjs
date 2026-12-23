// 7 cards: 下雨天睡不着？5组雨声搭配（W2 周四，声音清单 C）。node cards.mjs [card numbers...]
// 每组两种声音，名字都取自我们声音库里有的素材（apps/client/public/content-test/catalog.json），但图里不提 App。
// 音量条是建议的大小关系，不是实测数值。只讲怎么搭，不说疗效。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,chip,foot,render,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('150 196 236','#16304a','#0a1826');
const RAIN=`<svg style="position:absolute;inset:0;opacity:.16" width="1080" height="1440">${Array.from({length:60},(_,i)=>{const x=(i*89)%1080+((i*23)%50),y=(i*151)%1360,l=50+(i*41)%120;return `<line x1="${x}" y1="${y}" x2="${x-10}" y2="${y+l}" stroke="rgb(200 220 240)" stroke-width="2" stroke-linecap="round"/>`}).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:RAIN});
const bar=(name,role,pct,top,rgb)=>`
 <div style="position:absolute;left:96px;top:${top}px;width:888px;font:600 46px/1.3 ${SANS};color:${FOAM}">${name}<span style="margin-left:20px;font:400 32px/1.3 ${SANS};color:${MUTE}">${role}</span></div>
 <div style="position:absolute;left:96px;top:${top+80}px;width:888px;height:26px;border-radius:13px;background:rgb(255 255 255 / .07)"></div>
 <div style="position:absolute;left:96px;top:${top+80}px;width:${Math.round(888*pct)}px;height:26px;border-radius:13px;background:rgb(${rgb})"></div>`;
const PAD='206 170 132';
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
  ${head('下雨天睡不着？<br>试试这 5 组雨声',290,104)}
  ${text('每组两种声音，一大一小。',600,44)}
  <div style="position:absolute;left:96px;top:720px;width:900px">${chip(T,'① 帐篷外的雨')}${chip(T,'② 夜车窗上的雨')}<br>${chip(T,'③ 阳台的雨和书页')}${chip(T,'④ 大雨压住吵闹')}<br>${chip(T,'⑤ 雨刚停')}</div>
  ${foot('往后翻，每组都写了音量怎么配')}`),
 ()=>combo(1,'帐篷外在下雨，<br>里面生着火','雨落篷布','枝火低鸣',.75,.35,'雨点打在布上，声音闷一点、圆一点。<br>火声很小，偶尔“噼”一下，<br>像有人陪着。','火声别开大，噼啪声一多，反而会分心。'),
 ()=>combo(2,'夜车，<br>窗上全是雨','雨落车窗','列车车厢',.7,.45,'车厢的低鸣一直在，很稳；<br>雨落在玻璃上，细细碎碎。<br>适合习惯有点动静才睡得着的人。','车厢声当底，雨声在上面，别反过来。'),
 ()=>combo(3,'阳台下着雨，<br>有人在旁边翻书','露台夏雨','书页轻翻',.7,.3,'雨声铺满，翻书声隔一会儿才有一下。<br>太安静会慌的话，<br>这组像房间里有人。','翻书声要小，比雨声小一半左右。'),
 ()=>combo(4,'雨很大，<br>外面也很吵的时候','大雨落车顶','棕噪音',.65,.5,'大雨把高处的杂声盖住，<br>棕噪音把低沉的车声、空调声盖住。<br>两层叠起来，外面的动静就远了。','这组整体偏响，先从小音量开始往上调。'),
 ()=>combo(5,'雨刚停，<br>只剩一点滴答','雨后夜晚','夜间虫鸣',.6,.3,'嫌雨声太密的时候，<br>换成雨停之后：<br>偶尔的滴水声，远处几声虫鸣。','声音少，音量可以比前几组再小一点。'),
 ()=>P(`
  ${label(T,'最后三条')}
  ${head('怎么配都行，<br>记住这三条',200,88)}
  ${text(`${em(T,'1')}　避开带雷声的版本，雷一响人会醒一下<br>${em(T,'2')}　两种声音一大一小，别一样响<br>${em(T,'3')}　音量刚好听见就行，选定了别一直换`,500,42)}
  ${pill(T,'你最想听哪一组？评论区说编号',900,42)}
  ${foot('本文由 AI 辅助整理')}`,{beam:[0,0,110,.08]}),
];
await render(cards,R);
