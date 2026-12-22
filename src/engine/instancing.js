import { Color } from "./math.js";
// Instanced meshes and GPU particle and debris buffers.
import { Node, Material, MeshNode } from "./scene-nodes.js";

const _tmpCol = new Color();

export class InstancedNode extends Node {
  constructor(geometry, material, max) {
    super();
    this.isMesh = true;
    this.isInstancedMesh = true;
    this.geometry = geometry;
    this.material = material;
    this.max = max;
    this.count = 0;
    this.castShadow = null;
    this.receiveShadow = false;
    this.renderOrder = 0;
    this.instanceMatrix = new Float32Array(max * 16);
    this.instanceColor = new Float32Array(max * 3).fill(1);
    this.instanceFlash = new Float32Array(max);
    this.dirtyCount = 0;
    this.hasColor = true;
    this.hasFlash = false;
    this._gpuInst = null;
  }
  dispose() {
    if (this._gpuInst) {
      const { engine, gl, vao, matBuf, colBuf, flashBuf } = this._gpuInst;
      engine?._instanceUploads.delete(this);
      if (gl && !gl.isContextLost()) {
        if (vao) gl.deleteVertexArray(vao);
        if (matBuf) gl.deleteBuffer(matBuf);
        if (colBuf) gl.deleteBuffer(colBuf);
        if (flashBuf) gl.deleteBuffer(flashBuf);
      }
      this._gpuInst = null;
    }
  }
}

export class InstancePool {
  constructor(geometry, material, max, opts = {}) {
    this.max = max;
    this.mesh = new InstancedNode(geometry, material, max);
    this.mesh.updateLocalMatrix();
    this.mesh._worldIdentity = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh._matrixDirty = false;
    this.mesh.hasColor = opts.color !== false;
    this.mesh.hasFlash = !!opts.flash;
    this.m = this.mesh.instanceMatrix;
    this.c = this.mesh.hasColor ? this.mesh.instanceColor : null;
    this.f = this.mesh.hasFlash ? this.mesh.instanceFlash : null;
    this.n = 0;
  }
  begin() {
    this.n = 0;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.dirtyCount = this.n;
  }
  y(x, y, z, angle, sx, sy = sx, sz = sx) {
    if (this.n >= this.max) return -1;
    const idx = this.n++,
      arr = this.m,
      off = idx * 16,
      cos = Math.cos(-angle),
      sin = Math.sin(-angle);
    arr[off] = cos * sx;
    arr[off + 1] = 0;
    arr[off + 2] = -sin * sx;
    arr[off + 3] = 0;
    arr[off + 4] = 0;
    arr[off + 5] = sy;
    arr[off + 6] = 0;
    arr[off + 7] = 0;
    arr[off + 8] = sin * sz;
    arr[off + 9] = 0;
    arr[off + 10] = cos * sz;
    arr[off + 11] = 0;
    arr[off + 12] = x;
    arr[off + 13] = y;
    arr[off + 14] = z;
    arr[off + 15] = 1;
    return idx;
  }
  yr(x, y, z, angle, sx, sy, sz, pitch, roll) {
    if (this.n >= this.max) return -1;
    const idx = this.n++,
      arr = this.m,
      off = idx * 16,
      c = Math.cos(-angle),
      s = Math.sin(-angle),
      cp = Math.cos(pitch),
      sp = Math.sin(pitch),
      cr = Math.cos(roll),
      sr = Math.sin(roll);
    arr[off] = c * cp * sx;
    arr[off + 1] = sp * sx;
    arr[off + 2] = -s * cp * sx;
    arr[off + 3] = 0;
    arr[off + 4] = (-c * sp * cr + s * sr) * sy;
    arr[off + 5] = cp * cr * sy;
    arr[off + 6] = (s * sp * cr + c * sr) * sy;
    arr[off + 7] = 0;
    arr[off + 8] = (c * sp * sr + s * cr) * sz;
    arr[off + 9] = -cp * sr * sz;
    arr[off + 10] = (-s * sp * sr + c * cr) * sz;
    arr[off + 11] = 0;
    arr[off + 12] = x;
    arr[off + 13] = y;
    arr[off + 14] = z;
    arr[off + 15] = 1;
    return idx;
  }
  bb(x, y, z, size, basis, rot = 0) {
    if (this.n >= this.max) return -1;
    const idx = this.n++,
      arr = this.m,
      off = idx * 16;
    let rx = basis.rx,
      ry = basis.ry,
      rz = basis.rz,
      ux = basis.ux,
      uy = basis.uy,
      uz = basis.uz;
    if (rot) {
      const cos = Math.cos(rot),
        sin = Math.sin(rot);
      const nrx = rx * cos + ux * sin,
        nry = ry * cos + uy * sin,
        nrz = rz * cos + uz * sin;
      ux = ux * cos - rx * sin;
      uy = uy * cos - ry * sin;
      uz = uz * cos - rz * sin;
      rx = nrx;
      ry = nry;
      rz = nrz;
    }
    arr[off] = rx * size;
    arr[off + 1] = ry * size;
    arr[off + 2] = rz * size;
    arr[off + 3] = 0;
    arr[off + 4] = ux * size;
    arr[off + 5] = uy * size;
    arr[off + 6] = uz * size;
    arr[off + 7] = 0;
    arr[off + 8] = basis.fx;
    arr[off + 9] = basis.fy;
    arr[off + 10] = basis.fz;
    arr[off + 11] = 0;
    arr[off + 12] = x;
    arr[off + 13] = y;
    arr[off + 14] = z;
    arr[off + 15] = 1;
    return idx;
  }
  seg(x0, z0, x1, z1, y, width, height) {
    const dx = x1 - x0,
      dz = z1 - z0,
      len = Math.hypot(dx, dz);
    return len < 1e-4 ? -1 : this.y(x0, y, z0, Math.atan2(dz, dx), len, height, width);
  }
  col(idx, r, g, b) {
    if (idx < 0 || !this.c) return;
    const off = idx * 3;
    this.c[off] = r;
    this.c[off + 1] = g;
    this.c[off + 2] = b;
  }
  colC(idx, color, mul = 1) {
    if (idx < 0 || !this.c) return;
    const off = idx * 3;
    this.c[off] = color.r * mul;
    this.c[off + 1] = color.g * mul;
    this.c[off + 2] = color.b * mul;
  }
  colHex(idx, hex, mul = 1) {
    _tmpCol.setHex(hex);
    this.colC(idx, _tmpCol, mul);
  }
  flash(idx, value) {
    if (idx >= 0 && this.f) this.f[idx] = value;
  }
}

