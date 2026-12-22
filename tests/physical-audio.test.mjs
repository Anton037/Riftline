// Physical source integrity, deterministic fallback and bounded DSP memory without a browser timing dependency.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
globalThis.__RL_VERSION__ ??= "test";
globalThis.__RL_BUILD__ ??= "test";
import { PhysicalVoices, physicalProfile } from "../src/audio/physical-voices.js";
import { PLACE_IDS, LIFE, placeTick } from "../src/audio/place.js";
import { rlSoundCatalog } from "./support/offline-audio.mjs";
import { SOURCE_CLIPS } from "../src/audio/source-bank.js";
import { setState } from "../src/audio/beds.js";
import { consume } from "../src/audio/event-router.js";

test("chip damage and revivals have distinct voices, with one Fire Burst on a revive", () => {
  const voices = [];
  consume({ live: () => true, play: (id) => voices.push(id) }, [
    { k: "hurt", chip: true },
    { k: "hurt", chip: false },
    { k: "fireBurst" },
    { k: "revive" },
  ]);
  assert.deepEqual(voices, ["hurtChip", "hurt", "fireBurst", "revive"]);
});

test("victory/defeat music tracks, and wave-clear profile are defined", async () => {
  const { musicTrack } = await import("../src/audio/score.js");
  const victory = musicTrack("victory", "blossomMeadow");
  const defeat = musicTrack("defeat", "blossomMeadow");
  assert.ok(victory.bpm > defeat.bpm && victory.bars === 16 && defeat.bars === 16);
  const cleared = physicalProfile("cleared");
  assert.equal(cleared.family, "cleared");
  assert.equal(cleared.modal, "brass");
});

test("home menu theme is musically distinct from Blossom Meadow and quiet intermission preserves combat position", async () => {
  const { musicTrack, scoreOrigin } = await import("../src/audio/score.js");
  const { setVolumes } = await import("../src/audio/audio-graph.js");
  const { AMB_REF } = await import("../src/audio/sound-data.js");
  const menu = musicTrack("menu", "blossomMeadow");
  const yard = musicTrack("fight", "blossomMeadow");
  assert.notEqual(
    Math.round(scoreOrigin("menu")),
    Math.round(scoreOrigin("blossomMeadow")),
    "Menu (G Major) and Blossom Meadow (D Major) must use different keys",
  );
  assert.notEqual(menu.bpm, yard.bpm, "Menu and Blossom Meadow must use different tempos");

  const fakeEngine = { sfxVol: 0, musVol: 0, ambVol: 0, ctx: null };
  setVolumes(fakeEngine, 0.8, 0);
  assert.equal(fakeEngine.ambVol, AMB_REF, "Ambience stays audible when Effects are on even if Music is 0");
  setVolumes(fakeEngine, 0, 0.45);
  assert.equal(fakeEngine.ambVol, AMB_REF, "Ambience stays audible when Music is on even if Effects are 0");
  setVolumes(fakeEngine, 0, 0);
  assert.equal(fakeEngine.ambVol, 0, "Ambience silences when both Effects and Music are 0");
});
const ctx = {
  sampleRate: 22050,
  createBuffer(ch, n, sr) {
    const data = new Float32Array(n);
    return { sampleRate: sr, length: n, duration: n / sr, getChannelData: () => data };
  },
};

test("the audio verification catalog gives each sound a unique name", () => {
  const names = rlSoundCatalog().map(({ name }) => name);
  assert.ok(names.length > 0);
  assert.equal(new Set(names).size, names.length);
  assert.equal(names.filter((name) => name.startsWith("event:")).length, 0);
});

test("setState tracks movement speed and updates muffle state without ambient event beds", () => {
  let muffled = null;
  const engine = {
    ctx: { currentTime: 10 },
    beds: {},
    setMuffleState(state) {
      muffled = state;
    },
    _syncMuffle() {},
  };
  setState(engine, 0.5, "fight");
  assert.equal(engine.speed, 0.5);
  assert.equal(muffled, "fight");
  setState(engine, null);
  assert.equal(engine.speed, null);
});

