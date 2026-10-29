"""Objective pre-audition screening for the 60 sound candidates. Tool measurements only; never marks human approval."""
from pathlib import Path
import json,csv,re,subprocess
import numpy as np
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'beta-120'
SR=24000
REF_LUFS=-30.0  # 混音参考电平建议，非已批准标准
TP_CEIL=-1.0
def decode(p):
 raw=subprocess.run(['ffmpeg','-v','error','-i',str(p),'-f','f32le','-ac','2','-ar',str(SR),'-'],check=True,capture_output=True).stdout
 return np.frombuffer(raw,dtype=np.float32).reshape(-1,2)
def ebur128(p):
 err=subprocess.run(['ffmpeg','-nostats','-i',str(p),'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True,encoding='utf-8',errors='replace').stderr
 tail=err[err.rfind('Summary:'):]
 num=lambda k:float(re.search(k+r':\s+(-?[\d.]+|-inf)',tail).group(1).replace('-inf','-120'))
 return dict(integrated_lufs=num('I'),lra_lu=num('LRA'),true_peak_dbtp=num('Peak'))
def db(x):return 20*np.log10(np.maximum(x,1e-9))
def win_rms(m,n):
 k=len(m)//n;return np.sqrt(np.mean(m[:k*n].reshape(k,n)**2,axis=1))
def spectrum(m):
 n=4096;k=len(m)//n;seg=m[:k*n].reshape(k,n)*np.hanning(n);ps=np.mean(np.abs(np.fft.rfft(seg,axis=1))**2,axis=0);f=np.fft.rfftfreq(n,1/SR);return f,ps
def bands(f,ps):
 tot=ps[f>=20].sum();share=lambda a,b:float(ps[(f>=a)&(f<b)].sum()/tot)
 return dict(low_20_250=share(20,250),mid_250_2k=share(250,2000),high_2k_6k=share(2000,6000),air_6k_12k=share(6000,12001))
def band_db(m):
 f,ps=spectrum(m);edges=np.geomspace(50,11000,21);return np.array([10*np.log10(ps[(f>=a)&(f<b)].sum()+1e-12) for a,b in zip(edges[:-1],edges[1:])])
def seam(m):
 n=2*SR;a,b=m[:n],m[-n:];ra,rb=db(np.sqrt(np.mean(a**2))),db(np.sqrt(np.mean(b**2)))
 ba,bb=band_db(a),band_db(b);shape=float(np.mean(np.abs((ba-ba.mean())-(bb-bb.mean()))))
 rms=np.sqrt(np.mean(m**2))+1e-9;jump=float(abs(m[0]-m[-1])/rms)
 return dict(level_diff_db=round(float(rb-ra),2),band_shape_diff_db=round(shape,2),sample_jump_rel_rms=round(jump,2))
def publisher_desc(paths):
 for p in paths:
  p=ROOT/p
  if p.suffix=='.html' and p.is_file():
   s=BeautifulSoup(p.read_text(encoding='utf-8',errors='replace'),'html.parser');m=s.find('meta',attrs={'name':'description'}) or s.find('meta',attrs={'property':'og:description'})
   if m and m.get('content'):return m['content'].strip()
 return ''
# 审阅分级：A优先试听 / B处理后再听 / C短原料 / D建议剔除或改类。依据工具测量+发布者描述，不是听感结论。
A,B,C,D='A 优先试听','B 处理后再听','C 短原料','D 建议剔除或改类'
EDITORIAL={
 'nature-rain-01':(A,'发布者写summer storm，重点听有无雷声'),'nature-ocean-01':(A,'原件31个满幅样本，听近距泡沫是否破音'),'nature-ocean-02':(A,'原件90个满幅样本，听浪击岩石处是否破音'),
 'nature-stream-01':(A,'稳定流水，工具无风险项'),'nature-stream-02':(A,'稳定流水，工具无风险项；与stream-01差异待听'),
 'nature-forest-01':(B,'鸟鸣为主、偏亮，更适合白天/放松而非入睡默认'),'nature-forest-02':(B,'鸟鸣+风，偏亮；与forest-01差异待听'),
 'nature-wind-01':(A,'阵风起伏属自然动态，听最大阵风是否惊扰'),'nature-wind-02':(A,'树冠风声，阵风起伏待听'),
 'noise-white-01':(A,'周期合成，可无缝循环；偏亮属白噪音本性'),'noise-white-02':(A,'同上；与01区别仅声像'),'noise-pink-01':(A,'周期合成'),'noise-pink-02':(A,'周期合成；与01区别仅声像'),'noise-brown-01':(A,'周期合成'),'noise-brown-02':(A,'周期合成；与01区别仅声像'),
 'sound-insects-01':(A,'发布者描述远处有收割机和道路，听是否可辨'),'sound-ventilation-01':(A,'稳定机械底声，工具无风险项'),'sound-brook-01':(A,'稳定细流，工具无风险项'),
 'sound-car-01':(A,'低频稳定车噪；与列车/船舱同属交通底声'),'sound-train-cabin-01':(A,'低频稳定；听有无广播/人声'),'sound-boat-cabin-01':(A,'低频稳定；听有无广播/人声'),
 'sound-ocean-facing-01':(A,'工具无风险项'),'sound-sea-waves-01':(A,'工具无风险项'),
 'sound-rain-glass-01':(A,'车内雨打风挡；后续#1296为暴雨续段，含storm风险'),'sound-rain-roof-01':(A,'车内雨打车顶；后续#1294为大雨续段，可作补充'),'sound-rain-tarp-01':(A,'实为雨落装水的手推车，类别名需改'),
 'sound-night-after-rain-01':(A,'发布者描述有远处道路声，听是否明显'),
 'sound-aircon-01':(B,'结尾停机并有约15%近静音段，需裁掉停机段后再判断循环'),'sound-dryer-01':(B,'含加速/减速/停机，需裁成稳定滚筒段'),
 'sound-rain-puddle-01':(B,'雨滴峰值尖、响度低，需轻限幅才能到参考电平'),'sound-rain-concrete-01':(B,'同上，首尾谱形差异较大'),
 'sound-cave-01':(B,'发布者用自家素材电脑合成，响度低偏亮'),'sound-night-birds-01':(B,'夜莺鸣唱，响度范围17LU，易吸引注意，不作入睡默认'),
 'sound-evening-birds-01':(B,'结尾鸟声渐止至近静音，适合一次性播放而非循环'),'sound-cafe-01':(B,'需人工确认可辨人声/背景音乐及人格权'),
 'sound-mast-wind-01':(B,'桅杆啸叫为音调性尖声，响度范围16LU，风险高'),'sound-rowing-01':(B,'拟音录音，划桨间有停顿，循环需重新剪辑'),
 'sound-metro-01':(D,'响度范围14LU、突发声多，疑有刹车/报站，不宜助眠'),'sound-washer-01':(D,'发布者描述背景有人打电话，含可辨人声'),
 'sound-forest-edge-01':(D,'约90%时间近静音，即使加增益也只能到-45.5LUFS，不适合作底声'),'sound-countryside-01':(D,'发布者注明话筒风噪，突发声与响度范围都大'),
 'asmr-cloth-01':(D,'源页为旗帜在风中飘动，应改归环境/风；响度低且瞬态多'),'asmr-cloth-02':(D,'源页为旗帜在风中飘动，应改归环境/风再评估'),
 'asmr-leaves-01':(D,'脚步踩叶，约32%近静音，瞬态尖，不是常规助眠ASMR'),'asmr-gravel-01':(D,'脚步踩碎石，瞬态风险，不是常规助眠ASMR'),'asmr-typewriter-01':(D,'含打字机铃、原件67个满幅样本、约25%停顿'),
 # 补充批次 sound-supplement-2026-10-29
 'sound-rain-roof-02':(A,'#1293车顶雨的续段，可与sound-rain-roof-01衔接'),'sound-waves-beach-02':(A,'6分钟远景细浪；原件26个满幅样本需听'),
 'sound-mountain-stream-01':(A,'5分钟稳定溪流，响度范围0.2LU；源页写“远离道路”，road提示为误报'),'sound-mountain-stream-02':(A,'同地点第二段，同样平稳；与01差异待听'),
 'sound-night-meadow-01':(A,'5分钟夜间蟋蟀，偶有蛙声；高频偏多，听是否刺耳'),'sound-wind-indoor-01':(A,'室内隔窗听风暴，平稳；听有无撞击声'),
 'sound-eurostar-tunnel-01':(A,'隧道内列车低频底声，平稳；听有无广播'),'sound-small-dam-01':(A,'稳定落水，可替换28秒小瀑布'),
 'asmr-purring-01':(A,'猫呼噜，平稳低频'),'asmr-purring-02':(A,'猫呼噜第二段；首尾电平差4.6dB，循环需衔接'),'asmr-clock-01':(A,'机械钟滴答，极平稳；部分人对滴答敏感，不作默认'),
 'sound-rain-barrow-01':(B,'响度低（-40 LUFS），需加增益；与篷布条目差异待听'),'sound-dellec-03':(B,'卵石撞击瞬态，峰值限制下最高-32.2 LUFS'),
 'sound-wind-shrub-01':(B,'结尾风势减弱11dB，响度范围12LU，需裁剪再循环'),'sound-house-room-01':(B,'源页说明应极低音量使用，适合作为混音底层'),
 'sound-fireplace-04':(B,'火声爆裂瞬态多，约15%近静音；需压缩后再判断，暂为唯一可救的长火声'),
 'asmr-newspaper-01':(B,'翻页之间约36%停顿属动作本身；响度低，需轻压缩'),'asmr-rainstick-01':(B,'多种摇法，响度范围15LU，更适合过渡音而非循环'),
 'sound-fireplace-03':(D,'约92%时间近静音、响度范围21LU，只剩零星爆裂，不适合作连续火声'),'sound-branch-fire-03':(D,'约97%时间近静音，结尾渐止，不适合作连续火声'),
}
for k in ['nature-rain-02','nature-fire-01','nature-fire-02','sound-waterfall-01','sound-fan-01','asmr-tapping-01','asmr-tapping-02','asmr-pages-01','asmr-pages-02','asmr-brushing-01','asmr-brushing-02','asmr-writing-01','asmr-writing-02','asmr-paper-01']:
 EDITORIAL[k]=(C,'不足60秒，只能作混音点缀或等待长版替换')
VOICE_WORDS=re.compile(r'\b(talk\w*|voices?|speak\w*|people|crowd|chatter|conversation|announce\w*|radio|music|phone|children|laugh\w*|bell|horn|siren|dog|thunder|storm|brak\w*|road|traffic|harvesters?|stop|footsteps?|steps|computer|flag)\b',re.I)
def analyse(x):
 p=ROOT/x['distribution']['path'];a=decode(p);m=a.mean(axis=1);e=ebur128(p)
 r400=db(win_rms(m,int(.4*SR)));r50=db(win_rms(m,int(.05*SR)));med=float(np.median(r400))
 f,ps=spectrum(m);cent=float((f*ps).sum()/ps.sum());b=bands(f,ps)
 l,rr=a[:,0]-a[:,0].mean(),a[:,1]-a[:,1].mean();corr=float(np.dot(l,rr)/(np.linalg.norm(l)*np.linalg.norm(rr)+1e-12))
 s=seam(m);desc=publisher_desc(x['source']['evidence_paths'])
 met=dict(**e,median_400ms_db=round(med,1),p95_minus_median_db=round(float(np.percentile(r400,95)-med),1),max400_minus_median_db=round(float(r400.max()-med),1),max50_minus_median_db=round(float(r50.max()-med),1),
  bursts_400ms_over_10db=int((r400>med+10).sum()),near_silent_ratio=round(float((r400<-60).mean()),3),spectral_centroid_hz=round(cent),band_share={k:round(v,3) for k,v in b.items()},stereo_correlation=round(corr,3),loop_seam=s)
 gain_to_ref=REF_LUFS-e['integrated_lufs'];gain_cap=TP_CEIL-e['true_peak_dbtp'];gain=min(gain_to_ref,gain_cap)
 flags=[]
 if x['duration_seconds']<60:flags.append('短原料<60s')
 if x['qa']['source_fullscale_samples']:flags.append(f"原件满幅样本{x['qa']['source_fullscale_samples']}")
 if e['integrated_lufs']<-40:flags.append('整体响度过低')
 if gain<gain_to_ref-0.5:flags.append(f'峰值余量不足，最多只能到{e["integrated_lufs"]+gain:.1f}LUFS')
 if met['max400_minus_median_db']>12 or met['bursts_400ms_over_10db']>3:flags.append('突发响声/动态起伏大')
 if met['max50_minus_median_db']>22:flags.append('尖锐瞬态')
 if e['lra_lu']>10:flags.append('响度范围大')
 if met['near_silent_ratio']>.1:flags.append('含较多近静音段')
 if cent>4000 or b['air_6k_12k']>.25:flags.append('偏亮/高频多')
 if b['low_20_250']>.6:flags.append('低频主导')
 if s['level_diff_db']<-10:flags.append('结尾明显变弱/停止')
 crossfaded='crossfade' in str(x['production'].get('method',''))
 if not crossfaded and (abs(s['level_diff_db'])>3 or s['band_shape_diff_db']>3):flags.append('首尾差异大，直接循环可能有接缝')
 hits=sorted({h.lower() for h in VOICE_WORDS.findall(desc)})
 if hits:flags.append('发布者描述含:'+'/'.join(hits))
 info=['近似单声道']*(corr>.98)
 note=EDITORIAL.get(x['content_id'])
 return dict(content_id=x['content_id'],title=x['title'],subgroup=x['subgroup'],category=x['category'],duration_seconds=round(x['duration_seconds'],1),distribution_sha256=x['distribution']['sha256'],publisher_description=desc,metrics=met,
  suggested_playback_gain_db=round(gain,1),suggested_level_lufs=round(e['integrated_lufs']+gain,1),risk_flags=flags,info_flags=info,editorial_review=dict(zip(['tier','note'],note)) if note else None,basis='tool_measurement_only',human_listening='not_performed')
def main():
 lib=json.loads((OUT/'library.json').read_text(encoding='utf-8'));rows=[]
 for x in lib['items']:
  if x['primary_group']!='sound':continue
  rows.append(analyse(x));print(x['content_id'],rows[-1]['risk_flags'],flush=True)
 out=dict(schema_version=1,date='2026-10-29',reference_lufs=REF_LUFS,true_peak_ceiling_dbtp=TP_CEIL,scope='声音60条试听前客观筛查；只是工具测量，不代替人工试听或判断助眠适配',items=rows)
 (OUT/'声音客观筛查.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
 brief={r['content_id']:dict(tier=r['editorial_review']['tier'],note=r['editorial_review']['note'],flags=r['risk_flags'],gain=r['suggested_playback_gain_db'],sha256=r['distribution_sha256']) for r in rows if r['editorial_review']}
 (OUT/'sound-screening-data.js').write_text('window.SOUND_SCREENING='+json.dumps(brief,ensure_ascii=False).replace('</','<\\/')+';',encoding='utf-8')
 with (OUT/'声音客观筛查.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow(['content_id','title','subgroup','category','duration_s','integrated_lufs','lra_lu','true_peak_dbtp','max400_minus_median_db','near_silent_ratio','centroid_hz','stereo_corr','seam_level_diff_db','seam_band_shape_diff_db','suggested_gain_db','suggested_level_lufs','risk_flags','tier','editorial_note','publisher_description'])
  for r in rows:
   m=r['metrics'];w.writerow([r['content_id'],r['title'],r['subgroup'],r['category'],r['duration_seconds'],m['integrated_lufs'],m['lra_lu'],m['true_peak_dbtp'],m['max400_minus_median_db'],m['near_silent_ratio'],m['spectral_centroid_hz'],m['stereo_correlation'],m['loop_seam']['level_diff_db'],m['loop_seam']['band_shape_diff_db'],r['suggested_playback_gain_db'],r['suggested_level_lufs'],';'.join(r['risk_flags']),(r['editorial_review'] or {}).get('tier',''),(r['editorial_review'] or {}).get('note',''),r['publisher_description']])
if __name__=='__main__':main()
