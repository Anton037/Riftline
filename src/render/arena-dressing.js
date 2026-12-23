import { GLAZES, FINISH } from "./palette.js";
import { worldMaterial, emissiveMaterial } from "./materials.js";
import { TAU } from "../core/util.js";
import { MeshNode } from "../engine/scene.js";
import { mergeGeometries } from "../engine/geometry.js";
import { place, cylinder, octahedron, cone, torus, sculptedRock, sculptedCap } from "./arena-kit.js";

function clearOfObstacles(obstacles, x, z, pad = 0.85) {
  for (const ob of obstacles) {
    if (ob.t === "c") {
      if (Math.hypot(x - ob.x, z - ob.y) < ob.r + pad) return false;
    } else if (Math.abs(x - ob.x) < ob.w + pad && Math.abs(z - ob.y) < ob.h + pad) {
      return false;
    }
  }
  return true;
}

function clearOfHazards(layout, x, z, pad = 0.65) {
  if (!layout) return true;
  for (const s of layout.ice || []) {
    if (Math.hypot(x - s.x, z - s.y) < (s.r || 2) + pad) return false;
  }
  for (const p of layout.acid || []) {
    if (Math.hypot(x - p.x, z - p.y) < (p.r || 2) + pad) return false;
  }
  // portals are pairs of mouths ({ ax, ay, bx, by }), not points
  for (const g of layout.portals || []) {
    const clear = (g.r || 1.2) + pad + 0.4;
    if (Math.hypot(x - g.ax, z - g.ay) < clear || Math.hypot(x - g.bx, z - g.by) < clear) return false;
  }
  return true;
}

