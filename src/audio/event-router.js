import { localStep } from "./local.js";
import { coverHitAt } from "../data/cover-materials.js";
import { scoreScaleMidi } from "./score.js";
import {
  rlShotSfx,
  RL_DEATH_FAMILY,
  attackVoice,
  RL_DASH_VOICE,
  BEAM_VOICE,
  RL_CHARGE_VOICE,
  RL_BIOME_SPARK,
  RL_BOSS_ATK,
  RL_OVERDRIVE,
} from "./sound-data.js";
import { shotVoiceFor } from "../data/combat-effects.js";
import { upgradesById } from "../data/upgrades.js";
import { CREATURE_VOICE, playCreature } from "./soundscape.js";

/* The arrival signature of each biome: [scale degree, octave, length, instrument, level, delay, pan, lowpass].
   Played in the new biome's own key, so Blossom Meadow greets you with a flute's birdsong over plucked strings, Snow Ridge sparkles down like snowfall, Moss Bog croaks low and warm, Ember
   Hill calls with horns, Sun Dunes sings an oboe ornament and Star Hall rises on harp and celesta. */
export const ARRIVAL_CHIMES = {
  blossomMeadow: [
    [0, 12, 0.34, "pizz", 0.05, 0, -0.22, 3200],
    [4, 24, 0.22, "flute", 0.05, 0.08, 0.18, 4800],
    [7, 24, 0.22, "flute", 0.048, 0.16, 0.18, 4800],
    [9, 24, 0.7, "flute", 0.046, 0.24, 0.2, 4800],
  ],
  snowRidge: [
    [7, 24, 0.5, "celesta", 0.05, 0, 0.3, 5200],
    [4, 24, 0.5, "celesta", 0.046, 0.12, -0.2, 5200],
    [2, 24, 0.55, "kalimba", 0.046, 0.24, 0.15, 4800],
    [0, 24, 0.8, "flute", 0.044, 0.34, -0.05, 4200],
  ],
  mossBog: [
    [0, 0, 0.5, "bassoon", 0.06, 0, -0.18, 1800],
    [4, 12, 0.32, "marimba", 0.05, 0.14, 0.2, 3400],
    [2, 12, 0.32, "marimba", 0.046, 0.24, -0.1, 3400],
    [4, 12, 0.7, "reed", 0.046, 0.36, 0.1, 3000],
  ],
  emberHill: [
    [0, 0, 0.6, "tuba", 0.06, 0, -0.1, 1600],
    [0, 12, 0.5, "brass", 0.054, 0.1, -0.2, 2400],
    [4, 12, 0.5, "trumpet", 0.046, 0.2, 0.2, 2800],
    [0, 24, 0.6, "trumpet", 0.042, 0.32, 0.05, 3000],
  ],
  sunDunes: [
    [0, 12, 0.22, "oboe", 0.05, 0, 0.1, 3600],
    [1, 12, 0.22, "oboe", 0.048, 0.1, 0.1, 3600],
    [2, 12, 0.7, "oboe", 0.05, 0.2, 0.1, 3600],
    [4, 12, 0.5, "harp", 0.046, 0.12, -0.25, 3800],
  ],
  starHall: [
    [0, 12, 0.6, "harp", 0.05, 0, -0.3, 3800],
    [4, 12, 0.6, "harp", 0.046, 0.09, -0.1, 3800],
    [7, 12, 0.6, "celesta", 0.046, 0.18, 0.1, 4800],
    [2, 24, 1.0, "violin", 0.036, 0.26, 0.3, 4200],
  ],
};

/* A cleared wave: the music rings out (SoundEngine.syncTrack) and the place answers in its own voice, a few
   soft notes that ring on for one to two seconds in the biome's room: a wooden chime in the orchard breeze, sleigh-bell
   celesta over snow, a marimba and reed by the bog, a low horn over the forge, a harp and oboe in the dunes and
   a slow harp and violin under the stars. [deg, oct, dur, wave, vol, delay, pan, lp]; the last is added when
   flawless. place: a sound of the place that settles with it (audio/place.js). */
