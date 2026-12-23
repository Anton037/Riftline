import {
  part,
  G_TOR_SM,
  BRASS,
  G_DOME,
  G_OCT,
  PARCHMENT,
  G_CONE6,
  G_CYL6,
  IVORY,
  G_BEV,
  G_BOX,
  G_POT,
  G_BELL,
  COPPER,
  VERMILION,
  G_SPH,
} from "./kit.js";
import { TAU } from "../../core/util.js";
import { sculptedCap, mergeGeometries } from "../../engine/geometry.js";
import { enemyDefs } from "../../data/enemies.js";
import { MOSSBOG_ENEMIES } from "./enemies/mossBog.js";
import { MEADOW_ENEMIES } from "./enemies/blossomMeadow.js";
import { EMBERHILL_ENEMIES } from "./enemies/emberHill.js";
import { SNOWRIDGE_ENEMIES } from "./enemies/snowRidge.js";
import { SUNDUNES_ENEMIES } from "./enemies/sunDunes.js";
import { STARHALL_ENEMIES } from "./enemies/starHall.js";

export const RL_MESH_TYPES = [
  "bumbleBee",
  "smallBug",
  "hedgehog",
  "snapdragon",
  "firePot",
  "sporePod",
  "littlePod",
  "ironGolem",
  "longshot",
  "mushroomNest",
  "shieldGuard",
  "blinkBlade",
  "acornLobber",
  "mossHealer",
  "bogHopper",
  "watchTower",
  "wildBoar",
  "mineCart",
  "bombMaker",
  "starGhost",
  "crystalTower",
  "hiveBalloon",
  "dartSprite",
  "burrowMole",
  "healingStone",
  "starSpider",
  "frostSkater",
  "cinderSlinger",
  "sandScarab",
  "sunLancer",
  "astralOrb",
];

const enemyGeoCache = new Map(),
  ENEMY_BUILDERS = {
    ...MOSSBOG_ENEMIES,
    ...MEADOW_ENEMIES,
    ...EMBERHILL_ENEMIES,
    ...SNOWRIDGE_ENEMIES,
    ...SUNDUNES_ENEMIES,
    ...STARHALL_ENEMIES,
  };

function buildEnemyParts(type, accent) {
  const body = [];
  const glow = [];

  const build = ENEMY_BUILDERS[type];
  if (build) build(accent, body, glow);
  else {
    body.push(part(G_DOME, IVORY, { y: 0.1, sx: 0.8, sy: 0.8, sz: 0.8, anim: [4, 0.4, 0, -1.0] }));
    glow.push(part(G_OCT, 0xffffff, { x: 0.42, y: 0.6, sx: 0.22, sy: 0.22, sz: 0.22 }));
  }
  return { body: mergeGeometries(body), glow: mergeGeometries(glow) };
}

export function enemyGeometry(type) {
  let cached = enemyGeoCache.get(type);
  if (cached) return cached;
  const def = enemyDefs[type] || { r: 0.6, color: 0xffffff };
  const built = buildEnemyParts(type, def.color);
  // Scale geometry proportionally to enemy's authored base radius so silhouette matches collision feel
  const s = Math.max(0.55, def.r * 1.18);
  built.body.scale(s, s, s);
  built.glow.scale(s, s, s);
  built.gearY = built.body.computeBounds().max.y;
  enemyGeoCache.set(type, built);
  return built;
}

// ============================================================================
// VISIBLE 3D BIOME-VARIANT & ELITE AFFIX ATTACHMENT KITS
// ============================================================================

