// The story director (Claude, Stage 2 step 3): plays the six beats (beats.js) as one ~5:30 run. ?story starts it;
// ?story&beat=3 jumps straight to a beat (review). Rewritten from RAF Lancaster's director for a run that waits
// on the player: each beat is a generator that yields seconds to wait, a function to wait until it's true, or null
// (next frame).
// This file owns the screen around the scene (black fades, title card, subtitles, hints, the one tap button), the
// voices (assets/voices/<id>.m4a, loaded one at a time; a missing file just plays as a subtitle) and the
// per-beat timing line on the run report (ctx.story.report()). Cost: a few DOM writes a second, no draws.
import { LINES, WHO, HINTS } from './lines.js';
import { BEATS, SETUP } from './beats.js';

const voiceUrl = (id) => new URL(`../../assets/voices/${id}.m4a`, import.meta.url).href;
const ease = (x) => x * x * (3 - 2 * x);

function el(css) {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;pointer-events:none;' + css;
  document.body.appendChild(d);
  return d;
}

export function create(ctx) {
  const q = new URLSearchParams(location.search);
  const startBeat = Math.max(1, Math.min(6, Number(q.get('beat')) || 1));
  const subsOn = q.get('subs') !== '0';

  // Screen layers (above the boom controls, z-index 4; the start screen and report stay on top).
  const black = el('inset:0;background:#000;z-index:8;opacity:1;');
  const card = el('left:50%;top:50%;transform:translate(-50%,-50%);z-index:9;color:#e9e2d0;text-align:center;' +
    'font:600 26px/1.5 Georgia,serif;letter-spacing:.32em;white-space:pre-line;opacity:0;transition:opacity 1.5s;');
  const sub = el('left:50%;bottom:calc(5vh + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:9;max-width:70vw;' +
    'text-align:center;color:#f1ecdf;font:15px/1.35 system-ui,sans-serif;text-shadow:0 0 6px #000,0 0 2px #000;opacity:0;transition:opacity .25s;');
  const hint = el('left:50%;top:17%;transform:translateX(-50%);z-index:9;color:rgba(245,236,220,.92);text-align:center;' +   // Stage A: no pill, just words on the glass
    'font:13px/1.4 system-ui,sans-serif;letter-spacing:.06em;white-space:nowrap;text-shadow:0 0 6px #000,0 0 2px #000;' +
    'opacity:0;transition:opacity .6s;');
  const tapBtn = document.createElement('button');
  tapBtn.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9;min-height:56px;padding:0 30px;' +
    'border-radius:28px;border:1px solid rgba(240,236,224,.7);background:rgba(0,0,0,.35);color:#f0ece0;font:16px system-ui;' +
    'letter-spacing:.06em;display:none;';
  document.body.appendChild(tapBtn);

  // ---- Voices ----
  const buffers = new Map(), missing = new Set();
  const ids = Object.keys(LINES);
  let ac = null, voiceBus = null, loading = false;
  function audio() {
    if (ac || q.has('nosound')) return ac;
    try { ac = ctx.audio ||= new AudioContext(); voiceBus = ac.createGain(); voiceBus.gain.value = 0.9; voiceBus.connect(ac.destination); } catch { /* silent */ }
    return ac;
  }
  async function loadAll() {   // one at a time (Lancaster lesson: all at once stuttered the phone)
    if (loading || !audio()) return;
    loading = true;
    const order = ids.filter((id) => id[0] >= String(startBeat)).concat(ids.filter((id) => id[0] < String(startBeat)));
    for (const id of order) {
      try {
        const r = await fetch(voiceUrl(id));
        if (!r.ok) { missing.add(id); continue; }
        buffers.set(id, await ac.decodeAudioData(await r.arrayBuffer()));
      } catch { missing.add(id); }
    }
  }
  const estimate = (text) => 0.9 + text.length * 0.062;
  let subUntil = 0;
  function say(id) {
    const L = LINES[id];
    if (!L) return 0;
    const [who, kind, text] = L, buf = buffers.get(id);
    const dur = buf ? buf.duration : estimate(text);
    if (buf && ac) {
      ac.resume?.();
      const s = ac.createBufferSource(); s.buffer = buf; s.connect(voiceBus); s.start();
      s.onended = () => s.disconnect();
    }
    const tag = kind === 'radio' ? ' · RADIO' : kind === 'boom' ? ' · THROUGH THE BOOM' : kind === 'jet' ? ' · HIS INTERCOM' : '';
    sub.innerHTML = `<b style="font-size:11px;letter-spacing:.14em;color:#c8bd9c">${WHO[who].toUpperCase()}${tag}</b><br>${text}`;
    sub.style.opacity = subsOn ? '1' : '0';
    subUntil = T + Math.max(dur, 1.6) + 0.3;
    return dur + 0.35;   // a breath after each line
  }

  // ---- Tasks: generators that yield seconds or wait-until functions ----
  const tasks = [];
  function spawn(gen) { tasks.push({ gen, wait: 0, until: null }); }
  function run(task, dt) {
    if (task.wait > 0 && (task.wait -= dt) > 0) return true;
    if (task.until && !task.until()) return true;
    task.until = null;
    for (let guard = 0; guard < 64; guard++) {
      const r = task.gen.next();
      if (r.done) return false;
      const v = r.value;
      if (v == null) return true;   // `yield null`: carry on next frame
      if (typeof v === 'number' && v > 0) { task.wait = v; return true; }
      if (typeof v === 'function' && !v()) { task.until = v; return true; }
    }
    return true;
  }
  // A tween: calls fn(k) with k eased 0..1 over secs (k = 1 on the last call).
  function* tweenGen(secs, fn) { let t = 0; while (t < secs) { fn(ease(Math.min(1, t / secs))); yield null; t += lastDt; } fn(1); }
  let lastDt = 0;

  // ---- Per-beat timing for the report: run seconds, worst frame, frames over 40 ms, script ms ----
  const beatStats = [];
  let T = 0, beatNow = 0, fadeTask = null;

  const R = ctx.receiver, B = ctx.boom;
  ctx.flight = { bank: 0, pitch: 0, climb: 0 };
  ctx.turb = 0.4;
  ctx.motion ||= { bumpId: 0, lastBump: null };
  const story = ctx.story = {
    beat: 0, dawn: 0, pdlFlash: false, lightsDim: false,
    get t() { return T; },
    setBeat(n) { story.beat = beatNow = n; beatStats[n] = { start: T, worst: 0, slow: 0, js: 0, frames: 0 }; },
    say, spawn,
    tween: (secs, fn) => spawn(tweenGen(secs, fn)),
    cut(view) { ctx.cam = null; ctx.setView(view); },
    fade(to, secs = 1.2) {   // black overlay to opacity `to`; returns secs so a beat can `yield S.fade(0)`
      const from = Number(black.style.opacity) || 0;
      if (fadeTask) fadeTask.gen.return();
      spawn(tweenGen(secs, (k) => { black.style.opacity = (from + (to - from) * k).toFixed(3); }));
      fadeTask = tasks[tasks.length - 1];
      return secs;
    },
    hint(key, secs = 6) {
      hint.textContent = HINTS[key] || key; hint.style.opacity = '1'; hintUntil = T + secs;
    },
    hideHint() { hintUntil = 0; },
    tap(key) {   // shows the one button; returns a wait-until for `yield`
      let tapped = false;
      tapBtn.textContent = HINTS[key] || key; tapBtn.style.display = 'block';
      tapBtn.onclick = () => { tapped = true; tapBtn.style.display = 'none'; };
      return () => tapped;
    },
    card(text, secs) { card.textContent = text; card.style.opacity = '1'; cardUntil = T + secs; },
    // Move the receiver's story offset (ctx.receiver.script) to [x, y, z] over secs.
    moveRx(to, secs) {
      const a = R.script.clone();
      story.tween(secs, (k) => R.script.set(a.x + (to[0] - a.x) * k, a.y + (to[1] - a.y) * k, a.z + (to[2] - a.z) * k));
      return secs;
    },
    // Camera moves (plane frame): from/to = { x, y, z, yaw, pitch }; the player's drag-to-look rides on top.
    camMove(from, to, secs) {
      ctx.cam = { ...from };
      story.tween(secs, (k) => { for (const key of ['x', 'y', 'z', 'yaw', 'pitch']) ctx.cam[key] = from[key] + (to[key] - from[key]) * k; });
      return secs;
    },
    bump(strength = 0.6) { ctx.motion.lastBump = { strength, near: strength }; ctx.motion.bumpId++; },
    flight(to, secs) {
      const a = { ...ctx.flight };
      story.tween(secs, (k) => { for (const key in to) ctx.flight[key] = a[key] + (to[key] - a[key]) * k; });
      return secs;
    },
    turb(to, secs) { const a = ctx.turb; story.tween(secs, (k) => { ctx.turb = a + (to - a) * k; }); return secs; },
    dawnTo(to, secs) { const a = story.dawn; story.tween(secs, (k) => { story.dawn = a + (to - a) * k; }); },
    
    report() {
      return 'story beats (start s / worst frame ms / frames over 40 ms / avg js ms): ' + beatStats.map((s, i) => s &&
        `b${i} ${s.start.toFixed(0)}s ${s.worst.toFixed(0)}ms ${s.slow} ${(s.js / Math.max(1, s.frames)).toFixed(1)}`).filter(Boolean).join(' · ') +
        (missing.size ? ` · voices missing ${missing.size}` : '');
    },
    end() {   // the end card: your time, Copy results (the phone report, which the black would hide) and Fly it again
      const box = el('left:50%;bottom:12vh;transform:translateX(-50%);z-index:10;display:flex;flex-direction:column;' +
        'align-items:center;gap:12px;pointer-events:auto;color:#cfc6b0;font:14px system-ui;');
      const m = Math.floor(T / 60), sec = String(Math.floor(T % 60)).padStart(2, '0');
      box.textContent = `Your night: ${m}:${sec}`;
      const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:14px;';
      const btn = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', fn);
        b.style.cssText = 'min-height:48px;padding:0 24px;border-radius:24px;border:1px solid #e9e2d0;background:none;color:#e9e2d0;font:16px system-ui;';
        row.appendChild(b); return b; };
      if (ctx.testMode) { const copy = btn('Copy results', () => { document.getElementById('report')?.click(); copy.textContent = 'Copied'; }); }
      btn('Fly it again', () => { location.search = ctx.testMode ? '?story&perf=1' : '?story'; });
      box.appendChild(row);
    },
  };
  let hintUntil = 0, cardUntil = 0, started = false;

  addEventListener('pointerdown', () => { audio(); ac?.resume?.(); }, { capture: true });

  return {
    update(dt) {
      if (!ctx.started) return;
      lastDt = dt; ctx.dt = dt;
      if (!started) {
        started = true;
        loadAll();
        SETUP[startBeat]?.(story, ctx);
        spawn((function* () { for (let b = startBeat; b <= 6; b++) yield* BEATS[b](story, ctx); })());
      }
      T += dt;
      for (let i = 0; i < tasks.length; i++) if (!run(tasks[i], dt)) { tasks.splice(i, 1); i--; }

      if (T > subUntil) sub.style.opacity = '0';
      if (T > hintUntil) hint.style.opacity = '0';
      if (T > cardUntil) card.style.opacity = '0';

      const s = beatStats[beatNow];
      if (s) {
        const ms = dt * 1000;
        s.frames++; s.js += ctx.frameMs || 0;
        if (s.frames > 3) { s.worst = Math.max(s.worst, ms); if (ms > 40) s.slow++; }
      }
    },
  };
}
