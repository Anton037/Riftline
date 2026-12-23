// Wave planning: strictly per-biome spawn plans and upgrade offers.

import { enemyDefs, spawnWeights, heavyEnemies } from "../data/enemies.js";
import { clamp, weightedPick } from "./util.js";
import { weaponDefs } from "../data/weapons.js";
import { rarityWeights, bossRarityWeights, upgradeList, craftFamily } from "../data/upgrades.js";
import { RL_BIOME_INFO, WAVES_PER_BIOME, RUN_WAVES } from "../data/biomes.js";

// Cards that do nothing for the active weapon are excluded from offers.
function deadForWeapon(id, weapon, owned) {
  // Growing Shots only grows on pierces and ricochets
  if (id === "momentum" && !(weaponDefs[weapon]?.pierce > 0) && !owned.pierce && !owned.bounceShot) return true;
  // Hot Shot only helps against burning enemies
  if (id === "hotShot" && !weaponDefs[weapon]?.burn && !owned.burningShot && !owned.fireBell) return true;
  if (weapon === "ringBlade") return id === "bounceShot" || id === "pierce";
  if (weapon === "starSpear") return id === "pierce" && (owned.starLance || 0) > 0;
  return false;
}

// Dampened rarity pool weighting so larger Rare/Epic pools never dilute individual card weights below Legendaries.
function rollUpgradeOffer(
  rng,
  owned,
  wave,
  hpFrac,
  count,
  boss,
  exclude = [],
  weapon = null,
  banned = [],
  family = null,
) {
  const pool = upgradeList.filter(
      (upgrade) =>
        !(
          upgrade.evo ||
          banned.includes(upgrade.id) ||
          upgrade.boss ||
          deadForWeapon(upgrade.id, weapon, owned) ||
          (owned[upgrade.id] || 0) >= upgrade.max ||
          (upgrade.id === "heal" && hpFrac > 0.7) ||
          (boss && upgrade.rarity < 2)
        ),
    ),
    weightOf = (upgrade) => {
      let weight = (boss ? bossRarityWeights : rarityWeights)[upgrade.rarity] || 1;
      if (!boss) {
        const wScaled = Math.min(wave, 42);
        if (upgrade.rarity === 3) weight += wScaled * 0.22;
        if (upgrade.rarity === 4) weight += wScaled * 0.09 + Math.max(0, wScaled - 20) * 0.06;
      }
      if (upgrade.id === "heal") {
        weight *= hpFrac < 0.35 ? 3 : 1.2;
      }
      if (exclude.includes(upgrade.id)) {
        weight *= 0.05;
      }
      // A promised family fills the choice first; other crafts only step in once the family has nothing left
      if (family && craftFamily(upgrade.id) === family) weight *= 1e6;
      // Square-root pool-size dampening prevents large Rare/Epic pools from dropping below Legendary per-card weight
      return weight / Math.sqrt(Math.max(1, countRarity(pool, upgrade.rarity)));
    },
    picks = [],
    evos = upgradeList.filter(
      (upgrade) =>
        upgrade.evo &&
        !owned[upgrade.id] &&
        !banned.includes(upgrade.id) &&
        (!upgrade.weapon || upgrade.weapon === weapon) &&
        Object.entries(upgrade.evo).every(([id, need]) => (owned[id] || 0) >= need),
    );
  if (evos.length) {
    const weights = evos.map((upgrade) => (upgrade.weapon ? 3 : 1) * (exclude.includes(upgrade.id) ? 0.05 : 1));
    picks.push(weightedPick(rng, evos, weights).id);
  }
  const left = pool.slice();
  for (; picks.length < count && left.length;) {
    let total = 0;
    for (const upgrade of left) total += weightOf(upgrade);
    let roll = rng.next() * total,
      pick = left[left.length - 1];
    for (const upgrade of left) {
      roll -= weightOf(upgrade);
      if (roll <= 0) {
        pick = upgrade;
        break;
      }
    }
    picks.push(pick.id);
    left.splice(left.indexOf(pick), 1);
  }
  // Never offer only Common cards: upgrade the last slot to Rare or higher
  if (!boss && picks.length > 1 && picks.every((id) => upgradeList.find((upgrade) => upgrade.id === id).rarity < 2)) {
    const better = left.filter((upgrade) => upgrade.rarity >= 2);
    let total = 0;
    for (const upgrade of better) total += weightOf(upgrade);
    if (better.length) {
      let roll = rng.next() * total,
        pick = better[better.length - 1];
      for (const upgrade of better) {
        roll -= weightOf(upgrade);
        if (roll <= 0) {
          pick = upgrade;
          break;
        }
      }
      picks[picks.length - 1] = pick.id;
    }
  }
  return picks;
}

