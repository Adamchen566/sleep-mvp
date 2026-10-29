"""Guard against MP3 peak overshoot. Re-encode from lossless master, never MP3-to-MP3."""
from pathlib import Path
import json,math
import numpy as np
from build_audio import decode,encode,info
ROOT=Path(__file__).resolve().parents[1]
def main():
    rows=json.loads((ROOT/'evidence/audio/processed.json').read_text(encoding='utf-8'))
    for row in rows:
        prop=row['distribution_info'];path=ROOT/prop['path']
        gain_db=min(0,-12.25-prop['sample_peak_dbfs'])
        if gain_db<0:
            x=decode(ROOT/row['master_info']['path'])
            encode(x*10**(gain_db/20),path,'libmp3lame')
            prop=info(path)
            if prop['sample_peak_dbfs']>-12:
                gain_db+=-12.25-prop['sample_peak_dbfs']
                encode(x*10**(gain_db/20),path,'libmp3lame');prop=info(path)
            row['distribution_info']=prop
        row['production']['distribution_gain_from_master_db']=gain_db
        row['production']['distribution_note']='MP3解码后峰值复查；必要时从无损母版衰减后重编码，不做有损文件的反复转码。母版与分发版增益可能不同。'
        (ROOT/f'evidence/audio/{row["content_id"]}.json').write_text(json.dumps(row,ensure_ascii=False,indent=2),encoding='utf-8')
        print(row['content_id'],round(prop['sample_peak_dbfs'],2),round(gain_db,2),flush=True)
    (ROOT/'evidence/audio/processed.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),encoding='utf-8')
if __name__=='__main__':main()