test("recorded source regions fit the shipped PCM bank and contain real signal", () => {
  const file = fs.readFileSync(new URL("../public/audio/physical-bank.wav", import.meta.url));
  assert.equal(file.toString("ascii", 0, 4), "RIFF");
  assert.equal(file.readUInt32LE(24), 22050);
  const pcm = new Int16Array(file.buffer, file.byteOffset + 44, (file.length - 44) / 2);
  let lastEnd = 0;
  for (const clip of Object.values(SOURCE_CLIPS)) {
    const start = Math.round(clip.start * 22050),
      end = start + Math.round(clip.duration * 22050);
    assert.ok(start >= lastEnd && end <= pcm.length && end > start);
    assert.ok(pcm.subarray(start, end).some((v) => Math.abs(v) > 1000));
    lastEnd = end;
  }
});
test("physical voices produce finite, faded material bodies and bound their cache", () => {
  const bank = new PhysicalVoices(ctx, { decode: false });
  for (const id of [
    "lanternGun",
    "brassShotgun",
    "sparkWand",
    "starSpear",
    "emberLauncher",
    "ringBlade",
    "fireBellows",
    "hit",
    "dArmor",
    "dSquelch",
    "dShatter",
    "windHeavy",
    "tcPlate",
    "click",
    "step",
  ]) {
    const p = physicalProfile(id, { ground: "snow" }),
      a = bank.buffer(p, 1),
      b = bank.buffer(p, 1),
      data = a.getChannelData(0);
    assert.equal(a, b);
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.some((v) => Math.abs(v) > 0.01));
    assert.equal(Math.abs(data[0]), 0);
    assert.ok(Math.abs(data.at(-1)) < 0.002);
  }
  for (let i = 0; i < 200; i++) bank.buffer({ ...physicalProfile("impact"), body: 80 + i }, i % 3);
  assert.ok(bank.buffers.size > 48 && bank.buffers.size <= 128);
});
test("ambient weather, wildlife and machinery stay independent of weapon and impact transients", () => {
  for (const id of [
    "rainDrop",
    "gutter",
    "wind",
    "bird",
    "cricket",
    "frogChorus",
    "galleryChime",
    "kilnResonance",
    "stoneEcho",
    "lampBuzz",
  ]) {
    const p = physicalProfile(id, null, true),
      clean = new PhysicalVoices(ctx, { decode: false }),
      noisy = new PhysicalVoices(ctx, { decode: false });
    // A corrupt material bank must not turn an ambient call or gust into a weapon/metal sound.
    noisy.bank = { sampleRate: 22050, getChannelData: () => new Float32Array(22050).fill(0.9) };
    const a = clean.buffer(p, 1).getChannelData(0),
      b = noisy.buffer(p, 1).getChannelData(0);
    assert.deepEqual(a, b, id);
    assert.ok(a.every(Number.isFinite) && a.some((v) => Math.abs(v) > 0.01), id);
    assert.equal(Math.abs(a[0]), 0, id);
    assert.ok(Math.abs(a.at(-1)) < 0.002, id);
  }
});

test("hits and critical hits use the target material; only crystal targets use glass", () => {
  const families = {
    hedgehog: "hitOrganic",
    ironGolem: "hitArmor",
    longshot: "hitOrganic",
    healingStone: "hitStone",
    crystalTower: "hitCrystal",
    smallBug: "hitOrganic",
    mossHealer: "hitOrganic",
    hiveBalloon: "hitOrganic",
    starHeart: "hitStone",
    emberKing: "hitStone",
    iceCrystal: "hitCrystal",
    sandDragon: "hitCrystal",
    starGhost: "hitEnergy",
  };
  for (const [type, family] of Object.entries(families)) {
    const hit = physicalProfile("hit", { type }),
      crit = physicalProfile("crit", { type });
    assert.equal(hit.family, family, type);
    assert.equal(crit.family, family, type);
    assert.equal(hit.sample === "glass", family === "hitCrystal", type);
    assert.ok(crit.gain > hit.gain && hit.dur <= 0.17, type);
  }
  assert.equal(physicalProfile("hit", { type: "hedgehog", shield: true }).family, "hitEnergy");
});

