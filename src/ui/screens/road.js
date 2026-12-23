// The Lantern Road map screen (core/road.js): the land's seven steps drawn in the storybook's ink. The Keeper stands
// where the path has led, every stop ahead shows what it is and what it pays, so a route can be planned to the
// Guardian; tapping one further on tells its story, and the stops within reach have a card each to walk to.
import { getById, escapeHtml } from "../dom.js";
import { STOP_KINDS, STOP_REWARDS, LAND_GOALS, RIFT_WORDS, RIFT_MAX, RIFT_ARRIVAL } from "../../data/road.js";
import { SHRINE_NAME } from "../../data/keepsakes.js";
import { bossByBiome, bossDefs } from "../../data/enemies.js";
import { LAND_TINT, ensureStoryDefs, lantern, landIcon, keeper } from "../story-art.js";

const INK = "#4a3423";
const WASH = "#e3a653";
const RIFT = "#9a6fd8";

// The name and line a stop shows in this land
export function stopInfo(kind, land) {
  const def = STOP_KINDS[kind] || STOP_KINDS.fight,
    own = LAND_GOALS[land]?.[kind];
  if (own) return { name: own.name, desc: own.desc };
  if (kind === "shrine") return { name: SHRINE_NAME[land] || def.name, desc: def.desc };
  if (kind === "guardian") return { name: bossDefs[bossByBiome[land]]?.name || def.name, desc: def.desc };
  return { name: def.name, desc: def.desc };
}

// A small ink glyph for each kind of stop, centred on x, y, about 20 units across
export function stopGlyph(kind, x, y, tint = WASH) {
  switch (kind) {
    case "fight":
      // the land's gate: two posts and a beam with a lantern
      return `<path d="M${x - 8} ${y + 9} v-15 M${x + 8} ${y + 9} v-15 M${x - 11} ${y - 6} h22"/><circle cx="${x}" cy="${y}" r="3" fill="${tint}"/>`;
    case "ambush":
      // four arrows closing in on the middle
      return `<circle cx="${x}" cy="${y}" r="2.4" fill="${INK}" stroke="none"/><path d="M${x - 11} ${y - 11} l6 6 m0 -4 v4 h-4 M${x + 11} ${y - 11} l-6 6 m0 -4 v4 h4 M${x - 11} ${y + 11} l6 -6 m0 4 v-4 h-4 M${x + 11} ${y + 11} l-6 -6 m0 4 v-4 h4" stroke-width="1.8"/>`;
    case "hunt":
      // a horned head
      return `<path d="M${x - 6} ${y - 2} q-7 -1 -6 -9 q3 5 8 4 M${x + 6} ${y - 2} q7 -1 6 -9 q-3 5 -8 4"/><path d="M${x - 7} ${y - 4} h14 q0 9 -7 14 q-7 -5 -7 -14z" fill="${tint}" fill-opacity="0.6"/><path d="M${x - 4} ${y} l3 1.6 M${x + 4} ${y} l-3 1.6"/>`;
    case "nests":
      // a woven nest with a dark door
      return `<path d="M${x - 9} ${y + 9} q-2 -18 9 -19 q11 1 9 19 z" fill="${tint}" fill-opacity="0.55"/><path d="M${x - 8} ${y - 1} q8 3 16 0 M${x - 6} ${y - 6} q6 2 12 0" stroke-width="1.3"/><path d="M${x - 3} ${y + 9} v-3 a3 3 0 0 1 6 0 v3 z" fill="${INK}" stroke="none"/>`;
    case "gather":
      // three drifting lights
      return [
        [-6, 4, 3.4],
        [6, 1, 2.8],
        [-1, -7, 2.4],
      ]
        .map(
          ([dx, dy, r]) =>
            `<circle cx="${x + dx}" cy="${y + dy}" r="${r * 2.4}" fill="url(#rlGlow)" stroke="none"/><circle cx="${x + dx}" cy="${y + dy}" r="${r}" fill="${tint}" stroke-width="1.4"/>`,
        )
        .join("");
    case "rift":
      return `<path d="M${x + 2} ${y - 11} l-6 9 h5 l-4 13 l10 -14 h-5 l4 -8 z" fill="${RIFT}" fill-opacity="0.75" stroke="#5d3f94" stroke-width="1.6"/>`;
    case "lamps":
      return lantern(x, y + 10, 0.8, true, tint);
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
      return `<path d="M${x - 5} ${y - 4} q0 -6 5 -6 q5 0 5 5 q0 4 -5 6 v3" stroke-width="2.6"/><circle cx="${x}" cy="${y + 9}" r="1.6" fill="${INK}" stroke="none"/>`;
    case "guardian":
      return `<path d="M${x - 13} ${y + 9} l-2 -18 l8 7 l7 -12 l7 12 l8 -7 l-2 18 z" fill="${tint}" fill-opacity="0.7"/><path d="M${x - 5} ${y + 2} l3 1.6 M${x + 5} ${y + 2} l-3 1.6"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="6"/>`;
  }
}

