import { Node, Material, MeshNode, mergeStaticNodes } from "../engine/scene.js";
import { Color, Vec2 } from "../engine/math.js";
import { GEO_CACHE } from "./arena-kit.js";
import { GLAZES } from "./palette.js";
import { createGroundOcclusion } from "./ground-occlusion.js";
import { plane } from "../engine/geometry.js";
import { createSkyBackdrop } from "./arena-backdrop.js";
import { buildCover } from "./arena-cover.js";
import { makeRng, hashString } from "../core/util.js";
import { buildEdgeDressing, buildMenuPlinth } from "./arena-dressing.js";
import { getExteriorTemplate, cloneExteriorNode } from "./arena-exterior.js";
import { createAurora, createLightShafts } from "./arena-atmosphere.js";

const CAMP_ROOM = 11; // how far from the middle Lantern Camp reaches (render/camp-view.js)

export class ArenaView {
  constructor(scene, engine = null) {
    this.scene = scene;
    this.engine = engine;
    this.group = new Node();
    this.group.matrixAutoUpdate = false;
    scene.add(this.group);
    this.uniforms = {
      uTerrainReady: { value: 0 },
      uOcclusion: { value: null },
      uGrid: { value: new Color() },
      uGlaze: { value: new Color() },
      uAccent: { value: new Color() },
      uHalf: { value: new Vec2(18, 18) },
      uTime: { value: 0 },
      uPulse: { value: 0 },
      uStyle: { value: 5 },
      uDark: { value: 0 },
      uBreeze: { value: 0 },
    };
    this.floorMat = new Material({
      shader: "floor",
      uniforms: this.uniforms,
      fog: true,
    });
    this.biomeId = null;
    this.layKey = null;
    this.groundOcclusion = null;
    this.rlAnim = [];
    this.rise = 1;
    this._obsFrozen = false;
  }

  prefetch(biome, layout) {
    if (layout.key !== this.layKey && layout.key !== this.prepared?.key) {
      this.discardPrepared();
      this.prepared = this.prepare(biome, layout, false);
    }
  }

  discardPrepared() {
    if (!this.prepared) return;
    this.releaseGroup(this.prepared.group);
    this.prepared.groundOcclusion.dispose();
    this.prepared = null;
  }

  releaseGroup(group) {
    group.traverse((obj) => {
      if (obj.isInstancedMesh) obj.dispose();
      if (obj.geometry) obj.geometry.dispose();
    });
    group.clear();
  }

  dispose() {
    this.discardPrepared();
    this.releaseGroup(this.group);
    this.scene.remove(this.group);
    this.groundOcclusion?.dispose();
    if (this.engine?.textures.occlusion === this.groundOcclusion) this.engine.textures.occlusion = null;
    this.groundOcclusion = null;
    this.layKey = null;
  }

  build(biome, layout, animate = false, isMenu = false) {
    layout = layout || {
      key: isMenu ? `${biome.id}:menu` : `${biome.id}:classic`,
      W: biome.W,
      H: biome.H,
      // the menu's camp stands in the middle of the land: no cover grows through it
      obs: isMenu ? biome.obstacles.filter((ob) => Math.hypot(ob.x, ob.y) > CAMP_ROOM) : biome.obstacles,
      deco: 0,
    };
    if (this.layKey === layout.key) return;
    const first = this.layKey == null;

    this.releaseGroup(this.group);
    if (GEO_CACHE.size > 2048) {
      for (const geo of GEO_CACHE.values()) geo.releaseGpu();
      GEO_CACHE.clear();
    }

    if (this.prepared?.key !== layout.key) this.discardPrepared();
    const next = this.prepared ?? this.prepare(biome, layout, isMenu);
    this.prepared = null;
    this.layKey = layout.key;
    this.biomeId = biome.id;
    this.obsGroup = next.obsGroup;
    this.sceneryGroup = next.sceneryGroup;
    this.rlAnim = next.rlAnim;
    this.lampLens = next.lampLens;
    this.glowSpots = next.glowSpots || [];
    this.group.add(...next.group.children);

    const look = GLAZES[biome.id] || GLAZES.blossomMeadow;
    this.uniforms.uGrid.value.setHex(look.trim);
    this.uniforms.uGlaze.value.setHex(look.base);
    this.uniforms.uAccent.value.setHex(look.accent);
    this.uniforms.uHalf.value.set(layout.W, layout.H);
    this.uniforms.uStyle.value = look.style;

    this.groundOcclusion?.dispose();
    this.groundOcclusion = next.groundOcclusion;
    this.uniforms.uOcclusion.value = this.groundOcclusion;
    if (this.engine) this.engine.textures.occlusion = this.groundOcclusion;

    this.rise = animate && !first ? 0 : 1;
    this.obsGroup.position.y = this.rise < 1 ? -2.4 : 0;
    this._obsFrozen = false;
    if (this.rise >= 1) this._freezeCoverStatic();
  }

