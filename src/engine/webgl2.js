// WebGL2 context, shared render state and draw orchestration.
import { Color, Vec3, Mat4 } from "./math.js";
import { _initWakeTargets, stampWake, clearWake, _updateWakeField } from "./wake-field.js";
import { _makeShadowFallbackTex, _initShadowTarget, _computeLightSpace } from "./shadow-pass.js";
import {
  _createMsaaTarget,
  _createColorTarget,
  _deleteTarget,
  _initPostTargets,
  resetAdaptivePacing,
  updateAdaptiveScale,
} from "./post-pipeline.js";
import {
  shadowProgram,
  stylizedProgram,
  floorProgram,
  emissiveProgram,
  auroraProgram,
  lightShaftProgram,
  aegisProgram,
  flameProgram,
  abilityWaveProgram,
  abilityFieldProgram,
  abilityCoreProgram,
  zoneTelegraphProgram,
  floorMarkProgram,
  smokeProgram,
  gpuParticleProgram,
  gpuDebrisProgram,
  wakeDecayProgram,
  wakeStampProgram,
  bloomPrefilterProgram,
  bloomKawaseProgram,
  postCompositeProgram,
  hazardSurfaceProgram,
  directOutputShader,
} from "./shaders.js";
import {
  _syncTexture,
  _bindBaseAttribs,
  _ensureGeometry,
  _ensureInstanced,
  _ensureCompactInstanced,
  _ensureGpuRing,
} from "./gpu-meshes.js";
import { Node } from "./scene.js";

const SURFACE_SPEC = {
  // [atlas column, atlas row, rim, specular power, ink, detail kind (0 none, 1 wood, 2 stone, 3 metal, 4 sandstone, 5 cloth)]
  metal: [0, 0, 0.36, 56, 0.56, 3],
  armor: [1, 0, 0.38, 44, 0.62, 0],
  organic: [2, 0, 0.24, 24, 0.58, 0],
  cloth: [2, 0, 0.16, 12, 0.5, 5],
  rubber: [0, 1, 0.14, 14, 0.48, 0],
  basalt: [0, 1, 0.18, 22, 0.44, 2],
  wood: [1, 1, 0.18, 20, 0.5, 1],
  stone: [1, 1, 0.2, 26, 0.46, 2],
  sandstone: [1, 1, 0.18, 24, 0.46, 4],
  ice: [2, 1, 0.44, 72, 0.32, 0],
  crystal: [2, 1, 0.48, 84, 0.34, 0],
  dust: [0, 1, 0.08, 12, 0.0, 0],
};

function _sortOpaque(a, b) {
  return a.renderOrder - b.renderOrder || a._cachedProg.id - b._cachedProg.id;
}

function _sortTrans(a, b) {
  return (
    a.renderOrder - b.renderOrder ||
    a.material._blendRank - b.material._blendRank ||
    a._cachedProg.id - b._cachedProg.id
  );
}

function _extractFrustumPlanes(mat, out) {
  const m = mat.elements;
  // Left, Right, Bottom, Top, Near, Far (Gribb-Hartmann column-major, zero array allocations)
  out[0] = m[3] + m[0];
  out[1] = m[7] + m[4];
  out[2] = m[11] + m[8];
  out[3] = m[15] + m[12];
  out[4] = m[3] - m[0];
  out[5] = m[7] - m[4];
  out[6] = m[11] - m[8];
  out[7] = m[15] - m[12];
  out[8] = m[3] + m[1];
  out[9] = m[7] + m[5];
  out[10] = m[11] + m[9];
  out[11] = m[15] + m[13];
  out[12] = m[3] - m[1];
  out[13] = m[7] - m[5];
  out[14] = m[11] - m[9];
  out[15] = m[15] - m[13];
  out[16] = m[3] + m[2];
  out[17] = m[7] + m[6];
  out[18] = m[11] + m[10];
  out[19] = m[15] + m[14];
  out[20] = m[3] - m[2];
  out[21] = m[7] - m[6];
  out[22] = m[11] - m[10];
  out[23] = m[15] - m[14];
  for (let i = 0; i < 24; i += 4) {
    const nx = out[i];
    const ny = out[i + 1];
    const nz = out[i + 2];
    const inv = 1 / (Math.hypot(nx, ny, nz) || 1);
    out[i] = nx * inv;
    out[i + 1] = ny * inv;
    out[i + 2] = nz * inv;
    out[i + 3] *= inv;
  }
}

function _sphereInFrustum(planes, s) {
  const x = s.x;
  const y = s.y;
  const z = s.z;
  const negR = -s.r;
  for (let i = 0; i < 24; i += 4) {
    if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < negR) return false;
  }
  return true;
}

function _cacheLinearColor(col) {
  if (col._cr !== col.r || col._cg !== col.g || col._cb !== col.b) {
    col._cr = col.r;
    col._cg = col.g;
    col._cb = col.b;
    col._lr = col.r > 0 ? Math.pow(col.r, 2.2) : 0;
    col._lg = col.g > 0 ? Math.pow(col.g, 2.2) : 0;
    col._lb = col.b > 0 ? Math.pow(col.b, 2.2) : 0;
  }
}

function compileShader(gl, type, src, label, cache = null) {
  const key = cache ? `${type}:${src}` : "";
  if (cache) {
    const hit = cache.get(key);
    if (hit) return hit;
  }
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(s);
    gl.deleteShader(s);
    throw new Error(`WebGL2 shader compile failed (${label}): ${info}`);
  }
  if (cache) cache.set(key, s);
  return s;
}

function createProgram(gl, vsSrc, fsSrc, label, cache = null) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc, `${label}:vs`, cache);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc, `${label}:fs`, cache);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!cache) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
  }
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`WebGL2 program link failed (${label}): ${info}`);
  }
  const uboIdx = gl.getUniformBlockIndex(prog, "FrameUniforms");
  if (uboIdx !== gl.INVALID_INDEX) {
    gl.uniformBlockBinding(prog, uboIdx, 0);
  }
  const uniforms = {};
  const count = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(prog, i);
    if (!info) continue;
    const loc = gl.getUniformLocation(prog, info.name);
    if (!loc) continue;
    const name = info.name.replace(/\[0\]$/, "");
    uniforms[name] = loc;
  }
  // Bind static sampler texture units once at program link time
  gl.useProgram(prog);
  if (uniforms.uShadowMap) gl.uniform1i(uniforms.uShadowMap, 0);
  if (uniforms.uTerrainAtlas) gl.uniform1i(uniforms.uTerrainAtlas, 1);
  if (uniforms.uSurfaceAtlas) gl.uniform1i(uniforms.uSurfaceAtlas, 2);
  if (uniforms.uVfxAtlas) gl.uniform1i(uniforms.uVfxAtlas, 3);
  if (uniforms.uOcclusion) gl.uniform1i(uniforms.uOcclusion, 4);
  if (uniforms.uWakeMap) gl.uniform1i(uniforms.uWakeMap, 5);
  if (uniforms.uSrc) gl.uniform1i(uniforms.uSrc, 0);
  if (uniforms.uScene) gl.uniform1i(uniforms.uScene, 0);
  if (uniforms.uBloom) gl.uniform1i(uniforms.uBloom, 1);
  gl.useProgram(null);
  return { program: prog, uniforms, label, id: 0, cache: Object.create(null), modelIdent: false };
}

