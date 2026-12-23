// Browser health checks and touch guard self-test. Loaded only by the verification build.
import { GameUI } from "../../src/ui/ui.js";
import { RL_TOUCH_CLICK_GUARD } from "../../src/ui/touch-click.js";
import { touchInput } from "../../src/ui/input.js";
import { RL_SFX_VOICES, rlShotSfx } from "../../src/audio/sound-data.js";
import { scoreBiomes } from "../../src/audio/score.js";
import { SAVE_KEY, cleanRun } from "../../src/core/save.js";
import { RL_MESH_TYPES } from "../../src/render/models.js";
import { enemyDefs, RL_ENEMY_TIPS, bossDefs } from "../../src/data/enemies.js";
import { store, game, safeAreaInsets, input, renderer } from "../../src/main.js";
import { BUILD_ID, GAME_VERSION } from "../../src/core/util.js";
import { biomesById, biomeList } from "../../src/data/biomes.js";
import { weaponOrder, weaponDefs } from "../../src/data/weapons.js";
import { World } from "../../src/core/world.js";
import { threatMods, workshopModules } from "../../src/data/progression.js";
import { upgradeList, upgradesById } from "../../src/data/upgrades.js";

let RL_REQUIRED_DOM = [
    "abandonBtn",
    "backupBtn",
    "bank",
    "banner",
    "bossBar",
    "gravityBellBtn",
    "bossFill",
    "bossLag",
    "bossName",
    "bossPhase",
    "bossTicks",
    "buffs",
    "buildStrip",
    "cards",
    "choose",
    "chooseEyebrow",
    "chooseHp",
    "chooseHpNum",
    "chooseTitle",
    "coach",
    "coachDots",
    "coachText",
    "combo",
    "comboBar",
    "comboN",
    "continueBtn",
    "crash",
    "crashCopy",
    "crashHome",
    "crashLog",
    "dashBtn",
    "dialog",
    "dlgBody",
    "dlgBtns",
    "dlgTitle",
    "endlessBtn",
    "flash",
    "homeBtn",
    "hpFill",
    "hpNum",
    "hud",
    "msList",
    "fireBurstBtn",
    "over",
    "overBest",
    "overCause",
    "overDmg",
    "overEyebrow",
    "overMs",
    "overStats",
    "overTitle",
    "pause",
    "pauseBtn",
    "pauseBuild",
    "pauseStats",
    "pauseTitle",
    "payRows",
    "payTotal",
    "playBtn",
    "recBadge",
    "replayTutBtn",
    "rerollBtn",
    "rerollTxt",
    "resetBtn",
    "restartBtn",
    "restoreBtn",
    "resumeBtn",
    "retryBtn",
    "pauseSetBtn",
    "pauseUpInfo",
    "runShards",
    "setAssist",
    "setAuto",
    "setMusic",
    "setNumbers",
    "setFrameRate",
    "setSfx",
    "settings",
    "shardChip",
    "shareBtn",
    "shieldPip",
    "statGrid",
    "storageWarn",
    "storageWarnText",
    "tDesc",
    "tName",
    "toasts",
    "touch",
    "verText",
    "vignette",
    "wBlurb",
    "wBuy",
    "wName",
    "wStats",
    "waveLabel",
    "waveProg",
    "waveProgFill",
    "waveSub",
    "wsList",
  ],
  RL_HEALTH = [];
