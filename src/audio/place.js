// The sounds of the place, in four layers that never double each other:
//   1. air     - the biome's layered bed (soundscape.js); it opens up toward the edges of the arena,
//   2. near    - one loop per object that sounds by itself (local.js), at most three at once,
//   3. life    - single accents (a songbird, a creaking floe, a frog) on ONE clock, so two never overlap,
//   4. hazards - what the nearest hazard does, because the player needs to hear it.
// Every object has exactly one voice: a loop in local.js or an accent in LIFE below, never both. The timers here are
// their own and never consume simulation randomness. `tests/ambience-layers.test.mjs` holds these rules.
import { meadowLandmarks } from "../data/meadow-landmarks.js";
import { updateScape, playCues, creatureChatter } from "./soundscape.js";
import { localTick, playLocalShot } from "./local.js";
import { coverVariant } from "../data/cover-materials.js";

const HEAR = 16; // metres: how far a hazard is heard
// the level of a hazard at distance d (1 on top of it, 0 at HEAR)
const near = (d) => Math.pow(Math.max(0, 1 - d / HEAR), 1.6);
const smoothProx = (dist, maxDist) => {
  const t = Math.max(0, Math.min(1, 1 - dist / maxDist));
  return t * t * (3 - 2 * t);
};
const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const clampPan = (p) => Math.max(-0.82, Math.min(0.82, p));

const PLACE = Object.fromEntries(
  [
    "iceCrack",
    "iceCreak",
    "iceTink",
    "acidBubble",
    "acidSizzle",
    "portalHum",
    "sparks",
    "icicles",
    "gust",
    "groan",
    "frogs",
    "bird",
    "drip",
    "glassPing",
    "dustRush",
    "devilHiss",
    "swell",
    "shimmer",
    "breath",
    "emberPop",
    "fumarole",
    "rockFall",
    "farBoom",
    "cinderGust",
    "millCreak",
    "woodChime",
    "songbird",
    "stoneEcho",
    "wind",
    "cricket",
    "avalanche",
    "crystals",
    "frogChorus",
    "splash",
    "reversed",
    "chirp",
  ].map((id) => [id, (engine, a) => engine.physical.place(engine, id, a)]),
);

const PLACE_IDS = Object.keys(PLACE);

/* The life of each biome: short accents that belong to this place alone (no accent is shared between two biomes, so
   each land is recognisable with closed eyes).
   far:   [id, weight] heard from somewhere beyond the arena; big ones are rare and always stand alone,
   props: the accent of each cover archetype (render/arena-cover.js), for the ones without a loop in local.js. */
export const LIFE = {
  blossomMeadow: {
    far: [
      ["songbird", 3],
      ["bird", 2],
    ],
    big: null,
    // blossom tree (its leaves rustle), beehive (loop), stone well, hay
    props: ["wind", null, "drip", null],
  },
  snowRidge: {
    far: [
      ["iceTink", 2],
      ["icicles", 2],
    ],
    big: ["groan", "avalanche"],
    // pines (their boughs creak), ice crystals, sled (loop), glacier arch (loop)
    props: ["iceCreak", "iceTink", null, null],
  },
  mossBog: {
    far: [
      ["cricket", 3],
      ["frogs", 2],
      ["splash", 1],
    ],
    big: ["breath"],
    // toadstools, hollow log (loop), stone frog, cauldron (loop)
    props: [null, null, "frogs", null],
  },
  emberHill: {
    far: [
      ["emberPop", 3],
      ["fumarole", 2],
      ["rockFall", 1],
    ],
    big: ["farBoom"],
    // anvil, coal bin, brick forge (loop), crucible (loop)
    props: [null, "emberPop", null, null],
  },
  sunDunes: {
    far: [
      ["gust", 2],
      ["glassPing", 2],
      ["chirp", 1],
    ],
    big: ["dustRush"],
    // cactus, sun mirror, market stall, ruined gate (loop)
    props: ["gust", "glassPing", null, null],
  },
  starHall: {
    far: [
      ["shimmer", 3],
      ["crystals", 2],
      ["stoneEcho", 1],
    ],
    big: ["swell", "reversed"],
    // amethyst geode (loop), orrery (loop), bookcase, hourglass
    props: [null, null, null, "shimmer"],
  },
};
/* Seconds between two accents: [calm, busy fight]. A busy fight leaves the air to the fight. */
export const LIFE_GAP = { lull: [2.6, 4.6], busy: [6, 10] };
const LIFE_AFTER = 1.1;
const BIG_EVERY = [38, 64];
const PROP_HEAR = 7;
// a frog that hears you coming goes quiet for this long (and plops into the water once)
const FROG_HUSH = 12;
// Blossom Meadow landmarks past the fence that speak in accents (the apiary and the brook have loops)
const MEADOW_ACCENTS = [
  ["windmill", "millCreak"],
  ["grove", "woodChime"],
];

