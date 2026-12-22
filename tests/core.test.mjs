// Short simulation/data contracts, independent of browser frames and historical release scripts.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url)));
globalThis.__RL_VERSION__ = pkg.version;
globalThis.__RL_BUILD__ = pkg.riftline.build;
const { World } = await import("../src/core/world.js");
const { weaponOrder, weaponDefs, muzzlePoint } = await import("../src/data/weapons.js");
const { biomeList, RL_BIOME_HAZARD } = await import("../src/data/biomes.js");
const { bossByBiome, bossDefs } = await import("../src/data/enemies.js");
const { upgradeList } = await import("../src/data/upgrades.js");
const { WHATS_NEW, NEWS_KEEP } = await import("../src/data/whatsnew.js");
const { cleanRun } = await import("../src/core/save.js");
const step = (world, ticks = 240) => {
  for (let i = 0; i < ticks; i++) {
    world.step(1 / 60, { mx: Math.cos(i / 50), my: Math.sin(i / 50), auto: true, dash: i === 30 });
    world.fx.length = 0;
  }
};

test("every weapon runs finite combat without unseeded simulation randomness", () => {
  const random = Math.random;
  Math.random = () => {
    throw new Error("Simulation used Math.random");
  };
  try {
    for (const weapon of weaponOrder) {
      const w = new World({ seed: 918, weapon, threat: 0, ws: {} });
      step(w, 360);
      for (const p of [w.player, ...w.enemies]) assert.ok([p.x, p.y, p.hp].every(Number.isFinite), weapon);
      assert.ok(w.runStats.dashes > 0, `${weapon}: dash was not simulated`);
    }
  } finally {
    Math.random = random;
  }
});

test("same seed and inputs give the same state; run snapshots restore progress", () => {
  const options = { seed: 731, weapon: "lanternGun", threat: 1, ws: {} };
  const a = new World(options),
    b = new World(options);
  step(a);
  step(b);
  assert.deepEqual(a.snapshot(), b.snapshot());
  a.shardFrac = 0.4;
  const snapshot = a.snapshot();
  const resumed = new World({ ...options, snap: snapshot });
  assert.equal(resumed.seed, a.seed);
  assert.equal(resumed.weapon, a.weapon);
  assert.equal(resumed.wave, a.wave);
  assert.deepEqual(resumed.up, a.up);
  assert.equal(resumed.shardFrac, 0.4);
});

test("every biome has a boss and the normal run visits all six places", () => {
  assert.equal(biomeList.length, 6);
  const w = new World({ seed: 42, weapon: "lanternGun", threat: 0, ws: {} });
  const reached = new Set();
  for (let wave = 1; wave <= 42; wave++) reached.add(w.biomeFor(wave).id);
  assert.deepEqual([...reached].sort(), biomeList.map((b) => b.id).sort());
  assert.equal(w.biomeFor(1).id, "blossomMeadow");
  assert.equal(w.biomeFor(7).id, "blossomMeadow");
  assert.equal(w.bossFor(7), "blossomStag");
  assert.equal(w.biomeFor(36).id, "starHall");
  assert.equal(w.biomeFor(42).id, "starHall");
  assert.equal(w.bossFor(42), "starHeart");
  for (const b of biomeList) assert.ok(bossDefs[bossByBiome[b.id]], `${b.id}: boss`);
  assert.deepEqual(RL_BIOME_HAZARD, { snowRidge: "ice", starHall: "portals", mossBog: "acid", sunDunes: "devils" });
});

test("selectable data references and release identity agree", () => {
  assert.equal(new Set(weaponOrder).size, weaponOrder.length);
  for (const id of weaponOrder) assert.ok(weaponDefs[id]);
  assert.equal(new Set(upgradeList.map((u) => u.id)).size, upgradeList.length);
  for (const u of upgradeList) if (u.weapon) assert.ok(weaponDefs[u.weapon], u.id);
  assert.equal(WHATS_NEW[0].version, pkg.version);
  assert.equal(WHATS_NEW.length, NEWS_KEEP);
});

test("saved choices preserve rerolls and banishes, including after another resume", () => {
  const a = new World({ seed: 1, weapon: "lanternGun", threat: 0, ws: { reroll: 3, seal: 2 } });
  step(a, 360);
  a.beginChoice();
  let b = new World({ snap: cleanRun(JSON.parse(JSON.stringify(a.snapshot()))), ws: {} });
  for (let i = 0; i < 2; i++) {
    assert.equal(a.reroll(), true);
    assert.equal(b.reroll(), true);
    assert.deepEqual(b.offer, a.offer);
    b = new World({ snap: cleanRun(b.snapshot()), ws: {} });
  }
  const card = a.offer[0];
  assert.equal(a.seal(card), true);
  assert.equal(b.seal(card), true);
  assert.deepEqual(b.offer, a.offer);
  const old = a.snapshot();
  delete old.offerRng;
  assert.ok(new World({ snap: cleanRun(old), ws: {} }).offer.length);
  for (const invalid of [-1, 2 ** 32, NaN, "123"])
    assert.equal(cleanRun({ ...old, offerRng: invalid }).offerRng, undefined);
});

test("reroll keeps the last craft and its charge if there is nothing new to offer", () => {
  const initial = new World({ seed: 1, weapon: "lanternGun", threat: 0 });
  const snap = initial.snapshot();
  snap.wave = 43;
  snap.endless = true;
  snap.up = Object.fromEntries(upgradeList.map(({ id, max }) => [id, max]));
  snap.up.hp--;
  snap.up.heal = 0;
  snap.banished = ["hp"];
  const world = new World({ snap });
  world.player.hp = (world.stats.maxHp * 7) / 10;
  world.beginChoice();
  assert.deepEqual(world.offer, ["heal"]);
  assert.equal(world.reroll(), false);
  assert.equal(world.rerolls, 1);

  // A checkpoint rounds HP to a whole number, which can put the resumed run above the healing card threshold.
  const resumed = new World({ snap: cleanRun(world.snapshot()) });
  assert.ok(resumed.player.hp / resumed.stats.maxHp > 0.7);
  assert.equal(resumed.reroll(), false);
  assert.equal(resumed.rerolls, 1);
  assert.deepEqual(resumed.offer, ["heal"]);
  assert.equal(resumed.choose("heal"), true);
  // the Lantern Road map opens; walking to a stop starts the next step
  assert.equal(resumed.state, "road");
  assert.ok(resumed.chooseStop(resumed.roadChoices()[0]));
  assert.equal(resumed.wave, 44);
});

test("an empty craft offer pays shards and reports only the HP it actually restores", () => {
  const initial = new World({ seed: 1, weapon: "lanternGun", threat: 0 });
  const snap = initial.snapshot();
  snap.up = Object.fromEntries(upgradeList.map(({ id, max }) => [id, max]));
  const world = new World({ snap });
  for (const missing of [3, 0]) {
    world.player.hp = world.stats.maxHp - missing;
    world.fx.length = 0;
    const wave = world.wave;
    world.beginChoice();
    assert.equal(world.state, "road");
    assert.ok(world.chooseStop(world.roadChoices()[0]));
    assert.equal(world.wave, wave + 1);
    const reward = world.fx.find((event) => event.k === "maxed");
    assert.equal(reward.heal, missing);
    assert.equal(reward.shards, 10 + Math.floor(wave / 2));
  }
});

