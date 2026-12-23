import { BOG_SHORE, ICE_SHORE } from "../../core/shoreline.js";
import { HEADER, COMMON_UNIFORMS, NORMAL_FN, FOG_FN, SHADOW_FN } from "../../engine/shader-parts.js";

export function auroraProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vUv;
out vec3 vWorldPos;
void main() {
  vec3 p = aPos;
  float sway = sin(aUv.x * 9.0 + uTime * 0.45) * 0.55 + cos(aUv.x * 15.0 - uTime * 0.32) * 0.3;
  p.y += sin(aUv.x * 6.0 + uTime * 0.35) * 0.45 * aUv.y;
  p.z += sway * aUv.y * 0.35;
  vec4 wp = uModel * vec4(p, 1.0);
  vUv = aUv;
  vWorldPos = wp.xyz;
  gl_Position = uViewProj * wp;
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
in vec2 vUv;
in vec3 vWorldPos;
out vec4 fragColor;
void main() {
  float h = vUv.y;
  float wave = 0.5 + 0.5 * sin(vUv.x * 26.0 + uTime * 0.6 + sin(vUv.x * 8.0 - uTime * 0.4) * 2.2);
  float ribs = pow(wave, 2.2);
  float env = smoothstep(0.0, 0.16, h) * (1.0 - smoothstep(0.45, 1.0, h));
  float ends = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
  vec3 emerald = vec3(0.24, 1.05, 0.82);
  vec3 cyan = vec3(0.32, 0.84, 1.25);
  vec3 violet = vec3(0.74, 0.44, 1.12);
  vec3 col = mix(emerald, cyan, smoothstep(0.15, 0.55, h));
  col = mix(col, violet, smoothstep(0.5, 0.92, h));
  float alpha = env * ends * (0.22 + ribs * 0.52);
  if (alpha < 0.01) discard;
  fragColor = vec4(col * 1.15, alpha);
}`;
  return { vs, fs };
}

// Integrate a soft ellipsoid along the view ray through each world-space shaft.
export function lightShaftProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aAnchorLength;
layout(location=1) in vec3 aCorner;
layout(location=2) in vec2 aRadiusSignedSeed;
${COMMON_UNIFORMS}
flat out vec3 vLocalEye;
flat out vec2 vEyeClip;
flat out float vSeed;
flat out float vDepthSample;
out vec3 vLocalPos;
out vec2 vProxyClip;
out vec3 vWorldP;
void main() {
  vec3 axis = uSunDir;
  vec3 side = normalize(cross(axis, vec3(0.0, 0.0, 1.0)));
  mat3 basis = mat3(side, axis, cross(side, axis));
  float halfLength = aAnchorLength.y * 0.5;
  vec3 radii = vec3(aRadiusSignedSeed.x, halfLength, aRadiusSignedSeed.x);
  vec3 center = vec3(aAnchorLength.x, -0.35, aAnchorLength.z) + axis * halfLength;
  vec3 wp = center + basis * (aCorner * radii);

  vLocalPos = aCorner;
  vLocalEye = (transpose(basis) * (uCamPos - center)) / radii;
  vEyeClip = (uViewProj * vec4(uCamPos, 1.0)).zw;
  vSeed = abs(aRadiusSignedSeed.y);
  vDepthSample = 0.5 + sign(aRadiusSignedSeed.y) * 0.19;
  vWorldP = wp;
  gl_Position = uViewProj * vec4(wp, 1.0);
  vProxyClip = gl_Position.zw;
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
uniform vec3 uColor;
uniform float uOpacity;
flat in vec3 vLocalEye;
flat in vec2 vEyeClip;
flat in float vSeed;
flat in float vDepthSample;
in vec3 vLocalPos;
in vec2 vProxyClip;
in vec3 vWorldP;
out vec4 fragColor;
void main() {
  // The shaft is a unit sphere in local coordinates. Intersect the actual
  // perspective ray to get a smooth silhouette and a longer path through its core.
  vec3 ray = vLocalPos - vLocalEye;
  float invLength = inversesqrt(dot(ray, ray));
  vec3 dir = ray * invLength;
  float closestT = -dot(vLocalEye, dir);
  vec3 closest = vLocalEye + closestT * dir;
  float chordSq = 1.0 - dot(closest, closest);
  if (chordSq <= 0.0) discard;

  float halfChord = sqrt(chordSq);
  float exitT = (closestT + halfChord) * invLength;
  vec2 clipDelta = vProxyClip - vEyeClip;
  // At the near plane clip.z + clip.w is zero.
  float nearT = -(vEyeClip.x + vEyeClip.y) / (clipDelta.x + clipDelta.y);
  float entryT = max(nearT, (closestT - halfChord) * invLength);
  if (exitT <= entryT) discard;

  // Depth-test two weighted samples along the chord so opaque scenery can
  // hide the far half of the haze while the near half still shows through.
  float sampleT = mix(entryT, exitT, vDepthSample);
  // Beams thin out over the last few metres above the floor so they light the air, not a fog layer on the ground.
  vec3 sampleWorld = mix(uCamPos, vWorldP, sampleT);
  float groundFade = smoothstep(0.45, 4.4, sampleWorld.y);
  // The upper end of a shaft leaning toward the camera passes a few metres from the lens and used to fog a quarter of
  // a landscape phone screen. Thin sunlit air barely shows that close, so the beam thins to 30% near the camera
  // (never to zero, so a camera inside a shaft still sees it).
  float lensFade = mix(0.3, 1.0, smoothstep(6.5, 13.5, distance(sampleWorld, uCamPos)));
  float visibleFraction = min(1.0, (exitT - entryT) / (2.0 * halfChord * invLength));
  // A steeper radial falloff keeps a bright core with soft edges, which reads as a beam rather than milky haze.
  float density = chordSq * chordSq * chordSq * halfChord * visibleFraction;
  // Each beam slowly brightens and dims on its own rhythm (as if thin clouds pass the sun), and soft dust bands drift
  // down its length. Both average out to the old brightness, so the beams move without getting any stronger.
  float breath = 0.84 + 0.12 * sin(uTime * 0.21 + vSeed * 12.6) + 0.04 * sin(uTime * 0.57 + vSeed * 4.1);
  float dustBand = 0.82 + 0.18 * sin(dot(sampleWorld, vec3(0.9, 1.6, 0.7)) * 1.25 - uTime * 0.42 + vSeed * 9.0)
    * (0.6 + 0.4 * sin(dot(sampleWorld.xz, vec2(1.3, -0.8)) * 0.9 + uTime * 0.17));
  breath *= dustBand * 1.06;
  float sunBoost = clamp(uSunIntensity * 0.68, 0.78, 1.52);
  float alpha = density * groundFade * lensFade * breath * sunBoost * uOpacity * 0.5;
  if (alpha < 0.0005) discard;

  vec2 sampleClip = vEyeClip + clipDelta * sampleT;
  gl_FragDepth = sampleClip.x / sampleClip.y * 0.5 + 0.5;
  fragColor = vec4(uColor, alpha);
}`;
  return { vs, fs };
}

