import {
  HEADER,
  COMMON_UNIFORMS,
  COMPACT_ACTOR_FN,
  BALLISTIC_DEBRIS_FN,
  WORLD_VERTEX_FN,
  NORMAL_FN,
  FOG_FN,
  SHADOW_FN,
  POINT_LIGHT_FN,
  CLOUD_FN,
} from "./shader-parts.js";

export function shadowProgram(mode = false) {
  const isMat4 = mode === true || mode === "mat4";
  const isCompact = mode === "compact";
  const isDebris = mode === "debris";
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
${isCompact ? "layout(location=1) in vec3 aNorm;\nlayout(location=10) in vec4 aPartMeta;\nlayout(location=4) in vec4 aInstPosScale;\nlayout(location=5) in vec4 aInstRotAnim;\nlayout(location=6) in vec4 aInstTintFlash;" : ""}
${isMat4 ? "layout(location=4) in mat4 aInstMat;" : ""}
${isDebris ? "layout(location=1) in vec3 aNorm;\nlayout(location=4) in vec4 aSpawnPosTime;\nlayout(location=5) in vec4 aVelLife;\nlayout(location=6) in vec4 aColorSize;\nlayout(location=7) in vec4 aSpinSeed;" : ""}
${COMMON_UNIFORMS}
${isCompact ? COMPACT_ACTOR_FN : ""}
${isDebris ? BALLISTIC_DEBRIS_FN : ""}
${!isCompact && !isDebris ? WORLD_VERTEX_FN : ""}
uniform mat4 uModel;
void main() {
  ${
    isCompact
      ? `vec3 wp, wn; float fl;
  unpackCompactActor(aInstPosScale, aInstRotAnim, aInstTintFlash, aPos, aNorm, aPartMeta, uTime, wp, wn, fl);
  gl_Position = uLightSpace * vec4(wp, 1.0);`
      : isDebris
        ? `vec3 wp, wn;
  if (!evalGpuDebris(aSpawnPosTime, aVelLife, aColorSize, aSpinSeed, aPos, aNorm, uTime, uParticleClearTime, wp, wn)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  gl_Position = uLightSpace * vec4(wp, 1.0);`
        : `mat4 M = ${isMat4 ? "uModel * aInstMat" : "uModel"};
  gl_Position = uLightSpace * worldVertex(M, aPos);`
  }
}`;
  const fs = `${HEADER}
out vec4 fragColor;
void main() {
  fragColor = vec4(1.0);
}`;
  return { vs, fs };
}

// 2. Stylized Painterly Cel Surface Shader (Actors, Bosses, Cover, Architecture, Props)
// Tall cover between the camera and the player (or a nearby enemy) dithers out so nobody hides behind an awning.
// Each target is xyz plus a radius in w; the fade keeps a quarter of the pixels so the prop still reads as a ghost.
const OCCLUSION_FADE_FN = `
uniform float uOcclusionFade;
uniform vec4 uFadeTargets[4];
void applyOcclusionFade(vec3 worldPos) {
  if (uOcclusionFade < 0.5) return;
  float fade = 0.0;
  for (int i = 0; i < 4; i++) {
    vec4 t = uFadeTargets[i];
    if (t.w <= 0.0) continue;
    vec3 seg = t.xyz - uCamPos;
    float segLen = length(seg);
    vec3 dir = seg / segLen;
    float along = dot(worldPos - uCamPos, dir);
    float off = length(worldPos - uCamPos - dir * along);
    fade = max(fade, (1.0 - smoothstep(t.w * 0.55, t.w, off)) * smoothstep(0.25, 0.8, segLen - along));
  }
  fade *= smoothstep(0.35, 0.95, worldPos.y) * 0.75;
  if (fade <= 0.0) return;
  const float bayer[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
  ivec2 q = ivec2(mod(gl_FragCoord.xy, 4.0));
  if ((bayer[q.x + q.y * 4] + 0.5) / 16.0 < fade) discard;
}
`;

export function stylizedProgram(mode = false) {
  const isMat4 = mode === true || mode === "mat4";
  const isCompact = mode === "compact";
  const isInst = isMat4 || isCompact;
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol;
${
  isCompact
    ? `
layout(location=10) in vec4 aPartMeta;
layout(location=4) in vec4 aInstPosScale;
layout(location=5) in vec4 aInstRotAnim;
layout(location=6) in vec4 aInstTintFlash;`
    : isMat4
      ? `
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
layout(location=9) in float aInstFlash;`
      : ""
}
${COMMON_UNIFORMS}
${NORMAL_FN}
${isCompact ? COMPACT_ACTOR_FN : WORLD_VERTEX_FN}
uniform mat4 uModel;
uniform float uUseVertexColors;
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vLocalPos;
out vec3 vLocalNorm;
out vec3 vColor;
out float vFlash;

void main() {
  vec3 pos = aPos;
  vLocalPos = aPos;
  vLocalNorm = aNorm;
  ${
    isCompact
      ? `vec3 wp, wn; float fl;
  unpackCompactActor(aInstPosScale, aInstRotAnim, aInstTintFlash, pos, aNorm, aPartMeta, uTime, wp, wn, fl);
  vWorldPos = wp;
  vWorldNorm = wn;
  vFlash = fl;
  vec3 instCol = aInstTintFlash.rgb;`
      : `mat4 M = ${isMat4 ? "uModel * aInstMat" : "uModel"};
  vec4 wp4 = worldVertex(M, pos);
  vWorldPos = wp4.xyz;
  vWorldNorm = transformNormal(mat3(M), aNorm);
  vFlash = ${isMat4 ? "aInstFlash" : "0.0"};
  vec3 instCol = ${isMat4 ? "aInstCol" : "vec3(1.0)"};`
  }
  vec3 vc = mix(vec3(1.0), aCol, uUseVertexColors);
  vec3 rawCol = ${isInst ? "vc * instCol" : "vc"};
  vColor = pow(max(rawCol, vec3(0.0)), vec3(2.2));
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}`;

  const fs = `${HEADER}
${COMMON_UNIFORMS}
${FOG_FN}
${SHADOW_FN}
${CLOUD_FN}
${POINT_LIGHT_FN}
uniform sampler2D uSurfaceAtlas;
uniform vec2 uSurfaceTile;
uniform float uSurfaceKind;
uniform vec3 uBaseColor;
uniform vec3 uEmissive;
uniform float uEmissiveIntensity;
uniform float uOpacity;
uniform float uRimStrength;
uniform float uSpecPower;
uniform float uInkStrength;
uniform float uBiomeSkin;
uniform float uFogEnabled;
uniform float uDustFade;
${OCCLUSION_FADE_FN}

in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vLocalPos;
in vec3 vLocalNorm;
in vec3 vColor;
in float vFlash;
out vec4 fragColor;

float matHash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float matNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(matHash(i), matHash(i + vec3(1, 0, 0)), f.x), mix(matHash(i + vec3(0, 1, 0)), matHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(matHash(i + vec3(0, 0, 1)), matHash(i + vec3(1, 0, 1)), f.x), mix(matHash(i + vec3(0, 1, 1)), matHash(i + vec3(1, 1, 1)), f.x), f.y),
    f.z
  );
}
// Material detail so props read as wood, stone, snow, metal and sandstone instead of flat paint.
// Returns an albedo multiplier; sparkle receives snow glitter.
vec3 materialDetail(float kind, vec3 lp, vec3 ln, vec3 wp, vec3 base, vec3 paint, out float sparkle) {
  sparkle = 0.0;
  if (kind < 0.5) return vec3(1.0);
  if (kind < 1.5) {
    // A prop painted part by part (base is white) is wood only where its paint is a wood brown, not on wax or brass
    float woody = 1.0;
    if (min(base.r, min(base.g, base.b)) > 0.98) {
      float pl = dot(paint, vec3(0.299, 0.587, 0.114));
      woody = (1.0 - smoothstep(0.28, 0.36, pl)) * smoothstep(1.25, 1.7, paint.r / max(paint.b, 0.01));
      woody *= smoothstep(1.5, 1.7, paint.r / max(paint.g, 0.01));
    }
    if (woody < 0.02) return vec3(1.0);
    // planks: seams across the board, long grain along it
    float across = abs(ln.y) > 0.6 ? lp.z : lp.y;
    float along = abs(ln.x) > 0.6 ? lp.z : lp.x;
    float plank = across / 0.21;
    float seam = smoothstep(0.0, 0.07, abs(fract(plank) - 0.5) * 2.0 - 0.86);
    float id = floor(plank);
    float grain = matNoise(vec3(along * 1.6, across * 34.0, id * 3.1));
    float rings = sin(across * 90.0 + grain * 7.0 + along * 0.8);
    float m = (0.86 + matHash(vec3(id, 1.7, 3.3)) * 0.2) * (0.9 + grain * 0.14 + rings * 0.035);
    // boards have joints, a round log or post has none
    float board = smoothstep(0.93, 0.99, max(abs(ln.x), max(abs(ln.y), abs(ln.z))));
    return vec3(mix(1.0, m * mix(1.0, 0.6, (1.0 - seam) * board), woody));
  }
  float lum = dot(base * paint, vec3(0.299, 0.587, 0.114));
  if (kind < 2.5) {
    float mottle = matNoise(lp * 2.4) * 0.6 + matNoise(lp * 7.3 + 4.1) * 0.4;
    if (lum > 0.55) {
      // snow: blue in the hollows and on the steep sides, glitter on the top
      vec3 tint = mix(vec3(0.78, 0.86, 1.0), vec3(1.0), smoothstep(0.35, 0.9, ln.y) * (0.75 + mottle * 0.25));
      float h = matHash(floor(wp * 22.0));
      sparkle = step(0.985, h) * smoothstep(0.5, 0.9, ln.y);
      return tint;
    }
    // stone: mottled with darker pits and lighter weathered patches
    float pits = smoothstep(0.72, 0.82, matNoise(lp * 13.0 + 2.0));
    return vec3((0.8 + mottle * 0.34) * (1.0 - pits * 0.22));
  }
  if (kind < 3.5) {
    // metal: brushed streaks and a little grime near the ground
    float streak = matNoise(vec3(dot(lp, vec3(1.0, 0.0, 1.0)) * 26.0, lp.y * 1.5, 0.0));
    return vec3((0.9 + streak * 0.16) * mix(0.8, 1.0, smoothstep(0.0, 0.6, wp.y)));
  }
  if (kind > 4.5) {
    // woven canvas: a fine weave and soft sagging folds between the poles
    float weave = sin(lp.x * 140.0) * sin(lp.z * 140.0);
    float folds = sin(lp.x * 5.5 + matNoise(lp * 1.3) * 1.5) * 0.5 + 0.5;
    return vec3((0.88 + folds * 0.14) * (0.96 + weave * 0.04) * (0.94 + matNoise(lp * 9.0) * 0.08));
  }
  // sandstone: wind-cut horizontal strata
  float strata = sin(wp.y * 13.0 + matNoise(lp * 1.7) * 3.0) * 0.5 + 0.5;
  return vec3(0.86 + strata * 0.16 + matNoise(lp * 6.0) * 0.08);
}

vec3 sampleSurface(vec2 uv, vec2 duvX, vec2 duvY) {
  vec2 scale = vec2(0.875) / vec2(3.0, 2.0);
  vec2 tileUv = (uSurfaceTile + (vec2(0.0625) + fract(uv) * 0.875)) / vec2(3.0, 2.0);
  return textureGrad(uSurfaceAtlas, tileUv, duvX * scale, duvY * scale).rgb;
}

void main() {
  vec3 N = normalize(vWorldNorm);
  if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(uCamPos - vWorldPos);

  // Triplanar painterly brushwork detail (derivatives hoisted above branches for valid 2x2 quad mip selection)
  vec3 ln = normalize(vLocalNorm);
  vec3 w = ln * ln;
  w *= w;
  w /= max(w.x + w.y + w.z, 0.001);
  vec3 tp = vLocalPos * 0.55;
  vec3 dpx = dFdx(tp);
  vec3 dpy = dFdy(tp);
  vec3 surf = vec3(0.55, 0.5, 0.25);
  if (uSurfaceReady > 0.5) {
    vec3 acc = vec3(0.0);
    float wSum = 0.0;
    if (w.x > 0.04) { acc += sampleSurface(tp.zy, dpx.zy, dpy.zy) * w.x; wSum += w.x; }
    if (w.y > 0.04) { acc += sampleSurface(tp.xz, dpx.xz, dpy.xz) * w.y; wSum += w.y; }
    if (w.z > 0.04) { acc += sampleSurface(tp.xy, dpx.xy, dpy.xy) * w.z; wSum += w.z; }
    surf = acc / max(wSum, 0.001);
  }
  // A second, tighter look at the same brushwork across the side that faces us most: paper grain up close
  if (uSurfaceReady > 0.5) {
    vec3 fine = (w.y > w.x && w.y > w.z)
      ? sampleSurface(tp.xz * 3.7, dpx.xz * 3.7, dpy.xz * 3.7)
      : (w.x > w.z ? sampleSurface(tp.zy * 3.7, dpx.zy * 3.7, dpy.zy * 3.7) : sampleSurface(tp.xy * 3.7, dpx.xy * 3.7, dpy.xy * 3.7));
    surf.r = clamp(surf.r + (fine.r - 0.5) * 0.7, 0.0, 1.2);
  }
  float brush = surf.r;
  float rough = surf.g;
  float glint = surf.b;

  // Painterly pigment modulation in linear space (energy-neutral around 1.0)
  vec3 albedo = uBaseColor * vColor;
  albedo *= 0.85 + brush * 0.30;
  float snowSparkle;
  albedo *= materialDetail(uSurfaceKind, vLocalPos, ln, vWorldPos, uBaseColor, vColor, snowSparkle);
  // Subtle painted highlight stroke lift on bevels & ridges
  albedo += albedo * smoothstep(0.68, 0.94, glint) * 0.11;

  // Gentle biome bounce harmony (~8-10% max) so actors stay vividly distinct from every floor
  if (uBiomeSkin > 0.5) {
    vec3 biomeTint = 0.90 + uHemiSky * 0.12 + uRimColor * 0.08;
    albedo = mix(albedo, albedo * biomeTint, 0.09);
    float footMask = (1.0 - smoothstep(0.02, 0.45, vWorldPos.y)) * (0.65 + 0.35 * brush);
    vec3 weatherCol = mix(uHemiGround, uHemiSky, 0.45) * 0.80 + uRimColor * 0.06;
    albedo = mix(albedo, mix(albedo, weatherCol, 0.24), footMask * 0.16);
  }

  // Creamy 3-stop storybook gouache cel-gradient wrap (skip 4-tap PCF shadow work on sun-averted backfaces)
  float rawNdl = dot(N, uSunDir);
  float shadow = (rawNdl > -0.18) ? sampleShadow(vWorldPos, N) : 0.0;
  float celWarm = smoothstep(-0.18, 0.20, rawNdl) * mix(0.28, 1.0, shadow);
  float celSun = smoothstep(0.38, 0.72, rawNdl) * shadow;
  float cel = celWarm * 0.62 + celSun * 0.38;

  // Rich hue-shifted cool/plum/indigo shadow bounce + grounded underside shading
  float groundShade = mix(0.84, 1.03, smoothstep(-0.35, 0.65, N.y));
  vec3 shadowCol = mix(uShadowTint, uHemiGround, 0.34) * 0.84;
  float cloudK = cloudLight(vWorldPos);
  vec3 keyLight = mix(shadowCol, uSunColor * uSunIntensity * 0.88 * cloudK, cel);

  // Hemisphere sky/ground bounce + angled stylized fill light
  float hemiK = N.y * 0.5 + 0.5;
  vec3 hemi = mix(uHemiGround * 0.44, uHemiSky * 0.76, hemiK) * uHemiIntensity * 0.40;
  float fillNdl = smoothstep(-0.10, 0.58, dot(N, uFillDir));
  vec3 fill = uFillColor * uFillIntensity * fillNdl * 0.26;

  // Material-aware cel specular + subtle top-down porcelain/brass/crystal sky sheen
  vec3 H = normalize(uSunDir + V);
  float ndh = max(dot(N, H), 0.0);
  float gloss = clamp(1.0 - rough, 0.0, 1.0);
  float gloss2 = gloss * gloss;
  float specExp = max(uSpecPower * (0.65 + gloss * 0.95), 14.0);
  float specRaw = pow(ndh, specExp);
  float specStep = smoothstep(0.32, 0.58, specRaw) * gloss2 * 0.50 * shadow;
  float skySheen = pow(max(N.y, 0.0), 2.4) * gloss2 * 0.14;
  vec3 spec = uSunColor * cloudK * specStep * (0.64 + glint * 0.36) + uHemiSky * skySheen;

  // Tight top-edge rim highlight + delicate dark-ink grazing contour for effortless miniature separation
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fresnel = pow(1.0 - ndv, 2.7);
  float rimMask = smoothstep(0.34, 0.74, fresnel) * smoothstep(0.06, 0.68, N.y);
  vec3 rim = uRimColor * rimMask * uRimStrength * 0.54 * (0.64 + 0.36 * (1.0 - uDarkness * 0.5));

  vec3 lit = albedo * (keyLight + hemi + fill) * groundShade + spec + rim;
  lit += evalPointLights(vWorldPos, N, albedo);

  float inkMask = (1.0 - smoothstep(0.05, 0.30, ndv)) * (1.0 - smoothstep(0.42, 0.80, max(N.y, 0.0)));
  float inkAmt = inkMask * uInkStrength * (1.0 - uDustFade) * 0.16;
  vec3 inkCol = mix(uShadowTint * 0.34, albedo * 0.38, 0.45);
  lit = mix(lit, inkCol, clamp(inkAmt, 0.0, 0.22));

  lit += uEmissive * uEmissiveIntensity;
  lit += vec3(0.9, 0.95, 1.0) * snowSparkle * shadow * 0.6;

  // Punchy hit-flash (crisp warm-cream stylized pop preserving 3D form without blinding whiteout)
  if (vFlash > 0.001) {
    float fl = clamp(vFlash, 0.0, 1.0);
    float formShade = 0.68 + 0.32 * clamp(rawNdl * 0.5 + 0.5, 0.0, 1.0);
    lit = mix(lit, vec3(1.24, 1.06, 0.82) * formShade, fl * 0.64);
  }

  float alpha = uOpacity;
  if (uDustFade > 0.5) {
    alpha *= smoothstep(0.0, 0.35, vLocalPos.y) * (1.0 - smoothstep(2.05, 2.75, vLocalPos.y));
  }
  if (uFogEnabled > 0.5) lit = applyFog(lit, vWorldPos);

  applyOcclusionFade(vWorldPos);
  fragColor = vec4(lit, alpha);
}
`;
  return { vs, fs };
}

// 3. Dedicated Stylized Painterly Arena Floor Shader (all 6 biomes + GPU uWakeMap reactivity)
export function emissiveProgram(mode = false) {
  const isMat4 = mode === true || mode === "mat4";
  const isCompact = mode === "compact";
  const isInst = isMat4 || isCompact;
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
${isCompact ? "layout(location=10) in vec4 aPartMeta;\nlayout(location=4) in vec4 aInstPosScale;\nlayout(location=5) in vec4 aInstRotAnim;\nlayout(location=6) in vec4 aInstTintFlash;" : ""}
layout(location=2) in vec2 aUv;
layout(location=3) in vec3 aCol;
${
  isMat4
    ? `
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;`
    : ""
}
${COMMON_UNIFORMS}
${NORMAL_FN}
${isCompact ? COMPACT_ACTOR_FN : ""}
uniform mat4 uModel;
uniform float uUseVertexColors;
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec2 vUv;
out vec3 vColor;
void main() {
  ${
    isCompact
      ? `vec3 wp, wn; float fl;
  unpackCompactActor(aInstPosScale, aInstRotAnim, aInstTintFlash, aPos, aNorm, aPartMeta, uTime, wp, wn, fl);
  vWorldPos = wp;
  vWorldNorm = wn;
  vec3 instCol = aInstTintFlash.rgb;`
      : `mat4 M = ${isMat4 ? "uModel * aInstMat" : "uModel"};
  vec4 wp = M * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = transformNormal(mat3(M), aNorm);
  vec3 instCol = ${isMat4 ? "aInstCol" : "vec3(1.0)"};`
  }
  vUv = aUv;
  vec3 vc = mix(vec3(1.0), aCol, uUseVertexColors);
  vec3 rawCol = ${isInst ? "vc * instCol" : "vc"};
  vColor = pow(max(rawCol, vec3(0.0)), vec3(2.2));
  gl_Position = uViewProj * vec4(vWorldPos, 1.0);
}`;

  const fs = `${HEADER}
${COMMON_UNIFORMS}
${FOG_FN}
uniform sampler2D uVfxAtlas;
uniform int uSpriteTile;
uniform vec3 uBaseColor;
uniform float uEmissiveIntensity;
uniform float uOpacity;
uniform float uFogEnabled;
uniform float uAdditive;
${OCCLUSION_FADE_FN}
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec2 vUv;
in vec3 vColor;
out vec4 fragColor;
void main() {
  vec3 col = uBaseColor * vColor * uEmissiveIntensity;
  float alpha = uOpacity;
  if (uSpriteTile >= 0) {
    if (uVfxReady > 0.5) {
      vec2 tile = vec2(float(uSpriteTile % 2), float(uSpriteTile / 2));
      vec2 uv = (tile + clamp(vUv, 0.01, 0.99)) * 0.5;
      vec4 tex = texture(uVfxAtlas, uv);
      col *= pow(max(tex.rgb, vec3(0.0)), vec3(2.2));
      alpha *= tex.a;
    } else {
      float d = length(vUv * 2.0 - 1.0);
      alpha *= pow(clamp(1.0 - d, 0.0, 1.0), 1.8);
    }
    if (alpha < 0.01) discard;
  } else if (uFogEnabled > 0.5 && uAdditive < 0.5) {
    // Subtle fresnel/depth volume shading on solid 3D glowing pieces (lantern glass, crystals, boss cores)
    vec3 N = normalize(vWorldNorm);
    vec3 V = normalize(uCamPos - vWorldPos);
    float ndv = abs(dot(N, V));
    float fres = pow(1.0 - ndv, 2.2);
    col *= mix(0.84, 1.08, smoothstep(0.08, 0.72, ndv)) + fres * 0.14;
  }
  if (uFogEnabled > 0.5 && uAdditive < 0.5) col = applyFog(col, vWorldPos);
  applyOcclusionFade(vWorldPos);
  fragColor = vec4(col, alpha);
}`;
  return { vs, fs };
}

// 5. Stylized Painterly Aurora Curtains (Snow Ridge exterior sky)
export function gpuParticleProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
layout(location=4) in vec4 aSpawnPosTime;
layout(location=5) in vec4 aVelLife;
layout(location=6) in vec4 aColorSize;
layout(location=7) in vec4 aPhysFlags;
${COMMON_UNIFORMS}
out vec2 vUv;
out vec3 vColor;
out float vSpark;
out float vOpacity;
void main() {
  float spawnT = aSpawnPosTime.w;
  float invLife = aVelLife.w;
  float t = uTime - spawnT;
  if (invLife <= 0.0 || spawnT < uParticleClearTime || t < 0.0 || t * invLife >= 1.0) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  float age = t * invLife;
  float k = 1.0 - age;
  float drag = aPhysFlags.x;
  float grav = aPhysFlags.y;
  float grow = aPhysFlags.z;
  float flags = aPhysFlags.w;
  float isSpark = step(0.5, flags);
  float rot = fract(flags) * 6.2831853;

  float dragInt = (drag > 1e-3) ? ((1.0 - exp(-drag * t)) / drag) : t;
  vec3 p = aSpawnPosTime.xyz + aVelLife.xyz * dragInt + vec3(0.0, -0.5 * grav * t * t, 0.0);
  if (p.y < 0.05) {
    p.y = 0.05 + min(0.22, (0.05 - p.y) * 0.34 * k);
  }

  float baseSize = aColorSize.w * (1.0 + grow * age);
  float sz = baseSize * mix(0.6 + 0.4 * k, 1.15, isSpark);

  vec3 right = uCamRight;
  vec3 up = uCamUp;
  if (isSpark > 0.5) {
    vec3 vel = aVelLife.xyz * exp(-drag * t) + vec3(0.0, -grav * t, 0.0);
    float spd = length(vel);
    if (spd > 0.45) {
      vec3 vDir = vel / spd;
      vec2 scProj = vec2(dot(vDir, uCamRight), dot(vDir, uCamUp));
      float pLen = length(scProj);
      vec2 dir2 = (pLen > 1e-3) ? (scProj / pLen) : vec2(cos(rot), sin(rot));
      vec3 axL = uCamRight * dir2.x + uCamUp * dir2.y;
      vec3 axP = -uCamRight * dir2.y + uCamUp * dir2.x;
      float stretch = clamp(1.0 + spd * 0.055, 1.0, 2.15);
      right = axL * stretch;
      up = axP * 0.84;
    } else {
      float cr = cos(rot), sr = sin(rot);
      vec3 nr = right * cr + up * sr;
      up = up * cr - right * sr;
      right = nr;
    }
  }

  vec3 worldPos = p + right * (aPos.x * sz) + up * (aPos.y * sz);
  vUv = aUv;
  vSpark = isSpark;
  vOpacity = mix(0.85, 0.92, isSpark);
  float intensity = mix(1.08, 1.24, isSpark);
  vColor = pow(max(aColorSize.rgb * k, vec3(0.0)), vec3(2.2)) * intensity;
  gl_Position = uViewProj * vec4(worldPos, 1.0);
}`;

  const fs = `${HEADER}
${COMMON_UNIFORMS}
uniform sampler2D uVfxAtlas;
in vec2 vUv;
in vec3 vColor;
in float vSpark;
in float vOpacity;
out vec4 fragColor;
void main() {
  vec3 col = vColor;
  float alpha = vOpacity;
  if (uVfxReady > 0.5) {
    vec2 tile = vec2(vSpark > 0.5 ? 1.0 : 0.0, 0.0);
    vec2 uv = (tile + clamp(vUv, 0.01, 0.99)) * 0.5;
    vec4 tex = texture(uVfxAtlas, uv);
    col *= pow(max(tex.rgb, vec3(0.0)), vec3(2.2));
    alpha *= tex.a;
  } else {
    float d = length(vUv * 2.0 - 1.0);
    alpha *= pow(clamp(1.0 - d, 0.0, 1.0), 1.8);
  }
  if (alpha < 0.01) discard;
  fragColor = vec4(col, alpha);
}`;
  return { vs, fs };
}

// 13. Stateless GPU Ring-Buffer Combat Debris Shader (ballistic tumble + floor bounce + cel shading)
export function gpuDebrisProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=3) in vec3 aCol;
layout(location=4) in vec4 aSpawnPosTime;
layout(location=5) in vec4 aVelLife;
layout(location=6) in vec4 aColorSize;
layout(location=7) in vec4 aSpinSeed;
${COMMON_UNIFORMS}
${BALLISTIC_DEBRIS_FN}
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec3 vColor;
void main() {
  vec3 wp, wn;
  if (!evalGpuDebris(aSpawnPosTime, aVelLife, aColorSize, aSpinSeed, aPos, aNorm, uTime, uParticleClearTime, wp, wn)) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  vWorldPos = wp;
  vWorldNorm = wn;
  vColor = pow(max(aColorSize.rgb, vec3(0.0)), vec3(2.2));
  gl_Position = uViewProj * vec4(wp, 1.0);
}`;

  const fs = `${HEADER}
