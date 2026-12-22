// Web Audio lifecycle, track transitions and the score scheduler.
import { preloadPhysicalAudio } from "./physical-voices.js";
import { preloadInstrumentAudio } from "./instrument-sampler.js";
import { preloadAmbienceAudio } from "./ambience-sampler.js";
import { preloadSoundscapeAudio, setBiomeRoom } from "./soundscape.js";
import { preloadLocalAudio } from "./local.js";
import {
  AMB_REF,
  BOSS_WARNING_VOICES,
  THREAT_WARNING_VOICES,
  KEY_SOUNDS,
  SFX_ROOM,
  MUSIC_DUCK,
  SFX_ROOM_BIOME,
  QUIET_FADE,
  RING_OUT,
  SWAP_FADE,
  MASTER_LEVEL,
  trackInfo,
} from "./sound-data.js";
import { buildGraph, _wantMuffle, _syncMuffle, setMuffleState, setVolumes, mixFor } from "./audio-graph.js";
import { logError } from "../core/error-log.js";
import { PLACE, placeTick } from "./place.js";
import { holdParam, replaceMusicEffects } from "./audio-effects.js";
import { claim, _cleanupVoice, tone, envelope, noise, route, logMusic, pumpDip } from "./voice-pool.js";
import { musicImpact, scoreBiomes, musicTrack, musicResolve, musicPhase, playScore } from "./score.js";
import { _cozyChime, consume } from "./event-router.js";
import { setState, startMusicBed, stopMusicBed, startTone, stopTone, syncTone, syncAudio } from "./beds.js";

