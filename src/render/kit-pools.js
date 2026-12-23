import { InstancePool, CompactInstancePool, Node, MeshNode } from "../engine/scene.js";
import { plane, box, discXZ, cylinder, octahedron, sculptedCrystal, mergeGeometries } from "../engine/geometry.js";
import { emissiveMaterial, additiveMaterial, worldMaterial, enemySurface, hexColor } from "./materials.js";
import { ring } from "../engine/geometry.js";
import {
  rocketProjectileGeometry,
  discGeometry,
  shardGeometry,
  healCrossGeometry,
  orbitBladeGeometry,
  wingDroneGeometry,
  shieldArcGeometry,
  enemyGeometry,
  variantAttachmentGeometry,
  affixAttachmentGeometry,
} from "./models.js";
import { enemyDefs, biomeVariants, eliteAffixes } from "../data/enemies.js";
import { FINISH } from "./palette.js";

export function _addPool(renderer, geo, mat, max, order = 1, opts = {}) {
  const p = new InstancePool(geo, mat, max, opts);
  p.mesh.renderOrder = order;
  renderer.scene.add(p.mesh);
  return p;
}

export function _addCompactPool(renderer, geo, mat, max, order = 1) {
  const p = new CompactInstancePool(geo, mat, max);
  p.mesh.renderOrder = order;
  renderer.scene.add(p.mesh);
  return p;
}

export function _initPools(renderer) {
  const quad = plane(1, 1, 1, 1);
  const flatQuad = plane(1, 1, 1, 1).rotateX(-Math.PI / 2);

  renderer.shadows = renderer._addPool(
    flatQuad,
    emissiveMaterial({
      color: 0xffffff,
      emissiveIntensity: 1,
      opacity: 0.72,
      transparent: true,
      depthWrite: false,
      spriteTile: 3,
      fog: false,
    }),
    700,
    0,
    { color: false },
  );
  renderer.sprites = renderer._addPool(quad, additiveMaterial(0, 0.85, 1.08), 2200, 5);
  renderer.beams = renderer._addPool(box(1, 1, 1).translate(0.5, 0, 0), additiveMaterial(-1, 0.88, 1.12), 900, 4);
  renderer.ringPool = renderer._addPool(ring(0.9, 1, 48), additiveMaterial(-1, 0.86, 1.1), 260, 3);
  renderer.wideRings = renderer._addPool(ring(0.955, 1, 72), additiveMaterial(-1, 0.86, 1.1), 120, 3);
  renderer.discs = renderer._addPool(discXZ(1, 32), additiveMaterial(-1, 0.8, 0.92), 160, 2);
  renderer.columns = renderer._addPool(
    cylinder(0.65, 1, 1, 14, true).translate(0, 0.5, 0),
    additiveMaterial(-1, 0.76, 1.05),
    96,
    4,
  );
  renderer.ebCore = renderer._addPool(
    octahedron(0.6),
    emissiveMaterial({ color: 0xffffff, emissiveIntensity: 1.28, fog: false }),
    960,
    7,
  );
  renderer._initHeroLocator();

  renderer.rocketBodies = renderer._addPool(
    rocketProjectileGeometry(),
    worldMaterial({ surface: "metal", vertexColors: true }),
    140,
    2,
  );
  renderer.discPool = renderer._addPool(
    discGeometry(),
    worldMaterial({ surface: "metal", vertexColors: true, emissive: 0x305860 }),
    96,
    2,
  );
  renderer.shardPool = renderer._addPool(
    shardGeometry(),
    worldMaterial({
      surface: "crystal",
      color: 0xffffff,
      vertexColors: true,
      emissive: 0x1a2430,
      emissiveIntensity: 0.68,
    }),
    260,
    2,
  );
  renderer.healPool = renderer._addPool(
    healCrossGeometry(),
    emissiveMaterial({ color: 0xffffff, vertexColors: true, emissiveIntensity: 1.24 }),
    48,
    2,
  );
  renderer.blades = renderer._addPool(
    orbitBladeGeometry(),
    emissiveMaterial({ color: 0xffffff, emissiveIntensity: 1.18, vertexColors: true }),
    48,
    2,
  );
  renderer.wing = renderer._addPool(
    wingDroneGeometry(),
    worldMaterial({ surface: "armor", vertexColors: true }),
    16,
    2,
  );
  renderer.glassSpirePool = renderer._addPool(
    sculptedCrystal(1.38, 2.65, 1.38, 709),
    worldMaterial({ surface: "crystal", color: 0x4ad8ca, emissive: 0x185c58, emissiveIntensity: 0.45 }),
    24,
    1,
  );
  renderer.glassSpirePool.mesh.castShadow = true;
  renderer.glassSpirePool.mesh.receiveShadow = true;
  renderer.shieldPool = renderer._addPool(
    shieldArcGeometry(),
    emissiveMaterial({
      color: 0xffffff,
      emissiveIntensity: 1.12,
      opacity: 0.74,
      transparent: true,
      additive: false,
      vertexColors: true,
      depthWrite: false,
      doubleSide: true,
    }),
    96,
    4,
  );

  // Prebuild compact GPU-animated instanced body+glow pools for all 31 enemy types
  renderer.enemyPools = {};
  for (const [type, def] of Object.entries(enemyDefs)) {
    const kit = enemyGeometry(type);
    const bodyMat = worldMaterial({
      surface: enemySurface(type),
      vertexColors: true,
      biomeSkin: true,
    });
    const glowMat = emissiveMaterial({ color: 0xffffff, emissiveIntensity: 1.18, vertexColors: true });
    const cap = type === "smallBug" || type === "littlePod" || type === "bumbleBee" ? 180 : 96;
    const body = renderer._addCompactPool(kit.body, bodyMat, cap, 1);
    body.mesh.receiveShadow = true;
    const glow = renderer._addCompactPool(kit.glow, glowMat, cap, 2);
    renderer.enemyPools[type] = { body, glow, color: hexColor(def.color), gearY: kit.gearY };
  }

  // Prebuild compact GPU-animated 3D attachment pools for all 6 Biome Variants & 3 Elite Affixes
  const attachBodyMat = worldMaterial({ surface: "metal", vertexColors: true, biomeSkin: true });
  const attachGlowMat = emissiveMaterial({ color: 0xffffff, emissiveIntensity: 1.28, vertexColors: true });
  renderer.variantPools = {};
  renderer._attachPools = [];
  for (const v of Object.values(biomeVariants)) {
    const kit = variantAttachmentGeometry(v.id);
    const body = renderer._addCompactPool(kit.body, attachBodyMat, 56, 1);
    const glow = renderer._addCompactPool(kit.glow, attachGlowMat, 56, 2);
    renderer.variantPools[v.id] = { body, glow };
    renderer._attachPools.push(body, glow);
  }
  renderer.affixPools = {};
  for (const af of Object.keys(eliteAffixes)) {
    const kit = affixAttachmentGeometry(af);
    const body = renderer._addCompactPool(kit.body, attachBodyMat, 36, 1);
    const glow = renderer._addCompactPool(kit.glow, attachGlowMat, 36, 2);
    renderer.affixPools[af] = { body, glow };
    renderer._attachPools.push(body, glow);
  }

  renderer._stablePools = [
    renderer.shadows,
    renderer.sprites,
    renderer.beams,
    renderer.ringPool,
    renderer.wideRings,
    renderer.discs,
    renderer.columns,
    renderer.ebCore,
    renderer.rocketBodies,
    renderer.discPool,
    renderer.shardPool,
    renderer.healPool,
    renderer.blades,
    renderer.wing,
    renderer.glassSpirePool,
    renderer.shieldPool,
  ];
}

