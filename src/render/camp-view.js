// Lantern Camp: the home screen is the Keeper's camp in the middle of the last area they reached. A crackling
// campfire, a patched tent, the weapon rack, the tinkering bench (Workshop), the lectern with the Journal, a notice
// board (News), a shelf of specimen jars (Bestiary) and four lantern posts around the edge. The props are baked into
// one static mesh; only the fire, the lantern glass and the soft floor glow move. ui/camp-spots.js puts tappable
// labels over CAMP_SPOTS, and the Bestiary shows one enemy on the Keeper's plinth (specimen).
import { mergeGeometries, plane, lathe } from "../engine/geometry.js";
import { worldMaterial, emissiveMaterial, additiveMaterial, hexColor } from "./materials.js";
import {
  part,
  G_BEV,
  G_BOX,
  G_CYL8,
  G_CYL6,
  G_CONE6,
  G_OCT,
  G_SPH,
  G_LANTERN,
  BRASS,
  IRON,
  PARCHMENT,
  LEATHER,
} from "./models/kit.js";
import { enemyDefs } from "../data/enemies.js";
import { TAU } from "../core/util.js";

const WOOD = 0x8a5a36,
  WOOD_DARK = 0x5e3c24,
  STONE = 0x9c9284,
  CANVAS = 0xd8c49c,
  CANVAS_STRIPE = 0xb5532a,
  CLOTH = 0x3d5f72,
  BOOK = 0x7a2f2a;

// World positions (x, z) of the camp's props around the Keeper at the origin, and where their labels float.
export const CAMP = {
  fire: [2.1, 1.5],
  tent: [-3.3, -2.1],
  rack: [-3.5, 1.4],
  bench: [2.5, -2.7],
  lectern: [-0.5, -3.7],
  board: [4.0, -0.5],
  jars: [-1.5, 3.7],
};
const POSTS = [0.8, 2.4, 3.9, 5.5].map((a) => [Math.cos(a) * 5.4, Math.sin(a) * 5.4]);

// The labels ui/camp-spots.js shows: the screen each one opens, its text and the 3D point it follows
export const CAMP_SPOTS = [
  { id: "workshop", go: "workshop", label: "Workshop", at: [...CAMP.bench, 1.5] },
  { id: "journal", go: "records", label: "Journal", at: [...CAMP.lectern, 1.7] },
  { id: "news", go: "news", label: "News", at: [...CAMP.board, 2.1] },
  { id: "bestiary", go: "bestiary", label: "Bestiary", at: [...CAMP.jars, 1.6] },
  { id: "rack", go: "weapon", label: "Weapons", at: [...CAMP.rack, 1.9] },
];

// daylight areas get softer camp glow, where strong lamp light looks unnatural
const DAY_GLOW = { sunDunes: 0.5, snowRidge: 0.55, blossomMeadow: 0.6 };

const at = (pos, p) => ({ ...p, x: pos[0] + (p.x || 0), z: pos[1] + (p.z || 0) });
// faces a prop toward the Keeper in the middle
const facing = (pos) => Math.atan2(pos[0], pos[1]) + Math.PI;
// rotates an offset (dx, dz) by the prop's facing, so a prop's parts can be laid out as if it faced +z
function local(pos, dx, dz, p) {
  const a = facing(pos),
    c = Math.cos(a),
    s = Math.sin(a);
  return { ...p, x: pos[0] + dx * c + dz * s, z: pos[1] - dx * s + dz * c, ry: (p.ry || 0) + a };
}

