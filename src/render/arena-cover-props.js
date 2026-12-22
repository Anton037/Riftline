// The cover of the five lands past Blossom Meadow. Every piece is a thing with a name a player could say aloud
// (docs/QUALITY_PROMPT.md): it stands on a low footing in the land's stone, fills the obstacle's footprint, reads from
// the gameplay camera and glows only where a real lamp, coal or crystal would. data/cover-materials.js (what it sounds
// like when hit), audio/local.js and audio/place.js follow the same order of variants.
import { FINISH } from "./palette.js";
import {
  cylinder,
  beveledBox,
  place,
  octahedron,
  sculptedCap,
  sculptedRock,
  sculptedCrystal,
  cone,
  torus,
  sphere,
  box,
} from "./arena-kit.js";
import { discXZ, lathe } from "../engine/geometry.js";
import { Vec3 } from "../engine/math.js";
import { TAU } from "../core/util.js";

const HALF = Math.PI / 2;
const WOOD = 0x9a6a44,
  WOOD_DARK = 0x6e4a30,
  IRON = 0x77747e,
  PAPER = 0xf0e2c2;

/* Parts with the same surface and glow strength merge into one draw call whatever their colour, so a land's cover keeps
   to a few surfaces and one glow strength.
   The workbench of one obstacle: p() places a part in local coordinates with x along the long side, so a prop is laid
   out once for round, wide and deep cover. */
function bench(props, obs, seed, mats) {
  const round = obs.t === "c",
    deep = !round && obs.h > obs.w;
  const len = round ? obs.r * 2 : Math.max(obs.w, obs.h) * 2,
    dep = round ? obs.r * 2 : Math.min(obs.w, obs.h) * 2;
  const p = (geo, mat, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) =>
    place(
      props,
      geo,
      mat,
      obs.x + (deep ? z : x),
      y,
      obs.y + (deep ? -x : z),
      ry + (deep ? HALF : 0),
      sx,
      sy,
      sz,
      rx,
      rz,
    );
  const footing = (mat, h = 0.24) =>
    round
      ? p(cylinder(obs.r * 0.93, obs.r * 0.99, h, 12), mat, 0, h / 2, 0)
      : p(beveledBox(len * 0.98, h, dep * 0.98, 0.07), mat, 0, h / 2, 0);
  // repeats a unit along long cover: each(k, x, width)
  const units = (each, size = 1.75) => {
    const n = round ? 1 : Math.max(1, Math.round(len / size));
    for (let k = 0; k < n; k++) each(k, ((k + 0.5) / n - 0.5) * len * 0.96, (len / n) * 0.96);
  };
  return { ...mats, p, footing, units, round, len, dep, seed };
}

/* ---- shared furniture ---- */
function lamp({ p, m, glow }, x, y, z, color = 0xffd070) {
  p(cylinder(0.1, 0.11, 0.22, 6), glow(color), x, y + 0.13, z);
  p(cone(0.16, 0.13, 6), m("metal", FINISH.brass), x, y + 0.3, z);
  p(cylinder(0.14, 0.14, 0.04, 6), m("metal", FINISH.brass), x, y, z);
}
function barrel({ p, m }, x, y, z, r, h) {
  p(cylinder(r * 0.86, r * 0.86, h, 10), m("wood", WOOD), x, y + h / 2, z);
  p(cylinder(r, r, h * 0.4, 10), m("wood", WOOD), x, y + h / 2, z);
  for (const f of [0.18, 0.82]) p(cylinder(r * 0.93, r * 0.93, 0.07, 10), m("metal", IRON), x, y + h * f, z);
}

/* ---- Snow Ridge (the glacier arch stands in arena-cover.js) ---- */
function pines(b) {
  const { p, m, units, dep, seed } = b;
  b.footing(m("stone", 0xd2e6f4), 0.2);
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.52,
      tall = 1 + (((seed >> k) & 3) - 1) * 0.1;
    p(cylinder(r * 0.16, r * 0.22, 0.6, 6), m("wood", WOOD_DARK), x, 0.45, 0);
    [
      [1, 0.95, 0.95],
      [0.76, 0.85, 1.52],
      [0.5, 0.75, 2.04],
    ].forEach(([w, h, y], i) => {
      const tier = cone(r * w, h * tall, 9);
      p(tier, m("organic", i % 2 ? 0x3f8270 : 0x35735f), x, y * tall, 0, k + i);
      p(cone(r * w * 0.74, h * 0.62 * tall, 9), m("stone", 0xf0f8ff), x, (y + h * 0.215) * tall, 0, k + i + 0.3);
    });
  });
}

