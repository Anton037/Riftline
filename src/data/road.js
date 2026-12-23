// The Lantern Road: the branching map of every land, the stops along it, the two goal fights of each land, the
// Guardian choices (rekindle the lantern or take its flame), the rift that grows or fades with those choices, the
// three endings, and what the road remembers from one journey to the next (core/road.js runs it).

// Every land is seven steps: step 1 is the arrival fight, steps 2-6 are chosen on the map, step 7 is the Guardian.
// A step is also the run's wave number, so enemy scaling, omens, saves and the Guardian waves work as before.

// The kinds of stop on the map. `fight` kinds start a fight; the others are peaceful stops in the arena.
// goal: the fight ends when its goal is met (core/goals.js), not when the last enemy falls. danger: 0-3 flames on the
// map. The names and lines of the fights belong to each land (LAND_GOALS); `fight` is only the arrival of a land.
export const STOP_KINDS = {
  fight: { name: "Arrival", fight: true, danger: 1, desc: "The land's creatures come to meet you." },
  ambush: { name: "Ambush", fight: true, danger: 2, desc: "" },
  hunt: { name: "Champion hunt", fight: true, goal: true, danger: 3, desc: "" },
  nests: { name: "Nests", fight: true, goal: true, danger: 2, desc: "" },
  gather: { name: "Lost lights", fight: true, goal: true, danger: 1, desc: "" },
  lamps: { name: "Lantern goal", fight: true, goal: true, danger: 1, desc: "" },
  hold: { name: "Holding goal", fight: true, goal: true, danger: 2, desc: "" },
  rift: {
    name: "Rift tear",
    fight: true,
    danger: 3,
    desc: "Tougher enemies, many elites and a champion.",
  },
  sprite: { name: "Lantern Sprite", desc: "Rest and heal, or take a spark for Fire Burst and a reroll." },
  tinker: { name: "Wandering Tinker", desc: "Buy a keepsake with this journey's shards." },
  shrine: {
    name: "Wishing Shrine",
    desc: "A free keepsake, but the wish has a price and the rift grows.",
    found: "shrine",
  },
  treasure: { name: "Forgotten Cache", desc: "Shards, and one of four crafts, Rare or better.", found: "treasure" },
  mystery: {
    name: "Unknown path",
    desc: "A visitor, a cache or a rift tear. Nobody has come back to say.",
    found: "mystery",
  },
  guardian: { name: "Guardian", fight: true, danger: 3, desc: "The land's Guardian waits at the end of the road." },
};

// What a fight pays, shown on the map before the Keeper sets out, so a route is a plan for the build. Every fight
// still gives a craft choice: arms, ward and arts say which family its cards come from (data/upgrades.js craftFamily).
export const STOP_REWARDS = {
  arms: { name: "Weapon craft", desc: "Every card improves your weapon." },
  ward: { name: "Health craft", desc: "Every card keeps you alive longer." },
  arts: { name: "Ability craft", desc: "Every card improves your dash, bell, burst or helpers." },
  purse: { name: "Craft + shards", desc: "Any craft, and a purse of shards." },
  charm: { name: "Craft + keepsake", desc: "Any craft, and a keepsake of this land." },
  fine: { name: "Rare craft + shards", desc: "One more card, none of them Common, and a purse of shards." },
};
export const REWARD_FAMILIES = ["arms", "ward", "arts"];

// Map discoveries: new kinds of stop the road shows from the next journey on, and what reveals them
export const DISCOVERIES = [
  { id: "shrine", name: "Wishing Shrines", how: "Calm your first Guardian." },
  { id: "treasure", name: "Forgotten Caches", how: "Reach the third land of a journey." },
  { id: "mystery", name: "Unknown Paths", how: "Calm five Guardians, over any number of journeys." },
];

