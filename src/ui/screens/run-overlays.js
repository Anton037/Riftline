import { enemyDefs, bossDefs, bossByBiome } from "../../data/enemies.js";
import { biomeList, biomesById, stepLabel } from "../../data/biomes.js";
import { stopInfo } from "./road.js";
import { RL_BIOME_CARD, iconSvg, closePauseSettings } from "../presentation.js";
import { getById, escapeHtml } from "../dom.js";
import { clamp, formatCount, formatTime } from "../../core/util.js";
import { MUTATORS } from "../../core/mutators.js";
import { touchInput } from "../input.js";
import { upgradesById, rarityNames, upgradeList } from "../../data/upgrades.js";
import { computeStats, buildStatRows } from "../../core/stats.js";
import { applyKeepsakes, KEEPSAKES } from "../../data/keepsakes.js";
import { threatLevels, threatMods } from "../../data/progression.js";
import { weaponDefs } from "../../data/weapons.js";
import { MEDAL_NAMES } from "../../core/medals.js";

const formatTenths = (value) => (Math.round(value * 10 + 1e-6) / 10).toString();

const formatPercent = (value) => Math.round(value * 100) + "%";

const formatCooldown = (value) => (value > 0 ? formatTenths(value) + " s" : "off");

const statRows = [
  [
    "Damage",
    (stats) =>
      (stats.weapon.dmg + (stats.weapon.explodeDmg || 0)) *
      stats.dmgMul *
      (stats.weapon.id === "ringBlade" && stats.twinRings ? 1.35 : 1),
    formatTenths,
  ],
  ["Fire rate", (stats) => stats.weapon.rate * stats.rateMul, (value) => formatTenths(value) + "/s"],
  ["Shots", (stats) => stats.weapon.count + (stats.weapon.cone ? stats.extra * 2 : stats.extra), String],
  ["Pierce", (stats) => (stats.pierce > 99 ? 0 : stats.pierce), String],
  ["Ricochets", (stats) => stats.bounce, String],
  ["Crit chance", (stats) => stats.crit, formatPercent],
  ["Max HP", (stats) => stats.maxHp, String],
  ["Move speed", (stats) => stats.speed, (value) => formatTenths(value) + " m/s"],
  ["Range", (stats) => stats.range, (value) => Math.round(value) + " m"],
  ["Pickup reach", (stats) => stats.magnet, (value) => formatTenths(value) + " m"],
  ["Dash charges", (stats) => stats.dashCharges, String],
  ["Dash cooldown", (stats) => stats.dashCd, formatCooldown],
  ["Mirror Shield", (stats) => stats.shieldCd, formatCooldown],
  ["Healing", (stats) => stats.regen, (value) => formatTenths(value) + " HP/s"],
  ["Spinning Blades", (stats) => stats.orbit, String],
  ["Blade damage", (stats) => (stats.orbit ? stats.orbitDmg * stats.dmgMul : 0), formatTenths],
  ["Frost chance", (stats) => stats.iceShot, formatPercent],
  ["Spark Chain", (stats) => stats.arc, formatPercent],
  ["Chain jumps", (stats) => (stats.arc ? stats.arcJumps : stats.chain), String],
  [
    "Burn damage",
    (stats) => (stats.burn ? stats.burn * stats.burnMul * stats.dmgMul : 0),
    (value) => formatTenths(value) + "/s",
  ],
  ["Burn bonus", (stats) => stats.burningShot, formatPercent],
  ["Blast Shot", (stats) => stats.payloadF, formatPercent],
  ["Gravity Bells", (stats) => stats.gadgetMax, String],
  ["Bell cooldown", (stats) => stats.gadgetCd, formatCooldown],
  ["Bell power", (stats) => stats.gadgetDmg, (value) => "\u00d7" + formatTenths(value)],
  ["Healing Drops", (stats) => stats.siphonCh, formatPercent],
  ["Fire Burst reach", (stats) => stats.novaR, (value) => formatTenths(value) + " m"],
  ["Burst charge", (stats) => stats.novaMul, formatPercent],
  ["Helper Wisps", (stats) => stats.wingmen, String],
  ["Streak speed cap", (stats) => (stats.killStreak ? 0.4 : 0), formatPercent],
];