function campGeometry() {
  const parts = [];
  const add = (geo, col, p) => parts.push(part(geo, col, p));
  // the campfire: a ring of stones, crossed logs and two log seats
  const F = CAMP.fire;
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    add(
      G_SPH,
      STONE,
      at(F, { x: Math.cos(a) * 0.62, z: Math.sin(a) * 0.62, y: 0.08, sx: 0.3, sy: 0.2, sz: 0.26, ry: a }),
    );
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    add(
      G_CYL6,
      WOOD_DARK,
      at(F, {
        x: Math.cos(a) * 0.16,
        z: Math.sin(a) * 0.16,
        y: 0.16,
        sx: 0.17,
        sy: 0.95,
        sz: 0.17,
        rx: Math.PI / 2 - 0.35,
        ry: a + Math.PI / 2,
      }),
    );
  }
  add(G_CYL8, WOOD, at(F, { x: 1.2, z: 0.6, y: 0.2, sx: 0.36, sy: 1.3, sz: 0.36, rz: Math.PI / 2, ry: 0.5 }));
  add(G_CYL8, WOOD, at(F, { x: -0.6, z: 1.25, y: 0.2, sx: 0.36, sy: 1.2, sz: 0.36, rz: Math.PI / 2, ry: -0.9 }));
  // a kettle on a little tripod over the fire
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU;
    add(
      G_CYL6,
      IRON,
      at(F, {
        x: Math.cos(a) * 0.42,
        z: Math.sin(a) * 0.42,
        y: 0.55,
        sx: 0.04,
        sy: 1.15,
        sz: 0.04,
        rx: Math.sin(a) * 0.36,
        rz: -Math.cos(a) * 0.36,
      }),
    );
  }
  add(G_SPH, IRON, at(F, { y: 1.02, sx: 0.3, sy: 0.24, sz: 0.3 }));

  // the tent: a striped canvas ridge tent, open at the front, with a bedroll and warm light inside
  const T = CAMP.tent,
    lean = 0.567;
  for (const s of [-1, 1]) {
    add(G_BOX, CANVAS, local(T, s * 0.53, 0, { y: 0.83, sx: 0.07, sy: 1.98, sz: 2.1, rz: s * lean }));
    for (const dz of [-0.7, 0, 0.7])
      add(G_BOX, CANVAS_STRIPE, local(T, s * 0.55, dz, { y: 0.84, sx: 0.07, sy: 1.96, sz: 0.24, rz: s * lean }));
    // the door flaps, folded back
    add(G_BOX, 0xe8d8b4, local(T, s * 0.8, 1.02, { y: 0.55, sx: 0.34, sy: 1.05, sz: 0.05, rz: s * lean }));
  }
  add(G_CONE6, 0xa87850, local(T, 0, -0.98, { y: 0.82, sx: 2.1, sy: 1.64, sz: 0.1 }));
  add(G_BOX, 0x8a5f42, local(T, 0, 0, { y: 0.03, sx: 1.7, sy: 0.05, sz: 2.0 }));
  add(G_CYL8, CLOTH, local(T, 0.3, 0.1, { y: 0.2, sx: 0.55, sy: 1.4, sz: 0.3, rx: Math.PI / 2 }));
  add(G_BEV, PARCHMENT, local(T, 0.3, -0.62, { y: 0.32, sx: 0.5, sy: 0.18, sz: 0.3 }));
  for (const dz of [-1.02, 1.06]) add(G_CYL6, WOOD, local(T, 0, dz, { y: 0.98, sx: 0.07, sy: 1.95, sz: 0.07 }));
  add(G_CYL6, WOOD, local(T, 0, 0, { y: 1.7, sx: 0.07, sy: 2.3, sz: 0.07, rx: Math.PI / 2 }));
  add(G_BOX, CANVAS_STRIPE, local(T, 0.16, 1.06, { y: 1.86, sx: 0.3, sy: 0.17, sz: 0.02 }));

  // the weapon rack: two posts, a beam and five staves leaning in it
  const R = CAMP.rack;
  add(G_BEV, WOOD, local(R, -0.8, 0, { y: 0.7, sx: 0.14, sy: 1.4, sz: 0.14 }));
  add(G_BEV, WOOD, local(R, 0.8, 0, { y: 0.7, sx: 0.14, sy: 1.4, sz: 0.14 }));
  add(G_BEV, WOOD, local(R, 0, 0, { y: 1.25, sx: 1.8, sy: 0.12, sz: 0.14 }));
  add(G_BEV, WOOD, local(R, 0, -0.3, { y: 0.06, sx: 1.8, sy: 0.12, sz: 0.5 }));
  const tips = [0x62f2e8, 0xffc05a, 0xc79bff, 0xff7a5a, 0x8ee07a];
  for (let i = 0; i < 5; i++) {
    const dx = -0.6 + i * 0.3;
    add(G_CYL6, LEATHER, local(R, dx, -0.18, { y: 0.72, sx: 0.05, sy: 1.5, sz: 0.05, rx: -0.18 }));
    add(G_OCT, tips[i], local(R, dx, 0.0, { y: 1.5, sx: 0.12, sy: 0.2, sz: 0.12 }));
  }

  // the tinkering bench with an anvil on a stump beside it
  const B = CAMP.bench;
  add(G_BEV, WOOD, local(B, 0, 0, { y: 0.78, sx: 1.6, sy: 0.12, sz: 0.7 }));
  for (const [dx, dz] of [
    [-0.68, -0.26],
    [0.68, -0.26],
    [-0.68, 0.26],
    [0.68, 0.26],
  ])
    add(G_BOX, WOOD_DARK, local(B, dx, dz, { y: 0.38, sx: 0.1, sy: 0.76, sz: 0.1 }));
  add(G_BOX, BRASS, local(B, -0.4, 0, { y: 0.9, sx: 0.36, sy: 0.12, sz: 0.22 }));
  add(G_CYL8, BRASS, local(B, 0.3, -0.1, { y: 0.92, sx: 0.18, sy: 0.16, sz: 0.18 }));
  add(G_OCT, 0x62f2e8, local(B, 0.3, -0.1, { y: 1.06, sx: 0.12, sy: 0.16, sz: 0.12 }));
  add(G_CYL8, WOOD, local(B, 1.25, 0.25, { y: 0.28, sx: 0.55, sy: 0.56, sz: 0.55 }));
  add(G_BEV, IRON, local(B, 1.25, 0.25, { y: 0.66, sx: 0.5, sy: 0.22, sz: 0.24 }));
  add(G_CONE6, IRON, local(B, 1.58, 0.25, { y: 0.7, sx: 0.16, sy: 0.3, sz: 0.16, rz: -Math.PI / 2 }));

  // the lectern with the Journal lying open on it
  const L = CAMP.lectern;
  add(G_CYL8, WOOD_DARK, local(L, 0, 0, { y: 0.05, sx: 0.7, sy: 0.1, sz: 0.7 }));
  add(G_BEV, WOOD, local(L, 0, 0, { y: 0.6, sx: 0.22, sy: 1.1, sz: 0.22 }));
  add(G_BEV, WOOD, local(L, 0, 0, { y: 1.18, sx: 0.8, sy: 0.08, sz: 0.56, rx: 0.32 }));
  add(G_BOX, BOOK, local(L, 0, 0, { y: 1.25, sx: 0.66, sy: 0.05, sz: 0.44, rx: 0.32 }));
  add(G_BOX, PARCHMENT, local(L, -0.16, 0.0, { y: 1.29, sx: 0.3, sy: 0.04, sz: 0.4, rx: 0.32, rz: 0.06 }));
  add(G_BOX, PARCHMENT, local(L, 0.16, 0.0, { y: 1.29, sx: 0.3, sy: 0.04, sz: 0.4, rx: 0.32, rz: -0.06 }));

  // the notice board with pinned notes
  const N = CAMP.board;
  add(G_BEV, WOOD, local(N, -0.62, 0, { y: 0.9, sx: 0.12, sy: 1.8, sz: 0.12 }));
  add(G_BEV, WOOD, local(N, 0.62, 0, { y: 0.9, sx: 0.12, sy: 1.8, sz: 0.12 }));
  add(G_BEV, WOOD_DARK, local(N, 0, 0, { y: 1.3, sx: 1.3, sy: 0.9, sz: 0.08 }));
  add(G_CONE6, WOOD, local(N, 0, 0, { y: 1.95, sx: 1.6, sy: 0.3, sz: 0.4 }));
  for (const [dx, dy, rz] of [
    [-0.3, 1.45, 0.08],
    [0.22, 1.42, -0.1],
    [-0.05, 1.08, 0.04],
    [0.36, 1.05, 0.12],
  ])
    add(G_BOX, PARCHMENT, local(N, dx, 0.06, { y: dy, sx: 0.32, sy: 0.3, sz: 0.02, rz }));

  // the shelf of specimen jars (the Bestiary)
  const J = CAMP.jars;
  add(G_BEV, WOOD, local(J, -0.75, 0, { y: 0.7, sx: 0.12, sy: 1.4, sz: 0.4 }));
  add(G_BEV, WOOD, local(J, 0.75, 0, { y: 0.7, sx: 0.12, sy: 1.4, sz: 0.4 }));
  add(G_BEV, WOOD, local(J, 0, 0, { y: 0.55, sx: 1.6, sy: 0.08, sz: 0.42 }));
  add(G_BEV, WOOD, local(J, 0, 0, { y: 1.12, sx: 1.6, sy: 0.08, sz: 0.42 }));
  add(G_BEV, WOOD, local(J, 0, 0, { y: 1.42, sx: 1.7, sy: 0.08, sz: 0.46 }));
  const lids = [0xb87333, 0x8c6a3a, 0xb87333];
  for (let i = 0; i < 3; i++) {
    add(G_CYL8, lids[i], local(J, -0.48 + i * 0.48, 0, { y: 0.9, sx: 0.22, sy: 0.05, sz: 0.22 }));
    add(G_CYL8, lids[i], local(J, -0.48 + i * 0.48, 0, { y: 1.33, sx: 0.2, sy: 0.05, sz: 0.2 }));
  }

  // lantern posts with a little crossbar for the lantern
  for (const P of POSTS) {
    add(G_CYL6, WOOD_DARK, at(P, { y: 1.1, sx: 0.12, sy: 2.2, sz: 0.12 }));
    add(G_BOX, WOOD_DARK, local(P, 0, 0.22, { y: 2.12, sx: 0.06, sy: 0.06, sz: 0.5 }));
  }
  // a bedroll by the fire
  add(G_CYL8, CLOTH, at(F, { x: 0.9, z: 1.5, y: 0.1, sx: 0.5, sy: 1.5, sz: 0.2, rz: Math.PI / 2, ry: 0.6 }));
  add(G_CYL8, CANVAS, at(F, { x: 1.4, z: 1.95, y: 0.16, sx: 0.32, sy: 0.6, sz: 0.32, rz: Math.PI / 2, ry: 0.6 }));
  return mergeGeometries(parts);
}

