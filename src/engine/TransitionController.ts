import {
  createInitialFinaleConsoleState,
  engageDecoupleRearCarsAction,
  engageEmergencyBrakeAction,
  setCombinationCodeAction,
  syncFinaleInventory,
  type FinaleConsoleState,
  type InventoryEntry,
} from './FinaleConsoleLogic';

export type ReverserPosition = 'FORWARD' | 'NEUTRAL' | 'REVERSE';
export type TrainBrakeMode = 'RELEASE' | 'LAP' | 'SERVICE' | 'EMERGENCY';
export type CabTransitionState =
  | 'IDLE'
  | 'DECELERATING'
  | 'HOLDING_STOP'
  | 'TRIGGERED'
  | 'COMPLETE';

export const STOP_SPEED_EPSILON = 0.2; // km/h
export const STOP_HOLD_DURATION_MS = 2500; // continuous standstill required before Car 3 transition
export const MAX_CAB_SPEED_KMH = 120;

export interface SpringNeedle {
  value: number;
  velocity: number;
}

export interface CabSimulationSnapshot {
  // Primary physics & gauge telemetry
  currentSpeed: number; // 0..120 km/h
  maxSpeed: number;
  odometerKm: number;
  wheelSlip: number; // 0..1
  tractionAmps: number; // -200..+600 A
  boilerPsi: number; // 0..250 PSI
  mainReservoirPsi: number; // 0..140 PSI
  brakePipePsi: number; // 0..140 PSI
  effectiveMassRatio: number; // 1.0 full consist -> 0.34 decoupled cab

  // Spring-damped needle display values
  needleSpeed: number;
  needleAmps: number;
  needleBoilerPsi: number;
  needleReservoirPsi: number;
  needleBrakePipePsi: number;

  // Interactive mechanical lever states
  throttleNotch: number; // 0 (Idle) .. 8 (N8)
  reverser: ReverserPosition;
  trainBrakeMode: TrainBrakeMode;
  independentBrake: number; // 0..1
  airExhaustBurst: number; // 0..1 visual steam/air exhaust particle intensity
  sparkBurst: number; // 0..1 wheel-brake spark burst intensity

  // Switches
  headlampOn: boolean;
  cabDimmer: number; // 0.35..1.0
  sandingOn: boolean;
  hornActive: boolean;

  // Diegetic Brass Pressure Lamps
  lampAmberDecoupleReady: boolean;
  lampGreenSafeStop: boolean;
  lampCrimsonFault: boolean;

  // Procedural Camera & Motion Rig (scaled by currentSpeed / maxSpeed, 0 at stop)
  gimbalRollRad: number;
  railJoltY: number;
  railJoltPitch: number;

  // Combinatorial Finale Console Logic
  finale: FinaleConsoleState;

  // Strictly Guarded One-Shot Car 3 Side Door Transition State Machine
  transitionState: CabTransitionState;
  hasTriggeredCar3Transition: boolean;
  stopHoldProgress: number; // 0..1 while in HOLDING_STOP
  transitionVisualStage: 'NONE' | 'HISS_FADE' | 'FLUORESCENT_FLICKER' | 'CAR3_SLIDE_OPEN';
  lastNotice: string;
}

export interface TransitionAudioHooks {
  onDetentSnap?: () => void;
  onLatchClunk?: () => void;
  onPneumaticUnlock?: () => void;
  onBrakePipeHiss?: () => void;
  onCouplerRelease?: () => void;
  onEmergencyBrake?: () => void;
  onHornStart?: () => void;
  onSandingToggle?: (on: boolean) => void;
  onCar3TransitionSequence?: () => void;
}

function stepSpring(
  needle: SpringNeedle,
  target: number,
  stiffness: number,
  damping: number,
  dt: number,
): number {
  const force = (target - needle.value) * stiffness;
  needle.velocity = (needle.velocity + force * dt) * Math.max(0, 1 - damping * dt);
  needle.value += needle.velocity * dt;
  return needle.value;
}

/**
 * Layer 5 TransitionController & Locomotive Physics Singleton.
 * - Lives strictly outside React render cycles.
 * - Enforces an idempotent one-shot guard (`hasTriggeredCar3Transition`) so the Car 3
 *   side door station transition can NEVER repeat, flicker, or re-fire.
 */
