// Presentation identities: shared by the simulation, rendering and audio. No random draws or balance values.
export const BOSS_EFFECTS = {
  blossomStag: {
    projectile: "petal-ring",
    shot: "eshotStag",
    height: 2.15,
    reach: 1.8,
    color: 0xff7aa8,
    accent: 0xfff0f6,
    surface: "organic",
    summon: "blossomMeadow",
  },
  mossQueen: {
    projectile: "spore",
    shot: "eshotQueen",
    height: 1.8,
    reach: 1.5,
    color: 0x8ebc88,
    accent: 0xcbe3a9,
    surface: "organic",
    summon: "mossHelpers",
  },
  iceCrystal: {
    projectile: "shard",
    shot: "eshotCrystal",
    height: 1.9,
    reach: 0.4,
    color: 0x9ebfda,
    accent: 0xe6ebe5,
    surface: "ice",
    summon: "frost",
  },
  starHeart: {
    projectile: "riftorb",
    shot: "eshotStar",
    height: 2.4,
    reach: 0,
    color: 0xb39bd2,
    accent: 0xe2b6c6,
    surface: "stone",
    summon: "rift",
  },
  emberKing: {
    projectile: "cinder",
    shot: "eshotEmberKing",
    height: 1.8,
    reach: 0.95,
    color: 0xd98661,
    accent: 0xf6bc7e,
    surface: "basalt",
    summon: "ember",
  },
  sandDragon: {
    projectile: "glass",
    shot: "eshotDragon",
    height: 1.25,
    reach: 1.8,
    color: 0xffd98a,
    accent: 0xfff0c4,
    surface: "crystal",
    summon: null,
  },
};

// Melee/support actors deliberately have no projectile. Every ranged actor has an explicit identity.
export const ENEMY_EFFECTS = {
  bumbleBee: { motion: "scuttle" },
  smallBug: { motion: "scuttle" },
  hedgehog: { motion: "tread" },
  snapdragon: { projectile: "bolt", shot: "eshotSeed", height: 1.0 },
  firePot: { motion: "fuse" },
  sporePod: { motion: "mossHelpers" },
  littlePod: { motion: "scuttle" },
  ironGolem: { motion: "heavy" },
  longshot: { projectile: "fast", shot: "snipe", height: 1.0 },
  mushroomNest: { motion: "mossHelpers" },
  shieldGuard: { motion: "shield" },
  blinkBlade: { motion: "blink" },
  acornLobber: { motion: "shell" },
  mossHealer: { motion: "heal" },
  bogHopper: { motion: "leap" },
  watchTower: { projectile: "watchTower", shot: "eshotTurret", height: 1.3 },
  wildBoar: { motion: "ram" },
  mineCart: { motion: "mine" },
  bombMaker: { motion: "charge" },
  starGhost: { motion: "phase" },
  crystalTower: { motion: "beam" },
  hiveBalloon: { projectile: "hiveBalloon", shot: "eshotCarrier", height: 1.45 },
  dartSprite: { projectile: "dartSprite", shot: "eshotDrone", height: 1.15 },
  burrowMole: { motion: "drill" },
  healingStone: { motion: "heal" },
  starSpider: { projectile: "starSpider", shot: "eshotWeaver", height: 1.2 },
  frostSkater: { motion: "ram" },
  cinderSlinger: { projectile: "cinderBolt", shot: "eshotEmber", height: 1.02 },
  sandScarab: { motion: "scuttle" },
  sunLancer: { projectile: "sunBolt", shot: "eshotDrone", height: 1.08 },
  astralOrb: { projectile: "astralPulse", shot: "eshotWeaver", height: 1.38 },
};

// Barrel openings in model space, with +X pointing forward and +Z to the side.
export const ENEMY_MUZZLES = {
  snapdragon: { forward: 0.96, side: 0.38, height: 0.76 },
  longshot: { forward: 1.66, side: 0, height: 1.12 },
  watchTower: { forward: 1.16, side: 0.24, height: 0.88 },
};

export function enemyMuzzlePoint(enemy, angle, side) {
  const { forward, side: offset, height } = ENEMY_MUZZLES[enemy.type];
  const scale = enemy.r / enemy.def.r,
    c = Math.cos(angle),
    s = Math.sin(angle);
  return {
    x: enemy.x + scale * (c * forward - s * offset * side),
    y: enemy.y + scale * (s * forward + c * offset * side),
    height: height * scale,
  };
}

export function enemyShotHeight(shot) {
  const launch = shot.launchHeight ?? BOSS_EFFECTS[shot.src]?.height ?? ENEMY_EFFECTS[shot.src]?.height ?? 0.85;
  return 1.05 + (launch - 1.05) * Math.exp(-shot.age * 6);
}
export const BEAM_EFFECTS = {
  magma: { warning: "bwFlame" },
  bramble: { warning: "bwBramble" },
  iceShot: { warning: "bwCryo" },
  acid: { warning: "bwAcid" },
  fireBellows: { warning: "bwFlame" },
  rift: { warning: "bwRift" },
  sun: { warning: "bwFlare" },
};
export const SENTINEL_BEAMS = {
  blossomMeadow: "bramble",
  snowRidge: "iceShot",
  mossBog: "acid",
  starHall: "rift",
  emberHill: "fireBellows",
  sunDunes: "sun",
};
export const WEAPON_EFFECTS = {
  lanternGun: { projectile: "pulse-bolt", muzzle: "lanternGun", shot: "lanternGun" },
  brassShotgun: { projectile: "shot-tracer", muzzle: "combustion", shot: "brassShotgun" },
  sparkWand: { projectile: "arc-inlay", muzzle: "arc", shot: "sparkWand" },
  starSpear: { projectile: "rail-lance", muzzle: "starSpear", shot: "starSpear" },
  emberLauncher: { projectile: "exhaust-rocket", muzzle: "backblast", shot: "emberLauncher" },
  ringBlade: { projectile: "returning-blade", muzzle: "mechanical", shot: "ringBlade" },
  fireBellows: { projectile: "flame-tongue", muzzle: "fire", shot: "fireBellows" },
};
export const projectileFor = (source) => BOSS_EFFECTS[source]?.projectile || ENEMY_EFFECTS[source]?.projectile || "orb";
export const shotVoiceFor = (event) =>
  (event.type === "boss" ? BOSS_EFFECTS[event.boss] : ENEMY_EFFECTS[event.type])?.shot || "eshot";

export function attackSurface(kind, source, biome, chill) {
  if (chill || kind === "frost" || kind === "glacier") return "frost";
  if (kind === "stomp") {
    if (source === "emberKing") return "lavaCrack";
    if (source === "sandDragon") return "glass";
    return "crack";
  }
  if (kind === "drill" || kind === "pollen") return "crack";
  if (kind === "fire" || kind === "volatile") return "burn";
  if (kind === "rain") {
    const who =
      source || { mossBog: "mossQueen", starHall: "starHeart", emberHill: "emberKing", sunDunes: "sandDragon" }[biome];
    return { mossQueen: "acid", starHeart: "rift", emberKing: "molten", sandDragon: "glass" }[who] || "target";
  }
  return "target";
}
