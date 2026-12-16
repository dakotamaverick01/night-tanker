// The boom (Claude, Stage 1 touch prototype). A telescoping tube hinged under the tail, flown by the operator:
// elevation (down from level) and azimuth (sideways) steer it, the telescope slides the nozzle in and out.
// Input comes from touch.js (ctx.boomInput). Contact: nozzle within CATCH of the receptacle while extending
// -> latched; then the boom follows the receiver by itself (as the real one does) until the operator pulls the
// nozzle back, or the receiver drifts outside the limits (automatic disconnect).
// Numbers are approximate KC-135 figures, to be checked against the Stage 2 dossier.
// Shares ctx.boom = { state, elev, azim, ext, fuel, ... } (read-only for others), plus the story's handles:
// state 'stowed' (raised, no input) and lower(); assist 0..1 (the can't-fail pull toward the door); fuelRate (lb/s);
// locked (toggles locked: no disconnects, the stick leans the receiver, a lurch instead of a limit); breakaway();
// placeReceiver() after a jet change; replay (a recorded frame that drives the boom); on(kind) events.
// Cost: 6 draws, about 0.6k triangles, 0 lights.
import * as THREE from 'three';

const DEG = Math.PI / 180;
const PIVOT = new THREE.Vector3(0, -2.95, 1.2);    // hinge under the tail, just aft of and below the pod window (owner 15 Dec: was end-on)
const FIXED = 8.2;                                 // outer tube, metres
const EXT_MAX = 5.5;                               // telescope travel, metres (about 18 ft)
const LIMIT = { elevMin: 5 * DEG, elevMax: 50 * DEG, azim: 30 * DEG };         // where the boom can go
const ENV = { elevMin: 20 * DEG, elevMax: 40 * DEG, azim: 15 * DEG, extMin: 0.6, extMax: 5.2 };  // contact limits
const HOME = { elev: 30 * DEG, azim: 0, ext: 2.6 };  // receptacle sits here on average
const CATCH = 0.45;                                  // metres: close enough to latch (forgiving)
const RATE = 14 * DEG;                               // rad/s at full thumb (rate mode)
const RESPONSE = 4;                                  // 1/s: how fast the boom follows the thumb (inertia)
const STOW = { elev: 3 * DEG };                      // raised flat under the tail (story: beats 1-2, after the drag)

const dirOf = (elev, azim, v) => v.set(Math.sin(azim) * Math.cos(elev), -Math.sin(elev), Math.cos(azim) * Math.cos(elev));

