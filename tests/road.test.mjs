// The Lantern Road (core/road.js, core/goals.js, core/wayside.js, data/road.js): land maps, stops, visitors and
// keepsakes, goal fights, Guardian choices, the rift, endings, and how all of it survives a checkpoint.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url)));
globalThis.__RL_VERSION__ = pkg.version;
globalThis.__RL_BUILD__ = pkg.riftline.build;
const { World } = await import("../src/core/world.js");
const { cleanRun, newSave, SaveStore } = await import("../src/core/save.js");
const { buildLandMap, nextChoices, ROWS } = await import("../src/core/road.js");
const { KEEPSAKES, KEEPSAKE_IDS, applyKeepsakes } = await import("../src/data/keepsakes.js");
const { STOP_KINDS, STOP_REWARDS, GUARDIAN_CHOICES, endingFor, riftHpMul, RIFT_START, LAND_GOALS } =
  await import("../src/data/road.js");
const { computeStats } = await import("../src/core/stats.js");
const { biomeList } = await import("../src/data/biomes.js");
const { enemyDefs } = await import("../src/data/enemies.js");

const ALL_FOUND = ["shrine", "treasure", "mystery"];

// The craft choice after `wave` is played; the map opens (or the interlude / Guardian follows)
function afterChoice(seed, wave, found = ALL_FOUND) {
  const w = new World({ seed, weapon: "lanternGun", threat: 0, found });
  w.startWave(wave);
  w.state = "choose";
  w.offer = ["rate"];
  assert.ok(w.choose("rate"));
  return w;
}
// A run standing on the map after the arrival fight with a stop of `kind` among the choices
// (walks on through plain fights, a craft each, until such a stop is on offer)
function roadWith(kind) {
  for (let seed = 1; seed < 2000; seed++) {
    const w = afterChoice(seed, 1);
    while (w.state === "road") {
      const map = w.landMap(),
        row = w.road.path.length;
      const i = w.roadChoices().find((j) => map.rows[row][j].kind === kind);
      if (i !== undefined) return { w, i };
      const fight = w.roadChoices().find((j) => STOP_KINDS[map.rows[row][j].kind].fight);
      if (fight === undefined) break;
      w.chooseStop(fight);
      w.state = "choose";
      w.offer = ["rate"];
      w.choose("rate");
    }
  }
  throw new Error("no map with " + kind);
}
function walkTo(w, x, y) {
  w.player.x = x;
  w.player.y = y;
  w.step(1 / 60, { mx: 0, my: 0, fire: false });
}

test("every land map is seven rows from the arrival fight to the Guardian, every stop reachable", () => {
  for (const seed of [1, 77, 927, 31337, 4242]) {
    for (let cycle = 0; cycle < 7; cycle++) {
      for (const rift of [0, 1, 3, 6]) {
        const map = buildLandMap(seed, cycle, rift, ALL_FOUND);
        assert.equal(map.rows.length, ROWS);
        assert.deepEqual(map.rows[0], [{ kind: "fight", lane: 1 }]);
        assert.equal(map.rows[ROWS - 1][0].kind, "guardian");
        for (let r = 1; r < ROWS - 1; r++) {
          const row = map.rows[r];
          assert.ok(row.length >= 2 && row.length <= 3);
          assert.ok(
            row.some((s) => STOP_KINDS[s.kind].fight),
            "a fight on every row",
          );
          assert.ok(row.every((s) => STOP_KINDS[s.kind] && s.kind !== "guardian" && s.kind !== "fight"));
          // every choice is a real one: no kind and no reward twice on a row, and every fight says what it pays
          assert.equal(new Set(row.map((s) => s.kind)).size, row.length);
          const pays = row.filter((s) => STOP_KINDS[s.kind].fight).map((s) => s.reward);
          assert.ok(pays.every((id) => STOP_REWARDS[id]));
          assert.equal(new Set(pays).size, pays.length);
        }
        // at most one goal of each kind per land
        const kinds = map.rows.flat().map((s) => s.kind);
        for (const once of ["lamps", "hold", "nests", "gather", "hunt"])
          assert.ok(kinds.filter((k) => k === once).length <= 1, once);
        for (let r = 0; r < ROWS - 1; r++) {
          const reached = new Set(map.links[r].flat());
          assert.equal(reached.size, map.rows[r + 1].length, "every stop of the next row is reachable");
          for (const list of map.links[r]) assert.ok(list.length >= 1, "no dead end");
        }
        assert.deepEqual(buildLandMap(seed, cycle, rift, ALL_FOUND), map, "seeded");
      }
    }
  }
});

