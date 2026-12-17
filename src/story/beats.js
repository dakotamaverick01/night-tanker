// The six beats (reference/script/SHOT-LIST.md, approved 15 Dec), as generators the director runs.
// `yield n` waits n seconds; `yield fn` waits until fn() is true; `yield null` waits a frame; `yield S.say(id)`
// waits for the line.
// Can't be failed: no score, no timer; missed contacts get help after ~25 s; the drag can't fall out.
// SETUP[n] puts the world where beat n starts, for ?story&beat=n.
import { coldOpen, dawnEnd } from './beats-ends.js';

// Where the receiver waits, as an offset from its contact spot (ctx.receiver.script, metres, world axes:
// -X = the tanker's left, +Z = behind, -Y = below).
const LEFT_WING = [-26, 8, -26], PRE = [0, -3.5, 13], FAR_AHEAD = [-520, -60, -1700];
const BELOW = [-70, -80, 140], BACK_DOWN = [0, -10, 26], PEEL = [-90, -70, 160];
const HELP_AFTER = 8;    // first try only: seconds to find the controls before help can start
const FUEL = 10000;      // beat 3's offload, in about 22 s (Stage B: was 40, for the 5-6 minute run)

function* waitContact(S, ctx, learn = 0) {   // until plugged in; help comes in gently once the nozzle stops closing in
  // Owner's play-test (dead air of 20-25 s): help starts after about 5 s with no progress toward the receptacle
  // (or after a slip), never before `learn` seconds on the very first try. Help eases in over 4 s and steers the
  // nozzle home; the player can still fly it in themselves at any moment.
  const B = ctx.boom, t0 = S.t;
  let best = B.dist ?? 99, tBest = S.t;
  B.assist = 0;
  yield () => {
    if (B.dist < best - 0.4) { best = B.dist; tBest = S.t; }
    const stuck = S.t - tBest, since = S.t - t0;
    if (ctx.autoPlay || (since > learn && stuck > 5)) B.assist = Math.min(1, B.assist + (ctx.dt || 0.033) / 4);
    return B.state === 'contact';
  };
  B.assist = 0;
}

// Stage A round 3 (owner's card): a short cut outside the pod to the side angle of target frames 2 and 3, then back.
// Plugged in, so the player has nothing to fly meanwhile; back in the pod only if nothing else has cut away.
function* outsideCut(S, ctx, view, secs) {
  S.cut(view);
  yield secs;
  if (ctx.view === view) S.cut('pod');
}

export const SETUP = {

  3(S, ctx) { ctx.receiver.setJet('f15e'); S.placeRx([...LEFT_WING]); ctx.boom.lower(); S.cut('pod'); S.fade(0, 1); },
  4(S, ctx) { ctx.receiver.setJet('f15e'); S.placeRx([0, 0, 0]); ctx.boom.state = 'ready'; S.fade(0, 0.5); },
  5(S, ctx) { ctx.receiver.setJet('a10'); S.placeRx([...BELOW]); ctx.boom.stow(); S.cut('pod'); },
  0(S, ctx) { },
  6(S, ctx) {
    ctx.receiver.setJet('a10'); S.placeRx([0, 0, 0]); ctx.receiver.home.copy(ctx.receiver.home0);
    Object.assign(ctx.boom, { state: 'contact', locked: true, ext: 2.6 }); ctx.boomInput.ext = 2.6; S.cut('pod'); S.fade(0, 1);
    S.dawnTo(0.8, 1); ctx.turb = 1.2; ctx.flight.pitch = 0.02; ctx.story.storm = 1; ctx.story.flood = 1;
  },
};

