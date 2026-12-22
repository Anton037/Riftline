// Voice lookup tables, room/noise DSP generators and catalog builders for SoundEngine.

import { WEAPON_EFFECTS, BEAM_EFFECTS, attackSurface } from "../data/combat-effects.js";
import { musicTrack } from "./score.js";

// Every supported weapon has an explicit sound identity.
export const RL_SFX_VOICES = Object.keys(WEAPON_EFFECTS);
export const rlShotSfx = (id) => WEAPON_EFFECTS[id]?.shot || "lanternGun";

export const RL_BIOME_SPARK = {
  blossomMeadow: "sparkBlossomMeadow",
  snowRidge: "sparkSnowRidge",
  mossBog: "sparkMossBog",
  starHall: "sparkStarHall",
  emberHill: "sparkEmberHill",
  sunDunes: "sparkSunDunes",
};

/* Each of the 31 enemy types dies with a voice of what it is made of: fur, leaves, wings, embers, squish, shell,
   armour, clockwork, crystal or ghost. Bosses and champions keep "bigkill". */
export const RL_DEATH_FAMILY = {
  bumbleBee: "dBuzz",
  smallBug: "dPop",
  littlePod: "dPop",
  sporePod: "dSquelch",
  mushroomNest: "dSquelch",
  bogHopper: "dSquelch",
  mossHealer: "dSquelch",
  ironGolem: "dArmor",
  blinkBlade: "dArmor",
  shieldGuard: "dFur",
  burrowMole: "dFur",
  acornLobber: "dLeaf",
  dartSprite: "dZap",
  crystalTower: "dConstruct",
  watchTower: "dZap",
  starGhost: "dGhost",
  starSpider: "dGhost",
  hedgehog: "dFur",
  snapdragon: "dLeaf",
  bombMaker: "dRattle",
  firePot: "dEmber",
  wildBoar: "dFur",
  hiveBalloon: "dBuzz",
  mineCart: "dClockwork",
  longshot: "dClang",
  healingStone: "dConstruct",
  frostSkater: "dFur",
  cinderSlinger: "dEmber",
  sandScarab: "dPop",
  sunLancer: "dConstruct",
  astralOrb: "dGhost",
};

/* wind-up voices of the "charge" event (enemy types and the bosses that charge) */
export const RL_CHARGE_VOICE = {
  ironGolem: "windHeavy",
  wildBoar: "windSnort",
  cinderSlinger: "windKindle",
  sunLancer: "windGleam",
  blinkBlade: "windSlash",
  burrowMole: "windDrill",
  bogHopper: "windLeap",
  // short aim beats: a glassy shimmer on Star Hall's rift shards and Snow Ridge's ice runners, a dry scuffle in the sand
  dartSprite: "windSlash",
  frostSkater: "windSlash",
  sandScarab: "windLeap",
  blossomStag: "bWind",
  iceCrystal: "bWind",
  emberKing: "bWind",
};

/* the "edash" event: the lunge itself */
export const RL_DASH_VOICE = {
  wildBoar: "ram",
  blinkBlade: "ram",
  burrowMole: "ramDrill",
  starGhost: "blink",
  frostSkater: "ram",
};

/* boss attack telegraphs (event "bossAtk"); null: another event of the same attack already sounds
   (charge, beamWarn, blinkWarn, lob, thud) */
export const RL_BOSS_ATK = {
  charge: null,
  ring: "bRing",
  petalVolley: "bRing",
  stomp: "bSlam",
  summon: "bSummon",
  spiral: "bRing",
  burst: "bRing",
  eggs: "bSummon",
  frostbeam: null,
  teleport: null,
  frostnova: "bNova",
  icelances: "bLance",
  glacier: "bSlam",
  iceshards: "bLance",
  cross: "bRing",
  rain: "bRain",
  // Ember King attacks (the cinder fan's eshots sound themselves; the charge and magma bombs have their own events)
  barrage: null,
  firestorm: "bSummon",
  // Sand Dragon attacks (rise and sandstorm blinkWarn/blink and thud sound themselves; lance uses beamWarn)
  rise: null,
  shards: "bLance",
  sunlance: null,
  sandstorm: null,
  // The Overdrive attacks (they also sound the Overdrive alarm, bOverdrive)
  briarRows: "bLance",
  whiteout: "bNova",
  plague: "bSummon",
  collapse: "bRain",
  noon: "bRain",
};

