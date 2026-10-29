import sys,pathlib,json
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
OUT=ROOT/'.opc/stages/06/evidence';report={'date':'2026-10-28 Australia/Sydney','checks':[],'errors':[]}
def check(name,value):
    report['checks'].append({'name':name,'passed':bool(value)})
    if not value:raise AssertionError(name)
def diag(page):return page.evaluate('window.__sleepTest.diagnostics()')
def library(page):page.get_by_role('button',name='白噪音，点击或长按组合声音').click();page.get_by_role('dialog',name='声音库').wait_for()
def close(page):page.get_by_role('button',name='关闭',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
def drag_to(page,name,x,y):
    button=page.get_by_role('button',name=name,exact=True);button.scroll_into_view_if_needed();r=button.bounding_box();page.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);page.mouse.down();page.mouse.move(x,y,steps=14);page.mouse.up()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce');page.on('pageerror',lambda e:report['errors'].append(str(e)));page.goto('http://localhost:5176/?preview=1');page.wait_for_load_state('networkidle');page.mouse.click(370,130);page.wait_for_function('window.__sleepTest.diagnostics().status==="playing"',timeout=18000)
        page.get_by_role('button',name='白噪音，点击或长按组合声音').focus();page.keyboard.press('Enter');page.get_by_role('dialog',name='声音库').wait_for();check('Keyboard can open the icon library',page.get_by_role('dialog').count()==1)
        for name in ['露台夏雨','树枝火堆','装订书翻页']:
            matches=page.locator('.library-item[aria-pressed=true]');button=matches.first;id=button.get_attribute('data-sound');button.click();page.wait_for_function('(id)=>!window.__sleepTest.diagnostics().layers.some(l=>l.contentId===id)',arg=id)
        page.get_by_role('button',name='完成组合').click();page.get_by_role('dialog').wait_for(state='detached');page.wait_for_timeout(350);check('Removing all bubbles creates real silence',diag(page)['soundingTracks']==0 and page.locator('.bubble-position').count()==0)
        page.reload();page.wait_for_load_state('networkidle');check('A quiet empty scene stays empty after reload',page.locator('.bubble-position').count()==0 and diag(page)['soundingTracks']==0)
        entry=page.get_by_role('button',name='白噪音，点击或长按组合声音');r=entry.bounding_box();page.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);page.mouse.down();page.wait_for_timeout(550);check('480ms hold opens the library',page.get_by_role('dialog',name='声音库').count()==1);page.mouse.up()
        page.get_by_role('button',name='露台夏雨，加入声景',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().soundingTracks===1');page.get_by_role('dialog').wait_for(state='detached',timeout=6500);check('Pointer selection auto-closes after inactivity',page.get_by_role('dialog').count()==0)
        library(page);page.get_by_role('button',name='露台夏雨，移出声景',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().soundingTracks===0');drag_to(page,'岩边潮声，加入声景',35,150);page.get_by_role('dialog').wait_for(state='detached');page.wait_for_function('window.__sleepTest.diagnostics().layers.some(l=>l.contentId==="nature-ocean-02")');check('Dragging a real sound into the stage adds it and closes editing',page.locator('[data-id="nature-ocean-02"]').count()==1 and diag(page)['soundingTracks']==1)
        library(page);old=diag(page)['layers'];drag_to(page,'露台夏雨，加入声景',20,20);check('Invalid drops leave the actual composition unchanged',page.get_by_role('dialog').count()==1 and diag(page)['layers']==old);close(page)
        library(page);page.keyboard.press('Tab');page.wait_for_timeout(4300);check('Keyboard editing never triggers pointer inactivity close',page.get_by_role('dialog',name='声音库').count()==1);close(page)
        page.get_by_role('button',name='更多：偏好、账户与反馈').click();page.get_by_role('button',name='声音偏好',exact=True).click();forest=page.get_by_role('slider',name='林间鸟语推荐偏好',exact=True);before=diag(page)['layers'];forest.fill('100');page.wait_for_timeout(450);check('Preference editing alone never replaces the playing mix',diag(page)['layers']==before);close(page)
        library(page);page.get_by_role('button',name='按我的偏好组合').click();page.wait_for_function('window.__sleepTest.diagnostics().layers.some(l=>l.contentId.startsWith("nature-forest"))');check('Explicit preference composition includes the favored category',len(diag(page)['layers'])==3);close(page)
        blocked=browser.new_page(viewport={'width':390,'height':844});blocked.on('pageerror',lambda e:report['errors'].append(str(e)));blocked.add_init_script('indexedDB.open=()=>{throw new Error("blocked for storage test")};');blocked.goto('http://localhost:5176/?preview=1');blocked.wait_for_load_state('networkidle');blocked.mouse.click(370,130);blocked.wait_for_function('window.__sleepTest.diagnostics().status==="playing"',timeout=18000);check('Storage denial still allows real default playback',diag(blocked)['soundingTracks']==3)
        check('No runtime errors in edge scenarios',not report['errors']);browser.close();report['passed']=True
except Exception as e:report['passed']=False;report['error']=str(e);raise
finally:
    (OUT/'design-v12-edge-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'passed':report.get('passed'),'checks':len(report['checks']),'error':report.get('error'),'errors':report['errors']},ensure_ascii=False))
