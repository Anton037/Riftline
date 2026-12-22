// The layering rules of the ambience (audio/place.js): one voice per object, one accent at a time, a sound set that
// belongs to each biome alone. A walk through every arena is counted with a stub engine.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url)));
globalThis.__RL_VERSION__ = pkg.version;
globalThis.__RL_BUILD__ = pkg.riftline.build;
const { LIFE, PLACE_IDS, openAir } = await import("../src/audio/place.js");
const { COVER_LOOPS, MAX_CHANNELS, RANK_LEVEL } = await import("../src/audio/local.js");
const { LANES, lane, rewardTurn } = await import("../src/audio/event-router.js");
const { biomeList } = await import("../src/data/biomes.js");
const { ambienceCensus } = await import("./support/ambience-census.mjs");

const ids = biomeList.map((b) => b.id);

test("ambience: every object has at most one voice, a loop or an accent", () => {
  for (const id of ids) {
    assert.equal(LIFE[id].props.length, 4, id);
    LIFE[id].props.forEach((accent, variant) =>
      assert.ok(!(accent && COVER_LOOPS[id][variant]), `${id} cover ${variant} has both a loop and an accent`),
    );
  }
});

test("ambience: no accent belongs to two biomes, and all of them exist", () => {
  const owner = new Map();
  for (const id of ids) {
    const own = new Set([...LIFE[id].far.map(([a]) => a), ...(LIFE[id].big || []), ...LIFE[id].props.filter(Boolean)]);
    assert.ok(LIFE[id].far.length >= 2, `${id} has some variety`);
    for (const accent of own) {
      assert.ok(PLACE_IDS.includes(accent), accent);
      assert.ok(!owner.has(accent), `${accent} is in ${owner.get(accent)} and ${id}`);
      owner.set(accent, id);
    }
  }
});

test("ambience: a walk through any biome stays calm and layered", () => {
  assert.ok(Math.max(...MAX_CHANNELS) <= RANK_LEVEL.length);
  for (const id of ids) {
    const c = ambienceCensus(id);
    const label = `${id} ${JSON.stringify(c.byId)}`;
    assert.ok(c.perMin >= 6 && c.perMin <= 32, `${c.perMin} accents a minute: ${label}`);
    assert.ok(c.crowded <= 0.12, `${c.crowded} of the accents start on top of another: ${label}`);
    assert.ok(c.loopMax <= 3 && c.loopAvg > 0.1, `loops ${c.loopAvg}/${c.loopMax}: ${label}`);
    // no single sound takes the place over
    const top = Math.max(...Object.values(c.byId)) / c.accents.length;
    assert.ok(top <= 0.62, `one accent is ${top} of all: ${label}`);
  }
});

test("ambience: a busy fight gets fewer accents than a lull", () => {
  for (const id of ids)
    assert.ok(ambienceCensus(id, { intensity: 1 }).perMin < ambienceCensus(id, { intensity: 0 }).perMin, id);
});

test("ambience: the air opens up toward the edge of the arena", () => {
  const arena = { W: 18, H: 18 };
  assert.equal(openAir(arena, { x: 0, y: 0 }), 0);
  assert.ok(openAir(arena, { x: 14, y: 0 }) > 0.2);
  assert.equal(openAir(arena, { x: 0, y: -18 }), 1);
});

test("combat lanes: a burst of hits is thinned, and the lane frees up again", () => {
  let now = 10;
  const engine = { nowT: () => now };
  let played = 0;
  for (let i = 0; i < 40; i++) if (lane(engine, "impact")) played++;
  assert.equal(played, LANES.impact[0]);
  assert.ok(lane(engine, "impact", 1), "a crit still gets through");
  now += LANES.impact[1] + 0.001;
  assert.ok(lane(engine, "impact"));
  now = 0;
  assert.ok(lane(engine, "impact"), "a restarted clock never blocks the lane");
});

test("reward chimes take turns: a shard stays silent right after a kill chain, a combo never does", () => {
  let now = 5;
  const engine = { nowT: () => now };
  assert.ok(rewardTurn(engine, "killChain"));
  now += 0.05;
  assert.ok(!rewardTurn(engine, "shard"));
  assert.ok(rewardTurn(engine, "combo"));
  now += 0.3;
  assert.ok(rewardTurn(engine, "shard"));
});
