// Stage C sound bed. Loops in assets/audio/ (made by tools/sfx.py from the CC0 / public-domain clips in
// reference/sounds/) mixed live from the game's state: which seat you're in (ctx.view), the storm (ctx.storm),
// rough air (ctx.turb), the boom (ctx.boom), fuel flowing (contact), lightning (ctx.strike) and dawn (ctx.tod).
// Rain and thunder are made here from noise; the dawn swell is synthesized by tools/sfx.py.
// Voices stay in the director; it calls ctx.sfx.voice(seconds) so the beds dip under speech.
// Cost: no draws; a few gain changes a frame on the main thread, the mixing runs on the browser's audio thread.
// ?nosound turns it all off. Shares one AudioContext with the director (ctx.audio), started by the first tap.

const url = (n) => new URL(`../../assets/audio/${n}.m4a`, import.meta.url).href;
const LOOPS = ['pod', 'cruise', 'cabin', 'hum', 'vent', 'wind', 'pod-storm', 'rattle', 'fuel', 'motor', 'fighter'];
const SHOTS = ['clunk', 'hiss', 'thunk', 'switch', 'dawn'];
const INSIDE = { pod: 1, cockpit: 1, hold: 1, receiver: 1 };

// Bed levels per seat (0..1). Anything not listed is an outside shot.
const MIX = {
  pod:      { pod: 1.0, hum: 0.22, vent: 0.30 },
  cockpit:  { cruise: 0.75, hum: 0.35, vent: 0.55, pod: 0.08 },
  hold:     { cabin: 0.95, hum: 0.50, vent: 0.30, cruise: 0.20 },
  receiver: { fighter: 0.85, cruise: 0.25, vent: 0.20 },
  outside:  { cruise: 0.55, wind: 0.55, pod: 0.25 },
};

