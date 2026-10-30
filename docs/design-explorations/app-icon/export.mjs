// Renders final/*.svg to PNG in Chrome. iOS gets a flat 1024 with no alpha; Android gets adaptive layers and legacy mipmaps; web gets favicons.
import {createRequire} from 'module';
import {mkdirSync,readFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const R=dirname(fileURLToPath(import.meta.url)),F=join(R,'final'),P=join(F,'png');
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
const page=await b.newPage({viewport:{width:1024,height:1024},deviceScaleFactor:1});
const svg=n=>'data:image/svg+xml;base64,'+readFileSync(join(F,n+'.svg')).toString('base64');
// radius in % of the edge: 0 square, 22.37 launcher squircle approximation, 50 round
async function shot(name,size,dest,{radius=0,alpha=false}={}){
 mkdirSync(dirname(join(P,dest)),{recursive:true});
 await page.setViewportSize({width:size,height:size});
 await page.setContent(`<!doctype html><style>html,body{margin:0;background:${alpha?'transparent':'#03090d'}}img{display:block;width:${size}px;height:${size}px;border-radius:${radius}%}</style><img src="${svg(name)}">`);
 await page.waitForFunction(()=>document.images[0].complete);
 await page.screenshot({path:join(P,dest),omitBackground:alpha});
}
await shot('icon',1024,'ios/AppIcon-1024.png');
await shot('icon',512,'store/icon-512.png');
for(const [dpi,base] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]){
 await shot('icon',base,`android/mipmap-${dpi}/ic_launcher.png`,{radius:22.37,alpha:true});
 await shot('icon',base,`android/mipmap-${dpi}/ic_launcher_round.png`,{radius:50,alpha:true});
 const layer=Math.round(base*108/48);
 await shot('foreground',layer,`android/mipmap-${dpi}/ic_launcher_foreground.png`,{alpha:true});
 await shot('background',layer,`android/mipmap-${dpi}/ic_launcher_background.png`);
 await shot('monochrome',layer,`android/mipmap-${dpi}/ic_launcher_monochrome.png`,{alpha:true});
}
for(const size of [32,180,192,512])await shot('icon',size,`web/icon-${size}.png`,{radius:size===180?0:22.37,alpha:size!==180});
// Splash. Android 12+ shows splash_icon on a flat colour (240dp box, 160dp visible circle); older versions show a full-screen PNG in the app's own night gradient.
await shot('foreground',960,'android/drawable-nodpi/splash_icon.png',{alpha:true});
for(const [dir,w,h] of [['drawable',480,320],['drawable-land-mdpi',480,320],['drawable-land-hdpi',800,480],['drawable-land-xhdpi',1280,720],['drawable-land-xxhdpi',1600,960],['drawable-land-xxxhdpi',1920,1280],['drawable-port-mdpi',320,480],['drawable-port-hdpi',480,800],['drawable-port-xhdpi',720,1280],['drawable-port-xxhdpi',960,1600],['drawable-port-xxxhdpi',1280,1920]]){
 mkdirSync(join(P,'android',dir),{recursive:true});
 const size=Math.round(Math.min(w,h)*.62);
 await page.setViewportSize({width:w,height:h});
 await page.setContent(`<!doctype html><style>html,body{margin:0;height:100%}body{background:linear-gradient(180deg,#0a2330 0%,#061620 45%,#03080b 100%);display:grid;place-items:center}img{width:${size}px;height:${size}px;display:block}</style><img src="${svg('foreground')}">`);
 await page.waitForFunction(()=>document.images[0].complete);
 await page.screenshot({path:join(P,'android',dir,'splash.png')});
}
await b.close();
