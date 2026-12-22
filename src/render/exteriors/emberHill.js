// Exterior scenery around the arena. BIOME 5: EMBER HILL — Forge Bridges, Lava Aqueducts & Anvils
import { FINISH } from "../palette.js";
import { worldMaterial } from "../materials.js";
import { place, beveledBox, cylinder, torus, octahedron, safeExterior, openRail, gateSills } from "../arena-kit.js";
import { box } from "../../engine/geometry.js";
import { Node } from "../../engine/scene.js";
import { TAU } from "../../core/util.js";

// How wide the rim stands open where the road leaves (the bridge beyond is 3.8)
const GATE = 3.8;

export function buildEmberHillExterior({ view, props, W, H, rng, mat, glow }) {
  // Lighter basalt and iron with a lava-warm rim so the big pillars, chimneys and aqueduct piers shade into faces
  // and edges instead of reading as flat black blocks against the moat.
  const basaltMat = worldMaterial({ color: 0x564a4c, surface: "basalt", rimStrength: 0.5 });
  const basaltDark = worldMaterial({ color: 0x40383c, surface: "basalt", rimStrength: 0.46 });
  const copperMat = mat("metal", FINISH.copper);
  const ironMat = worldMaterial({ color: 0x4a4048, surface: "metal", rimStrength: 0.42 });
  const lavaGlow = glow(0xf05c18, 1.28);
  const goldFlame = glow(0xffbe48, 1.22);

  // Bespoke Perimeter: Interlocking Carved Basalt-and-Bronze Forge Battlements
  for (const sz of [-1, 1]) {
    const zWall = sz * (H + 0.78);
    openRail(props, (l) => beveledBox(l, 0.78, 1.08, 0.1), basaltDark, W * 2 + 2.4, GATE, true, zWall, 0.39);
    openRail(props, (l) => box(l, 0.1, 1.14), copperMat, W * 2 + 2.46, GATE, true, zWall, 0.78);
    const merlons = Math.max(7, Math.round(W * 0.65));
    for (let m = 0; m <= merlons; m++) {
      const mx = -W + (m / merlons) * (W * 2);
      if (Math.abs(mx) < GATE / 2 + 0.6) continue;
      place(props, beveledBox(1.12, 0.44, 0.92, 0.07), basaltMat, mx, 1.04, zWall);
      place(props, box(0.56, 0.12, 0.16), lavaGlow, mx, 0.44, sz * (H + 0.3));
    }
  }
  for (const sx of [-1, 1]) {
    const xWall = sx * (W + 0.78);
    openRail(props, (l) => beveledBox(1.08, 0.78, l, 0.1), basaltDark, H * 2 + 0.6, GATE, false, xWall, 0.39);
    openRail(props, (l) => box(1.14, 0.1, l), copperMat, H * 2 + 0.66, GATE, false, xWall, 0.78);
    const merlons = Math.max(7, Math.round(H * 0.65));
    for (let m = 0; m <= merlons; m++) {
      const mz = -H + (m / merlons) * (H * 2);
      if (Math.abs(mz) < GATE / 2 + 0.6) continue;
      place(props, beveledBox(0.92, 0.44, 1.12, 0.07), basaltMat, xWall, 1.04, mz);
      place(props, box(0.16, 0.12, 0.56), lavaGlow, sx * (W + 0.3), 0.44, mz);
    }
  }

  gateSills(props, ironMat, W, H, GATE - 0.1, 0.28);

  // 4 Corner Landmarks: Roaring Corner Furnace-Chimney Braziers with flickering flame plumes
  let calFlameIdx = 0;
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const cx = sx * (W + 1.9);
      const cz = sz * (H + 1.9);
      place(props, cylinder(1.38, 1.62, 1.4, 6).toFlatShaded(), basaltDark, cx, 0.7, cz);
      place(props, cylinder(1.02, 1.28, 1.85, 6).toFlatShaded(), ironMat, cx, 2.25, cz);
      place(props, torus(1.12, 0.09, 5, 12), copperMat, cx, 2.15, cz, 0, 1, 1, 1, Math.PI / 2);
      place(props, torus(1.06, 0.09, 5, 12), copperMat, cx, 3.16, cz, 0, 1, 1, 1, Math.PI / 2);
      place(props, box(1.45, 0.42, 1.45), lavaGlow, cx, 1.58, cz);
      const flameNode = new Node();
      flameNode.position.set(cx, 3.28, cz);
      place(flameNode, octahedron(0.62), goldFlame, 0, 0.27, 0, 0, 0.95, 1.45, 0.95);
      props.add(flameNode);
      view.rlAnim.push({
        o: flameNode,
        k: "flicker",
        s: 7.2 + calFlameIdx * 0.75,
        a: 0.18,
        ph: calFlameIdx * 1.45,
      });
      calFlameIdx++;
    }
  }

  // Giant Swinging Forge-Hammer & Hanging Bronze Chain Silhouettes on the Northern Horizon
  const zForge = -(H + 16.2);
  if (safeExterior(0, zForge, 4.2, W, H, 0.6)) {
    place(props, beveledBox(1.6, 10.5, 1.6, 0.14), ironMat, -4.2, 5.25, zForge);
    place(props, beveledBox(1.6, 10.5, 1.6, 0.14), ironMat, 4.2, 5.25, zForge);
    place(props, beveledBox(10.6, 1.25, 1.9, 0.14), basaltDark, 0, 10.4, zForge);
    // Swinging pendulum pivot at crossbeam: hanging bronze chain links + monumental forge hammer
    const hammerPivot = new Node();
    hammerPivot.position.set(0, 10.0, zForge);
    for (let cy = 6.2; cy <= 9.6; cy += 0.85) {
      place(hammerPivot, torus(0.36, 0.08, 5, 10), copperMat, 0, cy - 10.0, 0, (cy * 2) % Math.PI);
    }
    place(hammerPivot, beveledBox(3.8, 1.85, 2.1, 0.16), ironMat, 0, -5.1, 0);
    place(hammerPivot, box(3.9, 0.22, 2.2), copperMat, 0, -5.1, 0);
    place(hammerPivot, box(3.4, 0.26, 1.8), lavaGlow, 0, -5.98, 0);
    props.add(hammerPivot);
    view.rlAnim.push({ o: hammerPivot, k: "swing", s: 1.15, a: 0.24, ph: 0 });
  }

  // 4 Cardinal Dark-Iron & Basalt Magma Bridges spanning the molten moat
  for (const sz of [-1, 1]) {
    const bz = sz * (H + 4.2);
    place(props, beveledBox(3.8, 0.56, 5.5, 0.1), ironMat, 0, 0.28, bz);
    for (const side of [-1.78, 1.78]) {
      place(props, beveledBox(0.32, 0.36, 5.4, 0.05), basaltDark, side, 0.64, bz);
      place(props, box(0.14, 0.08, 5.42), copperMat, side, 0.84, bz);
      place(props, cylinder(0.34, 0.44, 2.3, 6).toFlatShaded(), basaltMat, side, 1.15, sz * (H + 2.1));
      place(props, torus(0.42, 0.08, 5, 10), copperMat, side, 2.28, sz * (H + 2.1), 0, 1, 1, 1, Math.PI / 2);
      place(props, octahedron(0.34), goldFlame, side, 2.6, sz * (H + 2.1));
    }
  }
  for (const sx of [-1, 1]) {
    const bx = sx * (W + 4.2);
    place(props, beveledBox(5.5, 0.56, 3.8, 0.1), ironMat, bx, 0.28, 0);
    for (const side of [-1.78, 1.78]) {
      place(props, beveledBox(5.4, 0.36, 0.32, 0.05), basaltDark, bx, 0.64, side);
      place(props, box(5.42, 0.08, 0.14), copperMat, bx, 0.84, side);
      place(props, cylinder(0.34, 0.44, 2.3, 6).toFlatShaded(), basaltMat, sx * (W + 2.1), 1.15, side);
      place(props, torus(0.42, 0.08, 5, 10), copperMat, sx * (W + 2.1), 2.28, side, 0, 1, 1, 1, Math.PI / 2);
      place(props, octahedron(0.34), goldFlame, sx * (W + 2.1), 2.6, side);
    }
  }

  // Helper: Elevated Stone Lava-Aqueduct pouring animated glowing molten magma into a crucible basin!
  let pourIdx = 0;
  const buildAqueduct = (ax, az, rotY, height = 5.6) => {
    if (!safeExterior(ax, az, 4.6, W, H, 0.6)) return;
    const alongX = Math.abs(Math.cos(rotY)) > 0.5;
    const spanW = alongX ? 7.2 : 1.7;
    const spanD = alongX ? 1.7 : 7.2;
    for (const off of [-2.4, 2.4]) {
      const px = ax + (alongX ? off : 0);
      const pz = az + (alongX ? 0 : off);
      place(props, beveledBox(1.4, height, 1.4, 0.12), basaltDark, px, height * 0.5, pz);
      place(props, box(1.52, 0.18, 1.52), copperMat, px, height * 0.68, pz);
    }
    // Top channel & glowing molten lava trough
    place(props, beveledBox(spanW, 0.85, spanD, 0.12), basaltMat, ax, height + 0.2, az);
    place(props, box(alongX ? 7.0 : 0.95, 0.22, alongX ? 0.95 : 7.0), lavaGlow, ax, height + 0.58, az);
    // Spout lip + animated vertical pouring molten magma stream + glowing crucible basin below!
    const dirX = Math.sin(rotY);
    const dirZ = Math.cos(rotY);
    const sx = ax + dirX * 1.15;
    const sz = az + dirZ * 1.15;
    if (safeExterior(sx, sz, 1.8, W, H, 0.45)) {
      place(props, beveledBox(1.1, 0.42, 1.1, 0.08), copperMat, sx, height + 0.18, sz);
      place(props, cylinder(1.45, 1.15, 0.72, 8).toFlatShaded(), basaltDark, sx, 0.36, sz);
      const pourNode = new Node();
      pourNode.position.set(sx, 0, sz);
      place(pourNode, cylinder(0.24, 0.34, height + 0.1, 7), lavaGlow, 0, height * 0.5, 0);
      place(pourNode, cylinder(1.18, 1.18, 0.18, 8), goldFlame, 0, 0.7, 0);
      place(pourNode, octahedron(0.32), goldFlame, 0, 0.92, 0);
      props.add(pourNode);
      view.rlAnim.push({ o: pourNode, k: "pour", s: 4.4 + pourIdx * 0.6, a: 0.14, ph: pourIdx * 1.2 });
      pourIdx++;
    }
  };

  buildAqueduct(-W * 0.52, -(H + 9.8), 0, 5.8);
  buildAqueduct(W * 0.52, -(H + 9.8), 0, 5.8);
  buildAqueduct(-(W + 9.8), -H * 0.42, Math.PI / 2, 5.2);
  buildAqueduct(W + 9.8, -H * 0.42, -Math.PI / 2, 5.2);

  // Monumental Anvil-Shrines & Foundry Halls on the corners & flanks
  const anvilSpots = [
    [-(W + 9.4), -(H + 9.4)],
    [W + 9.4, -(H + 9.4)],
    [-(W + 9.6), H * 0.48],
    [W + 9.6, H * 0.48],
  ];
  for (const [ax, az] of anvilSpots) {
    if (!safeExterior(ax, az, 3.2, W, H, 0.5)) continue;
    place(props, cylinder(2.3, 2.7, 0.9, 6).toFlatShaded(), basaltDark, ax, 0.45, az);
    place(props, beveledBox(2.2, 1.25, 1.35, 0.12), ironMat, ax, 1.48, az);
    place(props, beveledBox(3.4, 0.72, 1.55, 0.1), ironMat, ax, 2.38, az);
    place(props, box(2.4, 0.14, 1.62), copperMat, ax, 1.96, az);
    place(props, box(1.6, 0.32, 1.42), lavaGlow, ax, 1.25, az);
  }

  // Stepped Giant's Causeway Hexagonal Basalt Colonnade Cliffs around the outer crater rim
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * TAU + rng.range(-0.05, 0.05);
    const distC = rng.range(7.8, 16.5);
    const cx = Math.cos(a) * (W + distC);
    const cz = Math.sin(a) * (H + distC);
    if (!safeExterior(cx, cz, 3.0, W, H, 0.5)) continue;
    if ((Math.abs(cx) < 3.4 && Math.abs(cz) > H) || (Math.abs(cz) < 3.4 && Math.abs(cx) > W)) continue;
    const ch = cz > H ? rng.range(2.2, 4.4) : rng.range(3.8, 9.6);
    const cr = rng.range(1.2, 2.3);
    place(props, cylinder(cr, cr * 1.12, ch, 6).toFlatShaded(), basaltMat, cx, ch * 0.5 - 0.2, cz, a);
    place(
      props,
      cylinder(cr * 0.72, cr * 0.8, ch * 0.68, 6).toFlatShaded(),
      basaltDark,
      cx + cr * 0.65,
      ch * 0.34 - 0.2,
      cz,
      a + 0.5,
    );
    if (i % 4 === 0) {
      place(props, cylinder(cr * 0.52, cr * 0.58, 0.22, 6), lavaGlow, cx, ch - 0.14, cz);
    }
  }
}
