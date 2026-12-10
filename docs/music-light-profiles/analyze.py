#!/usr/bin/env python3
"""Build decorative, audio-clock profiles from verified original stereo WAVs.
Requires offline NumPy/SciPy/FFmpeg, never a website/runtime dependency.
Originals stream through memory; no songs are rewritten or saved by this script.
"""
import argparse, concurrent.futures, hashlib, json, math, subprocess, threading, time
from pathlib import Path
from urllib.request import Request, urlopen
import numpy as np
from scipy.fft import rfft
from scipy.ndimage import gaussian_filter1d, maximum_filter1d, median_filter
from scipy.signal import find_peaks

RATE, FFT, HOP, STEP = 24000, 4096, 512, .25
BANDS = [('sub',20,60),('bass',60,250),('body',150,600),('crack',1500,6000),('high',6000,11000)]
NAMES = ['TEAR_OUT_THE_LIGHT','OUT_THE_BASEMENT','DRAG_ME','JUMP_IN','TIGHT_WITH_THE_KNOTS','WOUNDED_HEALER','ARE_YOU_THERE']
GROUP_A = {'OUT_THE_BASEMENT','DRAG_ME','WOUNDED_HEALER'}

def decode(name, meta):
    group = 'lattice-wav-streams' if name in GROUP_A else 'lattice-wav-streams-b'
    url = f'https://lattice8844.github.io/{group}/v1/{name}.wav'
    process = subprocess.Popen(['ffmpeg','-hide_banner','-loglevel','error','-threads','1','-f','wav','-i','pipe:0','-ac','2','-ar',str(RATE),'-f','f32le','pipe:1'],stdin=subprocess.PIPE,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
    failures, receipt = [], {}
    def feed():
        digest = hashlib.sha256(); count = 0
        try:
            for first in range(0,meta['bytes'],8*1024*1024):
                last = min(first+8*1024*1024,meta['bytes'])-1
                for attempt in range(4):
                    try:
                        request = Request(url+f'?light-profile=1&part={first}',headers={'Range':f'bytes={first}-{last}'})
                        with urlopen(request,timeout=80) as response:
                            assert response.status == 206, response.status
                            assert response.headers['Content-Range']==f'bytes {first}-{last}/{meta["bytes"]}', response.headers
                            chunk = response.read(last-first+2)
                        assert len(chunk)==last-first+1, (len(chunk),last-first+1)
                        break
                    except Exception:
                        if attempt==3:raise
                        time.sleep(1+attempt)
                digest.update(chunk); count += len(chunk); process.stdin.write(chunk)
            assert count==meta['bytes'] and digest.hexdigest()==meta['sha256'], (name,count,digest.hexdigest())
            receipt.update(bytes=count,sha256=digest.hexdigest(),verified=True,url=url)
        except Exception as error:failures.append(repr(error))
        finally:process.stdin.close()
    feeder = threading.Thread(target=feed);feeder.start()
    decoded = process.stdout.read(); error = process.stderr.read().decode(); process.wait();feeder.join()
    if failures or process.returncode:raise RuntimeError((name,failures,error))
    audio=np.frombuffer(decoded,dtype='<f4').reshape(-1,2)
    assert np.isfinite(audio).all()
    return audio, receipt

def norm(values, lo=12, hi=94):
    low, high=np.percentile(values,[lo,hi]);return np.clip((values-low)/max(1e-9,high-low),0,1)

def analyze(name, meta, out):
    started=time.monotonic();print('Reading original:',name,flush=True)
    audio, receipt=decode(name,meta);duration=len(audio)/RATE
    count=1+max(0,(len(audio)-FFT)//HOP);times=(np.arange(count)*HOP+FFT/2)/RATE
    frequencies=np.fft.rfftfreq(FFT,1/RATE);window=np.hanning(FFT).astype(np.float32)
    masks=[(frequencies>=low)&(frequencies<high) for _,low,high in BANDS]
    rms=np.empty(count);energy=np.empty((count,len(BANDS)));flux=np.empty_like(energy)
    previous=None
    for first in range(0,count,128):
        indices=np.arange(first,min(first+128,count))[:,None]*HOP+np.arange(FFT)[None,:]
        frames=audio[indices,:];rms[first:first+len(indices)]=np.sqrt(np.mean(frames*frames,axis=(1,2)))
        spectrum=np.mean(np.abs(rfft(frames*window[None,:,None],axis=1,workers=1))**2,axis=2)
        magnitude=np.sqrt(spectrum)
        before=np.concatenate([(previous if previous is not None else magnitude[0])[None,:],magnitude[:-1]],axis=0)
        positive=np.maximum(0,magnitude-before)
        for i,mask in enumerate(masks):
            energy[first:first+len(indices),i]=np.sqrt(np.mean(spectrum[:,mask],axis=1))
            flux[first:first+len(indices),i]=np.mean(positive[:,mask],axis=1)
        previous=magnitude[-1].copy()
    del audio
    dt=HOP/RATE
    band_db=20*np.log10(np.maximum(energy,1e-9));db=20*np.log10(np.maximum(rms,1e-9))
    # Each frequency range has its own song-specific reference: mids cannot drown bass.
    normalized=np.stack([norm(band_db[:,i],10,95) for i in range(len(BANDS))],axis=1)
    loudness=norm(gaussian_filter1d(db,.35/dt),8,96)
    strength=np.stack([norm(gaussian_filter1d(normalized[:,i],.4/dt),8,96) for i in range(len(BANDS))],axis=1)
    pulse=np.stack([norm(np.log1p(flux[:,i]),15,98) for i in range(len(BANDS))],axis=1)
    percussion=np.sqrt(pulse[:,2]*pulse[:,3]) # body+crack candidates, not stem separation
    density=gaussian_filter1d(np.maximum(percussion,pulse[:,4]*.7),1.5/dt)
    density=norm(density,10,94)
    score=.30*loudness+.23*strength[:,0]+.23*strength[:,1]+.16*density+.08*strength[:,4]
    score=gaussian_filter1d(score,1.0/dt)
    score=np.clip(.12+.88*norm(score,5,95)**.85,.10,1)
    # Suppress real silence/fades instead of promoting normalization noise.
    gate=np.clip((gaussian_filter1d(db,.3/dt)+58)/25,0,1)
    score*=gate
    grid=np.arange(0,math.ceil(duration/STEP)+1)*STEP
    channels=[score,strength[:,0]*gate,strength[:,1]*gate,percussion*gate,strength[:,4]*gate]
    frames=np.round(np.stack([np.interp(grid,times,v,left=v[0],right=0) for v in channels],axis=1)*1000).astype(int).tolist()
    events=[]
    for kind, activity in [(0,pulse[:,0]),(1,pulse[:,1]),(2,percussion),(3,pulse[:,4])]:
        peaks,_=find_peaks(activity,height=.58,prominence=.17,distance=int((.16 if kind==2 else .22)/dt))
        for i in peaks:
            if gate[i]>.3:
                events.append([round(float(times[i]),3),kind,round(float(activity[i]*gate[i])*1000)])
    events.sort()
    # Identify structural changes independently from brief beat accents.
    slow=gaussian_filter1d(score,1.5/dt)
    bounds=[0.0]; last=0
    for i in range(1,len(grid)-1):
        t=grid[i]
        if t-last<4 or t>duration-2:continue
        a=np.interp(max(0,t-2),times,slow);b=np.interp(min(duration,t+2),times,slow)
        if abs(b-a)>.15:bounds.append(round(float(t),2));last=t
    bounds.append(round(duration,3))
    sections=[]
    for a,b in zip(bounds,bounds[1:]):
        selection=score[(times>=a)&(times<b)]
        if not len(selection):continue
        mean=float(np.mean(selection));left=float(np.interp(a,times,slow));right=float(np.interp(b,times,slow));delta=right-left
        label='build' if delta>.13 else 'drop' if delta<-.13 else 'peak' if mean>.73 else 'restrained' if mean<.34 else 'steady'
        sections.append({'start':a,'end':b,'kind':label,'intensity':round(mean,3)})
    calibration={}
    for i,(label,low,high) in enumerate(BANDS):
        calibration[label]={'hz':[low,high],'fftDb10':round(float(np.percentile(band_db[:,i],10)),3),'fftDb95':round(float(np.percentile(band_db[:,i],95)),3)}
    profile={'trackId':NAMES.index(name)+1,'duration':round(duration,3),'source':receipt,'step':STEP,'frames':frames,'events':events,'sections':sections,'calibration':calibration}
    (out/f'{name}.analysis.json').write_text(json.dumps({'duration':duration,'rmsPercentiles':np.percentile(rms,[5,25,50,75,95]).tolist(),'bandDbPercentiles':{label:np.percentile(band_db[:,i],[5,25,50,75,95]).tolist() for i,(label,_,_) in enumerate(BANDS)},'sectionCounts':{kind:sum(s['kind']==kind for s in sections) for kind in ['build','drop','peak','restrained','steady']},'eventCounts':{str(i):sum(e[1]==i for e in events) for i in range(4)},'intensityPercentiles':np.percentile(score,[5,25,50,75,95]).tolist(),'analysisSeconds':time.monotonic()-started,'source':receipt},indent=2)+'\n')
    print('Profile ready:',name,round(duration,2),'seconds;',len(events),'accents;',len(sections),'sections',flush=True)
    return name,profile

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[2]);parser.add_argument('--evidence',type=Path,required=True);args=parser.parse_args()
    args.evidence.mkdir(parents=True,exist_ok=True);manifest=json.loads((args.root/'original-wavs.json').read_text())
    # Original hashes must agree with the protected source manifest.
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        results=dict(pool.map(lambda name:analyze(name,manifest['tracks'][name],args.evidence),NAMES))
    payload={'version':1,'analysis':{'source':'SHA-256 verified original WAVs','sampleRate':RATE,'fftSize':FFT,'hop':HOP,'stereo':'mean channel power, no phase-cancelling mono sum','frameColumns':['intensity','sub','bass','percussion','high'],'eventKinds':['sub','bass','percussion','high'],'quantization':1000,'bandScale':'FFT-relative magnitude dB, not dBFS','method':'song-percentile band calibration; smoothed structural energy; separate short onset candidates; no manual timestamps'},'tracks':{name:results[name] for name in NAMES}}
    target=args.root/'assets/music-light-profiles.json';target.parent.mkdir(exist_ok=True);target.write_text(json.dumps(payload,separators=(',',':'))+'\n')
    print('Saved',target,target.stat().st_size,'bytes',flush=True)
