// Developer panel: a hidden tool for building and tuning Riftline, opened with ?dev in the address
// (for example https://anton037.github.io/Riftline/?dev). Players never see it. It jumps to any biome,
// wave or Guardian phase, spawns enemies, grants upgrades and relics, changes the game speed, and tunes the
// look of the current biome live. "Copy changes" puts every tuned value on the clipboard as data-file
// entries, ready to paste into src/render/palette.js and src/render/screen-grade.js.
import { STOP_KINDS } from "../data/road.js";
import { biomeList, WAVES_PER_BIOME, RUN_WAVES } from "../data/biomes.js";
import { enemyDefs } from "../data/enemies.js";
import { upgradeList, upgradesById } from "../data/upgrades.js";
import { RL_BIOME_LOOK } from "../render/arena-kit.js";
import { BIOME_GRADE } from "../render/screen-grade.js";
import { KEEPSAKES, KEEPSAKE_IDS, WAYSIDE_KINDS } from "../data/keepsakes.js";
import { queueEnemySpawn } from "../core/spawning.js";

const LOOK_KEYS = [
  ["sunI", "Sun", 0, 3, 0.02],
  ["hemi", "Sky fill", 0, 2, 0.02],
  ["fill.1", "Side fill", 0, 1.5, 0.02],
  ["bloom", "Bloom", 0, 1, 0.01],
  ["fog.0", "Fog start", 0.5, 3, 0.02],
  ["fog.1", "Fog end", 1, 6, 0.05],
];
const LOOK_COLORS = [
  ["sun", "Sun colour"],
  ["fogColor", "Fog colour"],
  ["skyFill", "Sky colour"],
  ["groundFill", "Ground bounce"],
  ["rimColor", "Rim light"],
];
const GRADE_KEYS = [
  ["sat", "Saturation", 0.6, 1.4, 0.01],
  ["con", "Contrast", 0.7, 1.3, 0.01],
];

const getPath = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);
function setPath(obj, path, value) {
  const keys = path.split(".");
  const last = keys.pop();
  const target = keys.reduce((o, k) => o[k], obj);
  target[last] = value;
}
const hex = (n) => "#" + (n >>> 0).toString(16).padStart(6, "0");
const el = (tag, attrs = {}, text = "") => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text) node.textContent = text;
  return node;
};

export class DevPanel {
  constructor({ game, ui, renderer, sound }) {
    this.game = game;
    this.ui = ui;
    this.renderer = renderer;
    this.sound = sound;
    this.original = { look: structuredClone(RL_BIOME_LOOK), grade: structuredClone(BIOME_GRADE) };
    this.root = el("aside", { id: "devPanel", "aria-label": "Developer panel" });
    // Typing in the panel must not move the Keeper or trigger shortcuts
    for (const type of ["keydown", "keyup"]) this.root.addEventListener(type, (ev) => ev.stopPropagation());
    for (const type of ["pointerdown", "touchstart"])
      this.root.addEventListener(type, (ev) => ev.stopPropagation(), { passive: true });
    document.body.appendChild(this.root);
    this.build();
    this.timer = setInterval(() => this.refresh(), 400);
  }

  get world() {
    return this.game.world;
  }

  section(title, open = false) {
    const box = el("details");
    if (open) box.open = true;
    box.appendChild(el("summary", {}, title));
    this.body.appendChild(box);
    return box;
  }
  button(parent, label, fn) {
    const btn = el("button", { type: "button" }, label);
    btn.addEventListener("click", () => {
      // hand the keyboard back to the game (the panel keeps keys to itself while it has focus)
      btn.blur();
      try {
        fn();
      } catch (err) {
        console.error("[dev]", err);
        this.note(String(err.message || err));
      }
    });
    parent.appendChild(btn);
    return btn;
  }
  row(parent) {
    const div = el("div", { class: "dev-row" });
    parent.appendChild(div);
    return div;
  }
  select(parent, options) {
    const sel = el("select");
    for (const [value, label] of options) sel.appendChild(el("option", { value }, label));
    parent.appendChild(sel);
    return sel;
  }
  note(text) {
    this.status.textContent = text;
  }