export function create(ctx) {
  const q = new URLSearchParams(location.search);
  const mode = q.get('steer') === 'direct' ? 'direct' : 'rate';
  const boom = new THREE.Group();
  boom.position.copy(PIVOT);
  ctx.plane.add(boom);

  // Built along +Z (aft) from the hinge, then aimed with lookAt each frame.
  const outerM = new THREE.MeshStandardMaterial({ color: 0x5e646c, roughness: 0.45, metalness: 0.35, emissive: 0x0c0f14 });   // Stage A: weathered grey, less flat white
  const innerM = new THREE.MeshStandardMaterial({ color: 0x9aa2ae, roughness: 0.3, metalness: 0.55, emissive: 0x10141a });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, FIXED, 12).rotateX(Math.PI / 2), outerM);
  outer.position.z = FIXED / 2;
  const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, EXT_MAX + 0.6, 10).rotateX(Math.PI / 2), innerM);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.14, 0.5, 10).rotateX(Math.PI / 2), outerM);
  const tipLight = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.8, 2.2) }));
  // Ruddevators: two fins in a V, a third of the way down. They tilt with the steering, like the real ones.
  const finGeo = new THREE.BoxGeometry(2.3, 0.06, 0.9);
  finGeo.translate(1.15, 0, 0);
  const fins = [1, -1].map((s) => {
    const f = new THREE.Mesh(finGeo, outerM);
    f.position.set(0, 0, FIXED * 0.62);
    f.rotation.set(0, s > 0 ? 0 : Math.PI, s * -0.6);
    boom.add(f);
    return f;
  });
  boom.add(outer, inner, nozzle, tipLight);
  ctx.benchTargets.boom = { object: boom, label: 'Boom hidden' };

  // Place the receiver so its receptacle meets the boom at HOME on average.
  const v = new THREE.Vector3(), tip = new THREE.Vector3(), rec = new THREE.Vector3(), want = new THREE.Vector3();
  const OFF = new THREE.Vector3(0.9, -0.4, 1.4);   // start a little off
  function placeReceiver() {
    const r = ctx.receiver;
    if (!r?.receptacle) return;
    tip.copy(PIVOT).addScaledVector(dirOf(HOME.elev, HOME.azim, v), FIXED + HOME.ext);
    r.home0 = tip.clone().sub(r.receptacle.position);
    r.home.copy(r.home0).add(OFF);
  }
  placeReceiver();

  const startLatched = q.get('contact') === '1';   // stress test: begin plugged in
  if (startLatched && ctx.receiver?.home0) ctx.receiver.home.copy(ctx.receiver.home0);
  const B = ctx.boom = { state: 'ready', mode, elev: HOME.elev - 6 * DEG, azim: 4 * DEG, ext: 0.8, extWant: 0.8,
    fuel: 0, contacts: 0, disconnects: 0, msg: '', msgT: 0, ENV, EXT_MAX, LIMIT,
    assist: 0, fuelRate: 1800 / 60, locked: false, canContact: true, replay: null, on: null, placeReceiver,
    release() { if (B.state === 'contact') disconnect('DISCONNECT'); },
    lower() { if (B.state === 'stowed') B.state = 'lowering'; },
    stow() { if (B.state === 'contact') disconnect(''); B.state = 'stowed'; },
    breakaway() { if (B.state === 'contact') disconnect('BREAKAWAY'); else say('BREAKAWAY'); B.extWant = 0; tElev = 22 * DEG;
      if (ctx.boomInput) ctx.boomInput.ext = 0; settle = 4; } };
  if (q.has('story') && !startLatched) { B.state = 'stowed'; B.elev = STOW.elev; B.azim = 0; B.ext = B.extWant = 0; }
  let tElev = B.elev, tAzim = B.azim, vE = 0, vA = 0, latchExt = HOME.ext, settle = 0, lurchT = 0;
  if (startLatched) { B.state = 'contact'; B.ext = B.extWant = HOME.ext; }
  const say = (m) => { B.msg = m; B.msgT = 2.2; };

  function tipOf(elev, azim, ext, out) { return out.copy(PIVOT).addScaledVector(dirOf(elev, azim, v), FIXED + ext); }

  return {
    update(dt) {
      // Mac run: in the storm before the floodlight the boom vanished (the key light is the flood there). The boom's
      // own nozzle and marker lights and the pod's glow keep its shape readable; lightning lights it too.
      const dk = (ctx.storm || 0) * (1 - (ctx.story?.flood ?? 1)) + 0.4 * (ctx.tint?.terrain?.uniforms.uFlash.value || 0);
      outerM.emissive.setRGB(0.047 + 0.1 * dk, 0.059 + 0.12 * dk, 0.078 + 0.16 * dk); innerM.emissive.setRGB(0.063 + 0.12 * dk, 0.078 + 0.14 * dk, 0.1 + 0.18 * dk);
      const inp = ctx.boomInput || { x: 0, y: 0, ext: B.extWant, active: false };
      B.msgT = Math.max(0, B.msgT - dt);
      if (B.replay) { const f = B.replay; B.elev = f.elev; B.azim = f.azim; B.ext = f.ext; vE = f.vE; vA = f.vA; pose(f.contact); return; }
      if (B.state === 'stowed' || B.state === 'lowering') {   // story: boom up, then the one-tap lower
        const k = 1 - Math.exp(-dt * (B.state === 'lowering' ? 0.9 : 3));
        const to = B.state === 'lowering' ? { e: HOME.elev - 6 * DEG, a: 4 * DEG } : { e: STOW.elev, a: 0 };
        vE = (to.e - B.elev) * k / Math.max(dt, 1e-4); vA = 0;
        B.elev += (to.e - B.elev) * k; B.azim += (to.a - B.azim) * k; B.ext += (0 - B.ext) * k;
        if (B.state === 'lowering' && Math.abs(to.e - B.elev) < 0.4 * DEG) {
          B.state = 'ready'; tElev = B.elev; tAzim = B.azim; B.ext = B.extWant = 0.8; if (ctx.boomInput) ctx.boomInput.ext = 0.8;
        }
        pose(false); return;
      }
      if (ctx.receiver?.home0) {   // drift the receiver's average spot back home after a disconnect
        const r = ctx.receiver; r.home.lerp(r.home0, 1 - Math.exp(-dt * 0.25));
      }
      const r = ctx.receiver;
      if (r) { r.group.updateMatrixWorld(); r.receptacle.getWorldPosition(rec); ctx.plane.worldToLocal(rec); }

      if (B.state === 'contact') {
        // Latched: the boom follows the receptacle. Work out the angles and extension that reach it.
        v.copy(rec).sub(PIVOT);
        const len = v.length();
        B.elev = Math.asin(-v.y / len); B.azim = Math.atan2(v.x, v.z); B.ext = len - FIXED;
        tElev = B.elev; tAzim = B.azim; vE = vA = 0;
        B.fuel += dt * B.fuelRate;   // pounds (the story squeezes time: 10,000 lb in about 40 s)
        const out = B.elev < ENV.elevMin || B.elev > ENV.elevMax || Math.abs(B.azim) > ENV.azim ||
          B.ext < ENV.extMin || B.ext > ENV.extMax;
        if (B.locked) {
          // Toggles locked: the boom can't let go. The stick leans on the receiver (you hold him in the
          // envelope); past the limits he lurches back toward the middle with a groan, and it settles.
          const r2 = ctx.receiver;
          if (r2?.home0) { r2.home.x += inp.x * dt * 1.2; r2.home.y -= inp.y * dt * 0.9; }
          lurchT = Math.max(0, lurchT - dt);
          if (out && lurchT === 0) { lurchT = 2.5; r2?.home.lerp(r2.home0, 0.7); say('LIMIT'); B.on?.('lurch'); ctx.boomSound?.('disconnect'); }
        } else if (out) { disconnect('LIMIT · DISCONNECT'); }
        else if (inp.ext < latchExt - 0.9) disconnect('DISCONNECT');
        B.extWant = B.state === 'contact' ? B.ext : B.extWant;
      } else {
        // Flying the boom. Rate: thumb sets how fast it swings. Direct: thumb sets where it points.
        if (mode === 'direct') {
          tElev = HOME.elev + inp.y * 14 * DEG; tAzim = HOME.azim + inp.x * 18 * DEG;
        } else {
          tElev += inp.y * RATE * dt; tAzim += inp.x * RATE * dt;
        }
        if (B.assist > 0 && r && settle === 0) {   // can't fail: ease the nozzle onto the door, then slide it in
          want.copy(rec).sub(PIVOT);
          const len = want.length(), k = Math.min(1, B.assist * dt * 1.2);
          tElev += (Math.asin(-want.y / len) - tElev) * k; tAzim += (Math.atan2(want.x, want.z) - tAzim) * k;
          const aimed = Math.abs(Math.asin(-want.y / len) - B.elev) < 2 * DEG && Math.abs(Math.atan2(want.x, want.z) - B.azim) < 2 * DEG;
          if (aimed && ctx.boomInput) ctx.boomInput.ext += (len - FIXED + 0.3 - ctx.boomInput.ext) * k;
        }
        tElev = Math.min(LIMIT.elevMax, Math.max(LIMIT.elevMin, tElev));
        tAzim = Math.min(LIMIT.azim, Math.max(-LIMIT.azim, tAzim));
        const k = 1 - Math.exp(-dt * RESPONSE);
        const nE = B.elev + (tElev - B.elev) * k, nA = B.azim + (tAzim - B.azim) * k;
        vE = (nE - B.elev) / Math.max(dt, 1e-4); vA = (nA - B.azim) / Math.max(dt, 1e-4);
        B.elev = nE; B.azim = nA;
        const extOld = B.ext;
        B.extWant = Math.min(EXT_MAX, Math.max(0, inp.ext));
        B.ext += Math.max(-1.6 * dt, Math.min(1.6 * dt, B.extWant - B.ext));   // telescope speed
        settle = Math.max(0, settle - dt);
        if (r && settle === 0) {
          tipOf(B.elev, B.azim, B.ext, tip);
          const d = tip.distanceTo(rec);
          const inEnv = B.elev >= ENV.elevMin && B.elev <= ENV.elevMax && Math.abs(B.azim) <= ENV.azim;
          if (d < CATCH && inEnv && B.ext > extOld - 1e-4 && B.canContact) {
            B.state = 'contact'; B.contacts++; latchExt = B.ext; say('CONTACT'); ctx.boomSound?.('contact'); B.on?.('contact');
            if (ctx.motion) { ctx.motion.lastBump = { strength: 0.3, near: 0.3 }; ctx.motion.bumpId++; }   // the latch: a small jolt through the pod
          }
        }
      }

      pose(B.state === 'contact');
      if (r) { tipOf(B.elev, B.azim, B.ext, tip); B.dist = tip.distanceTo(rec); }   // the story's "ten feet, five"
    },
  };

  function pose(contact) {
      tipOf(B.elev, B.azim, 0, tip);
      boom.lookAt(boom.parent.localToWorld(tip.clone()));
      inner.position.z = FIXED + B.ext - (EXT_MAX + 0.6) / 2;
      nozzle.position.z = FIXED + B.ext + 0.1;
      tipLight.position.z = FIXED + B.ext + 0.35;
      const fly = contact ? 0 : Math.max(-1, Math.min(1, vA * 3));
      const pitchFin = contact ? 0 : Math.max(-1, Math.min(1, vE * 3));
      fins[0].rotation.x = (pitchFin + fly) * 0.25; fins[1].rotation.x = (pitchFin - fly) * 0.25;
      B.vE = vE; B.vA = vA;   // the replay records these (fin twitches)
  }

  function disconnect(m) {
    B.state = 'ready'; B.disconnects++; if (m) say(m); settle = 1.5; B.on?.('disconnect');
    B.extWant = Math.max(0, B.ext - 1.2); ctx.boomSound?.('disconnect');
    if (ctx.boomInput) ctx.boomInput.ext = B.extWant;   // the slider jumps back with the nozzle
    if (ctx.receiver) ctx.receiver.home.add(new THREE.Vector3(0, -0.6, 1.8));   // receiver drops back a little
  }
}
