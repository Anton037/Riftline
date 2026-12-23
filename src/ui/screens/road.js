// The Lantern Road map screen (core/road.js): the land's seven rows of stops drawn in the storybook's ink, the
// path walked so far, the rift over the land, and a card for each stop the Keeper can walk to next.
import { getById, escapeHtml } from "../dom.js";
import { STOP_KINDS, LAND_GOALS, RIFT_WORDS, RIFT_MAX, RIFT_ARRIVAL } from "../../data/road.js";
import { SHRINE_NAME } from "../../data/keepsakes.js";
import { bossByBiome, bossDefs } from "../../data/enemies.js";
import { LAND_TINT, ensureStoryDefs, lantern } from "../story-art.js";

const INK = "#4a3423";
const WASH = "#e3a653";
const RIFT = "#9a6fd8";

// The name and line a stop shows in this land
export function stopInfo(kind, land) {
  const def = STOP_KINDS[kind] || STOP_KINDS.fight;
  if (def.goal) {
    const goal = LAND_GOALS[land]?.[kind];
    return { name: goal?.name || def.name, desc: goal?.desc || "", tag: "Land goal" };
  }
  if (kind === "shrine") return { name: SHRINE_NAME[land] || def.name, desc: def.desc, tag: "Visitor" };
  if (kind === "guardian") {
    const id = bossByBiome[land];
    return { name: bossDefs[id]?.name || def.name, desc: def.desc, tag: "Guardian" };
  }
  const tag = def.fight ? (kind === "rift" ? "Rift" : "Fight") : kind === "mystery" ? "Unknown" : "Rest stop";
  return { name: def.name, desc: def.desc, tag };
}

// A small ink glyph for each kind of stop, centred on x, y
export function stopGlyph(kind, x, y, tint = WASH) {
  switch (kind) {
    case "fight":
      return `<path d="M${x - 7} ${y + 7} l14 -14 M${x + 7} ${y + 7} l-14 -14 M${x - 8} ${y + 2} l6 6 M${x + 8} ${y + 2} l-6 6"/>`;
    case "rift":
      return `<path d="M${x - 2} ${y - 10} l5 7 l-6 3 l6 9" stroke="${RIFT}" stroke-width="2.6"/><path d="M${x - 8} ${y + 7} l12 -12 M${x + 8} ${y + 7} l-4 -4" opacity="0.7"/>`;
    case "lamps":
      return lantern(x, y + 9, 0.7, true, tint);
    case "hold":
      return `<path d="M${x - 6} ${y - 9} h12 M${x - 6} ${y + 9} h12 M${x - 5} ${y - 9} q0 7 5 9 q-5 2 -5 9 M${x + 5} ${y - 9} q0 7 -5 9 q5 2 5 9"/><path d="M${x - 3} ${y + 7} h6 l-3 -4z" fill="${tint}" stroke="none"/>`;
    case "sprite":
      return `<circle cx="${x}" cy="${y}" r="11" fill="url(#rlGlow)" stroke="none"/><path d="M${x} ${y - 8} q-7 7 -5 11 q2 5 5 5 q3 0 5 -5 q2 -4 -5 -11z" fill="${WASH}" fill-opacity="0.75"/>`;
    case "tinker":
      return `<circle cx="${x}" cy="${y + 2}" r="7"/><path d="M${x} ${y - 5} v14 M${x - 7} ${y + 2} h14" stroke-width="1.2"/><path d="M${x - 9} ${y - 6} q9 -8 18 0" fill="#d9c39a" fill-opacity="0.6"/>`;
    case "shrine":
      return `<path d="M${x - 10} ${y - 3} l10 -7 l10 7 z" fill="#7d6a58" fill-opacity="0.5"/><path d="M${x - 6} ${y - 3} v12 M${x + 6} ${y - 3} v12 M${x - 8} ${y + 9} h16"/><path d="M${x} ${y} l3 4 l-3 4 l-3 -4z" fill="#a8e8ff" stroke="none"/>`;
    case "treasure":
      return `<path d="M${x - 9} ${y - 1} h18 v9 h-18 z M${x - 9} ${y - 1} q9 -10 18 0" fill="#a8744a" fill-opacity="0.45"/><circle cx="${x}" cy="${y + 3}" r="1.8" fill="${WASH}"/>`;
    case "mystery":
      return `<path d="M${x - 5} ${y - 4} q0 -6 5 -6 q5 0 5 5 q0 4 -5 6 v3"/><circle cx="${x}" cy="${y + 9}" r="1.2" fill="${INK}"/>`;
    case "guardian":
      return `<circle cx="${x}" cy="${y}" r="13" fill="url(#rlGlow)" stroke="none"/><path d="M${x - 9} ${y + 6} l-1 -12 l5 5 l5 -8 l5 8 l5 -5 l-1 12 z" fill="${tint}" fill-opacity="0.6"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="6"/>`;
  }
}

