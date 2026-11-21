// 1920x1080 Bilibili cover: the real app plus the title, readable at thumbnail size.
import {createRequire} from 'module';
import {writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const html=`<!doctype html><meta charset=utf-8><body style="margin:0;width:1920px;height:1080px;position:relative;overflow:hidden;background:radial-gradient(90% 110% at 74% 42%,#1a4556 0%,#0a1e28 56%,#040c11 100%)">
<img src="phone/app/0400.jpg" style="position:absolute;left:1370px;top:70px;width:480px;height:853px;border-radius:46px;border:3px solid rgb(167 229 211 / .4);box-shadow:0 30px 100px rgb(0 0 0 / .6)">
<div style="position:absolute;left:96px;top:120px;font:500 44px/1 'Microsoft YaHei UI',sans-serif;color:rgb(167 229 211)">一个人做 App · 开发记录 #1</div>
<div style="position:absolute;left:90px;top:220px;font:700 150px/1.28 'Noto Serif SC',serif;color:#f1faf7;white-space:nowrap">AI 写了 14 万字<br>我只点头了<span style="color:rgb(255 205 120)"> 1 </span>篇</div>
<div style="position:absolute;left:96px;top:690px;font:400 54px/1.5 'Microsoft YaHei UI',sans-serif;color:rgba(226,240,238,.85)">还把主播调成了大爷</div>
</body>`;
const f=join(R,'cover.html');writeFileSync(f,html);
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1920,height:1080}});
await p.goto('file:///'+f.replace(/\\/g,'/'));await p.waitForTimeout(400);
await p.screenshot({path:join(R,'封面.jpg'),type:'jpeg',quality:93});
await b.close();
