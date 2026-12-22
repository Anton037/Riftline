// The layered biome soundscape (public/audio/soundscape.mp3, built by tools/build-soundscape.py):
// - long base/detail/morning/weather loops per biome that play together at different lengths, so the room only
//   repeats after minutes, swell up in the lulls between waves and change across a biome's seven waves,
// - the Guardian's phase 2/3 weather as a loop that builds with each phase, plus one-shots where the renderer
//   shows a lava spit, a spore breath, a falling star or a sand gust (audio/cues.js),
// - soft creature voices for the little enemies (a chirp, a chitter or a squish, never a growl),
// - a room (reverb) with its own character in each biome.
import { SCAPE_LOOPS, SCAPE_VOICES } from "./soundscape-bank.js";
import { createSampleBank } from "./sample-bank.js";
import { holdParam } from "./audio-effects.js";
import { takeSoundCues, soundLevel } from "./cues.js";
import { RUN_WAVES } from "../data/biomes.js";
import { playLocalShot } from "./local.js";

const sampleBank = createSampleBank("audio/soundscape.mp3");
export const preloadSoundscapeAudio = sampleBank.preload;

export class ScapeSampler {
  constructor(ctx, { decode = true } = {}) {
    this.ctx = ctx;
    this.buffer = null;
    this.ready = decode ? this.load() : Promise.resolve(false);
  }
  load() {
    if (this.buffer) return this.ready;
    this.ready = sampleBank.decode(this.ctx).then((buffer) => {
      this.buffer = buffer;
      return !!buffer;
    });
    return this.ready;
  }
}

/* The level of each biome's bed in a fight: about -43 dBFS RMS at the first wave, some 7 dB above the single
   room-tone loop it replaces, so the place stays audible under the music. 5.17 took it down 1.6 dB so the
   local sounds of objects near the Lantern Keeper (local.js) stand out from the air of the whole place. Between waves the bed swells by up to
   LULL_SWELL more (about +6 dB), so the quiet moments sound like a place. Measured with `node tools/verify.js mix`. */
export const SCAPE_LEVEL = {
  blossomMeadow: 0.046,
  snowRidge: 0.055,
  mossBog: 0.05,
  emberHill: 0.078,
  sunDunes: 0.055,
  starHall: 0.07,
};
export const LULL_SWELL = 1;
/* How much the bed rises at the edge of the arena (+4 dB). It replaces the extra wind loop 6.0 played there. */
export const EDGE_SWELL = 0.6;
/* Per biome: detail [first wave, Guardian wave] (the wind picks up toward the Guardian), early (the morning layer
   at the first wave; it fades out over the biome), weather (the boss weather loop at phase 3). */
export const SCAPE_MIX = {
  blossomMeadow: { detail: [0.2, 0.85], early: 0.75, weather: 1.5 },
  snowRidge: { detail: [0.25, 0.95], weather: 1.6 },
  mossBog: { detail: [0.15, 0.85], early: 0.8, weather: 1.0 },
  emberHill: { detail: [0.3, 0.9], weather: 1.4 },
  sunDunes: { detail: [0.25, 0.9], weather: 1.4 },
  // no weather loop: its falling stars are one-shots, and the dripping echoes of the hall grow instead
  starHall: { detail: [1.4, 2.2], weatherDetail: 1.6 },
};

export function hasScape(engine, biome) {
  return !!(engine?.scape?.buffer && SCAPE_LOOPS[biome]);
}

/* Builds the layered loops of `biome` into `out` (the room-tone gain). Returns the layer gains, or null. */
export function buildScapeLayers(engine, biome, out, nodes, now) {
  const ctx = engine.ctx,
    buf = engine.scape?.buffer,
    loops = SCAPE_LOOPS[biome];
  if (!ctx || !buf || !loops) return null;
  const layers = {};
  const mix = SCAPE_MIX[biome] || {};
  for (const [layer, clip] of Object.entries(loops)) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.loopStart = clip.start;
    src.loopEnd = clip.start + clip.duration;
    // each layer drifts a little in speed, so the layers never line up the same way twice
    src.playbackRate.value = engine.offline ? 1 : 0.97 + Math.random() * 0.06;
    const gain = ctx.createGain();
    const start =
      layer === "base" ? 1 : layer === "detail" ? (mix.detail?.[0] ?? 0.4) : layer === "early" ? (mix.early ?? 0) : 0;
    gain.gain.setValueAtTime(Math.max(1e-4, start), now);
    src.connect(gain);
    gain.connect(out);
    src.start(now, clip.start + (engine.offline ? 0 : Math.random() * clip.duration * 0.9));
    nodes.push(src);
    layers[layer] = { gain, value: start };
  }
  return layers;
}

