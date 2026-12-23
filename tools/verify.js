// Optional visual/audio checks share a bounded process runner and an ephemeral local server.
import path from "node:path";
import { serve } from "./serve.js";
import { runNode } from "./process.js";
const [kind, ...extra] = process.argv.slice(2);
const suites = {
  lighting: ["tools/verification/lighting.mjs", 60000],
  visual: ["tools/verification/visual.mjs", 240000],
  screens: ["tools/verification/screens.mjs", 120000],
  cover: ["tools/verification/cover.mjs", 120000],
  equipment: ["tools/verification/equipment.mjs", 240000],
  combat: ["tools/verification/combat.mjs", 300000],
  abilities: ["tools/verification/abilities.mjs", 300000],
  audio: ["tools/verification/audio.mjs", 420000],
  "audio-budget": ["tools/verification/audio-budget.mjs", 180000],
  "probe-audio": ["tools/verification/audio-recovery.mjs", 120000],
  mix: ["tools/verification/mix.mjs", 300000],
  music: ["tools/verification/music.mjs", 420000],
  soundscape: ["tools/verification/soundscape.mjs", 420000],
  walk: ["tools/verification/walk.mjs", 420000],
  touch: ["tools/verification/touch.mjs", 240000],
};
if (!suites[kind]) {
  console.error(`Use ${Object.keys(suites).join(", ")}`);
  process.exit(2);
}
const built = await runNode(["build.js", "--test"]);
if (built !== 0) process.exit(built);
const { server, url } = await serve(path.resolve("work/test-dist"), 0);
try {
  const [script, timeout] = suites[kind];
  process.exitCode = await runNode([script, url, ...extra], { timeout });
} finally {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}
