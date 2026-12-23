# Riftline

A **Tactile Cozy Diorama** 3D arena roguelite for desktop (mouse and keyboard) and phones/tablets in landscape.

[Play Riftline](https://anton037.github.io/Riftline/)

Journey across six miniature lands as a cloaked **Lantern Keeper** with seven weapons, Master Crafts, a Workshop of lasting upgrades and Journal bounties. The main menu is the Keeper's camp itself: the gate starts the journey, the weapon rack, the candles, the workbench, the lectern and the other props open everything else. Each land has its own landmarks, exclusive enemies, Guardian, and music. Walk the **Lantern Road**: each land is a branching storybook map on which every stop shows what waits there and what it pays: ambushes, nests to break, champions to hunt, lost lights to catch, lanterns to light, lines to hold, rift tears, visitors and hidden stops, ending at its Guardian. Calm or take each Guardian's flame, push the rift up or down, and reach one of three endings over many journeys, or venture into Endless Mode. Saves and installed game assets work offline after the first load.

Arena props and moving models cast real-time sun shadows, and drifting dust catches in light shafts as the camera follows the Keeper.

The expedition starts in **Blossom Meadow**, a sunny spring orchard of blossom trees, beehives, hay bales and a stone well,
ringed by a windmill, an apiary, a babbling brook and a grove with a swing. Approach the landmarks to hear the creaking
mill, humming bees, the brook and wooden wind chimes over a breeze full of songbirds.

## Controls

| Action                   | Mobile touch         | Desktop keyboard and mouse                                                                                                                             |
| ------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Move                     | Drag left side       | `WASD` / Arrow keys                                                                                                                                    |
| Aim and fire             | Drag right side      | Hold left mouse button                                                                                                                                 |
| Dash                     | Tap `DASH`           | `Space` / `Shift` / Right-click                                                                                                                        |
| Fire Burst               | Tap `BURST`          | `E` / `Q` / `F`                                                                                                                                        |
| Gravity Bell             | Tap `BELL`           | `G`                                                                                                                                                    |
| Pause                    | Tap Pause            | `Esc` / `P`                                                                                                                                            |
| Lantern Camp             | Tap a prop           | Click a prop; `Tab` and `Enter` also work, arrow keys walk along the rack and the candles, `Esc` goes back                                             |
| Menus, crafts & visitors | Tap a card or button | Click a card or button, `1`–`5` to pick (`1`–`2` with a wayside visitor, `Enter` to turn a story page or walk on), `B` to seal, `R` to reroll or retry |

Phones play in landscape. On Android the first tap fills the screen and turns it sideways; Settings can switch that off. Move or resize the touch controls in Settings. The FPS limit defaults to 60, with
30 and 120 also available. Press `M` to mute on desktop.

## Development

Use Node.js 22.13+ or 24+.

```sh
npm ci
npm run build
npm run serve
```

The server prints its address. `npm run dev` watches source, assets and package metadata and serves `dist/`
on `http://localhost:8124`.
Serve the game over HTTP or HTTPS so assets, saves and the service worker behave correctly.

| Command                    | Purpose                                                          |
| -------------------------- | ---------------------------------------------------------------- |
| `npm run check`            | Formatting, lint, build and the standard tests                   |
| `npm run test:unit`        | Simulation, saves, data and geometry contracts                   |
| `npm run e2e`              | Desktop, touch, onboarding, progression and offline update flows |
| `npm run test:render`      | Browser flows with actual WebGL drawing                          |
| `npm run audit:visual`     | All six biomes and bosses on phone and tablet                    |
| `npm run verify:abilities` | Power phases and scenery on phone and tablet                     |
| `npm run verify:combat`    | Boss attacks, weapons and biome effects                          |
| `npm run verify:audio`     | Optional audio rendering and voice-budget checks                 |

[Development](docs/DEVELOPMENT.md) covers the code and release process.
[Testing](docs/TESTING.md) lists targeted commands, deadlines and coverage.
[Asset pipeline](docs/ASSET_PIPELINE.md) explains how to prepare and rebuild textures and audio.
Generated verification output belongs in the ignored `verification-output/` directory or CI artifacts.

## Project structure

| Path          | Contents                                                                                                                       |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `src/core/`   | Deterministic simulation, combat, hazards, waves, maps and saves                                                               |
| `src/data/`   | Weapons, actors, biomes, crafts and progression                                                                                |
| `src/engine/` | Custom WebGL2 engine: instanced meshes, GPU particles, sun shadows, adaptive resolution, anti-aliasing, bloom and tone mapping |
| `src/render/` | Biome dioramas and landmarks, the Lantern Keeper, enemies, bosses, attack warnings and the 2D HUD overlay                      |
| `src/audio/`  | Per-biome music and boss themes, sound effects, footsteps and spatial ambience                                                 |
| `src/ui/`     | HUD, Lantern Camp, Lantern Road, Journal and Settings screens, craft cards, touch and keyboard/mouse input                     |
| `public/`     | Fonts, painterly texture atlases, CC0 audio banks, app icons and asset notices                                                 |
| `tests/`      | Simulation, geometry, shader, browser and worker tests                                                                         |
| `tools/`      | Build support, verification and asset generation                                                                               |

`src/main.js` connects the game systems. `build.js` bundles the game into `dist/`, and `src/sw.js`
provides offline installation and updates. GitHub Actions validates pull requests and publishes
updates to `main` on GitHub Pages.

## Saves and troubleshooting

A fighting checkpoint resumes at the beginning of its wave. A craft-choice checkpoint preserves its
offer and subsequent choice randomness. Settings includes `.json` file and text save import/export,
raw corrupt-save backup inspection/download, and a one-click diagnostic log copy button.
A crash report records the release, device and relevant errors; include it when reporting a problem.

## Asset credits

[Third-party notices](public/THIRD-PARTY-NOTICES.txt) contain the bundled font, CC0 audio, and CC0 texture notices.
[Audio sources](public/audio/SOURCES.md) document the three CC0 acoustic audio banks (foley, multi-sampled instruments & groove percussion, and biome ambiences) and how to rebuild them.
