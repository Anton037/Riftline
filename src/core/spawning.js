// Enemy arrivals, spawn clearance and pickups.
import { enemyDefs, biomeVariants, bossDefs, BOSS_SLOT_HP, BOSS_SLOT_THREAT, BOSS_EDGE } from "../data/enemies.js";
import { WAVES_PER_BIOME, RUN_WAVES } from "../data/biomes.js";
import { TAU, hashString, dampFactor } from "./util.js";
import { initBoss } from "./boss-ai.js";

// Leave space in the shard mesh pool for spawn telegraphs and special pickups.
const SHARD_DROP_LIMIT = 180;

function enemySpawnRadius({ type, elite, champion }) {
  return (enemyDefs[type]?.r ?? 0.8) * (elite ? 1.3 : 1) * (champion ? 1.3 : 1);
}

export function spawnEnemy(world, type, x, y, opts = {}) {
  let def = enemyDefs[type],
    elite = !!opts.elite,
    hp = def.hp * world.hpMul * (elite ? 3.2 : 1) * (opts.hpF || 1),
    enemy = {
      id: world.nextId++,
      type: type,
      def: def,
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      kx: 0,
      ky: 0,
      r: def.r * (elite ? 1.3 : 1),
      hp: hp,
      maxHp: hp,
      speed: def.speed * (elite ? 1.12 : 1) * (0.92 + world.rng.next() * 0.16),
      dmg: def.dmg * world.dmgMul * (elite ? 1.3 : 1),
      face: Math.atan2(world.player.y - y, world.player.x - x),
      elite: elite,
      boss: false,
      age: 0,
      st: 0,
      t: world.rng.range(0.5, 2),
      t2: 0,
      ta: 0,
      flash: 0,
      spawnT: 0.35,
      spawnDur: 0.35,
      slowT: 0,
      burnT: 0,
      burnDps: 0,
      burnAcc: 0,
      burnShow: 0,
      orbAt: null,
      dashHit: 0,
      dead: false,
      // The cached line of sight starts true to the truth (a real check at spawn —
      // it used to be a blind `true` for up to 0.25 s, enough for auto-aim to pick an enemy
      // behind a wall); statusTick keeps it fresh from here on
      los: world.shotsCrossWalls() || !world.arena || world.arena.los(x, y, world.player.x, world.player.y, 0.2),
      losT: world.rng.next() * 0.25,
      parent: opts.parent || 0,
      parentRef: opts.parentRef || null,
      kids: 0,
      phase: world.rng.next() * TAU,
      noDrop: !!opts.noDrop,
      affix: null,
      shield: 0,
      shieldMax: 0,
    };
  if (opts.champion) {
    enemy.champion = true;
    // the champion of a hunt is the whole fight, so a frail creature is made tougher there
    const stout = world.stopKind === "hunt" ? Math.max(1, Math.sqrt(90 / enemyDefs[type].hp)) : 1;
    enemy.maxHp = enemy.hp = hp * 2.2 * stout;
    enemy.r *= 1.3;
    enemy.speed *= 0.9;
    enemy.dmg *= 1.2;
    enemy.spawnT = 0.8;
    enemy.spawnDur = 0.8;
  }
  let variant = biomeVariants[world.arena.biome.id];
  if (
    variant &&
    variant.types.includes(type) &&
    !opts.champion &&
    !opts.noVariant &&
    world.wave >= 3 &&
    world.rng.chance(0.35)
  ) {
    enemy.variant = variant.id;
  }
  if (type === "shieldGuard") {
    enemy.guard = enemy.guardMax = enemy.hp * 0.9;
    enemy.guardDown = 0;
    enemy.guardFlash = 0;
  }
  if (elite && world.wave >= WAVES_PER_BIOME + 3 && type !== "littlePod" && !opts.champion) {
    enemy.affix = world.rng.pick(["shielded", "hasted", "volatile"]);
    if (enemy.affix === "shielded") {
      enemy.shield = enemy.shieldMax = hp * 0.45;
    }
    if (enemy.affix === "hasted") {
      enemy.speed *= 1.35;
    }
  }
  // The Hard and Endless omens (a hash of the enemy decides, so the wave's random stream stays the same)
  const mods = world.mods;
  if (mods && type !== "littlePod" && !opts.champion) {
    const roll = (salt) => hashString(world.seed + ":" + salt + ":" + enemy.id) / 4294967296;
    if (!enemy.affix && mods.fireBurstFoes && roll("vol") < 0.2 * mods.fireBurstFoes) enemy.affix = "volatile";
    if (!enemy.affix && mods.shielded && roll("shd") < 0.15 * mods.shielded) {
      enemy.affix = "shielded";
      enemy.shield = enemy.shieldMax = hp * 0.45;
    }
    if (mods.hasted) enemy.speed *= 1 + 0.12 * mods.hasted;
  }
  world.enemies.push(enemy);
  return enemy;
}

