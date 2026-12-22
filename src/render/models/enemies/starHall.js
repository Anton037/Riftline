// Star Hall enemy models, in rose, silver, sky and apricot because the floor is violet: each pushes its parts onto body (lit) and glow (emissive).
import {
  IVORY,
  CREAM,
  BRASS,
  SOCKET,
  G_OCT,
  G_CYL8,
  G_CYL6,
  G_CONE6,
  G_SPH,
  G_TOR,
  G_TOR_SM,
  G_ROBE,
  part,
  eyePair,
} from "../kit.js";
import { TAU } from "../../../core/util.js";

export const STARHALL_ENEMIES = {
  blinkBlade(accent, body, glow) {
    // Hooded moon duelist: pale mask in a rose cowl, split cape and two crescent blades held wide
    const COWL = 0xe8607e,
      LINING = 0xffd6a0;
    const blade = (side) =>
      [-1, 0, 1].map((k) =>
        part(G_OCT, IVORY, {
          x: 0.42 + (1 - Math.abs(k)) * 0.16,
          y: 0.76,
          z: side * 0.62 + k * 0.32,
          ry: k * -0.75,
          sx: 0.16,
          sy: 0.09,
          sz: 0.52,
          anim: [4, 0.76, 0.3, 0.0],
        }),
      );
    body.push(
      part(G_ROBE, COWL, { x: -0.06, y: 0.14, sx: 0.74, sy: 0.8, sz: 0.7 }),
      part(G_TOR_SM, LINING, { x: -0.06, y: 0.2, rx: Math.PI / 2, sx: 0.72, sy: 0.72, sz: 0.5 }),
      part(G_SPH, COWL, { x: -0.02, y: 0.88, sx: 0.5, sy: 0.4, sz: 0.62 }),
      part(G_SPH, COWL, { x: 0.02, y: 1.18, sx: 0.58, sy: 0.6, sz: 0.58 }),
      part(G_CONE6, COWL, { x: -0.26, y: 1.38, rz: 1.0, sx: 0.36, sy: 0.6, sz: 0.36 }),
      part(G_SPH, CREAM, { x: 0.16, y: 1.16, sx: 0.4, sy: 0.44, sz: 0.42 }),
      ...[-1, 1].flatMap((side) => [
        part(G_CONE6, LINING, {
          x: -0.4,
          y: 0.5,
          z: side * 0.24,
          rx: Math.PI,
          rz: -0.5,
          sx: 0.2,
          sy: 0.72,
          sz: 0.34,
          anim: [1, 0.85, side * 0.18, 0.4],
        }),
        part(G_CYL6, COWL, { x: 0.18, y: 0.8, z: side * 0.44, rx: side * 0.9, rz: -0.5, sx: 0.15, sy: 0.42, sz: 0.15 }),
        ...blade(side),
        part(G_SPH, BRASS, {
          x: 0.42,
          y: 0.76,
          z: side * 0.62,
          sx: 0.16,
          sy: 0.16,
          sz: 0.16,
          anim: [4, 0.76, 0.3, 0.0],
        }),
      ]),
    );
    eyePair(body, glow, { x: 0.35, y: 1.18, z: 0.11, s: 0.13 });
    glow.push(
      ...[-1, 1].map((side) =>
        part(G_OCT, 0xffffff, {
          x: 0.68,
          y: 0.76,
          z: side * 0.62,
          sx: 0.08,
          sy: 0.06,
          sz: 0.5,
          anim: [4, 0.76, 0.3, 0.0],
        }),
      ),
    );
  },
  starGhost(accent, body, glow) {
    // Bedsheet ghost of the observatory: round pale head, reaching stub arms, wavy hem and a floating star crown
    const SHEET = 0xe4d8ff,
      HEM = 0xa88cf0;
    body.push(
      part(G_SPH, SHEET, { y: 1.02, sx: 0.92, sy: 0.96, sz: 0.92 }),
      part(G_CYL8, SHEET, { y: 0.72, sx: 0.9, sy: 0.6, sz: 0.9 }),
      ...Array.from({ length: 7 }, (_, i) => {
        const a = (i * TAU) / 7;
        return part(G_CONE6, i % 2 ? HEM : SHEET, {
          x: Math.cos(a) * 0.3,
          y: 0.3,
          z: Math.sin(a) * 0.3,
          rx: Math.PI,
          sx: 0.34,
          sy: 0.42,
          sz: 0.34,
          anim: [1, 0.5, Math.sin(a) < 0 ? -0.1 : 0.1, i * 0.9],
        });
      }),
      ...[-1, 1].map((side) =>
        part(G_SPH, SHEET, {
          x: 0.34,
          y: 0.84,
          z: side * 0.46,
          ry: side * 0.5,
          sx: 0.5,
          sy: 0.24,
          sz: 0.24,
          anim: [1, 0.84, side * 0.34, 0.2],
        }),
      ),
      part(G_SPH, SOCKET, { x: 0.42, y: 0.86, sx: 0.12, sy: 0.22, sz: 0.16 }),
      part(G_TOR_SM, BRASS, { y: 1.62, rx: Math.PI / 2, sx: 0.5, sy: 0.5, sz: 0.5, anim: [3, 1.62, 0, 1.6] }),
    );
    eyePair(body, glow, { x: 0.39, y: 1.12, z: 0.17, s: 0.17 });
    glow.push(
      ...Array.from({ length: 5 }, (_, i) => {
        const a = (i * TAU) / 5;
        return part(G_OCT, 0xffffff, {
          x: Math.cos(a) * 0.26,
          y: 1.7,
          z: Math.sin(a) * 0.26,
          sx: 0.1,
          sy: 0.24,
          sz: 0.1,
          anim: [3, 1.62, 0, 1.6],
        });
      }),
    );
  },
  dartSprite(accent, body, glow) {
    // Tiny star fairy riding its own arrow: round head, four gossamer wings and a feathered comet tail
    const SKIN = 0xf4e4ff,
      LEOTARD = 0x4fb8e8;
    body.push(
      part(G_SPH, SKIN, { x: 0.26, y: 1.02, sx: 0.5, sy: 0.48, sz: 0.5 }),
      part(G_CONE6, LEOTARD, { x: 0.14, y: 1.32, rz: 0.55, sx: 0.44, sy: 0.46, sz: 0.44 }),
      part(G_SPH, LEOTARD, { x: -0.04, y: 0.78, rz: 0.4, sx: 0.52, sy: 0.34, sz: 0.34 }),
      part(G_CONE6, LEOTARD, { x: -0.44, y: 0.64, rz: Math.PI / 2 + 0.35, sx: 0.26, sy: 0.62, sz: 0.26 }),
      ...[-1, 1].flatMap((side) => [
        part(G_OCT, 0xd8f4ff, {
          x: -0.08,
          y: 1.0,
          z: side * 0.46,
          ry: side * 0.5,
          sx: 0.42,
          sy: 0.05,
          sz: 0.82,
          anim: [1, 0.92, side * 0.1, 0.0],
        }),
        part(G_OCT, 0xc0a0f8, {
          x: -0.28,
          y: 0.84,
          z: side * 0.34,
          ry: side * 0.95,
          sx: 0.32,
          sy: 0.05,
          sz: 0.62,
          anim: [1, 0.84, side * 0.1, 0.7],
        }),
        // needle held ready under each arm
        part(G_CONE6, IVORY, {
          x: 0.5,
          y: 0.74,
          z: side * 0.24,
          rz: -Math.PI / 2,
          sx: 0.09,
          sy: 0.6,
          sz: 0.09,
          anim: [4, 0.74, 0.4, 0.0],
        }),
      ]),
    );
    eyePair(body, glow, { x: 0.45, y: 1.02, z: 0.12, s: 0.14 });
    glow.push(
      part(G_OCT, 0xffffff, { x: -0.02, y: 1.58, sx: 0.18, sy: 0.18, sz: 0.18 }),
      part(G_OCT, 0xffffff, { x: -0.84, y: 0.52, rz: 0.35, sx: 0.4, sy: 0.12, sz: 0.2, anim: [4, 0.6, -0.6, -0.9] }),
    );
  },
  starSpider(accent, body, glow) {
    // Star spider: a big sky-blue abdomen with a constellation, small head and eight arched legs tipped in gold
    const SILK = 0xdce4ff,
      NIGHT = 0x3f94d4;
    body.push(
      part(G_SPH, NIGHT, { x: -0.42, y: 0.86, sx: 1.06, sy: 0.96, sz: 0.98, anim: [4, 0.86, -0.42, -0.9] }),
      part(G_SPH, SILK, { x: 0.18, y: 0.7, sx: 0.56, sy: 0.46, sz: 0.54 }),
      part(G_SPH, SILK, { x: 0.46, y: 0.76, sx: 0.46, sy: 0.44, sz: 0.5 }),
      ...[-1, 1].map((side) =>
        part(G_CONE6, IVORY, { x: 0.64, y: 0.54, z: side * 0.12, rx: Math.PI, rz: 0.2, sx: 0.1, sy: 0.24, sz: 0.1 }),
      ),
      ...[-1, 1].flatMap((side) =>
        [0.38, 0.18, -0.04, -0.24].flatMap((lx, i) => {
          const spread = (1.5 - i) * 0.24;
          const anim = [2, 0.72, lx, ((i + (side > 0 ? 1 : 0)) % 2) * Math.PI];
          return [
            part(G_CYL6, SILK, {
              x: lx + spread * 0.5,
              y: 0.94,
              z: side * 0.46,
              rx: side * 0.9,
              sx: 0.1,
              sy: 0.64,
              sz: 0.1,
              anim,
            }),
            part(G_OCT, BRASS, { x: lx + spread * 0.8, y: 1.14, z: side * 0.7, sx: 0.15, sy: 0.15, sz: 0.15, anim }),
            part(G_CONE6, NIGHT, {
              x: lx + spread * 1.1,
              y: 0.56,
              z: side * 0.86,
              rx: Math.PI - side * 0.26,
              sx: 0.12,
              sy: 1.14,
              sz: 0.12,
              anim,
            }),
          ];
        }),
      ),
    );
    eyePair(body, glow, { x: 0.65, y: 0.82, z: 0.12, s: 0.15 });
    glow.push(
      ...[-1, 1].map((side) =>
        part(G_SPH, 0xffffff, { x: 0.6, y: 0.96, z: side * 0.19, sx: 0.08, sy: 0.08, sz: 0.08 }),
      ),
      // Constellation on the back
      part(G_OCT, 0xffffff, { x: -0.44, y: 1.36, sx: 0.34, sy: 0.1, sz: 0.34, anim: [4, 0.86, -0.42, -0.9] }),
      part(G_OCT, 0xffffff, {
        x: -0.74,
        y: 1.16,
        z: -0.26,
        sx: 0.15,
        sy: 0.12,
        sz: 0.15,
        anim: [4, 0.86, -0.42, -0.9],
      }),
      part(G_OCT, 0xffffff, { x: -0.78, y: 1.12, z: 0.26, sx: 0.15, sy: 0.12, sz: 0.15, anim: [4, 0.86, -0.42, -0.9] }),
    );
  },
  astralOrb(accent, body, glow) {
    // Living planet: a banded apricot globe with a sleepy face, one tilted ring and two little moons in orbit
    const GLOBE = 0xf6a878,
      BAND = 0xd06a50;
    body.push(
      part(G_SPH, GLOBE, { y: 1.08, sx: 0.98, sy: 0.98, sz: 0.98 }),
      part(G_TOR_SM, BAND, { y: 1.42, rx: Math.PI / 2, sx: 0.58, sy: 0.58, sz: 0.5 }),
      part(G_TOR_SM, BAND, { y: 0.82, rx: Math.PI / 2, sx: 0.78, sy: 0.78, sz: 0.5 }),
      // Saturn ring, tilted so it reads from the gameplay camera
      part(G_TOR, BRASS, { y: 0.98, rx: Math.PI / 2, ry: 0.22, sx: 1.72, sy: 1.72, sz: 0.5 }),
      part(G_SPH, CREAM, { x: 1.02, y: 1.08, sx: 0.22, sy: 0.22, sz: 0.22, anim: [3, 1.08, 0, 1.5] }),
      part(G_SPH, 0x74d8e8, { x: -1.02, y: 1.08, sx: 0.17, sy: 0.17, sz: 0.17, anim: [3, 1.08, 0, 1.5] }),
    );
    eyePair(body, glow, { x: 0.41, y: 1.24, z: 0.17, s: 0.17 });
    glow.push(part(G_OCT, 0xffffff, { y: 1.78, sx: 0.2, sy: 0.32, sz: 0.2, anim: [3, 1.78, 0, 2.4] }));
  },
};
