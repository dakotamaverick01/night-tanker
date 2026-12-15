// Boom pod interior stand-in (Claude, Stage 1 stress test, 15 Dec). What the operator sees around the edges while
// lying prone looking aft through the pod window: the window frame and its recess, the glass (smudged, faint
// reflections), the instrument panel under the window with glowing gauges and the boom position indicator, the
// flight-control stick (right hand) and telescope lever (left hand), the chin rest, overhead switch panel and the
// side walls, in a dim red flood. Built in the camera's own frame (the pod seat is fixed), drawn only in the pod view.
// Cost target (final): about 40k triangles, 2 materials with 1K maps + 1 glowing panel texture, 1 live light
// (the red flood: the scene's third and last). Shares nothing; registers ctx.benchTargets.pod.
import * as THREE from 'three';

// Window framing. Default = Stage 1 stand-in. ?win=a|b|c = review-only framing options (mock-up, 15 Dec).
const WINS = {
  def: { D: 0.72, x: 0.5, top: 0.22, bot: -0.26 },
  a: { D: 0.5, x: 0.4, top: 0.26, bot: -0.16 },
  b: { D: 0.42, x: 0.46, top: 0.28, bot: -0.15 },
  c: { D: 0.36, x: 0.5, top: 0.3, bot: -0.15 },
};
const WIN = new URLSearchParams(location.search).get('win');
const W0 = WINS[WIN] || WINS.def;
const MOCK = W0 !== WINS.def;   // mock-up: pull panel, controls and chin rest into view
const D = W0.D;                         // window plane distance from the eye, metres
const OPEN = { x: W0.x, top: W0.top, bot: W0.bot };   // window opening, in the eye's frame

function noiseTex(size, base, vary, seed) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), img = g.createImageData(size, size);
  let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < size * size; i++) {
    const v = base + (rnd() - 0.5) * vary;
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // scuffs and panel lines
  g.strokeStyle = `rgba(0,0,0,.35)`; g.lineWidth = 2;
  for (let i = 0; i < 18; i++) { const y = rnd() * size; g.beginPath(); g.moveTo(0, y); g.lineTo(size, y + (rnd() - 0.5) * 8); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

function panelTex() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#121416'; g.fillRect(0, 0, 1024, 512);
  const dial = (x, y, r, col) => {
    g.fillStyle = '#050607'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.strokeStyle = col; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r * 0.85, 2.4, 7.0); g.stroke();
    for (let a = 2.4; a < 7; a += 0.35) { g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); g.lineTo(x + Math.cos(a) * r * 0.85, y + Math.sin(a) * r * 0.85); g.stroke(); }
    const a = 2.4 + Math.random() * 4; g.lineWidth = 4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.75, y + Math.sin(a) * r * 0.75); g.stroke();
  };
  for (let i = 0; i < 7; i++) dial(80 + i * 140, 150, 52, i % 3 ? '#ffb070' : '#ff6a50');
  // boom position indicator: a grid with a cross
  g.strokeStyle = '#ffcf80'; g.lineWidth = 2; g.strokeRect(380, 260, 260, 200);
  for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(380 + i * 65, 260); g.lineTo(380 + i * 65, 460); g.stroke(); g.beginPath(); g.moveTo(380, 260 + i * 50); g.lineTo(640, 260 + i * 50); g.stroke(); }
  g.fillStyle = '#ff7050'; g.font = 'bold 26px monospace';
  for (const [t, x] of [['ELEV', 60], ['AZIM', 200], ['EXT', 700], ['FUEL', 850]]) g.fillText(t, x, 300);
  g.fillStyle = '#ffd090'; for (let i = 0; i < 26; i++) g.fillRect(40 + i * 37, 480, 14, 10);
  return new THREE.CanvasTexture(c);
}