export class TransitionController {
  // === STRICT ONE-SHOT GUARD VARIABLES (OUTSIDE REACT RENDER CYCLES) ===
  private transitionState: CabTransitionState = 'IDLE';
  private hasTriggeredCar3Transition = false; // Initialized false; NEVER reset to false!
  private stopConfirmedAtMs: number | null = null;
  private transitionVisualStage: CabSimulationSnapshot['transitionVisualStage'] = 'NONE';
  private pendingTimers: ReturnType<typeof setTimeout>[] = [];

  // === LOCOMOTIVE KINEMATICS & INSTRUMENT STATE ===
  private currentSpeed = 76.0; // km/h initial cruising velocity
  private odometerKm = 482.4;
  private wheelSlip = 0.0;
  private tractionAmps = 220;
  private boilerPsi = 186;
  private mainReservoirPsi = 128;
  private brakePipePsi = 92;
  private below50HissLatched = false;

  private throttleNotch = 4; // N4 cruise
  private reverser: ReverserPosition = 'FORWARD';
  private trainBrakeMode: TrainBrakeMode = 'RELEASE';
  private independentBrake = 0;
  private airExhaustBurst = 0;
  private sparkBurst = 0;

  private headlampOn = true;
  private cabDimmer = 0.85;
  private sandingOn = false;
  private hornActive = false;

  private simTime = 0;
  private simMs = 0;
  private railJointAccum = 0;
  private railJoltEnergy = 0;
  private gimbalRollRad = 0;
  private railJoltY = 0;
  private railJoltPitch = 0;

  private needleSpeed: SpringNeedle = { value: 76, velocity: 0 };
  private needleAmps: SpringNeedle = { value: 220, velocity: 0 };
  private needleBoiler: SpringNeedle = { value: 186, velocity: 0 };
  private needleRes: SpringNeedle = { value: 128, velocity: 0 };
  private needlePipe: SpringNeedle = { value: 92, velocity: 0 };

  private finale: FinaleConsoleState = createInitialFinaleConsoleState([]);
  private lastNotice = 'Locomotive Cab active · Nightline 05 cruising at N4.';
  private hooks: TransitionAudioHooks = {};

  public setHooks(hooks: TransitionAudioHooks): void {
    this.hooks = hooks;
  }

  public syncInventory(inventory: InventoryEntry[]): void {
    const res = syncFinaleInventory(this.finale, inventory);
    this.finale = res.state;
    if (res.justUnlocked) {
      this.hooks.onPneumaticUnlock?.();
      this.lastNotice = `Pneumatic safety guards flipped open (${this.finale.totalWeightOrScore} / 50).`;
    }
  }

  public setCombinationCode(codeLeft: number, codeRight: number): boolean {
    const prevLeft = this.finale.codeLeft;
    const prevRight = this.finale.codeRight;
    const res = setCombinationCodeAction(this.finale, codeLeft, codeRight);
    this.finale = res.state;
    if (res.state.codeLeft !== prevLeft || res.state.codeRight !== prevRight) {
      this.hooks.onDetentSnap?.();
    }
    if (res.justUnlocked) {
      this.hooks.onPneumaticUnlock?.();
      this.airExhaustBurst = Math.max(this.airExhaustBurst, 0.55);
      this.lastNotice = `Combination 10-5 verified — pneumatic safety covers unlocked (Load ${this.finale.totalWeightOrScore} / 50).`;
      return true;
    }
    return false;
  }

  public setThrottleNotch(notch: number): void {
    const clamped = Math.max(0, Math.min(8, Math.round(notch)));
    if (clamped === this.throttleNotch) return;
    this.throttleNotch = clamped;
    this.hooks.onDetentSnap?.();
    this.lastNotice = clamped === 0 ? 'Throttle set to IDLE.' : `Throttle notched to N${clamped}.`;
  }

  public setReverser(pos: ReverserPosition): boolean {
    if (pos === this.reverser) return true;
    // Mechanical interlock: locked unless throttle is at Idle!
    if (this.throttleNotch !== 0) {
      this.finale = { ...this.finale, faultFlashUntilMs: this.simMs + 650 };
      this.hooks.onLatchClunk?.();
      this.lastNotice = 'Reverser interlocked — return Throttle to IDLE first.';
      return false;
    }
    this.reverser = pos;
    this.hooks.onDetentSnap?.();
    this.lastNotice = `Reverser handle latched to ${pos}.`;
    return true;
  }

