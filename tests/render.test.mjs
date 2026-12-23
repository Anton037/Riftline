// Renderer data/geometry contracts for the custom WebGL2 engine without GPU timing or screenshots.
import test from "node:test";
import assert from "node:assert/strict";
import { Box3, Camera, Vec3 } from "../src/engine/math.js";
import { box } from "../src/engine/geometry.js";
import { Material, MeshNode, Node, mergeStaticNodes } from "../src/engine/scene.js";
import { biomeList } from "../src/data/biomes.js";
import { biomeVariants } from "../src/data/enemies.js";
import { biomeAtmosphere, atmosphereDensity } from "../src/data/atmosphere.js";
globalThis.__RL_VERSION__ ??= "test";
globalThis.__RL_BUILD__ ??= "test";
const { camDistance, updateCamera } = await import("../src/render/camera-rig.js");

test("the combat camera follows movement and manual aim without pulled framing when auto-fire retargets", () => {
  const view = {
    w: 667,
    h: 375,
    zoom: 1,
    camera: new Camera(44, 667 / 375, 0.5, 190),
    camDistance: () => camDistance(view),
    _ctxZoom: 1,
    _zoomPunch: 0,
    camLookX: 0,
    camLookZ: 0,
    B: {},
    time: 0,
    shake: 0,
    kick: 0,
    kickA: 0,
  };
  const player = { x: 0, y: 0, vx: 0, vy: 0, firing: true, manual: false, aim: 0 };
  const world = { player, arena: { W: 15, H: 15 } };
  const frame = () => updateCamera(view, 1 / 60, world, null);
  frame();
  const origin = view.camera.position.clone();
  for (let i = 0; i < 24; i++) {
    player.aim = (i * Math.PI) / 4;
    frame();
  }
  assert.deepEqual(view.camera.position, origin);
  Object.assign(view, { motion: 0, kick: 0.5, shake: 0.5, _zoomPunch: -0.03 });
  frame();
  assert.deepEqual(view.camera.position, origin);
  view.motion = 1;
  player.manual = true;
  player.aim = 0;
  player.vx = 4;
  frame();
  assert.ok(view.camera.position.x > origin.x);
});

test("the combat camera frames the Keeper a little above centre and keeps the old framing at the walls", () => {
  const view = {
    w: 1280,
    h: 800,
    zoom: 1,
    camera: new Camera(44, 1280 / 800, 0.5, 190),
    camDistance: () => camDistance(view),
    _ctxZoom: 1,
    _zoomPunch: 0,
    camLookX: 0,
    camLookZ: 0,
    B: {},
    time: 0,
    shake: 0,
    kick: 0,
    kickA: 0,
  };
  const player = { x: 0, y: 0, vx: 0, vy: 0, manual: false, aim: 0 };
  const world = { player, arena: { W: 19, H: 19 } };
  const screenY = (z) => view.camera.projectNDC(0, 0.6, z, new Vec3()).y;
  const reach = (dir) => {
    let d = 0;
    while (d < 30 && Math.abs(screenY(player.y + dir * d)) < 1) d += 0.25;
    return d;
  };
  const settle = () => {
    view.camInit = false;
    updateCamera(view, 1 / 60, world, false, false);
    view.camera.updateMatrixWorld();
  };
  settle();
  assert.ok(screenY(0) > 0.1 && screenY(0) < 0.3, "the Keeper sits a little above the middle");
  assert.ok(reach(1) >= 8 && reach(-1) - reach(1) < 3.5, "the view reaches nearly as far south as north");
  player.y = 19 - 0.8;
  settle();
  assert.equal(view.camZ, 19 - 2.5, "the camera keeps its wall margin at the south edge");
  player.y = 0;
  world.boss = { dead: false };
  settle();
  assert.ok(screenY(0) > 0 && screenY(0) < 0.1, "a Guardian fight keeps the Keeper near the centre");
});

test("all six atmospheres are defined and yield to a busy combat pool", () => {
  assert.deepEqual(Object.keys(biomeAtmosphere).sort(), biomeList.map((b) => b.id).sort());
  for (const layers of Object.values(biomeAtmosphere)) {
    for (const layer of layers) {
      assert.ok(layer.rate > 0 && Number.isFinite(layer.rate));
      assert.ok(layer.life[0] > 0 && layer.life[1] >= layer.life[0]);
    }
  }
  assert.ok(atmosphereDensity(1400, 100) > atmosphereDensity(1400, 500));
  assert.equal(atmosphereDensity(1400, 1000), 0);
});

