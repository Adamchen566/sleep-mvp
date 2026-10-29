"""Fail closed: export reviewed candidates without mutating the application."""
from pathlib import Path
import json,hashlib,argparse,datetime
ROOT=Path(__file__).resolve().parents[1]
CHECKS=['full_listened','rights_checked','no_third_party_issue','audio_quality','classification','difference_checked','night_fit']
CHOICES={'brightness':['dark','neutral','bright'],'energy':['low','medium','high'],'rhythm':['none','irregular','steady'],'texture':['continuous','intermittent','mixed'],'volume_variation':['steady','variable'],'scene':['indoor','outdoor','abstract','mixed']}
def assess(item,review,root=ROOT):
 errors=[]
 if not review:return ['没有人工审核记录']
 if review.get('decision')!='approved':errors.append('未人工通过')
 if not isinstance(review.get('reviewer'),str) or not review['reviewer'].strip():errors.append('缺审核人')
 try:
  d=datetime.datetime.fromisoformat(review.get('reviewed_at','').replace('Z','+00:00'))
  if d.tzinfo is None or d>datetime.datetime.now(datetime.timezone.utc)+datetime.timedelta(minutes=5):raise ValueError()
 except (ValueError,TypeError):errors.append('审核时间无效')
 if review.get('distribution_sha256')!=item['distribution']['sha256']:errors.append('审核音频版本不一致')
 for c in CHECKS:
  if review.get('checks',{}).get(c) is not True:errors.append('未确认:'+c)
 labels=review.get('labels',{})
 if not isinstance(labels.get('has_vocals'),bool):errors.append('未确认是否有人声')
 for k,values in CHOICES.items():
  if labels.get(k) not in values:errors.append('标签未确认:'+k)
 if labels.get('has_vocals') is True and not str(labels.get('language','')).strip():errors.append('有人声需填写语言')
 uses=labels.get('use_cases')
 if not isinstance(uses,list) or not uses or any(v not in ['solo','mix'] for v in uses):errors.append('未确认使用方式')
 if item['primary_group']=='sound' and review.get('checks',{}).get('three_loops_listened') is not True:errors.append('基础声音未确认3次首尾循环')
 if 'mix' in (uses or []):errors.append('本包未验收混音输出，先按单听导出；混音需另行集成验证')
 if item['material_status']=='short_raw_material':errors.append('短原料尚未完成长听制作')
 if item['qa']['decode']!='passed' or item['qa']['true_peak_dbfs'] is None or item['qa']['true_peak_dbfs']>-1:errors.append('工具检测未通过')
 for f in [item['distribution'],item['original']]:
  p=(root/f['path']).resolve()
  if not p.is_relative_to(root.resolve()) or not p.is_file():errors.append('文件缺失或越界');continue
  if hashlib.sha256(p.read_bytes()).hexdigest()!=f['sha256']:errors.append('文件哈希变化')
 for f in item['source']['evidence_paths']+[item['qa']['evidence_path']]:
  p=(root/f).resolve()
  if not p.is_relative_to(root.resolve()) or not p.is_file():errors.append('证据缺失或越界')
 return errors
def export(reviews,out):
 library=json.loads((ROOT/'beta-120/library.json').read_text(encoding='utf-8'));data=json.loads(Path(reviews).read_text(encoding='utf-8-sig'))
 if data.get('schema_version')!=1 or not isinstance(data.get('reviews'),list):raise ValueError('不支持的审核格式')
 records={};known={x['content_id'] for x in library['items']}
 for r in data['reviews']:
  cid=r.get('content_id')
  if cid not in known or cid in records:raise ValueError('未知或重复审核ID:'+str(cid))
  records[cid]=r
 ready=[];blocked=[]
 for item in library['items']:
  review=records.get(item['content_id']);errors=assess(item,review)
  if errors:blocked.append(dict(content_id=item['content_id'],reasons=errors));continue
  x=dict(item);x.update(review_status='human_approved',ready_for_integration=True,publishable=False,human_review=review,integration_status='待主开发验证播放器与分类适配')
  # Human-confirmed labels override editorial clues only in a separate field.
  x['recommendation_tags']={k:dict(value=v,basis='human_review',reviewer=review['reviewer'],reviewed_at=review['reviewed_at']) for k,v in review['labels'].items()}
  ready.append(x)
 out=Path(out);out.mkdir(parents=True,exist_ok=True)
 for name,obj in [('app-import-ready.json',dict(schema_version=1,path_base='content-work',items=ready,published=False)),('blocked.json',dict(items=blocked))]:
  (out/name).write_text(json.dumps(obj,ensure_ascii=False,indent=2),encoding='utf-8')
 (out/'ATTRIBUTION.txt').write_text('\n\n'.join(x['source']['attribution'] for x in ready),encoding='utf-8')
 return dict(ready=len(ready),blocked=len(blocked))
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--reviews',required=True);p.add_argument('--out',required=True);a=p.parse_args();print(json.dumps(export(a.reviews,a.out),ensure_ascii=False))
