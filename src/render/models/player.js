import { Node, MeshNode, mergeStaticNodes } from "../../engine/scene.js";
import {
  part,
  G_BEV,
  LEATHER,
  G_BELL,
  BRASS,
  G_TOR_SM,
  IRON,
  G_CYL6,
  G_CYL8,
  COPPER,
  G_OCT,
  G_POT,
  CREAM,
  IVORY,
  G_CONE6,
  G_BOX,
  G_LANTERN,
  CLOAK_TEAL,
  G_SPH,
  G_DOME,
  G_ROBE,
  CLOAK_TRIM,
  G_HOOD,
  BRONZE,
} from "./kit.js";
import { TAU, dampFactor, angleDiff } from "../../core/util.js";
import { worldMaterial, emissiveMaterial, aegisMaterial } from "../materials.js";
import { mergeGeometries, sphere } from "../../engine/geometry.js";
import { weaponDefs, weaponMount as mount } from "../../data/weapons.js";

// The parts of a weapon, pointing along +x: its fixed body and glow, and the part that moves with every shot
function weaponParts(weapon, accentHex) {
  const bodyParts = [];
  const glowParts = [];
  const moverBody = [];
  const moverGlow = [];
  let moverPivot = [0.5, 0.03, 0];
  let moverKind = "chamber";

  switch (weapon) {
    case "brassShotgun":
      // Bell-Blunderbuss: wide flared brass bell muzzle, twin burnished copper side barrels, reciprocating breach & ejection port
      bodyParts.push(
        part(G_BEV, LEATHER, { x: 0.04, y: 0.0, sx: 0.44, sy: 0.21, sz: 0.24 }),
        part(G_BELL, BRASS, { x: 0.4, y: 0.04, rz: -Math.PI / 2, sx: 0.5, sy: 0.5, sz: 0.5 }),
        part(G_TOR_SM, IRON, { x: 0.48, y: 0.04, ry: Math.PI / 2, sx: 0.36, sy: 0.36, sz: 0.36 }),
        part(G_CYL6, BRASS, { x: 0.24, y: 0.19, sx: 0.12, sy: 0.12, sz: 0.12 }),
      );
      moverPivot = [0.36, 0.03, 0];
      moverKind = "breach";
      moverBody.push(
        part(G_CYL8, COPPER, { x: 0.06, y: 0.0, z: -0.11, rz: Math.PI / 2, sx: 0.14, sy: 0.5, sz: 0.14 }),
        part(G_CYL8, COPPER, { x: 0.06, y: 0.0, z: 0.11, rz: Math.PI / 2, sx: 0.14, sy: 0.5, sz: 0.14 }),
        part(G_BEV, BRASS, { x: -0.12, y: 0.06, sx: 0.18, sy: 0.1, sz: 0.28 }),
      );
      glowParts.push(
        part(G_CYL8, accentHex, { x: 0.86, y: 0.04, rz: Math.PI / 2, sx: 0.34, sy: 0.06, sz: 0.34 }),
        part(G_OCT, accentHex, { x: 0.24, y: 0.26, sx: 0.11, sy: 0.13, sz: 0.11 }),
      );

      break;
    case "sparkWand":
      // Tuning-Fork Storm Staff / Arc Caster: crackling curved copper prongs & actively spinning induction coil ring
      bodyParts.push(
        part(G_CYL6, LEATHER, { x: 0.1, y: 0.03, rz: Math.PI / 2, sx: 0.14, sy: 0.56, sz: 0.14 }),
        part(G_POT, BRASS, { x: 0.24, y: 0.03, rz: -Math.PI / 2, sx: 0.34, sy: 0.3, sz: 0.34 }),
        part(G_BEV, COPPER, { x: 0.56, y: 0.03, z: -0.17, ry: 0.22, sx: 0.46, sy: 0.09, sz: 0.09 }),
        part(G_BEV, COPPER, { x: 0.56, y: 0.03, z: 0.17, ry: -0.22, sx: 0.46, sy: 0.09, sz: 0.09 }),
        part(G_CYL6, COPPER, { x: 0.78, y: 0.03, z: -0.2, rz: Math.PI / 2, sx: 0.08, sy: 0.32, sz: 0.08 }),
        part(G_CYL6, COPPER, { x: 0.78, y: 0.03, z: 0.2, rz: Math.PI / 2, sx: 0.08, sy: 0.32, sz: 0.08 }),
        part(G_OCT, BRASS, { x: 0.94, y: 0.03, z: -0.2, sx: 0.12, sy: 0.12, sz: 0.12 }),
        part(G_OCT, BRASS, { x: 0.94, y: 0.03, z: 0.2, sx: 0.12, sy: 0.12, sz: 0.12 }),
      );
      moverPivot = [0.54, 0.03, 0];
      moverKind = "spinX";
      moverBody.push(
        part(G_TOR_SM, COPPER, { ry: Math.PI / 2, sx: 0.36, sy: 0.36, sz: 0.36 }),
        part(G_OCT, BRASS, { y: 0.19, sx: 0.08, sy: 0.08, sz: 0.08 }),
        part(G_OCT, BRASS, { y: -0.19, sx: 0.08, sy: 0.08, sz: 0.08 }),
      );
      moverGlow.push(part(G_TOR_SM, accentHex, { rx: 0.5, ry: Math.PI / 2, sx: 0.3, sy: 0.3, sz: 0.3 }));
      glowParts.push(part(G_OCT, CREAM, { x: 0.8, y: 0.03, sx: 0.18, sy: 0.18, sz: 0.18 }));

      break;
    case "starSpear":
      // Star Spear: split porcelain lance + expanding magnetic accelerator fins on charge/fire
      bodyParts.push(
        part(G_BEV, IRON, { x: 0.14, y: 0.02, sx: 0.48, sy: 0.22, sz: 0.24 }),
        part(G_TOR_SM, BRASS, { x: 0.38, y: 0.02, ry: Math.PI / 2, sx: 0.42, sy: 0.42, sz: 0.42 }),
        part(G_BEV, IVORY, { x: 0.74, y: 0.09, sx: 0.88, sy: 0.075, sz: 0.16 }),
        part(G_BEV, IVORY, { x: 0.74, y: -0.05, sx: 0.88, sy: 0.075, sz: 0.16 }),
        part(G_CONE6, BRASS, { x: 1.2, y: 0.09, rz: -Math.PI / 2, sx: 0.09, sy: 0.22, sz: 0.09 }),
        part(G_CONE6, BRASS, { x: 1.2, y: -0.05, rz: -Math.PI / 2, sx: 0.09, sy: 0.22, sz: 0.09 }),
      );
      moverPivot = [0.74, 0.02, 0];
      moverKind = "fins";
      moverBody.push(
        part(G_BEV, BRASS, { y: 0.15, sx: 0.56, sy: 0.045, sz: 0.22 }),
        part(G_BEV, BRASS, { y: -0.15, sx: 0.56, sy: 0.045, sz: 0.22 }),
      );
      moverGlow.push(
        part(G_BOX, accentHex, { y: 0.15, sx: 0.48, sy: 0.055, sz: 0.08 }),
        part(G_BOX, accentHex, { y: -0.15, sx: 0.48, sy: 0.055, sz: 0.08 }),
      );
      glowParts.push(
        part(G_BOX, accentHex, { x: 0.76, y: 0.02, sx: 0.94, sy: 0.065, sz: 0.09 }),
        part(G_OCT, CREAM, { x: 1.22, y: 0.02, sx: 0.14, sy: 0.14, sz: 0.14 }),
      );

      break;
    case "emberLauncher":
      // Salvo Rocket: multi-tube revolving brass drum + flared copper bell muzzle & iron backblast vent
      bodyParts.push(
        part(G_BEV, IRON, { x: -0.04, y: 0.04, sx: 0.36, sy: 0.22, sz: 0.26 }),
        part(G_BELL, COPPER, { x: 0.48, y: 0.06, rz: -Math.PI / 2, sx: 0.46, sy: 0.34, sz: 0.46 }),
        part(G_TOR_SM, IRON, { x: 0.48, y: 0.06, ry: Math.PI / 2, sx: 0.44, sy: 0.44, sz: 0.44 }),
        part(G_CONE6, IRON, { x: -0.24, y: 0.06, rz: Math.PI / 2, sx: 0.32, sy: 0.24, sz: 0.32 }),
      );
      moverPivot = [0.2, 0.06, 0];
      moverKind = "drum";
      moverBody.push(part(G_CYL8, BRASS, { rz: Math.PI / 2, sx: 0.4, sy: 0.34, sz: 0.4 }));
      for (let t = 0; t < 4; t++) {
        const a = (t / 4) * TAU + Math.PI * 0.25;
        moverBody.push(
          part(G_CYL6, IRON, {
            y: Math.cos(a) * 0.11,
            z: Math.sin(a) * 0.11,
            rz: Math.PI / 2,
            sx: 0.12,
            sy: 0.38,
            sz: 0.12,
          }),
        );
      }
      glowParts.push(
        part(G_CYL6, accentHex, { x: 0.8, y: 0.06, rz: Math.PI / 2, sx: 0.28, sy: 0.06, sz: 0.28 }),
        part(G_OCT, accentHex, { x: -0.28, y: 0.06, sx: 0.14, sy: 0.14, sz: 0.14 }),
      );

      break;
    case "ringBlade":
      // Crescent Chakram Loom cradling an actively spinning luminous star-glaive saw-disc
      bodyParts.push(
        part(G_BEV, LEATHER, { x: 0.1, y: 0.02, sx: 0.38, sy: 0.18, sz: 0.28 }),
        part(G_BEV, IVORY, { x: 0.4, y: 0.02, z: -0.22, ry: 0.38, sx: 0.48, sy: 0.1, sz: 0.1 }),
        part(G_BEV, IVORY, { x: 0.4, y: 0.02, z: 0.22, ry: -0.38, sx: 0.48, sy: 0.1, sz: 0.1 }),
        part(G_CONE6, BRASS, { x: 0.64, y: 0.02, z: -0.28, rz: -Math.PI / 2, sx: 0.1, sy: 0.2, sz: 0.1 }),
        part(G_CONE6, BRASS, { x: 0.64, y: 0.02, z: 0.28, rz: -Math.PI / 2, sx: 0.1, sy: 0.2, sz: 0.1 }),
      );
      moverPivot = [0.54, 0.02, 0];
      moverKind = "saw";
      moverBody.push(part(G_CYL8, BRASS, { sx: 0.2, sy: 0.07, sz: 0.2 }));
      moverGlow.push(
        part(G_TOR_SM, accentHex, { rx: Math.PI / 2, sx: 0.48, sy: 0.48, sz: 0.48 }),
        part(G_OCT, CREAM, { sx: 0.38, sy: 0.05, sz: 0.12 }),
        part(G_OCT, CREAM, { sx: 0.12, sy: 0.05, sz: 0.38 }),
      );

      break;
    case "fireBellows":
      // Thermal Projector: sloshing twin copper oil canisters & flickering pilot flame at the nozzle
      bodyParts.push(
        part(G_BEV, IRON, { x: 0.16, y: 0.02, sx: 0.48, sy: 0.2, sz: 0.22 }),
        part(G_POT, COPPER, { x: 0.12, y: 0.08, z: -0.21, rz: -Math.PI / 2, sx: 0.23, sy: 0.4, sz: 0.23 }),
        part(G_POT, COPPER, { x: 0.12, y: 0.08, z: 0.21, rz: -Math.PI / 2, sx: 0.23, sy: 0.4, sz: 0.23 }),
        part(G_LANTERN, BRASS, { x: 0.44, y: 0.02, rz: -Math.PI / 2, sx: 0.34, sy: 0.4, sz: 0.34 }),
        part(G_TOR_SM, IRON, { x: 0.8, y: 0.02, ry: Math.PI / 2, sx: 0.26, sy: 0.26, sz: 0.26 }),
      );
      moverPivot = [0.85, 0.03, 0];
      moverKind = "pilot";
      moverGlow.push(
        part(G_OCT, accentHex, { x: 0.02, sx: 0.16, sy: 0.14, sz: 0.14 }),
        part(G_OCT, CREAM, { x: 0.06, sx: 0.1, sy: 0.1, sz: 0.1 }),
      );
      glowParts.push(
        part(G_OCT, accentHex, { x: 0.56, y: 0.02, sx: 0.22, sy: 0.18, sz: 0.18 }),
        part(G_BOX, accentHex, { x: 0.16, y: 0.14, z: -0.21, sx: 0.22, sy: 0.05, sz: 0.06 }),
        part(G_BOX, accentHex, { x: 0.16, y: 0.14, z: 0.21, sx: 0.22, sy: 0.05, sz: 0.06 }),
      );

      break;
    default:
      // Pulse Carbine: ornate ivory-and-brass carbine with cycling crystal energy chamber & brass bolt
      bodyParts.push(
        part(G_BEV, LEATHER, { x: 0.06, y: 0.01, sx: 0.38, sy: 0.2, sz: 0.2 }),
        part(G_BEV, IVORY, { x: 0.38, y: 0.03, sx: 0.46, sy: 0.16, sz: 0.2 }),
        part(G_BEV, BRASS, { x: 0.68, y: 0.09, sx: 0.38, sy: 0.06, sz: 0.12 }),
        part(G_BEV, BRASS, { x: 0.68, y: -0.02, sx: 0.38, sy: 0.06, sz: 0.12 }),
        part(G_TOR_SM, BRASS, { x: 0.34, y: 0.04, ry: Math.PI / 2, sx: 0.24, sy: 0.24, sz: 0.24 }),
      );
      moverPivot = [0.64, 0.035, 0];
      moverKind = "chamber";
      moverBody.push(part(G_BEV, BRASS, { x: -0.18, y: 0.09, sx: 0.14, sy: 0.05, sz: 0.16 }));
      moverGlow.push(part(G_OCT, accentHex, { sx: 0.32, sy: 0.12, sz: 0.13 }));
      glowParts.push(part(G_OCT, CREAM, { x: 0.88, y: 0.035, sx: 0.1, sy: 0.1, sz: 0.1 }));

      break;
  }

  return { bodyParts, glowParts, moverBody, moverGlow, moverPivot, moverKind };
}