// Each land's own fights. lamps: light the lanterns by standing beside them. hold: last until the timer runs out.
// nests: break three nests (`type`: the creature of the land that stands in for one) that keep sending enemies.
// gather: walk over the lost lights before they drift away. hunt: fell one champion. Meeting a goal closes the rift
// there and the enemies left fade. ambush has no goal: the whole swarm comes at once, from every side.
export const LAND_GOALS = {
  blossomMeadow: {
    lamps: {
      name: "Wake the Hive Lanterns",
      desc: "Stand by three lanterns among the hives until they glow. Then the swarm scatters.",
      color: 0xffc86a,
    },
    hold: {
      name: "Hold the Orchard",
      desc: "Keep the orchard until the evening bells ring out. The swarm keeps coming until they do.",
      secs: 40,
    },
    nests: {
      name: "Quiet the Angry Hives",
      desc: "Break three hives. Bees pour out until the last one falls.",
      type: "hiveBalloon",
    },
    gather: {
      name: "Catch the Lost Fireflies",
      desc: "Run down ten fireflies before they drift away.",
      color: 0xffd45a,
    },
    ambush: { name: "Ambush in the Clover", desc: "The whole swarm springs at once, from every side." },
    hunt: { name: "Meadow Champion", desc: "One huge creature and its pack. Fell it and the rest flee." },
  },
  snowRidge: {
    lamps: {
      name: "Light the Cairn Lamps",
      desc: "Stand by three cairn lamps on the ridge until they burn. Then the frost spirits flee.",
      color: 0x9fe0ff,
    },
    hold: {
      name: "Weather the Blizzard",
      desc: "Hold your ground until the blizzard blows itself out.",
      secs: 42,
    },
    nests: {
      name: "Shatter the Ice Spires",
      desc: "Break three spires. The frost keeps coming until the last one falls.",
      type: "crystalTower",
    },
    gather: {
      name: "Gather the Aurora Sparks",
      desc: "Run down ten sparks before the wind takes them.",
      color: 0x9fe0ff,
    },
    ambush: { name: "Whiteout Ambush", desc: "The whole pack charges out of the snow at once." },
    hunt: { name: "Ridge Champion", desc: "One huge creature and its pack. Fell it and the rest flee." },
  },
  mossBog: {
    lamps: {
      name: "Rekindle the Will-o'-Lamps",
      desc: "Stand by three will-o'-lamps until they glow green-gold. Then the bog goes quiet.",
      color: 0xc8f07a,
    },
    hold: {
      name: "Hold the Island",
      desc: "Stay alive on the island until the morning mist lifts.",
      secs: 44,
    },
    nests: {
      name: "Uproot the Mushroom Nests",
      desc: "Break three nests. The bog keeps crawling until the last one falls.",
      type: "mushroomNest",
    },
    gather: { name: "Follow the Will-o'-Wisps", desc: "Run down ten wisps before they sink away.", color: 0xc8f07a },
    ambush: { name: "Ambush in the Reeds", desc: "The whole bog rises around you at once." },
    hunt: { name: "Bog Champion", desc: "One huge creature and its pack. Fell it and the rest flee." },
  },
  emberHill: {
    lamps: {
      name: "Bank the Forge Braziers",
      desc: "Stand by three braziers until they burn steady. Then the forge spirits cool.",
      color: 0xff9a4a,
    },
    hold: {
      name: "Wait for the Lava to Cool",
      desc: "Hold out until the lava crusts over and the hill falls quiet.",
      secs: 44,
    },
    nests: {
      name: "Wreck the Ore Carts",
      desc: "Break three carts. The forge keeps sending help until the last one falls.",
      type: "mineCart",
    },
    gather: { name: "Save the Stray Sparks", desc: "Run down ten sparks before they burn out.", color: 0xffa24a },
    ambush: { name: "Ambush at the Forge", desc: "The whole forge crew rushes you at once." },
    hunt: { name: "Forge Champion", desc: "One huge creature and its pack. Fell it and the rest flee." },
  },
  sunDunes: {
    lamps: {
      name: "Light the Sundial Beacons",
      desc: "Stand by three glass beacons until they blaze. Then the dune raiders scatter.",
      color: 0xffe08a,
    },
    hold: {
      name: "Outlast the Sandstorm",
      desc: "Keep your footing until the sandstorm passes.",
      secs: 46,
    },
    nests: {
      name: "Crack the Sun Stones",
      desc: "Break three stones. The dunes keep stirring until the last one falls.",
      type: "healingStone",
    },
    gather: {
      name: "Gather the Sun Glass",
      desc: "Run down ten shards of light before the sand buries them.",
      color: 0xffe08a,
    },
    ambush: { name: "Ambush in the Sands", desc: "The whole raid bursts out of the sand at once." },
    hunt: { name: "Dune Champion", desc: "One huge creature and its pack. Fell it and the rest flee." },
  },
  starHall: {
    lamps: {
      name: "Relight the Star Lamps",
      desc: "Stand by three fallen star lamps until they shine. Then the rift-light retreats.",
      color: 0xc9b2ff,
    },
    hold: {
      name: "Hold the Hall",
      desc: "Hold the hall until the falling stars settle.",
      secs: 46,
    },
    nests: {
      name: "Break the Rift Orbs",
      desc: "Break three orbs. Rift-light keeps pouring until the last one falls.",
      type: "astralOrb",
    },
    gather: { name: "Gather the Fallen Stars", desc: "Run down ten stars before they fade.", color: 0xd8c2ff },
    ambush: { name: "Ambush Between Stars", desc: "The whole hall opens on you at once." },
    hunt: { name: "Hall Champion", desc: "One huge creature and its pack. Fell it and the rest flee." },
  },
};
export const NEST_COUNT = 3;
export const LIGHT_COUNT = 10; // lost lights to gather; LIGHTS_OUT of them float in the arena at a time
export const LIGHTS_OUT = 3;
export const LIGHT_SECS = 9; // how long one waits before it drifts to another place
export const LIGHT_RADIUS = 1.3;
export const LAMP_COUNT = 3;
export const LAMP_RADIUS = 1.9;
export const LAMP_SECS = 2.6;

