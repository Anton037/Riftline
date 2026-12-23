// Desktop (keyboard + mouse), tablet touch, and landscape phone multitouch E2E flows.
// Pixels are optional (--draw); the real simulation, renderer/shader setup, DOM and input handlers run.
import test from "node:test";
import assert from "node:assert/strict";
import { openGame } from "./support/game.mjs";

globalThis.__RL_VERSION__ ??= "test";
globalThis.__RL_BUILD__ ??= "test";
const { bossPatterns, OVERDRIVE } = await import("../src/core/boss-ai.js");
const { upgradeList } = await import("../src/data/upgrades.js");

const visible = (page, id) =>
  page.waitForFunction((id) => {
    const e = document.getElementById(id);
    return e && !e.hidden;
  }, id);

const hidden = (page, id) =>
  page.waitForFunction((id) => {
    const e = document.getElementById(id);
    return !e || e.hidden;
  }, id);

test("a long Endless build still leaves room to see and pick reward cards", { timeout: 60000 }, async (t) => {
  const { page, press, errors } = await openGame(t, "desktop", { viewport: { width: 900, height: 565 } });
  await press("#playBtn");
  await page.evaluate(
    (build) => {
      const w = window.__riftTest.game.world;
      w.endless = true;
      w.startWave(76);
      w.up = build;
      w.state = "cleared";
      w.stateT = 3;
    },
    Object.fromEntries(
      upgradeList.filter(({ id }) => id !== "heal").map(({ id, max }) => [id, max - +(id === "pierce")]),
    ),
  );
  await visible(page, "choose");
  const build = page.locator("#buildStrip");
  assert.equal(await build.evaluate((el) => el.scrollHeight > el.clientHeight), true);
  await build.locator("[data-up]").last().click();
  await visible(page, "chooseUpInfo");
  for (const viewport of [
    { width: 900, height: 565 },
    { width: 1280, height: 720 },
    { width: 650, height: 600 },
  ]) {
    await page.setViewportSize(viewport);
    const results = await page.evaluate(() => ({
      cardSpace: document.getElementById("cards").clientHeight,
      ...window.__riftLayoutAudit(),
    }));
    assert.ok(results.cardSpace > 64, `Reward cards were clipped at ${viewport.width}×${viewport.height}`);
    assert.equal(results.ok, true, JSON.stringify(results.findings));
  }
  await press("#cards [data-pick]");
  await page.waitForFunction(
    () => window.__riftTest.game.world.wave === 77 && document.getElementById("choose").hidden,
  );
  assert.deepEqual(errors, []);
});

test("off-screen enemy and heal markers point toward their targets", { timeout: 60000 }, async (t) => {
  const { page, errors } = await openGame(t, "desktop");
  const rows = await page.evaluate(() => {
    const { renderer, overlay } = window.__riftTest;
    const cases = [
      { label: "enemy left", x: -18, z: 0, axis: "x", sign: -1 },
      { label: "enemy right", x: 18, z: 0, axis: "x", sign: 1 },
      { label: "enemy above", x: 0, z: -28, axis: "y", sign: -1 },
      { label: "enemy below", x: 0, z: 9, axis: "y", sign: 1 },
      { label: "enemy behind camera", x: 4, z: 35, axis: "y", sign: 1 },
      { label: "enemy in view", x: 0, z: 0 },
      { label: "heal right", x: 18, z: 0, axis: "x", sign: 1, heal: true },
    ];
    const safe = { t: 14, b: 16, l: 12, r: 20 };
    return [
      [1280, 720],
      [720, 320],
      [390, 730],
    ].flatMap(([w, h]) => {
      const camera = new renderer.camera.constructor(44, w / h, 0.5, 190);
      camera.position.set(0, 14, 10);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const view = { w, h, camera, _v: {}, nums: [], project: renderer.project };
      const canvas = document.createElement("canvas");
      const probe = new overlay.constructor(canvas);
      Object.assign(probe, { w, h, dpr: 1 });
      const draw = probe.g;
      let marker;
      draw.rotate = (angle) => {
        const { e: x, f: y } = draw.getTransform();
        marker = { x, y, dx: Math.cos(angle), dy: Math.sin(angle) };
      };
      return cases.map(({ label, x, z, axis, sign, heal }) => {
        marker = null;
        probe.draw(
          view,
          {
            player: { x: 0, y: 0, alive: true, hp: heal ? 20 : 100 },
            stats: { maxHp: 100 },
            enemies: heal ? [] : [{ type: "ironGolem", x, y: z, hp: 100, maxHp: 100 }],
            pickups: heal ? [{ kind: "heal", x, y: z }] : [],
          },
          null,
          { safe },
        );
        return { label: `${label} at ${w}×${h}`, marker, axis, sign, w, h };
      });
    });
  });
  for (const { label, marker, axis, sign, w, h } of rows) {
    if (!axis) {
      assert.equal(marker, null, label);
      continue;
    }
    assert.ok(marker, label);
    assert.ok(marker[`d${axis}`] * sign > 0.8, `${label} pointed the wrong way`);
    assert.ok((marker[axis] - (axis === "x" ? w : h) / 2) * sign > 0, `${label} appeared on the wrong edge`);
  }
  const cursors = await page.evaluate(() => {
    const { renderer, overlay } = window.__riftTest;
    const screenX = renderer.w * 0.7;
    const screenY = renderer.h * 0.6;
    const hit = renderer.groundAt(screenX, screenY, 1.06);
    const point = renderer.project(hit.x, 1.06, hit.y, {});
    const world = { player: { x: 0, y: 0, alive: true, hp: 100 }, stats: { maxHp: 100 }, enemies: [], pickups: [] };
    const probe = new overlay.constructor(document.createElement("canvas"));
    Object.assign(probe, { w: renderer.w, h: renderer.h, dpr: 1 });
    let angle;
    probe.g.arc = (_x, _y, _r, start, end) => (angle = (start + end) / 2);
    probe.addHurt(world, 0, 0);
    const hasDirectionlessArc = probe.hurts.length > 0;
    probe.addHurt(world, 3, 4);
    probe.draw(renderer, world, null);
    const from = renderer.project(0.6, 0.6, 0.8, {});
    const origin = renderer.project(0, 0.6, 0, {});
    const expected = Math.atan2(from.y - origin.y, from.x - origin.x);
    probe.resetCombat();
    return {
      aimError: Math.hypot(point.x - screenX, point.y - screenY),
      hurtError: Math.abs(angle - expected),
      hasDirectionlessArc,
      reset: probe.hurts.length === 0 && probe.c.hidden,
    };
  });
  assert.ok(cursors.aimError < 0.01, "Mouse aim round-trips at shot height");
  assert.ok(cursors.hurtError < 1e-6, "Damage direction matches the camera projection");
  assert.equal(cursors.hasDirectionlessArc, false);
  assert.equal(cursors.reset, true);
  assert.deepEqual(errors, []);
});

