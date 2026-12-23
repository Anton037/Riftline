import { AMBIENT_POOL_SHARE } from "../data/atmosphere.js";
import { TAU } from "../core/util.js";
import { MARK_LOOK } from "./attacks-view.js";
import { RL_BIOME_TINT } from "./arena-view.js";
import { whiteColor } from "./scene-colors.js";

export function emit(renderer, x, y, z, vx, vy, vz, life, size, color, opts = {}) {
  const parts = renderer.P;
  if (opts.ambient && parts.n >= renderer.maxParticles * AMBIENT_POOL_SHARE) return;
  if (
    parts.n >= renderer.maxParticles ||
    (parts.n > renderer.maxParticles * 0.6 && Math.random() < (parts.n / renderer.maxParticles - 0.6) * 2)
  ) {
    return;
  }
  parts.spawn(
    x,
    y,
    z,
    vx,
    vy,
    vz,
    renderer.time,
    life,
    size,
    color.r,
    color.g,
    color.b,
    opts.drag ?? 2.5,
    opts.grav ?? 0,
    opts.grow || 0,
    opts.spark ? 1 : 0,
    Math.random(),
  );
}

export function burst(renderer, x, z, y, count, speed, color, life = 0.5, size = 0.35, opts = {}) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * TAU;
    const spd = speed * (0.35 + Math.random() * 0.65);
    const vy = opts.up != null ? opts.up : (Math.random() - 0.3) * speed * 0.5;
    renderer.emit(
      x,
      y,
      z,
      Math.cos(angle) * spd,
      vy,
      Math.sin(angle) * spd,
      life * (0.6 + Math.random() * 0.6),
      size * (0.6 + Math.random() * 0.7),
      color,
      opts,
    );
  }
}

export function line(renderer, x1, z1, x2, z2, color, life, width = 0.12, y = 0.7, bend = 0) {
  if (renderer.lines.length <= 120)
    renderer.lines.push({ x1, z1, x2, z2, col: color, life, max: life, w: width, y, bend });
}

// Impact rings say "here"; a crowd of them only hides the fight, so the newest wait until there is room again.
const RING_LIMIT = 14;
export function ring(renderer, x, z, r0, r1, color, life, y = 0.06) {
  if (renderer.rings.length < RING_LIMIT) renderer.rings.push({ x, z, r0, r1, col: color, life, max: life, y });
}

// Screen shake is a "trauma" value (the camera offset grows with its square). Each source may only push it up to a
// ceiling that matches its size: a pack of small hits and kills settles into a light rumble instead of stacking
// into the shake of a boss slam, while big moments (taking a heavy hit, boss down, death) still read clearly.
export const SHAKE_CEILINGS = [
  [0.2, 0.32],
  [0.5, 0.55],
  [Infinity, 0.75],
];
export function addShake(renderer, amount) {
  if (!(amount > 0)) return;
  let ceil = 0.75;
  for (const [upTo, c] of SHAKE_CEILINGS) {
    if (amount < upTo) {
      ceil = c;
      break;
    }
  }
  const next = Math.min(ceil, renderer.shake + amount * renderer.motion);
  if (next > renderer.shake) renderer.shake = next;
}

export function flash(renderer, x, z, radius, intensity, color, decay = 6, y = 1.1, muzzle = false) {
  const flashes = renderer.flashes;
  if (flashes.length < 24) {
    flashes.push({ x, y, z, r: radius, i: intensity, col: color, decay, muzzle });
    return;
  }
  const idx = renderer._flashCursor++ % 24;
  const slot = flashes[idx];
  slot.x = x;
  slot.y = y;
  slot.z = z;
  slot.r = radius;
  slot.i = intensity;
  slot.col = color;
  slot.decay = decay;
  slot.muzzle = muzzle;
}

export function addScorch(renderer, x, z, radius) {
  renderer.attackView.mark(x, z, radius * 1.15, MARK_LOOK.burn);
}

