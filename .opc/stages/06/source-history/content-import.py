"""Exercise actual imported audio, manuscripts and streaming in Windows Chrome."""
import sys,pathlib,json,time
ROOT=pathlib.Path(__file__).resolve().parents[2];sys.path.insert(0,str(ROOT/'.tools/python'))
from playwright.sync_api import sync_playwright
manifest=json.loads((ROOT/'apps/client/public/content-test/catalog.json').read_text(encoding='utf-8'))
OUT=ROOT/'.opc/stages/06/evidence'
report={'date':'2026-10-28 Australia/Sydney','checks':[],'page_errors':[],'new_audio_played':[]}
def check(name,value):
    report['checks'].append({'name':name,'passed':bool(value)})
    if not value:raise AssertionError(name)
def diag(page):return page.evaluate('window.__sleepTest.diagnostics()')
def close(page):page.get_by_role('button',name='关闭',exact=True).click();page.get_by_role('dialog').wait_for(state='detached')
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
        page=browser.new_page(viewport={'width':390,'height':844});page.on('pageerror',lambda e:report['page_errors'].append(str(e)))
        page.goto('http://localhost:5176/?preview=1');page.wait_for_load_state('networkidle');page.get_by_role('button',name='声音',exact=True).click()
        check('All 27 imported playable entries are present',sum(page.locator('[data-content-id="'+c['id']+'"] .sound-select').count() for c in manifest['assets'])==27)
        check('All 16 manuscripts have real reading entries',page.locator('[data-manuscript-id]').count()==16)
        check('The six new recipes are exposed without duplicate legacy recipes',page.locator('.recipe-bubble').count()==6)
        for c in manifest['assets']:
            page.get_by_role('button',name='播放'+c['title'],exact=True).click()
            page.wait_for_function('(id)=>{const d=window.__sleepTest.diagnostics();return d.status==="playing"&&d.layers[0]?.contentId===id}',arg=c['id'],timeout=18000)
            d=diag(page);check('Real audio source starts: '+c['id'],d['contextState']=='running' and d['soundingTracks']==1)
            report['new_audio_played'].append(c['id'])
            check('Decoded cache retains only active tracks: '+c['id'],len(d['bufferedIds'])<=1)
        d=diag(page);check('The 49-minute interview streams instead of being decoded',len(d['streamingTracks'])==1 and d['streamingTracks'][0]['duration']>2900 and 'interview-arts-01' not in d['bufferedIds'] and d['bufferedBytes']==0)
        page.wait_for_timeout(1100);before=diag(page)['streamingTracks'][0]['currentTime'];page.get_by_role('button',name='暂停播放',exact=True).click();remaining=diag(page)['remainingMs'];page.wait_for_timeout(600);check('Streaming pause keeps the timer running',diag(page)['status']=='paused' and diag(page)['remainingMs']<remaining-300)
        page.get_by_role('button',name='开始播放',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().status==="playing"');check('Streaming resume preserves position',diag(page)['streamingTracks'][0]['currentTime']>=before-.15)
        page.evaluate('window.__sleepTest.engine.setTimer(60)');before=diag(page)['remainingMs'];page.evaluate('window.__sleepTest.engine.debugSeek("interview-arts-01",2939.7)');page.wait_for_function('(()=>{const d=window.__sleepTest.diagnostics();return d.status==="playing"&&d.streamingTracks.length===1&&d.streamingTracks[0].currentTime<3})()',timeout=18000);check('Finite continuation leaves the 60-minute deadline unchanged',diag(page)['durationMs']==3600000 and diag(page)['remainingMs']<=before)
        page.get_by_role('button',name='关于预览',exact=True).click();page.get_by_role('link',name='使用许可',exact=True).wait_for();check('The interview credit and original license are available',page.get_by_role('link',name='原始来源',exact=True).get_attribute('href')=='https://eprints.staffs.ac.uk/7647/');close(page)
        page.get_by_role('button',name='加入组合：露台夏雨',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().soundingTracks===2');check('A streaming interview mixes with a buffered natural track',len(diag(page)['streamingTracks'])==1 and 'nature-rain-01' in diag(page)['bufferedIds'])
        page.get_by_role('button',name='混音',exact=True).click();page.get_by_role('slider',name='Rob Marsden 访谈音量',exact=True).fill('25');check('Streaming layer volume is independently adjustable',any(l['contentId']=='interview-arts-01' and l['gain']==.25 for l in diag(page)['layers']));close(page)
        page.evaluate('window.__sleepTest.setDuration(1200)');page.wait_for_function('window.__sleepTest.diagnostics().status==="ended"');check('Timer stops streaming and buffered tracks together',diag(page)['soundingTracks']==0 and not diag(page)['streamingTracks'])
        page.get_by_role('button',name='知识',exact=True).click();check('The knowledge filter contains ten manuscripts',page.locator('[data-manuscript-id]').count()==10)
        for item in manifest['drafts']:
            page.get_by_role('button',name='故事' if item['kind']=='fiction' else '知识',exact=True).click();page.get_by_role('button',name='阅读'+item['title'],exact=True).click();page.get_by_role('dialog',name=item['title'],exact=True).wait_for();check('Manuscript is readable and honestly has no speech: '+item['id'],len(page.locator('.reading-body').inner_text())>1000 and '暂无人声' in page.locator('.reading-pane').inner_text());close(page)
        page.get_by_role('button',name='全部',exact=True).click()
        for recipe in manifest['recipes']:
            page.get_by_role('button',name='播放组合'+recipe['name'],exact=True).click();page.wait_for_function('(ids)=>{const d=window.__sleepTest.diagnostics();return d.status==="playing"&&d.layers.length===ids.length&&ids.every(id=>d.layers.some(l=>l.contentId===id))}',arg=recipe['ids'],timeout=18000);check('Recipe uses its actual independent tracks: '+recipe['id'],diag(page)['soundingTracks']==2)
        old=diag(page);page.route('**/content-test/audio/interview-arts-01.mp3',lambda route:route.abort());page.get_by_role('button',name='播放Rob Marsden 访谈',exact=True).click();page.wait_for_function('window.__sleepTest.diagnostics().error!==null');failed=diag(page);check('A failed stream switch preserves the old mix and deadline',failed['status']=='playing' and failed['layers']==old['layers'] and failed['remainingMs']<=old['remainingMs']);page.unroute('**/content-test/audio/interview-arts-01.mp3')
        page.get_by_role('button',name='今晚',exact=True).click();check('The background follows a new content ID',page.locator('.ambient-background').get_attribute('data-ambient-sound')==diag(page)['layers'][0]['contentId']);page.wait_for_timeout(500);page.screenshot(path=str(OUT/'new-content-home-mobile.png'))
        page.get_by_role('button',name='声音',exact=True).click();page.get_by_role('button',name='故事',exact=True).click();page.get_by_role('button',name='阅读'+next(c['title'] for c in manifest['drafts'] if c['kind']=='fiction'),exact=True).click();page.wait_for_timeout(450);page.screenshot(path=str(OUT/'new-content-manuscript-mobile.png'))
        check('No runtime errors',not report['page_errors']);browser.close();report['passed']=True
except Exception as e:report['passed']=False;report['error']=str(e);raise
finally:
    (OUT/'content-import-browser-checks.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({'passed':report.get('passed'),'checks':len(report['checks']),'new_audio_played':len(report['new_audio_played']),'error':report.get('error'),'page_errors':report['page_errors']},ensure_ascii=False))
