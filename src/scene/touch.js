// Boom touch controls (Claude, Stage 1 prototype), for a phone held sideways.
// Left half: put your thumb down anywhere and a steering pad appears under it; push to swing the boom
// (up = boom up, as the real stick). Right half: drag up and down anywhere to slide the nozzle out and in;
// the slider on the right edge shows where it is (test mode only). Also draws the small boom panel (test mode only)
// and makes the contact/disconnect sounds. Shares ctx.boomInput = { x, y, ext, active } and ctx.boomSound(kind).
// Covers the canvas, so drag-to-look is off while it is on. Cost: DOM only, no draws.
const PAD_R = 60;            // px of thumb travel for full deflection
const DEAD = 0.08;           // small dead zone so a resting thumb doesn't creep
const EXT_PX = 220;          // px of drag for the full telescope travel

function el(tag, css, parent) { const d = document.createElement(tag); d.style.cssText = css; parent.appendChild(d); return d; }

export function create(ctx) {
  const q = new URLSearchParams(location.search);
  const EXT_MAX = ctx.boom?.EXT_MAX ?? 5.5;
  const inp = ctx.boomInput = { x: 0, y: 0, ext: ctx.boom?.ext ?? 0.8, active: false };
  const invert = q.get('invert') === '1';

  const layer = el('div', 'position:fixed;inset:0;z-index:4;touch-action:none;', document.body);
  const ui = 'position:fixed;pointer-events:none;';
  // Stage A finish (owner's pick "Clean glass"): only a faint amber ring under the left thumb, in the pod lamps' colour.
  const pad = el('div', ui + `width:${PAD_R * 2}px;height:${PAD_R * 2}px;border-radius:50%;border:1.5px solid rgba(255,190,120,.35);` +
    'transform:translate(-50%,-50%);opacity:0;transition:opacity .2s;', layer);
  const knob = el('div', ui + 'width:34px;height:34px;border-radius:50%;background:rgba(255,190,120,.16);' +
    'border:1px solid rgba(255,200,140,.5);transform:translate(-50%,-50%);opacity:0;transition:opacity .2s;', layer);
  const hintL = el('div', ui + 'left:max(60px,env(safe-area-inset-left));bottom:24px;color:rgba(233,238,248,.5);' +
    'font:11px system-ui,sans-serif;letter-spacing:.18em;', layer);
  hintL.textContent = matchMedia('(pointer: fine)').matches ? 'STEER: DRAG HERE OR ARROW KEYS' : 'STEER: THUMB DOWN HERE';
  const track = el('div', ui + 'right:max(40px,env(safe-area-inset-right));top:22%;height:56%;width:10px;border-radius:5px;' +
    'border:1px solid rgba(233,238,248,.35);background:rgba(255,255,255,.06);', layer);
  const slider = el('div', 'position:absolute;left:50%;width:40px;height:22px;border-radius:11px;background:rgba(233,238,248,.25);' +
    'border:1px solid rgba(255,255,255,.5);transform:translate(-50%,-50%);', track);
  const hintR = el('div', ui + 'right:max(20px,env(safe-area-inset-right));bottom:24px;color:rgba(233,238,248,.5);' +
    'font:11px system-ui,sans-serif;letter-spacing:.18em;', layer);
  hintL.className = 'hint';   // gone after the first touch; review stills (?shot) skip them
  hintR.className = 'hint';
  hintR.textContent = matchMedia('(pointer: fine)').matches ? 'NOZZLE: DRAG ↑↓ OR Q / E' : 'NOZZLE: DRAG ↑↓';
  // The game screen keeps none of these: the nozzle shows on the TELE dial and the lever, the story gives one hint.
  if (!ctx.testMode) for (const d of [hintL, hintR, track]) d.style.display = 'none';

  // Boom panel, top centre: status lamp, position in the contact limits, fuel passed.
  const panel = el('div', ui + 'right:max(90px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));display:flex;gap:12px;' +
    'align-items:center;color:#ffd28a;font:12px system-ui,sans-serif;letter-spacing:.14em;', layer);
  const lamp = el('div', 'min-width:150px;text-align:center;', panel);
  const box = el('div', 'position:relative;width:54px;height:40px;border:1px solid rgba(233,238,248,.4);', panel);
  const dot = el('div', 'position:absolute;width:6px;height:6px;border-radius:3px;background:#ffd28a;transform:translate(-50%,-50%);', box);
  const fuel = el('div', 'min-width:96px;color:rgba(233,238,248,.7);', panel);

  let padId = null, padX = 0, padY = 0, extId = null, extY = 0, extStart = 0;
  layer.addEventListener('pointerdown', (e) => {
    if (!ctx.started) return;
    layer.setPointerCapture(e.pointerId);
    if (e.clientX < innerWidth / 2 && padId === null) {
      padId = e.pointerId; padX = e.clientX; padY = e.clientY; inp.active = true;
      pad.style.left = knob.style.left = padX + 'px'; pad.style.top = knob.style.top = padY + 'px';
      pad.style.opacity = knob.style.opacity = '1'; hintL.style.opacity = '0';
    } else if (e.clientX >= innerWidth / 2 && extId === null) {
      extId = e.pointerId; extY = e.clientY; extStart = inp.ext; hintR.style.opacity = '0';
    }
  });
  layer.addEventListener('pointermove', (e) => {
    if (e.pointerId === padId) {
      let dx = e.clientX - padX, dy = e.clientY - padY;
      const d = Math.hypot(dx, dy);
      if (d > PAD_R) { dx *= PAD_R / d; dy *= PAD_R / d; }
      knob.style.left = padX + dx + 'px'; knob.style.top = padY + dy + 'px';
      const shape = (v) => { const a = Math.abs(v); return a < DEAD ? 0 : Math.sign(v) * ((a - DEAD) / (1 - DEAD)) ** 1.6; };
      inp.x = -shape(dx / PAD_R);                         // thumb right = boom swings right on screen
      inp.y = shape(dy / PAD_R) * (invert ? -1 : 1);       // thumb down = boom down (more elevation)
    } else if (e.pointerId === extId) {
      inp.ext = Math.min(EXT_MAX, Math.max(0, extStart + (extY - e.clientY) / EXT_PX * EXT_MAX));
    }
  });
  const up = (e) => {
    if (e.pointerId === padId) { padId = null; inp.x = inp.y = 0; inp.active = false; pad.style.opacity = knob.style.opacity = '0'; }
    if (e.pointerId === extId) extId = null;
  };
  // Computer: arrow keys (or WASD) steer; E slides the nozzle in, Q pulls it out (or the mouse wheel).
  const keys = new Set();
  addEventListener('keydown', (e) => { if (/^(Arrow|Key[WASDQE])/.test(e.code)) { keys.add(e.code); e.preventDefault(); } });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());
  layer.addEventListener('wheel', (e) => { e.preventDefault(); inp.ext = Math.min(EXT_MAX, Math.max(0, inp.ext - e.deltaY * 0.004)); }, { passive: false });
  const key = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0);
  ctx.boomKeys = (dt) => {
    if (padId !== null) return;
    const kx = key('ArrowRight', 'KeyD') - key('ArrowLeft', 'KeyA'), ky = key('ArrowDown', 'KeyS') - key('ArrowUp', 'KeyW');
    inp.x = -kx * 0.7; inp.y = ky * 0.7 * (invert ? -1 : 1); inp.active = !!(kx || ky);
    const ke = key('KeyE', 'KeyE') - key('KeyQ', 'KeyQ');
    if (ke) inp.ext = Math.min(EXT_MAX, Math.max(0, inp.ext + ke * 1.4 * dt));
  };
  layer.addEventListener('pointerup', up);
  layer.addEventListener('pointercancel', up);

  // Sounds: made in code, started by the first tap (browsers need a tap before sound).
  let ac = null;
  addEventListener('pointerdown', () => { if (!ac && !q.has('nosound')) { try { ac = new AudioContext(); } catch { /* no sound */ } } }, { once: true, capture: true });
  ctx.boomSound = (kind) => {
    if (!ac) return;
    const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(kind === 'contact' ? 140 : 320, t);
    o.frequency.exponentialRampToValueAtTime(kind === 'contact' ? 45 : 120, t + 0.18);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (kind === 'contact' ? 0.35 : 0.25));
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 0.4);
  };

  let shown = true;
  return {
    update(dt) {
      if (shown) ctx.boomKeys(dt);
      // The story turns the controls off outside the pod (ctx.touchOn = false) and while the boom is stowed.
      const want = ctx.touchOn !== false && ctx.boom?.state !== 'stowed';
      if (want !== shown) { shown = want; layer.style.display = want ? '' : 'none'; if (!want) up({ pointerId: padId }), up({ pointerId: extId }); }
      const B = ctx.boom; if (!B) return;
      if (extId === null && B.state === 'contact') inp.ext = Math.max(inp.ext, 0);
      slider.style.top = (100 - (inp.ext / EXT_MAX) * 100) + '%';
      const E = B.ENV;
      // Panel square = the contact limits: left/right = azimuth, top/bottom = elevation (top = boom up).
      const px = 50 + (B.azim / E.azim) * 50, py = ((B.elev - E.elevMin) / (E.elevMax - E.elevMin)) * 100;
      dot.style.left = Math.max(-10, Math.min(110, 50 - (px - 50))) + '%';
      dot.style.top = Math.max(-10, Math.min(110, py)) + '%';
      const inEnv = px >= 0 && px <= 100 && py >= 0 && py <= 100;
      dot.style.background = B.state === 'contact' ? '#7dffb0' : inEnv ? '#ffd28a' : '#ff6a5a';
      lamp.textContent = B.msgT > 0 ? B.msg : B.state === 'contact' ? '● CONTACT' : '● READY';
      lamp.style.color = B.state === 'contact' ? '#7dffb0' : B.msgT > 0 ? '#ff9a7a' : '#ffd28a';
      fuel.textContent = `FUEL ${Math.round(B.fuel).toLocaleString('en-US')} LB`;
      // Stage A: status, position and fuel live on the pod's own panel (lamps, indicator, counter); this overlay
      // only shows a short message (e.g. a disconnect) while it lasts.
      panel.style.display = B.msgT > 0 && ctx.testMode ? 'flex' : 'none'; box.style.display = fuel.style.display = 'none';   // game: LIMIT / BRKWY / DISC lamps
    },
  };
}
