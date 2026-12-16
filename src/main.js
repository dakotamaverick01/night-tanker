// Night Tanker — entry point. Wires the core pieces (from RAF Lancaster) and the scene modules, runs the frame loop.
// Module contract: AGENTS.md. Each scene part is one file in src/scene/ with create(ctx) -> { update(dt, t) }.
import { createRenderer } from './core/renderer.js';
import { createPerf } from './core/perf.js';
import { createPost } from './core/post.js';
import { createBench } from './core/bench.js';
import { createAutoRes } from './core/autores.js';
import { createReport } from './core/report.js';
import * as nightSky from './scene/night-sky.js';
import * as shake from './scene/shake.js';
import * as terrain from './scene/terrain.js';
import * as cloud from './scene/cloud.js';
import * as tanker from './scene/tanker.js';
import * as receiver from './scene/receiver.js';
import * as leak from './scene/leak.js';
import * as vapour from './scene/vapour.js';
import * as jetSkin from './scene/jet-skin.js';
import * as turbulence from './scene/turbulence.js';
import * as pod from './scene/pod.js';
import * as boom from './scene/boom.js';
import * as dawn from './scene/dawn.js';
import * as backdrop from './scene/backdrop.js';
import * as storm from './scene/storm.js';
import * as cockpit from './scene/cockpit.js';
import * as hold from './scene/hold.js';
import * as tuskPilot from './scene/tusk-pilot.js';
import * as touch from './scene/touch.js';
import * as sound from './audio/sound.js';
import * as director from './story/director.js';

const LOOK_SPEED = 0.005;
const PITCH_LIMIT = 1.3;
const GLANCE = [0.3, 0.15];   // story cut scenes: how far a drag can look (rad, yaw / pitch)

// Seats: where the camera sits, in the tanker's frame (metres; nose towards -Z, so aft is +Z).
// The boom pod: the operator lies face-down at the tail, looking aft and down through the window.
// `ride: 'receiver'` = the seat is in the receiver jet's frame and moves with it (turbulence included).
export const VIEWS = {
  pod: { x: 0, y: -1.2, z: 0, yaw: Math.PI, pitch: -0.6, touch: true },
  receiver: { x: 0, y: 1.25, z: -4.2, yaw: 0, pitch: 0.55, ride: 'receiver' },
  chase: { x: 30, y: -6, z: 28, yaw: 0.95, pitch: 0.02 },
  cockpit: { x: 0, y: -1.45, z: -30.0, yaw: 0, pitch: 0.03, fov: 60, bars: true, matte: { img: 'cockpit', az: 0, hfov: 100, el0: -5, el1: 2.5, k: 0.9, tint: [0.8, 0.9, 1.1] }, moon: [0.1, 0.2, -1], moonSize: 1.5 },   // Stage A: behind the pilots (frame 5)     // beat 1: jump seat behind the pilots
  hold: { x: 0.35, y: -1.85, z: -13.4, yaw: Math.PI + 0.03, pitch: -0.04, fov: 48, bars: true },       // beat 2: walking aft through the cargo hold
  outside: { x: -55, y: 6, z: 45, yaw: -0.88, pitch: -0.08, bars: true },   // review only since Stage B (the ending pulls back from the `sunrise` seat)
  // Stage B: seats riding with the A-10 (`own`: this seat's own spot in the jet's frame, not its pilot's eye).
  // `limp`: the cold open, Tusk alone in the storm (tanker hidden). `wave`: his canopy at dawn, the hand-raise.
  limp: { x: -11, y: 3.2, z: 10, yaw: -0.86, pitch: -0.2, fov: 40, ride: 'receiver', own: true, noTanker: true, bars: true, bolt: [-0.4, -0.15, -1], flashK: 0.6 },
  falloff: { x: -25, y: -6, z: -4, yaw: -2.356, pitch: -0.09, fov: 36, bars: true },   // beat 4: the F-15E dropping off the boom, from abeam our left wing
  wave: { x: -4.6, y: 0.75, z: -3.9, yaw: -1.45, pitch: 0.06, fov: 28, ride: 'receiver', own: true, bars: true },
  // Stage A, target frame 4: from ahead and to port, looking aft past both jets into the sunrise.
  sunrise: { x: 50, y: 3, z: 18, yaw: Math.PI / 2 - 0.22, pitch: -0.165, fov: 40, sun: [-1, 0.075, -0.36], key: [0.7, 0.6, 0.3], keyI: 0.95, skyI: 0.5, cloud: 0, bars: true,
    matte: { img: 'sunrise', az: -77.4, hfov: 112, el0: -31, el1: 6, k: 0.9, tint: [1, 1, 1], drift: 0.4, drift0: -5 } },
  // Stage A, target frame 1: telephoto from abeam, the tanker crossing the moon (moved behind it for this shot only).
  // Stage A round 3, target frames 2 and 3: short outside cuts during the pod beats (owner's card: the pod looks down
  // and aft, the frames are side views). `side`: the F-15E plugged in, from ahead and to port, moon top left.
  // `reveal`: the A-10 in the storm, from just under the boom, the torn left wing out to the right.
  side: { x: -12, y: -6, z: 4, yaw: -2.063, pitch: -0.175, fov: 38, bars: true, moon: [0.5, 0.045, 0.866], moonSize: 3.2, moonHalo: 0.6, nightKey: 2.2, cloud: 0.15 },
  reveal: { x: -1.3, y: -6.4, z: 4.6, yaw: -2.96, pitch: -0.215, fov: 44, bars: true, nightKey: 1.3, flashK: 0.45, bolt: [0.62, -0.12, 1] },
  moon: { x: 330, y: -34, z: 2, yaw: Math.PI / 2, pitch: 0.082, fov: 9, moon: [-1, 0.091, -0.03], moonSize: 2.5, moonHalo: 0.25, matte: { img: 'moon', az: -90, hfov: 26, el0: -0.8, el1: 5.0, k: 0.55, tint: [0.75, 0.88, 1.1], drift: 0.75, drift0: -3 }, sky: { img: 'sky-moon', az: -90, hfov: 26, el0: -2.5, el1: 9.5, k: 0.42 }, bars: true, solo: true, cloud: 0 },
};

