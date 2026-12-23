// Onboarding, core progression and the simplified menu use real touch paths.
import test from "node:test";
import assert from "node:assert/strict";
import { openGame } from "./support/game.mjs";

globalThis.__RL_VERSION__ ??= "test";
globalThis.__RL_BUILD__ ??= "test";
const { upgradeList } = await import("../src/data/upgrades.js");
const timeout = process.env.TEST_DRAW === "1" ? 180000 : 30000;
// Software WebGL can take longer than the final coach card's game time.
const tutorialTimeout = { timeout: process.env.TEST_DRAW === "1" ? 45000 : 12000 };

test("a short phone can continue a saved checkpoint offline", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "phone", { viewport: { width: 667, height: 375 } });
  await press("#playBtn");
  await page.evaluate(() => {
    const key = "riftline.save.v1";
    const save = JSON.parse(localStorage.getItem(key));
    save.shards = 350;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  assert.equal((await page.reload()).fromServiceWorker(), true);
  assert.equal(await page.evaluate(() => window.__riftTest.store.data.shards), 350);
  await press("#continueBtn");
  await press("#pauseBtn");
  assert.ok(await page.locator("#pause").isVisible());
  assert.deepEqual(errors, []);
});

test("a lost graphics context pauses the run and waits for an explicit resume", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "desktop", { viewport: { width: 800, height: 450 } });
  await press("#playBtn");
  await page.waitForFunction(() => window.__riftTest.game.world?.time > 0.1);
  await page.keyboard.down("KeyD");
  await page.evaluate(() => {
    const gl = window.__riftTest.renderer.renderer.getContext();
    const extension = gl.getExtension("WEBGL_lose_context");
    window.restoreGraphics = () => extension.restoreContext();
    extension.loseContext();
  });
  const resume = page.locator("#resumeBtn");
  await resume.filter({ hasText: "Waiting for graphics" }).waitFor();
  assert.equal(await resume.isDisabled(), true);
  assert.equal(await page.locator("#restartBtn").isDisabled(), true);
  const frozen = await page.evaluate(() => ({
    time: window.__riftTest.game.world.time,
    frame: window.__riftTest.renderer.renderer.info.render.frame,
  }));
  await page.keyboard.press("Escape");
  assert.deepEqual(
    await page.evaluate(() => {
      const { game } = window.__riftTest;
      return { time: game.world.time, paused: game.paused, resumeAt: game.resumeAt, keys: game.input.keys.size };
    }),
    { time: frozen.time, paused: true, resumeAt: 0, keys: 0 },
  );
  await page.keyboard.up("KeyD");
  await page.evaluate(() => window.restoreGraphics());
  await resume.filter({ hasText: /^Resume$/ }).waitFor();
  assert.equal(await page.evaluate(() => window.__riftTest.game.world.time), frozen.time);
  await press("#resumeBtn");
  await page.waitForFunction(
    ({ time, frame }) =>
      window.__riftTest.game.world.time > time && window.__riftTest.renderer.renderer.info.render.frame > frame,
    frozen,
  );
  assert.deepEqual(errors, ["[riftline] webgl context lost", "[riftline] webgl context restored"]);
});

test("entering Endless writes the exact reward checkpoint before the next frame", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "desktop");
  await press("#playBtn");
  await page.evaluate(() => {
    const { world } = window.__riftTest.game;
    world.startWave(42);
    world.state = "cleared";
    world.stateT = 3;
    world.shards = 40;
    world.offerBoss = true;
  });
  // the last Guardian's choice picks the ending, then the ending pages open
  await page.locator("#interludeChoice").waitFor({ state: "visible" });
  assert.equal(await page.locator("#interludeAhead").isVisible(), false);
  await press("#interludeChoice [data-way=kindle]");
  await page.locator("#story").waitFor();
  await press("#storySkipBtn");
  await page.locator("#endlessBtn").waitFor();
  const saved = await page.evaluate(() => {
    // Read the persistent save in the click's task, before the next animation frame can save it.
    document.getElementById("endlessBtn").click();
    return JSON.parse(localStorage.getItem("riftline.save.v1"));
  });
  assert.equal(saved.run.endless, true);
  assert.ok(saved.run.offer.length > 0);
  assert.equal(saved.shards, 50);
  await page.reload();
  assert.match(await page.locator("#continueBtn").textContent(), /GUARDIAN REWARD/i);
  await press("#continueBtn");
  await page.locator("#choose").waitFor();
  assert.equal(await page.locator("#chooseEyebrow").textContent(), "Star Heart Defeated");
  const restored = await page.evaluate(() => {
    const { game, store } = window.__riftTest;
    return { seed: game.world.seed, offer: game.world.offer, endless: game.world.endless, bank: store.data.shards };
  });
  assert.deepEqual(restored, { seed: saved.run.seed, offer: saved.run.offer, endless: true, bank: saved.shards });
  assert.deepEqual(errors, []);
});