test("Armor Core reduces enemy hits but never stacks on map hazard resistance", () => {
  const w = new World({ seed: 42, weapon: "lanternGun", threat: 0, ws: { armor: 5 } });
  const loss = (source, chip = true) => {
    w.player.hp = w.stats.maxHp;
    w.player.iT = 0;
    w.player.chipAcc = 0;
    w.hurtPlayer(30, null, null, source, chip);
    return w.stats.maxHp - w.player.hp;
  };
  assert.equal(loss("hedgehog", false), 24);
  // Chip ticks (burn pools, singe) arrive already scaled by hazardResist, whatever their source.
  assert.equal(loss("emberKing"), 30);
  for (const source of ["lava", "shock", "acid", "trap", "devil"]) assert.equal(loss(source), 30, source);
});

test("damage events retain the target type for material-specific hit feedback", () => {
  const w = new World({ seed: 731, weapon: "lanternGun", threat: 0, ws: {} });
  for (const type of ["hedgehog", "smallBug", "mossHealer"]) {
    const enemy = w.spawnEnemy(type, 3, 3, {});
    w.fx.length = 0;
    w.hurtEnemy(enemy, 1, 1, 0, 0, true);
    const event = w.fx.find((e) => e.k === "dmg");
    assert.ok(event, type);
    assert.equal(event.type, type);
    assert.equal(event.crit, true);
  }
  const shielded = w.spawnEnemy("hedgehog", -3, 3, {});
  shielded.shield = 100;
  w.fx.length = 0;
  w.hurtEnemy(shielded, 1, 1, 0, 0, false);
  assert.equal(w.fx.find((e) => e.k === "dmg")?.type, "hedgehog");
  assert.equal(w.fx.find((e) => e.k === "dmg")?.shield, true);
});

test("Star Hall portals boost warped player shots deterministically without wave events", () => {
  const random = Math.random;
  Math.random = () => {
    throw new Error("simulation touched Math.random");
  };
  try {
    const wc = new World({ seed: 202, weapon: "lanternGun", threat: 0, ws: {} });
    wc.route = ["starHall"];
    wc.startWave(37);
    assert.ok(wc.arena.portals.length >= 1);
    const p = wc.arena.portals[0];
    wc.pb.push({
      id: 99,
      x: p.ax,
      y: p.ay,
      vx: 10,
      vy: 0,
      a: 0,
      r: 0.17,
      dmg: 20,
      life: 1,
      pierce: 0,
      bounce: 0,
      hits: [],
      w: "lanternGun",
    });
    wc.updateFeatures(1 / 60);
    assert.equal(wc.pb[0].dmg, 24, "Star Hall portals boost warped player shots by 20%");
  } finally {
    Math.random = random;
  }
});

test("Ice Crystal splinter damage attribution stays accurate", async () => {
  // Ice Crystal splinters credit 'shard', not Sand Dragon 'fang'
  const { updateBossCards } = await import("../src/core/boss-cards.js");
  const wShard = new World({ seed: 504, weapon: "lanternGun", threat: 0, ws: {} });
  wShard.arena.obs = [];
  wShard.enemies.length = 0;
  const target = wShard.spawnEnemy("ironGolem", 2, 0, { noVariant: true });
  target.spawnT = 0;
  wShard.hash.build(wShard.enemies);
  wShard.splinters = [{ x: 1.9, y: 0, vx: 12, vy: 0, dmg: 30, life: 1, glass: false }];
  updateBossCards(wShard, 1 / 60);
  assert.ok((wShard.dmgSrc.shard || 0) > 0, "Ice Crystal splinter must record under dmgSrc.shard");
  assert.equal(wShard.dmgSrc.fang || 0, 0, "Ice Crystal splinter must not leak into dmgSrc.fang");
});

test("Masterwork evolutions validate prerequisites and Bomb Maker lobs kegs onto flanks", async () => {
  const { upgradesById } = await import("../src/data/upgrades.js");
  const { updateEnemy } = await import("../src/core/boss-ai.js");

  // 1. Every Masterwork evolution references valid prerequisites and becomes offerable when met
  const evos = upgradeList.filter((u) => u.evo);
  assert.ok(evos.length >= 10);
  for (const evo of evos) {
    assert.equal(evo.rarity, 5, `${evo.id}: evolution must be rarity 5`);
    for (const [reqId, reqLv] of Object.entries(evo.evo)) {
      assert.ok(upgradesById[reqId], `${evo.id}: unknown prerequisite ${reqId}`);
      assert.ok(reqLv >= 1 && reqLv <= (upgradesById[reqId].max || 99), `${evo.id}: invalid req level for ${reqId}`);
    }
  }
  const wOffer = new World({ seed: 601, weapon: "lanternGun", threat: 0, ws: {} });
  wOffer.up = { orbit: 3, shield: 1 }; // prerequisites for Gilded Halo ('halo')
  let sawHalo = false;
  for (let i = 0; i < 12 && !sawHalo; i++) {
    const offer = wOffer.makeOffer();
    assert.equal(new Set(offer).size, offer.length, "offer must never contain duplicate cards");
    for (const id of offer) assert.ok(upgradesById[id], `offer returned unknown card ${id}`);
    if (offer.includes("halo")) sawHalo = true;
  }
  assert.equal(sawHalo, true, "satisfied Masterwork evolution must appear in craft offers");

  // 2. Bomb Maker (sapper) lobs timed kegs onto the player's flank, distinct from Mine Cart (minebot)
  const wAi = new World({ seed: 602, weapon: "lanternGun", threat: 0, ws: {} });
  wAi.arena.obs = [];
  wAi.player.x = 7;
  wAi.player.y = 0;
  const bombMaker = wAi.spawnEnemy("bombMaker", 0, 0, { noVariant: true });
  const mineCart = wAi.spawnEnemy("mineCart", 0, 0, { noVariant: true });
  Object.assign(bombMaker, { spawnT: 0, t: 0, los: true });
  Object.assign(mineCart, { spawnT: 0, t: 0, los: true });
  wAi.hazards.length = 0;
  updateEnemy(wAi, mineCart, 1 / 60);
  const mineH = wAi.hazards.find((h) => h.kind === "mine");
  assert.ok(mineH, "minebot must plant a mine hazard");
  assert.ok(Math.hypot(mineH.x - mineCart.x, mineH.y - mineCart.y) < 0.2, "minebot plants at its own feet");
  wAi.hazards.length = 0;
  updateEnemy(wAi, bombMaker, 1 / 60);
  const sapperH = wAi.hazards.find((h) => h.kind === "bombMaker");
  assert.ok(sapperH, "sapper must lob a powder-keg hazard");
  assert.ok(Number.isFinite(sapperH.sx) && Number.isFinite(sapperH.sy), "sapper hazard must record lob origin");
  assert.ok(Math.hypot(sapperH.x - bombMaker.x, sapperH.y - bombMaker.y) > 3, "sapper lobs onto the player's flank");
});