  public setTrainBrakeMode(mode: TrainBrakeMode): void {
    if (mode === this.trainBrakeMode) return;
    this.trainBrakeMode = mode;
    this.hooks.onDetentSnap?.();
    if (mode === 'SERVICE' || mode === 'EMERGENCY') {
      this.airExhaustBurst = mode === 'EMERGENCY' ? 1.0 : 0.55;
      this.hooks.onBrakePipeHiss?.();
    }
    this.lastNotice = `Train Brake set to ${mode}.`;
  }

  public setIndependentBrake(val: number): void {
    const clamped = Math.max(0, Math.min(1, val));
    if (Math.abs(clamped - this.independentBrake) > 0.14) {
      this.hooks.onDetentSnap?.();
    }
    this.independentBrake = clamped;
    if (clamped > 0.65) {
      this.airExhaustBurst = Math.max(this.airExhaustBurst, 0.35);
    }
  }

  public toggleHeadlamp(): void {
    this.headlampOn = !this.headlampOn;
    this.hooks.onDetentSnap?.();
  }

  public setCabDimmer(level: number): void {
    this.cabDimmer = Math.max(0.35, Math.min(1.0, level));
  }

  public toggleSanding(): void {
    this.sandingOn = !this.sandingOn;
    this.hooks.onDetentSnap?.();
    this.hooks.onSandingToggle?.(this.sandingOn);
  }

  public setHornActive(active: boolean): void {
    if (active && !this.hornActive) {
      this.hooks.onHornStart?.();
    }
    this.hornActive = active;
  }

  public triggerEmergencyBrakeOverride(): boolean {
    const res = engageEmergencyBrakeAction(this.finale, this.simMs);
    this.finale = res.state;
    if (res.status === 'LOCKED') {
      this.hooks.onLatchClunk?.();
      this.lastNotice = this.finale.readoutText;
      return false;
    }
    if (res.status === 'ALREADY_ENGAGED') {
      return false;
    }

    // Drain brake pipe to 0 PSI, slam train brake to EMERGENCY, zero throttle, trigger sparks/steam!
    this.trainBrakeMode = 'EMERGENCY';
    this.throttleNotch = 0;
    this.brakePipePsi = 0;
    this.below50HissLatched = true;
    this.airExhaustBurst = 1.0;
    this.sparkBurst = 1.0;
    this.hooks.onEmergencyBrake?.();
    this.hooks.onBrakePipeHiss?.();
    this.lastNotice = 'EMERGENCY BRAKE OVERRIDE — Brake pipe vented to 0 PSI.';
    return true;
  }

  public triggerDecoupleRearCars(): boolean {
    const res = engageDecoupleRearCarsAction(this.finale, this.simMs);
    this.finale = res.state;
    if (res.status === 'LOCKED') {
      this.hooks.onLatchClunk?.();
      this.lastNotice = this.finale.readoutText;
      return false;
    }
    if (res.status === 'ALREADY_ENGAGED') {
      return false;
    }

    this.hooks.onCouplerRelease?.();
    this.airExhaustBurst = Math.max(this.airExhaustBurst, 0.75);
    this.railJoltEnergy = 1.0;
    this.lastNotice =
      'REAR CARS DECOUPLED — Trailing load dropped; cab mass reduced by 66%.';
    return true;
  }

