// Damage, ongoing statuses, knockback, kills and combat rewards.
import { bossCardBossHit, bossCardKill } from "./boss-cards.js";
import { burstFraction, BURST_WINDOW } from "./difficulty.js";
import { TAU } from "./util.js";
import { rlCacheShards } from "./world-rules.js";

const SHORT_R = 1.6;

const SHORT_DELAY = 1.1;

const RL_COAT_MAX = 6;

const comboRewards = [
  [10, 5],
  [25, 12],
  [50, 26],
  [100, 55],
  [150, 95],
  [250, 175],
];

const blastSources = {
  fireBurst: "fireBurst",
  wildfire: "wildfire",
  pop: "pop",
  firePot: "pop",
  blastShot: "blastShot",
  emberLauncher: "weapon",
  gravityBell: "grenade",
  mossHelpers: "mossHelpers",
  fireWave: "fireWave",
  shieldPulse: "shieldPulse",
  surge: "surge",
  forgeGift: "forgeGift",
  frostShatter: "frostShatter",
  venomNova: "venomNova",
};

export function variantTick(world, enemy, dt) {
  if (enemy.spawnT > 0) return;
  let player = world.player;
  if (enemy.champion) {
    world.hash.query(enemy.x, enemy.y, 7, (ally) => {
      if (!ally.dead && ally !== enemy && Math.hypot(ally.x - enemy.x, ally.y - enemy.y) < 7) {
        ally.rallyT = 0.3;
      }
    });
  }
  enemy.vt = (enemy.vt || 0) - dt;
  if (enemy.variant === "sunstruck" && enemy.vt <= 0) {
    // The Sun Dunes' variant: it gleams, then sprints - a short solar burst toward
    // its aim (the ai reads enemy.sunT for the speed)
    enemy.vt = 2.6 + world.rng.next();
    enemy.sunT = 0.6;
    world.emit("blink", { x: enemy.x, y: enemy.y, small: true, phase: true });
  } else if (enemy.variant === "phase" && enemy.vt <= 0) {
    enemy.vt = 2.4 + world.rng.next();
    let dx = player.x - enemy.x,
      dy = player.y - enemy.y,
      dist = Math.hypot(dx, dy);
    if (dist > 4.5) {
      let x = enemy.x + (dx / dist) * 3,
        y = enemy.y + (dy / dist) * 3;
      if (!world.arena.blocked(x, y, enemy.r) && !world.arena.outside(x, y, enemy.r)) {
        world.emit("blink", { x: enemy.x, y: enemy.y, small: true, phase: true });
        enemy.x = x;
        enemy.y = y;
      }
    }
  }
}

