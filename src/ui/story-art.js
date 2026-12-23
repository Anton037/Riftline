// Ink-and-wash vignettes for the storybook pages and the expedition map. Every picture is a small inline SVG
// drawn in the same hand: brown ink lines on parchment with warm lantern washes, so pages need no image files
// and stay crisp at any size. storyArt(key) returns the vignette for a page; mapSvg() draws the expedition map.
import { biomesById } from "../data/biomes.js";

const INK = "#4a3423";
const WASH = "#e3a653";
const GLOW = "#ffd98a";

// One shared glow gradient for every vignette (ids must be unique in the page, and a gradient inside a hidden
// picture stops painting in some browsers), added to the page once.
export function ensureStoryDefs() {
  if (typeof document === "undefined" || document.getElementById("rlGlow")) return;
  const holder = document.createElement("div");
  holder.setAttribute("aria-hidden", "true");
  holder.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  holder.innerHTML = `<svg width="0" height="0"><defs><radialGradient id="rlGlow" r="0.5"><stop offset="0" stop-color="${GLOW}" stop-opacity="0.95"/><stop offset="1" stop-color="${GLOW}" stop-opacity="0"/></radialGradient></defs></svg>`;
  document.body.appendChild(holder);
}

// The colour each land is painted in on the map and on its Guardian's page
export const LAND_TINT = {
  blossomMeadow: "#e58fb0",
  snowRidge: "#8cc6e2",
  mossBog: "#6fae6a",
  emberHill: "#e0703a",
  sunDunes: "#e2b357",
  starHall: "#a98ae0",
};
export const GUARDIAN_LAND = {
  blossomStag: "blossomMeadow",
  iceCrystal: "snowRidge",
  mossQueen: "mossBog",
  emberKing: "emberHill",
  sandDragon: "sunDunes",
  starHeart: "starHall",
};

// top: where the drawing starts, so no empty sky pushes the text down the page
const wrap = (body, label, top = 50) =>
  `<svg class="story-art" viewBox="0 ${top} 320 ${176 - top}" role="img" aria-label="${label}"><g fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</g></svg>`;

// A little lantern: x, y is the foot; lit adds the warm halo
export function lantern(x, y, s = 1, lit = true, tint = WASH) {
  const h = 22 * s,
    w = 12 * s;
  return `${lit ? `<circle cx="${x}" cy="${y - h * 0.55}" r="${18 * s}" fill="url(#rlGlow)" stroke="none"/>` : ""}<path d="M${x - w / 2} ${y} h${w} M${x - w / 2 + 2 * s} ${y} v${-h * 0.7} h${w - 4 * s} v${h * 0.7} M${x - w / 2} ${y - h * 0.7} h${w} l${-2 * s} ${-h * 0.18} h${-w + 4 * s} z M${x} ${y - h * 0.88} v${-h * 0.12} m${-3 * s} 0 a${3 * s} ${3 * s} 0 0 1 ${6 * s} 0"/>${lit ? `<path d="M${x} ${y - h * 0.18} q${-3 * s} ${-5 * s} 0 ${-h * 0.4} q${3 * s} ${h * 0.2} 0 ${h * 0.4}z" fill="${tint}" stroke="none"/>` : ""}`;
}

