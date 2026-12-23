import { getById } from "./dom.js";
import { setBiomeTheme } from "./presentation.js";
import { clamp, formatCount, formatTime } from "../core/util.js";
import { enemyDefs, bossDefs } from "../data/enemies.js";
import { WAVES_PER_BIOME } from "../data/biomes.js";
import { LAND_GOALS } from "../data/road.js";
import { lampsLit } from "../core/goals.js";
import { MUTATORS } from "../core/mutators.js";

export function showHud(ui, on) {
  if (on) document.activeElement?.blur?.();
  getById("hud").hidden = !on;
  getById("hud").style.visibility = "";
  getById("vignette").classList.remove("low");
  getById("touch").hidden = !on;
  if (!on) {
    getById("bossBar").hidden = true;
  }
  getById("hudNotices").replaceChildren();
  ui.comboPopEl?.remove();
  window.__riftUpdateDeviceProfile?.();
  ui.hudCache = {};
  if (on) {
    ui.later = [];
    getById("toasts").replaceChildren();
  }
  // 2.5.0 D: the end of a run hides the title cards like the banner
  ui.clearTitleCard();
}

export function previewHud(ui) {
  getById("hpNum").textContent = "100/100";
  const fill = getById("hpFill");
  fill.style.transform = "scaleX(1)";
  fill.parentElement.classList.remove("low", "heal");
  getById("waveLabel").textContent = "Land 1 \u00b7 1/7";
  getById("waveSub").textContent = "";
  for (const id of ["shieldPip", "hudFoes", "waveProg"]) getById(id).hidden = true;
  getById("buffs").replaceChildren();
  ui.buffNodes.clear();
  getById("bossName").textContent = "Guardian";
  getById("bossPhase").textContent = "";
  getById("bossTicks").replaceChildren();
  for (const id of ["bossFill", "bossLag"]) getById(id).style.transform = "scaleX(1)";
  ui.hudCache = {};
}

