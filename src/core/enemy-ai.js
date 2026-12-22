// Unified, modular enemy behavior dispatch. Every enemy role has a self-contained state machine handler.

import { clamp, TAU, turnToward, dampVelocity } from "./util.js";
import { enemyMuzzlePoint, SENTINEL_BEAMS as SENTINEL_SKIN } from "../data/combat-effects.js";

// Short aim beats (s) before shots and lunges that used to come with no warning. Each comes off the cooldown that
// follows, so the attack rhythm (and so the damage over time) stays the same.
const CARRIER_WINDUP = 0.32;
const DART_WINDUP = 0.3;
const SKATER_WINDUP = 0.28;
const SCARAB_WINDUP = 0.25;
const GHOST_WINDUP = 0.34;
const HOPPER_WINDUP = 0.48;
const MOLE_TUNNEL = 0.75;
// Throwers that gather a visible glint before they let go, with the length of that beat.
const GLINT_WINDUP = { cinderSlinger: 0.36, sunLancer: 0.4, astralOrb: 0.62 };

const RL_KITERS = new Set([
  "snapdragon",
  "longshot",
  "mushroomNest",
  "acornLobber",
  "mossHealer",
  "watchTower",
  "mineCart",
  "bombMaker",
  "crystalTower",
  "hiveBalloon",
  "dartSprite",
  "healingStone",
  "starSpider",
  "cinderSlinger",
  "sunLancer",
  "astralOrb",
]);

function updateSwarmer(game, enemy, dt, ctx) {
  if (enemy.hiveBee) {
    // Orbit around the player at mid-range, then periodically swoop inward along a curved dive
    const swoop = Math.sin(enemy.age * 2.4 + enemy.phase) > 0.45;
    const orbitDir = enemy.phase > Math.PI ? 1 : -1;
    const radial = swoop ? 1.15 : ctx.dist > 5.5 ? 0.65 : ctx.dist < 3.2 ? -0.35 : 0.15;
    const tangent = (swoop ? 0.45 : 0.92) * orbitDir;
    const tx = -ctx.cdy * tangent + ctx.cdx * radial;
    const ty = ctx.cdx * tangent + ctx.cdy * radial;
    const n = Math.hypot(tx, ty) || 1;
    const spd = ctx.speed * (swoop ? 1.28 : 1.05);
    enemy.vx = (tx / n) * spd;
    enemy.vy = (ty / n) * spd;
    return;
  }
  const wobble = Math.sin(enemy.age * 6 + enemy.phase) * 0.45;
  enemy.vx = (ctx.cdx - ctx.cdy * wobble) * ctx.speed;
  enemy.vy = (ctx.cdy + ctx.cdx * wobble) * ctx.speed;
}

function updateWalker(game, enemy, dt, ctx) {
  enemy.vx = ctx.cdx * ctx.speed;
  enemy.vy = ctx.cdy * ctx.speed;
}

function fireBarrels(game, enemy, angle, speed, damage, volley, radius) {
  const muzzles = [];
  for (const [side, spread] of volley) {
    const muzzle = enemyMuzzlePoint(enemy, angle, side);
    if (game.arena.outside(muzzle.x, muzzle.y, radius) || !game.arena.los(enemy.x, enemy.y, muzzle.x, muzzle.y, 0.08))
      continue;
    const shot = game.shoot(muzzle.x, muzzle.y, angle + spread, speed, damage, {
      r: radius,
      src: enemy.type,
      launchHeight: muzzle.height,
    });
    if (shot && !muzzles.some((origin) => origin.x === muzzle.x && origin.y === muzzle.y)) muzzles.push(muzzle);
  }
  if (!muzzles.length) return;
  enemy.recoilT = 0.25;
  game.emit("eshot", { ...muzzles[0], muzzles, type: enemy.type, frost: enemy.variant === "frost" });
}

function updateGunner(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 0) {
    enemy.face = turnToward(enemy.face, ang, 8 * dt);
    if (dist > 11 || !enemy.los) {
      enemy.vx = cdx * speed;
      enemy.vy = cdy * speed;
    } else if (dist < 6.5) {
      enemy.vx = (-dx / dist) * speed * 0.8;
      enemy.vy = (-dy / dist) * speed * 0.8;
    } else {
      const side = Math.sin(enemy.phase) > 0 ? 1 : -1;
      enemy.vx = (-dy / dist) * side * speed * 0.55;
      enemy.vy = (dx / dist) * side * speed * 0.55;
    }
    enemy.t -= dt;
    if (enemy.t <= 0 && enemy.los && dist < 15 && alive) {
      enemy.st = 1;
      enemy.t2 = 0.45;
      game.emit("charge", { x: enemy.x, y: enemy.y, type: enemy.type });
    }
  } else {
    enemy.vx = 0;
    enemy.vy = 0;
    if (enemy.t2 > 0.13) enemy.face = turnToward(enemy.face, ang, 10 * dt);
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      const side = enemy.barrel ?? -1;
      const volley = enemy.elite
        ? [
            [-1, -0.2],
            [side, 0],
            [1, 0.2],
          ]
        : [[side, 0]];
      fireBarrels(game, enemy, enemy.face, 8.2 + game.wave * 0.06, enemy.dmg, volley, 0.24);
      enemy.barrel = -side;
      enemy.st = 0;
      enemy.t = 2.2 + game.rng.next() * 0.9;
    }
  }
  return true;
}

function updateBomber(game, enemy, dt, ctx) {
  const { dist, cdx, cdy, speed, alive, player } = ctx;
  if (enemy.st === 0) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
    if (dist < 1.9 + player.r && alive) {
      enemy.st = 1;
      enemy.t2 = 0.55;
      game.emit("fuse", { x: enemy.x, y: enemy.y });
    }
  } else if (enemy.st === 1) {
    dampVelocity(enemy, 0.85, dt);
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.st = 3;
      game.explode(enemy.x, enemy.y, 2.6, 30 * game.stats.dmgMul, {
        enemies: true,
        player: true,
        dmgPlayer: enemy.dmg,
        knock: 5,
        kind: "firePot",
      });
      game.killEnemy(enemy);
    }
  }
}

function updateBrute(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 0) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
    enemy.t -= dt;
    if (enemy.t <= 0 && enemy.los && dist < 10 && alive) {
      enemy.st = 1;
      enemy.t2 = 0.8;
      enemy.ta = ang;
      game.emit("charge", { x: enemy.x, y: enemy.y, type: "ironGolem" });
    }
    return false;
  }
  if (enemy.st === 1) {
    enemy.vx = 0;
    enemy.vy = 0;
    if (enemy.t2 > 0.35) enemy.ta = turnToward(enemy.ta, ang, 2.5 * dt);
    enemy.face = turnToward(enemy.face, enemy.ta, 10 * dt);
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.st = 2;
      enemy.t2 = 0.6;
    }
    return true;
  }
  if (enemy.st === 2) {
    enemy.vx = Math.cos(enemy.ta) * 15;
    enemy.vy = Math.sin(enemy.ta) * 15;
    enemy.face = enemy.ta;
    enemy.t2 -= dt;
    if (enemy.hitWall && enemy.t2 < 0.5) {
      enemy.st = 3;
      enemy.t2 = 0.8;
      game.emit("thud", { x: enemy.x, y: enemy.y });
    } else if (enemy.t2 <= 0) {
      enemy.st = 0;
      enemy.t = 2.8 + game.rng.next() * 1.4;
    }
    return true;
  }
  enemy.vx = 0;
  enemy.vy = 0;
  enemy.t2 -= dt;
  if (enemy.t2 <= 0) {
    enemy.st = 0;
    enemy.t = 2.5 + game.rng.next();
  }
  return true;
}

