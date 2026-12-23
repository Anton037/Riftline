// The wayside visitors in the arena (core/wayside.js): a tinker's cart with a lantern, a little wishing shrine with a
// glowing crystal, and a floating lantern sprite. Each stands in a warm pool of light with a slow golden ring on the
// ground, so they read from across the arena; the light itself is added in render/lighting.js.
import { mergeGeometries, torus } from "../engine/geometry.js";
import { worldMaterial, emissiveMaterial } from "./materials.js";
import {
  part,
  G_BEV,
  G_BOX,
  G_CYL8,
  G_CONE6,
  G_OCT,
  G_SPH,
  G_DOME,
  G_LANTERN,
  BRASS,
  IVORY,
  LEATHER,
  PARCHMENT,
  IRON,
} from "./models/kit.js";
import { LAND_GOALS, LIGHT_SECS, LIGHT_RADIUS } from "../data/road.js";

const LAMP_HEX = Object.fromEntries(Object.entries(LAND_GOALS).map(([land, g]) => [land, g.lamps.color]));
const LAMP_COLORS = Object.fromEntries(
  Object.entries(LAMP_HEX).map(([land, hex]) => [
    land,
    { r: ((hex >> 16) & 255) / 255, g: ((hex >> 8) & 255) / 255, b: (hex & 255) / 255 },
  ]),
);
const WOOD = 0x8a5a36;
const STONE = 0xa89c8a;
const CANVAS = 0xd9c39a;

function cartGeometry() {
  const wheel = torus(0.42, 0.07, 5, 14);
  return mergeGeometries([
    // the bed, its sides and the arched canvas roof
    part(G_BEV, WOOD, { y: 0.62, sx: 1.7, sy: 0.18, sz: 1.0 }),
    part(G_BEV, WOOD, { y: 0.86, z: 0.48, sx: 1.7, sy: 0.32, sz: 0.06 }),
    part(G_BEV, WOOD, { y: 0.86, z: -0.48, sx: 1.7, sy: 0.32, sz: 0.06 }),
    part(G_DOME, CANVAS, { y: 0.98, rz: 0, sx: 1.7, sy: 0.9, sz: 1.02 }),
    part(wheel, LEATHER, { x: -0.5, y: 0.42, z: 0.56 }),
    part(wheel, LEATHER, { x: 0.5, y: 0.42, z: 0.56 }),
    part(wheel, LEATHER, { x: -0.5, y: 0.42, z: -0.56 }),
    part(wheel, LEATHER, { x: 0.5, y: 0.42, z: -0.56 }),
    part(G_CYL8, IRON, { x: 0, y: 0.42, rx: Math.PI / 2, sx: 0.06, sy: 1.2, sz: 0.06 }),
    // shafts, a hanging lantern pole and a few trinkets dangling from the roof edge
    part(G_BOX, WOOD, { x: 1.25, y: 0.55, z: 0.3, sx: 0.9, sy: 0.05, sz: 0.05 }),
    part(G_BOX, WOOD, { x: 1.25, y: 0.55, z: -0.3, sx: 0.9, sy: 0.05, sz: 0.05 }),
    part(G_CYL8, WOOD, { x: -0.95, y: 1.4, sx: 0.06, sy: 1.6, sz: 0.06 }),
    part(G_BOX, WOOD, { x: -0.82, y: 2.16, sx: 0.32, sy: 0.05, sz: 0.05 }),
    part(G_OCT, BRASS, { x: 0.3, y: 1.0, z: 0.56, sx: 0.12, sy: 0.18, sz: 0.12 }),
    part(G_SPH, 0x8cc6e2, { x: 0.0, y: 0.96, z: 0.57, sx: 0.12, sy: 0.12, sz: 0.12 }),
    part(G_OCT, 0xe58fb0, { x: -0.3, y: 1.02, z: 0.56, sx: 0.12, sy: 0.18, sz: 0.12 }),
  ]);
}