// Small land motifs, centred on x, y (also used on the map)
export function landIcon(id, x, y, s = 1) {
  const t = LAND_TINT[id] || WASH;
  const S = (n) => n * s;
  switch (id) {
    case "blossomMeadow":
      // a blossom tree beside a little windmill
      return `<path d="M${x - S(8)} ${y + S(10)} v${S(-12)}"/><circle cx="${x - S(8)}" cy="${y - S(8)}" r="${S(9)}" fill="${t}" fill-opacity="0.45"/><circle cx="${x - S(13)}" cy="${y - S(11)}" r="${S(1.6)}" fill="#fff" stroke="none"/><circle cx="${x - S(4)}" cy="${y - S(5)}" r="${S(1.4)}" fill="#fff" stroke="none"/><path d="M${x + S(9)} ${y + S(10)} l${S(2)} ${S(-16)} h${S(4)} l${S(2)} ${S(16)} z" fill="#f3e1b8"/><path d="M${x + S(13)} ${y - S(8)} l${S(-8)} ${S(-6)} M${x + S(13)} ${y - S(8)} l${S(8)} ${S(-6)} M${x + S(13)} ${y - S(8)} l${S(-6)} ${S(8)} M${x + S(13)} ${y - S(8)} l${S(6)} ${S(8)}" stroke-width="1.6"/>`;
    case "snowRidge":
      return `<path d="M${x - S(20)} ${y + S(10)} l${S(13)} ${S(-24)} l${S(7)} ${S(10)} l${S(6)} ${S(-8)} l${S(14)} ${S(22)} z" fill="${t}" fill-opacity="0.3"/><path d="M${x - S(11)} ${y - S(6)} l${S(4)} ${S(4)} l${S(4)} ${S(-3)} l${S(3)} ${S(3)}" stroke="#fff" stroke-width="2"/>`;
    case "mossBog":
      return `<path d="M${x - S(4)} ${y + S(10)} v${S(-10)} M${x - S(14)} ${y} a${S(10)} ${S(8)} 0 0 1 ${S(20)} 0 z" fill="${t}" fill-opacity="0.4"/><path d="M${x + S(10)} ${y + S(10)} q${S(2)} ${S(-12)} ${S(6)} ${S(-18)} M${x + S(14)} ${y + S(10)} q${S(0)} ${S(-8)} ${S(-2)} ${S(-12)}"/><circle cx="${x + S(4)}" cy="${y - S(12)}" r="${S(1.6)}" fill="${GLOW}" stroke="none"/><circle cx="${x - S(14)}" cy="${y - S(10)}" r="${S(1.4)}" fill="${GLOW}" stroke="none"/>`;
    case "emberHill":
      return `<path d="M${x - S(20)} ${y + S(10)} l${S(12)} ${S(-20)} h${S(16)} l${S(12)} ${S(20)} z" fill="${t}" fill-opacity="0.3"/><path d="M${x - S(3)} ${y - S(12)} q${S(-4)} ${S(-6)} ${S(2)} ${S(-10)} q${S(-1)} ${S(5)} ${S(5)} ${S(6)}" stroke="${t}" stroke-width="2.4"/><path d="M${x - S(4)} ${y - S(10)} l${S(-3)} ${S(10)} M${x + S(4)} ${y - S(10)} l${S(2)} ${S(7)}" stroke="${t}"/>`;
    case "sunDunes":
      return `<circle cx="${x + S(8)}" cy="${y - S(10)}" r="${S(7)}" fill="${t}" fill-opacity="0.55"/><path d="M${x - S(22)} ${y + S(8)} q${S(12)} ${S(-14)} ${S(24)} 0 q${S(10)} ${S(-10)} ${S(20)} 0" fill="${t}" fill-opacity="0.25"/>`;
    case "starHall":
      return `<path d="M${x} ${y - S(16)} l${S(4)} ${S(10)} l${S(11)} ${S(1)} l${S(-8)} ${S(7)} l${S(3)} ${S(11)} l${S(-10)} ${S(-6)} l${S(-10)} ${S(6)} l${S(3)} ${S(-11)} l${S(-8)} ${S(-7)} l${S(11)} ${S(-1)} z" fill="${t}" fill-opacity="0.45"/>`;
    default:
      return `<circle cx="${x}" cy="${y}" r="${S(8)}"/>`;
  }
}

export function keeper(x, y, s = 1) {
  const S = (n) => n * s;
  // the Lantern Keeper: a bell-shaped cloak, a round face, a floppy pointed hat and a lantern held out on a staff
  return `<path d="M${x - S(11)} ${y} q${S(1)} ${S(-17)} ${S(6)} ${S(-22)} h${S(10)} q${S(5)} ${S(5)} ${S(6)} ${S(22)} z" fill="#4f7286" fill-opacity="0.65"/><path d="M${x - S(5)} ${y - S(22)} q${S(5)} ${S(4)} ${S(10)} 0" stroke="#b5532a"/><circle cx="${x}" cy="${y - S(26)}" r="${S(4.6)}" fill="#f1d6b8"/><circle cx="${x + S(1.6)}" cy="${y - S(26.5)}" r="${S(0.7)}" fill="${INK}" stroke="none"/><path d="M${x - S(9)} ${y - S(29)} q${S(9)} ${S(-3)} ${S(18)} 0 q${S(-6)} ${S(-3)} ${S(-7)} ${S(-6)} q${S(-1)} ${S(-6)} ${S(-6)} ${S(-10)} q${S(1)} ${S(7)} ${S(-2)} ${S(11)} q${S(-1)} ${S(3)} ${S(-3)} ${S(5)} z" fill="#3d5f72" fill-opacity="0.85"/><path d="M${x + S(6)} ${y - S(14)} l${S(13)} ${S(-10)}"/>${lantern(x + S(21), y - S(14), s * 0.55)}`;
}

