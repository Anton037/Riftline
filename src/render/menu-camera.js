// The camera of the main menu. Each view names what has to be in the picture (the whole camp, the weapon rack, the
// candles, the creature on the plinth) and from which side; the camera then stands exactly as far away as it must for
// all of it to fit the free part of the screen, whatever its shape. Between views it glides.
import { dampFactor } from "../core/util.js";
import { CAMP } from "./camp-view.js";

const box = (x, z, yaw, [w, h, d], y = 0) => {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    out = [];
  for (const sx of [-w, w])
    for (const sz of [-d, d]) for (const sy of [y, y + h]) out.push([x + sx * c + sz * s, sy, z - sx * s + sz * c]);
  return out;
};
const propBox = (id) => box(CAMP[id].x, CAMP[id].z, CAMP[id].yaw, CAMP[id].box);

const VIEWS = {
  home: {
    points: Object.keys(CAMP)
      .flatMap(propBox)
      .concat(box(-0.35, 2.75, 0, [1.4, 1.1, 0.6])),
    yaw: 0,
    pitch: 0.5,
  },
  armory: { points: propBox("rack"), yaw: CAMP.rack.yaw, pitch: 0.2 },
  trial: {
    points: propBox("candles").concat(box(CAMP.candles.x, CAMP.candles.z, 0, [1.2, 2, 0.4])),
    yaw: CAMP.candles.yaw,
    pitch: 0.3,
  },
  bestiary: { points: box(0, 0, 0, [1.35, 2.5, 1.35]), yaw: 0, pitch: 0.42 },
};
const LOOK_Y = 1;
const KEYS = ["x", "y", "z", "tx", "ty", "tz", "ox", "oy"];

// The pose that shows a view inside `rect` ({l, t, r, b} in CSS pixels) of a w by h screen: the camera's place, the
// point it looks at, and how far the picture is shifted so the view sits in the middle of the rectangle
export function fitView(id, w, h, fov, rect) {
  const { points, yaw, pitch } = VIEWS[id];
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch),
    sy = Math.sin(yaw),
    cy = Math.cos(yaw),
    focal = h / 2 / Math.tan((fov * Math.PI) / 360);
  const look = [0, LOOK_Y, 0];
  for (const p of points) {
    look[0] += p[0] / points.length;
    look[2] += p[2] / points.length;
  }
  const seen = { l: 0, r: 0, t: 0, b: 0 };
  const measure = (dist) => {
    seen.l = seen.t = Infinity;
    seen.r = seen.b = -Infinity;
    for (const p of points) {
      const dx = p[0] - look[0],
        dy = p[1] - look[1],
        dz = p[2] - look[2],
        out = dx * sy + dz * cy,
        depth = dist - (out * cp + dy * sp);
      if (depth < 0.6) return false;
      const x = ((dx * cy - dz * sy) * focal) / depth,
        y = (-(dy * cp - out * sp) * focal) / depth;
      seen.l = Math.min(seen.l, x);
      seen.r = Math.max(seen.r, x);
      seen.t = Math.min(seen.t, y);
      seen.b = Math.max(seen.b, y);
    }
    return seen.r - seen.l <= rect.r - rect.l && seen.b - seen.t <= rect.b - rect.t;
  };
  let near = 1.5,
    far = 60;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    if (measure(mid)) far = mid;
    else near = mid;
  }
  measure(far);
  return {
    x: look[0] + sy * cp * far,
    y: look[1] + sp * far,
    z: look[2] + cy * cp * far,
    tx: look[0],
    ty: look[1],
    tz: look[2],
    ox: w / 2 + (seen.l + seen.r) / 2 - (rect.l + rect.r) / 2,
    oy: h / 2 + (seen.t + seen.b) / 2 - (rect.t + rect.b) / 2,
  };
}

export class MenuCamera {
  constructor() {
    this.now = null;
    this.goal = null;
    this.key = "";
    // counts every frame the picture moved, so the buttons over the props only follow when they have to
    this.moves = 0;
  }
  // Forget the pose: the next menu frame starts in place instead of gliding in from a fight
  reset() {
    this.now = null;
    this.key = "";
  }
  update(renderer, dt, view) {
    const { w, h, camera } = renderer,
      rect = view.rect || { l: 0, t: 0, r: w, b: h },
      key = `${view.id},${w},${h},${rect.l | 0},${rect.t | 0},${rect.r | 0},${rect.b | 0}`;
    if (key !== this.key) {
      const resized = !this.key.includes(`,${w},${h},`);
      this.key = key;
      this.goal = fitView(view.id, w, h, camera.fov, rect);
      if (resized) this.now = null;
    }
    if (!this.now || !(renderer.motion ?? 1)) {
      if (!this.now || KEYS.some((k) => this.now[k] !== this.goal[k])) this.moves++;
      this.now = { ...this.goal };
    } else {
      const k = dampFactor(6, dt);
      let moved = false;
      for (const key of KEYS) {
        const gap = this.goal[key] - this.now[key];
        if (!gap) continue;
        moved = true;
        this.now[key] = Math.abs(gap) < 0.002 ? this.goal[key] : this.now[key] + gap * k;
      }
      if (moved) this.moves++;
    }
    const p = this.now;
    camera.position.set(p.x, p.y, p.z);
    camera.lookAt(p.tx, p.ty, p.tz);
    camera.setViewOffset(w, h, p.ox, p.oy, w, h);
  }
}
