from pathlib import Path
import json, subprocess, hashlib, math, platform
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
SR=48000

def run(args,**kw):
    return subprocess.run(args,check=True,stdout=subprocess.PIPE,stderr=subprocess.PIPE,**kw)

def decode(path,filters=None):
    args=['ffmpeg','-v','error','-i',str(path)]
    if filters: args+=['-af',filters]
    args+=['-ar',str(SR),'-ac','2','-f','f32le','pipe:1']
    return np.frombuffer(run(args).stdout,dtype='<f4').reshape(-1,2).copy()

def encode(x,path,codec):
    args=['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','pipe:0','-c:a',codec]
    if codec=='libmp3lame': args+=['-b:a','192k','-write_xing','1']
    args += [str(path)]
    run(args,input=x.astype('<f4').tobytes())

def info(path):
    p=json.loads(run(['ffprobe','-v','error','-show_format','-show_streams','-of','json',str(path)]).stdout)
    s=p['streams'][0]; x=decode(path)
    peak=float(np.max(np.abs(x))); rms=float(np.sqrt(np.mean(x.astype('float64')**2)))
    # Compare actual wrap step to within-file first differences; does not replace listening.
    jumps=np.max(np.abs(np.diff(x,axis=0)),axis=1)
    step=float(np.max(np.abs(x[-1]-x[0])))
    windows=x[:len(x)//4800*4800].reshape(-1,4800,2)
    energy=np.sqrt(np.mean(windows.astype('float64')**2,axis=(1,2)))
    prominent=np.argsort(energy)[-5:][::-1]*0.1
    return dict(path=path.relative_to(ROOT).as_posix(),bytes=path.stat().st_size,sha256=hashlib.sha256(path.read_bytes()).hexdigest(),duration_seconds=len(x)/SR,container_duration_seconds=float(p['format']['duration']),sample_rate=int(s['sample_rate']),channels=s['channels'],codec=s['codec_name'],bit_rate=int(s.get('bit_rate',p['format'].get('bit_rate',0))),bits_per_sample=int(s.get('bits_per_raw_sample') or s.get('bits_per_sample') or 0),sample_peak_dbfs=20*math.log10(max(peak,1e-12)),rms_dbfs=20*math.log10(max(rms,1e-12)),clipped_samples=int(np.sum(np.abs(x)>=1)),boundary_step=step,internal_step_p999=float(np.quantile(jumps,.999)),prominent_windows_seconds=prominent.tolist(),decode='passed')

def make_loop(x,asmr=False):
    if asmr:
        n=min(int(.04*SR),len(x)//10)
        w=np.sin(np.linspace(0,np.pi/2,n))**2
        x[:n]*=w[:,None]; x[-n:]*=w[::-1,None]
        return x,dict(method='40ms equal-power edge fade; entire short recording retained; no repetitions',overlap_seconds=0,short_source=True)
    n=min(2*SR,len(x)//8)
    t=np.linspace(0,1,n,endpoint=True)[:,None]
    blend=x[-n:]*(np.cos(t*np.pi/2)**2)+x[:n]*(np.sin(t*np.pi/2)**2)
    return np.concatenate([x[n:-n],blend]),dict(method='tail/head constant-sum cosine-squared crossfade then rotate; no repeats',overlap_seconds=n/SR,short_source=False)

def noise(color,version):
    n=SR*120
    f=np.fft.rfftfreq(n,1/SR)
    exponent={'white':0,'pink':.5,'brown':1}[color]
    amplitude=np.ones(len(f))
    if exponent: amplitude[1:]=f[1:]**(-exponent)
    amplitude[(f<20)|(f>20000)]=0 # Declared audible-band noise; avoid sub-audible brown-noise energy dominating gain.
    # Same color spectrum for both versions. Only interchannel coherence differs.
    # White remains flat across represented positive frequencies; no tone-shaping.
    amplitude[0]=0
    rng=np.random.default_rng(202610280+['white','pink','brown'].index(color)*10+version)
    def chan():
        z=rng.normal(size=len(f))+1j*rng.normal(size=len(f))
        return np.fft.irfft(z*amplitude,n=n).astype('float32')
    a=chan()
    x=np.column_stack([a,a if version==1 else chan()])
    # A periodic Fourier series is sampled for a complete period. No fades or modulation.
    return x,dict(method='periodic Gaussian Fourier synthesis',duration_seconds=120,band_hz=[20,20000],seed=202610280+['white','pink','brown'].index(color)*10+version,amplitude_exponent=-exponent,psd_exponent=-2*exponent,interchannel='dual mono' if version==1 else 'independent stereo',difference='声像集中' if version==1 else '左右声道去相关，声像较宽；颜色频谱不变',listening_difference='pending_human_confirmation',external_audio_inputs=[])

def main(noise_only=False):
    rows=json.loads((ROOT/'evidence/audio/collection.json').read_text(encoding='utf-8'))
    targets=[] if noise_only else [(r,None) for r in rows if r['download_status']=='downloaded']
    for color,zh in [('white','白噪音'),('pink','粉噪音'),('brown','棕噪音')]:
        for v in [1,2]:
            cid=f'noise-{color}-{v:02d}'
            targets.append((dict(content_id=cid,title=zh+('·集中声像' if v==1 else '·宽声像'),kind='noise',category=color,source_id='local-dsp',url='',author='眠屿内容工作区 / Codex 数值合成',note='双单声道与独立立体声；差异待耳机试听确认。',download_status='locally_created'),(color,v)))
    result=[r for r in json.loads((ROOT/'evidence/audio/processed.json').read_text(encoding='utf-8')) if r['kind']!='noise'] if noise_only else []
    for row,synth in targets:
        cid=row['content_id']; print('BUILD',cid,flush=True)
        if synth:
            x,method=noise(*synth)
        else:
            orig=ROOT/row['original_path']; row['original_info']=info(orig)
            x=decode(orig,'highpass=f=35,lowpass=f=12000,acompressor=threshold=0.12:ratio=2:attack=20:release=250:makeup=1')
            selection_start=0
            if len(x)>240*SR:
                selection_start=10
                x=x[10*SR:190*SR]
            # Individual field recordings contain very high crest-factor impulses.
            # Soft saturation limits them before peak normalization; preserve originals.
            input_rms=float(np.sqrt(np.mean(x.astype('float64')**2)))
            soft_limit=max(input_rms*6,1e-8)
            x=soft_limit*np.tanh(x/soft_limit)
            x,method=make_loop(x,asmr=row['kind']=='asmr')
            method.update(source_selection_start_seconds=selection_start,filters='highpass 35Hz, lowpass 12kHz; compressor threshold 0.12 ratio2 attack20ms release250ms; soft saturation y=T*tanh(x/T), T=6*input RMS',soft_saturation_threshold=soft_limit,note='参数为本批候选执行方案，非审批标准；无人工挑选静段；软限制可改变瞬态/产生谐波，需试听失真和自然程度')
        x-=np.mean(x,axis=0,keepdims=True)
        x*=10**(-12/20)/max(float(np.max(np.abs(x))),1e-9)
        # ASMR fades require exact silence at boundaries even after mean removal.
        if row['kind']=='asmr': x[0]=0; x[-1]=0
        master=ROOT/f'assets/masters/{cid}.wav'; dist=ROOT/f'assets/distribution/{cid}.mp3'
        encode(x,master,'pcm_s24le'); encode(x,dist,'libmp3lame')
        row.update(master_info=info(master),distribution_info=info(dist),production=method,production_date='2026-10-28',human_listening='not_performed',comfort_verdict='not_assessed',status='awaiting_listening' if row['kind']!='asmr' else 'short_material_requires_production',ready_for_integration=False)
        if row['kind']=='noise':
            # Welch-style block averaged periodogram, slope only over 100-8000 Hz.
            nfft=32768; a=x[:,0]; k=len(a)//nfft
            p=np.mean(np.abs(np.fft.rfft(a[:k*nfft].reshape(k,nfft)*np.hanning(nfft),axis=1))**2,axis=0)
            f=np.fft.rfftfreq(nfft,1/SR); m=(f>=100)&(f<=8000)
            row['noise_psd_slope']=float(np.polyfit(np.log10(f[m]),10*np.log10(p[m]+1e-30),1)[0])
            row['channel_correlation']=float(np.corrcoef(x.T)[0,1])
        (ROOT/f'evidence/audio/{cid}.json').write_text(json.dumps(row,ensure_ascii=False,indent=2),encoding='utf-8')
        result.append(row)
        (ROOT/'evidence/audio/processed.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
    versions=dict(python=platform.python_version(),numpy=np.__version__,ffmpeg=run(['ffmpeg','-version']).stdout.decode().splitlines()[0],sample_peak_target_dbfs=-12,reason='3 tracks at gain <=1 have triangle-inequality ceiling about -2.46 dBFS before codec overhead; final app mix must still be checked',distribution='48kHz stereo MP3 192kbps, native-gapless playback depends on player; master PCM24 WAV')
    (ROOT/'evidence/audio/production-environment.json').write_text(json.dumps(versions,ensure_ascii=False,indent=2),encoding='utf-8')

if __name__=='__main__':
    import sys
    main('--noise-only' in sys.argv)
