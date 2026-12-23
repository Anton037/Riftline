// Screen tour: photographs every menu, card, storybook page and run moment, so the whole interface can be compared
// side by side. It also audits each stop: overlapping or covered controls, faint text on paper and buttons without a name fail.
// Usage: node tools/verify.js screens <tag> [desktop|tablet|land|small]
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { launchOptions } from "../browser.js";
import { auditText } from "../../tests/support/text-audit.mjs";

const url = process.argv[2] || "http://localhost:8124/index.html";
const tag = process.argv[3] || "current";
const layout = process.argv[4] || "desktop";
const sizes = {
  desktop: { width: 1280, height: 720 },
  tablet: { width: 1024, height: 768 },
  land: { width: 844, height: 390 },
  small: { width: 667, height: 375 },
};
assert.ok(sizes[layout], `Unknown layout: ${layout}`);
const out = `verification-output/${tag}-screens-${layout}`;
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOptions());
const touch = layout !== "desktop";
const context = await browser.newContext({ viewport: sizes[layout], hasTouch: touch, isMobile: touch });
await context.addInitScript(() => {
  // Software rendering would eat the whole CPU at full rate: a few frames a second is enough for still pictures
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (fn) => setTimeout(() => raf(fn), 120);
  window.cancelAnimationFrame = () => {};
  localStorage.setItem(
    "riftline.save.v1",
    JSON.stringify({
      v: 1,
      game: "riftline",
      shards: 1240,
      seen: {
        tutorial: true,
        story_prologue_1: true,
        tip_enemy_bumbleBee: true,
        tip_enemy_hedgehog: true,
        tip_enemy_ironGolem: true,
      },
      settings: { frameRate: 30, sfx: 0, music: 0 },
    }),
  );
});
const page = await context.newPage();
page.setDefaultTimeout(20000);
const errors = [],
  findings = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const settle = (ms = 450) => page.waitForTimeout(ms);
async function shot(name, ms) {
  await settle(ms);
  await page.screenshot({ path: `${out}/${name}.jpg`, type: "jpeg", quality: 88 });
  const audit = await page.evaluate(() => window.__riftLayoutAudit());
  for (const f of [...audit.findings, ...(await page.evaluate(auditText))]) findings.push(`${name}: ${f}`);
}
// The wide layouts and the phone share ids, so every stop is driven by the same script
const go = (id) => page.evaluate((id) => window.__riftTest.ui.show(id), id);
const run = (fn, arg) => page.evaluate(fn, arg);
// A fresh run frozen on a step, with the world quiet unless `fight` asks for company
const stage = (wave, opts = {}) =>
  run(
    ({ wave, opts }) => {
      const { game, renderer, ui } = window.__riftTest;
      if (game.world) game.goHome();
      document.getElementById("toasts").replaceChildren();
      const random = Math.random;
      Math.random = () => 0.42;
      game.startRun({});
      Math.random = random;
      ui.story?.close(true);
      const w = game.world;
      w.endless = wave > 42;
      if (opts.stop) w.trackRoad(wave);
      if (opts.stop) w.stopKind = opts.stop;
      w.startWave(wave);
      game.intro = null;
      w.god = true;
      if (!opts.card) ui.clearTitleCard();
      if (opts.bare) {
        w.updateSpawns = () => {};
        w.checkWaveEnd = () => {};
      }
      if (opts.up) {
        Object.assign(w.up, opts.up);
        w.recomputeStats();
      }
      if (opts.keep) for (const id of opts.keep) w.addKeepsake(id);
      renderer.focusOn(null);
    },
    { wave, opts },
  );