/* Where the run is within the current biome: 0 at its first wave, 1 at its Guardian wave. */
export function biomeArc(world) {
  const wave = Math.max(1, world?.wave || 1);
  if (world?.endless && wave > RUN_WAVES) return 1;
  return ((wave - 1) % 7) / 6;
}

/* the Guardian's weather: 0 before phase 2, 0.55 in phase 2 and 1 in phase 3 */
export function bossWeather(world) {
  const boss = world?.boss;
  if (!boss || boss.dead || world.state !== "fight") return 0;
  const phase = boss.phaseN || 1;
  return phase >= 3 ? 1 : phase >= 2 ? 0.55 : 0;
}

const setLevel = (engine, param, slot, value, tc) => {
  if (Math.abs((slot.value ?? -1) - value) < 0.015) return;
  slot.value = value;
  const now = engine.ctx.currentTime;
  holdParam(param, now);
  param.setTargetAtTime(Math.max(1e-4, value), now, tc);
};

/* Every frame of a running fight (open: 0 in the middle of the arena, 1 at its edge, where the air opens up): the bed swells in the lulls, the layers follow the biome's waves and the boss. */
export function updateScape(engine, world, open = 0) {
  const tone = engine.toneBed;
  if (!tone?.layers || !engine.ctx) return;
  const mix = SCAPE_MIX[tone.name] || {};
  const arc = biomeArc(world);
  const weather = bossWeather(world);
  // intensity follows the enemies on screen (main.js setIntensity) and falls to 0 once a wave is cleared
  const lull = 1 - Math.min(1, (engine.intensity || 0) * 1.8);
  const boss = !!world.boss;
  // Blossom Meadow's warm breeze gusts (render/ambient-life-view.js updateBreeze) lift the orchard air with them
  const gust = tone.name === "blossomMeadow" ? soundLevel("breeze") : 0;
  const bed = tone.level * (1 + LULL_SWELL * lull) * (1 + gust * 0.7) * (1 + open * EDGE_SWELL);
  setLevel(engine, tone.gain.gain, (tone.bedSlot ||= {}), bed, lull > 0.5 ? 2.2 : 1.2);
  const L = tone.layers;
  if (L.detail && mix.detail)
    setLevel(
      engine,
      L.detail.gain.gain,
      L.detail,
      (mix.detail[0] + (mix.detail[1] - mix.detail[0]) * arc) * (1 + (mix.weatherDetail || 0) * weather),
      3,
    );
  if (L.early) setLevel(engine, L.early.gain.gain, L.early, boss ? 0 : (mix.early || 0) * (1 - arc), 3);
  if (L.weather) setLevel(engine, L.weather.gain.gain, L.weather, (mix.weather || 0) * weather, weather ? 2.5 : 1.5);
}

/* ---- creature voices ---- */
const GROUPS = {
  cute: ["cute1", "cute2", "cute3", "cute4", "cute5", "cute6"],
  bug: ["bug1", "bug2", "bug3", "bug4"],
  squish: ["squish1", "squish2", "squish3", "squish4"],
};
/* enemy type -> [voice group, pitch]: small things chirp high, round things squish low. Constructs, golems and
   machines keep their clockwork sounds and stay silent here. */
export const CREATURE_VOICE = {
  bumbleBee: ["bug", 1.28],
  hedgehog: ["cute", 0.92],
  dartSprite: ["cute", 1.28],
  starGhost: ["cute", 0.86],
  astralOrb: ["cute", 1.05],
  frostSkater: ["cute", 1.12],
  burrowMole: ["cute", 0.8],
  smallBug: ["bug", 1.1],
  sandScarab: ["bug", 0.92],
  starSpider: ["bug", 0.84],
  sporePod: ["squish", 1.0],
  littlePod: ["squish", 1.25],
  mushroomNest: ["squish", 0.82],
  bogHopper: ["squish", 1.1],
  mossHealer: ["squish", 0.95],
};

