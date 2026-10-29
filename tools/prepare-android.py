"""Download verified portable Android tooling into this project, without changing system settings."""
import hashlib,json,pathlib,urllib.request,zipfile,subprocess
ROOT=pathlib.Path(__file__).resolve().parents[1]
TARGET=ROOT/'.tools'
SDK_TOOLS=pathlib.Path(ROOT.anchor)/'sleep-mvp-tools-01a17c09'
def download(url,name,expected):
    destination=TARGET/'downloads'/name
    destination.parent.mkdir(parents=True,exist_ok=True)
    if not destination.exists():
        print('Downloading '+name,flush=True)
        # Windows curl uses the OS certificate store. Do not disable TLS verification.
        subprocess.run(['curl.exe','--fail','--location','--silent','--show-error','--max-time','300','--output',str(destination),url],check=True)
    checksum=hashlib.sha256(destination.read_bytes()).hexdigest()
    if checksum.lower()!=expected.lower():raise RuntimeError('Checksum mismatch: '+name)
    print('Verified '+name,flush=True)
    return destination
def extract(archive,destination):
    destination.mkdir(parents=True,exist_ok=True)
    with zipfile.ZipFile(archive) as bundle:
        for item in bundle.infolist():
            resolved=(destination/item.filename).resolve()
            if not resolved.is_relative_to(destination.resolve()):raise RuntimeError('Unsafe zip path')
        bundle.extractall(destination)
request=urllib.request.Request('https://api.adoptium.net/v3/assets/latest/21/hotspot?architecture=x64&image_type=jdk&os=windows&vendor=eclipse',headers={'User-Agent':'sleep-mvp-dev'})
metadata=json.load(urllib.request.urlopen(request,timeout=30))[0]
package=metadata['binary']['package']
archive=download(package['link'],package['name'],package['checksum'])
if not list((TARGET/'jdk').glob('*/bin/java.exe')):extract(archive,TARGET/'jdk')
archive=download('https://dl.google.com/android/repository/commandlinetools-win-15859902_latest.zip','commandlinetools-win-15859902_latest.zip','90ae805d20434428bffcb699c290860f19bb5f66a67e6b330067e3de801fb04a')
if not (SDK_TOOLS/'sdk/.extraction-complete').exists():
    with zipfile.ZipFile(archive) as bundle:
        destination=SDK_TOOLS/'sdk/cmdline-tools/latest'
        for item in bundle.infolist():
            relative=pathlib.PurePosixPath(item.filename)
            if relative.parts[0]!='cmdline-tools':raise RuntimeError('Unexpected archive structure')
            target=destination.joinpath(*relative.parts[1:])
            if not target.resolve().is_relative_to(destination.resolve()):raise RuntimeError('Unsafe archive')
            if item.is_dir():target.mkdir(parents=True,exist_ok=True)
            else:
                target.parent.mkdir(parents=True,exist_ok=True)
                target.write_bytes(bundle.read(item))
    (SDK_TOOLS/'sdk/.extraction-complete').write_text('verified archive extracted',encoding='utf-8')
result={'jdk':str(next((TARGET/'jdk').glob('*/bin/java.exe')).parents[1]),'sdk':str(SDK_TOOLS/'sdk'),'gradle_cache':str(SDK_TOOLS/'gradle-cache'),'jdk_version':metadata['version']['semver'],'sdk_archive_sha256':'90ae805d20434428bffcb699c290860f19bb5f66a67e6b330067e3de801fb04a'}
(TARGET/'android-paths.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
(ROOT/'apps/client/android/local.properties').write_text('sdk.dir='+str(SDK_TOOLS/'sdk').replace('\\','/')+'\n',encoding='utf-8')
print(json.dumps(result,indent=2),flush=True)
