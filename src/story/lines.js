// Every spoken line of the run, from reference/script/SHOT-LIST.md (approved 15 Dec), as data.
// id = the voice file: assets/voices/<id>.m4a (tools/voices.py makes them; swap voices there, nothing else changes).
// kind: 'radio' (tinny, static), 'intercom' (crew, warmer), 'boom' (through the boom: cleanest), 'jet' (the
// F-15E's own intercom). A line with no voice file still plays as a subtitle, timed by its length.
export const WHO = { pilot: 'Pilot', copilot: 'Copilot', boom: 'Boom', warden: 'Warden', brass: 'Brass 31', tusk: 'Tusk 45' };

export const LINES = {
  // 1. Customers
  '1a': ['warden', 'radio', 'Lantern five-one, Warden. Your receivers, Brass three-one, flight of two, two-seven-zero for thirty, climbing two-two thousand.'],
  '1b': ['pilot', 'radio', 'Lantern five-one.'],
  '1c': ['brass', 'radio', 'Lantern five-one, Brass three-one, two-ship, level two-two thousand, on time. Looking for one-zero-point-zero each.'],
  '1d': ['pilot', 'radio', 'Brass three-one, Lantern, visual. Cleared to the left wing. Check nose cold and switches safe.'],
  '1e': ['brass', 'radio', 'Brass three-one, nose cold, switches safe.'],
  '1f': ['copilot', 'intercom', 'Lights to dim.'],
  '1g': ['pilot', 'intercom', 'Boom, pilot. Customers on the left wing. Head on back.'],
  '1h': ['boom', 'intercom', 'Pilot, boom. On my way.'],
  // 2. Walk aft
  '2a': ['boom', 'intercom', 'Pilot, boom. In the pod.'],
  '2b': ['pilot', 'intercom', 'Copy. Cleared to lower the boom.'],
  '2c': ['boom', 'intercom', 'Boom down. Ready.'],
  // 3. First contact
  '3a': ['boom', 'radio', 'Brass three-one, cleared to precontact.'],
  '3b': ['brass', 'radio', 'Three-one, stabilised pre-contact.'],
  '3c': ['boom', 'radio', 'Cleared contact.'],
  '3d': ['boom', 'radio', 'Ten feet. Five. Hold there.'],
  '3e': ['boom', 'radio', 'Contact.'],
  '3f': ['brass', 'boom', 'Three-one, contact. Taking gas.'],
  '3g': ['pilot', 'intercom', 'Nice and easy, boom.'],
  '3h': ['boom', 'radio', 'Brass three-one, one-zero-point-zero offloaded. Disconnect. Cleared to the right wing.'],
  '3i': ['brass', 'boom', 'Three-one, thanks for the gas.'],
  '3x': ['boom', 'radio', 'Disconnect. Back to precontact.'],   // if you slip out (beats 3 and 5)
  // 4. The other side (the replay reuses 3c and 3e)
  '4a': ['brass', 'jet', 'Nice boom tonight.'],
  '4b': ['brass', 'jet', 'Took us a couple of tries.'],
  '4c': ['warden', 'radio', 'Lantern five-one, Warden. Priority traffic.'],
  // 5. The leaker
  '5a': ['warden', 'radio', 'Lantern five-one, Warden. Tusk four-five, single A-10, battle damage, leaking fuel, below bingo. Your one-three-zero for forty, one-eight thousand. Can you go to him?'],
  '5b': ['pilot', 'radio', "Lantern's on the way."],
  '5c': ['brass', 'radio', 'Brass flight off to the right. Thanks, Lantern. Go get him.'],
  '5d': ['pilot', 'intercom', "Boom, pilot. We've got a leaker. Descending to him now."],
  '5e': ['tusk', 'radio', 'Lantern, Tusk four-five. Visual. Streaming gas from the left wing. Four hundred pounds.'],
  '5f': ['pilot', 'intercom', 'Everybody keep your heads up on this one.'],
  '5g': ['boom', 'radio', 'Tusk four-five, cleared direct pre-contact. Cleared contact.'],
  '5h': ['copilot', 'intercom', 'Ridge line ahead. Light to moderate chop.'],
  '5i': ['boom', 'radio', "Tusk, hold your position. I'll make the contact."],
  '5j': ['boom', 'radio', 'Lantern, breakaway, breakaway, breakaway!'],
  '5k': ['tusk', 'radio', "Tusk's clear. Sorry. She wants to fly sideways."],
  '5l': ['boom', 'radio', 'Back to pre-contact. Cleared contact when ready.'],
  '5m': ['boom', 'radio', 'Contact.'],
  '5n': ['tusk', 'boom', "Contact. Oh, that's good."],
  '5o': ['boom', 'intercom', "Pilot, boom. He's pouring it straight back out. Left wing."],
  '5p': ['pilot', 'intercom', "Then we don't let go. Lock the toggles. We're taking him home."],
  '5q': ['boom', 'boom', "Toggles locked. Tusk, you're on a leash now. Just ride."],
  '5r': ['copilot', 'intercom', 'Flaps two-zero. Speed coming back.'],
  '5s': ['boom', 'boom', 'How are things going down there?'],
  '5t': ['tusk', 'boom', "Engines are fine. That's about all that is."],
  '5u': ['pilot', 'intercom', "He's got nobody else up here tonight. Hold him, boom."],
  // 6. Dawn
  '6a': ['tusk', 'radio', 'Lantern, Tusk. Field in sight. I can make it from here.'],
  '6b': ['boom', 'boom', 'Unlocking toggles. Tusk, cleared to disconnect.'],
  '6c': ['tusk', 'radio', "Tusk's off. Thanks, Lantern. That's a save."],
  '6d': ['boom', 'intercom', "Pilot, boom. Receiver clear. Boom's stowed."],
  '6e': ['pilot', 'intercom', "Nice work, boom. Let's go home."],
};

// On-screen hints (small, fade by themselves).
export const HINTS = {
  lower: 'Tap to lower the boom',
  steer: 'Left thumb: steer. Right thumb: slide the nozzle in.',
  out: 'Slide the nozzle out.',
};
