"""A real 30-minute desktop audio-clock soak. It is explicitly not a phone lock-screen test."""
import sys,pathlib,json,time
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
OUT=ROOT/'.opc/stages/06/evidence';OUT.mkdir(parents=True,exist_ok=True)
report={'date':'2026-10-28 Australia/Sydney','scope':'30-minute headless Windows Chrome audio rendering; no phone, screen-lock or physical listening evidence','samples':[],'complete':False}
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        page=browser.new_page()
        page.goto('http://localhost:5176/?preview=1');page.wait_for_load_state('networkidle')
        page.mouse.click(370,130)
        page.wait_for_function("window.__sleepTest.diagnostics().status==='playing'")
        page.wait_for_function('window.__sleepTest.diagnostics().soundingTracks===3')
        started=time.monotonic()
        print('Started real 30-minute three-source desktop soak',flush=True)
        for index in range(62):
            value=page.evaluate('window.__sleepTest.diagnostics()');elapsed=time.monotonic()-started
            report['samples'].append({'wall_elapsed_seconds':elapsed,**value})
            (OUT/'desktop-30min-soak.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
            print(json.dumps({'elapsed':round(elapsed),'status':value['status'],'sources':value['soundingTracks'],'remaining':value['remainingMs']}),flush=True)
            if elapsed>=1800:
                report['complete']=True
                report['passed']=value['status']=='ended' and value['soundingTracks']==0 and value['masterGain']==0
                report['elapsed_seconds']=elapsed
                break
            page.wait_for_timeout(30000)
        browser.close()
finally:
    (OUT/'desktop-30min-soak.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