const hitSourceName = (src) =>
  enemyDefs[src]?.name ||
  bossDefs[src]?.name ||
  {
    lava: "Lava vent",
    pollen: "Pollen puff",
    acid: "Acid pool",
    trap: "Arena trap",
    devil: "Dust devil",
    prop: "Interactive object",
    starfall: "Starfall",
    crucible: "Forge blast",
  }[src];

const damageSources = {
  arc: ["Spark Chain", "#c0a6db"],
  burn: ["Burn", "#ff8a2a"],
  blastShot: ["Blast Shot", "#ffa13d"],
  orbit: ["Spinning Blades", "#b8dace"],
  helperWisps: ["Helper Wisps", "#91c9b4"],
  dash: ["Shock Dash", "#a7d1bf"],
  trail: ["Dash Trail", "#a7d1bf"],
  fireBurst: ["Fire Burst", "#ffd47e"],
  pop: ["Fire Pop", "#e9bf89"],
  shatter: ["Heat Shatter", "#bfe9ff"],
  lava: ["Lava", "#ff6a2a"],
  pollen: ["Pollen puffs", "#ffd85a"],
  wildfire: ["Wildfire", "#ff5a3a"],
  fireWave: ["Fire Wave", "#ffd27a"],
  shieldPulse: ["Shield Pulse", "#b8dace"],
  surge: ["Bell Wave", "#e9bf89"],
  grenade: ["Gravity Bell", "#c89eff"],
  trap: ["Arena traps", "#c9bfa8"],
  prop: ["Interactive objects", "#f2c879"],
  starfall: ["Starfall", "#ffd872"],
  crucible: ["Forge blast", "#ff8438"],
  brambleSnare: ["Bramble Snare", "#8cd468"],
  shard: ["Ice Shards", "#bacfd9"],
  fang: ["Dragon Fang", "#ffd98a"],
  mossHelpers: ["Moss Helpers", "#c1d291"],
  forgeGift: ["Forge Gift", "#ff9a4a"],
  frostShatter: ["Glacier Break", "#98e2ff"],
  venomNova: ["Blight Bloom", "#8ce6a2"],
  other: ["Other", "#93a2bf"],
};

const rlHex = (color) => "#" + ((Number(color) >>> 0) & 0xffffff).toString(16).padStart(6, "0");

function rlBiomeCardInfo(biome) {
  biome = biome || biomeList[0];
  const bossId = bossByBiome[biome.id],
    boss = bossId && bossDefs[bossId];
  return {
    id: biome.id,
    name: biome.name,
    hazard: RL_BIOME_CARD[biome.id] || biome.tag || "",
    boss: boss ? boss.name : "",
    color: rlHex(biome.grid != null ? biome.grid : 0x49f2ff),
  };
}

function showTitleCard(ui, html, ms) {
  const el = getById("titleCard"),
    token = (ui.titleCardN = (ui.titleCardN || 0) + 1);
  clearTimeout(ui.titleCardT);
  el.innerHTML = "";
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      if (ui.titleCardN !== token) return;
      el.innerHTML = html;
      ui.titleCardT = setTimeout(() => ui.titleCardN === token && (el.innerHTML = ""), ms + 60);
    }),
  );
  return token;
}

function holdTitleCard(ui, kind, html, min, ms) {
  getById("banner").innerHTML = "";
  clearTimeout(ui.bannerT);
  ui.cardHold = { token: showTitleCard(ui, html, ms), kind, at: performance.now(), min };
}

