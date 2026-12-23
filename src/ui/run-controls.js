// Input bindings for the in-run menus and HUD editor.
import { upgradesById } from "../data/upgrades.js";
import { escapeHtml, getById } from "./dom.js";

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
      return `<b>${escapeHtml(upgrade.name)}</b> <span class="lv">${tag}</span><p>${escapeHtml(upgrade.desc(Math.max(0, lv - 1)))}</p>`;
    };
  getById("pauseBuild").addEventListener("click", (ev) => {
    const button = ev.target.closest && ev.target.closest("[data-up]"),
      world = game.world;
    if (!button || !world) return;
    for (const el of getById("pauseBuild").querySelectorAll("[data-up]")) {
      const sel = el === button;
      el.classList.toggle("sel", sel);
      el.setAttribute("aria-pressed", String(sel));
    }
    info.innerHTML = upInfo(button.dataset.up, world.up[button.dataset.up] || 0);
  });
}
