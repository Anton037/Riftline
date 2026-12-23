import { CAMP } from "./camp-view.js";
import { particleCount } from "./particle-count.js";
import { hexColor } from "./materials.js";
import { biomeVariants, enemyDefs, eliteAffixes } from "../data/enemies.js";
import { FINISH } from "./palette.js";
import { weaponDefs } from "../data/weapons.js";
import { TAU, clamp, angleDiff, dampFactor, easeOutBack } from "../core/util.js";
import { DASH_TIME, STEP_LEN } from "../core/walk.js";
import { whiteColor, BIOME_WAKE_VFX, goldColor, warnColor, healColor, BIOME_PORTAL_ACCENT } from "./scene-colors.js";
import { Vec3 } from "../engine/math.js";
import { RL_BIOME_TINT } from "./arena-view.js";
import { enemyMuzzlePoint } from "../data/combat-effects.js";
import { logError } from "../core/error-log.js";
import {
  CARRIER_WINDUP,
  DART_WINDUP,
  SKATER_WINDUP,
  GHOST_WINDUP,
  GLINT_WINDUP,
  HOPPER_WINDUP,
  MOLE_TUNNEL,
} from "../core/enemy-ai.js";

// How enemies enter each biome (cosmetic; the simulation spawn is unchanged).
const SPAWN_ENTRY = {
  blossomMeadow: "bloom",
  snowRidge: "freeze",
  mossBog: "rise",
  starHall: "warp",
  emberHill: "rise",
  sunDunes: "rise",
};

const beamColor = hexColor(0xff5268);

const shardColors = { 1: hexColor(0x62f2d8), 5: hexColor(0xf6c25e), 25: hexColor(0xc884ff) };

const variantColors = Object.fromEntries(Object.values(biomeVariants).map((v) => [v.id, hexColor(v.color)]));

const RECOIL_BARREL_TYPES = new Set(["snapdragon", "longshot", "acornLobber", "watchTower"]);

const WINDUP_GLOW_TYPES = new Set([
  "snapdragon",
  "longshot",
  "wildBoar",
  "burrowMole",
  "starSpider",
  "crystalTower",
  "cinderSlinger",
  "sunLancer",
  "astralOrb",
  "hiveBalloon",
  "dartSprite",
  "frostSkater",
  "sandScarab",
]);
const SAND_KICK = hexColor(0xffe2a8);
const FROST_KICK = hexColor(0xdff6ff);
const HONEY_GLOW = hexColor(0xffc23a);

const CHIME_VULN_COLOR = hexColor(0x88f4d4);

const GLAZE_COLOR = hexColor(0xff9a38);

const BOSS_PORTAL = {
  blossomStag: [hexColor(0xffa8cc), hexColor(0xfff2d0)],
  iceCrystal: [hexColor(FINISH.glacier), hexColor(FINISH.ivory)],
  mossQueen: [hexColor(FINISH.jade), hexColor(0xd6ffe8)],
  starHeart: [hexColor(FINISH.lavender), hexColor(0xff84cc)],
  emberKing: [hexColor(0xff8c36), hexColor(0xffe094)],
  sandDragon: [hexColor(0xffd27a), hexColor(0x76e8d4)],
};

const BIOME_ENEMY_DRESS = {
  blossomMeadow: [0.99, 0.99, 1.02],
  snowRidge: [0.97, 1.0, 1.04],
  mossBog: [0.97, 1.02, 0.99],
  starHall: [1.02, 0.98, 1.04],
  emberHill: [1.04, 0.99, 0.96],
  sunDunes: [1.03, 1.01, 0.97],
};

const RL_MOTION = {
  bumbleBee: { ref: 7, f: 2.0, roll: 0.16, lean: 0.14, bounce: 0, hover: 0.14, hf: 7.4, breath: 0.03, bf: 6 },
  smallBug: { ref: 7, f: 2.2, roll: 0.18, lean: 0.14, bounce: 0.12, hover: 0.08, hf: 7, breath: 0.03, bf: 6 },
  littlePod: { ref: 7, f: 2.8, roll: 0.22, lean: 0.12, bounce: 0.14, hover: 0, hf: 0, breath: 0.04, bf: 8 },
  hedgehog: { ref: 5, f: 1.6, roll: 0.1, lean: 0.12, bounce: 0.1, hover: 0, hf: 0, breath: 0.025, bf: 3 },
  snapdragon: { ref: 4, f: 1.3, roll: 0.08, lean: 0.08, bounce: 0.07, hover: 0, hf: 0, breath: 0.02, bf: 2.6 },
  firePot: { ref: 5, f: 1.8, roll: 0.14, lean: 0.14, bounce: 0.12, hover: 0, hf: 0, breath: 0.05, bf: 6 },
  sporePod: { ref: 4, f: 1.4, roll: 0.1, lean: 0.08, bounce: 0.08, hover: 0.05, hf: 4, breath: 0.04, bf: 4 },
  ironGolem: { ref: 4, f: 1.1, roll: 0.09, lean: 0.14, bounce: 0.09, hover: 0, hf: 0, breath: 0.02, bf: 2 },
  longshot: { ref: 4, f: 1.2, roll: 0.06, lean: 0.06, bounce: 0.05, hover: 0, hf: 0, breath: 0.02, bf: 2.2 },
  mushroomNest: { ref: 3, f: 0.8, roll: 0.04, lean: 0.04, bounce: 0.02, hover: 0, hf: 0, breath: 0.05, bf: 2.4 },
  shieldGuard: { ref: 3, f: 1.0, roll: 0.07, lean: 0.06, bounce: 0.06, hover: 0, hf: 0, breath: 0.02, bf: 1.8 },
  blinkBlade: { ref: 7, f: 1.5, roll: 0.16, lean: 0.18, bounce: 0.04, hover: 0.12, hf: 5.5, breath: 0.03, bf: 4 },
  acornLobber: { ref: 3, f: 1.1, roll: 0.06, lean: 0.06, bounce: 0.05, hover: 0, hf: 0, breath: 0.025, bf: 2 },
  mossHealer: { ref: 4, f: 1.0, roll: 0.08, lean: 0.08, bounce: 0, hover: 0.16, hf: 3.4, breath: 0.03, bf: 3.2 },
  bogHopper: { ref: 6, f: 2.0, roll: 0.12, lean: 0.16, bounce: 0.16, hover: 0, hf: 0, breath: 0.03, bf: 4 },
  watchTower: { ref: 4, f: 0, roll: 0, lean: 0, bounce: 0, hover: 0, hf: 0, breath: 0.015, bf: 2 },
  wildBoar: { ref: 6, f: 1.4, roll: 0.08, lean: 0.18, bounce: 0.06, hover: 0, hf: 0, breath: 0.02, bf: 3 },
  mineCart: { ref: 5, f: 1.6, roll: 0.1, lean: 0.08, bounce: 0.06, hover: 0, hf: 0, breath: 0.03, bf: 4 },
  bombMaker: { ref: 5, f: 1.7, roll: 0.12, lean: 0.12, bounce: 0.1, hover: 0, hf: 0, breath: 0.03, bf: 3.5 },
  starGhost: { ref: 6, f: 1.2, roll: 0.1, lean: 0.12, bounce: 0, hover: 0.18, hf: 3.6, breath: 0.035, bf: 3 },
  crystalTower: { ref: 4, f: 1.0, roll: 0.05, lean: 0.06, bounce: 0, hover: 0.16, hf: 2.8, breath: 0.025, bf: 2.6 },
  hiveBalloon: { ref: 3.5, f: 0.9, roll: 0.06, lean: 0.08, bounce: 0, hover: 0.14, hf: 2.2, breath: 0.025, bf: 2.2 },
  dartSprite: { ref: 7, f: 1.6, roll: 0.16, lean: 0.14, bounce: 0, hover: 0.14, hf: 6.2, breath: 0.02, bf: 5 },
  burrowMole: { ref: 5, f: 1.5, roll: 0.1, lean: 0.14, bounce: 0.08, hover: 0, hf: 0, breath: 0.02, bf: 3 },
  healingStone: { ref: 3, f: 0.8, roll: 0.04, lean: 0.04, bounce: 0, hover: 0.12, hf: 2.6, breath: 0.03, bf: 2.8 },
  starSpider: { ref: 4.5, f: 1.1, roll: 0.08, lean: 0.1, bounce: 0, hover: 0.16, hf: 3.8, breath: 0.03, bf: 3.4 },
  frostSkater: { ref: 6, f: 1.4, roll: 0.18, lean: 0.16, bounce: 0.02, hover: 0, hf: 0, breath: 0.02, bf: 3.4 },
  cinderSlinger: { ref: 4.5, f: 1.3, roll: 0.08, lean: 0.1, bounce: 0.06, hover: 0, hf: 0, breath: 0.025, bf: 3 },
  sandScarab: { ref: 6.5, f: 2.4, roll: 0.15, lean: 0.14, bounce: 0.1, hover: 0, hf: 0, breath: 0.03, bf: 5 },
  sunLancer: { ref: 4.5, f: 1.2, roll: 0.1, lean: 0.1, bounce: 0, hover: 0.15, hf: 3.6, breath: 0.025, bf: 3.2 },
  astralOrb: { ref: 3.5, f: 0.9, roll: 0.06, lean: 0.06, bounce: 0, hover: 0.18, hf: 2.6, breath: 0.035, bf: 2.8 },
};

