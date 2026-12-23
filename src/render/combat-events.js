import { hexColor, enemySurface } from "./materials.js";
import { weaponDefs } from "../data/weapons.js";
import { WEAPON_EFFECTS, BOSS_EFFECTS } from "../data/combat-effects.js";
import { FINISH } from "./palette.js";
import { whiteColor, goldColor, BIOME_WAKE_VFX, healColor, BIOME_PORTAL_ACCENT } from "./scene-colors.js";
import { TAU } from "../core/util.js";
import { actorMaterial } from "../data/materials.js";
import { bossDefs, enemyDefs, eliteAffixes } from "../data/enemies.js";
import { MARK_LOOK } from "./attacks-view.js";
import { coverHitAt } from "../data/cover-materials.js";
import { soundCue } from "../audio/cues.js";
import { LAND_GOALS } from "../data/road.js";

// bits knocked off cover by a shot, by material kind (data/cover-materials.js)
const DEBRIS_LOOK = {
  chips: { n: 6, speed: 2.4, up: 2.8, life: 0.6, size: 0.17, grav: 9, drag: 1.5, spark: false },
  puff: { n: 6, speed: 1.2, up: 1, life: 0.8, size: 0.36, grav: -0.4, drag: 3, spark: false },
  shards: { n: 6, speed: 2.8, up: 2.4, life: 0.55, size: 0.16, grav: 8, drag: 1.2, spark: true },
  embers: { n: 7, speed: 1.5, up: 2.6, life: 1, size: 0.15, grav: -1.2, drag: 1.8, spark: true },
  sparks: { n: 7, speed: 3.6, up: 1.8, life: 0.32, size: 0.13, grav: 4, drag: 2.5, spark: true },
};

const hurtColor = hexColor(0xff4258);

// Biome-specific entrance dressing to go with the actor entrance in actors-view (SPAWN_ENTRY).
const ENTRY_COLORS = {
  petal: hexColor(0xffc8da),
  frost: hexColor(0xdff6ff),
  bog: hexColor(0x5d6b3a),
  bogWater: hexColor(0x7fc9a0),
  ember: hexColor(0xff7a32),
  sand: hexColor(0xd9b070),
};
function spawnEntrance(renderer, biomeId, x, z, size) {
  const k = Math.max(0.7, Math.min(1.6, size * 1.4));
  switch (biomeId) {
    case "blossomMeadow":
      // A puff of blossom: petals spring up from the grass where it arrives, with a soft pink glow.
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        renderer.emit(
          x,
          0.3,
          z,
          Math.cos(a) * 1.6,
          2.4 + Math.random(),
          Math.sin(a) * 1.6,
          0.7,
          0.13,
          ENTRY_COLORS.petal,
          {
            drag: 0.8,
          },
        );
      }
      renderer.flash(x, z, 2.6 * k, 0.8, ENTRY_COLORS.petal, 7, 1.5);
      break;
    case "snowRidge":
      renderer.burst(x, z, 0.1, Math.round(6 * k), 2.2, ENTRY_COLORS.frost, 0.45, 0.13, {
        spark: true,
        up: 2.4,
        grav: 6,
      });
      renderer.ring(x, z, 0.1, 1.1 * k, ENTRY_COLORS.frost, 0.32, 0.07);
      break;
    case "mossBog":
      renderer.burst(x, z, 0.05, Math.round(7 * k), 2.6, ENTRY_COLORS.bog, 0.5, 0.16, { up: 3.4, grav: 9 });
      renderer.burst(x, z, 0.05, Math.round(4 * k), 1.8, ENTRY_COLORS.bogWater, 0.4, 0.12, { up: 2.6, grav: 9 });
      break;
    case "emberHill":
      renderer.burst(x, z, 0.05, Math.round(6 * k), 2.2, ENTRY_COLORS.ember, 0.6, 0.11, {
        spark: true,
        up: 4.5,
        grav: 7,
      });
      renderer.flash(x, z, 1.8 * k, 0.7, ENTRY_COLORS.ember, 5, 0.4);
      break;
    case "sunDunes":
      renderer.burst(x, z, 0.05, Math.round(9 * k), 3, ENTRY_COLORS.sand, 0.55, 0.2, { up: 2.8, grav: 8, drag: 1.5 });
      break;
  }
}

const resistColor = hexColor(0xc2d4e8);
const guardColor = hexColor(0xaddef1);

const SMOKE_WEAPON_IDS = new Set(["lanternGun", "brassShotgun", "emberLauncher", "fireBellows"]);

const CORRODE_COLOR = hexColor(0x78f4a6);

const SINGE_COLOR = hexColor(0xff7e36);

const GLARE_COLOR = hexColor(0xffe68a);

const STEP_LOOK = {
  flagstone: { color: hexColor(0x98b4c8), up: 1.2, life: 0.28, size: 0.14, grav: 4.5, ring: true },
  grass: { color: hexColor(0xbfe08a), up: 1.0, life: 0.3, size: 0.12, grav: 3.5 },
  frost: { color: hexColor(0xe6f8ff), up: 1.4, life: 0.36, size: 0.18, grav: 3, spark: true },
  snow: { color: hexColor(0xe6f8ff), up: 1.4, life: 0.36, size: 0.18, grav: 3, spark: true },
  ice: { color: hexColor(0xb8f0ff), up: 1.35, life: 0.32, size: 0.15, grav: 3, spark: true },
  mud: { color: hexColor(0x6cf0ac), up: 1.3, life: 0.42, size: 0.17, grav: -0.4, ring: true },
  acid: { color: hexColor(0x7effb8), up: 1.5, life: 0.38, size: 0.16, grav: -0.3, ring: true },
  glass: { color: hexColor(0xffe096), up: 1.5, life: 0.34, size: 0.15, grav: -0.2, spark: true, ring: true },
  rift: { color: hexColor(0xffe096), up: 1.5, life: 0.34, size: 0.15, grav: -0.3, spark: true },
  crust: { color: hexColor(0xff9e48), up: 1.6, life: 0.38, size: 0.16, grav: -1.1, spark: true },
  ash: { color: hexColor(0xff9a44), up: 1.6, life: 0.38, size: 0.16, grav: -1.1, spark: true },
  sandglass: { color: hexColor(0xf0d696), up: 1.3, life: 0.34, size: 0.16, grav: 2.6, spark: true },
  sand: { color: hexColor(0xe8cc94), up: 1.25, life: 0.34, size: 0.16, grav: 2.8, spark: true },
};