function rlHealthAdd(id, status, detail) {
  RL_HEALTH.push({ id: id, status: status, detail: String(detail || "") });
}
function rlUiButtonGuardSelfTest() {
  // Keep the buttons connected in a separate document so events stay out of the live game.
  const host = document.implementation.createHTMLDocument().body;
  host.setAttribute("data-rift-ui-test", "1");
  const fake = { sound: { play: () => {} }, store: { data: {} }, input: {} },
    testUi = { g: fake };
  testUi.click = GameUI.prototype.click;
  let count = 0,
    steps = 0,
    pass = true;
  const make = (key = "") => {
    const button = document.createElement("button");
    button.type = "button";
    if (key) {
      button.dataset.buy = key;
    }
    host.appendChild(button);
    testUi.click.call(testUi, button, () => count++);
    return button;
  };
  const touch = (el, id, x, y) => {
    el.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: id,
        pointerType: "touch",
        isPrimary: true,
        clientX: x,
        clientY: y,
      }),
    );
    el.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerId: id,
        pointerType: "touch",
        isPrimary: true,
        clientX: x,
        clientY: y,
      }),
    );
  };
  const click = (el, x, y) =>
    el.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1, clientX: x, clientY: y }));
  if (!touchInput) {
    const button = make();
    touch(button, 41, 12, 12);
    const ignored = count === 0;
    click(button, 12, 12);
    return { ok: ignored && count === 1, detail: "Desktop buttons use native clicks and ignore touch gestures" };
  }
  try {
    RL_TOUCH_CLICK_GUARD.until = 0;
    RL_TOUCH_CLICK_GUARD.key = "";
    // 1. DOM replacement after a touch must not create a second activation.
    let button = make("touch-test");
    touch(button, 41, 12, 12);
    host.replaceChildren();
    button = make("touch-test");
    click(button, 12, 12);
    if (count !== 1) pass = false;
    steps++;
    // 2. A later deliberate click remains available.
    click(button, 12, 12);
    if (count !== 2) pass = false;
    steps++;
    // 3. Pointer-id mismatch must not activate; the matching pointer does, and its ghost click is dropped.
    button = make();
    button.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 50,
        pointerType: "touch",
        isPrimary: true,
        clientX: 4,
        clientY: 4,
      }),
    );
    button.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerId: 51,
        pointerType: "touch",
        isPrimary: false,
        clientX: 4,
        clientY: 4,
      }),
    );
    if (count !== 2) pass = false;
    button.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerId: 50,
        pointerType: "touch",
        isPrimary: true,
        clientX: 4,
        clientY: 4,
      }),
    );
    if (count !== 3) pass = false;
    click(button, 4, 4);
    if (count !== 3) pass = false;
    steps++;
    // 4. Pointer cancellation must not suppress the following ordinary click.
    button = make();
    button.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 60,
        pointerType: "touch",
        isPrimary: true,
        clientX: 8,
        clientY: 8,
      }),
    );
    button.dispatchEvent(
      new PointerEvent("pointercancel", {
        bubbles: true,
        pointerId: 60,
        pointerType: "touch",
        isPrimary: true,
        clientX: 8,
        clientY: 8,
      }),
    );
    button.dispatchEvent(new PointerEvent("click", { bubbles: true, detail: 1, clientX: 8, clientY: 8 }));
    if (count !== 4) pass = false;
    steps++;
    // 5. Secondary pointers cannot hijack the primary activation.
    button = make();
    button.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 70,
        pointerType: "touch",
        isPrimary: true,
        clientX: 10,
        clientY: 10,
      }),
    );
    button.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 71,
        pointerType: "touch",
        isPrimary: false,
        clientX: 10,
        clientY: 10,
      }),
    );
    button.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerId: 70,
        pointerType: "touch",
        isPrimary: true,
        clientX: 10,
        clientY: 10,
      }),
    );
    button.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerId: 71,
        pointerType: "touch",
        isPrimary: false,
        clientX: 10,
        clientY: 10,
      }),
    );
    click(button, 10, 10);
    if (count !== 5) pass = false;
    steps++;
    // 6. A button disabled between press and release must not arm a stale guard.
    button = make();
    button.dispatchEvent(
      new PointerEvent("pointerdown", {
        bubbles: true,
        pointerId: 75,
        pointerType: "touch",
        isPrimary: true,
        clientX: 90,
        clientY: 90,
      }),
    );
    button.disabled = true;
    button.dispatchEvent(
      new PointerEvent("pointerup", {
        bubbles: true,
        pointerId: 75,
        pointerType: "touch",
        isPrimary: true,
        clientX: 90,
        clientY: 90,
      }),
    );
    button.disabled = false;
    click(button, 90, 90);
    if (count !== 6 || RL_TOUCH_CLICK_GUARD.until !== 0) pass = false;
    steps++;
    // 7. Ghost click after a screen change: a DIFFERENT button now under the finger must not fire
    //    (2.2.2 bug: tapping Home on the run summary started a new run via START RUN).
    const first = make("a");
    touch(first, 80, 100, 100);
    button = make("b");
    click(button, 100, 100);
    if (count !== 7) pass = false;
    steps++;
    // 8. A click far away from the last tap is a new, deliberate action.
    touch(first, 81, 100, 100);
    button = make("c");
    click(button, 300, 300);
    if (count !== 9) pass = false;
    steps++;
    // 9. 3.31.0: a tap of a second finger (another one holds a stick) activates a button no other touch is on
    RL_TOUCH_CLICK_GUARD.until = 0;
    RL_TOUCH_CLICK_GUARD.key = "";
    button = make("second-finger");
    for (const type of ["pointerdown", "pointerup"])
      button.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerId: 90,
          pointerType: "touch",
          isPrimary: false,
          clientX: 500,
          clientY: 40,
        }),
      );
    if (count !== 10) pass = false;
    steps++;
  } catch {
    pass = false;
  }
  RL_TOUCH_CLICK_GUARD.until = 0;
  RL_TOUCH_CLICK_GUARD.key = "";
  host.remove();
  return {
    ok: pass,
    detail: `${steps}/9 touch cases · ${count}/10 expected activations · ghost clicks after screen changes are dropped`,
  };
}