export function create(ctx) {
  const q = new URLSearchParams(location.search);
  if (q.has('nosound')) return { update() {} };
  let ac = null, master = null, beds = null, fx = null, music = null;
  const bufs = new Map(), src = new Map(), gain = new Map(), last = new Map();
  let duckUntil = 0, strike0 = 0, dawnPlayed = false, motorLvl = 0, gust = 0, gustT = 0;
  let prev = null, rain = null, rainG = null, thunderBuf = null;

  function start() {
    if (ac) return;
    try { ac = ctx.audio ||= new AudioContext(); } catch { return; }
    const comp = ac.createDynamicsCompressor();   // glues the mix and keeps thunder + clunks from clipping
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.25;
    master = ac.createGain(); master.gain.value = 0.85; master.connect(comp).connect(ac.destination); ctx.sfx.out = comp;   // tests record from here
    beds = ac.createGain(); beds.connect(master);
    fx = ac.createGain(); fx.connect(master);
    music = ac.createGain(); music.gain.value = 0.5; music.connect(master);
    for (const n of LOOPS) { const g = ac.createGain(); g.gain.value = 0; g.connect(beds); gain.set(n, g); last.set(n, 0); }
    makeNoise();
    load();
  }

  async function load() {   // one file at a time (Lancaster lesson: decoding everything at once stuttered the phone)
    for (const n of [...LOOPS, ...SHOTS]) {
      try {
        const r = await fetch(url(n)); if (!r.ok) continue;
        const b = await ac.decodeAudioData(await r.arrayBuffer());
        bufs.set(n, b);
        if (LOOPS.includes(n)) {
          const s = ac.createBufferSource(); s.buffer = b; s.loop = true;
          s.connect(gain.get(n)); s.start(0, Math.random() * b.duration); src.set(n, s);   // random start: no two runs line up
        }
      } catch { /* a missing sound just stays silent */ }
    }
  }

  // Rain on the pod window (a hiss of tiny ticks) and a bank of thunder, both made from noise once.
  function makeNoise() {
    const sr = ac.sampleRate, n = sr * 2, r = ac.createBuffer(1, n, sr), d = r.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * 0.25 + (Math.random() < 0.0016 ? (Math.random() * 2 - 1) * 0.9 : 0);
    rain = ac.createBufferSource(); rain.buffer = r; rain.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3200; bp.Q.value = 0.5;
    rainG = ac.createGain(); rainG.gain.value = 0;
    rain.connect(bp).connect(rainG).connect(beds); rain.start();
    const tn = sr * 7, t = ac.createBuffer(1, tn, sr), td = t.getChannelData(0);
    let b = 0;
    for (let i = 0; i < tn; i++) {   // brown noise with a crack at the front and rolling swells after
      b = (b + (Math.random() * 2 - 1) * 0.02) * 0.998;
      const s = i / sr, env = Math.min(1, s * 30) * Math.exp(-s * 0.55) * (0.65 + 0.35 * Math.sin(s * 2.1 + Math.sin(s * 5.3)));
      td[i] = b * 9 * env + (s < 0.25 ? (Math.random() * 2 - 1) * 0.35 * (1 - s / 0.25) : 0);
    }
    thunderBuf = t;
  }

  function play(name, vol = 1, rate = 1, when = 0, out = fx) {
    const b = bufs.get(name); if (!b) return;
    const s = ac.createBufferSource(), g = ac.createGain();
    s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol;
    s.connect(g).connect(out); s.start(ac.currentTime + when); s.onended = () => g.disconnect();
  }

  function thunder(k) {
    if (!thunderBuf) return;
    const s = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = thunderBuf; s.playbackRate.value = 0.8 + Math.random() * 0.3;
    lp.type = 'lowpass'; lp.frequency.value = 260 + Math.random() * 200;
    g.gain.value = 0.7 * k;
    s.connect(lp).connect(g).connect(fx); s.start(ac.currentTime + 0.4 + Math.random() * 1.8);   // light first, sound after
    s.onended = () => g.disconnect();
  }

  // The boom's own events (boom.js calls ctx.boomSound): the nozzle latching, and letting go.
  ctx.boomSound = (kind) => {
    if (!ac) return;
    if (kind === 'contact') { play('clunk', 0.9); play('thunk', 0.6, 0.8, 0.03); play('hiss', 0.3, 0.75, 0.3); }   // latch, then fuel pressure
    else { play('hiss', 0.7); play('clunk', 0.5, 1.3); }
  };
  ctx.sfx = {
    voice(secs) { duckUntil = Math.max(duckUntil, (ac?.currentTime || 0) + secs); },   // beds dip under speech
    click() { if (ac) play('switch', 0.5); },
    loaded: () => bufs.size, ms: 0,   // for the test readout: files decoded, worst update cost (ms)
  };

  addEventListener('pointerdown', () => { start(); ac?.resume?.(); }, { capture: true });
  addEventListener('keydown', () => { start(); ac?.resume?.(); }, { capture: true });

  function set(name, v, tc) {
    if (Math.abs(v - last.get(name)) < 0.004) return;
    last.set(name, v); gain.get(name).gain.setTargetAtTime(v, ac.currentTime, tc);
  }

  return {
    update(dt) {
      if (!ac || !beds) return;
      const t0 = performance.now();
      const view = ctx.view, mix = MIX[view] || MIX.outside, inside = !!INSIDE[view];
      const storm = Math.min(1, ctx.storm || 0), turb = Math.min(1, (typeof ctx.turb === 'number' ? ctx.turb : 0.4) / 3);
      const tc = view !== prev ? 0.05 : 0.35;   // a camera cut cuts the sound too; everything else glides
      prev = view;
      gustT -= dt; if (gustT < 0) { gustT = 0.6 + Math.random() * 1.6; gust = Math.random(); }
      const B = ctx.boom, contact = B?.state === 'contact';
      // Boom motor: louder the faster the boom moves (elevation, azimuth and the nozzle telescoping).
      if (B) {
        const p = B._snd || (B._snd = { e: B.elev, a: B.azim, x: B.ext });
        const v = (Math.abs(B.elev - p.e) + Math.abs(B.azim - p.a)) * 8 + Math.abs(B.ext - p.x) * 1.5;
        p.e = B.elev; p.a = B.azim; p.x = B.ext;
        motorLvl += (Math.min(1, v / Math.max(dt, 1e-3) * 0.05) - motorLvl) * Math.min(1, dt * 6);
      }
      const podish = view === 'pod' ? 1 : 0;
      for (const n of LOOPS) {
        let v = mix[n] || 0;
        if (n === 'pod') v *= 1 - storm * 0.6;
        if (n === 'pod-storm') v = (view === 'pod' ? 0.9 : inside ? 0.15 : 0.4) * storm;
        if (n === 'wind') v = v + (0.25 + 0.45 * gust) * (storm * 0.9 + turb * 0.5) * (inside ? 0.5 : 1);
        if (n === 'rattle') v = inside ? turb * (0.35 + 0.4 * gust) + storm * 0.2 : 0;
        if (n === 'fuel') v = contact ? (podish ? 0.55 : view === 'receiver' ? 0.35 : 0) : 0;
        if (n === 'motor') v = podish * motorLvl * 0.7;
        set(n, v, n === 'motor' ? 0.06 : tc);
      }
      if (rainG) rainG.gain.setTargetAtTime(storm * (podish ? 0.55 : inside ? 0.12 : 0.3), ac.currentTime, tc);
      if (src.get('motor')) src.get('motor').playbackRate.value = 0.85 + motorLvl * 0.4;
      // Voices: the beds dip so every line reads, then come back.
      const duck = ac.currentTime < duckUntil ? 0.55 : 1;
      if (Math.abs(beds.gain.value - duck) > 0.01) beds.gain.setTargetAtTime(duck, ac.currentTime, duck < 1 ? 0.08 : 0.5);
      // Lightning: thunder after each strike (storm.js counts them in ctx.strike).
      if ((ctx.strike || 0) !== strike0) { strike0 = ctx.strike || 0; if (storm > 0.05) thunder(storm * (inside ? 0.8 : 1)); }
      // Dawn: one quiet swell as the sun comes up (story runs only).
      if (!dawnPlayed && ctx.story && (ctx.tod || 0) > 0.25) { dawnPlayed = true; play('dawn', 0.55, 1, 0, music); }
      ctx.sfx.ms = Math.max(ctx.sfx.ms * 0.999, performance.now() - t0);
    },
  };
}