export function consume(renderer, events, world, opts) {
  const showNumbers = opts.numbers !== false && renderer.numbers !== false;
  const shakeK = (opts.shake === false ? 0 : 1) * renderer.motion;
  for (const ev of events) {
    if (ev.k === "fireBurst") {
      renderer._zoomPunch = -0.03 * renderer.motion;
      if (renderer.player) {
        renderer.player.flareT = 1;
        renderer.player.castT = 0.45;
      }
    } else if (ev.k === "gravityBell" && ev.handCast) {
      if (renderer.player) renderer.player.throwT = 0.34;
    } else if (ev.k === "phase" || ev.k === "enrage") {
      renderer._zoomPunch = -0.03 * renderer.motion;
    }
    if (renderer.abilityView.event(ev, world, shakeK)) continue;
    if (renderer.bossCardView.event(ev, world, shakeK)) continue;
    if (renderer.actorView.consume(ev, shakeK, world)) continue;
    switch (ev.k) {
      case "shot": {
        const def = weaponDefs[ev.w];
        const color = ev.lanternBeat ? goldColor : hexColor(def.color);
        const dirX = Math.cos(ev.a),
          dirZ = Math.sin(ev.a);
        if (!ev.echoOf && renderer.playerWeapon === ev.w) {
          renderer.player.recoil = Math.min(
            0.08,
            renderer.player.recoil +
              (def.id === "starSpear" || def.id === "brassShotgun" ? 0.065 : 0.038) * renderer.motion,
          );
        }
        // The simulation emits its own spark at the contact point when cover blocks the barrel.
        if (ev.blocked) break;
        const muzzle = renderer.weaponView.captureLaunch(
          ev,
          renderer._poseWorld === world && renderer.playerWeapon === ev.w ? renderer.player : null,
        );
        const muzzleKind = WEAPON_EFFECTS[ev.w].muzzle;
        if (muzzleKind === "arc") {
          const tx = muzzle.x + dirX * 0.58,
            tz = muzzle.z + dirZ * 0.58;
          renderer.line(muzzle.x, muzzle.z, tx, tz, hexColor(FINISH.copper), 0.13, 0.09, muzzle.y, 0.09);
          renderer.ring(tx, tz, 0.13, 0.36, hexColor(FINISH.brass), 0.17, muzzle.y);
        } else if (muzzleKind === "mechanical") {
          const perpX = -dirZ,
            perpZ = dirX;
          for (const side of [-1, 1]) {
            renderer.line(
              muzzle.x,
              muzzle.z,
              muzzle.x + (dirX * 0.22 + perpX * side * 0.16),
              muzzle.z + (dirZ * 0.22 + perpZ * side * 0.16),
              color,
              0.07,
              0.025,
              muzzle.y,
            );
          }
          renderer.burst(muzzle.x, muzzle.z, muzzle.y, 4, 1.8, color, 0.13, 0.08, { spark: true, drag: 6 });
        } else if (muzzleKind === "combustion") {
          for (let j = -2; j <= 2; j++) {
            const coneA = ev.a + j * 0.14;
            const len = j === 0 ? 0.44 : 0.32;
            renderer.line(
              muzzle.x,
              muzzle.z,
              muzzle.x + Math.cos(coneA) * len,
              muzzle.z + Math.sin(coneA) * len,
              j === 0 ? whiteColor : color,
              0.065,
              0.042,
              muzzle.y,
            );
          }
          renderer.emit(muzzle.x, muzzle.y, muzzle.z, dirX * 4.5, 0, dirZ * 4.5, 0.085, 0.52, color, { drag: 0 });
          // Eject a spinning burnished-brass shotgun shell casing onto the diorama floor
          const perpX = -dirZ,
            perpZ = dirX;
          renderer.D.spawn(
            muzzle.x - dirX * 0.35 + perpX * 0.14,
            muzzle.y + 0.05,
            muzzle.z - dirZ * 0.35 + perpZ * 0.14,
            perpX * (2.2 + Math.random() * 1.2) - dirX * 0.8,
            2.6 + Math.random() * 0.9,
            perpZ * (2.2 + Math.random() * 1.2) - dirZ * 0.8,
            renderer.time,
            0.95,
            0.085,
            0.92,
            0.72,
            0.36,
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 9,
            (Math.random() - 0.5) * 9,
            Math.random() * TAU,
          );
        } else if (muzzleKind === "starSpear") {
          const perpX = -dirZ,
            perpZ = dirX;
          for (const side of [-1, 1]) {
            renderer.line(
              muzzle.x,
              muzzle.z,
              muzzle.x - dirX * 0.18 + perpX * side * 0.36,
              muzzle.z - dirZ * 0.18 + perpZ * side * 0.36,
              color,
              0.11,
              0.032,
              muzzle.y,
            );
          }
          renderer.ring(muzzle.x + dirX * 0.15, muzzle.z + dirZ * 0.15, 0.12, 0.85, color, 0.14, muzzle.y);
          renderer.emit(muzzle.x, muzzle.y, muzzle.z, dirX * 5, 0, dirZ * 5, 0.08, 0.42, whiteColor, { drag: 0 });
        } else if (muzzleKind === "backblast") {
          renderer.line(
            muzzle.x,
            muzzle.z,
            muzzle.x + dirX * 0.32,
            muzzle.z + dirZ * 0.32,
            whiteColor,
            0.065,
            0.08,
            muzzle.y,
          );
          const backX = muzzle.x - dirX * 0.62,
            backZ = muzzle.z - dirZ * 0.62;
          renderer.emit(backX, muzzle.y, backZ, -dirX * 3.2, 0.35, -dirZ * 3.2, 0.18, 0.45, color, { drag: 3 });
          renderer.smokeView.emit(backX, muzzle.y, backZ, 0.44, 0x9da7a8, 0.4);
        } else if (muzzleKind === "fire") {
          renderer.emit(
            muzzle.x + dirX * 0.12,
            muzzle.y,
            muzzle.z + dirZ * 0.12,
            dirX * 3.5,
            0.3,
            dirZ * 3.5,
            0.08,
            0.28,
            whiteColor,
            { drag: 2 },
          );
        } else {
          renderer.line(
            muzzle.x,
            muzzle.z,
            muzzle.x + dirX * 0.34,
            muzzle.z + dirZ * 0.34,
            whiteColor,
            0.055,
            0.06,
            muzzle.y,
          );
          renderer.emit(muzzle.x, muzzle.y, muzzle.z, dirX * 4.5, 0, dirZ * 4.5, 0.08, 0.42, color, { drag: 0 });
          renderer.emit(muzzle.x, muzzle.y, muzzle.z, dirX * 2.2, 0, dirZ * 2.2, 0.045, 0.24, whiteColor, { drag: 0 });
        }
        if (SMOKE_WEAPON_IDS.has(def.id)) {
          renderer.smokeView.emit(muzzle.x, muzzle.y, muzzle.z, def.id === "brassShotgun" ? 0.5 : 0.3, 0x9da7a8, 0.35);
        }
        if (!ev.echoOf) {
          renderer.muzzle = Math.min(1, (renderer.muzzle || 0) + (def.id === "fireBellows" ? 0.14 : 0.65));
          renderer._muzzleCol.copy(color);
        }
        if (!renderer.lastMuzzleT || renderer.time - renderer.lastMuzzleT > 0.05) {
          renderer.lastMuzzleT = renderer.time;
          renderer.flash(
            muzzle.x,
            muzzle.z,
            def.id === "starSpear" ? 3.4 : 2.3,
            def.id === "fireBellows" ? 0.4 : 0.6,
            color,
            16,
            muzzle.y,
            true,
          );
        }
        if (!ev.echoOf && def.shake > 0.04 && shakeK) {
          renderer.kick = Math.min(0.6, renderer.kick + def.shake * 2.2 * renderer.motion);
          renderer.kickA = ev.a;
        }
        if (def.starSpear) {
          const len = world.arena.rayLen(ev.x, ev.y, ev.a, world.stats.range, world.shotsCrossWalls());
          if (len > 0) {
            renderer.line(muzzle.x, muzzle.z, ev.x + dirX * len, ev.y + dirZ * len, color, 0.22, 0.11, muzzle.y);
            renderer.line(muzzle.x, muzzle.z, ev.x + dirX * len, ev.y + dirZ * len, whiteColor, 0.09, 0.03, muzzle.y);
          }
        }
        if (!ev.echoOf) renderer.addShake(def.shake * 0.3 * shakeK);
        break;
      }
      case "wingShot":
        renderer.emit(ev.x, 0.9, ev.y, 0, 0, 0, 0.06, 0.6, hexColor(weaponDefs[world.weapon].color), { drag: 0 });
        break;
      case "dmg": {
        if (showNumbers) {
          let existing = null;
          if (ev.id) {
            for (const num of renderer.nums) {
              if (
                num.id === ev.id &&
                renderer.time - num.t0 <= (num.burn ? 0.6 : 0.15) &&
                !num.burn === !ev.burn &&
                !num.shield === !ev.shield
              ) {
                existing = num;
                break;
              }
            }
          }
          if (existing) {
            existing.v += ev.v;
            existing.crit = existing.crit || ev.crit;
            existing.superCrit = existing.superCrit || !!ev.superCrit;
            existing.t0 = renderer.time;
            existing.life = ev.burn
              ? 0.6
              : Math.max(existing.life, existing.superCrit ? 0.95 : existing.crit ? 0.8 : 0.6);
          } else {
            const num = {
              id: ev.id,
              x: ev.x + (Math.random() - 0.5) * 0.5,
              vx: (Math.random() - 0.5) * 0.9,
              z: ev.y,
              y: 1.4,
              v: ev.v,
              crit: ev.crit,
              superCrit: !!ev.superCrit,
              burn: ev.burn,
              shield: ev.shield,
              life: ev.superCrit ? 0.95 : ev.crit ? 0.8 : 0.6,
              t0: renderer.time,
            };
            if (renderer.nums.length < 24) renderer.nums.push(num);
            else {
              let low = 0;
              for (let i = 1; i < renderer.nums.length; i++) if (renderer.nums[i].v < renderer.nums[low].v) low = i;
              if (renderer.nums[low].v < ev.v) renderer.nums[low] = num;
            }
          }
        }
        if (ev.shield) {
          renderer.burst(ev.x, ev.y, 0.95, 3, 4.2, guardColor, 0.18, 0.23, { spark: true, drag: 6 });
        } else if (!ev.burn) {
          const a = Math.atan2(ev.y - world.player.y, ev.x - world.player.x);
          const material = actorMaterial(ev.type);
          const hard = material === "armor" || material === "crystal";
          const strong = ev.crit || ev.heavy;
          const impactColor = hexColor(
            { armor: 0xdec48f, organic: 0x62c478, stone: 0x9c8c78, energy: 0xbe8cff, crystal: 0xb6f2ff }[material] ||
              0xffffff,
          );
          const n = ev.superCrit ? 9 : strong ? 6 : hard ? 3 : 2;
          for (let j = 0; j < n; j++) {
            const angle = ev.crit ? a + (j / n) * TAU : a + (j / Math.max(1, n - 1) - 0.5) * 1.75;
            const length = ev.superCrit ? 1.15 : strong ? 0.78 : hard ? 0.42 : 0.28;
            renderer.line(
              ev.x,
              ev.y,
              ev.x + Math.cos(angle) * length,
              ev.y + Math.sin(angle) * length,
              ev.superCrit ? whiteColor : strong ? goldColor : impactColor,
              ev.superCrit ? 0.19 : strong ? 0.14 : 0.085,
              ev.superCrit ? 0.048 : strong ? 0.036 : 0.026,
              0.68,
            );
          }
          renderer.emit(
            ev.x,
            0.72,
            ev.y,
            0,
            0,
            0,
            strong ? 0.11 : 0.075,
            strong ? 0.68 : 0.4,
            strong ? goldColor : impactColor,
            {
              drag: 0,
            },
          );
          if (strong) {
            renderer.ring(ev.x, ev.y, 0.14, ev.heavy ? 1.05 : 0.84, goldColor, 0.16, 0.08);
            renderer.addShake(0.022 * shakeK);
          }
          renderer.burst(
            ev.x,
            ev.y,
            0.65,
            strong ? 6 : 2,
            hard ? 5.6 : 3.2,
            strong ? goldColor : impactColor,
            0.2,
            0.22,
            {
              spark: hard || strong,
              up: strong ? 2.4 : 1.2,
              drag: 5.5,
            },
          );
        }
        break;
      }
      case "kill": {
        const color = ev.boss
          ? hexColor(bossDefs[ev.type].color)
          : ev.elite
            ? goldColor
            : hexColor(enemyDefs[ev.type].color);
        const scale = ev.boss ? 4 : ev.elite ? 1.8 : Math.max(0.8, ev.r * 1.4);
        const material = actorMaterial(ev.type);
        const hard = material === "armor" || material === "crystal";
        renderer.burst(
          ev.x,
          ev.y,
          0.6,
          Math.round((ev.boss ? 12 : 4) * scale),
          5 * Math.sqrt(scale),
          ev.boss ? color : hexColor(enemySurface(ev.type) === "organic" ? 0x6cd48c : 0xdcc49c),
          ev.boss ? 0.55 : 0.28,
          (ev.boss ? 0.45 : 0.17) * Math.sqrt(scale),
        );
        renderer.burst(
          ev.x,
          ev.y,
          0.6,
          Math.round((hard ? 6 : 3) * scale),
          (hard ? 10 : 4.2) * Math.sqrt(scale),
          hard ? whiteColor : color,
          0.3,
          hard ? 0.18 : 0.13,
          { spark: hard, drag: 5 },
        );
        if (ev.boss) {
          renderer.ring(ev.x, ev.y, 0.2, 1.6 * scale, color, 0.38);
          renderer.emit(ev.x, 0.8, ev.y, 0, 0, 0, 0.14, 2.3 * scale, color, { drag: 0 });
          const identity = BOSS_EFFECTS[ev.type] || { color: 0xffd27a, accent: 0xffffff };
          renderer.bossDeath = {
            type: ev.type,
            x: ev.x,
            y: ev.y,
            face: renderer.bossView ? -renderer.bossView.group.rotation.y : 0,
            t: 0,
            dur: 1.45,
            color: identity.color,
            accent: identity.accent,
            lastPulse: 0,
          };
        } else {
          renderer.ring(ev.x, ev.y, 0.15, 0.95 + ev.r * 1.2, color, 0.22, 0.08);
          renderer.emit(ev.x, 0.65, ev.y, 0, 0, 0, 0.1, 0.8 + scale * 0.52, whiteColor, { drag: 0 });
          if (ev.elite) {
            renderer.ring(ev.x, ev.y, 0.25, 2.35, goldColor, 0.32, 0.12);
            renderer.burst(ev.x, ev.y, 0.8, 10, 6.5, goldColor, 0.38, 0.22, { spark: true, up: 3.2, drag: 3.5 });
          }
          // Family-specific tactile death pops (crystal shatter, spore mist, arcane wisps, ember sparks)
          if (material === "crystal") {
            renderer.burst(ev.x, ev.y, 0.72, 7, 7.2, hexColor(0xcff6ff), 0.42, 0.22, {
              spark: true,
              up: 3.6,
              grav: 7,
              drag: 2.5,
            });
          } else if (material === "energy") {
            renderer.burst(ev.x, ev.y, 0.8, 6, 4.5, hexColor(0xd2b4ff), 0.52, 0.24, { up: 3.4, drag: 2.2 });
            renderer.ring(ev.x, ev.y, 0.22, 1.35 + ev.r, hexColor(0xc090ff), 0.28, 0.06);
          } else if (material === "organic") {
            renderer.burst(ev.x, ev.y, 0.55, 6, 3.8, hexColor(0x7ae8a2), 0.55, 0.24, { up: 2.2, drag: 2.4 });
            renderer.smokeView.emit(ev.x, 0.55, ev.y, 0.65 * scale, 0x4c7c5a, 0.56);
          } else {
            renderer.burst(ev.x, ev.y, 0.65, 5, 6.4, hexColor(FINISH.brass), 0.34, 0.16, {
              spark: true,
              up: 3.8,
              grav: 9,
              drag: 2.8,
            });
            renderer.smokeView.emit(ev.x, 0.6, ev.y, 0.62 * scale, 0x8a9296, 0.52);
          }
        }
        if (ev.type === "mossQueen") {
          for (let j = 0; j < 14; j++)
            renderer.emit(
              ev.x + (Math.random() - 0.5) * 3,
              0.6 + Math.random() * 1.6,
              ev.y + (Math.random() - 0.5) * 3,
              (Math.random() - 0.5) * 0.8,
              0.5 + Math.random() * 0.5,
              (Math.random() - 0.5) * 0.8,
              2.5 + Math.random() * 1.5,
              0.22,
              hexColor(0x46ffc0),
              { drag: 1.2 },
            );
          renderer.ring(ev.x, ev.y, 0.4, 4.5, hexColor(0xd9fff0), 0.5);
        } else if (ev.type === "blossomStag") {
          renderer.burst(ev.x, ev.y, 1.4, 18, 7, hexColor(0xffb8d0), 0.8, 0.26, { up: 3, drag: 2 });
          renderer.burst(ev.x, ev.y, 1.4, 12, 6, hexColor(0xfff2f4), 0.7, 0.22, { up: 3, drag: 2 });
          renderer.ring(ev.x, ev.y, 0.5, 5.2, hexColor(0xff9cc0), 0.42);
        } else if (ev.type === "iceCrystal") {
          renderer.burst(ev.x, ev.y, 1.5, 22, 9, hexColor(0xcff6ff), 0.75, 0.28, { spark: true, up: 4, drag: 2 });
          renderer.ring(ev.x, ev.y, 0.4, 5.4, hexColor(0x7be8ff), 0.48);
        } else if (ev.type === "starHeart") {
          renderer.burst(ev.x, ev.y, 1.8, 20, 8.5, hexColor(0xc27bff), 0.7, 0.3, { spark: true, up: 5, drag: 2 });
          renderer.burst(ev.x, ev.y, 1.8, 12, 6, hexColor(0xff5cab), 0.65, 0.26, { up: 4, drag: 2 });
          renderer.ring(ev.x, ev.y, 0.5, 5.8, hexColor(0xdcb3ff), 0.5);
        } else if (ev.type === "emberKing") {
          renderer.burst(ev.x, ev.y, 1.1, 22, 9, hexColor(0xffa14a), 0.8, 0.34, {
            spark: true,
            up: 7,
            grav: 9,
            drag: 1.5,
          });
          renderer.smokeView.emit(ev.x, 1.1, ev.y, 2.2, 0x3a322d, 0.7);
          renderer.ring(ev.x, ev.y, 0.5, 5.4, hexColor(0xff6b2b), 0.48);
        } else if (ev.type === "sandDragon") {
          renderer.burst(ev.x, ev.y, 1.2, 22, 9.5, hexColor(0xffe08a), 0.7, 0.26, {
            spark: true,
            up: 5,
            grav: 7,
            drag: 2,
          });
          renderer.burst(ev.x, ev.y, 0.5, 14, 6, hexColor(0xd8c8a8), 0.7, 0.32, { up: 3, drag: 3 });
          renderer.ring(ev.x, ev.y, 0.5, 5.4, hexColor(0xffdf88), 0.46);
        }
        const base = hexColor(ev.boss ? bossDefs[ev.type].color : enemyDefs[ev.type].color);
        renderer._dk.copy(base).multiplyScalar(0.55);
        renderer.debrisBurst(
          ev.x,
          ev.y,
          0.6,
          Math.round(Math.min(11, 3 + scale * 3)),
          renderer._dk,
          0.12 + 0.1 * Math.sqrt(scale),
          2.6 + scale * 1.7,
        );
        if (!ev.boss && renderer.corpses.length < 40 && enemyDefs[ev.type]) {
          const kLen = Math.hypot(ev.kx || 0, ev.ky || 0);
          const kScale = kLen > 9 ? 9 / kLen : 1;
          renderer.corpses.push({
            type: ev.type,
            x: ev.x,
            z: ev.y,
            vx: (ev.kx || 0) * kScale * 0.42,
            vz: (ev.ky || 0) * kScale * 0.42,
            r: ev.r / enemyDefs[ev.type].r,
            a: Number.isFinite(ev.face) ? ev.face : Math.random() * TAU,
            spin: (Math.random() < 0.5 ? -1 : 1) * (5.5 + Math.random() * 4),
            t: 0,
            elite: !!ev.elite,
          });
        }
        if (!ev.boss && renderer.maxParticles >= 800) {
          renderer.debrisBurst(ev.x, ev.y, 0.7, ev.elite ? 4 : 2, base, 0.1 + 0.08 * Math.sqrt(scale), 4 + scale * 2);
        }
        if (ev.r >= 0.5 || ev.elite || ev.boss) {
          renderer.attackView.mark(
            ev.x,
            ev.y,
            ev.r * 1.3 + 0.3,
            material === "organic"
              ? MARK_LOOK.slime
              : material === "energy"
                ? MARK_LOOK.rift
                : material === "crystal"
                  ? MARK_LOOK.crack
                  : MARK_LOOK.burn,
          );
        }
        if (ev.boss) renderer.flash(ev.x, ev.y, 2 + scale * 1.6, 0.8 + scale * 0.22, color, 5);
        else renderer.flash(ev.x, ev.y, 0.9 + scale * 0.6, 0.25, hexColor(0xffd4a0), 12);
        renderer.addShake((ev.boss ? 0.9 : ev.elite ? 0.18 : 0.04) * shakeK);
        break;
      }
      case "boom": {
        if (ev.kind === "surge") break;
        // a blast in a bog pool throws a spray of water (and you hear it from there)
        if (world?.arena?.acid?.length && world.arena.inAcid(ev.x, ev.y)) {
          const water = hexColor(0xc4fff0);
          const n = renderer.maxParticles >= 600 ? 18 : 9;
          for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU,
              sp = 1.2 + Math.random() * 2.2;
            renderer.emit(
              ev.x,
              0.1,
              ev.y,
              Math.cos(a) * sp,
              3 + Math.random() * 3,
              Math.sin(a) * sp,
              0.7,
              0.12,
              water,
              {
                grav: 11,
                spark: true,
                drag: 0.6,
              },
            );
          }
          renderer.ring(ev.x, ev.y, 0.3, Math.min(3.2, (ev.r || 1.5) * 1.3), water, 0.5, 0.06);
          soundCue("poolSplash", ev.x, ev.y, Math.min(1, 0.5 + (ev.r || 1.5) * 0.2));
        }
        renderer.engine.stampWake(ev.x, ev.y, Math.min(4.2, ev.r * 1.15), 0.95, 0.45, 0.95, 1.0, 0.72);
        if (renderer.attackView.impact(ev, world, shakeK)) break;
        const color =
          ev.kind === "pop"
            ? hexColor(0xffe066)
            : ev.kind === "blastShot"
              ? hexColor(0xffa458)
              : ev.kind === "emberLauncher"
                ? hexColor(0xff6b3a)
                : ev.kind === "frost" || ev.kind === "glacier" || ev.kind === "frostShatter"
                  ? hexColor(0x9eeeff)
                  : ev.kind === "venomNova"
                    ? hexColor(0x86e69c)
                    : hexColor(0xff5a5a);
        const radius = ev.r;
        renderer.burst(ev.x, ev.y, 0.5, Math.round(8 + radius * 6), radius * 5.4, color, 0.48, 0.54 + radius * 0.12, {
          spark: true,
          up: 2.2,
        });
        renderer.emit(ev.x, 0.6, ev.y, 0, 0, 0, 0.16, radius * 2.5, color, { drag: 0 });
        renderer.emit(ev.x, 0.68, ev.y, 0, 0, 0, 0.09, radius * 1.45, whiteColor, { drag: 0 });
        renderer.ring(ev.x, ev.y, radius * 0.25, radius * 1.08, color, 0.32, 0.12);
        renderer.addShake(
          (ev.kind === "blastShot"
            ? 0.02
            : ev.kind === "rain" || ev.kind === "stomp" || ev.kind === "acornLobber"
              ? 0.25
              : 0.1) * shakeK,
        );
        if (ev.kind !== "blastShot" || Math.random() < 0.3)
          renderer.flash(ev.x, ev.y, radius * 1.6, ev.kind === "blastShot" ? 0.5 : 1.15, color, 4.5);
        if (ev.kind !== "blastShot" && ev.kind !== "pop" && ev.kind !== "frost" && ev.kind !== "glacier")
          renderer.addScorch(ev.x, ev.y, radius * 0.7);
        if (ev.kind === "frost" || ev.kind === "glacier")
          renderer.burst(ev.x, ev.y, 0.2, Math.round(8 + radius * 4), radius * 1.6, whiteColor, 0.6, 0.22, {
            spark: true,
          });
        if (["emberLauncher", "firePot", "acornLobber", "volatile"].includes(ev.kind))
          renderer.debrisBurst(ev.x, ev.y, 0.3, 4, hexColor(0x3a2e28), 0.12, 5);
        break;
      }
      case "chain":
        for (let i = 0; i + 3 < ev.pts.length; i += 2) {
          renderer.line(
            ev.pts[i],
            ev.pts[i + 1],
            ev.pts[i + 2],
            ev.pts[i + 3],
            hexColor(0xffa63c),
            0.26,
            0.19,
            0.64,
            0.24,
          );
          // a white-hot core inside the amber arc, so the jump reads on bright and dark ground alike
          renderer.line(ev.pts[i], ev.pts[i + 1], ev.pts[i + 2], ev.pts[i + 3], whiteColor, 0.2, 0.07, 0.66, 0.24);
        }
        break;
      case "zap":
        renderer.burst(ev.x, ev.y, 0.6, 6, 6, hexColor(0x7ef2ff), 0.25, 0.3, { spark: true });
        break;
      case "freeze":
        renderer.burst(ev.x, ev.y, 0.8, 4, 3, hexColor(0xbef2ff), 0.4, 0.3);
        break;
      case "spark": {
        renderer.burst(
          ev.x,
          ev.y,
          0.7,
          3,
          4,
          hexColor(weaponDefs[ev.w] ? weaponDefs[ev.w].color : 0xffffff),
          0.2,
          0.2,
          {
            spark: true,
          },
        );
        // the cover answers in its own material: copper snaps cyan sparks, ice and crystal shed glinting shards,
        // snow and spores puff, wood and stone chip, braziers spit embers (data/cover-materials.js)
        const hit = ev.wall && world?.arena ? coverHitAt(world.arena, ev.x, ev.y) : null;
        // at most four bursts a frame, so a hail of shots on one wall does not flood the particles
        if (renderer.coverHitT !== renderer.time) {
          renderer.coverHitT = renderer.time;
          renderer.coverHits = 0;
        }
        if (hit && renderer.coverHits++ < 4) {
          const col = hexColor(hit.color);
          const look = DEBRIS_LOOK[hit.debris];
          // fewer bits on weaker devices (the auto low-power steps lower maxParticles)
          const n = renderer.maxParticles >= 600 ? look.n : Math.ceil(look.n / 2);
          for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU,
              sp = look.speed * (0.5 + Math.random() * 0.7);
            renderer.emit(
              ev.x,
              0.55 + Math.random() * 0.4,
              ev.y,
              Math.cos(a) * sp,
              look.up * (0.6 + Math.random() * 0.8),
              Math.sin(a) * sp,
              look.life * (0.7 + Math.random() * 0.6),
              look.size * (0.7 + Math.random() * 0.6),
              col,
              { spark: look.spark, drag: look.drag, grav: look.grav },
            );
          }
        }
        break;
      }
      case "bounce":
        renderer.burst(ev.x, ev.y, 0.7, 3, 5, whiteColor, 0.2, 0.2, { spark: true });
        break;
      case "ping":
        if (ev.resist || ev.shield) {
          if (renderer.time - (renderer.lastResist || 0) > 0.04) {
            renderer.lastResist = renderer.time;
            renderer.burst(ev.x, ev.y, 1, 3, 4, resistColor, 0.16, 0.16, { spark: true, drag: 5 });
            renderer.emit(ev.x, 1, ev.y, 0, 0, 0, 0.12, 0.8, resistColor, { drag: 0 });
            for (let i = 0; i < 6; i++) {
              renderer.line(
                ev.x + Math.cos((i / 6) * TAU) * 0.38,
                ev.y + Math.sin((i / 6) * TAU) * 0.38,
                ev.x + Math.cos(((i + 1) / 6) * TAU) * 0.38,
                ev.y + Math.sin(((i + 1) / 6) * TAU) * 0.38,
                resistColor,
                0.16,
                0.05,
                1,
              );
            }
          }
        } else {
          renderer.burst(ev.x, ev.y, 1.2, 2, 4, hexColor(0x9fb8d8), 0.2, 0.25, { spark: true });
        }
        break;
      case "gadgetReady":
        renderer.ring(world.player.x, world.player.y, 0.3, 1.2, hexColor(0xffba66), 0.3, 0.1);
        renderer.burst(world.player.x, world.player.y, 0.9, 5, 3, hexColor(0xffeec0), 0.35, 0.16, { spark: true });
        break;
      case "gadgetDeny":
        renderer.burst(world.player.x, world.player.y, 0.9, 4, 2.5, resistColor, 0.25, 0.14, { spark: true, drag: 4 });
        break;
      case "novaReady":
        renderer.ring(world.player.x, world.player.y, 0.35, 1.45, hexColor(0x6ee7ff), 0.32, 0.14);
        renderer.burst(world.player.x, world.player.y, 0.9, 6, 3.2, whiteColor, 0.3, 0.15, { up: 3, spark: true });
        break;
      case "shieldUp":
        renderer.ring(world.player.x, world.player.y, 1.1, 0.55, hexColor(0x74f7ff), 0.28, 0.12);
        renderer.burst(world.player.x, world.player.y, 0.9, 6, 2.8, hexColor(0x74f7ff), 0.28, 0.14, {
          spark: true,
          drag: 3,
        });
        break;
      case "barrier":
        renderer.ring(ev.x, ev.y, 0.4, 2.4, goldColor, 0.42, 0.16);
        renderer.burst(ev.x, ev.y, 0.9, 10, 4.5, goldColor, 0.4, 0.2, { up: 3, spark: true, drag: 2 });
        renderer.flash(ev.x, ev.y, 3.5, 1.2, goldColor, 4);
        break;
      case "shortArm":
        renderer.ring(ev.x, ev.y, 0.25, ev.r || 1.4, hexColor(0x56dcff), 0.32);
        renderer.burst(ev.x, ev.y, 0.6, 7, 4, hexColor(0xdaf8ff), 0.28, 0.12, { spark: true, drag: 4 });
        break;
      case "dash": {
        const p = world.player;
        const a = Math.atan2(p.vy, p.vx);
        const copper = hexColor(FINISH.copper);
        const biomeId = world.arena?.biome?.id;
        const wake = BIOME_WAKE_VFX[biomeId] || BIOME_WAKE_VFX.blossomMeadow;
        const onIce = !!p.onIce;
        const inAcid = !!world.arena?.inAcid?.(p.x, p.y);
        const soft = !onIce && !inAcid && (biomeId === "sunDunes" || biomeId === "snowRidge" || biomeId === "mossBog");
        if (onIce) {
          // Solid ice sheet: crisp skate sheen & frost spray, no sunken snow depression
          renderer.engine.stampWake(p.x, p.y, 1.05, 0.65, 0.0, 0.38, 0.4, 0.35);
        } else if (inAcid) {
          // Liquid bog pool: wide expanding splash ripple, no dry mud furrow
          renderer.engine.stampWake(p.x, p.y, 1.35, 0.9, 0.08, 0.96, 0.6, 0.48);
        } else {
          renderer.engine.stampWake(p.x, p.y, soft ? 1.12 : 1.38, 0.95, soft ? 0.94 : 0.32, 0.85, 1.0, 0.55);
          if (soft) {
            // Elongated takeoff scuff furrow carved into sand, snow, or bog mud
            renderer.engine.stampWake(
              p.x - Math.cos(a) * 0.72,
              p.y - Math.sin(a) * 0.72,
              0.78,
              0.85,
              0.9,
              0.5,
              0.45,
              0.22,
            );
          }
        }
        renderer.line(p.x, p.y, p.x - Math.cos(a) * 1.45, p.y - Math.sin(a) * 1.45, whiteColor, 0.2, 0.085, 0.55, 0);
        for (const side of [-1, 1]) {
          const x = p.x - Math.sin(a) * side * 0.32;
          const z = p.y + Math.cos(a) * side * 0.32;
          renderer.line(x, z, x - Math.cos(a) * 1.25, z - Math.sin(a) * 1.25, copper, 0.26, 0.072, 0.28, side * 0.18);
        }
        renderer.ring(
          p.x,
          p.y,
          0.22,
          0.96,
          inAcid ? hexColor(0x58f09c) : onIce ? hexColor(0xdcf6ff) : wake.ring ? wake.color : hexColor(FINISH.brass),
          0.28,
          0.08,
        );
        renderer.burst(
          p.x,
          p.y,
          0.3,
          7,
          3.6,
          inAcid ? hexColor(0x7cf8b4) : onIce ? hexColor(0xe6f8ff) : wake.color,
          wake.life * 0.95,
          wake.size * 1.15,
          {
            spark: onIce || wake.spark,
            up: wake.up,
            grav: wake.grav,
            drag: 3.2,
          },
        );
        break;
      }
      case "step":
      case "land": {
        const biomeId = world.arena?.biome?.id;
        const biomeWake = BIOME_WAKE_VFX[biomeId];
        const look = STEP_LOOK[ev.ground] || biomeWake || STEP_LOOK.flagstone;
        const isPlayerStep = ev.foot != null;
        const face = isPlayerStep ? world.player.face : 0;
        const land = ev.k === "land";
        const side = land || !isPlayerStep ? 0 : ev.foot ? 0.24 : -0.24;
        const fx = ev.x - Math.sin(face) * side;
        const fz = ev.y + Math.cos(face) * side;
        const n = land ? 10 : renderer.maxParticles >= 600 ? 3 : 1;
        if (!land && isPlayerStep && Math.hypot(world.player.vx, world.player.vy) < 1) break;
        const onIce = ev.ground === "ice";
        const inAcid = ev.ground === "acid";
        const soft =
          !onIce &&
          !inAcid &&
          (ev.ground === "sandglass" ||
            ev.ground === "sand" ||
            ev.ground === "frost" ||
            ev.ground === "snow" ||
            ev.ground === "mud");
        if (isPlayerStep || land) {
          const was = renderer.lastStepGround;
          renderer.lastStepGround = ev.ground;
          if (inAcid && (land || was !== "acid")) {
            // stepping or dashing into a bog pool throws up a little crown of water
            const water = hexColor(0xc4fff0);
            const k = land ? 14 : 8;
            for (let i = 0; i < k; i++) {
              const a = Math.random() * TAU,
                sp = 0.8 + Math.random() * (land ? 2.2 : 1.3);
              renderer.emit(
                fx,
                0.08,
                fz,
                Math.cos(a) * sp,
                2.2 + Math.random() * 2.4,
                Math.sin(a) * sp,
                0.55,
                0.09,
                water,
                {
                  grav: 11,
                  spark: true,
                  drag: 0.6,
                },
              );
            }
          } else if (ev.ground === "crust" && Math.random() < 0.35) {
            // the cinder crust cracks under a boot and lets a few embers out
            renderer.emit(
              fx,
              0.08,
              fz,
              (Math.random() - 0.5) * 0.5,
              0.9 + Math.random() * 0.6,
              (Math.random() - 0.5) * 0.5,
              0.9,
              0.07,
              hexColor(0xffa050),
              { spark: true, grav: -0.6, drag: 1.4 },
            );
          } else if (land && ev.ground === "glass") {
            // a dash that lands on the star-glass floor sends a soft glowing ripple through it
            renderer.ring(fx, fz, 0.2, 2.2, hexColor(0xc8a8ff), 0.6, 0.05);
          }
        }
        if (onIce) {
          // Solid ice sheet: crisp skate glint only, never a sunken snow boot-print
          renderer.engine.stampWake(fx, fz, land ? 0.95 : 0.42, land ? 0.65 : 0.4, 0.0, land ? 0.55 : 0.22, 0.35, 0.28);
        } else if (inAcid) {
          // Bog pool: liquid splash ripple ring instead of dry mud footprint
          renderer.engine.stampWake(
            fx,
            fz,
            land ? 1.28 : 0.66,
            land ? 0.92 : 0.72,
            0.06,
            land ? 0.96 : 0.82,
            land ? 0.55 : 0.3,
            land ? 0.52 : 0.38,
          );
          if (land || Math.random() < 0.45) {
            renderer.ring(fx, fz, 0.14, land ? 1.15 : 0.62, hexColor(0x6cf6ae), land ? 0.34 : 0.24, 0.06);
          }
        } else {
          renderer.engine.stampWake(
            fx,
            fz,
            land ? (soft ? 1.18 : 1.12) : soft ? 0.44 : 0.48,
            land ? 0.94 : soft ? 0.88 : 0.42,
            land ? (soft ? 0.98 : 0.34) : soft ? 0.92 : 0.24,
            land ? 0.9 : soft ? 0.55 : 0.32,
            land ? 0.8 : 0.32,
            land ? 0.52 : soft ? 0.18 : 0.22,
          );
          if (land && soft) {
            // Subtle forward skid scuff where the Keeper's boots catch soft sand, snow, or mud after a dash
            const da = Math.atan2(world.player.dashY || Math.sin(face), world.player.dashX || Math.cos(face));
            renderer.engine.stampWake(
              fx - Math.cos(da) * 0.68,
              fz - Math.sin(da) * 0.68,
              0.76,
              0.84,
              0.9,
              0.42,
              0.4,
              0.18,
            );
          }
        }
        for (let i = 0; i < n; i++) {
          const useBiome = !onIce && !inAcid && biomeWake && (i === 0 || land);
          const vfx = useBiome ? biomeWake : look;
          renderer.emit(
            fx + (Math.random() - 0.5) * 0.22,
            0.06,
            fz + (Math.random() - 0.5) * 0.22,
            (Math.random() - 0.5) * (land ? 3.2 : 1.3),
            vfx.up * (0.6 + Math.random() * 0.8) * (land ? 1.6 : 1),
            (Math.random() - 0.5) * (land ? 3.2 : 1.3),
            vfx.life * (0.7 + Math.random() * 0.6),
            vfx.size * (land ? 1.55 : 1),
            vfx.color,
            { drag: 2.4, grav: vfx.grav, spark: vfx.spark },
          );
        }
        if (look.ring || biomeWake?.ring) {
          renderer.ring(fx, fz, 0.1, land ? 1.4 : 0.58, (biomeWake || look).color, land ? 0.3 : 0.22);
        }
        if (land) renderer.addShake(0.05 * shakeK);
        break;
      }
      case "edash": {
        const color = hexColor(enemyDefs[ev.type] ? enemyDefs[ev.type].color : 0xffffff);
        renderer.engine.stampWake(ev.x, ev.y, 1.15, 0.8, 0.65, 0.72, 0.82, 0.4);
        renderer.ring(ev.x, ev.y, 0.2, 1.3, color, 0.25);
        renderer.burst(ev.x, ev.y, 0.5, 8, 6, color, 0.3, 0.25, { spark: true });
        break;
      }
      case "dashPractice":
        renderer.ring(ev.x, ev.y, ev.r * 0.82, ev.r, goldColor, 0.24);
        renderer.burst(ev.x, ev.y, 0.18, 8, 3, goldColor, 0.3, 0.16, { up: 1.2 });
        break;
      case "hurt":
        if (ev.chip) {
          renderer.burst(ev.x, ev.y, 0.22, 3, 2.4, hurtColor, 0.22, 0.13, { spark: true });
          break;
        }
        renderer.addShake(0.35 * shakeK);
        if (renderer.player) renderer.player.hurtFlinchT = 0.22;
        renderer.burst(ev.x, ev.y, 0.7, 10, 6, hurtColor, 0.35, 0.3);
        break;
      case "heal":
        renderer.burst(ev.x, ev.y, 0.5, 8, 2.5, healColor, 0.6, 0.3, { up: 3 });
        break;
      case "revive":
        renderer.ring(ev.x, ev.y, 0.5, 6, healColor, 0.6);
        renderer.burst(ev.x, ev.y, 0.7, 40, 9, healColor, 0.7, 0.45);
        break;
      case "die":
        renderer.burst(ev.x, ev.y, 0.85, 36, 9.5, goldColor, 1.15, 0.36, { up: 4.5, spark: true, drag: 1.6 });
        renderer.burst(ev.x, ev.y, 0.7, 26, 7.5, hurtColor, 0.85, 0.42, { up: 2.5, drag: 2.1 });
        renderer.debrisBurst(ev.x, ev.y, 0.75, 14, hexColor(0xffd27a), 0.14, 6.5);
        renderer.ring(ev.x, ev.y, 0.4, 5.4, hurtColor, 0.55);
        renderer.ring(ev.x, ev.y, 0.2, 3.2, goldColor, 0.48, 0.12);
        renderer.flash(ev.x, ev.y, 6.5, 1.4, goldColor, 3.2);
        renderer.addShake(0.75 * shakeK);
        renderer.addShockwave?.(ev.x, ev.y, 0.01, 7, 0.8);
        break;
      case "spawn": {
        const def = enemyDefs[ev.type];
        const color = ev.elite ? goldColor : hexColor(def ? def.color : 0xffffff);
        const biomePortal = BIOME_PORTAL_ACCENT[world.arena?.biome?.id] || color;
        const size = def ? def.r : 0.6;
        spawnEntrance(renderer, world.arena?.biome?.id, ev.x, ev.y, size);
        if (size < 0.6) {
          renderer.ring(ev.x, ev.y, 0.14, 1.05, color, 0.22);
          renderer.burst(ev.x, ev.y, 0.25, 6, 9, color, 0.45, 0.22, { up: 1 });
        } else if (size >= 0.85) {
          renderer.ring(ev.x, ev.y, 0.3, 2.4, color, 0.55);
          renderer.ring(ev.x, ev.y, 0.2, 1.65, biomePortal, 0.34, 0.08);
          renderer.burst(ev.x, ev.y, 0.5, 10, 3, color, 0.35, 0.45, { up: 2.5 });
          renderer.burst(ev.x, ev.y, 0.4, 5, 3.6, biomePortal, 0.32, 0.22, { spark: true, up: 3.2 });
        } else {
          renderer.ring(ev.x, ev.y, 0.2, 1.4, color, 0.3);
          renderer.burst(ev.x, ev.y, 0.3, 8, 4, color, 0.4, 0.3, { up: 5 });
          renderer.burst(ev.x, ev.y, 0.3, 3, 3.2, biomePortal, 0.28, 0.18, { spark: true, up: 2.8 });
        }
        break;
      }
      case "block": {
        const angle = Math.atan2(ev.y - world.player.y, ev.x - world.player.x) + Math.PI / 2;
        const dx = Math.cos(angle) * 0.34;
        const dz = Math.sin(angle) * 0.34;
        renderer.line(ev.x - dx, ev.y - dz, ev.x + dx, ev.y + dz, guardColor, 0.13, 0.065, 0.92);
        renderer.burst(ev.x, ev.y, 0.9, 3, 5, guardColor, 0.17, 0.18, { spark: true, drag: 6 });
        break;
      }
      case "guardBreak":
        renderer.burst(ev.x, ev.y, 0.9, 22, 8, hexColor(0x5aaaff), 0.45, 0.35, { spark: true });
        renderer.ring(ev.x, ev.y, 0.3, 2.4, hexColor(0x9fd8ff), 0.35);
        renderer.addShake(0.08 * shakeK);
        break;
      case "guardUp":
        renderer.ring(ev.x, ev.y, 2, 0.6, hexColor(0x5aaaff), 0.35);
        break;
      case "shieldPop":
        renderer.burst(ev.x, ev.y, 0.8, 16, 6, hexColor(eliteAffixes.shielded.color), 0.4, 0.3, { spark: true });
        renderer.ring(ev.x, ev.y, 0.3, ev.r * 2.6, hexColor(eliteAffixes.shielded.color), 0.3);
        break;
      case "mutator":
        renderer.ring(ev.x, ev.y, 1, 14, hexColor(0xff5a5a), 0.9);
        renderer.addShake(0.5 * shakeK);
        break;
      case "bossDown":
        renderer.flashT = 0.35 * renderer.motion;
        renderer.addShake(1 * shakeK);
        renderer.addShockwave?.(ev.x, ev.y, 0.014, 14, 0.95);
        renderer.ring(ev.x, ev.y, 1, 16, whiteColor, 0.8);
        break;
      case "wave":
        renderer.wavePulse = 1;
        break;
      case "cleared": {
        const px = world.player.x,
          py = world.player.y;
        const clearCol = ev.flawless ? hexColor(0xfff1a8) : goldColor;
        renderer.wavePulse = 1;
        renderer.ring(px, py, 0.45, ev.boss ? 9.5 : 6.4, clearCol, 0.56);
        renderer.ring(px, py, 0.25, ev.boss ? 5.6 : 3.8, whiteColor, 0.42, 0.14);
        renderer.burst(px, py, 0.75, ev.flawless ? 26 : 18, 6.2, clearCol, 0.8, 0.28, {
          up: 4.8,
          spark: true,
          drag: 1.7,
        });
        renderer.flash(px, py, 4.2, 1.0, clearCol, 5.2);
        break;
      }
      case "victory": {
        const px = world.player.x,
          py = world.player.y;
        renderer.wavePulse = 1;
        renderer.ring(px, py, 0.6, 13.5, goldColor, 0.82);
        renderer.ring(px, py, 0.3, 8.2, hexColor(0xfff4c2), 0.65, 0.18);
        renderer.burst(px, py, 0.9, 42, 8.8, goldColor, 1.15, 0.34, { up: 6.2, spark: true, drag: 1.4 });
        renderer.flash(px, py, 7.0, 1.5, goldColor, 3.6);
        break;
      }
      case "mend": {
        const mend = hexColor(enemyDefs[ev.src || ev.type]?.color || enemyDefs.mossHealer.color);
        if (ev.tx == null) {
          renderer.ring(ev.x, ev.y, 0.5, ev.r || 6, mend, 0.5);
          renderer.burst(ev.x, ev.y, 1, 10, 2, mend, 0.5, 0.15, { up: 2 });
        } else {
          renderer.line(ev.x, ev.y, ev.tx, ev.ty, mend, 0.38, 0.14, 1.35, 0.24);
          renderer.ring(ev.tx, ev.ty, 0.35, 1.5, mend, 0.34);
          renderer.burst(ev.tx, ev.ty, 0.8, 6, 2, mend, 0.4, 0.14, { up: 2 });
        }
        break;
      }
      case "chill":
        renderer.burst(ev.x, ev.y, 0.6, 12, 3, hexColor(0x9eeeff), 0.5, 0.3, { spark: true });
        break;
      case "stun": {
        if (ev.skin === "pollen" || ev.skin === "bramble") {
          // Meadow snags: a soft puff of pollen or a burst of leaves and petals, no electric sparks.
          const tint = hexColor(ev.skin === "pollen" ? 0xffe27a : 0x7cc84e);
          renderer.burst(ev.x, ev.y, 0.6, 14, 3, tint, 0.45, 0.24, { up: 1.6, drag: 2.4 });
          renderer.burst(ev.x, ev.y, 0.6, 6, 2.4, hexColor(0xffb4d0), 0.5, 0.2, { up: 1.2, drag: 2 });
          renderer.flash(ev.x, ev.y, 2.0, 0.6, tint, 6);
          break;
        }
        const arc = hexColor(ev.skin === "riftburst" ? 0xc49bff : 0x8fd0ff);
        renderer.burst(ev.x, ev.y, 0.6, 14, 6, whiteColor, 0.25, 0.22, { spark: true, drag: 2 });
        renderer.burst(ev.x, ev.y, 0.6, 8, 3, arc, 0.4, 0.3, { spark: true, up: 2 });
        renderer.flash(ev.x, ev.y, 2.4, 0.9, arc, 6);
        break;
      }
      case "corrode":
        renderer.burst(ev.x, ev.y, 0.5, 10, 3, CORRODE_COLOR, 0.45, 0.26, { up: 1.8, drag: 2 });
        break;
      case "singe":
        renderer.burst(ev.x, ev.y, 0.55, 10, 3.4, SINGE_COLOR, 0.4, 0.24, { spark: true, up: 2.4, drag: 2 });
        break;
      case "glare":
        renderer.burst(ev.x, ev.y, 0.7, 10, 4.2, GLARE_COLOR, 0.32, 0.24, { spark: true, drag: 2.5 });
        renderer.flash(ev.x, ev.y, 2.2, 0.75, GLARE_COLOR, 8);
        break;
      case "champion":
        renderer.ring(ev.x, ev.y, 0.5, 5, goldColor, 0.6);
        renderer.burst(ev.x, ev.y, 0.5, 30, 7, goldColor, 0.6, 0.45, { up: 4 });
        renderer.addShake(0.25 * shakeK);
        renderer.addShockwave?.(ev.x, ev.y, 0.006, 6, 0.6);
        break;
      case "championDown":
        renderer.ring(ev.x, ev.y, 1, 9, goldColor, 0.6);
        renderer.flash(ev.x, ev.y, 6, 1.4, goldColor, 3);
        break;
      case "lightGot": {
        const light = hexColor(LAND_GOALS[world.goal?.land]?.gather.color ?? 0xffd98a);
        renderer.burst(ev.x, ev.y, 0.9, 14, 3.4, light, 0.5, 0.26, { spark: true, up: 2.6, drag: 1.6 });
        renderer.ring(ev.x, ev.y, 0.3, 1.8, light, 0.4);
        renderer.flash(ev.x, ev.y, 2.4, 0.8, light, 4);
        break;
      }
      case "nestBroken": {
        const light = hexColor(LAND_GOALS[world.goal?.land]?.lamps.color ?? 0xffd98a);
        renderer.burst(ev.x, ev.y, 0.8, 26, 6, light, 0.6, 0.4, { up: 4, drag: 1.4 });
        renderer.ring(ev.x, ev.y, 0.6, 4.6, light, 0.55);
        renderer.flash(ev.x, ev.y, 4, 1.1, light, 3);
        renderer.addShake(0.16 * shakeK);
        break;
      }
      case "forgeGift": {
        const ember = hexColor(0xffb45a);
        renderer.burst(ev.x, ev.y, 0.3, 20, 5, ember, 0.6, 0.4, { up: 5, spark: true, drag: 1 });
        renderer.ring(ev.x, ev.y, 0.3, 1.7, ember, 0.4);
        renderer.flash(ev.x, ev.y, 2.6, 1, ember, 2);
        break;
      }
      case "warp": {
        const color = hexColor(FINISH.lavender);
        const count = ev.who === "player" ? 12 : 5;
        renderer.burst(ev.x, ev.y, 0.6, count, 4, color, 0.4, 0.35, { spark: true });
        renderer.burst(ev.tx, ev.ty, 0.6, count, 4, hexColor(FINISH.jade), 0.4, 0.21, { spark: true });
        if (ev.who === "player") {
          renderer.ring(ev.tx, ev.ty, 0.3, 1.6, hexColor(FINISH.jade), 0.35);
          renderer._portalGlideT = 0.18;
        }
        break;
      }
    }
  }
}