function iceCrystals(b) {
  const { p, m, glow, units, dep, seed } = b;
  b.footing(m("stone", 0xd2e6f4), 0.2);
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.5,
      lean = Math.min(0.35, r * 0.24);
    p(sculptedRock(r * 1.9, 0.62, r * 1.8, seed + k, true), m("stone", 0xe2f0fa), x, 0.12, 0);
    p(sculptedCrystal(r * 0.8, 2.0 - (k % 2) * 0.3, r * 0.8, seed + 7 + k), m("crystal", 0x3aa4dc), x, 0.4, 0, k);
    for (let c = 0; c < 4; c++) {
      const a = (c / 4) * TAU + 0.5 + k;
      p(
        sculptedCrystal(r * 0.44, 1.15 + (c % 2) * 0.25, r * 0.44, seed + 19 + c),
        c === 0 ? glow(0x9ce8ff) : m("crystal", 0x7cd0f2),
        x + Math.cos(a) * r * 0.42,
        0.38,
        Math.sin(a) * r * 0.42,
        a,
        1,
        1,
        1,
        Math.sin(a) * lean,
        -Math.cos(a) * lean,
      );
    }
  });
}

function supplySled(b) {
  const { p, m, len, dep, round } = b;
  b.footing(m("stone", 0xd2e6f4), 0.12);
  const w = len * (round ? 0.72 : 0.84),
    d = dep * 0.58,
    curl = Math.min(0.42, w * 0.24);
  // red runners curling up at the front
  for (const s of [-1, 1]) {
    p(box(w, 0.1, 0.12), m("wood", 0xc0503c), 0, 0.2, (s * d) / 2);
    p(box(curl, 0.1, 0.12), m("wood", 0xc0503c), w / 2 - 0.02, 0.32, (s * d) / 2, 0, 1, 1, 1, 0, 0.8);
    for (const x of [-0.32, 0.32]) p(box(0.1, 0.26, 0.1), m("wood", WOOD_DARK), x * w, 0.36, (s * d) / 2);
  }
  p(box(w * 0.96, 0.1, d * 1.15), m("wood", 0xc09060), 0, 0.52, 0);
  const n = round ? 1 : Math.max(2, Math.round(w / 1.4)),
    cw = Math.min(1.1, (w / n) * 0.84);
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) / n - 0.5) * w * 0.94;
    if (k % 2) {
      // a sack and a rolled blanket
      p(sculptedRock(cw * 0.8, 0.85, d * 0.8, k + 3, true), m("wood", 0xd8bc8c), x, 0.55, 0);
      p(cylinder(0.2, 0.2, d, 8), m("wood", 0x4c86b4), x, 1.46, 0, 0.2, 1, 1, 1, HALF);
      continue;
    }
    const crate = (y, s, ry) => {
      p(box(cw * s, 0.72 * s, d * s), m("wood", 0xb07c50), x, y + 0.36 * s, 0, ry);
      for (const f of [0.08, 0.64])
        p(box(cw * s * 1.05, 0.12 * s, d * s * 1.05), m("wood", WOOD_DARK), x, y + f * s, 0, ry);
      p(box(cw * s, 0.09, d * s), m("stone", 0xf0f8ff), x, y + 0.76 * s, 0, ry);
    };
    crate(0.57, 1, 0);
    crate(1.36, 0.62, 0.2);
    if (k === 0) lamp(b, x + cw * 0.4, 1.38, d * 0.34, 0xffbe64);
  }
}

