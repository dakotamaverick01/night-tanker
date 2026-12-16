# Claude's matte painter (Stage A round 2): paints the real Hindu Kush (assets/terrain/hindukush.bin, see dem.py)
# as a wide backdrop strip for the cinematic shots (moon, cockpit windscreen, sunrise), the way film matte
# paintings are made. A "voxel space" renderer: for every image column it walks out from the eye over the height
# grid, near to far, and paints each slope it sees: moonlit or sunlit snow, dark rock, cavities, haze with
# distance, a few village lights in the valleys. Output: WebP with alpha (sky is transparent, the game's own sky,
# moon and stars show through). The strip is cylindrical: columns are equal angles of azimuth, rows equal angles of
# elevation, so backdrop.js can wrap it round the camera at the same angles. Not part of the site.
# Usage: python3 tools/matte.py [name ...]   (names in SHOTS below; default all) -> assets/sky/matte-<name>.webp
import sys, math
import numpy as np
from PIL import Image
from scipy.ndimage import zoom, gaussian_filter, map_coordinates
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
HALF = 95000.0                         # ground grid covers +-95 km in world x / z; row 0 = z -95 km (ahead)
R_EARTH = 6371000.0

# Each shot: eye (world x, z in m; height above sea level), azimuth of the strip's centre (deg; 0 = ahead -z,
# 90 = right +x, 180 = aft), horizontal and vertical extent (deg), elevation of the strip's bottom, light, size.
SHOTS = {
    'moon': dict(eye=(9000, -44000, 2900), az=182, hfov=26, el0=-2.2, el1=3.6, w=2400, h=580, near=6000,
                 light=(0.55, 0.38, -0.75), kind='night', village=(0.45, 0.56), fog=(3100, 260)),   # round 3: valley cloud (top m, ripple m)
    'cockpit': dict(eye=(16000, -40000, 3900), az=176, hfov=100, el0=-10.0, el1=6.0, w=3072, h=500, near=5000,
                    light=(0.5, 0.42, -0.75), kind='night', village=None),
    'sunrise': dict(eye=(5900, 11900, 6000), az=180, hfov=90, el0=-31.0, el1=6.0, w=3072, h=1260, near=2500,
                    light=(0.55, 0.22, 0.8), kind='dawn', village=None, sun_az=187, sun_el=3.5),   # round 3: sun where the game puts it (seat.sun)
}


def load_dem():
    """Real heights (Terrarium z11, ~60 m) and real winter snow (Sentinel-2 snow index, Jan-Feb 2022) on a uniform
    59 m grid over +-95 km, worked out exactly as tools/sat_far.py does (its first half), cached in /tmp."""
    cache = Path('/tmp/matte-ground.npz')
    if cache.exists():
        z = np.load(cache); return z['H'], z['snow']
    src = (ROOT / 'tools/sat_far.py').read_text()
    src = src[:src.index('xm = g * 1000')]                    # heights H and snow, nothing baked yet
    ns = {'__name__': 'sat_far', 'sys': type('S', (), {'argv': ['x']})}
    exec(compile(src, 'sat_far.py', 'exec'), ns)
    H, snow = ns['H'].astype(np.float32), ns['snow'].astype(np.float32)
    np.savez(cache, H=H, snow=snow)
    return H, snow


def detail(h):
    """A painter's relief: 1.3x steeper, plus fine ridged noise on the heights (rock ribs and gullies below the
    60 m data), so ridgelines and faces stay crisp in the telephoto shots."""
    h = 1500 + (h - 1500) * 1.3
    rng = np.random.default_rng(7); det = np.zeros_like(h)
    for s, a in [(3, 30), (1.5, 12)]:
        n = gaussian_filter(rng.normal(0, 1, h.shape).astype(np.float32), s); n /= n.std()
        det += a * (1 - 2 * np.abs(n))
    return (h + det * np.clip((h - 1800) / 2500, 0.1, 1.0)).astype(np.float32)


def shadows(h, L, cell):
    """Cast shadows: march along the light's azimuth (grid rotated so the light runs down the rows)."""
    from scipy.ndimage import rotate
    ang = math.degrees(math.atan2(L[0], -L[2]))                  # light azimuth (0 = from ahead, -z)
    tan_el = L[1] / math.hypot(L[0], L[2])
    r = rotate(h, -ang, reshape=True, order=1, mode='constant', cval=-1e4)
    sh = np.zeros_like(r); m = r[0].copy()
    for i in range(1, r.shape[0]):                               # rows run away from the light
        m = np.maximum(m - cell * tan_el, r[i - 1]); sh[i] = r[i] < m - 5
    back = rotate(sh.astype(np.float32), ang, reshape=True, order=1)
    oy, ox = (back.shape[0] - h.shape[0]) // 2, (back.shape[1] - h.shape[1]) // 2
    return gaussian_filter(back[oy:oy + h.shape[0], ox:ox + h.shape[1]], 1.0)


