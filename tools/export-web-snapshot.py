"""Export the current web/API source without credentials, databases or caches."""
from pathlib import Path
import hashlib,json,shutil
ROOT=Path(__file__).resolve().parents[1]
PARENT=Path(r'C:\Users\20563\Documents\眠屿网页');DEST=PARENT/'已接入App源码'
if not DEST.resolve().is_relative_to(PARENT.resolve()):raise ValueError('Export leaves the requested folder')
if DEST.exists():raise FileExistsError('Snapshot already exists; do not overwrite user edits')
files=set()
for folder in ['apps/client/src','apps/client/public','apps/api/src','packages/contracts/src','packages/playback/src','tests/unit','tests/integration','tests/browser','tools','docs/design-reference-v12','docs/product','docs/content','docs/development','docs/deployment']:
    for path in (ROOT/folder).rglob('*'):
        if path.is_file() and not any(part in ['node_modules','.tools','__pycache__','data','.git'] for part in path.relative_to(ROOT).parts) and path.suffix not in ['.pyc','.db','.log']:files.add(path)
for name in ['package.json','package-lock.json','.gitignore','.env.example','apps/client/package.json','apps/client/index.html','apps/client/tsconfig.json','apps/client/vite.config.ts','apps/client/capacitor.config.ts','apps/api/package.json','apps/api/tsconfig.json','packages/contracts/package.json','packages/playback/package.json']:
    path=ROOT/name
    if path.is_file():files.add(path)
DEST.mkdir(parents=True,exist_ok=False);records=[]
for path in sorted(files):
    relative=path.relative_to(ROOT);target=DEST/relative;target.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(path,target)
    source_hash=hashlib.sha256(path.read_bytes()).hexdigest();target_hash=hashlib.sha256(target.read_bytes()).hexdigest()
    if source_hash!=target_hash:raise RuntimeError('Snapshot mismatch: '+str(relative))
    records.append({'path':relative.as_posix(),'bytes':target.stat().st_size,'sha256':target_hash})
(DEST/'.opc/stages/06/evidence').mkdir(parents=True,exist_ok=True)
(DEST/'README.md').write_text('''# 眠屿：已接入App的网页源码快照

2026-10-28，视觉依据上一级文件夹的设计v1.2。此目录保存已接入真实音频、账号、同步、反馈及稿件的React网页与本地API源码；上一级dist仍是原始独立设计原型，未被覆盖。

当前运行的测试页面：http://localhost:5176/?preview=1 。不需要启动本副本即可查看当前运行版。

本副本包含：前端src/public、27条新音频及旧8条技术音频、16篇稿件、6套新组合、共享契约/播放逻辑、API源码、依赖锁、运行脚本和测试代码。没有复制node_modules、.tools、原始素材工作区、真实数据库、会话、密钥、.env或安卓工程/SDK。测试中的密码均为公开的隔离测试夹具，非用户密码。

独立运行需Node24.16或兼容版本，在本目录执行npm.cmd ci、npm.cmd run dev。默认网页5173、API4174；主工程当前已有API占用4174，独立运行前请停止自己的旧服务或一致调整端口和允许来源。npm.cmd run build可构建网页。首次启动API会创建空数据库，不含已有账号和反馈。

网页可尝试自动播放；浏览器阻止时首次普通触碰解锁。最多3轨、默认30分钟，菜单内有账户/反馈/收藏/定时。TTS和DeepSeek尚未接通，没有付费AI调用。此快照用于网页开发，不是可安装APK或公开发布包。

浏览器测试另外需要Playwright和本机Chrome；音频验证需要ffmpeg/ffprobe。测试代码默认寻找项目.tools/python，若未安装需自行准备测试运行环境。音频/设计导入脚本依赖原始工作区及原设计文件夹，本快照已有接入后资产，不含1GiB以上的素材原件。

实际构建及浏览器检查在主工程执行通过；复制后逐文件SHA256已核对，见源码校验.json。本副本未重新安装依赖或启动另一个服务。
''',encoding='utf-8')
(DEST/'源码校验.json').write_text(json.dumps({'date':'2026-10-28 Australia/Sydney','source':str(ROOT),'scope':'web-and-local-api-source-snapshot-no-user-data','verified_files':len(records),'total_bytes':sum(x['bytes'] for x in records),'files':records},ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'folder':str(DEST),'verified_files':len(records),'bytes':sum(x['bytes'] for x in records)},ensure_ascii=False))