/* ---- Moss Bog ---- */
const BOG_STONE = 0x5e7a62;
function toadstools(b) {
  const { p, m, units, dep, seed } = b;
  b.footing(m("organic", 0x46714a), 0.22);
  const one = (x, z, r, h, cap, k) => {
    p(cylinder(r * 0.26, r * 0.36, h, 8), m("organic", 0xe6d8b8), x, 0.2 + h / 2, z);
    p(cylinder(r * 0.86, r * 0.5, 0.1, 10), m("organic", 0xd8c49c), x, 0.2 + h, z);
    p(sculptedCap(r, r * 0.66, seed + k), m("organic", cap), x, 0.24 + h, z);
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU + k;
      p(
        octahedron(r * 0.13),
        m("organic", 0xfff2d2),
        x + Math.cos(a) * r * 0.55,
        0.24 + h + r * 0.46,
        z + Math.sin(a) * r * 0.55,
        a,
        1,
        0.5,
        1,
      );
    }
  };
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.46;
    one(x, -dep * 0.06, r, 0.95, k % 2 ? 0xd08a3c : 0xc85a42, k);
    one(x + r * 0.85, dep * 0.28, r * 0.42, 0.42, k % 2 ? 0xc85a42 : 0xd08a3c, k + 3);
    one(x - r * 0.8, dep * 0.3, r * 0.34, 0.3, 0xc85a42, k + 5);
  }, 2.3);
}
function hollowLog(b) {
  const { p, m, len, dep, round, seed } = b;
  b.footing(m("organic", 0x46714a), 0.18);
  const r = Math.min(dep * 0.4, 0.72),
    l = len * (round ? 0.94 : 0.92),
    y = 0.12 + r;
  p(cylinder(r, r * 1.06, l, 11), m("wood", 0x86664a), 0, y, 0, 0, 1, 1, 1, 0, HALF);
  for (const s of [-1, 1]) {
    p(cylinder(r * 0.94, r * 0.94, 0.05, 11), m("wood", 0xcaa678), (s * l) / 2, y, 0, 0, 1, 1, 1, 0, HALF);
    p(cylinder(r * 0.62, r * 0.62, 0.07, 11), m("wood", 0x3a281c), (s * l) / 2, y, 0, 0, 1, 1, 1, 0, HALF);
  }
  const n = Math.max(2, Math.round(l / 1.1));
  for (let k = 0; k < n; k++)
    p(
      sculptedCap(r * 0.62, r * 0.3, seed + k),
      m("organic", k % 2 ? 0x5c8a44 : 0x4a7a3c),
      ((k + 0.5) / n - 0.5) * l * 0.9,
      y + r * 0.78,
      0,
      k,
    );
  p(cylinder(r * 0.2, r * 0.26, r * 0.9, 7), m("wood", 0x86664a), l * 0.2, y + r * 0.5, r * 0.75, 0, 1, 1, 1, 0.9);
  lamp(b, -l * 0.22, y + r * 1.02, 0);
}
function frogStatue(b) {
  const { p, m, units, dep } = b;
  b.footing(m("stone", BOG_STONE), 0.42);
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.42,
      stone = m("stone", 0x9cb498),
      y = 0.4;
    p(sphere(r, 9, 6), stone, x, y + r * 0.72, -r * 0.1, 0, 1.05, 0.86, 1);
    p(sphere(r * 0.78, 9, 6), stone, x, y + r * 1.3, r * 0.22, 0, 1.12, 0.72, 0.92);
    p(beveledBox(r * 1.24, r * 0.07, r * 0.1, 0.01), m("stone", 0x55694f), x, y + r * 1.2, r * 0.9);
    for (const s of [-1, 1]) {
      p(sphere(r * 0.26, 7, 4), stone, x + s * r * 0.48, y + r * 1.82, r * 0.3);
      p(octahedron(r * 0.16), m("stone", 0x55694f), x + s * r * 0.5, y + r * 1.86, r * 0.46);
      p(sphere(r * 0.4, 7, 5), stone, x + s * r * 0.82, y + r * 0.42, r * 0.3, 0, 0.8, 1, 1.2);
      p(beveledBox(r * 0.36, r * 0.16, r * 0.6, 0.03), stone, x + s * r * 0.6, y + r * 0.08, r * 0.86);
    }
    p(sculptedCap(r * 0.52, r * 0.2, k + 3), m("organic", 0x74a850), x - r * 0.12, y + r * 1.76, -r * 0.16);
  }, 2.1);
}
function cauldron(b) {
  const { p, m, glow, units, dep } = b;
  b.footing(m("stone", BOG_STONE), 0.2);
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.44;
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU;
      p(
        sculptedRock(0.36, 0.26, 0.34, s, true),
        m("stone", 0x8c9c88),
        x + Math.cos(a) * r * 0.86,
        0.16,
        Math.sin(a) * r * 0.86,
        a,
      );
    }
    const pot = lathe(
      [
        [0.3, 0],
        [0.82, 0.24],
        [0.98, 0.62],
        [0.86, 1.02],
        [0.96, 1.16],
        [0.98, 1.24],
        [0.8, 1.24],
      ],
      10,
    );
    p(pot, m("metal", 0x6c7480), x, 0.3, 0, 0, r, 1, r);
    p(torus(r * 0.97, 0.06, 4, 12), m("metal", 0x98a2a8), x, 1.5, 0, 0, 1, 1, 1, HALF);
    p(discXZ(0.84, 10), glow(0x8fe07a), x, 1.46, 0, 0, r, 1, r);
    for (const [bx, bz, br] of [
      [0.25, 0.2, 0.17],
      [-0.3, 0.05, 0.12],
      [0.02, -0.34, 0.14],
    ])
      p(octahedron(br * 1.1), glow(0xb8f09a), x + bx * r, 1.48, bz * r);
    // the ladle leaning on the rim
    p(cylinder(0.045, 0.045, 1.25, 6), m("wood", 0xb88a5a), x + r * 0.62, 1.85, -r * 0.3, 0.5, 1, 1, 1, 0, -0.5);
    for (const s of [-1, 1]) p(torus(r * 0.2, 0.045, 3, 8), m("metal", 0x98a2a8), x + s * r * 1.02, 1.1, 0, HALF);
  }, 2.3);
}