// A weapon as it hangs on the camp's rack (render/camp-view.js): one still mesh each for its body and its glow
export function weaponDisplay(weapon, accentHex) {
  const { bodyParts, glowParts, moverBody, moverGlow, moverPivot } = weaponParts(weapon, accentHex);
  const set = (geo) => geo.clone().translate(...moverPivot);
  return {
    body: mergeGeometries([...bodyParts, ...moverBody.map(set)]),
    glow: mergeGeometries([...glowParts, ...moverGlow.map(set)]),
  };
}

function buildWeaponRig(weapon, accentHex) {
  const gun = new Node();
  const { bodyParts, glowParts, moverBody, moverGlow, moverPivot, moverKind } = weaponParts(weapon, accentHex);

  // Articulated right player sleeve, brass cuff & gloved hand gripping the weapon stock
  bodyParts.push(
    part(G_CYL8, CLOAK_TEAL, { x: -0.1, y: -0.01, z: -0.02, rz: -0.58, sx: 0.15, sy: 0.26, sz: 0.15 }),
    part(G_TOR_SM, BRASS, { x: -0.02, y: -0.06, z: -0.01, ry: Math.PI / 2, sx: 0.16, sy: 0.16, sz: 0.16 }),
    part(G_SPH, LEATHER, { x: 0.06, y: -0.06, z: 0.0, sx: 0.16, sy: 0.14, sz: 0.15 }),
  );

  const bodyMat = worldMaterial({ surface: "armor", vertexColors: true });
  const glowMat = emissiveMaterial({ vertexColors: true, emissiveIntensity: 1.24 });
  if (bodyParts.length) gun.add(new MeshNode(mergeGeometries(bodyParts), bodyMat));
  if (glowParts.length) gun.add(new MeshNode(mergeGeometries(glowParts), glowMat));

  const mover = new Node();
  mover.position.set(moverPivot[0], moverPivot[1], moverPivot[2]);
  if (moverBody.length) mover.add(new MeshNode(mergeGeometries(moverBody), bodyMat));
  if (moverGlow.length) mover.add(new MeshNode(mergeGeometries(moverGlow), glowMat));
  gun.add(mover);

  const muzzle = new Node();
  const [muzzleX, muzzleY] = (weaponDefs[weapon] || weaponDefs.lanternGun).muzzle;
  muzzle.position.set(muzzleX, muzzleY, 0);
  gun.add(muzzle);

  return {
    gun,
    mover,
    moverPivot,
    moverKind,
    muzzle,
    bodyMat,
    glowMat,
    animate(time, recoil, firing, dt) {
      const kick = Math.min(1, recoil * 12);
      if (moverKind === "saw") {
        mover.rotation.y += dt * (firing ? 22 : 9.5);
      } else if (moverKind === "spinX") {
        mover.rotation.x += dt * (firing ? 16 : 4.8);
      } else if (moverKind === "drum") {
        mover.rotation.x += dt * (firing ? 11 : 1.6) + kick * dt * 18;
      } else if (moverKind === "fins") {
        const spread = 1 + (firing ? 0.24 : 0.04 * Math.sin(time * 3)) + kick * 0.36;
        mover.scale.set(1, spread, 1 + kick * 0.12);
      } else if (moverKind === "pilot") {
        const flk = 0.88 + 0.24 * Math.sin(time * 23) + (firing ? 0.55 : 0);
        mover.scale.set(flk * (firing ? 1.4 : 1), flk, flk);
        mover.rotation.x = time * 5;
      } else if (moverKind === "breach") {
        mover.position.x = moverPivot[0] - kick * 0.11;
      } else {
        mover.position.x = moverPivot[0] - kick * 0.08;
        mover.rotation.x = time * (firing ? 10 : 2.2);
      }
    },
  };
}

