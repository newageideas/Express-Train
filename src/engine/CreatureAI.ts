import {
  CAR_NODE_ORDER,
  type CabinId,
  type CarNodeId,
} from './gameReducer';

export type CreatureAIStateId =
  | 'DORMANT'
  | 'LURKING'
  | 'LISTENING'
  | 'INVESTIGATING'
  | 'SEARCHING'
  | 'STALKING'
  | 'HUNTING'
  | 'ATTACKING'
  | 'RETREATING';

export type SoundEventKind =
  | 'footstep'
  | 'sprint'
  | 'door'
  | 'valve'
  | 'machinery'
  | 'decoy'
  | 'interaction'
  | 'gramophone';

export interface SoundEvent {
  carId: CarNodeId;
  x: number;
  z: number;
  loudness: number; // 0..100
  kind: SoundEventKind;
  tick: number;
}

export interface WorldPoint {
  carId: CarNodeId;
  x: number;
  z: number;
}

export interface CreatureStepContext {
  dt: number;
  tick: number;
  playerCarId: CarNodeId;
  playerX: number;
  playerZ: number;
  playerHidden: boolean;
  playerCrouching: boolean;
  playerInStation: boolean;
  /** Bulkheads that are currently unsealed (key: "car_01->car_02" etc.) */
  unlockedCouplings: Record<string, boolean>;
  /** Car 4 sliding cabin door open states */
  car4CabinDoors: Record<CabinId, boolean>;
  /** True when Car 3 relief valves are venting opaque steam clouds */
  car3SteamOccluding: boolean;
  /** True when train is halted at finale */
  trainHalted: boolean;
  /** True when player has collected and switched ON the Car 1 flashlight */
  playerFlashlightOn?: boolean;
  /** Player forward unit look vector (world X, Z) for flashlight cone intersection */
  playerLookDirX?: number;
  playerLookDirZ?: number;
}

export interface CreatureStepEvents {
  footstepEmitted: boolean;
  footstepCarId: CarNodeId;
  footstepDistanceM: number;
  footstepCrossCar: boolean;
  stateChanged: boolean;
  prevState: CreatureAIStateId;
  nextState: CreatureAIStateId;
  doorKnockCarId: CarNodeId | null;
  distantSighting: boolean;
  playerStruck: boolean;
  /** True on the frame the player's flashlight beam blinds and destabilizes the creature */
  flashDisrupted: boolean;
  alertCue: 'none' | 'hear' | 'spot' | 'windup' | 'strike' | 'retreat';
}

export interface CreatureState {
  aiState: CreatureAIStateId;
  carId: CarNodeId;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  speed: number;
  stateTimer: number;
  hearingRadiusBase: number;
  visionRange: number;
  visionHalfFovRad: number;
  suspicion: number; // 0..1
  memoryRemaining: number; // seconds
  lastKnownPlayerPos: WorldPoint | null;
  investigationTarget: WorldPoint | null;
  searchPoints: WorldPoint[];
  searchIndex: number;
  patrolIndex: number;
  /** Progress (0..1) while physically traversing a bellows airlock between two connected cars */
  crossingToCar: CarNodeId | null;
  crossingProgress: number;
  attackWindup: number; // 0..1 while in ATTACKING
  attackCooldown: number; // seconds before next attack allowed
  strikeDealtInCurrentAttack: boolean;
  footstepAccum: number;
  doorKnockCooldown: number;
  sightingCooldown: number;
  /** Deterministic PRNG state (xorshift32) */
  rngSeed: number;
  /** Normalized proximity (0..1) derived directly from real physical distance across cars */
  derivedProximity: number;
  /** 0..1 accumulated flashlight beam exposure (at 1.0 the creature is blinded & forced to retreat) */
  flashExposure: number;
  /** Remaining seconds of flashlight recoil / stun disruption */
  flashStunTimer: number;
}

const CAR_LENGTH_M = 25.0;
const CAR_HALF_X = 11.35;
const CAR_HALF_Z = 1.48;
const ATTACK_RANGE_M = 1.52;
const ATTACK_STRIKE_RANGE_M = 1.72;
const ATTACK_WINDUP_SEC = 0.85;
const ATTACK_COOLDOWN_SEC = 7.0;
const MEMORY_DURATION_SEC = 14.0;

const PATROL_WAYPOINTS: Record<CarNodeId, [number, number][]> = {
  car_01: [
    [-8.5, 0.0],
    [-2.5, 0.25],
    [4.2, -0.15],
    [9.2, 0.0],
  ],
  car_02: [
    [-8.5, 0.2],
    [-2.0, 0.15],
    [4.6, 0.72],
    [9.4, 0.1],
  ],
  car_03: [
    [-8.4, 0.0],
    [0.0, 1.08],
    [8.4, 0.0],
    [0.0, -1.08],
  ],
  car_04: [
    [-8.2, 0.45],
    [-2.2, 1.25],
    [3.8, 1.25],
    [9.0, 1.15],
  ],
  car_05: [
    [-8.4, 0.0],
    [-1.5, 0.0],
    [5.0, 0.0],
    [8.2, 0.0],
  ],
};

