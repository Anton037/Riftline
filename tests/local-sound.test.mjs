// Local sound contracts: objects sound from where they stand, cover knows its material, the bank fits its file,
// and a cleared wave rings out with each biome's own cadence.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url)));
globalThis.__RL_VERSION__ = pkg.version;
globalThis.__RL_BUILD__ = pkg.riftline.build;
const { LOCAL_LOOPS, LOCAL_SHOTS } = await import("../src/audio/local-bank.js");
const { COVER_LOOPS, localEmitters } = await import("../src/audio/local.js");
const { COVER_MATERIAL, coverVariant, coverHitAt } = await import("../src/data/cover-materials.js");
const { CLEAR_CUES } = await import("../src/audio/event-router.js");
const { P } = await import("../src/audio/voice-profiles.js");
const { hashString } = await import("../src/core/util.js");
const { biomeList } = await import("../src/data/biomes.js");
const { Arena } = await import("../src/core/arena.js");

const ids = biomeList.map((b) => b.id);

test("local sound: the bank's clips fit the shipped file", () => {
  // 64 kbps mono: about 8 kB a second
  const seconds = fs.statSync(new URL("../public/audio/local.mp3", import.meta.url)).size / 8000;
  for (const clip of [...Object.values(LOCAL_LOOPS), ...Object.values(LOCAL_SHOTS)])
    assert.ok(clip.start >= 0 && clip.start + clip.duration <= seconds + 0.5);
});

test("local sound: every cover archetype has a material and sounds use loops of the bank", () => {
  for (const id of ids) {
    assert.equal(COVER_MATERIAL[id]?.length, 4, `${id} materials`);
    for (const [voice] of COVER_MATERIAL[id]) assert.ok(P[voice], `${id}: ${voice} is a voice`);
    assert.equal(COVER_LOOPS[id]?.length, 4, `${id} cover loops`);
    for (const spec of COVER_LOOPS[id]) if (spec) assert.ok(LOCAL_LOOPS[spec[0]], spec[0]);
    assert.ok(CLEAR_CUES[id]?.notes.length >= 3 && CLEAR_CUES[id].flawless, `${id} clear cue`);
    // the cue rings on: at least one note lasts over a second
    assert.ok(
      CLEAR_CUES[id].notes.some((n) => n[2] >= 1.2),
      `${id} clear cue rings out`,
    );
  }
  // each biome answers a cleared wave with its own instruments
  const sets = new Set(ids.map((id) => CLEAR_CUES[id].notes.map((n) => n[3]).join()));
  assert.equal(sets.size, ids.length);
});

test("local sound: cover keeps the archetype the renderer built, and shots find what they hit", () => {
  const ob = { t: "c", x: 3.5, y: -2, r: 1 };
  // the same hash as core/util.js, so audio and render agree on the archetype
  const seed = hashString(`blossomMeadow:obs:2:${ob.x}:${ob.y}`);
  assert.equal(coverVariant("blossomMeadow", ob, 2), (2 + (seed & 3)) % 4);
  for (const biome of biomeList) {
    const arena = new Arena(biome);
    for (const [i, o] of arena.obs.entries()) assert.equal(o.variant, coverVariant(biome.id, biome.obstacles[i], i));
    const o = arena.obs[0];
    if (!o) continue;
    const edge = o.t === "c" ? { x: o.x + o.r + 0.1, y: o.y } : { x: o.x + o.w + 0.1, y: o.y };
    const hit = coverHitAt(arena, edge.x, edge.y);
    assert.equal(hit?.voice, COVER_MATERIAL[biome.id][o.variant][0]);
    assert.equal(coverHitAt(arena, arena.W - 0.2, arena.H - 0.2), null);
  }
});

test("local sound: every biome has objects that sound by themselves", () => {
  for (const biome of biomeList) {
    const arena = new Arena(biome);
    const emitters = localEmitters(arena);
    for (const em of emitters) assert.ok(LOCAL_LOOPS[em.loop] && em.reach > 0 && em.level > 0);
    // Blossom Meadow's apiary hums with bees and its brook babbles even with no hive cover in the layout
    if (biome.id === "blossomMeadow") {
      assert.ok(emitters.some((e) => e.loop === "bees"));
      assert.ok(emitters.some((e) => e.loop === "brook"));
    }
  }
});
