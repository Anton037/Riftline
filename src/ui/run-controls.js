// Input bindings for the in-run menus and HUD editor.
import { upgradesById, craftLine } from "../data/upgrades.js";
import { KEEPSAKES } from "../data/keepsakes.js";
import { escapeHtml, getById } from "./dom.js";

// A craft in plain words, with its exact figures below where they say more
function craftWords(upgrade, level) {
  const line = craftLine(upgrade, level),
    exact = upgrade.desc(level);
  return `<p>${escapeHtml(line)}</p>${exact === line ? "" : `<p class="up-exact">${escapeHtml(exact)}</p>`}`;
}

export function bindRunControls({ ui, game, hudEditor }) {
  // ---- settings from the pause menu
  ui.click(getById("pauseSetBtn"), () => ui.openPauseSettings());

  ui.click(getById("sealBtn"), () => {
    ui.banishMode = !ui.banishMode;
    ui.renderCards(game.world);
  });

  // ---- the button layout editor
  if (hudEditor) ui.click(getById("hudEditBtn"), () => hudEditor.open());

  // ---- what each craft of the build does (pause menu)
  const info = getById("pauseUpInfo"),
    upInfo = (id, lv) => {
      const upgrade = upgradesById[id];
      if (!upgrade) return "";
      const tag = upgrade.boss
        ? "GUARDIAN REWARD"
        : upgrade.evo
          ? "MASTER CRAFT"
          : upgrade.repeat
            ? `\xD7${lv}`
            : `LV ${lv}/${upgrade.max}`;
      return `<b>${escapeHtml(upgrade.name)}</b> <span class="lv">${tag}</span>${craftWords(upgrade, Math.max(0, lv - 1))}`;
    };
  getById("pauseBuild").addEventListener("click", (ev) => {
    const button = ev.target.closest && ev.target.closest("[data-up], [data-keep]"),
      world = game.world;
    if (!button || !world) return;
    for (const el of getById("pauseBuild").querySelectorAll("[data-up], [data-keep]")) {
      const sel = el === button;
      el.classList.toggle("sel", sel);
      el.setAttribute("aria-pressed", String(sel));
    }
    const keepsake = KEEPSAKES[button.dataset.keep];
    if (keepsake)
      info.innerHTML = `<b>${escapeHtml(keepsake.name)}</b> <span class="lv">KEEPSAKE</span><p>${escapeHtml(keepsake.desc)}</p>`;
    else info.innerHTML = upInfo(button.dataset.up, world.up[button.dataset.up] || 0);
  });
}