function updateSniper(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 0) {
    if (dist > 14.5 || !enemy.los) {
      enemy.vx = cdx * speed;
      enemy.vy = cdy * speed;
    } else if (dist < 9.5) {
      enemy.vx = (-dx / dist) * speed;
      enemy.vy = (-dy / dist) * speed;
    } else {
      const side = Math.cos(enemy.phase) > 0 ? 1 : -1;
      enemy.vx = (-dy / dist) * side * speed * 0.4;
      enemy.vy = (dx / dist) * side * speed * 0.4;
    }
    enemy.t -= dt;
    if (enemy.t <= 0 && enemy.los && dist < 19 && alive) {
      enemy.st = 1;
      enemy.t2 = 1.25;
      enemy.ta = enemy.face;
      game.emit("aim", { x: enemy.x, y: enemy.y });
    }
  } else {
    enemy.vx = 0;
    enemy.vy = 0;
    if (enemy.t2 > 0.35) enemy.ta = turnToward(enemy.ta, ang, 3 * dt);
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      fireBarrels(game, enemy, enemy.ta, 22, enemy.dmg, [[0, 0]], 0.2);
      enemy.face = enemy.ta;
      enemy.st = 0;
      enemy.t = 3 + game.rng.next() * 1.2;
      return true;
    }
  }
  enemy.face = enemy.st === 1 ? enemy.ta : turnToward(enemy.face, ang, 8 * dt);
  return true;
}

function updateHive(game, enemy, dt, ctx) {
  const { dist, cdx, cdy, speed } = ctx;
  if (dist > 6 || !enemy.los) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else {
    dampVelocity(enemy, 0.9, dt);
  }
  enemy.t -= dt;
  const maxKids = enemy.elite ? 7 : 5,
    spawnNow = enemy.t <= 0;
  if (spawnNow) enemy.t = 3.2;
  if (spawnNow && enemy.kids < maxKids && game.enemies.length < 75) {
    const angle = game.rng.next() * TAU,
      kid = game.spawnEnemy(
        "smallBug",
        enemy.x + Math.cos(angle) * (enemy.r + 0.5),
        enemy.y + Math.sin(angle) * (enemy.r + 0.5),
        {
          parent: enemy.id,
          parentRef: enemy,
          hpF: 0.8,
        },
      );
    kid.spawnT = 0.15;
    kid.noDrop = game.rng.chance(0.5);
    enemy.kids++;
    game.emit("hatch", { x: enemy.x, y: enemy.y });
  }
  enemy.face += dt * 0.6;
  return true;
}

function updateBulwark(game, enemy, dt, ctx) {
  const { ang, cdx, cdy, speed } = ctx;
  if (enemy.guardFlash > 0) enemy.guardFlash -= dt * 5;
  if (enemy.guardDown > 0) {
    enemy.guardDown -= dt;
    dampVelocity(enemy, 0.9, dt);
    if (enemy.guardDown <= 0) {
      enemy.guard = enemy.guardMax;
      game.emit("guardUp", { x: enemy.x, y: enemy.y });
    }
    return true;
  }
  enemy.vx = cdx * speed;
  enemy.vy = cdy * speed;
  enemy.face = turnToward(enemy.face, ang, 0.95 * dt);
  return true;
}

function updateStriker(game, enemy, dt, ctx) {
  const { dx, dy, dist, cdx, cdy, speed, alive, player } = ctx;
  if (enemy.st === 0) {
    if (dist > 7 || !enemy.los) {
      enemy.vx = cdx * speed;
      enemy.vy = cdy * speed;
    } else {
      const side = Math.sin(enemy.phase) > 0 ? 1 : -1;
      enemy.vx = (-dy / dist) * side * speed * 0.6;
      enemy.vy = (dx / dist) * side * speed * 0.6;
    }
    enemy.t -= dt;
    if (enemy.t <= 0 && enemy.los && dist < 13 && alive) {
      const away = Math.atan2(enemy.y - player.y, enemy.x - player.x),
        first = game.rng.chance(0.5) ? 1 : -1;
      let spot = null;
      for (const side of [first, -first]) {
        const angle = away + side * 1.35,
          sx = player.x + Math.cos(angle) * 3.3,
          sy = player.y + Math.sin(angle) * 3.3;
        if (!game.arena.outside(sx, sy, 1) && !game.arena.blocked(sx, sy, enemy.r + 0.3)) {
          spot = { x: sx, y: sy };
          break;
        }
      }
      if (spot) {
        enemy.st = 1;
        enemy.t2 = 0.7;
        enemy.tx = spot.x;
        enemy.ty = spot.y;
        game.emit("blinkWarn", { x: spot.x, y: spot.y, fx: enemy.x, fy: enemy.y, src: "blinkBlade" });
      } else {
        enemy.t = 0.8;
      }
    }
    return false;
  }
  if (enemy.st === 1) {
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      const fromX = enemy.x,
        fromY = enemy.y;
      game.emit("blink", { x: fromX, y: fromY, tx: enemy.tx, ty: enemy.ty, small: true, src: "blinkBlade" });
      enemy.x = enemy.tx;
      enemy.y = enemy.ty;
      game.arena.resolve(enemy, enemy.r);
      game.emit("blink", { x: enemy.x, y: enemy.y, fx: fromX, fy: fromY, small: true, in: true, src: "blinkBlade" });
      enemy.st = 2;
      enemy.t2 = 0.32;
      enemy.ta = Math.atan2(player.y - enemy.y, player.x - enemy.x);
    }
    return true;
  }
  if (enemy.st === 2) {
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.face = turnToward(enemy.face, enemy.ta, 14 * dt);
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.st = 3;
      enemy.t2 = 0.24;
      game.emit("charge", { x: enemy.x, y: enemy.y, type: "blinkBlade" });
    }
    return true;
  }
  enemy.vx = Math.cos(enemy.ta) * 17;
  enemy.vy = Math.sin(enemy.ta) * 17;
  enemy.face = enemy.ta;
  enemy.t2 -= dt;
  if (enemy.t2 <= 0 || (enemy.hitWall && enemy.t2 < 0.2)) {
    enemy.st = 0;
    enemy.t = 3 + game.rng.next() * 1.5;
  }
  return true;
}