test("static batching preserves transformed bounds and moving/transparent meshes", () => {
  const group = new Node();
  const material = new Material({ shader: "stylized", surface: "stone" });
  for (let i = 0; i < 4; i++) {
    const mesh = new MeshNode(box(1, 2, 3), material);
    mesh.position.set(i * 3, i * 0.2, -i);
    mesh.rotation.y = i * 0.25;
    group.add(mesh);
  }
  const moving = group.children[0];
  const glass = new MeshNode(box(1, 1, 1), new Material({ shader: "stylized", transparent: true, opacity: 0.5 }));
  group.add(glass);
  const before = new Box3().setFromObject(group);
  mergeStaticNodes(group, new Set([moving]));
  const after = new Box3().setFromObject(group);
  assert.equal(group.children.length, 3);
  assert.equal(moving.parent, group);
  assert.equal(glass.parent, group);
  assert.ok(Math.hypot(before.min.x - after.min.x, before.min.y - after.min.y, before.min.z - after.min.z) < 1e-5);
  assert.ok(Math.hypot(before.max.x - after.max.x, before.max.y - after.max.y, before.max.z - after.max.z) < 1e-5);
});

test("all 31 enemy kits, 7 player weapon rigs and 6 bosses produce finite bounded geometry within mobile budgets", async () => {
  const { enemyGeometry, buildPlayerModel, buildBossModel, RL_MESH_TYPES } = await import("../src/render/models.js");
  const { enemyDefs, bossDefs } = await import("../src/data/enemies.js");
  const { weaponDefs } = await import("../src/data/weapons.js");
  assert.deepEqual([...RL_MESH_TYPES].sort(), Object.keys(enemyDefs).sort());
  const check = (geometry, label) => {
    assert.ok(geometry.positions.every(Number.isFinite), `${label}: non-finite positions`);
    const b = geometry.computeBounds();
    const sz = b.getSize(new Vec3());
    assert.ok(sz.length() > 0 && sz.length() < 30, `${label}: unreasonable bounds`);
  };
  for (const [type, def] of Object.entries(enemyDefs)) {
    const model = enemyGeometry(type, def.color);
    const triangles = model.body.triangleCount + model.glow.triangleCount;
    assert.ok(triangles <= 1800, `${type}: ${triangles} triangles exceeds the 1800-triangle GPU-First v2 kit budget`);
    assert.ok(
      (model.body.partMeta && model.body.partMeta.some((v, idx) => idx % 4 === 0 && v > 0)) ||
        (model.glow.partMeta && model.glow.partMeta.some((v, idx) => idx % 4 === 0 && v > 0)),
      `${type}: missing GPU sub-part animation metadata (aPartMeta)`,
    );
    check(model.body, `${type}:body`);
    check(model.glow, `${type}:glow`);
  }
  const models = [
    ...Object.entries(weaponDefs).map(([id, def]) => [id, buildPlayerModel(id, def.color)]),
    ...Object.entries(bossDefs).map(([id, def]) => [id, buildBossModel(id, def.color)]),
  ];
  for (const [id, model] of models) {
    let tris = 0;
    model.group.traverse((o) => {
      if (o.geometry) {
        check(o.geometry, id);
        tris += o.geometry.triangleCount;
      }
    });
    assert.ok(tris > 0 && tris <= 6500, `${id}: triangle count ${tris} out of budget`);
  }
});

test("Ember King's hammer drops after a trench wind-up and lowers during the rush", async () => {
  const { buildBossModel } = await import("../src/render/models.js");
  const model = buildBossModel("emberKing");
  const boss = { st: "barrage", t: 0.7, hp: 100, maxHp: 100 };
  model.updatePose(boss, 1, 0.25);
  assert.ok(model.pose.armR.rotation.z > 0.5);
  model.updatePose({ ...boss, t: 0.9 }, 1.2, 0.25);
  assert.ok(model.pose.armR.rotation.z < 0);
  model.updatePose({ ...boss, st: "charge", t2: 1, sub: 0 }, 1.5, 0.25);
  assert.ok(model.pose.armR.rotation.z > 0.5);
  model.updatePose({ ...boss, st: "charge", t2: 1, sub: 1, charging: true }, 1.8, 0.25);
  assert.ok(model.pose.armR.rotation.z < 0);
});