export function buildPlayerModel(weapon = "lanternGun", weaponColor = 0x5ce8ff) {
  const group = new Node();
  const base = new Node();
  base.rotation.order = "YZX";
  group.add(base);

  const armorMat = worldMaterial({ surface: "armor", vertexColors: true });
  const clothMat = worldMaterial({ surface: "organic", vertexColors: true });
  const cowlGlowMat = emissiveMaterial({ color: 0xffdf8c, emissiveIntensity: 1.42 });
  const lanternGlowMat = emissiveMaterial({ color: 0xffc662, emissiveIntensity: 1.52 });

  // Streamlined articulated legs (1 draw call per leg, swinging cleanly from hips inside a strafe-orienting root)
  const legsRoot = new Node();
  base.add(legsRoot);
  const makeLeg = (side) => {
    const hip = new Node();
    hip.position.set(0, 0.58, side * 0.19);
    const legGeo = mergeGeometries([
      part(G_SPH, IRON, { y: -0.02, sx: 0.17, sy: 0.17, sz: 0.17 }),
      part(G_CYL8, LEATHER, { y: -0.16, sx: 0.15, sy: 0.26, sz: 0.15 }),
      part(G_SPH, BRASS, { y: -0.28, sx: 0.16, sy: 0.13, sz: 0.16 }),
      part(G_CYL8, IRON, { y: -0.39, sx: 0.14, sy: 0.18, sz: 0.14 }),
      part(G_CYL8, BRASS, { x: 0.02, y: -0.45, sx: 0.18, sy: 0.06, sz: 0.18 }),
      part(G_DOME, LEATHER, { x: 0.06, y: -0.58, sx: 0.32, sy: 0.2, sz: 0.21 }),
    ]);
    hip.add(new MeshNode(legGeo, armorMat));
    legsRoot.add(hip);
    return { hip };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Static body sub-meshes on `base` (batched via mergeStaticNodes so lean/bank propagates naturally to torso & hat!)
  // 1. Tunic, ceramic cuirass, belt, satchel pack, shoulder mantle & scarf collar
  const torsoGeo = mergeGeometries([
    part(G_ROBE, CLOAK_TEAL, { y: 0.44, sx: 0.68, sy: 0.38, sz: 0.72 }),
    part(G_POT, IVORY, { x: 0.02, y: 0.68, sx: 0.64, sy: 0.52, sz: 0.68 }),
    part(G_TOR_SM, LEATHER, { y: 0.7, rx: Math.PI / 2, sx: 0.66, sy: 0.7, sz: 0.66 }),
    part(G_BEV, COPPER, { x: 0.14, y: 0.96, rx: 0.62, sx: 0.4, sy: 0.08, sz: 0.62 }),
    part(G_OCT, BRASS, { x: 0.31, y: 0.98, sx: 0.11, sy: 0.13, sz: 0.13 }),
    part(G_DOME, CLOAK_TEAL, { x: 0.0, y: 1.0, z: -0.32, rx: 0.28, sx: 0.42, sy: 0.24, sz: 0.34 }),
    part(G_DOME, CLOAK_TEAL, { x: 0.0, y: 1.0, z: 0.32, rx: -0.28, sx: 0.42, sy: 0.24, sz: 0.34 }),
    part(G_TOR_SM, CLOAK_TRIM, { x: 0.02, y: 1.19, rx: Math.PI / 2, sx: 0.56, sy: 0.56, sz: 0.54 }),
    part(G_BEV, LEATHER, { x: -0.3, y: 0.92, sx: 0.24, sy: 0.34, sz: 0.36 }),
    part(G_CYL6, BRASS, { x: -0.4, y: 0.96, rx: Math.PI / 2, sx: 0.16, sy: 0.34, sz: 0.16 }),
  ]);
  base.add(new MeshNode(torsoGeo, armorMat));

  // 2. The cropped brim and pale front clasp give the hood a clear facing at gameplay distance.
  const hatGeo = mergeGeometries([
    // Shadowed cowl alcove under the brim
    part(G_SPH, 0x1c1724, { x: 0.11, y: 1.39, sx: 0.4, sy: 0.33, sz: 0.42 }),
    // Soft cloth around the cowl's hollow lantern housing
    part(G_HOOD, CLOAK_TEAL, { x: -0.05, y: 1.24, rz: 0.44, sx: 0.58, sy: 0.54, sz: 0.54 }),
    // Teal cloth brim, short gold band and a porcelain clasp above the lens
    part(G_DOME, CLOAK_TEAL, { x: -0.07, y: 1.5, rz: 0.18, sx: 0.78, sy: 0.13, sz: 0.88 }),
    part(G_TOR_SM, BRONZE, { x: -0.07, y: 1.53, rz: 0.18, rx: Math.PI / 2, sx: 0.72, sy: 0.82, sz: 0.4 }),
    part(G_TOR_SM, BRASS, { x: -0.1, y: 1.61, rz: 0.2, rx: Math.PI / 2, sx: 0.49, sy: 0.49, sz: 0.34 }),
    part(G_DOME, 0xcaa478, { x: 0.22, y: 1.57, rz: 0.24, sx: 0.23, sy: 0.054, sz: 0.27 }),
    // The taper leans back, leaving the brow clear from the arena camera.
    part(G_HOOD, CLOAK_TEAL, { x: -0.12, y: 1.57, rz: 0.46, sx: 0.52, sy: 0.57, sz: 0.5 }),
    part(G_CONE6, CLOAK_TEAL, { x: -0.36, y: 1.99, rz: 0.94, sx: 0.23, sy: 0.32, sz: 0.23 }),
    part(G_OCT, BRASS, { x: -0.48, y: 2.09, sx: 0.08, sy: 0.09, sz: 0.08 }),
  ]);
  base.add(new MeshNode(hatGeo, armorMat));

  // 3. Off-hand left arm extending forward-left to carry the swinging brass guiding-lantern
  const leftArmGeo = mergeGeometries([
    part(G_CYL8, CLOAK_TEAL, { x: 0.08, y: 0.99, z: -0.39, rx: 0.24, rz: 0.55, sx: 0.15, sy: 0.3, sz: 0.15 }),
    part(G_TOR_SM, BRASS, { x: 0.2, y: 0.93, z: -0.44, ry: Math.PI / 2, sx: 0.15, sy: 0.15, sz: 0.15 }),
    part(G_SPH, LEATHER, { x: 0.27, y: 0.91, z: -0.46, sx: 0.14, sy: 0.13, sz: 0.13 }),
    part(G_CYL6, BRASS, { x: 0.31, y: 0.9, z: -0.46, rz: Math.PI / 2, sx: 0.04, sy: 0.12, sz: 0.04 }),
  ]);
  base.add(new MeshNode(leftArmGeo, armorMat));

  const cowlGlow = new MeshNode(part(G_OCT, 0xffffff, { sx: 0.1, sy: 0.18, sz: 0.14 }), cowlGlowMat);
  cowlGlow.position.set(0.318, 1.41, 0);
  base.add(cowlGlow);

  // Swinging brass guiding-lantern suspended from the off-hand left glove
  const lantern = new Node();
  lantern.position.set(0.35, 0.89, -0.46);
  const lanternCageGeo = mergeGeometries([
    part(G_TOR_SM, BRASS, { y: -0.03, sx: 0.1, sy: 0.1, sz: 0.1 }),
    part(G_CONE6, BRASS, { y: -0.1, sx: 0.24, sy: 0.11, sz: 0.24 }),
    part(G_CYL6, BRASS, { y: -0.35, sx: 0.22, sy: 0.06, sz: 0.22 }),
    part(G_CONE6, COPPER, { y: -0.4, rx: Math.PI, sx: 0.14, sy: 0.08, sz: 0.14 }),
  ]);
  lantern.add(new MeshNode(lanternCageGeo, armorMat));
  const lanternGlow = new MeshNode(
    part(G_LANTERN, 0xffffff, { y: -0.34, sx: 0.24, sy: 0.26, sz: 0.24 }),
    lanternGlowMat,
  );
  lantern.add(lanternGlow);
  base.add(lantern);

  // 2-Stage Articulated Travel Cloak (`cloak` -> `cloakHem`) & Woven Explorer Scarf (`scarf` -> `scarfTail`)
  const cloak = new Node();
  cloak.position.set(-0.22, 1.12, 0);
  cloak.add(
    new MeshNode(
      mergeGeometries([part(G_BEV, CLOAK_TEAL, { x: -0.05, y: -0.18, rz: -0.1, sx: 0.095, sy: 0.36, sz: 0.52 })]),
      clothMat,
    ),
  );
  const cloakHem = new Node();
  cloakHem.position.set(-0.08, -0.35, 0);
  cloakHem.add(
    new MeshNode(
      mergeGeometries([
        part(G_BEV, CLOAK_TEAL, { x: -0.026, y: -0.15, rz: -0.08, sx: 0.085, sy: 0.33, sz: 0.43 }),
        part(G_BEV, CLOAK_TEAL, { x: -0.01, y: -0.14, z: -0.215, rx: -0.14, ry: 0.17, sx: 0.065, sy: 0.3, sz: 0.16 }),
        part(G_BEV, CLOAK_TEAL, { x: -0.01, y: -0.14, z: 0.215, rx: 0.14, ry: -0.17, sx: 0.065, sy: 0.3, sz: 0.16 }),
        part(G_BEV, CLOAK_TRIM, { x: -0.046, y: -0.31, rz: -0.08, sx: 0.082, sy: 0.056, sz: 0.44 }),
      ]),
      clothMat,
    ),
  );
  cloak.add(cloakHem);
  base.add(cloak);

  const scarf = new Node();
  scarf.position.set(-0.16, 1.17, -0.14);
  const scarfTail = new Node();
  scarfTail.position.set(-0.1, -0.11, 0);
  scarfTail.add(
    new MeshNode(
      mergeGeometries([
        part(G_BEV, CLOAK_TRIM, { x: -0.02, y: -0.06, rz: -0.22, sx: 0.072, sy: 0.3, sz: 0.19 }),
        part(G_BEV, CLOAK_TRIM, { x: -0.1, y: -0.26, rz: -0.34, sx: 0.065, sy: 0.26, sz: 0.16 }),
        part(G_CONE6, BRASS, { x: -0.17, y: -0.4, rz: 0.48, sx: 0.09, sy: 0.14, sz: 0.12 }),
      ]),
      clothMat,
    ),
  );
  scarf.add(scarfTail);
  base.add(scarf);

  // Weapon bearing pivot on torso at natural chest/shoulder height (cleanly below hat brim!)
  const weaponMount = new Node();
  weaponMount.position.set(mount.bearingX, mount.bearingHeight, 0);
  base.add(weaponMount);
  // Keep the shoulder on the torso while the sleeve and weapon absorb recoil.
  base.add(
    new MeshNode(
      part(G_DOME, CLOAK_TEAL, {
        x: mount.bearingX + mount.forward - 0.18,
        y: mount.bearingHeight + mount.height + 0.1,
        z: mount.side - 0.04,
        rz: 0.45,
        sx: 0.24,
        sy: 0.2,
        sz: 0.22,
      }),
      armorMat,
    ),
  );

  // Batch static sub-meshes on `base` (torso + hat/hood + left arm -> 1 draw call!) while preserving all moving nodes
  const keepStatic = new Set([
    legsRoot,
    legL.hip,
    legR.hip,
    weaponMount,
    cloak,
    cloakHem,
    scarf,
    scarfTail,
    lantern,
    cowlGlow,
  ]);
  mergeStaticNodes(base, keepStatic);

  const weaponBearing = new Node();
  weaponBearing.position.set(mount.bearingX, mount.bearingHeight, 0);
  group.add(weaponBearing);

  const rig = buildWeaponRig(weapon, weaponColor);
  rig.gun.position.set(mount.forward, mount.height, mount.side);
  weaponBearing.add(rig.gun);
  const rightArm = rig.gun;

  // Protective Aegis energy sphere
  const shieldMat = aegisMaterial();
  const shield = new MeshNode(sphere(1.05, 18, 12), shieldMat);
  shield.position.set(0, 0.92, 0);
  shield.visible = false;
  shield.renderOrder = 5;
  group.add(shield);

  // Collect all stylized materials (including post-mergeStaticNodes merged material) for hurt/shield tinting
  const matSet = new Set([armorMat, clothMat, rig.bodyMat]);
  group.traverse((o) => {
    if (o.isMesh && o.material && o.material.shader === "stylized") matSet.add(o.material);
  });
  const poseParts = [legL.hip, legR.hip, cloak, cloakHem, scarf, scarfTail, rig.gun];

  const model = {
    group,
    base,
    legsRoot,
    cloak,
    cloakHem,
    scarf,
    scarfTail,
    lantern,
    lanternGlow,
    lanternGlowMat,
    weaponMount,
    weaponBearing,
    rightArm,
    gun: rig.gun,
    rig,
    muzzle: rig.muzzle,
    shield,
    mats: [...matSet],
    lean: 0,
    bank: 0,
    recoil: 0,
    aimYaw: 0,
    strafeYaw: 0,
    flareT: 0,
    castT: 0,
    throwT: 0,
    hurtFlinchT: 0,
    inspectT: 0,
    faceLast: undefined,
    resetPose() {
      base.position.set(0, 0, 0);
      base.rotation.set(0, 0, 0);
      base.scale.set(1, 1, 1);
      legsRoot.rotation.set(0, 0, 0);
      for (const node of poseParts) node.rotation.set(0, 0, 0);
      this.lean = this.bank = this.recoil = this.aimYaw = this.flareT = this.inspectT = 0;
      this.faceLast = undefined;
      this.strafeYaw = 0;
      this.castT = 0;
      this.throwT = 0;
      this.hurtFlinchT = 0;
      weaponBearing.rotation.set(0, 0, 0);
      weaponBearing.position.set(mount.bearingX, mount.bearingHeight, 0);
      weaponBearing.scale.set(1, 1, 1);
      rig.gun.position.set(mount.forward, mount.height, mount.side);
      lantern.position.set(0.35, 0.89, -0.46);
      lantern.rotation.set(0, 0, 0);
      lanternGlow.scale.setScalar(1);
      cowlGlow.visible = true;
      cowlGlow.scale.setScalar(1);
      cowlGlowMat.emissiveIntensity = 1.42;
      lanternGlowMat.emissiveIntensity = 1.52;
    },
    setDeath(t, time) {
      // Handcrafted 1.5s fall: stagger -> drop to knees -> slump gently onto flagstones -> lantern dims out
      const k1 = Math.min(1, t / 0.28);
      const k2 = Math.min(1, Math.max(0, (t - 0.22) / 0.58));
      const easeOut = (v) => 1 - (1 - v) * (1 - v);
      const stagger = Math.sin(k1 * Math.PI);
      const slump = easeOut(k2);

      // Knees fold as hero drops down onto flagstones
      legsRoot.rotation.set(0, 0, 0);
      legL.hip.rotation.z = -0.35 * stagger + 1.05 * slump;
      legR.hip.rotation.z = 0.28 * stagger - 0.68 * slump;

      // Body staggers up/back briefly then drops and collapses forward-sideways
      base.position.set(0, 0.14 * stagger - 0.48 * slump, 0);
      base.rotation.z = 0.34 * stagger - 1.12 * slump;
      base.rotation.x = 0.18 * stagger + 0.36 * slump;

      // Cloak & scarf billow on stagger then drape calmly over the fallen body
      cloak.rotation.z = -0.58 * stagger + 0.12 * slump + Math.sin(time * 3.5) * 0.04 * (1 - slump);
      cloakHem.rotation.z = -0.42 * stagger + 0.24 * slump;
      cloakHem.scale.set(1 + 0.18 * stagger, 1, 1 + 0.22 * stagger);
      scarf.rotation.z = -0.62 * stagger + 0.18 * slump;
      scarfTail.rotation.z = -0.45 * stagger + 0.22 * slump;

      // Guiding lantern drops beside hero and flickers out to a dim ember
      lantern.position.set(0.35 + 0.22 * slump, 0.89 - 0.42 * slump, -0.46 - 0.18 * slump);
      lantern.rotation.z = -0.45 * stagger + 0.85 * slump;
      lantern.rotation.x = 0.35 * slump;
      const dim = Math.max(0.06, 1 - Math.min(1, t / 1.05));
      const flicker = t < 0.9 ? 0.65 + 0.35 * Math.sin(time * 34) : 1;
      lanternGlowMat.emissiveIntensity = 1.6 * dim * flicker;
      lanternGlow.scale.setScalar(0.55 + 0.45 * dim);

      const cowlFade = Math.max(0, 1 - t / 0.72);
      cowlGlow.visible = cowlFade > 0.04;
      cowlGlow.scale.setScalar(cowlFade);
      cowlGlowMat.emissiveIntensity = 1.9 * cowlFade * flicker;

      // Weapon droops to the ground beside the right hand
      base.updateLocalMatrix();
      const e = base.localMatrix.elements;
      const mx = weaponMount.position.x,
        my = weaponMount.position.y,
        mz = weaponMount.position.z;
      weaponBearing.position.set(
        e[0] * mx + e[4] * my + e[8] * mz + e[12],
        Math.max(0.24, e[1] * mx + e[5] * my + e[9] * mz + e[13] - 0.12 * slump),
        e[2] * mx + e[6] * my + e[10] * mz + e[14],
      );
      weaponBearing.rotation.set(0.28 * slump, this.aimYaw - 0.22 * slump, -0.65 * slump);
      rig.gun.position.x = mount.forward;
      rig.gun.rotation.set(0, 0, -0.32 * slump);
    },
    setStrafeYaw(deltaYaw, dt) {
      const clamped = Math.max(-0.82, Math.min(0.82, deltaYaw));
      this.strafeYaw += (clamped - this.strafeYaw) * (dt > 0 ? dampFactor(14, dt) : 1);
      legsRoot.rotation.y = this.strafeYaw;
    },
    setWalk(phase, amount, jump, time) {
      const sL = Math.sin(phase);
      const sR = -sL;
      const hipSwing = 0.58 * amount;
      const tuck = jump * 0.56;

      legL.hip.rotation.z = sL * hipSwing + tuck * 0.48;
      legR.hip.rotation.z = sR * hipSwing + tuck * 0.48;

      const castK = this.castT > 0 ? Math.sin(Math.min(1, this.castT / 0.45) * Math.PI) : 0;
      const throwK = this.throwT > 0 ? Math.sin(Math.min(1, this.throwT / 0.34) * Math.PI) : 0;
      const flinchK = this.hurtFlinchT > 0 ? Math.sin(Math.min(1, this.hurtFlinchT / 0.22) * Math.PI) : 0;

      const flare = Math.max(jump, Math.min(1, (this.flareT || 0) + castK * 0.9));
      const breeze = Math.sin(time * 2.9) * 0.06;
      const runRipple = Math.sin(phase * 2) * 0.09 * amount;

      // 2-stage billowing travel cloak + flaring hem during Dash & Fire Burst cast
      cloak.rotation.z = -0.05 - amount * 0.26 - flare * 0.38 - flinchK * 0.22 + breeze + runRipple;
      cloak.rotation.y = Math.sin(time * 2.1 + phase * 0.5) * (0.06 + amount * 0.08);
      cloakHem.rotation.z =
        -0.04 - amount * 0.2 - flare * 0.3 + Math.sin(time * 4.2 - 0.85) * (0.06 + amount * 0.08 + flare * 0.12);
      cloakHem.scale.set(1 + flare * 0.22, 1, 1 + flare * 0.26);

      // 2-stage flowing scarf + phase-lagged tail whip
      scarf.rotation.z = -0.08 - amount * 0.32 - flare * 0.42 + Math.sin(time * 3.8 + 0.6) * (0.07 + amount * 0.06);
      scarf.rotation.y = Math.cos(time * 2.7) * (0.08 + amount * 0.12) - this.bank * 0.8;
      scarfTail.rotation.z =
        -0.06 - amount * 0.24 - flare * 0.34 + Math.sin(time * 5.6 - 0.7) * (0.08 + amount * 0.09 + flare * 0.13);
      scarfTail.scale.set(1 + flare * 0.18, 1, 1 + flare * 0.14);

      // Guiding lantern lifts on Fire Burst cast, swings forward on Gravity Bell throw
      lantern.position.set(
        0.35 + throwK * 0.22 + castK * 0.06,
        0.89 + castK * 0.34 + throwK * 0.12 - flinchK * 0.08,
        -0.46 + throwK * 0.12,
      );
      lantern.rotation.z =
        -0.06 -
        amount * 0.34 -
        flare * 0.48 +
        throwK * 0.58 -
        flinchK * 0.32 +
        Math.sin(phase + 0.6) * 0.18 * amount +
        Math.sin(time * 2.4) * 0.05;
      lantern.rotation.x = -this.bank * 0.85 + Math.cos(time * 2.1) * 0.05;

      const bob =
        (amount > 0.05 ? Math.abs(Math.cos(phase)) * 0.095 * amount : Math.sin(time * 2.6) * 0.026) +
        castK * 0.14 -
        flinchK * 0.05;
      return bob;
    },
    updateDetails(time, dt, firing = false, dashing = false, hurt = 0, novaReady = false) {
      if (this.flareT > 0) this.flareT = Math.max(0, this.flareT - dt * 1.8);
      if (this.castT > 0) this.castT = Math.max(0, this.castT - dt);
      if (this.throwT > 0) this.throwT = Math.max(0, this.throwT - dt);
      if (this.hurtFlinchT > 0) this.hurtFlinchT = Math.max(0, this.hurtFlinchT - dt);
      cowlGlowMat.emissiveIntensity = 1.38 + Math.sin(time * 3.2) * 0.09 + hurt * 0.3 + (firing ? 0.2 : 0);

      // Warm flickering guiding-lantern glow (brightens during dash, cast & Fire Burst ready!)
      const flicker = 0.94 + 0.08 * Math.sin(time * 9.5) + 0.05 * Math.sin(time * 17.1);
      const boost =
        (dashing ? 0.55 : 0) +
        (novaReady ? 0.42 : 0) +
        (this.flareT > 0 ? this.flareT * 0.65 : 0) +
        (this.castT > 0 ? 0.85 : 0);
      lanternGlowMat.emissiveIntensity = (1.42 + boost) * flicker;
      const ls = 1 + boost * 0.12;
      lanternGlow.scale.setScalar(ls);

      rig.animate(time, this.recoil, firing, dt);
      if (this.inspectT > 0) {
        this.inspectT = Math.max(0, this.inspectT - dt);
        const k = Math.sin((this.inspectT / 0.55) * Math.PI);
        rig.gun.rotation.z = k * 0.28;
        rig.gun.rotation.x = -k * 0.22;
      } else {
        // Subtle pitch-up muzzle recoil kick
        rig.gun.rotation.set(0, 0, this.recoil * 2.1);
      }
    },
    aimAt(worldAngle, dt = 0, precise = false) {
      base.updateLocalMatrix();
      const e = base.localMatrix.elements;
      const mx = weaponMount.position.x,
        my = weaponMount.position.y,
        mz = weaponMount.position.z;
      weaponBearing.position.set(
        e[0] * mx + e[4] * my + e[8] * mz + e[12],
        e[1] * mx + e[5] * my + e[9] * mz + e[13],
        e[2] * mx + e[6] * my + e[10] * mz + e[14],
      );
      const targetYaw = -worldAngle;
      if (dt > 0) {
        const diff = angleDiff(this.aimYaw, targetYaw);
        this.aimYaw = precise ? targetYaw : this.aimYaw + diff * dampFactor(24, dt);
        this.recoil = Math.max(0, this.recoil - dt * 0.65);
        rig.gun.rotation.z = this.recoil * 2.1;
      } else {
        this.aimYaw = targetYaw;
      }
      weaponBearing.rotation.set(0, this.aimYaw, 0);
      rig.gun.position.x = mount.forward - this.recoil;
    },
  };
  return model;
}