const RL_MOTION_NONE = { ref: 5, f: 1, roll: 0.06, lean: 0.06, bounce: 0.06, hover: 0, hf: 0, breath: 0.02, bf: 2 };

export function drawMenuPlayer(renderer, dt) {
  renderer._poseWorld = null;
  const hero = renderer.player;
  hero.group.visible = true;
  const inspect = hero.inspectT;
  hero.resetPose?.();
  hero.inspectT = inspect;
  hero.group.position.set(0, 0.085 + hero.setWalk(0, 0, 0, renderer.time), 0);
  hero.shield.visible = false;
  // the Keeper looks towards the camera, or over at whatever is being pointed at
  const hot = CAMP[renderer.campView?.state.hot?.split(":")[0]],
    look = hot ? Math.atan2(hot.z, hot.x) : Math.PI / 2 + 0.5 * Math.sin(renderer.time * 0.35);
  const from = renderer._menuAim ?? look;
  const menuWorldAngle = (renderer._menuAim = from + angleDiff(from, look) * dampFactor(6, dt));
  hero.base.rotation.set(0, -menuWorldAngle, 0);
  hero.aimAt(menuWorldAngle, dt, true);
  hero.updateDetails(renderer.time, dt, false, false, 0, false);
  renderer.corpses.length = 0;
  for (const mat of hero.mats) mat.emissive.setScalar(0);
  renderer.ringPool.colC(
    renderer.ringPool.y(0, 0.04, 0, renderer.time * 0.5, 1.45),
    hexColor(weaponDefs[renderer.playerWeapon].color),
    0.55,
  );
  renderer.sprites.colC(
    renderer.sprites.yr(0, 0.1, 0, 0, 3.1, 3.1, 1, 0, -Math.PI / 2),
    hexColor(weaponDefs[renderer.playerWeapon].color),
    0.35,
  );
  if (Math.random() < dt * 26) {
    const angle = Math.random() * TAU,
      dist = 3 + Math.random() * 14;
    renderer.emit(
      Math.cos(angle) * dist,
      0.1,
      Math.sin(angle) * dist,
      0,
      0.6 + Math.random(),
      0,
      2.5,
      0.25,
      hexColor(renderer.biome.grid),
      { drag: 0 },
    );
  }
  if (renderer.heroLocator) renderer.heroLocator.root.visible = false;
  if (renderer.bossView) renderer.bossView.group.visible = false;
}

