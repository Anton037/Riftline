// Shared model primitives and material colors.
import { FINISH } from "../palette.js";
import {
  box,
  beveledBox,
  octahedron,
  cylinder,
  cone,
  icosahedron,
  torus,
  closedLathe,
  lathe,
  meshPart,
  sphere,
} from "../../engine/geometry.js";
import { MeshNode } from "../../engine/scene.js";

// Storybook material color families (porcelain, burnished metals, dyed cloth, chitin, wrought iron)
const IVORY = FINISH.ivory; // 0xeadcc2 warm glazed porcelain
const CREAM = 0xf4ead6; // bright ceramic highlight
const BRASS = FINISH.brass; // 0xe2ab56 burnished brass
const COPPER = FINISH.copper; // 0xd87848 warm hammered copper
const LEATHER = 0x6c422c; // oiled saddle leather
const CLOAK_TEAL = 0x265c64; // hero deep sea-teal travel cloak
const CLOAK_TRIM = 0xd88844; // warm amber hem trim
const IRON = 0x2c2936; // dark wrought iron (warm plum-charcoal)
const BRONZE = 0x4b746a; // patinated verdigris bronze
const VERMILION = 0xb83834; // volatile kettle lacquer red
const NAVY_ROBE = 0x243854; // artillery twilight-indigo cloth
const CHITIN_DARK = 0x3a2a24; // warm umber critter carapace
const PARCHMENT = 0xeee2c8; // paper-lantern ivory
const SOCKET = 0x1c1620; // near-black behind every glowing eye

// Cached primitive & sculpted storybook lathe geometries reused by kit builders
const G_BOX = box(1, 1, 1);
const G_BEV = beveledBox(1, 1, 1, 0.16);
const G_OCT = octahedron(0.5);
const G_CYL8 = cylinder(0.5, 0.5, 1, 8);
const G_CYL6 = cylinder(0.5, 0.5, 1, 6);
const G_CONE6 = cone(0.5, 1, 6);
const G_SPH = icosahedron(0.5, 1);
const G_TOR = torus(0.5, 0.095, 5, 12);
const G_TOR_SM = torus(0.5, 0.12, 4, 10);

// Curved storybook lathe silhouettes (all closed outward-wound solids), each with a rounder twin for large parts
const latheTwin = new Map();
const turned = (profile, segs) => {
  const geo = closedLathe(profile, segs);
  latheTwin.set(geo, closedLathe(profile, 14));
  return geo;
};
const G_HOOD = turned(
  [
    [0.48, 0.0],
    [0.46, 0.24],
    [0.36, 0.58],
    [0.2, 0.84],
    [0.02, 1.0],
  ],
  8,
);
const G_POT = turned(
  [
    [0.3, 0.0],
    [0.49, 0.26],
    [0.52, 0.58],
    [0.38, 0.86],
    [0.26, 1.0],
  ],
  10,
);
const G_BELL = turned(
  [
    [0.22, 0.0],
    [0.24, 0.52],
    [0.36, 0.82],
    [0.5, 1.0],
  ],
  8,
);
// The rolled rim doubles back to form a hollow bronze bell with a visible clapper.
const G_CAST_BELL = lathe(
  [
    [0, 0.83],
    [0.27, 0.8],
    [0.38, 0.26],
    [0.51, 0],
    [0.61, 0],
    [0.62, 0.04],
    [0.45, 0.31],
    [0.34, 0.84],
    [0.27, 0.94],
    [0, 0.94],
  ],
  16,
);
G_CAST_BELL.shared = true;
const G_ROBE = turned(
  [
    [0.5, 0.0],
    [0.44, 0.34],
    [0.35, 0.72],
    [0.26, 1.0],
  ],
  8,
);
const G_BUG = turned(
  [
    [0.14, 0.0],
    [0.44, 0.26],
    [0.5, 0.56],
    [0.36, 0.84],
    [0.1, 1.0],
  ],
  8,
);
const G_LANTERN = turned(
  [
    [0.22, 0.0],
    [0.44, 0.28],
    [0.46, 0.72],
    [0.24, 1.0],
  ],
  6,
);
const G_DOME = turned(
  [
    [0.5, 0.0],
    [0.48, 0.36],
    [0.36, 0.74],
    [0.16, 0.96],
    [0.02, 1.0],
  ],
  8,
);

