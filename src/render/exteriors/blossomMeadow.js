// Exterior scenery around the arena. BIOME 1: BLOSSOM MEADOW — a sunny spring orchard on a gentle hill: a white
// picket fence with flower borders, lanterns on wooden posts, great blossom trees at the corners, a windmill to the
// north, an apiary to the east, a brook with a little stone bridge to the west and an old grove with a swing and
// wind chimes to the south, all under rolling green hills.
import { meadowLandmarks } from "../../data/meadow-landmarks.js";
import { box, lathe, mergeGeometries } from "../../engine/geometry.js";
import { Node, MeshNode } from "../../engine/scene.js";
import { Mat4 } from "../../engine/math.js";
import { worldMaterial } from "../materials.js";
import { beveledBox, cone, cylinder, knoll, leafCrown, octahedron, place, sculptedRock, torus } from "../arena-kit.js";

// How far the brook's middle strays from its straight course, dz metres along it from the bridge (floor.js has the same).
export const brookBend = (dz) => {
  const t = Math.min(1, Math.max(0, (Math.abs(dz) - 9) / 7));
  return 0.75 * Math.sin(dz * 0.28) - 2.6 * t * t * (3 - 2 * t);
};

const FLOWER_COLS = [0xff8fb0, 0xffd35c, 0xfff6f0, 0xc9a4ff, 0xff7a6a];

