// User-initiated backup, restore, recovery and tutorial actions.
import { SAVE_TEXT_LIMIT } from "../core/save.js";
import { buildReport } from "../core/error-log.js";
import { escapeHtml, getById } from "./dom.js";

export function bindSaveControls({ store, ui, game, applySettings }) {
  const makeBackup = function () {
    return store.text(2);
  };
  const downloadJson = function (filename, text) {
    try {
      const blob = new Blob([text], { type: "application/json;charset=utf-8" }),
        url = URL.createObjectURL(blob),
        a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      ui.toast(`Downloaded ${filename}`, "good", 2400);
    } catch {
      ui.copy(text);
    }
  };
  const latestCorruptRaw = function () {
    if (store.corruptBackupRaw) return { key: store.corruptBackupKey, raw: store.corruptBackupRaw };
    const entries = store.listBackups();
    if (!entries.length) return null;
    const latestKey = entries[0].key;
    return { key: latestKey, raw: store.getBackup(latestKey) || "" };
  };
  const inspectCorruptBackup = async function () {
    const entry = latestCorruptRaw();
    if (!entry) {
      ui.toast("No raw save backup found.");
      return;
    }
    const res = await ui.dialog({
      title: "Raw save backup",
      body: `<p>This is the raw data stored under <code>${escapeHtml(entry.key)}</code> before Riftline started fresh. You can copy or download it for manual recovery.</p><textarea aria-label="Raw save backup" id="corruptRawText" class="log" spellcheck="false" readonly></textarea>`,
      buttons: [
        { label: "Download .json", value: "download", cls: "ghost" },
        { label: "Copy", value: "copy", cls: "ghost" },
        { label: "Close", value: null, cls: "primary" },
      ],
      onOpen: function () {
        getById("corruptRawText").value = entry.raw;
      },
      read: function () {
        return getById("corruptRawText").value;
      },
    });
    if (res && res.value === "copy") ui.copy(res.text || entry.raw);
    if (res && res.value === "download") downloadJson("riftline-corrupt-backup.json", res.text || entry.raw);
  };
  const exportSave = async function () {
    const value = makeBackup();
    const result = await ui.dialog({
      title: "Export save",
      body: '<p>Download a <code>.json</code> backup file or copy the text below. It contains your Riftline progress and settings.</p><textarea aria-label="Exported save JSON" id="saveExport" class="log" spellcheck="false" readonly></textarea>',
      buttons: [
        { label: "Download .json", value: "download", cls: "ghost" },
        { label: "Copy", value: "copy", cls: "ghost" },
        { label: "Close", value: null, cls: "primary" },
      ],
      onOpen: function () {
        getById("saveExport").value = value;
      },
      read: function () {
        return getById("saveExport").value;
      },
    });
    if (result && result.value === "copy") ui.copy(result.text || value);
    if (result && result.value === "download") {
      const stamp = new Date().toISOString().slice(0, 10);
      downloadJson(`riftline-save-${stamp}.json`, result.text || value);
    }
  };
  const importSave = async function () {
    const result = await ui.dialog({
      title: "Import save",
      body: `<p>Choose a Riftline <code>.json</code> save file or paste your save export below. Importing replaces local progress on this device.</p><p><input id="saveFile" aria-label="Choose a save file" type="file" accept=".json,application/json,text/plain"></p><textarea aria-label="Save JSON to restore" id="saveImport" class="log" spellcheck="false" maxlength="${SAVE_TEXT_LIMIT}" placeholder="Paste save JSON here"></textarea>`,
      buttons: [
        { label: "Cancel", value: null, cls: "ghost" },
        { label: "Restore", value: "restore", cls: "primary" },
      ],
      onOpen: function () {
        const fileEl = getById("saveFile"),
          area = getById("saveImport");
        if (fileEl && area) {
          let selection = 0;
          fileEl.addEventListener("change", () => {
            const request = ++selection;
            const file = fileEl.files?.[0];
            if (!file) return;
            const stillOpen = () => request === selection && area.isConnected && !getById("dialog").hidden;
            // A UTF-8 save can use up to three bytes per UTF-16 code unit, plus its optional BOM.
            if (file.size > SAVE_TEXT_LIMIT * 3 + 3) {
              ui.toast("This save file is too large.", "warn");
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              if (!stillOpen()) return;
              const text = String(reader.result ?? "");
              if (text.length > SAVE_TEXT_LIMIT) {
                ui.toast("This save file is too large.", "warn");
                return;
              }
              area.value = text;
              ui.toast(`Loaded ${file.name}`, "good", 2000);
            };
            reader.onerror = () => {
              if (stillOpen()) ui.toast("Could not read the save file.", "warn");
            };
            reader.readAsText(file);
          });
        }
      },
      read: function () {
        return getById("saveImport").value;
      },
    });
    if (!result || result.value !== "restore") return;
    const parsed = store.parse(result.text);
    if (!parsed.ok) {
      ui.alert("Invalid save", "That text or file is not a valid Riftline save export.");
      return;
    }
    if (
      !(await ui.confirm(
        "Restore save?",
        "Your current local progress will be replaced by the imported save.",
        "Restore",
        true,
      ))
    )
      return;
    if (!store.restore(parsed)) {
      ui.alert(
        "Save not restored",
        "Storage is unavailable or full. Your previous progress is still kept. Free some space and import again.",
      );
      return;
    }
    // Apply the imported settings (volume, controls, graphics, camera) right away;
    // they used to wait for the next reload or settings change.
    applySettings();
    game.previewW = store.data.weapon;
    game.goHome();
    ui.toast("Save restored", "gold", 2400);
  };
  const backupBtn = getById("backupBtn");
  const shareBtn = getById("shareBtn");
  const restoreBtn = getById("restoreBtn");
  const replayTutBtn = getById("replayTutBtn");
  const diagLogBtn = getById("diagLogBtn");
  if (backupBtn) {
    ui.click(backupBtn, exportSave);
  }
  if (shareBtn && !navigator.share) shareBtn.hidden = true;
  if (shareBtn) {
    ui.click(shareBtn, async function () {
      const value = makeBackup();
      try {
        await navigator.share({ title: "Riftline save", text: value });
        ui.toast("Save shared", "good", 2200);
      } catch (err) {
        if (err && err.name !== "AbortError") ui.toast("Share failed — use Export instead");
      }
    });
  }
  if (restoreBtn) {
    ui.click(restoreBtn, importSave);
  }
  if (diagLogBtn) {
    ui.click(diagLogBtn, () => ui.copy(buildReport("diagnostics")));
  }
  ui.click(getById("corruptDownloadBtn"), () => {
    const entry = latestCorruptRaw();
    if (entry) downloadJson("riftline-corrupt-backup.json", entry.raw);
  });
  ui.click(getById("corruptInspectBtn"), inspectCorruptBackup);
  ui.click(getById("corruptDismissBtn"), () => {
    ui.corruptDismissed = true;
    const banner = getById("corruptBanner");
    if (banner) banner.hidden = true;
  });
  ui.click(getById("corruptSetInspectBtn"), inspectCorruptBackup);
  ui.click(getById("corruptSetDownloadBtn"), () => {
    const entry = latestCorruptRaw();
    if (entry) downloadJson("riftline-corrupt-backup.json", entry.raw);
  });
  if (replayTutBtn) {
    ui.click(replayTutBtn, async function () {
      const ok = await ui.confirm(
        "Replay tutorial?",
        "The four-step introduction will play on your next new journey. Your progress stays untouched.",
        "Enable",
      );
      if (!ok) return;
      store.data.seen.tutorial = false;
      store.save("tutorial-replay");
      ui.toast("The four-step introduction will play on your next new journey.", "good", 2800);
    });
  }
}
