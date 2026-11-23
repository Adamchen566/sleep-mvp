// 公众号封面，按《OPC宣传片品牌风格说明》浅色版：米白底 #F6F4EF、墨黑字 #15171C、品牌蓝 #2457E6 做框；
// 黄色只出现在公司 logo（知集软件头像）里；展示字体得意黑，数字 Space Grotesk，正文思源黑体。
// 输出 2.35:1（1880x800）和 1:1（800x800）。node cover.mjs
import {createRequire} from 'module';
import {writeFileSync,unlinkSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const C={bg:'#F6F4EF',ink:'#15171C',blue:'#2457E6',gray:'#8A8F99'};
const css=`@font-face{font-family:Smiley;src:url(fonts/SmileySans-Oblique.ttf)}@font-face{font-family:Grotesk;src:url(fonts/SpaceGrotesk.ttf)}@font-face{font-family:NotoSC;src:url(fonts/NotoSansSC-VF.ttf);font-weight:100 900}
body{margin:0;position:relative;overflow:hidden;background:${C.bg};color:${C.ink};font-family:NotoSC}`;
const logo=(x,y,s)=>`<img src="logo.png" style="position:absolute;left:${x}px;top:${y}px;width:${s}px;height:${s}px;border-radius:${s*0.22}px;box-shadow:0 18px 40px rgba(21,23,28,.18)">`;
const tag=(x,y,size)=>`<div style="position:absolute;left:${x}px;top:${y}px;font:500 ${size}px/1 NotoSC;color:${C.blue};letter-spacing:.04em">开发日志 <span style="font-family:Grotesk;font-weight:600">01</span></div>`;
const pages={
 'cover-235.png':[1880,800,`<div style="position:absolute;left:0;top:0;width:18px;height:800px;background:${C.blue}"></div>
  ${tag(130,170,46)}
  <div style="position:absolute;left:126px;top:250px;font:400 112px/1.28 Smiley;color:${C.ink};white-space:nowrap">留学生晚上睡不着<br>我给自己做了一个 App</div>
  <div style="position:absolute;left:130px;top:630px;font:400 36px/1 NotoSC;color:${C.gray}">一个人做的小工具 · 小绍在留学</div>
  ${logo(1270,190,420)}`],
 'cover-1x1.png':[800,800,`<div style="position:absolute;left:0;top:0;width:800px;height:14px;background:${C.blue}"></div>
  ${tag(80,110,40)}
  <div style="position:absolute;left:76px;top:180px;font:400 92px/1.28 Smiley;color:${C.ink};white-space:nowrap">留学生<br>晚上睡不着</div>
  ${logo(430,430,290)}`],
};
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const f=join(R,'_cover.html');
for(const [name,[w,h,inner]] of Object.entries(pages)){
 const p=await b.newPage({viewport:{width:w,height:h}});
 writeFileSync(f,`<!doctype html><meta charset=utf-8><style>${css}</style><body style="width:${w}px;height:${h}px">${inner}</body>`);
 await p.goto('file:///'+f.split(String.fromCharCode(92)).join('/'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
 const over=await p.evaluate(()=>[...document.querySelectorAll('div')].filter(d=>d.getBoundingClientRect().right>innerWidth||d.getBoundingClientRect().bottom>innerHeight).map(d=>d.textContent.slice(0,12)));
 if(over.length)console.log(name,'overflow',over);
 await p.screenshot({path:join(R,name)});await p.close();
}
await b.close();try{unlinkSync(f)}catch{}