export function statusTick(world, enemy, dt) {
  if (enemy.rallyT > 0) enemy.rallyT = Math.max(0, enemy.rallyT - dt);
  enemy.age += dt;
  if (enemy.spawnT > 0) {
    enemy.spawnT -= dt;
  }
  if (enemy.flash > 0) {
    enemy.flash = Math.max(0, enemy.flash - dt * 7);
  }
  if (enemy.healFlash > 0) {
    enemy.healFlash = Math.max(0, enemy.healFlash - dt);
  }
  if (enemy.frostT > 0) enemy.frostT = Math.max(0, enemy.frostT - dt);
  if (enemy.slowT > 0) {
    enemy.slowT -= dt;
  }
  if (enemy.corrodeT > 0) {
    enemy.corrodeT = Math.max(0, enemy.corrodeT - dt);
    enemy.corrode = enemy.corrodeT > 0;
  } else {
    enemy.corrode = false;
  }
  if (enemy.chimeVulnT > 0) enemy.chimeVulnT = Math.max(0, enemy.chimeVulnT - dt);
  if (enemy.inChimeT > 0) enemy.inChimeT = Math.max(0, enemy.inChimeT - dt);
  if (enemy.wardedT > 0) enemy.wardedT = Math.max(0, enemy.wardedT - dt);
  if (enemy.warpShimmerT > 0) enemy.warpShimmerT = Math.max(0, enemy.warpShimmerT - dt);
  if (enemy.glazeT > 0) {
    enemy.glazeT = Math.max(0, enemy.glazeT - dt);
    // Glazed enemies leave a 1.4m spore-dew trail behind them as they move
    if (!enemy.boss && world.state === "fight" && Math.hypot(enemy.vx || 0, enemy.vy || 0) > 0.5) {
      enemy.glazeDropT = (enemy.glazeDropT || 0) - dt;
      if (enemy.glazeDropT <= 0) {
        enemy.glazeDropT = 0.85;
        const acid = world.arena.acid,
          mine = acid.filter((p) => p.mine);
        if (mine.length >= RL_COAT_MAX) acid.splice(acid.indexOf(mine[0]), 1);
        acid.push({ x: enemy.x, y: enemy.y, r: 1.4, life: 3.0, mine: true });
      }
    }
  }
  const burnDt = Math.min(dt, enemy.burnT);
  enemy.burnT = Math.max(0, enemy.burnT - dt);
  if (burnDt > 0) {
    world.hurtEnemy(enemy, enemy.burnDps * burnDt, 0, 0, 0, false, enemy.burnSrc || "burn", { burnDt });
  }
  if (enemy.burnT === 0 && enemy.burnDps > 0) {
    enemy.burnDps = enemy.burnStacks = enemy.burnAcc = enemy.burnShow = 0;
    enemy.burnSrc = null;
  }
  enemy.losT -= dt;
  if (enemy.losT <= 0) {
    enemy.losT = 0.2 + world.rng.next() * 0.1;
    enemy.los = world.arena.los(enemy.x, enemy.y, world.player.x, world.player.y, 0.2);
  }
}

export function contactDamage(world) {
  let player = world.player;
  world.hash.query(player.x, player.y, player.r, (enemy) => {
    if (enemy.dead || enemy.spawnT > 0 || enemy.ghost) return;
    let dx = enemy.x - player.x,
      dy = enemy.y - player.y,
      minDist = enemy.r + player.r,
      distSq = dx * dx + dy * dy;
    if (distSq >= minDist * minDist) return;
    let dist = Math.sqrt(distSq) || 0.001;
    if (enemy.boss || enemy.nest) {
      player.x -= (dx / dist) * (minDist - dist);
      player.y -= (dy / dist) * (minDist - dist);
      world.arena.resolve(player, player.r);
    } else {
      enemy.x += (dx / dist) * (minDist - dist);
      enemy.y += (dy / dist) * (minDist - dist);
      world.arena.resolve(enemy, enemy.r);
    }
    if (enemy.type === "firePot" || enemy.nest) return;
    let dmg = enemy.boss
      ? enemy.dmg
      : (enemy.st === 2 && (enemy.type === "ironGolem" || enemy.type === "wildBoar")) ||
          (enemy.st === 3 && enemy.type === "blinkBlade")
        ? enemy.dmg * 1.4
        : enemy.dmg;
    world.hurtPlayer(dmg, enemy.x, enemy.y, enemy.type, false, true);
  });
}

export function enemyDamageMultiplier(world, enemy, burnDt) {
  const stats = world.stats;
  let mul = 1;
  if (enemy.corrode && !enemy.boss) {
    mul *= 1.25;
  }
  if (enemy.glazeT > 0) {
    const g = Math.max(enemy.glazeMul || 0, stats.glazeMul || 0) || 0.2;
    const gb = Math.max(enemy.glazeMul ? 0.15 : 0, stats.glazeBossMul || 0) || 0.12;
    mul *= 1 + (enemy.boss ? gb : g);
  }
  if (enemy.chimeVulnT > 0) {
    mul *= 1.25;
  }
  if (enemy.inChimeT > 0 && stats.bellBoost) {
    mul *= 1 + (stats.bellBoost > 1 ? 0.45 : 0.25);
  }
  if (stats.wildfire && (burnDt || enemy.burnT > 0)) {
    mul *= 1.2;
  }
  if (enemy.wardedT > 0) {
    mul *= 0.7;
  }
  return mul;
}

