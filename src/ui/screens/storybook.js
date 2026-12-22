// The storybook screens: the interlude between two areas (the fallen Guardian's page beside the expedition map)
// and the page-by-page book used for the prologue, the ending with its credits, and rereading in the Journal.
import { getById, escapeHtml } from "../dom.js";
import { WAVES_PER_BIOME } from "../../data/biomes.js";
import { bossByBiome } from "../../data/enemies.js";
import { ARRIVAL, GUARDIAN_FALLEN, GUARDIAN_CALMED } from "../../data/story.js";
import { GUARDIAN_CHOICES, GUARDIAN_TAKEN, GUARDIAN_MEMORY, RIFT_ARRIVAL } from "../../data/road.js";
import { storyArt, mapSvg, ensureStoryDefs } from "../story-art.js";

export function showInterlude(ui, world) {
  const final = world.state === "victory";
  if (world.state !== "interlude" && !final) return;
  ensureStoryDefs();
  const here = world.biomeFor(world.wave),
    guardian = bossByBiome[here.id],
    choosing = final ? world.finalChoice() === guardian : world.guardianChoice === guardian,
    way = world.boons.find((key) => key.startsWith(guardian + ":"))?.split(":")[1];
  getById("interludeArt").innerHTML = storyArt(`guardian:${guardian}${way === "take" ? ":dim" : ""}`);
  // before the choice: the Guardian lies calmed and waits; after it, the page tells what the Keeper did
  getById("interludeText").textContent = choosing
    ? GUARDIAN_CALMED[guardian] || ""
    : way === "take"
      ? GUARDIAN_TAKEN[guardian] || ""
      : GUARDIAN_FALLEN[guardian] || "";
  const choice = getById("interludeChoice");
  choice.hidden = !choosing;
  if (choosing) {
    const ways = GUARDIAN_CHOICES[guardian];
    const card = (w, n, label) =>
      `<button class="guardian-way way-${w}" data-way="${w}"><span class="road-tag">${label}</span><b>${escapeHtml(ways[w].name)}<span class="kbd-hint" aria-hidden="true">${n}</span></b><p>${escapeHtml(ways[w].desc)}</p><small>${w === "kindle" ? "The rift fades." : "The rift grows. The land stays dim."}</small></button>`;
    choice.innerHTML =
      card("kindle", 1, final ? "Give it back" : "Rekindle its lantern") +
      card("take", 2, final ? "Keep it" : "Take its flame");
    for (const btn of choice.querySelectorAll("[data-way]")) ui.click(btn, () => ui.g.chooseGuardian(btn.dataset.way));
  }
  const ahead = getById("interludeAhead");
  ahead.hidden = final || choosing;
  if (!final) {
    const next = world.biomeFor(world.wave + 1);
    const route = world.route,
      done = Math.floor(world.wave / WAVES_PER_BIOME) % route.length;
    // Endless laps start the road again from Blossom Meadow with every lantern already lit
    getById("interludeMap").innerHTML = mapSvg(route, done === 0 ? route.length : done, world.boons);
    getById("interludeEyebrow").textContent = world.endless ? "ENDLESS · THE ROAD GOES ON" : "THE ROAD AHEAD";
    getById("interludeNext").textContent = next.name;
    const nextGuardian = bossByBiome[next.id],
      memory = world.memory[nextGuardian],
      rift = RIFT_ARRIVAL[world.rift] || "";
    getById("interludeArrival").textContent = [
      ARRIVAL[next.id] || "",
      rift,
      memory ? GUARDIAN_MEMORY[nextGuardian][memory] : "",
    ]
      .filter(Boolean)
      .join(" ");
  }
  const seen = ui.g.store?.data?.seen;
  if (seen && guardian && !choosing) seen[`story_${way === "take" ? "taken" : "fallen"}_${guardian}`] = true;
  ui.coverHud(true);
  getById("interlude").hidden = false;
  requestAnimationFrame(() =>
    (choosing ? choice.querySelector("button") : getById("interludeContinueBtn"))?.focus({ preventScroll: true }),
  );
}

export function hideInterlude(ui) {
  const box = getById("interlude");
  if (box) box.hidden = true;
  ui.coverHud(false);
}

// A book of pages: [{ art, text }]. options: eyebrow, credits ([[role, name]]), closing (an extra line under
// the last page), lastLabel (the last button), onDone(skipped). Returns false when another book is open.
export function openStory(ui, pages, options = {}) {
  const box = getById("story");
  if (!box || !pages.length) return false;
  ensureStoryDefs();
  const book = { pages, options, at: 0 };
  ui.story = book;
  const render = () => {
    const page = pages[book.at],
      last = book.at === pages.length - 1;
    getById("storyEyebrow").textContent = page.eyebrow || options.eyebrow || "";
    getById("storyArt").innerHTML = page.art ? storyArt(page.art) : "";
    const closing = last && options.closing ? `<span class="story-closing">${escapeHtml(options.closing)}</span>` : "";
    getById("storyText").innerHTML = escapeHtml(page.text) + closing;
    const credits = getById("storyCredits");
    credits.hidden = !(last && options.credits);
    if (last && options.credits)
      credits.innerHTML = options.credits
        .map(([role, name]) => `<div><span>${escapeHtml(role)}</span><b>${escapeHtml(name)}</b></div>`)
        .join("");
    getById("storyDots").innerHTML = pages.map((_, i) => `<i class="${i === book.at ? "on" : ""}"></i>`).join("");
    getById("storyNextBtn").firstChild.textContent = last ? options.lastLabel || "Close" : "Next";
    getById("storySkipBtn").hidden = last || pages.length < 2;
    const pageEl = box.querySelector(".book-page");
    pageEl.classList.remove("turn");
    void pageEl.offsetWidth;
    pageEl.classList.add("turn");
  };
  book.next = () => {
    if (ui.story !== book) return;
    if (book.at < pages.length - 1) {
      book.at++;
      ui.g.sound?.play("storyPage");
      render();
    } else book.close(false);
  };
  book.close = (skipped) => {
    if (ui.story !== book) return;
    ui.story = null;
    box.hidden = true;
    options.onDone?.(skipped);
  };
  render();
  box.hidden = false;
  ui.g.sound?.play("storyPage");
  requestAnimationFrame(() => getById("storyNextBtn")?.focus({ preventScroll: true }));
  return true;
}

export function bindStorybook(ui) {
  ui.click(getById("interludeContinueBtn"), () => ui.g.leaveInterlude());
  ui.click(getById("interludePauseBtn"), () => ui.g.pause());
  ui.click(getById("storyNextBtn"), () => ui.story?.next(), { sound: false });
  ui.click(getById("storySkipBtn"), () => ui.story?.close(true), { sound: false });
  getById("storyArt").addEventListener("click", () => ui.story?.next());
}
