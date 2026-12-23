// Wayside encounters and keepsakes. Once in every area, after a craft choice in the middle of the area, someone
// waits by the road inside the arena: a wandering tinker, a wishing shrine or a lantern sprite. The Keeper can walk
// over to them or walk on. Keepsakes are small run-long charms, two from each land, distinct from crafts: they never
// stack, never appear in craft offers, and each one changes a single plain number.

// Each keepsake: name, land, a short line of what it does, and apply(stats) changing the computed stats
export const KEEPSAKES = {
  honeyJar: {
    name: "Honey Jar",
    land: "blossomMeadow",
    desc: "Heal 0.6 HP every second.",
    apply: (s) => (s.regen += 0.6),
  },
  cloverCharm: {
    name: "Four-Leaf Clover",
    land: "blossomMeadow",
    desc: "+8% critical hit chance.",
    apply: (s) => (s.crit = Math.min(0.95, s.crit + 0.08)),
  },
  frostMitten: {
    name: "Frost Mitten",
    land: "snowRidge",
    desc: "Dash comes back 15% sooner.",
    apply: (s) => (s.dashCd = Math.max(0.8, s.dashCd * 0.85)),
  },
  snowglobe: {
    name: "Snowglobe",
    land: "snowRidge",
    desc: "Block 8% of the damage from enemy hits.",
    apply: (s) => (s.armor = Math.min(0.5, (s.armor || 0) + 0.08)),
  },
  fireflyJar: {
    name: "Firefly Jar",
    land: "mossBog",
    desc: "Shards and drops fly to you from 40% farther.",
    apply: (s) => (s.magnet *= 1.4),
  },
  lilyCharm: {
    name: "Lily Pad Charm",
    land: "mossBog",
    desc: "+20 max HP.",
    apply: (s) => (s.maxHp += 20),
  },
  emberLocket: {
    name: "Ember Locket",
    land: "emberHill",
    desc: "+10% weapon damage.",
    apply: (s) => (s.dmgMul *= 1.1),
  },
  bellowsPin: {
    name: "Bellows Pin",
    land: "emberHill",
    desc: "Fire 8% faster.",
    apply: (s) => (s.rateMul *= 1.08),
  },
  sunCompass: {
    name: "Sun Compass",
    land: "sunDunes",
    desc: "Walk 8% faster.",
    apply: (s) => (s.speed *= 1.08),
  },
  glassHourglass: {
    name: "Glass Hourglass",
    land: "sunDunes",
    desc: "Fire Burst fills 25% faster.",
    apply: (s) => (s.novaMul *= 1.25),
  },
  starThimble: {
    name: "Star Thimble",
    land: "starHall",
    desc: "Critical hits deal 25% more.",
    apply: (s) => (s.critMul += 0.25),
  },
  cometRibbon: {
    name: "Comet Ribbon",
    land: "starHall",
    desc: "Shots fly 12% farther and 10% faster.",
    apply: (s) => {
      s.range *= 1.12;
      s.velMul *= 1.1;
    },
  },
};
export const KEEPSAKE_IDS = Object.keys(KEEPSAKES);
export const MAX_KEEPSAKES = 12;

// Applies the keepsakes of a run to stats computed from the weapon, crafts and Workshop (World.recomputeStats)
export function applyKeepsakes(stats, keep) {
  if (!keep || !keep.length) return stats;
  for (const id of keep) KEEPSAKES[id]?.apply(stats);
  stats.maxHp = Math.round(stats.maxHp);
  return stats;
}

// Who waits by the road. Each kind has its own little model (render/wayside-view.js) and offer (core/wayside.js).
export const WAYSIDE_KINDS = {
  tinker: {
    name: "Wandering Tinker",
    line: "A tinker's cart creaks to a stop. Trinkets from every land jingle on its hooks.",
  },
  shrine: {
    name: "Wishing Shrine",
    line: "An old shrine hums by the road. It will grant a keepsake, but wishes here are never free.",
  },
  sprite: {
    name: "Lantern Sprite",
    line: "A lost lantern sprite bobs up to you, glowing with gratitude for the light you carry.",
  },
};
// A biome-flavoured name for the shrine
export const SHRINE_NAME = {
  blossomMeadow: "Blossom Shrine",
  snowRidge: "Frost Shrine",
  mossBog: "Mushroom Ring",
  emberHill: "Forge Altar",
  sunDunes: "Sundial Shrine",
  starHall: "Star Altar",
};

// The burdens a shrine can ask for. Each lasts until the end of the area's next two waves or is paid at once.
export const SHRINE_BURDENS = {
  tougher: { desc: "Enemies have 25% more HP for the next two steps." },
  wound: { desc: "Lose 30% of your current HP now." },
  hasty: { desc: "Enemies move 12% faster for the next two steps." },
};
