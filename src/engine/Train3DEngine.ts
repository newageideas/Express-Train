import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  CAR_NODES,
  CAR_NODE_ORDER,
  NOTE_CATALOG,
  ORBITAL_DECISIONS,
  computeFinaleEvaluation,
  computeNodeUnlockScore,
  createInitialGameState,
  gameReducer,
  getCarChassis,
  resolveActiveZoneLabel,
  type CabinId,
  type Car3Lane,
  type CarHotspotDef,
  type CarNodeId,
  type GameAction,
  type GameState,
  type PlayerTelemetry,
  type ProjectedOrbitalOption,
  type StationCarId,
  type StationDoorEvent,
  type ValveId,
} from './gameReducer';
import {
  buildWideBodyCar3D,
  type BuiltCar3D,
  type BuiltHotspot,
  type SteamPuff,
} from './Car3DBuilder';
import {
  buildHandheldFlashlightViewmodel,
  type HandheldFlashlightRig,
} from './Car1PropsBuilder';
import {
  createInitialCreatureState,
  type CreatureAIStateId,
  type CreatureState,
  type SoundEvent,
} from './CreatureAI';
import { ExteriorParallax3D } from './ExteriorParallax3D';
import { createLODBudget, type LODBudgetConfig } from './LODSystem';
import {
  DEFAULT_PLAYER_PREFERENCES,
  type NightlineSavePayload,
  type PlayerPreferences,
} from './SaveSystem';
import { StationLayer3D } from './StationLayer3D';
import { TrainAudioEngine } from './TrainAudio';
import { buildInventoryEntries } from './FinaleConsoleLogic';
import {
  STOP_SPEED_EPSILON,
  getLayer5TransitionController,
  type CabSimulationSnapshot,
  type TransitionController,
} from './TransitionController';

export interface PlayerSurvivalStatus {
  composure: number; // 0..100
  isHidden: boolean;
  flashlightOn: boolean;
  hasFlashlight: boolean;
  decoysRemaining: number;
  isDowned: boolean;
  isBlackout: boolean;
}

export type VestibuleCutsceneId =
  | 'car1_to_car2'
  | 'car2_to_car3'
  | 'car3_to_car4'
  | 'car4_to_car5'
  | 'car4_sleeper_lunge'
  | 'second_station_exit';

export interface EngineCallbacks {
  onStateChange: (state: GameState) => void;
  onTelemetry: (telemetry: PlayerTelemetry) => void;
  onOrbitalUpdate: (options: ProjectedOrbitalOption[]) => void;
  onPointerLockChange: (locked: boolean) => void;
  onAudioChange: (muted: boolean) => void;
  onStationDoorOpen?: (event: StationDoorEvent) => void;
  onSecondStationExit?: () => void;
  onCabUpdate?: (snapshot: CabSimulationSnapshot) => void;
  onOpenSurvivalJournal?: () => void;
  onOpenCabConsole?: () => void;
  onOpenNote?: (noteId: string) => void;
  onOpenTelephone?: (carId: StationCarId, ringing: boolean) => void;
  onCar4DoorOpened?: () => void;
  onCar5DoorOpened?: () => void;
  onCar4SleeperSectionEntered?: () => void;
  onVestibuleCutsceneStart?: (cutsceneId: VestibuleCutsceneId) => void;
  onCreatureUpdate?: (creature: CreatureState) => void;
  onPlayerStatusUpdate?: (status: PlayerSurvivalStatus) => void;
  onAudioCaption?: (caption: string) => void;
  onAtmosphereRequest?: (ctx: {
    carId: CarNodeId;
    creatureState: CreatureAIStateId;
    creatureCarId: CarNodeId;
    proximity: number;
    inventoryCount: number;
    playerHidden: boolean;
    tick: number;
  }) => void;
}

interface BellowsTransition {
  active: boolean;
  fromCar: CarNodeId;
  toCar: CarNodeId;
  direction: 1 | -1;
  elapsed: number;
  duration: number;
  swapped: boolean;
  startX: number;
  startZ: number;
}

interface ActivePropPickup {
  hotspot: BuiltHotspot;
  itemId: string;
  startPos: THREE.Vector3;
  elapsed: number;
  duration: number;
}

const FIXED_DT = 1 / 60;
// Slim 0.20m player collision radius + doorway corner slide-assist so players never snag at any door!
const PLAYER_RADIUS = 0.2;

