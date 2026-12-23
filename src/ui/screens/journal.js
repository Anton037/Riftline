import { enemyDefs, bossDefs, bossByBiome, RL_ENEMY_TIPS } from "../../data/enemies.js";
import { threatLevels, milestones, MASTERY_TIERS } from "../../data/progression.js";
import { formatTime, formatCount, rlAgo, GAME_VERSION } from "../../core/util.js";
import { upgradesById, upgradeList } from "../../data/upgrades.js";
import { weaponDefs, weaponOrder } from "../../data/weapons.js";
import { iconSvg, RL_BIOME_CARD } from "../presentation.js";
import { escapeHtml, getById } from "../dom.js";
import { logError } from "../../core/error-log.js";
import { biomeList, stepLabel } from "../../data/biomes.js";
import { MEDAL_NAMES } from "../../core/medals.js";
import { WHATS_NEW } from "../../data/whatsnew.js";
import { storyPages } from "../../data/story.js";
import { storyArt, ensureStoryDefs } from "../story-art.js";

function rlRenderHistory(history) {
  const el = document.getElementById("runHist");
  if (!el) return;
  if (!history.length) {
    el.innerHTML = '<p class="note">No runs yet. Your last 12 runs appear here.</p>';
    return;
  }
  const killerName = (id) =>
    id === "lava"
      ? "a lava vent"
      : id === "pollen"
        ? "a pollen puff"
        : id === "acid"
          ? "an acid pool"
          : id === "devil"
            ? "a dust devil"
            : id === "trap"
              ? "an arena trap"
              : id === "starfall"
                ? "a meteor"
                : id === "crucible"
                  ? "a crucible bomb"
                  : enemyDefs[id]
                    ? "a " + enemyDefs[id].name
                    : bossDefs[id]
                      ? bossDefs[id].name
                      : "";
  el.innerHTML = history
    .map((run) => {
      const icon = run.outcome === "win" ? "trophy" : run.outcome === "quit" ? "close" : "snuffedLantern",
        killer = run.outcome === "dead" ? killerName(run.killer) : "";
      const meta = [
        threatLevels[run.threat]?.name || "Normal",
        formatTime(run.time),
        formatCount(run.kills) + (run.kills === 1 ? " kill" : " kills"),
        "+" + formatCount(run.shards) + (run.shards === 1 ? " shard" : " shards"),
        killer && "by " + killer,
        run.outcome === "quit" && "abandoned",
      ]
        .filter(Boolean)
        .join(" · ");
      const build = (run.build || [])
        .map((id) => upgradesById[id]?.name)
        .filter(Boolean)
        .join(" · ");
      const weaponName = weaponDefs[run.weapon]?.name || String(run.weapon || "Lantern Gun");
      return `<div class="row panel hist ${run.outcome}"><div class="rico">${iconSvg(icon)}</div><div><b>${run.outcome === "win" ? "Victory" : stepLabel(run.wave, run.endless)}${run.endless ? " · Endless" : ""} · ${escapeHtml(weaponName)}</b><small>${escapeHtml(meta)}</small>${build ? `<small class="hist-build">${escapeHtml(build)}</small>` : ""}</div><span class="chip">${rlAgo(run.t)}</span></div>`;
    })
    .join("");
}

export function renderRecords(ui) {
  let save = ui.save,
    stats = save.stats;
  for (let el of document.querySelectorAll(".bankMirror")) el.textContent = formatCount(save.shards);
  const tab = ui.recTab || "milestones";
  for (const btn of document.querySelectorAll("#recTabs [data-rec-tab]")) {
    const active = btn.dataset.recTab === tab;
    btn.classList.toggle("on", active);
    btn.setAttribute("aria-selected", String(active));
    btn.tabIndex = active ? 0 : -1;
  }
  getById("recMilestonesPane").hidden = tab !== "milestones";
  getById("recChroniclePane").hidden = tab !== "chronicle";
  getById("recCodexPane").hidden = tab !== "codex";
  getById("recStoryPane").hidden = tab !== "story";

  if (tab === "story") {
    renderStoryList(ui, save);
  } else if (tab === "codex") {
    ui.renderCodex();
  } else if (tab === "chronicle") {
    renderChronicle(save, stats);
  } else {
    renderMilestones(ui, save);
  }
}