test("regression: Blossom Stag briar-row corridor beams span the arena and damage the player", async () => {
  const { updateBoss } = await import("../src/core/boss-ai.js");
  const w = new World({ seed: 701, weapon: "lanternGun", threat: 0, ws: {} });
  w.route = ["blossomMeadow"];
  w.startWave(5);
  w.arena.obs = [];
  w.enemies.length = 0;
  w.beams.length = 0;
  const boss = w.spawnBoss("blossomStag");
  boss.spawnT = 0;
  boss.st = "briarRows";
  boss.n = 0;
  boss.t = 0;
  w.player.x = 0;
  w.player.y = 0;
  w.player.iT = 0;
  w.player.dashT = 0;
  w.player.shield = false;
  updateBoss(w, boss, 0.1);
  assert.ok(w.beams.length >= 4, "Blossom Stag briar rows must spawn corridor beams");
  // Advance past warn into live beam phase
  const firstWarn = w.beams[0].warn;
  w.updateBeams(firstWarn + 0.05);
  for (const beam of w.beams) {
    assert.ok(beam.cur > 5, `corridor beam must span the arena (got cur=${beam.cur})`);
  }
  // Place player directly on a live corridor beam and confirm real damage
  const liveBeam = w.beams.find((b) => b.live && b.cur > 5);
  assert.ok(liveBeam, "at least one corridor beam must be live");
  w.player.x = liveBeam.x + Math.cos(liveBeam.a) * (liveBeam.cur * 0.5);
  w.player.y = liveBeam.y + Math.sin(liveBeam.a) * (liveBeam.cur * 0.5);
  w.player.iT = 0;
  const hpBefore = w.player.hp;
  w.updateBeams(1 / 60);
  assert.ok(w.player.hp < hpBefore, "live briarRows corridor beam must damage the player");
});

test("regression: Sand Dragon diveT sets ghost=true and mirage/rise resolve inside arena bounds", async () => {
  const { updateBoss } = await import("../src/core/boss-ai.js");
  const w = new World({ seed: 702, weapon: "lanternGun", threat: 0, ws: {} });
  w.route = ["sunDunes"];
  w.startWave(5);
  w.enemies.length = 0;
  const boss = w.spawnBoss("sandDragon");
  boss.spawnT = 0;
  boss.diveT = 0.5;
  updateBoss(w, boss, 0.05);
  assert.equal(boss.ghost, true, "submerged Sand Dragon (diveT > 0) must be untargetable (ghost=true)");
  boss.diveT = 0.02;
  updateBoss(w, boss, 0.05);
  assert.equal(boss.ghost, false, "surfacing Sand Dragon must restore ghost=false");
  // Trigger mirage phase and verify position stays strictly inside arena and unobstructed
  boss.st = "sandstorm";
  boss.n = 0;
  boss.t = 0;
  w.player.x = w.arena.W - 2.0;
  w.player.y = w.arena.H - 2.0;
  for (let i = 0; i < 40; i++) updateBoss(w, boss, 0.05);
  assert.equal(
    w.arena.outside(boss.x, boss.y, boss.r * 0.5),
    false,
    "Sand Dragon mirage must stay inside arena bounds",
  );
});

test("regression: shardfield splinters and fang lances pierce across kills", async () => {
  const { updateBossCards } = await import("../src/core/boss-cards.js");
  // 1. Ice Crystal splinter pierces through a fatal hit into the second enemy behind it
  const w1 = new World({ seed: 704, weapon: "lanternGun", threat: 0, ws: {} });
  w1.arena.obs = [];
  w1.enemies.length = 0;
  const a1 = w1.spawnEnemy("hedgehog", 1.0, 0, { noVariant: true });
  const a2 = w1.spawnEnemy("hedgehog", 2.0, 0, { noVariant: true });
  a1.spawnT = a2.spawnT = 0;
  a1.hp = 5; // dies immediately to the splinter
  a2.hp = a2.maxHp = 500;
  w1.hash.build(w1.enemies);
  w1.splinters = [{ x: 0.4, y: 0, vx: 20, vy: 0, dmg: 30, life: 1, glass: false, pierce: 2, hits: [] }];
  for (let i = 0; i < 12; i++) {
    w1.hash.build(w1.enemies);
    updateBossCards(w1, 1 / 60);
  }
  assert.equal(a1.dead, true, "first foe dies to shardfield splinter");
  assert.ok(a2.hp < 500, "shardfield splinter must pierce across the kill and hit the second foe");

  // 2. Sand Dragon fang lance pierces through a fatal hit into the second enemy behind it
  const w2 = new World({ seed: 705, weapon: "lanternGun", threat: 0, ws: {} });
  w2.arena.obs = [];
  w2.enemies.length = 0;
  const b1 = w2.spawnEnemy("hedgehog", 1.0, 0, { noVariant: true });
  const b2 = w2.spawnEnemy("hedgehog", 2.1, 0, { noVariant: true });
  b1.spawnT = b2.spawnT = 0;
  b1.hp = 5;
  b2.hp = b2.maxHp = 500;
  w2.hash.build(w2.enemies);
  w2.splinters = [{ x: 0.4, y: 0, vx: 24, vy: 0, dmg: 40, life: 1, glass: true, pierce: 4, hits: [] }];
  for (let i = 0; i < 12; i++) {
    w2.hash.build(w2.enemies);
    updateBossCards(w2, 1 / 60);
  }
  assert.equal(b1.dead, true, "first foe dies to fang lance");
  assert.ok(b2.hp < 500, "fang lance must pierce across the kill and hit the second foe");
});

test("Boss Waves offer a guaranteed Relic as a bonus slot", () => {
  const w = new World({ seed: 706, weapon: "lanternGun", threat: 0, ws: {} });
  w.route = ["blossomMeadow"];
  w.startWave(7);
  w.offerBoss = true;
  w.beginChoice();
  assert.equal(w.offer.length, 4, "Boss Wave must grant 3 regular upgrades + 1 guaranteed bonus Relic slot");
  assert.ok(w.offerExclusive && w.offer[0] === w.offerExclusive, "Relic occupies dedicated slot 0");
  // With Workshop Insight, Boss Wave grants 4 regular + 1 Relic = 5 cards
  const wInsight = new World({ seed: 706, weapon: "lanternGun", threat: 0, ws: { extraChoice: 1 } });
  wInsight.route = ["blossomMeadow"];
  wInsight.startWave(7);
  wInsight.offerBoss = true;
  wInsight.beginChoice();
  assert.equal(wInsight.offer.length, 5, "Boss Wave with Insight must grant 4 regular + 1 bonus Relic = 5 cards");
});

test("Perfect Dash rewards exactly one near miss early in the dash, without Mirror Shield", () => {
  const w = new World({ seed: 921, weapon: "lanternGun", threat: 0 });
  const p = w.player;
  w.hold = true;
  for (let i = 0; i < 3; i++) w.shoot(p.x + 0.55, p.y + 0.32, 0, 0, 50, { solid: false });
  w.step(1 / 60, { dash: true, mx: 1 });
  assert.equal(w.fx.filter(({ k }) => k === "graze").length, 1);
  assert.equal(p.fireBurst, 8);
  assert.equal(p.hp, w.stats.maxHp);
  assert.ok(p.dashCdT < w.stats.dashCd - 0.3);
  assert.ok(w.hitstopT > 0);

  w.time += 0.13;
  p.grazedDash = false;
  w.updateEBullets(1 / 60);
  assert.equal(w.fx.filter(({ k }) => k === "graze").length, 1, "late dash cannot graze");
});