export const CLEAR_CUES = {
  blossomMeadow: {
    notes: [
      [0, 12, 1.5, "harp", 0.044, 0, -0.2, 3600],
      [4, 24, 1.1, "flute", 0.04, 0.05, 0.3, 4800],
      [7, 12, 1.2, "pizz", 0.044, 0.17, -0.25, 3400],
      [9, 24, 1.3, "flute", 0.038, 0.33, 0.15, 4800],
      [7, 24, 1.5, "harp", 0.042, 0.52, -0.05, 4000],
    ],
    flawless: [0, 36, 1.3, "celesta", 0.032, 0.72, 0.3, 5600],
    place: ["woodChime", 0.5],
  },
  snowRidge: {
    notes: [
      [7, 24, 1.2, "celesta", 0.046, 0, 0.3, 5400],
      [4, 24, 1.2, "celesta", 0.042, 0.1, -0.2, 5400],
      [2, 24, 1.2, "kalimba", 0.042, 0.2, 0.15, 4800],
      [0, 12, 2.0, "flute", 0.04, 0.3, -0.05, 3600],
    ],
    flawless: [0, 36, 1.6, "celesta", 0.032, 0.5, 0.25, 6000],
    place: ["icicles", 0.45],
  },
  mossBog: {
    notes: [
      [0, 0, 1.4, "bassoon", 0.046, 0, -0.15, 1600],
      [0, 12, 0.9, "marimba", 0.046, 0.06, 0.2, 3200],
      [4, 12, 0.9, "marimba", 0.042, 0.18, -0.15, 3200],
      [7, 12, 1.0, "marimba", 0.04, 0.3, 0.1, 3200],
      [4, 12, 1.8, "reed", 0.038, 0.42, 0, 2800],
    ],
    flawless: [0, 24, 1.2, "marimba", 0.036, 0.56, 0.25, 3600],
    place: ["frogChorus", 0.45],
  },
  emberHill: {
    notes: [
      [0, 0, 1.8, "tuba", 0.05, 0, -0.1, 1400],
      [0, 12, 1.5, "brass", 0.042, 0.08, -0.2, 2200],
      [4, 12, 1.4, "trumpet", 0.036, 0.2, 0.2, 2600],
      [7, 12, 1.8, "brass", 0.036, 0.34, 0.05, 2400],
    ],
    flawless: [0, 24, 1.6, "trumpet", 0.032, 0.5, 0.2, 2800],
    place: ["emberPop", 0.4],
  },
  sunDunes: {
    notes: [
      [0, 12, 1.0, "harp", 0.044, 0, -0.25, 3800],
      [2, 12, 1.0, "harp", 0.042, 0.09, -0.05, 3800],
      [4, 12, 1.1, "harp", 0.042, 0.18, 0.15, 3800],
      [7, 12, 1.9, "oboe", 0.04, 0.3, 0.1, 3400],
    ],
    flawless: [0, 24, 1.4, "harp", 0.034, 0.5, 0.3, 4200],
    place: ["glassPing", 0.4],
  },
  starHall: {
    notes: [
      [0, 12, 1.6, "harp", 0.044, 0, -0.3, 3800],
      [4, 12, 1.6, "harp", 0.04, 0.14, -0.1, 3800],
      [7, 12, 1.6, "celesta", 0.04, 0.28, 0.1, 4800],
      [2, 24, 2.2, "violin", 0.032, 0.4, 0.3, 4000],
    ],
    flawless: [4, 24, 1.8, "celesta", 0.032, 0.6, 0.25, 5200],
    place: ["shimmer", 0.45],
  },
};

function clearCue(engine, flawless, note) {
  const biome = CLEAR_CUES[engine.biome] ? engine.biome : "blossomMeadow";
  const cue = CLEAR_CUES[biome];
  const notes = flawless ? [...cue.notes, cue.flawless] : cue.notes;
  for (const [deg, oct, dur, wave, vol, delay, pan, lp] of notes)
    engine.tone(note(scoreScaleMidi(biome, deg, oct)), dur, wave, vol, {
      at: delay,
      attack: 0.012,
      lp,
      pan,
      rev: 0.34,
    });
  const [id, g] = cue.place;
  engine.placePlay?.(id, { g, pan: 0 });
}

function arrivalChime(biome, bell) {
  const notes = ARRIVAL_CHIMES[biome] || ARRIVAL_CHIMES.blossomMeadow;
  for (const [deg, oct, dur, wave, vol, delay, pan, lp] of notes)
    bell(scoreScaleMidi(biome, deg, oct), dur, wave, vol, delay, pan, lp);
}

/* Restrained, differentiated musical chimes quantized to the active biome's modal scale via scoreScaleMidi.
     Ordinary UI clicks and rerolls stay clean physical foley with no redundant chime overlay. */
