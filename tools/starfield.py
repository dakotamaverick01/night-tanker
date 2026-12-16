# Claude's star painter (Stage A round 2): the deep sky behind the moon shot (target frame 1), as an opaque strip
# for backdrop.js (seat.sky). A telephoto lens sees thousands of fine stars, so the live star points (sized for the
# wide views) are hidden there and this painting stands in: navy gradient, ~9000 fine stars with colour, a
# Milky Way band with dust lanes and warm star clouds crossing from upper left. Same strip layout as matte.py
# (columns = azimuth, rows = elevation). Usage: python3 tools/starfield.py -> assets/sky/sky-moon.webp
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'assets/sky/sky-moon.webp'
W, H = 2400, 1000
rng = np.random.default_rng(1944)
y = np.linspace(1, 0, H)[:, None]; x = np.linspace(0, 1, W)[None, :]
img = np.zeros((H, W, 3), np.float32)
img += np.array([0.010, 0.018, 0.045]) * (0.6 + 0.6 * y[..., None])          # deep navy, a little lighter up high
img += np.array([0.02, 0.03, 0.055]) * np.exp(-y * 6)[..., None]               # glow near the horizon

def fbm(shape, scales, seed):
    r = np.random.default_rng(seed); out = np.zeros(shape, np.float32)
    for s, a in scales:
        n = gaussian_filter(r.normal(0, 1, shape).astype(np.float32), s); out += a * n / n.std()
    return out

# Milky Way: a band from upper left down to the right, mottled star clouds, dark dust lanes, warm core patches.
d = y - (0.95 - 0.55 * x)                                   # distance from the band's centre line
band = np.exp(-(d / 0.085) ** 2)
clouds = np.clip(0.6 + 0.5 * fbm((H, W), [(40, 1), (14, 0.6), (5, 0.35)], 2), 0, 2)
dust = np.clip(fbm((H, W), [(30, 1), (10, 0.7), (4, 0.4)], 5) * 0.8 - 0.1, 0, 1.5) * np.exp(-(d / 0.07) ** 2)
mw = band * clouds * (1 - 0.8 * np.clip(dust, 0, 1))
warm = np.clip(fbm((H, W), [(60, 1), (20, 0.5)], 9) - 0.6, 0, 2) * band
img += mw[..., None] * np.array([0.085, 0.09, 0.12]) + warm[..., None] * np.array([0.12, 0.05, 0.03])

# Stars: many faint, few bright, denser in the band; slight colour; bright ones get a small glow.
n = 4000
sx = rng.random(n); sy = rng.random(n)
keep = rng.random(n) < 0.3 + 0.7 * np.exp(-((sy - (0.95 - 0.55 * sx)) / 0.1) ** 2)
sx, sy = sx[keep], sy[keep]
mag = rng.power(6, len(sx)) ** 6                                                   # mostly faint
col = np.array([[1.0, 0.85, 0.7], [1, 1, 1], [0.8, 0.88, 1.0], [0.75, 0.85, 1.0]])[rng.integers(0, 4, len(sx))]
stars = np.zeros((H, W, 3), np.float32)
xi, yi = (sx * (W - 1)).astype(int), ((1 - sy) * (H - 1)).astype(int)
np.add.at(stars, (yi, xi), col * (0.03 + 2.2 * mag[:, None]))
glow = gaussian_filter(stars * (stars.max(-1, keepdims=True) > 1.2), (2, 2, 0)) * 6
img += gaussian_filter(stars, (0.55, 0.55, 0)) * 1.8 + glow * 0.25
img = np.clip(img / (1 + img * 0.5), 0, 1) ** (1 / 2.2)
Image.fromarray((img * 255).astype(np.uint8)).save(OUT, 'WEBP', quality=86, method=6)
print(OUT.name, OUT.stat().st_size // 1024, 'KB')
