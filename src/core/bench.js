// Phone speed test (?bench) for Night Tanker (engine from RAF Lancaster).
// 1. Heat soak: runs the full scene for 3 minutes (180 s) so we measure the warm phone.
// 2. Switches each system off in turn, sitting between two 'all' readings so thermal drift cancels out.
// 3. Runs unlocked (no 30 cap) and reports real milliseconds against the budget.
// Result: one line with a Copy button. Accepts &view=<name> and ?bench=short|quick.
// Scene parts join the test by registering themselves: ctx.benchTargets.<key> = { object, label }
// (object: anything with .visible). Register them in create(), before the bench starts.
const BUDGET_MS = 26;
const BASE_TESTS = [
  ['lights',   'Lights off'],
  ['shadow',   'Shadow map off'],
  ['textures', 'Surface textures off'],
  ['post',     'Film look off'],
  ['glowfull', 'Full-res glow (vs half-res)'],
];
// ?bench=quick: 90 s soak, then only the total, the film look and the first two registered parts. About 2 minutes.
const QUICK = new URLSearchParams(location.search).get('bench') === 'quick';
const SYNC_EVERY = 4;

export function createBench(ctx, post) {
  const q = new URLSearchParams(location.search);
  if (!q.has('bench')) return null;
  const short = q.get('bench') === 'short';
  const targets = ctx.benchTargets || {};
  const partTests = Object.entries(targets).map(([k, v]) => [k, v.label || `${k} hidden`]);
  const TESTS = [...BASE_TESTS, ...partTests];
  const PHASES = [['all', 'Everything on']];
  for (const t of QUICK ? TESTS.filter(([k]) => k === 'post' || partTests.slice(0, 2).some(([p]) => p === k)) : TESTS)
    PHASES.push(t, ['all', 'Everything on']);
  const SOAK = short ? 0.5 : Number(q.get('soak') ?? (QUICK ? 90 : 180));
  const SETTLE = short ? 0.2 : 3;
  const MEASURE = short ? 0.4 : QUICK ? 5 : 6;
  const { renderer, scene, camera } = ctx;
  const gl = renderer.getContext();
  const px = new Uint8Array(4);
  ctx.frameCap = undefined;

  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:20;max-width:88vw;white-space:pre-line;' +
    'padding:14px 22px;border-radius:12px;background:rgba(0,0,0,.82);color:#f0e6d0;font:16px/1.4 system-ui,sans-serif;text-align:center;pointer-events:none;';
  const STEP_S = SETTLE + MEASURE;
  const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.ceil(s % 60))).padStart(2, '0')}`;
  const big = (left, what) => `PUT THE PHONE DOWN. DON'T TOUCH IT.\n\n${mmss(left)} left\n\n${what}`;
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  panel.textContent = `Speed test (${ctx.view || 'start'}): tap start, then put the phone down for about 6 minutes. Keep the screen on.`;
  document.body.append(panel);

  let phase = -1, clock = 0, done = false, last = 0, n = 0, syncN = 0, compiled = false;
  let acc = null; const results = []; let cpuBy = {};
  const fresh = () => ({ frames: [], cpu: [], draw: [], draws: 0, tris: 0 });

  let lights = null;
  function findLights() {
    lights = [];
    scene.traverse((o) => { if (o.isLight) lights.push(o); });
  }

  const stash = new Map();
  function recompile() {
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) { m.dispose(); m.needsUpdate = true; }
    });
  }
  function setTextures(off) {
    scene.traverse((o) => {
      for (const m of [].concat(o.material || [])) {
        if (off) {
          const keep = { map: m.map, normalMap: m.normalMap, roughnessMap: m.roughnessMap, metalnessMap: m.metalnessMap, aoMap: m.aoMap };
          if (!Object.values(keep).some(Boolean)) continue;
          stash.set(m, keep);
          Object.assign(m, { map: null, normalMap: null, roughnessMap: null, metalnessMap: null, aoMap: null });
        } else if (stash.has(m)) {
          Object.assign(m, stash.get(m));
        }
        m.needsUpdate = true;
      }
    });
    if (!off) stash.clear();
  }

  function apply(key) {
    if (!lights) findLights();
    if (key === 'lights') { for (const l of lights) l.visible = false; recompile(); }
    if (key === 'shadow') { renderer.shadowMap.enabled = false; recompile(); }
    if (key === 'textures') setTextures(true);
    if (key === 'glowfull' && ctx.glow) ctx.glow.setFull(true);
  }
  function undo(key) {
    if (key === 'lights') { for (const l of lights) l.visible = true; recompile(); }
    if (key === 'shadow') { renderer.shadowMap.enabled = true; renderer.shadowMap.needsUpdate = true; recompile(); }
    if (key === 'textures') setTextures(false);
    if (key === 'glowfull' && ctx.glow) ctx.glow.setFull(false);
  }
  function hide(key) {
    for (const [k, v] of Object.entries(targets)) if (v.object) v.object.visible = key !== k;
  }

  const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
  const r1 = (x) => Math.round(x * 10) / 10;

  function close() {
    const f = acc.frames, sorted = [...f].sort((a, b) => b - a);
    const key = PHASES[phase][0];
    const totalT = f.reduce((a, b) => a + b, 0);
    results.push({
      k: key,
      fps: totalT > 0 ? Math.round(f.length / totalT) : 0,
      low: sorted.length ? Math.round(1 / sorted[Math.floor(sorted.length * 0.05)]) : 0,
      cpu: r1(avg(acc.cpu)),
      draw: r1(avg(acc.draw)),
      pr: Number(renderer.getPixelRatio().toFixed(2)),
      draws: acc.draws,
      tris: Math.round(acc.tris / 1000),
    });
  }

  function finish() {
    done = true; hide('none');
    const top = Object.entries(cpuBy).sort((a, b) => b[1] - a[1]).slice(0, 4)
      .map(([k, v]) => `${k} ${r1(v / Math.max(1, n))}`).join(', ');
    const ua = navigator.userAgent.match(/iPhone OS [\d_]+/)?.[0] || 'not iPhone';
    const saves = [];
    for (let i = 1; i < results.length - 1; i += 2) {
      const base = (results[i - 1].draw + results[i + 1].draw) / 2;
      saves.push(`${results[i].k} ${r1(base - results[i].draw)}`);
    }
    const allR = results.filter((r) => r.k === 'all').map((r) => r.draw);
    const sortedAll = [...allR].sort((x, y) => x - y);
    const mid = sortedAll[sortedAll.length >> 1] ?? 0;
    const bad = allR.some((d) => mid > 0 && d < mid * 0.75) ? ' · ! restore drop' : '';
    const line = `Tanker bench (${ctx.view || 'start'}, load ${ctx.load ?? 1}, soak ${SOAK}s, pr ${results[0].pr}; ms saved): ` +
      saves.join(' · ') +
      ` · draws ${results[0].draws} tris ${results[0].tris}k · cpu: ${top} · ${ua}${bad} · all ${r1(mid)} ms / ${BUDGET_MS}`;
    const record = { at: new Date().toISOString(), view: ctx.view, load: ctx.load, soak: SOAK, ua, results, cpuTop: top };
    window.__bench = { line, record };

    panel.innerHTML = ''; panel.style.pointerEvents = 'auto';
    const h = document.createElement('div'); h.textContent = 'Done. Tap Copy.';
    const pre = document.createElement('div'); pre.textContent = line;
    pre.style.cssText = 'margin:10px 0;font:12px ui-monospace,monospace;word-break:break-word;user-select:all;max-height:40vh;overflow:auto;';
    const copy = document.createElement('button'); copy.textContent = 'Copy';
    copy.style.cssText = 'min-height:44px;padding:0 26px;border-radius:22px;border:1px solid #f0e6d0;background:none;color:#f0e6d0;font-size:16px;cursor:pointer;';
    copy.onclick = () => navigator.clipboard?.writeText(line)
      .then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = 'Select the line and copy'; });
    panel.append(h, pre, copy);
  }

  return {
    update(cpuMs, byModule) {
      const now = performance.now() / 1000, dt = last ? now - last : 0;
      last = now;
      if (done || !ctx.started) return null;
      ctx.frameCap = undefined;
      if (!compiled) { compiled = true; try { renderer.compile(scene, camera); } catch { /* best effort */ } }
      if (phase < 0) {
        phase = 0; clock = -SOAK; acc = fresh(); apply('all');
        navigator.wakeLock?.request('screen').catch(() => {});
      }
      if (dt > (short ? 30 : 2)) {
        if (clock >= 0) { clock = 0; acc = fresh(); }
        return PHASES[phase][0] === 'post' ? 'plain' : 'film';
      }
      clock += dt;
      const key = PHASES[phase][0];
      if (clock < 0) {
        panel.textContent = big(-clock + PHASES.length * STEP_S, `Warming up the phone (${ctx.view || 'start'})`);
      } else {
        if (clock > SETTLE && dt > 0) {
          acc.frames.push(dt); acc.cpu.push(cpuMs);
          if (key === 'all') { n++; for (const k in byModule) cpuBy[k] = (cpuBy[k] || 0) + byModule[k]; }
        }
        if (clock >= SETTLE + MEASURE && acc.draw.length >= (short ? 2 : 1)) {
          close(); undo(PHASES[phase][0]); phase++; clock = 0; acc = fresh();
          if (phase >= PHASES.length) { finish(); return null; }
          apply(PHASES[phase][0]);
        }
        panel.textContent = big((PHASES.length - phase) * STEP_S - clock, `Step ${phase + 1} of ${PHASES.length}: ${PHASES[phase][1]}`);
      }
      hide(PHASES[phase][0]);
      return PHASES[phase][0] === 'post' ? 'plain' : 'film';
    },
    timeDraw(drawFn) {
      if (done || !ctx.started || phase < 0 || clock < SETTLE) { drawFn(); return; }
      const sync = short || (++syncN % SYNC_EVERY) === 0;
      const t0 = performance.now();
      drawFn();
      if (!sync) return;
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      acc.draw.push(performance.now() - t0);
      const info = renderer.info.render; acc.draws = info.calls; acc.tris = info.triangles;
    },
  };
}