export class Train3DEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private state: GameState;
  private audio = new TrainAudioEngine();

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRT: THREE.WebGLRenderTarget;
  private isSoftwareGl = false;
  private budget: LODBudgetConfig;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private cabinLightA: THREE.PointLight;
  private cabinLightB: THREE.PointLight;
  private cabinLightC: THREE.PointLight;
  private vestibuleLightRear: THREE.PointLight;
  private vestibuleLightFront: THREE.PointLight;
  private accentSpotLight: THREE.PointLight;
  private baseCabinColor = new THREE.Color(0xffdfa8);
  private baseDirIntensity = 0.88;
  private readonly desatColdColor = new THREE.Color(0x7c8a99);
  private flickerTickCooldown = 0;
  private wasFlickerDipping = false;

  private exterior: ExteriorParallax3D;
  private exteriorSpeedMult = 1.0;
  private stationLayer: StationLayer3D;
  private stationAnimElapsed = 0;
  private stationDoorSlide = 0; // 0 = closed, 1 = open
  private builtCar: BuiltCar3D;

  // Player spatial transform (deterministic fixed-step state)
  private playerX = -11.0;
  private playerZ = 0.0;
  private cameraHeight: number = 1.65;
  private yaw = -Math.PI / 2;
  private pitch = 0;
  private currentSpeed = 0;
  private currentLane: Car3Lane = 'vestibule';
  private bobPhase = 0;
  private footstepAccum = 0;
  private simTime = 0;
  private accumulator = 0;

  // Omnidirectional input state
  private keys = new Set<string>();
  private isDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerMovedDist = 0;
  private isPointerLocked = false;
  private raycaster = new THREE.Raycaster();
  private hoveredHotspot: CarHotspotDef | null = null;
  private lastHoverNdc = new THREE.Vector2(0, 0);

  // Active item pickup animations & strict duplicate-click guard
  private activePickups: ActivePropPickup[] = [];
  private collectingHotspotIds = new Set<string>();

  // Seamless Bellows Dolly Transition
  private transition: BellowsTransition = {
    active: false,
    fromCar: 'car_01',
    toCar: 'car_02',
    direction: 1,
    elapsed: 0,
    duration: 1.85,
    swapped: false,
    startX: 0,
    startZ: 0,
  };

  // Vestibule Transition & In-Car Horror Cutscene State (Car 1->2, Car 2->3, Car 3->4, Car 4 Sleeper Corridor Lunge)
  private activeVestibuleCutscene: {
    id: VestibuleCutsceneId;
    mode: 'car_swap' | 'in_car_event';
    fromCar: CarNodeId;
    toCar: CarNodeId;
  } | null = null;
  private preloadedNextCar: BuiltCar3D | null = null;
  private preloadNextCarTimer: number | null = null;
  private wasMutedBeforeCutscene = false;

  // Loop & lifecycle
  private disposed = false;
  private rafId: number | null = null;
  private pollTimer: number | null = null;
  private lastFrameTime = performance.now();
  private telemetryAccum = 0;
  private cabEmitAccum = 0;
  private orbitalPhase = 0;

  // Layer 5 Locomotive Physics & Strictly Guarded One-Shot Car 3 Transition Controller
  private cabController: TransitionController = getLayer5TransitionController();
  private cabSnapshot: CabSimulationSnapshot = this.cabController.getSnapshot();

  // Psychological Darkness, 60-Second 3-Flicker Blackout Cycle & Handheld Flashlight Systems (3D entity erased)
  private creature: CreatureState;
  private pendingSounds: SoundEvent[] = [];
  private unlockedCouplingsCache: Record<string, boolean> = {};
  private manualProximityOverride: number | null = null;
  private preferences: PlayerPreferences = { ...DEFAULT_PLAYER_PREFERENCES };
  private composure = 100;
  private isDowned = false;
  private isHidden = false;
  private flashlightOn = false;
  private decoysRemaining = 3;
  private decoyCooldown = 0;
  private flickerBurstTimer = 0;
  private forcedThreeFlickerTimer = 0;
  private countedFlickerWasDip = false;
  private wasOnPlatform = false;
  private payphoneRingCooldown = 0;
  private atmosphereTimer = 14.0;
  private captionCooldown = 0;
  private flashlight: THREE.SpotLight;
  private flashlightTarget: THREE.Object3D;
  private handFlashlight: HandheldFlashlightRig;
  private windowMoonLeft: THREE.PointLight;
  private windowMoonRight: THREE.PointLight;

  // Hybrid 60s -> 3-Flicker -> 10s Pitch-Black Blackout State Machine
  private blackoutPhase: 'lit' | 'flicker_warning' | 'blackout' | 'recovering' = 'lit';
  private blackoutTimer = 0;
  private blackoutLightScale = 1.0;
  private blackoutRumbleTimer = 0;
  private blackoutFlickerStage = 0;
  private blackoutPassDir: 1 | -1 = 1;
  private blackoutStepCursor = 0;
  private blackoutBreathPlayed = false;
  private blackoutReactiveCooldown = 0;
  private flashlightMicroFlicker = 0;

  private readonly _projVec = new THREE.Vector3();
  private readonly _camFwd = new THREE.Vector3();
  private readonly _camRight = new THREE.Vector3();
  private readonly _camUp = new THREE.Vector3();
  private readonly _toOpt = new THREE.Vector3();
  private readonly _worldPos = new THREE.Vector3();
  private readonly _pickupTarget = new THREE.Vector3();
  private readonly _flashTargetPos = new THREE.Vector3();
  private readonly _rayNdc = new THREE.Vector2();
  private readonly _tmpColor = new THREE.Color();

  constructor(
    container: HTMLElement,
    callbacks: EngineCallbacks,
    initialCarId: CarNodeId = 'car_01',
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.state = createInitialGameState(initialCarId);
    this.creature = createInitialCreatureState(initialCarId);

    const probeCanvas = document.createElement('canvas');
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    let rendererStr = '';
    if (probeGl) {
      const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
      if (dbg) {
        rendererStr = String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
      }
    }
    this.isSoftwareGl = /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr);
    this.budget = createLODBudget(this.isSoftwareGl);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    this.renderer.setSize(container.clientWidth || 1280, container.clientHeight || 720);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    if (!this.isSoftwareGl) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.touchAction = 'none';

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x16222c);
    this.scene.fog = new THREE.FogExp2(0x18252f, 0.021);

    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.52;

    const aspect = (container.clientWidth || 1280) / Math.max(1, container.clientHeight || 720);
    this.camera = new THREE.PerspectiveCamera(68, aspect, 0.08, 190);
    this.camera.rotation.order = 'YXZ';

    this.hemiLight = new THREE.HemisphereLight(0x5c7c94, 0x1c2820, 0.95);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xffc78a, 0.88);
    this.dirLight.position.set(16, 22, 18);
    this.scene.add(this.dirLight);

    this.cabinLightA = new THREE.PointLight(0xffdca0, 2.5, 16, 1.35);
    this.cabinLightA.position.set(-7.2, 2.55, 0.0);
    this.scene.add(this.cabinLightA);

    this.cabinLightB = new THREE.PointLight(0xffdca0, 2.5, 16, 1.35);
    this.cabinLightB.position.set(0.0, 2.55, 0.0);
    this.scene.add(this.cabinLightB);

    this.cabinLightC = new THREE.PointLight(0xffdca0, 2.5, 16, 1.35);
    this.cabinLightC.position.set(7.2, 2.55, 0.0);
    this.scene.add(this.cabinLightC);

    // Dedicated End-Vestibule Flicker PointLights illuminating the bulkhead square windows & bellows thresholds
    this.vestibuleLightRear = new THREE.PointLight(0xffd796, 1.85, 8.5, 1.5);
    this.vestibuleLightRear.position.set(-11.35, 2.55, 0.0);
    this.scene.add(this.vestibuleLightRear);

    this.vestibuleLightFront = new THREE.PointLight(0xffd796, 1.85, 8.5, 1.5);
    this.vestibuleLightFront.position.set(11.35, 2.55, 0.0);
    this.scene.add(this.vestibuleLightFront);

    this.accentSpotLight = new THREE.PointLight(0xf97316, 0, 11, 1.5);
    this.accentSpotLight.position.set(-5.3, 1.05, 0);
    this.scene.add(this.accentSpotLight);

    this.exterior = new ExteriorParallax3D();
    this.scene.add(this.exterior.group);

    this.stationLayer = new StationLayer3D(this.isSoftwareGl);
    this.scene.add(this.stationLayer.group);

    // Subtle natural moonlight/snowlight exterior window spill lights (active during pitch-black power outages)
    this.windowMoonLeft = new THREE.PointLight(0x7ca2cc, 0, 2.85, 1.9);
    this.windowMoonLeft.position.set(0, 1.48, -2.02);
    this.scene.add(this.windowMoonLeft);

    this.windowMoonRight = new THREE.PointLight(0x7ca2cc, 0, 2.85, 1.9);
    this.windowMoonRight.position.set(0, 1.48, 2.02);
    this.scene.add(this.windowMoonRight);

    this.flashlight = new THREE.SpotLight(0xfff1d6, 0, 22, Math.PI / 4.8, 0.52, 1.35);
    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlight);
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Real 3D first-person handheld metallic flashlight viewmodel + soft volumetric dust shaft cone
    this.handFlashlight = buildHandheldFlashlightViewmodel();
    this.scene.add(this.handFlashlight.group);

    const startX = initialCarId === 'car_05' ? -3.8 : -11.0;
    this.builtCar = this.loadCarGeometry(initialCarId, startX, 0.0, -Math.PI / 2);

    this.cabController.setHooks({
      onDetentSnap: () => this.audio.playDetentSnap(),
      onLatchClunk: () => this.audio.playLatchClunk(),
      onPneumaticUnlock: () => this.audio.playPneumaticUnlock(),
      onBrakePipeHiss: () => this.audio.playBrakePipeHiss(),
      onCouplerRelease: () => this.audio.playCouplerRelease(),
      onEmergencyBrake: () => {
        this.audio.playEmergencyBrake();
        this.audio.setTrainHalted(true);
      },
      onHornStart: () => this.audio.playLocomotiveHorn(),
      onSandingToggle: (on) => this.audio.playSandingHiss(on),
      onCar3TransitionSequence: () => {
        this.teleportToStationDoor('car_03', true);
      },
    });
    this.cabController.syncInventory(buildInventoryEntries(this.state.inventory));
    this.cabSnapshot = this.cabController.getSnapshot();

    this.bindEvents();
    this.callbacks.onStateChange(this.state);
    this.callbacks.onCabUpdate?.(this.cabSnapshot);
    this.callbacks.onCreatureUpdate?.({ ...this.creature });
    this.emitPlayerStatus();
    this.emitTelemetry();
    this.scheduleNextFrame();
  }

  public applyPreferences(prefs: PlayerPreferences): void {
    this.preferences = { ...prefs };
  }

  public clearProximityOverride(): void {
    this.manualProximityOverride = null;
  }

  public triggerFlickerBurst(durationSec = 2.0): void {
    this.flickerBurstTimer = Math.max(this.flickerBurstTimer, durationSec);
  }

  public getCreatureState(): CreatureState {
    return { ...this.creature };
  }

  public getPlayerSurvivalStatus(): PlayerSurvivalStatus {
    return {
      composure: 100,
      isHidden: this.isHidden,
      flashlightOn: this.flashlightOn && this.state.inventory.includes('flashlight'),
      hasFlashlight: this.state.inventory.includes('flashlight'),
      decoysRemaining: this.decoysRemaining,
      isDowned: false,
      isBlackout: this.blackoutPhase === 'blackout',
    };
  }

  /** Immediately triggers the 3-flicker warning -> 10-second pitch-black power outage sequence */
  public triggerBlackoutCycle(): void {
    if (this.blackoutPhase === 'flicker_warning' || this.blackoutPhase === 'blackout') return;
    this.blackoutPhase = 'flicker_warning';
    this.blackoutTimer = 0;
    this.blackoutFlickerStage = 0;
    this.blackoutStepCursor = 0;
    this.blackoutBreathPlayed = false;
    this.blackoutPassDir = this.blackoutPassDir === 1 ? -1 : 1;
  }

  private resetBlackoutState(): void {
    this.blackoutPhase = 'lit';
    this.blackoutTimer = 0;
    this.blackoutLightScale = 1.0;
    this.blackoutRumbleTimer = 0;
    this.blackoutFlickerStage = 0;
    this.blackoutStepCursor = 0;
    this.blackoutBreathPlayed = false;
    this.blackoutReactiveCooldown = 0;
    this.flashlightMicroFlicker = 0;
    this.audio.setBlackoutMode(false);
    this.emitPlayerStatus();
  }

  private emitPlayerStatus(): void {
    this.callbacks.onPlayerStatusUpdate?.(this.getPlayerSurvivalStatus());
  }

  private emitCaption(text: string, force = false): void {
    if (!force && this.captionCooldown > 0) return;
    this.captionCooldown = force ? 1.2 : 2.6;
    this.callbacks.onAudioCaption?.(text);
  }

  public toggleFlashlight(): void {
    if (!this.state.inventory.includes('flashlight')) {
      this.dispatch({
        type: 'SET_MESSAGE',
        message: 'You have not collected the metallic flashlight yet (Car 01).',
      });
      return;
    }
    this.audio.start();
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick(this.flashlightOn);
    this.emitPlayerStatus();
  }

  public tossDistractionCoin(): void {
    if (this.state.paused || this.transition.active || this.isDowned) return;
    if (this.decoyCooldown > 0) return;
    if (this.decoysRemaining <= 0) {
      this.dispatch({
        type: 'SET_MESSAGE',
        message: 'No brass decoy tokens remaining.',
      });
      return;
    }
    this.audio.start();
    this.decoysRemaining -= 1;
    this.decoyCooldown = 1.6;
    const chassis = getCarChassis(this.state.currentNodeId);
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const landX = Math.max(
      -(chassis.halfLength - 1.2),
      Math.min(chassis.halfLength - 1.2, this.playerX + fwdX * 5.2),
    );
    const landZ = Math.max(
      -(chassis.halfWidth - 0.45),
      Math.min(chassis.halfWidth - 0.45, this.playerZ + fwdZ * 5.2),
    );
    this.pendingSounds.push({
      carId: this.state.currentNodeId,
      x: landX,
      z: landZ,
      loudness: 84,
      kind: 'decoy',
      tick: this.state.tick,
    });
    this.audio.playDecoyToss();
    this.emitCaption('[A brass token clatters down the aisle]', true);
    this.dispatch({
      type: 'SET_MESSAGE',
      message: `Tossed distraction token (${this.decoysRemaining} remaining).`,
    });
    this.emitPlayerStatus();
  }

  public exportSavePayload(): NightlineSavePayload {
    const snap = this.cabController.getSnapshot();
    return {
      version: 2,
      savedAtIso: new Date().toISOString(),
      gameState: structuredClone(this.state),
      player: {
        carId: this.state.currentNodeId,
        x: Math.round(this.playerX * 100) / 100,
        z: Math.round(this.playerZ * 100) / 100,
        yaw: Math.round(this.yaw * 1000) / 1000,
        composure: Math.round(this.composure),
        flashlightOn: this.flashlightOn,
        decoysRemaining: this.decoysRemaining,
      },
      creature: structuredClone(this.creature),
      cabCode: {
        codeLeft: snap.finale.codeLeft,
        codeRight: snap.finale.codeRight,
        codeVerified: snap.finale.codeVerified,
      },
    };
  }

  public restoreSavePayload(save: NightlineSavePayload): void {
    this.transition.active = false;
    this.manualProximityOverride = null;
    this.pendingSounds.length = 0;
    this.isDowned = false;
    this.composure = Math.max(25, Math.min(100, save.player.composure));
    this.flashlightOn = Boolean(save.player.flashlightOn);
    this.decoysRemaining = Math.max(0, Math.min(5, save.player.decoysRemaining));
    this.creature = structuredClone(save.creature);

    const restoredGameState = structuredClone(save.gameState);
    restoredGameState.paused = false;
    this.state = gameReducer(this.state, {
      type: 'RESTORE_STATE',
      state: restoredGameState,
    });

    this.stationAnimElapsed = 0;
    this.stationDoorSlide = this.state.station.phase === 'active' ? 1 : 0;
    this.exterior.setStarboardOccluded(this.state.station.phase !== 'closed');
    this.audio.setStationMode(this.state.station.phase !== 'closed');
    this.audio.setTrainHalted(this.state.trainHalted);

    const targetCar = this.state.currentNodeId;
    this.builtCar = this.loadCarGeometry(
      targetCar,
      save.player.x,
      save.player.z,
      save.player.yaw,
    );
    this.audio.setSteamValveLevel(
      this.state.car3.valvesBledCount,
      targetCar === 'car_03',
    );
    this.cabController.syncInventory(buildInventoryEntries(this.state.inventory));
    if (save.cabCode) {
      this.cabController.setCombinationCode(save.cabCode.codeLeft, save.cabCode.codeRight);
    }
    this.cabSnapshot = this.cabController.getSnapshot();
    this.callbacks.onCabUpdate?.(this.cabSnapshot);
    this.callbacks.onStateChange(this.state);
    this.callbacks.onCreatureUpdate?.({ ...this.creature });
    this.emitPlayerStatus();
    this.emitTelemetry();
  }

  public resetNewJourney(): void {
    this.dispatch({ type: 'RESET_JOURNEY' });
  }

  public recoverFromDowned(): void {
    this.isDowned = false;
    this.composure = 80;
    this.creature.aiState = 'RETREATING';
    this.creature.attackCooldown = 9.0;
    this.creature.attackWindup = 0;
    this.creature.stateTimer = 0;
    if (this.state.paused) {
      this.state = gameReducer(this.state, { type: 'TOGGLE_PAUSE' });
    }
    this.callbacks.onStateChange(this.state);
    this.callbacks.onCreatureUpdate?.({ ...this.creature });
    this.emitPlayerStatus();
  }

  public getCabController(): TransitionController {
    return this.cabController;
  }

  public jumpToCar5Cab(): void {
    if (this.state.currentNodeId !== 'car_05') {
      this.dispatch({ type: 'JUMP_CAR', targetNodeId: 'car_05' });
    }
    this.transition.active = false;
    this.playerX = -3.8;
    this.playerZ = 0.0;
    this.cameraHeight = 1.65;
    this.yaw = -Math.PI / 2;
    this.pitch = -0.02;
    this.emitTelemetry();
  }

  public getState(): GameState {
    return this.state;
  }

  public dispatch(action: GameAction): void {
    const prevCar = this.state.currentNodeId;
    const prevInvCount = this.state.inventory.length;
    const prevDecision = this.state.activeDecisionId;
    const prevHalted = this.state.trainHalted;

    this.state = gameReducer(this.state, action);

    if (action.type === 'RESET_JOURNEY') {
      this.transition.active = false;
      this.exteriorSpeedMult = 1.0;
      this.exterior.setSpeedMultiplier(1.0);
      this.exterior.setStarboardOccluded(false);
      this.stationAnimElapsed = 0;
      this.stationDoorSlide = 0;
      this.wasOnPlatform = false;
      this.audio.setStationMode(false);
      this.audio.setTrainHalted(false);
      this.resetBlackoutState();
      this.creature = createInitialCreatureState('car_01');
      this.pendingSounds.length = 0;
      this.unlockedCouplingsCache = {};
      this.manualProximityOverride = null;
      this.composure = 100;
      this.isDowned = false;
      this.isHidden = false;
      this.flashlightOn = false;
      this.decoysRemaining = 3;
      this.atmosphereTimer = 14.0;
      this.cabController.syncInventory([]);
      this.cabController.setCombinationCode(0, 0);
      this.builtCar = this.loadCarGeometry('car_01', -11.0, 0.0, -Math.PI / 2);
      this.callbacks.onCreatureUpdate?.({ ...this.creature });
      this.emitPlayerStatus();
    }

    if (action.type === 'SET_ENTITY_PROXIMITY') {
      this.manualProximityOverride = Math.max(0, Math.min(1, action.value));
    }

    if (action.type === 'COLLECT_ITEM' && this.state.inventory.length > prevInvCount) {
      this.audio.playOrbitalSelect();
      this.syncCollectedItemMeshes();
      if (action.itemId === 'flashlight') {
        this.flashlightOn = true;
      }
      this.pendingSounds.push({
        carId: this.state.currentNodeId,
        x: this.playerX,
        z: this.playerZ,
        loudness: action.itemId === 'gramophone_note_c2' ? 58 : 26,
        kind: action.itemId === 'gramophone_note_c2' ? 'gramophone' : 'interaction',
        tick: this.state.tick,
      });
      this.emitPlayerStatus();
    }

    if (action.type === 'INSPECT_PILLOW') {
      this.audio.playOrbitalSelect();
      this.syncCollectedItemMeshes();
    }

    if (action.type === 'TOGGLE_CABIN_DOOR') {
      this.audio.playSlidingDoor();
      this.pendingSounds.push({
        carId: this.state.currentNodeId,
        x: this.playerX,
        z: this.playerZ,
        loudness: 52,
        kind: 'door',
        tick: this.state.tick,
      });
    }

    if (action.type === 'TOGGLE_VALVE') {
      const openNow = this.state.car3.valves[action.valveId];
      this.audio.playValveBurst(openNow);
      this.audio.setSteamValveLevel(
        this.state.car3.valvesBledCount,
        this.state.currentNodeId === 'car_03',
      );
      this.pendingSounds.push({
        carId: this.state.currentNodeId,
        x: this.playerX,
        z: this.playerZ,
        loudness: this.state.flags.car3ElectricalSurge ? 82 : 74,
        kind: 'valve',
        tick: this.state.tick,
      });
      if (this.state.flags.car3ElectricalSurge) {
        this.flickerBurstTimer = 2.4;
        this.emitCaption('[Boiler over-pressure trips the overhead breakers]', true);
      }
      this.syncCar3Visuals();
    }

    if (action.type === 'ACTIVATE_FINALE_CONSOLE' && this.state.finaleEnding) {
      if (this.state.trainHalted && !prevHalted) {
        this.audio.playEmergencyBrake();
        this.audio.setTrainHalted(true);
      } else {
        this.audio.playOrbitalSelect();
      }
    }

    if (action.type === 'OPEN_DECISION' && this.state.activeDecisionId && !prevDecision) {
      this.audio.playOrbitalOpen();
      this.orbitalPhase = 0;
    }

    if (action.type === 'SELECT_ORBITAL_OPTION') {
      this.audio.playOrbitalSelect();
      this.syncCollectedItemMeshes();
    }

    if (action.type === 'TRIGGER_STATION_DOOR') {
      const carKey = this.state.station.activeCarId;
      const phase = this.state.station.phase;
      if (carKey && (phase === 'opening' || phase === 'closing')) {
        this.audio.start();
        this.stationAnimElapsed = 0;
        this.audio.playStationPneumaticHiss(phase === 'opening');
        this.pendingSounds.push({
          carId: carKey,
          x: 11.2,
          z: 1.5,
          loudness: 68,
          kind: 'door',
          tick: this.state.tick,
        });
        if (phase === 'opening') {
          this.audio.setStationMode(true);
          this.exterior.setStarboardOccluded(true);
          this.stationLayer.configureForCar(
            carKey,
            this.state.station.payphoneSolved[carKey],
            this.state.hasSprintShoes,
          );
        } else {
          // Ensure player is stepped back inside the vestibule threshold before doors seal
          const ch = getCarChassis(carKey);
          if (this.playerZ > ch.halfWidth - 0.35) {
            this.playerX = 11.2;
            this.playerZ = ch.halfWidth - 0.55;
            this.yaw = Math.PI; // Look out across the closing door toward the flickering platform silhouette!
          }
        }
        const stationName = carKey === 'car_02' ? 'Ashen Junction' : 'Cinder Siding';
        const evt: StationDoorEvent = {
          carId: carKey,
          phase,
          stationName,
          payphoneSolved: this.state.station.payphoneSolved[carKey],
          tick: this.state.tick,
        };
        this.callbacks.onStationDoorOpen?.(evt);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('train:stationDoorOpen', { detail: evt }));
        }
      }
    }

    if (
      action.type === 'TRIGGER_CAR3_STATION_STOP' &&
      this.state.station.hasStoppedAtCar3Station &&
      this.state.station.phase === 'opening' &&
      this.state.station.activeCarId === 'car_03'
    ) {
      // One-time deceleration brake-screech cue + flush subway side door sliding open
      this.audio.start();
      this.stationAnimElapsed = 0;
      this.audio.playBrakeScreechToHalt();
      this.audio.setStationMode(true);
      this.exterior.setStarboardOccluded(true);
      this.stationLayer.configureForCar(
        'car_03',
        this.state.station.payphoneSolved.car_03,
        this.state.hasSprintShoes,
      );
      const evt: StationDoorEvent = {
        carId: 'car_03',
        phase: 'opening',
        stationName: 'Cinder Siding',
        payphoneSolved: this.state.station.payphoneSolved.car_03,
        tick: this.state.tick,
      };
      this.callbacks.onStationDoorOpen?.(evt);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('train:stationDoorOpen', { detail: evt }));
      }
    }

    if (action.type === 'COLLECT_SPRINT_SHOES') {
      this.audio.playOrbitalSelect();
      this.stationLayer.setSprintShoesCollected(true);
    }

    if (action.type === 'INTERACT_STATION_PAYPHONE') {
      this.audio.playPayphoneChime();
      this.pendingSounds.push({
        carId: this.state.currentNodeId,
        x: 11.2,
        z: 1.5,
        loudness: 64,
        kind: 'interaction',
        tick: this.state.tick,
      });
      this.syncCollectedItemMeshes();
    }

    if (action.type === 'JUMP_CAR' && this.state.currentNodeId !== prevCar) {
      this.transition.active = false;
      this.stationAnimElapsed = 0;
      this.stationDoorSlide = 0;
      this.exterior.setStarboardOccluded(false);
      this.audio.setStationMode(false);
      const target = this.state.currentNodeId;
      const spawnX = target === 'car_05' ? -9.2 : -11.0;
      const spawnZ = target === 'car_04' ? 1.25 : 0.0;
      this.builtCar = this.loadCarGeometry(target, spawnX, spawnZ, -Math.PI / 2);
      this.audio.setSteamValveLevel(
        this.state.car3.valvesBledCount,
        target === 'car_03',
      );
    }

    // Keep Layer 5 Combinatorial Finale Console inventory score strictly synchronized
    this.cabController.syncInventory(buildInventoryEntries(this.state.inventory));
    this.cabSnapshot = this.cabController.getSnapshot();
    this.callbacks.onCabUpdate?.(this.cabSnapshot);

    this.audio.setEntityProximity(this.state.entityProximity);
    this.audio.setSensoryStrip(this.state.sensoryStripLevel);
    this.syncDoorIndicator();
    this.callbacks.onStateChange(this.state);
    this.emitTelemetry();
  }

  public togglePause(): void {
    this.dispatch({ type: 'TOGGLE_PAUSE' });
    if (this.state.paused) {
      this.audio.stopCar2Gramophone(false);
    }
  }

  public toggleMute(): void {
    this.audio.start();
    const next = !this.audio.getMuted();
    this.audio.setMuted(next);
    this.callbacks.onAudioChange(next);
  }

  public playTelephoneDtmf(digit: string): void {
    this.audio.playTelephoneDtmf(digit);
  }

  public playTelephonePickup(): void {
    this.audio.playTelephonePickup();
  }

  public playTelephoneStatic(durationSec = 7.5): void {
    this.audio.playUnknownCallerStatic(durationSec);
  }

  public playTelephoneLaugh(): void {
    this.audio.playUnnaturalLaugh();
  }

  public playTelephoneHangup(): void {
    this.audio.playTelephoneHangup();
  }

  public playTelephoneRing(): void {
    this.audio.playPayphoneRing();
  }

  /**
   * Triggered when the player enters 5, 10, 24 (in any order) on Car 5's center keypad panel
   * between the brake and throttle levers: slams the emergency brake, halts the train, and triggers victory.
   */
  public executeStopCodeVictory(): void {
    this.audio.start();
    this.resetBlackoutState();
    this.cabController.setThrottleNotch(0);
    this.cabController.setTrainBrakeMode('EMERGENCY');
    this.cabController.setIndependentBrake(1);
    this.audio.playBrakeScreechToHalt();
    this.audio.playEmergencyBrake();
    this.audio.setTrainHalted(true);
    this.exteriorSpeedMult = 0;
    this.exterior.setSpeedMultiplier(0);
    this.dispatch({ type: 'ACTIVATE_FINALE_CONSOLE', forceOverride: true });
  }

  public requestPointerLock(): void {
    this.audio.start();
    const el = this.renderer.domElement;
    if (document.pointerLockElement === el) {
      document.exitPointerLock();
    } else if (el.requestPointerLock) {
      try {
        el.requestPointerLock();
      } catch {
        // Drag look stays active in sandboxed iframes
      }
    }
  }

  public teleportCar3Lane(lane: 'catwalk' | 'crawlspace' | 'crossover'): void {
    if (this.state.currentNodeId !== 'car_03') {
      this.dispatch({ type: 'JUMP_CAR', targetNodeId: 'car_03' });
    }
    this.transition.active = false;
    if (lane === 'catwalk') {
      this.playerX = -2.2;
      this.playerZ = 1.15;
      this.cameraHeight = 1.8;
      this.yaw = -Math.PI / 2;
      this.pitch = -0.06;
    } else if (lane === 'crawlspace') {
      this.playerX = -2.2;
      this.playerZ = -1.12;
      this.cameraHeight = 0.95;
      this.yaw = -Math.PI / 2;
      this.pitch = 0.04;
    } else {
      this.playerX = -7.6;
      this.playerZ = 0.0;
      this.cameraHeight = 1.65;
      this.yaw = -Math.PI / 2;
      this.pitch = -0.04;
    }
    this.emitTelemetry();
  }

  /** Car 4 quick inspection jump (Offset Corridor, Behind Curved Bar, or Under Bunk Bed!) */
  public teleportCar4Spot(spot: 'corridor' | 'behind_bar' | 'under_berth'): void {
    if (this.state.currentNodeId !== 'car_04') {
      this.dispatch({ type: 'JUMP_CAR', targetNodeId: 'car_04' });
    }
    this.transition.active = false;
    if (spot === 'corridor') {
      this.playerX = -3.8;
      this.playerZ = 1.35;
      this.cameraHeight = 1.65;
      this.yaw = -Math.PI / 2;
      this.pitch = -0.04;
    } else if (spot === 'behind_bar') {
      this.playerX = -7.0;
      this.playerZ = -1.45;
      this.cameraHeight = 1.65;
      this.yaw = 0; // look out across the curved corner bar into the lounge
      this.pitch = -0.08;
    } else {
      this.playerX = 0.9;
      this.playerZ = -1.35;
      this.cameraHeight = 0.56;
      this.yaw = Math.PI; // look out from beneath Cabin 02 lower bunk toward the sliding door
      this.pitch = 0.04;
    }
    this.emitTelemetry();
  }

  /** Quick jump to Car 2 or Car 3 operational starboard front vestibule side door */
  public teleportToStationDoor(carId: StationCarId, autoOpen = false): void {
    if (this.state.currentNodeId !== carId) {
      this.dispatch({ type: 'JUMP_CAR', targetNodeId: carId });
    }
    this.transition.active = false;
    this.playerX = 11.2;
    this.playerZ = 0.65;
    this.cameraHeight = 1.65;
    this.yaw = Math.PI; // Facing directly toward the operational starboard side door (+Z)
    this.pitch = -0.02;
    if (autoOpen && this.state.station.phase === 'closed') {
      this.dispatch({ type: 'TRIGGER_STATION_DOOR', targetPhase: 'opening' });
    }
    this.emitTelemetry();
  }

  /** Triggers an unbroken diegetic bellows dolly transition between two adjacent cars */
  public triggerSeamlessTransition(
    fromCar: CarNodeId,
    toCar: CarNodeId,
    forceDebug = false,
  ): void {
    if (this.transition.active) return;

    if (this.state.currentNodeId !== fromCar) {
      this.dispatch({ type: 'JUMP_CAR', targetNodeId: fromCar });
    }

    const fromIdx = CAR_NODES[fromCar].index;
    const toIdx = CAR_NODES[toCar].index;
    const direction: 1 | -1 = toIdx >= fromIdx ? 1 : -1;

    if (!forceDebug && direction === 1) {
      const check = computeNodeUnlockScore(this.state, fromCar);
      if (!check.unlocked) {
        this.dispatch({
          type: 'SET_MESSAGE',
          message: `Bulkhead locked — ${check.reason}.`,
        });
        return;
      }
    }

    this.audio.start();
    this.audio.playVestibuleTransition();
    this.unlockedCouplingsCache[`${fromCar}->${toCar}`] = true;
    this.unlockedCouplingsCache[`${toCar}->${fromCar}`] = true;
    this.pendingSounds.push({
      carId: fromCar,
      x: direction * 11.4,
      z: 0,
      loudness: 62,
      kind: 'door',
      tick: this.state.tick,
    });

    const chassis = getCarChassis(fromCar);
    if (forceDebug) {
      this.playerX = direction * (chassis.halfLength - 1.45);
      this.playerZ = 0;
      this.yaw = direction === 1 ? -Math.PI / 2 : Math.PI / 2;
      this.pitch = 0;
    }

    this.transition = {
      active: true,
      fromCar,
      toCar,
      direction,
      elapsed: 0,
      duration: 1.85,
      swapped: false,
      startX: this.playerX,
      startZ: this.playerZ,
    };

    this.builtCar.bellowsSteamGroup.position.set(
      direction * (chassis.halfLength + 1.15),
      1.15,
      0,
    );
    this.builtCar.bellowsSteamGroup.visible = true;
    this.dispatch({
      type: 'SET_MESSAGE',
      message: `Cycling bellows airlock → Car 0${toIdx}: ${CAR_NODES[toCar].name}…`,
    });
  }

  /**
   * Dedicated Car 4 door-open interaction handler invoked when the player opens or walks through
   * Car 3's forward bulkhead into Car 4 (never invoked on the lateral station/outside branch).
   */
  public onCar4DoorOpened(): void {
    if (
      this.state.currentNodeId !== 'car_03' ||
      this.activeVestibuleCutscene ||
      this.transition.active
    ) {
      return;
    }
    // Never trigger on the lateral station platform exit branch
    if (this.playerZ > 1.35) return;

    const check = computeNodeUnlockScore(this.state, 'car_03');
    if (!check.unlocked) {
      this.dispatch({
        type: 'SET_MESSAGE',
        message: `Bulkhead locked — ${check.reason}.`,
      });
      return;
    }

    this.callbacks.onCar4DoorOpened?.();

    // One-time run-scoped guard: play horror transition video strictly on first Car 3 -> Car 4 transit
    if (
      !this.state.flags.transitionPlayed_car3_to_car4 &&
      this.callbacks.onVestibuleCutsceneStart
    ) {
      this.beginVestibuleVideoCutscene('car3_to_car4', 'car_03', 'car_04');
      return;
    }

    // Subsequent backtracking/re-entries skip the video and use the normal clean transition
    this.audio.setStationMode(false);
    this.exterior.setStarboardOccluded(false);
    this.triggerSeamlessTransition('car_03', 'car_04', false);
  }

  /**
   * Dedicated Car 5 door-open interaction handler invoked when the player opens or walks through
   * Car 4's forward bulkhead into Car 5 (Subway Corridor & Conductor Cab).
   */
  public onCar5DoorOpened(): void {
    if (
      this.state.currentNodeId !== 'car_04' ||
      this.activeVestibuleCutscene ||
      this.transition.active
    ) {
      return;
    }

    const check = computeNodeUnlockScore(this.state, 'car_04');
    if (!check.unlocked) {
      this.dispatch({
        type: 'SET_MESSAGE',
        message: `Bulkhead locked — ${check.reason}.`,
      });
      return;
    }

    this.callbacks.onCar5DoorOpened?.();

    // One-time run-scoped guard: play Car 5 entry horror video strictly on first Car 4 -> Car 5 transit
    if (
      !this.state.flags.transitionPlayed_car4_to_car5 &&
      this.callbacks.onVestibuleCutsceneStart
    ) {
      this.beginVestibuleVideoCutscene('car4_to_car5', 'car_04', 'car_05');
      return;
    }

    // Subsequent backtracking/re-entries skip the video and use the normal clean transition
    this.triggerSeamlessTransition('car_04', 'car_05', false);
  }

  /**
   * Dedicated Car 4 sleeper hallway trigger-volume handler.
   * Strictly guarded by persistent run-scoped flag `eventPlayed_car4_sleeper_lunge`.
   * Locks player controls and mounts the opaque 16:9 horror video while keeping Car 4 loaded in the background.
   */
  public onCar4SleeperSectionEntered(): void {
    if (
      this.state.currentNodeId !== 'car_04' ||
      this.state.flags.eventPlayed_car4_sleeper_lunge ||
      this.activeVestibuleCutscene ||
      this.transition.active ||
      !this.callbacks.onVestibuleCutsceneStart
    ) {
      return;
    }

    // Mark persistent run-scoped one-time guard immediately in the deterministic state machine
    this.state = gameReducer(this.state, {
      type: 'MARK_TRANSITION_PLAYED',
      flagKey: 'eventPlayed_car4_sleeper_lunge',
    });
    this.callbacks.onStateChange(this.state);
    this.callbacks.onCar4SleeperSectionEntered?.();

    this.activeVestibuleCutscene = {
      id: 'car4_sleeper_lunge',
      mode: 'in_car_event',
      fromCar: 'car_04',
      toCar: 'car_04',
    };
    this.keys.clear();
    this.isDragging = false;
    this.currentSpeed = 0;

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    // Silence engine ambient WebAudio while the horror video plays so the audio-visual hard cut stays crisp
    this.resetBlackoutState();
    this.wasMutedBeforeCutscene = this.audio.getMuted();
    if (!this.wasMutedBeforeCutscene) {
      this.audio.setMuted(true);
    }

    // Car 4 sleeper assets stay 100% loaded in background; mount opaque fixed full-viewport video immediately
    this.callbacks.onVestibuleCutsceneStart('car4_sleeper_lunge');
  }

  /**
   * Dedicated 2nd train-exit horror event handler.
   * Plays strictly when the player attempts to exit the train onto the station platform a 2nd time,
   * guarded by persistent run-scoped flag `eventPlayed_second_station_exit`.
   * On video end, seals the side door shut and places the player back inside the train to continue playing.
   */
  public onSecondStationExitAttempted(): void {
    const carId = this.state.currentNodeId;
    if (
      (carId !== 'car_02' && carId !== 'car_03') ||
      this.state.flags.eventPlayed_second_station_exit ||
      this.activeVestibuleCutscene ||
      this.transition.active ||
      !this.callbacks.onVestibuleCutsceneStart
    ) {
      return;
    }

    this.state = gameReducer(this.state, {
      type: 'MARK_TRANSITION_PLAYED',
      flagKey: 'eventPlayed_second_station_exit',
    });
    this.callbacks.onStateChange(this.state);
    this.callbacks.onSecondStationExit?.();

    this.activeVestibuleCutscene = {
      id: 'second_station_exit',
      mode: 'in_car_event',
      fromCar: carId,
      toCar: carId,
    };
    this.keys.clear();
    this.isDragging = false;
    this.currentSpeed = 0;
    this.audio.stopCar2Gramophone(false);
    this.resetBlackoutState();

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    // Silence engine WebAudio while the horror video plays so the door-slam hard cut stays crisp
    this.wasMutedBeforeCutscene = this.audio.getMuted();
    if (!this.wasMutedBeforeCutscene) {
      this.audio.setMuted(true);
    }

    this.callbacks.onVestibuleCutsceneStart('second_station_exit');
  }

  /**
   * Strictly invoked from forward vestibule interaction handlers (Car 1 -> 2, first-time Car 2 -> 3, first-time Car 3 -> 4).
   * Overrides the default door/bellows animation, keeps the current car mounted behind the opaque video mask,
   * and initializes the destination car's 3D assets off-screen in the background while the video plays.
   */
  private beginVestibuleVideoCutscene(
    id: VestibuleCutsceneId,
    fromCar: CarNodeId,
    toCar: CarNodeId,
  ): void {
    if (this.activeVestibuleCutscene || this.transition.active) return;

    const check = computeNodeUnlockScore(this.state, fromCar);
    if (!check.unlocked) {
      this.dispatch({
        type: 'SET_MESSAGE',
        message: `Bulkhead locked — ${check.reason}.`,
      });
      return;
    }

    // Persist one-time run-scoped guard flags in the deterministic state machine
    if (id === 'car2_to_car3') {
      this.state = gameReducer(this.state, {
        type: 'MARK_TRANSITION_PLAYED',
        flagKey: 'transitionPlayed_car2_to_car3',
      });
      this.callbacks.onStateChange(this.state);
    } else if (id === 'car3_to_car4') {
      this.state = gameReducer(this.state, {
        type: 'MARK_TRANSITION_PLAYED',
        flagKey: 'transitionPlayed_car3_to_car4',
      });
      this.callbacks.onStateChange(this.state);
    } else if (id === 'car4_to_car5') {
      this.state = gameReducer(this.state, {
        type: 'MARK_TRANSITION_PLAYED',
        flagKey: 'transitionPlayed_car4_to_car5',
      });
      this.callbacks.onStateChange(this.state);
    }

    this.audio.stopCar2Gramophone(false);
    this.resetBlackoutState();
    this.activeVestibuleCutscene = { id, mode: 'car_swap', fromCar, toCar };
    this.keys.clear();
    this.isDragging = false;
    this.currentSpeed = 0;

    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }

    // Stop station/engine audio overlap while the horror transition video plays
    this.audio.setStationMode(false);
    this.exterior.setStarboardOccluded(false);
    this.wasMutedBeforeCutscene = this.audio.getMuted();
    if (!this.wasMutedBeforeCutscene) {
      this.audio.setMuted(true);
    }

    // Mount the locked opaque fixed full-viewport video overlay immediately (current car stays mounted behind it)
    this.callbacks.onVestibuleCutsceneStart?.(id);

    // Yield one paint slice so the opaque overlay mounts & video begins cleanly, then initialize next car in background
    if (this.preloadNextCarTimer !== null) {
      window.clearTimeout(this.preloadNextCarTimer);
    }
    this.preloadNextCarTimer = window.setTimeout(() => {
      this.preloadNextCarTimer = null;
      this.preloadNextCarAssetsInBackground(toCar);
    }, 60);
  }

  /** Builds and pre-warms destination car assets invisibly in the scene without unmounting the current car yet */
  public preloadNextCarAssetsInBackground(targetCarId: CarNodeId): void {
    if (
      this.disposed ||
      this.preloadedNextCar ||
      !this.activeVestibuleCutscene ||
      this.activeVestibuleCutscene.mode !== 'car_swap' ||
      this.activeVestibuleCutscene.toCar !== targetCarId
    ) {
      return;
    }

    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const built = buildWideBodyCar3D(
      targetCarId,
      this.budget,
      maxAniso,
      this.state.inventory,
    );
    if (targetCarId === 'car_04') {
      (['cabin_01', 'cabin_02', 'cabin_03', 'cabin_04'] as CabinId[]).forEach((cid) => {
        const rig = built.cabinDoors[cid];
        if (!rig) return;
        const pos = this.state.car4.cabinDoors[cid] ? rig.openX : rig.closedX;
        rig.currentX = pos;
        rig.doorGroup.position.x = pos;
      });
    }
    built.group.visible = false;
    this.scene.add(built.group);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
    this.preloadedNextCar = built;
  }

  /**
   * Strictly bound to the vestibule / horror cutscene video's `ended` event.
   * For car swaps: unmounts source car, mounts background-initialized destination car, updates deterministic state.
   * For in-car horror events (Car 4 sleeper corridor lunge): keeps Car 4 loaded, restores player controls & audio cleanly.
   * Renders synchronously BEFORE React removes the opaque video mask (instant hard cut).
   */
  public completeVestibuleCutsceneSwap(): void {
    if (this.disposed || !this.activeVestibuleCutscene) return;

    const { id, mode, fromCar, toCar } = this.activeVestibuleCutscene;
    if (this.preloadNextCarTimer !== null) {
      window.clearTimeout(this.preloadNextCarTimer);
      this.preloadNextCarTimer = null;
    }

    // In-car horror events (Car 4 sleeper corridor / 2nd train exit): keep car mounted, restore controls & render immediately
    if (mode === 'in_car_event') {
      if (id === 'car4_sleeper_lunge') {
        this.state = gameReducer(this.state, {
          type: 'MARK_TRANSITION_PLAYED',
          flagKey: 'eventPlayed_car4_sleeper_lunge',
        });
      } else if (id === 'second_station_exit') {
        this.state = gameReducer(this.state, {
          type: 'MARK_TRANSITION_PLAYED',
          flagKey: 'eventPlayed_second_station_exit',
        });
        this.state = gameReducer(this.state, {
          type: 'SET_STATION_PHASE',
          phase: 'closed',
        });
        // Seal the station side door immediately and place the player safely back inside the train carriage
        this.stationDoorSlide = 0;
        this.stationAnimElapsed = 0;
        this.stationLayer.group.visible = false;
        if (this.builtCar.stationSideDoorPanel) {
          this.builtCar.stationSideDoorPanel.position.x = 11.2;
        }
        this.exterior.setStarboardOccluded(false);
        this.audio.setStationMode(false);
        this.wasOnPlatform = false;
        this.playerX = 11.1;
        this.playerZ = 0.0;
        this.yaw = Math.PI;
        this.pitch = -0.02;
        this.emitCaption('[The side doors slammed shut — you are locked back inside the train]', true);
      }
      if (!this.wasMutedBeforeCutscene) {
        this.audio.setMuted(false);
      }
      this.activeVestibuleCutscene = null;
      this.keys.clear();
      this.isDragging = false;
      this.currentSpeed = 0;

      // Render interior frame synchronously before React removes the opaque overlay
      this.camera.position.set(this.playerX, this.cameraHeight, this.playerZ);
      this.camera.rotation.set(this.pitch, this.yaw, 0);
      this.renderer.render(this.scene, this.camera);

      this.callbacks.onStateChange(this.state);
      this.emitTelemetry();
      return;
    }

    // Use the background-initialized destination car assets (or build immediately if video ended early)
    let nextCar = this.preloadedNextCar;
    this.preloadedNextCar = null;
    if (!nextCar || nextCar.carId !== toCar) {
      if (nextCar) {
        this.scene.remove(nextCar.group);
        nextCar.dispose();
      }
      const maxAniso = this.isSoftwareGl
        ? 1
        : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
      nextCar = buildWideBodyCar3D(
        toCar,
        this.budget,
        maxAniso,
        this.state.inventory,
      );
      this.scene.add(nextCar.group);
    }

    // Unmount source car (Car 1, Car 2, or Car 3) strictly on video end
    if (this.builtCar) {
      this.scene.remove(this.builtCar.group);
      this.builtCar.dispose();
    }

    // Advance deterministic game state to destination car & unlock coupling for Creature AI
    this.state = gameReducer(this.state, {
      type: 'COMPLETE_TRANSITION',
      targetNodeId: toCar,
    });
    if (id === 'car2_to_car3') {
      this.state = gameReducer(this.state, {
        type: 'MARK_TRANSITION_PLAYED',
        flagKey: 'transitionPlayed_car2_to_car3',
      });
    } else if (id === 'car3_to_car4') {
      this.state = gameReducer(this.state, {
        type: 'MARK_TRANSITION_PLAYED',
        flagKey: 'transitionPlayed_car3_to_car4',
      });
    } else if (id === 'car4_to_car5') {
      this.state = gameReducer(this.state, {
        type: 'MARK_TRANSITION_PLAYED',
        flagKey: 'transitionPlayed_car4_to_car5',
      });
    }
    this.unlockedCouplingsCache[`${fromCar}->${toCar}`] = true;
    this.unlockedCouplingsCache[`${toCar}->${fromCar}`] = true;

    // Cleanly close additive station platform branch if departing Car 2 or Car 3
    this.stationLayer.group.visible = false;
    this.stationDoorSlide = 0;
    this.wasOnPlatform = false;

    // Mount destination car and position player inside rear entry vestibule facing forward (Car 4 corridor sits at z = 1.15)
    nextCar.group.visible = true;
    const nextChassis = getCarChassis(toCar);
    const spawnX = -(nextChassis.halfLength - 1.55);
    const spawnZ = toCar === 'car_04' ? 1.15 : 0.0;
    this.activateBuiltCar(toCar, nextCar, spawnX, spawnZ, -Math.PI / 2);

    this.audio.setStationMode(false);
    this.exterior.setStarboardOccluded(false);
    this.audio.setSteamValveLevel(
      this.state.car3.valvesBledCount,
      toCar === 'car_03',
    );
    if (!this.wasMutedBeforeCutscene) {
      this.audio.setMuted(false);
    }
    this.activeVestibuleCutscene = null;

    // Render destination car synchronously into the WebGL backbuffer before React removes the opaque mask
    this.camera.position.set(this.playerX, this.cameraHeight, this.playerZ);
    this.camera.rotation.set(this.pitch, this.yaw, 0);
    this.renderer.render(this.scene, this.camera);

    this.callbacks.onStateChange(this.state);
    this.emitTelemetry();
  }

  private loadCarGeometry(
    carId: CarNodeId,
    spawnX: number,
    spawnZ: number,
    spawnYaw: number,
  ): BuiltCar3D {
    if (this.preloadNextCarTimer !== null) {
      window.clearTimeout(this.preloadNextCarTimer);
      this.preloadNextCarTimer = null;
    }
    if (this.preloadedNextCar) {
      this.scene.remove(this.preloadedNextCar.group);
      this.preloadedNextCar.dispose();
      this.preloadedNextCar = null;
    }
    if (this.activeVestibuleCutscene) {
      this.activeVestibuleCutscene = null;
      if (!this.wasMutedBeforeCutscene) {
        this.audio.setMuted(false);
      }
    }

    if (this.builtCar) {
      this.scene.remove(this.builtCar.group);
      this.builtCar.dispose();
    }

    const maxAniso = this.isSoftwareGl
      ? 1
      : Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    const built = buildWideBodyCar3D(
      carId,
      this.budget,
      maxAniso,
      this.state.inventory,
    );
    this.scene.add(built.group);

    return this.activateBuiltCar(carId, built, spawnX, spawnZ, spawnYaw);
  }

  private activateBuiltCar(
    carId: CarNodeId,
    built: BuiltCar3D,
    spawnX: number,
    spawnZ: number,
    spawnYaw: number,
  ): BuiltCar3D {
    if (carId !== 'car_02') {
      this.audio.stopCar2Gramophone(false);
    }
    this.playerX = spawnX;
    this.playerZ = spawnZ;
    this.yaw = spawnYaw;
    this.pitch = -0.03;
    this.cameraHeight = 1.65;

    const spec = CAR_NODES[carId];
    const preset = this.exterior.setBiome(spec.biome);
    this.scene.background = new THREE.Color(preset.skyColor);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.setHex(preset.fogColor);
      this.scene.fog.density = preset.fogDensity;
    }
    this.hemiLight.color.setHex(preset.hemiSky);
    this.hemiLight.groundColor.setHex(preset.hemiGround);
    this.dirLight.color.setHex(preset.dirColor);
    this.baseDirIntensity = preset.dirIntensity;
    this.dirLight.intensity = preset.dirIntensity;

    const cabinTint =
      carId === 'car_01'
        ? 0xffdca0
        : carId === 'car_02'
          ? 0xffd196
          : carId === 'car_03'
            ? 0xffbd7a
            : carId === 'car_04'
              ? 0xf5d49c
              : 0xf2f8ff;
    this.baseCabinColor.setHex(cabinTint);
    this.cabinLightA.color.copy(this.baseCabinColor);
    this.cabinLightB.color.copy(this.baseCabinColor);
    this.cabinLightC.color.copy(this.baseCabinColor);

    const lightZ = carId === 'car_04' ? 1.15 : 0.0;
    this.cabinLightA.position.set(-7.2, 2.55, lightZ);
    this.cabinLightB.position.set(0.0, 2.55, lightZ);
    this.cabinLightC.position.set(carId === 'car_05' ? 5.8 : 7.2, 2.55, lightZ);

    if (carId === 'car_03') {
      this.accentSpotLight.color.setHex(0xf97316);
      this.accentSpotLight.position.set(-5.3, 1.05, 0);
      this.accentSpotLight.intensity = 2.8;
    } else if (carId === 'car_02') {
      // Warm amber bar-back glow lighting up the Corner Bar's marble counter & glass liquor bottles!
      this.accentSpotLight.color.setHex(0xffb74d);
      this.accentSpotLight.position.set(7.2, 1.95, -1.1);
      this.accentSpotLight.intensity = 2.6;
    } else if (carId === 'car_05') {
      // Dim moody amber/crimson glow inside the dark conductor cab beyond the forced-open doorway
      this.accentSpotLight.color.setHex(0xff7d54);
      this.accentSpotLight.position.set(11.05, 1.48, 0);
      this.accentSpotLight.distance = 5.2;
      this.accentSpotLight.intensity = 1.05;
    } else {
      this.accentSpotLight.distance = 11;
      this.accentSpotLight.intensity = 0;
    }

    this.builtCar = built;
    this.activePickups = [];
    this.collectingHotspotIds.clear();

    // Immediately sync Car 4 sliding door visual positions to GameState (Cabin 01 open, Cabins 02–04 closed initially!)
    if (carId === 'car_04') {
      (['cabin_01', 'cabin_02', 'cabin_03', 'cabin_04'] as CabinId[]).forEach((cid) => {
        const rig = built.cabinDoors[cid];
        if (!rig) return;
        const pos = this.state.car4.cabinDoors[cid] ? rig.openX : rig.closedX;
        rig.currentX = pos;
        rig.doorGroup.position.x = pos;
      });
    }

    this.syncCar3Visuals();
    this.syncDoorIndicator();
    this.syncCollectedItemMeshes();
    return built;
  }

  private syncCollectedItemMeshes(): void {
    for (const hs of this.builtCar.hotspots) {
      if (hs.def.kind === 'item' && hs.def.itemId) {
        const collected = this.state.inventory.includes(hs.def.itemId);
        const animating = this.collectingHotspotIds.has(hs.def.id);
        hs.group.visible = !collected || animating;
        hs.hitMesh.visible = !collected && !animating;
      } else if (hs.def.kind === 'pillow' && hs.def.cabinId) {
        const inspected = this.state.car4.inspectedPillows[hs.def.cabinId];
        hs.group.visible = !inspected;
      }
    }
  }

  private syncCar3Visuals(): void {
    if (this.builtCar.carId !== 'car_03') return;
    (['valve_rear', 'valve_mid_lower', 'valve_front'] as ValveId[]).forEach((vid) => {
      const rig = this.builtCar.valves[vid];
      if (!rig) return;
      const open = this.state.car3.valves[vid];
      rig.plumeGroup.visible = open;
      rig.gaugeMat.color.setHex(open ? 0x34d399 : 0xf59e0b);
      rig.gaugeMat.emissive.setHex(open ? 0x34d399 : 0xf59e0b);
    });
  }

  private syncDoorIndicator(): void {
    const check = computeNodeUnlockScore(this.state, this.builtCar.carId);
    const hex = check.unlocked ? 0x34d399 : 0xf59e0b;
    this.builtCar.frontDoorIndicatorMat.color.setHex(hex);
    this.builtCar.frontDoorIndicatorMat.emissive.setHex(hex);

    if (this.builtCar.finaleRig) {
      const fin = computeFinaleEvaluation(this.state);
      const cHex = this.state.finaleEnding
        ? 0x34d399
        : fin.ready
          ? 0x38bdf8
          : 0xf59e0b;
      this.builtCar.finaleRig.consoleStatusMat.color.setHex(cHex);
      this.builtCar.finaleRig.consoleStatusMat.emissive.setHex(cHex);
    }
  }

  private interactWithHotspot(def: CarHotspotDef): void {
    this.audio.start();
    const spec = CAR_NODES[this.state.currentNodeId];

    if (def.kind === 'item' && def.itemId) {
      // Strictly guard against duplicate clicks / double-collection while pickup animation is in flight
      if (
        this.collectingHotspotIds.has(def.id) ||
        this.state.inventory.includes(def.itemId)
      ) {
        return;
      }

      const builtHs = this.builtCar.hotspots.find((h) => h.def.id === def.id);
      if (builtHs && builtHs.group.visible) {
        this.collectingHotspotIds.add(def.id);
        builtHs.hitMesh.visible = false;
        this.hoveredHotspot = null;
        this.audio.playOrbitalSelect();
        this.activePickups.push({
          hotspot: builtHs,
          itemId: def.itemId,
          startPos: builtHs.group.position.clone(),
          elapsed: 0,
          duration: 0.36,
        });
        return;
      }

      this.dispatch({ type: 'COLLECT_ITEM', itemId: def.itemId });
      if (NOTE_CATALOG[def.itemId]) {
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.callbacks.onOpenNote?.(def.itemId);
      }
      return;
    }

    if (def.kind === 'gramophone_player') {
      const playing = this.audio.toggleCar2Gramophone();
      this.emitCaption(
        playing
          ? '[Brass Gramophone — Mozart D-Minor Instrumental Playing]'
          : '[Brass Gramophone — Turned Off]',
        true,
      );
      if (playing) {
        this.pendingSounds.push({
          carId: 'car_02',
          x: def.position[0],
          z: def.position[2],
          loudness: 52,
          kind: 'interaction',
          tick: this.state.tick,
        });
      }
      this.emitTelemetry();
      return;
    }

    if (def.kind === 'breaker_panel') {
      this.dispatch({ type: 'RESTORE_CAR3_BREAKER' });
      this.audio.playLatchClunk();
      this.forcedThreeFlickerTimer = 2.6;
      this.audio.playDoorKnock(false);
      this.emitCaption('[Power restored — lights flicker three times… the knocking continues]', true);
      this.pendingSounds.push({
        carId: 'car_03',
        x: def.position[0],
        z: def.position[2],
        loudness: 58,
        kind: 'machinery',
        tick: this.state.tick,
      });
      return;
    }

    if (def.kind === 'valve' && def.valveId) {
      this.dispatch({ type: 'TOGGLE_VALVE', valveId: def.valveId });
      return;
    }

    if (def.kind === 'cabin_door' && def.cabinId) {
      this.dispatch({ type: 'TOGGLE_CABIN_DOOR', cabinId: def.cabinId });
      return;
    }

    if (def.kind === 'pillow' && def.cabinId) {
      const hadPillowNote = this.state.inventory.includes('pillow_note_c4');
      this.dispatch({ type: 'INSPECT_PILLOW', cabinId: def.cabinId });
      if (def.cabinId === 'cabin_01' && !hadPillowNote && NOTE_CATALOG['pillow_note_c4']) {
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.callbacks.onOpenNote?.('pillow_note_c4');
      }
      return;
    }

    if (def.kind === 'finale_console') {
      this.audio.playOrbitalOpen();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.callbacks.onOpenCabConsole?.();
      return;
    }

    if (def.kind === 'decision') {
      this.dispatch({ type: 'OPEN_DECISION', decisionId: def.decisionId });
      return;
    }

    if (def.kind === 'door_front') {
      if (!spec.nextNodeId) {
        this.audio.playOrbitalOpen();
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.callbacks.onOpenCabConsole?.();
        return;
      }
      // Strictly bind Car 1 -> Car 2 vestibule interaction to video cutscene playback, overriding default door animations
      if (
        spec.id === 'car_01' &&
        spec.nextNodeId === 'car_02' &&
        this.callbacks.onVestibuleCutsceneStart
      ) {
        this.beginVestibuleVideoCutscene('car1_to_car2', 'car_01', 'car_02');
        return;
      }
      // Strictly bind initial Car 2 -> Car 3 forward vestibule transition to one-time horror video (guarded by transitionPlayed_car2_to_car3)
      if (
        spec.id === 'car_02' &&
        spec.nextNodeId === 'car_03' &&
        !this.state.flags.transitionPlayed_car2_to_car3 &&
        this.callbacks.onVestibuleCutsceneStart
      ) {
        this.beginVestibuleVideoCutscene('car2_to_car3', 'car_02', 'car_03');
        return;
      }
      // Route Car 3 -> Car 4 forward door interaction strictly through onCar4DoorOpened (one-time guarded by transitionPlayed_car3_to_car4)
      if (spec.id === 'car_03' && spec.nextNodeId === 'car_04') {
        this.onCar4DoorOpened();
        return;
      }
      // Route Car 4 -> Car 5 forward door interaction strictly through onCar5DoorOpened (one-time guarded by transitionPlayed_car4_to_car5)
      if (spec.id === 'car_04' && spec.nextNodeId === 'car_05') {
        this.onCar5DoorOpened();
        return;
      }
      this.triggerSeamlessTransition(spec.id, spec.nextNodeId, false);
      return;
    }

    if (def.kind === 'station_door') {
      this.dispatch({ type: 'TRIGGER_STATION_DOOR' });
      return;
    }

    if (def.kind === 'station_payphone') {
      const carKey: StationCarId =
        this.state.station.activeCarId ??
        (this.state.currentNodeId === 'car_02' ? 'car_02' : 'car_03');
      this.audio.playPayphoneChime();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      if (this.callbacks.onOpenTelephone) {
        this.callbacks.onOpenTelephone(carKey, !this.state.unknownCallerHeard);
      } else {
        this.dispatch({ type: 'INTERACT_STATION_PAYPHONE' });
      }
      return;
    }

    if (def.kind === 'station_sprint_shoes') {
      this.dispatch({ type: 'COLLECT_SPRINT_SHOES' });
      return;
    }

    if (def.kind === 'station_journal') {
      this.audio.playOrbitalOpen();
      this.callbacks.onOpenSurvivalJournal?.();
      return;
    }

    if (def.kind === 'station_return') {
      this.dispatch({ type: 'TRIGGER_STATION_DOOR', targetPhase: 'closing' });
      return;
    }

    if (def.kind === 'door_rear') {
      if (!spec.prevNodeId) return;
      this.triggerSeamlessTransition(spec.id, spec.prevNodeId, true);
    }
  }

  private getActiveHotspots(): { def: CarHotspotDef; group: THREE.Group; hitMesh: THREE.Mesh }[] {
    if (this.state.station.phase === 'active') {
      return [...this.builtCar.hotspots, ...this.stationLayer.hotspots];
    }
    return this.builtCar.hotspots;
  }

  private findProximityHotspot(): CarHotspotDef | null {
    let best: CarHotspotDef | null = null;
    let bestDist = 2.85;
    for (const hs of this.getActiveHotspots()) {
      if (!hs.group.visible || this.collectingHotspotIds.has(hs.def.id)) continue;
      const dx = hs.def.position[0] - this.playerX;
      const dz = hs.def.position[2] - this.playerZ;
      const dist = Math.hypot(dx, dz);
      if (dist < bestDist) {
        bestDist = dist;
        best = hs.def;
      }
    }
    return best;
  }

  private raycastHotspot(ndcX: number, ndcY: number, maxDistance: number): CarHotspotDef | null {
    const allHotspots = this.getActiveHotspots();
    const targets: THREE.Object3D[] = [];
    for (const hs of allHotspots) {
      if (
        hs.group.visible &&
        hs.hitMesh.visible &&
        !this.collectingHotspotIds.has(hs.def.id)
      ) {
        targets.push(hs.hitMesh);
      }
    }
    if (targets.length === 0) return null;

    this._rayNdc.set(ndcX, ndcY);
    this.raycaster.setFromCamera(this._rayNdc, this.camera);
    const hits = this.raycaster.intersectObjects(targets, false);
    if (hits.length === 0 || hits[0].distance > maxDistance) return null;
    const hitId = hits[0].object.userData.hotspotId as string | undefined;
    if (!hitId) return null;
    const found = allHotspots.find((h) => h.def.id === hitId);
    return found ? found.def : null;
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);

    canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('dblclick', this.onDoubleClick);
  }

  private onResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    this.isPointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.callbacks.onPointerLockChange(this.isPointerLocked);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (e.button !== 0) return;
    this.audio.start();
    this.isDragging = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.pointerMovedDist = 0;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (this.activeVestibuleCutscene) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.lastHoverNdc.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1,
      );
    }

    const sens = this.preferences.mouseSensitivity;

    if (this.isPointerLocked) {
      this.yaw -= e.movementX * 0.0024 * sens;
      this.pitch = Math.max(
        -Math.PI * 0.42,
        Math.min(Math.PI * 0.42, this.pitch - e.movementY * 0.0022 * sens),
      );
      return;
    }

    if (this.isDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.pointerMovedDist += Math.hypot(dx, dy);
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.yaw -= dx * 0.0046 * sens;
      this.pitch = Math.max(
        -Math.PI * 0.42,
        Math.min(Math.PI * 0.42, this.pitch - dy * 0.0038 * sens),
      );
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    const wasClick = this.isDragging && this.pointerMovedDist < 6;
    this.isDragging = false;
    if (
      !wasClick ||
      this.state.paused ||
      this.transition.active ||
      this.activeVestibuleCutscene ||
      this.state.activeDecisionId
    ) {
      return;
    }
    // Single-click pickup on collectible 3D props (works seamlessly alongside [E] and double-click)
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndcX = this.isPointerLocked
      ? 0
      : ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = this.isPointerLocked
      ? 0
      : -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    const hit = this.raycastHotspot(ndcX, ndcY, 5.2);
    if (hit && (hit.kind === 'item' || hit.kind === 'breaker_panel' || hit.kind === 'station_payphone')) {
      this.interactWithHotspot(hit);
    }
  };

  private onDoubleClick = (e: MouseEvent): void => {
    if (this.state.paused || this.transition.active || this.activeVestibuleCutscene) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndcX = this.isPointerLocked
      ? 0
      : ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ndcY = this.isPointerLocked
      ? 0
      : -((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;

    const hit = this.raycastHotspot(ndcX, ndcY, 8.5);
    if (hit) {
      this.interactWithHotspot(hit);
    } else {
      const prox = this.findProximityHotspot();
      if (prox) this.interactWithHotspot(prox);
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (this.activeVestibuleCutscene) return;

    const code = e.code;
    this.keys.add(code);

    if (code === 'KeyE') {
      if (this.state.paused || this.transition.active) return;
      const aimed = this.raycastHotspot(0, 0, 5.2);
      const prox = aimed ?? this.hoveredHotspot ?? this.findProximityHotspot();
      if (prox) {
        this.interactWithHotspot(prox);
      }
    } else if (code === 'Space') {
      e.preventDefault();
      if (this.state.paused) return;
      if (this.state.activeDecisionId) {
        this.dispatch({ type: 'DISMISS_DECISION' });
      } else {
        this.dispatch({ type: 'OPEN_DECISION' });
      }
    } else if (code === 'Escape') {
      if (this.state.activeDecisionId) {
        this.dispatch({ type: 'DISMISS_DECISION' });
      }
    } else if (code === 'KeyF') {
      if (!this.state.paused) this.toggleFlashlight();
    } else if (code === 'KeyG') {
      if (!this.state.paused) this.tossDistractionCoin();
    } else if (code === 'KeyP') {
      this.togglePause();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  // ===========================================================================
  // DETERMINISTIC FIXED-TIMESTEP SIMULATION STEP (dt = 1/60s)
  // ===========================================================================
  private stepFixed(dt: number): void {
    if (this.activeVestibuleCutscene) return;
    this.simTime += dt;

    // Step Layer 5 Car 5 Engine Cab physics, spring-damped needles & guarded one-shot Car 3 transition
    const inCar5 = this.state.currentNodeId === 'car_05';
    const cabTransitionInFlight =
      this.cabSnapshot.transitionState === 'TRIGGERED' ||
      this.cabSnapshot.transitionVisualStage !== 'NONE';
    if (inCar5 || cabTransitionInFlight) {
      this.cabSnapshot = this.cabController.step(dt, this.simTime * 1000);
    }

    // Smooth deceleration of exterior optical-flow parallax (driven live by Car 5 cab speed when in Car 5!)
    const stationStopped = this.state.station.phase !== 'closed';
    if (inCar5) {
      this.exteriorSpeedMult = Math.max(0, this.cabSnapshot.currentSpeed / 76);
      this.audio.setTrainHalted(this.cabSnapshot.currentSpeed <= STOP_SPEED_EPSILON);
    } else {
      const targetSpeedMult =
        this.state.trainHalted || stationStopped ? 0.0 : 1.0;
      const decelRate = stationStopped ? 1.85 : 0.9;
      this.exteriorSpeedMult +=
        (targetSpeedMult - this.exteriorSpeedMult) * Math.min(1, decelRate * dt);
    }
    this.exterior.setSpeedMultiplier(this.exteriorSpeedMult);

    // Advance Car 2 / Car 3 Additive Station Layer Door Cycle
    this.stepStationSequence(dt);

    if (this.transition.active) {
      this.exterior.update(dt, 0);
      this.stepBellowsTransition(dt);
      this.updateVisualAnimations(dt);
      return;
    }

    const chassis = getCarChassis(this.state.currentNodeId);

    // Check if player is inside any Car 4 crawlable under-berth hiding zone!
    let insideUnderBerth = false;
    if (this.state.currentNodeId === 'car_04') {
      for (const zBox of this.builtCar.underBerthZones) {
        if (
          this.playerX >= zBox.minX &&
          this.playerX <= zBox.maxX &&
          this.playerZ >= zBox.minZ &&
          this.playerZ <= zBox.maxZ
        ) {
          insideUnderBerth = true;
          break;
        }
      }
    }

    // Determine active spatial lane
    let lane: Car3Lane = 'crossover';
    if (this.playerZ > chassis.halfWidth) {
      lane = 'station_platform';
    } else if (insideUnderBerth) {
      lane = 'under_berth';
    } else if (Math.abs(this.playerX) >= chassis.cabinHalfLength) {
      lane = 'vestibule';
    } else if (this.state.currentNodeId === 'car_03') {
      if (this.playerX > -6.0 && this.playerX < 6.0 && this.playerZ > 0.62) {
        lane = 'catwalk';
      } else if (this.playerX > -5.6 && this.playerX < 5.6 && this.playerZ < -0.62) {
        lane = 'crawlspace';
      } else {
        lane = 'crossover';
      }
    }
    this.currentLane = lane;

    // Manual crouch toggle (hold C or Left Ctrl) or automatic crawlspace/under-bed eye height!
    const manualCrouch = this.keys.has('KeyC') || this.keys.has('ControlLeft');
    const targetEyeY =
      lane === 'under_berth'
        ? chassis.eyeHeightUnderBerth
        : lane === 'crawlspace' || manualCrouch
          ? chassis.eyeHeightCrawlspace
          : lane === 'catwalk'
            ? chassis.eyeHeightCatwalk
            : chassis.eyeHeightStanding;

    this.cameraHeight += (targetEyeY - this.cameraHeight) * Math.min(1, 9.5 * dt);
    this.audio.setCrawlspaceMuffle(
      lane === 'crawlspace' || lane === 'under_berth',
    );

    // Movement velocity (Shift sprint along unobstructed wide-body corridors!)
    let moveFwd = 0;
    let moveRight = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) moveFwd += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) moveFwd -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) moveRight += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) moveRight -= 1;

    const sprinting =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight')) &&
      lane !== 'crawlspace' &&
      lane !== 'under_berth';

    const baseMoveSpeed =
      lane === 'under_berth'
        ? 1.4
        : lane === 'crawlspace'
          ? 1.75
          : lane === 'catwalk'
            ? 3.7
            : 2.95;
    const sprintShoesMultiplier = this.state.hasSprintShoes ? 2.0 : 1.0;
    const moveSpeed =
      (sprinting ? baseMoveSpeed * 1.45 : baseMoveSpeed) * sprintShoesMultiplier;
    let movedDist = 0;
    let movedDeltaX = 0;

    if (moveFwd !== 0 || moveRight !== 0) {
      const len = Math.hypot(moveFwd, moveRight);
      const nf = moveFwd / len;
      const nr = moveRight / len;

      const fwdX = -Math.sin(this.yaw);
      const fwdZ = -Math.cos(this.yaw);
      const rightX = Math.cos(this.yaw);
      const rightZ = -Math.sin(this.yaw);

      const dx = (fwdX * nf + rightX * nr) * moveSpeed * dt;
      const dz = (fwdZ * nf + rightZ * nr) * moveSpeed * dt;

      const prevX = this.playerX;
      const prevZ = this.playerZ;
      this.resolveMove(this.playerX + dx, this.playerZ + dz, chassis);
      movedDeltaX = this.playerX - prevX;
      movedDist = Math.hypot(movedDeltaX, this.playerZ - prevZ);
      this.currentSpeed = movedDist / dt;
    } else {
      this.currentSpeed = 0;
    }

    // One-shot Car 3 lateral exit door auto-stop trigger:
    // When Car 4 access is unlocked for the first time and player nears forward end of Car 3 (X >= 8.0),
    // play brake-screech deceleration cue and slide the flush subway side door open once!
    if (
      this.state.currentNodeId === 'car_03' &&
      !this.state.station.hasStoppedAtCar3Station &&
      this.playerX >= 8.0 &&
      computeNodeUnlockScore(this.state, 'car_03').unlocked
    ) {
      this.dispatch({ type: 'TRIGGER_CAR3_STATION_STOP' });
    }

    // Walking straight ahead into the forward bulkhead in Car 3 opens Car 4's door (lateral station branch stays unaffected!)
    if (
      this.state.currentNodeId === 'car_03' &&
      !this.transition.active &&
      !this.activeVestibuleCutscene &&
      this.playerX >= chassis.halfLength - 0.52 &&
      Math.abs(this.playerZ) <= 0.95 &&
      computeNodeUnlockScore(this.state, 'car_03').unlocked
    ) {
      this.onCar4DoorOpened();
    }

    // Walking straight ahead into the forward bulkhead in Car 4 opens Car 5's door & plays the Car 5 entry horror video once
    if (
      this.state.currentNodeId === 'car_04' &&
      !this.transition.active &&
      !this.activeVestibuleCutscene &&
      this.playerX >= chassis.halfLength - 0.52 &&
      Math.abs(this.playerZ) <= 0.95 &&
      computeNodeUnlockScore(this.state, 'car_04').unlocked
    ) {
      this.onCar5DoorOpened();
    }

    // Invisible trigger volume at the entry of Car 4's sleeper corridor (one-time red-balloon / entity lunge event)
    if (
      this.state.currentNodeId === 'car_04' &&
      !this.state.flags.eventPlayed_car4_sleeper_lunge &&
      !this.transition.active &&
      !this.activeVestibuleCutscene &&
      this.playerX >= -4.35 &&
      this.playerX <= -1.6 &&
      this.playerZ >= 0.55 &&
      this.playerZ <= 1.85
    ) {
      this.onCar4SleeperSectionEntered();
    }

    // Lock optical-flow exterior UV parallax 1:1 with player movement along X (zero train mesh translation!)
    this.exterior.update(dt, movedDeltaX);

    if (this.currentSpeed > 0.25) {
      this.bobPhase +=
        dt *
        (lane === 'catwalk'
          ? 10.5
          : lane === 'crawlspace' || lane === 'under_berth'
            ? 6.0
            : sprinting
              ? 11.5
              : 8.5);
      this.footstepAccum += movedDist;
      const stride =
        lane === 'crawlspace' || lane === 'under_berth' ? 0.9 : 1.35;
      if (this.footstepAccum >= stride) {
        this.footstepAccum -= stride;
        this.audio.playFootstep(
          lane === 'catwalk'
            ? 'catwalk'
            : lane === 'crawlspace' || lane === 'under_berth'
              ? 'crawlspace'
              : 'standard',
        );
        this.pendingSounds.push({
          carId: this.state.currentNodeId,
          x: this.playerX,
          z: this.playerZ,
          loudness:
            lane === 'catwalk'
              ? 68
              : sprinting
                ? 64
                : lane === 'crawlspace' || lane === 'under_berth'
                  ? 12
                  : 34,
          kind: sprinting ? 'sprint' : 'footstep',
          tick: this.state.tick,
        });
      }
    } else {
      this.bobPhase = 0;
    }

    // Update stealth/hiding status (under-berth, Car 3 low crawlspace, or crouched inside a latched Car 4 cabin)
    let hiddenNow =
      lane === 'under_berth' ||
      (lane === 'crawlspace' && (manualCrouch || this.cameraHeight < 1.15));
    if (!hiddenNow && this.state.currentNodeId === 'car_04' && this.playerZ < 0.35 && manualCrouch) {
      const cabinBounds: { id: CabinId; minX: number; maxX: number }[] = [
        { id: 'cabin_01', minX: -5.5, maxX: -1.8 },
        { id: 'cabin_02', minX: -1.8, maxX: 1.9 },
        { id: 'cabin_03', minX: 1.9, maxX: 5.6 },
        { id: 'cabin_04', minX: 5.6, maxX: 9.3 },
      ];
      for (const cb of cabinBounds) {
        if (this.playerX >= cb.minX && this.playerX <= cb.maxX && !this.state.car4.cabinDoors[cb.id]) {
          hiddenNow = true;
          break;
        }
      }
    }
    this.isHidden = hiddenNow;

    // Synchronize sticky unsealed bulkhead map for Creature AI navigation
    for (let i = 0; i < CAR_NODE_ORDER.length - 1; i++) {
      const fromCar = CAR_NODE_ORDER[i];
      const toCar = CAR_NODE_ORDER[i + 1];
      const fwdKey = `${fromCar}->${toCar}`;
      const revKey = `${toCar}->${fromCar}`;
      if (!this.unlockedCouplingsCache[fwdKey] && computeNodeUnlockScore(this.state, fromCar).unlocked) {
        this.unlockedCouplingsCache[fwdKey] = true;
        this.unlockedCouplingsCache[revKey] = true;
      }
    }

    this.decoyCooldown = Math.max(0, this.decoyCooldown - dt);
    this.flickerBurstTimer = Math.max(0, this.flickerBurstTimer - dt);
    this.forcedThreeFlickerTimer = Math.max(0, this.forcedThreeFlickerTimer - dt);
    this.captionCooldown = Math.max(0, this.captionCooldown - dt);
    this.payphoneRingCooldown = Math.max(0, this.payphoneRingCooldown - dt);

    // Station Platform pre-touch telephone ringing + 2nd train-exit horror cutscene trigger!
    const onPlatformNow = lane === 'station_platform';
    const stationDoorOpen =
      this.state.station.phase === 'active' &&
      (this.state.currentNodeId === 'car_02' || this.state.currentNodeId === 'car_03');
    const steppingThroughExitDoorway =
      stationDoorOpen &&
      !this.wasOnPlatform &&
      this.playerZ > chassis.halfWidth - 0.1 &&
      this.playerX >= 10.5 &&
      this.playerX <= 11.9;

    if (
      (steppingThroughExitDoorway || (onPlatformNow && !this.wasOnPlatform)) &&
      this.state.stationExitCount >= 1 &&
      !this.state.flags.eventPlayed_second_station_exit &&
      !this.activeVestibuleCutscene
    ) {
      // Strictly on the 2nd attempt to exit the train: play the station door-slam horror video, then seal player back inside!
      this.dispatch({ type: 'RECORD_STATION_EXIT_STEP' });
      this.onSecondStationExitAttempted();
      return;
    }

    if (onPlatformNow && !this.wasOnPlatform) {
      this.wasOnPlatform = true;
      this.dispatch({ type: 'RECORD_STATION_EXIT_STEP' });
      this.audio.playPayphoneRing();
      this.payphoneRingCooldown = 8.5;
      this.emitCaption('[The platform payphone begins ringing out in the fog]', true);
    } else if (this.wasOnPlatform && (this.playerZ < chassis.halfWidth - 0.45 || !stationDoorOpen)) {
      // Hysteresis: only mark the player as returned inside once they step clearly back inside the carriage (or door closes)
      this.wasOnPlatform = false;
    } else if (onPlatformNow && !this.state.unknownCallerHeard && this.payphoneRingCooldown <= 0) {
      this.audio.playPayphoneRing();
      this.payphoneRingCooldown = 9.5;
    }

    // Subtle Car 4 environmental detail: on revisit, one closed sleeper door quietly slides slightly ajar on its own
    if (
      this.state.currentNodeId === 'car_04' &&
      !this.state.ajarCabinDoorId &&
      (this.state.visitCounts.car_04 ?? 0) >= 2
    ) {
      const candidate: CabinId | null = !this.state.car4.cabinDoors.cabin_03
        ? 'cabin_03'
        : !this.state.car4.cabinDoors.cabin_02
          ? 'cabin_02'
          : null;
      if (candidate) {
        this.dispatch({ type: 'SET_AJAR_CABIN_DOOR', cabinId: candidate });
        this.audio.playSlidingDoor();
      }
    }

    // =========================================================================
    // HYBRID 60-SECOND 3-FLICKER -> 10-SECOND BLACKOUT & UNSEEN DARK PRESENCE
    // (3D entity erased: horror lives in darkness, flashlight beam, and binaural dark sounds!)
    // =========================================================================
    this.blackoutRumbleTimer = Math.max(0, this.blackoutRumbleTimer - dt);
    this.blackoutReactiveCooldown = Math.max(0, this.blackoutReactiveCooldown - dt);
    this.flashlightMicroFlicker = Math.max(0, this.flashlightMicroFlicker - dt);

    const BLACKOUT_INTERVAL_SEC = 60.0;
    const BLACKOUT_WARNING_SEC = 2.3;
    const BLACKOUT_DURATION_SEC = 10.0;
    const BLACKOUT_RECOVER_SEC = 1.45;
    const PASSING_STEPS = [1.55, 2.75, 3.9, 5.0, 6.15, 7.35, 8.55];

    if (!this.transition.active && !this.activeVestibuleCutscene && !this.state.trainHalted) {
      this.blackoutTimer += dt;

      if (this.blackoutPhase === 'lit') {
        if (this.blackoutTimer >= BLACKOUT_INTERVAL_SEC) {
          this.triggerBlackoutCycle();
        }
      } else if (this.blackoutPhase === 'flicker_warning') {
        // Strictly 3 distinct warning flickers + relay snaps before losing power
        if (this.blackoutTimer >= 0.15 && this.blackoutFlickerStage < 1) {
          this.blackoutFlickerStage = 1;
          this.audio.playLightFlickerTick(0.85);
        } else if (this.blackoutTimer >= 0.85 && this.blackoutFlickerStage < 2) {
          this.blackoutFlickerStage = 2;
          this.audio.playLightFlickerTick(0.95);
        } else if (this.blackoutTimer >= 1.56 && this.blackoutFlickerStage < 3) {
          this.blackoutFlickerStage = 3;
          this.audio.playLightFlickerTick(1.0);
        }
        if (this.blackoutTimer >= BLACKOUT_WARNING_SEC) {
          this.blackoutPhase = 'blackout';
          this.blackoutTimer = 0;
          this.blackoutRumbleTimer = 1.85;
          this.blackoutStepCursor = 0;
          this.blackoutBreathPlayed = false;
          this.blackoutReactiveCooldown = 1.8;
          this.audio.playPowerLossRumble();
          this.audio.setBlackoutMode(true);
          this.emitPlayerStatus();
        }
      } else if (this.blackoutPhase === 'blackout') {
        // Slow, deliberate stereo-panned phantom footsteps walking past the player in pitch darkness
        if (
          this.blackoutStepCursor < PASSING_STEPS.length &&
          this.blackoutTimer >= PASSING_STEPS[this.blackoutStepCursor]
        ) {
          const progress = this.blackoutStepCursor / Math.max(1, PASSING_STEPS.length - 1);
          const pan = (progress * 1.84 - 0.92) * this.blackoutPassDir;
          const closeness = 1.0 - Math.abs(progress - 0.5) * 1.65;
          this.audio.playBlackoutPassingStep(pan, Math.max(0.15, closeness));
          // When unseen footsteps pass right beside the player, briefly jitter the flashlight beam!
          if (closeness > 0.72) {
            this.flashlightMicroFlicker = 0.28;
          }
          this.blackoutStepCursor += 1;
        }

        // Intimate close-ear cold breath / cloth brush right as the unseen walker passes beside you
        if (!this.blackoutBreathPlayed && this.blackoutTimer >= 5.35) {
          this.blackoutBreathPlayed = true;
          this.audio.playDarkCreakOrBrush(this.blackoutPassDir * 0.42, 'breath');
        }

        // Reactive psychological creaks/knocks when the player moves or clicks things in the dark
        const playerActiveInDark =
          this.currentSpeed > 0.35 || this.pendingSounds.length > 0;
        if (
          playerActiveInDark &&
          this.blackoutTimer > 1.2 &&
          this.blackoutTimer < 9.1 &&
          this.blackoutReactiveCooldown <= 0
        ) {
          const reactivePan = ((this.state.tick % 5) - 2) * 0.42;
          const kind = this.pendingSounds.length > 0 ? 'knock' : 'creak';
          this.audio.playDarkCreakOrBrush(reactivePan, kind);
          this.blackoutReactiveCooldown = 2.6;
        }

        if (this.blackoutTimer >= BLACKOUT_DURATION_SEC) {
          this.blackoutPhase = 'recovering';
          this.blackoutTimer = 0;
          this.audio.playPowerRestoreSurge();
          this.audio.setBlackoutMode(false);
          this.emitPlayerStatus();
        }
      } else if (this.blackoutPhase === 'recovering') {
        if (this.blackoutTimer >= BLACKOUT_RECOVER_SEC) {
          this.blackoutPhase = 'lit';
          this.blackoutTimer = 0;
        }
      }
    }

    // Keep dormant creature state untouched (3D entity erased) & clear pending interaction cues
    this.creature.aiState = 'DORMANT';
    this.creature.derivedProximity = this.blackoutPhase === 'blackout' ? 0.68 : 0.14;
    this.pendingSounds.length = 0;
    this.composure = 100;
    this.isDowned = false;

    // Periodic non-blocking atmospheric PA / psychological cue hook (never runs in render loop)
    this.atmosphereTimer -= dt;
    if (this.atmosphereTimer <= 0) {
      this.atmosphereTimer = 28.0;
      if (this.blackoutPhase === 'lit') {
        this.audio.playIntercomChime();
      }
      this.callbacks.onAtmosphereRequest?.({
        carId: this.state.currentNodeId,
        creatureState: 'DORMANT',
        creatureCarId: this.state.currentNodeId,
        proximity: this.state.entityProximity,
        inventoryCount: this.state.inventory.length,
        playerHidden: this.isHidden,
        tick: this.state.tick,
      });
    }

    const baseNoise =
      this.state.currentNodeId === 'car_03'
        ? 14 + this.state.car3.valvesBledCount * 11
        : 10;
    const moveNoise =
      this.currentSpeed > 0.2
        ? lane === 'catwalk'
          ? 56
          : lane === 'crawlspace' || lane === 'under_berth'
            ? 6
            : sprinting
              ? 44
              : 24
        : 0;

    this.state = gameReducer(this.state, {
      type: 'FIXED_TICK',
      dt,
      noiseLevel: baseNoise + moveNoise,
      lane,
      creatureProximity: this.manualProximityOverride ?? this.creature.derivedProximity,
    });

    this.audio.setEntityProximity(this.state.entityProximity);
    this.audio.setSensoryStrip(
      this.blackoutPhase === 'blackout'
        ? 0.85
        : this.blackoutPhase === 'flicker_warning'
          ? 0.42
          : this.state.sensoryStripLevel * 0.45,
    );
    this.updateVisualAnimations(dt);
  }

  private stepStationSequence(dt: number): void {
    const phase = this.state.station.phase;
    const carKey = this.state.station.activeCarId;
    const openDuration = 1.45;
    const closeDuration = 1.6;

    let phaseProgress = 0;
    if (phase === 'opening') {
      this.stationAnimElapsed += dt;
      phaseProgress = Math.min(1, this.stationAnimElapsed / openDuration);
      this.stationDoorSlide = Math.sin(phaseProgress * Math.PI * 0.5);
      if (phaseProgress >= 1) {
        this.stationDoorSlide = 1;
        this.state = gameReducer(this.state, {
          type: 'SET_STATION_PHASE',
          phase: 'active',
        });
        this.callbacks.onStateChange(this.state);
      }
    } else if (phase === 'active') {
      this.stationDoorSlide = 1;
      phaseProgress = 1;
    } else if (phase === 'closing') {
      this.stationAnimElapsed += dt;
      phaseProgress = Math.min(1, this.stationAnimElapsed / closeDuration);
      this.stationDoorSlide = 1 - Math.sin(phaseProgress * Math.PI * 0.5);
      if (phaseProgress >= 1) {
        this.stationDoorSlide = 0;
        this.exterior.setStarboardOccluded(false);
        this.audio.setStationMode(false);
        this.state = gameReducer(this.state, {
          type: 'SET_STATION_PHASE',
          phase: 'closed',
        });
        this.callbacks.onStateChange(this.state);
      }
    } else {
      this.stationDoorSlide = 0;
    }

    // Slide Car 2 / Car 3 exterior pneumatic door leaf along its exterior track pocket (X = 11.2 -> 9.65)
    if (this.builtCar.stationSideDoorPanel) {
      this.builtCar.stationSideDoorPanel.position.x =
        11.2 - this.stationDoorSlide * 1.55;
    }
    if (this.builtCar.stationDoorIndicatorMat) {
      const isCar3 = this.builtCar.carId === 'car_03';
      const indHex = isCar3
        ? phase === 'closed'
          ? 0x7f1d1d
          : 0x334155
        : phase === 'active'
          ? 0xfbbf24
          : phase === 'opening' || phase === 'closing'
            ? 0xf97316
            : 0x34d399;
      this.builtCar.stationDoorIndicatorMat.color.setHex(indHex);
      this.builtCar.stationDoorIndicatorMat.emissive.setHex(indHex);
      this.builtCar.stationDoorIndicatorMat.emissiveIntensity =
        isCar3 && phase !== 'closed' ? 0.15 : isCar3 ? 0.45 : 1.35;
    }

    const solved = carKey ? this.state.station.payphoneSolved[carKey] : false;
    const ch = getCarChassis(this.state.currentNodeId);
    const playerOnPlatform = this.playerZ > ch.halfWidth + 0.08;
    this.stationLayer.update(
      dt,
      this.state.station.phase,
      phaseProgress,
      solved,
      playerOnPlatform,
    );
  }

  /**
   * Snag-Free Doorway Collision Resolver with Corner Slide-Assist:
   * - Respects dynamic open/closed Car 4 sliding cabin doors
   * - Opens a seamless walk-through portal at X = 10.6..11.8 onto the Additive Station Platform when Car 2 / Car 3 door is active!
   * - Gently slides players around thin door jamb corners so you NEVER get stuck at a doorway!
   */
  private resolveMove(
    nextX: number,
    nextZ: number,
    chassis: ReturnType<typeof getCarChassis>,
  ): void {
    const stationOpen =
      this.state.station.phase === 'active' &&
      (this.state.currentNodeId === 'car_02' || this.state.currentNodeId === 'car_03');

    const maxXTrain = chassis.halfLength - 0.34;
    const maxZTrain = chassis.halfWidth - 0.28;

    // When on the Additive Station Platform (Z > halfWidth - 0.25) or stepping through the open side doorway (X = 10.6..11.8):
    if (stationOpen && (this.playerZ > maxZTrain || nextZ > maxZTrain)) {
      const inPortalBand = nextX >= 10.62 && nextX <= 11.78;
      const alreadyOnPlatform = this.playerZ > chassis.halfWidth + 0.1;

      if (alreadyOnPlatform || inPortalBand) {
        // Clamp cleanly inside the stone-tiled Station Platform (X: 5.0..17.4, Z: 2.15..9.55), allowing return through X=10.62..11.78!
        let px = Math.max(5.0, Math.min(17.4, nextX));
        let pz = Math.max(-maxZTrain, Math.min(9.55, nextZ));
        // Prevent walking off the train curb outside the open 1.16m doorway span
        if (pz < chassis.halfWidth + 0.22 && (px < 10.62 || px > 11.78)) {
          if (alreadyOnPlatform) {
            pz = chassis.halfWidth + 0.22;
          } else {
            px = Math.max(10.62, Math.min(11.78, px));
          }
        }
        // Keep clear of the 3D payphone booth (13.6, 8.15), shoes bench (8.4, 6.4), and journal table (7.2, 8.35)
        const hitPhone =
          px + PLAYER_RADIUS > 13.12 &&
          px - PLAYER_RADIUS < 14.08 &&
          pz + PLAYER_RADIUS > 7.72 &&
          pz - PLAYER_RADIUS < 8.58;
        const hitBench =
          px + PLAYER_RADIUS > 7.5 &&
          px - PLAYER_RADIUS < 9.3 &&
          pz + PLAYER_RADIUS > 6.08 &&
          pz - PLAYER_RADIUS < 6.72;
        const hitJournalTable =
          px + PLAYER_RADIUS > 6.5 &&
          px - PLAYER_RADIUS < 7.9 &&
          pz + PLAYER_RADIUS > 7.98 &&
          pz - PLAYER_RADIUS < 8.72;
        if (!hitPhone && !hitBench && !hitJournalTable) {
          this.playerX = px;
          this.playerZ = pz;
        }
        return;
      }
    }

    const maxX = maxXTrain;
    const maxZ = maxZTrain;
    const cx = Math.max(-maxX, Math.min(maxX, nextX));
    const cz = Math.max(-maxZ, Math.min(maxZ, nextZ));

    const findBlockingBox = (x: number, z: number) => {
      for (const box of this.builtCar.colliders) {
        if (box.cabinDoorId && this.state.car4.cabinDoors[box.cabinDoorId]) {
          continue; // Open sliding door does not block!
        }
        if (
          x + PLAYER_RADIUS > box.minX &&
          x - PLAYER_RADIUS < box.maxX &&
          z + PLAYER_RADIUS > box.minZ &&
          z - PLAYER_RADIUS < box.maxZ
        ) {
          return box;
        }
      }
      return null;
    };

    // Resolve X axis with gentle doorway jamb slide-assist along Z
    const hitX = findBlockingBox(cx, this.playerZ);
    if (!hitX) {
      this.playerX = cx;
    } else {
      const distToMinZ = Math.abs(this.playerZ - hitX.minZ);
      const distToMaxZ = Math.abs(this.playerZ - hitX.maxZ);
      const nudge = 0.045;
      if (distToMinZ < 0.28 && !findBlockingBox(cx, this.playerZ - nudge)) {
        this.playerZ = Math.max(-maxZ, this.playerZ - nudge);
        this.playerX = cx;
      } else if (distToMaxZ < 0.28 && !findBlockingBox(cx, this.playerZ + nudge)) {
        this.playerZ = Math.min(maxZ, this.playerZ + nudge);
        this.playerX = cx;
      }
    }

    // Resolve Z axis with gentle cabin doorway slide-assist along X
    const hitZ = findBlockingBox(this.playerX, cz);
    if (!hitZ) {
      this.playerZ = cz;
    } else {
      const distToMinX = Math.abs(this.playerX - hitZ.minX);
      const distToMaxX = Math.abs(this.playerX - hitZ.maxX);
      const nudge = 0.045;
      if (distToMinX < 0.28 && !findBlockingBox(this.playerX - nudge, cz)) {
        this.playerX = Math.max(-maxX, this.playerX - nudge);
        this.playerZ = cz;
      } else if (distToMaxX < 0.28 && !findBlockingBox(this.playerX + nudge, cz)) {
        this.playerX = Math.min(maxX, this.playerX + nudge);
        this.playerZ = cz;
      }
    }
  }

  private stepBellowsTransition(dt: number): void {
    const tr = this.transition;
    tr.elapsed += dt;
    const p = Math.min(1, tr.elapsed / tr.duration);
    const chassis = getCarChassis(tr.fromCar);
    const dir = tr.direction;

    const doorOpen = Math.sin(Math.min(1, p * 2.2) * Math.PI * 0.5) * 1.15;
    if (dir === 1 && this.builtCar.frontDoorPanel) {
      this.builtCar.frontDoorPanel.position.z = tr.swapped ? 0 : doorOpen;
    } else if (dir === -1) {
      this.builtCar.rearDoorPanel.position.z = tr.swapped ? 0 : doorOpen;
    }

    if (!tr.swapped && p < 0.52) {
      const localT = p / 0.52;
      const targetX = dir * (chassis.halfLength + chassis.bellowsLength * 0.65);
      this.playerX = tr.startX + (targetX - tr.startX) * localT;
      this.playerZ = tr.startZ * (1 - localT);
    } else if (!tr.swapped && p >= 0.52) {
      tr.swapped = true;
      this.state = gameReducer(this.state, {
        type: 'COMPLETE_TRANSITION',
        targetNodeId: tr.toCar,
      });
      const nextChassis = getCarChassis(tr.toCar);
      const entryX = -dir * (nextChassis.halfLength + nextChassis.bellowsLength * 0.55);
      const preserveYaw = this.yaw;
      const preservePitch = this.pitch;
      this.builtCar = this.loadCarGeometry(tr.toCar, entryX, 0, preserveYaw);
      this.pitch = preservePitch;
      this.builtCar.bellowsSteamGroup.position.set(
        -dir * (nextChassis.halfLength + 0.6),
        1.15,
        0,
      );
      this.builtCar.bellowsSteamGroup.visible = true;
      this.audio.setSteamValveLevel(
        this.state.car3.valvesBledCount,
        tr.toCar === 'car_03',
      );
      this.callbacks.onStateChange(this.state);
    } else {
      const localT = (p - 0.52) / 0.48;
      const nextChassis = getCarChassis(tr.toCar);
      const entryX = -dir * (nextChassis.halfLength + nextChassis.bellowsLength * 0.55);
      const destX = -dir * (nextChassis.halfLength - 1.55);
      const destZ = tr.toCar === 'car_04' ? 1.15 : 0;
      const ease = 1 - Math.pow(1 - localT, 2);
      this.playerX = entryX + (destX - entryX) * ease;
      this.playerZ = destZ * ease;
      const exitDoor = (1 - ease) * 1.15;
      if (dir === 1) {
        this.builtCar.rearDoorPanel.position.z = exitDoor;
      } else if (this.builtCar.frontDoorPanel) {
        this.builtCar.frontDoorPanel.position.z = exitDoor;
      }
    }

    this.animateSteamPuffs(this.builtCar.bellowsSteamPuffs, dt, 1.0);

    if (p >= 1) {
      this.builtCar.bellowsSteamGroup.visible = false;
      if (this.builtCar.frontDoorPanel) this.builtCar.frontDoorPanel.position.z = 0;
      this.builtCar.rearDoorPanel.position.z = 0;
      tr.active = false;
      this.emitTelemetry();
    }
  }

  private animateSteamPuffs(puffs: SteamPuff[], dt: number, intensity: number): void {
    for (const puff of puffs) {
      puff.phase = (puff.phase + dt * puff.speed) % 1;
      const t = puff.phase;
      puff.sprite.position.set(
        puff.driftX * t,
        t * puff.maxHeight,
        puff.driftZ * t,
      );
      const sc = 0.45 + t * 1.35;
      puff.sprite.scale.set(sc, sc, 1);
      puff.sprite.material.opacity = Math.sin(t * Math.PI) * 0.68 * intensity;
    }
  }

  private updateVisualAnimations(dt: number): void {
    // Animate hotspot markers: grounded Car 1 props remain still, Master Key floats/rotates subtly, other markers spin
    for (const hs of this.builtCar.hotspots) {
      if (!hs.group.visible || this.collectingHotspotIds.has(hs.def.id)) continue;
      if (hs.propAnimationMode === 'grounded') continue;
      if (hs.propAnimationMode === 'floating_key') {
        const target = hs.propRoot ?? hs.group;
        target.rotation.y += dt * 0.72;
        target.position.y = Math.sin(this.simTime * 1.8) * 0.026;
        continue;
      }
      hs.coreMesh.rotation.y += dt * 1.4;
      hs.ringMesh.rotation.z -= dt * 0.9;
    }

    // Step active smooth prop pickup animations (lift toward hand/camera, gentle scale-down, despawn & dispatch)
    if (this.activePickups.length > 0) {
      this.camera.getWorldDirection(this._camFwd);
      this._camRight.crossVectors(this._camFwd, this.camera.up).normalize();
      this._camUp.crossVectors(this._camRight, this._camFwd).normalize();
      this._pickupTarget
        .copy(this.camera.position)
        .addScaledVector(this._camFwd, 0.44)
        .addScaledVector(this._camRight, 0.2)
        .addScaledVector(this._camUp, -0.22);

      for (let i = this.activePickups.length - 1; i >= 0; i--) {
        const p = this.activePickups[i];
        p.elapsed += dt;
        const u = Math.min(1, p.elapsed / p.duration);
        const ease = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;

        p.hotspot.group.position.lerpVectors(p.startPos, this._pickupTarget, ease);
        p.hotspot.group.position.y += Math.sin(u * Math.PI) * 0.14;
        p.hotspot.group.rotation.y += dt * 4.2;
        const sc = Math.max(0.08, 1 - ease * 0.88);
        p.hotspot.group.scale.setScalar(sc);

        if (u >= 1) {
          p.hotspot.group.visible = false;
          p.hotspot.hitMesh.visible = false;
          this.collectingHotspotIds.delete(p.hotspot.def.id);
          this.activePickups.splice(i, 1);
          this.dispatch({ type: 'COLLECT_ITEM', itemId: p.itemId });
          if (NOTE_CATALOG[p.itemId]) {
            if (document.pointerLockElement === this.renderer.domElement) {
              document.exitPointerLock?.();
            }
            this.callbacks.onOpenNote?.(p.itemId);
          }
        }
      }
    }

    // Animate Car 2 Brass Gramophone turntable, tonearm & amber status glow
    if (this.builtCar.carId === 'car_02' && this.builtCar.gramophoneRig) {
      const rig = this.builtCar.gramophoneRig;
      const playing = this.audio.isCar2GramophonePlaying();
      if (playing) {
        rig.turntableGroup.rotation.y -= dt * 3.6;
        rig.tonearmGroup.rotation.y += (0.32 - rig.tonearmGroup.rotation.y) * Math.min(1, 6 * dt);
        rig.indicatorMat.color.setHex(0xfbbf24);
        rig.indicatorMat.emissive.setHex(0xf59e0b);
        rig.indicatorMat.emissiveIntensity = 1.45;
      } else {
        rig.tonearmGroup.rotation.y += (-0.18 - rig.tonearmGroup.rotation.y) * Math.min(1, 6 * dt);
        rig.indicatorMat.color.setHex(0x4b5563);
        rig.indicatorMat.emissive.setHex(0x111827);
        rig.indicatorMat.emissiveIntensity = 0.2;
      }
    }

    // Animate Car 3 steam relief valve wheels & plumes
    if (this.builtCar.carId === 'car_03') {
      (['valve_rear', 'valve_mid_lower', 'valve_front'] as ValveId[]).forEach((vid) => {
        const rig = this.builtCar.valves[vid];
        if (!rig) return;
        const open = this.state.car3.valves[vid];
        const targetSpin = open ? Math.PI * 1.5 : 0;
        rig.currentSpin += (targetSpin - rig.currentSpin) * Math.min(1, 7 * dt);
        rig.wheelGroup.rotation.z = rig.currentSpin;
        if (open) {
          this.animateSteamPuffs(rig.puffs, dt, 1.0);
        }
      });
    }

    // Animate Car 4 sliding sleeper doors smoothly along X (including a closed door subtly drifting ajar!)
    if (this.builtCar.carId === 'car_04') {
      (['cabin_01', 'cabin_02', 'cabin_03', 'cabin_04'] as CabinId[]).forEach((cid) => {
        const rig = this.builtCar.cabinDoors[cid];
        if (!rig) return;
        const isOpen = this.state.car4.cabinDoors[cid];
        const isAjar = !isOpen && this.state.ajarCabinDoorId === cid;
        const targetX = isOpen
          ? rig.openX
          : isAjar
            ? rig.closedX + (rig.openX - rig.closedX) * 0.24
            : rig.closedX;
        rig.currentX += (targetX - rig.currentX) * Math.min(1, (isAjar ? 2.1 : 8.5) * dt);
        rig.doorGroup.position.x = rig.currentX;
      });
    }

    // Sync subtle environmental anomalies (revisit table shift, folded napkin, phantom window reflection, Car 3 breaker lever)
    if (this.builtCar.anomalyRig) {
      const aRig = this.builtCar.anomalyRig;
      const visits = this.state.visitCounts[this.builtCar.carId] ?? 1;
      const prox = this.state.entityProximity;
      if (aRig.tableSettingShiftGroup) {
        aRig.tableSettingShiftGroup.visible = visits >= 2 || prox >= 0.55;
      }
      if (aRig.foldedNapkinMesh) {
        aRig.foldedNapkinMesh.visible = visits >= 2 || prox >= 0.42;
      }
      if (aRig.phantomReflectionMesh && aRig.phantomReflectionMat) {
        const showPhantom = visits >= 2 || prox >= 0.34;
        aRig.phantomReflectionMesh.visible = showPhantom;
        const targetAlpha = showPhantom
          ? Math.min(0.24, 0.08 + prox * 0.16) * (0.82 + Math.sin(this.simTime * 1.4) * 0.18)
          : 0;
        aRig.phantomReflectionMat.opacity +=
          (targetAlpha - aRig.phantomReflectionMat.opacity) * Math.min(1, 2.5 * dt);
      }
      if (aRig.breakerLeverGroup && aRig.breakerLedMat) {
        const targetRot = this.state.car3BreakerRestored ? -0.52 : 0.52;
        aRig.breakerLeverGroup.rotation.x +=
          (targetRot - aRig.breakerLeverGroup.rotation.x) * Math.min(1, 8 * dt);
        const ledHex = this.state.car3BreakerRestored ? 0x34d399 : 0xef4444;
        aRig.breakerLedMat.color.setHex(ledHex);
        aRig.breakerLedMat.emissive.setHex(ledHex);
      }
    }

    // Animate Car 5 Finale Brake & Throttle Levers live from TransitionController!
    if (this.builtCar.finaleRig) {
      const rig = this.builtCar.finaleRig;
      const targetBrake =
        this.cabSnapshot.finale.brakeEngaged ||
        this.cabSnapshot.trainBrakeMode === 'EMERGENCY'
          ? -0.62
          : this.cabSnapshot.trainBrakeMode === 'SERVICE'
            ? -0.22
            : 0.32;
      rig.currentBrakeAngle += (targetBrake - rig.currentBrakeAngle) * Math.min(1, 5.5 * dt);
      rig.brakeLeverGroup.rotation.z = rig.currentBrakeAngle;
      const targetThrottleAngle = 0.42 - (this.cabSnapshot.throttleNotch / 8) * 1.05;
      rig.throttleLeverGroup.rotation.z +=
        (targetThrottleAngle - rig.throttleLeverGroup.rotation.z) * Math.min(1, 6.0 * dt);
    }

    // PHYSIOLOGICAL HORROR RAMP + TRAIN-HORROR BALLAST FLICKER LIGHTING CONTROLLER
    // Inspired by Shinkansen 0, Resident Evil 0 & Platform 8: asynchronous vestibule/corridor voltage stutters & micro-blackout blinks
    const strip = this.state.sensoryStripLevel;
    const t = this.simTime;

    // Deterministic horror ballast wave generator: steady hum punctuated by stuttering dips & ~140ms micro-blackouts
    const computeHorrorFlicker = (time: number, phaseOffset: number, intensityBias: number): number => {
      const u = time + phaseOffset;
      const cycle = u % 7.4;
      // Fast filament stutter burst in two narrow irregular windows per 7.4s cycle
      let dip = 0;
      if (cycle > 1.85 && cycle < 2.42) {
        const pulse = Math.sin(u * 47.0) * Math.cos(u * 29.0);
        dip = pulse > 0.15 ? 0.78 : 0.18;
      } else if (cycle > 5.12 && cycle < 5.29) {
        // Brief ~170ms eerie near-blackout blink
        dip = 0.92;
      } else if (cycle > 5.38 && cycle < 5.52) {
        // Double-blink aftershock
        dip = 0.72;
      }
      // Subtle low-amplitude rail-vibration voltage jitter
      const microSag = Math.pow(Math.sin(u * 13.7) * 0.5 + 0.5, 8) * 0.22;
      const totalDrop = Math.min(0.95, (dip + microSag) * intensityBias);
      return Math.max(0.06, 1.0 - totalDrop);
    };

    const isCar4 = this.builtCar.carId === 'car_04';
    const isCar5 = this.builtCar.carId === 'car_05';
    const dimmerScale = 1.0;

    // HYBRID 60s 3-FLICKER -> 10s PITCH-BLACK BLACKOUT LIGHTING ENVELOPE
    let targetPowerScale = 1.0;
    if (this.blackoutPhase === 'flicker_warning') {
      const bt = this.blackoutTimer;
      const inDip1 = bt >= 0.15 && bt <= 0.34;
      const inDip2 = bt >= 0.85 && bt <= 1.05;
      const inDip3 = bt >= 1.56 && bt <= 1.88;
      if (inDip1 || inDip2) {
        targetPowerScale = 0.08;
      } else if (inDip3) {
        targetPowerScale = 0.03;
      } else {
        targetPowerScale = 0.92;
      }
    } else if (this.blackoutPhase === 'blackout') {
      targetPowerScale = 0.0;
    } else if (this.blackoutPhase === 'recovering') {
      const rp = Math.min(1, this.blackoutTimer / 1.45);
      // Realistic fluorescent/filament warm-up stutter as power comes back on
      const surgeFlicker =
        rp < 0.22
          ? 0.45
          : rp < 0.34
            ? 0.08
            : rp < 0.55
              ? 0.78
              : 0.85 + 0.15 * rp;
      targetPowerScale = surgeFlicker;
    }

    const lerpRate = targetPowerScale < this.blackoutLightScale ? 22.0 : 12.0;
    this.blackoutLightScale +=
      (targetPowerScale - this.blackoutLightScale) * Math.min(1, lerpRate * dt);
    const pwr = Math.max(0, Math.min(1, this.blackoutLightScale));
    const darkFactor = 1.0 - pwr; // 0 when lit, 1 when pitch black

    // Keep subtle electrical micro-instability when lit, then plunge cleanly to 0 during blackout
    const burstBoost = this.flickerBurstTimer > 0 ? 0.35 : 0;
    const vestibuleBias = Math.min(1.15, 0.55 + strip * 0.32 + burstBoost);
    const rearVestibuleFlicker = computeHorrorFlicker(t, 0.4, vestibuleBias) * pwr;
    const frontVestibuleFlicker = computeHorrorFlicker(t, 3.65, vestibuleBias) * pwr;
    const subwayFluorescentFlicker =
      computeHorrorFlicker(t, 2.35, 0.48 + strip * 0.2 + burstBoost) * pwr;
    const corridorFlicker =
      (isCar4
        ? computeHorrorFlicker(t, 1.9, Math.min(1.0, 0.52 + strip * 0.28 + burstBoost))
        : isCar5
          ? subwayFluorescentFlicker
          : 1.0) * pwr;

    this._tmpColor
      .copy(this.baseCabinColor)
      .lerp(this.desatColdColor, isCar5 ? strip * 0.2 : strip * 0.42);
    const baseCabinIntensity = isCar5
      ? 0.24 * pwr
      : 2.55 * (1 - strip * 0.38) * dimmerScale * pwr;
    this.cabinLightA.color.copy(this._tmpColor);
    this.cabinLightB.color.copy(this._tmpColor);
    this.cabinLightC.color.copy(this._tmpColor);
    this.cabinLightA.intensity = baseCabinIntensity * (isCar4 || isCar5 ? 0.96 : 1.0);
    this.cabinLightB.intensity = baseCabinIntensity * (pwr > 0.01 ? corridorFlicker / Math.max(0.01, pwr) : 0);
    this.cabinLightC.intensity =
      baseCabinIntensity *
      (isCar4 || isCar5
        ? computeHorrorFlicker(t, 5.1, isCar5 ? 0.42 : 0.5)
        : 1.0);

    this.vestibuleLightRear.color.copy(this._tmpColor);
    this.vestibuleLightFront.color.copy(this._tmpColor);
    this.vestibuleLightRear.intensity = (isCar5 ? 0.55 : 2.05) * rearVestibuleFlicker * dimmerScale;
    this.vestibuleLightFront.intensity = isCar5
      ? 0
      : 2.05 * frontVestibuleFlicker * dimmerScale;

    if (isCar5) {
      this.accentSpotLight.intensity =
        (0.95 + Math.sin(t * 3.1) * 0.12) * this.cabSnapshot.cabDimmer * Math.max(0.08, pwr);
    }

    // Plunge ambient & hemisphere light to true pitch-dark horror levels during the 10-second blackout!
    const litHemi = isCar5 ? 0.14 : 0.92;
    const litDir = isCar5 ? 0.05 : this.baseDirIntensity;
    const litEnv = isCar5 ? 0.14 : 0.54;
    this.hemiLight.intensity = 0.016 + (litHemi - 0.016) * pwr;
    this.dirLight.intensity = 0.006 + (litDir - 0.006) * pwr;
    this.scene.environmentIntensity = 0.012 + (litEnv - 0.012) * pwr;

    // Tighten dark atmospheric fog slightly during blackout so far ends of the car vanish into ink
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.density = 0.021 + darkFactor * 0.048;
    }

    // NATURAL EXTERIOR WINDOW LIGHT POOLS: standing next to a window gives faint moonlight/snowlight in the dark!
    const activeSpec = CAR_NODES[this.state.currentNodeId];
    const windowTintHex =
      activeSpec.biome === 'winter_snow'
        ? 0x9ec0e0
        : activeSpec.biome === 'autumn_fog'
          ? 0x7a8a98
          : activeSpec.biome === 'midnight_pine'
            ? 0x6284b5
            : activeSpec.biome === 'void_beacons'
              ? 0x567194
              : 0x6d8eb5;
    const windowSpillX = THREE.MathUtils.clamp(this.playerX, -9.1, 9.1);
    const windowNaturalIntensity =
      darkFactor * (activeSpec.biome === 'winter_snow' ? 0.72 : 0.56);
    this.windowMoonLeft.color.setHex(windowTintHex);
    this.windowMoonRight.color.setHex(windowTintHex);
    this.windowMoonLeft.position.set(windowSpillX, 1.48, -2.02);
    this.windowMoonRight.position.set(windowSpillX, 1.48, 2.02);
    this.windowMoonLeft.intensity = windowNaturalIntensity;
    this.windowMoonRight.intensity = windowNaturalIntensity;

    for (const mat of this.builtCar.ceilingLightMats) {
      mat.emissive.copy(this._tmpColor);
      mat.emissiveIntensity =
        (isCar5 ? 1.85 : 1.25) * corridorFlicker * dimmerScale;
    }

    // Drive individual vestibule globes, bellows cage bulbs, adjacent-car lamps, and Car 4 bedside lamps
    this.builtCar.flickerLightMats.forEach((mat, idx) => {
      const fVal = computeHorrorFlicker(t, idx * 1.37 + 0.5, isCar5 ? 0.58 : vestibuleBias);
      mat.emissiveIntensity = (isCar5 ? 1.9 : 1.65) * fVal * pwr * dimmerScale;
    });

    // CAR 5 SECTIONED SPARKING FLUORESCENTS & DIEGETIC NEON ALCOVE NUMERALS ("10" LEFT / "5" RIGHT)
    if (isCar5 && this.builtCar.car5HorrorRig) {
      const rig = this.builtCar.car5HorrorRig;
      const cabDim = this.cabSnapshot.cabDimmer * pwr;
      rig.sparkCooldown = Math.max(0, rig.sparkCooldown - dt);

      for (let i = 0; i < rig.sections.length; i++) {
        const sec = rig.sections[i];
        const secFlicker = computeHorrorFlicker(
          t,
          sec.phaseOffset,
          sec.canSpark ? 0.85 : 0.45,
        );
        sec.tubeMat.emissiveIntensity = 2.65 * secFlicker * cabDim;
        if (sec.spotLight) {
          sec.spotLight.intensity = 5.6 * secFlicker * cabDim;
        }

        const arcingNow = pwr > 0.25 && sec.canSpark && secFlicker < 0.28;
        if (arcingNow && !sec.wasArcing && rig.sparkCooldown <= 0) {
          rig.sparkCooldown = 1.25;
          rig.sparkLight.position.copy(sec.sparkOrigin);
          rig.sparkLight.intensity = 8.5;
          this.audio.playLightFlickerTick(0.95);

          let spawned = 0;
          for (let s = 0; s < rig.sparks.length && spawned < 12; s++) {
            const sp = rig.sparks[s];
            if (sp.life > 0) continue;
            const seed = Math.sin((t * 97.3 + s * 13.7 + i * 7.1) * 12.9898) * 43758.5453;
            const r1 = seed - Math.floor(seed);
            const r2 = Math.abs(Math.sin(seed * 2.13));
            const r3 = Math.abs(Math.cos(seed * 3.71));
            sp.mesh.position.copy(sec.sparkOrigin);
            sp.vx = (r1 - 0.5) * 2.4;
            sp.vy = -0.35 - r2 * 1.45;
            sp.vz = (r3 - 0.5) * 2.2;
            sp.maxLife = 0.42 + r2 * 0.48;
            sp.life = sp.maxLife;
            sp.mesh.scale.setScalar(1.0);
            sp.mesh.visible = true;
            spawned++;
          }
        }
        sec.wasArcing = arcingNow;
      }

      if (rig.sparkLight.intensity > 0.01) {
        rig.sparkLight.intensity = Math.max(0, rig.sparkLight.intensity - dt * 32.0);
      }

      for (let s = 0; s < rig.sparks.length; s++) {
        const sp = rig.sparks[s];
        if (sp.life <= 0) continue;
        sp.life -= dt;
        if (sp.life <= 0) {
          sp.mesh.visible = false;
          continue;
        }
        sp.vy -= 8.8 * dt;
        sp.mesh.position.x += sp.vx * dt;
        sp.mesh.position.y += sp.vy * dt;
        sp.mesh.position.z += sp.vz * dt;
        if (sp.mesh.position.y <= 0.025) {
          sp.mesh.position.y = 0.025;
          sp.vy = Math.abs(sp.vy) * 0.34;
          sp.vx *= 0.65;
          sp.vz *= 0.65;
        }
        const frac = sp.life / sp.maxLife;
        sp.mesh.scale.setScalar(0.35 + frac * 0.95);
      }

      const neonLeftPulse = (0.94 + Math.sin(t * 24.0) * 0.04) * Math.max(0.06, pwr);
      const neonRightPulse = (0.94 + Math.cos(t * 21.5) * 0.04) * Math.max(0.06, pwr);
      rig.neonLeftMat.emissiveIntensity = 3.1 * neonLeftPulse;
      rig.neonRightMat.emissiveIntensity = 3.1 * neonRightPulse;
      rig.neonLeftLight.intensity = 1.65 * neonLeftPulse;
      rig.neonRightLight.intensity = 1.65 * neonRightPulse;
    }

    // 3D entity erased: keep adjacent-car shadowy mannequin silhouettes hidden permanently
    this.builtCar.bellowsSilhouettes.forEach((sil) => {
      sil.visible = false;
    });

    // Train sway + Power-Loss Camera Rumble Shake + Car 5 gimbal roll (respects Reduce Motion accessibility!)
    const motionMult = this.preferences.reduceMotion ? 0.14 : 1.0;
    const swayScale = this.exteriorSpeedMult * motionMult;
    const railSwayZ = Math.sin(this.simTime * 2.15) * 0.008 * swayScale;
    const railRoll = Math.sin(this.simTime * 1.7) * 0.0045 * swayScale;
    const bellowsRoll = this.transition.active
      ? Math.sin((this.transition.elapsed / this.transition.duration) * Math.PI * 2) *
        0.026 *
        motionMult
      : 0;
    const bobY =
      this.currentSpeed > 0.25 ? Math.sin(this.bobPhase) * 0.024 * motionMult : 0;

    // Subtle mechanical power-loss shudder rumble when the train loses electricity
    const rumbleStrength =
      this.blackoutRumbleTimer > 0
        ? Math.min(1, this.blackoutRumbleTimer / 1.85) * motionMult
        : 0;
    const rumbleY = Math.sin(t * 43.0) * 0.011 * rumbleStrength;
    const rumbleZ = Math.cos(t * 37.0) * 0.009 * rumbleStrength;
    const rumbleRoll = Math.sin(t * 29.0) * 0.0075 * rumbleStrength;

    const cabJoltY = isCar5 ? this.cabSnapshot.railJoltY * motionMult : 0;
    const cabJoltPitch = isCar5 ? this.cabSnapshot.railJoltPitch * motionMult : 0;
    const cabGimbalRoll = isCar5 ? this.cabSnapshot.gimbalRollRad * motionMult : 0;

    this.camera.position.set(
      this.playerX,
      this.cameraHeight + bobY + cabJoltY + rumbleY,
      this.playerZ + railSwayZ + rumbleZ,
    );
    this.camera.rotation.set(
      this.pitch + cabJoltPitch,
      this.yaw,
      railRoll + bellowsRoll + cabGimbalRoll + rumbleRoll,
    );

    // Sync first-person 3D handheld flashlight viewmodel + high-contrast horror beam (zero allocations)
    const hasFlashlight = this.state.inventory.includes('flashlight');
    const beamActive = this.flashlightOn && hasFlashlight;
    const microStutter =
      this.flashlightMicroFlicker > 0
        ? Math.sin(t * 68.0) > 0.1
          ? 0.22
          : 1.0
        : 1.0;

    // Punchy horror flashlight during pitch-black power outages; balanced warm beam when lights are on
    const targetFlashIntensity = beamActive
      ? (3.8 + darkFactor * 4.9) * microStutter
      : 0;
    this.flashlight.intensity = targetFlashIntensity;
    this.handFlashlight.group.visible = beamActive;

    if (beamActive) {
      this.camera.getWorldDirection(this._camFwd);
      this._camRight.crossVectors(this._camFwd, this.camera.up).normalize();
      this._camUp.crossVectors(this._camRight, this._camFwd).normalize();

      // Subtle organic hand breathing + walk sway in lower-right viewport grip
      const breathX = Math.sin(t * 1.45) * 0.004 * motionMult;
      const breathY = Math.cos(t * 2.1) * 0.0045 * motionMult;
      const walkSwayX =
        this.currentSpeed > 0.25 ? Math.cos(this.bobPhase * 0.5) * 0.009 * motionMult : 0;
      const walkSwayY =
        this.currentSpeed > 0.25 ? Math.abs(Math.sin(this.bobPhase * 0.5)) * -0.008 * motionMult : 0;

      this.handFlashlight.group.position
        .copy(this.camera.position)
        .addScaledVector(this._camRight, 0.21 + breathX + walkSwayX)
        .addScaledVector(this._camUp, -0.19 + breathY + walkSwayY)
        .addScaledVector(this._camFwd, 0.36);

      this._flashTargetPos
        .copy(this.camera.position)
        .addScaledVector(this._camFwd, 9.5);
      this.handFlashlight.group.lookAt(this._flashTargetPos);
      // Barrel + cone point along -Z, so rotate Y 180deg after lookAt (+Z)
      this.handFlashlight.group.rotateY(Math.PI);

      // Spotlight originates right at the flashlight bezel lens
      this.flashlight.position
        .copy(this.handFlashlight.group.position)
        .addScaledVector(this._camFwd, 0.11);
      this.flashlightTarget.position.copy(this._flashTargetPos);

      // Volumetric dust cone glows vividly in pitch-black darkness, subtly when lit
      this.handFlashlight.beamConeMat.opacity =
        (0.028 + darkFactor * 0.088) * microStutter;
      this.handFlashlight.lensMat.color.setHex(
        microStutter < 0.5 ? 0x998866 : 0xfff4d8,
      );
    }

    if (this.state.activeDecisionId) {
      this.orbitalPhase += dt * 0.16;
      this.emitOrbitalProjection();
    }
  }

  private emitOrbitalProjection(): void {
    const dec = this.state.activeDecisionId
      ? ORBITAL_DECISIONS[this.state.activeDecisionId]
      : null;
    if (!dec) {
      this.callbacks.onOrbitalUpdate([]);
      return;
    }

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.getWorldDirection(this._camFwd);
    this._camRight.crossVectors(this._camFwd, this.camera.up).normalize();

    const projected: ProjectedOrbitalOption[] = dec.options.map((opt) => {
      const ang = (opt.angleOffsetDeg * Math.PI) / 180 + this.orbitalPhase;
      const radius = 1.95;
      this._worldPos.set(
        this.camera.position.x + Math.cos(ang) * radius,
        this.camera.position.y + 0.05 + Math.sin(ang * 2) * 0.08,
        this.camera.position.z - Math.sin(ang) * radius,
      );

      this._toOpt.subVectors(this._worldPos, this.camera.position).normalize();
      const dotFwd = this._toOpt.dot(this._camFwd);
      const dotRight = this._toOpt.dot(this._camRight);

      this._projVec.copy(this._worldPos).project(this.camera);
      const sx = (this._projVec.x * 0.5 + 0.5) * w;
      const sy = (-this._projVec.y * 0.5 + 0.5) * h;
      const visible = dotFwd > 0.25 && sx > 40 && sx < w - 40 && sy > 40 && sy < h - 40;
      const focus = Math.max(0, Math.min(1, (dotFwd - 0.25) / 0.75));

      return {
        option: opt,
        screenX: sx,
        screenY: sy,
        visible,
        scale: 0.86 + focus * 0.18,
        opacity: 0.45 + focus * 0.55,
        edgeAngleRad: Math.atan2(-this._toOpt.y, dotRight),
        isCenterFocused: dotFwd > 0.86,
      };
    });

    this.callbacks.onOrbitalUpdate(projected);
  }

  private emitTelemetry(): void {
    let heroCount = 0;
    let midCount = 0;
    let bgCount = 0;
    for (const lod of this.builtCar.lodNodes) {
      lod.update(this.camera);
      const lvl = lod.getCurrentLevel();
      if (lvl === 0) heroCount += 1;
      else if (lvl === 1) midCount += 1;
      else bgCount += 1;
    }

    const gazeHit = this.raycastHotspot(0, 0, 5.2);
    const cursorHit = this.isPointerLocked
      ? null
      : this.raycastHotspot(this.lastHoverNdc.x, this.lastHoverNdc.y, 8.5);
    this.hoveredHotspot = cursorHit ?? gazeHit;
    const inCar3OpenThreshold =
      this.state.currentNodeId === 'car_03' &&
      this.state.station.phase !== 'closed' &&
      this.playerX >= 9.0 &&
      this.playerZ <= 1.85;
    const rawTarget = this.hoveredHotspot ?? this.findProximityHotspot();
    const activeTarget =
      inCar3OpenThreshold &&
      rawTarget &&
      (rawTarget.kind === 'door_front' || rawTarget.kind === 'station_door')
        ? null
        : rawTarget;

    const yawDeg = Math.round((((-this.yaw * 180) / Math.PI) % 360 + 360) % 360);
    this.callbacks.onTelemetry({
      x: Math.round(this.playerX * 100) / 100,
      y: Math.round(this.cameraHeight * 100) / 100,
      z: Math.round(this.playerZ * 100) / 100,
      cameraHeight: Math.round(this.cameraHeight * 100) / 100,
      yawDeg,
      speed: Math.round(this.currentSpeed * 10) / 10,
      lane: this.currentLane,
      activeZoneLabel: resolveActiveZoneLabel(
        this.state.currentNodeId,
        this.playerX,
        this.playerZ,
        this.currentLane === 'under_berth',
      ),
      isTransitioning: this.transition.active,
      lodStats: {
        tierLabel: this.budget.tierLabel,
        heroCount,
        midCount,
        bgCount,
      },
      nearPrompt: activeTarget
        ? activeTarget.kind === 'gramophone_player'
          ? {
              id: activeTarget.id,
              label: this.audio.isCar2GramophonePlaying()
                ? 'Brass Gramophone (Playing)'
                : 'Brass Gramophone — Mozart Instrumental',
              actionHint: this.audio.isCar2GramophonePlaying()
                ? 'Click or press [E] to Turn OFF'
                : 'Click or press [E] to Turn ON',
              kind: activeTarget.kind,
            }
          : {
              id: activeTarget.id,
              label: activeTarget.label,
              actionHint: activeTarget.actionHint,
              kind: activeTarget.kind,
            }
        : null,
    });
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.rafId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(fn: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (sync) {
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            gl.deleteSync(sync);
            return;
          }
          if (gl.getSyncParameter(sync, gl.SYNC_STATUS) === gl.SIGNALED) {
            gl.deleteSync(sync);
            this.pollTimer = window.setTimeout(fn, 80);
          } else {
            this.pollTimer = window.setTimeout(poll, 40);
          }
        };
        this.pollTimer = window.setTimeout(poll, 40);
        return;
      }
    }
    this.pollTimer = window.setTimeout(fn, 100);
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = Math.min(0.1, Math.max(0, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    if (!this.state.paused) {
      this.accumulator += rawDt;
      while (this.accumulator >= FIXED_DT) {
        this.stepFixed(FIXED_DT);
        this.accumulator -= FIXED_DT;
      }
    }

    for (const lod of this.builtCar.lodNodes) {
      lod.update(this.camera);
    }

    this.renderer.render(this.scene, this.camera);

    this.telemetryAccum += rawDt;
    if (this.telemetryAccum >= 0.14) {
      this.telemetryAccum = 0;
      this.callbacks.onStateChange(this.state);
      this.callbacks.onCreatureUpdate?.({ ...this.creature });
      this.emitPlayerStatus();
      this.emitTelemetry();
    }

    this.cabEmitAccum += rawDt;
    if (
      this.cabEmitAccum >= 0.032 &&
      (this.state.currentNodeId === 'car_05' ||
        this.cabSnapshot.transitionVisualStage !== 'NONE')
    ) {
      this.cabEmitAccum = 0;
      this.callbacks.onCabUpdate?.(this.cabSnapshot);
    }

    this.scheduleNextFrame();
  };

  public dispose(): void {
    this.disposed = true;
    this.cabController.cancelPendingTimers();
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    if (this.pollTimer !== null) clearTimeout(this.pollTimer);

    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    canvas.removeEventListener('dblclick', this.onDoubleClick);

    this.scene.remove(this.windowMoonLeft);
    this.scene.remove(this.windowMoonRight);
    this.scene.remove(this.handFlashlight.group);
    this.handFlashlight.dispose();
    this.scene.remove(this.flashlight);
    this.scene.remove(this.flashlightTarget);

    if (this.preloadNextCarTimer !== null) {
      window.clearTimeout(this.preloadNextCarTimer);
      this.preloadNextCarTimer = null;
    }
    if (this.preloadedNextCar) {
      this.scene.remove(this.preloadedNextCar.group);
      this.preloadedNextCar.dispose();
      this.preloadedNextCar = null;
    }

    this.audio.dispose();
    this.builtCar.dispose();
    this.stationLayer.dispose();
    this.exterior.dispose();
    this.envRT.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();
  }
}
