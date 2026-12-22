// Small living touches around each arena, all purely cosmetic (Math.random is fine here):
// - a few tiny creatures at the edges that scatter when the player comes close (swallows over Blossom Meadow, snow
//   buntings on Snow Ridge, dragonflies in Moss Bog, star moths in Star Hall, ember moths on Ember Hill and
//   butterflies in Sun Dunes),
// - leaves, petals or ash drifting down through the camera's view, settling on the floor and fading,
// - soft flickering pools of light on the floor under glowing cover (lanterns, crystals, braziers).
// They stay small, natural-coloured and away from the middle of the fight, and switch off at the low-power levels
// in IMMERSION_OFF_AT (data/atmosphere.js) so weak devices keep their frame rate.
import { Geometry, octahedron, plane } from "../engine/geometry.js";
import { worldMaterial, additiveMaterial } from "./materials.js";
import { Color } from "../engine/math.js";
import { TAU } from "../core/util.js";
import { IMMERSION_OFF_AT } from "../data/atmosphere.js";
import { soundCue, setSoundLevel } from "../audio/cues.js";

// A flat leaf / wing outline in the XZ plane, facing up, running along +x from its root at the origin.
function leafShape(root = 0) {
  const outline = [
    [0, 0],
    [0.22, 0.2],
    [0.55, 0.26],
    [0.85, 0.14],
    [1, 0],
    [0.85, -0.14],
    [0.55, -0.26],
    [0.22, -0.2],
  ];
  const pos = [0.5 - root, 0, 0],
    norm = [0, 1, 0],
    uv = [0.5, 0.5],
    idx = [];
  for (const [x, z] of outline) {
    pos.push(x - root, 0, z);
    norm.push(0, 1, 0);
    uv.push(x, z + 0.5);
  }
  for (let i = 0; i < outline.length; i++) idx.push(0, 1 + i, 1 + ((i + 1) % outline.length));
  return new Geometry(pos, norm, uv, idx);
}

// kind: how it moves. n: how many. size: body length in metres. Colours are natural and muted so nothing reads as
// an enemy, a pickup or an attack.
export const CREATURES = {
  blossomMeadow: { kind: "glider", n: 6, size: 0.34, body: 0x2a3150, wing: 0x3e4a74, flap: 7 },
  snowRidge: { kind: "hopper", n: 11, size: 0.25, body: 0x7a5e4a, wing: 0xe6e0d4, flap: 16 },
  mossBog: { kind: "darter", n: 10, size: 0.28, body: 0x248c8a, wing: 0xb8dcf0, flap: 38 },
  starHall: { kind: "flutter", n: 11, size: 0.22, body: 0x4a3e72, wing: 0xd2bcff, flap: 11, trail: 0xc8a8ff },
  emberHill: { kind: "flutter", n: 10, size: 0.22, body: 0x3a2420, wing: 0xe8904a, flap: 12, trail: 0xffa050 },
  sunDunes: { kind: "flutter", n: 11, size: 0.25, body: 0x26302e, wing: [0x3cc8bc, 0xf2c050, 0xf0f0e6], flap: 8 },
};

// fall: metres per second. wind: drift in metres per second. len/wid: leaf size. n: leaves in view at once.
export const FALLING = {
  // blossom petals off the orchard trees
  blossomMeadow: { n: 24, fall: 0.5, wind: [1.0, 0.35], len: 0.12, wid: 0.11, cols: [0xffc8da, 0xfff2f4, 0xffaecb] },
  snowRidge: { n: 11, fall: 0.6, wind: [0.9, 0.3], len: 0.15, wid: 0.11, cols: [0xd9b45a, 0xc79b48, 0xe6cf8a] },
  mossBog: { n: 22, fall: 0.55, wind: [0.3, 0.2], len: 0.17, wid: 0.11, cols: [0x6f9a4a, 0xa8a040, 0xc08a3a] },
  starHall: { n: 16, fall: 0.35, wind: [0.15, -0.1], len: 0.13, wid: 0.12, cols: [0xd8b8ff, 0xffb8e0, 0xfff0c0] },
  emberHill: { n: 19, fall: 0.4, wind: [0.5, -0.3], len: 0.13, wid: 0.12, cols: [0x5a504c, 0x3e3836, 0xa0583a] },
  // dry desert-grass seed husks (the pink petals now belong to Blossom Meadow)
  sunDunes: { n: 16, fall: 0.5, wind: [1.2, 0.35], len: 0.14, wid: 0.07, cols: [0xe8d4a0, 0xd6b47a, 0xf2e4c4] },
};