// The Guardian choice after each Guardian is calmed. Rekindle: a gentle boon and the rift fades.
// Take its flame: a strong boon, but the rift grows, later lands get harsher, and the land stays dim.
export const GUARDIAN_CHOICES = {
  blossomStag: {
    kindle: {
      name: "Spring's Welcome",
      desc: "+15 max HP and heal fully. Lantern Sprites appear more often.",
      apply: (s) => (s.maxHp += 15),
    },
    take: { name: "Antler Crown", desc: "+14% weapon damage.", apply: (s) => (s.dmgMul *= 1.14) },
  },
  iceCrystal: {
    kindle: {
      name: "Frost Friend",
      desc: "Dash comes back 12% sooner.",
      apply: (s) => (s.dashCd = Math.max(0.8, s.dashCd * 0.88)),
    },
    take: {
      name: "Crystal Heart",
      desc: "+12% critical hit chance.",
      apply: (s) => (s.crit = Math.min(0.95, s.crit + 0.12)),
    },
  },
  mossQueen: {
    kindle: { name: "Queen's Blessing", desc: "Heal 0.8 HP every second.", apply: (s) => (s.regen += 0.8) },
    take: { name: "Spore Crown", desc: "+14% fire rate.", apply: (s) => (s.rateMul *= 1.14) },
  },
  emberKing: {
    kindle: {
      name: "Hearth Warmth",
      desc: "Take 8% less damage.",
      apply: (s) => (s.armor = Math.min(0.6, (s.armor || 0) + 0.08)),
    },
    take: { name: "Forge Fire", desc: "+16% weapon damage.", apply: (s) => (s.dmgMul *= 1.16) },
  },
  sandDragon: {
    kindle: {
      name: "Dragon's Dream",
      desc: "+10% move speed and shards come from farther away.",
      apply: (s) => {
        s.speed *= 1.1;
        s.magnet *= 1.3;
      },
    },
    take: {
      name: "Sunfire Scale",
      desc: "+25% critical damage and +8% fire rate.",
      apply: (s) => {
        s.critMul += 0.5;
        s.rateMul *= 1.08;
      },
    },
  },
  starHeart: {
    kindle: { name: "Close the Sky", desc: "Give the last flame back to the sky.", apply: () => {} },
    take: { name: "Keep the Star", desc: "Keep the Star Heart's light for yourself.", apply: () => {} },
  },
};

// Applies a journey's Guardian boons ("blossomStag:kindle", ...) to the computed stats (World.recomputeStats)
export function applyBoons(stats, boons) {
  if (!boons || !boons.length) return stats;
  for (const key of boons) {
    const [guardian, way] = key.split(":");
    GUARDIAN_CHOICES[guardian]?.[way]?.apply(stats);
  }
  stats.maxHp = Math.round(stats.maxHp);
  return stats;
}

// The rift: 0 is calm, 6 is torn wide. It starts at 1 and grows with every flame taken and every shrine wish, and
// fades with every lantern rekindled. Each level above the start makes enemies 6% tougher (and a calm rift 6% softer) and fills later maps with rift tears
// instead of quiet stops.
export const RIFT_START = 1;
export const RIFT_MAX = 6;
export const RIFT_HP = 0.06;
export const riftHpMul = (level) => 1 + RIFT_HP * Math.max(-RIFT_START, level);
export const RIFT_WORDS = ["Calm", "Quiet", "Restless", "Torn", "Raging", "Wild", "Wide open"];