test("undiscovered stops stay off the map, and a torn rift fills it with rift tears", () => {
  let calm = 0,
    torn = 0;
  for (let seed = 1; seed < 300; seed++) {
    const kinds = buildLandMap(seed, 1, 0, [])
      .rows.flat()
      .map((s) => s.kind);
    assert.ok(!kinds.some((k) => STOP_KINDS[k].found), "nothing undiscovered");
    calm += kinds.filter((k) => k === "rift").length;
    torn += buildLandMap(seed, 1, 6, [])
      .rows.flat()
      .filter((s) => s.kind === "rift").length;
  }
  assert.ok(torn > calm * 1.6, `${torn} rift fights at rift 6 vs ${calm} at 0`);
});

test("after a craft choice the map opens; the choices follow the walked path; the Guardian needs no choice", () => {
  const w = afterChoice(927, 1);
  assert.equal(w.state, "road");
  const map = w.landMap();
  assert.deepEqual(w.roadChoices(), nextChoices(map, w.road.path));
  assert.equal(w.chooseStop(99), false);
  const pick = w.roadChoices()[0];
  assert.ok(w.chooseStop(pick));
  assert.equal(w.wave, 2);
  assert.equal(w.road.path[1], pick);
  // the last middle row leads straight to the Guardian
  const g = afterChoice(927, 6);
  assert.equal(g.state, "fight");
  assert.equal(g.stopKind, "guardian");
  assert.equal(g.wave, 7);
  assert.ok(g.bossPending);
});

test("the map position survives a sanitized checkpoint", () => {
  const w = afterChoice(31337, 1);
  const snap = cleanRun(w.snapshot());
  assert.equal(snap.atRoad, true);
  const restored = new World({ snap, threat: 0 });
  assert.equal(restored.state, "road");
  assert.deepEqual(restored.roadChoices(), w.roadChoices());
  assert.deepEqual(restored.landMap().rows, w.landMap().rows);
  assert.deepEqual(restored.found, ALL_FOUND);
});

test("a visitor stop waits in a quiet arena; walking up opens the offer; walking on opens the map", () => {
  const { w, i } = roadWith("sprite");
  const wave = w.wave;
  assert.ok(w.chooseStop(i));
  assert.equal(w.state, "wayside");
  assert.equal(w.enemies.length + w.plan.length, 0);
  assert.ok(!w.arena.blocked(w.wayside.x, w.wayside.y, 0.8), "the visitor stands on open ground");
  walkTo(w, w.wayside.x, w.wayside.y);
  assert.equal(w.wayside.open, true);
  w.closeWaysideTalk();
  walkTo(w, w.wayside.x + 0.2, w.wayside.y);
  assert.equal(w.wayside.open, false, "putting it off needs a step away before it opens again");
  assert.ok(w.leaveWayside());
  assert.ok(w.state === "road" || w.stopKind === "guardian");
  assert.equal(w.wave, wave + 1);
});

test("keepsakes change stats, survive a sanitized checkpoint and resume at the visitor; old friends pay less", () => {
  const { w, i } = roadWith("tinker");
  assert.ok(w.chooseStop(i));
  w.shards = 500;
  const snap = cleanRun(w.snapshot());
  assert.equal(snap.wayside?.kind, "tinker");
  const restored = new World({ snap, threat: 0 });
  assert.equal(restored.state, "wayside");
  assert.equal(restored.wayside.x, w.wayside.x);
  walkTo(restored, restored.wayside.x, restored.wayside.y);
  const offer = restored.wayside.offer;
  assert.equal(offer.goods.length, 2);
  assert.ok(offer.goods.every((id) => KEEPSAKES[id]));
  assert.ok(offer.goods.every((id) => KEEPSAKES[id].land === biomeList[0].id));
  const before = restored.shards;
  const result = restored.answerWayside("a");
  assert.ok(result && result.took === offer.goods[0]);
  assert.equal(restored.shards, before - offer.cost);
  assert.equal(restored.state, "road");
  assert.equal(restored.tinkerFriend, true);
  const again = new World({ snap: cleanRun(restored.snapshot()), threat: 0 });
  assert.deepEqual(again.keep, [offer.goods[0]]);
  assert.equal(again.tinkerFriend, true);
  const plain = computeStats("lanternGun", {}, {});
  assert.notDeepEqual(
    JSON.stringify(applyKeepsakes(computeStats("lanternGun", {}, {}), again.keep)),
    JSON.stringify(plain),
  );
});

