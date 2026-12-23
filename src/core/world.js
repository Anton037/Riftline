// World state, seeded waves, and the fixed-step simulation.
import { makeRng, hashString, own, clamp, dampFactor } from "./util.js";
import { upgradeList, upgradesById } from "../data/upgrades.js";
import { weaponDefs } from "../data/weapons.js";
import { threatMods } from "../data/progression.js";
import { BOSS_CARD_CHANCE, resetBossCards, bossCardOffer, updateBossCards } from "./boss-cards.js";
import { planBiomeRoute, RL_BIOME_INFO, biomesById, biomeList, WAVES_PER_BIOME, RUN_WAVES } from "../data/biomes.js";
import { computeStats } from "./stats.js";
import { applyKeepsakes, KEEPSAKES, KEEPSAKE_IDS, MAX_KEEPSAKES } from "../data/keepsakes.js";
import { waysideOffer, waysideSpot, answerWayside, TALK_RADIUS } from "./wayside.js";
import { buildLandMap, nextChoices, revealMystery, rowOf, cycleOf, ROWS } from "./road.js";
import { startGoal, updateGoal, goalBudget } from "./goals.js";
import {
  STOP_KINDS,
  STOP_REWARDS,
  REWARD_FAMILIES,
  applyBoons,
  RIFT_START,
  RIFT_MAX,
  riftHpMul,
  GUARDIAN_CHOICES,
  GRUDGE_HP,
} from "../data/road.js";
import { set_RL_BIOME_CUR, planWave, ambushPlan, rlEnemyFrom, rlBiomeLocalWave, rollUpgradeOffer } from "./waves.js";
import { buildLayout, Arena, SpatialHash } from "./arena.js";
import { rlMutatorsFor } from "./mutators.js";
import { endlessHpBoost } from "./difficulty.js";
import { rlCacheShards } from "./world-rules.js";
import { enemyDefs, bossByBiome, bossOrder } from "../data/enemies.js";
import { updateFeatures, updateHazards } from "./world-hazards.js";
import { updateBoss, updateEnemy } from "./boss-ai.js";
import {
  variantTick,
  statusTick,
  contactDamage,
  enemyDamageMultiplier,
  hurtEnemy,
  burstCap,
  capPhase,
  credit,
  killEnemy,
  addCombo,
  explode,
  chainFrom,
  updateTrails,
  pollenBurst,
} from "./combat.js";
import {
  idle,
  updatePlayer,
  shotsCrossWalls,
  canSee,
  targetAim,
  assistAim,
  pickTarget,
  shotOrigin,
  fire,
  dashHits,
  singularityTarget,
  useGadget,
  updateSingularities,
  fireBurst,
  addNova,
  logHit,
  triggerReactivePulse,
  tryDashGraze,
  hurtPlayer,
} from "./player.js";
import {
  spawnEnemy,
  spawnBoss,
  dropShards,
  mkPickup,
  updatePickups,
  placementReservations,
  enemySpawnReservations,
  queueEnemySpawn,
  updateMarkers,
  updateSpawns,
  sweep,
} from "./spawning.js";
import {
  updatePBullets,
  probeHit,
  home,
  bulletHit,
  bulletBurst,
  bomblets,
  updateEBullets,
  shoot,
  updateOrbitals,
  updateWingman,
  updateBeams,
  beam,
  hazard,
} from "./projectiles.js";

const RL_SLIP_TIME = 1.5;

function rlStarterKit(world, count) {
  const rng = makeRng(hashString(world.seed + ":kit")),
    pool = upgradeList.filter(
      (upgrade) =>
        upgrade.rarity === 1 &&
        !upgrade.evo &&
        !upgrade.repeat &&
        upgrade.id !== "heal" &&
        (!upgrade.weapon || upgrade.weapon === world.weapon),
    ),
    out = [];
  for (let i = 0; i < count && pool.length; i++) out.push(pool.splice(Math.floor(rng.next() * pool.length), 1)[0].id);
  return out;
}

let SEP_SELF = null;

function sepOther(other) {
  const enemy = SEP_SELF;
  if (other === enemy || other.dead || other.leaping || other.id < enemy.id) return;
  const dx = other.x - enemy.x,
    dy = other.y - enemy.y,
    minDist = enemy.r + other.r,
    distSq = dx * dx + dy * dy;
  if (distSq >= minDist * minDist) return;
  const dist = Math.sqrt(distSq) || 0.001,
    push = (minDist - dist) * 0.5,
    massA = enemy.boss ? 20 : enemy.r * enemy.r,
    massB = other.boss ? 20 : other.r * other.r,
    massSum = massA + massB,
    nx = distSq > 1e-6 ? dx / dist : 1,
    ny = distSq > 1e-6 ? dy / dist : 0;
  enemy.x -= nx * push * 2 * (massB / massSum);
  enemy.y -= ny * push * 2 * (massB / massSum);
  other.x += nx * push * 2 * (massA / massSum);
  other.y += ny * push * 2 * (massA / massSum);
}

const rlStep = 1 / 60;

const PLAYER_RADIUS = 0.55;