// Bog Hopper ('bogHopper'): jumps in a parabolic arc (enemy.jumpZ) over low obstacles and floor hazards,
// landing with a 1.6m bog-splash that leaves a 2.5s mud/acid puddle.
function updateLeaper(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed, alive } = ctx;
  const HOP_DUR = 0.58;
  if (enemy.st === 0) {
    enemy.jumpZ = 0;
    enemy.leaping = false;
    if (dist > 7.5 || !enemy.los) {
      enemy.vx = cdx * speed;
      enemy.vy = cdy * speed;
    } else {
      dampVelocity(enemy, 0.85, dt);
      enemy.t -= dt;
      if (enemy.t <= 0 && alive) {
        enemy.st = 1;
        enemy.t2 = HOPPER_WINDUP;
        enemy.ta = ang;
        game.emit("charge", { x: enemy.x, y: enemy.y, type: "bogHopper" });
      }
    }
  } else if (enemy.st === 1) {
    enemy.jumpZ = 0;
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.ta = turnToward(enemy.ta, ang, 3.8 * dt);
    enemy.face = enemy.ta;
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.st = 2;
      enemy.t2 = HOP_DUR;
      enemy.leaping = true;
      enemy.vx = Math.cos(enemy.ta) * 13.5;
      enemy.vy = Math.sin(enemy.ta) * 13.5;
      game.emit("blink", { x: enemy.x, y: enemy.y, leap: true, src: "bogHopper" });
    }
  } else {
    enemy.t2 -= dt;
    const prog = clamp(1 - enemy.t2 / HOP_DUR, 0, 1);
    enemy.jumpZ = Math.sin(prog * Math.PI) * 1.55;
    enemy.leaping = enemy.jumpZ > 0.25;
    dampVelocity(enemy, 0.985, dt);
    if (enemy.t2 <= 0) {
      enemy.jumpZ = 0;
      enemy.leaping = false;
      enemy.st = 0;
      enemy.t = 2.2 + game.rng.next() * 1.2;
      enemy.hitWall = false;
      game.arena.resolve(enemy, enemy.r);
      // Land with a 1.6m bog-splash that leaves a 2.5s mud/acid puddle
      if (game.arena.acid && game.arena.acid.filter((p) => p.life != null).length < 14) {
        game.arena.acid.push({ x: enemy.x, y: enemy.y, r: 1.6, life: 2.5 });
      }
      game.emit("thud", { x: enemy.x, y: enemy.y, src: "bogHopper" });
    }
  }
  const facing = enemy.st === 1 ? enemy.ta : enemy.st === 2 ? Math.atan2(enemy.vy, enemy.vx) : ang;
  enemy.face = turnToward(enemy.face, facing, 10 * dt);
  return true;
}

// Watch Tower ('turret'): walks into LOS, then anchors into a rooted tower (speed = 0, -35% knockback taken)
// that fires a 2-bolt chime salvo + a 3.2m radial shock-ring, only uprooting if the player stays out of range for 3.5s.
function updateTurret(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed, alive } = ctx;
  const inRange = enemy.los && dist < 17.5;
  if (!enemy.anchored) {
    if (!inRange) {
      enemy.vx = cdx * speed;
      enemy.vy = cdy * speed;
      enemy.face = turnToward(enemy.face, Math.atan2(enemy.vy, enemy.vx), 6 * dt);
      return true;
    }
    enemy.anchored = true;
    enemy.outT = 0;
    enemy.vx = 0;
    enemy.vy = 0;
    game.emit("plant", { x: enemy.x, y: enemy.y, type: "watchTower" });
  }
  // Stationary rooted tower
  enemy.vx = 0;
  enemy.vy = 0;
  if (!inRange) {
    enemy.outT = (enemy.outT || 0) + dt;
    if (enemy.outT >= 3.5) {
      enemy.anchored = false;
      enemy.st = 0;
      return true;
    }
  } else {
    enemy.outT = 0;
  }
  if (enemy.st === 0) {
    enemy.face = turnToward(enemy.face, ang, 4 * dt);
    enemy.t -= dt;
    if (enemy.t <= 0 && inRange && alive) {
      enemy.st = 1;
      enemy.t2 = 0.58;
      enemy.ta = ang;
      game.emit("aim", { x: enemy.x, y: enemy.y, type: "watchTower" });
    }
  } else {
    enemy.ta = turnToward(enemy.ta, ang, 2.6 * dt);
    enemy.face = enemy.ta;
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      const volley = enemy.elite
        ? [
            [-1, -0.14],
            [-1, 0],
            [1, 0.14],
          ]
        : [
            [-1, -0.08],
            [1, 0.08],
          ];
      fireBarrels(game, enemy, enemy.ta, 19, enemy.dmg * 0.9, volley, 0.21);
      // 3.2m radial shock-ring around the rooted tower
      game.hazard({
        x: enemy.x,
        y: enemy.y,
        r: 3.2,
        delay: 0.55,
        dmg: enemy.dmg * 0.65,
        kind: "stomp",
      });
      enemy.st = 0;
      enemy.t = 2.4 + game.rng.next() * 1.0;
    }
  }
  return true;
}

function updateMender(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed } = ctx;
  enemy.mendT = Math.max(0, (enemy.mendT || 0) - dt);
  if (dist > 13 || !enemy.los) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else if (dist < 8) {
    enemy.vx = (-dx / dist) * speed;
    enemy.vy = (-dy / dist) * speed;
  } else {
    const side = Math.sin(enemy.phase) > 0 ? 1 : -1;
    enemy.vx = (-dy / dist) * side * speed * 0.5;
    enemy.vy = (dx / dist) * side * speed * 0.5;
  }
  enemy.t -= dt;
  if (enemy.t <= 0) {
    enemy.t = 2.8;
    let target = null,
      lowest = 0.92;
    game.hash.query(enemy.x, enemy.y, 9, (other) => {
      if (
        other.dead ||
        other === enemy ||
        other.boss ||
        other.type === "mossHealer" ||
        Math.hypot(other.x - enemy.x, other.y - enemy.y) > 9
      )
        return;
      const frac = other.hp / other.maxHp;
      if (frac < lowest) {
        lowest = frac;
        target = other;
      }
    });
    if (target) {
      target.hp = Math.min(target.maxHp, target.hp + target.maxHp * (enemy.elite ? 0.22 : 0.15));
      target.healFlash = 0.36;
      enemy.mendT = 0.4;
      game.emit("mend", { x: enemy.x, y: enemy.y, tx: target.x, ty: target.y, type: "mossHealer" });
    }
  }
  enemy.face = turnToward(enemy.face, ang, 5 * dt);
  return true;
}

function updateMortar(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive, player } = ctx;
  if (dist > 16 || !enemy.los) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else if (dist < 9) {
    enemy.vx = (-dx / dist) * speed;
    enemy.vy = (-dy / dist) * speed;
  } else {
    dampVelocity(enemy, 0.85, dt);
  }
  enemy.t -= dt;
  if (enemy.st === 1) {
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) enemy.st = 0;
  }
  if (enemy.t <= 0 && dist < 19 && alive) {
    const shots = enemy.elite ? 3 : 1;
    for (let k = 0; k < shots; k++) {
      let tx = player.x + player.vx * 0.9 + (shots > 1 ? game.rng.range(-2.2, 2.2) : 0),
        ty = player.y + player.vy * 0.9 + (shots > 1 ? game.rng.range(-2.2, 2.2) : 0);
      tx = clamp(tx, -game.arena.W + 1, game.arena.W - 1);
      ty = clamp(ty, -game.arena.H + 1, game.arena.H - 1);
      game.hazard({
        x: tx,
        y: ty,
        r: 2,
        delay: 1.5 + k * 0.15,
        dmg: enemy.dmg,
        kind: "acornLobber",
        sx: enemy.x,
        sy: enemy.y,
        chill: enemy.variant === "frost",
      });
    }
    enemy.recoilT = 0.25;
    game.emit("lob", { x: enemy.x, y: enemy.y, frost: enemy.variant === "frost" });
    enemy.st = 1;
    enemy.t2 = 0.35;
    enemy.t = (3.8 + game.rng.next() * 1.2) * (enemy.los ? 1 : 1.6);
  }
  enemy.face = turnToward(enemy.face, ang, 4 * dt);
  return true;
}