// The warning voice of a beam by its skin (the rest keep "beam" / "beamSmall")
export const BEAM_VOICE = Object.fromEntries(Object.entries(BEAM_EFFECTS).map(([id, effect]) => [id, effect.warning]));
export const RL_OVERDRIVE = new Set(["briarRows", "whiteout", "plague", "collapse", "firestorm", "noon"]);
export const BOSS_WARNING_VOICES = new Set(Object.values(RL_BOSS_ATK).filter(Boolean));

/* The voice of the blast of an attack zone, by its kind and, where the kind is shared, its maker (the same
   choice as the look in render/attacks-view.js); null: the generic explosion ("boom"). 3.32.0: a blast that chills (a
   Frost mortar's shell) cracks like ice whatever its kind */
export function attackVoice(kind, src, biome, chill) {
  if (kind === "pollen" && !chill) return "aPollen";
  if (kind === "volatile" && !chill) return null;
  return (
    {
      crack: "aQuake",
      lavaCrack: "aLava",
      molten: "aLava",
      frost: "aIce",
      acid: "aAcid",
      rift: "aRift",
      burn: "aFire",
      glass: "aGlass",
    }[attackSurface(kind, src, biome, chill)] || null
  );
}

/* How far the music dips for the big hits (gain factor 1 - x, about 100 ms; the music goes on) */
export const MUSIC_DUCK = {
  fireBurst: 0.29,
  bossIntro: 0.29,
  bOverdrive: 0.29,
  enrage: 0.29,
  die: 0.22,
  boom: 0.11,
  surge: 0.1,
  bigkill: 0.15,
  hurt: 0.12,
  bossDown: 0.2,
  phase: 0.16,
  boss: 0.14,
  mutator: 0.14,
  evolve: 0.24,
  aQuake: 0.1,
  aRift: 0.1,
  aLava: 0.08,
  aIce: 0.08,
  aGlass: 0.08,
  bcShatter: 0.06,
  guardBreak: 0.08,
  thud: 0.08,
  singCollapse: 0.11,
  bcImplode: 0.11,
  bSlam: 0.12,
  starSpear: 0.06,
  brassShotgun: 0.05,
  emberLauncher: 0.05,
  forgeGift: 0.08,
  cleared: 0.24,
  bossCleared: 0.34,
  victory: 0.38,
  milestone: 0.22,
};

/* The room of the big sounds (send level to the sound reverb); its size follows the biome (SFX_ROOM_BIOME). */
export const SFX_ROOM = {
  boom: 0.3,
  surge: 0.3,
  singCollapse: 0.35,
  singPull: 0.25,
  bcImplode: 0.3,
  bcCage: 0.15,
  bcShatter: 0.15,
  fireBurst: 0.3,
  bigkill: 0.35,
  die: 0.3,
  bossIntro: 0.35,
  bossDown: 0.4,
  bSlam: 0.3,
  enrage: 0.3,
  phase: 0.25,
  emberLauncher: 0.15,
  starSpear: 0.15,
  thud: 0.25,
  evolve: 0.3,
  cleared: 0.28,
  bossCleared: 0.36,
  milestone: 0.26,
  victory: 0.35,
  mutator: 0.35,
  bOverdrive: 0.3,
  aQuake: 0.3,
  aLava: 0.25,
  aIce: 0.35,
  aAcid: 0.15,
  aRift: 0.35,
  aGlass: 0.28,
  aFire: 0.15,
  aPollen: 0.2,
};