test("a wayside tinker can be walked to, sells a keepsake and survives a reload", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "desktop");
  await press("#playBtn");
  await page.evaluate(() => {
    const { world } = window.__riftTest.game;
    world.startWave(3);
    world.shards = 100;
    world.devVisitor = "tinker";
    world.advance();
  });
  await page.locator("#waysideHint").waitFor();
  // the visitor waits where it stood after a reload
  const spot = await page.evaluate(() => ({ ...window.__riftTest.game.world.wayside }));
  await page.reload();
  await press("#continueBtn");
  await page.locator("#waysideHint").waitFor();
  const back = await page.evaluate(() => ({ ...window.__riftTest.game.world.wayside }));
  assert.deepEqual([back.kind, back.x, back.y], ["tinker", spot.x, spot.y]);
  await page.evaluate(() => {
    const { world } = window.__riftTest.game;
    world.player.x = world.wayside.x + 0.8;
    world.player.y = world.wayside.y;
  });
  await page.locator("#wayside").waitFor();
  const before = await page.evaluate(() => window.__riftTest.game.world.shards);
  await page.keyboard.press("1");
  await page.locator("#wayside").waitFor({ state: "hidden" });
  const after = await page.evaluate(() => {
    const { world } = window.__riftTest.game;
    return { state: world.state, wave: world.wave, keep: world.keep.length, shards: world.shards };
  });
  assert.equal(after.state, "road");
  assert.equal(after.wave, 4);
  assert.equal(after.keep, 1);
  assert.ok(after.shards <= before - 23);
  assert.deepEqual(errors, []);
});

test(
  "the menu is the camp: every prop has its button, the close-ups work and nothing overlaps",
  { timeout },
  async (t) => {
    const { page, press, errors } = await openGame(t, "desktop");
    const placed = () =>
      page.waitForFunction(() => {
        const { ui, renderer } = window.__riftTest;
        const cam = renderer.menuCamera;
        return cam.now && Object.keys(cam.goal).every((k) => cam.now[k] === cam.goal[k]) && ui.screen;
      });
    await placed();
    const camp = await page.evaluate(() => {
      const { renderer } = window.__riftTest;
      const p = {};
      return [...document.querySelectorAll("#home .camp-spot:not([hidden])")].map((btn) => {
        const r = btn.getBoundingClientRect();
        // the prop's own corners all lie under its button
        const inside = renderer.campView.corners(btn.dataset.spot, []).every((c) => {
          renderer.project(c.x, c.y, c.z, p);
          return p.x > r.left - 2 && p.x < r.right + 2 && p.y > r.top - 2 && p.y < r.bottom + 2;
        });
        return {
          spot: btn.dataset.spot,
          inside,
          onScreen: r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
        };
      });
    });
    assert.deepEqual(camp.map((c) => c.spot).sort(), [
      "bench",
      "board",
      "candles",
      "gate",
      "gramophone",
      "lectern",
      "rack",
      "shelf",
    ]);
    assert.ok(
      camp.every((c) => c.inside && c.onScreen),
      JSON.stringify(camp),
    );

    // the rack: a weapon that is owned goes to the Keeper's hands, a locked one can be bought
    await page.evaluate(() => {
      const { store } = window.__riftTest;
      store.data.shards = 5000;
      store.data.threatMax = 2;
    });
    await press('#home [data-go="armory"]');
    await placed();
    await press('[data-weapon="starSpear"]');
    assert.equal(await page.evaluate(() => window.__riftTest.store.data.weapon), "lanternGun");
    await press("#wBuy");
    assert.equal(await page.evaluate(() => window.__riftTest.store.data.weapon), "starSpear");
    assert.equal(await page.locator('[data-weapon="starSpear"]').getAttribute("aria-pressed"), "true");
    await press("#armory [data-back]");

    // the candles: lighting the second lights both, tapping the last one again snuffs it, a locked one only explains
    await press('#home [data-go="trial"]');
    await placed();
    const threat = () => page.evaluate(() => window.__riftTest.store.data.threat);
    await press('[data-spot="candle:2"]');
    assert.equal(await threat(), 2);
    await press('[data-spot="candle:2"]');
    assert.equal(await threat(), 1);
    await press('[data-spot="candle:4"]');
    assert.equal(await threat(), 1);
    assert.match(await page.locator("#tHint").textContent(), /to light this candle/);
    await press("#trial [data-back]");
    assert.match(await page.locator("#playLoadout").textContent(), /Star Spear · Hard 1/);

    await page.evaluate(() => window.__riftTest.game.ui.openBestiary("sparkMoth"));
    await page.locator("#bestiary").waitFor();
    assert.equal(await page.locator("#bestName").textContent(), "Not met yet");
    await page.evaluate(() => (window.__riftTest.store.data.seen.tip_enemy_smallBug = true));
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.locator("#bestName").textContent(), "Small Bug");
    await page.waitForFunction(() => window.__riftTest.renderer.campView.specimen?.type === "smallBug");
    await page.keyboard.press("Escape");
    await page.locator("#home").waitFor();
    await press('#home [data-go="news"]');
    await page.locator("#news").waitFor();
    assert.deepEqual(errors, []);
  },
);

