# Story voices: one file per line, assets/voices/<id>.m4a, from the lines in src/story/lines.js.
# Stage C default: Chatterbox (Resemble AI, MIT licence), which acts the lines (emotion per person), each person
# seeded with a Kokoro (Apache-2.0) timbre so everyone sounds different. These are the voice-test-2 voices with the
# test-2 "A" radio. `--kokoro` falls back to plain Kokoro (fast, flat). New lines: just re-run; files that already
# exist are skipped unless you pass --all. Needs: a venv with chatterbox-tts + kokoro-onnx + soundfile (CPU torch is
# fine), ffmpeg, and kokoro-v1.0.onnx + voices-v1.0.bin (github.com/thewh1teagle/kokoro-onnx releases,
# model-files-v1.0) in /tmp/kok/. Run from the repo root:  python tools/voices.py [--all] [--kokoro] [ids...]
import re, sys, os, subprocess, numpy as np
from kokoro_onnx import Kokoro

# person: (Kokoro timbre, Kokoro speed, Chatterbox exaggeration, Chatterbox cfg) -- from tools/voice2/roles.json
# Owner (15 Dec): pros talk fast and clipped, not slow and careful. Low cfg = quicker delivery in Chatterbox, then PACE
# cuts pauses inside a line to 0.1 s and plays it faster without changing the pitch.
VOICE = {'pilot': ('am_michael', 1.0, 0.5, 0.3), 'copilot': ('am_liam', 1.08, 0.6, 0.3), 'boom': ('am_eric', 1.0, 0.45, 0.3),
         'warden': ('af_nicole', 1.12, 0.4, 0.3), 'brass': ('am_puck', 1.05, 0.65, 0.3), 'tusk': ('am_adam', 0.95, 0.85, 0.3)}
TEMPO = {'warden': 1.22, 'tusk': 1.1}   # everyone else 1.18; Tusk is hurt, a touch slower
PACE = 'silenceremove=start_periods=1:start_threshold=-45dB:stop_periods=-1:stop_duration=0.12:stop_threshold=-42dB:stop_silence=0.1,atempo={t}'
# Owner (15 Dec): "more human". What is SPOKEN can differ from the subtitle: a few uhs, repeats and trailing pauses,
# only on the crew intercom and from Tusk (he's hurt). Formal radio calls stay clipped, as real ones are.
SPOKEN = {
  '1g': 'Boom, pilot. Uh, customers on the left wing. Head on back.',
  '0c': "Eight hundred pounds. I can't make it home. Uh, anybody up here with gas?",
  '1t': 'Brass, Tusk four-five, pushing south. You boys, uh, leave any gas for the slow movers?',
  '5z': 'Pilot, boom. Got him in the light. His left wing is... torn wide open.',
  '5k': "Tusk's clear. Sorry... she wants to fly sideways.",
  '5v': "Lantern, uh, three hundred pounds. I can't hold her in this.",
  '5y': 'Okay. Okay. Talk me in.',
  '5n': "Contact. Oh... that's good.",
  '5o': "Pilot, boom. Uh, he's pouring it straight back out. Left wing.",
  '5p': "Then we don't let go. Lock the toggles. We're, uh, we're taking him home.",
  '5t': "Engines are fine. That's, uh, about all that is.",
  '6e': "Nice work, boom. Let's go home.",
  '6f': 'Heh. Buy you a beer at home plate, boom.',
}
RAW = '/tmp/vraw/'   # raw takes cached by line + text, so re-tuning the pace doesn't re-run the slow voice model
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
args = sys.argv[1:]
ALL, KOK = '--all' in args, '--kokoro' in args
want = {a for a in args if not a.startswith('--')}
k = Kokoro('/tmp/kok/kokoro-v1.0.onnx', '/tmp/kok/voices-v1.0.bin')
cb = None
if not KOK:
    from chatterbox.tts import ChatterboxTTS
    import soundfile as sf
    cb = ChatterboxTTS.from_pretrained(device='cpu')
    os.makedirs('/tmp/ref', exist_ok=True)
    for who, (voice, speed, *_) in VOICE.items():   # a 10 s Kokoro sample of each timbre seeds Chatterbox
        ref = f'/tmp/ref/{voice}.wav'
        if not os.path.exists(ref):
            a, r = k.create('Roger that. We are level at two-two thousand, heading two-seven-zero, and the weather ahead looks rough. Stand by for the next call.', voice=voice, speed=speed, lang='en-us')
            sf.write(ref, a, r)

def tts(who, text):
    import hashlib, soundfile as sf
    os.makedirs(RAW, exist_ok=True)
    f = RAW + hashlib.md5(f'{KOK}{who}{text}{VOICE[who]}'.encode()).hexdigest() + '.wav'
    if os.path.exists(f): a, r = sf.read(f, dtype='float32'); return a, r
    a, r = tts_raw(who, text); sf.write(f, a, r); return a, r

def tts_raw(who, text):
    voice, speed, ex, cfg = VOICE[who]
    if cb is None: return k.create(text, voice=voice, speed=speed, lang='en-us')
    w = cb.generate(text, audio_prompt_path=f'/tmp/ref/{voice}.wav', exaggeration=ex, cfg_weight=cfg, temperature=0.8)
    return w.squeeze(0).numpy(), cb.sr
static, squelch, click = load(R + 'fs-753584.m4a'), load(R + 'fs-760245.m4a'), load(R + 'fs-524205.m4a')
click, squelch = click[:int(.12 * SR)] * np.linspace(1, 0, int(.12 * SR)) ** 2, squelch[:int(.3 * SR)] * np.linspace(1, 0, int(.3 * SR))   # short key click and tail: snappier calls
rng = np.random.default_rng(7)
for lid, who, kind, _, text in lines:
    if want and lid not in want: continue
    if not ALL and not want and os.path.exists(f'assets/voices/{lid}.m4a'): continue
    s, sr = tts(who, SPOKEN.get(lid, text))   # tempo below varies a few percent per line: no two at quite the same pace
    v = np.frombuffer(ff(['-f', 'f32le', '-ar', str(sr), '-ac', '1', '-i', '-', '-af', f'aresample={SR},' + PACE.format(t=round(TEMPO.get(who, 1.18) * rng.uniform(0.96, 1.04), 3)) + ',' + CHAIN[kind],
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
