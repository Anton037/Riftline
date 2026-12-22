// Timbres for combat, interface and ambient sounds.
import { actorMaterial } from "../data/materials.js";
import { BOSS_EFFECTS } from "../data/combat-effects.js";

const hash = (value) => {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
};
const P = {
  anvil: { dur: 0.31, sample: "plate", body: 310, air: 0.035, grain: 0.04, gain: 0.18, gate: 0.2, modal: "brass" },
  graze: { dur: 0.19, sample: "glass", body: 750, air: 0.09, grain: 0.016, gain: 0.21, gate: 0.1 },
  hurtChip: { dur: 0.13, sample: "cinder", body: 118, air: 0.12, grain: 0.06, gain: 0.14, gate: 0.4, lowpass: 2200 },
  revive: { dur: 0.36, sample: "plate", body: 245, air: 0.08, grain: 0.03, gain: 0.2, gate: 0.3, modal: "brass" },
  heatShatter: { dur: 0.34, sample: "ice", body: 410, air: 0.29, grain: 0.23, gain: 0.26, gate: 0.08 },
  corrode: { dur: 0.26, sample: "bog", body: 125, air: 0.12, grain: 0.12, gain: 0.24, gate: 0.18 },
  singe: { dur: 0.27, sample: "soft", body: 156, air: 0.24, grain: 0.2, gain: 0.24, gate: 0.18 },
  glare: { dur: 0.23, sample: "glass", body: 680, air: 0.12, grain: 0.035, gain: 0.2, gate: 0.16, ascend: true },
  forgeGift: { dur: 0.28, sample: "metal", body: 512, air: 0.06, grain: 0.023, gain: 0.22, gate: 0.12 },
  fireBurst: {
    dur: 0.65,
    sample: "heavy",
    body: 56,
    air: 0.18,
    grain: 0.18,
    arc: 0.25,
    gain: 0.4,
    recordGain: 0.18,
    gate: 0.04,
    lowpass: 3600,
  },
  singThrow: {
    dur: 0.22,
    sample: "metal",
    body: 240,
    air: 0.16,
    grain: 0.1,
    arc: 0.3,
    gain: 0.26,
    recordGain: 0.08,
    gate: 0.06,
    lowpass: 3400,
  },
  singPull: {
    dur: 1.48,
    sample: "soft",
    body: 72,
    air: 0.26,
    grain: 0.02,
    arc: 0.06,
    gain: 0.21,
    recordGain: 0.03,
    gate: 0.22,
    lowpass: 900,
    hold: true,
  },
  singCollapse: {
    dur: 0.5,
    sample: "heavy",
    body: 42,
    air: 0.35,
    grain: 0.13,
    arc: 0.15,
    gain: 0.38,
    recordGain: 0.2,
    gate: 0.035,
    lowpass: 2200,
  },
  lanternGun: {
    dur: 0.2,
    sample: "report",
    body: 192,
    air: 0.06,
    grain: 0.055,
    gain: 0.29,
    gate: 0.045,
    lowpass: 3300,
    modal: "brass",
    weaponStage: "lanternGun",
  },
  brassShotgun: {
    dur: 0.38,
    sample: "shotgun",
    body: 90,
    air: 0.2,
    grain: 0.12,
    gain: 0.42,
    gate: 0.08,
    lowpass: 2900,
    modal: "wood",
    subDrop: 0.35,
    weaponStage: "brassShotgun",
  },
  sparkWand: {
    dur: 0.21,
    sample: "metal",
    recordGain: 0.09,
    body: 540,
    air: 0.22,
    grain: 0.1,
    arc: 0.42,
    lowpass: 3100,
    gain: 0.28,
    gate: 0.045,
    modal: "crystal",
    weaponStage: "sparkWand",
  },
  chain: {
    dur: 0.15,
    sample: "soft",
    recordGain: 0,
    body: 640,
    air: 0.18,
    grain: 0.08,
    arc: 0.32,
    lowpass: 3200,
    gain: 0.17,
    gate: 0.05,
    modal: "crystal",
  },
  starSpear: {
    dur: 0.52,
    sample: "rifle",
    body: 78,
    air: 0.18,
    grain: 0.08,
    gain: 0.44,
    gate: 0.09,
    lowpass: 3500,
    modal: "brass",
    subDrop: 0.42,
    weaponStage: "starSpear",
  },
  emberLauncher: {
    dur: 0.46,
    sample: "heavy",
    body: 86,
    air: 0.28,
    grain: 0.07,
    gain: 0.36,
    gate: 0.08,
    lowpass: 2600,
    modal: "wood",
    subDrop: 0.3,
    weaponStage: "emberLauncher",
  },
  ringBlade: {
    dur: 0.29,
    sample: "blade",
    body: 440,
    air: 0.08,
    grain: 0.05,
    gain: 0.24,
    gate: 0.06,
    lowpass: 4100,
    modal: "crystal",
    weaponStage: "ringBlade",
  },
  fireBellows: {
    dur: 0.36,
    sample: "soft",
    body: 118,
    air: 0.46,
    grain: 0.11,
    gain: 0.24,
    gate: 0.13,
    lowpass: 1850,
    hold: true,
    modal: "wood",
    weaponStage: "fireBellows",
  },
  snipe: { dur: 0.29, sample: "rifle", body: 120, air: 0.18, grain: 0.04, gain: 0.27, gate: 0.12 },
  eshotTurret: { dur: 0.28, sample: "heavy", body: 96, air: 0.12, grain: 0.08, gain: 0.25, gate: 0.1, lowpass: 2400 },
  eshotDrone: { dur: 0.12, sample: "metal", body: 520, air: 0.12, grain: 0.04, gain: 0.18, gate: 0.07, lowpass: 3600 },
  eshotWeaver: { dur: 0.25, sample: "soft", body: 260, air: 0.22, grain: 0.09, arc: 0.2, gain: 0.2, gate: 0.1 },
  eshotCarrier: {
    dur: 0.24,
    sample: "flesh",
    body: 140,
    air: 0.26,
    grain: 0.04,
    gain: 0.23,
    gate: 0.11,
    lowpass: 1800,
  },
  eshotStag: {
    dur: 0.3,
    sample: "wood",
    body: 240,
    air: 0.3,
    grain: 0.05,
    gain: 0.24,
    gate: 0.1,
    lowpass: 3500,
  },
  eshotQueen: { dur: 0.26, sample: "flesh", body: 92, air: 0.28, grain: 0.025, gain: 0.24, gate: 0.1, lowpass: 1600 },
  cleared: {
    dur: 0.44,
    sample: "plate",
    body: 440,
    air: 0.04,
    grain: 0.025,
    gain: 0.24,
    gate: 0.2,
    lowpass: 4400,
    modal: "brass",
  },
  bossCleared: {
    dur: 0.62,
    sample: "plate",
    body: 392,
    air: 0.06,
    grain: 0.03,
    gain: 0.28,
    gate: 0.25,
    lowpass: 4800,
    modal: "brass",
  },
  victory: {
    dur: 0.78,
    sample: "plate",
    body: 523,
    air: 0.06,
    grain: 0.03,
    gain: 0.31,
    gate: 0.3,
    lowpass: 5200,
    modal: "brass",
  },
  offer: {
    dur: 0.24,
    sample: "glass",
    body: 520,
    air: 0.035,
    grain: 0.015,
    gain: 0.16,
    gate: 0.12,
    lowpass: 4600,
    modal: "crystal",
  },
  evolve: {
    dur: 0.48,
    sample: "glass",
    body: 660,
    air: 0.05,
    grain: 0.025,
    gain: 0.25,
    gate: 0.2,
    lowpass: 5600,
    modal: "crystal",
  },
  eshotCrystal: { dur: 0.25, sample: "glass", body: 620, air: 0.08, grain: 0.08, gain: 0.21, gate: 0.1, lowpass: 6500 },
  eshotStar: {
    dur: 0.28,
    sample: "soft",
    body: 175,
    air: 0.28,
    grain: 0.08,
    arc: 0.18,
    gain: 0.23,
    gate: 0.1,
    lowpass: 1600,
  },
  eshotEmberKing: { dur: 0.3, sample: "wood", body: 85, air: 0.4, grain: 0.18, gain: 0.25, gate: 0.1, lowpass: 2000 },
  eshotDragon: { dur: 0.22, sample: "glass", body: 880, air: 0.16, grain: 0.24, gain: 0.22, gate: 0.1, lowpass: 4800 },
  aGlass: { dur: 0.5, sample: "glass", body: 420, air: 0.26, grain: 0.22, gain: 0.31, gate: 0.12, lowpass: 5000 },
  phase: {
    dur: 0.6,
    sample: "soft",
    recordGain: 0.15,
    body: 88,
    air: 0.3,
    grain: 0.06,
    arc: 0.12,
    gain: 0.32,
    gate: 0.18,
    lowpass: 1600,
  },
  aQuake: { dur: 0.6, sample: "wood", body: 48, air: 0.4, grain: 0.14, gain: 0.38, gate: 0.1, lowpass: 1000 },
  aLava: { dur: 0.7, sample: "wood", body: 62, air: 0.45, grain: 0.17, gain: 0.4, gate: 0.1, lowpass: 1600 },
  aFire: { dur: 0.35, sample: "soft", body: 90, air: 0.45, grain: 0.14, gain: 0.27, gate: 0.08, lowpass: 2000 },
  aAcid: { dur: 0.4, sample: "flesh", body: 100, air: 0.33, grain: 0.05, gain: 0.28, gate: 0.08, lowpass: 1400 },
  aRift: { dur: 0.5, sample: "soft", recordGain: 0.2, body: 88, air: 0.3, grain: 0.07, arc: 0.1, gain: 0.3, gate: 0.1 },
  aIce: { dur: 0.45, sample: "glass", body: 550, air: 0.1, grain: 0.13, gain: 0.3, gate: 0.1, lowpass: 6000 },
  // Pollen puff: a soft, breathy pop of golden dust (replaces the old electric short).
  aPollen: {
    dur: 0.26,
    sample: "soft",
    body: 210,
    air: 0.62,
    grain: 0.12,
    gain: 0.27,
    gate: 0.08,
    lowpass: 2600,
  },
  bwBramble: {
    dur: 0.8,
    sample: "wood",
    body: 420,
    air: 0.08,
    grain: 0.03,
    gain: 0.25,
    gate: 0.14,
    warn: true,
    lowpass: 3800,
  },
  bwCryo: {
    dur: 0.8,
    sample: "glass",
    body: 960,
    air: 0.12,
    grain: 0.05,
    gain: 0.24,
    gate: 0.14,
    warn: true,
    lowpass: 6000,
  },
  bwAcid: {
    dur: 0.8,
    sample: "flesh",
    body: 260,
    air: 0.25,
    grain: 0.04,
    gain: 0.24,
    gate: 0.14,
    warn: true,
    lowpass: 1600,
  },
  bwFlame: {
    dur: 0.8,
    sample: "soft",
    body: 180,
    air: 0.42,
    grain: 0.12,
    gain: 0.25,
    gate: 0.14,
    warn: true,
    lowpass: 1800,
  },
  bwRift: {
    dur: 0.8,
    sample: "soft",
    body: 380,
    air: 0.18,
    grain: 0.08,
    arc: 0.12,
    gain: 0.25,
    gate: 0.14,
    warn: true,
  },
  bwFlare: {
    dur: 0.8,
    sample: "glass",
    body: 580,
    air: 0.2,
    grain: 0.09,
    gain: 0.25,
    gate: 0.14,
    warn: true,
    lowpass: 4200,
  },
  bcLock: { dur: 0.26, sample: "plate", body: 320, air: 0.08, grain: 0.05, gain: 0.27, gate: 0.05, lowpass: 3400 },
  bcShatter: { dur: 0.38, sample: "glass", body: 760, air: 0.12, grain: 0.18, gain: 0.25, gate: 0.04, lowpass: 6200 },
  impact: { dur: 0.16, sample: "wood", body: 220, air: 0.06, grain: 0.03, gain: 0.19, gate: 0.025, lowpass: 2800 },
  hitArmor: { dur: 0.13, sample: "heavy", body: 148, air: 0.028, grain: 0.012, gain: 0.2, gate: 0.035, lowpass: 2200 },
  hitOrganic: {
    dur: 0.14,
    sample: "foleyWood",
    body: 108,
    air: 0.038,
    grain: 0.018,
    gain: 0.21,
    gate: 0.035,
    lowpass: 1800,
    recordGain: 0.32,
  },
  hitStone: { dur: 0.16, sample: "wood", body: 124, air: 0.05, grain: 0.04, gain: 0.2, gate: 0.035, lowpass: 2400 },
  hitCrystal: {
    dur: 0.17,
    sample: "glass",
    body: 523,
    air: 0.045,
    grain: 0.022,
    gain: 0.18,
    gate: 0.035,
    lowpass: 5200,
  },
  hitEnergy: { dur: 0.14, sample: "soft", body: 196, air: 0.11, grain: 0.02, gain: 0.2, gate: 0.035, lowpass: 1800 },
  organic: { dur: 0.29, sample: "flesh", body: 104, air: 0.09, grain: 0.06, gain: 0.24, gate: 0.035, lowpass: 2200 },
  armor: { dur: 0.38, sample: "plate", body: 146, air: 0.08, grain: 0.05, gain: 0.26, gate: 0.04, lowpass: 2600 },
  glass: { dur: 0.4, sample: "glass", body: 660, air: 0.09, grain: 0.1, gain: 0.23, gate: 0.045, lowpass: 5400 },
  debris: { dur: 0.42, sample: "wood", body: 128, air: 0.1, grain: 0.09, gain: 0.24, gate: 0.04, lowpass: 2400 },
  boom: {
    dur: 0.55,
    sample: "heavy",
    body: 64,
    air: 0.3,
    grain: 0.1,
    gain: 0.42,
    gate: 0.08,
    lowpass: 2200,
    modal: "brass",
    subDrop: 0.45,
  },
  smallboom: {
    dur: 0.28,
    sample: "heavy",
    body: 168,
    air: 0.22,
    grain: 0.14,
    gain: 0.3,
    gate: 0.055,
    lowpass: 3100,
    modal: "brass",
    subDrop: 0.24,
  },
  bigkill: {
    dur: 0.65,
    sample: "plate",
    body: 112,
    air: 0.26,
    grain: 0.15,
    gain: 0.4,
    gate: 0.12,
    lowpass: 3000,
    modal: "brass",
    subDrop: 0.55,
  },
  bSlam: {
    dur: 0.56,
    sample: "plate",
    body: 78,
    air: 0.2,
    grain: 0.09,
    gain: 0.38,
    gate: 0.1,
    lowpass: 2400,
    modal: "brass",
    subDrop: 0.5,
  },
  thud: {
    dur: 0.42,
    sample: "wood",
    body: 72,
    air: 0.16,
    grain: 0.06,
    gain: 0.32,
    gate: 0.08,
    lowpass: 1700,
    modal: "wood",
    subDrop: 0.42,
  },
  bNova: {
    dur: 0.82,
    sample: "plate",
    body: 196,
    air: 0.24,
    grain: 0.08,
    gain: 0.36,
    gate: 0.14,
    lowpass: 3200,
    modal: "brass",
    bellToll: true,
  },
  enrage: {
    dur: 0.88,
    sample: "plate",
    body: 164,
    air: 0.24,
    grain: 0.09,
    gain: 0.36,
    gate: 0.16,
    lowpass: 2900,
    modal: "brass",
    bellToll: true,
  },
  die: {
    dur: 1.1,
    sample: "glass",
    body: 392,
    air: 0.28,
    grain: 0.18,
    gain: 0.36,
    gate: 0.3,
    lowpass: 3600,
    modal: "crystal",
    sigh: true,
  },
  windHeavy: {
    dur: 0.58,
    sample: "wood",
    body: 118,
    air: 0.32,
    grain: 0.12,
    gain: 0.25,
    gate: 0.12,
    lowpass: 1900,
    warn: true,
    modal: "wood",
    creak: true,
  },
  windSlash: {
    dur: 0.42,
    sample: "glass",
    body: 740,
    air: 0.14,
    grain: 0.06,
    gain: 0.24,
    gate: 0.1,
    lowpass: 5400,
    warn: true,
    modal: "crystal",
  },
  blinkWarn: {
    dur: 0.46,
    sample: "glass",
    body: 680,
    air: 0.18,
    grain: 0.05,
    gain: 0.23,
    gate: 0.1,
    lowpass: 5200,
    warn: true,
    modal: "crystal",
  },
  windLeap: {
    dur: 0.38,
    sample: "grass",
    body: 215,
    air: 0.22,
    grain: 0.04,
    gain: 0.22,
    gate: 0.1,
    lowpass: 2400,
    warn: true,
    modal: "wood",
  },
  lock: {
    dur: 0.34,
    sample: "metal",
    body: 540,
    air: 0.05,
    grain: 0.12,
    gain: 0.22,
    gate: 0.1,
    lowpass: 3800,
    warn: true,
    modal: "brass",
    ratchet: true,
  },
  servo: {
    dur: 0.38,
    sample: "metal",
    body: 460,
    air: 0.07,
    grain: 0.14,
    gain: 0.22,
    gate: 0.1,
    lowpass: 3500,
    warn: true,
    modal: "brass",
    ratchet: true,
  },
  fuse: {
    dur: 0.52,
    sample: "cinder",
    body: 320,
    air: 0.38,
    grain: 0.26,
    arc: 0.18,
    gain: 0.23,
    gate: 0.12,
    lowpass: 4200,
    warn: true,
  },
  beam: {
    dur: 0.72,
    sample: "glass",
    body: 580,
    air: 0.14,
    grain: 0.05,
    gain: 0.26,
    gate: 0.14,
    lowpass: 5200,
    warn: true,
    modal: "crystal",
  },
  beamSmall: {
    dur: 0.52,
    sample: "glass",
    body: 690,
    air: 0.12,
    grain: 0.04,
    gain: 0.22,
    gate: 0.12,
    lowpass: 5600,
    warn: true,
    modal: "crystal",
  },
  block: {
    dur: 0.17,
    sample: "foleyMetal",
    body: 294,
    air: 0.05,
    grain: 0.016,
    gain: 0.21,
    gate: 0.075,
    lowpass: 3400,
    recordGain: 0.52,
    modal: "brass",
  },
  resist: {
    dur: 0.16,
    sample: "foleyGlass",
    body: 450,
    air: 0.04,
    grain: 0.014,
    gain: 0.17,
    gate: 0.14,
    lowpass: 3900,
    recordGain: 0.44,
    modal: "crystal",
  },
  guardUp: {
    dur: 0.34,
    sample: "stone",
    body: 168,
    air: 0.06,
    grain: 0.06,
    gain: 0.26,
    gate: 0.06,
    lowpass: 2200,
    modal: "wood",
  },
  plant: {
    dur: 0.28,
    sample: "stone",
    body: 142,
    air: 0.05,
    grain: 0.05,
    gain: 0.24,
    gate: 0.06,
    lowpass: 2000,
    modal: "wood",
  },
  guardBreak: {
    dur: 0.44,
    sample: "plate",
    body: 392,
    air: 0.12,
    grain: 0.18,
    gain: 0.3,
    gate: 0.08,
    lowpass: 4200,
    modal: "brass",
  },
  shield: {
    dur: 0.48,
    sample: "glass",
    body: 740,
    air: 0.12,
    grain: 0.16,
    gain: 0.28,
    gate: 0.08,
    lowpass: 5800,
    modal: "crystal",
  },
  shieldUp: {
    dur: 0.46,
    sample: "glass",
    body: 523,
    air: 0.09,
    grain: 0.02,
    gain: 0.22,
    gate: 0.1,
    lowpass: 4800,
    modal: "crystal",
    ascend: true,
  },
  wind: { dur: 0.42, sample: "soft", body: 196, air: 0.24, grain: 0.04, gain: 0.2, gate: 0.09, lowpass: 2200 },
  // Voices that used to fall through to a generic family and sounded wrong for their action.
  // Bell Wave: a low struck-bell toll with a wide air tail instead of the coin-pickup chime.
  surge: {
    dur: 0.62,
    sample: "metal",
    body: 98,
    air: 0.2,
    grain: 0.03,
    gain: 0.27,
    gate: 0.12,
    lowpass: 2600,
    modal: "brass",
    subDrop: 0.18,
  },
  // Helper Wisps: a quiet glassy flick, well under the main weapon's report.
  wing: { dur: 0.09, sample: "glass", body: 880, air: 0.14, grain: 0.02, gain: 0.07, gate: 0.05, lowpass: 5600 },
  // Mortar lob: a hollow launch thump rather than a gunshot.
  lob: { dur: 0.24, sample: "wood", body: 88, air: 0.16, grain: 0.05, gain: 0.19, gate: 0.06, lowpass: 1500 },
  // Enemy bullets popped by the player's clears: a light soft pop instead of a heavy armour clang.
  bulletPop: { dur: 0.08, sample: "soft", body: 420, air: 0.14, grain: 0.02, gain: 0.09, gate: 0.04, lowpass: 4400 },
  // Charging enemies: a heavy rushing lunge; the burrowing mole grinds stone as it drills.
  ram: { dur: 0.3, sample: "heavy", body: 92, air: 0.24, grain: 0.06, gain: 0.21, gate: 0.08, lowpass: 2000 },
  ramDrill: { dur: 0.34, sample: "stone", body: 118, air: 0.12, grain: 0.22, gain: 0.2, gate: 0.08, lowpass: 2400 },
  windDrill: { dur: 0.5, sample: "stone", body: 104, air: 0.18, grain: 0.2, gain: 0.17, gate: 0.12, lowpass: 2000 },
  warning: {
    dur: 0.65,
    sample: "plate",
    body: 494,
    air: 0.09,
    grain: 0.05,
    gain: 0.24,
    gate: 0.14,
    warn: true,
    lowpass: 3400,
    modal: "brass",
  },
  ui: {
    dur: 0.11,
    sample: "wood",
    body: 330,
    air: 0.02,
    grain: 0.012,
    gain: 0.13,
    gate: 0.055,
    lowpass: 2500,
    modal: "wood",
  },
  reward: {
    dur: 0.52,
    sample: "glass",
    body: 659,
    air: 0.025,
    grain: 0.012,
    gain: 0.2,
    gate: 0.08,
    lowpass: 4800,
    modal: "crystal",
  },
  step: {
    dur: 0.21,
    sample: "stone",
    body: 136,
    air: 0.045,
    grain: 0.022,
    gain: 0.21,
    gate: 0.045,
    lowpass: 2200,
    modal: "wood",
  },
  sparkBlossomMeadow: {
    dur: 0.13,
    sample: "wood",
    body: 260,
    air: 0.05,
    grain: 0.03,
    gain: 0.14,
    gate: 0.055,
    lowpass: 2800,
    modal: "wood",
  },
  sparkSnowRidge: {
    dur: 0.15,
    sample: "glass",
    body: 680,
    air: 0.04,
    grain: 0.03,
    gain: 0.14,
    gate: 0.055,
    lowpass: 5400,
    modal: "crystal",
  },
  sparkMossBog: {
    dur: 0.14,
    sample: "flesh",
    body: 145,
    air: 0.04,
    grain: 0.02,
    gain: 0.15,
    gate: 0.055,
    lowpass: 1900,
    modal: "wood",
  },
  sparkStarHall: {
    dur: 0.16,
    sample: "obsidian",
    body: 520,
    air: 0.04,
    grain: 0.02,
    gain: 0.14,
    gate: 0.055,
    lowpass: 4800,
    modal: "crystal",
  },
  sparkEmberHill: {
    dur: 0.14,
    sample: "plate",
    body: 196,
    air: 0.05,
    grain: 0.03,
    gain: 0.15,
    gate: 0.055,
    lowpass: 2600,
    modal: "brass",
  },
  sparkSunDunes: {
    dur: 0.15,
    sample: "sand",
    body: 440,
    air: 0.05,
    grain: 0.03,
    gain: 0.14,
    gate: 0.055,
    lowpass: 4400,
    modal: "crystal",
  },
  /* shots hitting cover: the material of the prop (data/cover-materials.js) */
  // a shot into a blossom crown: a soft leafy thump with a rustle of petals
  coverBlossom: {
    dur: 0.16,
    sample: "soft",
    body: 180,
    air: 0.1,
    grain: 0.05,
    gain: 0.13,
    lowpass: 2600,
    modal: "wood",
    gate: 0.05,
  },
  // a shot into a hay bale: a dry, dull straw thud
  coverHay: {
    dur: 0.13,
    sample: "soft",
    body: 140,
    air: 0.08,
    grain: 0.06,
    gain: 0.13,
    lowpass: 1900,
    modal: "wood",
    gate: 0.05,
  },
  coverStone: {
    dur: 0.12,
    sample: "stone",
    body: 250,
    air: 0.04,
    grain: 0.03,
    gain: 0.14,
    lowpass: 2800,
    modal: "wood",
    gate: 0.05,
  },
  coverSnow: {
    dur: 0.12,
    sample: "soft",
    body: 170,
    air: 0.06,
    grain: 0.02,
    gain: 0.13,
    lowpass: 1900,
    modal: "wood",
    gate: 0.05,
  },
  coverIce: {
    dur: 0.26,
    sample: "glass",
    body: 880,
    air: 0.04,
    grain: 0.02,
    gain: 0.12,
    lowpass: 6200,
    modal: "crystal",
    gate: 0.05,
  },
  coverWood: {
    dur: 0.15,
    sample: "wood",
    body: 205,
    air: 0.03,
    grain: 0.02,
    gain: 0.15,
    lowpass: 2300,
    modal: "wood",
    gate: 0.05,
  },
  coverFungus: {
    dur: 0.14,
    sample: "flesh",
    body: 150,
    air: 0.05,
    grain: 0.02,
    gain: 0.14,
    lowpass: 1700,
    modal: "wood",
    gate: 0.05,
  },
  coverCrystal: {
    dur: 0.36,
    sample: "glass",
    body: 740,
    air: 0.03,
    grain: 0.02,
    gain: 0.12,
    lowpass: 5800,
    modal: "crystal",
    gate: 0.05,
  },
  coverBrass: {
    dur: 0.26,
    sample: "plate",
    body: 392,
    air: 0.03,
    grain: 0.02,
    gain: 0.13,
    lowpass: 3800,
    modal: "brass",
    gate: 0.05,
  },
  coverAnvil: {
    dur: 0.5,
    sample: "metal",
    body: 660,
    air: 0.02,
    grain: 0.01,
    gain: 0.13,
    lowpass: 5200,
    modal: "brass",
    gate: 0.05,
  },
  coverPot: {
    dur: 0.24,
    sample: "wood",
    body: 235,
    air: 0.04,
    grain: 0.02,
    gain: 0.14,
    lowpass: 2600,
    modal: "wood",
    gate: 0.05,
  },
  // Animals and plants leave with a soft sound of what they were made of, never with a clank
  dBuzz: {
    dur: 0.26,
    sample: "soft",
    body: 232,
    air: 0.2,
    grain: 0.02,
    gain: 0.19,
    gate: 0.05,
    lowpass: 2600,
    sigh: true,
  },
  dLeaf: { dur: 0.3, sample: "grass", body: 205, air: 0.3, grain: 0.09, gain: 0.2, gate: 0.05, lowpass: 3400 },
  dFur: {
    dur: 0.3,
    sample: "soft",
    body: 124,
    air: 0.16,
    grain: 0.03,
    gain: 0.23,
    gate: 0.05,
    lowpass: 1700,
    sigh: true,
  },
  dEmber: { dur: 0.36, sample: "cinder", body: 138, air: 0.3, grain: 0.22, gain: 0.21, gate: 0.05, lowpass: 2600 },
  // a seed pod popping open, an ember tossed by hand
  eshotSeed: { dur: 0.15, sample: "wood", body: 300, air: 0.16, grain: 0.03, gain: 0.18, gate: 0.07, lowpass: 2600 },
  eshotEmber: { dur: 0.22, sample: "cinder", body: 150, air: 0.32, grain: 0.18, gain: 0.2, gate: 0.07, lowpass: 2300 },
  // the cinder slinger blows its coal bright, the sun lancer's tip catches the light: short and light, not a heavy wind-up
  windKindle: {
    dur: 0.36,
    sample: "cinder",
    body: 210,
    air: 0.4,
    grain: 0.22,
    gain: 0.2,
    gate: 0.12,
    lowpass: 3200,
    warn: true,
  },
  windGleam: {
    dur: 0.4,
    sample: "glass",
    body: 620,
    air: 0.12,
    grain: 0.05,
    gain: 0.17,
    gate: 0.12,
    lowpass: 5200,
    warn: true,
  },
  // the boar paws the ground faster and faster, and snorts
  windSnort: {
    dur: 0.55,
    sample: "soft",
    body: 84,
    air: 0.34,
    grain: 0.08,
    gain: 0.26,
    gate: 0.12,
    lowpass: 1500,
    warn: true,
    ratchet: true,
  },
  dClockwork: {
    dur: 0.28,
    sample: "plate",
    body: 294,
    air: 0.06,
    grain: 0.08,
    gain: 0.21,
    gate: 0.04,
    lowpass: 3200,
    modal: "brass",
  },
  dConstruct: {
    dur: 0.34,
    sample: "obsidian",
    body: 440,
    air: 0.08,
    grain: 0.04,
    gain: 0.2,
    gate: 0.04,
    lowpass: 4400,
    modal: "crystal",
  },
  room: { dur: 0.8, sample: "soft", body: 76, air: 0.4, grain: 0.09, gain: 0.16, gate: 0.08 },
  rain: { dur: 0.24, model: "rain", body: 1200, gain: 0.16, gate: 0 },
  water: { dur: 0.42, model: "water", body: 260, gain: 0.18, gate: 0 },
  air: { dur: 0.95, model: "air", body: 45, gain: 0.24, gate: 0, hold: true },
  bird: { dur: 0.55, model: "bird", body: 2100, gain: 0.18, gate: 0 },
  insect: { dur: 0.36, model: "insect", body: 3800, gain: 0.14, gate: 0 },
  frog: { dur: 0.46, model: "frog", body: 330, gain: 0.17, gate: 0 },
  galleryChime: { dur: 0.88, model: "ceramic", body: 430, gain: 0.15, gate: 0 },
  kilnResonance: { dur: 1.19, model: "ceramic", body: 126, gain: 0.24, gate: 0 },
  // Blossom Meadow's landmarks (audio/place.js MEADOW_ACCENTS): the windmill's slow wooden creak, a wooden wind
  // chime, the bees of the apiary, the brook and a songbird in the old grove
  millCreak: {
    dur: 0.9,
    sample: "wood",
    body: 150,
    modal: "wood",
    air: 0.05,
    grain: 0.09,
    gain: 0.22,
    gate: 0,
    lowpass: 1500,
    place: true,
  },
  woodChime: {
    dur: 1.2,
    model: "ceramic",
    body: 392,
    gain: 0.16,
    gate: 0,
    place: true,
  },
  beeHum: {
    dur: 1.1,
    model: "buzz",
    body: 220,
    gain: 0.12,
    gate: 0,
    place: true,
  },
  brookBabble: { dur: 0.6, model: "water", body: 420, gain: 0.16, gate: 0, place: true },
  songbird: { dur: 0.7, model: "bird", body: 2700, gain: 0.16, gate: 0, place: true },
  stoneEcho: { dur: 0.67, model: "ceramic", body: 209, gain: 0.18, gate: 0 },
  buzz: { dur: 0.65, model: "buzz", body: 60, gain: 0.14, gate: 0 },
  heavyHit: {
    dur: 0.23,
    sample: "foleyHeavy",
    body: 138,
    air: 0.07,
    grain: 0.025,
    gain: 0.27,
    gate: 0.13,
    lowpass: 3100,
    recordGain: 0.52,
    subDrop: 0.23,
    modal: "wood",
  },
  superCrit: {
    dur: 0.28,
    sample: "plate",
    body: 587,
    air: 0.08,
    grain: 0.06,
    gain: 0.31,
    gate: 0.04,
    lowpass: 6200,
    modal: "crystal",
    critPing: true,
    bellToll: true,
  },
  wave: {
    dur: 0.34,
    sample: "plate",
    body: 210,
    air: 0.1,
    grain: 0.03,
    gain: 0.22,
    gate: 0.15,
    lowpass: 2800,
    modal: "brass",
  },
  spawn: {
    dur: 0.22,
    sample: "soft",
    body: 280,
    air: 0.24,
    grain: 0.03,
    gain: 0.15,
    gate: 0.06,
    lowpass: 3400,
    modal: "crystal",
  },
  reroll: {
    dur: 0.18,
    sample: "grass",
    body: 310,
    air: 0.18,
    grain: 0.08,
    gain: 0.18,
    gate: 0.06,
    lowpass: 3200,
    modal: "wood",
  },
  seal: {
    dur: 0.24,
    sample: "heavy",
    body: 164,
    air: 0.08,
    grain: 0.04,
    gain: 0.22,
    gate: 0.06,
    lowpass: 2200,
    modal: "wood",
    subDrop: 0.22,
  },
  comboEnd: {
    dur: 0.22,
    sample: "wood",
    body: 175,
    air: 0.06,
    grain: 0.02,
    gain: 0.15,
    gate: 0.12,
    lowpass: 1900,
    modal: "wood",
    sigh: true,
  },
  bossIntro: {
    dur: 0.88,
    sample: "plate",
    body: 132,
    air: 0.22,
    grain: 0.06,
    gain: 0.36,
    gate: 0.2,
    lowpass: 2800,
    modal: "brass",
    bellToll: true,
  },
  bossDown: {
    dur: 0.92,
    sample: "plate",
    body: 92,
    air: 0.28,
    grain: 0.14,
    gain: 0.38,
    gate: 0.2,
    lowpass: 2900,
    modal: "brass",
    subDrop: 0.55,
  },
  bcCage: {
    dur: 0.32,
    sample: "plate",
    body: 410,
    air: 0.08,
    grain: 0.05,
    gain: 0.24,
    gate: 0.06,
    lowpass: 4200,
    modal: "brass",
  },
  bcHatch: {
    dur: 0.28,
    sample: "flesh",
    body: 155,
    air: 0.16,
    grain: 0.06,
    gain: 0.22,
    gate: 0.06,
    lowpass: 2200,
    modal: "wood",
  },
  bcBurst: {
    dur: 0.32,
    sample: "flesh",
    body: 128,
    air: 0.22,
    grain: 0.1,
    gain: 0.26,
    gate: 0.06,
    lowpass: 2400,
    modal: "wood",
  },
  bcImplode: {
    dur: 0.44,
    sample: "heavy",
    body: 54,
    air: 0.32,
    grain: 0.1,
    arc: 0.12,
    gain: 0.32,
    gate: 0.08,
    lowpass: 2200,
    modal: "brass",
    subDrop: 0.42,
  },
  milestone: {
    dur: 0.48,
    sample: "glass",
    body: 587,
    air: 0.04,
    grain: 0.015,
    gain: 0.22,
    gate: 0.12,
    lowpass: 5200,
    modal: "crystal",
    ascend: true,
  },
  equip: {
    dur: 0.16,
    sample: "metal",
    body: 380,
    air: 0.04,
    grain: 0.03,
    gain: 0.19,
    gate: 0.06,
    lowpass: 3600,
    modal: "brass",
  },
};
const BOSS_TIMBRE = {
  blossomStag: ["wood", 150, 2400],
  mossQueen: ["flesh", 105, 1800],
  iceCrystal: ["glass", 710, 6500],
  starHeart: ["soft", 165, 1800],
  emberKing: ["wood", 88, 2000],
  sandDragon: ["glass", 440, 4800],
};
const PLACE_FAMILIES = [
  [/lampBuzz|portalHum|gravityHum|^hum$/i, "buzz"],
  [/rainDrop/i, "rain"],
  [/gutter|drip|bubble|blub|mud|gurgle|splash/i, "water"],
  [/cricket|cicada|insect/i, "insect"],
  [/frog/i, "frog"],
  [/bird|owl|heron|chirp/i, "bird"],
  [
    /wind|gust|breeze|hiss|sizzle|dustRush|steamBlast|fumarole|breath|devilMoan|portalWhisper|swell|groan|lavaWarn/i,
    "air",
  ],
  [/boom|avalanche|fall|quake|rubble|heartbeat/i, "boom"],
  [/ice|icicle|glass|crystal|crack|shimmer|creak|reversed/i, "glass"],
  [/spark|cl[au]nk|anvil|metal|vent|charge/i, "armor"],
];
export function physicalProfile(id, arg, place = false) {
  let family = P[id] ? id : "impact";
  if (!place && (id === "hit" || id === "crit")) {
    family = arg?.shield
      ? "hitEnergy"
      : {
          armor: "hitArmor",
          organic: "hitOrganic",
          stone: "hitStone",
          crystal: "hitCrystal",
          energy: "hitEnergy",
        }[actorMaterial(arg?.type)];
    const base = P[family];
    const isCrit = id === "crit";
    const out = {
      ...base,
      family,
      gain: base.gain * (isCrit ? 1.32 : 1),
      body: base.body * (isCrit ? 1.24 : 1),
      lowpass: Math.min(7200, (base.lowpass || 2800) * (isCrit ? 1.38 : 1)),
      ...(isCrit ? { critPing: true } : {}),
    };
    const w = arg?.w;
    if (w === "sparkWand") out.arc = Math.max(out.arc || 0, 0.16);
    else if (w === "fireBellows") out.lowpass = Math.max(1200, out.lowpass * 0.84);
    else if (w === "starSpear" || w === "ringBlade") out.body *= 1.12;
    else if (w === "emberLauncher" || w === "brassShotgun") out.body *= 0.88;
    return out;
  }
  if (place) {
    family =
      P[id]?.place || P[id]?.model === "ceramic"
        ? id
        : (PLACE_FAMILIES.find(([names]) => names.test(id))?.[1] ?? "room");
  } else if (!P[id]) {
    if (/^bw|warn|wind|\block\b|servo|fuse|bWind|bOverdrive|^beam(?:Small)?$/i.test(id)) family = "warning";
    else if (/boom|nova$|slam|thud|quake|collapse|bigkill|die|bRain/i.test(id)) family = "boom";
    else if (/^(?:dSquelch|dCrunch|dPop|hatch|brood|bSummon)/i.test(id)) family = "organic";
    else if (/^dArmor|dClang|block|guard|shield|plant|ram|resist|bRing/i.test(id)) family = "armor";
    else if (/dShatter|frost|freeze|cryo|aIce|bLance|bounce/i.test(id)) family = "glass";
    else if (/^d(?=[A-Z])/.test(id) || /kill/i.test(id)) family = "debris";
    else if (/eshot|snipe|wing|lob|chain/i.test(id))
      family = /Queen|Frost|Crystal|Star/.test(id) ? "sparkWand" : "lanternGun";
    else if (/step|land/.test(id)) family = "step";
    else if (/dash|blink|warp|singPull|devil/i.test(id)) family = "wind";
    else if (/ready|buy|pick|clear|victory|heal|evolve|shard|tribute|bounty|reward|surge|champion|mutator/i.test(id))
      family = "reward";
    else if (/beam|rift|stun|chill|short|zap/i.test(id)) family = "sparkWand";
    else if (/^a[A-Z]/.test(id) || /^ts|^bc|boss|phase|enrage|rumble/i.test(id)) family = "boom";
    else if (/click|hover|deny|offer|reroll|supply|combo|wave|spawn|mend|gadget/i.test(id)) family = "ui";
  }
  const p = { ...P[family], family };
  if (!P[id]) p.body *= 0.84 + (hash(id) % 39) / 100;
  if (id === "heart")
    Object.assign(p, P.organic, { family: "organic", sample: "soft", body: 52, dur: 0.34, gain: 0.19 });
  if (id === "hurt") Object.assign(p, P.organic, { family: "organic", body: 78, gain: 0.38 });
  // Player dash: a short airy swish that ends with the dash (the generic wind voice ran 2.5x longer).
  if (id === "dash") Object.assign(p, { dur: 0.16, body: 246, air: 0.32, gain: 0.17, gate: 0.06, lowpass: 3200 });
  if (id === "dPop") Object.assign(p, { sample: "soft", body: 175, dur: 0.17, gain: 0.16 });
  if (id === "dGhost") Object.assign(p, P.wind, { family: "wind", body: 96, dur: 0.5, gain: 0.18 });
  if (id === "dZap") Object.assign(p, P.sparkWand, { family: "sparkWand", dur: 0.27, gain: 0.23 });
  if (id === "eshotFrost") Object.assign(p, P.glass, { family: "glass", dur: 0.23, gain: 0.22 });
  if (id === "bOverdrive")
    Object.assign(p, P.warning, {
      family: "bOverdrive",
      sample: "plate",
      body: 220,
      dur: 0.84,
      air: 0.18,
      grain: 0.07,
      gain: 0.32,
      warn: true,
      modal: "brass",
      bellToll: true,
    });
  if (id === "bRing")
    Object.assign(p, P.armor, {
      family: "armor",
      sample: "plate",
      body: 320,
      dur: 0.48,
      air: 0.1,
      gain: 0.27,
      modal: "brass",
    });
  if (id === "bSummon")
    Object.assign(p, P.organic, { family: "organic", sample: "flesh", body: 135, dur: 0.52, air: 0.18, gain: 0.26 });
  if (id === "bLance")
    Object.assign(p, P.glass, {
      family: "glass",
      sample: "glass",
      body: 640,
      dur: 0.44,
      air: 0.14,
      gain: 0.26,
      modal: "crystal",
    });
  if (id === "bRain")
    Object.assign(p, P.boom, {
      family: "boom",
      sample: "heavy",
      body: 72,
      dur: 0.58,
      air: 0.28,
      gain: 0.32,
      subDrop: 0.4,
    });
  if (id === "champion")
    Object.assign(p, P.reward, {
      family: "reward",
      sample: "plate",
      body: 360,
      dur: 0.48,
      air: 0.07,
      gain: 0.25,
      modal: "brass",
    });
  if (id === "mutator")
    Object.assign(p, P.reward, {
      family: "reward",
      sample: "obsidian",
      body: 420,
      dur: 0.56,
      air: 0.12,
      gain: 0.26,
      modal: "crystal",
    });
  const source = typeof arg === "string" ? arg : arg?.src,
    identity = BOSS_EFFECTS[source];
  if (!place && identity && /^(b[A-Z]|boss|enrage|phase|bigkill|blink|thud|lob|hatch)/.test(id)) {
    const timbre = BOSS_TIMBRE[source];
    p.family += ":" + source;
    [p.sample, p.body, p.lowpass] = timbre;
    if (source === "iceCrystal" && /^(bSlam|bigkill)$/.test(id)) {
      p.body = 260;
      p.subDrop = 0.24;
    }
    if (id === "bossDown" && source === "iceCrystal") {
      p.body = 64;
      p.lowpass = 1450;
      p.subDrop = 0.45;
    }
    if (id === "hatch") {
      p.dur = 0.4;
      p.air = 0.24;
      p.grain = 0.08;
    }
    if (id.startsWith("blink") && source === "sandDragon") {
      p.air = 0.32;
      p.grain = 0.2;
    }
  }
  if (!place && id === "leap")
    Object.assign(p, P.wind, { family: "leap", sample: "grass", body: 115, dur: 0.2, gain: 0.2 });
  if (!place && id === "hatch" && !identity) Object.assign(p, P.organic, { family: "organic", body: 110 });
  if (!place && id === "lob" && arg?.frost)
    Object.assign(p, P.glass, { family: "frostLob", dur: 0.23, body: 510, gain: 0.22 });
  if (!place && id === "mend")
    Object.assign(
      p,
      source === "healingStone"
        ? { ...P.chain, family: "repairField", body: 280, arc: 0.025, air: 0.08, grain: 0.01, dur: 0.3, gain: 0.18 }
        : {
            ...P.organic,
            family: "menderPulse",
            body: 185,
            recordGain: 0.1,
            air: 0.12,
            grain: 0.015,
            dur: 0.3,
            gain: 0.18,
          },
    );
  if (place && /emberRumble|ventPulse|fumarole|cinderGust/.test(id))
    Object.assign(p, P.air, {
      family: "volcanicAir",
      model: "air",
      dur: id === "emberRumble" ? 1.2 : 0.95,
      gain: 0.25,
    });
  if (place && /rockFall|farBoom/.test(id))
    Object.assign(p, P.boom, {
      family: "rockFall",
      sample: "wood",
      lowpass: 1000,
      body: 55,
      recordGain: 0.18,
      gain: 0.22,
    });
  if (place && id === "heartbeat") p.gain = 0.24;
  if (place && id === "emberPop")
    Object.assign(p, P.impact, { family: "emberPop", sample: "wood", body: 170, lowpass: 1800, dur: 0.17, gain: 0.15 });
  if (place && /owl/i.test(id)) p.body = 470;
  if (place && /heron/i.test(id)) p.body = 780;

  // A few inharmonic material modes identify cues without melodic arcade pitch sweeps.
  if (!place && id === "hover")
    Object.assign(p, P.ui, { family: "ui", dur: 0.035, gain: 0.06, sample: "wood", body: 420 });
  if (!place && id === "bounce") Object.assign(p, P.glass, { family: "glass", dur: 0.11, body: 620, gain: 0.16 });
  if (p.warn) {
    const delay = typeof arg === "number" ? arg : arg?.delay;
    if (Number.isFinite(delay)) p.dur = Math.max(0.12, Math.min(1.5, Math.round(delay * 30) / 30));
  }
  if (family === "step") {
    const ground = String(arg?.ground || "");
    if (/^ice$/.test(ground)) {
      p.sample = "ice";
      p.body = 310;
      p.lowpass = 4200;
    } else if (/snow|frost/.test(ground)) {
      p.sample = "snow";
      p.body = 196;
      p.lowpass = 3000;
    } else if (/grass/.test(ground)) {
      p.sample = "grass";
      p.body = 148;
      p.lowpass = 2200;
    } else if (/acid|peat|mud|water/.test(ground)) {
      // acid pools are wet ground: the bog squelch, not dry grass
      p.sample = "bog";
      p.body = 122;
      p.lowpass = 1900;
    } else if (/sandglass|sand/.test(ground)) {
      p.sample = "sand";
      p.body = 248;
      p.lowpass = 3400;
    } else if (/glass|rift/.test(ground)) {
      p.sample = "obsidian";
      p.body = 320;
      p.lowpass = 4200;
    } else if (/crust|ash/.test(ground)) {
      p.sample = "cinder";
      p.body = 146;
      p.lowpass = 2400;
    } else if (ground === "terracotta") {
      p.sample = "stone";
      p.body = 229;
      p.lowpass = 3400;
    } else if (/flagstone/.test(ground)) {
      p.sample = "slate";
      p.body = 168;
      p.lowpass = 2600;
    } else if (/wood/.test(ground)) {
      p.sample = "timber";
    } else {
      p.sample = "stone";
    }
    if (id === "land") {
      p.dur = 0.26;
      p.gain *= 1.18;
    }
    p.gain *= Math.max(0.5, Math.min(1.2, arg?.v || 1));
  }
  if (place) {
    p.gain *= family === "boom" ? 0.25 : 0.48;
    p.gate = 0;
    p.place = true;
  }
  return p;
}

export { P, hash };