// The Story tab: every storybook page read so far, grouped by part of the tale; a tap reads it again
function renderStoryList(ui, save) {
  ensureStoryDefs();
  const all = storyPages(),
    read = all.filter((p) => save.seen?.[`story_${p.id}`]);
  const box = getById("storyList");
  if (!read.length) {
    box.innerHTML = `<p class="note">The tale begins with your first expedition.</p>`;
    return;
  }
  let html = "",
    group = "";
  for (const page of all) {
    if (page.group !== group) {
      group = page.group;
      html += `<h3 class="section-h">${escapeHtml(group)}</h3>`;
    }
    const known = read.includes(page);
    html += known
      ? `<button class="story-card" data-story="${escapeHtml(page.id)}">${storyArt(page.art)}<span>${escapeHtml(page.text)}</span></button>`
      : `<div class="story-card unread" aria-label="Not reached yet"><span>A page you have not reached yet.</span></div>`;
  }
  box.innerHTML = html;
  for (const btn of box.querySelectorAll("[data-story]")) {
    ui.click(btn, () => {
      const at = read.findIndex((p) => p.id === btn.dataset.story);
      ui.openStory(read.slice(at), { eyebrow: "FROM YOUR JOURNAL", lastLabel: "Close" });
    });
  }
}

function renderChronicle(save, stats) {
  let bossKills = Object.values(stats.bosses).reduce((sum, count) => sum + count, 0),
    cells = [
      ["Runs", stats.runs],
      ["Best step", stats.bestWave || "\u2014"],
      ["Clears", stats.clears],
      ["Kills", formatCount(stats.kills)],
      ["Guardians felled", bossKills],
      ["Highest trial", stats.bestClearThreat >= 0 ? threatLevels[stats.bestClearThreat].name : "\u2014"],
      ["Time played", formatTime(stats.playTime)],
      ["Fastest clear", stats.bestTime > 0 ? formatTime(stats.bestTime) : "\u2014"],
      ["Shards earned", formatCount(stats.shardsEarned)],
      ["Longest combo", stats.bestCombo ? "\xD7" + formatCount(stats.bestCombo) : "\u2014"],
    ];
  getById("statGrid").innerHTML = cells
    .map(
      ([label, value]) =>
        `<div class="cell"><div class="k">${escapeHtml(label)}</div><div class="v">${escapeHtml(value)}</div></div>`,
    )
    .join("");

  try {
    rlRenderHistory(save.history);
  } catch (err) {
    logError("history", err);
  }
}