  prepare(biome, layout, isMenu) {
    // Build the next layout off the scene. Its meshes and texture upload when it becomes visible.
    const group = new Node();
    const obsGroup = new Node();
    const sceneryGroup = new Node();
    sceneryGroup.matrixAutoUpdate = false;
    const rlAnim = [];
    const groundOcclusion = createGroundOcclusion(layout.W, layout.H, layout.obs);

    // Stylized painterly arena & exterior world plane (160x160 covers all corner vistas cleanly)
    const floorGeo = plane(160, 160, 1, 1).rotateX(-Math.PI / 2);
    const floor = new MeshNode(floorGeo, this.floorMat);
    floor.receiveShadow = true;
    floor.renderOrder = 2;
    floor.frustumCulled = false;
    group.add(floor);
    floor.freezeStatic();

    // Lightweight distant sky & horizon gradient ring strictly outside the playable arena
    group.add(createSkyBackdrop(biome.id, layout.W, layout.H), obsGroup, sceneryGroup);
    buildCover({ obsGroup, rlAnim }, biome.id, layout.obs, makeRng(hashString(layout.key + ":cover")));
    const glowSpots = collectGlowSpots(obsGroup);

    const edgeGroup = new Node();
    const edgeView = { sceneryGroup: edgeGroup, rlAnim };
    buildEdgeDressing(
      edgeView,
      biome,
      layout.W,
      layout.H,
      layout.obs,
      makeRng(hashString(layout.key + ":edge")),
      layout,
    );
    if (isMenu) buildMenuPlinth(edgeView, biome);
    for (const spot of collectGlowSpots(edgeGroup, 0.05)) glowSpots.push({ ...spot, small: true });
    mergeStaticNodes(edgeGroup, new Set());
    edgeGroup.freezeStatic();
    sceneryGroup.add(edgeGroup);

    const extTpl = getExteriorTemplate(biome, layout.W, layout.H);
    const nodeMap = new Map();
    const extInstance = cloneExteriorNode(extTpl.root, nodeMap);
    extInstance.matrixAutoUpdate = false;
    sceneryGroup.add(extInstance);
    const movingParents = new Set();
    for (const a of extTpl.anims) {
      const mapped = nodeMap.get(a.o);
      if (!mapped) continue;
      rlAnim.push({ ...a, o: mapped });
      for (let parent = mapped.parent; parent && parent !== extInstance; parent = parent.parent)
        movingParents.add(parent);
    }

    if (biome.id === "snowRidge") {
      const aurora = createAurora(layout.W, layout.H);
      group.add(aurora);
    }
    group.add(createLightShafts(biome.id, layout.W, layout.H));

    const keep = new Set(rlAnim.map((a) => a.o));
    if (extTpl.lampLens) keep.add(extTpl.lampLens);
    mergeStaticNodes(obsGroup, keep);

    extInstance.updateWorldMatrix(true);
    const freezeExterior = (node) => {
      if (keep.has(node)) return;
      if (movingParents.has(node)) {
        node.matrixAutoUpdate = false;
        for (const child of node.children) freezeExterior(child);
      } else {
        node.freezeStatic();
      }
    };
    for (const child of extInstance.children) freezeExterior(child);

    return {
      key: layout.key,
      group,
      obsGroup,
      sceneryGroup,
      rlAnim,
      lampLens: extTpl.lampLens,
      groundOcclusion,
      glowSpots,
    };
  }