const FLEE_RADIUS = 3.2;
const tmpCol = new Color();
const BEE_BODY = new Color(0xf2b81e);
const BEE_WING = new Color(0xf4f8ff);

// Ease toward a target, but never faster than maxSpeed (metres per second), so a far new spot is flown to, not jumped.
function approach(c, tx, ty, tz, k, maxSpeed, dt) {
  let mx = (tx - c.x) * k,
    my = (ty - c.y) * k,
    mz = (tz - c.z) * k;
  const len = Math.hypot(mx, my, mz),
    cap = maxSpeed * dt;
  if (len > cap) {
    mx *= cap / len;
    my *= cap / len;
    mz *= cap / len;
  }
  c.x += mx;
  c.y += my;
  c.z += mz;
  return Math.hypot(mx, mz);
}

export class AmbientLifeView {
  constructor(renderer, Pool) {
    this.r = renderer;
    const lit = (doubleSide) => worldMaterial({ color: 0xffffff, surface: "organic", doubleSide });
    this.bodies = new Pool(octahedron(0.5), lit(false), 40);
    this.wings = new Pool(leafShape(0), lit(true), 160);
    this.leaves = new Pool(leafShape(0.5), lit(true), 64);
    this.pools = new Pool(plane(1, 1, 1, 1).rotateX(-Math.PI / 2), additiveMaterial(0, 0.9, 1), 64);
    this.pools.mesh.renderOrder = 2;
    // A soft halo around each light source itself, so it reads as a lamp glowing in the air, not just a lit floor
    this.halos = new Pool(plane(1, 1, 1, 1), additiveMaterial(0, 0.9, 1), 64);
    this.halos.mesh.renderOrder = 6;
    this.list = [this.bodies, this.wings, this.leaves, this.pools, this.halos];
    for (const pool of this.list) renderer.scene.add(pool.mesh);
    this.biomeId = null;
    this.arenaKey = null;
    this.critters = [];
    this.falling = [];
  }

  dispose() {
    for (const pool of this.list) {
      this.r.scene.remove(pool.mesh);
      pool.mesh.dispose?.();
    }
  }

  // A spot in the band just inside the arena wall, at least minFrom away from (fx, fz).
  edgeSpot(W, H, fx = 1e9, fz = 1e9, minFrom = 0) {
    let x = 0,
      z = 0;
    for (let tries = 0; tries < 12; tries++) {
      const side = Math.floor(Math.random() * 4);
      const u = Math.random() * 1.8 - 0.9;
      const inset = 0.6 + Math.random() * 2.0;
      x = side < 2 ? u * (W - 1) : (side === 2 ? -1 : 1) * (W - inset);
      z = side >= 2 ? u * (H - 1) : (side === 0 ? -1 : 1) * (H - inset);
      if (Math.hypot(x - fx, z - fz) >= minFrom) break;
    }
    return [x, z];
  }

