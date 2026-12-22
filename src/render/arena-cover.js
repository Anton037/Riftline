import { GLAZES, FINISH } from "./palette.js";
import { worldMaterial, emissiveMaterial } from "./materials.js";
import { hashString, TAU } from "../core/util.js";
import {
  cylinder,
  beveledBox,
  place,
  octahedron,
  sculptedCap,
  sculptedRock,
  leafCrown,
  snowCoat,
  sculptedCrystal,
  cone,
  torus,
} from "./arena-kit.js";
import { discXZ, lathe, mergeGeometries } from "../engine/geometry.js";
import { MeshNode } from "../engine/scene.js";

function buildCover(view, biomeId, obstacles, rng) {
  const props = view.obsGroup;
  const look = GLAZES[biomeId] || GLAZES.blossomMeadow;

  const matCache = new Map();
  const baseMat = (surface, color) => {
    const k = `${surface}:${color}`;
    let m = matCache.get(k);
    if (!m) {
      m = worldMaterial({ color, surface });
      // Tall cover dithers out when it stands between the camera and the player or a nearby enemy.
      m.occlusionFade = true;
      matCache.set(k, m);
    }
    return m;
  };
  const glowMat = (color, intensity = 1.12) => {
    const k = `glow:${color}:${intensity.toFixed(2)}`;
    let m = matCache.get(k);
    if (!m) {
      m = emissiveMaterial({ color, emissiveIntensity: intensity });
      m.occlusionFade = true;
      // Lantern glass, crystals and braziers also pool a little light on the floor (ambient-life-view.js)
      m.glowHex = color;
      matCache.set(k, m);
    }
    return m;
  };

  const coreGemPartsA = [];
  const coreGemPartsB = [];

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const seed = hashString(`${biomeId}:obs:${i}:${obs.x}:${obs.y}`);
    const variant = obs.variant ?? (i + (seed & 3)) % 4;
    const isCircle = obs.t === "c";
    const w = isCircle ? obs.r * 2 : obs.w * 2;
    const d = isCircle ? obs.r * 2 : obs.h * 2;
    const rad = isCircle ? obs.r : Math.min(obs.w, obs.h);

    if (biomeId === "blossomMeadow") {
      // 4 Archetypes: 0 = Blossom Tree (a blossoming hedge on long cover), 1 = Beehive Stand,
      //               2 = Stone Well (a dry-stone wall with a flower box on long cover), 3 = Hay Bales and Flower Pots
      // a low swell of turf in the colour of the meadow, with longer grass growing up round the foot of the prop
      const mound = sculptedRock(w * 0.98, 0.26, d * 0.98, seed, isCircle);
      place(props, mound, baseMat("organic", 0x5c7340), obs.x, 0, obs.y);
      const blades = Math.round(5 + Math.max(w, d) * 1.4);
      for (let k = 0; k < blades; k++) {
        const a = (k / blades) * TAU + (seed % 11);
        const c = Math.cos(a),
          s = Math.sin(a);
        // along the rim: a circle for round cover, the box outline for long cover
        const edge = isCircle ? rad * 0.86 : 0.86 / Math.max(Math.abs(c) / (w * 0.5), Math.abs(s) / (d * 0.5));
        const bh = 0.34 + ((seed >> (k % 13)) & 3) * 0.05;
        place(
          props,
          cone(0.05, bh, 4),
          baseMat("organic", k % 3 ? 0x6b8a42 : 0x87a052),
          obs.x + c * edge,
          bh * 0.5,
          obs.y + s * edge,
          k,
        );
      }
      const pinks = [0xf28fb4, 0xf6a8c4, 0xfcd0de];
      const blossom = (k) => pinks[(seed + k) % pinks.length];

      if (variant === 0) {
        if (isCircle) {
          // Blossom Tree: a short gnarled trunk under a big round crown of pink and white blossom, with a little
          // lantern hung from a low bough
          const trunkH = 1.25;
          place(
            props,
            cylinder(rad * 0.16, rad * 0.26, trunkH, 7),
            baseMat("wood", 0x6a4a34),
            obs.x,
            0.2 + trunkH * 0.5,
            obs.y,
          );
          place(
            props,
            cylinder(rad * 0.09, rad * 0.14, 0.7, 6),
            baseMat("wood", 0x6a4a34),
            obs.x + rad * 0.22,
            1.35,
            obs.y,
            0,
            1,
            1,
            1,
            0,
            -0.7,
          );
          const cy = trunkH + 0.75;
          leafCrown(
            props,
            pinks.map((c) => baseMat("organic", c)),
            rad * 1.62,
            1.55,
            obs.x,
            cy + 0.05,
            obs.y,
            seed % 97,
            7,
          );
          const la = (seed % 628) * 0.01;
          const lx = obs.x + Math.cos(la) * rad * 0.66,
            lz = obs.y + Math.sin(la) * rad * 0.66;
          place(props, cylinder(0.012, 0.012, 0.32, 4), baseMat("metal", FINISH.brass), lx, cy - 0.5, lz);
          place(props, octahedron(0.13), glowMat(0xffd890, 1.3), lx, cy - 0.74, lz, 0, 1, 1.3, 1);
        } else {
          // Blossoming hedge: a trimmed green hedge with blossom spilling over its top
          place(
            props,
            beveledBox(w * 0.9, 1.15, d * 0.9, 0.22),
            baseMat("organic", 0x4b6136),
            obs.x,
            0.2 + 0.58,
            obs.y,
          );
          const along = w >= d;
          const len = (along ? w : d) * 0.9;
          const n = Math.max(2, Math.round(len / 0.9));
          const puff = Math.min(0.95, Math.min(w, d) * 0.8);
          for (let k = 0; k < n; k++) {
            const f = (k + 0.5) / n - 0.5;
            place(
              props,
              sculptedRock(puff, 0.5, puff, seed + k, true),
              baseMat("organic", blossom(k)),
              obs.x + (along ? f * len : 0),
              1.22,
              obs.y + (along ? 0 : f * len),
            );
          }
        }
      } else if (variant === 1) {
        // Beehive Stand: straw skeps on a little wooden bench, a honey pot and a lamp for the bee-keeper
        const benchW = isCircle ? rad * 1.5 : w * 0.82,
          benchD = isCircle ? rad * 1.1 : d * 0.72;
        place(props, beveledBox(benchW, 0.12, benchD, 0.03), baseMat("wood", 0x8a623e), obs.x, 0.7, obs.y);
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            place(
              props,
              cylinder(0.06, 0.07, 0.5, 6),
              baseMat("wood", 0x6a4a30),
              obs.x + sx * benchW * 0.4,
              0.42,
              obs.y + sz * benchD * 0.36,
            );
        const skep = lathe(
          [
            [0.5, 0],
            [0.52, 0.22],
            [0.46, 0.46],
            [0.34, 0.66],
            [0.16, 0.8],
            [0.02, 0.84],
          ],
          12,
        );
        const hives = isCircle ? 1 : Math.max(1, Math.min(3, Math.round((w >= d ? w : d) / 1.4)));
        const along = w >= d;
        for (let k = 0; k < hives; k++) {
          const f = hives === 1 ? 0 : ((k + 0.5) / hives - 0.5) * (along ? benchW : benchD) * 0.95;
          const hx = obs.x + (along ? f : 0),
            hz = obs.y + (along ? 0 : f);
          const sc = isCircle ? Math.min(1.3, rad * 1.05) : Math.min(0.95, (Math.min(w, d) * 0.4) / 0.52);
          place(props, skep, baseMat("organic", 0xa88a5c), hx, 0.76, hz, 0, sc, sc, sc);
          for (const ry of [0.2, 0.42, 0.62])
            place(
              props,
              torus(0.5 * sc - ry * 0.35 * sc, 0.045 * sc, 4, 14),
              baseMat("organic", 0x5e4426),
              hx,
              0.76 + ry * sc,
              hz,
              0,
              1,
              1,
              1,
              Math.PI / 2,
            );
          place(
            props,
            beveledBox(0.16 * sc, 0.08 * sc, 0.06, 0.02),
            baseMat("wood", 0x3a2616),
            hx,
            0.82,
            hz + 0.48 * sc,
          );
        }
        place(
          props,
          cylinder(0.12, 0.1, 0.18, 8),
          baseMat("organic", 0xe8b040),
          obs.x - benchW * 0.32,
          0.86,
          obs.y + benchD * 0.3,
        );
        place(
          props,
          cylinder(0.02, 0.02, 0.9, 4),
          baseMat("wood", 0x6a4a30),
          obs.x + benchW * (isCircle ? 0.4 : 0.48),
          1.15,
          obs.y - benchD * (isCircle ? 0.3 : 0.4),
        );
        place(
          props,
          octahedron(0.12),
          glowMat(0xffd890, 1.3),
          obs.x + benchW * (isCircle ? 0.4 : 0.48),
          1.68,
          obs.y - benchD * (isCircle ? 0.3 : 0.4),
          0,
          1,
          1.3,
          1,
        );
      } else if (variant === 2) {
        if (isCircle) {
          // Stone Well: a round wall of fieldstones, a little shingled roof on two posts and a wooden bucket
          const wr = Math.min(rad * 0.82, 1.05);
          place(props, cylinder(wr, wr * 1.04, 0.78, 12), baseMat("stone", 0xa79a86), obs.x, 0.2 + 0.39, obs.y);
          place(
            props,
            torus(wr * 0.98, 0.09, 5, 16),
            baseMat("stone", 0xbcae96),
            obs.x,
            0.98,
            obs.y,
            0,
            1,
            1,
            1,
            Math.PI / 2,
          );
          place(props, discXZ(wr * 0.86, 12), baseMat("stone", 0x1c2a33), obs.x, 0.9, obs.y);
          for (const sx of [-1, 1])
            place(props, cylinder(0.06, 0.07, 1.4, 6), baseMat("wood", 0x6e4c30), obs.x + sx * wr * 0.92, 1.6, obs.y);
          place(
            props,
            cylinder(0.05, 0.05, wr * 1.9, 6),
            baseMat("wood", 0x5a3e28),
            obs.x,
            2.05,
            obs.y,
            0,
            1,
            1,
            1,
            0,
            Math.PI / 2,
          );
          for (const sz of [-1, 1])
            place(
              props,
              beveledBox(wr * 1.7, 0.08, wr * 0.7, 0.02),
              baseMat("wood", 0xa0583a),
              obs.x,
              2.42,
              obs.y + sz * wr * 0.3,
              0,
              1,
              1,
              1,
              sz * 0.62,
            );
          place(props, cylinder(0.16, 0.13, 0.22, 8), baseMat("wood", 0x8a623e), obs.x + wr * 0.4, 1.72, obs.y);
        } else {
          // Dry-stone garden wall with a flower box along its top
          place(
            props,
            sculptedRock(w * 0.92, 0.95, d * 0.92, seed + 5, false),
            baseMat("stone", 0xa49680),
            obs.x,
            0.15,
            obs.y,
          );
          place(props, beveledBox(w * 0.78, 0.22, d * 0.6, 0.04), baseMat("wood", 0x8a5a3a), obs.x, 1.1, obs.y);
          const along = w >= d;
          const len = (along ? w : d) * 0.74;
          const n = Math.max(3, Math.round(len / 0.36));
          for (let k = 0; k < n; k++) {
            const f = (k + 0.5) / n - 0.5;
            const col = [0xff8aa8, 0xffd25a, 0xf4f0ff, 0xc89cff][(seed + k) % 4];
            place(
              props,
              octahedron(0.12),
              baseMat("organic", col),
              obs.x + (along ? f * len : 0),
              1.3,
              obs.y + (along ? 0 : f * len),
              k,
              1,
              0.6,
              1,
            );
          }
        }
      } else {
        // Hay Bales and Flower Pots: round golden bales tied with twine, terracotta pots of tulips and a lantern post
        const bales = isCircle ? 2 : Math.max(2, Math.min(4, Math.round((w >= d ? w : d) / 1.1)));
        const along = w >= d;
        const span = isCircle ? rad * 1.1 : (along ? w : d) * 0.8;
        for (let k = 0; k < bales; k++) {
          const f = ((k + 0.5) / bales - 0.5) * span;
          const bx = obs.x + (along ? f : 0),
            bz = obs.y + (along ? 0 : f);
          const br = isCircle ? Math.min(0.62, rad * 0.52) : Math.min(0.55, Math.min(w, d) * 0.36);
          place(
            props,
            cylinder(br, br, br * 1.4, 12),
            baseMat("cloth", 0xc7a35c),
            bx,
            0.2 + br,
            bz,
            along ? 0 : Math.PI / 2,
            1,
            1,
            1,
            0,
            Math.PI / 2,
          );
          place(
            props,
            torus(br * 1.01, 0.03, 4, 14),
            baseMat("cloth", 0x6f4f28),
            bx,
            0.2 + br,
            bz,
            along ? 0 : Math.PI / 2,
            1,
            1,
            1,
            0,
            Math.PI / 2,
          );
        }
        if (isCircle) {
          const top = Math.min(0.5, rad * 0.5);
          const low = Math.min(0.62, rad * 0.52);
          place(
            props,
            cylinder(top, top, top * 1.4, 12),
            baseMat("cloth", 0xbd9850),
            obs.x,
            0.2 + low * 2 + top * 0.75,
            obs.y,
            0,
            1,
            1,
            1,
            0,
            Math.PI / 2,
          );
        }
        const potA = (seed % 360) * 0.0175;
        for (let k = 0; k < 2; k++) {
          const a = potA + k * 1.1;
          // Pots sit on the mound inside the cover footprint: around a round stack, or at the ends of a long row.
          const end = (k ? 1 : -1) * ((w >= d ? w : d) * 0.5 - 0.3);
          const px = obs.x + (isCircle ? Math.cos(a) * rad * 0.62 : w >= d ? end : 0),
            pz = obs.y + (isCircle ? Math.sin(a) * rad * 0.62 : w >= d ? 0 : end);
          place(props, cylinder(0.18, 0.13, 0.3, 8), baseMat("stone", 0xc06a42), px, 0.35, pz);
          for (let t = 0; t < 3; t++)
            place(
              props,
              octahedron(0.09),
              baseMat("organic", [0xff6a8a, 0xffd04a, 0xffffff][(t + k) % 3]),
              px + (t - 1) * 0.08,
              0.66 + (t % 2) * 0.06,
              pz,
              t,
              1,
              1.4,
              1,
            );
        }
      }
    } else if (biomeId === "snowRidge") {
      // 4 Archetypes: 0 = Snow-Draped Rune Cairn, 1 = Sapphire Ice-Crystal Cluster,
      //               2 = Frosted Expedition Supply Crate/Sled + Storm Lantern, 3 = Carved Glacier Arch
      if (variant === 0) {
        const h = isCircle ? 2.5 : 1.94;
        const rock = sculptedRock(w * 0.94, h, d * 0.94, seed, isCircle);
        place(props, rock, baseMat("stone", 0x355c82), obs.x, 0, obs.y);
        const coat = snowCoat(rock, 0.082, 0.38);
        if (coat.vertexCount > 0) place(props, coat, baseMat("stone", 0xd4eefc), obs.x, 0, obs.y);
        const band = isCircle ? cylinder(rad * 0.8, rad * 0.84, 0.09, 8) : beveledBox(w * 0.84, 0.09, d * 0.84, 0.04);
        place(props, band, baseMat("metal", FINISH.copper), obs.x, h * 0.36, obs.y);
        const rune = isCircle ? cylinder(rad * 0.77, rad * 0.8, 0.07, 8) : beveledBox(w * 0.81, 0.07, d * 0.81, 0.03);
        place(props, rune, glowMat(look.trim, 1.04), obs.x, h * 0.48, obs.y);
        place(props, octahedron(rad * 0.22), glowMat(look.accent, 1.18), obs.x, h * 1.02, obs.y, 0, 1, 1.45, 1);
      } else if (variant === 1) {
        // Sapphire Ice-Crystal Cluster
        const h = isCircle ? 2.58 : 2.12;
        const base = sculptedRock(w * 0.92, h * 0.38, d * 0.92, seed + 3, isCircle);
        place(props, base, baseMat("stone", 0xcce8f8), obs.x, 0, obs.y);
        place(
          props,
          sculptedCrystal(rad * 0.68, h * 0.92, rad * 0.68, seed + 7),
          baseMat("crystal", 0x3298cc),
          obs.x,
          h * 0.16,
          obs.y,
          rng.range(0, TAU),
        );
        for (let k = 0; k < 3; k++) {
          const a = (k / 3) * TAU + 0.5;
          const sx = obs.x + Math.cos(a) * rad * 0.32;
          const sz = obs.y + Math.sin(a) * rad * 0.32;
          place(
            props,
            sculptedCrystal(rad * 0.38, h * 0.62, rad * 0.38, seed + 19 + k * 7),
            k === 0 ? glowMat(look.trim, 1.08) : baseMat("crystal", 0x62c4ec),
            sx,
            h * 0.14,
            sz,
            a,
          );
        }
      } else if (variant === 2) {
        // Frosted Expedition Supply Sled / Crate Stack with Warm Storm Lantern
        const basePlinth = isCircle
          ? cylinder(rad * 0.9, rad * 0.95, 0.28, 8)
          : beveledBox(w * 0.92, 0.28, d * 0.92, 0.08);
        place(props, basePlinth, baseMat("stone", 0xd2ecfa), obs.x, 0.14, obs.y);
        const cw = isCircle ? rad * 1.18 : w * 0.8;
        const cd = isCircle ? rad * 1.18 : d * 0.8;
        place(props, beveledBox(cw, 0.92, cd, 0.08), baseMat("wood", 0x563a28), obs.x, 0.72, obs.y);
        place(props, beveledBox(cw * 1.03, 0.09, cd * 1.03, 0.03), baseMat("metal", FINISH.copper), obs.x, 0.72, obs.y);
        place(props, beveledBox(cw * 0.96, 0.14, cd * 0.96, 0.05), baseMat("stone", 0xd8f0fc), obs.x, 1.22, obs.y);
        place(
          props,
          beveledBox(cw * 0.62, 0.58, cd * 0.62, 0.06),
          baseMat("wood", 0x483022),
          obs.x - cw * 0.1,
          1.54,
          obs.y,
        );
        // Warm amber storm lantern contrasting against cool snow
        const lx = obs.x + cw * 0.22;
        const lz = obs.y + cd * 0.12;
        place(props, cylinder(0.14, 0.16, 0.34, 6), glowMat(0xffbe64, 1.32), lx, 1.46, lz);
        place(props, cone(0.2, 0.16, 6), baseMat("metal", FINISH.copper), lx, 1.7, lz);
      } else {
        // Carved Glacier Arch with stepped plinth feet, copper brackets & hanging frost lantern
        const h = isCircle ? 2.28 : 1.98;
        const alongX = !isCircle && obs.w >= obs.h;
        const span = (isCircle ? rad : alongX ? obs.w : obs.h) * 0.52;
        const pillarR = Math.min(rad * 0.36, 0.44);
        for (const s of [-1, 1]) {
          const px = obs.x + (alongX || isCircle ? s * span : 0);
          const pz = obs.y + (!alongX && !isCircle ? s * span : 0);
          place(
            props,
            cylinder(pillarR * 1.12, pillarR * 1.24, 0.24, 7).toFlatShaded(),
            baseMat("stone", 0x2c4e72),
            px,
            0.12,
            pz,
          );
          place(
            props,
            cylinder(pillarR * 0.82, pillarR * 0.98, h * 0.72, 7).toFlatShaded(),
            baseMat("ice", 0x3b7ca8),
            px,
            0.22 + h * 0.36,
            pz,
          );
          place(
            props,
            cylinder(pillarR * 1.04, pillarR * 0.86, 0.12, 7),
            baseMat("metal", FINISH.copper),
            px,
            h * 0.72,
            pz,
          );
        }
        const lintelW = alongX || isCircle ? (span + pillarR * 0.86) * 2 : pillarR * 2.1;
        const lintelD = !alongX && !isCircle ? (span + pillarR * 0.86) * 2 : pillarR * 2.1;
        place(
          props,
          beveledBox(lintelW * 0.94, 0.16, lintelD * 0.92, 0.05),
          baseMat("wood", 0x483226),
          obs.x,
          h * 0.77,
          obs.y,
        );
        place(props, beveledBox(lintelW, 0.3, lintelD, 0.08), baseMat("ice", 0x4e9cc6), obs.x, h * 0.88, obs.y);
        place(
          props,
          beveledBox(lintelW * 0.82, 0.16, lintelD * 0.82, 0.05),
          baseMat("stone", 0xd8f0fc),
          obs.x,
          h * 1.01,
          obs.y,
        );
        place(props, cylinder(0.035, 0.035, 0.24, 6), baseMat("metal", FINISH.copper), obs.x, h * 0.68, obs.y);
        place(props, octahedron(rad * 0.21), glowMat(look.trim, 1.22), obs.x, h * 0.56, obs.y, 0, 0.9, 1.35, 0.9);
      }
    } else if (biomeId === "mossBog") {
      // 4 Archetypes: 0 = Spotted Velvet Toadstool Colony, 1 = Hollow Mossy Log Shrine,
      //               2 = Reed-Wrapped Bog Cairn + Glowing Frog, 3 = Bulbous Spore-Pot Amphora
      const h = isCircle ? 1.62 : 1.38;
      const stone = sculptedRock(w * 0.93, h * 0.68, d * 0.93, seed, isCircle);
      place(props, stone, baseMat("stone", 0x224234), obs.x, 0, obs.y);

      if (variant === 0) {
        const capColor = i % 2 === 0 ? 0x2a8e68 : 0x369a82;
        const cr = Math.min(rad * 0.84, 0.92);
        place(props, cylinder(cr * 0.2, cr * 0.28, 0.86, 8), baseMat("organic", 0x829c7e), obs.x, h * 0.68, obs.y);
        place(props, sculptedCap(cr, cr * 0.58, seed + 13), baseMat("organic", capColor), obs.x, h + 0.24, obs.y);
        place(props, cylinder(cr * 0.62, cr * 0.42, 0.1, 10), glowMat(look.accent, 1.16), obs.x, h + 0.25, obs.y);
        const subA = (seed % 628) * 0.01;
        const sx = obs.x + Math.cos(subA) * rad * 0.4;
        const sz = obs.y + Math.sin(subA) * rad * 0.4;
        place(props, cylinder(rad * 0.09, rad * 0.13, 0.44, 6), baseMat("organic", 0x829c7e), sx, h * 0.62, sz);
        place(props, sculptedCap(rad * 0.36, rad * 0.24, seed + 41), baseMat("organic", 0xd4964a), sx, h - 0.02, sz);
        for (let sp = 0; sp < 4; sp++) {
          const sa = (sp / 4) * TAU + seed;
          place(
            props,
            octahedron(cr * 0.12),
            glowMat(0xffe694, 1.06),
            obs.x + Math.cos(sa) * cr * 0.42,
            h + 0.24 + cr * 0.42,
            obs.y + Math.sin(sa) * cr * 0.42,
            sa,
            1,
            0.42,
            1,
          );
        }
      } else if (variant === 1) {
        // Hollow Mossy Log Shrine with warm amber spore-lantern nested in its front hollow alcove
        const logR = rad * 0.72;
        const logH = 1.18;
        place(
          props,
          cylinder(logR * 0.88, logR, logH, 9),
          baseMat("wood", 0x3b2d22),
          obs.x,
          h * 0.52 + logH * 0.5,
          obs.y,
        );
        // Dark hollow recess collar on the front face
        place(
          props,
          beveledBox(logR * 0.72, logH * 0.52, logR * 0.36, 0.04),
          baseMat("wood", 0x1b140f),
          obs.x,
          h * 0.52 + logH * 0.48,
          obs.y + logR * 0.78,
        );
        place(
          props,
          sculptedCap(logR * 1.06, logR * 0.48, seed + 17),
          baseMat("organic", 0x326e48),
          obs.x,
          h * 0.52 + logH + 0.02,
          obs.y,
        );
        place(
          props,
          octahedron(rad * 0.24),
          glowMat(0xffd878, 1.38),
          obs.x,
          h * 0.52 + logH * 0.48,
          obs.y + logR * 0.92,
          0,
          1,
          1.25,
          1,
        );
      } else if (variant === 2) {
        // Reed-Wrapped Bog Cairn with perched glowing bog-frog & lantern
        place(
          props,
          sculptedRock(w * 0.68, 0.72, d * 0.68, seed + 23, true),
          baseMat("stone", 0x2c5240),
          obs.x,
          h * 0.58,
          obs.y,
        );
        place(
          props,
          torus(rad * 0.58, 0.055, 5, 12),
          baseMat("wood", 0x6c5236),
          obs.x,
          h * 0.82,
          obs.y,
          0,
          1,
          1,
          1,
          Math.PI / 2,
        );
        // Tiny perched jade bog-frog with glowing golden vocal sac
        const fy = h * 0.58 + 0.74;
        place(props, octahedron(rad * 0.22), baseMat("organic", 0x48b878), obs.x, fy, obs.y, 0.4, 1.1, 0.72, 1.25);
        place(props, octahedron(rad * 0.13), glowMat(0xffe082, 1.24), obs.x, fy - 0.02, obs.y + rad * 0.14);
      } else {
        // Bulbous Bioluminescent Spore-Pot
        const pot = lathe(
          [
            [rad * 0.38, 0],
            [rad * 0.76, 0.42],
            [rad * 0.68, 0.86],
            [rad * 0.42, 1.18],
            [rad * 0.52, 1.32],
          ],
          10,
        );
        place(props, pot, baseMat("organic", 0x3a6a58), obs.x, h * 0.52, obs.y);
        // Spore-mulch fill closes the open neck so the pot casts a solid shadow instead of a lit ring
        place(props, discXZ(rad * 0.47, 10), baseMat("organic", 0x1e3a2e), obs.x, h * 0.52 + 1.24, obs.y);
        place(
          props,
          torus(rad * 0.46, 0.06, 5, 12),
          glowMat(look.accent, 1.22),
          obs.x,
          h * 0.52 + 1.32,
          obs.y,
          0,
          1,
          1,
          1,
          Math.PI / 2,
        );
      }
    } else if (biomeId === "starHall") {
      // 4 Archetypes: 0 = Amethyst Crystal Obelisk, 1 = Brass Celestial Orrery Pedestal,
      //               2 = Levitating Rune Library Monolith, 3 = Fractured Star-Glass Sundial
      const h = isCircle ? 2.44 : 2.04;
      const monolith = sculptedRock(w * 0.93, h * 0.56, d * 0.93, seed, isCircle);
      place(props, monolith, baseMat("basalt", 0x1d163c), obs.x, 0, obs.y);
      const plinth = isCircle ? cylinder(rad * 0.72, rad * 0.8, 0.16, 8) : beveledBox(w * 0.74, 0.16, d * 0.74, 0.05);
      place(props, plinth, baseMat("basalt", 0x261d4c), obs.x, h * 0.32, obs.y);
      const kintsugi = isCircle
        ? cylinder(rad * 0.68, rad * 0.7, 0.055, 8)
        : beveledBox(w * 0.68, 0.055, d * 0.68, 0.025);
      place(props, kintsugi, baseMat("metal", FINISH.brass), obs.x, h * 0.38, obs.y);

      if (variant === 0) {
        place(
          props,
          sculptedCrystal(rad * 0.66, h * 0.84, rad * 0.66, seed + 17),
          baseMat("crystal", 0x6a44c2),
          obs.x,
          h * 0.36,
          obs.y,
          rng.range(0, TAU),
        );
      } else if (variant === 1) {
        // Brass Celestial Orrery Pedestal
        place(
          props,
          cylinder(rad * 0.42, rad * 0.56, h * 0.44, 8),
          baseMat("basalt", 0x281e50),
          obs.x,
          h * 0.52,
          obs.y,
        );
        place(
          props,
          torus(rad * 0.62, 0.052, 5, 16),
          baseMat("metal", FINISH.brass),
          obs.x,
          h * 0.88,
          obs.y,
          0.3,
          1,
          1,
          1,
          0.55,
        );
        place(
          props,
          torus(rad * 0.44, 0.042, 5, 14),
          glowMat(look.trim, 1.14),
          obs.x,
          h * 0.88,
          obs.y,
          -0.5,
          1,
          1,
          1,
          -0.65,
        );
      } else if (variant === 2) {
        // Levitating Rune-Inscribed Library Monolith
        const mw = isCircle ? rad * 1.15 : w * 0.72;
        const md = isCircle ? rad * 0.78 : d * 0.72;
        place(props, beveledBox(mw, h * 0.46, md, 0.08), baseMat("basalt", 0x241b48), obs.x, h * 0.76, obs.y, 0.08);
        place(
          props,
          beveledBox(mw * 1.04, 0.08, md * 1.04, 0.02),
          glowMat(look.trim, 1.2),
          obs.x,
          h * 0.76,
          obs.y,
          0.08,
        );
      } else {
        // Fractured Star-Glass Sundial
        place(props, cylinder(rad * 0.76, rad * 0.8, 0.12, 10), baseMat("metal", FINISH.brass), obs.x, h * 0.48, obs.y);
        place(
          props,
          sculptedCrystal(rad * 0.54, h * 0.66, rad * 0.32, seed + 31),
          glowMat(look.trim, 1.14),
          obs.x,
          h * 0.5,
          obs.y,
          0.4,
          1,
          1,
          1,
          0.28,
        );
      }
      const gem = octahedron(rad * 0.36)
        .scale(0.85, 1.4, 0.85)
        .translate(obs.x, h + 0.28, obs.y);
      (i % 2 ? coreGemPartsB : coreGemPartsA).push(gem);
    } else if (biomeId === "emberHill") {
      // 4 Archetypes: 0 = Bronze-Banded Anvil, 1 = Glowing Magma-Veined Crag,
      //               2 = Iron-Caged Hearth Brazier, 3 = Slag-Crucible Foundry Pillar
      const h = isCircle ? 2.38 : 1.96;
      place(
        props,
        isCircle
          ? cylinder(rad * 0.88, rad * 0.94, 0.44, 6).toFlatShaded()
          : beveledBox(w * 0.93, 0.44, d * 0.93, 0.09),
        baseMat("basalt", 0x2c1d1f),
        obs.x,
        0.22,
        obs.y,
      );
      if (variant === 0) {
        // Bronze-Banded Anvil on Basalt Plinth
        const aw = isCircle ? rad * 1.24 : w * 0.78;
        const ad = isCircle ? rad * 0.84 : d * 0.72;
        place(props, beveledBox(aw * 0.74, 0.68, ad * 0.82, 0.08), baseMat("metal", 0x3a3238), obs.x, 0.76, obs.y);
        place(props, beveledBox(aw, 0.46, ad, 0.08), baseMat("metal", 0x484046), obs.x, 1.32, obs.y);
        place(props, beveledBox(aw * 0.82, 0.09, ad * 1.04, 0.02), baseMat("metal", FINISH.copper), obs.x, 1.08, obs.y);
        place(props, beveledBox(aw * 0.62, 0.1, ad * 0.88, 0.02), glowMat(0xf06820, 1.24), obs.x, 0.62, obs.y);
      } else if (variant === 1) {
        // Glowing Magma-Veined Crag
        place(
          props,
          sculptedRock(w * 0.9, h * 0.92, d * 0.9, seed + 7, isCircle),
          baseMat("basalt", 0x422828),
          obs.x,
          0.2,
          obs.y,
        );
        place(
          props,
          sculptedCrystal(rad * 0.52, h * 0.72, rad * 0.52, seed + 29),
          glowMat(0xf2641c, 1.28),
          obs.x,
          0.36,
          obs.y,
          rng.range(0, TAU),
        );
      } else if (variant === 2) {
        // Iron-Caged Hearth Brazier
        place(
          props,
          cylinder(rad * 0.66, rad * 0.54, h * 0.56, 6).toFlatShaded(),
          baseMat("metal", 0x383036),
          obs.x,
          0.44 + h * 0.28,
          obs.y,
        );
        place(
          props,
          torus(rad * 0.68, 0.065, 5, 12),
          baseMat("metal", FINISH.copper),
          obs.x,
          0.44 + h * 0.52,
          obs.y,
          0,
          1,
          1,
          1,
          Math.PI / 2,
        );
        place(props, octahedron(rad * 0.42), glowMat(0xff9c38, 1.3), obs.x, 0.44 + h * 0.58, obs.y, 0, 1, 1.15, 1);
      } else {
        // Slag-Crucible Foundry Pillar
        place(
          props,
          cylinder(rad * 0.64, rad * 0.74, h * 0.78, 6).toFlatShaded(),
          baseMat("basalt", 0x4c2e2c),
          obs.x,
          0.4 + h * 0.39,
          obs.y,
          Math.PI / 6,
        );
        place(
          props,
          torus(rad * 0.68, 0.07, 5, 12),
          baseMat("metal", FINISH.brass),
          obs.x,
          0.4 + h * 0.68,
          obs.y,
          0,
          1,
          1,
          1,
          Math.PI / 2,
        );
        place(props, cylinder(rad * 0.48, rad * 0.48, 0.14, 8), glowMat(0xff8228, 1.28), obs.x, 0.4 + h * 0.78, obs.y);
      }
    } else {
      // Sun Dunes — 4 Archetypes: 0 = Stratified Ochre Hoodoo Mesa, 1 = Turquoise Desert-Glass Spire Cluster,
      //                             2 = Brass Sun-Compass & Urns under Canopy, 3 = Vitrified Fulgurite Arch
      const h = isCircle ? 2.32 : 1.88;
      const baseMesa = sculptedRock(w * 0.94, h * 0.48, d * 0.94, seed, isCircle);
      place(props, baseMesa, baseMat("sandstone", 0x8e5e34), obs.x, 0, obs.y);

      if (variant === 0) {
        place(
          props,
          sculptedRock(w * 0.78, h * 0.92, d * 0.78, seed + 5, isCircle),
          baseMat("sandstone", 0xc29052),
          obs.x,
          0.12,
          obs.y,
        );
        const band = isCircle ? cylinder(rad * 0.78, rad * 0.8, 0.08, 8) : beveledBox(w * 0.8, 0.08, d * 0.8, 0.03);
        place(props, band, baseMat("metal", FINISH.brass), obs.x, h * 0.48, obs.y);
        place(props, octahedron(rad * 0.24), glowMat(look.trim, 1.12), obs.x, h * 0.98, obs.y, 0, 1, 1.3, 1);
      } else if (variant === 1) {
        place(
          props,
          sculptedCrystal(rad * 0.66, h * 0.9, rad * 0.66, seed + 23),
          baseMat("crystal", 0x26a89c),
          obs.x,
          h * 0.28,
          obs.y,
          rng.range(0, TAU),
        );
        for (let p = 0; p < 3; p++) {
          const pa = (p / 3) * TAU + seed;
          place(
            props,
            sculptedCrystal(rad * 0.34, h * 0.54, rad * 0.34, seed + 53 + p),
            glowMat(look.trim, 1.1),
            obs.x + Math.cos(pa) * rad * 0.32,
            h * 0.24,
            obs.y + Math.sin(pa) * rad * 0.32,
            pa,
          );
        }
      } else if (variant === 2) {
        // Ancient Brass Sun-Compass & Amphora under Woven Terracotta-Striped Canopy
        place(
          props,
          cylinder(rad * 0.68, rad * 0.74, 0.14, 10),
          baseMat("metal", FINISH.brass),
          obs.x,
          h * 0.44,
          obs.y,
        );
        place(props, octahedron(rad * 0.24), glowMat(look.accent, 1.2), obs.x, h * 0.62, obs.y, 0, 1, 1.35, 1);
        const canW = isCircle ? rad * 1.24 : w * 0.82;
        const canD = isCircle ? rad * 1.24 : d * 0.82;
        const tilt = 0.08;
        const roofY = h * 0.44 + 1.06;
        for (const px of [-1, 1]) {
          for (const pz of [-1, 1]) {
            const zOff = pz * canD * 0.36;
            const poleTop = roofY - zOff * Math.sin(tilt) - 0.04;
            const poleH = Math.max(0.55, poleTop - h * 0.4);
            place(
              props,
              cylinder(0.048, 0.058, poleH, 6),
              baseMat("wood", 0x6e4e32),
              obs.x + px * canW * 0.36,
              h * 0.4 + poleH * 0.5,
              obs.y + zOff,
            );
          }
        }
        // Layered woven awning: warm cream-ochre canvas + terracotta runner stripes + decorative front valance
        place(
          props,
          beveledBox(canW, 0.11, canD, 0.04),
          baseMat("cloth", 0xead4a8),
          obs.x,
          roofY,
          obs.y,
          0,
          1,
          1,
          1,
          tilt,
        );
        const stripeCount = canW >= 2.2 ? 3 : 2;
        for (let st = 0; st < stripeCount; st++) {
          const t = stripeCount === 2 ? (st === 0 ? -0.24 : 0.24) : (st - 1) * 0.3;
          place(
            props,
            beveledBox(canW * 0.16, 0.05, canD * 0.96, 0.02),
            baseMat("cloth", 0xb85234),
            obs.x + t * canW,
            roofY + 0.045,
            obs.y,
            0,
            1,
            1,
            1,
            tilt,
          );
        }
        place(
          props,
          beveledBox(canW * 0.98, 0.12, 0.08, 0.02),
          baseMat("organic", 0xb85234),
          obs.x,
          roofY - canD * 0.47 * Math.sin(tilt) - 0.06,
          obs.y + canD * 0.47,
        );
        place(
          props,
          beveledBox(canW * 0.98, 0.07, 0.09, 0.02),
          baseMat("metal", FINISH.brass),
          obs.x,
          roofY + canD * 0.46 * Math.sin(tilt) + 0.04,
          obs.y - canD * 0.46,
        );
      } else {
        // Vitrified Fulgurite Arch
        const alongX = !isCircle && obs.w >= obs.h;
        const span = (isCircle ? rad : alongX ? obs.w : obs.h) * 0.5;
        const pr = Math.min(rad * 0.34, 0.42);
        for (const s of [-1, 1]) {
          const px = obs.x + (alongX || isCircle ? s * span : 0);
          const pz = obs.y + (!alongX && !isCircle ? s * span : 0);
          place(
            props,
            cylinder(pr * 0.82, pr, h * 0.72, 7).toFlatShaded(),
            baseMat("sandstone", 0xb88448),
            px,
            h * 0.42,
            pz,
          );
        }
        const archW = alongX || isCircle ? (span + pr * 0.8) * 2 : pr * 2.0;
        const archD = !alongX && !isCircle ? (span + pr * 0.8) * 2 : pr * 2.0;
        place(props, beveledBox(archW, 0.28, archD, 0.08), baseMat("crystal", 0x26a89c), obs.x, h * 0.82, obs.y);
        place(props, octahedron(rad * 0.22), glowMat(look.accent, 1.18), obs.x, h * 0.98, obs.y);
      }
    }
  }

  if (coreGemPartsA.length) {
    const mA = new MeshNode(mergeGeometries(coreGemPartsA), glowMat(look.accent, 1.16));
    props.add(mA);
    view.rlAnim.push({ o: mA, k: "bob", s: 1.35, b: 0, a: 0.14, ph: 0 });
  }
  if (coreGemPartsB.length) {
    const mB = new MeshNode(mergeGeometries(coreGemPartsB), glowMat(look.accent, 1.16));
    props.add(mB);
    view.rlAnim.push({ o: mB, k: "bob", s: 1.35, b: 0, a: 0.14, ph: Math.PI });
  }
}

/** Perimeter ramparts, cardinal bridges/gates, and rich multi-ring storybook worlds around all 4 arena sides! */

export { buildCover };