// Each milestone gets its own icon and, where it counts something, how far along the player is.
const MS_BOSS_ICON = {
  blossomStag: "leaf",
  mossQueen: "mossHelpers",
  iceCrystal: "snow",
  sandDragon: "wing",
  emberKing: "fireBellows",
  starHeart: "star",
};
const bossKills = (save) => Object.values(save.stats.bosses || {}).reduce((sum, count) => sum + count, 0);
function milestoneLook(ms, save) {
  const id = ms.id,
    st = save.stats,
    goal = Number((id.match(/(\d+)k?$/) || [])[1]) * (id.endsWith("k") ? 1000 : 1);
  if (MS_BOSS_ICON[id]) return { icon: MS_BOSS_ICON[id] };
  if (id.startsWith("kills")) return { icon: "crosshair", cur: st.kills, goal };
  if (id.startsWith("wave")) return { icon: "map", cur: st.bestWave, goal };
  if (id.startsWith("combo")) return { icon: "rate", cur: st.bestCombo, goal };
  if (id.startsWith("bosses")) return { icon: "target", cur: bossKills(save), goal };
  if (id === "clears5") return { icon: "trophy", cur: st.clears, goal: 5 };
  if (id.startsWith("evolve")) return { icon: "forgeGift", cur: st.evolved, goal: goal || 1 };
  // bestClearThreat is -1 before the first clear: the bar showed "-1 / 2"
  if (id.startsWith("threat")) return { icon: "collapse", cur: Math.max(0, st.bestClearThreat ?? 0), goal };
  if (id === "shards100k") return { icon: "shard", cur: st.shardsEarned, goal: 100000 };
  if (id === "arsenal")
    return {
      icon: "burst",
      cur: Object.keys(weaponDefs).filter((w) => save.weapons[w]).length,
      goal: Object.keys(weaponDefs).length,
    };
  if (id === "allweapons" || id === "weaponClear10")
    return {
      icon: "burst",
      cur: Object.values(st.clearsBy || {}).filter((count) => count > 0).length,
      goal: id === "allweapons" ? Object.keys(weaponDefs).length : 4,
    };
  return {
    icon: { flawless: "shield", legend: "star", maxed: "wrench", allbiomes: "map", clear: "trophy" }[id] || "trophy",
  };
}

function renderMilestones(ui, save) {
  const readyIds = ui.g.claimable(),
    readySet = new Set(readyIds),
    totalReadyReward = readyIds.reduce((sum, id) => sum + (milestones.find((m) => m.id === id)?.reward || 0), 0),
    claimAllBtn = getById("claimAllBtn");
  if (claimAllBtn) {
    claimAllBtn.hidden = readyIds.length < 1;
    claimAllBtn.innerHTML = `Claim All (${readyIds.length}) \xB7 <span class="shard-ico"></span>${formatCount(totalReadyReward)}`;
  }
  const ordered = milestones
    .filter((m) => !m.mastery)
    .sort((a, b) => {
      const rank = (m) => (readySet.has(m.id) ? 0 : save.milestones[m.id] ? 2 : 1);
      return rank(a) - rank(b);
    });
  let list = getById("msList");
  list.innerHTML =
    ordered
      .map((ms) => {
        let done = !!save.milestones[ms.id],
          ready = readySet.has(ms.id),
          action = done
            ? `<span class="chip">${iconSvg("check")}DONE</span>`
            : ready
              ? `<button class="btn buy" data-claim="${ms.id}"><span class="shard-ico"></span>${ms.reward}</button>`
              : `<span class="chip"><span class="shard-ico"></span>${ms.reward}</span>`;
        const look = milestoneLook(ms, save);
        const counted = !done && !ready && look.goal > 1 && Number.isFinite(look.cur);
        const progress = counted
          ? `<span class="ms-prog" style="--p:${Math.min(1, Math.max(0, look.cur / look.goal)).toFixed(3)}"><i></i><em>${formatCount(Math.min(look.cur, look.goal))} / ${formatCount(look.goal)}</em></span>`
          : "";
        return `<div class="row panel ms ${done ? "done" : ready ? "claim" : "open"}"><div class="rico">${iconSvg(look.icon)}${done ? `<span class="ms-tick">${iconSvg("check")}</span>` : ""}</div><div><b>${escapeHtml(ms.name)}</b><small>${escapeHtml(ms.desc)}</small>${progress}</div>${action}</div>`;
      })
      .join("") + renderMastery(save, readySet);
  for (let btn of list.querySelectorAll("[data-claim]")) ui.click(btn, () => ui.claim(btn.dataset.claim));
}

/* 5.15.0: Weapon mastery, one row per weapon with its three goals (Steady Hand, Trusted, Master). A goal shows a
   tick once claimed, a claim button once reached, and otherwise its reward; the line under the name says what to do
   next. */
