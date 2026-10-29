"""Collect openly licensed audio using the publisher's normal anonymous download forms.
No account, payment, preview scraping, or access-control bypass.
"""
from pathlib import Path
import json, re, time, hashlib, platform
from datetime import datetime
from zoneinfo import ZoneInfo
from urllib.parse import urljoin
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DATE = '2026-10-28'
ITEMS = [
 ('nature-rain-01','露台夏雨','rain','summer-rain-on-terrace-s1019','较大的雨滴落在露台，持续雨层；待排查雷声。'),
 ('nature-rain-02','伞下雨幕','rain','rain-under-an-umbrella-s2679','雨击伞面，与露台雨的材质和距离不同。'),
 ('nature-ocean-01','近岸细浪','ocean','small-waves-froth-and-beach-s1447','浪花退去的泡沫与沙滩近景。'),
 ('nature-ocean-02','岩边潮声','ocean','small-waves-rocks-and-beach-s1445','浪与岩石交汇的水声，与细浪沙滩不同。'),
 ('nature-stream-01','浅溪流动','stream','small-stream-4-s1354','小溪近景；与山溪流速、底质的差异待试听。'),
 ('nature-stream-02','山间流水','stream','mountain-stream-7-s3222','山溪录音；独立录音，不能仅凭标题确认听感差异。'),
 ('nature-forest-01','林间鸟语','forest','forest-3-s2715','鸟类构成的森林环境；重点检查近距离鸟叫。'),
 ('nature-forest-02','林风与鸟','forest','forest-4-s2749','森林中的风与鸟；与第一条的差异待试听确认。'),
 ('nature-wind-01','风过长草','wind','wind-in-tall-grass-s0908','风穿过长草的摩擦，与树冠风层不同。'),
 ('nature-wind-02','树冠风声','wind','forest-wind-in-the-trees-s0904','林中向上录制树冠风声。'),
 ('nature-fire-01','枝火低鸣','fire','big-branching-fire-1-s0987','枝条燃烧；需检查爆裂瞬态。'),
 ('nature-fire-02','炉火余响','fire','fireplace-5-s2857','室内炉火；与露天枝火空间不同，保留篝火类待核实。'),
 ('asmr-tapping-01','指尖轻叩','tapping','impatient-finger-tapping-1-s1427','指尖敲击原料；动作情绪、节奏与舒适度待试听。'),
 ('asmr-tapping-02','另一组指叩','tapping','impatient-finger-tapping-3-s1429','另一段指叩原料；差异尚未证实，不计为已验收第二版。'),
 ('asmr-pages-01','书页轻翻','pages','pages-that-turn-s0493','多次书页动作的短录音；不扩写为长循环。'),
 ('asmr-pages-02','报纸翻页','pages','news-paper-pages-s1250','报纸材质与书页不同。'),
 ('asmr-brushing-01','木面刷擦','brushing','brush-on-wood-s1106','刷子摩擦木面，需核对高频是否刺耳。'),
 ('asmr-brushing-02','墙面刷擦','brushing','brush-s1961','大刷子摩擦混凝土墙面，可能较粗糙；不预先称为柔和。'),
 ('asmr-writing-01','铅笔素描','writing','pencil-s0221','纸上绘画与书写的连续动作。'),
 ('asmr-writing-02','铅笔短句','writing','pencil-4-s3235','另一位参与者的铅笔书写；不同动作，差异待试听。'),
]

def save_page(url, stem, session):
    r=session.get(url,timeout=50); r.raise_for_status()
    (ROOT/f'evidence/licenses/{stem}.html').write_bytes(r.content)
    soup=BeautifulSoup(r.content,'html.parser')
    for tag in soup(['script','style']): tag.decompose()
    plain=soup.get_text('\n',strip=True)
    (ROOT/f'evidence/licenses/{stem}.txt').write_text('URL: '+url+'\nRetrieved: '+DATE+' (Australia/Sydney)\n\n'+plain,encoding='utf-8')
    return soup,plain

def main():
    for d in ['assets/originals','assets/masters','assets/distribution','evidence/licenses','evidence/audio','scripts/knowledge','scripts/fiction','tools']:
        (ROOT/d).mkdir(parents=True,exist_ok=True)
    session=requests.Session()
    session.headers['User-Agent']='MianyuContentResearch/1.0 (public licensed audio collection)'
    for url,stem in [('https://bigsoundbank.com/licenses.html','bigsoundbank-license'),('https://creativecommons.org/publicdomain/zero/1.0/','cc0-1.0-deed'),('https://creativecommons.org/publicdomain/zero/1.0/legalcode.en','cc0-1.0-legalcode')]:
        try: save_page(url,stem,session)
        except Exception as e: print('LICENSE ERROR',stem,str(e),flush=True)
    results=[]
    for cid,title,cat,slug,note in ITEMS:
        url='https://bigsoundbank.com/'+slug+'.html'
        row=dict(content_id=cid,title=title,kind=cid.split('-')[0],category=cat,source_id='bsb-'+slug.rsplit('-s',1)[-1],url=url,note=note,download_date=DATE,original_path='',download_status='blocked')
        try:
            soup,plain=save_page(url,row['source_id'],session)
            assert 'CC0 (public domain)' in plain, 'Per-file CC0 marking missing'
            assert 'commercial' in plain and 'redistribute' in plain, 'Use statements missing'
            row['source_title']=soup.h1.get_text(' ',strip=True)
            tech=plain[plain.find('Technical details'):plain.find('Other interesting files')]
            row['technical_description']=tech
            row['author']='Joseph SARDIN & Axeline T.' if 'Axeline T.' in tech else 'Joseph SARDIN'
            row['description']=plain[plain.find('Make a donation',plain.find('##')):] if False else ''
            form=soup.find('form',action='/download.php')
            assert form is not None,'Anonymous download form unavailable'
            data={x['name']:x.get('value','') for x in form.find_all('input',attrs={'name':True})}
            data.update(format='wav',button='Download')
            local=ROOT/f"assets/originals/{row['source_id']}.wav"
            if not local.exists():
                r=session.post(urljoin(url,form['action']),data=data,headers={'Referer':url},timeout=50); r.raise_for_status()
                dl=BeautifulSoup(r.content,'html.parser').find('form',id='dl-form')
                assert dl is not None, 'No normal download form; do not bypass'
                payload={x['name']:x.get('value','') for x in dl.find_all('input',attrs={'name':True})}
                time.sleep(5.2) # Respect the anonymous download countdown.
                r=session.post(urljoin(url,dl['action']),data=payload,headers={'Referer':'https://bigsoundbank.com/download.php'},timeout=120)
                r.raise_for_status()
                assert r.content[:4] in (b'RIFF',b'RF64'), f'Not a WAV file: {r.headers.get("Content-Type")}'
                local.write_bytes(r.content)
                row['download_endpoint']=r.url
                row['content_disposition']=r.headers.get('Content-Disposition','')
            row.update(original_path=local.relative_to(ROOT).as_posix(),bytes=local.stat().st_size,sha256=hashlib.sha256(local.read_bytes()).hexdigest(),download_status='downloaded')
        except Exception as e:
            row['error']=str(e)
        results.append(row)
        (ROOT/'evidence/audio/collection.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
        print(cid,row['download_status'],row.get('bytes',row.get('error')),flush=True)
    (ROOT/'evidence/audio/collection-runtime.json').write_text(json.dumps(dict(python=platform.python_version(),requests=requests.__version__,date=DATE),indent=2),encoding='utf-8')

if __name__=='__main__': main()
