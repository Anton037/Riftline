// Save store (localStorage key riftline.save.v1): defaults, loading and sanitizing,
// settings, run history, cross-tab sync and backups. It loads without the DOM and main.js (tests/save.test.mjs runs it in Node).

import { logError } from "./error-log.js";
import { own, GAME_VERSION } from "./util.js";
import { bossOrder } from "../data/enemies.js";
import { weaponDefs } from "../data/weapons.js";
import { milestones, workshopModules } from "../data/progression.js";
import { KEEPSAKES, MAX_KEEPSAKES, SHRINE_BURDENS, WAYSIDE_KINDS } from "../data/keepsakes.js";
import { RUN_WAVES } from "../data/biomes.js";
import {
  STOP_KINDS,
  STOP_REWARDS,
  DISCOVERIES,
  GUARDIAN_CHOICES,
  ENDINGS,
  RIFT_START,
  RIFT_MAX,
} from "../data/road.js";
import { upgradeList, upgradesById } from "../data/upgrades.js";
import { BOSS_CARD_CHANCE } from "./boss-cards.js";
import { HUD_CONTROL_IDS, HUD_LIMITS } from "../data/hud.js";

export const SAVE_TEXT_LIMIT = 262_144;

function isReservedKey(key) {
  return key === "__proto__" || key === "constructor" || key === "prototype" || own(Object.prototype, key);
}

function readSaveJson(text) {
  if (typeof text !== "string" || text.length > SAVE_TEXT_LIMIT) return null;
  // Records are copied into ordinary objects. Reserved keys must never reach those assignments.
  return JSON.parse(text.trim(), (key, value) => (isReservedKey(key) ? undefined : value));
}

/* Save loading must never brick the game. Retry without the unfinished run; return null when nothing
   could be used so the caller backs the raw save up and starts a fresh profile or holds it untouched. */
function rlLoadSave(raw) {
  if (!raw || Array.isArray(raw) || raw.game !== "riftline" || raw.v !== 1) return null;
  try {
    return cleanSave(raw);
  } catch (err) {
    logError("load", err);
  }
  try {
    const data = cleanSave({ ...raw, run: null });
    logError("load", "unfinished run discarded: it could not be restored");
    return data;
  } catch (err) {
    logError("load", err);
  }
  return null;
}

/* A save that cannot be used at all (broken JSON, oversized, not an object) is copied to a backup key
   before the fresh profile's first autosave overwrites it — keeping at most the three newest backups. */
function rlBackupSave(text) {
  try {
    const prefix = "riftline.save.v1.backup-",
      existing = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith(prefix)) existing.push(key);
    }
    existing.sort((a, b) => Number(a.slice(prefix.length)) - Number(b.slice(prefix.length)));
    const backupKey = prefix + Math.max(Date.now(), (Number(existing.at(-1)?.slice(prefix.length)) || 0) + 1);
    localStorage.setItem(backupKey, String(text));
    for (const key of existing.slice(0, Math.max(0, existing.length - 2))) localStorage.removeItem(key);
    return backupKey;
  } catch (err) {
    logError("backup", err);
    return null;
  }
}

const RL_SETTING_RANGE = {
  master: [0, 1],
  sfx: [0, 1],
  music: [0, 1],
  hudAlpha: HUD_LIMITS.alpha,
  stickSize: HUD_LIMITS.stick,
};
function rlSettingNum(key, value, def) {
  if (key === "frameRate") return [30, 60, 120].includes(value) ? value : def;
  const [lo, hi] = RL_SETTING_RANGE[key] || [0, 2];
  return cleanNumber(value, def, lo, hi);
}