test("a tablet can swipe through the build list during a reward choice", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, true);
  await press("#playBtn");
  await page.waitForFunction(() => window.__riftTest.game.mode === "game");
  await page.evaluate(
    (up) => {
      const { world } = window.__riftTest.game;
      world.startWave(15);
      world.up = up;
      world.state = "cleared";
      world.stateT = 3;
    },
    Object.fromEntries(upgradeList.filter(({ repeat }) => !repeat).map(({ id }) => [id, 1])),
  );
  await page.locator("#choose").waitFor();
  const strip = page.locator("#buildStrip");
  assert.equal(await strip.evaluate((el) => el.scrollHeight > el.clientHeight), true);
  const bounds = await strip.boundingBox();
  const point = { id: 1, x: Math.round(bounds.x + bounds.width / 2), y: Math.round(bounds.y + bounds.height - 12) };
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", [point]);
  await touch("touchMove", [{ ...point, y: point.y - 35 }]);
  await touch("touchMove", [{ ...point, y: point.y - 90 }]);
  await touch("touchEnd", []);
  await page.waitForFunction(() => document.getElementById("buildStrip").scrollTop > 0);
  await strip.locator("[data-up]").last().tap();
  await page.locator("#chooseUpInfo").waitFor();
  assert.equal(await page.evaluate(() => window.__riftTest.game.world.state), "choose");
  assert.deepEqual(errors, []);
});

test("the fixed movement stick is optional and stays anchored after reloading", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, false, { fresh: true, viewport: { width: 568, height: 320 } });
  await press('[data-go="settings"]');
  await press("#hudEditBtn");
  const fixed = page.locator("#heFixed");
  await fixed.waitFor();
  assert.equal(await fixed.isChecked(), false);
  await fixed.tap();
  assert.equal(await fixed.isChecked(), true);
  await press("#heSave");
  await page.reload();
  await page.waitForFunction(() => window.__riftTest?.store.data.settings.stickFixed === true);
  await press("#playBtn");
  // the first run opens with the storybook prologue
  await press("#storySkipBtn");
  const cdp = await page.context().newCDPSession(page);
  const move = { x: 160, y: 260, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [move] });
  try {
    move.x += 140;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move] });
    await page.waitForFunction((x) => window.__riftTest.game.input.move.x === x, move.x);
    const stick = await page.evaluate(() => {
      const { input } = window.__riftTest.game;
      const center = input.fixedMove(input.radius());
      const { active, x, ox, oy } = input.move;
      return { active, x, ox, oy, center };
    });
    assert.equal(stick.active, true);
    assert.equal(stick.x, move.x);
    assert.equal(stick.ox, stick.center.x);
    assert.equal(stick.oy, stick.center.y);
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  }
  assert.deepEqual(errors, []);
});