export function buildBlossomMeadow(view, W, H, mat, glow) {
  const scenery = view.sceneryGroup;
  const turf = mat("organic", 0x6f8d4a);
  const turfDark = mat("organic", 0x5f7c40);
  const bridgeWood = mat("wood", 0x9a7650);
  const picket = mat("wood", 0xf4ece0);
  const post = mat("wood", 0x7a5638);
  const bark = mat("wood", 0x6a4a34);
  const plaster = mat("stone", 0xeee2c8);
  const fieldstone = mat("stone", 0xb3a58e);
  const roofTile = mat("wood", 0xa65a3a);
  const sailCloth = mat("cloth", 0xf6efe0);
  const straw = mat("organic", 0xa88a5c);
  const strawDark = mat("organic", 0x5e4426);
  const lavender = mat("organic", 0xa98ae0);
  const lily = mat("organic", 0x4f7a42);
  const blossomMats = [0xf28fb4, 0xf6a8c4, 0xfcd0de].map((c) => mat("organic", c));
  const leafMats = [0x4b6136, 0x5c7340, 0x6f8748].map((c) => mat("organic", c));
  const flowerMats = FLOWER_COLS.map((c) => mat("organic", c));
  const grass = worldMaterial({ color: 0x6b8a42, surface: "organic", reedWind: true, doubleSide: true });
  const lamp = glow(0xffd890, 1.2);
  const winGlow = glow(0xffc870, 1.05);

  const flowerTuft = (parent, x, z, k, scale = 1) => {
    place(parent, cone(0.16 * scale, 0.5 * scale, 4), grass, x, 0.25 * scale, z, k * 1.3);
    place(parent, octahedron(0.1 * scale), flowerMats[k % flowerMats.length], x + 0.06, 0.52 * scale, z, k, 1, 0.6, 1);
  };

  // A grassy bank with a white picket fence along it, flowers and grass tufts at its foot, and lanterns on wooden
  // posts where the old bollards stood.
  const fenceRun = (cx, cz, len, alongX) => {
    place(scenery, beveledBox(alongX ? len : 0.95, 0.36, alongX ? 0.95 : len, 0.14), turf, cx, 0.18, cz);
    const n = Math.max(4, Math.round(len / 0.62));
    for (let i = 0; i <= n; i++) {
      const f = (i / n - 0.5) * len;
      const x = alongX ? cx + f : cx,
        z = alongX ? cz : cz + f;
      place(scenery, beveledBox(0.11, 0.78, 0.06, 0.02), picket, x, 0.72, z, alongX ? 0 : Math.PI / 2);
      place(scenery, cone(0.08, 0.14, 4), picket, x, 1.18, z, Math.PI / 4);
      if (i % 3 === 1) flowerTuft(scenery, x + (alongX ? 0.2 : 0.42), z + (alongX ? 0.42 : 0.2), i);
    }
    for (const y of [0.56, 0.92])
      place(scenery, beveledBox(alongX ? len : 0.05, 0.07, alongX ? 0.05 : len, 0.02), picket, cx, y, cz);
  };
  for (const side of [-1, 1]) {
    fenceRun(-(W + 2.9) / 2, side * (H + 0.62), W - 2.9, true);
    fenceRun((W + 2.9) / 2, side * (H + 0.62), W - 2.9, true);
    fenceRun(side * (W + 0.62), -(H + 2.9) / 2, H - 2.9, false);
    fenceRun(side * (W + 0.62), (H + 2.9) / 2, H - 2.9, false);
    for (const along of [-W + 2.4, -3.1, 3.1, W - 2.4]) lanternPost(scenery, along, side * (H + 0.9), post, lamp);
    for (const along of [-H + 2.4, -3.1, 3.1, H - 2.4]) lanternPost(scenery, side * (W + 0.9), along, post, lamp);
  }

  // 4 great blossom trees at the corners, their crowns swaying in the breeze
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W + 2.05);
      const cz = sz * (H + 2.05);
      place(scenery, knoll(), turfDark, cx, 0, cz, 0, 4, 0.5, 4.32);
      place(scenery, cylinder(0.34, 0.52, 2.6, 8), bark, cx, 1.3, cz);
      place(scenery, cylinder(0.16, 0.24, 1.4, 6), bark, cx + sx * 0.4, 2.5, cz, 0, 1, 1, 1, 0, -sx * 0.6);
      const crown = new Node();
      crown.position.set(cx, 3.4, cz);
      scenery.add(crown);
      leafCrown(crown, blossomMats, 4.0, 2.9, 0, 0.35, 0, 5 + sx + sz * 2, 13);
      view.rlAnim.push({ o: crown, k: "sway", s: 0.9 + (sx + 2) * 0.07, a: 0.025, ph: sx * 1.3 + sz * 2.1 });
      for (let k = 0; k < 6; k++) {
        const a = k * 1.05 + sz;
        flowerTuft(scenery, cx + Math.cos(a) * 1.35, cz + Math.sin(a) * 1.35, k + 2);
      }
    }
  }

  const spots = meadowLandmarks(W, H);
  const station = ({ x, z }, angle = 0) => {
    const node = new Node();
    node.position.set(x, 0, z);
    node.rotation.y = angle;
    scenery.add(node);
    return node;
  };

  // 1. North — the windmill: a whitewashed tower on a fieldstone foot, a red shingled cap and four cloth sails
  // turning slowly toward the meadow, with a lit winGlow and a little door
  const mill = station(spots.windmill);
  place(mill, knoll(), turf, 0, 0, 0, 0, 7, 0.5, 6);
  place(mill, cylinder(1.9, 2.15, 0.9, 12), fieldstone, 0, 0.6, 0);
  place(mill, cylinder(1.45, 1.85, 4.6, 12), plaster, 0, 3.3, 0);
  place(mill, cone(1.85, 1.9, 12), roofTile, 0, 6.55, 0);
  place(mill, beveledBox(0.9, 1.4, 0.2, 0.05), mat("wood", 0x7a4a2e), 0, 1.7, 1.86);
  place(mill, beveledBox(0.6, 0.7, 0.12, 0.04), winGlow, 0, 3.9, 1.64);
  place(mill, beveledBox(0.78, 0.1, 0.16, 0.03), post, 0, 3.5, 1.68);
  const hub = new Node();
  hub.position.set(0, 5.2, 2.05);
  mill.add(hub);
  place(hub, cylinder(0.28, 0.28, 0.4, 8), post, 0, 0, 0, 0, 1, 1, 1, Math.PI / 2);
  for (let k = 0; k < 4; k++) {
    const arm = new Node();
    arm.rotation.z = (k / 4) * Math.PI * 2 + 0.3;
    hub.add(arm);
    place(arm, box(0.12, 3.2, 0.1), post, 0, 1.75, 0.18);
    place(arm, beveledBox(0.9, 2.6, 0.05, 0.02), sailCloth, 0.5, 1.95, 0.2);
    for (const y of [1.0, 1.65, 2.3, 2.95]) place(arm, box(1.0, 0.04, 0.06), post, 0.5, y, 0.24);
  }
  view.rlAnim.push({ o: hub, k: "wheel", s: 0.35 });
  for (let k = 0; k < 9; k++) flowerTuft(mill, -3 + k * 0.75, 2.6 + (k % 2) * 0.3, k, 1.1);

  // 2. East — the apiary: straw skeps on low benches, a bee-keeper's shed with a lantern, and lavender beds
  const apiary = station(spots.apiary, Math.PI / 2);
  place(apiary, knoll(), turf, 0, 0, 0, 0, 7.6, 0.5, 4.2);
  const skep = lathe(
    [
      [0.55, 0],
      [0.58, 0.26],
      [0.5, 0.52],
      [0.36, 0.74],
      [0.17, 0.88],
      [0.02, 0.92],
    ],
    12,
  );
  for (const x of [-2.8, -1.3, 1.3, 2.8]) {
    place(apiary, beveledBox(1.3, 0.12, 1.0, 0.03), post, x, 0.6, 0.6);
    for (const dx of [-0.5, 0.5]) place(apiary, cylinder(0.05, 0.06, 0.5, 6), post, x + dx, 0.32, 0.6);
    place(apiary, skep, straw, x, 0.66, 0.6);
    for (const ry of [0.22, 0.46, 0.68])
      place(apiary, torus(0.54 - ry * 0.36, 0.035, 4, 14), strawDark, x, 0.66 + ry, 0.6, 0, 1, 1, 1, Math.PI / 2);
    place(apiary, beveledBox(0.18, 0.08, 0.06, 0.02), mat("wood", 0x3a2616), x, 0.72, 1.17);
  }
  place(apiary, beveledBox(2.0, 1.9, 1.6, 0.08), mat("wood", 0x9a6a42), 0, 1.0, -0.9);
  for (const s of [-1, 1])
    place(apiary, beveledBox(2.4, 0.1, 1.2, 0.03), roofTile, 0, 2.2, -0.9 + s * 0.42, 0, 1, 1, 1, s * 0.55);
  place(apiary, beveledBox(0.45, 0.45, 0.08, 0.03), winGlow, 0.45, 1.25, -0.08);
  lanternPost(apiary, -1.2, -0.2, post, lamp);
  for (let k = 0; k < 10; k++) {
    place(apiary, cone(0.2, 0.5, 5), lavender, -3.6 + k * 0.8, 0.25, 1.65 + (k % 2) * 0.2, k);
  }

  // 3. West — the brook: the floor shader draws the water winding past the fence (floor.js, brookBend); here are the
  // humped wooden bridge that carries the west path over it, with reeds, lily pads and boulders along the banks
  const brook = station(spots.brook, Math.PI / 2);
  const planks = 9;
  for (let k = 0; k < planks; k++) {
    const f = (k / (planks - 1)) * 2 - 1;
    const plank = beveledBox(2.1, 0.1, 0.36, 0.03);
    place(brook, plank, bridgeWood, 0, 0.2 + 0.42 * (1 - f * f), 0.3 + f * 1.5, 0, 1, 1, 1, f * 0.52);
  }
  for (const side of [-1, 1]) {
    for (const f of [-1, 0, 1]) {
      const y = 0.2 + 0.42 * (1 - f * f);
      place(brook, cylinder(0.07, 0.08, 0.86, 6), post, side * 0.98, y + 0.4, 0.3 + f * 1.42);
    }
    for (const f of [-0.5, 0.5])
      place(brook, beveledBox(0.08, 0.09, 1.56, 0.02), post, side * 0.98, 1.24, 0.3 + f * 1.42, 0, 1, 1, 1, f * 0.56);
    for (const f of [-1, 1])
      place(brook, sculptedRock(0.62, 0.36, 0.5, 5 + f + side, true), fieldstone, side * 1.24, 0, 0.3 + f * 1.36);
  }
  // station x runs along the stream (world z = 2.2 - x), station z across it (world x)
  for (const [k, x] of [-6.6, -5.2, -3.4, -2.2, 2.4, 3.9, 5.6, 7.2].entries()) {
    const mid = 0.3 + brookBend(-x);
    const side = k % 2 ? 1 : -1;
    place(brook, cylinder(0.24 + (k % 3) * 0.05, 0.24, 0.025, 9), lily, x, 0.03, mid - side * 0.42);
    if (k % 3 === 0) place(brook, octahedron(0.11), flowerMats[2], x + 0.05, 0.1, mid - side * 0.42, 0, 1, 0.6, 1);
    place(brook, sculptedRock(0.7, 0.34, 0.55, 3 + k, true), fieldstone, x + 0.7, 0, mid + side * 1.18);
    for (let j = 0; j < 4; j++) {
      const h = 0.7 + ((k + j) % 3) * 0.16;
      place(brook, cone(0.06, h, 4), grass, x + (j - 1.5) * 0.17, h * 0.5, mid + side * (1.12 + (j % 2) * 0.16), j);
    }
  }
  lanternPost(brook, 1.5, 2.3, post, lamp);

  // 4. South — the old grove: a great gnarled blossom tree with a rope swing and a wooden wind chime, a bench and a
  // lantern beside it
  const grove = station(spots.grove, Math.PI);
  place(grove, knoll(), turfDark, 0, 0, 0, 0, 7.6, 0.6, 5);
  place(grove, cylinder(0.55, 0.85, 3.4, 9), bark, 0, 1.7, -0.4);
  place(grove, cylinder(0.22, 0.32, 2.6, 7), bark, 1.2, 3.4, -0.4, 0, 1, 1, 1, 0, -0.95);
  place(grove, cylinder(0.2, 0.3, 2.2, 7), bark, -1.0, 3.5, -0.4, 0, 1, 1, 1, 0, 0.9);
  const groveCrown = new Node();
  groveCrown.position.set(0, 4.9, -0.4);
  grove.add(groveCrown);
  leafCrown(groveCrown, blossomMats, 6.2, 3.6, 0, 0.4, 0, 21, 16);
  view.rlAnim.push({ o: groveCrown, k: "sway", s: 0.8, a: 0.02, ph: 0.7 });
  const swing = new Node();
  swing.position.set(2.0, 4.0, -0.2);
  grove.add(swing);
  for (const dz of [-0.32, 0.32]) place(swing, cylinder(0.02, 0.02, 3.0, 4), mat("cloth", 0xc8b08a), 0, -1.5, dz);
  place(swing, beveledBox(0.42, 0.08, 0.9, 0.02), post, 0, -3.0, 0);
  view.rlAnim.push({ o: swing, k: "swing", s: 0.9, a: 0.09, ph: 0.4 });
  for (const [i, len] of [0.9, 0.75, 0.62, 0.5].entries()) {
    const chime = new Node();
    chime.position.set(-1.7 + i * 0.18, 3.6, 0.1);
    grove.add(chime);
    place(chime, cylinder(0.008, 0.008, 0.3, 3), mat("cloth", 0xc8b08a), 0, -0.15, 0);
    place(chime, cylinder(0.05, 0.05, len, 6), mat("wood", 0xc89a62), 0, -0.3 - len * 0.5, 0);
    view.rlAnim.push({ o: chime, k: "swing", s: 1.2 + i * 0.2, a: 0.08 + i * 0.015, ph: i * 1.1 });
  }
  place(grove, beveledBox(1.8, 0.1, 0.5, 0.03), post, -2.6, 0.55, 1.1);
  for (const dx of [-0.75, 0.75]) place(grove, beveledBox(0.1, 0.5, 0.45, 0.02), post, -2.6 + dx, 0.28, 1.1);
  lanternPost(grove, 3.2, 1.4, post, lamp);
  for (let k = 0; k < 8; k++) flowerTuft(grove, -3.4 + k * 0.95, 1.9 + (k % 2) * 0.35, k + 1, 1.1);

  // Rolling green hills beyond the fence with small trees and a farmhouse in the distance
  for (const [px, pz, w, h, seed] of [
    [-W - 10, -H - 7, 12, 3.2, 31],
    [W + 10, -H - 8, 13, 3.8, 33],
    [-W - 11, H + 6, 12, 3.0, 35],
    [W + 10, H + 7, 12, 3.4, 37],
    [0, -H - 14, 18, 4.2, 39],
    [0, H + 14, 16, 3.0, 41],
  ]) {
    place(scenery, knoll(), seed % 4 === 1 ? turf : turfDark, px, -0.1, pz, 0, w * 1.5, h, w * 1.1);
    for (let k = 0; k < 2; k++) {
      const tx = px + (k - 0.5) * w * 0.34,
        tz = pz + (k ? -1 : 1) * 0.8;
      place(scenery, cylinder(0.14, 0.2, 1.1, 6), bark, tx, h * 0.7 + 0.35, tz);
      leafCrown(scenery, k ? blossomMats : leafMats, 2.0, 1.7, tx, h * 0.7 + 1.35, tz, seed + k, 7);
    }
  }
  const farm = station({ x: W + 9.5, z: H + 5.2 }, -0.6);
  place(farm, beveledBox(3.0, 1.8, 2.2, 0.08), plaster, 0, 2.9, 0);
  for (const s of [-1, 1])
    place(farm, beveledBox(3.4, 0.12, 1.5, 0.03), roofTile, 0, 4.1, s * 0.55, 0, 1, 1, 1, s * 0.6);
  place(farm, beveledBox(0.5, 0.5, 0.08, 0.03), winGlow, -0.6, 3.0, 1.12);
  place(farm, beveledBox(0.35, 1.2, 0.35, 0.04), fieldstone, 0.9, 4.5, 0.2);

  // Wind-swayed grass and the pulsing lamp glass can't go through the shared static merge, so each is baked into a
  // single mesh here (one draw each instead of one per tuft or lantern).
  const animated = new Set((view.rlAnim || []).map((a) => a.o));
  bakeMaterial(scenery, grass, animated);
  bakeMaterial(scenery, lamp, animated);
  return lamp;
}

