// Game-feel contracts: phone vibration, screen shake budget, kill-chain pitch.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const pkg = JSON.parse(fs.readFileSync(new URL("../package.json", import.meta.url)));
globalThis.__RL_VERSION__ = pkg.version;
globalThis.__RL_BUILD__ = pkg.riftline.build;
const { Haptics, HAPTIC_PATTERNS } = await import("../src/platform/haptics.js");

function fakeNav() {
  const calls = [];
  return { calls, vibrate: (p) => (calls.push(p), true) };
}

test("haptics: everyday events never vibrate and hits do", () => {
  const nav = fakeNav();
  let t = 0;
  const h = new Haptics(nav, () => t);
  const world = { player: { x: 0, y: 0 }, stats: { maxHp: 100 } };
  h.consume([{ k: "shot" }, { k: "kill", elite: false }, { k: "pick" }, { k: "hurt", chip: true, dmg: 2 }], world);
  assert.equal(nav.calls.length, 0);
  h.consume([{ k: "hurt", dmg: 8 }], world);
  assert.deepEqual(nav.calls.at(-1), HAPTIC_PATTERNS.hurt[0]);
  t = 1;
  h.consume([{ k: "hurt", dmg: 30 }], world);
  assert.deepEqual(nav.calls.at(-1), HAPTIC_PATTERNS.hurtHeavy[0]);
});

test("haptics: a big pattern is not cut off by smaller events, and pulses are short", () => {
  const nav = fakeNav();
  let t = 0;
  const h = new Haptics(nav, () => t);
  assert.ok(h.pulse("bossDown"));
  t = 0.1;
  assert.equal(h.pulse("hurt"), false);
  assert.equal(h.pulse("eliteKill"), false);
  t = 2;
  assert.ok(h.pulse("hurt"));
  for (const [name, [pattern]] of Object.entries(HAPTIC_PATTERNS)) {
    const on = pattern.filter((_, i) => i % 2 === 0);
    assert.ok(Math.max(...on) <= 150, `${name} pulse too long`);
  }
});

test("haptics: slams only vibrate near the player, and disabled or unsupported stays silent", () => {
  const nav = fakeNav();
  let t = 0;
  const h = new Haptics(nav, () => t);
  const world = { player: { x: 0, y: 0 }, stats: { maxHp: 100 } };
  h.consume([{ k: "thud", big: true, x: 20, y: 0 }], world);
  assert.equal(nav.calls.length, 0);
  h.consume([{ k: "thud", big: true, x: 3, y: 0 }], world);
  assert.equal(nav.calls.length, 1);
  h.enabled = false;
  t = 5;
  h.consume([{ k: "die" }], world);
  assert.equal(nav.calls.length, 1);
  const none = new Haptics({}, () => 0);
  assert.equal(none.supported, false);
  assert.equal(none.pulse("die"), false);
});

test("screen shake: small hits settle into a light rumble, big moments still land", async () => {
  const { addShake } = await import("../src/render/transient-view.js");
  const r = { shake: 0, motion: 1 };
  for (let i = 0; i < 40; i++) addShake(r, 0.04);
  assert.ok(r.shake <= 0.32 + 1e-9);
  addShake(r, 0.35);
  assert.ok(r.shake > 0.5 && r.shake <= 0.55 + 1e-9);
  addShake(r, 1);
  assert.equal(r.shake, 0.75);
  addShake(r, 0.04);
  assert.equal(r.shake, 0.75, "a small hit never lowers a running big shake");
  const still = { shake: 0, motion: 0 };
  addShake(still, 1);
  assert.equal(still.shake, 0);
});

test("kill chain: quick kills climb, a pause resets", async () => {
  const { advanceKillChain, KILL_CHAIN_WINDOW } = await import("../src/audio/event-router.js");
  const st = {};
  assert.equal(advanceKillChain(st, 0), 1);
  assert.equal(advanceKillChain(st, 0.3), 2);
  assert.equal(advanceKillChain(st, 0.6), 3);
  assert.equal(advanceKillChain(st, 0.6 + KILL_CHAIN_WINDOW + 0.01), 1);
});

test("a Star Ghost holds still on a locked line before it rushes, and throwers warn before they shoot", async () => {
  const { World } = await import("../src/core/world.js");
  const { GHOST_WINDUP, GLINT_WINDUP } = await import("../src/core/enemy-ai.js");
  const arena = (type) => {
    const world = new World({ seed: 4, weapon: "lanternGun", threat: 0, ws: {} });
    world.startWave(1);
    world.plan = [];
    world.planIdx = world.planTotal = 0;
    world.enemies.length = 0;
    world.god = true;
    const enemy = world.spawnEnemy(type, world.player.x + 6, world.player.y, {});
    enemy.hp = enemy.maxHp = 1e9;
    enemy.t = 0;
    return { world, enemy };
  };
  const step = (world) => world.step(1 / 60, { mx: 0, my: 0, ax: 0, ay: 0, auto: false });
  {
    const { world, enemy } = arena("starGhost");
    let held = 0,
      line = null;
    for (let i = 0; i < 1200 && !(line !== null && enemy.st === 2); i++) {
      step(world);
      if (enemy.st === 3) {
        assert.equal(enemy.ghost, false, "it can be hit while it waits");
        line ??= enemy.ta;
        assert.equal(enemy.ta, line, "the line stays locked");
        held += 1 / 60;
      }
    }
    assert.ok(held > GHOST_WINDUP - 0.05, `held for ${held.toFixed(2)} s`);
    assert.ok(Math.abs(Math.cos(line) * enemy.vy - Math.sin(line) * enemy.vx) < 0.5, "it rushes along that line");
  }
  for (const type of ["cinderSlinger", "sunLancer"]) {
    const { world, enemy } = arena(type);
    let warned = -1,
      fired = -1;
    for (let i = 0; i < 1200 && fired < 0; i++) {
      world.fx.length = 0;
      step(world);
      for (const ev of world.fx) {
        if (ev.type !== type) continue;
        if (ev.k === "charge" && warned < 0) warned = i;
        if (ev.k === "eshot") fired = i;
      }
    }
    assert.ok(enemy.hp > 0 && warned >= 0 && fired > warned, `${type} warned at ${warned}, fired at ${fired}`);
    assert.ok((fired - warned) / 60 > GLINT_WINDUP[type] - 0.05, `${type} gives its full warning`);
  }
});
