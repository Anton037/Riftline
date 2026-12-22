// Handcrafted Cozy Diorama & Biome-Adventure Original Score (v5.6):
// Seven cohesive, diatonic, groove-driven acoustic compositions (Title + 6 Biomes, Fight & Boss)
// played by real CC0 VSCO-2-CE studio instruments & percussion with steady rhythmic pulse and
// authored 4-bar melodies (no random modulo note-scrambling or jarring out-of-key transpositions).
import { SUSTAINED } from "./instrument-kinds.js";

const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);

// Convert any signed diatonic scale degree (e.g. -2, 0..6, 7..14) into exact MIDI note in ONE key.
function scaleMidi(tonic, scale, deg) {
  const len = scale.length;
  const oct = Math.floor(deg / len);
  const idx = ((deg % len) + len) % len;
  return tonic + oct * 12 + scale[idx];
}

// Each theme defines:
//  - tonic + 7-note diatonic scale (guarantees 100% harmonic coherence across chords & melodies!)
//  - chordsA / chordsB: 4-bar diatonic triads [rootDeg, thirdDeg, fifthDeg]
//  - melA / melB: 4 authored bars of [step(0..15), scaleDeg, durBeats, accent?]
//  - bassSteps: rhythmic bass pocket [[step, chordToneIdx(0=root,2=fifth), octOffset], ...]
//  - arpSteps: chord accompaniment steps & chordTone indices locking into the groove
//  - groove: steady acoustic percussion pattern for fight waves (always audible & grounded!)
const MENU_THEME = {
  id: "menu",
  tonic: 55, // G Major (warm twilight hearth & expedition — distinct key, tempo & voicing from every biome)
  scale: [0, 2, 4, 5, 7, 9, 11],
  bpm: [78, 118],
  bars: 16,
  lead: "reed",
  comp: "ceramic",
  answer: "celesta",
  bed: [210, 0.12, 0.04],
  chordsA: [
    [0, 2, 4], // G
    [4, 6, 8], // D
    [5, 7, 9], // Em
    [3, 5, 7], // C
  ],
  chordsB: [
    [1, 3, 5], // Am
    [5, 7, 9], // Em
    [3, 5, 7], // C
    [4, 6, 8], // D
  ],
  melA: [
    [
      [0, 2, 1.8, 1],
      [8, 4, 1.4],
      [12, 5, 1.0],
    ],
    [
      [0, 4, 1.8, 1],
      [8, 2, 1.2],
      [12, 1, 1.0],
    ],
    [
      [0, 0, 1.6, 1],
      [6, 2, 1.0],
      [10, 4, 1.4],
    ],
    [
      [0, 3, 2.0, 1],
      [8, 2, 1.6],
    ],
  ],
  melB: [
    [
      [0, 5, 1.8, 1],
      [8, 7, 1.2],
      [12, 5, 1.0],
    ],
    [
      [0, 4, 1.8, 1],
      [8, 2, 1.4],
    ],
    [
      [0, 3, 1.5, 1],
      [6, 4, 1.0],
      [10, 5, 1.4],
    ],
    [
      [0, 4, 2.2, 1],
      [10, 2, 1.4],
    ],
  ],
  bassSteps: [
    [0, 0, -12, 1.0],
    [8, 2, -12, 0.7],
  ],
  arpSteps: [
    [0, 0],
    [4, 1],
    [8, 2],
    [12, 1],
  ],
  groove: {
    low: [[0, "bdrum", 0.036]],
    mid: [],
    high: [[8, "shaker", 0.015]],
  },
};

// Celebratory Victory Theme (Wave 20 Clear / Pre-Endless Crown — D Lydian/Major, 104 BPM)
const VICTORY_THEME = {
  id: "victory",
  tonic: 50,
  scale: [0, 2, 4, 6, 7, 9, 11],
  bpm: [104, 104],
  bars: 16,
  lead: "brass",
  comp: "harp",
  answer: "celesta",
  bed: [240, 0.14, 0.05],
  chordsA: [
    [0, 2, 4], // D
    [4, 6, 8], // A
    [5, 7, 9], // Bm
    [3, 5, 7], // G#dim/G6 -> warm Lydian lift
  ],
  chordsB: [
    [3, 5, 7],
    [4, 6, 8],
    [5, 7, 9],
    [0, 2, 4],
  ],
  melA: [
    [
      [0, 0, 1.0, 1],
      [4, 2, 0.9],
      [6, 4, 1.1],
      [10, 7, 1.4, 1],
    ],
    [
      [0, 6, 1.2, 1],
      [4, 4, 1.0],
      [8, 5, 1.2],
      [12, 4, 1.0],
    ],
    [
      [0, 5, 1.2, 1],
      [4, 7, 1.0],
      [8, 8, 1.2],
      [12, 7, 1.0],
    ],
    [
      [0, 6, 1.5, 1],
      [6, 4, 1.0],
      [10, 7, 1.5],
    ],
  ],
  melB: [
    [
      [0, 7, 1.3, 1],
      [4, 8, 0.9],
      [8, 9, 1.3, 1],
      [12, 7, 1.0],
    ],
    [
      [0, 8, 1.2, 1],
      [4, 7, 0.9],
      [8, 6, 1.2],
      [12, 4, 1.0],
    ],
    [
      [0, 5, 1.2, 1],
      [6, 6, 0.9],
      [8, 7, 1.4, 1],
      [12, 8, 1.0],
    ],
    [
      [0, 7, 2.0, 1],
      [8, 4, 1.6],
    ],
  ],
  bassSteps: [
    [0, 0, -12, 0.85],
    [6, 2, -12, 0.55],
    [8, 0, -12, 0.65],
    [12, 2, -12, 0.5],
  ],
  arpSteps: [
    [0, 0],
    [4, 1],
    [8, 2],
    [12, 1],
    [14, 2],
  ],
  groove: {
    low: [
      [0, "bdrum", 0.056],
      [8, "bdrum", 0.042],
    ],
    mid: [
      [4, "rim", 0.034],
      [12, "rim", 0.038],
    ],
    high: [
      [2, "tamb", 0.022],
      [6, "tamb", 0.02],
      [10, "tamb", 0.022],
      [14, "tamb", 0.024],
    ],
  },
};

// Reflective Defeat Elegy (Death Screen — D Natural Minor, 66 BPM)
const DEFEAT_THEME = {
  id: "defeat",
  tonic: 50,
  scale: [0, 2, 3, 5, 7, 8, 10],
  bpm: [66, 66],
  bars: 16,
  lead: "reed",
  comp: "harp",
  answer: "bow",
  bed: [165, 0.1, 0.035],
  chordsA: [
    [0, 2, 4], // Dm
    [5, 7, 9], // Bb
    [2, 4, 6], // F
    [6, 8, 10], // C
  ],
  chordsB: [
    [3, 5, 7], // Gm
    [0, 2, 4], // Dm
    [4, 6, 8], // Am
    [0, 2, 4], // Dm
  ],
  melA: [
    [
      [0, 4, 1.8, 1],
      [8, 2, 1.6],
    ],
    [
      [0, 5, 1.8, 1],
      [8, 4, 1.4],
      [12, 2, 1.2],
    ],
    [
      [0, 2, 1.8, 1],
      [8, 1, 1.6],
    ],
    [
      [0, 0, 2.2, 1],
      [10, -1, 1.4],
    ],
  ],
  melB: [
    [
      [0, 5, 1.8, 1],
      [8, 3, 1.6],
    ],
    [
      [0, 4, 1.8, 1],
      [8, 2, 1.4],
      [12, 1, 1.2],
    ],
    [
      [0, 2, 1.8, 1],
      [8, 1, 1.6],
    ],
    [[0, 0, 2.6, 1]],
  ],
  bassSteps: [
    [0, 0, -12, 1.1],
    [8, 2, -12, 0.7],
  ],
  arpSteps: [
    [0, 0],
    [6, 1],
    [10, 2],
  ],
  groove: {
    low: [[0, "bdrum", 0.03]],
    mid: [],
    high: [],
  },
};

