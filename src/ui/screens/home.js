import { getById, escapeHtml } from "../dom.js";
import { formatCount, GAME_VERSION, clamp } from "../../core/util.js";
import { weaponOrder, weaponDefs } from "../../data/weapons.js";
import { iconSvg } from "../presentation.js";
import { weaponRange } from "../../core/stats.js";
import { threatLevels, workshopModules } from "../../data/progression.js";
import { RUN_WAVES, WAVES_PER_BIOME } from "../../data/biomes.js";
import { ENDINGS, DISCOVERIES } from "../../data/road.js";

export function renderHome(ui) {
  let save = ui.save;
  getById("bank").textContent = formatCount(save.shards);
  for (let el of document.querySelectorAll(".bankMirror")) el.textContent = formatCount(save.shards);
  const upBtn = getById("updateReadyBtn");
  if (upBtn) upBtn.hidden = !ui.g.pendingUpdate;
  ui.syncMuteButton();
  ui.syncFullscreenButton();
  const corruptBanner = getById("corruptBanner");
  if (corruptBanner) corruptBanner.hidden = !ui.g.store.corruptBackupKey || !!ui.corruptDismissed;
  const webglBanner = getById("webglBanner");
  if (webglBanner) webglBanner.hidden = ui.g.graphicsReady;
  if (ui.viewWeapon == null || !weaponOrder[ui.viewWeapon]) {
    ui.viewWeapon = 0;
  }
  if (!ui.homeInit) {
    ui.viewWeapon = weaponOrder.indexOf(save.weapon);
    ui.viewThreat = save.threat;
    ui.homeInit = true;
  }
  ui.renderWeapon();
  ui.renderThreat();
  let run = save.run,
    btn = getById("continueBtn");
  if (run) {
    btn.hidden = false;
    const land = Math.floor((run.wave - 1) / WAVES_PER_BIOME) + 1,
      step = ((run.wave - 1) % WAVES_PER_BIOME) + 1;
    const stage = run.interlude
      ? "The road ahead"
      : run.offer
        ? run.offerBoss
          ? "Guardian reward"
          : "Craft choice"
        : run.atRoad
          ? `Land ${land} map`
          : run.wayside
            ? "A visitor waits"
            : `Land ${land} \u00b7 step ${step}`;
    // two clean lines (a single "CONTINUE · CRAFT CHOICE · BRASS SHOTGUN" broke into 3-5 lines on phones)
    btn.innerHTML = `${iconSvg("play")}<span class="cont-txt"><span class="cont-main">CONTINUE</span><span class="cont-sub">${escapeHtml(stage)} \xB7 ${escapeHtml(weaponDefs[run.weapon].name)}</span></span>`;
    getById("playBtn").classList.remove("primary");
  } else {
    btn.hidden = true;
    getById("playBtn").classList.add("primary");
  }
  const checkpoint = getById("continueNote");
  checkpoint.hidden = !run || !!(run.offer || run.interlude || run.atRoad || run.wayside);
  ui.updatePlayState();
  getById("recBadge").hidden = !ui.g.claimable().length;
  // A brand-new player has nothing to catch up on: the notes of the version they start with count as read
  // (kept by the next save), so the dot only appears after an update.
  if (!save.stats.runs && !save.history?.length) save.seen["news_" + GAME_VERSION] = true;
  getById("newsBadge").hidden = !!save.seen["news_" + GAME_VERSION];
  let stats = save.stats;
  getById("bestLine").hidden = !stats.runs;
  if (stats.runs) {
    // how far the Lantern Road has been walked: the furthest land, the endings found and the stops discovered
    const road = save.road,
      land = Math.min(6, Math.floor(Math.max(0, stats.bestWave - 1) / WAVES_PER_BIOME) + 1);
    getById("bestLine").textContent =
      `Furthest land ${land}/6 \xB7 Endings ${road.endings.length}/${Object.keys(ENDINGS).length}` +
      (road.found.length < DISCOVERIES.length ? ` \xB7 Discoveries ${road.found.length}/${DISCOVERIES.length}` : "");
  }
  ui.g.renderer?.markHomeViewDirty();
}