export function _cozyChime(engine, id, arg) {
  const note = (midi) => 440 * 2 ** ((midi - 69) / 12);
  const m = (deg, oct = 24) => scoreScaleMidi(engine.biome, deg, oct);
  const bell = (midi, dur, wave, vol, delay = 0, pan = null, lp = 3800) =>
    engine.tone(note(midi), dur, wave, vol, {
      at: delay,
      attack: 0.008,
      lp,
      pan: pan != null ? pan : engine.curPan || 0,
      rev: 0.16,
    });
  switch (id) {
    case "superCrit":
      if (engine.gate("chime:superCrit", 0.06) && rewardTurn(engine, id)) {
        bell(m(4, 24), 0.16, "celesta", 0.036, 0, null, 5200);
        bell(m(6, 24), 0.22, "celesta", 0.032, 0.038, null, 5600);
      }
      break;
    case "glassLand":
      // a dash landing on Star Hall's glass floor: one soft celesta note of the hall's scale, ringing out
      if (engine.gate("chime:glass", 0.25)) {
        const deg = [0, 2, 4, 7][Math.floor(Math.random() * 4)];
        engine.tone(note(m(deg, 24)), 0.9, "celesta", 0.026, { at: 0, attack: 0.01, lp: 5200, pan: 0, rev: 0.4 });
      }
      break;
    case "deny":
    case "gadgetNo":
      if (engine.gate("chime:deny", 0.08)) {
        bell(m(1, 12), 0.1, "marimba", 0.042, 0, -0.1, 2200);
        bell(m(0, 12), 0.13, "marimba", 0.038, 0.06, 0.1, 1900);
      }
      break;
    case "offer":
      if (engine.gate("chime:offer", 0.12)) {
        bell(m(0, 12), 0.22, "harp", 0.044, 0, -0.18);
        bell(m(4, 24), 0.28, "celesta", 0.04, 0.075, 0.18);
      }
      break;
    case "pick": {
      if (!engine.gate("chime:pick", 0.08)) break;
      const r = Math.max(1, Math.min(6, Number(arg) || 1));
      const chord =
        r >= 6
          ? [m(0, 12), m(4, 12), m(0, 24), m(2, 24), m(4, 24), m(6, 24)]
          : r === 5
            ? [m(0, 12), m(2, 12), m(4, 24), m(6, 24)]
            : r === 4
              ? [m(0, 12), m(2, 24), m(4, 24)]
              : r === 3
                ? [m(0, 24), m(3, 24), m(5, 24)]
                : r === 2
                  ? [m(0, 24), m(4, 24)]
                  : [m(2, 24), m(4, 24)];
      const wave = r >= 4 ? "celesta" : r >= 2 ? "harp" : "kalimba";
      for (let i = 0; i < chord.length; i++) {
        bell(chord[i], 0.24 + i * 0.04, wave, 0.044, i * 0.05, (i - (chord.length - 1) / 2) * 0.18);
      }
      break;
    }
    case "killChain": {
      // Kills landing close together climb a pentatonic ladder in the biome key (from the third kill on),
      // so clearing a pack sounds like a rising run instead of a pile of identical pops.
      if (engine.gate("chime:killChain", 0.045) && rewardTurn(engine, id)) {
        const ladder = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
        const step = Math.min(ladder.length - 1, Math.max(0, (arg | 0) - 3));
        const rootBase = Number.isFinite(engine.activeRoot) ? engine.activeRoot + 24 : m(0, 24);
        const vol = 0.022 + Math.min(step, 6) * 0.0025;
        bell(rootBase + ladder[step], 0.14 + step * 0.008, step >= 6 ? "celesta" : "kalimba", vol, 0, null, 4600);
        if (step >= 6) bell(rootBase + ladder[step] + 12, 0.1, "celesta", vol * 0.45, 0.03, null, 5600);
      }
      break;
    }
    case "shard":
      // Soft pentatonic grace-note tracking the score's active chord root and inheriting world pan
      if (engine.gate("chime:shard", 0.055) && rewardTurn(engine, id)) {
        const pent = [0, 2, 4, 7, 9];
        const step = (engine.shardStep = ((engine.shardStep || 0) + 1) % pent.length);
        const rootBase = Number.isFinite(engine.activeRoot) ? engine.activeRoot + 24 : m(0, 24);
        const worldPan = engine.curPan || (step - 2) * 0.08;
        bell(rootBase + pent[step], 0.12, "celesta", 0.024, 0, worldPan, 4200);
      }
      break;
    case "heal":
      if (engine.gate("chime:heal", 0.1)) {
        const basePan = engine.curPan || 0;
        bell(m(2, 12), 0.22, "harp", 0.046, 0, Math.max(-0.8, basePan - 0.12));
        bell(m(4, 24), 0.28, "celesta", 0.042, 0.065, Math.min(0.8, basePan + 0.12));
      }
      break;
    case "revive":
      if (engine.gate("chime:revive", 0.2)) {
        bell(m(0, 12), 0.32, "harp", 0.06, 0.13);
        bell(m(4, 24), 0.42, "celesta", 0.056, 0.23);
        bell(m(0, 36), 0.46, "celesta", 0.045, 0.35);
      }
      break;
    case "buy":
    case "supply":
      // Tactile 4 -> 0 marimba fourth + bright brass anvil clink
      if (engine.gate("chime:buy", 0.1)) {
        bell(m(4, 24), 0.15, "marimba", 0.048, 0, -0.14, 2400);
        bell(m(0, 24), 0.22, "marimba", 0.05, 0.068, 0.06, 2200);
        bell(m(4, 36), 0.14, "celesta", 0.032, 0.105, 0.22, 5200);
      }
      break;
    case "interlude":
      // The storybook opens between two areas: a warm low note, then a slow music-box rise like a page turning
      if (engine.gate("chime:interlude", 0.25)) {
        bell(m(0, 12), 0.5, "marimba", 0.04, 0, -0.14, 2100);
        bell(m(2, 24), 0.42, "celesta", 0.034, 0.16, -0.06, 4600);
        bell(m(4, 24), 0.42, "celesta", 0.032, 0.32, 0.06, 4800);
        bell(m(7, 24), 0.6, "celesta", 0.03, 0.5, 0.18, 5200);
      }
      break;
    case "storyPage":
      // A storybook page turns: two soft music-box notes
      if (engine.gate("chime:story", 0.2)) {
        bell(m(4, 24), 0.4, "celesta", 0.026, 0, -0.1, 4600);
        bell(m(7, 24), 0.5, "celesta", 0.024, 0.12, 0.1, 5000);
      }
      break;
    case "waysideArrive":
      // A wayside visitor appears in the arena: a bright kalimba call that rises and hangs in the air
      if (engine.gate("chime:waysideArrive", 0.5)) {
        bell(m(0, 24), 0.3, "kalimba", 0.036, 0, -0.2, 3600);
        bell(m(4, 24), 0.3, "kalimba", 0.034, 0.11, 0, 3800);
        bell(m(7, 24), 0.7, "celesta", 0.032, 0.22, 0.2, 5200);
      }
      break;
    case "waysideHello":
      // The visitor greets the Keeper: a short friendly marimba hello
      if (engine.gate("chime:waysideHello", 0.4)) {
        bell(m(7, 12), 0.22, "marimba", 0.04, 0, -0.08, 2600);
        bell(m(4, 24), 0.36, "marimba", 0.036, 0.1, 0.08, 2800);
      }
      break;
    case "keepsake":
      // A keepsake is tucked into the satchel: a warm low note under a sparkling celesta turn
      if (engine.gate("chime:keepsake", 0.3)) {
        bell(m(0, 12), 0.6, "marimba", 0.04, 0, 0, 2200);
        bell(m(4, 24), 0.3, "celesta", 0.032, 0.08, -0.16, 5000);
        bell(m(7, 24), 0.3, "celesta", 0.03, 0.16, 0.04, 5200);
        bell(m(0, 36), 0.7, "celesta", 0.026, 0.26, 0.2, 5600);
      }
      break;
    case "goalStep":
      // One more lantern, nest or lost light towards the goal: two kalimba notes that climb as the goal fills
      if (engine.gate("chime:goalStep", 0.12) && rewardTurn(engine, id)) {
        const lift = Math.max(0, Math.min(9, Number(arg) || 0));
        bell(m(lift, 24), 0.2, "kalimba", 0.044, 0, null, 3800);
        bell(m(lift + 2, 24), 0.42, "celesta", 0.032, 0.075, null, 5000);
      }
      break;
    case "mutator":
      // Dramatic Endless mutator escalation: resonant low brass fifth + crystalline shimmer
      if (engine.gate("chime:mutator", 0.3)) {
        bell(m(0, 0), 0.55, "brass", 0.046, 0, -0.16, 1700);
        bell(m(4, 12), 0.48, "brass", 0.038, 0.09, 0.16, 2200);
        bell(m(6, 24), 0.36, "celesta", 0.03, 0.18, 0, 4200);
      }
      break;
    case "bounty":
    case "forgeGift":
      // Descending gilded coin cascade panning across the stereo field
      if (engine.gate("chime:bounty", 0.12)) {
        const coins = [m(6, 24), m(4, 24), m(2, 24), m(0, 24)];
        for (let i = 0; i < coins.length; i++) {
          bell(coins[i], 0.16 + i * 0.03, i % 2 === 0 ? "celesta" : "kalimba", 0.038, i * 0.042, -0.24 + i * 0.16);
        }
      }
      break;
    case "ready":
    case "novaReady":
    case "gadgetReady":
      if (engine.gate("chime:ready", 0.12)) {
        const deg = id === "novaReady" ? 2 : id === "gadgetReady" ? 1 : 0;
        bell(m(deg, 24), 0.15, "celesta", 0.038, 0, -0.12);
        bell(m(deg + 4, 24), 0.2, "celesta", 0.042, 0.05, 0.12);
      }
      break;
    case "combo":
      if (engine.gate("chime:combo", 0.08) && rewardTurn(engine, id)) {
        const lift = Math.max(0, Math.min(12, Number(arg) || 0));
        bell(m(lift % 7, 24), 0.16, "kalimba", 0.04, 0, null);
      }
      break;
    case "wave":
      if (engine.gate("chime:wave", 0.2)) {
        if (arg) {
          // New biome arrival: each biome greets the player with its own little signature (in its own key)
          arrivalChime(typeof arg === "string" ? arg : engine.biome, bell);
        } else {
          bell(m(0, 12), 0.36, "brass", 0.052, 0, -0.15, 2400);
          bell(m(4, 12), 0.42, "harp", 0.048, 0.068, 0.15);
        }
      }
      break;
    case "cleared":
      // the place's own soft cadence rings out while the fight music fades under it
      if (engine.gate("chime:cleared", 0.2)) clearCue(engine, !!arg, note);
      break;
    case "milestone":
      // Warm ascending gilded fanfare on claiming a milestone reward
      if (engine.gate("chime:milestone", 0.2)) {
        bell(m(0, 12), 0.4, "brass", 0.056, 0, -0.2, 2500);
        bell(m(2, 24), 0.34, "harp", 0.052, 0.065, -0.08);
        bell(m(4, 24), 0.42, "celesta", 0.056, 0.13, 0.12, 4800);
        bell(m(7, 24), 0.56, "celesta", 0.062, 0.21, 0.24, 5200);
      }
      break;
    case "evolve":
      // Radiant Lydian #4 shimmer (Masterwork ascension)
      if (engine.gate("chime:evolve", 0.25)) {
        const rootBase = scoreScaleMidi(engine.biome, 0, 12);
        const lydian = [0, 4, 6, 7, 11, 14];
        for (let i = 0; i < lydian.length; i++) {
          bell(
            rootBase + lydian[i],
            0.34 + i * 0.05,
            i < 2 ? "harp" : "celesta",
            0.054,
            i * 0.055,
            (i - 2.5) * 0.16,
            4600,
          );
        }
      }
      break;
    case "die":
      // Melancholic descending lantern-extinguish cadence (minor/Dorian sigh)
      if (engine.gate("chime:die", 0.35)) {
        const rootBase = scoreScaleMidi(engine.biome, 0, 12);
        bell(rootBase + 7, 0.48, "harp", 0.054, 0.05, -0.18, 2200);
        bell(rootBase + 3, 0.54, "harp", 0.052, 0.25, 0.14, 1900);
        bell(rootBase, 0.92, "bow", 0.062, 0.46, 0, 1500);
      }
      break;
    case "bossCleared":
    case "victory":
      // Triumphant major-triad stereo call-and-response carillon (harmonizes cleanly with musicResolve & VICTORY_THEME)
      if (engine.gate("chime:fanfare", 0.25)) {
        const rootBase = scoreScaleMidi(engine.biome, 0, 12);
        bell(rootBase, 0.52, "brass", 0.072, 0, -0.34, 2600);
        bell(rootBase + 7, 0.46, "harp", 0.064, 0.08, -0.24);
        bell(rootBase + 12, 0.44, "celesta", 0.064, 0.19, 0.28);
        bell(rootBase + 16, 0.52, "celesta", 0.068, 0.28, 0.34);
        bell(rootBase + 19, 0.64, "harp", 0.068, 0.37, -0.14);
        bell(rootBase + 24, 0.78, "celesta", 0.062, 0.44, 0.14);
      }
      break;
  }
}

