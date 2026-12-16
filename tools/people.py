# Claude's people maker (Stage A): sculpts the crew as smooth "clay" figures from posed capsules and ellipsoids
# (a signed distance field, meshed with marching cubes, then thinned), so no outside character model is needed.
# Seen only from behind or asleep in the dark: no faces are modelled. Vertex colours carry the clothes.
# Usage: python3 tools/people.py   -> assets/people/pilot.glb, pilot-throttle.glb, crew-standing.glb (sleeper.glb with --sleeper; cut)
# Needs: pip install numpy scikit-image trimesh fast-simplification
import numpy as np, trimesh, fast_simplification
from skimage.measure import marching_cubes
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'assets' / 'people'
SUIT, SUIT_D, BLACK, CAP, BLANKET, GLOVE, PILLOW, SKIN = (
    (0.26, 0.30, 0.16), (0.19, 0.22, 0.12), (0.05, 0.05, 0.05), (0.12, 0.12, 0.11),
    (0.27, 0.29, 0.20), (0.09, 0.08, 0.07), (0.20, 0.22, 0.16), (0.42, 0.30, 0.24))


def rot(axis, a):
    c, s = np.cos(a), np.sin(a)
    if axis == 'x': return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
    if axis == 'y': return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


class Figure:
    """Primitives in the figure's own frame: x right, y up, forward = -z. Each: (kind, params, colour, blend)."""
    def __init__(self): self.prims = []
    def cone(self, a, b, ra, rb, col, k=0.03): self.prims.append(('cone', (np.array(a, float), np.array(b, float), ra, rb), col, k))
    def ell(self, c, r, col, k=0.03, R=None): self.prims.append(('ell', (np.array(c, float), np.array(r, float), np.eye(3) if R is None else R), col, k))
    def box(self, c, h, col, k=0.02, R=None, rr=0.03): self.prims.append(('box', (np.array(c, float), np.array(h, float), np.eye(3) if R is None else R, rr), col, k))

    def sdf(self, P):
        d = np.full(len(P), 1e9); colour = np.zeros((len(P), 3)); best = np.full(len(P), 1e9)
        for kind, p, col, k in self.prims:
            if kind == 'cone':
                a, b, ra, rb = p; ba = b - a; t = np.clip(((P - a) @ ba) / (ba @ ba), 0, 1)
                di = np.linalg.norm(P - a - t[:, None] * ba, axis=1) - (ra + (rb - ra) * t)
            elif kind == 'ell':
                c, r, R = p; q = (P - c) @ R; k0 = np.linalg.norm(q / r, axis=1); k1 = np.linalg.norm(q / (r * r), axis=1)
                di = k0 * (k0 - 1) / np.maximum(k1, 1e-6)
            else:
                c, h, R, rr = p; q = np.abs((P - c) @ R) - (h - rr)
                di = np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - rr
            hh = np.clip(0.5 + 0.5 * (di - d) / k, 0, 1)   # polynomial smooth union
            d = d * hh + di * (1 - hh) - k * hh * (1 - hh)
            near = di < best; best = np.where(near, di, best); colour[near] = col
        return d, colour