function countRarity(list, rarity) {
  let count = 0;
  for (const upgrade of list) {
    if (upgrade.rarity === rarity) count++;
  }
  return count;
}

function waveBudget(wave, tm) {
  const w = Math.max(1, wave);
  const scaled = 1 + (Math.min(w, 18) - 1) * 0.54 + Math.max(0, w - 18) * 0.36;
  return (16 + 7.8 * scaled + 0.14 * scaled * scaled) * tm.budget;
}

function rlBiomeStart(wave) {
  return Math.floor((Math.max(1, wave) - 1) / WAVES_PER_BIOME) * WAVES_PER_BIOME + 1;
}

function rlBiomeLocalWave(wave) {
  return ((Math.max(1, wave) - 1) % WAVES_PER_BIOME) + 1;
}

function rlEnemyFrom(type, biome, wave) {
  const def = enemyDefs[type];
  const info = RL_BIOME_INFO[biome];
  if (!def || !info || !info.enemies.includes(type)) return 999;
  const start = rlBiomeStart(wave);
  if (wave > RUN_WAVES) return start;
  return start + Math.max(0, (def.localFrom || 1) - 1);
}

let RL_BIOME_CUR = "blossomMeadow";
function set_RL_BIOME_CUR(biomeId) {
  return (RL_BIOME_CUR = biomeId || "blossomMeadow");
}

