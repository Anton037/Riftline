import { getById } from "./dom.js";

const iconPaths = {
  gear: '<path d="m12 2 4 3 5 2v10l-5 2-4 3-4-3-5-2V7l5-2zM8 12l4-4 4 4-4 4z"/>',
  pause: '<path d="M6 5h3v14H6zM15 5h3v14h-3z"/>',
  play: '<path d="M7 5l13 7-13 7zM4 6v12"/>',
  back: '<path d="m14 5-7 7 7 7m-7-7h12"/>',
  close: '<path d="m12 2 10 10-10 10L2 12zm-4 6 8 8m0-8-8 8"/>',
  shard: '<path d="m12 2 6 9-6 11-6-11zm0 0v20m-6-11h12"/>',
  lock: '<path d="M5 11l7-2 7 2v8l-7 3-7-3zm3-1V7a4 4 0 018 0v3m-4 4v3"/>',
  dash: '<path d="m3 8 6 4-6 4m6-9 7 5-7 5m7-10 5 5-5 5"/>',
  star: '<path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/>',
  burst: '<path d="M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3m-7 0 4 4-4 4-4-4z"/>',
  rate: '<path d="M4 19V9h3v10zm6 0V6h3v13zm6 0V3h3v16z"/>',
  shield: '<path d="M4 5l8-3 8 3v7c0 5-4 8-8 10-4-2-8-5-8-10zm8 2 3 4-3 5-3-5z"/>',
  wing: '<path d="m2 14 9-9 11 4-6 2-2 6-5-3-4 5zm9-9-2 9"/>',
  arrow: '<path d="M2 12h17m-5-5 6 5-6 5m-9-5 3-3 3 3-3 3z"/>',
  magnet: '<path d="M4 4h5v8a3 3 0 006 0V4h5v8a8 8 0 01-16 0zm0 4h5m6 0h5"/>',
  crosshair: '<path d="M12 2v5m0 10v5M2 12h5m10 0h5m-10-7 7 7-7 7-7-7z"/><circle cx="12" cy="12" r="2"/>',
  heart: '<path d="M12 21 4 13a5 5 0 018-6 5 5 0 018 6zM6 12h4l2-3 2 5 2-2h2"/>',
  keepsake:
    '<path d="M10 3h4v3h-4zM12 6v2M12 8a6.5 6.5 0 1 0 .01 0zM12 11l1.5 3 3 .4-2.2 2 .6 3-2.9-1.5-2.9 1.5.6-3-2.2-2 3-.4z"/>',
  fan: '<path d="m12 21-9-12 2-4 4 2 3-4 3 4 4-2 2 4zm0 0L9 7m3 14 3-14"/>',
  pierce: '<path d="m3 12 4-5 4 5-4 5zm9 0h9m-4-4 4 4-4 4"/>',
  bounce: '<path d="m3 18 5-11 7 10 6-11m-6 1 6-1 1 6"/>',
  orbit:
    '<path d="m12 8 3 4-3 4-3-4z"/><ellipse cx="12" cy="12" rx="9.7" ry="5.2" transform="rotate(-32 12 12)"/><circle cx="20" cy="7" r="1.4" fill="currentColor"/>',
  snow: '<path d="M12 2v20M3 7l18 10M3 17 21 7m-9 0 4 5-4 5-4-5z"/>',
  bolt: '<path d="M13 2 5 13h6l-1 9 9-12h-7z"/>',
  fireBellows: '<path d="M12 22c-4 0-7-3-7-7 0-4 4-5 3-10l4 5 3-7c2 5 4 7 4 12 0 4-3 7-7 7zm0-2-3-4 3-4 3 4z"/>',
  map: '<path d="m3 5 6-2 6 3 6-2v15l-6 2-6-3-6 2zm6-2v15m6-12v15"/><circle cx="12" cy="12" r="1"/>',
  dartSprite: '<path d="M12 5l3 5-3 7-3-7zm-3 5C5 7 3 8 4 12c1 2 3 2 5 0m6 0c4-3 6-2 5 2-1 2-3 2-5 0M12 2v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 5v7l4 2m-4 5v2m-9-9h2m14 0h2"/>',
  reroll: '<path d="M21 10a9 9 0 00-15-5m-1-3v4h5m-7 8a9 9 0 0015 5m1 3v-4h-5"/>',
  eye: '<path d="m2 12 5-5 5-2 5 2 5 5-5 5-5 2-5-2zm10-4 3 4-3 4-3-4z"/>',
  trophy: '<path d="m12 2 4 4-4 4-4-4zm-8 4c0 5 2 8 8 9 6-1 8-4 8-9m-8 9v4m-5 2h10m-8-2h6"/>',
  wrench: '<path d="m4 20-1-3 7-7 1-5 4-3 5 2-4 4 2 2 4-4-1 6-5 2-6-1-6 7z"/>',
  check: '<path d="m3 12 6 6L21 6m-7 7 5 5"/>',
  save: '<path d="M4 17v4h16v-4M12 3v12m-4-4 4 4 4-4M5 3h3m8 0h3"/>',
  load: '<path d="M4 17v4h16v-4M12 16V3m-4 4 4-4 4 4"/>',
  calendar: '<path d="M4 6h16v15H4zm0 4h16M8 3v5m8-5v5m-7 7h2m2 0h2m-6 3h2m2 0h2"/>',
  info: '<path d="m12 2 10 10-10 10L2 12zm0 10v5m0-10v1"/>',
  snuffedLantern: '<path d="M10 5V4a2 2 0 0 1 4 0v1M6 9l2-4h8l2 4zM7 9v9l2 3h6l2-3V9m-10 9h10m-7-5 4 3m0-3-4 3"/>',
  target: '<circle cx="12" cy="12" r="9"/><path d="m12 6 6 6-6 6-6-6z"/><circle cx="12" cy="12" r="1.2"/>',
  leaf: '<path d="M5 19C5 10 10 4 20 4c0 10-6 15-15 15zm0 0 9-9"/>',
  brambleSnare: '<path d="M4 18c3-8 5-12 8-12s5 4 8 12M8 13l-2-1m3-3-1-2m8 4 2-1m-3-3 1-2M12 6V3m-2 1 2 2 2-2"/>',
  mossHelpers: '<path d="m12 4 5 6 1 6-6 5-6-5 1-6zm-5 6-4-3m14 3 4-3M7 16l-4 2m14-2 4 2"/>',
  collapse: '<path d="m12 2 10 10-10 10L2 12zm0 5 5 5-5 5-5-5z"/>',
  forgeGift: '<path d="m12 3 5 7-5 8-5-8zM4 15l3 5h10l3-5"/>',
  volOn: '<path d="M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
  volOff: '<path d="M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6"/>',
  fsEnter: '<path d="M8 3H4v4M16 3h4v4M4 17v4h4M20 17v4h-4"/>',
  fsExit: '<path d="M8 3v4H4M16 3v4h4M4 17h4v4M20 17h-4v4"/>',
};