def shade(h, snow_real, light, kind):
    n = h.shape[0]; cell = 2 * HALF / n
    gz, gx = np.gradient(h, cell)                               # rows = z, cols = x
    nrm = np.stack([-gx, np.ones_like(h), -gz], -1); nrm /= np.linalg.norm(nrm, axis=-1, keepdims=True)
    L = np.array(light, float); L /= np.linalg.norm(L)
    lam = np.clip(nrm @ np.array([L[0], L[1], L[2]]), 0, 1) * (1 - 0.92 * shadows(h, L, cell))
    slope = 1 - nrm[..., 1]
    cav = np.clip((h - gaussian_filter(h, 8)) / 160 + 0.5, 0, 1)   # ridges bright, gullies dark
    rng = np.random.default_rng(3)
    nz = gaussian_filter(rng.normal(0, 1, h.shape), 2.0); nz /= nz.std()
    snow = np.clip(snow_real * 1.1 - np.clip((slope - 0.33) * 3.0, 0, 1) + 0.25 * (nz - 0.3), 0, 1)   # real snow, shed off cliffs
    if kind == 'dawn': snow = snow * np.clip((h - 3800) / 1000, 0, 1)   # dawn shot: snow on the high ranges (round 3: lower line, frame 4 is snowier)
    if kind == 'night':
        snowc, rockc, amb = np.array([0.80, 0.88, 1.0]), np.array([0.04, 0.045, 0.06]), np.array([0.006, 0.010, 0.024])
    else:
        snowc, rockc, amb = np.array([1.0, 0.8, 0.58]), np.array([0.06, 0.055, 0.06]), np.array([0.02, 0.034, 0.075])   # round 3: bluer, brighter shade side
    lit = lam ** 1.6 * (2.8 if kind == 'dawn' else 1.0)
    fine = gaussian_filter(rng.normal(0, 1, h.shape).astype(np.float32), 0.7); fine /= fine.std()
    alb = rockc[None, None] * (1 - snow[..., None]) + snowc[None, None] * snow[..., None]
    alb = alb * (1 + 0.18 * fine[..., None])
    c = alb * (lit[..., None] * 1.25 + amb[None, None] * 3) * (0.35 + 1.3 * cav[..., None] ** 1.5)
    return c.astype(np.float32)