def human(f, M=np.eye(3), T=(0, 0, 0), spine=0.0, twist=0.0, head=(0.0, 0.0), arms=((0, 0, 0), (0, 0, 0)), legs=((0, 0), (0, 0)),
          jacket=True, headset=True, cap=False, gloves=True, boots=True, scale=1.0, torch=False):
    """Posed human. Pelvis at T, body frame M. spine: forward bend (rad). head: (nod, turn).
    arms: per side (left, right) = (flex forward, abduct out, elbow). legs: (hip flex, knee bend). All radians."""
    T = np.array(T, float)
    W = lambda p: T + M @ (np.array(p) * scale)
    Rs = rot('y', twist) @ rot('x', -spine)                     # chest frame relative to pelvis
    C = lambda p: W(Rs @ np.array(p))
    chest, neck0 = np.array([0, 0.30, 0]), np.array([0, 0.50, 0.01])
    # torso: hips, belly, chest (a flight jacket adds bulk), shoulders
    f.ell(W([0, 0.02, 0.0]), np.array([0.17, 0.12, 0.12]) * scale, SUIT, R=M)
    f.cone(W([0, 0.05, 0]), C([0, 0.28, 0.0]), 0.13 * scale, 0.15 * scale, SUIT)
    f.ell(C([0, 0.34, 0.01]), np.array([0.225 if jacket else 0.19, 0.17, 0.125 if jacket else 0.11]) * scale, SUIT if not jacket else SUIT_D, R=M @ Rs)
    for s in (-1, 1): f.ell(C([0.17 * s, 0.44, 0.01]), np.array([0.095, 0.075, 0.09]) * scale, SUIT_D if jacket else SUIT, R=M @ Rs)
    if jacket: f.cone(C([-0.09, 0.50, 0.03]), C([0.09, 0.50, 0.03]), 0.045 * scale, 0.045 * scale, SUIT_D, k=0.02)   # collar
    # neck and head (no face: seen from behind, or turned away)
    Rh = M @ Rs @ rot('y', head[1]) @ rot('x', -head[0])
    H = lambda p: C(neck0) + Rh @ (np.array(p) * scale)
    f.cone(C(neck0 - [0, 0.04, 0]), H([0, 0.08, 0]), 0.055 * scale, 0.05 * scale, CAP if cap else SKIN, k=0.02)
    f.ell(H([0, 0.17, 0.0]), np.array([0.078, 0.10, 0.095]) * scale, CAP if cap else SKIN, R=Rh)
    f.ell(H([0, 0.185, 0.022]), np.array([0.084, 0.102, 0.093]) * scale, CAP if cap else (0.05, 0.04, 0.035), k=0.01, R=Rh)   # hair / cap (covers the back of the head)
    if cap: f.ell(H([0, 0.235, 0.01]), np.array([0.07, 0.05, 0.08]) * scale, CAP, k=0.02, R=Rh)
    if headset:
        # round 3: big David Clark style cups and a padded band, so the headsets read from behind in the dark
        for s in (-1, 1): f.ell(H([0.098 * s, 0.16, 0.0]), np.array([0.042, 0.068, 0.058]) * scale, BLACK, k=0.006, R=Rh)
        band = [H([0.098 * s * np.cos(a), 0.17 + 0.118 * np.sin(a), 0.005]) for a, s in
                [(t, 1) for t in np.linspace(0, np.pi / 2, 5)] + [(t, -1) for t in np.linspace(np.pi / 2, 0, 5)]]
        for a, b in zip(band, band[1:]): f.cone(a, b, 0.02 * scale, 0.02 * scale, BLACK, k=0.004)
        f.cone(H([-0.09, 0.15, -0.02]), H([-0.06, 0.09, -0.11]), 0.008 * scale, 0.008 * scale, BLACK, k=0.003)   # boom mic
    # arms: (flex forward, abduct out, elbow bend)
    for s, (fl, ab, el) in zip((-1, 1), arms):
        sh = np.array([0.215 * s, 0.43, 0.01])
        down = rot('z', s * ab) @ np.array([0, -np.cos(fl), -np.sin(fl)])
        fore = rot('z', s * ab) @ np.array([0, -np.cos(fl + el), -np.sin(fl + el)])
        e = sh + down * 0.29; w = e + fore * 0.26
        f.cone(C(sh), C(e), 0.068 * scale, 0.055 * scale, SUIT_D if jacket else SUIT)
        f.cone(C(e), C(w), 0.052 * scale, 0.042 * scale, SUIT_D if jacket else SUIT)
        f.ell(C(w + fore * 0.08), np.array([0.04, 0.055, 0.025]) * scale, GLOVE if gloves else SKIN, R=M @ Rs)
        if torch and s == 1:   # a flashlight in the right fist, pointing where the forearm points
            f.cone(C(w + fore * 0.02), C(w + fore * 0.24), 0.02 * scale, 0.026 * scale, BLACK, k=0.005)
            print('torch lens at', np.round(C(w + fore * 0.25), 3), 'pointing', np.round(M @ Rs @ fore, 3))
    # legs: (hip flex, knee bend); thigh forward from the hip, shin bends back
    for s, (hf, kn) in zip((-1, 1), legs):
        hp = np.array([0.095 * s, -0.05, 0])
        th = np.array([0, -np.cos(hf), -np.sin(hf)]); sn = np.array([0, -np.cos(hf - kn), -np.sin(hf - kn)])
        k = hp + th * 0.44; a = k + sn * 0.43
        f.cone(W(hp), W(k), 0.09 * scale, 0.06 * scale, SUIT)
        f.cone(W(k), W(a), 0.058 * scale, 0.045 * scale, SUIT)
        foot = np.array([0, -np.cos(hf - kn + np.pi / 2), -np.sin(hf - kn + np.pi / 2)])
        f.cone(W(a), W(a + foot * 0.2), 0.05 * scale, 0.045 * scale, BLACK if boots else SUIT_D, k=0.02)


def mesh(f, lo, hi, step=0.011, tris=7000, name='x', extra=None):
    lo, hi = np.array(lo, float), np.array(hi, float)
    n = np.ceil((hi - lo) / step).astype(int) + 1
    g = np.stack(np.meshgrid(*[lo[i] + np.arange(n[i]) * step for i in range(3)], indexing='ij'), -1).reshape(-1, 3)
    d, _ = f.sdf(g)
    v, fc, nr, _ = marching_cubes(d.reshape(n), 0.0, spacing=(step,) * 3)
    v = v + lo
    v2, f2 = fast_simplification.simplify(v.astype(np.float32), fc.astype(np.int32), target_count=tris)
    _, col = f.sdf(v2.astype(float))
    m = trimesh.Trimesh(v2, f2, process=True)
    m.visual = trimesh.visual.ColorVisuals(m, vertex_colors=np.c_[(np.clip(col, 0, 1) * 255).astype(np.uint8), np.full(len(v2), 255, np.uint8)])
    OUT.mkdir(parents=True, exist_ok=True)
    (trimesh.Scene(extra(m)) if extra else m).export(OUT / f'{name}.glb', include_normals=True)
    print(name, len(m.vertices), 'verts', len(m.faces), 'tris', m.bounds.round(2).tolist())