export function spawnBoss(world, id) {
  const { arena, player } = world;
  const def = bossDefs[id];
  const preferredY = (arena.H - 5) * (player.y < 0 ? 1 : -1);
  const reserved = world.enemySpawnReservations();
  const spot =
    arena.nearbyPoint(0, preferredY, def.r + 0.4, 7.5, reserved) ||
    arena.freePoint(world.rng, player.x, player.y, 9, def.r, reserved);
  if (!spot) return null;
  const hpCurve = (wave) => {
    const s = (Math.max(1, wave) - 1) * 0.56;
    return 1 + 0.085 * s + 0.0058 * s * s;
  };
  const finalSlotHp = BOSS_SLOT_HP[BOSS_SLOT_HP.length - 1];
  const hp = world.endless
      ? finalSlotHp *
        world.tm.boss *
        0.9 *
        (hpCurve(world.wave) / hpCurve(RUN_WAVES)) *
        (1 + 0.1 * Math.max(0, Math.floor((world.wave - RUN_WAVES) / WAVES_PER_BIOME)))
      : def.hp *
        world.tm.boss *
        0.9 *
        (1 + (world.wave > RUN_WAVES ? (world.wave - RUN_WAVES) * 0.08 : 0)) *
        (world.bossHpMul || 1),
    boss = {
      id: world.nextId++,
      type: id,
      def: def,
      ...spot,
      vx: 0,
      vy: 0,
      kx: 0,
      ky: 0,
      r: def.r,
      hp: hp,
      maxHp: hp,
      speed: def.speed,
      dmg: def.dmg * world.dmgMul,
      face: Math.PI / 2,
      elite: false,
      boss: true,
      age: 0,
      st: 0,
      t: 2.2,
      t2: 0,
      ta: 0,
      flash: 0,
      spawnT: 1.2,
      slowT: 0,
      burnT: 0,
      burnDps: 0,
      burnAcc: 0,
      burnShow: 0,
      orbAt: null,
      dashHit: 0,
      dead: false,
      los: true,
      losT: 0,
      parent: 0,
      kids: 0,
      phase: 0,
      enraged: false,
      noDrop: false,
      pattern: 0,
    };
  initBoss(world, boss);
  boss.tier = Math.max(0, Math.floor(world.wave / WAVES_PER_BIOME) - 1);
  boss.pace = Math.max(0.6, 1 - 0.07 * boss.tier);
  world.enemies.push(boss);
  world.boss = boss;
  world.bossT0 = world.time;
  world.bossDmg0 = world.runStats.dmgTaken;
  world.emit("boss", { id: id, name: def.name, title: def.title });
  const slot = world.wave / WAVES_PER_BIOME - 1;
  if (boss && !world.endless && world.wave <= RUN_WAVES && Number.isInteger(slot) && BOSS_SLOT_HP[slot]) {
    const hpScale = BOSS_SLOT_HP[slot] / boss.def.hp;
    boss.hp *= hpScale;
    boss.maxHp *= hpScale;
  }
  // Expedition Guardians: danger by slot, evened out per Guardian (Endless keeps its own curve)
  const edge = BOSS_EDGE[id] || {};
  const threat = !world.endless && world.wave <= RUN_WAVES && Number.isInteger(slot) ? BOSS_SLOT_THREAT[slot] : null;
  boss.pace *= edge.pace || 1;
  boss.dmg *= (threat?.dmg || 1) * (edge.dmg || 1);
  boss.shotMul = (threat?.shot || 1) * (edge.shot || 1);
  const tierHull = Math.min(2, 1 + 0.16 * boss.tier);
  boss.hp *= tierHull;
  boss.maxHp *= tierHull;
  return boss;
}