// 6. Stylized Aegis Shield Bubble Shader
export function aegisProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUv;
${COMMON_UNIFORMS}
${NORMAL_FN}
uniform mat4 uModel;
out vec3 vWorldPos;
out vec3 vWorldNorm;
out vec2 vUv;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = transformNormal(mat3(uModel), aNorm);
  vUv = aUv;
  gl_Position = uViewProj * wp;
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
uniform vec3 uColor;
uniform float uHit;
uniform float uFade;
in vec3 vWorldPos;
in vec3 vWorldNorm;
in vec2 vUv;
out vec4 fragColor;
void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float rim = pow(1.0 - abs(dot(N, V)), 2.2);
  float bands = 0.5 + 0.5 * sin(vWorldPos.y * 14.0 - uTime * 5.0);
  float hex = smoothstep(0.76, 0.95, abs(sin(vUv.x * 37.7 + uTime)) * abs(cos(vUv.y * 25.1)));
  vec3 col = mix(uColor, vec3(0.96, 1.04, 1.12), rim * 0.45 + uHit * 0.55);
  float alpha = (0.055 + rim * 0.48 + hex * 0.16 + bands * 0.045 + uHit * 0.42) * uFade;
  if (alpha < 0.01) discard;
  fragColor = vec4(col * 0.96, clamp(alpha, 0.0, 0.85));
}`;
  return { vs, fs };
}

// 7. Stylized Cel Flame Ribbon Shader (instanced)
export function flameProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vUv;
out vec3 vState;
out vec3 vWorldPos;
void main() {
  vUv = aUv;
  vState = aInstCol;
  vec3 p = aPos;
  float t = uTime * 13.0 + vState.g * 70.0;
  p.y += sin(aUv.x * 10.0 - t) * 0.1 * (1.0 - aUv.x);
  p.z += cos(aUv.x * 12.0 - t * 1.2) * 0.08;
  vec4 wp = uModel * aInstMat * vec4(p, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = uViewProj * wp;
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
in vec2 vUv;
in vec3 vState;
in vec3 vWorldPos;
out vec4 fragColor;
void main() {
  float u = vUv.x;
  float sway = sin(u * 13.0 - uTime * 11.0 + vState.g * 14.0) * 0.11 * (1.0 - u);
  float edge = abs(vUv.y - 0.5 + sway);
  float w = 0.08 + 0.34 * sin(u * 3.14159);
  float tongues = 0.62 + 0.38 * cos(u * 30.0 - uTime * 16.0 + vState.g * 26.0);
  float body = (1.0 - smoothstep(w - 0.04, w + 0.03, edge)) * smoothstep(0.0, 0.12, u) * (1.0 - smoothstep(0.86, 1.0, u));
  float alpha = body * tongues * (1.0 - max(0.0, vState.r) * 0.65) * vState.b;
  if (alpha < 0.02) discard;
  float core = (1.0 - smoothstep(0.01, w * 0.85, edge)) * tongues;
  // Crisp cel-stepped gouache flame palette: warm crimson edge -> vivid tangerine -> amber heart (never blinds bullets)
  vec3 col = mix(vec3(0.76, 0.11, 0.04), vec3(1.10, 0.44, 0.08), smoothstep(0.14, 0.42, core));
  col = mix(col, vec3(1.32, 1.02, 0.48), smoothstep(0.58, 0.80, core));
  fragColor = vec4(col, alpha * 0.72);
}`;
  return { vs, fs };
}