const hills = `<path d="M0 150 q60 -26 120 -6 t120 -4 t80 2" /><path d="M0 168 q80 -14 160 -2 t160 -6" opacity="0.6"/>`;

const SIX = ["blossomMeadow", "snowRidge", "mossBog", "emberHill", "sunDunes", "starHall"];

// The wayside visitors: a tinker's cart, a wishing shrine and a lantern sprite
function waysideArt(kind, tint) {
  if (kind === "tinker")
    return `${hills}<path d="M96 128 h120 v-40 h-120 z" fill="#a8744a" fill-opacity="0.45"/><path d="M90 90 q66 -44 132 0" fill="${tint}" fill-opacity="0.5"/><circle cx="118" cy="138" r="13"/><circle cx="194" cy="138" r="13"/><path d="M118 125 v26 M105 138 h26 M194 125 v26 M181 138 h26" stroke-width="1.2"/><path d="M216 112 h34"/>${lantern(130, 112, 0.7)}<path d="M152 92 v10 M168 92 v14 M184 92 v8" stroke-width="1.4"/><circle cx="152" cy="104" r="3" fill="${WASH}"/><circle cx="168" cy="108" r="3" fill="#8cc6e2"/><circle cx="184" cy="102" r="3" fill="#e58fb0"/>${keeper(262, 152, 1.1)}`;
  if (kind === "shrine")
    return `${hills}<path d="M124 146 h72 v-10 h-72 z M132 136 v-46 h56 v46" fill="#b9ad98" fill-opacity="0.5"/><path d="M118 92 l42 -26 l42 26 z" fill="#7d6a58" fill-opacity="0.55"/><circle cx="160" cy="112" r="26" fill="url(#rlGlow)" stroke="none"/><path d="M160 98 l8 14 l-8 14 l-8 -14 z" fill="${tint}" fill-opacity="0.8"/>${keeper(246, 152, 1.1)}`;
  return `${hills}<circle cx="150" cy="98" r="40" fill="url(#rlGlow)" stroke="none"/><path d="M150 76 q-20 18 -14 34 q6 14 14 14 q8 0 14 -14 q6 -16 -14 -34z" fill="${WASH}" fill-opacity="0.7"/><circle cx="145" cy="104" r="2" fill="${INK}" stroke="none"/><circle cx="155" cy="104" r="2" fill="${INK}" stroke="none"/><path d="M146 112 q4 3 8 0" stroke-width="1.4"/><path d="M128 84 l-4 -4 M174 84 l4 -4 M122 108 h-6 M178 108 h6" stroke="${WASH}"/>${keeper(232, 152, 1.1)}`;
}