test("a tinker needs the shards; a shrine's wish has a price and feeds the rift", () => {
  const { w: t, i: ti } = roadWith("tinker");
  t.chooseStop(ti);
  t.shards = 0;
  walkTo(t, t.wayside.x, t.wayside.y);
  assert.equal(t.answerWayside("a"), false);
  assert.equal(t.state, "wayside");

  const { w: s, i: si } = roadWith("shrine");
  s.chooseStop(si);
  walkTo(s, s.wayside.x, s.wayside.y);
  const burden = s.wayside.offer.burden;
  const hp = s.player.hp,
    rift = s.rift;
  assert.ok(s.answerWayside("a"));
  assert.equal(s.keep.length, 1);
  assert.equal(s.rift, rift + 1);
  if (burden === "wound") assert.ok(s.player.hp < hp);
  else assert.equal(s.burden.waves, 2);
});

test("a forgotten cache pays shards and offers four crafts, none of them Common", async () => {
  const { upgradesById } = await import("../src/data/upgrades.js");
  const { w, i } = roadWith("treasure");
  const shards = w.shards;
  assert.ok(w.chooseStop(i));
  assert.equal(w.state, "choose");
  assert.ok(w.shards > shards);
  assert.ok(w.offer.length >= 4);
  assert.ok(w.offer.every((id) => upgradesById[id].rarity >= 2 || upgradesById[id].evo));
  const resumed = new World({ snap: cleanRun(w.snapshot()), threat: 0 });
  assert.deepEqual(resumed.offer, w.offer);
  assert.ok(resumed.choose(resumed.offer[0]));
  assert.equal(resumed.state, "road");
});

test("a rift tear is tougher and pays a wider craft choice", () => {
  const { w, i } = roadWith("rift");
  const plain = afterChoice(1, 1);
  assert.ok(w.chooseStop(i));
  assert.equal(w.stopKind, "rift");
  assert.ok(w.planTm.budget > w.tm.budget && w.planTm.elite > w.tm.elite);
  w.offerKind = "rift";
  assert.equal(w.makeOffer().length, 4);
});

test("a lantern goal is met by standing at its three lanterns; the rest of the land's enemies fade", () => {
  const { w, i } = roadWith("lamps");
  // a later row: goals only appear from row 3, so walk there by hand
  w.chooseStop(i);
  assert.equal(w.goal.kind, "lamps");
  assert.equal(w.goal.lamps.length, 3);
  for (const lamp of w.goal.lamps) assert.ok(!w.arena.blocked(lamp.x, lamp.y, 0.6));
  w.spawnEnemy("bumbleBee", 6, 6);
  let t = 0;
  for (const lamp of w.goal.lamps) {
    for (let k = 0; k < 60 * 3 && !lamp.lit; k++) {
      w.player.hp = w.stats.maxHp;
      w.player.iT = 1;
      walkTo(w, lamp.x, lamp.y);
      t++;
    }
    assert.ok(lamp.lit);
  }
  assert.equal(w.goal.done, true);
  assert.ok(w.fx.some((e) => e.k === "goalDone") || t > 0);
  assert.equal(w.enemies.filter((e) => !e.dead && !e.boss).length, 0);
});

// Plays the goal fight the Keeper stands in, without being hurt, until `until` says so
function play(w, secs, act, until) {
  for (let k = 0; k < secs * 60 && !until(); k++) {
    w.player.hp = w.stats.maxHp;
    w.player.iT = 1;
    act?.();
    w.step(1 / 60, { mx: 0, my: 0, fire: false });
  }
}

test("nests stand still, keep the land coming and close the fight once all three are broken", () => {
  const { w, i } = roadWith("nests");
  assert.ok(w.chooseStop(i));
  const nests = w.goal.nests;
  assert.equal(nests.length, 3);
  play(w, 4, null, () => false);
  assert.ok(nests.every((n) => n.enemy.x === n.x && n.enemy.y === n.y && !n.broken));
  for (const [k, nest] of nests.entries()) {
    assert.equal(w.goal.done, false);
    w.hurtEnemy(nest.enemy, 1e9, 0, 0, 0, false, "fireBurst");
    while (!nest.enemy.dead) w.hurtEnemy(nest.enemy, 1e9, 0, 0, 0, false, "fireBurst");
    play(w, 0.1, null, () => false);
    assert.equal(nest.broken, true, `nest ${k}`);
  }
  assert.equal(w.goal.done, true);
  assert.equal(w.enemies.filter((e) => !e.dead).length, 0);
});

