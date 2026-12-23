// Cover and creature review from the gameplay camera: every land's four cover pieces side by side, round in front and
// long behind, then every creature of the land in one row on its own floor.
// Anything that cannot be named from these pictures needs a rebuild (docs/QUALITY_PROMPT.md).
// Usage: node tools/verify.js cover <tag>
import { chromium } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
import { launchOptions } from "../browser.js";

const pkg = JSON.parse(fs.readFileSync(new URL("../../package.json", import.meta.url)));
globalThis.__RL_VERSION__ = pkg.version;
globalThis.__RL_BUILD__ = pkg.riftline.build;
const { enemyDefs } = await import("../../src/data/enemies.js");

const url = process.argv[2] || "http://localhost:8124/index.html";
const tag = process.argv[3] || "current";
const out = `verification-output/${tag}-cover`;
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch(launchOptions());
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.addInitScript(() => {
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (fn) => raf((t) => !window.__manualFrames && fn(t));
  });
  await page.goto(url);
  await page.waitForFunction(() => window.__riftTest?.renderer?.finishAtlasReady, null, { timeout: 60000 });
  const lands = await page.evaluate(() => {
    window.__manualFrames = true;
    return window.__riftTest.biomeList.map((b) => b.id);
  });
  for (const id of lands) {
    const stats = await page.evaluate((id) => {
      const { game, renderer, ui, biomeList } = window.__riftTest;
      if (!game.world) game.startRun({});
      ui.story?.close(true);
      ui.showHud(false);
      const w = game.world;
      w.arena.biome = biomeList.find((b) => b.id === id);
      w.arena.key = `cover-review-${id}`;
      w.arena.ice = [];
      w.arena.acid = [];
      w.arena.portals = [];
      w.arena.devils = [];
      w.arena.obs = [0, 1, 2, 3].flatMap((variant) => [
        { t: "c", x: -6.6 + variant * 4.4, y: 3, r: 1.25, variant },
        { t: "b", x: -8.4 + variant * 5.6, y: -2.6, w: 2.3, h: 0.8, variant },
      ]);
      w.player.x = 0;
      w.player.y = 0.4;
      for (let i = 0; i < 14; i++) renderer.frame(1 / 30, w, {});
      const { calls, triangles } = renderer.renderer.info.render;
      return { calls, triangles };
    }, id);
    await page.screenshot({ path: `${out}/${id}.jpg`, type: "jpeg", quality: 90 });
    await page.evaluate(
      ({ id, types }) => {
        const { game, renderer } = window.__riftTest,
          w = game.world;
        w.arena.key = `creature-review-${id}`;
        w.arena.obs = [];
        w.enemies.length = 0;
        types.forEach((type, k) => {
          const enemy = w.spawnEnemy(type, (k - (types.length - 1) / 2) * 2.6, 0.4);
          enemy.spawnT = 0;
          enemy.age = 9;
          enemy.face = 1.2;
        });
        w.player.y = 4;
        for (let i = 0; i < 14; i++) renderer.frame(1 / 30, w, {});
        w.enemies.length = 0;
      },
      { id, types: Object.values(enemyDefs).flatMap((e) => (e.biome === id ? [e.id] : [])) },
    );
    await page.screenshot({ path: `${out}/${id}-creatures.jpg`, type: "jpeg", quality: 90 });
    console.log(id, JSON.stringify(stats));
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