export const BEATS = {
  // 1. Customers (cockpit, ~55 s). Just look.
  *1(S, ctx) {
    S.setBeat(1);
    ctx.receiver.setJet('f15e'); S.placeRx([...FAR_AHEAD]);
    S.cut('cockpit');
    const seat = { x: 0.1, y: -0.95, z: -30.15, yaw: 0, pitch: -0.055 };   // Stage B fix: level, sky over a far horizon (was -0.12: looked like diving)   // windscreen fills the frame (build thread)
    S.camMove(seat, { ...seat, z: -30.3, yaw: 0.06, pitch: -0.045 }, 32);   // slow push toward the windscreen
    S.moveRx([-150, 6, -340], 30);   // Brass 31 off to the left, climbing up to us: a jet with lights in the left windscreen (was 800 m off, unseen)
    yield 1;
    S.fade(0, 2.5);
    yield 1;
    yield S.say('1a');   // Stage B trims (5-6 minute run): 1b and 1e (the read-backs) cut
    yield S.say('1d'); yield 0.3;
    ctx.story.lightsDim = true;
    yield S.say('1f'); yield 0.5;
    yield S.say('1g'); yield S.say('1h');
    yield S.fade(1, 1.2);
  },

  // 2. Walk aft (hold, then the pod, ~40 s). One tap lowers the boom.
  *2(S, ctx) {
    S.setBeat(2);
    S.cut('hold');
    S.placeRx([...LEFT_WING]);   // Brass 31 is on the wing by the time we're in the pod
    const a = { x: 0, y: -2.1, z: -24, yaw: Math.PI, pitch: -0.05 };
    S.camMove(a, { ...a, x: 0.3, z: -14.3, pitch: -0.1 }, 13);   // stops well short of the pallet net (Mac run: it brushed it)
    yield S.fade(0, 1.2);
    yield S.say('1t'); yield S.say('1u');   // Stage B: Tusk on the radio, joking, on his way to work (heard walking aft)
    yield S.fade(1, 1.2);
    S.cut('pod');
    // Open pulled back on the whole boom station, then ease down into the couch (build thread builds to this pose).
    const pod = { x: 0, y: -1.2, z: 0, yaw: Math.PI, pitch: -0.6 };
    S.camMove({ x: 0, y: -0.95, z: -0.45, yaw: Math.PI, pitch: -0.7 }, pod, 3.2);
    S.fade(0, 1.2);
    yield 3.3;
    ctx.cam = null;
    yield S.say('2a'); yield S.say('2b');
    yield S.tap('lower');
    ctx.boom.lower();
    yield () => ctx.boom.state === 'ready';
  },

  // 3. First contact (pod, ~65 s): learn on the easy jet.
  *3(S, ctx) {
    S.setBeat(3);
    const B = ctx.boom;
    B.fuel = 0; B.fuelRate = FUEL / 15; B.canContact = false;
    S.say('3a');
    // Stage B fix (owner: he zipped in from the bottom): from the left wing he eases back and down along our left side,
    // banks gently right across behind the tail, settles, then steps up to pre-contact.
    S.flyRx([[-30, 0, 2], [-22, -6, 20], [-6, -5.5, 18], PRE], 11);
    yield 11;
    yield 0.6;
    const contacts0 = B.contacts, disc0 = B.disconnects, tCleared = S.t;
    yield S.say('3c');
    S.moveRx([0, 0, 0], 5);
    B.canContact = true;
    S.hint('steer', 9);
    let first = true;
    S.spawn((function* () {   // "Ten feet. Five. Hold there." as the nozzle closes in (once)
      yield () => (B.dist < 3.2 && B.state !== 'contact') || B.contacts > contacts0;
      if (B.contacts === contacts0) S.say('3d');
    })());
    while (B.fuel < FUEL) {
      yield* waitContact(S, ctx, first ? HELP_AFTER : 0);
      yield S.say('3e');
      if (first) { S.spawn(outsideCut(S, ctx, 'side', 4)); yield S.say('3f'); yield S.say('3g'); first = false; }   // round 3: frame 2
      yield () => B.state !== 'contact' || B.fuel >= FUEL;
      if (B.state !== 'contact') { yield 0.6; yield S.say('3x'); }   // slipped out: he drops back, try again
    }
    B.fuelRate = 0;   // the count stops at 10,000 while he says so
    ctx.story.passed.brass = B.fuel;
    yield S.say('3h');
    B.release();
    ctx.story.clean = B.contacts - contacts0 === 1 && B.disconnects - disc0 <= 1 && S.t - tCleared < 60;
    B.canContact = false;
    yield 0.8;
  },

  // 4. Falling away (outside, ~11 s). Stage B fix (owner, twice: the replay from inside Brass 31 was a close-up of
  // the boom and tail, cut off like being inside the jet): an outside shot from under our left wing, the F-15E
  // dropping back and down off the boom (he moves to the right wing off-screen).
  *4(S, ctx) {
    S.setBeat(4);
    S.cut('falloff');
    const f = { x: -25, y: -6, z: -4, yaw: -2.356, pitch: -0.09 };
    S.camMove(f, { ...f, yaw: -2.5, pitch: -0.13 }, 11);   // pans a little to follow him
    S.flyRx([[0, -3, 7], [2, -6, 20], [6, -8, 34]], 11);   // back and down, clear of the boom (to the right wing off-screen)
    yield 1.5;
    yield S.say('3i');
    yield S.say(ctx.story.clean !== false ? '4a' : '4b');
    yield 1.2;
    ctx.cam = null;
  },

  // 5. The leaker (pod, ~95 s): turbulence, scripted breakaway, toggles locked, drag him home.
  *5(S, ctx) {
    S.setBeat(5);
    const B = ctx.boom, R = ctx.receiver;
    S.cut('pod');
    S.fade(0, 0.4);
    B.release(); B.stow(); B.canContact = false; B.fuel = 0; B.fuelRate = 60;
    R.setJet('a10'); S.placeRx(BELOW);
    yield S.say('5a');
    S.flight({ bank: -0.3, climb: -6 }, 6);   // banks hard and starts down; the peaks tilt and come up
    yield S.say('5b');   // Stage B: 5c (Brass off to the right) and 5d cut
    B.lower();   // boom back down while we descend to him
    const st = ctx.story;
    st.flood = 0;
    S.tween(12, (k) => { st.storm = k; });   // Stage B: down into the storm
    S.flight({ bank: 0, climb: 0 }, 7);
    S.turb(1.6, 10);
    S.flyRx([[-40, -45, 95], [-14, -14, 40], [0, -7, 22], PRE], 15);   // out of the dark from behind and below on the left, banking in; only his lights and the lightning show him
    S.dawnTo(0.75, 110);
    yield 4;
    yield S.say('5e');
    st.rxFuel = 430;   // his fuel on the pod's RCVR readout: drains, fills a little plugged in (it pours back out), fills once locked
    S.spawn((function* () {
      yield () => {
        if (st.rxFuel == null) return true;
        const flow = B.locked && B.state === 'contact' ? 24 : B.state === 'contact' ? 5 : st.rxFuel > 160 ? -4 : -1;
        st.rxFuel = Math.max(90, Math.min(2400, st.rxFuel + flow * (ctx.dt || 0.033)));
        return false;
      };
    })());
    // The reveal: one tap, the floodlight comes on (a flicker), lightning, and you see the wing.
    yield S.tap('flood');
    S.tween(0.5, (k) => { st.flood = k < 0.3 ? 0.6 : k < 0.45 ? 0.1 : k; });
    yield 0.6;
    st.strike = true;
    yield S.say('5z');   // Stage B: 5f cut
    yield () => B.state === 'ready';
    yield S.say('5g');
    S.moveRx([0, 0, 0], 6);
    S.turb(2.5, 6);   // Stage B: 5h, 5i cut
    yield 2;
    // The breakaway: when the nozzle gets close, or after a while, whatever the player does.
    const t0 = S.t;
    yield () => B.dist < 2.6 || S.t - t0 > 9;
    S.bump(0.9);
    S.moveRx([0, 3, 3], 0.6);   // a gust shoves him up at us
    yield 0.5;
    S.say('5j');
    B.breakaway();
    ctx.story.pdlFlash = true;
    S.flight({ climb: 7, pitch: 0.05 }, 3);
    S.moveRx(BACK_DOWN, 3);   // a breakaway is fast: straight back and down
    yield 3.5;
    ctx.story.pdlFlash = false;
    S.flight({ climb: 0, pitch: 0 }, 5);
    yield 1;   // a breath of silence
    yield S.say('5k');
    S.moveRx(PRE, 5);
    yield S.say('5v');   // Stage B: the fear, then trusting your voice
    yield S.say('5w');
    yield S.say('5y');
    yield S.say('5l');
    S.moveRx([0, 0, 0], 5);
    B.canContact = true;
    // The fuel race (owner's pick): his fuel drains on the pod's RCVR readout; two gusts throw him out of the
    // envelope and the boom pops free; you plug him back in each time (help after ~5 s). It can't be lost.
    for (let k = 0; ; k++) {
      yield* waitContact(S, ctx);
      if (k === 0) { S.spawn(outsideCut(S, ctx, 'reveal', 4.5)); yield S.say('5n'); yield 1.5; }
      else if (k === 1) { yield S.say('5o'); yield 0.6; }
      else break;
      S.turb(2.8, 3); S.bump(0.9);
      S.moveRx(k === 0 ? [1.8, -2.8, 2.6] : [-2, 2.4, -1.8], 0.5);   // the gust: out of the envelope, the boom pops out
      const tg = S.t;
      yield () => B.state !== 'contact' || S.t - tg > 1.2;
      B.release();   // if the gust left him just inside the limits, the latch lets go anyway
      yield 0.4; yield S.say('3x');
      S.moveRx([0, 0, 0], 3); S.turb(2.2, 4);
    }
    B.locked = true;   // from here he can't fall out (the toggles get locked in the lines below; no gap to slip)
    yield S.say('5p');
    yield S.say('5q');
    S.flight({ pitch: 0.025 }, 6);   // flaps 20: slow, nose high (Stage B: 5r cut)
    yield 2;
    yield S.say('5s');
    yield S.say('5t');
    yield 0.6;
    yield S.say('5u');
    yield 1;   // the long hold: wind, the first grey light
  },

  // 0. Cold open and 6. Dawn and the ending: beats-ends.js (Stage B).
  *0(S, ctx) { yield* coldOpen(S, ctx); },
  *6(S, ctx) { yield* dawnEnd(S, ctx); },
};
