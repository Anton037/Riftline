// Lantern Camp: the main menu. The Keeper's camp stands in the middle of the last land they reached, and everything in
// it is something to use: the Lantern Road's gate starts a journey, the rack holds the weapons, five candles set the
// difficulty, and the bench, the Journal, the notice board, the specimen jars and the gramophone open their pages. The
// models are render/models/camp-props.js, the camera is render/menu-camera.js and ui/camp-spots.js lays a real button
// over each prop. The Bestiary shows one creature in the Keeper's place (specimen).
import { mergeGeometries, plane, lathe } from "../engine/geometry.js";
import { worldMaterial, emissiveMaterial, additiveMaterial, hexColor } from "./materials.js";
import { part, G_LANTERN } from "./models/kit.js";
import {
  RACK_PEGS,
  CANDLES,
  JARS,
  gateGeometry,
  signGeometry,
  rackGeometry,
  benchGeometry,
  lecternGeometry,
  boardGeometry,
  shelfGeometry,
  candleGeometry,
  gramophoneGeometry,
  tentGeometry,
  hearthGeometry,
  postGeometry,
  jarGeometry,
} from "./models/camp-props.js";
import { weaponDisplay } from "./models/player.js";
import { weaponDefs, weaponOrder } from "../data/weapons.js";
import { enemyDefs } from "../data/enemies.js";
import { TAU, dampFactor } from "../core/util.js";

// Where each prop stands (x, z), which way it faces (yaw, 0 looks south at the camera) and the box it fills
// (half width, height, half depth) for its button
export const CAMP = {
  gate: { x: 0, z: -4.9, yaw: 0, box: [2.5, 3.9, 0.4], build: gateGeometry, size: 1.16 },
  sign: { x: 3.1, z: -3.7, yaw: -0.12, box: [0.75, 1.85, 0.2], build: signGeometry },
  rack: { x: -4.3, z: -2.9, yaw: 0.34, box: [2.1, 2.9, 0.3], build: rackGeometry },
  bench: { x: 5.0, z: -2.9, yaw: -0.34, box: [1.3, 1.9, 0.5], build: benchGeometry },
  lectern: { x: -2.7, z: 1.5, yaw: 0.2, box: [0.65, 1.6, 0.5], build: lecternGeometry },
  shelf: { x: -5.45, z: 0.75, yaw: 0.42, box: [1.1, 1.95, 0.3], build: shelfGeometry },
  candles: { x: 2.6, z: 1.55, yaw: -0.16, box: [0.95, 1.8, 0.4], build: candleGeometry },
  board: { x: 5.85, z: 0.2, yaw: -0.42, box: [1.05, 2.4, 0.3], build: boardGeometry },
  gramophone: { x: 4.05, z: 3, yaw: -0.3, box: [0.55, 1.85, 0.45], build: gramophoneGeometry, size: 0.88 },
};
const FIRE = [-0.35, 2.75];
const POSTS = [
  [-6.7, -1.2, 0.5],
  [6.9, -1.4, -0.5],
];
// how long each weapon is drawn on the rack, so a short one is not lost beside a spear
const RACK_LENGTH = 1.04;
// what stands between the camera and a close-up steps aside while it is open
const ASIDE = { armory: ["lectern", "shelf"], trial: ["gramophone", "board"], bestiary: ["candles", "lectern"] };

// daylight areas get softer camp glow, where strong lamp light looks unnatural
const DAY_GLOW = { sunDunes: 0.5, snowRidge: 0.55, blossomMeadow: 0.6 };
const JAR_COLORS = [0x8cc6e2, 0x9ee07a, 0xffa860, 0xc79bff, 0xffe08a, 0x7ad8c8];

// A point of a prop (dx to its right as seen from the front, dz towards its front) in the camp
function spotOf(prop, dx, dz, out) {
  const c = Math.cos(prop.yaw),
    s = Math.sin(prop.yaw);
  out.x = prop.x + dx * c + dz * s;
  out.z = prop.z - dx * s + dz * c;
  return out;
}

// The scenery that never moves, as one mesh
function sceneryGeometry() {
  const set = (geo, x, z, yaw) => part(geo, null, { x, z, ry: yaw });
  return mergeGeometries([
    set(tentGeometry(), -7.4, -4.6, 0.6),
    set(hearthGeometry(), FIRE[0], FIRE[1], 0),
    ...POSTS.map(([x, z, yaw]) => set(postGeometry(), x, z, yaw)),
  ]);
}

