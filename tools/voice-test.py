# Voice test 1: makes reference/voices/*.m4a with Kokoro (kokoro-onnx). Run from the repo root.
# Needs: pip install kokoro-onnx soundfile; ffmpeg; model files kokoro-v1.0.onnx and voices-v1.0.bin
# (github.com/thewh1teagle/kokoro-onnx releases, model-files-v1.0) in /tmp/kok/. Writes to /tmp/vox/out/.
import numpy as np, soundfile as sf, subprocess, json, os
from kokoro_onnx import Kokoro
k=Kokoro('/tmp/kok/kokoro-v1.0.onnx','/tmp/kok/voices-v1.0.bin')
SR=44100
def load(p):
    r=subprocess.run(["ffmpeg","-v","error","-i",p,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(r,np.float32).copy()
def filt(x,chain):
    r=subprocess.run(["ffmpeg","-v","error","-f","f32le","-ar",str(SR),"-ac","1","-i","-","-af",chain,"-f","f32le","-"],input=x.astype(np.float32).tobytes(),capture_output=True).stdout
    return np.frombuffer(r,np.float32).copy()
R="reference/sounds/"
static=load(R+"fs-753584.m4a"); squelch=load(R+"fs-760245.m4a"); pod=load(R+"dvids-pod-sunset-2025.m4a")
CH={
 "radio":"highpass=f=380,lowpass=f=3000,acompressor=threshold=0.08:ratio=6:attack=2:release=60,asoftclip=type=tanh:threshold=0.5,volume=1.6,highpass=f=380,lowpass=f=3200",
 "intercom":"highpass=f=200,lowpass=f=5000,acompressor=threshold=0.1:ratio=4:attack=5:release=80,volume=1.3",
 "boom":"highpass=f=160,lowpass=f=6500,acompressor=threshold=0.15:ratio=3,volume=1.2",
}
def tts(text,voice,speed):
    s,sr=k.create(text,voice=voice,speed=speed,lang="en-us")
    return filt(np.asarray(s,np.float32),f"aresample={SR}") if sr!=SR else s
def db(x): return 10**(x/20)
def clip(lines,voice,speed,out):
    segs=[]
    for kind,text in lines:
        v=tts(text,voice,speed)
        # resample 24k->44.1k
        v=subprocess.run(["ffmpeg","-v","error","-f","f32le","-ar","24000","-ac","1","-i","-","-af",f"aresample={SR},"+CH[kind],"-f","f32le","-"],input=np.asarray(v,np.float32).tobytes(),capture_output=True).stdout
        v=np.frombuffer(v,np.float32).copy()
        if kind=="radio":
            pre=np.zeros(int(.08*SR),np.float32)
            v=np.concatenate([pre,v,np.zeros(int(.05*SR),np.float32),squelch*0.5])
            n=len(v); st=static[:n]*db(-14)
            env=np.ones(n,np.float32); env[:int(.03*SR)]=np.linspace(0,1,int(.03*SR))
            v=v+st*env
        segs.append((kind,v)); segs.append((None,np.zeros(int(.7*SR),np.float32)))
    body=np.concatenate([s for _,s in segs])
    lead=int(.8*SR); total=lead+len(body)+int(.8*SR)
    bed=np.tile(pod,int(total/len(pod))+1)[:total]*db(-21)
    mix=bed.copy(); mix[lead:lead+len(body)]+=body
    mix/=max(1,np.abs(mix).max()/0.95)
    st=np.stack([mix,mix],1)
    sf.write("/tmp/vox/t.wav",st,SR)
    subprocess.run(["ffmpeg","-v","error","-y","-i","/tmp/vox/t.wav","-af","loudnorm=I=-18:TP=-1.5","-ar","44100","-c:a","aac","-b:a","112k",out])
ROLES=[
 ("Pilot","Aircraft commander. Calm, dry.",[("intercom","Boom, pilot. Customers on the left wing. Head on back."),("intercom","He's got nobody else up here tonight. Hold him, boom.")],["am_michael","am_onyx"],0.95),
 ("Copilot","Right seat. Younger, reads out the numbers.",[("intercom","Lights to dim."),("intercom","Ridge line ahead. Light to moderate chop."),("intercom","Flaps two-zero. Speed coming back.")],["am_liam","am_echo"],1.05),
 ("Boom","You. Short, precise, never rattled.",[("radio","Brass three-one, cleared to precontact."),("radio","Ten feet. Five. Hold there."),("radio","Contact.")],["am_eric","af_sarah"],1.0),
 ("Warden","AWACS controller, far away. Flat and fast.",[("radio","Lantern five-one, Warden. Your receivers, Brass three-one, flight of two, two-seven-zero for thirty, climbing two-two thousand.")],["af_nicole","am_adam"],1.12),
 ("Brass 31","Lead F-15E pilot. Relaxed, cheerful.",[("radio","Lantern five-one, Brass three-one, two-ship, level two-two thousand, on time. Looking for one-zero-point-zero each."),("boom","Three-one, contact. Taking gas.")],["am_puck","am_fenrir"],1.05),
 ("Tusk 45","Hurt A-10 pilot. Steady voice, strain underneath.",[("radio","Lantern, Tusk four-five. Visual. Streaming gas from the left wing. Four hundred pounds."),("boom","Engines are fine. That's about all that is."),("radio","Tusk's off. Thanks, Lantern. That's a save.")],["am_adam","am_echo"],0.92),
]
meta=[]
os.makedirs("/tmp/vox/out",exist_ok=True)
for role,desc,lines,voices,speed in ROLES:
    for i,v in enumerate(voices):
        f=f"{role.lower().replace(' ','')}-{'ab'[i]}"
        clip(lines,v,speed,f"/tmp/vox/out/{f}.m4a")
        meta.append(dict(role=role,desc=desc,file=f,voice=v,lines=[t for _,t in lines]))
        print(f,v)
json.dump(meta,open("/tmp/vox/out/meta.json","w"),indent=1)