function carIndex(carId: CarNodeId): number {
  return CAR_NODE_ORDER.indexOf(carId);
}

function couplingKey(a: CarNodeId, b: CarNodeId): string {
  const ia = carIndex(a);
  const ib = carIndex(b);
  return ia < ib ? `${a}->${b}` : `${b}->${a}`;
}

function nextSeed(seed: number): { seed: number; value: number } {
  let s = seed | 0;
  if (s === 0) s = 0x51f29a3b;
  s ^= s << 13;
  s ^= s >>> 17;
  s ^= s << 5;
  return { seed: s, value: ((s >>> 0) % 100000) / 100000 };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

/**
 * Computes true physical distance between two points across the 5-car coupled consist.
 * Adjacent cars sit 25m apart along the longitudinal rail axis.
 */
export function computeConsistDistance(
  carA: CarNodeId,
  xA: number,
  zA: number,
  carB: CarNodeId,
  xB: number,
  zB: number,
): number {
  const worldXA = carIndex(carA) * CAR_LENGTH_M + xA;
  const worldXB = carIndex(carB) * CAR_LENGTH_M + xB;
  return Math.hypot(worldXB - worldXA, zB - zA);
}

/**
 * Checks if the player is inside one of Car 4's sleeper cabins behind a CLOSED sliding door.
 */
function getCar4CabinForPoint(x: number, z: number): CabinId | null {
  if (z > 0.85) return null;
  if (x >= -4.1 && x < -0.6) return 'cabin_01';
  if (x >= -0.6 && x < 2.9) return 'cabin_02';
  if (x >= 2.9 && x < 6.4) return 'cabin_03';
  if (x >= 6.4 && x <= 9.9) return 'cabin_04';
  return null;
}

/**
 * Resolves simple line-of-sight blocking geometry inside a single carriage:
 * - Car 3 central boiler mass (X: -5.0..+5.0, Z: -0.65..+0.65)
 * - Car 3 vented steam plumes when valves are open
 * - Car 4 closed sliding cabin doors / partitions between cabins
 */
function hasClearLineOfSight(
  creature: CreatureState,
  ctx: CreatureStepContext,
): boolean {
  if (creature.carId !== ctx.playerCarId) return false;
  if (ctx.playerInStation) return false;

  const dx = ctx.playerX - creature.x;
  const dz = ctx.playerZ - creature.z;
  const dist = Math.hypot(dx, dz);
  if (dist > creature.visionRange) return false;

  // Player hiding under a berth or deeply crouched in crawlspace breaks direct sight beyond close inspection
  if (ctx.playerHidden) {
    // Only discovered if the creature is actively SEARCHING right beside the spot (< 1.55m) and player isn't behind a closed door
    if (creature.aiState !== 'SEARCHING' || dist > 1.55) {
      return false;
    }
  }

  // Vision cone check (creature facing direction)
  const angleToPlayer = Math.atan2(dz, dx);
  const diff = Math.abs(normalizeAngle(angleToPlayer - creature.yaw));
  // Peripheral awareness at very close range (< 2.4m), normal FOV cone otherwise
  if (dist > 2.4 && diff > creature.visionHalfFovRad) {
    return false;
  }

  // Car 3 boiler hull & steam occlusion
  if (creature.carId === 'car_03') {
    const oppositeSides =
      (creature.z > 0.55 && ctx.playerZ < -0.55) ||
      (creature.z < -0.55 && ctx.playerZ > 0.55);
    const inBoilerSpan =
      Math.max(creature.x, ctx.playerX) > -5.0 &&
      Math.min(creature.x, ctx.playerX) < 5.0;
    if (oppositeSides && inBoilerSpan) {
      return false;
    }
    if (ctx.car3SteamOccluding && dist > 4.2) {
      return false;
    }
  }

  // Car 4 cabin partition & closed sliding door checks
  if (creature.carId === 'car_04') {
    const pCab = getCar4CabinForPoint(ctx.playerX, ctx.playerZ);
    const cCab = getCar4CabinForPoint(creature.x, creature.z);
    if (pCab !== cCab) {
      // Different cabins or corridor-vs-cabin: if either side is a closed cabin, vision is blocked!
      if (pCab && !ctx.car4CabinDoors[pCab]) return false;
      if (cCab && !ctx.car4CabinDoors[cCab]) return false;
      // Two distinct cabins are separated by solid mahogany bulkheads
      if (pCab && cCab && pCab !== cCab) return false;
    }
  }

  return true;
}

/**
 * Constrains creature coordinates to valid walkable corridor geometry so it NEVER
 * clips through walls, Car 3's boiler hull, or closed Car 4 cabin doors.
 */
function constrainCreaturePosition(
  carId: CarNodeId,
  x: number,
  z: number,
  car4CabinDoors: Record<CabinId, boolean>,
): { x: number; z: number } {
  const cx = clamp(x, -CAR_HALF_X, CAR_HALF_X);
  let cz = clamp(z, -CAR_HALF_Z, CAR_HALF_Z);

  if (carId === 'car_03') {
    // Central boiler hull occupies X: -5.2..+5.2, Z: -0.72..+0.72
    if (cx > -5.2 && cx < 5.2 && Math.abs(cz) < 0.78) {
      cz = cz >= 0 ? 1.05 : -1.05;
    }
  } else if (carId === 'car_04') {
    // Keep creature in offset corridor (Z >= +1.0) unless entering an OPEN cabin
    if (cx >= -4.1 && cx <= 9.9 && cz < 0.92) {
      const cab = getCar4CabinForPoint(cx, cz);
      if (!cab || !car4CabinDoors[cab]) {
        cz = 1.15;
      }
    }
  }

  return { x: cx, z: cz };
}

function buildSearchWaypointsAround(
  target: WorldPoint,
  car4CabinDoors: Record<CabinId, boolean>,
): WorldPoint[] {
  const pts: WorldPoint[] = [target];
  if (target.carId === 'car_04') {
    // Check nearby open cabins + offset corridor bend
    const cabinSpots: { id: CabinId; x: number; z: number }[] = [
      { id: 'cabin_01', x: -2.35, z: 0.1 },
      { id: 'cabin_02', x: 1.15, z: 0.1 },
      { id: 'cabin_03', x: 4.65, z: 0.1 },
      { id: 'cabin_04', x: 8.15, z: 0.1 },
    ];
    for (const c of cabinSpots) {
      if (Math.abs(c.x - target.x) <= 5.5 && car4CabinDoors[c.id]) {
        pts.push({ carId: 'car_04', x: c.x, z: c.z });
      }
    }
    pts.push({ carId: 'car_04', x: clamp(target.x + 2.8, -9.5, 9.5), z: 1.25 });
  } else if (target.carId === 'car_03') {
    pts.push({ carId: 'car_03', x: clamp(target.x + 3.2, -9.0, 9.0), z: 1.08 });
    pts.push({ carId: 'car_03', x: clamp(target.x - 3.2, -9.0, 9.0), z: -1.08 });
  } else if (target.carId === 'car_05') {
    // Inspect the darkened left/right neon alcoves & mid-corridor
    pts.push({ carId: 'car_05', x: 5.0, z: -0.95 });
    pts.push({ carId: 'car_05', x: 5.0, z: 0.95 });
    pts.push({ carId: 'car_05', x: clamp(target.x - 3.5, -9.5, 8.8), z: 0.0 });
  } else {
    pts.push({ carId: target.carId, x: clamp(target.x + 3.4, -9.5, 9.5), z: 0.4 });
    pts.push({ carId: target.carId, x: clamp(target.x - 3.4, -9.5, 9.5), z: -0.4 });
  }
  return pts.slice(0, 3);
}

/**
 * Creates initial CreatureState always placed at least one full carriage away from
 * the player so it never spawns or teleports directly beside the player.
 */
export function createInitialCreatureState(
  playerCarId: CarNodeId = 'car_01',
): CreatureState {
  const startCar: CarNodeId =
    playerCarId === 'car_01'
      ? 'car_02'
      : playerCarId === 'car_05'
        ? 'car_04'
        : CAR_NODE_ORDER[Math.min(CAR_NODE_ORDER.length - 1, carIndex(playerCarId) + 1)];

  return {
    aiState: 'DORMANT',
    carId: startCar,
    x: startCar === 'car_02' ? -5.0 : 2.0,
    z: startCar === 'car_04' ? 1.2 : 0.0,
    vx: 0,
    vz: 0,
    yaw: Math.PI,
    speed: 0,
    stateTimer: 0,
    hearingRadiusBase: 16.5,
    visionRange: 13.5,
    visionHalfFovRad: (52 * Math.PI) / 180,
    suspicion: 0,
    memoryRemaining: 0,
    lastKnownPlayerPos: null,
    investigationTarget: null,
    searchPoints: [],
    searchIndex: 0,
    patrolIndex: 0,
    crossingToCar: null,
    crossingProgress: 0,
    attackWindup: 0,
    attackCooldown: 0,
    strikeDealtInCurrentAttack: false,
    footstepAccum: 0,
    doorKnockCooldown: 0,
    sightingCooldown: 0,
    rngSeed: 0x4e696768,
    derivedProximity: 0.14,
    flashExposure: 0,
    flashStunTimer: 0,
  };
}

/**
 * Pure deterministic fixed-step Creature AI controller.
 * Processes queued SoundEvents, perception checks, car-to-car bellows navigation,
 * hiding evasion, and full 9-state survival horror transitions.
 */
export function stepCreatureAI(
  prev: CreatureState,
  soundEvents: readonly SoundEvent[],
  ctx: CreatureStepContext,
): { state: CreatureState; events: CreatureStepEvents } {
  const dt = ctx.dt;
  const next: CreatureState = {
    ...prev,
    searchPoints: prev.searchPoints,
    lastKnownPlayerPos: prev.lastKnownPlayerPos,
    investigationTarget: prev.investigationTarget,
  };

  const events: CreatureStepEvents = {
    footstepEmitted: false,
    footstepCarId: next.carId,
    footstepDistanceM: 99,
    footstepCrossCar: next.carId !== ctx.playerCarId,
    stateChanged: false,
    prevState: prev.aiState,
    nextState: prev.aiState,
    doorKnockCarId: null,
    distantSighting: false,
    playerStruck: false,
    flashDisrupted: false,
    alertCue: 'none',
  };

  const transitionTo = (
    targetState: CreatureAIStateId,
    cue: CreatureStepEvents['alertCue'] = 'none',
  ) => {
    if (next.aiState === targetState) return;
    next.aiState = targetState;
    next.stateTimer = 0;
    if (targetState === 'ATTACKING') {
      next.attackWindup = 0;
      next.strikeDealtInCurrentAttack = false;
    }
    events.stateChanged = true;
    events.nextState = targetState;
    if (cue !== 'none') events.alertCue = cue;
  };

  next.stateTimer += dt;
  next.attackCooldown = Math.max(0, next.attackCooldown - dt);
  next.doorKnockCooldown = Math.max(0, next.doorKnockCooldown - dt);
  next.sightingCooldown = Math.max(0, next.sightingCooldown - dt);
  next.flashStunTimer = Math.max(0, next.flashStunTimer - dt);
  if (next.memoryRemaining > 0) {
    next.memoryRemaining = Math.max(0, next.memoryRemaining - dt);
    if (next.memoryRemaining <= 0) {
      next.lastKnownPlayerPos = null;
    }
  }

  // Note 01 gameplay payoff: aiming the active flashlight directly at the creature disrupts its form!
  let beamHit = false;
  if (
    ctx.playerFlashlightOn &&
    next.carId === ctx.playerCarId &&
    !next.crossingToCar &&
    !ctx.playerInStation &&
    next.aiState !== 'DORMANT' &&
    typeof ctx.playerLookDirX === 'number' &&
    typeof ctx.playerLookDirZ === 'number'
  ) {
    const bdx = next.x - ctx.playerX;
    const bdz = next.z - ctx.playerZ;
    const bDist = Math.hypot(bdx, bdz);
    if (bDist > 0.25 && bDist <= 10.5) {
      const lookLen = Math.hypot(ctx.playerLookDirX, ctx.playerLookDirZ) || 1;
      const dot = (bdx / bDist) * (ctx.playerLookDirX / lookLen) + (bdz / bDist) * (ctx.playerLookDirZ / lookLen);
      let occluded = false;
      if (next.carId === 'car_03') {
        const opp = (next.z > 0.55 && ctx.playerZ < -0.55) || (next.z < -0.55 && ctx.playerZ > 0.55);
        const span = Math.max(next.x, ctx.playerX) > -5.0 && Math.min(next.x, ctx.playerX) < 5.0;
        if (opp && span) occluded = true;
      } else if (next.carId === 'car_04') {
        const pCab = getCar4CabinForPoint(ctx.playerX, ctx.playerZ);
        const cCab = getCar4CabinForPoint(next.x, next.z);
        if (pCab !== cCab) {
          if ((pCab && !ctx.car4CabinDoors[pCab]) || (cCab && !ctx.car4CabinDoors[cCab])) {
            occluded = true;
          }
        }
      }
      if (!occluded && dot >= 0.84) {
        beamHit = true;
        const proximityBoost = 1 + Math.max(0, 1 - bDist / 10.5) * 0.9;
        next.flashExposure = clamp(next.flashExposure + dt * 1.45 * proximityBoost, 0, 1.2);
        if (next.flashExposure >= 1.0 && next.flashStunTimer <= 0) {
          next.flashExposure = 0;
          next.flashStunTimer = 2.6;
          next.attackCooldown = Math.max(next.attackCooldown, 6.0);
          next.suspicion = Math.max(0, next.suspicion - 0.5);
          next.attackWindup = 0;
          events.flashDisrupted = true;
          transitionTo('RETREATING', 'retreat');
        }
      }
    }
  }
  if (!beamHit) {
    next.flashExposure = Math.max(0, next.flashExposure - dt * 0.55);
  }

  // If the train has come to a full finale halt, the creature withdraws into lurking silence
  if (ctx.trainHalted && next.aiState !== 'RETREATING' && next.aiState !== 'DORMANT') {
    transitionTo('RETREATING', 'retreat');
  }

  // 1. ACOUSTIC PERCEPTION: evaluate loudest audible SoundEvent (with real cross-car attenuation)
  let loudestHeard: SoundEvent | null = null;
  let loudestScore = 0;
  for (const ev of soundEvents) {
    const carGap = Math.abs(carIndex(ev.carId) - carIndex(next.carId));
    if (carGap > 2) continue;
    const dist = computeConsistDistance(next.carId, next.x, next.z, ev.carId, ev.x, ev.z);
    const carAtten = carGap === 0 ? 1.0 : carGap === 1 ? 0.56 : 0.28;
    const effectiveRadius = (4.5 + (ev.loudness / 100) * next.hearingRadiusBase) * (carGap === 0 ? 1 : 1.4);
    const perceived = ev.loudness * carAtten * Math.max(0, 1 - dist / Math.max(1, effectiveRadius * 1.45));
    if (perceived >= 14 && perceived > loudestScore) {
      loudestScore = perceived;
      loudestHeard = ev;
    }
  }

  // 2. VISUAL PERCEPTION: direct line-of-sight check
  const seesPlayer = !next.crossingToCar && hasClearLineOfSight(next, ctx);
  if (seesPlayer) {
    next.lastKnownPlayerPos = {
      carId: ctx.playerCarId,
      x: ctx.playerX,
      z: ctx.playerZ,
    };
    next.memoryRemaining = MEMORY_DURATION_SEC;
    next.suspicion = clamp(next.suspicion + dt * 0.85, 0, 1);
  } else {
    next.suspicion = clamp(next.suspicion - dt * 0.14, 0, 1);
  }

  // 3. STATE MACHINE EVALUATION
  const distToPlayer = computeConsistDistance(
    next.carId,
    next.x,
    next.z,
    ctx.playerCarId,
    ctx.playerX,
    ctx.playerZ,
  );

  // React to perception according to current state
  switch (next.aiState) {
    case 'DORMANT': {
      if (loudestHeard && loudestScore >= 18) {
        next.investigationTarget = {
          carId: loudestHeard.carId,
          x: loudestHeard.x,
          z: loudestHeard.z,
        };
        transitionTo('LISTENING', 'hear');
      } else if (next.stateTimer >= 8.5 || seesPlayer) {
        transitionTo('LURKING');
      }
      break;
    }

    case 'LURKING': {
      if (seesPlayer) {
        transitionTo('STALKING', 'spot');
      } else if (loudestHeard) {
        next.investigationTarget = {
          carId: loudestHeard.carId,
          x: loudestHeard.x,
          z: loudestHeard.z,
        };
        transitionTo('LISTENING', 'hear');
      }
      break;
    }

    case 'LISTENING': {
      if (seesPlayer) {
        transitionTo('STALKING', 'spot');
      } else if (loudestHeard) {
        // Refresh sound source if a louder or closer decoy/footstep occurred
        next.investigationTarget = {
          carId: loudestHeard.carId,
          x: loudestHeard.x,
          z: loudestHeard.z,
        };
      }
      if (next.stateTimer >= 1.35) {
        if (next.investigationTarget) {
          transitionTo('INVESTIGATING');
        } else {
          transitionTo('LURKING');
        }
      }
      break;
    }

    case 'INVESTIGATING': {
      if (seesPlayer) {
        transitionTo(distToPlayer < 6.5 ? 'HUNTING' : 'STALKING', 'spot');
      } else if (loudestHeard && (loudestHeard.kind === 'decoy' || loudestScore >= 32)) {
        // Decoys & loud valves redirect investigation realistically!
        next.investigationTarget = {
          carId: loudestHeard.carId,
          x: loudestHeard.x,
          z: loudestHeard.z,
        };
        next.stateTimer = 0;
      } else if (!next.investigationTarget || next.stateTimer >= 14.0) {
        transitionTo('LURKING');
      }
      break;
    }

    case 'SEARCHING': {
      if (seesPlayer) {
        transitionTo('HUNTING', 'spot');
      } else if (loudestHeard && loudestScore >= 24) {
        next.investigationTarget = {
          carId: loudestHeard.carId,
          x: loudestHeard.x,
          z: loudestHeard.z,
        };
        transitionTo('INVESTIGATING', 'hear');
      } else if (next.stateTimer >= 6.8) {
        // Player successfully hid or slipped away -> creature changes tactics and retreats!
        transitionTo('RETREATING', 'retreat');
      }
      break;
    }

    case 'STALKING': {
      if (seesPlayer) {
        // Escalates to HUNTING once close or after tense stalking beat (2.6s)
        if (distToPlayer < 4.4 || next.stateTimer >= 2.6) {
          transitionTo('HUNTING', 'spot');
        }
      } else if (next.lastKnownPlayerPos) {
        if (next.stateTimer >= 2.2) {
          next.investigationTarget = next.lastKnownPlayerPos;
          transitionTo('INVESTIGATING');
        }
      } else {
        transitionTo('LURKING');
      }
      break;
    }

    case 'HUNTING': {
      if (
        seesPlayer &&
        distToPlayer <= ATTACK_RANGE_M &&
        next.attackCooldown <= 0 &&
        !ctx.playerHidden
      ) {
        transitionTo('ATTACKING', 'windup');
      } else if (!seesPlayer) {
        // Lost sight (e.g. player ducked under a bunk, shut a cabin door, or vented steam)
        if (next.lastKnownPlayerPos && next.stateTimer < 12.0) {
          const dLast = computeConsistDistance(
            next.carId,
            next.x,
            next.z,
            next.lastKnownPlayerPos.carId,
            next.lastKnownPlayerPos.x,
            next.lastKnownPlayerPos.z,
          );
          if (dLast < 1.15) {
            next.searchPoints = buildSearchWaypointsAround(
              next.lastKnownPlayerPos,
              ctx.car4CabinDoors,
            );
            next.searchIndex = 0;
            transitionTo('SEARCHING');
          }
        } else {
          transitionTo('RETREATING', 'retreat');
        }
      }
      break;
    }

    case 'ATTACKING': {
      next.attackWindup = clamp(next.stateTimer / ATTACK_WINDUP_SEC, 0, 1);
      if (next.stateTimer >= ATTACK_WINDUP_SEC && !next.strikeDealtInCurrentAttack) {
        next.strikeDealtInCurrentAttack = true;
        // Player can evade during the 0.85s telegraph window!
        if (
          next.carId === ctx.playerCarId &&
          distToPlayer <= ATTACK_STRIKE_RANGE_M &&
          !ctx.playerHidden &&
          !ctx.playerInStation
        ) {
          events.playerStruck = true;
          events.alertCue = 'strike';
        }
        next.attackCooldown = ATTACK_COOLDOWN_SEC;
        transitionTo('RETREATING', 'retreat');
      }
      break;
    }

    case 'RETREATING': {
      // Retreats cleanly for 7.2s without instantly re-aggroing (gives player room to recover or hide)
      if (next.stateTimer >= 7.2) {
        transitionTo('LURKING');
      }
      break;
    }
  }

  // 4. DETERMINE ACTIVE NAVIGATION GOAL
  let navGoal: WorldPoint | null = null;
  let desiredSpeed = 0;

  if (next.aiState === 'LURKING') {
    const pts = PATROL_WAYPOINTS[next.carId];
    const wp = pts[next.patrolIndex % pts.length];
    navGoal = { carId: next.carId, x: wp[0], z: wp[1] };
    desiredSpeed = 1.25;

    // Occasionally decide to migrate to an adjacent unlocked carriage to roam the connected train
    if (Math.hypot(wp[0] - next.x, wp[1] - next.z) < 0.8) {
      const r = nextSeed(next.rngSeed);
      next.rngSeed = r.seed;
      next.patrolIndex = (next.patrolIndex + 1) % pts.length;
      if (r.value > 0.62) {
        const curIdx = carIndex(next.carId);
        const preferDir = carIndex(ctx.playerCarId) >= curIdx ? 1 : -1;
        const candIdx = curIdx + preferDir;
        if (candIdx >= 0 && candIdx < CAR_NODE_ORDER.length) {
          const candCar = CAR_NODE_ORDER[candIdx];
          if (ctx.unlockedCouplings[couplingKey(next.carId, candCar)]) {
            navGoal = { carId: candCar, x: preferDir > 0 ? -8.5 : 8.5, z: 0 };
          }
        }
      }
    }
  } else if (next.aiState === 'LISTENING') {
    desiredSpeed = 0;
    if (next.investigationTarget && next.investigationTarget.carId === next.carId) {
      const aim = Math.atan2(
        next.investigationTarget.z - next.z,
        next.investigationTarget.x - next.x,
      );
      next.yaw = normalizeAngle(next.yaw + normalizeAngle(aim - next.yaw) * Math.min(1, 5.5 * dt));
    }
  } else if (next.aiState === 'INVESTIGATING' && next.investigationTarget) {
    navGoal = next.investigationTarget;
    desiredSpeed = 2.15;
    if (
      next.carId === navGoal.carId &&
      Math.hypot(navGoal.x - next.x, navGoal.z - next.z) < 0.95
    ) {
      next.searchPoints = buildSearchWaypointsAround(navGoal, ctx.car4CabinDoors);
      next.searchIndex = 0;
      transitionTo('SEARCHING');
    }
  } else if (next.aiState === 'SEARCHING') {
    if (next.searchPoints.length === 0) {
      next.searchPoints = buildSearchWaypointsAround(
        { carId: next.carId, x: next.x, z: next.z },
        ctx.car4CabinDoors,
      );
    }
    const sp = next.searchPoints[next.searchIndex % next.searchPoints.length];
    navGoal = sp;
    desiredSpeed = 1.55;
    if (
      next.carId === sp.carId &&
      Math.hypot(sp.x - next.x, sp.z - next.z) < 0.85
    ) {
      next.searchIndex = (next.searchIndex + 1) % next.searchPoints.length;
    }
  } else if (next.aiState === 'STALKING') {
    const stalkTarget = next.lastKnownPlayerPos ?? {
      carId: ctx.playerCarId,
      x: ctx.playerX,
      z: ctx.playerZ,
    };
    navGoal = stalkTarget;
    // Hold eerie stalking standoff distance (~6m) while creeping forward slowly
    desiredSpeed = distToPlayer > 5.8 ? 1.45 : 0.35;
  } else if (next.aiState === 'HUNTING') {
    navGoal = seesPlayer
      ? { carId: ctx.playerCarId, x: ctx.playerX, z: ctx.playerZ }
      : next.lastKnownPlayerPos;
    desiredSpeed = 3.45;
  } else if (next.aiState === 'ATTACKING') {
    desiredSpeed = 0.85;
    if (next.carId === ctx.playerCarId) {
      navGoal = { carId: ctx.playerCarId, x: ctx.playerX, z: ctx.playerZ };
    }
  } else if (next.aiState === 'RETREATING') {
    const curIdx = carIndex(next.carId);
    const playerIdx = carIndex(ctx.playerCarId);
    // Retreat away from the player into an adjacent unlocked car or far vestibule
    let retreatCar: CarNodeId = next.carId;
    const retreatDir =
      curIdx === playerIdx ? (next.x >= ctx.playerX ? 1 : -1) : curIdx > playerIdx ? 1 : -1;
    const candIdx = curIdx + retreatDir;
    if (candIdx >= 0 && candIdx < CAR_NODE_ORDER.length) {
      const candCar = CAR_NODE_ORDER[candIdx];
      if (ctx.unlockedCouplings[couplingKey(next.carId, candCar)]) {
        retreatCar = candCar;
      }
    }
    navGoal = {
      carId: retreatCar,
      x: retreatCar === next.carId ? retreatDir * 9.8 : -retreatDir * 7.5,
      z: retreatCar === 'car_04' ? 1.2 : 0.0,
    };
    desiredSpeed = next.flashStunTimer > 1.45 ? 0.35 : 2.95;
  }

  // 5. CARRIAGE-TO-CARRIAGE BELLOWS NAVIGATION & BELIEVABLE KINEMATICS
  if (next.crossingToCar) {
    // Physically moving through the bellows airlock between two connected cars (1.65s)
    next.crossingProgress += dt / 1.65;
    next.vx = 0;
    next.vz = 0;
    next.speed = 1.6;
    if (next.crossingProgress >= 1.0) {
      const dir = carIndex(next.crossingToCar) > carIndex(next.carId) ? 1 : -1;
      next.carId = next.crossingToCar;
      next.x = -dir * 10.75;
      next.z = next.carId === 'car_04' ? 1.1 : 0.0;
      next.yaw = dir > 0 ? 0 : Math.PI;
      next.crossingToCar = null;
      next.crossingProgress = 0;
    }
  } else if (navGoal && desiredSpeed > 0.01) {
    let targetX = navGoal.x;
    let targetZ = navGoal.z;

    if (navGoal.carId !== next.carId) {
      const dir = carIndex(navGoal.carId) > carIndex(next.carId) ? 1 : -1;
      const stepCar = CAR_NODE_ORDER[carIndex(next.carId) + dir];
      const isOpen = Boolean(ctx.unlockedCouplings[couplingKey(next.carId, stepCar)]);

      targetX = dir * 11.25;
      targetZ = 0.0;

      // Reached the vestibule bulkhead between carriages
      if (Math.abs(next.x - targetX) < 0.75 && Math.abs(next.z) < 0.65) {
        if (isOpen) {
          next.crossingToCar = stepCar;
          next.crossingProgress = 0;
        } else {
          // Sealed bulkhead! Creature cannot walk through sealed doors -> rattles/knocks on glass & retreats/searches!
          desiredSpeed = 0;
          if (next.doorKnockCooldown <= 0) {
            events.doorKnockCarId = stepCar;
            next.doorKnockCooldown = 6.5;
          }
          if (next.aiState === 'INVESTIGATING' || next.aiState === 'HUNTING') {
            next.investigationTarget = null;
            transitionTo('LURKING');
          }
        }
      }
    }

    // Steer around Car 3's central boiler if crossing lengthwise
    if (next.carId === 'car_03') {
      const needsBypass =
        (next.x < -4.8 && targetX > 4.8) ||
        (next.x > 4.8 && targetX < -4.8) ||
        (Math.abs(next.x) < 5.1 && Math.abs(targetZ) < 0.72);
      if (needsBypass && Math.abs(next.z) < 0.88) {
        targetZ = next.z >= 0 ? 1.08 : -1.08;
      }
    }

    // Steer via offset corridor in Car 4
    if (next.carId === 'car_04') {
      const curCab = getCar4CabinForPoint(next.x, next.z);
      const tgtCab = getCar4CabinForPoint(targetX, targetZ);
      if (curCab !== tgtCab && Math.abs(targetX - next.x) > 1.2) {
        targetZ = 1.22;
      }
    }

    const dx = targetX - next.x;
    const dz = targetZ - next.z;
    const d = Math.hypot(dx, dz);

    if (d > 0.12 && desiredSpeed > 0) {
      const desiredYaw = Math.atan2(dz, dx);
      const turnRate = next.aiState === 'HUNTING' ? 7.5 : 4.2;
      next.yaw = normalizeAngle(
        next.yaw + normalizeAngle(desiredYaw - next.yaw) * Math.min(1, turnRate * dt),
      );

      // Smooth acceleration & deceleration
      const accel = desiredSpeed > next.speed ? 4.5 : 6.0;
      next.speed += (desiredSpeed - next.speed) * Math.min(1, accel * dt);

      const moveX = (dx / d) * next.speed * dt;
      const moveZ = (dz / d) * next.speed * dt;
      const constrained = constrainCreaturePosition(
        next.carId,
        next.x + moveX,
        next.z + moveZ,
        ctx.car4CabinDoors,
      );
      next.vx = (constrained.x - next.x) / Math.max(0.001, dt);
      next.vz = (constrained.z - next.z) / Math.max(0.001, dt);
      next.x = constrained.x;
      next.z = constrained.z;
    } else {
      next.speed = Math.max(0, next.speed - 6.5 * dt);
      next.vx = 0;
      next.vz = 0;
    }
  } else {
    next.speed = Math.max(0, next.speed - 7.0 * dt);
    next.vx = 0;
    next.vz = 0;
  }

  // 6. FOOTSTEP & DISTANT SIGHTING HORROR CUES
  const actualDist = computeConsistDistance(
    next.carId,
    next.x,
    next.z,
    ctx.playerCarId,
    ctx.playerX,
    ctx.playerZ,
  );
  if (next.speed > 0.35) {
    next.footstepAccum += next.speed * dt;
    const stride = next.aiState === 'HUNTING' ? 1.15 : 1.55;
    if (next.footstepAccum >= stride) {
      next.footstepAccum -= stride;
      events.footstepEmitted = true;
      events.footstepCarId = next.carId;
      events.footstepDistanceM = actualDist;
      events.footstepCrossCar = next.carId !== ctx.playerCarId;
    }
  }

  if (
    next.sightingCooldown <= 0 &&
    next.carId === ctx.playerCarId &&
    actualDist > 7.5 &&
    actualDist < 16.5 &&
    (next.aiState === 'LURKING' || next.aiState === 'STALKING')
  ) {
    events.distantSighting = true;
    next.sightingCooldown = 18.0;
  }

  // 7. DERIVED PROXIMITY (0.08..0.98) DRIVEN BY REAL PHYSICAL DISTANCE + THREAT STATE
  const rawDistProx = clamp(1 - actualDist / 32.0, 0.08, 0.96);
  const stateBoost =
    next.aiState === 'ATTACKING'
      ? 0.22
      : next.aiState === 'HUNTING'
        ? 0.14
        : next.aiState === 'STALKING'
          ? 0.08
          : next.aiState === 'DORMANT'
            ? -0.06
            : 0;
  next.derivedProximity = Math.round(clamp(rawDistProx + stateBoost, 0.08, 0.98) * 1000) / 1000;

  return { state: next, events };
}
