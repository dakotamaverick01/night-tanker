import numpy as np, soundfile as sf, subprocess, json, os
SR=44100
def load(p):
    r=subprocess.run(["ffmpeg","-v","error","-i",p,"-ac","1","-ar",str(SR),"-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(r,np.float32).copy()
def filt(path,chain):
    r=subprocess.run(["ffmpeg","-v","error","-i",path,"-af",f"aresample={SR},"+chain,"-ac","1","-f","f32le","-"],capture_output=True).stdout
    return np.frombuffer(r,np.float32).copy()
R="reference/sounds/"
static=load(R+"fs-753584.m4a"); squelch=load(R+"fs-760245.m4a"); click=load(R+"fs-524205.m4a"); pod=load(R+"dvids-pod-sunset-2025.m4a")
db=lambda x:10**(x/20)
CH={
 "A":{"radio":"highpass=f=500,lowpass=f=2700,acompressor=threshold=0.05:ratio=10:attack=1:release=40,asoftclip=type=hard:threshold=0.35,volume=2.2,acrusher=bits=10:mix=0.35,highpass=f=480,lowpass=f=2800",
      "intercom":"highpass=f=300,lowpass=f=3800,acompressor=threshold=0.08:ratio=6:attack=2:release=60,asoftclip=type=tanh:threshold=0.6,volume=1.5",
      "boom":"highpass=f=220,lowpass=f=5000,acompressor=threshold=0.1:ratio=4,volume=1.3","st":-10,"drop":False},
 "B":{"radio":"highpass=f=650,lowpass=f=2300,acompressor=threshold=0.03:ratio=14:attack=1:release=30,asoftclip=type=hard:threshold=0.25,volume=3,acrusher=bits=8:mix=0.5,highpass=f=600,lowpass=f=2400",
      "intercom":"highpass=f=380,lowpass=f=3200,acompressor=threshold=0.06:ratio=8:attack=2:release=50,asoftclip=type=hard:threshold=0.45,volume=1.8",
      "boom":"highpass=f=260,lowpass=f=4200,acompressor=threshold=0.08:ratio=5,asoftclip=type=tanh:threshold=0.6,volume=1.4","st":-6,"drop":True},
}
rng=np.random.default_rng(7)
def clip(role,mode,out):
    c=CH[mode]; segs=[]
    for i,(kind,text) in enumerate(role["lines"]):
        v=filt(f"/tmp/cbout/{role['id']}-{i}.wav",c[kind])
        v=v/max(1e-6,np.abs(v).max())*0.8
        if kind=="radio":
            if c["drop"]:
                for _ in range(max(1,len(v)//(SR*2))):
                    s=rng.integers(0,max(1,len(v)-SR//8)); L=rng.integers(SR//40,SR//12); v[s:s+L]*=0.15
            v=np.concatenate([click*0.6,np.zeros(int(.05*SR),np.float32),v,np.zeros(int(.04*SR),np.float32),squelch*0.8])
            n=len(v); st=static[rng.integers(0,len(static)-n):][:n]*db(c["st"])
            v=v+st
        segs.append(v); segs.append(np.zeros(int(.6*SR),np.float32))
    body=np.concatenate(segs)
    lead=int(.7*SR); total=lead+len(body)+int(.7*SR)
    bed=np.tile(pod,int(total/len(pod))+1)[:total]*db(-20)
    mix=bed.copy(); mix[lead:lead+len(body)]+=body
    mix/=max(1,np.abs(mix).max()/0.95)
    sf.write("/tmp/vox/t2.wav",np.stack([mix,mix],1),SR)
    subprocess.run(["ffmpeg","-v","error","-y","-i","/tmp/vox/t2.wav","-af","loudnorm=I=-18:TP=-1.5","-ar","44100","-c:a","aac","-b:a","112k",out])
roles=json.load(open("tools/voice2/roles.json"))
os.makedirs("/tmp/vox/out2",exist_ok=True)
for r in roles:
    for m in "AB": clip(r,m,f"/tmp/vox/out2/{r['id']}-{m.lower()}.m4a"); print(r['id'],m)
