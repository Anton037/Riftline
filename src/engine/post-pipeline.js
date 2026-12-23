// On mobile tile GPUs, packed 32-bit R11F_G11F_B10F cuts HDR bandwidth in half against 64-bit RGBA16F.
function packedHdr(engine) {
  return !!(engine.isMobile && engine.floatHdrExt && engine.gl.R11F_G11F_B10F && !engine.noPackedHdr);
}

export function _createMsaaTarget(engine, w, h, useHalf) {
  const gl = engine.gl;
  // Phones get 4x too: their tile memory makes the samples cheap, and smooth outlines matter more there than extra
  // pixels (renderer.resize keeps the scene to about two render pixels per CSS pixel in return).
  const wantSamples = (engine.powerLevel || 0) >= 3 || (!engine.isMobile && w * h > 3_600_000) ? 2 : 4;
  // Packed HDR halves the bandwidth of the samples and of the resolve on phones.
  const internalFmt = !useHalf ? gl.RGBA8 : packedHdr(engine) ? gl.R11F_G11F_B10F : gl.RGBA16F;
  const colorSamples = gl.getInternalformatParameter(gl.RENDERBUFFER, internalFmt, gl.SAMPLES);
  const depthSamples = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, gl.SAMPLES);
  // Request a count that both attachments actually support. Drivers can round 2x up to 4x.
  const samples = colorSamples.find((count) => count >= 2 && count <= wantSamples && depthSamples.includes(count));
  if (!samples) return null;
  const fbo = gl.createFramebuffer();
  const colorRb = gl.createRenderbuffer();
  const depthRb = gl.createRenderbuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.bindRenderbuffer(gl.RENDERBUFFER, colorRb);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, internalFmt, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, colorRb);
  gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
  gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindRenderbuffer(gl.RENDERBUFFER, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) {
    gl.deleteFramebuffer(fbo);
    gl.deleteRenderbuffer(colorRb);
    gl.deleteRenderbuffer(depthRb);
    return null;
  }
  return { fbo, colorRb, depthRb, width: w, height: h, samples, isHalf: useHalf };
}

export function _createColorTarget(engine, w, h, withDepth, forceHalf = null, preferPackedHdr = true) {
  const gl = engine.gl;
  const useHalf = forceHalf !== null ? forceHalf : !!engine.hdrExt;
  const usePacked = useHalf && preferPackedHdr && packedHdr(engine);
  const internalFmt = usePacked ? gl.R11F_G11F_B10F : useHalf ? gl.RGBA16F : gl.RGBA8;
  const fmt = usePacked ? gl.RGB : gl.RGBA;
  const type = usePacked ? gl.UNSIGNED_INT_10F_11F_11F_REV : useHalf ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE;
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, internalFmt, w, h, 0, fmt, type, null);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  let depthRb = null;
  if (withDepth) {
    depthRb = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depthRb);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depthRb);
  }
  const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  if (!ok) {
    engine._deleteTarget({ fbo, tex, depthRb });
    if (usePacked) {
      // The multisampled target has to match this format to resolve into it, so the whole engine drops packed HDR.
      engine.noPackedHdr = true;
      return engine._createColorTarget(w, h, withDepth, true, false);
    }
    if (useHalf) {
      engine.hdrExt = null;
      return engine._createColorTarget(w, h, withDepth, false, false);
    }
    return null;
  }
  return { fbo, tex, depthRb, width: w, height: h, isHalf: useHalf };
}

export function _deleteTarget(engine, t) {
  if (!t) return;
  const gl = engine.gl;
  if (t.fbo) gl.deleteFramebuffer(t.fbo);
  if (t.tex) gl.deleteTexture(t.tex);
  if (t.depthTex) gl.deleteTexture(t.depthTex);
  if (t.colorRb) gl.deleteRenderbuffer(t.colorRb);
  if (t.depthRb) gl.deleteRenderbuffer(t.depthRb);
}

export function _initPostTargets(engine) {
  engine._deleteTarget(engine.msaaTarget);
  engine._deleteTarget(engine.hdrTarget);
  engine._deleteTarget(engine.bloomA);
  engine._deleteTarget(engine.bloomB);
  engine._deleteTarget(engine.bloomC);
  engine.msaaTarget = null;
  engine.hdrTarget = engine.bloomA = engine.bloomB = engine.bloomC = null;
  if (!engine.postEnabled) return;
  const scale = engine.renderScale * (engine.sceneScale || 1);
  const rw = Math.max(2, Math.round(engine.pixelWidth * scale));
  const rh = Math.max(2, Math.round(engine.pixelHeight * scale));
  engine.rtWidth = rw;
  engine.rtHeight = rh;
  let msaa = engine._createMsaaTarget(rw, rh, !!engine.hdrExt);
  const packed = packedHdr(engine);
  let hdr = engine._createColorTarget(rw, rh, !msaa, msaa ? msaa.isHalf : !!engine.hdrExt);
  if (!hdr) {
    engine._deleteTarget(msaa);
    return;
  }
  if (msaa && (hdr.isHalf !== msaa.isHalf || packedHdr(engine) !== packed)) {
    engine._deleteTarget(msaa);
    msaa = engine._createMsaaTarget(rw, rh, hdr.isHalf);
    if (!msaa) {
      engine._deleteTarget(hdr);
      hdr = engine._createColorTarget(rw, rh, true, hdr.isHalf, true);
    }
  }
  engine.msaaTarget = msaa;
  engine.hdrTarget = hdr;
  if (!hdr) return;
  if (engine.isMobile) {
    // Mobile TBDR GPUs pay heavily for every FBO switch and half-res float pass.
    // Prefiltering directly to quarter-res RGBA8 + 1 Kawase octave cuts bloom bandwidth by ~87%.
    const qw = Math.max(2, rw >> 2);
    const qh = Math.max(2, rh >> 2);
    engine.bloomA = engine._createColorTarget(qw, qh, false, false);
    engine.bloomB = engine._createColorTarget(Math.max(2, qw >> 1), Math.max(2, qh >> 1), false, false);
    engine.bloomC = null;
  } else {
    const bw = Math.max(2, rw >> 1);
    const bh = Math.max(2, rh >> 1);
    const qw = Math.max(2, bw >> 1);
    const qh = Math.max(2, bh >> 1);
    engine.bloomA = engine._createColorTarget(bw, bh, false);
    engine.bloomB = engine._createColorTarget(qw, qh, false);
    engine.bloomC = engine._createColorTarget(Math.max(2, qw >> 1), Math.max(2, qh >> 1), false);
  }
}

