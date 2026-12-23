// Record every significant player-facing change in the release's "What's New" entry.
// Keep each item to one short sentence. The newest entry must match the game version,
// and tests/core.test.mjs checks that the list stays at NEWS_KEEP entries.
export const NEWS_KEEP = 5;
export const WHATS_NEW = [
  {
    version: "7.0.0",
    title: "The camp and the road",
    items: [
      "The main menu is now the camp itself: walk out through the gate, take a weapon from the rack, light candles for a harder journey, and open every other page from the thing it belongs to.",
      "The Lantern Road has four new kinds of fight: ambushes, nests to break, champions to hunt and lost lights to catch, each told in the words of its land.",
      "Every stop on the map shows its danger and what it pays, such as a weapon craft, a health craft or a keepsake, so you can plan a route. Tap a later stop to read about it.",
      "Marks at the edge of the screen point to lanterns, nests and lights that are out of view.",
      "Fullscreen on phones is in Settings now, and comes back by itself on your next journey. The Guide's creature list has moved to the Bestiary shelf.",
    ],
  },
  {
    version: "6.3.0",
    title: "One storybook",
    items: [
      "Every page you stop to read is now the same storybook paper, with darker ink where words were faint, and messages no longer cover it.",
      "Nineteen new things to hide behind in the later lands, among them snowy pines, a supply sled, frog statues, an orrery, a brick forge, a market stall and a gate ruin.",
      "The Star Heart is now a beating golden heart, and the Moss Queen, Blink Blades, Star Spiders and Astral Orbs stand out from their lands. The camp has a real campfire and a cloth tent.",
      "Fight music changes as it goes: a second instrument answers the tune, and drums lead into each new part.",
      "The Ring Blade no longer gets weaker against a single enemy with more Extra Shots, and Hot Shot is only offered once you can set enemies alight.",
    ],
  },
  {
    version: "6.2.0",
    title: "One road, six lands",
    items: [
      "Every land is rebuilt on the same plan: calm ground, a Lantern Road from gate to gate, and a centrepiece of its own.",
      "Blossom Meadow has been redrawn with worn paths, a winding brook, a wooden bridge, flower beds and fuller blossom trees.",
      "Look for the frost star, the giant stump, the forge seal, the sun disc and the brass star in the other lands.",
      "The background sound is rebuilt in clean layers: one air, a few near objects, and one creature at a time.",
      "Fights are easier to hear: hits, deaths, enemy shots and reward chimes no longer pile up on each other.",
    ],
  },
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
];
