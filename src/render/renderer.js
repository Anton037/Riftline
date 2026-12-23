// Coordinates arena and actor views and submits each frame to WebGL.
import { Color, Camera, Vec3, Euler, Quat, Mat4 } from "../engine/math.js";
import { Texture2D, Scene, GpuParticleRing, GpuDebrisRing, InstancePool } from "../engine/scene.js";
import { logError } from "../core/error-log.js";
import { warnColor } from "./scene-colors.js";
import { WebGL2Engine } from "../engine/webgl2.js";
import { RL_BIOME_LOOK, ArenaView, rlSkinParticles, rlAmbient } from "./arena-view.js";
import { plane } from "../engine/geometry.js";
import { debrisGeometry, buildPlayerModel } from "./models.js";
import { worldMaterial } from "./materials.js";
import { SmokeView } from "./smoke-view.js";
import { AbilityEffectsView } from "./ability-effects-view.js";
import { WeaponEffectsView } from "./weapon-effects-view.js";
import { ActorEffectsView } from "./actor-effects-view.js";
import { BossCardView } from "./boss-cards-view.js";
import { HazardView } from "./hazards-view.js";
import { AmbientLifeView } from "./ambient-life-view.js";
import { WaysideView } from "./wayside-view.js";
import { CampView } from "./camp-view.js";
import { MenuCamera } from "./menu-camera.js";
import { AttackView } from "./attacks-view.js";
import { _addPool, _addCompactPool, _initPools, _initHeroLocator } from "./kit-pools.js";
import { camDistance, updateCamera, project, groundAt, resetCamera, focusOn } from "./camera-rig.js";
import { TAU, clamp, dampFactor } from "../core/util.js";
import { addShockwave, createGrade, updateGrade } from "./screen-grade.js";
import { updateBossArena } from "./boss-arena.js";
import { weaponDefs } from "../data/weapons.js";
import {
  emit,
  burst,
  line,
  ring,
  addShake,
  flash,
  addScorch,
  debrisBurst,
  drawDebris,
  drawParticles,
  drawTransient,
  clearTransient,
} from "./transient-view.js";
import { updateLights } from "./lighting.js";
import { consume } from "./combat-events.js";
import { biomeList } from "../data/biomes.js";
import { CLOUD_LIGHT, IMMERSION_OFF_AT } from "../data/atmosphere.js";
import { drawMenuPlayer, drawWorld, aimLine, chargeLine } from "./actors-view.js";
import { drawBoss } from "./boss-view.js";

function loadImageTexture(url, onReady, maxMipLevel) {
  const tex = new Texture2D({ wrap: "repeat", filter: "linear", flipY: false, maxMipLevel });
  if (typeof Image === "undefined") return tex;
  let attempts = 0;
  const load = () => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      tex.setImage(img);
      if (onReady) onReady(tex);
    };
    img.onerror = () => {
      if (attempts < 2) {
        attempts++;
        setTimeout(load, attempts === 1 ? 150 : 400);
        return;
      }
      // Leave tex.ready = false so shaders fall back to procedural shading instead of sampling an empty 0x0 texture
      logError("texture", `Could not load ${url}`);
    };
    img.src = url;
  };
  load();
  return tex;
}