// Wild Boar ('charger'): 1.4x charge contact damage and ricochets once off the first wall it hits at 70% speed
// with a spark shower instead of stopping immediately.
function updateCharger(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 0) {
    enemy.charging = false;
    enemy.bounced = false;
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
    enemy.t -= dt;
    enemy.face = turnToward(enemy.face, ang, 9 * dt);
    if (alive && dist < 11 && dist > 3.5 && enemy.t <= 0 && enemy.los) {
      enemy.st = 1;
      enemy.t2 = 0.46;
      enemy.ta = ang;
      enemy.vx *= 0.2;
      enemy.vy *= 0.2;
      game.emit("charge", { x: enemy.x, y: enemy.y, type: enemy.type });
    }
  } else if (enemy.st === 1) {
    enemy.charging = false;
    dampVelocity(enemy, 0.65, dt);
    enemy.t2 -= dt;
    enemy.face = turnToward(enemy.face, enemy.ta, 16 * dt);
    if (enemy.t2 <= 0) {
      enemy.st = 2;
      enemy.t2 = 0.78;
      enemy.charging = true;
      enemy.bounced = false;
      enemy.hitWall = false;
      enemy.vx = Math.cos(enemy.ta) * 16.5;
      enemy.vy = Math.sin(enemy.ta) * 16.5;
      game.emit("edash", { x: enemy.x, y: enemy.y, a: enemy.ta, type: enemy.type });
    }
  } else {
    enemy.charging = true;
    enemy.t2 -= dt;
    if (enemy.hitWall && !enemy.bounced) {
      enemy.bounced = true;
      enemy.hitWall = false;
      // Ricochet off the wall/obstacle toward the player at 70% speed with a spark shower
      const curSpd = Math.max(10.5, Math.hypot(enemy.vx, enemy.vy) * 0.7);
      const bounceAng = turnToward(enemy.ta + Math.PI, ang, 1.1);
      enemy.ta = bounceAng;
      enemy.face = bounceAng;
      enemy.vx = Math.cos(bounceAng) * curSpd;
      enemy.vy = Math.sin(bounceAng) * curSpd;
      enemy.t2 = Math.max(enemy.t2, 0.36);
      game.emit("thud", { x: enemy.x, y: enemy.y, src: "wildBoar" });
    } else {
      dampVelocity(enemy, 0.988, dt);
    }
    if (enemy.t2 <= 0 || (enemy.hitWall && enemy.bounced)) {
      enemy.charging = false;
      enemy.st = 0;
      enemy.t = 1.5 + game.rng.next() * 1.1;
    }
  }
  return true;
}

// Mine Cart ('minebot'): plants persistent 7s armed Ember-Pots on the arena floor (up to 3 active,
// shootable by the player to detonate onto enemies!).
function updateMinebot(game, enemy, dt, ctx) {
  const { dx, dy, dist, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 0) {
    const retreat = dist < 5.2;
    enemy.vx = (retreat ? -cdx : cdx) * speed * (retreat ? 1.35 : 1);
    enemy.vy = (retreat ? -cdy : cdy) * speed * (retreat ? 1.35 : 1);
    enemy.t -= dt;
    enemy.face = turnToward(enemy.face, Math.atan2(dy, dx), 8 * dt);
    if (alive && dist < 11.5 && dist > 3.2 && enemy.t <= 0 && enemy.los) {
      let activePots = 0;
      for (const h of game.hazards) {
        if (h.kind === "mine" && h.ownerId === enemy.id && h.t < h.delay) activePots++;
      }
      if (activePots < 3) {
        enemy.st = 1;
        enemy.t2 = 0.45;
        enemy.vx = 0;
        enemy.vy = 0;
        game.hazard({
          x: enemy.x,
          y: enemy.y,
          r: 1.45,
          delay: 7.0,
          dmg: enemy.dmg * 1.25,
          kind: "mine",
          shootable: true,
          hitR: 0.72,
          ownerId: enemy.id,
        });
        game.emit("mine", { x: enemy.x, y: enemy.y });
      } else {
        enemy.t = 1.0;
      }
    }
  } else {
    enemy.t2 -= dt;
    enemy.face = turnToward(enemy.face, Math.atan2(dy, dx), 8 * dt);
    if (enemy.t2 <= 0) {
      enemy.st = 0;
      enemy.t = 2.2 + game.rng.next() * 1.1;
    }
  }
  return true;
}

function updateSapper(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed, alive, player } = ctx;
  if (enemy.st === 0) {
    const retreat = dist < 5.5;
    enemy.vx = (retreat ? -cdx : cdx) * speed * (retreat ? 1.35 : 1);
    enemy.vy = (retreat ? -cdy : cdy) * speed * (retreat ? 1.35 : 1);
    enemy.t -= dt;
    enemy.face = turnToward(enemy.face, ang, 8 * dt);
    if (alive && dist < 10.5 && dist > 3.6 && enemy.t <= 0 && enemy.los) {
      enemy.st = 1;
      enemy.t2 = 0.65;
      enemy.vx *= 0.15;
      enemy.vy *= 0.15;
      const flank = ang + (game.rng.chance(0.5) ? 0.42 : -0.42),
        tx = clamp(player.x + Math.cos(flank) * 2.8, -game.arena.W + 1.2, game.arena.W - 1.2),
        ty = clamp(player.y + Math.sin(flank) * 2.8, -game.arena.H + 1.2, game.arena.H - 1.2);
      game.hazard({
        x: tx,
        y: ty,
        r: 1.55,
        delay: 1.05,
        dmg: enemy.dmg * 1.25,
        kind: "bombMaker",
        sx: enemy.x,
        sy: enemy.y,
      });
      game.emit("mine", { x: enemy.x, y: enemy.y });
    }
  } else {
    enemy.t2 -= dt;
    enemy.face = turnToward(enemy.face, ang, 8 * dt);
    if (enemy.t2 <= 0) {
      enemy.st = 0;
      enemy.t = 2.4 + game.rng.next() * 1.3;
    }
  }
  return true;
}