/* How much room each biome gives the sounds: Snow Ridge and Star Hall are vast, Moss Bog damp, Ember Hill a crater bowl. */
export const SFX_ROOM_BIOME = {
  blossomMeadow: 0.28,
  snowRidge: 0.5,
  mossBog: 0.2,
  starHall: 0.55,
  emberHill: 0.32,
  sunDunes: 0.3,
};

export const ROOM_TONE_LEVEL = {
  blossomMeadow: 0.023,
  snowRidge: 0.025,
  mossBog: 0.022,
  starHall: 0.024,
  emberHill: 0.027,
  sunDunes: 0.024,
};

// [Hz, gain]: the sampled room tone of a biome whose recording is mostly inaudible low rumble is high-passed and
// made up in level. Blossom Meadow's open-field wind bed carries most of its energy in low rumble, so it is
// high-passed and lifted to sit level with the other biomes between accents.
export const ROOM_TONE_HIGHPASS = { blossomMeadow: [110, 2.2] };

export const ROOM_TONE_RECIPES = {
  blossomMeadow: [238, 2.1, 0.08, 65, 1280],
  snowRidge: [940, 1.7, 0.053, 113, 2810],
  mossBog: [387, 1.3, 0.119, 83, 1460],
  starHall: [510, 3.7, 0.072, 94, 1860],
  sunDunes: [729, 1.5, 0.103, 109, 2390],
  emberHill: [189, 1.2, 0.067, 71, 1110],
};

// The default of the Ambience slider; at it the atmospheres of the music play at the level they had before
export const AMB_REF = 0.8;
export const MUSIC_SCALE = 0.65;
/* The output level after the limiter, and a fixed lift of the whole world mix (sfx, music, ambience) ahead of
     the glue compressor: a busy fight lands near -19 dBFS RMS, the usual level of web and mobile games. */
export const MASTER_LEVEL = 1;
export const MIX_DRIVE = 2;
export const MAX_VOICES = 24;
export const MAX_MUSIC_VOICES = 44;
export const MUSIC_RESERVE = 8;
// How long the notes of the old track take to fade out when the track changes (SoundEngine.quietOld)
export const QUIET_FADE = 0.25;
// A track that ends into silence (a cleared wave) rings out over RING_OUT seconds in its own room
export const RING_OUT = 2.6;
// A change to another track (the pause menu, back home, defeat) fades the old one over SWAP_FADE first
export const SWAP_FADE = 0.6;

/* sounds that are never dropped in favour of others when the voice limit is reached */
export const KEY_SOUNDS = new Set([
  "mutator",
  "surge",
  "bOverdrive",
  "hurt",
  "die",
  "victory",
  "boss",
  "bossIntro",
  "bossDown",
  "enrage",
  "phase",
  "fireBurst",
  "guardBreak",
  "cleared",
  "bossCleared",
  "evolve",
  "bigkill",
  "heart",
  "pick",
]);

// Threat cues keep their existing timbres and a voice when routine combat is busy.
export const THREAT_WARNING_VOICES = new Set([
  "lock",
  "fuse",
  ...Object.values(RL_CHARGE_VOICE),
  "servo",
  "beam",
  "beamSmall",
  ...Object.values(BEAM_VOICE),
]);