/* ---- run history: the last 12 runs, shown under Records ---- */
function rlSanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  const out = [],
    ni2 = (value, lo, hi, def = 0) =>
      typeof value === "number" && Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : def;
  for (const entry of history.slice(0, 12)) {
    if (!entry || typeof entry !== "object" || !own(weaponDefs, entry.weapon)) continue;
    out.push({
      t: ni2(entry.t, 0, 9e15),
      weapon: entry.weapon,
      threat: Math.floor(ni2(entry.threat, 0, 5)),
      wave: Math.floor(ni2(entry.wave, 1, 999, 1)),
      outcome: ["win", "dead", "quit"].includes(entry.outcome) ? entry.outcome : "dead",
      endless: !!entry.endless,
      time: Math.round(ni2(entry.time, 0, 1e7)),
      kills: Math.floor(ni2(entry.kills, 0, 1e9)),
      shards: Math.floor(ni2(entry.shards, 0, 1e9)),
      killer: typeof entry.killer === "string" && /^[A-Za-z0-9_-]{1,24}$/.test(entry.killer) ? entry.killer : "",
      build: Array.isArray(entry.build) ? entry.build.filter((id) => own(upgradesById, id)).slice(0, 6) : [],
    });
  }
  return out;
}
function rlRecordRun(data, world, payout, win, abandoned) {
  const up = Object.entries(world.up || {})
    .filter(([id]) => own(upgradesById, id) && !upgradesById[id].repeat)
    .sort((a, b) => upgradesById[b[0]].rarity - upgradesById[a[0]].rarity || b[1] - a[1]);
  const entry = {
    t: Date.now(),
    weapon: world.weapon,
    threat: world.threat,
    wave: win && !world.endless ? RUN_WAVES : world.wave,
    outcome: win ? "win" : abandoned ? "quit" : "dead",
    endless: !!world.endless,
    time: Math.round(world.time),
    kills: world.kills,
    shards: payout,
    killer: (!win && !abandoned && world.lastHit) || "",
    build: up.slice(0, 6).map(([id]) => id),
  };
  data.history = rlSanitizeHistory([entry, ...(data.history || [])]);
}

const SAVE_KEY = "riftline.save.v1",
  defaultSettings = {
    master: 1,
    muted: false,
    sfx: 0.8,
    music: 0.45,
    autoFire: true,
    // phones: hide the browser's bars from the first tap on (off once the player leaves it in Settings)
    fillScreen: true,
    assist: true,
    numbers: true,
    frameRate: 60,
    performanceOverlay: false,
    hudAlpha: 1,
    stickSize: 1,
    stickFixed: false,
    hudLayout: null,
  };

/* A saved button layout: { portrait, landscape }, each null or every control (HUD_CONTROL_IDS) with x and y
   (0..1 of the safe area) and s (its size, HUD_LIMITS.size), plus optional fixed move stick (x, y). */
function cleanHudLayout(raw) {
  raw = asObject(raw);
  const point = (value) => {
      value = asObject(value);
      return Number.isFinite(value.x) && Number.isFinite(value.y)
        ? { x: Math.min(1, Math.max(0, value.x)), y: Math.min(1, Math.max(0, value.y)) }
        : null;
    },
    side = (value) => {
      value = asObject(value);
      const out = {};
      for (const id of HUD_CONTROL_IDS) {
        const at = point(value[id]);
        if (!at) return null;
        out[id] = { ...at, s: cleanNumber(asObject(value[id]).s, 1, ...HUD_LIMITS.size) };
      }
      const stick = point(value.stick);
      if (stick) out.stick = stick;
      return out;
    },
    out = { portrait: side(raw.portrait), landscape: side(raw.landscape) };
  return out.portrait || out.landscape ? out : null;
}
function newSave() {
  return {
    v: 1,
    game: "riftline",
    ver: GAME_VERSION,
    created: Date.now(),
    savedAt: 0,
    shards: 0,
    weapon: "lanternGun",
    weapons: { lanternGun: true },
    threat: 0,
    threatMax: 0,
    workshop: {},
    milestones: {},
    stats: {
      runs: 0,
      kills: 0,
      bestWave: 0,
      clears: 0,
      deaths: 0,
      bosses: {},
      medals: {},
      clearsBy: {},
      bestBy: {},
      hardBy: {},
      legendaries: 0,
      flawless: 0,
      bestClearThreat: -1,
      shardsEarned: 0,
      playTime: 0,
      bestTime: 0,
      evolved: 0,
      bestCombo: 0,
    },
    settings: { ...defaultSettings },
    run: null,
    history: [],
    seen: {},
    road: cleanRoad(null),
  };
}
const cleanNumber = (value, fallback, min = -1 / 0, max = 1 / 0) =>
    typeof value == "number" && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback,
  cleanBool = (value, fallback) => (typeof value == "boolean" ? value : fallback),
  asObject = (value) => (value && typeof value == "object" && !Array.isArray(value) ? value : {});