/* Combat lanes: sounds of one kind share a lane that holds only so many starts at a time, so forty hits in a second
   read as a rhythm instead of a wall. [starts, window in seconds]. Warnings, the player's own actions and anything
   that hurts the player are never in a lane. */
export const LANES = {
  impact: [2, 0.09],
  death: [3, 0.18],
  enemyShot: [2, 0.12],
};
export function lane(engine, name, extra = 0) {
  if (!engine.nowT) return true;
  const [max, window] = LANES[name];
  const now = engine.nowT();
  const starts = ((engine.lanes ||= {})[name] ||= []);
  // (a restarted clock leaves starts in the future behind: drop those too)
  for (let i = starts.length - 1; i >= 0; i--) if (now - starts[i] >= window || starts[i] > now) starts.splice(i, 1);
  if (starts.length >= max + extra) return false;
  starts.push(now);
  return true;
}

/* The little reward chimes (a shard, a super crit, a kill chain, a combo) play over the music in its own key. They
   take turns: a small one stays silent right after a bigger one. */
const REWARD = { shard: [1, 0.17], superCrit: [2, 0.12], killChain: [3, 0.07], combo: [4, 0], goalStep: [5, 0] };
export function rewardTurn(engine, id) {
  if (!engine.nowT) return true;
  const [rank, wait] = REWARD[id];
  const now = engine.nowT(),
    last = engine.lastReward;
  if (last && now >= last.t && now - last.t < wait && last.rank >= rank) return false;
  engine.lastReward = { t: now, rank };
  return true;
}