function shrineGeometry() {
  return mergeGeometries([
    part(G_CYL8, STONE, { y: 0.1, sx: 1.5, sy: 0.2, sz: 1.5 }),
    part(G_BEV, STONE, { y: 0.32, sx: 1.1, sy: 0.24, sz: 1.1 }),
    part(G_BEV, STONE, { x: -0.38, y: 1.0, sx: 0.18, sy: 1.2, sz: 0.18 }),
    part(G_BEV, STONE, { x: 0.38, y: 1.0, sx: 0.18, sy: 1.2, sz: 0.18 }),
    part(G_CONE6, 0x7d6a58, { y: 1.86, sx: 1.5, sy: 0.6, sz: 1.2 }),
    part(G_CYL8, BRASS, { y: 0.5, sx: 0.36, sy: 0.08, sz: 0.36 }),
    part(G_CYL8, PARCHMENT, { x: 0.26, y: 1.6, sx: 0.04, sy: 0.3, sz: 0.04 }),
    part(G_CYL8, PARCHMENT, { x: -0.26, y: 1.55, sx: 0.04, sy: 0.24, sz: 0.04 }),
  ]);
}

// a land goal's lantern post: a stone foot, a wooden post and a crook the lantern hangs from
function postGeometry() {
  return mergeGeometries([
    part(G_CYL8, STONE, { y: 0.12, sx: 0.7, sy: 0.24, sz: 0.7 }),
    part(G_CYL8, WOOD, { y: 1.1, sx: 0.12, sy: 2.0, sz: 0.12 }),
    part(G_BOX, WOOD, { x: 0.28, y: 2.06, sx: 0.62, sy: 0.07, sz: 0.07 }),
    part(G_CYL8, IRON, { x: 0.52, y: 1.94, sx: 0.03, sy: 0.22, sz: 0.03 }),
  ]);
}

function lanternGeometry() {
  return mergeGeometries([part(G_LANTERN, IVORY, { sx: 0.36, sy: 0.4, sz: 0.36 })]);
}

// A lost light swells as it appears and gutters before it drifts off: 0 to 1
const lightGlow = (light) => Math.min(1, light.t / 0.35, (LIGHT_SECS - light.t) / 1.6);

export class WaysideView {
  constructor(renderer, Pool) {
    this.r = renderer;
    const lit = (surface) => worldMaterial({ color: 0xffffff, surface, vertexColors: true });
    this.cart = new Pool(cartGeometry(), lit("wood"), 1);
    this.shrine = new Pool(shrineGeometry(), lit("stone"), 1);
    this.lamp = new Pool(lanternGeometry(), emissiveMaterial({ color: 0xffd98a, emissiveIntensity: 1.25 }), 5);
    this.post = new Pool(postGeometry(), lit("wood"), 3);
    // the glowing crystal of the shrine and the body of the sprite
    this.glow = new Pool(G_OCT, emissiveMaterial({ color: 0xffffff, emissiveIntensity: 1.3 }), 8);
    this.list = [this.cart, this.shrine, this.lamp, this.glow, this.post];
    for (const pool of this.list) {
      pool.mesh.castShadow = true;
      renderer.scene.add(pool.mesh);
    }
    this.t = 0;
    this.light = { x: 0, y: 1.6, z: 0, r: 2.7, i: 0.9, col: { r: 1, g: 0.82, b: 0.5 } };
    this.lampLights = [0, 1, 2].map(() => ({ x: 0, y: 1.9, z: 0, r: 3, i: 0.9, col: { r: 1, g: 0.8, b: 0.45 } }));
  }