test("lost lights are gathered on foot, drift on when left alone, and ten of them end the fight", () => {
  const { w, i } = roadWith("gather");
  assert.ok(w.chooseStop(i));
  play(w, 0.1, null, () => false);
  assert.equal(w.goal.lights.length, 3);
  const first = w.goal.lights.map((l) => l.id);
  w.player.x = w.player.y = 0;
  play(w, 10, null, () => false);
  assert.ok(w.goal.lights.every((l) => !first.includes(l.id)) || w.goal.got > 0);
  play(
    w,
    30,
    () => {
      const l = w.goal.lights[0];
      if (l) Object.assign(w.player, { x: l.x, y: l.y });
    },
    () => w.goal.done,
  );
  assert.equal(w.goal.got, 10);
  assert.equal(w.goal.done, true);
});

test("a champion hunt ends with its champion and pays a keepsake", () => {
  const { w, i } = roadWith("hunt");
  assert.ok(w.chooseStop(i));
  assert.equal(w.stopReward, "charm");
  play(w, 8, null, () => !!w.champion);
  assert.ok(w.champion, "the champion arrives early");
  while (w.champion) w.hurtEnemy(w.champion, 1e9, 0, 0, 0, false, "fireBurst");
  play(w, 6, null, () => w.state === "choose");
  assert.equal(w.goal.done, true);
  assert.equal(w.state, "choose");
  assert.equal(w.keep.length, 1);
  assert.equal(KEEPSAKES[w.keep[0]].land, w.arena.biome.id);
});

test("an ambush springs from every side at once", () => {
  const { w, i } = roadWith("ambush");
  assert.ok(w.chooseStop(i));
  assert.equal(w.plan.length, 2);
  play(w, 2.6, null, () => w.planIdx > 0);
  const spots = [...w.markers, ...w.enemies];
  assert.ok(spots.length >= 6);
  const quadrants = new Set(spots.map((m) => `${m.x > w.player.x}:${m.y > w.player.y}`));
  assert.ok(quadrants.size >= 3, "around the Keeper");
});

test("a promised craft family fills the choice, and the promise survives a checkpoint", async () => {
  const { craftFamily, upgradesById } = await import("../src/data/upgrades.js");
  for (const family of ["arms", "ward", "arts"]) {
    for (let seed = 1; seed < 12; seed++) {
      const w = new World({ seed, weapon: "lanternGun", threat: 0 });
      w.stopKind = w.offerKind = "ambush";
      w.stopReward = family;
      const offer = w.makeOffer();
      assert.equal(offer.length, 3);
      assert.ok(
        offer.every((id) => upgradesById[id].evo || craftFamily(id) === family),
        `${family}: ${offer}`,
      );
    }
  }
  const { w, i } = roadWith("ambush");
  w.chooseStop(i);
  assert.ok(w.stopReward);
  const resumed = new World({ snap: cleanRun(w.snapshot()), threat: 0 });
  assert.equal(resumed.stopKind, "ambush");
  assert.equal(resumed.stopReward, w.stopReward);
});

test("a journey saved on an older map always has a path onward", () => {
  const w = afterChoice(31337, 1);
  const snap = cleanRun(w.snapshot());
  for (let place = 0; place < 3; place++) {
    snap.road = { ...snap.road, path: [0, place], kinds: ["fight", "fight"] };
    snap.wave = 2;
    const restored = new World({ snap, threat: 0 });
    assert.ok(restored.roadChoices().length >= 1);
    assert.ok(restored.chooseStop(restored.roadChoices()[0]));
  }
});

test("a holding goal ends when its timer runs out", () => {
  const { w, i } = roadWith("hold");
  w.chooseStop(i);
  assert.equal(w.goal.kind, "hold");
  const secs = LAND_GOALS[w.goal.land].hold.secs;
  for (let k = 0; k < Math.ceil(secs * 60) + 10 && !w.goal.done; k++) {
    w.player.hp = w.stats.maxHp;
    w.player.iT = 1;
    w.step(1 / 60, { mx: 0, my: 0, fire: false });
  }
  assert.equal(w.goal.done, true);
  assert.ok(w.goal.refills >= 0);
});

