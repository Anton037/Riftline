// Record every significant player-facing change in the release's "What's New" entry.
// Keep each item to one short sentence. The newest entry must match the game version,
// and tests/core.test.mjs checks that the list stays at NEWS_KEEP entries.
export const NEWS_KEEP = 5;
export const WHATS_NEW = [
  {
    version: "8.0.0",
    title: "Sharp and tidy",
    items: [
      "Phones now draw smooth edges instead of jagged ones, and the ground, paper and wood in every land look sharper.",
      "Hats, wheels, wells, candles and creatures are rounder and have more detail, and the campfire burns with folded paper flames.",
      "Fights are easier to read: fewer and thinner rings, one badge per creature, softer burn marks and less smoke behind elites.",
      "Sand Scarabs are now blue and Sun Lancers white and teal, so both stand out from the sand.",
      "Craft cards are bigger on phones and show one number each. The land card is one short line, and the running clock is gone.",
    ],
  },
  {
    version: "7.1.0",
    title: "Clear at a glance",
    items: [
      "On Android the game now fills the whole screen from your first tap and turns sideways by itself. You can switch this off at the top of Settings.",
      "Every craft card says what it does in one plain sentence. The exact numbers are in the pause menu.",
      "Tap any stop on the map, or the rift sign above it, to read what it means. Only the cards below the map set off.",
      "Weapons on the rack carry price tags, and a dot marks the rack or the workbench when you can afford something there.",
      "After a journey you can go straight to spending your shards, and keepsakes explain themselves in the pause menu.",
    ],
  },
  {
    version: "7.0.0",
    title: "The camp and the road",
    items: [
      "The main menu is now the camp itself: walk out through the gate, take a weapon from the rack, light candles for a harder journey, and open every other page from the thing it belongs to.",
      "The Lantern Road has four new kinds of fight: ambushes, nests to break, champions to hunt and lost lights to catch, each told in the words of its land.",
      "Every stop on the map shows its danger and what it pays, such as a weapon craft, a health craft or a keepsake, so you can plan a route. Tap a later stop to read about it.",
      "Marks at the edge of the screen point to lanterns, nests and lights that are out of view.",
      "The Guide's creature list has moved to the Bestiary shelf.",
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
];