  spawnCritters(biomeId, W, H) {
    const spec = CREATURES[biomeId];
    this.critters.length = 0;
    if (!spec) return;
    for (let i = 0; i < spec.n; i++) {
      const [x, z] = this.edgeSpot(W, H);
      const wingHex = Array.isArray(spec.wing) ? spec.wing[i % spec.wing.length] : spec.wing;
      this.critters.push({
        x,
        y: spec.kind === "hopper" ? 0 : spec.kind === "glider" ? 3.4 + Math.random() * 1.2 : 0.6 + Math.random() * 0.8,
        z,
        vx: 0,
        vy: 0,
        vz: 0,
        ax: x,
        az: z,
        heading: Math.random() * TAU,
        ph: Math.random() * TAU,
        timer: Math.random() * 2,
        flee: 0,
        orbit: 3 + Math.random() * 2.5,
        wing: new Color().setHex(wingHex),
      });
    }
  }

  frame(dt, world) {
    const r = this.r;
    for (const pool of this.list) pool.begin();
    const biome = r.biome;
    const power = r.engine.powerLevel || 0;
    if (biome && dt > 0 && dt < 0.25) {
      const W = world?.arena?.W || biome.W || 18;
      const H = world?.arena?.H || biome.H || 18;
      const key = `${biome.id}:${W}:${H}:${world ? "run" : "menu"}`;
      if (key !== this.arenaKey) {
        this.arenaKey = key;
        this.biomeId = biome.id;
        this.spawnCritters(biome.id, W, H);
        this.falling.length = 0;
      }
      const px = world?.player?.alive ? world.player.x : 1e9;
      const pz = world?.player?.alive ? world.player.y : 1e9;
      if (power < IMMERSION_OFF_AT.creatures) this.updateCritters(dt, W, H, px, pz);
      if (power < IMMERSION_OFF_AT.leaves) this.updateFalling(dt, world);
      if (power < IMMERSION_OFF_AT.glowPools) this.drawGlowPools();
      this.updateBreeze(dt, power < IMMERSION_OFF_AT.breeze && biome.id === "blossomMeadow");
      if (world && biome.id === "blossomMeadow" && power < IMMERSION_OFF_AT.bees) this.updateBees(world);
    }
    for (const pool of this.list) pool.end();
  }

  /* Blossom Meadow: a few bees potter round the blossom trees and the hives near the Lantern Keeper, each on its
     own wandering loop (purely cosmetic: tiny, high up in the canopy, and never near the player). */
  updateBees(world) {
    const player = world.player;
    if (!player?.alive) return;
    const t = this.r.time,
      body = this.bodies,
      wings = this.wings;
    let drawn = 0;
    world.arena.obs.forEach((ob, i) => {
      if (drawn >= 12 || (ob.variant !== 0 && ob.variant !== 1)) return;
      if (Math.hypot(ob.x - player.x, ob.y - player.y) > 11) return;
      const hive = ob.variant === 1;
      const count = hive ? 4 : 2;
      const top = hive ? 1.3 : ob.t === "c" ? 2.3 : 2.0;
      for (let k = 0; k < count; k++) {
        const ph = i * 2.1 + k * 1.7;
        const rad = (hive ? 0.55 : 1.0) + 0.35 * Math.sin(t * 0.9 + ph);
        const ang = t * (1.1 + (k % 2) * 0.6) * (k % 2 ? 1 : -1) + ph;
        const x = ob.x + Math.cos(ang) * rad + Math.sin(t * 7.3 + ph) * 0.05,
          z = ob.y + Math.sin(ang) * rad + Math.cos(t * 6.1 + ph) * 0.05,
          y = top + 0.35 * Math.sin(t * 1.7 + ph * 1.3) + Math.sin(t * 9 + ph) * 0.04;
        const heading = ang + (k % 2 ? Math.PI / 2 : -Math.PI / 2);
        body.colC(body.y(x, y, z, heading, 0.1, 0.07, 0.07), BEE_BODY, 1);
        const flap = Math.sin(t * 46 + ph) * 0.5;
        for (const side of [1, -1])
          wings.colC(wings.yr(x, y + 0.03, z, heading + (side * Math.PI) / 2, 0.09, 1, 0.06, flap, 0), BEE_WING, 1);
        drawn++;
      }
    });
  }

