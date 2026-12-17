// Boom pod interior stand-in (Claude, Stage 1 stress test, 15 Dec). What the operator sees around the edges while
// lying prone looking aft through the pod window: the window frame and its recess, the glass (smudged, faint
// reflections), the instrument panel under the window with glowing gauges and the boom position indicator, the
// flight-control stick (right hand) and telescope lever (left hand), the chin rest, overhead switch panel and the
// side walls, in a dim red flood. Built in the camera's own frame (the pod seat is fixed), drawn only in the pod view.
// Cost target (final): about 40k triangles, 2 materials with 1K maps + 1 glowing panel texture, 1 live light
// (the red flood: the scene's third and last). Shares nothing; registers ctx.benchTargets.pod.
import * as THREE from 'three';
import { bake, Box, viewGate, worldMap } from './util.js';
import { noiseTex, quiltTex, consoleTex, panelTex, counter, lampWords, PANEL, DIALS, LAMPS, LAMP } from './pod-tex.js';

// Window framing: option B, chosen by the owner 15 Dec from the mock-up (face close to the glass, whole receiver
// in view, panel strip below). Camera 56° vertical in the pod (main.js). The real pod comes in NEON-002.
const W0 = { D: 0.42, x: 0.46, top: 0.28, bot: -0.15 };
const D = W0.D;                         // window plane distance from the eye, metres
const OPEN = { x: W0.x, top: W0.top, bot: W0.bot };   // window opening, in the eye's frame

// A wall with a rounded-rectangle hole (the window opening), extruded and bevelled. half = outer half-width;
// h = outer half-height, or explicit outer top/bottom.
function frame(half, h, r, depth, bevel, top = h, bot = -h) {
  const o = new THREE.Shape();
  o.moveTo(-half, bot); o.lineTo(half, bot); o.lineTo(half, top); o.lineTo(-half, top); o.lineTo(-half, bot);
  const x0 = -OPEN.x, x1 = OPEN.x, y0 = OPEN.bot, y1 = OPEN.top, hole = new THREE.Path();
  // Stage A (frame 2): an octagonal opening, the corners cut straight
  hole.moveTo(x0 + r, y0); hole.lineTo(x1 - r, y0); hole.lineTo(x1, y0 + r); hole.lineTo(x1, y1 - r);
  hole.lineTo(x1 - r, y1); hole.lineTo(x0 + r, y1); hole.lineTo(x0, y1 - r);
  hole.lineTo(x0, y0 + r); hole.lineTo(x0 + r, y0);
  o.holes.push(hole);
  return new THREE.ExtrudeGeometry(o, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 6 });
}

// A gloved fist round a vertical grip (grip axis = local Y), sleeve running back towards the eye.
function hand(right) {
  const s = right ? 1 : -1, parts = [];
  parts.push([new THREE.SphereGeometry(0.042, 16, 12).scale(1, 1.15, 1.1), s * 0.012, 0.13, 0.01]);   // palm/back of hand
  for (let i = 0; i < 4; i++) parts.push([new THREE.CapsuleGeometry(0.0105, 0.038, 4, 10), -s * 0.006, 0.165 - i * 0.022, -0.035, 0, 0, Math.PI / 2]);
  parts.push([new THREE.CapsuleGeometry(0.012, 0.04, 4, 10), -s * 0.018, 0.19, -0.005, 0.5, 0, s * 0.9]);   // thumb over the top
  parts.push([new THREE.CylinderGeometry(0.035, 0.038, 0.06, 14), s * 0.02, 0.09, 0.03, 0.9, 0, 0]);   // wrist/cuff
  const glove = bake(parts);
  const sleeve = bake([[new THREE.CylinderGeometry(0.046, 0.055, 0.5, 14, 1, true), s * 0.03, 0.02, 0.27, 1.25, 0, 0]]);
  return { glove, sleeve };
}