function cleanRun(raw) {
  if (
    !raw ||
    typeof raw !== "object" ||
    raw.v !== 1 ||
    !own(weaponDefs, raw.weapon) ||
    !Number.isFinite(raw.wave) ||
    raw.wave < 1 ||
    raw.wave > 999 ||
    !Number.isFinite(raw.hp) ||
    raw.hp <= 0
  )
    return null;
  const run = {
    v: 1,
    seed: Number.isFinite(raw.seed) ? raw.seed >>> 0 : 0,
    weapon: raw.weapon,
    threat: Math.floor(cleanNumber(raw.threat, 0, 0, 5)),
    wave: Math.floor(cleanNumber(raw.wave, 1, 1, 999)),
    endless: !!raw.endless,
    up: {},
    hp: Math.max(1, Math.round(cleanNumber(raw.hp, 1, 1, 1e6))),
    shards: Math.floor(cleanNumber(raw.shards, 0, 0, 1e9)),
    shardFrac: cleanNumber(raw.shardFrac, 0, 0, 0.999999),
    kills: Math.floor(cleanNumber(raw.kills, 0, 0, 1e9)),
    time: cleanNumber(raw.time, 0, 0, 1e8),
    rerolls: Math.floor(cleanNumber(raw.rerolls, 0, 0, 99)),
    banished: [],
    banishes: Math.floor(cleanNumber(raw.banishes, 0, 0, 9)),
    revived: !!raw.revived,
    fireBurst: Math.floor(cleanNumber(raw.fireBurst, 0, 0, 100)),
    bossKills: [],
    flawless: Math.floor(cleanNumber(raw.flawless, 0, 0, 1e6)),
    legendaries: Math.floor(cleanNumber(raw.legendaries, 0, 0, 1e6)),
    dmgDealt: Math.floor(cleanNumber(raw.dmgDealt, 0, 0, 1e12)),
    bestCombo: Math.floor(cleanNumber(raw.bestCombo, 0, 0, 1e6)),
    evolved: Math.floor(cleanNumber(raw.evolved, 0, 0, 1e6)),
    bossLuck: cleanNumber(raw.bossLuck, BOSS_CARD_CHANCE, 0, 1),
    broodN: Math.floor(cleanNumber(raw.broodN, 0, 0, 99)),
    tributeN: Math.floor(cleanNumber(raw.tributeN, 0, 0, 99)),
    fangN: Math.floor(cleanNumber(raw.fangN, 0, 0, 99)),
    runStats: { dmgTaken: 0 },
    dmgSrc: {},
    hitLog: [],
    takenBy: {},
    runMedals: [],
  };
  for (const id of Array.isArray(raw.banished) ? raw.banished : [])
    if (own(upgradesById, id) && !run.banished.includes(id) && run.banished.length < 6) run.banished.push(id);
  const rawUp = asObject(raw.up);
  for (const upgrade of upgradeList) {
    const level = Math.floor(cleanNumber(rawUp[upgrade.id], 0, 0, upgrade.max));
    if (level) run.up[upgrade.id] = level;
  }
  const rawBoss = Array.isArray(raw.bossKills) ? raw.bossKills : [];
  // This is an event list: Endless can defeat the same boss more than once.
  run.bossKills = rawBoss.filter((id) => typeof id === "string" && bossOrder.includes(id)).slice(0, 256);
  const rawStats = asObject(raw.runStats);
  run.runStats.dmgTaken = Math.floor(cleanNumber(rawStats.dmgTaken, 0, 0, 1e12));
  const src = asObject(raw.dmgSrc);
  let srcCount = 0;
  for (const key in src) {
    if (srcCount >= 64) break;
    if (/^[A-Za-z0-9_-]{1,24}$/.test(key)) {
      run.dmgSrc[key] = Math.floor(cleanNumber(src[key], 0, 0, 1e12));
      srcCount++;
    }
  }
  const taken = asObject(raw.takenBy);
  let takenCount = 0;
  for (const key in taken) {
    if (takenCount >= 64) break;
    if (/^[A-Za-z0-9_?-]{1,24}$/.test(key)) {
      run.takenBy[key] = cleanNumber(taken[key], 0, 0, 1e12);
      takenCount++;
    }
  }
  if (Array.isArray(raw.hitLog))
    for (const h of raw.hitLog) {
      if (run.hitLog.length >= 12) break;
      if (!h || typeof h !== "object" || typeof h.src !== "string" || !/^[A-Za-z0-9_?-]{1,24}$/.test(h.src)) continue;
      run.hitLog.push({
        t: cleanNumber(h.t, 0, 0, 1e8),
        wave: Math.floor(cleanNumber(h.wave, 1, 1, 1e4)),
        src: h.src,
        dmg: cleanNumber(h.dmg, 0, 0, 1e9),
        chip: !!h.chip,
        n: Math.max(1, Math.floor(cleanNumber(h.n, 1, 1, 1e6))),
      });
    }
  if (Array.isArray(raw.runMedals))
    for (const m of raw.runMedals) {
      if (run.runMedals.length >= 64) break;
      if (!m || typeof m !== "object" || !bossOrder.includes(m.id) || typeof m.name !== "string") continue;
      run.runMedals.push({
        id: m.id,
        name: m.name.slice(0, 40),
        medal: Math.floor(cleanNumber(m.medal, 1, 1, 3)),
        secs: Math.round(cleanNumber(m.secs, 0, 0, 1e6)),
        par: Math.round(cleanNumber(m.par, 0, 0, 1e6)),
      });
    }
  // wayside keepsakes, a shrine burden still owed, and a visitor waiting now
  if (Array.isArray(raw.keep))
    run.keep = [...new Set(raw.keep.filter((id) => typeof id === "string" && own(KEEPSAKES, id)))].slice(
      0,
      MAX_KEEPSAKES,
    );
  const burden = asObject(raw.burden);
  if (own(SHRINE_BURDENS, burden.kind) && burden.kind !== "wound")
    run.burden = { kind: burden.kind, waves: Math.floor(cleanNumber(burden.waves, 0, 1, 2)) };
  const wayside = asObject(raw.wayside);
  if (Number.isInteger(wayside.cycle) && own(WAYSIDE_KINDS, wayside.kind))
    run.wayside = {
      cycle: Math.floor(cleanNumber(wayside.cycle, 0, 0, 999)),
      kind: wayside.kind,
      x: cleanNumber(wayside.x, 0, -40, 40),
      y: cleanNumber(wayside.y, 0, -40, 40),
    };
  // between two areas: the storybook interlude (runs saved before 5.18 stood at the old Roadside Forge, "anvil")
  if (raw.interlude === true || Array.isArray(raw.anvil)) run.interlude = true;
  if (Array.isArray(raw.offer)) {
    const offer = [
      ...new Set(raw.offer.filter((id) => own(upgradesById, id) && (!upgradesById[id].boss || raw.offerBoss))),
    ].slice(0, 5);
    if (offer.length) {
      run.offer = offer;
      run.offerBoss = !!raw.offerBoss;
      if (own(STOP_KINDS, raw.offerKind)) run.offerKind = raw.offerKind;
      if (Number.isInteger(raw.offerRng) && raw.offerRng >= 0 && raw.offerRng <= 0xffffffff)
        run.offerRng = raw.offerRng;
    }
  }
  // The Lantern Road (core/road.js): the map of this land, the stop the Keeper stands at, the rift, the Guardian
  // boons of this journey, and what was carried in from earlier journeys
  if (raw.atRoad === true) run.atRoad = true;
  if (own(STOP_KINDS, raw.stopKind)) run.stopKind = raw.stopKind;
  if (own(STOP_REWARDS, raw.stopReward)) run.stopReward = raw.stopReward;
  run.rift = Math.floor(cleanNumber(raw.rift, RIFT_START, 0, RIFT_MAX));
  run.tinkerFriend = !!raw.tinkerFriend;
  run.found = cleanFound(raw.found);
  run.memory = cleanMemory(raw.memory);
  if (Array.isArray(raw.boons))
    run.boons = [
      ...new Set(
        raw.boons.filter((key) => {
          if (typeof key !== "string") return false;
          const [g, way] = key.split(":");
          return own(GUARDIAN_CHOICES, g) && (way === "kindle" || way === "take");
        }),
      ),
    ].slice(0, 12);
  const road = asObject(raw.road);
  if (Number.isInteger(road.cycle) && road.cycle >= 0 && road.cycle < 200 && Array.isArray(road.path))
    run.road = {
      cycle: road.cycle,
      rift: Math.floor(cleanNumber(road.rift, RIFT_START, 0, RIFT_MAX)),
      path: road.path.filter((i) => Number.isInteger(i) && i >= 0 && i < 3).slice(0, 7),
      kinds: Array.isArray(road.kinds) ? road.kinds.filter((k) => own(STOP_KINDS, k)).slice(0, 7) : [],
    };
  return run;
}
const cleanFound = (raw) =>
  Array.isArray(raw) ? [...new Set(raw.filter((id) => DISCOVERIES.some((d) => d.id === id)))] : [];