test("a phone can pick its first craft while a movement thumb is still down", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, false, {
    fresh: true,
    viewport: { width: 667, height: 375 },
  });
  await press("#playBtn");
  // the first run opens with the storybook prologue
  await press("#storySkipBtn");
  await page.waitForFunction(() => window.__riftTest.game.tut?.step === 0);
  const cdp = await page.context().newCDPSession(page);
  const move = { x: 160, y: 260, id: 1 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [move] });
  move.x += 60;
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move] });
  try {
    await page.waitForFunction(() => window.__riftTest.game.tut?.step === 1);
    await page.evaluate(() => {
      const w = window.__riftTest.game.world;
      w.god = true;
      w.planIdx = w.plan.length;
      w.markers.length = 0;
      w.bossPending = null;
      w.championPending = null;
      // three cards that fit: the longest crafts rightly bring up the scroll hint on this screen
      w.makeOffer = () => ["shieldPulse", "crit", "dashBoost"];
      for (const e of [...w.enemies]) w.killEnemy(e);
    });
    await page.locator("#chooseFirstHint").waitFor({ state: "visible" });
    assert.equal(await page.locator("#chooseScrollHint").isVisible(), false);
    const craft = page.locator("#cards [data-pick]").last();
    await craft.waitFor({ state: "visible" });
    const id = await craft.getAttribute("data-pick");
    const bounds = await craft.boundingBox();
    const tap = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2, id: 2 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [move, tap] });
    const slide = { ...tap, x: tap.x - 36 };
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move, slide] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [slide] });
    assert.equal(await page.evaluate(() => window.__riftTest.game.world.state), "choose");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [move, tap] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move, slide] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [move, tap] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [tap] });
    assert.equal(
      await page.evaluate(() => window.__riftTest.game.world.state),
      "choose",
      "A swipe returning to the starting point must not pick a craft",
    );
    await page.evaluate(() => {
      document.addEventListener(
        "pointerup",
        (event) => {
          window.upgradeRelease = {
            primary: event.isPrimary,
            trusted: event.isTrusted,
            card: event.target.closest("[data-pick]")?.dataset.pick,
          };
        },
        { capture: true, once: true },
      );
    });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [move, tap] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [tap] });
    assert.deepEqual(await page.evaluate(() => window.upgradeRelease), { primary: false, trusted: true, card: id });
    await page.waitForFunction(
      () =>
        window.__riftTest.game.world.state === "road" &&
        !document.getElementById("road").hidden &&
        document.getElementById("choose").hidden,
    );
    const run = await page.evaluate(() => JSON.parse(localStorage.getItem("riftline.save.v1")).run);
    assert.equal(run.wave, 1);
    assert.equal(run.atRoad, true);
    assert.equal(run.up[id], 1);
  } finally {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  }
  assert.deepEqual(errors, []);
});

test("a short phone shows each first craft effect without scrolling", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "phone", { viewport: { width: 568, height: 320 } });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await press("#playBtn");
  await page.evaluate(() => {
    const world = window.__riftTest.game.world;
    world.seed = 2;
    world.offer = ["shieldPulse", "crit", "dashBoost"];
    world.state = "choose";
  });
  const effects = page.locator("#cards .craft-effect");
  await effects.first().waitFor();
  assert.equal(await effects.count(), 3);
  await page.evaluate(() => document.fonts.ready);
  const clipped = await effects.evaluateAll((elements) => {
    const cards = document.getElementById("cards");
    const bottom = Math.min(innerHeight, cards.getBoundingClientRect().top + cards.clientHeight);
    return elements
      .filter((element) => element.getBoundingClientRect().bottom > bottom + 1)
      .map((element) => element.closest("[data-pick]").dataset.pick);
  });
  assert.deepEqual(clipped, []);
  await press("#cards [data-pick=shieldPulse]");
  await page.waitForFunction(() => window.__riftTest.game.world.state === "road");
  assert.deepEqual(errors, []);
});