for (const tablet of [true, false])
  test(
    `${tablet ? "tablet player" : "phone multitouch"} flow`,
    { timeout: process.env.TEST_DRAW === "1" ? 180000 : tablet ? 30000 : 25000 },
    async (t) => {
      const started = performance.now();
      const { page, press, errors, stopServer } = await openGame(t, tablet);
      const phase = (name) => t.diagnostic(`${name}: ${((performance.now() - started) / 1000).toFixed(1)} s`);
      if (tablet) {
        const health = await page.evaluate(() => window.__riftTest.health({ context: "browser-test" }));
        assert.deepEqual(
          health.filter((check) => check.status === "FAIL"),
          [],
          "Startup health checks must pass",
        );
        await press('[data-go="settings"]');
        await visible(page, "settings");
        await page.evaluate(() => {
          const renderer = window.__riftTest.renderer.renderer,
            original = renderer.setSize;
          window.__settingsResize = { count: 0, restore: () => (renderer.setSize = original) };
          renderer.setSize = function (...args) {
            window.__settingsResize.count++;
            return original.apply(this, args);
          };
        });
        await page.evaluate(
          () =>
            new Promise((resolve) => {
              window.dispatchEvent(new Event("resize"));
              window.dispatchEvent(new Event("resize"));
              requestAnimationFrame(() => requestAnimationFrame(resolve));
            }),
        );
        await press('#setFrameRate [data-v="120"]');
        assert.equal(await page.evaluate(() => window.__riftTest.store.data.settings.frameRate), 120);
        assert.equal(await page.evaluate(() => window.__riftTest.renderer.renderer.shadowMap.enabled), true);
        await press('#setFrameRate [data-v="30"]');
        await press("#setNumbers");
        assert.equal(await page.evaluate(() => window.__riftTest.renderer.numbers), false);
        assert.equal(
          await page.evaluate(() => {
            const watched = window.__settingsResize;
            watched.restore();
            return watched.count;
          }),
          0,
          "Settings and repeated viewport notifications must retain the canvas drawing buffer",
        );
        await page.setViewportSize({ width: 1000, height: 740 });
        await page.waitForFunction(() => {
          const r = window.__riftTest.renderer;
          return r.w === 1000 && r.h === 740 && r.canvas.width === Math.floor(1000 * r.dpr);
        });
        await page.setViewportSize({ width: 1024, height: 768 });
        await page.waitForFunction(() => {
          const r = window.__riftTest.renderer;
          return r.w === 1024 && r.h === 768 && r.canvas.height === Math.floor(768 * r.dpr);
        });
        // A phone may background while the player fetches a backup from another app.
        // Subscribe before opening the dialog so Chromium can install native chooser interception.
        const chooserEvent = page.waitForEvent("filechooser");
        await press("#restoreBtn");
        await page.locator("#saveImport").fill('{"game":"riftline","v":1,"shards":123}');
        await page.locator("#dlgBtns button").last().focus();
        await page.keyboard.press("Tab");
        assert.equal(await page.evaluate(() => document.activeElement.id), "saveFile");
        await page.keyboard.press("Enter");
        const chooser = await chooserEvent;
        await chooser.setFiles({
          name: "oversized.json",
          mimeType: "application/json",
          buffer: Buffer.alloc(1024 * 1024, 32),
        });
        await page.getByText("This save file is too large.").waitFor({ state: "visible" });
        const updateState = await page.evaluate(() => {
          let applied = 0;
          const g = window.__riftTest.game;
          g.pendingUpdate = () => applied++;
          Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
          try {
            document.dispatchEvent(new Event("visibilitychange"));
          } finally {
            delete document.visibilityState;
            document.dispatchEvent(new Event("visibilitychange"));
          }
          const result = { applied, pending: !!g.pendingUpdate, text: document.getElementById("saveImport").value };
          g.pendingUpdate = null;
          return result;
        });
        assert.equal(updateState.applied, 0);
        assert.equal(updateState.pending, true);
        assert.equal(updateState.text, '{"game":"riftline","v":1,"shards":123}');
        await press("#dlgBtns button");
        await press("#settings [data-back]");
        await visible(page, "home");
        phase("boot and settings");
      }

      await press("#playBtn");
      await visible(page, "hud");
      await page.waitForFunction(() => window.__riftTest.game.world?.time > 0.1);
      const start = await page.evaluate(() => {
        const w = window.__riftTest.game.world;
        w.god = true;
        return { x: w.player.x, y: w.player.y, dashes: w.runStats.dashes };
      });
      const cdp = await page.context().newCDPSession(page);
      await page.mouse.click(280, 190, { button: "right" });
      await page.mouse.click(340, 200);
      const ignored = await page.evaluate(() => {
        const { game } = window.__riftTest;
        return {
          keys: game.input.keys.size,
          mouse: game.input.mouse.down || Number.isFinite(game.input.mouse.x),
          paused: game.paused,
          dashes: game.world.runStats.dashes,
          touch: document.documentElement.classList.contains("device-touch"),
        };
      });
      assert.deepEqual(ignored, { keys: 0, mouse: false, paused: false, dashes: start.dashes, touch: true });
      assert.equal(await page.locator("#dashBtn .key").isVisible(), false);
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 160, y: 260, id: 1 }] });
      await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 220, y: 230, id: 1 }] });
      try {
        await page.waitForFunction((p) => {
          const w = window.__riftTest.game.world;
          return Math.hypot(w.player.x - p.x, w.player.y - p.y) > 1;
        }, start);
        if (!tablet) {
          const partialSample = await page.evaluate(() => {
            const { input, world } = window.__riftTest.game;
            const { ox, oy, x, y } = input.move;
            const radius = input.radius();
            input.move.x = ox + radius * 0.28;
            input.move.y = oy;
            const out = input.sample(world, window.__riftTest.store.data.settings, 1 / 60);
            input.move.x = x;
            input.move.y = y;
            return { mx: out.mx, my: out.my };
          });
          assert.ok(
            Math.abs(Math.hypot(partialSample.mx, partialSample.my) - 1) < 1e-6,
            "Dragging the move stick partway past the deadzone must output full speed",
          );
          const move = { x: 326, y: 230, id: 1 };
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move] });
          await page.waitForFunction((x) => window.__riftTest.game.input.move.x === x, move.x);
          const travel = await page.evaluate(() => {
            const { input } = window.__riftTest.game;
            const { x, y, ox, oy } = input.move;
            return { ox, distance: Math.hypot(x - ox, y - oy), radius: input.radius() };
          });
          assert.ok(travel.ox > 240, "The default movement base follows a long drag");
          assert.ok(Math.abs(travel.distance - travel.radius) < 0.1);
          move.x = 240;
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move] });
          await page.waitForFunction(() => {
            const { x, ox } = window.__riftTest.game.input.move;
            return x === 240 && x < ox;
          });

          // Both sticks and DASH must coexist without stealing the movement pointer.
          const aim = { x: 680, y: 250, id: 2 };
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [move, aim],
          });
          aim.x -= 80;
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchMove",
            touchPoints: [move, aim],
          });
          await page.waitForFunction((x) => window.__riftTest.game.input.aim.x === x, aim.x);
          const aimTravel = await page.evaluate(() => {
            const { input } = window.__riftTest.game;
            return { ox: input.aim.ox, radius: input.radius() };
          });
          assert.ok(aimTravel.ox < 680 && Math.abs(aimTravel.ox - aim.x - aimTravel.radius) < 0.1);
          aim.x = 680;
          await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move, aim] });
          await page.waitForFunction(() => {
            const { x, ox } = window.__riftTest.game.input.aim;
            return x === 680 && x > ox;
          });
          const dash = await page.locator("#dashBtn").boundingBox();
          await cdp.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: [move, aim, { x: dash.x + dash.width / 2, y: dash.y + dash.height / 2, id: 3 }],
          });
          await page.waitForFunction((p) => window.__riftTest.game.world.runStats.dashes > p.dashes, start);
        }
      } finally {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
      }
      if (tablet) await press("#dashBtn");
      await page.waitForFunction((p) => window.__riftTest.game.world.runStats.dashes > p.dashes, start);
      await press("#pauseBtn");
      await visible(page, "pause");
      assert.equal(await page.evaluate(() => window.__riftTest.game.paused), true);
      await press("#resumeBtn");
      await page.waitForFunction(() => !window.__riftTest.game.paused);
      const landscape = page.viewportSize();
      await page.setViewportSize({ width: landscape.height, height: landscape.width });
      await page.locator("#rotate").waitFor({ state: "visible" });
      await page.waitForFunction(() => window.__riftTest.game.paused);
      const pausedAt = await page.evaluate(() => {
        const { game } = window.__riftTest;
        game.resume();
        return { time: game.world.time, resumeAt: game.resumeAt };
      });
      assert.equal(pausedAt.resumeAt, 0, "Portrait cannot resume gameplay");
      await page.setViewportSize(landscape);
      await page.locator("#rotate").waitFor({ state: "hidden" });
      await visible(page, "pause");
      assert.equal(await page.evaluate(() => window.__riftTest.game.world.time), pausedAt.time);
      await press("#resumeBtn");
      await page.waitForFunction(() => !window.__riftTest.game.paused);
      phase("move, dash, pause and resume");

      if (!tablet) {
        assert.deepEqual(errors, []);
        return;
      }

      // Prepare the end of a wave; its transition and upgrade selection use the live game loop/UI.
      await page.evaluate(() => {
        const w = window.__riftTest.game.world;
        w.planIdx = w.plan.length;
        w.markers.length = 0;
        w.bossPending = null;
        w.championPending = null;
        for (const e of [...w.enemies]) w.killEnemy(e);
      });
      await visible(page, "choose");
      await visible(page, "chooseFirstHint");
      await page.waitForFunction(() => {
        const { game, renderer } = window.__riftTest;
        const key = game.world.nextLayout?.arena.key;
        return game._settledOverlayFrames === 2 && key && key === renderer.arena.prepared?.key;
      });
      const sleeping = await page.evaluate(async () => {
        const { game, renderer } = window.__riftTest;
        const last = game.last;
        window.preparedCover = renderer.arena.prepared.obsGroup;
        for (let i = 0; i < 6; i++) await new Promise(requestAnimationFrame);
        return game.last === last;
      });
      assert.equal(sleeping, true, "the game loop sleeps on a settled card offer");
      await press("#cards [data-pick]");
      // the Lantern Road map: walk on to a fight
      await page.locator("#road").waitFor({ state: "visible" });
      await press(
        "#roadChoices .road-card:is(.kind-fight, .kind-ambush, .kind-hunt, .kind-nests, .kind-gather, .kind-lamps, .kind-hold, .kind-rift)",
      );
      await page.waitForFunction(() => {
        const { game, renderer } = window.__riftTest;
        return game.world.wave === 2 && renderer.arena.layKey === game.world.arena.key;
      });
      assert.equal(await page.evaluate(() => window.__riftTest.renderer.arena.obsGroup === window.preparedCover), true);
      await page.waitForFunction(() => JSON.parse(localStorage.getItem("riftline.save.v1")).run?.wave === 2);
      phase("wave clear and upgrade");

      // Wait until the installed worker controls this page before cutting the network.
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      await stopServer();
      await page.context().setOffline(true);
      const offlinePage = await page.reload();
      assert.ok(offlinePage?.fromServiceWorker(), "Offline navigation should come from the service worker");
      await visible(page, "continueBtn");
      await press("#continueBtn");
      await page.waitForFunction(
        () => window.__riftTest.game.world?.wave === 2 && !document.getElementById("hud").hidden,
      );
      assert.equal(await page.evaluate(() => window.__riftTest.store.data.settings.numbers), false);
      await page.waitForFunction(() => !!window.__riftTest.game.sound.physical?.bank);
      phase("offline reload and saved-run continue");
      const hullBeforeFinalHit = await page.evaluate(() => {
        const w = window.__riftTest.game.world;
        w.god = false;
        w.player.iT = 0;
        w.player.dashT = 0;
        w.player.shield = false;
        w.hurtPlayer(1, null, null, "devil", true);
        const hull = w.player.hp;
        w.hurtPlayer(99999, null, null, "devil", true);
        return hull;
      });
      await visible(page, "over");
      await visible(page, "overCause");
      assert.equal(await page.locator("#overCause").textContent(), "Final hit · Dust devil");
      assert.equal(await page.locator("#overRecap .hit.final .hd").textContent(), `−${hullBeforeFinalHit}`);
      assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("riftline.save.v1")).run), null);
      await press("#homeBtn");
      await visible(page, "home");
      assert.equal(await page.evaluate(() => !!window.__riftTest.game.crashed), false);
      assert.deepEqual(errors, []);
      phase("death, summary and return home");
    },
  );