  // The lit lanterns and the lost lights of a land goal (core/goals.js), for render/lighting.js
  goalLights(world, out) {
    const goal = world?.state === "fight" || world?.state === "cleared" ? world.goal : null;
    if (!goal) return;
    const col = LAMP_COLORS[goal.land] || this.light.col;
    goal.lights?.forEach((light, i) => {
      if (i >= this.lampLights.length) return;
      const l = this.lampLights[i];
      l.x = light.x;
      l.y = 1.3;
      l.z = light.y;
      l.r = 2.4;
      l.i = 0.8 * lightGlow(light);
      l.col = col;
      out.push(l);
    });
    goal.lamps.forEach((lamp, i) => {
      if (i >= this.lampLights.length || lamp.p <= 0.05) return;
      const l = this.lampLights[i];
      l.x = lamp.x + 0.6;
      l.y = 2.1;
      l.z = lamp.y;
      l.r = 2.4 + 3.2 * lamp.p;
      l.i = (lamp.lit ? 1.35 : 0.55 * lamp.p) * (0.94 + 0.06 * Math.sin(this.t * 6.1 + i));
      l.col = col;
      out.push(l);
    });
  }

  // The visitor's warm light, for render/lighting.js (null when nobody waits)
  lightFor(world) {
    const w = world?.state === "wayside" ? world.wayside : null;
    if (!w) return null;
    const l = this.light;
    l.x = w.x;
    l.z = w.y;
    l.y = w.kind === "sprite" ? 1.4 : 1.8;
    l.i = 0.95 + 0.08 * Math.sin(this.t * 7.3) + 0.05 * Math.sin(this.t * 13.1);
    l.r = 2.7;
    return l;
  }

  frame(dt, world) {
    for (const pool of this.list) pool.begin();
    this.drawGoal(dt, world);
    this.riftMotes(dt, world);
    const w = world?.state === "wayside" ? world.wayside : null;
    if (w) {
      this.t += dt;
      const r = this.r,
        t = this.t,
        // rises out of the ground over the first moment so the visitor arrives rather than pops in
        rise = Math.min(1, world.stateT / 0.6),
        ease = 1 - (1 - rise) ** 3,
        face = Math.atan2(world.player.y - w.y, world.player.x - w.x);
      if (w.kind === "tinker") {
        this.cart.col(this.cart.y(w.x, (ease - 1) * 1.2, w.y, -face + Math.PI / 2, 1), 1, 1, 1);
        const lx = w.x + Math.cos(face + Math.PI / 2) * -0.82,
          lz = w.y + Math.sin(face + Math.PI / 2) * -0.82;
        this.lamp.col(this.lamp.y(lx, 1.86 + Math.sin(t * 2) * 0.03, lz, t * 0.4, ease), 1, 1, 1);
      } else if (w.kind === "shrine") {
        this.shrine.col(this.shrine.y(w.x, (ease - 1) * 1.2, w.y, -face + Math.PI / 2, 1), 1, 1, 1);
        const idx = this.glow.yr(w.x, 1.08 + Math.sin(t * 1.6) * 0.06, w.y, t * 0.9, 0.34, 0.5, 0.34, 0, 0);
        this.glow.colHex(idx, 0xa8e8ff, 1.2 * ease);
      } else {
        const bob = Math.sin(t * 2.2) * 0.18;
        const idx = this.glow.yr(w.x, 1.5 + bob, w.y, t * 1.4, 0.9 * ease, 1.1 * ease, 0.9 * ease, 0, 0);
        this.glow.colHex(idx, 0xffd27a, 1.5);
        // three little motes circle the sprite like moths round a lamp
        for (let k = 0; k < 3; k++) {
          const a = t * 1.7 + (k * Math.PI * 2) / 3,
            m = this.glow.yr(
              w.x + Math.cos(a) * 0.9,
              1.4 + bob + Math.sin(t * 3 + k) * 0.25,
              w.y + Math.sin(a) * 0.9,
              a,
              0.22 * ease,
              0.22 * ease,
              0.22 * ease,
              0,
              0,
            );
          this.glow.colHex(m, 0xfff0c0, 1.3);
        }
        this.lamp.col(this.lamp.y(w.x, 0.55 + bob * 0.6, w.y, -t, 0.9 * ease), 1, 1, 1);
        if (Math.random() < dt * 14)
          r.emit(
            w.x,
            1.3 + bob,
            w.y,
            (Math.random() - 0.5) * 0.6,
            0.5,
            (Math.random() - 0.5) * 0.6,
            1.1,
            0.07,
            0xffd98a,
            {
              spark: true,
              drag: 1.4,
            },
          );
      }
      // a slow golden ring on the ground and a soft halo, brighter while the Keeper is near
      const near = Math.hypot(world.player.x - w.x, world.player.y - w.y);
      const pull = Math.max(0, 1 - near / 7);
      r.wideRings.colHex(
        r.wideRings.y(w.x, 0.05, w.y, t * 0.5, 1.6 + Math.sin(t * 2) * 0.08),
        0xffcf7a,
        0.5 + 0.4 * pull,
      );
      r.wideRings.colHex(r.wideRings.y(w.x, 0.05, w.y, -t * 0.3, 2.3), 0xffcf7a, 0.18 + 0.2 * pull);
      if (Math.random() < dt * 5)
        r.emit(
          w.x + (Math.random() - 0.5) * 2.4,
          0.2,
          w.y + (Math.random() - 0.5) * 2.4,
          0,
          0.7,
          0,
          1.4,
          0.06,
          0xffe2a0,
          {
            spark: true,
            drag: 0.8,
          },
        );
    }
    for (const pool of this.list) pool.end();
  }