const World = class {
  constructor(opts) {
    let snap = opts.snap || null;
    this.seed = (snap ? snap.seed : opts.seed) >>> 0;
    this.weapon = own(weaponDefs, snap ? snap.weapon : opts.weapon) ? (snap ? snap.weapon : opts.weapon) : "lanternGun";
    this.threat = clamp((snap ? snap.threat : opts.threat) | 0, 0, 5);
    this.tm = threatMods(this.threat);
    this.ws = { ...(opts.ws || {}) };
    this.up = snap ? { ...snap.up } : {};
    this.wave = snap ? snap.wave : 1;
    this.endless = snap ? !!snap.endless : false;
    this.time = (snap && snap.time) || 0;
    this.kills = (snap && snap.kills) || 0;
    this.shards = (snap && snap.shards) || 0;
    this.shardFrac = (snap && +snap.shardFrac) || 0;
    this.rerolls = snap && snap.rerolls != null ? snap.rerolls | 0 : 1 + (this.ws.reroll || 0);
    // The upgrades banished in this run (never offered again) and the banishes that are left
    this.banished =
      snap && Array.isArray(snap.banished) ? snap.banished.filter((id) => typeof id === "string").slice(0, 6) : [];
    this.banishes = snap && snap.banishes != null ? snap.banishes | 0 : 2 * (this.ws.seal || 0);
    this.revived = snap ? !!snap.revived : false;
    this.bossKills = snap ? [...(snap.bossKills || [])] : [];
    this.flawless = (snap && snap.flawless) || 0;
    this.legendaries = (snap && snap.legendaries) || 0;
    this.dmgDealt = (snap && snap.dmgDealt) || 0;
    this.bestCombo = (snap && snap.bestCombo) || 0;
    this.evolved = (snap && snap.evolved) || 0;
    this.bossLuck = snap && Number.isFinite(snap.bossLuck) ? clamp(snap.bossLuck, 0, 1) : BOSS_CARD_CHANCE;
    this.offerExclusive = null;
    this.broodN = (snap && snap.broodN) | 0;
    this.tributeN = (snap && snap.tributeN) | 0;
    this.fangN = (snap && snap.fangN) | 0;
    this.hitstopT = 0;
    this.impactAt = -Infinity;
    this.runStats = {
      dmgTaken: (snap && snap.runStats && Number(snap.runStats.dmgTaken)) || 0,
      // Counted for this session only (input tests read it); not saved
      dashes: 0,
    };
    // Death recap: last hits and totals by source over the run
    this.hitLog = [];
    this.takenBy = {};
    this.dmgSrc = {};
    if (snap && snap.dmgSrc && typeof snap.dmgSrc == "object")
      for (let src in snap.dmgSrc) {
        if (Number.isFinite(snap.dmgSrc[src])) {
          this.dmgSrc[src] = snap.dmgSrc[src];
        }
      }
    if (snap && Array.isArray(snap.hitLog))
      for (const h of snap.hitLog)
        if (h && typeof h.src === "string" && Number.isFinite(h.dmg))
          this.hitLog.push({
            t: +h.t || 0,
            wave: h.wave | 0,
            src: h.src,
            dmg: +h.dmg,
            chip: !!h.chip,
            n: Math.max(1, h.n | 0),
          });
    // the boss medals of this run, for the end screen (main.js awardBossMedal fills it; it survives Save & Continue)
    this.runMedals = [];
    if (snap && Array.isArray(snap.runMedals))
      for (const m of snap.runMedals)
        if (m && typeof m.id === "string" && typeof m.name === "string" && m.medal > 0)
          this.runMedals.push({ id: m.id, name: m.name, medal: m.medal | 0, secs: +m.secs || 0, par: +m.par || 0 });
    if (snap && snap.takenBy && typeof snap.takenBy == "object")
      for (let src in snap.takenBy) {
        if (Number.isFinite(snap.takenBy[src])) {
          this.takenBy[src] = snap.takenBy[src];
        }
      }
    this.route = planBiomeRoute(makeRng(hashString(this.seed + ":route")));
    // Wayside keepsakes and a shrine's burden still owed (core/wayside.js)
    this.keep = Array.isArray(snap?.keep) ? snap.keep.filter((id) => own(KEEPSAKES, id)) : [];
    this.burden =
      snap?.burden && snap.burden.waves > 0 ? { kind: snap.burden.kind, waves: snap.burden.waves | 0 } : null;
    this.wayside = null;
    // The Lantern Road (core/road.js): discoveries and Guardian memories carried in from earlier journeys, this
    // journey's rift and Guardian boons, the map of the current land and the stops chosen on it
    const strings = (list) => (Array.isArray(list) ? list.filter((v) => typeof v === "string").slice(0, 32) : []);
    this.found = strings(snap ? snap.found : opts.found);
    const memory = (snap ? snap.memory : opts.memory) || {};
    this.memory = {};
    for (const g of Object.keys(GUARDIAN_CHOICES))
      if (memory[g] === "kindle" || memory[g] === "take") this.memory[g] = memory[g];
    this.rift = clamp(snap && Number.isFinite(snap.rift) ? snap.rift | 0 : RIFT_START, 0, RIFT_MAX);
    this.boons = strings(snap?.boons).filter((key) => {
      const [g, way] = key.split(":");
      return !!GUARDIAN_CHOICES[g]?.[way];
    });
    this.tinkerFriend = !!snap?.tinkerFriend;
    const road = snap?.road;
    this.road =
      road && Number.isInteger(road.cycle) && Array.isArray(road.path)
        ? {
            cycle: road.cycle,
            rift: clamp(road.rift | 0, 0, RIFT_MAX),
            path: road.path.filter(Number.isInteger).slice(0, ROWS),
            kinds: Array.isArray(road.kinds) ? road.kinds.filter((k) => !!STOP_KINDS[k]).slice(0, ROWS) : [],
          }
        : null;
    this.roadMap = null;
    this.stopKind = snap && STOP_KINDS[snap.stopKind] ? snap.stopKind : "fight";
    this.stopReward = snap && STOP_REWARDS[snap.stopReward] ? snap.stopReward : null;
    this.goal = null;
    this.guardianChoice = null;
    this.combo = 0;
    this.comboT = 0;
    this.trails = [];
    this.hold = false;
    this.nextId = 1;
    this.fx = [];
    this.recomputeStats();
    this.player = {
      x: 0,
      y: 2,
      vx: 0,
      vy: 0,
      r: PLAYER_RADIUS,
      hp: this.stats.maxHp,
      face: -Math.PI / 2,
      aim: -Math.PI / 2,
      fireT: 0,
      dashT: 0,
      dashCdT: 0,
      dashN: this.stats.dashCharges || 1,
      dashX: 0,
      dashY: 0,
      dashId: 0,
      iT: 0,
      shieldT: 0,
      shield: false,
      fireBurst: 0,
      alive: true,
      moving: false,
      firing: false,
      rushN: 0,
      rushT: 0,
      wings: [],
      target: null,
      hurtT: 0,
      trailT: 0,
      portalT: 0,
      onIce: false,
      shotN: 0,
      gadgetN: this.stats.gadgetMax,
      gadgetT: 0,
      slowT: 0,
      slowKind: "chill",
      acidT: 0,
      inAcid: false,
      chipAcc: 0,
      mossHelpers: [],
      stride: 0,
      air: false,
      chronoCd: 0,
      reactiveGrazeCd: 0,
      kilnAcc: 0,
      tributeT: 0,
      echoQueue: [],
      bossHits: 0,
    };
    if (snap) {
      this.player.hp = clamp(snap.hp, 1, this.stats.maxHp);
    }
    this.chronoT = 0;
    this.singularities = [];
    resetBossCards(this);
    this.offer = null;
    this.offerBoss = false;
    this.state = "fight";
    this.stateT = 0;
    // between two areas (the storybook interlude; saves from before 5.18 call it the anvil, the old Roadside Forge)
    const atInterlude = !!(snap?.interlude || Array.isArray(snap?.anvil)) && this.hasInterludeAhead();
    const atOffer = Array.isArray(snap?.offer);
    const atWayside = !atInterlude && !atOffer && !!snap?.wayside;
    const atRoad = !atInterlude && !atOffer && !atWayside && !!snap?.atRoad;
    const between = atInterlude || atOffer || atWayside || atRoad || (!!snap && !STOP_KINDS[this.stopKind].fight);
    this.startWave(this.wave, snap?.fireBurst, !!snap && !between, between);
    if (atInterlude) {
      this.openInterlude();
    } else if (atRoad) {
      this.openRoad();
    } else if (snap && !between) {
      // resumed at the start of a fight: nothing more to do
    } else if (snap && this.stopKind === "treasure" && !atOffer) {
      this.openTreasure(true);
    } else if (atWayside) {
      this.openWayside(snap.wayside.cycle, snap.wayside.kind, snap.wayside);
    } else if (atOffer) {
      const offer = snap.offer.filter((id) => own(upgradesById, id));
      this.offerBoss = !!snap.offerBoss;
      this.offerKind = typeof snap.offerKind === "string" ? snap.offerKind : null;
      this.state = "choose";
      if (Number.isInteger(snap.offerRng)) this.rng = makeRng(snap.offerRng);
      this.offer = offer.length ? offer : this.makeOffer();
      this.offerExclusive = this.offer.find((id) => upgradesById[id].boss) || null;
      if (!this.offer.length) this.skipEmptyChoice();
    }
  }
  triggerHitstop(secs = 0.025, micro = false) {
    if (micro && this.impactAt < this.time && this.time - this.impactAt < 0.13) return;
    this.impactAt = this.time;
    this.hitstopT = Math.max(this.hitstopT, secs);
  }
  emit(kind, data) {
    data = data || {};
    data.k = kind;
    if (data.src == null && this._src) data.src = this._src;
    this.fx.push(data);
    return data;
  }
  // `fireBurst`: the saved charge of a resumed run (null for a new wave); `resumed`: the wave is rebuilt
  // from a snapshot of its start, so it gets the same caches and bonus group as the first time
  startWave(wave, fireBurst, resumed = false, settled = false) {
    // 2.5.0 B: a fresh run (not a resumed one: that passes its saved Nova charge) gets its Starter
    // Kit before the first wave is set up, so shield or HP upgrades from the kit count from the start
    const kit = (this.ws.starterKit || 0) | 0;
    let given = null;
    if (kit > 0 && wave === 1 && fireBurst == null && !this.kitGiven && !Object.keys(this.up).length) {
      given = rlStarterKit(this, Math.min(3, kit));
      for (const id of given) this.up[id] = (this.up[id] || 0) + 1;
      this.recomputeStats();
      this.player.hp = this.stats.maxHp;
    }
    this.kitGiven = true;
    // 2.5.0 B: Emergency Shield is ready again in every wave
    this.barrierUsed = false;
    this.barrierT = 0;
    this.barrierOwnShield = false;
    this.barrierShieldT = 0;
    const biome = this.biomeFor(wave);
    this.trackRoad(wave);
    set_RL_BIOME_CUR(biome.id);
    try {
      this.wave = wave;
      this.goal = null;
      this.rng = makeRng(hashString(this.seed + ":" + wave));
      let ahead = this.nextLayout && this.nextLayout.wave === wave ? this.nextLayout : null,
        layout = ahead ? ahead.layout : buildLayout(biome, this.seed, wave, wave === 1 || !!this.bossFor(wave));
      this.nextLayout = null;
      this.arena = ahead ? ahead.arena : new Arena(biome, layout);
      this.hash = ahead ? ahead.hash : new SpatialHash(layout.W, layout.H, 2.5);
      this.enemies = [];
      this.pb = [];
      this.eb = [];
      this.pickups = [];
      this.beams = [];
      this.hazards = [];
      this.markers = [];
      this.trails = [];
      resetBossCards(this);
      this.boss = null;
      this.combo = 0;
      this.comboT = 0;
      let player = this.player;
      player.x = 0;
      player.y = 2;
      player.vx = player.vy = 0;
      player.dashT = 0;
      player.air = player.onIce = player.inAcid = player.inDevil = false;
      player.hurtT = player.portalT = player.slipT = player.acidT = 0;
      player.dashCdT = 0;
      player.dashN = this.stats.dashCharges || 1;
      player.iT = 1;
      player.target = null;
      player.alive = true;
      player.shield = this.stats.shieldCd > 0;
      // Every wave starts with all charges of the gadget
      player.gadgetN = this.stats.gadgetMax;
      player.gadgetT = 0;
      this.singularities = [];
      player.shieldT = 0;
      player.devilT = 0;
      player.chronoCd = 0;
      player.reactiveGrazeCd = 0;
      player.grazeT = 0;
      player.grazedDash = false;
      player.singeT = player._singeTick = player.corrodeT = player.dazeT = player.slowT = player.chipAcc = 0;
      player.singeSrc = player.slowKind = null;
      player.rushT = player.rushN = 0;
      this.impactAt = -Infinity;
      player.kilnAcc = 0;
      player.tributeT = 0;
      player.echoQueue = [];
      player.bossHits = 0;
      let novaFloor = 25 * (this.ws.fireBurst || 0);
      player.fireBurst = fireBurst ?? Math.max(player.fireBurst, novaFloor);
      this.waveT = 0;
      this.waveDmg = 0;
      // Hard and Endless omens (see mutators.js)
      const mutators = rlMutatorsFor(this.seed, wave, this.threat);
      this.mods = mutators.mods;
      const scaled = (Math.max(1, wave) - 1) * 0.56;
      this.hpMul =
        (1 + 0.085 * scaled + 0.0058 * scaled * scaled) *
        this.tm.hp *
        endlessHpBoost(wave) *
        riftHpMul(this.rift - RIFT_START) *
        (this.stopKind === "rift" ? 1.2 : 1);
      this.dmgMul = (1 + 0.022 * (wave - 1)) * this.tm.dmg;
      // A wishing shrine's burden (core/wayside.js) lasts through the next two cleared waves
      if (this.burden?.kind === "tougher") this.hpMul *= 1.25;
      if (this.burden?.kind === "hasty") this.mods = { ...this.mods, hasted: (this.mods.hasted || 0) + 1 };
      this.shotMul = 1 + 0.14 * (this.mods.barrage || 0);
      this.stragglerT = 0;
      let boss = this.bossFor(wave);
      // A Guardian met again remembers the last journey: one whose flame was taken comes back tougher
      this.bossHpMul = riftHpMul(this.rift - RIFT_START) * (boss && this.memory[boss] === "take" ? GRUDGE_HP : 1);
      const director = this.arena?.director,
        mode = director?.mode || "standard";
      this.waveMode = mode;
      this.waveIntensity = director?.intensity || 0;
      if (settled) {
        this.plan = [];
        this.planIdx = this.planTotal = 0;
        this.bossPending = this.championPending = null;
        return;
      }
      this.champion = null;
      let champRng = makeRng(hashString(this.seed + ":champ:" + wave));
      const stop = this.stopKind;
      // A champion leads every hunt, and every rift tear once a land has shown its bigger creatures
      this.championPending =
        !boss && (stop === "hunt" || (stop === "rift" && rlBiomeLocalWave(wave) >= 4))
          ? this.championType(biome.id, wave, champRng)
          : null;
      // A rift tear brings more enemies and more elites; a goal fight brings as many as its goal leaves room for
      const planTm =
        stop === "rift"
          ? {
              ...this.tm,
              budget: this.tm.budget * 1.3,
              elite: this.tm.elite + 0.2 + 0.03 * this.rift,
              earlyElite: 0.14,
            }
          : { ...this.tm, budget: this.tm.budget * (stop === "ambush" ? 0.85 : goalBudget(stop)) };
      this.planTm = planTm;
      this.plan = boss === "sandDragon" ? [] : planWave(this.rng, wave, planTm, !!boss, biome.id);
      if (stop === "ambush" && !boss) this.plan = ambushPlan(this.plan);
      if (wave > 1 && wave <= RUN_WAVES && rlBiomeLocalWave(wave) === 1) {
        const local = RL_BIOME_INFO[biome.id]?.introEnemies;
        const opener = this.plan[0]?.members;
        if (local && opener?.length && !opener.some((member) => local.includes(member.type))) {
          for (const group of this.plan.slice(1)) {
            const index = group.members.findIndex((member) => !member.elite && local.includes(member.type));
            if (index < 0) continue;
            const last = opener.length - 1;
            [opener[last], group.members[index]] = [group.members[index], opener[last]];
            break;
          }
        }
      }
      this.planIdx = 0;
      this.planTotal = this.plan.reduce((sum, group) => sum + group.members.length, Number(!!this.championPending));
      this.groupT = wave === 1 ? 1.1 : 0.85;
      this.bossPending = boss;
      this.state = "fight";
      this.stateT = 0;
      if (STOP_KINDS[this.stopKind].goal) startGoal(this, this.stopKind);
      this.emit("wave", { n: wave, boss: boss, biome: biome.id, stop: this.stopKind });
      if (boss && this.memory[boss] && !resumed) {
        if (this.memory[boss] === "kindle") player.fireBurst = 100;
        this.emit("memory", { guardian: boss, way: this.memory[boss] });
      }
      if (mutators.gained && !resumed)
        this.emit("mutator", { id: mutators.gained, level: this.mods[mutators.gained], x: player.x, y: player.y });
      const fresh = fireBurst == null || resumed;
      const reserved = [];
      if (fresh && !this.bossPending && !this.boss && wave >= 2) {
        const count = wave % 6 === 0 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          const spot = this.arena.freePoint(
            makeRng(hashString(this.seed + ":cache:" + wave + ":" + i)),
            player.x,
            player.y,
            6.2,
            0.35,
            reserved,
          );
          if (!spot) continue;
          const value = this.rng.chance(0.12) ? 25 : this.rng.chance(0.35) ? 10 : 5,
            kind = this.rng.chance(0.12) ? "heal" : "shard";
          const pickup = this.mkPickup(kind, spot.x, spot.y, kind === "heal" ? 20 : rlCacheShards(this, value));
          pickup.vx = 0;
          pickup.vy = 0;
          pickup.cache = true;
          this.pickups.push(pickup);
          reserved.push({ ...spot, r: 0.8 });
        }
      }
      if (fresh && !this.bossPending && !this.boss && wave >= 2) {
        const extra =
          Math.max(0, this.stats.cacheCount || 0) +
          (mode === "cache-run" ? 2 : 0) +
          (mode === "salvage" ? 2 : 0) +
          (wave % 9 === 0 ? 1 : 0);
        const cacheRng = makeRng(hashString(this.seed + ":cache22:" + wave));
        for (let i = 0; i < extra; i++) {
          const spot = this.arena.freePoint(cacheRng, player.x, player.y, 6.2, 0.35, reserved);
          if (!spot) continue;
          const kind = cacheRng.chance(0.18) ? "heal" : "shard",
            value = kind === "heal" ? 20 : rlCacheShards(this, 5);
          const pickup = this.mkPickup(kind, spot.x, spot.y, value);
          pickup.vx = 0;
          pickup.vy = 0;
          pickup.cache = true;
          this.pickups.push(pickup);
          reserved.push({ ...spot, r: 0.8 });
        }
        // Director bonus reinforcements draw strictly from the current biome's unlocked enemies.
        const biomeRoster = RL_BIOME_INFO[biome.id]?.enemies || [];
        const avail = biomeRoster.filter(
          (id) => enemyDefs[id] && rlEnemyFrom(id, biome.id, wave) <= wave && (enemyDefs[id].localFrom || 1) >= 2,
        );
        if (wave >= 12 && avail.length) {
          const members = [{ type: cacheRng.pick(avail), elite: false }];
          if (wave >= 28 && cacheRng.chance(0.45)) members.push({ type: cacheRng.pick(avail), elite: false });
          this.plan.push({ gap: 2.35, members });
          this.planTotal += members.length;
        }
      }
    } finally {
      set_RL_BIOME_CUR(null);
    }
    if (given && given.length) {
      this.emit("kit", { ids: given });
    }
  }
  championType(biome, wave, rng) {
    // Champions always come strictly from the active biome's exclusive roster.
    const roster = RL_BIOME_INFO[biome]?.enemies || RL_BIOME_INFO.blossomMeadow.enemies;
    const unlocked = roster.filter((id) => enemyDefs[id] && rlEnemyFrom(id, biome, wave) <= wave);
    // only a creature that moves can be hunted
    const pool = (unlocked.length ? unlocked : roster).filter((id) => enemyDefs[id]?.speed > 1);
    const preferred = pool.filter((id) => enemyDefs[id].cost >= 3);
    const choices = preferred.length ? preferred : pool;
    return choices.length ? rng.pick(choices) : roster[0];
  }
  /* What the next wave brings (a look ahead for the upgrade choice; it changes nothing): the biome and whether
     it is a new one, the boss, and the Endless mutator if one joins. */
  previewWave(n) {
    const biome = this.biomeFor(n),
      boss = this.bossFor(n),
      mutators = rlMutatorsFor(this.seed, n, this.threat);
    return {
      wave: n,
      biome: biome.id,
      newBiome: n > 1 && this.biomeFor(n - 1).id !== biome.id,
      boss: boss || null,
      mutator: mutators.gained || null,
    };
  }
  biomeFor(wave) {
    const cycle = Math.floor((Math.max(1, wave) - 1) / WAVES_PER_BIOME);
    return biomesById[this.route[cycle % this.route.length]] || biomeList[0];
  }
  bossFor(wave) {
    if (wave % WAVES_PER_BIOME !== 0) return null;
    const byBiome = bossByBiome[this.biomeFor(wave).id];
    if (byBiome) return byBiome;
    return bossOrder[(wave / WAVES_PER_BIOME - 1) % bossOrder.length];
  }
  isFinalWave() {
    return !this.endless && this.wave >= RUN_WAVES;
  }
  snapshot() {
    let snap = {
      v: 1,
      seed: this.seed,
      weapon: this.weapon,
      threat: this.threat,
      wave: this.wave,
      endless: this.endless,
      up: { ...this.up },
      hp: Math.max(1, Math.round(this.player.hp)),
      shards: this.shards,
      // The part of a shard owed by the kills so far (a resumed run started it at 0 and dropped differently)
      shardFrac: this.shardFrac || 0,
      kills: this.kills,
      time: this.time,
      rerolls: this.rerolls,
      banished: [...this.banished],
      banishes: this.banishes,
      revived: this.revived,
      fireBurst: Math.round(this.player.fireBurst),
      bossKills: [...this.bossKills],
      flawless: this.flawless,
      legendaries: this.legendaries,
      dmgDealt: Math.round(this.dmgDealt),
      bestCombo: this.bestCombo,
      evolved: this.evolved,
      bossLuck: this.bossLuck,
      broodN: this.broodN | 0,
      tributeN: this.tributeN | 0,
      fangN: this.fangN | 0,
      runStats: {
        dmgTaken: Math.round(this.runStats.dmgTaken),
      },
      dmgSrc: Object.fromEntries(Object.entries(this.dmgSrc).map(([src, dmg]) => [src, Math.round(dmg)])),
      // The recap survives a resume — the end screen used to show only the hits taken
      // after it (hitLog: at most twelve plain entries; takenBy: the totals by source)
      hitLog: this.hitLog.map((h) => ({ t: h.t, wave: h.wave, src: h.src, dmg: h.dmg, chip: h.chip, n: h.n })),
      takenBy: { ...this.takenBy },
      runMedals: this.runMedals.map((m) => ({ ...m })),
    };
    if (this.state === "choose" && this.offer) {
      snap.offer = [...this.offer];
      snap.offerBoss = !!this.offerBoss;
      snap.offerRng = this.rng.state;
    }
    if (this.state === "interlude") snap.interlude = true;
    if (this.state === "road") snap.atRoad = true;
    if (this.offerKind && this.state === "choose") snap.offerKind = this.offerKind;
    snap.found = [...this.found];
    snap.memory = { ...this.memory };
    snap.rift = this.rift;
    snap.boons = [...this.boons];
    snap.tinkerFriend = this.tinkerFriend;
    snap.stopKind = this.stopKind;
    if (this.stopReward) snap.stopReward = this.stopReward;
    if (this.road)
      snap.road = {
        cycle: this.road.cycle,
        rift: this.road.rift,
        path: [...this.road.path],
        kinds: [...this.road.kinds],
      };
    if (this.state === "wayside" && this.wayside)
      snap.wayside = { cycle: this.wayside.cycle, kind: this.wayside.kind, x: this.wayside.x, y: this.wayside.y };
    snap.keep = [...this.keep];
    if (this.burden) snap.burden = { ...this.burden };
    return snap;
  }
  choose(id) {
    if (this.state !== "choose" || !this.offer || !this.offer.includes(id)) return false;
    let upgrade = upgradesById[id],
      player = this.player,
      oldMaxHp = this.stats.maxHp;
    this.up[id] = (this.up[id] || 0) + 1;
    if (upgrade.rarity === 4) {
      this.legendaries++;
    }
    if (upgrade.rarity === 5) {
      this.evolved++;
    }
    const gadgetBefore = this.stats.gadgetMax,
      dashBefore = this.stats.dashCharges || 1;
    this.recomputeStats();
    // A new gadget cell or dash charge comes charged
    player.gadgetN = Math.min(this.stats.gadgetMax, player.gadgetN + (this.stats.gadgetMax - gadgetBefore));
    player.dashN = Math.min(
      this.stats.dashCharges || 1,
      (player.dashN || 0) + Math.max(0, (this.stats.dashCharges || 1) - dashBefore),
    );
    if (id === "hp") {
      player.hp = Math.min(this.stats.maxHp, player.hp + 20 + (this.stats.maxHp - oldMaxHp - 20));
    }
    if (id === "heal") {
      player.hp = Math.min(this.stats.maxHp, player.hp + this.stats.maxHp * 0.45);
    }
    player.hp = Math.min(player.hp, this.stats.maxHp);
    this.offer = null;
    this.offerKind = null;
    this.offerExclusive = null;
    this.emit("pick", { id: id, evo: upgrade.rarity === 5, boss: !!upgrade.boss });
    this.advance();
    return true;
  }
  // Between two areas the run pauses for the storybook interlude: the fallen Guardian's page and the expedition map
  hasInterludeAhead() {
    return !this.isFinalWave() && this.biomeFor(this.wave).id !== this.biomeFor(this.wave + 1).id;
  }
  // After a stop is done (a craft picked, a visitor left): the storybook between two lands, the Guardian at the end
  // of a land, or the map to choose the next stop
  advance() {
    if (this.hasInterludeAhead()) {
      this.openInterlude();
      return;
    }
    const next = this.wave + 1;
    if (rowOf(next) === ROWS) {
      this.stopKind = "guardian";
      this.startWave(next);
      return;
    }
    // (the developer panel can ask for a visitor after any wave)
    if (this.devVisitor) {
      const kind = this.devVisitor;
      this.devVisitor = null;
      this.stopKind = kind;
      this.startWave(next, null, false, true);
      this.openWayside(1000 + next, kind);
      return;
    }
    this.openRoad();
  }
  // The map of the land the Keeper is in (core/road.js), built once per land
  landMap() {
    const road = this.road;
    if (!road) return null;
    if (!this.roadMap || this.roadMap.cycle !== road.cycle)
      this.roadMap = {
        cycle: road.cycle,
        ...buildLandMap(this.seed, road.cycle, road.rift, this.found, this.kindled()),
      };
    return this.roadMap;
  }
  kindled() {
    return this.boons.filter((key) => key.endsWith(":kindle")).map((key) => key.split(":")[0]);
  }
  // Keeps the road in step with the wave: a new land starts a new map, the arrival fight and the Guardian are the
  // only stops on their rows
  trackRoad(wave) {
    const cycle = cycleOf(wave),
      row = rowOf(wave);
    if (!this.road || this.road.cycle !== cycle) {
      this.road = { cycle, rift: this.rift, path: [], kinds: [] };
      this.roadMap = null;
    }
    const road = this.road;
    if (road.path.length >= row) return;
    if (row === 1 || row === ROWS) {
      while (road.path.length < row) {
        road.path.push(0);
        road.kinds.push(road.path.length === ROWS ? "guardian" : "fight");
      }
      this.stopKind = row === ROWS ? "guardian" : "fight";
      this.stopReward = null;
    }
  }
  // The stops the Keeper can walk to next (indices in the next row of the land map)
  roadChoices() {
    const map = this.landMap();
    return map ? nextChoices(map, this.road.path) : [];
  }
  openRoad() {
    this.state = "road";
    this.stateT = 0;
    this.emit("road");
  }
  // The Keeper picks the next stop on the map. Fights start at once; peaceful stops open in a quiet arena.
  chooseStop(index) {
    if (this.state !== "road" || !this.roadChoices().includes(index)) return false;
    const map = this.landMap(),
      row = this.road.path.length,
      next = this.wave + 1;
    let kind = map.rows[row][index].kind;
    const mystery = kind === "mystery";
    if (mystery) kind = revealMystery(this.seed, this.road.cycle, row + 1, this.found);
    this.road.path.push(index);
    this.road.kinds.push(kind);
    this.stopKind = kind;
    this.stopReward = mystery ? (kind === "rift" ? "fine" : null) : map.rows[row][index].reward || null;
    this.emit("stop", { kind, mystery });
    if (STOP_KINDS[kind].fight) {
      this.startWave(next);
      return true;
    }
    this.startWave(next, null, false, true);
    if (kind === "treasure") this.openTreasure();
    else this.openWayside(next, kind);
    return true;
  }
  // What the map promised beside the craft: a purse of shards, or a keepsake of this land
  payStop() {
    const reward = this.stopReward,
      { x, y } = this.player;
    if (reward === "charm") {
      const free = KEEPSAKE_IDS.filter((id) => !this.keep.includes(id)),
        land = this.arena.biome.id,
        local = free.filter((id) => KEEPSAKES[id].land === land),
        pool = local.length ? local : free;
      if (pool.length && this.keep.length < MAX_KEEPSAKES) {
        const id = makeRng(hashString(`${this.seed}:charm:${this.wave}`)).pick(pool);
        this.addKeepsake(id);
        this.emit("charm", { id });
        return;
      }
    }
    if (reward !== "purse" && reward !== "fine" && reward !== "charm") return;
    const shards = 8 + Math.round(this.wave * 0.8);
    this.shards += shards;
    this.emit("spoils", { shards, x, y });
  }
  // A forgotten cache: shards on the spot and a choice of four crafts, Rare or better
  openTreasure(resumed = false) {
    if (!resumed) {
      const found = 12 + Math.round(this.wave * 1.2);
      this.shards += found;
      this.emit("treasure", { shards: found, x: this.player.x, y: this.player.y });
    }
    this.offerBoss = false;
    this.offerKind = "treasure";
    this.beginChoice();
  }
  // A visitor waits by the road (core/wayside.js): the Keeper can walk over (the offer opens) or walk on
  openWayside(cycle, kind, at = null) {
    const spot = at && Number.isFinite(at.x) && Number.isFinite(at.y) ? { x: at.x, y: at.y } : waysideSpot(this);
    this.state = "wayside";
    this.stateT = 0;
    this.wayside = { cycle, kind, x: spot.x, y: spot.y, open: false, offer: waysideOffer(this, cycle, kind) };
    this.emit("wayside", { kind, x: spot.x, y: spot.y });
  }
  // The offer was answered (choice "a" or "b"); false when it could not be (too few shards, nothing to give)
  answerWayside(choice) {
    if (this.state !== "wayside" || !this.wayside?.open) return false;
    const result = answerWayside(this, choice);
    if (!result) return false;
    this.emit("waysideAnswer", { kind: this.wayside.kind, ...result });
    this.leaveWayside();
    return result;
  }
  leaveWayside() {
    if (this.state !== "wayside") return false;
    this.wayside = null;
    this.advance();
    return true;
  }
  // Talking can also be put off: the offer closes and the visitor keeps waiting
  closeWaysideTalk() {
    if (this.state === "wayside" && this.wayside?.open) {
      this.wayside.open = false;
      this.wayside.cooldown = true;
    }
  }
  recomputeStats() {
    this.stats = applyBoons(applyKeepsakes(computeStats(this.weapon, this.up, this.ws), this.keep), this.boons);
    return this.stats;
  }
  addKeepsake(id) {
    if (!own(KEEPSAKES, id) || this.keep.includes(id)) return false;
    const before = this.stats.maxHp;
    this.keep.push(id);
    this.recomputeStats();
    if (this.stats.maxHp > before) this.player.hp += this.stats.maxHp - before;
    this.emit("keepsake", { id, x: this.player.x, y: this.player.y });
    return true;
  }
  openInterlude() {
    this.state = "interlude";
    this.stateT = 0;
    // The calmed Guardian waits for the Keeper's choice (once per journey, not in Endless)
    const guardian = this.bossFor(this.wave);
    this.guardianChoice =
      guardian && !this.endless && !this.boons.some((key) => key.startsWith(guardian + ":")) ? guardian : null;
    this.emit("interlude");
  }
  // Rekindle the Guardian's lantern ("kindle") or take its flame ("take"): a boon for the rest of the journey, and
  // the rift fades or grows. The Star Heart's choice is made at the very end (victory) and picks the ending.
  chooseGuardian(way) {
    const guardian = this.state === "victory" ? this.finalChoice() : this.guardianChoice;
    if (!guardian || (way !== "kindle" && way !== "take")) return false;
    if (this.boons.some((key) => key.startsWith(guardian + ":"))) return false;
    this.boons.push(`${guardian}:${way}`);
    this.rift = clamp(this.rift + (way === "take" ? 1 : -1), 0, RIFT_MAX);
    const before = this.stats.maxHp;
    this.recomputeStats();
    if (this.stats.maxHp > before) this.player.hp += this.stats.maxHp - before;
    if (guardian === "blossomStag" && way === "kindle") this.player.hp = this.stats.maxHp;
    this.player.hp = Math.min(this.player.hp, this.stats.maxHp);
    this.guardianChoice = null;
    this.emit("boon", { guardian, way });
    return true;
  }
  // The last Guardian's choice, still open after the final victory
  finalChoice() {
    if (this.endless || this.state !== "victory") return null;
    const guardian = this.bossFor(this.wave);
    return guardian && !this.boons.some((key) => key.startsWith(guardian + ":")) ? guardian : null;
  }
  leaveInterlude() {
    if (this.state !== "interlude" || this.guardianChoice) return false;
    this.stopKind = "fight";
    this.startWave(this.wave + 1);
    return true;
  }
  reroll() {
    if (this.state !== "choose" || this.rerolls <= 0) return false;
    const offer = this.makeOffer(this.offer);
    if (!offer.some((id) => !this.offer.includes(id))) return false;
    this.rerolls--;
    this.offer = offer;
    this.emit("reroll");
    return true;
  }
  /* Banishes a card of the offer for the rest of the run (Seal Cards): it is replaced by another card and the
       upgrade is never offered again. Not the boss card, not the last card of an offer. */
  seal(id) {
    const offer = this.offer;
    if (this.state !== "choose" || this.banishes <= 0 || !offer || !offer.includes(id)) return false;
    if (offer.length < 2 || (this.offerBoss && id === this.offerExclusive) || !upgradesById[id]) return false;
    this.banishes--;
    this.banished.push(id);
    const at = offer.indexOf(id),
      fresh = this.makeOffer([...offer]).find((card) => !offer.includes(card));
    if (fresh) offer[at] = fresh;
    else offer.splice(at, 1);
    this.emit("seal", { id });
    return true;
  }
  // The family of crafts the map promised for the choice that is open, or null for any craft
  offerFamily() {
    return STOP_KINDS[this.offerKind]?.fight && REWARD_FAMILIES.includes(this.stopReward) ? this.stopReward : null;
  }
  makeOffer(exclude = []) {
    let count = 3 + ((this.ws.extraChoice || 0) > 0 ? 1 : 0);
    // Rift tears and caches pay out a wider choice without Commons; a fight can promise a family of crafts
    const kind = this.offerKind,
      better = kind === "rift" || kind === "treasure";
    if (better) count++;
    // Boss Waves grant a guaranteed Boss Relic as a dedicated bonus slot (4th, or 5th with Insight)
    // so the Relic never crowds out normal upgrade progression!
    const exclusive = this.offerBoss ? this.offerExclusive : null;
    const picks = rollUpgradeOffer(
      this.rng,
      this.up,
      this.wave,
      this.player.hp / this.stats.maxHp,
      count,
      this.offerBoss || better,
      exclude,
      this.weapon,
      this.banished,
      this.offerFamily(),
    );
    return exclusive ? [exclusive, ...picks] : picks;
  }
  // Opens the upgrade choice after a wave. When nothing is left to offer (every upgrade at its
  // maximum, hull healthy) there is nothing to choose: the empty screen used to hang the run for good.
  beginChoice() {
    this.offerExclusive = this.offerBoss ? bossCardOffer(this) : null;
    const offer = this.makeOffer();
    if (!offer.length) {
      this.skipEmptyChoice();
      return;
    }
    this.state = "choose";
    this.stateT = 0;
    this.offer = offer;
    this.emit("offer");
  }
  /* Builds the layout of the next wave ahead of time (main.js calls it while the upgrade choice is open). A layout
       only depends on the biome, the seed and the wave, so this changes nothing but when the work is done: building it took
       13 to 66 ms on a desktop CPU, a hitch at the moment a card was picked. 5.1.1: the layout key embeds the wave, so every
       wave also built a fresh Arena (flow field, biome props) and SpatialHash inside the transition frame - a visible freeze
       on phones. Both only read the layout (props are seeded from the arena key), so they are built here alongside it. */
  prefetchLayout() {
    const wave = this.wave + 1;
    if (!["choose", "interlude", "wayside", "road"].includes(this.state) || this.nextLayout?.wave === wave) return;
    const biome = this.biomeFor(wave),
      layout = buildLayout(biome, this.seed, wave, !!this.bossFor(wave));
    this.nextLayout = {
      wave,
      layout,
      arena: new Arena(biome, layout),
      hash: new SpatialHash(layout.W, layout.H, 2.5),
    };
  }
  // no cards: repair the hull a bit, pay a few shards and go on with the next wave
  skipEmptyChoice() {
    const player = this.player,
      hpBefore = Math.ceil(player.hp),
      shards = 10 + Math.floor(this.wave / 2);
    player.hp = Math.min(this.stats.maxHp, player.hp + Math.round(this.stats.maxHp * 0.35));
    const heal = Math.ceil(player.hp) - hpBefore;
    this.shards += shards;
    this.offer = null;
    this.emit("maxed", { heal, shards });
    this.advance();
  }
  continueEndless() {
    if (this.state === "victory") {
      this.endless = true;
      this.beginChoice();
    }
  }
  /* The Endless button after the victory screen. The counters of the summary start again (shards, kills,
       bosses, damage, the death recap of the Endless part: 3.28.1), and so does the clock (restartClock). It lived in
       main.js until 3.32.0, and the tests called continueEndless() alone, so they played a different Endless than the
       players (the old clock and counters). Game and tests now use this. */
  enterEndless() {
    if (this.state !== "victory") return false;
    this.shards = 0;
    this.shardFrac = 0;
    this.kills = 0;
    this.bossKills = [];
    this.legendaries = 0;
    this.flawless = 0;
    this.restartClock();
    this.evolved = 0;
    this.dmgSrc = {};
    this.hitLog = [];
    this.takenBy = {};
    this.dmgDealt = 0;
    this.bestCombo = 0;
    this.runStats = { dmgTaken: 0, dashes: 0 };
    this.continueEndless();
    return true;
  }
  // The Endless part of a run starts its clock at 0 (game.endless: its summary counts only the Endless part).
  restartClock() {
    const shift = this.time;
    this.time = 0;
    if (this.player.dashAt != null) this.player.dashAt -= shift;
  }
  step(dt, input) {
    const stats = this.stats,
      player = this.player;
    // 2.5.0 B: the Emergency Shield barrier runs out
    if (this.state === "fight" && this.barrierT > 0) {
      this.barrierT -= dt;
      if (this.barrierT <= 0) {
        this.barrierT = 0;
        if (this.barrierOwnShield) {
          const charged = (this.barrierShieldT || 0) + stats.barrierT;
          if (stats.shieldCd > 0 && charged >= stats.shieldCd) {
            player.shieldT = 0;
            this.emit("shieldUp");
          } else {
            player.shield = false;
            player.shieldT = stats.shieldCd > 0 ? charged : 0;
          }
        }
        this.barrierOwnShield = false;
      }
    }
    const dmg = stats.dmgMul,
      rate = stats.rateMul;
    // Molten Anvil Ingot buff (tribute): +35% fire rate & weapon damage for 4s
    if (player.tributeT > 0 && this.state === "fight") {
      stats.dmgMul *= 1.35;
      stats.rateMul *= 1.35;
    }
    const wasDashing = player.dashT > 0;
    try {
      this.stateT += dt;
      if (
        this.state === "choose" ||
        this.state === "interlude" ||
        this.state === "road" ||
        this.state === "victory" ||
        (this.state === "wayside" && this.wayside?.open)
      )
        this.idle(dt);
      else {
        this.time += this.state === "dead" ? 0 : dt;
        this.waveT += dt;
        // Chrono Dash slows enemy world to 55% speed (balanced with 4.0s internal CD)
        let slow = this.chronoT > 0 ? 0.55 : 1;
        if (this.chronoT > 0) this.chronoT = Math.max(0, this.chronoT - dt);
        if (player.chronoCd > 0) player.chronoCd = Math.max(0, player.chronoCd - dt);
        if (player.grazeT > 0) player.grazeT = Math.max(0, player.grazeT - dt);
        if (player.reactiveGrazeCd > 0) player.reactiveGrazeCd = Math.max(0, player.reactiveGrazeCd - dt);
        if (player.tributeT > 0) player.tributeT = Math.max(0, player.tributeT - dt);
        if (player.slipT > 0) player.slipT = Math.max(0, player.slipT - dt);
        if (this.comboT > 0) {
          this.comboT -= dt;
          if (this.comboT <= 0) {
            if (this.combo >= 5) {
              this.emit("comboEnd", { n: this.combo });
            }
            this.combo = 0;
          }
        }
        if (this.player.alive) {
          this.updatePlayer(dt, input);
          // Walking up to the wayside visitor opens its offer (stepping away first after putting it off)
          const ws = this.state === "wayside" ? this.wayside : null;
          if (ws && !ws.open) {
            const d2 = (player.x - ws.x) ** 2 + (player.y - ws.y) ** 2;
            if (ws.cooldown) ws.cooldown = d2 < (TALK_RADIUS + 0.8) ** 2;
            else if (d2 < TALK_RADIUS * TALK_RADIUS) {
              ws.open = true;
              this.emit("waysideTalk", { kind: ws.kind });
            }
          }
          // Delayed deterministic Echo Shot volleys (0.10s after main shot)
          if (player.echoQueue && player.echoQueue.length && this.state === "fight") {
            let ew = 0;
            for (let i = 0; i < player.echoQueue.length; i++) {
              const eq = player.echoQueue[i];
              eq.t -= dt;
              if (eq.t <= 0) this.fire(eq.angle, eq);
              else player.echoQueue[ew++] = eq;
            }
            player.echoQueue.length = ew;
          }
          // Dash Boost: trigger the full 1.0s post-dash window when the dash completes
          if (stats.slip && wasDashing && player.dashT <= 0) player.slipT = RL_SLIP_TIME;
        } else {
          this.player.vx *= 0.9;
          this.player.vy *= 0.9;
        }
        this.hash.build(this.enemies);
        if (this.state === "fight") {
          this.updateSpawns(dt);
          if (this.goal) updateGoal(this, dt);
        }
        this.arena.flow.update(this.player.x, this.player.y);
        let slowDt = dt * slow;
        for (let i = 0; i < this.enemies.length; i++) {
          let enemy = this.enemies[i];
          if (!enemy.dead) {
            this.statusTick(enemy, dt);
            if (!enemy.dead) {
              this._src = enemy.type;
              this._var = enemy.variant || null;
              if (enemy.nest) {
                // a nest only stands there and is broken (core/goals.js)
                continue;
              }
              if (enemy.boss) {
                updateBoss(this, enemy, slowDt);
              } else {
                updateEnemy(this, enemy, slowDt);
              }
              if (enemy.variant || enemy.champion) {
                this.variantTick(enemy, slowDt);
              }
              this.moveEnemy(enemy, slowDt);
            }
          }
        }
        this._src = null;
        this._var = null;
        this.separate();
        this.hash.build(this.enemies);
        if (this.player.alive) {
          this.updateOrbitals(dt);
          this.updateWingman(dt);
          this.contactDamage();
        }
        this.updateTrails(dt);
        updateBossCards(this, dt);
        this.updatePBullets(dt);
        // Chrono Dash slows the enemies' world, not the player's own Gravity Bell
        this.updateSingularities(dt);
        this.updateEBullets(slowDt);
        this.updateBeams(slowDt);
        this.updateHazards(slowDt);
        this.updatePickups(dt);
        this.updateMarkers(dt);
        this.updateFeatures(dt);
        this.sweep();
        this.checkWaveEnd();
      }
    } finally {
      stats.dmgMul = dmg;
      stats.rateMul = rate;
    }
  }
  variantTick(enemy, dt) {
    return variantTick(this, enemy, dt);
  }

  updateFeatures(dt) {
    updateFeatures(this, dt);
  }
  idle(dt) {
    return idle(this, dt);
  }

  updatePlayer(dt, input) {
    return updatePlayer(this, dt, input);
  }

  shotsCrossWalls() {
    return shotsCrossWalls(this);
  }

  canSee(enemy) {
    return canSee(this, enemy);
  }

  targetAim(enemy) {
    return targetAim(this, enemy);
  }

  assistAim(angle) {
    return assistAim(this, angle);
  }

  pickTarget() {
    return pickTarget(this);
  }

  shotOrigin(angle) {
    return shotOrigin(this, angle);
  }

  fire(angle, echo = null) {
    return fire(this, angle, echo);
  }

  dashHits() {
    return dashHits(this);
  }

  singularityTarget(input) {
    return singularityTarget(this, input);
  }

  useGadget(input) {
    return useGadget(this, input);
  }

  updateSingularities(dt) {
    return updateSingularities(this, dt);
  }

  fireBurst() {
    return fireBurst(this);
  }

  addNova(amount, raw = false) {
    return addNova(this, amount, raw);
  }

  logHit(src, dmg, chip, lethal) {
    return logHit(this, src, dmg, chip, lethal);
  }

  triggerReactivePulse() {
    return triggerReactivePulse(this);
  }

  tryDashGraze(distSq, hitR) {
    return tryDashGraze(this, distSq, hitR);
  }

  hurtPlayer(dmg, srcX, srcY, src, chip = false, contact = false) {
    return hurtPlayer(this, dmg, srcX, srcY, src, chip, contact);
  }

  spawnEnemy(type, x, y, opts = {}) {
    return spawnEnemy(this, type, x, y, opts);
  }

  spawnBoss(id) {
    return spawnBoss(this, id);
  }

  statusTick(enemy, dt) {
    return statusTick(this, enemy, dt);
  }

  chaseDir(enemy) {
    let player = this.player,
      dx = player.x - enemy.x,
      dy = player.y - enemy.y,
      dist = Math.hypot(dx, dy) || 1;
    this.cdx = dx / dist;
    this.cdy = dy / dist;
    if (enemy.los || dist < 2) return;
    let flow = this.arena.flow,
      cell = flow.idx(enemy.x, enemy.y),
      flowX = flow.dx[cell],
      flowY = flow.dy[cell];
    if (flowX !== 0 || flowY !== 0) {
      this.cdx = flowX;
      this.cdy = flowY;
    }
  }
  moveEnemy(enemy, dt) {
    let mul = (enemy.slowT > 0 ? (enemy.boss ? 0.7 : 0.55) : 1) * (enemy.rallyT > 0 ? 1.2 : 1),
      vx = enemy.vx,
      vy = enemy.vy;
    if (!enemy.leaping && this.arena.ice.length && !enemy.boss && this.arena.onIce(enemy.x, enemy.y)) {
      let grip = dampFactor(2.2, dt);
      enemy.svx = (enemy.svx ?? vx) + (vx - (enemy.svx ?? vx)) * grip;
      enemy.svy = (enemy.svy ?? vy) + (vy - (enemy.svy ?? vy)) * grip;
      vx = enemy.svx;
      vy = enemy.svy;
    } else {
      enemy.svx = vx;
      enemy.svy = vy;
    }
    enemy.x += (vx * mul + enemy.kx) * dt;
    enemy.y += (vy * mul + enemy.ky) * dt;
    let damp = dampFactor(7, dt);
    enemy.kx -= enemy.kx * damp;
    enemy.ky -= enemy.ky * damp;
    // Airborne enemies clear obstacles and only stop at the arena bounds.
    if (enemy.leaping) {
      const limX = this.arena.W - enemy.r - 0.15,
        limY = this.arena.H - enemy.r - 0.15;
      let hit = false;
      if (enemy.x < -limX) {
        enemy.x = -limX;
        hit = true;
      } else if (enemy.x > limX) {
        enemy.x = limX;
        hit = true;
      }
      if (enemy.y < -limY) {
        enemy.y = -limY;
        hit = true;
      } else if (enemy.y > limY) {
        enemy.y = limY;
        hit = true;
      }
      enemy.hitWall = hit;
    } else {
      enemy.hitWall = this.arena.resolve(enemy, enemy.r);
    }
  }
  separate() {
    let enemies = this.enemies;
    for (let i = 0; i < enemies.length; i++) {
      let enemy = enemies[i];
      if (!enemy.dead && !enemy.leaping) {
        SEP_SELF = enemy;
        this.hash.query(enemy.x, enemy.y, enemy.r, sepOther);
      }
    }
    SEP_SELF = null;
    for (let enemy of enemies) {
      if (!enemy.dead && !enemy.leaping) {
        this.arena.resolve(enemy, enemy.r);
      }
    }
  }
  contactDamage() {
    return contactDamage(this);
  }

  enemyDamageMultiplier(enemy, burnDt) {
    return enemyDamageMultiplier(this, enemy, burnDt);
  }

  hurtEnemy(enemy, dmg, dx, dy, knock, crit, src = "weapon", extra = null) {
    return hurtEnemy(this, enemy, dmg, dx, dy, knock, crit, src, extra);
  }

  burstCap(enemy, dmg) {
    return burstCap(this, enemy, dmg);
  }

  capPhase(enemy, dmg) {
    return capPhase(this, enemy, dmg);
  }

  credit(src, amount) {
    return credit(this, src, amount);
  }

  killEnemy(enemy) {
    return killEnemy(this, enemy);
  }

  addCombo(cx, cy) {
    return addCombo(this, cx, cy);
  }

  dropShards(x, y, amount) {
    return dropShards(this, x, y, amount);
  }

  mkPickup(kind, x, y, value) {
    return mkPickup(this, kind, x, y, value);
  }

  explode(x, y, radius, dmg, opts = {}) {
    return explode(this, x, y, radius, dmg, opts);
  }

  chainFrom(from, jumps, dmg, hits, src = "weapon", rebound = false) {
    return chainFrom(this, from, jumps, dmg, hits, src, rebound);
  }

  updatePBullets(dt) {
    return updatePBullets(this, dt);
  }

  probeHit(bullet, enemy, sx, sy, starSpear) {
    return probeHit(this, bullet, enemy, sx, sy, starSpear);
  }

  home(bullet, dt) {
    return home(this, bullet, dt);
  }

  bulletHit(bullet, enemy) {
    return bulletHit(this, bullet, enemy);
  }

  bulletBurst(bullet, enemy) {
    return bulletBurst(this, bullet, enemy);
  }

  bomblets(x, y, dmg) {
    return bomblets(this, x, y, dmg);
  }

  updateEBullets(dt) {
    return updateEBullets(this, dt);
  }

  shoot(x, y, angle, speed, dmg, opts = {}) {
    return shoot(this, x, y, angle, speed, dmg, opts);
  }

  updateOrbitals(dt) {
    return updateOrbitals(this, dt);
  }

  updateWingman(dt) {
    return updateWingman(this, dt);
  }

  updateTrails(dt) {
    return updateTrails(this, dt);
  }

  updateBeams(dt) {
    return updateBeams(this, dt);
  }

  beam(opts) {
    return beam(this, opts);
  }

  hazard(opts) {
    return hazard(this, opts);
  }

  updateHazards(dt) {
    updateHazards(this, dt);
  }
  pollenBurst(hazard) {
    return pollenBurst(this, hazard);
  }

  updatePickups(dt) {
    return updatePickups(this, dt);
  }

  placementReservations() {
    return placementReservations(this);
  }

  enemySpawnReservations() {
    return enemySpawnReservations(this);
  }

  queueEnemySpawn(type, options = {}) {
    return queueEnemySpawn(this, type, options);
  }

  updateMarkers(dt) {
    return updateMarkers(this, dt);
  }

  updateSpawns(dt) {
    return updateSpawns(this, dt);
  }

  sweep() {
    return sweep(this);
  }

  checkWaveEnd() {
    if (this.state === "fight") {
      if (
        this.planIdx >= this.plan.length &&
        !this.bossPending &&
        !this.championPending &&
        this.enemies.length === 0 &&
        this.markers.length === 0 &&
        (!this.goal || this.goal.done) &&
        this.waveT > 1.8
      ) {
        this.state = "cleared";
        this.stateT = 0;
        if (this.waveDmg === 0 && this.wave >= 8) {
          this.flawless++;
        }
        let boss = !!this.bossFor(this.wave);
        if (boss) {
          let player = this.player;
          player.hp = Math.min(this.stats.maxHp, player.hp + this.stats.maxHp * 0.3);
        }
        this.offerBoss = boss;
        this.offerKind = boss ? null : this.stopKind;
        if (!boss) this.payStop();
        if (this.burden && --this.burden.waves <= 0) this.burden = null;
        this.emit("cleared", { n: this.wave, boss: boss, flawless: this.waveDmg === 0 });
      }
    } else if (this.state === "cleared" && ((this.stateT > 1.2 && this.pickups.length === 0) || this.stateT > 2.7)) {
      for (let pickup of this.pickups) {
        if (pickup.dead) continue;
        if (pickup.kind === "shard") this.shards += pickup.v;
        if (pickup.kind === "heal") this.player.hp = Math.min(this.stats.maxHp, this.player.hp + pickup.v);
      }
      this.pickups.length = 0;
      this.singularities = [];
      resetBossCards(this);
      if (this.isFinalWave()) {
        this.state = "victory";
        this.stateT = 0;
        this.emit("victory");
      } else {
        this.beginChoice();
      }
    }
  }
};

export { World, rlStep };
