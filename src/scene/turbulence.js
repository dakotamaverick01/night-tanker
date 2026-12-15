// Turbulence (Claude, Stage 1 stress test). Rough air for the A-10 drag: the receiver bucks harder
// (ctx.receiver.gust) and the tanker shudders (small fast rolls and bumps of ctx.plane, so the pod camera
// shakes with it). ?turb=0..3 sets the strength (default 2.5 in this test). Rough, never violent.
// Story: the director sets ctx.turb (0..3) per beat, and ctx.flight = { bank, pitch, climb } (radians, radians,
// metres) for the tanker's own moves (the bank toward the A-10, the breakaway climb, nose-up with flaps 20);
// those are added under the shudder here, so this file stays the one owner of ctx.plane's pose.
// Cost: a few numbers per frame, no draws.
export function create(ctx) {
  const q = new URLSearchParams(location.search);
  const k0 = Math.max(0, Math.min(3, Number(q.get('turb') ?? 2.5)));
  const n = (t, a, b, c) => Math.sin(t * a) * 0.6 + Math.sin(t * b + 1.3) * 0.3 + Math.sin(t * c + 4.1) * 0.1;
  return {
    update(dt, t) {
      const k = typeof ctx.turb === 'number' ? ctx.turb : k0, s = k / 3, f = ctx.flight;
      if (ctx.receiver) ctx.receiver.gust = 1 + s * 1.5;   // drift amplitude x1 .. x2.5
      ctx.plane.rotation.z = n(t, 1.7, 4.3, 11.0) * 0.006 * s + (f?.bank || 0);
      ctx.plane.rotation.x = n(t, 1.3, 3.7, 9.0) * 0.004 * s + (f?.pitch || 0);
      ctx.plane.position.y = n(t, 1.1, 5.1, 13.0) * 0.12 * s + (f?.climb || 0);
    },
  };
}