// 8. Ability Shaders: Nova Wave, Singularity Field, Singularity Event-Horizon Core
export function abilityWaveProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vUv;
out vec3 vState;
void main() {
  vUv = aUv;
  vState = aInstCol;
  gl_Position = uViewProj * uModel * aInstMat * vec4(aPos, 1.0);
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
in vec2 vUv;
in vec3 vState;
out vec4 fragColor;
void main() {
  float age = vState.r, h = vUv.y, orbit = vUv.x * 6.2831853;
  float lead = exp(-sq((h - 0.14) * 14.0));
  float echo = exp(-sq((h - 0.40) * 18.0)) * 0.56;
  float flameLick = 0.5 + 0.5 * sin(orbit * 7.0 + uTime * 7.0) * cos(orbit * 4.0 - uTime * 4.5 + h * 5.0);
  float arcs = vState.g < 0.5
    ? smoothstep(0.18, 0.78, flameLick) * exp(-sq((h - 0.54) * 7.5)) * 0.52
    : smoothstep(-0.15, 0.2, cos(orbit * 8.0 - uTime * 4.0)) * exp(-sq((h - 0.62) * 10.0)) * 0.36;
  float alpha = (lead + echo + arcs) * pow(1.0 - age, 1.15) * smoothstep(0.0, 0.05, age) * vState.b;
  if (alpha < 0.01) discard;
  // The player's Fire Burst is amber-gold with a thin teal lip at its outer front, so it never reads as hostile fire.
  vec3 hue = vState.g < 0.5 ? vec3(1.14, 0.58, 0.16) : vState.g < 1.5 ? vec3(0.72, 0.32, 1.12) : vec3(1.12, 0.68, 0.18);
  vec3 crest = vState.g < 0.5 ? vec3(1.24, 1.02, 0.58) : vec3(1.18, 1.14, 0.96);
  vec3 col = mix(hue, crest, lead * 0.58 + (vState.g < 0.5 ? echo * 0.24 : 0.0));
  if (vState.g < 0.5) {
    float lip = exp(-sq((h - 0.035) * 20.0));
    col = mix(col, vec3(0.12, 0.86, 0.74), lip * 0.85);
    alpha = max(alpha, lip * 0.55 * pow(1.0 - age, 1.15) * smoothstep(0.0, 0.05, age) * vState.b);
  }
  fragColor = vec4(col, alpha);
}`;
  return { vs, fs };
}

export function abilityFieldProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vUv;
out vec3 vState;
void main() {
  vUv = aUv;
  vState = aInstCol;
  gl_Position = uViewProj * uModel * aInstMat * vec4(aPos, 1.0);
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
in vec2 vUv;
in vec3 vState;
out vec4 fragColor;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p), a = atan(p.y, p.x + 1e-5);
  if (r > 1.0 || r < 0.05) discard;
  float target = step(2.5, vState.g);
  float spiral = a + log(r + 0.08) * 2.1 + uTime * 1.4;
  float arcs = pow(abs(cos(spiral * 3.0)), 10.0) * (1.0 - r);
  float slits = pow(0.5 + 0.5 * cos(a * 12.0 - uTime * 2.2), 5.0);
  float frame = step(1.5, vState.g) * (1.0 - target);
  float rim = exp(-sq((r - mix(0.22, 0.48, frame)) * 28.0));
  float halo = exp(-sq((r - 0.72) * 22.0)) * slits;
  float alpha = (arcs * 0.56 + halo * 0.56 + rim * 0.84) * (1.0 - vState.r * 0.42);
  vec3 col = mix(vec3(0.36, 0.16, 0.72), vec3(1.06, 0.64, 0.34), clamp(rim + halo + arcs * 0.5, 0.0, 1.0));
  if (target > 0.5) {
    float border = exp(-sq((r - 0.93) * 65.0));
    alpha = border * (0.30 + slits * 0.42);
    col = vec3(0.32, 0.94, 0.78);
  }
  if (alpha * vState.b < 0.01) discard;
  fragColor = vec4(col, clamp(alpha * vState.b, 0.0, 1.0));
}`;
  return { vs, fs };
}

