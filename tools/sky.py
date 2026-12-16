# Bakes the Stage A sky art (Claude): assets/sky/moon.jpg (a full moon with near-side maria, craters and Tycho's
# rays, all procedural) and assets/sky/milkyway.jpg (an equirectangular glow band with dust lanes, the stars stay
# points in night-sky.js). Both made from noise here: no outside images, no licences. Usage: python3 tools/sky.py
import numpy as np
from PIL import Image, ImageFilter
rng = np.random.default_rng(7)

def fbm(h, w, oct=5, base=4, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1.0; tot = 0
    for o in range(oct):
        n = base * 2 ** o
        g = r.random((n + 1, n * w // h + 1)).astype(np.float32)
        im = Image.fromarray((g * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
        out += np.asarray(im, np.float32) / 255 * amp; tot += amp; amp *= 0.5
    return out / tot

# ---- moon ----
S = 512; y, x = np.mgrid[0:S, 0:S].astype(np.float32); u = (x - S / 2) / (S * 0.47); v = (y - S / 2) / (S * 0.47)
r2 = u * u + v * v; disc = r2 < 1
z = np.sqrt(np.clip(1 - r2, 0, 1))
alb = 0.78 + 0.12 * (fbm(S, S, 6, 6, 1) - 0.5)
# maria: soft dark blobs roughly where the real near side has them (sky-view, north up)
for cx, cy, rr, d in [(-0.35, -0.38, 0.32, 0.30), (0.22, -0.32, 0.17, 0.28), (0.42, -0.05, 0.22, 0.30), (-0.62, 0.05, 0.3, 0.26),
                      (-0.45, 0.35, 0.22, 0.2), (0.15, 0.12, 0.15, 0.22), (0.6, -0.4, 0.1, 0.25), (0.05, -0.62, 0.12, 0.15), (-0.15, 0.3, 0.14, 0.18)]:
    m = np.exp(-(((u - cx) ** 2 + (v - cy) ** 2) / (rr * rr)) ** 1.6)
    alb -= d * m * (0.75 + 0.5 * fbm(S, S, 4, 8, int(cx * 100 + 100)))
# craters: dark floor, bright rim; most small
for i in range(700):
    cx, cy = rng.uniform(-1, 1, 2)
    if cx * cx + cy * cy > 0.95: continue
    rr = 0.006 + 0.07 * rng.random() ** 5
    d = np.sqrt((u - cx) ** 2 + (v - cy) ** 2) / rr
    alb += 0.035 * np.exp(-((d - 1) ** 2) * 18) - 0.03 * np.exp(-(d / 0.8) ** 6)
# Tycho and its rays (lower part)
tx, ty = -0.12, 0.62; dx, dy = u - tx, v - ty; dd = np.sqrt(dx * dx + dy * dy); ang = np.arctan2(dy, dx)
rays = np.clip(np.sin(ang * 23) * np.sin(ang * 37 + 1) , 0, 1) ** 6 * np.exp(-dd * 2.2)
alb += 0.12 * rays + 0.35 * np.exp(-((dd / 0.03) ** 2))
img = np.clip(alb, 0, 1) * (0.55 + 0.45 * z ** 0.4)   # a little limb darkening
img = np.where(disc, img, 0)
edge = np.clip((1 - np.sqrt(r2)) * S * 0.47, 0, 1)   # anti-aliased limb
img = img * edge
rgb = np.stack([img * 1.0, img * 0.97, img * 0.9], -1)
Image.fromarray((rgb * 255).astype(np.uint8)).save('assets/sky/moon.jpg', quality=88)

# ---- milky way (equirect, x = longitude, y = latitude, top = up) ----
W, H = 2048, 1024
lon = (np.arange(W, dtype=np.float32) / W) * 2 * np.pi - np.pi; lat = np.pi / 2 - (np.arange(H, dtype=np.float32) / H) * np.pi
LON, LAT = np.meshgrid(lon, lat)
D = np.stack([np.cos(LAT) * np.sin(LON), np.sin(LAT), np.cos(LAT) * np.cos(LON)], -1)   # three: x right, y up, z
n = np.array([0.1, 0.6, -0.8], np.float32); n /= np.linalg.norm(n)
c = np.array([-1.0, 0.25, 0.1], np.float32); c -= n * (c @ n); c /= np.linalg.norm(c)   # galactic centre near the moon side
b = D @ n                      # distance from the band's mid plane
along = D @ c
core = np.exp(-(b / 0.22) ** 2) * (0.45 + 0.55 * np.clip(along, 0, 1) ** 2)
halo = np.exp(-(b / 0.4) ** 2) * 0.06
cl = fbm(H, W, 7, 6, 3); dust = fbm(H, W, 6, 10, 4)
glow = (core * (0.15 + 1.9 * cl ** 2.2) + halo * cl) * (1 - 0.85 * np.clip((dust - 0.42) * 5 * np.exp(-((b - 0.02) / 0.06) ** 2), 0, 1))
glow = np.clip(glow, 0, None) ** 1.2
warm = np.clip(along, 0, 1) * np.exp(-(b / 0.12) ** 2)
rgb = np.stack([glow * (0.72 + 0.2 * warm), glow * (0.78 + 0.08 * warm), glow * (1.0 - 0.1 * warm)], -1) * 0.9
Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8)).save('assets/sky/milkyway.jpg', quality=82)
print('ok')
