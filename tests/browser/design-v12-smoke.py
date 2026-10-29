import sys,pathlib,json
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
OUT=ROOT/'.opc/stages/06/evidence'
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
    page=browser.new_page(viewport={'width':390,'height':844});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto('http://localhost:5176/?preview=1');page.wait_for_load_state('networkidle');page.wait_for_timeout(600)
    page.screenshot(path=str(OUT/'design-v12-mobile.png'))
    print(json.dumps({'home_text':page.locator('body').inner_text(),'buttons':page.locator('button').count(),'bubbles':page.locator('.bubble-position').count(),'overflow':page.evaluate('document.documentElement.scrollWidth>innerWidth'),'elements':page.evaluate('[".header",".brand","main",".main-control",".adjust-hint"].map(s=>{const e=document.querySelector(s),r=e.getBoundingClientRect(),c=getComputedStyle(e);return {s,y:r.y,h:r.height,opacity:c.opacity,display:c.display,visibility:c.visibility}})'),'scrollY':page.evaluate('scrollY'),'errors':errors},ensure_ascii=False))
    page.get_by_role('button',name='白噪音，点击或长按组合声音').click();page.get_by_role('dialog',name='声音库').wait_for();page.wait_for_timeout(500);page.screenshot(path=str(OUT/'design-v12-library-mobile.png'))
    print(json.dumps({'library_audio':page.locator('[data-sound]').count(),'library_rect':page.get_by_role('dialog').bounding_box(),'errors':errors},ensure_ascii=False))
    page.get_by_role('button',name='关闭',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
    for width,height in [(1440,960),(360,780)]:
        page.set_viewport_size({'width':width,'height':height});page.wait_for_timeout(300);page.screenshot(path=str(OUT/('design-v12-default-'+str(width)+'.png')))
    browser.close()
