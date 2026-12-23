# Development

## Code and assets

The game uses ES modules, a custom zero-dependency WebGL2 (`#version 300 es`) engine (`src/engine/`) and WebAudio.
`src/main.js` owns the application lifecycle and connects the simulation, rendering, audio, input and UI systems.
`build.js` bundles the application and copies the public assets into `dist/`. `npm run dev` watches source, public
assets and package metadata; rebuilds are serialized to avoid overlapping writes.

`src/engine/` provides allocation-free math & Gribb-Hartmann frustum culling (`math.js`), outward-wound procedural and
sculpted mesh builders with per-vertex `aPartMeta` sub-part animation channels (`geometry.js`), frozen static subtrees,
48-byte `CompactInstancePool`s, stateless `GpuParticleRing` / `GpuDebrisRing` buffers and static mesh batching
(`scene.js`), linear-HDR GLSL 300 es diorama shaders (`shaders.js`), and the GPU-First WebGL2 Engine v2 (`webgl2.js`)
with a shared `std140` `FrameUniforms` UBO, GPU arena wake maps (128×128 on mobile and 256×256 on desktop),
texel-snapped rotated-Poisson PCF shadows (1024×1024 on mobile and 2048×2048 on desktop when supported),
eight dynamic combat lights, Kawase selective bloom, ACES tone mapping and context-loss recovery.

The 3D canvas uses device density up to 2.75× (2.25× on phones that run above 60 FPS), with a 1.15× desktop target on
standard-density displays. Above one render pixel per CSS pixel, the backing buffer is limited to about 3.2 million
pixels on mobile, 2.0 million on high-refresh mobile and 5.2 million on desktop.

Edges are smoothed by MSAA on every device. On phones the scene is drawn into a smaller multisampled target
(`sceneScale`, about 1.7 to 2.1 pixels per CSS pixel) in the packed `R11F_G11F_B10F` format and is sharpened as it is scaled up
to the canvas: four samples on fewer pixels look smoother and cost less than one sample on many. Sustained missed frame
deadlines lower the internal resolution, never below 0.72, and never switch MSAA off. Devices without a usable
multisampled format fall back to shader edge smoothing.

Round shapes get their segments from their size: `sides()` in `src/render/arena-kit.js` for props and `FINE` in
`src/render/models/kit.js` for creatures, where parts too small to see give triangles back. Floor relief comes from
2×2 pixel derivatives, so a steep, narrow bevel shades as a stitched seam: draw joints in the albedo instead.

Biome light shafts are sun-aligned volumes built from the anchors in `src/render/arena-atmosphere.js`.
The shaft shader in `src/render/shaders/effects.js` computes haze along each viewing ray and depth-tests two
samples against opaque scenery. All shafts in an arena share one draw call. Lit dust uses the existing
particle pool, and the Home plinth and Guardian glows sit on their respective surfaces.

The sun shadow map fits the camera's visible ground and models, with room in the light direction
for offscreen casters. Opaque solid meshes and instances cast by default, using the same wind
deformation in the color and depth passes. Ice and bog surfaces receive the same directional
shadows as the floor. Projected combat markers remain separate from this
lighting. High-refresh mobile mode updates the map every other frame.

Permanent acid and ice use the radial shoreline profiles in `src/core/shoreline.js` for contact,
shader edges, and dressing. Temporary acid keeps a circular gameplay radius and a visible edge
until expiry.

Keep gameplay randomness in the seeded simulation. Geometry and placement checks live in
`src/core/layout-gen.js`, with enemy placement in `src/core/spawning.js`.
Cosmetic randomness belongs in rendering and audio.
Deterministic seeded layouts and save validation/recovery are covered directly in `tests/`.

The painterly terrain, surface and VFX atlases (`terrain-atlas.webp`, `surface-atlas.webp`, `vfx-atlas.webp`) and
install icons are generated with `python tools/build-art.py` using Python 3, Pillow, NumPy, and 10 seamless CC0
Poly Haven material maps stored in `tools/texture-sources/` for tactile stone, snow, forest, volcanic, sand,
marble, plaster, metal, bark, and wood grain. Arena biomes, bespoke perimeter architecture, corner landmarks,
sculpted cover, exterior dioramas, articulated hero & weapon rigs, 31 GPU-animated enemies with 3D variant/elite
attachments, 6 multi-phase bosses and combat VFX are assembled in `src/render/` on top of `src/engine/` and
respect the existing simulation footprints. Blossom Meadow's orchard and its landmarks are built in
`src/render/exteriors/blossomMeadow.js`. Its scenery and positional audio share the station coordinates in
`src/data/meadow-landmarks.js`.

Every floor in `src/render/shaders/floor.js` has the same three layers, so the lands read as one game: a calm, low-contrast
field; the Lantern Road (`roadFrame`) from gate to gate; and a centrepiece about 3.5 m in radius. Each land paves them in its own
material. Keep hazard colours (bright ice, bog water, molten light, portal rings) off the field, and keep Moss Bog, Snow Ridge
and Star Hall floors darker and quieter than the characters. The rim stands open at each gate (`openRail` and `gateSills` in
`src/render/arena-kit.js`). The meadow's brook is drawn by the shader and followed by the props through `brookBend`.