export function drawWorld(renderer, dt, world) {
  const basis = renderer.B;
  const time = renderer.time;
  const player = world.player;
  const hero = renderer.player;
  const dying = !player.alive && world.state === "dead";
  renderer._poseWorld = player.alive ? world : null;
  hero.group.visible = player.alive || dying;
  if (renderer.heroLocator) {
    renderer.heroLocator.root.visible = player.alive;
    if (player.alive) {
      renderer.heroLocator.root.position.set(player.x, 0.044, player.y);
      renderer.heroLocator.accentMat.color.setHex(weaponDefs[world.weapon].color);
    }
  }
  if (player.alive) {
    if (renderer._heroWasDead) {
      hero.resetPose?.();
      renderer._heroWasDead = false;
    }
    // Smoothly update weapon/aim yaw FIRST, then orient the character's entire body to face the exact aim direction
    // so the head, torso, right arm and weapon ALWAYS align cleanly (zero gun-inside-back clipping!)
    hero.aimAt(player.aim, dt, player.firing || player.manual);
    const faceYaw = hero.aimYaw;
    const aimWorld = -faceYaw;
    const ca = Math.cos(aimWorld),
      sa = Math.sin(aimWorld);
    const speed = Math.hypot(player.vx, player.vy);
    const moving = world.state === "fight" || world.state === "cleared";
    const amount = moving ? clamp(speed / Math.max(2, world.stats.speed * 0.55), 0, 1) : 0;
    const maxSpd = Math.max(2, world.stats.speed);
    const localFwd = moving ? clamp((player.vx * ca + player.vy * sa) / maxSpd, -1, 1) : 0;
    const localSide = moving ? clamp((-player.vx * sa + player.vy * ca) / maxSpd, -1, 1) : 0;
    const jump = player.dashT > 0 ? Math.sin(Math.PI * clamp(1 - player.dashT / DASH_TIME, 0, 1)) : 0;
    const turn = angleDiff(hero.faceLast === undefined ? aimWorld : hero.faceLast, aimWorld);
    const k = dampFactor(11, dt);
    hero.faceLast = aimWorld;
    const targetLean = player.dashT > 0 ? 0.2 * (localFwd < -0.2 ? -1 : 1) : localFwd * 0.12;
    const targetBank = clamp(localSide * 0.16 + (turn * 0.04) / Math.max(dt, 0.008), -0.34, 0.34);
    hero.lean += (targetLean - hero.lean) * k;
    hero.bank += (targetBank - hero.bank) * k;
    hero.base.rotation.y = faceYaw;
    hero.base.rotation.z = -hero.lean;
    hero.base.rotation.x = hero.bank;
    if (renderer.heroLocator) renderer.heroLocator.compass.rotation.y = faceYaw;
    if (renderer._backpedal == null) renderer._backpedal = false;
    if (localFwd < -0.35) renderer._backpedal = true;
    else if (localFwd > -0.15) renderer._backpedal = false;
    const strideDir = renderer._backpedal ? -1 : 1;
    if (moving && speed > 0.6) {
      let moveAng = Math.atan2(player.vy, player.vx);
      if (strideDir < 0) moveAng += Math.PI;
      hero.setStrafeYaw?.(-angleDiff(aimWorld, moveAng), dt);
    } else {
      hero.setStrafeYaw?.(0, dt);
    }
    const dStride = renderer._prevStride == null ? 0 : player.stride - renderer._prevStride;
    renderer._prevStride = player.stride;
    if (Math.abs(dStride) < STEP_LEN * 4) {
      renderer._walkPhase = (renderer._walkPhase || 0) + (dStride / STEP_LEN) * Math.PI * strideDir;
    } else {
      renderer._walkPhase = (player.stride / STEP_LEN) * Math.PI * strideDir;
    }
    const body = hero.setWalk(renderer._walkPhase, amount, jump, time);
    hero.group.position.set(player.x, body + jump * 0.6, player.y);
    if (player.dashT > 0) {
      if (renderer._dashPrevX != null) {
        const ddx = player.x - renderer._dashPrevX,
          ddz = player.y - renderer._dashPrevZ;
        if (ddx * ddx + ddz * ddz > 0.04 && ddx * ddx + ddz * ddz < 16) {
          const wCol = hexColor(weaponDefs[world.weapon].color);
          renderer.line(
            renderer._dashPrevX,
            renderer._dashPrevZ,
            player.x,
            player.y,
            wCol,
            0.22,
            0.22,
            0.72 + jump * 0.4,
          );
          renderer.line(
            renderer._dashPrevX,
            renderer._dashPrevZ,
            player.x,
            player.y,
            whiteColor,
            0.16,
            0.08,
            0.76 + jump * 0.4,
          ); // Biome ground spray kicked up along the dash path (snow, sand, mud, embers, sparks, stardust).
          const wake = BIOME_WAKE_VFX[world.arena?.biome?.id];
          if (wake && renderer.motion) {
            const len = Math.sqrt(ddx * ddx + ddz * ddz);
            const bx = -ddx / len,
              bz = -ddz / len;
            for (let i = 0; i < 2; i++) {
              const side = (Math.random() - 0.5) * 0.5;
              renderer.emit(
                player.x - bz * side,
                0.08,
                player.y + bx * side,
                bx * (1.2 + Math.random()) - bz * side * 2,
                wake.up * (0.6 + Math.random() * 0.6),
                bz * (1.2 + Math.random()) + bx * side * 2,
                wake.life * 1.1,
                wake.size * (0.8 + Math.random() * 0.4),
                wake.color,
                { spark: wake.spark, drag: 3, grav: Math.max(wake.grav, 1.5) },
              );
            }
          }
        }
      }
      renderer._dashPrevX = player.x;
      renderer._dashPrevZ = player.y;
    } else {
      renderer._dashPrevX = null;
      renderer._dashPrevZ = null;
    }
    // Re-sync turret attachment point after lean/bank update (preserving smooth aimYaw damping)
    hero.aimAt(aimWorld, 0);
    hero.updateDetails(
      time,
      dt,
      !!player.firing,
      player.dashT > 0,
      clamp(player.hurtT / 0.3, 0, 1),
      player.fireBurst >= 100,
    );

    const shieldHit = Math.max(0, 1 - (time - renderer.abilityView.shieldHitAt) / 0.28);
    const barrierUp = world.barrierT > 0;
    hero.shield.visible = player.shield || barrierUp || shieldHit > 0;
    const su = hero.shield.material.uniforms;
    su.uHit.value = shieldHit;
    su.uFade.value = player.shield || barrierUp ? 1 : shieldHit;
    su.uColor.value.setHex(barrierUp ? 0xffc84a : weaponDefs[world.weapon].color);

    const protectedHull =
      player.iT > 0 && player.hurtT <= 0 && player.dashT <= 0 && world.waveT > 1.05 && world.state === "fight";
    const hurt = clamp(player.hurtT / 0.3, 0, 1);
    for (const mat of hero.mats) {
      mat.emissive.setRGB(
        hurt * 0.55 + (protectedHull ? 0.1 : 0),
        hurt * 0.12 + (protectedHull ? 0.08 : 0),
        hurt * 0.05,
      );
    }
    if (protectedHull) {
      renderer.ringPool.colC(
        renderer.ringPool.y(player.x, 0.052, player.y, aimWorld, 1.04),
        hexColor(FINISH.brass),
        0.55,
      );
    }
    if (player.manual) {
      const mouth = world.shotOrigin(player.aim);
      const barrel = hero.muzzle.getWorldPosition(renderer._aimMuzzle || (renderer._aimMuzzle = new Vec3()));
      const range = Math.min(world.stats.range, 16);
      const reach = mouth.blocked
        ? 0
        : world.arena.rayLen(mouth.x, mouth.y, player.aim, range, world.shotsCrossWalls());
      const dx = Math.cos(player.aim),
        dz = Math.sin(player.aim);
      const offsetX = barrel.x - mouth.x,
        offsetY = barrel.y - mouth.height,
        offsetZ = barrel.z - mouth.y;
      for (let along = 0.25; along < reach; along += 1.2) {
        const end = Math.min(reach, along + 0.48);
        const blend = Math.max(0, 1 - along / 2.5);
        renderer.beams.colC(
          renderer.beams.seg(
            mouth.x + offsetX * blend + dx * along,
            mouth.y + offsetZ * blend + dz * along,
            mouth.x + offsetX * blend + dx * end,
            mouth.y + offsetZ * blend + dz * end,
            mouth.height + offsetY * blend,
            0.055,
            0.022,
          ),
          hexColor(FINISH.ivory),
          0.4,
        );
      }
    }
    renderer.sprites.colC(
      renderer.sprites.yr(player.x, 0.032, player.y, 0, 1.9, 1.9, 1, 0, -Math.PI / 2),
      hexColor(weaponDefs[world.weapon].color),
      0.2,
    );
    const biomeId = world.arena?.biome?.id || "blossomMeadow";
    const onIce = !!player.onIce;
    const inAcid = !!world.arena?.inAcid?.(player.x, player.y);
    if (player.dashT > 0 && dt > 0) {
      const wake = BIOME_WAKE_VFX[biomeId] || BIOME_WAKE_VFX.blossomMeadow;
      const soft = !onIce && !inAcid && (biomeId === "sunDunes" || biomeId === "snowRidge" || biomeId === "mossBog");
      renderer.engine.stampWake(
        player.x,
        player.y,
        1.05,
        Math.min(1, dt * 18),
        onIce ? 0.0 : inAcid ? 0.06 : soft ? 0.8 : 0.25,
        inAcid ? 0.92 : 0.65,
        0.95,
        0.42,
      );
      const dashCol = inAcid
        ? hexColor(0x6cf6ae)
        : onIce
          ? hexColor(0xe6f8ff)
          : biomeId === "emberHill"
            ? hexColor(0xffb44c)
            : wake.color;
      const count = particleCount(68, dt);
      for (let i = 0; i < count; i++) {
        renderer.emit(
          player.x + (Math.random() - 0.5) * 0.28,
          0.22,
          player.y + (Math.random() - 0.5) * 0.28,
          -player.vx * 0.18 + (Math.random() - 0.5) * 1.1,
          wake.up * (biomeId === "snowRidge" && !onIce ? 0.72 : 0.48),
          -player.vy * 0.18 + (Math.random() - 0.5) * 1.1,
          wake.life,
          wake.size * (biomeId === "snowRidge" && !onIce ? 1.25 : 1),
          dashCol,
          { spark: onIce || biomeId === "emberHill" || wake.spark, drag: 2.8, grav: wake.grav },
        );
      }
      // Playful Moss Bog firefly scatter when dashing through the forest air
      if (biomeId === "mossBog" && Math.random() < dt * 28) {
        const fa = Math.random() * TAU;
        renderer.emit(
          player.x + Math.cos(fa) * 0.65,
          0.7 + Math.random() * 0.8,
          player.y + Math.sin(fa) * 0.65,
          Math.cos(fa) * 2.8,
          0.9 + Math.random() * 0.8,
          Math.sin(fa) * 2.8,
          0.95,
          0.14,
          hexColor(0xffe686),
          { spark: true, drag: 1.8 },
        );
      }
      // Dashing past meadow cover shakes loose a few blossom petals from the trees, hedges and hay
      if (biomeId === "blossomMeadow" && Math.random() < dt * 26) {
        for (const ob of world.arena.obs) {
          const d = Math.hypot(ob.x - player.x, ob.y - player.y);
          if (d < (ob.r || ob.w || 1.2) + 2.8) {
            renderer.emit(
              (ob.x + player.x) * 0.5 + (Math.random() - 0.5) * 0.5,
              0.9 + Math.random() * 0.6,
              (ob.y + player.y) * 0.5 + (Math.random() - 0.5) * 0.5,
              (player.x - ob.x) * 1.1,
              0.7,
              (player.y - ob.y) * 1.1,
              0.7,
              0.12,
              hexColor(Math.random() < 0.6 ? 0xffb8d2 : 0xfff2f6),
              { drag: 2.6, grav: 1.1 },
            );
            break;
          }
        }
      }
    }
    // Playful continuous biome-reactive details around the Keeper (0 extra draw calls — pure GPU particles)
    if (dt > 0 && renderer.maxParticles >= 400) {
      if (biomeId === "snowRidge" && onIce && speed > 4.2 && Math.random() < dt * 24) {
        // Sparkling ice-shaving spray kicking off boots while carving across solid glacier ice
        const a = Math.atan2(player.vy, player.vx);
        const side = Math.random() < 0.5 ? -1 : 1;
        renderer.emit(
          player.x - Math.sin(a) * side * 0.28,
          0.12,
          player.y + Math.cos(a) * side * 0.28,
          -Math.cos(a) * 1.8 - Math.sin(a) * side * 2.2,
          1.1 + Math.random() * 0.7,
          -Math.sin(a) * 1.8 + Math.cos(a) * side * 2.2,
          0.34,
          0.11,
          hexColor(0xeafaff),
          { spark: true, grav: 5.5, drag: 2.2 },
        );
      } else if (biomeId === "blossomMeadow" && speed > 3.8) {
        // Running through the meadow grass flicks up clover bits and the odd dandelion seed
        if (Math.random() < dt * 12) {
          const seed = Math.random() < 0.3;
          renderer.emit(
            player.x + (Math.random() - 0.5) * 0.4,
            0.14,
            player.y + (Math.random() - 0.5) * 0.4,
            (Math.random() - 0.5) * 1.6,
            seed ? 1.1 + Math.random() * 0.6 : 0.8 + Math.random() * 0.5,
            (Math.random() - 0.5) * 1.6,
            seed ? 1.2 : 0.4,
            seed ? 0.08 : 0.1,
            hexColor(seed ? 0xfffbea : 0x7cc04e),
            seed ? { drag: 3, grav: -0.15 } : { drag: 2.4, grav: 4 },
          );
        }
      } else if (biomeId === "mossBog" && player.dashT <= 0 && Math.random() < dt * 4.5) {
        // Curious golden fireflies gently drifting near the Keeper's warm guiding lantern
        const fa = Math.random() * TAU;
        const fr = 1.1 + Math.random() * 1.6;
        renderer.emit(
          player.x + Math.cos(fa) * fr,
          0.65 + Math.random() * 0.9,
          player.y + Math.sin(fa) * fr,
          -Math.sin(fa) * 0.65,
          0.25 + (Math.random() - 0.5) * 0.3,
          Math.cos(fa) * 0.65,
          1.45,
          0.13,
          hexColor(0xffe684),
          { spark: true, drag: 0.7 },
        );
      } else if (biomeId === "sunDunes" && world.arena.devils?.length && Math.random() < dt * 14) {
        // Swirling golden sand & quartz grains pulled from the ground around the Keeper toward nearby Dust Devils
        for (const devil of world.arena.devils) {
          const dx = devil.x - player.x,
            dz = devil.y - player.y,
            d = Math.hypot(dx, dz);
          if (d > 0.4 && d < (devil.r || 2.2) + 4.4) {
            renderer.emit(
              player.x + (Math.random() - 0.5) * 1.4,
              0.16,
              player.y + (Math.random() - 0.5) * 1.4,
              (dx / d) * 3.2 - (dz / d) * 1.4,
              0.9 + Math.random() * 0.7,
              (dz / d) * 3.2 + (dx / d) * 1.4,
              0.48,
              0.14,
              hexColor(0xffe096),
              { spark: Math.random() < 0.4, drag: 1.4 },
            );
            break;
          }
        }
      } else if (biomeId === "starHall" && world.arena.portals?.length && Math.random() < dt * 12) {
        // Sparkling violet & jade starlight motes streaming off the floor into nearby warp portals
        for (const portal of world.arena.portals) {
          for (const [px, pz, col] of [
            [portal.ax, portal.ay, 0xc89cff],
            [portal.bx, portal.by, 0x70f8d2],
          ]) {
            const dx = px - player.x,
              dz = pz - player.y,
              d = Math.hypot(dx, dz);
            if (d > 0.4 && d < 5.2) {
              renderer.emit(
                player.x + (Math.random() - 0.5) * 1.2,
                0.24 + Math.random() * 0.4,
                player.y + (Math.random() - 0.5) * 1.2,
                (dx / d) * 2.8,
                0.55,
                (dz / d) * 2.8,
                0.52,
                0.13,
                hexColor(col),
                { spark: true, drag: 1.2 },
              );
              break;
            }
          }
        }
      } else if (biomeId === "emberHill" && Math.random() < dt * 10) {
        // Warm rising ember wisps curling inward when walking close to the outer glowing lava moat
        const edgeX = world.arena.W - Math.abs(player.x);
        const edgeZ = world.arena.H - Math.abs(player.y);
        if (Math.min(edgeX, edgeZ) < 4.2) {
          renderer.emit(
            player.x + (Math.random() - 0.5) * 1.8,
            0.2 + Math.random() * 0.4,
            player.y + (Math.random() - 0.5) * 1.8,
            (Math.random() - 0.5) * 0.8,
            1.6 + Math.random() * 1.1,
            (Math.random() - 0.5) * 0.8,
            0.75,
            0.13,
            hexColor(Math.random() < 0.5 ? 0xff9a36 : 0xffe27a),
            { spark: true, drag: 1.1 },
          );
        }
      }
    }
    const count = world.stats.orbit;
    for (let i = 0; i < count; i++) {
      const angle = world.time * 3.3 + (i * TAU) / count;
      const bx = player.x + Math.cos(angle) * world.stats.orbitR;
      const bz = player.y + Math.sin(angle) * world.stats.orbitR;
      renderer.blades.colHex(
        renderer.blades.y(bx, 0, bz, angle + Math.PI / 2, 1.2 * world.stats.bladeScale),
        FINISH.brass,
      );
      renderer.sprites.colHex(renderer.sprites.bb(bx, 0.62, bz, 0.78, basis), FINISH.copper, 0.28);
    }
    for (const wing of player.wings) {
      const wingLift = 0.85 + Math.sin(time * 4 + wing.x) * 0.1;
      renderer.wing.y(wing.x, wingLift - 0.85, wing.y, wing.a ?? player.aim, 1.3);
      renderer.sprites.colHex(
        renderer.sprites.bb(wing.x, wingLift + 0.05, wing.y, 1.05, basis),
        weaponDefs[world.weapon].color,
        0.55,
      );
    }
  } else if (dying) {
    // Handcrafted player death fall sequence (stays visible instead of vanishing!)
    renderer._heroWasDead = true;
    const deathT = Math.max(0, world.stateT || 0);
    hero.shield.visible = false;
    hero.group.position.set(player.x, 0, player.y);
    hero.base.rotation.y = hero.aimYaw;
    hero.setDeath?.(deathT, time);
    const hurtGlow = Math.max(0, 1 - deathT / 0.55);
    for (const mat of hero.mats) {
      mat.emissive.setRGB(hurtGlow * 0.55, hurtGlow * 0.18, hurtGlow * 0.06);
    }
    if (deathT < 1.35 && dt > 0 && Math.random() < dt * 22 * (1 - deathT / 1.5)) {
      renderer.emit(
        player.x + (Math.random() - 0.5) * 0.7,
        0.35,
        player.y + (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 0.8,
        1.4 + Math.random() * 1.2,
        (Math.random() - 0.5) * 0.8,
        0.65,
        0.16,
        goldColor,
        { spark: true, drag: 1.5 },
      );
    }
  }

  if (world.arena?.devils && dt > 0) {
    for (const dv of world.arena.devils) {
      renderer.engine.stampWake(dv.x, dv.y, (dv.r || 1.8) * 0.85, Math.min(1, dt * 10), 0.55, 0.45, 0.85, 0.18);
    }
  }

  // Render temporary brittle sunglass spires spawned by Sand Dragon's `rise`
  if (world.arena?.obs) {
    const spireGlow = hexColor(0x68f0de);
    const spireSpark = hexColor(0xffe092);
    for (let oi = 0; oi < world.arena.obs.length; oi++) {
      const ob = world.arena.obs[oi];
      if (!ob.glassSpire) continue;
      const lifeK = ob.life != null ? clamp(Math.min((6.0 - ob.life) / 0.25, ob.life / 0.35), 0.1, 1) : 1;
      const sc = (ob.r || 0.72) * 1.12 * lifeK;
      renderer.glassSpirePool.y(ob.x, 0, ob.y, ob.x * 1.7 + ob.y, sc, sc * 1.15, sc);
      renderer.ringPool.colC(
        renderer.ringPool.y(ob.x, 0.05, ob.y, time * 1.2 + oi, (ob.r || 0.72) * 1.25),
        spireGlow,
        0.42 * lifeK,
      );
      renderer.sprites.colC(
        renderer.sprites.bb(ob.x, 1.35 * lifeK, ob.y, 1.45 * lifeK, basis),
        spireSpark,
        0.28 * lifeK,
      );
    }
  }

  let boss = null;
  const entry = SPAWN_ENTRY[world.arena?.biome?.id] || "warp";
  for (const enemy of world.enemies) {
    if (enemy.boss) {
      boss = enemy;
      continue;
    }
    const pools = renderer.enemyPools[enemy.type];
    if (!pools) continue;
    const grow = enemy.spawnT > 0 ? 1 - enemy.spawnT / (enemy.spawnDur || 0.35) : 1;
    // Rising and dropping entrances keep the body at near full size; the warp entrance pops it in.
    const entryScale = grow >= 1 || entry === "warp" ? easeOutBack(clamp(grow, 0, 1)) : 0.82 + 0.18 * clamp(grow, 0, 1);
    let scale = (enemy.r / enemyDefs[enemy.type].r) * entryScale;
    let scaleY = scale;
    let lift = 0;
    let angle = enemy.face;
    let pitch = 0;
    let roll = 0;
    if (enemy.type === "firePot" && enemy.st === 1) {
      const pulse = 1.05 + Math.sin(time * 7) * 0.04;
      scale *= pulse;
      scaleY *= pulse;
    }
    if (enemy.type === "ironGolem" && enemy.st === 1) scaleY *= 0.9;
    if (enemy.type === "acornLobber" && enemy.st === 1) scaleY *= 0.88;
    // a skater crouches on its runners and a scarab digs in low before they lunge
    if (enemy.type === "frostSkater" && enemy.st === 1) scaleY *= 1 - 0.14 * clamp(1 - enemy.t / SKATER_WINDUP, 0, 1);
    if (enemy.type === "blinkBlade" && enemy.st === 1) {
      scale *= 0.96;
      scaleY *= 0.89;
    }
    const motion = RL_MOTION[enemy.type] || RL_MOTION_NONE;
    const speed = Math.hypot(enemy.vx || 0, enemy.vy || 0);
    const move = speed > 0.4 ? Math.min(1, speed / motion.ref) : 0;
    const gait = time * (4 + speed * motion.f) + enemy.phase;
    const breath = Math.sin(time * motion.bf + enemy.phase) * motion.breath;
    roll = Math.sin(gait) * motion.roll * move;
    pitch = -motion.lean * move;
    const jumpZ = enemy.jumpZ || 0;
    const burrowY = enemy.burrowY || 0;
    lift =
      Math.abs(Math.sin(gait)) * motion.bounce * move +
      Math.sin(time * motion.hf + enemy.phase) * motion.hover +
      jumpZ +
      burrowY;
    scaleY *= 1 + breath;
    scale *= 1 - breath * 0.5;
    if (grow < 1) {
      const g = clamp(grow, 0, 1);
      if (entry === "rise") {
        // Climbs out of the ground (bog, sand, lava crust): starts below the floor and surfaces with a small hop.
        lift += -(1 - g) * (1 - g) * 1.6 * scale + Math.sin(g * Math.PI) * 0.12 * scale;
      } else if (entry === "bloom") {
        // Pops up out of the grass like a flower opening: springs from nothing with a bouncy overshoot.
        const pop = 1 + 2.2 * (g - 1) ** 3 + 1.2 * (g - 1) ** 2;
        scale *= Math.max(0.05, pop);
        lift += Math.sin(g * Math.PI) * 0.28 * scale;
      } else if (entry === "drop") {
        // Drops in from above and lands with a squash.
        lift += (1 - g) * (1 - g) * 3.4;
        if (g > 0.75) scaleY *= 1 - (1 - (g - 0.75) / 0.25) * 0.18;
      } else if (entry === "freeze") {
        // Crystallises in place: grows up from the floor like frost.
        scaleY *= 0.35 + 0.65 * g;
      } else {
        lift += Math.sin(g * Math.PI) * 0.35 * scale;
        angle += (1 - g) * 2.4;
      }
    }
    if (enemy.flash > 0) {
      scale *= 1 + enemy.flash * 0.16;
      scaleY *= 1 - enemy.flash * 0.2;
    }
    if (enemy.type === "snapdragon" && enemy.st === 1) {
      scaleY *= 1 - 0.11 * clamp((0.45 - enemy.t2) / 0.18, 0, 1);
      pitch = 0;
    }
    if (enemy.type === "sandScarab" && enemy.st === 1) {
      // rears back on its hind legs, horn up, before it bursts forward
      pitch = 0.5;
      lift += 0.08 * scale;
    }
    const mendPulse = enemy.mendT > 0 ? Math.sin(Math.PI * clamp(enemy.mendT / 0.4, 0, 1)) : 0;
    if (mendPulse > 0) {
      lift += mendPulse * 0.32;
      scaleY *= 1 + mendPulse * 0.12;
    }
    if (enemy.type === "starGhost" && enemy.ghost) {
      scale *= 0.86;
      scaleY *= 1.12;
    }

    // Dirt-wake motes while `driller` burrows underground
    if (burrowY < -0.15 && dt > 0 && Math.random() < dt * 28) {
      renderer.emit(
        enemy.x + (Math.random() - 0.5) * enemy.r * 1.1,
        0.08,
        enemy.y + (Math.random() - 0.5) * enemy.r * 1.1,
        (Math.random() - 0.5) * 2.4,
        1.4 + Math.random() * 1.2,
        (Math.random() - 0.5) * 2.4,
        0.38,
        0.2,
        RL_BIOME_TINT[world.arena?.biome?.id] || hexColor(0x9a8268),
        { grav: 5.5, drag: 1.8 },
      );
    }

    if (
      dt > 0 &&
      motion.hover === 0 &&
      jumpZ <= 0.1 &&
      (speed > 3.2 || ((enemy.type === "wildBoar" || enemy.type === "burrowMole") && enemy.st >= 1))
    ) {
      const heavy = enemy.type === "wildBoar" || enemy.type === "burrowMole" || enemy.type === "ironGolem";
      if (heavy || Math.random() < dt * 7) {
        renderer.engine.stampWake(
          enemy.x,
          enemy.y,
          enemy.r * (heavy ? 1.15 : 0.78),
          heavy ? Math.min(0.85, dt * 14) : 0.42,
          heavy ? 0.72 : 0.45,
          0.4,
          heavy ? 0.75 : 0.35,
          0.2,
        );
      }
    }

    const gaitWrap = ((gait % TAU) + TAU) % TAU;
    const packedAnim = Math.round(gaitWrap * 1000) + Math.min(0.99, move * 0.99);
    // Drive Mode 4 barrel recoil cleanly from decaying enemy.recoilT (0.25s) instead of holding actionK=1 during windup
    const recoilK = enemy.recoilT > 0 ? clamp(enemy.recoilT / 0.25, 0, 1) : 0;
    const actionK = RECOIL_BARREL_TYPES.has(enemy.type)
      ? recoilK
      : recoilK > 0
        ? recoilK
        : enemy.st >= 1
          ? 1
          : enemy.flash > 0
            ? enemy.flash * 0.6
            : 0;
    const flashK = enemy.flash > 0 ? enemy.flash : enemy.slowT > 0 ? 0.25 : 0;

    const tint = enemy.variant ? variantColors[enemy.variant] : null;
    if (enemy.variant === "pollen" && Math.random() < dt * 5) {
      renderer.emit(
        enemy.x + (Math.random() - 0.5) * enemy.r * 1.6,
        0.4 + Math.random() * 0.8,
        enemy.y + (Math.random() - 0.5) * enemy.r * 1.6,
        (Math.random() - 0.5) * 3,
        2,
        (Math.random() - 0.5) * 3,
        0.18,
        0.13,
        Math.random() < 0.5 ? whiteColor : tint,
        { drag: 2 },
      );
    }

    let br = 1,
      bg = 1,
      bb = 1;
    if (enemy.type === "starGhost" && enemy.ghost) {
      br = 0.48;
      bg = 0.38;
      bb = 0.95;
    } else if (enemy.healFlash > 0) {
      br = 0.75;
      bg = 1.35;
      bb = 0.95;
    } else if (enemy.slowT > 0) {
      br = 0.7;
      bg = 0.92;
      bb = 1.32;
    } else if (enemy.corrode) {
      br = 0.85;
      bg = 1.3;
      bb = 0.62;
    } else if (tint) {
      br = 0.55 + tint.r * 0.7;
      bg = 0.55 + tint.g * 0.7;
      bb = 0.55 + tint.b * 0.7;
    } else if (enemy.elite) {
      br = 1.25;
      bg = 1.06;
      bb = 0.72;
    } else {
      const dress = BIOME_ENEMY_DRESS[world.arena?.biome?.id];
      if (dress) {
        br = dress[0];
        bg = dress[1];
        bb = dress[2];
      }
    }
    pools.body.push(enemy.x, lift, enemy.y, scale, scaleY, angle, pitch, roll, packedAnim, br, bg, bb, flashK, actionK);

    let glowK = 1.05 + mendPulse * 0.72;
    if ((WINDUP_GLOW_TYPES.has(enemy.type) && enemy.st === 1) || enemy.sunT > 0) {
      glowK = 1.4 + Math.sin(time * 6) * 0.2;
    }
    if (enemy.type === "firePot" && enemy.st === 1) glowK = 2.1;
    if (enemy.type === "starGhost" && enemy.ghost) {
      glowK = 0.3 + Math.sin(time * 3) * 0.08;
      if (Math.random() < dt * 18)
        renderer.emit(enemy.x, 0.65, enemy.y, 0, 0.6, 0, 0.28, 0.24, pools.color, { drag: 2 });
    }
    if (enemy.sunT > 0 && Math.random() < dt * 24) {
      renderer.emit(
        enemy.x,
        0.55,
        enemy.y,
        -enemy.vx * 0.15,
        0.5,
        -enemy.vy * 0.15,
        0.25,
        0.26,
        variantColors.sunstruck,
        { spark: true, drag: 2 },
      );
    }
    const gCol = enemy.sunT > 0 ? variantColors.sunstruck : tint || (enemy.elite ? goldColor : pools.color);
    pools.glow.push(
      enemy.x,
      lift,
      enemy.y,
      scale,
      scaleY,
      angle,
      pitch,
      roll,
      packedAnim,
      gCol.r * glowK,
      gCol.g * glowK,
      gCol.b * glowK,
      0,
      actionK,
    );

    // Visible 3D Biome-Variant & Elite Affix sculpted gear flush to the crown of each model (gearY is measured from the mesh)
    const gearScale = Math.max(0.55, enemy.r * 1.15) * scale;
    const gearScaleY = gearScale * (scaleY / Math.max(1e-4, scale));
    const gearTop = pools.gearY * scaleY;
    const crownY = lift + (gearTop - 1.1 * gearScaleY);
    // One badge per creature: an elite's gear says more about how to fight it than its land's variant does
    const affixed = enemy.affix && renderer.affixPools[enemy.affix] && (enemy.affix !== "shielded" || enemy.shield > 0);
    if (!affixed && enemy.variant && renderer.variantPools[enemy.variant]) {
      const vp = renderer.variantPools[enemy.variant];
      vp.body.push(
        enemy.x,
        crownY,
        enemy.y,
        gearScale,
        gearScaleY,
        angle,
        pitch,
        roll,
        packedAnim,
        1,
        1,
        1,
        flashK,
        actionK,
      );
      vp.glow.push(
        enemy.x,
        crownY,
        enemy.y,
        gearScale,
        gearScaleY,
        angle,
        pitch,
        roll,
        packedAnim,
        glowK,
        glowK,
        glowK,
        0,
        actionK,
      );
    }
    if (affixed) {
      const ap = renderer.affixPools[enemy.affix];
      const affixY = enemy.affix === "volatile" ? crownY : lift + (gearTop * 0.62 - 0.82 * gearScaleY);
      ap.body.push(
        enemy.x,
        affixY,
        enemy.y,
        gearScale,
        gearScaleY,
        angle,
        pitch,
        roll,
        packedAnim,
        1,
        1,
        1,
        flashK,
        actionK,
      );
      ap.glow.push(
        enemy.x,
        affixY,
        enemy.y,
        gearScale,
        gearScaleY,
        angle,
        pitch,
        roll,
        packedAnim,
        glowK,
        glowK,
        glowK,
        0,
        actionK,
      );
    }

    // Render Beacon's golden warding tethers to shielded/mended allies
    if (enemy.tethers && enemy.tethers.length) {
      const pulseA = 0.65 + 0.2 * Math.sin(time * 7 + enemy.phase);
      for (let ti = 0; ti < enemy.tethers.length; ti++) {
        const t = enemy.tethers[ti];
        if (t.x == null || t.y == null) continue;
        renderer.beams.colC(renderer.beams.seg(enemy.x, enemy.y, t.x, t.y, 0.94, 0.085, 0.045), goldColor, pulseA);
        renderer.beams.colC(renderer.beams.seg(enemy.x, enemy.y, t.x, t.y, 0.96, 0.032, 0.02), whiteColor, pulseA);
        renderer.sprites.colC(renderer.sprites.bb(t.x, 0.9, t.y, 0.72, basis), goldColor, 0.36);
      }
    }

    if (enemy.champion) {
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.06, enemy.y, time * 1.5, 7),
        goldColor,
        0.2 + Math.sin(time * 4) * 0.06,
      );
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 1.6 + enemy.r, enemy.y, -time * 3, enemy.r * 0.8),
        goldColor,
        1,
      );
    }
    if (enemy.wardedT > 0) {
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.72, enemy.y, time * 2.8, enemy.r * 1.35),
        goldColor,
        0.55,
      );
    }
    if (enemy.chimeVulnT > 0) {
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.14, enemy.y, -time * 4.0, enemy.r * 1.48),
        CHIME_VULN_COLOR,
        0.62,
      );
    }
    if (enemy.glazeT > 0) {
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.1, enemy.y, time * 3.2, enemy.r * 1.38),
        GLAZE_COLOR,
        0.54,
      );
    }
    if (enemy.rallyT > 0 && !enemy.champion && Math.random() < dt * 6)
      renderer.emit(enemy.x, 0.3, enemy.y, 0, 1.5, 0, 0.35, 0.3, goldColor, { drag: 1 });
    if (tint && Math.random() < dt * 2)
      renderer.emit(
        enemy.x + (Math.random() - 0.5) * enemy.r * 1.15,
        0.42 + Math.random() * 0.4,
        enemy.y + (Math.random() - 0.5) * enemy.r * 1.15,
        (Math.random() - 0.5) * 0.6,
        1.15,
        (Math.random() - 0.5) * 0.6,
        0.42,
        0.22,
        tint,
        { spark: enemy.variant !== "bloomed", drag: 1.4 },
      );

    renderer.sprites.colC(
      renderer.sprites.bb(enemy.x, 0.35 + jumpZ * 0.6, enemy.y, enemy.r * (enemy.elite ? 3.8 : 2.8) * scale, basis),
      enemy.elite ? goldColor : pools.color,
      enemy.elite ? 0.15 : 0.055,
    );
    if (enemy.burnT > 0 && Math.random() < dt * 14)
      renderer.emit(
        enemy.x + (Math.random() - 0.5) * enemy.r,
        0.6,
        enemy.y + (Math.random() - 0.5) * enemy.r,
        0,
        1.8,
        0,
        0.35,
        0.35,
        hexColor(0xff7232),
        { drag: 1 },
      );

    if (enemy.type === "longshot" && enemy.st === 1) {
      const muzzle = enemyMuzzlePoint(enemy, enemy.ta, 0);
      renderer.aimLine(world, muzzle.x, muzzle.y, enemy.ta, enemy.t2 < 0.35, 1 - enemy.t2 / 1.25);
    }
    if (enemy.type === "ironGolem" && enemy.st === 1)
      renderer.chargeLine(enemy.x, enemy.y, enemy.ta, 9.5, 1.7, 1 - enemy.t2 / 0.8);
    if (enemy.type === "bogHopper" && enemy.st === 1)
      renderer.chargeLine(enemy.x, enemy.y, enemy.ta, 7.5, 1.35, 1 - enemy.t2 / HOPPER_WINDUP);
    if (enemy.type === "firePot" && enemy.st === 1) {
      const k = 1 - enemy.t2 / 0.55;
      renderer.wideRings.colC(renderer.wideRings.y(enemy.x, 0.05, enemy.y, 0, 2.6), warnColor, 0.9);
      renderer.discs.colC(renderer.discs.y(enemy.x, 0.04, enemy.y, 0, 2.6 * k), warnColor, 0.28);
    }
    if (enemy.type === "snapdragon" && enemy.st === 1) {
      const barrels = enemy.elite ? [-1, 1] : [enemy.barrel ?? -1];
      for (const side of barrels) {
        const muzzle = enemyMuzzlePoint(enemy, angle, side);
        renderer.sprites.colC(
          renderer.sprites.bb(
            muzzle.x,
            lift + (muzzle.height * scaleY) / (enemy.r > 0 && enemy.def.r > 0 ? enemy.r / enemy.def.r : 1),
            muzzle.y,
            0.5 + (1 - enemy.t2 / 0.45) * 0.8,
            basis,
          ),
          pools.color,
          0.86,
        );
      }
    }
    if (GLINT_WINDUP[enemy.type] && enemy.st === 1) {
      // the throwers gather their fire, sunlight or starlight in front of them, so the shot is never a surprise
      const k = clamp(1 - enemy.t / GLINT_WINDUP[enemy.type], 0, 1),
        f = enemy.type === "astralOrb" ? 0 : enemy.r * 1.35;
      renderer.sprites.colC(
        renderer.sprites.bb(
          enemy.x + Math.cos(angle) * f,
          lift + 0.95 * scaleY,
          enemy.y + Math.sin(angle) * f,
          0.4 + k * (enemy.type === "astralOrb" ? 1.5 : 0.95),
          basis,
        ),
        pools.color,
        0.55 + k * 0.4,
      );
    }
    if (enemy.type === "hiveBalloon" && enemy.st === 1) {
      // a heavy glob of honey gathers, glowing, at the mouth of the hive
      const k = clamp(1 - enemy.t / CARRIER_WINDUP, 0, 1),
        f = enemy.r * 1.3;
      const bx = enemy.x + Math.cos(angle) * f,
        bz = enemy.y + Math.sin(angle) * f,
        by = lift + 0.95 * scaleY;
      renderer.sprites.colC(renderer.sprites.bb(bx, by, bz, 0.5 + k * 0.9, basis), HONEY_GLOW, 0.9);
      if (Math.random() < dt * 26)
        renderer.emit(bx, by, bz, (Math.random() - 0.5) * 2, -0.6, (Math.random() - 0.5) * 2, 0.24, 0.1, HONEY_GLOW, {
          drag: 3,
          grav: 3,
        });
    }
    if (enemy.type === "dartSprite" && enemy.st === 1) {
      // a starlight glint swells on the rift shard
      const k = clamp(1 - enemy.t / DART_WINDUP, 0, 1);
      renderer.sprites.colC(
        renderer.sprites.bb(enemy.x, lift + 0.88 * scaleY, enemy.y, 0.4 + k * 0.85, basis),
        pools.color,
        0.7 + k * 0.25,
      );
    }
    if (enemy.type === "frostSkater" && enemy.st === 1) {
      // the runners scrape frost and the lunge path lights up on the ice
      renderer.chargeLine(
        enemy.x,
        enemy.y,
        enemy.ta,
        enemy.speed * 1.85 * 0.55,
        0.6,
        1 - clamp(enemy.t / SKATER_WINDUP, 0, 1),
      );
      if (Math.random() < dt * 30)
        renderer.emit(
          enemy.x,
          0.08,
          enemy.y,
          (Math.random() - 0.5) * 1.6,
          0.9,
          (Math.random() - 0.5) * 1.6,
          0.3,
          0.12,
          FROST_KICK,
          {
            drag: 3,
          },
        );
    }
    for (let n = enemy.type === "sandScarab" && enemy.st === 1 ? particleCount(40, dt) : 0; n > 0; n--) {
      // sand sprays from the digging legs (no lane: scarabs come in swarms)
      const back = enemy.face + Math.PI + (Math.random() - 0.5) * 1.4;
      renderer.emit(
        enemy.x + Math.cos(back) * 0.3,
        0.1,
        enemy.y + Math.sin(back) * 0.3,
        Math.cos(back) * 2.4,
        2.2,
        Math.sin(back) * 2.4,
        0.4,
        0.16,
        SAND_KICK,
        { drag: 2.5, grav: 6 },
      );
    }
    if (enemy.type === "watchTower" && enemy.st === 1) {
      const muzzle = enemyMuzzlePoint(enemy, enemy.ta, 0);
      renderer.aimLine(world, muzzle.x, muzzle.y, enemy.ta, enemy.t2 < 0.22, 1 - enemy.t2 / 0.58);
    }
    if (enemy.type === "wildBoar" && enemy.st === 1)
      renderer.chargeLine(enemy.x, enemy.y, enemy.ta, 9.5, 1.35, 1 - enemy.t2 / 0.46);
    if (enemy.type === "burrowMole" && enemy.st === 1)
      renderer.chargeLine(enemy.x, enemy.y, enemy.ta, 9.5, 1.6, 1 - enemy.t2 / MOLE_TUNNEL);
    if (enemy.type === "starSpider" && enemy.st === 1) {
      renderer.aimLine(
        world,
        enemy.x,
        enemy.y,
        Math.atan2(world.player.y - enemy.y, world.player.x - enemy.x),
        enemy.t2 < 0.16,
        1 - enemy.t2 / 0.45,
      );
    }
    if (enemy.type === "shieldGuard") {
      const brassWard = hexColor(0xf4c46a);
      if (enemy.guardDown <= 0) {
        const alpha =
          0.42 +
          0.36 * clamp(enemy.guardMax > 0 ? enemy.guard / enemy.guardMax : 0, 0, 1) +
          (enemy.guardFlash > 0 ? enemy.guardFlash * 0.6 : 0);
        const sc = ((enemy.r + 0.5) / 1.35) * scale;
        renderer.shieldPool.colC(
          renderer.shieldPool.y(enemy.x, 0, enemy.y, enemy.face, sc, scale, sc),
          brassWard,
          alpha,
        );
      } else if (Math.random() < dt * 20) {
        renderer.emit(
          enemy.x,
          1.2,
          enemy.y,
          (Math.random() - 0.5) * 3,
          1,
          (Math.random() - 0.5) * 3,
          0.3,
          0.25,
          brassWard,
          { spark: true },
        );
      }
    }
    if (enemy.type === "blinkBlade" && enemy.st === 1) {
      const k = 1 - enemy.t2 / 0.7;
      // Shrinking departure vortex around Blink Blade + brightening arrival portal + live warp tether line
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.08, enemy.y, -time * 5, 1.15 - k * 0.65),
        pools.color,
        0.55 + k * 0.45,
      );
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.tx, 0.05, enemy.ty, time * 5, 1.45 - k * 0.65),
        pools.color,
        0.72 + k * 0.55,
      );
      renderer.discs.colC(renderer.discs.y(enemy.tx, 0.04, enemy.ty, 0, 0.95 * k), pools.color, 0.32);
      if (dt > 0 && Math.random() < dt * 16) {
        const t = Math.random();
        renderer.emit(
          enemy.x + (enemy.tx - enemy.x) * t,
          0.45,
          enemy.y + (enemy.ty - enemy.y) * t,
          0,
          0.4,
          0,
          0.22,
          0.16,
          pools.color,
          { spark: true, drag: 3 },
        );
      }
    }
    if (enemy.type === "blinkBlade" && enemy.st === 2)
      renderer.chargeLine(enemy.x, enemy.y, enemy.ta, 4.2, 1, 1 - enemy.t2 / 0.32);
    if (enemy.type === "starGhost" && enemy.st === 3)
      renderer.chargeLine(enemy.x, enemy.y, enemy.ta, 4.4, 1, 1 - enemy.t2 / GHOST_WINDUP);
    if (enemy.type === "starGhost" && enemy.ghost) {
      // Crisp glowing spectral floor ring so veiled Star Ghost glide is unmistakable and never looks like a despawn
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.06, enemy.y, time * 6, enemy.r * 1.45),
        hexColor(0xc581ff),
        0.75 + Math.sin(time * 12) * 0.2,
      );
    }
    if (enemy.type === "burrowMole" && enemy.burrowY < -0.15) {
      // Moving underground soil-tremor ring so players track Burrow Mole tunneling toward them
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.05, enemy.y, time * 5, enemy.r * 1.65 + Math.sin(time * 16) * 0.14),
        hexColor(0xd2a878),
        0.65,
      );
    }
    if (enemy.type === "bogHopper" && (enemy.st === 1 || enemy.st === 2)) {
      const k = enemy.st === 1 ? 1 - enemy.t2 / HOPPER_WINDUP : 1;
      renderer.wideRings.colC(
        renderer.wideRings.y(enemy.x, 0.04, enemy.y, time * 3, enemy.r * (1.25 + (1 - k) * 0.35)),
        hexColor(0x88c87a),
        enemy.st === 2 ? 0.58 : 0.42 + k * 0.3,
      );
    }
    if (enemy.affix) {
      const color = hexColor(eliteAffixes[enemy.affix].color);
      if (enemy.affix === "shielded" && enemy.shield > 0) {
        // The plates that circle it are the sign; a faint glow shows how much of the shield is left
        renderer.sprites.colC(
          renderer.sprites.bb(enemy.x, 0.8, enemy.y, enemy.r * 3.2 * scale, basis),
          color,
          0.06 + 0.1 * (enemy.shield / enemy.shieldMax),
        );
      } else if (enemy.affix === "hasted" && Math.random() < dt * 8) {
        renderer.emit(enemy.x, 0.5, enemy.y, -enemy.vx * 0.2, 0.2, -enemy.vy * 0.2, 0.3, enemy.r * 1.4, color, {
          drag: 2,
        });
      } else if (enemy.affix === "volatile") {
        renderer.wideRings.colC(
          renderer.wideRings.y(enemy.x, 0.06, enemy.y, 0, enemy.r * 1.6),
          color,
          0.4 + Math.sin(time * 6 + enemy.phase) * 0.15,
        );
      }
    }
  }

  // Dying corpses pop/spin/dissolve cleanly
  if (renderer.corpses.length) {
    const list = renderer.corpses;
    let keep = 0;
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      c.t += dt;
      const k = c.t / 0.3;
      if (k >= 1) continue;
      list[keep++] = c;
      if (c.vx || c.vz) {
        c.x += c.vx * dt;
        c.z += c.vz * dt;
        const damp = Math.exp(-5.5 * dt);
        c.vx *= damp;
        c.vz *= damp;
      }
      const pools = renderer.enemyPools[c.type];
      const shrink = (1 - k) * (1 - k);
      const size = c.r * (1 + k * 0.25) * shrink + 0.001;
      const hop = Math.sin(k * Math.PI) * 0.5;
      const yaw = c.a + c.spin * c.t;
      pools.body.push(
        c.x,
        hop,
        c.z,
        size,
        size * (1 - k * 0.3),
        yaw,
        k * 0.9,
        0,
        0,
        c.elite ? 1.25 : 1,
        c.elite ? 1.05 : 1,
        c.elite ? 0.7 : 1,
        1 - k * 0.6,
        0,
      );
      const gCol = c.elite ? goldColor : pools.color;
      const gm = 1 + (1 - k) * 1.5;
      pools.glow.push(
        c.x,
        hop,
        c.z,
        size,
        size * (1 - k * 0.3),
        yaw,
        k * 0.9,
        0,
        0,
        gCol.r * gm,
        gCol.g * gm,
        gCol.b * gm,
        0,
        0,
      );
    }
    list.length = keep;
  }

  renderer.drawBoss(dt, world, boss);
  renderer.weaponView.draw(dt, world);
  for (const trail of world.trails) {
    renderer.sprites.colHex(
      renderer.sprites.bb(trail.x, 0.3, trail.y, 1.3 * Math.min(1, trail.life), basis),
      0x7ef2ff,
      0.38 * Math.min(1, trail.life),
    );
  }
  renderer.attackView.shots(world, dt);

  for (const pickup of world.pickups) {
    const bob = Math.sin(time * 4 + pickup.id);
    const pullLift = pickup.pull ? 0.18 : 0;
    const lift = 0.45 + bob * 0.12 + pullLift;
    if (pickup.kind === "shard") {
      const tier = pickup.v >= 25 ? 25 : pickup.v >= 5 ? 5 : 1;
      const color = shardColors[tier];
      const scale = tier === 25 ? 1.8 : tier === 5 ? 1.35 : 1.06;
      const spin = time * (pickup.pull ? 6.5 : 3.2) + pickup.id;
      const tilt = Math.sin(time * 2.6 + pickup.id) * 0.22;
      renderer.shardPool.colC(
        renderer.shardPool.yr(pickup.x, lift, pickup.y, spin, scale, scale, scale, tilt, 0.14),
        color,
        1.08,
      );
      renderer.sprites.colC(
        renderer.sprites.bb(pickup.x, lift, pickup.y, (1.15 + Math.sin(time * 5 + pickup.id) * 0.12) * scale, basis),
        color,
        pickup.pull ? 0.78 : 0.62,
      );
      if (pickup.pull && Math.random() < dt * 26) {
        // Sparkling comet trail when shards zoom magnetically toward the Keeper
        renderer.emit(
          pickup.x,
          lift,
          pickup.y,
          (Math.random() - 0.5) * 0.8,
          0.55,
          (Math.random() - 0.5) * 0.8,
          0.28,
          0.13 * scale,
          color,
          {
            spark: true,
            drag: 2.2,
          },
        );
      }
      if (pickup.v >= 5) {
        renderer.ringPool.colC(
          renderer.ringPool.y(pickup.x, 0.045, pickup.y, -time * 1.8 + pickup.id, 0.46 * scale),
          color,
          0.42,
        );
        if (Math.random() < dt * 7)
          renderer.emit(pickup.x, lift + 0.16, pickup.y, 0, 1.05, 0, 0.36, 0.14 * scale, color, {
            spark: true,
            drag: 2,
          });
      } else if (Math.random() < dt * 1.6) {
        renderer.emit(pickup.x, lift + 0.12, pickup.y, 0, 0.75, 0, 0.32, 0.1, color, {
          spark: true,
          drag: 2.2,
        });
      }
    } else {
      if (!pickup.cache && pickup.t > 11 && !pickup.pull && Math.floor(time * (pickup.t > 13 ? 12 : 6)) % 2) continue;
      const color = healColor;
      renderer.healPool.colC(renderer.healPool.y(pickup.x, lift + 0.2, pickup.y, time * 2, 1), color, 1);
      renderer.ringPool.colC(
        renderer.ringPool.y(pickup.x, 0.045, pickup.y, time * 1.5, 0.62 + Math.sin(time * 4) * 0.06),
        color,
        0.38,
      );
      renderer.sprites.colC(
        renderer.sprites.bb(pickup.x, lift + 0.2, pickup.y, 1.75, basis),
        color,
        0.6 + Math.sin(time * 6) * 0.15,
      );
      if (Math.random() < dt * 6)
        renderer.emit(
          pickup.x + (Math.random() - 0.5) * 0.35,
          lift + 0.25,
          pickup.y + (Math.random() - 0.5) * 0.35,
          0,
          1.1,
          0,
          0.38,
          0.16,
          color,
          { spark: true, drag: 2 },
        );
    }
  }

  try {
    renderer.bossCardView.update(dt, world);
  } catch (err) {
    if (!renderer.rlBossCardErr) {
      logError("boss cards", err);
      renderer.rlBossCardErr = true;
    }
  }
  try {
    renderer.hazardView.update(dt, world);
  } catch (err) {
    if (!renderer.rlHazardErr) {
      logError("hazards", err);
      renderer.rlHazardErr = true;
    }
  }
  for (const marker of world.markers) {
    const k = clamp(marker.t / marker.dur, 0, 1);
    const color = marker.fake
      ? hexColor(0x8fe8ff)
      : marker.elite
        ? goldColor
        : hexColor(enemyDefs[marker.type] ? enemyDefs[marker.type].color : 0xffffff);
    const size = marker.fake ? 2.2 : 1.2 - k * 0.5;
    const biomePortal = BIOME_PORTAL_ACCENT[world.arena?.biome?.id] || color;
    // One thin ring closes in on the spot, in the land's colour for a plain arrival
    renderer.wideRings.colC(
      renderer.wideRings.y(marker.x, 0.05, marker.y, 0, size),
      marker.fake || marker.boss || marker.elite ? color : biomePortal,
      0.45 + k * 0.45,
    );
    const call = marker.boss && BOSS_PORTAL[marker.boss];
    const rim = call?.[0] ?? color;
    const inlay = call?.[1] ?? whiteColor;
    if (call) {
      renderer.wideRings.colC(renderer.wideRings.y(marker.x, 0.058, marker.y, 0, size * 1.37), rim, 0.6 + k * 0.25);
      for (let j = 0; j < 4; j++) {
        const a = (j * TAU) / 4 + time * 1.2;
        const span = size * (0.95 + k * 0.25);
        renderer.shardPool.colC(
          renderer.shardPool.yr(
            marker.x + Math.cos(a) * span,
            0.14 + k * 0.7,
            marker.y + Math.sin(a) * span,
            a,
            0.54,
            0.69,
            0.54,
            0,
            0.24,
          ),
          inlay,
          0.68 + k * 0.35,
        );
      }
    }
    renderer.discs.colC(renderer.discs.y(marker.x, 0.041, marker.y, 0, size * 0.92), rim, 0.14 + k * 0.24);
    if (!marker.fake) {
      renderer.shardPool.colC(
        renderer.shardPool.yr(marker.x, 0.27 + k * 0.64, marker.y, time * 0.9, 0.86, 0.55 + k * 0.75, 0.86, 0, 0.26),
        inlay,
        0.68 + k * 0.35,
      );
    }
  }

  try {
    renderer.attackView.update(dt, world);
  } catch (err) {
    if (!renderer.rlAttackErr) {
      logError("attacks", err);
      renderer.rlAttackErr = true;
    }
  }

  for (const beam of world.beams) {
    const len = beam.cur;
    if (len <= 0) continue;
    const ex = beam.x + Math.cos(beam.a) * len;
    const ez = beam.y + Math.sin(beam.a) * len;
    renderer.attackView.beamFloor(beam, ex, ez);
    if (beam.live && beam.skin && renderer.attackView.drawBeam(beam, ex, ez, len, time, dt)) continue;
    if (beam.live) {
      const beamCol = beam.color ? hexColor(beam.color) : beamColor;
      renderer.beams.colC(renderer.beams.seg(beam.x, beam.y, ex, ez, 0.72, beam.w * 0.92, beam.w * 0.2), beamCol, 0.68);
      renderer.beams.colC(
        renderer.beams.seg(beam.x, beam.y, ex, ez, 0.75, beam.w * 0.22, beam.w * 0.12),
        whiteColor,
        0.82,
      );
      if (Math.random() < dt * 14) {
        const along = Math.random() * len;
        renderer.emit(
          beam.x + Math.cos(beam.a) * along,
          1,
          beam.y + Math.sin(beam.a) * along,
          (Math.random() - 0.5) * 4,
          2,
          (Math.random() - 0.5) * 4,
          0.3,
          0.32,
          beam.color ? beamCol : hexColor(0xff5268),
        );
      }
    }
  }
}