// Star Ghost ('starGhost'): while veiled (ghost = true), glides rapidly (8.5 m/s) toward the player's flank
// leaving faint starlight footprints, then materializes, holds for a readable beat and rushes along a locked line.
function updatePhantom(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed, alive, player } = ctx;
  if (enemy.st === 0) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
    enemy.face = turnToward(enemy.face, ang, 10 * dt);
    enemy.t -= dt;
    if (alive && dist < 9.5 && dist > 3.2 && enemy.t <= 0) {
      enemy.st = 1;
      enemy.t2 = 0.75;
      enemy.ghost = true;
      enemy.flankSide = game.rng.chance(0.5) ? 1 : -1;
      enemy.stepEmitT = 0;
      enemy.t = 2.7;
      game.emit("blink", { x: enemy.x, y: enemy.y, small: true, phase: true, src: "starGhost" });
    }
  } else if (enemy.st === 1) {
    enemy.ghost = true;
    const flankAng = ang + (enemy.flankSide || 1) * 1.1,
      tx = player.x - Math.cos(flankAng) * 2.2,
      ty = player.y - Math.sin(flankAng) * 2.2,
      fdx = tx - enemy.x,
      fdy = ty - enemy.y,
      fdist = Math.hypot(fdx, fdy) || 0.001,
      glideSpd = 8.5 * (speed / Math.max(0.1, enemy.def.speed));
    enemy.vx = (fdx / fdist) * glideSpd;
    enemy.vy = (fdy / fdist) * glideSpd;
    enemy.face = turnToward(enemy.face, ang, 12 * dt);
    enemy.stepEmitT = (enemy.stepEmitT || 0) - dt;
    if (enemy.stepEmitT <= 0) {
      enemy.stepEmitT = 0.14;
      game.emit("step", { x: enemy.x, y: enemy.y, ground: "starlight", ghost: true });
    }
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.ghost = false;
      enemy.st = 3;
      enemy.t2 = GHOST_WINDUP;
      enemy.ta = ang;
      game.emit("blink", { x: enemy.x, y: enemy.y, small: true, in: true, phase: true, src: "starGhost" });
    }
  } else if (enemy.st === 3) {
    // Solid again beside the Keeper: it hangs still with its heading locked for a beat, then rushes.
    enemy.ghost = false;
    dampVelocity(enemy, 0.6, dt);
    enemy.face = turnToward(enemy.face, enemy.ta, 16 * dt);
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.st = 2;
      enemy.t2 = 0.32;
      enemy.vx = Math.cos(enemy.ta) * 13.5;
      enemy.vy = Math.sin(enemy.ta) * 13.5;
      game.emit("edash", { x: enemy.x, y: enemy.y, a: enemy.ta, type: enemy.type });
    }
  } else {
    enemy.ghost = false;
    enemy.t2 -= dt;
    dampVelocity(enemy, 0.985, dt);
    if (enemy.t2 <= 0) enemy.st = 0;
  }
  return true;
}

// Crystal Tower ('crystalTower'): sweeps its beam across a wide arc (rot: 0.65 over 1.1s).
function updateSentinel(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 0) {
    if (dist > 12) {
      enemy.vx = cdx * speed;
      enemy.vy = cdy * speed;
    } else if (dist < 8.5) {
      enemy.vx = (-dx / dist) * speed * 0.7;
      enemy.vy = (-dy / dist) * speed * 0.7;
    } else if (!enemy.los) {
      enemy.vx = cdx * speed * 0.6;
      enemy.vy = cdy * speed * 0.6;
    } else {
      dampVelocity(enemy, 0.65, dt);
    }
    enemy.face = turnToward(enemy.face, ang, 6 * dt);
    enemy.t -= dt;
    if (alive && dist < 15 && dist > 5.5 && enemy.t <= 0 && enemy.los) {
      enemy.st = 1;
      enemy.t2 = 0.65;
      enemy.sweepDir = game.rng.chance(0.5) ? 1 : -1;
      enemy.ta = ang - enemy.sweepDir * 0.35;
      enemy.vx *= 0.2;
      enemy.vy *= 0.2;
    }
  } else if (enemy.st === 1) {
    enemy.t2 -= dt;
    dampVelocity(enemy, 0.72, dt);
    enemy.face = turnToward(enemy.face, enemy.ta, 8 * dt);
    if (enemy.t2 <= 0) {
      const dir = enemy.sweepDir || 1;
      game.beam({
        x: enemy.x,
        y: enemy.y,
        a: enemy.ta,
        len: 18,
        w: 0.24,
        warn: 0.55,
        dur: 1.1,
        rot: 0.65 * dir,
        dmg: enemy.dmg * 1.2,
        color: enemy.def.color,
        follow: enemy,
        skin: SENTINEL_SKIN[game.arena.biome.id] || null,
      });
      game.emit("beamWarn", {
        x: enemy.x,
        y: enemy.y,
        small: true,
        skin: SENTINEL_SKIN[game.arena.biome.id] || null,
      });
      enemy.st = 2;
      enemy.t2 = 2.6 + game.rng.next() * 1.1;
    }
  } else {
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.st = 0;
      enemy.t = 0.6 + game.rng.next() * 0.8;
    }
  }
  return true;
}

// Hive Balloon ('carrier'): releases up to 2 little Hive Bees (mite-sized flyers that orbit and swoop)
// while lobbing a heavy glob of honey.
function updateCarrier(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (dist < 8.5) {
    enemy.vx = (-dx / dist) * speed;
    enemy.vy = (-dy / dist) * speed;
  } else if (dist > 12) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else {
    const side = Math.sin(enemy.age * 1.7 + enemy.phase);
    enemy.vx = Math.cos(ang + Math.PI / 2) * side * speed;
    enemy.vy = Math.sin(ang + Math.PI / 2) * side * speed;
  }
  enemy.face = turnToward(enemy.face, ang, 7 * dt);
  enemy.t -= dt;
  if (enemy.st === 0) {
    if (alive && dist < 15 && dist > 5.5 && enemy.t <= 0 && enemy.los) {
      // A glob of honey swells at the hive mouth for a beat before it is flung (the beat comes off the reload).
      enemy.st = 1;
      enemy.t = CARRIER_WINDUP;
      game.emit("aim", { x: enemy.x, y: enemy.y, type: "hiveBalloon" });
    }
    return true;
  }
  if (enemy.t <= 0) {
    enemy.st = 0;
    enemy.t = 2.4 - CARRIER_WINDUP + game.rng.next() * 1.0;
    if (!alive) return true;
    // Fling the heavy honey glob
    game.shoot(enemy.x, enemy.y, ang, 16, enemy.dmg * 1.05, {
      kind: "hiveBalloon",
      r: 0.28,
      life: 3.4,
      homing: 0.7,
    });
    // Launch up to 2 little Hive Bees
    enemy.escorts = (enemy.escorts || []).filter((e) => e && !e.dead);
    if (enemy.escorts.length < 2 && game.enemies.length < 75) {
      const launchAng = ang + (enemy.escorts.length === 0 ? -0.65 : 0.65);
      const skiff = game.spawnEnemy(
        "bumbleBee",
        enemy.x + Math.cos(launchAng) * (enemy.r + 0.45),
        enemy.y + Math.sin(launchAng) * (enemy.r + 0.45),
        {
          parent: enemy.id,
          parentRef: enemy,
          hpF: 1.0,
          noVariant: true,
        },
      );
      skiff.spawnT = 0.12;
      skiff.noDrop = true;
      skiff.hiveBee = true;
      skiff.kx = Math.cos(launchAng) * 6;
      skiff.ky = Math.sin(launchAng) * 6;
      enemy.escorts.push(skiff);
      game.emit("hatch", { x: enemy.x, y: enemy.y, src: "hiveBalloon" });
    }
    enemy.recoilT = 0.25;
    game.emit("eshot", { x: enemy.x, y: enemy.y, type: "hiveBalloon" });
  }
  return true;
}

