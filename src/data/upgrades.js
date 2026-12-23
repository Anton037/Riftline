// Run upgrades, evolutions, and boss rewards.

const rarityNames = ["", "Common", "Rare", "Epic", "Legendary", "Master Craft", "Guardian"];
const rarityWeights = [0, 42, 32, 20, 3.5],
  bossRarityWeights = [0, 0, 42, 44, 9];

const upgradeList = [
  // Common (Rarity 1)
  { id: "dmg", name: "Stronger Shots", rarity: 1, max: 16, icon: "burst", desc: () => "+18% damage" },
  { id: "rate", name: "Faster Shots", rarity: 1, max: 12, icon: "rate", desc: () => "+15% fire rate" },
  { id: "hp", name: "More Health", rarity: 1, max: 14, icon: "shield", desc: () => "+25 max HP and mend 25 HP" },
  {
    id: "speed",
    name: "Fast Boots",
    rarity: 1,
    max: 6,
    icon: "wing",
    desc: () => "+10% move speed, -8% dash and Mirror Shield cooldown",
  },
  {
    id: "crit",
    name: "Sharp Aim",
    rarity: 1,
    max: 8,
    icon: "crosshair",
    desc: () => "+10% crit chance, +6% crit damage, +6% shot speed and range",
  },
  {
    id: "heal",
    name: "Healing Drink",
    rarity: 1,
    max: 99,
    icon: "heart",
    desc: () => "Restore 45% of max HP",
    repeat: true,
  },

  // Rare (Rarity 2)
  {
    id: "orbit",
    name: "Spinning Blades",
    rarity: 2,
    max: 4,
    icon: "orbit",
    desc: () => "+1 orbiting brass blade that slices enemies and intercepts shots",
  },
  {
    id: "shield",
    name: "Mirror Shield",
    rarity: 2,
    max: 3,
    icon: "shield",
    desc: (level) => "Block 1 hit every " + [12, 8, 5][Math.min(level, 2)] + " s (min 3.5 s cooldown)",
  },
  {
    id: "regen",
    name: "Slow Healing",
    rarity: 2,
    max: 5,
    icon: "heart",
    desc: (level) => `Restore ${(0.8 * (level + 1)).toFixed(1)} HP per second`,
  },
  {
    id: "iceShot",
    name: "Ice Shot",
    rarity: 2,
    max: 3,
    icon: "snow",
    desc: (level) => `${25 * (level + 1)}% chance to chill enemies (45% slow; 30% on Guardians)`,
  },
  {
    id: "shockDash",
    name: "Shock Dash",
    rarity: 2,
    max: 2,
    icon: "wing",
    desc: (level) => `Dashing through enemies jolts them for ${level ? 90 : 60} damage`,
  },
  {
    id: "extraBells",
    name: "Extra Bells",
    rarity: 2,
    max: 3,
    icon: "target",
    desc: () => "+1 Gravity Bell charge and 12% faster recharge",
  },
  {
    id: "wideBell",
    name: "Wide Bell",
    rarity: 2,
    max: 4,
    icon: "burst",
    desc: () => "Gravity Bell: +40% blast damage, +15% pull and blast radius",
  },
  {
    id: "seeker",
    name: "Seeking Shots",
    rarity: 2,
    max: 2,
    icon: "crosshair",
    desc: () => "Shots gently curve toward nearby enemies",
  },
  {
    id: "shieldPulse",
    name: "Shield Pulse",
    rarity: 2,
    max: 2,
    icon: "shield",
    desc: (level) =>
      `Blocking a hit, taking HP damage, or grazing a shot with dash emits a ${level ? 4.2 : 3.5} m pulse (${level ? 85 : 55} damage) that clears enemy shots`,
  },
  {
    id: "closeShot",
    name: "Close Shot",
    rarity: 2,
    max: 3,
    icon: "shield",
    desc: (level, count = level + 1) =>
      `Deal +${16 * count}% damage to enemies within 5.5 m and take -${12 * count}% contact damage`,
  },

  // Epic (Rarity 3)
  {
    id: "fireWave",
    name: "Fire Wave",
    rarity: 3,
    max: 3,
    icon: "burst",
    desc: (level, count = level + 1) =>
      `Every 200 base weapon damage unleashes a 5.5 m ember cone (${50 + 20 * count} damage + knockback)`,
  },
  {
    id: "blastShot",
    name: "Blast Shot",
    rarity: 3,
    max: 5,
    icon: "burst",
    desc: (level) => `Hits burst for ${30 + 10 * level}% splash damage around the target`,
  },
  {
    id: "burningShot",
    name: "Burning Shots",
    rarity: 3,
    max: 3,
    icon: "fireBellows",
    desc: (level, count = level + 1) =>
      `Hits ignite enemies for ${15 + 12 * count}% damage/s over 3 s (stacks up to 5 times)`,
  },
  {
    id: "healingDrops",
    name: "Healing Drops",
    rarity: 3,
    max: 4,
    icon: "heart",
    desc: (level, count = level + 1) =>
      `Defeating enemies has a ${10 + 6 * count}% chance to mend ${4 + count} HP (every 25th Guardian hit drops a mend orb)`,
  },
  {
    id: "backShot",
    name: "Back Shot",
    rarity: 3,
    max: 2,
    icon: "fan",
    desc: (level) =>
      (level === 0 ? "Fire extra shots backward" : "Fire extra shots backward and to both sides") +
      " at 75% damage (scales with Extra Shots)",
  },
  {
    id: "extraCharge",
    name: "Extra Charge",
    rarity: 3,
    max: 4,
    icon: "star",
    desc: (level) => `Fire Burst charges 30% faster, +${level < 2 ? 25 : 10}% radius, and each kill adds 1% charge`,
  },
  {
    id: "fireBell",
    name: "Fire Bell",
    rarity: 3,
    max: 1,
    icon: "fireBellows",
    desc: () =>
      "Gravity Bell tugs Guardians (35%), marks pulled enemies for +25% damage taken (3.5 s), and leaves a 4 s ember pool",
  },
  {
    id: "hunter",
    name: "Heavy Hunter",
    rarity: 3,
    max: 3,
    icon: "target",
    desc: (level, count = level + 1) =>
      `+${5 + 15 * count}% damage against elites, champions, Guardians, and enemies below 35% HP (2\u00d7 to shields)`,
  },
  {
    id: "echo",
    name: "Echo Shot",
    rarity: 3,
    max: 2,
    icon: "rate",
    desc: (level) =>
      level === 0
        ? "Every 4th attack rings a second echo volley 0.10 s later at 80% damage"
        : "Every 3rd attack rings a second echo volley 0.10 s later at 95% damage",
  },
  {
    id: "acidCoat",
    name: "Acid Coat",
    rarity: 3,
    max: 2,
    icon: "mossHelpers",
    desc: (level, count = level + 1) =>
      `${count === 1 ? 35 : 60}% of hits (100% on blasts) glaze enemies for 3.5 s (+${count === 1 ? 20 : 35}% damage taken, +${count === 1 ? 12 : 20}% on Guardians)`,
  },
  {
    id: "dashBoost",
    name: "Dash Boost",
    rarity: 3,
    max: 2,
    icon: "dash",
    desc: (level, count = level + 1) =>
      `For 1.5 s after dashing, your weapon shots deal +${count === 1 ? 30 : 50}% damage`,
  },
  {
    id: "bellWave",
    name: "Bell Wave",
    rarity: 3,
    max: 2,
    icon: "star",
    desc: (level) =>
      `Combos linger ${level ? 1 : 0.5} s longer. Every ${level ? 12 : 15} combo kills (or 18th Guardian hit) rings a ${level ? 4.2 : 3.6} m blast (${level ? 120 : 85} damage)`,
  },
  {
    id: "superCrit",
    name: "Big Crits",
    rarity: 3,
    max: 2,
    icon: "crosshair",
    desc: (level, count = level + 1) =>
      `+10% crit chance. Critical hits have a ${40 * count}% chance (+crit chance above 60%) to Super-Crit for 3.0\u00d7 damage and cleave a nearby enemy`,
  },
  {
    id: "momentum",
    name: "Growing Shots",
    rarity: 3,
    max: 2,
    icon: "pierce",
    desc: (level, count = level + 1) =>
      `The first four pierces or ricochets each give that shot +${count === 1 ? 22 : 38}% damage and +15% size`,
  },
  {
    id: "hotShot",
    name: "Hot Shot",
    rarity: 3,
    max: 2,
    icon: "fireBellows",
    desc: (level, count = level + 1) =>
      `Hitting a burning enemy deals +${count === 1 ? 18 : 32}% bonus damage and pops 0.35 s of its burn immediately`,
  },
  {
    id: "bellBoost",
    name: "Bell Boost",
    rarity: 3,
    max: 2,
    icon: "target",
    desc: (level, count = level + 1) =>
      `Enemies inside Gravity Bell take +${count === 1 ? 25 : 45}% damage; each kill inside refunds 10% cooldown`,
  },

  {
    id: "timeDash",
    name: "Time Dash",
    rarity: 3,
    max: 1,
    icon: "clock",
    desc: () => "Dashing slows enemies and enemy shots by 45% for 1.1 s (4.0 s cooldown)",
  },

  // Legendary (Rarity 4): everything that multiplies how many enemies a shot reaches lives here
  {
    id: "extraShots",
    name: "Extra Shots",
    rarity: 4,
    max: 2,
    icon: "fan",
    desc: () => "+1 shot per volley (+2 pellets with the Brass Shotgun)",
  },
  {
    id: "pierce",
    name: "Piercing Shots",
    rarity: 4,
    max: 2,
    icon: "pierce",
    desc: () => "Shots pierce +2 enemies",
  },
  {
    id: "bounceShot",
    name: "Bouncing Shots",
    rarity: 4,
    max: 2,
    icon: "bounce",
    desc: () => "Shots ricochet to +1 nearby enemy",
  },
  {
    id: "sparkChain",
    name: "Spark Chain",
    rarity: 4,
    max: 2,
    icon: "bolt",
    desc: (level, count = level + 1) =>
      `${20 + 20 * count}% chance for hits to arc lightning to ${1 + count} enemies (+1 jump on Spark Wand)`,
  },
  {
    id: "helperWisps",
    name: "Helper Wisps",
    rarity: 4,
    max: 2,
    icon: "dartSprite",
    desc: (level) =>
      level === 0 ? "2 guiding wisps orbit beside you and fire at enemies" : "+1 guiding wisp and +35% wisp fire rate",
  },
  {
    id: "killStreak",
    name: "Quick Streak",
    rarity: 4,
    max: 1,
    icon: "rate",
    desc: () => "Each kill (or every 10th Guardian hit) grants +5% fire rate for 4 s (stacks up to 50%)",
  },
  {
    id: "largeShots",
    name: "Large Shots",
    rarity: 4,
    max: 1,
    icon: "burst",
    desc: () => "+60% shot size, +45% damage, -12% fire rate",
  },

  // Masterworks / Evolutions (Rarity 5)
  {
    id: "halo",
    name: "Golden Halo",
    rarity: 5,
    max: 1,
    icon: "orbit",
    evo: { orbit: 2, shield: 1 },
    desc: () => "Spinning Blades grow wider, larger, and deal 2\u00d7 damage. Mirror Shield recharges 30% faster.",
  },
  {
    id: "fireflyShots",
    name: "Firefly Shots",
    rarity: 5,
    max: 1,
    icon: "burst",
    evo: { blastShot: 2, seeker: 1 },
    desc: () => "Blast Shot bursts scatter 2 seeking ember bomblets that burst in a 1.5 m area (38% damage).",
  },
  {
    id: "storm",
    name: "Spark Storm",
    rarity: 5,
    max: 1,
    icon: "bolt",
    evo: { sparkChain: 1, rate: 2 },
    desc: () => "+30% lightning chance. Spark Chain arcs leap to 4 enemies.",
  },
  {
    id: "wildfire",
    name: "Wildfire",
    rarity: 5,
    max: 1,
    icon: "fireBellows",
    evo: { burningShot: 2, dmg: 1 },
    desc: () =>
      "Burning enemies take +20% damage and burst on death. The burst spreads embers and adds 25% of the enemy's max HP to 30 base damage, up to a cap of 140 scaled by your damage bonus.",
  },
  {
    id: "ghostDash",
    name: "Ghost Dash",
    rarity: 5,
    max: 1,
    icon: "wing",
    evo: { shockDash: 1, speed: 2 },
    desc: () => "+1 Dash Charge (2 max), -35% dash cooldown, and dashing leaves a crackling trail (65 DPS, 45% slow).",
  },
  {
    id: "wispSwarm",
    name: "Wisp Swarm",
    rarity: 5,
    max: 1,
    icon: "dartSprite",
    evo: { helperWisps: 1, rate: 2 },
    desc: () => "+1 guiding wisp, and all wisps fire a 3-bolt fan.",
  },
  {
    id: "fireWell",
    name: "Fire Well",
    rarity: 5,
    max: 1,
    icon: "collapse",
    evo: { extraBells: 1, wideBell: 2 },
    desc: () =>
      "Gravity Bell pulls 40% wider and fires 8 weapon bolts outward on collapse. Fire Burst drops a free Gravity Bell.",
  },
  {
    id: "frostShatter",
    name: "Glacier Break",
    rarity: 5,
    max: 1,
    icon: "snow",
    evo: { iceShot: 2, crit: 2 },
    desc: () =>
      "Chilled enemies take +25% crit damage and shatter on death into a 2.8 m frost shockwave that chills nearby foes.",
  },
  {
    id: "starEcho",
    name: "Astral Chorus",
    rarity: 5,
    max: 1,
    icon: "star",
    evo: { echo: 1, superCrit: 1 },
    desc: () =>
      "Echo volleys gain +25% crit chance; every Super-Crit adds 4% Fire Burst charge and refunds 0.5 s of Gravity Bell cooldown.",
  },
  {
    id: "venomNova",
    name: "Blight Bloom",
    rarity: 5,
    max: 1,
    icon: "mossHelpers",
    evo: { acidCoat: 1, healingDrops: 2 },
    desc: () => "Glazed enemies burst on death to glaze foes within 3.2 m, and Healing Drops restore 2\u00d7 HP.",
  },
  {
    id: "sunGun",
    name: "Sun Gun",
    rarity: 5,
    max: 1,
    icon: "rate",
    weapon: "lanternGun",
    evo: { rate: 2, extraShots: 1 },
    desc: () => "Every 4th shot is a solar bolt: 2.4\u00d7 damage, +2 pierce, and a 1.8 m burst on hit.",
  },
  {
    id: "stormShotgun",
    name: "Storm Shotgun",
    rarity: 5,
    max: 1,
    icon: "fan",
    weapon: "brassShotgun",
    evo: { extraShots: 1, dmg: 2 },
    desc: () => "+2 brass shot per volley, and every pellet ricochets once.",
  },
  {
    id: "stormWand",
    name: "Storm Wand",
    rarity: 5,
    max: 1,
    icon: "bolt",
    weapon: "sparkWand",
    evo: { rate: 1, crit: 2 },
    desc: () =>
      "Arcs leap to 4 enemies (82% damage kept); unused jumps strike the primary target again for 45% damage each.",
  },
  {
    id: "starLance",
    name: "Bright Spear",
    rarity: 5,
    max: 1,
    icon: "pierce",
    weapon: "starSpear",
    evo: { crit: 2, dmg: 1 },
    desc: () =>
      "Lances pass through cover, pierce all enemies, gain +22% damage per target pierced, and deal +30% crit damage to Guardians.",
  },
  {
    id: "wideBlast",
    name: "Wide Blast",
    rarity: 5,
    max: 1,
    icon: "burst",
    weapon: "emberLauncher",
    evo: { blastShot: 1, dmg: 2 },
    desc: () => "Ember Launcher blasts are 35% wider and ignite every enemy caught in the burst.",
  },
  {
    id: "twinRings",
    name: "Twin Rings",
    rarity: 5,
    max: 1,
    icon: "orbit",
    weapon: "ringBlade",
    evo: { rate: 2, crit: 1 },
    desc: () => "Ring Blades are 40% larger, deal 35% more damage, and curve toward enemies.",
  },
  {
    id: "dragon",
    name: "Dragon Fire",
    rarity: 5,
    max: 1,
    icon: "fireBellows",
    weapon: "fireBellows",
    evo: { burningShot: 1, dmg: 2 },
    desc: () => "Hearth plumes reach 30% farther and burn twice as fiercely.",
  },

  // Boss Rewards (Rarity 6)
  {
    id: "brambleSnare",
    name: "Bramble Snare",
    rarity: 6,
    max: 1,
    boss: "blossomStag",
    icon: "brambleSnare",
    desc: () =>
      "Every 7 s a 3.4 m ring of brambles springs up around the largest pack (50 DPS for 3 s), binding enemies and slowing Guardians by 30%",
  },
  {
    id: "iceShards",
    name: "Ice Shards",
    rarity: 6,
    max: 1,
    boss: "iceCrystal",
    icon: "snow",
    desc: () =>
      "Felled enemies (and every 15th Guardian hit) burst into 5 frost splinters (22 damage, hit up to 2 enemies each, 1.8 s chill)",
  },
  {
    id: "mossHelpers",
    name: "Moss Helpers",
    rarity: 6,
    max: 1,
    boss: "mossQueen",
    icon: "mossHelpers",
    desc: () =>
      "Every 6 kills (or 18th Guardian hit) spawns a seeking spore (up to 5) that bursts for 75 damage and glazes enemies for 3.5 s",
  },
  {
    id: "collapse",
    name: "Star Pull",
    rarity: 6,
    max: 1,
    boss: "starHeart",
    icon: "collapse",
    desc: () => "Your Fire Burst pulls enemies across the whole arena, then bursts 50% stronger",
  },
  {
    id: "forgeGift",
    name: "Forge Gift",
    rarity: 6,
    max: 1,
    boss: "emberKing",
    icon: "forgeGift",
    desc: () =>
      "Every 14 kills (or 20th Guardian hit) drops a molten ingot: 80 blast damage, +35% fire rate & damage for 4 s, 18 shards, and 12 HP",
  },
  {
    id: "dragonFang",
    name: "Dragon Fang",
    rarity: 6,
    max: 1,
    boss: "sandDragon",
    icon: "shard",
    desc: () => "Every 10 kills (or 16th Guardian hit) fires 6 sunglass fangs (34 damage, hit up to 2 enemies each)",
  },
];

