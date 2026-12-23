import { dampFactor, clamp, smoothstep } from "../core/util.js";

// The camera target sits this far south of the Keeper (the camera looks 0.85 m north of its target), so the Keeper
// reads a little above centre and the view reaches about as far south as north, east and west. The far (north) side
// of the tilted view is longer, and on touch screens the thumbs cover the bottom of the screen, so phones look further.
// The target keeps its old 2.5 m wall margin, so the arena edges and the exterior beyond them frame as before.
// A Guardian fight keeps the Keeper nearer the centre: the boss bar sits over the top of the screen on desktop and the
// boss (often north of the Keeper) is the threat to watch.
const VIEW_SOUTH = 2.2;
const VIEW_SOUTH_TOUCH = 2.6;
const VIEW_SOUTH_BOSS = 0.45;
const touchView = () => typeof document !== "undefined" && document.documentElement.classList.contains("device-touch");

export function camDistance(renderer) {
  const aspect = renderer.w / Math.max(1, renderer.h);
  const portraitBoost = aspect < 1 ? 1.08 : aspect < 1.45 ? 1.02 : 1;
  return 18.0 * renderer.zoom * (renderer.camContextZoom || 1) * portraitBoost;
}

// `menu` is the view of the camp to show ({id, rect}, render/menu-camera.js), or null in a run
export function updateCamera(renderer, dt, world, menu) {
  const cam = renderer.camera;
  const motion = renderer.motion ?? 1;
  const tilt = renderer.w < renderer.h ? 1.02 : 0.95;

  // Contextual zoom modulation: +12% for Guardian boss fights, -5% for wave-clear/choose, -3% Fire Burst/phase punch
  const targetCtxZoom = menu
    ? 1
    : world?.boss && !world.boss.dead
      ? 1.12
      : world?.state === "cleared" || world?.state === "choose" || world?.state === "interlude"
        ? 0.95
        : 1;
  if (motion === 0) {
    renderer.shake = 0;
    renderer.kick = 0;
    renderer._zoomPunch = 0;
  }
  renderer._ctxZoom += (targetCtxZoom - renderer._ctxZoom) * dampFactor(2.4, dt);
  renderer._zoomPunch += (0 - renderer._zoomPunch) * dampFactor(5.5, dt);
  renderer.camContextZoom = renderer._ctxZoom + renderer._zoomPunch * motion;
  if (renderer.biomeFadeT > 0) renderer.biomeFadeT = Math.max(0, renderer.biomeFadeT - dt);

  const dist = renderer.camDistance();
  if (menu) {
    renderer.menuCamera.update(renderer, dt, menu);
  } else {
    const player = world.player;
    const arena = world.arena;
    // Follow the Keeper's movement and intentional aim. Auto-fire can switch sides several times per second.
    const aimReach = player.manual ? (renderer.w < 1000 ? 0.65 : 1.1) : 0;
    const wantLookX = player.vx * 0.16 + Math.cos(player.aim) * aimReach;
    const wantLookZ = player.vy * 0.16 + Math.sin(player.aim) * aimReach;
    const lookK = dampFactor(6.5, dt);
    renderer.camLookX += (wantLookX - renderer.camLookX) * lookK;
    renderer.camLookZ += (wantLookZ - renderer.camLookZ) * lookK;
    const south =
      (touchView() ? VIEW_SOUTH_TOUCH : VIEW_SOUTH) * (world.boss && !world.boss.dead ? VIEW_SOUTH_BOSS : 1);
    let tx = clamp(player.x + renderer.camLookX, -arena.W + 2.5, arena.W - 2.5);
    let tz = clamp(player.y + renderer.camLookZ + south, -arena.H + 2.5, arena.H - 2.5);
    if (!renderer.camInit) {
      renderer.camX = tx;
      renderer.camZ = tz;
      renderer.camInit = true;
    }
    let damp = dampFactor(5.8, dt);
    if (renderer._portalGlideT > 0) {
      renderer._portalGlideT = Math.max(0, renderer._portalGlideT - dt);
      damp = dampFactor(18, dt);
    }
    if (renderer.focus && motion) {
      const k = clamp(renderer.focusK || 0, 0, 1);
      const blend = k < 0.3 ? smoothstep(k / 0.3) : k > 0.75 ? smoothstep((1 - k) / 0.25) : 1;
      tx += (clamp(renderer.focus.x, -arena.W + 2.5, arena.W - 2.5) - tx) * blend;
      tz += (clamp(renderer.focus.z, -arena.H + 2.5, arena.H - 2.5) - tz) * blend;
      damp = dampFactor(12, dt);
    }
    renderer.camX += (tx - renderer.camX) * damp;
    renderer.camZ += (tz - renderer.camZ) * damp;
    const amp = renderer.shake * renderer.shake * 0.28 * motion;
    const st = renderer.time * 42;
    const shakeX =
      (Math.sin(st * 1.13) * 0.65 + Math.cos(st * 2.17) * 0.35) * amp -
      Math.cos(renderer.kickA) * renderer.kick * 0.35 * motion;
    const shakeZ =
      (Math.cos(st * 1.37) * 0.65 + Math.sin(st * 1.91) * 0.35) * amp -
      Math.sin(renderer.kickA) * renderer.kick * 0.35 * motion;
    cam.position.set(renderer.camX + shakeX, Math.sin(tilt) * dist, renderer.camZ + Math.cos(tilt) * dist + shakeZ);
    cam.lookAt(renderer.camX + shakeX, 0, renderer.camZ + shakeZ - 0.85);
  }
  renderer.shake = Math.max(0, renderer.shake - dt * 3.2);
  renderer.kick = Math.max(0, renderer.kick - dt * (4 + renderer.kick * 10));
  cam.updateMatrixWorld();
  const el = cam.matrixWorld.elements;
  const basis = renderer.B;
  basis.rx = el[0];
  basis.ry = el[1];
  basis.rz = el[2];
  basis.ux = el[4];
  basis.uy = el[5];
  basis.uz = el[6];
  basis.fx = el[8];
  basis.fy = el[9];
  basis.fz = el[10];

  if (!menu) cam.clearViewOffset();
}