  updateCritters(dt, W, H, px, pz) {
    const spec = CREATURES[this.biomeId];
    if (!spec) return;
    const t = this.r.time;
    const body = this.bodies,
      wings = this.wings;
    const bodyCol = tmpCol.setHex(spec.body);
    for (const c of this.critters) {
      const dx = c.x - px,
        dz = c.z - pz;
      const near = Math.hypot(dx, dz);
      if (spec.kind !== "glider" && c.flee <= 0 && near < FLEE_RADIUS) {
        // Startled: burst up and away, then settle at a new spot along the edge far from the player.
        const inv = 1 / Math.max(0.2, near);
        c.flee = 1.4;
        c.vx = dx * inv * 4.2;
        c.vz = dz * inv * 4.2;
        c.vy = 2.2;
        [c.ax, c.az] = this.edgeSpot(W, H, px, pz, 8);
        soundCue("flee", c.x, c.z);
      }
      let airborne = true;
      if (c.flee > 0) {
        c.flee -= dt;
        c.vy -= dt * 1.4;
        c.x += c.vx * dt;
        c.y = Math.min(3.2, Math.max(0.3, c.y + c.vy * dt));
        c.z += c.vz * dt;
        c.heading = Math.atan2(c.vz, c.vx);
      } else if (spec.kind === "glider") {
        // Swallows sweep wide loops high over the court's edge
        const a = t * (3.4 / c.orbit) + c.ph;
        const tx = c.ax + Math.cos(a) * c.orbit,
          tz = c.az + Math.sin(a) * c.orbit;
        c.heading = a + Math.PI / 2;
        c.x = tx;
        c.z = tz;
        c.y += (3.6 + Math.sin(t * 0.4 + c.ph) * 0.6 - c.y) * Math.min(1, dt * 1.5);
      } else if (spec.kind === "hopper") {
        // Buntings hop about in short bursts and peck between hops; after a scare they fly to their new spot.
        const tx = c.ax - c.x,
          tz = c.az - c.z;
        const far = Math.hypot(tx, tz);
        if (far > 1.2) {
          c.x += (tx / far) * 3.2 * dt;
          c.z += (tz / far) * 3.2 * dt;
          c.y += (Math.min(1.6, far * 0.4) - c.y) * Math.min(1, dt * 3);
          c.heading = Math.atan2(tz, tx);
        } else {
          airborne = false;
          c.timer -= dt;
          if (c.timer <= 0) {
            c.timer = 0.5 + Math.random() * 1.3;
            c.hop = 0.28;
            c.heading += (Math.random() - 0.5) * 2.2;
          }
          if (c.hop > 0) {
            c.hop -= dt;
            const k = 1 - c.hop / 0.28;
            c.x += Math.cos(c.heading) * 0.9 * dt;
            c.z += Math.sin(c.heading) * 0.9 * dt;
            c.y = Math.sin(k * Math.PI) * 0.1;
          } else c.y += (0 - c.y) * Math.min(1, dt * 12);
          // Stay near the home spot
          if (Math.hypot(c.x - c.ax, c.z - c.az) > 0.9) c.heading = Math.atan2(c.az - c.z, c.ax - c.x);
        }
      } else if (spec.kind === "darter") {
        // Dragonflies hover, then zip to a new point near their pool or bank
        c.timer -= dt;
        if (c.timer <= 0) {
          c.timer = 1 + Math.random() * 1.8;
          const a = Math.random() * TAU,
            d = Math.random() * 2.4;
          c.tx = c.ax + Math.cos(a) * d;
          c.tz = c.az + Math.sin(a) * d;
          c.ty = 0.45 + Math.random() * 0.5;
        }
        const tx = (c.tx ?? c.x) - c.x,
          tz = (c.tz ?? c.z) - c.z;
        approach(c, c.x + tx, (c.ty ?? 0.6) + Math.sin(t * 9 + c.ph) * 0.01, c.z + tz, Math.min(1, dt * 5), 5, dt);
        if (Math.hypot(tx, tz) > 0.05) c.heading = Math.atan2(tz, tx);
      } else {
        // Butterflies and moths: a lazy wandering loop around their spot with a bobbing flight
        const tx = c.ax + Math.sin(t * 0.45 + c.ph) * 1.4 + Math.sin(t * 1.3 + c.ph * 2) * 0.3;
        const tz = c.az + Math.cos(t * 0.37 + c.ph) * 1.1 + Math.cos(t * 1.1 + c.ph) * 0.3;
        const ty = 0.7 + Math.sin(t * 0.6 + c.ph) * 0.35 + Math.abs(Math.sin(t * 4.2 + c.ph)) * 0.12;
        const ox = c.x,
          oz = c.z;
        if (approach(c, tx, ty, tz, Math.min(1, dt * 2.2), 2.6, dt) > 1e-4) c.heading = Math.atan2(c.z - oz, c.x - ox);
        if (spec.trail && Math.random() < dt * 1.6)
          this.r.emit(c.x, c.y, c.z, 0, 0.12, 0, 0.9, 0.07, tmpCol.setHex(spec.trail), {
            ambient: true,
            spark: true,
            drag: 1,
          });
        bodyCol.setHex(spec.body);
      }

      const s = spec.size;
      body.colC(body.y(c.x, c.y + 0.02, c.z, c.heading, s, s * 0.32, s * 0.32), bodyCol, 1);
      let flap;
      if (!airborne) flap = 0.15 + Math.sin(t * 2 + c.ph) * 0.05;
      else if (spec.kind === "glider")
        flap = Math.sin(t * spec.flap + c.ph) * (Math.sin(t * 0.9 + c.ph) > 0.3 ? 0.55 : 0.08);
      else flap = Math.sin(t * spec.flap + c.ph) * (spec.kind === "darter" ? 0.35 : 0.85);
      const span = s * (spec.kind === "glider" ? 1.5 : spec.kind === "darter" ? 1.1 : 1.3);
      const chord = spec.kind === "flutter" ? 2.2 : 1.1;
      const pairs = spec.kind === "darter" ? [0.18, -0.12] : [0];
      for (const off of pairs) {
        const ox = c.x + Math.cos(c.heading) * s * off,
          oz = c.z + Math.sin(c.heading) * s * off;
        for (const side of [1, -1]) {
          const idx = wings.yr(
            ox,
            c.y + 0.03,
            oz,
            c.heading + (side * Math.PI) / 2,
            span,
            1,
            span * chord * 0.5,
            flap,
            0,
          );
          wings.colC(idx, c.wing, 1);
        }
      }
    }
  }

