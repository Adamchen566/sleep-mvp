"""Exercise the reference v1.2 design against the real app audio and storage."""
import sys,pathlib,json
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
OUT=ROOT/'.opc/stages/06/evidence';report={'date':'2026-10-28 Australia/Sydney','checks':[],'errors':[]}
def check(name,value):
    report['checks'].append({'name':name,'passed':bool(value)})
    if not value:raise AssertionError(name)
def diag(page):return page.evaluate('window.__sleepTest.diagnostics()')
def close(page):page.get_by_role('button',name='关闭',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
def menu(page,name):page.get_by_role('button',name='更多：偏好、账户与反馈').click();page.get_by_role('button',name=name,exact=True).click()
def library(page):page.get_by_role('button',name='白噪音，点击或长按组合声音').click();page.get_by_role('dialog',name='声音库').wait_for()
def detail(page,id):
    rect=page.locator('[data-id="'+id+'"] .bubble').bounding_box();page.mouse.click(rect['x']+rect['width']/2,rect['y']+rect['height']/2);page.get_by_role('dialog').wait_for()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        page=browser.new_page(viewport={'width':390,'height':844});page.on('pageerror',lambda e:report['errors'].append(str(e)))
        page.goto('http://localhost:5176/?preview=1');page.wait_for_load_state('networkidle');page.wait_for_timeout(350)
        check('Home has exactly the reference two resting buttons',page.locator('button').count()==2)
        check('Default bubbles are rain,fire,andpages',page.locator('.bubble-content h2').all_text_contents()==['下雨','篝火','翻书'])
        page.mouse.click(370,130);page.wait_for_function('window.__sleepTest.diagnostics().status==="playing"',timeout=18000)
        check('A normal first touch unlocks three real audio sources',diag(page)['soundingTracks']==3 and diag(page)['contextState']=='running')
        page.wait_for_timeout(300);page.screenshot(path=str(OUT/'design-v12-mobile.png'))
        detail(page,'nature-rain-01');check('Bubble opens an anchored glass settings panel',page.get_by_role('dialog').get_attribute('data-state')=='open')
        volume=page.get_by_role('slider',name='露台夏雨音量',exact=True);volume.fill('82');check('Precise volume changes actual engine gain',any(l['contentId']=='nature-rain-01' and l['gain']==.82 for l in diag(page)['layers']))
        width=page.locator('[data-id="nature-rain-01"]').evaluate('(e)=>parseFloat(e.style.width)');check('Bubble diameter follows the reference linear volume mapping',abs(width-(100+82*1.02))<.1)
        before=diag(page)['layers'];page.get_by_role('slider',name='露台夏雨推荐偏好',exact=True).fill('94');check('Future preference does not change current gain',diag(page)['layers']==before)
        page.wait_for_timeout(650);close(page);page.reload();page.wait_for_load_state('networkidle');detail(page,'nature-rain-01');check('Refresh restores volume and preference',page.get_by_role('slider',name='露台夏雨音量',exact=True).input_value()=='82' and page.get_by_role('slider',name='露台夏雨推荐偏好',exact=True).input_value()=='94');close(page)
        bubble=page.locator('[data-id="nature-rain-01"] .bubble');bubble.focus();bubble.press('ArrowLeft');check('Keyboard adjusts actual bubble volume',bubble.get_attribute('aria-valuenow')=='77')
        page.emulate_media(reduced_motion='reduce');bubble=page.locator('[data-id="nature-rain-01"] .bubble');r=bubble.bounding_box();page.mouse.move(r['x']+r['width']/2,r['y']+r['height']/2);page.mouse.down();page.mouse.move(r['x']+r['width']/2+30,r['y']+r['height']/2+12,steps=6);page.mouse.up();check('Dragging the center moves the bubble without changing volume',bubble.get_attribute('aria-valuenow')=='77' and page.get_by_role('dialog').count()==0)
        r=bubble.bounding_box();page.mouse.move(r['x']+r['width']-12,r['y']+r['height']/2);page.mouse.down();page.mouse.move(r['x']+r['width']+1,r['y']+r['height']/2,steps=5);page.mouse.up();check('Dragging the rim changes actual volume',int(bubble.get_attribute('aria-valuenow'))>77)
        library(page);check('All27 new playable content items remain in the icon library',page.locator('[data-sound]').count()==27);check('All16 manuscripts remain reachable',page.get_by_role('button',name='阅读',exact=False).count()==16)
        page.get_by_role('button',name='自然',exact=True).click();check('Category filter still exposes12 natural recordings',page.locator('[data-sound]').count()==12)
        page.get_by_role('button',name='岩边潮声，加入声景',exact=True).click();check('Fourth track is rejected',len(diag(page)['layers'])==3)
        page.get_by_role('button',name='露台夏雨，移出声景',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().layers.length===2');page.get_by_role('button',name='岩边潮声，加入声景',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().layers.some(l=>l.contentId==="nature-ocean-02")');check('Replacing a sound updates real playback',diag(page)['soundingTracks']==3)
        page.get_by_role('button',name='完成组合',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
        menu(page,'睡眠定时');page.get_by_role('button',name='60分钟',exact=True).click();page.get_by_role('dialog').wait_for(state='detached');before=diag(page)['remainingMs'];detail(page,'nature-ocean-02');page.get_by_role('slider',name='岩边潮声音量',exact=True).fill('30');check('Volume changes preserve the60minute deadline',diag(page)['durationMs']==3600000 and diag(page)['remainingMs']<=before);close(page)
        library(page);page.get_by_role('button',name='知识',exact=True).click();check('Knowledge manuscripts stay accessible',page.get_by_role('button',name='阅读',exact=False).count()==10);page.get_by_role('button',name='阅读网页之间的一扇门',exact=True).click();page.get_by_role('dialog',name='网页之间的一扇门').wait_for();check('Reading retains real text and honest no-TTS status',len(page.locator('.reading-body').inner_text())>1000 and '暂无人声' in page.locator('.reading-pane').inner_text());close(page)
        library(page);page.get_by_role('button',name='组合',exact=True).click();check('All6new recipes stay available',page.locator('.recipe-icons button').count()==6);page.get_by_role('button',name='播放组合海边放空').click();page.get_by_role('dialog').wait_for(state='detached');page.wait_for_function('window.__sleepTest.diagnostics().layers.length===2');check('A recipe keeps independent real tracks',diag(page)['soundingTracks']==2)
        menu(page,'收藏与组合');page.get_by_role('button',name='保存当前组合').click();page.get_by_role('button',name='已存组合',exact=True).click();check('The current composition can still be saved',page.get_by_role('button',name='播放组合',exact=False).count()==1)
        page.get_by_role('button',name='重命名',exact=False).click();page.get_by_role('textbox',name='组合名称').fill('新海岛');page.get_by_role('button',name='保存名称').click();page.get_by_role('button',name='播放组合新海岛').wait_for();check('Saved combinations can still be renamed',page.get_by_role('button',name='播放组合新海岛').count()==1)
        page.get_by_role('button',name='删除组合新海岛').click();check('Deletion still requires explicit confirmation',page.get_by_role('dialog',name='删除组合').count()==1);page.get_by_role('button',name='取消删除').click();page.get_by_role('button',name='播放组合新海岛').wait_for();close(page)
        page.evaluate('window.__sleepTest.setDuration(1200)');page.wait_for_function('window.__sleepTest.diagnostics().status==="ended"');check('The timer still stops all sources',diag(page)['soundingTracks']==0);page.mouse.click(370,130);page.wait_for_timeout(300);check('Unrelated touches never restart an expired session',diag(page)['status']=='ended')
        for width,height in [(360,780),(320,740),(1440,960)]:
            page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(250);check(str(width)+'px layout has no horizontal overflow',page.evaluate('document.documentElement.scrollWidth<=innerWidth'));check(str(width)+'px bottom entry stays visible',page.get_by_role('button',name='白噪音，点击或长按组合声音').bounding_box()['y']<height-45)
            if width==1440:page.screenshot(path=str(OUT/'design-v12-desktop.png'))
        check('Reduced motion disables floating animation',page.locator('.bubble').first.evaluate('(e)=>getComputedStyle(e).animationName')=='none')
        check('No browser runtime errors',not report['errors']);browser.close();report['passed']=True
except Exception as e:report['passed']=False;report['error']=str(e);raise
finally:
    (OUT/'design-v12-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'passed':report.get('passed'),'checks':len(report['checks']),'error':report.get('error'),'errors':report['errors']},ensure_ascii=False))