export function dropShards(world, x, y, amount) {
  world.shardFrac = (world.shardFrac || 0) + amount - Math.floor(amount);
  amount = Math.floor(amount);
  if (world.shardFrac >= 1) {
    amount += 1;
    world.shardFrac -= 1;
  }
  amount = Math.max(0, Math.round(amount));
  while (amount > 0) {
    if (world.pickups.length >= SHARD_DROP_LIMIT) {
      let nearest = null;
      let distance = Infinity;
      for (const pickup of world.pickups) {
        if (pickup.dead || pickup.kind !== "shard") continue;
        const distSq = (pickup.x - x) ** 2 + (pickup.y - y) ** 2;
        if (distSq < distance) {
          nearest = pickup;
          distance = distSq;
        }
      }
      if (nearest) {
        nearest.v += amount;
        break;
      }
    }
    let chunk = amount >= 25 ? 25 : amount >= 5 ? 5 : 1;
    amount -= chunk;
    world.pickups.push(world.mkPickup("shard", x, y, chunk));
  }
}

export function mkPickup(world, kind, x, y, value) {
  let angle = world.rng.next() * TAU,
    speed = 2 + world.rng.next() * 4;
  return {
    kind: kind,
    x: x,
    y: y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    v: value,
    t: 0,
    pull: false,
    dead: false,
    id: world.nextId++,
  };
}

export function updatePickups(world, dt) {
  let player = world.player,
    stats = world.stats,
    vacuum =
      world.state !== "fight" ||
      (world.enemies.length === 0 && world.planIdx >= world.plan.length && !world.bossPending),
    magnet = stats.magnet;
  for (let pickup of world.pickups) {
    if (pickup.dead) continue;
    pickup.t += dt;
    let dx = player.x - pickup.x,
      dy = player.y - pickup.y,
      dist = Math.hypot(dx, dy) || 0.001,
      skip = pickup.kind === "heal" && player.hp >= stats.maxHp - 0.5 && world.state === "fight";
    if (skip && pickup.pull && !vacuum) {
      pickup.pull = false;
    }
    if (!skip && !pickup.pull && pickup.t > 0.35 && (dist < magnet || vacuum)) {
      pickup.pull = true;
    }
    if (pickup.pull && (player.alive || world.state !== "dead")) {
      // Older pickups can sit on the floor for an entire fight. Cap their pull speed so they
      // approach the player without jumping across the collection radius.
      let speed = 9 + Math.min(pickup.t, 1.8) * 10 + (vacuum ? 14 : 0);
      pickup.vx += ((dx / dist) * speed - pickup.vx) * dampFactor(9, dt);
      pickup.vy += ((dy / dist) * speed - pickup.vy) * dampFactor(9, dt);
    } else {
      pickup.vx *= 1 - dampFactor(4, dt);
      pickup.vy *= 1 - dampFactor(4, dt);
    }
    pickup.x += pickup.vx * dt;
    pickup.y += pickup.vy * dt;
    if (!pickup.pull) {
      world.arena.resolve(pickup, 0.2);
    }
    if (dist < player.r + 0.35 && player.alive && !skip) {
      pickup.dead = true;
      if (pickup.kind === "shard") {
        world.shards += pickup.v;
        world.emit("shard", { v: pickup.v });
      } else if (pickup.kind === "heal") {
        let before = player.hp;
        player.hp = Math.min(stats.maxHp, player.hp + pickup.v);
        let healed = Math.round(player.hp - before);
        if (healed > 0) {
          world.emit("heal", { x: player.x, y: player.y, v: healed });
        }
      }
    }
    if (pickup.kind === "heal" && !pickup.cache && pickup.t > 14 && !pickup.pull) {
      pickup.dead = true;
    }
  }
}

export function placementReservations(world) {
  return [
    ...world.markers.filter((marker) => !marker.done).map((marker) => ({ ...marker, r: enemySpawnRadius(marker) })),
    ...world.pickups
      .filter((pickup) => !pickup.dead && pickup.cache)
      .map((pickup) => ({ x: pickup.x, y: pickup.y, r: 0.8 })),
    ...world.burnPools.filter((pool) => pool.hostile && pool.life > 0),
  ];
}

export function enemySpawnReservations(world) {
  return [
    ...world.placementReservations(),
    ...world.enemies.filter((enemy) => !enemy.dead),
    { x: world.player.x, y: world.player.y, r: 5.7 },
  ];
}

export function queueEnemySpawn(world, type, { elite = false, champion = false, dur = 0.95, boss } = {}) {
  const radius = enemySpawnRadius({ type, elite, champion });
  const spot = world.arena.freePoint(
    world.rng,
    world.player.x,
    world.player.y,
    champion ? 9 : 7.5,
    radius,
    world.enemySpawnReservations(),
  );
  if (!spot) return false;
  world.markers.push({ ...spot, t: 0, dur, type, elite, champion, boss, done: false });
  return true;
}

