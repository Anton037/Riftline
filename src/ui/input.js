// Touch input on mobile and keyboard/mouse input on desktop.

import { clamp } from "../core/util.js";
import { muzzleHeight } from "../data/weapons.js";
import { getById } from "./dom.js";

const touchInput = document.documentElement.classList.contains("device-touch");
const finePointer = window.matchMedia("(any-pointer: fine)");
const coarsePointer = window.matchMedia("(any-pointer: coarse)");
const touchAvailable = () => touchInput || coarsePointer.matches || navigator.maxTouchPoints > 0;
const INPUT_BUFFER_S = 0.14;
function acceptsPointer(ev) {
  return (
    ev.pointerType === "pen" ||
    (ev.pointerType === "touch" && touchAvailable()) ||
    (ev.pointerType === "mouse" && (!touchInput || finePointer.matches))
  );
}

const Input = class {
  constructor(layer, renderer, getGame) {
    this.layer = layer;
    this.r = renderer;
    this.getGame = getGame;
    this.move = newStick();
    this.aim = newStick();
    this.keys = new Set();
    this.mouse = { x: NaN, y: NaN, down: false, id: -1 };
    this.pending = { dash: 0, fireBurst: 0, gravityBell: 0, fire: 0 };
    /* whether an action is still hidden from a new player (set by ui/run-feedback.js) */
    this.isLocked = () => false;
    this.dashPoint = null;
    this.R = 56;
    // the stick size of the player (times the default radius) and, with a fixed move stick, where it sits
    // (a function that returns its centre in px; null lets the movement base follow the thumb)
    this.stickScale = 1;
    this.fixedMove = null;
    this.enabled = true;
    this.onPause = null;
    this.onBlur = null;
    this.onDeny = null;
    this.isPlaying = null;
    this.usedMove = false;
    this.usedAim = false;
    this.showReticle = false;
    this.manualAim = false;
    this._rawId = -1;
    this._rawX = NaN;
    this._rawY = NaN;
    this.bind();
  }
  bind() {
    let layer = this.layer;
    layer.addEventListener("pointerdown", (ev) => this.down(ev));
    if ("onpointerrawupdate" in window) {
      layer.addEventListener("pointerrawupdate", (ev) => this.moveEv(ev));
    }
    layer.addEventListener("pointermove", (ev) => this.moveEv(ev));
    layer.addEventListener("pointerup", (ev) => this.up(ev));
    layer.addEventListener("pointercancel", (ev) => this.cancel(ev));
    layer.addEventListener("lostpointercapture", (ev) => this.cancel(ev));
    layer.addEventListener("contextmenu", (ev) => ev.preventDefault());
    layer.addEventListener("mousedown", (ev) => {
      if (ev.button !== 2 || !ev.isTrusted || (touchInput && !finePointer.matches)) return;
      const point = this.r?.groundAt(ev.clientX, ev.clientY, 0);
      this.press("dash", point ? { x: point.x, y: point.y } : null);
    });
    getById("hud").addEventListener("contextmenu", (ev) => {
      if (ev.target.closest("button")) ev.preventDefault();
    });
    window.addEventListener("blur", () => {
      this.reset(true);
      if (this.onBlur) {
        this.onBlur();
      }
    });
    window.addEventListener("keydown", (ev) => this.key(ev, true));
    window.addEventListener("keyup", (ev) => this.key(ev, false));
    window.addEventListener("pointermove", (ev) => {
      if (ev.pointerType !== "mouse" || !acceptsPointer(ev)) return;
      if ((ev.buttons & 1) === 0 && this.mouse.down) this.releaseMouse();
      if (Number.isFinite(ev.clientX)) this.mouse.x = ev.clientX;
      if (Number.isFinite(ev.clientY)) this.mouse.y = ev.clientY;
      if (ev.isTrusted) this.showReticle = true;
    });
    window.addEventListener("pointerup", (ev) => {
      if (ev.pointerType === "mouse" && this.mouse.down && (ev.buttons & 1) === 0) this.releaseMouse();
    });
  }
  zoneIsMove(x) {
    let rect = this.layer.getBoundingClientRect(),
      middle = rect.left + (rect.width || this.layer.clientWidth || window.innerWidth) * 0.5;
    return x < middle;
  }
  down(ev) {
    if (!this.enabled || !acceptsPointer(ev) || (this.isPlaying && !this.isPlaying())) return;
    if (ev.pointerType === "mouse") {
      if (ev.button === 0) {
        this.mouse.down = true;
        this.press("fire");
        this.manualAim = true;
        this.showReticle = true;
        this.mouse.id = ev.pointerId;
        try {
          this.layer.setPointerCapture(ev.pointerId);
        } catch {}
      }
      if (Number.isFinite(ev.clientX)) this.mouse.x = ev.clientX;
      if (Number.isFinite(ev.clientY)) this.mouse.y = ev.clientY;
      return;
    }
    ev.preventDefault();
    this.showReticle = false;
    let isMove = this.zoneIsMove(ev.clientX),
      stick = isMove ? this.move : this.aim;
    if (stick.active && stick.id !== ev.pointerId) {
      // A stationary thumb still owns its stick while the browser holds pointer capture.
      if (this.layer.hasPointerCapture(stick.id) || performance.now() - (stick.lastEv || 0) < 2500) return;
      try {
        this.layer.releasePointerCapture(stick.id);
      } catch {}
    }
    if (!isMove) this.press("fire");
    stick.active = true;
    stick.id = ev.pointerId;
    stick.lastEv = performance.now();
    stick.ox = stick.x = ev.clientX;
    stick.oy = stick.y = ev.clientY;
    // a fixed move stick keeps its place; a touch anywhere on the move side steers from its centre
    if (isMove && this.fixedMove) {
      const center = this.fixedMove(this.radius());
      stick.ox = center.x;
      stick.oy = center.y;
    }
    try {
      this.layer.setPointerCapture(ev.pointerId);
    } catch {}
  }
  moveEv(ev) {
    if (!acceptsPointer(ev)) return;
    let coalesced = ev.getCoalescedEvents ? ev.getCoalescedEvents() : null,
      last = coalesced && coalesced.length ? coalesced[coalesced.length - 1] : ev,
      x = Number.isFinite(last.clientX) ? last.clientX : ev.clientX,
      y = Number.isFinite(last.clientY) ? last.clientY : ev.clientY,
      pid = last.pointerId ?? ev.pointerId ?? -1;
    if (ev.type === "pointermove" && this._rawId === pid && this._rawX === x && this._rawY === y) {
      return;
    }
    if (ev.type === "pointerrawupdate") {
      this._rawId = pid;
      this._rawX = x;
      this._rawY = y;
    }
    if (ev.pointerType === "mouse") {
      if (Number.isFinite(x)) {
        this.mouse.x = x;
      }
      if (Number.isFinite(y)) {
        this.mouse.y = y;
      }
      if (ev.isTrusted) this.showReticle = true;
      return;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    for (let stick of [this.move, this.aim]) {
      if (!stick.active || stick.id !== pid) continue;
      stick.lastEv = performance.now();
      stick.x = x;
      stick.y = y;
      if (stick === this.aim || !this.fixedMove) {
        const radius = this.radius();
        const dx = x - stick.ox;
        const dy = y - stick.oy;
        const distance = Math.hypot(dx, dy);
        if (distance > radius) {
          // Move the base just enough to keep the thumb at the edge of the stick.
          const scale = radius / distance;
          stick.ox = x - dx * scale;
          stick.oy = y - dy * scale;
        }
      }
    }
  }
  up(ev) {
    if (!acceptsPointer(ev)) return;
    if (ev.pointerType === "mouse") {
      if (ev.button === 0 || (ev.buttons & 1) === 0) this.releaseMouse();
      return;
    }
    for (let stick of [this.move, this.aim]) {
      if (stick.active && stick.id === ev.pointerId) {
        stick.active = false;
      }
    }
    this.manualAim = this.aim.active || this.mouse.down;
  }
  cancel(ev) {
    if (!acceptsPointer(ev)) return;
    if (ev.pointerType === "mouse") {
      this.releaseMouse();
      return;
    }
    for (let stick of [this.move, this.aim]) {
      if (stick.active && stick.id === ev.pointerId) {
        stick.active = false;
      }
    }
    this.manualAim = this.aim.active || this.mouse.down;
  }
  releaseMouse() {
    const id = this.mouse.id;
    this.mouse.down = false;
    this.mouse.id = -1;
    this.manualAim = this.aim.active;
    if (id >= 0 && this.layer.hasPointerCapture(id)) this.layer.releasePointerCapture(id);
  }
  key(ev, down) {
    if (down && (ev.ctrlKey || ev.metaKey || ev.altKey)) return;
    // Letters are read by their physical position (ev.code), so WASD, E, Q, F and G stay consistent across layouts.
    const code = String(ev.code || ""),
      key = /^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : String(ev.key || ""),
      name = key.toLowerCase();
    this._rlKey = name;
    if (!down) this.keys.delete(name);
    if (!getById("hudEdit").hidden) {
      if (down && !ev.repeat && (name === "escape" || name === "p")) {
        ev.preventDefault();
        this.onPause?.();
      }
      return;
    }
    const game = this.getGame();
    const tag = ev.target && ev.target.tagName;
    if (
      down &&
      !ev.repeat &&
      tag !== "INPUT" &&
      tag !== "TEXTAREA" &&
      (storyKey(game, name) ||
        waysideKey(game, code, name) ||
        chooseKey(game, code, name) ||
        interludeKey(game, code, name) ||
        roadKey(game, code, name) ||
        overKey(game, name))
    ) {
      ev.preventDefault();
      return;
    }
    const dialogOpen = typeof document !== "undefined" && document.getElementById("dialog")?.hidden === false;
    if (
      down &&
      !ev.repeat &&
      name === "escape" &&
      ((tag === "INPUT" && /^(checkbox|range|radio)$/.test(ev.target.type)) ||
        (dialogOpen && (tag === "INPUT" || tag === "TEXTAREA")))
    ) {
      ev.target.blur();
      if (this.onPause) {
        this.onPause();
      }
      return;
    }
    if (!name) return;
    if (!(tag === "INPUT" || tag === "TEXTAREA")) {
      if (down && (name === "escape" || name === "p")) {
        if (name === "p" && dialogOpen) return;
        if (!ev.repeat && this.onPause) {
          ev.preventDefault();
          this.onPause();
        }
        return;
      }
      if (down && !ev.repeat && name === "m" && !dialogOpen && this.onMute) {
        ev.preventDefault();
        this.onMute();
        return;
      }
      if (down && !dialogOpen) {
        const camp = game.mode === "menu" ? game.ui?.screen : "";
        if (["home", "armory", "trial"].includes(camp) && (name === "arrowleft" || name === "arrowright")) {
          const dir = name === "arrowleft" ? -1 : 1;
          if (ev.shiftKey || camp === "trial") game.ui?.stepThreat(dir);
          else game.ui?.stepWeapon(dir);
          ev.preventDefault();
          return;
        }
        const bestiaryEl = typeof document !== "undefined" && document.getElementById("bestiary");
        if (bestiaryEl && !bestiaryEl.hidden && (name === "arrowleft" || name === "arrowright")) {
          game.ui?.stepBestiary(name === "arrowleft" ? -1 : 1);
          ev.preventDefault();
          return;
        }
        const pageScroll =
          typeof document !== "undefined" && document.querySelector(".screen.page:not([hidden]) > .scroll");
        if (pageScroll && (name === "arrowup" || name === "arrowdown")) {
          pageScroll.scrollBy({ top: name === "arrowdown" ? 72 : -72, behavior: "auto" });
          ev.preventDefault();
          return;
        }
      }
      const playing = this.enabled && (!this.isPlaying || this.isPlaying());
      const focusedButton = ev.target?.closest?.("button");
      if (name === " " && playing && !focusedButton) {
        ev.preventDefault();
      }
      if (playing && down && !ev.repeat) {
        if ((name === " " && !focusedButton) || name === "shift") {
          this.press("dash");
        }
        if (name === "e" || name === "q" || name === "f") {
          this.press("fireBurst");
          ev.preventDefault();
        }
        if (name === "g") {
          this.press("gravityBell");
          ev.preventDefault();
        }
      }
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(name)) {
        if (down) {
          this.keys.add(name);
        } else {
          this.keys.delete(name);
        }
        if (down && !(ev.target && ev.target.closest && ev.target.closest(".scroll, .cards, .center-col"))) {
          ev.preventDefault();
        }
      }
    }
  }
  press(action, dashPoint = null) {
    if (this.enabled && (!this.isPlaying || this.isPlaying())) {
      this.pending[action] = INPUT_BUFFER_S;
      if (action === "dash") this.dashPoint = dashPoint;
    }
  }
  /* hold: the action is only waiting on something about to end (a dash still running with a charge left):
       the buffer does not run out, so no false "deny" plays */
  consume(action, ready, dt, hold = false) {
    const left = this.pending[action];
    if (!(left > 0)) return false;
    if (ready) {
      this.pending[action] = 0;
      return true;
    }
    if (hold) return false;
    const next = left - (dt || 1 / 60);
    if (next > 0) {
      this.pending[action] = next;
      return false;
    }
    this.pending[action] = 0;
    if (action !== "fire") this.onDeny?.(action);
    return false;
  }
  // Held keyboard movement survives soft resets (pause, upgrade choice, resize); pass `all` when focus/visibility drops.
  reset(all) {
    for (let stick of [this.move, this.aim])
      if (stick.active && stick.id >= 0)
        try {
          this.layer.releasePointerCapture(stick.id);
        } catch {}
    this.move.active = false;
    this.aim.active = false;
    if (all) {
      this.keys.clear();
    }
    this.releaseMouse();
    this.settle();
  }
  // Drop one-shot actions during a boss camera pan, but keep held sticks and keys.
  settle() {
    this.pending.dash = this.pending.fireBurst = this.pending.gravityBell = this.pending.fire = 0;
    this.dashPoint = null;
  }
  /* the radius of the sticks in px: a share of the screen, times the stick size of the player (scale: another size) */
  radius(scale = this.stickScale) {
    return clamp(Math.min(window.innerWidth, window.innerHeight) * 0.14, 44, 72) * (scale || 1);
  }
  sample(world, settings, dt) {
    const stepDt = dt || 1 / 60,
      player = world.player,
      fighting = world.state === "fight";
    const dashCharged = player.dashN > 0 || player.dashCdT <= stepDt,
      dash = this.consume("dash", player.dashT <= 0 && dashCharged, stepDt, player.dashT > 0 && dashCharged);
    const dashPoint = dash ? this.dashPoint : null;
    if (!this.pending.dash) this.dashPoint = null;
    let fireBurst = false;
    let gravityBell = false;
    if (fighting) {
      if (this.isLocked("fireBurst")) this.pending.fireBurst = 0;
      if (this.isLocked("gravityBell")) this.pending.gravityBell = 0;
      fireBurst = this.consume("fireBurst", player.fireBurst >= 100, stepDt);
      gravityBell = this.consume("gravityBell", player.gadgetN > 0 || player.gadgetT <= stepDt, stepDt);
    } else {
      this.pending.fireBurst = 0;
      this.pending.gravityBell = 0;
    }
    const bufferedFire = this.consume("fire", player.fireT <= stepDt, stepDt);
    let radius = (this.R = this.radius()),
      mx = 0,
      my = 0;
    if (this.move.active) {
      let dx = this.move.x - this.move.ox,
        dy = this.move.y - this.move.oy,
        dist = Math.hypot(dx, dy),
        dead = radius * 0.12;
      if (dist > dead) {
        mx = dx / dist;
        my = dy / dist;
        this.usedMove = true;
      }
    }
    let keys = this.keys;
    if (keys.has("a") || keys.has("arrowleft")) {
      mx -= 1;
      this.usedMove = true;
    }
    if (keys.has("d") || keys.has("arrowright")) {
      mx += 1;
      this.usedMove = true;
    }
    if (keys.has("w") || keys.has("arrowup")) {
      my -= 1;
      this.usedMove = true;
    }
    if (keys.has("s") || keys.has("arrowdown")) {
      my += 1;
      this.usedMove = true;
    }
    let ax = 0,
      ay = 0,
      aim = false,
      aimX,
      aimY,
      holdAim = false,
      fire = bufferedFire;
    if (this.aim.active) {
      let dx = this.aim.x - this.aim.ox,
        dy = this.aim.y - this.aim.oy,
        dist = Math.hypot(dx, dy);
      fire = true;
      if (dist > radius * 0.14) {
        ax = dx / dist;
        ay = dy / dist;
        aim = true;
        this.usedAim = true;
      }
    }
    let lookX = 0,
      lookY = 0,
      hasLook = false;
    if (!this.aim.active && this.r && Number.isFinite(this.mouse.x) && Number.isFinite(this.mouse.y)) {
      fire ||= this.mouse.down;
      let ground = this.r.groundAt(this.mouse.x, this.mouse.y, muzzleHeight(world.stats.weapon));
      if (ground) {
        let dx = ground.x - world.player.x,
          dy = ground.y - world.player.y,
          dist = Math.hypot(dx, dy);
        if (dist > 0.3) {
          lookX = dx / dist;
          lookY = dy / dist;
          hasLook = true;
          if (!aim && (fire || settings.autoFire === false)) {
            ax = lookX;
            ay = lookY;
            aimX = ground.x;
            aimY = ground.y;
            aim = true;
            if (fire) this.usedAim = true;
          }
        } else if (fire) holdAim = true;
      } else if (this.mouse.down) {
        holdAim = true;
      }
    }
    if (holdAim) {
      ax = Math.cos(player.aim);
      ay = Math.sin(player.aim);
      aim = true;
    }
    this.manualAim = !!(aim || this.mouse.down || this.aim.active);
    this.showReticle =
      (!touchInput || finePointer.matches) &&
      !this.aim.active &&
      (this.mouse.down || settings.autoFire === false || this.showReticle);
    return {
      mx,
      my,
      ax,
      ay,
      aim,
      aimX,
      aimY,
      fire,
      aimOnly: !fire,
      lookX,
      lookY,
      hasLook,
      auto: settings.autoFire !== false,
      assist: !holdAim && settings.assist !== false,
      dash,
      dashPoint,
      fireBurst,
      gravityBell,
    };
  }
};
function chooseKey(game, code, key) {
  if (!game.chooseShown || game.overShown || !getById("dialog").hidden || getById("choose").hidden) return false;
  const match = /^(?:Digit|Numpad)([1-5])$/.exec(code) || /^([1-5])$/.exec(key);
  if (match) {
    const card = getById("cards").querySelectorAll("[data-pick]")[+match[1] - 1];
    card?.click();
    return true;
  }
  if (key === "b") {
    const btn = getById("sealBtn");
    if (btn && !btn.hidden && !btn.disabled) btn.click();
    return true;
  }
  if (key === "r") {
    const btn = getById("rerollBtn");
    if (!btn.disabled) btn.click();
    return true;
  }
  return false;
}
function interludeKey(game, code, key) {
  if (!game.interludeShown || !getById("dialog").hidden || getById("interlude").hidden) return false;
  // 1 / 2: the Guardian choice (rekindle or take its flame)
  const match = /^(?:Digit|Numpad)([1-2])$/.exec(code) || /^([1-2])$/.exec(key);
  if (match) {
    const btn = getById("interludeChoice")?.querySelectorAll("[data-way]")[+match[1] - 1];
    if (btn && !btn.disabled && !getById("interludeChoice").hidden) btn.click();
    return true;
  }
  if (key === "enter" || key === " ") {
    if (document.activeElement?.closest("#interlude button, #interlude a, #interlude [role=button]")) return false;
    const cont = getById("interludeContinueBtn");
    if (cont && !cont.hidden && !cont.disabled) cont.click();
    return true;
  }
  return false;
}
// The Lantern Road map: 1-3 walk to a stop
function roadKey(game, code, key) {
  if (!game.roadShown || game.paused || !getById("dialog").hidden || getById("road").hidden) return false;
  const match = /^(?:Digit|Numpad)([1-3])$/.exec(code) || /^([1-3])$/.exec(key);
  if (!match) return false;
  const btn = getById("roadChoices")?.querySelectorAll("[data-stop]")[+match[1] - 1];
  if (btn && !btn.disabled) btn.click();
  return true;
}
// The wayside: 1 / 2 answer the visitor, Escape puts the talk off, Enter walks on while it waits
function waysideKey(game, code, key) {
  const world = game.world;
  if (game.mode !== "game" || world?.state !== "wayside" || game.paused || !getById("dialog").hidden) return false;
  if (game.waysideShown) {
    const match = /^(?:Digit|Numpad)([1-2])$/.exec(code) || /^([1-2])$/.exec(key);
    if (match) {
      const btn = getById("waysideOffers")?.querySelectorAll("[data-wayside]")[+match[1] - 1];
      if (btn && !btn.disabled) btn.click();
      return true;
    }
    if (key === "escape") {
      game.closeWaysideTalk();
      return true;
    }
    return false;
  }
  if (key === "enter") {
    game.leaveWayside();
    return true;
  }
  return false;
}
// The storybook (prologue, ending, Journal): Enter, Space or the right arrow turns the page, Escape skips
function storyKey(game, key) {
  const book = game.ui?.story;
  if (!book || getById("story").hidden || !getById("dialog").hidden) return false;
  if (key === "enter" || key === " " || key === "arrowright") {
    if ((key === "enter" || key === " ") && document.activeElement?.closest("#story button")) return false;
    book.next();
    return true;
  }
  if (key === "escape") {
    book.close(true);
    return true;
  }
  return false;
}
function overKey(game, key) {
  if (key !== "r") return false;
  if (!game.overShown || getById("over").hidden || !getById("dialog").hidden) return false;
  const endless = getById("endlessBtn"),
    btn = !endless.hidden ? endless : getById("retryBtn");
  if (btn && !btn.hidden && !btn.disabled) btn.click();
  return true;
}
function newStick() {
  return { active: false, id: -1, ox: 0, oy: 0, x: 0, y: 0, lastEv: 0 };
}

export { Input, touchInput, acceptsPointer, touchAvailable };
