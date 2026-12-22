// Land goal fights (data/road.js LAND_GOALS). lamps: three lanterns stand in the arena; the Keeper lights each one
// by standing beside it while the land keeps sending enemies. hold: the land sends enemies until a timer runs out.
// When the goal is met the rift there closes: the enemies left fade away (no shards) and the craft choice follows.
import { makeRng, hashString } from "./util.js";
import { planWave } from "./waves.js";
import { LAND_GOALS, LAMP_COUNT, LAMP_RADIUS, LAMP_SECS } from "../data/road.js";
import { killEnemy } from "./combat.js";

export function startGoal(world, kind) {
  const land = world.arena.biome.id,
    def = LAND_GOALS[land]?.[kind];
  if (!def) return;
  const goal = { kind, land, done: false, t: 0, lamps: [], left: def.secs || 0, refills: 0 };
  if (kind === "lamps") {
    // three lanterns around the middle of the arena, about a third of a turn apart and a short run from each other
    const rng = makeRng(hashString(`${world.seed}:lamps:${world.wave}`)),
      // W and H are half the arena: the lanterns stand well apart, but never against the edge
      reach = Math.min(8.5, Math.min(world.arena.W, world.arena.H) - 5),
      turn = rng.next() * Math.PI * 2;
    for (let i = 0; i < LAMP_COUNT; i++) {
      let spot = null;
      for (let tries = 0; tries < 24 && !spot; tries++) {
        const a = turn + (i * Math.PI * 2) / LAMP_COUNT + (rng.next() - 0.5) * 0.7,
          d = reach * (0.65 + rng.next() * 0.35);
        const x = Math.cos(a) * d,
          y = Math.sin(a) * d;
        if (world.arena.clearForPlacement(x, y, 1.2)) spot = { x, y };
      }
      spot =
        spot ||
        world.arena.nearbyPoint(
          0,
          0,
          1.2,
          reach,
          goal.lamps.map((l) => ({ ...l, r: 2.5 })),
        );
      if (spot) goal.lamps.push({ x: spot.x, y: spot.y, p: 0, lit: false });
    }
    if (!goal.lamps.length) goal.lamps.push({ x: 0, y: -4, p: 0, lit: false });
  }
  world.goal = goal;
}

export function lampsLit(goal) {
  return goal ? goal.lamps.filter((l) => l.lit).length : 0;
}

// Keeps the fight going until the goal is met, then closes it
export function updateGoal(world, dt) {
  const goal = world.goal;
  if (!goal || goal.done || !world.player.alive) return;
  goal.t += dt;
  if (goal.kind === "hold") {
    goal.left = Math.max(0, goal.left - dt);
    if (goal.left <= 0) finishGoal(world);
  } else {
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
    if (goal.lamps.every((l) => l.lit)) finishGoal(world);
  }
  // the land keeps sending enemies: once the plan runs dry and the field thins out, another group is planned
  if (!goal.done && world.planIdx >= world.plan.length && world.enemies.length + world.markers.length < 10) {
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