function displayChannel(value) {
  const x = value * 0.96;
  const filmic = Math.min(1, (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14));
  return filmic ** (1 / 2.2);
}

function _isMobileDevice() {
  return (
    typeof window !== "undefined" &&
    (window.matchMedia?.("(pointer: coarse)")?.matches ||
      (window.matchMedia?.("(any-pointer: coarse)")?.matches && !window.matchMedia?.("(pointer: fine)")?.matches))
  );
}

function _defaultShadowSize(requested, isMobile) {
  if (requested) return requested;
  return isMobile ? 1024 : 2048;
}

const ONE3 = new Float32Array([1, 1, 1]);
const ZERO3 = new Float32Array(3);

const WebGL2Engine = class {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.isMobile = opts.isMobile ?? _isMobileDevice();
    this.wakeSize = this.isMobile ? 128 : 256;
    this.dpr = 1;
    this.width = 1;
    this.height = 1;
    this.pixelWidth = 1;
    this.pixelHeight = 1;
    this.renderScale = 1;
    // Scene pixels per canvas pixel at full quality. Phones draw the scene a little below the canvas density and
    // spend the difference on multisampled edges; the composite pass scales it up and sharpens it.
    this.sceneScale = 1;
    // 0 = full quality; 1-3 = the low-power steps of the adaptive renderer (post-pipeline.js)
    this.powerLevel = 0;
    this.rtWidth = 1;
    this.rtHeight = 1;
    this.adaptiveScale = opts.adaptiveScale !== false;
    this._targetFrameMs = 0;
    this._emaMs = 0;
    this._lastFrameTs = null;
    this._overBudgetStreak = 0;
    this._underBudgetStreak = 0;
    this._lastScaleChangeTs = 0;
    this._scaleRetryAt = 0;
    this._lastUpscaleTs = -Infinity;

    this.clearColor = new Color(0x0b111c);
    this.clearAlpha = 1;
    this.shadowMap = { enabled: true, size: _defaultShadowSize(opts.shadowSize, this.isMobile) };
    this.info = {
      render: {
        frame: 0,
        calls: 0,
        triangles: 0,
        instances: 0,
        culled: 0,
        programSwitches: 0,
        uboUploads: 0,
        matrixUpdates: 0,
        renderScale: 1,
        powerLevel: 0,
      },
    };
    this.flash = 0;
    this.postEnabled = opts.post !== false;
    this.textures = { terrain: null, surface: null, vfx: null, occlusion: null };

    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      depth: true,
      stencil: false,
      powerPreference: "high-performance",
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error("WebGL2 context unavailable");
    this.gl = gl;

    this.floatHdrExt = gl.getExtension("EXT_color_buffer_float");
    this.hdrExt = this.floatHdrExt || gl.getExtension("EXT_color_buffer_half_float");
    this.linearExt = gl.getExtension("OES_texture_half_float_linear");

    this.programs = new Map();
    this._shaderCache = new Map();
    this._geometryUploads = new Set();
    this._textureUploads = new Set();
    this._instanceUploads = new Set();
    this._ctxGen = 1;
    this._wakeHoldT = 0;
    this.dummyVao = gl.createVertexArray();
    this.whiteTex = this._makeSolidTex(255, 255, 255, 255);
    this.zeroTex = this._makeSolidTex(0, 0, 0, 0);
    this.shadowFallbackTex = this._makeShadowFallbackTex();
    this.shadowTarget = null;
    this.msaaTarget = null;
    this.hdrTarget = null;
    this.bloomA = null;
    this.bloomB = null;
    this.bloomC = null;

    // Shared std140 FrameUniforms UBO (216 floats = 864 bytes): 16 point lights since 5.18.0
    this._uboData = new Float32Array(216);
    this.frameUbo = null;

    // 256x256 GPU Arena Wake Field ping-pong FBOs + instanced stamp buffer
    this.wakeA = null;
    this.wakeB = null;
    this.wakeFlip = 0;
    this.wakeReset = true;
    this._lastWakeTime = 0;
    this._wakeStamps = new Float32Array(128 * 8);
    this._wakeCount = 0;
    this._wakeVao = null;
    this._wakePosBuf = null;
    this._wakeIdxBuf = null;
    this._wakeStampBuf = null;

    // Preallocated scratch buffers (zero per-frame allocations)
    this._shadowsStatic = [];
    this._shadowsInst = [];
    this._shadowsCompact = [];
    this._shadowsDebris = [];
    this._opaque = [];
    this._trans = [];
    this._camPlanes = new Float32Array(24);
    this._shadowPlanes = new Float32Array(24);
    this._lightEye = new Vec3();
    this._lightOrigin = new Vec3(0, 0, 0);
    this._lightUp = new Vec3(0, 1, 0);
    this._lightCam = new Mat4();
    this._lightView = new Mat4();
    this._lightProj = new Mat4();
    this._shadowRayOrigin = new Vec3();
    this._shadowRayDirection = new Vec3();
    this._lightSpace = new Mat4();
    this._identity = new Mat4();
    this._nextProgId = 1;

    // Cached GL state
    this._curProg = null;
    this._curVao = null;
    this._curBlend = "";
    this._curDepthWrite = null;
    this._curDepthTest = null;
    this._curCull = null;
    this._shadowDepthAttach = [gl.DEPTH_ATTACHMENT];
    this._msaaInvalidate = [gl.DEPTH_ATTACHMENT, gl.COLOR_ATTACHMENT0];
    this._colorAttach = [gl.COLOR_ATTACHMENT0];

    this._initUbo();
    this._initWakeTargets();
    this._initShadowTarget();
    this._initContextHandlers();
  }

  _initUbo() {
    const gl = this.gl;
    if (this.frameUbo) gl.deleteBuffer(this.frameUbo);
    this.frameUbo = gl.createBuffer();
    gl.bindBuffer(gl.UNIFORM_BUFFER, this.frameUbo);
    gl.bufferData(gl.UNIFORM_BUFFER, this._uboData.byteLength, gl.DYNAMIC_DRAW);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.frameUbo);
  }
  _initWakeTargets() {
    return _initWakeTargets(this);
  }

  stampWake(x, z, radius = 0.8, strength = 1, track = 0.5, ripple = 0.6, impulse = 0.6, glow = 0.25) {
    return stampWake(this, x, z, radius, strength, track, ripple, impulse, glow);
  }

  clearWake() {
    return clearWake(this);
  }

  _initContextHandlers() {
    this._onContextLost = (e) => {
      e.preventDefault();
      this._ctxGen++;
      this._releaseUploads();
      this._curProg = null;
      this._curVao = null;
      this._curBlend = "";
      this._curDepthWrite = null;
      this._curDepthTest = null;
      this._curCull = null;
      this.programs.clear();
      this.shadowTarget = null;
      this.msaaTarget = null;
      this.hdrTarget = null;
      this.bloomA = null;
      this.bloomB = null;
      this.bloomC = null;
      this.wakeA = null;
      this.wakeB = null;
      this._wakeVao = null;
      this._wakePosBuf = null;
      this._wakeIdxBuf = null;
      this._wakeStampBuf = null;
      this.dummyVao = null;
      this.frameUbo = null;
      this.whiteTex = null;
      this.zeroTex = null;
      this.shadowFallbackTex = null;
      this._shaderCache.clear();
    };
    this._onContextRestored = () => {
      this._ctxGen++;
      this._curVao = null;
      const gl = this.gl;
      this.floatHdrExt = gl.getExtension("EXT_color_buffer_float");
      this.hdrExt = this.floatHdrExt || gl.getExtension("EXT_color_buffer_half_float");
      this.linearExt = gl.getExtension("OES_texture_half_float_linear");
      this.dummyVao = gl.createVertexArray();
      this.whiteTex = this._makeSolidTex(255, 255, 255, 255);
      this.zeroTex = this._makeSolidTex(0, 0, 0, 0);
      this.shadowFallbackTex = this._makeShadowFallbackTex();
      this._initUbo();
      this._initWakeTargets();
      this._initShadowTarget();
      this._initPostTargets();
      if (this._warmupKeys?.length) this.warmupPrograms(this._warmupKeys);
    };
    this.canvas.addEventListener("webglcontextlost", this._onContextLost);
    this.canvas.addEventListener("webglcontextrestored", this._onContextRestored);
  }

  _releaseUploads() {
    for (const node of this._instanceUploads) {
      if (node.isGpuRingMesh) node.ring.dispose();
      else node.dispose();
    }
    for (const geo of this._geometryUploads) geo.releaseGpu();
    for (const texture of this._textureUploads) texture.dispose();
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.canvas.removeEventListener("webglcontextlost", this._onContextLost);
    this.canvas.removeEventListener("webglcontextrestored", this._onContextRestored);
    this._releaseUploads();
    const gl = this.gl;
    if (!gl.isContextLost()) {
      for (const target of [
        this.wakeA,
        this.wakeB,
        this.shadowTarget,
        this.msaaTarget,
        this.hdrTarget,
        this.bloomA,
        this.bloomB,
        this.bloomC,
      ]) {
        this._deleteTarget(target);
      }
      for (const tex of [this.whiteTex, this.zeroTex, this.shadowFallbackTex]) if (tex) gl.deleteTexture(tex);
      for (const vao of [this.dummyVao, this._wakeVao]) if (vao) gl.deleteVertexArray(vao);
      for (const buffer of [this.frameUbo, this._wakePosBuf, this._wakeIdxBuf, this._wakeStampBuf])
        if (buffer) gl.deleteBuffer(buffer);
      for (const program of this.programs.values()) gl.deleteProgram(program.program);
      for (const shader of this._shaderCache.values()) gl.deleteShader(shader);
    }
    this.programs.clear();
    this._shaderCache.clear();
  }

  getContext() {
    return this.gl;
  }

  setPixelRatio(dpr) {
    this.dpr = Math.max(1, dpr || 1);
  }

  setClearColor(color, alpha = 1) {
    if (typeof color === "number") this.clearColor.setHex(color);
    else if (color) this.clearColor.copy(color);
    this.clearAlpha = alpha;
  }

  setSize(w, h, updateStyle = true) {
    this.width = Math.max(1, Math.round(w));
    this.height = Math.max(1, Math.round(h));
    const pw = Math.max(1, Math.floor(this.width * this.dpr));
    const ph = Math.max(1, Math.floor(this.height * this.dpr));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    if (updateStyle) {
      this.canvas.style.width = `${this.width}px`;
      this.canvas.style.height = `${this.height}px`;
    }
    if (this.pixelWidth !== pw || this.pixelHeight !== ph || !this.hdrTarget) {
      this.pixelWidth = pw;
      this.pixelHeight = ph;
      this._initPostTargets();
    }
  }

  _makeSolidTex(r, g, b, a) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, a]));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return tex;
  }
  _makeShadowFallbackTex() {
    return _makeShadowFallbackTex(this);
  }

  _initShadowTarget(requestedSize) {
    this._shadowValid = false;
    this._fullShadowSize ??= this.shadowMap.size;
    if (!requestedSize) requestedSize = this.powerLevel >= 2 ? this._fullShadowSize >> 1 : this._fullShadowSize;
    return _initShadowTarget(this, requestedSize);
  }

  _createMsaaTarget(w, h, useHalf) {
    return _createMsaaTarget(this, w, h, useHalf);
  }

  _createColorTarget(w, h, withDepth, forceHalf = null, preferPackedHdr = true) {
    return _createColorTarget(this, w, h, withDepth, forceHalf, preferPackedHdr);
  }

  _deleteTarget(t) {
    return _deleteTarget(this, t);
  }

  _initPostTargets() {
    return _initPostTargets(this);
  }

  resetAdaptivePacing() {
    return resetAdaptivePacing(this);
  }

  updateAdaptiveScale(now, targetMs) {
    return updateAdaptiveScale(this, now, targetMs);
  }

  _getProgram(key) {
    let p = this.programs.get(key);
    if (p) return p;
    let src;
    switch (key) {
      case "shadow":
        src = shadowProgram(false);
        break;
      case "shadow_inst":
        src = shadowProgram("mat4");
        break;
      case "shadow_compact":
        src = shadowProgram("compact");
        break;
      case "shadow_debris":
        src = shadowProgram("debris");
        break;
      case "stylized":
        src = stylizedProgram(false);
        break;
      case "stylized_inst":
        src = stylizedProgram("mat4");
        break;
      case "stylized_compact":
        src = stylizedProgram("compact");
        break;
      case "floor":
        src = floorProgram();
        break;
      case "emissive":
        src = emissiveProgram(false);
        break;
      case "emissive_inst":
        src = emissiveProgram("mat4");
        break;
      case "emissive_compact":
        src = emissiveProgram("compact");
        break;
      case "aurora":
        src = auroraProgram();
        break;
      case "lightShaft":
        src = lightShaftProgram();
        break;
      case "aegis":
        src = aegisProgram();
        break;
      case "flame_inst":
        src = flameProgram();
        break;
      case "abilityWave_inst":
        src = abilityWaveProgram();
        break;
      case "abilityField_inst":
        src = abilityFieldProgram();
        break;
      case "abilityCore_inst":
        src = abilityCoreProgram();
        break;
      case "zoneTelegraph_inst":
        src = zoneTelegraphProgram();
        break;
      case "floorMark_inst":
        src = floorMarkProgram();
        break;
      case "smoke_inst":
        src = smokeProgram();
        break;
      case "gpuParticle":
        src = gpuParticleProgram();
        break;
      case "gpuDebris":
        src = gpuDebrisProgram();
        break;
      case "wakeDecay":
        src = wakeDecayProgram();
        break;
      case "wakeStamp":
        src = wakeStampProgram();
        break;
      case "bloomPrefilter":
        src = bloomPrefilterProgram();
        break;
      case "bloomKawase":
        src = bloomKawaseProgram();
        break;
      case "postComposite":
        src = postCompositeProgram();
        break;
      default:
        if (key.startsWith("floor_")) {
          src = floorProgram(Number(key.slice(6)));
        } else if (key.startsWith("hazard_")) {
          src = hazardSurfaceProgram(key.slice(7).replace("_inst", ""));
        } else {
          src = stylizedProgram(key.endsWith("_compact") ? "compact" : key.endsWith("_inst") ? "mat4" : false);
        }
    }
    const sceneShader = !/^(shadow|wake|bloom|postComposite)/.test(key);
    p = createProgram(this.gl, src.vs, sceneShader ? directOutputShader(src.fs) : src.fs, key, this._shaderCache);
    this._curProg = null;
    p.id = this._nextProgId++;
    this.programs.set(key, p);
    return p;
  }

  // Compile every program up front, while the loading screen is up. iOS Safari links GL
  // programs synchronously on first use - tens to hundreds of ms of main-thread stall per new
  // program - so the first wave that showed a new biome floor or hazard surface froze right in
  // the wave transition. Desktop drivers hide this cost; phones cannot. The renderer passes every
  // key _getProgram can build (the fixed cases here plus floor styles and hazard surfaces), so no
  // in-run frame ever waits for a link.
  warmupPrograms(keys) {
    this._warmupKeys = Array.isArray(keys) ? [...keys] : [];
    for (let i = 0; i < this._warmupKeys.length; i++) this._getProgram(this._warmupKeys[i]);
  }

  _useProgram(p) {
    if (this._curProg !== p) {
      this.gl.useProgram(p.program);
      this._curProg = p;
      this.info.render.programSwitches++;
    }
  }

  _bindVao(vao) {
    if (this._curVao !== vao) {
      this.gl.bindVertexArray(vao);
      this._curVao = vao;
    }
  }
  _syncTexture(texObj) {
    return _syncTexture(this, texObj);
  }

  _bindBaseAttribs(gl, base) {
    return _bindBaseAttribs(this, gl, base);
  }

  _ensureGeometry(geo) {
    return _ensureGeometry(this, geo);
  }

  _ensureInstanced(node) {
    return _ensureInstanced(this, node);
  }

  _ensureCompactInstanced(node) {
    return _ensureCompactInstanced(this, node);
  }

  _ensureGpuRing(node) {
    return _ensureGpuRing(this, node);
  }

  _setState(mat) {
    const gl = this.gl;
    const blendKey = mat.additive ? "add" : mat.transparent ? "alpha" : "none";
    if (this._curBlend !== blendKey) {
      if (blendKey === "none") {
        gl.disable(gl.BLEND);
      } else {
        gl.enable(gl.BLEND);
        if (blendKey === "add") gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      this._curBlend = blendKey;
    }
    if (this._curDepthWrite !== mat.depthWrite) {
      gl.depthMask(mat.depthWrite);
      this._curDepthWrite = mat.depthWrite;
    }
    if (this._curDepthTest !== mat.depthTest) {
      if (mat.depthTest) gl.enable(gl.DEPTH_TEST);
      else gl.disable(gl.DEPTH_TEST);
      this._curDepthTest = mat.depthTest;
    }
    this._setCull(!mat.doubleSide);
  }

  _setCull(cull) {
    const gl = this.gl;
    if (this._curCull !== cull) {
      if (cull) gl.enable(gl.CULL_FACE);
      else gl.disable(gl.CULL_FACE);
      this._curCull = cull;
    }
  }

  _uniformLinear3(loc, col, prog = this._curProg, key = "") {
    if (!loc || !col) return;
    _cacheLinearColor(col);
    if (prog && key) {
      const c = prog.cache;
      let slot = c[key];
      if (!slot) {
        slot = c[key] = [col._lr, col._lg, col._lb];
        this.gl.uniform3f(loc, col._lr, col._lg, col._lb);
        return;
      }
      if (slot[0] === col._lr && slot[1] === col._lg && slot[2] === col._lb) return;
      slot[0] = col._lr;
      slot[1] = col._lg;
      slot[2] = col._lb;
    }
    this.gl.uniform3f(loc, col._lr, col._lg, col._lb);
  }

  _uploadFrameUbo(scene, camera) {
    const gl = this.gl;
    const u = this._uboData;
    u.set(camera.viewProjMatrix.elements, 0);
    u.set(this._lightSpace.elements, 16);

    u[32] = camera.position.x;
    u[33] = camera.position.y;
    u[34] = camera.position.z;
    u[35] = scene.time;

    const cw = camera.matrixWorld.elements;
    u[36] = cw[0];
    u[37] = cw[1];
    u[38] = cw[2];
    u[39] = scene.darkness;

    u[40] = cw[4];
    u[41] = cw[5];
    u[42] = cw[6];
    u[43] = scene.biomeIndex;

    u[44] = scene.sunDir.x;
    u[45] = scene.sunDir.y;
    u[46] = scene.sunDir.z;
    u[47] = scene.sunIntensity;

    _cacheLinearColor(scene.sunColor);
    u[48] = scene.sunColor._lr;
    u[49] = scene.sunColor._lg;
    u[50] = scene.sunColor._lb;
    u[51] = this.shadowMap.enabled && this.shadowTarget ? 1 : 0;

    _cacheLinearColor(scene.hemiSky);
    u[52] = scene.hemiSky._lr;
    u[53] = scene.hemiSky._lg;
    u[54] = scene.hemiSky._lb;
    u[55] = scene.hemiIntensity;

    _cacheLinearColor(scene.hemiGround);
    const texMask =
      (this.textures.terrain?.ready ? 1 : 0) |
      (this.textures.surface?.ready ? 2 : 0) |
      (this.textures.vfx?.ready ? 4 : 0);
    u[56] = scene.hemiGround._lr;
    u[57] = scene.hemiGround._lg;
    u[58] = scene.hemiGround._lb;
    u[59] = texMask;

    u[60] = scene.fillDir.x;
    u[61] = scene.fillDir.y;
    u[62] = scene.fillDir.z;
    u[63] = scene.fillIntensity;

    _cacheLinearColor(scene.fillColor);
    u[64] = scene.fillColor._lr;
    u[65] = scene.fillColor._lg;
    u[66] = scene.fillColor._lb;
    u[67] = scene.wakeStrength ?? 1;

    _cacheLinearColor(scene.shadowTint);
    u[68] = scene.shadowTint._lr;
    u[69] = scene.shadowTint._lg;
    u[70] = scene.shadowTint._lb;
    u[71] = scene.particleClearTime ?? -1;

    _cacheLinearColor(scene.rimColor);
    u[72] = scene.rimColor._lr;
    u[73] = scene.rimColor._lg;
    u[74] = scene.rimColor._lb;
    u[75] = 0;

    _cacheLinearColor(scene.fogColor);
    u[76] = scene.fogColor._lr;
    u[77] = scene.fogColor._lg;
    u[78] = scene.fogColor._lb;
    u[79] = scene.fogNear;

    u[80] = scene.wakeHalf?.x || 22;
    u[81] = scene.wakeHalf?.y || 18;
    u[82] = scene.fogFar;
    u[83] = this.wakeA && this.wakeB ? (scene.wakeEnabled ?? 1) : 0;

    let maxActive = 0;
    for (let i = 0; i < 16; i++) {
      const l = scene.pointLights[i];
      const po = 84 + i * 4;
      const co = 148 + i * 4;
      u[po] = l.x;
      u[po + 1] = l.y;
      u[po + 2] = l.z;
      u[po + 3] = l.radius;
      if (l.intensity > 0.001) {
        if (l._cr !== l.r || l._cg !== l.g || l._cb !== l.b) {
          l._cr = l.r;
          l._cg = l.g;
          l._cb = l.b;
          l._lr = l.r > 0 ? Math.pow(l.r, 2.2) : 0;
          l._lg = l.g > 0 ? Math.pow(l.g, 2.2) : 0;
          l._lb = l.b > 0 ? Math.pow(l.b, 2.2) : 0;
        }
        u[co] = l._lr;
        u[co + 1] = l._lg;
        u[co + 2] = l._lb;
        u[co + 3] = l.intensity;
        maxActive = i + 1;
      } else {
        u[co] = 0;
        u[co + 1] = 0;
        u[co + 2] = 0;
        u[co + 3] = 0;
      }
    }
    u[75] = maxActive;

    const cloud = scene.cloud;
    u[212] = cloud ? cloud[0] : 0;
    u[213] = cloud ? cloud[1] : 0.05;
    u[214] = cloud ? cloud[2] : 0;
    u[215] = cloud ? cloud[3] : 0;

    gl.bindBuffer(gl.UNIFORM_BUFFER, this.frameUbo);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, u);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, this.frameUbo);
    this.info.render.uboUploads = 1;
  }
  _updateWakeField(scene) {
    return _updateWakeField(this, scene);
  }

  _u1f(prog, name, val) {
    const loc = prog.uniforms[name];
    if (loc && prog.cache[name] !== val) {
      prog.cache[name] = val;
      this.gl.uniform1f(loc, val);
    }
  }

  _u1i(prog, name, val) {
    const loc = prog.uniforms[name];
    if (loc && prog.cache[name] !== val) {
      prog.cache[name] = val;
      this.gl.uniform1i(loc, val);
    }
  }

  _occlusionFade(prog, mat) {
    this._u1f(prog, "uOcclusionFade", mat.occlusionFade ? 1 : 0);
    const loc = prog.uniforms.uFadeTargets;
    if (mat.occlusionFade && loc && this._fadeTargets && prog.cache.fadeFrame !== this.info.render.frame) {
      prog.cache.fadeFrame = this.info.render.frame;
      this.gl.uniform4fv(loc, this._fadeTargets);
    }
  }

  _uModel(prog, node) {
    const loc = prog.uniforms.uModel;
    if (!loc) return;
    if (node._worldIdentity) {
      if (!prog.modelIdent) {
        this.gl.uniformMatrix4fv(loc, false, this._identity.elements);
        prog.modelIdent = true;
      }
      return;
    }
    prog.modelIdent = false;
    this.gl.uniformMatrix4fv(loc, false, node.worldMatrix.elements);
  }

  _drawNode(node) {
    const gl = this.gl;
    const mat = node.material;
    const inst = !!node.isInstancedMesh;
    const prog = node._cachedProg;
    this._useProgram(prog);
    this._setState(mat);
    this._u1f(prog, "uDirectOutput", this._directOutput ? 1 : 0);
    const u = prog.uniforms;
    this._uModel(prog, node);

    if (mat.shader === "stylized") {
      const spec = SURFACE_SPEC[mat.surface] || SURFACE_SPEC.stone;
      if (prog.cache.st0 !== spec[0] || prog.cache.st1 !== spec[1]) {
        prog.cache.st0 = spec[0];
        prog.cache.st1 = spec[1];
        gl.uniform2f(u.uSurfaceTile, spec[0], spec[1]);
      }
      this._uniformLinear3(u.uBaseColor, mat.color, prog, "uBaseColor");
      this._uniformLinear3(u.uEmissive, mat.emissive, prog, "uEmissive");
      this._u1f(prog, "uEmissiveIntensity", mat.emissiveIntensity);
      this._u1f(prog, "uOpacity", mat.opacity);
      this._u1f(prog, "uRimStrength", mat.rimStrength ?? spec[2]);
      this._u1f(prog, "uSpecPower", spec[3]);
      this._u1f(prog, "uInkStrength", mat.inkStrength ?? spec[4]);
      this._u1f(prog, "uSurfaceKind", spec[5]);
      this._u1f(prog, "uBiomeSkin", mat.biomeSkin ? 1 : 0);
      this._u1f(prog, "uFogEnabled", mat.fog ? 1 : 0);
      this._u1f(prog, "uDustFade", mat.surface === "dust" ? 1 : 0);
      this._u1f(prog, "uUseVertexColors", mat.vertexColors ? 1 : 0);
      this._u1f(prog, "uReedWind", +mat.reedWind || 0);
      this._u1f(prog, "uWakeReact", mat.wakeReact || 0);
      this._occlusionFade(prog, mat);
    } else if (mat.shader === "emissive") {
      this._occlusionFade(prog, mat);
      this._uniformLinear3(u.uBaseColor, mat.color, prog, "uBaseColor");
      this._u1f(prog, "uEmissiveIntensity", mat.emissiveIntensity);
      this._u1f(prog, "uOpacity", mat.opacity);
      this._u1f(prog, "uFogEnabled", mat.fog ? 1 : 0);
      this._u1f(prog, "uAdditive", mat.additive ? 1 : 0);
      this._u1i(prog, "uSpriteTile", mat.spriteTile);
      this._u1f(prog, "uUseVertexColors", mat.vertexColors ? 1 : 0);
    } else if (mat.shader === "floor") {
      const mu = mat.uniforms;
      if (u.uHalf && mu.uHalf) {
        const hx = mu.uHalf.value.x,
          hy = mu.uHalf.value.y;
        if (prog.cache.hx !== hx || prog.cache.hy !== hy) {
          prog.cache.hx = hx;
          prog.cache.hy = hy;
          gl.uniform2f(u.uHalf, hx, hy);
        }
      }
      if (mu.uGlaze) this._uniformLinear3(u.uFloorBase, mu.uGlaze.value, prog, "uFloorBase");
      if (mu.uGrid) this._uniformLinear3(u.uFloorTrim, mu.uGrid.value, prog, "uFloorTrim");
      if (mu.uAccent) this._uniformLinear3(u.uFloorAccent, mu.uAccent.value, prog, "uFloorAccent");
      if (mu.uPulse) this._u1f(prog, "uPulse", mu.uPulse.value);
      if (mu.uStyle) this._u1f(prog, "uStyle", mu.uStyle.value);
      if (mu.uDark) this._u1f(prog, "uFloorDark", mu.uDark.value);
      if (mu.uBreeze) this._u1f(prog, "uBreeze", mu.uBreeze.value);
    } else if (mat.shader === "aegis") {
      const mu = mat.uniforms;
      if (mu.uColor) this._uniformLinear3(u.uColor, mu.uColor.value, prog, "uColor");
      if (mu.uHit) this._u1f(prog, "uHit", mu.uHit.value);
      if (mu.uFade) this._u1f(prog, "uFade", mu.uFade.value);
    } else if (mat.shader === "lightShaft") {
      const mu = mat.uniforms;
      if (mu.uColor) this._uniformLinear3(u.uColor, mu.uColor.value, prog, "uColor");
      if (mu.uOpacity) this._u1f(prog, "uOpacity", mu.uOpacity.value);
    } else if (mat.shader === "zoneTelegraph") {
      const mu = mat.uniforms;
      if (mu.uWarn) this._uniformLinear3(u.uWarn, mu.uWarn.value, prog, "uWarn");
      this._u1i(prog, "uLane", mu.uLane?.value ?? 0);
    }

    if (inst) {
      const { base, vao } = this._ensureInstanced(node);
      this._bindVao(vao);
      if (base.ibo) gl.drawElementsInstanced(gl.TRIANGLES, base.count, base.indexType, 0, node.count);
      else gl.drawArraysInstanced(gl.TRIANGLES, 0, base.count, node.count);
      this.info.render.calls++;
      this.info.render.triangles += (base.count / 3) * node.count;
      this.info.render.instances += node.count;
    } else {
      const base = this._ensureGeometry(node.geometry);
      this._bindVao(base.vao);
      if (base.ibo) gl.drawElements(gl.TRIANGLES, base.count, base.indexType, 0);
      else gl.drawArrays(gl.TRIANGLES, 0, base.count);
      this.info.render.calls++;
      this.info.render.triangles += base.count / 3;
      this.info.render.instances++;
    }
  }

  _collect(node, checkShadow) {
    if (!node.visible) return;
    if (node.isMesh && node.geometry && node.material) {
      if (node.isInstancedMesh && node.count <= 0) return;
      const mat = node.material;
      const inst = !!node.isInstancedMesh;
      const solid = mat.shader === "stylized" || (mat.shader === "emissive" && mat.spriteTile < 0);
      const casts = checkShadow && (node.castShadow ?? solid) && mat.depthWrite && !mat.transparent && !mat.additive;

      let camVis = true;
      let shadVis = casts;
      if (!inst && node.frustumCulled && mat.shader !== "floor") {
        const ws = node.getWorldSphere();
        if (ws && ws.r > 0) {
          camVis = _sphereInFrustum(this._camPlanes, ws);
          if (!camVis) this.info.render.culled++;
          if (casts) shadVis = _sphereInFrustum(this._shadowPlanes, ws);
        }
      }

      if (shadVis) {
        if (!inst) this._shadowsStatic.push(node);
        else if (node.isCompactInstanced) this._shadowsCompact.push(node);
        else if (node.isGpuDebrisMesh) {
          if (!this.isMobile) this._shadowsDebris.push(node);
        } else this._shadowsInst.push(node);
      }

      if (camVis) {
        if (mat.shader === "floor") {
          const st = Math.round(mat.uniforms?.uStyle?.value ?? 5);
          if (node._progCtxGen !== this._ctxGen || node._progFloorStyle !== st) {
            node._progFloorStyle = st;
            node._progCtxGen = this._ctxGen;
            node._cachedProg = this._getProgram(`floor_${st}`);
          }
        } else if (node._progCtxGen !== this._ctxGen || node._progShader !== mat.shader) {
          const key = node.isGpuRingMesh
            ? mat.shader
            : node.isCompactInstanced
              ? `${mat.shader}_compact`
              : inst
                ? `${mat.shader}_inst`
                : mat.shader;
          node._progShader = mat.shader;
          node._progCtxGen = this._ctxGen;
          node._cachedProg = this._getProgram(key);
        }
        if (mat.transparent || mat.additive) this._trans.push(node);
        else this._opaque.push(node);
      }
    }
    const ch = node.children;
    for (let i = 0; i < ch.length; i++) this._collect(ch[i], checkShadow);
  }
  _computeLightSpace(scene, camera) {
    return _computeLightSpace(this, scene, camera);
  }

  render(scene, camera) {
    const gl = this.gl;
    if (this.disposed || gl.isContextLost()) return;
    const stats = this.info.render;
    stats.frame++;
    stats.calls = 0;
    stats.triangles = 0;
    stats.instances = 0;
    stats.culled = 0;
    stats.programSwitches = 0;
    stats.uboUploads = 0;
    stats.renderScale = this.renderScale;
    stats.powerLevel = this.powerLevel;

    this._fadeTargets = scene.fadeTargets;
    Node._matrixUpdates = 0;
    scene.updateWorldMatrix(true);
    stats.matrixUpdates = Node._matrixUpdates;
    camera.updateMatrixWorld();

    const doShadows = !!(this.shadowMap.enabled && this.shadowTarget);
    const renderShadows =
      doShadows &&
      !(
        this._shadowValid &&
        this._shadowScene === scene &&
        // High-refresh phones and power level 3 redraw the shadow map every other frame
        ((this.isMobile && this._targetFrameMs > 0 && this._targetFrameMs < 11) || this.powerLevel >= 3) &&
        (stats.frame & 1) === 0
      );
    if (renderShadows) {
      this._computeLightSpace(scene, camera);
      _extractFrustumPlanes(this._lightSpace, this._shadowPlanes);
      this._shadowValid = true;
      this._shadowScene = scene;
    }
    _extractFrustumPlanes(camera.viewProjMatrix, this._camPlanes);

    // Upload shared FrameUniforms UBO once per frame for all shadow & scene shaders
    this._uploadFrameUbo(scene, camera);

    this._shadowsStatic.length = 0;
    this._shadowsInst.length = 0;
    this._shadowsCompact.length = 0;
    this._shadowsDebris.length = 0;
    this._opaque.length = 0;
    this._trans.length = 0;
    this._collect(scene, renderShadows);

    this._opaque.sort(_sortOpaque);
    this._trans.sort(_sortTrans);

    this._curProg = null;
    this._curVao = null;
    this._curBlend = "";
    this._curDepthWrite = null;
    this._curDepthTest = null;
    this._curCull = null;

    // 1. GPU Arena Wake Field Pass (256x256 ping-pong decay + instanced footprint/dash/blast stamps)
    const wakeTex = this._updateWakeField(scene);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, wakeTex);

    // 2. Directional Shadow Pass (texel-snapped ortho cascade, 60 Hz cadence on 120 Hz mobile)
    if (renderShadows) {
      const sz = this.shadowTarget.size;
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowTarget.fbo);
      gl.viewport(0, 0, sz, sz);
      gl.disable(gl.BLEND);
      gl.enable(gl.DEPTH_TEST);
      gl.depthMask(true);
      this._setCull(true);
      gl.cullFace(gl.BACK);
      gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.polygonOffset(1.5, 1.9);
      gl.clear(gl.DEPTH_BUFFER_BIT);

      if (this._shadowsStatic.length) {
        const spStatic = this._getProgram("shadow");
        this._useProgram(spStatic);
        for (let i = 0; i < this._shadowsStatic.length; i++) {
          const node = this._shadowsStatic[i];
          this._setCull(!node.material.doubleSide);
          this._uModel(spStatic, node);
          this._u1f(spStatic, "uReedWind", +node.material.reedWind || 0);
          this._u1f(spStatic, "uWakeReact", node.material.wakeReact || 0);
          const base = this._ensureGeometry(node.geometry);
          this._bindVao(base.vao);
          if (base.ibo) gl.drawElements(gl.TRIANGLES, base.count, base.indexType, 0);
          else gl.drawArrays(gl.TRIANGLES, 0, base.count);
          stats.calls++;
          stats.triangles += base.count / 3;
        }
      }
      if (this._shadowsCompact.length) {
        const spComp = this._getProgram("shadow_compact");
        this._useProgram(spComp);
        for (let i = 0; i < this._shadowsCompact.length; i++) {
          const node = this._shadowsCompact[i];
          this._setCull(!node.material.doubleSide);
          const { base, vao } = this._ensureCompactInstanced(node);
          this._bindVao(vao);
          if (base.ibo) gl.drawElementsInstanced(gl.TRIANGLES, base.count, base.indexType, 0, node.count);
          else gl.drawArraysInstanced(gl.TRIANGLES, 0, base.count, node.count);
          stats.calls++;
          stats.triangles += (base.count / 3) * node.count;
        }
      }
      if (this._shadowsInst.length) {
        const spInst = this._getProgram("shadow_inst");
        this._useProgram(spInst);
        for (let i = 0; i < this._shadowsInst.length; i++) {
          const node = this._shadowsInst[i];
          this._setCull(!node.material.doubleSide);
          this._uModel(spInst, node);
          this._u1f(spInst, "uReedWind", +node.material.reedWind || 0);
          this._u1f(spInst, "uWakeReact", node.material.wakeReact || 0);
          const { base, vao } = this._ensureInstanced(node);
          this._bindVao(vao);
          if (base.ibo) gl.drawElementsInstanced(gl.TRIANGLES, base.count, base.indexType, 0, node.count);
          else gl.drawArraysInstanced(gl.TRIANGLES, 0, base.count, node.count);
          stats.calls++;
          stats.triangles += (base.count / 3) * node.count;
        }
      }
      if (this._shadowsDebris.length) {
        const spDeb = this._getProgram("shadow_debris");
        this._useProgram(spDeb);
        for (let i = 0; i < this._shadowsDebris.length; i++) {
          const node = this._shadowsDebris[i];
          this._setCull(!node.material.doubleSide);
          const { base, vao } = this._ensureGpuRing(node);
          this._bindVao(vao);
          if (base.ibo) gl.drawElementsInstanced(gl.TRIANGLES, base.count, base.indexType, 0, node.count);
          else gl.drawArraysInstanced(gl.TRIANGLES, 0, base.count, node.count);
          stats.calls++;
          stats.triangles += (base.count / 3) * node.count;
        }
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
    }

    // Bind global texture units: 0=shadow, 1=terrain, 2=surface, 3=vfx, 4=occlusion, 5=wakeMap
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, doShadows ? this.shadowTarget.depthTex : this.shadowFallbackTex);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this._syncTexture(this.textures.terrain));
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, this._syncTexture(this.textures.surface));
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, this._syncTexture(this.textures.vfx));
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, this._syncTexture(this.textures.occlusion));

    // 3. Main Scene Pass (into 4x MSAA HDR renderbuffer when available, else single-sample HDR FBO)
    const usePost = this.postEnabled && this.hdrTarget;
    const useBloom = usePost && scene.bloomStrength > 0 && this.bloomA && this.bloomB;
    this._directOutput = !usePost;
    const mainFbo = usePost ? (this.msaaTarget ? this.msaaTarget.fbo : this.hdrTarget.fbo) : null;
    const mainW = usePost ? this.rtWidth : this.pixelWidth;
    const mainH = usePost ? this.rtHeight : this.pixelHeight;
    gl.bindFramebuffer(gl.FRAMEBUFFER, mainFbo);
    gl.viewport(0, 0, mainW, mainH);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    _cacheLinearColor(this.clearColor);
    const { _lr: red, _lg: green, _lb: blue } = this.clearColor;
    if (usePost) gl.clearColor(red, green, blue, 1);
    else gl.clearColor(displayChannel(red), displayChannel(green), displayChannel(blue), 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this._curBlend = "";
    this._curDepthWrite = true;
    this._curDepthTest = true;
    this._curCull = null;

    for (let i = 0; i < this._opaque.length; i++) this._drawNode(this._opaque[i]);
    for (let i = 0; i < this._trans.length; i++) this._drawNode(this._trans[i]);

    // 4. MSAA Resolve -> Selective Dual-Kawase Bloom -> Stylized ACES Tone-Map (+ Edge Smoothing Fallback)
    if (usePost) {
      if (this.msaaTarget) {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.msaaTarget.fbo);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.hdrTarget.fbo);
        if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, this._colorAttach);
        gl.blitFramebuffer(
          0,
          0,
          this.rtWidth,
          this.rtHeight,
          0,
          0,
          this.rtWidth,
          this.rtHeight,
          gl.COLOR_BUFFER_BIT,
          gl.NEAREST,
        );
        if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER, this._msaaInvalidate);
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
      } else if (gl.invalidateFramebuffer) {
        gl.invalidateFramebuffer(gl.FRAMEBUFFER, this._shadowDepthAttach);
      }
      gl.disable(gl.DEPTH_TEST);
      gl.depthMask(false);
      gl.disable(gl.BLEND);
      gl.disable(gl.CULL_FACE);
      this._bindVao(this.dummyVao);

      const bloomRange = useBloom && !this.bloomA.isHalf ? 1.85 : 1;
      if (useBloom) {
        // Prefilter bright emissives -> bloomA (half-res on desktop, quarter-res on mobile)
        const pre = this._getProgram("bloomPrefilter");
        this._useProgram(pre);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
        if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.FRAMEBUFFER, this._colorAttach);
        gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.hdrTarget.tex);
        const bloomThresh = this.hdrTarget.isHalf ? scene.bloomThreshold : Math.min(scene.bloomThreshold, 0.78);
        gl.uniform1f(pre.uniforms.uThreshold, bloomThresh);
        gl.uniform1f(pre.uniforms.uRange, bloomRange);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Kawase downsample 1 -> bloomB
        const kaw = this._getProgram("bloomKawase");
        this._useProgram(kaw);
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
        if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.FRAMEBUFFER, this._colorAttach);
        gl.viewport(0, 0, this.bloomB.width, this.bloomB.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomA.tex);
        gl.uniform1f(kaw.uniforms.uOffset, 1.15);
        gl.drawArrays(gl.TRIANGLES, 0, 3);

        // Kawase downsample 2 -> bloomC (desktop eighth-res) -> upsample -> bloomB
        if (this.bloomC) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomC.fbo);
          if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.FRAMEBUFFER, this._colorAttach);
          gl.viewport(0, 0, this.bloomC.width, this.bloomC.height);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
          gl.uniform1f(kaw.uniforms.uOffset, 1.45);
          gl.drawArrays(gl.TRIANGLES, 0, 3);

          gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomB.fbo);
          if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.FRAMEBUFFER, this._colorAttach);
          gl.viewport(0, 0, this.bloomB.width, this.bloomB.height);
          gl.activeTexture(gl.TEXTURE0);
          gl.bindTexture(gl.TEXTURE_2D, this.bloomC.tex);
          gl.uniform1f(kaw.uniforms.uOffset, 1.65);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
        }

        // Kawase final upsample -> bloomA
        gl.bindFramebuffer(gl.FRAMEBUFFER, this.bloomA.fbo);
        if (gl.invalidateFramebuffer) gl.invalidateFramebuffer(gl.FRAMEBUFFER, this._colorAttach);
        gl.viewport(0, 0, this.bloomA.width, this.bloomA.height);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.bloomB.tex);
        gl.uniform1f(kaw.uniforms.uOffset, 1.55);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }

      // Final ACES tone-mapped composite -> full-DPR canvas backbuffer
      const comp = this._getProgram("postComposite");
      this._useProgram(comp);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.pixelWidth, this.pixelHeight);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.hdrTarget.tex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, useBloom ? this.bloomA.tex : this.zeroTex);
      gl.uniform1f(comp.uniforms.uBloomStrength, useBloom ? scene.bloomStrength * bloomRange : 0);
      gl.uniform1f(comp.uniforms.uFlash, this.flash);
      const grade = this.grade;
      if (comp.uniforms.uGradeShadow) {
        gl.uniform3fv(comp.uniforms.uGradeShadow, grade ? grade.shadow : ONE3);
        gl.uniform3fv(comp.uniforms.uGradeHigh, grade ? grade.high : ONE3);
        gl.uniform2f(comp.uniforms.uGradeSatCon, grade ? grade.sat : 1, grade ? grade.con : 1);
        gl.uniform1f(comp.uniforms.uDanger, grade ? grade.danger : 0);
        if (comp.uniforms.uHeat) gl.uniform3fv(comp.uniforms.uHeat, grade?.heat || ZERO3);
      }
      if (comp.uniforms.uWaveCount) {
        const waves = grade ? grade.waveCount : 0;
        gl.uniform1i(comp.uniforms.uWaveCount, waves);
        gl.uniform1f(comp.uniforms.uAspect, this.pixelWidth / Math.max(1, this.pixelHeight));
        if (waves && comp.uniforms.uWaves) gl.uniform4fv(comp.uniforms.uWaves, grade.waveData);
      }
      const sceneDpr = this.dpr * this.sceneScale * this.renderScale;
      const aaStrength = sceneDpr >= 1.6 ? 0.68 : 1;
      // Multisampling averages before tone mapping, so very bright edges (lamps, lava, warnings) still need a touch.
      gl.uniform1f(comp.uniforms.uAaFallback, this.msaaTarget ? 0.4 : aaStrength);
      if (comp.uniforms.uSharpen) {
        const scaleDeficit = Math.max(0, Math.min(1, (1 - this.renderScale * this.sceneScale) * 3));
        gl.uniform1f(comp.uniforms.uSharpen, 0.24 + scaleDeficit * 0.32);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    this._bindVao(null);
  }
};

export { WebGL2Engine };