test("Micro-hitstop coalesces a burst of crits and prioritizes heavier impacts", () => {
  const w = new World({ seed: 922, weapon: "lanternGun", threat: 0 });
  const e = w.spawnEnemy("hedgehog", 4, 2, {});
  e.maxHp = e.hp = 1000;
  w.hurtEnemy(e, 3, 1, 0, 0, true);
  assert.equal(w.hitstopT, 0.014);
  w.hurtEnemy(e, 3, 1, 0, 0, true, "weapon", { superCrit: true });
  assert.equal(w.hitstopT, 0.028);
  w.time += 0.1;
  w.hitstopT = 0;
  w.hurtEnemy(e, 3, 1, 0, 0, true);
  assert.equal(w.hitstopT, 0);
  w.player.fireBurst = 100;
  w.fireBurst();
  assert.ok(w.hitstopT >= 0.065);
});

test("Guardian recovery openings boost damage for all six fights and cannot skip phases", async () => {
  const { updateBoss, bossPatterns } = await import("../src/core/boss-ai.js");
  for (const [id, patterns] of Object.entries(bossPatterns)) {
    const w = new World({ seed: 923, weapon: "lanternGun", threat: 0 });
    const boss = w.spawnBoss(id);
    boss.spawnT = 0;
    for (let i = 0; i < 500 && !boss.openT; i++) updateBoss(w, boss, 1 / 60);
    assert.ok(boss.openT > 0 && boss.openT <= 0.85, `${id} opens after ${patterns[0]}`);
    const hp = boss.hp;
    w.hurtEnemy(boss, 10, 1, 0, 0, false);
    assert.ok(Math.abs(hp - boss.hp - 12) < 1e-8, id);
    w.hurtEnemy(boss, 1e6, 1, 0, 0, false);
    const gate = boss.hp;
    w.hurtEnemy(boss, 1e6, 1, 0, 0, false);
    assert.equal(boss.hp, gate, id);
    updateBoss(w, boss, 1 / 60);
    assert.equal(boss.phaseN, 2, id);
    assert.equal(boss.openT, 0, id);
  }
});

test("Seven native arm traits affect real shots and Heat Crack has a per-foe cooldown", () => {
  const setup = (weapon) => {
    const w = new World({ seed: 924, weapon, threat: 0 });
    w.stats.crit = 0;
    const e = w.spawnEnemy("hedgehog", 3, 2, {});
    e.hp = e.maxHp = 1000;
    w.hash.build(w.enemies);
    return [w, e];
  };
  const hit = (weapon, build = {}) => {
    const [w, e] = setup(weapon);
    w.fire(0);
    Object.assign(w.pb[0], build);
    w.bulletHit(w.pb[0], e);
    return 1000 - e.hp;
  };
  const [lanternGun] = setup("lanternGun");
  for (let i = 0; i < 4; i++) lanternGun.fire(0);
  assert.deepEqual(
    lanternGun.fx.filter((ev) => ev.k === "shot").map((ev) => ev.lanternBeat),
    [false, false, false, true],
  );
  assert.equal(lanternGun.pb[3].dmg, lanternGun.pb[0].dmg * 1.3);
  assert.ok(hit("brassShotgun", { age: 0.05 }) > hit("brassShotgun", { age: 0.3 }));
  assert.ok(hit("sparkWand") > weaponDefs.sparkWand.dmg);
  assert.ok(hit("starSpear", { pierceCount: 2 }) > hit("starSpear"));
  assert.ok(hit("emberLauncher") > weaponDefs.emberLauncher.dmg + weaponDefs.emberLauncher.explodeDmg);
  assert.ok(hit("ringBlade", { back: true }) > hit("ringBlade"));
  const [fireBellows, chilled] = setup("fireBellows");
  chilled.frostT = 2;
  fireBellows.fire(0);
  fireBellows.bulletHit(fireBellows.pb[0], chilled);
  chilled.frostT = 2;
  fireBellows.fire(0);
  fireBellows.bulletHit(fireBellows.pb[1], chilled);
  assert.equal(fireBellows.fx.filter((event) => event.k === "shatter" && event.thermal).length, 1);
  assert.ok(1000 - chilled.hp > weaponDefs.fireBellows.dmg * 2 + 12);
});

test("Wave pacing shortens downtime and keeps uncollected clear rewards", async () => {
  const { planWave } = await import("../src/core/waves.js");
  const { makeRng } = await import("../src/core/util.js");
  const w = new World({ seed: 925, weapon: "lanternGun", threat: 0 });
  const plan = planWave(makeRng(925), 20, w.tm, false, "blossomMeadow");
  assert.ok(plan.length > 1);
  assert.ok(plan.every((group) => group.gap < 2.55));
  w.state = "cleared";
  w.stateT = 2.71;
  w.player.hp = 50;
  w.pickups.push(w.mkPickup("heal", 4, 2, 10), w.mkPickup("shard", 4, 2, 5));
  w.checkWaveEnd();
  assert.equal(w.state, "choose");
  assert.equal(w.shards, 5);
  assert.equal(w.player.hp, 60);
});

test("A Masterwork favors the active arm and deweights a prior offer while respecting seals", async () => {
  const { rollUpgradeOffer } = await import("../src/core/waves.js");
  const owned = { rate: 2, extraShots: 1, orbit: 2, shield: 1 };
  const roll = (n, exclude = [], banned = []) =>
    rollUpgradeOffer({ next: () => n }, owned, 10, 1, 1, false, exclude, "lanternGun", banned)[0];
  assert.equal(roll(0.35), "sunGun");
  assert.equal(roll(0.35, ["sunGun"]), "halo");
  assert.equal(roll(0.99, [], ["sunGun"]), "halo");
  assert.equal(roll(0.99, [], ["halo"]), "sunGun");
});

test("Hot Shot is offered only once something can set enemies alight", async () => {
  const { rollUpgradeOffer } = await import("../src/core/waves.js");
  const { makeRng } = await import("../src/core/util.js");
  const offered = (weapon, owned = {}) => {
    const rng = makeRng(63);
    for (let i = 0; i < 400; i++)
      if (rollUpgradeOffer(rng, owned, 10, 1, 3, false, [], weapon).includes("hotShot")) return true;
    return false;
  };
  assert.equal(offered("lanternGun"), false);
  assert.equal(offered("lanternGun", { burningShot: 1 }), true);
  assert.equal(offered("lanternGun", { fireBell: 1 }), true);
  assert.equal(offered("fireBellows"), true);
});

test("a third Ring Blade still adds damage on a single target instead of flying wide", async () => {
  const { weaponDefs } = await import("../src/data/weapons.js");
  const { fan, r } = weaponDefs.ringBlade;
  assert.ok(5 * Math.sin(fan) < r + 0.7, "the outer blades of a three-blade throw reach a target 5 m away");
});