/* Health checks, all cheap. Concurrent calls share one run so the report never contains duplicates. */
let RL_HEALTH_BUSY = null;
function rlRunHealth(opts) {
  const options = typeof opts === "object" && opts ? opts : { context: opts || "startup" };
  if (RL_HEALTH_BUSY) return RL_HEALTH_BUSY;
  RL_HEALTH_BUSY = rlRunHealthNow(options).finally(() => {
    RL_HEALTH_BUSY = null;
  });
  return RL_HEALTH_BUSY;
}
async function rlRunHealthNow({ context = "startup" } = {}) {
  RL_HEALTH = [];
  let ok = (id, pass, detail) => rlHealthAdd(id, pass ? "OK" : "FAIL", detail),
    warn = (id, detail) => rlHealthAdd(id, "WARN", detail),
    info = (id, detail) => rlHealthAdd(id, "INFO", detail);
  info("context", `${context} · ${new Date().toISOString()}`);
  try {
    let meta = document.querySelector('meta[name="riftline-version"]')?.content || "?",
      buildMeta = document.querySelector('meta[name="riftline-build"]')?.content || "?",
      scripts = [...document.scripts].map((script) => script.src || script.getAttribute("src") || "").filter(Boolean),
      gameSrc = scripts.find((src) => /game-v/i.test(src)) || "",
      file = gameSrc.split("/").pop() || "";
    ok(
      "version-contract",
      meta === GAME_VERSION &&
        file.startsWith(`game-v${GAME_VERSION}-`) &&
        /-[a-f0-9]{16}\.js$/.test(file) &&
        buildMeta === BUILD_ID,
      `HTML ${meta} · JS ${GAME_VERSION} · script ${file || "?"} · build ${buildMeta}${buildMeta === BUILD_ID ? "" : " ≠ " + BUILD_ID}`,
    );
  } catch (err) {
    rlHealthAdd("version-contract", "FAIL", err.message);
  }
  try {
    let missing = RL_REQUIRED_DOM.filter((id) => !document.getElementById(id));
    ok(
      "dom",
      missing.length === 0,
      missing.length
        ? `${missing.length} missing: ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? "…" : ""}`
        : `${RL_REQUIRED_DOM.length} required nodes present`,
    );
  } catch (err) {
    rlHealthAdd("dom", "FAIL", err.message);
  }
  try {
    let ids = [...document.querySelectorAll("[id]")].map((el) => el.id),
      dup = ids.filter((id, index) => ids.indexOf(id) !== index);
    ok(
      "dom-unique",
      dup.length === 0,
      dup.length ? `duplicate ids: ${[...new Set(dup)].join(", ")}` : `${ids.length} ids unique`,
    );
  } catch (err) {
    rlHealthAdd("dom-unique", "FAIL", err.message);
  }
  try {
    let canvas = document.getElementById("gl"),
      gl = canvas && canvas.getContext && canvas.getContext("webgl2");
    if (!!renderer && !!gl) rlHealthAdd("webgl", "OK", "renderer/context ready");
    else
      rlHealthAdd("webgl", "WARN", "WebGL2 unavailable; gameplay start is disabled but the menu remains interactive");
  } catch (err) {
    rlHealthAdd("webgl", "WARN", err.message || "WebGL check unavailable");
  }
  try {
    ok(
      "game-data",
      Object.keys(weaponDefs).length === weaponOrder.length &&
        // 3.53.0: six biomes again (the Sun Dunes)
        biomeList.length === 6 &&
        Object.keys(bossDefs).length === 6 &&
        Object.keys(enemyDefs).length >= 25,
      `${Object.keys(weaponDefs).length} weapons (${weaponOrder.length} selectable) · ${Object.keys(enemyDefs).length} enemies · ${biomeList.length} biomes · ${Object.keys(bossDefs).length} bosses · ${upgradeList.length} upgrades · ${workshopModules.length} modules`,
    );
  } catch (err) {
    rlHealthAdd("game-data", "FAIL", err.message);
  }
  try {
    const reqE = [
        "bogHopper",
        "watchTower",
        "wildBoar",
        "mineCart",
        "dartSprite",
        "burrowMole",
        "healingStone",
        "starSpider",
      ],
      reqB = ["blossomMeadow", "snowRidge", "starHall", "mossBog", "emberHill", "sunDunes"],
      reqU = ["extraCharge", "hunter", "superCrit", "momentum", "closeShot", "hotShot", "bellBoost", "fireWell"],
      badE = Object.keys(enemyDefs).filter(
        (id) => !enemyDefs[id] || (!(enemyDefs[id].from >= 1) && id !== "littlePod"),
      ),
      badEvo = upgradeList
        .filter((upgrade) => upgrade.evo && Object.keys(upgrade.evo).some((key) => !upgradesById[key]))
        .map((upgrade) => upgrade.id),
      badWpn = upgradeList
        .filter((upgrade) => upgrade.weapon && !weaponDefs[upgrade.weapon])
        .map((upgrade) => upgrade.id),
      miss = [
        ...reqE.filter((id) => !enemyDefs[id]),
        ...reqB.filter((id) => !biomesById[id]),
        ...reqU.filter((id) => !upgradesById[id]),
        ...badE,
        ...badEvo,
        ...badWpn,
      ];
    ok(
      "content-contract",
      !miss.length,
      miss.length
        ? `problems: ${miss.join(", ")}`
        : "required content present · evolutions reference valid upgrades and weapons",
    );
  } catch (err) {
    rlHealthAdd("content-contract", "FAIL", err.message);
  }
  try {
    const noPool = renderer ? Object.keys(enemyDefs).filter((type) => !renderer.enemyPools[type]) : [],
      noModel = Object.keys(enemyDefs).filter((type) => !RL_MESH_TYPES.includes(type)),
      noSfx = Object.keys(weaponDefs).filter((weapon) => !RL_SFX_VOICES.includes(rlShotSfx(weapon))),
      noMusic = biomeList.filter((biome) => !scoreBiomes.includes(biome.id)).map((biome) => biome.id),
      noTip = Object.keys(enemyDefs).filter((type) => type !== "littlePod" && !RL_ENEMY_TIPS[type]),
      miss = [
        ...noPool.map((type) => "mesh pool " + type),
        ...noModel.map((type) => "model " + type),
        ...noSfx.map((weapon) => "sound " + weapon),
        ...noMusic.map((biome) => "music " + biome),
        ...noTip.map((type) => "intro " + type),
      ];
    ok(
      "content-coverage",
      !miss.length,
      miss.length
        ? `missing: ${miss.slice(0, 8).join(", ")}`
        : `${Object.keys(weaponDefs).length} weapons voiced · ${Object.keys(enemyDefs).length} enemies with own model + intro · ${biomeList.length}/${biomeList.length} biomes with own music theme`,
    );
  } catch (err) {
    rlHealthAdd("content-coverage", "FAIL", err.message);
  }
  try {
    let types = [typeof game?.startRun, typeof game?.pause, typeof game?.resume, typeof game?.restart];
    ok(
      "game-state",
      types.every((type) => type === "function"),
      types.join(" | "),
    );
  } catch (err) {
    rlHealthAdd("game-state", "FAIL", err.message);
  }
  try {
    if (typeof PointerEvent !== "undefined" && typeof MouseEvent !== "undefined") {
      const guard = rlUiButtonGuardSelfTest();
      ok("ui-input-dedupe", guard.ok, guard.detail);
    } else {
      rlHealthAdd("ui-input-dedupe", "WARN", "PointerEvent or MouseEvent unavailable in this browser");
    }
  } catch (err) {
    rlHealthAdd("ui-input-dedupe", "FAIL", err.message);
  }
  try {
    let ready =
      typeof input?.sample === "function" &&
      typeof input?.reset === "function" &&
      typeof input?.press === "function" &&
      typeof input?.onBlur === "function";
    ok("input-api", ready, ready ? "touch pipeline ready" : "missing input methods");
  } catch (err) {
    rlHealthAdd("input-api", "FAIL", err.message);
  }
  try {
    const rejected = cleanRun({ v: 1, seed: "oops", weapon: "lanternGun", wave: 12, hp: "oops", up: {} }),
      bad = {
        v: 1,
        seed: 731,
        weapon: "lanternGun",
        wave: 12,
        hp: 999999,
        up: { dmg: 999999, wat: 7 },
        time: "nan",
        shards: "bad",
        rerolls: 999999,
        bossKills: ["blossomStag", "wat", "blossomStag"],
        runStats: { dmgTaken: "bad", dashes: "bad", critHits: "bad" }, // old saves carried dashes and crits
        dmgSrc: { watchTower: "bad" },
        offer: ["wat", "dmg", "dmg"],
      },
      cleaned = cleanRun(bad);
    ok(
      "save-sanitize",
      !rejected &&
        !!cleaned &&
        cleaned.wave === 12 &&
        cleaned.weapon === "lanternGun" &&
        cleaned.hp === 999999 &&
        // 2.5.1: the level is capped at the upgrade's max (12 since 2.5.0, the check still said 8)
        cleaned.up.dmg === upgradesById.dmg.max &&
        // Repeated valid defeats count in Endless; discard only unknown boss names.
        cleaned.bossKills.length === 2 &&
        cleaned.bossKills.every((id) => id === "blossomStag") &&
        Number.isFinite(cleaned.time) &&
        Number.isFinite(cleaned.shards) &&
        cleaned.offer.length === 1,
      "invalid run rejected; bounded run snapshot sanitized",
    );
  } catch (err) {
    rlHealthAdd("save-sanitize", "FAIL", err.message);
  }
  try {
    ok(
      "save-envelope",
      store.parse(JSON.stringify({ game: "riftline" })).ok === false &&
        store.parse(JSON.stringify({ game: "riftline", v: 1 })).ok === true,
      "import requires the v1 save envelope",
    );
  } catch (err) {
    rlHealthAdd("save-envelope", "FAIL", err.message);
  }
  try {
    let parsed = store.parse(JSON.stringify(store.data));
    ok("save-roundtrip", !!parsed && parsed.ok, "current save serializes + parses successfully");
  } catch (err) {
    rlHealthAdd("save-roundtrip", "FAIL", err.message);
  }
  try {
    const run = store.data.run;
    if (run) {
      const snap = cleanRun(run),
        world = snap && new World({ snap: snap, ws: store.data.workshop });
      ok(
        "save-resume",
        !!world && world.wave === snap.wave,
        world
          ? `stored run (wave ${snap.wave}, ${weaponDefs[snap.weapon].name}) restores`
          : "stored run is rejected by the loader",
      );
    } else info("save-resume", "no unfinished run stored");
  } catch (err) {
    rlHealthAdd("save-resume", "FAIL", err.message);
  }
  try {
    // 2.8.1: the probe key is inside the riftline.* namespace
    let key = "riftline.health-probe",
      old = localStorage.getItem(key);
    localStorage.setItem(key, "1");
    localStorage.removeItem(key);
    ok("storage", true, "write/remove test passed");
    if (old !== null) {
      localStorage.setItem(key, old);
    }
  } catch {
    warn("storage", "localStorage unavailable or restricted");
  }
  try {
    let width = window.innerWidth,
      height = window.innerHeight,
      dpr = window.devicePixelRatio || 0,
      ins = safeAreaInsets();
    ok(
      "viewport",
      width > 0 && height > 0 && dpr > 0 && [ins.t, ins.b, ins.l, ins.r].every(Number.isFinite),
      `${width}×${height} @${dpr}; insets ${ins.t}/${ins.b}/${ins.l}/${ins.r} · ${document.body.dataset.device || "?"}/${document.body.dataset.orientation || "?"}`,
    );
  } catch (err) {
    rlHealthAdd("viewport", "FAIL", err.message);
  }
  try {
    let root = document.documentElement,
      overflowX = root.scrollWidth > window.innerWidth + 1,
      overflowY = root.scrollHeight > window.innerHeight + 1;
    rlHealthAdd(
      "layout-overflow",
      overflowX || overflowY ? "WARN" : "OK",
      `scroll ${root.scrollWidth}×${root.scrollHeight} vs viewport ${window.innerWidth}×${window.innerHeight}`,
    );
  } catch (err) {
    rlHealthAdd("layout-overflow", "FAIL", err.message);
  }
  try {
    if (document.fonts && typeof document.fonts.check === "function") {
      const fontSpecs = ['400 16px "Baskervville"', '600 16px "Instrument Sans"'];
      const loaded = await Promise.all(fontSpecs.map((spec) => document.fonts.load(spec)));
      if (loaded.every((faces) => faces.length > 0)) ok("fonts", true, "declared game fonts available");
      else warn("fonts", "a bundled game font is unavailable");
    } else warn("fonts", "FontFaceSet API unavailable");
  } catch (err) {
    warn("fonts", err.message);
  }
  try {
    let hasPointer = typeof PointerEvent !== "undefined";
    ok(
      "device-input",
      hasPointer,
      `PointerEvent ${hasPointer ? "OK" : "missing"} · touch points ${navigator.maxTouchPoints || 0} · touch API ${"ontouchstart" in window ? "OK" : "n/a"}`,
    );
  } catch (err) {
    rlHealthAdd("device-input", "FAIL", err.message);
  }
  try {
    if (typeof caches !== "undefined") {
      const scope = (await navigator.serviceWorker?.getRegistration())?.scope || new URL("./", location.href).href;
      const owned = `riftline:${encodeURIComponent(scope)}:`;
      const prefix = `${owned}v${GAME_VERSION.replace(/\./g, "-")}-`;
      let keys = await caches.keys(),
        current = keys.find((key) => key.startsWith(prefix)),
        stale = keys.filter((key) => key.startsWith(owned) && !key.startsWith(prefix));
      rlHealthAdd(
        "cache-version",
        current ? "OK" : "WARN",
        current
          ? `current cache ${current}${stale.length ? ` · stale caches visible: ${stale.join(", ")}` : ""}`
          : `current ${GAME_VERSION} cache not found yet (normal on the very first visit)${stale.length ? ` · stale: ${stale.join(", ")}` : ""}`,
      );
    } else warn("cache-version", "CacheStorage API unavailable");
  } catch (err) {
    warn("cache-version", err.message);
  }
  try {
    if ("serviceWorker" in navigator) {
      let registration = await navigator.serviceWorker.getRegistration(),
        active = !!registration?.active,
        controlled = !!navigator.serviceWorker.controller;
      rlHealthAdd(
        "service-worker",
        active ? "OK" : "WARN",
        `${active ? "active" : "no active"} registration · page ${controlled ? "controlled" : "not controlled"}${registration?.waiting ? " · update waiting" : ""}`,
      );
    } else warn("service-worker", "Service Worker API unavailable");
  } catch (err) {
    warn("service-worker", err.message);
  }
  try {
    let res = await fetch(`./build-info.json?health=${Date.now()}`, { cache: "no-store" }),
      info = res.ok ? await res.json() : null,
      okBuild = !!info && info.version === GAME_VERSION && info.build_id === BUILD_ID;
    rlHealthAdd(
      "build-info-network",
      okBuild ? "OK" : "WARN",
      info
        ? `network build ${info.version} · ${info.build_id || "?"}${okBuild ? "" : ` (this page runs ${GAME_VERSION} · ${BUILD_ID})`}`
        : `HTTP ${res.status}`,
    );
  } catch {
    warn("build-info-network", "offline or build-info fetch blocked");
  }
  return RL_HEALTH;
}
export { rlRunHealth };