def render(name, s, h, col):
    n = h.shape[0]; cell = 2 * HALF / n
    W, H = s['w'] * 2, s['h'] * 2                                 # 2x supersampled
    ex, ez, eh = s['eye']
    az = np.radians(s['az'] + np.linspace(-s['hfov'] / 2, s['hfov'] / 2, W))
    dx, dz = np.sin(az), -np.cos(az)
    el0, el1 = np.radians(s['el0']), np.radians(s['el1'])
    d = s.get('near', 800.0) * (1.0015 ** np.arange(4000)); d = d[d < 150000]       # distances, near to far
    ymax = np.full(W, -1.0); img = np.zeros((H, W, 3), np.float32); alpha = np.zeros((H, W), np.float32)
    haze_c = np.array([0.03, 0.045, 0.085] if s['kind'] == 'night' else [0.07, 0.085, 0.13], np.float32)
    if s['kind'] == 'dawn':                                       # warm glow in the haze toward the sun
        g = np.exp(-((np.degrees(az) - s['sun_az'] + 180) % 360 - 180) ** 2 / (2 * 7.0 ** 2))[:, None]
        warm = np.array([0.85, 0.62, 0.38], np.float32)[None]
    # Sub-grid detail: a tiling noise field at 12 m (rock ribs, snow streaks) laid over the 59 m data.
    rng = np.random.default_rng(5); T = 640; tcell = 12.0
    tn = sum(a * (lambda n: n / n.std())(gaussian_filter(rng.normal(0, 1, (T, T)).astype(np.float32), sg, mode='wrap')) for sg, a in [(1.0, 0.5), (2.5, 0.8), (6, 1.0)])
    from scipy.ndimage import spline_filter
    hs = spline_filter(h, 3); cs = [spline_filter(col[..., k], 3) for k in range(3)]   # once, not per step
    for di in d:
        px, pz = ex + dx * di, ez + dz * di
        ci, ri = (px + HALF) / cell, (pz + HALF) / cell
        ok = (ci > 0) & (ci < n - 1) & (ri > 0) & (ri < n - 1)
        hh = map_coordinates(hs, [ri, ci], order=3, mode='nearest', prefilter=False)
        tv = map_coordinates(tn, [(pz / tcell) % T, (px / tcell) % T], order=1, mode='wrap')
        hh = hh + tv * 6
        fogged = None
        if s.get('fog'):                                          # round 3 (frame 1): cloud lying in the valleys, its top rippled
            ftop = s['fog'][0] + s['fog'][1] * (map_coordinates(tn, [(pz / 90) % T, (px / 90) % T], order=1, mode='wrap') / 3)
            fogged = np.clip((ftop - hh) / 450, 0, 1) * np.clip((di - 9000) / 15000, 0, 1)   # soft: mist pooling low between the ridges
        hh = np.where(ok, hh, 900.0) - di * di / (2 * R_EARTH) * 0.87
        e = np.arctan2(hh - eh, di)
        y = (e - el0) / (el1 - el0) * H                          # rows counted from the bottom
        cc = np.stack([map_coordinates(cs[k], [ri, ci], order=3, mode='nearest', prefilter=False) for k in range(3)], -1)
        cc = np.clip(cc * (1 + 0.1 * tv)[:, None], 0, None)
        if fogged is not None:                                    # moonlit cloud tops: soft blue-white, a little texture
            cl = np.array([0.30, 0.36, 0.48], np.float32)[None] * (0.8 + 0.12 * tv)[:, None]
            cc = cc * (1 - 0.85 * fogged[:, None]) + cl * 0.85 * fogged[:, None]
        f = 0.7 * (1 - np.exp(-di / (45000 if s['kind'] == 'night' else 34000)))
        if s['kind'] == 'night': cc = cc * (0.3 + 0.7 * min(1.0, max(0.0, (di - 6000) / 22000)))   # the near ranges sit in shadow
        hc = haze_c if s['kind'] != 'dawn' else haze_c * (1 - g * (f / 0.7) ** 2) + warm * g * (f / 0.7) ** 2
        cc = cc * (1 - f) + hc * f
        y0 = np.maximum(ymax, 0).astype(int); y1 = np.clip(y, 0, H).astype(int)
        for c in np.nonzero(y1 > y0)[0]:                          # paint the newly visible span of this column
            img[H - y1[c]:H - y0[c], c] = cc[c]; alpha[H - y1[c]:H - y0[c], c] = 1
        ymax = np.maximum(ymax, y)
    if s['village']:                                              # warm lights scattered low in one valley, in view
        rng = np.random.default_rng(11); u0, u1 = s['village']
        for _ in range(140):
            u = rng.uniform(u0, u1) + rng.normal(0, 0.01); c = int(u * W)
            col_alpha = np.nonzero(alpha[:, c])[0]
            if len(col_alpha) < 30: continue
            r = int(H - 1 - rng.uniform(0.02, 0.08) * H)
            if alpha[r, c] > 0 and rng.random() < 0.8:
                img[r - 1:r + 2, c - 1:c + 2] = [1.6, 1.0, 0.45] if rng.random() < 0.85 else [1.1, 1.2, 1.3]
    if s['kind'] == 'dawn':                                       # round 3 (frame 4): light shafts fanning down from the sun over the range
        sx = (s['sun_az'] - s['az'] + s['hfov'] / 2) / s['hfov'] * W; sy = H - (s['sun_el'] - s['el0']) / (s['el1'] - s['el0']) * H
        yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); ang = np.arctan2(xx - sx, yy - sy); dist = np.hypot(xx - sx, yy - sy) / H
        rng2 = np.random.default_rng(21); a = rng2.normal(0, 1, 720)
        ray = gaussian_filter(a, 2.5, mode='wrap'); ray = np.clip((ray - ray.mean()) / ray.std() * 0.5 + 0.35, 0, 1) ** 2.5
        rays = ray[((ang + np.pi) / (2 * np.pi) * 720).astype(int) % 720] * np.exp(-dist * 3.2) * np.clip(dist * 6, 0, 1)
        img += np.array([0.9, 0.62, 0.36], np.float32) * (rays * alpha * 0.3)[..., None]
        del yy, xx, ang, dist
    img = np.clip(gaussian_filter(img, (1.2, 0.4, 0)), 0, 1)   # soften the step bands down each column
    rgba = np.dstack([(img / (1 + img * 0.6)) ** (1 / 2.2), alpha])   # soft shoulder, then display gamma
    out = Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').resize((s['w'], s['h']), Image.LANCZOS)
    p = ROOT / f'assets/sky/matte-{name}.webp'
    out.save(p, 'WEBP', quality=82, method=6)
    print(p.name, out.size, p.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    names = sys.argv[1:] or list(SHOTS)
    h, snow = load_dem()
    h = detail(h)
    for nm in names:
        s = SHOTS[nm]
        render(nm, s, h, shade(h, snow, s['light'], s['kind']))