try {
  await page.goto(url);
  await page.waitForFunction(
    () =>
      window.__riftTest?.renderer?.finishAtlasReady &&
      window.__riftTest.renderer.arena.uniforms.uTerrainReady.value === 1,
  );
  await shot("01-home", 1600);
  for (const id of ["workshop", "records", "news", "settings"]) {
    await go(id);
    await shot(`02-${id}`);
  }
  for (const tab of ["Chronicle", "Codex", "Story"]) {
    await go("records");
    await run((t) => document.getElementById(`rec${t}Tab`).click(), tab);
    await shot(`03-journal-${tab.toLowerCase()}`);
  }
  for (const id of ["armory", "trial"]) {
    await go(id);
    await shot(`04-${id}`, 1800);
  }
  await run(() => window.__riftTest.ui.openBestiary("ironGolem"));
  await shot("04-bestiary", 2600);
  await go("home");
  await stage(1, { card: true });
  await shot("05-land-card", 1100);
  await stage(3, { bare: true });
  await run(() => {
    const { ui } = window.__riftTest;
    ui.clearTitleCard();
    ui.banner("Step 3", "Hold the line", "", 9000);
    ui.toast("Fire Burst is charged", "hint", 9000);
  });
  await shot("06-banner");
  await stage(7, { bare: true });
  await run(() => {
    const { world, ui } = { world: window.__riftTest.game.world, ui: window.__riftTest.ui };
    ui.bossCard("blossomStag", world.arena.biome);
  });
  await shot("07-guardian-card", 900);
  await stage(4, { bare: true });
  await run(() => {
    const w = window.__riftTest.game.world;
    w.beginChoice();
  });
  await page.locator("#choose").waitFor();
  await shot("08-choose", 700);
  await stage(5, { bare: true });
  await run(() => {
    const { game } = window.__riftTest;
    game.pause();
  });
  await shot("09-pause");
  await stage(3, { bare: true });
  await run(() => window.__riftTest.game.world.advance());
  await page.locator("#road").waitFor();
  await shot("10-road", 700);
  // the map and its cards fit the page whole
  const cut = await run(() => {
    const map = document.getElementById("roadMap"),
      page = document.querySelector("#road .book-page");
    return map.scrollHeight - map.clientHeight > 2 || page.scrollHeight - page.clientHeight > 2;
  });
  if (cut) findings.push("10-road: the map or its cards are cut off");
  // Every kind of stop is a fight of its own
  for (const kind of ["nests", "gather", "ambush", "hunt"]) {
    await stage(4, { stop: kind });
    await shot(`10-stop-${kind}`, 2600);
  }
  for (const kind of ["tinker", "shrine", "sprite"]) {
    await stage(3, { bare: true });
    await run((kind) => {
      const { world } = window.__riftTest.game;
      world.shards = 100;
      world.devVisitor = kind;
      world.advance();
    }, kind);
    await page.locator("#waysideHint").waitFor();
    if (kind === "tinker") await shot("11-visitor-hint", 900);
    await run(() => {
      const { world } = window.__riftTest.game;
      world.player.x = world.wayside.x + 0.8;
      world.player.y = world.wayside.y;
    });
    await page.locator("#wayside").waitFor();
    await shot(`12-visitor-${kind}`, 600);
  }
  await stage(7, { bare: true });
  await run(() => {
    const w = window.__riftTest.game.world;
    w.bossPending = null;
    w.offerBoss = true;
    w.beginChoice();
  });
  await page.locator("#choose").waitFor();
  await shot("13-guardian-reward", 700);
  await run(() => {
    const { game } = window.__riftTest;
    game.world.pick?.(game.world.offer[0]) ?? game.choose(game.world.offer[0]);
  });
  await page.locator("#interlude").waitFor();
  await shot("13-guardian-page", 700);
  await run(
    () => window.__riftTest.game.world.guardianChoice && document.querySelector("#interludeChoice [data-way]").click(),
  );
  await shot("13-road-ahead", 900);
  await stage(3, { bare: true });
  await run(() => window.__riftTest.game.endRun(false));
  await shot("14-results", 2600);
  await run(() => window.__riftTest.game.goHome());
  await run(() => {
    // alert() resolves when the dialog is answered, so it is not awaited here
    void window.__riftTest.ui.alert("Reset progress", "This is how a dialog reads.");
  });
  await shot("15-dialog");
  console.log(
    findings.length
      ? findings.join("\n")
      : "Layout and text audit: nothing overlaps, every text on paper is readable, every button has a name.",
  );
  console.log(`Screens: ${fs.readdirSync(out).length} captures in ${out}`);
  assert.deepEqual(errors, []);
  assert.deepEqual(findings, []);
} finally {
  await browser.close();
}