/* ---- Star Hall ---- */
const HALL_STONE = 0x7d72ac;
function geode(b) {
  const { p, m, glow, units, dep, seed } = b;
  b.footing(m("stone", HALL_STONE));
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.5;
    p(sculptedRock(r * 1.9, 0.8, r * 1.8, seed + k, true), m("stone", 0xa096c8), x, 0.16, 0);
    p(torus(r * 0.72, 0.07, 5, 14), m("metal", FINISH.brass), x, 0.78, 0, 0, 1, 1, 1, HALF);
    p(sculptedCrystal(r * 0.72, 1.7, r * 0.72, seed + k), m("crystal", 0xb07cf0), x, 0.6, 0, k);
    for (let c = 0; c < 5; c++) {
      const a = (c / 5) * TAU + k;
      p(
        sculptedCrystal(r * 0.4, 0.95 + (c % 2) * 0.25, r * 0.4, seed + c),
        c === 1 ? glow(0xe0a8ff) : m("crystal", c % 2 ? 0xd8a4ff : 0x9468e0),
        x + Math.cos(a) * r * 0.42,
        0.58,
        Math.sin(a) * r * 0.42,
        a,
        1,
        1,
        1,
        Math.sin(a) * 0.45,
        -Math.cos(a) * 0.45,
      );
    }
  });
}
function orrery(b) {
  const { p, m, glow, units, dep } = b;
  b.footing(m("stone", HALL_STONE));
  const brass = m("metal", 0xe0b45c);
  units((k, x, u) => {
    const r = Math.min(Math.min(u, dep) * 0.5, 0.95),
      y = 0.95 + r * 0.9;
    p(cylinder(r * 0.56, r * 0.72, 0.5, 8), m("stone", 0xa096c8), x, 0.46, 0);
    p(cylinder(r * 0.12, r * 0.3, 0.5, 8), brass, x, 0.92, 0);
    p(torus(r, 0.07, 4, 18), brass, x, y, 0, 0.3 + k, 1, 1, 1, 0.1);
    p(torus(r * 0.94, 0.06, 4, 18), brass, x, y, 0, 0, 1, 1, 1, HALF - 0.35);
    p(torus(r * 0.8, 0.05, 4, 16), m("metal", FINISH.copper), x, y, 0, 1.2 + k, 1, 1, 1, 0.6);
    p(sphere(r * 0.34, 8, 6), glow(0xffd888), x, y, 0);
    p(sphere(r * 0.17, 7, 4), m("stone", 0x6cb4e8), x + r * 0.62, y + r * 0.2, r * 0.2);
    p(sphere(r * 0.13, 6, 4), m("stone", 0xf08a7a), x - r * 0.52, y - r * 0.16, r * 0.36);
  }, 2);
}
const SPINES = [0xb8504a, 0x4c86b4, 0xe0b45c, 0x5c9a72, 0x8a62b8, 0xe8dcc0];
function bookcase(b) {
  const { p, m, glow, len, dep, round, seed } = b;
  b.footing(m("stone", HALL_STONE), 0.16);
  if (round) {
    // a tower of giant books with a lamp to read by
    const r = len / 2;
    let y = 0.16;
    for (let k = 0; k < 5; k++) {
      const h = 0.36,
        w = r * (1.5 - k * 0.09),
        d = r * (1.15 - k * 0.05),
        ry = ((seed >> (k * 2)) & 3) * 0.32 - 0.4,
        cover = m("organic", SPINES[(seed + k) % 5]);
      p(box(w, 0.07, d), cover, 0, y + 0.035, 0, ry);
      p(box(w * 0.94, h - 0.12, d * 0.92), m("organic", PAPER), 0, y + h / 2, 0, ry);
      p(box(w, 0.07, d), cover, 0, y + h - 0.035, 0, ry);
      p(box(w, h, 0.07), cover, Math.sin(ry) * d * -0.5, y + h / 2, Math.cos(ry) * d * -0.5, ry);
      y += h;
    }
    lamp(b, 0, y + 0.02, 0);
    return;
  }
  const w = len * 0.95,
    d = dep * 0.6,
    top = 1.86,
    wood = m("wood", 0xb07c50);
  for (const y of [0.24, 1.02, top]) p(box(w, 0.1, d + 0.08), wood, 0, y, 0);
  p(box(w, top - 0.2, 0.06), m("wood", WOOD_DARK), 0, 0.24 + (top - 0.24) / 2, 0);
  const bays = Math.max(2, Math.round(w / 1.4));
  for (let k = 0; k <= bays; k++) p(box(0.12, top - 0.14, d + 0.1), wood, (k / bays - 0.5) * (w - 0.12), 1.02, 0);
  // both sides hold books, so the shelf reads from either way it stands
  for (const side of [-1, 1])
    for (const y of [0.29, 1.07]) {
      let x = -w / 2 + 0.14,
        k = (seed & 7) + (y > 1 ? 3 : 0);
      while (x < w / 2 - 0.2) {
        const bw = 0.15 + ((k * 7) % 4) * 0.035,
          bh = 0.48 + ((k * 5) % 3) * 0.08;
        if (k % 7 !== 6)
          p(box(bw * 0.92, bh, d * 0.42), m("organic", SPINES[k % 6]), x + bw / 2, y + bh / 2, side * d * 0.27);
        x += bw;
        k++;
      }
    }
  p(box(0.62, 0.1, 0.44), m("organic", 0xb8504a), -w * 0.24, top + 0.1, 0, 0.3);
  p(box(0.56, 0.1, 0.4), m("organic", PAPER), -w * 0.24, top + 0.18, 0, 0.3);
  p(sphere(0.24, 10, 7), m("stone", 0x6cb4e8), w * 0.3, top + 0.42, 0);
  p(torus(0.29, 0.03, 4, 14), m("metal", FINISH.brass), w * 0.3, top + 0.42, 0, 0.4);
  p(cylinder(0.06, 0.16, 0.14, 8), m("metal", FINISH.brass), w * 0.3, top + 0.1, 0);
  lamp({ ...b, glow }, 0.06, top + 0.06, 0);
}
function hourglass(b) {
  const { p, m, glow, units, dep } = b;
  b.footing(m("stone", HALL_STONE));
  units((k, x, u) => {
    const r = Math.min(Math.min(u, dep) * 0.46, 0.95),
      brass = m("metal", 0xe0b45c),
      h = 1.9,
      y0 = 0.36;
    for (const y of [y0, y0 + h]) {
      p(cylinder(r, r, 0.16, 12), brass, x, y, 0);
      p(cylinder(r * 0.8, r * 0.8, 0.24, 12), m("wood", 0xb07c50), x, y, 0);
    }
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * TAU + 0.5;
      p(cylinder(0.06, 0.06, h, 6), brass, x + Math.cos(a) * r * 0.86, y0 + h / 2, Math.sin(a) * r * 0.86);
    }
    const bulb = lathe(
      [
        [0.62, 0],
        [0.7, 0.3],
        [0.5, 0.62],
        [0.1, 0.86],
        [0.5, 1.1],
        [0.7, 1.42],
        [0.62, 1.7],
      ],
      10,
    );
    p(bulb, m("crystal", 0xa8d0f4), x, y0 + 0.1, 0, 0, r, 1, r);
    // the sand: a bright heap below and what is left above
    p(cylinder(r * 0.56, r * 0.735, 0.4, 12), glow(0xffcf78), x, y0 + 0.32, 0);
    p(cylinder(r * 0.71, r * 0.56, 0.22, 12), glow(0xffcf78), x, y0 + 1.35, 0);
  }, 2);
}

