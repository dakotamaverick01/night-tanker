import torchaudio as ta, json
from chatterbox.tts import ChatterboxTTS
m=ChatterboxTTS.from_pretrained(device='cpu')
ROLES=json.load(open('tools/voice2/roles.json'))
for r in ROLES:
    for i,(kind,text) in enumerate(r['lines']):
        w=m.generate(text,audio_prompt_path=f"/tmp/ref/{r['voice']}.wav",exaggeration=r['ex'],cfg_weight=r['cfg'],temperature=0.8)
        ta.save(f"/tmp/cbout/{r['id']}-{i}.wav",w,m.sr); print(r['id'],i,flush=True)