/* a small seeded random generator (0..1) for the offline test renders */
export function makeSeeded(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/* Acoustic chamber impulse response: discrete stereo early reflections + two-band air-absorbed late tail
   (highs decay faster than warm low-mids like real wood & stone, avoiding synthetic white-noise fizz). */
const impulseCache = Object.create(null);
const EARLY_TAPS = [
  [0.0085, 0.36, 0.18],
  [0.0132, 0.16, 0.34],
  [0.0191, 0.28, 0.14],
  [0.0247, 0.13, 0.27],
  [0.0315, 0.22, 0.12],
  [0.0384, 0.11, 0.21],
  [0.0458, 0.17, 0.15],
];
export function roomImpulse(ctx, seconds) {
  let key = ctx.sampleRate + ":" + seconds;
  if (impulseCache[key]) return impulseCache[key];
  let sr = ctx.sampleRate,
    len = Math.round(sr * seconds),
    preDelay = Math.round(sr * 0.006),
    random = makeSeeded(0x2b00 + Math.round(seconds * 100)),
    buf = (impulseCache[key] = ctx.createBuffer(2, len, sr));
  for (let ch = 0; ch < 2; ch++) {
    let data = buf.getChannelData(ch),
      warm = 0,
      air = 0;
    for (let i = preDelay; i < len; i++) {
      let t = (i - preDelay) / Math.max(1, len - preDelay),
        w = random() * 2 - 1;
      warm = warm * (0.76 + 0.2 * t) + w * (0.24 - 0.2 * t);
      air = air * (0.35 + 0.55 * t) + w * (0.65 - 0.55 * t);
      let attack = i - preDelay < 260 ? (i - preDelay) / 260 : 1;
      let tail = warm * Math.pow(1 - t, 2.15) * 1.65 + (air - warm) * Math.pow(1 - t, 5.2) * 0.55;
      data[i] = tail * attack;
    }
    for (let k = 0; k < EARLY_TAPS.length; k++) {
      let [sec, gL, gR] = EARLY_TAPS[k],
        idx = Math.round(sec * sr),
        g = (ch === 0 ? gL : gR) * (k % 2 ? -0.45 : 0.45);
      if (idx + 6 < len) {
        // Softly lowpassed 5-sample reflection tap
        data[idx] += g * 0.35;
        data[idx + 1] += g * 0.65;
        data[idx + 2] += g * 0.5;
        data[idx + 3] += g * 0.25;
        data[idx + 4] += g * 0.1;
      }
    }
  }
  return buf;
}

/* Six seconds of pink (-3 dB per octave, Paul Kellet's filter) or brown (-6 dB per octave) noise, made once
   per sample rate. */
const colorCache = Object.create(null);
export function colorNoise(ctx, color) {
  const key = color + ":" + ctx.sampleRate;
  if (colorCache[key]) return colorCache[key];
  const len = Math.round(ctx.sampleRate * 6),
    fadeN = Math.round(ctx.sampleRate * 0.05),
    raw = new Float32Array(len + fadeN),
    random = makeSeeded(color === "brown" ? 0xb2057 : 0x91c4);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0,
    last = 0,
    sum = 0;
  for (let i = 0; i < raw.length; i++) {
    const w = random() * 2 - 1;
    if (color === "brown") {
      last = (last + 0.02 * w) / 1.02;
      raw[i] = last;
    } else {
      b0 = 0.99886 * b0 + w * 0.0555179;
      b1 = 0.99332 * b1 + w * 0.0750759;
      b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856;
      b4 = 0.55 * b4 + w * 0.5329522;
      b5 = -0.7616 * b5 - w * 0.016898;
      raw[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362;
      b6 = w * 0.115926;
    }
  }
  const buf = (colorCache[key] = ctx.createBuffer(1, len, ctx.sampleRate)),
    data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    const t = i < fadeN ? i / fadeN : 1;
    data[i] = raw[i] * Math.sqrt(t) + (i < fadeN ? raw[len + i] * Math.sqrt(1 - t) : 0);
    sum += data[i] * data[i];
  }
  const gain = 0.58 / Math.sqrt(sum / len || 1);
  for (let i = 0; i < len; i++) data[i] *= gain;
  return buf;
}

/* soft clipper curve: linear up to 0.7, then a smooth knee towards 0.98 (input is clamped to +-1, so
   the output never exceeds 0.93) */
export function softClipCurve() {
  let n = 2049,
    curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let x = (i / (n - 1)) * 2 - 1,
      a = Math.abs(x);
    curve[i] = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
  }
  return curve;
}

export function trackInfo(kind, biome) {
  if (kind === "fight" || kind === "boss" || kind === "menu" || kind === "victory" || kind === "defeat") {
    const track = musicTrack(kind, biome);
    return { bpm: track.bpm, steps: track.bars * 16, gain: track.gain, jumpStep: track.jumpStep ?? 16 };
  }
  return { bpm: 84, steps: 256 };
}
