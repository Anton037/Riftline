// Render production sound voices in an OfflineAudioContext for verification.
import { SoundEngine } from "../../src/audio/sound.js";
import {
  BEAM_VOICE,
  RL_DEATH_FAMILY,
  RL_SFX_VOICES,
  ROOM_TONE_LEVEL,
  makeSeeded,
  trackInfo,
} from "../../src/audio/sound-data.js";
import { BOSS_EFFECTS } from "../../src/data/combat-effects.js";
import { musicImpact, musicTrack, scoreBiomes } from "../../src/audio/score.js";
import { PLACE_IDS } from "../../src/audio/place.js";

/* 2.9.0: what the music flood test throws at the engine (sound id, argument): every weapon, deaths, blasts */
const RL_FLOOD = [
  ...RL_SFX_VOICES.map((id) => [id]),
  ["boom"],
  ["hurt"],
  ["fireBurst"],
  ["hit"],
  ["heavyHit"],
  ["block"],
  ["crit"],
  ["kill", 1.8],
  ["dSquelch", 1.6],
  ["dClang", 1.6],
  ["dConstruct", 1.6],
  ["bigkill"],
  ["bSlam", "blossomStag"],
  ["eshotBoss"],
];

export function rlSoundCatalog() {
  const list = [],
    add = (name, spec) => list.push({ name, spec }),
    ids = (names, arg) => names.forEach((id) => add(id + (arg !== undefined ? ":" + arg : ""), { id, arg }));
  ids(RL_SFX_VOICES);
  for (const type of ["hedgehog", "smallBug", "starHeart", "iceCrystal", "starGhost"])
    for (const id of ["hit", "crit"]) add(`${id}:${type}`, { id, arg: { type } });
  add("hit:shield", { id: "hit", arg: { type: "hedgehog", shield: true } });
  ids([
    "block",
    "guardBreak",
    "shieldPop",
    "lob",
    "blinkWarn",
    "blink",
    "heart",
    "evolve",
    "hit",
    "heavyHit",
    "crit",
    "bigkill",
    "boom",
    "smallboom",
    "hurt",
    "shield",
    "shieldUp",
    "dash",
    "fireBurst",
    "novaReady",
    "shard",
    "heal",
    "eshot",
    "snipe",
    "eshotDrone",
    "eshotTurret",
    "eshotBoss",
    "eshotStag",
    "eshotQueen",
    "eshotStar",
    "eshotCrystal",
    "eshotEmberKing",
    "eshotDragon",
    "eshotSeed",
    "eshotEmber",
    "bwBramble",
    "bwRift",
    "aGlass",
    "leap",
    "eshotWeaver",
    "eshotCarrier",
    "eshotFrost",
    "tcPyro",
    "tsPyro",
    "forgeGift",
    "bwCryo",
    "bwAcid",
    "bwFlame",
    "bwFlare",
    "warn",
    "fuse",
    "spawn",
    "wave",
    "boss",
    "click",
    "devilNear",
    "warp",
    "mend",
    "chill",
    "stun",
    "champion",
    "rumble",
    "ready",
    "buy",
    "deny",
    "die",
    "hurtChip",
    "revive",
    "victory",
    "thud",
    "beam",
    "hover",
    "reroll",
    "offer",
    "pick",
    "cleared",
    "bossCleared",
  ]);
  ids(["kill"], 1.8);
  for (const placeId of PLACE_IDS) add("place:" + placeId, { id: "place", arg: { id: placeId } });
  ids(["stun"], "riftburst");
  ids(["combo"], 6);
  ids(["surge"], 1);
  ids(["cleared"], true);
  for (const id of new Set(Object.values(RL_DEATH_FAMILY))) ids([id], 1.6);
  ids([
    "windHeavy",
    "windSnort",
    "windSlash",
    "windDrill",
    "windLeap",
    "lock",
    "servo",
    "plant",
    "guardUp",
    "ram",
    "ramDrill",
    "beamSmall",
    "freeze",
    "chain",
    "wing",
    "bounce",
    "supply",
    "bounty",
    "comboEnd",
    "enrage",
    "phase",
    "bossDown",
    "anvil",
    "seal",
    "equip",
    "milestone",
    "superCrit",
  ]);
  ids(["hatch"], 0);
  ids(["hatch"], 1);
  ids(["singThrow", "singPull", "singCollapse", "gadgetReady", "gadgetNo", "resist"]);
  ids(["mutator"], "volatile");
  ids(["aQuake", "aLava", "aIce", "aAcid", "aRift"], 2);
  ids(["aFire"], 1);
  ids(["aPollen"], 1.6);
  ids(["shortFizz", "graze", "heatShatter", "corrode", "singe", "glare"]);
  for (const boss of Object.keys(BOSS_EFFECTS)) {
    ids(["bossIntro"], boss);
    for (const id of [
      "bWind",
      "bRing",
      "bSlam",
      "bSummon",
      "bNova",
      "bLance",
      "bRain",
      "bOverdrive",
      "enrage",
      "bossDown",
    ])
      ids([id], boss);
  }
  for (const source of [
    ...Object.keys(BOSS_EFFECTS),
    "blinkBlade",
    "starGhost",
    "bogHopper",
    "starSpider",
    "mushroomNest",
  ])
    for (const id of ["blink", "blinkWarn", "thud", "lob", "hatch"])
      add(`${id}:${source}`, { id, arg: { src: source } });
  for (const source of ["healingStone", "mossHealer"]) add(`mend:${source}`, { id: "mend", arg: source });
  for (const rarity of [1, 2, 3, 4, 5, 6]) ids(["pick"], rarity);
  for (const ground of ["terracotta", "frost", "ice", "mud", "glass", "acid", "crust", "sandglass"])
    add("step:" + ground, { id: "step", arg: { ground } });
  add("land:crust", { id: "land", arg: { ground: "crust" } });
  ids(["sparkBlossomMeadow", "sparkSnowRidge", "sparkMossBog", "sparkStarHall", "sparkEmberHill", "sparkSunDunes"]);
  ids(["bcCage", "bcLock", "bcShatter", "bcHatch", "bcBurst", "bcImplode"]);
  for (const biome of Object.keys(ROOM_TONE_LEVEL)) add("tone:" + biome, { tone: biome, stopAt: 1.0, fade: 0.25 });
  for (const biome of scoreBiomes)
    for (const music of ["fight", "boss"]) add(`music:${biome}:${music}`, { music, biome });
  add("music:victory", { music: "victory", biome: "blossomMeadow" });
  add("music:defeat", { music: "defeat", biome: "blossomMeadow" });
  return list;
}