test("Endless burst cap eases in at wave 60, refills after its window and exempts Fire Burst", async () => {
  const { burstFraction, BURST_WINDOW } = await import("../src/core/difficulty.js");
  assert.equal(burstFraction(59), 1);
  assert.equal(burstFraction(60), 0.97);
  assert.ok(burstFraction(120) > 0.6);
  assert.equal(burstFraction(420), 0.28);
  const w = new World({ seed: 926, weapon: "lanternGun", threat: 0 });
  w.endless = true;
  w.startWave(60);
  const e = w.spawnEnemy("hedgehog", 4, 5, {});
  e.hp = e.maxHp = 100;
  w.hurtEnemy(e, 1000, 1, 0, 0, false);
  assert.equal(e.hp, 3);
  w.hurtEnemy(e, 1000, 1, 0, 0, false);
  assert.equal(e.hp, 3);
  const second = w.spawnEnemy("hedgehog", 4, 5, {});
  second.hp = second.maxHp = 100;
  w.hurtEnemy(second, 1000, 1, 0, 0, false);
  w.hurtEnemy(second, 5, 1, 0, 0, false, "fireBurst");
  assert.equal(second.dead, true);
  w.time += BURST_WINDOW + 0.01;
  w.hurtEnemy(e, 5, 1, 0, 0, false);
  assert.equal(e.dead, true);
});

test("the storybook interlude between areas persists through a sanitized checkpoint", () => {
  const w = new World({ seed: 927, weapon: "lanternGun", threat: 0 });
  w.startWave(7);
  w.state = "choose";
  w.offer = ["rate"];
  w.shards = 52;
  assert.ok(w.choose("rate"));
  assert.equal(w.state, "interlude");
  const snap = cleanRun(w.snapshot());
  assert.equal(snap.interlude, true);
  const restored = new World({ snap, threat: 0 });
  assert.equal(restored.state, "interlude");
  assert.equal(restored.shards, 52);
  // the calmed Guardian waits for the Keeper's choice before the road goes on
  assert.equal(restored.guardianChoice, "blossomStag");
  assert.equal(restored.leaveInterlude(), false);
  assert.ok(restored.chooseGuardian("kindle"));
  assert.deepEqual(restored.boons, ["blossomStag:kindle"]);
  assert.ok(restored.leaveInterlude());
  assert.equal(restored.wave, 8);
  assert.equal(restored.state, "fight");
  assert.equal(restored.leaveInterlude(), false);
  assert.equal(restored.snapshot().interlude, undefined);
  // a run saved at the old Roadside Forge (5.17 and earlier) resumes at the interlude
  const old = cleanRun({ ...w.snapshot(), interlude: undefined, anvil: ["repair"] });
  assert.equal(new World({ snap: old, threat: 0 }).state, "interlude");
});

test("a gun at the edge of cover cannot fire through a wall between the body and muzzle", () => {
  const w = new World({ seed: 929, weapon: "lanternGun", threat: 0 });
  w.player.x = w.player.y = 0;
  w.arena.obs = [{ t: "b", x: 0.72, y: 0.2, w: 0.02, h: 0.45 }];
  w.fire(0);
  const event = w.fx.find(({ k }) => k === "shot");
  assert.equal(event.blocked, true);
  assert.ok(Math.abs(event.x - 0.7) < 1e-6);
  assert.equal(w.pb.length, 0);
  assert.ok(w.fx.some(({ k }) => k === "spark"));
});

test("auto aim drops a covered favorite and acquires a clear target before the AI sight cache updates", () => {
  const w = new World({ seed: 929, weapon: "lanternGun", threat: 0 });
  w.player.x = w.player.y = 0;
  w.arena.obs = [{ t: "b", x: 2.6, y: 0, w: 0.3, h: 0.55 }];
  const covered = w.spawnEnemy("hedgehog", 4, 0, {});
  const clear = w.spawnEnemy("hedgehog", 0, 7, {});
  Object.assign(covered, { spawnT: 0, los: true });
  Object.assign(clear, { spawnT: 0, los: false });
  w.player.target = covered;
  assert.equal(w.pickTarget(), clear);
});

test("auto aim prefers a vulnerable target over a closer phase shield", () => {
  const w = new World({ seed: 929, weapon: "lanternGun", threat: 0 });
  w.player.x = w.player.y = 0;
  w.arena.obs = [];
  const boss = w.spawnBoss("blossomStag");
  const enemy = w.spawnEnemy("hedgehog", 0, 15, {});
  Object.assign(boss, { x: 3, y: 0, spawnT: 0, shielded: true });
  enemy.spawnT = 0;
  w.player.target = boss;
  assert.equal(w.pickTarget(), enemy);
  w.enemies.reverse();
  assert.equal(w.pickTarget(), enemy);
  w.arena.obs = [{ t: "b", x: 0, y: 6, w: 1, h: 0.5 }];
  assert.equal(w.pickTarget(), boss);
});

test("aim assist uses the enemy's position while unassisted mouse aim reaches the cursor from the muzzle", () => {
  const w = new World({ seed: 929, weapon: "lanternGun", threat: 0 });
  w.player.x = w.player.y = 0;
  w.arena.obs = [];
  const enemy = w.spawnEnemy("hedgehog", 4, 0.35, {});
  enemy.spawnT = 0;
  const mouse = { ax: 1, ay: 0, aim: true, aimX: 12, aimY: 0, aimOnly: true, mx: 0, my: 1 };
  for (const assist of [true, false]) {
    w.updatePlayer(1 / 60, { ...mouse, assist });
    const { x, y, aim } = w.player;
    const target = assist ? enemy : { x: mouse.aimX, y: mouse.aimY };
    const muzzle = muzzlePoint(w.stats.weapon, x, y, aim);
    assert.ok(Math.abs((target.x - muzzle.x) * Math.sin(aim) - (target.y - muzzle.y) * Math.cos(aim)) < 1e-8);
    assert.equal(w.player.firing, false);
  }
  assert.equal(w.pb.length, 0);
});

test("manual aim assist keeps the closest angular match when spawn order changes", () => {
  const w = new World({ seed: 4 });
  w.arena.obs = [];
  const targets = [0, 0.02, 0.045].map((angle) => {
    const e = w.spawnEnemy("hedgehog", w.player.x + 12 * Math.cos(angle), w.player.y + 12 * Math.sin(angle));
    e.spawnT = 0;
    return e;
  });
  const aligned = w.targetAim(targets[0]);
  assert.notEqual(aligned, null);
  assert.equal(w.assistAim(0), aligned);
  w.enemies.reverse();
  assert.equal(w.assistAim(0), aligned);
});

test("Echo Shot repeats its direction from the current muzzle without advancing the shot count", () => {
  const w = new World({ seed: 929, weapon: "lanternGun", threat: 0 });
  w.arena.obs = [];
  Object.assign(w.player, { x: 0, y: 0, aim: 0, shotN: 3 });
  w.stats.echo = 1;
  w.fire(w.player.aim);
  const original = w.pb[0];
  const [echo] = w.player.echoQueue;
  Object.assign(w.player, { x: 5, y: -3, aim: Math.PI });
  w.fire(echo.angle, echo);
  const duplicate = w.pb[1];
  const mouth = w.shotOrigin(echo.angle);
  assert.deepEqual([duplicate.x, duplicate.y], [mouth.x, mouth.y]);
  assert.ok(duplicate.vx > 0);
  assert.equal(w.player.shotN, 4);
  assert.equal(duplicate.launch.echoOf, original.launch);
});

