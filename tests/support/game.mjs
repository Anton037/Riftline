// Fresh browser context and server per flow, bounded waits and optional pixel rendering.
import { after } from "node:test";
import { chromium } from "playwright";
import { serve } from "../../tools/serve.js";
import { launchOptions } from "../../tools/browser.js";
import { fileURLToPath } from "node:url";

let sharedBrowserPromise = null;
function getBrowser() {
  if (!sharedBrowserPromise) {
    sharedBrowserPromise = chromium.launch(launchOptions()).then((b) => {
      b.on("disconnected", () => {
        sharedBrowserPromise = null;
      });
      return b;
    });
  }
  return sharedBrowserPromise;
}
after(async () => {
  const pending = sharedBrowserPromise;
  sharedBrowserPromise = null;
  if (pending) await (await pending).close().catch(() => {});
});

export async function openGame(
  t,
  mode,
  { fresh = false, audio = false, dpr = 1, viewport, isolatedBrowser = false, fullscreen = false } = {},
) {
  const profile = mode === true ? "tablet" : mode === false ? "phone" : mode || "phone";
  const isDesktop = profile === "desktop";
  const defaultViewport =
    profile === "desktop"
      ? { width: 1280, height: 720 }
      : profile === "tablet"
        ? { width: 1024, height: 768 }
        : { width: 844, height: 390 };
  const draw = process.env.TEST_DRAW === "1";
  const { server, url } = await serve(fileURLToPath(new URL("../../work/test-dist/", import.meta.url)), 0);
  const stopServer = () => {
    if (!server.listening) return;
    server.closeAllConnections();
    return new Promise((resolve) => server.close(resolve));
  };
  let context, browser;
  t.after(async () => {
    await context?.close().catch(() => {});
    if (isolatedBrowser) await browser?.close().catch(() => {});
    await stopServer();
  });
  browser = isolatedBrowser ? await chromium.launch(launchOptions()) : await getBrowser();
  context = await browser.newContext({
    viewport: viewport || defaultViewport,
    deviceScaleFactor: dpr,
    hasTouch: !isDesktop,
    isMobile: !isDesktop,
  });
  // The browser refuses to resize a fullscreen window, and most of these tests turn or resize the phone. Only the tests
  // of the fullscreen itself really enter it.
  if (!fullscreen)
    await context.addInitScript(() => {
      Element.prototype.requestFullscreen = () => Promise.resolve();
    });
  t.signal.addEventListener(
    "abort",
    () => {
      void context?.close().catch(() => {});
    },
    { once: true },
  );
  await context.addInitScript(
    ({ draw, fresh, audio }) => {
      Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false, configurable: true });
      if (!fresh && !sessionStorage.getItem("test-seeded")) {
        sessionStorage.setItem("test-seeded", "1");
        localStorage.setItem(
          "riftline.save.v1",
          JSON.stringify({
            v: 1,
            game: "riftline",
            seen: { tutorial: true, story_prologue_1: true },
            settings: { frameRate: 30, sfx: audio ? 0.8 : 0, music: audio ? 0.45 : 0 },
          }),
        );
      }
      if (!draw)
        for (const proto of [window.WebGLRenderingContext?.prototype, window.WebGL2RenderingContext?.prototype]) {
          if (!proto) continue;
          for (const name of [
            "drawElements",
            "drawArrays",
            "drawElementsInstanced",
            "drawArraysInstanced",
            "drawRangeElements",
          ])
            if (proto[name]) proto[name] = function () {};
        }
    },
    { draw, fresh, audio },
  );
  const page = await context.newPage(),
    errors = [];
  page.setDefaultTimeout(draw ? 45000 : 6000);
  page.setDefaultNavigationTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(url);
  try {
    await page.waitForFunction(() => window.__riftTest?.game && window.__riftTest.renderer, null, { timeout: 12000 });
  } catch (err) {
    if (errors.length) throw new Error(`Boot failed: ${errors.join("; ")}`, { cause: err });
    await page.reload();
    await page.waitForFunction(() => window.__riftTest?.game && window.__riftTest.renderer, null, { timeout: 15000 });
  }
  await page.waitForFunction(
    () =>
      window.__riftTest.renderer.finishAtlasReady &&
      window.__riftTest.renderer.arena.uniforms.uTerrainReady.value === 1 &&
      (document.body.classList.contains("needs-rotate") || window.__riftTest.renderer.renderer.info.render.frame > 0),
    null,
    { timeout: 20000 },
  );
  return {
    page,
    errors,
    stopServer,
    press: (selector) => (isDesktop ? page.locator(selector).first().click() : page.locator(selector).first().tap()),
  };
}