export function abilityCoreProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=4) in mat4 aInstMat;
${COMMON_UNIFORMS}
${NORMAL_FN}
uniform mat4 uModel;
out vec3 vWorldPos;
out vec3 vWorldNorm;
void main() {
  mat4 M = uModel * aInstMat;
  vec4 wp = M * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = transformNormal(mat3(M), aNorm);
  gl_Position = uViewProj * wp;
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
in vec3 vWorldPos;
in vec3 vWorldNorm;
out vec4 fragColor;
void main() {
  vec3 N = normalize(vWorldNorm);
  vec3 V = normalize(uCamPos - vWorldPos);
  float rim = pow(1.0 - abs(dot(N, V)), 3.2);
  vec3 col = vec3(0.02, 0.008, 0.05) + vec3(1.02, 0.54, 1.24) * rim;
  fragColor = vec4(col, 0.98);
}`;
  return { vs, fs };
}

// 9. Hazard Surface Shader (molten, ice, acid, portal, dust, pyro)
function shoreExpression(profile) {
  return [
    profile.base.toFixed(3),
    ...profile.waves.map(
      ([wave, amplitude, frequency, phase]) =>
        `${amplitude.toFixed(3)} * ${wave}(a * ${frequency.toFixed(1)} + seed * (${phase.toFixed(1)}))`,
    ),
  ].join(" + ");
}

export function hazardSurfaceProgram(kind) {
  const fire = kind === "pyro";
  const receivesSun = kind === "ice" || kind === "acid";
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vP;
${fire ? "out vec3 vLocal;" : ""}
out vec3 vI;
out vec3 vWorldPos;
void main() {
  vP = ${fire ? "vec2(0.0, aPos.y)" : "aPos.xz"};
  ${fire ? "vLocal = aPos;" : ""}
  vI = aInstCol;
  vec4 wp = uModel * aInstMat * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = uViewProj * wp;
}`;

  const bodies = {
    molten: `
      // Organic jagged volcanic lava pool with irregular cooled basalt fingers, dark crust islands & glowing magma veins
      float edgeR = 0.82
        + 0.054 * cos(a * 2.0 + seed * 1.3)
        + 0.064 * sin(a * 3.0 - seed * 1.8)
        + 0.038 * cos(a * 5.0 + seed * 2.1)
        + 0.020 * sin(a * 7.0 - seed * 0.7);
      float rWarp = r / edgeR;
      if (rWarp > 1.0) discard;
      vec2 mp = vP * 2.75;
      float w1 = sin(mp.x * 1.9 + mp.y * 1.4 + seed - uTime * 0.9);
      float w2 = cos(mp.x * 1.6 - mp.y * 2.2 - seed * 0.7 + uTime * 0.7);
      float w3 = sin((mp.x - mp.y) * 2.4 + w1 * 1.2 + uTime * 0.55);
      float conv = clamp(0.5 + 0.34 * w1 + 0.28 * w2 + 0.20 * w3, 0.0, 1.0);
      float crust = smoothstep(0.36, 0.74, conv) * smoothstep(0.14, 0.72, rWarp);
      float heart = exp(-rWarp * rWarp * 3.6) * (0.86 + 0.14 * sin(uTime * 3.0 + seed));
      float cracks = (1.0 - crust) * (1.0 - rWarp * 0.32);
      float charEdge = smoothstep(0.64, 0.88, rWarp);
      // vI.b marks the player's own burn pool: amber-gold fire with a teal rim instead of hostile red-orange lava.
      float own = step(0.5, vI.b);
      vec3 dark = mix(vec3(0.052, 0.020, 0.016), vec3(0.040, 0.030, 0.022), own);
      vec3 lavaRed = mix(vec3(0.86, 0.12, 0.014), vec3(0.92, 0.40, 0.05), own);
      vec3 lavaGold = mix(vec3(1.22, 0.44, 0.042), vec3(1.16, 0.70, 0.16), own);
      vec3 hotCore = mix(vec3(1.38, 0.74, 0.14), vec3(1.26, 0.96, 0.44), own);
      float heat = clamp(heart * 0.72 + cracks * 0.54, 0.0, 1.0);
      vec3 magma = mix(lavaRed, lavaGold, smoothstep(0.14, 0.74, heat));
      magma = mix(magma, hotCore, smoothstep(0.82, 1.0, heat));
      col = mix(dark, magma, clamp((cracks * 0.80 + heart * 0.84) * (1.0 - charEdge * 0.86) * strength, 0.0, 1.0));
      alpha = (1.0 - smoothstep(0.86, 0.995, rWarp)) * 0.96 * strength;
      float ownRim = own * exp(-sq((rWarp - 0.84) * 16.0)) * strength;
      col = mix(col, vec3(0.24, 0.80, 0.70), ownRim * 0.55);
    `,
    ice: `
      // Translucent glacier ice sheet with organic scalloped snow-bank shore & delicate branching alpine fractures
      float edgeR = ${shoreExpression(ICE_SHORE)};
      float rWarp = r / edgeR;
      if (rWarp > 1.0) discard;
      float cs = cos(seed), sn = sin(seed);
      vec2 ip = vec2(vP.x * cs - vP.y * sn, vP.x * sn + vP.y * cs);
      float w1 = sin(ip.x * 4.6 + ip.y * 3.1 + seed) * 0.12 + sin(ip.y * 8.2 - ip.x * 5.4) * 0.045;
      float w2 = cos(ip.x * 3.7 - ip.y * 4.9 + seed * 1.7) * 0.11 + cos(ip.x * 7.8 + ip.y * 6.1) * 0.04;
      float crackA = (1.0 - smoothstep(0.009, 0.030, abs(ip.x * 0.76 + ip.y * 0.58 - 0.10 + w1))) * (1.0 - smoothstep(0.45, 0.92, rWarp));
      float crackB = (1.0 - smoothstep(0.009, 0.032, abs(ip.y * 0.88 - ip.x * 0.46 + 0.18 + w2))) * (1.0 - smoothstep(0.35, 0.86, rWarp)) * smoothstep(-0.35, 0.25, ip.x + w1);
      float sheen = smoothstep(0.24, 0.86, 0.5 + 0.5 * (ip.x * 0.75 - ip.y * 0.65 + w1 * 2.2));
      float snowBank = smoothstep(0.74, 0.97, rWarp);
      vec3 deepIce = vec3(0.055, 0.22, 0.40);
      vec3 midIce = vec3(0.15, 0.39, 0.59);
      vec3 paleFrost = vec3(0.32, 0.57, 0.75);
      float cracks = max(crackA * 0.42, crackB * 0.34) * (1.0 - snowBank * 0.75);
      col = mix(deepIce, midIce, clamp(sheen * 0.58 + cracks * 0.65, 0.0, 1.0));
      col = mix(col, paleFrost, clamp(snowBank * 0.50 + cracks * 0.34, 0.0, 1.0));
      float boundary = smoothstep(0.94, 0.98, rWarp);
      col = mix(col, paleFrost, boundary * 0.42);
      // A slow sun glint slides across the sheet and a few frost stars twinkle in the clear ice
      float glintBand = exp(-sq(ip.x * 0.62 + ip.y * 0.78 - sin(uTime * 0.23 + seed) * 0.95) * 7.0) * (1.0 - snowBank);
      vec2 gc = floor(ip * 9.0);
      vec2 gf = fract(ip * 9.0) - 0.5;
      float gh = fract(sin(dot(gc + seed, vec2(127.1, 311.7))) * 43758.5453);
      float twinkle = step(0.84, gh) * max(0.0, 1.0 - dot(gf, gf) * 14.0)
        * pow(max(0.0, sin(uTime * (1.4 + gh * 2.2) + gh * 40.0)), 6.0) * (1.0 - snowBank);
      col += vec3(0.42, 0.62, 0.78) * glintBand * 0.2 + vec3(0.9, 0.97, 1.0) * twinkle * 0.85;
      alpha = mix(0.84, 0.56, smoothstep(0.79, 0.97, rWarp))
        * (1.0 - smoothstep(0.995, 1.0, rWarp));
    `,
    acid: `
      // Organic scalloped emerald bog pool with damp dark peat shore, drifting jade algae wisps & gentle water caustics
      float edgeR = vI.b > 0.5 ? 1.0 : ${shoreExpression(BOG_SHORE)};
      float rWarp = r / edgeR;
      if (rWarp > 1.0) discard;
      float cs = cos(seed), sn = sin(seed);
      vec2 bp = vec2(vP.x * cs - vP.y * sn, vP.x * sn + vP.y * cs) * 3.4;
      float w1 = sin(bp.x * 1.4 + bp.y * 1.1 - uTime * 0.72 + seed);
      float w2 = cos(bp.x * 1.1 - bp.y * 1.7 + uTime * 0.56 - seed * 0.8);
      float w3 = sin((bp.x + bp.y) * 1.6 + w1 * 1.1 + uTime * 0.48);
      float ripple = clamp(0.5 + 0.30 * w1 + 0.26 * w2 + 0.22 * w3, 0.0, 1.0);
      float caustic = smoothstep(0.60, 0.90, ripple) * (1.0 - rWarp * 0.42);
      float depth = 1.0 - smoothstep(0.15, 0.88, rWarp);
      float shoreBank = smoothstep(0.72, 0.95, rWarp);
      float shoreGlow = exp(-sq((rWarp - 0.82) * 11.0)) * 0.30;
      float coat = 1.0 - step(0.5, abs(vI.b - 1.0));
      vec3 deepBog = mix(vec3(0.014, 0.072, 0.056), vec3(0.015, 0.095, 0.115), coat);
      vec3 pig = mix(vec3(0.095, 0.44, 0.26), vec3(0.09, 0.54, 0.58), coat);
      vec3 mudBank = mix(vec3(0.028, 0.052, 0.036), vec3(0.045, 0.16, 0.18), coat);
      col = mix(deepBog, pig, 0.22 + depth * 0.14 + caustic * 0.52 + shoreGlow * (0.45 + coat * 0.65));
      col = mix(col, mudBank, shoreBank * (0.62 - coat * 0.25));
      float boundary = smoothstep(0.94, 0.98, rWarp);
      col = mix(col, pig, boundary * 0.28);
      alpha = mix(0.88 * strength, 0.45, smoothstep(0.82, 0.97, rWarp))
        * (1.0 - smoothstep(0.995, 1.0, rWarp));
    `,
    portal: `
      vec3 ribbon = mix(vec3(0.64, 0.30, 1.05), vec3(0.20, 0.82, 0.68), vI.b);
      float swirl = 1.0 - smoothstep(0.1, 0.25, abs(cos(a * 3.0 + log(r + 0.08) * 5.2 + uTime * 2.2)));
      float ring2 = exp(-sq((r - 0.65) * 24.0));
      col = vec3(0.018, 0.012, 0.045) + ribbon * (rim * 0.92 + ring2 * 0.64 + swirl * r * 0.48) * strength;
    `,
    dust: `
      float edgeR = 0.86 + 0.065 * sin(a * 3.0 - uTime * 2.2 + seed) + 0.042 * cos(a * 5.0 + uTime * 1.7 - seed);
      float rWarp = r / edgeR;
      if (rWarp > 1.0) discard;
      float ribbons = pow(0.5 + 0.5 * sin(a * 5.0 + log(r + 0.09) * 6.0 - uTime * 3.0 + seed), 4.0);
      float edge = 1.0 - smoothstep(0.42, 0.99, rWarp);
      col = mix(vec3(0.36, 0.22, 0.12), vec3(0.74, 0.54, 0.30), ribbons);
      alpha = edge * (ribbons * 0.72 + 0.18) * strength;
    `,
  };

  const fs = fire
    ? `${HEADER}
${COMMON_UNIFORMS}
in vec2 vP;
in vec3 vLocal;
in vec3 vI;
in vec3 vWorldPos;
out vec4 fragColor;
void main() {
  float h = vP.y;
  float ang = atan(vLocal.z, vLocal.x);
  float seed = vI.g * 6.2831853;
  float w1 = 0.5 + 0.5 * cos(ang * 5.0 - h * 7.5 + uTime * 8.5 + seed);
  float w2 = 0.5 + 0.5 * sin(ang * 3.0 + h * 11.0 - uTime * 6.2 - seed * 0.7);
  float wisps = pow(clamp(w1 * 0.62 + w2 * 0.38, 0.0, 1.0), 1.65);
  float tipMask = 1.0 - smoothstep(0.28 + wisps * 0.46, 0.98, h);
  float baseFade = smoothstep(0.0, 0.10, h);
  float pulse = 0.78 + 0.22 * sin(h * 10.0 - uTime * 7.5 + seed);
  vec3 c = mix(vec3(0.95, 0.22, 0.04), vec3(1.30, 0.84, 0.32), clamp((1.0 - h) * 0.42 + wisps * 0.68, 0.0, 1.0));
  fragColor = vec4(c * vI.r * (0.24 + wisps * 0.72) * tipMask * baseFade * pulse, 1.0);
}`
    : `${HEADER}
${COMMON_UNIFORMS}
${FOG_FN}
${receivesSun ? SHADOW_FN : ""}
in vec2 vP;
in vec3 vI;
in vec3 vWorldPos;
out vec4 fragColor;
void main() {
  float r = length(vP), a = abs(vP.x) > 1e-6 ? atan(vP.y, vP.x) : sign(vP.y) * 1.5707963;
  if (r > 1.0) discard;
  float seed = vI.g * 6.283;
  float strength = vI.r;
  float rim = exp(-sq((r - 0.9) * 26.0));
  float alpha = 1.0 - smoothstep(0.92, 1.0, r);
  vec3 col = vec3(0.0);
  ${bodies[kind] || bodies.molten}
  ${receivesSun ? "col *= mix(0.55, 1.0, sampleShadow(vWorldPos, vec3(0.0, 1.0, 0.0)));" : ""}
  col = applyFog(col, vWorldPos);
  fragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}`;
  return { vs, fs };
}