const THEMES = {
  // 1. Blossom Meadow: a spring country dance (D major, 104 BPM, a light skip; clarinet tune over oom-pah pizzicato,
  //    a flute answering like a songbird, tambourine and woodblock)
  blossomMeadow: {
    id: "blossomMeadow",
    tonic: 50,
    scale: [0, 2, 4, 5, 7, 9, 11],
    bpm: [104, 128],
    lead: "reed",
    comp: "pizz",
    answer: "flute",
    bed: [220, 0.14, 0.05],
    style: { swing: 0.08, leadLen: 0.9 },
    chordsA: [
      [0, 2, 4], // D
      [3, 5, 7], // G
      [5, 7, 9], // Bm
      [4, 6, 8], // A
    ],
    chordsB: [
      [3, 5, 7], // G
      [0, 2, 4], // D
      [1, 3, 5], // Em
      [4, 6, 8], // A
    ],
    melA: [
      [
        [0, 4, 1.0, 1],
        [4, 2, 0.5],
        [6, 4, 0.5],
        [8, 7, 1.2],
        [12, 4, 0.9],
      ],
      [
        [0, 5, 1.0, 1],
        [4, 3, 0.5],
        [6, 5, 0.5],
        [8, 7, 1.0],
        [12, 5, 0.9],
      ],
      [
        [0, 4, 0.8, 1],
        [4, 5, 0.5],
        [6, 4, 0.5],
        [8, 2, 1.0],
        [12, 1, 0.9],
      ],
      [
        [0, 1, 1.0, 1],
        [4, 2, 0.6],
        [8, 4, 1.8],
      ],
    ],
    melB: [
      [
        [0, 7, 1.2, 1],
        [6, 8, 0.6],
        [8, 9, 0.8],
        [12, 7, 0.9],
      ],
      [
        [0, 9, 1.0, 1],
        [4, 8, 0.5],
        [6, 7, 0.5],
        [8, 4, 1.2],
        [12, 2, 0.8],
      ],
      [
        [0, 3, 0.8, 1],
        [4, 4, 0.5],
        [6, 5, 0.5],
        [8, 4, 0.9],
        [12, 1, 0.9],
      ],
      [
        [0, 4, 1.0, 1],
        [4, 5, 0.5],
        [6, 6, 0.5],
        [8, 7, 1.6],
      ],
    ],
    bassSteps: [
      [0, 0, -12, 0.8],
      [4, 2, -12, 0.36],
      [8, 0, -12, 0.66],
      [12, 2, -12, 0.36],
    ],
    arpSteps: [
      [2, 1],
      [6, 2],
      [10, 1],
      [14, 2],
    ],
    groove: {
      low: [
        [0, "bdrum", 0.07],
        [8, "bdrum", 0.056],
      ],
      mid: [
        [4, "tamb", 0.05],
        [12, "tamb", 0.054],
        [14, "rim", 0.034],
      ],
      high: [
        [2, "shaker", 0.022],
        [6, "shaker", 0.02],
        [10, "shaker", 0.022],
        [14, "shaker", 0.018],
      ],
    },
  },

  // 2. Snow Ridge: crystalline 12/8 alpine lilt (F Lydian, 78 BPM; reed flute over triplet celesta and sleigh bells)
  snowRidge: {
    id: "snowRidge",
    tonic: 53,
    scale: [0, 2, 4, 6, 7, 9, 11],
    bpm: [78, 100],
    lead: "flute",
    comp: "celesta",
    answer: "harp",
    bed: [262, 0.2, 0.048],
    style: { triplet: true, leadLen: 1.25 },
    chordsA: [
      [0, 2, 4],
      [4, 6, 8],
      [5, 7, 9],
      [3, 5, 7],
    ],
    chordsB: [
      [3, 5, 7],
      [0, 2, 4],
      [1, 3, 5],
      [4, 6, 8],
    ],
    melA: [
      [
        [0, 4, 1.3, 1],
        [4, 7, 0.9],
        [8, 6, 1.1],
        [12, 4, 1.0],
      ],
      [
        [0, 4, 1.2, 1],
        [6, 5, 0.9],
        [8, 4, 1.1],
        [12, 2, 1.0],
      ],
      [
        [0, 5, 1.3, 1],
        [4, 4, 0.8],
        [8, 2, 1.1],
        [12, 3, 1.0],
      ],
      [
        [0, 3, 1.5, 1],
        [6, 2, 0.9],
        [8, 0, 1.6],
      ],
    ],
    melB: [
      [
        [0, 8, 1.3, 1],
        [4, 7, 0.9],
        [8, 5, 1.1],
        [12, 3, 1.0],
      ],
      [
        [0, 4, 1.3, 1],
        [6, 5, 0.9],
        [8, 7, 1.2],
        [12, 4, 0.9],
      ],
      [
        [0, 5, 1.2, 1],
        [4, 6, 0.9],
        [8, 7, 1.1],
        [12, 5, 1.0],
      ],
      [
        [0, 4, 1.6, 1],
        [8, 2, 1.4],
      ],
    ],
    bassSteps: [
      [0, 0, -12, 1.2],
      [8, 2, -12, 0.8],
    ],
    arpSteps: [
      [0, 0],
      [4, 1],
      [8, 2],
      [12, 1],
    ],
    groove: {
      low: [
        [0, "bdrum", 0.074],
        [8, "bdrum", 0.05],
      ],
      mid: [[8, "claves", 0.03]],
      high: [
        [4, "tamb", 0.02],
        [12, "tamb", 0.022],
      ],
    },
  },

  // 3. Moss Bog: swampy shuffle (G Mixolydian, 108 BPM, heavy triplet swing; staccato marimba, walking plucked bass)
  mossBog: {
    id: "mossBog",
    tonic: 43,
    scale: [0, 2, 4, 5, 7, 9, 10],
    bpm: [108, 118],
    lead: "marimba",
    comp: "kalimba",
    answer: "bassoon",
    bed: [196, 0.18, 0.065],
    style: { swing: 0.33, leadLen: 0.55, croak: true },
    chordsA: [
      [0, 2, 4], // G
      [6, 8, 10], // F
      [3, 5, 7], // C
      [0, 2, 4], // G
    ],
    chordsB: [
      [3, 5, 7], // C
      [0, 2, 4], // G
      [6, 8, 10], // F
      [4, 6, 8], // D
    ],
    melA: [
      [
        [0, 7, 1.0, 1],
        [3, 9, 0.8],
        [6, 11, 0.9],
        [8, 9, 1.0],
        [12, 7, 1.0],
      ],
      [
        [0, 6, 1.0, 1],
        [4, 8, 0.9],
        [8, 10, 1.0],
        [12, 8, 0.9],
      ],
      [
        [0, 10, 1.1, 1],
        [3, 9, 0.8],
        [6, 7, 0.9],
        [10, 5, 1.0],
        [14, 7, 0.8],
      ],
      [
        [0, 7, 1.4, 1],
        [6, 4, 0.9],
        [8, 7, 1.5],
      ],
    ],
    melB: [
      [
        [0, 10, 1.1, 1],
        [4, 11, 0.9],
        [8, 12, 1.1],
        [12, 10, 0.9],
      ],
      [
        [0, 11, 1.1, 1],
        [4, 9, 0.8],
        [8, 7, 1.1],
        [12, 9, 0.9],
      ],
      [
        [0, 8, 1.1, 1],
        [4, 6, 0.9],
        [8, 8, 1.0],
        [12, 10, 0.9],
      ],
      [
        [0, 9, 1.5, 1],
        [8, 7, 1.5],
      ],
    ],
    bassSteps: [
      [0, 0, 0, 0.42],
      [4, 2, 0, 0.3],
      [8, 1, 0, 0.36],
      [11, 2, 0, 0.22],
      [12, 0, 12, 0.26],
    ],
    arpSteps: [
      [2, 1],
      [6, 2],
      [10, 1],
      [14, 2],
    ],
    groove: {
      low: [
        [0, "tumba", 0.085],
        [7, "tumba", 0.06],
        [10, "tumba", 0.072],
      ],
      mid: [
        [4, "conga", 0.068],
        [12, "conga", 0.072],
        [15, "claves", 0.044],
      ],
      high: [
        [2, "shaker", 0.032],
        [6, "shaker", 0.028],
        [10, "shaker", 0.032],
        [14, "shaker", 0.028],
      ],
    },
  },

  // 4. Star Hall: weightless half-time observatory (C# Lydian augmented, 70 BPM; soaring strings over echoing harp 16ths)
  starHall: {
    id: "starHall",
    tonic: 49,
    scale: [0, 2, 4, 6, 8, 9, 11],
    bpm: [70, 150],
    lead: "violin",
    comp: "harp",
    answer: "celesta",
    bed: [247, 0.22, 0.07],
    style: { leadLen: 1.7, arp16: true, drone: "bow" },
    chordsA: [
      [0, 2, 4],
      [5, 7, 9],
      [2, 4, 6],
      [6, 8, 10],
    ],
    chordsB: [
      [3, 5, 7],
      [0, 2, 4],
      [5, 7, 9],
      [4, 6, 8],
    ],
    melA: [
      [
        [0, 4, 1.5, 1],
        [6, 5, 0.9],
        [8, 4, 1.1],
        [12, 2, 1.0],
      ],
      [
        [0, 5, 1.4, 1],
        [6, 4, 0.9],
        [8, 2, 1.2],
        [12, 0, 1.0],
      ],
      [
        [0, 2, 1.3, 1],
        [4, 4, 0.9],
        [8, 6, 1.2],
        [12, 4, 1.0],
      ],
      [
        [0, 6, 1.5, 1],
        [6, 4, 0.9],
        [8, 3, 1.5],
      ],
    ],
    melB: [
      [
        [0, 7, 1.4, 1],
        [4, 6, 0.9],
        [8, 5, 1.2],
        [12, 3, 1.0],
      ],
      [
        [0, 4, 1.4, 1],
        [6, 2, 0.9],
        [8, 0, 1.3],
      ],
      [
        [0, 5, 1.3, 1],
        [4, 7, 0.9],
        [8, 6, 1.2],
        [12, 5, 1.0],
      ],
      [
        [0, 4, 1.8, 1],
        [8, 2, 1.5],
      ],
    ],
    bassSteps: [[0, 0, -12, 1.6]],
    arpSteps: [
      [0, 0],
      [2, 1],
      [4, 2],
      [6, 3],
      [8, 2],
      [10, 1],
      [12, 0],
      [14, 2],
    ],
    groove: {
      low: [[0, "bdrum", 0.062]],
      mid: [[8, "rim", 0.046]],
      high: [
        [4, "shaker", 0.02],
        [12, "shaker", 0.022],
      ],
    },
  },

  // 5. Ember Hill: forge war-drums (A Phrygian, 116 BPM; low brass in fifths, chugging strings, taiko and anvil)
  emberHill: {
    id: "emberHill",
    tonic: 45,
    scale: [0, 1, 3, 5, 7, 8, 10],
    bpm: [116, 126],
    lead: "brass",
    comp: "bow",
    answer: "ceramic",
    bed: [147, 0.16, 0.056],
    style: { leadFifth: true, chug: true },
    chordsA: [
      [0, 2, 4],
      [5, 7, 9],
      [6, 8, 10],
      [4, 6, 8],
    ],
    chordsB: [
      [3, 5, 7],
      [0, 2, 4],
      [5, 7, 9],
      [4, 6, 8],
    ],
    melA: [
      [
        [0, 7, 1.4, 1],
        [6, 9, 0.9],
        [8, 10, 1.2],
        [12, 9, 0.9],
      ],
      [
        [0, 12, 1.4, 1],
        [6, 11, 0.9],
        [8, 9, 1.3],
      ],
      [
        [0, 10, 1.3, 1],
        [4, 9, 0.9],
        [8, 8, 1.1],
        [12, 6, 1.0],
      ],
      [
        [0, 7, 1.6, 1],
        [8, 4, 1.4],
      ],
    ],
    melB: [
      [
        [0, 10, 1.3, 1],
        [4, 12, 0.9],
        [8, 11, 1.2],
        [12, 10, 0.9],
      ],
      [
        [0, 9, 1.4, 1],
        [6, 7, 0.9],
        [8, 9, 1.3],
      ],
      [
        [0, 12, 1.3, 1],
        [4, 10, 0.9],
        [8, 9, 1.1],
        [12, 8, 0.9],
      ],
      [
        [0, 7, 1.8, 1],
        [8, 6, 1.4],
      ],
    ],
    bassSteps: [
      [0, 0, -12, 0.5],
      [2, 0, 0, 0.26],
      [4, 0, -12, 0.4],
      [6, 0, 0, 0.26],
      [8, 0, -12, 0.5],
      [10, 0, 0, 0.26],
      [12, 0, -12, 0.4],
      [14, 1, 0, 0.26],
    ],
    arpSteps: [
      [0, 0],
      [3, 0],
      [6, 0],
      [10, 2],
      [12, 0],
    ],
    groove: {
      low: [
        [0, "taiko", 0.1],
        [3, "taikoHand", 0.06],
        [6, "taiko", 0.08],
        [8, "taiko", 0.09],
        [11, "taikoHand", 0.062],
        [14, "taikoHand", 0.07],
      ],
      mid: [
        [4, "anvil", 0.05],
        [12, "anvil", 0.054],
      ],
      high: [
        [2, "shaker", 0.026],
        [7, "shaker", 0.02],
        [10, "shaker", 0.026],
        [15, "shaker", 0.02],
      ],
    },
  },

  // 6. Sun Dunes: Hijaz caravan (E Phrygian dominant, 124 BPM, 3+3+2; sliding reed over oud-style harp and a tonic drone)
  sunDunes: {
    id: "sunDunes",
    tonic: 52,
    scale: [0, 1, 4, 5, 7, 8, 10],
    bpm: [124, 144],
    lead: "oboe",
    comp: "harp",
    answer: "pizz",
    bed: [247, 0.2, 0.075],
    style: { grace: true, drone: "reed", oud: true },
    chordsA: [
      [0, 2, 4],
      [6, 8, 10],
      [3, 5, 7],
      [0, 2, 4],
    ],
    chordsB: [
      [2, 4, 6],
      [6, 8, 10],
      [3, 5, 7],
      [4, 6, 8],
    ],
    melA: [
      [
        [0, 4, 1.1, 1],
        [3, 5, 0.8],
        [6, 4, 0.9],
        [8, 2, 1.1],
        [12, 4, 0.9],
      ],
      [
        [0, 6, 1.1, 1],
        [3, 5, 0.8],
        [6, 4, 0.9],
        [10, 2, 1.1],
      ],
      [
        [0, 3, 1.1, 1],
        [3, 4, 0.8],
        [6, 5, 0.9],
        [8, 7, 1.1],
        [12, 5, 0.9],
      ],
      [
        [0, 4, 1.4, 1],
        [6, 2, 0.9],
        [8, 0, 1.5],
      ],
    ],
    melB: [
      [
        [0, 7, 1.1, 1],
        [3, 6, 0.8],
        [6, 5, 0.9],
        [8, 4, 1.1],
        [12, 5, 0.9],
      ],
      [
        [0, 6, 1.1, 1],
        [4, 4, 0.9],
        [8, 2, 1.1],
        [12, 4, 0.9],
      ],
      [
        [0, 5, 1.1, 1],
        [3, 7, 0.8],
        [6, 6, 0.9],
        [8, 5, 1.1],
        [12, 4, 0.9],
      ],
      [
        [0, 4, 1.5, 1],
        [8, 2, 1.4],
      ],
    ],
    bassSteps: [
      [0, 0, -12, 0.55],
      [6, 0, -12, 0.42],
      [12, 2, -12, 0.36],
    ],
    arpSteps: [
      [0, 0],
      [3, 1],
      [6, 2],
      [8, 1],
      [11, 2],
      [14, 1],
    ],
    groove: {
      low: [
        [0, "tumba", 0.09],
        [6, "tumba", 0.07],
        [12, "tumba", 0.066],
      ],
      mid: [
        [3, "conga", 0.068],
        [8, "rim", 0.05],
        [11, "conga", 0.072],
        [14, "conga", 0.058],
      ],
      high: [
        [2, "tamb", 0.03],
        [6, "tamb", 0.024],
        [10, "tamb", 0.03],
        [15, "tamb", 0.022],
      ],
    },
  },
};