  updateFalling(dt, world) {
    const r = this.r;
    const spec = FALLING[this.biomeId];
    if (!spec) return;
    const t = r.time;
    const cx = world ? r.camX : 0,
      cz = world ? r.camZ : 0;
    // Keep about spec.n leaves in view: each lives ~ (drop time + 4 s on the ground).
    const height = 6.5;
    const lifeAir = height / spec.fall;
    const rate = spec.n / (lifeAir + 4);
    if (this.falling.length < 64 && Math.random() < rate * dt * (1 + (this.breeze || 0) * 1.5)) {
      this.falling.push({
        x: cx + (Math.random() - 0.5) * 28 - spec.wind[0] * lifeAir * 0.5,
        y: height + Math.random() * 1.5,
        z: cz + (Math.random() - 0.5) * 20 - spec.wind[1] * lifeAir * 0.5,
        yaw: Math.random() * TAU,
        ph: Math.random() * TAU,
        ground: 0,
        col: new Color().setHex(spec.cols[Math.floor(Math.random() * spec.cols.length)]),
        k: 0.8 + Math.random() * 0.4,
      });
    }
    const leaves = this.leaves;
    let w = 0;
    for (const f of this.falling) {
      let pitch,
        roll,
        scale = f.k;
      if (f.y > 0.02) {
        // Tumbling flutter: a side-to-side swing, a slow spin and a slower fall while it lies flat
        const swing = Math.sin(t * 1.7 + f.ph);
        const gust = 1 + (this.breeze || 0) * 2.6;
        f.x += (spec.wind[0] * gust + swing * 0.55) * dt;
        f.z += (spec.wind[1] * gust + Math.cos(t * 1.3 + f.ph) * 0.35) * dt;
        f.y -= spec.fall * (0.65 + 0.35 * Math.abs(swing)) * dt;
        f.yaw += dt * (0.8 + Math.sin(f.ph) * 0.6);
        pitch = Math.sin(t * 2.4 + f.ph) * 0.8;
        roll = Math.cos(t * 1.9 + f.ph) * 0.6;
        if (f.y <= 0.02) f.y = 0.02;
      } else {
        f.ground += dt;
        pitch = 0;
        roll = 0;
        scale *= Math.max(0, 1 - Math.max(0, f.ground - 3) / 1.2);
        if (scale <= 0.01) continue;
      }
      leaves.colC(
        leaves.yr(f.x, f.y, f.z, f.yaw, spec.len * scale * 2.2, 1, spec.wid * scale * 2.2, pitch, roll),
        f.col,
        1,
      );
      this.falling[w++] = f;
    }
    this.falling.length = w;
  }