test("a short phone can browse, reroll and resume a five-card boss offer", { timeout }, async (t) => {
  const landscape = { width: 568, height: 320 };
  const { page, press, errors } = await openGame(t, false, { viewport: landscape });
  await press("#playBtn");
  await page.waitForFunction(() => window.__riftTest.game.mode === "game");
  await page.evaluate(() => {
    const w = window.__riftTest.game.world;
    w.seed = 706;
    w.startWave(7);
    w.state = "cleared";
    w.stateT = 2.8;
    w.offerBoss = true;
    w.rerolls = 2;
    w.ws.extraChoice = 1;
    w.banishes = 2;
  });
  const cards = page.locator("#cards");
  const picks = cards.locator("[data-pick]");
  const hint = page.locator("#chooseScrollHint");
  await hint.waitFor({ state: "visible" });
  assert.equal(await picks.count(), 5);
  assert.equal(await hint.textContent(), "Swipe for more →");
  const layout = await page.evaluate(() => window.__riftLayoutAudit());
  assert.equal(layout.ok, true, JSON.stringify(layout.findings));
  const readOffer = () => picks.evaluateAll((nodes) => nodes.map((card) => card.dataset.pick));
  const original = await readOffer();
  const cdp = await page.context().newCDPSession(page);
  const touch = (type, touchPoints) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  const swipeToEnd = async () => {
    const box = await cards.boundingBox();
    const point = { x: Math.round(box.x + box.width - 40), y: Math.round(box.y + box.height / 2), id: 1 };
    await touch("touchStart", [point]);
    await touch("touchMove", [{ ...point, x: point.x - 100 }]);
    await touch("touchMove", [{ ...point, x: point.x - 325 }]);
    await touch("touchEnd", []);
    await hint.filter({ hasText: /^← Swipe for more$/ }).waitFor();
  };
  await swipeToEnd();
  assert.deepEqual(await readOffer(), original);
  assert.equal(await page.evaluate(() => window.__riftTest.game.world.state), "choose");

  await press("#sealBtn");
  assert.equal(await picks.first().isDisabled(), true);
  assert.equal(await hint.textContent(), "← Swipe for more");
  await page.setViewportSize({ width: landscape.height, height: landscape.width });
  await page.locator("#rotate").waitFor({ state: "visible" });
  await page.waitForFunction(() => window.__riftTest.game.paused);
  await page.setViewportSize(landscape);
  await page.locator("#rotate").waitFor({ state: "hidden" });
  await page.locator("#pause").waitFor({ state: "visible" });
  await press("#resumeBtn");
  await hint.waitFor({ state: "visible" });
  assert.deepEqual(await readOffer(), original);
  assert.equal(await picks.first().isDisabled(), true);
  assert.equal(await hint.textContent(), "← Swipe for more");
  await press("#rerollBtn");
  assert.equal(await page.locator("#rerollTxt").textContent(), "Reroll (1)");
  assert.equal(await page.locator("#sealBtn").getAttribute("aria-pressed"), "false");
  assert.equal(await cards.evaluate((el) => el.scrollLeft), 0);
  assert.equal(await hint.textContent(), "Swipe for more →");
  const rerolled = await readOffer();
  assert.equal(rerolled[0], original[0]);
  assert.ok(rerolled.some((id) => !original.includes(id)));

  await page.setViewportSize({ width: 844, height: 390 });
  // the five cards fit sideways here; the hint may only remain to point at text that runs below the card box
  await page.waitForFunction(() => {
    const el = document.getElementById("chooseScrollHint"),
      cards = document.getElementById("cards");
    return el.hidden
      ? !cards.classList.contains("more-below")
      : !/Swipe/.test(el.textContent) && cards.scrollHeight > cards.clientHeight + 1;
  });
  await page.setViewportSize(landscape);
  await hint.waitFor({ state: "visible" });
  await page.waitForFunction(() => navigator.serviceWorker.controller);
  await page.context().setOffline(true);
  assert.equal((await page.reload()).fromServiceWorker(), true);
  await press("#continueBtn");
  await hint.waitFor({ state: "visible" });
  assert.deepEqual(await readOffer(), rerolled);
  assert.equal(await page.locator("#rerollTxt").textContent(), "Reroll (1)");
  assert.equal(await hint.textContent(), "Swipe for more →");
  await swipeToEnd();
  await picks.last().tap();
  await page.locator("#interlude").waitFor({ state: "visible" });
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("riftline.save.v1")).run);
  assert.equal(saved.up[rerolled.at(-1)], 1);
  assert.equal(saved.interlude, true);
  assert.deepEqual(errors, []);
});

