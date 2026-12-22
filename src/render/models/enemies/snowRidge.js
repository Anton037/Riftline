// Snow Ridge enemy models: each pushes its parts onto body (lit) and glow (emissive).
import {
  CREAM,
  BRASS,
  LEATHER,
  IRON,
  SOCKET,
  G_BOX,
  G_BEV,
  G_OCT,
  G_CYL8,
  G_CYL6,
  G_CONE6,
  G_SPH,
  G_TOR_SM,
  G_BELL,
  G_ROBE,
  G_BUG,
  part,
  eyePair,
} from "../kit.js";
import { TAU } from "../../../core/util.js";
import { sculptedCrystal, radialStrideMode } from "../../../engine/geometry.js";
import { ENEMY_MUZZLES } from "../../../data/combat-effects.js";

export const SNOWRIDGE_ENEMIES = {
  shieldGuard(accent, body, glow) {
    // Snow bear sentinel: cream fur, round ears, a red scarf and a tall brass-bound shield held square in front
    const FUR = 0xf6ecd8,
      FUR_SHADE = 0xd8c4a4;
    body.push(
      ...[-1, 1].flatMap((side) => [
        part(G_SPH, FUR_SHADE, {
          x: -0.06,
          y: 0.14,
          z: side * 0.32,
          sx: 0.52,
          sy: 0.34,
          sz: 0.38,
          anim: [2, 0.4, -0.1, side > 0 ? Math.PI : 0],
        }),
        part(G_SPH, FUR, { x: -0.1, y: 1.72, z: side * 0.27, sx: 0.22, sy: 0.24, sz: 0.2 }),
        part(G_SPH, FUR, { x: 0.18, y: 0.92, z: side * 0.56, rz: -0.6, sx: 0.4, sy: 0.6, sz: 0.36 }),
      ]),
      part(G_SPH, FUR, { x: -0.16, y: 0.74, sx: 1.06, sy: 1.16, sz: 1.14 }),
      part(G_SPH, FUR, { x: -0.04, y: 1.46, sx: 0.68, sy: 0.6, sz: 0.7 }),
      part(G_SPH, CREAM, { x: 0.28, y: 1.38, sx: 0.34, sy: 0.26, sz: 0.34 }),
      part(G_SPH, SOCKET, { x: 0.44, y: 1.44, sx: 0.13, sy: 0.11, sz: 0.16 }),
      part(G_TOR_SM, 0xd84a4a, { x: -0.06, y: 1.16, rx: Math.PI / 2, sx: 0.76, sy: 0.76, sz: 1.0 }),
      part(G_BEV, 0xd84a4a, {
        x: -0.56,
        y: 0.96,
        z: 0.2,
        rz: 0.3,
        sx: 0.1,
        sy: 0.5,
        sz: 0.2,
        anim: [7, 1.16, -0.5, 3.0],
      }),
      // Shield: three boards, a brass rim and boss
      part(G_BEV, 0x3f7f9c, { x: 0.66, y: 0.7, sx: 0.16, sy: 1.16, sz: 0.62, anim: [4, 0.7, 0.66, 0.0] }),
      ...[-1, 1].map((side) =>
        part(G_BEV, 0x5a9cb8, {
          x: 0.57,
          y: 0.7,
          z: side * 0.48,
          ry: side * -0.36,
          sx: 0.15,
          sy: 1.04,
          sz: 0.46,
          anim: [4, 0.7, 0.57, 0.0],
        }),
      ),
      part(G_BEV, BRASS, { x: 0.7, y: 1.12, sx: 0.14, sy: 0.12, sz: 0.68, anim: [4, 0.7, 0.7, 0.0] }),
      part(G_BEV, BRASS, { x: 0.7, y: 0.28, sx: 0.14, sy: 0.12, sz: 0.68, anim: [4, 0.7, 0.7, 0.0] }),
      part(G_SPH, BRASS, { x: 0.74, y: 0.7, sx: 0.2, sy: 0.4, sz: 0.4, anim: [4, 0.7, 0.74, 0.0] }),
    );
    eyePair(body, glow, { x: 0.27, y: 1.55, z: 0.15, s: 0.12 });
    glow.push(part(G_OCT, 0xffffff, { x: 0.84, y: 0.7, sx: 0.12, sy: 0.28, sz: 0.2, anim: [4, 0.7, 0.84, 0.0] }));
  },
  longshot(accent, body, glow) {
    const muzzle = ENEMY_MUZZLES.longshot;
    // Fur-hooded marksman: crimson parka, big white ruff and a long brass-mouthed rifle resting on a forked stick
    const PARKA = 0xc4475c,
      FUR = 0xf8f0e4,
      recoil = [4, muzzle.height, 0.4, 0.0];
    body.push(
      part(G_ROBE, PARKA, { x: -0.08, y: 0.18, sx: 0.78, sy: 0.98, sz: 0.78 }),
      part(G_TOR_SM, FUR, { x: -0.08, y: 0.24, rx: Math.PI / 2, sx: 0.76, sy: 0.76, sz: 0.76 }),
      part(G_SPH, PARKA, { x: -0.06, y: 1.42, sx: 0.66, sy: 0.7, sz: 0.68 }),
      part(G_CONE6, PARKA, { x: -0.36, y: 1.66, rz: 1.0, sx: 0.36, sy: 0.46, sz: 0.36 }),
      part(G_TOR_SM, FUR, { x: 0.16, y: 1.42, ry: Math.PI / 2, sx: 0.6, sy: 0.6, sz: 0.9 }),
      part(G_SPH, SOCKET, { x: 0.12, y: 1.42, sx: 0.36, sy: 0.46, sz: 0.46 }),
      ...[-1, 1].flatMap((side) => [
        part(G_SPH, LEATHER, {
          x: 0.02,
          y: 0.1,
          z: side * 0.2,
          sx: 0.4,
          sy: 0.2,
          sz: 0.24,
          anim: [2, 0.36, 0, side > 0 ? Math.PI : 0],
        }),
        part(G_CYL8, PARKA, {
          x: 0.22,
          y: 1.04,
          z: side * 0.24,
          ry: side * 0.4,
          rz: Math.PI / 2,
          sx: 0.2,
          sy: 0.5,
          sz: 0.2,
        }),
        part(G_SPH, LEATHER, { x: 0.46, y: 1.06, z: side * 0.12, sx: 0.18, sy: 0.18, sz: 0.16 }),
      ]),
      // Rifle
      part(G_BEV, 0x9a6038, { x: 0.28, y: muzzle.height - 0.04, sx: 0.66, sy: 0.16, sz: 0.11, anim: recoil }),
      part(G_CYL6, 0xc8d4dc, { x: 0.94, y: muzzle.height, rz: Math.PI / 2, sx: 0.1, sy: 1.1, sz: 0.1, anim: recoil }),
      part(G_BELL, BRASS, {
        x: muzzle.forward - 0.28,
        y: muzzle.height,
        rz: -Math.PI / 2,
        sx: 0.24,
        sy: 0.28,
        sz: 0.24,
        anim: recoil,
      }),
      part(G_CYL6, BRASS, { x: 0.5, y: 1.26, rz: Math.PI / 2, sx: 0.12, sy: 0.42, sz: 0.12, anim: recoil }),
      part(G_CYL6, 0x9a6038, { x: 0.98, y: 0.52, sx: 0.07, sy: 1.08, sz: 0.07 }),
    );
    eyePair(body, glow, { x: 0.27, y: 1.46, z: 0.11, s: 0.13 });
    glow.push(part(G_SPH, 0xffffff, { x: 0.72, y: 1.26, sx: 0.07, sy: 0.14, sz: 0.14, anim: recoil }));
  },
  watchTower(accent, body, glow) {
    const muzzle = ENEMY_MUZZLES.watchTower;
    // A little walking watchtower: pale stone drum, plank gallery, snow-capped red roof, lit windows and twin cannons
    const STONE = 0xd4d8dc,
      ROOF = 0xc4503c;
    body.push(
      ...Array.from({ length: 4 }, (_, i) => {
        const a = (i * TAU) / 4 + Math.PI / 4;
        return part(G_BEV, 0x8a6a50, {
          x: Math.cos(a) * 0.42,
          y: 0.12,
          z: Math.sin(a) * 0.42,
          ry: -a,
          sx: 0.34,
          sy: 0.26,
          sz: 0.24,
          anim: [radialStrideMode(a), 0.3, 0.4, (i % 2) * Math.PI],
        });
      }),
      part(G_CYL8, STONE, { y: 0.66, sx: 0.96, sy: 0.92, sz: 0.96 }),
      part(G_CYL8, 0xa8b0ba, { y: 0.28, sx: 1.08, sy: 0.18, sz: 1.08 }),
      part(G_CYL8, 0x9a6a48, { y: 1.12, sx: 1.2, sy: 0.12, sz: 1.2 }),
      ...Array.from({ length: 6 }, (_, i) => {
        const a = (i * TAU) / 6 + Math.PI / 6;
        return part(G_BEV, 0x9a6a48, {
          x: Math.cos(a) * 0.52,
          y: 1.28,
          z: Math.sin(a) * 0.52,
          ry: -a,
          sx: 0.1,
          sy: 0.24,
          sz: 0.12,
        });
      }),
      part(G_CYL8, STONE, { y: 1.3, sx: 0.66, sy: 0.4, sz: 0.66 }),
      part(G_CONE6, ROOF, { y: 1.76, sx: 1.12, sy: 0.6, sz: 1.12 }),
      part(G_CONE6, 0xffffff, { y: 1.92, sx: 0.66, sy: 0.36, sz: 0.66 }),
      ...[-1, 1].flatMap((side) => [
        part(G_CYL6, IRON, {
          x: 0.64,
          y: muzzle.height,
          z: side * muzzle.side,
          rz: Math.PI / 2,
          sx: 0.18,
          sy: 0.72,
          sz: 0.18,
          anim: [4, 0.88, 0.4, 0.0],
        }),
        part(G_BELL, BRASS, {
          x: muzzle.forward - 0.24,
          y: muzzle.height,
          z: side * muzzle.side,
          rz: -Math.PI / 2,
          sx: 0.3,
          sy: 0.24,
          sz: 0.3,
          anim: [4, 0.88, 0.4, 0.0],
        }),
      ]),
    );
    eyePair(body, glow, { x: 0.32, y: 1.32, z: 0.13, s: 0.17 });
    glow.push(part(G_OCT, 0xffffff, { y: 2.2, sx: 0.18, sy: 0.28, sz: 0.18, anim: [3, 2.2, 0, -2.0] }));
  },
  crystalTower(accent, body, glow) {
    // Three floating glacier shards feed a raised ice prism.
    body.push(
      part(sculptedCrystal(0.64, 1.95, 0.64, 821), 0x466481, { y: 0.26 }),
      part(G_CONE6, BRASS, { y: 2.12, sx: 0.42, sy: 0.46, sz: 0.42 }),
      part(G_CONE6, BRASS, { y: 0.24, rx: Math.PI, sx: 0.36, sy: 0.38, sz: 0.36 }),
      // Three distinct floating vertical obelisk pillars arranged around the spire
      ...Array.from({ length: 3 }, (_, i) => {
        const a = (i * TAU) / 3 + Math.PI / 6;
        return part(G_OCT, 0x9ce3ec, {
          x: Math.cos(a) * 0.54,
          y: 1.14,
          z: Math.sin(a) * 0.54,
          ry: -a,
          rx: 0.24,
          sx: 0.34,
          sy: 1.48,
          sz: 0.31,
          anim: [3, 1.12, 0, 1.1],
        });
      }),
      ...Array.from({ length: 3 }, (_, i) => {
        const a = (i * TAU) / 3 + Math.PI / 6;
        return part(G_CONE6, BRASS, {
          x: Math.cos(a) * 0.54,
          y: 1.98,
          z: Math.sin(a) * 0.54,
          sx: 0.18,
          sy: 0.26,
          sz: 0.18,
          anim: [3, 1.98, 0, 1.1],
        });
      }),
      part(G_TOR_SM, BRASS, { y: 0.68, rx: Math.PI / 2, sx: 1.04, sy: 1.04, sz: 1.04, anim: [3, 0.68, 0, -1.8] }),
      part(G_BEV, 0x70547f, { x: 0.28, y: 1.26, rz: -0.22, sx: 0.19, sy: 0.82, sz: 0.57 }),
    );
    glow.push(
      part(G_OCT, 0xffffff, { x: 0.41, y: 1.15, rz: -0.22, sx: 0.21, sy: 0.36, sz: 0.28 }),
      part(G_OCT, 0xffffff, { x: 0.48, y: 1.48, rz: -0.22, sx: 0.22, sy: 0.42, sz: 0.28 }),
      part(G_OCT, 0xffffff, { y: 2.48, sx: 0.22, sy: 0.34, sz: 0.31, anim: [3, 2.48, 0, 2.4] }),
    );
  },
  frostSkater(accent, body, glow) {
    // Speed-skating penguin: navy back, white front, orange beak, streaming scarf and one steel blade per foot
    const COAT = 0x2c3f6e,
      SCARF = 0xf0604c;
    body.push(
      part(G_BUG, COAT, { x: -0.04, y: 0.22, rz: -0.14, sx: 0.78, sy: 0.86, sz: 0.8 }),
      part(G_SPH, 0xffffff, { x: 0.14, y: 0.6, rz: -0.14, sx: 0.62, sy: 0.74, sz: 0.62 }),
      part(G_SPH, COAT, { x: 0.12, y: 1.18, sx: 0.6, sy: 0.56, sz: 0.6 }),
      part(G_SPH, 0xffffff, { x: 0.25, y: 1.14, sx: 0.42, sy: 0.4, sz: 0.48 }),
      part(G_CONE6, 0xffa436, { x: 0.56, y: 1.1, rz: -Math.PI / 2 - 0.1, sx: 0.18, sy: 0.3, sz: 0.2 }),
      part(G_TOR_SM, SCARF, { x: 0.08, y: 0.92, rx: Math.PI / 2, sx: 0.62, sy: 0.62, sz: 1.0 }),
      part(G_OCT, SCARF, {
        x: -0.46,
        y: 0.92,
        z: 0.12,
        rz: 0.2,
        sx: 0.62,
        sy: 0.1,
        sz: 0.24,
        anim: [1, 0.92, 0.06, 0.6],
      }),
      part(G_OCT, SCARF, {
        x: -0.42,
        y: 0.84,
        z: -0.12,
        rz: 0.3,
        sx: 0.52,
        sy: 0.1,
        sz: 0.2,
        anim: [1, 0.84, -0.06, 1.2],
      }),
      ...[-1, 1].flatMap((side) => {
        const anim = [2, 0.44, 0.04, side > 0 ? Math.PI : 0];
        return [
          part(G_OCT, COAT, {
            x: -0.16,
            y: 0.66,
            z: side * 0.48,
            rx: side * -0.7,
            rz: 0.4,
            sx: 0.32,
            sy: 0.7,
            sz: 0.12,
            anim: [1, 0.86, side * 0.3, 0.3],
          }),
          part(G_SPH, 0xffa436, { x: 0.08, y: 0.22, z: side * 0.22, sx: 0.42, sy: 0.14, sz: 0.24, anim }),
          part(G_BOX, 0xe4f4ff, { x: 0.1, y: 0.09, z: side * 0.22, sx: 0.78, sy: 0.12, sz: 0.05, anim }),
          part(G_CONE6, 0xe4f4ff, { x: 0.5, y: 0.17, z: side * 0.22, rz: -0.5, sx: 0.09, sy: 0.24, sz: 0.05, anim }),
        ];
      }),
    );
    eyePair(body, glow, { x: 0.41, y: 1.23, z: 0.13, s: 0.13 });
  },
};