The foley bank (`public/audio/physical-bank.wav`) combines 29 trimmed CC0 recordings from `tools/audio-sources/`
(Kenney Impact/RPG Audio and VSCO-2-CE Percussion), rebuilt with `python3 tools/build-audio-bank.py`. The multi-sampled
acoustic orchestra & groove percussion bank (`public/audio/instruments.mp3`) packs 68 pitch-verified CC0 recordings
from VSCO-2-CE (50 melodic zones across 16 instruments including flute, oboe, bassoon, trumpet, tuba, violin and pizzicato, plus 18 acoustic percussion hits such as taiko, gong and triangle),
rebuilt with `python3 tools/build-instruments.py`. The six-biome ambient soundscape bank (`public/audio/ambience.mp3`)
packs six whisper-soft CC0 field recordings, a spatial water loop for Moss Bog, and seven nature accents from OpenGameArt.org plus a
VSCO-2-CE studio Cello+Viola string pad, rebuilt with `python3 tools/build-ambience.py` and played via
`src/audio/ambience-sampler.js`, `src/audio/beds.js`, and `src/audio/physical-voices.js`.
`src/audio/score.js` defines the Title, Victory, Defeat, and six distinct diatonic groove-driven biome fight/boss arrangements
played via `src/audio/instrument-sampler.js`. The physical voice and sound modules drive surface foley,
enemy material sounds, acoustic chamber reverb, and scale-keyed UI and reward chimes.
Each Guardian has its own 4/4 boss score (`BOSS_SCORES` in `src/audio/score.js`): progression, melody, bass line and
ostinato. `src/audio/place.js` drives the biome soundscapes in four layers: the air, at most two near loops, life accents
on one shared clock (never within 1.1 s of another sound), and the nearest hazard. An object has one voice at most (`COVER_LOOPS`
in `src/audio/local.js`). In Blossom Meadow, the windmill's creak, the apiary's bees, the brook and the grove's wooden chimes
play from the shared landmark stations. Combat sounds share lanes (`LANES` in `src/audio/event-router.js`) and reward chimes
take turns (`rewardTurn`), so busy fights thin out instead of stacking.

The interface has two materials. `src/styles/paper.css` turns every page the player stops to read into storybook paper
(class `paper`, with `sheet` for a centred one); `src/styles/tokens.css` holds the dark lantern glass for everything over the
living 3D scene. Give a new page one of these two and no colours of its own. Notices wait in `ui.later` while a page covers
the HUD. `src/render/arena-cover-props.js` builds the cover of the five later lands from named objects and draws each one in
until it fits its collision. `docs/QUALITY_PROMPT.md` is the brief for keeping all of this in one style.

Asset credits and third-party notices ship under `public/`.

The final screen pass also applies the per-biome colour grade, the boss-phase shift, the low-HP colour drain and the
shockwave ripples set up in `src/render/screen-grade.js`. Screen shake sources are capped by size in
`src/render/transient-view.js`, and Android phone vibration lives in `src/platform/haptics.js`.

## Developer panel

Add `?dev` to the address (for example `http://localhost:8124/?dev` or the live site) to open the developer panel
in `src/ui/dev-panel.js`. It jumps to any biome, wave or Guardian, clears waves, toggles god mode, spawns enemies,
grants upgrades, changes the game speed and hides the HUD for screenshots. "Tune the look" changes the current
biome's light, fog, colours and grade live; "Copy changes" lists the tuned values for `src/render/palette.js` and
`src/render/screen-grade.js`. Players never see the panel.

## Verification

Run `npm run check` and specialist checks appropriate to the changed system. [Testing](TESTING.md)
describes the available checks and their limits. Browser tests and probes use `window.__riftTest` to
exercise the real game systems. Verification media, measurements and temporary experiments belong
in `verification-output/`, `work/` or CI artifacts; they are excluded from source control.

`RIFT_RENDERER=auto` prefers the available GPU and permits software fallback. Set it to `gpu` to
require hardware rendering, or `swiftshader` to reproduce software rendering. Software timings are
not measurements of a phone's GPU.

## Lantern Camp and Lantern Road

The main menu has no panels. `src/render/camp-view.js` places the props (`CAMP`: position, turn and size box),
`src/render/models/camp-props.js` builds them, and `src/render/menu-camera.js` stands as far away as it must for all of
a view's points to fit the free part of the screen. `src/ui/camp-spots.js` then lays a real, focusable button over each
prop by projecting its box. To add a prop, add it to `CAMP` and give it a `.camp-spot[data-spot]` button in
`src/index.html`. The rack, the candles and the Bestiary are further views of the same scene.

`src/data/road.js` lists every kind of stop, its danger, what it pays, and the texts each land gives its goals.
`src/core/road.js` builds a land's map from the seed, `src/core/goals.js` runs the goal fights, and `offerFamily` in
`src/core/world.js` keeps the promise a stop made about its crafts. `?dev` can start any kind of stop in any land.

## Release identity and offline updates

`package.json` owns the product version and `riftline.build`. `build.js` substitutes these values into
the application, HTML, bundle URL, build metadata and worker. The bundle URL includes its content
hash; the worker snapshot identity also incorporates HTML, assets and release metadata. Identical
inputs produce stable identities, and changed content creates a new snapshot.

The worker retains the current and one previous complete snapshot for its scope. Incomplete installs
are rejected, active runs retain their installed assets, and updates apply while the player is idle.
`src/build-info.json` is a template for the generated release metadata.

For a product release, update the version/build in `package.json`, synchronize `package-lock.json`,
and add the newest player-facing entry in `src/data/whatsnew.js`. The notes are capped at five entries.
Run the standard gate and the relevant visual/audio checks before merging.

## Deployment

`.github/workflows/test.yml` validates pull requests. `.github/workflows/pages.yml` builds and deploys
`dist/` when `main` changes. GitHub Pages must use GitHub Actions as its source. The optional verification
workflow runs manually and retains its output as a temporary artifact. Push the completed release to GitHub
and wait for the Pages deployment on `main` to succeed. Check the published `build-info.json` against the
release version, build ID and asset identity produced locally.