// What a fight pays: a tiny sword, heart, star, purse, charm or gem, about 12 units across
export function rewardGlyph(reward, x, y) {
  switch (reward) {
    case "arms":
      return `<path d="M${x - 5} ${y + 5} l8 -8 l2 -2 l-0.6 3 l-7.6 7.6 M${x - 5} ${y + 1} l4 4" stroke-width="1.7"/>`;
    case "ward":
      return `<path d="M${x} ${y + 5} q-7 -5 -5 -9 q3 -3 5 1 q2 -4 5 -1 q2 4 -5 9z" fill="#d8583f" stroke-width="1.2"/>`;
    case "arts":
      return `<path d="M${x} ${y - 6} l1.6 4.4 l4.4 1.6 l-4.4 1.6 l-1.6 4.4 l-1.6 -4.4 l-4.4 -1.6 l4.4 -1.6z" fill="#4f9ab8" stroke-width="1.2"/>`;
    case "purse":
      return `<path d="M${x - 3} ${y - 3} q-4 4 -2 7 q5 3 10 0 q2 -3 -2 -7 z M${x - 3} ${y - 3} l-1 -3 h8 l-1 3" fill="${WASH}" stroke-width="1.2"/>`;
    case "charm":
      return `<path d="M${x - 5} ${y - 6} q5 6 10 0" stroke-width="1.2"/><circle cx="${x}" cy="${y + 1.5}" r="4" fill="#6fae6a" stroke-width="1.2"/>`;
    case "fine":
      return `<path d="M${x - 5.5} ${y - 1.5} l2.5 -3.5 h6 l2.5 3.5 l-5.5 7 z M${x - 5.5} ${y - 1.5} h11" fill="#b78bf0" stroke-width="1.2"/>`;
    default:
      return "";
  }
}