export function hurtEnemy(world, enemy, dmg, dx, dy, knock, crit, src = "weapon", extra = null) {
  if (world.state === "dead") return;
  const stats = world.stats;
  const burnDt = extra?.burnDt || 0;
  // Hunter: bonus damage vs elites, champions, bosses, and foes below 35% Ward
  const hunterMatch = enemy && (enemy.elite || enemy.boss || enemy.champion || enemy.hp < enemy.maxHp * 0.35);
  dmg = dmg * (hunterMatch ? stats.eliteMul || 1 : 1);
  if (!(enemy.dead || dmg <= 0 || enemy.ghost)) {
    if (enemy.shielded) {
      if (!burnDt) world.emit("ping", { x: enemy.x, y: enemy.y, shield: true });
      return;
    }
    if (burnDt) dmg *= world.enemyDamageMultiplier(enemy, burnDt);
    if (enemy.shield > 0) {
      const shieldScale = stats.hunter ? 2 : 1;
      let absorbed = Math.min(enemy.shield, dmg * shieldScale);
      enemy.shield -= absorbed;
      dmg -= absorbed / shieldScale;
      if (!burnDt) enemy.flash = 0.6;
      if (enemy.shield <= 0) {
        world.triggerHitstop(0.022, true);
        world.emit("shieldPop", { x: enemy.x, y: enemy.y, r: enemy.r });
      }
      if (dmg <= 0) {
        if (!burnDt)
          world.emit("dmg", { x: enemy.x, y: enemy.y, v: absorbed, shield: true, id: enemy.id, type: enemy.type });
        return;
      }
    }
    if (!burnDt) dmg *= world.enemyDamageMultiplier(enemy, burnDt);
    // Burst cap (see core/difficulty.js); the Nova and bosses are exempt
    if (!enemy.boss && src !== "fireBurst") {
      const taken = world.burstCap(enemy, dmg);
      if (taken <= 0) {
        if (!burnDt) {
          enemy.flash = Math.max(enemy.flash, 0.35);
          world.emit("ping", { x: enemy.x, y: enemy.y, resist: true });
        }
        return;
      }
      dmg = taken;
    }
    if (enemy.openT > 0) dmg *= 1.2;
    dmg = world.capPhase(enemy, dmg);
    if (dmg <= 0) return;
    if (crit) {
      world.triggerHitstop(extra?.superCrit ? 0.028 : 0.014, true);
    }
    enemy.hp -= dmg;
    world.dmgDealt += Math.min(dmg, enemy.hp + dmg);
    world.credit(src, Math.min(dmg, enemy.hp + dmg));
    if (!burnDt) enemy.flash = 1;
    // Tolling Dusk Endless Omen: elites/heavies ring a telegraphed bronze shock-chime once at 50% HP
    if (
      world.mods?.armored &&
      !enemy.boss &&
      !enemy.duskRung &&
      enemy.hp > 0 &&
      enemy.hp <= enemy.maxHp * 0.5 &&
      (enemy.elite || (enemy.def?.cost || 0) >= 3)
    ) {
      enemy.duskRung = true;
      const level = world.mods.armored - 1;
      const radius = 2.2 + 0.25 * level;
      world.hazard({
        x: enemy.x,
        y: enemy.y,
        r: radius,
        delay: 0.9 - 0.08 * level,
        dmg: enemy.dmg * (0.85 + 0.12 * level),
        kind: "pollen",
        src: enemy.type,
      });
      world.emit("shortArm", { x: enemy.x, y: enemy.y, r: radius });
    }
    if (knock) {
      let len = Math.hypot(dx, dy) || 1,
        anchorMul = enemy.anchored ? 0.65 : 1,
        knockMul = (enemy.boss ? 0.04 : 1 / (0.6 + enemy.r * enemy.r * 1.6)) * anchorMul;
      enemy.kx += (dx / len) * knock * knockMul * 2.2;
      enemy.ky += (dy / len) * knock * knockMul * 2.2;
    }
    if (enemy.boss) {
      world.addNova(dmg * 0.045);
      if (!burnDt && (src === "weapon" || src === "helperWisps" || src === "blastShot" || src === "arc")) {
        bossCardBossHit(world, enemy);
        world.player.bossHits = (world.player.bossHits || 0) + 1;
        if (stats.killStreak && world.player.bossHits % 10 === 0) {
          world.player.rushN = Math.min(10, world.player.rushN + 1);
          world.player.rushT = 4;
        }
        if (stats.surge && world.player.bossHits % 18 === 0 && !world._rlSurging) {
          const r = stats.surge > 1 ? 4.2 : 3.6;
          world._rlSurging = true;
          try {
            world.explode(enemy.x, enemy.y, r, (stats.surge > 1 ? 120 : 85) * stats.dmgMul, {
              enemies: true,
              knock: 6,
              kind: "surge",
            });
          } finally {
            world._rlSurging = false;
          }
          world.emit("surge", { x: enemy.x, y: enemy.y, r, n: world.combo, i: 1 });
        }
        if (stats.siphonCh && world.player.bossHits % 25 === 0) {
          world.pickups.push(world.mkPickup("heal", enemy.x, enemy.y, Math.max(8, (stats.siphonHp || 4) * 2)));
        }
      }
    }
    if (burnDt) {
      enemy.burnAcc += dmg;
      enemy.burnShow += burnDt;
      if (enemy.burnShow > 0.5 || enemy.hp <= 0) {
        if (enemy.burnAcc > 0.5) {
          world.emit("dmg", {
            x: enemy.x,
            y: enemy.y,
            v: enemy.burnAcc,
            burn: true,
            id: enemy.id,
            type: enemy.type,
          });
        }
        enemy.burnAcc = 0;
        enemy.burnShow = 0;
      }
    } else {
      world.emit("dmg", {
        x: enemy.x,
        y: enemy.y,
        v: dmg,
        crit: crit,
        superCrit: !!(extra && extra.superCrit),
        heavy: !!extra?.heavy,
        id: enemy.id,
        type: enemy.type,
        w: world.weapon,
      });
    }
    if (enemy.hp <= 0) {
      world.killEnemy(enemy);
    }
    return dmg;
  }
}