  /**
   * Deterministic fixed-timestep simulation step (dt = 1/60s).
   * Runs locomotive physics, spring-damped needles, gimbal roll/jolts, AND the strict one-shot Car 3 guard!
   */
  public step(dt: number, nowMs: number = this.simMs + dt * 1000): CabSimulationSnapshot {
    this.simTime += dt;
    this.simMs = nowMs;

    const effectiveMass = this.finale.rearCarsDecoupled ? 0.34 : 1.0;
    const revDir =
      this.reverser === 'FORWARD' ? 1 : this.reverser === 'REVERSE' ? -0.45 : 0;

    // 1. Brake Pipe & Main Reservoir Pressure Dynamics (0..140 PSI)
    const targetPipePsi = this.finale.brakeEngaged
      ? 0
      : this.trainBrakeMode === 'EMERGENCY'
        ? 0
        : this.trainBrakeMode === 'SERVICE'
          ? 38
          : this.trainBrakeMode === 'LAP'
            ? this.brakePipePsi
            : 96;

    const pipeRate = this.finale.brakeEngaged || this.trainBrakeMode === 'EMERGENCY' ? 4.2 : 1.6;
    this.brakePipePsi += (targetPipePsi - this.brakePipePsi) * Math.min(1, pipeRate * dt);
    this.brakePipePsi = Math.max(0, Math.min(140, this.brakePipePsi));

    // Dropping pipe pressure below 50 PSI triggers pneumatic hiss audio
    if (this.brakePipePsi < 50 && !this.below50HissLatched) {
      this.below50HissLatched = true;
      this.airExhaustBurst = Math.max(this.airExhaustBurst, 0.72);
      this.hooks.onBrakePipeHiss?.();
    } else if (this.brakePipePsi >= 56) {
      this.below50HissLatched = false;
    }

    const resTarget = this.trainBrakeMode === 'RELEASE' ? 132 : 118;
    this.mainReservoirPsi += (resTarget - this.mainReservoirPsi) * Math.min(1, 0.65 * dt);

    // 2. Traction Acceleration vs Brake Deceleration (Eased smooth curve when Emergency Brake active!)
    const throttleRatio = this.throttleNotch / 8;
    const brakeForceFromPipe = Math.max(0, (90 - this.brakePipePsi) / 90);
    const totalBrakeEffort = Math.min(
      1.35,
      brakeForceFromPipe * 0.95 + this.independentBrake * 0.55,
    );

    // Wheel slip rises under high throttle without sanding or heavy hard braking
    const rawSlip =
      (throttleRatio > 0.72 && !this.sandingOn ? (throttleRatio - 0.65) * 0.85 : 0) +
      (this.finale.brakeEngaged && this.currentSpeed > 12 ? 0.55 : 0);
    const slipTarget = this.sandingOn ? rawSlip * 0.25 : rawSlip;
    this.wheelSlip += (slipTarget - this.wheelSlip) * Math.min(1, 3.2 * dt);

    if (this.finale.brakeEngaged) {
      // Smooth eased deceleration to 0 km/h (faster when rear cars are decoupled!)
      const brakeStrength = this.finale.rearCarsDecoupled ? 22.5 : 15.8;
      const easedDecel =
        brakeStrength * (0.45 + 0.55 * Math.min(1, this.currentSpeed / 40));
      this.currentSpeed = Math.max(0, this.currentSpeed - easedDecel * dt);
    } else {
      // Standard controllable throttle/reverser/brake physics
      const tractiveAccel = (throttleRatio * 13.5 * revDir) / Math.sqrt(effectiveMass);
      const brakeDecel = (totalBrakeEffort * 14.5) / Math.sqrt(effectiveMass);
      const rollingDrag = 0.016 * this.currentSpeed + 0.35;
      const netAccel =
        tractiveAccel -
        (this.currentSpeed > 0.05 ? brakeDecel + rollingDrag : 0);
      this.currentSpeed = Math.max(
        0,
        Math.min(MAX_CAB_SPEED_KMH, this.currentSpeed + netAccel * dt),
      );
    }

    // Clamp cleanly below epsilon when braking to standstill
    if (
      this.currentSpeed <= STOP_SPEED_EPSILON &&
      (this.finale.brakeEngaged || totalBrakeEffort > 0.25 || this.throttleNotch === 0)
    ) {
      this.currentSpeed = 0;
    }

    this.odometerKm += (this.currentSpeed / 3600) * dt;

    // 3. Ammeter (-200..+600 A) & Boiler Steam Chest Pressure (0..250 PSI)
    const targetAmps =
      throttleRatio > 0 && revDir !== 0
        ? throttleRatio * 560 * (this.finale.rearCarsDecoupled ? 0.68 : 1.0)
        : totalBrakeEffort > 0.15 && this.currentSpeed > 2
          ? -Math.min(195, totalBrakeEffort * 165)
          : 0;
    this.tractionAmps += (targetAmps - this.tractionAmps) * Math.min(1, 3.8 * dt);

    const targetBoiler =
      155 +
      throttleRatio * 74 -
      (this.finale.brakeEngaged ? 28 : 0) +
      Math.sin(this.simTime * 1.4) * 2.5;
    this.boilerPsi += (targetBoiler - this.boilerPsi) * Math.min(1, 0.75 * dt);

    // 4. Spring-Damped Analog Dial Needles + Micro-Vibration & Wheel-Slip Jitter
    const speedRatio = this.currentSpeed / MAX_CAB_SPEED_KMH;
    const slipJitter =
      this.currentSpeed > 1
        ? Math.sin(this.simTime * 47.0) * this.wheelSlip * 2.4
        : 0;
    const boilerVib = Math.sin(this.simTime * 31.0) * (0.65 + speedRatio * 1.1);

    const nSpeed = stepSpring(this.needleSpeed, this.currentSpeed + slipJitter, 62, 7.2, dt);
    const nAmps = stepSpring(this.needleAmps, this.tractionAmps, 48, 6.8, dt);
    const nBoiler = stepSpring(this.needleBoiler, this.boilerPsi + boilerVib, 55, 7.5, dt);
    const nRes = stepSpring(this.needleRes, this.mainReservoirPsi, 42, 7.0, dt);
    const nPipe = stepSpring(this.needlePipe, this.brakePipePsi, 58, 6.5, dt);

    // 5. Procedural Gimbal Roll & Periodic Rail-Joint Jolts (decay smoothly to 0 at standstill!)
    this.railJointAccum += this.currentSpeed * dt;
    if (this.railJointAccum >= 38 && this.currentSpeed > 4) {
      this.railJointAccum -= 38;
      this.railJoltEnergy = Math.min(1, 0.35 + speedRatio * 0.65);
    }
    this.railJoltEnergy = Math.max(0, this.railJoltEnergy - dt * 4.8);
    this.gimbalRollRad =
      speedRatio <= 0
        ? 0
        : (Math.sin(this.simTime * 1.65) * 0.011 + Math.cos(this.simTime * 0.82) * 0.006) *
          speedRatio;
    this.railJoltY =
      speedRatio <= 0
        ? 0
        : Math.sin(this.simTime * 29.0) * 0.018 * this.railJoltEnergy * speedRatio;
    this.railJoltPitch =
      speedRatio <= 0
        ? 0
        : Math.cos(this.simTime * 23.0) * 0.008 * this.railJoltEnergy * speedRatio;

    // Decay air exhaust & brake spark particle bursts
    this.airExhaustBurst = Math.max(0, this.airExhaustBurst - dt * 0.55);
    this.sparkBurst = Math.max(
      0,
      this.finale.brakeEngaged && this.currentSpeed > 6
        ? Math.min(1, this.currentSpeed / 55)
        : this.sparkBurst - dt * 1.4,
    );

    // 6. STRICT ONE-SHOT STOP & CAR 3 SIDE DOOR TRANSITION GUARD
    this.evaluateOneShotCar3Guard(nowMs);

    return this.getSnapshot(nSpeed, nAmps, nBoiler, nRes, nPipe);
  }

