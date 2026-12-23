// The things standing in Lantern Camp (render/camp-view.js). Every prop is built around its own foot, facing +z, so
// the camp can turn it, lift it and light it up on its own. The things a Keeper can use are single meshes; the tent,
// the hearth and the lantern posts are scenery.
import { mergeGeometries, cylinder, torus, closedLathe } from "../../engine/geometry.js";
import {
  part,
  G_BEV,
  G_BOX,
  G_CYL8,
  G_CYL6,
  G_CONE6,
  G_OCT,
  G_SPH,
  BRASS,
  COPPER,
  IRON,
  IVORY,
  PARCHMENT,
  LEATHER,
} from "./kit.js";
import { TAU } from "../../core/util.js";

const WOOD = 0x8a5a36,
  WOOD_DARK = 0x5e3c24,
  WOOD_PALE = 0xb58656,
  STONE = 0x9c9284,
  STONE_DARK = 0x756c62,
  CANVAS = 0xd8c49c,
  CANVAS_STRIPE = 0xb5532a,
  CLOTH = 0x3d5f72,
  BOOK = 0x7a2f2a,
  WAX = 0xf3e6c8;

const merge = (build) => () => {
  const parts = [];
  build((geo, col, p) => parts.push(part(geo, col, p)));
  return mergeGeometries(parts);
};

// Where each weapon hangs on the rack's board (x, y of its middle) and where the candles stand on their stone
export const RACK_PEGS = [
  [-0.95, 2.2],
  [0.95, 2.2],
  [-1.16, 1.52],
  [0, 1.52],
  [1.16, 1.52],
  [-0.95, 0.84],
  [0.95, 0.84],
];
export const CANDLES = [
  [-0.66, 0.92, 0.3],
  [-0.34, 1.0, 0.42],
  [0, 1.08, 0.56],
  [0.34, 1.0, 0.7],
  [0.66, 0.92, 0.86],
];

// The gate the Lantern Road leaves through: two stout posts on stone feet under a curved double beam, with a
// lantern hanging from each end and a name board in the middle
export const gateGeometry = merge((add) => {
  for (const s of [-1, 1]) {
    add(G_BEV, STONE, { x: s * 1.4, y: 0.16, sx: 0.72, sy: 0.32, sz: 0.72 });
    add(G_BEV, STONE_DARK, { x: s * 1.4, y: 0.4, sx: 0.54, sy: 0.2, sz: 0.54 });
    add(G_CYL8, WOOD, { x: s * 1.36, y: 1.75, rz: s * 0.03, sx: 0.34, sy: 2.7, sz: 0.34 });
    add(G_CYL8, BRASS, { x: s * 1.38, y: 0.62, sx: 0.4, sy: 0.1, sz: 0.4 });
    add(G_CYL8, BRASS, { x: s * 1.34, y: 2.5, sx: 0.4, sy: 0.08, sz: 0.4 });
    // the roof beam rises towards both ends
    add(G_BEV, CANVAS_STRIPE, { x: s * 1.05, y: 3.18, rz: s * 0.11, sx: 2.2, sy: 0.2, sz: 0.52 });
    add(G_BEV, WOOD_DARK, { x: s * 1.05, y: 3.02, rz: s * 0.11, sx: 2.0, sy: 0.16, sz: 0.34 });
    add(G_CYL6, IRON, { x: s * 1.86, y: 2.92, sx: 0.04, sy: 0.4, sz: 0.04 });
    add(G_SPH, BRASS, { x: s * 2.14, y: 3.36, sx: 0.2, sy: 0.2, sz: 0.2 });
  }
  add(G_BEV, WOOD, { y: 2.56, sx: 3.0, sy: 0.18, sz: 0.24 });
  add(G_BEV, WOOD_PALE, { y: 2.8, z: 0.16, sx: 0.9, sy: 0.38, sz: 0.08 });
  add(G_OCT, BRASS, { y: 2.8, z: 0.22, sx: 0.2, sy: 0.28, sz: 0.06 });
  // two worn steps up into the light
  add(G_BEV, STONE, { y: 0.05, z: 0.34, sx: 2.1, sy: 0.12, sz: 0.5 });
  add(G_BEV, STONE_DARK, { y: 0.12, z: 0, sx: 1.96, sy: 0.16, sz: 0.44 });
});