// how much of a hit lands: at most burstFraction(wave) of the enemy's hull per BURST_WINDOW
export function burstCap(world, enemy, dmg) {
  const fraction = burstFraction(world.wave);
  if (fraction >= 1) return dmg;
  if (world.time - (enemy.burstT ?? -9) > BURST_WINDOW) {
    enemy.burstT = world.time;
    enemy.burstD = 0;
  }
  const room = Math.max(0, enemy.maxHp * fraction - enemy.burstD),
    taken = Math.min(dmg, room);
  enemy.burstD += taken;
  return taken;
}

// Unified HP-gated phase cap across all 6 Guardians so burst DPS cannot skip Phase 2/3 transitions
export function capPhase(world, enemy, dmg) {
  if (!enemy.boss) return dmg;
  const marks = enemy.type === "starHeart" ? [0.66, 0.33] : [0.5],
    mark = enemy.maxHp * (marks[(enemy.phaseN || 1) - 1] || 0);
  if (mark <= 0) return dmg;
  if (enemy.hp <= mark) return 0;
  return Math.min(dmg, enemy.hp - Math.max(0.01, mark - 1));
}

export function credit(world, src, amount) {
  if (amount > 0) {
    world.dmgSrc[src] = (world.dmgSrc[src] || 0) + amount;
  }
}

