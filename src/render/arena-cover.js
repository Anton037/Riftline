import { buildCoverProp } from "./arena-cover-props.js";
import { GLAZES, FINISH } from "./palette.js";
import { worldMaterial, emissiveMaterial } from "./materials.js";
import { hashString, TAU } from "../core/util.js";
import {
  cylinder,
  beveledBox,
  place,
  octahedron,
  sculptedRock,
  wornSlab,
  leafCrown,
  cone,
  torus,
} from "./arena-kit.js";
import { discXZ, lathe } from "../engine/geometry.js";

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

  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const seed = hashString(`${biomeId}:obs:${i}:${obs.x}:${obs.y}`);
    const variant = obs.variant ?? (i + (seed & 3)) % 4;
    const isCircle = obs.t === "c";
    const w = isCircle ? obs.r * 2 : obs.w * 2;
    const d = isCircle ? obs.r * 2 : obs.h * 2;
    const rad = isCircle ? obs.r : Math.min(obs.w, obs.h);

    if (buildCoverProp(props, biomeId, variant, obs, seed, baseMat, glowMat)) continue;
    if (biomeId === "blossomMeadow") {
      // 4 Archetypes: 0 = Blossom Tree (a blossoming hedge on long cover), 1 = Beehive Stand,
      //               2 = Stone Well (a dry-stone wall with a flower box on long cover), 3 = Hay Bales and Flower Pots
      // a low swell of turf in the colour of the meadow, with longer grass growing up round the foot of the prop
      const mound = wornSlab(w * 0.98, 0.22, d * 0.98, seed, isCircle);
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
          20,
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
          place(props, discXZ(wr * 0.9, 20), baseMat("stone", 0x1c3a4a), obs.x, 0.99, obs.y);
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
          // three overlapping rows of shingles on each side, closed by a ridge beam
          for (const sz of [-1, 1])
            for (let row = 0; row < 3; row++)
              place(
                props,
                beveledBox(wr * (1.72 + (row % 2) * 0.1), 0.07, wr * 0.34, 0.02),
                baseMat("wood", row % 2 ? 0xb8683f : 0x9a5034),
                obs.x,
                2.56 - row * wr * 0.17,
                obs.y + sz * wr * (0.14 + row * 0.24),
                0,
                1,
                1,
                1,
                sz * 0.5,
              );
          place(props, beveledBox(wr * 1.92, 0.12, 0.14, 0.03), baseMat("wood", 0x6e4c30), obs.x, 2.66, obs.y);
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
      // The arch (3); the pines, ice crystals and supply sled are in arena-cover-props.js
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
  }
}

export { buildCover };
