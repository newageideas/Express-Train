/**
 * Nightline 05 — Car 3 (Maintenance / Boiler Car)
 * Pure Deterministic State Machine (Simulation Layer)
 *
 * - Completely decoupled from rendering & audio.
 * - Zero Math.random(), zero Date.now(): every flicker, steam billow,
 *   fog drift, and dial tremor is derived from a Mulberry32 PRNG keyed
 *   directly to the simulation tick and initial seed.
 */

export type ValveId = 'V1_MAIN' | 'V2_BLEED' | 'V3_AUX';
export type ValvePosition = 'CLOSED' | 'PARTIAL' | 'OPEN';
export type PaletteMode = 'MONO' | 'AMBER' | 'PHOSPHOR';

export interface SimulationInput {
  toggleValve?: ValveId | null;
  toggleEmergencyBleed?: boolean;
  throttleDelta?: number; // -1, 0, +1 step or continuous delta
  setThrottle?: number | null; // explicit 0..1 override
  cyclePalette?: boolean;
  toggleDebug?: boolean;
  reset?: boolean;
}

export interface Car3SimState {
  seed: number;
  tick: number;
  elapsedSec: number;
  lastPrngSample: number;

  // Valve Manifold (3 interactive industrial valves)
  valves: Record<ValveId, ValvePosition>;
  valveAngleRad: Record<ValveId, number>;
  valveSurge: Record<ValveId, number>; // 0..1 pressurized turn burst

  // Mechanical levers
  throttle: number; // 0.0 .. 1.0
  emergencyBleed: boolean;
  bleedLeverPos: number; // 0.0 .. 1.0 smoothed mechanical throw
  compressorActive: boolean;

  // Four animated industrial analog dials
  boilerPressurePsi: number; // 0 .. 200 PSI (redline > 160)
  airBankBar: number; // 0 .. 12 BAR
  speedKph: number; // 0 .. 120 KPH
  lineVoltageV: number; // 0 .. 600 V

  // Instantaneous deterministic dial tremors (radians)
  dialJitter: {
    pressure: number;
    airBank: number;
    speed: number;
    voltage: number;
  };

  // Three-stage overhead steam ceiling strata (0.0 .. 1.0 + drop & scroll)
  steam: {
    stage1: number; // High ceiling vent layer (Top 15%) — V1_MAIN
    stage2: number; // Mid overhead pipe layer (15%–38%) — V2_BLEED + pressure excess
    stage3: number; // Low drop curtain layer (38%–65%) — V3_AUX / overpressure / bleed
    scroll1Px: number;
    scroll2Px: number;
    scroll3Px: number;
    drop1Px: number;
    drop2Px: number;
    drop3Px: number;
  };

  // One-sided window parallax & volumetric fog accumulators (in virtual px)
  parallax: {
    farPx: number; // 0.15x train speed
    midPx: number; // 0.45x train speed
    nearPx: number; // 1.00x train speed
    fogPx: number; // volumetric fog drift
    nearOcclusion: number; // 0..1 darkening pulse when foreground pole/trunk sweeps past
  };

  // Lighting, horror brownout & overpressure telemetry
  lampIntensity: number; // 0.0 .. 1.0 overhead cage lamp stability
  dialBacklight: number; // 0.0 .. 1.0 dimmed by Stage 3 steam & brownouts
  bayerBias: number; // -0.40 .. +0.10 global 4x4 Bayer threshold shift
  overpressureActive: boolean; // boilerPressurePsi >= 160
  ventLockWarning: boolean; // critical pressure >= 182
  warningStrobeOn: boolean; // rhythmic 1-bit warning strobe
  railClackPhase: number; // 0..1 rail joint cycle
  railClackCount: number; // increments on every rail joint clack
  valveClackCount: number; // increments on every valve/lever turn
  warningTickCount: number; // increments on warning strobe rising edge

  // UI/Visual flags held in deterministic state
  palette: PaletteMode;
  showDebug: boolean;
}

export const VIRTUAL_WIDTH = 480;
export const VIRTUAL_HEIGHT = 270;
export const FIXED_SIM_DT = 1 / 60;
export const DEFAULT_SIM_SEED = 0x5091c305;

