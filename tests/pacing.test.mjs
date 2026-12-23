// Frame caps must keep their average across display refresh rates without bursts after backgrounding.
import test from "node:test";
import assert from "node:assert/strict";
import { makePacer, paceFrame } from "../src/render/pacing.js";
import { WebGL2Engine } from "../src/engine/webgl2.js";
test("FPS limits follow elapsed time on 30–144 Hz displays", () => {
  for (const hz of [30, 60, 90, 120, 144])
    for (const fps of [30, 60, 120]) {
      const p = makePacer();
      let drawn = 0;
      for (let i = 0; i < hz * 10; i++) if (paceFrame(p, 100 + (i * 1000) / hz, fps)) drawn++;
      assert.ok(Math.abs(drawn - Math.min(hz, fps) * 10) <= 1, `${fps} FPS at ${hz} Hz: ${drawn}`);
    }
});
test("changing limits and resuming discard missed deadlines", () => {
  const p = makePacer();
  assert.equal(paceFrame(p, 100, 30), true);
  assert.equal(paceFrame(p, 108, 30), false);
  assert.equal(paceFrame(p, 110, 120), true);
  assert.equal(paceFrame(p, 111, 120), false);
  assert.equal(paceFrame(p, 10000, 60), true);
  assert.equal(paceFrame(p, 10001, 60), false);
});
test("mobile 60 Hz rAF jitter does not cause false half-rate frame drops", () => {
  const p = makePacer();
  const jitter = [0, -1.2, 0.9, -0.8, 1.1, -1.4, 0.6, -0.5];
  let drawn = 0;
  for (let i = 0; i < 600; i++) {
    const t = 100 + (i * 1000) / 60 + jitter[i % jitter.length];
    if (paceFrame(p, t, 60)) drawn++;
  }
  assert.equal(drawn, 600);
});

test("60.2 Hz display does not periodically skip frames under a 60 FPS limit", () => {
  const p = makePacer();
  let drawn = 0;
  for (let i = 0; i < 602; i++) {
    if (paceFrame(p, 100 + (i * 1000) / 60.2, 60)) drawn++;
  }
  assert.equal(drawn, 602);
});

test("adaptive resolution respects the display and FPS cap, and recovers after sustained smooth frames", () => {
  const pacer = makePacer();
  const engine = {
    adaptiveScale: true,
    isMobile: true,
    gl: { isContextLost: () => false },
    renderScale: 1,
    _targetFrameMs: 0,
    _lastScaleChangeTs: 0,
    _lastUpscaleTs: -Infinity,
    _initPostTargets() {},
  };
  let now = 0;
  function renderFor(hz, cap, seconds) {
    for (let i = 0; i < hz * seconds; i++) {
      now += 1000 / hz;
      if (paceFrame(pacer, now, cap)) {
        WebGL2Engine.prototype.updateAdaptiveScale.call(engine, now, Math.max(1000 / pacer.limit, pacer.refreshMs));
      }
    }
    return engine.renderScale;
  }
  assert.equal(renderFor(60, 120, 6), 1, "a 60 Hz display should stay sharp at the 120 FPS limit");
  assert.equal(renderFor(60, 30, 3), 1, "the 30 FPS limit should be respected even on a faster display");
  assert.equal(renderFor(30, 60, 8), 0.8, "sustained missed frames should lower resolution");
  now += 2000;
  assert.equal(renderFor(60, 60, 11), 1, "frames meeting their budget should restore resolution");
  assert.equal(renderFor(120, 120, 2), 1, "a faster display cadence should be learned");
  assert.ok(pacer.refreshMs < 9);
  assert.equal(renderFor(5, 60, 8), 0.8, "sustained severe stalls should still lower resolution");
});

test("the pacer has a usable resolution budget before it measures a fast display", () => {
  const p = makePacer();
  for (let i = 0; i < 10; i++) paceFrame(p, i * 250, 60);
  assert.equal(p.refreshMs, 1000 / 30);
});

test("sustained 60 Hz callbacks replace an earlier 120 Hz display budget", () => {
  const p = makePacer();
  let now = 100;
  for (let i = 0; i < 60; i++) paceFrame(p, (now += 1000 / 120), 120);
  assert.ok(p.refreshMs < 9);
  for (let i = 0; i < 9; i++) paceFrame(p, (now += 1000 / 60), 120);
  assert.ok(p.refreshMs < 9, "a short slowdown keeps the original budget");
  for (let i = 0; i < 80; i++) paceFrame(p, (now += 1000 / 60), 120);
  assert.ok(Math.abs(p.refreshMs - 1000 / 60) < 0.05);
});

test("120 Hz mobile adaptive scaling steps down when hovering around 100 FPS instead of staying stuck", () => {
  const engine = {
    adaptiveScale: true,
    isMobile: true,
    gl: { isContextLost: () => false },
    renderScale: 1,
    _targetFrameMs: 0,
    _lastScaleChangeTs: 0,
    _lastUpscaleTs: -Infinity,
    _initPostTargets() {},
  };
  let now = 0;
  const targetMs = 1000 / 120;
  for (let i = 0; i < 400; i++) {
    now += 10; // 100 FPS (10 ms/frame vs 8.33 ms 120 Hz target)
    WebGL2Engine.prototype.updateAdaptiveScale.call(engine, now, targetMs);
  }
  assert.ok(engine.renderScale < 1, `expected 100 FPS on 120 Hz target to lower scale, got ${engine.renderScale}`);
});

test("a device that stays slow walks into the low-power steps, and climbs back out when frames recover", () => {
  let shadowInits = 0,
    postInits = 0;
  const engine = {
    adaptiveScale: true,
    isMobile: false,
    gl: { isContextLost: () => false },
    renderScale: 1,
    powerLevel: 0,
    _targetFrameMs: 0,
    _lastScaleChangeTs: 0,
    _lastUpscaleTs: -Infinity,
    _initPostTargets() {
      postInits++;
    },
    _initShadowTarget() {
      shadowInits++;
    },
  };
  let now = 0;
  const run = (frameMs, seconds) => {
    for (let t = 0; t < seconds * 1000; t += frameMs) {
      now += frameMs;
      WebGL2Engine.prototype.updateAdaptiveScale.call(engine, now, 1000 / 60);
    }
  };
  run(1000 / 30, 6);
  assert.equal(engine.powerLevel, 0, "a short slow spell only lowers the resolution");
  assert.equal(engine.renderScale, 0.85);
  run(1000 / 30, 40);
  assert.equal(engine.powerLevel, 3, "a long slow spell reaches the lightest step");
  assert.equal(engine.renderScale, 0.72);
  assert.equal(shadowInits, 1, "shadows are rebuilt at half size once");
  run(1000 / 60, 60);
  assert.equal(engine.powerLevel, 0, "smooth frames restore full quality");
  assert.equal(engine.renderScale, 1);
  assert.equal(shadowInits, 2, "full-size shadows come back once");
  assert.equal(postInits, 10, "five steps down and five back up");
});