/* ---- Ember Hill ---- */
const FORGE_STONE = 0x756468;
function anvil(b) {
  const { p, m, glow, units, dep, seed } = b;
  b.footing(m("stone", FORGE_STONE), 0.2);
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.5,
      steel = m("metal", 0xa4a8b4);
    if (k % 2) {
      barrel(b, x, 0.2, 0, Math.min(r * 0.8, 0.62), 1.15);
      return;
    }
    p(cylinder(r * 0.66, r * 0.76, 0.62, 10), m("wood", WOOD), x, 0.5, 0);
    p(cylinder(r * 0.72, r * 0.72, 0.09, 10), m("metal", IRON), x, 0.62, 0);
    p(beveledBox(r * 1.0, 0.18, r * 0.76, 0.05), steel, x, 0.9, 0);
    p(beveledBox(r * 0.56, 0.3, r * 0.44, 0.05), steel, x, 1.1, 0);
    p(beveledBox(r * 1.34, 0.34, r * 0.66, 0.06), steel, x - r * 0.06, 1.38, 0);
    p(cone(r * 0.27, r * 0.8, 9), steel, x + r * 0.94, 1.42, 0, 0, 1, 1, 1, 0, -HALF);
    p(box(r * 0.62, 0.09, 0.16), glow(0xff8a3a), x - r * 0.1, 1.6, 0.05, 0.3);
    p(
      cylinder(0.05, 0.05, 0.85, 6),
      m("wood", 0xc09060),
      x - r * 0.3,
      1.66,
      -r * 0.1,
      (seed & 3) * 0.3,
      1,
      1,
      1,
      0,
      1.35,
    );
    p(beveledBox(0.2, 0.36, 0.2, 0.03), m("metal", IRON), x - r * 0.3 + 0.42, 1.74, -r * 0.1, (seed & 3) * 0.3);
  }, 1.75);
}
function coalBin(b) {
  const { p, m, glow, len, dep, round, seed } = b;
  b.footing(m("stone", FORGE_STONE), 0.16);
  const w = round ? len * 0.8 : len * 0.94,
    d = round ? dep * 0.8 : dep * 0.9;
  for (const y of [0.34, 0.72]) {
    for (const s of [-1, 1]) {
      p(box(w, 0.33, 0.1), m("wood", y > 0.5 ? 0xb07c50 : WOOD), 0, y, (s * d) / 2);
      p(box(0.1, 0.33, d), m("wood", y > 0.5 ? 0xb07c50 : WOOD), (s * w) / 2, y, 0);
    }
  }
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) p(box(0.18, 0.95, 0.18), m("wood", WOOD_DARK), (sx * w) / 2, 0.55, (sz * d) / 2);
  const n = round ? 1 : Math.max(2, Math.round(w / 1.5));
  for (let k = 0; k < n; k++) {
    const x = ((k + 0.5) / n - 0.5) * w * 0.92,
      cw = (w / n) * 1.04;
    p(sculptedRock(cw, 1.2 + (k % 2) * 0.15, d * 0.88, seed + k, true), m("stone", 0x4e4850), x, 0.3, 0);
    for (let c = 0; c < 6; c++) {
      const a = (c / 6) * TAU + k;
      p(
        octahedron(0.2),
        c % 3 === 1 ? glow(0xff7a30) : m("stone", 0x655e68),
        x + Math.cos(a) * cw * 0.27,
        1.16 + (c % 2) * 0.1,
        Math.sin(a) * d * 0.25,
        a,
      );
    }
  }
  p(cylinder(0.045, 0.045, 1.3, 6), m("wood", 0xc09060), w * 0.24, 1.75, 0, 0.4, 1, 1, 1, 0, -0.32);
  p(torus(0.12, 0.035, 4, 8), m("metal", IRON), w * 0.24 + 0.2, 2.38, -0.08, 0.4);
}
function brickForge(b) {
  const { p, m, glow, units, dep, seed } = b;
  b.footing(m("stone", FORGE_STONE), 0.2);
  units((k, x, u) => {
    const w = Math.min(u, dep * 1.2) * 0.84,
      d = dep * 0.78,
      neck = Math.min(w, d);
    if (k % 2) {
      // the smith's woodpile
      for (let l = 0; l < 6; l++) {
        const row = l < 3 ? 0 : l < 5 ? 1 : 2,
          col = l < 3 ? l - 1 : l < 5 ? l - 3.5 : 0;
        p(
          cylinder(0.21, 0.21, d, 8),
          m("wood", (l + seed) % 2 ? WOOD : 0xb07c50),
          x + col * 0.44,
          0.42 + row * 0.38,
          0,
          0,
          1,
          1,
          1,
          HALF,
        );
        p(
          cylinder(0.16, 0.16, d + 0.03, 8),
          m("wood", 0xdcb888),
          x + col * 0.44,
          0.42 + row * 0.38,
          0,
          0,
          1,
          1,
          1,
          HALF,
        );
      }
      return;
    }
    const brick = m("stone", 0xb4674a);
    p(beveledBox(w, 0.94, d, 0.06), brick, x, 0.66, 0);
    p(beveledBox(w * 1.1, 0.14, d * 1.1, 0.04), m("stone", 0xc8b4a0), x, 1.18, 0);
    p(cylinder(neck * 0.3, neck * 0.66, 0.62, 4), m("stone", 0x9a543c), x, 1.55, 0, Math.PI / 4);
    p(beveledBox(w * 0.4, 0.62, d * 0.4, 0.04), brick, x, 2.1, 0);
    p(beveledBox(w * 0.5, 0.12, d * 0.5, 0.03), m("stone", 0xc8b4a0), x, 2.42, 0);
    // the fire shows through an arch on both long sides
    for (const s of [-1, 1]) {
      p(box(w * 0.62, 0.52, 0.06), m("stone", 0x3a2624), x, 0.62, (s * d) / 2);
      p(cylinder(w * 0.31, w * 0.31, 0.06, 12), m("stone", 0x3a2624), x, 0.86, (s * d) / 2, 0, 1, 1, 1, HALF);
      p(cone(w * 0.2, 0.5, 6), glow(0xff8a34), x, 0.66, (s * d) / 2, 0, 1, 1, 0.5);
      p(cone(w * 0.11, 0.3, 6), glow(0xffd070), x, 0.56, s * (d / 2 + 0.05), 0, 1, 1, 0.5);
    }
  }, 1.9);
}
function crucible(b) {
  const { p, m, glow, units, dep } = b;
  b.footing(m("stone", FORGE_STONE), 0.2);
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.42,
      span = r * 1.12;
    const pot = lathe(
      [
        [0.42, 0],
        [0.78, 0.12],
        [0.92, 0.55],
        [1, 1.05],
        [0.82, 1.05],
      ],
      10,
    );
    p(pot, m("metal", 0x8a8088), x, 0.52, 0, 0, r, 1, r);
    p(torus(r * 0.98, 0.07, 4, 12), m("metal", FINISH.copper), x, 1.56, 0, 0, 1, 1, 1, HALF);
    p(cylinder(r * 0.93, r * 0.9, 0.1, 12), m("metal", FINISH.copper), x, 1.02, 0);
    p(discXZ(0.86, 12), glow(0xff7424), x, 1.53, 0, 0, r, 1, r);
    // the gallows it hangs from
    for (const s of [-1, 1]) {
      p(beveledBox(0.2, 2.15, 0.26, 0.04), m("wood", WOOD), x + s * span, 1.25, 0);
      p(beveledBox(0.26, 0.16, r * 1.7, 0.04), m("wood", WOOD_DARK), x + s * span, 0.28, 0);
      p(cylinder(0.05, 0.05, 0.62, 6), m("metal", IRON), x + s * r * 0.86, 1.9, 0, 0, 1, 1, 1, 0, s * 0.35);
    }
    p(beveledBox(span * 2.35, 0.2, 0.28, 0.05), m("wood", WOOD), x, 2.36, 0);
    p(torus(0.17, 0.05, 3, 8), m("metal", IRON), x, 2.2, 0, HALF);
  }, 2.3);
}