const inkIcon = (body, size) =>
  `<svg viewBox="${-size} ${-size} ${size * 2} ${size * 2}" aria-hidden="true"><g fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;

const COL0 = 48,
  COL = 110,
  ROW0 = 36,
  LANE = 68,
  R = 21;
const at = (row, lane) => [COL0 + row * COL, ROW0 + lane * LANE];

// The country the road runs through: soft hills in the land's colour and its landmark here and there
function countryside(land, tint) {
  const marks = [
    [1, 0, 1],
    [3, 2, 0.8],
    [5, 0, 0.9],
  ]
    .map(([row, lane, size]) => landIcon(land, COL0 + (row + 0.5) * COL, ROW0 + lane * LANE + (lane ? 14 : -4), size))
    .join("");
  // the hills run on past both ends of the drawing, so they fill the box at any shape
  return `<path d="M-500 74 q250 -40 500 -4 q120 -34 250 -8 t260 -10 t250 6 q250 30 500 0 V400 H-500z" fill="${tint}" fill-opacity="0.12" stroke="none"/><path d="M-500 146 q250 30 500 -4 q150 -30 300 -4 t240 -8 t220 8 q250 -30 500 0 V400 H-500z" fill="${tint}" fill-opacity="0.15" stroke="none"/><g opacity="0.3" stroke-width="1.6">${marks}</g>`;
}

// The land map: the walked path inked solid, the next choices glowing, the stops ahead with what each one pays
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
        const mid = (ax + bx) / 2,
          dip = ay === by ? (r % 2 ? 7 : -7) : 0;
        lines += `<path class="road-link ${cls}" d="M${ax + R} ${ay} C${mid} ${ay + dip} ${mid} ${by + dip} ${bx - R} ${by}"/>`;
      }
    });
  });
  map.rows.forEach((row, r) => {
    row.forEach((stop, i) => {
      const [x, y] = at(r, stop.lane);
      const walked = path[r] === i;
      const kind = walked && kinds[r] ? kinds[r] : stop.kind;
      const choice = r === path.length && choices.includes(i);
      const ahead = r >= path.length;
      const cls = walked ? (r === here ? "here" : "walked") : choice ? "choice" : ahead ? "ahead" : "past";
      const pays = ahead && stop.reward ? STOP_REWARDS[stop.reward] : null;
      const label = stopInfo(kind, land).name + (pays ? `, pays ${pays.name}` : "");
      // every stop ahead can be read; only the cards below set off, so a tap on the map never commits to anything
      const tap = ahead ? ` data-peek="${r}:${i}" role="button" tabindex="${choice ? -1 : 0}"` : "";
      const badge = pays
        ? `<circle class="road-badge" cx="${x + 18}" cy="${y + 15}" r="10"/>${rewardGlyph(stop.reward, x + 18, y + 15)}`
        : "";
      const big = kind === "guardian" ? R + 6 : R;
      stops += `<g class="road-stop kind-${kind} ${cls}"${tap} aria-label="${escapeHtml(label)}">${kind === "guardian" ? `<circle cx="${x}" cy="${y}" r="42" fill="url(#rlGlow)" stroke="none"/>` : ""}<circle class="road-disc" cx="${x}" cy="${y}" r="${big}"/>${r === here && walked ? keeper(x - 3, y + 17, 1.15) : stopGlyph(kind, x, y, tint)}${badge}</g>`;
    });
  });
  return `<svg class="road-map" viewBox="0 0 760 208" role="group" aria-label="The road through this land"><g fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${countryside(land, tint)}${lines}${stops}</g></svg>`;
}

const FLAME = `<svg viewBox="0 0 14 18" aria-hidden="true"><path d="M7.6 0.8 q0.6 3.6 3.2 6 q2.6 2.6 1.8 6 q-1.2 4.2 -5.6 4.4 q-4.6 -0.2 -5.6 -4.2 q-0.6 -3.2 1.8 -5.6 q0.4 1.8 1.6 2.4 q-0.4 -5.4 2.8 -9z" fill="#d9582c" stroke="#8a2f16" stroke-width="0.9"/><path d="M7.2 9 q2.8 2.8 2 5.2 q-0.7 1.8 -2.3 1.8 q-2 -0.1 -2.3 -2.2 q0 -1.8 2.6 -4.8z" fill="#ffc861"/></svg>`;

// How dangerous a stop is: one to three little flames, or a calm word for a rest
function dangerMark(kind) {
  const def = STOP_KINDS[kind];
  if (kind === "mystery") return `<span class="road-danger">Who knows</span>`;
  if (!def.fight) return `<span class="road-danger calm">No fight</span>`;
  const word = ["", "Fair fight", "Hard fight", "Dangerous fight"][def.danger];
  return `<span class="road-danger" title="${word}" aria-label="${word}">${FLAME.repeat(def.danger)}</span>`;
}

function peek(stop, row, land) {
  const info = stopInfo(stop.kind, land),
    pays = STOP_REWARDS[stop.reward];
  return `<b>Step ${row + 1}: ${escapeHtml(info.name)}.</b> ${escapeHtml(info.desc)}${pays ? ` Pays: ${pays.name.toLowerCase()}.` : ""}`;
}

export function showRoad(ui, world) {
  if (world.state !== "road") return;
  ensureStoryDefs();
  const map = world.landMap(),
    land = world.biomeFor(world.wave + 1).id,
    tint = LAND_TINT[land] || WASH,
    choices = world.roadChoices(),
    row = world.road.path.length;
  getById("roadEyebrow").innerHTML = `<span>THE LANTERN ROAD \u00b7 </span>STEP ${row + 1} OF 7`;
  getById("roadLand").textContent = world.biomeFor(world.wave + 1).name;
  const rift = world.rift;
  const meter = getById("roadRift");
  meter.innerHTML = `<span>Rift</span>${Array.from({ length: RIFT_MAX }, (_, i) => `<i class="${i < rift ? "on" : ""}"></i>`).join("")}<b>${RIFT_WORDS[rift] || ""}</b>`;
  const riftLine =
    "The rift grows when you take a Guardian's flame or make a wish, and fades when you rekindle a lantern. Each level makes enemies tougher and opens more rift tears.";
  const mapBox = getById("roadMap"),
    note = getById("roadNote");
  mapBox.innerHTML = roadSvg(map, world.road.path, world.road.kinds, choices, land);
  note.textContent =
    (row === 1 && world.road.rift >= 3 && RIFT_ARRIVAL[world.road.rift]) ||
    "Flames show the danger, the small sign the pay. Tap any stop to read about it.";
  const cards = choices.map((i, n) => {
    const stop = map.rows[row][i],
      info = stopInfo(stop.kind, land),
      pays = STOP_REWARDS[stop.reward];
    return `<button class="road-card kind-${stop.kind}" data-stop="${i}"><span class="road-card-art">${inkIcon(stopGlyph(stop.kind, 0, 0, tint), 14)}</span><b>${escapeHtml(info.name)}<span class="kbd-hint" aria-hidden="true">${n + 1}</span></b><p>${escapeHtml(info.desc)}</p><span class="road-card-foot">${pays ? `<span class="road-pay" title="${escapeHtml(pays.desc)}">${inkIcon(rewardGlyph(stop.reward, 0, 0), 8)}${pays.name}</span>` : ""}${dangerMark(stop.kind)}</span></button>`;
  });
  const box = getById("roadChoices");
  box.innerHTML = cards.join("");
  const clearPeek = () => {
    mapBox.querySelector(".peek")?.classList.remove("peek");
    box.querySelector(".lit")?.classList.remove("lit");
  };
  meter.onclick = () => {
    clearPeek();
    note.textContent = riftLine;
  };
  for (const el of box.querySelectorAll("[data-stop]")) ui.click(el, () => ui.g.chooseStop(Number(el.dataset.stop)));
  for (const el of mapBox.querySelectorAll("[data-peek]")) {
    const show = () => {
      const [r, i] = el.dataset.peek.split(":").map(Number);
      clearPeek();
      el.classList.add("peek");
      // a stop within reach has a card: show which
      if (r === row) box.querySelector(`[data-stop="${i}"]`)?.classList.add("lit");
      note.innerHTML = peek(map.rows[r][i], r, land);
    };
    el.addEventListener("click", show);
    el.addEventListener("focus", show);
  }
  // pointing at a card lights its stop on the map, so the road ahead of each choice can be followed
  for (const el of box.querySelectorAll("[data-stop]")) {
    const stop = mapBox.querySelector(`[data-peek="${row}:${el.dataset.stop}"]`);
    for (const [on, off] of [
      ["pointerenter", "pointerleave"],
      ["focus", "blur"],
    ]) {
      el.addEventListener(on, () => stop?.classList.add("lit"));
      el.addEventListener(off, () => stop?.classList.remove("lit"));
    }
  }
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
