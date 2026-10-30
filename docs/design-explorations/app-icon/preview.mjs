// Contact sheet: each icon in an iOS squircle, an Android circle, and at real launcher sizes on a light and a dark wallpaper.
//   node preview.mjs out.png a.svg b.svg ...
import {createRequire} from 'module';
import {readFileSync} from 'fs';
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const [outPath,...files]=process.argv.slice(2);
const uri=f=>'data:image/svg+xml;base64,'+readFileSync(f).toString('base64');
const img=(src,size,radius)=>`<img src="${src}" width="${size}" height="${size}" style="border-radius:${radius};display:block">`;
const rows=files.map(f=>{const s=uri(f);return `<div class="row">${img(s,300,'22.5%')}${img(s,300,'50%')}
 <div class="wall dark">${img(s,96,'22.5%')}${img(s,60,'22.5%')}${img(s,40,'22.5%')}${img(s,24,'22.5%')}</div>
 <div class="wall light">${img(s,96,'22.5%')}${img(s,60,'22.5%')}${img(s,40,'22.5%')}${img(s,24,'22.5%')}</div></div>`;}).join('');
const html=`<!doctype html><style>body{margin:0;background:#1c2226;padding:28px;width:1120px}.row{display:flex;gap:24px;align-items:center;margin-bottom:28px}.wall{display:flex;gap:16px;align-items:center;padding:0 18px;height:300px;width:220px;flex-wrap:wrap;align-content:center;border-radius:14px}.dark{background:linear-gradient(160deg,#27384a,#121820)}.light{background:linear-gradient(160deg,#e8eef2,#c6d3da)}</style>${rows}`;
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const p=await b.newPage({viewport:{width:1176,height:100},deviceScaleFactor:1});
await p.setContent(html);await p.waitForLoadState('networkidle');
await p.screenshot({path:outPath,fullPage:true});
await b.close();
