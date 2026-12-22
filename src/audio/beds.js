import { stopLocal } from "./local.js";
import { ROOM_TONE_HIGHPASS, ROOM_TONE_LEVEL, ROOM_TONE_RECIPES } from "./sound-data.js";
import { getAmbienceClip, getMusicPadClip } from "./ambience-sampler.js";
import { holdParam, stopSources } from "./audio-effects.js";
import { scoreOrigin, musicTrack, scoreBed } from "./score.js";
import { foldSampleRate } from "./instrument-sampler.js";
import { buildScapeLayers, hasScape, SCAPE_LEVEL } from "./soundscape.js";

/* Called every frame of a running world: the optional `state` drives the muffle warmth. The place sounds stop by
   themselves when this is not called for 0.8 s (pause, menus) or the music mode is not a fight. */
export function setState(engine, speed, state) {
  if (state !== undefined) engine.setMuffleState(state);
  if (!engine.ctx) return;
  engine.liveT = engine.ctx.currentTime;
  engine.speed = speed;
  engine._syncMuffle();
}

/* Music harmonic bed: loops quietly under the score (studio Cello+Viola pad) through the music chain. */
export function startMusicBed(engine, kind, biome, fadeIn = 1.5) {
  const ctx = engine.ctx;
  const special = kind === "menu" || kind === "victory" || kind === "defeat";
  if (!ctx || engine.musVol <= 0 || (kind !== "fight" && kind !== "boss" && !special)) return;
  if (engine.mbed) engine.stopMusicBed();
  const bedBiome = special ? kind : biome;
  let now = ctx.currentTime,
    out = ctx.createGain(),
    nodes = [],
    osc = (type, freq) => {
      let node = ctx.createOscillator();
      node.type = type;
      node.frequency.value = freq;
      node.start(now);
      nodes.push(node);
      return node;
    },
    loop = (rate, color) => {
      let node = engine.noiseLoop(rate, color, now);
      nodes.push(node);
      return node;
    },
    filt = (type, freq, q, from) => {
      let node = ctx.createBiquadFilter();
      node.type = type;
      node.frequency.value = freq;
      node.Q.value = q;
      from.connect(node);
      return node;
    },
    lfo = (freq, depth, param, type = "sine") => {
      let gain = ctx.createGain();
      gain.gain.value = depth;
      osc(type, freq).connect(gain);
      gain.connect(param);
    },
    level = (from, vol) => {
      let gain = ctx.createGain();
      gain.gain.value = vol;
      from.connect(gain);
      gain.connect(out);
      return gain;
    },
    pad = (freq, vol) => {
      const buf = engine.ambience?.buffer;
      const clip = buf && getMusicPadClip();
      if (!buf || !clip) return null;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      src.loopStart = clip.start;
      src.loopEnd = clip.start + clip.duration;
      src.playbackRate.value = foldSampleRate(freq / clip.rootHz);
      src.start(now, clip.start);
      nodes.push(src);
      const lp = filt("lowpass", Math.min(1800, freq * 6.5), 0.7, src);
      return level(lp, vol);
    },
    root = scoreOrigin(bedBiome),
    barRate = musicTrack(kind, biome).bpm / 240;
  out.gain.setValueAtTime(1e-4, now);
  const bedGain =
    kind === "boss" ? 0.29 : kind === "victory" ? 0.2 : kind === "defeat" ? 0.17 : kind === "menu" ? 0.18 : 0.22;
  out.gain.linearRampToValueAtTime(bedGain, now + fadeIn);
  out.connect(kind === "boss" ? engine.atmosPump : engine.atmos);
  engine.mbed = { out, nodes, sampled: !!engine.ambience?.buffer };
  try {
    scoreBed({ osc, loop, filt, lfo, level, pad, root, barRate, boss: kind === "boss" }, bedBiome);
  } catch (err) {
    engine.stopMusicBed(0.05);
    throw err;
  }
}

export function stopMusicBed(engine, fade = 0.8) {
  let bed = engine.mbed;
  if (!bed) return;
  engine.mbed = null;
  try {
    let now = engine.ctx.currentTime;
    holdParam(bed.out.gain, now);
    bed.out.gain.setTargetAtTime(0, now, fade / 4);
    stopSources(bed.nodes, bed.out, now + fade + 0.1, engine.offline);
  } catch {}
}

