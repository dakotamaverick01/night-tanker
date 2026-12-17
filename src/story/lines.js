// Every spoken line of the run, from reference/script/SHOT-LIST.md (approved 15 Dec), as data. Stage B (AAA plan): the cold
// open (0x), Tusk's arc (1t-1v, 5v-5z, 6f) and the last radio line (6g).
// id = the voice file: assets/voices/<id>.m4a (tools/voices.py makes them; swap voices there, nothing else changes).
// kind: 'radio' (tinny, static), 'intercom' (crew, warmer), 'boom' (through the boom: cleanest), 'jet' (the
// F-15E's own intercom). A line with no voice file still plays as a subtitle, timed by its length.
export const WHO = { pilot: 'Pilot', copilot: 'Copilot', boom: 'Boom', warden: 'Warden', brass: 'Brass 31', tusk: 'Tusk 45' };

export const LINES = {
  // 0. Cold open (black, then Tusk alone in the storm)
  '0a': ['tusk', 'radio', "Mayday, mayday. Tusk four-five, I'm hit. Losing gas fast."],
  '0b': ['warden', 'radio', 'Tusk four-five, Warden. Say fuel state.'],
  '0c': ['tusk', 'radio', "Eight hundred pounds. I can't make it home. Anybody up here with gas?"],
  // 1. Customers
  '1a': ['warden', 'radio', 'Lantern five-one, Warden. Brass three-one, flight of two, your two-seven-zero for thirty, climbing.'],
  '1c': ['brass', 'radio', 'Lantern, Brass three-one, two-ship, on time. Ten thousand pounds each.'],
  '1d': ['pilot', 'radio', 'Brass three-one, Lantern, visual. Cleared to the left wing. Check nose cold and switches safe.'],
  '1t': ['tusk', 'radio', 'Brass, Tusk four-five, pushing south. You boys leave any gas for the slow movers?'],
  '1u': ['brass', 'radio', "Tusk, Brass. Plenty. Bring a book, it's a long night."],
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
  '3h': ['boom', 'radio', 'Brass three-one, offload complete. Disconnect. Cleared to the right wing.'],
  '3i': ['brass', 'radio', 'Three-one, thanks for the gas.'],
  '3x': ['boom', 'radio', 'Disconnect. Back to precontact.'],   // if you slip out (beats 3 and 5)
  // 4. Falling away (Stage B: the replay from inside Brass 31 and 4c cut)
  '4a': ['brass', 'jet', 'Nice boom tonight.'],
  '4b': ['brass', 'jet', 'Took us a couple of tries.'],
  // 5. The leaker
  '5a': ['warden', 'radio', 'Lantern five-one, Warden. Priority. Tusk four-five, battle damage, leaking fuel. Your one-three-zero for forty. Can you go to him?'],
  '5b': ['pilot', 'radio', "Lantern's on the way."],
  '5e': ['tusk', 'radio', 'Lantern, Tusk. Visual. Streaming gas from the left wing.'],
  '5z': ['boom', 'intercom', 'Pilot, boom. Got him in the light. His left wing is torn wide open.'],
  '5g': ['boom', 'radio', 'Tusk four-five, cleared direct pre-contact. Cleared contact.'],
  '5j': ['boom', 'radio', 'Lantern, breakaway, breakaway, breakaway!'],
  '5k': ['tusk', 'radio', "Tusk's clear. Sorry. She wants to fly sideways."],
  '5v': ['tusk', 'radio', "Lantern, three hundred pounds. I can't hold her in this."],
  '5w': ['boom', 'radio', "Tusk, boom. Listen to my voice. Fly the lights. I'll come to you."],
  '5y': ['tusk', 'radio', 'Okay. Talk me in.'],
  '5l': ['boom', 'radio', 'Back to pre-contact. Cleared contact when ready.'],
  '5n': ['tusk', 'boom', "Contact. Oh, that's good."],
  '5o': ['boom', 'intercom', "Pilot, boom. He's pouring it straight back out. Left wing."],
  '5p': ['pilot', 'intercom', "Then we don't let go. Lock the toggles. We're taking him home."],
  '5q': ['boom', 'boom', "Toggles locked. Tusk, you're on a leash now. Just ride."],
  '5s': ['boom', 'boom', 'How are things going down there?'],
  '5t': ['tusk', 'boom', "Engines are fine. That's about all that is."],
  '5u': ['pilot', 'intercom', "He's got nobody else up here tonight. Hold him, boom."],
  // 6. Dawn
  '6a': ['tusk', 'radio', 'Lantern, Tusk. Field in sight. I can make it from here.'],
  '6b': ['boom', 'boom', 'Unlocking toggles. Tusk, cleared to disconnect.'],
  '6c': ['tusk', 'radio', "Tusk's off. Thanks, Lantern. That's a save."],
  '6f': ['tusk', 'radio', 'Buy you a beer at home plate, boom.'],
  '6d': ['boom', 'intercom', "Pilot, boom. Receiver clear. Boom's stowed."],
  '6e': ['pilot', 'intercom', "Nice work, boom. Let's go home."],
  '6g': ['warden', 'radio', 'Lantern five-one, Warden. Tusk four-five is on the ground.'],
};

// On-screen hints (small, fade by themselves). Worded for the device: thumbs on a phone, mouse and keys on a computer.
const TOUCH = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
const tap = TOUCH ? 'Tap' : 'Click';
export const HINTS = {
  lower: `${tap} to lower the boom`,
  flood: `${tap}: floodlight on`,
  steer: TOUCH ? 'Left thumb: steer. Right thumb: slide the nozzle in.' : 'Drag left half or arrow keys: steer. Drag right half or E: nozzle in.',
  out: TOUCH ? 'Slide the nozzle out.' : 'Drag right half down or Q: nozzle out.',
};
