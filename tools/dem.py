# Claude's terrain tool: builds assets/terrain/hindukush.bin, the real ground under the refuelling track, from the
# free Terrarium elevation tiles (AWS Open Data "Terrain Tiles"; SRTM and others, see assets/CREDITS.md).
# The game's world: aircraft at the origin, heading HEADING degrees true, nose towards -Z, +X to the right.
# The track is over the mouth of the Panjshir, flying home towards Bagram (ahead); aft, from the boom pod, the high
# Hindu Kush. Bagram's position in world km is printed (for the far runway).
# Output: SIZE x SIZE little-endian int16 heights in metres above sea level, covering +-HALF_KM km in world X/Z,
# row 0 = world z = -HALF_KM (ahead), column 0 = x = -HALF_KM. Not part of the site.
# Usage: python3 tools/dem.py [out file] [half size km] [size]
#   python3 tools/dem.py assets/terrain/hindukush.bin 66 ; python3 tools/dem.py assets/terrain/hindukush-near.bin 24 1000
import io, math, sys, urllib.request
import numpy as np
from PIL import Image

BAGRAM = (34.946, 69.265)      # lat, lon (runway centre, approx.)
HEADING = 223.0                # degrees true: south-west, straight at Bagram
CENTRE = (35.25, 69.62)        # lat, lon of the aircraft
HALF_KM = float(sys.argv[2]) if len(sys.argv) > 2 else 66.0   # 66 = whole range (z10); 16 = sharp near grid (z12)
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 768
Z = 10 if HALF_KM > 30 else 13   # tile zoom: ~125 m / ~16 m per pixel at 35 N (SRTM underneath is ~30 m)

R_EARTH = 6371.0
h = math.radians(HEADING)
clat, clon = CENTRE

def tile_xy(lat, lon):
    n = 2 ** Z
    x = (lon + 180) / 360 * n
    y = (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n
    return x, y

# World (x right, z aft, km) -> geo. Forward (-Z) is the heading; right (+X) is heading + 90.
g = np.linspace(-HALF_KM, HALF_KM, SIZE)
X, Zw = np.meshgrid(g, g)
north = -Zw * math.cos(h) + X * math.cos(h + math.pi / 2)
east = -Zw * math.sin(h) + X * math.sin(h + math.pi / 2)
lat = clat + np.degrees(north / R_EARTH)
lon = clon + np.degrees(east / (R_EARTH * math.cos(math.radians(clat))))
tx, ty = tile_xy(lat, lon)
x0, x1, y0, y1 = int(tx.min()), int(tx.max()), int(ty.min()), int(ty.max())
mosaic = np.zeros(((y1 - y0 + 1) * 256, (x1 - x0 + 1) * 256), np.float32)
for ty_ in range(y0, y1 + 1):
    for tx_ in range(x0, x1 + 1):
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{tx_}/{ty_}.png'
        a = np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(url).read())).convert('RGB'), np.float32)
        mosaic[(ty_ - y0) * 256:(ty_ - y0 + 1) * 256, (tx_ - x0) * 256:(tx_ - x0 + 1) * 256] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
# Bilinear sample.
px, py = (tx - x0) * 256 - 0.5, (ty - y0) * 256 - 0.5
ix, iy = np.clip(np.floor(px).astype(int), 0, mosaic.shape[1] - 2), np.clip(np.floor(py).astype(int), 0, mosaic.shape[0] - 2)
fx, fy = px - ix, py - iy
hgt = (mosaic[iy, ix] * (1 - fx) * (1 - fy) + mosaic[iy, ix + 1] * fx * (1 - fy) + mosaic[iy + 1, ix] * (1 - fx) * fy + mosaic[iy + 1, ix + 1] * fx * fy)
out = sys.argv[1] if len(sys.argv) > 1 else 'assets/terrain/hindukush.bin'
np.clip(hgt, -1000, 9000).astype('<i2').tofile(out)
dn = math.radians(BAGRAM[0] - clat) * R_EARTH
de = math.radians(BAGRAM[1] - clon) * R_EARTH * math.cos(math.radians(clat))
bx = dn * math.cos(h + math.pi / 2) + de * math.sin(h + math.pi / 2)
bz = -(dn * math.cos(h) + de * math.sin(h))
print(f'tiles {x1 - x0 + 1}x{y1 - y0 + 1}, heights {hgt.min():.0f}..{hgt.max():.0f} m, below the jets {hgt[SIZE // 2, SIZE // 2]:.0f} m, '
      f'Bagram at world x {bx:.1f} km, z {bz:.1f} km')
