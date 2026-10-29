"""Second resource batch. Collect actual licensed files; never mark human approval."""
from pathlib import Path
from urllib.parse import urljoin,unquote,urlparse
from concurrent.futures import ThreadPoolExecutor
import json,requests,hashlib,subprocess,re,csv,html,sys
from bs4 import BeautifulSoup
import collect_audio as old_collect
ROOT=Path(__file__).resolve().parents[1]
BATCH=ROOT/'expansion-2026-10-29'
DATE='2026-10-29'
MUSIC=[
 ('music-piano-01','平静钢琴','piano','calm-piano-1-vaporware','cynicmusic','钢琴；风格依据发布者标签，未试听'),
 ('music-harp-01','草地随想','harp','meadow-thoughts','Écrivain','独奏竖琴；原始内嵌标题可能写Piranha，保留源页对应说明'),
 ('music-guitar-01','炉边吉他','guitar','calm-fireplace-guitar-song','ShggothSlave','吉他；未试听确认是否有其它环境声'),
 ('music-flute-01','排箫小曲','flute','pan-flute','mart','发布者以键盘/Rosegarden/Audacity制作，不宣称真实排箫现场演奏'),
 ('music-musicbox-01','未讲述的传说','musicbox','an-untold-legend','SkyleTheFrench','钢琴/八音盒风格；实际主次待试听'),
 ('music-guitar-02','落日原野','guitar','sunset-plains','Yoiyami','作者描述：吉他、合成器铺底与旋律；New Age/ambient'),
 ('music-ambient-01','思绪溪流','ambient','mindstream','DST','ambient/chill/techno标签，节拍与助眠适配尚未试听'),
 ('music-minimal-01','简约夜色','minimal','chill-1','Alex McCulloch / Pro Sensory','发布者说明仅使用一个音阶；按其请求保留Alex McCulloch署名'),
 ('music-ensemble-01','轻柔合奏','ensemble','bgm-music','Tozan','作者描述含弦乐、钢琴、排箫及锯齿波旋律；不等同纯原声弦乐'),
 ('music-rhythm-01','舍伍德','rhythm','sherwood','Chris Murphy / zesona','作者标注110BPM；保留为有节奏对照，不作为通用助眠首推'),
]
SOUNDS=[
 ('sound-waterfall-01','小瀑布','waterfall','small-cascade-s0507','瀑布/小落差水流，待核对听感'),
 ('sound-insects-01','夜间虫鸣','insects','nocturnal-insects-4-s1470','夜间虫鸣，重点试听尖锐频段'),
 ('sound-fan-01','电风扇','fan','electric-fan-1-s0078','机械持续声，检查启停与转速变化'),
 ('sound-aircon-01','空调运转','aircon','air-conditioner-s1471','空调环境，检查循环与低频'),
 ('sound-metro-01','旧地铁车厢','metro','old-metro-interior-s3040','交通环境；可能有刹车、广播或乘客，未排查'),
 ('sound-car-01','车内行驶','car','car-interior-80km-h-s0505','车厢行驶段，检查起伏、鸣笛与风噪'),
 ('sound-cafe-01','咖啡馆背景','cafe','coffee-shop-at-the-capucins-s2561','生活环境；可能存在可识别人声/音乐，须审核后决定能否入正式库'),
 ('sound-ventilation-01','通风底声','ventilation','ventilation-5-s3598','通风环境，和风扇的听感差异未证实'),
 ('asmr-cloth-01','布料翻动','cloth','flag-in-the-wind-1-s1632','作者描述包含手持布料声；ASMR/风声边界及情绪适配待试听，不把标题当成适配结论'),
 ('asmr-paper-01','报纸整理','paper','news-paper-manipulations-s1251','报纸操作原料；不重复拼成长轨，不与既有翻页录音重复计数'),
]
def write_json(path,obj):path.parent.mkdir(parents=True,exist_ok=True);path.write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')
def save_page(url,stem):
 r=requests.get(url,timeout=50);r.raise_for_status();p=BATCH/'evidence/licenses';p.mkdir(parents=True,exist_ok=True);(p/f'{stem}.html').write_bytes(r.content)
 s=BeautifulSoup(r.content,'html.parser')
 for tag in s(['script','style']):tag.decompose()
 (p/f'{stem}.txt').write_text('URL: '+url+'\nRetrieved: '+DATE+' Australia/Sydney\n\n'+s.get_text('\n',strip=True),encoding='utf-8');return s
def collect_music():
 rows=[]
 for cid,title,cat,slug,author,note in MUSIC:
  row=dict(content_id=cid,title=title,primary_group='music',kind='music',category=cat,source_id='oga-'+slug,author=author,note=note,url='https://opengameart.org/content/'+slug,original_path='',download_status='blocked',download_date=DATE)
  try:
   s=save_page(row['url'],row['source_id']);main=s.select_one('#block-system-main') or s
   assert any('creativecommons.org/publicdomain/zero' in a['href'] for a in main.find_all('a',href=True)),'Per-work CC0 absent'
   links=[a['href'] for a in main.find_all('a',href=True) if '/sites/default/files/' in a['href'] and any(a['href'].split('?')[0].lower().endswith(x) for x in ['.wav','.flac','.ogg','.mp3'])]
   assert links,'Original download link absent'
   def rank(u):return ['.wav','.flac','.ogg','.mp3'].index(Path(urlparse(u).path).suffix.lower())
   url=sorted(set(links),key=rank)[0];name=unquote(Path(urlparse(url).path).name);p=BATCH/'assets/originals'/f'{cid}{Path(name).suffix}';p.parent.mkdir(parents=True,exist_ok=True)
   if not p.exists():
    r=requests.get(url,timeout=150);r.raise_for_status();assert len(r.content)>1000;p.write_bytes(r.content)
   subprocess.run(['ffprobe','-v','error',str(p)],check=True,capture_output=True)
   row.update(original_path=p.relative_to(BATCH).as_posix(),original_filename=name,download_url=url,bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),download_status='downloaded',source_title=s.h1.get_text(' ',strip=True) if s.h1 else slug)
  except Exception as e:row['error']=str(e)
  rows.append(row);write_json(BATCH/'evidence/music-collection.json',rows);print(cid,row['download_status'],flush=True)
 return rows
def collect_sounds():
 old_collect.ROOT=BATCH;old_collect.DATE=DATE;old_collect.ITEMS=SOUNDS;old_collect.main()
 rows=json.loads((BATCH/'evidence/audio/collection.json').read_text(encoding='utf-8'))
 for r in rows:
  r['primary_group']='sound';r['kind']='asmr' if r['content_id'].startswith('asmr-') else 'environment';r['subgroup']='asmr' if r['kind']=='asmr' else 'environment';r['original_filename']=r.get('content_disposition','')
 return rows
def collect():
 BATCH.mkdir(exist_ok=True)
 # Independent source sites. All promises/threads are joined before ending.
 with ThreadPoolExecutor(max_workers=2) as pool:
  a=pool.submit(collect_music);b=pool.submit(collect_sounds);rows=a.result()+b.result()
 write_json(BATCH/'collection.json',rows)
 print('COLLECTED',sum(r['download_status']=='downloaded' for r in rows),'of',len(rows),flush=True)
if __name__=='__main__':collect()