export class CompactInstancedNode extends Node {
  constructor(geometry, material, max) {
    super();
    this.isMesh = true;
    this.isInstancedMesh = true;
    this.isCompactInstanced = true;
    this.geometry = geometry;
    this.material = material;
    this.max = max;
    this.count = 0;
    this.castShadow = null;
    this.receiveShadow = false;
    this.renderOrder = 0;
    // 12 floats (48 bytes) per instance: aInstPosScale (4), aInstRotAnim (4), aInstTintFlash (4)
    this.instanceData = new Float32Array(max * 12);
    this.dirtyCount = 0;
    this._gpuInst = null;
  }
  dispose() {
    if (this._gpuInst) {
      const { engine, gl, vao, dataBuf } = this._gpuInst;
      engine?._instanceUploads.delete(this);
      if (gl && !gl.isContextLost()) {
        if (vao) gl.deleteVertexArray(vao);
        if (dataBuf) gl.deleteBuffer(dataBuf);
      }
      this._gpuInst = null;
    }
  }
}

export class CompactInstancePool {
  constructor(geometry, material, max) {
    this.max = max;
    this.mesh = new CompactInstancedNode(geometry, material, max);
    this.mesh.updateLocalMatrix();
    this.mesh._worldIdentity = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh._matrixDirty = false;
    this.d = this.mesh.instanceData;
    this.n = 0;
  }
  begin() {
    this.n = 0;
  }
  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    this.mesh.dirtyCount = this.n;
  }
  push(x, y, z, scale, scaleY, yaw, pitch, roll, animPhase, r, g, b, flash = 0, action = 0) {
    if (this.n >= this.max) return -1;
    const idx = this.n++;
    const d = this.d;
    const off = idx * 12;
    const sc = Math.max(1e-4, scale);
    const syRatio = scaleY / sc;
    const fl8 = flash <= 0 ? 0 : flash >= 1 ? 255 : (flash * 255 + 0.5) | 0;
    const ac7 = action <= 0 ? 0 : action >= 1 ? 127 : (action * 127 + 0.5) | 0;
    const sy8 = syRatio <= 0.375 ? 0 : syRatio >= 1.625 ? 250 : ((syRatio - 0.375) * 200 + 0.5) | 0;
    d[off] = x;
    d[off + 1] = y;
    d[off + 2] = z;
    d[off + 3] = sc;
    d[off + 4] = yaw;
    d[off + 5] = pitch;
    d[off + 6] = roll;
    d[off + 7] = animPhase;
    d[off + 8] = r;
    d[off + 9] = g;
    d[off + 10] = b;
    d[off + 11] = fl8 + (ac7 << 8) + (sy8 << 15);
    return idx;
  }
}

