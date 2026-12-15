// Receiver stand-in (NEON-001): a battle-damaged A-10 holding below and behind the boom pod in moonlight.
// Same contract as starter.js: ctx.receiver = { group, receptacle, home, offset, gust } for boom.js, plus
// ctx.receiver.leakPoint (an Object3D at the wing hole, for leak.js). Receptacle: nose top, centre line, just
// ahead of the canopy (where the real A-10's is). Geometry in a10-geo.js; 2K colour/normal/roughness maps made here.
// Cost: 5 draws (airframe, canopy, lights, receptacle ring + door), about 50k triangles, 2 lights (moon + sky);
// the moon casts the scene's one 1024² shadow, fitted around both jets.
import * as THREE from 'three';
import { buildA10 } from './a10-geo.js';

const TEX = 2048;

function rng(seed) {   // mulberry32: the same paint every load
  return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

function canvas() { const c = document.createElement('canvas'); c.width = c.height = TEX; return [c, c.getContext('2d')]; }

// Worn two-tone dark grey camouflage, panel lines, rivets, exhaust and oil grime streaking aft (+v = aft).
function makeMaps(renderer) {
  const R = rng(1977), [cc, c] = canvas(), [hc, h] = canvas();
  c.fillStyle = '#6c7278'; c.fillRect(0, 0, TEX, TEX);
  h.fillStyle = '#808080'; h.fillRect(0, 0, TEX, TEX);
  const blob = (g, x, y, r, col, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(0.7, `rgba(${col},${a * 0.8})`); gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  };
  for (let i = 0; i < 46; i++) {   // darker camouflage patches, each a cluster of soft blobs
    const x = R() * TEX, y = R() * TEX;
    for (let k = 0; k < 9; k++) blob(c, x + (R() - 0.5) * 300, y + (R() - 0.5) * 300, 60 + R() * 140, '66,71,77', 0.6);
  }
  for (let i = 0; i < 4000; i++) blob(c, R() * TEX, R() * TEX, 4 + R() * 30, R() < 0.5 ? '30,32,34' : '120,126,132', 0.06);
  for (let i = 0; i < 700; i++) {   // grime streaks running aft
    const x = R() * TEX, y = R() * TEX, len = 80 + R() * 500;
    const g = c.createLinearGradient(x, y, x, y + len);
    g.addColorStop(0, `rgba(28,26,24,${0.05 + R() * 0.12})`); g.addColorStop(1, 'rgba(28,26,24,0)');
    c.fillStyle = g; c.fillRect(x, y, 1 + R() * 7, len);
  }
  // Panel lines (grooves in the height map) and rivet rows.
  c.lineWidth = 2; h.lineWidth = 3;
  c.strokeStyle = 'rgba(20,22,24,0.55)'; h.strokeStyle = '#303030';
  const line = (x0, y0, x1, y1) => { for (const g of [c, h]) { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); } };
  for (let y = 0; y < TEX; y += 128) {
    line(0, y + (R() - 0.5) * 6, TEX, y + (R() - 0.5) * 6);
    for (let x = R() * 200; x < TEX; x += 120 + R() * 220) line(x, y, x, y + 128);
  }
  c.fillStyle = 'rgba(20,22,24,0.35)'; h.fillStyle = '#b0b0b0';
  for (let y = 10; y < TEX; y += 128) for (let x = 0; x < TEX; x += 12) { c.fillRect(x, y, 2, 2); h.fillRect(x, y, 3, 3); }
  for (let i = 0; i < 2500; i++) {   // paint chips: bare primer showing, slightly sunk
    const x = R() * TEX, y = R() * TEX, s = 1 + R() * 4;
    c.fillStyle = 'rgba(128,132,136,0.6)'; c.fillRect(x, y, s, s); h.fillStyle = '#707070'; h.fillRect(x, y, s, s);
  }
  for (let i = 0; i < 60; i++) blob(h, R() * TEX, R() * TEX, 30 + R() * 90, R() < 0.5 ? '96,96,96' : '160,160,160', 0.35);   // dents

  // Normal map from the height map; roughness from the paint (grime and chips rougher, clean paint satin).
  const H = h.getImageData(0, 0, TEX, TEX).data, C = c.getImageData(0, 0, TEX, TEX).data;
  const N = h.createImageData(TEX, TEX), Rm = c.createImageData(TEX, TEX), n = N.data, r = Rm.data, S = 2.2;
  for (let y = 0; y < TEX; y++) for (let x = 0; x < TEX; x++) {
    const i = (y * TEX + x) * 4, xl = (y * TEX + ((x + TEX - 1) % TEX)) * 4, xr = (y * TEX + (x + 1) % TEX) * 4;
    const yu = (((y + TEX - 1) % TEX) * TEX + x) * 4, yd = (((y + 1) % TEX) * TEX + x) * 4;
    const dx = (H[xr] - H[xl]) / 255 * S, dy = (H[yd] - H[yu]) / 255 * S, l = Math.hypot(dx, dy, 1);
    n[i] = (-dx / l * 0.5 + 0.5) * 255; n[i + 1] = (dy / l * 0.5 + 0.5) * 255; n[i + 2] = (1 / l * 0.5 + 0.5) * 255; n[i + 3] = 255;
    const lum = C[i + 1] / 255, g = Math.min(255, Math.max(0, (0.5 + (0.36 - lum) * 1.2 + (R() - 0.5) * 0.08) * 255));
    r[i] = r[i + 1] = r[i + 2] = g; r[i + 3] = 255;
  }
  const [nc, nx] = canvas(); nx.putImageData(N, 0, 0);
  const [rc, rx] = canvas(); rx.putImageData(Rm, 0, 0);
  const aniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const tex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(cc, true), normalMap: tex(nc), roughnessMap: tex(rc) };
}

