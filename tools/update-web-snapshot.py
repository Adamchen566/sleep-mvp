"""Update our exported source only when the previous exported hash still matches.

Preserve unrelated or user-edited files; never copy credentials or databases.
"""
from pathlib import Path,PurePosixPath
import ast,hashlib,json,shutil
ROOT=Path(__file__).resolve().parents[1]
PARENT=Path(r'C:\Users\20563\Documents\眠屿网页');DEST=PARENT/'已接入App源码'
def digest(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def target(relative):
    parts=PurePosixPath(relative)
    if parts.is_absolute() or '..' in parts.parts or ':' in relative:raise ValueError('Unsafe snapshot path')
    out=DEST.joinpath(*parts.parts)
    if not out.resolve().is_relative_to(DEST.resolve()):raise ValueError('Snapshot leaves destination')
    return out
if not DEST.resolve().is_relative_to(PARENT.resolve()):raise ValueError('Invalid export folder')
manifest=DEST/'源码校验.json';old=json.loads(manifest.read_text(encoding='utf-8'))
previous={row['path']:row for row in old['files']};files=set()
# The first exporter did not include its generated README in the hash manifest.
# Adopt that one file only if its complete content still equals our old template.
readme=DEST/'README.md'
for node in ast.walk(ast.parse((ROOT/'tools/export-web-snapshot.py').read_text(encoding='utf-8'))):
    if isinstance(node,ast.Call) and isinstance(node.func,ast.Attribute) and node.func.attr=='write_text' and node.args and isinstance(node.args[0],ast.Constant) and isinstance(node.args[0].value,str) and node.args[0].value.startswith('# 眠屿：'):
        if readme.exists() and readme.read_text(encoding='utf-8')==node.args[0].value:previous['README.md']={'sha256':digest(readme)}
for folder in ['apps/client/src','apps/client/public','apps/api/src','packages/contracts/src','packages/playback/src','tests/unit','tests/integration','tests/browser','tools','docs/design-reference-v12','docs/product','docs/content','docs/development','docs/deployment']:
    for path in (ROOT/folder).rglob('*'):
        if path.is_file() and not any(part in ['node_modules','.tools','__pycache__','data','.git'] for part in path.relative_to(ROOT).parts) and path.suffix not in ['.pyc','.db','.log'] and not path.name.startswith('.env'):files.add(path)
for name in ['README.md','package.json','package-lock.json','.gitignore','.env.example','apps/client/package.json','apps/client/index.html','apps/client/tsconfig.json','apps/client/vite.config.ts','apps/client/capacitor.config.ts','apps/api/package.json','apps/api/tsconfig.json','packages/contracts/package.json','packages/playback/package.json','docs/README.md']:
    if (ROOT/name).is_file():files.add(ROOT/name)
updated=[];added=[];conflicts=[];records=[]
for path in sorted(files):
    relative=path.relative_to(ROOT).as_posix();out=target(relative);source_hash=digest(path)
    if out.exists() and digest(out)!=source_hash:
        before=previous.get(relative)
        if not before or digest(out)!=before['sha256']:
            conflicts.append(relative);continue
    if not out.exists() or digest(out)!=source_hash:
        (updated if out.exists() else added).append(relative);out.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(path,out)
    if digest(out)!=source_hash:raise RuntimeError('Snapshot hash mismatch: '+relative)
    records.append({'path':relative,'bytes':out.stat().st_size,'sha256':source_hash})
# Carry previous unselected records forward only while they remain unchanged.
selected={path.relative_to(ROOT).as_posix() for path in files}
for relative,row in previous.items():
    if relative not in selected:
        out=target(relative)
        if out.is_file() and digest(out)==row['sha256']:records.append(row)
        else:conflicts.append(relative)
manifest.write_text(json.dumps({'date':'2026-10-29 Australia/Sydney','source':str(ROOT),'scope':old['scope'],'verified_files':len(records),'total_bytes':sum(r['bytes'] for r in records),'conflicts_preserved':conflicts,'files':sorted(records,key=lambda r:r['path'])},ensure_ascii=False,indent=2),encoding='utf-8')
report={'date':'2026-10-29 Australia/Sydney','folder':str(DEST),'updated':updated,'added':added,'conflicts_preserved':conflicts,'verified_files':len(records),'secrets_and_user_data_copied':False}
(ROOT/'.opc/stages/06/evidence/source-snapshot-deepseek-update.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps(report,ensure_ascii=False))
