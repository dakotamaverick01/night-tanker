# Credits

Every outside file in `assets/` gets one line: file | source URL | author | licence.
Only CC0, public domain (US government works) or CC-BY with credit. No game or film rips.

| File | Source | Author | Licence |
| --- | --- | --- | --- |
| `jets/kc135.glb`, `jets/f15e.glb`, `jets/a10.glb` | Made for this project in Meshy (image-to-3D from the project's own Meshy stills), trimmed by `tools/jets.mjs` | the project owner's Meshy account | Meshy paid-plan output, owned by the project |
| `terrain/hindukush.bin` | Built by `tools/dem.py` from Terrain Tiles on AWS Open Data (https://registry.opendata.aws/terrain-tiles/), mainly SRTM | NASA/USGS SRTM and other public sources, via Mapzen/Tilezen | Public domain / open data; attribution: "Terrain Tiles, Mapzen and contributors" |
- `assets/terrain/near-shade.webp` and `far-shade.webp`: baked by `tools/sat.py` and `tools/sat_far.py` (JPG out, converted to WebP to load faster). Snow cover from Copernicus Sentinel-2 data (2022), processed by ESA, via AWS Open Data "Sentinel-2 Cloud-Optimized GeoTIFFs" (https://registry.opendata.aws/sentinel-2-l2a-cogs/), free and open licence (attribution: "Contains modified Copernicus Sentinel data 2022"). Heights: Terrain Tiles on AWS Open Data (as above).
- `assets/voices/*.m4a`: stand-in story voices, one file per line, made by `tools/voices.py` with Kokoro-82M (hexgrad, Apache-2.0) via kokoro-onnx; radio static, key click and squelch from Freesound CC0 clips fs-753584, fs-524205, fs-760245 (see reference/sounds.md). To be swapped for the owner's voice picks.
- `assets/sky/moon.jpg`: the Moon's near side, from "Moon nearside LRO 5000.jpg" (https://commons.wikimedia.org/wiki/File:Moon_nearside_LRO_5000.jpg), NASA / GSFC / Arizona State University (Lunar Reconnaissance Orbiter), public domain. Cropped and resized.
- `assets/props/old_military_crate.glb`, `ammo_box.glb`, `metal_jerrycan_green.glb`, `medical_box.glb`, `industrial_pipe_lamp.glb`, `metal_toolbox.glb`: Poly Haven (https://polyhaven.com/models), authors Jack Mava, DanKit, Ulan Cabanilla, Mateusz Sadek; CC0. Squeezed by `tools/props.mjs`.
- `assets/sky/matte-*.webp`: painted by `tools/matte.py` from the same Terrain Tiles heights and Copernicus Sentinel-2 snow as the terrain (attributions above). `assets/sky/sky-moon.webp`: painted by `tools/starfield.py`. `assets/people/*.glb`: sculpted by `tools/people.py`. All made for this project.