test(
  "desktop player flow (keyboard + mouse)",
  { timeout: process.env.TEST_DRAW === "1" ? 180000 : 35000 },
  async (t) => {
    // Its live run would wedge the shared browser's GPU process for the next test (headless shell 1254+)
    const { page, press, errors } = await openGame(t, "desktop", { isolatedBrowser: true });
    const health = await page.evaluate(() => window.__riftTest.health({ context: "browser-desktop" }));
    assert.deepEqual(
      health.filter((check) => check.status === "FAIL"),
      [],
      "Startup health checks must pass on desktop",
    );
    const homeState = await page.evaluate(async () => {
      const specs = ['400 16px "Baskervville"', '700 16px "Instrument Sans"'];
      const loaded = await Promise.all(specs.map((spec) => document.fonts.load(spec)));
      const { store, ui } = window.__riftTest;
      store.data.threatMax = 1;
      ui.stepThreat(1);
      const trial1Desc = document.getElementById("tDesc").textContent;
      ui.stepThreat(-1);
      return {
        desktop: document.body.classList.contains("device-desktop"),
        touchInput: document.documentElement.classList.contains("device-touch"),
        fontsLoaded: loaded.every((faces) => faces.length > 0),
        logoFont: getComputedStyle(document.querySelector("#home .logo")).fontFamily,
        ctaFont: getComputedStyle(document.querySelector("#playBtn")).fontFamily,
        trial1Desc,
        audit: window.__riftLayoutAudit(),
      };
    });
    assert.equal(homeState.desktop, true);
    assert.equal(homeState.touchInput, false);
    assert.equal(homeState.fontsLoaded, true, "Bundled Baskervville & Instrument Sans fonts must load");
    assert.match(homeState.logoFont, /Baskervville/);
    assert.match(homeState.ctaFont, /Instrument Sans/);
    assert.doesNotMatch(homeState.trial1Desc, /Shards ×/, "Trial I description must not duplicate shards multiplier");
    assert.equal(homeState.audit.ok, true, JSON.stringify(homeState.audit.findings));

    await press('[data-go="settings"]');
    await visible(page, "settings");
    const settingsCheck = await page.evaluate(() => {
      const sfxSlider = document.getElementById("setSfx");
      sfxSlider.value = "0.55";
      sfxSlider.dispatchEvent(new Event("input", { bubbles: true }));
      return {
        hasVibration: !!document.getElementById("setVibration") || !!document.getElementById("setVibTest"),
        hasAmbienceSlider: !!document.getElementById("setAmb") || !!document.getElementById("setAmbV"),
        sfxOut: document.getElementById("setSfxV")?.textContent,
        musicOut: document.getElementById("setMusicV")?.textContent,
        ambVol: window.__riftTest.game.sound.ambVol,
        updateBtnHidden: document.getElementById("updateReadyBtn")?.hidden,
        audit: window.__riftLayoutAudit(),
      };
    });
    assert.equal(settingsCheck.hasVibration, false, "Vibration setting and test button must be completely removed");
    assert.equal(settingsCheck.hasAmbienceSlider, false, "Ambient sound slider must be removed from Settings");
    assert.equal(settingsCheck.sfxOut, "55%", "SFX slider must display live percentage readout");
    assert.match(settingsCheck.musicOut || "", /^\d+%$/, "Music slider must display percentage readout");
    assert.ok(settingsCheck.ambVol > 0, "Biome ambience must stay automatically audible when sound is active");
    assert.equal(settingsCheck.updateBtnHidden, true, "Update ready button must be hidden until a new SW waits");
    assert.equal(settingsCheck.audit.ok, true, JSON.stringify(settingsCheck.audit.findings));

    await page.locator("#hudEditRow").waitFor({ state: "hidden" });
    assert.equal(await page.locator("#settingsControlsCard").count(), 0);
    const performanceSetting = page.getByRole("checkbox", { name: /Performance overlay/ });
    assert.equal(await performanceSetting.isChecked(), false);
    assert.equal(await page.locator("#performanceOverlay").isVisible(), false);
    await performanceSetting.check();
    assert.equal(await page.locator("#performanceOverlay").isVisible(), false);
    await page.keyboard.press("Escape");
    await visible(page, "home");

    const previewError = await page.evaluate(() => {
      const { renderer } = window.__riftTest;
      const hero = renderer.player;
      hero.aimYaw = renderer.time * 0.32 + Math.PI / 2;
      renderer.drawMenuPlayer(1 / 60);
      return Math.abs(hero.weaponBearing.rotation.y - hero.base.rotation.y);
    });
    assert.ok(previewError < 1e-6, "The preview weapon follows the Keeper's turn");

    await press("#playBtn");
    await visible(page, "hud");
    await page.waitForFunction(() => window.__riftTest.game.world?.time > 0.1);
    const readout = page.locator("#performanceOverlay");
    await readout.filter({ hasText: /^\d+ FPS · \d+\.\d ms CPU$/ }).waitFor({ state: "visible" });
    const measuredFps = Number.parseInt(await readout.textContent(), 10);
    assert.ok(measuredFps > 0 && measuredFps <= 32, `30 FPS cap measured ${measuredFps} FPS`);
    assert.equal(await page.locator("#pauseBtn .key").count(), 0);

    const hudDesktop = await page.evaluate(() => ({
      activeTag: document.activeElement?.tagName,
      dashKey: getComputedStyle(document.querySelector("#dashBtn .key")).display !== "none",
      novaKey: getComputedStyle(document.querySelector("#fireBurstBtn .key")).display !== "none",
      gravityBellKey: getComputedStyle(document.getElementById("gravityBellKey")).display !== "none",
      cursor: getComputedStyle(document.getElementById("touch")).cursor,
      touchInput: document.documentElement.classList.contains("device-touch"),
      audit: window.__riftLayoutAudit(),
    }));
    assert.equal(hudDesktop.activeTag, "BODY");
    assert.equal(hudDesktop.dashKey, true);
    assert.equal(hudDesktop.novaKey, true);
    assert.equal(hudDesktop.gravityBellKey, true);
    assert.equal(hudDesktop.cursor, "none");
    assert.equal(hudDesktop.touchInput, false);
    assert.equal(hudDesktop.audit.ok, true, JSON.stringify(hudDesktop.audit.findings));

    // Modifier combos must pass through to browser shortcuts cleanly.
    await page.keyboard.press("Control+KeyP");
    await page.keyboard.press("Control+Space");
    const modCheck = await page.evaluate(() => ({
      paused: window.__riftTest.game.paused,
      dash: window.__riftTest.game.input.pending.dash,
    }));
    assert.deepEqual(modCheck, { paused: false, dash: 0 });

    const start = await page.evaluate(() => {
      const w = window.__riftTest.game.world;
      w.god = true;
      return { x: w.player.x, y: w.player.y, dashes: w.runStats.dashes };
    });

    // WASD + Arrow keys movement
    await page.keyboard.down("KeyD");
    await page.waitForFunction((p) => window.__riftTest.game.world.player.x > p.x + 1.2, start);
    await page.keyboard.up("KeyD");
    const afterRight = await page.evaluate(() => window.__riftTest.game.world.player.x);
    await page.keyboard.down("ArrowLeft");
    await page.waitForFunction((x) => window.__riftTest.game.world.player.x < x - 0.8, afterRight);
    await page.keyboard.up("ArrowLeft");

    const turning = await page.evaluate(() => {
      const { game, renderer } = window.__riftTest;
      const world = game.world;
      const player = world.player;
      const previous = { aim: player.aim, firing: player.firing, manual: player.manual };
      Object.assign(player, { aim: Math.PI / 2, firing: false, manual: false });
      renderer.player.aimYaw = 0;
      renderer.frame(1 / 60, world);
      Object.assign(player, previous);
      return {
        body: renderer.player.base.rotation.y,
        weapon: renderer.player.weaponBearing.rotation.y,
        compass: renderer.heroLocator.compass.rotation.y,
      };
    });
    assert.ok(turning.body < 0 && turning.body > -Math.PI / 2, "The Keeper is mid-turn");
    assert.equal(turning.weapon, turning.body);
    assert.equal(turning.compass, turning.body, "The ground arrow follows the visible turn");

    // Aiming without Auto Fire turns the body and weapon together before the mouse is clicked.
    const beforeAim = await page.evaluate(() => {
      const { game, store } = window.__riftTest;
      store.data.settings.autoFire = false;
      const w = game.world;
      const enemy = w.spawnEnemy("hedgehog", w.player.x - 5, w.player.y, {});
      enemy.spawnT = 0;
      return w.player.shotN;
    });
    const aimPoint = await page.evaluate(() => ({
      x: Math.round(innerWidth * 0.8),
      y: Math.round(innerHeight * 0.45),
    }));
    await page.mouse.move(aimPoint.x, aimPoint.y);
    await page.waitForFunction((shotN) => {
      const { game, renderer } = window.__riftTest;
      const p = game.world.player;
      const hero = renderer.player;
      return (
        p.manual &&
        !p.firing &&
        p.shotN === shotN &&
        Math.abs(p.aim) < 0.35 &&
        Math.abs(hero.base.rotation.y + p.aim) < 1e-6 &&
        Math.abs(hero.weaponBearing.rotation.y + p.aim) < 1e-6
      );
    }, beforeAim);
    // Mouse LMB fires. RMB alone dashes.
    await page.mouse.down({ button: "left" });
    await page.waitForFunction(() => {
      const p = window.__riftTest.game.world.player;
      return p.manual && p.firing && Math.abs(Math.atan2(Math.sin(p.aim), Math.cos(p.aim))) < 0.35;
    });
    await page.mouse.up({ button: "left" });
    await page.evaluate(() => {
      window.__riftTest.game.world.player.face = Math.PI;
    });
    await page.mouse.click(aimPoint.x, aimPoint.y, { button: "right" });
    await page.waitForFunction((d) => window.__riftTest.game.world.runStats.dashes === d + 1, start.dashes);
    assert.ok(await page.evaluate(() => window.__riftTest.game.world.player.dashX > 0.85));
    assert.equal(await page.evaluate(() => window.__riftTest.game.input.mouse.down), false);
    const beforeHudDash = await page.evaluate(() => {
      const { game } = window.__riftTest;
      game.store.data.settings.autoFire = true;
      game.world.player.dashT = 0;
      game.world.player.dashCdT = 0;
      return game.world.runStats.dashes;
    });

    // Left-click #dashBtn blurs focus so Space works right after; then test E nova and G singularity.
    await press("#dashBtn");
    await page.waitForFunction((d) => window.__riftTest.game.world.runStats.dashes > d, beforeHudDash);
    assert.equal(await page.evaluate(() => document.activeElement?.id || "BODY"), "BODY");
    const dashCount = await page.evaluate(() => {
      const w = window.__riftTest.game.world;
      w.player.dashT = 0;
      w.player.dashCdT = 0;
      return w.runStats.dashes;
    });
    await page.keyboard.press("Space");
    await page.waitForFunction((d) => window.__riftTest.game.world.runStats.dashes > d, dashCount);

    const bufferDash = (cooldown) =>
      page.evaluate((cd) => {
        const w = window.__riftTest.game.world;
        Object.assign(w.player, { dashCdT: cd, dashT: 0, dashN: 0 });
        window.dispatchEvent(new KeyboardEvent("keydown", { code: "Space", key: " " }));
        return w.runStats.dashes;
      }, cooldown);
    const buffered = await bufferDash(0.065);
    await page.waitForFunction((d) => window.__riftTest.game.world.runStats.dashes === d + 1, buffered);
    const expired = await bufferDash(0.28);
    await page.waitForFunction(() => window.__riftTest.game.world.player.dashN > 0);
    assert.equal(await page.evaluate(() => window.__riftTest.game.world.runStats.dashes), expired);

    // A new player meets Burst and Bell through their tips first (5.15.0); this player has seen them
    await page.evaluate(() => {
      const seen = window.__riftTest.store.data.seen;
      if (!document.getElementById("hud").classList.contains("lock-fireBurst")) throw new Error("Burst is not locked");
      seen.tip_fireBurst = seen.tip_gravityBell = true;
    });
    await page.evaluate(() => {
      const w = window.__riftTest.game.world;
      w.player.fireBurst = 100;
      if (w.player.gadgetN < 1) w.player.gadgetN = 1;
      w.spawnEnemy("hedgehog", w.player.x + 4, w.player.y, {});
    });
    await page.keyboard.press("KeyE");
    await page.waitForFunction(() => window.__riftTest.game.world.player.fireBurst < 100);
    const preGadget = await page.evaluate(() => window.__riftTest.game.world.player.gadgetN);
    await page.keyboard.press("KeyG");
    await page.waitForFunction((n) => window.__riftTest.game.world.player.gadgetN < n, preGadget);

    // Esc pauses, Pause -> Settings -> Esc returns to Pause, P resumes
    await page.keyboard.press("Escape");
    await visible(page, "pause");
    assert.equal(await readout.isVisible(), false);
    assert.equal(await page.locator("#pause .controls-card").count(), 0);
    await press("#pauseSetBtn");
    await visible(page, "settings");
    assert.equal(await page.evaluate(() => document.getElementById("settings").classList.contains("in-run")), true);
    assert.equal(await performanceSetting.isChecked(), true);
    await performanceSetting.uncheck();
    await page.keyboard.press("Escape");
    await hidden(page, "settings");
    await visible(page, "pause");
    await page.keyboard.press("KeyP");
    await visible(page, "resumeCount");
    const interrupted = await page.evaluate(() => {
      const { game } = window.__riftTest;
      const remaining = game.resumeAt - performance.now();
      const time = game.world.time;
      Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
      delete document.visibilityState;
      document.dispatchEvent(new Event("visibilitychange"));
      return { remaining, time, paused: game.paused };
    });
    assert.ok(interrupted.remaining > 600 && interrupted.remaining <= 800);
    assert.equal(interrupted.paused, true);
    await hidden(page, "resumeCount");
    await visible(page, "pause");
    assert.equal(await page.evaluate(() => window.__riftTest.game.world.time), interrupted.time);
    await page.keyboard.press("KeyP");
    await visible(page, "resumeCount");
    await page.waitForFunction(() => !window.__riftTest.game.paused);
    await hidden(page, "resumeCount");
    assert.equal(await readout.isVisible(), false);

    // Wave clear, reroll, seal, and pick with keyboard shortcuts.
    await page.evaluate(() => {
      const w = window.__riftTest.game.world;
      w.rerolls = 2;
      w.banishes = 1;
      w.ws.seal = 1;
      w.planIdx = w.plan.length;
      w.markers.length = 0;
      w.bossPending = null;
      w.championPending = null;
      for (const e of [...w.enemies]) w.killEnemy(e);
    });
    await visible(page, "choose");
    assert.equal(await page.locator("#choose .card-key").count(), 0);
    const choiceAudit = await page.evaluate(() => window.__riftLayoutAudit());
    assert.equal(choiceAudit.ok, true, JSON.stringify(choiceAudit.findings));

    const rarityCheck = await page.evaluate(() => {
      const { game, ui } = window.__riftTest;
      const w = game.world;
      const savedOffer = w.offer;
      w.offer = ["dmg", "orbit", "acidCoat", "killStreak", "halo", "brambleSnare"];
      ui.renderCards(w);
      const cards = [...document.querySelectorAll("#cards .card")];
      const styles = cards.map((el) => {
        const cs = getComputedStyle(el);
        return {
          cls: el.className,
          bg: cs.backgroundColor,
          border: cs.borderTopColor,
          titleFont: getComputedStyle(el.querySelector("b")).fontFamily,
          badge: el.querySelector(".lv")?.textContent || "",
        };
      });
      w.offer = savedOffer;
      ui.renderCards(w);
      return styles;
    });
    assert.equal(new Set(rarityCheck.map((s) => s.bg)).size, 6, "all 6 card tiers must have distinct card body colors");
    assert.equal(
      new Set(rarityCheck.map((s) => s.border)).size,
      6,
      "all 6 card tiers must have distinct border colors",
    );
    for (const row of rarityCheck) {
      assert.match(row.titleFont, /Baskervville/, "upgrade card titles must use Baskervville serif");
      assert.match(row.badge, /^[◇◆◈★✦♛]\s/, `tier badge must include geometric crest: ${row.badge}`);
    }

    const bossPairs = Object.entries(bossPatterns).flatMap(([boss, attacks]) =>
      [...new Set([...attacks, OVERDRIVE[boss]])].map((attack) => [boss, attack]),
    );
    const calloutRows = await page.evaluate((pairs) => {
      const { overlay } = window.__riftTest;
      const out = pairs.map(([boss, attack]) => {
        overlay.callouts = [];
        overlay.callout(attack, boss);
        return { boss, attack, label: overlay.callouts[0]?.t || "" };
      });
      overlay.callouts = [];
      return out;
    }, bossPairs);
    const obscureCallouts = /\b(carillon|orrery|crucible|crescendo|convergence|rime)\b/i;
    for (const row of calloutRows) {
      assert.ok(row.label.length > 0, `boss ${row.boss} attack "${row.attack}" must have a callout label`);
      assert.doesNotMatch(
        row.label,
        obscureCallouts,
        `boss ${row.boss} attack "${row.attack}" used a term that was meant to be simplified "${row.label}"`,
      );
    }

    await page.keyboard.press("KeyR");
    await page.waitForFunction(() => window.__riftTest.game.world.rerolls === 1);
    await page.keyboard.press("KeyB");
    await page.waitForFunction(() => document.getElementById("cards").classList.contains("banishing"));
    await page.keyboard.press("Digit1");
    await page.waitForFunction(
      () =>
        window.__riftTest.game.world.banishes === 0 &&
        !document.getElementById("cards").classList.contains("banishing"),
    );
    await page.keyboard.press("Digit2");
    // the map opens; the number keys pick a stop too
    await page.locator("#road").waitFor({ state: "visible" });
    const fightKey = await page.evaluate(
      () =>
        1 +
        [...document.querySelectorAll("#roadChoices [data-stop]")].findIndex((b) =>
          /kind-(fight|ambush|hunt|nests|gather|lamps|hold|rift)/.test(b.className),
        ),
    );
    await page.keyboard.press(`Digit${fightKey}`);
    await page.waitForFunction(() => window.__riftTest.game.world.wave === 2 && document.getElementById("road").hidden);

    // The keyboard shortcut remains available on the clean end screen.
    await page.evaluate(() => {
      const w = window.__riftTest.game.world;
      w.god = false;
      w.player.iT = 0;
      w.player.dashT = 0;
      w.player.shield = false;
      w.hurtPlayer(99999, null, null, "devil", true);
    });
    await visible(page, "over");
    assert.equal(await page.locator("#over kbd").count(), 0);
    await page.keyboard.down("KeyW");
    await page.keyboard.press("KeyR");
    await hidden(page, "over");
    await visible(page, "hud");
    await page.waitForFunction(() => window.__riftTest.game.world?.wave === 1);
    assert.equal(await page.evaluate(() => window.__riftTest.game.input.keys.size), 0);
    await page.keyboard.up("KeyW");
    await page.waitForFunction(() => window.__riftTest.game.world.time > 0.2);
    await page.evaluate(() => {
      const { game, store } = window.__riftTest;
      const foreign = JSON.parse(store.text());
      foreign.shards = 987;
      localStorage.setItem("riftline.save.v1", JSON.stringify(foreign));
      game.world.emit("bossDown", { id: "blossomStag", secs: 12, damage: 0 });
    });
    await page.waitForFunction(() => window.__riftTest.game.world.runMedals.some(({ id }) => id === "blossomStag"));
    const merged = await page.evaluate(() => JSON.parse(localStorage.getItem("riftline.save.v1")));
    assert.equal(merged.shards, 987);
    assert.equal(merged.stats.medals.blossomStag.medal, 3);

    assert.deepEqual(errors, []);
  },
);

