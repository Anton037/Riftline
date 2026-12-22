// Lantern Camp on the home screen (render/camp-view.js): little lantern labels float over the camp's props and open
// what each one stands for (the bench opens the Workshop, the lectern the Journal, the notice board the News, the jar
// shelf the Bestiary, the weapon rack the next weapon). And the Bestiary page itself: one creature at a time stands
// on the Keeper's plinth and turns slowly; creatures not met yet show only as a dark shape.
import { CAMP_SPOTS } from "../render/camp-view.js";
import { enemyDefs, RL_ENEMY_TIPS } from "../data/enemies.js";
import { weaponOrder } from "../data/weapons.js";
import { biomeList } from "../data/biomes.js";
import { escapeHtml, getById } from "./dom.js";

const BESTIARY = Object.keys(enemyDefs).filter((id) => !enemyDefs[id].boss);
const _p = { x: 0, y: 0, vis: false };

export function bindCamp(ui) {
  const box = getById("campSpots");
  if (box) {
    box.innerHTML = CAMP_SPOTS.map(
      (s) =>
        `<button class="camp-spot" data-spot="${s.id}" tabindex="-1" aria-hidden="true"><i></i><span>${escapeHtml(s.label)}</span></button>`,
    ).join("");
    for (const btn of box.querySelectorAll("[data-spot]")) {
      const spot = CAMP_SPOTS.find((s) => s.id === btn.dataset.spot);
      ui.click(btn, () => {
        if (spot.go === "weapon") ui.stepWeapon(ui.viewWeapon >= weaponOrder.length - 1 ? -ui.viewWeapon : 1);
        else if (spot.go === "bestiary") openBestiary(ui);
        else ui.show(spot.go);
      });
    }
  }
  ui.click(getById("bestPrev"), () => stepBestiary(ui, -1));
  ui.click(getById("bestNext"), () => stepBestiary(ui, 1));
}

// The rectangles of the home screen's own controls: a label is hidden while its point is under one of them
let blockers = [],
  blockersAt = -1;
function measureBlockers() {
  blockers = [...document.querySelectorAll("#home .home-panel, #home .bottom-nav, #home .topbar, #home .brand")]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0);
}

// Called every home frame after the renderer has drawn: moves each label over its prop
export function placeCampSpots(ui, renderer, now) {
  const box = getById("campSpots");
  if (!box || !renderer?.campView?.on) return;
  if (now - blockersAt > 500 || blockersAt < 0) {
    measureBlockers();
    blockersAt = now;
  }
  const W = renderer.w,
    H = renderer.h,
    buttons = box.children;
  for (let i = 0; i < CAMP_SPOTS.length; i++) {
    const s = CAMP_SPOTS[i],
      btn = buttons[i];
    if (!btn) continue;
    renderer.project(s.at[0], s.at[2], s.at[1], _p);
    // The label stands above its point: its whole box must stay clear of the page's own words and buttons
    const half = s.label.length * 4.8 + 16,
      tall = 46;
    let show = _p.vis && _p.x > 24 && _p.x < W - 24 && _p.y > 24 && _p.y < H - 24;
    if (show)
      for (const r of blockers)
        if (_p.x > r.left - half && _p.x < r.right + half && _p.y > r.top - 6 && _p.y < r.bottom + tall) {
          show = false;
          break;
        }
    if (btn.hidden !== !show) btn.hidden = !show;
    if (show) btn.style.transform = `translate(${Math.round(_p.x)}px, ${Math.round(_p.y)}px) translate(-50%, -100%)`;
  }
}

export function openBestiary(ui, id = null) {
  const seen = ui.save.seen;
  const first = BESTIARY.find((t) => seen["tip_enemy_" + t]) || BESTIARY[0];
  ui.bestiaryId = id && enemyDefs[id] ? id : ui.bestiaryId || first;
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
  const id = ui.bestiaryId,
    def = enemyDefs[id];
  if (!def) return;
  const met = !!ui.save.seen["tip_enemy_" + id],
    area = biomeList.find((b) => b.id === def.biome)?.name || "Every area",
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

export const BESTIARY_IDS = BESTIARY;

// Where the Bestiary's creature should stand on screen: in the middle of the space the card leaves free
let spotAt = -1,
  spot = null;
export function bestiaryViewSpot(now) {
  if (spot && now - spotAt < 400) return spot;
  spotAt = now;
  const card = document.querySelector("#bestiary .bestiary-card")?.getBoundingClientRect();
  const top = document.querySelector("#bestiary .topbar")?.getBoundingClientRect();
  const W = window.innerWidth,
    H = window.innerHeight;
  if (!card || card.width < 1) return (spot = null);
  const topEdge = top ? top.bottom : 0;
  spot =
    card.left > W * 0.45
      ? { x: card.left / 2, y: (topEdge + H) / 2 + 20 }
      : { x: W / 2, y: topEdge + (card.top - topEdge) * 0.6 };
  return spot;
}