test(
  "first-run tutorial accepts touch, unlocks audio and resumes safely after backgrounding",
  { timeout },
  async (t) => {
    const { page, press, errors } = await openGame(t, false, { fresh: true, audio: true });
    await press("#playBtn");
    // the first run opens with the storybook prologue
    await press("#storySkipBtn");
    await page.waitForFunction(() => window.__riftTest.game.tut?.step === 0);
    assert.equal(await page.evaluate(() => window.__riftTest.game.world.hold), true);
    await page.evaluate(() => {
      window.__riftTest.game.world.god = true;
    });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 160, y: 260, id: 1 }] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 220, y: 230, id: 1 }] });
    try {
      await page.waitForFunction(() => window.__riftTest.game.tut?.step === 1);
    } finally {
      await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    }
    assert.equal(await page.evaluate(() => window.__riftTest.game.world.hold), false);
    assert.match(await page.locator("#coachText").textContent(), /Auto-fire is on/);
    // Arrange four kills; the live tutorial, not a test timer, advances its coach.
    await page.evaluate(() => {
      const w = window.__riftTest.game.world;
      for (let i = 0; i < 4; i++) {
        const e = w.spawnEnemy("hedgehog", 5 + i, -3, {});
        w.killEnemy(e);
      }
    });
    await page.waitForFunction(() => window.__riftTest.game.tut?.step === 2);
    assert.equal(
      await page.evaluate(() =>
        window.__riftTest.game.world.hazards.some((hazard) => hazard.kind === "dashPractice" && hazard.dmg === 0),
      ),
      true,
    );
    await press("#dashBtn");
    await page.waitForFunction(() => window.__riftTest.game.tut?.step === 3);
    await page.waitForFunction(() => window.__riftTest.store.data.seen.tutorial === true, null, tutorialTimeout);
    await page.waitForFunction(
      () => window.__riftTest.game.sound.ctx?.state === "running" && window.__riftTest.game.sound.musicScheduled > 0,
    );
    const notes = await page.evaluate(() => window.__riftTest.game.sound.musicScheduled);
    await press("#pauseBtn");
    await page.waitForFunction(() => window.__riftTest.game.sound.playKind === "menu");
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "hidden" });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForFunction(() => window.__riftTest.game.sound.ctx.state === "suspended");
    await page.evaluate(() => {
      delete document.visibilityState;
      document.dispatchEvent(new Event("visibilitychange"));
    });
    assert.equal(await page.evaluate(() => window.__riftTest.game.paused), true);
    await press("#resumeBtn");
    await page.waitForFunction((notes) => {
      const { game } = window.__riftTest;
      return (
        !game.paused &&
        game.sound.ctx.state === "running" &&
        game.sound.playKind === "fight" &&
        game.sound.musicScheduled > notes
      );
    }, notes);

    const beforeRestore = await page.evaluate(() => {
      window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
      return window.__riftTest.game.sound.musicScheduled;
    });
    await page.waitForFunction(() => {
      const { sound } = window.__riftTest.game;
      return sound.ctx.state === "suspended" && sound.timer === null;
    });
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    await page.waitForFunction((before) => {
      const { sound } = window.__riftTest.game;
      return sound.ctx.state === "running" && sound.musicScheduled > before;
    }, beforeRestore);
    assert.deepEqual(errors, []);
  },
);

test("first-run desktop onboarding keeps keyboard and mouse prompts when a touch arrives", { timeout }, async (t) => {
  // A live run left behind on the shared browser wedges Chromium's GPU process in newer headless shells (1254+):
  // the next test's page then never finishes loading. This flow gets a browser of its own that closes with it.
  const { page, press, errors } = await openGame(t, "desktop", { fresh: true, isolatedBrowser: true });
  await press('[data-go="settings"]');
  await page.locator("#setAuto").uncheck();
  await press("#settings [data-back]");
  await press("#playBtn");
  // the first run opens with the storybook prologue
  await press("#storySkipBtn");
  await page.waitForFunction(() => window.__riftTest.game.tut?.step === 0);
  // The run creates the tutorial state before the first frame draws its coach.
  await page
    .locator("#coachText")
    .filter({ hasText: /W A S D or the arrow keys/ })
    .waitFor({ state: "visible" });
  assert.equal(await page.evaluate(() => window.__riftTest.game.world.hold), true);
  await page.evaluate(() => {
    window.__riftTest.game.world.god = true;
  });
  await page.keyboard.down("KeyD");
  await page.waitForFunction(() => window.__riftTest.game.tut?.step === 1);
  await page.keyboard.up("KeyD");
  assert.equal(await page.evaluate(() => window.__riftTest.game.world.hold), false);
  assert.match(await page.locator("#coachText").textContent(), /Hold the left mouse button to aim and shoot/);

  await page.evaluate(() => {
    const w = window.__riftTest.game.world;
    for (let i = 0; i < 4; i++) {
      const e = w.spawnEnemy("hedgehog", 5 + i, -3, {});
      w.killEnemy(e);
    }
  });
  await page.waitForFunction(() => window.__riftTest.game.tut?.step === 2);
  assert.match(await page.locator("#coachText").textContent(), /Press SPACE or right-click to dash/);

  // A touch on a desktop must neither steer the Keeper nor change the prompts.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 160, y: 260, id: 1 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 220, y: 230, id: 1 }] });
  assert.equal(await page.evaluate(() => window.__riftTest.game.input.move.active), false);
  assert.match(await page.locator("#coachText").textContent(), /Press SPACE or right-click to dash/);
  await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });

  await page.keyboard.press("Space");
  await page.waitForFunction(() => window.__riftTest.game.tut?.step === 3);
  await page.waitForFunction(() => window.__riftTest.store.data.seen.tutorial === true, null, tutorialTimeout);
  assert.deepEqual(errors, []);
});