export function create(ctx) {
  const root = new THREE.Group();
  ctx.scene.add(root);

  // The two live lights (kept from starter.js). The moon casts the one shadow map, fitted around both jets.
  const moon = new THREE.DirectionalLight(0xbfcce8, 3.0);
  const aim = new THREE.Object3D(); aim.position.set(0, -5, 6);
  moon.target = aim;
  moon.position.copy(aim.position).addScaledVector(new THREE.Vector3(-400, 600, 900).normalize(), 80);
  moon.castShadow = true;
  const sc = moon.shadow.camera;
  sc.left = -26; sc.right = 26; sc.top = 26; sc.bottom = -26; sc.near = 40; sc.far = 125;
  moon.shadow.mapSize.set(1024, 1024); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.03;
  root.add(moon, aim, new THREE.HemisphereLight(0x3a4870, 0x0a0d16, 0.8));

  const geo = buildA10(), maps = makeMaps(ctx.renderer);
  const skin = new THREE.MeshStandardMaterial({ ...maps, vertexColors: true, color: 0xffffff, metalness: 0.15,
    roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8), side: THREE.DoubleSide });
  const glass = new THREE.MeshStandardMaterial({ color: 0x0e1420, roughness: 0.08, metalness: 0.7 });

  const jet = new THREE.Group();
  const airframe = new THREE.Mesh(geo.airframe, skin);
  const canopy = new THREE.Mesh(geo.canopy, glass);
  for (const m of [airframe, canopy]) { m.castShadow = m.receiveShadow = true; }
  const lights = new THREE.Mesh(geo.lights, new THREE.MeshBasicMaterial({ vertexColors: true }));
  jet.add(airframe, canopy, lights);

  // Receptacle: the refuelling door on the nose, lit ring (as starter.js).
  const lit = (c) => new THREE.MeshBasicMaterial({ color: c });
  const receptacle = new THREE.Object3D();
  receptacle.name = 'receptacle';
  receptacle.position.copy(geo.receptacle);
  receptacle.rotation.x = -geo.noseSlope;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.04, 6, 16).rotateX(Math.PI / 2), lit(new THREE.Color(1.6, 1.5, 1.2)));
  const hole = new THREE.Mesh(new THREE.CircleGeometry(0.2, 12).rotateX(-Math.PI / 2).translate(0, 0.012, 0), lit(0x050608));
  receptacle.add(ring, hole);
  jet.add(receptacle);

  // Where the fuel leaves the wing hole (leak.js reads its world position).
  const leakPoint = new THREE.Object3D();
  leakPoint.position.copy(geo.leak);
  jet.add(leakPoint);

  root.add(jet);
  ctx.benchTargets.receiver = { object: jet, label: 'Receiver hidden' };
  // boom.js sets `home` (where the jet sits so the receptacle meets a mid-envelope boom) before the first frame.
  ctx.receiver = { group: jet, receptacle, home: new THREE.Vector3(0, -12, 20), offset: new THREE.Vector3(), gust: 1, leakPoint };

  return {
    update(dt, t) {
      // A lazy drift, like a receiver holding formation by hand. `gust` scales it (turbulence: the integrator).
      const g = ctx.receiver.gust, o = ctx.receiver.offset;
      o.set(Math.sin(t * 0.31) * 0.55 + Math.sin(t * 0.83 + 2) * 0.15,
        Math.sin(t * 0.23 + 1) * 0.35 + Math.sin(t * 0.71) * 0.1,
        Math.sin(t * 0.19 + 4) * 0.45).multiplyScalar(g);
      jet.position.copy(ctx.receiver.home).add(o);
      jet.rotation.z = Math.sin(t * 0.31 + 0.6) * 0.035 * g;
      jet.rotation.x = Math.sin(t * 0.23 + 2.2) * 0.015 * g;
    },
  };
}