function updateDrone(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  const side = Math.sin(enemy.age * 2.1 + enemy.phase);
  if (dist < 7) {
    enemy.vx = (-dx / dist) * speed;
    enemy.vy = (-dy / dist) * speed;
  } else if (dist > 11 || !enemy.los) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else {
    enemy.vx = Math.cos(ang + Math.PI / 2) * side * speed;
    enemy.vy = Math.sin(ang + Math.PI / 2) * side * speed;
  }
  enemy.face = turnToward(enemy.face, ang, 7 * dt);
  enemy.t -= dt;
  if (enemy.st === 0) {
    if (alive && dist < 16 && dist > 4.5 && enemy.t <= 0 && enemy.los) {
      // A starlight glint gathers on the shard for a beat before the needles fly (the beat comes off the reload).
      enemy.st = 1;
      enemy.t = DART_WINDUP;
      game.emit("charge", { x: enemy.x, y: enemy.y, type: "dartSprite" });
    }
    return true;
  }
  if (enemy.t <= 0) {
    enemy.st = 0;
    enemy.t = 2.2 - DART_WINDUP + game.rng.next() * 0.8;
    if (!alive) return true;
    for (const off of [-0.18, 0.18]) {
      game.shoot(enemy.x, enemy.y, ang + off, 18, enemy.dmg * 0.72, { kind: "dartSprite", life: 2.8, homing: 1.6 });
    }
    enemy.recoilT = 0.25;
    game.emit("eshot", { x: enemy.x, y: enemy.y, type: "dartSprite" });
  }
  return true;
}

// Burrow Mole ('burrowMole'): burrows underground (enemy.ghost = true, lowered Y offset, dirt-wake particles)
// while tracking toward the player, then pauses with a 0.55s rumbling ring telegraph before erupting upward.
function updateDriller(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 0) {
    enemy.ghost = false;
    enemy.burrowY = 0;
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
    enemy.face = turnToward(enemy.face, ang, 7 * dt);
    enemy.t -= dt;
    if (alive && dist < 9.5 && dist > 3.2 && enemy.t <= 0 && enemy.los) {
      enemy.st = 1;
      enemy.t2 = MOLE_TUNNEL;
      enemy.ta = ang;
      enemy.ghost = true;
      enemy.burrowY = -0.58;
      game.emit("blink", { x: enemy.x, y: enemy.y, small: true, burrow: true, src: "burrowMole" });
      game.emit("charge", { x: enemy.x, y: enemy.y, type: "burrowMole" });
    }
  } else if (enemy.st === 1) {
    // Burrowing underground toward the player
    enemy.ghost = true;
    enemy.burrowY = -0.62;
    enemy.t2 -= dt;
    enemy.ta = turnToward(enemy.ta, ang, 3.2 * dt);
    enemy.face = enemy.ta;
    const burrowSpd = 10.5 * (speed / Math.max(0.1, enemy.def.speed));
    enemy.vx = Math.cos(enemy.ta) * burrowSpd;
    enemy.vy = Math.sin(enemy.ta) * burrowSpd;
    if (enemy.t2 <= 0 || dist < 1.6 || enemy.hitWall) {
      enemy.st = 2;
      enemy.t2 = 0.55;
      enemy.vx = 0;
      enemy.vy = 0;
      // 0.55s rumbling ring telegraph before eruption
      game.hazard({ x: enemy.x, y: enemy.y, r: 1.75, delay: 0.55, dmg: enemy.dmg * 0.85, kind: "drill" });
      game.emit("blinkWarn", { x: enemy.x, y: enemy.y, src: "burrowMole" });
    }
  } else {
    // Paused beneath the rumbling ring before erupting
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.t2 -= dt;
    if (enemy.t2 <= 0) {
      enemy.ghost = false;
      enemy.burrowY = 0;
      enemy.st = 0;
      enemy.t = 1.8 + game.rng.next() * 1.2;
      game.arena.resolve(enemy, enemy.r);
      game.emit("thud", { x: enemy.x, y: enemy.y, src: "burrowMole" });
    }
  }
  return true;
}

// Healing Stone ('beacon'): anchors in place during its 1.2s chant and projects a visible golden warding tether
// to up to two allies, preferring wounded targets, then the nearest available allies.
function updateBeacon(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed } = ctx;
  if (enemy.st === 1) {
    // Anchored 1.2s warding chant
    enemy.vx = 0;
    enemy.vy = 0;
    enemy.t2 -= dt;
    const targets = [];
    for (const id of enemy.tetherIds || []) {
      const ally = game.enemies.find((e) => e.id === id && !e.dead && !e.boss);
      if (ally) {
        ally.wardedT = Math.max(ally.wardedT || 0, 0.35);
        targets.push({ id: ally.id, x: ally.x, y: ally.y });
      }
    }
    enemy.tethers = targets;
    if (enemy.t2 <= 0) {
      for (const id of enemy.tetherIds || []) {
        const ally = game.enemies.find((e) => e.id === id && !e.dead && !e.boss);
        if (ally) {
          ally.hp = Math.min(ally.maxHp, ally.hp + ally.maxHp * 0.08);
          ally.wardedT = Math.max(ally.wardedT || 0, 1.5);
          ally.healFlash = 0.3;
        }
      }
      enemy.tethers = null;
      enemy.tetherIds = null;
      enemy.st = 0;
      enemy.t = 2.8 + game.rng.next() * 0.8;
      game.emit("mend", { x: enemy.x, y: enemy.y, r: 6.5, type: "healingStone" });
    }
    return true;
  }
  enemy.tethers = null;
  if (dist < 9.5) {
    enemy.vx = -cdx * speed * 0.85;
    enemy.vy = -cdy * speed * 0.85;
  } else if (dist > 13) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else {
    const side = Math.sin(enemy.age * 1.5 + enemy.phase);
    enemy.vx = Math.cos(ang + Math.PI / 2) * side * speed * 0.7;
    enemy.vy = Math.sin(ang + Math.PI / 2) * side * speed * 0.7;
  }
  enemy.face = turnToward(enemy.face, ang, 5 * dt);
  enemy.t -= dt;
  if (enemy.t <= 0) {
    const candidates = [];
    game.hash.query(enemy.x, enemy.y, 7.5, (ally) => {
      if (ally === enemy || ally.dead || ally.boss || ally.type === "healingStone") return;
      const d = Math.hypot(ally.x - enemy.x, ally.y - enemy.y);
      if (d <= 7.5 + ally.r) candidates.push({ ally, d, healthy: Number(ally.hp >= ally.maxHp) });
    });
    candidates.sort((a, b) => a.healthy - b.healthy || a.d - b.d);
    const chosen = candidates.slice(0, 2).map((c) => c.ally);
    if (chosen.length) {
      enemy.st = 1;
      enemy.t2 = 1.2;
      enemy.tetherIds = chosen.map((a) => a.id);
      enemy.tethers = chosen.map((a) => ({ id: a.id, x: a.x, y: a.y }));
      for (const ally of chosen) ally.wardedT = Math.max(ally.wardedT || 0, 1.25);
    } else {
      enemy.t = 1.2;
    }
  }
  return true;
}

