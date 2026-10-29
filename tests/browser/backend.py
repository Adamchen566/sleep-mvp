"""Real browser-to-HTTP-to-SQLite checks, isolated from the preview database."""
import sys,pathlib,json,subprocess,time,urllib.request,datetime
ROOT=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
OUT=ROOT/'.opc/stages/06/evidence';OUT.mkdir(parents=True,exist_ok=True)
report={'date':'2026-10-28 Australia/Sydney','checks':[],'page_errors':[],'isolated_database':True}
def check(name,value):
    report['checks'].append({'name':name,'passed':bool(value)})
    if not value:raise AssertionError(name)
server=subprocess.Popen([r'C:\Program Files\nodejs\node.exe','tests/browser/backend-server.mjs'],cwd=ROOT,stdin=subprocess.PIPE,stdout=open(ROOT/'.tools/browser-api.log','w'),stderr=subprocess.STDOUT,text=True)
def settings(page,pane):
    page.get_by_role('button',name='更多：偏好、账户与反馈').click()
    page.get_by_role('button',name={'账号':'登录与同步','反馈':'使用反馈','收藏':'收藏与组合'}.get(pane,pane),exact=True).click()
def close(page):
    page.get_by_role('button',name='关闭',exact=True).click()
    page.get_by_role('dialog').wait_for(state='detached')
def has_favorite(page):
    settings(page,'收藏');exists=page.get_by_role('button',name='取消收藏露台夏雨',exact=True).count()==1;close(page);return exists
def login(page,name,register=False):
    settings(page,'账号')
    if register:page.get_by_role('button',name='注册',exact=True).click()
    page.get_by_role('textbox',name='用户名',exact=True).fill(name)
    page.get_by_label('密码',exact=True).fill('browser test long password')
    page.get_by_role('button',name='创建账号' if register else '登录账号',exact=True).click()
    page.get_by_text(name,exact=True).wait_for()