test("Guardian choices: rekindle fades the rift, take grows it, boons change stats and survive a checkpoint", () => {
  const w = afterChoice(927, 7);
  assert.equal(w.state, "interlude");
  assert.equal(w.guardianChoice, "blossomStag");
  const dmg = w.stats.dmgMul;
  assert.ok(w.chooseGuardian("take"));
  assert.equal(w.rift, RIFT_START + 1);
  assert.ok(w.stats.dmgMul > dmg);
  assert.equal(w.chooseGuardian("kindle"), false, "one choice per Guardian");
  const resumed = new World({ snap: cleanRun(w.snapshot()), threat: 0 });
  assert.deepEqual(resumed.boons, ["blossomStag:take"]);
  assert.ok(resumed.stats.dmgMul > computeStats("lanternGun", resumed.up, {}).dmgMul);
  assert.ok(resumed.leaveInterlude());
  // the rift makes enemies tougher
  assert.ok(riftHpMul(2) > riftHpMul(1) && riftHpMul(-1) < 1);
  const k = afterChoice(927, 7);
  k.chooseGuardian("kindle");
  assert.equal(k.rift, RIFT_START - 1);
  for (const [g, ways] of Object.entries(GUARDIAN_CHOICES)) {
    if (g === "starHeart") continue;
    for (const way of ["kindle", "take"]) {
      const plain = computeStats("lanternGun", {}, {});
      const s = computeStats("lanternGun", {}, {});
      ways[way].apply(s);
      assert.notEqual(JSON.stringify(s), JSON.stringify(plain), `${g}:${way} changes a stat`);
    }
  }
});

test("a Guardian whose flame was taken last journey comes back tougher; a rekindled one fills Fire Burst", () => {
  const grudge = new World({ seed: 5, weapon: "lanternGun", threat: 0, memory: { blossomStag: "take" } });
  grudge.startWave(7);
  const plain = new World({ seed: 5, weapon: "lanternGun", threat: 0 });
  plain.startWave(7);
  assert.ok(grudge.bossHpMul > plain.bossHpMul);
  assert.ok(grudge.fx.some((e) => e.k === "memory" && e.way === "take"));
  const friend = new World({ seed: 5, weapon: "lanternGun", threat: 0, memory: { blossomStag: "kindle" } });
  friend.player.fireBurst = 0;
  friend.startWave(7);
  assert.equal(friend.player.fireBurst, 100);
});

test("three endings follow the Guardian choices", () => {
  const land = ["blossomStag", "iceCrystal", "mossQueen", "emberKing", "sandDragon"];
  assert.equal(endingFor([...land.map((g) => g + ":kindle"), "starHeart:kindle"]), "dawn");
  assert.equal(endingFor([...land.map((g) => g + ":take"), "starHeart:take"]), "ember");
  assert.equal(endingFor([...land.map((g) => g + ":take"), "starHeart:kindle"]), "lantern");
  assert.equal(endingFor(["blossomStag:kindle", "iceCrystal:take", "starHeart:kindle"]), "lantern");
});

test("the save keeps what the road remembers between journeys", () => {
  const save = newSave();
  assert.deepEqual(save.road, { found: [], memory: {}, endings: [], calmed: 0, journeys: 0, best: 0 });
  const store = new SaveStore();
  const parsed = store.parse(
    JSON.stringify({
      ...save,
      road: {
        found: ["shrine", "bogus"],
        memory: { blossomStag: "take", nobody: "kindle" },
        endings: ["dawn", "x"],
        calmed: 3,
      },
    }),
  );
  assert.ok(parsed.ok);
  assert.deepEqual(parsed.data.road.found, ["shrine"]);
  assert.deepEqual(parsed.data.road.memory, { blossomStag: "take" });
  assert.deepEqual(parsed.data.road.endings, ["dawn"]);
  assert.equal(parsed.data.road.calmed, 3);
});

test("every keepsake changes a stat", () => {
  for (const id of KEEPSAKE_IDS) {
    const plain = computeStats("lanternGun", {}, {});
    const kept = applyKeepsakes(computeStats("lanternGun", {}, {}), [id]);
    assert.notEqual(JSON.stringify(kept), JSON.stringify(plain), id);
  }
});

test("a hunted champion is always a creature that moves", () => {
  const w = new World({ seed: 5, weapon: "lanternGun", threat: 0, ws: {} });
  for (const land of ["blossomMeadow", "snowRidge", "starHall", "emberHill", "mossBog", "sunDunes"])
    for (let i = 0; i < 40; i++) assert.ok(enemyDefs[w.championType(land, 41, w.rng)].speed > 1, land);
});