/* One creature voice at a.g / a.pan (on the ambience bus, so it sits in the biome's room). */
export function playCreature(engine, type, a = {}) {
  const ctx = engine?.ctx,
    buf = engine?.scape?.buffer,
    spec = CREATURE_VOICE[type];
  if (!ctx || !buf || !spec || !(a.g > 0.02)) return false;
  const list = GROUPS[spec[0]];
  const pick = list[Math.floor(Math.random() * list.length)];
  const clip = SCAPE_VOICES[pick];
  if (!clip) return false;
  const rate = spec[1] * (0.92 + Math.random() * 0.16);
  const start = engine.nowT(),
    dur = clip.duration / rate,
    end = start + dur + 0.03;
  const voice = engine.claim(0.45, start, end);
  if (!voice || engine.budgetOnly) return true;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  // farther creatures are duller as well as quieter
  lp.frequency.value = 2400 + 3600 * Math.min(1, a.g * 1.6);
  lp.Q.value = 0.6;
  const amp = ctx.createGain();
  amp.gain.value = Math.min(0.9, a.g);
  src.connect(lp);
  lp.connect(amp);
  voice.node = src;
  voice.filter = lp;
  voice.amp = amp;
  engine.route(amp, { dest: engine.ambBus, pan: a.pan || 0, rev: 0.3 }, voice);
  src.start(start, clip.start, clip.duration);
  src.stop(end);
  if (!engine.offline) src.onended = () => engine._cleanupVoice(voice);
  return true;
}

/* A soft burst of wingbeats (a critter taking off): band-passed air pulsed at the wing rate. */
export function playFlutter(engine, a = {}, flap = 16, band = 1800) {
  const ctx = engine?.ctx;
  if (!ctx || !engine.noiseBuf || !(a.g > 0.02)) return false;
  const start = engine.nowT(),
    dur = 0.32 + Math.random() * 0.18,
    end = start + dur + 0.05;
  const voice = engine.claim(0.4, start, end);
  if (!voice || engine.budgetOnly) return true;
  const src = ctx.createBufferSource();
  src.buffer = engine.noiseBuf;
  src.loop = true;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = band * (0.9 + Math.random() * 0.2);
  bp.Q.value = 1.4;
  const beat = ctx.createGain();
  beat.gain.value = 0.5;
  const lfo = ctx.createOscillator();
  lfo.type = "triangle";
  lfo.frequency.setValueAtTime(flap * 1.15, start);
  lfo.frequency.linearRampToValueAtTime(flap * 0.85, start + dur);
  const depth = ctx.createGain();
  depth.gain.value = 0.5;
  lfo.connect(depth);
  depth.connect(beat.gain);
  const amp = ctx.createGain();
  const g = Math.min(0.5, a.g * 0.3);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(g, start + 0.03);
  amp.gain.setTargetAtTime(0, start + 0.08, dur * 0.35);
  src.connect(bp);
  bp.connect(beat);
  beat.connect(amp);
  voice.node = src;
  voice.filter = bp;
  voice.amp = amp;
  engine.route(amp, { dest: engine.ambBus, pan: a.pan || 0, rev: 0.22 }, voice);
  src.start(start, Math.random() * 0.5);
  lfo.start(start);
  src.stop(end);
  lfo.stop(end);
  if (!engine.offline) src.onended = () => engine._cleanupVoice(voice);
  return true;
}

// the wingbeat of each biome's edge critters (render/ambient-life-view.js CREATURES): [flap Hz, band Hz]
const FLUTTER = {
  blossomMeadow: [8, 1500],
  snowRidge: [18, 2200],
  mossBog: [38, 3200],
  starHall: [12, 2600],
  emberHill: [13, 2000],
  sunDunes: [9, 1700],
};

/* Creature chatter: now and then one of the little enemies nearby (most often one off screen) makes a sound, so
   the arena feels inhabited and the player hears where they are coming from. */
