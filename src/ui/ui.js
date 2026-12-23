// Game screens, input bindings and navigation.
import { getById, escapeHtml } from "./dom.js";
import { iconSvg, setBiomeTheme, closePauseSettings } from "./presentation.js";
import { bindClick } from "./touch-click.js";
import { touchInput, acceptsPointer } from "./input.js";
import { upgradesById, craftLine } from "../data/upgrades.js";
import { clamp } from "../core/util.js";
import {
  renderHome,
  renderWeapon,
  renderThreat,
  updatePlayState,
  pickWeapon,
  pickThreat,
  stepWeapon,
  stepThreat,
  buyWeapon,
  renderWorkshop,
  buyModule,
} from "./screens/home.js";
import { renderRecords, renderCodex, claim, claimAll, renderNews } from "./screens/journal.js";
import { renderSettings, renderPerformanceSetting } from "./screens/settings.js";
import { showHud, previewHud, hud, buffs, coverHud, actionFlash, hurtFlash } from "./hud-view.js";
import {
  showChoose,
  renderNextWave,
  updateChooseScrollHint,
  restoreChooseScroll,
  resumeChoose,
  renderCards,
  statDelta,
  evoHint,
  hideChoose,
  buildHtml,
  showPause,
  renderStatRows,
  hidePause,
  openPauseSettings,
  showOver,
  renderRecap,
  renderDamage,
  hideOver,
  countUp,
  showCrash,
  hideCrash,
  clearTitleCard,
  biomeCard,
  bossCard,
  releaseTitleCard,
} from "./screens/run-overlays.js";
import { showInterlude, hideInterlude, openStory, bindStorybook } from "./screens/storybook.js";
import { showWayside, hideWayside, showWaysideHint, hideWaysideHint, bindWayside } from "./screens/wayside.js";
import { showRoad, hideRoad, bindRoad } from "./screens/road.js";
import { stepLabel } from "../data/biomes.js";
import { bindCamp, campDirty } from "./camp-spots.js";
import { bindBestiary, openBestiary, stepBestiary, renderBestiary } from "./screens/bestiary.js";

function rlBiomeTitle(biome) {
  return biome.tag ? `${biome.name} \xB7 ${biome.tag}` : biome.name;
}

const menuScreens = ["home", "armory", "trial", "workshop", "records", "news", "settings", "bestiary"];