// Guardian scores: every boss has its own progression, melody, bass line and ostinato instead of replaying the
// calm biome tune faster. All are 4/4 so drums, bass and melody share the barline; phrases are 4 bars and the
// 24-bar loop runs A1 A2 B1 B2 B1' B2'. Degrees index the biome's own scale (7 = the octave above the tonic).
// ost: a repeating figure that follows the chord ([step, chord tone, octave lift]).
const BOSS_SCORES = {
  // Blossom Stag (138 BPM, D Mixolydian): a galloping fiddle reel over woodblock hooves and a frame drum, a hunting
  // horn on the downbeats and a rolling harp ostinato.
  blossomMeadow: {
    lead: "violin",
    style: { bpm: 138, scale: [0, 2, 4, 5, 7, 9, 10], kick: [0, 8], kickF: 76, kit: "hooves" },
    chordsA: [
      [0, 2, 4],
      [6, 8, 10],
      [3, 5, 7],
      [0, 2, 4],
    ],
    chordsB: [
      [5, 7, 9],
      [6, 8, 10],
      [3, 5, 7],
      [4, 6, 8],
    ],
    melA: [
      [
        [0, 7, 0.5, 1],
        [2, 4, 0.5],
        [4, 2, 0.5],
        [6, 4, 0.5],
        [8, 7, 0.5, 1],
        [10, 8, 0.5],
        [12, 9, 0.8],
      ],
      [
        [0, 6, 0.5, 1],
        [2, 3, 0.5],
        [4, 1, 0.5],
        [6, 3, 0.5],
        [8, 6, 0.5, 1],
        [10, 7, 0.5],
        [12, 8, 0.8],
      ],
      [
        [0, 5, 0.5, 1],
        [2, 3, 0.5],
        [4, 5, 0.5],
        [6, 7, 0.5],
        [8, 9, 0.8, 1],
        [12, 7, 0.5],
        [14, 5, 0.5],
      ],
      [
        [0, 4, 0.8, 1],
        [4, 2, 0.5],
        [6, 1, 0.5],
        [8, 0, 1.4],
      ],
    ],
    melB: [
      [
        [0, 9, 1.0, 1],
        [4, 8, 0.5],
        [6, 7, 0.5],
        [8, 5, 1.0],
        [12, 7, 0.8],
      ],
      [
        [0, 8, 1.0, 1],
        [4, 7, 0.5],
        [6, 6, 0.5],
        [8, 3, 1.0],
        [12, 6, 0.8],
      ],
      [
        [0, 7, 0.5, 1],
        [2, 5, 0.5],
        [4, 3, 0.5],
        [6, 5, 0.5],
        [8, 7, 0.5, 1],
        [10, 9, 0.5],
        [12, 10, 0.8],
      ],
      [
        [0, 8, 1.0, 1],
        [4, 6, 0.5],
        [6, 4, 0.5],
        [8, 4, 1.6],
      ],
    ],
    bass: [
      [0, 0, -12, 0.45],
      [4, 2, -12, 0.3],
      [6, 0, -12, 0.2],
      [8, 0, -12, 0.4],
      [12, 2, -12, 0.3],
      [14, 1, -12, 0.2],
    ],
    ost: {
      voice: "harp",
      vol: 0.03,
      steps: [
        [0, 0, 12],
        [2, 1, 12],
        [4, 2, 12],
        [6, 1, 24],
        [8, 0, 24],
        [10, 2, 12],
        [12, 1, 12],
        [14, 2, 24],
      ],
    },
  },
  // Ice Crystal (100 BPM in a 12/8 lilt, F Lydian): a cold glass-key line over cascading triplet celesta and
  // cracking glass.
  snowRidge: {
    lead: "ceramic",
    style: { bpm: 100, triplet: true, kick: [0, 8], kickF: 104, kit: "glass" },
    chordsA: [
      [5, 7, 9],
      [3, 5, 7],
      [0, 2, 4],
      [4, 6, 8],
    ],
    chordsB: [
      [1, 3, 5],
      [5, 7, 9],
      [3, 5, 7],
      [4, 6, 8],
    ],
    melA: [
      [
        [0, 9, 1, 1],
        [4, 8, 0.6],
        [6, 7, 0.6],
        [8, 5, 1.6],
      ],
      [
        [0, 7, 1, 1],
        [4, 5, 0.6],
        [6, 4, 0.6],
        [8, 3, 1.6],
      ],
      [
        [0, 4, 1, 1],
        [4, 5, 0.6],
        [6, 7, 0.6],
        [8, 9, 1.2],
        [14, 8, 0.4],
      ],
      [
        [0, 7, 2.4, 1],
        [12, 6, 1],
      ],
    ],
    melB: [
      [
        [0, 8, 1, 1],
        [4, 9, 0.6],
        [6, 10, 0.6],
        [8, 12, 1.6],
      ],
      [
        [0, 11, 1, 1],
        [4, 9, 0.6],
        [8, 8, 1.2],
        [12, 7, 1],
      ],
      [
        [0, 10, 1, 1],
        [4, 9, 0.6],
        [6, 8, 0.6],
        [8, 7, 1.2],
        [12, 5, 1],
      ],
      [
        [0, 4, 2.4, 1],
        [12, 6, 1],
      ],
    ],
    bass: [
      [0, 0, -12, 0.5],
      [6, 0, -12, 0.25],
      [8, 0, -12, 0.4],
      [12, 1, -12, 0.3],
    ],
    ost: {
      voice: "celesta",
      vol: 0.026,
      steps: [
        [0, 2, 24],
        [2, 1, 24],
        [4, 0, 24],
        [6, 2, 12],
        [8, 1, 24],
        [10, 0, 24],
        [12, 2, 12],
        [14, 1, 12],
      ],
    },
  },
  // Moss Queen (118 BPM swamp shuffle, G Dorian): a sly bowed melody over swung kalimba, croaking bass
  // slides and hand drums.
  mossBog: {
    lead: "bow",
    style: { bpm: 118, swing: 0.3, scale: [0, 2, 3, 5, 7, 9, 10], kick: [0, 7, 10], kickF: 82, kit: "hand" },
    chordsA: [
      [0, 2, 4],
      [6, 8, 10],
      [3, 5, 7],
      [0, 2, 4],
    ],
    chordsB: [
      [5, 7, 9],
      [3, 5, 7],
      [4, 6, 8],
      [6, 8, 10],
    ],
    melA: [
      [
        [0, 7, 0.8, 1],
        [3, 6, 0.6],
        [6, 4, 0.8],
        [10, 6, 0.6],
        [12, 7, 1],
      ],
      [
        [0, 8, 0.8, 1],
        [3, 6, 0.6],
        [6, 5, 0.8],
        [10, 6, 1.2],
      ],
      [
        [0, 5, 0.8, 1],
        [3, 7, 0.6],
        [6, 10, 0.8],
        [10, 9, 0.6],
        [12, 7, 1],
      ],
      [
        [0, 7, 2, 1],
        [10, 4, 0.6],
        [12, 6, 1],
      ],
    ],
    melB: [
      [
        [0, 9, 0.8, 1],
        [3, 7, 0.6],
        [6, 5, 0.8],
        [10, 7, 1.2],
      ],
      [
        [0, 10, 0.8, 1],
        [3, 9, 0.6],
        [6, 7, 0.8],
        [10, 5, 1.2],
      ],
      [
        [0, 8, 0.8, 1],
        [3, 6, 0.6],
        [6, 4, 0.8],
        [10, 6, 0.6],
        [12, 8, 1],
      ],
      [
        [0, 6, 1.6, 1],
        [8, 7, 0.6],
        [10, 8, 0.6],
        [12, 7, 1.2],
      ],
    ],
    bass: [
      [0, 0, -12, 0.4],
      [3, 0, -12, 0.25],
      [6, 2, -12, 0.3],
      [10, 1, -12, 0.3],
      [12, 0, -12, 0.25],
    ],
    ost: {
      voice: "kalimba",
      vol: 0.032,
      steps: [
        [0, 0, 12],
        [3, 2, 12],
        [6, 1, 12],
        [10, 2, 12],
        [12, 0, 24],
        [14, 2, 12],
      ],
    },
  },
  // Star Heart (150 BPM, half-time, C# Lydian augmented): a high celesta theme over racing harp 16ths
  // grouped 3+3+3+3+2+2, under a swelling string drone.
  starHall: {
    lead: "celesta",
    style: { bpm: 150, kick: [0, 10], kickF: 62, kit: "astral", accents: [0, 3, 6, 9, 12, 14] },
    chordsA: [
      [0, 2, 4],
      [5, 7, 9],
      [2, 4, 6],
      [6, 8, 10],
    ],
    chordsB: [
      [3, 5, 7],
      [5, 7, 9],
      [6, 8, 10],
      [0, 2, 4],
    ],
    melA: [
      [
        [0, 7, 1.4, 1],
        [6, 9, 0.6],
        [8, 11, 1.4],
      ],
      [
        [0, 12, 1.4, 1],
        [6, 11, 0.6],
        [8, 9, 1.4],
      ],
      [
        [0, 9, 1, 1],
        [4, 11, 0.6],
        [8, 13, 1],
        [12, 11, 1],
      ],
      [
        [0, 10, 2.4, 1],
        [12, 8, 1],
      ],
    ],
    melB: [
      [
        [0, 10, 1.4, 1],
        [6, 12, 0.6],
        [8, 14, 1.4],
      ],
      [
        [0, 12, 1, 1],
        [4, 11, 0.6],
        [8, 9, 1.4],
      ],
      [
        [0, 13, 1, 1],
        [4, 12, 0.6],
        [8, 10, 1],
        [12, 8, 1],
      ],
      [
        [0, 7, 2.6, 1],
        [12, 9, 1],
      ],
    ],
    bass: [
      [0, 0, -12, 0.6],
      [8, 0, -12, 0.4],
      [12, 2, -12, 0.3],
    ],
    ost: {
      voice: "harp",
      vol: 0.03,
      steps: [
        [0, 0, 0],
        [2, 1, 0],
        [4, 2, 0],
        [6, 0, 12],
        [8, 1, 12],
        [10, 2, 12],
        [12, 0, 24],
        [14, 2, 12],
      ],
    },
  },
  // Ember King (126 BPM half-time doom stomp, A harmonic minor): a heavy brass march over chugging low strings,
  // war drums, anvils and a double-kick when enraged.
  emberHill: {
    lead: "tuba",
    style: { bpm: 126, scale: [0, 2, 3, 5, 7, 8, 11], kick: [0, 3, 8], kickF: 58, kit: "forge" },
    chordsA: [
      [0, 2, 4],
      [5, 7, 9],
      [6, 8, 10],
      [0, 2, 4],
    ],
    chordsB: [
      [3, 5, 7],
      [0, 2, 4],
      [5, 7, 9],
      [4, 6, 8],
    ],
    melA: [
      [
        [0, 0, 1, 1],
        [4, 2, 0.6],
        [6, 4, 0.6],
        [8, 7, 1.6],
      ],
      [
        [0, 5, 1, 1],
        [4, 4, 0.6],
        [6, 2, 0.6],
        [8, 5, 1.6],
      ],
      [
        [0, 6, 1, 1],
        [4, 5, 0.6],
        [6, 4, 0.6],
        [8, 3, 1],
        [12, 2, 1],
      ],
      [
        [0, 4, 2.4, 1],
        [12, 0, 1],
      ],
    ],
    melB: [
      [
        [0, 3, 1, 1],
        [4, 5, 0.6],
        [6, 7, 0.6],
        [8, 8, 1.6],
      ],
      [
        [0, 7, 1, 1],
        [4, 6, 0.6],
        [6, 4, 0.6],
        [8, 2, 1.6],
      ],
      [
        [0, 5, 1, 1],
        [4, 4, 0.6],
        [6, 5, 0.6],
        [8, 7, 1],
        [12, 8, 1],
      ],
      [
        [0, 6, 1.6, 1],
        [8, 4, 2],
      ],
    ],
    bass: [
      [0, 0, -12, 0.35],
      [2, 0, -12, 0.2],
      [4, 0, -12, 0.2],
      [8, 0, -12, 0.35],
      [10, 0, -12, 0.2],
      [12, 1, -12, 0.25],
      [14, 2, -12, 0.2],
    ],
    ost: {
      voice: "bow",
      vol: 0.03,
      steps: [
        [0, 0, 0],
        [2, 0, 0],
        [3, 0, 0],
        [6, 0, 0],
        [8, 0, 0],
        [10, 0, 0],
        [11, 1, 0],
        [14, 2, 0],
      ],
    },
  },
  // Sand Dragon (144 BPM, E double harmonic): a snaking reed line over a 3+3+2 harp figure, darbuka
  // gallop and rolls.
  sunDunes: {
    lead: "oboe",
    style: { bpm: 144, scale: [0, 1, 4, 5, 7, 8, 11], kick: [0, 6, 12], kickF: 88, kit: "darbuka" },
    chordsA: [
      [0, 2, 4],
      [6, 8, 10],
      [0, 2, 4],
      [3, 5, 7],
    ],
    chordsB: [
      [6, 8, 10],
      [3, 5, 7],
      [4, 6, 8],
      [0, 2, 4],
    ],
    melA: [
      [
        [0, 7, 0.6, 1],
        [2, 8, 0.4],
        [3, 7, 0.4],
        [4, 6, 0.6],
        [6, 5, 0.6],
        [8, 4, 1.4],
      ],
      [
        [0, 6, 0.6, 1],
        [2, 7, 0.4],
        [3, 6, 0.4],
        [4, 5, 0.6],
        [6, 4, 0.6],
        [8, 3, 1.4],
      ],
      [
        [0, 4, 0.6, 1],
        [3, 5, 0.6],
        [6, 7, 0.6],
        [8, 9, 1],
        [12, 8, 1],
      ],
      [
        [0, 7, 2, 1],
        [10, 6, 0.6],
        [12, 7, 1],
      ],
    ],
    melB: [
      [
        [0, 10, 0.6, 1],
        [2, 11, 0.4],
        [3, 10, 0.4],
        [4, 9, 0.6],
        [6, 8, 0.6],
        [8, 7, 1.4],
      ],
      [
        [0, 8, 0.6, 1],
        [3, 7, 0.6],
        [6, 5, 0.6],
        [8, 6, 1.4],
      ],
      [
        [0, 9, 0.6, 1],
        [2, 10, 0.4],
        [3, 9, 0.4],
        [4, 8, 0.6],
        [6, 7, 0.6],
        [8, 6, 1.4],
      ],
      [
        [0, 7, 2.4, 1],
        [12, 4, 1],
      ],
    ],
    bass: [
      [0, 0, -12, 0.35],
      [3, 0, -12, 0.25],
      [6, 2, -12, 0.25],
      [8, 0, -12, 0.35],
      [11, 1, -12, 0.25],
      [14, 2, -12, 0.2],
    ],
    ost: {
      voice: "harp",
      vol: 0.03,
      steps: [
        [0, 0, 12],
        [3, 1, 12],
        [6, 2, 12],
        [8, 0, 24],
        [11, 1, 12],
        [14, 2, 12],
      ],
    },
  },
};
// Section of each 4-bar phrase in the 24-bar boss loop: A1 A2 B1 B2 B1 B2.
const BOSS_SECTIONS = [0, 1, 2, 3, 2, 3];