export function project(renderer, x, y, z, out) {
  const ndc = renderer.camera.projectNDC(x, y, z, renderer._v);
  out.x = (ndc.x * 0.5 + 0.5) * renderer.w;
  out.y = (-ndc.y * 0.5 + 0.5) * renderer.h;
  out.behind = ndc.w < 0;
  out.vis = ndc.w > 0 && ndc.z >= -1 && ndc.z < 1 && Math.abs(ndc.x) < 1.05 && Math.abs(ndc.y) < 1.05;
  return out;
}

export function groundAt(renderer, sx, sy, height) {
  if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null;
  const rect =
    renderer._canvasRect ||
    (renderer._canvasRect = renderer.canvas?.getBoundingClientRect ? renderer.canvas.getBoundingClientRect() : null);
  const w = rect && rect.width > 0 ? rect.width : renderer.w;
  const h = rect && rect.height > 0 ? rect.height : renderer.h;
  const left = rect ? rect.left : 0;
  const top = rect ? rect.top : 0;
  if (!(w > 0 && h > 0)) return null;
  const ndcX = ((sx - left) / w) * 2 - 1;
  const ndcY = -(((sy - top) / h) * 2 - 1);
  renderer.camera.unprojectRay(ndcX, ndcY, renderer._rayO, renderer._rayD);
  if (Math.abs(renderer._rayD.y) < 1e-4) return null;
  const t = (height - renderer._rayO.y) / renderer._rayD.y;
  if (!(t > 0)) return null;
  renderer._ground.x = renderer._rayO.x + renderer._rayD.x * t;
  renderer._ground.y = renderer._rayO.z + renderer._rayD.z * t;
  return renderer._ground;
}

export function resetCamera(renderer) {
  renderer.smokeView.clear();
  renderer.camInit = false;
  renderer.camLookX = 0;
  renderer.camLookZ = 0;
  renderer._ctxZoom = 1;
  renderer._zoomPunch = 0;
  renderer.camContextZoom = 1;
  renderer.shake = 0;
  renderer.camera.clearViewOffset();
  renderer.menuCamera?.reset();
}

export function focusOn(renderer, x, z) {
  renderer.focus = x == null ? null : { x, z };
  renderer.focusK = 0;
}
