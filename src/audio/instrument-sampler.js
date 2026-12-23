// Multi-sampled CC0 acoustic instrument & chamber percussion loader (public/audio/instruments.mp3).
import { INSTRUMENT_CLIPS, PERCUSSION_CLIPS } from "./instrument-bank.js";

import { BankSampler, createSampleBank } from "./sample-bank.js";

const sampleBank = createSampleBank("audio/instruments.mp3");
export const preloadInstrumentAudio = sampleBank.preload;

export function pickInstrumentSample(wave, freq) {
  const zones = INSTRUMENT_CLIPS[wave];
  if (!zones || !zones.length || !(freq > 0)) return null;
  let best = zones[0];
  let bestDist = Math.abs(Math.log2(freq / best.rootHz));
  for (let i = 1; i < zones.length; i++) {
    const dist = Math.abs(Math.log2(freq / zones[i].rootHz));
    if (dist < bestDist) {
      best = zones[i];
      bestDist = dist;
    }
  }
  return best;
}

/* playback rates a recorded zone can be stretched to without sounding wrong (about -1.15 / +1.1 octaves) */
export const SAMPLE_RATE_MIN = 0.45;
export const SAMPLE_RATE_MAX = 2.2;
export function sampleRateInRange(rate) {
  return rate >= SAMPLE_RATE_MIN && rate <= SAMPLE_RATE_MAX;
}
/* the rate moved by whole octaves into the usable range: the pitch class (so the key) is kept */
export function foldSampleRate(rate) {
  if (!(rate > 0)) return 1;
  while (rate < SAMPLE_RATE_MIN) rate *= 2;
  while (rate > SAMPLE_RATE_MAX) rate *= 0.5;
  return rate;
}

export function getPercussionClip(name) {
  return (name && PERCUSSION_CLIPS[name]) || null;
}

export class InstrumentSampler extends BankSampler {
  constructor(ctx, options) {
    super(sampleBank, ctx, options);
  }
}
