# Research dossier: KC-135 boom operation, around 2009

Public sources only, read in December 2026. Every number has its source next to it.
Confidence marks: **[solid]** official or engineering document, **[good]** first-hand account or official
article, **[weak]** forum or study-card memory, use only for flavour.

| File | What's in it |
| --- | --- |
| [boom-ops.md](boom-ops.md) | The pod, the panel, the boom's limits, the director lights, night lights, disconnects, breakaway |
| [calls.md](calls.md) | The sequence of a refuelling and the real words said on radio and intercom |
| [receivers.md](receivers.md) | F-15E and A-10 specifics, the real "towed home" precedent, Afghanistan 2009 context |
| [photos.md](photos.md) | Checked public-domain photo and video references (DVIDS) |

## In plain words: what the game should take from this

1. **Our boom limits are already right.** `src/scene/boom.js` uses 20–40° down and ±15° sideways as the
   disconnect box. That matches the engineering guide's KC-135-class *disconnect* envelope exactly
   (20–40°, ±15°). Make the comfortable "green" zone the *contact* envelope inside it: 25–35° down,
   ±8° sideways, and a 30° "sweet spot" (the boom's normal trail angle). See boom-ops.md.
2. **The A-10 drag really happened (with an F-111, Vietnam).** The boom operator saw fuel pouring back out of
   the damaged jet, **locked the toggles** (the latches that grip the nozzle) so it couldn't fall off, and the
   tanker dragged it home, feeding it, until near its base. This is our beat 5 almost exactly.
   Locking the toggles also switches off the automatic safety disconnects, so *the player* has to hold the
   boom inside the limits by hand. That is the dramatic reason the A-10 scene is harder. See receivers.md.
3. **The A-10 is the awkward one, in the right way.** Its receptacle is in the nose, right in front of the
   pilot, so the pilot can see the boom coming and tends to flinch away 2–3 feet short. The KC-135 has to slow
   down with flaps for it. The F-15E (receptacle on the left wing root, flies a little right of centre) is the
   easy first contact. Both fit the story order as written.
4. **Once plugged in, boom and pilot can talk on a private intercom through the boom itself.** Perfect for
   quiet lines with the A-10 pilot during the drag, without radio chatter.
5. **Night look (from the real lighting panel):** two rows of director lights under the belly (left row
   up/down with letters U and D, right row in/out with F and A, red at the ends, green in the middle), a floodlight
   on the tail shining down on the receiver, a nozzle light, lights on the engine pylons lighting the belly, and
   ultraviolet tubes that make the boom's markings glow. Red bottom strobe. Pod panel lamps: blue READY, green
   CONTACT, orange DISCONNECT.
6. **Breakaway** is called three times ("*Callsign*, breakaway, breakaway, breakaway"), the director lights flash
   and a beacon comes on; the receiver drops back and down, the tanker climbs away. Good for a scripted scare,
   never a fail.

## Gaps and cautions

- The KC-135 boom operator's own manual (T.O. 1C-135(K)-2) and the KC-135 operations manual chapter on air
  refuelling are not publicly readable; the open AFMAN 11-2KC-135V3 (2019) skips the refuelling detail.
  Envelope numbers below come from an industry engineering guide (ARSAG, 2017) and a C-141 receiver supplement.
- Exactly which hand works which control in the pod is not confirmed by any source read; the common
  description is a control stick for the boom's angle and a separate control for the telescope.
- Some calls (see calls.md) are standard terms seen in several places but not in one official script.
