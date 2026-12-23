// Player weapons table.

// cardDps: damage per second on the Home card, against one target and against a pack of five, measured by the
// real simulation without crafts (tests/support/dps-sim.mjs; tests/core.test.mjs keeps them within 15%).
const weaponDefs = {
  lanternGun: {
    id: "lanternGun",
    muzzle: [0.9, 0.035],
    name: "Lantern Gun",
    cost: 0,
    cardDps: [85, 85],
    color: 0x91c9b4,
    blurb: "Steady bolts. Every fourth shot hits harder.",
    dmg: 13,
    rate: 6,
    speed: 27,
    life: 0.72,
    count: 1,
    spread: 0.035,
    fan: 0.13,
    r: 0.17,
    knock: 1.6,
    pierce: 0,
    shake: 0.03,
  },
  brassShotgun: {
    id: "brassShotgun",
    muzzle: [0.88, 0.04],
    name: "Brass Shotgun",
    cost: 120,
    cardDps: [70, 270],
    color: 0xe5b878,
    blurb: "Six piercing pellets. Strong up close.",
    dmg: 10,
    rate: 2,
    speed: 26,
    life: 0.5,
    count: 6,
    cone: 0.55,
    spread: 0.05,
    fan: 0.1,
    r: 0.15,
    knock: 3.4,
    pierce: 1,
    shake: 0.12,
  },
  sparkWand: {
    id: "sparkWand",
    muzzle: [0.94, 0.03],
    name: "Spark Wand",
    cost: 300,
    cardDps: [90, 175],
    color: 0xc98860,
    blurb: "Chain lightning can strike lone foes twice.",
    dmg: 13,
    rate: 5.5,
    speed: 34,
    life: 0.4,
    count: 1,
    spread: 0.05,
    fan: 0.14,
    r: 0.16,
    knock: 0.8,
    pierce: 0,
    chain: 2,
    shake: 0.03,
  },
  starSpear: {
    id: "starSpear",
    muzzle: [1.24, 0.02],
    name: "Star Spear",
    cost: 450,
    cardDps: [80, 165],
    color: 0xc0a6db,
    blurb: "Heavy shots gain power as they pierce.",
    dmg: 72,
    rate: 1.1,
    speed: 95,
    life: 0.3,
    count: 1,
    spread: 0,
    fan: 0.09,
    r: 0.22,
    knock: 4.5,
    pierce: 4,
    shake: 0.18,
    starSpear: true,
  },
  emberLauncher: {
    id: "emberLauncher",
    muzzle: [0.84, 0.06],
    name: "Ember Launcher",
    cost: 650,
    cardDps: [80, 230],
    color: 0xe08c6c,
    blurb: "Homing shells hit hardest at the center.",
    dmg: 24,
    rate: 1.35,
    speed: 15,
    life: 1.25,
    count: 1,
    spread: 0.08,
    fan: 0.22,
    r: 0.22,
    knock: 2.5,
    pierce: 0,
    explode: 2.7,
    explodeDmg: 27,
    homing: 2.4,
    shake: 0.1,
  },
  ringBlade: {
    id: "ringBlade",
    muzzle: [0.82, 0.02],
    name: "Ring Blade",
    cost: 800,
    cardDps: [110, 220],
    color: 0xaac6b7,
    blurb: "Returning blades hit harder on the way back.",
    dmg: 26,
    rate: 1.9,
    speed: 22,
    life: 1.2,
    count: 1,
    spread: 0.02,
    fan: 0.2,
    r: 0.34,
    knock: 1.2,
    pierce: 999,
    boomerang: true,
    shake: 0.05,
  },
  fireBellows: {
    id: "fireBellows",
    muzzle: [0.88, 0.02],
    name: "Fire Bellows",
    cost: 1e3,
    cardDps: [85, 245],
    color: 0xe9a672,
    blurb: "Short-range fire shatters chilled foes.",
    dmg: 5.1,
    rate: 15,
    speed: 23,
    life: 0.55,
    count: 1,
    spread: 0.14,
    fan: 0.12,
    r: 0.28,
    knock: 0.25,
    pierce: 2,
    burn: 10,
    drag: 1.2,
    grow: 1.9,
    shake: 0,
  },
};
// The carousel follows unlock price; Node and the browser share the same order.
const weaponOrder = [
  "lanternGun",
  "brassShotgun",
  "sparkWand",
  "starSpear",
  "emberLauncher",
  "ringBlade",
  "fireBellows",
].sort((a, b) => weaponDefs[a].cost - weaponDefs[b].cost);

// Model-space dimensions shared by the hero rig, ballistics and the aim guide.
const weaponMount = { bearingX: 0.02, bearingHeight: 1.16, forward: 0.32, side: 0.36, height: -0.15 };
const muzzleReach = (weapon) => weaponMount.bearingX + weaponMount.forward + weapon.muzzle[0];
const muzzleHeight = (weapon) => weaponMount.bearingHeight + weaponMount.height + weapon.muzzle[1];

function muzzlePoint(weapon, x, y, angle) {
  const cos = Math.cos(angle),
    sin = Math.sin(angle),
    forward = muzzleReach(weapon);
  return {
    x: x + cos * forward - sin * weaponMount.side,
    y: y + sin * forward + cos * weaponMount.side,
    height: muzzleHeight(weapon),
  };
}

function aimFromMuzzle(weapon, dx, dy) {
  const direction = Math.atan2(dy, dx);
  const distance = Math.hypot(dx, dy);
  // A point before the barrel cannot be reached by rotating the full weapon toward it.
  return distance > Math.hypot(muzzleReach(weapon), weaponMount.side)
    ? direction - Math.asin(weaponMount.side / distance)
    : direction;
}

export { weaponOrder, weaponDefs, weaponMount, muzzlePoint, muzzleHeight, aimFromMuzzle };