function renderMastery(save, readySet) {
  const rows = weaponOrder
    .map((weapon) => {
      const def = weaponDefs[weapon],
        goals = milestones.filter((m) => m.mastery === weapon).sort((a, b) => a.tier - b.tier),
        claimed = goals.filter((m) => save.milestones[m.id]).length,
        next = goals.find((m) => !save.milestones[m.id] && !readySet.has(m.id)),
        best = save.stats.bestBy?.[weapon] || 0,
        owned = !!save.weapons?.[weapon],
        line = next
          ? `${next.desc}${best ? ` \u00b7 best step ${best}` : ""}`
          : claimed === goals.length
            ? "Mastered"
            : "Claim your reward";
      const chips = goals
        .map((m) => {
          const done = !!save.milestones[m.id],
            ready = readySet.has(m.id);
          if (done)
            return `<span class="chip mst done" title="${escapeHtml(m.desc)}">${iconSvg("check")}${escapeHtml(m.title)}</span>`;
          if (ready)
            return `<button class="btn buy small mst" data-claim="${m.id}" title="${escapeHtml(m.desc)}">${escapeHtml(m.title)} <span class="shard-ico"></span>${m.reward}</button>`;
          return `<span class="chip mst" title="${escapeHtml(m.desc)}">${escapeHtml(m.title)} <span class="shard-ico"></span>${m.reward}</span>`;
        })
        .join("");
      const state = claimed === goals.length ? "done" : goals.some((m) => readySet.has(m.id)) ? "claim" : "open";
      return `<div class="row panel ms mastery ${state}${owned ? "" : " locked"}"><div class="rico">${iconSvg("burst")}<span class="mst-pips" aria-label="${claimed} of ${goals.length} mastered">${goals.map((m) => `<i class="${save.milestones[m.id] ? "on" : ""}"></i>`).join("")}</span></div><div><b>${escapeHtml(def.name)}</b><small>${escapeHtml(owned ? line : "Unlock it on the home screen first")}</small><div class="mst-goals">${chips}</div></div></div>`;
    })
    .join("");
  return `<div class="ms-group"><b>Weapon mastery</b><small>${MASTERY_TIERS.length} goals for every weapon</small></div>${rows}`;
}