export function showChoose(ui, world) {
  ui.banishMode = false;
  getById("chooseNotices").replaceChildren();
  let bossReward = world.offerBoss;
  getById("chooseEyebrow").textContent = bossReward
    ? `${bossDefs[world.bossFor(world.wave)]?.name || "Boss"} Defeated`
    : world.goal?.done
      ? `${stopInfo(world.goal.kind, world.goal.land).name} \u00b7 Done`
      : world.offerKind === "treasure"
        ? "A Forgotten Cache"
        : `${stepLabel(world.wave, world.endless)} Cleared`;
  getById("chooseTitle").textContent = bossReward ? "Choose a Guardian Reward" : "Choose a Craft";
  getById("chooseFirstHint").hidden = bossReward || world.wave !== 1;
  let hpFrac = clamp(world.player.hp / world.stats.maxHp, 0, 1);
  getById("chooseHp").style.transform = `scaleX(${hpFrac})`;
  getById("chooseHpNum").textContent = `${Math.ceil(world.player.hp)}/${world.stats.maxHp}`;
  ui.renderNextWave(world);
  ui.coverHud(true);
  getById("choose").hidden = false;
  ui.renderCards(world, { resetScroll: true });
}

export function renderNextWave(ui, world) {
  const box = getById("nextWave");
  if (!box) return;
  const next = world.previewWave(world.wave + 1),
    chips = [[next.boss ? "Next: Guardian" : next.newBiome ? "Next: new land" : "Next: the map", ""]];
  if (next.newBiome) chips.push([`Entering ${biomesById[next.biome].name}`, "biome"]);
  if (next.boss) chips.push([`Guardian \u00b7 ${bossDefs[next.boss] ? bossDefs[next.boss].name : next.boss}`, "boss"]);
  if (next.mutator && MUTATORS[next.mutator]) chips.push([`Modifier \u00b7 ${MUTATORS[next.mutator].name}`, "mut"]);
  box.innerHTML = chips.map(([text, cls]) => `<span class="nw ${cls}">${escapeHtml(text)}</span>`).join("");
}

export function updateChooseScrollHint(ui) {
  const cards = getById("cards");
  // cards taller than the strip (short phones): fade the bottom edge until it is scrolled to the end
  cards.classList.toggle("more-below", cards.scrollHeight - cards.clientHeight - cards.scrollTop > 2);
  if (!touchInput) return;
  const hint = getById("chooseScrollHint");
  const width = cards.clientWidth;
  const max = cards.scrollWidth - width;
  // On short phones the cards can also run taller than their box: say so and fade the cut edge
  const maxDown = cards.scrollHeight - cards.clientHeight;
  const sideways = width > 0 && max > 1;
  const down = width > 0 && maxDown > 1;
  const below = down && cards.scrollTop < maxDown - 1;
  cards.classList.toggle("more-below", below);
  const hidden = !sideways && !down;
  if (hint.hidden !== hidden) hint.hidden = hidden;
  if (hidden) return;
  const left = cards.scrollLeft > 1;
  const right = cards.scrollLeft < max - 1;
  const text = sideways
    ? `${left ? "← " : ""}Swipe for more${right ? " →" : ""}`
    : below
      ? "Scroll the cards for more ↓"
      : "↑ Scroll the cards back up";
  if (hint.textContent !== text) hint.textContent = text;
}

export function restoreChooseScroll(ui) {
  getById("cards").scrollTo(ui.chooseScroll);
  ui.updateChooseScrollHint();
}

export function resumeChoose(ui) {
  getById("choose").hidden = false;
  ui.restoreChooseScroll();
  ui.coverHud(true);
}

// A number and its unit never break apart in card text ("5.5" at a line end, "m" alone on the next)
const keepUnits = (text) => String(text).replace(/(\d) (m|s|HP)\b/g, "$1\u00a0$2");