export function variantAttachmentGeometry(id) {
  const body = [];
  const glow = [];
  if (id === "pollen") {
    // Meadow Pollen-dusted: a sunflower crown of golden petals around a glowing, spinning pollen heart
    body.push(
      part(G_CYL6, 0x4f8a3a, { x: -0.14, y: 1.16, sx: 0.08, sy: 0.24, sz: 0.08 }),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return part(G_OCT, i % 2 ? 0xffc83a : 0xffe07a, {
          x: -0.14 + Math.cos(a) * 0.22,
          y: 1.36,
          z: Math.sin(a) * 0.22,
          ry: -a,
          rz: 0.25,
          sx: 0.24,
          sy: 0.05,
          sz: 0.12,
          anim: [3, 1.36, -0.14, 1.4],
        });
      }),
      part(G_SPH, 0x7a4a22, { x: -0.14, y: 1.34, sx: 0.22, sy: 0.1, sz: 0.22 }),
    );
    glow.push(part(G_OCT, 0xffe27a, { x: -0.14, y: 1.42, sx: 0.18, sy: 0.16, sz: 0.18, anim: [3, 1.42, -0.14, 3.2] }));
  } else if (id === "frost") {
    // Shelf Frost: crystalline sapphire ice-horn crown & rime shoulder shards
    body.push(
      part(G_CONE6, 0x5cc4f2, { x: 0.04, y: 1.32, z: -0.28, rx: -0.35, sx: 0.2, sy: 0.52, sz: 0.2 }),
      part(G_CONE6, 0x5cc4f2, { x: 0.04, y: 1.32, z: 0.28, rx: 0.35, sx: 0.2, sy: 0.52, sz: 0.2 }),
    );
    glow.push(part(G_OCT, 0xd8f8ff, { x: 0.06, y: 1.48, sx: 0.2, sy: 0.38, sz: 0.2 }));
  } else if (id === "phase") {
    // Ghost Step: two violet star-glyphs circling the head
    body.push(part(G_OCT, 0x7a4ab8, { y: 1.3, sx: 0.12, sy: 0.12, sz: 0.12 }));
    glow.push(
      part(G_OCT, 0xdc9cff, { y: 1.3, z: -0.42, sx: 0.18, sy: 0.3, sz: 0.18, anim: [3, 1.3, 0, 2.8] }),
      part(G_OCT, 0xdc9cff, { y: 1.3, z: 0.42, sx: 0.18, sy: 0.3, sz: 0.18, anim: [3, 1.3, 0, 2.8] }),
    );
  } else if (id === "bloomed") {
    // Marsh Bloomed: miniature glowing marsh toadstools sprouting on shoulders/back!
    body.push(
      part(G_CYL6, PARCHMENT, { x: -0.12, y: 1.08, z: -0.26, rx: -0.22, sx: 0.09, sy: 0.28, sz: 0.09 }),
      part(sculptedCap(0.22, 0.16, 43), 0x2ea472, { x: -0.12, y: 1.2, z: -0.3 }),
      part(G_CYL6, PARCHMENT, { x: -0.16, y: 1.04, z: 0.24, rx: 0.2, sx: 0.08, sy: 0.24, sz: 0.08 }),
      part(sculptedCap(0.18, 0.13, 51), 0xd4964a, { x: -0.16, y: 1.14, z: 0.27 }),
    );
    glow.push(
      part(G_OCT, 0x98ffd0, { x: -0.12, y: 1.34, z: -0.3, sx: 0.14, sy: 0.08, sz: 0.14 }),
      part(G_OCT, 0xffe494, { x: -0.16, y: 1.25, z: 0.27, sx: 0.12, sy: 0.07, sz: 0.12 }),
    );
  } else if (id === "sunstruck") {
    // Sunlit: a little crest of three sun rays
    body.push(part(G_OCT, BRASS, { x: -0.04, y: 1.12, sx: 0.2, sy: 0.12, sz: 0.34 }));
    for (const a of [-0.6, 0, 0.6])
      glow.push(
        part(G_CONE6, 0xffe28a, {
          x: -0.04,
          y: 1.16 + Math.cos(a) * 0.18,
          z: Math.sin(a) * 0.26,
          rx: a,
          sx: 0.13,
          sy: 0.32,
          sz: 0.13,
        }),
      );
  } else {
    // Ember Hill Flareheart: molten magma core vents & bronze furnace pipes on shoulders
    body.push(
      part(G_BELL, COPPER, { x: -0.16, y: 1.12, z: -0.28, rx: -0.28, sx: 0.22, sy: 0.34, sz: 0.22 }),
      part(G_BELL, COPPER, { x: -0.16, y: 1.12, z: 0.28, rx: 0.28, sx: 0.22, sy: 0.34, sz: 0.22 }),
    );
    glow.push(
      part(G_OCT, 0xff9438, { x: -0.16, y: 1.44, z: -0.34, sx: 0.18, sy: 0.24, sz: 0.18, anim: [4, 1.4, -0.16, -1.6] }),
      part(G_OCT, 0xff9438, { x: -0.16, y: 1.44, z: 0.34, sx: 0.18, sy: 0.24, sz: 0.18, anim: [4, 1.4, -0.16, -2.8] }),
    );
  }
  return { body: mergeGeometries(body), glow: mergeGeometries(glow) };
}