${COMMON_UNIFORMS}
${FOG_FN}
${SHADOW_FN}
${CLOUD_FN}
${POINT_LIGHT_FN}
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec3 vColor;
out vec4 fragColor;
void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float shadow = sampleShadow(vWorldPos, N);
  float rawNdl = dot(N, uSunDir);
  float cel = smoothstep(-0.15, 0.45, rawNdl) * mix(0.32, 1.0, shadow);
  vec3 keyLight = mix(uShadowTint * 0.85, uSunColor * uSunIntensity * 0.88 * cloudLight(vWorldPos), cel);
  vec3 hemi = mix(uHemiGround * 0.45, uHemiSky * 0.75, N.y * 0.5 + 0.5) * uHemiIntensity * 0.40;
  vec3 lit = vColor * (keyLight + hemi) + evalPointLights(vWorldPos, N, vColor);
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  lit += uRimColor * pow(1.0 - ndv, 2.6) * 0.18;
  lit = applyFog(lit, vWorldPos);
  fragColor = vec4(lit, 1.0);
}`;
  return { vs, fs };
}

// 14. GPU Arena Interaction / Wake Field Shaders (256x256 ping-pong FBO)
const FULLSCREEN_VS = `${HEADER}
out vec2 vUv;
void main() {
  vec2 p = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = p * 0.5 + 0.5;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

export function wakeDecayProgram() {
  const fs = `${HEADER}
uniform sampler2D uSrc;
uniform vec4 uDecay;
uniform float uStep;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 tx = 1.0 / vec2(textureSize(uSrc, 0));
  vec4 c = texture(uSrc, vUv);
  vec2 n = texture(uSrc, vUv + vec2(0.0, tx.y)).gb;
  vec2 s = texture(uSrc, vUv - vec2(0.0, tx.y)).gb;
  vec2 e = texture(uSrc, vUv + vec2(tx.x, 0.0)).gb;
  vec2 w = texture(uSrc, vUv - vec2(tx.x, 0.0)).gb;
  vec2 spread = mix(c.gb, (n + s + e + w) * 0.25, 1.0 - pow(vec2(0.72, 0.84), vec2(uStep)));
  vec4 outW = vec4(c.r, spread, c.a) * uDecay;
  outW = max(outW - vec4(0.0015, 0.0025, 0.003, 0.002) * uStep, vec4(0.0));
  fragColor = outW;
}`;
  return { vs: FULLSCREEN_VS, fs };
}

export function wakeStampProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=4) in vec4 aStampPos;
layout(location=5) in vec4 aStampData;
uniform vec2 uWakeHalfSpan;
out vec2 vLocal;
out vec4 vData;
void main() {
  vLocal = aPos.xy * 2.0;
  vData = aStampData * aStampPos.w;
  vec2 worldXZ = aStampPos.xy + vLocal * aStampPos.z;
  vec2 ndc = worldXZ / max(uWakeHalfSpan, vec2(1.0));
  gl_Position = vec4(ndc, 0.0, 1.0);
}`;
  const fs = `${HEADER}