  // A torn rift (data/road.js) shows in the land: violet rift-light motes drift up from the ground, more of them the
  // wider it is open, and thick in a rift tear
  riftMotes(dt, world) {
    if (!world || (world.state !== "fight" && world.state !== "cleared")) return;
    const rate = Math.max(0, world.rift - 2) * 3 + (world.stopKind === "rift" ? 9 : 0);
    if (!rate || !this.r.motion) return;
    let n = rate * dt;
    while (n > 0) {
      if (n < 1 && Math.random() > n) break;
      n--;
      const a = Math.random() * Math.PI * 2,
        d = 2 + Math.random() * 9;
      this.r.emit(
        world.player.x + Math.cos(a) * d,
        0.15,
        world.player.y + Math.sin(a) * d,
        (Math.random() - 0.5) * 0.3,
        0.55 + Math.random() * 0.5,
        (Math.random() - 0.5) * 0.3,
        2.2,
        0.07,
        Math.random() < 0.3 ? 0xd8c2ff : 0x9a6fd8,
        { spark: true, drag: 0.4 },
      );
    }
  }

  // Lost lights to run down: a bright drop of light that bobs and trails motes, over a ring as wide as its reach. The
  // ring closes in as the light's time runs out.
  drawLights(dt, goal) {
    const r = this.r,
      t = this.t,
      hex = LAND_GOALS[goal.land].gather.color;
    for (const light of goal.lights) {
      const k = lightGlow(light),
        phase = light.id * 9,
        y = 1.05 + Math.sin(t * 2.6 + phase) * 0.2,
        x = light.x + Math.sin(t * 1.3 + phase) * 0.18,
        z = light.y + Math.cos(t * 1.1 + phase) * 0.18,
        pulse = 1 + 0.1 * Math.sin(t * 7 + phase);
      this.glow.colHex(
        this.glow.yr(x, y, z, t * 1.8, 0.5 * k * pulse, 0.72 * k * pulse, 0.5 * k * pulse, 0, 0),
        hex,
        1.7,
      );
      r.discs.colHex(r.discs.y(light.x, 0.04, light.y, 0, 1.9 * k), hex, 0.36);
      r.wideRings.colHex(
        r.wideRings.y(light.x, 0.05, light.y, t * 0.6, LIGHT_RADIUS * (1.15 - (0.75 * light.t) / LIGHT_SECS)),
        hex,
        0.8 * k,
      );
      if (Math.random() < dt * 12)
        r.emit(x, y, z, (Math.random() - 0.5) * 0.5, 0.5, (Math.random() - 0.5) * 0.5, 0.9, 0.08, hex, {
          spark: true,
          drag: 1.2,
        });
    }
  }