test("Back Shot respects cover and a long barrel still lands point-blank shots", () => {
  const w = new World({ seed: 929, weapon: "starSpear", threat: 0 });
  w.player.x = w.player.y = 0;
  w.arena.obs = [{ t: "b", x: -0.65, y: 0, w: 0.025, h: 0.4 }];
  w.stats.rear = 1;
  w.fire(0);
  assert.equal(w.pb.length, 1);
  const close = w.spawnEnemy("hedgehog", 0.68, 0.36, {});
  Object.assign(close, { spawnT: 0, r: 0.25 });
  w.hash.build(w.enemies);
  w.updatePBullets(1 / 60);
  assert.ok(close.hp < close.maxHp);
});

test("Ring Blade returns to the weapon instead of disappearing into the player's body", () => {
  const w = new World({ seed: 929, weapon: "ringBlade", threat: 0 });
  w.player.x = w.player.y = w.player.aim = 0;
  w.arena.obs = [];
  w.fire(0);
  const bullet = w.pb[0];
  Object.assign(bullet, { back: true, age: 0.8, vx: 0, vy: 0 });
  w.updatePBullets(1 / 60);
  assert.equal(bullet.life, 0);
});

test("player shots still detonate Ember-Pots and Crucible Bombs", () => {
  for (const crucibleBomb of [false, true]) {
    const w = new World({ seed: 731, weapon: "lanternGun", threat: 0 });
    Object.assign(w.player, { x: 0, y: 0, iT: 0 });
    w.arena.obs = [];
    const target = w.spawnEnemy("ironGolem", 3.4, 1.8, { noVariant: true });
    target.spawnT = 0;
    const hp = target.hp;
    w.hash.build(w.enemies);
    w.hazard({ x: 2, y: 0, r: 2.8, dmg: 25, delay: 2, shootable: true, crucibleBomb });
    w.fire(0);
    for (let i = 0; i < 6 && !w.hazards[0].shotByPlayer; i++) w.updatePBullets(1 / 60);
    assert.equal(w.hazards[0].shotByPlayer, true);
    w.updateHazards(1 / 60);
    assert.ok(target.hp < hp);
    assert.equal(w.player.hp, w.stats.maxHp);
  }
});

test("Blossom Stag's petalVolley warns at four positions and still fires its ring", async () => {
  const { updateBoss } = await import("../src/core/boss-ai.js");
  const w = new World({ seed: 731, weapon: "lanternGun", threat: 0 });
  const boss = w.spawnBoss("blossomStag");
  Object.assign(boss, { st: "petalVolley", n: 0, t: 0, introT: 0, spawnT: 0 });
  updateBoss(w, boss, 1 / 60);
  assert.equal(w.hazards.filter(({ src, delay }) => src === "blossomStag" && delay === 1).length, 4);
  updateBoss(w, boss, 1);
  assert.ok(w.eb.length >= 12);
});

test("zero-damage emergence and dash practice leave the player's health alone", () => {
  const w = new World({ seed: 42 });
  const { x, y, hp } = w.player;
  w.player.iT = 0;
  w.hazard({ x, y, r: 2.2, delay: 0.55, dmg: 0, kind: "stomp", src: "sandDragon" });
  assert.equal(w.hazards[0].dmg, 0);
  w.hazard({ x, y, r: 2.2, delay: 0.55, dmg: 0, kind: "dashPractice" });
  w.updateHazards(0.6);
  assert.equal(w.player.hp, hp);
  assert.ok(w.fx.some((event) => event.k === "dashPractice"));
});

test("overlapping Dust Devils share one damage interval", () => {
  const run = (count) => {
    const w = new World({ seed: 42 });
    const { x, y } = w.player;
    w.player.iT = 0;
    w.arena.devils = Array.from({ length: count }, (_, i) => ({
      x: i === 2 ? x + 7 : x,
      y,
      r: 2,
      a: 0,
      ph: i,
      spd: 0,
    }));
    w.updateFeatures(1 / 60);
    assert.equal(w.player.devilT, 0.5);
    const first = w.player.hp;
    for (let i = 0; i < 28; i++) w.updateFeatures(1 / 60);
    assert.equal(w.player.hp, first);
    for (let i = 0; i < 4; i++) w.updateFeatures(1 / 60);
    assert.ok(w.player.hp < first);
    return w.player.hp;
  };
  assert.equal(run(1), run(3));
});

test("wisp and weak weapon hits preserve an existing stronger burn", () => {
  const w = new World({ seed: 42 });
  w.stats.burningShot = 0.5;
  const target = w.spawnEnemy("ironGolem", 5, 0, { noVariant: true });
  Object.assign(target, { spawnT: 0, hp: 10000, maxHp: 10000, burnT: 2, burnDps: 240, burnStacks: 5 });
  w.fire(0);
  for (const wing of [true, false]) {
    w.bulletHit({ ...w.pb[0], hits: [], dmg: 1, wing }, target);
    assert.equal(target.burnDps, 240);
  }
});

test("a boss shield stops critical hit procs and leaves nearby enemies unharmed", () => {
  const w = new World({ seed: 42 });
  w.arena.obs = [];
  const boss = w.spawnBoss("blossomStag");
  Object.assign(boss, { x: 5, y: 0, shielded: true, spawnT: 0 });
  const other = w.spawnEnemy("ironGolem", 5, 1, { noVariant: true });
  other.spawnT = 0;
  const hp = other.hp;
  Object.assign(w.stats, { crit: 1, superCrit: 2, chain: 2, arc: 1, arcJumps: 2, payloadR: 3, payloadF: 0.5 });
  w.hash.build(w.enemies);
  w.fire(0);
  const bullet = { ...w.pb[0], solarSplash: 2, hits: [] };
  w.fx = [];
  w.bulletHit(bullet, boss);
  assert.equal(other.hp, hp);
  assert.deepEqual(
    w.fx.map(({ k }) => k),
    ["ping"],
  );
  assert.equal(bullet.life, 0);
});

test("a shattered glass spire unblocks its flow-field cell", () => {
  const w = new World({ seed: 42 });
  w.arena.obs = [{ t: "c", x: 2, y: 0, r: 0.75, glassSpire: true }];
  const { flow } = w.arena;
  flow.rebuildObstacles();
  const cell = flow.idx(2, 0);
  assert.equal(flow.block[cell], 1);
  w.beam({ x: 0, y: 0, a: 0, len: 12, w: 1, warn: 0, skin: "sun", src: "sandDragon" });
  w.updateBeams(1 / 60);
  assert.equal(w.arena.obs.length, 0);
  assert.equal(flow.block[cell], 0);
});

test("a blocked Brass Shotgun volley triggers one payload using its local Dash Boost bonus", () => {
  const w = new World({ seed: 42, weapon: "brassShotgun" });
  w.stats.payloadR = 2;
  w.stats.payloadF = 1;
  w.stats.slip = 1;
  w.player.slipT = 1;
  w.arena.obs = [{ t: "b", x: w.player.x + 0.55, y: w.player.y, w: 0.15, h: 1 }];
  const dmgMul = w.stats.dmgMul;
  const blasts = [];
  w.explode = (x, y, r, damage) => blasts.push({ damage, dmgMul: w.stats.dmgMul });
  w.fire(0);
  assert.equal(w.pb.length, 0);
  assert.deepEqual(blasts, [{ damage: weaponDefs.brassShotgun.dmg * dmgMul * 1.3, dmgMul }]);
});