test("physical voice cache distinguishes filters and excitation without changing procedural weather", () => {
  const voices = new PhysicalVoices(ctx, { decode: false }),
    base = physicalProfile("lanternGun"),
    filtered = { ...base, lowpass: 900 },
    crackle = { ...base, recordGain: 0, arc: 0.6 };
  const a = voices.buffer(base, 1),
    b = voices.buffer(filtered, 1),
    c = voices.buffer(crackle, 1);
  assert.notEqual(a, b);
  assert.notEqual(a, c);
  assert.notEqual(b, c);
  assert.equal(voices.buffer(filtered, 1), b);
  assert.ok(c.getChannelData(0).every(Number.isFinite));
});

test("prefix and place rules map movement, desert/volcanic cues and place accents cleanly", () => {
  assert.equal(physicalProfile("dash").family, "wind");
  assert.equal(physicalProfile("devilNear").family, "wind");
  assert.equal(physicalProfile("deny").family, "ui");
  assert.equal(physicalProfile("bcLock").family, "bcLock");
  assert.equal(physicalProfile("bcShatter").family, "bcShatter");
  assert.equal(physicalProfile("step", { ground: "frost" }).sample, "snow");
  assert.equal(physicalProfile("step", { ground: "acid" }).sample, "bog");
  for (const id of PLACE_IDS) {
    assert.notEqual(physicalProfile(id, null, true).family, "room", `place ${id} fell back to generic room`);
  }
});

test("Blossom Meadow plays its windmill, hives, brook and chimes at its four visible landmarks", async () => {
  const { localEmitters } = await import("../src/audio/local.js");
  const { meadowLandmarks } = await import("../src/data/meadow-landmarks.js");
  const arena = placeArena("blossomMeadow");
  const spots = meadowLandmarks(18, 18);
  // the apiary and the brook sound by themselves (loops), exactly once each
  const loops = localEmitters(arena);
  for (const [loop, spot] of [
    ["bees", spots.apiary],
    ["brook", spots.brook],
  ]) {
    const found = loops.filter((em) => em.loop === loop);
    assert.equal(found.length, 1, loop);
    assert.deepEqual([found[0].x, found[0].y], [spot.x, spot.z], loop);
  }
  // the windmill and the grove's chimes speak in accents, from their side and only when near
  for (const [cue, x, y, side, sample] of [
    ["millCreak", -4.0, -17.25, -1, "wood"],
    ["woodChime", 4.0, 17.25, 1, undefined],
  ]) {
    const listen = (px, py) => {
      const calls = [];
      const engine = { placePlay: (id, arg) => id === cue && calls.push(arg) };
      const world = { arena: { ...arena }, player: { x: px, y: py }, state: "fight" };
      for (let i = 0; i < 40; i++) placeTick(engine, world, 6);
      return calls;
    };
    assert.equal(listen(0, 0).length, 0, `${cue} is out of earshot in the middle of the meadow`);
    const calls = listen(x, y);
    assert.ok(calls.length > 3, cue);
    assert.ok(
      calls.every((a) => Math.sign(a.pan) === side && a.g > 0.2),
      cue,
    );
    assert.equal(physicalProfile(cue, null, true).sample, sample, cue);
  }
  assert.ok(LIFE.blossomMeadow.far.every(([id]) => PLACE_IDS.includes(id)));
});

const placeArena = (id, extra = {}) => ({
  biome: { id },
  W: 18,
  H: 18,
  obs: [],
  ice: [],
  acid: [],
  portals: [],
  ...extra,
});

