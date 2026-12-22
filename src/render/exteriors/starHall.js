// Exterior scenery around the arena. BIOME 4: STAR HALL — Floating Home Cliff-Skirt & Astral Islands
import { FINISH } from "../palette.js";
import {
  place,
  beveledBox,
  cylinder,
  torus,
  cone,
  octahedron,
  safeExterior,
  sculptedCrystal,
  openRail,
} from "../arena-kit.js";
import { box, mergeGeometries } from "../../engine/geometry.js";
import { Node, MeshNode } from "../../engine/scene.js";
import { TAU } from "../../core/util.js";

export function buildStarHallExterior({ view, props, W, H, rng, look, mat, glow }) {
  const obsMat = mat("basalt", 0x261d4c);
  const cliffDark = mat("basalt", 0x171132);
  const kintsugiMat = mat("metal", FINISH.brass);
  const crystalMat = mat("crystal", 0x7248d0);
  const roseGlow = glow(look.accent, 1.18);
  const violetGlow = glow(look.trim, 1.12);

  // Bespoke Perimeter: Fractured Levitating Midnight-Obsidian & Burnished-Brass Astrolabe Curbing
  for (const sz of [-1, 1]) {
    const segs = Math.max(7, Math.round(W * 0.62));
    for (let s = 0; s < segs; s++) {
      const sx0 = -W + ((s + 0.5) / segs) * (W * 2);
      const segW = ((W * 2) / segs) * 0.78;
      // the middle stone of each side lies low: the doorstep of the gate
      const gate = s === (segs - 1) / 2;
      const yLift = gate ? -0.16 : 0.42 + (s % 2) * 0.14;
      const zPos = sz * (H + 0.78);
      place(props, beveledBox(segW, 0.56, 0.88, 0.09), obsMat, sx0, yLift, zPos);
      place(props, box(segW * 1.03, 0.07, 0.92), kintsugiMat, sx0, yLift + 0.28, zPos);
      if (!gate) place(props, box(segW * 0.72, 0.06, 0.14), violetGlow, sx0, yLift + 0.02, sz * (H + 0.34));
    }
    openRail(props, (l) => beveledBox(l, 0.42, 0.72, 0.08), cliffDark, W * 2 + 2.8, 3.4, true, sz * (H + 1.55), 0.21);
  }
  for (const sx of [-1, 1]) {
    const segs = Math.max(7, Math.round(H * 0.62));
    for (let s = 0; s < segs; s++) {
      const sz0 = -H + ((s + 0.5) / segs) * (H * 2);
      const segD = ((H * 2) / segs) * 0.78;
      // the middle stone of each side lies low: the doorstep of the gate
      const gate = s === (segs - 1) / 2;
      const yLift = gate ? -0.16 : 0.42 + (s % 2) * 0.14;
      const xPos = sx * (W + 0.78);
      place(props, beveledBox(0.88, 0.56, segD, 0.09), obsMat, xPos, yLift, sz0);
      place(props, box(0.92, 0.07, segD * 1.03), kintsugiMat, xPos, yLift + 0.28, sz0);
      if (!gate) place(props, box(0.14, 0.06, segD * 0.72), violetGlow, sx * (W + 0.34), yLift + 0.02, sz0);
    }
    openRail(props, (l) => beveledBox(0.72, 0.42, l, 0.08), cliffDark, H * 2 + 1.6, 3.4, false, sx * (W + 1.55), 0.21);
  }

  // 4 Corner Landmarks: Monumental Rotating Armillary-Sphere Corner Pylons
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W + 2.05);
      const cz = sz * (H + 2.05);
      place(props, cylinder(1.18, 1.42, 1.35, 8).toFlatShaded(), cliffDark, cx, 0.68, cz);
      place(props, cylinder(1.24, 1.24, 0.1, 8), kintsugiMat, cx, 1.38, cz);
      const armillary = new Node();
      armillary.position.set(cx, 2.85, cz);
      place(armillary, torus(1.08, 0.068, 6, 20), kintsugiMat, 0, 0, 0, 0.2, 1, 1, 1, 0.48);
      place(armillary, torus(0.82, 0.052, 6, 18), violetGlow, 0, 0, 0, -0.5, 1, 1, 1, -0.62);
      place(armillary, octahedron(0.38), roseGlow, 0, 0, 0, 0, 0.85, 1.45, 0.85);
      props.add(armillary);
      view.rlAnim.push({ o: armillary, k: "spinbob", s: 0.52 * sx * sz, b: 2.85, a: 0.14, ph: sx + sz });
    }
  }

  // 4 Cardinal Broken Floating Home Stairways & Kintsugi Astral Gates
  for (const sz of [-1, 1]) {
    for (let st = 0; st < 4; st++) {
      const zStep = sz * (H + 2.3 + st * 1.25);
      const yStep = 0.25 + st * 0.36;
      place(props, beveledBox(2.8 - st * 0.24, 0.28, 0.92, 0.06), obsMat, 0, yStep, zStep);
      place(props, box(2.84 - st * 0.24, 0.06, 0.96), kintsugiMat, 0, yStep + 0.14, zStep);
    }
    const gz = sz * (H + 7.2);
    const gh = sz < 0 ? 5.2 : 3.8;
    place(props, beveledBox(0.65, gh, 0.65, 0.1), obsMat, -2.1, gh * 0.5 + 0.8, gz);
    place(props, beveledBox(0.65, gh, 0.65, 0.1), obsMat, 2.1, gh * 0.5 + 0.8, gz);
    place(props, torus(2.15, 0.14, 6, 20), kintsugiMat, 0, gh + 0.6, gz);
    place(props, octahedron(0.45), roseGlow, 0, gh + 0.6, gz, 0, 0.9, 1.4, 0.9);
  }
  for (const sx of [-1, 1]) {
    for (let st = 0; st < 4; st++) {
      const xStep = sx * (W + 2.3 + st * 1.25);
      const yStep = 0.25 + st * 0.36;
      place(props, beveledBox(0.92, 0.28, 2.8 - st * 0.24, 0.06), obsMat, xStep, yStep, 0);
      place(props, box(0.96, 0.06, 2.84 - st * 0.24), kintsugiMat, xStep, yStep + 0.14, 0);
    }
  }

  // 12 Floating Satellite Home Islands with outward-wound tapered undersides hovering above the starry cosmos!
  const shardsA = [],
    shardsB = [],
    runesA = [],
    runesB = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU + 0.26;
    const distI = rng.range(7.8, 15.2);
    const ix = Math.cos(a) * (W + distI);
    const iz = Math.sin(a) * (H + distI);
    const ir = rng.range(2.1, 3.3);
    if (!safeExterior(ix, iz, ir + 1.2, W, H, 0.6)) continue;
    if ((Math.abs(ix) < 3.6 && Math.abs(iz) > H) || (Math.abs(iz) < 3.6 && Math.abs(ix) > W)) continue;
    const coneH = ir * 0.95;
    const iy = iz > H ? rng.range(1.15, 1.8) : rng.range(1.5, 3.2);
    // Outward-wound inverted cone (`rx = Math.PI`, positive determinant!) suspended above y = 0
    place(props, cone(ir, coneH, 7).toFlatShaded(), cliffDark, ix, iy - coneH * 0.5, iz, a, 1, 1, 1, Math.PI, 0);
    place(props, cylinder(ir * 1.02, ir * 0.92, 0.36, 7).toFlatShaded(), obsMat, ix, iy + 0.18, iz, a);
    place(props, cylinder(ir * 1.05, ir * 1.05, 0.09, 7), kintsugiMat, ix, iy + 0.31, iz, a);

    if (i % 3 === 0) {
      // Miniature Kintsugi Temple Pavilion on floating island
      for (let c = 0; c < 4; c++) {
        const ca = (c / 4) * TAU + a;
        place(
          props,
          cylinder(0.12, 0.15, 2.1, 6),
          kintsugiMat,
          ix + Math.cos(ca) * ir * 0.55,
          iy + 1.42,
          iz + Math.sin(ca) * ir * 0.55,
        );
      }
      place(props, cone(ir * 0.82, 1.2, 4).toFlatShaded(), obsMat, ix, iy + 2.95, iz, a + Math.PI / 4);
      runesA.push(
        octahedron(0.42)
          .scale(0.85, 1.4, 0.85)
          .translate(ix, iy + 1.55, iz),
      );
    } else {
      // Giant Amethyst Crystal Cluster + Brass Astrolabe Halo
      const ch = rng.range(2.4, 4.4);
      place(props, sculptedCrystal(ir * 0.48, ch, ir * 0.48, i * 37 + 11), crystalMat, ix, iy + 0.35, iz, a);
      place(props, torus(ir * 0.62, 0.07, 5, 16), kintsugiMat, ix, iy + ch * 0.52, iz, a, 1, 1, 1, 1.1);
      (i % 2 ? runesB : runesA).push(octahedron(0.38).translate(ix, iy + ch + 0.55, iz));
    }
  }

  // Monumental Slowly-Spinning Celestial Astrolabe Rings on the Northern Horizon
  const orrery = new Node();
  orrery.position.set(0, 6.2, -(H + 16.5));
  place(orrery, torus(5.4, 0.16, 6, 28), kintsugiMat, 0, 0, 0, 0.25, 1, 1, 1, 0.35);
  place(orrery, torus(3.8, 0.12, 6, 24), violetGlow, 0, 0, 0, -0.4, 1, 1, 1, -0.55);
  place(orrery, octahedron(0.95), roseGlow, 0, 0, 0, 0, 0.85, 1.45, 0.85);
  if (safeExterior(0, -(H + 16.5), 6.2, W, H, 0.8)) {
    props.add(orrery);
    view.rlAnim.push({ o: orrery, k: "spinbob", s: 0.28, b: 6.2, a: 0.28, ph: 0 });
  }

  // Bobbing peripheral obsidian shards
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * TAU;
    const fx = Math.cos(a) * (W + rng.range(5.2, 13.5));
    const fz = Math.sin(a) * (H + rng.range(5.2, 13.5));
    if (!safeExterior(fx, fz, 1.8, W, H, 0.5)) continue;
    const sh = rng.range(1.8, 4.2);
    const fy = rng.range(0.6, 3.2);
    const g = sculptedCrystal(rng.range(0.8, 1.4), sh, rng.range(0.8, 1.4), i * 41)
      .rotateY(a)
      .translate(fx, fy, fz);
    (i % 2 ? shardsB : shardsA).push(g);
  }
  // Bucket animated Core shards & runes by exterior side so animated bounds checks stay O(1)
  const addSideBob = (geos, material, speed, amp, phase) => {
    const buckets = [[], [], [], []];
    for (const g of geos) {
      const b = g.computeBounds();
      const s = b.max.z <= -H ? 0 : b.min.z >= H ? 1 : b.max.x <= -W ? 2 : 3;
      buckets[s].push(g);
    }
    for (let s = 0; s < 4; s++) {
      if (!buckets[s].length) continue;
      const m = new MeshNode(mergeGeometries(buckets[s]), material);
      props.add(m);
      view.rlAnim.push({ o: m, k: "bob", s: speed, b: 0, a: amp, ph: phase + s * 0.8 });
    }
  };
  addSideBob([...shardsA, ...shardsB], obsMat, 0.65, 0.28, 0);
  addSideBob(runesA, roseGlow, 1.2, 0.22, 0.5);
  addSideBob(runesB, violetGlow, 1.2, 0.22, 2.1);
}
