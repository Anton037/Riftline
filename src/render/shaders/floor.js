import {
  HEADER,
  COMMON_UNIFORMS,
  NORMAL_FN,
  FOG_FN,
  SHADOW_FN,
  POINT_LIGHT_FN,
  CLOUD_FN,
} from "../../engine/shader-parts.js";

export function floorProgram(fixedStyle = null) {
  const vs = `${HEADER}
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec2 aUv;
${COMMON_UNIFORMS}
${NORMAL_FN}
uniform mat4 uModel;
out vec3 vWorldPos;
out vec3 vWorldNorm;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vWorldNorm = transformNormal(mat3(uModel), aNorm);
  gl_Position = uViewProj * wp;
}`;

  const s5 = fixedStyle == null || fixedStyle === 5;
  const s2 = fixedStyle == null || fixedStyle === 2;
  const s3 = fixedStyle == null || fixedStyle === 3;
  const s4 = fixedStyle == null || fixedStyle === 4;
  const s6 = fixedStyle == null || fixedStyle === 6;
  const needCrack = fixedStyle !== 5 && fixedStyle !== 1;

  const block5 = `
    // BLOSSOM MEADOW, in three readable layers: calm turf, worn paths from the four gates to a round of old flagstones
    // in the middle, and flower drifts that gather in beds and along the verges instead of being strewn everywhere.
    float turfLum = dot(albedo, vec3(0.299, 0.587, 0.114));
    vec3 turfShade = vec3(0.098, 0.186, 0.064);
    vec3 turfMid = vec3(0.158, 0.272, 0.086);
    vec3 turfSun = vec3(0.232, 0.352, 0.112);
    float roll = smoothstep(0.22, 0.78, vnoise(p * 0.13 + 3.1) * 0.7 + n1 * 0.3);
    vec3 turf = mix(turfShade, turfMid, smoothstep(0.0, 0.55, roll));
    turf = mix(turf, turfSun, smoothstep(0.55, 1.0, roll) * 0.75);
    turf *= mix(0.84, 1.16, smoothstep(0.04, 0.24, turfLum));
    // brush strokes of longer grass, all leaning with the wind
    vec2 lean = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6);
    float strokes = vnoise(vec2(lean.x * 1.1, lean.y * 4.2)) * 0.65 + vnoise(vec2(lean.x * 2.3 + 5.0, lean.y * 8.0)) * 0.35;
    turf *= mix(1.0, mix(0.86, 1.15, smoothstep(0.28, 0.72, strokes)), detailAmt);
    detailRelief += strokes * 0.07 * detailAmt;
    // the breeze: long soft bands of lighter grass rolling across the meadow
    float wave = sin(dot(p, vec2(0.42, 0.24)) - uTime * 1.6 + n1 * 2.4);
    float sheen = smoothstep(0.55, 1.0, wave) * uBreeze;
    turf *= 1.0 + sheen * 0.1;

    // The paths: one through each gate, meeting in the middle. The west one bends to the bridge over the brook.
    float wob = (n1 - 0.5) * 1.5 + (n2 - 0.5) * 0.7;
    float bridgeBend = 2.2 * smoothstep(uHalf.x - 7.0, uHalf.x + 1.5, -p.x);
    float lane = abs(roadFrame(p, wob, bridgeBend).x);
    float rRound = length(p);
    float trodden = 1.0 - smoothstep(0.72, 1.32, lane + (strokes - 0.5) * 0.55);
    float apron = 1.0 - smoothstep(3.9, 4.7, rRound + (n2 - 0.5) * 1.0 + (strokes - 0.5) * 0.5);
    float path = max(trodden, apron) * (1.0 - smoothstep(6.0, 11.0, outDist));
    road = path;
    vec3 earth = mix(vec3(0.235, 0.176, 0.106), vec3(0.330, 0.258, 0.160), smoothstep(0.3, 0.7, n2) * 0.7 + strokes * 0.3);
    earth *= mix(0.88, 1.1, smoothstep(0.06, 0.22, turfLum));
    vec3 grit = scatter(p + 3.3, 0.62, 0.3, 0.04, 0.085);
    earth = mix(earth, vec3(0.40, 0.345, 0.255), grit.x * 0.6);
    detailRelief += grit.y * 0.1 * path - path * 0.05;
    albedo = mix(turf, earth, path * 0.88);
    // the grass at the verge is longer and darker, which gives the path a drawn edge
    float verge = smoothstep(0.04, 0.42, path) * (1.0 - smoothstep(0.42, 0.85, path));
    albedo *= 1.0 - verge * 0.16;

    // The round: three courses of flagstones with grass in the joints
    vec3 flag = rRound < 3.6 ? chartStones(p, 1.16, 1.5) : vec3(0.0);
    float laid = smoothstep(0.035, 0.1, flag.x) * (1.0 - smoothstep(3.42, 3.5, rRound));
    laid *= step(0.09, flag.z);
    vec3 flagCol = mix(vec3(0.255, 0.232, 0.188), vec3(0.355, 0.325, 0.262), flag.y) * mix(0.9, 1.08, strokes);
    flagCol = mix(flagCol, turfMid, smoothstep(0.58, 0.8, n2) * 0.4);
    albedo = mix(albedo, flagCol, laid * 0.92);
    detailRelief += laid * 0.13;

    // Flower drifts: every bed has one colour of its own, thick in the heart and thinning out
    float bed = smoothstep(0.60, 0.74, vnoise(p * 0.19 + vec2(9.4, 2.7)));
    bed = max(bed, smoothstep(0.42, 0.7, vnoise(p * 0.4 + 1.9)) * borderRich * 0.9) * (1.0 - path);
    float bedHue = bed > 0.0 ? vnoise(p * 0.075 + vec2(4.1, 17.0)) : 0.0;
    vec3 bloomA = bedHue < 0.42 ? vec3(0.86, 0.42, 0.56) : bedHue < 0.58 ? vec3(0.92, 0.88, 0.78) : vec3(0.90, 0.66, 0.16);
    vec3 bloomB = bedHue < 0.42 ? vec3(0.94, 0.74, 0.80) : bedHue < 0.58 ? vec3(0.62, 0.50, 0.84) : vec3(0.94, 0.90, 0.78);
    albedo *= 1.0 - bed * 0.14;
    vec3 fl = scatter(p + vec2(1.3, 0.4), 0.5, bed * 0.66, 0.075, 0.125);
    vec3 fs = scatter(p + vec2(7.7, 5.2), 0.33, bed * 0.45, 0.035, 0.06);
    albedo = mix(albedo, mix(bloomA, bloomB, step(0.6, fl.z)), fl.x * 0.9 * (1.0 - wakeTrack * 0.6));
    albedo = mix(albedo, bloomB, fs.x * 0.8 * (1.0 - wakeTrack * 0.6));
    detailRelief += (fl.x + fs.x) * 0.05;
    // walked grass is pressed flat and a touch paler
    albedo = mix(albedo, albedo * vec3(1.09, 1.06, 0.86), wakeTrack * 0.55 * inside);
    emissive += (uFloorAccent * (wakeGlow * 0.12 + max(0.0, ripWave) * 0.1)) * inside;
    specBoost = mix(0.03, 0.1, clamp(sheen * 0.6 + wakeRip * 0.3, 0.0, 1.0)) * inside * (1.0 - path);

    if (outMask > 0.001) {
      // Past the fence the same meadow rolls on, a little deeper, so the arena stays the brightest place
      vec3 extCol = albedo * mix(0.80, 0.98, 0.5 + 0.5 * sin(p.x * 0.11 + n1 * 2.0) * cos(p.y * 0.09 - n2 * 1.6));
      // The brook winds past the west fence and under the bridge at z = 2.2 (exteriors/blossomMeadow.js brookBend)
      float by = p.y - 2.2;
      float bend = 0.75 * sin(by * 0.28) - 2.6 * smoothstep(9.0, 16.0, abs(by));
      float bd = abs(p.x + uHalf.x + 3.3 - bend) + (n2 - 0.5) * 0.34;
      float brook = 1.0 - smoothstep(0.86, 0.98, bd);
      float bank = (1.0 - smoothstep(1.0, 1.75, bd)) * (1.0 - brook);
      vec3 pebble = scatter(p + 8.1, 0.42, 0.62, 0.09, 0.17);
      extCol = mix(extCol, vec3(0.21, 0.175, 0.115), bank * 0.75);
      extCol = mix(extCol, mix(vec3(0.30, 0.28, 0.235), vec3(0.44, 0.41, 0.35), pebble.z), pebble.x * bank * 0.9);
      float flow = vnoise(vec2(p.x * 2.6 - bend * 2.6, p.y * 0.62 - uTime * 0.85));
      vec3 stream = mix(vec3(0.045, 0.165, 0.205), vec3(0.10, 0.30, 0.34), smoothstep(0.95, 0.2, bd));
      stream = mix(stream, vec3(0.42, 0.62, 0.64), smoothstep(0.66, 0.8, flow) * 0.5);
      stream = mix(stream, vec3(0.50, 0.66, 0.66), smoothstep(0.72, 0.9, bd) * smoothstep(0.42, 0.6, flow) * 0.55);
      extCol = mix(extCol, stream, brook);
      liquid = brook;
      albedo = mix(albedo, extCol, outMask);
      specBoost = mix(specBoost, mix(0.03, 0.4, brook), outMask);
      extScale = 0.95;
    }`;

  const block2 = `
    // SNOW RIDGE, in three layers: a calm field of wind-packed snow, sledge tracks from gate to gate, and a great
    // frost star pressed into the middle. Real ice (the slippery ponds) is the only bright blue on the field.
    float snowLum = dot(albedo, vec3(0.299, 0.587, 0.114));
    float drift = smoothstep(0.28, 0.76, mix(n1, n2, 0.22));
    vec3 snow = mix(vec3(0.096, 0.172, 0.278), vec3(0.172, 0.268, 0.386), drift);
    snow *= mix(0.86, 1.14, smoothstep(0.05, 0.26, snowLum));
    // long, low wind ridges, all combed the same way
    vec2 windP = vec2(p.x * 0.88 - p.y * 0.47, p.y * 0.88 + p.x * 0.47);
    float comb = vnoise(vec2(windP.x * 0.55, windP.y * 2.6)) * 0.7 + vnoise(vec2(windP.x * 1.2 + 4.0, windP.y * 5.6)) * 0.3;
    float windWave = smoothstep(0.38, 0.72, comb);
    snow *= mix(1.0, mix(0.93, 1.09, windWave), detailAmt);
    detailRelief += comb * 0.12 * detailAmt;
    albedo = snow;
    // the odd dark stone, half buried, with the snow lying over its windward side
    vec3 rock = scatter(p, 2.6, 0.13, 0.12, 0.26);
    float rockCap = rock.x <= 0.0 ? 0.0 : scatter(p + vec2(0.075, 0.05), 2.6, 0.13, 0.12, 0.26).x;
    float bare = rock.x * (1.0 - rockCap * 0.85);
    albedo = mix(albedo, vec3(0.062, 0.078, 0.108), bare * 0.8);
    detailRelief += rock.y * 0.22;

    // The sledge road: packed snow a shade deeper, two runner grooves and a soft bank thrown up on each side
    vec2 rf = roadFrame(p, (n1 - 0.5) * 1.7, 0.0);
    float rHeart = length(p);
    float offHeart = smoothstep(3.5, 4.3, rHeart);
    float lane = abs(rf.x) + (comb - 0.5) * 0.3;
    float packed = (1.0 - smoothstep(0.78, 1.12, lane)) * offHeart;
    float heart = 1.0 - smoothstep(3.7, 4.2, rHeart + (comb - 0.5) * 0.5);
    road = max(packed, heart) * inside;
    albedo = mix(albedo, albedo * vec3(0.74, 0.80, 0.88), road * 0.8);
    float groove = exp(-sq((abs(rf.x) - 0.40) * 13.0)) * packed * smoothstep(0.2, 0.45, vnoise(vec2(rf.y * 0.7, 3.0)) + 0.16);
    albedo *= 1.0 - groove * 0.30;
    detailRelief -= groove * 0.10 + road * 0.05;
    float bankS = exp(-sq((lane - 1.28) * 5.0)) * offHeart + exp(-sq((rHeart - 4.35 + (comb - 0.5) * 0.5) * 4.2)) * smoothstep(0.7, 1.3, abs(rf.x));
    albedo = mix(albedo, vec3(0.235, 0.322, 0.418), clamp(bankS, 0.0, 1.0) * 0.55 * inside);
    detailRelief += bankS * 0.10;
    // The frost star: six feathered arms, drawn like the frost on a window pane
    float ang = mod(atan(p.y, p.x) + 0.5236, 1.0472) - 0.5236;
    vec2 arm = vec2(cos(ang), abs(sin(ang))) * rHeart;
    float barb = min(abs(arm.y - (arm.x - 1.25) * 0.62), min(abs(arm.y - (arm.x - 1.95) * 0.62), abs(arm.y - (arm.x - 2.6) * 0.62)));
    float barbOn = step(1.25, arm.x) * (1.0 - smoothstep(0.62, 0.70, arm.y + max(0.0, arm.x - 2.3) * 0.42));
    float star = max(inlay(arm.y, 0.045) * step(rHeart, 3.3), inlay(barb, 0.035) * barbOn * step(rHeart, 3.3));
    star = max(star, inlay(rHeart - 0.62, 0.04));
    albedo = mix(albedo, vec3(0.255, 0.372, 0.478), star * 0.62);
    detailRelief += star * 0.05;
    float snowCompress = wakeTrack * inside;
    float snowRim = exp(-sq((wakeTrack - 0.26) * 8.5)) * step(0.04, wakeTrack) * inside;
    albedo = mix(albedo, vec3(0.075, 0.18, 0.32), snowCompress * 0.54);
    albedo += vec3(0.085, 0.115, 0.14) * snowRim * 0.44;
    float frostSparkle = 0.0;
    vec2 spUv = p * 6.2;
    float spH = hash21(floor(spUv));
    if (spH > 0.942) {
      vec2 spF = fract(spUv) - 0.5;
      float spR = max(0.0, 1.0 - dot(spF, spF) * 14.0);
      frostSparkle = spR * spR * (0.45 + 0.55 * sin(uTime * 3.6 + p.x * 5.1 - p.y * 4.7));
    }
    emissive += (uFloorAccent * (wakeGlow * 0.12) + vec3(0.78, 0.92, 1.0) * frostSparkle * (0.14 + 0.12 * borderRich)) * inside;
    specBoost = mix(0.05, 0.26, clamp(snowCompress * 0.32 + frostSparkle * 0.45 + windWave * 0.12, 0.0, 1.0) * inside);

    if (outMask > 0.001) {
      float fjordD = outDist + (n1 - 0.5) * 0.95 + (n2 - 0.5) * 0.34;
      float fjord = smoothstep(1.35, 2.15, fjordD) * (1.0 - smoothstep(6.4, 7.6, outDist + (n1 - 0.5) * 1.8));
      float fjordEdge = (fjord > 0.01 && outDist < 9.5) ? crackNet(p * mix(0.28, 0.34, inside), vec2(n1, n2) * mix(0.48, 0.42, inside)) : 1.0;
      float fjordCrack = 1.0 - smoothstep(0.014, 0.065, fjordEdge);
      vec3 fjordCol = mix(vec3(0.042, 0.155, 0.29), vec3(0.10, 0.30, 0.48), n2 * 0.65 + fjordCrack * 0.45);
      vec3 snowBench = mix(vec3(0.18, 0.30, 0.44), vec3(0.30, 0.45, 0.60), smoothstep(0.28, 0.76, drift));
      float snowBank = exp(-sq((fjordD - 1.55) * 2.1)) + exp(-sq((outDist + (n1 - 0.5) * 1.6 - 7.3) * 1.8));
      vec3 extCol = mix(snowBench, fjordCol, fjord);
      extCol = mix(extCol, vec3(0.34, 0.50, 0.64), clamp(snowBank, 0.0, 1.0) * 0.55);
      albedo = mix(albedo, extCol, outMask);
      // Fjord cracks glint softly; at 0.26 they read as neon tubing beside the cool snow banks.
      extEmissive += mix(uFloorTrim, uFloorAccent, n1) * (fjordCrack * 0.16 + 0.06) * fjord * outMask;
      specBoost = mix(specBoost, mix(0.14, 0.58, fjord), outMask);
      liquid = fjord;
      extScale = 0.90;
    }`;

  const block3 = `
    // MOSS BOG, in three layers: dark velvet moss, a corduroy road of sunken logs from gate to gate, and in the middle
    // the stump of a giant tree with its year rings. Water is only ever real water (the pools and the lagoon).
    float peatHollow = smoothstep(0.56, 0.76, n1) * mix(1.0, 0.55, centerCalm);
    float mossTuft = smoothstep(0.34, 0.74, n2);
    float tide = 0.70 + 0.30 * sin(uTime * 1.4 + n1 * 3.8);
    vec2 rf = roadFrame(p, (n1 - 0.5) * 1.5, 0.0);
    float rHeart = length(p) + (vnoise(p * 0.9) - 0.5) * 0.32;
    float heart = 1.0 - smoothstep(3.30, 3.38, rHeart);
    float logN = floor(rf.y / 0.52);
    float logH = hash21(vec2(logN, 5.3));
    float logA = abs(fract(rf.y / 0.52) - 0.5) * 2.0;
    float logEnd = 1.0 + logH * 0.38;
    float logs = (1.0 - smoothstep(0.80, 0.94, logA)) * (1.0 - smoothstep(logEnd, logEnd + 0.07, abs(rf.x + (hash21(vec2(logN, 9.1)) - 0.5) * 0.3)));
    logs *= smoothstep(3.55, 3.75, rHeart);
    road = max(max(logs, heart), (1.0 - smoothstep(1.15, 1.5, abs(rf.x))) * 0.6) * inside;
    // mycelium threads the moss but never crosses the road
    float mycoEdge = (n2 > 0.46 && road < 1.0 && outDist < 9.5) ? crackNet(p * 0.30, vec2(n1, n2) * 0.72) : 1.0;
    float vein = (1.0 - smoothstep(0.010, 0.044, mycoEdge)) * smoothstep(0.46, 0.72, n2) * (1.0 - road);
    float mudRim = exp(-sq((wakeTrack - 0.26) * 8.5)) * step(0.04, wakeTrack) * inside;
    albedo = mix(albedo * 0.88, albedo * 1.12, mossTuft * detailAmt);
    albedo = mix(albedo, vec3(0.022, 0.044, 0.030), clamp(peatHollow * 0.46 + wakeTrack * 0.38, 0.0, 0.72) * inside);
    albedo += vec3(0.028, 0.056, 0.036) * mudRim * 0.46;
    // Fallen leaves, clover and the odd pebble in the moss
    vec3 leaf = scatter(p + vec2(0.3, 1.7), 0.85, 0.22 * detailAmt + 0.06, 0.06, 0.12);
    vec3 leafCol = mix(vec3(0.20, 0.09, 0.02), vec3(0.32, 0.22, 0.05), leaf.z);
    albedo = mix(albedo, leafCol, leaf.x * 0.85);
    detailRelief += leaf.x * 0.05;
    float clover = smoothstep(0.62, 0.8, vnoise(p * 1.7 + 3.0)) * mossTuft;
    albedo = mix(albedo, albedo * vec3(0.95, 1.25, 0.9), clover * 0.5 * detailAmt);
    vec3 stone = scatter(p, 1.9, 0.08, 0.06, 0.14);
    albedo = mix(albedo, vec3(0.09, 0.1, 0.085), stone.x * 0.85);
    detailRelief += stone.y * 0.25;
    // the road's wet black bed, then the logs on it, mossed over where few feet go
    float bed = (1.0 - smoothstep(1.2, 1.75, abs(rf.x) + (n2 - 0.5) * 0.7)) * smoothstep(3.3, 3.7, rHeart) + (1.0 - smoothstep(3.6, 4.3, rHeart + (n2 - 0.5) * 0.9));
    albedo = mix(albedo, vec3(0.020, 0.030, 0.022), clamp(bed, 0.0, 1.0) * 0.72 * inside);
    float grain = vnoise(vec2(rf.x * 1.4 + logH * 20.0, rf.y * 11.0));
    vec3 logCol = mix(vec3(0.062, 0.050, 0.030), vec3(0.108, 0.086, 0.052), logH * 0.55 + grain * 0.45) * mix(1.0, 0.62, logA * logA);
    logCol = mix(logCol, vec3(0.034, 0.078, 0.040), smoothstep(0.50, 0.68, n2 + (hash21(vec2(logN, 2.2)) - 0.5) * 0.25) * 0.75);
    albedo = mix(albedo, logCol, logs * inside);
    detailRelief += logs * (1.0 - logA * logA) * 0.16;
    float rings = 0.5 + 0.5 * sin(rHeart * 17.0 + (n2 - 0.5) * 5.0);
    float split = inlay(sin(atan(p.y, p.x) * 3.0 + n2 * 2.2) * rHeart * 0.33, 0.022) * smoothstep(0.7, 2.2, rHeart);
    vec3 stump = mix(vec3(0.070, 0.055, 0.032), vec3(0.112, 0.088, 0.052), rings * 0.7 + n2 * 0.3);
    stump = mix(stump, vec3(0.036, 0.028, 0.018), max(split * 0.7, smoothstep(2.98, 3.06, rHeart) * 0.85));
    stump = mix(stump, vec3(0.034, 0.080, 0.042), smoothstep(0.50, 0.66, n2 + rHeart * 0.045 - 0.05) * 0.7);
    albedo = mix(albedo, stump, heart);
    detailRelief += heart * (0.14 + rings * 0.03 - split * 0.05);
    float wakeVein = vein * (1.0 + wakeGlow * 1.8) + max(0.0, ripWave) * 0.35;
    emissive += uFloorAccent * (wakeVein * tide * 0.20 + wakeGlow * 0.14) * inside;
    specBoost = mix(0.04, 0.22, clamp(peatHollow * 0.45 + wakeRip * 0.35 + wakeTrack * 0.25, 0.0, 1.0) * inside);
    // Dappled swaying canopy leaf shadows filtering forest light across the bog floor

    if (outMask > 0.001) {
      float lagoonD = outDist + (n1 - 0.5) * 1.15 + (n2 - 0.5) * 0.44;
      float islet = smoothstep(0.58, 0.74, n1 + smoothstep(6.8, 11.5, outDist) * 0.26);
      float lagoon = smoothstep(1.05, 1.85, lagoonD) * (1.0 - islet);
      float ripple = 0.5 + 0.5 * sin(p.x * 1.15 - p.y * 1.2 + uTime * 1.2 + n2 * 4.2);
      vec3 water = mix(vec3(0.010, 0.044, 0.042), vec3(0.020, 0.085, 0.074), ripple * 0.5 + n2 * 0.5);
      vec3 mossBank = mix(vec3(0.030, 0.080, 0.052), vec3(0.062, 0.138, 0.084), mossTuft);
      albedo = mix(albedo, mix(mossBank, water, lagoon), outMask);
      liquid = lagoon;
      float bioSwirl = smoothstep(0.74, 0.96, ripple) * lagoon * n2;
      // Lagoon swirls and bank veins shimmer instead of glowing like signage (were 0.15 and 0.20).
      extEmissive += (uFloorAccent * bioSwirl * 0.09 + uFloorTrim * vein * (1.0 - lagoon) * 0.14 * tide) * outMask;
      specBoost = mix(specBoost, mix(0.10, 0.52, lagoon), outMask);
      extScale = 0.90;
    }`;

  const block4 = `
    // STAR HALL: midnight-obsidian star-chart sanctuary with engraved brass celestial rings & astral wake ripples
    float beat = 0.78 + 0.22 * sq(0.5 + 0.5 * sin(uTime * 2.2));
    vec3 sl = chartStones(p, 1.75, 2.3);
    float bevel = smoothstep(0.025, 0.12, sl.x);
    float slab = sl.y;
    albedo *= 0.86 + slab * 0.2 * detailAmt;
    albedo *= mix(0.62, 1.0, bevel);
    detailRelief += bevel * 0.05; // relief comes from 2x2 pixel derivatives: a steep narrow bevel shades as a stitched seam
    float joint = (1.0 - smoothstep(0.0, 0.03, sl.x)) * inside;
    albedo = mix(albedo, vec3(0.30, 0.20, 0.10), joint * 0.35);
    float rChart = length(p);
    float angP = atan(p.y, p.x);
    float brassChart = (exp(-sq((rChart - 5.25) * 8.0)) + exp(-sq((rChart - 10.5) * 7.0))) * inside;
    albedo = mix(albedo, vec3(0.32, 0.22, 0.12), brassChart * 0.16);
    // Brass inlay: a road of two fine lines with a bead every few steps, from each gate to the eight-pointed star
    vec2 rf = roadFrame(p, 0.0, 0.0);
    float offHeart = smoothstep(3.42, 3.5, rChart);
    float twin = inlay(abs(rf.x) - 0.92, 0.035) * offHeart;
    float bead = inlay(length(vec2(rf.x, (fract(rf.y / 3.2) - 0.5) * 3.2)), 0.11) * offHeart;
    float a8 = abs(mod(angP + 0.3927, 0.7854) - 0.3927);
    float longRay = step(0.5, abs(cos(angP * 2.0)));
    float reach = mix(2.0, 3.05, longRay);
    float ray = a8 * rChart * 2.6 + rChart * 0.36 - reach * 0.36;
    float starFig = inlay(ray, 0.022) * step(0.35, rChart);
    float rose = max(max(inlay(rChart - 3.42, 0.045), starFig), max(twin, bead)) * inside;
    float roseFill = (1.0 - smoothstep(-0.02, 0.02, ray)) * inside;
    road = (1.0 - smoothstep(0.86, 0.92, abs(rf.x))) * inside;
    albedo = mix(albedo, albedo * vec3(0.80, 0.80, 0.92), road * offHeart * 0.6);
    albedo = mix(albedo, albedo * vec3(1.35, 1.15, 1.25), roseFill * 0.55);
    albedo = mix(albedo, vec3(0.36, 0.245, 0.125), rose * 0.62);
    emissive += vec3(0.65, 0.46, 0.24) * rose * 0.030 * beat;
    float riftMask = smoothstep(0.38, 0.72, n1) * (1.0 - road * 0.8);
    float riftEdge = (inside > 0.01) ? crackNet(p * 0.25, vec2(n1, n2) * 0.38) : 1.0;
    float rift = (1.0 - smoothstep(0.011, 0.052, riftEdge)) * (0.16 + 0.84 * riftMask);
    float starDust = smoothstep(0.93, 0.99, vnoise(p * 1.85 + vec2(1.7, -2.3))) * (0.5 + 0.5 * sin(uTime * 2.5 + n2 * 8.0));
    float prismW = 0.5 + 0.5 * sin(rChart * 1.6 - uTime * 1.8 + angP * 3.0);
    float prismGlint = sq(prismW) * sq(prismW) * sq(prismW) * brassChart;
    emissive += mix(uFloorTrim, uFloorAccent, n2) * (rift * 0.23 * beat + max(0.0, ripWave) * 0.20) * inside;
    emissive += (uFloorTrim * starDust * 0.14 + vec3(0.65, 0.48, 0.26) * (brassChart * 0.045 * beat + prismGlint * 0.16) + uFloorAccent * wakeGlow * 0.18) * inside;
    specBoost = (0.19 + wakeRip * 0.22 + prismGlint * 0.18) * inside;
    // Slowly rotating overhead celestial astrolabe ring shadow across the sanctuary floor
    float astroRing = exp(-sq((rChart - 7.8) * 0.42)) * (0.5 + 0.5 * cos((angP + uTime * 0.08) * 2.0));
    skyShadow = mix(0.86, 1.06, 1.0 - astroRing * 0.65);

    if (outMask > 0.001) {
      float abyss = smoothstep(0.85, 1.95, outDist);
      float neb1 = fbm(p * 0.065 + vec2(uTime * 0.014, -uTime * 0.011));
      float neb2 = fbm(p * 0.13 - vec2(uTime * 0.018, 1.7));
      vec3 nebula = mix(vec3(0.018, 0.010, 0.052), vec3(0.11, 0.045, 0.22), smoothstep(0.32, 0.78, neb1));
      nebula += vec3(0.16, 0.042, 0.14) * smoothstep(0.52, 0.86, neb2) * 0.75;
      vec2 sc1 = floor(p * 1.35);
      vec2 sf1 = fract(p * 1.35) - 0.5;
      float sh1 = hash21(sc1);
      float star1 = step(0.91, sh1) * exp(-dot(sf1, sf1) * 42.0) * (0.55 + 0.45 * sin(uTime * 2.4 + sh1 * 40.0));
      vec2 sc2 = floor(p * 0.62 + 11.3);
      vec2 sf2 = fract(p * 0.62 + 11.3) - 0.5;
      float sh2 = hash21(sc2);
      float star2 = step(0.94, sh2) * exp(-dot(sf2, sf2) * 32.0) * (0.65 + 0.35 * cos(uTime * 1.7 + sh2 * 30.0));
      float radP = length(p);
      float maxH = max(uHalf.x, uHalf.y);
      float orbitLine = exp(-sq((radP - (maxH + 6.4)) * 3.2)) + exp(-sq((radP - (maxH + 12.2)) * 2.6));
      vec3 cliffLip = vec3(0.05, 0.035, 0.11);
      albedo = mix(albedo, mix(cliffLip, vec3(0.008, 0.005, 0.022), abyss), outMask);
      vec3 starCol = mix(vec3(1.0, 0.88, 0.62), vec3(0.76, 0.88, 1.0), fract(sh1 * 13.7));
      extEmissive += (nebula + starCol * star1 * 0.95 + uFloorAccent * star2 * 0.85 + vec3(0.55, 0.38, 0.16) * orbitLine * 0.24) * abyss * outMask;
      extScale = mix(0.75, 0.08, abyss);
    }`;

  const block6 = `
    // EMBER HILL, in three layers: cool charcoal basalt columns, a road of paler worn stone edged in bronze, and the
    // forge seal in the middle. Fire only shows in the joints, in a few hot patches, so a molten hazard always stands out.
    float stoneLum = dot(albedo, vec3(0.299, 0.587, 0.114));
    vec3 sl = hexCols(p, 1.9);
    float bevel = smoothstep(0.03, 0.15, sl.x);
    float slab = sl.y;
    vec3 basalt = mix(vec3(0.046, 0.054, 0.076), vec3(0.078, 0.090, 0.118), slab * 0.7 + n2 * 0.3);
    basalt *= mix(0.82, 1.2, smoothstep(0.02, 0.14, stoneLum));
    albedo = mix(albedo, basalt, inside);
    vec2 rf = roadFrame(p, 0.0, 0.0);
    float rHeart = length(p);
    float offHeart = smoothstep(3.55, 3.62, rHeart);
    float paving = (1.0 - smoothstep(1.18, 1.22, abs(rf.x))) * offHeart;
    float heart = 1.0 - smoothstep(3.55, 3.62, rHeart);
    road = max(paving, heart) * inside;
    // the road's own courses replace the columns
    float course = 0.575 - abs(fract(rf.y / 1.15) - 0.5) * 1.15;
    float half2 = step(0.5, fract(floor(rf.y / 1.15) * 0.5));
    float cross2 = min(abs(rf.x - mix(-0.38, 0.38, half2)), 1.2 - abs(rf.x));
    float paveJoint = min(course, cross2);
    float paveH = hash21(vec2(floor(rf.y / 1.15), step(mix(-0.38, 0.38, half2), rf.x) + 3.0));
    bevel = mix(bevel, smoothstep(0.02, 0.09, paveJoint), paving);
    vec3 worn = mix(vec3(0.098, 0.106, 0.128), vec3(0.144, 0.152, 0.176), paveH * 0.7 + n2 * 0.3);
    albedo = mix(albedo, worn, paving * inside);
    // the seal: a wide ring of stone round a hammered bronze gear
    float angP = atan(p.y, p.x);
    float teeth = smoothstep(-0.12, 0.12, sin(angP * 12.0)) * 0.26;
    vec3 seal = mix(vec3(0.092, 0.100, 0.122), vec3(0.132, 0.140, 0.164), n2);
    float sealJoint = min(abs(sin(angP * 6.0)) * rHeart / 6.0, abs(rHeart - 2.55));
    albedo = mix(albedo, seal, heart * inside);
    bevel = mix(bevel, rHeart > 2.55 ? smoothstep(0.02, 0.09, sealJoint) : 1.0, heart);
    float gear = (1.0 - smoothstep(1.86, 1.90, rHeart - teeth)) * smoothstep(1.28, 1.32, rHeart);
    float bronzeLine = max(max(inlay(rHeart - 3.46, 0.05), gear), inlay(abs(rf.x) - 1.27, 0.05) * offHeart);
    bronzeLine = max(bronzeLine, 1.0 - smoothstep(0.44, 0.48, rHeart)) * inside;
    albedo = mix(albedo, mix(vec3(0.200, 0.112, 0.052), vec3(0.280, 0.168, 0.080), n2), bronzeLine * 0.8);
    detailRelief += bronzeLine * 0.08;
    albedo *= mix(0.5, 1.0, bevel);
    detailRelief += bevel * 0.05;
    // Pale ash drifted into the corners and loose cinders
    float ash = smoothstep(0.55, 0.82, fbm(p * 0.33 + 2.1)) * (1.0 - bevel * 0.4);
    albedo = mix(albedo, vec3(0.170, 0.172, 0.186), ash * 0.24 * inside);
    vec3 cinder = scatter(p, 1.0, 0.16 * detailAmt + 0.04, 0.04, 0.1);
    albedo = mix(albedo, vec3(0.030, 0.026, 0.027), cinder.x * 0.85 * (1.0 - road * 0.6));
    detailRelief += cinder.y * 0.2;
    float pocket = smoothstep(0.40, 0.78, n1);
    float basaltEdge = (inside < 1.0 && outDist < 9.5) ? crackNet(p * 0.26, vec2(n1, n2) * 0.42) : 1.0;
    float crackLine = 1.0 - smoothstep(0.008, mix(0.058, 0.036, inside), basaltEdge);
    // Inside the wall the ember seams run in the joints between the basalt columns
    crackLine = mix(crackLine, (1.0 - smoothstep(0.0, 0.065, sl.x)) * (1.0 - road), inside);
    float magma = crackLine * mix(0.14 + 0.86 * pocket, smoothstep(0.50, 0.68, n1), inside);
    float heatWave = 0.78 + 0.22 * sin(uTime * 2.6 + p.x * 0.42 - p.y * 0.34 + sin(p.y * 0.65 - uTime * 1.8) * 0.9);
    vec3 lavaCol = mix(vec3(0.68, 0.09, 0.012), vec3(1.12, 0.38, 0.045), smoothstep(0.28, 0.90, magma * heatWave));
    float rimShimmer = borderRich * (0.5 + 0.5 * sin(p.x * 1.4 - p.y * 1.1 + uTime * 3.2)) * 0.045;
    albedo *= 1.0 - wakeTrack * 0.18 * inside;
    emissive += (lavaCol * magma * 0.52 + vec3(1.00, 0.32, 0.04) * (wakeTrack * 0.07 + wakeGlow * 0.14 + rimShimmer)) * inside;
    specBoost = (0.11 + wakeTrack * 0.10) * inside;

    if (outMask > 0.001) {
      float moatD = outDist + (n1 - 0.5) * 0.88 + (n2 - 0.5) * 0.34;
      float moat = smoothstep(1.25, 2.0, moatD) * (1.0 - smoothstep(5.8, 6.9, outDist + (n1 - 0.5) * 1.4));
      float trib = (1.0 - smoothstep(0.8, 2.2, abs(p.x + sin(p.y * 0.22) * 2.4))) + (1.0 - smoothstep(0.8, 2.2, abs(p.y + cos(p.x * 0.22) * 2.4)));
      float lavaRiver = clamp(moat + clamp(trib, 0.0, 1.0) * smoothstep(5.5, 8.0, outDist) * 0.72, 0.0, 1.0);
      float flow = 0.5 + 0.5 * sin(p.x * 0.6 + p.y * 0.5 - uTime * 1.3 + n2 * 4.2);
      float crust = smoothstep(0.50, 0.62, n2 + (1.0 - lavaRiver) * 0.35);
      vec3 basaltBank = mix(vec3(0.048, 0.032, 0.034), vec3(0.088, 0.056, 0.054), n1);
      albedo = mix(albedo, mix(basaltBank, vec3(0.04, 0.02, 0.018), lavaRiver), outMask);
      vec3 moltenStream = mix(vec3(0.76, 0.11, 0.015), vec3(1.24, 0.44, 0.055), flow);
      float lavaHeat = lavaRiver * (1.0 - crust * 0.68);
      liquid = lavaRiver * (1.0 - crust * 0.6);
      // The moat glows, but no longer outshines the arena it frames (was 0.72).
      extEmissive += (moltenStream * lavaHeat * 0.55 + lavaCol * crackLine * (1.0 - lavaRiver) * 0.36) * outMask;
      specBoost = mix(specBoost, 0.16, outMask);
      extScale = 0.86;
    }`;

  const block1 = `
    // SUN DUNES, in three layers: pale rippled sand, the old sandstone road that the desert keeps swallowing, and the
    // sun disc in the middle. Turquoise is kept for glass and gates, so it always means something was made here.
    float sandLum = dot(albedo, vec3(0.299, 0.587, 0.114));
    float sandDrift = smoothstep(0.26, 0.76, n1);
    vec3 sand = mix(vec3(0.290, 0.200, 0.118), vec3(0.440, 0.326, 0.208), sandDrift);
    sand *= mix(0.90, 1.10, smoothstep(0.08, 0.32, sandLum));
    // wind ripples: long crests that bend and fade, steeper on the lee side
    float rippleP = (p.y * 1.9 + p.x * 0.55 + (n1 - 0.5) * 9.0 + (n2 - 0.5) * 2.0) * 0.95;
    float rp = fract(rippleP);
    float ripple = smoothstep(0.0, 0.72, rp) * (1.0 - smoothstep(0.80, 1.0, rp));
    float rippleAmt = smoothstep(0.30, 0.62, vnoise(p * 0.21 + 6.3)) * mix(0.55, 1.0, detailAmt);
    vec2 rf = roadFrame(p, 0.0, 0.0);
    float rHeart = length(p);
    float angP = atan(p.y, p.x);
    float offHeart = smoothstep(3.68, 3.74, rHeart);
    // two courses of big slabs, broken joint, each with its own tone
    float rowN = floor(rf.y / 1.35);
    float shiftX = (hash21(vec2(rowN, 7.0)) - 0.5) * 0.8;
    float slabJoint = min(min(0.675 - abs(fract(rf.y / 1.35) - 0.5) * 1.35, abs(rf.x - shiftX)), 1.32 - abs(rf.x));
    float slabH = hash21(vec2(rowN, step(shiftX, rf.x) + 1.0));
    float paving = smoothstep(0.0, 0.03, slabJoint) * offHeart;
    // the disc: a round boss, a ring of sixteen rays and a border course
    float rayA = abs(mod(angP + 0.19635, 0.3927) - 0.19635) * rHeart;
    float rays = step(1.12, rHeart) * step(rHeart, 2.72) * (1.0 - smoothstep(-0.015, 0.015, rayA - 0.30 * (2.72 - rHeart) / 1.6));
    float discJoint = min(min(abs(rHeart - 1.0), abs(rHeart - 2.86)), 3.68 - rHeart);
    discJoint = min(discJoint, rHeart > 2.86 ? abs(sin(angP * 8.0)) * rHeart / 8.0 : 9.0);
    float disc = smoothstep(0.015, 0.05, discJoint) * (1.0 - offHeart);
    float stonesM = max(paving, disc);
    // sand lies over the stones in tongues
    float buried = smoothstep(0.50, 0.66, vnoise(p * 0.55 + 12.0) * 0.6 + n2 * 0.4 + smoothstep(0.7, 1.35, abs(rf.x)) * 0.10 * offHeart - (1.0 - offHeart) * 0.10);
    float laid = stonesM * (1.0 - buried);
    road = max(1.0 - smoothstep(1.2, 1.4, abs(rf.x)), 1.0 - offHeart) * inside;
    sand *= mix(1.0, mix(0.87, 1.10, ripple), rippleAmt * (1.0 - road * 0.45));
    detailRelief += ripple * 0.10 * rippleAmt;
    albedo = sand;
    vec3 stoneC = mix(vec3(0.330, 0.246, 0.160), vec3(0.440, 0.340, 0.232), slabH * 0.7 + n2 * 0.3);
    stoneC = mix(stoneC, vec3(0.392, 0.300, 0.200), 1.0 - offHeart);
    stoneC = mix(stoneC, vec3(0.460, 0.225, 0.105), rays * 0.62);
    float under = max(1.0 - smoothstep(1.32, 1.36, abs(rf.x)), 1.0 - offHeart) * (1.0 - stonesM) * (1.0 - buried);
    albedo = mix(albedo, vec3(0.180, 0.112, 0.056), under * 0.75 * inside);
    albedo = mix(albedo, stoneC, laid * 0.92 * inside);
    detailRelief += laid * 0.12;
    // Sun-bleached pebbles, paler than the sand (dark ones read as holes from the camera height)
    vec3 pebble = scatter(p, 1.7, 0.12 * detailAmt + 0.04, 0.05, 0.12);
    vec3 pebbleCol = mix(vec3(0.46, 0.38, 0.27), vec3(0.62, 0.56, 0.45), pebble.z);
    albedo = mix(albedo, pebbleCol, pebble.x * 0.75);
    detailRelief += pebble.y * 0.12;
    float sandPrint = wakeTrack * inside;
    float sandRim = exp(-sq((wakeTrack - 0.26) * 8.5)) * step(0.04, wakeTrack) * inside;
    albedo *= 1.0 - sandPrint * 0.34;
    albedo += vec3(0.14, 0.10, 0.048) * sandRim * 0.44;
    float sunMica = 0.0;
    vec2 mcUv = p * 6.4;
    float mcH = hash21(floor(mcUv));
    if (mcH > 0.946) {
      vec2 mcF = fract(mcUv) - 0.5;
      float mcR = max(0.0, 1.0 - dot(mcF, mcF) * 15.0);
      sunMica = mcR * mcR * (0.45 + 0.55 * sin(uTime * 2.8 + p.x * 4.3 + p.y * 3.7));
    }
    emissive += uFloorTrim * (sunMica * (0.11 + 0.08 * borderRich) + wakeGlow * 0.10) * inside;
    specBoost = mix(0.05, 0.18, sunMica + laid * 0.25) * inside;

    if (outMask > 0.001) {
      float duneWave = sin(p.y * 0.48 + p.x * 0.20 + fbm(p * 0.10) * 3.2) * 0.5 + 0.5;
      float duneCrest = pow(duneWave, 1.75);
      float duneRidge = exp(-sq((duneWave - 0.88) * 9.0));
      vec3 sandShadow = vec3(0.215, 0.146, 0.086);
      vec3 sandGold = vec3(0.405, 0.300, 0.192);
      vec3 extCol = mix(sandShadow, sandGold, duneCrest);
      extCol += vec3(0.08, 0.06, 0.025) * duneRidge;
      albedo = mix(albedo, extCol, outMask);
      specBoost = mix(specBoost, 0.07, outMask);
      extScale = 0.94;
    }`;

  const styleBody =
    fixedStyle != null
      ? `{ ${s5 ? block5 : s2 ? block2 : s3 ? block3 : s4 ? block4 : s6 ? block6 : block1} }`
      : `if (style == 5) { ${block5} } else if (style == 2) { ${block2} } else if (style == 3) { ${block3} } else if (style == 4) { ${block4} } else if (style == 6) { ${block6} } else { ${block1} }`;

  const fs = `${HEADER}
${COMMON_UNIFORMS}
${FOG_FN}
${SHADOW_FN}
${CLOUD_FN}
${POINT_LIGHT_FN}
uniform sampler2D uTerrainAtlas;
uniform sampler2D uOcclusion;
uniform sampler2D uWakeMap;
uniform vec2 uHalf;
uniform vec3 uFloorBase;
uniform vec3 uFloorTrim;
uniform vec3 uFloorAccent;
uniform float uPulse;
uniform float uStyle;
uniform float uFloorDark;
uniform float uBreeze;

in vec3 vWorldPos;
in vec3 vWorldNorm;
out vec4 fragColor;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x),
    f.y
  );
}
float fbm(vec2 p) {
  return vnoise(p) * 0.55 + vnoise(p * 2.13 + 7.1) * 0.30 + vnoise(p * 4.41 - 3.7) * 0.15;
}
// Ember Hill basalt: the hexagonal columns lava leaves behind when it cools.
// x: distance to the nearest joint in metres, y/z: two random values of the column.
vec3 hexCols(vec2 p, float size) {
  vec2 q = p / size;
  const vec2 s = vec2(1.0, 1.7320508);
  vec4 c = floor(vec4(q, q - vec2(0.5, 1.0)) / s.xyxy) + 0.5;
  vec4 h = vec4(q - c.xy * s, q - (c.zw + 0.5) * s);
  vec4 hc = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 0.5);
  vec2 a = abs(hc.xy);
  float d = 0.5 - max(dot(a, s * 0.5), a.x);
  return vec3(d * size, hash21(hc.zw + 3.1), hash21(hc.zw + 7.7));
}
// Star Hall star-chart: ring courses around the centre, each cut into wedge stones about 'arc' long.
vec3 chartStones(vec2 p, float ringW, float arc) {
  float r = length(p);
  float ring = floor(r / ringW);
  float n = max(6.0, floor(6.2832 * (ring + 0.5) * ringW / arc));
  float a = fract(atan(p.y, p.x) / 6.2832 + 0.5 + hash21(vec2(ring, 4.4)));
  float seg = ring < 1.0 ? 0.0 : floor(a * n); // the heart is one round stone
  float er = min(fract(r / ringW), 1.0 - fract(r / ringW)) * ringW;
  float ea = min(fract(a * n), 1.0 - fract(a * n)) * 6.2832 * max(r, 0.3) / n;
  float e = ring < 1.0 ? (1.0 - fract(r / ringW)) * ringW : min(er, ea);
  vec2 id = vec2(seg, ring);
  return vec3(e, hash21(id + 3.1), hash21(id + 7.7));
}
// The Lantern Road runs through every land from gate to gate and crosses in the middle. x: signed distance to the
// nearer road's centre line, y: distance along it. 'wob' lets it wander, always straight again at the gates;
// 'west' shifts the west gate.
vec2 roadFrame(vec2 p, float wob, float west) {
  float ax = p.x + wob * smoothstep(0.0, 6.0, uHalf.y - abs(p.y));
  float az = p.y - west + wob * smoothstep(0.0, 6.0, uHalf.x - abs(p.x));
  return abs(ax) < abs(az) ? vec2(ax, p.y) : vec2(az, p.x + 31.0);
}
// A drawn line of half width w with soft edges
float inlay(float d, float w) {
  float aa = fwidth(d) + 0.008;
  return 1.0 - smoothstep(w, w + aa, abs(d));
}
// Small scattered things (pebbles, chips, leaves): one at most per cell, about 'density' of the cells.
// x: coverage 0..1, y: dome height for the relief, z: a random value of the piece.
vec3 scatter(vec2 p, float cellSize, float density, float minR, float maxR) {
  vec2 q = p / cellSize;
  vec2 id = floor(q);
  float h = hash21(id + 11.7);
  if (h > density) return vec3(0.0);
  vec2 c = vec2(hash21(id + 1.3), hash21(id + 4.9)) * 0.6 + 0.2;
  float r = mix(minR, maxR, hash21(id + 8.2)) / cellSize;
  float a = hash21(id + 2.2) * 6.2832;
  vec2 d = fract(q) - c;
  d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d;
  d.y *= 1.55;
  float dist = length(d) / r;
  float aa = fwidth(dist) + 0.04;
  return vec3(1.0 - smoothstep(1.0 - aa, 1.0, dist), max(0.0, 1.0 - dist * dist), hash21(id + 9.4));
}
${
  needCrack
    ? `float crackNet(vec2 p, vec2 warpVec) {
  vec2 q = p + warpVec;
  vec2 i = floor(q), f = fract(q);
  float d1 = 8.0, d2 = 8.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(hash21(i + g), hash21(i + g + vec2(17.3, 31.7)));
      vec2 r = g + (0.16 + 0.68 * o) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; }
      else if (d < d2) { d2 = d; }
    }
  }
  return sqrt(d2) - sqrt(d1);
}`
    : ""
}

// mean brightness of each tile of the terrain atlas (public/textures/terrain-atlas.webp), linear
const float TILE_LUM[6] = float[6](0.119, 0.193, 0.032, 0.012, 0.012, 0.146);
vec3 sampleTerrainTile(vec2 uv, int tileIdx) {
  float col = float(tileIdx % 3);
  float row = float(tileIdx / 3);
  vec2 scale = vec2(0.875) / vec2(3.0, 2.0);
  vec2 cell = (vec2(col, row) + (vec2(0.0625) + fract(uv) * 0.875)) / vec2(3.0, 2.0);
  vec3 c = max(textureGrad(uTerrainAtlas, cell, dFdx(uv) * scale, dFdy(uv) * scale).rgb, vec3(0.0));
  return c * (c * (c * 0.305306 + 0.682171) + 0.012523);
}

void main() {
  vec2 p = vWorldPos.xz;
  vec2 edgeDist = uHalf - abs(p);
  float edgeMin = min(edgeDist.x, edgeDist.y);
  float inside = smoothstep(-0.12, 0.14, edgeMin);
  float outMask = 1.0 - inside;
  float outDist = max(0.0, -edgeMin);
  vec2 rel = abs(p) / max(uHalf, vec2(1.0));
  float rNorm = max(rel.x, rel.y);
  float centerCalm = (1.0 - smoothstep(0.58, 0.84, rNorm)) * inside;
  float borderRich = (1.0 - smoothstep(0.45, 2.8, edgeMin)) * inside;
  float detailAmt = mix(1.0, 0.54, centerCalm);
  float emissiveCalm = mix(1.0, 0.48, centerCalm);
  vec2 occUv = (p + uHalf) / max(uHalf * 2.0, vec2(1.0));
  float occ = mix(0.86, texture(uOcclusion, clamp(occUv, 0.0, 1.0)).r, inside);
  vec2 wakeUv = (p + uWakeHalf) / max(uWakeHalf * 2.0, vec2(1.0));
  vec4 wake = (inside > 0.0 && uWakeEnabled > 0.5) ? texture(uWakeMap, clamp(wakeUv, 0.0, 1.0)) * (uWakeStrength * inside) : vec4(0.0);
  float wakeTrack = clamp(wake.r, 0.0, 1.0);
  float wakeRip = clamp(wake.g, 0.0, 1.0);
  float wakeGlow = clamp(wake.a, 0.0, 1.0);
  float ripWave = sin(wakeRip * 20.0 - uTime * 9.5) * wakeRip;

  int style = ${fixedStyle != null ? `${fixedStyle}` : "int(uStyle + 0.5)"};
  // Map biome style to terrain atlas tile (0=blossomMeadow, 1=snowRidge, 2=mossBog, 3=starHall, 4=emberHill, 5=sunDunes)
  int tile = (style == 5) ? 0 : (style == 2) ? 1 : (style == 3) ? 2 : (style == 4) ? 3 : (style == 6) ? 4 : 5;

  vec3 brush = uFloorBase;
  if (uTerrainReady > 0.5) {
    vec3 t1 = sampleTerrainTile(p * 0.095, tile);
    vec3 t2 = sampleTerrainTile(p * 0.038 + vec2(0.37, 0.61), tile);
    brush = mix(t1, t2, mix(0.42, 0.62, centerCalm));
  }
  vec3 albedo = mix(uFloorBase, brush, mix(0.76, 0.56, centerCalm));
  vec3 emissive = vec3(0.0);
  vec3 extEmissive = vec3(0.0);
  float specBoost = 0.05;
  float extScale = 0.82;
  float skyShadow = 1.0;
  // Exterior water/lava/ice coverage: liquid surfaces stay flat instead of inheriting the ground texture's relief
  float liquid = 0.0;

  float n1 = fbm(p * 0.16);
  float n2 = fbm(p * 0.42 + vec2(3.2, -1.9));
  // Height added by laid stones, pebbles and other ground detail (feeds the relief normal below)
  float detailRelief = 0.0;
  // Where the Lantern Road lies (each land paves it in its own way)
  float road = 0.0;

  ${styleBody}
  // The ground's own texture at arm's length: the wide tiles above are stretched over ten metres and look soft on a
  // sharp screen, so a tight layer of the same painting brings the grain back wherever the ground is solid.
  if (uTerrainReady > 0.5) {
    vec3 grain = sampleTerrainTile(vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6) * 0.36, tile);
    float grainK = dot(grain, vec3(0.299, 0.587, 0.114)) / TILE_LUM[tile];
    // laid stone (tiles 2, 3 and 4) already has its own joints, so it takes less
    float grainAmt = mix(0.55, 0.4, centerCalm) * (1.0 - liquid) * (tile >= 2 && tile <= 4 ? 0.55 : 1.0);
    albedo *= mix(1.0, clamp(grainK, 0.55, 1.6), grainAmt);
    detailRelief += (grainK - 1.0) * 0.03 * grainAmt;
  }
  // Shared moving cloud / canopy / starlight shading, the same pattern that falls on props and characters
  skyShadow *= cloudLight(vWorldPos);

  // Calm interior emissives & specular glare (~50% softer in central combat space) while keeping perimeter & exterior rich
  emissive = emissive * emissiveCalm + extEmissive;
  specBoost *= mix(1.0, 0.52, centerCalm);

  // Handcrafted perimeter border framing & subtle wall-base contact shadow right outside the parapet
  albedo *= mix(1.0, 0.84, borderRich * 0.48);
  float wallApron = exp(-sq((outDist - 0.75) * 1.4)) * outMask;
  albedo *= 1.0 - wallApron * 0.26;
  float border = (1.0 - smoothstep(0.0, 0.34, abs(edgeMin))) * step(-0.2, edgeMin);
  // Thin inner wall trim: a hint of the biome trim colour, not a neon tube (was 0.34).
  emissive += uFloorTrim * border * (1.0 - road) * (style == 5 ? 0.0 : style == 3 ? 0.09 : 0.2);
  // Wave pulse sweep ring
  if (uPulse > 0.005) {
    float waveR = (1.0 - uPulse) * max(uHalf.x, uHalf.y) * 1.35;
    float ring = exp(-sq((length(p) - waveR) * 0.85)) * uPulse;
    emissive += uFloorAccent * ring * 0.82 * inside;
  }

  // Exterior ground maintains natural storybook brightness (except Core's cosmic void)
  albedo *= mix(extScale, 1.0, inside);
  // Apply baked ground-contact ambient occlusion
  albedo *= mix(0.32, 1.0, occ);

  // World-space derivative relief normal from Poly Haven terrain luminance, organic micro-relief, and wake ripples
  float orgRelief = (style == 5 || style == 4) ? (n2 * 0.06) : (n2 * 0.16);
  float reliefH =
    dot(brush, vec3(0.299, 0.587, 0.114)) * 0.92 +
    orgRelief +
    detailRelief * inside -
    wakeTrack * 0.11 * inside +
    ripWave * 0.045 * inside;
  vec3 dPosX = dFdx(vWorldPos);
  vec3 dPosY = dFdy(vWorldPos);
  float dHx = dFdx(reliefH);
  float dHy = dFdy(reliefH);
  float det = dPosX.x * dPosY.z - dPosX.z * dPosY.x;
  vec2 gradH = abs(det) > 1e-6
    ? vec2(dHx * dPosY.z - dHy * dPosX.z, dPosX.x * dHy - dPosY.x * dHx) / det
    : vec2(0.0);
  float reliefAmp = mix(0.68, 0.36, centerCalm) * (1.0 - outMask * 0.45) * (1.0 - liquid * outMask * 0.88);
  vec2 slope = clamp(gradH * reliefAmp, vec2(-0.36), vec2(0.36));
  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  vec3 V = normalize(uCamPos - vWorldPos);
  // Keep PCF shadow lookup on the geometric floor plane normal to avoid bias speckles
  float shadow = sampleShadow(vWorldPos, vec3(0.0, 1.0, 0.0));
  float darkScale = 1.0 - uFloorDark * 0.40;
  float reliefShade = mix(0.86, 1.14, clamp(dot(N, uSunDir) * 1.06, 0.0, 1.0));
  vec3 key = mix(uShadowTint * 0.50, uSunColor * uSunIntensity * 0.62 * reliefShade * skyShadow, mix(0.22, 1.0, shadow)) * darkScale;
  vec3 hemi = uHemiSky * uHemiIntensity * 0.32 * darkScale;
  vec3 H = normalize(uSunDir + V);
  // Liquids get a tight sun glint; a broad sun-coloured sheen made the water read as pale mud
  float spec = pow(max(dot(N, H), 0.0), mix(34.0, 160.0, liquid * outMask)) * specBoost * 0.52 * shadow * skyShadow * darkScale;

  vec3 lit = albedo * (key + hemi) + uSunColor * spec;
  // The lantern warms lit ground fully but only partly fills sun shadows, so shadows stay readable at the player's feet.
  lit += evalPointLights(vWorldPos, N, albedo * 1.15, mix(0.38, 1.0, shadow));
  lit += emissive * (0.55 + 0.45 * darkScale);
  lit = applyFog(lit, vWorldPos);
  fragColor = vec4(lit, 1.0);
}`;
  return { vs, fs };
}

// 4. Unlit / Emissive / Additive / VFX Sprite Shader (glow parts, beams, rings, sparks, shadows)
