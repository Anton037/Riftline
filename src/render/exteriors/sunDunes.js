// Exterior scenery around the arena. BIOME 6: SUN DUNES — Oasis Temple Pylons, Colonnades, Palms & Sand Dunes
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
  openRail,
  gateSills,
} from "../arena-kit.js";
import { box, mergeGeometries, plane, cone as rawCone } from "../../engine/geometry.js";
import { Node, MeshNode } from "../../engine/scene.js";
import { TAU } from "../../core/util.js";

// How wide the curb stands open where the road leaves (the pylons beyond stand 4.3 apart)
const GATE = 3.4;

export function buildSunDunesExterior({ view, props, W, H, rng, look, mat, glow }) {
  const sandLight = mat("sandstone", 0xc8a274);
  const sandWarm = mat("sandstone", 0x9e744c);
  const sandDeep = mat("sandstone", 0x7a5838);
  const glassMat = mat("crystal", 0x28a89c);
  const brassMat = mat("metal", FINISH.brass);
  const palmTrunk = mat("wood", 0x6e4e32);
  const palmFrond = mat("organic", 0x3e8858);
  const clothMat = worldMaterial({ color: 0xe6bf7c, surface: "organic", doubleSide: true });
  const terracottaMat = mat("organic", 0xb85234);
  const turquoiseGlow = glow(look.trim, 1.12);
  const sunGoldGlow = glow(look.accent, 1.16);
  const bannerParts = [];

  // Bespoke Perimeter: Wind-Sculpted Layered Terracotta Sandstone Curbs, Carved Merlons & Turquoise Tile Inlays
  for (const sz of [-1, 1]) {
    const zCurb = sz * (H + 0.74);
    openRail(props, (l) => beveledBox(l, 0.48, 1.04, 0.12), sandWarm, W * 2 + 2.3, GATE, true, zCurb, 0.24);
    openRail(props, (l) => beveledBox(l, 0.34, 0.72, 0.1), sandLight, W * 2 + 2.0, GATE, true, zCurb, 0.62);
    openRail(props, (l) => box(l, 0.07, 0.16), turquoiseGlow, W * 2 + 1.7, GATE, true, sz * (H + 0.48), 0.81);
    openRail(props, (l) => box(l, 0.06, 0.76), brassMat, W * 2 + 1.9, GATE, true, zCurb, 0.49);
    const merlons = Math.max(6, Math.round(W * 0.46));
    for (let m = 0; m <= merlons; m++) {
      const mx = -W + 1.6 + (m / merlons) * (W * 2 - 3.2);
      if (Math.abs(mx) < 3.0) continue;
      place(props, beveledBox(0.56, 0.42, 0.46, 0.06), sandLight, mx, 0.96, sz * (H + 0.78));
      if (m % 2 === 0) {
        place(props, octahedron(0.14), brassMat, mx, 1.24, sz * (H + 0.78), 0, 0.9, 1.35, 0.9);
      }
    }
  }
  for (const sx of [-1, 1]) {
    const xCurb = sx * (W + 0.74);
    openRail(props, (l) => beveledBox(1.04, 0.48, l, 0.12), sandWarm, H * 2 + 0.6, GATE, false, xCurb, 0.24);
    openRail(props, (l) => beveledBox(0.72, 0.34, l, 0.1), sandLight, H * 2 + 0.5, GATE, false, xCurb, 0.62);
    openRail(props, (l) => box(0.16, 0.07, l), turquoiseGlow, H * 2 + 0.4, GATE, false, sx * (W + 0.48), 0.81);
    openRail(props, (l) => box(0.76, 0.06, l), brassMat, H * 2 + 0.5, GATE, false, xCurb, 0.49);
    const merlons = Math.max(5, Math.round(H * 0.46));
    for (let m = 0; m <= merlons; m++) {
      const mz = -H + 1.6 + (m / merlons) * (H * 2 - 3.2);
      if (Math.abs(mz) < 3.0) continue;
      place(props, beveledBox(0.46, 0.42, 0.56, 0.06), sandLight, sx * (W + 0.78), 0.96, mz);
      if (m % 2 === 0) {
        place(props, octahedron(0.14), brassMat, sx * (W + 0.78), 1.24, mz, 0, 0.9, 1.35, 0.9);
      }
    }
  }

  gateSills(props, sandWarm, W, H, GATE - 0.2);

  // 4 Corner Landmarks: Woven Desert-Cloth Sun-Awning & Brass Wind-Chime Corner Pavilions
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W + 1.95);
      const cz = sz * (H + 1.95);
      place(props, beveledBox(2.4, 0.48, 2.4, 0.1), sandWarm, cx, 0.24, cz);
      for (const pxOff of [-0.88, 0.88]) {
        for (const pzOff of [-0.88, 0.88]) {
          place(props, cylinder(0.12, 0.16, 2.55, 6), sandLight, cx + pxOff, 1.72, cz + pzOff);
          place(props, cylinder(0.16, 0.16, 0.12, 6), brassMat, cx + pxOff, 2.95, cz + pzOff);
        }
      }
      // Woven sun-awning roof + brass finial + hanging wind-chimes
      place(props, cone(1.85, 0.72, 4).toFlatShaded(), sandLight, cx, 3.34, cz, Math.PI / 4);
      place(props, octahedron(0.24), turquoiseGlow, cx, 3.84, cz, 0, 1, 1.4, 1);
      bannerParts.push({ side: sz < 0 ? 0 : 1, geo: plane(1.68, 0.62, 2, 1).translate(cx, 2.68, cz + sz * 0.92) });
      for (const chOff of [-0.36, 0, 0.36]) {
        place(props, cylinder(0.03, 0.03, 0.56 - Math.abs(chOff) * 0.3, 5), brassMat, cx + chOff, 2.58, cz);
      }
    }
  }

  // Carved Sandstone Sundial Cairns & Desert Arches outside the Walls (pure dry sunlit desert)
  for (const [ox, oz] of [
    [-W * 0.42, -(H + 5.6)],
    [W * 0.42, -(H + 5.6)],
    [-(W + 5.8), H * 0.34],
    [W + 5.8, -H * 0.34],
  ]) {
    if (safeExterior(ox, oz, 2.4, W, H, 0.5)) {
      place(props, cylinder(1.85, 2.2, 0.24, 8).toFlatShaded(), sandWarm, ox, 0.12, oz);
      place(props, cylinder(1.15, 1.45, 0.48, 8).toFlatShaded(), sandLight, ox, 0.46, oz);
      place(props, cylinder(0.32, 0.52, 1.65, 6).toFlatShaded(), sandWarm, ox, 1.45, oz);
      place(props, octahedron(0.28), brassMat, ox, 2.45, oz, 0, 0.85, 1.4, 0.85);
    }
  }
  for (const ax of [-W * 0.26, W * 0.28]) {
    const az = -(H + 14.6);
    if (safeExterior(ax, az, 3.8, W, H, 0.6)) {
      place(props, cylinder(0.78, 1.05, 6.2, 7).toFlatShaded(), sandWarm, ax - 2.2, 3.1, az);
      place(props, cylinder(0.78, 1.05, 6.2, 7).toFlatShaded(), sandWarm, ax + 2.2, 3.1, az);
      place(props, beveledBox(5.8, 1.15, 1.5, 0.18), sandLight, ax, 6.4, az);
    }
  }

  // 4 Cardinal Monumental Sandstone Temple Pylon-Gateways + Fluttering Cloth Awnings on all 4 Gates
  for (const sz of [-1, 1]) {
    const gz = sz * (H + 2.55);
    const ph = sz < 0 ? 4.4 : 3.2;
    place(props, beveledBox(4.8, 0.38, 2.8, 0.08), sandWarm, 0, 0.19, sz * (H + 3.4));
    for (const side of [-2.15, 2.15]) {
      place(props, cylinder(0.46, 0.68, ph, 4).toFlatShaded(), sandLight, side, ph * 0.5, gz, Math.PI / 4);
      place(props, box(0.96, 0.16, 0.96), brassMat, side, ph * 0.78, gz);
    }
    place(props, beveledBox(5.4, 0.52, 0.92, 0.1), sandWarm, 0, ph + 0.18, gz);
    place(props, octahedron(0.42), sunGoldGlow, 0, ph + 0.68, gz, 0, 1.3, 1.3, 0.5);
    if (safeExterior(0, gz, 2.0, W, H, 0.45)) {
      bannerParts.push({ side: sz < 0 ? 0 : 1, geo: plane(2.6, 1.15, 2, 2).translate(0, ph - 0.68, gz) });
    }
  }
  for (const sx of [-1, 1]) {
    const gx = sx * (W + 2.55);
    const ph = 3.8;
    place(props, beveledBox(2.8, 0.38, 4.8, 0.08), sandWarm, sx * (W + 3.4), 0.19, 0);
    for (const side of [-2.15, 2.15]) {
      place(props, cylinder(0.46, 0.68, ph, 4).toFlatShaded(), sandLight, gx, ph * 0.5, side, Math.PI / 4);
      place(props, box(0.96, 0.16, 0.96), brassMat, gx, ph * 0.78, side);
    }
    place(props, beveledBox(0.92, 0.52, 5.4, 0.1), sandWarm, gx, ph + 0.18, 0);
    place(props, octahedron(0.36), sunGoldGlow, gx, ph + 0.64, 0, 0, 0.5, 1.2, 1.2);
    if (safeExterior(gx, 0, 2.0, W, H, 0.45)) {
      bannerParts.push({
        side: sx < 0 ? 2 : 3,
        geo: plane(2.5, 1.05, 2, 2)
          .rotateY(Math.PI / 2)
          .translate(gx, ph - 0.65, 0),
      });
    }
  }

  // Perimeter Sun-Bleached Banner Poles with brass crossbars, terracotta trims & turquoise finials
  for (const s of [-1, 1]) {
    for (const k of [-0.56, 0.56]) {
      const bx = k * W,
        bz = s * (H + 2.45);
      place(props, cylinder(0.1, 0.15, 3.6, 6), brassMat, bx, 1.8, bz);
      place(props, octahedron(0.2), turquoiseGlow, bx, 3.74, bz, 0, 0.9, 1.35, 0.9);
      if (safeExterior(bx + 0.45, bz, 1.1, W, H, 0.4)) {
        place(props, cylinder(0.045, 0.045, 1.02, 5), brassMat, bx + 0.48, 3.44, bz, 0, 1, 1, 1, 0, Math.PI / 2);
        place(props, box(0.92, 0.18, 0.05), terracottaMat, bx + 0.46, 2.16, bz);
        bannerParts.push({
          side: s < 0 ? 0 : 1,
          geo: plane(0.92, 1.28, 1, 2).translate(0.46, 2.78, 0).translate(bx, 0, bz),
        });
      }
    }
  }
  if (bannerParts.length) {
    const bSides = [[], [], [], []];
    for (const b of bannerParts) bSides[b.side].push(b.geo);
    for (const list of bSides) {
      if (list.length) props.add(new MeshNode(mergeGeometries(list), clothMat));
    }
  }

  // Helper: Oasis Palm Tree with curved segmented trunk & batched radially-arched fan-frond crown
  let palmIdx = 0;
  const palmFrondBright = mat("organic", 0x56a468);
  const buildPalm = (px, pz, scale = 1, lean = 0.18, rot = 0) => {
    if (!safeExterior(px, pz, 2.5 * scale, W, H, 0.55)) return;
    const h = 3.8 * scale;
    place(props, cylinder(0.16 * scale, 0.28 * scale, h, 6), palmTrunk, px, h * 0.48, pz, rot, 1, 1, 1, lean);
    const topX = px + Math.sin(rot) * Math.sin(lean) * h * 0.5;
    const topZ = pz + Math.cos(rot) * Math.sin(lean) * h * 0.5;
    const topY = h * 0.94;
    const crown = new Node();
    crown.position.set(topX, topY, topZ);
    const lowerParts = [];
    const upperParts = [];
    // Lower drooping fronds + upper arched bright fronds radiating cleanly outward (batched to 2 draw calls!)
    for (let f = 0; f < 6; f++) {
      const fa = (f / 6) * TAU + rot;
      lowerParts.push(
        rawCone(0.42 * scale, 1.9 * scale, 4)
          .toFlatShaded()
          .scale(0.65, 1, 0.45)
          .rotateX(1.22)
          .rotateY(Math.PI * 0.5 - fa)
          .translate(Math.cos(fa) * 0.86 * scale, -0.14 * scale, Math.sin(fa) * 0.86 * scale),
      );
    }
    for (let f = 0; f < 5; f++) {
      const fa = (f / 5) * TAU + rot + 0.35;
      upperParts.push(
        rawCone(0.32 * scale, 1.48 * scale, 4)
          .toFlatShaded()
          .scale(0.62, 1, 0.44)
          .rotateX(0.86)
          .rotateY(Math.PI * 0.5 - fa)
          .translate(Math.cos(fa) * 0.56 * scale, 0.22 * scale, Math.sin(fa) * 0.56 * scale),
      );
    }
    crown.add(new MeshNode(mergeGeometries(lowerParts), palmFrond));
    crown.add(new MeshNode(mergeGeometries(upperParts), palmFrondBright));
    props.add(crown);
    view.rlAnim.push({ o: crown, k: "sway", s: 1.65 + (palmIdx % 4) * 0.22, a: 0.085, ph: palmIdx * 1.15 });
    palmIdx++;
  };

  // Animated Desert Brass Sundial & Sailed Wind-Mill Tower on the Northern Horizon
  const wmx = 0.0;
  const wmz = -(H + 14.8);
  if (safeExterior(wmx, wmz, 3.8, W, H, 0.6)) {
    place(props, cylinder(1.6, 2.25, 2.2, 8), sandDeep, wmx, 1.1, wmz);
    place(props, cylinder(1.15, 1.55, 6.2, 8), sandWarm, wmx, 5.1, wmz);
    place(props, torus(1.25, 0.1, 6, 16), brassMat, wmx, 7.6, wmz, 0, 1, 1, 1, Math.PI / 2);
    place(props, cone(1.55, 1.9, 8).toFlatShaded(), sandLight, wmx, 9.1, wmz);
    place(props, octahedron(0.45), sunGoldGlow, wmx, 10.35, wmz, 0, 1, 1.4, 1);
    const sails = new Node();
    sails.position.set(wmx, 7.45, wmz + 1.32);
    place(sails, cylinder(0.24, 0.24, 0.52, 8), brassMat, 0, 0, 0, 0, 1, 1, 1, Math.PI / 2);
    for (let s = 0; s < 6; s++) {
      const sa = (s / 6) * TAU;
      place(
        sails,
        box(0.11, 3.4, 0.08),
        brassMat,
        Math.cos(sa) * 1.65,
        Math.sin(sa) * 1.65,
        0,
        0,
        1,
        1,
        1,
        0,
        sa - Math.PI / 2,
      );
      place(
        sails,
        beveledBox(0.72, 2.3, 0.05, 0.01),
        sandLight,
        Math.cos(sa) * 2.05 - Math.sin(sa) * 0.3,
        Math.sin(sa) * 2.05 + Math.cos(sa) * 0.3,
        0.06,
        0,
        1,
        1,
        1,
        0,
        sa - Math.PI / 2,
      );
    }
    props.add(sails);
    view.rlAnim.push({ o: sails, k: "wheel", s: 0.44 });
  }

  // Helper: Ruined Classical Sandstone Colonnade & Vitrified Glass Oasis Shrine
  const buildColonnade = (rx, rz, alongX, idx) => {
    if (!safeExterior(rx, rz, 4.2, W, H, 0.55)) return;
    place(props, beveledBox(alongX ? 6.8 : 2.2, 0.45, alongX ? 2.2 : 6.8, 0.1), sandLight, rx, 0.22, rz);
    for (const s of [-2.4, 0, 2.4]) {
      const cx = rx + (alongX ? s : 0);
      const cz = rz + (alongX ? 0 : s);
      const ch = s === 2.4 && idx % 2 === 0 ? 1.9 : 3.5; // occasional broken ruined column!
      place(props, cylinder(0.32, 0.38, ch, 8), sandLight, cx, 0.45 + ch * 0.5, cz);
      place(props, beveledBox(0.86, 0.24, 0.86, 0.05), brassMat, cx, 0.45 + ch + 0.08, cz);
    }
    // Architrave lintel across standing columns
    const lintelOff = idx % 2 === 0 ? -1.2 : 0;
    const lintelLen = idx % 2 === 0 ? 3.8 : 6.2;
    place(
      props,
      beveledBox(alongX ? lintelLen : 0.95, 0.48, alongX ? 0.95 : lintelLen, 0.08),
      sandWarm,
      rx + (alongX ? lintelOff : 0),
      4.22,
      rz + (alongX ? 0 : lintelOff),
    );
  };

  buildColonnade(-W * 0.54, -(H + 9.2), true, 0);
  buildColonnade(W * 0.54, -(H + 9.2), true, 1);
  buildColonnade(-(W + 9.2), -H * 0.45, false, 2);
  buildColonnade(W + 9.2, -H * 0.45, false, 3);

  // Oasis Palm Groves & Translucent Turquoise Vitrified-Glass Spires around all 4 sides
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * TAU + rng.range(-0.06, 0.06);
    const distO = rng.range(5.8, 13.8);
    const ox = Math.cos(a) * (W + distO);
    const oz = Math.sin(a) * (H + distO);
    if (!safeExterior(ox, oz, 2.6, W, H, 0.5)) continue;
    if ((Math.abs(ox) < 3.4 && Math.abs(oz) > H) || (Math.abs(oz) < 3.4 && Math.abs(ox) > W)) continue;
    if (i % 2 === 0) {
      buildPalm(ox, oz, oz > H ? rng.range(0.75, 0.95) : rng.range(0.9, 1.25), 0.16, a);
    } else {
      const gh = oz > H ? rng.range(2.2, 3.8) : rng.range(3.2, 6.8);
      place(props, sculptedCrystal(rng.range(1.0, 1.8), gh, rng.range(1.0, 1.8), i * 29 + 7), glassMat, ox, 0, oz, a);
      place(props, sculptedCrystal(0.68, gh * 0.55, 0.68, i * 31 + 3), turquoiseGlow, ox + 0.55, 0, oz - 0.4, a + 0.5);
    }
  }

  // Sweeping Sculpted Sand-Dune Ridges & Stepped Desert Ziggurats / Mesas on the Outer Horizon
  for (let i = 0; i < 18; i++) {
    const a = -Math.PI * 0.96 + (i / 17) * Math.PI * 0.92;
    const dx = Math.cos(a) * (W + rng.range(13.2, 19.8));
    const dz = Math.sin(a) * (H + rng.range(13.2, 19.8));
    if (!safeExterior(dx, dz, 4.4, W, H, 0.6)) continue;
    if (i === 5 || i === 12) {
      // Distant Stepped Sandstone Temple Ziggurat
      place(props, beveledBox(6.4, 2.2, 6.4, 0.18), sandDeep, dx, 1.1, dz, a * 0.2);
      place(props, beveledBox(4.6, 2.0, 4.6, 0.16), sandWarm, dx, 3.1, dz, a * 0.2);
      place(props, beveledBox(2.8, 1.8, 2.8, 0.14), sandLight, dx, 4.9, dz, a * 0.2);
      place(props, octahedron(0.68), sunGoldGlow, dx, 6.5, dz);
    } else {
      // Sweeping sculpted desert mesa / sand-dune ridge
      const mw = rng.range(4.2, 7.2);
      const mh = rng.range(3.2, 7.6);
      place(props, sculptedRock(mw, mh, mw * 0.65, i * 43 + 9, true), i % 2 ? sandWarm : sandDeep, dx, -0.35, dz, a);
    }
  }
}