test("multi-viewport landscape layout and WCAG AA contrast audit", { timeout: 60000 }, async (t) => {
  const { page, errors } = await openGame(t, "desktop");
  const contrast = await page.evaluate(() => {
    const parseRgb = (str) => {
      const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
      return m ? [+m[1], +m[2], +m[3]] : [0, 0, 0];
    };
    const lum = ([r, g, b]) => {
      const f = (c) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    };
    const ratio = (a, b) => {
      const l1 = Math.max(lum(a), lum(b)),
        l2 = Math.min(lum(a), lum(b));
      return (l1 + 0.05) / (l2 + 0.05);
    };
    const probe = document.createElement("div");
    probe.style.color = "var(--mute)";
    probe.style.backgroundColor = "var(--panel)";
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    const muteRgb = parseRgb(cs.color);
    const panelRgb = parseRgb(cs.backgroundColor);
    probe.remove();
    return { muteRgb, panelRgb, ratio: ratio(muteRgb, panelRgb) };
  });
  assert.ok(
    contrast.ratio >= 4.5,
    `--mute (${contrast.muteRgb}) on --panel (${contrast.panelRgb}) must meet WCAG AA >= 4.5:1 (got ${contrast.ratio.toFixed(2)})`,
  );

  const viewports = [
    [1280, 720],
    [1280, 600],
    [1024, 768],
    [844, 390],
    [667, 375],
    [568, 320],
  ];
  for (const [width, height] of viewports) {
    await page.setViewportSize({ width, height });
    // the buttons follow the props once the 3D picture has its new size
    await page.waitForFunction(
      ([w, h]) => {
        const { renderer } = window.__riftTest;
        return renderer.w === w && renderer.h === h && !document.body.classList.contains("camp-moving");
      },
      [width, height],
    );
    const res = await page.evaluate(() => ({
      needsRotate: document.body.classList.contains("needs-rotate"),
      audit: window.__riftLayoutAudit(),
    }));
    assert.equal(res.needsRotate, false, `Home menu must stay usable without rotate lock at ${width}x${height}`);
    assert.equal(
      res.audit.ok,
      true,
      `Layout audit failed at ${width}x${height}: ${JSON.stringify(res.audit.findings)}`,
    );
  }
  assert.equal(
    await page.evaluate(() => document.getElementById("fullscreenRow").hidden),
    true,
    "The fullscreen setting stays hidden on desktop",
  );
  assert.deepEqual(errors, []);
});