export function renderWeapon(ui) {
  let save = ui.save,
    id = weaponOrder[ui.viewWeapon],
    weapon = weaponDefs[id],
    owned = !!save.weapons[id],
    card = document.querySelector(".weapon-card");
  card.classList.toggle("locked", !owned);
  card.style.setProperty("--wc", "#" + weapon.color.toString(16).padStart(6, "0"));
  getById("wIndex").textContent = `${ui.viewWeapon + 1}/${weaponOrder.length}`;
  getById("wName").innerHTML = (owned ? "" : iconSvg("lock", "inline")) + escapeHtml(weapon.name);
  getById("wBlurb").textContent = weapon.blurb;
  let burst = weapon.dmg * weapon.count + (weapon.explodeDmg || 0),
    [dps, crowdDps] = weapon.cardDps,
    range = weaponRange(weapon),
    segs = (value) => {
      let lit = clamp(Math.round(value), 1, 8);
      return (
        '<div class="segs">' +
        Array.from({ length: 8 }, (_, i) => `<i class="${i < lit ? "on" : ""}"></i>`).join("") +
        "</div>"
      );
    },
    dmgText =
      weapon.count > 1
        ? `${weapon.dmg}\xD7${weapon.count}`
        : weapon.explodeDmg
          ? `${weapon.dmg}+${weapon.explodeDmg}`
          : String(weapon.dmg);
  const traits = [`${dps} DPS`, `${crowdDps} vs crowd`];
  if (weapon.homing) traits.push("Homing");
  if (weapon.chain) traits.push(`Chains \xD7${weapon.chain}`);
  if (weapon.pierce >= 99) traits.push("Full Pierce");
  else if (weapon.pierce > 0) traits.push(`Pierce ${weapon.pierce}`);
  if (weapon.boomerang) traits.push("Boomerang");
  if (weapon.explode) traits.push("Splash Blast");
  if (weapon.burn) traits.push("Ignites");
  if (weapon.count > 1 && !weapon.burn) traits.push(`${weapon.count}-Pellet Fan`);
  const traitsEl = getById("wTraits");
  if (traitsEl) {
    traitsEl.innerHTML = traits.map((t) => `<span class="wc-trait">${escapeHtml(t)}</span>`).join("");
  }
  getById("wStats").innerHTML = `
    <div class="stat"><span class="k">DAMAGE</span><span class="v">${dmgText}</span>${segs((burst / 55) * 8)}</div>
    <div class="stat"><span class="k">RATE</span><span class="v">${weapon.rate.toFixed(1)}/s</span>${segs((weapon.rate / 6.5) * 8)}</div>
    <div class="stat"><span class="k">RANGE</span><span class="v">${Math.round(range)} m</span>${segs((range / 28) * 8)}</div>`;
  let buyBtn = getById("wBuy");
  buyBtn.hidden = owned;
  if (!owned) {
    buyBtn.innerHTML = `UNLOCK \xB7 <span class="shard-ico"></span>${weapon.cost}`;
    buyBtn.disabled = save.shards < weapon.cost;
  }
  getById("wPrev").disabled = ui.viewWeapon <= 0;
  getById("wNext").disabled = ui.viewWeapon >= weaponOrder.length - 1;
  ui.updatePlayState();
  // Preview locked weapons in 3D too so players can inspect what they are saving up for.
  ui.g.previewWeapon(id);
  ui.g.renderer?.markHomeViewDirty();
}

export function renderThreat(ui) {
  let save = ui.save,
    threat = threatLevels[ui.viewThreat],
    locked = ui.viewThreat > save.threatMax;
  getById("tName").textContent = threat.name;
  getById("tName").classList.toggle("hot", ui.viewThreat > 0);
  getById("tDesc").textContent = locked
    ? `Clear all ${RUN_WAVES} steps on ${threatLevels[ui.viewThreat - 1].name} to unlock`
    : threat.desc;
  getById("tPrev").disabled = ui.viewThreat <= 0;
  getById("tNext").disabled = ui.viewThreat >= Math.min(5, save.threatMax + 1);
  ui.updatePlayState();
}

export function updatePlayState(ui) {
  const { save } = ui;
  const graphicsReady = ui.g.graphicsReady;
  const previewLocked = !save.weapons[weaponOrder[ui.viewWeapon]] || ui.viewThreat > save.threatMax;
  const btn = getById("playBtn");
  getById("continueBtn").disabled = !graphicsReady;
  btn.disabled = !graphicsReady;
  const label = !ui.g.renderer
    ? "3D UNAVAILABLE"
    : !graphicsReady
      ? "WAITING FOR GRAPHICS…"
      : save.run
        ? "NEW RUN"
        : "PLAY";
  getById("playLabel").textContent = label;
  const loadout = getById("playLoadout");
  loadout.hidden = !graphicsReady || !previewLocked;
  if (!loadout.hidden) loadout.textContent = `${weaponDefs[save.weapon].name} · ${threatLevels[save.threat].name}`;
}

export function stepWeapon(ui, dir) {
  ui.g.store.syncForeign();
  const previous = ui.viewWeapon;
  ui.viewWeapon = clamp(ui.viewWeapon + dir, 0, weaponOrder.length - 1);
  if (ui.viewWeapon !== previous) ui.g.sound.play("equip");
  let id = weaponOrder[ui.viewWeapon];
  if (ui.save.weapons[id]) {
    ui.save.weapon = id;
    ui.g.store.save("weapon");
  }
  ui.renderWeapon();
}

export function stepThreat(ui, dir) {
  ui.g.store.syncForeign();
  ui.viewThreat = clamp(ui.viewThreat + dir, 0, Math.min(5, ui.save.threatMax + 1));
  if (ui.viewThreat <= ui.save.threatMax) {
    ui.save.threat = ui.viewThreat;
    ui.g.store.save("threat");
  }
  ui.renderThreat();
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
  ui.renderHome();
}

export function renderWorkshop(ui) {
  let save = ui.save;
  for (let el of document.querySelectorAll(".bankMirror")) el.textContent = formatCount(save.shards);
  let list = getById("wsList");
  const groups = [
    ["ward", "Health & Shield", "cat-ward"],
    ["arms", "Weapons", "cat-fire"],
    ["stride", "Movement", "cat-stride"],
    ["craft", "Run Help", "cat-fate"],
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