function bakeMaterial(root, material, animated) {
  root.updateWorldMatrix(true);
  const inv = root.worldMatrix.clone().invert();
  const nodes = [];
  const walk = (node) => {
    if (animated.has(node)) return;
    if (node.isMesh && node.material === material) nodes.push(node);
    for (const c of node.children) walk(c);
  };
  walk(root);
  if (nodes.length < 2) return;
  const rel = new Mat4();
  const geos = nodes.map((node) => {
    rel.multiplyMatrices(inv, node.worldMatrix);
    const parent = node.parent;
    parent.children.splice(parent.children.indexOf(node), 1);
    node.parent = null;
    return node.geometry.clone().applyMatrix4(rel);
  });
  root.add(new MeshNode(mergeGeometries(geos), material));
}

// A wooden post with a little lantern hanging from a crook, glowing warm (its light pools on the grass below)
function lanternPost(parent, x, z, post, lamp) {
  place(parent, cylinder(0.07, 0.09, 1.6, 6), post, x, 0.8, z);
  place(parent, box(0.36, 0.05, 0.05), post, x + 0.15, 1.58, z);
  place(parent, cylinder(0.01, 0.01, 0.16, 3), post, x + 0.3, 1.48, z);
  place(parent, beveledBox(0.16, 0.05, 0.16, 0.02), post, x + 0.3, 1.39, z);
  place(parent, octahedron(0.12), lamp, x + 0.3, 1.25, z, 0, 1, 1.3, 1);
}