test(
  "the fullscreen setting appears on Android-style touch browsers and hides when standalone",
  { timeout: 60000 },
  async (t) => {
    const { page, errors } = await openGame(t, "land");
    const visibleOnTouch = await page.evaluate(() => ({
      enabled: !!document.fullscreenEnabled,
      rowHidden: document.getElementById("fullscreenRow").hidden,
    }));
    assert.equal(visibleOnTouch.enabled, true, "Chromium test runner exposes Fullscreen API");
    assert.equal(
      visibleOnTouch.rowHidden,
      false,
      "Settings fullscreen row should show on fullscreen-capable touch devices",
    );
    assert.deepEqual(errors, []);
  },
);

test("on a phone the first tap fills the screen, and Settings can turn that off", { timeout: 60000 }, async (t) => {
  const { page, errors } = await openGame(t, "land", { fullscreen: true, isolatedBrowser: true });
  const full = () => page.evaluate(() => !!document.fullscreenElement);
  assert.equal(await full(), false);
  // a page with file pickers never takes the tap for itself
  await page.evaluate(() => window.__riftTest.ui.show("settings"));
  await page.locator("#settings h2").tap();
  assert.equal(await full(), false);
  await page.evaluate(() => window.__riftTest.ui.show("home"));
  await page.locator('#campSpots [data-spot="rack"]').tap();
  await page.waitForFunction(() => !!document.fullscreenElement);
  await page.evaluate(() => window.__riftTest.ui.show("settings"));
  await page.locator("#setFullscreenBtn").tap();
  await page.waitForFunction(() => !document.fullscreenElement);
  assert.equal(await page.evaluate(() => window.__riftTest.store.data.settings.fillScreen), false);
  await page.evaluate(() => window.__riftTest.ui.show("home"));
  await page.locator('#campSpots [data-spot="rack"]').tap();
  await page.locator("#armory").waitFor();
  assert.equal(await full(), false);
  assert.deepEqual(errors, []);
});