// The three endings, chosen by how many of the five land Guardians were rekindled and what the Keeper does with
// the Star Heart. Each one is its own short tale; the Journal counts the endings found.
export const ENDINGS = {
  dawn: {
    name: "The Long Dawn",
    pages: [
      {
        id: "ending_dawn_1",
        art: "close",
        text: "You lift the last flame and give it back to the sky. One by one, every Guardian you spared sends its light along the tear to meet it.",
      },
      {
        id: "ending_dawn_2",
        art: "riftline",
        text: "The tear closes into a line of lanterns from one land to the next, and the Guardians keep them lit together: the Riftline.",
      },
      {
        id: "ending_dawn_3",
        art: "camp",
        text: "At the camp at the edge of the world, the Stag, the Queen and the Dragon come to sit by your fire. Nobody has to keep watch alone again.",
      },
    ],
  },
  lantern: {
    name: "The Line of Lanterns",
    pages: [
      {
        id: "ending_1",
        art: "close",
        text: "Lantern by lantern the tear knits shut, until all that is left of it is a line of little lights across the sky.",
      },
      {
        id: "ending_2",
        art: "riftline",
        text: "The six lands can see each other's lanterns now. People begin to call that line of light the Riftline.",
      },
      {
        id: "ending_3",
        art: "camp",
        text: "And the Keeper walks home to the camp at the edge of the world, where a warm fire has been waiting all along.",
      },
    ],
  },
  ember: {
    name: "The Ember Crown",
    pages: [
      {
        id: "ending_ember_1",
        art: "fall",
        text: "You close your hand around the Star Heart, and every flame you took burns together in your lantern, bright as a new sun.",
      },
      {
        id: "ending_ember_2",
        art: "keeper",
        text: "The tear seals behind you, but the lands stay dim and far apart. Their lanterns answer to only one Keeper now.",
      },
      {
        id: "ending_ember_3",
        art: "lands",
        text: "Somewhere, a Guardian without its flame watches the sky and waits for a Keeper who might bring it back.",
      },
    ],
  },
};

// Which ending: Close the Sky with every land Guardian rekindled is the Long Dawn; keeping the star after taking
// most flames is the Ember Crown; everything else is the Line of Lanterns.
export function endingFor(boons) {
  const ways = Object.fromEntries((boons || []).map((key) => key.split(":")));
  const land = Object.keys(ways).filter((g) => g !== "starHeart");
  const kindled = land.filter((g) => ways[g] === "kindle").length;
  const taken = land.filter((g) => ways[g] === "take").length;
  if (ways.starHeart === "kindle" && kindled >= 5) return "dawn";
  if (ways.starHeart === "take" && taken >= 3) return "ember";
  return "lantern";
}

// What a land's Guardian says when the Keeper meets it again on a later journey, after rekindling (or taking)
// its flame the last time. A Guardian whose flame was taken comes back 15% tougher; one that was rekindled lends
// the Keeper a full Fire Burst before the fight.
export const GUARDIAN_MEMORY = {
  blossomStag: {
    kindle:
      "The Blossom Stag lowers its crown in greeting. It remembers your kindness, and petals swirl into your lantern.",
    take: "The Blossom Stag's eyes burn with a grudge. It remembers the Keeper who took its flame.",
  },
  iceCrystal: {
    kindle: "The Ice Crystal chimes softly as you come near. It remembers you, and the cold feels gentler.",
    take: "The Ice Crystal splits the air with a shriek of frost. It remembers its stolen light.",
  },
  mossQueen: {
    kindle: "The Moss Queen hums an old lullaby. She remembers the Keeper who gave her lantern back.",
    take: "The Moss Queen's grove bristles with thorns. She has not forgotten what you took.",
  },
  emberKing: {
    kindle: "The Ember King raises his hammer in salute. Old friends meet again at the forge.",
    take: "The Ember King's forge roars white-hot. He remembers the flame you carried off.",
  },
  sandDragon: {
    kindle: "The Sand Dragon stirs and smiles in its sleep. It dreamed you would come back.",
    take: "The Sand Dragon wakes with a furious roar. It remembers the thief of its sunfire.",
  },
  starHeart: {
    kindle: "The Star Heart pulses warmly, as if it recognised the hand that gave it back to the sky.",
    take: "The Star Heart flares in alarm. It remembers being held too tightly.",
  },
};
export const GRUDGE_HP = 1.15;

// The Guardian page after the choice. Rekindled pages are data/story.js GUARDIAN_FALLEN; these are the taken ones.
export const GUARDIAN_TAKEN = {
  blossomStag:
    "You take the Stag's flame into your own lantern. The blossoms close, the windmill stops, and the meadow stays in shadow behind you.",
  iceCrystal:
    "You take the Crystal's cold fire for yourself. The ridge goes dark and silent, and the snow keeps falling.",
  mossQueen:
    "You take the Queen's green light. The fireflies scatter into the dark, and the bog sighs and sinks a little deeper.",
  emberKing:
    "You take the Ember King's fire. The forge goes cold, the hammers fall still, and your lantern burns fierce and hot.",
  sandDragon:
    "You take the Dragon's sunfire. The glass lantern on the dune stays dark, and the dunes drift on in the dusk.",
  starHeart: "You close your hand around the Star Heart.",
};

// A line on the map when the rift has grown, so the change shows where the Keeper is going
export const RIFT_ARRIVAL = [
  "",
  "",
  "",
  "Rift-light hangs thick over this land. Word of a Keeper who takes flames has run ahead of you.",
  "The rift tears wide over this land. Its creatures are restless, and fewer friends wait by the road.",
  "The sky here is torn almost open. Every path seems to lead through rift-light.",
  "The sky here is torn almost open. Every path seems to lead through rift-light.",
];
