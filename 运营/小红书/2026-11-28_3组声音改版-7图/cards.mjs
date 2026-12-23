// 7 cards: 脑子停不下来睡不着？试试这3组声音（W1 周六顺延，声音清单；10-31「3组声音」5 图的改版）。node cards.mjs [card numbers...]
// 声音名都取自声音库素材（apps/client/public/content-test/catalog.json），图里不提 App、下载、内测、链接。
// 旧版第 1 组“露台夏雨 + 书页轻翻”和 12-03 雨声那篇重复，这版换成“猫咪呼噜 + 炉火余响”。音量条是建议的大小关系，不是实测值。只讲怎么搭，不说疗效。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,chip,foot,render,rnd,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('196 182 236','#262240','#100e1e');
const PAD='150 170 210';
// 背景里一些很淡的小光点
const DOTS=`<svg style="position:absolute;inset:0;opacity:.5" width="1080" height="1440">${Array.from({length:46},(_,i)=>`<circle cx="${(rnd(i)*1080).toFixed(0)}" cy="${(rnd(i+300)*1300).toFixed(0)}" r="${(1.5+rnd(i+600)*3).toFixed(1)}" fill="rgb(220 214 255 / ${(0.15+rnd(i+900)*0.4).toFixed(2)})"/>`).join('')}</svg>`;
const P=(inner,o={})=>page(T,inner,{...o,extra:DOTS});
const bar=(name,role,pct,top,rgb)=>`
 <div style="position:absolute;left:96px;top:${top}px;width:888px;font:600 46px/1.3 ${SANS};color:${FOAM}">${name}<span style="margin-left:20px;font:400 32px/1.3 ${SANS};color:${MUTE}">${role}</span></div>
 <div style="position:absolute;left:96px;top:${top+80}px;width:888px;height:26px;border-radius:13px;background:rgb(255 255 255 / .07)"></div>
 <div style="position:absolute;left:96px;top:${top+80}px;width:${Math.round(888*pct)}px;height:26px;border-radius:13px;background:rgb(${rgb})"></div>`;
const combo=(k,scene,a,b,pa,pb,why,tip)=>P(`
 ${label(T,`第 ${k} 组 / 3`)}
 ${head(scene,200,88)}
 ${bar(a,'有点细节',pa,500,T.acc)}
 ${bar(b,'铺在下面',pb,660,PAD)}
 ${text('音量大致这个比例',800,32,MUTE)}
 ${text(why,880)}
 ${box(T,tip,1130,38)}`);
const cards=[
 ()=>P(`
  ${label(T,'声音清单 · 先收藏',200)}
  ${head('脑子停不下来的<br>晚上，<br>试试这 3 组声音',290,104)}
  <div style="position:absolute;left:96px;top:760px;width:900px">${chip(T,'① 海边放空')}${chip(T,'② 隔壁有人在刷木头')}<br>${chip(T,'③ 猫在旁边打呼噜')}</div>
  ${text('每组两层，一层铺底，一层有点细节。',960,40)}
  ${foot('往后翻，每组都写了音量怎么配')}`,{beam:[1080,1440,290,.10]}),
 ()=>P(`
  ${label(T,'先说为什么是两层')}
  ${head('给注意力<br>找个地方落脚',200,90)}
  ${text('脑子停不下来的时候，太安静，<br>想法会自己冒出来；<br>声音太复杂，又得费劲去听。',500)}
  ${box(T,`${em(T,'铺底')}：均匀、一直在，盖住屋里的杂声<br>${em(T,'细节')}：有一点变化，但不用去理解它`,860,40)}`),
 ()=>combo(1,'海边，<br>什么也不用想','近岸细浪','粉噪音',.7,.4,'浪一阵一阵地来，又一阵一阵地退。<br>想数就跟着数，数乱了也没关系。<br>粉噪音垫在下面，把屋里的动静抹平。','浪声别开太大，听得见“哗”就够了。'),
 ()=>combo(2,'隔壁有人<br>在慢慢刷木头','木面刷擦','棕噪音',.6,.45,'刷子一下一下擦过木头，细碎、不重复，<br>也没有什么意思需要听懂。<br>棕噪音很低，像远处一直在响的机器。','刷擦声小一点，比棕噪音稍响就行。'),
 ()=>combo(3,'猫在旁边<br>打呼噜','猫咪呼噜','炉火余响',.6,.35,'呼噜声很稳，一直是同一个节奏，<br>像身边有个活物陪着。<br>炉火只剩一点余响，偶尔轻轻响一下。','怕太安静的人可以先试这一组。'),
 ()=>P(`
  ${label(T,'用的时候记三条')}
  ${head('选定一组，<br>今晚就别换了',200,88)}
  ${text(`${em(T,'1')}　音量刚好听见，比你觉得“够了”再小一点<br>${em(T,'2')}　先定 30 分钟，到点慢慢变小<br>${em(T,'3')}　一直切换，脑子反而更忙`,500,42)}
  ${text('三组都不合适，就换回你平时听惯的那种。',960,38,SOFT)}`),
 ()=>P(`
  ${label(T,'最后')}
  ${head('你最想<br>先试哪一组？',200,100)}
  ${text('评论区说个编号。<br>也可以说说你睡前脑子里在转什么，<br>下周日挑几条回。',500)}
  ${pill(T,'① 海边　② 刷木头　③ 猫呼噜',820,42)}
  ${foot('本文由 AI 辅助整理；声音组合是使用建议，不是治疗')}`,{beam:[0,0,110,.10]}),
];
await render(cards,R);