/**
 * Pure Mulberry32 deterministic PRNG.
 * Given identical (seed, tick, salt), always yields the exact same float in [0, 1).
 */
export function mulberry32At(seed: number, tick: number, salt = 0): number {
  let a = (seed ^ Math.imul(tick + 1, 0x9e3779b1) ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0;
  a = (a + 0x6d2b79f5) >>> 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function nextValvePosition(pos: ValvePosition): ValvePosition {
  if (pos === 'CLOSED') return 'PARTIAL';
  if (pos === 'PARTIAL') return 'OPEN';
  return 'CLOSED';
}

export function valveNumericFactor(pos: ValvePosition): number {
  if (pos === 'OPEN') return 1.0;
  if (pos === 'PARTIAL') return 0.5;
  return 0.0;
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function createInitialCar3State(seed = DEFAULT_SIM_SEED): Car3SimState {
  return {
    seed,
    tick: 0,
    elapsedSec: 0,
    lastPrngSample: mulberry32At(seed, 0, 0),

    valves: {
      V1_MAIN: 'PARTIAL',
      V2_BLEED: 'CLOSED',
      V3_AUX: 'CLOSED',
    },
    valveAngleRad: {
      V1_MAIN: (Math.PI * 2) / 3,
      V2_BLEED: 0,
      V3_AUX: 0,
    },
    valveSurge: {
      V1_MAIN: 0,
      V2_BLEED: 0,
      V3_AUX: 0,
    },

    throttle: 0.64,
    emergencyBleed: false,
    bleedLeverPos: 0,
    compressorActive: false,

    boilerPressurePsi: 118,
    airBankBar: 8.6,
    speedKph: 74,
    lineVoltageV: 538,

    dialJitter: {
      pressure: 0,
      airBank: 0,
      speed: 0,
      voltage: 0,
    },

    steam: {
      stage1: 0.38,
      stage2: 0.16,
      stage3: 0.05,
      scroll1Px: 0,
      scroll2Px: 0,
      scroll3Px: 0,
      drop1Px: 18,
      drop2Px: 26,
      drop3Px: 8,
    },

    parallax: {
      farPx: 0,
      midPx: 0,
      nearPx: 0,
      fogPx: 0,
      nearOcclusion: 0,
    },

    lampIntensity: 0.92,
    dialBacklight: 0.92,
    bayerBias: 0.0,
    overpressureActive: false,
    ventLockWarning: false,
    warningStrobeOn: false,
    railClackPhase: 0,
    railClackCount: 0,
    valveClackCount: 0,
    warningTickCount: 0,

    palette: 'MONO',
    showDebug: false,
  };
}

/**
 * Pure deterministic fixed-step simulation reducer.
 */
export function stepState(
  prev: Car3SimState,
  dt: number,
  input: SimulationInput = {},
): Car3SimState {
  if (input.reset) {
    const fresh = createInitialCar3State(prev.seed);
    fresh.palette = prev.palette;
    fresh.showDebug = prev.showDebug;
    return fresh;
  }

  const tick = prev.tick + 1;
  const elapsedSec = prev.elapsedSec + dt;
  const rand = (salt: number) => mulberry32At(prev.seed, tick, salt);
  const lastPrngSample = rand(0);

  // 1. Apply discrete user inputs deterministically
  const valves: Record<ValveId, ValvePosition> = { ...prev.valves };
  const valveSurge: Record<ValveId, number> = {
    V1_MAIN: Math.max(0, prev.valveSurge.V1_MAIN - dt * 1.45),
    V2_BLEED: Math.max(0, prev.valveSurge.V2_BLEED - dt * 1.15),
    V3_AUX: Math.max(0, prev.valveSurge.V3_AUX - dt * 0.95),
  };

  let valveClackCount = prev.valveClackCount;
  let airBankBar = prev.airBankBar;

  if (input.toggleValve) {
    const vid = input.toggleValve;
    valves[vid] = nextValvePosition(valves[vid]);
    valveSurge[vid] = 1.0;
    airBankBar = Math.max(0, airBankBar - 0.65);
    valveClackCount += 1;
  }

  let emergencyBleed = prev.emergencyBleed;
  if (input.toggleEmergencyBleed) {
    emergencyBleed = !emergencyBleed;
    valveSurge.V2_BLEED = Math.max(valveSurge.V2_BLEED, 0.85);
    valveSurge.V3_AUX = 1.0;
    airBankBar = Math.max(0, airBankBar - 0.9);
    valveClackCount += 1;
  }

  let throttle = prev.throttle;
  if (typeof input.setThrottle === 'number') {
    throttle = clamp(input.setThrottle, 0, 1);
  } else if (input.throttleDelta && input.throttleDelta !== 0) {
    throttle = clamp(throttle + input.throttleDelta * 0.125, 0, 1);
    valveClackCount += 1;
  }

  let palette = prev.palette;
  if (input.cyclePalette) {
    palette = palette === 'MONO' ? 'AMBER' : palette === 'AMBER' ? 'PHOSPHOR' : 'MONO';
  }

  const showDebug = input.toggleDebug ? !prev.showDebug : prev.showDebug;

  // Smooth mechanical valve handwheel & lever angles
  const targetAngles: Record<ValveId, number> = {
    V1_MAIN: valveNumericFactor(valves.V1_MAIN) * Math.PI * 1.35,
    V2_BLEED: valveNumericFactor(valves.V2_BLEED) * Math.PI * 1.35,
    V3_AUX: valveNumericFactor(valves.V3_AUX) * Math.PI * 1.35,
  };
  const wheelLerp = Math.min(1, dt * 10.5);
  const valveAngleRad: Record<ValveId, number> = {
    V1_MAIN: prev.valveAngleRad.V1_MAIN + (targetAngles.V1_MAIN - prev.valveAngleRad.V1_MAIN) * wheelLerp,
    V2_BLEED: prev.valveAngleRad.V2_BLEED + (targetAngles.V2_BLEED - prev.valveAngleRad.V2_BLEED) * wheelLerp,
    V3_AUX: prev.valveAngleRad.V3_AUX + (targetAngles.V3_AUX - prev.valveAngleRad.V3_AUX) * wheelLerp,
  };
  const bleedTarget = emergencyBleed ? 1.0 : 0.0;
  const bleedLeverPos = prev.bleedLeverPos + (bleedTarget - prev.bleedLeverPos) * Math.min(1, dt * 9.0);

  // 2. Coupled Boiler Pressure (PSI, 0..200)
  const v1 = valveNumericFactor(valves.V1_MAIN);
  const v2 = valveNumericFactor(valves.V2_BLEED);
  const v3 = valveNumericFactor(valves.V3_AUX);

  // Firebox generates steady heat + throttle firebox draft; open valves bleed steam pressure
  const fireboxBuild = 15.5 + throttle * 11.5;
  const bleedRate =
    v1 * 10.8 +
    v2 * 13.5 +
    v3 * 9.2 +
    (emergencyBleed ? 24.0 : 0.0) +
    (prev.boilerPressurePsi / 200) * 6.5;
  const boilerPressurePsi = clamp(
    prev.boilerPressurePsi + (fireboxBuild - bleedRate) * dt,
    18,
    200,
  );

  const overpressureActive = boilerPressurePsi >= 160;
  const ventLockWarning = boilerPressurePsi >= 182;

  // 3. Air Bank (BAR, 0..12) with hysteretic mechanical compressor
  let compressorActive = prev.compressorActive;
  if (airBankBar < 6.8) compressorActive = true;
  if (airBankBar >= 10.6) compressorActive = false;

  const airDrain =
    (emergencyBleed ? 1.65 : 0) +
    (v2 > 0.5 ? 0.16 : 0) +
    (v3 > 0.5 ? 0.22 : 0) +
    0.04;
  const airRecharge = compressorActive ? 0.92 : 0;
  airBankBar = clamp(airBankBar + (airRecharge - airDrain) * dt, 0.8, 12.0);

  // 4. Three-Stage Overhead Steam Ceiling Strata (0.0 .. 1.0)
  const pressureExcess = clamp((boilerPressurePsi - 115) / 85, 0, 1);
  const overpressureRatio = clamp((boilerPressurePsi - 160) / 40, 0, 1);

  // Stage 1 (Top 15%): Driven primarily by V1_MAIN + turn surge + minor boiler seam leak
  const targetStage1 = clamp(
    0.08 + v1 * 0.72 + valveSurge.V1_MAIN * 0.34 + pressureExcess * 0.18,
    0,
    1,
  );
  // Stage 2 (15%-38%): Driven by V2_BLEED + combined pressure excess
  const targetStage2 = clamp(
    v2 * 0.68 +
      pressureExcess * 0.44 +
      valveSurge.V2_BLEED * 0.32 +
      (emergencyBleed ? 0.28 : 0),
    0,
    1,
  );
  // Stage 3 (38%-65%): Heavy drop curtain driven by V3_AUX, emergency bleed, or overpressure vent-lock
  const targetStage3 = clamp(
    v3 * 0.64 +
      (emergencyBleed ? 0.46 : 0) +
      overpressureRatio * 0.58 +
      valveSurge.V3_AUX * 0.26,
    0,
    1,
  );

  // Pressurized fast surge when rising, slower mechanical bleed-off when clearing
  const lerpSteam = (curr: number, target: number, riseRate: number, fallRate: number) =>
    curr + (target - curr) * Math.min(1, dt * (target > curr ? riseRate : fallRate));

  const stage1 = lerpSteam(prev.steam.stage1, targetStage1, 2.8, 0.85);
  const stage2 = lerpSteam(prev.steam.stage2, targetStage2, 2.1, 0.65);
  const stage3 = lerpSteam(prev.steam.stage3, targetStage3, 1.5, 0.48);

  // 5. Line Voltage (V, 0..600) — dips under heavy steam condensation, high boiler load, or compressor
  const condensationLoad = stage2 * 52 + stage3 * 128;
  const boilerLoad = overpressureRatio * 68 + (compressorActive ? 34 : 0);
  const baseVoltage = 556 - condensationLoad - boilerLoad;

  // Deterministic brownout / flicker dip pulses keyed to Mulberry32
  const brownoutTrigger = rand(11);
  const instability = clamp(
    0.05 + stage2 * 0.18 + stage3 * 0.42 + overpressureRatio * 0.35,
    0,
    0.92,
  );
  let flickerDipV = 0;
  if (brownoutTrigger < instability * 0.16) {
    flickerDipV = 55 + rand(12) * 145 * instability;
  } else if (brownoutTrigger < instability * 0.38) {
    flickerDipV = 14 + rand(13) * 42;
  }
  const targetVoltageV = clamp(baseVoltage - flickerDipV, 165, 595);
  const lineVoltageV =
    prev.lineVoltageV + (targetVoltageV - prev.lineVoltageV) * Math.min(1, dt * 14.0);

  // 6. Train Speed (KPH, 0..120) — couples to throttle, boiler pressure, line voltage, and pneumatic brake drag
  const steamDriveFactor = clamp((boilerPressurePsi - 22) / 108, 0.15, 1.18);
  const voltageTraction = clamp(lineVoltageV / 480, 0.55, 1.06);
  const brakeDrag =
    (emergencyBleed ? 36 : 0) + (airBankBar < 3.4 ? (3.4 - airBankBar) * 14 : 0);
  const targetSpeedKph = clamp(
    throttle * 112 * steamDriveFactor * voltageTraction - brakeDrag,
    0,
    120,
  );
  const speedRate = targetSpeedKph < prev.speedKph ? 1.45 : 0.72;
  const speedKph = prev.speedKph + (targetSpeedKph - prev.speedKph) * Math.min(1, dt * speedRate);

  // 7. One-Sided Tree Parallax & Volumetric Fog Pixel Scroll Accumulators
  // At 120 KPH, foreground near poles/trunks travel at ~520 virtual px/sec
  const nearVelPx = (speedKph / 120) * 520;
  const midVelPx = nearVelPx * 0.45;
  const farVelPx = nearVelPx * 0.15;
  const fogVelPx = 18 + nearVelPx * 0.24;

  const farPx = prev.parallax.farPx + farVelPx * dt;
  const midPx = prev.parallax.midPx + midVelPx * dt;
  const nearPx = prev.parallax.nearPx + nearVelPx * dt;
  const fogPx = prev.parallax.fogPx + fogVelPx * dt;

  // Check if a foreground telegraph pole / trunk occluder is slicing across the right-hand window bay
  const poleCycle = ((nearPx % 340) + 340) % 340;
  const nearOcclusion =
    poleCycle > 48 && poleCycle < 118
      ? Math.sin(((poleCycle - 48) / 70) * Math.PI) * 0.34
      : 0;

  // Steam strata horizontal scroll & vertical drop offsets
  const scroll1Px = prev.steam.scroll1Px + (42 + stage1 * 56 + speedKph * 0.22) * dt;
  const scroll2Px = prev.steam.scroll2Px + (22 + stage2 * 34 + speedKph * 0.12) * dt;
  const scroll3Px = prev.steam.scroll3Px + (11 + stage3 * 22 + speedKph * 0.06) * dt;

  const drop1Px = Math.round(stage1 * 42); // Top 0..15% (0..42px)
  const drop2Px = Math.round(stage2 * 70); // Mid 15%..38% (36..106px)
  const drop3Px = Math.round(stage3 * 92); // Low 38%..65% (86..178px)

  // 8. Lighting stability, Bayer dithering shadow bias, warning strobe & rail clacks
  const voltageNorm = clamp((lineVoltageV - 180) / 380, 0, 1);
  const lampHum = (rand(21) - 0.5) * (0.06 + (1 - voltageNorm) * 0.28);
  const lampIntensity = clamp(
    0.22 + voltageNorm * 0.78 + lampHum - nearOcclusion * 0.42,
    0.08,
    1.0,
  );
  const dialBacklight = clamp(
    lampIntensity * (1.0 - stage3 * 0.58) + (overpressureActive ? 0.08 : 0),
    0.12,
    1.0,
  );

  // Global 4x4 Bayer threshold shift deepens shadows during brownouts & heavy Stage 3 veil
  const bayerBias = clamp(
    -(1.0 - voltageNorm) * 0.26 - nearOcclusion * 0.14 - stage3 * 0.08,
    -0.42,
    0.06,
  );

  // Rhythmic 1-bit warning strobe when boilerPressurePsi >= 160
  const strobeHz = ventLockWarning ? 4.4 : 2.3;
  const warningStrobeOn = overpressureActive && Math.floor(elapsedSec * strobeHz * 2) % 2 === 0;
  const warningTickCount =
    warningStrobeOn && !prev.warningStrobeOn
      ? prev.warningTickCount + 1
      : prev.warningTickCount;

  // Rail-joint clack cycle synced to train speed (every ~18m of rail at KPH)
  const railClackFreq = speedKph > 2 ? (speedKph / 3.6) / 14.0 : 0;
  const nextRailPhase = prev.railClackPhase + railClackFreq * dt;
  const railClackCount = prev.railClackCount + Math.floor(nextRailPhase);
  const railClackPhase = nextRailPhase - Math.floor(nextRailPhase);

  // Deterministic mechanical needle jitter (radians)
  const vibBase = 0.008 + (speedKph / 120) * 0.022;
  const dialJitter = {
    pressure:
      (rand(31) - 0.5) * (vibBase + overpressureRatio * 0.11 + (boilerPressurePsi / 200) * 0.03),
    airBank:
      (rand(32) - 0.5) * (vibBase * 0.8 + (compressorActive ? 0.032 : 0) + (emergencyBleed ? 0.045 : 0)),
    speed: (rand(33) - 0.5) * (vibBase * 1.15),
    voltage: (rand(34) - 0.5) * (vibBase + (1 - voltageNorm) * 0.095),
  };

  return {
    seed: prev.seed,
    tick,
    elapsedSec,
    lastPrngSample,
    valves,
    valveAngleRad,
    valveSurge,
    throttle,
    emergencyBleed,
    bleedLeverPos,
    compressorActive,
    boilerPressurePsi,
    airBankBar,
    speedKph,
    lineVoltageV,
    dialJitter,
    steam: {
      stage1,
      stage2,
      stage3,
      scroll1Px,
      scroll2Px,
      scroll3Px,
      drop1Px,
      drop2Px,
      drop3Px,
    },
    parallax: {
      farPx,
      midPx,
      nearPx,
      fogPx,
      nearOcclusion,
    },
    lampIntensity,
    dialBacklight,
    bayerBias,
    overpressureActive,
    ventLockWarning,
    warningStrobeOn,
    railClackPhase,
    railClackCount,
    valveClackCount,
    warningTickCount,
    palette,
    showDebug,
  };
}