/* Whisper-soft room tone bed of the current biome (plays recorded CC0 air when decoded, sculpted fallback otherwise). */
export function startTone(engine, name) {
  let ctx = engine.ctx;
  if (!ctx || engine.toneBed) return;
  let dead = engine.deadTone[name];
  if (dead != null && ctx.currentTime - dead < 10) return;
  let now = ctx.currentTime,
    gain = ctx.createGain(),
    nodes = [],
    ambBuf = engine.ambience?.buffer,
    scape = hasScape(engine, name),
    ambClip = ambBuf && !scape ? getAmbienceClip(name) : null,
    level = scape
      ? SCAPE_LEVEL[name]
      : (ROOM_TONE_LEVEL[name] || 0.015) * (ambClip ? (ROOM_TONE_HIGHPASS[name]?.[1] ?? 1) : 1);
  engine.toneBed = { name, gain, nodes, boss: false, sampled: !!(ambClip || scape), scape, level };
  try {
    gain.gain.setValueAtTime(1e-4, now);
    gain.gain.setTargetAtTime(level, now, 1.2);
    gain.connect(engine.ambBus);
    if (scape) {
      // the layered soundscape (audio/soundscape.js): long base, detail, morning and weather loops
      engine.toneBed.layers = buildScapeLayers(engine, name, gain, nodes, now);
      if (engine.toneBed.layers) return;
      engine.toneBed.scape = false;
    }
    if (ambClip) {
      const src = ctx.createBufferSource();
      src.buffer = ambBuf;
      src.loop = true;
      src.loopStart = ambClip.start;
      src.loopEnd = ambClip.start + ambClip.duration;
      const highpass = ROOM_TONE_HIGHPASS[name];
      if (highpass) {
        const filter = ctx.createBiquadFilter();
        filter.type = "highpass";
        filter.frequency.value = highpass[0];
        filter.Q.value = 0.7;
        src.connect(filter);
        filter.connect(gain);
      } else src.connect(gain);
      src.start(now, ambClip.start);
      nodes.push(src);
      return;
    }
    let osc = (type, freq) => {
        let node = ctx.createOscillator();
        node.type = type;
        node.frequency.value = freq;
        node.start(now);
        nodes.push(node);
        return node;
      },
      loop = (rate, color) => {
        let node = engine.noiseLoop(rate, color, now);
        nodes.push(node);
        return node;
      },
      filter = (type, freq, q, from) => {
        let node = ctx.createBiquadFilter();
        node.type = type;
        node.frequency.value = freq;
        node.Q.value = q;
        from.connect(node);
        return node;
      },
      amp = (from, vol) => {
        let node = ctx.createGain();
        node.gain.value = vol;
        from.connect(node);
        node.connect(gain);
        return node;
      },
      drift = (param, freq, depth) => {
        let lfo = osc("sine", freq),
          depthGain = ctx.createGain();
        depthGain.gain.value = depth;
        lfo.connect(depthGain);
        depthGain.connect(param);
      };
    const [air, q, pace, low, high] = ROOM_TONE_RECIPES[name] || ROOM_TONE_RECIPES.blossomMeadow;
    const wash = filter("bandpass", air, q, loop(0.68, "pink"));
    drift(wash.frequency, pace, air * 0.34);
    const washGain = amp(wash, 0.43);
    drift(washGain.gain, pace * 0.81, 0.15);
    const ring = amp(osc("sine", low), 0.17);
    drift(ring.gain, pace * 1.67, 0.069);
    amp(filter("bandpass", high, 5, loop(0.79, "brown")), 0.06);
  } catch (err) {
    engine.stopTone(name, 0, 0.05);
    engine.deadTone[name] = ctx.currentTime;
    engine.fail(err);
    return;
  }
}

export function stopTone(engine, name, at = 0, fade = 1.2) {
  stopLocal(engine, Math.min(0.4, fade));
  let tone = engine.toneBed;
  if (!tone || (name && tone.name !== name)) return;
  engine.toneBed = null;
  let now = engine.ctx.currentTime + at,
    end = now + Math.max(0.3, fade * 2.5);
  try {
    holdParam(tone.gain.gain, now);
    tone.gain.gain.setTargetAtTime(0, now, fade * 0.5);
    stopSources(tone.nodes, tone.gain, end, engine.offline);
  } catch {}
}

/* Runs with the scheduler: keeps the room tone of the current biome alive, crossfades it on a biome change,
   and silences the local loops whenever combat is paused or in menus. */
export function syncTone(engine) {
  let ctx = engine.ctx;
  if (!ctx) return;
  let want =
    engine.mode !== "off" && engine.mode !== "victory" && engine.mode !== "defeat" && engine.ambVol > 0
      ? engine.wantBiome()
      : null;
  let upgradeToSample =
    engine.toneBed &&
    ((!engine.toneBed.sampled && !!engine.ambience?.buffer) ||
      (!engine.toneBed.scape && hasScape(engine, engine.toneBed.name)));
  if (engine.toneBed && (!want || engine.toneBed.name !== want || upgradeToSample)) engine.stopTone();
  if (want && !engine.toneBed) {
    let dead = engine.deadTone[want];
    if (dead == null || ctx.currentTime - dead >= 10) engine.startTone(want);
  }
  const liveRun =
    ctx.currentTime - engine.liveT < 0.8 &&
    (engine.mode === "fight" || engine.mode === "boss" || engine.mode === "quiet") &&
    engine.ambVol > 0;
  if (engine.localSt?.channels.size && (!liveRun || !want)) stopLocal(engine, 0.35);
  // the layered soundscape sets its own level every frame (soundscape.js updateScape)
  if (engine.toneBed && !engine.toneBed.layers) {
    let boss = engine.playKind === "boss";
    if (boss !== engine.toneBed.boss) {
      engine.toneBed.boss = boss;
      try {
        let now = ctx.currentTime,
          level = engine.toneBed.level || ROOM_TONE_LEVEL[engine.toneBed.name] || 0.015;
        engine.toneBed.gain.gain.setTargetAtTime(boss ? level * 0.55 : level, now, 0.9);
      } catch {}
    }
  }
}

/* Runs with the scheduler: forgets the voices that have finished. */
export function syncAudio(engine) {
  const now = engine.ctx.currentTime,
    voices = engine.voices;
  if (voices.length <= 8) return;
  for (let i = voices.length - 1; i >= 0; i--)
    if (voices[i].end < now) {
      engine._cleanupVoice(voices[i]);
      voices[i] = voices[voices.length - 1];
      voices.pop();
    }
}
