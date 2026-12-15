# Story voices: one file per line, assets/voices/<id>.m4a, from the lines in src/story/lines.js.
# Stand-in voices until the owner picks (Kokoro, Apache-2.0, the test-2 timbres). To swap a person's voice, change
# VOICE below (or the whole tts() for another engine) and re-run; the game needs no other change.
# Needs: pip install kokoro-onnx soundfile; ffmpeg; kokoro-v1.0.onnx + voices-v1.0.bin (github.com/thewh1teagle/
# kokoro-onnx releases, model-files-v1.0) in /tmp/kok/. Run from the repo root:  python3 tools/voices.py [ids...]
import re, sys, subprocess, numpy as np
from kokoro_onnx import Kokoro

VOICE = {'pilot': ('am_michael', 1.0), 'copilot': ('am_liam', 1.08), 'boom': ('am_eric', 1.0),
         'warden': ('af_nicole', 1.12), 'brass': ('am_puck', 1.05), 'tusk': ('am_adam', 0.95)}
SR = 44100
# Radio: tinny, squashed, a little dirty, key click + static + squelch tail. Intercom: warmer. Boom (through the
# boom) and jet (his own intercom): cleanest.
CHAIN = {
  'radio': 'highpass=f=500,lowpass=f=2700,acompressor=threshold=0.05:ratio=10:attack=1:release=40,asoftclip=type=hard:threshold=0.35,volume=2.2,acrusher=bits=10:mix=0.3,highpass=f=480,lowpass=f=2800',
  'intercom': 'highpass=f=300,lowpass=f=3800,acompressor=threshold=0.08:ratio=6:attack=2:release=60,asoftclip=type=tanh:threshold=0.6,volume=1.5',
  'boom': 'highpass=f=220,lowpass=f=5000,acompressor=threshold=0.1:ratio=4,volume=1.3',
  'jet': 'highpass=f=280,lowpass=f=4200,acompressor=threshold=0.08:ratio=5,asoftclip=type=tanh:threshold=0.6,volume=1.4',
}
R = 'reference/sounds/'

def ff(args, data=None):
    return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data, capture_output=True).stdout

def load(p): return np.frombuffer(ff(['-i', p, '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-']), np.float32).copy()

lines = re.findall(r"'(\w+)': \['(\w+)', '(\w+)', (['\"])(.*?)\4\]", open('src/story/lines.js').read())
want = set(sys.argv[1:])
k = Kokoro('/tmp/kok/kokoro-v1.0.onnx', '/tmp/kok/voices-v1.0.bin')
static, squelch, click = load(R + 'fs-753584.m4a'), load(R + 'fs-760245.m4a'), load(R + 'fs-524205.m4a')
rng = np.random.default_rng(7)
for lid, who, kind, _, text in lines:
    if want and lid not in want: continue
    voice, speed = VOICE[who]
    s, sr = k.create(text, voice=voice, speed=speed, lang='en-us')
    v = np.frombuffer(ff(['-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f'aresample={SR},' + CHAIN[kind],
                          '-f', 'f32le', '-'], np.asarray(s, np.float32).tobytes()), np.float32).copy()
    v = v / max(1e-6, np.abs(v).max()) * 0.8
    if kind == 'radio':
        v = np.concatenate([click * 0.5, np.zeros(int(.04 * SR), np.float32), v, np.zeros(int(.03 * SR), np.float32), squelch * 0.6])
        n = len(v); st = static[rng.integers(0, len(static) - n):][:n] * 10 ** (-12 / 20)
        v = v + st
    v = np.concatenate([np.zeros(int(.05 * SR), np.float32), v, np.zeros(int(.05 * SR), np.float32)])
    ff(['-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'loudnorm=I=-17:TP=-1.5', '-ar', '44100',
        '-c:a', 'aac', '-b:a', '64k', f'assets/voices/{lid}.m4a'], v.astype(np.float32).tobytes())
    print(lid, flush=True)