in vec2 vLocal;
in vec4 vData;
out vec4 fragColor;
void main() {
  float r = length(vLocal);
  if (r >= 1.0) discard;
  float dome = (1.0 - r * r);
  dome = dome * dome;
  float ring = exp(-sq((r - 0.58) * 3.8)) * (1.0 - r);
  fragColor = vec4(
    vData.x * dome,
    vData.y * max(dome * 0.65, ring * 1.15),
    vData.z * dome,
    vData.w * dome
  );
}`;
  return { vs, fs };
}

// 15. Post-Processing Shaders: Selective Bloom + Stylized ACES Tone Mapping + Luma-Contrast Edge Smoothing
export function bloomPrefilterProgram() {
  const fs = `${HEADER}
uniform sampler2D uSrc;
uniform float uThreshold;
uniform float uRange;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 tx = 1.0 / vec2(textureSize(uSrc, 0));
  vec3 c = texture(uSrc, vUv).rgb * 0.4
         + (texture(uSrc, vUv + vec2(tx.x, tx.y)).rgb
         + texture(uSrc, vUv + vec2(-tx.x, tx.y)).rgb
         + texture(uSrc, vUv + vec2(tx.x, -tx.y)).rgb
         + texture(uSrc, vUv + vec2(-tx.x, -tx.y)).rgb) * 0.15;
  float br = max(c.r, max(c.g, c.b));
  float knee = 0.18;
  float soft = clamp(br - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  float contrib = max(soft, br - uThreshold) / max(br, 1e-4);
  fragColor = vec4(min(c * contrib, vec3(1.85)) / uRange, 1.0);
}`;
  return { vs: FULLSCREEN_VS, fs };
}

export function bloomKawaseProgram() {
  const fs = `${HEADER}