export function renderCards(ui, world, { resetScroll = false } = {}) {
  const tierCrests = ["", "\u25c7", "\u25c6", "\u25c8", "\u2605", "\u2726", "\u265b"];
  const cards = getById("cards");
  ui.chooseScroll = resetScroll ? { left: 0, top: 0 } : { left: cards.scrollLeft, top: cards.scrollTop };
  const sealButton = getById("sealBtn");
  sealButton.hidden = !(world.ws.seal > 0 || world.banishes > 0);
  sealButton.disabled = world.banishes <= 0 || world.offer.length < 2;
  if (sealButton.disabled) ui.banishMode = false;
  sealButton.classList.toggle("on", ui.banishMode);
  sealButton.setAttribute("aria-pressed", String(ui.banishMode));
  getById("sealTxt").textContent = `Seal (${world.banishes})`;
  cards.classList.toggle("banishing", ui.banishMode);
  cards.innerHTML = world.offer
    .map((id, index) => {
      let up = upgradesById[id],
        level = world.up[id] || 0,
        crest = tierCrests[up.rarity] || "",
        tierName = (rarityNames[up.rarity] || "").toUpperCase(),
        tag = up.boss
          ? `${crest} GUARDIAN REWARD`
          : up.evo
            ? `${crest} MASTER CRAFT`
            : up.repeat
              ? `${crest} ${tierName}`
              : level
                ? `${crest} ${tierName} \xB7 LV ${level}\u2192${level + 1}`
                : `${crest} NEW \xB7 ${tierName}`,
        evo = ui.evoHint(up, world),
        delta = id === "extraShots" ? "" : ui.statDelta(id, world);
      let effect = up.desc(level);
      if (id === "extraShots") {
        const pellets = world.weapon === "brassShotgun";
        const count = weaponDefs[world.weapon].count + (world.stats.extra + 1) * (pellets ? 2 : 1);
        effect = `Fire ${count} ${pellets ? "pellets" : "shots"} per volley.`;
      } else if (id === "bellWave") {
        effect = level
          ? "Longer combos. Bigger, more frequent blasts."
          : "Long combos and repeated Guardian hits release a blast.";
      }
      const seal = up.boss ? `<span class="seal" aria-hidden="true">${iconSvg("star")}</span>` : "";
      const protectedReward = ui.banishMode && world.offerBoss && id === world.offerExclusive;
      return `<button class="card paper r${up.rarity}" data-pick="${id}"${protectedReward ? " disabled" : ""}>${seal}<span class="cico">${iconSvg(up.icon)}</span><span><span class="ctop"><b>${escapeHtml(up.name)}<span class="kbd-hint" aria-hidden="true">${index + 1}</span></b><span class="lv">${escapeHtml(tag)}</span></span><span class="craft-effect" title="${escapeHtml(up.desc(level))}">${escapeHtml(keepUnits(effect))}</span>${delta}${evo}</span></button>`;
    })
    .join("");
  for (let card of cards.querySelectorAll("[data-pick]")) {
    ui.click(
      card,
      () => {
        if (ui.banishMode) ui.g.seal(card.dataset.pick);
        else ui.g.choose(card.dataset.pick);
      },
      { sound: false },
    );
    // A soft tick when the mouse moves over a card (touch has no hover)
    card.addEventListener("pointerenter", (ev) => {
      if (!touchInput && ev.pointerType === "mouse" && !card.disabled) ui.g.sound.play("hover");
    });
  }
  getById("rerollTxt").textContent = `Reroll (${world.rerolls})`;
  getById("rerollBtn").disabled = world.rerolls <= 0;
  getById("buildStrip").innerHTML = ui.buildHtml(world, true);
  if (getById("chooseUpInfo")) getById("chooseUpInfo").hidden = true;
  ui.restoreChooseScroll();
}

export function statDelta(ui, id, world) {
  let player = world.player,
    stats = world.stats;
  if (id === "heal") {
    let healed = Math.min(stats.maxHp, player.hp + stats.maxHp * 0.45);
    return `<small class="delta">HP ${Math.ceil(player.hp)} \u2192 ${Math.ceil(healed)}</small>`;
  }
  let next = applyKeepsakes(
      computeStats(world.weapon, { ...world.up, [id]: (world.up[id] || 0) + 1 }, world.ws),
      world.keep,
    ),
    lines = [];
  for (let [label, get, format] of statRows) {
    let before = get(stats),
      after = get(next);
    if (Math.abs(before - after) < 1e-6) continue;
    // A value, its unit and the arrow never break apart (a lone "s" or "0/1" on a line of its own)
    const keep = (value) => String(format(value)).replace(/ /g, "\u00a0");
    lines.push(`${label} ${keep(before)}\u00a0\u2192\u00a0${keep(after)}`);
    if (lines.length >= 4) break;
  }
  return lines.length ? `<small class="delta">${escapeHtml(lines.join(" \xB7 "))}</small>` : "";
}