// one tongue of fire, 1 wide and 1 high from the ground: round at the coals and drawn out to a point
// with three folds that twist upwards like a cut-paper flame, pale at the coals and deeper towards the tip
const flameGeo = () => {
  const geo = lathe(
    [
      [0.16, 0],
      [0.4, 0.08],
      [0.5, 0.2],
      [0.47, 0.34],
      [0.36, 0.5],
      [0.23, 0.68],
      [0.11, 0.84],
      [0.01, 1],
    ],
    18,
  );
  const pos = geo.positions,
    col = new Float32Array(pos.length);
  for (let i = 0; i < pos.length; i += 3) {
    const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]],
      turn = y * 1.7,
      fold = 1 + 0.2 * Math.cos((Math.atan2(z, x) + 0.4) * 3) * Math.min(1, y * 4);
    pos[i] = (x * Math.cos(turn) - z * Math.sin(turn)) * fold + Math.sin(y * 3.4) * 0.09 * y;
    pos[i + 2] = (x * Math.sin(turn) + z * Math.cos(turn)) * fold;
    col[i] = 1.12 - 0.2 * y;
    col[i + 1] = 1.3 - 0.75 * y;
    col[i + 2] = 1.2 - 0.9 * y;
  }
  geo.colors = col;
  geo.computeNormals();
  return geo;
};

const _p = { x: 0, z: 0 };

export class CampView {
  constructor(renderer, Pool) {
    this.r = renderer;
    const lit = () => worldMaterial({ color: 0xffffff, surface: "wood", vertexColors: true });
    this.scenery = new Pool(sceneryGeometry(), lit(), 1);
    this.props = {};
    for (const id in CAMP) this.props[id] = new Pool(CAMP[id].build(), lit(), 1);
    this.weapons = weaponOrder.map((id) => {
      const { body, glow } = weaponDisplay(id, weaponDefs[id].color);
      return {
        body: new Pool(body, worldMaterial({ color: 0xffffff, surface: "armor", vertexColors: true }), 1),
        glow: new Pool(glow, emissiveMaterial({ color: 0xffffff, vertexColors: true, emissiveIntensity: 1.15 }), 1),
      };
    });
    this.flame = new Pool(
      flameGeo(),
      emissiveMaterial({ color: 0xffffff, emissiveIntensity: 1, vertexColors: true }),
      10,
    );
    this.lamp = new Pool(
      mergeGeometries([part(G_LANTERN, 0xffffff, { sx: 0.3, sy: 0.36, sz: 0.3 })]),
      emissiveMaterial({ color: 0xffd98a, emissiveIntensity: 2.2 }),
      POSTS.length + 2,
    );
    this.jar = new Pool(jarGeometry(), emissiveMaterial({ color: 0xffffff, emissiveIntensity: 0.9 }), JARS.length);
    // soft warm pools of light on the ground, and halos that face the camera
    this.glow = new Pool(plane(1, 1, 1, 1).rotateX(-Math.PI / 2), additiveMaterial(0, 0.9, 1), 10);
    this.glow.mesh.renderOrder = 2;
    this.halo = new Pool(plane(1, 1, 1, 1), additiveMaterial(0, 0.9, 1), 16);
    this.halo.mesh.renderOrder = 6;
    this.list = [
      this.scenery,
      ...Object.values(this.props),
      ...this.weapons.flatMap((w) => [w.body, w.glow]),
      this.flame,
      this.lamp,
      this.jar,
      this.glow,
      this.halo,
    ];
    for (const pool of [this.scenery, ...Object.values(this.props)]) pool.mesh.castShadow = true;
    for (const pool of this.list) renderer.scene.add(pool.mesh);
    this.t = 0;
    // what the menu shows (ui/camp-spots.js): the prop, weapon or candle pointed at, the weapon held, the weapons
    // owned, the candles lit and whether a journey is saved
    this.state = { hot: null, press: null, weapon: 0, owned: [], candles: 0, saved: false };
    this.lift = {};
    this.aside = {};
    this.view = "home";
    this.fireLight = { x: FIRE[0], y: 0.9, z: FIRE[1], r: 3.8, i: 1, col: hexColor(0xffa64a) };
    this.gateLight = { x: 0, y: 1.6, z: CAMP.gate.z + 0.5, r: 4.4, i: 1, col: hexColor(0xffd08a) };
    this.candleLight = { x: CAMP.candles.x, y: 1.7, z: CAMP.candles.z + 0.3, r: 1.8, i: 0, col: hexColor(0xffc06a) };
    this.postLights = POSTS.map(([x, z, yaw]) => ({
      x: x + Math.sin(yaw) * 0.45,
      y: 1.7,
      z: z + Math.cos(yaw) * 0.45,
      r: 2,
      i: 0.62,
      col: hexColor(0xffd08a),
    }));
    this.specimen = null;
  }