const q = new URLSearchParams(location.search);
const ctx = createRenderer(document.getElementById('app'));
// The story plays by default (the plain link is the game); ?story&beat=3 jumps. Review and test links that pick a
// seat or a test (?view=, ?cam=, ?bench, ?jet=, ?storm=, ?tod=, ?contact=, ?free) get the free scene instead.
const story = q.has('story') || !['view', 'cam', 'bench', 'jet', 'storm', 'tod', 'contact', 'free'].some((k) => q.has(k));
const viewName = VIEWS[q.get('view')] ? q.get('view') : 'pod';
ctx.view = viewName;   // story: every module is built as if in the pod, then the director cuts with ctx.setView
ctx.benchTargets = {};

// ?cam=x,y,z,yaw,pitch: review-only free camera for Claude's posed screenshots.
const camQ = (q.get('cam') || '').split(',').map(Number);
let seat = camQ.length === 5 && camQ.every(Number.isFinite)
  ? { x: camQ[0], y: camQ[1], z: camQ[2], yaw: camQ[3], pitch: camQ[4] } : VIEWS[viewName];

// Drag to look (one finger anywhere), as in the Lancaster. In the pod, touch.js covers the screen instead.
let yaw = seat.yaw, pitch = seat.pitch, lookId = null, lookX = 0, lookY = 0;
const dom = ctx.renderer.domElement;
dom.addEventListener('pointerdown', (e) => {
  if (lookId !== null) return;
  lookId = e.pointerId; lookX = e.clientX; lookY = e.clientY;
  dom.setPointerCapture(e.pointerId);
});
dom.addEventListener('pointermove', (e) => {
  if (e.pointerId !== lookId) return;
  yaw -= (e.clientX - lookX) * LOOK_SPEED;
  pitch = Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch - (e.clientY - lookY) * LOOK_SPEED));
  if (story && seat.bars) {   // owner's run: in the story's cut-scene seats a drag is a glance, never a turn past the set
    yaw = Math.max(seat.yaw - GLANCE[0], Math.min(seat.yaw + GLANCE[0], yaw));
    pitch = Math.max(seat.pitch - GLANCE[1], Math.min(seat.pitch + GLANCE[1], pitch));
  }
  lookX = e.clientX; lookY = e.clientY;
});
const releaseLook = (e) => { if (e.pointerId === lookId) lookId = null; };
dom.addEventListener('pointerup', releaseLook);
dom.addEventListener('pointercancel', releaseLook);

// Vertical field of view: 56° in the pod (window option B, owner 15 Dec), 50° elsewhere (about 90° across sideways).
const fovOf = (v) => Number(q.get('fov')) || VIEWS[v]?.fov || (v === 'pod' ? 56 : v === 'receiver' ? 60 : 50);
ctx.camera.fov = fovOf(viewName);
ctx.camera.updateProjectionMatrix();