const SPECIAL_THEMES = { menu: MENU_THEME, victory: VICTORY_THEME, defeat: DEFEAT_THEME };
const themeFor = (biome) => SPECIAL_THEMES[biome] || THEMES[biome] || THEMES.blossomMeadow;

export const scoreBiomes = Object.keys(THEMES);
export const scoreOrigin = (biome) => freq(themeFor(biome).tonic);

// Balanced output trim per biome (calibrated via probe:music so every fight sits ~0.0088 RMS and every boss +2.2 dB above).
const fightGain = {
  blossomMeadow: 1.8,
  snowRidge: 1.93,
  mossBog: 1.48,
  starHall: 2.29,
  emberHill: 1.24,
  sunDunes: 1.21,
};
const bossGain = {
  blossomMeadow: 0.74,
  snowRidge: 0.89,
  mossBog: 0.77,
  starHall: 0.7,
  emberHill: 0.66,
  sunDunes: 0.59,
};

/** Returns a MIDI note quantized to the active biome's key & diatonic scale for musical reward & prop chimes. */
export function scoreScaleMidi(biome, degree = 0, octaveLift = 24) {
  const theme = themeFor(biome);
  return scaleMidi(theme.tonic, theme.scale, degree) + octaveLift;
}

export function musicTrack(kind, biome) {
  if (kind === "menu") return { bpm: MENU_THEME.bpm[0], bars: MENU_THEME.bars, gain: 2.1 };
  if (kind === "victory") return { bpm: VICTORY_THEME.bpm[0], bars: VICTORY_THEME.bars, gain: 1.18 };
  if (kind === "defeat") return { bpm: DEFEAT_THEME.bpm[0], bars: DEFEAT_THEME.bars, gain: 1.05 };
  const boss = kind === "boss";
  const theme = themeFor(biome);
  // Every boss track is in 4/4 bars (the swung and 12/8 ones too), so a jump between tracks lands on any barline.
  const jumpStep = 16;
  return {
    bpm: boss ? BOSS_SCORES[theme.id].style.bpm : theme.bpm[0],
    bars: boss ? 24 : 16,
    gain: (boss ? bossGain : fightGain)[theme.id],
    jumpStep,
  };
}