export function evoHint(ui, up, world) {
  if (up.evo)
    return `<small class="evo-hint">Forges ${Object.keys(up.evo)
      .map((id) => escapeHtml(upgradesById[id].name))
      .join(" + ")}</small>`;
  return upgradeList
    .filter(
      (evo) =>
        evo.evo &&
        (world.up[up.id] || 0) + 1 === evo.evo[up.id] &&
        !world.up[evo.id] &&
        !world.banished.includes(evo.id) &&
        (!evo.weapon || evo.weapon === world.weapon) &&
        Object.entries(evo.evo).every(([id, need]) => id === up.id || (world.up[id] || 0) >= need),
    )
    .map((evo) => `<small class="evo-hint">Recipe ready · ${escapeHtml(evo.name)}</small>`)
    .join("");
}

export function hideChoose(ui) {
  getById("choose").hidden = true;
  if (getById("chooseUpInfo")) getById("chooseUpInfo").hidden = true;
  ui.coverHud(false);
}

/* how many Workshop shards one run shard turns into at the end of a run (main.js endRun, before the clear bonus) */
export function workshopShardRate(world) {
  return threatMods(world.threat).shards * (1 + 0.1 * ((world.ws && world.ws.extraShards) || 0));
}

export function buildHtml(ui, world, interactive = false) {
  let own = upgradeList.filter((upgrade) => world.up[upgrade.id] && !upgrade.repeat);
  return own
    .map((upgrade) => {
      const cnt = world.up[upgrade.id] > 1 ? " \xD7" + world.up[upgrade.id] : "";
      if (interactive) {
        return `<button type="button" class="bi r${upgrade.rarity}" data-up="${upgrade.id}" aria-pressed="false" title="${escapeHtml(upgrade.name)}">${iconSvg(upgrade.icon)}${escapeHtml(upgrade.name)}${cnt}</button>`;
      }
      return `<span class="bi r${upgrade.rarity}" title="${escapeHtml(upgrade.name)}">${iconSvg(upgrade.icon)}${escapeHtml(upgrade.name)}${cnt}</span>`;
    })
    .join("");
}

export function showPause(ui, world) {
  getById("pauseTitle").textContent = stepLabel(world.wave, world.endless);
  getById("abandonBtn").textContent = "Abandon run";
  getById("pauseStats").innerHTML =
    `<span>${formatTime(world.time)}</span><span>${formatCount(world.kills)} ${world.kills === 1 ? "KILL" : "KILLS"}</span><span>${formatCount(world.shards)} ${world.shards === 1 ? "SHARD" : "SHARDS"}</span>`;
  ui.renderStatRows(world);
  ui.coverHud(true);
  getById("pause").hidden = false;
  ui.screen = "pause";
  // The build in the pause menu explains each craft on tap or click
  const own = upgradeList.filter((upgrade) => world.up[upgrade.id] && !upgrade.repeat),
    info = getById("pauseUpInfo");
  getById("pauseCrafts").hidden = !own.length && !world.keep?.length;
  // keepsakes from the wayside sit after the crafts, in their own warm colour
  const keepsakes = (world.keep || [])
    .map(
      (id) =>
        `<span class="bi keepsake" title="${escapeHtml(KEEPSAKES[id].desc)}">${iconSvg("keepsake")}${escapeHtml(KEEPSAKES[id].name)}</span>`,
    )
    .join("");
  getById("pauseBuild").innerHTML = (own.length ? ui.buildHtml(world, true) : "") + keepsakes;
  info.innerHTML = '<p class="note">Select a craft to see what it does.</p>';
}

/* The numbers behind the build: the value now and, next to it, how far it is from what the weapon has without the
       upgrades of the run (green: better, red: worse) */