function planWave(rng, wave, tm, boss, biomeId = null) {
  const activeBiome = biomeId || RL_BIOME_CUR || "blossomMeadow";
  const info = RL_BIOME_INFO[activeBiome] || RL_BIOME_INFO.blossomMeadow;
  const mix = info.mix || {};
  const localWave = wave > RUN_WAVES ? WAVES_PER_BIOME : rlBiomeLocalWave(wave);
  const bossTier = Math.max(0, Math.floor(wave / WAVES_PER_BIOME) - 1);
  let budget = waveBudget(wave, tm) * (boss ? 0.18 + 0.025 * Math.min(6, bossTier) : 1);
  const types = info.enemies.filter(
    (type) => enemyDefs[type] && (enemyDefs[type].localFrom || 1) <= localWave && (!boss || !heavyEnemies[type]),
  );
  // Bound total headcount so Waves 25–42 stay crisp & tactical instead of turning into 200-bug cleanup swarms.
  const maxSpawns = boss
    ? 22
    : Math.min(
        92,
        Math.round(
          (22 + Math.min(wave, RUN_WAVES) * 1.15 + Math.max(0, wave - RUN_WAVES) * 0.45) * clamp(tm.budget, 0.85, 1.35),
        ),
      );
  const swarmerCap = Math.max(12, Math.round(maxSpawns * 0.5));
  const caps = {
      smallBug: swarmerCap,
      bumbleBee: swarmerCap,
      mushroomNest: 1 + Math.floor(wave / 9),
      ironGolem: 2 + Math.floor(wave / 6),
      longshot: 2 + Math.floor(wave / 5),
      sporePod: 4 + Math.floor(wave / 4),
      shieldGuard: 2 + Math.floor(wave / 7),
      acornLobber: 2 + Math.floor(wave / 7),
      blinkBlade: 6 + Math.floor(wave / 3),
      mossHealer: 1 + Math.floor(wave / 10),
      bogHopper: 3 + Math.floor(wave / 5),
      watchTower: 1 + Math.floor(wave / 9),
      wildBoar: 2 + Math.floor(wave / 7),
      mineCart: 2 + Math.floor(wave / 9),
      bombMaker: 2 + Math.floor(wave / 8),
      starGhost: 3 + Math.floor(wave / 7),
      crystalTower: 1 + Math.floor(wave / 10),
      hiveBalloon: 1 + Math.floor(wave / 11),
      dartSprite: 6 + Math.floor(wave / 3),
      burrowMole: 2 + Math.floor(wave / 9),
      healingStone: 1 + Math.floor(wave / 12),
      starSpider: 3 + Math.floor(wave / 7),
      astralOrb: 2 + Math.floor(wave / 8),
    },
    counts = {},
    spawns = [],
    eliteChance = wave >= WAVES_PER_BIOME + 1 ? Math.min(0.42, 0.035 + 0.004 * wave + tm.elite) : tm.earlyElite || 0;
  let tries = 0;
  for (; budget >= 1 && spawns.length < maxSpawns && tries++ < 500;) {
    const fits = types.filter((type) => enemyDefs[type].cost <= budget && (counts[type] || 0) < (caps[type] ?? 999));
    if (!fits.length) break;
    const type = weightedPick(
      rng,
      fits,
      fits.map((type) => (spawnWeights[type] || 1) * (mix[type] || 1)),
    );
    counts[type] = (counts[type] || 0) + 1;
    budget -= enemyDefs[type].cost;
    spawns.push({
      type,
      elite: type !== "smallBug" && type !== "bumbleBee" && rng.chance(eliteChance),
    });
  }
  // Convert surplus late-wave budget into elite promotions rather than infinite fodder spawns.
  if (!boss && wave >= WAVES_PER_BIOME + 1 && budget >= 4 && spawns.length) {
    const maxElites = Math.max(2, Math.floor(spawns.length * 0.42));
    let eliteCount = spawns.reduce((n, s) => n + (s.elite ? 1 : 0), 0);
    const candidates = spawns.filter((s) => !s.elite && s.type !== "smallBug" && s.type !== "bumbleBee");
    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    for (const s of candidates) {
      if (budget < 4 || eliteCount >= maxElites) break;
      s.elite = true;
      eliteCount++;
      budget -= 4;
    }
  }
  for (let i = spawns.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    [spawns[i], spawns[j]] = [spawns[j], spawns[i]];
  }
  const quarter = Math.floor(spawns.length / 4),
    head = spawns.slice(0, quarter),
    tail = spawns.slice(quarter),
    heavyHead = head.filter((spawn) => heavyEnemies[spawn.type] || spawn.elite),
    order = head.filter((spawn) => !(heavyEnemies[spawn.type] || spawn.elite)).concat(tail, heavyHead),
    groups = [],
    groupSize = clamp(4 + Math.floor(wave / 4), 4, 12),
    gap = boss ? 6.1 : Math.max(1.4, 2.85 - wave * 0.035);
  let next = 0;
  for (; next < order.length;) {
    const size = groupSize + rng.int(-1, 1),
      members = [];
    let weight = 0;
    for (; next < order.length && weight < size;) {
      const spawn = order[next++];
      members.push(spawn);
      weight += spawn.type === "smallBug" || spawn.type === "bumbleBee" ? 0.5 : 1;
    }
    groups.push({ gap: gap * rng.range(0.85, 1.15), members });
  }
  return groups;
}

// An ambush: the whole plan pressed into two rushes that spring up all around the Keeper (spawning.js `ring`)
function ambushPlan(groups) {
  const members = groups.flatMap((group) => group.members),
    first = Math.ceil(members.length * 0.6);
  return [members.slice(0, first), members.slice(first)]
    .filter((part) => part.length)
    .map((part) => ({ gap: 5.5, ring: true, members: part }));
}

export { planWave, ambushPlan, rollUpgradeOffer, set_RL_BIOME_CUR, rlEnemyFrom, rlBiomeLocalWave };
