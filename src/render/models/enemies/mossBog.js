// Moss Bog enemy models: each pushes its parts onto body (lit) and glow (emissive).
import {
  IVORY,
  CREAM,
  BRASS,
  COPPER,
  LEATHER,
  CHITIN_DARK,
  PARCHMENT,
  SOCKET,
  G_BOX,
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
import { TAU } from "../../../core/util.js";
import { sculptedCap } from "../../../engine/geometry.js";

export const MOSSBOG_ENEMIES = {
  smallBug(accent, body, glow) {
    // Red bog beetle: round spotted wing cases, dark head, buzzing pale wings and curled antennae
    body.push(
      part(G_SPH, 0xe8553c, { x: -0.16, y: 0.46, sx: 0.96, sy: 0.6, sz: 0.76 }),
      part(G_BOX, CHITIN_DARK, { x: -0.18, y: 0.6, sx: 0.8, sy: 0.32, sz: 0.04 }),
      ...[-1, 1].flatMap((side) => [
        part(G_SPH, CHITIN_DARK, { x: -0.02, y: 0.68, z: side * 0.17, sx: 0.2, sy: 0.1, sz: 0.16 }),
        part(G_SPH, CHITIN_DARK, { x: -0.38, y: 0.64, z: side * 0.19, sx: 0.18, sy: 0.1, sz: 0.15 }),
        part(G_OCT, PARCHMENT, {
          x: -0.16,
          y: 0.72,
          z: side * 0.52,
          ry: side * -0.5,
          rx: side * 0.16,
          sx: 0.44,
          sy: 0.05,
          sz: 0.62,
          anim: [1, 0.68, side * 0.2, 0.0],
        }),
        part(G_CYL6, BRASS, {
          x: 0.56,
          y: 0.7,
          z: side * 0.12,
          rx: side * 0.3,
          rz: -0.6,
          sx: 0.045,
          sy: 0.34,
          sz: 0.045,
        }),
        part(G_SPH, BRASS, { x: 0.66, y: 0.84, z: side * 0.18, sx: 0.1, sy: 0.1, sz: 0.1 }),
      ]),
      part(G_SPH, CHITIN_DARK, { x: 0.36, y: 0.46, sx: 0.46, sy: 0.44, sz: 0.52 }),
    );
    eyePair(body, glow, { x: 0.52, y: 0.52, z: 0.14, s: 0.17 });
  },
  littlePod(accent, body, glow) {
    // Plump spotted acorn-beetle with 6 GPU-skittering claws, mossy carapace cap & snapping mandibles
    body.push(
      part(G_DOME, accent, { y: 0.16, sx: 0.78, sy: 0.5, sz: 0.7 }),
      part(G_DOME, 0x9ac860, { x: -0.06, y: 0.42, sx: 0.56, sy: 0.26, sz: 0.52 }),
      part(G_TOR_SM, BRASS, { x: -0.06, y: 0.42, rx: Math.PI / 2, sx: 0.56, sy: 0.56, sz: 0.56 }),
      part(G_CONE6, PARCHMENT, {
        x: 0.4,
        y: 0.28,
        z: -0.16,
        rz: -1.18,
        sx: 0.12,
        sy: 0.3,
        sz: 0.12,
        anim: [2, 0.28, 0.32, 0.0],
      }),
      part(G_CONE6, PARCHMENT, {
        x: 0.4,
        y: 0.28,
        z: 0.16,
        rz: -1.18,
        sx: 0.12,
        sy: 0.3,
        sz: 0.12,
        anim: [2, 0.28, 0.32, Math.PI],
      }),
      ...[-1, 1].flatMap((s) =>
        [-0.22, 0.0, 0.22].map((lx, idx) =>
          part(G_CONE6, CHITIN_DARK, {
            x: lx,
            y: 0.12,
            z: s * 0.38,
            rx: s * 0.65,
            sx: 0.095,
            sy: 0.26,
            sz: 0.095,
            anim: [2, 0.22, lx, ((idx + (s > 0 ? 1 : 0)) % 2) * Math.PI],
          }),
        ),
      ),
    );
    eyePair(body, glow, { x: 0.36, y: 0.38, z: 0.14, s: 0.17 });
    glow.push(part(G_OCT, 0xffffff, { x: -0.08, y: 0.64, sx: 0.18, sy: 0.1, sz: 0.18 }));
  },
  sporePod(accent, body, glow) {
    // Organic twin-lobed mitosis toadstool-pod with GPU-throbbing brood sac, skittering rootlets & curled sprouts
    body.push(
      part(G_BUG, 0x86b85a, { y: 0.12, z: -0.32, sx: 0.68, sy: 0.84, sz: 0.58, anim: [4, 0.5, 0, -0.8] }),
      part(G_BUG, 0x86b85a, { y: 0.12, z: 0.32, sx: 0.68, sy: 0.84, sz: 0.58, anim: [4, 0.5, 0, -2.4] }),
      part(G_DOME, accent, { y: 0.72, sx: 0.64, sy: 0.38, sz: 0.96, anim: [4, 0.72, 0, -1.6] }),
      part(G_CONE6, PARCHMENT, {
        x: -0.08,
        y: 1.08,
        z: -0.26,
        rx: -0.24,
        sx: 0.14,
        sy: 0.34,
        sz: 0.14,
        anim: [1, 0.95, -0.22, 0.2],
      }),
      part(G_CONE6, PARCHMENT, {
        x: -0.08,
        y: 1.08,
        z: 0.26,
        rx: 0.24,
        sx: 0.14,
        sy: 0.34,
        sz: 0.14,
        anim: [1, 0.95, 0.22, 0.2],
      }),
      ...[-1, 1].map((s) =>
        part(G_DOME, CHITIN_DARK, {
          x: 0.06,
          y: 0.0,
          z: s * 0.34,
          sx: 0.28,
          sy: 0.18,
          sz: 0.24,
          anim: [2, 0.2, 0.06, s > 0 ? Math.PI : 0],
        }),
      ),
    );
    eyePair(body, glow, { x: 0.36, y: 0.62, z: 0.28, s: 0.23 });
    glow.push(part(G_SPH, 0xffffff, { y: 0.54, sx: 0.38, sy: 0.34, sz: 0.44, anim: [4, 0.54, 0, -1.6] }));
  },
  bogHopper(accent, body, glow) {
    // Big-eyed tree frog: lime back, cream throat, folded springing haunches and splayed toes
    const LIME = 0xb4dc4a,
      LIME_DARK = 0x6e9c36,
      BELLY = 0xf4eec4,
      TOE = 0xffa04a;
    body.push(
      part(G_SPH, LIME, { x: -0.14, y: 0.5, rz: 0.3, sx: 1.12, sy: 0.72, sz: 0.88 }),
      part(G_SPH, LIME, { x: 0.32, y: 0.66, sx: 0.74, sy: 0.54, sz: 0.86 }),
      part(G_SPH, BELLY, { x: 0.28, y: 0.44, sx: 0.72, sy: 0.5, sz: 0.74, anim: [4, 0.44, 0.28, -1.8] }),
      // Wide mouth line
      part(G_SPH, SOCKET, { x: 0.42, y: 0.58, sx: 0.58, sy: 0.05, sz: 0.76 }),
      part(G_SPH, LIME_DARK, { x: -0.3, y: 0.8, z: 0.14, sx: 0.24, sy: 0.1, sz: 0.2 }),
      part(G_SPH, LIME_DARK, { x: -0.1, y: 0.84, z: -0.18, sx: 0.2, sy: 0.1, sz: 0.18 }),
      ...[-1, 1].flatMap((side) => {
        const hind = [2, 0.42, -0.34, side > 0 ? 0 : Math.PI];
        const fore = [2, 0.44, 0.36, side > 0 ? Math.PI : 0];
        return [
          part(G_SPH, LIME, { x: 0.36, y: 0.94, z: side * 0.27, sx: 0.32, sy: 0.32, sz: 0.3 }),
          part(G_SPH, LIME, { x: -0.36, y: 0.38, z: side * 0.46, rz: 0.55, sx: 0.78, sy: 0.4, sz: 0.34, anim: hind }),
          part(G_SPH, LIME_DARK, { x: -0.36, y: 0.12, z: side * 0.54, sx: 0.66, sy: 0.16, sz: 0.22, anim: hind }),
          part(G_CYL6, LIME_DARK, {
            x: 0.4,
            y: 0.24,
            z: side * 0.42,
            rx: side * -0.25,
            sx: 0.16,
            sy: 0.44,
            sz: 0.16,
            anim: fore,
          }),
          ...[-1, 0, 1].map((k) =>
            part(G_OCT, TOE, { x: 0.52, y: 0.05, z: side * 0.48 + k * 0.11, sx: 0.26, sy: 0.1, sz: 0.13, anim: fore }),
          ),
          ...[-1, 1].map((k) =>
            part(G_OCT, TOE, { x: 0.0, y: 0.05, z: side * 0.56 + k * 0.09, sx: 0.22, sy: 0.08, sz: 0.11, anim: hind }),
          ),
        ];
      }),
    );
    eyePair(body, glow, { x: 0.46, y: 0.97, z: 0.29, s: 0.21, socket: 1.2 });
  },
  mushroomNest(accent, body, glow) {
    // Tiered mossy fairy-toadstool brood-nest with gnarled roots, throbbing spore-belly & orbiting spore-crown
    body.push(
      part(G_ROBE, CHITIN_DARK, { y: 0.0, sx: 1.24, sy: 0.66, sz: 1.24, anim: [4, 0.45, 0, -1.2] }),
      ...Array.from({ length: 4 }, (_, i) => {
        const a = (i * TAU) / 4 + 0.4;
        return part(G_CONE6, LEATHER, {
          x: Math.cos(a) * 0.64,
          y: 0.22,
          z: Math.sin(a) * 0.64,
          ry: -a,
          rz: -0.5,
          sx: 0.26,
          sy: 0.52,
          sz: 0.26,
        });
      }),
      part(sculptedCap(0.92, 0.72, 71), 0xc8604a, { y: 0.54, anim: [4, 0.68, 0, -1.2] }),
      part(sculptedCap(0.56, 0.48, 79), 0xe88a5c, { y: 1.12, anim: [4, 1.18, 0, -2.2] }),
    );
    // Cream toadstool spots, readable from above
    body.push(
      ...Array.from({ length: 7 }, (_, i) => {
        const a = (i * TAU) / 7;
        return part(G_SPH, CREAM, {
          x: Math.cos(a) * 0.62,
          y: 1.0,
          z: Math.sin(a) * 0.62,
          sx: 0.26,
          sy: 0.12,
          sz: 0.26,
          anim: [4, 0.68, 0, -1.2],
        });
      }),
    );
    glow.push(
      part(G_SPH, 0xffffff, { y: 0.88, sx: 0.54, sy: 0.36, sz: 0.54, anim: [4, 0.88, 0, -1.2] }),
      part(G_OCT, 0xffffff, { y: 1.64, sx: 0.32, sy: 0.42, sz: 0.32, anim: [3, 1.64, 0, 1.6] }),
      ...Array.from({ length: 4 }, (_, i) => {
        const a = (i * TAU) / 4;
        return part(G_OCT, 0xffffff, {
          x: Math.cos(a) * 0.62,
          y: 0.52,
          z: Math.sin(a) * 0.62,
          sx: 0.18,
          sy: 0.22,
          sz: 0.18,
          anim: [3, 0.52, 0, 0.9],
        });
      }),
    );
  },
  mossHealer(accent, body, glow) {
    // Wide botanical mushroom-parasol & herbal gourd apothecary spirit with spinning healing cross
    body.push(
      part(G_POT, PARCHMENT, { y: 0.34, sx: 0.72, sy: 0.72, sz: 0.72, anim: [4, 0.68, 0, -1.6] }),
      part(G_TOR_SM, LEATHER, { y: 0.68, rx: Math.PI / 2, sx: 0.74, sy: 0.74, sz: 0.74 }),
      part(G_CYL8, IVORY, { y: 1.04, sx: 0.28, sy: 0.44, sz: 0.28 }),
      part(sculptedCap(0.92, 0.44, 71), 0xf0a860, { y: 1.18 }),
      ...[-1, 1].map((side) =>
        part(G_OCT, 0x537a45, {
          x: -0.12,
          y: 0.86,
          z: side * 0.56,
          rx: side * 0.52,
          sx: 0.42,
          sy: 0.18,
          sz: 0.84,
          anim: [1, 0.86, side * 0.32, 1.3],
        }),
      ),
      part(G_POT, COPPER, { x: -0.34, y: 0.56, z: -0.34, sx: 0.28, sy: 0.36, sz: 0.28 }),
      part(G_POT, COPPER, { x: -0.34, y: 0.56, z: 0.34, sx: 0.28, sy: 0.36, sz: 0.28 }),
    );
    eyePair(body, glow, { x: 0.34, y: 0.82, z: 0.15, s: 0.17 });
    glow.push(
      part(G_BOX, 0xffffff, { y: 1.84, sx: 0.12, sy: 0.44, sz: 0.12, anim: [3, 1.84, 0, -1.9] }),
      part(G_BOX, 0xffffff, { y: 1.84, sx: 0.12, sy: 0.12, sz: 0.44, anim: [3, 1.84, 0, -1.9] }),
      part(G_OCT, 0xffffff, { y: 1.14, z: -0.68, sx: 0.14, sy: 0.24, sz: 0.14, anim: [3, 1.14, 0, 1.4] }),
      part(G_OCT, 0xffffff, { y: 1.14, z: 0.68, sx: 0.14, sy: 0.24, sz: 0.14, anim: [3, 1.14, 0, 1.4] }),
    );
  },
};
