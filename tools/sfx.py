# Stage C sound bed: cuts the picked clips from reference/sounds/ into small, seamless game files in assets/audio/.
# Loops get a crossfaded seam (end blended into start) so they can repeat forever; one-shots are trimmed and faded.
# Everything is mono, level-matched, AAC 64 kbit/s. Also makes the dawn music swell (synthesized here, no licence).
# Needs numpy + ffmpeg. Run from the repo root:  python3 tools/sfx.py
import subprocess, numpy as np
SR = 44100
R = 'reference/sounds/'
OUT = 'assets/audio/'

def ff(args, data=None):
    return subprocess.run(['ffmpeg', '-v', 'error', *args], input=data, capture_output=True, check=True).stdout

def load(name, af=''):
    chain = ['-af', af] if af else []
    return np.frombuffer(ff(['-i', R + name, '-ac', '1', '-ar', str(SR), *chain, '-f', 'f32le', '-']), np.float32).copy()

def rms(x): return float(np.sqrt(np.mean(x * x)) + 1e-9)

def loop(x, start, length, xf=1.5):
    a, f = int(start * SR), int(xf * SR)
    n = min(int(length * SR), len(x) - a - f)   # short clips: use what there is
    seg = x[a:a + n + f].copy()
    ramp = np.linspace(0, 1, f, dtype=np.float32)
    head = seg[:f] * ramp + seg[n:n + f] * (1 - ramp)   # tail fades into the head: seamless when repeated
    return np.concatenate([head, seg[f:n]])

def shot(x, start, length, fade_in=0.005, fade_out=0.15):
    a, n = int(start * SR), int(length * SR)
    seg = x[a:a + n].copy()
    fi, fo = int(fade_in * SR), int(fade_out * SR)
    seg[:fi] *= np.linspace(0, 1, fi); seg[-fo:] *= np.linspace(1, 0, fo)
    return seg

def hit(x, length):   # one-shot from the first loud moment
    a = max(0, np.argmax(np.abs(x) > 0.3 * np.abs(x).max()) / SR - 0.02)
    return shot(x, a, length)

def save(name, x, level):
    # loops are matched by loudness (rms), one-shots by peak
    x = x * (level / rms(x)) if level < 0.5 else x * (level / max(1e-6, np.abs(x).max()))
    x = np.clip(x, -0.98, 0.98).astype(np.float32)
    ff(['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'aac', '-b:a', '64k', '-y', OUT + name + '.m4a'], x.tobytes())
    print(f'{name:12s} {len(x) / SR:5.1f} s')

# --- beds (loops) ---
save('pod', loop(load('dvids-pod-sunset-2025.m4a'), 3, 20), 0.12)              # real boom pod roar
save('pod-storm', loop(load('dvids-pod-a10-night-2014.m4a'), 4, 20), 0.12)     # rougher real pod air, for the storm
save('cruise', loop(load('fs-451741.m4a', 'lowpass=f=2500'), 2, 20), 0.12)     # big jet cruise: cockpit and outside
save('cabin', loop(load('fs-585510.m4a'), 2, 20), 0.12)                        # 737 cabin at 10k ft: the hold
save('hum', loop(load('fs-733735.m4a'), 2, 10), 0.12)                          # 400 Hz electrics under everything inside
save('vent', loop(load('fs-97395.m4a', 'highpass=f=400'), 2, 12), 0.12)        # air hiss from the vents
save('wind', loop(load('fs-708747.m4a'), 2, 20), 0.12)                         # gusts: storm and turbulence
save('rattle', loop(load('fs-591664.m4a'), 2, 16), 0.12)                       # metal rattling in rough air
save('fuel', loop(load('fs-554314.m4a', 'highpass=f=120'), 2, 12), 0.12)       # fuel rushing through the boom
save('motor', loop(load('fs-188821.m4a', 'highpass=f=200'), 1, 6, 0.5), 0.12)  # boom moving (servo whine)
save('fighter', loop(load('fs-152540.m4a', 'lowpass=f=6000'), 4, 8, 1.0), 0.12)  # twin jet idle: the F-15E seat
# --- one-shots ---
save('clunk', hit(load('fs-805645.m4a'), 0.9), 0.9)
save('hiss', hit(load('fs-751354.m4a'), 1.2), 0.8)
save('thunk', hit(load('fs-818290.m4a', 'lowpass=f=1800'), 0.7), 0.8)
save('switch', hit(load('fs-795663.m4a'), 0.35), 0.7)

# --- dawn swell: a slow, quiet string-like pad in D (D, A, E, F#), 34 s, rises and fades ---
t = np.arange(int(34 * SR)) / SR
pad = np.zeros_like(t)
rng = np.random.default_rng(3)
for f0, a in [(73.42, 0.5), (110.0, 0.4), (146.83, 0.35), (164.81, 0.25), (220.0, 0.22), (277.18, 0.16), (329.63, 0.12), (369.99, 0.10)]:
    for d in (-0.12, 0.0, 0.13):   # three slightly detuned copies per note: a soft ensemble shimmer
        ph = rng.uniform(0, 6.28)
        f = f0 * (1 + d / 100) * (1 + 0.002 * np.sin(2 * np.pi * 0.21 * t + ph))
        w = np.cumsum(2 * np.pi * f / SR)
        pad += a * (np.sin(w + ph) + 0.25 * np.sin(2 * w + ph) + 0.08 * np.sin(3 * w))
late = np.clip((t - 10) / 10, 0, 1)   # the top notes bloom in after 10 s
env = np.clip(t / 12, 0, 1) ** 2 * np.clip((34 - t) / 10, 0, 1)
pad *= env * (0.75 + 0.25 * late)
x = np.frombuffer(ff(['-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', 'lowpass=f=1600,aecho=0.8:0.7:90|160:0.3|0.2', '-f', 'f32le', '-'], pad.astype(np.float32).tobytes()), np.float32)
save('dawn', x, 0.7)