export function renderCodex(ui) {
  const box = getById("codexList");
  if (!box) return;
  const save = ui.save,
    sub = ui.codexTab || "areas";
  for (const btn of document.querySelectorAll("#codexSubtabs [data-codex-tab]")) {
    const selected = btn.dataset.codexTab === sub;
    btn.classList.toggle("on", selected);
    btn.setAttribute("aria-pressed", String(selected));
  }
  if (sub === "areas") {
    box.innerHTML = biomeList
      .map((biome) => {
        const bossId = bossByBiome[biome.id],
          boss = bossDefs[bossId],
          kills = save.stats.bosses?.[bossId] || 0,
          medal = save.stats.medals?.[bossId],
          medalText = medal
            ? `${MEDAL_NAMES[medal.medal] || "Medal"} (${medal.secs}s)`
            : kills
              ? `${kills} felled`
              : "Unbeaten";
        return `<div class="codex-card"><div class="codex-head"><b>${escapeHtml(biome.name)}</b><span class="codex-tag">${escapeHtml(biome.tag || "Land")}</span></div><p>${escapeHtml(RL_BIOME_CARD[biome.id] || "")}</p><div class="codex-meta">Guardian: ${escapeHtml(boss ? boss.name : "\u2014")} \xB7 ${escapeHtml(medalText)}</div></div>`;
      })
      .join("");
  } else if (sub === "enemies") {
    const bossCards = Object.entries(bossDefs)
      .map(([id, b]) => {
        const kills = save.stats.bosses?.[id] || 0,
          medal = save.stats.medals?.[id],
          meta = medal
            ? `${kills} felled \xB7 Best ${MEDAL_NAMES[medal.medal]} (${medal.secs}s)`
            : kills
              ? `${kills} felled`
              : "Awaiting challenge";
        return `<div class="codex-card"><div class="codex-head"><b>${escapeHtml(b.name)}</b><span class="codex-tag">Guardian</span></div><p>${escapeHtml(b.title)}</p><div class="codex-meta">${escapeHtml(meta)}</div></div>`;
      })
      .join("");
    const foeCards = Object.entries(enemyDefs)
      .map(([id, e]) => {
        const seen = !!save.seen["tip_enemy_" + id];
        const tip = RL_ENEMY_TIPS[id] || "A creature the rift has troubled.";
        const area = e.biome && biomeList.find((b) => b.id === e.biome)?.name;
        return `<div class="codex-card${seen ? "" : " undiscovered"}"><div class="codex-head"><b>${escapeHtml(e.name)}</b><span class="codex-tag">${escapeHtml(area || "Enemy")}</span></div><p>${escapeHtml(tip)}</p><button class="btn small ghost codex-3d" data-bestiary="${id}">${seen ? "See it in camp" : "See its shape"}</button></div>`;
      })
      .join("");
    box.innerHTML = bossCards + foeCards;
    for (const btn of box.querySelectorAll("[data-bestiary]"))
      ui.click(btn, () => ui.openBestiary(btn.dataset.bestiary));
  } else {
    const evos = upgradeList.filter((u) => u.evo);
    box.innerHTML = evos
      .map((u) => {
        const recipe = Object.entries(u.evo)
          .map(([reqId, lv]) => `${upgradesById[reqId]?.name || reqId} Lv ${lv}`)
          .join(" + ");
        const wTag = u.weapon && weaponDefs[u.weapon] ? weaponDefs[u.weapon].name : "Any Weapon";
        return `<div class="codex-card"><div class="codex-head"><b>${escapeHtml(u.name)}</b><span class="codex-tag">${escapeHtml(wTag)}</span></div><p>${escapeHtml(u.desc(0))}</p><div class="codex-meta">Requires: ${escapeHtml(recipe)}</div></div>`;
      })
      .join("");
  }
}

export function claim(ui, id) {
  ui.g.store.syncForeign();
  let save = ui.save,
    ms = milestones.find((milestone) => milestone.id === id);
  if (!(!ms || save.milestones[id] || !ms.test(save))) {
    save.milestones[id] = true;
    save.shards += ms.reward;
    ui.g.store.save("claim");
    ui.g.sound.play("milestone");
    ui.toast(`${ms.name}: +${ms.reward} shards`, "gold");
    ui.renderRecords();
  }
}

export function claimAll(ui) {
  ui.g.store.syncForeign();
  const save = ui.save,
    ready = ui.g.claimable();
  if (!ready.length) return;
  let total = 0;
  for (const id of ready) {
    const ms = milestones.find((m) => m.id === id);
    if (ms && !save.milestones[id]) {
      save.milestones[id] = true;
      save.shards += ms.reward;
      total += ms.reward;
    }
  }
  ui.g.store.save("claim-all");
  ui.g.sound.play("milestone");
  ui.toast(`Claimed ${ready.length} milestones: +${formatCount(total)} shards`, "gold");
  ui.renderRecords();
}

// the What's new tab: opening it marks this version's notes as read (the badge on the home screen goes away)

export function renderNews(ui) {
  getById("newsList").innerHTML = WHATS_NEW.map(
    (entry, i) =>
      `<article class="news-card"><div class="news-card-head"><span class="news-ver">v${escapeHtml(entry.version)}${i === 0 ? " · Latest" : ""}</span><h3>${escapeHtml(entry.title)}</h3></div><ul class="news-list">${entry.items.map((t) => `<li>${escapeHtml(t)}</li>`).join("")}</ul></article>`,
  ).join("");
  const key = "news_" + GAME_VERSION;
  if (!ui.save.seen[key]) {
    ui.save.seen[key] = true;
    ui.g.store.save("news");
  }
}
