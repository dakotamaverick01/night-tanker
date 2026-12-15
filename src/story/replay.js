// Beat 4's replay (owner's choice, 15 Dec): beat 3 is recorded every frame (boom angles, telescope, fin
// twitches, contact, and where Brass 31 was), then played back from inside Brass 31, so the player sees their
// own contact from the other side, misses and all. Only the last stretch up to the final contact is kept.
// About 11 numbers a frame; 30 s at 30 fps is ~10k numbers. No draws.
import * as THREE from 'three';

const KEEP = 40;   // seconds of history kept while recording

export function createReplay(ctx) {
  const B = ctx.boom, R = ctx.receiver;
  let frames = [], rec = false, t = 0;
  const pos = new THREE.Vector3();
  const api = {
    start() { frames = []; rec = true; t = 0; },
    stop() { rec = false; },
    get has() { return frames.length > 30 && frames.some((f) => f.contact); },
    // Called every frame by a director task while recording.
    tick(dt) {
      if (!rec) return;
      t += dt;
      const p = R.group.position;
      frames.push({ t, elev: B.elev, azim: B.azim, ext: B.ext, vE: B.vE || 0, vA: B.vA || 0, contact: B.state === 'contact',
        x: p.x, y: p.y, z: p.z, rx: R.group.rotation.x, rz: R.group.rotation.z });
      while (frames.length > 2 && frames[frames.length - 1].t - frames[0].t > KEEP && !(frames[0].contact)) frames.shift();
    },
    // The window to play: `before` seconds up to the last contact that began, then `after` seconds.
    window(before, after) {
      let ci = -1;
      for (let i = frames.length - 1; i > 0; i--) if (frames[i].contact && !frames[i - 1].contact) { ci = i; break; }
      if (ci < 0) ci = frames.findIndex((f) => f.contact);
      const tc = frames[ci].t, t0 = Math.max(frames[0].t, tc - before), t1 = Math.min(frames[frames.length - 1].t, tc + after);
      return { t0, t1, tc, misses: frames.filter((f, i) => i > 0 && f.t >= t0 && f.t < tc && !f.contact && frames[i - 1].contact).length };
    },
    // Drive the boom and the jet from the recording at time tt (interpolated).
    show(tt) {
      let i = 1;
      while (i < frames.length - 1 && frames[i].t < tt) i++;
      const a = frames[i - 1], b = frames[i], k = Math.max(0, Math.min(1, (tt - a.t) / Math.max(1e-4, b.t - a.t)));
      const L = (x, y) => x + (y - x) * k;
      B.replay = { elev: L(a.elev, b.elev), azim: L(a.azim, b.azim), ext: L(a.ext, b.ext), vE: L(a.vE, b.vE), vA: L(a.vA, b.vA), contact: b.contact };
      R.replay = { pos: pos.set(L(a.x, b.x), L(a.y, b.y), L(a.z, b.z)), rx: L(a.rx, b.rx), rz: L(a.rz, b.rz) };
      return b.contact;
    },
    off() { B.replay = null; R.replay = null; },
  };
  return api;
}