export function renderStatRows(ui, world) {
  const box = getById("pauseStatRows");
  if (!box) return;
  const rows = buildStatRows(world.weapon, world.up || {}, world.ws || {}, world.player.hp, world.keep),
    num = (v, digits) => (Math.round(v * 10 ** digits) / 10 ** digits).toFixed(digits).replace(/\.0+$/, "");
  box.innerHTML = rows
    .map((r) => {
      const value = r.hp != null ? `${Math.ceil(r.hp)} / ${num(r.now, r.digits)}` : num(r.now, r.digits) + r.unit,
        change = r.base ? (r.now - r.base) / r.base : 0;
      let delta = "",
        cls = "";
      if (Math.abs(change) >= 0.005) {
        const better = r.better === "up" ? change > 0 : change < 0;
        delta = `${change > 0 ? "+" : "\u2212"}${Math.round(Math.abs(change) * 100)}%`;
        cls = better ? "up" : "worse";
      }
      return `<span class="sr-k">${escapeHtml(r.label)}${r.hint ? `<small class="sr-hint">${escapeHtml(r.hint)}</small>` : ""}</span><span class="sr-v num">${escapeHtml(value)}</span><span class="sr-d ${cls}">${delta}</span>`;
    })
    .join("");
}

export function hidePause(ui) {
  // Also closes settings opened from the pause menu
  closePauseSettings(ui);
  getById("pause").hidden = true;
  getById("settings").hidden = true;
}

// Settings from the pause menu (without backup and reset)
export function openPauseSettings(ui) {
  if (!ui.g.paused || getById("pause").hidden) return;
  ui.rlFromPause = true;
  getById("pause").hidden = true;
  getById("settings").classList.add("in-run");
  ui._show("settings");
}

export function showOver(ui, result) {
  const overEl = getById("over");
  getById("toasts").replaceChildren();
  overEl.classList.toggle("is-win", !!result.win);
  overEl.classList.toggle("is-lose", !result.win);
  const rules = threatLevels[result.threat].name;
  getById("overEyebrow").textContent = result.win
    ? `${rules} · All six lands`
    : `${result.endless ? "Endless · " : ""}${weaponDefs[result.weapon].name} · ${rules}`;
  let title = getById("overTitle");
  title.textContent = result.win ? "Victory" : result.abandoned ? "Expedition Ended" : "Fallen";
  title.className = "over-title " + (result.win ? "win" : "lose");
  getById("overBest").hidden = !(result.best || result.fastest);
  getById("overBest").textContent = result.fastest && !result.best ? "NEW FASTEST" : "NEW BEST";
  const cause = getById("overCause"),
    source = result.killer && hitSourceName(result.killer);
  cause.hidden = !source;
  cause.textContent = source ? `Final hit · ${source}` : "";
  const counter = getById("overCounter");
  counter.hidden = !result.counter;
  counter.textContent = result.counter || "";
  ui.renderRecap(result);
  getById("overStats").innerHTML = [
    ["Reached", stepLabel(result.wave, result.endless).replace(" \u00b7 ", " ")],
    ["Time", formatTime(result.time)],
    ["Kills", result.kills],
    ["Guardians", result.bosses],
    ["Best combo", "\xD7" + formatCount(result.bestCombo || 0)],
  ]
    .map(([label, value]) => `<div class="cell"><div class="k">${label}</div><div class="v">${value}</div></div>`)
    .join("");
  getById("payRows").innerHTML = result.rows
    .map(
      ([label, value]) =>
        `<div class="pay-row"><span>${escapeHtml(label)}</span><span class="num">${escapeHtml(value)}</span></div>`,
    )
    .join("");
  getById("overMs").innerHTML =
    (result.medals || [])
      .map(
        (m) =>
          `<span class="chip">${iconSvg("trophy")} ${escapeHtml(MEDAL_NAMES[m.medal] || "Medal")} medal \u00b7 ${escapeHtml(m.name)} \u00b7 ${m.secs} s (par ${m.par} s)</span>`,
      )
      .join("") +
    (result.unlocks || []).map((text) => `<span class="chip">${iconSvg("star")} ${escapeHtml(text)}</span>`).join("") +
    result.milestones
      .map((text) => `<span class="chip">${iconSvg("trophy")} Milestone ready: ${escapeHtml(text)}</span>`)
      .join("");
  ui.renderDamage(result);
  getById("endlessBtn").hidden = !result.canEndless;
  getById("retryBtn").hidden = false;
  getById("retryBtn").classList.toggle("primary", !result.canEndless);
  // R picks Endless when it is offered, so only one button may claim the key in its tooltip
  getById("retryBtn").title = result.canEndless ? "Play again" : "Play again (R)";
  overEl.hidden = false;
  ui.showLater();
  ui.countUp(getById("payTotal"), result.total);
}