/** Stateless GPU Ring-Buffer Particle System with O(1) time-wheel active budget counter and zero CPU stepping. */
/* Grows a ring's upload ranges: two runs, because the write cursor wraps, or the whole buffer if slots jump about */
function markDirty(ring, slot) {
  if (ring.d0Start < 0) {
    ring.d0Start = slot;
    ring.d0End = slot + 1;
  } else if (slot === ring.d0End && ring.d1Start < 0) {
    ring.d0End = slot + 1;
  } else if (ring.d1Start < 0 && slot < ring.d0Start) {
    ring.d1Start = slot;
    ring.d1End = slot + 1;
  } else if (ring.d1Start >= 0 && slot === ring.d1End) {
    ring.d1End = slot + 1;
  } else {
    // Fallback union if non-sequential
    ring.d0Start = 0;
    ring.d0End = ring.capacity;
    ring.d1Start = -1;
    ring.d1End = -1;
  }
}

export class GpuParticleRing {
  constructor(quadGeo, capacity = 2048, getTime = () => 0, onClear = null) {
    this.capacity = capacity;
    this.getTime = getTime;
    this.onClear = onClear;
    this.cursor = 0;
    this.everUsed = 0;
    this._maxExpireAt = 0;
    // 16 floats (64 bytes) per slot: aSpawnPosTime(4), aVelLife(4), aColorSize(4), aPhysFlags(4)
    this.data = new Float32Array(capacity * 16);
    this.d0Start = -1;
    this.d0End = -1;
    this.d1Start = -1;
    this.d1End = -1;
    this._bins = new Int32Array(256);
    this._slotExpiry = new Int32Array(capacity).fill(-1);
    this._curTick = 0;
    this._active = 0;

    const mat = new Material({
      shader: "gpuParticle",
      transparent: true,
      additive: true,
      depthWrite: false,
      doubleSide: true,
      fog: false,
    });
    this.mesh = new MeshNode(quadGeo, mat);
    this.mesh.updateLocalMatrix();
    this.mesh._worldIdentity = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh._matrixDirty = false;
    this.mesh.isInstancedMesh = true;
    this.mesh.isGpuRingMesh = true;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.max = capacity;
    this.mesh.count = 0;
    this.mesh.ring = this;
  }
  get n() {
    return this._active;
  }
  set n(val) {
    const k = Math.max(0, val | 0);
    this._bins.fill(0);
    this._slotExpiry.fill(-1);
    this._active = k;
    const now = this.getTime();
    this._curTick = Math.max(0, Math.floor(now * 20));
    if (k === 0) {
      this.cursor = 0;
      this.everUsed = 0;
      this.d0Start = this.d0End = this.d1Start = this.d1End = -1;
      this._maxExpireAt = 0;
      this.mesh.count = 0;
      this.mesh.visible = false;
      if (this.onClear) this.onClear(now);
    } else {
      this._bins[(this._curTick + 60) & 255] = k;
      this._maxExpireAt = Math.max(this._maxExpireAt, now + 3.0);
    }
  }
  advanceTime(time) {
    const targetTick = Math.max(this._curTick, Math.floor(time * 20));
    const steps = targetTick - this._curTick;
    if (steps >= 256) {
      this._bins.fill(0);
      this._active = 0;
      this._curTick = targetTick;
    } else if (steps > 0) {
      for (let s = 1; s <= steps; s++) {
        const bi = (this._curTick + s) & 255;
        this._active -= this._bins[bi];
        this._bins[bi] = 0;
      }
      if (this._active < 0) this._active = 0;
      this._curTick = targetTick;
    }
    if (this._active <= 0 && time >= this._maxExpireAt) {
      this._active = 0;
      this.cursor = 0;
      this.everUsed = 0;
      this.mesh.count = 0;
      this.mesh.visible = false;
    } else {
      this.mesh.count = this.everUsed;
      this.mesh.visible = this.everUsed > 0;
    }
  }
  spawn(x, y, z, vx, vy, vz, spawnTime, life, size, r, g, b, drag, grav, grow, isSpark, seed) {
    this.advanceTime(spawnTime);
    const dur = Math.max(0.02, life);
    const slot = this.cursor;
    this.cursor = (slot + 1) % this.capacity;
    if (this.everUsed < this.capacity) this.everUsed++;
    const expireAt = spawnTime + dur;
    if (expireAt > this._maxExpireAt) this._maxExpireAt = expireAt;
    const d = this.data;
    const o = slot * 16;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = spawnTime;
    d[o + 4] = vx;
    d[o + 5] = vy;
    d[o + 6] = vz;
    d[o + 7] = 1 / dur;
    d[o + 8] = r;
    d[o + 9] = g;
    d[o + 10] = b;
    d[o + 11] = size;
    d[o + 12] = drag;
    d[o + 13] = grav;
    d[o + 14] = grow;
    const rotFrac = Math.min(0.999, Math.max(0.001, seed));
    d[o + 15] = isSpark ? 1 + rotFrac : rotFrac * 0.49;
    markDirty(this, slot);

    const expTick = Math.min(this._curTick + 255, Math.max(this._curTick + 1, Math.ceil(expireAt * 20)));
    const previousExpiry = this._slotExpiry[slot];
    if (previousExpiry > this._curTick) {
      this._bins[previousExpiry & 255]--;
      this._active--;
    }
    this._slotExpiry[slot] = expTick;
    this._bins[expTick & 255]++;
    this._active++;
    this.mesh.count = this.everUsed;
    this.mesh.visible = true;
  }
  dispose() {
    if (this.mesh._gpuInst) {
      const { engine, gl, vao, dataBuf } = this.mesh._gpuInst;
      engine?._instanceUploads.delete(this.mesh);
      if (gl && !gl.isContextLost()) {
        if (vao) gl.deleteVertexArray(vao);
        if (dataBuf) gl.deleteBuffer(dataBuf);
      }
      this.mesh._gpuInst = null;
    }
  }
}

