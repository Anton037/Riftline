// The goal fights of the Lantern Road (data/road.js LAND_GOALS). lamps: stand beside three lanterns to light them.
// hold: last until the timer runs out. nests: break three nests that keep sending enemies. gather: walk over the lost
// lights before they drift away. hunt: fell the champion. The land keeps sending enemies until the goal is met; then the
// rift there closes, the enemies left fade away (no shards) and the craft choice follows.
import { makeRng, hashString } from "./util.js";
import { planWave } from "./waves.js";
import {
  LAND_GOALS,
  LAMP_COUNT,
  LAMP_RADIUS,
  LAMP_SECS,
  NEST_COUNT,
  LIGHT_COUNT,
  LIGHTS_OUT,
  LIGHT_SECS,
  LIGHT_RADIUS,
} from "../data/road.js";
import { killEnemy } from "./combat.js";

// How much of a normal fight's enemies each goal fight brings, and the crowd below which more are sent
const COMPANY = { lamps: [1, 10], hold: [1, 10], nests: [1, 11], gather: [0.85, 9], hunt: [0.75, 7] };
export const goalBudget = (kind) => COMPANY[kind]?.[0] ?? 1;

const NEST_HP = 340;

// `count` spots around the middle of the arena, an even turn apart and a short run from each other
function spotsAround(world, count, salt, r = 1.2) {
  const rng = makeRng(hashString(`${world.seed}:${salt}:${world.wave}`)),
    // W and H are half the arena: the spots stand well apart, but never against the edge
    reach = Math.min(8.5, Math.min(world.arena.W, world.arena.H) - 5),
    turn = rng.next() * Math.PI * 2,
    spots = [];
  for (let i = 0; i < count; i++) {
    let spot = null;
    // first in its own sector, then wherever there is room: never on the middle, where the Keeper arrives
    for (let tries = 0; tries < 80 && !spot; tries++) {
      const a = turn + (i * Math.PI * 2) / count + (rng.next() - 0.5) * (tries < 24 ? 0.7 : Math.PI * 2),
        d = reach * (0.65 + rng.next() * 0.35);
      const x = Math.cos(a) * d,
        y = Math.sin(a) * d;
      if (world.arena.clearForPlacement(x, y, r) && spots.every((s) => Math.hypot(s.x - x, s.y - y) > 4))
        spot = { x, y };
    }
    spot =
      spot ||
      world.arena.nearbyPoint(
        0,
        0,
        r,
        reach,
        spots.map((s) => ({ ...s, r: 2.5 })),
      );
    if (spot) spots.push(spot);
  }
  return spots.length ? spots : [{ x: 0, y: -4 }];
}

export function startGoal(world, kind) {
  const land = world.arena.biome.id,
    def = LAND_GOALS[land]?.[kind];
  if (!def) return;
  const goal = { kind, land, done: false, t: 0, lamps: [], left: def.secs || 0, refills: 0 };
  if (kind === "lamps")
    goal.lamps = spotsAround(world, LAMP_COUNT, "lamps").map(({ x, y }) => ({ x, y, p: 0, lit: false }));
  if (kind === "nests")
    goal.nests = spotsAround(world, NEST_COUNT, "nests", 1.5).map(({ x, y }) => {
      const nest = world.spawnEnemy(def.type, x, y, { noVariant: true, noDrop: true });
      nest.nest = true;
      nest.affix = null;
      nest.shield = nest.shieldMax = 0;
      nest.r = Math.max(0.95, nest.r * 1.25);
      nest.hp = nest.maxHp = NEST_HP * world.hpMul;
      nest.spawnT = nest.spawnDur = 0.8;
      return { x, y, enemy: nest, broken: false };
    });
  if (kind === "gather") {
    goal.got = 0;
    goal.need = LIGHT_COUNT;
    goal.lights = [];
    goal.rng = makeRng(hashString(`${world.seed}:lights:${world.wave}`));
  }
  world.goal = goal;
}

export function lampsLit(goal) {
  return goal ? goal.lamps.filter((l) => l.lit).length : 0;
}
export function nestsBroken(goal) {
  return goal?.nests ? goal.nests.filter((n) => n.broken).length : 0;
}
// How far along the goal is, 0 to 1, for the bar under the step
export function goalProgress(world) {
  const goal = world.goal;
  if (!goal) return 0;
  if (goal.done) return 1;
  switch (goal.kind) {
    case "lamps":
      return goal.lamps.reduce((sum, l) => sum + l.p, 0) / Math.max(1, goal.lamps.length);
    case "hold":
      return 1 - goal.left / Math.max(1, LAND_GOALS[goal.land]?.hold.secs || 1);
    case "nests":
      return (
        goal.nests.reduce((sum, n) => sum + (n.broken ? 1 : 1 - n.enemy.hp / n.enemy.maxHp), 0) /
        Math.max(1, goal.nests.length)
      );
    case "gather":
      return goal.got / goal.need;
    default:
      return goal.slain ? 1 : world.champion ? 1 - world.champion.hp / world.champion.maxHp : 0;
  }
}