function cleanMemory(raw) {
  const out = {};
  raw = asObject(raw);
  for (const g of Object.keys(GUARDIAN_CHOICES)) if (raw[g] === "kindle" || raw[g] === "take") out[g] = raw[g];
  return out;
}
// What the Lantern Road remembers between journeys: discovered stops, each Guardian's last choice, the endings
// reached, the Guardians calmed in all, and the journeys walked
function cleanRoad(raw) {
  raw = asObject(raw);
  return {
    found: cleanFound(raw.found),
    memory: cleanMemory(raw.memory),
    endings: Array.isArray(raw.endings) ? [...new Set(raw.endings.filter((id) => own(ENDINGS, id)))] : [],
    calmed: Math.floor(cleanNumber(raw.calmed, 0, 0, 1e6)),
    journeys: Math.floor(cleanNumber(raw.journeys, 0, 0, 1e6)),
    best: Math.floor(cleanNumber(raw.best, 0, 0, 6)),
  };
}
/* 5.18.0: Storm Court became Blossom Meadow. Saves from before keep every record by renaming the old ids
   (as keys and as values, also inside "tip_" style keys) before the save is cleaned. */
const LEGACY_IDS = {
  stormCourt: "blossomMeadow",
  stormWarden: "blossomStag",
  sparkMoth: "bumbleBee",
  coilWalker: "hedgehog",
  voltGunner: "snapdragon",
  thunderMortar: "acornLobber",
  stormCarrier: "hiveBalloon",
  arcCage: "brambleSnare",
  shorted: "pollen",
  shock: "pollen",
};
const LEGACY_ID_RE = new RegExp(`(^|_)(${Object.keys(LEGACY_IDS).join("|")})$`);
const renameLegacy = (text) => text.replace(LEGACY_ID_RE, (_, lead, id) => lead + LEGACY_IDS[id]);
function migrateLegacyIds(value, depth = 0) {
  if (typeof value === "string") return renameLegacy(value);
  if (!value || typeof value !== "object" || depth > 6) return value;
  if (Array.isArray(value)) return value.map((item) => migrateLegacyIds(item, depth + 1));
  const out = {};
  for (const key of Object.keys(value)) {
    const id = renameLegacy(key);
    // A record already stored under the new id wins over its legacy twin.
    if (id !== key && own(value, id)) continue;
    out[id] = migrateLegacyIds(value[key], depth + 1);
  }
  return out;
}
function cleanSave(input) {
  let fresh = newSave(),
    raw = migrateLegacyIds(asObject(input)),
    save = fresh;
  save.created = cleanNumber(raw.created, fresh.created);
  save.savedAt = cleanNumber(raw.savedAt, 0);
  save.shards = Math.floor(cleanNumber(raw.shards, 0, 0, 1e9));
  for (let id in weaponDefs) {
    if (asObject(raw.weapons)[id] === true) {
      save.weapons[id] = true;
    }
  }
  save.weapons.lanternGun = true;
  save.weapon = own(weaponDefs, raw.weapon) && save.weapons[raw.weapon] ? raw.weapon : "lanternGun";
  save.threatMax = Math.floor(cleanNumber(raw.threatMax, 0, 0, 5));
  save.threat = Math.floor(cleanNumber(raw.threat, 0, 0, save.threatMax));
  for (let mod of workshopModules) {
    let level = Math.floor(cleanNumber(asObject(raw.workshop)[mod.id], 0, 0, mod.costs.length));
    if (level) {
      save.workshop[mod.id] = level;
    }
  }
  for (let milestone of milestones) {
    if (asObject(raw.milestones)[milestone.id] === true) {
      save.milestones[milestone.id] = true;
    }
  }
  let rawStats = asObject(raw.stats),
    stats = fresh.stats;
  for (let key of [
    "runs",
    "kills",
    "bestWave",
    "clears",
    "deaths",
    "legendaries",
    "flawless",
    "shardsEarned",
    "playTime",
    "bestTime",
    "evolved",
    "bestCombo",
  ])
    stats[key] = cleanNumber(rawStats[key], 0, 0, 1e12);
  stats.bestClearThreat = Math.floor(cleanNumber(rawStats.bestClearThreat, -1, -1, 5));
  for (let key of ["bosses", "clearsBy", "bestBy", "hardBy"]) {
    let rawMap = asObject(rawStats[key]);
    let count = 0;
    for (let id in rawMap) {
      if (count >= 64) break;
      if (/^[A-Za-z0-9_-]{2,24}$/.test(id)) {
        stats[key][id] = cleanNumber(rawMap[id], 0, 0, 1e9);
        count++;
      }
    }
  }
  {
    const rawMedals = asObject(rawStats.medals);
    let count = 0;
    for (const id in rawMedals) {
      if (count >= 64) break;
      if (!/^[A-Za-z0-9_-]{2,24}$/.test(id)) continue;
      const m = asObject(rawMedals[id]),
        medal = Math.floor(cleanNumber(m.medal, 0, 0, 3));
      if (medal >= 1) {
        stats.medals[id] = { medal, secs: cleanNumber(m.secs, 0, 0, 1e5), damage: cleanNumber(m.damage, 0, 0, 1e9) };
        count++;
      }
    }
  }
  let rawSettings = asObject(raw.settings);
  for (let key in defaultSettings) {
    let def = defaultSettings[key];
    if (key === "hudLayout") {
      save.settings.hudLayout = cleanHudLayout(rawSettings.hudLayout);
    } else if (typeof def == "boolean") {
      save.settings[key] = cleanBool(rawSettings[key], def);
    } else if (typeof def == "number") {
      save.settings[key] = rlSettingNum(key, rawSettings[key], def);
    } else {
      save.settings[key] = def;
    }
  }
  save.run = cleanRun(raw.run);
  save.history = rlSanitizeHistory(raw.history);
  save.road = cleanRoad(raw.road);
  // 5.15.0: saves from before weapon mastery have no hardBy; the run history still remembers recent clears
  for (const entry of save.history)
    if (entry.outcome === "win" && !entry.endless)
      save.stats.hardBy[entry.weapon] = Math.max(save.stats.hardBy[entry.weapon] ?? 0, entry.threat || 0);
  let seenCount = 0;
  for (const [id, value] of Object.entries(asObject(raw.seen))) {
    if (seenCount >= 128) break;
    if (
      value === true &&
      !isReservedKey(id) &&
      (id === "tutorial" || /^(tip_|news_|story_)[A-Za-z0-9_.-]{1,40}$/.test(id))
    ) {
      save.seen[id] = true;
      seenCount++;
    }
  }
  return save;
}

