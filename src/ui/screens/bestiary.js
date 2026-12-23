// The Bestiary: one creature at a time stands in the Keeper's place in the camp (render/camp-view.js) and turns
// slowly; creatures not met yet show only as a dark shape.
import { enemyDefs, RL_ENEMY_TIPS } from "../../data/enemies.js";
import { biomeList } from "../../data/biomes.js";
import { getById } from "../dom.js";

const BESTIARY = Object.keys(enemyDefs).filter((id) => !enemyDefs[id].boss);

export function bindBestiary(ui) {
  ui.click(getById("bestPrev"), () => stepBestiary(ui, -1));
  ui.click(getById("bestNext"), () => stepBestiary(ui, 1));
}

// Opens the page on one creature, or where it was left
export function openBestiary(ui, id = null) {
  if (enemyDefs[id]) ui.bestiaryId = id;
  ui.show("bestiary");
}

export function stepBestiary(ui, dir) {
  const i = BESTIARY.indexOf(ui.bestiaryId);
  ui.bestiaryId = BESTIARY[(i + dir + BESTIARY.length) % BESTIARY.length];
  renderBestiary(ui);
}

// The creature the camp should show (main.js passes it to the renderer)
export function bestiarySpecimen(ui) {
  if (ui.screen !== "bestiary" || !ui.bestiaryId) return null;
  return { type: ui.bestiaryId, hidden: !ui.save.seen["tip_enemy_" + ui.bestiaryId] };
}

export function renderBestiary(ui) {
  ui.bestiaryId ||= BESTIARY.find((t) => ui.save.seen["tip_enemy_" + t]) || BESTIARY[0];
  const id = ui.bestiaryId,
    def = enemyDefs[id];
  if (!def) return;
  const met = !!ui.save.seen["tip_enemy_" + id],
    area = biomeList.find((b) => b.id === def.biome)?.name || "Every land",
    metCount = BESTIARY.filter((t) => ui.save.seen["tip_enemy_" + t]).length;
  getById("bestIndex").textContent = `${BESTIARY.indexOf(id) + 1} OF ${BESTIARY.length} · ${metCount} MET`;
  getById("bestName").textContent = met ? def.name : "Not met yet";
  getById("bestArea").textContent = met ? area : `Somewhere in ${area}`;
  getById("bestTip").textContent = met
    ? RL_ENEMY_TIPS[id] || ""
    : "Its shape is all the Keeper knows. Meet it on the road to fill in this page.";
  const bar = (v, max) => {
    const n = Math.max(1, Math.min(8, Math.round((v / max) * 8)));
    return `<span class="bars">${"<i class=on></i>".repeat(n)}${"<i></i>".repeat(8 - n)}</span>`;
  };
  getById("bestStats").innerHTML = met
    ? `<div><b>Toughness</b>${bar(def.hp, 140)}</div><div><b>Speed</b>${bar(def.speed, 6)}</div><div><b>Bite</b>${bar(def.dmg || 0, 26)}</div>`
    : "";
}
