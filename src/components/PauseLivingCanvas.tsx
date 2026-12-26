import { useEffect, useRef } from 'react';

export interface LivingPauseStateRef {
  /** Per-car illumination level (0 = dark off, 1 = normal warm, >1 = bright surge): [Car1, Car2, Car3, Car4, Car5Headlamp, Car4Lantern] */
  carLights: [number, number, number, number, number, number];
  /** Normalized cursor position in stage coordinates (0..1, 0..1) */
  pointerX: number;
  pointerY: number;
  /** Under-train creature red eye flare intensity (0..1) */
  creatureFlare: number;
  /** Under-train creature hover presence (0..1) */
  creatureHover: number;
  /** Shadow Jinn click shockwave age in seconds (0..2.2, <0 inactive) */
  jinnPulseTime: number;
  /** Shadow Jinn hover intensity (0..1) */
  jinnHover: number;
  /** Lunar lightning flash intensity (0..1) */
  lightningFlash: number;
  /** Cold lunar tint blend (0..1) */
  moonChill: number;
  /** Locomotive steam burst intensity (0..1) */
  steamBurst: number;
}

interface PauseLivingCanvasProps {
  imageUrl: string;
  stateRef: React.MutableRefObject<LivingPauseStateRef>;
  reduceMotion: boolean;
  weatherMode: 'rain' | 'snow';
}

const VERT_SRC = `#version 300 es
precision highp float;
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  vUv.y = 1.0 - vUv.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const FRAG_SRC = `#version 300 es
precision highp float;

in vec2 vUv;
out vec4 outColor;

uniform sampler2D uTex;
uniform float uTime;
uniform float uMotion;
uniform vec2 uPointer;
uniform float uCarLights[6];
uniform float uCreatureFlare;
uniform float uCreatureHover;
uniform float uJinnPulse;
uniform float uJinnHover;
uniform float uLightning;
uniform float uMoonChill;
uniform float uSteamBurst;
uniform float uWeatherSnow;

float hash21(vec2 p) {
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p = rot * p * 2.05 + vec2(13.1, 7.4);
    a *= 0.5;
  }
  return v;
}

float rectMask(vec2 uv, vec2 mn, vec2 mx, float feather) {
  vec2 s = smoothstep(mn - feather, mn + feather, uv) *
           (1.0 - smoothstep(mx - feather, mx + feather, uv));
  return s.x * s.y;
}

float ellipseMask(vec2 uv, vec2 center, vec2 radii, float feather) {
  vec2 d = (uv - center) / radii;
  float dist = length(d);
  return 1.0 - smoothstep(1.0 - feather, 1.0 + feather, dist);
}