test("every weapon stays attached and aims horizontally through turns, banking and recoil", async () => {
  const { buildPlayerModel } = await import("../src/render/models.js");
  const { weaponDefs } = await import("../src/data/weapons.js");
  const a = new Vec3();
  const b = new Vec3();
  for (const [weapon, def] of Object.entries(weaponDefs)) {
    const model = buildPlayerModel(weapon, def.color);
    let gunMeshes = 0;
    model.gun.traverse((o) => {
      if (o.geometry) gunMeshes++;
    });
    assert.ok(gunMeshes > 0, `${weapon}: independent weapon geometry missing`);
    for (let facing = 0; facing < 8; facing++) {
      for (let aim = 0; aim < 8; aim++) {
        for (const pose of [0, 1, 2]) {
          model.base.rotation.set(pose === 0 ? 0 : 0.35, (-facing * Math.PI) / 4, pose === 2 ? -0.22 : 0, "YZX");
          model.group.position.set(3, model.setWalk(facing * 0.8, pose === 0 ? 0 : 1, pose === 2 ? 1 : 0, 5), -4);
          model.recoil = 0.07;
          const aimRad = (aim * Math.PI) / 4;
          model.aimAt(aimRad);
          model.group.updateWorldMatrix(true);
          model.weaponMount.getWorldPosition(a);
          model.weaponBearing.getWorldPosition(b);
          assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-6, `${weapon}: bearing separated`);
          const e = model.weaponBearing.worldMatrix.elements;
          const dx = e[0],
            dy = e[1],
            dz = e[2];
          assert.ok(
            Math.hypot(dx - Math.cos(aimRad), dy, dz - Math.sin(aimRad)) < 1e-6,
            `${weapon}: aim drifts with body`,
          );
          const m = model.muzzle.getWorldPosition(b);
          assert.ok(Number.isFinite(m.x) && Number.isFinite(m.y) && Number.isFinite(m.z));
          assert.ok(Math.abs(model.gun.position.x - (0.32 - 0.07)) < 1e-6);
        }
      }
    }
  }
});

test("BossCardView distinguishes Ice Crystal shatter from Sand Dragon Fang shatter and splinter hits", async () => {
  const { BossCardView } = await import("../src/render/boss-cards-view.js");
  const bursts = [],
    rings = [];
  const view = new BossCardView({
    burst: (...args) => bursts.push(args),
    ring: (...args) => rings.push(args),
  });
  assert.equal(view.event({ k: "shatter", x: 1, y: 2, r: 0.6 }, {}, 1), true);
  assert.equal(view.event({ k: "shatter", x: 3, y: 4, r: 0.6, glass: true }, {}, 1), true);
  assert.equal(view.event({ k: "splinterHit", x: 5, y: 6 }, {}, 1), true);
  assert.equal(view.event({ k: "splinterHit", x: 7, y: 8, glass: true }, {}, 1), true);
  assert.equal(bursts.length, 4);
  assert.equal(rings.length, 2);
  assert.notEqual(bursts[0][5].getHex(), bursts[1][5].getHex());
  assert.notEqual(rings[0][4].getHex(), rings[1][4].getHex());
  assert.notEqual(bursts[2][5].getHex(), bursts[3][5].getHex());
});

test("all biomes have a distinct painterly palette and a fight and boss score", async () => {
  const { GLAZES } = await import("../src/render/palette.js");
  const { musicTrack, scoreBiomes } = await import("../src/audio/score.js");
  const biomeIds = biomeList.map((biome) => biome.id).sort();
  assert.deepEqual(Object.keys(GLAZES).sort(), biomeIds);
  assert.deepEqual([...scoreBiomes].sort(), biomeIds);
  assert.equal(new Set(Object.values(GLAZES).map((glaze) => glaze.style)).size, biomeIds.length);
  assert.equal(new Set(Object.values(GLAZES).map((glaze) => glaze.base)).size, biomeIds.length);
  for (const id of biomeIds) {
    const fight = musicTrack("fight", id);
    const boss = musicTrack("boss", id);
    assert.ok(fight.bpm > 0 && boss.bpm > fight.bpm, id);
    assert.ok(fight.bars > 0 && boss.bars > 0, id);
  }
});