  /* Blossom Meadow's light weather: now and then a warm breeze rolls across the orchard, the grass bows in waves
     (uBreeze in render/shaders/floor.js), the falling petals blow sideways and the soundscape's breeze swells. */
  updateBreeze(dt, on) {
    const r = this.r;
    // a slow cycle of gusts: about one every 20 s, a few seconds long
    const cyc = (r.time * 0.05) % 1;
    const want = on ? Math.max(0, Math.sin(cyc * Math.PI * 2)) ** 3 : 0;
    this.breeze = (this.breeze || 0) + (want - (this.breeze || 0)) * Math.min(1, dt * 1.2);
    r.arena.uniforms.uBreeze.value = on ? 0.25 + this.breeze * 0.75 : 0;
    setSoundLevel("breeze", this.breeze);
  }

  drawGlowPools() {
    const r = this.r;
    const spots = r.arena.glowSpots;
    if (!spots || !spots.length) return;
    const rise = r.arena.rise ?? 1;
    const t = r.time;
    const pools = this.pools,
      halos = this.halos;
    // Lamps glow brightest in the dark biomes and stay gentle in bright daylight, where strong glow looks unnatural
    const boost =
      this.biomeId === "emberHill" || this.biomeId === "starHall"
        ? 1.15
        : this.biomeId === "sunDunes" || this.biomeId === "snowRidge"
          ? 0.7
          : this.biomeId === "blossomMeadow"
            ? 0.4
            : 1;
    for (const s of spots) {
      tmpCol.setHex(s.hex);
      const warm = tmpCol.r > tmpCol.b;
      // Fire and lantern flames flicker, crystals breathe slowly
      const flicker = warm
        ? 1 + 0.13 * Math.sin(t * 7.3 + s.ph) + 0.08 * Math.sin(t * 12.7 + s.ph * 2)
        : 1 + 0.14 * Math.sin(t * 1.1 + s.ph);
      // Small edge lights get a small pool; lanterns, crystals and braziers on cover light a wide circle
      const size = s.small ? 1.9 : Math.min(7.5, 5 + s.y * 0.9);
      const k = (s.small ? 0.75 : 1.05) * boost * flicker * rise;
      pools.colC(pools.y(s.x, 0.04, s.z, 0, size, 1, size), tmpCol, k);
      // The halo sits a touch above the glowing part, so the part itself stays crisp in front of it
      const haloSize = s.small ? 0.7 : 1.5 + Math.min(0.8, s.y * 0.2);
      halos.colC(halos.bb(s.x, s.y + 0.05, s.z, haloSize * (0.96 + 0.04 * flicker), r.B), tmpCol, 0.42 * k);
    }
  }
}
