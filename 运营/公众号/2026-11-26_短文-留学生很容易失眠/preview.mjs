// 手机尺寸预览图（模拟公众号正文排版），node preview.mjs → preview.png
import {createRequire} from 'module';import {writeFileSync,unlinkSync} from 'fs';import {dirname,join} from 'path';import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const P=s=>`<p style="margin:0 0 20px;font-size:16px;line-height:1.85;color:#15171C;letter-spacing:.5px">${s}</p>`;
const H=s=>`<p style="margin:32px 0 14px;padding-left:10px;border-left:4px solid #2457E6;font-size:17px;font-weight:bold;line-height:1.5;color:#15171C">${s}</p>`;
const body=[P('今天在改眠屿的故事页面，弄了一下午。'),P('在墨尔本，太无聊了。'),H('这几天的阅读'),P('这几天公众号的阅读，九成多是有人在微信里搜“留学生”“睡不着”这类词搜进来的。'),P('说明留学生很容易失眠。这个软件确实有必要开发。'),`<p style="margin:36px 0 0;text-align:center;font-size:13px;color:#8A8F99">一个人做的小工具 · 小绍在留学</p>`].join('');
const html=`<!doctype html><meta charset=utf-8><style>@font-face{font-family:NotoSC;src:url(fonts/NotoSansSC-VF.ttf);font-weight:100 900}body{margin:0;background:#fff;font-family:NotoSC;width:390px}</style>
<img src="cover-235.png" style="width:390px;display:block"><div style="padding:20px 16px 40px"><h1 style="font-size:22px;line-height:1.4;margin:0 0 8px;color:#15171C">留学生很容易失眠</h1><div style="font-size:14px;color:#576B95;margin-bottom:28px">小绍在留学</div>${body}</div>`;
const f=join(R,'_p.html');writeFileSync(f,html);
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:390,height:800},deviceScaleFactor:2});await p.goto('file:///'+f.split(String.fromCharCode(92)).join('/'));await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:join(R,'preview.png'),fullPage:true});await b.close();unlinkSync(f);