const GameUI = class {
  constructor(game) {
    this.g = game;
    // input.js reaches the UI through the game (home arrow keys, the storybook keys)
    game.ui = this;
    this.screen = "home";
    this.stack = [];
    this.viewWeapon = 0;
    this.viewThreat = 0;
    this.recTab = "milestones";
    this.codexTab = "areas";
    this.later = [];
    this.banishMode = false;
    this.chooseScroll = { left: 0, top: 0 };
    this.hudCache = {};
    // The buff row and its step bars are cached per frame (see buffs)
    this.buffRow = null;
    this.buffNodes = new Map();
    this.dlgResolve = null;
    this.fillIcons(document);
    getById("pauseBtn").innerHTML = iconSvg("pause");
    this.bind();
  }
  fillIcons(root) {
    for (let el of root.querySelectorAll("[data-icon]")) {
      if (!el.dataset.filled) {
        el.dataset.filled = "1";
        el.insertAdjacentHTML("afterbegin", iconSvg(el.dataset.icon));
      }
    }
  }
  get save() {
    return this.g.store.data;
  }
  click(el, action, { sound = true, touchOnly = false } = {}) {
    bindClick(el, action, { playClick: sound ? () => this.g.sound.play("click") : null, touchOnly });
  }
  bindCheckbox(input, change) {
    input.addEventListener("change", change);
    if (!touchInput) return;
    // WebKit can report a tap's click as a mouse click. Use the same tap handling
    // as buttons and keep native change events for keyboard activation.
    this.click(
      input.closest("label") || input,
      () => {
        if (input.disabled) return;
        input.checked = !input.checked;
        input.dispatchEvent(new Event("change", { bubbles: true }));
      },
      { sound: false, touchOnly: true },
    );
  }
  bind() {
    for (let el of document.querySelectorAll("[data-go]")) this.click(el, () => this.show(el.dataset.go));
    for (let el of document.querySelectorAll("[data-back]")) this.click(el, () => this.back());
    this.click(getById("wBuy"), () => this.buyWeapon());
    this.click(getById("playBtn"), () => this.play());
    this.click(getById("continueBtn"), () => this.g.startRun({ resume: true }));
    const onPress = (el, action) => {
      el.addEventListener("pointerdown", (ev) => {
        if (!acceptsPointer(ev) || ev.button !== 0) return;
        ev.preventDefault();
        ev.stopPropagation();
        el.blur?.();
        action();
      });
      el.addEventListener("click", (ev) => {
        if (ev.detail === 0) action();
      });
    };
    for (const action of ["dash", "fireBurst", "gravityBell"]) {
      onPress(getById(action + "Btn"), () => this.g.input.press(action));
    }
    this.click(getById("pauseBtn"), () => {
      getById("pauseBtn").blur?.();
      this.g.pause();
    });
    this.click(getById("choosePauseBtn"), () => {
      getById("choosePauseBtn").blur?.();
      this.g.pause();
    });
    this.click(getById("setFullscreenBtn"), () => this.g.toggleFullscreen?.());
    // Any tap in the game itself fills the screen. Settings, dialogs and pages with file pickers are left out: a browser
    // grants one such wish per tap, and there it belongs to the button pressed.
    // It listens to the finger itself, before the button under it opens another page and swallows the event.
    const GAME_PAGES = "#home, #armory, #trial, #rotate, #story, #choose, #road, #interlude, #pause, #over";
    document.addEventListener(
      "pointerup",
      (ev) => {
        if (ev.pointerType === "touch" && ev.target.closest?.(GAME_PAGES)) this.g.enterFullscreen?.();
      },
      true,
    );
    const onFullscreenChange = () => {
      this.syncFullscreenButton();
      // the back gesture or a swipe took the player out in the middle of a fight: wait, the tap on Resume fills it again
      if (!document.fullscreenElement && !document.webkitFullscreenElement) this.g.pause();
      campDirty();
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    this.click(getById("resumeBtn"), () => this.g.resume());
    this.click(getById("abandonBtn"), async () => {
      if (
        await this.confirm(
          "End this journey?",
          "You keep the shards collected so far, but the journey ends here.",
          "Abandon",
          true,
        )
      ) {
        this.g.abandon();
      }
    });
    this.click(getById("rerollBtn"), () => this.g.reroll(), { sound: false });
    {
      const cards = getById("cards");
      cards.addEventListener(
        "scroll",
        () => {
          // A portrait resize can reset the scroller before the pause screen opens.
          if (!cards.clientWidth || (touchInput && innerHeight > innerWidth)) return;
          this.chooseScroll = { left: cards.scrollLeft, top: cards.scrollTop };
          this.updateChooseScrollHint();
        },
        { passive: true },
      );
      if (touchInput) {
        const updateScrollHint = () => this.updateChooseScrollHint();
        new ResizeObserver(() => requestAnimationFrame(updateScrollHint)).observe(cards);
      }
    }
    bindStorybook(this);
    bindWayside(this);
    bindRoad(this);
    bindCamp(this);
    bindBestiary(this);
    this.click(getById("claimAllBtn"), () => this.claimAll());
    const recordTabs = Array.from(getById("recTabs").querySelectorAll("[data-rec-tab]"));
    for (const [index, tabBtn] of recordTabs.entries()) {
      const select = (tab) => {
        this.recTab = tab.dataset.recTab;
        this.renderRecords();
        getById("recMilestonesPane").parentElement.scrollTop = 0;
      };
      this.click(tabBtn, () => {
        select(tabBtn);
      });
      tabBtn.addEventListener("keydown", (ev) => {
        if (ev.altKey || ev.ctrlKey || ev.metaKey) return;
        const last = recordTabs.length - 1;
        const next = {
          ArrowLeft: index === 0 ? last : index - 1,
          ArrowRight: index === last ? 0 : index + 1,
          Home: 0,
          End: last,
        }[ev.key];
        if (next === undefined) return;
        ev.preventDefault();
        ev.stopPropagation();
        select(recordTabs[next]);
        recordTabs[next].focus();
      });
    }
    for (const tabBtn of document.querySelectorAll("#codexSubtabs [data-codex-tab]")) {
      this.click(tabBtn, () => {
        this.codexTab = tabBtn.dataset.codexTab;
        this.renderCodex();
      });
    }
    getById("buildStrip")?.addEventListener("click", (ev) => {
      const btn = ev.target.closest?.("[data-up]"),
        world = this.g.world,
        info = getById("chooseUpInfo");
      if (!btn || !world || !info) return;
      const wasSel = btn.getAttribute("aria-pressed") === "true";
      for (const el of getById("buildStrip").querySelectorAll("[data-up]")) {
        el.setAttribute("aria-pressed", "false");
      }
      if (wasSel) {
        info.hidden = true;
        return;
      }
      btn.setAttribute("aria-pressed", "true");
      const up = upgradesById[btn.dataset.up],
        lv = world.up[btn.dataset.up] || 0;
      if (up) {
        const tag = up.boss
          ? "Guardian Reward"
          : up.evo
            ? "Master Craft"
            : up.repeat
              ? `\xD7${lv}`
              : `Lv ${lv}/${up.max}`;
        info.innerHTML = `<b>${escapeHtml(up.name)}</b> <span class="lv">${escapeHtml(tag)}</span> — ${escapeHtml(craftLine(up, Math.max(0, lv - 1)))}`;
        info.hidden = false;
      }
    });
    this.click(getById("restartBtn"), async () => {
      if (
        await this.confirm(
          "Start over?",
          "Shards collected so far are kept. A new journey starts with the same weapon and difficulty.",
          "Restart",
          true,
        )
      ) {
        this.g.restart();
      }
    });
    this.click(getById("retryBtn"), () => this.g.retry());
    this.click(getById("homeBtn"), () => this.g.goHome());
    // shards in hand and something to buy: straight to the bench
    this.click(getById("spendBtn"), () => {
      this.g.goHome();
      this.show("workshop");
    });
    this.click(getById("endlessBtn"), () => this.g.endless());
    this.click(getById("crashHome"), () => this.g.recover());
    this.click(getById("crashCopy"), () => this.copy(getById("crashLog").value));
    let settings = () => this.save.settings,
      bindToggle = (id, key, afterChange) => {
        let input = getById(id);
        if (!input) return;
        this.bindCheckbox(input, () => {
          settings()[key] = input.checked;
          this.g.settingsChanged();
          afterChange?.();
        });
      };
    bindToggle("setAuto", "autoFire");
    bindToggle("setAssist", "assist");
    bindToggle("setNumbers", "numbers");
    bindToggle("setPerformance", "performanceOverlay", () => this.renderPerformanceSetting());
    bindToggle("setMuted", "muted", () => {
      if (!settings().muted && (settings().master ?? 1) <= 0) {
        settings().master = 1;
        this.g.settingsChanged();
        if (this.screen === "settings") this.renderSettings();
      }
    });
    const setRangeFill = (input) => {
      if (!input) return;
      const min = +input.min || 0,
        max = +input.max || 1,
        pct = clamp(((+input.value - min) / Math.max(1e-6, max - min)) * 100, 0, 100);
      input.style.setProperty("--p", pct.toFixed(1) + "%");
    };
    this._setRangeFill = setRangeFill;
    for (let [id, key, previewKey] of [
      ["setMaster", "master", "sfx"],
      ["setSfx", "sfx", "sfx"],
      ["setMusic", "music", "music"],
    ]) {
      let input = getById(id),
        out = getById(id + "V");
      if (!input) continue;
      input.addEventListener("input", () => {
        settings()[key] = +input.value;
        if (+input.value > 0) {
          if (settings().muted) {
            settings().muted = false;
            if (getById("setMuted")) getById("setMuted").checked = false;
          }
          if (key !== "master" && (settings().master ?? 1) <= 0) {
            settings().master = 1;
            const masterEl = getById("setMaster");
            if (masterEl) {
              masterEl.value = 1;
              setRangeFill(masterEl);
            }
            if (getById("setMasterV")) getById("setMasterV").textContent = "100%";
          }
        }
        if (out) out.textContent = Math.round(+input.value * 100) + "%";
        setRangeFill(input);
        this.g.previewAudioSettings();
        // Preview the adjusted bus at its new level (equipped weapon for effects, chord sting for music).
        this.g.sound.previewBus(previewKey, this.save.weapon);
      });
      input.addEventListener("change", () => {
        this.g.settingsChanged();
      });
    }
    this.click(getById("updateReadyBtn"), () => {
      const apply = this.g.pendingUpdate;
      if (apply) {
        this.g.pendingUpdate = null;
        this.g.store.save("update");
        apply();
      }
    });
    for (let btn of getById("setFrameRate").querySelectorAll("button"))
      this.click(btn, () => {
        settings().frameRate = +btn.dataset.v;
        this.renderSettings();
        this.g.settingsChanged();
      });
    this.click(getById("resetBtn"), async () => {
      if (
        (await this.confirm(
          "Reset all progress?",
          "Shards, workshop upgrades, weapons, Journal records, and milestones are wiped. Settings stay.",
          "Continue",
        )) &&
        (await this.confirm("Really reset?", "This cannot be undone.", "Reset everything", true))
      ) {
        this.g.resetProgress();
      }
    });
    // The stock settings come back in one tap (progress is not touched)
    this.click(getById("defaultsBtn"), async () => {
      if (
        await this.confirm(
          "Restore default settings?",
          "Sound, display, controls, and touch layout return to defaults. Your progress stays untouched.",
          "Restore",
        )
      ) {
        this.g.resetSettings();
      }
    });
    const backdrop = getById("dialog");
    backdrop.addEventListener("keydown", (event) => {
      if (event.key !== "Tab" || event.ctrlKey || event.altKey || event.metaKey) return;
      const controls = [...backdrop.querySelectorAll("button, input, textarea, a[href]")].filter(
        (el) => !el.disabled && el.getClientRects().length,
      );
      const first = controls[0],
        last = controls.at(-1);
      if (first && event.target === (event.shiftKey ? first : last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    });
    let pressedBackdrop = false;
    backdrop.addEventListener("pointerdown", (ev) => {
      pressedBackdrop = ev.target === backdrop;
    });
    backdrop.addEventListener("pointercancel", () => {
      pressedBackdrop = false;
    });
    backdrop.addEventListener("click", (ev) => {
      if (pressedBackdrop && ev.target === backdrop) this.closeDialog(null);
      pressedBackdrop = false;
    });
  }
  // A new version waits: the notice board says so, and its page has the button
  syncUpdateReady() {
    const ready = !!this.g.pendingUpdate;
    getById("updateReadyBtn").hidden = !ready;
    getById("newsLabel").textContent = ready ? "Update ready" : "News";
  }
  // Phones and tablets in a browser can hide the browser's bars; an installed game has none
  canFullscreen() {
    const root = document.documentElement;
    const supported =
      touchInput &&
      (document.fullscreenEnabled || document.webkitFullscreenEnabled) &&
      (root.requestFullscreen || root.webkitRequestFullscreen);
    const inPage = document.fullscreenElement || document.webkitFullscreenElement;
    const standalone =
      !inPage &&
      (window.matchMedia?.("(display-mode: standalone)")?.matches ||
        window.matchMedia?.("(display-mode: fullscreen)")?.matches ||
        navigator.standalone);
    return Boolean(supported && !standalone);
  }
  syncFullscreenButton() {
    const row = getById("fullscreenRow");
    const setBtn = getById("setFullscreenBtn");
    const show = this.canFullscreen();
    const active = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
    if (row) row.hidden = !show;
    // held upright, a tap both fills the screen and turns the game sideways
    getById("rotatePlayBtn").hidden = !show;
    if (setBtn) {
      setBtn.textContent = active ? "Exit" : "Enter";
      setBtn.setAttribute("aria-pressed", String(active));
    }
  }
  show(screen) {
    if (menuScreens.includes(this.screen) && this.screen !== screen) {
      this.stack.push(this.screen);
    }
    const keepFocus = this.focusInUse();
    this._show(screen);
    // keyboard users land on the new page's Back button instead of the top of the document
    if (keepFocus) getById(screen)?.querySelector("[data-back]")?.focus({ preventScroll: true });
  }
  // a control on a screen had focus (keyboard, or a click that focused it) before that screen is hidden
  focusInUse() {
    const el = document.activeElement;
    return !!el && el !== document.body && !!el.closest(".screen");
  }
  _show(screen) {
    // each view of the camp is framed again for the space its page leaves free
    campDirty();
    for (let id of menuScreens) getById(id).hidden = id !== screen;
    this.screen = screen;
    window.__riftUpdateDeviceProfile?.();
    if (menuScreens.includes(screen) && !this.rlFromPause) {
      setBiomeTheme("");
    }
    if (screen === "home") {
      this.stack = [];
      this.renderHome();
    }
    if (screen === "armory") renderWeapon(this);
    if (screen === "trial") renderThreat(this);
    if (screen === "workshop") {
      this.renderWorkshop();
    }
    if (screen === "records") {
      this.renderRecords();
    }
    if (screen === "news") {
      this.renderNews();
    }
    if (screen === "bestiary") {
      renderBestiary(this);
    }
    if (screen === "settings") {
      this.renderSettings();
    }
  }
  back() {
    // From settings opened in the pause menu back to the pause menu
    if (this.rlFromPause) {
      const keepFocus = this.focusInUse();
      closePauseSettings(this);
      getById("pause").hidden = false;
      this.screen = "pause";
      if (keepFocus) getById("pauseSetBtn").focus({ preventScroll: true });
      return;
    }
    const from = this.screen,
      keepFocus = this.focusInUse();
    this._show(this.stack.pop() || "home");
    // back on the page that opened it, focus returns to the button that went there
    if (keepFocus) getById(this.screen)?.querySelector(`[data-go="${from}"]`)?.focus({ preventScroll: true });
  }
  hideMenus() {
    for (let id of menuScreens) getById(id).hidden = true;
    this.screen = "game";
  }
  renderHome() {
    return renderHome(this);
  }

  renderWeapon() {
    return renderWeapon(this);
  }

  renderThreat() {
    return renderThreat(this);
  }

  syncGraphicsControls() {
    const ready = this.g.graphicsReady;
    getById("webglBanner").hidden = ready;
    for (const id of ["resumeBtn", "restartBtn", "retryBtn", "endlessBtn"]) {
      getById(id).disabled = !ready;
    }
    getById("resumeBtn").textContent = ready ? "Resume" : "Waiting for graphics…";
    getById("retryBtn").textContent = ready ? "Play Again" : "Waiting for graphics…";
    getById("endlessBtn").textContent = ready ? "Enter Endless" : "Waiting for graphics…";
    this.updatePlayState();
  }
  updatePlayState() {
    return updatePlayState(this);
  }

  pickWeapon(index) {
    return pickWeapon(this, index);
  }

  pickThreat(level) {
    return pickThreat(this, level);
  }

  stepWeapon(dir) {
    return stepWeapon(this, dir);
  }

  stepBestiary(dir) {
    return stepBestiary(this, dir);
  }
  openBestiary(id) {
    return openBestiary(this, id);
  }

  stepThreat(dir) {
    return stepThreat(this, dir);
  }

  buyWeapon() {
    return buyWeapon(this);
  }

  async play() {
    const save = this.save;
    if (
      save.run &&
      !(await this.confirm(
        "Start a new journey?",
        `Your journey at ${stepLabel(save.run.wave, save.run.endless)} ends here. You keep the shards collected in it.`,
        "New journey",
        true,
      ))
    )
      return;
    if (!this.g.graphicsReady) return;
    if (save.run) {
      this.g.discardRun();
    }
    this.g.startRun({});
  }
  renderWorkshop() {
    return renderWorkshop(this);
  }

  buyModule(id) {
    return buyModule(this, id);
  }

  renderRecords() {
    return renderRecords(this);
  }

  renderCodex() {
    return renderCodex(this);
  }

  claim(id) {
    return claim(this, id);
  }

  claimAll() {
    return claimAll(this);
  }

  renderNews() {
    return renderNews(this);
  }

  renderSettings() {
    return renderSettings(this);
  }

  renderPerformanceSetting() {
    return renderPerformanceSetting(this);
  }

  async copy(text) {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {}
    if (!ok) {
      let area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.cssText = "position:fixed;left:-9999px;top:0;opacity:0";
      document.body.appendChild(area);
      area.select();
      area.setSelectionRange(0, text.length);
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      area.remove();
    }
    this.toast(ok ? "Copied" : "Copy failed \u2014 select the text and copy it by hand");
    return ok;
  }
  dialog({ title, body, buttons, onOpen, read }) {
    if (this.dlgResolve) {
      this.closeDialog(null);
    }
    getById("dlgTitle").textContent = title;
    getById("dlgBody").innerHTML = body;
    let row = getById("dlgBtns");
    row.innerHTML = "";
    return new Promise((resolve) => {
      this.dlgResolve = resolve;
      this.dlgRead = read || null;
      for (let spec of buttons) {
        let btn = document.createElement("button");
        btn.className = "btn " + (spec.cls || "");
        btn.textContent = spec.label;
        this.click(btn, () => this.closeDialog(spec.value));
        row.appendChild(btn);
      }
      // Focus moves into the dialog and back to where it was on close. It lands on the main
      // button, or on the first (Cancel) one when the main action is destructive, so Enter is safe
      this.dlgFocusBack = document.activeElement;
      getById("dialog").hidden = false;
      for (const sib of document.querySelectorAll("#app > .screen, #hud, #hudEdit")) sib.inert = true;
      const main = row.querySelector(".primary") || row.firstElementChild;
      if (main) main.focus({ preventScroll: true });
      if (onOpen) {
        onOpen();
      }
    });
  }
  closeDialog(value) {
    let resolve = this.dlgResolve,
      text = this.dlgRead ? this.dlgRead() : undefined;
    this.dlgResolve = null;
    getById("dialog").hidden = true;
    for (const sib of document.querySelectorAll("#app > .screen, #hud, #hudEdit")) sib.inert = false;
    const back = this.dlgFocusBack;
    this.dlgFocusBack = null;
    if (back && back.isConnected && typeof back.focus === "function") back.focus({ preventScroll: true });
    if (resolve) {
      resolve(this.dlgRead ? { value, text } : value);
    }
    this.dlgRead = null;
  }
  async confirm(title, text, okLabel, danger) {
    return (
      (await this.dialog({
        title,
        body: `<p>${escapeHtml(text)}</p>`,
        buttons: [
          { label: "Cancel", value: false, cls: "ghost" },
          { label: okLabel, value: true, cls: danger ? "danger" : "primary" },
        ],
      })) === true
    );
  }
  alert(title, text) {
    return this.dialog({
      title,
      body: `<p>${escapeHtml(text)}</p>`,
      buttons: [{ label: "OK", value: true, cls: "primary" }],
    });
  }
  // A message never covers a page being read: while the run's HUD is covered by a storybook page it waits, and
  // showLater() brings it out one at a time on the HUD, or on the results page
  toast(text, cls = "", ms = 2900) {
    const hud = getById("hud"),
      covered = !hud.hidden && hud.style.visibility === "hidden";
    let box = getById("toasts");
    if (covered && !this.g.paused && ["dialog", "settings", "choose", "over"].every((id) => getById(id).hidden)) {
      this.later = [...this.later, { text, cls, ms }].slice(-3);
      return;
    }
    if (!getById("dialog").hidden) box = getById("toasts");
    else if (!getById("settings").hidden) box = getById("settingsNotices");
    else if (!getById("choose").hidden) box = getById("chooseNotices");
    else if (!getById("over").hidden) box = getById("overNotices");
    else if (!hud.hidden && hud.style.visibility !== "hidden" && !this.g.paused && !hud.classList.contains("editing"))
      box = getById("hudNotices");
    const el = document.createElement("div");
    el.className = "toast " + cls;
    el.style.animationDuration = ms + "ms";
    el.textContent = text;
    if (box.id === "toasts") {
      box.appendChild(el);
      if (box.children.length > 3) box.firstChild.remove();
    } else {
      box.replaceChildren(el);
    }
    setTimeout(() => el.remove(), ms + 50);
  }
  showLater() {
    const next = this.later.shift();
    if (next) this.toast(next.text, next.cls, next.ms);
  }
  banner(big, small, cls = "", ms = 2200) {
    let el = getById("banner");
    el.innerHTML = `<div class="bn ${cls}" style="animation-duration:${ms}ms"><div class="big">${escapeHtml(big)}</div><div class="small">${escapeHtml(small || "")}</div></div>`;
    clearTimeout(this.bannerT);
    this.bannerT = setTimeout(() => {
      el.innerHTML = "";
    }, ms + 50);
  }
  comboPop(combo, bonus) {
    // One slot - a new milestone replaces the last pop instead of stacking
    if (this.comboPopEl) this.comboPopEl.remove();
    let el = document.createElement("div");
    el.className = "combo-pop";
    el.textContent = `\xD7${combo} COMBO  +${bonus}`;
    getById("hudFeedback").appendChild(el);
    this.comboPopEl = el;
    setTimeout(() => {
      if (this.comboPopEl === el) this.comboPopEl = null;
      el.remove();
    }, 1250);
  }
  coach(step, steps, text) {
    let box = getById("coach");
    if (step == null) {
      box.hidden = true;
      this.coachKey = null;
      return;
    }
    let key = step + text;
    if (this.coachKey !== key) {
      this.coachKey = key;
      getById("coachDots").innerHTML = Array.from(
        { length: steps },
        (_, i) => `<i class="${i <= step ? "on" : ""}"></i>`,
      ).join("");
      getById("coachText").textContent = text;
      box.hidden = false;
    }
  }
  showHud(on) {
    return showHud(this, on);
  }

  previewHud() {
    return previewHud(this);
  }

  hud(world) {
    return hud(this, world);
  }

  buffs(world) {
    return buffs(this, world);
  }

  showChoose(world) {
    return showChoose(this, world);
  }

  renderNextWave(world) {
    return renderNextWave(this, world);
  }

  updateChooseScrollHint() {
    return updateChooseScrollHint(this);
  }

  restoreChooseScroll() {
    return restoreChooseScroll(this);
  }

  resumeChoose() {
    return resumeChoose(this);
  }

  renderCards(world, options = {}) {
    return renderCards(this, world, options);
  }

  statDelta(id, world) {
    return statDelta(this, id, world);
  }

  evoHint(up, world) {
    return evoHint(this, up, world);
  }

  hideChoose() {
    return hideChoose(this);
  }

  showInterlude(world) {
    return showInterlude(this, world);
  }

  hideInterlude() {
    return hideInterlude(this);
  }

  openStory(pages, options) {
    return openStory(this, pages, options);
  }

  showWayside(world) {
    return showWayside(this, world);
  }

  showRoad(world) {
    return showRoad(this, world);
  }

  hideRoad() {
    return hideRoad(this);
  }

  hideWayside() {
    return hideWayside(this);
  }

  showWaysideHint(world) {
    return showWaysideHint(this, world);
  }

  hideWaysideHint() {
    return hideWaysideHint(this);
  }

  coverHud(on) {
    return coverHud(this, on);
  }

  buildHtml(world, interactive = false) {
    return buildHtml(this, world, interactive);
  }

  showPause(world) {
    return showPause(this, world);
  }

  renderStatRows(world) {
    return renderStatRows(this, world);
  }

  hidePause() {
    return hidePause(this);
  }

  openPauseSettings() {
    return openPauseSettings(this);
  }

  showOver(result) {
    return showOver(this, result);
  }

  renderRecap(result) {
    return renderRecap(this, result);
  }

  renderDamage(result) {
    return renderDamage(this, result);
  }

  hideOver() {
    return hideOver(this);
  }

  countUp(el, total) {
    return countUp(this, el, total);
  }

  showCrash(log) {
    return showCrash(this, log);
  }

  hideCrash() {
    return hideCrash(this);
  }

  actionFlash(action, kind) {
    return actionFlash(this, action, kind);
  }

  hurtFlash() {
    return hurtFlash(this);
  }

  clearTitleCard() {
    return clearTitleCard(this);
  }

  biomeCard(biome, wave, ms = 9000) {
    return biomeCard(this, biome, wave, ms);
  }

  bossCard(id, biome, ms = 9000) {
    return bossCard(this, id, biome, ms);
  }

  releaseTitleCard() {
    return releaseTitleCard(this);
  }
};

export { GameUI, rlBiomeTitle };