// Cut to another seat at run time (the story director). Pod, cockpit and hold show themselves from ctx.view;
// the boom touch layer is on only in the pod.
ctx.setView = (name) => {
  if (!VIEWS[name]) return;
  seat = VIEWS[name]; ctx.view = name;
  ({ yaw, pitch } = seat.ride && !seat.own && ctx.receiver?.seat ? ctx.receiver.seat : seat);
  ctx.camera.fov = fovOf(name); ctx.camera.updateProjectionMatrix();
  ctx.touchOn = !!seat.touch;
  applySeatLook(seat);
  ctx.onView?.(name);
};

if (q.has('shot')) document.body.classList.add('shot');   // review stills: no readout or report button
// Test mode (readout, Copy results, touch hints, nozzle slider): phone tests and debugging only; the game is clean.
ctx.testMode = ['bench', 'test', 'debug'].some((k) => q.has(k)) || q.get('perf') === '1';
document.documentElement.classList.toggle('test', ctx.testMode);

const SCENE_MODULES = [
  ['night-sky', nightSky],
  ['terrain', terrain],
  ['backdrop', backdrop],     // Stage A: matte-painted mountain strips for the cinematic seats (seat.matte)
  ['cloud', cloud],
  ['tanker', tanker],
  ['receiver', receiver],     // replaces starter.js (kept in the repo as the simple stand-in)
  ['leak', leak],              // after receiver: reads ctx.receiver.leakPoint
  ['vapour', vapour],          // Stage A round 3: wingtip vapour at dawn (reads ctx.receiver.tips)
  ['jet-skin', jetSkin],       // after the jets: paints markings, wear and the A-10's damage into their materials
  ['turbulence', turbulence],
  ['dawn', dawn],              // after sky, terrain, cloud and receiver: blends their night look to dawn (ctx.tod)
  ['storm', storm],            // Stage A: after dawn (borrows its lights): rain, floodlight beam, lightning
  ['boom', boom],
  ...(seat.touch || story ? [['touch', touch]] : []),   // story: built for the pod beats whatever the start seat
  ['sound', sound],            // Stage C: sound bed (after touch: takes over ctx.boomSound)
  ['pod', pod],                // pod interior, pod view only (after touch: moves the stick with your thumb)
  ['cockpit', cockpit],        // cockpit view only
  ['hold', hold],              // hold view only
  ['tusk-pilot', tuskPilot],   // Stage B: Tusk in his canopy (wave and sunrise shots only)
  ['shake', shake],
  ...(story ? [['director', director]] : []),   // director last: it reads everyone's state
];
const modules = SCENE_MODULES.map(([, m]) => m.create(ctx));
// Stage A: per-shot moon position and letterbox bars (the cinematic shots).
const MOON0 = ctx.moonDir?.clone();
function applySeatLook(s) {
  if (ctx.moonDir && MOON0) s.moon ? ctx.moonDir.set(...s.moon).normalize() : ctx.moonDir.copy(MOON0);
  document.body.classList.toggle('bars', !!s.bars);
  ctx.moonScale = s.moonSize || 1; ctx.moonHalo = s.moonHalo ?? 1;
  ctx.matte = s.matte || null; ctx.skyStrip = s.sky || null;
  ctx.nightKey = s.nightKey || 1; ctx.flashK = s.flashK ?? 1; ctx.boltDir = s.bolt || null; ctx.lookGen = (ctx.lookGen || 0) + 1;
  ctx.sunDir = s.sun ? new ctx.THREE.Vector3(...s.sun) : null; ctx.keyI = s.keyI || null; ctx.skyI = s.skyI || null; ctx.keyDir = s.key ? new ctx.THREE.Vector3(...s.key).normalize() : null;   // dawn.js   // backdrop.js: painted ridges for the telephoto shots
  if (ctx.weather) { ctx.weather.base ??= ctx.weather.cloud; ctx.weather.cloud = s.cloud ?? ctx.weather.base; }
  for (const k of ['tanker', 'boom']) { const o = ctx.benchTargets[k]?.object; if (o) o.visible = !s.noTanker; }   // Stage B: the cold open
  if (ctx.jets) { if (s.solo) for (const k in ctx.jets) ctx.jets[k].visible = false; else if (ctx.receiver?.setJet && ctx.receiver.name) ctx.receiver.setJet(ctx.receiver.name); }
}
applySeatLook(seat);
const names = SCENE_MODULES.map(([n]) => n);
if (seat.ride && !seat.own && ctx.receiver?.seat?.yaw !== undefined && camQ.length !== 5) ({ yaw, pitch } = ctx.receiver.seat);   // per-jet look