export function iconSvg(name, cls = "") {
  let paths = iconPaths[name] || iconPaths.info;
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}

const BIOME_THEME_COLOR = {
  blossomMeadow: "#121c12",
  snowRidge: "#0e1a28",
  mossBog: "#0e1a14",
  starHall: "#150e24",
  emberHill: "#1c100d",
  sunDunes: "#1b140d",
};

export const setBiomeTheme = (id) => {
  const app = getById("app");
  if (app) {
    if (id) app.dataset.biome = id;
    else delete app.dataset.biome;
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", BIOME_THEME_COLOR[id] || "#130f0c");
};

export function closePauseSettings(ui) {
  ui.rlFromPause = false;
  getById("settings").hidden = true;
  getById("settings").classList.remove("in-run");
}

export const RL_BIOME_CARD = {
  blossomMeadow:
    "A sunny spring orchard of blossom trees, beehives and hay bales, home to Bumblebees, Hedgehogs, Snapdragons and Acorn Lobbers. Weave between the trees and step clear of Pollen-dusted puffs.",
  snowRidge:
    "Frozen water makes you and the creatures slide. Watch for a Longshot's aiming line, and move behind a Crystal Tower when it sweeps its beam.",
  mossBog:
    "Heavy mud slows your stride and acid pools burn, but enemies in acid take 25% more damage. Focus Moss Healers and Mushroom Nests early.",
  starHall:
    "Astral portals warp you, enemies, and your shots (dealing +20% damage through portals). Keep moving: Blink Blades and Star Ghosts appear where you stood.",
  emberHill:
    "A volcanic forge of Iron Golems, Mine Carts, and Cinder Slingers. Shoot dropped bombs to detonate them against enemies and Ember King.",
  sunDunes:
    "Wandering dust devils pull you off course and bend shots across the glass sands. Watch for burrowing ambushers and charging Wild Boars.",
};