try:
    for _ in range(80):
        try:
            with urllib.request.urlopen('http://localhost:5177/v1/health',timeout=1) as response:
                if json.load(response)['ok']:break
        except Exception:time.sleep(.25)
    else:raise RuntimeError('Isolated browser server failed to start')
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        a=browser.new_context(viewport={'width':390,'height':844});page=a.new_page();page.on('pageerror',lambda e:report['page_errors'].append(str(e)))
        page.goto('http://localhost:5177/?preview=1');page.wait_for_load_state('networkidle')
        settings(page,'收藏');page.get_by_role('button',name='收藏露台夏雨',exact=True).click();close(page)
        login(page,'browserreader',True)
        check('Registration displays a one-time recovery code',len(page.get_by_label('新恢复码').input_value())>=32)
        check('Quota is loaded from the real service',page.get_by_label('可用生成次数').inner_text()=='2 次')
        close(page)
        settings(page,'声音偏好');page.get_by_role('slider',name='露台夏雨推荐偏好',exact=True).fill('87');close(page);page.wait_for_timeout(650)
        b=browser.new_context(viewport={'width':390,'height':844});second=b.new_page();second.on('pageerror',lambda e:report['page_errors'].append(str(e)))
        second.goto('http://localhost:5177/?preview=1');second.wait_for_load_state('networkidle');login(second,'browserreader');close(second)
        check('A second isolated browser receives the first device favorite',has_favorite(second))
        settings(second,'声音偏好');check('The new category preference syncs to another device',second.get_by_role('slider',name='露台夏雨推荐偏好',exact=True).input_value()=='87');close(second)
        settings(second,'收藏');second.get_by_role('button',name='取消收藏露台夏雨',exact=True).click();close(second);second.wait_for_timeout(250)
        settings(page,'账号');page.get_by_role('button',name='同步收藏',exact=True).click();page.wait_for_timeout(350);close(page)
        check('A remote deletion is pulled without recreating the favorite',not has_favorite(page))
        settings(page,'账号');page.get_by_role('button',name='退出',exact=True).click();page.get_by_role('button',name='登录账号',exact=True).wait_for();close(page);login(page,'browserreader');close(page)
        check('Signing in again does not reimport an already merged anonymous favorite',not has_favorite(page))
        page.reload();page.wait_for_load_state('networkidle')
        check('Session restores across reloads',not has_favorite(page))
        settings(page,'反馈');page.get_by_role('button',name='申请次数',exact=True).click();page.get_by_role('textbox',name='反馈内容').fill('内测需要3次，比较历史故事。');page.get_by_role('button',name='发送反馈').click();page.get_by_text('待处理',exact=True).wait_for()
        check('Quota request has a real persisted pending status',page.get_by_text('内测需要3次，比较历史故事。',exact=True).count()==1)
        close(page);page.reload();page.wait_for_load_state('networkidle');settings(page,'反馈');page.get_by_text('待处理',exact=True).wait_for();check('Feedback survives a full reload',page.get_by_text('内测需要3次，比较历史故事。',exact=True).count()==1)
        admin_context=browser.new_context();admin=admin_context.new_page();admin.goto('http://localhost:5177/?preview=1');admin.wait_for_load_state('networkidle');login(admin,'browseradmin',True)
        server.stdin.write('promote-browser-admin\n');server.stdin.flush();time.sleep(.3);close(admin);admin.reload();admin.wait_for_load_state('networkidle');settings(admin,'账号');admin.get_by_role('button',name='处理反馈',exact=True).click();admin.get_by_role('button',name='额度申请 · 待处理 内测需要3次，比较历史故事。').click()
        admin.get_by_role('textbox',name='回复内容').fill('已增加，欢迎继续反馈。');admin.get_by_role('spinbutton',name='增加次数').fill('3');expiry=(datetime.datetime.now()+datetime.timedelta(days=2)).strftime('%Y-%m-%dT%H:%M');admin.get_by_label('到期时间').fill(expiry);admin.get_by_role('button',name='提交处理').click();admin.get_by_text('额度申请 · 已处理',exact=True).wait_for()
        page.get_by_role('button',name='刷新反馈',exact=True).click();page.get_by_text('已回复',exact=True).wait_for();check('The user receives the actual admin reply and grant',page.get_by_text('已增加，欢迎继续反馈。',exact=True).count()==1)
        close(page);settings(page,'账号');page.get_by_label('可用生成次数').filter(has_text='5 次').wait_for();check('Approved grant changes the real balance to five',page.get_by_label('可用生成次数').inner_text()=='5 次')
        page.wait_for_timeout(450);page.screenshot(path=str(OUT/'account-mobile.png'))
        page.get_by_role('button',name='退出',exact=True).click();page.get_by_role('button',name='登录账号',exact=True).wait_for();close(page)
        check('Logout returns the device anonymous favorite',has_favorite(page))
        c=browser.new_context();anon=c.new_page();anon.goto('http://localhost:5177/?preview=1');anon.wait_for_load_state('networkidle');settings(anon,'反馈');anon.get_by_role('textbox',name='反馈内容').fill('匿名建议：增加雨声。');anon.get_by_role('button',name='发送反馈').click();anon.get_by_text('待处理',exact=True).wait_for();close(anon);anon.reload();anon.wait_for_load_state('networkidle');settings(anon,'反馈');anon.get_by_text('匿名建议：增加雨声。',exact=True).wait_for();check('Anonymous receipt recovers a feedback record after reload',anon.get_by_text('待处理',exact=True).count()==1)
        check('No browser runtime errors',not report['page_errors'])
        browser.close()
    report['passed']=True
except Exception as e:
    report['passed']=False;report['error']=str(e);raise
finally:
    server.terminate();server.wait(timeout=10)
    (OUT/'backend-browser-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print(json.dumps(report,ensure_ascii=False))