// A signpost beside the gate for a new journey while one is saved: two arrow boards on a leaning post
export const signGeometry = merge((add) => {
  add(G_CYL6, WOOD_DARK, { y: 0.85, rz: 0.04, sx: 0.14, sy: 1.7, sz: 0.14 });
  add(G_BEV, WOOD_PALE, { x: 0.12, y: 1.42, z: 0.09, rz: 0.06, sx: 1.0, sy: 0.32, sz: 0.08 });
  add(G_CONE6, WOOD_PALE, { x: 0.72, y: 1.455, z: 0.09, rz: -Math.PI / 2 + 0.06, sx: 0.44, sy: 0.24, sz: 0.09 });
  add(G_BEV, WOOD, { x: -0.1, y: 0.98, z: 0.09, rz: -0.05, sx: 0.74, sy: 0.24, sz: 0.07 });
  add(G_CONE6, WOOD, { x: -0.56, y: 1.0, z: 0.09, rz: Math.PI / 2 - 0.05, sx: 0.34, sy: 0.2, sz: 0.08 });
  add(G_SPH, BRASS, { x: -0.03, y: 1.74, sx: 0.18, sy: 0.18, sz: 0.18 });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    add(G_SPH, STONE, { x: Math.cos(a) * 0.2, z: Math.sin(a) * 0.2, y: 0.07, sx: 0.24, sy: 0.18, sz: 0.22 });
  }
});

// The weapon rack: a wide plank board under a little roof, with a pair of brass pegs for each weapon
export const rackGeometry = merge((add) => {
  for (const s of [-1, 1]) {
    add(G_BEV, WOOD_DARK, { x: s * 1.92, y: 1.36, sx: 0.18, sy: 2.72, sz: 0.2 });
    add(G_BEV, STONE, { x: s * 1.92, y: 0.1, sx: 0.42, sy: 0.2, sz: 0.46 });
  }
  for (let i = 0; i < 4; i++)
    add(G_BEV, i % 2 ? WOOD_PALE : 0xa67748, { y: 0.72 + i * 0.53, z: -0.04, sx: 3.72, sy: 0.54, sz: 0.08 });
  add(G_BEV, CANVAS_STRIPE, { y: 2.86, z: 0.1, rx: 0.42, sx: 4.3, sy: 0.12, sz: 0.62 });
  add(G_BEV, WOOD_DARK, { y: 2.74, sx: 4.0, sy: 0.14, sz: 0.2 });
  for (const [x, y] of RACK_PEGS)
    for (const s of [-1, 1])
      add(G_CYL6, BRASS, { x: x + s * 0.2, y: y - 0.12, z: 0.12, rx: Math.PI / 2, sx: 0.06, sy: 0.26, sz: 0.06 });
});