test(
  "corrosion and vulnerability remain visible on healthy enemies and clear independently",
  { timeout: 30000 },
  async (t) => {
    const { page, errors } = await openGame(t, "desktop");
    const states = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      const overlay = new window.__riftTest.overlay.constructor(canvas);
      Object.assign(overlay, { w: 300, h: 150, dpr: 1 });
      const renderer = {
        w: 300,
        h: 150,
        nums: [],
        project(x, _height, _z, pos) {
          return Object.assign(pos, { x: 150 + 12 * x, y: 75, vis: true });
        },
      };
      const enemies = Array.from({ length: 8 }, (_, x) => ({
        type: "bumbleBee",
        x,
        y: 0,
        r: 0.4,
        hp: 100,
        maxHp: 100,
      }));
      const target = enemies[0];
      const world = { player: { x: 0, y: 0, alive: true, hp: 100 }, stats: { maxHp: 100 }, enemies };
      const pixel = (x) => Array.from(overlay.g.getImageData(x, 75, 1, 1).data);

      target.corrodeT = 1;
      overlay.draw(renderer, world, null);
      const corrosion = pixel(150);
      target.glazeT = 1;
      overlay.draw(renderer, world, null);
      const both = [pixel(145), pixel(153)];
      target.corrodeT = 0;
      overlay.draw(renderer, world, null);
      const vulnerability = [pixel(145), pixel(150)];
      target.glazeT = 0;
      overlay.draw(renderer, world, null);
      return { corrosion, both, vulnerability, cleared: canvas.hidden && pixel(150)[3] === 0 };
    });
    assert.deepEqual(states, {
      corrosion: [142, 242, 168, 255],
      both: [
        [142, 242, 168, 255],
        [230, 180, 255, 255],
      ],
      vulnerability: [
        [0, 0, 0, 0],
        [230, 180, 255, 255],
      ],
      cleared: true,
    });
    assert.deepEqual(errors, []);
  },
);