/** Stateless GPU Ring-Buffer Ballistic Combat Debris System (zero JS objects or CPU stepping). */
export class GpuDebrisRing {
  constructor(debrisGeo, material, capacity = 320) {
    this.capacity = capacity;
    this.cursor = 0;
    this.everUsed = 0;
    this._maxExpireAt = 0;
    this.data = new Float32Array(capacity * 16);
    this.d0Start = -1;
    this.d0End = -1;
    this.d1Start = -1;
    this.d1End = -1;

    material.shader = "gpuDebris";
    this.mesh = new MeshNode(debrisGeo, material);
    this.mesh.updateLocalMatrix();
    this.mesh._worldIdentity = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh._matrixDirty = false;
    this.mesh.isInstancedMesh = true;
    this.mesh.isGpuRingMesh = true;
    this.mesh.isGpuDebrisMesh = true;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    this.mesh.renderOrder = 1;
    this.mesh.max = capacity;
    this.mesh.count = 0;
    this.mesh.ring = this;
  }
  spawn(x, y, z, vx, vy, vz, spawnTime, life, size, r, g, b, sx = 0, sy = 0, sz = 0, rotSeed = 0) {
    const dur = Math.max(0.05, life);
    const slot = this.cursor;
    this.cursor = (slot + 1) % this.capacity;
    if (this.everUsed < this.capacity) this.everUsed++;
    const expireAt = spawnTime + dur;
    if (expireAt > this._maxExpireAt) this._maxExpireAt = expireAt;
    const d = this.data;
    const o = slot * 16;
    d[o] = x;
    d[o + 1] = y;
    d[o + 2] = z;
    d[o + 3] = spawnTime;
    d[o + 4] = vx;
    d[o + 5] = vy;
    d[o + 6] = vz;
    d[o + 7] = 1 / dur;
    d[o + 8] = r;
    d[o + 9] = g;
    d[o + 10] = b;
    d[o + 11] = size;
    d[o + 12] = sx;
    d[o + 13] = sy;
    d[o + 14] = sz;
    d[o + 15] = rotSeed;
    markDirty(this, slot);
    this.mesh.count = this.everUsed;
    this.mesh.visible = true;
  }
  clear() {
    this.cursor = 0;
    this.everUsed = 0;
    this._maxExpireAt = 0;
    this.d0Start = -1;
    this.d0End = -1;
    this.d1Start = -1;
    this.d1End = -1;
    this.mesh.count = 0;
    this.mesh.visible = false;
  }
  sync(nowTime) {
    if (nowTime !== undefined && this.everUsed > 0 && nowTime >= this._maxExpireAt) {
      this.cursor = 0;
      this.everUsed = 0;
      this._maxExpireAt = 0;
      this.mesh.count = 0;
      this.mesh.visible = false;
      return;
    }
    this.mesh.count = this.everUsed;
    this.mesh.visible = this.everUsed > 0;
  }
  dispose() {
    if (this.mesh._gpuInst) {
      const { engine, gl, vao, dataBuf } = this.mesh._gpuInst;
      engine?._instanceUploads.delete(this.mesh);
      if (gl && !gl.isContextLost()) {
        if (vao) gl.deleteVertexArray(vao);
        if (dataBuf) gl.deleteBuffer(dataBuf);
      }
      this.mesh._gpuInst = null;
    }
  }
}