/* ---- Sun Dunes ---- */
const SAND = 0xd6a868;
function cactus(b) {
  const { p, m, units, dep, seed } = b;
  b.footing(m("sandstone", SAND), 0.2);
  units((k, x, u) => {
    const r = Math.min(u, dep) * 0.5,
      tall = 1.7 + ((seed >> k) & 1) * 0.3,
      t = r * 0.3,
      green = m("organic", 0x5fa05c);
    const post = (px, y, h, w) => {
      p(cylinder(w, w, h, 8), green, px, y + h / 2, 0);
      p(sphere(w, 8, 4), green, px, y + h, 0);
      p(octahedron(w * 0.52), m("organic", 0xf27fa4), px, y + h + w * 0.96, 0, 0.4, 1, 0.7, 1);
    };
    post(x, 0.18, tall, t);
    for (const s of [-1, 1]) {
      const ay = s > 0 ? 0.95 : 0.68,
        ax = x + s * r * 0.7;
      p(cylinder(t * 0.7, t * 0.7, r * 0.7, 6), green, x + s * r * 0.36, ay, 0, 0, 1, 1, 1, 0, HALF);
      p(octahedron(t * 0.74), green, ax, ay, 0);
      post(ax, ay, s > 0 ? 0.55 : 0.75, t * 0.7);
    }
    for (let s = 0; s < 4; s++) {
      const a = (s / 4) * TAU + k;
      p(
        sculptedRock(0.44, 0.34, 0.4, seed + s, true),
        m("sandstone", s % 2 ? 0xe8c890 : 0xbd8a54),
        x + Math.cos(a) * r * 0.82,
        0.12,
        Math.sin(a) * r * 0.82,
        a,
      );
    }
  }, 2.3);
}
function sunMirror(b) {
  const { p, m, units, dep } = b;
  b.footing(m("sandstone", SAND));
  units((k, x, u) => {
    const r = Math.min(Math.min(u, dep) * 0.46, 0.85),
      y = 0.72 + r * 1.16,
      gold = m("metal", 0xecbc58),
      tilt = -0.22;
    p(beveledBox(r * 1.5, 0.36, r * 0.9, 0.06), m("sandstone", 0xe8c890), x, 0.4, 0);
    p(cylinder(0.1, 0.16, 0.5, 8), gold, x, 0.75, 0);
    p(cylinder(r * 0.9, r * 0.9, 0.12, 18), m("crystal", 0x44d0c0), x, y, 0, 0, 1, 1, 1, HALF + tilt);
    p(torus(r * 0.92, 0.09, 6, 20), gold, x, y, 0, 0, 1, 1, 1, tilt);
    for (let s = 0; s < 8; s++) {
      const a = (s / 8) * TAU;
      p(
        cone(r * 0.17, r * 0.42, 5),
        gold,
        x + Math.sin(a) * r * 1.2,
        y + Math.cos(a) * r * 1.2 * Math.cos(tilt),
        Math.cos(a) * r * 1.2 * Math.sin(tilt),
        0,
        1,
        1,
        1,
        tilt,
        -a,
      );
    }
  }, 2);
}
function marketStall(b) {
  const { p, m, len, dep, round, seed } = b;
  b.footing(m("sandstone", SAND), 0.16);
  const w = round ? len * 0.84 : len * 0.94,
    d = round ? dep * 0.8 : dep * 0.92,
    roof = 2.0,
    tilt = 0.2;
  p(beveledBox(w * 0.92, 0.62, d * 0.6, 0.05), m("wood", WOOD), 0, 0.46, 0);
  p(beveledBox(w * 0.97, 0.09, d * 0.7, 0.03), m("wood", 0xc09060), 0, 0.8, 0);
  for (const sx of [-1, 1])
    for (const sz of [-1, 1]) {
      const h = roof - sz * d * 0.42 * Math.sin(tilt) - 0.1;
      p(cylinder(0.055, 0.065, h, 6), m("wood", WOOD_DARK), sx * w * 0.46, 0.1 + h / 2, sz * d * 0.42);
    }
  const n = Math.max(3, Math.round(w / 0.42) | 1);
  for (let k = 0; k < n; k++)
    p(
      box((w * 1.02) / n, 0.08, d * 1.06),
      m("organic", k % 2 ? 0xf4e2b8 : 0xc65a3a),
      ((k + 0.5) / n - 0.5) * w * 1.02,
      roof,
      0,
      0,
      1,
      1,
      1,
      tilt,
    );
  // the wares: jars, melons and bolts of cloth along the front of the counter
  const jar = lathe(
    [
      [0.1, 0],
      [0.19, 0.12],
      [0.2, 0.24],
      [0.1, 0.38],
      [0.13, 0.46],
    ],
    9,
  );
  const wares = Math.max(3, Math.round(w / 0.5));
  for (let k = 0; k < wares; k++) {
    const x = ((k + 0.5) / wares - 0.5) * w * 0.82,
      kind = (k + seed) % 3;
    if (kind === 0) p(jar, m("sandstone", 0xc87448), x, 0.84, d * 0.18);
    else if (kind === 1) p(sphere(0.18, 9, 6), m("organic", 0x74a850), x, 1.0, d * 0.18);
    else p(cylinder(0.12, 0.12, d * 0.4, 8), m("organic", 0x3cb4a8), x, 0.96, d * 0.1, 0, 1, 1, 1, HALF);
  }
}
function gateRuin(b) {
  const { p, m, len, dep, round, seed } = b;
  b.footing(m("sandstone", SAND));
  const pale = m("sandstone", 0xecca92),
    dark = m("sandstone", 0xbd8a54),
    span = (round ? len * 0.8 : len * 0.9) / 2,
    r = Math.min(dep * 0.24, 0.36),
    n = round ? 2 : Math.max(2, Math.round(len / 1.9) + 1);
  for (let k = 0; k < n; k++) {
    const x = (k / (n - 1) - 0.5) * 2 * (span - r),
      broken = n > 2 && k === (seed & 1 ? 0 : n - 1);
    p(beveledBox(r * 2.7, 0.2, r * 2.7, 0.04), dark, x, 0.34, 0);
    const drums = broken ? 1 : 3;
    for (let q = 0; q < drums; q++) p(cylinder(r * 0.94, r, 0.46, 10), q % 2 ? dark : pale, x, 0.66 + q * 0.46, 0, q);
    if (!broken) p(beveledBox(r * 2.6, 0.18, r * 2.6, 0.04), dark, x, 1.9, 0);
    else p(sculptedRock(r * 2, 0.4, r * 2, seed, true), pale, x, 0.84, 0);
  }
  // the lintel keeps its painted sun; a low wall of fallen blocks fills the gap
  const lw = n > 2 ? (span * 2 * (n - 2)) / (n - 1) + r * 2 : span * 2,
    lx = n > 2 ? ((seed & 1 ? 1 : -1) * span) / (n - 1) : 0;
  p(beveledBox(lw, 0.36, r * 2.3, 0.05), pale, lx, 2.16, 0);
  for (const s of [-1, 1])
    p(cylinder(0.2, 0.2, 0.06, 10), m("metal", 0x44b8ac), lx, 2.17, s * r * 1.16, 0, 1, 1, 1, HALF);
  const blocks = Math.max(2, Math.round((span * 2) / 0.75));
  for (let k = 0; k < blocks; k++)
    p(
      beveledBox(0.66, 0.5 + (k % 2) * 0.22, dep * 0.44, 0.06),
      k % 2 ? pale : dark,
      ((k + 0.5) / blocks - 0.5) * span * 1.8,
      0.46,
      0,
      ((seed >> k) & 3) * 0.08 - 0.12,
    );
}

