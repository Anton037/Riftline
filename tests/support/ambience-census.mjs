// Counts what the ambience plays while the Lantern Keeper walks a lap of an arena: how many loops sound at once, how
// many accents start per minute and how close together. The engine is a stub, so this runs in plain Node.
import { World } from "../../src/core/world.js";
import { placeTick } from "../../src/audio/place.js";

const param = () => ({
  value: 0,
  setValueAtTime(v) {
    this.value = v;
  },
  setTargetAtTime(v) {
    this.value = v;
  },
  linearRampToValueAtTime() {},
  cancelScheduledValues() {},
  cancelAndHoldAtTime() {},
});
const node = (extra = {}) => ({ connect() {}, disconnect() {}, start() {}, stop() {}, ...extra });

export function stubEngine() {
  const accents = [];
  const engine = {
    time: 0,
    ctx: {
      currentTime: 0,
      sampleRate: 44100,
      createBufferSource: () => node({ playbackRate: param() }),
      createGain: () => node({ gain: param() }),
      createBiquadFilter: () => node({ frequency: param(), Q: param() }),
      createStereoPanner: () => node({ pan: param() }),
    },
    ambBus: {},
    ambVol: 0.8,
    musVol: 0.45,
    intensity: 0.5,
    playKind: "fight",
    local: { buffer: {} },
    ambience: { buffer: {} },
    nowT: () => engine.time,
    placePlay: (id, a) => accents.push({ id, t: engine.time, g: a.g }),
  };
  return { engine, accents };
}

/* Walks `secs` seconds round the arena of `biomeId` and returns the census. */
export function ambienceCensus(biomeId, { secs = 180, intensity = 0.5 } = {}) {
  let state = 0x5eed;
  const random = Math.random;
  Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
  try {
    const world = new World({ seed: 0x3160, weapon: "lanternGun", threat: 0, ws: {} });
    world.startWave(3 + 7 * world.route.indexOf(biomeId));
    world.enemies.length = 0;
    world.state = "fight";
    const { engine, accents } = stubEngine();
    engine.intensity = intensity;
    const { W, H } = world.arena;
    const dt = 1 / 30;
    let loopSum = 0,
      loopMax = 0,
      n = 0;
    for (let t = 0; t < secs; t += dt) {
      engine.time = engine.ctx.currentTime = t;
      // a slow rose curve passes the centre, the cover ring and every edge
      const a = t * 0.11,
        r = 0.55 + 0.42 * Math.sin(t * 0.23);
      const x = Math.cos(a) * r * (W - 1),
        y = Math.sin(a) * r * (H - 1);
      Object.assign(world.player, { vx: (x - world.player.x) / dt, vy: (y - world.player.y) / dt, x, y });
      world.player.onIce = world.arena.onIce(x, y);
      world.player.inAcid = world.arena.inAcid(x, y);
      placeTick(engine, world, dt);
      let loops = engine.spatialBed?.gain.gain.value > 0.004 ? 1 : 0;
      for (const ch of engine.localSt?.channels.values() || []) if (ch.level > 0.02) loops++;
      loopSum += loops;
      loopMax = Math.max(loopMax, loops);
      n++;
    }
    const byId = {};
    let crowded = 0;
    accents.forEach((s, i) => {
      byId[s.id] = (byId[s.id] || 0) + 1;
      if (i && s.t - accents[i - 1].t < 0.6) crowded++;
    });
    return {
      perMin: (accents.length * 60) / secs,
      crowded: accents.length ? crowded / accents.length : 0,
      loopAvg: loopSum / n,
      loopMax,
      kinds: Object.keys(byId).length,
      byId,
      accents,
    };
  } finally {
    Math.random = random;
  }
}
