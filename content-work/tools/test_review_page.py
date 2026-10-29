"""Check local review UI without impersonating a human audio review."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
ROOT=Path(__file__).resolve().parents[1]
with sync_playwright() as p:
 browser=p.chromium.launch(headless=True,channel='msedge')
 page=browser.new_page(viewport={'width':1280,'height':900});errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto('http://127.0.0.1:8768/beta-120/%E5%AE%A1%E6%A0%B8%E5%8F%B0.html');page.wait_for_load_state('networkidle')
 assert page.locator('#list button').count()==80
 page.locator('#group').select_option('music');assert page.locator('#list button').count()==20
 assert page.locator('#detail h2').inner_text()
 audio=page.locator('#audition');page.wait_for_function("document.querySelector('audio').readyState>=1")
 assert page.evaluate("document.querySelector('audio').duration")>0
 assert not page.evaluate("document.querySelector('audio').autoplay")
 page.locator('#reviewer').fill('自动化流程测试（非人工试听）');page.locator('#decision').select_option('approved');page.locator('button[type=submit]').click();assert '通过前' in page.locator('#message').inner_text()
 page.locator('#decision').select_option('needs_work');page.locator('#notes').fill('仅测试保存与恢复，不是实际审核。');page.locator('button[type=submit]').click()
 page.reload();page.wait_for_load_state('networkidle');page.locator('#group').select_option('music');assert page.locator('#notes').input_value()=='仅测试保存与恢复，不是实际审核。'
 with page.expect_download() as d:page.locator('#export').click()
 temp=ROOT/'beta-120/evidence/ui-test-review.json';temp.parent.mkdir(exist_ok=True);d.value.save_as(temp)
 data=json.loads(temp.read_text(encoding='utf-8'));assert len(data['reviews'])==1 and data['reviews'][0]['decision']=='needs_work'
 page.locator('#import-file').set_input_files(temp);page.wait_for_function("document.getElementById('message').textContent.includes('已导入')")
 page.locator('#group').select_option('sound');page.locator('#sub').select_option('asmr');assert page.locator('#list button').count()==14
 page.locator('#state').select_option('raw');assert page.locator('#list button').count()>0;assert '短原料' in page.locator('#detail').inner_text()
 page.locator('#state').select_option('all');page.locator('#sub').select_option('all');page.screenshot(path=str(ROOT/'beta-120/evidence/审核台预览.png'),full_page=True)
 page.set_viewport_size({'width':390,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=window.innerWidth')
 assert not errors,errors
 # Tests use a fresh browser context; no human review records are placed in the actual review file.
 temp.unlink();browser.close();print('UI PASS: 80 files, filters, real audio metadata, no autoplay, approval guard, save/reload, import/export, mobile width; no page errors')
