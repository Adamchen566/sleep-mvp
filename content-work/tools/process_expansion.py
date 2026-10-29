from pathlib import Path
import json,subprocess,re,hashlib,math,sys
import numpy as np
import build_audio as audio
from expand_resources import ROOT,BATCH,DATE,write_json

def main():
 audio.ROOT=BATCH
 records=json.loads((BATCH/'collection.json').read_text(encoding='utf-8'))
 out=[]
 for row in records:
  if row['download_status']!='downloaded':continue
  cid=row['content_id'];print('PROCESS',cid,flush=True)
  original=BATCH/row['original_path'];original_info=audio.info(original)
  x=audio.decode(original)
  # Full recordings only; no repetition, speed changes, AI generation, or music edits.
  peak=float(np.max(np.abs(x)));gain=min(1,10**(-12.5/20)/max(peak,1e-12))
  dist=BATCH/f'assets/distribution/{cid}.mp3';dist.parent.mkdir(parents=True,exist_ok=True)
  audio.encode(x*gain,dist,'libmp3lame');prop=audio.info(dist)
  if prop['sample_peak_dbfs']>-12:
   gain*=10**((-12.5-prop['sample_peak_dbfs'])/20);audio.encode(x*gain,dist,'libmp3lame');prop=audio.info(dist)
  proc=subprocess.run(['ffmpeg','-nostats','-i',str(dist),'-af','ebur128=peak=true','-f','null','-'],capture_output=True,check=True)
  log=proc.stderr.decode('utf-8',errors='replace');p=BATCH/f'evidence/audio/{cid}-loudness.log';p.parent.mkdir(parents=True,exist_ok=True);p.write_text(log,encoding='utf-8')
  tail=log[log.rfind('Summary:'):];tp=re.findall(r'Peak:\s+([-\d.]+) dBFS',tail);lu=re.findall(r'I:\s+([-\d.]+) LUFS',tail)
  truepeak=float(tp[-1]) if tp else None
  assert truepeak is not None and truepeak<=-1,cid
  is_music=row['primary_group']=='music';duration=prop['duration_seconds']
  # Music tags derive only from source text; no invented acoustic assessment.
  row.update(original=original_info,distribution=prop,production_date=DATE,has_vocals=None,language=None,loop=False,loop_status='未作循环编辑；原始重复结构与播放器衔接待试听',status='已下载并制作试听版，待人工试听' if duration>=60 or is_music else '短原料候选，待补足长听素材',ready_for_integration=False,publishable=False,rights_status='单作品/单录音CC0页面已核对；第三方内容仍待审核',license='CC0 1.0 Universal',license_url='https://creativecommons.org/publicdomain/zero/1.0/',rights_evidence=f'evidence/licenses/{row["source_id"]}.html',attribution=f'{row.get("source_title",row["title"])} — {row["author"]}. Source: {row["url"]}. CC0 1.0. Playback copy modified: gain {20*math.log10(gain):.3f}dB; MP3 192kbps encoding. No endorsement implied.',production=dict(method='完整保留，不剪辑/拼接/变速/混音；仅衰减音量并转码以统一试听',gain_db=20*math.log10(gain),encoder='FFmpeg libmp3lame 192kbps',sample_rate=48000,channels=2,master_policy='原件为WAV/FLAC时即为原始无损母版；原件为MP3/OGG时保留原编码，不伪造高质量母版',source_model_use='未调用任何生成模型。作者是否使用生成工具：未独立核验，不宣称全部人工创作'),qa=dict(decode='passed',distribution_sample_peak_dbfs=prop['sample_peak_dbfs'],distribution_true_peak_dbfs=truepeak,integrated_lufs=float(lu[-1]) if lu else None,original_clipped_samples=original_info['clipped_samples'],human_listening='not_performed',speech_music_advert_review='not_performed',hearing_difference_check='not_performed',loop_audition='not_performed',prominent_windows_seconds=prop['prominent_windows_seconds'],peak_passed=truepeak<=-1),source_note=row.get('note',''),nighttime_suitability='待真人试听，不因网页含calm/relaxing标签就认定助眠合格')
  if original_info['clipped_samples']>0:row['qa']['source_clipping_note']='原始文件有达到满幅的样本；降音量不能修复源削波，需试听后决定排除或替换'
  if not is_music:row['subgroup']='asmr' if row['kind']=='asmr' else 'environment'
  write_json(BATCH/f'evidence/audio/{cid}.json',row);out.append(row);write_json(BATCH/'candidates.json',dict(date=DATE,items=out,publishable_count=0))
 print('PROCESSED',len(out),'all pending human listening',flush=True)
if __name__=='__main__':main()