test("a short phone can start with its equipped weapon while previewing locked gear", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "phone", {
    viewport: { width: 568, height: 320 },
    isolatedBrowser: true,
  });
  await press('#home [data-go="armory"]');
  await press('[data-weapon="brassShotgun"]');
  assert.match(await page.locator("#wName").textContent(), /Brass Shotgun/);
  assert.equal(await page.locator("#wBuy").isDisabled(), true);
  assert.equal(await page.locator("#wBlurb").isVisible(), true);
  assert.match(await page.locator("#wBlurb").textContent(), /piercing pellets/);
  assert.match(await page.locator("#wHeld").textContent(), /You carry the Lantern Gun/);
  await press("#armory [data-back]");
  assert.match(await page.locator("#playLoadout").textContent(), /Lantern Gun/);
  assert.equal(await page.locator("#playBtn").isEnabled(), true);
  await press("#playBtn");
  await page.locator("#hud").waitFor();
  assert.equal(await page.evaluate(() => window.__riftTest.game.world.weapon), "lanternGun");
  assert.deepEqual(errors, []);
});

test("keyboard users can navigate the Journal and reach the save file picker", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "desktop");
  await press('[data-go="records"]');
  await page.locator("#recMilestonesTab").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator("#recChronicleTab").getAttribute("aria-selected"), "true");
  await page.locator("#recChroniclePane").waitFor({ state: "visible" });
  await page.keyboard.press("ArrowRight");
  await page.locator("#codexList .codex-card").first().waitFor({ state: "visible" });
  assert.equal(await page.locator("#codexList p").filter({ hasText: /\S/ }).count(), 6);
  // End reaches the Story tab, where a page already read opens again in the storybook
  await page.keyboard.press("End");
  assert.equal(await page.locator("#recStoryTab").getAttribute("aria-selected"), "true");
  await press('#storyList [data-story="prologue_1"]');
  await page.locator("#story").waitFor({ state: "visible" });
  await page.keyboard.press("Escape");
  await page.locator("#story").waitFor({ state: "hidden" });
  await page.keyboard.press("Escape");

  await press('[data-go="settings"]');
  await page.locator("#restoreBtn").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.evaluate(() => document.activeElement?.textContent), "Restore");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "saveFile");
  await page.locator("#saveFile").setInputFiles({
    name: "riftline-test.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"game":"riftline","v":1}'),
  });
  await page.waitForFunction(() => document.getElementById("saveImport").value.includes("riftline"));
  await page.keyboard.press("Escape");
  await page.locator("#dialog").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.activeElement?.id), "restoreBtn");
  assert.deepEqual(errors, []);
});

