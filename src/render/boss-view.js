import { particleCount } from "./particle-count.js";
import { clamp, easeOutBack, dampFactor, angleDiff } from "../core/util.js";
import { hexColor } from "./materials.js";
import { buildBossModel } from "./models.js";
import { bossDefs } from "../data/enemies.js";
import { BOSS_CHARGES } from "../data/boss-charges.js";
import { BOSS_EFFECTS } from "../data/combat-effects.js";
import { Vec3 } from "../engine/math.js";
import { whiteColor } from "./scene-colors.js";

const exhaustPosition = new Vec3();
const TAIL_SAMPLES = 48;

export function drawBoss(renderer, dt, world, boss) {
  if (!boss) {
    if (renderer.bossDeath && renderer.bossView && renderer.bossView.id === renderer.bossDeath.type) {
      const bd = renderer.bossDeath;
      bd.t += dt;
      const k = clamp(bd.t / bd.dur, 0, 1);
      const view = renderer.bossView;
      const group = view.group;
      if (k >= 1) {
        renderer.ring(bd.x, bd.y, 0.5, 9.5, hexColor(bd.accent), 0.55);
        renderer.burst(bd.x, bd.y, 1.4, 28, 10, hexColor(bd.color), 0.85, 0.34, {
          spark: true,
          up: 6,
          grav: 8,
          drag: 1.5,
        });
        renderer.bossDeath = null;
        group.visible = false;
        return;
      }
      group.visible = true;
      const shudder = (1 - k * 0.65) * 0.22;
      const collapse = Math.max(0, (k - 0.25) / 0.75);
      const ease = collapse * collapse;
      group.position.set(bd.x + Math.sin(bd.t * 58) * shudder, -1.15 * ease, bd.y + Math.cos(bd.t * 49) * shudder);
      group.rotation.order = "YZX";
      group.rotation.set(ease * 0.65, -bd.face + ease * 0.35, -ease * 0.85);
      group.scale.setScalar(Math.max(0.05, 1 - ease * 0.62));
      const pulseCol = hexColor(bd.accent);
      const glowPulse = 0.65 + Math.sin(bd.t * 36) * 0.35;
      for (const { mat } of view.emissions) {
        mat.emissive.copy(pulseCol).multiplyScalar(glowPulse * (0.4 + k * 0.7));
      }
      const fade = Math.max(0, 1 - ease * 1.15);
      if (group.userData.fadeMats) {
        for (const mat of group.userData.fadeMats) {
          const eff = fade * (mat.userData?.opacity ?? 1);
          mat.opacity = eff;
          mat.transparent = eff < 0.999;
          mat.depthWrite = eff >= 0.999;
        }
      }
      view.glowMat.opacity = fade;
      view.glowMat.emissiveIntensity = 1.8 + glowPulse * 0.8;
      if (bd.t - bd.lastPulse >= 0.24) {
        bd.lastPulse = bd.t;
        renderer.ring(bd.x, bd.y, 0.4, 4.8 + k * 4.5, pulseCol, 0.42);
        renderer.burst(bd.x, bd.y, 1.0 + Math.random() * 1.2, 10, 6.5, hexColor(bd.color), 0.6, 0.24, {
          spark: true,
          up: 4.5,
          drag: 2,
        });
      }
      return;
    }
    if (renderer.bossView) renderer.bossView.group.visible = false;
    renderer._wyrmTrail = null;
    renderer._wyrmBurrow = 0;
    return;
  }
  renderer.bossDeath = null;
  if (!renderer.bossView || renderer.bossView.id !== boss.type) {
    if (renderer.bossView) {
      renderer.scene.remove(renderer.bossView.group);
      renderer.bossView.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    const model = buildBossModel(boss.type, bossDefs[boss.type].color);
    model.id = boss.type;
    renderer.bossView = model;
    renderer._wyrmTrail = null;
    renderer._wyrmBurrow = 0;
    renderer.scene.add(model.group);
  }
  const view = renderer.bossView;
  const group = view.group;
  const time = renderer.time;
  if (renderer.bossActor !== boss) {
    renderer.bossActor = boss;
    view.resetPose();
    renderer._wyrmTrail = null;
    renderer._wyrmBurrow = 0;
  }
  group.visible = true;
  let grow = boss.spawnT > 0 ? clamp(1 - boss.spawnT / 1.2, 0, 1) : 1;
  if (renderer.focus) grow = Math.max(grow, clamp((renderer.focusK - 0.15) / 0.45, 0, 1));
  const scale = easeOutBack(grow);
  const walking = boss.st === "walk";
  const rushing = boss.st === "charge" && boss.sub === 1;
  const diveTarget = boss.type === "sandDragon" && boss.diveT > 0 ? 1 : 0;
  renderer._wyrmBurrow = (renderer._wyrmBurrow || 0) + (diveTarget - (renderer._wyrmBurrow || 0)) * dampFactor(9, dt);
  const burrow = boss.type === "sandDragon" ? renderer._wyrmBurrow : 0;
  const lift =
    (boss.type === "iceCrystal" || boss.type === "sandDragon"
      ? (1 + Math.sin(time * 1.6)) * 0.09
      : boss.type === "mossQueen"
        ? Math.abs(Math.sin(time * 2.2)) * 0.08
        : walking
          ? Math.abs(Math.sin(time * 6.5)) * 0.09
          : 0) -
    burrow * 1.62;
  const divePitch = boss.type === "sandDragon" ? (diveTarget - burrow) * 0.55 : 0;
  const pitch = (rushing ? -0.14 : walking ? -0.04 : 0) - divePitch;
  const roll =
    boss.type === "blossomStag" || boss.type === "emberKing"
      ? Math.sin(time * (rushing ? 14 : 6.5)) * (rushing ? 0.06 : walking ? 0.035 : 0)
      : 0;
  group.position.set(boss.x, lift, boss.y);
  group.scale.setScalar(Math.max(0.01, scale));
  if (group.userData.tail) {
    const cf = Math.cos(boss.face);
    const sf = Math.sin(boss.face);
    const trail = (renderer._wyrmTrail ||= {
      samples: Array.from({ length: TAIL_SAMPLES }, () => ({ x: Infinity, z: Infinity })),
      head: 0,
    });
    const headPt = trail.samples[trail.head];
    const moved = Math.hypot(boss.x - headPt.x, boss.y - headPt.z);
    if (moved > 8) {
      // A new boss or a teleport starts with a straight tail behind the head.
      trail.head = 0;
      for (let i = 0; i < TAIL_SAMPLES; i++) {
        trail.samples[i].x = boss.x - cf * i * 0.22;
        trail.samples[i].z = boss.y - sf * i * 0.22;
      }
    } else if (moved >= 0.18) {
      trail.head = (trail.head + TAIL_SAMPLES - 1) % TAIL_SAMPLES;
      trail.samples[trail.head].x = boss.x;
      trail.samples[trail.head].z = boss.y;
    }

    // Tail segments are ordered nearest to farthest, so the path needs one traversal.
    let sample = 0;
    let acc = 0;
    let ax = boss.x;
    let az = boss.y;
    let next = trail.samples[trail.head];
    let length = Math.hypot(next.x - ax, next.z - az);
    for (const seg of group.userData.tail) {
      const wantDist = seg.i * 0.88;
      while (sample < TAIL_SAMPLES - 1 && acc + length < wantDist) {
        acc += length;
        ax = next.x;
        az = next.z;
        sample++;
        next = trail.samples[(trail.head + sample) % TAIL_SAMPLES];
        length = Math.hypot(next.x - ax, next.z - az);
      }
      let sx = boss.x - cf * wantDist;
      let sz = boss.y - sf * wantDist;
      let sFace = boss.face;
      if (acc + length >= wantDist && length > 1e-4) {
        const frac = (wantDist - acc) / length;
        sx = ax + (next.x - ax) * frac;
        sz = az + (next.z - az) * frac;
        sFace = Math.atan2(az - next.z, ax - next.x);
      }
      const dx = sx - boss.x,
        dz = sz - boss.y;
      const localX = dx * cf + dz * sf;
      const localZ = -dx * sf + dz * cf;
      const slither = Math.sin(time * 5.2 + seg.i * 1.1) * (0.06 + seg.i * 0.035);
      seg.m.position.x = localX;
      seg.m.position.z = localZ + slither;
      seg.m.position.y = (seg.baseY ?? 0.92 - seg.i * 0.05) + Math.sin(time * 4.4 + seg.i * 0.8) * 0.06;
      seg.m.rotation.y = -angleDiff(boss.face, sFace) + Math.cos(time * 5.2 + seg.i * 1.1) * 0.08;
    }
  }
  group.rotation.order = "YZX";
  group.rotation.set(roll, -boss.face, pitch);
  for (const part of view.spin) {
    part.m.rotation[part.ax] += part.v * dt * (boss.enraged ? 1.8 : 1);
    if (boss.type === "starHeart") part.m.position.y = 2.4 + Math.sin(time * 1.5) * 0.15;
  }
  view.updatePose?.(boss, time, dt);
  const flash = boss.flash;
  const identity = BOSS_EFFECTS[boss.type];
  const pulse = clamp(flash * 0.25 + (boss.charging ? 0.06 : 0), 0, 1);
  const accent = hexColor(identity.accent);
  for (const { mat, idle } of view.emissions) {
    mat.emissive.copy(idle).lerp(accent, pulse);
  }
  view.glowMat.color.setHex(boss.shielded ? 0xffffff : boss.enraged ? identity.accent : identity.color);
  view.glowMat.emissiveIntensity = boss.enraged ? 1.48 + Math.sin(time * 8) * 0.16 : 1.22;
  if (view.overdriveMat) {
    view.overdriveMat.color.setHex(identity.accent);
    view.overdriveMat.emissiveIntensity = 1.52 + Math.sin(time * 9) * 0.22;
  }
  const alpha = boss.ghost ? 0.14 : 1;
  const dive = diveTarget;
  const fade = alpha * (1 - burrow * 0.52);
  if (group.userData.fadeMats) {
    for (const mat of group.userData.fadeMats) {
      const eff = fade * (mat.userData?.opacity ?? 1);
      mat.opacity = eff;
      mat.transparent = eff < 0.999;
      mat.depthWrite = eff >= 0.999;
    }
  }
  view.glowMat.opacity = boss.ghost ? 0.18 : 1 - burrow * 0.52;
  const glowSize = boss.r * 5 * scale;
  renderer.sprites.colHex(
    renderer.sprites.yr(boss.x, 0.032, boss.y, 0, glowSize, glowSize, 1, 0, -Math.PI / 2),
    boss.enraged ? identity.accent : identity.color,
    0.12 * (1 - burrow * 0.7),
  );
  if (boss.shielded)
    renderer.wideRings.colC(renderer.wideRings.y(boss.x, 0.1, boss.y, time, boss.r * 1.6), whiteColor, 0.85);

  if (boss.type === "iceCrystal" && !boss.ghost && Math.random() < dt * 18)
    renderer.emit(
      boss.x + (Math.random() - 0.5) * 2.6,
      1 + Math.random() * 2.4,
      boss.y + (Math.random() - 0.5) * 2.6,
      (Math.random() - 0.5) * 0.6,
      -0.5 - Math.random() * 0.6,
      (Math.random() - 0.5) * 0.6,
      1.1,
      0.3,
      hexColor(0xbef2ff),
      { drag: 0.5 },
    );
  if (boss.type === "sandDragon" && (dive || burrow > 0.15)) {
    renderer.engine.stampWake(boss.x, boss.y, 2.2, 0.9, 0.72, 0.65, 0.85, 0.6);
    const count = particleCount(42, dt);
    for (let i = 0; i < count; i++) {
      renderer.emit(
        boss.x + (Math.random() - 0.5) * 3.2,
        0.25 + Math.random() * 0.6,
        boss.y + (Math.random() - 0.5) * 3.2,
        (Math.random() - 0.5) * 3.2,
        2.2 + Math.random() * 2.6,
        (Math.random() - 0.5) * 3.2,
        0.75,
        0.34,
        hexColor(0xe6cf9a),
        { drag: 1.4, grav: 7.5 },
      );
    }
    if (Math.random() < dt * 12) {
      renderer.smokeView.emit(boss.x, 0.35, boss.y, 1.4, 0xd4b684, 0.58);
    }
  }
  const charge = BOSS_CHARGES[boss.type];
  if (charge && boss.st === "charge" && boss.t2 > 0 && boss.sub === 0) {
    const rage = boss.enraged ? 1 : 0;
    const reach = world.arena.rayLen(boss.x, boss.y, boss.ta, charge.speed[rage] * charge.duration + boss.r);
    if (reach > 0)
      renderer.chargeLine(boss.x, boss.y, boss.ta, reach, boss.r * 2, clamp(boss.subT / charge.windup[rage], 0, 1));
  }
  if (boss.type === "blossomStag" && rushing && Math.random() < dt * 22) {
    const backward = boss.face + Math.PI;
    renderer.emit(
      boss.x + Math.cos(backward) * 1.16,
      0.21,
      boss.y + Math.sin(backward) * 1.16,
      Math.cos(backward) * 2.1,
      0.8 + Math.random(),
      Math.sin(backward) * 2.1,
      0.43,
      0.14,
      hexColor(identity.accent),
      { drag: 2, grav: 3 },
    );
  }
  if (boss.type === "mossQueen" && Math.random() < dt * 10)
    renderer.emit(
      boss.x + (Math.random() - 0.5) * 2.4,
      1.2 + Math.random() * 1.6,
      boss.y + (Math.random() - 0.5) * 2.4,
      (Math.random() - 0.5) * 0.5,
      0.4 + Math.random() * 0.5,
      (Math.random() - 0.5) * 0.5,
      1.2,
      0.16,
      hexColor(0x52ff9b),
      { drag: 1.2 },
    );
  if (boss.type === "starHeart" && Math.random() < dt * 14)
    renderer.emit(
      boss.x + (Math.random() - 0.5) * 2.6,
      1.2 + Math.random() * 2.2,
      boss.y + (Math.random() - 0.5) * 2.6,
      (Math.random() - 0.5) * 0.8,
      0.6 + Math.random() * 0.8,
      (Math.random() - 0.5) * 0.8,
      0.85,
      0.18,
      hexColor(Math.random() < 0.5 ? 0xb56cff : 0xff5cab),
      { spark: true, drag: 1.2 },
    );
  const exhaust = view.pose.exhaust;
  if (exhaust && boss.spawnT <= 0 && Math.random() < dt * (rushing || boss.enraged ? 18 : 8)) {
    const { x, y, z } = exhaust.getWorldPosition(exhaustPosition);
    renderer.emit(
      x,
      y,
      z,
      (Math.random() - 0.5) * 0.9,
      1.2 + Math.random() * 1.6,
      (Math.random() - 0.5) * 0.9,
      0.55,
      0.16,
      hexColor(0xff9a42),
      { spark: true, drag: 1.5 },
    );
    if (rushing || Math.random() < 0.35) renderer.smokeView.emit(x, y, z, 0.58, 0x7d625d, 0.46);
  }
}
