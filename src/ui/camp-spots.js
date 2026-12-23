// Lantern Camp's buttons. The main menu has no panels: each button is a real, focusable control that lies exactly over
// a prop of the 3D camp (render/camp-view.js) with only a small label of its own, so the prop itself is what is
// pressed. Pointing at one lifts and lights the prop. The rack and the candles have a close-up each, where every
// weapon and every candle is a button in the same way. Without 3D graphics the same buttons line up as a plain list.
import { weaponOrder, weaponDefs } from "../data/weapons.js";
import { threatLevels } from "../data/progression.js";
import { escapeHtml, getById } from "./dom.js";

const CAMP_SCREENS = ["home", "armory", "trial", "bestiary"];
export const onCampScreen = (ui) => CAMP_SCREENS.includes(ui.screen);

const MIN_SIZE = 44;
let hot = null, // the prop, weapon or candle pointed at or focused
  rect = null, // the free part of the screen the camp is framed in, measured again when dirty
  placed = ""; // the picture the buttons were last placed for

export function campDirty() {
  rect = null;
  placed = "";
}

export function bindCamp(ui) {
  getById("armorySpots").innerHTML = weaponOrder
    .map((id, i) => `<button class="camp-spot" data-spot="weapon:${i}" data-weapon="${id}"></button>`)
    .join("");
  getById("trialSpots").innerHTML = threatLevels
    .slice(1)
    .map((level) => `<button class="camp-spot" data-spot="candle:${level.lvl}">${escapeHtml(level.name)}</button>`)
    .join("");
  for (const btn of getById("armorySpots").children)
    ui.click(btn, () => ui.pickWeapon(+btn.dataset.spot.split(":")[1]), { sound: false });
  for (const btn of getById("trialSpots").children)
    ui.click(btn, () => ui.pickThreat(+btn.dataset.spot.split(":")[1]), { sound: false });
  for (const btn of document.querySelectorAll(".camp-spot")) {
    const on = () => (hot = btn.dataset.spot),
      off = () => {
        if (hot === btn.dataset.spot) hot = null;
      };
    btn.addEventListener("pointerenter", on);
    btn.addEventListener("pointerdown", on);
    btn.addEventListener("focus", () => btn.matches(":focus-visible") && on());
    for (const end of ["pointerleave", "pointercancel", "blur"]) btn.addEventListener(end, off);
  }
  window.addEventListener("resize", () => {
    campDirty();
    // out of sight until the next frame lays the buttons over the new picture
    if (ui.g.renderer) document.body.classList.add("camp-moving");
  });
  document.fonts?.ready.then(campDirty);
}

// What the camp shows of the save (CampView.state)
export function campState(ui) {
  const { save } = ui;
  return {
    hot: onCampScreen(ui) ? hot : null,
    weapon: weaponOrder.indexOf(save.weapon),
    owned: weaponOrder.map((id) => !!save.weapons[id]),
    candles: Math.min(ui.viewThreat ?? save.threat, save.threatMax),
    saved: !!save.run,
  };
}

// The view of the camp behind the open page, and the part of the screen that page leaves free for it
export function campView(ui, renderer) {
  // measured again whenever the picture has a new size: a frame can still run at the old one after a resize
  if (!rect || rect.w !== renderer.w || rect.h !== renderer.h) {
    const page = getById(ui.screen),
      style = getComputedStyle(page),
      zoom = uiZoom(),
      side = (name) => (parseFloat(style[name]) || 0) * zoom,
      card = page.querySelector(".closeup-card, .bestiary-card")?.getBoundingClientRect(),
      top = page.querySelector(".topbar")?.getBoundingClientRect();
    rect = {
      w: renderer.w,
      h: renderer.h,
      l: side("paddingLeft"),
      t: top ? top.bottom + 6 : side("paddingTop"),
      r: renderer.w - side("paddingRight"),
      // the labels hang a little below their props
      b: renderer.h - side("paddingBottom") - (ui.screen === "home" ? 14 : 0),
    };
    if (card?.width) {
      if (card.left > renderer.w * 0.4) rect.r = card.left - 14;
      else rect.b = card.top - 14;
    }
  }
  return { id: ui.screen, rect };
}

const uiZoom = () => parseFloat(document.documentElement.style.getPropertyValue("--ui-zoom")) || 1;
const corners = [],
  p = { x: 0, y: 0, vis: false };

// Lays every button of the open camp screen over its prop. Called after each menu frame; it only works while the
// picture moves or its size changes.
export function placeCampSpots(ui, renderer) {
  const picture = `${ui.screen},${renderer.w},${renderer.h},${renderer.menuCamera.moves},${ui.save.run ? 1 : 0}`;
  if (picture === placed) return;
  // a window that has just changed size is drawn at its old one until the renderer catches up
  if (renderer.w !== renderer.canvas.clientWidth || renderer.h !== renderer.canvas.clientHeight) return;
  placed = picture;
  document.body.classList.remove("camp-moving");
  const zoom = uiZoom();
  for (const btn of getById(ui.screen).querySelectorAll(".camp-spot")) {
    let l = Infinity,
      t = Infinity,
      r = -Infinity,
      b = -Infinity;
    for (const c of renderer.campView.corners(btn.dataset.spot, corners)) {
      renderer.project(c.x, c.y, c.z, p);
      l = Math.min(l, p.x);
      r = Math.max(r, p.x);
      t = Math.min(t, p.y);
      b = Math.max(b, p.y);
    }
    // small props on small screens still get a full finger's width, but never into a neighbour's half of the gap
    const w = Math.max(r - l, btn.dataset.spot.startsWith("candle") ? r - l : MIN_SIZE),
      h = Math.max(b - t, MIN_SIZE);
    btn.style.left = `${((l + r - w) / 2 / zoom).toFixed(1)}px`;
    btn.style.top = `${((t + b - h) / 2 / zoom).toFixed(1)}px`;
    btn.style.width = `${(w / zoom).toFixed(1)}px`;
    btn.style.height = `${(h / zoom).toFixed(1)}px`;
  }
}

// The names screen readers and tooltips give the weapons and candles
export function labelCampSpots(ui) {
  const { save } = ui;
  for (const btn of getById("armorySpots").children) {
    const def = weaponDefs[btn.dataset.weapon],
      owned = save.weapons[btn.dataset.weapon];
    btn.setAttribute("aria-label", owned ? def.name : `${def.name}, locked, ${def.cost} shards`);
    btn.setAttribute("aria-pressed", String(save.weapon === btn.dataset.weapon));
    // a price tag hangs on what is not bought yet, bright once the shards are there
    btn.innerHTML = owned
      ? ""
      : `<span class="camp-label price${save.shards >= def.cost ? " ready" : ""}"><span class="shard-ico"></span>${def.cost}</span>`;
  }
  for (const btn of getById("trialSpots").children) {
    const level = +btn.dataset.spot.split(":")[1];
    btn.setAttribute("aria-label", threatLevels[level].name + (level > save.threatMax ? ", locked" : ""));
    btn.setAttribute("aria-pressed", String(save.threat === level));
  }
}