def blanket(f, step=0.02):
    """Poncho liner draped over the sleeper from the shoulders to the feet: a height field laid over his body
    (tops of the body, spread and smoothed so it bridges the gaps), sagging to the pallet top at the edges."""
    from scipy.ndimage import maximum_filter, gaussian_filter
    xs, zs, ys = np.arange(-0.56, 0.78, step), np.arange(-0.72, 0.30, step), np.arange(0.0, 0.6, 0.008)
    X, Z, Y = np.meshgrid(xs, zs, ys, indexing='ij')
    d, _ = f.sdf(np.c_[X.ravel(), Y.ravel(), Z.ravel()])
    inside = d.reshape(X.shape) < 0
    top = np.where(inside.any(2), ys[np.argmax(np.where(inside, np.arange(len(ys)), -1), axis=2)], 0.0)
    h = gaussian_filter(maximum_filter(top, size=5), 2.2) + 0.025
    rng = np.random.default_rng(3)
    h += gaussian_filter(rng.normal(0, 0.03, h.shape), 2.5)   # soft folds
    h = np.maximum(h, 0.012)
    # edges droop a little over the sides (tucked under on the wall side)
    nx, nz = len(xs), len(zs)
    V = np.c_[np.repeat(xs, nz), h.ravel(), np.tile(zs, nx)]
    F = []
    for i in range(nx - 1):
        for j in range(nz - 1):
            a = i * nz + j; F += [[a, a + 1, a + nz], [a + 1, a + nz + 1, a + nz]]
    # woodland poncho-liner camouflage: soft blobs of green, brown and black
    c = gaussian_filter(rng.random((nx, nz)), 3); c2 = gaussian_filter(rng.random((nx, nz)), 2)
    c, c2 = (c - c.mean()) / c.std(), (c2 - c2.mean()) / c2.std()
    col = np.tile(np.array(BLANKET), (nx, nz, 1))
    col[c > 0.5] = (0.20, 0.16, 0.10); col[c < -0.7] = (0.36, 0.38, 0.24); col[c2 > 1.1] = (0.07, 0.07, 0.06)
    m = trimesh.Trimesh(V, np.array(F), process=False)
    m.visual = trimesh.visual.ColorVisuals(m, vertex_colors=np.c_[(col.reshape(-1, 3) * 255).astype(np.uint8), np.full(len(V), 255, np.uint8)])
    return m

if __name__ == '__main__':
    # Pilots: seated (pelvis at the origin), leaning a touch forward, hands forward to the yoke / throttles.
    for name, arms in [('pilot', ((1.0, 0.18, 0.55), (1.0, 0.18, 0.55))), ('pilot-throttle', ((0.95, 0.2, 0.5), (1.05, -0.35, 0.35)))]:
        f = Figure()
        human(f, spine=0.12, head=(0.05, 0.0), arms=arms, legs=((1.5, 1.45), (1.5, 1.45)))
        mesh(f, (-0.42, -0.6, -0.9), (0.42, 0.98, 0.3), tris=6000, name=name)
    # Round 3 (hold, frame 6): a crewman standing in the aisle with a flashlight (a silhouette against the red
    # hatch; awake and upright, never a casualty). Pelvis at the origin, feet ~0.95 m below; faces -z.
    f = Figure()
    human(f, spine=0.06, head=(0.28, 0.15), arms=((0.15, 0.1, 0.35), (1.15, -0.25, 0.3)), legs=((0.03, 0.05), (-0.04, 0.02)), torch=True)
    mesh(f, (-0.45, -1.05, -0.85), (0.45, 0.82, 0.3), tris=5000, name='crew-standing')
    # Sleeper: on his side (left side down) facing the wall (+x... see hold-crew.js), knees drawn up, head on his arm,
    # a knit cap, boots off. A poncho-liner blanket is draped over him in hold-crew.js.
    f = Figure()
    M = rot('z', np.pi / 2) @ rot('y', 0.0)      # lie on the left side: body "up" now points along -x... (head towards -x)
    human(f, M=M, T=(0, 0.17, 0), spine=0.25, head=(0.35, 0.0), arms=((1.4, 0.0, 1.9), (1.2, -0.2, 1.2)),
          legs=((1.45, 1.9), (1.25, 1.6)), jacket=True, headset=False, cap=True, boots=False)
    f.ell((-0.78, 0.07, 0.0), (0.14, 0.07, 0.2), PILLOW, k=0.02)   # rolled jacket under the head
    # (cut by the owner, 15 Dec: kept here in case he comes back)
    if '--sleeper' in __import__('sys').argv: mesh(f, (-1.05, -0.02, -0.8), (0.85, 0.5, 0.45), tris=7000, name='sleeper', extra=lambda m: [m, blanket(f)])