const COL0 = 34,
  COL = 59,
  ROW0 = 42,
  LANE = 46;
const at = (row, lane) => [COL0 + row * COL, ROW0 + lane * LANE];

// The land map: past stops inked solid along the walked path, the next choices glowing, the rest faint
export function roadSvg(map, path, kinds, choices, land) {
  const tint = LAND_TINT[land] || WASH;
  const here = path.length - 1;
  let lines = "",
    stops = "";
  map.links.forEach((outs, r) => {
    outs.forEach((list, i) => {
      for (const j of list) {
        const [ax, ay] = at(r, map.rows[r][i].lane),
          [bx, by] = at(r + 1, map.rows[r + 1][j].lane);
        const walked = path[r] === i && path[r + 1] === j;
        const open = r === here && path[r] === i;
        const cls = walked ? "walked" : open ? "open" : r < here ? "past" : "ahead";
        const bend = (ay + by) / 2 + (ay === by ? (r % 2 ? 6 : -6) : 0);
        lines += `<path class="road-link ${cls}" d="M${ax + 11} ${ay} Q${(ax + bx) / 2} ${bend} ${bx - 11} ${by}"/>`;
      }
    });
  });
  map.rows.forEach((row, r) => {
    row.forEach((stop, i) => {
      const [x, y] = at(r, stop.lane);
      const walked = path[r] === i;
      const kind = walked && kinds[r] ? kinds[r] : stop.kind;
      const choice = r === path.length && choices.includes(i);
      const cls = walked ? (r === here ? "here" : "walked") : choice ? "choice" : r < path.length ? "past" : "ahead";
      const label = stopInfo(kind, land).name;
      stops += `<g class="road-stop ${cls}"${choice ? ` data-stop="${i}" role="button" tabindex="-1"` : ""}><title>${escapeHtml(label)}</title><circle class="road-disc" cx="${x}" cy="${y}" r="15"/>${stopGlyph(kind, x, y, tint)}</g>`;
    });
  });
  return `<svg class="road-map" viewBox="0 0 420 160" role="img" aria-label="The road through this land"><g fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${lines}${stops}</g></svg>`;
}

export function showRoad(ui, world) {
  if (world.state !== "road") return;
  ensureStoryDefs();
  const map = world.landMap(),
    land = world.biomeFor(world.wave + 1).id,
    choices = world.roadChoices(),
    row = world.road.path.length;
  getById("roadEyebrow").textContent = `THE LANTERN ROAD · STEP ${row + 1} OF 7`;
  getById("roadLand").textContent = world.biomeFor(world.wave + 1).name;
  const rift = world.rift;
  const meter = getById("roadRift");
  meter.innerHTML = `<span>Rift</span>${Array.from({ length: RIFT_MAX }, (_, i) => `<i class="${i < rift ? "on" : ""}"></i>`).join("")}<b>${RIFT_WORDS[rift] || ""}</b>`;
  meter.title =
    "The rift grows when you take a Guardian's flame or make a wish, and fades when you rekindle a lantern. Each level makes enemies tougher and brings more rift-touched fights.";
  getById("roadMap").innerHTML = roadSvg(map, world.road.path, world.road.kinds, choices, land);
  const note = row === 1 && world.road.rift >= 3 ? RIFT_ARRIVAL[world.road.rift] : "";
  getById("roadNote").textContent = note;
  getById("roadNote").hidden = !note;
  const cards = choices.map((i, n) => {
    const stop = map.rows[row][i],
      info = stopInfo(stop.kind, land);
    return `<button class="road-card kind-${stop.kind}" data-stop="${i}"><span class="road-tag">${escapeHtml(info.tag)}</span><b>${escapeHtml(info.name)}<span class="kbd-hint" aria-hidden="true">${n + 1}</span></b><p>${escapeHtml(info.desc)}</p></button>`;
  });
  const box = getById("roadChoices");
  box.innerHTML = cards.join("");
  for (const el of [...box.querySelectorAll("[data-stop]"), ...getById("roadMap").querySelectorAll("[data-stop]")])
    ui.click(el, () => ui.g.chooseStop(Number(el.dataset.stop)));
  ui.coverHud(true);
  getById("road").hidden = false;
  requestAnimationFrame(() => box.querySelector("button")?.focus({ preventScroll: true }));
}

export function hideRoad(ui) {
  const box = getById("road");
  if (box && !box.hidden) {
    box.hidden = true;
    ui.coverHud(false);
  }
}

export function bindRoad(ui) {
  ui.click(getById("roadPauseBtn"), () => ui.g.pause());
}