export function _initHeroLocator(renderer) {
  // Clean warm-ivory & weapon-accent compass ring beneath the Hero's feet (no dark outline)
  const root = new Node();
  root.visible = false;
  const ivoryMat = emissiveMaterial({
    color: FINISH.ivory,
    emissiveIntensity: 1.08,
    opacity: 0.72,
    transparent: true,
    depthWrite: false,
    doubleSide: true,
    fog: false,
  });
  const accentMat = emissiveMaterial({
    color: 0x91c9b4,
    emissiveIntensity: 1.18,
    opacity: 0.86,
    transparent: true,
    depthWrite: false,
    doubleSide: true,
    fog: false,
  });
  const outerRing = new MeshNode(ring(0.61, 0.66, 36), ivoryMat);
  outerRing.position.y = 0.004;
  outerRing.renderOrder = 2;
  const innerCompass = new Node();
  innerCompass.position.y = 0.008;
  const pointerGeo = mergeGeometries([
    ring(0.49, 0.535, 36),
    octahedron(0.11).scale(1.4, 0.14, 0.72).translate(0.75, 0, 0),
  ]);
  const innerMesh = new MeshNode(pointerGeo, accentMat);
  innerMesh.renderOrder = 2;
  innerCompass.add(innerMesh);
  root.add(outerRing, innerCompass);
  renderer.scene.add(root);
  renderer.heroLocator = { root, compass: innerCompass, accentMat };
}