const jarGeo = () => mergeGeometries([part(G_CYL8, 0xffffff, { sx: 0.3, sy: 0.36, sz: 0.3 })]);

// one tongue of fire, 1 wide and 1 high from the ground: round at the coals and drawn out to a point
const flameGeo = () =>
  lathe(
    [
      [0.2, 0],
      [0.44, 0.12],
      [0.5, 0.28],
      [0.4, 0.48],
      [0.22, 0.72],
      [0.02, 1],
    ],
    9,
  );

export class CampView {
  constructor(renderer, Pool) {
    this.r = renderer;
    this.camp = new Pool(campGeometry(), worldMaterial({ color: 0xffffff, surface: "wood", vertexColors: true }), 1);
    this.flame = new Pool(flameGeo(), emissiveMaterial({ color: 0xffffff, emissiveIntensity: 1 }), 6);
    this.lamp = new Pool(
      mergeGeometries([part(G_LANTERN, 0xffffff, { sx: 0.3, sy: 0.36, sz: 0.3 })]),
      emissiveMaterial({ color: 0xffd98a, emissiveIntensity: 2.2 }),
      POSTS.length,
    );
    this.jar = new Pool(jarGeo(), emissiveMaterial({ color: 0xffffff, emissiveIntensity: 0.9 }), 6);
    // soft warm pools of light on the ground under the fire and each lantern
    this.glow = new Pool(plane(1, 1, 1, 1).rotateX(-Math.PI / 2), additiveMaterial(0, 0.9, 1), 8);
    this.glow.mesh.renderOrder = 2;
    this.halo = new Pool(plane(1, 1, 1, 1), additiveMaterial(0, 0.9, 1), 8);
    this.halo.mesh.renderOrder = 6;
    this.list = [this.camp, this.flame, this.lamp, this.jar, this.glow, this.halo];
    this.camp.mesh.castShadow = true;
    for (const pool of this.list) renderer.scene.add(pool.mesh);
    this.t = 0;
    this.fireLight = { x: CAMP.fire[0], y: 0.9, z: CAMP.fire[1], r: 3.6, i: 1, col: hexColor(0xffa64a) };
    this.postLights = POSTS.map((P) => {
      const a = facing(P);
      return {
        x: P[0] + Math.sin(a) * 0.4,
        y: 1.7,
        z: P[1] + Math.cos(a) * 0.4,
        r: 1.7,
        i: 0.62,
        col: hexColor(0xffd08a),
      };
    });
    this.specimen = null;
  }