export function aimLine(renderer, world, x, z, angle, locked, k) {
  const dist = world.arena.rayLen(x, z, angle, 32);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const from = Math.min(0.6, dist);
  const ex = x + cos * dist,
    ez = z + sin * dist;
  if (dist <= from) return;
  renderer.beams.colC(
    renderer.beams.seg(x + cos * from, z + sin * from, ex, ez, 0.98, locked ? 0.11 : 0.065, 0.045),
    warnColor,
    locked ? 1.15 : 0.58 + clamp(k, 0, 1) * 0.42,
  );
  renderer.attackView.warningLane(x + cos * from, z + sin * from, ex, ez, locked ? 0.27 : 0.18, locked ? 1 : k);
}

export function chargeLine(renderer, x, z, angle, len, width, k) {
  k = clamp(k, 0, 1);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  const ex = x + cos * len,
    ez = z + sin * len;
  const dx = -sin * width * 0.5,
    dz = cos * width * 0.5;
  renderer.attackView.warningLane(x, z, ex, ez, width, k);
  for (let side = -1; side <= 1; side += 2) {
    renderer.beams.colC(
      renderer.beams.seg(ex + side * dx - cos * 0.55, ez + side * dz - sin * 0.55, ex, ez, 0.12, 0.105, 0.028),
      warnColor,
      0.92,
    );
  }
}
