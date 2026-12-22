// Record every significant player-facing change in the release's "What's New" entry.
// Keep each item to one short sentence. The newest entry must match the game version,
// and tests/core.test.mjs checks that the list stays at NEWS_KEEP entries.
export const NEWS_KEEP = 5;
export const WHATS_NEW = [
  {
    version: "6.1.0",
    title: "Creatures with character",
    items: [
      "Twenty creatures have new bodies that match their names: a real boar, a mole in a miner's helmet, a penguin on skates, a snow bear, a sheet ghost and many more, each easy to pick out from the ground it walks on.",
      "The Ember King is now a crowned furnace giant, the Sand Dragon a teal-scaled dragon, and the Blossom Stag, Ice Crystal and Star Heart have faces.",
      "Attack warnings you can trust: Star Ghosts pause before they rush, throwers gather a glint before they shoot, and warning lanes now fill in step with the attack.",
      "The Ring Blade is larger in flight and turns gold on its stronger way back, and the Spark Wand's chain shines brighter.",
      "Tidier screens: clearer numbers, a Guardian name card that fits on phones, no labels over the title, and lantern goals spread wider across the land.",
    ],
  },
  {
    version: "6.0.0",
    title: "The Lantern Road",
    items: [
      "Each land is now a branching storybook map: pick your next stop among fights, lantern goals, hold-the-line stands, visitors and rift-touched battles.",
      "Light three lanterns or hold out against the tide in land-specific goal fights, with bigger rewards for the harder road.",
      "After each Guardian falls, choose: rekindle its flame or take its power. The rift grows or calms with your choices and the lands remember them.",
      "Three endings, hidden shrines, treasure caches and mystery stops unlock over many journeys; the storybook keeps every ending you find.",
      "Rift-touched lands glow violet with drifting motes, and the road ahead adapts to the Guardians you calmed.",
    ],
  },
  {
    version: "5.19.0",
    title: "The Keeper's tale",
    items: [
      "Riftline now tells its story: a storybook prologue, a page for each fallen Guardian with a map of the road ahead, and a real ending with credits.",
      "The Roadside Forge is gone. Instead, once per area a tinker's cart, a wishing shrine or a lantern sprite may wait by the road with keepsakes, rest or a spark.",
      "Twelve keepsakes, two from each land, give lasting bonuses for the run; shrine wishes always come at a price.",
      "The home screen is now Lantern Camp: a campfire, tent, weapon rack and bench, with glowing labels that open the Workshop, Journal, News and the new 3D Bestiary.",
      "Glowing lanterns, braziers and crystals in the arenas now truly light the Keeper and enemies passing by, and ease off on devices that need the speed.",
    ],
  },
  {
    version: "5.18.0",
    title: "Welcome to Blossom Meadow",
    items: [
      "Storm Court is gone: the journey now begins in Blossom Meadow, a sunny spring orchard of blossom trees, beehives, hay bales and a stone well.",
      "Meet the meadow folk: Bumblebees, Hedgehogs, walking Snapdragons, Acorn Lobbers and Hive Balloons, plus golden Pollen-dusted elites.",
      "The Guardian is now the Blossom Stag, Keeper of the Spring Orchard, with flowering antlers, petal rings and lashing bramble rows.",
      "A windmill, an apiary, a babbling brook and a swing in the grove dress the edges; breezes carry petals and bees potter round the trees.",
      "New music for the meadow and its Guardian, with songbirds, bees and a spring shower in the soundscape; your old Storm Court records carry over.",
    ],
  },
  {
    version: "5.17.0",
    title: "A world that answers",
    items: [
      "Objects sound from where they stand: beehives hum, braziers burn, lava bubbles, bog pools lap, glass spires whistle and the orrery ticks.",
      "Stepping into a bog pool splashes, wading sloshes and you drip a little as you climb out; skates hiss on ice and cinder crust crackles underfoot.",
      "Shots that hit cover sound like what they hit and knock off sparks, shards, chips, embers or puffs; blasts in a pool throw water.",
      "Bees potter round the blossom trees and hives, and a frog stops croaking when you come near.",
      "A cleared wave no longer cuts the music: it rings out while the biome answers with its own soft cadence, and pausing or leaving fades gently.",
    ],
  },
];