  build() {
    const head = el("div", { class: "dev-head" });
    head.appendChild(el("b", {}, "Developer"));
    this.status = el("span", { class: "dev-status" });
    head.appendChild(this.status);
    const fold = this.button(head, "–", () => {
      this.root.classList.toggle("folded");
      fold.textContent = this.root.classList.contains("folded") ? "+" : "–";
    });
    this.root.appendChild(head);
    this.body = el("div", { class: "dev-body" });
    this.root.appendChild(this.body);
    this.buildRun();
    this.buildSpawn();
    this.buildLook();
    this.buildView();
  }

  buildRun() {
    const box = this.section("Run", true);
    this.where = el("div", { class: "dev-where" });
    box.appendChild(this.where);
    let r = this.row(box);
    this.biomeSel = this.select(
      r,
      biomeList.map((b) => [b.id, b.name]),
    );
    this.localSel = this.select(
      r,
      Array.from({ length: WAVES_PER_BIOME }, (_, i) => [
        String(i + 1),
        i + 1 === WAVES_PER_BIOME ? "Guardian" : `Wave ${i + 1}`,
      ]),
    );
    this.button(r, "Go", () => this.jumpToBiome(this.biomeSel.value, +this.localSel.value));
    r = this.row(box);
    const waveIn = el("input", { type: "number", min: "1", max: String(RUN_WAVES + 30), value: "1" });
    r.appendChild(waveIn);
    this.button(r, "Go to wave", () => this.jumpToWave(+waveIn.value | 0));
    this.button(r, "Next wave", () => this.jumpToWave((this.world?.wave || 0) + 1));
    r = this.row(box);
    this.button(r, "Clear wave", () => this.clearWave());
    this.godBtn = this.button(r, "God mode", () => this.toggleGod());
    this.button(r, "Full heal", () => this.needWorld((w) => (w.player.hp = w.stats.maxHp)));
    r = this.row(box);
    this.button(r, "+500 shards", () => this.needWorld((w) => (w.shards += 500)));
    this.button(r, "Burst full", () => this.needWorld((w) => (w.player.fireBurst = 100)));
    this.button(r, "Guardian 50%", () => this.bossTo(0.5));
    this.button(r, "Guardian 10%", () => this.bossTo(0.1));
    r = this.row(box);
    r.appendChild(el("span", {}, "Speed"));
    for (const s of [0.25, 0.5, 1, 2])
      this.button(r, `${s}×`, () => {
        this.game.devSpeed = s;
        this.note(`Speed ${s}×`);
      });
  }

  buildSpawn() {
    const box = this.section("Spawn and grant");
    let r = this.row(box);
    const types = Object.keys(enemyDefs)
      .filter((id) => !enemyDefs[id].boss)
      .sort()
      .map((id) => [id, enemyDefs[id].name || id]);
    const enemySel = this.select(r, types);
    const elite = el("input", { type: "checkbox", title: "Elite" });
    r.appendChild(elite);
    r.appendChild(el("span", {}, "elite"));
    this.button(r, "Spawn", () =>
      this.needWorld((w) => {
        if (w.state !== "fight") throw new Error("Spawning works during a fight");
        queueEnemySpawn(w, enemySel.value, { elite: elite.checked });
      }),
    );
    r = this.row(box);
    const ups = upgradeList.map((u) => [u.id, `${u.name} (${u.rarity})`]);
    const upSel = this.select(r, ups);
    this.button(r, "Grant", () =>
      this.needWorld((w) => {
        const id = upSel.value;
        w.up[id] = (w.up[id] || 0) + 1;
        w.recomputeStats();
        this.note(`Granted ${upgradesById[id].name}`);
      }),
    );
    this.extraGrant = r;
    r = this.row(box);
    const keepSel = this.select(
      r,
      KEEPSAKE_IDS.map((id) => [id, KEEPSAKES[id].name]),
    );
    this.button(r, "Give keepsake", () =>
      this.needWorld((w) => {
        if (!w.addKeepsake(keepSel.value)) throw new Error("Already carried");
        this.note(`Gave ${KEEPSAKES[keepSel.value].name}`);
      }),
    );
    r = this.row(box);
    const stopSel = this.select(
      r,
      Object.keys(STOP_KINDS)
        .filter((id) => STOP_KINDS[id].fight && id !== "guardian")
        .map((id) => [id, STOP_KINDS[id].name]),
    );
    this.button(r, "Start fight here", () =>
      this.needWorld((w) => {
        w.stopKind = stopSel.value;
        this.jumpToWave(w.wave);
      }),
    );
    r = this.row(box);
    const kindSel = this.select(
      r,
      Object.keys(WAYSIDE_KINDS).map((id) => [id, WAYSIDE_KINDS[id].name]),
    );
    this.button(r, "Summon visitor", () =>
      this.needWorld((w) => {
        w.devVisitor = kindSel.value;
        this.note(`${WAYSIDE_KINDS[kindSel.value].name} waits after the next card pick`);
      }),
    );
  }