// The same shapes with rounder outlines. A part takes the finer one when it is wide enough for its corners to show at
// gameplay distance, so knobs, legs and eyes stay cheap and hats, bellies and wheels look round.
const FINE = new Map([
  [G_CYL8, [0.5, cylinder(0.5, 0.5, 1, 14)]],
  [G_CYL6, [0.34, cylinder(0.5, 0.5, 1, 10)]],
  [G_CONE6, [0.4, cone(0.5, 1, 10)]],
  [G_SPH, [0.62, sphere(0.5, 11, 7)]],
  [G_TOR, [0.6, torus(0.5, 0.095, 5, 20)]],
  [G_TOR_SM, [0.7, torus(0.5, 0.12, 4, 18)]],
  ...[...latheTwin].map(([geo, fine]) => [geo, [0.55, fine]]),
]);
// and what is only a dot on screen (eyes, nostrils, knuckles) gives its triangles back
const DOT = sphere(0.5, 6, 4);
const part = (geo, color, p) => {
  if (geo === G_SPH && Math.max(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1) <= 0.24) return meshPart(DOT, color, p);
  const fine = FINE.get(geo);
  return meshPart(fine && Math.max(p.sx ?? 1, p.sz ?? 1) >= fine[0] ? fine[1] : geo, color, p);
};

// A straight rod between two points, so jointed shapes (antlers, horns, spider legs) always connect.
function limb(from, to, thickness, color, geo = G_CYL6, extra = {}) {
  const dx = to[0] - from[0],
    dy = to[1] - from[1],
    dz = to[2] - from[2];
  const length = Math.hypot(dx, dy, dz) || 1e-6;
  return part(geo, color, {
    x: (from[0] + to[0]) / 2,
    y: (from[1] + to[1]) / 2,
    z: (from[2] + to[2]) / 2,
    rx: Math.atan2(dz, dy),
    rz: -Math.asin(dx / length),
    sx: thickness,
    sy: length,
    sz: thickness,
    ...extra,
  });
}

// The shared face of every enemy: a dark socket on the body and a glowing eye in the enemy's own colour, one per side.
// It is what tells a foe from scenery at gameplay distance and shows which way it is looking.
function eyePair(body, glow, { x, y, z, s = 0.16, socket = 1.45, anim }) {
  for (const side of [-1, 1]) {
    body.push(
      part(G_SPH, SOCKET, { x: x - s * 0.24, y, z: side * z, sx: s * socket, sy: s * socket, sz: s * socket, anim }),
    );
    glow.push(part(G_SPH, 0xffffff, { x: x + s * 0.3, y, z: side * z, sx: s * 0.9, sy: s * 1.05, sz: s, anim }));
  }
}

function addMesh(parent, geo, mat, p = {}) {
  const m = new MeshNode(geo, mat);
  if (p.x || p.y || p.z) m.position.set(p.x || 0, p.y || 0, p.z || 0);
  if (p.rx || p.ry || p.rz) m.rotation.set(p.rx || 0, p.ry || 0, p.rz || 0);
  if (p.sx != null || p.sy != null || p.sz != null) m.scale.set(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1);
  parent.add(m);
  return m;
}

export {
  IVORY,
  CREAM,
  BRASS,
  COPPER,
  LEATHER,
  CLOAK_TEAL,
  CLOAK_TRIM,
  IRON,
  BRONZE,
  VERMILION,
  NAVY_ROBE,
  CHITIN_DARK,
  PARCHMENT,
  SOCKET,
  G_BOX,
  G_BEV,
  G_OCT,
  G_CYL8,
  G_CYL6,
  G_CONE6,
  G_SPH,
  G_TOR,
  G_TOR_SM,
  G_HOOD,
  G_POT,
  G_BELL,
  G_CAST_BELL,
  G_ROBE,
  G_BUG,
  G_LANTERN,
  G_DOME,
  part,
  eyePair,
  limb,
  addMesh,
};
