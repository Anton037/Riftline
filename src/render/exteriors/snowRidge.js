// Exterior scenery around the arena. BIOME 2: SNOW RIDGE — Nordic Timber Lodges, Pine Groves & Frozen Fjord
import { FINISH } from "../palette.js";
import { worldMaterial } from "../materials.js";
import {
  place,
  beveledBox,
  cylinder,
  torus,
  cone,
  octahedron,
  safeExterior,
  sculptedCrystal,
  sculptedRock,
  snowCoat,
  openRail,
  gateSills,
} from "../arena-kit.js";
import { box } from "../../engine/geometry.js";
import { Node } from "../../engine/scene.js";
import { TAU } from "../../core/util.js";

// How wide the rim stands open where the road leaves (the causeway beyond is 3.4)
const GATE = 3.4;

export function buildSnowRidgeExterior({ view, props, W, H, rng, mat, glow, darkMat, trimGlow }) {
  const iceMat = mat("ice", 0x386e98);
  const snowMat = mat("stone", 0xd0eaf8);
  const spruceDark = mat("organic", 0x1b4248);
  const spruceMid = mat("organic", 0x26585c);
  const timberMat = mat("wood", 0x4e3526);
  const roofTimber = mat("wood", 0x36241b);
  const brazierMat = mat("metal", FINISH.copper);
  const hearthGlow = glow(0xffb45c, 1.3);
  const spireMat = worldMaterial({
    color: 0x42bce0,
    surface: "crystal",
    emissive: 0x145870,
    emissiveIntensity: 0.44,
  });

  // Bespoke Perimeter: Sculpted Sapphire Glacier-Ice Berms, Carved Nordic Rune-Stone Curbing & Pillowy Snowdrifts
  for (const sz of [-1, 1]) {
    const zBerm = sz * (H + 0.78);
    openRail(props, (l) => beveledBox(l, 0.74, 1.08, 0.14), iceMat, W * 2 + 2.4, GATE, true, zBerm, 0.37);
    openRail(props, (l) => beveledBox(l, 0.24, 0.96, 0.09), snowMat, W * 2 + 2.2, GATE, true, zBerm, 0.84);
    openRail(props, (l) => box(l, 0.07, 0.14), trimGlow, W * 2 + 1.6, GATE, true, sz * (H + 0.3), 0.62);
    const cairns = Math.max(6, Math.round(W * 0.65));
    for (let c = 0; c <= cairns; c++) {
      const cx = -W + (c / cairns) * (W * 2);
      if (Math.abs(cx) < GATE / 2 + 0.2) continue;
      place(props, cylinder(0.24, 0.32, 1.12, 6).toFlatShaded(), iceMat, cx, 0.56, sz * (H + 0.92));
      place(props, cone(0.26, 0.24, 6).toFlatShaded(), snowMat, cx, 1.2, sz * (H + 0.92));
    }
  }
  for (const sx of [-1, 1]) {
    const xBerm = sx * (W + 0.78);
    openRail(props, (l) => beveledBox(1.08, 0.74, l, 0.14), iceMat, H * 2 + 0.6, GATE, false, xBerm, 0.37);
    openRail(props, (l) => beveledBox(0.96, 0.24, l, 0.09), snowMat, H * 2 + 0.5, GATE, false, xBerm, 0.84);
    openRail(props, (l) => box(0.14, 0.07, l), trimGlow, H * 2 + 0.4, GATE, false, sx * (W + 0.3), 0.62);
    const cairns = Math.max(6, Math.round(H * 0.65));
    for (let c = 0; c <= cairns; c++) {
      const cz = -H + (c / cairns) * (H * 2);
      if (Math.abs(cz) < GATE / 2 + 0.2) continue;
      place(props, cylinder(0.24, 0.32, 1.12, 6).toFlatShaded(), iceMat, sx * (W + 0.92), 0.56, cz);
      place(props, cone(0.26, 0.24, 6).toFlatShaded(), snowMat, sx * (W + 0.92), 1.2, cz);
    }
  }

  const packedSnow = mat("stone", 0x9db9cf);
  gateSills(props, packedSnow, W, H, GATE - 0.3);

  // 4 Corner Landmarks: Warm Crackling Timber-and-Stone Expedition Corner Braziers
  let shelfFlameIdx = 0;
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W + 1.85);
      const cz = sz * (H + 1.85);
      place(props, cylinder(1.25, 1.45, 0.78, 8).toFlatShaded(), darkMat, cx, 0.39, cz);
      place(props, cylinder(1.18, 1.28, 0.18, 8), snowMat, cx, 0.84, cz);
      for (let b = 0; b < 4; b++) {
        const ba = (b / 4) * TAU + Math.PI * 0.25;
        place(
          props,
          beveledBox(0.22, 1.85, 0.22, 0.04),
          timberMat,
          cx + Math.cos(ba) * 0.68,
          1.65,
          cz + Math.sin(ba) * 0.68,
        );
      }
      place(props, cylinder(0.92, 0.56, 0.64, 8), brazierMat, cx, 2.38, cz);
      place(props, torus(0.94, 0.07, 5, 14), brazierMat, cx, 2.68, cz, 0, 1, 1, 1, Math.PI / 2);
      const flameNode = new Node();
      flameNode.position.set(cx, 2.84, cz);
      place(flameNode, octahedron(0.58), hearthGlow, 0, 0.22, 0, 0, 0.95, 1.45, 0.95);
      place(flameNode, octahedron(0.34), hearthGlow, 0.24, 0.02, -0.18, 0.5, 0.8, 1.2, 0.8);
      props.add(flameNode);
      view.rlAnim.push({
        o: flameNode,
        k: "flicker",
        s: 6.2 + shelfFlameIdx * 0.65,
        a: 0.14,
        ph: shelfFlameIdx * 1.35,
      });
      shelfFlameIdx++;
    }
  }

  // Towering Faceted Sapphire Ice Cathedrals on the Northern Ridge
  for (const xCat of [-W * 0.32, W * 0.34]) {
    const zCat = -(H + 13.8);
    if (safeExterior(xCat, zCat, 3.6, W, H, 0.6)) {
      place(
        props,
        sculptedCrystal(2.4, 11.2, 2.4, Math.abs(Math.round(xCat * 13)) + 5),
        spireMat,
        xCat,
        -0.2,
        zCat,
        0.25,
      );
      place(
        props,
        sculptedCrystal(1.4, 7.6, 1.4, Math.abs(Math.round(xCat * 17)) + 9),
        spireMat,
        xCat + 1.6,
        -0.2,
        zCat + 0.6,
        -0.4,
      );
      place(
        props,
        sculptedCrystal(1.3, 6.8, 1.3, Math.abs(Math.round(xCat * 19)) + 3),
        spireMat,
        xCat - 1.5,
        -0.2,
        zCat + 0.5,
        0.6,
      );
    }
  }

  // 4 Cardinal Nordic Timber-and-Stone Fjord Causeways + Warm Copper Fire-Braziers
  for (const sz of [-1, 1]) {
    const cz = sz * (H + 4.3);
    place(props, beveledBox(3.4, 0.48, 5.6, 0.1), timberMat, 0, 0.24, cz);
    place(props, beveledBox(3.1, 0.14, 5.3, 0.05), packedSnow, 0, 0.52, cz);
    for (const side of [-1.65, 1.65]) {
      const bz = sz * (H + 2.15);
      place(props, cylinder(0.18, 0.26, 2.3, 6), darkMat, side, 1.15, bz);
      place(props, cylinder(0.44, 0.24, 0.36, 6), brazierMat, side, 2.44, bz);
      place(props, octahedron(0.34), hearthGlow, side, 2.78, bz, 0, 1, 1.2, 1);
    }
  }
  for (const sx of [-1, 1]) {
    const cx = sx * (W + 4.3);
    place(props, beveledBox(5.6, 0.48, 3.4, 0.1), timberMat, cx, 0.24, 0);
    place(props, beveledBox(5.3, 0.14, 3.1, 0.05), packedSnow, cx, 0.52, 0);
    for (const side of [-1.65, 1.65]) {
      const bx = sx * (W + 2.15);
      place(props, cylinder(0.18, 0.26, 2.3, 6), darkMat, bx, 1.15, side);
      place(props, cylinder(0.44, 0.24, 0.36, 6), brazierMat, bx, 2.44, side);
      place(props, octahedron(0.34), hearthGlow, bx, 2.78, side, 0, 1, 1.2, 1);
    }
  }
  // Additional warm perimeter braziers
  for (const s of [-1, 1]) {
    for (const k of [-0.56, 0.56]) {
      const bx = k * W,
        bz = s * (H + 1.9);
      place(props, cylinder(0.16, 0.24, 2.1, 6), darkMat, bx, 1.05, bz);
      place(props, cylinder(0.4, 0.22, 0.32, 6), brazierMat, bx, 2.24, bz);
      place(props, octahedron(0.3), hearthGlow, bx, 2.55, bz, 0, 1, 1.2, 1);
    }
  }

  // Floating Fjord Ice Floes (strictly outside arena along all 4 fjord moats) & Crystalline Fjord Spires
  for (let i = 0; i < 20; i++) {
    const side = i % 4;
    const u = rng.range(-0.88, 0.88);
    const moatD = rng.range(3.0, 5.8);
    const fx = side < 2 ? u * (W + 2) : (side === 2 ? -1 : 1) * (W + moatD);
    const fz = side >= 2 ? u * (H + 2) : (side === 0 ? -1 : 1) * (H + moatD);
    if ((side < 2 && Math.abs(fx) < 2.9) || (side >= 2 && Math.abs(fz) < 2.9)) continue;
    if (!safeExterior(fx, fz, 2.0, W, H, 0.45)) continue;
    const a = i * 0.7;
    place(props, sculptedRock(rng.range(1.9, 3.1), 0.34, rng.range(1.3, 2.3), i * 17 + 3, true), snowMat, fx, 0, fz, a);
    if (i % 3 === 0) {
      place(props, sculptedCrystal(0.9, rng.range(2.2, 3.8), 0.9, i * 23), spireMat, fx, 0.1, fz, a);
    }
  }

  // Helper: Cozy Nordic Timber Expedition Lodge with steep snow-laden roof, chimney & warm cabin windows
  const buildLodge = (lx, lz, lw, lh, ld, ry = 0) => {
    const rCheck = Math.hypot(lw * 0.72, ld * 0.72);
    if (!safeExterior(lx, lz, rCheck, W, H, 0.5)) return;
    place(props, beveledBox(lw * 1.06, 0.55, ld * 1.06, 0.1), darkMat, lx, 0.27, lz, ry);
    place(props, beveledBox(lw, lh, ld, 0.12), timberMat, lx, 0.55 + lh * 0.5, lz, ry);
    // Warm glowing paned cabin windows with recessed dark frames
    place(props, box(lw * 0.66, 0.62, ld * 1.015), darkMat, lx, 0.55 + lh * 0.52, lz, ry);
    place(props, box(lw * 1.015, 0.62, ld * 0.62), darkMat, lx, 0.55 + lh * 0.52, lz, ry);
    place(props, box(lw * 0.54, 0.44, ld * 1.032), hearthGlow, lx, 0.55 + lh * 0.52, lz, ry);
    place(props, box(lw * 1.032, 0.44, ld * 0.5), hearthGlow, lx, 0.55 + lh * 0.52, lz, ry);
    // Steep snow-dusted Nordic A-frame roof + stone chimney
    const roofH = lh * 0.95;
    const rRad = Math.max(lw, ld) * 0.82;
    place(props, cone(rRad, roofH, 4).toFlatShaded(), roofTimber, lx, 0.55 + lh + roofH * 0.46, lz, ry + Math.PI / 4);
    place(
      props,
      cone(rRad * 0.96, roofH * 0.72, 4).toFlatShaded(),
      snowMat,
      lx,
      0.55 + lh + roofH * 0.64,
      lz,
      ry + Math.PI / 4,
    );
    place(
      props,
      beveledBox(0.52, roofH * 0.95, 0.52, 0.06),
      darkMat,
      lx + lw * 0.22,
      0.55 + lh + roofH * 0.52,
      lz - ld * 0.18,
    );
  };

  const lodgeSpots = [
    [-W * 0.62, -(H + 10.2), 3.8, 2.7, 3.2, 0.12],
    [W * 0.58, -(H + 10.6), 4.2, 3.0, 3.4, -0.14],
    [-(W + 10.4), -H * 0.48, 3.4, 2.6, 3.8, 0.2],
    [-(W + 10.8), H * 0.46, 3.6, 2.5, 3.4, -0.15],
    [W + 10.4, -H * 0.44, 3.6, 2.8, 3.6, -0.18],
    [W + 10.6, H * 0.48, 3.4, 2.5, 3.4, 0.14],
    [-(W + 9.6), -(H + 9.8), 3.6, 2.8, 3.6, 0.45],
    [W + 9.8, -(H + 9.6), 3.5, 2.7, 3.5, -0.42],
  ];
  for (const [lx, lz, lw, lh, ld, ry] of lodgeSpots) buildLodge(lx, lz, lw, lh, ld, ry);

  // Helper: Multi-tier snow-laden evergreen pine tree
  const buildPine = (tx, tz, scale = 1) => {
    if (!safeExterior(tx, tz, 1.65 * scale, W, H, 0.4)) return;
    place(props, cylinder(0.16 * scale, 0.26 * scale, 1.3 * scale, 6), timberMat, tx, 0.65 * scale, tz);
    const tiers = [
      [1.42, 1.95, 1.65, spruceDark],
      [1.12, 1.75, 2.85, spruceMid],
      [0.78, 1.45, 3.9, spruceDark],
    ];
    for (const [rad, th, ty, col] of tiers) {
      place(props, cone(rad * scale, th * scale, 7).toFlatShaded(), col, tx, ty * scale, tz);
      place(
        props,
        cone(rad * 0.88 * scale, th * 0.52 * scale, 7).toFlatShaded(),
        snowMat,
        tx,
        (ty + th * 0.26) * scale,
        tz,
      );
    }
  };

  // Dense Alpine Pine Groves encircling all 4 snow-benches
  for (let i = 0; i < 38; i++) {
    const a = (i / 38) * TAU + rng.range(-0.06, 0.06);
    const distR = rng.range(8.4, 15.8);
    const tx = Math.cos(a) * (W + distR);
    const tz = Math.sin(a) * (H + distR);
    if ((Math.abs(tx) < 3.0 && Math.abs(tz) > H) || (Math.abs(tz) < 3.0 && Math.abs(tx) > W)) continue;
    // Avoid overlapping directly onto lodges
    if (lodgeSpots.some(([lx, lz]) => Math.hypot(tx - lx, tz - lz) < 3.4)) continue;
    const sc = tz > H + 4 ? rng.range(0.75, 1.05) : rng.range(0.88, 1.38);
    buildPine(tx, tz, sc);
  }

  // Outer Ring of Sculpted Faceted Alpine Mountain Peaks & Glacier Spires
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * 0.96 + (i / 15) * Math.PI * 0.92;
    const px = Math.cos(a) * (W + rng.range(13.5, 19.5));
    const pz = Math.sin(a) * (H + rng.range(13.5, 19.5));
    if (!safeExterior(px, pz, 3.6, W, H, 0.6)) continue;
    const mh = rng.range(6.2, 12.8);
    const mw = rng.range(3.2, 5.4);
    const peak = sculptedRock(mw, mh, mw, i * 31 + 7, true);
    place(props, peak, iceMat, px, -0.3, pz, a);
    const cap = snowCoat(peak, 0.09, 0.36);
    if (cap.vertexCount > 0) place(props, cap, snowMat, px, -0.3, pz, a);
  }
}
