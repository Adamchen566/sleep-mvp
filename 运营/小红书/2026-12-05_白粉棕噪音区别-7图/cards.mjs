// 7 cards: 白噪音、粉噪音、棕噪音有什么不一样（W2 周六，睡前干货 C；W1 顺延进来，替换原排的“睡前放空的3个小方法”）。node cards.mjs [card numbers...]
// 说法：白噪音每个频率能量相同（功率谱平）；粉噪音每高一个八度功率谱密度降 3 dB（每个八度能量相同）；棕（布朗）噪音每个八度降 6 dB，名字来自布朗运动。
// 波形是按这三种规律算出来的示意，不是录音。只讲区别和怎么选，不说疗效。不提 App。
import {dirname} from 'path';import {fileURLToPath} from 'url';
import {theme,page,label,head,text,em,box,pill,chip,foot,render,rnd,SANS,FOAM,SOFT,MUTE} from '../_shared/cards-lib.mjs';
const R=dirname(fileURLToPath(import.meta.url));
const T=theme('200 214 228','#1f2a38','#0d141c');
const WH='236 240 246',PK='240 170 190',BR='214 170 120';
// 三种噪音的确定性样本
const N=440;
const white=Array.from({length:N},(_,i)=>rnd(i)*2-1);
const pink=(()=>{const rows=new Array(7).fill(0);return Array.from({length:N},(_,i)=>{for(let k=0;k<7;k++)if(i%(1<<k)===0)rows[k]=rnd(1000+i*7+k)*2-1;return rows.reduce((a,b)=>a+b,0)/3.2})})();
const brown=(()=>{let v=0;return Array.from({length:N},(_,i)=>{v=v*0.985+(rnd(5000+i)*2-1)*0.16;return v*1.6})})();
const wave=(arr,rgb,top,h=200)=>{const W=888,M=h/2;const pts=arr.map((y,i)=>`${(i*W/(N-1)).toFixed(1)},${(M-Math.max(-1,Math.min(1,y))*M*0.9).toFixed(1)}`).join(' ');return `<div style="position:absolute;left:96px;top:${top}px;width:888px;height:${h}px;border-radius:24px;background:rgb(${rgb} / .07)"></div><svg style="position:absolute;left:96px;top:${top}px" width="888" height="${h}"><polyline points="${pts}" fill="none" stroke="rgb(${rgb})" stroke-width="3" stroke-linejoin="round"/></svg>`};
// 频谱示意：横轴低音→高音（按八度），纵轴每个频率的能量
const spec=(top,which=['w','p','b'])=>{const W=888,H=380,x0=40,x1=W-30,y0=40;const ln=(slope,rgb,lab,dy)=>{const ya=y0+60+dy,yb=ya+slope*7;return `<line x1="${x0}" y1="${ya}" x2="${x1}" y2="${yb}" stroke="rgb(${rgb})" stroke-width="7" stroke-linecap="round"/><text x="${x1-10}" y="${yb-18}" text-anchor="end" fill="rgb(${rgb})" font-family="Microsoft YaHei UI" font-size="34" font-weight="600">${lab}</text>`};
 return `<div style="position:absolute;left:96px;top:${top}px;width:${W}px;height:${H}px;border-radius:24px;background:rgb(255 255 255 / .04)"></div><svg style="position:absolute;left:96px;top:${top}px" width="${W}" height="${H}">
 ${which.includes('w')?ln(0,WH,'白',0):''}${which.includes('p')?ln(12,PK,'粉',10):''}${which.includes('b')?ln(24,BR,'棕',20):''}
 <text x="${x0}" y="${H-24}" fill="${MUTE}" font-family="Microsoft YaHei UI" font-size="30">低音</text><text x="${x1}" y="${H-24}" text-anchor="end" fill="${MUTE}" font-family="Microsoft YaHei UI" font-size="30">高音 →</text></svg>`};
const kind=(name,rgb,arr,rule,like,tip)=>page(T,`
 ${label(T,'三种分别是什么',110)}
 <div style="position:absolute;left:96px;top:190px;font:600 96px/1.3 'Noto Serif SC',serif;color:rgb(${rgb})">${name}</div>
 ${wave(arr,rgb,360)}
 ${text('示意波形',576,28,MUTE)}
 ${text(rule,650,42,FOAM)}
 ${text(like,770)}
 ${box({acc:rgb},tip,1110,38)}`);
const cards=[
 ()=>page(T,`
  ${label(T,'睡前干货 · 先收藏',200)}
  ${head('白噪音、粉噪音、<br>棕噪音，<br>有什么不一样？',290,100)}
  <div style="position:absolute;left:96px;top:760px;width:900px">${chip({acc:WH},'白：嘶——')}${chip({acc:PK},'粉：沙沙')}${chip({acc:BR},'棕：轰——')}</div>
  ${text('一张图看懂，再说怎么选。',900,44)}
  ${foot('往后翻')}`),
 ()=>page(T,`
  ${label(T,'先说一句')}
  ${head('颜色只是个比喻',200,88)}
  ${text('三种都是“沙沙”的底噪，区别只在一件事：<br>低音和高音，各占多少。',400)}
  ${spec(620)}
  ${text('越往右越高音。线越往下斜，<br>高音越少，听起来越低沉。',1030,36,SOFT)}`),
 ()=>kind('白噪音',WH,white,'每个频率的能量一样多',`高音的部分听起来特别多，<br>像电视没信号时的“嘶——”、空调出风口。`,'有人觉得刺耳，有人觉得最能盖住杂声。'),
 ()=>kind('粉噪音',PK,pink,'音调每高一倍，能量少一半',`高音收着一点，没那么刺。<br>像一直不停的中雨、风吹过树叶。`,'很多雨声、风声，听感就接近粉噪音。'),
 ()=>kind('棕噪音',BR,brown,'音调每高一倍，能量只剩四分之一',`低音最多，又厚又沉。<br>像远处的瀑布、飞机舱里的轰鸣。`,'“棕”来自布朗运动（Brown），不是颜色。'),
 ()=>page(T,`
  ${label(T,'怎么选')}
  ${head('按你想盖住什么来选',200,84)}
  ${text(`${em({acc:WH},'说话声、键盘声')}这类偏高的声音<br>→ 白噪音或粉噪音`,420,44,FOAM)}
  ${text(`${em({acc:BR},'车声、空调、楼上走路')}这类低沉的声音<br>→ 棕噪音`,650,44,FOAM)}
  ${text(`什么都不想盖，只是想有点声音<br>→ 挑你${em(T,'听着不烦')}的那一种`,880,44,FOAM)}
  ${foot('白噪音嫌刺耳，就往粉、棕换')}`),
 ()=>page(T,`
  ${label(T,'最后两条')}
  ${head('音量刚好听见，<br>别贴着耳朵',200,88)}
  ${text('放在离枕头远一点的地方。<br>比你觉得“够了”再小一点，<br>声音是垫在底下的，不是让你去听的。',500)}
  ${pill(T,'你习惯听哪一种？评论区说说',860,42)}
  ${foot('本文由 AI 辅助整理')}`),
];
await render(cards,R);