export function killEnemy(world, enemy) {
  if (enemy.dead) return;
  const kills0 = world.kills;
  enemy.dead = true;
  if (!enemy.cleanup && !enemy.boss) {
    if (enemy.champion) world.triggerHitstop(0.06);
    else if (enemy.elite || enemy.r >= 0.8) world.triggerHitstop(enemy.elite ? 0.036 : 0.02, true);
  }
  enemy.hp = 0;
  let def = enemy.def;
  if (enemy.cleanup) {
    world.emit("kill", {
      type: enemy.type,
      x: enemy.x,
      y: enemy.y,
      elite: enemy.elite,
      boss: false,
      r: enemy.r,
      cleanup: true,
    });
    return;
  }
  const alive = world.player.alive;
  if (!enemy.boss && alive) {
    world.kills++;
    if (!enemy.noCombo) {
      world.addCombo(enemy.x, enemy.y);
    }
    world.addNova(2.5 * Math.max(1, def.cost) * (enemy.elite ? 3 : 1));
    if (!enemy.noDrop) bossCardKill(world, enemy);
    let stats = world.stats,
      player = world.player;
    // Bell Boost ('gsyphon'): kills inside a Gravity Bell refund 10% of Chime cooldown
    if (stats.bellBoost && enemy.inChimeT > 0 && player.gadgetN < stats.gadgetMax) {
      player.gadgetT = Math.max(0, player.gadgetT - stats.gadgetCd * 0.1);
      if (player.gadgetT <= 0) {
        player.gadgetN++;
        player.gadgetT = player.gadgetN < stats.gadgetMax ? stats.gadgetCd : 0;
        world.emit("gadgetReady", { n: player.gadgetN });
      }
    }
    if (stats.siphonCh && world.rng.chance(stats.siphonCh)) {
      const heal = stats.siphonHp || 4;
      player.hp = Math.min(stats.maxHp, player.hp + heal);
      world.emit("heal", { x: player.x, y: player.y, v: heal });
    }
    if (stats.killStreak) {
      player.rushN = Math.min(10, player.rushN + 1);
      player.rushT = 4;
    }
    if (!enemy.noDrop) {
      if (stats.capacitor) {
        world.addNova(stats.capacitor, true);
      }
    }
  }
  if (!enemy.noDrop && alive) {
    let shards = enemy.boss ? def.shards : def.shards * (enemy.elite ? 4 : 1) * 0.4;
    world.dropShards(enemy.x, enemy.y, shards);
    let hpFrac = world.player.hp / world.stats.maxHp,
      healChance = enemy.boss ? 1 : enemy.elite ? 0.5 : hpFrac < 0.5 ? 0.045 : 0.02;
    if (world.rng.chance(healChance)) {
      world.pickups.push(world.mkPickup("heal", enemy.x, enemy.y, enemy.boss ? 40 : 15));
    }
  }
  world.emit("kill", {
    type: enemy.type,
    x: enemy.x,
    y: enemy.y,
    elite: enemy.elite,
    boss: enemy.boss,
    r: enemy.r,
    face: enemy.face || 0,
    kx: enemy.kx || 0,
    ky: enemy.ky || 0,
  });
  if (enemy.type === "sporePod")
    for (let i = 0; i < 3; i++) {
      let angle = (i / 3) * TAU + world.rng.next(),
        littlePod = world.spawnEnemy("littlePod", enemy.x + Math.cos(angle) * 0.6, enemy.y + Math.sin(angle) * 0.6, {
          elite: false,
          noDrop: false,
        });
      if (enemy.elite) littlePod.maxHp = littlePod.hp = littlePod.hp * 2;
      littlePod.spawnT = 0;
      littlePod.kx = Math.cos(angle) * 6;
      littlePod.ky = Math.sin(angle) * 6;
    }
  // Wildfire ('inferno'): 2.8m hearth-blast dealing min(140*dmgMul, 30*dmgMul + 25% maxHp) + spreads 100% burn
  if (world.stats.wildfire && enemy.burnT > 0 && !enemy.boss) {
    let burnDps = Math.max(8 * world.stats.dmgMul, enemy.burnDps);
    world.hash.query(enemy.x, enemy.y, 2.8, (other) => {
      if (!(other.dead || other === enemy || Math.hypot(other.x - enemy.x, other.y - enemy.y) > 2.8 + other.r)) {
        other.burnT = Math.max(other.burnT, 3);
        other.burnDps = Math.max(other.burnDps, burnDps);
        other.burnStacks = Math.max(other.burnStacks || 0, enemy.burnStacks || 1);
        other.burnSrc = "burn";
      }
    });
    const blastDmg = Math.min(140 * world.stats.dmgMul, 30 * world.stats.dmgMul + 0.25 * enemy.maxHp);
    world.explode(enemy.x, enemy.y, 2.8, blastDmg, { enemies: true, knock: 2.5, kind: "wildfire" });
  }
  // Glacier Break ('frostShatter'): chilled foes shatter on death into a 2.8m frost shockwave
  if (world.stats.frostShatter && enemy.frostT > 0 && !enemy.boss) {
    world.hash.query(enemy.x, enemy.y, 2.8, (other) => {
      if (!(other.dead || other === enemy || Math.hypot(other.x - enemy.x, other.y - enemy.y) > 2.8 + other.r)) {
        other.frostT = Math.max(other.frostT || 0, 2.2);
      }
    });
    const frostDmg = Math.min(115 * world.stats.dmgMul, 26 * world.stats.dmgMul + 0.18 * enemy.maxHp);
    world.explode(enemy.x, enemy.y, 2.8, frostDmg, { enemies: true, knock: 2.2, kind: "frostShatter" });
  }
  // Blight Bloom ('venomNova'): glazed foes burst on death and spread glaze within 3.2m
  if (world.stats.venomNova && enemy.glazeT > 0 && !enemy.boss) {
    world.hash.query(enemy.x, enemy.y, 3.2, (other) => {
      if (!(other.dead || other === enemy || Math.hypot(other.x - enemy.x, other.y - enemy.y) > 3.2 + other.r)) {
        other.glazeT = Math.max(other.glazeT || 0, 3.5);
      }
    });
    const bloomDmg = Math.min(95 * world.stats.dmgMul, 22 * world.stats.dmgMul + 0.14 * enemy.maxHp);
    world.explode(enemy.x, enemy.y, 3.2, bloomDmg, { enemies: true, knock: 1.8, kind: "venomNova" });
  }
  if (enemy.variant === "bloomed") {
    world.arena.acid.push({ x: enemy.x, y: enemy.y, r: 1.4, life: 5 });
  }
  if (enemy.variant === "pollen") {
    const src = world._src;
    world._src = enemy.type;
    world.hazard({ x: enemy.x, y: enemy.y, r: SHORT_R, delay: SHORT_DELAY, dmg: enemy.dmg * 0.6, kind: "pollen" });
    world._src = src;
    world.emit("shortArm", { x: enemy.x, y: enemy.y, r: SHORT_R });
  }
  if (enemy.variant === "flareheart") {
    const src = world._src;
    world._src = enemy.type;
    world.hazard({ x: enemy.x, y: enemy.y, r: 1.7, delay: 0.5, dmg: enemy.dmg * 0.7, kind: "fire" });
    world._src = src;
  }
  if (enemy.champion) {
    world.champion = null;
    if (world.goal) world.goal.slain = true;
    world.pickups.push(world.mkPickup("heal", enemy.x, enemy.y, 25));
    world.dropShards(enemy.x, enemy.y, 20);
    world.hash.query(enemy.x, enemy.y, 8, (other) => {
      if (!other.dead && other !== enemy && !other.boss) {
        other.slowT = Math.max(other.slowT, 2.5);
      }
    });
    world.emit("championDown", { x: enemy.x, y: enemy.y, type: enemy.type });
  }
  if (enemy.affix === "volatile") {
    let src = world._src;
    world._src = enemy.type;
    world.hazard({ x: enemy.x, y: enemy.y, r: 2.3, delay: 0.75, dmg: enemy.dmg * 1.1, kind: "volatile" });
    world._src = src;
  }
  if (enemy.type === "firePot" && enemy.st !== 3) {
    world.explode(enemy.x, enemy.y, 2.3, 30 * world.stats.dmgMul, { enemies: true, kind: "pop" });
  }
  if (enemy.parent) {
    let parent = enemy.parentRef && !enemy.parentRef.dead ? enemy.parentRef : null;
    if (!parent) parent = world.enemies.find((other) => other.id === enemy.parent) || null;
    if (parent) {
      parent.kids = Math.max(0, parent.kids - 1);
    }
  }
  if (enemy.boss) {
    world.triggerHitstop(0.075);
    if (alive) world.bossKills.push(enemy.type);
    world.boss = null;
    for (let other of world.enemies) {
      if (!other.dead) {
        other.noDrop = true;
        other.noCombo = true;
        other.affix = null;
        other.cleanup = true;
        world.killEnemy(other);
      }
    }
    for (let bullet of world.eb) bullet.life = 0;
    world.beams.length = 0;
    world.hazards.length = 0;
    world.markers = [];
    world.planIdx = world.plan.length;
    world.emit("bossDown", {
      id: enemy.type,
      x: enemy.x,
      y: enemy.y,
      secs: world.bossT0 == null ? null : world.time - world.bossT0,
      damage: world.runStats.dmgTaken - (world.bossDmg0 || 0),
    });
  }
  if (enemy.boss || world.kills <= kills0 || !world.player.alive) return;
  if (enemy.type === "hiveBalloon" && world.state === "fight" && world.rng.chance(0.55)) {
    const value = rlCacheShards(world, 5),
      pickup = world.mkPickup("shard", enemy.x, enemy.y, value);
    pickup.vx = 0;
    pickup.vy = 0;
    pickup.cache = true;
    world.pickups.push(pickup);
  }
}