// Star Spider ('weaver'): when warping from point A to point B, strings a 3.0s glowing Star-Silk Tether
// between A and B that slows the player if crossed (and snaps with a bonus spark if dashed through).
function updateWeaver(game, enemy, dt, ctx) {
  const { ang, speed, alive, player } = ctx;
  const side = Math.sin(enemy.age * 2.8 + enemy.phase);
  enemy.vx = Math.cos(ang + Math.PI / 2) * side * speed;
  enemy.vy = Math.sin(ang + Math.PI / 2) * side * speed;
  enemy.face = turnToward(enemy.face, ang, 8 * dt);
  if (enemy.st === 1) {
    enemy.t2 -= dt;
    dampVelocity(enemy, 0.3, dt);
    if (enemy.t2 <= 0) {
      enemy.st = 0;
      if (alive) {
        const aim = Math.atan2(player.y - enemy.y, player.x - enemy.x);
        for (const off of [-0.22, 0, 0.22]) {
          game.shoot(enemy.x, enemy.y, aim + off, 24, enemy.dmg * 0.72, { kind: "starSpider", life: 2.6 });
        }
        enemy.recoilT = 0.25;
        game.emit("eshot", { x: enemy.x, y: enemy.y, type: "starSpider" });
      }
      enemy.t = 3.4 + game.rng.next() * 1.2;
    }
    return true;
  }
  enemy.t -= dt;
  if (enemy.t <= 0 && !alive) enemy.t = 1;
  if (enemy.t <= 0) {
    const spot = game.arena.freePoint(game.rng, player.x, player.y, 7.4, 1.25);
    if (spot) {
      const ox = enemy.x,
        oy = enemy.y;
      enemy.x = spot.x;
      enemy.y = spot.y;
      game.arena.resolve(enemy, enemy.r);
      // String a 3.0s glowing Star-Silk Tether between (ox, oy) and (enemy.x, enemy.y)
      game.hazard({
        x: (ox + enemy.x) * 0.5,
        y: (oy + enemy.y) * 0.5,
        ax: ox,
        ay: oy,
        bx: enemy.x,
        by: enemy.y,
        r: 0.45,
        delay: 3.0,
        dmg: enemy.dmg * 0.55,
        kind: "tether",
        src: "starSpider",
      });
      game.emit("warp", { x: ox, y: oy, tx: enemy.x, ty: enemy.y, who: "starSpider" });
    }
    enemy.st = 1;
    enemy.t2 = 0.45;
    game.emit("aim", { x: enemy.x, y: enemy.y, type: "starSpider" });
  }
  return true;
}

function updateSkater(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 1) {
    // Crouch on the runners and keep gliding while the heading tracks the Keeper; it locks as the lunge starts.
    dampVelocity(enemy, 0.97, dt);
    enemy.ta = turnToward(enemy.ta, ang, 3 * dt);
    enemy.face = enemy.ta;
    enemy.t -= dt;
    if (enemy.t <= 0) {
      enemy.st = 2;
      enemy.t = 0.55;
      enemy.hitWall = false;
      game.emit("edash", { x: enemy.x, y: enemy.y, a: enemy.ta, type: "frostSkater" });
    }
    return true;
  }
  if (enemy.st === 2) {
    // Icy lunge glide along locked heading
    enemy.vx = Math.cos(enemy.ta) * speed * 1.85;
    enemy.vy = Math.sin(enemy.ta) * speed * 1.85;
    enemy.face = enemy.ta;
    enemy.t -= dt;
    if (enemy.t <= 0 || enemy.hitWall) {
      enemy.st = 0;
      enemy.t = 1.6 - SKATER_WINDUP + game.rng.next() * 0.9;
    }
    return true;
  }
  const carve = Math.sin(enemy.age * 3.2 + enemy.phase) * 0.52;
  const tx = cdx - cdy * carve;
  const ty = cdy + cdx * carve;
  const n = Math.hypot(tx, ty) || 1;
  enemy.vx = (tx / n) * speed;
  enemy.vy = (ty / n) * speed;
  enemy.t -= dt;
  if (alive && dist < 8.5 && dist > 2.2 && enemy.t <= 0 && enemy.los) {
    enemy.st = 1;
    enemy.ta = Math.atan2(dy, dx);
    enemy.t = SKATER_WINDUP;
    game.emit("charge", { x: enemy.x, y: enemy.y, type: "frostSkater" });
  }
  enemy.face = turnToward(enemy.face, ang, 10 * dt);
  return true;
}

function updateCinderSlinger(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 1) {
    dampVelocity(enemy, 0.85, dt);
    enemy.face = turnToward(enemy.face, ang, 10 * dt);
    enemy.t -= dt;
    if (enemy.t <= 0) {
      enemy.st = 0;
      enemy.t = 1.7 + game.rng.next() * 0.7;
      if (alive) {
        const aim = Math.atan2(dy, dx);
        const spread = enemy.elite ? [-0.14, 0, 0.14] : [0];
        for (const off of spread) {
          game.shoot(enemy.x, enemy.y, aim + off, 18.5, enemy.dmg, {
            kind: "cinderBolt",
            r: 0.2,
            life: 2.6,
            burn: true,
          });
        }
        game.emit("eshot", { x: enemy.x, y: enemy.y, type: "cinderSlinger" });
      }
    }
    return true;
  }
  if (dist < 5.5) {
    enemy.vx = (-dx / dist) * speed;
    enemy.vy = (-dy / dist) * speed;
  } else if (dist > 11.5) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else {
    const side = Math.sin(enemy.age * 2.1 + enemy.phase);
    enemy.vx = Math.cos(ang + Math.PI / 2) * side * speed;
    enemy.vy = Math.sin(ang + Math.PI / 2) * side * speed;
  }
  enemy.face = turnToward(enemy.face, ang, 8 * dt);
  enemy.t -= dt;
  if (alive && dist < 13.5 && enemy.t <= 0 && enemy.los) {
    enemy.st = 1;
    enemy.t = GLINT_WINDUP.cinderSlinger;
    game.emit("charge", { x: enemy.x, y: enemy.y, type: "cinderSlinger" });
  }
  return true;
}

function updateScarab(game, enemy, dt, ctx) {
  const { dist, ang, cdx, cdy, speed } = ctx;
  enemy.t -= dt;
  if (enemy.st === 1) {
    // Digs its legs into the sand and rears for a beat, then bursts forward.
    dampVelocity(enemy, 0.85, dt);
    enemy.face = turnToward(enemy.face, ang, 12 * dt);
    if (enemy.t <= 0) {
      enemy.st = 2;
      enemy.t = 0.42;
    }
    return true;
  }
  if (enemy.st === 2) {
    enemy.vx = cdx * speed * 1.65;
    enemy.vy = cdy * speed * 1.65;
    if (enemy.t <= 0) {
      enemy.st = 0;
      enemy.t = 1.1 - SCARAB_WINDUP + game.rng.next() * 0.6;
    }
    return;
  }
  const skitter = Math.sin(enemy.age * 8 + enemy.phase) * 0.38;
  enemy.vx = (cdx - cdy * skitter) * speed * 0.92;
  enemy.vy = (cdy + cdx * skitter) * speed * 0.92;
  if (dist < 8 && enemy.t <= 0) {
    enemy.st = 1;
    enemy.t = SCARAB_WINDUP;
    // A swarm rears together: one voice per short window keeps a pack from drowning out the other warnings.
    const since = game.time - (game.scarabCueAt ?? -9);
    if (since < 0 || since >= 0.35) {
      game.scarabCueAt = game.time;
      game.emit("charge", { x: enemy.x, y: enemy.y, type: "sandScarab" });
    }
  }
}

