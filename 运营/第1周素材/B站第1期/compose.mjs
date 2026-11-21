// Renders the 1920x1080 picture. node compose.mjs [seconds...]: with seconds, only those stills go to stills/.
import {createRequire} from 'module';
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'fs';
import {dirname,join} from 'path';
import {fileURLToPath} from 'url';
const R=dirname(fileURLToPath(import.meta.url));
const {chromium}=createRequire('D:/sleep/video-tools/pw/')('playwright-core');
const T=JSON.parse(readFileSync(join(R,'timeline.json'),'utf8')),rings=JSON.parse(readFileSync(join(R,'rings.json'),'utf8'));
const counts=Object.fromEntries(['app','timer'].map(n=>[n,readdirSync(join(R,'phone',n)).length]));
const stills=process.argv.slice(2).map(Number),out=join(R,stills.length?'stills':'frames');mkdirSync(out,{recursive:true});
const html=join(R,'page.html');writeFileSync(html,'<!doctype html><meta charset=utf-8><body style="margin:0;background:#040c11"><script src="page.js"></script></body>');
const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server','--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1920,height:1080}}),cdp=await p.context().newCDPSession(p);
p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('file:///'+html.replace(/\\/g,'/'));await p.waitForFunction(()=>window.film);
await p.evaluate(([T,r,c])=>film.build(T,r,c),[T,rings,counts]);
const frames=Math.round(T.total*30),shoot=async(t,file)=>{await p.evaluate(async t=>{const w=film.render(t);if(w)await film.setPhone(w);},t);const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:93,clip:{x:0,y:0,width:1920,height:1080,scale:1}});writeFileSync(file,Buffer.from(data,'base64'));};
if(stills.length){for(const s of stills)await shoot(s,join(out,`s-${s.toFixed(1).padStart(5,'0')}.jpg`));}
else for(let f=+(process.env.FROM||0);f<+(process.env.TO||frames);f++){await shoot(f/30,join(out,String(f+1).padStart(5,'0')+'.jpg'));if(f%300===0)console.log(`${f}/${frames}`);}
await b.close();
