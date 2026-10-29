from pathlib import Path
import json,subprocess,re,math
import numpy as np
from build_audio import decode, SR
ROOT=Path(__file__).resolve().parents[1]

def measure(path,log):
    p=subprocess.run(['ffmpeg','-nostats','-i',str(path),'-af','ebur128=peak=true','-f','null','-'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
    text=p.stderr.decode('utf-8',errors='replace');log.write_text(text,encoding='utf-8')
    tail=text[text.rfind('Summary:'):]
    loud=re.search(r'I:\s+(-?[\d.]+) LUFS',tail)
    true=re.search(r'Peak:\s+(-?[\d.]+) dBFS',tail)
    return dict(integrated_lufs=float(loud[1]) if loud else None,true_peak_dbfs=float(true[1]) if true else None,log=log.relative_to(ROOT).as_posix())

def main():
    rows=json.loads((ROOT/'evidence/audio/processed.json').read_text(encoding='utf-8'))
    out=[]
    for row in rows:
        cid=row['content_id']; print('QA',cid,flush=True)
        result=dict(content_id=cid,date='2026-10-28',human_listening='not_performed',no_speech_check='not_performed',transient_check='tool_candidates_only_requires_listening',loop_audition='not_performed')
        for label in ['master','distribution']:
            prop=row[label+'_info']; path=ROOT/prop['path']
            result[label]=measure(path,ROOT/f'evidence/audio/{cid}-{label}-loudness.log')
            result[label]['sample_peak_dbfs']=prop['sample_peak_dbfs']
        prop=row['master_info']
        result['loop_tool_check']=dict(boundary_step=prop['boundary_step'],internal_step_p999=prop['internal_step_p999'],not_outlying=prop['boundary_step']<=max(prop['internal_step_p999']*2,1e-5),method='boundary vs internal sample increments; three cycles algebraically concatenate identical wrap junctions; not a perceptual verdict',continuous_loops_to_audition=3)
        result['prominent_windows_seconds']=prop['prominent_windows_seconds']
        result['tool_pass']=all(result[k]['sample_peak_dbfs']<=-1 and result[k]['true_peak_dbfs'] is not None and result[k]['true_peak_dbfs']<=-1 for k in ['master','distribution'])
        (ROOT/f'evidence/audio/{cid}-qa.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
        out.append(result)
        (ROOT/'evidence/audio/qa-summary.json').write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding='utf-8')
    print('DONE',len(out),sum(r['tool_pass'] for r in out),flush=True)

if __name__=='__main__':main()