  /**
   * Strictly idempotent per-tick transition guard.
   */
  private evaluateOneShotCar3Guard(nowMs: number): void {
    // Hard no-op once triggered or complete!
    if (
      this.hasTriggeredCar3Transition === true ||
      this.transitionState === 'TRIGGERED' ||
      this.transitionState === 'COMPLETE'
    ) {
      return;
    }

    const finaleStopConditionMet =
      this.finale.brakeEngaged === true && this.finale.finaleUnlocked === true;

    if (!finaleStopConditionMet) {
      this.stopConfirmedAtMs = null;
      this.transitionState = 'IDLE';
      return;
    }

    if (this.transitionState === 'IDLE') {
      this.transitionState = 'DECELERATING';
    }

    if (this.currentSpeed <= STOP_SPEED_EPSILON) {
      this.currentSpeed = 0;
      if (this.stopConfirmedAtMs === null) {
        this.stopConfirmedAtMs = nowMs;
        this.transitionState = 'HOLDING_STOP';
      }
      if (nowMs - this.stopConfirmedAtMs >= STOP_HOLD_DURATION_MS) {
        // IMMEDIATELY latch BEFORE invoking any async animation, audio, or router callback!
        this.hasTriggeredCar3Transition = true;
        this.transitionState = 'TRIGGERED';
        this.fireOneShotCar3TransitionSequence();
      }
    } else if (this.transitionState === 'HOLDING_STOP') {
      // Speed rose above epsilon before hold completed — cancel hold cleanly
      this.stopConfirmedAtMs = null;
      this.transitionState = 'DECELERATING';
    }
  }

