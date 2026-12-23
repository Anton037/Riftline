import { Node, MeshNode } from "../../engine/scene.js";
import { worldMaterial, enemySurface, emissiveMaterial } from "../materials.js";
import { mergeGeometries, torus, sculptedCap, sculptedCrystal, octahedron } from "../../engine/geometry.js";
import {
  part,
  G_DOME,
  G_POT,
  IVORY,
  G_BEV,
  BRASS,
  G_TOR_SM,
  G_CONE6,
  G_CYL8,
  G_SPH,
  G_BELL,
  G_CYL6,
  G_OCT,
  addMesh,
  eyePair,
  limb,
  SOCKET,
  CREAM,
  G_BUG,
  COPPER,
} from "./kit.js";
import { TAU, dampFactor } from "../../core/util.js";

const attackWindup = {
  barrage: 0.8,
  petalVolley: 0.95,
  firestorm: 1.15,
  frostbeam: 0.95,
  frostnova: 0.9,
  glacier: 0.95,
  noon: 1.3,
  stomp: 0.95,
  sunlance: 1.1,
  whiteout: 1.1,
};

export function buildBossModel(type, accentHex = 0xff6644) {
  const group = new Node();
  group.rotation.order = "YZX";
  const bodyMat = worldMaterial({
    surface: enemySurface(type),
    vertexColors: true,
    biomeSkin: true,
  });
  const glowMat = emissiveMaterial({
    color: accentHex,
    emissiveIntensity: 1.24,
    transparent: true,
    opacity: 1,
  });
  const overdriveMat = emissiveMaterial({
    color: accentHex,
    emissiveIntensity: 1.65,
    transparent: true,
    opacity: 0.95,
  });
  const mats = [bodyMat];
  const fadeMats = [bodyMat];
  const spin = [];
  const pose = {};
  const phase2 = new Node();
  phase2.scale.setScalar(0.001);
  phase2.visible = false;
  group.add(phase2);

  const addFace = (face, parent = group) => {
    const socket = [],
      light = [];
    eyePair(socket, light, face);
    parent.add(new MeshNode(mergeGeometries(socket), bodyMat));
    parent.add(new MeshNode(mergeGeometries(light), glowMat));
  };

  if (type === "blossomStag") {
    // BLOSSOM MEADOW — The Blossom Stag: a great moss-and-bark stag whose antlers are flowering branches,
    // with a swinging bluebell lantern at its breast and four striding legs ending in mossy hooves.
    const COAT = 0x8a5e3a;
    const COAT_LIGHT = 0xc8986a;
    const BARK = 0x5e4028;
    const MOSS = 0x5f9a42;
    const PINK = 0xff9ec4;
    const BLUSH = 0xffd2e2;
    const hull = [
      // Barrel body, chest and haunch, with a cream belly
      part(G_SPH, COAT, { x: -0.1, y: 2.3, sx: 3.2, sy: 1.5, sz: 1.6 }),
      part(G_SPH, COAT, { x: 1.0, y: 2.5, sx: 1.7, sy: 1.6, sz: 1.5 }),
      part(G_SPH, COAT, { x: -1.2, y: 2.4, sx: 1.6, sy: 1.5, sz: 1.5 }),
      part(G_SPH, COAT_LIGHT, { x: 0.1, y: 1.9, sx: 2.6, sy: 0.8, sz: 1.2 }),
      // Moss mantle over the shoulders and spine, sprinkled with little flowers
      part(G_DOME, MOSS, { x: 0.6, y: 2.9, sx: 2.0, sy: 0.6, sz: 1.5 }),
      part(G_DOME, MOSS, { x: -0.8, y: 2.85, sx: 1.6, sy: 0.4, sz: 1.3 }),
      ...[
        [0.9, 3.42, -0.4],
        [0.2, 3.36, 0.5],
        [-0.6, 3.2, -0.3],
        [-1.2, 3.1, 0.35],
        [1.4, 3.3, 0.3],
      ].map(([x, y, z], i) => part(G_SPH, i % 2 ? BLUSH : 0xfff4c8, { x, y, z, sx: 0.22, sy: 0.14, sz: 0.22 })),
      // Neck rising forward to the head
      part(G_CYL8, COAT, { x: 1.7, y: 3.3, rz: -0.62, sx: 0.9, sy: 1.6, sz: 0.8 }),
      part(G_DOME, MOSS, { x: 1.62, y: 3.5, rz: -0.62, sx: 0.96, sy: 0.6, sz: 0.86 }),
      part(G_SPH, COAT, { x: 2.3, y: 4.1, sx: 0.9, sy: 0.8, sz: 0.74 }),
      part(G_SPH, COAT_LIGHT, { x: 2.82, y: 3.96, rz: -0.25, sx: 0.96, sy: 0.5, sz: 0.52 }),
      part(G_SPH, 0x3a2418, { x: 3.24, y: 3.94, sx: 0.22, sy: 0.18, sz: 0.28 }),
      // Leaf-shaped ears
      part(G_OCT, COAT_LIGHT, { x: 2.0, y: 4.42, z: -0.5, rx: -0.9, sx: 0.5, sy: 0.12, sz: 0.24 }),
      part(G_OCT, COAT_LIGHT, { x: 2.0, y: 4.42, z: 0.5, rx: 0.9, sx: 0.5, sy: 0.12, sz: 0.24 }),
      // Short bark-tufted tail
      part(G_CONE6, COAT_LIGHT, { x: -2.0, y: 2.9, rz: 1.1, sx: 0.4, sy: 0.6, sz: 0.36 }),
      // Garland collar of blossoms around the neck
      ...Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * TAU;
        return part(G_SPH, i % 2 ? PINK : BLUSH, {
          x: 1.5 + Math.cos(a) * 0.12,
          y: 3.1 + Math.sin(a) * 0.5,
          z: Math.cos(a) * 0.6,
          sx: 0.3,
          sy: 0.24,
          sz: 0.3,
        });
      }),
    ];
    group.add(new MeshNode(mergeGeometries(hull), bodyMat));

    // Bluebell lantern swinging from the garland: the glowing heart of the meadow
    const casting = new Node();
    casting.position.set(1.62, 2.7, 0);
    casting.add(
      new MeshNode(
        mergeGeometries([
          part(G_CYL8, BARK, { y: -0.3, sx: 0.06, sy: 0.6, sz: 0.06 }),
          part(G_BELL, 0x7a8ee8, { y: -1.12, rx: Math.PI, sx: 0.86, sy: 0.6, sz: 0.86 }),
          part(G_OCT, 0x4f8a3a, { y: -0.56, sx: 0.5, sy: 0.12, sz: 0.5 }),
        ]),
        bodyMat,
      ),
    );
    casting.add(
      new MeshNode(
        mergeGeometries([
          part(G_SPH, 0xffffff, { y: -1.16, sx: 0.46, sy: 0.46, sz: 0.46 }),
          part(G_OCT, 0xffffff, { y: -1.5, sx: 0.16, sy: 0.2, sz: 0.16 }),
        ]),
        glowMat,
      ),
    );
    group.add(casting);
    pose.casting = casting;

    // Four striding legs: front pair on legL/legR, hind pair on hindL/hindR (opposite phase)
    const makeLeg = (x, side) => {
      const leg = new Node();
      leg.position.set(x, 2.1, side * 0.72);
      leg.add(
        new MeshNode(
          mergeGeometries([
            part(G_SPH, COAT, { y: -0.1, sx: 0.66, sy: 0.8, sz: 0.56 }),
            part(G_CYL8, COAT, { y: -0.9, sx: 0.36, sy: 1.1, sz: 0.36 }),
            part(G_CYL8, COAT_LIGHT, { y: -1.7, sx: 0.26, sy: 0.7, sz: 0.26 }),
            part(G_TOR_SM, MOSS, { y: -1.7, rx: Math.PI / 2, sx: 0.4, sy: 0.4, sz: 0.4 }),
            part(G_DOME, 0x3a2a20, { x: 0.06, y: -2.1, sx: 0.44, sy: 0.24, sz: 0.4 }),
          ]),
          bodyMat,
        ),
      );
      group.add(leg);
      return leg;
    };
    pose.legL = makeLeg(1.1, -1);
    pose.legR = makeLeg(1.1, 1);
    pose.hindL = makeLeg(-1.3, -1);
    pose.hindR = makeLeg(-1.3, 1);

    // Antlers are flowering branches; they toss and sweep for attacks (driven as the arm pair)
    const makeAntler = (side) => {
      const antler = new Node();
      antler.position.set(2.1, 4.5, side * 0.3);
      // One curved main beam with four tines, every piece starting exactly where the last one ends.
      const at = (x, y, z) => [x, y, side * z];
      const root = at(0, -0.12, 0),
        bend = at(-0.3, 0.62, 0.55),
        crook = at(-0.22, 1.35, 1.05),
        tip = at(0.18, 2.05, 1.12);
      const tines = [
        [at(-0.12, 0.3, 0.3), at(0.55, 0.78, 0.42)],
        [bend, at(-0.95, 1.12, 0.75)],
        [at(-0.27, 0.98, 0.8), at(0.42, 1.42, 0.72)],
        [crook, at(-0.6, 1.98, 1.45)],
      ];
      const branch = [
        limb(root, bend, 0.24, BARK, G_CYL8),
        limb(bend, crook, 0.2, BARK, G_CYL8),
        limb(crook, tip, 0.15, BARK, G_CYL8),
        ...tines.map(([from, to]) => limb(from, to, 0.13, BARK)),
        ...[root, bend, crook].map(([x, y, z], i) =>
          part(G_SPH, BARK, { x, y, z, sx: 0.28 - i * 0.03, sy: 0.28 - i * 0.03, sz: 0.28 - i * 0.03 }),
        ),
        part(G_OCT, MOSS, { x: -0.5, y: 0.9, z: side * 0.66, rz: 0.7, sx: 0.4, sy: 0.1, sz: 0.24 }),
        part(G_OCT, MOSS, { x: 0.1, y: 1.2, z: side * 0.76, rz: -0.6, sx: 0.4, sy: 0.1, sz: 0.24 }),
      ];
      const blooms = [
        [0.18, 2.1, 1.12, 0.46],
        ...tines.map(([, [x, y, z]], i) => [x, y, Math.abs(z), 0.4 - (i % 2) * 0.05]),
        [-0.22, 1.42, 1.05, 0.3],
      ];
      for (const [x, y, z, r] of blooms)
        branch.push(part(G_SPH, PINK, { x, y, z: side * z, sx: r, sy: r * 0.8, sz: r }));
      antler.add(new MeshNode(mergeGeometries(branch), bodyMat));
      antler.add(
        new MeshNode(
          mergeGeometries(
            blooms.map(([x, y, z, r]) =>
              part(G_OCT, 0xffffff, { x, y: y + r * 0.32, z: side * z, sx: r * 0.4, sy: r * 0.3, sz: r * 0.4 }),
            ),
          ),
          glowMat,
        ),
      );
      group.add(antler);
      return antler;
    };
    pose.armL = makeAntler(-1);
    pose.armR = makeAntler(1);

    // Gentle glowing eyes
    addFace({ x: 2.6, y: 4.22, z: 0.3, s: 0.2 });

    // Phase 2 overdrive: the mossy back bursts into a glowing ridge of full blossoms.
    phase2.position.set(-0.2, 3.3, 0);
    phase2.add(
      new MeshNode(
        mergeGeometries(
          [-2, -1, 0, 1, 2].flatMap((i) => [
            part(G_SPH, 0xffffff, {
              x: i * 0.62,
              y: 0.24 + (2 - Math.abs(i)) * 0.1,
              z: (i % 2) * 0.3 - 0.15,
              sx: 0.5 - Math.abs(i) * 0.04,
              sy: 0.34,
              sz: 0.5 - Math.abs(i) * 0.04,
            }),
            part(G_OCT, 0xffffff, { x: i * 0.62, y: 0.6 + (2 - Math.abs(i)) * 0.1, sx: 0.16, sy: 0.3, sz: 0.16 }),
          ]),
        ),
        overdriveMat,
      ),
    );
  } else if (type === "mossQueen") {
    // MOSS BOG — Velvet Toadstool Brood-Empress (articulated 6 skittering legs + throbbing brood sac + sculpted crown)
    const capSpots = [
      [-1.34, -0.02, 2.7, 0.4],
      [-0.79, 0.79, 2.73, 0.34],
      [-0.5, -0.96, 2.73, 0.26],
      [0.26, 0.93, 2.71, 0.26],
      [0.58, -0.65, 2.71, 0.42],
      [1.01, 0.17, 2.67, 0.29],
      [0.04, 1.33, 2.6, 0.32],
    ];
    const hull = mergeGeometries([
      part(G_DOME, 0x6fb878, { x: 0.96, y: 0.94, sx: 1.56, sy: 1.08, sz: 1.66 }),
      part(G_CONE6, BRASS, { x: 1.56, y: 1.96, z: -0.44, rz: -0.62, sx: 0.14, sy: 0.72, sz: 0.14 }),
      part(G_CONE6, BRASS, { x: 1.56, y: 1.96, z: 0.44, rz: -0.62, sx: 0.14, sy: 0.72, sz: 0.14 }),
      part(sculptedCap(2.02, 0.42, 319), 0xd59870, { x: -0.31, y: 1.7, sx: 1.09, sz: 0.89 }),
      part(sculptedCap(2.04, 1.16, 313), 0xa85a3a, { x: -0.29, y: 1.84, sx: 1.1, sz: 0.94 }),
      part(sculptedCap(0.71, 0.55, 325), 0xba9477, { x: -1.59, y: 2.11, z: -1.18 }),
      part(sculptedCap(0.76, 0.5, 331), 0xc89268, { x: -1.43, y: 2.04, z: 1.31 }),
      ...capSpots.map(([x, z, y, w], i) =>
        part(G_DOME, i % 2 ? 0xe9dcc0 : 0xd8c49a, { x, y, z, sx: w, sy: 0.12, sz: w * 0.86 }),
      ),
    ]);
    group.add(new MeshNode(hull, bodyMat));

    // Articulated throbbing abdomen brood sac (heaves on eggs / summon / plague)
    const abdomen = new Node();
    abdomen.position.set(-1.15, 1.18, 0);
    abdomen.add(
      new MeshNode(
        mergeGeometries([
          part(G_BUG, 0x8a6048, { x: -1.18, y: 0, rz: -Math.PI / 2, sx: 1.72, sy: 2.62, sz: 2.26 }),
          part(G_TOR_SM, BRASS, { x: 0.25, y: 0.08, ry: Math.PI / 2, sx: 1.65, sy: 1.65, sz: 1.65 }),
        ]),
        bodyMat,
      ),
    );
    abdomen.add(
      new MeshNode(
        mergeGeometries([
          part(G_SPH, 0xffffff, { x: 0.17, y: 0.18, z: -0.84, sx: 0.7, sy: 0.58, sz: 0.7 }),
          part(G_SPH, 0xffffff, { x: 0.17, y: 0.18, z: 0.84, sx: 0.7, sy: 0.58, sz: 0.7 }),
        ]),
        glowMat,
      ),
    );
    group.add(abdomen);
    pose.abdomen = abdomen;

    // Separate 6 articulated chitinous legs for tripod skitter gait in updatePose
    pose.legs = [];
    for (const s of [-1, 1]) {
      for (const [idx, lx] of [-0.78, 0.06, 0.82].entries()) {
        const leg = new Node();
        leg.position.set(lx, 0.96, s * 1.06);
        leg.add(
          new MeshNode(
            mergeGeometries([
              part(G_OCT, 0xa88058, { y: -0.12, z: s * 0.52, rx: s * 1.17, sx: 0.43, sy: 1.45, sz: 0.42 }),
              part(G_CONE6, 0x7a583e, {
                x: 0.1,
                y: -0.5,
                z: s * 0.86,
                rx: -s * 0.4,
                rz: Math.PI - 0.2,
                sx: 0.38,
                sy: 1.2,
                sz: 0.34,
              }),
            ]),
            bodyMat,
          ),
        );
        group.add(leg);
        pose.legs.push({ node: leg, side: s, idx });
      }
    }

    const makeJaw = (side) => {
      const jaw = new Node();
      jaw.position.set(1.58, 1.16, side * 0.48);
      jaw.add(
        new MeshNode(
          mergeGeometries([
            part(G_CONE6, 0x6ab488, { x: 0.38, rz: -1.24, sx: 0.3, sy: 0.86, sz: 0.3 }),
            part(G_OCT, BRASS, { x: 0.1, sx: 0.24, sy: 0.24, sz: 0.24 }),
          ]),
          bodyMat,
        ),
      );
      group.add(jaw);
      return jaw;
    };
    pose.jawL = makeJaw(-1);
    pose.jawR = makeJaw(1);

    const glowGeo = mergeGeometries([
      part(G_SPH, 0xffffff, { x: 1.76, y: 1.54, z: -0.42, sx: 0.36, sy: 0.3, sz: 0.36 }),
      part(G_SPH, 0xffffff, { x: 1.76, y: 1.54, z: 0.42, sx: 0.36, sy: 0.3, sz: 0.36 }),
      ...Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TAU + 0.3;
        return part(G_OCT, 0xffffff, {
          x: -0.22 + Math.cos(a) * 1.06,
          y: 2.54,
          z: Math.sin(a) * 1.06,
          sx: 0.3,
          sy: 0.15,
          sz: 0.3,
        });
      }),
    ]);
    group.add(new MeshNode(glowGeo, glowMat));

    const crownMat = worldMaterial({
      vertexColors: true,
      surface: "crystal",
      emissive: 0x1e7850,
      emissiveIntensity: 0.68,
      transparent: false,
      opacity: 1,
    });
    mats.push(crownMat);
    fadeMats.push(crownMat);
    const crown = new Node();
    crown.position.set(-0.22, 3.05, 0);
    crown.add(
      new MeshNode(
        mergeGeometries([
          part(sculptedCap(0.92, 0.56, 353), 0x80f4bc, { y: 0.12 }),
          part(sculptedCrystal(0.56, 1.38, 0.56, 359), 0xffffff, { y: 0.25 }),
          ...Array.from({ length: 5 }, (_, i) => {
            const a = (i / 5) * TAU;
            return part(sculptedCrystal(0.24, 0.68, 0.24, 361 + i), 0xb8ffe0, {
              x: Math.cos(a) * 0.78,
              y: -0.04,
              z: Math.sin(a) * 0.78,
              ry: -a,
              rz: -0.32,
            });
          }),
        ]),
        crownMat,
      ),
    );
    group.add(crown);
    spin.push({ m: crown, ax: "y", v: 1.45 });

    // Spore fronds open over the back like gills.
    phase2.position.set(-0.75, 2.04, 0);
    phase2.add(
      new MeshNode(
        mergeGeometries(
          [-2, -1, 0, 1, 2].map((i) =>
            part(G_OCT, 0xffffff, {
              x: -0.97 + Math.abs(i) * 0.13,
              y: 0.7,
              z: i * 0.83,
              rx: i * 0.46,
              rz: 0.75,
              sx: 0.2,
              sy: 1.6 - Math.abs(i) * 0.19,
              sz: 0.4,
            }),
          ),
        ),
        overdriveMat,
      ),
    );
  } else if (type === "iceCrystal") {
    // Glacial spires suspend a crystal above an engraved, silver-blue plinth.
    const silver = 0xa2c2d0;
    const iceMat = worldMaterial({
      surface: "ice",
      vertexColors: true,
      biomeSkin: true,
    });
    mats.push(iceMat);
    fadeMats.push(iceMat);
    const coreCrystal = mergeGeometries([
      part(G_CYL6, 0x315675, { y: 0.58, sx: 2.17, sy: 0.55, sz: 2.17 }),
      part(G_CYL6, silver, { y: 0.91, sx: 1.97, sy: 0.19, sz: 1.97 }),
      part(sculptedCrystal(1.68, 3.94, 1.66, 411), 0x256b9d, { x: -0.14, y: 0.92, rz: -0.19 }),
      part(sculptedCrystal(1.16, 2.82, 1.16, 417), 0x1e5c92, { x: -0.47, y: 0.86, z: 0.42, rx: 0.1, rz: 0.15 }),
      part(sculptedCrystal(0.82, 2.5, 0.9, 418), 0x9fd3e6, { x: 0.92, y: 1.0, z: -0.86, rx: -0.34, rz: -0.46 }),
    ]);
    group.add(new MeshNode(coreCrystal, iceMat));

    const makeWing = (side) => {
      const wNode = new Node();
      wNode.position.set(0, 2.25, side * 1.35);
      wNode.add(
        new MeshNode(
          mergeGeometries([
            part(sculptedCrystal(0.78, 2.5, 0.74, side > 0 ? 441 : 442), 0x58b0df, {
              y: -0.45,
              z: side * 0.58,
              rx: side * 0.69,
            }),
            part(sculptedCrystal(0.47, 1.66, 0.54, side > 0 ? 443 : 444), 0xa5d9ea, {
              y: -0.3,
              z: side * 0.74,
              rx: side * 0.33,
              rz: 0.28,
            }),
            part(G_OCT, silver, { y: -0.23, z: side * 0.31, sx: 0.76, sy: 0.61, sz: 0.68 }),
          ]),
          iceMat,
        ),
      );
      group.add(wNode);
      return wNode;
    };
    pose.wingL = makeWing(-1);
    pose.wingR = makeWing(1);

    const ringA = new Node();
    ringA.position.set(0, 2.0, 0);
    const ringAGeo = mergeGeometries(
      Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * TAU;
        return part(sculptedCrystal(0.58, 1.62, 0.58, 420 + i), i % 2 ? 0x205c90 : 0x4098cc, {
          x: Math.cos(a) * 1.98,
          y: -0.99,
          z: Math.sin(a) * 1.98,
          ry: a,
          rz: 0.28,
        });
      }),
    );
    ringA.add(new MeshNode(ringAGeo, bodyMat));
    group.add(ringA);
    spin.push({ m: ringA, ax: "y", v: 1.15 });

    addMesh(group, torus(1.07, 0.055, 5, 18), glowMat, { y: 0.92, rx: Math.PI / 2 });
    // Glowing heart shard set into the plinth at the foot of the main spire.
    addMesh(group, octahedron(0.38), glowMat, { x: 1.18, y: 1.32, z: 0.42, rz: -0.3, sx: 0.5, sy: 1.25, sz: 0.62 });

    // The mountain looks back: two cold eyes under a heavy ice brow
    addFace({ x: 0.7, y: 2.62, z: 0.33, s: 0.34, socket: 1.5 });
    group.add(
      new MeshNode(
        mergeGeometries(
          [-1, 1].map((side) =>
            part(G_BEV, 0xd8f0f8, { x: 0.86, y: 2.95, z: side * 0.35, rx: side * -0.38, sx: 0.36, sy: 0.17, sz: 0.66 }),
          ),
        ),
        iceMat,
      ),
    );

    // Detached frost lances fan out around the glacier.
    phase2.position.y = 2.08;
    phase2.add(
      new MeshNode(
        mergeGeometries(
          Array.from({ length: 5 }, (_, i) => {
            const a = (i * TAU) / 5 + 0.35;
            return part(G_OCT, 0xffffff, {
              x: Math.cos(a) * 2.42,
              z: Math.sin(a) * 2.42,
              y: 0.52,
              ry: -a,
              rz: -0.61,
              sx: 0.4,
              sy: 2.18 - (i % 2) * 0.45,
              sz: 0.4,
            });
          }),
        ),
        overdriveMat,
      ),
    );
  } else if (type === "starHeart") {
    // STAR HALL — Rift Astrolabe Sovereign (synchronized bobbing plinth + sanctuary pylons + astral rings)
    const coreBody = new Node();
    coreBody.position.set(0, 2.4, 0);
    const plinth = mergeGeometries([
      part(G_CONE6, 0x6a5ab8, { y: -1.16, rx: Math.PI, sx: 1.18, sy: 0.95, sz: 1.18 }),
      part(G_TOR_SM, BRASS, { y: -0.76, rx: Math.PI / 2, sx: 1.24, sy: 1.24, sz: 1.24 }),
      ...Array.from({ length: 4 }, (_, i) => {
        const a = (i / 4) * TAU + Math.PI / 4;
        return part(G_OCT, BRASS, {
          x: Math.cos(a) * 1.34,
          y: 0,
          z: Math.sin(a) * 1.34,
          sx: 0.36,
          sy: 0.88,
          sz: 0.36,
        });
      }),
    ]);
    coreBody.add(new MeshNode(plinth, bodyMat));
    group.add(coreBody);
    pose.coreBody = coreBody;

    // One great watching eye in front of the heart
    coreBody.add(
      new MeshNode(
        mergeGeometries([
          part(G_SPH, SOCKET, { x: 0.78, y: 0.05, sx: 0.74, sy: 1.0, sz: 1.06 }),
          part(G_SPH, SOCKET, { x: 1.24, y: 0.05, sx: 0.16, sy: 0.44, sz: 0.24 }),
        ]),
        bodyMat,
      ),
    );
    coreBody.add(new MeshNode(part(G_SPH, 0xffffff, { x: 0.92, y: 0.05, sx: 0.66, sy: 0.72, sz: 0.8 }), glowMat));

    const pylonRing = new Node();
    pylonRing.position.set(0, 0, 0);
    pylonRing.add(
      new MeshNode(
        mergeGeometries(
          Array.from({ length: 4 }, (_, i) => {
            const a = (i / 4) * TAU;
            return part(sculptedCrystal(0.78, 2.35, 0.78, 510 + i), 0xb8b0ec, {
              x: Math.cos(a) * 1.72,
              y: 0.92,
              z: Math.sin(a) * 1.72,
              ry: a,
            });
          }),
        ),
        bodyMat,
      ),
    );
    group.add(pylonRing);
    pose.pylons = pylonRing;

    // The fallen star's heart: a real heart in warm gold, so it burns against the violet hall. It beats in updatePose.
    const heartMat = worldMaterial({
      color: 0xffcc70,
      surface: "crystal",
      emissive: 0x8a5210,
      emissiveIntensity: 0.6,
      transparent: false,
      opacity: 1,
    });
    mats.push(heartMat);
    fadeMats.push(heartMat);
    const heart = new MeshNode(
      mergeGeometries([
        ...[-1, 1].map((side) =>
          part(G_SPH, 0xffffff, { y: 0.52, z: side * 0.56, rx: side * 0.5, sx: 1.3, sy: 1.75, sz: 1.42 }),
        ),
        part(G_CONE6, 0xffffff, { y: -0.7, rx: Math.PI, sx: 1.24, sy: 1.9, sz: 2.22 }),
      ]),
      heartMat,
    );
    coreBody.add(heart);
    pose.heart = heart;

    const r1 = addMesh(group, torus(1.46, 0.066, 5, 24), glowMat, { y: 2.4, rx: 0.55 });
    const r2Mat = worldMaterial({ vertexColors: true, surface: "metal" });
    mats.push(r2Mat);
    fadeMats.push(r2Mat);
    const r2 = new Node();
    r2.position.set(0, 2.4, 0);
    r2.rotation.z = 0.85;
    r2.add(
      new MeshNode(
        mergeGeometries([
          part(torus(2.4, 0.115, 5, 24), 0xe8dcff, {}),
          ...Array.from({ length: 12 }, (_, i) => {
            const a = (i / 12) * TAU;
            const major = i % 3 === 0;
            return part(G_OCT, major ? 0xffe0a0 : 0xa89ce0, {
              x: Math.cos(a) * 2.4,
              y: Math.sin(a) * 2.4,
              rz: a,
              sx: major ? 0.55 : 0.38,
              sy: major ? 0.38 : 0.13,
              sz: 0.31,
            });
          }),
        ]),
        r2Mat,
      ),
    );
    group.add(r2);
    const r3 = addMesh(group, part(torus(2.8, 0.057, 5, 24), COPPER, {}), r2Mat, { y: 2.4, rx: -0.68 });
    spin.push({ m: r1, ax: "y", v: 1.55 }, { m: r2, ax: "x", v: -1.1 }, { m: r3, ax: "z", v: 0.92 });

    // Phase 2/3 Overdrive: Outer sovereign star-halo & zenith crystal spire (bobs with coreBody)
    phase2.add(
      new MeshNode(
        mergeGeometries([
          part(torus(3.32, 0.07, 5, 26), 0xffffff, { y: 2.4, rx: Math.PI / 2 }),
          part(G_OCT, 0xffffff, { y: 4.35, sx: 0.55, sy: 0.95, sz: 0.55 }),
        ]),
        overdriveMat,
      ),
    );
  } else if (type === "emberKing") {
    // The Ember King: a crowned furnace giant. His barrel belly is the firebox, two chimneys ride his shoulders,
    // a beard of live flame hangs under burning eyes, and he carries a bellows cannon and a forge hammer.
    const iron = 0x6c6470;
    const slag = 0x4c4450;
    const COPPER = 0xc87c44;
    const GOLD = 0xffc848;
    const metal = worldMaterial({ surface: "metal", vertexColors: true, biomeSkin: true });
    mats.push(metal);
    fadeMats.push(metal);

    group.add(
      new MeshNode(
        mergeGeometries([
          part(G_POT, slag, { x: -0.16, y: 0.72, sx: 2.9, sy: 2.6, sz: 3.1 }),
          part(G_SPH, slag, { x: -0.1, y: 2.75, sx: 2.2, sy: 1.2, sz: 3.1 }),
          // Heavy red mantle down his back
          part(G_BEV, 0xa8322c, { x: -1.36, y: 1.9, rz: -0.16, sx: 0.24, sy: 2.7, sz: 2.5 }),
          part(G_BEV, 0xf0e4d0, { x: -0.86, y: 3.12, rz: -0.3, sx: 0.62, sy: 0.4, sz: 2.6 }),
        ]),
        bodyMat,
      ),
    );

    const stacks = [
      { x: -0.42, z: -1.36, y: 3.5, h: 1.5, w: 0.66 },
      { x: -0.42, z: 1.36, y: 3.32, h: 1.14, w: 0.56 },
    ];
    const shell = [
      part(G_TOR_SM, COPPER, { x: -0.16, y: 1.02, rx: Math.PI / 2, sx: 2.72, sy: 2.92, sz: 1.5 }),
      part(G_TOR_SM, COPPER, { x: -0.14, y: 2.44, rx: Math.PI / 2, sx: 2.7, sy: 2.9, sz: 1.5 }),
      ...[-1, 1].map((side) => part(G_SPH, iron, { x: -0.1, y: 2.86, z: side * 1.42, sx: 1.3, sy: 0.96, sz: 1.06 })),
      // Beard of flame
      ...[-2, -1, 0, 1, 2].map((i) =>
        part(G_CONE6, i % 2 ? 0xffa83c : 0xff6a1e, {
          x: 1.02 - Math.abs(i) * 0.1,
          y: 3.12 + Math.abs(i) * 0.1,
          z: i * 0.25,
          rx: Math.PI,
          rz: 0.2,
          sx: 0.4,
          sy: 1.06 - Math.abs(i) * 0.17,
          sz: 0.38,
        }),
      ),
      // Head, brow and crown
      part(G_SPH, iron, { x: 0.42, y: 3.72, sx: 1.44, sy: 1.36, sz: 1.5 }),
      part(G_BEV, slag, { x: 1.0, y: 4.02, rz: -0.24, sx: 0.44, sy: 0.24, sz: 1.24 }),
      part(G_SPH, COPPER, { x: 1.16, y: 3.6, sx: 0.36, sy: 0.4, sz: 0.36 }),
      part(G_CYL8, GOLD, { x: 0.34, y: 4.42, rz: -0.08, sx: 1.42, sy: 0.4, sz: 1.42 }),
      ...Array.from({ length: 8 }, (_, i) => {
        const angle = (i / 8) * TAU;
        return part(G_CONE6, GOLD, {
          x: 0.36 + Math.cos(angle) * 0.6,
          y: 4.84,
          z: Math.sin(angle) * 0.6,
          sx: 0.36,
          sy: i % 2 ? 0.56 : 0.86,
          sz: 0.36,
        });
      }),
    ];
    // Recessed firebox in the belly: a round glowing hearth behind forged bars and a copper door ring.
    const heat = [part(G_SPH, 0xff9a3c, { x: 0.98, y: 1.72, sx: 0.7, sy: 1.14, sz: 1.56 })];
    shell.push(part(G_TOR_SM, COPPER, { x: 1.14, y: 1.72, ry: Math.PI / 2, sx: 1.6, sy: 1.26, sz: 1.3 }));
    for (const z of [-0.5, -0.17, 0.17, 0.5])
      shell.push(part(G_CYL6, 0x2a2124, { x: 1.36, y: 1.72, z, sx: 0.11, sy: 1.16 - Math.abs(z) * 0.5, sz: 0.11 }));
    for (const { x, y, z, h, w } of stacks) {
      const top = y + h * 0.5;
      shell.push(
        part(G_CYL8, iron, { x, y, z, sx: w, sy: h, sz: w }),
        part(G_CYL8, COPPER, { x, y: top - 0.13, z, sx: w * 1.25, sy: 0.28, sz: w * 1.25 }),
        part(G_TOR_SM, iron, { x, y: top + 0.03, z, rx: Math.PI / 2, sx: w, sy: w, sz: w }),
      );
      heat.push(part(G_CYL8, 0xffffff, { x, y: top + 0.01, z, sx: w * 0.7, sy: 0.04, sz: w * 0.7 }));
    }
    group.add(new MeshNode(mergeGeometries(shell), metal));
    group.add(new MeshNode(mergeGeometries(heat), glowMat));
    addFace({ x: 1.02, y: 3.82, z: 0.32, s: 0.26, socket: 1.4 });

    const exhaust = new Node();
    exhaust.position.set(stacks[0].x, stacks[0].y + stacks[0].h * 0.5 + 0.1, stacks[0].z);
    group.add(exhaust);
    pose.exhaust = exhaust;

    const makeEmberKingLeg = (side) => {
      const leg = new Node();
      leg.position.set(-0.15, 0.85, side * 0.98);
      leg.add(
        new MeshNode(
          mergeGeometries([
            part(G_CYL8, iron, { y: -0.32, sx: 0.69, sy: 0.7, sz: 0.69 }),
            part(G_CYL8, COPPER, { y: -0.39, sx: 0.82, sy: 0.16, sz: 0.82 }),
            part(G_BEV, iron, { x: 0.15, y: -0.69, sx: 1.48, sy: 0.32, sz: 1.04 }),
            part(G_BEV, 0x87615c, { x: 0.68, y: -0.68, sx: 0.44, sy: 0.22, sz: 0.98 }),
          ]),
          metal,
        ),
      );
      group.add(leg);
      return leg;
    };
    pose.legL = makeEmberKingLeg(-1);
    pose.legR = makeEmberKingLeg(1);

    // Low bellows and an offset, long-nosed anvil give the two attack arms different silhouettes.
    const armL = new Node();
    armL.position.set(0.25, 2.3, -1.86);
    armL.add(
      new MeshNode(
        mergeGeometries([
          part(G_CYL8, COPPER, { rz: -Math.PI / 2, sx: 0.75, sy: 0.55, sz: 0.75 }),
          part(G_BELL, iron, { x: 0.3, y: -0.18, rz: -Math.PI / 2, sx: 1.06, sy: 1.33, sz: 1.03 }),
          part(G_TOR_SM, COPPER, { x: 1.53, y: -0.18, ry: Math.PI / 2, sx: 0.95, sy: 0.95, sz: 0.95 }),
        ]),
        metal,
      ),
    );
    armL.add(
      new MeshNode(
        part(G_CYL8, 0xffffff, { x: 1.58, y: -0.18, rz: Math.PI / 2, sx: 0.55, sy: 0.08, sz: 0.55 }),
        glowMat,
      ),
    );
    group.add(armL);
    pose.armL = armL;

    const armR = new Node();
    armR.position.set(0.24, 2.3, 1.9);
    armR.add(
      new MeshNode(
        mergeGeometries([
          part(G_CYL8, COPPER, { rz: -Math.PI / 2, sx: 0.77, sy: 0.58, sz: 0.77 }),
          part(G_BEV, iron, { x: 0.75, sx: 1.48, sy: 0.64, sz: 0.67 }),
          // Drop hammer: a thick haft carrying a forged drum head with bronze bands and a squared striking face.
          part(G_CYL8, 0x8a5a3c, { x: 1.55, y: 0.5, rz: -0.22, sx: 0.3, sy: 1.5, sz: 0.3 }),
          part(G_CYL8, 0x7c7482, { x: 1.78, y: 1.18, rx: Math.PI / 2, sx: 0.98, sy: 1.5, sz: 0.98 }),
          part(G_CYL8, COPPER, { x: 1.78, y: 1.18, z: -0.58, rx: Math.PI / 2, sx: 1.06, sy: 0.14, sz: 1.06 }),
          part(G_CYL8, COPPER, { x: 1.78, y: 1.18, z: 0.58, rx: Math.PI / 2, sx: 1.06, sy: 0.14, sz: 1.06 }),
          part(G_BEV, 0x968e9c, { x: 1.78, y: 0.66, sx: 0.86, sy: 0.18, sz: 1.36 }),
        ]),
        metal,
      ),
    );
    // Hot striking face: a thin glowing seam under the hammer head.
    armR.add(new MeshNode(part(G_BEV, 0xffffff, { x: 1.78, y: 0.55, sx: 0.66, sy: 0.05, sz: 1.12 }), glowMat));
    group.add(armR);
    pose.armR = armR;

    // Overdrive lights a crest of cinders above the two exhaust outlets.
    phase2.scale.setScalar(1);
    for (const { x, y, z, h, w } of stacks) {
      const plumes = [-1, 0, 1].map((i) =>
        part(G_OCT, 0xffffff, {
          x: i * w * 0.21,
          y: i ? 0.38 : 0.56,
          rz: -i * 0.36,
          sx: w * 0.32,
          sy: i ? 0.68 : 1.15,
          sz: w * 0.44,
        }),
      );
      addMesh(phase2, mergeGeometries(plumes), overdriveMat, { x, y: y + h * 0.5, z, sy: 0.001 });
    }
  } else {
    // Glass-scaled serpent: teal hide that stands clear of the sand, a cream belly, gold brow, a long horned head
    // with a frill of sunglass, and an articulated seven-segment tail.
    const SCALE = 0x2f8f8c,
      SCALE_LIGHT = 0x54bcae,
      UNDER = 0xf6e2ac;
    const head = mergeGeometries([
      part(G_SPH, SCALE, { x: 0.1, y: 1.1, sx: 1.9, sy: 1.5, sz: 1.6 }),
      part(G_SPH, UNDER, { x: 0.3, y: 0.78, sx: 1.7, sy: 0.9, sz: 1.24 }),
      // Skull, long muzzle and lower jaw
      part(G_SPH, SCALE_LIGHT, { x: 1.0, y: 1.56, sx: 1.5, sy: 1.12, sz: 1.34 }),
      part(G_SPH, SCALE_LIGHT, { x: 1.86, y: 1.32, rz: -0.16, sx: 1.4, sy: 0.62, sz: 0.86 }),
      part(G_SPH, UNDER, { x: 1.62, y: 0.98, rz: -0.06, sx: 1.36, sy: 0.34, sz: 0.74 }),
      part(G_BEV, BRASS, { x: 1.2, y: 2.06, rz: -0.3, sx: 0.8, sy: 0.18, sz: 0.62 }),
      ...[-1, 1].flatMap((side) => [
        part(G_CONE6, SCALE, { x: 2.38, y: 1.6, z: side * 0.2, rz: 0.3, sx: 0.2, sy: 0.32, sz: 0.2 }),
        // Two-piece horns sweeping back
        limb([0.8, 1.9, side * 0.42], [0.1, 2.62, side * 0.78], 0.36, IVORY, G_CYL8),
        limb([0.1, 2.62, side * 0.78], [-0.72, 2.9, side * 0.92], 0.28, IVORY, G_CONE6),
        part(G_SPH, IVORY, { x: 0.1, y: 2.62, z: side * 0.78, sx: 0.36, sy: 0.36, sz: 0.36 }),
        ...[0, 1, 2].map((i) =>
          part(G_CONE6, CREAM, {
            x: 2.32 - i * 0.3,
            y: 1.08,
            z: side * (0.26 + i * 0.05),
            rx: Math.PI,
            sx: 0.13,
            sy: 0.3,
            sz: 0.13,
          }),
        ),
        // Sunglass frill
        part(sculptedCrystal(0.66, 1.7, 0.4, 701 + side), 0x64e0cc, {
          x: 0.1,
          y: 1.3,
          z: side * 0.72,
          rx: side * 0.72,
          rz: 0.3,
        }),
        part(sculptedCrystal(0.5, 1.2, 0.34, 705 + side), 0xa8f4e0, {
          x: 0.3,
          y: 0.9,
          z: side * 0.8,
          rx: side * 1.15,
          rz: 0.2,
        }),
      ]),
      part(sculptedCrystal(0.5, 1.2, 0.5, 703), 0x64e0cc, { x: 0.34, y: 1.9, rz: 0.42 }),
    ]);
    group.add(new MeshNode(head, bodyMat));
    addFace({ x: 1.46, y: 1.84, z: 0.46, s: 0.34 });

    const makeWyrmJaw = (side) => {
      const jaw = new Node();
      jaw.position.set(1.5, 0.98, side * 0.5);
      jaw.add(new MeshNode(part(G_CONE6, BRASS, { x: 0.28, rz: -1.35, sx: 0.28, sy: 0.74, sz: 0.28 }), bodyMat));
      group.add(jaw);
      return jaw;
    };
    pose.jawL = makeWyrmJaw(-1);
    pose.jawR = makeWyrmJaw(1);

    const tail = [];
    for (let i = 1; i <= 7; i++) {
      const sc = 1 - i * 0.105;
      const seg = new Node();
      seg.position.set(-i * 0.88, 0.92 - i * 0.05, 0);
      const segParts = [
        part(G_DOME, i % 2 ? SCALE_LIGHT : SCALE, {
          x: 0.05,
          y: -0.4 * sc,
          sx: 0.98 + 0.26 * sc,
          sy: 0.96 * sc,
          sz: 1.34 * sc,
        }),
        part(G_BEV, BRASS, { x: 0.23, y: 0.12 * sc, sx: 0.17, sy: 0.23 * sc, sz: 1.13 * sc }),
        part(sculptedCrystal(0.46 * sc, 1.18 * sc, 0.46 * sc, 710 + i), 0x64e0cc, { y: 0.38 * sc }),
      ];
      if (i <= 4) {
        for (const side of [-1, 1]) {
          segParts.push(
            part(sculptedCrystal(0.36 * sc, 0.8 * sc, 0.36 * sc, 720 + i * side), 0xa8f4e0, {
              x: 0.12,
              y: 0.15 * sc,
              z: side * 0.35 * sc,
              rx: side * 0.72,
              rz: 0.38,
            }),
          );
        }
      }
      if (i === 7) {
        segParts.push(part(G_OCT, BRASS, { x: -0.55, y: 0.18, sx: 0.74, sy: 0.22, sz: 0.58 }));
      }
      seg.add(new MeshNode(mergeGeometries(segParts), bodyMat));
      seg.add(
        new MeshNode(part(G_OCT, 0xffffff, { y: 0.76 * sc, sx: 0.26 * sc, sy: 0.34 * sc, sz: 0.26 * sc }), glowMat),
      );
      group.add(seg);
      tail.push({ m: seg, z: 0, i, baseX: -i * 0.88, baseY: 0.92 - i * 0.05 });
    }
    group.userData.tail = tail;

    // A fan of glass scales unfolds along the dragon's neck in overdrive.
    phase2.position.set(-0.4, 1.6, 0);
    phase2.add(
      new MeshNode(
        mergeGeometries(
          [-2, -1, 0, 1, 2].map((i) =>
            part(G_OCT, 0xffffff, {
              x: -0.1 - Math.abs(i) * 0.22,
              y: 0.74 - Math.abs(i) * 0.19,
              z: i * 0.57,
              rx: i * 0.46,
              rz: 0.49,
              sx: 0.35,
              sy: 1.55 - Math.abs(i) * 0.25,
              sz: 0.26,
            }),
          ),
        ),
        overdriveMat,
      ),
    );
  }

  fadeMats.push(overdriveMat);
  group.userData.fadeMats = fadeMats;

  const restPose = [];
  group.traverse((node) => {
    restPose.push({
      node,
      position: node.position.clone(),
      rotation: { ...node.rotation },
      scale: node.scale.clone(),
    });
  });

  return {
    group,
    emissions: mats.map((mat) => ({ mat, idle: mat.emissive.clone() })),
    glowMat,
    overdriveMat,
    phase2,
    pose,
    spin,
    p2Scale: 0,
    resetPose() {
      this.p2Scale = 0;
      phase2.visible = false;
      for (const { node, position, rotation, scale } of restPose) {
        node.position.copy(position);
        node.rotation.copy(rotation);
        node.scale.copy(scale);
      }
    },
    updatePose(boss, time, dt) {
      const k = dampFactor(10, dt);
      const st = boss.st || "walk";
      const winding =
        st !== "walk" &&
        (st === "charge"
          ? !(boss.t2 > 0) || boss.sub === 0
          : boss.t < (st === "ring" && pose.exhaust ? 0.95 : (attackWindup[st] ?? 0.45)));
      const active = st !== "walk" && !winding;
      const walking = st === "walk";
      const rushing = st === "charge" && boss.sub === 1;

      // Visible Phase 2 / Overdrive progression
      const inPhase2 = boss.enraged || boss.phaseN >= 2;
      const targetP2 = inPhase2 ? 1 : 0;
      this.p2Scale += (targetP2 - this.p2Scale) * dampFactor(6, dt);
      if (this.p2Scale > 0.02) {
        phase2.visible = true;
        const expansion = this.p2Scale * (1 + Math.sin(time * 5.2) * 0.04);
        if (pose.exhaust) {
          for (const plume of phase2.children) plume.scale.y = expansion;
        } else {
          phase2.scale.setScalar(expansion);
        }
      } else {
        phase2.visible = false;
      }

      // Synchronized floating bob for Star Heart plinth + Phase 2 halo
      if (pose.coreBody) {
        const bobY = Math.sin(time * 1.5) * 0.15;
        pose.coreBody.position.y = 2.4 + bobY;
        phase2.position.y = bobY;
        // two quick beats and a rest, faster once it is enraged
        const beat = (time * (inPhase2 ? 1.6 : 1.05)) % 1;
        const thump = Math.exp(-((beat - 0.12) ** 2) / 0.004) + 0.6 * Math.exp(-((beat - 0.36) ** 2) / 0.006);
        pose.heart.scale.setScalar(1 + thump * 0.09);
      }

      if (pose.casting) {
        const swing = st === "petalVolley" && active ? 0.28 : winding ? 0.12 : 0.045;
        pose.casting.rotation.x = Math.sin(time * (active ? 9 : 3.4)) * swing;
        pose.casting.rotation.z += ((rushing ? -0.22 : 0) - pose.casting.rotation.z) * k;
      }

      // Brood-Empress abdomen heave & pulse on eggs / summon / plague
      if (pose.abdomen) {
        const spawning = st === "eggs" || st === "summon" || st === "plague" || st === "burst";
        const swell = spawning
          ? 1 + Math.sin(time * (winding ? 10 : 16)) * (winding ? 0.11 : 0.16)
          : 1 + Math.sin(time * 2.8) * 0.035;
        pose.abdomen.scale.set(swell, 1 / Math.sqrt(swell), swell);
        pose.abdomen.rotation.z = spawning ? (winding ? 0.16 : -0.1) : Math.sin(time * 2.2) * 0.04;
      }

      // Articulated walking strides (Blossom Stag on four legs, Ember King on two)
      if (pose.legL && pose.legR) {
        const strideFreq = rushing ? 13.5 : 6.2;
        const strideAmp = rushing ? 0.54 : walking ? 0.36 : 0;
        const targetLegL = strideAmp ? Math.sin(time * strideFreq) * strideAmp : winding ? -0.18 : 0.12;
        const targetLegR = strideAmp ? -targetLegL : winding ? 0.18 : -0.12;
        pose.legL.rotation.z += (targetLegL - pose.legL.rotation.z) * k;
        pose.legR.rotation.z += (targetLegR - pose.legR.rotation.z) * k;
        // Quadrupeds (Blossom Stag): hind legs move diagonally opposite the front pair.
        if (pose.hindL && pose.hindR) {
          pose.hindL.rotation.z += (targetLegR - pose.hindL.rotation.z) * k;
          pose.hindR.rotation.z += (targetLegL - pose.hindR.rotation.z) * k;
        }
      }

      // 6-legged tripod skitter gait for Brood-Empress Queen
      if (pose.legs) {
        const freq = walking ? 7.2 : 11.0;
        const amp = walking ? 0.32 : winding ? 0.12 : 0.24;
        for (const l of pose.legs) {
          const tripod = (l.idx + (l.side > 0 ? 1 : 0)) % 2 ? 1 : -1;
          const swing = Math.sin(time * freq + tripod * Math.PI * 0.5) * amp;
          const brace = st === "burst" || st === "plague" || st === "eggs" ? l.side * (winding ? -0.22 : 0.18) : 0;
          l.node.rotation.z += (swing - l.node.rotation.z) * k;
          l.node.rotation.x += (brace - l.node.rotation.x) * k;
        }
      }

      // Attack-specific arm & weapon choreography (stomp/ring/petalVolley, crucible/trench, charge, barrage/firestorm/rain)
      if (pose.armL && pose.armR) {
        let pitchL = Math.sin(time * 5.5) * (walking ? 0.2 : 0.05);
        let pitchR = -pitchL;
        let splayL = 0;
        let splayR = 0;
        if (st === "stomp" || st === "ring" || st === "briarRows" || st === "crucible" || st === "trench") {
          // Overhead double-arm slam (or the Stag rearing its antlers back before a stamp)
          pitchL = pitchR = winding ? 1.12 : active ? -0.78 : 0;
          splayL = winding ? 0.22 : -0.12;
          splayR = -splayL;
        } else if (st === "petalVolley") {
          // Alternating antler sweeps that fling each petal volley
          const pulse = Math.sin(time * 11.5);
          pitchL = winding ? 0.92 : pulse * 0.68;
          pitchR = winding ? -0.28 : -pulse * 0.68;
          splayL = 0.22;
          splayR = -0.22;
        } else if (st === "charge") {
          // Braced shoulder-ram windup -> low forward thrust
          pitchL = winding ? -0.44 : -0.62;
          pitchR = winding ? 0.68 : -0.36;
          splayL = winding ? -0.2 : -0.14;
          splayR = winding ? -0.2 : 0.12;
        } else if (st === "barrage") {
          const recovery = Math.min(1, Math.max(0, (boss.t - attackWindup.barrage) / 0.55));
          pitchL = winding ? 0.52 : -0.32 * (1 - recovery);
          pitchR = winding ? 1.1 : -0.92 * (1 - recovery);
          splayL = winding ? 0.14 : 0;
          splayR = winding ? -0.1 : 0;
        } else if (st === "firestorm" || st === "rain") {
          // Raise the kiln tools, then cycle them in rhythm with the volleys.
          pitchL = winding ? 0.96 : -0.52 + Math.sin(time * 12) * 0.28;
          pitchR = winding ? 1.08 : -0.58 + Math.sin(time * 12) * 0.32;
          splayL = winding ? 0.28 : -0.1;
          splayR = winding ? -0.28 : 0.1;
        } else if (st !== "walk") {
          pitchL = pitchR = winding ? 0.76 : active ? -0.46 : 0;
          splayL = winding ? 0.24 : 0.1;
          splayR = -splayL;
        }
        pose.armL.rotation.z += (pitchL - pose.armL.rotation.z) * k;
        pose.armR.rotation.z += (pitchR - pose.armR.rotation.z) * k;
        pose.armL.rotation.y += (splayL - pose.armL.rotation.y) * k;
        pose.armR.rotation.y += (splayR - pose.armR.rotation.y) * k;
      }

      if (pose.jawL && pose.jawR) {
        const beamLike = st === "sunlance" || st === "noon" || st === "sweep";
        const gape = beamLike
          ? winding
            ? 0.58
            : 0.48 + Math.sin(time * 20) * 0.1
          : st !== "walk"
            ? winding
              ? 0.46
              : 0.24 + Math.sin(time * 16) * 0.16
            : 0.06 + Math.sin(time * 3.2) * 0.05;
        pose.jawL.rotation.y += (gape - pose.jawL.rotation.y) * k;
        pose.jawR.rotation.y += (-gape - pose.jawR.rotation.y) * k;
      }

      if (pose.wingL && pose.wingR) {
        const beamLike = st === "frostbeam" || st === "whiteout" || st === "sweep";
        const flare = beamLike
          ? winding
            ? 0.68
            : -0.38 + Math.sin(time * 10) * 0.08
          : st !== "walk"
            ? winding
              ? 0.44
              : -0.24
            : Math.sin(time * 2.4) * 0.12;
        const lean = beamLike ? (winding ? 0.24 : -0.22) : 0;
        pose.wingL.rotation.x += (-flare - pose.wingL.rotation.x) * k;
        pose.wingR.rotation.x += (flare - pose.wingR.rotation.x) * k;
        pose.wingL.rotation.z += (lean - pose.wingL.rotation.z) * k;
        pose.wingR.rotation.z += (lean - pose.wingR.rotation.z) * k;
      }

      if (pose.pylons) {
        const heavy = st === "cross" || st === "collapse" || st === "spiral";
        const expand = heavy
          ? winding
            ? 1.28
            : 1.16
          : st !== "walk"
            ? winding
              ? 1.18
              : 1.08
            : 1.0 + Math.sin(time * 2.0) * 0.04;
        const cur = pose.pylons.scale.x + (expand - pose.pylons.scale.x) * k;
        pose.pylons.scale.set(cur, 1, cur);
        pose.pylons.rotation.y += dt * (heavy ? 2.1 : st !== "walk" ? 1.4 : 0.45);
      }
    },
  };
}