test("Engine v2 freezeStatic skips matrix recomputation, GpuParticleRing expires in O(1), and 3D variant/elite gear is bounded", async () => {
  const { GpuParticleRing, CompactInstancePool } = await import("../src/engine/scene.js");
  const { variantAttachmentGeometry, affixAttachmentGeometry } = await import("../src/render/models.js");
  const { plane } = await import("../src/engine/geometry.js");

  // 1. Static subtree freezing skips per-frame world matrix updates while preserving world bounds
  const root = new Node();
  for (let i = 0; i < 6; i++) {
    const m = new MeshNode(box(1, 1, 1), new Material({ shader: "stylized" }));
    m.position.set(i * 2, 0.5, -i);
    root.add(m);
  }
  root.freezeStatic();
  Node._matrixUpdates = 0;
  root.updateWorldMatrix(true);
  assert.equal(Node._matrixUpdates, 0, "frozen static subtree must recompute zero world matrices");
  for (const child of root.children) {
    const sphere = child.getWorldSphere();
    assert.ok(sphere.r > 0 && Number.isFinite(sphere.x), "frozen mesh retains valid frustum sphere");
  }

  // 2. Stateless GPU particle ring tracks active count via O(1) time-wheel buckets and wraps cleanly
  let simTime = 0;
  const ring = new GpuParticleRing(plane(1, 1), 64, () => simTime);
  for (let i = 0; i < 40; i++) {
    ring.spawn(i * 0.1, 0.5, 0, 1, 2, 0, simTime, 0.5, 0.2, 1, 0.8, 0.4, 1.5, 4, 0, false, 0.37);
  }
  assert.equal(ring.n, 40);
  assert.equal(ring.d0Start, 0);
  assert.equal(ring.d0End, 40);
  simTime = 0.65;
  ring.advanceTime(simTime);
  assert.equal(ring.n, 0, "expired GPU particles drain in O(1) via time-wheel buckets");
  const spawn = (time) => ring.spawn(0, 0, 0, 0, 0, 0, time, 0.05, 0.2, 1, 1, 1, 0, 0, 0, false, 0.3);
  spawn(0.65);
  spawn(0.75);
  assert.equal(ring.n, 1, "spawning in a later tick drains the expired slot before counting a new one");
  ring.n = 0;
  assert.deepEqual([ring.d0Start, ring.d0End, ring.d1Start, ring.d1End], [-1, -1, -1, -1]);

  // 3. CompactInstancePool packs 12 floats (48 bytes) per articulated actor
  const pool = new CompactInstancePool(box(0.5, 0.5, 0.5), new Material({ shader: "stylized" }), 8);
  pool.begin();
  assert.equal(pool.push(1, 0.5, -2, 1.1, 1.2, 0.4, 0.1, -0.05, 2.3, 1, 0.9, 0.8, 0.5, 0.25), 0);
  pool.end();
  assert.equal(pool.mesh.count, 1);
  assert.ok(pool.d.subarray(0, 12).every(Number.isFinite));

  // 4. 3D Biome-Variant & Elite Affix attachment geometries match live data IDs and stay finite
  const variantIds = Object.values(biomeVariants).map((v) => v.id);
  for (const v of variantIds) {
    const kit = variantAttachmentGeometry(v);
    const tris = (kit.body?.triangleCount || 0) + (kit.glow?.triangleCount || 0);
    assert.ok(tris > 0 && tris <= 400, `${v}: ${tris} tris`);
    if (kit.body) assert.ok(kit.body.positions.every(Number.isFinite), `${v}: body`);
    if (kit.glow) assert.ok(kit.glow.positions.every(Number.isFinite), `${v}: glow`);
  }
  assert.notEqual(
    variantAttachmentGeometry("bloomed").body?.triangleCount,
    variantAttachmentGeometry("flareheart").body?.triangleCount,
    "bloomed marsh toadstools must be distinct from flareheart magma vents",
  );
  for (const a of ["shielded", "hasted", "volatile"]) {
    const kit = affixAttachmentGeometry(a);
    const tris = (kit.body?.triangleCount || 0) + (kit.glow?.triangleCount || 0);
    assert.ok(tris > 0 && tris <= 400, `${a}: ${tris} tris`);
    if (kit.body) assert.ok(kit.body.positions.every(Number.isFinite), `${a}: body`);
    if (kit.glow) assert.ok(kit.glow.positions.every(Number.isFinite), `${a}: glow`);
  }

  // 5. GpuDebrisRing defaults optional spin args cleanly without writing NaN
  const { GpuDebrisRing } = await import("../src/engine/scene.js");
  const dRing = new GpuDebrisRing(box(0.1, 0.1, 0.1), new Material({ shader: "stylized" }), 4);
  dRing.spawn(1, 0.5, -1, 2, 3, -1, 0.25, 0.9, 0.08, 0.9, 0.7, 0.3);
  assert.ok(dRing.data.subarray(0, 16).every(Number.isFinite), "debris ring attributes must all be finite");
});