export function creatureChatter(engine, world, st, dt, at) {
  st.chatT = (st.chatT ?? 2 + Math.random() * 3) - dt;
  if (st.chatT > 0) return;
  const crowd = world.enemies?.length || 0;
  // busier fights chatter less often per enemy and never pile up
  st.chatT = 3.2 + Math.random() * 3.6 + Math.min(3, crowd * 0.06);
  if (!crowd || world.state !== "fight") return;
  let pick = null;
  for (let tries = 0; tries < 6 && !pick; tries++) {
    const e = world.enemies[Math.floor(Math.random() * crowd)];
    if (!e || e.dead || e.hp <= 0 || !CREATURE_VOICE[e.type]) continue;
    const d = Math.hypot(e.x - world.player.x, e.y - world.player.y);
    if (d < 22) pick = e;
  }
  if (!pick) return;
  const a = at(pick.x, pick.y, 0.55);
  // `at` fades out at 16 m; chatter carries a bit further so off-screen enemies are heard
  const d = a.d;
  a.g = Math.max(a.g, d < 22 ? 0.12 * (1 - d / 22) : 0);
  playCreature(engine, pick.type, a);
}

/* The cues of the renderer (audio/cues.js) become sounds where they happened. */
export function playCues(engine, world, at, play) {
  const cues = takeSoundCues();
  if (!cues.length) return;
  const biome = world.arena?.biome?.id;
  for (const c of cues) {
    const a = at(c.x, c.z, c.g);
    switch (c.id) {
      case "lavaSpit":
        play("emberPop", { g: Math.max(0.2, a.g), pan: a.pan });
        if (Math.random() < 0.5) play("fumarole", { g: Math.max(0.15, a.g * 0.8), pan: a.pan });
        break;
      case "sporeBreath":
        play("breath", { g: Math.max(0.18, a.g * 0.8), pan: a.pan });
        playCreature(engine, "sporePod", { g: Math.max(0.12, a.g * 0.6), pan: a.pan });
        break;
      case "fallingStar":
        play(Math.random() < 0.5 ? "shimmer" : "crystals", { g: Math.max(0.2, a.g), pan: a.pan });
        break;
      case "sandGust":
        play("dustRush", { g: 0.45 + 0.2 * c.g, pan: a.pan });
        break;
      case "flee": {
        if (a.g < 0.05 || (engine.gate && !engine.gate("cue:flee", 0.35))) break;
        const [flap, band] = FLUTTER[biome] || FLUTTER.blossomMeadow;
        playFlutter(engine, a, flap, band);
        // the snow buntings and the swallows call as they go
        if ((biome === "snowRidge" || biome === "blossomMeadow") && Math.random() < 0.6)
          play("bird", { g: a.g * 0.5, pan: a.pan });
        break;
      }
      case "poolSplash":
        // a blast or a heavy landing in a bog pool throws water
        playLocalShot(
          engine,
          Math.random() < 0.5 ? "splash1" : "splash3",
          Math.max(0.15, a.g * c.g * 0.5),
          a.pan,
          0.85 + Math.random() * 0.2,
        );
        break;
      case "ripple":
        if (a.g > 0.08 && (!engine.gate || engine.gate("cue:ripple", 0.6))) play("drip", { g: a.g * 0.55, pan: a.pan });
        break;
    }
  }
}

/* ---- the room of each biome ----
   sec: tail length, warm/air: how fast the low-mids and the highs die away (higher = slower),
   early: early reflection level, echo: [delay s, level] of a distinct echo (a cliff, a ruin wall). */
export const BIOME_ROOM = {
  // an open orchard: a short, soft, airy room (a little early reflection off the trees and the windmill)
  blossomMeadow: { sec: 1.1, warm: 0.8, air: 0.6, early: 0.55, echo: null, send: 0.24 },
  snowRidge: { sec: 1.9, warm: 0.78, air: 0.8, early: 0.6, echo: [0.23, 0.22], send: 0.5 },
  mossBog: { sec: 0.95, warm: 0.84, air: 0.25, early: 0.7, echo: null, send: 0.22 },
  starHall: { sec: 3.4, warm: 0.86, air: 0.85, early: 1.2, echo: [0.09, 0.12], send: 0.62 },
  emberHill: { sec: 0.85, warm: 0.74, air: 0.35, early: 1.3, echo: null, send: 0.3 },
  sunDunes: { sec: 1.2, warm: 0.76, air: 0.6, early: 0.5, echo: [0.17, 0.26], send: 0.32 },
};

