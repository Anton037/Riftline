// Sounds that belong to one spot of the arena (public/audio/local.mp3, built by tools/build-local.py).
// The layered soundscape (soundscape.js) is the air of the whole place; this is what is near you:
// - objects that sound by themselves: bees hum round their hives, a brook babbles, braziers and lanterns burn,
//   magma crags bubble,
//   bog pools lap, glass spires whistle in the wind, the orrery ticks and the star monoliths sing. Each kind of
//   sound is one looping channel whose level, pan and brightness follow the objects of that kind near the
//   Lantern Keeper, so walking across an arena changes what you hear,
// - what your own feet do to the place: a splash stepping into a bog pool, wading, drips after you climb out,
//   skates hissing on ice,
// - enemies moving through it: splashes and ice skitters of the nearest walkers.
// Every timer here is its own (never the simulation's randomness).
import { LOCAL_LOOPS, LOCAL_SHOTS } from "./local-bank.js";
import { createSampleBank } from "./sample-bank.js";
import { coverVariant } from "../data/cover-materials.js";
import { meadowLandmarks } from "../data/meadow-landmarks.js";

const bank = createSampleBank("audio/local.mp3");
export const preloadLocalAudio = bank.preload;

export class LocalSampler {
  constructor(ctx, { decode = true } = {}) {
    this.ctx = ctx;
    this.buffer = null;
    this.ready = decode
      ? bank.decode(ctx).then((buffer) => {
          this.buffer = buffer;
          return !!buffer;
        })
      : Promise.resolve(false);
  }
}

/* The level of a local loop right next to its object: some 6-10 dB above the place's bed, so standing by a hive
   or a brazier sounds clearly different from the open middle of the arena (`node tools/verify.js walk`). */
export const LOCAL_LEVEL = 0.7;
// how many loop channels play at once (the strongest win); weaker devices keep fewer
export const MAX_CHANNELS = [3, 3, 3, 2, 2];
/* The nearest object leads and the others step back behind it, so two sources never compete at the same level. */
export const RANK_LEVEL = [1, 0.6, 0.38];

/* What each cover archetype sounds like: [loop, level, reach in metres], or null for a prop that is quiet or speaks in
   accents instead (audio/place.js LIFE.props). Indexed by the variant of render/arena-cover.js. One voice each. */
export const COVER_LOOPS = {
  // blossom tree, beehive stand, stone well, hay and flower cart
  blossomMeadow: [null, ["bees", 0.9, 6], null, null],
  // rune cairn, ice crystals, supply sled with a storm lantern, glacier arch
  snowRidge: [null, null, ["flame", 0.32, 4.5], ["whistle", 0.55, 6.5]],
  // toadstools, log shrine with a spore lantern, frog cairn, spore pot
  mossBog: [null, ["flame", 0.26, 4], null, ["bubbles", 0.45, 5.5]],
  // crystal obelisk, brass orrery, levitating monolith, star-glass sundial
  starHall: [["choir", 0.6, 7], ["tick", 0.8, 6], ["choir", 0.75, 7.5], null],
  // anvil, magma crag, hearth brazier, foundry crucible
  emberHill: [null, ["lava", 0.8, 6.5], ["flame", 0.9, 7], ["flame", 0.65, 6.5]],
  // hoodoo, desert-glass spires, sun-compass under its canopy, fulgurite arch
  sunDunes: [null, ["whistle", 0.6, 6], null, ["whistle", 0.75, 7]],
};

// Ember Hill's molten moat, heard along the whole rim: [loop, level, reach from the edge]
const RIM_LOOPS = { emberHill: ["lava", 0.75, 5.5] };
// enemies that fly or hover make no footfalls
const AIRBORNE = new Set(["bumbleBee", "dartSprite", "starGhost", "astralOrb", "sunLancer", "hiveBalloon"]);

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const clampPan = (p) => Math.max(-0.85, Math.min(0.85, p));

/* The emitters of an arena: objects that sound by themselves (fixed, or moving like the dust devils). */
export function localEmitters(arena) {
  const biome = arena.biome.id;
  const out = [];
  const table = COVER_LOOPS[biome];
  if (table)
    arena.obs.forEach((ob, i) => {
      const spec = table[ob.variant ?? coverVariant(biome, ob, i)];
      if (!spec) return;
      const [loop, level, reach] = spec;
      out.push({ ob, x: ob.x, y: ob.y, loop, level, reach: reach + (ob.r || Math.max(ob.w || 0, ob.h || 0)) * 0.6 });
    });
  for (const pool of arena.acid || [])
    if (!pool.mine && biome === "mossBog")
      out.push({ x: pool.x, y: pool.y, loop: "water", level: 0.6, reach: (pool.r || 2.5) + 5 });
  if (biome === "blossomMeadow") {
    const spots = meadowLandmarks(arena.W, arena.H);
    // the hives of the apiary hum and the brook babbles past the west edge
    out.push({ x: spots.apiary.x, y: spots.apiary.z, loop: "bees", level: 0.9, reach: 10 });
    out.push({ x: spots.brook.x, y: spots.brook.z, loop: "brook", level: 0.85, reach: 10 });
  }
  for (const devil of arena.devils || [])
    out.push({ follow: devil, x: devil.x, y: devil.y, loop: "whistle", level: 0.42, reach: 9 });
  return out;
}