uniform sampler2D uSrc;
uniform float uOffset;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec2 tx = (1.0 / vec2(textureSize(uSrc, 0))) * uOffset;
  vec3 sum = texture(uSrc, vUv).rgb * 0.25;
  sum += texture(uSrc, vUv + vec2(tx.x, tx.y)).rgb * 0.1875;
  sum += texture(uSrc, vUv + vec2(-tx.x, tx.y)).rgb * 0.1875;
  sum += texture(uSrc, vUv + vec2(tx.x, -tx.y)).rgb * 0.1875;
  sum += texture(uSrc, vUv + vec2(-tx.x, -tx.y)).rgb * 0.1875;
  fragColor = vec4(sum, 1.0);
}`;
  return { vs: FULLSCREEN_VS, fs };
}

const ACES_FN = `
vec3 acesFilm(vec3 x) {
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}
`;

export function directOutputShader(source) {
  return (
    source.replace("void main()", "void renderFragment()") +
    `
uniform float uDirectOutput;
${ACES_FN}
void main() {
  renderFragment();
  if (uDirectOutput > 0.5) fragColor.rgb = pow(acesFilm(max(fragColor.rgb, vec3(0.0)) * 0.96), vec3(1.0 / 2.2));
}
`
  );
}

export function postCompositeProgram() {
  const fs = `${HEADER}
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform float uBloomStrength;
uniform float uFlash;
uniform float uAaFallback;
uniform float uSharpen;
uniform vec3 uGradeShadow;
uniform vec3 uGradeHigh;
uniform vec2 uGradeSatCon;
uniform float uDanger;
uniform vec3 uHeat;
uniform float uAspect;
uniform int uWaveCount;
uniform vec4 uWaves[4];
in vec2 vUv;
out vec4 fragColor;