export function create(ctx) {
  const V = { x: 0, y: -1.2, z: 0, yaw: Math.PI, pitch: -0.6 };
  const root = new THREE.Group();
  root.position.set(V.x, V.y, V.z);
  root.rotation.order = 'YXZ'; root.rotation.set(V.pitch, V.yaw, 0);
  ctx.plane.add(root);

  const wallMap = noiseTex(1024, 70, 40, 7), wallBump = noiseTex(1024, 128, 90, 11);
  const wall = worldMap(new THREE.MeshStandardMaterial({ color: 0x4a4e50, map: quiltTex(), roughness: 0.95, bumpMap: wallBump, bumpScale: 0.6 }), 4);   // play-test: plain slabs -> padded quilt
  const pad = new THREE.MeshStandardMaterial({ color: 0x2a2624, map: wallMap, roughness: 0.95, bumpMap: wallBump, bumpScale: 1.2 });
  const black = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.55, metalness: 0.3 });
  const glove = new THREE.MeshStandardMaterial({ color: 0x4a4636, map: wallMap, roughness: 0.95, bumpMap: wallBump, bumpScale: 1.5 });
  const suit = new THREE.MeshStandardMaterial({ color: 0x3f4536, map: wallMap, roughness: 1, bumpMap: wallBump, bumpScale: 2 });
  const add = (geo, mat, parent = root) => { const m = new THREE.Mesh(geo, mat); parent.add(m); return m; };

  // Shell: window frame and recess, overhead, side walls and consoles, in one draw.
  const W = 1.6, H = 0.9, T = 0.06, R = 0.04, my = (OPEN.top + OPEN.bot) / 2, oh = OPEN.top - OPEN.bot;
  add(bake([
    [Box(1.4, 0.05, 0.5), 0, 0.42, -0.45, 0.25],
    [Box(0.05, 1.2, 1.2), -0.75, -0.1, -0.2, 0, 0.35], [Box(0.05, 1.2, 1.2), 0.75, -0.1, -0.2, 0, -0.35],
  ]), wall);
  add(frame(W, H, 0.13, T, 0.018).translate(0, 0, -D - T), new THREE.MeshStandardMaterial({ color: 0x3a3c3e, map: quiltTex(), roughness: 1 }));   // Stage A: dark charcoal padded surround, octagonal opening
  add(bake([[frame(OPEN.x + 0.05, 0.2, 0.13, 0.03, 0.01, OPEN.top + 0.045, OPEN.bot - 0.045), 0, 0, -D + 0.006]]), new THREE.MeshStandardMaterial({ color: 0x45494c, roughness: 0.6, metalness: 0.6, emissive: 0x080b10 }));   // raised metal bezel, cool edge
  // Small indicator lamps round the window (amber, green, red): glow in post. One draw.
  const ind = [[-0.42, -0.19, 0], [-0.37, -0.19, 1], [0.38, -0.19, 0], [0.475, 0.04, 1], [-0.475, 0.1, 2], [0.475, 0.12, 0], [-0.475, -0.02, 0]];
  const indCol = [new THREE.Color(2.2, 1.1, 0.15), new THREE.Color(0.15, 1.8, 0.4), new THREE.Color(2.0, 0.15, 0.08)];
  const indM = new THREE.InstancedMesh(new THREE.CircleGeometry(0.009, 10), new THREE.MeshBasicMaterial(), ind.length);
  ind.forEach(([x, y, c], i) => { indM.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, y, -D + 0.04)); indM.setColorAt(i, indCol[c]); });
  root.add(indM);
  // Overhead switch row and the sill under the panel: small dark parts, one draw.
  const sw = []; for (let i = 0; i < 14; i++) sw.push([Box(0.02, 0.03, 0.05, 1), -0.5 + i * 0.075, 0.39, -0.62]);
  add(bake(sw), black);

  // Glass: faint smudges catching the red light. Transparent, so it costs a full-window blend (on purpose).
  const smudge = noiseTex(512, 40, 80, 23);
  const glass = add(new THREE.PlaneGeometry(OPEN.x * 2, oh),
    new THREE.MeshStandardMaterial({ color: 0x8fa0b8, alphaMap: smudge, transparent: true, opacity: 0.16, roughness: 0.6, metalness: 0.1, depthWrite: false }));   // Stage B fix: was 0.2/0.4, a red highlight blob over the boom
  glass.position.set(0, my, -D - R * 0.8);

  // The boom operator's panel under the window, tilted up towards the eye: printed face (dials, labels), live
  // needles, status lamps and the offload counter on top of it (panel's own frame: x right, y up, z out).
  const ptex = panelTex();
  const panel = new THREE.Group();
  panel.position.set(0, -0.158, -0.345); panel.rotation.x = -0.42; root.add(panel);   // faces the eye
  add(new THREE.PlaneGeometry(PANEL.w, PANEL.h), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, map: ptex, roughness: 0.7,
    emissiveMap: ptex, emissive: new THREE.Color(0.9, 0.55, 0.45) }), panel);
  add(bake([[Box(PANEL.w + 0.04, PANEL.h + 0.03, 0.02, 1), 0, 0, -0.011]]), black, panel);
  const needles = {};
  const needleMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.3, 0.8) });
  for (const [k, [x, y, r]] of Object.entries(DIALS)) {
    const n = add(new THREE.BoxGeometry(0.003, r * 0.85, 0.002).translate(0, r * 0.42, 0), needleMat, panel);
    n.position.set(x, y, 0.003); needles[k] = n;
  }
  // Annunciator lenses: one instanced draw; each instance shows its own word cell of lampWords() (gl_InstanceID).
  const lensMat = new THREE.MeshBasicMaterial({ map: lampWords() });
  lensMat.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>',
    `#include <uv_vertex>\n  vMapUv.x = (vMapUv.x + float(gl_InstanceID)) / ${LAMPS.length}.0;`); };
  const lamps = new THREE.InstancedMesh(new THREE.PlaneGeometry(LAMP.w, LAMP.h), lensMat, LAMPS.length);
  const mm = new THREE.Matrix4(), off = new THREE.Color(0.17, 0.09, 0.07);   // unlit lens: the word just readable in the red flood
  LAMPS.forEach(([x, y], i) => { lamps.setMatrixAt(i, mm.makeTranslation(x, y, 0.002)); lamps.setColorAt(i, off); });
  panel.add(lamps);
  const LAMP_ON = { amber: new THREE.Color(2.4, 1.2, 0.15), green: new THREE.Color(0.25, 2.2, 0.55), red: new THREE.Color(2.8, 0.25, 0.12) };
  const count = counter();
  const half = (w, x, top) => { const q = new THREE.PlaneGeometry(w, 0.0186); const uv = q.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.5 + (top ? 0.5 : 0)); return [q, x, -0.015, 0.002]; };
  add(bake([half(0.075, 0.02, true), half(0.05, 0.091, false)]),   // offload counter and the receiver's fuel, one draw
    new THREE.MeshBasicMaterial({ map: count.tex, color: new THREE.Color(1.6, 1.6, 1.6) }), panel);

  // Controls: flight control stick (right hand), telescope lever (left hand), each held by a gloved hand.
  const ctl = (right) => {
    const g = new THREE.Group(), s = right ? 1 : -1, h = hand(right);
    add(bake([[new THREE.CylinderGeometry(0.012, 0.018, 0.12, 10), 0, 0.06, 0], [new THREE.CylinderGeometry(0.022, 0.024, 0.1, 14), 0, 0.15, 0]]), black, g);
    add(h.glove, glove, g); add(h.sleeve, suit, g);
    g.position.set(s * 0.3, -0.3, -0.31); g.rotation.set(0.15, 0, -s * 0.1);
    root.add(g); return g;
  };
  const stick = ctl(true), lever = ctl(false);
  // Chin rest: the padded cup the operator rests on, bottom centre.
  const chin = add(new THREE.TorusGeometry(0.09, 0.045, 24, 48, Math.PI), pad);
  chin.rotation.set(Math.PI / 2 + 0.3, 0, 0); chin.position.set(0, -0.2, -0.1);   // just under the chin, below the frame

  // Seen in the story's pull-back into the pod (wide shot): the padded couch the operator lies on, and the side
  // consoles either side of it (still B). Out of frame once the eye is at the glass.
  const wide = new THREE.Group(); root.add(wide);   // only drawn while the camera is pulled back
  add(bake([[Box(0.5, 0.08, 1.2), 0, -0.44, 0.4], [Box(0.08, 0.12, 1.2), -0.25, -0.39, 0.4], [Box(0.08, 0.12, 1.2), 0.25, -0.39, 0.4]]), pad, wide);
  // Quilted compartment round it all (open towards the window): walls, ceiling, floor.
  const room = (w, h, x, y, z, rx, ry) => { const g = new THREE.PlaneGeometry(w, h); g.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? h : w); }); return [g, x, y, z, rx, ry, 0]; };
  add(bake([room(1.5, 1.3, -0.8, 0, 0.3, 0, Math.PI / 2), room(1.5, 1.3, 0.8, 0, 0.3, 0, -Math.PI / 2),
    room(1.6, 1.5, 0, 0.62, 0.3, Math.PI / 2, 0), room(1.6, 1.5, 0, -0.62, 0.3, -Math.PI / 2, 0)]),
    new THREE.MeshStandardMaterial({ color: 0x8a8076, map: quiltTex(), roughness: 1 }), wide);
  const ctex = consoleTex(31), cons = [], backs = [];
  for (const side of [-1, 1]) {
    cons.push([new THREE.PlaneGeometry(0.36, 0.5), side * 0.66, -0.02, -0.3, 0, -side * 0.75, 0]);
    backs.push([Box(0.4, 0.54, 0.06, 1), side * 0.685, -0.02, -0.325, 0, -side * 0.75, 0]);
  }
  add(bake(cons), new THREE.MeshStandardMaterial({ map: ctex, roughness: 0.7, emissiveMap: ctex, emissive: new THREE.Color(0.18, 0.15, 0.15) }), wide);
  add(bake(backs), black, wide);

  // The red flood: dim, from overhead behind the eye. Third and last live light; no shadow.
  const flood = new THREE.PointLight(0xff6a50, 0.9, 2.5, 1.5);   // Stage A: dimmer, so the surround reads charcoal
  flood.position.set(0, 0.35, 0.15); root.add(flood);

  root.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
  ctx.benchTargets.pod = { object: root, label: 'Pod inside hidden' };
  ctx.pod = { stick, lever };

  const DEG = Math.PI / 180, sweep = (v) => -Math.PI * 0.75 + Math.PI * 1.5 * Math.max(0, Math.min(1, v));
  let blink = 0, wasIn = false, latchFl = 0;
  const flare = new THREE.Color();
  const eye = new THREE.Vector3();
  const gate = viewGate(ctx, 'pod', root);
  return {
    update(dt, t) {
      if (!gate()) return;
      ctx.camera.getWorldPosition(eye); root.worldToLocal(eye);
      stick.visible = lever.visible = !(wide.visible = eye.lengthSq() > 0.02);   // hands are the camera's own: hidden in the wide shot
      const B = ctx.boom, inp = ctx.boomInput;
      if (inp) stick.rotation.set(0.15 - (inp.y || 0) * 0.25, 0, -0.1 - (inp.x || 0) * 0.25);
      if (!B) return;
      lever.rotation.x = 0.15 - 0.35 + (B.ext / (B.EXT_MAX || 5.5)) * 0.7;
      needles.elev.rotation.z = -sweep(B.elev / (50 * DEG));
      needles.azim.rotation.z = -sweep(0.5 + B.azim / (60 * DEG));
      needles.tele.rotation.z = -sweep(B.ext / (B.EXT_MAX || 5.5));
      needles.press.rotation.z = -sweep(B.state === 'contact' ? 0.62 + Math.sin(t * 3) * 0.02 : 0.05);
      blink = B.state === 'contact' ? 0 : blink + dt;
      const disc = B.disconnects > 0 && B.state !== 'contact' && blink < 2 && (t * 3) % 1 < 0.6;
      // Messages (boom.js say()) light their own lamp for as long as they last: LIMIT amber, BREAKAWAY red, flashing.
      const msg = B.msgT > 0 ? B.msg : '', fl = (t * 4) % 1 < 0.6;
      lamps.setColorAt(0, msg === 'LIMIT' && fl ? LAMP_ON.amber : off);
      lamps.setColorAt(1, B.state === 'ready' ? LAMP_ON.amber : off);
      if (B.state === 'contact' && !wasIn) latchFl = 0.45;   // the latch: CONTACT flares, then settles
      wasIn = B.state === 'contact'; latchFl = Math.max(0, latchFl - dt);
      lamps.setColorAt(2, latchFl > 0 ? flare.copy(LAMP_ON.green).multiplyScalar(1 + 4 * latchFl) : B.state === 'contact' ? LAMP_ON.green : off);
      lamps.setColorAt(3, disc ? LAMP_ON.red : off);
      lamps.setColorAt(4, msg === 'BREAKAWAY' && fl ? LAMP_ON.red : off);
      lamps.instanceColor.needsUpdate = true;
      const rf = ctx.story?.rxFuel ?? null;
      count.draw(B.fuel, rf, (t * 2.5) % 1 < 0.5);
    },
  };
}