// The tinkering bench: a vice, a cog, a half-mended lantern, and an anvil on its stump
export const benchGeometry = merge((add) => {
  add(G_BEV, WOOD, { y: 0.86, sx: 2.0, sy: 0.14, sz: 0.86 });
  for (const x of [-0.86, 0.86])
    for (const z of [-0.32, 0.32]) add(G_BEV, WOOD_DARK, { x, z, y: 0.42, sx: 0.14, sy: 0.84, sz: 0.14 });
  add(G_BEV, WOOD_DARK, { y: 0.28, sx: 1.7, sy: 0.08, sz: 0.6 });
  // a tool board at the back with a hammer, a saw and a wrench
  add(G_BEV, 0x7d5232, { y: 1.5, z: -0.4, sx: 1.9, sy: 0.9, sz: 0.08 });
  add(G_CYL6, WOOD_PALE, { x: -0.6, y: 1.42, z: -0.32, rz: 0.2, sx: 0.07, sy: 0.6, sz: 0.07 });
  add(G_BEV, IRON, { x: -0.66, y: 1.74, z: -0.3, rz: 0.2, sx: 0.36, sy: 0.16, sz: 0.14 });
  add(G_BEV, 0xb9c0c4, { x: 0.02, y: 1.52, z: -0.32, rz: 0.5, sx: 0.62, sy: 0.16, sz: 0.03 });
  add(G_BEV, WOOD_PALE, { x: 0.32, y: 1.68, z: -0.31, rz: 0.5, sx: 0.2, sy: 0.24, sz: 0.06 });
  add(G_CYL6, COPPER, { x: 0.7, y: 1.46, z: -0.32, sx: 0.08, sy: 0.5, sz: 0.06 });
  add(torus(0.12, 0.045, 5, 10), COPPER, { x: 0.7, y: 1.78, z: -0.32 });
  // on the bench: a cog, a lantern waiting for its glass, a spool
  add(torus(0.2, 0.06, 5, 12), BRASS, { x: -0.62, y: 0.98, z: 0.1, rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    add(G_BOX, BRASS, {
      x: -0.62 + Math.cos(a) * 0.27,
      z: 0.1 + Math.sin(a) * 0.27,
      y: 0.98,
      sx: 0.09,
      sy: 0.08,
      sz: 0.09,
      ry: -a,
    });
  }
  add(G_CYL8, BRASS, { x: 0.2, y: 0.97, z: 0.08, sx: 0.36, sy: 0.08, sz: 0.36 });
  for (const [x, z] of [
    [0.08, -0.04],
    [0.32, -0.04],
    [0.08, 0.2],
    [0.32, 0.2],
  ])
    add(G_CYL6, BRASS, { x, z, y: 1.13, sx: 0.035, sy: 0.3, sz: 0.035 });
  add(G_CONE6, BRASS, { x: 0.2, y: 1.36, z: 0.08, sx: 0.42, sy: 0.18, sz: 0.42 });
  add(G_CYL8, WOOD, { x: 1.5, y: 0.26, z: 0.3, sx: 0.62, sy: 0.52, sz: 0.62 });
  add(G_BEV, IRON, { x: 1.5, y: 0.6, z: 0.3, sx: 0.3, sy: 0.2, sz: 0.28 });
  add(G_BEV, IRON, { x: 1.46, y: 0.78, z: 0.3, sx: 0.66, sy: 0.2, sz: 0.32 });
  add(G_CONE6, IRON, { x: 1.94, y: 0.79, z: 0.3, rz: -Math.PI / 2, sx: 0.2, sy: 0.34, sz: 0.24 });
});

// The Journal lying open on its lectern, with a red ribbon and an inkwell
export const lecternGeometry = merge((add) => {
  add(G_CYL8, WOOD_DARK, { y: 0.07, sx: 0.9, sy: 0.14, sz: 0.9 });
  add(G_BEV, WOOD, { y: 0.62, sx: 0.26, sy: 1.1, sz: 0.26 });
  add(G_BEV, WOOD, { y: 1.2, rx: 0.55, sx: 1.24, sy: 0.1, sz: 0.86 });
  add(G_BEV, WOOD_DARK, { y: 0.98, z: 0.4, rx: 0.55, sx: 1.24, sy: 0.14, sz: 0.08 });
  add(G_BEV, BOOK, { y: 1.27, z: 0.02, rx: 0.55, sx: 1.08, sy: 0.07, sz: 0.72 });
  for (const s of [-1, 1]) {
    add(G_BEV, PARCHMENT, { x: s * 0.26, y: 1.34, z: 0.04, rx: 0.55, rz: s * -0.08, sx: 0.48, sy: 0.08, sz: 0.64 });
    for (let i = 0; i < 4; i++)
      add(G_BOX, 0x8a7458, {
        x: s * 0.26,
        y: 1.48 - i * 0.07,
        z: -0.12 + i * 0.115,
        rx: 0.55,
        rz: s * -0.08,
        sx: 0.34,
        sy: 0.01,
        sz: 0.022,
      });
  }
  add(G_BOX, 0xc0392b, { x: 0.02, y: 1.02, z: 0.5, rx: 0.2, sx: 0.07, sy: 0.42, sz: 0.02 });
});

// The notice board: planks under a shingled roof, with letters pinned all over it
export const boardGeometry = merge((add) => {
  for (const s of [-1, 1]) add(G_BEV, WOOD, { x: s * 0.84, y: 1.06, sx: 0.16, sy: 2.12, sz: 0.16 });
  add(G_BEV, WOOD_DARK, { y: 1.42, sx: 1.7, sy: 1.16, sz: 0.1 });
  add(G_BEV, CANVAS_STRIPE, { x: -0.52, y: 2.26, rz: 0.36, sx: 1.24, sy: 0.12, sz: 0.5 });
  add(G_BEV, CANVAS_STRIPE, { x: 0.52, y: 2.26, rz: -0.36, sx: 1.24, sy: 0.12, sz: 0.5 });
  for (const [x, y, rz, sx, sy, col] of [
    [-0.46, 1.62, 0.08, 0.46, 0.54, PARCHMENT],
    [0.14, 1.66, -0.06, 0.5, 0.42, 0xf6d98f],
    [0.58, 1.44, 0.1, 0.36, 0.5, PARCHMENT],
    [-0.12, 1.16, 0.05, 0.56, 0.38, IVORY],
    [-0.6, 1.1, -0.12, 0.3, 0.32, 0xe8b9a0],
    [0.52, 1.02, -0.05, 0.38, 0.28, 0xbfd3c0],
  ]) {
    add(G_BOX, col, { x, y, z: 0.07, rz, sx, sy, sz: 0.02 });
    add(G_SPH, 0xc0392b, { x, y: y + sy * 0.4, z: 0.1, sx: 0.07, sy: 0.07, sz: 0.06 });
  }
});

// The shelf of specimen jars (their glass glows on its own): two boards, brass lids and a magnifying glass
export const shelfGeometry = merge((add) => {
  for (const s of [-1, 1]) add(G_BEV, WOOD, { x: s * 0.98, y: 0.86, sx: 0.14, sy: 1.72, sz: 0.5 });
  for (const y of [0.4, 1.08]) add(G_BEV, WOOD, { y, sx: 2.0, sy: 0.1, sz: 0.54 });
  add(G_BEV, WOOD_DARK, { y: 1.74, sx: 2.16, sy: 0.12, sz: 0.6 });
  add(G_BEV, WOOD_DARK, { y: 0.9, z: -0.22, sx: 1.9, sy: 1.5, sz: 0.06 });
  for (const [x, y] of JARS) add(G_CYL8, BRASS, { x, y: y + 0.24, z: 0.04, sx: 0.32, sy: 0.08, sz: 0.32 });
  add(torus(0.17, 0.035, 6, 20), BRASS, { x: 0.62, y: 1.99, rx: -0.3 });
  add(G_CYL6, LEATHER, { x: 0.76, y: 1.83, z: 0.06, rz: 0.8, sx: 0.06, sy: 0.24, sz: 0.06 });
});
export const JARS = [
  [-0.6, 0.68],
  [0, 0.68],
  [0.6, 0.68],
  [-0.6, 1.36],
  [0, 1.36],
  [0.6, 1.36],
];

// The flat-topped stone with five candle stubs on brass dishes (their flames burn in the camp's fire pool)
export const candleGeometry = merge((add) => {
  add(G_BEV, STONE_DARK, { y: 0.2, sx: 1.5, sy: 0.4, sz: 0.8 });
  add(G_BEV, STONE, { y: 0.52, sx: 1.36, sy: 0.36, sz: 0.68 });
  add(G_BEV, STONE, { y: 0.76, sx: 1.84, sy: 0.16, sz: 0.84 });
  for (const [x, , h] of CANDLES) {
    add(G_CYL8, BRASS, { x, y: 0.86, z: 0.08, sx: 0.3, sy: 0.05, sz: 0.3 });
    add(G_CYL8, WAX, { x, y: 0.88 + h / 2, z: 0.08, sx: 0.17, sy: h, sz: 0.17 });
    add(G_SPH, WAX, { x: x + 0.06, y: 0.9 + h * 0.55, z: 0.14, sx: 0.07, sy: 0.18, sz: 0.07 });
  }
});

// The gramophone on a crate: a big brass horn, a record and a crank
const horn = closedLathe(
  [
    [0.05, 0],
    [0.09, 0.34],
    [0.2, 0.64],
    [0.4, 0.86],
    [0.62, 0.96],
  ],
  24,
);
export const gramophoneGeometry = merge((add) => {
  add(G_BEV, WOOD_PALE, { y: 0.32, sx: 1.0, sy: 0.64, sz: 0.8 });
  for (const y of [0.12, 0.52]) add(G_BEV, WOOD, { y, z: 0.41, sx: 1.02, sy: 0.1, sz: 0.04 });
  add(G_BEV, 0x6d3b26, { y: 0.78, sx: 0.78, sy: 0.28, sz: 0.66 });
  add(G_CYL8, 0x241d22, { y: 0.95, z: 0.04, sx: 0.62, sy: 0.05, sz: 0.62 });
  add(G_CYL8, CANVAS_STRIPE, { y: 0.98, z: 0.04, sx: 0.2, sy: 0.04, sz: 0.2 });
  add(G_CYL6, BRASS, { x: 0.46, y: 0.8, rz: Math.PI / 2, sx: 0.05, sy: 0.24, sz: 0.05 });
  add(G_CYL6, BRASS, { x: 0.58, y: 0.72, sx: 0.05, sy: 0.2, sz: 0.05 });
  add(G_CYL6, BRASS, { x: 0, y: 1.12, z: -0.28, sx: 0.09, sy: 0.42, sz: 0.09 });
  // the horn opens towards whoever stands in front: a brass rim around a throat that darkens inwards
  const tilt = 1.02,
    along = (d) => ({ x: 0, y: 1.28 + Math.cos(tilt) * d, z: -0.3 + Math.sin(tilt) * d, rx: tilt });
  add(horn, BRASS, along(0));
  for (const [d, r, col] of [
    [0.965, 1.12, 0xa8632e],
    [0.975, 0.78, 0x6e3a1c],
    [0.985, 0.42, 0x2a1812],
  ])
    add(cylinder(r / 2, r / 2, 0.02, 24), col, along(d));
  add(torus(0.61, 0.035, 6, 28), BRASS, { ...along(0.97), rx: tilt + Math.PI / 2 });
});

// Scenery: the tent, the hearth with its logs, and a post for a lantern
export const tentGeometry = merge((add) => {
  const lean = 0.567;
  for (const s of [-1, 1]) {
    add(G_BOX, CANVAS, { x: s * 0.53, y: 0.83, sx: 0.07, sy: 1.98, sz: 2.1, rz: s * lean });
    for (const z of [-0.7, 0, 0.7])
      add(G_BOX, CANVAS_STRIPE, { x: s * 0.55, z, y: 0.84, sx: 0.07, sy: 1.96, sz: 0.24, rz: s * lean });
    // the door flaps, folded back
    add(G_BOX, 0xe8d8b4, { x: s * 0.8, z: 1.02, y: 0.55, sx: 0.34, sy: 1.05, sz: 0.05, rz: s * lean });
  }
  add(G_CONE6, 0xa87850, { z: -0.98, y: 0.82, sx: 2.1, sy: 1.64, sz: 0.1 });
  add(G_BOX, 0x8a5f42, { y: 0.03, sx: 1.7, sy: 0.05, sz: 2.0 });
  add(G_CYL8, CLOTH, { x: 0.3, z: 0.1, y: 0.2, sx: 0.55, sy: 1.4, sz: 0.3, rx: Math.PI / 2 });
  add(G_BEV, PARCHMENT, { x: 0.3, z: -0.62, y: 0.32, sx: 0.5, sy: 0.18, sz: 0.3 });
  for (const z of [-1.02, 1.06]) add(G_CYL6, WOOD, { z, y: 0.98, sx: 0.07, sy: 1.95, sz: 0.07 });
  add(G_CYL6, WOOD, { y: 1.7, sx: 0.07, sy: 2.3, sz: 0.07, rx: Math.PI / 2 });
  add(G_BOX, CANVAS_STRIPE, { x: 0.16, z: 1.06, y: 1.86, sx: 0.3, sy: 0.17, sz: 0.02 });
});

export const hearthGeometry = merge((add) => {
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    add(G_SPH, STONE, { x: Math.cos(a) * 0.62, z: Math.sin(a) * 0.62, y: 0.08, sx: 0.3, sy: 0.2, sz: 0.26, ry: a });
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 0.4;
    add(G_CYL6, WOOD_DARK, {
      x: Math.cos(a) * 0.16,
      z: Math.sin(a) * 0.16,
      y: 0.16,
      sx: 0.17,
      sy: 0.95,
      sz: 0.17,
      rx: Math.PI / 2 - 0.35,
      ry: a + Math.PI / 2,
    });
  }
  // two log seats
  add(G_CYL8, WOOD, { x: 1.3, z: 0.1, y: 0.2, sx: 0.36, sy: 1.2, sz: 0.36, rz: Math.PI / 2, ry: 1.2 });
  add(G_CYL8, WOOD, { x: -1.3, z: 0.1, y: 0.2, sx: 0.36, sy: 1.2, sz: 0.36, rz: Math.PI / 2, ry: -1.2 });
});

export const postGeometry = merge((add) => {
  add(G_CYL8, STONE, { y: 0.08, sx: 0.44, sy: 0.16, sz: 0.44 });
  add(G_CYL6, WOOD_DARK, { y: 1.1, sx: 0.13, sy: 2.2, sz: 0.13 });
  add(G_BEV, WOOD_DARK, { y: 2.14, z: 0.22, sx: 0.08, sy: 0.08, sz: 0.56 });
});

export const jarGeometry = merge((add) => add(G_CYL8, 0xffffff, { sx: 0.36, sy: 0.44, sz: 0.36 }));