export function storyArt(key) {
  if (key.startsWith("wayside:")) {
    const [, kind, land] = key.split(":");
    return wrap(waysideArt(kind, LAND_TINT[land] || WASH), "A visitor by the road");
  }
  if (key.startsWith("guardian:")) {
    // guardian:<id> the land's lantern lit again; guardian:<id>:dim its flame taken, the lantern dark and the
    // Keeper's own lantern burning in the land's colour
    const [, id, mood] = key.split(":"),
      land = GUARDIAN_LAND[id],
      dim = mood === "dim";
    const keeperLight = dim
      ? `<circle cx="271" cy="128" r="26" fill="${LAND_TINT[land]}" fill-opacity="0.35" stroke="none"/>`
      : "";
    return wrap(
      `${hills}<g opacity="${dim ? 0.55 : 1}">${landIcon(land, 84, 100, 2)}</g>${lantern(176, 146, 1.9, !dim, LAND_TINT[land])}${keeperLight}${keeper(250, 152, 1.35)}`,
      dim
        ? `${biomesById[land]?.name || "A land"} left dark, its flame in the Keeper's lantern`
        : `${biomesById[land]?.name || "A land"} and its lantern, lit again`,
    );
  }
  switch (key) {
    case "lands":
      return wrap(
        `${hills}${SIX.map((id, i) => `${landIcon(id, 34 + i * 50, 96 + (i % 2) * 18, 0.9)}${lantern(34 + i * 50, 150 - (i % 2) * 6, 0.8)}`).join("")}`,
        "Six little lands, each with its lantern",
      );
    case "fall":
      return wrap(
        `${hills}<path d="M20 26 q90 30 150 20 t140 34" stroke-dasharray="5 5"/><path d="M226 24 l-50 64" stroke="${WASH}" stroke-width="3"/>${landIcon("starHall", 232, 20, 0.9)}${SIX.map((_, i) => lantern(34 + i * 50, 150 - (i % 2) * 6, 0.8, false)).join("")}`,
        "A falling star tears the sky",
        0,
      );
    case "keeper":
      return wrap(
        `${hills}<path d="M10 40 q100 40 300 10" stroke-dasharray="5 5" opacity="0.7"/>${keeper(150, 152, 2.2)}`,
        "The Lantern Keeper with the last flame",
        34,
      );
    case "close":
      return wrap(
        `${hills}<path d="M20 40 q140 36 280 6" stroke-dasharray="2 8" stroke="${WASH}" stroke-width="3"/>${landIcon("starHall", 160, 92, 1.6)}`,
        "The tear in the sky closes",
        34,
      );
    case "riftline":
      return wrap(
        `${hills}${Array.from({ length: 7 }, (_, i) => lantern(30 + i * 44, 70 + Math.sin(i * 0.9) * 14, 0.7)).join("")}`,
        "A line of lanterns across the sky",
        28,
      );
    case "camp":
      return wrap(
        `${hills}<path d="M120 150 l40 -50 l40 50 z" fill="#8a5a3a" fill-opacity="0.35"/><path d="M160 100 v50"/><circle cx="236" cy="142" r="22" fill="url(#rlGlow)" stroke="none"/><path d="M226 150 l20 -6 M226 144 l20 6" /><path d="M236 140 q-6 -8 0 -16 q6 8 0 16z" fill="${WASH}" stroke="none"/>${keeper(90, 152, 1.3)}`,
        "The camp at the edge of the world",
      );
    default:
      return wrap(hills, "");
  }
}

// Fixed spots for the six stops of an expedition, left to right along a winding road
const STOPS = [
  [40, 168],
  [104, 98],
  [172, 162],
  [240, 92],
  [300, 160],
  [346, 66],
];

// The expedition map: the road through this run's route, lanterns lit for the lands already calmed,
// and the Keeper's little lantern walking from the land just left (done - 1) to the next one (done).
export function mapSvg(route, done, boons = []) {
  const pts = STOPS.slice(0, route.length);
  let road = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1],
      [bx, by] = pts[i];
    road += ` Q${(ax + bx) / 2 + (i % 2 ? -18 : 18)} ${(ay + by) / 2 + (i % 2 ? 26 : -22)} ${bx} ${by}`;
  }
  const leg = Math.max(1, Math.min(route.length - 1, done));
  const [ax, ay] = pts[leg - 1],
    [bx, by] = pts[leg];
  const legPath = `M${ax} ${ay - 8} Q${(ax + bx) / 2 + (leg % 2 ? -18 : 18)} ${(ay + by) / 2 + (leg % 2 ? 26 : -22) - 8} ${bx} ${by - 8}`;
  const stops = route
    .map((id, i) => {
      const [x, y] = pts[i];
      const guardian = Object.keys(GUARDIAN_LAND).find((g) => GUARDIAN_LAND[g] === id);
      const taken = boons.includes(`${guardian}:take`);
      const state = i < done ? (taken ? "dark" : "lit") : i === done ? "next" : "ahead";
      return `<g class="map-stop ${state}">${landIcon(id, x, y - 30, 0.9)}${lantern(x, y + 4, 0.62, i < done && !taken, LAND_TINT[id])}<text x="${x}" y="${y + 18}" text-anchor="middle">${biomesById[id]?.name || id}</text></g>`;
    })
    .join("");
  return `<svg class="expedition-map" viewBox="-10 0 404 196" role="img" aria-label="Expedition map"><g fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path class="map-road" d="${road}" stroke-dasharray="3 6" opacity="0.75"/>${stops}<g class="map-walker"><circle r="10" fill="url(#rlGlow)" stroke="none"/><circle r="3.2" fill="${WASH}" stroke="${INK}" stroke-width="1.2"/><animateMotion dur="2.6s" fill="freeze" begin="0.4s" path="${legPath}" calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.3 1"/></g></g></svg>`;
}
