// Wave banners, introductions, tutorials and combat sound cues.
import { stepLabel } from "../data/biomes.js";
import { biomeVariants, eliteAffixes, RL_ENEMY_TIPS, enemyDefs, bossDefs } from "../data/enemies.js";
import { MUTATORS } from "../core/mutators.js";
import { upgradesById } from "../data/upgrades.js";
import { rlBiomeTitle } from "./ui.js";
import { touchInput } from "./input.js";
import { logError } from "../core/error-log.js";
import { stopInfo } from "./screens/road.js";
import { LAND_GOALS, GUARDIAN_MEMORY, STOP_KINDS } from "../data/road.js";
import { KEEPSAKES } from "../data/keepsakes.js";

// What to do in each fight of the road, under its name as it begins, and what its end means
const STOP_HINT = {
  ambush: () => "They come from every side",
  hunt: () => "Fell the champion",
  nests: (goal) => (goal.type === "mineCart" ? "Break all three carts" : "Break all three to stop the swarm"),
  gather: () => "Run down ten of them",
  lamps: () => "Stand by each lantern to light it",
  hold: (goal) => `Hold out for ${goal.secs} seconds`,
  rift: () => "Tougher enemies, finer crafts",
};
const GOAL_END = {
  lamps: "The rift here closes",
  hold: "The land falls quiet",
  nests: "Nothing more crawls out",
  gather: "Every light is safe",
  hunt: "The rest of the pack flees",
};

const BELL_TIP = touchInput
  ? "Tap BELL to throw a Gravity Bell. It pulls enemies together and bursts. It refills by itself."
  : "Press G to throw a Gravity Bell. It pulls enemies together and bursts. It refills by itself.";
const BELL_CRAFTS = ["extraBells", "wideBell", "fireBell", "bellBoost"];
const LOCKED_ACTIONS = ["gravityBell", "fireBurst"];