test("momentum damage and collision radius stop growing on a long piercing shot", () => {
  const w = new World({ seed: 42, weapon: "ringBlade" });
  w.stats.momentum = 2;
  w.fire(0);
  const bullet = w.pb[0],
    base = bullet.dmg;
  bullet.pierce = 999;
  for (let i = 0; i < 20; i++) {
    const enemy = w.spawnEnemy("ironGolem", 5, 0, { noVariant: true });
    enemy.hp = enemy.maxHp = 100000;
    w.bulletHit(bullet, enemy);
  }
  assert.ok(bullet.dmg < base * 4);
  assert.equal(bullet.pierceCount, 20);
});

test("42-wave pacing bounds late-run swarms, promotes elites, and keeps Star Hall climactic", async () => {
  const { planWave } = await import("../src/core/waves.js");
  const { makeRng } = await import("../src/core/util.js");
  const { RL_BIOME_INFO } = await import("../src/data/biomes.js");
  const tm = { budget: 1, elite: 0 };
  for (const biome of Object.keys(RL_BIOME_INFO)) {
    const groups = planWave(makeRng(777), 41, tm, false, biome);
    const total = groups.reduce((n, g) => n + g.members.length, 0);
    const elites = groups.reduce((n, g) => n + g.members.filter((m) => m.elite).length, 0);
    assert.ok(total >= 42 && total <= 92, `${biome} W41 total=${total} out of [42..92]`);
    assert.ok(elites >= 6, `${biome} W41 elites=${elites} should reflect late-wave threat`);
  }
});

test("late-run Master Crafts frostShatter, starEcho, and venomNova apply their combat synergies", async () => {
  const { computeStats } = await import("../src/core/stats.js");
  // Glacier Break: chilled enemy shatters on death and chills neighbors
  const w1 = new World({ seed: 101, weapon: "lanternGun" });
  w1.up.frostShatter = 1;
  w1.stats = computeStats(w1.weapon, w1.up, w1.ws);
  const a = w1.spawnEnemy("hedgehog", 0, 0, { noVariant: true });
  const b = w1.spawnEnemy("hedgehog", 1.8, 0, { noVariant: true });
  a.spawnT = b.spawnT = 0;
  a.frostT = 2;
  a.hp = 1;
  w1.hash.build(w1.enemies);
  w1.hurtEnemy(a, 10, 1, 0, 0, false);
  assert.equal(a.dead, true);
  assert.ok(b.frostT >= 2, "frostShatter should chill nearby enemies on shattered kill");

  // Blight Bloom: doubles Healing Drops heal and spreads glaze on death
  const w2 = new World({ seed: 102, weapon: "lanternGun" });
  w2.up.healingDrops = 2;
  w2.stats = computeStats(w2.weapon, w2.up, w2.ws);
  const baseHeal = w2.stats.siphonHp;
  w2.up.venomNova = 1;
  w2.stats = computeStats(w2.weapon, w2.up, w2.ws);
  assert.equal(w2.stats.siphonHp, baseHeal * 2);
  const c = w2.spawnEnemy("hedgehog", 0, 0, { noVariant: true });
  const d = w2.spawnEnemy("hedgehog", 2.2, 0, { noVariant: true });
  c.spawnT = d.spawnT = 0;
  c.glazeT = 3;
  c.hp = 1;
  w2.hash.build(w2.enemies);
  w2.hurtEnemy(c, 10, 1, 0, 0, false);
  assert.equal(c.dead, true);
  assert.ok(d.glazeT >= 3, "venomNova should spread glaze to nearby enemies on death");

  // Astral Chorus: Super-Crit refunds Fire Burst charge and Gravity Bell cooldown
  const w3 = new World({ seed: 103, weapon: "lanternGun" });
  w3.up.crit = 8;
  w3.up.superCrit = 2;
  w3.up.starEcho = 1;
  w3.stats = computeStats(w3.weapon, w3.up, w3.ws);
  w3.player.fireBurst = 20;
  w3.player.gadgetN = 0;
  w3.player.gadgetT = 4.0;
  const target = w3.spawnEnemy("ironGolem", 4, 0, { noVariant: true });
  target.spawnT = 0;
  target.hp = target.maxHp = 5000;
  w3.fire(0, { mul: 0.95 });
  assert.equal(w3.pb[0].isEcho, true);
  w3.bulletHit(w3.pb[0], target);
  assert.ok(w3.player.fireBurst >= 24, "starEcho Super-Crit should add Fire Burst charge");
  assert.equal(w3.player.nova, undefined, "starEcho must not write a stray player.nova");
  assert.ok(w3.player.gadgetT <= 3.5, "starEcho Super-Crit should refund Gravity Bell cooldown");
});

test("partial movement input moves at full speed, stationary dash follows aim/cursor, and Gravity Bell lands on target", () => {
  const full = new World({ seed: 701, weapon: "lanternGun" });
  const partial = new World({ seed: 701, weapon: "lanternGun" });
  const deadzone = new World({ seed: 701, weapon: "lanternGun" });
  for (let i = 0; i < 12; i++) {
    full.step(1 / 60, { mx: 1, my: 0 });
    partial.step(1 / 60, { mx: 0.2, my: 0 });
    deadzone.step(1 / 60, { mx: 0.05, my: 0 });
  }
  assert.ok(Math.abs(partial.player.x - full.player.x) < 1e-6, "partial stick input must reach full movement speed");
  assert.ok(Math.abs(partial.player.vx - full.player.vx) < 1e-6);
  assert.equal(deadzone.player.moving, false);
  assert.equal(deadzone.player.x, 0);

  // Stationary dash prefers manual aim or desktop cursor look direction over stale walk facing.
  const dashAim = new World({ seed: 702, weapon: "lanternGun" });
  dashAim.player.face = Math.PI;
  dashAim.step(1 / 60, { dash: true, aim: true, ax: 0, ay: 1 });
  assert.ok(dashAim.player.dashY > 0.99, "stationary dash with manual aim should follow aim direction");

  const dashLook = new World({ seed: 703, weapon: "lanternGun" });
  dashLook.player.face = Math.PI;
  dashLook.step(1 / 60, { dash: true, hasLook: true, lookX: 1, lookY: 0 });
  assert.ok(dashLook.player.dashX > 0.99, "stationary dash with mouse cursor should follow cursor direction");

  // Gravity Bell lands directly at desktop cursor coordinates and snaps to visible enemies along touch aim ray.
  const bell = new World({ seed: 704, weapon: "lanternGun" });
  bell.arena.obs = [];
  bell.player.x = bell.player.y = 0;
  const cursorTarget = bell.singularityTarget({ aim: true, ax: 1, ay: 0, aimX: 4.5, aimY: 0 });
  assert.ok(Math.abs(cursorTarget.x - 4.5) < 0.01 && Math.abs(cursorTarget.y) < 0.01);

  const foe = bell.spawnEnemy("hedgehog", 5.2, 0.2, { noVariant: true });
  foe.spawnT = 0;
  const stickTarget = bell.singularityTarget({ aim: true, ax: 1, ay: 0 });
  assert.ok(
    Math.abs(stickTarget.dist - Math.hypot(foe.x, foe.y)) < 0.05,
    "touch-aimed Gravity Bell should land on the enemy along the aim ray instead of overshooting to 11m",
  );

  // Wave-clear absorption of a leftover heal orb at full HP should not emit a fake +0 heal event.
  const healW = new World({ seed: 705, weapon: "lanternGun" });
  healW.state = "cleared";
  healW.player.hp = healW.stats.maxHp;
  const orb = healW.mkPickup("heal", healW.player.x, healW.player.y, 20);
  orb.vx = orb.vy = 0;
  healW.pickups = [orb];
  healW.fx.length = 0;
  healW.updatePickups(1 / 60);
  assert.equal(orb.dead, true);
  assert.equal(
    healW.fx.some((ev) => ev.k === "heal"),
    false,
    "full-HP wave-clear heal orb must not emit a zero-HP heal event",
  );
});

