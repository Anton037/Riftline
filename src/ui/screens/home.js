import { getById, escapeHtml } from "../dom.js";
import { formatCount, GAME_VERSION, clamp } from "../../core/util.js";
import { weaponOrder, weaponDefs } from "../../data/weapons.js";
import { iconSvg } from "../presentation.js";
import { weaponRange } from "../../core/stats.js";
import { threatLevels, workshopModules } from "../../data/progression.js";
import { RUN_WAVES, WAVES_PER_BIOME } from "../../data/biomes.js";
import { campDirty, labelCampSpots } from "../camp-spots.js";

// Where a saved journey stands, in a few words for the gate
function runStage(run) {
  if (run.interlude) return "The road ahead";
  if (run.offer) return run.offerBoss ? "Guardian reward" : "Craft choice";
  const land = Math.floor((run.wave - 1) / WAVES_PER_BIOME) + 1;
  if (run.atRoad) return `Land ${land} map`;
  if (run.wayside) return "A visitor waits";
  return `Land ${land} \u00b7 step ${((run.wave - 1) % WAVES_PER_BIOME) + 1}`;
}

// Whether the shards in hand buy a weapon from the rack or anything at the workbench
export function affordable(save) {
  return {
    weapon: weaponOrder.some((id) => !save.weapons[id] && weaponDefs[id].cost <= save.shards),
    upgrade: workshopModules.some((mod) => mod.costs[save.workshop[mod.id] || 0] <= save.shards),
  };
}

export function renderHome(ui) {
  const { save } = ui,
    { run } = save;
  showBank(save);
  // without 3D graphics there is no camp to press: the same buttons stand in a plain grid
  getById("home").classList.toggle("no-scene", !ui.g.renderer);
  ui.syncUpdateReady();
  ui.syncFullscreenButton();
  getById("corruptBanner").hidden = !ui.g.store.corruptBackupKey || !!ui.corruptDismissed;
  getById("webglBanner").hidden = ui.g.graphicsReady;
  // back at the camp the Keeper holds what the next journey starts with, whatever was only looked at
  ui.viewWeapon = Math.max(0, weaponOrder.indexOf(save.weapon));
  ui.viewThreat = save.threat;
  ui.g.previewWeapon(save.weapon);
  // the gate leads on with a saved journey; a new one then starts at the signpost beside it
  const next = getById("continueBtn"),
    play = getById("playBtn");
  next.hidden = !run;
  if (run) getById("continueStage").textContent = `${runStage(run)} \u00b7 ${weaponDefs[run.weapon].name}`;
  play.dataset.spot = run ? "sign" : "gate";
  play.classList.toggle("at-gate", !run);
  play.classList.toggle("at-sign", !!run);
  ui.updatePlayState();
  const { weapon, upgrade } = affordable(save);
  getById("rackBadge").hidden = !weapon;
  getById("benchBadge").hidden = !upgrade;
  getById("recBadge").hidden = !ui.g.claimable().length;
  // A brand-new player has nothing to catch up on: the notes of the version they start with count as read
  // (kept by the next save), so the dot only appears after an update.
  if (!save.stats.runs && !save.history?.length) save.seen["news_" + GAME_VERSION] = true;
  getById("newsBadge").hidden = !!save.seen["news_" + GAME_VERSION] && !ui.g.pendingUpdate;
  campDirty();
}

function showBank(save) {
  getById("bank").textContent = formatCount(save.shards);
  for (const el of document.querySelectorAll(".bankMirror")) el.textContent = formatCount(save.shards);
}

const segs = (value) => {
  const lit = clamp(Math.round(value), 1, 8);
  return `<div class="segs">${Array.from({ length: 8 }, (_, i) => `<i class="${i < lit ? "on" : ""}"></i>`).join("")}</div>`;
};