export function create(ctx) {
  if (ctx.view !== 'pod') return {};
  const V = { x: 0, y: -1.2, z: 0, yaw: Math.PI, pitch: -0.6 };
  const root = new THREE.Group();
  root.position.set(V.x, V.y, V.z);
  root.rotation.order = 'YXZ'; root.rotation.set(V.pitch, V.yaw, 0);
  ctx.plane.add(root);

  const wallMap = noiseTex(1024, 70, 40, 7), wallBump = noiseTex(1024, 128, 90, 11);
  const wall = new THREE.MeshStandardMaterial({ color: 0x5a6260, map: wallMap, roughnessMap: wallBump, roughness: 0.85, metalness: 0.15,
    bumpMap: wallBump, bumpScale: 0.6 });
  const pad = new THREE.MeshStandardMaterial({ color: 0x2a2624, map: wallMap, roughness: 0.95, bumpMap: wallBump, bumpScale: 1.2 });
  const ptex = panelTex();
  const panel = new THREE.MeshStandardMaterial({ color: 0x404448, map: ptex, emissiveMap: ptex, emissive: new THREE.Color(1.6, 1.2, 1.0), roughness: 0.6 });

  const box = (w, h, d, mat, x, y, z, seg = 10) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d, seg, seg, 2), mat);
    m.position.set(x, y, z); root.add(m); return m;
  };
  // Window frame (around the opening) and the recess the glass sits in.
  const W = 1.6, H = 0.9, T = 0.06;
  box(W * 2, H - OPEN.top, T, wall, 0, OPEN.top + (H - OPEN.top) / 2, -D);
  box(W * 2, H + OPEN.bot, T, wall, 0, OPEN.bot - (H + OPEN.bot) / 2, -D);
  box(W - OPEN.x, OPEN.top - OPEN.bot, T, wall, -(OPEN.x + (W - OPEN.x) / 2), (OPEN.top + OPEN.bot) / 2, -D);
  box(W - OPEN.x, OPEN.top - OPEN.bot, T, wall, OPEN.x + (W - OPEN.x) / 2, (OPEN.top + OPEN.bot) / 2, -D);
  const R = MOCK ? 0.04 : 0.16;   // recess depth: four bevelled sides
  box(OPEN.x * 2, 0.03, R, wall, 0, OPEN.top, -D - R / 2);
  box(OPEN.x * 2, 0.03, R, wall, 0, OPEN.bot, -D - R / 2);
  box(0.03, OPEN.top - OPEN.bot, R, wall, -OPEN.x, (OPEN.top + OPEN.bot) / 2, -D - R / 2);
  box(0.03, OPEN.top - OPEN.bot, R, wall, OPEN.x, (OPEN.top + OPEN.bot) / 2, -D - R / 2);

  // Glass: faint smudges catching the red light. Transparent, so it costs a full-window blend (on purpose).
  const smudge = noiseTex(512, 40, 80, 23);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(OPEN.x * 2, OPEN.top - OPEN.bot),
    new THREE.MeshStandardMaterial({ color: 0x8fa0b8, alphaMap: smudge, transparent: true, opacity: 0.16, roughness: 0.2, metalness: 0.4, depthWrite: false }));
  glass.position.set(0, (OPEN.top + OPEN.bot) / 2, -D - R * 0.8); root.add(glass);

  // Instrument panel under the window, tilted up towards the eye; overhead switch panel; side walls.
  const ip = MOCK ? box(0.8, 0.16, 0.03, panel, 0, OPEN.bot - 0.06, -D + 0.06, 6) : box(1.5, 0.32, 0.05, panel, 0, OPEN.bot - 0.2, -D + 0.12, 6);
  ip.rotation.x = MOCK ? -0.9 : -0.75;
  const oh = box(1.4, 0.05, 0.5, wall, 0, 0.42, -0.45); oh.rotation.x = 0.25;
  for (let i = 0; i < 14; i++) box(0.02, 0.03, 0.05, panel, -0.5 + i * 0.075, 0.39, -0.62, 2);
  const lw = box(0.05, 1.2, 1.2, wall, -0.75, -0.1, -0.2); lw.rotation.y = 0.35;
  const rw = box(0.05, 1.2, 1.2, wall, 0.75, -0.1, -0.2); rw.rotation.y = -0.35;
  // Side consoles with the controls: stick (right hand), telescope lever (left hand).
  const lc = box(0.42, 0.12, 0.5, panel, -0.62, -0.5, -0.35, 6); lc.rotation.z = 0.35;
  const rc = box(0.42, 0.12, 0.5, panel, 0.62, -0.5, -0.35, 6); rc.rotation.z = -0.35;
  const stick = new THREE.Group();
  stick.add(new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.22, 16, 8), wall));
  const grip = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.09, 8, 16), pad); grip.position.y = 0.14; stick.add(grip);
  stick.position.set(0.52, -0.42, -0.42); if (MOCK) stick.position.set(0.3, OPEN.bot - 0.08, -D + 0.16); root.add(stick);
  const lever = stick.clone(); lever.position.set(-stick.position.x, stick.position.y, stick.position.z); root.add(lever);
  // Chin rest: the padded cup the operator rests on, bottom centre.
  const chin = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.045, 24, 48, Math.PI), pad);
  chin.rotation.set(Math.PI / 2 + 0.3, 0, 0); chin.position.set(0, -0.42, -0.3); if (MOCK) chin.position.set(0, OPEN.bot - 0.1, -D + 0.18); root.add(chin);

  // The red flood: dim, from overhead behind the eye. Third and last live light; no shadow.
  const flood = new THREE.PointLight(0xff3a28, 4, 2.5, 1.5);
  flood.position.set(0, 0.35, 0.15); root.add(flood);

  root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
  ctx.benchTargets.pod = { object: root, label: 'Pod inside hidden' };
  ctx.pod = { stick, lever };   // touch/boom can move these later

  return {
    update() {
      const B = ctx.boom, inp = ctx.boomInput;
      if (inp) { stick.rotation.set(-(inp.y || 0) * 0.3, 0, -(inp.x || 0) * 0.3); }
      if (B) lever.rotation.x = -0.4 + (B.ext / (B.EXT_MAX || 5.5)) * 0.8;
    },
  };
}
