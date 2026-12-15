# Claude's terrain tool: bakes assets/terrain/near-shade.jpg, the moonlit colour of the close range (+-HALF km around
# the jets, the part the boom pod looks down on), offline, at ~16 m per pixel:
#  - height: Terrarium tiles at z13 (~30 m SRTM, AWS Open Data), the same ground as tools/dem.py;
#  - snow: the REAL winter snow cover from Sentinel-2 (ESA Copernicus, AWS Open Data "sentinel-cogs"), a cloud-free
#    pass on 26 Jan 2022: snow index NDSI = (green - SWIR) / (green + SWIR), which does not care about sun shading;
#  - light: the game's moon (terrain.js LIT), per pixel, with cast shadows and dark gullies.
# Same world frame as dem.py: aircraft at the origin heading HEADING, row 0 = ahead (-Z), column 0 = left (-X).
# Usage: python3 tools/sat.py [out.jpg] [half km] [pixels]. Needs numpy, scipy, rasterio, pillow. Not part of the site.
import io, math, sys, urllib.request
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates, gaussian_filter
import rasterio
from rasterio.warp import transform

OUT = sys.argv[1] if len(sys.argv) > 1 else 'assets/terrain/near-shade.jpg'
HALF = float(sys.argv[2]) if len(sys.argv) > 2 else 16.0
N = int(sys.argv[3]) if len(sys.argv) > 3 else 2048
HEADING, CENTRE, R_EARTH, ALT = 223.0, (35.25, 69.62), 6371.0, 7600
LIT = np.array([-0.3, 0.6, 0.93]); LIT /= np.linalg.norm(LIT)      # terrain.js: x right, y up, z aft
S2 = 'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/42/S/{t}/2022/1/S2A_42S{t}_20220126_0_L2A/{b}.tif'

h = math.radians(HEADING)
g = np.linspace(-HALF, HALF, N)
X, Zw = np.meshgrid(g, g)
north = -Zw * math.cos(h) + X * math.cos(h + math.pi / 2)
east = -Zw * math.sin(h) + X * math.sin(h + math.pi / 2)
lat = CENTRE[0] + np.degrees(north / R_EARTH)
lon = CENTRE[1] + np.degrees(east / (R_EARTH * math.cos(math.radians(CENTRE[0]))))

# Heights (m above sea level), z13 tiles, cubic.
Z = 13
n = 2 ** Z
tx = (lon + 180) / 360 * n
ty = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
x0, x1, y0, y1 = int(tx.min()), int(tx.max()), int(ty.min()), int(ty.max())
mos = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
for a in range(y0, y1 + 1):
    for b in range(x0, x1 + 1):
        im = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(
            f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{b}/{a}.png').read())).convert('RGB'), np.float32)
        mos[(a - y0) * 256:(a - y0 + 1) * 256, (b - x0) * 256:(b - x0 + 1) * 256] = im[..., 0] * 256 + im[..., 1] + im[..., 2] / 256 - 32768
H = map_coordinates(mos, [(ty - y0) * 256 - 0.5, (tx - x0) * 256 - 0.5], order=3, mode='nearest')
print('heights', H.min(), H.max())

# Snow index from Sentinel-2 (two tiles cover the box).
ux, uy = transform('EPSG:4326', 'EPSG:32642', lon.ravel().tolist(), lat.ravel().tolist())
ux, uy = np.array(ux).reshape(N, N), np.array(uy).reshape(N, N)
def band(name):
    out = np.full((N, N), np.nan, np.float32)
    for t in ('WE', 'WD'):
        with rasterio.open(S2.format(t=t, b=name)) as r:
            l, bo, ri, to = r.bounds
            m = (ux >= l) & (ux < ri) & (uy > bo) & (uy <= to) & np.isnan(out)
            if not m.any(): continue
            win = rasterio.windows.from_bounds(ux[m].min() - 50, uy[m].min() - 50, ux[m].max() + 50, uy[m].max() + 50, r.transform)
            win = win.round_offsets().round_lengths()
            a = r.read(1, window=win).astype(np.float32)
            wt = r.window_transform(win)
            col, row = ~wt * (ux[m], uy[m])
            out[m] = map_coordinates(a, [row - 0.5, col - 0.5], order=1, mode='nearest')
            print(name, t, a.shape)
    return out
G, SW = band('B03'), band('B11')
ndsi = np.nan_to_num((G - SW) / np.maximum(G + SW, 1), nan=0.5)
snow = np.clip((ndsi - 0.25) / 0.3, 0, 1)
Image.fromarray((snow * 255).astype(np.uint8)).save('/tmp/sat/snow.png')

# Moonlight per pixel.
px = 2 * HALF * 1000 / (N - 1)
gz, gx = np.gradient(H, px)          # rows = z (aft), cols = x (right)
il = 1 / np.sqrt(gx * gx + 1 + gz * gz)
nx, ny, nz = -gx * il, il, -gz * il
L = np.clip((nx * LIT[0] + ny * LIT[1] + nz * LIT[2]) * 1.35, 0, None)
# Cast shadows: march from the moon side (+z, last row) toward -z per column.
tanE = LIT[1] / math.hypot(LIT[0], LIT[2])
sh = np.full(N, -1e9); shadow = np.zeros((N, N), np.float32)
for j in range(N - 1, -1, -1):
    sh = sh - tanE * px
    shadow[j] = np.clip((sh - H[j]) / 40, 0, 1)
    sh = np.maximum(sh, H[j])
L = L * (1 - 0.9 * shadow)
cav = H - gaussian_filter(H, 3)
L = np.clip(L * np.clip(1 + cav / 30, 0.2, 1.3), 0, 1) ** 1.6
def mix(a, b, t): return a + (np.array(b, np.float32) - a) * t[..., None]
SNOW_L, SNOW_D, ROCK_L, ROCK_D, VALLEY = [236, 242, 255], [28, 46, 96], [92, 90, 98], [12, 15, 30], [8, 10, 20]
rock = mix(np.broadcast_to(np.float32(ROCK_D), (N, N, 3)), ROCK_L, L)
sn = mix(np.broadcast_to(np.float32(SNOW_D), (N, N, 3)), SNOW_L, L)
c = rock + (sn - rock) * snow[..., None]
low = np.clip((H - 1500) / 500, 0, 1)
c = mix(np.broadcast_to(np.float32(VALLEY), (N, N, 3)), [0, 0, 0], np.zeros((N, N))) * 0 + c * (0.35 + 0.65 * low[..., None]) + np.float32(VALLEY) * (0.65 - 0.65 * low[..., None])
Image.fromarray(np.clip(c, 0, 255).astype(np.uint8)).save(OUT, quality=84, optimize=False)
print('saved', OUT, f'{px:.1f} m/px, snow {snow.mean() * 100:.0f}%')