function makeChannel(engine, loop, now) {
  const ctx = engine.ctx,
    clip = LOCAL_LOOPS[loop];
  const src = ctx.createBufferSource();
  src.buffer = engine.local.buffer;
  src.loop = true;
  src.loopStart = clip.start;
  src.loopEnd = clip.start + clip.duration;
  src.playbackRate.value = engine.offline ? 1 : 0.96 + Math.random() * 0.08;
  const lp = ctx.createBiquadFilter();
  lp.type = "lowpass";
  lp.frequency.value = 2000;
  lp.Q.value = 0.5;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(1e-4, now);
  src.connect(lp);
  lp.connect(gain);
  let out = gain,
    panner = null;
  if (ctx.createStereoPanner) {
    panner = ctx.createStereoPanner();
    gain.connect(panner);
    out = panner;
  }
  out.connect(engine.ambBus);
  src.start(now, clip.start + Math.random() * clip.duration * 0.9);
  return { loop, src, lp, gain, panner, out, level: 0, quietT: 0 };
}

function stopChannel(engine, ch, fade = 0.4) {
  try {
    const now = engine.ctx.currentTime;
    ch.gain.gain.cancelScheduledValues(now);
    ch.gain.gain.setTargetAtTime(0, now, fade / 3);
    ch.src.stop(now + fade + 0.1);
    const out = ch.out;
    ch.src.onended = () => {
      try {
        out.disconnect();
      } catch {}
    };
  } catch {}
}

/* Stops every local loop (menus, pause, the end of a run). */
export function stopLocal(engine, fade = 0.4) {
  const st = engine.localSt;
  if (!st) return;
  for (const ch of st.channels.values()) stopChannel(engine, ch, fade);
  st.channels.clear();
}

/* One local one-shot (a splash, a spark) at level g and pan on the ambience bus. */
export function playLocalShot(engine, id, g, pan = 0, rate = 1) {
  const clip = LOCAL_SHOTS[id];
  if (!clip || !engine.local?.buffer || !engine.ambBus || g <= 0.01 || engine.ambVol <= 0) return;
  try {
    const ctx = engine.ctx,
      now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = engine.local.buffer;
    src.playbackRate.value = rate;
    const gain = ctx.createGain();
    gain.gain.value = Math.min(1.2, g);
    src.connect(gain);
    let out = gain;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = clampPan(pan);
      gain.connect(p);
      out = p;
    }
    out.connect(engine.ambBus);
    src.start(now, clip.start, clip.duration);
    src.onended = () => {
      try {
        out.disconnect();
      } catch {}
    };
  } catch {}
}
const pick = (ids) => ids[Math.floor(Math.random() * ids.length)];
const SPLASHES = ["splash1", "splash2", "splash3"];
const WADES = ["wade1", "wade2", "wade3", "wade4"];

/* The Lantern Keeper's own footfall (event-router "step"/"land"): wading through a bog pool sloshes. */
export function localStep(engine, ev, land) {
  // the cinder crust of Ember Hill cracks under a boot now and then; a dash landing on star glass rings it
  if (ev.ground === "crust" && Math.random() < 0.3) engine.placePlay?.("emberPop", { g: 0.16, pan: 0 });
  if (land && ev.ground === "glass") engine._cozyChime?.("glassLand");
  if (ev.ground !== "acid") return;
  const v = Math.max(0.5, Math.min(1.3, ev.v ? ev.v / 6 : 1));
  if (land) playLocalShot(engine, pick(SPLASHES), 0.36, 0, rand(0.92, 1.05));
  else playLocalShot(engine, pick(WADES), 0.26 * v, ev.foot ? 0.12 : -0.12, rand(0.9, 1.12));
}

/* Each frame of a running fight (audio/place.js placeTick): the local loops follow the Lantern Keeper. at(x, y, g)
   is the place's distance law; play(id, a) plays a place sound under the shared budget. */