/* How open the air is where the Lantern Keeper stands: 0 in the middle of the arena, 1 at its edge. */
export function openAir(arena, player) {
  return smoothProx(Math.max(0, Math.min(arena.W - Math.abs(player.x), arena.H - Math.abs(player.y))), 6.4);
}

const weighted = (list, last) => {
  const pool = list.filter(([id]) => id !== last);
  let r = Math.random() * pool.reduce((sum, [, w]) => sum + w, 0);
  for (const [id, w] of pool) if ((r -= w) <= 0) return id;
  return pool[pool.length - 1]?.[0];
};

/* Something near enough to be the source of the next accent, or null: a cover prop or a meadow landmark. */
function nearbyVoice(st, arena, player) {
  const biome = arena.biome.id;
  const props = LIFE[biome].props;
  let best = null,
    bestP = 0;
  const take = (x, y, id, reach, ob) => {
    const p = 1 - Math.hypot(x - player.x, y - player.y) / reach;
    if (p > bestP) {
      bestP = p;
      best = { x, y, id, p, ob };
    }
  };
  arena.obs.forEach((ob, i) => {
    const id = props[ob.variant ?? coverVariant(biome, ob, i)];
    if (id) take(ob.x, ob.y, id, PROP_HEAR, ob);
  });
  if (st.landmarks)
    for (const [station, id] of MEADOW_ACCENTS) take(st.landmarks[station].x, st.landmarks[station].z, id, 14);
  return best;
}

/* Layer 3: one accent at a time. The clock is shared by everything that is alive in the biome. */
function lifeTick(e, world, st, dt, play) {
  const arena = world.arena,
    player = world.player,
    life = LIFE[arena.biome.id];
  if (!life) return;
  const hush = (st.frogHush ||= new WeakMap());
  const voice = nearbyVoice(st, arena, player);
  // the frog on its cairn stops croaking when the Lantern Keeper comes close, and hops into the water
  if (voice?.id === "frogs" && voice.ob && (1 - voice.p) * PROP_HEAR < 3) {
    if (!(hush.get(voice.ob) > st.t)) playLocalShot(e, "plop", 0.5, clampPan((voice.x - player.x) / 8), rand(0.9, 1.1));
    hush.set(voice.ob, st.t + FROG_HUSH);
  }
  st.lifeT -= dt;
  if (st.lifeT > 0) return;
  const busy = Math.min(1, (e.intensity || 0) * 1.4 + (world.boss ? 0.5 : 0));
  const { lull, busy: tight } = LIFE_GAP;
  st.lifeT = rand(lull[0] + (tight[0] - lull[0]) * busy, lull[1] + (tight[1] - lull[1]) * busy);
  const level = world.boss ? 0.6 : 1;
  if (life.big && st.t >= st.bigAt && !world.boss) {
    // a big, slow sound of the whole land stands alone: the next accent waits for it to pass
    st.bigAt = st.t + rand(...BIG_EVERY);
    st.lifeT += 2.5;
    play(life.big[Math.floor(Math.random() * life.big.length)], {
      g: 0.5,
      pan: (Math.random() < 0.5 ? -1 : 1) * rand(0.2, 0.5),
    });
    return;
  }
  // an object close by speaks more often than the distance does
  if (voice && voice.id !== st.last && !(voice.ob && hush.get(voice.ob) > st.t) && Math.random() < 0.35 + voice.p) {
    st.last = voice.id;
    play(voice.id, { g: (0.2 + 0.4 * voice.p) * level, pan: clampPan((voice.x - player.x) / 14) });
    return;
  }
  st.last = weighted(life.far, st.last);
  play(st.last, { g: rand(0.3, 0.48) * level, pan: (Math.random() < 0.5 ? -1 : 1) * rand(0.35, 0.8) });
}