/* Recap of a lost run: who hit the player last, with what and how long before the end, and where most of the
       damage of the run came from */
export function renderRecap(ui, result) {
  const box = getById("overRecap"),
    hits = (result.lastHits || []).slice(-6);
  box.hidden = !hits.length;
  if (box.hidden) return;
  const name = (src) => hitSourceName(src) || "Unknown source",
    ago = (s) => (s < 0.15 ? "the end" : `${s.toFixed(1)} s before`);
  const taken = Object.entries(result.taken || {})
      .filter(([, dmg]) => dmg >= 1)
      .sort((a, b) => b[1] - a[1]),
    total = taken.reduce((sum, [, dmg]) => sum + dmg, 0);
  box.innerHTML =
    '<div class="dh">What hit you</div><div class="hits">' +
    hits
      .map((h, i) => {
        const final = i === hits.length - 1,
          ticks = h.n > 1 ? ` \xD7${h.n}` : "";
        return `<div class="hit${final ? " final" : ""}"><span class="hd">\u2212${formatCount(Math.round(h.dmg))}</span><span>${escapeHtml(name(h.src))}${ticks}${final ? " \u2014 final blow" : ""}</span><span class="hw">${ago(h.ago)}</span></div>`;
      })
      .join("") +
    "</div>" +
    (taken.length && total >= 20
      ? `<div class="rt">Most damage taken from: ${taken
          .slice(0, 3)
          .map(([src, dmg]) => `${escapeHtml(name(src))} (${Math.round((dmg / total) * 100)}%)`)
          .join(", ")}</div>`
      : "");
}

export function renderDamage(ui, result) {
  let box = getById("overDmg"),
    bySource = result.dmgSrc || {},
    sources = Object.entries(bySource)
      .filter(([, dmg]) => dmg >= 1)
      .sort((a, b) => b[1] - a[1]),
    total = sources.reduce((sum, [, dmg]) => sum + dmg, 0);
  box.hidden = !sources.length || total < 50;
  if (box.hidden) return;
  let shown = sources.slice(0, 4),
    rest = sources.slice(4).reduce((sum, [, dmg]) => sum + dmg, 0);
  if (rest > 0) {
    shown.push(["other", rest]);
  }
  let top = shown[0][1];
  box.innerHTML =
    '<div class="dh">Damage dealt</div>' +
    shown
      .map(([src, dmg]) => {
        let label = src === "weapon" ? result.weaponName : damageSources[src] ? damageSources[src][0] : "Other",
          color =
            src === "weapon"
              ? "#" + weaponDefs[result.weapon].color.toString(16).padStart(6, "0")
              : damageSources[src]
                ? damageSources[src][1]
                : "#93a2bf",
          pct = Math.round((dmg / total) * 100);
        return `<div class="dmg-row" style="--dc:${color}"><span>${escapeHtml(label)}</span><span class="num">${formatCount(dmg)} \xB7 ${pct}%</span><span class="db"><i style="transform:scaleX(${(dmg / top).toFixed(3)})"></i></span></div>`;
      })
      .join("");
}

export function hideOver(ui) {
  getById("over").hidden = true;
}