/** 3D floor edge micro-dressing (maxY <= 0.44 strictly below 0.8) along arena perimeter & corners. */
function buildEdgeDressing(view, biome, W, H, obstacles, rng, layout = null) {
  const props = view.sceneryGroup;
  const look = GLAZES[biome.id] || GLAZES.blossomMeadow;
  const count = 28;
  const floraMat = worldMaterial({
    color: biome.id === "mossBog" ? 0x387c54 : biome.id === "blossomMeadow" ? 0x6b8a42 : 0x568268,
    surface: "organic",
    wakeReact: 1.0,
    doubleSide: true,
  });
  const capMat = worldMaterial({ color: 0x2b6b4d, surface: "organic" });
  const stoneMat = worldMaterial({
    color:
      biome.id === "snowRidge"
        ? 0xd6eefc
        : biome.id === "emberHill"
          ? 0x362426
          : biome.id === "sunDunes"
            ? 0xbe7e4c
            : biome.id === "starHall"
              ? 0x221946
              : 0x7a8062,
    surface: biome.id === "sunDunes" ? "sandstone" : "stone",
  });
  const daisyMat = worldMaterial({ color: 0xfaf6ec, surface: "organic" });
  const butterMat = worldMaterial({ color: 0xffd23c, surface: "organic" });
  const glowMat = emissiveMaterial({ color: look.accent, emissiveIntensity: 1.1 });
  // Edge glow stones also pool a little light around them (render/ambient-life-view.js)
  glowMat.glowHex = look.accent;
  const accents = [];
  buildGrassTufts(props, biome.id, W, H, obstacles, rng, layout);

  for (let i = 0; i < count; i++) {
    const side = i % 4;
    const u = rng.range(-0.92, 0.92);
    const inset = rng.range(0.42, 1.18);
    const px = side < 2 ? u * (W - 0.8) : (side === 2 ? -1 : 1) * (W - inset);
    const pz = side >= 2 ? u * (H - 0.8) : (side === 0 ? -1 : 1) * (H - inset);
    if (
      Math.hypot(px, pz - 2) < 3.6 ||
      !clearOfObstacles(obstacles, px, pz, 0.9) ||
      !clearOfHazards(layout, px, pz, 0.65)
    )
      continue;
    if (accents.some((spot) => Math.hypot(spot.x - px, spot.z - pz) < 1.6)) continue;
    accents.push({ x: px, z: pz });
    const rot = rng.range(0, TAU);

    if (biome.id === "blossomMeadow") {
      // Blossom Meadow: clover clumps with a daisy or buttercup, and the odd mossy pebble (maxY <= 0.34)
      if (i % 3 === 0) {
        // two small mossy pebbles (big pale ones read as holes in the grass from the camera)
        place(props, sculptedRock(0.28, 0.12, 0.24, i * 7 + 3, true), stoneMat, px, 0, pz, rot);
        place(props, sculptedRock(0.18, 0.09, 0.16, i * 7 + 5, true), stoneMat, px + 0.2, 0, pz + 0.1, rot);
      } else {
        place(props, cone(0.08, 0.3, 5), floraMat, px + 0.1, 0.14, pz, rot, 1, 1, 1, 0.18, -0.22);
        place(props, cone(0.07, 0.26, 5), floraMat, px - 0.08, 0.12, pz + 0.07, rot + 0.7, 1, 1, 1, -0.2, 0.16);
        place(props, octahedron(0.07), i % 2 ? daisyMat : butterMat, px, 0.3, pz, rot, 1, 0.55, 1);
      }
    } else if (biome.id === "snowRidge") {
      // Organic sculpted perimeter snowdrifts & tiny sparkling frost-crystal clusters (maxY <= 0.4)
      place(props, sculptedRock(1.12, 0.22, 0.78, i * 7 + 3, true), stoneMat, px, 0, pz, rot);
      if (i % 2 === 0) {
        place(props, octahedron(0.13), glowMat, px + 0.18, 0.2, pz - 0.1, rot, 0.75, 1.15, 0.75);
      }
    } else if (biome.id === "mossBog") {
      // Dry mossy forest floor tufts: splayed wake-parting reed/fern blades & domed woodland toadstools (maxY <= 0.42)
      if (i % 2 === 0) {
        place(props, cone(0.075, 0.35, 5), floraMat, px + 0.11, 0.16, pz, rot, 1, 1, 1, 0.18, -0.22);
        place(props, cone(0.068, 0.29, 5), floraMat, px - 0.09, 0.13, pz + 0.08, rot + 0.7, 1, 1, 1, -0.22, 0.16);
        place(props, cone(0.058, 0.23, 5), floraMat, px + 0.02, 0.11, pz - 0.1, rot + 1.5, 1, 1, 1, -0.18, -0.18);
      } else {
        place(props, cylinder(0.052, 0.072, 0.17, 6), stoneMat, px, 0.085, pz, rot, 1, 1, 1, 0.08);
        place(props, sculptedCap(0.24, 0.16, i * 11 + 5), capMat, px, 0.15, pz, rot);
        place(props, octahedron(0.075), glowMat, px + 0.18, 0.09, pz - 0.09, rot, 1.0, 0.7, 1.0);
      }
    } else if (biome.id === "starHall") {
      // Levitating obsidian & brass pebble motes hovering just above the edges (maxY <= 0.4)
      place(props, octahedron(0.14), stoneMat, px, 0.22, pz, rot, 1.1, 0.65, 1.1);
      if (i % 2 === 0) {
        place(props, octahedron(0.08), glowMat, px + 0.18, 0.3, pz - 0.12, rot);
      }
    } else if (biome.id === "emberHill") {
      // Jagged volcanic basalt outcrops, cooled hexagonal flagstones & warm ember pebbles (maxY <= 0.34)
      if (i % 2 === 0) {
        place(props, sculptedRock(0.76, 0.22, 0.64, i * 13 + 7, false), stoneMat, px, 0, pz, rot);
      } else {
        place(props, cylinder(0.32, 0.4, 0.13, 6).toFlatShaded(), stoneMat, px, 0.065, pz, rot);
      }
      if (i % 3 === 0) {
        place(props, octahedron(0.09), glowMat, px + 0.15, 0.15, pz, rot);
      }
    } else {
      // Sun Dunes: wind-carved sandstone boulders & turquoise desert-glass pebbles (maxY <= 0.36)
      place(props, sculptedRock(0.68, 0.23, 0.52, i * 9 + 5, true), stoneMat, px, 0, pz, rot);
      if (i % 2 === 0) {
        place(props, octahedron(0.11), glowMat, px - 0.18, 0.13, pz + 0.1, rot, 0.8, 1.15, 0.8);
      }
    }
  }
}