const nearest = (list, player, x = "x", y = "y") => {
  let best = null,
    bestD = Infinity;
  for (const item of list) {
    const d = Math.hypot(item[x] - player.x, item[y] - player.y);
    if (d < bestD) {
      bestD = d;
      best = item;
    }
  }
  return best;
};

/* Layer 4: the hazards. Only the nearest one of a kind speaks, so a bog full of pools is still one voice. */
function hazardTick(e, world, st, dt, at, play) {
  const arena = world.arena,
    player = world.player,
    fight = world.state === "fight";
  // true when the timer `key` runs out (and it starts again with lo..hi seconds)
  const due = (key, lo, hi) => {
    let t = st.timers.get(key) ?? rand(0, hi);
    t -= dt;
    st.timers.set(key, t <= 0 ? rand(lo, hi) : t);
    return t <= 0;
  };
  // Ice: the sheet cracks under a gliding Lantern Keeper now and then (the glide itself is a loop, local.js)
  if (player.onIce && player.alive && Math.hypot(player.vx, player.vy) > 2.5 && due("skate", 1.6, 3.4))
    play(Math.random() < 0.55 ? "iceCrack" : "iceCreak", { g: 0.42, pan: 0 });
  // Acid: the nearest pool bubbles, or sizzles while you stand in it
  if (player.inAcid && fight) {
    if (due("sizzle", 0.7, 1)) play("acidSizzle", { g: 0.6, pan: 0 });
  } else if (arena.acid.length) {
    const pool = nearest(
      arena.acid.filter((p) => !p.mine),
      player,
    );
    if (pool) {
      const a = at(pool.x, pool.y, 0.5);
      if (a.d < (pool.r || 2) + 6 && due("acid", 2.2, 4.2)) play("acidBubble", a);
    }
  }
  // Dust devils whistle as they come (local.js); inside one the sand hisses
  if (player.inDevil && fight && due("devil", 0.7, 1.1)) play("devilHiss", { g: 0.6, pan: 0 });
  // Warp portals: the nearest mouth hums
  if (arena.portals.length) {
    const a = nearest(arena.portals, player, "ax", "ay"),
      b = nearest(arena.portals, player, "bx", "by");
    const pa = at(a.ax, a.ay, 0.55),
      pb = at(b.bx, b.by, 0.55);
    const mouth = pa.d <= pb.d ? pa : pb;
    if (mouth.d < 8 && due("portal", 3.2, 5.6)) play("portalHum", mouth);
  }
}

/* One step of the sounds of the place (called every frame of a running fight). st keeps the timers of an arena. */
function placeTick(e, world, dt) {
  const arena = world.arena,
    player = world.player;
  let st = e.placeSt;
  if (!st || st.arena !== arena)
    st = e.placeSt = {
      arena,
      t: 0,
      timers: new Map(),
      lifeT: rand(1.2, 2.4),
      bigAt: rand(18, 30),
      last: null,
      landmarks: arena.biome.id === "blossomMeadow" ? meadowLandmarks(arena.W, arena.H) : null,
    };
  st.t += dt;
  // at most two accents start in one frame, whatever asks for them
  let budget = 2;
  const play = (id, a) => {
      if (budget <= 0 || !(a.g > 0.02)) return;
      budget--;
      // the life of the place waits for whatever just sounded, so nothing lands on top of it
      st.lifeT = Math.max(st.lifeT, LIFE_AFTER);
      e.placePlay(id, a);
    },
    at = (x, y, g = 1) => {
      const d = Math.hypot(x - player.x, y - player.y);
      return { g: near(d) * g, pan: clampPan((x - player.x) / 16), d };
    };
  updateScape(e, world, openAir(arena, player));
  localTick(e, world, dt, at, play);
  hazardTick(e, world, st, dt, at, play);
  playCues(e, world, at, play);
  creatureChatter(e, world, st, dt, at);
  lifeTick(e, world, st, dt, play);
}

export { PLACE, PLACE_IDS, placeTick };