const SoundEngine = class {
  constructor() {
    preloadPhysicalAudio();
    preloadInstrumentAudio();
    preloadAmbienceAudio();
    preloadSoundscapeAudio();
    preloadLocalAudio();
    this.ctx = null;
    this.ok = typeof window < "u" && !!(window.AudioContext || window.webkitAudioContext);
    this.sfxVol = 0.8;
    this.musVol = 0.45;
    // The sounds of the place have their own volume and bus (Settings > Ambience): the hazards
    // and the far sounds of the biome (audio/place.js); the atmospheres of the music follow it too (atmos)
    this.ambVol = AMB_REF;
    this.ambBus = null;
    this.atmos = null;
    this.atmosPump = null;
    this.curBus = null;
    this.placeSt = null;
    this.last = Object.create(null);
    this.mode = "off";
    this.biome = "blossomMeadow";
    this.step = 0;
    this.nextT = 0;
    this.timer = null;
    this.combo = 0;
    this.comboT = 0;
    this.intensity = 0;
    this.want = 0;
    this.cycle = 0;
    // Voice registry (limit), boss music mix
    this.voices = [];
    this.musicVoiceList = [];
    this.curPri = 1;
    this.simT = null;
    this.maxEnd = 0;
    this.dropped = 0;
    this.soundVoices = 0;
    this.offline = false;
    this.bossMix = 0;
    this.bossOver = false;
    // A room tone whose build threw backs off for 10 s before retrying (startTone)
    this.deadTone = Object.create(null);
    // Audio time of the last failed track start (syncTrack backs off 2 s before retrying)
    this.trackFailT = 0;
    this.schedFails = 0;
    this.liveT = -1e9;
    this.speed = null;
    // Music ducking and counters of the music notes (the tests check that none is dropped)
    this.duckGain = null;
    this.duckT = -1e9;
    this.duckDepth = 0;
    // The last tick of every slider preview, per bus (see previewBus)
    this.previewT = {};
    this.musicScheduled = 0;
    this.musicSkipped = 0;
    // The music tracks: what plays now, the boss heat (0 calm, 1 after a phase change,
    // 2 enraged), the stage buses and the counters of the voice budget
    this.playKind = "off";
    this.playBiome = "blossomMeadow";
    this.heat = 0;
    this.jump = false;
    this.fade = null;
    this.musicPeak = 0;
    this.musicShed = 0;
    this.musicLog = null;
    // The music processing (see buildGraph) and the place of a track kept over a pause (held)
    this.glue = null;
    this.makeup = null;
    this.musLevel = null;
    this.pump = null;
    this.verbIn = null;
    this.mbed = null;
    this.held = null;
    this.resumeWanted = false;
    this.sampleRetryAt = 5;
    this.sampleRetries = 0;
    this.sampleRetry = null;
    this.lowWard = false;
    this.muffleState = { paused: false, choosing: false, lowWard: false };
    this._muffleWant = 18000;
    // Where the sounds are: the pan and distance attenuation of the event being played (from its x/y relative
    // to the listener) and its room send (SFX_ROOM)
    this.curPan = 0;
    this.curAtten = 1;
    this.curRev = 0;
    this.sfxVerbIn = null;
    this.sfxVerbOut = null;
  }
  setIntensity(level) {
    this.want = Math.max(0, Math.min(1, level || 0));
  }
  unlock() {
    if (this.ok)
      try {
        if (!this.ctx) {
          this.init();
        }
        return this.resume(true);
      } catch (err) {
        this.fail(err);
      }
  }
  init() {
    try {
      if (navigator.audioSession) {
        navigator.audioSession.type = "ambient";
      }
    } catch {}
    let AudioCtx = window.AudioContext || window.webkitAudioContext,
      ctx = new AudioCtx({ latencyHint: "interactive" });
    try {
      this.buildGraph(ctx);
    } catch (err) {
      // A half-built graph is worse than none (a missing bus would make every later
      // call throw): drop it so the next gesture retries init() from scratch, and close the
      // context. buildGraph sets this.ctx first, so it has to be cleared again here.
      this.ctx = null;
      try {
        ctx.close();
      } catch {}
      throw err;
    }
    let unlocker = ctx.createBufferSource();
    unlocker.buffer = ctx.createBuffer(1, 1, 22050);
    unlocker.connect(ctx.destination);
    unlocker.start(0);
    this.audioStarted = ctx.state === "running";
    ctx.addEventListener("statechange", () => {
      if (this.ctx !== ctx) return;
      if (this.suspendRequested || document.hidden) {
        if (ctx.state === "running") this.suspend();
        return;
      }
      if (ctx.state === "running") {
        this.audioStarted = true;
        this.startScheduler();
      } else if (this.audioStarted && (ctx.state === "suspended" || ctx.state === "interrupted")) {
        this.resume();
        this.onAudioResumeNeeded?.();
      }
    });
  }
  buildGraph(ctx, opts = {}) {
    return buildGraph(this, ctx, opts);
  }

  _wantMuffle() {
    return _wantMuffle(this);
  }

  _syncMuffle() {
    return _syncMuffle(this);
  }

  setMuffleState(opts = {}) {
    return setMuffleState(this, opts);
  }

  /* the noise buffer of a colour ("pink", "brown"; anything else: the white noise of the sounds) */
  noiseOf(color) {
    return color === "pink" ? this.pinkBuf : color === "brown" ? this.brownBuf : this.noiseBuf;
  }
  /* a looping noise source of the beds, started somewhere in its buffer */
  noiseLoop(rate, color, now) {
    let node = this.ctx.createBufferSource();
    node.buffer = this.noiseOf(color);
    node.loop = true;
    node.playbackRate.value = rate;
    node.start(now, Math.random() * Math.max(0, node.buffer.duration - 0.5));
    return node;
  }
  /* Test hook: run the engine on an OfflineAudioContext (no scheduler, always "running"). */
  attach(ctx, opts) {
    this.offline = true;
    this.buildGraph(ctx, opts);
  }
  live() {
    return !!this.ctx && (this.offline || this.ctx.state === "running");
  }
  nowT() {
    return this.simT != null ? this.simT : this.ctx.currentTime;
  }
  fail(err) {
    if (!this.failed) {
      logError("audio", err);
    }
    this.failed = true;
  }
  setVolumes(sfx, music, ambience) {
    return setVolumes(this, sfx, music, ambience);
  }

  /* One sound of the place (audio/place.js) at level a.g and pan a.pan, on the ambience bus */
  placePlay(id, a) {
    if (!this.live() || this.ambVol <= 0 || !PLACE[id]) return;
    try {
      PLACE[id](this, a);
    } catch (err) {
      this.fail(err);
    }
  }
  /* The sounds of the place of a running fight (main.js calls it every frame; see audio/place.js) */
  place(world, dt) {
    if (!this.live() || this.ambVol <= 0 || !world || !world.arena) return;
    try {
      placeTick(this, world, dt);
    } catch (err) {
      this.fail(err);
    }
  }
  suspend() {
    try {
      const ctx = this.ctx;
      if (this.suspendRequested && (this.suspendTimer || ctx?.state !== "running")) return;
      this.suspendRequested = true;
      if (this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
      if (ctx?.state === "running" && !this.offline) {
        const gain = this.master.gain,
          now = ctx.currentTime;
        holdParam(gain, now);
        gain.linearRampToValueAtTime(0.0001, now + 0.04);
        this.suspendTimer = setTimeout(() => {
          this.suspendTimer = null;
          if (this.suspendRequested && this.ctx === ctx) ctx.suspend().catch(() => {});
        }, 45);
      }
    } catch {}
  }
  resume(fromGesture = false) {
    try {
      const ctx = this.ctx;
      const wasSuspending = this.suspendRequested;
      this.suspendRequested = false;
      if (this.suspendTimer) {
        clearTimeout(this.suspendTimer);
        this.suspendTimer = null;
      }
      if (!ctx || this.offline || ctx.state === "closed") return;
      if (wasSuspending || fromGesture) this.retrySampleBanks(true);
      if (ctx.state !== "running" || wasSuspending) {
        const gain = this.master.gain,
          now = ctx.currentTime;
        holdParam(gain, now);
        if (!wasSuspending) gain.setValueAtTime(0.001, now);
        gain.linearRampToValueAtTime(MASTER_LEVEL, now + 0.045);
      }
      if (ctx.state === "running") {
        this.audioStarted = true;
        this.startScheduler();
        return;
      }
      if (this.resumePending && !fromGesture) return this.resumePending;
      const pending = ctx
        .resume()
        .then(
          () => {
            if (this.ctx === ctx && ctx.state === "running" && !this.suspendRequested && !document.hidden) {
              this.audioStarted = true;
              this.startScheduler();
            }
          },
          () => {},
        )
        .finally(() => {
          if (this.resumePending === pending) this.resumePending = null;
        });
      this.resumePending = pending;
      return pending;
    } catch {}
  }
  claim(pri, start, end, opt) {
    return claim(this, pri, start, end, opt);
  }

  _cleanupVoice(voice) {
    return _cleanupVoice(this, voice);
  }

  tone(freq, dur, wave, vol, opts = {}) {
    return tone(this, freq, dur, wave, vol, opts);
  }

  envelope(amp, start, dur, vol, opts) {
    return envelope(this, amp, start, dur, vol, opts);
  }

  noise(dur, vol, opts = {}) {
    return noise(this, dur, vol, opts);
  }

  route(amp, opts, voice = null) {
    return route(this, amp, opts, voice);
  }

  mixFor(kind, immediate = false) {
    return mixFor(this, kind, immediate);
  }

  logMusic(voice, kind, pitch, vol, opts) {
    return logMusic(this, voice, kind, pitch, vol, opts);
  }

  pumpDip(at = 0, depth = 0.25) {
    return pumpDip(this, at, depth);
  }

  gate(key, gap) {
    const now = this.nowT();
    if (this.last[key] != null && now - this.last[key] < gap) return false;
    this.last[key] = now;
    return true;
  }
  play(id, arg, bossWarning = false) {
    if (!this.live() || this.sfxVol <= 0) return;
    const warning = bossWarning || BOSS_WARNING_VOICES.has(id) || THREAT_WARNING_VOICES.has(id);
    const atten = this.curAtten ?? 1;
    const uiClean =
      id === "click" ||
      id === "hover" ||
      id === "deny" ||
      id === "offer" ||
      id === "pick" ||
      id === "evolve" ||
      id === "reroll" ||
      id === "seal" ||
      id === "buy" ||
      id === "interlude" ||
      id === "storyPage" ||
      id === "waysideHello" ||
      id === "keepsake" ||
      id === "milestone" ||
      id === "equip" ||
      id === "victory" ||
      id === "bossCleared" ||
      id === "cleared";
    const prevBus = this.curBus;
    if (uiClean && this.uiBus && !prevBus) this.curBus = this.uiBus;
    this.curPri = warning || KEY_SOUNDS.has(id) ? 2 : 1;
    this.curRev = SFX_ROOM[id] || 0;
    try {
      const before = this.soundVoices;
      this._play(id, arg);
      if (this.soundVoices === before) return;
      const dramatic =
        id === "fireBurst" || id === "bOverdrive" || id === "bossIntro" || id === "enrage" || bossWarning;
      const baseDepth = dramatic ? 0.29 : warning ? 0.15 : MUSIC_DUCK[id] || 0;
      const depth = baseDepth * (dramatic ? 1 : atten);
      if (depth) this.duck(depth, dramatic ? 0.35 : 0.08);
    } catch (err) {
      this.fail(err);
    } finally {
      this.curBus = prevBus;
      this.curPri = 1;
      this.curRev = 0;
    }
  }
  /* The volume sliders of Settings preview their bus at the level just set. */
  previewBus(bus, weapon) {
    if (!this.live()) return;
    if (bus === "sfx" && this.sfxVol <= 0) return;
    if (bus === "music" && this.musVol <= 0) return;
    let now = this.nowT(),
      gap = bus === "music" ? 0.5 : 0.22;
    if (now - (this.previewT[bus] ?? -1e9) < gap) return;
    this.previewT[bus] = now;
    const prevBus = this.curBus;
    try {
      if (bus === "sfx") {
        if (this.uiBus) this.curBus = this.uiBus;
        this.play(weapon || "lanternGun");
      } else if (bus === "music") musicImpact(this, this.wantBiome(), 0);
    } catch (err) {
      this.fail(err);
    } finally {
      this.curBus = prevBus;
    }
  }
  /* Sidechain ducking: light 80ms dip on routine hits, and -3 dB (~0.29 depth) for 0.35s on
     boss callouts, Bell-Censer tolls, and Fire Burst so major cues command the mix cleanly. */
  duck(depth, holdSec = 0.08) {
    let gain = this.duckGain;
    if (!gain) return;
    let now = this.ctx.currentTime;
    if (now - this.duckT < 0.1 && depth <= this.duckDepth) return;
    this.duckT = now;
    this.duckDepth = depth;
    const clamped = Math.min(0.29, depth);
    try {
      holdParam(gain.gain, now);
      gain.gain.setTargetAtTime(1 - clamped, now, 0.014);
      gain.gain.setTargetAtTime(1, now + holdSec, holdSec > 0.2 ? 0.14 : 0.07);
    } catch {}
    if (this.ambDuck) {
      let room = this.ambDuck.gain;
      holdParam(room, now);
      room.setTargetAtTime(1 - Math.min(0.42, clamped * 1.5), now, 0.016);
      room.setTargetAtTime(1, now + holdSec, 0.3);
    }
  }
  _play(id, arg) {
    this.physical.play(this, id, arg);
    this._cozyChime(id, arg);
  }
  _cozyChime(id, arg) {
    return _cozyChime(this, id, arg);
  }

  consume(events, listener) {
    return consume(this, events, listener);
  }

  /* Mode "fight" is the calm theme of the biome, "boss" its boss track. The boss track starts on the
     spot (main.js calls this when the boss appears, at the camera pan), not with the wave. */
  /* resume: back from the pause menu (the track goes on where it was instead of starting again) */
  setMusic(mode, biome, resume) {
    if (mode === "boss" && !resume) this.bossOver = false;
    this.resumeWanted = !!resume;
    this.mode = mode;
    if (mode === "fight" || mode === "boss") {
      if (this.muffleState) {
        this.muffleState.paused = false;
        if (!resume) {
          this.muffleState.choosing = false;
          this.lowWard = this.muffleState.lowWard = false;
        }
      }
    } else if (mode === "off" || mode === "quiet" || mode === "victory" || mode === "defeat") {
      this.lowWard = false;
      if (this.muffleState) this.muffleState = { paused: false, choosing: false, lowWard: false };
    }
    if (biome) {
      this.biome = biome;
      if (this.sfxVerbOut && SFX_ROOM_BIOME[biome]) {
        if (this.offline) this.sfxVerbOut.gain.setTargetAtTime(SFX_ROOM_BIOME[biome], this.ctx.currentTime, 0.3);
        else setBiomeRoom(this, biome);
      }
    }
    this.syncTrack();
    this._syncMuffle();
    this.resumeWanted = false;
  }
  /* The boss is dead: the boss track resolves (a last hit) and stays quiet until the next wave. */
  bossEnd() {
    this.bossOver = true;
    this.syncTrack();
  }
  /* the boss changes its phase or enrages: the track jumps back to its drop with more layers */
  bossPush(level) {
    if (this.playKind !== "boss" || level <= this.heat) return;
    this.heat = level;
    this.jump = true;
    if (this.live() && this.musVol > 0) musicPhase(this, this.playBiome, 0);
  }
  /* what should play now: "off", "quiet", "menu", "fight" (calm), "boss", "victory", or "defeat" */
  wantKind() {
    if (this.mode === "boss") return this.bossOver ? "quiet" : "boss";
    return this.mode;
  }
  wantBiome() {
    return scoreBiomes.includes(this.biome) ? this.biome : "blossomMeadow";
  }
  /* Called when the wanted track changes: restarts the step counter on the spot, cuts the notes that were
     already scheduled for the old track and plays the transition. */
  syncTrack() {
    let ctx = this.ctx;
    if (!ctx || !this.fade) return;
    let kind = this.wantKind(),
      biome = this.wantBiome();
    if (kind === this.playKind && biome === this.playBiome) return;
    if (this.trackFailT && ctx.currentTime - this.trackFailT < 2) return;
    let from = this.playKind,
      track =
        kind === "fight" || kind === "boss" || kind === "menu" || kind === "victory" || kind === "defeat"
          ? musicTrack(kind, biome)
          : null;
    if ((from === "fight" || from === "boss") && (kind === "menu" || kind === "quiet"))
      this.held = { kind: from, biome: this.playBiome, step: this.step, cycle: this.cycle, heat: this.heat };
    let held = this.held,
      resumed = !!held && this.resumeWanted && held.kind === kind && held.biome === biome;
    let prev = {
      kind: this.playKind,
      biome: this.playBiome,
      step: this.step,
      cycle: this.cycle,
      heat: this.heat,
      jump: this.jump,
      held: this.held,
    };
    if (kind !== "menu" && kind !== "quiet") this.held = null;
    this.playKind = kind;
    this.playBiome = biome;
    this.step = resumed ? held.step : 0;
    this.cycle = resumed ? held.cycle : 0;
    this.heat = resumed ? held.heat : 0;
    this.jump = false;
    try {
      let now = ctx.currentTime,
        gain = track ? track.gain : 1;
      this.cutScheduled(now);
      const delay = track ? Math.max(0.16, Math.min(0.92, (60 / track.bpm) * 0.75)) : 0.28;
      // A track that ends into silence (a cleared wave, the pause of a boss wave) rings out instead of stopping:
      // its last notes and its room fade over RING_OUT while the biome's own clear cue sounds over it. A change to
      // another track (pause menu, quit, defeat) fades the old one over SWAP_FADE before the new one comes in.
      const playing = (k) => k === "fight" || k === "boss" || k === "menu" || k === "victory" || k === "defeat";
      const ringOut = !resumed && playing(from) && (kind === "quiet" || kind === "off");
      // boss -> fight/quiet keeps its own resolve below; boss -> menu (pausing in a boss fight) fades like any swap
      const swap =
        !resumed &&
        playing(from) &&
        !!track &&
        kind !== "boss" &&
        from !== kind &&
        (from !== "boss" || kind === "menu");
      this.quietOld(now, delay, ringOut ? RING_OUT : swap ? SWAP_FADE : resumed ? 0.3 : QUIET_FADE, ringOut);
      this.nextT = now + 0.03;
      const fadeGain = this.fade.gain;
      if (fadeGain.cancelAndHoldAtTime) fadeGain.cancelAndHoldAtTime(now);
      else {
        const curFade = Math.max(0.0001, fadeGain.value);
        fadeGain.cancelScheduledValues(now);
        fadeGain.setValueAtTime(curFade, now);
      }
      this.mixFor(kind);
      this.stopMusicBed();
      if (track) this.startMusicBed(kind, biome);
      if (resumed) {
        // back from the pause menu: its tune steps aside over 0.3 s (instead of a 25 ms cut), the fight goes on
        fadeGain.linearRampToValueAtTime(0.0001, now + 0.3);
        fadeGain.linearRampToValueAtTime(gain, now + 0.9);
        this.nextT = now + 0.3;
      } else if (from === "boss" && (kind === "fight" || (kind === "quiet" && this.bossOver))) {
        fadeGain.linearRampToValueAtTime(0.0001, now + 0.9);
        if (kind === "fight") fadeGain.linearRampToValueAtTime(gain, now + 4.1);
        this.nextT = now + 0.9;
        if (this.live() && this.musVol > 0) musicResolve(this, biome, 0);
      } else if (ringOut) {
        // an exponential tail, like a held chord let go: half gone after about 0.5 s, silent by RING_OUT
        fadeGain.setTargetAtTime(0.0001, now, RING_OUT / 5);
      } else if (swap) {
        fadeGain.linearRampToValueAtTime(0.0001, now + SWAP_FADE);
        fadeGain.linearRampToValueAtTime(gain, now + SWAP_FADE + 0.7);
        this.nextT = now + SWAP_FADE;
      } else if (from !== "off" && kind !== "off") {
        fadeGain.linearRampToValueAtTime(0.0001, now + 0.025);
        fadeGain.linearRampToValueAtTime(gain, now + 0.38);
        if (kind === "boss" && (from === "fight" || from === "quiet") && this.live() && this.musVol > 0)
          musicImpact(this, biome, 0);
      } else {
        fadeGain.linearRampToValueAtTime(gain, now + 0.025);
      }
      this.trackFailT = 0;
    } catch (err) {
      this.playKind = prev.kind;
      this.playBiome = prev.biome;
      this.step = prev.step;
      this.cycle = prev.cycle;
      this.heat = prev.heat;
      this.jump = prev.jump;
      this.held = prev.held;
      this.trackFailT = ctx.currentTime;
      this.fail(err);
    }
  }
  /* the notes that were scheduled ahead (the scheduler looks 0.14 s ahead) for a track that has just ended */
  cutScheduled(now) {
    if (this.pump) {
      holdParam(this.pump.gain, now);
      this.pump.gain.setTargetAtTime(1, now, 0.02);
    }
    let list = this.musicVoiceList;
    for (let i = list.length - 1; i >= 0; i--) {
      let voice = list[i];
      if (voice.start > now + 0.005 && voice.node) {
        try {
          voice.amp.gain.cancelScheduledValues(now);
          voice.amp.gain.setValueAtTime(0, now);
          voice.node.stop(now);
          if (voice.extras) for (const ex of voice.extras) ex.stop?.(now);
        } catch {
        } finally {
          this._cleanupVoice(voice);
        }
        list[i] = list[list.length - 1];
        list.pop();
      }
    }
  }
  /* The old track does not ring on under the new one. The sounding notes fade out over QUIET_FADE,
     the echo line is emptied and the room is swapped for a fresh one. */
  quietOld(now, delay = this.delay.delayTime.value, fade = QUIET_FADE, keepRoom = false) {
    let end = now + fade,
      list = this.musicVoiceList;
    for (let voice of list) {
      if (!voice.node || voice.start > now + 0.005 || voice.end <= now + 0.01) continue;
      try {
        let gain = voice.amp.gain;
        if (gain.cancelAndHoldAtTime) gain.cancelAndHoldAtTime(now);
        else {
          let at = gain.value;
          gain.cancelScheduledValues(now);
          gain.setValueAtTime(at, now);
        }
        gain.linearRampToValueAtTime(0, end);
        voice.node.stop(end + 0.01);
        if (voice.extras) for (const ex of voice.extras) ex.stop?.(end + 0.01);
        voice.end = end;
      } catch {}
    }
    // a ring-out keeps the old room and echo, so the last notes die away in the place instead of being cut dry
    if (keepRoom) return;
    try {
      replaceMusicEffects(this, delay, fade);
    } catch (err) {
      this.fail(err);
    }
  }
  setState(speed, state) {
    return setState(this, speed, state);
  }

  startMusicBed(kind, biome, fadeIn = 1.5) {
    return startMusicBed(this, kind, biome, fadeIn);
  }

  stopMusicBed(fade = 0.8) {
    return stopMusicBed(this, fade);
  }

  startTone(name) {
    return startTone(this, name);
  }

  stopTone(name, at = 0, fade = 1.2) {
    return stopTone(this, name, at, fade);
  }

  syncTone() {
    return syncTone(this);
  }

  syncAudio() {
    return syncAudio(this);
  }

  retrySampleBanks(reset = false) {
    const ctx = this.ctx;
    if (!ctx || ctx.state === "closed" || this.offline || this.budgetOnly) return;
    if (reset) {
      this.sampleRetries = 0;
      this.sampleRetryAt = ctx.currentTime;
    }
    if (this.sampleRetry || this.sampleRetries >= 3 || ctx.currentTime < this.sampleRetryAt) return;
    const missing = [];
    if (!this.physical?.bank && this.physical) missing.push(this.physical);
    if (!this.instruments?.buffer && this.instruments) missing.push(this.instruments);
    if (!this.ambience?.buffer && this.ambience) missing.push(this.ambience);
    if (!this.scape?.buffer && this.scape) missing.push(this.scape);
    if (!missing.length) {
      this.sampleRetryAt = Infinity;
      return;
    }
    this.sampleRetryAt = ctx.currentTime + 5 * 2 ** this.sampleRetries++;
    this.sampleRetry = Promise.all(missing.map((sampler) => sampler.load())).finally(() => {
      this.sampleRetry = null;
    });
  }

  startScheduler() {
    if (!this.timer && !this.suspendRequested) {
      this.nextT = this.ctx.currentTime + 0.1;
      this.timer = setInterval(() => {
        try {
          this.schedule();
          this.schedFails = 0;
        } catch (err) {
          this.fail(err);
          clearInterval(this.timer);
          this.timer = null;
          if (this.ctx && !this.offline) {
            this.schedFails = (this.schedFails || 0) + 1;
            if (this.schedFails <= 5) {
              setTimeout(() => {
                if (this.ctx && !this.timer) this.startScheduler();
              }, 1000 * this.schedFails);
            }
          }
        }
      }, 75);
    }
  }
  schedule() {
    let ctx = this.ctx;
    if (!ctx || ctx.state !== "running") return;
    this.retrySampleBanks();
    try {
      this.syncAudio();
      this.syncTone();
    } catch (err) {
      this.fail(err);
    }
    this.syncTrack();
    if (this.musVol > 0 && (!this.mbed || (this.ambience?.buffer && !this.mbed.sampled)))
      this.startMusicBed(this.playKind, this.playBiome);
    if (this.nextT < ctx.currentTime) {
      this.nextT = ctx.currentTime + 0.025;
    }
    for (; this.nextT < ctx.currentTime + 0.22;) {
      let info = trackInfo(this.playKind, this.playBiome);
      try {
        if (this.playKind !== "off" && this.playKind !== "quiet" && this.musVol > 0) {
          this.note(this.step, this.nextT);
        }
      } catch (err) {
        this.fail(err);
      }
      this.nextT += 60 / info.bpm / 4;
      this.step = (this.step + 1) % info.steps;
      if (this.jump && this.step % (info.jumpStep ?? 16) === 0) {
        this.jump = false;
        this.step = 0;
      }
      if (this.step === 0) {
        this.cycle++;
      }
      this.intensity += (this.want - this.intensity) * 0.02;
    }
  }
  note(step, time) {
    if (this.playKind !== "off" && this.playKind !== "quiet")
      playScore(this, this.playKind, this.playBiome, step, time - this.ctx.currentTime);
  }
};

export { SoundEngine };
export { attackVoice } from "./sound-data.js";