// The rack's card: the weapon looked at, in three bars anyone can compare
export function renderWeapon(ui) {
  const { save } = ui,
    id = weaponOrder[ui.viewWeapon],
    weapon = weaponDefs[id],
    owned = !!save.weapons[id],
    [dps, crowdDps] = weapon.cardDps,
    range = weaponRange(weapon);
  showBank(save);
  getById("wName").innerHTML = (owned ? "" : iconSvg("lock", "inline")) + escapeHtml(weapon.name);
  getById("wBlurb").textContent = weapon.blurb;
  const traits = [];
  if (weapon.homing) traits.push("Homing");
  if (weapon.chain) traits.push(`Chains \xD7${weapon.chain}`);
  if (weapon.pierce >= 99) traits.push("Full pierce");
  else if (weapon.pierce > 0) traits.push(`Pierce ${weapon.pierce}`);
  if (weapon.boomerang) traits.push("Boomerang");
  if (weapon.explode) traits.push("Splash");
  if (weapon.burn) traits.push("Ignites");
  if (weapon.count > 1 && !weapon.burn) traits.push(`${weapon.count} pellets`);
  getById("wTraits").innerHTML = traits.map((t) => `<span class="wc-trait">${escapeHtml(t)}</span>`).join("");
  getById("wStats").innerHTML = [
    ["One target", dps, dps / 14],
    ["Crowds", crowdDps, crowdDps / 28],
    ["Range", `${Math.round(range)} m`, (range / 28) * 8],
  ]
    .map(([k, v, bar]) => `<div class="stat"><span class="k">${k}</span>${segs(bar)}<span class="v">${v}</span></div>`)
    .join("");
  const buyBtn = getById("wBuy");
  buyBtn.hidden = owned;
  if (!owned) {
    buyBtn.innerHTML = `Unlock \xB7 <span class="shard-ico"></span>${weapon.cost}`;
    buyBtn.disabled = save.shards < weapon.cost;
  }
  getById("wHeld").textContent = owned
    ? "In your hands for the next journey."
    : `Not yours yet. You carry the ${weaponDefs[save.weapon].name}.`;
  labelCampSpots(ui);
  ui.updatePlayState();
  // Preview locked weapons in the Keeper's hands too, so players can inspect what they are saving up for.
  ui.g.previewWeapon(id);
}

export function renderThreat(ui) {
  const { save } = ui,
    threat = threatLevels[ui.viewThreat],
    locked = ui.viewThreat > save.threatMax;
  getById("tName").innerHTML = (locked ? iconSvg("lock", "inline") : "") + escapeHtml(threat.name);
  getById("tName").classList.toggle("hot", ui.viewThreat > 0);
  getById("tDesc").textContent = threat.desc;
  getById("tHint").textContent = locked
    ? `Clear all ${RUN_WAVES} steps on ${threatLevels[ui.viewThreat - 1].name} to light this candle.`
    : ui.viewThreat
      ? "Tap the last burning candle to put it out."
      : save.threatMax
        ? "Tap a candle to light it. Every one makes the road harder and pays more shards."
        : "Finish the whole road once to light the first candle.";
  labelCampSpots(ui);
  ui.updatePlayState();
}

export function updatePlayState(ui) {
  const { save } = ui,
    ready = ui.g.graphicsReady;
  for (const id of ["continueBtn", "playBtn"]) getById(id).disabled = !ready;
  getById("playLabel").textContent = !ui.g.renderer
    ? "3D unavailable"
    : !ready
      ? "Waiting for graphics\u2026"
      : save.run
        ? "New journey"
        : "Play";
  const loadout = getById("playLoadout");
  loadout.hidden = !ready || !!save.run;
  loadout.textContent = `${weaponDefs[save.weapon].name} \u00b7 ${threatLevels[save.threat].name}`;
}

// Takes a weapon from the rack, or looks at one that is still locked
export function pickWeapon(ui, index) {
  ui.g.store.syncForeign();
  if (index !== ui.viewWeapon) ui.g.sound.play("equip");
  ui.viewWeapon = index;
  const id = weaponOrder[index];
  if (ui.save.weapons[id] && ui.save.weapon !== id) {
    ui.save.weapon = id;
    ui.g.store.save("weapon");
  }
  ui.renderWeapon();
}

