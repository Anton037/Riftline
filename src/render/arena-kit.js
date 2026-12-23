// Cached sculpted parts and placement shared by the diorama builders.
import {
  box as rawBox,
  beveledBox as rawBeveledBox,
  cylinder as rawCylinder,
  cone as rawCone,
  octahedron as rawOctahedron,
  torus as rawTorus,
  sphere as rawSphere,
  lathe as rawLathe,
  sculptedRock as rawSculptedRock,
  sculptedCrystal as rawSculptedCrystal,
  sculptedCap as rawSculptedCap,
  snowCoat as rawSnowCoat,
  wornSlab as rawWornSlab,
} from "../engine/geometry.js";
import { TAU } from "../core/util.js";
import { GLAZES } from "./palette.js";
import { hexColor } from "./materials.js";
import { MeshNode } from "../engine/scene.js";

const GEO_CACHE = new Map();
function cachedGeo(key, build) {
  let g = GEO_CACHE.get(key);
  if (!g) {
    g = build();
    g.shared = true;
    g._cacheKey = key;
    g.computeBounds();
    GEO_CACHE.set(key, g);
  }
  return g;
}
// Enough sides for a round thing of this radius to look round from the gameplay camera. Shapes asked for with fewer
// than eight sides (grass blades, pyramids, thin sticks) are meant to be simple and stay so.
const sides = (r, asked) => (asked < 8 || r < 0.12 ? asked : Math.max(asked, Math.round(10 + 14 * Math.min(1, r))));
const qk = (n) => Math.round(n * 10000);
const beveledBox = (w = 1, h = 1, d = 1, b = 0.08) =>
  cachedGeo(`bb:${qk(w)}:${qk(h)}:${qk(d)}:${qk(b)}`, () => rawBeveledBox(w, h, d, b));
const box = (w = 1, h = 1, d = 1) => cachedGeo(`box:${qk(w)}:${qk(h)}:${qk(d)}`, () => rawBox(w, h, d));
const sphere = (r = 0.5, w = 10, h = 7) =>
  cachedGeo(`sph:${qk(r)}:${w}:${h}`, () => rawSphere(r, sides(r, w), r > 0.3 ? Math.max(h, 9) : h));
const cylinder = (rt = 0.5, rb = 0.5, h = 1, segs = 12, open = false) =>
  cachedGeo(`cyl:${qk(rt)}:${qk(rb)}:${qk(h)}:${segs}:${open ? 1 : 0}`, () =>
    rawCylinder(rt, rb, h, sides(Math.max(rt, rb), segs), open),
  );
const cone = (r = 0.5, h = 1, segs = 10) =>
  cachedGeo(`cone:${qk(r)}:${qk(h)}:${segs}`, () => rawCone(r, h, sides(r, segs)));
const octahedron = (r = 1) => cachedGeo(`oct:${qk(r)}`, () => rawOctahedron(r));
const torus = (r = 0.5, tube = 0.12, radSegs = 6, tubSegs = 16, arc = TAU) =>
  cachedGeo(`tor:${qk(r)}:${qk(tube)}:${radSegs}:${tubSegs}:${qk(arc)}`, () =>
    rawTorus(r, tube, Math.max(5, radSegs), Math.max(tubSegs, r > 0.3 ? 22 : 12), arc),
  );
const sculptedRock = (w = 1, h = 1, d = 1, seed = 1, round = false) => {
  const s = (Math.abs(Math.round(seed)) & 15) + 1;
  return cachedGeo(`rk:${qk(w)}:${qk(h)}:${qk(d)}:${s}:${round ? 1 : 0}`, () => rawSculptedRock(w, h, d, s, round));
};
const wornSlab = (w, h, d, seed = 1, round = false) => {
  const s = Math.abs(Math.round(seed)) & 7;
  return cachedGeo(`slab:${qk(w)}:${qk(h)}:${qk(d)}:${s}:${round ? 1 : 0}`, () => rawWornSlab(w, h, d, s, round));
};
const sculptedCrystal = (w = 1, h = 1, d = 1, seed = 1) => {
  const s = (Math.abs(Math.round(seed)) & 15) + 1;
  return cachedGeo(`cr:${qk(w)}:${qk(h)}:${qk(d)}:${s}`, () => rawSculptedCrystal(w, h, d, s));
};
const sculptedCap = (r = 1, h = 0.5, seed = 1) => {
  const s = (Math.abs(Math.round(seed)) & 15) + 1;
  return cachedGeo(`cap:${qk(r)}:${qk(h)}:${s}`, () => rawSculptedCap(r, h, s));
};
const snowCoat = (sourceGeo, lift = 0.025, minNy = 0.45) =>
  sourceGeo?._cacheKey
    ? cachedGeo(`sc:${sourceGeo._cacheKey}:${qk(lift)}:${qk(minNy)}`, () => rawSnowCoat(sourceGeo, lift, minNy))
    : rawSnowCoat(sourceGeo, lift, minNy);