export function localTick(engine, world, dt, at, play) {
  if (!engine.local?.buffer || !engine.ambBus || !engine.ctx) return;
  const arena = world.arena,
    player = world.player,
    biome = arena.biome.id;
  let st = engine.localSt;
  if (!st) st = engine.localSt = { channels: new Map() };
  if (st.arena !== arena || st.rev !== arena.coverRevision) {
    if (st.arena !== arena) {
      st.ground = null;
      st.enemySteps = new WeakMap();
    }
    st.arena = arena;
    st.rev = arena.coverRevision;
    // cover that was knocked down stops sounding
    st.emitters = localEmitters(arena).filter((em) => !em.ob || arena.obs.includes(em.ob));
  }
  const want = new Map();
  const add = (loop, w, pan, near) => {
    let m = want.get(loop);
    if (!m) want.set(loop, (m = { p: 0, pan: 0, w: 0, near: 0 }));
    m.p += w * w;
    m.pan += pan * w;
    m.w += w;
    m.near = Math.max(m.near, near);
  };
  for (const em of st.emitters) {
    if (em.follow) {
      em.x = em.follow.x;
      em.y = em.follow.y;
    }
    const d = Math.hypot(em.x - player.x, em.y - player.y);
    if (d >= em.reach) continue;
    const near = 1 - d / em.reach;
    add(em.loop, em.level * near * Math.sqrt(near), (em.x - player.x) / 7, near);
  }
  const rim = RIM_LOOPS[biome];
  if (rim) {
    const dx = arena.W - Math.abs(player.x),
      dy = arena.H - Math.abs(player.y);
    const d = Math.max(0, Math.min(dx, dy));
    if (d < rim[2]) {
      const near = 1 - d / rim[2];
      add(rim[0], rim[1] * near * Math.sqrt(near), dx < dy ? Math.sign(player.x) : 0, near * 0.7);
    }
  }
  // skates on ice: the faster you glide, the louder the hiss
  const speed = Math.hypot(player.vx, player.vy);
  if (player.onIce && player.alive && speed > 1.5) add("slide", Math.min(0.9, (speed - 1.5) / 5), 0, 1);

  const dim = world.boss ? 0.6 : 1;
  const max = MAX_CHANNELS[Math.min(4, engine.power || 0)];
  const ranked = [...want.entries()].sort((a, b) => b[1].p - a[1].p).slice(0, max);
  const now = engine.ctx.currentTime;
  const live = new Set();
  for (const [rank, [loop, m]] of ranked.entries()) {
    const level = Math.min(1, Math.sqrt(m.p)) * LOCAL_LEVEL * RANK_LEVEL[rank] * dim;
    if (level < 0.002) continue;
    live.add(loop);
    let ch = st.channels.get(loop);
    if (!ch) {
      try {
        ch = makeChannel(engine, loop, now);
      } catch {
        continue;
      }
      st.channels.set(loop, ch);
    }
    ch.quietT = 0;
    if (Math.abs(ch.level - level) > 0.001 || engine.offline) {
      ch.level = level;
      ch.gain.gain.setTargetAtTime(level, now, 0.25);
    }
    // nearer objects sound brighter and drier, distant ones dull
    ch.lp.frequency.setTargetAtTime(900 + 7600 * m.near * m.near, now, 0.2);
    if (ch.panner) ch.panner.pan.setTargetAtTime(clampPan(m.w ? m.pan / m.w : 0), now, 0.15);
  }
  for (const [loop, ch] of st.channels) {
    if (live.has(loop)) continue;
    if (ch.level > 0) {
      ch.level = 0;
      ch.gain.gain.setTargetAtTime(1e-4, now, 0.35);
    }
    ch.quietT += dt;
    if (ch.quietT > 3) {
      stopChannel(engine, ch, 0.2);
      st.channels.delete(loop);
    }
  }

  // stepping into a bog pool splashes, climbing out leaves a few drips
  const ground = player.alive ? (arena.inAcid(player.x, player.y) ? "pool" : player.onIce ? "ice" : "floor") : null;
  if (st.ground && ground !== st.ground) {
    if (ground === "pool")
      playLocalShot(engine, pick(SPLASHES), Math.min(0.4, 0.2 + speed * 0.035), 0, rand(0.95, 1.08));
    if (st.ground === "pool" && ground === "floor") st.drips = [0.35, 1.2];
  }
  st.ground = ground;
  if (st.drips) {
    st.dripT = (st.dripT || 0) + dt;
    while (st.drips.length && st.dripT >= st.drips[0]) {
      const k = st.drips.shift();
      play("drip", { g: 0.42 - k * 0.2, pan: rand(-0.15, 0.15) });
    }
    if (!st.drips.length) {
      st.drips = null;
      st.dripT = 0;
    }
  }

  // the nearest walking enemies splash through pools and skitter on ice
  if ((engine.power || 0) >= 3 || world.state !== "fight") return;
  st.stepGap = Math.max(0, (st.stepGap || 0) - dt);
  for (const e of world.enemies) {
    if (e.dead || AIRBORNE.has(e.type)) continue;
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d > 10) continue;
    let s = st.enemySteps.get(e);
    if (!s) st.enemySteps.set(e, (s = { x: e.x, y: e.y, stride: Math.random() }));
    s.stride += Math.hypot(e.x - s.x, e.y - s.y);
    s.x = e.x;
    s.y = e.y;
    if (s.stride < 1.4) continue;
    s.stride = 0;
    if (st.stepGap > 0) continue;
    const a = at(e.x, e.y, 1);
    if (arena.acid.length && arena.inAcid(e.x, e.y)) {
      playLocalShot(engine, pick(WADES), a.g * 0.22, a.pan, rand(1.05, 1.3));
      st.stepGap = 0.12;
    } else if (arena.ice.length && arena.onIce(e.x, e.y)) {
      play("iceCreak", { g: a.g * 0.3, pan: a.pan });
      st.stepGap = 0.2;
    }
  }
}