export function addCombo(world, cx, cy) {
  world.combo++;
  world.comboT = 2.2;
  if (world.combo > world.bestCombo) {
    world.bestCombo = world.combo;
  }
  for (let [at, bonus] of comboRewards) {
    if (world.combo === at) {
      world.shards += bonus;
      world.emit("combo", { n: at, bonus: bonus });
    }
  }
  // Bell Wave ('surge'): longer combos, and every 15th (12th) kill detonates a chime wave at the defeated enemy!
  const level = world.stats.surge || 0;
  if (!level) return;
  world.comboT += 0.5 * level;
  const every = level > 1 ? 12 : 15,
    player = world.player;
  if (world.combo % every === 0 && player.alive && world.state === "fight" && !world._rlSurging) {
    const radius = level > 1 ? 4.2 : 3.6,
      ox = cx ?? player.x,
      oy = cy ?? player.y;
    world._rlSurging = true;
    try {
      world.explode(ox, oy, radius, (level > 1 ? 120 : 85) * world.stats.dmgMul, {
        enemies: true,
        knock: 8,
        kind: "surge",
      });
    } finally {
      world._rlSurging = false;
    }
    world.emit("surge", { x: ox, y: oy, r: radius, n: world.combo, i: world.combo / every });
  }
}

export function explode(world, x, y, radius, dmg, opts = {}) {
  if (opts.enemies) {
    world.hash.query(x, y, radius, (enemy) => {
      const distance = Math.hypot(enemy.x - x, enemy.y - y);
      if (enemy.dead || distance > radius + enemy.r) return;
      const center = opts.kind === "emberLauncher" && distance <= radius * 0.5;
      world.hurtEnemy(
        enemy,
        center ? dmg * 1.2 : dmg,
        enemy.x - x,
        enemy.y - y,
        opts.knock || 3,
        !!opts.crit,
        blastSources[opts.kind] || "weapon",
      );
      if (opts.burn && !enemy.dead && !enemy.shielded && !enemy.ghost) {
        let burn = enemy.burnT > 0 ? enemy.burnDps : 0;
        enemy.burnT = Math.max(enemy.burnT, 3);
        enemy.burnDps = Math.max(burn, opts.burn);
        enemy.burnSrc = "burn";
      }
      if (opts.glaze && !enemy.dead && !enemy.shielded && !enemy.ghost) {
        enemy.glazeT = Math.max(enemy.glazeT || 0, 3.5);
      }
    });
  }
  if (opts.player) {
    let player = world.player;
    if (
      Math.hypot(player.x - x, player.y - y) < radius + player.r &&
      world.hurtPlayer(opts.dmgPlayer || dmg, x, y, opts.src || world._src) &&
      opts.chill
    ) {
      if (player.slowT <= 1.6) player.slowKind = "chill";
      player.slowT = Math.max(player.slowT, 1.6);
      world.emit("chill", { x: player.x, y: player.y });
    }
  }
  world.emit("boom", {
    x: x,
    y: y,
    r: radius,
    kind: opts.kind || "boom",
    src: opts.src ?? world._src ?? null,
    chill: !!opts.chill,
  });
}