function updateSunLancer(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 1) {
    dampVelocity(enemy, 0.85, dt);
    enemy.face = turnToward(enemy.face, ang, 10 * dt);
    enemy.t -= dt;
    if (enemy.t <= 0) {
      enemy.st = 0;
      enemy.t = 1.85 + game.rng.next() * 0.7;
      if (alive) {
        const aim = Math.atan2(dy, dx);
        for (const off of [-0.11, 0.11]) {
          game.shoot(enemy.x, enemy.y, aim + off, 20.5, enemy.dmg * 0.85, {
            kind: "sunBolt",
            r: 0.18,
            life: 2.5,
          });
        }
        game.emit("eshot", { x: enemy.x, y: enemy.y, type: "sunLancer" });
      }
    }
    return true;
  }
  if (dist < 6.5) {
    enemy.vx = (-dx / dist) * speed;
    enemy.vy = (-dy / dist) * speed;
  } else if (dist > 12.5) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else {
    const side = Math.cos(enemy.age * 1.9 + enemy.phase);
    enemy.vx = Math.cos(ang + Math.PI / 2) * side * speed;
    enemy.vy = Math.sin(ang + Math.PI / 2) * side * speed;
  }
  enemy.face = turnToward(enemy.face, ang, 8 * dt);
  enemy.t -= dt;
  if (alive && dist < 14.5 && enemy.t <= 0 && enemy.los) {
    enemy.st = 1;
    enemy.t = GLINT_WINDUP.sunLancer;
    game.emit("charge", { x: enemy.x, y: enemy.y, type: "sunLancer" });
  }
  return true;
}

function updateAstralOrb(game, enemy, dt, ctx) {
  const { dx, dy, dist, ang, cdx, cdy, speed, alive } = ctx;
  if (enemy.st === 1) {
    dampVelocity(enemy, 0.875, dt);
    enemy.face += dt * 3.6;
    enemy.t -= dt;
    if (enemy.t <= 0) {
      enemy.st = 0;
      enemy.t = 2.6 + game.rng.next() * 0.9;
      if (alive) {
        const count = enemy.elite ? 10 : 8;
        const base = enemy.phase + enemy.age * 0.7;
        for (let i = 0; i < count; i++) {
          game.shoot(enemy.x, enemy.y, base + (i / count) * TAU, 13.5, enemy.dmg * 0.82, {
            kind: "astralPulse",
            r: 0.22,
            life: 3.1,
          });
        }
        game.emit("eshot", { x: enemy.x, y: enemy.y, type: "astralOrb" });
      }
    }
    return true;
  }
  if (dist < 6) {
    enemy.vx = (-dx / dist) * speed;
    enemy.vy = (-dy / dist) * speed;
  } else if (dist > 12) {
    enemy.vx = cdx * speed;
    enemy.vy = cdy * speed;
  } else {
    const side = Math.sin(enemy.age * 1.2 + enemy.phase);
    enemy.vx = Math.cos(ang + Math.PI / 2) * side * speed;
    enemy.vy = Math.sin(ang + Math.PI / 2) * side * speed;
  }
  enemy.face = turnToward(enemy.face, ang, 5 * dt);
  enemy.t -= dt;
  if (alive && dist < 14.5 && enemy.t <= 0) {
    enemy.st = 1;
    enemy.t = GLINT_WINDUP.astralOrb;
    game.emit("aim", { x: enemy.x, y: enemy.y, type: "astralOrb" });
  }
  return true;
}

const ENEMY_HANDLERS = {
  bumbleBee: updateSwarmer,
  smallBug: updateSwarmer,
  littlePod: updateSwarmer,
  hedgehog: updateWalker,
  sporePod: updateWalker,
  snapdragon: updateGunner,
  firePot: updateBomber,
  ironGolem: updateBrute,
  longshot: updateSniper,
  mushroomNest: updateHive,
  shieldGuard: updateBulwark,
  blinkBlade: updateStriker,
  bogHopper: updateLeaper,
  watchTower: updateTurret,
  mossHealer: updateMender,
  acornLobber: updateMortar,
  wildBoar: updateCharger,
  mineCart: updateMinebot,
  bombMaker: updateSapper,
  starGhost: updatePhantom,
  crystalTower: updateSentinel,
  hiveBalloon: updateCarrier,
  dartSprite: updateDrone,
  burrowMole: updateDriller,
  healingStone: updateBeacon,
  starSpider: updateWeaver,
  frostSkater: updateSkater,
  cinderSlinger: updateCinderSlinger,
  sandScarab: updateScarab,
  sunLancer: updateSunLancer,
  astralOrb: updateAstralOrb,
};

function updateEnemy(game, enemy, dt) {
  const baseSpeed = enemy.speed;
  if (enemy.sunT > 0) {
    enemy.sunT = Math.max(0, enemy.sunT - dt);
    enemy.speed *= 2.1;
  }
  if (enemy.recoilT > 0) {
    enemy.recoilT = Math.max(0, enemy.recoilT - dt);
  }
  try {
    if (enemy.spawnT > 0) {
      enemy.vx = 0;
      enemy.vy = 0;
      return;
    }
    const player = game.player,
      dx = player.x - enemy.x,
      dy = player.y - enemy.y,
      dist = Math.hypot(dx, dy) || 0.001,
      ang = Math.atan2(dy, dx);
    game.chaseDir(enemy);
    const cdx = game.cdx,
      cdy = game.cdy,
      speed = enemy.speed,
      alive = player.alive;
    if (enemy.hunt && RL_KITERS.has(enemy.type)) {
      enemy.st = 0;
      enemy.tethers = enemy.tetherIds = null;
      enemy.anchored = false;
      const huntSpd = Math.max(speed, 2.6) * 1.3;
      enemy.vx = cdx * huntSpd;
      enemy.vy = cdy * huntSpd;
      enemy.face = turnToward(enemy.face, Math.atan2(enemy.vy, enemy.vx), 8 * dt);
      return;
    }
    const handler = ENEMY_HANDLERS[enemy.type] || updateWalker;
    _aiCtx.player = player;
    _aiCtx.dx = dx;
    _aiCtx.dy = dy;
    _aiCtx.dist = dist;
    _aiCtx.ang = ang;
    _aiCtx.cdx = cdx;
    _aiCtx.cdy = cdy;
    _aiCtx.speed = speed;
    _aiCtx.alive = alive;
    const handledFace = handler(game, enemy, dt, _aiCtx);
    if (!handledFace && Math.hypot(enemy.vx, enemy.vy) > 0.2) {
      enemy.face = turnToward(enemy.face, Math.atan2(enemy.vy, enemy.vx), 8 * dt);
    }
  } finally {
    enemy.speed = baseSpeed;
  }
}

const _aiCtx = { player: null, dx: 0, dy: 0, dist: 0, ang: 0, cdx: 0, cdy: 0, speed: 0, alive: false };

export {
  updateEnemy,
  ENEMY_HANDLERS,
  CARRIER_WINDUP,
  DART_WINDUP,
  SKATER_WINDUP,
  SCARAB_WINDUP,
  GHOST_WINDUP,
  GLINT_WINDUP,
  HOPPER_WINDUP,
  MOLE_TUNNEL,
};
