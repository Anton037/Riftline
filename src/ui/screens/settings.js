import { getById } from "../dom.js";
import { GAME_VERSION } from "../../core/util.js";

export function renderSettings(ui) {
  let settings = ui.save.settings;
  getById("setAuto").checked = settings.autoFire;
  getById("setAssist").checked = settings.assist;
  getById("setNumbers").checked = settings.numbers;
  ui.renderPerformanceSetting();
  ui.syncFullscreenButton();
  if (getById("setMuted")) getById("setMuted").checked = !!settings.muted;
  const masterVal = settings.master ?? 1;
  if (getById("setMaster")) {
    getById("setMaster").value = masterVal;
    ui._setRangeFill?.(getById("setMaster"));
  }
  if (getById("setMasterV")) getById("setMasterV").textContent = Math.round(masterVal * 100) + "%";
  getById("setSfx").value = settings.sfx;
  getById("setMusic").value = settings.music;
  ui._setRangeFill?.(getById("setSfx"));
  ui._setRangeFill?.(getById("setMusic"));
  if (getById("setSfxV")) getById("setSfxV").textContent = Math.round(settings.sfx * 100) + "%";
  if (getById("setMusicV")) getById("setMusicV").textContent = Math.round(settings.music * 100) + "%";
  for (let btn of getById("setFrameRate").querySelectorAll("button")) {
    const active = +btn.dataset.v === settings.frameRate;
    btn.classList.toggle("on", active);
    btn.setAttribute("aria-pressed", String(active));
  }
  getById("storageWarn").hidden = ui.g.store.storageOk;
  getById("storageWarnText").textContent = ui.g.store.held
    ? "Previous save kept unread because storage is full; progress is not saved."
    : "Storage is blocked in this browser.";
  const corruptRow = getById("corruptSettingsRow");
  if (corruptRow) corruptRow.hidden = ui.g.store.listBackups().length === 0;
  getById("verText").textContent = `v${GAME_VERSION}`;
  const ownLayout = !!settings.hudLayout || settings.stickFixed || settings.stickSize !== 1 || settings.hudAlpha !== 1;
  getById("hudLayoutNote").textContent = ownLayout
    ? "Your own layout is active."
    : "Move and resize the touch buttons and sticks.";
}

export function renderPerformanceSetting(ui) {
  const on = ui.save.settings.performanceOverlay;
  getById("setPerformance").checked = on;
  getById("performanceSettingStatus").textContent = on
    ? ui.rlFromPause
      ? "On. FPS and CPU time appear when you resume."
      : "On. FPS and CPU time appear during play."
    : "Off. Show FPS and CPU time during play.";
}