export function countUp(ui, el, total) {
  if (el._countRaf) cancelAnimationFrame(el._countRaf);
  let start = performance.now(),
    duration = 900,
    step = (now) => {
      let k = clamp((now - start) / duration, 0, 1);
      el.textContent = formatCount(Math.round(total * (1 - Math.pow(1 - k, 3))));
      if (k < 1) {
        el._countRaf = requestAnimationFrame(step);
      } else {
        el._countRaf = 0;
      }
    };
  el._countRaf = requestAnimationFrame(step);
}

export function showCrash(ui, log) {
  if (!getById("dialog").hidden) ui.closeDialog(null);
  ui.g.clearResume();
  for (let id of ["choose", "interlude", "story", "pause", "over", "hudEdit", "settings"]) {
    const el = getById(id);
    if (el) el.hidden = true;
  }
  ui.showHud(false);
  getById("crashLog").value = log;
  getById("crash").hidden = false;
  getById("crashHome").focus({ preventScroll: true });
}

export function hideCrash(ui) {
  getById("crash").hidden = true;
}

// ---- 2.5.0 D: title cards (see the note above RL_BIOME_CARD)
export function clearTitleCard(ui) {
  ui.titleCardN = (ui.titleCardN || 0) + 1;
  ui.cardHold = null;
  clearTimeout(ui.titleCardT);
  const el = getById("titleCard");
  if (el) {
    el.innerHTML = "";
  }
}

// biome title card; it replaces the wave banner of its wave
export function biomeCard(ui, biome, wave, ms = 9000) {
  const info = rlBiomeCardInfo(biome);
  holdTitleCard(
    ui,
    "biome",
    `<div class="tcard biome hold" data-biome="${escapeHtml(info.id)}" style="--bc:${info.color}"><div class="tc-band"><div class="tc-eye">${wave ? `Land ${escapeHtml(Math.floor((wave - 1) / 7) + 1)} \xB7 ` : ""}Entering</div><div class="tc-name">${escapeHtml(info.name)}</div>${info.hazard ? `<div class="tc-haz">${escapeHtml(info.hazard)}</div>` : ""}${info.Guardian ? `<div class="tc-boss"><span>Boss</span>${escapeHtml(info.boss)}</div>` : ""}</div></div>`,
    2500,
    ms,
  );
  return info;
}

// boss intro card, shown during the camera pan to a new boss
export function bossCard(ui, id, biome, ms = 9000) {
  const boss = bossDefs[id];
  if (!boss) return null;
  // the eyebrow already reads "Boss · <area>": skip a subtitle that only repeats it ("Boss of <area>")
  const subtitle =
    boss.title && !(biome && boss.title.toLowerCase() === `guardian of ${biome.name}`.toLowerCase())
      ? `<i class="tc-line"></i><div class="tc-title">${escapeHtml(boss.title)}</div>`
      : "";
  holdTitleCard(
    ui,
    "boss",
    `<div class="tcard boss hold" data-boss="${escapeHtml(id)}" style="--bc:${rlHex(boss.color)}"><div class="tc-panel"><i class="tc-accent"></i><div class="tc-eye">Guardian${biome ? " \xB7 " + escapeHtml(biome.name) : ""}</div><div class="tc-name">${escapeHtml(boss.name)}</div>${subtitle}</div></div>`,
    2800,
    ms,
  );
  return boss;
}

// fades the held card out in 0.5 s, after it has been on screen for its minimum time
export function releaseTitleCard(ui) {
  const hold = ui.cardHold;
  if (!hold) return;
  ui.cardHold = null;
  if (ui.titleCardN !== hold.token) return; // another card replaced it
  clearTimeout(ui.titleCardT);
  ui.titleCardT = setTimeout(
    () => {
      if (ui.titleCardN !== hold.token) return;
      const card = document.querySelector("#titleCard .tcard");
      if (card) {
        card.classList.add("out");
      }
      ui.titleCardT = setTimeout(() => ui.titleCardN === hold.token && (getById("titleCard").innerHTML = ""), 520);
    },
    Math.max(0, hold.min - (performance.now() - hold.at)),
  );
}