/* A save written by a newer build keeps fields this build does not know, so an older tab does not
   silently discard newer progress. A run this build cannot play is kept until this build starts one. */
const KEPT_PARTS = ["weapons", "workshop", "milestones", "stats", "settings"],
  KEPT_KEY = /^[A-Za-z0-9_-]{1,40}$/;
function newerVersion(ver) {
  if (typeof ver !== "string") return false;
  const a = ver.split(".").map(Number),
    b = String(GAME_VERSION).split(".").map(Number);
  for (let i = 0; i < 3; i++) {
    if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) return false;
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}
function keptOf(raw) {
  raw = asObject(raw);
  if (!newerVersion(raw.ver)) return null;
  const known = newSave(),
    kept = { ver: raw.ver },
    extra = (from, isKnown) => {
      const out = {};
      let count = 0;
      for (const key of Object.keys(asObject(from))) {
        if (count >= 64) break;
        if (KEPT_KEY.test(key) && !isReservedKey(key) && !isKnown(key)) {
          out[key] = from[key];
          count++;
        }
      }
      return count ? out : null;
    },
    knownIn = {
      weapons: (id) => own(weaponDefs, id),
      workshop: (id) => workshopModules.some((mod) => mod.id === id),
      milestones: (id) => milestones.some((m) => m.id === id),
      stats: (key) => own(known.stats, key),
      settings: (key) => own(defaultSettings, key),
    };
  kept.top = extra(raw, (key) => own(known, key));
  for (const part of KEPT_PARTS) kept[part] = extra(raw[part], knownIn[part]);
  let playable = null;
  try {
    playable = cleanRun(raw.run);
  } catch {}
  if (raw.run && typeof raw.run === "object" && !Array.isArray(raw.run) && !playable) kept.run = raw.run;
  return kept;
}
function withKept(data, kept) {
  if (!kept) return data;
  const out = { ...kept.top, ...data, ver: kept.ver };
  for (const part of KEPT_PARTS) if (kept[part]) out[part] = { ...kept[part], ...data[part] };
  if (kept.run && data.run === null) out.run = kept.run;
  return out;
}
const safeStorage = {
    ok: null,
    get(key) {
      try {
        return globalThis.localStorage ? localStorage.getItem(key) : null;
      } catch {
        this.ok = false;
        return null;
      }
    },
    set(key, value) {
      try {
        localStorage.setItem(key, value);
        this.ok = true;
        return true;
      } catch (err) {
        if (this.ok !== false) {
          logError("storage", err);
        }
        this.ok = false;
        return false;
      }
    },
    del(key) {
      try {
        localStorage.removeItem(key);
      } catch {}
    },
  },
  SaveStore = class {
    constructor() {
      let data = null,
        text = safeStorage.get(SAVE_KEY);
      this.raw = text;
      if (text)
        try {
          data = readSaveJson(text);
        } catch (err) {
          logError("load", err);
        }
      let loaded = data && typeof data == "object" ? rlLoadSave(data) : null;
      this.corruptBackupKey = null;
      this.corruptBackupRaw = null;
      if (text && !loaded) {
        const backupKey = rlBackupSave(text);
        this.held = !backupKey;
        if (backupKey) {
          this.corruptBackupKey = backupKey;
          this.corruptBackupRaw = String(text);
        }
      }
      this.data = loaded || newSave();
      this.rememberLocalFields();
      this.kept = loaded ? keptOf(data) : null;
      this.persistent = safeStorage.get(SAVE_KEY) !== null || safeStorage.set("riftline.probe", "1");
      safeStorage.del("riftline.probe");
    }
    listBackups() {
      const prefix = "riftline.save.v1.backup-";
      const out = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith(prefix)) {
            out.push({ key, ts: Number(key.slice(prefix.length)) || 0 });
          }
        }
      } catch {}
      return out.sort((a, b) => b.ts - a.ts);
    }
    getBackup(key) {
      if (!key) return this.corruptBackupRaw || null;
      try {
        return localStorage.getItem(key) || (key === this.corruptBackupKey ? this.corruptBackupRaw : null);
      } catch {
        return key === this.corruptBackupKey ? this.corruptBackupRaw : null;
      }
    }
    get storageOk() {
      return safeStorage.ok !== false && !this.held;
    }
    text(indent) {
      return JSON.stringify(withKept(this.data, this.kept), null, indent);
    }
    rememberLocalFields() {
      this.savedRun = this.data.run;
      this.savedSettings = { ...this.data.settings };
      this.savedSeen = { ...this.data.seen };
    }
    // A background tab can autosave before its storage event is delivered.
    syncForeign() {
      const text = safeStorage.get(SAVE_KEY);
      if (text === this.raw || !text) return false;
      let data = null;
      try {
        data = readSaveJson(text);
      } catch {}
      if (!data || typeof data != "object") return false;
      const mine = this.data,
        fresh = rlLoadSave(data);
      if (!fresh || typeof fresh != "object") return false;
      this.kept = keptOf(data);
      const { savedRun, savedSettings, savedSeen } = this;
      this.data = fresh;
      this.rememberLocalFields();
      // Checkpoints and HUD layouts are replaced as units. Keep edits that have yet to be saved.
      if (mine.run !== savedRun) fresh.run = mine.run;
      for (const key of Object.keys(mine.settings)) {
        if (mine.settings[key] !== savedSettings[key]) fresh.settings[key] = mine.settings[key];
      }
      for (const key of Object.keys(mine.seen)) {
        if (mine.seen[key] !== savedSeen[key]) fresh.seen[key] = mine.seen[key];
      }
      this.raw = text;
      return true;
    }
    save(reason) {
      const replacing = reason === "import" || reason === "reset";
      if (!replacing) this.syncForeign();
      if (reason === "reset") this.kept = null;
      if (this.kept && this.data.run !== null) this.kept.run = null;
      this.data.savedAt = Date.now();
      let text = this.text();
      if (text.length > SAVE_TEXT_LIMIT) return false;
      // Explicitly confirmed replacements may recover a held save. Autosaves never overwrite it.
      const written = (!this.held || replacing) && safeStorage.set(SAVE_KEY, text);
      if (written) {
        this.raw = text;
        this.rememberLocalFields();
      }
      if (written && replacing) this.held = false;
      if (replacing && !written) return false;
      return !!written;
    }
    parse(text) {
      try {
        const data = readSaveJson(text);
        if (!data || data.game !== "riftline" || data.v !== 1) return { ok: false };
        return {
          ok: true,
          data: cleanSave(data),
          kept: keptOf(data),
        };
      } catch {
        return { ok: false };
      }
    }
    restore(parsed, reason = "import") {
      if (!parsed?.ok) return false;
      const previous = {
        data: this.data,
        kept: this.kept,
      };
      this.data = parsed.data;
      this.kept = parsed.kept || null;
      if (this.save(reason)) return true;
      this.data = previous.data;
      this.kept = previous.kept;
      return false;
    }
    reset() {
      const data = newSave();
      data.settings = this.data.settings;
      return this.restore({ ok: true, data }, "reset");
    }
    resetSettings() {
      this.syncForeign();
      this.data.settings = { ...defaultSettings };
      this.save("settings");
    }
  };

export { SaveStore, SAVE_KEY, rlRecordRun, cleanRun, newSave, defaultSettings };