// Feel: where a 16th step really sounds, in steps. Swing pushes the off 16ths late; the 12/8 lilt puts the
// three 8th-note triplets of each beat on steps 0, 1 1/3 and 2 2/3.
function feelOffset(beat, swing, triplet) {
  const q = beat % 4;
  if (triplet) return q === 1 ? 1 / 3 : q === 2 ? 2 / 3 : q === 3 ? 1 / 3 : 0;
  return beat % 2 === 1 ? swing : 0;
}

export function playScore(engine, kind, biome, step, at) {
  const special = kind === "menu" || kind === "victory" || kind === "defeat";
  const menu = special;
  const boss = kind === "boss";
  const theme = special ? SPECIAL_THEMES[kind] : themeFor(biome);
  const id = theme.id;
  const bossScore = boss ? BOSS_SCORES[id] : null;
  const style = (bossScore ? bossScore.style : theme.style) || {};
  const scale = style.scale || theme.scale;
  const bar = step >> 4;
  const beat = step % 16;
  const section = boss ? BOSS_SECTIONS[(bar >> 2) % BOSS_SECTIONS.length] : (bar >> 2) % 4;
  const barInPhrase = bar % 4;
  const useB = section >= 2;
  const harmony = bossScore || theme;
  const chords = useB ? harmony.chordsB : harmony.chordsA;
  const chord = chords[barInPhrase];
  const rootMidi = scaleMidi(theme.tonic, scale, chord[0]);
  engine.activeRoot = rootMidi;

  const midiOf = (deg, lift = 0) => scaleMidi(theme.tonic, scale, deg) + lift;
  const bpm = boss ? style.bpm : theme.bpm[0];
  const stepSec = 15 / bpm; // duration of one 16th-note step
  // the biome's feel moves every note of this step (swing, or the 12/8 lilt)
  at += feelOffset(beat, style.swing || 0, style.triplet) * stepSec;
  const rawEnergy = boss ? 1 + engine.heat * 0.12 : kind === "victory" ? 0.72 : engine.intensity;
  const energy = !boss && !menu && bar === 0 ? rawEnergy * 0.78 : rawEnergy;
  const active = boss || kind === "victory" || (!menu && energy > 0.22);
  const hot = boss || kind === "victory" || (!menu && energy > 0.55);

  // One arrangement, one job per layer: once the drums (a hot fight) or the Guardian's ostinato fill the off-beats, the
  // answer voice, the chord shells and the turnaround ornament leave them alone. They carry the calm passages instead.
  const crowded = boss ? section >= 1 || engine.heat >= 1 : kind === "fight" && hot;

  const tone = (midi, dur, wave, vol, opts = {}) =>
    engine.tone(freq(midi), dur, wave, vol, { at, dest: engine.mus, ...opts });
  const perc = (kit, vol, dur = 0.14, opts = {}) =>
    engine.noise(dur, vol, { at, perc: kit, dest: engine.mus, ...opts });

  // --------------------------------------------------------------------------
  // 1. BASSLINE (locks to the chord's root & fifth; each biome has its own pocket)
  // --------------------------------------------------------------------------
  const bassSteps = bossScore ? bossScore.bass : theme.bassSteps;
  for (const [bStep, toneIdx, octOff, lenBeats] of bassSteps) {
    if (beat !== bStep) continue;
    if (kind === "menu" && bStep > 8) continue;
    const deg = chord[toneIdx] ?? chord[0];
    const bassMidi = midiOf(deg, octOff);
    const dur = Math.min(boss ? 0.95 : 1.4, lenBeats * stepSec * 4);
    const vol =
      (bStep === 0 ? 0.082 : 0.056) *
      (boss ? (bStep % 8 === 0 ? 1.15 : 0.92) : kind === "defeat" ? 0.78 : menu ? 0.88 : 0.92 + energy * 0.18);
    tone(bassMidi, dur, "bass", vol, {
      attack: 0.008,
      lp: boss ? 950 : kind === "defeat" ? 640 : 780,
      dest: engine.pump,
    });
    // Warm bowed cello sustain on downbeats in sweeping/heavy biomes & special screens
    if (bStep === 0 && (menu || id === "snowRidge" || id === "emberHill" || boss)) {
      tone(
        bassMidi,
        Math.min(1.2, stepSec * 12),
        "bow",
        boss ? 0.068 : kind === "defeat" ? 0.054 : menu ? 0.046 : 0.048,
        {
          attack: 0.055,
          hold: 0.28,
          lp: 620,
          dest: engine.pump,
        },
      );
    }
  }
  // Moss Bog: a croaking bass slide at the end of every other bar (a bent synth reed, like a bog frog)
  if (!boss && style.croak && barInPhrase % 2 === 1 && beat === 14) {
    tone(midiOf(chord[0], 0), stepSec * 1.6, "reed", 0.03 + energy * 0.012, {
      to: freq(midiOf(chord[0], -5)),
      attack: 0.01,
      lp: 900,
      pan: 0.25,
      dest: engine.pump,
    });
  }
  // Drones: Sun Dunes holds the tonic and its fifth under every bar (Hijaz never leaves home); Star Hall
  // swells a string pad into each chord.
  if (!boss && style.drone && beat === 0) {
    const barLen = Math.min(2.4, stepSec * 16);
    if (style.drone === "reed") {
      tone(midiOf(0, -12), barLen, "reed", 0.022, { attack: 0.2, hold: barLen * 0.6, lp: 900, pan: -0.15 });
      tone(midiOf(4, -12), barLen, "reed", 0.015, { attack: 0.24, hold: barLen * 0.6, lp: 900, pan: 0.15 });
    } else {
      tone(midiOf(chord[0], 0), barLen, "bow", 0.04, { attack: barLen * 0.4, hold: barLen * 0.3, lp: 1300, rev: 0.3 });
      tone(midiOf(chord[2], 0), barLen, "bow", 0.026, {
        attack: barLen * 0.45,
        hold: barLen * 0.3,
        lp: 1300,
        rev: 0.3,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 2. CHORD COMPING (Meadow: oom-pah pizzicato; Snow: triplet celesta cascades; Star: echoing harp 16ths;
  //    Ember: chugging strings; Sun: oud-style picked harp; Moss: offbeat kalimba skank)
  // --------------------------------------------------------------------------
  const arpHit = theme.arpSteps.find(([s]) => s === beat);
  if (arpHit) {
    const [, toneIdx] = arpHit;
    const compLift = theme.tonic < 48 ? 12 : 0;
    const chordTone = (i) => midiOf(chord[i % chord.length], compLift) + (i >= chord.length ? 12 : 0);
    const compMidi = chordTone(toneIdx);
    const compVol = (boss ? 0.04 : menu ? 0.032 : 0.032 + energy * 0.012) * (beat % 4 === 0 ? 1.08 : 0.86);
    const pan = toneIdx === 0 ? -0.18 : toneIdx === 2 ? 0.18 : 0;
    const compOpts = { attack: 0.01, lp: 2300, pan, rev: 0.16, dest: engine.pump };
    if (boss || menu || !style) {
      tone(compMidi, Math.min(0.48, stepSec * 3.2), theme.comp, compVol, compOpts);
    } else if (style.triplet) {
      for (let k = 0; k < 3; k++)
        tone(chordTone(toneIdx + k) + 12, Math.min(0.5, stepSec * 3), theme.comp, compVol * (k ? 0.72 : 1), {
          ...compOpts,
          at: at + ((k * 4) / 3) * stepSec,
          pan: (k - 1) * 0.3,
          rev: 0.24,
          dest: engine.delay,
        });
    } else if (style.arp16) {
      tone(compMidi + 12, Math.min(0.6, stepSec * 4), theme.comp, compVol * 0.9, {
        ...compOpts,
        pan: (beat & 4 ? 0.4 : -0.4) * (beat & 8 ? -1 : 1),
        rev: 0.3,
        dest: engine.delay,
      });
    } else if (style.chug) {
      tone(compMidi - 12, Math.min(0.22, stepSec * 1.3), theme.comp, compVol * 1.25, {
        ...compOpts,
        attack: 0.004,
        hold: 0.05,
        lp: 1200,
      });
    } else if (style.oud) {
      // nasal plucks: a band-passed harp, double-picked on the strong beats
      const oud = { ...compOpts, bp: 1250, q: 1.3 };
      tone(compMidi + 12, Math.min(0.36, stepSec * 2.4), theme.comp, compVol * 1.3, oud);
      if (beat % 8 === 0)
        tone(compMidi + 12, Math.min(0.3, stepSec * 2), theme.comp, compVol, { ...oud, at: at + stepSec * 0.5 });
    } else {
      tone(compMidi, Math.min(0.48, stepSec * 3.2), theme.comp, compVol, compOpts);
    }
    // Warm two-note chord shell on strong comp beats during Sections A2/B1/B2 or Boss
    if (
      !crowded &&
      (section >= 1 || boss) &&
      (beat === 2 || beat === 3 || beat === 10 || beat === 11 || (id === "menu" && beat === 4))
    ) {
      const shellIdx = (toneIdx + (section === 3 ? 2 : 1)) % chord.length;
      tone(midiOf(chord[shellIdx], compLift), Math.min(0.42, stepSec * 2.8), theme.comp, compVol * 0.72, {
        attack: 0.014,
        lp: 1950,
        pan: beat <= 4 ? 0.2 : -0.2,
        rev: 0.16,
        dest: engine.pump,
      });
    }
  }

  // --------------------------------------------------------------------------
  // 3. AUTHORED 4-BAR MELODY & CALL-AND-RESPONSE COUNTER VOICE
  // --------------------------------------------------------------------------
  const melBars = useB ? harmony.melB : harmony.melA;
  const barNotes = melBars[barInPhrase];
  const lead = bossScore ? bossScore.lead : theme.lead;
  // Ember King's march sits an octave lower than the other Guardians, under the drums
  const melLift = boss && id === "emberHill" ? 0 : 12;
  const secondPass = kind === "fight" && section % 2 === 1;
  const noteHit = barNotes.find(([s]) => s === beat);
  if (noteHit) {
    const [, deg, durBeats, accent] = noteHit;
    const leadMidi = midiOf(deg, melLift);
    const softLead = SUSTAINED.has(lead);
    const lenMul = style.leadLen || 1;
    const dur = Math.min(1.05 * Math.max(1, lenMul), durBeats * stepSec * 2.6 * lenMul);
    const vol = (boss ? 0.072 : menu ? 0.048 : 0.056) * (accent ? 1.12 : 0.94);
    const grace = id === "sunDunes" && !special && (accent || durBeats >= 1);
    const leadOpts = {
      attack: softLead ? 0.024 : 0.008,
      hold: softLead ? dur * 0.22 : 0,
      lp: softLead ? 2600 : 3800,
      pan: useB ? 0.12 : -0.12,
      rev: 0.18,
      dest: engine.delay,
    };
    // Sun Dunes / Sand Dragon: the reed slides in from the note below, like a ney
    if (grace) {
      tone(midiOf(deg - 1, melLift), 0.07, lead, vol * 0.6, { ...leadOpts, attack: 0.006, hold: 0 });
      leadOpts.at = at + 0.065;
    }
    // The second pass of each tune is a conversation: the answer voice takes over the second half of every other bar,
    // and in a hot fight a quiet third below follows the tune. So the sections differ without another layer on top.
    const answering = secondPass && barInPhrase % 2 === 1 && beat >= 8;
    tone(leadMidi, dur, answering ? theme.answer : lead, vol, leadOpts);
    if (secondPass && hot)
      tone(midiOf(deg - 2, melLift), dur, answering ? theme.answer : lead, vol * 0.4, {
        ...leadOpts,
        pan: -leadOpts.pan,
      });
    // Ember Hill / Ember King: the brass plays in power fifths
    if (id === "emberHill" && !special && (style.leadFifth || boss))
      tone(leadMidi - 5, dur, lead, vol * 0.55, { ...leadOpts, pan: -leadOpts.pan, lp: 1800 });
  }

  // Gentle stereo harmonic answer shimmer on phrase offbeats (widens the soundstage & gives A1/A2/B1/B2 real arc)
  if (engine.bloom !== false && !crowded && !noteHit && (beat === 6 || beat === 10 || beat === 14)) {
    const playBloom = beat === 14 || (barInPhrase % 2 === 1 && beat === 10) || (section >= 1 && beat === 6);
    if (playBloom) {
      const ansDeg = beat === 6 ? chord[1] : beat === 10 ? chord[2] : chord[0] + 7;
      const ansOct = section === 3 && beat === 14 ? 24 : 12;
      const bowBoost = theme.answer === "bow" ? 1.45 : 1;
      const ansVol = (boss ? 0.038 : menu ? 0.026 : 0.044) * bowBoost * (section >= 1 ? 1.08 : 0.92);
      tone(midiOf(ansDeg, ansOct), Math.min(0.58, stepSec * 4.0), theme.answer, ansVol, {
        attack: 0.016,
        lp: 3200,
        pan: beat === 10 ? -0.44 : beat === 14 ? 0.44 : barInPhrase % 2 === 0 ? -0.38 : 0.38,
        rev: 0.24,
        dest: engine.delay,
        bloom: true,
      });
    }
  }
  // Section B2 (final 4-bar turnaround): warm rising cadence ornament into Bar 0
  if (!menu && !crowded && section === 3 && barInPhrase === 3 && (beat === 12 || beat === 14)) {
    const turnDeg = beat === 12 ? chord[1] : chord[2];
    tone(midiOf(turnDeg, 12), Math.min(0.32, stepSec * 2.4), theme.answer, boss ? 0.038 : 0.03, {
      attack: 0.012,
      lp: 3000,
      pan: beat === 12 ? -0.2 : 0.2,
      rev: 0.2,
      dest: engine.delay,
    });
  }

  // Boss ostinato: the Guardian's repeating figure, following the chord. It enters on the second phrase and
  // thickens (an octave double) once the boss is past its first phase.
  if (bossScore && (section >= 1 || engine.heat >= 1)) {
    const ost = bossScore.ost;
    const hit = ost.steps.find(([s]) => s === beat);
    if (hit) {
      const [, toneIdx, lift] = hit;
      const midi = midiOf(chord[toneIdx % chord.length], lift);
      // Star Heart's racing harp is accented in 3+3+3+3+2+2 groups instead of on the beat
      const strong = style.accents ? style.accents.includes(beat) : beat % 4 === 0;
      const ostVol = ost.vol * (strong ? 1.1 : 0.85) * (section === 0 ? 0.8 : 1);
      const ostOpts = {
        attack: ost.voice === "bow" ? 0.012 : 0.006,
        hold: ost.voice === "bow" ? 0.04 : 0,
        lp: ost.voice === "bow" ? 1400 : 3400,
        pan: ((beat % 8) - 3.5) * 0.06,
        rev: 0.14,
        dest: engine.pump,
      };
      tone(midi, Math.min(0.3, stepSec * 1.8), ost.voice, ostVol, ostOpts);
      if (engine.heat >= 1 && strong) tone(midi + 12, Math.min(0.24, stepSec * 1.4), ost.voice, ostVol * 0.45, ostOpts);
      // Ice Crystal: each ostinato note breaks into a falling triplet of glass
      if (style.triplet && beat % 4 === 0)
        for (let k = 1; k < 3; k++)
          tone(midi + 12 - k * 5, Math.min(0.26, stepSec * 1.6), ost.voice, ostVol * 0.7, {
            ...ostOpts,
            at: at + ((k * 4) / 3) * stepSec,
            pan: (k - 1.5) * 0.5,
          });
    }
  }

  // --------------------------------------------------------------------------
  // 4. GROOVE: each biome's own kit and pattern (fight & menu) + SIX SIGNATURE BOSS KITS
  // --------------------------------------------------------------------------
  if (!boss) {
    const g = theme.groove;
    const gMul = menu ? 0.85 : 0.78 + energy * 0.35;
    for (const [s, kit, vol] of g.low) {
      if (beat === s) {
        perc(kit, vol * gMul, 0.22, { f: 340, to: 110, q: 0.9, color: "pink" });
        if (!menu && s === 0) engine.pumpDip?.(at, 0.14);
        // Ember Hill's war drums: a deep taiko body under the kick
        if (!menu && id === "emberHill" && kit === "taiko")
          engine.tone(62, 0.34, "sine", vol * gMul * 0.9, { at, to: 44, dest: engine.mus });
      }
    }
    for (const [s, kit, vol] of g.mid) {
      if (beat === s && (active || menu || s === 4 || s === 12)) {
        perc(kit, vol * gMul, kit === "anvil" ? 0.22 : 0.14, { f: 1800, type: "bandpass", q: 1.2, color: "pink" });
      }
    }
    for (const [s, kit, vol] of g.high) {
      if (beat === s && (hot || s % 4 === 2 || style.triplet)) {
        perc(kit, vol * gMul, 0.09, { f: 3200, type: "bandpass", q: 1.4, color: "pink" });
      }
    }
    // a short drum fill leads out of every phrase in a hot fight, fuller at the end of the second pass
    if (kind === "fight" && hot && barInPhrase === 3 && beat >= 13)
      perc(g.mid[0][1], g.mid[0][2] * gMul * (secondPass ? 0.8 : 0.5) * (beat === 15 ? 1.1 : 0.8), 0.12, {
        f: 1800,
        type: "bandpass",
        q: 1.2,
        color: "pink",
      });
    // Snow Ridge: sleigh bells on the second and third triplet of every beat
    if (style.triplet && !menu && hot && beat % 4 === 0)
      for (let k = 1; k < 3; k++)
        perc("tamb", 0.016 * gMul, 0.08, {
          at: at + ((k * 4) / 3) * stepSec,
          f: 5200,
          type: "bandpass",
          q: 1.6,
          color: "pink",
        });
    return;
  }

  bossGroove(engine, id, style, { beat, barInPhrase, chord, energy, stepSec, at, tone, perc, midiOf });
}

// The Guardians' drums: every boss has its own kick body, its own pattern and its own enraged layer.
function bossGroove(engine, id, style, { beat, barInPhrase, chord, energy, stepSec, at, tone, perc, midiOf }) {
  const heat = engine.heat;
  const band = (f, q = 1.3) => ({ f, type: "bandpass", q, color: "pink" });
  const kick = (vol = 0.2, dur = 0.26) => {
    const f = style.kickF;
    engine.tone(f, dur, "sine", vol * 0.78, { at, to: f * 0.54, dest: engine.mus });
    const body = style.kit === "hand" || style.kit === "darbuka" ? "tumba" : style.kit === "forge" ? "taiko" : "kick";
    perc(body, vol * 0.52, body === "taiko" ? 0.4 : 0.18, {
      f: 420,
      to: 130,
      q: 1.0,
      color: "pink",
    });
    engine.pumpDip?.(at, 0.24);
  };
  if (style.kick.includes(beat))
    kick(beat === 0 ? 0.22 : 0.18, style.kit === "forge" || style.kit === "astral" ? 0.36 : 0.24);

  if (style.kit === "hooves") {
    // Blossom Stag: woodblock hooves galloping on every beat, a frame drum and tambourine on the backbeat, a hunting
    // horn on the downbeats and a bongo run into every phrase
    if (beat % 4 === 2 || beat % 4 === 3) perc("rim", (beat % 4 === 3 ? 0.034 : 0.042) * energy, 0.06, band(2100, 1.3));
    if (beat === 4 || beat === 12) {
      perc("tumba", 0.085 * energy, 0.18, band(620, 1.0));
      perc("tamb", 0.045 * energy, 0.1, band(3600, 1.4));
    }
    if (beat === 0 && barInPhrase % 2 === 0)
      tone(midiOf(chord[0], 0), 0.6, "brass", 0.05, { attack: 0.03, lp: 1800, pan: -0.2, rev: 0.26 });
    if (barInPhrase === 3 && beat >= 12)
      perc("bongo", 0.03 + (beat - 12) * 0.012, 0.08, { ...band(1800), at: at + stepSec * 0.5 });
    if (barInPhrase === 0 && beat === 0) perc("bells", 0.04 * energy, 1.0, band(5200, 1.2));
    if (heat >= 1 && beat % 2 === 1) perc("shaker", 0.02 * energy, 0.05, band(5200, 1.6));
    if (heat >= 2 && (beat === 2 || beat === 10)) {
      tone(midiOf(chord[0], 12), 0.22, "violin", 0.034, { attack: 0.01, lp: 3200, pan: -0.25 });
      tone(midiOf(chord[2], 12), 0.22, "violin", 0.028, { attack: 0.01, lp: 3200, pan: 0.25 });
    }
  } else if (style.kit === "glass") {
    // Ice Crystal: light 12/8 pulse, cracking glass on the backbeat, triplet bells
    if (beat === 4 || beat === 12) {
      perc("claves", 0.05 * energy, 0.08, band(3000, 1.5));
      engine.noise(0.05, 0.03 * energy, { at, f: 6200, type: "bandpass", q: 2.2, dest: engine.mus });
    }
    if (beat % 4 === 0)
      for (let k = 1; k < 3; k++)
        perc("tamb", 0.02 * energy, 0.07, { ...band(5200, 1.6), at: at + ((k * 4) / 3) * stepSec });
    if (beat === 0 && barInPhrase % 2 === 0) perc("triangle", 0.04 * energy, 0.8, band(6000, 1.2));
    if (heat >= 1 && beat === 12) kick(0.16, 0.2);
    if (heat >= 2 && beat % 4 === 0)
      for (let k = 0; k < 3; k++)
        tone(midiOf(chord[k % 3], 24), 0.2, "celesta", 0.028, {
          at: at + ((k * 4) / 3) * stepSec,
          attack: 0.004,
          lp: 4200,
          dest: engine.delay,
          pan: (k - 1) * 0.4,
        });
  } else if (style.kit === "hand") {
    // Moss Queen: swung hand drums and claves, croaking slides when angry
    if (beat === 4 || beat === 12 || beat === 14) perc("bongo", 0.08 * energy, 0.14, band(1400, 1.1));
    if (beat === 7 || beat === 10) perc("logdrum", 0.06 * energy, 0.3, band(900, 1.0));
    if (beat === 2 || beat === 9 || (heat >= 1 && beat === 11)) perc("claves", 0.052 * energy, 0.09, band(2800, 1.5));
    if (heat >= 2 && (beat === 6 || beat === 14))
      tone(midiOf(chord[0], 0), stepSec * 1.8, "reed", 0.04, { to: freq(midiOf(chord[0], -5)), attack: 0.01, lp: 900 });
  } else if (style.kit === "astral") {
    // Star Heart: a huge half-time pulse, a reversed string swell into every phrase, high bells when enraged
    if (beat === 0) tone(midiOf(chord[0], 0), 0.6, "bow", 0.056, { attack: 0.03, lp: 1100, dest: engine.pump });
    if (beat === 8) perc("rim", 0.06 * energy, 0.1, band(2200));
    if (barInPhrase === 3 && beat === 8) perc("swell", 0.05 * energy, 2.0, band(3000, 0.6));
    if (barInPhrase === 3 && beat === 8)
      tone(midiOf(0, 12), stepSec * 8, "violin", 0.05, { attack: stepSec * 7, hold: 0.02, lp: 2400, rev: 0.32 });
    if (heat >= 1 && (beat === 4 || beat === 12)) perc("shaker", 0.028 * energy, 0.09, band(3800, 1.4));
    if (heat >= 2 && beat === 0) perc("bells", 0.03 * energy, 1.0, band(4200, 1.0));
    if (heat >= 2 && style.accents.includes(beat))
      tone(midiOf(chord[style.accents.indexOf(beat) % 3], 24), 0.22, "celesta", 0.03, {
        attack: 0.006,
        lp: 4000,
        dest: engine.delay,
        rev: 0.2,
      });
  } else if (style.kit === "forge") {
    // Ember King: slow doom stomp, chugging low strings, anvils on the backbeat, double kick when enraged
    if (beat % 4 !== 0)
      tone(midiOf(chord[0], -12), Math.min(0.18, stepSec * 0.9), "bow", 0.03, { attack: 0.004, hold: 0.04, lp: 900 });
    if (beat === 4 || beat === 12) {
      perc("taikoHand", 0.08 * energy, 0.2, band(1600, 1.0));
      perc("anvil", 0.06 * energy, 0.3, band(2400, 1.2));
    }
    if (heat >= 1 && (beat === 6 || beat === 11)) kick(0.16, 0.22);
    if (heat >= 2) {
      if (beat >= 12) kick(0.12, 0.14);
      if (beat % 2 === 0) perc("anvil", 0.022 * energy, 0.16, band(3200, 1.4));
    }
  } else {
    // Sand Dragon: 3+3+2 darbuka gallop, tambourine, a roll at the end of every bar, reed trills when enraged
    if (beat === 3 || beat === 9 || beat === 14) perc("conga", 0.078 * energy, 0.13, band(1900, 1.2));
    if (beat % 4 === 2) perc("tamb", 0.024 * energy, 0.09, band(3400, 1.5));
    if (beat === 15)
      for (let k = 0; k < 3; k++)
        perc("rim", (0.03 + k * 0.01) * energy, 0.06, { ...band(2400), at: at + (k * stepSec) / 3 });
    if (heat >= 1 && (beat === 2 || beat === 10))
      tone(midiOf(chord[beat === 2 ? 1 : 2], 12), 0.18, "harp", 0.044, {
        attack: 0.008,
        lp: 3200,
        pan: beat === 2 ? -0.26 : 0.26,
        dest: engine.pump,
      });
    if (heat >= 2 && (beat === 4 || beat === 12))
      for (let k = 0; k < 4; k++)
        tone(midiOf(chord[0] + 7 + (k % 2), 0), 0.08, "reed", 0.03, {
          at: at + k * stepSec * 0.5,
          attack: 0.004,
          lp: 3000,
        });
  }
}

export function scoreBed({ osc, loop, filt, lfo, level, pad, root, barRate, boss }, biome) {
  const [air, drift, motion] = themeFor(biome).bed;
  const strings = pad && pad(root * 0.5, boss ? 0.19 : 0.14);
  if (strings) {
    lfo(boss ? barRate * 1.5 : drift, boss ? 0.038 : 0.025, strings.gain);
    return;
  }
  const breath = filt("bandpass", air, 2.1, loop(0.7, "pink"));
  lfo(motion, air * 0.22, breath.frequency);
  level(biome === "sunDunes" && !boss ? filt("lowpass", 440, 0.707, breath) : breath, 0.035);
  const floor = level(osc("sine", root * 0.5), boss ? 0.04 : 0.028);
  lfo(boss ? barRate * 2 : drift, 0.012, floor.gain);
  const fifth = level(osc("sine", root * 1.498), 0.018);
  lfo(motion * 0.71, 0.007, fifth.gain);
}

// Each Guardian announces itself with its own motif: its lead instrument and mode, plus one sound of its kit.
// [scale degrees, step length in seconds, kit hit]
const BOSS_MOTIFS = {
  blossomMeadow: [[0, 4, 7, 9, 7], 0.12, "bloom"],
  snowRidge: [[11, 9, 7, 4, 2], 0.09, "glass"],
  mossBog: [[0, 2, 3, 0, -2], 0.12, "croak"],
  starHall: [[0, 4, 6, 9, 11], 0.13, "swell"],
  emberHill: [[0, 1, 0, -2, -3], 0.17, "anvil"],
  sunDunes: [[4, 5, 4, 1, 0], 0.1, "roll"],
};
function kitHit(e, kit, at, root) {
  const o = { dest: e.stings, at };
  if (kit === "bloom") {
    // a ring of little bells and a flute trill, like birds lifting off a blossoming tree
    e.noise(1.0, 0.05, { ...o, perc: "bells", f: 5200, type: "bandpass", q: 1.2 });
    for (let k = 0; k < 4; k++)
      e.tone(root * (k % 2 ? 4.49 : 4), 0.08, "flute", 0.04, { ...o, at: at + k * 0.06, lp: 5200, pan: 0.3 });
  } else if (kit === "glass") {
    e.noise(0.08, 0.05, { ...o, f: 6400, type: "bandpass", q: 2.4 });
    e.noise(0.9, 0.05, { ...o, perc: "triangle", f: 6000, type: "bandpass", q: 1.2 });
    e.tone(root * 8, 0.6, "celesta", 0.05, { ...o, lp: 5000, rev: 0.3, pan: 0.3 });
  } else if (kit === "croak") e.tone(root, 0.32, "bassoon", 0.06, { ...o, to: root * 0.7, lp: 900 });
  else if (kit === "swell") {
    e.noise(2.2, 0.06, { ...o, perc: "swell", f: 3000, type: "bandpass", q: 0.6 });
    e.tone(root * 2, 1.1, "violin", 0.06, { ...o, attack: 0.9, hold: 0.05, lp: 2400, rev: 0.4 });
  } else if (kit === "anvil") {
    e.noise(0.4, 0.09, { ...o, perc: "anvil", f: 2400, type: "bandpass", q: 1.2 });
    e.noise(0.7, 0.08, { ...o, perc: "taiko", f: 340, to: 110, q: 0.9 });
  } else
    for (let k = 0; k < 5; k++)
      e.noise(0.07, 0.03 + k * 0.01, { ...o, at: at + k * 0.045, perc: "conga", f: 1900, type: "bandpass", q: 1.2 });
}
function bossMotif(e, biome, at, short) {
  const theme = themeFor(biome);
  const score = BOSS_SCORES[theme.id];
  if (!score) return;
  const [degs, len, kit] = BOSS_MOTIFS[theme.id];
  const scale = score.style.scale || theme.scale;
  const lift = theme.id === "emberHill" ? 12 : 24;
  const notes = short ? degs.slice(0, 3) : degs;
  for (const [i, deg] of notes.entries()) {
    const last = i === notes.length - 1;
    e.tone(freq(scaleMidi(theme.tonic, scale, deg) + lift), last ? len * 5 : len * 1.6, score.lead, 0.1, {
      at: at + i * len,
      dest: e.stings,
      attack: 0.012,
      hold: last ? len * 2 : 0,
      lp: 3200,
      rev: 0.26,
      pan: (i / Math.max(1, notes.length - 1) - 0.5) * 0.5,
    });
    if (theme.id === "emberHill")
      e.tone(freq(scaleMidi(theme.tonic, scale, deg) + lift - 5), last ? len * 5 : len * 1.6, score.lead, 0.06, {
        at: at + i * len,
        dest: e.stings,
        attack: 0.012,
        lp: 2000,
      });
  }
  kitHit(e, kit, at, freq(scaleMidi(theme.tonic, scale, 0)));
}

// Boss arrival: a low open fifth under the Guardian's own motif. Victory resolve: a warm major triad.
function change(e, biome, at, resolve) {
  const origin = scoreOrigin(biome);
  if (!resolve) {
    for (const [index, ratio] of [0.5, 0.749].entries())
      e.tone(origin * ratio, 1.3, index === 0 ? "bow" : "brass", 0.1, {
        at,
        dest: e.stings,
        attack: 0.028,
        hold: 0.2,
        lp: 2400,
        rev: 0.28,
      });
    bossMotif(e, biome, at + 0.05, false);
    return;
  }
  const intervals = [1, 1.25, 1.498, 2];
  for (const [index, ratio] of intervals.entries()) {
    const wave = index === 0 ? "bow" : "harp";
    e.tone(origin * ratio, 1.15 + index * 0.14, wave, 0.115 / (1 + index * 0.28), {
      at: at + index * 0.062,
      dest: e.stings,
      attack: 0.028,
      hold: 0.16,
      lp: 3200,
      rev: 0.28,
      pan: (index - 1.5) * 0.24,
    });
  }
}
export const musicImpact = (e, biome, at) => change(e, biome, at, false);
export const musicResolve = (e, biome, at) => change(e, biome, at, true);
// the boss changes phase or enrages: the first notes of its motif cut through the drop
export const musicPhase = (e, biome, at) => bossMotif(e, biome, at, true);