const roomCache = new WeakMap();
function seeded(seed) {
  let s = seed >>> 0;
  return () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
}

export function biomeImpulse(ctx, biome) {
  let byBiome = roomCache.get(ctx);
  if (!byBiome) roomCache.set(ctx, (byBiome = {}));
  if (byBiome[biome]) return byBiome[biome];
  const spec = BIOME_ROOM[biome] || BIOME_ROOM.blossomMeadow;
  const sr = ctx.sampleRate,
    len = Math.round(sr * spec.sec),
    pre = Math.round(sr * (biome === "starHall" ? 0.018 : 0.006)),
    buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch),
      random = seeded(0x51ca + ch * 977 + biome.length * 31);
    let warm = 0,
      air = 0;
    for (let i = pre; i < len; i++) {
      const t = (i - pre) / Math.max(1, len - pre),
        w = random() * 2 - 1;
      warm = warm * spec.warm + w * (1 - spec.warm);
      air = air * (1 - spec.air) * 0.5 + w * (0.5 + spec.air * 0.5);
      const attack = i - pre < 240 ? (i - pre) / 240 : 1;
      data[i] =
        (warm * Math.pow(1 - t, 2.1) * 2.2 + (air - warm) * Math.pow(1 - t, 3 + (1 - spec.air) * 6) * 0.5) * attack;
    }
    // early reflections off nearby walls, then an optional distinct echo
    for (let k = 0; k < 7; k++) {
      const idx = Math.round(sr * (0.007 + k * 0.0062 * (1 + spec.sec * 0.15) + (ch ? 0.0021 : 0)));
      if (idx + 3 < len) {
        const g = spec.early * 0.18 * (k % 2 ? -1 : 1) * (1 - k * 0.1);
        data[idx] += g * 0.5;
        data[idx + 1] += g;
        data[idx + 2] += g * 0.5;
      }
    }
    if (spec.echo) {
      const [delay, level] = spec.echo;
      for (let r = 1; r <= 3; r++) {
        const idx = Math.round(sr * (delay * r + (ch ? 0.004 : 0)));
        if (idx + 40 >= len) break;
        for (let j = 0; j < 40; j++) data[idx + j] += (level / r) * Math.sin((Math.PI * j) / 40) * 0.35;
      }
    }
  }
  // normalise the energy so the send levels (spec.send) compare between biomes
  let energy = 0;
  for (let ch = 0; ch < 2; ch++) for (const v of buf.getChannelData(ch)) energy += v * v;
  const norm = 1 / Math.sqrt(energy / 2 / (sr * 0.05) || 1);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < data.length; i++) data[i] *= norm;
  }
  byBiome[biome] = buf;
  return buf;
}

/* Crossfades the sound reverb to the room of `biome` (a new convolver fades in, the old one out). */
export function setBiomeRoom(engine, biome) {
  const ctx = engine?.ctx;
  if (!ctx || !engine.sfxVerbIn || !engine.sfxVerbOut || !BIOME_ROOM[biome] || engine.roomBiome === biome) return;
  engine.roomBiome = biome;
  try {
    const now = ctx.currentTime;
    const conv = ctx.createConvolver();
    conv.buffer = biomeImpulse(ctx, biome);
    const g = ctx.createGain();
    g.gain.setValueAtTime(1e-4, now);
    g.gain.setTargetAtTime(1, now, 0.25);
    engine.sfxVerbIn.connect(conv);
    conv.connect(g);
    g.connect(engine.sfxVerbOut);
    const old = engine.biomeRoom;
    engine.biomeRoom = { conv, g };
    if (old) {
      holdParam(old.g.gain, now);
      old.g.gain.setTargetAtTime(0, now, 0.25);
      setTimeout(() => {
        try {
          engine.sfxVerbIn.disconnect(old.conv);
          old.conv.disconnect();
          old.g.disconnect();
        } catch {}
      }, 2000);
    }
    holdParam(engine.sfxVerbOut.gain, now);
    engine.sfxVerbOut.gain.setTargetAtTime(BIOME_ROOM[biome].send, now, 0.3);
  } catch (err) {
    engine.fail?.(err);
  }
}