// The arrow keys: along the rack in the close-up, among the weapons owned from the camp
export function stepWeapon(ui, dir) {
  let index = ui.viewWeapon + dir;
  if (ui.screen !== "armory") while (weaponOrder[index] && !ui.save.weapons[weaponOrder[index]]) index += dir;
  if (weaponOrder[index]) pickWeapon(ui, index);
}

// Lights the candles up to this one; the last burning candle is snuffed instead
export function pickThreat(ui, level) {
  ui.g.store.syncForeign();
  ui.viewThreat = level === ui.viewThreat ? level - 1 : level;
  ui.g.sound.play("equip");
  if (ui.viewThreat <= ui.save.threatMax) {
    ui.save.threat = ui.viewThreat;
    ui.g.store.save("threat");
  }
  ui.renderThreat();
}

export function stepThreat(ui, dir) {
  const level = clamp(ui.viewThreat + dir, 0, Math.min(threatLevels.length - 1, ui.save.threatMax + 1));
  if (level === ui.viewThreat || (ui.screen !== "trial" && level > ui.save.threatMax)) return;
  if (level) pickThreat(ui, dir > 0 ? level : level + 1);
  else pickThreat(ui, 1);
}

export function buyWeapon(ui) {
  ui.g.store.syncForeign();
  let save = ui.save,
    id = weaponOrder[ui.viewWeapon],
    weapon = weaponDefs[id];
  if (save.weapons[id] || save.shards < weapon.cost) {
    ui.g.sound.play("deny");
    return;
  }
  save.shards -= weapon.cost;
  save.weapons[id] = true;
  save.weapon = id;
  ui.g.store.save("buy");
  ui.g.sound.play("buy");
  ui.toast(`${weapon.name} unlocked`, "gold");
  ui.renderWeapon();
}

export function renderWorkshop(ui) {
  let save = ui.save;
  showBank(save);
  let list = getById("wsList");
  const groups = [
    ["ward", "Health & Shield", "cat-ward"],
    ["arms", "Weapons", "cat-fire"],
    ["stride", "Movement", "cat-stride"],
    ["craft", "Crafts & Shards", "cat-fate"],
  ];
  list.innerHTML = groups
    .map(([gKey, gTitle, catCls]) => {
      const mods = workshopModules.filter((m) => (m.group || "craft") === gKey);
      if (!mods.length) return "";
      const rows = mods
        .map((mod) => {
          let level = save.workshop[mod.id] || 0,
            maxLevel = mod.costs.length,
            cost = mod.costs[level],
            pips = Array.from({ length: maxLevel }, (_, i) => `<i class="${i < level ? "on" : ""}"></i>`).join(""),
            btn =
              level >= maxLevel
                ? '<button class="btn max-btn" disabled>MAX</button>'
                : `<button class="btn buy" data-buy="${mod.id}" ${save.shards < cost ? "disabled" : ""}><span class="shard-ico"></span>${cost}</button>`;
          return `<div class="row panel ${catCls}"><div class="rico">${iconSvg(mod.icon)}</div><div><b>${escapeHtml(mod.name)}</b><small>${escapeHtml(mod.desc)}</small><div class="pips">${pips}</div></div>${btn}</div>`;
        })
        .join("");
      return `<h3 class="ws-group-h">${escapeHtml(gTitle)}</h3>${rows}`;
    })
    .join("");
  for (let btn of list.querySelectorAll("[data-buy]")) ui.click(btn, () => ui.buyModule(btn.dataset.buy));
}

export function buyModule(ui, id) {
  ui.g.store.syncForeign();
  let save = ui.save,
    mod = workshopModules.find((mod) => mod.id === id),
    level = save.workshop[id] || 0,
    cost = mod.costs[level];
  if (cost == null || save.shards < cost) {
    ui.g.sound.play("deny");
    return;
  }
  save.shards -= cost;
  save.workshop[id] = level + 1;
  ui.g.store.save("workshop");
  ui.g.sound.play("buy");
  ui.renderWorkshop();
}