test("player model includes right weapon-holding arm and animates death and pose reset cleanly", async () => {
  const { buildPlayerModel } = await import("../src/render/models.js");
  const hero = buildPlayerModel("lanternGun", 0xffc864);
  assert.ok(hero.rightArm, "hero model must have a right arm holding the weapon");
  assert.ok(hero.weaponMount.position.y < 1.25, "weaponMount sits at natural chest/hip height");
  hero.setDeath(0.9, 1.0);
  assert.ok(
    Number.isFinite(hero.base.position.y) && hero.base.position.y < -0.2,
    "hero drops toward ground during death",
  );
  assert.ok(hero.base.rotation.z < -0.5, "hero slumps onto ground during death");
  assert.ok(hero.lantern.position.y < 0.7, "lantern drops lower beside hero during death");
  hero.resetPose();
  assert.equal(hero.base.position.y, 0, "resetPose restores base position");
  assert.equal(hero.base.rotation.z, 0, "resetPose restores upright base rotation");
  assert.equal(hero.lantern.position.y, 0.89, "resetPose restores lantern position");
});

test("normal shots, flashes and the weapon model share the muzzle on all seven weapons", async () => {
  const { World } = await import("../src/core/world.js");
  const { weaponOrder, weaponDefs } = await import("../src/data/weapons.js");
  const { buildPlayerModel } = await import("../src/render/models.js");
  for (const weapon of weaponOrder) {
    const world = new World({ seed: 215, weapon, threat: 0 });
    const model = buildPlayerModel(weapon, weaponDefs[weapon].color);
    world.arena.obs = [];
    world.player.x = 3;
    world.player.y = -4;
    model.group.position.set(3, 0, -4);
    for (const angle of [0, 0.73, Math.PI, -1.2]) {
      model.base.rotation.y = -angle;
      model.aimAt(angle);
      const mouth = model.muzzle.getWorldPosition(new Vec3());
      world.pb.length = 0;
      world.fx.length = 0;
      world.fire(angle);
      const flash = world.fx.find((event) => event.k === "shot");
      for (const bullet of world.pb) {
        assert.ok(Math.hypot(bullet.x - mouth.x, bullet.y - mouth.z) < 1e-6, weapon);
      }
      assert.ok(Math.hypot(flash.x - mouth.x, flash.y - mouth.z, flash.height - mouth.y) < 1e-6, weapon);
    }
  }
});

test("a projectile keeps its launch pose when the weapon turns or moves during the first frames", async () => {
  const { World } = await import("../src/core/world.js");
  const { buildPlayerModel } = await import("../src/render/models.js");
  const { WeaponEffectsView } = await import("../src/render/weapon-effects-view.js");
  const world = new World({ seed: 215, weapon: "lanternGun", threat: 0 });
  const hero = buildPlayerModel("lanternGun", 0x91c9b4);
  const renderer = { time: 0.5, player: hero };
  const view = new WeaponEffectsView(renderer);
  let center;
  view.segment = () => {};
  view.pulseBolts = () => ({
    yr: (x, y, z) => (center = new Vec3(x, y, z)),
    colC: () => {},
  });
  world.arena.obs = [];
  world.player.x = world.player.y = world.player.aim = 0;
  hero.group.position.set(0, 0.48, 0);
  hero.base.rotation.set(0.24, 0, -0.18);
  hero.recoil = 0.07;
  hero.aimAt(0);
  const modelMuzzle = hero.muzzle.getWorldPosition(new Vec3());
  world.fire(0);
  const [shot] = world.pb;
  const flash = view.captureLaunch(shot.launch, hero);
  assert.ok(flash.clone().sub(modelMuzzle).length() < 1e-6);
  view.draw(0, world);
  const fired = center;
  assert.ok(fired.clone().sub(modelMuzzle).length() <= 0.060001);
  world.player.aim = Math.PI;
  hero.group.position.set(3, 0, 5);
  hero.base.rotation.set(-0.15, -Math.PI, 0.2);
  hero.aimAt(Math.PI);
  view.draw(0, world);
  assert.ok(center.clone().sub(fired).length() < 1e-6);
  shot.age = 0.08;
  view.draw(0, world);
  assert.equal(center.y, shot.launch.height);
});

