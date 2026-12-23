// Sun Dunes enemy models: each pushes its parts onto body (lit) and glow (emissive).
import {
  IVORY,
  CREAM,
  BRASS,
  COPPER,
  IRON,
  NAVY_ROBE,
  CHITIN_DARK,
  SOCKET,
  G_BEV,
  G_OCT,
  G_CYL8,
  G_CYL6,
  G_CONE6,
  G_SPH,
  G_TOR_SM,
  G_POT,
  G_ROBE,
  G_LANTERN,
  G_DOME,
  part,
  eyePair,
} from "../kit.js";
import { TAU } from "../../../core/util.js";

export const SUNDUNES_ENEMIES = {
  wildBoar(accent, body, glow) {
    // Barrel-chested bristleback boar: low head, upswept tusks, bristle mane and four trotting legs
    const HIDE = 0x6e5660,
      HIDE_DARK = 0x362a32,
      SNOUT = 0xe2a08c;
    body.push(
      part(G_SPH, HIDE, { x: -0.2, y: 0.62, sx: 1.24, sy: 0.86, sz: 0.86 }),
      part(G_SPH, HIDE, { x: 0.2, y: 0.68, sx: 0.84, sy: 0.88, sz: 0.88 }),
      part(G_SPH, HIDE, { x: 0.62, y: 0.58, sx: 0.66, sy: 0.6, sz: 0.6 }),
      part(G_CYL8, SNOUT, { x: 0.94, y: 0.5, rz: -Math.PI / 2, sx: 0.34, sy: 0.24, sz: 0.36 }),
      part(G_SPH, HIDE_DARK, { x: 1.06, y: 0.52, z: -0.08, sx: 0.05, sy: 0.1, sz: 0.07 }),
      part(G_SPH, HIDE_DARK, { x: 1.06, y: 0.52, z: 0.08, sx: 0.05, sy: 0.1, sz: 0.07 }),
      ...Array.from({ length: 6 }, (_, i) =>
        part(G_CONE6, i % 2 ? HIDE_DARK : 0x54424c, {
          x: 0.48 - i * 0.22,
          y: 1.12 - Math.abs(i - 1.5) * 0.05,
          rz: 0.5,
          sx: 0.24,
          sy: 0.42,
          sz: 0.14,
        }),
      ),
      ...[-1, 1].flatMap((side) => [
        // Two-piece tusk: out from the jaw, then hooked up
        part(G_CONE6, CREAM, {
          x: 0.86,
          y: 0.42,
          z: side * 0.27,
          rx: side * 0.5,
          rz: -0.9,
          sx: 0.16,
          sy: 0.34,
          sz: 0.16,
        }),
        part(G_CONE6, CREAM, { x: 0.98, y: 0.58, z: side * 0.32, rz: -0.1, sx: 0.13, sy: 0.4, sz: 0.13 }),
        part(G_CONE6, HIDE_DARK, {
          x: 0.44,
          y: 0.96,
          z: side * 0.28,
          rx: side * 0.5,
          rz: 0.3,
          sx: 0.22,
          sy: 0.3,
          sz: 0.12,
        }),
        ...[0.32, -0.52].flatMap((lx, i) => {
          const anim = [2, 0.44, lx, (i ? 0 : Math.PI) + (side > 0 ? Math.PI : 0)];
          return [
            part(G_CYL6, HIDE, { x: lx, y: 0.28, z: side * 0.27, sx: 0.24, sy: 0.4, sz: 0.24, anim }),
            part(G_CYL6, HIDE_DARK, { x: lx + 0.02, y: 0.06, z: side * 0.27, sx: 0.24, sy: 0.12, sz: 0.24, anim }),
          ];
        }),
      ]),
      part(G_CONE6, HIDE_DARK, {
        x: -0.86,
        y: 0.78,
        rz: 0.9,
        sx: 0.09,
        sy: 0.34,
        sz: 0.09,
        anim: [7, 0.74, -0.76, 5.0],
      }),
    );
    eyePair(body, glow, { x: 0.82, y: 0.74, z: 0.19, s: 0.15 });
  },
  burrowMole(accent, body, glow) {
    // Velvet star-nosed mole in a miner's helmet, with huge pink digging claws held out front
    const VELVET = 0x6a4a68,
      VELVET_LIGHT = 0x9a7490,
      PINK = 0xf2928e;
    body.push(
      part(G_SPH, VELVET, { x: -0.18, y: 0.6, sx: 1.2, sy: 1.06, sz: 1.08 }),
      part(G_SPH, VELVET_LIGHT, { x: 0.06, y: 0.48, sx: 0.92, sy: 0.76, sz: 0.8 }),
      part(G_SPH, VELVET, { x: 0.36, y: 0.76, sx: 0.66, sy: 0.6, sz: 0.66 }),
      part(G_CONE6, VELVET_LIGHT, { x: 0.76, y: 0.7, rz: -Math.PI / 2, sx: 0.34, sy: 0.4, sz: 0.36 }),
      // The star nose
      ...Array.from({ length: 6 }, (_, i) => {
        const a = (i * TAU) / 6;
        return part(G_CONE6, PINK, {
          x: 0.96,
          y: 0.7 + Math.cos(a) * 0.12,
          z: Math.sin(a) * 0.12,
          rx: a,
          sx: 0.1,
          sy: 0.24,
          sz: 0.1,
        });
      }),
      part(G_SPH, PINK, { x: 1.0, y: 0.7, sx: 0.16, sy: 0.16, sz: 0.16 }),
      // Miner's helmet with a brim
      part(G_DOME, BRASS, { x: 0.24, y: 0.96, rz: -0.12, sx: 0.66, sy: 0.38, sz: 0.68 }),
      part(G_CYL8, BRASS, { x: 0.28, y: 0.98, rz: -0.12, sx: 0.82, sy: 0.06, sz: 0.8 }),
      part(G_CYL8, IRON, { x: 0.55, y: 1.14, rz: -Math.PI / 2, sx: 0.2, sy: 0.12, sz: 0.2 }),
      ...[-1, 1].flatMap((side) => {
        const anim = [2, 0.62, 0.3, side > 0 ? Math.PI : 0];
        return [
          part(G_SPH, VELVET, { x: 0.4, y: 0.44, z: side * 0.52, sx: 0.42, sy: 0.34, sz: 0.32, anim }),
          part(G_SPH, PINK, { x: 0.62, y: 0.34, z: side * 0.56, sx: 0.36, sy: 0.18, sz: 0.38, anim }),
          ...[-1, 0, 1].map((k) =>
            part(G_CONE6, CREAM, {
              x: 0.86,
              y: 0.32,
              z: side * 0.56 + k * 0.12,
              rz: -Math.PI / 2 - 0.18,
              sx: 0.1,
              sy: 0.32,
              sz: 0.1,
              anim,
            }),
          ),
          part(G_SPH, PINK, {
            x: -0.34,
            y: 0.08,
            z: side * 0.34,
            sx: 0.42,
            sy: 0.16,
            sz: 0.24,
            anim: [2, 0.4, -0.34, side > 0 ? 0 : Math.PI],
          }),
        ];
      }),
      part(G_CONE6, PINK, { x: -0.84, y: 0.36, rz: 1.35, sx: 0.12, sy: 0.4, sz: 0.12, anim: [7, 0.36, -0.7, 4.0] }),
    );
    eyePair(body, glow, { x: 0.64, y: 0.86, z: 0.2, s: 0.13 });
    glow.push(part(G_SPH, 0xffffff, { x: 0.62, y: 1.14, sx: 0.12, sy: 0.17, sz: 0.17 }));
  },
  healingStone(accent, body, glow) {
    // Stacked stone dolmen arch (twin standing rune-monoliths + wide stone lintel) with swinging hanging censer
    body.push(
      part(G_BEV, NAVY_ROBE, { y: 0.16, sx: 0.72, sy: 0.26, sz: 1.48 }),
      part(G_BEV, IVORY, { y: 0.84, z: -0.56, sx: 0.34, sy: 1.14, sz: 0.32 }),
      part(G_BEV, IVORY, { y: 0.84, z: 0.56, sx: 0.34, sy: 1.14, sz: 0.32 }),
      part(G_BEV, BRASS, { y: 0.84, z: -0.56, sx: 0.38, sy: 0.12, sz: 0.36 }),
      part(G_BEV, BRASS, { y: 0.84, z: 0.56, sx: 0.38, sy: 0.12, sz: 0.36 }),
      // Wide carved dolmen lintel slab spanning the arch
      part(G_BEV, NAVY_ROBE, { y: 1.5, sx: 0.56, sy: 0.3, sz: 1.68 }),
      part(G_BEV, BRASS, { y: 1.66, sx: 0.42, sy: 0.1, sz: 1.4 }),
      // Swinging hanging brass censer suspended beneath the center of the stone arch (Mode 7 pendulum)
      part(G_CYL6, BRASS, { y: 1.18, sx: 0.06, sy: 0.42, sz: 0.06, anim: [7, 1.38, 0, 2.8] }),
      part(G_POT, COPPER, { y: 0.68, sx: 0.36, sy: 0.34, sz: 0.36, anim: [7, 1.38, 0, 2.8] }),
    );
    glow.push(
      part(G_LANTERN, 0xffffff, { y: 0.78, sx: 0.32, sy: 0.4, sz: 0.32, anim: [7, 1.38, 0, 2.8] }),
      part(G_OCT, 0xffffff, { y: 1.96, sx: 0.32, sy: 0.44, sz: 0.32, anim: [3, 1.96, 0, -2.1] }),
    );
  },
  sandScarab(accent, body, glow) {
    // Lapis scarab with a gold head (blue stands out from the sand): split wing cases, horned head and six jointed legs that reach the sand
    const SHELL = 0x2f62b8,
      GOLD = 0xf0b23c;
    body.push(
      part(G_SPH, CHITIN_DARK, { x: -0.08, y: 0.36, sx: 0.94, sy: 0.36, sz: 0.78 }),
      ...[-1, 1].map((side) =>
        part(G_SPH, SHELL, { x: -0.14, y: 0.48, z: side * 0.17, rx: side * 0.12, sx: 0.92, sy: 0.58, sz: 0.46 }),
      ),
      part(G_SPH, GOLD, { x: 0.3, y: 0.48, sx: 0.42, sy: 0.42, sz: 0.66 }),
      part(G_SPH, CHITIN_DARK, { x: 0.56, y: 0.4, sx: 0.4, sy: 0.34, sz: 0.44 }),
      part(G_CONE6, GOLD, { x: 0.78, y: 0.64, rz: -0.5, sx: 0.15, sy: 0.52, sz: 0.15 }),
      ...[-1, 1].flatMap((side) =>
        [0.3, 0, -0.32].flatMap((lx, i) => {
          const anim = [2, 0.36, lx, ((i + (side > 0 ? 1 : 0)) % 2) * Math.PI];
          return [
            part(G_CYL6, CHITIN_DARK, {
              x: lx,
              y: 0.36,
              z: side * 0.46,
              rx: side * (Math.PI / 2 - 0.35),
              sx: 0.1,
              sy: 0.36,
              sz: 0.1,
              anim,
            }),
            part(G_CONE6, CHITIN_DARK, {
              x: lx,
              y: 0.18,
              z: side * 0.66,
              rx: Math.PI - side * 0.3,
              sx: 0.1,
              sy: 0.42,
              sz: 0.1,
              anim,
            }),
          ];
        }),
      ),
    );
    eyePair(body, glow, { x: 0.7, y: 0.46, z: 0.16, s: 0.13 });
    glow.push(part(G_OCT, 0xffffff, { x: -0.2, y: 0.78, sx: 0.3, sy: 0.08, sz: 0.16 }));
  },
  sunLancer(accent, body, glow) {
    // Hovering sun knight: white tabard, teal mail and helm crest, a small sun disc behind and twin levelled lances
    const TABARD = 0xf8f2e4,
      TEAL = 0x1f7f8c;
    body.push(
      part(G_ROBE, TABARD, { y: 0.3, sx: 0.72, sy: 0.82, sz: 0.72, anim: [4, 0.62, 0, -0.7] }),
      part(G_TOR_SM, TEAL, { y: 0.38, rx: Math.PI / 2, sx: 0.7, sy: 0.7, sz: 0.7 }),
      part(G_SPH, TEAL, { y: 1.0, sx: 0.58, sy: 0.46, sz: 0.64 }),
      part(G_SPH, BRASS, { y: 1.12, z: -0.36, sx: 0.36, sy: 0.32, sz: 0.34 }),
      part(G_SPH, BRASS, { y: 1.12, z: 0.36, sx: 0.36, sy: 0.32, sz: 0.34 }),
      part(G_SPH, TEAL, { x: 0.06, y: 1.42, sx: 0.5, sy: 0.54, sz: 0.5 }),
      part(G_SPH, SOCKET, { x: 0.17, y: 1.41, sx: 0.36, sy: 0.24, sz: 0.4 }),
      part(G_BEV, 0xf4f0e4, { x: -0.04, y: 1.72, rz: 0.12, sx: 0.5, sy: 0.24, sz: 0.09 }),
      // Sun disc and rays
      part(G_TOR_SM, BRASS, { x: -0.3, y: 1.3, ry: Math.PI / 2, sx: 0.72, sy: 0.72, sz: 0.72 }),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i * TAU) / 8;
        return part(G_CONE6, 0xffc24a, {
          x: -0.3,
          y: 1.3 + Math.cos(a) * 0.48,
          z: Math.sin(a) * 0.48,
          rx: a,
          sx: 0.11,
          sy: 0.2,
          sz: 0.11,
        });
      }),
      ...[-1, 1].flatMap((side) => [
        part(G_CYL6, TEAL, {
          x: 0.36,
          y: 0.96,
          z: side * 0.44,
          rz: -Math.PI / 2,
          sx: 0.09,
          sy: 1.1,
          sz: 0.09,
          anim: [4, 0.96, 0, 0.0],
        }),
        part(G_CONE6, BRASS, {
          x: 0.34,
          y: 0.96,
          z: side * 0.44,
          rz: -Math.PI / 2,
          sx: 0.28,
          sy: 0.24,
          sz: 0.28,
          anim: [4, 0.96, 0, 0.0],
        }),
      ]),
    );
    eyePair(body, glow, { x: 0.3, y: 1.42, z: 0.1, s: 0.12 });
    glow.push(
      ...[-1, 1].map((side) =>
        part(G_CONE6, 0xffffff, {
          x: 1.02,
          y: 0.96,
          z: side * 0.44,
          rz: -Math.PI / 2,
          sx: 0.17,
          sy: 0.36,
          sz: 0.17,
          anim: [4, 0.96, 0, 0.0],
        }),
      ),
    );
  },
};