// Kill chain: kills within KILL_CHAIN_WINDOW seconds of the previous one extend the chain. Returns its new length.
export const KILL_CHAIN_WINDOW = 0.7;
export function advanceKillChain(state, now) {
  state.n = now - (state.t ?? -Infinity) <= KILL_CHAIN_WINDOW ? (state.n || 0) + 1 : 1;
  state.t = now;
  return state.n;
}

export function consume(engine, events, listener) {
  if (!engine.live()) return;
  const lx = listener?.x ?? listener?.player?.x;
  const ly = listener?.y ?? listener?.player?.y;
  const hp = listener?.hp ?? listener?.player?.hp;
  const maxHp = listener?.maxHp ?? listener?.stats?.maxHp;
  if (hp != null && maxHp > 0) {
    engine.lowWard = hp > 0 && hp / maxHp < 0.25;
    if (engine.muffleState) engine.muffleState.lowWard = engine.lowWard;
    engine._syncMuffle?.();
  }
  const hasBossDown = events.some((e) => e.k === "bossDown");
  let chain = 0;
  for (let ev of events) {
    const hasPos = listener && ev.x != null && ev.y != null && lx != null && ly != null;
    const dist = hasPos ? Math.hypot(ev.x - lx, ev.y - ly) : 0;
    engine.curPan = listener && ev.x != null && lx != null ? Math.max(-0.82, Math.min(0.82, (ev.x - lx) / 16)) : 0;
    engine.curAtten = hasPos ? Math.max(0.28, Math.min(1, 1.15 - dist / 28)) : 1;
    engine.curDistFrac = hasPos ? Math.max(0, Math.min(1, dist / 28)) : 0;
    switch (ev.k) {
      case "shot":
        engine.play(rlShotSfx(ev.w), ev.heavy || ev.lanternBeat ? ev : undefined);
        break;
      case "dmg":
        // crits may squeeze into a full lane, plain hits may not
        if (!ev.burn && lane(engine, "impact", ev.superCrit ? 2 : ev.crit || ev.heavy ? 1 : 0)) {
          const voice = ev.superCrit ? "superCrit" : ev.crit ? "crit" : ev.heavy ? "heavyHit" : "hit";
          engine.play(voice, {
            type: ev.type,
            shield: !!ev.shield,
            w: ev.w,
          });
        }
        break;
      case "kill":
        if (ev.boss) {
          if (!hasBossDown) engine.play("bigkill", ev.type);
        } else if (!ev.cleanup) {
          // minions swept away with a felled boss stay silent under its bossDown
          if (lane(engine, "death", ev.elite ? 1 : 0)) {
            engine.play(RL_DEATH_FAMILY[ev.type] || "kill", ev.elite ? 1.8 : Math.max(1, ev.r * 1.6));
          }
          chain = advanceKillChain((engine.killChain ||= {}), engine.nowT());
        }
        break;
      case "boom":
        if (ev.kind === "surge" || ev.kind === "fireBurst") break;
        if (attackVoice(ev.kind, ev.src, engine.biome, ev.chill)) {
          engine.play(attackVoice(ev.kind, ev.src, engine.biome, ev.chill), ev.r);
          break;
        }
        if (ev.kind === "mossHelpers") {
          engine.play("bcBurst");
          break;
        }
        engine.play(
          ev.kind === "gravityBell"
            ? "singCollapse"
            : ev.kind === "blastShot" || ev.kind === "pop"
              ? "smallboom"
              : "boom",
        );
        break;
      case "fireBurst":
        engine.play("fireBurst");
        break;
      case "novaReady":
        engine.play("novaReady");
        break;
      case "hurt":
        engine.play(ev.chip ? "hurtChip" : "hurt");
        break;
      case "shieldBreak":
        engine.play("shield");
        break;
      case "shieldUp":
      case "barrier":
        engine.play("shieldUp");
        break;
      case "dash":
        engine.play("dash");
        break;
      case "step":
        // Star ghosts emit glide steps for their starlight trail only: as footsteps they clattered several times a
        // second and took the shared step gate from the player's own feet. Their blinks already voice them.
        if (ev.ghost) break;
        engine.play("step", { ground: ev.ground, foot: ev.foot, v: ev.v });
        localStep(engine, ev, false);
        break;
      case "land":
        engine.play("land", { ground: ev.ground });
        localStep(engine, ev, true);
        break;
      case "edash":
        engine.play(RL_DASH_VOICE[ev.type] || "blink");
        break;
      case "mine":
        engine.play("plant");
        break;
      case "shard":
        engine.play("shard");
        break;
      case "heal":
        engine.play("heal");
        break;
      case "eshot":
        if (!lane(engine, "enemyShot", ev.boss ? 1 : 0)) break;
        engine.play(shotVoiceFor(ev));
        // A Frost enemy's shot rings with a glassy chime on top (its shot slows the player it hits)
        if (ev.frost) engine.play("eshotFrost");
        break;
      case "beamWarn":
        engine.play(BEAM_VOICE[ev.skin] || (ev.small ? "beamSmall" : "beam"), ev.small ? 0.6 : 1, ev.boss === true);
        break;
      case "aim":
        engine.play(ev.type === "watchTower" ? "servo" : "lock");
        break;
      case "charge":
        engine.play(RL_CHARGE_VOICE[ev.type] || "windHeavy", ev.type);
        break;
      case "fuse":
        engine.play("fuse");
        break;
      case "portal":
        engine.play("spawn");
        break;
      case "wave": {
        if (engine.muffleState) {
          engine.muffleState.choosing = false;
          engine._syncMuffle?.();
        }
        const biomeChanged = Boolean(ev.biome && ev.biome !== engine.biome && ev.n > 1);
        engine.play(ev.boss ? "boss" : "wave", biomeChanged ? ev.biome : false);
        break;
      }
      case "cleared":
        engine.play(ev.boss ? "bossCleared" : "cleared", ev.flawless);
        break;
      case "die":
        engine.lowWard = false;
        if (engine.muffleState) {
          engine.muffleState.lowWard = false;
          engine.muffleState.choosing = false;
          engine._syncMuffle?.();
        }
        engine.play("die");
        break;
      case "victory":
        engine.lowWard = false;
        if (engine.muffleState) {
          engine.muffleState.lowWard = false;
          engine.muffleState.choosing = false;
          engine._syncMuffle?.();
        }
        engine.play("victory");
        break;
      case "thud":
        engine.play("thud", ev.src);
        break;
      case "revive":
        engine.play("revive");
        break;
      case "pick":
        if (engine.muffleState) {
          engine.muffleState.choosing = false;
          engine._syncMuffle?.();
        }
        if (ev.evo) engine.play("evolve");
        else engine.play("pick", (upgradesById[ev.id] && upgradesById[ev.id].rarity) || 1);
        break;
      case "seal":
        engine.play("seal");
        break;
      case "brambleSnare":
        engine.play("bcCage");
        break;
      case "lockOn":
        engine.play("bcLock");
        break;
      case "shatter":
        engine.play(ev.thermal ? "heatShatter" : "bcShatter");
        break;
      case "graze":
        engine.play("graze");
        break;
      case "splinterHit":
        if (!engine.gate || engine.gate("sfx:splinter", 0.04)) engine.play("hit", { type: "iceCrystal" });
        break;
      case "broodHatch":
        engine.play("bcHatch");
        break;
      case "implode":
        engine.play("bcImplode");
        break;
      case "kit":
        engine.play("pick", 2);
        break;
      case "reroll":
        engine.play("reroll");
        break;
      case "offer":
        if (engine.muffleState) {
          engine.muffleState.choosing = true;
          engine._syncMuffle?.();
        }
        engine.play("offer");
        break;
      case "interlude":
        if (engine.muffleState) {
          engine.muffleState.choosing = true;
          engine._syncMuffle?.();
        }
        engine.play("interlude");
        break;
      case "wayside":
        engine.play("waysideArrive");
        break;
      case "waysideTalk":
        engine.play("waysideHello");
        break;
      case "keepsake":
        engine.play("keepsake");
        break;
      case "lampLit":
      case "nestBroken":
        engine.play("goalStep", ev.n * 2);
        break;
      case "lightGot":
        engine.play("goalStep", ev.n - 1);
        break;
      case "waysideAnswer":
        if (ev.heal) engine.play("heal");
        break;
      case "maxed":
        engine.play("heal");
        break;
      case "gravityBell":
        engine.play("singThrow");
        break;
      case "singOpen":
        engine.play("singPull");
        break;
      case "gadgetReady":
        engine.play("gadgetReady");
        break;
      case "gadgetDeny":
        engine.play("gadgetNo");
        break;
      case "ping":
        if (ev.resist || ev.shield) engine.play("resist");
        break;
      case "block":
        engine.play("block");
        break;
      case "guardBreak":
        engine.play("guardBreak");
        break;
      case "dashPractice":
        engine.play("ready");
        break;
      case "guardUp":
        engine.play("guardUp");
        break;
      case "shieldPop":
        engine.play("shieldPop");
        break;
      case "lob":
        engine.play("lob", { src: ev.src, frost: !!ev.frost });
        break;
      case "blinkWarn":
        engine.play("blinkWarn", ev.src);
        break;
      case "blink":
        engine.play(ev.leap ? "leap" : "blink", ev.src);
        break;
      case "devilNear":
        engine.play("devilNear");
        break;
      case "warp":
        engine.play("warp");
        break;
      case "mend":
        engine.play("mend", ev.type || ev.src);
        break;
      case "chill":
      case "champion":
        engine.play(ev.k, ev.src);
        break;
      case "corrode":
      case "singe":
      case "glare":
        engine.play(ev.k);
        break;
      case "zap":
        if (!engine.gate || engine.gate("sfx:zap", 0.05)) engine.play("chain");
        break;
      case "pop":
        if (!engine.gate || engine.gate("sfx:pop", 0.04)) engine.play("bulletPop");
        break;
      case "plant":
        engine.play("plant");
        break;
      case "spawn":
        if (!engine.gate || engine.gate("sfx:spawn", 0.07)) engine.play("spawn");
        // a little creature announces itself as it pops in (never more than one every half second)
        if (CREATURE_VOICE[ev.type] && (!engine.gate || engine.gate("creature:spawn", 0.5)))
          playCreature(engine, ev.type, { g: 0.34 * (engine.curAtten ?? 1), pan: engine.curPan || 0 });
        break;
      case "forgeGift":
        engine.play("forgeGift");
        break;
      case "stun":
        engine.play("stun", ev.skin);
        break;
      case "shortArm":
        engine.play("shortFizz");
        break;
      case "championDown":
        engine.play("bigkill", ev.type);
        break;
      case "combo":
        engine.play("combo", Math.round(Math.log2(ev.n / 10) * 3));
        break;
      case "surge":
        engine.play("surge", ev.i);
        break;
      case "comboEnd":
        engine.play("comboEnd");
        break;
      case "hatch":
        engine.play("hatch", { src: ev.src, big: !!ev.big });
        break;
      case "freeze":
        engine.play("freeze");
        break;
      case "chain":
        engine.play("chain");
        break;
      case "wingShot":
        engine.play("wing");
        break;
      case "bounce":
        engine.play("bounce");
        break;
      case "spark":
        if ((!engine.gate || engine.gate("sfx:spark", 0.055)) && lane(engine, "impact")) {
          // a shot that hits cover sounds like what it hit: copper, ice, a mossy log, a crystal, an anvil
          const hit = ev.wall && listener?.arena ? coverHitAt(listener.arena, ev.x, ev.y) : null;
          engine.play(hit ? hit.voice : RL_BIOME_SPARK[engine.biome] || "sparkBlossomMeadow");
        }
        break;
      case "boss":
        engine.play("bossIntro", ev.id);
        break;
      case "bossAtk": {
        let voice = RL_BOSS_ATK[ev.atk];
        if (RL_OVERDRIVE.has(ev.atk)) engine.play("bOverdrive", ev.id, true);
        if (voice) engine.play(voice, ev.id, true);
        break;
      }
      case "enrage":
        engine.play("enrage", ev.id, true);
        engine.bossPush(2);
        break;
      case "phase":
        engine.play("phase", ev.src);
        engine.bossPush(ev.n >= 3 ? 2 : 1);
        break;
      case "bossDown":
        engine.bossEnd();
        engine.play("bossDown", ev.id);
        break;
    }
  }
  // One ladder note per frame, at the chain's newest length, so a multi-kill frame lands on its highest step.
  if (chain >= 3 && engine.sfxVol > 0) {
    engine.curPan = 0;
    engine._cozyChime("killChain", chain);
  }
  engine.curPan = 0;
  engine.curAtten = 1;
  engine.curDistFrac = 0;
}