  // A nest to break: a slow double ring on the ground sets it apart from its living kin
  drawNests(goal) {
    const r = this.r,
      t = this.t,
      hex = LAMP_HEX[goal.land];
    for (const nest of goal.nests) {
      if (nest.broken) continue;
      const pulse = 0.5 + 0.5 * Math.sin(t * 3 + nest.x);
      r.wideRings.colHex(r.wideRings.y(nest.x, 0.05, nest.y, t * 0.4, 1.95), hex, 0.7);
      r.wideRings.colHex(
        r.wideRings.y(nest.x, 0.05, nest.y, -t * 0.3, 2.3 + 0.25 * pulse),
        hex,
        0.35 * (1 - pulse) + 0.1,
      );
    }
  }

  // A lantern goal: three posts with dark lanterns that warm up while the Keeper stands close, a ring on the ground
  // that fills with the light, and a burst of sparks when one catches
  drawGoal(dt, world) {
    const goal = world?.state === "fight" || world?.state === "cleared" ? world.goal : null;
    if (!goal) return;
    this.t += dt;
    if (goal.lights) this.drawLights(dt, goal);
    if (goal.nests) this.drawNests(goal);
    const r = this.r,
      t = this.t,
      hex = LAMP_HEX[goal.land] || 0xffd98a;
    for (const lamp of goal.lamps) {
      this.post.col(this.post.y(lamp.x, 0, lamp.y, 0, 1.15), 1, 1, 1);
      const glow = lamp.lit ? 1 : 0.12 + 0.88 * lamp.p;
      const sway = Math.sin(t * 1.7 + lamp.x) * 0.05;
      const lx = lamp.x + 0.6,
        ly = 1.84 + sway;
      const li = this.lamp.y(lx, ly, lamp.y, t * 0.3, 1.35);
      this.lamp.col(li, 0.3 + 0.7 * glow, 0.28 + 0.66 * glow, 0.26 + 0.54 * glow);
      // the flame inside: a soft orb that grows with the light, and a warm pool on the ground once lit
      if (glow > 0.15) {
        const pulse = 1 + 0.06 * Math.sin(t * 5 + lamp.y);
        const orb = this.glow.yr(
          lx,
          ly + 0.25,
          lamp.y,
          t,
          0.48 * glow * pulse,
          0.6 * glow * pulse,
          0.48 * glow * pulse,
          0,
          0,
        );
        this.glow.colHex(orb, hex, 1.1 + 0.7 * glow);
      }
      if (lamp.lit)
        r.discs.colHex(r.discs.y(lamp.x, 0.04, lamp.y, 0, 2.6), hex, 0.32 + 0.05 * Math.sin(t * 3 + lamp.x));
      // the light ring: dim while dark, gathering in as it fills, bright once lit
      const near = Math.hypot(world.player.x - lamp.x, world.player.y - lamp.y) < 1.9;
      r.wideRings.colHex(r.wideRings.y(lamp.x, 0.05, lamp.y, t * 0.4, 1.9), hex, lamp.lit ? 0.7 : near ? 0.55 : 0.3);
      if (!lamp.lit && lamp.p > 0)
        r.wideRings.colHex(r.wideRings.y(lamp.x, 0.06, lamp.y, -t, 0.3 + 1.6 * lamp.p), hex, 0.85);
      if ((lamp.lit || (near && lamp.p > 0)) && Math.random() < dt * (lamp.lit ? 5 : 14))
        r.emit(lx, ly + 0.2, lamp.y, (Math.random() - 0.5) * 0.5, 0.7, (Math.random() - 0.5) * 0.5, 1.3, 0.08, hex, {
          spark: true,
          drag: 1.2,
        });
    }
  }
}
