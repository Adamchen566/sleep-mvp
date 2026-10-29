"""Normalize publisher credits from saved source pages, without reprocessing audio."""
from pathlib import Path
import json,csv
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]/'beta-audio-2026-10-29'
def save(p,x):p.write_text(json.dumps(x,ensure_ascii=False,indent=2),encoding='utf-8')
def main():
 data=json.loads((ROOT/'candidates.json').read_text(encoding='utf-8'));collections=json.loads((ROOT/'collection.json').read_text(encoding='utf-8'));updates={}
 for r in data['items']:
  if r['primary_group']=='music':
   s=BeautifulSoup((ROOT/r['rights_evidence']).read_text(encoding='utf-8'),'html.parser');author=s.select_one('.field-name-author-submitter').get_text(' ',strip=True).removeprefix('Author:').strip();notice=s.select_one('.field-name-field-copyright-notice');notice=notice.get_text(' ',strip=True) if notice else ''
   r['author']=author;r['source_credit_notice']=notice;r['attribution']=f'{r["source_title"]} — {author}. Source: {r["url"]}. CC0 1.0. {notice} Playback copy: gain {r["production"]["gain_db"]:.3f}dB and MP3 encoding. No endorsement implied.';updates[r['content_id']]=dict(author=author,source_credit_notice=notice)
  save(ROOT/f'evidence/audio/{r["content_id"]}.json',r)
 for r in collections:r.update(updates.get(r['content_id'],{}))
 save(ROOT/'collection.json',collections);save(ROOT/'candidates.json',data)
 rows=[]
 for r in data['items']:
  rows.append(dict(content_id=r['content_id'],title=r['title'],primary_group=r['primary_group'],author=r['author'],source_url=r['url'],download_url=r.get('download_url',r.get('download_endpoint','')),original_filename=r['original_filename'],download_date=r['download_date'],original_path=r['original']['path'],original_sha256=r['original']['sha256'],license=r['license'],license_url=r['license_url'],rights_evidence=r['rights_evidence'],app_web_playback='CC0许可范围内允许',redistribution='CC0许可范围内允许',editing_loop_mixing='CC0许可范围内允许；实际循环/混音未验收',future_commercial='CC0许可范围内允许；第三方内容待审核',attribution=r['attribution'],review_status='not_performed'))
 with (ROOT/'sources-and-rights.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.DictWriter(f,fieldnames=list(rows[0]));w.writeheader();w.writerows(rows)
 print('Normalized source credits and per-file rights:',len(rows))
if __name__=='__main__':main()