export function updateMarkers(world, dt) {
  for (let marker of world.markers) {
    marker.t += dt;
    if (!marker.fake && marker.t >= marker.dur && !marker.done) {
      marker.done = true;
      let enemy = world.spawnEnemy(marker.type, marker.x, marker.y, {
        elite: marker.elite,
        champion: marker.champion,
      });
      if (marker.champion) {
        world.champion = enemy;
        world.emit("champion", { type: marker.type, x: marker.x, y: marker.y });
      }
      world.emit("spawn", {
        x: marker.x,
        y: marker.y,
        type: marker.type,
        elite: marker.elite,
        variant: enemy.variant || null,
        affix: enemy.affix || null,
      });
      enemy.face = Math.atan2(world.player.y - marker.y, world.player.x - marker.x);
    }
  }
  if (world.markers.length) {
    let keepM = 0;
    for (let i = 0; i < world.markers.length; i++) {
      if (!world.markers[i].done) world.markers[keepM++] = world.markers[i];
    }
    world.markers.length = keepM;
  }
}

// A free spot in one direction from the Keeper, as far out as an ambush may spring
function ringPoint(world, angle, r, reserved) {
  const { arena, player } = world;
  for (let dist = 9.5; dist >= 5.5; dist -= 0.8) {
    const x = player.x + Math.cos(angle) * dist,
      y = player.y + Math.sin(angle) * dist;
    if (arena.clearForPlacement(x, y, r + 0.3, reserved)) return { x, y };
  }
  return null;
}

export function updateSpawns(world, dt) {
  if (world.planIdx >= world.plan.length && !world.bossPending && !world.boss && world.enemies.length <= 4) {
    world.stragglerT += dt;
    if (world.stragglerT > 6.5) for (let enemy of world.enemies) enemy.hunt = true;
  } else world.stragglerT = 0;
  if (world.bossPending && world.waveT > 1.6 && world.spawnBoss(world.bossPending)) world.bossPending = null;
  if (world.championPending && world.waveT > (world.stopKind === "hunt" ? 1.4 : 5) && !world.hold) {
    if (world.queueEnemySpawn(world.championPending, { elite: true, champion: true, dur: 1.6 })) {
      world.championPending = null;
    }
  }
  if (world.planIdx >= world.plan.length || world.hold) return;
  world.groupT -= dt;
  let crowd = world.enemies.length + world.markers.length,
    cap = Math.min(70, 26 + Math.round(world.wave * 2.5));
  if (world.groupT > 0 || crowd >= cap) return;
  const { arena, player, rng } = world;
  const group = world.plan[world.planIdx];
  const reserved = world.enemySpawnReservations();
  const first = group.placed || 0;
  const portal = arena.freePoint(rng, player.x, player.y, 8.5, enemySpawnRadius(group.members[first]), reserved);
  world.groupT = 0.3;
  if (!portal) return;
  const turn = rng.next() * TAU;
  let i = first;
  for (; i < group.members.length && crowd + i - first < cap; i++) {
    const member = group.members[i];
    const r = enemySpawnRadius(member);
    const spot =
      (group.ring
        ? ringPoint(world, turn + i * 2.399, r, reserved)
        : arena.nearbyPoint(portal.x, portal.y, r + 0.4, 4.9, reserved, turn)) ||
      arena.freePoint(rng, player.x, player.y, 8.5, r, reserved);
    if (!spot) break;
    reserved.push({ ...spot, r });
    world.markers.push({ ...spot, ...member, t: 0, dur: group.ring ? 1.35 : 0.95, done: false });
  }
  if (i > first && !group.ring) world.emit("portal", { ...portal, n: i - first });
  if (i === group.members.length) {
    world.planIdx++;
    world.groupT = group.gap;
  } else {
    group.placed = i;
  }
}

export function sweep(world) {
  let k = 0;
  for (let i = 0; i < world.enemies.length; i++) {
    if (!world.enemies[i].dead) world.enemies[k++] = world.enemies[i];
  }
  world.enemies.length = k;
  k = 0;
  for (let i = 0; i < world.pb.length; i++) {
    if (world.pb[i].life > 0) world.pb[k++] = world.pb[i];
  }
  world.pb.length = k;
  k = 0;
  for (let i = 0; i < world.eb.length; i++) {
    if (world.eb[i].life > 0) world.eb[k++] = world.eb[i];
  }
  world.eb.length = k;
  k = 0;
  for (let i = 0; i < world.pickups.length; i++) {
    if (!world.pickups[i].dead) world.pickups[k++] = world.pickups[i];
  }
  world.pickups.length = k;
}