// A soft rise of ground, 1 wide and 1 high (scale it): it leaves the ground at a level angle, so no edge shows.
const knoll = () =>
  cachedGeo("knoll", () =>
    rawLathe(
      Array.from({ length: 9 }, (_, i) => {
        const t = i / 8;
        return [Math.max(0.002, 0.5 * (1 - t)), 0.5 - 0.5 * Math.cos(Math.PI * t)];
      }),
      20,
    ),
  );
// A rounded clump of leaves or blossom about 1 across
const leafClump = (seed = 1) => {
  const s = (Math.abs(Math.round(seed)) % 6) + 1;
  return cachedGeo(`clump:${s}`, () => {
    const g = rawSphere(0.5, 12, 8);
    const pos = g.positions;
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]];
      const swell = 1 + 0.1 * Math.sin(x * 9 + s * 2.1) * Math.cos(z * 8 - s) + 0.06 * Math.sin(y * 11 + s * 1.7);
      pos[i] = x * swell;
      pos[i + 1] = y * swell * (y < 0 ? 0.62 : 0.94);
      pos[i + 2] = z * swell;
    }
    g.computeNormals();
    return g;
  });
};
export const RL_BIOME_LOOK = GLAZES;
export const RL_BIOME_TINT = Object.fromEntries(Object.entries(GLAZES).map(([id, look]) => [id, hexColor(look.trim)]));

function place(parent, geometry, material, x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  const m = new MeshNode(geometry, material);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.scale.set(sx, sy, sz);
  parent.add(m);
  return m;
}

/** A tree crown of overlapping clumps, `w` wide and `h` high round its middle: the last materials light its top. */
function leafCrown(parent, mats, w, h, x, y, z, seed = 1, clumps = 9) {
  place(parent, leafClump(seed), mats[0], x, y, z, seed, w * 0.78, h * 0.86, w * 0.78);
  for (let k = 0; k < clumps; k++) {
    // golden-angle spiral from the rim up to the top
    const t = (k + 0.5) / clumps;
    const a = k * 2.39996 + seed;
    const r = Math.sqrt(1 - t * t) * w * 0.34;
    const size = w * (0.46 - t * 0.12);
    const m = mats[Math.min(mats.length - 1, Math.floor((t * 0.75 + (((seed + k * 7) % 5) / 5) * 0.35) * mats.length))];
    place(
      parent,
      leafClump(seed + k),
      m,
      x + Math.cos(a) * r,
      y - h * 0.16 + t * h * 0.46,
      z + Math.sin(a) * r,
      a,
      size,
      size * 0.86,
      size,
    );
  }
}

/** One side of the rim, left open at its gate: two halves of `len` in all with `gap` between them. */
function openRail(parent, build, material, len, gap, alongX, off, y, rx = 0, rz = 0) {
  const half = (len - gap) / 2;
  for (const s of [-1, 1]) {
    const at = s * (gap / 2 + half / 2);
    place(parent, build(half), material, alongX ? at : off, y, alongX ? off : at, 0, 1, 1, 1, rx, rz);
  }
}

/** The low step in each of the four gates that ties the road inside to the bridge outside. */
function gateSills(parent, material, W, H, width, h = 0.2) {
  for (const s of [-1, 1]) {
    place(parent, beveledBox(width, h, 1.6, 0.05), material, 0, h / 2, s * (H + 0.86));
    place(parent, beveledBox(1.6, h, width, 0.05), material, s * (W + 0.86), h / 2, 0);
  }
}

/** True when a circle of radius `r` centered at `(x, z)` lies strictly outside the walkable `[-W, W] x [-H, H]` box. */
function safeExterior(x, z, r, W, H, pad = 0.35) {
  return Math.abs(x) - r >= W + pad || Math.abs(z) - r >= H + pad;
}

export {
  GEO_CACHE,
  box,
  sphere,
  beveledBox,
  cylinder,
  cone,
  octahedron,
  torus,
  sculptedRock,
  wornSlab,
  sculptedCrystal,
  sculptedCap,
  snowCoat,
  knoll,
  leafClump,
  leafCrown,
  place,
  openRail,
  gateSills,
  safeExterior,
};