export function affixAttachmentGeometry(id) {
  const body = [];
  const glow = [];
  if (id === "shielded") {
    // Shielded Elite: 3 orbiting porcelain-and-cyan hexagonal aegis-plates
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      body.push(
        part(G_BEV, IVORY, {
          x: Math.cos(a) * 0.88,
          y: 0.78,
          z: Math.sin(a) * 0.88,
          ry: -a,
          sx: 0.1,
          sy: 0.44,
          sz: 0.34,
          anim: [3, 0.78, 0, 2.2],
        }),
      );
      glow.push(
        part(G_OCT, 0x8ef2ff, {
          x: Math.cos(a) * 0.92,
          y: 0.78,
          z: Math.sin(a) * 0.92,
          ry: -a,
          sx: 0.08,
          sy: 0.28,
          sz: 0.2,
          anim: [3, 0.78, 0, 2.2],
        }),
      );
    }
  } else if (id === "hasted") {
    // Hasted Elite: swept burnished-brass Hermes speed-chevrons / wing-fins
    body.push(
      part(G_OCT, BRASS, {
        x: -0.22,
        y: 0.92,
        z: -0.52,
        ry: 0.55,
        sx: 0.62,
        sy: 0.08,
        sz: 0.24,
        anim: [1, 0.9, -0.32, 0.0],
      }),
      part(G_OCT, BRASS, {
        x: -0.22,
        y: 0.92,
        z: 0.52,
        ry: -0.55,
        sx: 0.62,
        sy: 0.08,
        sz: 0.24,
        anim: [1, 0.9, 0.32, 0.0],
      }),
    );
    glow.push(
      part(G_BOX, 0xffe484, {
        x: -0.32,
        y: 0.94,
        z: -0.54,
        ry: 0.55,
        sx: 0.46,
        sy: 0.05,
        sz: 0.08,
        anim: [1, 0.9, -0.32, 0.0],
      }),
      part(G_BOX, 0xffe484, {
        x: -0.32,
        y: 0.94,
        z: 0.54,
        ry: -0.55,
        sx: 0.46,
        sy: 0.05,
        sz: 0.08,
        anim: [1, 0.9, 0.32, 0.0],
      }),
    );
  } else {
    // Volatile Elite: pulsing copper-and-vermilion hazard-kettle crown
    body.push(
      part(G_POT, VERMILION, { y: 1.42, sx: 0.38, sy: 0.36, sz: 0.38, anim: [4, 1.56, 0, -2.0] }),
      part(G_TOR_SM, COPPER, { y: 1.58, rx: Math.PI / 2, sx: 0.4, sy: 0.4, sz: 0.4, anim: [4, 1.56, 0, -2.0] }),
    );
    glow.push(part(G_OCT, 0xff9244, { y: 1.82, sx: 0.24, sy: 0.3, sz: 0.24, anim: [4, 1.56, 0, -2.0] }));
  }
  return { body: mergeGeometries(body), glow: mergeGeometries(glow) };
}
