// Stage B (AAA plan): the cold open (beat 0) and the dawn and ending (beat 6), split from beats.js to keep files small.
// Beat 0: black, Tusk's mayday; lightning shows him alone in the storm, fuel streaming; smash to the title; "Two hours
// earlier"; the tanker crossing the moon. Beat 6: out of the storm into the sunrise, the two jets locked together, the
// player slides the nozzle out, Tusk turns his helmet up and raises a hand, rocks his wings and peels off for home; the
// camera pulls back from ahead of the tanker into the sun, cut to black, the last radio line, the title, the end card.
const BACK_DOWN = [0, -10, 26], PEEL = [-90, -70, 160];

export function* coldOpen(S, ctx) {
  S.setBeat(0);
  const R = ctx.receiver, st = ctx.story;
  R.setJet('a10'); R.script.set(0, -60, 120); ctx.boom.stow();
  st.storm = 1; st.flood = 0.25; ctx.turb = 1.4;
  S.cut('limp');
  const a = { x: -11, y: 3.2, z: 10, yaw: -0.86, pitch: -0.2 };   // the whole jet in frame, tail included
  S.camMove(a, { x: -9.6, y: 2.8, z: 8.6, yaw: -0.88, pitch: -0.19 }, 22);   // slow push in on him
  yield 1;
  yield S.say('0a');               // over black
  st.strike = true;                // the first flash shows him
  S.fade(0, 0.3);
  yield 0.6;
  yield S.say('0b');
  st.strike = true;
  yield S.say('0c');
  yield 0.6;
  S.fade(1, 0.06);                 // smash to black
  yield 0.5;
  st.storm = 0; st.flood = 0; ctx.turb = 0.4; ctx.cam = null;
  yield S.title(3);
  yield 0.8;
  S.card('TWO HOURS EARLIER', 2.2);
  yield 2.9;
  S.cut('moon');                   // the tanker crossing the moon
  const m = { x: 330, y: -34, z: 2, yaw: Math.PI / 2, pitch: 0.082 };
  S.camMove(m, { ...m, yaw: Math.PI / 2 + 0.005, pitch: 0.084 }, 7.5);
  S.fade(0, 1.6);
  yield 1.2;
  S.caption('Over the Hindu Kush · 2009', 4.5);
  yield 5;
  yield S.fade(1, 1.2);
  ctx.cam = null;
}

export function* dawnEnd(S, ctx) {
  S.setBeat(6);
  const B = ctx.boom, R = ctx.receiver, st = ctx.story;
  S.dawnTo(1, 30);
  S.turb(0.8, 8);
  const s0 = st.storm;
  S.tween(8, (k) => { st.storm = s0 * (1 - k); });   // climbing out of the storm into clear air
  yield 3;
  // The two jets locked together at sunrise (target frame 4), then back to the pod to let him go.
  yield S.fade(1, 0.5);
  S.cut('sunrise');
  S.fade(0, 0.8);
  yield S.say('6a');
  yield 1.2;
  S.cut('pod');
  yield S.say('6b');
  B.locked = false;
  S.hint('out', 10);
  const t0 = S.t;
  yield () => { if (S.t - t0 > (ctx.autoPlay ? 2 : 20)) B.release(); return B.state !== 'contact'; };
  S.hideHint();
  st.passed.tusk = B.fuel;
  S.moveRx(BACK_DOWN, 4);
  yield 1;
  yield S.say('6c');
  B.stow();
  // Story-run fix: the close hand-raise shot was cut (his hand never read against the dark canopy). He says
  // goodbye the pilot's way instead: from ahead of the tanker into the sunrise he rocks his wings, then peels off
  // down and away while the camera slowly pulls back; the sun swells to fill the frame, then black.
  yield S.fade(1, 0.6);
  ctx.cam = null;
  S.cut('sunrise');
  const a = { x: 80, y: 0, z: 30, yaw: Math.PI / 2 - 0.12, pitch: -0.1 };   // wide enough for both jets
  S.camMove(a, { x: 110, y: 10, z: 40, yaw: Math.PI / 2 - 0.1, pitch: -0.12 }, 18);
  S.fade(0, 0.8);
  yield 0.6;
  S.tween(3, (k) => { R.roll = Math.sin(k * Math.PI * 4) * 0.35 * (1 - k); });
  yield S.say('6f');
  yield S.say('6d');
  S.flyRx([[-14, -16, 40], [-45, -40, 95], PEEL], 12);   // a gentle left turn down and away, banked
  yield 2;
  yield S.say('6e');
  yield 3;
  yield S.fade(1, 2.6, '#ffd9a6');   // the sun fills the frame
  S.fade(1, 0.05, '#000');           // cut to black
  yield 1.2;
  yield S.say('6g');
  yield 0.8;
  yield S.title(4.5);
  ctx.cam = null;
  S.end();
}