// 10. High-Contrast Stylized Danger Zone Telegraph & Persistent Floor Mark Shaders
export function zoneTelegraphProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vP;
out vec3 vI;
void main() {
  vP = aPos.xz;
  vI = aInstCol;
  gl_Position = uViewProj * uModel * aInstMat * vec4(aPos, 1.0);
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
uniform vec3 uWarn;
uniform bool uLane;
in vec2 vP;
in vec3 vI;
out vec4 fragColor;

vec3 elementColor(int i) {
  if (i == 1 || i == 2 || i == 7) return vec3(1.12, 0.28, 0.14);
  if (i == 3) return vec3(0.17, 0.52, 1.16);
  if (i == 4) return vec3(0.50, 0.98, 0.30);
  if (i == 5) return vec3(0.68, 0.28, 1.04);
  if (i == 8) return vec3(1.12, 0.54, 0.14);
  return vec3(1.14, 0.22, 0.20);
}
// Readability: every hostile zone uses one vermilion threat fill whatever the biome (element colours such as ice
// blue or spore green used to match the floor they sat on). The element only tints a thin inner accent ring.
// The edge is a clean bright rim over a dark hairline, with no dashed "caution tape".
void main() {
  float edge = uLane ? abs(vP.y) * 2.0 : length(vP);
  float k = clamp(vI.r, 0.0, 1.0);
  float state = vI.g;
  bool live = state > 1.5;
  bool friendly = state < 0.5;
  int look = int(vI.b * 8.0 + 0.5);
  vec3 threat = mix(vec3(1.16, 0.24, 0.13), uWarn, 0.12);
  vec3 pigment = friendly ? vec3(0.32, 0.63, 0.56) : threat;
  vec3 element = elementColor(look);
  float aa = max(fwidth(edge), 1e-4);
  float rimIn = uLane ? 0.80 : 0.885;
  float rimOut = uLane ? 0.92 : 0.95;
  float rim = smoothstep(rimIn - aa, rimIn + aa, edge) * (1.0 - smoothstep(rimOut - aa, rimOut + aa, edge));
  float ink = smoothstep(rimOut - aa, rimOut + aa, edge);
  float accent = friendly || uLane ? 0.0 : smoothstep(0.80 - aa, 0.80 + aa, edge) * (1.0 - smoothstep(0.845 - aa, 0.845 + aa, edge));
  rim *= live ? 1.0 : friendly ? 0.36 : 0.5 + 0.5 * k;
  float progress = uLane ? vP.x : edge;
  float charge = 1.0 - smoothstep(k - 0.035, k + 0.035, progress);
  float alpha = live ? 0.40 : friendly ? 0.09 + 0.13 * charge : 0.12 + 0.24 * charge;
  float front = exp(-sq((progress - k) * 34.0)) * (1.0 - ink);
  vec3 enamel = mix(pigment, vec3(1.0, 0.94, 0.8), live ? 0.72 : 0.55);
  vec3 col = mix(pigment * 0.72, enamel, front * (live ? 0.0 : 0.5));
  col = mix(col, element * 0.9, accent * 0.7);
  alpha = max(alpha, accent * 0.42);
  col = mix(col, enamel, rim);
  alpha = max(alpha, rim * (friendly ? 0.5 : 0.9));
  col = mix(col, vec3(0.027, 0.018, 0.021), ink * (friendly ? 0.55 : 1.0));
  alpha = max(alpha, ink * (friendly ? 0.4 : 0.7));
  fragColor = vec4(col, alpha * (1.0 - smoothstep(1.0 - aa * 1.5, 1.0, edge)));
}`;
  return { vs, fs };
}

export function floorMarkProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vP;
out vec3 vI;
out vec3 vWorldPos;
void main() {
  vP = aPos.xz;
  vI = aInstCol;
  vec4 wp = uModel * aInstMat * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = uViewProj * wp;
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
${FOG_FN}
in vec2 vP;
in vec3 vI;
in vec3 vWorldPos;
out vec4 fragColor;
void main() {
  float r = length(vP), a = atan(vP.y, vP.x + 1e-5), seed = vI.g * 6.283;
  float edge = 0.74
    + 0.075 * cos(a * 2.0 - seed * 1.2)
    + 0.085 * sin(a * 3.0 + seed * 1.7)
    + 0.052 * cos(a * 5.0 - seed * 2.3)
    + 0.032 * sin(a * 7.0 + seed * 0.8);
  if (r > edge) discard;
  int look = int(vI.b * 8.0 + 0.5);
  float life = vI.r;
  float rNorm = r / max(edge, 0.2);
  // Jagged radial cracks: a spiral read as a live hazard swirl, and aftermath must never look like a telegraph.
  float cracks = pow(0.5 + 0.5 * sin(a * 5.0 + sin(a * 2.0 + seed) * 1.9 + rNorm * 1.4), 5.0) * (1.0 - rNorm * 0.88) * smoothstep(0.08, 0.4, rNorm);
  // Bases are linear: 0.03 encodes to a mid grey, which painted pale discs on the dark ember and court floors.
  vec3 base = vec3(0.007, 0.005, 0.005);
  vec3 glow = vec3(1.05, 0.24, 0.04);
  if (look == 3) { base = vec3(0.06, 0.18, 0.30); glow = vec3(0.32, 0.76, 1.02); }
  else if (look == 4) { base = vec3(0.004, 0.022, 0.012); glow = vec3(0.10, 0.82, 0.32); }
  else if (look == 5) { base = vec3(0.01, 0.004, 0.026); glow = vec3(0.52, 0.14, 1.04); }
  else if (look == 1) { base = vec3(0.012, 0.01, 0.012); glow = vec3(0.20, 0.17, 0.14); }
  // Embers cool within the first couple of seconds; the rest of the mark's life is a dark, quiet scorch.
  cracks *= smoothstep(0.7, 1.0, life);
  vec3 col = mix(base, glow, cracks * 0.62);
  float alpha = (0.32 + cracks * 0.3) * (1.0 - smoothstep(0.45, 1.0, rNorm)) * smoothstep(0.0, 0.25, life);
  col = applyFog(col, vWorldPos);
  fragColor = vec4(col, alpha);
}`;
  return { vs, fs };
}