const Renderer = class {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.dprCap = Math.max(1, opts.dpr ?? 2.75);
    this.maxParticles = 1400;
    this.numbers = true;
    this.motion = 1;
    this.time = 0;
    this.worldT = 0;
    this.zoom = 1;
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.camX = 0;
    this.camZ = 0;
    this.camLookX = 0;
    this.camLookZ = 0;
    this._ctxZoom = 1;
    this._zoomPunch = 0;
    this.camContextZoom = 1;
    this._flashCursor = 0;
    this.rlDarkK = 0;
    this.camInit = false;
    this.menuCamera = new MenuCamera();
    this.shake = 0;
    this.kick = 0;
    this.kickA = 0;
    this.wavePulse = 0;
    this.flashT = 0;
    this.grade = createGrade();
    this.focus = null;
    this.focusK = 0;
    this.mapChanged = false;
    this.warnColor = warnColor;
    this.finishAtlasReady = false;
    this.B = { rx: 1, ry: 0, rz: 0, ux: 0, uy: 1, uz: 0, fx: 0, fy: 0, fz: 1 };

    // No explicit shadowSize - the engine's own default gives coarse-pointer devices
    // (phones/tablets) a 1024 shadow map and fine-pointer desktops 2048. The old forced 2048 had
    // every phone re-render the whole scene into an oversized depth target on top of the main pass.
    this.engine = new WebGL2Engine(canvas, { post: true });
    // Link every shader program now, while the loading screen is up (see warmupPrograms).
    // Floor styles come from the biome GLAZES; hazard surfaces are the kinds HazardView.surf builds.
    this.engine.warmupPrograms([
      "shadow",
      "shadow_inst",
      "shadow_compact",
      "shadow_debris",
      "stylized",
      "stylized_inst",
      "stylized_compact",
      "emissive",
      "emissive_inst",
      "emissive_compact",
      ...Object.values(RL_BIOME_LOOK).map((look) => `floor_${look.style}`),
      "aurora",
      "lightShaft",
      "aegis",
      "flame_inst",
      "abilityWave_inst",
      "abilityField_inst",
      "abilityCore_inst",
      "zoneTelegraph_inst",
      "floorMark_inst",
      "smoke_inst",
      "gpuParticle",
      "gpuDebris",
      "wakeDecay",
      "wakeStamp",
      "bloomPrefilter",
      "bloomKawase",
      "postComposite",
      ...["dust", "molten", "pyro", "ice", "acid", "portal"].map((kind) => `hazard_${kind}_inst`),
    ]);
    // Alias for diagnostics, browser tests and verification tools
    this.renderer = this.engine;
    this.scene = new Scene();
    // The scene origin is fixed. Its children track their own motion.
    this.scene.matrixAutoUpdate = false;
    this.camera = new Camera(44, 1, 0.5, 190);
    this.arena = new ArenaView(this.scene, this.engine);

    // Load stylized painterly atlases asynchronously
    this.engine.textures.terrain = loadImageTexture(
      "textures/terrain-atlas.webp",
      () => {
        this.arena.uniforms.uTerrainReady.value = 1;
      },
      5,
    );
    this.engine.textures.surface = loadImageTexture(
      "textures/surface-atlas.webp",
      () => {
        this.finishAtlasReady = true;
      },
      4,
    );
    this.engine.textures.vfx = loadImageTexture("textures/vfx-atlas.webp");

    this.nums = [];
    this.flashes = [];
    this.lines = [];
    this.rings = [];
    this.corpses = [];
    this.biome = null;
    this.player = null;
    this.playerWeapon = null;
    this.bossView = null;

    // Stateless GPU Ring-Buffer Particle & Ballistic Debris Systems (0.0 ms CPU per-frame stepping)
    this.P = new GpuParticleRing(
      plane(1, 1, 1, 1),
      2048,
      () => this.time,
      (clearT) => {
        this.scene.particleClearTime = clearT;
      },
    );
    this.scene.add(this.P.mesh);

    this.D = new GpuDebrisRing(debrisGeometry(), worldMaterial({ surface: "stone", color: 0xffffff }), 320);
    this.scene.add(this.D.mesh);

    // Scratch math objects
    this._v = new Vec3();
    this._rayO = new Vec3();
    this._rayD = new Vec3();
    this._ground = { x: 0, y: 0 };
    this._e = new Euler();
    this._q = new Quat();
    this._m = new Mat4();
    this._p = new Vec3();
    this._s = new Vec3();
    this._dk = new Color();
    this._debrisTint = new Color();
    this._flashSort = [];
    this._muzzleCol = new Color(0x62f2e8);
    this._heroLanternCol = new Color(0xffc96e);

    // Core shared instanced pools
    this._initPools();

    // Specialized view subsystems
    this.smokeView = new SmokeView(this, InstancePool);
    this.abilityView = new AbilityEffectsView(this, InstancePool);
    this.weaponView = new WeaponEffectsView(this, InstancePool);
    this.actorView = new ActorEffectsView(this);
    this.bossCardView = new BossCardView(this, InstancePool);
    this.hazardView = new HazardView(this, InstancePool);
    this.lifeView = new AmbientLifeView(this, InstancePool);
    this.waysideView = new WaysideView(this, InstancePool);
    this.campView = new CampView(this, InstancePool);
    this.attackView = new AttackView(this, InstancePool);

    this._needsResize = true;
    this.resize();
  }
  _addPool(geo, mat, max, order = 1, opts = {}) {
    return _addPool(this, geo, mat, max, order, opts);
  }

  _addCompactPool(geo, mat, max, order = 1) {
    return _addCompactPool(this, geo, mat, max, order);
  }

  _initPools() {
    return _initPools(this);
  }

  _initHeroLocator() {
    return _initHeroLocator(this);
  }

  allPools() {
    return this._stablePools;
  }

  markResize() {
    this._needsResize = true;
    this._canvasRect = null;
  }

  resize() {
    this._needsResize = false;
    this._canvasRect = null;
    const w = this.canvas.clientWidth || window.innerWidth || 800;
    const h = this.canvas.clientHeight || window.innerHeight || 600;
    const mobile = this.engine.isMobile;
    const highRefreshMobile = mobile && this._highRefresh;
    const maxDpr = Math.min(this.dprCap, highRefreshMobile ? 2.25 : 2.75);
    const pixelBudget = highRefreshMobile ? 2_000_000 : mobile ? 3_200_000 : 5_200_000;
    const budgetDpr = Math.max(1, Math.sqrt(pixelBudget / (w * h)));
    // A small supersample on standard-density monitors keeps fine model edges and ground inlays readable.
    const nativeDpr = Math.max(mobile ? 1 : 1.15, window.devicePixelRatio || 1);
    const dpr = Math.floor(Math.min(maxDpr, budgetDpr, nativeDpr) * 100 + 1e-6) / 100;
    // The phone's scene keeps to about two pixels per CSS pixel, with four samples each (post-pipeline.js)
    const sceneScale = mobile ? Math.min(1, (highRefreshMobile ? 1.7 : 2.1) / dpr) : 1;
    if (w === this.w && h === this.h && dpr === this.dpr && sceneScale === this.engine.sceneScale) return;
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.engine.sceneScale = sceneScale;
    this.engine.setPixelRatio(dpr);
    this.engine.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    return true;
  }
  camDistance() {
    return camDistance(this);
  }

  setBiome(biome, layout) {
    const prevBiomeId = this.biome?.id || null;
    const targetKey = layout ? layout.key : `${biome.id}:menu`;
    const changed = !this.biome || this.biome.id !== biome.id || this.arena.layKey !== targetKey;
    this.biome = biome;
    if (changed) {
      this.arena.build(biome, layout, !!layout, !layout);
      this.engine.clearWake();
      this.attackView.clear();
      if (layout) {
        this.mapChanged = true;
        if (prevBiomeId && prevBiomeId !== biome.id) {
          this.biomeFadeT = 0.45;
        }
        // Rising dust puffs around newly emerged wave cover blocks
        const dustHex =
          biome.id === "snowRidge"
            ? 0xdceeff
            : biome.id === "mossBog"
              ? 0x6ba87c
              : biome.id === "sunDunes"
                ? 0xe8c998
                : biome.id === "emberHill"
                  ? 0x7a5c52
                  : 0xb8a894;
        for (let i = 0; i < Math.min(10, (layout.obs || []).length); i++) {
          const ob = layout.obs[i];
          this.smokeView?.emit(ob.x, 0.35, ob.y, Math.min(1.6, (ob.w || ob.r || 1) * 0.72), dustHex, 0.55);
        }
      }
    }
    const look = RL_BIOME_LOOK[biome.id] || RL_BIOME_LOOK.blossomMeadow;
    const s = this.scene;
    s.wakeHalf.x = (layout ? layout.W : 20) + 2;
    s.wakeHalf.y = (layout ? layout.H : 15) + 2;
    s.biomeIndex = look.style;
    const cloud = CLOUD_LIGHT[biome.id];
    s.cloud ||= new Float32Array(4);
    s.cloud[0] = cloud && (this.engine.powerLevel || 0) < IMMERSION_OFF_AT.cloud ? cloud.strength : 0;
    s.cloud[1] = cloud ? cloud.scale : 0.05;
    s.cloud[2] = cloud ? cloud.wind[0] : 0;
    s.cloud[3] = cloud ? cloud.wind[1] : 0;
    s.sunDir.set(look.sunDir[0], look.sunDir[1], look.sunDir[2]).normalize();
    s.fillDir.set(look.fillDir[0], look.fillDir[1], look.fillDir[2]).normalize();
    s.clearColor.setHex(look.fogColor);
    s.fogColor.setHex(look.fogColor);
    s.sunColor.setHex(look.sun);
    s.sunIntensity = look.sunI;
    s.hemiSky.setHex(look.skyFill);
    s.hemiGround.setHex(look.groundFill);
    s.hemiIntensity = look.hemi;
    s.fillColor.setHex(look.fill[0]);
    s.fillIntensity = look.fill[1];
    s.shadowTint.setHex(look.shadowTint);
    s.rimColor.setHex(look.rimColor);
    s.bloomStrength = look.bloom;
    this.engine.setClearColor(s.clearColor, 1);

    const dist = this.camDistance();
    s.fogNear = dist * look.fog[0];
    s.fogFar = dist * look.fog[1];

    const auroraK = this.rlAuroraK || 0;
    if (biome.id === "snowRidge") {
      const breath = 0.5 - 0.5 * Math.cos(((this.worldT || 0) / 20) * TAU);
      s.fogNear *= 1 - 0.1 * breath;
      s.fogFar *= 1 - 0.1 * breath;
      if (auroraK > 0) {
        s.bloomStrength = look.bloom + 0.08 * auroraK;
      }
    }
  }

  ensurePlayer(weapon, menu = false) {
    if (this.playerWeapon === weapon && this.player) return;
    const swapped = !!this.player && menu;
    if (this.player) {
      this.scene.remove(this.player.group);
      this.player.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
      });
    }
    this.player = buildPlayerModel(weapon, weaponDefs[weapon].color);
    if (swapped) this.player.inspectT = 0.55;
    this.playerWeapon = weapon;
    this.scene.add(this.player.group);
  }
  emit(x, y, z, vx, vy, vz, life, size, color, opts = {}) {
    return emit(this, x, y, z, vx, vy, vz, life, size, color, opts);
  }

  burst(x, z, y, count, speed, color, life = 0.5, size = 0.35, opts = {}) {
    return burst(this, x, z, y, count, speed, color, life, size, opts);
  }

  line(x1, z1, x2, z2, color, life, width = 0.12, y = 0.7, bend = 0) {
    return line(this, x1, z1, x2, z2, color, life, width, y, bend);
  }

  ring(x, z, r0, r1, color, life, y = 0.06) {
    return ring(this, x, z, r0, r1, color, life, y);
  }

  addShockwave(x, z, strength, radius, dur) {
    return addShockwave(this, x, z, strength, radius, dur);
  }
  addShake(amount) {
    return addShake(this, amount);
  }

  flash(x, z, radius, intensity, color, decay = 6, y = 1.1, muzzle = false) {
    return flash(this, x, z, radius, intensity, color, decay, y, muzzle);
  }

  addScorch(x, z, radius) {
    return addScorch(this, x, z, radius);
  }

  debrisBurst(x, z, y, count, color, size, speed) {
    return debrisBurst(this, x, z, y, count, color, size, speed);
  }

  updateLights(dt, world) {
    return updateLights(this, dt, world);
  }

  consume(events, world, opts) {
    return consume(this, events, world, opts);
  }

  updateCamera(dt, world, menu) {
    return updateCamera(this, dt, world, menu);
  }

  frame(dt, world, opts = {}) {
    if (this.disposed) return;
    this.abilityView.useWorld(opts.menu ? null : world);

    // Subtle cohesive dusk deepening during enraged Guardian crescendos so lanterns & glows pop
    const wantDark = !opts.menu && world?.boss && !world.boss.dead && world.boss.enraged ? 0.14 : 0;
    this.rlDarkK = clamp((this.rlDarkK || 0) + (wantDark - (this.rlDarkK || 0)) * dampFactor(2.2, dt || 0), 0, 0.25);
    this.scene.darkness = this.rlDarkK;
    this.arena.uniforms.uDark.value = this.rlDarkK;

    try {
      if (!opts.menu) rlSkinParticles(this, dt, world);
    } catch (err) {
      if (!this.rlSkinErr) {
        logError("skin", err);
        this.rlSkinErr = true;
      }
    }
    try {
      rlAmbient(this, dt, world, opts);
    } catch (err) {
      if (!this.rlAmbErr) {
        logError("ambient", err);
        this.rlAmbErr = true;
      }
    }

    this.time += dt;
    this.scene.time = this.time;
    if (this.w <= 1 || this._needsResize) this.resize();
    const menu = !world || opts.menu;
    this.worldT = menu ? this.time : world.time;

    if (menu) {
      this.setBiome(opts.biome || biomeList[0]);
      this.ensurePlayer(opts.weapon || "lanternGun", true);
    } else {
      this.setBiome(world.arena.biome, world.arena);
      this.ensurePlayer(world.weapon, false);
    }
    this.updateCamera(dt, world, menu ? opts.view || { id: "home" } : null);
    updateGrade(this, dt, world, menu);
    if (!menu) {
      try {
        updateBossArena(this, dt, world, menu);
      } catch (err) {
        if (!this.rlBossArenaErr) {
          logError("bossArena", err);
          this.rlBossArenaErr = true;
        }
      }
    }
    this.wavePulse = Math.max(0, (this.wavePulse || 0) - dt * 1.5);
    const px = menu ? 0 : world.player.x,
      pz = menu ? 0 : world.player.y;
    this.arena.update(dt, px, pz, this.wavePulse);

    const pools = this.allPools();
    for (const pool of pools) pool.begin();
    for (const pool of this.hazardView.list) pool.begin();
    for (const pool of this.attackView.list) pool.begin();
    for (const pool of this.weaponView.list) pool.begin();
    for (const pool of this.abilityView.list) pool.begin();
    for (const pool of this.bossCardView.list) pool.begin();
    for (const type in this.enemyPools) {
      this.enemyPools[type].body.begin();
      this.enemyPools[type].glow.begin();
    }
    for (const pool of this._attachPools) pool.begin();

    if (menu) {
      this.drawMenuPlayer(dt);
      // the Bestiary puts a creature on the plinth in the Keeper's place
      this.campView.specimen = opts.specimen || null;
      this.campView.view = opts.view?.id || "home";
      if (opts.camp) Object.assign(this.campView.state, opts.camp);
      if (this.campView.specimen) this.player.group.visible = false;
    } else {
      this.drawWorld(dt, world);
      this.abilityView.draw(dt, world);
    }
    try {
      this.campView.frame(dt, menu);
    } catch (err) {
      if (!this.rlCampErr) {
        logError("campView", err);
        this.rlCampErr = true;
      }
    }
    try {
      this.waysideView.frame(dt, menu ? null : world);
    } catch (err) {
      if (!this.rlWaysideErr) {
        logError("waysideView", err);
        this.rlWaysideErr = true;
      }
    }
    this.updateLights(dt, menu ? null : world);
    try {
      this.lifeView.frame(dt, menu ? null : world);
    } catch (err) {
      if (!this.rlLifeErr) {
        logError("ambientLife", err);
        this.rlLifeErr = true;
      }
    }
    this.drawDebris(dt);
    this.drawParticles(dt);
    this.drawTransient(dt);

    for (const pool of this.bossCardView.list) pool.end();
    for (const pool of this.attackView.list) pool.end();
    for (const pool of this.weaponView.list) pool.end();
    for (const pool of this.abilityView.list) pool.end();
    for (const pool of this.hazardView.list) pool.end();
    for (const pool of pools) pool.end();
    for (const type in this.enemyPools) {
      this.enemyPools[type].body.end();
      this.enemyPools[type].glow.end();
    }
    for (const pool of this._attachPools) pool.end();

    for (const num of this.nums) {
      num.life -= dt;
      num.y += dt * 1.6;
      if (num.vx) num.x += num.vx * dt;
    }
    if (this.nums.length) {
      let w = 0;
      for (let i = 0; i < this.nums.length; i++) if (this.nums[i].life > 0) this.nums[w++] = this.nums[i];
      this.nums.length = w;
    }
    this.flashT = Math.max(0, this.flashT - dt);
    this.engine.flash = this.flashT;
    if (opts.pacer) {
      const { last, limit, refreshMs } = opts.pacer;
      const targetMs = Math.max(1000 / limit, refreshMs);
      const highRefresh = this.engine.isMobile && targetMs < 11;
      if (highRefresh !== !!this._highRefresh) {
        this._highRefresh = highRefresh;
        this.resize();
      }
      this.engine.updateAdaptiveScale(last, targetMs);
    }
    this.renderer.render(this.scene, this.camera);
  }
  drawMenuPlayer(dt) {
    return drawMenuPlayer(this, dt);
  }

  drawWorld(dt, world) {
    return drawWorld(this, dt, world);
  }

  aimLine(world, x, z, angle, locked, k) {
    return aimLine(this, world, x, z, angle, locked, k);
  }

  chargeLine(x, z, angle, len, width, k) {
    return chargeLine(this, x, z, angle, len, width, k);
  }

  drawBoss(dt, world, boss) {
    return drawBoss(this, dt, world, boss);
  }

  drawDebris() {
    return drawDebris(this);
  }

  drawParticles() {
    return drawParticles(this);
  }

  drawTransient(dt) {
    return drawTransient(this, dt);
  }

  project(x, y, z, out) {
    return project(this, x, y, z, out);
  }

  groundAt(sx, sy, height) {
    return groundAt(this, sx, sy, height);
  }

  clearTransient() {
    return clearTransient(this);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.arena.dispose();
    this.engine.dispose();
    this.scene.clear();
    this.bossActor = null;
  }
  resetCamera() {
    return resetCamera(this);
  }

  focusOn(x, z) {
    return focusOn(this, x, z);
  }
};

export { Renderer };