  // The fire's light and the brightest lantern, for render/lighting.js (only on the menu)
  lights(out) {
    if (!this.on) return;
    const t = this.t;
    this.fireLight.i = 1.3 + 0.12 * Math.sin(t * 9.1) + 0.08 * Math.sin(t * 15.7 + 1) + 0.05 * Math.sin(t * 23.3);
    out.push(this.fireLight);
    // the lantern posts: four small warm pools (the menu has the light slots to spare)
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

  draw(dt) {
    const r = this.r;
    this.t += dt;
    const t = this.t,
      power = r.engine.powerLevel || 0;
    this.camp.col(this.camp.y(0, 0, 0, 0, 1), 1, 1, 1);
    // the fire: three flickering tongues of flame and a hot core
    const [fx, fz] = CAMP.fire;
    // deep orange outside, gold in the heart: five tongues of different height, so it never reads as one cone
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
    // embers drifting up and a soft warm pool on the ground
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
        {
          spark: true,
          drag: 0.6,
        },
      );
    if (power < 2 && Math.random() < dt * 2.2) r.smokeView?.emit(fx, 1.4, fz, 0.6, 0x9a8a7a, 0.32);
    const day = DAY_GLOW[r.biome?.id] ?? 1;
    const fk = (1.1 + 0.12 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 15.7)) * day;
    this.glow.colHex(this.glow.y(fx, 0.04, fz, 0, 7, 1, 7), 0xff9a3a, fk);
    this.halo.colHex(this.halo.bb(fx, 0.75, fz, 2.2, r.B), 0xffa64a, 0.5 * fk);
    // lanterns on the posts, swaying a little, each over its own glow pool
    for (let i = 0; i < POSTS.length; i++) {
      const P = POSTS[i],
        a = facing(P),
        lx = P[0] + Math.sin(a) * 0.4,
        lz = P[1] + Math.cos(a) * 0.4;
      this.lamp.col(this.lamp.yr(lx, 1.78, lz, a, 1, 1, 1, Math.sin(t * 1.3 + i) * 0.08, 0), 1, 1, 1);
      const lk = (0.85 + 0.05 * Math.sin(t * 5.3 + i * 1.7)) * day;
      this.glow.colHex(this.glow.y(lx, 0.04, lz, 0, 4.2, 1, 4.2), 0xffd08a, lk);
      this.halo.colHex(this.halo.bb(lx, 1.8, lz, 1.1, r.B), 0xffd08a, 0.42 * lk);
    }
    // the specimen jars glow faintly in the colours of the creatures inside
    const jarCols = [0x8cc6e2, 0x9ee07a, 0xffa860, 0xc79bff, 0xffe08a, 0x7ad8c8];
    const J = CAMP.jars,
      ja = facing(J),
      c = Math.cos(ja),
      s = Math.sin(ja);
    for (let i = 0; i < 6; i++) {
      const dx = -0.48 + (i % 3) * 0.48,
        y = i < 3 ? 0.76 : 1.32 - 0.17;
      const idx = this.jar.y(J[0] + dx * c, y, J[1] - dx * s, ja, 1, i < 3 ? 1 : 0.9, 1);
      this.jar.colHex(idx, jarCols[i], 0.55 + 0.12 * Math.sin(t * 1.7 + i));
    }
    if (this.specimen) this.drawSpecimen();
  }

  // One enemy on the Keeper's plinth for the Bestiary, turning slowly and idling as it does in a fight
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
    r.ringPool.colC(r.ringPool.y(0, 0.05, 0, t * 0.4, 1.7), col, hidden ? 0.25 : 0.6);
  }
}