export function chainFrom(world, from, jumps, dmg, hits, src = "weapon", rebound = false) {
  let cur = from,
    pts = [cur.x, cur.y],
    seen = new Set(hits || []),
    chained = 0;
  seen.add(from.id);
  for (let i = 0; i < jumps; i++) {
    let next = null,
      best = 5.5;
    world.hash.query(cur.x, cur.y, 5.5, (enemy) => {
      if (enemy.dead || enemy.ghost || seen.has(enemy.id)) return;
      let dist = Math.hypot(enemy.x - cur.x, enemy.y - cur.y) - enemy.r;
      if (dist < best && world.arena.los(cur.x, cur.y, enemy.x, enemy.y)) {
        best = dist;
        next = enemy;
      }
    });
    if (!next) break;
    seen.add(next.id);
    pts.push(next.x, next.y);
    chained++;
    let target = next;
    world.hurtEnemy(target, dmg, target.x - cur.x, target.y - cur.y, 0.5, false, src);
    cur = target;
  }
  // Storm Wand uses spare jumps to arc back into the original target.
  if (rebound && chained < jumps && !from.dead && !from.ghost) {
    const extraArcs = Math.max(0, jumps - chained);
    for (let i = 0; i < extraArcs && !from.dead; i++) {
      world.hurtEnemy(from, dmg * 0.45, 0, 0, 0.25, false, src);
      const a = (i * 2.1) % TAU;
      pts.push(from.x + Math.cos(a) * (from.r + 0.7), from.y + Math.sin(a) * (from.r + 0.7), from.x, from.y);
    }
  }
  if (pts.length > 2) {
    world.emit("chain", { pts: pts });
  }
  return chained;
}

