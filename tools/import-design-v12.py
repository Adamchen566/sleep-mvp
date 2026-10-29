"""Copy the user-designated visual reference; never edit the source folder."""
from pathlib import Path
import hashlib,json,shutil
ROOT=Path(__file__).resolve().parents[1];SOURCE=Path(r'C:\Users\20563\Documents\眠屿网页')
DEST=ROOT/'apps/client/public/design-v12';DEST.mkdir(parents=True,exist_ok=True)
for path in (SOURCE/'dist/assets').iterdir():
    if path.is_file():
        target=DEST/'assets'/path.name;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(path,target)
for name in ['styles.css','minimal.css']:
    css=(SOURCE/'dist'/name).read_text(encoding='utf-8-sig').replace('assets/','/design-v12/assets/')
    (ROOT/'apps/client/src/styles'/('reference-v12-'+name)).write_text(css,encoding='utf-8')
reference=ROOT/'docs/design-reference-v12';reference.mkdir(parents=True,exist_ok=True)
for src,dst in [('README.md','README.md'),('docs/frontend-design.md','frontend-design.md'),('docs/verification.md','verification.md')]:shutil.copy2(SOURCE/src,reference/dst)
evidence={'date':'2026-10-28','source':str(SOURCE),'design_version':'1.2','source_files':{name:hashlib.sha256((SOURCE/'dist'/name).read_bytes()).hexdigest() for name in ['index.html','styles.css','minimal.css','app.js','audio.js']},'adaptation':'React app reuses real audio/catalog/account/feedback; max3 tracks and30min timer retained; prototype offline account/export feedback and max5 not substituted.'}
(reference/'import.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'reference':str(reference),'icon_files':len(list((DEST/'assets').iterdir()))},ensure_ascii=False))
