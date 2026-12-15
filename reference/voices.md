# Night Tanker voices (test 1, 15 Dec 2026)

Listen and pick on the phone: `reference/voices.html` (A / B / Neither per person, then Copy).

- **Voices**: Kokoro-82M, an open-source text-to-speech model. Licence Apache-2.0 (checked on its
  Hugging Face model page, hexgrad/Kokoro-82M). Run by Claude on its cloud machine through the
  kokoro-onnx package (model files from its GitHub release `model-files-v1.0`). No credits, no account.
  Credit line for the end card (polite, not required): "Voices: Kokoro (hexgrad)".
- **Lines**: from `reference/script/SHOT-LIST.md` (draft 2).
- **Radio sound**: band-limited 380–3,200 Hz, squashed, lightly distorted, Freesound static
  (`fs-753584`, CC0) under each call and a squelch tail (`fs-760245`, CC0) after it.
  **Intercom**: wider and warmer, no static. **Through the boom**: cleanest.
  Every clip sits on real boom-pod roar (`dvids-pod-sunset-2025`, public domain) at low level.
- **Limits**: Kokoro reads lines evenly; it can't be told "strained" or "relieved". Strain for Tusk 45
  would come from speed, pauses and the radio mix. If a role needs real acting, that one role could
  move to another tool later.

| Person | A | B |
| --- | --- | --- |
| Pilot | am_michael | am_onyx |
| Copilot | am_liam | am_echo |
| Boom | am_eric | af_sarah |
| Warden | af_nicole | am_adam |
| Brass 31 | am_puck | am_fenrir |
| Tusk 45 | am_adam | am_echo |

# Test 2 (15 Dec 2026): `reference/voices2.html`
Owner verdict on test 1: "all pretty bad", tones far too even. Test 2 changes:
- **Chatterbox** (Resemble AI, MIT licence, `chatterbox-tts` 0.1.7) with an emotion setting per person,
  run by Claude on CPU. Each person's timbre comes from a Kokoro reference clip (Claude-made, so no real
  person's voice is copied). Chatterbox adds an inaudible watermark (Perth) to its output.
- One voice per person: Pilot am_michael, Copilot am_liam, Boom am_eric, Warden af_nicole,
  Brass 31 am_puck, Tusk 45 am_adam.
- Much rougher radio: A = hard (500–2,700 Hz, heavy squash, clipping, light bit-crush, key click + squelch,
  louder static); B = beat-up (narrower, harder, more static, random dropouts).
- Scripts: `tools/voice2/` (`cbgen.py` in a venv with chatterbox-tts, then `vox2.py`). Needs setuptools<81.