// What a craft does in one plain sentence, for the cards: read in a second, with nothing to look up. The exact figures
// (desc) stand below it in the pause menu and the Guide. A craft without a line here has a desc that is plain enough.
const CRAFT_LINES = {
  orbit: "A blade circles you, cuts enemies and stops their shots. +1 blade.",
  shield: (level) => `Blocks one hit for you every ${[12, 8, 5][Math.min(level, 2)]} seconds.`,
  iceShot: (level) => `Shots have a ${25 * (level + 1)}% chance to slow enemies down.`,
  shockDash: (level) => `Dash through enemies to deal ${level ? 90 : 60} damage.`,
  extraBells: "Carry one more Gravity Bell, and it recharges sooner.",
  wideBell: "The Gravity Bell pulls from farther away and hits 40% harder.",
  seeker: "Your shots curve towards enemies.",
  shieldPulse: "When you are hit or block, a pulse hurts enemies around you and clears their shots.",
  closeShot: (level) => `+${16 * (level + 1)}% damage to enemies close to you, and their touch hurts less.`,
  fireWave: "As you deal damage, waves of fire burst out ahead of you.",
  blastShot: (level) => `Hits explode and deal ${30 + 10 * level}% of the damage to enemies around.`,
  burningShot: "Shots set enemies on fire. More hits burn hotter.",
  healingDrops: (level) => `Defeated enemies have a ${16 + 6 * level}% chance to heal you for ${5 + level} HP.`,
  backShot: (level) => (level ? "You also shoot backwards and to both sides." : "You also shoot backwards."),
  extraCharge: "Fire Burst charges 30% faster and reaches farther.",
  fireBell: "The Gravity Bell leaves fire behind, and enemies it pulls take 25% more damage.",
  hunter: (level) => `+${20 + 15 * level}% damage to Guardians, champions, elites and badly hurt enemies.`,
  echo: (level) => `Every ${level ? "3rd" : "4th"} attack fires twice.`,
  acidCoat: (level) => `${level ? 60 : 35}% of hits coat an enemy in acid: it takes ${level ? 35 : 20}% more damage.`,
  dashBoost: (level) => `Just after a dash your shots deal ${level ? 50 : 30}% more damage.`,
  bellWave: (level) =>
    level ? "The combo blasts come more often and hit harder." : "Every 15 kills in a row set off a blast around you.",
  superCrit: (level) => `+10% crit chance, and ${level ? 80 : 40}% of critical hits deal triple damage.`,
  momentum: "Shots grow stronger with each enemy they pass through or bounce off.",
  hotShot: (level) => `+${level ? 32 : 18}% damage to burning enemies.`,
  bellBoost: (level) => `Enemies caught by the Gravity Bell take ${level ? 45 : 25}% more damage.`,
  timeDash: "A dash slows enemies and their shots for a moment.",
  pierce: "Shots fly on through 2 more enemies.",
  bounceShot: "Shots bounce on to one more enemy.",
  sparkChain: (level) => `${40 + 20 * level}% of hits send lightning on to ${2 + level} more enemies.`,
  helperWisps: (level) =>
    level ? "One more wisp, and all of them shoot faster." : "Two wisps fly beside you and shoot at enemies.",
  killStreak: "Every kill makes you shoot faster for a few seconds.",
  largeShots: "Bigger shots with 45% more damage, fired a little slower.",
  halo: "Your Spinning Blades grow, deal double damage, and Mirror Shield returns sooner.",
  fireflyShots: "Every Blast Shot explosion throws out 2 embers that seek enemies.",
  storm: "Spark Chain strikes more often and leaps to 4 enemies.",
  wildfire: "Burning enemies take 20% more damage and explode when defeated, which spreads the fire.",
  ghostDash: "One more dash, ready much sooner, and it leaves a trail that hurts and slows enemies.",
  wispSwarm: "One more wisp, and every wisp fires 3 shots at once.",
  fireWell: "The Gravity Bell pulls wider and fires 8 shots as it bursts. Fire Burst drops a free bell.",
  frostShatter: "Slowed enemies take harder critical hits and shatter into frost when defeated.",
  starEcho: "Echo shots land more critical hits, and triple hits charge your Fire Burst and bell.",
  venomNova: "Acid-coated enemies burst and coat others, and Healing Drops heal twice as much.",
  sunGun: "Every 4th shot is a sunbolt: more than double damage, and it explodes.",
  stormShotgun: "2 more pellets per shot, and every pellet bounces once.",
  stormWand: "Lightning leaps to 4 enemies. With fewer around, it strikes the first one again.",
  starLance: "Spears pass through cover and every enemy, and grow stronger with each one.",
  wideBlast: "Explosions are 35% wider and set everything in them on fire.",
  twinRings: "Rings are 40% bigger, hit 35% harder and curve towards enemies.",
  dragon: "The flames reach 30% farther and burn twice as hot.",
  brambleSnare: "Every 7 seconds brambles grab the biggest group of enemies, hold it and hurt it.",
  iceShards: "Defeated enemies burst into ice splinters that hurt and slow others.",
  mossHelpers: "Every 6 kills a spore flies out, seeks an enemy and bursts.",
  collapse: "Fire Burst first pulls in enemies from everywhere, then bursts 50% stronger.",
  forgeGift: "Every 14 kills a hot ingot drops: it explodes, heals you, pays shards and speeds you up.",
  dragonFang: "Every 10 kills you throw 6 glass fangs at enemies.",
};
const craftLine = (upgrade, level = 0) => {
  const line = CRAFT_LINES[upgrade.id];
  return typeof line === "function" ? line(level) : line || upgrade.desc(level);
};

const upgradesById = Object.fromEntries(upgradeList.map((upgrade) => [upgrade.id, upgrade]));

// Which family a craft belongs to, for the crafts a stop on the map promises (data/road.js STOP_REWARDS)
const WARD_CRAFTS = ["hp", "heal", "shield", "regen", "shieldPulse", "healingDrops"],
  ARTS_CRAFTS = [
    "speed",
    "orbit",
    "shockDash",
    "extraBells",
    "wideBell",
    "extraCharge",
    "fireBell",
    "dashBoost",
    "bellWave",
    "bellBoost",
    "timeDash",
    "helperWisps",
  ];
const craftFamily = (id) => (WARD_CRAFTS.includes(id) ? "ward" : ARTS_CRAFTS.includes(id) ? "arts" : "arms");

export { craftFamily, craftLine, rarityWeights, bossRarityWeights, upgradeList, rarityNames, upgradesById };
