// The wayside visitor on screen: a hint at the bottom while the visitor waits (walk over, or walk on), and the
// storybook page with their offer once the Keeper has walked up (core/wayside.js, data/keepsakes.js).
import { getById, escapeHtml } from "../dom.js";
import { formatCount } from "../../core/util.js";
import { KEEPSAKES, WAYSIDE_KINDS, SHRINE_NAME, SHRINE_BURDENS } from "../../data/keepsakes.js";
import { storyArt, ensureStoryDefs } from "../story-art.js";

export function waysideName(world) {
  const w = world.wayside;
  if (!w) return "";
  if (w.kind === "shrine") return SHRINE_NAME[world.biomeFor(world.wave).id] || WAYSIDE_KINDS.shrine.name;
  return WAYSIDE_KINDS[w.kind]?.name || "";
}

export function showWaysideHint(ui, world) {
  const box = getById("waysideHint");
  if (!box) return;
  const text = `${waysideName(world)} waits nearby. Walk over to talk, or walk on.`;
  if (getById("waysideHintText").textContent !== text) getById("waysideHintText").textContent = text;
  // the visitor's hint and the land's title card share the same strip of a phone screen
  if (box.hidden) ui.clearTitleCard();
  box.hidden = false;
}
export function hideWaysideHint() {
  const box = getById("waysideHint");
  if (box) box.hidden = true;
}

const keepsakeCard = (id, i, button, extra = "") =>
  `<div class="wayside-card"><b>${escapeHtml(KEEPSAKES[id].name)}<span class="kbd-hint" aria-hidden="true">${i + 1}</span></b><p>${escapeHtml(KEEPSAKES[id].desc)}</p>${extra}${button}</div>`;

export function showWayside(ui, world) {
  const w = world.wayside;
  if (!w?.open) return;
  ensureStoryDefs();
  const offer = w.offer,
    land = world.biomeFor(world.wave).id;
  getById("waysideEyebrow").textContent = waysideName(world).toUpperCase();
  getById("waysideArt").innerHTML = storyArt(`wayside:${w.kind}:${land}`);
  getById("waysideLine").textContent = WAYSIDE_KINDS[w.kind]?.line || "";
  let html = "";
  if (offer.kind === "tinker") {
    html = offer.goods
      .map((id, i) =>
        keepsakeCard(
          id,
          i,
          `<button class="btn buy small" data-wayside="${i ? "b" : "a"}" ${world.shards < offer.cost ? "disabled" : ""}><span class="shard-ico"></span>${offer.cost}</button>`,
        ),
      )
      .join("");
    if (!offer.goods.length) html = `<p class="note">You already carry every keepsake the tinker has.</p>`;
  } else if (offer.kind === "shrine") {
    html = offer.goods
      .map((id, i) =>
        keepsakeCard(
          id,
          i,
          `<button class="btn small" data-wayside="a">Make the wish</button>`,
          `<p class="wayside-price">${escapeHtml(SHRINE_BURDENS[offer.burden]?.desc || "")}</p>`,
        ),
      )
      .join("");
    if (!offer.goods.length) html = `<p class="note">The shrine has nothing left to grant you.</p>`;
  } else {
    const heal = Math.round(world.stats.maxHp * offer.heal);
    html =
      `<div class="wayside-card"><b>Rest in its glow<span class="kbd-hint" aria-hidden="true">1</span></b><p>Heal ${heal} HP.</p><button class="btn small" data-wayside="a">Rest</button></div>` +
      `<div class="wayside-card"><b>Take a spark<span class="kbd-hint" aria-hidden="true">2</span></b><p>Fill Fire Burst and gain one reroll.</p><button class="btn small" data-wayside="b">Take it</button></div>`;
  }
  const box = getById("waysideOffers");
  box.innerHTML = html;
  for (const btn of box.querySelectorAll("[data-wayside]"))
    ui.click(btn, () => ui.g.answerWayside(btn.dataset.wayside));
  getById("waysideShards").innerHTML =
    offer.kind === "tinker" ? `<span class="shard-ico"></span>${formatCount(world.shards)}` : "";
  ui.coverHud(true);
  getById("wayside").hidden = false;
  requestAnimationFrame(() => box.querySelector("button:not(:disabled)")?.focus({ preventScroll: true }));
}

export function hideWayside(ui) {
  const box = getById("wayside");
  if (box && !box.hidden) {
    box.hidden = true;
    ui.coverHud(false);
  }
}

export function bindWayside(ui) {
  ui.click(getById("waysideWalkOnBtn"), () => ui.g.leaveWayside());
  ui.click(getById("waysideLeaveBtn"), () => ui.g.leaveWayside());
  ui.click(getById("waysideLaterBtn"), () => ui.g.closeWaysideTalk());
}