  buildLook() {
    const box = this.section("Tune the look");
    box.appendChild(el("div", { class: "dev-sub" }, "Changes the biome you are looking at, live."));
    this.lookInputs = [];
    for (const [path, label, min, max, step] of LOOK_KEYS) {
      const r = this.row(box);
      r.appendChild(el("label", {}, label));
      const input = el("input", { type: "range", min, max, step });
      const val = el("output");
      input.addEventListener("input", () => {
        const look = RL_BIOME_LOOK[this.biomeId()];
        setPath(look, path, +input.value);
        val.textContent = (+input.value).toFixed(2);
      });
      r.append(input, val);
      this.lookInputs.push({ path, input, val, kind: "num", table: "look" });
    }
    for (const [key, label] of LOOK_COLORS) {
      const r = this.row(box);
      r.appendChild(el("label", {}, label));
      const input = el("input", { type: "color" });
      input.addEventListener("input", () => {
        RL_BIOME_LOOK[this.biomeId()][key] = parseInt(input.value.slice(1), 16);
      });
      r.appendChild(input);
      this.lookInputs.push({ path: key, input, kind: "color", table: "look" });
    }
    for (const [key, label, min, max, step] of GRADE_KEYS) {
      const r = this.row(box);
      r.appendChild(el("label", {}, label));
      const input = el("input", { type: "range", min, max, step });
      const val = el("output");
      input.addEventListener("input", () => {
        const grade = BIOME_GRADE[this.biomeId()];
        if (grade) grade[key] = +input.value;
        val.textContent = (+input.value).toFixed(2);
      });
      r.append(input, val);
      this.lookInputs.push({ path: key, input, val, kind: "num", table: "grade" });
    }
    const r = this.row(box);
    this.button(r, "Copy changes", () => this.copyChanges());
    this.button(r, "Reset biome", () => this.resetBiome());
    this.out = el("textarea", { rows: "4", readonly: "", class: "dev-out", hidden: "" });
    box.appendChild(this.out);
    box.addEventListener("toggle", () => this.syncLook(true));
  }

  buildView() {
    const box = this.section("View");
    const r = this.row(box);
    this.button(r, "Hide HUD", () => {
      document.body.classList.toggle("dev-no-hud");
    });
    this.button(r, "Performance overlay", () => {
      const perf = document.getElementById("performanceOverlay");
      if (perf) perf.hidden = !perf.hidden;
    });
  }

  biomeId() {
    return this.world?.biomeFor(this.world.wave).id || this.renderer?.biome?.id || biomeList[0].id;
  }

  syncLook(force = false) {
    const id = this.biomeId();
    if (!force && id === this.lookBiome) return;
    this.lookBiome = id;
    for (const item of this.lookInputs) {
      const src = item.table === "look" ? RL_BIOME_LOOK[id] : BIOME_GRADE[id];
      if (!src) continue;
      const v = getPath(src, item.path);
      if (item.kind === "color") item.input.value = hex(v);
      else {
        item.input.value = v;
        if (item.val) item.val.textContent = (+v).toFixed(2);
      }
    }
  }