const post = createPost(ctx);
ctx.renderFrame = () => post.render();
window.addEventListener('resize', () => post.setSize(window.innerWidth, window.innerHeight));
const perf = createPerf(ctx);
const perfEl = document.getElementById('perf');
const bench = createBench(ctx, post);
const autoRes = createAutoRes(ctx, post);   // locks a steady 30 (the project's target)
const report = createReport(ctx);           // one-tap "Copy results" for phone tests
if (q.has('debug')) window.__tanker = ctx;

// "Tap to begin" waits for the jets (jet-load.js) so nothing pops in, and no speed test starts without them.
const go = document.getElementById('go');
go.disabled = true; go.textContent = 'LOADING…';
Promise.all(ctx.loading || []).then(() => { ctx.loaded = true; go.disabled = false; go.textContent = 'TAP TO BEGIN'; },
  (e) => { go.textContent = 'Could not load: tap to reload'; go.disabled = false; go.onclick = () => location.reload(); console.error(e); });
go.addEventListener('click', () => {
  if (go.onclick) return;
  document.getElementById('start').remove();
  ctx.started = true;
  try { ctx.renderer.compile(ctx.scene, ctx.camera); } catch { /* best effort: build shaders now, not mid-look */ }
});

let last = performance.now(), odd = false, shadowN = 0;
const ridePos = new ctx.THREE.Vector3();
ctx.shadowEvery = 2;
const byModule = {};

function frame(now) {
  requestAnimationFrame(frame);
  if (!bench && ctx.frameCap === 30 && (odd = !odd)) return;
  const f0 = performance.now();
  const dt = Math.min((now - last) / 1000, 0.1);
  last = now;
  const t = now / 1000;
  const c0 = performance.now();

  if (seat.ride && ctx.receiver) {
    const g = ctx.receiver.group;
    g.updateMatrixWorld();
    const c = seat.own && ctx.cam;   // Stage B: the director can move an `own` seat (slow push-ins)
    const rs = c || (seat.own ? seat : ctx.receiver.seat || seat);   // each jet knows where its pilot's eye is
    ridePos.set(rs.x, rs.y, rs.z);
    ctx.plane.worldToLocal(g.localToWorld(ridePos));
    ctx.camera.position.copy(ridePos);
    const p = c ? c.pitch + pitch - seat.pitch : pitch, y = c ? c.yaw + yaw - seat.yaw : yaw;
    ctx.camera.rotation.set(p + g.rotation.x, y + g.rotation.y, g.rotation.z);
  } else if (ctx.cam) {   // the director is moving the camera (cockpit push, walk aft, outside shot)
    const c = ctx.cam;
    if (lookId === null) { yaw += (seat.yaw - yaw) * Math.min(1, dt * 1.5); pitch += (seat.pitch - pitch) * Math.min(1, dt * 1.5); }
    ctx.camera.position.set(c.x, c.y, c.z);
    ctx.camera.rotation.set(c.pitch + pitch - seat.pitch, c.yaw + yaw - seat.yaw, c.roll || 0);
  } else {
    ctx.camera.position.set(seat.x, seat.y, seat.z);
    ctx.camera.rotation.set(pitch, yaw, 0);
  }

  for (let i = 0; i < modules.length; i++) {
    if (!bench) { modules[i].update?.(dt, t); continue; }
    const m0 = performance.now();
    modules[i].update?.(dt, t);
    byModule[names[i]] = performance.now() - m0;
  }
  const cpuMs = performance.now() - c0;

  const every = ctx.frameCap === 30 ? 1 : ctx.shadowEvery;
  if (++shadowN >= every) { shadowN = 0; ctx.renderer.shadowMap.needsUpdate = true; }

  if (bench) {
    const mode = bench.update(cpuMs, byModule);
    bench.timeDraw(mode === 'plain' ? () => ctx.renderer.render(ctx.scene, ctx.camera) : () => post.render());
  } else {
    post.render();
  }

  perf.update(dt);
  if (perfEl && perfEl.textContent && !perfEl.textContent.includes(' · view ')) perfEl.textContent += ` · view ${ctx.view}`;
  autoRes.update();
  ctx.frameMs = performance.now() - f0;   // the story's per-beat timing
  report.update(dt, performance.now() - f0);
}
requestAnimationFrame(frame);