function updateLamps(world, goal, dt) {
  const p = world.player;
  for (const lamp of goal.lamps) {
    if (lamp.lit) continue;
    const near = (p.x - lamp.x) ** 2 + (p.y - lamp.y) ** 2 < LAMP_RADIUS * LAMP_RADIUS;
    lamp.p = near ? lamp.p + dt / LAMP_SECS : Math.max(0, lamp.p - dt * 0.12);
    if (lamp.p >= 1) {
      lamp.p = 1;
      lamp.lit = true;
      // every lantern lit warms the Keeper a little
      p.hp = Math.min(world.stats.maxHp, p.hp + world.stats.maxHp * 0.06);
      world.emit("lampLit", { x: lamp.x, y: lamp.y, n: lampsLit(goal), of: goal.lamps.length });
    }
  }
  return goal.lamps.every((l) => l.lit);
}

function updateNests(world, goal) {
  for (const nest of goal.nests) {
    if (nest.broken) continue;
    // a nest is rooted: no knock or bell moves it
    nest.enemy.x = nest.x;
    nest.enemy.y = nest.y;
    nest.enemy.kx = nest.enemy.ky = nest.enemy.vx = nest.enemy.vy = 0;
    if (!nest.enemy.dead) continue;
    nest.broken = true;
    world.dropShards(nest.x, nest.y, 3);
    world.emit("nestBroken", { x: nest.x, y: nest.y, n: nestsBroken(goal), of: goal.nests.length });
  }
  return goal.nests.every((n) => n.broken);
}

// A lost light shows itself a short run away, never at the Keeper's feet
function lightSpot({ arena, player }, rng, taken) {
  for (let tries = 0; tries < 20; tries++) {
    const a = rng.next() * Math.PI * 2,
      d = 4.5 + rng.next() * 4.5,
      x = player.x + Math.cos(a) * d,
      y = player.y + Math.sin(a) * d;
    if (arena.clearForPlacement(x, y, 0.8, taken)) return { x, y };
  }
  return null;
}

function updateLights(world, goal, dt) {
  const p = world.player;
  while (goal.lights.length < Math.min(LIGHTS_OUT, goal.need - goal.got)) {
    const taken = goal.lights.map((l) => ({ x: l.x, y: l.y, r: 3 }));
    const spot = lightSpot(world, goal.rng, taken) || world.arena.freePoint(goal.rng, p.x, p.y, 4.5, 0.7, taken) || p;
    goal.lights.push({ x: spot.x, y: spot.y, t: 0, id: goal.rng.next() });
  }
  for (const light of goal.lights) {
    light.t += dt;
    if ((p.x - light.x) ** 2 + (p.y - light.y) ** 2 < LIGHT_RADIUS * LIGHT_RADIUS && light.t > 0.25) {
      light.gone = true;
      goal.got++;
      p.fireBurst = Math.min(100, p.fireBurst + 4);
      world.emit("lightGot", { x: light.x, y: light.y, n: goal.got, of: goal.need });
    } else if (light.t > LIGHT_SECS) {
      light.gone = true;
      world.emit("lightLost", { x: light.x, y: light.y });
    }
  }
  goal.lights = goal.lights.filter((l) => !l.gone);
  return goal.got >= goal.need;
}

// Keeps the fight going until the goal is met, then closes it
export function updateGoal(world, dt) {
  const goal = world.goal;
  if (!goal || goal.done || !world.player.alive) return;
  goal.t += dt;
  let met = false;
  if (goal.kind === "hold") {
    goal.left = Math.max(0, goal.left - dt);
    met = goal.left <= 0;
  } else if (goal.kind === "lamps") met = updateLamps(world, goal, dt);
  else if (goal.kind === "nests") met = updateNests(world, goal);
  else if (goal.kind === "gather") met = updateLights(world, goal, dt);
  else met = !!goal.slain;
  if (met) {
    finishGoal(world);
    return;
  }
  // the land keeps sending enemies: once the plan runs dry and the field thins out, another group is planned
  if (world.planIdx >= world.plan.length && world.enemies.length + world.markers.length < COMPANY[goal.kind][1]) {
    goal.refills++;
    const rng = makeRng(hashString(`${world.seed}:goal:${world.wave}:${goal.refills}`));
    const more = planWave(rng, world.wave, { ...world.planTm, budget: world.planTm.budget * 0.45 }, false, goal.land);
    for (const group of more.slice(0, 3)) {
      world.plan.push({ ...group, gap: Math.max(1.4, group.gap) });
      world.planTotal += group.members.length;
    }
  }
}

function finishGoal(world) {
  const goal = world.goal;
  goal.done = true;
  goal.lights = [];
  world.plan.length = world.planIdx;
  world.markers.length = 0;
  world.championPending = null;
  for (const enemy of world.enemies) {
    if (enemy.boss || enemy.dead) continue;
    enemy.cleanup = true;
    killEnemy(world, enemy);
  }
  world.emit("goalDone", { kind: goal.kind, land: goal.land, x: world.player.x, y: world.player.y });
}