/* By land and variant; a missing one is built in arena-cover.js */
const COVER_PROPS = {
  snowRidge: [pines, iceCrystals, supplySled],
  mossBog: [toadstools, hollowLog, frogStatue, cauldron],
  starHall: [geode, orrery, bookcase, hourglass],
  emberHill: [anvil, coalBin, brickForge, crucible],
  sunDunes: [cactus, sunMirror, marketStall, gateRuin],
};

/* What looks solid must be solid: a part that leans or spreads past the obstacle's collision above ankle height draws
   the whole prop in until it fits (tests/map-geometry.test.mjs holds every land to this). */
function keepInFootprint(parts, obs) {
  const point = new Vec3(),
    raised = new Set();
  let reach = 1;
  for (const part of parts) {
    part.updateWorldMatrix();
    const pos = part.geometry.positions;
    for (let i = 0; i < pos.length; i += 3) {
      point.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(part.worldMatrix);
      if (point.y < 0.25) continue;
      raised.add(part);
      const x = point.x - obs.x,
        z = point.z - obs.y;
      reach = Math.max(
        reach,
        obs.t === "c" ? Math.hypot(x, z) / obs.r : Math.max(Math.abs(x) / obs.w, Math.abs(z) / obs.h),
      );
    }
  }
  if (reach <= 1) return;
  const k = 0.995 / reach;
  for (const { position, rotation, scale } of raised) {
    position.x = obs.x + (position.x - obs.x) * k;
    position.z = obs.y + (position.z - obs.y) * k;
    // a tilted part shrinks evenly, an upright one keeps its height
    scale.set(scale.x * k, rotation.x || rotation.z ? scale.y * k : scale.y, scale.z * k);
  }
}

/** Builds one cover prop; false when this land and variant has none here. */
export function buildCoverProp(props, biomeId, variant, obs, seed, m, glow) {
  const build = COVER_PROPS[biomeId]?.[variant];
  if (!build) return false;
  const first = props.children.length;
  build(bench(props, obs, seed, { m, glow: (color) => glow(color, 1) }));
  keepInFootprint(props.children.slice(first), obs);
  return true;
}