export function createRunFeedback({ store, game, input, overlay, renderer, sound, haptics, ui, awardBossMedal }) {
  const RL_INTRO = { queue: [], last: 0 };
  function rlIntroEvents(world) {
    if (game.tut) return; // the tutorial coach owns the screen on the first run
    // ... and the first one of each says what it does, once
    for (const ev of world.fx)
      if (ev.k === "spawn") {
        const variant = ev.variant && Object.values(biomeVariants).find((v) => v.id === ev.variant);
        if (variant) showTipOnce("var_" + variant.id, `${variant.name.toUpperCase()} enemies: ${variant.desc}`);
        const affix = ev.affix && eliteAffixes[ev.affix];
        if (affix) showTipOnce("aff_" + ev.affix, `${affix.name.toUpperCase()} elites: ${affix.desc}`);
      }
    for (const ev of world.fx) {
      if (
        (ev.k === "spawn" || ev.k === "champion" || (ev.k === "mend" && ev.type === "mossHealer")) &&
        RL_ENEMY_TIPS[ev.type] &&
        !store.data.seen["tip_enemy_" + ev.type] &&
        !RL_INTRO.queue.includes(ev.type)
      )
        RL_INTRO.queue.push(ev.type);
    }
    const now = performance.now();
    if (RL_INTRO.queue.length && now - RL_INTRO.last > 6500 && world.state === "fight") {
      const type = RL_INTRO.queue.shift(),
        seen = store.data.seen;
      seen["tip_enemy_" + type] = true;
      store.save("intro");
      RL_INTRO.last = now;
      ui.toast(`NEW · ${enemyDefs[type].name.toUpperCase()} — ${RL_ENEMY_TIPS[type]}`, "intro", 6200);
    }
  }

  let cardWave = 0,
    // Endless mutator gained on a biome's first wave is announced after the title card
    cardMutator = null;
  /* the banner and the cue of an Endless mutator */
  const waveAnnouncements = [];
  function announceMutator(ev) {
    const mutator = MUTATORS[ev.id];
    if (!mutator) return;
    ui.banner(
      `Modifier · ${mutator.name}${ev.level > 1 ? " " + "I".repeat(ev.level) : ""}`,
      mutator.desc,
      "warn",
      2600,
    );
    sound.play("mutator", ev.id);
  }
  function syncSoundMuffle() {
    const world = game.world,
      inGame = game.mode === "game" && !!world && !game.overShown,
      choosing =
        inGame && (game.chooseShown || game.interludeShown || world.state === "choose" || world.state === "interlude"),
      lowWard = inGame && world.player.alive && world.player.hp / Math.max(1, world.stats.maxHp) < 0.25;
    sound.setMuffleState?.({
      paused: !!(inGame && game.paused),
      choosing: !!choosing,
      lowWard: !!lowWard,
    });
  }
  /* What the sound engine needs every frame of a running world: player speed for movement foley. */
  function rlAudioState(world) {
    const fight = world.state === "fight" && !game.intro,
      player = world.player;
    sound.setState(fight ? Math.min(1, Math.hypot(player.vx, player.vy) / Math.max(1, world.stats.speed)) : null);
    syncSoundMuffle();
  }
  function handleWorldEvents(world) {
    rlAudioState(world);
    // 2.5.0 D: find the title cards of this frame before the banners are shown
    let card = null,
      boss = null;
    for (const ev of world.fx) {
      if (ev.k === "wave" && !ev.boss && (ev.n === 1 || world.biomeFor(ev.n - 1).id !== world.biomeFor(ev.n).id)) {
        card = ev;
      } else {
        if (ev.k === "boss" && bossDefs[ev.id]) {
          boss = ev;
        }
      }
    }
    // 2.5.0 B: the events of the new modules
    for (const ev of world.fx) {
      if (ev.k === "kit") {
        ui.toast(`Starter Pack · ${ev.ids.map((id) => upgradesById[id]?.name || id).join(", ")}`, "good hint", 3200);
      } else {
        if (ev.k === "barrier") {
          ui.banner("Emergency Shield", "Low HP — shield activated", "good", 1400);
        }
      }
    }
    for (let ev of world.fx)
      switch (ev.k) {
        case "wave": {
          // Never for a run that has ended (see runFrame)
          if (!game.overShown) game.saveCheckpoint("wave");
          let biome = world.biomeFor(ev.n);
          let newBiome = ev.n === 1 || world.biomeFor(ev.n - 1).id !== biome.id;
          if (renderer) {
            if (newBiome) renderer.clearTransient();
            renderer.resetCamera();
          }
          // the stop's own name, and what to do there
          const stop = stopInfo(ev.stop || "fight", biome.id);
          const hint = STOP_HINT[ev.stop]?.(LAND_GOALS[biome.id]?.[ev.stop]);
          ui.banner(
            stop.name,
            ev.boss ? "Guardian" : newBiome ? rlBiomeTitle(biome) : hint || (world.endless ? "Endless" : ""),
            ev.boss ? "boss" : ev.stop === "rift" ? "warn" : "",
            ev.boss ? 3e3 : hint ? 2.8e3 : 2e3,
          );
          if (!ev.boss && world.arena.ice.length) {
            showTipOnce("ice", "Snow Ridge: the floor is icy and slippery \u2014 enemies slide on it too.");
          }
          if (!ev.boss && world.arena.acid.length) {
            showTipOnce("acid", "Acid pools drain your HP \u2014 but enemies standing in them take 25% more damage.");
          }
          if (!ev.boss && world.arena.portals.length) {
            showTipOnce("portal", "Portals warp you across the arena. Shots fly through them too.");
          }
          if (!ev.boss && world.arena.devils && world.arena.devils.length) {
            showTipOnce("devil", "Whirlwinds pull you off course. Dash clear when they drift close.");
          }
          sound.setMusic(ev.boss ? "quiet" : "fight", biome.id, !newBiome && !ev.boss);
          if (ev.n === 2) {
            showTipOnce(
              "dash",
              touchInput
                ? "Tip: DASH dodges through attacks \u2014 you cannot be hit during it."
                : "Tip: SPACE or right-click dashes \u2014 you cannot be hit during a dash.",
            );
          }
          if (ev.n === 4) {
            showTipOnce("gravityBell", BELL_TIP);
          }
          if (ev.n === 3) {
            showTipOnce(
              "aim",
              touchInput
                ? "Tip: drag the right side to aim yourself. Holding it fires at the nearest enemy."
                : "Tip: hold the left mouse button to aim and fire at the cursor.",
            );
          }
          break;
        }
        case "gadgetReady":
          ui.actionFlash("gravityBell", "pop");
          break;
        // The Lantern Road (core/road.js, core/goals.js)
        case "stop":
          if (ev.mystery)
            ui.toast(
              `The unknown path leads to: ${stopInfo(ev.kind, world.biomeFor(world.wave + 1).id).name}`,
              "hint",
              3200,
            );
          if (!STOP_KINDS[ev.kind]?.fight) sound.setMusic("quiet", world.biomeFor(world.wave + 1).id);
          break;
        case "memory":
          ui.toast(GUARDIAN_MEMORY[ev.guardian]?.[ev.way] || "", ev.way === "take" ? "warn" : "good", 5200);
          break;
        case "lampLit":
          ui.banner(`Lantern ${ev.n} of ${ev.of}`, ev.n === ev.of ? "" : "Find the next one", "good", 1300);
          break;
        case "nestBroken":
          if (ev.n < ev.of) ui.banner(`${ev.n} of ${ev.of} broken`, "", "good", 1200);
          break;
        case "goalDone":
          ui.banner(stopInfo(ev.kind, ev.land).name, GOAL_END[ev.kind], "good", 2200);
          game.slowMo = Math.max(game.slowMo, 0.6);
          break;
        case "treasure":
          ui.toast(`A forgotten cache: +${ev.shards} shards. Choose a craft from it.`, "gold", 3600);
          break;
        case "spoils":
          ui.toast(`As the map promised: +${ev.shards} shards`, "gold", 2600);
          break;
        case "charm":
          ui.toast(`A keepsake of this land: ${KEEPSAKES[ev.id].name}`, "gold", 3600);
          break;
        case "gadgetDeny":
          ui.actionFlash("gravityBell", "deny");
          break;
        case "boss":
          // The boss track starts on the spot, at the camera pan
          sound.setMusic("boss", world.biomeFor(world.wave).id);
          showTipOnce("boss", "Guardians show every attack before it lands. Leave the marked ground and beams.");
          if (world.player.alive && world.boss && renderer) {
            game.intro = { t: 0 };
            renderer.focusOn(world.boss.x, world.boss.y);
            input.settle();
          } else {
            ui.banner(ev.name, ev.title, "boss", 2600);
          }
          break;
        case "novaReady":
          showTipOnce(
            "fireBurst",
            touchInput
              ? "Fire Burst is charged \u2014 tap BURST to unleash a wide shockwave."
              : "Fire Burst is charged \u2014 press E to unleash a wide shockwave.",
          );
          break;
        case "cleared":
          ui.banner(
            ev.boss ? "Guardian Defeated" : "Cleared",
            ev.flawless ? "Flawless" : stepLabel(ev.n, world.endless),
            "good",
            1500,
          );
          // the boss track resolves first: switching to "quiet" while it still played cut it in 25 ms and the
          // bossDown event (handled later in the same frame) found nothing left to resolve
          if (ev.boss) sound.bossEnd();
          sound.setMusic("quiet", world.arena.biome.id);
          if (!ev.boss) {
            game.slowMo = Math.max(game.slowMo, 0.45);
          }
          break;
        case "hurt":
          if (!ev.chip) {
            ui.hurtFlash();
            overlay.addHurt(world, ev.sx, ev.sy);
          }
          break;
        case "champion":
          ui.banner(
            "Champion",
            `A ${enemyDefs[ev.type].name} rallies the pack \u2014 nearby enemies move faster`,
            "warn",
            2200,
          );
          showTipOnce("champion", "Champions bolster nearby enemies. Defeat the champion to break the aura.");
          break;
        case "championDown":
          ui.banner("Champion Defeated", "Pack aura broken", "good", 1400);
          game.slowMo = Math.max(game.slowMo, 0.5);
          break;
        case "bossAtk":
          overlay.callout(ev.atk, ev.id);
          break;
        case "offer":
          if (!game.overShown) {
            store.data.run = world.snapshot();
            store.save("offer");
          }
          break;
        case "maxed":
          ui.toast(`No crafts available · ${ev.heal > 0 ? `+${ev.heal} HP · ` : ""}+${ev.shards} shards`, "gold", 3500);
          break;
        case "combo":
          ui.comboPop(ev.n, ev.bonus);
          break;
        case "pick":
          if (ev.evo) {
            ui.banner("Master Craft", upgradesById[ev.id].name, "good", 1800);
          }
          break;
        case "dash":
          if (game.tut?.step === 2) {
            game.tut.dashed = true;
          }
          break;
        case "enrage":
          ui.banner("Phase 2", "The Guardian speeds up", "warn", 1400);
          break;
        case "mutator":
          if (world.wave === 1 || world.biomeFor(world.wave - 1).id !== world.biomeFor(world.wave).id)
            cardMutator = { ...ev, wave: world.wave };
          else announceMutator(ev);
          break;
        case "phase":
          ui.banner(`Phase ${ev.n}`, ev.n === 2 ? "The arena shifts" : "Final phase!", "warn", 1600);
          break;
        case "bossDown":
          game.slowMo = 1.1;
          if (world.player.alive) awardBossMedal(ev, world);
          break;
        case "revive":
          ui.banner("Second Chance", "Back in the fight!", "good", 1600);
          break;
        case "die":
          game.slowMo = 0.55;
          sound.setMusic("off");
          break;
        case "victory":
          sound.setMusic("victory", world.arena.biome.id);
          break;
      }
    // 2.5.0 D: show the title cards
    try {
      if (card) {
        ui.biomeCard(world.biomeFor(card.n), card.n);
        cardWave = card.n;
      }
      if (boss) {
        ui.bossCard(boss.id, world.biomeFor(world.wave));
      }
      // the biome card stays for the first BIOME_CARD_TIME s of its wave (game time), the boss card for the
      // camera pan; then they fade. An Endless mutator gained on a biome's first wave is announced after the card.
      const hold = ui.cardHold;
      if (
        hold &&
        (hold.kind === "boss"
          ? !game.intro
          : world.wave !== cardWave || world.state !== "fight" || world.waveT >= BIOME_CARD_TIME)
      ) {
        ui.releaseTitleCard();
        const wave = cardWave;
        const mut = hold.kind === "biome" && cardMutator && cardMutator.wave === world.wave ? cardMutator : null;
        if (hold.kind === "biome") cardMutator = null;
        if (mut) waveAnnouncements.push({ world, wave, at: world.waveT + 0.45, mutator: mut });
      }
      while (waveAnnouncements.length) {
        const notice = waveAnnouncements[0];
        if (notice.world !== world || world.state !== "fight" || notice.wave !== world.wave) {
          waveAnnouncements.shift();
          continue;
        }
        if (game.paused || world.waveT < notice.at) break;
        waveAnnouncements.shift();
        if (notice.mutator) announceMutator(notice.mutator);
      }
    } catch (err) {
      logError("titlecard", err);
    }
  }
  // 1.5 s -> 3 s, so the camera pan and the boss card can be read (the world stands still meanwhile)
  const BOSS_INTRO_TIME = 3;
  // How long the biome card stays, in game seconds of its wave (was 1.6)
  const BIOME_CARD_TIME = 3.5;
  function updateBossIntro(dt, world) {
    let intro = game.intro;
    intro.t += dt;
    if (renderer) {
      renderer.focusK = intro.t / BOSS_INTRO_TIME;
    }
    if (intro.t >= BOSS_INTRO_TIME || !world.boss) {
      game.intro = null;
      if (renderer) {
        renderer.focusOn(null);
      }
      if (world.boss) {
        world.boss.spawnT = Math.min(world.boss.spawnT, 0.1);
      }
      input.settle();
      game.acc = 0;
    }
  }
  let heartbeatTimer = 0;
  function updateHeartbeat(dt, world) {
    let player = world.player;
    if (world.state !== "fight" || !player.alive || player.hp / world.stats.maxHp >= 0.25) {
      heartbeatTimer = 0;
      return;
    }
    heartbeatTimer -= dt;
    if (heartbeatTimer <= 0) {
      heartbeatTimer = 0.95;
      sound.play("heart");
      haptics?.pulse("heart");
    }
  }
  const moveTip = touchInput ? "Drag the left side to move." : "Move with W A S D or the arrow keys.";
  const aimTips = touchInput
    ? ["Drag the right side to aim and fire.", "Auto-fire is on. Drag the right side to aim yourself."]
    : ["Hold the left mouse button to aim and shoot.", "Auto-fire is on. Hold the left mouse button to aim yourself."];
  const dashTip = touchInput
    ? "Tap DASH to dodge the ring before it fills."
    : "Press SPACE or right-click to dash before the ring fills.";
  const shardsTip = "Pick up shards to spend in the Workshop at camp.";
  const tutorialTips = [moveTip, "", dashTip, shardsTip];

  function updateTutorial(dt, world) {
    const tut = game.tut;
    if (!tut) return;
    tut.t += dt;
    if (world.state !== "fight" || (tut.step === 3 && tut.t > 3.2)) {
      game.tut = null;
      world.hold = false;
      ui.coach(null);
      const seen = store.data.seen;
      seen.tutorial = true;
      seen.tip_dash = true;
      seen.tip_aim = true;
      store.save("tutorial");
      return;
    }
    const { player } = world;
    if (tut.step === 0) {
      if (Math.hypot(player.vx, player.vy) > 2) tut.moved += dt;
      if (tut.moved >= 0.32 || tut.t > 8) {
        tut.step = 1;
        tut.t = 0;
        tut.k0 = world.kills;
        world.hold = false;
        world.groupT = 0;
      }
    } else if (tut.step === 1) {
      const kills = world.kills - tut.k0;
      if (kills >= 4 || (kills > 0 && player.manual && player.firing) || tut.t > 10) {
        tut.step = 2;
        tut.t = 0;
        world.hazard({
          x: player.x,
          y: player.y,
          r: 2.35,
          delay: Math.max(1.55, player.dashCdT + 0.9),
          dmg: 0,
          kind: "dashPractice",
        });
      }
    } else if (tut.step === 2 && (tut.dashed || tut.t > 6)) {
      tut.step = 3;
      tut.t = 0;
    }
    const tip = tut.step === 1 ? aimTips[store.data.settings.autoFire !== false ? 1 : 0] : tutorialTips[tut.step];
    ui.coach(tut.step, tutorialTips.length, tip);
  }
  function showTipOnce(key, text) {
    let seen = store.data.seen;
    if (!seen["tip_" + key]) {
      seen["tip_" + key] = true;
      store.save("tip");
      ui.toast(text, "hint", 5200);
      if (LOCKED_ACTIONS.includes(key)) {
        syncActionLocks();
        ui.actionFlash(key, "pop");
      }
    }
  }
  /* 5.15.0: until its tip has explained it, the BELL and BURST buttons stay hidden and their keys do nothing, so a
     new player meets them one at a time (Bell at wave 4, Burst when it first charges). Returning players are not
     affected: the tips are already seen. The buttons keep their place (visibility), so the touch layout is unchanged. */
  const isLocked = (key) => LOCKED_ACTIONS.includes(key) && !store.data.seen["tip_" + key];
  input.isLocked = isLocked;
  function syncActionLocks() {
    const hudEl = typeof document !== "undefined" && document.getElementById("hud");
    for (const key of LOCKED_ACTIONS) hudEl?.classList.toggle("lock-" + key, isLocked(key));
  }
  // Cached; it is read every frame and getComputedStyle forces a style recalculation on phones.
  // The insets only change with the window size, so the cache is keyed on it (and refreshed every 2 s).

  // A new player who picks a bell craft before the bell has been introduced gets the bell with it
  const learnCraft = (id) => BELL_CRAFTS.includes(id) && showTipOnce("gravityBell", BELL_TIP);

  function resetRunFeedback() {
    syncActionLocks();
    RL_INTRO.queue.length = 0;
    RL_INTRO.last = 0;
    cardWave = heartbeatTimer = 0;
    cardMutator = null;
    waveAnnouncements.length = 0;
  }
  return {
    syncSoundMuffle,
    learnCraft,
    rlIntroEvents,
    handleWorldEvents,
    updateBossIntro,
    updateHeartbeat,
    updateTutorial,
    resetRunFeedback,
  };
}