export function updateTrails(world, dt) {
  if (!world.trails.length) return;
  // Phantom Wake: 65 * dmgMul DPS (16.25 per 0.25s tick) and 35% slow on foes
  let dmg = 16.25 * world.stats.dmgMul;
  for (let trail of world.trails) {
    trail.life -= dt;
    world.hash.query(trail.x, trail.y, 0.9, (enemy) => {
      if (!(
        enemy.dead ||
        enemy.trailT > world.time ||
        Math.hypot(enemy.x - trail.x, enemy.y - trail.y) > enemy.r + 0.9
      )) {
        enemy.trailT = world.time + 0.25;
        if (!enemy.boss) enemy.slowT = Math.max(enemy.slowT || 0, 0.8);
        world.hurtEnemy(enemy, dmg, 0, 0, 0, false, "trail");
      }
    });
  }
  let w = 0;
  for (let i = 0; i < world.trails.length; i++) if (world.trails[i].life > 0) world.trails[w++] = world.trails[i];
  world.trails.length = w;
}

export function pollenBurst(world, hazard) {
  world.hash.query(hazard.x, hazard.y, hazard.r, (enemy) => {
    if (enemy.dead || enemy.boss || Math.hypot(enemy.x - hazard.x, enemy.y - hazard.y) > hazard.r + enemy.r * 0.5)
      return;
    const burn = enemy.burnT > 0 ? enemy.burnDps : 0;
    enemy.burnT = Math.max(enemy.burnT, 1.5);
    enemy.burnDps = Math.max(burn, enemy.maxHp * 0.1);
    enemy.burnSrc = "pollen";
    enemy.slowT = Math.max(enemy.slowT, 1.2);
  });
  const player = world.player;
  if (
    player.alive &&
    player.dashT <= 0 &&
    player.iT <= 0 &&
    world.state === "fight" &&
    Math.hypot(player.x - hazard.x, player.y - hazard.y) < hazard.r + player.r
  ) {
    player.slowT = Math.max(player.slowT, 0.9);
    player.slowKind = "pollen";
    world.emit("stun", { x: player.x, y: player.y, skin: "pollen" });
  }
}