// 11. Stylized Billowing Smoke Shader (instanced quads using VFX atlas smoke quadrant)
export function smokeProgram() {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=2) in vec2 aUv;
layout(location=4) in mat4 aInstMat;
layout(location=8) in vec3 aInstCol;
layout(location=9) in float aInstFlash;
${COMMON_UNIFORMS}
uniform mat4 uModel;
out vec2 vUv;
out vec3 vColor;
out float vAlpha;
out vec3 vWorldPos;
void main() {
  vUv = aUv;
  vColor = pow(max(aInstCol, vec3(0.0)), vec3(2.2));
  vAlpha = aInstFlash;
  vec4 wp = uModel * aInstMat * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = uViewProj * wp;
}`;
  const fs = `${HEADER}
${COMMON_UNIFORMS}
${FOG_FN}
uniform sampler2D uVfxAtlas;
in vec2 vUv;
in vec3 vColor;
in float vAlpha;
in vec3 vWorldPos;
out vec4 fragColor;
void main() {
  float a = 0.0;
  float shade = 0.85;
  if (uVfxReady > 0.5) {
    vec2 uv = vec2(0.0, 0.5) + clamp(vUv, 0.01, 0.99) * 0.5;
    vec4 tex = texture(uVfxAtlas, uv);
    shade = tex.r;
    a = tex.a * vAlpha;
  } else {
    float d = length(vUv * 2.0 - 1.0);
    a = (1.0 - smoothstep(0.25, 1.0, d)) * vAlpha;
  }
  if (a < 0.015) discard;
  vec3 col = mix(uShadowTint * 0.55, vColor * (0.64 + uSunColor * 0.32), smoothstep(0.38, 0.84, shade));
  col = applyFog(col, vWorldPos);
  fragColor = vec4(col, a);
}`;
  return { vs, fs };
}

// 12. Stateless GPU Ring-Buffer Particle Shader (zero CPU stepping, analytical drag+gravity & GPU billboarding)