  // The camp's own lights, for render/lighting.js (only on the menu, which has the light slots to spare)
  lights(out) {
    if (!this.on) return;
    const t = this.t;
    this.fireLight.i = 1.3 + 0.12 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 15.7 + 1) + 0.05 * Math.sin(t * 23.3);
    this.gateLight.i = 1.1 + 0.08 * Math.sin(t * 2.1) + 0.5 * (this.lift.gate || 0);
    this.candleLight.i = this.state.candles * 0.22;
    out.push(this.fireLight, this.gateLight);
    if (this.state.candles) out.push(this.candleLight);
    for (let i = 0; i < this.postLights.length; i++) {
      const l = this.postLights[i];
      l.i = 0.62 + 0.05 * Math.sin(t * 5.3 + i * 1.7);
      out.push(l);
    }
  }

  frame(dt, menu) {
    for (const pool of this.list) pool.begin();
    this.on = !!menu;
    if (menu) this.draw(dt);
    for (const pool of this.list) pool.end();
  }

  // How far a thing is raised by being pointed at, 0 to 1, eased
  raise(id, dt) {
    const goal = this.state.hot === id ? 1 : 0,
      now = this.lift[id] || 0;
    return (this.lift[id] = Math.abs(goal - now) < 0.004 ? goal : now + (goal - now) * dampFactor(12, dt));
  }

  // Eases a prop out of the way of a close-up and back; false while there is nothing left of it to draw
  stepAside(id, dt) {
    const goal = ASIDE[this.view]?.includes(id) ? 1 : 0,
      now = this.aside[id] || 0;
    this.aside[id] = Math.abs(goal - now) < 0.02 ? goal : now + (goal - now) * dampFactor(9, dt);
    return this.aside[id] < 1;
  }

  draw(dt) {
    this.t += dt;
    const day = DAY_GLOW[this.r.biome?.id] ?? 1;
    this.scenery.col(this.scenery.y(0, 0, 0, 0, 1), 1, 1, 1);
    for (const id in CAMP) {
      if (id === "sign" && !this.state.saved) continue;
      if (!this.stepAside(id, dt)) continue;
      this.drawProp(id, CAMP[id], this.raise(id, dt), day);
    }
    this.drawWeapons(dt);
    this.drawFire(dt, day);
    this.drawGate(dt, day);
    if (!this.aside.candles) this.drawCandles(dt);
    if (!this.aside.shelf) this.drawJars();
    this.drawPosts(day);
    if (this.specimen) this.drawSpecimen();
  }

  // The prop pointed at lifts off the ground a little and warms up, over a ring of lantern light
  drawProp(id, prop, up, day) {
    const pool = this.props[id],
      bright = 1 + 0.32 * up,
      size = (prop.size || 1) * (1 + 0.035 * up) * (1 - (this.aside[id] || 0));
    pool.col(pool.y(prop.x, 0.07 * up, prop.z, -prop.yaw, size), bright, bright * 0.97, bright * 0.9);
    if (up > 0.02) {
      const wide = prop.box[0] * 2 + 1.6;
      this.glow.colHex(this.glow.y(prop.x, 0.045, prop.z + 0.2, 0, wide, 1, wide * 0.7), 0xffc870, 1.1 * up * day);
    }
  }

  drawWeapons(dt) {
    const rack = CAMP.rack,
      t = this.t,
      state = this.state;
    for (let i = 0; i < this.weapons.length; i++) {
      const { body, glow } = this.weapons[i],
        def = weaponDefs[weaponOrder[i]],
        up = this.raise("weapon:" + i, dt),
        held = state.weapon === i,
        // a weapon not bought yet hangs in the shade: still easy to recognise, but plainly not yours
        k = state.owned[i] ? 1 + 0.3 * up : 0.42 + 0.2 * up,
        size = (RACK_LENGTH / (def.muzzle[0] + 0.25)) * (1 + 0.1 * up + (held ? 0.05 : 0));
      const [px, py] = RACK_PEGS[i];
      spotOf(rack, px - def.muzzle[0] * 0.42 * size, 0.2 + 0.12 * up, _p);
      const y = py + (this.lift.rack || 0) * 0.07 + (held ? 0.03 * Math.sin(t * 2.2) : 0);
      body.col(body.yr(_p.x, y, _p.z, -rack.yaw, size, size, size, 0.06, 0.35), k, k, k);
      glow.col(glow.yr(_p.x, y, _p.z, -rack.yaw, size, size, size, 0.06, 0.35), k, k, k);
      if (held) {
        spotOf(rack, px, 0.12, _p);
        this.halo.colHex(this.halo.bb(_p.x, y, _p.z, 1.5, this.r.B), def.color, 0.55 + 0.1 * Math.sin(t * 2.2));
      }
    }
  }

  // The fire: five tongues of different height, deep orange outside and gold in the heart
  drawFire(dt, day) {
    const r = this.r,
      t = this.t,
      [fx, fz] = FIRE,
      power = r.engine.powerLevel || 0;
    const tongues = [
      [0, -0.06, 0.62, 1.1, 0xe8501a],
      [0.2, 0.06, 0.42, 0.78, 0xf0661e],
      [-0.2, 0.04, 0.44, 0.86, 0xec5a1c],
      [0.05, 0.16, 0.38, 0.66, 0xffa032],
      [-0.06, 0.22, 0.24, 0.42, 0xffdc82],
    ];
    for (let i = 0; i < tongues.length; i++) {
      const [dx, dz, w, h, col] = tongues[i];
      const k = 1 + 0.16 * Math.sin(t * (7 + i * 2.3) + i * 1.7) + 0.08 * Math.sin(t * 19 + i * 2);
      const idx = this.flame.yr(
        fx + dx,
        0.14,
        fz + dz,
        t * (0.8 + i * 0.3),
        w * (2 - k),
        h * k,
        w * (2 - k),
        Math.sin(t * 3.1 + i) * 0.14,
        0,
      );
      this.flame.colHex(idx, col, 1);
    }
    if (Math.random() < dt * (power >= 2 ? 6 : 14))
      r.emit(
        fx + (Math.random() - 0.5) * 0.3,
        0.6,
        fz + (Math.random() - 0.5) * 0.3,
        (Math.random() - 0.5) * 0.5,
        1.4 + Math.random(),
        (Math.random() - 0.5) * 0.5,
        1.6,
        0.06,
        0xffb04a,
        { spark: true, drag: 0.6 },
      );
    const fk = (1.1 + 0.12 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 15.7)) * day;
    this.glow.colHex(this.glow.y(fx, 0.04, fz, 0, 7, 1, 7), 0xff9a3a, fk);
    this.halo.colHex(this.halo.bb(fx, 0.75, fz, 2.2, r.B), 0xffa64a, 0.5 * fk);
  }

  // The gate is a doorway full of lantern light: a veil of it between the posts, a pool on the road before it, and
  // motes that drift through towards the camp
  drawGate(dt, day) {
    const g = CAMP.gate,
      t = this.t,
      up = this.lift.gate || 0,
      k = (0.8 + 0.08 * Math.sin(t * 1.9) + 0.5 * up) * (0.55 + 0.45 * day);
    this.halo.colHex(this.halo.bb(g.x, 1.6, g.z - 0.1, 5.2, this.r.B), 0xffa64a, 1.1 * k);
    this.halo.colHex(this.halo.bb(g.x, 1.5, g.z + 0.05, 3.6, this.r.B), 0xffd890, 1.5 * k);
    this.glow.colHex(this.glow.y(g.x, 0.05, g.z + 1.6, 0, 3.4, 1, 4.6), 0xffc870, 0.9 * k);
    for (const s of [-1, 1]) {
      this.lamp.col(
        this.lamp.yr(g.x + s * 2.16, 2.82, g.z, 0, 1.3, 1.3, 1.3, Math.sin(t * 1.4 + s) * 0.07, 0),
        1,
        1,
        1,
      );
      this.halo.colHex(this.halo.bb(g.x + s * 2.16, 3, g.z, 1.3, this.r.B), 0xffd08a, 0.45 * day);
    }
    if (Math.random() < dt * (3 + 8 * up))
      this.r.emit(
        g.x + (Math.random() - 0.5) * 1.8,
        0.3 + Math.random() * 1.6,
        g.z + 0.2,
        (Math.random() - 0.5) * 0.3,
        0.15 + Math.random() * 0.3,
        0.7 + Math.random() * 0.6,
        2.2,
        0.06,
        0xffdf9a,
        { spark: true, drag: 0.5 },
      );
  }

  // One candle burns for each level of difficulty; the one pointed at shows a small flame of its own
  drawCandles(dt) {
    const stone = CAMP.candles,
      t = this.t;
    for (let i = 0; i < CANDLES.length; i++) {
      const up = this.raise("candle:" + (i + 1), dt),
        lit = i < this.state.candles;
      if (!lit && up < 0.05) continue;
      const [x, , h] = CANDLES[i];
      spotOf(stone, x, 0.08, _p);
      const y = 0.9 + h + (this.lift.candles || 0) * 0.07,
        k = (lit ? 1 : 0.45 * up) * (1 + 0.12 * Math.sin(t * (9 + i) + i * 2)) * (1 + 0.25 * up);
      this.flame.colHex(
        this.flame.yr(_p.x, y, _p.z, t, 0.15 * k, 0.36 * k, 0.15 * k, Math.sin(t * 4 + i) * 0.1, 0),
        0xffb650,
        1.1,
      );
      this.halo.colHex(this.halo.bb(_p.x, y + 0.14, _p.z, 0.8 * k, this.r.B), 0xff9a4a, lit ? 0.6 : 0.3);
    }
  }

  // the specimen jars glow faintly in the colours of the creatures inside
  drawJars() {
    const shelf = CAMP.shelf,
      up = this.lift.shelf || 0;
    for (let i = 0; i < JARS.length; i++) {
      const [x, y] = JARS[i];
      spotOf(shelf, x, 0.04, _p);
      const idx = this.jar.y(_p.x, y + 0.07 * up, _p.z, -shelf.yaw, 1);
      this.jar.colHex(idx, JAR_COLORS[i], 0.55 + 0.35 * up + 0.12 * Math.sin(this.t * 1.7 + i));
    }
  }

  // lanterns on the posts, swaying a little, each over its own pool of light
  drawPosts(day) {
    const t = this.t;
    for (let i = 0; i < POSTS.length; i++) {
      const { x, z } = this.postLights[i],
        k = (0.85 + 0.05 * Math.sin(t * 5.3 + i * 1.7)) * day;
      this.lamp.col(this.lamp.yr(x, 1.76, z, 0, 1, 1, 1, Math.sin(t * 1.3 + i) * 0.08, 0), 1, 1, 1);
      this.glow.colHex(this.glow.y(x, 0.04, z, 0, 4.2, 1, 4.2), 0xffd08a, k);
      this.halo.colHex(this.halo.bb(x, 1.85, z, 1.1, this.r.B), 0xffd08a, 0.42 * k);
    }
  }

  // The eight corners of what a button covers: a prop, one weapon on the rack ("weapon:2") or one candle ("candle:3")
  corners(id, out) {
    const [kind, n] = id.split(":");
    let prop = CAMP[kind],
      dx = 0,
      dz = 0,
      y0 = 0,
      box;
    if (kind === "weapon") {
      prop = CAMP.rack;
      [dx, y0] = RACK_PEGS[n];
      dz = 0.15;
      y0 -= 0.32;
      box = [0.6, 0.64, 0.05];
    } else if (kind === "candle") {
      prop = CAMP.candles;
      const [x, , h] = CANDLES[n - 1];
      dx = x;
      y0 = 0.72;
      box = [0.165, h + 0.6, 0.05];
    } else box = prop.box;
    let i = 0;
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        for (const sy of [0, 1]) {
          const p = (out[i++] ||= { x: 0, y: 0, z: 0 });
          spotOf(prop, dx + sx * box[0], dz + sz * box[2], p);
          p.y = y0 + sy * box[1];
        }
    return out;
  }

  // One enemy in the Keeper's place for the Bestiary, turning slowly and idling as it does in a fight
  drawSpecimen() {
    const r = this.r,
      { type, hidden } = this.specimen,
      pools = r.enemyPools[type],
      def = enemyDefs[type];
    if (!pools || !def) return;
    const t = this.t,
      // small creatures are shown larger so each fills the plinth
      size = Math.min(2.4, 1.05 / Math.max(0.3, def.r)),
      gait = t * 3.4,
      packed = Math.round((((gait % TAU) + TAU) % TAU) * 1000) + 0.35,
      angle = -t * 0.45 + 0.6,
      // a creature not met yet is only a dark shape
      k = hidden ? 0.06 : 1,
      col = pools.color,
      glow = hidden ? 0.05 : 1.1;
    pools.body.push(0, 0, 0, size, size, angle, 0, 0, packed, k, k, k, 0, 0);
    pools.glow.push(0, 0, 0, size, size, angle, 0, 0, packed, col.r * glow, col.g * glow, col.b * glow, 0, 0);
    r.wideRings.colC(r.wideRings.y(0, 0.05, 0, t * 0.4, 1.7), col, hidden ? 0.25 : 0.6);
  }
}
