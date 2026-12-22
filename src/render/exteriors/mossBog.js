// Exterior scenery around the arena. BIOME 3: MOSS BOG — Stilt-Boardwalk Piers, Bog Huts, Lily Pads & Fungi
import { worldMaterial } from "../materials.js";
import {
  place,
  beveledBox,
  cylinder,
  torus,
  cone,
  octahedron,
  safeExterior,
  sculptedCap,
  openRail,
  gateSills,
} from "../arena-kit.js";
import { box, mergeGeometries } from "../../engine/geometry.js";
import { Node, MeshNode } from "../../engine/scene.js";
import { TAU } from "../../core/util.js";

// How wide the rim stands open where the road leaves (the pier beyond is 3.1)
const GATE = 3.2;

export function buildMossBogExterior({ view, props, W, H, rng, mat, glow, accentGlow }) {
  const capJade = mat("organic", 0x2c8c68);
  const capAmber = mat("organic", 0xc4883e);
  const capTeal = mat("organic", 0x2b847e);
  const stemLight = mat("organic", 0x7e987a);
  const barkMat = mat("wood", 0x2c382c);
  const timberMat = mat("wood", 0x4c3a28);
  const padMat = mat("organic", 0x2e6e48);
  const mossRoof = mat("organic", 0x2f5a3c);
  const reedMat = worldMaterial({ color: 0x3e7852, surface: "organic", reedWind: true, doubleSide: true });
  const sporeLamp = glow(0xffe08a, 1.24);
  const lotusGlow = glow(0xff9ec4, 1.18);

  // Bespoke Perimeter: Braided Mossy Cypress Roots & Crooked Weathered Boardwalk Pilings with Rope Railings
  for (const sz of [-1, 1]) {
    const zRoot = sz * (H + 0.72);
    openRail(props, (l) => beveledBox(l, 0.42, 0.88, 0.14), mossRoof, W * 2 + 2.0, GATE, true, zRoot, 0.21);
    openRail(
      props,
      (l) => cylinder(0.055, 0.055, l, 6),
      timberMat,
      W * 2 + 1.6,
      GATE,
      true,
      sz * (H + 0.78),
      0.92,
      0,
      Math.PI / 2,
    );
    const pilings = Math.max(7, Math.round(W * 0.75));
    for (let p = 0; p <= pilings; p++) {
      const px = -W + (p / pilings) * (W * 2);
      if (Math.abs(px) < GATE / 2 - 0.1) continue;
      const tilt = ((p % 3) - 1) * 0.07;
      place(props, cylinder(0.13, 0.19, 1.16, 6), barkMat, px, 0.58, sz * (H + 0.78), p * 0.6, 1, 1, 1, 0, tilt);
      if (p % 3 === 1) {
        place(props, sculptedCap(0.28, 0.18, p * 13 + 7), capAmber, px, 1.18, sz * (H + 0.78));
      }
    }
  }
  for (const sx of [-1, 1]) {
    const xRoot = sx * (W + 0.72);
    openRail(props, (l) => beveledBox(0.88, 0.42, l, 0.14), mossRoof, H * 2 + 0.5, GATE, false, xRoot, 0.21);
    openRail(
      props,
      (l) => cylinder(0.055, 0.055, l, 6),
      timberMat,
      H * 2 + 0.4,
      GATE,
      false,
      sx * (W + 0.78),
      0.92,
      Math.PI / 2,
    );
    const pilings = Math.max(7, Math.round(H * 0.75));
    for (let p = 0; p <= pilings; p++) {
      const pz = -H + (p / pilings) * (H * 2);
      if (Math.abs(pz) < GATE / 2 - 0.1) continue;
      const tilt = ((p % 3) - 1) * 0.07;
      place(props, cylinder(0.13, 0.19, 1.16, 6), barkMat, sx * (W + 0.78), 0.58, pz, p * 0.5, 1, 1, 1, tilt, 0);
    }
  }

  gateSills(props, timberMat, W, H, GATE - 0.1, 0.26);

  // 4 Corner Landmarks: Glowing Spore-Lantern Corner Posts with Velvet Toadstool Hoods
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W + 1.85);
      const cz = sz * (H + 1.85);
      place(props, cone(1.35, 1.1, 7).toFlatShaded(), barkMat, cx, 0.55, cz);
      place(props, cylinder(0.22, 0.36, 3.35, 7), barkMat, cx, 1.78, cz, 0, 1, 1, 1, sz * 0.05, -sx * 0.05);
      place(props, sculptedCap(1.18, 0.68, 73), capJade, cx, 3.42, cz);
      place(props, cylinder(0.76, 0.52, 0.12, 9), accentGlow, cx, 3.43, cz);
      // Hanging bioluminescent spore-lantern pods
      for (const off of [-0.68, 0.68]) {
        place(props, cylinder(0.025, 0.025, 0.48, 5), timberMat, cx + off, 3.05, cz);
        place(props, octahedron(0.24), sporeLamp, cx + off, 2.68, cz, 0, 0.9, 1.35, 0.9);
      }
    }
  }

  // Weeping Bog-Willow Silhouettes with Swaying Bioluminescent Vine Curtains on the Northern & Flank Mists
  let willowIdx = 0;
  for (const [wx, wz] of [
    [-W * 0.28, -(H + 13.4)],
    [W * 0.3, -(H + 13.8)],
  ]) {
    if (safeExterior(wx, wz, 3.2, W, H, 0.6)) {
      place(props, cone(1.4, 1.6, 6), barkMat, wx, 0.8, wz);
      place(props, cylinder(0.32, 0.62, 6.4, 7), barkMat, wx, 3.2, wz, 0, 1, 1, 1, 0.08);
      const canopy = new Node();
      canopy.position.set(wx, 6.3, wz);
      place(canopy, sculptedCap(2.6, 1.45, 109), mossRoof, 0, 0, 0);
      for (let v = 0; v < 6; v++) {
        const va = (v / 6) * TAU;
        place(
          canopy,
          cylinder(0.05, 0.02, 2.6, 5),
          v % 2 === 0 ? accentGlow : mossRoof,
          Math.cos(va) * 1.8,
          -1.5,
          Math.sin(va) * 1.8,
        );
      }
      props.add(canopy);
      view.rlAnim.push({ o: canopy, k: "sway", s: 0.95 + willowIdx * 0.22, a: 0.055, ph: willowIdx * 1.9 });
      willowIdx++;
    }
  }

  // Slow-turning mossy wooden bog waterwheel mill beside the northeastern stilt hut
  const mwx = W * 0.42;
  const mwz = -(H + 8.6);
  if (safeExterior(mwx, mwz, 2.5, W, H, 0.55)) {
    place(props, cylinder(0.14, 0.2, 2.8, 6), barkMat, mwx - 0.55, 1.4, mwz);
    place(props, cylinder(0.14, 0.2, 2.8, 6), barkMat, mwx + 0.55, 1.4, mwz);
    const wheel = new Node();
    wheel.position.set(mwx, 1.85, mwz);
    place(wheel, torus(1.42, 0.1, 6, 14), timberMat, 0, 0, 0);
    place(wheel, cylinder(0.18, 0.18, 0.75, 6), barkMat, 0, 0, 0, 0, 1, 1, 1, Math.PI / 2);
    for (let p = 0; p < 8; p++) {
      const pa = (p / 8) * TAU;
      place(wheel, box(0.12, 2.8, 0.12), timberMat, 0, 0, 0, 0, 1, 1, 1, 0, pa);
      place(
        wheel,
        beveledBox(0.42, 0.14, 0.66, 0.03),
        p % 2 === 0 ? mossRoof : timberMat,
        Math.cos(pa) * 1.44,
        Math.sin(pa) * 1.44,
        0,
        0,
        1,
        1,
        1,
        0,
        pa + Math.PI / 2,
      );
    }
    props.add(wheel);
    view.rlAnim.push({ o: wheel, k: "wheel", s: 0.52 });
  }

  // 4 Cardinal Wooden Stilt-Boardwalk Piers extending over the glowing bog lagoon
  for (const sz of [-1, 1]) {
    const pz = sz * (H + 4.4);
    place(props, beveledBox(3.1, 0.24, 5.8, 0.06), timberMat, 0, 0.56, pz);
    for (const zOff of [-2.2, 0, 2.2]) {
      for (const xOff of [-1.35, 1.35]) {
        place(props, cylinder(0.14, 0.18, 1.45, 6), barkMat, xOff, 0.5, pz + zOff);
      }
    }
    for (const xOff of [-1.45, 1.45]) {
      const lz = sz * (H + 2.2);
      place(props, cylinder(0.12, 0.16, 2.7, 6), barkMat, xOff, 1.35, lz);
      place(props, sculptedCap(0.48, 0.28, 91), capJade, xOff, 2.68, lz);
      place(props, octahedron(0.22), sporeLamp, xOff, 2.52, lz);
    }
  }
  for (const sx of [-1, 1]) {
    const px = sx * (W + 4.4);
    place(props, beveledBox(5.8, 0.24, 3.1, 0.06), timberMat, px, 0.56, 0);
    for (const xOff of [-2.2, 0, 2.2]) {
      for (const zOff of [-1.35, 1.35]) {
        place(props, cylinder(0.14, 0.18, 1.45, 6), barkMat, px + xOff, 0.5, zOff);
      }
    }
  }

  // 36 Floating Lily Pads & Bioluminescent Water-Lotus Blossoms strictly on the exterior bog lagoon
  for (let i = 0; i < 36; i++) {
    const side = i % 4;
    const u = rng.range(-0.92, 0.92);
    const distL = rng.range(2.4, 7.2);
    const lx = side < 2 ? u * (W + 4) : (side === 2 ? -1 : 1) * (W + distL);
    const lz = side >= 2 ? u * (H + 4) : (side === 0 ? -1 : 1) * (H + distL);
    if ((side < 2 && Math.abs(lx) < 2.5) || (side >= 2 && Math.abs(lz) < 2.5)) continue;
    const pr = rng.range(0.55, 1.15);
    if (!safeExterior(lx, lz, pr + 0.5, W, H, 0.45)) continue;
    const a = i * 1.1;
    const sx = rng.range(0.84, 1.18);
    const sz = rng.range(0.82, 1.14);
    place(props, cylinder(pr, pr * 0.95, 0.08, 7), padMat, lx, 0.05, lz, a, sx, 1, sz);
    if (i % 2 === 0) {
      const cx = lx + Math.cos(a + 0.9) * pr * 0.92;
      const cz = lz + Math.sin(a + 0.9) * pr * 0.92;
      if (safeExterior(cx, cz, pr * 0.65, W, H, 0.45)) {
        place(props, cylinder(pr * 0.56, pr * 0.52, 0.07, 7), padMat, cx, 0.045, cz, a + 1.4, 1.12, 1, 0.88);
      }
    }
    if (i % 3 === 0) {
      place(props, octahedron(0.22), i % 6 === 0 ? lotusGlow : sporeLamp, lx, 0.18, lz, a, 1.15, 0.7, 1.15);
    }
  }

  // Helper: Cozy Stilt-Perched Bog Herbalist / Witch Lantern Hut
  const buildBogHut = (hx, hz, rad, ry = 0) => {
    if (!safeExterior(hx, hz, rad * 1.65, W, H, 0.5)) return;
    // Wooden stilts & deck
    for (let s = 0; s < 4; s++) {
      const sa = (s / 4) * TAU + 0.78;
      place(
        props,
        cylinder(0.14, 0.18, 1.6, 5),
        barkMat,
        hx + Math.cos(sa) * rad * 0.85,
        0.8,
        hz + Math.sin(sa) * rad * 0.85,
      );
    }
    place(props, cylinder(rad * 1.28, rad * 1.28, 0.22, 8), timberMat, hx, 1.45, hz);
    // Round timber cabin body + glowing amber potion windows
    place(props, cylinder(rad * 0.96, rad * 1.04, 2.0, 8), timberMat, hx, 2.55, hz, ry);
    place(props, box(rad * 1.15, 0.48, rad * 1.98), sporeLamp, hx, 2.55, hz, ry);
    // Curved mushroom-thatch roof + crooked chimney
    place(props, sculptedCap(rad * 1.48, rad * 0.96, Math.round(Math.abs(hx * 7 + hz))), mossRoof, hx, 3.45, hz);
    place(props, cylinder(0.16, 0.22, 1.3, 5), barkMat, hx + rad * 0.55, 4.35, hz - rad * 0.35, 0, 1, 1, 1, 0.14);
  };

  const hutSpots = [
    [-W * 0.58, -(H + 9.6), 1.85, 0.2],
    [W * 0.56, -(H + 10.2), 1.95, -0.3],
    [-(W + 9.8), -H * 0.45, 1.8, 0.4],
    [W + 9.8, -H * 0.42, 1.85, -0.25],
    [-(W + 9.6), H * 0.48, 1.7, 0.15],
    [W + 9.6, H * 0.48, 1.7, -0.2],
  ];
  for (const [hx, hz, hr, hry] of hutSpots) buildBogHut(hx, hz, hr, hry);

  // Multi-tiered Giant Bioluminescent Mushroom Colonies & Gnarled Swamp-Cypress Trees
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + rng.range(-0.08, 0.08);
    const distM = rng.range(6.2, 14.8);
    const mx = Math.cos(a) * (W + distM);
    const mz = Math.sin(a) * (H + distM);
    if (!safeExterior(mx, mz, 2.8, W, H, 0.5)) continue;
    if (hutSpots.some(([hx, hz]) => Math.hypot(mx - hx, mz - hz) < 4.2)) continue;

    if (i % 3 === 0) {
      // Gnarled Swamp-Cypress Tree with buttress roots, canopy domes & hanging spore lantern
      const th = mz > H ? rng.range(3.2, 4.4) : rng.range(4.2, 6.4);
      place(props, cone(1.15, 1.4, 6), barkMat, mx, 0.7, mz);
      place(props, cylinder(0.28, 0.55, th, 6), barkMat, mx, th * 0.5, mz);
      place(props, sculptedCap(1.95, 1.15, i * 17 + 5), mossRoof, mx, th + 0.1, mz);
      place(props, sculptedCap(1.35, 0.88, i * 17 + 9), capJade, mx + 0.9, th - 0.35, mz + 0.4);
      place(props, octahedron(0.24), sporeLamp, mx + 0.85, th - 0.95, mz + 0.35);
    } else {
      // Clustered 2-stem Giant Glowing Toadstools with luminous gills & cap spots
      const sh = mz > H ? rng.range(2.0, 3.2) : rng.range(2.6, 5.2);
      const cr = rng.range(1.15, 2.15);
      const cMat = i % 4 === 1 ? capAmber : i % 2 === 0 ? capJade : capTeal;
      place(props, cylinder(cr * 0.16, cr * 0.28, sh, 7), stemLight, mx, sh * 0.5, mz);
      place(props, sculptedCap(cr, cr * 0.58, i * 29 + 3), cMat, mx, sh - 0.12, mz);
      place(props, cylinder(cr * 0.68, cr * 0.45, 0.12, 9), accentGlow, mx, sh - 0.1, mz);
      place(props, octahedron(cr * 0.16), sporeLamp, mx, sh + cr * 0.48, mz, 0, 1.2, 0.42, 1.2);
      // Companion mushroom
      const subX = mx + Math.cos(a + 1.1) * cr * 0.85;
      const subZ = mz + Math.sin(a + 1.1) * cr * 0.85;
      if (safeExterior(subX, subZ, cr * 0.7, W, H, 0.4)) {
        const sh2 = sh * 0.58;
        const cr2 = cr * 0.58;
        place(props, cylinder(cr2 * 0.18, cr2 * 0.28, sh2, 6), stemLight, subX, sh2 * 0.5, subZ);
        place(props, sculptedCap(cr2, cr2 * 0.6, i * 31 + 7), capAmber, subX, sh2 - 0.08, subZ);
        place(props, cylinder(cr2 * 0.65, cr2 * 0.42, 0.09, 8), accentGlow, subX, sh2 - 0.07, subZ);
      }
    }
  }

  // GPU wind-swaying cattail & reed bank meshes bucketed per side for O(1) exterior bounds
  const reedSides = [[], [], [], []];
  for (let i = 0; i < 44; i++) {
    const side = i % 4;
    const u = rng.range(-0.92, 0.92);
    const rx = side < 2 ? u * (W + 4) : (side === 2 ? -1 : 1) * (W + rng.range(3.2, 7.6));
    const rz = side >= 2 ? u * (H + 4) : (side === 0 ? -1 : 1) * (H + rng.range(3.2, 7.6));
    if ((side < 2 && Math.abs(rx) < 2.4) || (side >= 2 && Math.abs(rz) < 2.4)) continue;
    if (!safeExterior(rx, rz, 0.85, W, H, 0.45)) continue;
    const sy = rng.range(0.85, 1.42);
    reedSides[side].push(
      cone(0.11, 1.95, 5).translate(0, 0.97, 0).rotateY(rng.range(0, TAU)).scale(1, sy, 1).translate(rx, 0, rz),
    );
  }
  for (const list of reedSides) {
    if (list.length) props.add(new MeshNode(mergeGeometries(list), reedMat));
  }
}