export function hud(ui, world) {
  let cache = ui.hudCache,
    player = world.player,
    stats = world.stats,
    update = (key, value, apply) => {
      if (cache[key] !== value) {
        cache[key] = value;
        apply(value);
      }
    },
    biomeId = world.arena?.biome?.id || "",
    hp = Math.max(0, Math.ceil(player.hp));
  if (ui.later.length && world.state === "fight" && !getById("hudNotices").firstChild) ui.showLater();
  update("biome", biomeId, (id) => {
    setBiomeTheme(id);
  });
  update("hp", hp + "/" + stats.maxHp, (text) => {
    getById("hpNum").textContent = text;
  });
  let hpFrac = clamp(player.hp / stats.maxHp, 0, 1);
  // One lag ghost was enough (the boss keeps its) - the hull is bar + number now
  update("hpf", Math.round(hpFrac * 100), () => {
    getById("hpFill").style.transform = `scaleX(${hpFrac})`;
    getById("hpFill").parentElement.classList.toggle("low", hpFrac < 0.25);
  });
  update("shieldOn", stats.shieldCd > 0, (on) => {
    getById("shieldPip").hidden = !on;
  });
  if (stats.shieldCd > 0) {
    update("shield", player.shield ? 100 : Math.round((player.shieldT / stats.shieldCd) * 20) * 5, (pct) => {
      getById("shieldPip").style.setProperty("--p", pct + "%");
      getById("shieldPip").classList.toggle("ready", pct >= 100);
    });
  }
  if (cache.hpVal != null && player.hp > cache.hpVal + 0.5) {
    let bar = getById("hpFill").parentElement;
    bar.classList.remove("heal");
    requestAnimationFrame(() => bar.classList.add("heal"));
  }
  cache.hpVal = player.hp;
  ui.buffs(world);
  update("low", player.alive && hpFrac < 0.25, (low) => {
    getById("vignette").classList.toggle("low", low);
  });
  update("shards", world.shards, (shards) => {
    getById("runShards").textContent = formatCount(shards);
    let chip = getById("shardChip");
    if (cache.shardsSeen) {
      let now = performance.now();
      if (now - (cache.shardBump || 0) > 450) {
        cache.shardBump = now;
        chip.classList.remove("bump");
        requestAnimationFrame(() => chip.classList.add("bump"));
      }
    }
    cache.shardsSeen = true;
  });
  // where the Keeper is on the Lantern Road: the land of the journey and the step within it
  const land = Math.floor((world.wave - 1) / WAVES_PER_BIOME) + 1,
    step = ((world.wave - 1) % WAVES_PER_BIOME) + 1;
  const where = world.endless
    ? `Endless \u00b7 ${step}/${WAVES_PER_BIOME}`
    : `Land ${land} \u00b7 ${step}/${WAVES_PER_BIOME}`;
  update("wave", where, () => {
    getById("waveLabel").textContent = where;
  });
  const goal = world.goal;
  let sub =
    world.state === "cleared"
      ? goal?.done
        ? "Goal complete"
        : "Cleared"
      : goal && !goal.done
        ? goal.kind === "lamps"
          ? `Lanterns ${lampsLit(goal)}/${goal.lamps.length}`
          : `Hold ${Math.ceil(goal.left)}s`
        : world.stopKind === "rift" && world.state === "fight"
          ? "Rift-touched"
          : "";
  update("sub", sub, (text) => {
    getById("waveSub").textContent = text;
  });
  let showProg = world.state === "fight" && !world.boss && !world.bossPending && (world.planTotal > 0 || !!goal);
  update("progOn", showProg, (on) => {
    getById("waveProg").hidden = !on;
  });
  let foesLeft = 0;
  if (showProg) {
    foesLeft = world.enemies.length + world.markers.length + Number(!!world.championPending);
    for (let i = world.planIdx; i < world.plan.length; i++) {
      const group = world.plan[i];
      foesLeft += group.members.length - (group.placed || 0);
    }
    // a goal fight fills the bar with the goal, not the enemies (they keep coming until it is met)
    const def = goal && LAND_GOALS[goal.land]?.[goal.kind];
    let progress = goal
      ? goal.kind === "lamps"
        ? clamp(goal.lamps.reduce((sum, l) => sum + l.p, 0) / Math.max(1, goal.lamps.length), 0, 1)
        : clamp(1 - goal.left / Math.max(1, def?.secs || 1), 0, 1)
      : clamp(1 - foesLeft / Math.max(world.planTotal, foesLeft), 0, 1);
    update("prog", Math.round(progress * 50), () => {
      getById("waveProgFill").style.transform = `scaleX(${progress})`;
    });
  }
  update("timer", Math.floor(world.time), (secs) => {
    const el = getById("hudTimer");
    if (el) el.textContent = formatTime(secs);
  });
  update("enemies", showProg ? foesLeft : -1, (n) => {
    const el = getById("hudFoes");
    if (!el) return;
    el.hidden = n <= 0;
    if (n > 0) el.textContent = `${n} left`;
  });
  update("autoPill", !!ui.save.settings.autoFire, (on) => {
    const el = getById("hudAutoPill");
    if (el) el.hidden = !on;
  });
  let boss = world.boss || (world.champion && !world.champion.dead ? world.champion : null);
  // The Guardian's title card names it during the intro: the bar comes in as the card leaves, not under it
  update("bossOn", !!boss && !(world.boss && ui.g?.intro), (on) => {
    getById("bossBar").hidden = !on;
  });
  if (boss) {
    update("bossName", boss.type + (boss.enraged ? "!" : "") + (boss.champion ? "c" : ""), () => {
      const def = boss.champion ? null : bossDefs[boss.type];
      getById("bossName").textContent = def ? def.name : `${enemyDefs[boss.type].name} Champion`;
      getById("bossTitle").textContent = def?.title || "";
      const color = def?.color ?? enemyDefs[boss.type]?.color;
      getById("bossBar").style.setProperty(
        "--bc",
        color != null ? "#" + ((Number(color) >>> 0) & 0xffffff).toString(16).padStart(6, "0") : "var(--amber)",
      );
    });
    const phase = boss.openT > 0 ? "Open" : boss.enraged ? `Phase ${boss.phaseN}` : boss.champion ? "Rallying" : "";
    update("bossPhase", phase, (text) => {
      getById("bossPhase").textContent = text;
    });
    update("bossF", Math.round((boss.hp / boss.maxHp) * 100), (value) => {
      getById("bossFill").style.transform = `scaleX(${clamp(value / 100, 0, 1)})`;
      getById("bossLag").style.transform = `scaleX(${clamp(value / 100, 0, 1)})`;
    });
    update("bossTicks", boss.champion ? "champ" : boss.type, (type) => {
      getById("bossTicks").innerHTML =
        type === "champ"
          ? ""
          : type === "starHeart"
            ? '<s style="left:66%"></s><s style="left:33%"></s>'
            : '<s style="left:50%"></s>';
    });
  }
  let combo = world.combo >= 5 ? world.combo : 0;
  update("combo", combo, (combo) => {
    getById("combo").hidden = !combo;
    if (combo) {
      getById("comboN").textContent = "\xD7" + combo;
      getById("combo").classList.toggle("hot", combo >= 25);
    }
  });
  if (combo) {
    const comboMax = 2.2 + 0.5 * (stats.surge || 0);
    update("comboT", Math.round((world.comboT / comboMax) * 44), (value) => {
      getById("comboBar").style.transform = `scaleX(${clamp(value / 44, 0, 1)})`;
    });
  }
  const dashN = player.dashN | 0,
    dashMax = Math.max(1, stats.dashCharges | 0);
  update("dashPips", dashN + "/" + dashMax, () => {
    const pips = getById("dashPips"),
      btn = getById("dashBtn");
    if (pips) {
      pips.hidden = dashMax <= 1;
      while (pips.children.length < dashMax) {
        pips.appendChild(document.createElement("i"));
      }
      while (pips.children.length > dashMax) {
        pips.lastChild.remove();
      }
      for (let i = 0; i < pips.children.length; i++) {
        pips.children[i].classList.toggle("on", i < dashN);
      }
    }
    btn.classList.toggle("multi", dashMax > 1);
    btn.setAttribute(
      "aria-label",
      dashMax > 1 ? `Dash, ${dashN} of ${dashMax} ready` : dashN > 0 ? "Dash, ready" : "Dash, cooling down",
    );
  });
  let dashPct = dashN >= dashMax || !(stats.dashCd > 0) ? 0 : Math.round((player.dashCdT / stats.dashCd) * 20) * 5;
  // The ring (and the dimmed tint) say the cooldown - the per-decisecond seconds text is gone
  update("dash", dashPct + ":" + (dashN <= 0 ? 1 : 0), () => {
    let btn = getById("dashBtn");
    btn.style.setProperty("--q", 100 - dashPct + "%");
    let cooling = dashN <= 0 && dashPct > 0;
    if (btn.classList.contains("cooling") && !cooling) {
      btn.classList.remove("pop");
      requestAnimationFrame(() => btn.classList.add("pop"));
      if (world.state === "fight") {
        ui.g.sound.play("ready");
      }
    }
    btn.classList.toggle("cooling", cooling);
  });
  let fireBurst = Math.floor(player.fireBurst / 5) * 5;
  update("fireBurst", fireBurst, (pct) => {
    getById("fireBurstBtn").style.setProperty("--p", pct + "%");
    getById("fireBurstBtn").classList.toggle("ready", pct >= 100);
  });
  update("fireBurstReady", fireBurst >= 100, (ready) => {
    getById("fireBurstBtn").setAttribute("aria-label", ready ? "Fire Burst, ready" : "Fire Burst, charging");
  });
  // Gadget charges as pips, recharge ring from gadgetT/gadgetCd
  const gadgetN = player.gadgetN | 0,
    gadgetMax = stats.gadgetMax | 0;
  update("gravityBellPips", gadgetN + "/" + gadgetMax, () => {
    const pips = getById("gravityBellPips");
    while (pips.children.length < gadgetMax) {
      pips.appendChild(document.createElement("i"));
    }
    while (pips.children.length > gadgetMax) {
      pips.lastChild.remove();
    }
    for (let i = 0; i < pips.children.length; i++) {
      pips.children[i].classList.toggle("on", i < gadgetN);
    }
    const btn = getById("gravityBellBtn");
    btn.classList.toggle("empty", gadgetN <= 0);
    btn.setAttribute("aria-label", `Throw Gravity Bell, ${gadgetN} of ${gadgetMax} ready`);
  });
  const gadgetPct =
    gadgetN >= gadgetMax || !(stats.gadgetCd > 0)
      ? 100
      : Math.round(clamp(1 - player.gadgetT / stats.gadgetCd, 0, 1) * 20) * 5;
  update("gadgetRing", gadgetPct, (pct) => {
    let btn = getById("gravityBellBtn");
    // The pips say how many charges are ready - the ring only speaks while one recharges
    btn.querySelector(".ring").hidden = pct >= 100;
    btn.style.setProperty("--q", pct + "%");
  });
}