test("only the nearest Moss Bog pool bubbles, never closer together than two seconds", () => {
  const times = [];
  let t = 0;
  const engine = { placePlay: (id) => id === "acidBubble" && times.push(t) };
  const acid = Array.from({ length: 8 }, (_, i) => ({ x: Math.cos(i) * 3, y: Math.sin(i) * 3, r: 1.5 }));
  const world = {
    arena: placeArena("mossBog", { acid }),
    player: { x: 0, y: 0, vx: 0, vy: 0, alive: true },
    state: "fight",
  };
  for (; t < 120; t += 1 / 60) placeTick(engine, world, 1 / 60);
  assert.ok(times.length > 25, `pools still bubble often (${times.length})`);
  for (let i = 1; i < times.length; i++) assert.ok(times[i] - times[i - 1] >= 2, `gap ${times[i] - times[i - 1]}`);
});

test("regression: physical audio voice lookup maps bOverdrive, bRing, shieldPop and hover cleanly", () => {
  const overdrive = physicalProfile("bOverdrive");
  assert.equal(overdrive.warn, true, "bOverdrive must trigger boss warning profile");
  const ring = physicalProfile("bRing");
  assert.notEqual(ring.family, "ui", "bRing must map to a dedicated combat cue, not UI fallback");
  assert.equal(physicalProfile("shieldPop").family, "armor", "shieldPop must map to armor, not organic pop");
  const hover = physicalProfile("hover");
  assert.equal(hover.family, "ui", "hover must be a gentle wooden UI click, not a wind gust");
  assert.ok(hover.dur <= 0.05 && hover.gain <= 0.08, "hover click must stay subtle and brief");
});

test("overhauled SFX profiles separate impacts, warnings, shields, and weapons with material modal voices", () => {
  const bank = new PhysicalVoices(ctx, { decode: false });
  const impactSet = ["smallboom", "boom", "bigkill", "bSlam", "bNova", "die"];
  const impactFamilies = new Set(impactSet.map((id) => physicalProfile(id).family));
  assert.ok(impactFamilies.size >= 6, `impacts should have distinct profiles, got ${impactFamilies.size}`);

  const warnSet = ["windHeavy", "windSlash", "windLeap", "lock", "fuse", "beam"];
  const warnFamilies = new Set(warnSet.map((id) => physicalProfile(id).family));
  assert.ok(warnFamilies.size >= 5, `warnings should have distinct profiles, got ${warnFamilies.size}`);

  const shieldSet = ["block", "guardUp", "guardBreak", "shield", "shieldUp"];
  const shieldFamilies = new Set(shieldSet.map((id) => physicalProfile(id).family));
  assert.ok(shieldFamilies.size >= 4, `shields should have distinct profiles, got ${shieldFamilies.size}`);

  for (const id of [
    ...impactSet,
    ...warnSet,
    ...shieldSet,
    "lanternGun",
    "brassShotgun",
    "sparkWand",
    "starSpear",
    "emberLauncher",
    "ringBlade",
    "fireBellows",
  ]) {
    const p = physicalProfile(id);
    const data = bank.buffer(p, 0).getChannelData(0);
    assert.ok(data.every(Number.isFinite) && data.some((v) => Math.abs(v) > 0.005), `${id}: invalid buffer`);
  }
  assert.equal(
    physicalProfile("fireBellows").weaponStage,
    "fireBellows",
    "flame should use smooth cross-faded grain synthesis",
  );
});

test("offline physical sound voices start at the simulated scheduling time", () => {
  const bank = new PhysicalVoices(ctx, { decode: false });
  const engine = {
    ctx,
    nowT: () => 2.5,
    curPri: 2,
    budgetOnly: true,
    claim(pri, start, end) {
      assert.equal(pri, 2);
      assert.equal(start, 2.625);
      assert.ok(end > start);
      return {};
    },
  };
  bank.source(engine, "hurt", physicalProfile("hurt"), { at: 0.125 });
  assert.ok(physicalProfile("bossDown", "iceCrystal").body <= 80);
});

