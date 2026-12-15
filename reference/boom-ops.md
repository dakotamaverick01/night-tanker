# KC-135 boom operation

## The pod
- A small bubble under the tail, the "boom pod". **Three couches; the boom operator lies prone on the middle
  one**, an instructor or observer on either side. [good] (photorecon.net, 128th ARW ride-along)
- Lies flat on the stomach, with an adjustable **chin rest** propping up the head. [good] (af.mil, "Boom uses
  steady hand")
- Looks out through the rear window; a **sighting door** in the pod floor is opened for a better view of the
  receiver. Listed as required refuelling equipment along with the floodlight and nozzle light. [solid/good]
  (AFMAN 11-2KC-135V3 Table 4.14; photorecon)
- The boom is flown by **a pair of hydraulic "ruddevators"** (small V-wings on the boom) that swing it up/down
  and side to side; a telescope slides the nozzle in and out. [good] (photorecon; DVIDS 9133389 caption)
- Feel: "mushy and a bit delayed"; the telescope "hisses when it moves". Engines so loud "you could talk over
  the engine noise, if you screamed". [good] (Air & Space "Eyewitness: Inflight Refueling")
- Pod lighting changed around 2007–08 tests: night-vision-friendly LED floods in the boom compartment.
  [solid] (af.mil, Night vision initiative, Aug 2008)

## The boom operator's panel (KC-135)
Source: airrefuelingarchive.wordpress.com "KC-135 Boom Operator Panel" (photo with labels). [good]
- **Boom position gauges** at the top: green arcs = refuelling envelope, red marks = limits.
- Signal system lamps: **blue READY**, **green CONTACT** (fuel can flow), **orange DISCONNECT**.
- Buttons: TEST CONTACT, RESET READY, PUSH TO TEST (nozzle coil: OPEN / GOOD / SHORTED).
- Switch: **TLSCP AT DISCONNECT – AUTO / MANUAL** (telescope retracts by itself on a disconnect, or not).
- Rheostats: PILOT DIRECTOR LIGHTS (4: elevation background and letters, telescope background, elevation
  position, telescope position), NACELLE ILLUMINATION, A/R FLOODLIGHT, BOOM NOZZLE, UNDER BODY, UNDER WING.
- BOOM MARKER on/off: **ultraviolet fluorescent lights** in the boom that make its markings glow.

## Envelope (where the boom may be while in contact)
Angles are measured down from the tanker's level line.

| Figure | Elevation (down) | Sideways | Telescope | Source |
| --- | --- | --- | --- | --- |
| Contact envelope (minimum) | 25°–35° | ±8° | ≥ 6 ft of travel | [solid] ARSAG Boom/Receptacle Guide 2017, Table 12.2.1.1 |
| Disconnect envelope (minimum) | 20°–40° | ±15° | ≥ 12 ft 3 in travel | [solid] same |
| KC-135 limits, receiver's view | 20°–35° | ±10° | 6–18 ft | [good] C-141 Dash-2 air refuelling supplement (robrobinette.com) |
| Nominal trail | 30° | 0° | — | [solid] ARSAG §9.1.1 |
| Mechanical range | stowed to 50° | ±30° | — | [solid] ARSAG §9.1.1 |

- KC-135 "intermediate fly-up" (boom pulled up out of the way) near 34.5°; boom pull-out at 38° or lower
  counts as an inadvertent disconnect. [good] (C-141 supplement)
- **Automatic disconnect** fires when the receiver drives the boom past the limits while the signal system is
  in NORMAL. [good] (panel page) In tanker manual operation the limit switches do **not** work; the boom
  operator and pilot watch the envelope themselves. [weak] (study cards)
- Fuel rate: up to about **6,000 lb/min**, about 1,000 lb/min to a fighter, ~2,000 lb/min to a C-17.
  [good] (photorecon) "More than 970 gallons per minute." [good] (afrc.af.mil "The business of the boom")

**Game:** current `boom.js` `ENV` (20–40°, ±15°) = disconnect envelope. Suggest a green zone of 25–35° / ±8°
and HOME at 30°. Telescope travel of about 18 ft (5.5 m) is right.

## Pilot director lights (PDLs)
- Two rows of lights on the belly **just forward of the wing leading edge**: **left row = elevation (up/down)**,
  **right row = telescope (fore/aft)**. [solid] (patent US5904729 background)
- Elevation row has lit letters **U** (up) and **D** (down) at its ends; telescope row **F** (forward) and
  **A** (aft). A **red arrowhead** lights near a letter when the receiver nears that limit, a **green arrowhead**
  as it approaches the ideal, **two green bars** = in position. [good] (photorecon)
- KC-135 PDLs have no yellow (the KC-10's do). They are dim; receivers ask for full brightness by day. [weak]
  (DCS forum, self-described KC-135 receiver instructor)
- Before contact the boom operator drives them by hand as commands; once in contact they work automatically
  from the boom's position. [solid] (US5904729)
- Red steady = big correction, red flashing = small correction. [weak] (study cards)
- Receiver uses them to stop: "When they stop flashing, you are in position." [good] (fightersweep.com, F-15)
- **PDLs flash = breakaway.** [good] (C-141 supplement)

## Night lighting outside
- Tail-mounted **A/R floodlight** shining on the receiver; **nozzle light**; **underbody** lights on the inboard
  engine pylons lighting the belly; **underwing** lights on the aft fuselage lighting the wings; nacelle lights;
  UV boom markers. [good] (panel page)
- During refuelling: top strobe OFF, bottom strobe RED. [good] (C-141 supplement)
- Around 2009 the exterior lights were **not night-vision compatible**: receiver pilots took their goggles off to
  refuel. (An LED fix was being demonstrated in 2007–08.) [solid] (af.mil, Aug 2008)
- At night, dark receivers make distance hard: "the boom operator's depth perception often fails". [good] (Air & Space)

## Disconnects
- **Normal**: boom operator or receiver presses disconnect; the toggles (latches) release; a valve shuts the fuel.
  [good] (photorecon)
- **Automatic**: receiver goes past the limits. [good]
- **Controlled tension**: receiver backs off gently to pull the nozzle out, a last resort. Ends refuelling for that
  receiver unless it's a fuel emergency. [good/weak] (C-141 supplement; study cards)
- **Brute force**: pulled out by force, last resort; ends refuelling. [good]
- **Toggles locked / override**: the latches are held shut and only a deliberate action releases them. In
  override mode "the receiver pilot must initiate all disconnects". [good] (C-141 supplement) This is how the
  F-111 was towed (receivers.md).
- Pressure disconnect if fuel pressure exceeds 60–65 psi for 3–5 s. [solid] (ARSAG §10.5.1)

## Breakaway (emergency separation)
- Triggers: excessive closure, closure overrun, engine failure, tanker autopilot trouble. [good]
- Call: **"*Tanker callsign*, breakaway, breakaway, breakaway."** Tanker turns on the lower rotating beacon and
  **flashes the PDLs**. Receiver: disconnect, throttles idle, descend (500 ft if several receivers), keep the
  tanker in sight until well clear. [good] (C-141 supplement)
- Tanker climbs away at power. [good] (Air & Space: "breakoff, breakoff, breakoff", tanker climbs at full throttle)