export function debrisBurst(renderer, x, z, y, count, color, size, speed) {
  const tint = renderer.biome && RL_BIOME_TINT[renderer.biome.id];
  const c = renderer._debrisTint.copy(color);
  if (tint) c.lerp(tint, 0.5);
  const ring = renderer.D;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * TAU;
    const spd = speed * (0.4 + Math.random() * 0.8);
    ring.spawn(
      x + Math.cos(angle) * 0.2,
      y,
      z + Math.sin(angle) * 0.2,
      Math.cos(angle) * spd,
      2.2 + Math.random() * speed * 0.8,
      Math.sin(angle) * spd,
      renderer.time,
      1.1 + Math.random() * 0.6,
      size * (0.5 + Math.random() * 0.7),
      c.r,
      c.g,
      c.b,
      (Math.random() - 0.5) * 7,
      (Math.random() - 0.5) * 7,
      (Math.random() - 0.5) * 7,
      Math.random() * TAU,
    );
  }
}

export function drawDebris(renderer) {
  renderer.D.sync(renderer.time);
}

export function drawParticles(renderer) {
  renderer.P.advanceTime(renderer.time);
}

export function drawTransient(renderer, dt) {
  renderer.smokeView.update(dt, renderer.B);
  let keepL = 0;
  for (let i = 0; i < renderer.lines.length; i++) {
    const line = renderer.lines[i];
    line.life -= dt;
    if (line.life <= 0) continue;
    renderer.lines[keepL++] = line;
    const k = Math.max(0, line.life / line.max);
    if (line.bend) {
      let px = line.x1,
        pz = line.z1;
      const dx = line.x2 - line.x1,
        dz = line.z2 - line.z1;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len,
        nz = dx / len;
      for (let s = 1; s <= 4; s++) {
        const frac = s / 4;
        const sweep = Math.sin(frac * Math.PI) * line.bend;
        const qx = line.x1 + dx * frac + nx * sweep;
        const qz = line.z1 + dz * frac + nz * sweep;
        renderer.beams.colC(
          renderer.beams.seg(px, pz, qx, qz, line.y, line.w, line.w * 0.4),
          s % 2 ? line.col : whiteColor,
          k * (s % 2 ? 1.0 : 0.62),
        );
        px = qx;
        pz = qz;
      }
    } else {
      renderer.beams.colC(
        renderer.beams.seg(line.x1, line.z1, line.x2, line.z2, line.y, line.w * k, line.w * k),
        line.col,
        k,
      );
    }
  }
  renderer.lines.length = keepL;

  let keepR = 0;
  for (let i = 0; i < renderer.rings.length; i++) {
    const r = renderer.rings[i];
    r.life -= dt;
    if (r.life <= 0) continue;
    renderer.rings[keepR++] = r;
    const k = Math.max(0, r.life / r.max);
    const radius = r.r1 + (r.r0 - r.r1) * k;
    // small rings keep their body, wide ones are a thin line that fades as it runs out
    const pool = radius > 1 ? renderer.wideRings : renderer.ringPool;
    pool.colC(pool.y(r.x, r.y, r.z, 0, radius), r.col, k * (radius > 1 ? 0.7 : 0.85));
  }
  renderer.rings.length = keepR;
}

export function clearTransient(renderer) {
  renderer._poseWorld = null;
  renderer.bossActor = null;
  renderer.muzzle = 0;
  renderer.lastMuzzleT = 0;
  renderer.P.n = 0;
  renderer.D.clear();
  renderer.nums.length = 0;
  renderer.flashes.length = 0;
  renderer._flashCursor = 0;
  renderer.lines.length = 0;
  renderer.rings.length = 0;
  renderer.corpses.length = 0;
  renderer.bossDeath = null;
  renderer._wyrmTrail = null;
  renderer._wyrmBurrow = 0;
  renderer._portalGlideT = 0;
  renderer._dashPrevX = null;
  renderer._dashPrevZ = null;
  renderer._walkPhase = 0;
  renderer._prevStride = null;
  renderer._backpedal = false;
  renderer.rlAuroraK = 0;
  renderer.rlWarmK = 0;
  renderer.rlDarkK = 0;
  renderer.attackView.clear();
  renderer.smokeView.clear();
  renderer.engine.clearWake();
  renderer.flashT = renderer.biomeFadeT = renderer.kick = renderer.wavePulse = 0;
  if (renderer.grade) {
    renderer.grade.waves.length = 0;
    renderer.grade.waveCount = 0;
    renderer.grade.danger = 0;
  }
}