test("a user gesture can resume audio after a background resume request stalls", async (t) => {
  const { SoundEngine } = await import("../src/audio/sound.js");
  const original = globalThis.document;
  globalThis.document = { hidden: false };
  t.after(() => {
    if (original) globalThis.document = original;
    else delete globalThis.document;
  });
  const sound = new SoundEngine();
  sound.ok = true;
  sound.master = { gain: { cancelAndHoldAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {} } };
  let calls = 0,
    started = 0;
  sound.startScheduler = () => started++;
  sound.ctx = {
    state: "suspended",
    currentTime: 0,
    resume() {
      calls++;
      if (calls === 1) return new Promise(() => {});
      this.state = "running";
      return Promise.resolve();
    },
  };
  sound.resume();
  await sound.unlock();
  assert.equal(calls, 2);
  assert.equal(started, 1);
  assert.equal(sound.resumePending, null);
});

test("multi-sampled acoustic instrument bank covers every instrument and groove percussion", async () => {
  const { INSTRUMENT_CLIPS, PERCUSSION_CLIPS } = await import("../src/audio/instrument-bank.js");
  const { pickInstrumentSample, getPercussionClip } = await import("../src/audio/instrument-sampler.js");
  const { tone, noise } = await import("../src/audio/voice-pool.js");

  const mp3 = fs.readFileSync(new URL("../public/audio/instruments.mp3", import.meta.url));
  assert.ok(mp3.length > 200_000, "instruments.mp3 must contain the encoded multi-sample bank");

  const expectedInstruments = [
    ...["harp", "marimba", "celesta", "kalimba", "ceramic", "brass", "bow", "reed", "bass"],
    ...["flute", "oboe", "bassoon", "trumpet", "tuba", "violin", "pizz"],
  ];
  assert.deepEqual(Object.keys(INSTRUMENT_CLIPS).sort(), expectedInstruments.sort());
  for (const name of expectedInstruments) {
    const zones = INSTRUMENT_CLIPS[name];
    assert.ok(zones.length >= (name === "pizz" ? 2 : 3), `${name}: expected enough pitch zones`);
    for (const z of zones) {
      assert.ok(z.start >= 0 && z.duration > 0.3 && z.rootHz >= 55 && z.rootHz <= 2100, `${name}: invalid clip`);
    }
  }
  const expectedPerc = [
    ...["kick", "bdrum", "tumba", "conga", "rim", "shaker", "claves", "tamb", "anvil"],
    ...["taiko", "taikoHand", "gong", "snare", "bongo", "logdrum", "swell", "triangle", "bells"],
  ];
  assert.deepEqual(Object.keys(PERCUSSION_CLIPS).sort(), expectedPerc.sort());
  for (const perc of expectedPerc) {
    const clip = getPercussionClip(perc);
    assert.ok(clip && clip.start >= 0 && clip.duration > 0.08, `missing percussion clip ${perc}`);
  }
  assert.equal(pickInstrumentSample("harp", 140).rootHz, 130.81);
  assert.equal(pickInstrumentSample("harp", 310).rootHz, 293.66);
  assert.equal(pickInstrumentSample("harp", 540).rootHz, 523.25);
  assert.equal(pickInstrumentSample("bass", 66).rootHz, 65.41);
  assert.equal(pickInstrumentSample("sine", 440), null);

  // Verify tone() and noise() route through AudioBufferSourceNode when engine.instruments.buffer is present
  const started = [];
  const fakeBuffer = { duration: 40 };
  const mockCtx = {
    currentTime: 1,
    sampleRate: 44100,
    createBufferSource() {
      const node = {
        buffer: null,
        playbackRate: {
          value: 1,
          setValueAtTime(v) {
            this.value = v;
          },
        },
        detune: { value: 0 },
        connect() {},
        start(when, offset, dur) {
          started.push({ when, offset, dur, rate: this.playbackRate.value });
        },
        stop() {},
      };
      return node;
    },
    createGain() {
      return {
        gain: { value: 1, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setValueCurveAtTime() {} },
        connect() {},
      };
    },
    createBiquadFilter() {
      return {
        type: "lowpass",
        frequency: { value: 1000, setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        Q: { value: 1 },
        connect() {},
      };
    },
  };
  const mockEngine = {
    ctx: mockCtx,
    offline: true,
    instruments: { buffer: fakeBuffer },
    claim: () => ({ pri: 0, start: 1, end: 2 }),
    logMusic() {},
    envelope() {},
    route() {},
  };
  tone(mockEngine, 293.66, 0.5, "harp", 0.08, {});
  noise(mockEngine, 0.12, 0.06, { perc: "claves" });
  assert.equal(started.length, 2);
  assert.ok(Math.abs(started[0].rate - 1) < 1e-4, "exact root pitch plays at 1.0x playbackRate");
  assert.equal(started[1].offset, PERCUSSION_CLIPS.claves.start);
});

test("six-biome CC0 ambience loop bank covers all biomes and drives seamless sampled room tones", async () => {
  const { AMBIENCE_CLIPS } = await import("../src/audio/ambience-bank.js");
  const { getAmbienceClip } = await import("../src/audio/ambience-sampler.js");
  const { startTone, syncTone } = await import("../src/audio/beds.js");

  const mp3 = fs.readFileSync(new URL("../public/audio/ambience.mp3", import.meta.url));
  assert.ok(mp3.length > 200_000, "ambience.mp3 must contain the encoded 6-biome loop bank");

  const expectedBiomes = ["blossomMeadow", "snowRidge", "mossBog", "emberHill", "sunDunes", "starHall"];
  assert.deepEqual(Object.keys(AMBIENCE_CLIPS).sort(), expectedBiomes.sort());
  for (const id of expectedBiomes) {
    const clip = getAmbienceClip(id);
    assert.ok(clip && clip.start >= 0 && clip.duration >= 4.0, `${id}: expected valid seamless loop clip`);
  }
  assert.equal(getAmbienceClip("nonexistent"), AMBIENCE_CLIPS.blossomMeadow);

  const startedLoops = [];
  const makeParam = () => ({
    value: 0,
    setValueAtTime() {},
    setTargetAtTime() {},
    cancelAndHoldAtTime() {},
    cancelScheduledValues() {},
  });
  const mockCtx = {
    currentTime: 2,
    sampleRate: 44100,
    createBufferSource() {
      const node = {
        buffer: null,
        loop: false,
        loopStart: 0,
        loopEnd: 0,
        connect() {},
        start(when, offset) {
          startedLoops.push({ when, offset, loop: this.loop, loopStart: this.loopStart, loopEnd: this.loopEnd });
        },
        stop() {},
        disconnect() {},
      };
      return node;
    },
    createGain() {
      return { gain: makeParam(), connect() {}, disconnect() {} };
    },
    createBiquadFilter() {
      return { type: "lowpass", frequency: makeParam(), Q: makeParam(), connect() {}, disconnect() {} };
    },
  };
  let stopped = 0;
  const mockEngine = {
    ctx: mockCtx,
    offline: true,
    mode: "fight",
    playKind: "fight",
    ambVol: 1,
    ambOut: {},
    ambience: { buffer: { duration: 40 } },
    toneBed: null,
    deadTone: {},
    wantBiome: () => "emberHill",
    startTone(name) {
      startTone(this, name);
    },
    stopTone() {
      stopped++;
      this.toneBed = null;
    },
    fail(err) {
      throw err;
    },
  };
  startTone(mockEngine, "emberHill");
  assert.equal(mockEngine.toneBed.sampled, true);
  assert.equal(startedLoops.length, 1);
  assert.equal(startedLoops[0].loop, true);
  assert.equal(startedLoops[0].loopStart, AMBIENCE_CLIPS.emberHill.start);
  assert.ok(
    Math.abs(startedLoops[0].loopEnd - (AMBIENCE_CLIPS.emberHill.start + AMBIENCE_CLIPS.emberHill.duration)) < 1e-6,
  );

  // If a procedural fallback bed is running when ambience finishes decoding, syncTone upgrades it to the sampled loop.
  mockEngine.toneBed = { name: "emberHill", sampled: false, boss: false, gain: mockCtx.createGain(), nodes: [] };
  syncTone(mockEngine);
  assert.equal(stopped, 1);
  assert.equal(mockEngine.toneBed.sampled, true);

  // Verify studio string pad clip & spatial CC0 nature accents are present and playable.
  const { MUSIC_PAD_CLIP, AMBIENCE_ACCENTS } = await import("../src/audio/ambience-bank.js");
  const { getMusicPadClip, getAmbienceAccent, playAmbienceAccent } = await import("../src/audio/ambience-sampler.js");
  assert.equal(getMusicPadClip(), MUSIC_PAD_CLIP);
  assert.ok(MUSIC_PAD_CLIP.duration >= 3.5 && MUSIC_PAD_CLIP.rootHz > 100);
  for (const key of ["bird", "frog", "frogChorus", "drip", "rainDrop", "cricket", "gust"]) {
    assert.ok(AMBIENCE_ACCENTS[key] && AMBIENCE_ACCENTS[key].duration > 0.2, `missing accent ${key}`);
  }
  assert.ok(getAmbienceAccent("frogs") && getAmbienceAccent("cinderGust"));
  assert.equal(getAmbienceAccent("kilnResonance"), null);

  let accentStarted = 0;
  const accentEngine = {
    ctx: {
      ...mockCtx,
      createBufferSource() {
        return {
          buffer: null,
          playbackRate: { value: 1 },
          connect() {},
          start() {
            accentStarted++;
          },
          stop() {},
        };
      },
      createGain() {
        return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} };
      },
      createBiquadFilter() {
        return { type: "lowpass", frequency: { setValueAtTime() {} }, Q: { value: 1 }, connect() {} };
      },
    },
    offline: true,
    curPri: 0,
    curRev: 0,
    ambBus: {},
    ambience: { buffer: { duration: 50 } },
    nowT: () => 1,
    claim: () => ({}),
    route() {},
  };
  assert.equal(playAmbienceAccent(accentEngine, "bird", { g: 0.8, pan: -0.3 }), true);
  assert.equal(accentStarted, 1);
  assert.equal(playAmbienceAccent(accentEngine, "kilnResonance"), false);
});

test("sample banks retry interrupted downloads and invalid decodes on the same context", async (t) => {
  const { createSampleBank } = await import("../src/audio/sample-bank.js");
  let downloads = 0;
  let decodes = 0;
  const buffer = { sampleRate: 44100 };
  t.mock.method(globalThis, "fetch", async () => {
    downloads++;
    if (downloads === 1) throw new Error("offline");
    return new Response(new Uint8Array([downloads]));
  });
  const context = {
    async decodeAudioData(bytes) {
      decodes++;
      if (new Uint8Array(bytes)[0] === 2) throw new Error("invalid bank");
      return buffer;
    },
  };
  const bank = createSampleBank("audio/test.mp3");
  assert.equal(await bank.decode(context), null);
  assert.equal(await bank.decode(context), null);
  const a = bank.decode(context);
  const b = bank.decode(context);
  assert.equal(a, b);
  assert.equal(await a, buffer);
  assert.equal(await bank.decode(context), buffer);
  assert.equal(downloads, 3);
  assert.equal(decodes, 2);
});
