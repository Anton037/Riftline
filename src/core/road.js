// The Lantern Road map of one land (data/road.js): seven rows of stops from the arrival fight (row 1) to the
// Guardian (row 7), with two or three stops on each middle row joined by paths to their neighbours. Everything is
// seeded by the run seed, the land's place in the journey, the rift at the moment the land began and the stops
// the player has discovered, so a resumed run draws the same map.
import { makeRng, hashString } from "./util.js";
import { WAVES_PER_BIOME } from "../data/biomes.js";
import { STOP_KINDS, REWARD_FAMILIES } from "../data/road.js";

export const ROWS = WAVES_PER_BIOME;
const LANES = 3;

// The fights a land shows at most once: each is a scene of its own, not a filler
const ONCE = ["lamps", "hold", "nests", "gather", "hunt"];

// The map of land `cycle` (0 = the first land of the journey). found: discovered stop ids (data/road.js DISCOVERIES).
// kindled: this journey's Guardians rekindled so far (more sprites after the Stag). Returns { rows, links }:
// rows[r] = [{ kind, lane, reward }] for row r + 1, links[r][i] = the indices in rows[r + 1] that stop i leads to.
// Every choice is a real one: no kind and no reward appears twice on a row.
export function buildLandMap(seed, cycle, rift, found = [], kindled = []) {
  const rng = makeRng(hashString(`${seed}:road:${cycle}`));
  const has = (id) => found.includes(id);
  const rows = [[{ kind: "fight", lane: 1 }]];
  const used = new Set();
  const roll = (weights) => {
    const kinds = Object.keys(weights).filter((k) => weights[k] > 0);
    let left = rng.next() * kinds.reduce((sum, k) => sum + weights[k], 0);
    for (const k of kinds) if ((left -= weights[k]) <= 0) return k;
    return kinds[kinds.length - 1];
  };
  let before = [];
  for (let r = 2; r < ROWS; r++) {
    const count = rng.chance(0.6) ? 3 : 2;
    const lanes =
      count === 3
        ? [0, 1, 2]
        : rng.pick([
            [0, 2],
            [0, 1],
            [1, 2],
          ]);
    const fights = {
      ambush: before.includes("ambush") ? 0.3 : 1.3,
      gather: 1.5,
      lamps: 1.5,
      nests: r >= 3 ? 1.5 : 0,
      hold: r >= 3 ? 1.3 : 0,
      hunt: r >= 3 ? 1.3 : 0,
      rift: 0.45 + 0.6 * rift + (r >= 4 ? 0.3 : 0),
    };
    const rests = {
      sprite: r >= 3 ? Math.max(0.15, 1 - 0.15 * rift) * (kindled.includes("blossomStag") ? 1.6 : 1) : 0,
      tinker: r <= 5 ? Math.max(0.2, 0.85 - 0.1 * rift) : 0,
      shrine: has("shrine") && r >= 3 ? 0.7 : 0,
      treasure: has("treasure") && r >= 4 ? 0.55 : 0,
      mystery: has("mystery") ? 0.6 : 0,
    };
    for (const kind of ONCE) if (used.has(kind)) fights[kind] = 0;
    const kinds = [];
    const pick = (weights) => {
      const kind = roll(weights);
      kinds.push(kind);
      used.add(kind);
      fights[kind] = 0;
      rests[kind] = 0;
    };
    // every row has a fight to choose, so a Keeper who wants crafts can always find one, and at most one rest on a
    // row of two; the fight can stand on any lane
    pick(fights);
    while (kinds.length < count) {
      const rested = kinds.some((k) => !STOP_KINDS[k].fight);
      pick(count === 2 && rested ? fights : { ...fights, ...rests });
    }
    for (let i = kinds.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [kinds[i], kinds[j]] = [kinds[j], kinds[i]];
    }
    // what each fight pays; a champion always carries a keepsake, a rift tear always pays the finest craft
    const pays = [...REWARD_FAMILIES, "purse"];
    const row = kinds.map((kind, i) => {
      const stop = { kind, lane: lanes[i] };
      if (kind === "hunt") stop.reward = "charm";
      else if (kind === "rift") stop.reward = "fine";
      else if (STOP_KINDS[kind].fight) stop.reward = pays.splice(Math.floor(rng.next() * pays.length), 1)[0];
      return stop;
    });
    before = kinds;
    rows.push(row);
  }
  rows.push([{ kind: "guardian", lane: 1 }]);
  const links = [];
  for (let r = 0; r < rows.length - 1; r++) {
    const here = rows[r],
      next = rows[r + 1];
    const out = here.map((stop) =>
      next.map((n, j) => (Math.abs(n.lane - stop.lane) <= 1 ? j : -1)).filter((j) => j >= 0),
    );
    // no stop on the next row is unreachable
    next.forEach((n, j) => {
      if (out.some((list) => list.includes(j))) return;
      let best = 0;
      here.forEach((s, i) => {
        if (Math.abs(s.lane - n.lane) < Math.abs(here[best].lane - n.lane)) best = i;
      });
      out[best].push(j);
    });
    for (const list of out) list.sort((a, b) => a - b);
    links.push(out);
  }
  return { rows, links, lanes: LANES };
}

// What an unknown path holds, fixed for the seed, land and row: usually a peaceful stop, sometimes an ambush
export function revealMystery(seed, cycle, row, found = []) {
  const rng = makeRng(hashString(`${seed}:mystery:${cycle}:${row}`));
  const pool = ["sprite", "tinker", "treasure", "rift", "treasure", "sprite"];
  if (found.includes("shrine")) pool.push("shrine");
  return rng.pick(pool);
}

// The stops the Keeper can walk to next: those the last chosen stop leads to (all of row 2 after the arrival fight)
export function nextChoices(map, path) {
  const row = path.length; // rows chosen so far, the arrival counted
  if (row >= map.rows.length) return [];
  if (row === 0) return [0];
  // a journey saved before the map was redrawn can stand on a stop this map does not have: every path is open then
  return map.links[row - 1][path[row - 1]] || map.rows[row].map((_, i) => i);
}

// The local row (1..7) of a wave
export const rowOf = (wave) => ((Math.max(1, wave) - 1) % ROWS) + 1;
export const cycleOf = (wave) => Math.floor((Math.max(1, wave) - 1) / ROWS);
