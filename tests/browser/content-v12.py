"""New visual language, same real imported content/playback contract."""
import sys,pathlib,json
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
OUT=ROOT/'.opc/stages/06/evidence';manifest=json.loads((ROOT/'apps/client/public/content-test/catalog.json').read_text(encoding='utf-8'))
titles={c['id']:c['title'] for c in manifest['assets']};report={'date':'2026-10-28 Australia/Sydney','checks':[],'errors':[],'played':[]}
def check(name,value):
    report['checks'].append({'name':name,'passed':bool(value)})
    if not value:raise AssertionError(name)
def diag(page):return page.evaluate('window.__sleepTest.diagnostics()')
def library(page):page.get_by_role('button',name='白噪音，点击或长按组合声音').click();page.get_by_role('dialog',name='声音库').wait_for()
def close(page):page.get_by_role('button',name='关闭',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
def play_one(page,item):
    if page.get_by_role('dialog',name='声音库').count()==0:library(page)
    page.get_by_role('button',name='全部',exact=True).click()
    for layer in list(diag(page)['layers']):
        page.get_by_role('button',name=titles[layer['contentId']]+'，移出声景',exact=True).click()
        page.wait_for_function('(id)=>!window.__sleepTest.diagnostics().layers.some(l=>l.contentId===id)',arg=layer['contentId'])
    page.get_by_role('button',name=item['title']+'，加入声景',exact=True).click()
    page.wait_for_function('(id)=>{const d=window.__sleepTest.diagnostics();return d.status==="playing"&&d.layers.length===1&&d.layers[0].contentId===id}',arg=item['id'],timeout=18000)
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        page=browser.new_page(viewport={'width':390,'height':844});page.on('pageerror',lambda e:report['errors'].append(str(e)));page.goto('http://localhost:5176/?preview=1');page.wait_for_load_state('networkidle');page.mouse.click(370,130);page.wait_for_function('window.__sleepTest.diagnostics().status==="playing"',timeout=18000)
        for item in manifest['assets']:
            play_one(page,item);d=diag(page);report['played'].append(item['id']);check('New content starts real playback: '+item['id'],d['contextState']=='running' and d['soundingTracks']==1);check('Decoded cache stays bounded: '+item['id'],len(d['bufferedIds'])<=1)
        page.get_by_role('button',name='完成组合',exact=True).click();page.get_by_role('dialog').wait_for(state='detached');d=diag(page);check('49minute interview still streams with no full decode',len(d['streamingTracks'])==1 and d['streamingTracks'][0]['duration']>2900 and d['bufferedBytes']==0)
        page.wait_for_timeout(700);before=diag(page)['streamingTracks'][0]['currentTime'];page.evaluate('window.__sleepTest.engine.pause()');left=diag(page)['remainingMs'];page.wait_for_timeout(400);check('Engine pause retains deadline progression',diag(page)['status']=='paused' and diag(page)['remainingMs']<left);page.evaluate('window.__sleepTest.engine.resume()');check('Streaming resumes actual playback position',diag(page)['streamingTracks'][0]['currentTime']>=before-.15)
        page.get_by_role('button',name='更多：偏好、账户与反馈').click();page.get_by_role('button',name='来源与说明',exact=True).click();check('Original interview attribution is still available',page.get_by_role('link',name='原始来源',exact=True).get_attribute('href')=='https://eprints.staffs.ac.uk/7647/');close(page)
        library(page);page.get_by_role('button',name='自然',exact=True).click();page.get_by_role('button',name='露台夏雨，加入声景',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().layers.length===2');page.get_by_role('button',name='完成组合',exact=True).click();page.get_by_role('dialog').wait_for(state='detached');check('The new surface mixes real streaming and buffered audio',len(diag(page)['streamingTracks'])==1 and 'nature-rain-01' in diag(page)['bufferedIds'])
        page.evaluate('window.__sleepTest.setDuration(1000)');page.wait_for_function('window.__sleepTest.diagnostics().status==="ended"');check('Timer stops both playback types',diag(page)['soundingTracks']==0)
        for item in manifest['drafts']:
            library(page);page.get_by_role('button',name='知识' if item['kind']=='knowledge' else '故事',exact=True).click();page.get_by_role('button',name='阅读'+item['title'],exact=True).click();page.get_by_role('dialog',name=item['title']).wait_for();check('Manuscript remains complete and honest: '+item['id'],len(page.locator('.reading-body').inner_text())>1000 and '暂无人声' in page.locator('.reading-pane').inner_text());close(page)
        for recipe in manifest['recipes']:
            library(page);page.get_by_role('button',name='组合',exact=True).click();page.get_by_role('button',name='播放组合'+recipe['name']).click();page.get_by_role('dialog').wait_for(state='detached');page.wait_for_function('(ids)=>{const d=window.__sleepTest.diagnostics();return d.status==="playing"&&d.layers.length===2&&ids.every(id=>d.layers.some(l=>l.contentId===id))}',arg=recipe['ids']);check('Recipe retains its independent audio IDs: '+recipe['id'],diag(page)['soundingTracks']==2)
        check('No browser runtime exceptions',not report['errors']);report['passed']=True;browser.close()
except Exception as e:report['passed']=False;report['error']=str(e);raise
finally:
    (OUT/'content-v12-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'passed':report.get('passed'),'checks':len(report['checks']),'played':len(report['played']),'error':report.get('error'),'errors':report['errors']},ensure_ascii=False))
