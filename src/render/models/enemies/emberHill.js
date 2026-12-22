// Ember Hill enemy models: each pushes its parts onto body (lit) and glow (emissive).
import {
  BRASS,
  COPPER,
  LEATHER,
  IRON,
  VERMILION,
  PARCHMENT,
  SOCKET,
  G_BOX,
  G_BEV,
  G_OCT,
  G_CYL8,
  G_CYL6,
  G_CONE6,
  G_SPH,
  G_TOR_SM,
  G_POT,
  G_ROBE,
  G_BUG,
  G_DOME,
  part,
  eyePair,
} from "../kit.js";

export const EMBERHILL_ENEMIES = {
  ironGolem(accent, body, glow) {
    // Forged giant: riveted barrel chest with a furnace grate, small sunken head, boulder shoulders and anvil fists
    const STEEL = 0x8c8890,
      STEEL_DARK = 0x57525e,
      BAND = 0xc98a4a;
    body.push(
      ...[-1, 1].flatMap((side) => {
        const legAnim = [2, 0.56, 0, side > 0 ? Math.PI : 0];
        const armAnim = [2, 1.24, 0.06, side > 0 ? 0 : Math.PI];
        return [
          part(G_CYL8, STEEL_DARK, { y: 0.34, z: side * 0.32, sx: 0.36, sy: 0.44, sz: 0.36, anim: legAnim }),
          part(G_BEV, STEEL, { x: 0.08, y: 0.12, z: side * 0.34, sx: 0.58, sy: 0.24, sz: 0.44, anim: legAnim }),
          part(G_SPH, STEEL, { y: 1.3, z: side * 0.72, sx: 0.64, sy: 0.58, sz: 0.58 }),
          part(G_TOR_SM, BAND, { y: 1.24, z: side * 0.74, rx: Math.PI / 2, sx: 0.6, sy: 0.6, sz: 0.5 }),
          part(G_CYL8, STEEL_DARK, { x: 0.1, y: 0.94, z: side * 0.86, sx: 0.28, sy: 0.5, sz: 0.28, anim: armAnim }),
          part(G_BEV, STEEL, { x: 0.18, y: 0.6, z: side * 0.88, sx: 0.54, sy: 0.46, sz: 0.46, anim: armAnim }),
          part(G_BEV, BAND, { x: 0.18, y: 0.78, z: side * 0.88, sx: 0.46, sy: 0.1, sz: 0.5, anim: armAnim }),
        ];
      }),
      part(G_POT, STEEL, { y: 0.5, sx: 1.12, sy: 1.08, sz: 1.26 }),
      part(G_TOR_SM, BAND, { y: 0.72, rx: Math.PI / 2, sx: 1.1, sy: 1.24, sz: 0.8 }),
      part(G_SPH, STEEL_DARK, { x: 0.18, y: 1.58, sx: 0.6, sy: 0.52, sz: 0.62 }),
      part(G_BEV, STEEL, { x: 0.34, y: 1.78, rz: -0.2, sx: 0.4, sy: 0.12, sz: 0.64 }),
      // Chimney on the shoulder
      part(G_CYL8, STEEL_DARK, { x: -0.36, y: 1.66, z: -0.26, rz: 0.15, sx: 0.24, sy: 0.62, sz: 0.24 }),
      part(G_TOR_SM, BAND, { x: -0.41, y: 1.96, z: -0.26, rx: Math.PI / 2, sx: 0.28, sy: 0.28, sz: 0.28 }),
      // Grate bars over the belly fire
      ...[-0.18, 0, 0.18].map((z) => part(G_BOX, IRON, { x: 0.58, y: 1.02, z, sx: 0.08, sy: 0.4, sz: 0.06 })),
    );
    eyePair(body, glow, { x: 0.46, y: 1.6, z: 0.14, s: 0.14 });
    glow.push(
      part(G_SPH, 0xffffff, { x: 0.42, y: 1.02, sx: 0.28, sy: 0.38, sz: 0.56, anim: [4, 1.02, 0.42, -1.4] }),
      part(G_SPH, 0xffffff, { x: -0.41, y: 1.98, z: -0.26, sx: 0.16, sy: 0.12, sz: 0.16 }),
    );
  },
  firePot(accent, body, glow) {
    // Runaway cooking pot: copper belly, rattling lid, stubby feet, handles for ears and a lit fuse
    const POT = 0xe08048;
    body.push(
      part(G_POT, POT, { y: 0.16, sx: 1.06, sy: 0.92, sz: 1.06, anim: [4, 0.62, 0, -1.4] }),
      part(G_TOR_SM, BRASS, { y: 0.98, rx: Math.PI / 2, sx: 0.74, sy: 0.74, sz: 0.74 }),
      part(G_DOME, VERMILION, { y: 1.02, sx: 0.72, sy: 0.24, sz: 0.72 }),
      part(G_CYL6, PARCHMENT, { x: -0.04, y: 1.34, rz: 0.25, sx: 0.07, sy: 0.3, sz: 0.07 }),
      ...[-1, 1].flatMap((side) => [
        part(G_TOR_SM, BRASS, { y: 0.72, z: side * 0.6, ry: Math.PI / 2, sx: 0.34, sy: 0.34, sz: 0.34 }),
        part(G_SPH, IRON, {
          x: 0.06,
          y: 0.1,
          z: side * 0.28,
          sx: 0.36,
          sy: 0.2,
          sz: 0.26,
          anim: [2, 0.28, 0.06, side > 0 ? Math.PI : 0],
        }),
      ]),
      part(G_SPH, SOCKET, { x: 0.5, y: 0.44, sx: 0.12, sy: 0.14, sz: 0.36 }),
    );
    eyePair(body, glow, { x: 0.47, y: 0.68, z: 0.18, s: 0.18 });
    glow.push(
      part(G_BOX, 0xffffff, { x: 0.55, y: 0.45, sx: 0.06, sy: 0.05, sz: 0.24 }),
      part(G_OCT, 0xffffff, { x: -0.08, y: 1.56, sx: 0.26, sy: 0.34, sz: 0.26, anim: [4, 1.5, -0.08, -2.0] }),
    );
  },
  mineCart(accent, body, glow) {
    // Haunted mine cart: a plank tub on four spinning wheels, heaped with live bombs, twin headlamps for eyes
    const WOOD = 0xb87848,
      WOOD_DARK = 0x7a4a30;
    body.push(
      part(G_BEV, WOOD, { y: 0.56, sx: 1.2, sy: 0.46, sz: 0.86 }),
      ...[-1, 1].map((side) => part(G_BOX, WOOD_DARK, { y: 0.56, z: side * 0.43, sx: 1.08, sy: 0.05, sz: 0.04 })),
      part(G_BEV, 0x9a96a0, { y: 0.8, sx: 1.3, sy: 0.1, sz: 0.96 }),
      part(G_BEV, 0x9a96a0, { y: 0.34, sx: 1.24, sy: 0.1, sz: 0.76 }),
      part(G_BEV, 0x9a96a0, { x: 0.62, y: 0.4, sx: 0.12, sy: 0.18, sz: 0.62 }),
      ...[-0.36, 0.36].flatMap((x) =>
        [-1, 1].flatMap((side) => [
          part(G_CYL8, 0x6a6672, {
            x,
            y: 0.2,
            z: side * 0.46,
            rx: Math.PI / 2,
            sx: 0.4,
            sy: 0.12,
            sz: 0.4,
            anim: [6, 0.2, x, 9.5],
          }),
          part(G_BOX, BRASS, { x, y: 0.2, z: side * 0.53, sx: 0.32, sy: 0.07, sz: 0.04, anim: [6, 0.2, x, 9.5] }),
        ]),
      ),
      // The bomb heap
      ...[
        [-0.26, 0.94, -0.18, 0.44],
        [0.14, 0.94, 0.18, 0.46],
        [-0.3, 0.92, 0.24, 0.36],
        [0.26, 0.92, -0.22, 0.36],
        [-0.04, 1.16, 0, 0.42],
      ].map(([x, y, z, r]) => part(G_SPH, 0x4a4454, { x, y, z, sx: r, sy: r, sz: r })),
      part(G_CYL6, PARCHMENT, { x: -0.04, y: 1.42, rz: 0.3, sx: 0.06, sy: 0.18, sz: 0.06 }),
    );
    eyePair(body, glow, { x: 0.62, y: 0.62, z: 0.22, s: 0.2 });
    glow.push(
      part(G_OCT, 0xffffff, { x: -0.08, y: 1.54, sx: 0.2, sy: 0.24, sz: 0.2, anim: [4, 1.5, -0.08, -1.8] }),
      part(G_OCT, 0xffffff, { x: 0.14, y: 1.18, z: 0.2, sx: 0.12, sy: 0.12, sz: 0.12 }),
    );
  },
  bombMaker(accent, body, glow) {
    // Stout forge tinkerer: red coat, big soot beard, brass goggles, a pack full of powder and a bomb in hand
    const COAT = 0xd8503c,
      SKIN = 0xe8b088,
      BEARD = 0xe8dcc8;
    body.push(
      part(G_ROBE, COAT, { x: -0.04, y: 0.16, sx: 0.94, sy: 0.84, sz: 0.94 }),
      part(G_TOR_SM, IRON, { x: -0.04, y: 0.5, rx: Math.PI / 2, sx: 0.8, sy: 0.8, sz: 0.8 }),
      part(G_SPH, SKIN, { x: 0.08, y: 1.12, sx: 0.58, sy: 0.54, sz: 0.58 }),
      part(G_CONE6, BEARD, { x: 0.3, y: 0.82, rx: Math.PI, rz: 0.25, sx: 0.44, sy: 0.6, sz: 0.56 }),
      part(G_SPH, SKIN, { x: 0.42, y: 1.04, sx: 0.18, sy: 0.16, sz: 0.18 }),
      part(G_DOME, LEATHER, { x: 0.02, y: 1.2, sx: 0.66, sy: 0.36, sz: 0.66 }),
      part(G_TOR_SM, BRASS, { x: 0.36, y: 1.2, z: -0.14, ry: Math.PI / 2, sx: 0.25, sy: 0.25, sz: 0.25 }),
      part(G_TOR_SM, BRASS, { x: 0.36, y: 1.2, z: 0.14, ry: Math.PI / 2, sx: 0.25, sy: 0.25, sz: 0.25 }),
      // Backpack of bombs
      part(G_BEV, LEATHER, { x: -0.52, y: 0.72, sx: 0.4, sy: 0.66, sz: 0.72 }),
      part(G_SPH, 0x4a4454, { x: -0.54, y: 1.12, z: -0.18, sx: 0.36, sy: 0.36, sz: 0.36 }),
      part(G_SPH, 0x4a4454, { x: -0.54, y: 1.12, z: 0.2, sx: 0.32, sy: 0.32, sz: 0.32 }),
      ...[-1, 1].flatMap((side) => [
        part(G_CYL8, COAT, { x: 0.2, y: 0.74, z: side * 0.48, rz: -0.9, sx: 0.22, sy: 0.46, sz: 0.22 }),
        part(G_SPH, SKIN, { x: 0.44, y: 0.66, z: side * 0.5, sx: 0.2, sy: 0.2, sz: 0.2 }),
        part(G_SPH, IRON, {
          x: 0.1,
          y: 0.1,
          z: side * 0.24,
          sx: 0.42,
          sy: 0.2,
          sz: 0.28,
          anim: [2, 0.36, 0.06, side > 0 ? Math.PI : 0],
        }),
      ]),
      part(G_SPH, 0x4a4454, { x: 0.52, y: 0.84, z: 0.5, sx: 0.32, sy: 0.32, sz: 0.32, anim: [4, 0.84, 0.52, -1.2] }),
    );
    eyePair(body, glow, { x: 0.34, y: 1.2, z: 0.14, s: 0.15 });
    glow.push(
      ...[
        [0.52, 1.06, 0.5],
        [-0.54, 1.36, -0.18],
        [-0.54, 1.34, 0.2],
      ].map(([x, y, z], i) => part(G_OCT, 0xffffff, { x, y, z, sx: 0.15, sy: 0.2, sz: 0.15, anim: [4, y, x, -1 - i] })),
    );
  },
  cinderSlinger(accent, body, glow) {
    // Ash-grey ember imp: curling horns, wide ears, leather apron and a long ladle brimming with live coals
    const ASH = 0xb09a92,
      HORN = 0xf4e0b8;
    body.push(
      part(G_BUG, ASH, { y: 0.2, sx: 0.66, sy: 0.72, sz: 0.62 }),
      part(G_BEV, 0xc8603a, { x: 0.2, y: 0.5, sx: 0.24, sy: 0.46, sz: 0.42 }),
      part(G_SPH, ASH, { x: 0.08, y: 1.1, sx: 0.68, sy: 0.6, sz: 0.66 }),
      part(G_CONE6, ASH, { x: 0.44, y: 1.02, rz: -Math.PI / 2, sx: 0.14, sy: 0.24, sz: 0.14 }),
      ...[-1, 1].flatMap((side) => [
        part(G_CONE6, HORN, { x: 0.02, y: 1.42, z: side * 0.24, rx: side * 0.45, sx: 0.17, sy: 0.38, sz: 0.17 }),
        part(G_CONE6, HORN, {
          x: -0.06,
          y: 1.62,
          z: side * 0.27,
          rx: side * -0.4,
          rz: 0.3,
          sx: 0.11,
          sy: 0.28,
          sz: 0.11,
        }),
        part(G_CONE6, ASH, { x: -0.02, y: 1.12, z: side * 0.46, rx: side * 1.35, sx: 0.12, sy: 0.44, sz: 0.24 }),
        part(G_CYL6, 0x7a645e, {
          y: 0.2,
          z: side * 0.18,
          sx: 0.16,
          sy: 0.32,
          sz: 0.16,
          anim: [2, 0.36, 0, side > 0 ? Math.PI : 0],
        }),
        part(G_SPH, 0x7a645e, {
          x: 0.08,
          y: 0.07,
          z: side * 0.18,
          sx: 0.32,
          sy: 0.14,
          sz: 0.2,
          anim: [2, 0.36, 0, side > 0 ? Math.PI : 0],
        }),
      ]),
      part(G_CYL6, ASH, { x: 0.2, y: 0.76, z: 0.36, rz: -1.2, sx: 0.13, sy: 0.44, sz: 0.13, anim: [4, 0.8, 0, 0.0] }),
      part(G_CYL6, ASH, { x: 0.18, y: 0.72, z: -0.32, rz: -0.9, sx: 0.13, sy: 0.36, sz: 0.13 }),
      part(G_CYL6, IRON, {
        x: 0.44,
        y: 0.82,
        z: 0.38,
        rz: -Math.PI / 2 + 0.12,
        sx: 0.08,
        sy: 0.9,
        sz: 0.08,
        anim: [4, 0.8, 0, 0.0],
      }),
      part(G_POT, COPPER, { x: 0.94, y: 0.74, z: 0.38, sx: 0.4, sy: 0.28, sz: 0.4, anim: [4, 0.8, 0, 0.0] }),
      part(G_CONE6, ASH, { x: -0.44, y: 0.42, rz: 1.1, sx: 0.12, sy: 0.6, sz: 0.12, anim: [7, 0.42, -0.24, 4.2] }),
    );
    eyePair(body, glow, { x: 0.36, y: 1.18, z: 0.17, s: 0.17 });
    glow.push(
      part(G_SPH, 0xffffff, { x: 0.94, y: 1.02, z: 0.38, sx: 0.32, sy: 0.24, sz: 0.32, anim: [4, 0.8, 0, 0.0] }),
      part(G_OCT, 0xffffff, { x: -0.72, y: 0.58, sx: 0.2, sy: 0.28, sz: 0.2, anim: [7, 0.42, -0.24, 4.2] }),
    );
  },
};
