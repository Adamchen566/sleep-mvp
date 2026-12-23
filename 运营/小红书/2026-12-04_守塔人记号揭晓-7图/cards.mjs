// 7 cards: 守塔人的记号揭晓（W2 周五，故事揭晓 B）。接 11-27「守塔人每天画的记号是什么」。node cards.mjs [card numbers...]
// 引文取自 content-work/lectures/scripts/I-文学/悬疑/story-mystery-lighthouse-log-01.txt 第 133–219 行。不提 App、下载、内测、链接。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,foot,paper,render,SANS,FOAM,SOFT} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('242 198 122','#1d3446','#0c1b27');
const mark=(s=1,dots=3,ring=true)=>{const col=`rgb(${T.acc})`,r=11*s,gap=44*s,R0=22*s;const w=gap*2+r*2+40*s+R0*2+4;return `<svg width="${w}" height="${R0*2+8}" viewBox="0 0 ${w} ${R0*2+8}">${[0,1,2].map(i=>`<circle cx="${r+i*gap}" cy="${R0+4}" r="${r}" fill="${col}" opacity="${i<dots?1:.2}"/>`).join('')}<circle cx="${gap*2+r*2+40*s+R0}" cy="${R0+4}" r="${R0-3*s}" fill="none" stroke="${col}" stroke-width="${5*s}" opacity="${ring?1:.2}"/></svg>`};
const at=(top,inner,left=96)=>`<div style="position:absolute;left:${left}px;top:${top}px">${inner}</div>`;
const cards=[
 ()=>page(T,`
  ${label(T,'上周的谜 · 揭晓',200)}
  ${head('守塔人日志里的<br>那个记号，<br>答案来了',290,104)}
  ${at(780,mark(2.2))}
  ${text('11-27 那篇的 4 条线索，这里一条条对上。<br>没看过的，先翻回去猜一猜。',940,40)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{beam:[897,1015,250,.2],fog:1120}),
 ()=>page(T,`
  ${label(T,'雾散了')}
  ${head('第七级台阶下面，<br>有一只铁皮盒子',200,84)}
  ${text('石板比别的稍微松一点，踩上去会轻轻晃一下。<br>盒子用油布包着，一点都没受潮。<br>里面有三样东西：',480,40)}
  ${box(T,`一副小小的${em(T,'铜望远镜')}<br>一叠用细绳捆着的${em(T,'纸条')}<br>一封信，信封上写着：${em(T,'给下一位守塔人')}`,720,42)}`),
 ()=>page(T,`
  ${label(T,'三个点')}
  ${at(200,mark(2.6,3,false))}
  ${head('是陈伯的灯',360,96)}
  ${text('每天晚上九点，陈伯在窗台上点起马灯，<br>用那块小木板挡三下：<br>一明一暗，一明一暗，一明一暗。',560)}
  ${box(T,`意思是：${em(T,'“我这边平安。”')}`,900,46)}
  ${foot('镇上小孩看到的“暗三下”，就是这个')}`),
 ()=>page(T,`
  ${label(T,'一个圈')}
  ${at(200,mark(2.6,0,true))}
  ${head('是老周的灯',360,96)}
  ${text('对面青螺岛上的老周，是陈伯年轻时<br>在船上的老伙计。看见了，就在他那边点灯，<br>不挡，亮很长的一下。',560)}
  ${box(T,`意思是：${em(T,'“我也平安。”')}<br>有一回整晚都没回，第二天托阿海去看，<br>只是灯油用完了。`,900,40)}`),
 ()=>page(T,`
  ${label(T,'盒子里的纸条')}
  ${head('那些没写进<br>天气栏的小事',200,88)}
  ${paper(T,500,560,'今年的橘子酸，别嫌弃。<br>风大，别爬塔顶看海，你也不年轻了。<br>你送来的鱼干收到了。比去年的咸。<br>雾太大，看不见你的灯。<br>我知道你点了。',40)}
  ${foot('都是老周托阿海捎来的')}`),
 ()=>page(T,`
  ${label(T,'那天晚上')}
  ${head('林岚点上马灯，<br>挡了三下',200,88)}
  ${text('一，二，三。<br>青螺岛上黑黑的一片。一秒，两秒，三秒。<br>一点小小的光亮了起来，稳稳地、长长地亮着。',480)}
  ${paper(T,850,180,`${em(T,'•••○')}　周，平安。替陈伯问好。`,42)}`,{beam:[1080,0,200,.12]}),
 ()=>page(T,`
  ${label(T,'你猜中了吗')}
  ${head('三个点：我平安<br>一个圈：我也平安',200,84)}
  ${text('灯塔顶上的灯是给船看的，一点也不能动；<br>窗台上的小灯，是给老朋友看的。',480)}
  ${pill(T,'你有没有和谁约过这样的暗号？',760,42)}
  ${text('评论区说说。',880)}
  ${foot('故事由 AI 撰写、AI 合成语音朗读，原创虚构')}`,{fog:1120}),
];
await render(cards,R);