// Short grass and flower tufts along the edges that sway in the wind and part when walked through. Each outdoor biome
// has its own kind; Star Hall is indoors and Ember Hill is bare rock, so they have none.
const TUFTS = {
  blossomMeadow: { blade: 0x7a964a, tip: 0xffb4cc, n: 20 },
  snowRidge: { blade: 0xb89a5a, tip: null, n: 14 },
  mossBog: { blade: 0x4f8a56, tip: 0xf2d27a, n: 20 },
  sunDunes: { blade: 0x9aa860, tip: 0xf4b8c8, n: 16 },
};

function buildGrassTufts(props, biomeId, W, H, obstacles, rng, layout) {
  const spec = TUFTS[biomeId];
  if (!spec) return;
  // Wind sway reads world height, so every tuft is baked into one world-space mesh per material (two draws in all).
  const blades = [],
    tips = [];
  for (let i = 0; i < spec.n; i++) {
    const side = i % 4;
    const u = rng.range(-0.94, 0.94);
    const inset = rng.range(0.35, 1.6);
    const px = side < 2 ? u * (W - 0.6) : (side === 2 ? -1 : 1) * (W - inset);
    const pz = side >= 2 ? u * (H - 0.6) : (side === 0 ? -1 : 1) * (H - inset);
    if (
      Math.hypot(px, pz - 2) < 3.6 ||
      !clearOfObstacles(obstacles, px, pz, 0.7) ||
      !clearOfHazards(layout, px, pz, 0.5)
    )
      continue;
    const count = 4 + (i % 3);
    const rot = rng.range(0, TAU);
    for (let b = 0; b < count; b++) {
      const a = rot + (b / count) * TAU;
      const h = rng.range(0.26, 0.44);
      const lean = rng.range(0.16, 0.34);
      const ox = Math.cos(a) * 0.07,
        oz = Math.sin(a) * 0.07;
      blades.push(
        cone(0.032, h, 4)
          .translate(0, h * 0.5, 0)
          .rotateX(lean * Math.sin(a))
          .rotateZ(-lean * Math.cos(a))
          .translate(px + ox, 0, pz + oz),
      );
      if (spec.tip != null && b % 2 === 0)
        tips.push(
          octahedron(0.035)
            .scale(1, 0.8, 1)
            .translate(
              px + ox + Math.cos(a) * h * Math.sin(lean),
              h * 0.96,
              pz + oz + Math.sin(a) * h * Math.sin(lean),
            ),
        );
    }
  }
  if (blades.length)
    props.add(
      new MeshNode(
        mergeGeometries(blades),
        worldMaterial({ color: spec.blade, surface: "organic", reedWind: 2, doubleSide: true }),
      ),
    );
  if (tips.length)
    props.add(new MeshNode(mergeGeometries(tips), worldMaterial({ color: spec.tip, surface: "organic", reedWind: 2 })));
}

/** Richly dressed miniature Home/Workshop Home Plinth (maxY <= 0.42) under (0, 0, 0) on the Home screen. */
function buildMenuPlinth(view, biome) {
  const props = view.sceneryGroup;
  const look = GLAZES[biome.id] || GLAZES.blossomMeadow;
  const deckMat = worldMaterial({ color: 0xa87a50, surface: "wood" });
  const stoneMat = worldMaterial({ color: look.base, surface: "stone" });
  const trimMat = worldMaterial({ color: FINISH.brass, surface: "metal" });
  const copperMat = worldMaterial({ color: FINISH.copper, surface: "metal" });
  const glowMat = emissiveMaterial({ color: look.light || look.accent, emissiveIntensity: 1.26 });

  // a round wooden deck, whatever land the camp stands in
  place(props, cylinder(1.92, 2.06, 0.085, 24), deckMat, 0, 0.042, 0);
  place(props, torus(1.94, 0.036, 5, 28), trimMat, 0, 0.082, 0, 0, 1, 1, 1, Math.PI / 2);
  place(props, torus(1.32, 0.024, 5, 24), copperMat, 0, 0.086, 0, 0, 1, 1, 1, Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4 + Math.PI * 0.25;
    const lx = Math.cos(a) * 2.02;
    const lz = Math.sin(a) * 2.02;
    place(props, cylinder(0.13, 0.17, 0.16, 6), trimMat, lx, 0.08, lz);
    place(props, octahedron(0.11), glowMat, lx, 0.24, lz, a, 0.9, 1.3, 0.9);
    place(props, cone(0.15, 0.1, 4), stoneMat, lx, 0.36, lz, a);
  }
}

export { buildEdgeDressing, buildMenuPlinth };
