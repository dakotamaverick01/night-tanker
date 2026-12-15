# Claude's terrain tool: bakes assets/terrain/far-shade.jpg, the moonlit colour of the WHOLE range (+-66 km), laid out
# on terrain.js's stretched grid (texel i -> x = A*u + B*u|u|^5, u = 2i/(N-1) - 1; row 0 = ahead, -Z), so it drops
# in as the terrain's main texture. Same recipe as tools/sat.py (Sentinel-2 snow index + moonlight with cast shadows
# and gullies), from coarser data: heights from Terrarium z11 (~60 m), Sentinel-2 read at 40 m, six tiles
# (42S VE/WE/XE/VD/WD/XD, clear winter passes Jan-Feb 2022). The sharp close range stays in near-shade.jpg.
# Worked out on a uniform ~59 m grid first, then resampled onto the stretched layout.
# Usage: python3 tools/sat_far.py [out.jpg] [pixels]. Needs numpy, scipy, rasterio, pillow. Not part of the site.
import io, math, sys, urllib.request

def fetch(url, tries=4):
    for k in range(tries):
        try: return urllib.request.urlopen(url, timeout=60).read()
        except Exception:
            if k == tries - 1: raise
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
import rasterio
from rasterio.warp import transform

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/terrain/far-shade.jpg'
N = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
A, Bs = 6000, 60000                       # terrain.js stretch
HEADING, CENTRE, R_EARTH = 223.0, (35.25, 69.62), 6371.0
LIT = np.array([-0.3, 0.6, 0.93]); LIT /= np.linalg.norm(LIT)
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/42/S/{t}/2022/{m}/S2{s}_42S{t}_2022{m:02d}{d:02d}_0_L2A/{b}.tif'
TILES = [('WE', 'A', 1, 26), ('WD', 'A', 2, 5), ('VE', 'A', 1, 26), ('VD', 'A', 1, 26), ('XE', 'B', 2, 27), ('XD', 'A', 2, 12)]

U, HALF = 3200, 95.0                                   # uniform working grid: ~59 m, covers the grid's corners
g = np.linspace(-HALF, HALF, U)
X, Zw = np.meshgrid(g, g)
h = math.radians(HEADING)
north = -Zw * math.cos(h) + X * math.cos(h + math.pi / 2)
east = -Zw * math.sin(h) + X * math.sin(h + math.pi / 2)
lat = CENTRE[0] + np.degrees(north / R_EARTH)
lon = CENTRE[1] + np.degrees(east / (R_EARTH * math.cos(math.radians(CENTRE[0]))))

Z = 11
n = 2 ** Z
tx = (lon + 180) / 360 * n
ty = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
x0, x1, y0, y1 = int(tx.min()), int(tx.max()), int(ty.min()), int(ty.max())
mos = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
for a in range(y0, y1 + 1):
    for b in range(x0, x1 + 1):
        im = np.asarray(Image.open(io.BytesIO(fetch(
            f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{b}/{a}.png'))).convert('RGB'), np.float32)
        mos[(a - y0) * 256:(a - y0 + 1) * 256, (b - x0) * 256:(b - x0 + 1) * 256] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
H = map_coordinates(mos, [(ty - y0) * 256 - 0.5, (tx - x0) * 256 - 0.5], order=3, mode='nearest')
print('heights', H.min(), H.max())

ux, uy = transform('EPSG:4326', 'EPSG:32642', lon.ravel().tolist(), lat.ravel().tolist())
ux, uy = np.array(ux).reshape(U, U), np.array(uy).reshape(U, U)
def band(name):
    out = np.full((U, U), np.nan, np.float32)
    for t, s, m, d in TILES:
        with rasterio.open(S2.format(t=t, s=s, m=m, d=d, b=name)) as r:
            l, bo, ri, to = r.bounds
            k = (ux >= l) & (ux < ri) & (uy > bo) & (uy <= to) & np.isnan(out)
            if not k.any(): continue
            a = r.read(1, out_shape=(2745, 2745)).astype(np.float32)
            a[a == 0] = np.nan
            col = (ux[k] - l) / (ri - l) * 2745 - 0.5; row = (to - uy[k]) / (to - bo) * 2745 - 0.5
            out[k] = map_coordinates(a, [row, col], order=1, mode='nearest', cval=np.nan)
            print(name, t, int(k.sum()))
    return out
G, SW = band('B03'), band('B11')
ndsi = (G - SW) / np.maximum(G + SW, 1)
snow = np.clip((ndsi - 0.25) / 0.3, 0, 1)
snow = np.where(np.isnan(snow), np.clip((H - 2100) / 400, 0, 1), snow)   # any gap: snow by height

xm = g * 1000
gz, gx = np.gradient(H, xm, xm)
il = 1 / np.sqrt(gx * gx + 1 + gz * gz)
L = np.clip((-gx * il * LIT[0] + il * LIT[1] - gz * il * LIT[2]) * 1.35, 0, None)
tanE = LIT[1] / math.hypot(LIT[0], LIT[2])
sh = np.full(U, -1e9); shadow = np.zeros((U, U), np.float32)
for j in range(U - 1, -1, -1):
    if j < U - 1: sh = sh - tanE * (xm[j + 1] - xm[j])
    shadow[j] = np.clip((sh - H[j]) / 40, 0, 1)
    sh = np.maximum(sh, H[j])
L = L * (1 - 0.9 * shadow)
cav = H - gaussian_filter(H, 2)
L = np.clip(L * np.clip(1 + cav / 30, 0.2, 1.3), 0, 1) ** 1.6
def mix(a, b, t): return a + (np.array(b, np.float32) - a) * t[..., None]
SNOW_L, SNOW_D, ROCK_L, ROCK_D, VALLEY = [236, 242, 255], [28, 46, 96], [92, 90, 98], [12, 15, 30], [8, 10, 20]
rock = mix(np.broadcast_to(np.float32(ROCK_D), (U, U, 3)), ROCK_L, L)
sn = mix(np.broadcast_to(np.float32(SNOW_D), (U, U, 3)), SNOW_L, L)
c = rock + (sn - rock) * snow[..., None]
low = np.clip((H - 1500) / 500, 0, 1)[..., None]
c = c * (0.35 + 0.65 * low) + np.float32(VALLEY) * (0.65 - 0.65 * low)
# Resample onto the stretched layout (blurred a little so far texels average their ground, no shimmer).
u = np.linspace(-1, 1, N)
gs = (A * u + Bs * u * np.abs(u) ** 5) / 1000
fi = (gs + HALF) / (2 * HALF) * (U - 1)
FI, FJ = np.meshgrid(fi, fi)
out = np.stack([map_coordinates(gaussian_filter(c[..., k], 1.0), [FJ, FI], order=1, mode='nearest') for k in range(3)], -1)
Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(OUT, quality=82)
print('saved', OUT, f'snow {snow.mean() * 100:.0f}%')