export function resetAdaptivePacing(engine) {
  engine._lastFrameTs = null;
}

/* The steps the adaptive renderer walks down under sustained load and back up when frames are on budget again.
   The first steps only lower the resolution a little. The low-power steps after them (5.12) help weak phones and
   laptops: a lower resolution, then half-size shadows, then half the edge samples and shadows redrawn every other
   frame. Shadows, bloom and smooth edges always stay on, so the diorama keeps its look. The lowest step still draws
   about 1.5 pixels per CSS pixel on a phone: below that the picture reads as broken rather than as a bit soft. */
const STEPS = [
  { scale: 1, power: 0 },
  { scale: 0.92, power: 0 },
  { scale: 0.85, power: 0 },
];
const MOBILE_STEPS = [...STEPS, { scale: 0.8, power: 0 }];
const LOW_POWER_STEPS = [
  { scale: 0.78, power: 1 },
  { scale: 0.75, power: 2 },
  { scale: 0.72, power: 3 },
];
export function adaptiveSteps(engine) {
  return [...(engine.isMobile ? MOBILE_STEPS : STEPS), ...LOW_POWER_STEPS];
}
// A low-power step is only taken after this long since the last change, so a short dip never reaches it.
const LOW_POWER_COOLDOWN_MS = 6000;

// The step the engine is on: the one of its power level whose resolution is closest to the current one.
function currentStep(steps, engine) {
  const power = engine.powerLevel || 0;
  let best = -1;
  for (let i = 0; i < steps.length; i++) {
    if (steps[i].power !== power) continue;
    if (best < 0 || Math.abs(steps[i].scale - engine.renderScale) < Math.abs(steps[best].scale - engine.renderScale))
      best = i;
  }
  return Math.max(0, best);
}

export function updateAdaptiveScale(engine, now, targetMs) {
  if (!engine.adaptiveScale || !Number.isFinite(targetMs) || engine.gl.isContextLost()) return;
  const dtMs = now - (engine._lastFrameTs ?? now);
  engine._lastFrameTs = now;
  if (dtMs <= 0 || dtMs >= 1500 || Math.abs(targetMs - engine._targetFrameMs) > targetMs * 0.05) {
    engine._targetFrameMs = targetMs;
    engine._emaMs = targetMs;
    engine._overBudgetStreak = engine._underBudgetStreak = 0;
    return;
  }

  // Several long frames in a row still indicate load. Limit the effect of a single stall on the average.
  engine._emaMs += (Math.min(dtMs, targetMs * 6) - engine._emaMs) * 0.14;
  const highRefresh = targetMs < 11;
  engine._overBudgetStreak = engine._emaMs > targetMs * (highRefresh ? 1.12 : 1.24) ? engine._overBudgetStreak + 1 : 0;
  engine._underBudgetStreak = engine._emaMs < targetMs * (highRefresh ? 1.04 : 1.1) ? engine._underBudgetStreak + 1 : 0;
  const cooldown = engine.isMobile ? 2500 : 1800;
  const sinceChange = now - engine._lastScaleChangeTs;
  if (sinceChange < cooldown) return;
  const steps = adaptiveSteps(engine),
    at = currentStep(steps, engine);
  const severeLoad = engine._emaMs > targetMs * 2.2 && dtMs > targetMs * 2;
  let next = at;
  if (engine._overBudgetStreak > (severeLoad ? 8 : 20) && at < steps.length - 1) {
    if (steps[at + 1].power > 0 && sinceChange < LOW_POWER_COOLDOWN_MS) return;
    next = at + 1;
    // If the extra pixels quickly cost frames again, wait longer before retrying.
    engine._scaleRetryAt = now + (now - engine._lastUpscaleTs < 5000 ? 30000 : 5000);
  } else if (engine._underBudgetStreak > 90 && at > 0 && now >= engine._scaleRetryAt) {
    next = at - 1;
    engine._lastUpscaleTs = now;
  } else return;

  const before = engine.powerLevel || 0;
  engine.renderScale = steps[next].scale;
  engine.powerLevel = steps[next].power;
  engine._lastScaleChangeTs = now;
  engine._overBudgetStreak = engine._underBudgetStreak = 0;
  // Shadows are half size from power level 2.
  if (before >= 2 !== engine.powerLevel >= 2) engine._initShadowTarget?.();
  engine._initPostTargets();
}
