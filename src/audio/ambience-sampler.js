// Seamless CC0 biome ambience, studio string pad, and nature accent loader (public/audio/ambience.mp3).
import { AMBIENCE_CLIPS, MUSIC_PAD_CLIP, AMBIENCE_ACCENTS } from "./ambience-bank.js";

import { createSampleBank } from "./sample-bank.js";

const sampleBank = createSampleBank("audio/ambience.mp3");
export const preloadAmbienceAudio = sampleBank.preload;

export function getAmbienceClip(biome) {
  return (biome && AMBIENCE_CLIPS[biome]) || AMBIENCE_CLIPS.blossomMeadow || null;
}

export function getMusicPadClip() {
  return MUSIC_PAD_CLIP;
}

const ACCENT_MAP = {
  bird: { key: "bird", gain: 0.14, lo: 0.92, hi: 1.08, lp: 5800 },
  frogs: { key: "frog", gain: 0.15, lo: 0.88, hi: 1.06, lp: 3200 },
  frogChorus: { key: "frogChorus", gain: 0.16, lo: 0.9, hi: 1.08, lp: 3600 },
  drip: { key: "drip", gain: 0.13, lo: 0.86, hi: 1.16, lp: 4600 },
  rainDrop: { key: "rainDrop", gain: 0.11, lo: 0.88, hi: 1.18, lp: 4400 },
  cricket: { key: "cricket", gain: 0.11, lo: 0.94, hi: 1.06, lp: 6200 },
  chirp: { key: "cricket", gain: 0.1, lo: 1.14, hi: 1.28, lp: 6600 },
  wind: { key: "gust", gain: 0.14, lo: 0.86, hi: 1.02, lp: 1850 },
  gust: { key: "gust", gain: 0.15, lo: 0.95, hi: 1.12, lp: 2100 },
  cinderGust: { biome: "emberHill", offset: 2.4, duration: 0.95, gain: 0.14, lo: 0.9, hi: 1.03, lp: 2100 },
  dustRush: { biome: "sunDunes", offset: 2.1, duration: 1.05, gain: 0.16, lo: 0.9, hi: 1.08, lp: 1750 },
};

export function getAmbienceAccent(id) {
  const spec = id && ACCENT_MAP[id];
  if (!spec) return null;
  if (spec.biome) {
    return { ...spec, start: AMBIENCE_CLIPS[spec.biome].start + spec.offset };
  }
  const clip = AMBIENCE_ACCENTS[spec.key];
  return clip ? { ...spec, ...clip } : null;
}

export function playAmbienceAccent(engine, id, a = {}) {
  const buf = engine?.ambience?.buffer;
  const spec = buf && getAmbienceAccent(id);
  const ctx = engine?.ctx;
  if (!buf || !spec || !ctx) return false;
  const rate = engine.offline ? (spec.lo + spec.hi) * 0.5 : spec.lo + Math.random() * (spec.hi - spec.lo);
  const dur = spec.duration / rate;
  const start = engine.nowT();
  const end = start + dur + 0.03;
  const voice = engine.claim(0.5, start, end);
  if (!voice) return true;
  if (engine.budgetOnly) return true;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = rate;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.setValueAtTime(spec.lp, start);
  lp.Q.value = 0.65;
  const amp = ctx.createGain();
  const level = Math.max(0.001, spec.gain * (a.g ?? 1));
  const fadeIn = Math.min(0.03, dur * 0.18);
  const fadeOut = Math.min(0.12, dur * 0.28);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(level, start + fadeIn);
  amp.gain.setValueAtTime(level, Math.max(start + fadeIn, start + dur - fadeOut));
  amp.gain.linearRampToValueAtTime(0, start + dur);
  src.connect(lp);
  lp.connect(amp);
  voice.node = src;
  voice.filter = lp;
  voice.amp = amp;
  engine.route(amp, { dest: engine.ambBus, pan: a.pan || 0, rev: Math.max(engine.curRev || 0, 0.24) }, voice);
  src.start(start, spec.start, spec.duration);
  src.stop(end);
  if (!engine.offline) src.onended = () => engine._cleanupVoice(voice);
  return true;
}

export class AmbienceSampler {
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