  _freezeCoverStatic() {
    if (!this.obsGroup || this._obsFrozen) return;
    const keep = new Set(this.rlAnim.map((a) => a.o));
    // Keep the final rise transform on the cover root so its frozen children stay cached.
    this.obsGroup.markMatrixDirty();
    this.obsGroup.updateWorldMatrix(true);
    this.obsGroup.matrixAutoUpdate = false;
    for (const child of this.obsGroup.children) {
      if (!keep.has(child)) child.freezeStatic();
    }
    this._obsFrozen = true;
  }

  update(dt, px, pz, wavePulse) {
    if (this.obsGroup && this.rise < 1) {
      this.rise = Math.min(1, this.rise + dt / 0.65);
      const ease = 1 - Math.pow(1 - this.rise, 3);
      this.obsGroup.position.y = -2.4 * (1 - ease);
      if (this.rise >= 1) this._freezeCoverStatic();
    }
    this.uniforms.uTime.value += dt;
    this.uniforms.uPulse.value = wavePulse;
    const time = this.uniforms.uTime.value;
    if (this.biomeId === "blossomMeadow" && this.lampLens) {
      const dark = this.uniforms.uDark.value || 0;
      this.lampLens.emissiveIntensity = (1.08 + 0.14 * Math.cos(time * 0.9)) * (1 + dark * 0.28);
    }
    for (const anim of this.rlAnim) {
      const obj = anim.o;
      if (anim.k === "spin" || anim.k === "spinbob") obj.rotation.y += dt * anim.s;
      if (anim.k === "bob" || anim.k === "spinbob") {
        const wave = Math.sin(time * (anim.s || 1) + anim.ph);
        obj.position.y = anim.b + wave * (anim.a || 0.14);
        if (anim.tilt) obj.rotation.x = Math.cos(time * (anim.s || 1) * 0.8 + anim.ph) * anim.tilt;
      } else if (anim.k === "swing") {
        obj.rotation.z = Math.sin(time * (anim.s || 1.15) + (anim.ph || 0)) * (anim.a || 0.24);
      } else if (anim.k === "flicker") {
        const f =
          Math.sin(time * (anim.s || 6.5) + (anim.ph || 0)) * 0.6 +
          Math.sin(time * ((anim.s || 6.5) * 1.73) + (anim.ph || 0)) * 0.4;
        const a = anim.a || 0.14;
        obj.scale.set(1 + f * a * 0.5, 1 + f * a, 1 - f * a * 0.45);
        obj.rotation.y = f * 0.24;
      } else if (anim.k === "pour") {
        const p = Math.sin(time * (anim.s || 4.5) + (anim.ph || 0));
        const a = Math.min(0.045, (anim.a || 0.14) * 0.32);
        obj.scale.set(1 + p * a, 1 + p * a * 1.4, 1 - p * a * 0.65);
      } else if (anim.k === "sway") {
        const s = anim.s || 1.7;
        const a = anim.a || 0.085;
        obj.rotation.z = Math.sin(time * s + (anim.ph || 0)) * a;
        obj.rotation.x = Math.cos(time * s * 0.78 + (anim.ph || 0)) * a * 0.7;
      } else if (anim.k === "wheel") {
        obj.rotation.z -= dt * (anim.s || 0.5);
      }
    }
  }
}

// One floor light pool per glowing cover prop: the brightest glow part within a metre stands for its prop.
function collectGlowSpots(obsGroup, minY = 0.3) {
  const spots = [];
  for (const child of obsGroup.children) {
    const hex = child.material?.glowHex;
    // Floor inlays already glow on the floor itself; only raised lights pool light below them.
    if (hex == null || child.position.y < minY) continue;
    const { x, y, z } = child.position;
    const near = spots.find((s) => Math.hypot(s.x - x, s.z - z) < 1.0);
    if (near) {
      near.y = Math.max(near.y, y);
      continue;
    }
    spots.push({ x, y, z, hex, ph: (x * 1.7 + z * 2.3) % 6.283 });
  }
  return spots;
}

export { RL_BIOME_LOOK, RL_BIOME_TINT } from "./arena-kit.js";
export { createAurora, rlAmbient, rlSkinParticles } from "./arena-atmosphere.js";
