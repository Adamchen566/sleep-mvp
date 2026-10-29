from pathlib import Path
import subprocess,json,re,hashlib,csv,html
ROOT=Path(__file__).resolve().parents[1]
P=ROOT/'supplements/interview-arts-01'
SOURCE='https://eprints.staffs.ac.uk/7647/'
LICENSE='https://creativecommons.org/licenses/by/4.0/'
TITLE='Taming your Inner Artist podcast - Episode 2 - Rob Marsden Interview'
AUTHOR='Sharon Coleclough, Agata Lulkowska and Robert Marsden'
def cmd(args):
    p=subprocess.run(args,capture_output=True,check=True);return p.stderr.decode('utf-8',errors='replace')
def probe(p):
    r=subprocess.run(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(p)],capture_output=True,check=True)
    j=json.loads(r.stdout);s=j['streams'][0]
    return dict(path=p.relative_to(ROOT).as_posix(),bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),duration_seconds=float(j['format']['duration']),codec=s['codec_name'],sample_rate=int(s['sample_rate']),channels=s['channels'],bit_rate=int(s.get('bit_rate',j['format']['bit_rate'])))
def main():
    orig=P/'originals/Rob-Marsden-interview-original.mp3';dist=P/'interview-arts-01.mp3'
    log=cmd(['ffmpeg','-nostats','-i',str(orig),'-af','volumedetect','-f','null','-'])
    (P/'evidence/original-volume.log').write_text(log,encoding='utf-8')
    peak=float(re.findall(r'max_volume: ([-\d.]+) dB',log)[-1]);gain=min(0,-12.5-peak)
    cmd(['ffmpeg','-v','error','-y','-i',str(orig),'-vn','-af',f'volume={gain}dB','-map_metadata','0','-c:a','libmp3lame','-b:a','192k',str(dist)])
    log=cmd(['ffmpeg','-nostats','-i',str(dist),'-af','ebur128=peak=true','-f','null','-']);(P/'evidence/distribution-loudness.log').write_text(log,encoding='utf-8')
    tail=log[log.rfind('Summary:'):];tp=float(re.findall(r'Peak:\s+([-\d.]+) dBFS',tail)[-1]);lufs=float(re.findall(r'I:\s+([-\d.]+) LUFS',tail)[-1]);assert tp<=-1,tp
    notice=f'{TITLE} (2023), by {AUTHOR}. Source: {SOURCE} . Licensed under Creative Commons Attribution 4.0 International: {LICENSE} . Local playback copy: full duration retained; volume changed by {gain:.2f} dB and re-encoded to MP3 192 kbps. No endorsement implied. Supplied without warranties; license legal code: https://creativecommons.org/licenses/by/4.0/legalcode.en .'
    item=dict(content_id='interview-arts-01',title='Rob Marsden 访谈：戏剧创作与研究',original_title=TITLE,kind='interview',category='arts',language='en',intro='英语访谈；戏剧导演、研究者及教育者Rob Marsden与Sharon Coleclough、Agata Lulkowska讨论以实践开展研究的方法。简介依据大学官方存档，未逐字听校。',author=AUTHOR,source_url=SOURCE,source_id='staffs-7647',publication_year=2023,import_date='2026-10-28',original=probe(orig),distribution=probe(dist),loop=False,has_vocals=True,license='CC BY 4.0',license_url=LICENSE,attribution=notice,rights_status='specific_file_cc_by_4_0_verified_from_university_repository',app_web_playback='许可覆盖复制、传播及商业使用；必须保留署名/来源/许可/修改说明等条件',editing_mixing='CC BY 4.0允许；本批不剪内容、不混音、不循环',additional_restrictions='不得暗示受访者代言；不得施加限制许可权利的条款或技术措施；人格权等未作独立法律担保',source_evidence='supplements/interview-arts-01/evidence/source.html',rights_evidence='supplements/interview-arts-01/evidence/cc-by-4.0-legalcode.html',processing=dict(method='gain_only_then_mp3_encoding',gain_db=gain,preserved_full_recording=True,source_is_lossy=True,note='原始MP3完整保留；兼容性试听版仅一次由原件重编码，无音质提升承诺；未制作伪高质量母版',tools=cmd_version()),qa=dict(decode='passed',true_peak_dbfs=tp,integrated_lufs=lufs,human_listening='not_performed',speech_fact_review='not_performed',advert_music_review='not_performed',browser_playback='not_tested'),status='imported_for_audition_not_release',ready_for_integration=False,publishable=False,recommendation='仅作用户手选访谈样本，长篇英语、信息密度与情绪待试听；不承诺适合助眠',scope_note='用户新增要求的补充条目，不计入原42条目标、26条基础声音或16篇合成稿件')
    (P/'catalog.json').write_text(json.dumps(item,ensure_ascii=False,indent=2),encoding='utf-8')
    (P/'ATTRIBUTION.txt').write_text(notice+'\n',encoding='utf-8')
    duration=item['distribution']['duration_seconds'];mins=int(duration//60);secs=round(duration%60)
    readme=f'''# 新增免费访谈样本\n\nRob Marsden 访谈：戏剧创作与研究\n\n- 语言：英语；实际时长：{mins}分{secs}秒。\n- 出版：2023年；作者/参与者：{AUTHOR}。\n- 官方来源：{SOURCE}\n- 单文件许可：CC BY 4.0，允许商业分发与修改，须落实署名、来源、许可链接、修改标注及无额外限制等条件。\n- 署名原文与完整修改说明：`ATTRIBUTION.txt`；许可原页/法律文本及来源页面在 `evidence/`。\n- 已保存完整原始MP3及试听版。内容未剪辑、未变速、未循环、未混音，只衰减音量并编码。\n- 工具解码通过；分发版真峰值{tp:.1f}dBFS，低于−1dBFS。\n- 未实际人工试听，未逐字核对内容，也未排查全程广告、音乐或情绪刺激；尚非正式发布资产。\n- 首选Esther Griffith录音下载遇到Wikimedia持续429限流，按站点要求停止，未绕过；未将其网页登记成已导入文件。最终只导入本条大学官方录音。\n\n这是本轮用户新增的第1条访谈补充样本，不改变原42条目标范围，不修改应用代码、数据库或OPC记录。可从 `试听.html` 打开播放器，或直接播放MP3。\n'''
    (P/'README.md').write_text(readme,encoding='utf-8')
    e=html.escape
    page=f'<!doctype html><meta charset="utf-8"><title>免费访谈试听</title><main style="max-width:800px;margin:40px auto;font:18px/1.8 system-ui;padding:20px"><h1>Rob Marsden 访谈</h1><p>英语 · {mins}分{secs}秒 · 戏剧创作与研究</p><audio controls preload="metadata" src="interview-arts-01.mp3" style="width:100%"></audio><p>已导入内容工作区，待人工试听；尚未接入正式应用。</p><p>来源：<a href="{SOURCE}">斯塔福德郡大学官方存档</a> · <a href="{LICENSE}">CC BY 4.0</a></p><p>{e(notice)}</p><p><a href="README.md">导入说明</a> · <a href="catalog.json">元数据与检测</a> · <a href="../../试听与审核.html">返回内容总览</a></p></main>'
    (P/'试听.html').write_text(page,encoding='utf-8')
    for name in ['inventory','sources','rights','qa']:
        row={'inventory':dict(content_id=item['content_id'],title=item['title'],kind='interview',category='arts',status=item['status'],file_path=item['distribution']['path'],source_id=item['source_id'],rights_status=item['rights_status'],qa_status='工具检测通过；待人工试听',missing_reason='全程试听、广告音乐及事实审核未完成'), 'sources':dict(source_id=item['source_id'],title=TITLE,author=AUTHOR,url=SOURCE,original_filename="Taming Your Inner Artist's podcast - Episode 2.mp3",download_date='2026-10-28',sha256=item['original']['sha256']), 'rights':dict(content_id=item['content_id'],license='CC BY 4.0',license_url=LICENSE,attribution=notice,source_evidence=item['source_evidence']), 'qa':dict(content_id=item['content_id'],duration_seconds=duration,true_peak_dbfs=tp,decode='passed',human_listening='not_performed',publishable=False)}[name]
        with (P/f'{name}.csv').open('w',encoding='utf-8-sig',newline='') as f:
            w=csv.DictWriter(f,fieldnames=row.keys());w.writeheader();w.writerow(row)
    entry='<section id="interview-supplement"><h2>新增免费访谈 · 1条</h2><p><a href="supplements/interview-arts-01/试听.html">Rob Marsden 访谈：戏剧创作与研究</a> · 英语 · '+f'{mins}分{secs}秒'+' · CC BY 4.0 · 已导入，待人工试听。</p><p>补充条目单列，不计入原42条目标。署名与许可已随播放器保留。</p></section>'
    home=ROOT/'试听与审核.html';text=home.read_text(encoding='utf-8')
    if 'id="interview-supplement"' not in text:home.write_text(text.replace('<script>',entry+'<script>',1),encoding='utf-8')
    home=ROOT/'README.md';text=home.read_text(encoding='utf-8').replace('| 人声音频 | 0 |','| 合成人声音频（知识/故事） | 0 |')
    if '## 新增免费访谈' not in text:text+='\n## 新增免费访谈\n\n本轮按用户新增要求导入1条访谈（原42条之外）：Rob Marsden，英语，'+f'{mins}分{secs}秒'+'，CC BY 4.0。见 [访谈试听](supplements/interview-arts-01/试听.html) 与 [导入说明](supplements/interview-arts-01/README.md)。已下载完整原件与试听版，工具检测通过，待人工试听；尚未写入应用数据库或正式可发布目录。\n'
    home.write_text(text,encoding='utf-8')
    print(json.dumps(dict(id=item['content_id'],duration_seconds=duration,true_peak_dbfs=tp,source_sha256=item['original']['sha256'],distribution_sha256=item['distribution']['sha256'],status=item['status']),indent=2))
def cmd_version():
    r=subprocess.run(['ffmpeg','-version'],capture_output=True,check=True);return r.stdout.decode().splitlines()[0]
if __name__=='__main__':main()
