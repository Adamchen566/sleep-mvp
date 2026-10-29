"""Isolated real UI/audio with explicit mocked provider responses; never a live AI claim."""
import sys,pathlib,json,subprocess,time,urllib.request
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
OUT=ROOT/'.opc/stages/06/evidence';report={'date':'2026-10-29 Australia/Sydney','provider':'mocked; isolated API explicitly disabled','checks':[],'errors':[]}
def check(name,value):
    report['checks'].append({'name':name,'passed':bool(value)})
    if not value:raise AssertionError(name)
def diag(page):return page.evaluate('window.__sleepTest.diagnostics()')
def close(page):page.get_by_role('button',name='关闭',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
def library(page):page.get_by_role('button',name='白噪音，点击或长按组合声音').click();page.get_by_role('dialog',name='声音库').wait_for()
def detail(page):
    r=page.locator('[data-id="nature-rain-01"] .bubble').bounding_box();page.mouse.click(r['x']+r['width']/2,r['y']+r['height']/2);page.get_by_role('dialog').wait_for()
log=open(ROOT/'.tools/recommendation-browser-api.log','w')
server=subprocess.Popen([r'C:\Program Files\nodejs\node.exe','tests/browser/backend-server.mjs'],cwd=ROOT,stdin=subprocess.PIPE,stdout=log,stderr=subprocess.STDOUT,text=True)
try:
    for _ in range(80):
        try:
            with urllib.request.urlopen('http://localhost:5177/v1/health',timeout=1) as response:
                health=json.load(response)
                if health['ok']:break
        except Exception:time.sleep(.25)
    else:raise RuntimeError('Isolated server did not start')
    check('Browser test server cannot call the real provider',not health['recommendation']['configured'])
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        def start():
            context=browser.new_context(viewport={'width':390,'height':844},reduced_motion='reduce');page=context.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
            page.goto('http://localhost:5177/?preview=1');page.wait_for_load_state('networkidle');page.mouse.click(370,130);page.wait_for_function('window.__sleepTest.diagnostics().status==="playing"',timeout=18000)
            return context,page
        def hold(page):
            pending=[];page.route('**/v1/recommendations',lambda route:pending.append(route));library(page);page.get_by_role('button',name='按我的偏好组合',exact=True).click();page.wait_for_timeout(120);check('Exactly one recommendation request is in flight',len(pending)==1);return pending
        def finish(pending):
            current={x['contentId']:x['gain'] for x in pending[0].request.post_data_json['current']}
            result={'source':'deepseek','reason':'matched','cached':False,'model':'mock-provider','candidateVersion':'fixture','layers':[{'contentId':id,'gain':current.get(id,.45),'loop':True} for id in ['nature-rain-01','noise-brown-01','asmr-pages-01']]}
            pending[0].fulfill(status=200,content_type='application/json',body=json.dumps(result));return result
        ctx,page=start();before=diag(page)['layers'];pending=hold(page)
        check('Pending action is disabled and labelled busy',page.get_by_role('button',name='按我的偏好组合',exact=True).is_disabled() and page.get_by_role('button',name='按我的偏好组合',exact=True).get_attribute('aria-busy')=='true')
        check('Waiting preserves existing audio',diag(page)['layers']==before and diag(page)['soundingTracks']==3)
        result=finish(pending);page.wait_for_function('window.__sleepTest.diagnostics().layers.some(l=>l.contentId==="noise-brown-01")');page.wait_for_function('window.__sleepTest.diagnostics().soundingTracks===3')
        check('Validated recommendation plays three actual sources',diag(page)['layers']==result['layers']);check('Provider success is labelled honestly',page.get_by_text('已用DeepSeek按偏好组合',exact=True).count()==1);ctx.close()
        for edit in ['volume','preference','mix','timer']:
            ctx,page=start();pending=hold(page);close(page)
            if edit in ['volume','preference']:
                detail(page);page.get_by_role('slider',name='露台夏雨'+('音量' if edit=='volume' else '推荐偏好'),exact=True).fill('13');close(page)
            elif edit=='mix':
                library(page);page.get_by_role('button',name='露台夏雨，移出声景',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().layers.length===2');close(page)
            else:
                page.get_by_role('button',name='更多：偏好、账户与反馈').click();page.get_by_role('button',name='睡眠定时',exact=True).click();page.get_by_role('button',name='60分钟',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
            before=diag(page);finish(pending);page.get_by_text('已保留刚刚的调整',exact=True).wait_for();after=diag(page)
            check('Slow AI result preserves manual '+edit+' change',after['layers']==before['layers'] and after['durationMs']==before['durationMs']);ctx.close()
        for failure in ['network','invalid-id']:
            ctx,page=start();pending=hold(page)
            if failure=='network':pending[0].abort()
            else:pending[0].fulfill(status=200,content_type='application/json',body=json.dumps({'source':'deepseek','layers':[{'contentId':'invented','gain':1,'loop':True}]}))
            page.get_by_text('AI暂不可用，已按本地偏好组合',exact=True).wait_for();page.wait_for_function('window.__sleepTest.diagnostics().soundingTracks===3')
            check(failure+' falls back to playable labelled local rules',len(diag(page)['layers'])==3 and all(x['contentId']!='invented' for x in diag(page)['layers']));ctx.close()
        check('No browser runtime errors',not report['errors']);browser.close();report['passed']=True
except Exception as e:report['passed']=False;report['error']=str(e);raise
finally:
    server.terminate();server.wait(timeout=10);log.close();(OUT/'deepseek-browser-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'passed':report.get('passed'),'checks':len(report['checks']),'error':report.get('error')},ensure_ascii=False))