/* Test hook: schedules `loops` loops of a track (nothing is rendered) and returns the counters of the voice
     budget and the log of every voice. */
function musicBudget(spec) {
  let Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext,
    ctx = new Offline(1, 44100, 44100),
    engine = new SoundEngine(),
    info = trackInfo(spec.music, spec.biome),
    len = 60 / info.bpm / 4;
  engine.budgetOnly = spec.renderGraph !== true;
  engine.attach(ctx, { room: false });
  engine.sfxVol = 1;
  engine.mode = spec.music;
  engine.biome = spec.biome;
  engine.playKind = spec.music;
  engine.playBiome = spec.biome;
  engine.intensity = spec.intensity != null ? spec.intensity : 1;
  engine.heat = spec.heat || 0;
  engine.mixFor(spec.music);
  engine.musicLog = [];
  for (let n = 0; n < info.steps * (spec.loops || 1); n++) {
    engine.simT = n * len;
    engine.cycle = Math.floor(n / info.steps);
    engine.note(n % info.steps, engine.simT);
    for (let k = 0; k < (spec.flood || 0); k++) {
      engine.last = Object.create(null);
      let flood = RL_FLOOD[(n * 7 + k) % RL_FLOOD.length];
      engine.play(flood[0], flood[1]);
    }
  }
  engine.simT = null;
  return {
    steps: info.steps * (spec.loops || 1),
    seconds: info.steps * (spec.loops || 1) * len,
    scheduled: engine.musicScheduled,
    skipped: engine.musicSkipped,
    shed: engine.musicShed,
    peak: engine.musicPeak,
    dropped: engine.dropped,
    failed: !!engine.failed,
    log: engine.musicLog,
  };
}
/* Test hook: render one sound (or a bed, or a stretch of music) offline: mono, 44.1 kHz. */
async function renderOffline(spec, seconds = 2) {
  let Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext,
    ctx = new Offline(spec.stereo ? 2 : 1, Math.ceil(44100 * (seconds + 0.35)), 44100),
    engine = new SoundEngine(),
    base = 0;
  if (spec.bloom === false) engine.bloom = false;
  const seeded = (fn) => {
    if (spec.seed == null) return fn();
    const random = Math.random;
    Math.random = makeSeeded(spec.seed);
    try {
      return fn();
    } finally {
      Math.random = random;
    }
  };
  seeded(() => engine.attach(ctx, { room: spec.room !== false }));
  await Promise.all([engine.physical.ready, engine.instruments.ready, engine.ambience.ready, engine.scape?.ready]);
  engine.sfxVol = 1;
  if (spec.vol) engine.setVolumes(spec.vol.sfx ?? 1, spec.vol.mus ?? engine.musVol, spec.vol.amb ?? engine.ambVol);
  if (spec.burst)
    for (let i = 1; i < spec.burst.n; i++)
      ctx.suspend(0.25 + i * spec.burst.interval).then(() => {
        engine.play(spec.burst.id, spec.burst.arg);
        ctx.resume();
      });
  if (spec.quietAt != null)
    ctx.suspend(0.25 + spec.quietAt).then(() => {
      engine.quietOld(ctx.currentTime);
      ctx.resume();
    });
  ctx.suspend(0.25).then(() => {
    base = ctx.currentTime;
    if (spec.tone) {
      engine.startTone(spec.tone);
      engine.stopTone(spec.tone, spec.stopAt || 1.0, spec.fade || 0.25);
    } else if (spec.music) {
      engine.mode = spec.music;
      engine.biome = spec.biome;
      engine.playKind = spec.music;
      engine.playBiome = spec.biome;
      engine.intensity = spec.intensity != null ? spec.intensity : 0.9;
      engine.heat = spec.heat || 0;
      if (spec.log) engine.musicLog = [];
      let info = trackInfo(spec.music, spec.biome),
        len = 60 / info.bpm / 4,
        first = (spec.fromBar || 0) * 16;
      engine.fade.gain.value = musicTrack(spec.music, spec.biome).gain;
      engine.mixFor(spec.music);
      seeded(() => {
        if (!spec.noBed) engine.startMusicBed(spec.music, spec.biome, 0.05);
        if (spec.impact) musicImpact(engine, spec.biome, 0);
        for (
          let n = 0, t = 0;
          t < Math.min(seconds - 0.25, spec.musicEnd != null ? spec.musicEnd : 1e9);
          n++, t += len
        ) {
          engine.simT = base + t;
          engine.cycle = Math.floor((first + n) / info.steps);
          engine.note((first + n) % info.steps, base + t);
          if (spec.flood)
            for (let k = 0; k < 30; k++) {
              engine.last = Object.create(null);
              let flood = RL_FLOOD[(n * 7 + k) % RL_FLOOD.length];
              engine.play(flood[0], flood[1]);
            }
        }
      });
      engine.simT = null;
    } else if (spec.burst) {
      engine.play(spec.burst.id, spec.burst.arg);
    } else if (spec.noise) {
      engine.noise(spec.noise.dur, spec.noise.vol, spec.noise.opts || {});
    } else {
      seeded(() => engine.play(spec.id, spec.arg));
    }
    ctx.resume();
  });
  let buffer = await ctx.startRendering(),
    data = buffer.getChannelData(0),
    peak = 0,
    sum = 0,
    finite = true;
  for (let i = 0; i < data.length; i++) {
    let v = data[i];
    if (!Number.isFinite(v)) {
      finite = false;
      break;
    }
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
  }
  let last = 0;
  for (let i = data.length - 1; i >= 0; i--)
    if (Math.abs(data[i]) > 1e-3) {
      last = i / 44100 - base;
      break;
    }
  return {
    finite,
    peak,
    rms: Math.sqrt(sum / data.length),
    length: data.length / 44100 - base,
    lastAudible: last,
    maxEnd: engine.maxEnd - base,
    dropped: engine.dropped,
    musicScheduled: engine.musicScheduled,
    musicSkipped: engine.musicSkipped,
    musicShed: engine.musicShed,
    musicPeak: engine.musicPeak,
    musicLog: engine.musicLog,
    bpm: spec.music ? trackInfo(spec.music, spec.biome).bpm : 0,
    failed: !!engine.failed,
    physicalReady: !!engine.physical.bank,
    samples: spec.wav ? Array.from(data.subarray(Math.round(base * 44100))) : null,
    samplesR: spec.wav && spec.stereo ? Array.from(buffer.getChannelData(1).subarray(Math.round(base * 44100))) : null,
  };
}
export function installAudioProbes() {
  Object.assign(SoundEngine, { catalog: rlSoundCatalog, trackInfo, musicBudget, renderOffline });
}