  copyChanges() {
    const lines = [];
    for (const id of Object.keys(RL_BIOME_LOOK)) {
      const now = RL_BIOME_LOOK[id],
        was = this.original.look[id];
      const diff = {};
      for (const [path] of LOOK_KEYS) {
        if (getPath(now, path) !== getPath(was, path)) diff[path] = +(+getPath(now, path)).toFixed(3);
      }
      for (const [key] of LOOK_COLORS) if (now[key] !== was[key]) diff[key] = hex(now[key]).replace("#", "0x");
      if (Object.keys(diff).length) lines.push(`palette.js ${id}: ${JSON.stringify(diff)}`);
    }
    for (const id of Object.keys(BIOME_GRADE)) {
      const now = BIOME_GRADE[id],
        was = this.original.grade[id];
      const diff = {};
      for (const [key] of GRADE_KEYS) if (now[key] !== was[key]) diff[key] = now[key];
      if (Object.keys(diff).length) lines.push(`screen-grade.js ${id}: ${JSON.stringify(diff)}`);
    }
    const text = lines.length ? lines.join("\n") : "No changes yet.";
    this.out.hidden = false;
    this.out.value = text;
    navigator.clipboard?.writeText(text).then(
      () => this.note("Copied"),
      () => this.note("Select the text to copy"),
    );
  }

  resetBiome() {
    const id = this.biomeId();
    Object.assign(RL_BIOME_LOOK[id], structuredClone(this.original.look[id]));
    if (BIOME_GRADE[id]) Object.assign(BIOME_GRADE[id], structuredClone(this.original.grade[id]));
    this.syncLook(true);
  }

  needWorld(fn) {
    const w = this.world;
    if (!w || this.game.mode !== "game") {
      this.note("Start a run first");
      return;
    }
    fn(w);
  }

  // Starts a wave directly, closing any craft choice or interlude in the way
  jumpToWave(wave) {
    this.needWorld((w) => {
      const target = Math.max(1, Math.min(RUN_WAVES + 30, wave | 0));
      if (target > RUN_WAVES) w.endless = true;
      this.game.devCloseOverlays?.();
      w.nextLayout = null;
      w.offer = null;
      w.startWave(target);
      this.sound?.setMusic("fight", w.biomeFor(target).id);
      this.note(`Wave ${target}`);
    });
  }
  jumpToBiome(biomeId, local) {
    this.needWorld((w) => {
      const cycle = w.route.indexOf(biomeId);
      if (cycle < 0) throw new Error("Biome not on this route");
      this.jumpToWave(cycle * WAVES_PER_BIOME + local);
    });
  }
  clearWave() {
    this.needWorld((w) => {
      w.plan = [];
      w.planIdx = 0;
      w.bossPending = null;
      w.championPending = null;
      w.markers = [];
      for (const e of w.enemies) if (!e.dead) w.killEnemy(e);
      w.waveT = Math.max(w.waveT, 2);
    });
  }
  toggleGod() {
    this.needWorld((w) => {
      w.god = !w.god;
      this.godBtn.classList.toggle("on", w.god);
      this.note(w.god ? "God mode on" : "God mode off");
    });
  }
  bossTo(fraction) {
    this.needWorld((w) => {
      if (!w.boss || w.boss.dead) throw new Error("No Guardian in this wave");
      w.boss.hp = Math.max(1, w.boss.maxHp * fraction);
    });
  }

  refresh() {
    const w = this.world;
    if (w && this.game.mode === "game") {
      const b = w.biomeFor(w.wave);
      this.where.textContent = `${b.name} · wave ${w.wave} · ${w.state} · ${w.enemies.length} foes · ${Math.round(
        w.player.hp,
      )} HP${w.god ? " · god" : ""}`;
      this.godBtn.classList.toggle("on", !!w.god);
    } else this.where.textContent = "In the menus: start a run to use the run tools.";
    this.syncLook();
  }
}