export function buffs(ui, world) {
  let player = world.player,
    stats = world.stats,
    chips = [];
  if (player.onIce && world.state === "fight") {
    chips.push(["ice", "ICE", "#bff4ff", -1]);
  }
  if (player.inAcid && world.state === "fight") {
    chips.push(["acid", "ACID", "#86f8ba", -1]);
  }
  if (player.inDevil && world.state === "fight") {
    chips.push(["devil", "WHIRLWIND", "#ffe9c4", -1]);
  }
  if (player.corrodeT > 0) {
    chips.push(["corrode", "CORRODED", "#86f8ba", player.corrodeT / 2.2]);
  }
  if (player.singeT > 0) {
    chips.push(["singe", "SINGED", "#ff9d5c", player.singeT / 2.0]);
  }
  if (player.dazeT > 0) {
    chips.push(["daze", "DAZED", "#ffe59e", player.dazeT / 1.5]);
  }
  if (player.slowT > 0) {
    if (player.slowKind === "shock") chips.push(["shock", "SHOCKED", "#ffe98a", player.slowT / 0.9]);
    else if (player.slowKind === "pollen") chips.push(["pollen", "SNEEZY", "#ffe27a", player.slowT / 0.9]);
    else if (player.slowKind === "tangle") chips.push(["tangle", "TANGLED", "#9fe07a", player.slowT / 0.75]);
    else if (player.slowKind === "acid") chips.push(["acidSlow", "SLOWED", "#86f8ba", player.slowT / 1.4]);
    else if (player.slowKind === "burn") chips.push(["burnSlow", "BURNED", "#ff9d5c", player.slowT / 1.2]);
    else if (player.slowKind === "glass") chips.push(["glassSlow", "GLARED", "#ffe59e", player.slowT / 1.3]);
    else chips.push(["chill", "CHILLED", "#aee8ff", player.slowT / 1.6]);
  }
  if (stats.killStreak && player.rushN > 0) {
    chips.push(["rush", `HASTE \xD7${player.rushN}`, "#f08e70", player.rushT / 4]);
  }
  if (player.grazeT > 0) {
    chips.push(["graze", "PERFECT GRAZE", "#ffd872", player.grazeT / 1.5]);
  }
  if (world.chronoT > 0) {
    chips.push(["timeDash", "SLOW TIME", "#bacfd9", world.chronoT / 1.1]);
  }
  if ((world.ws.revive || 0) > 0 && !world.revived) {
    chips.push(["life", "SECOND CHANCE", "#abd397", -1]);
  }
  if (world.barrierT > 0) {
    chips.push(["barrier", "SHIELD", "#b5dcdc", world.barrierT / Math.max(1, stats.barrierT || 1)]);
  }
  for (const [id, level] of Object.entries(world.mods || {}))
    if (MUTATORS[id])
      chips.push(["mut-" + id, MUTATORS[id].name + (level > 1 ? " " + "I".repeat(level) : ""), MUTATORS[id].color, -1]);
  const on = world.state === "fight" && player.alive;
  if (on && stats.slip && player.slipT > 0) {
    chips.push(["slip", "DASH BOOST", "#a7d1bf", player.slipT / 1.0]);
  }
  if (on && player.tributeT > 0) {
    chips.push(["ingot", "POWER+", "#ffb86c", player.tributeT / 4.0]);
  }
  const row = (ui.buffRow ??= getById("buffs"));
  const nodes = ui.buffNodes;
  let next = row.firstElementChild;
  for (const [id, text, color, time] of chips) {
    let el = nodes.get(id);
    if (!el) {
      el = document.createElement("span");
      el.className = "buff";
      el.dataset.b = id;
      el.append(document.createTextNode(""), document.createElement("i"));
      nodes.set(id, el);
    }
    if (el.firstChild.data !== text) el.firstChild.data = text;
    if (el._color !== color) {
      el._color = color;
      el.style.setProperty("--bc", color);
    }
    const bar = el.lastElementChild;
    const step = time < 0 ? -1 : Math.round(clamp(time, 0, 1) * 20);
    if (el._step !== step) {
      el._step = step;
      bar.hidden = step < 0;
      if (step >= 0) bar.style.transform = `scaleX(${step / 20})`;
    }
    if (el === next) next = el.nextElementSibling;
    else row.insertBefore(el, next);
  }
  while (next) {
    const after = next.nextElementSibling;
    nodes.delete(next.dataset.b);
    next.remove();
    next = after;
  }
}

export function coverHud(ui, on) {
  getById("hud").style.visibility = on ? "hidden" : "";
  if (on) {
    getById("hudNotices").replaceChildren();
    ui.comboPopEl?.remove();
    getById("performanceOverlay").hidden = true;
    getById("banner").innerHTML = "";
    clearTimeout(ui.bannerT);
    ui.clearTitleCard();
  }
}

export function actionFlash(ui, action, kind) {
  const btn = getById(action + "Btn");
  btn.classList.remove(kind);
  requestAnimationFrame(() => btn.classList.add(kind));
}

export function hurtFlash(ui) {
  let el = getById("flash");
  el.classList.add("on");
  requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove("on")));
}
