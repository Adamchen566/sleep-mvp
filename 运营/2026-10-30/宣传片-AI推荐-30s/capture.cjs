const {chromium}=require('C:/Users/Administrator/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const path=require('path');
(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--no-proxy-server']});
 const p=await b.newPage({viewport:{width:390,height:844},deviceScaleFactor:2});
 // Keep this anonymous demo isolated from real accounts; exercise the shipped local fallback.
 await p.route('**/v1/**',r=>r.abort());
 await p.goto('http://127.0.0.1:5180');await p.waitForTimeout(1000);
 await p.addStyleTag({content:'.greeting{visibility:hidden} *,*::before,*::after{animation-play-state:paused!important}'});
 const shot=async(name)=>{await p.mouse.move(389,1);await p.waitForTimeout(2600);await p.screenshot({path:path.join(__dirname,'assets',name+'.png')});};
 await p.getByRole('button',{name:'雨声',exact:true}).click();
 await p.getByRole('button',{name:'棕色噪音',exact:true}).click();
 await shot('01-interests');
 await p.getByRole('button',{name:/选好了/}).click();await p.waitForTimeout(1600);
 if(await p.getByRole('dialog').count())await p.keyboard.press('Escape');
 await shot('02-home');
 await p.getByRole('button',{name:'停不下来',exact:true}).click();await p.waitForTimeout(1800);
 await shot('03-recommendation');
 console.log('Recommendation:',await p.locator('.now-card').innerText());
 await p.locator('.bubble').first().click();await p.waitForTimeout(500);
 await shot('04-adjust');
 await p.getByRole('button',{name:'完成',exact:true}).click();
 await p.locator('.timer-pill').click();await p.waitForTimeout(300);
 await shot('05-timer');
 console.log(await p.locator('body').innerText());
 await b.close();
})().catch(e=>{console.error(e);process.exitCode=1});