${ACES_FN}

float hdrLuma(vec3 c) {
  return dot(min(c, vec3(2.5)), vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec2 tx = 1.0 / vec2(textureSize(uScene, 0));
  // Shockwave ripples: a thin ring per impact pushes the image outward around it.
  vec2 uv = vUv;
  // Heat shimmer (uHeat: strength in UV, time, style). Ember Hill bends the air just above glowing lava and embers;
  // Sun Dunes wavers over the far sand toward the top and sides of the view. A pixel or so, never on the HUD.
  if (uHeat.x > 0.0) {
    float hm;
    if (uHeat.z < 1.5) {
      vec3 below = texture(uScene, vUv - vec2(0.0, 0.03)).rgb;
      hm = smoothstep(0.5, 1.5, below.r - below.b * 0.7);
    } else {
      hm = smoothstep(0.5, 0.98, vUv.y) * 0.75 + smoothstep(0.55, 0.98, abs(vUv.x * 2.0 - 1.0)) * 0.35;
    }
    float w1 = sin(vUv.y * 140.0 - uHeat.y * 4.6 + sin(vUv.x * 34.0 + uHeat.y * 1.3) * 2.0);
    float w2 = sin(vUv.y * 92.0 + vUv.x * 58.0 - uHeat.y * 3.4);
    uv += vec2(w1 * 0.75, w2 * 0.4) * uHeat.x * hm;
  }
  float lift = 0.0;
  for (int i = 0; i < 4; i++) {
    if (i >= uWaveCount) break;
    vec4 w = uWaves[i];
    vec2 d = (vUv - w.xy) * vec2(uAspect, 1.0);
    float dist = length(d);
    float width = 0.035 + w.z * 0.18;
    float x = (dist - w.z) / width;
    float band = exp(-x * x) * x;
    uv -= (d / max(dist, 1e-4)) * vec2(1.0 / uAspect, 1.0) * band * w.w;
    lift += max(band, 0.0) * w.w * 4.0;
  }
  uv = clamp(uv, tx * 0.5, 1.0 - tx * 0.5);
  vec3 hdr = texture(uScene, uv).rgb * (1.0 + lift);
  vec3 cN = texture(uScene, uv + vec2(0.0, tx.y)).rgb;
  vec3 cS = texture(uScene, uv - vec2(0.0, tx.y)).rgb;
  vec3 cE = texture(uScene, uv + vec2(tx.x, 0.0)).rgb;
  vec3 cW = texture(uScene, uv - vec2(tx.x, 0.0)).rgb;
  // Fast luma-contrast edge-smoothing fallback when hardware MSAA is skipped
  if (uAaFallback > 0.0) {
    float lM = hdrLuma(hdr);
    float lN = hdrLuma(cN), lS = hdrLuma(cS), lE = hdrLuma(cE), lW = hdrLuma(cW);
    float lMin = min(lM, min(min(lN, lS), min(lE, lW)));
    float lMax = max(lM, max(max(lN, lS), max(lE, lW)));
    float range = lMax - lMin;
    if (range > max(0.055, lMax * 0.14)) {
      vec2 dir = vec2(-(lN - lS), lE - lW);
      float rcp = 1.0 / (min(abs(dir.x), abs(dir.y)) + max(range * 0.25, 1e-4));
      dir = clamp(dir * rcp, vec2(-1.6), vec2(1.6)) * tx;
      vec3 alongEdge = 0.5 * (texture(uScene, uv + dir * 0.42).rgb + texture(uScene, uv - dir * 0.42).rgb);
      hdr = mix(hdr, alongEdge, uAaFallback);
    }
  }
  // Contrast Adaptive Sharpening (CAS) reusing the 4 cardinal taps for razor-crisp edges with zero halos
  if (uSharpen > 0.01) {
    vec3 mn = min(hdr, min(min(cN, cS), min(cE, cW)));
    vec3 mx = max(hdr, max(max(cN, cS), max(cE, cW)));
    vec3 amp = clamp(min(mn, max(vec3(2.0) - mx, vec3(0.0))) / max(mx, vec3(1e-4)), vec3(0.0), vec3(1.0));
    vec3 w = sqrt(amp) * (-uSharpen * 0.19);
    hdr = max((hdr + (cN + cS + cE + cW) * w) / (vec3(1.0) + 4.0 * w), vec3(0.0));
  }
  vec3 bloom = texture(uBloom, uv).rgb;
  vec3 col = hdr + bloom * uBloomStrength;
  // Boss-down celebratory pulse (restrained to avoid screen whiteout)
  col += vec3(uFlash * 0.26);
  // Calibrated ACES filmic tone map + subtle painterly storybook vibrance
  col = acesFilm(col * 0.96);
  float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  // Per-biome grade: split-tone tint of shadows and highlights, then saturation and contrast around mid grey.
  vec3 tone = mix(uGradeShadow, uGradeHigh, smoothstep(0.08, 0.7, luma));
  col *= tone;
  luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
  // Low HP drains colour from the world (the HUD's red edge vignette marks the same state).
  col = mix(vec3(luma), col, 1.08 * uGradeSatCon.x * (1.0 - uDanger * 0.55));
  col = max((col - 0.18) * uGradeSatCon.y + 0.18, vec3(0.0));
  // Subtle miniature diorama peripheral depth framing (keeps central combat crisp)
  vec2 q = vUv * 2.0 - 1.0;
  float rad2 = dot(q, q);
  float edgeBand = smoothstep(0.45, 1.65, rad2);
  float tiltFrame = smoothstep(0.62, 1.0, abs(q.y));
  float vig = 1.0 - rad2 * 0.085 - tiltFrame * 0.045;
  col *= clamp(vig, 0.78, 1.0);
  col = mix(col, col * vec3(0.95, 0.96, 1.03), edgeBand * 0.18);
  // Single clean sRGB gamma encode from linear HDR
  col = pow(max(col, vec3(0.0)), vec3(1.0 / 2.2));
  fragColor = vec4(col, 1.0);
}`;
  return { vs: FULLSCREEN_VS, fs };
}

export { floorProgram } from "../render/shaders/floor.js";
export {
  auroraProgram,
  lightShaftProgram,
  aegisProgram,
  flameProgram,
  abilityWaveProgram,
  abilityFieldProgram,
  abilityCoreProgram,
  hazardSurfaceProgram,
  zoneTelegraphProgram,
  floorMarkProgram,
  smokeProgram,
} from "../render/shaders/effects.js";