void main() {
  float t = uTime * uMotion;

  // Subtle camera breathing + cursor parallax (zoomed slightly inward by 1.5% so UV edges never reveal seams)
  vec2 par = (uPointer - 0.5) * 0.0085 * uMotion;
  float breathe = 1.0 - 0.016 - sin(t * 0.42) * 0.004;
  vec2 baseUv = (vUv - 0.5) * breathe + 0.5 + par * (0.45 + vUv.y * 0.55);

  // =========================================================================
  // 1. TRAIN HULL EXCLUSION MASK (keeps solid steel/wood cars crisp while trees sway behind them)
  // =========================================================================
  float trainMask = 0.0;
  trainMask = max(trainMask, rectMask(baseUv, vec2(0.095, 0.315), vec2(0.145, 0.465), 0.014)); // Car 5 Loco
  trainMask = max(trainMask, rectMask(baseUv, vec2(0.125, 0.340), vec2(0.205, 0.530), 0.014)); // Car 1
  trainMask = max(trainMask, rectMask(baseUv, vec2(0.195, 0.365), vec2(0.342, 0.598), 0.015)); // Car 2
  trainMask = max(trainMask, rectMask(baseUv, vec2(0.326, 0.405), vec2(0.525, 0.700), 0.015)); // Car 3 Boiler
  trainMask = max(trainMask, rectMask(baseUv, vec2(0.500, 0.445), vec2(0.938, 0.865), 0.016)); // Car 4 Sleeper

  // =========================================================================
  // 2. FLOATING & WRITHING SHADOW JINN ENTITY (above Car 3)
  // =========================================================================
  float jinnHeadBody = ellipseMask(baseUv, vec2(0.472, 0.352), vec2(0.072, 0.115), 0.42);
  float jinnTail = ellipseMask(baseUv, vec2(0.555, 0.325), vec2(0.105, 0.088), 0.48);
  float jinnZone = clamp(max(jinnHeadBody, jinnTail) * (1.0 - trainMask * 0.88), 0.0, 1.0);

  // Smooth levitation bob + horizontal hovering + trailing tendril wave
  float hoverBoost = 1.0 + uJinnHover * 0.55;
  float jinnBobY = sin(t * 1.45) * 0.0105 * hoverBoost + sin(t * 2.75) * 0.0028;
  float jinnDriftX = cos(t * 0.92) * 0.0052 * hoverBoost;
  float tailPhase = smoothstep(0.45, 0.61, baseUv.x);
  float tendrilWaveY = sin(t * 2.9 - baseUv.x * 28.0 + baseUv.y * 9.0) * 0.0095 * tailPhase * hoverBoost;
  float tendrilWaveX = cos(t * 2.1 - baseUv.x * 20.0) * 0.0045 * tailPhase;

  // Radial distortion ripple when clicked
  vec2 jinnCenter = vec2(0.470, 0.340);
  vec2 jinnDelta = baseUv - jinnCenter;
  float jinnDist = length(jinnDelta * vec2(1.0, 0.5625));
  float pulseWave = 0.0;
  if (uJinnPulse >= 0.0 && uJinnPulse < 2.2) {
    float radius = uJinnPulse * 0.22;
    float ring = exp(-pow((jinnDist - radius) * 24.0, 2.0));
    float fade = 1.0 - smoothstep(0.0, 2.2, uJinnPulse);
    pulseWave = ring * fade;
  }

  vec2 uv = baseUv;
  uv.x -= (jinnDriftX + tendrilWaveX) * jinnZone * uMotion;
  uv.y += (jinnBobY + tendrilWaveY) * jinnZone * uMotion;
  if (pulseWave > 0.001) {
    uv -= normalize(jinnDelta + vec2(0.0001)) * pulseWave * 0.016 * uMotion;
  }

  // =========================================================================
  // 3. NATURAL PINE FOREST WIND SWAY (left treeline, right tall spruces, foreground left pines)
  // =========================================================================
  float windGust = 0.65 + 0.35 * sin(t * 0.55) + 0.22 * sin(t * 1.37 + 1.4);

  // Background left pine treeline
  float leftTrees = rectMask(baseUv, vec2(0.0, 0.07), vec2(0.32, 0.42), 0.05) * (1.0 - trainMask);
  // Foreground tall pine on far left edge + lower-left sapling
  float fgLeftPine = rectMask(baseUv, vec2(0.0, 0.36), vec2(0.115, 0.94), 0.035) * (1.0 - trainMask);
  float fgSapling = ellipseMask(baseUv, vec2(0.125, 0.85), vec2(0.075, 0.17), 0.38);
  // Tall dark spruces on right side behind Cars 3 & 4
  float rightTrees = rectMask(baseUv, vec2(0.57, 0.0), vec2(1.0, 0.57), 0.055) * (1.0 - trainMask);
  float rightEdgeTrees = rectMask(baseUv, vec2(0.89, 0.42), vec2(1.0, 0.86), 0.04) * (1.0 - trainMask);

  // Exclude moon disk from sky/treeline sway so the full moon stays perfectly round
  float moonKeep = 1.0 - ellipseMask(baseUv, vec2(0.344, 0.132), vec2(0.065, 0.115), 0.35);
  float treeMask = clamp((leftTrees + rightTrees + rightEdgeTrees) * moonKeep + fgLeftPine + fgSapling, 0.0, 1.0);
  treeMask *= (1.0 - jinnZone * 0.92);

  // Weight sway stronger near treetops and lighter near bases
  float heightBend = clamp(1.0 - baseUv.y * 1.15, 0.25, 1.0);
  float fgBend = clamp(1.0 - (baseUv.y - 0.35) * 1.1, 0.15, 1.0);
  float swayAmt = mix(heightBend, fgBend, clamp(fgLeftPine + fgSapling, 0.0, 1.0));

  float treeSwayX = (
    sin(t * 1.25 + baseUv.x * 11.0 + baseUv.y * 4.5) * 0.0046 +
    sin(t * 2.45 + baseUv.x * 23.0 - baseUv.y * 8.0) * 0.0018
  ) * windGust * swayAmt;
  float treeSwayY = cos(t * 1.65 + baseUv.x * 14.0) * 0.0012 * windGust * swayAmt;

  // Extra gentle wind push near cursor when hovering the forest
  float cursorWind = exp(-distance(baseUv, uPointer) * 9.0) * 0.0038 * sin(t * 3.8);
  uv.x += (treeSwayX + cursorWind) * treeMask * uMotion;
  uv.y += treeSwayY * treeMask * uMotion;

  // =========================================================================
  // 4. UNDER-TRAIN CREATURE SUBTLE BREATHING / CREEPING SHIFT
  // =========================================================================
  float creatureZone = ellipseMask(baseUv, vec2(0.646, 0.778), vec2(0.058, 0.064), 0.42);
  float creatureShiftY = sin(t * 2.2) * 0.0022 * (1.0 + uCreatureHover * 0.9 + uCreatureFlare * 1.5);
  float creatureShiftX = cos(t * 1.35) * 0.0015 * (1.0 + uCreatureFlare * 2.0);
  uv += vec2(creatureShiftX, creatureShiftY) * creatureZone * uMotion;

  // =========================================================================
  // 4.5. MOVING-TRAIN RAIL-JOINT SUSPENSION VIBRATION & CARRIAGE MOTION
  // =========================================================================
  float railClack = pow(max(0.0, sin(t * 7.6)), 6.0) + pow(max(0.0, sin(t * 7.6 + 1.18)), 6.0) * 0.72;
  float trainBounceY = (sin(t * 5.2 + baseUv.x * 6.5) * 0.00055 + railClack * 0.00095) * trainMask * uMotion;
  float trainRockX = cos(t * 2.8) * 0.0005 * trainMask * uMotion;
  uv.y += trainBounceY;
  uv.x += trainRockX;

  vec3 col = texture(uTex, clamp(uv, 0.001, 0.999)).rgb;

  // Moving-train passing moonlit pine-canopy shadow bands sweeping swiftly across the train
  float travelWave = baseUv.x * 15.5 - baseUv.y * 5.2 - t * 3.85;
  float canopyLight =
    0.52 +
    0.30 * sin(travelWave) +
    0.18 * sin(travelWave * 2.35 + 1.4);
  float roofHullBand = smoothstep(0.31, 0.44, baseUv.y) * (1.0 - smoothstep(0.75, 0.87, baseUv.y));
  col *= mix(1.0, 0.84 + canopyLight * 0.25, trainMask * roofHullBand * uMotion);

  // Subtle rushing track ballast & wet-rail moonlight streaks gliding backward
  float railRegion = smoothstep(0.49, 0.88, baseUv.y) * (1.0 - trainMask);
  float trackStreak = smoothstep(0.58, 0.90, fbm(vec2(baseUv.x * 8.5 - t * 2.65, baseUv.y * 15.0 - t * 1.15)));
  vec3 streakTint = mix(vec3(0.46, 0.58, 0.74), vec3(0.72, 0.84, 0.96), uWeatherSnow);
  col += streakTint * trackStreak * railRegion * (0.085 + 0.03 * uWeatherSnow) * uMotion;

  // =========================================================================
  // 5. DYNAMIC TRAIN LIGHTS GOING ON & OFF (REAL INCANDESCENT ATTENUATION & SURGE)
  // =========================================================================
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  float warm = clamp((col.r - col.b) * 2.35 + (col.g - col.b) * 0.55, 0.0, 1.0);
  float warmLightMask = smoothstep(0.14, 0.44, warm) * smoothstep(0.16, 0.48, lum);

  // Individual carriage light zones
  float car1Win = rectMask(baseUv, vec2(0.128, 0.370), vec2(0.198, 0.478), 0.010);
  float car2Win = rectMask(baseUv, vec2(0.204, 0.402), vec2(0.326, 0.540), 0.012);
  float car3Win = max(
    rectMask(baseUv, vec2(0.342, 0.445), vec2(0.368, 0.505), 0.010),
    max(
      rectMask(baseUv, vec2(0.425, 0.562), vec2(0.456, 0.625), 0.012), // furnace grate
      rectMask(baseUv, vec2(0.500, 0.500), vec2(0.524, 0.595), 0.010)  // rear vestibule door
    )
  );
  float car4Win = max(
    rectMask(baseUv, vec2(0.522, 0.525), vec2(0.822, 0.708), 0.014),
    rectMask(baseUv, vec2(0.550, 0.482), vec2(0.825, 0.540), 0.010)    // clerestory transoms
  );
  float car5Headlamp = ellipseMask(baseUv, vec2(0.106, 0.442), vec2(0.032, 0.042), 0.45);
  float car4Lantern = max(
    ellipseMask(baseUv, vec2(0.903, 0.628), vec2(0.028, 0.054), 0.45),
    ellipseMask(baseUv, vec2(0.876, 0.770), vec2(0.022, 0.032), 0.45)
  );

  // Dark midnight glass replacement color when interior lights cut OFF
  vec3 offGlass = vec3(0.032, 0.052, 0.078) + vec3(0.02, 0.035, 0.05) * lum;

  // Apply Car 1..4 window light modulation
  float w1 = car1Win * warmLightMask;
  float w2 = car2Win * warmLightMask;
  float w3 = car3Win * warmLightMask;
  float w4 = car4Win * warmLightMask;
  float w5 = car5Headlamp * smoothstep(0.24, 0.65, lum);
  float w6 = car4Lantern * smoothstep(0.20, 0.62, lum);

  // Darken toward offGlass when carLights[i] < 1.0, bloom warmly when > 1.0
  col = mix(col, offGlass, w1 * clamp(1.0 - uCarLights[0], 0.0, 1.0));
  col += vec3(1.0, 0.72, 0.34) * w1 * max(0.0, uCarLights[0] - 1.0) * 0.9;

  col = mix(col, offGlass, w2 * clamp(1.0 - uCarLights[1], 0.0, 1.0));
  col += vec3(1.0, 0.74, 0.38) * w2 * max(0.0, uCarLights[1] - 1.0) * 0.9;

  col = mix(col, offGlass * 0.85, w3 * clamp(1.0 - uCarLights[2], 0.0, 1.0));
  // Subtle living furnace ember flicker in Car 3 grate
  float furnaceFlicker = 0.85 + 0.15 * sin(t * 7.5) * cos(t * 4.3);
  col += vec3(1.0, 0.46, 0.14) * w3 * (max(0.0, uCarLights[2] - 1.0) + 0.14 * furnaceFlicker * clamp(uCarLights[2], 0.0, 1.0));

  col = mix(col, offGlass, w4 * clamp(1.0 - uCarLights[3], 0.0, 1.0));
  col += vec3(1.0, 0.70, 0.34) * w4 * max(0.0, uCarLights[3] - 1.0) * 0.9;

  // Car 5 Locomotive Headlamp & subtle volumetric mist cone
  col = mix(col, offGlass * 0.9, w5 * clamp(1.0 - uCarLights[4], 0.0, 1.0));
  float locoHalo = exp(-length((baseUv - vec2(0.104, 0.442)) * vec2(1.0, 0.62)) * 22.0);
  col += vec3(1.0, 0.84, 0.56) * locoHalo * 0.24 * clamp(uCarLights[4], 0.0, 1.6);

  // Car 4 Rear Brass Lantern & subtle swaying oil-lamp warm glow
  col = mix(col, vec3(0.04, 0.055, 0.075), w6 * clamp(1.0 - uCarLights[5], 0.0, 1.0));
  float lanternSwing = sin(t * 2.4) * 0.0025 * uMotion;
  float lanternHalo = exp(-length((baseUv - vec2(0.903 + lanternSwing, 0.628)) * vec2(1.0, 0.5625)) * 24.0);
  col += vec3(1.0, 0.68, 0.26) * lanternHalo * 0.30 * clamp(uCarLights[5], 0.0, 1.6);

  // Subtle exterior window warm spill onto the dark wood framing when lights are ON
  float car4Spill = ellipseMask(baseUv, vec2(0.67, 0.61), vec2(0.18, 0.10), 0.75);
  col += vec3(0.28, 0.16, 0.05) * car4Spill * 0.12 * clamp(uCarLights[3], 0.0, 1.3);

  // =========================================================================
  // 6. SHADOW JINN GHOSTLY EYES & DARK MIST PULSE
  // =========================================================================
  vec2 jinnOffset = vec2(jinnDriftX, -jinnBobY) * uMotion;
  vec2 jEyeL = vec2(0.4565, 0.3355) + jinnOffset;
  vec2 jEyeR = vec2(0.4640, 0.3350) + jinnOffset;
  float jEyeGlow =
    exp(-length((baseUv - jEyeL) * vec2(1.0, 0.5625)) * 260.0) +
    exp(-length((baseUv - jEyeR) * vec2(1.0, 0.5625)) * 260.0);
  float jEyePulse = 0.55 + 0.45 * sin(t * 2.3 + 0.7) + uJinnHover * 0.9 + pulseWave * 2.0;
  col += vec3(0.76, 0.92, 1.0) * jEyeGlow * jEyePulse * 0.95;

  // Dark chilling mist wave expanding outward when Shadow Jinn is clicked
  if (pulseWave > 0.001) {
    col = mix(col, vec3(0.015, 0.025, 0.045), pulseWave * 0.72);
    col += vec3(0.28, 0.42, 0.56) * pulseWave * 0.18;
  }

  // =========================================================================
  // 7. UNDER-TRAIN CREATURE IRREGULAR BLINKING CRIMSON EYES & BALLAST UNDER-GLOW
  // =========================================================================
  // Irregular natural blink/stalk cycle (mostly dim/watching, occasionally flaring bright)
  float cycle = fract(uTime * 0.125);
  float autoEye = 0.22;
  if (cycle > 0.42 && cycle < 0.56) {
    autoEye = mix(0.22, 1.0, sin((cycle - 0.42) / 0.14 * 3.14159));
  } else if (cycle > 0.80 && cycle < 0.86) {
    autoEye = 0.04; // quick predatory blink shut
  } else if (cycle > 0.86 && cycle < 0.94) {
    autoEye = 0.82;
  }
  float eyePower = clamp(autoEye + uCreatureHover * 0.75 + uCreatureFlare * 1.4, 0.0, 2.2);

  vec2 cOffset = vec2(-creatureShiftX, -creatureShiftY) * uMotion;
  vec2 cEyeL = vec2(0.6418, 0.7675) + cOffset;
  vec2 cEyeR = vec2(0.6512, 0.7725) + cOffset;
  float cEyeCore =
    exp(-length((baseUv - cEyeL) * vec2(1.0, 0.5625)) * 240.0) +
    exp(-length((baseUv - cEyeR) * vec2(1.0, 0.5625)) * 240.0);
  float cEyeHalo =
    exp(-length((baseUv - cEyeL) * vec2(1.0, 0.5625)) * 68.0) +
    exp(-length((baseUv - cEyeR) * vec2(1.0, 0.5625)) * 68.0);
  // Subtle crimson spill on track gravel underneath Car 4 when flaring
  float gravelSpill = exp(-length((baseUv - vec2(0.646, 0.805)) * vec2(1.0, 0.5625)) * 16.0);

  col += vec3(1.0, 0.14, 0.14) * cEyeCore * eyePower * 1.15;
  col += vec3(0.85, 0.06, 0.08) * cEyeHalo * eyePower * 0.38;
  col += vec3(0.55, 0.04, 0.06) * gravelSpill * (uCreatureFlare * 0.55 + uCreatureHover * 0.16);

  // =========================================================================
  // 8. VOLUMETRIC DRIFTING FBM FOG, RISING LOCOMOTIVE STEAM & LUNAR LIGHTNING
  // =========================================================================
  // Layer A: High mist drifting across the pine treeline & full moon
  float fogHigh = fbm(vec2(baseUv.x * 3.4 - t * 0.045, baseUv.y * 4.2 + 1.3));
  float fogHighBand = smoothstep(0.02, 0.24, baseUv.y) * (1.0 - smoothstep(0.32, 0.56, baseUv.y));
  float highAlpha = smoothstep(0.36, 0.78, fogHigh) * fogHighBand * 0.22;

  // Layer B: Mid-valley mist weaving around the cars and trees
  float fogMid = fbm(vec2(baseUv.x * 4.8 - t * 0.078, baseUv.y * 5.6 + sin(t * 0.2) * 0.3));
  float fogMidBand = smoothstep(0.28, 0.48, baseUv.y) * (1.0 - smoothstep(0.66, 0.90, baseUv.y));
  float midAlpha = smoothstep(0.38, 0.80, fogMid) * fogMidBand * (1.0 - trainMask * 0.42) * 0.24;

  // Layer C: Thick low-lying ground mist rolling across foreground railroad tracks
  float fogLow = fbm(vec2(baseUv.x * 3.9 - t * 0.115, baseUv.y * 6.5 - t * 0.018));
  float fogLowBand = smoothstep(0.58, 0.88, baseUv.y);
  float lowAlpha = smoothstep(0.34, 0.78, fogLow) * fogLowBand * 0.30;

  // Rising & briskly trailing slipstream steam plumes from Car 5 locomotive stack & Car 3 boiler exhaust
  float steamA = fbm(vec2(baseUv.x * 11.0 - t * 1.45, baseUv.y * 12.0 + t * 0.68));
  float steamMask5 = ellipseMask(baseUv, vec2(0.156, 0.264), vec2(0.082, 0.076), 0.65);
  float steamMask3 = ellipseMask(baseUv, vec2(0.420, 0.340), vec2(0.058, 0.056), 0.65);
  float steamAlpha = smoothstep(0.30, 0.74, steamA) * (steamMask5 * (0.30 + uSteamBurst * 0.45) + steamMask3 * 0.22);

  vec3 baseFogTint = mix(vec3(0.55, 0.66, 0.76), vec3(0.70, 0.80, 0.90), uWeatherSnow);
  vec3 fogColor = mix(baseFogTint, vec3(0.42, 0.64, 0.86), uMoonChill);
  col = mix(col, fogColor, clamp(highAlpha + midAlpha + lowAlpha, 0.0, 0.52));
  col = mix(col, vec3(0.78, 0.84, 0.89), clamp(steamAlpha, 0.0, 0.56));

  // Passing cloud shimmer + cold lunar wash + car-dependent snow/rain atmosphere
  float moonHalo = exp(-length((baseUv - vec2(0.344, 0.132)) * vec2(1.0, 0.5625)) * 7.5);
  float cloudPass = 0.86 + 0.14 * fbm(vec2(baseUv.x * 5.0 - t * 0.12, baseUv.y * 5.0));
  col += vec3(0.58, 0.76, 0.94) * moonHalo * (0.10 * cloudPass + uMoonChill * 0.16 + uLightning * 0.55);

  if (uWeatherSnow > 0.5) {
    // Crisp silvery-blue winter frost moonlight grade
    vec3 snowGrade = col * vec3(0.91, 0.97, 1.09) + vec3(0.010, 0.016, 0.026);
    col = mix(col, snowGrade, 0.34);
  }
  if (uMoonChill > 0.001) {
    vec3 coldGrade = col * vec3(0.84, 0.94, 1.12);
    col = mix(col, coldGrade, uMoonChill * 0.72);
  }
  if (uLightning > 0.001) {
    // Dramatic sky & cloud illumination flash across upper horizon
    float skyFlash = (1.0 - smoothstep(0.18, 0.64, baseUv.y)) * (1.0 - trainMask * 0.7);
    col += vec3(0.68, 0.82, 0.98) * uLightning * (0.20 + skyFlash * 0.55);
  }

  // Soft cinematic edge vignette keeping center train crisp
  vec2 vigUv = (vUv - 0.5) * vec2(1.0, 0.88);
  float vig = 1.0 - dot(vigUv, vigUv) * 0.48;
  col *= clamp(vig, 0.58, 1.02);

  outColor = vec4(col, 1.0);
}
`;

function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

export function PauseLivingCanvas({
  imageUrl,
  stateRef,
  reduceMotion,
  weatherMode,
}: PauseLivingCanvasProps) {
  const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduceMotionRef = useRef(reduceMotion);
  reduceMotionRef.current = reduceMotion;
  const weatherModeRef = useRef(weatherMode);
  weatherModeRef.current = weatherMode;

  // WebGL2 Real-Time Living Scene Shader Pass
  useEffect(() => {
    const canvas = glCanvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    });

    if (!gl) {
      return;
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return;
    }

    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const vbo = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );
    const aPos = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    // 1x1 dark placeholder until image uploads
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      1,
      1,
      0,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      new Uint8Array([8, 12, 18, 255]),
    );

    let texLoaded = false;
    let disposed = false;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    img.onload = () => {
      if (disposed) return;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      texLoaded = true;
    };
    img.src = imageUrl;

    const uTex = gl.getUniformLocation(prog, 'uTex');
    const uTime = gl.getUniformLocation(prog, 'uTime');
    const uMotion = gl.getUniformLocation(prog, 'uMotion');
    const uPointer = gl.getUniformLocation(prog, 'uPointer');
    const uCarLights = gl.getUniformLocation(prog, 'uCarLights');
    const uCreatureFlare = gl.getUniformLocation(prog, 'uCreatureFlare');
    const uCreatureHover = gl.getUniformLocation(prog, 'uCreatureHover');
    const uJinnPulse = gl.getUniformLocation(prog, 'uJinnPulse');
    const uJinnHover = gl.getUniformLocation(prog, 'uJinnHover');
    const uLightning = gl.getUniformLocation(prog, 'uLightning');
    const uMoonChill = gl.getUniformLocation(prog, 'uMoonChill');
    const uSteamBurst = gl.getUniformLocation(prog, 'uSteamBurst');
    const uWeatherSnow = gl.getUniformLocation(prog, 'uWeatherSnow');

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      const w = Math.max(320, Math.round(rect.width * dpr));
      const h = Math.max(180, Math.round(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    window.addEventListener('resize', resize);

    let rafId = 0;
    const startTs = performance.now();
    const lightsArr = new Float32Array(6);

    const render = (now: number) => {
      if (disposed) return;
      if (texLoaded) {
        resize();
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.useProgram(prog);
        gl.bindVertexArray(vao);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.uniform1i(uTex, 0);

        const s = stateRef.current;
        for (let i = 0; i < 6; i++) {
          lightsArr[i] = s.carLights[i];
        }

        gl.uniform1f(uTime, (now - startTs) * 0.001);
        gl.uniform1f(uMotion, reduceMotionRef.current ? 0.0 : 1.0);
        gl.uniform2f(uPointer, s.pointerX, s.pointerY);
        gl.uniform1fv(uCarLights, lightsArr);
        gl.uniform1f(uCreatureFlare, s.creatureFlare);
        gl.uniform1f(uCreatureHover, s.creatureHover);
        gl.uniform1f(uJinnPulse, s.jinnPulseTime);
        gl.uniform1f(uJinnHover, s.jinnHover);
        gl.uniform1f(uLightning, s.lightningFlash);
        gl.uniform1f(uMoonChill, s.moonChill);
        gl.uniform1f(uSteamBurst, s.steamBurst);
        gl.uniform1f(uWeatherSnow, weatherModeRef.current === 'snow' ? 1.0 : 0.0);

        gl.drawArrays(gl.TRIANGLES, 0, 6);
      }
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      gl.deleteTexture(tex);
      gl.deleteBuffer(vbo);
      gl.deleteVertexArray(vao);
      gl.deleteProgram(prog);
    };
  }, [imageUrl, stateRef]);

  // Lightweight 2D Canvas drifting embers, mist spores & dark Jinn shadow wisps
  useEffect(() => {
    const canvas = particleCanvasRef.current;
    if (!canvas) return;
    if (reduceMotion) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1280;
    const H = 720;
    canvas.width = W;
    canvas.height = H;

    interface Mote {
      x: number;
      y: number;
      vx: number;
      vy: number;
      r: number;
      alpha: number;
      kind: 'ember' | 'mist' | 'wisp';
      phase: number;
    }

    const motes: Mote[] = [];
    // 14 warm locomotive / lantern embers
    for (let i = 0; i < 14; i++) {
      motes.push({
        x: ((i * 89) % W) + Math.random() * 40,
        y: 160 + (i % 7) * 65,
        vx: 16 + (i % 5) * 6,
        vy: -(5 + (i % 4) * 3.5),
        r: 1.5 + (i % 3) * 0.75,
        alpha: 0.42 + (i % 3) * 0.14,
        kind: 'ember',
        phase: i * 0.9,
      });
    }
    // 22 drifting night mist puffs
    for (let i = 0; i < 22; i++) {
      motes.push({
        x: (i * 63) % W,
        y: 260 + ((i * 47) % (H - 280)),
        vx: 14 + (i % 5) * 5.5,
        vy: (i % 2 === 0 ? -1 : 1) * 2.2,
        r: 28 + (i % 4) * 18,
        alpha: 0.032 + (i % 3) * 0.012,
        kind: 'mist',
        phase: i * 0.6,
      });
    }
    // 12 dark smoke wisps drifting off the Shadow Jinn above Car 3
    for (let i = 0; i < 12; i++) {
      motes.push({
        x: W * (0.45 + (i % 6) * 0.03),
        y: H * (0.29 + (i % 4) * 0.03),
        vx: 18 + (i % 4) * 7,
        vy: -3.5 + (i % 3) * 2.4,
        r: 10 + (i % 4) * 6,
        alpha: 0.22 + (i % 3) * 0.06,
        kind: 'wisp',
        phase: i * 1.1,
      });
    }

    interface PrecipParticle {
      x: number;
      y: number;
      speed: number;
      drift: number;
      size: number;
      alpha: number;
      phase: number;
      depth: number; // 0.35 (far) .. 1.0 (near)
    }

    const precip: PrecipParticle[] = [];
    for (let i = 0; i < 96; i++) {
      const depth = 0.35 + ((i * 19) % 100) / 150;
      precip.push({
        x: ((i * 97.3) % (W + 240)) - 120,
        y: (i * 53.7) % H,
        speed: 0.72 + ((i * 31) % 100) / 140,
        drift: 0.65 + ((i * 43) % 100) / 160,
        size: 1.2 + depth * 2.8,
        alpha: 0.22 + depth * 0.44,
        phase: i * 0.73,
        depth,
      });
    }

    let rafId = 0;
    let lastTs = performance.now();

    const draw = (ts: number) => {
      const dt = Math.min(0.06, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      ctx.clearRect(0, 0, W, H);

      const s = stateRef.current;
      const windMult = 1.0 + s.moonChill * 0.65 + s.lightningFlash * 1.2;
      const isSnow = weatherModeRef.current === 'snow';

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.phase += dt * 1.2;

        if (m.kind === 'wisp') {
          const boost =
            1.0 +
            s.jinnHover * 0.8 +
            (s.jinnPulseTime >= 0 && s.jinnPulseTime < 1.5 ? 1.5 : 0);
          m.x += m.vx * dt * boost * 1.25;
          m.y += (m.vy + Math.sin(m.phase * 1.7) * 9.0) * dt * boost;
          if (m.x > W * 0.74 || m.y < H * 0.16 || m.y > H * 0.48) {
            m.x = W * (0.455 + Math.random() * 0.045);
            m.y = H * (0.285 + Math.random() * 0.085);
          }
          const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
          g.addColorStop(0, `rgba(6, 10, 16, ${(m.alpha * 0.95).toFixed(3)})`);
          g.addColorStop(1, 'rgba(6, 10, 16, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        } else if (m.kind === 'ember') {
          // Brisk trailing locomotive embers streaking past the cars
          m.x += m.vx * dt * (2.2 + s.steamBurst * 1.4);
          m.y += (m.vy + Math.sin(m.phase * 2.1) * 5.0) * dt;
          if (m.x > W + 16) m.x = -12;
          if (m.y < -12) m.y = H * 0.75;
          const glow = m.alpha * (0.55 + 0.45 * Math.sin(m.phase * 3.1));
          ctx.fillStyle = `rgba(252, 196, 112, ${glow.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Brisker moving-train slipstream mist drifting backward across tracks
          m.x += m.vx * dt * windMult * 1.85;
          m.y += (m.vy + Math.sin(m.phase * 0.8) * 3.0) * dt;
          if (m.x > W + m.r * 2) m.x = -m.r * 2;
          const g = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r);
          const col =
            isSnow || s.moonChill > 0.25 ? '170, 208, 238' : '182, 204, 220';
          g.addColorStop(0, `rgba(${col}, ${m.alpha.toFixed(3)})`);
          g.addColorStop(1, `rgba(${col}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Dynamic Car-Dependent Weather: Crisp Slanted Midnight Rain OR Drifting Winter Snowfall
      if (isSnow) {
        for (let i = 0; i < precip.length; i++) {
          const p = precip[i];
          p.phase += dt * (1.2 + p.depth * 1.1);
          const vx = (58 + p.drift * 48) * p.depth * windMult + Math.sin(p.phase) * 26;
          const vy = (46 + p.speed * 64) * p.depth;
          p.x += vx * dt;
          p.y += vy * dt;

          if (p.y > H + 12) {
            p.y = -12;
            p.x = ((p.x + W * 0.37) % (W + 160)) - 80;
          }
          if (p.x > W + 40) p.x = -36;
          if (p.x < -40) p.x = W + 36;

          const flakeR = p.size * 1.05;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, flakeR * 1.6);
          grad.addColorStop(0, `rgba(232, 244, 255, ${(p.alpha * 0.95).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(195, 222, 248, ${(p.alpha * 0.45).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(195, 222, 248, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, flakeR * 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        ctx.lineCap = 'round';
        for (let i = 0; i < precip.length; i++) {
          const p = precip[i];
          const vy = (520 + p.speed * 340) * p.depth;
          const vx = (150 + p.drift * 85) * p.depth * windMult;
          p.x += vx * dt;
          p.y += vy * dt;

          if (p.y > H + 34) {
            p.y = -32 - Math.random() * 40;
            p.x = Math.random() * (W + 240) - 180;
          }
          if (p.x > W + 80) {
            p.x = -60;
          }

          const len = (14 + p.depth * 20) * (1.0 + s.lightningFlash * 0.25);
          const dx = (vx / vy) * len;
          const a = Math.min(0.68, p.alpha * (0.62 + s.lightningFlash * 0.45));
          ctx.strokeStyle = `rgba(192, 218, 242, ${a.toFixed(3)})`;
          ctx.lineWidth = 0.75 + p.depth * 0.75;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - dx, p.y - len);
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [reduceMotion, stateRef]);

  return (
    <div className="pointer-events-none absolute inset-0 h-full w-full">
      {/* Fallback static backdrop underneath in case WebGL2 initializes slowly or is unavailable */}
      <img
        src={imageUrl}
        alt="Nightline 05 five-car train curving through a moonlit pine forest"
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {/* Real-time WebGL2 Living Scene Shader Canvas */}
      <canvas
        ref={glCanvasRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
      />
      {/* Lightweight 2D Canvas Embers, Drifting Mist & Jinn Smoke Wisps */}
      <canvas
        ref={particleCanvasRef}
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
      />
    </div>
  );
}