test("Healing Stone wards wounded allies before healthy neighbors and heals them when the chant ends", async () => {
  const { ENEMY_HANDLERS } = await import("../src/core/enemy-ai.js");
  const beacon = { id: 1, type: "healingStone", x: 0, y: 0, face: 0, st: 0, t: 0 };
  const fullNear = { id: 2, x: 1, y: 0, r: 0.5, hp: 100, maxHp: 100 };
  const fullFar = { ...fullNear, id: 3, x: 2 };
  const wounded = { ...fullNear, id: 4, x: 4, hp: 40 };
  const enemies = [beacon, fullNear, fullFar, wounded];
  const game = {
    enemies,
    hash: { query: (_x, _y, _r, visit) => enemies.forEach(visit) },
    emit() {},
    rng: { next: () => 0 },
  };
  const context = { dist: 11, ang: 0, cdx: 1, cdy: 0, speed: 1 };
  ENEMY_HANDLERS.healingStone(game, beacon, 0.01, context);
  assert.deepEqual(beacon.tetherIds, [wounded.id, fullNear.id]);
  ENEMY_HANDLERS.healingStone(game, beacon, 1.21, context);
  assert.equal(wounded.hp, 48);
  assert.equal(fullNear.hp, fullNear.maxHp);
  assert.equal(fullFar.wardedT, undefined);
});

test("aim assist does not pull a shot aimed at a shootable bomb onto a nearby enemy", () => {
  const w = new World({ seed: 708, weapon: "lanternGun", threat: 0, ws: {} });
  w.hold = true;
  w.plan = [];
  w.arena.obs = [];
  w.player.x = w.player.y = 0;
  const foe = w.spawnEnemy("hedgehog", 6 * Math.cos(0.14), 6 * Math.sin(0.14), { noVariant: true });
  foe.spawnT = 0;
  assert.ok(w.assistAim(0) != null, "the enemy is inside the assist cone");
  w.hazard({ x: 4.5, y: 0, r: 1.45, delay: 7, dmg: 10, kind: "mine", shootable: true, hitR: 0.72 });
  assert.equal(w.assistAim(0), null, "aiming straight at a live bomb must keep the manual aim");
  w.hazards[0].t = 7;
  assert.ok(w.assistAim(0) != null, "a bomb that already went off no longer blocks the assist");
});

test("Sun Dunes sand slides and Ember Hill basalt plants, while dashes keep their length", () => {
  const dt = 1 / 60;
  const feel = (id) => {
    const w = new World({ seed: 42, weapon: "lanternGun", threat: 0, ws: {} });
    w.startWave(w.route.indexOf(id) * 7 + 2);
    Object.assign(w.arena, { obs: [], ice: [] });
    const p = w.player;
    const run = () => {
      Object.assign(p, { x: -6, y: 0, vx: 0, vy: 0 });
      for (let i = 0; i < 90; i++) w.updatePlayer(dt, { mx: 1, my: 0 });
    };
    run();
    const top = p.vx;
    const x0 = p.x;
    for (let i = 0; i < 90; i++) w.updatePlayer(dt, {});
    const stop = p.x - x0;
    run();
    let turn = 0;
    while (p.vy < 0.9 * top && turn < 2) {
      w.updatePlayer(dt, { mx: 0, my: 1 });
      turn += dt;
    }
    Object.assign(p, { x: -6, y: 0, vx: 0, vy: 0, dashN: 3 });
    w.updatePlayer(dt, { mx: 1, my: 0, dash: true });
    for (let i = 0; i < 90; i++) w.updatePlayer(dt, {});
    return { stop, turn, dash: p.x + 6 };
  };
  const court = feel("blossomMeadow"),
    sand = feel("sunDunes"),
    basalt = feel("emberHill");
  assert.ok(sand.stop > court.stop * 1.25 && sand.stop < court.stop * 1.8, `sand stops in ${sand.stop.toFixed(2)} m`);
  assert.ok(sand.turn > court.turn, "sand ploughs into a turn");
  assert.ok(basalt.stop < court.stop * 0.8, `basalt stops in ${basalt.stop.toFixed(2)} m`);
  for (const ground of [sand, basalt]) assert.ok(Math.abs(ground.dash - court.dash) < 0.25, "a dash keeps its length");
});

test("Hard levels awaken one omen per level as new areas begin, and Endless keeps adding them", async () => {
  const { rlMutatorsFor, hardOmenWaves } = await import("../src/core/mutators.js");
  assert.deepEqual(hardOmenWaves(0), []);
  assert.deepEqual(hardOmenWaves(3), [8, 15, 22]);
  const count = (m) => Object.values(m.mods).reduce((a, b) => a + b, 0);
  for (const threat of [0, 1, 3, 5]) {
    assert.equal(count(rlMutatorsFor("seed", 7, threat)), 0);
    assert.equal(count(rlMutatorsFor("seed", 42, threat)), threat);
    assert.equal(count(rlMutatorsFor("seed", 43, threat)), threat + 1);
  }
  assert.ok(rlMutatorsFor("seed", 8, 1).gained);
  assert.equal(rlMutatorsFor("seed", 9, 1).gained, null);
  assert.equal(rlMutatorsFor("seed", 15, 1).gained, null);
  // Normal runs keep their Endless order
  assert.deepEqual(rlMutatorsFor("seed", 63, 0), rlMutatorsFor("seed", 63));
});

test("the weapon cards' damage per second matches the simulation, alone and against a crowd", async () => {
  const { measureDps } = await import("./support/dps-sim.mjs");
  const { weaponDefs } = await import("../src/data/weapons.js");
  for (const [id, weapon] of Object.entries(weaponDefs)) {
    const [single, crowd] = weapon.cardDps;
    for (const [shown, targets] of [
      [single, 1],
      [crowd, 5],
    ]) {
      const measured = measureDps(id, targets, [1]);
      assert.ok(
        Math.abs(measured / shown - 1) < 0.15,
        `${id} vs ${targets}: card ${shown}, measured ${measured.toFixed(0)}`,
      );
    }
  }
});