  private fireOneShotCar3TransitionSequence(): void {
    // Log exact single guarded transition telemetry event
    console.info('[LAYER_5] CAR_3_DOOR_TRANSITION_FIRED');
    this.lastNotice = 'Standstill confirmed — Car 3 side door hydraulic release firing…';
    this.transitionVisualStage = 'HISS_FADE';

    const t1 = globalThis.setTimeout(() => {
      this.transitionVisualStage = 'FLUORESCENT_FLICKER';
    }, 520);

    const t2 = globalThis.setTimeout(() => {
      this.transitionVisualStage = 'CAR3_SLIDE_OPEN';
      this.hooks.onCar3TransitionSequence?.();
    }, 1150);

    const t3 = globalThis.setTimeout(() => {
      this.transitionVisualStage = 'NONE';
      this.transitionState = 'COMPLETE';
    }, 2400);

    this.pendingTimers.push(t1, t2, t3);
  }

  public cancelPendingTimers(): void {
    for (const id of this.pendingTimers) {
      globalThis.clearTimeout(id);
    }
    this.pendingTimers = [];
  }

  public getSnapshot(
    nSpeed = this.needleSpeed.value,
    nAmps = this.needleAmps.value,
    nBoiler = this.needleBoiler.value,
    nRes = this.needleRes.value,
    nPipe = this.needlePipe.value,
  ): CabSimulationSnapshot {
    const holdElapsed =
      this.transitionState === 'HOLDING_STOP' && this.stopConfirmedAtMs !== null
        ? Math.max(0, this.simMs - this.stopConfirmedAtMs)
        : 0;
    const stopHoldProgress =
      this.transitionState === 'TRIGGERED' || this.transitionState === 'COMPLETE'
        ? 1
        : Math.min(1, holdElapsed / STOP_HOLD_DURATION_MS);

    const lampCrimsonFault =
      this.simMs < this.finale.faultFlashUntilMs ||
      this.boilerPsi > 228 ||
      this.currentSpeed > 95;

    return {
      currentSpeed: this.currentSpeed,
      maxSpeed: MAX_CAB_SPEED_KMH,
      odometerKm: this.odometerKm,
      wheelSlip: this.wheelSlip,
      tractionAmps: this.tractionAmps,
      boilerPsi: this.boilerPsi,
      mainReservoirPsi: this.mainReservoirPsi,
      brakePipePsi: this.brakePipePsi,
      effectiveMassRatio: this.finale.rearCarsDecoupled ? 0.34 : 1.0,
      needleSpeed: Math.max(0, Math.min(120, nSpeed)),
      needleAmps: Math.max(-200, Math.min(600, nAmps)),
      needleBoilerPsi: Math.max(0, Math.min(250, nBoiler)),
      needleReservoirPsi: Math.max(0, Math.min(140, nRes)),
      needleBrakePipePsi: Math.max(0, Math.min(140, nPipe)),
      throttleNotch: this.throttleNotch,
      reverser: this.reverser,
      trainBrakeMode: this.trainBrakeMode,
      independentBrake: this.independentBrake,
      airExhaustBurst: this.airExhaustBurst,
      sparkBurst: this.sparkBurst,
      headlampOn: this.headlampOn,
      cabDimmer: this.cabDimmer,
      sandingOn: this.sandingOn,
      hornActive: this.hornActive,
      lampAmberDecoupleReady:
        this.finale.finaleUnlocked && !this.finale.rearCarsDecoupled,
      lampGreenSafeStop:
        this.finale.brakeEngaged && this.currentSpeed <= STOP_SPEED_EPSILON,
      lampCrimsonFault,
      gimbalRollRad: this.gimbalRollRad,
      railJoltY: this.railJoltY,
      railJoltPitch: this.railJoltPitch,
      finale: this.finale,
      transitionState: this.transitionState,
      hasTriggeredCar3Transition: this.hasTriggeredCar3Transition,
      stopHoldProgress,
      transitionVisualStage: this.transitionVisualStage,
      lastNotice: this.lastNotice,
    };
  }
}

// Module-level singleton instance outside React render cycles
let singletonController: TransitionController | null = null;

export function getLayer5TransitionController(): TransitionController {
  if (!singletonController) {
    singletonController = new TransitionController();
  }
  return singletonController;
}