test("specialized beam effects still draw for all six biomes", async () => {
  const { AttackView } = await import("../src/render/attacks-view.js");
  const { SENTINEL_BEAMS } = await import("../src/data/combat-effects.js");
  let segments = 0;
  const view = new AttackView({
    maxParticles: 0,
    beams: { seg: () => segments++, colC() {} },
    sprites: { bb() {}, colC() {} },
    weaponView: { flameBeam() {} },
  });
  for (const skin of [...Object.values(SENTINEL_BEAMS), "magma"]) {
    const beam = { x: 0, y: 0, a: 0, w: 1, live: true, skin };
    const before = segments;
    assert.equal(view.drawBeam(beam, 8, 0, 8, 1, 1 / 60), true, skin);
    assert.ok(segments > before, skin);
  }
});

test("wheel and pendulum pivots stay distinct from radial stride after geometry transforms", async () => {
  const { box, radialStrideMode } = await import("../src/engine/geometry.js");
  const wheel = box(1, 1, 1).setPartMeta(6, 0.4, 0.3).scale(2).translate(1, 0, 0);
  const bell = box(1, 1, 1)
    .setPartMeta(7, 0.7, 0.1)
    .scale(2)
    .rotateZ(Math.PI / 2);
  assert.equal(wheel.partMeta[0], 6);
  assert.ok(Math.abs(wheel.partMeta[2] - 1.6) < 1e-5);
  assert.equal(bell.partMeta[0], 7);
  assert.ok(Math.abs(bell.partMeta[2] + 1.4) < 1e-5);
  assert.equal(Math.floor(radialStrideMode(Math.PI)), 8);
});

test("GPU particles spawned in the same frame as a clear remain drawable", async () => {
  const { GpuParticleRing } = await import("../src/engine/scene.js");
  const { plane } = await import("../src/engine/geometry.js");
  let clearTime;
  const now = 11;
  const ring = new GpuParticleRing(
    plane(),
    8,
    () => now,
    (t) => (clearTime = t),
  );
  ring.n = 0;
  ring.spawn(0, 1, 0, 0, 0, 0, now, 1, 1, 1, 1, 1, 0, 0, 0, false, 0.5);
  assert.equal(ring.mesh.count, 1);
  assert.ok(ring.data[3] >= clearTime);
});

test("interpolation snaps equal-distance teleports regardless of direction and restores ordinary motion", async () => {
  const { interpCapture, interpApply, interpRestore, interpReset } = await import("../src/render/interp.js");
  for (const [x, y, snap] of [
    [3, 0, true],
    [3 / Math.SQRT2, 3 / Math.SQRT2, true],
    [1.4, 1.4, false],
  ]) {
    const player = { x: 0, y: 0 };
    interpCapture({ player, beams: [] });
    Object.assign(player, { x, y });
    interpApply(0.5);
    assert.deepEqual(player, snap ? { x, y } : { x: x * 0.5, y: y * 0.5 });
    interpRestore();
    assert.deepEqual(player, { x, y });
  }
  interpReset();
});

test("dash and burrow emission rates can exceed one particle per frame", async (t) => {
  const { particleCount } = await import("../src/render/particle-count.js");
  t.mock.method(Math, "random", () => 0.9);
  assert.equal(particleCount(68, 1 / 30), 2);
  assert.equal(particleCount(42, 1 / 30), 1);
  assert.equal(particleCount(68, 0), 0);
  Math.random.mock.mockImplementation(() => 0.1);
  assert.equal(particleCount(42, 1 / 30), 2);
  assert.equal(particleCount(68, 1 / 120), 1);
});