test("the focused menu keeps workshop upgrades and milestone rewards working", { timeout }, async (t) => {
  // Start this flow outside the browser process used by the preceding offline and audio tests.
  const { page, press, errors } = await openGame(t, false, { isolatedBrowser: true });
  assert.deepEqual(await page.locator("#home [data-go]").evaluateAll((nodes) => nodes.map((n) => n.dataset.go)), [
    "armory",
    "trial",
    "workshop",
    "records",
    "bestiary",
    "news",
    "settings",
  ]);
  assert.equal(await page.locator("#daily, #pacts, #training").count(), 0);
  assert.equal(await page.locator("#recTabs").count(), 1);
  assert.equal(await page.locator("#codexList").count(), 1);
  await page.evaluate(() => {
    const { store, ui } = window.__riftTest;
    store.data.shards = 100;
    store.data.stats.kills = 100;
    store.save("fixture");
    ui.renderHome();
  });
  await press('[data-go="workshop"]');
  await press('[data-buy="healthCoat"]');
  assert.equal(await page.evaluate(() => window.__riftTest.store.data.workshop.healthCoat), 1);
  await press("#workshop [data-back]");
  await press('[data-go="records"]');
  await page.locator("#recMilestonesTab").focus();
  await page.keyboard.press("ArrowRight");
  assert.equal(await page.locator("#recChronicleTab").getAttribute("aria-selected"), "true");
  await page.keyboard.press("Home");
  await press('[data-claim="kills100"]');
  assert.equal(await page.evaluate(() => window.__riftTest.store.data.milestones.kills100), true);
  assert.equal(await page.evaluate(() => window.__riftTest.store.data.shards), 90);
  assert.equal(await page.locator('[data-claim="kills100"]').count(), 0);
  await page.reload();
  await page.waitForFunction(() => window.__riftTest?.store?.data.workshop.healthCoat === 1);
  assert.equal(await page.evaluate(() => window.__riftTest.store.data.shards), 90);
  await press("#playBtn");
  await page.waitForFunction(() => window.__riftTest.game.mode === "game");
  assert.equal(await page.evaluate(() => window.__riftTest.game.world.stats.maxHp), 110);
  await page.evaluate(() => {
    const { game, ui } = window.__riftTest;
    const w = game.world;
    w.startWave(7);
    w.state = "cleared";
    w.stateT = 1.3;
    w.shards = 55;
    w.player.hp = 50;
    w.offerBoss = true;
    w.ws.seal = 1;
    w.banishes = 2;
    ui.banishMode = true; // An old selection must not carry into a newly opened offer.
  });
  const reward = page.locator("#cards .r6");
  await reward.waitFor({ state: "visible" });
  assert.equal(await page.locator("#sealBtn").getAttribute("aria-pressed"), "false");
  await press("#sealBtn");
  assert.equal(await reward.isDisabled(), true);
  assert.match(await reward.evaluate((card) => getComputedStyle(card, "::after").content), /CAN’T BE SEALED/);
  const sealable = "#cards [data-pick]:not(:disabled)";
  const sealed = await page.locator(sealable).first().getAttribute("data-pick");
  await press(sealable);
  assert.equal(await page.evaluate((id) => window.__riftTest.game.world.banished.includes(id), sealed), true);
  assert.equal(await reward.isEnabled(), true);
  await press("#cards .r6");
  await page.locator("#interlude").waitFor({ state: "visible" });
  // the calmed Guardian waits for the Keeper's choice first: rekindle its lantern or take its flame
  await page.locator("#interludeChoice").waitFor({ state: "visible" });
  assert.equal(await page.locator("#interludeContinueBtn").isVisible(), false);
  await page.keyboard.press("Digit1");
  await page.locator("#interludeChoice").waitFor({ state: "hidden" });
  assert.deepEqual(await page.evaluate(() => window.__riftTest.game.world.boons), ["blossomStag:kindle"]);
  assert.deepEqual(await page.evaluate(() => window.__riftTest.store.data.road.memory), { blossomStag: "kindle" });
  // the fallen Guardian's page beside the expedition map, and the next land named
  assert.equal(await page.locator("#interludeMap svg.expedition-map").count(), 1);
  assert.ok((await page.locator("#interludeText").textContent()).length > 20);
  const nextName = await page.evaluate(() => {
    const w = window.__riftTest.game.world;
    return w.biomeFor(w.wave + 1).name;
  });
  assert.equal(await page.locator("#interludeNext").textContent(), nextName);
  assert.equal(await page.locator("#interlude .shard-ico").count(), 0, "the old shard shop is gone");
  await press("#interludePauseBtn");
  await press("#resumeBtn");
  await page.locator("#interlude").waitFor({ state: "visible" });
  assert.equal(await page.locator("#resumeCount").isVisible(), false);
  await page.reload();
  assert.match(await page.locator("#continueBtn").textContent(), /THE ROAD AHEAD/i);
  assert.equal(await page.locator("#continueNote").isVisible(), false);
  await press("#continueBtn");
  await page.locator("#interlude").waitFor({ state: "visible" });
  await page.setViewportSize({ width: 720, height: 320 });
  await page.waitForFunction(() => window.innerHeight === 320);
  const continueBox = await page.locator("#interludeContinueBtn").boundingBox();
  assert.ok(continueBox.y >= 0 && continueBox.y + continueBox.height <= 320);
  await press("#interludeContinueBtn");
  await page.waitForFunction(() => window.__riftTest.game.world?.wave === 8);
  assert.deepEqual(errors, []);
});

test("Continue does not start a fresh run after another tab ended the saved one", { timeout }, async (t) => {
  const { page, press, errors } = await openGame(t, "phone", { viewport: { width: 667, height: 375 } });
  await press("#playBtn");
  await page.waitForFunction(() => window.__riftTest.game.world?.time > 0.1);
  await page.evaluate(() => window.__riftTest.game.goHome());
  await page.locator("#continueBtn").waitFor({ state: "visible" });
  const runs = await page.evaluate(() => window.__riftTest.store.data.stats.runs);
  // Another tab settles the run; its storage event has not arrived yet.
  await page.evaluate(() => {
    const key = "riftline.save.v1";
    const save = JSON.parse(localStorage.getItem(key));
    save.run = null;
    save.savedAt += 1;
    localStorage.setItem(key, JSON.stringify(save));
  });
  await press("#continueBtn");
  assert.equal(await page.evaluate(() => window.__riftTest.game.mode), "menu");
  assert.equal(await page.evaluate(() => window.__riftTest.game.world), null);
  assert.equal(await page.evaluate(() => window.__riftTest.store.data.stats.runs), runs);
  await page.locator("#continueBtn").waitFor({ state: "hidden" });
  assert.deepEqual(errors, []);
});
