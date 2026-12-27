/**
 * Layer 1: Pure, Immutable, Deterministic Multi-Vector Combinatorial State Machine.
 * - Zero Math.random() or Date.now()
 * - Multi-vector unlock scoring (item_intel, item_tool, item_key weights, threshold >= 50)
 * - Car 4 Sleeper/Berths sliding doors, pillow inspectables & under-berth hiding
 * - Car 5 Engine/Command Cab full-consist combinatorial finale evaluator & distinct endings
 * - Deterministic physiological horror ramp (sensoryStripLevel) driven by entityProximity
 * - Dual-layer Cognitive-Dissonance Journal (World-Fact Layer vs. Perceived Layer)
 */

export type CarNodeId = 'car_01' | 'car_02' | 'car_03' | 'car_04' | 'car_05';

export type ExteriorBiome =
  | 'forest_dusk'
  | 'winter_snow'
  | 'autumn_fog'
  | 'midnight_pine'
  | 'void_beacons';

export type ZoneKind =
  | 'vestibule'
  | 'corridor'
  | 'sleeper_cabins'
  | 'bar_end'
  | 'boiler_loop'
  | 'command_deck';

export type ItemTag = 'item_intel' | 'item_tool' | 'item_key';

export type ValveId = 'valve_rear' | 'valve_mid_lower' | 'valve_front';

export type CabinId = 'cabin_01' | 'cabin_02' | 'cabin_03' | 'cabin_04';

export type Car3Lane =
  | 'vestibule'
  | 'crossover'
  | 'catwalk'
  | 'crawlspace'
  | 'under_berth'
  | 'station_platform';

export type StationCarId = 'car_02' | 'car_03';
export type StationPhase = 'closed' | 'opening' | 'active' | 'closing';

export interface StationLayerState {
  activeCarId: StationCarId | null;
  phase: StationPhase;
  visitedCars: Record<StationCarId, boolean>;
  payphoneSolved: Record<StationCarId, boolean>;
  doorEventCount: number;
  /** Strict one-shot flag so the Car 3 deceleration + side-door auto-open only plays once */
  hasStoppedAtCar3Station: boolean;
  sprintShoesCollected: boolean;
}

export interface StationDoorEvent {
  carId: StationCarId;
  phase: 'opening' | 'closing';
  stationName: string;
  payphoneSolved: boolean;
  tick: number;
}

export type FinaleEndingId =
  | 'MECHANICAL_STOP'
  | 'ARCHIVE_REVELATION'
  | 'VOID_CONVERGENCE';

export interface FinaleEndingSpec {
  id: FinaleEndingId;
  title: string;
  subtitle: string;
  worldFactEpilogue: string;
  perceivedEpilogue: string;
  haltsTrain: boolean;
}

export interface WideBodyChassisSpec {
  length: number; // 25.0 m (X: -12.5 to +12.5)
  halfLength: number; // 12.5 m
  width: number; // 3.7 m standard wide-body; 3.6 m Car 3 boiler spec
  halfWidth: number;
  height: number; // 3.0 m (Y: 0.0 to 3.0)
  vestibuleDepth: number; // 2.5 m at each end (cabin X: -10.0 to +10.0)
  cabinHalfLength: number; // 10.0 m
  bellowsLength: number; // 3.4 m inter-car bellows airlock
  eyeHeightStanding: number; // 1.65 m
  eyeHeightCatwalk: number; // 1.80 m
  eyeHeightCrawlspace: number; // 0.95 m
  eyeHeightUnderBerth: number; // 0.56 m
}

export interface CarZoneSchema {
  id: string;
  kind: ZoneKind;
  label: string;
  xRange: [number, number];
  zRange: [number, number];
}

export interface CombinatorialItemDef {
  id: string;
  carId: CarNodeId;
  label: string;
  tag: ItemTag;
  weight: number;
  position: [number, number, number];
  worldFact: string;
  perceivedDistortion: string;
}

export interface DualLayerJournalEntry {
  id: string;
  carId: CarNodeId;
  title: string;
  tag: ItemTag | 'system_log';
  discoveredTick: number;
  /** Immutable objective architectural / physical truth */
  worldFact: string;
  /** Psychological distortion layered over perception (never overwrites worldFact) */
  perceivedLayer: string;
}

export interface AffinityVector {
  rational: number;
  resonance: number;
  rupture: number;
}

export interface Car3BoilerState {
  valves: Record<ValveId, boolean>;
  valvesBledCount: number;
  requiredValves: number;
  pressureStabilized: boolean;
  boilerPressurePsi: number;
  activeLane: Car3Lane;
}

export interface Car4SleeperState {
  /** true = sliding door open (walkable), false = sliding door closed */
  cabinDoors: Record<CabinId, boolean>;
  inspectedPillows: Record<CabinId, boolean>;
  underBerthHiding: boolean;
}

export interface OrbitalOption {
  id: string;
  label: string;
  subtext: string;
  angleOffsetDeg: number;
  affinityDelta: Partial<AffinityVector>;
  proximityDelta: number;
  grantItemId?: string;
  journalEntry?: Omit<DualLayerJournalEntry, 'discoveredTick'>;
  message: string;
}

export interface OrbitalDecisionDef {
  id: string;
  carId: CarNodeId;
  prompt: string;
  options: OrbitalOption[];
}

export interface NoteEntryDef {
  id: string;
  code: string;
  author: string;
  locationLabel: string;
  carId: CarNodeId;
  body: string;
  annotation?: string;
  hasTallyMarks?: boolean;
  tallyCount?: number;
  isTimetableCard?: boolean;
}

export interface CarHotspotDef {
  id: string;
  label: string;
  actionHint: string;
  position: [number, number, number];
  kind:
    | 'item'
    | 'valve'
    | 'breaker_panel'
    | 'decision'
    | 'door_front'
    | 'door_rear'
    | 'cabin_door'
    | 'pillow'
    | 'finale_console'
    | 'station_door'
    | 'station_payphone'
    | 'station_return'
    | 'station_sprint_shoes'
    | 'station_journal'
    | 'gramophone_player';
  itemId?: string;
  valveId?: ValveId;
  decisionId?: string;
  cabinId?: CabinId;
}

export interface CarNodeSpec {
  id: CarNodeId;
  index: number;
  name: string;
  widthM: number; // 3.7 m wide-body; 3.6 m Car 3
  biome: ExteriorBiome;
  biomeLabel: string;
  baseTempF: number;
  baseProximity: number;
  unlockThreshold: number; // Multi-vector combinatorial score threshold (e.g. 50)
  nextNodeId: CarNodeId | null;
  prevNodeId: CarNodeId | null;
  defaultDecisionId: string;
  zones: CarZoneSchema[];
  hotspots: CarHotspotDef[];
}

export interface GameState {
  tick: number;
  paused: boolean;
  currentNodeId: CarNodeId;
  flags: Record<string, boolean | number>;
  /** Strictly deduplicated inventory of collected combinatorial item IDs */
  inventory: string[];
  affinity: AffinityVector;
  entityProximity: number; // 0.0 to 1.0
  /** 0.0..1.0 physiological horror ramp: strips rail clatter, dims & desaturates lights, tightens pulse */
  sensoryStripLevel: number;
  noiseLevel: number; // 0 to 100
  temperatureF: number;
  car3: Car3BoilerState;
  car4: Car4SleeperState;
  station: StationLayerState;
  hasSprintShoes: boolean;
  visitCounts: Record<CarNodeId, number>;
  stationExitCount: number;
  car3BreakerRestored: boolean;
  unknownCallerHeard: boolean;
  ajarCabinDoorId: CabinId | null;
  finaleEnding: FinaleEndingId | null;
  trainHalted: boolean;
  journal: DualLayerJournalEntry[];
  activeDecisionId: string | null;
  lastEventMessage: string;
}

export interface PlayerTelemetry {
  x: number;
  y: number;
  z: number;
  cameraHeight: number;
  yawDeg: number;
  speed: number;
  lane: Car3Lane;
  activeZoneLabel: string;
  isTransitioning: boolean;
  lodStats: {
    tierLabel: string;
    heroCount: number;
    midCount: number;
    bgCount: number;
  };
  nearPrompt: {
    id: string;
    label: string;
    actionHint: string;
    kind: CarHotspotDef['kind'];
  } | null;
}

export interface ProjectedOrbitalOption {
  option: OrbitalOption;
  screenX: number;
  screenY: number;
  visible: boolean;
  scale: number;
  opacity: number;
  edgeAngleRad: number;
  isCenterFocused: boolean;
}

export type GameAction =
  | { type: 'TOGGLE_PAUSE'; paused?: boolean }
  | { type: 'FIXED_TICK'; dt: number; noiseLevel: number; lane: Car3Lane; creatureProximity?: number }
  | { type: 'COLLECT_ITEM'; itemId: string }
  | { type: 'TOGGLE_VALVE'; valveId: ValveId; forceState?: boolean }
  | { type: 'TOGGLE_CABIN_DOOR'; cabinId: CabinId; forceOpen?: boolean }
  | { type: 'INSPECT_PILLOW'; cabinId: CabinId }
  | { type: 'ACTIVATE_FINALE_CONSOLE'; forceOverride?: boolean }
  | { type: 'DISMISS_FINALE_OVERLAY' }
  | { type: 'RESET_JOURNEY' }
  | { type: 'RESTORE_STATE'; state: GameState }
  | { type: 'SET_ENTITY_PROXIMITY'; value: number }
  | { type: 'JUMP_CAR'; targetNodeId: CarNodeId }
  | { type: 'COMPLETE_TRANSITION'; targetNodeId: CarNodeId }
  | { type: 'OPEN_DECISION'; decisionId?: string }
  | { type: 'DISMISS_DECISION' }
  | { type: 'SELECT_ORBITAL_OPTION'; decisionId: string; optionId: string }
  | { type: 'TRIGGER_STATION_DOOR'; targetPhase?: 'opening' | 'closing' }
  | { type: 'TRIGGER_CAR3_STATION_STOP' }
  | { type: 'SET_STATION_PHASE'; phase: 'active' | 'closed' }
  | { type: 'INTERACT_STATION_PAYPHONE' }
  | { type: 'COLLECT_SPRINT_SHOES' }
  | { type: 'RESTORE_CAR3_BREAKER' }
  | { type: 'RECORD_STATION_EXIT_STEP' }
  | { type: 'COMPLETE_UNKNOWN_CALLER'; carId?: StationCarId }
  | { type: 'SET_AJAR_CABIN_DOOR'; cabinId: CabinId | null }
  | {
      type: 'MARK_TRANSITION_PLAYED';
      flagKey:
        | 'transitionPlayed_car2_to_car3'
        | 'transitionPlayed_car3_to_car4'
        | 'transitionPlayed_car4_to_car5'
        | 'eventPlayed_car4_sleeper_lunge'
        | 'eventPlayed_second_station_exit';
    }
  | { type: 'SET_MESSAGE'; message: string };

export const BASE_CHASSIS: WideBodyChassisSpec = {
  length: 25.0,
  halfLength: 12.5,
  width: 3.7,
  halfWidth: 1.85,
  height: 3.0,
  vestibuleDepth: 2.5,
  cabinHalfLength: 10.0,
  bellowsLength: 3.4,
  eyeHeightStanding: 1.65,
  eyeHeightCatwalk: 1.8,
  eyeHeightCrawlspace: 0.95,
  eyeHeightUnderBerth: 0.56,
};

export function getCarChassis(carId: CarNodeId): WideBodyChassisSpec {
  const w = carId === 'car_03' ? 3.6 : 3.7;
  return {
    ...BASE_CHASSIS,
    width: w,
    halfWidth: w / 2,
  };
}

export const FINALE_ENDINGS: Record<FinaleEndingId, FinaleEndingSpec> = {
  MECHANICAL_STOP: {
    id: 'MECHANICAL_STOP',
    title: 'Branch I · Calibrated Emergency Brake & Decouple',
    subtitle: 'Mechanical Override (Tools, Keys & Stabilized Boiler Valves)',
    worldFactEpilogue:
      'Pneumatic emergency brakes lock across all five bogies; boiler manifold pressure drops to 0 PSI and the consist grinds to a dead stop beneath the night signal gantry.',
    perceivedEpilogue:
      'As the steel wheels screech silent, the reflections in the panoramic windshield stay frozen half a mile ahead on the empty track.',
    haltsTrain: true,
  },
  ARCHIVE_REVELATION: {
    id: 'ARCHIVE_REVELATION',
    title: 'Branch II · Signal Transponder & Archive Interlock',
    subtitle: 'Analytical Resolution (Manifests, Ledgers & Sleeper Intel)',
    worldFactEpilogue:
      'Cross-referenced manifests, bar ledgers, and sleeper notes unlock the locomotive transponder, routing Nightline 05 onto the illuminated maintenance siding.',
    perceivedEpilogue:
      'Every name scraped from the midnight timetable appears simultaneously on the cab telemetry ribbon—none of them yours.',
    haltsTrain: true,
  },
  VOID_CONVERGENCE: {
    id: 'VOID_CONVERGENCE',
    title: 'Branch III · Open-Throttle Resonance Crossing',
    subtitle: 'Threshold Convergence (High Resonance / Proximity Surge)',
    worldFactEpilogue:
      'The emergency interlock is bypassed; the locomotive holds constant speed into the unlit sector beyond the last milepost beacon.',
    perceivedEpilogue:
      'The cab lights sink to warm ember stillness; the rail clatter vanishes completely, as if the iron tracks have lifted off the earth.',
    haltsTrain: false,
  },
};

/**
 * Combinatorial Item Catalog across all 5 cars.
 */
export const ITEM_CATALOG: Record<string, CombinatorialItemDef> = {
  flashlight: {
    id: 'flashlight',
    carId: 'car_01',
    label: 'Flashlight',
    tag: 'item_tool',
    weight: 25,
    position: [-2.26, 0.77, -0.89],
    worldFact:
      'Heavy-duty brushed steel railway inspection flashlight with a yellow metallic collar, resting on the port Pullman marble table.',
    perceivedDistortion:
      'The cold anodized barrel carries a faint thumbprint of soot, though the lens glass is spotless and still warm.',
  },
  master_key: {
    id: 'master_key',
    carId: 'car_01',
    label: 'Master Key',
    tag: 'item_key',
    weight: 30,
    position: [0.8, 0.96, 1.05],
    worldFact:
      'Machined brass-and-steel railway vestibule master key with asymmetric five-pin bitting suspended mid-car in the saloon.',
    perceivedDistortion:
      'The bow is warm to the touch—as if someone released it half a second before you looked down the aisle.',
  },
  conductor_id: {
    id: 'conductor_id',
    carId: 'car_01',
    label: 'Conductor ID Card',
    tag: 'item_intel',
    weight: 25,
    position: [6.8, 1.08, -1.26],
    worldFact:
      'Laminated Train Conductor / Operator credential on a woven navy fabric lanyard resting on the mahogany-and-marble fore counter.',
    perceivedDistortion:
      'The monochrome badge portrait is blurred just enough to resemble your own silhouette in the dark coach glass.',
  },
  passenger_manifest_c1: {
    id: 'passenger_manifest_c1',
    carId: 'car_01',
    label: 'Leather Journal — Manifest Note',
    tag: 'item_intel',
    weight: 20,
    position: [-6.46, 0.77, 1.05],
    worldFact:
      'Light-brown leather-bound Pullman manifest journal on the starboard marble table: Seat 04 is crossed out in pencil with the warning — "Do not open Car 4 Berth 03 after midnight."',
    perceivedDistortion:
      'A fifth signature appears faintly in damp ink at the bottom margin, written from the opposite direction.',
  },
  oil_lamp_c2: {
    id: 'oil_lamp_c2',
    carId: 'car_02',
    label: 'Car 2 Brass Master Key',
    tag: 'item_key',
    weight: 25,
    position: [-4.6, 0.96, 0.91],
    worldFact:
      'Machined antique brass master key resting above the starboard crimson velvet booth table, cut for the Car 2 forward bulkhead lock.',
    perceivedDistortion:
      'The teeth of the key feel ice-cold, vibrating faintly whenever the corner gramophone horn faces it.',
  },
  spirit_decanter_c2: {
    id: 'spirit_decanter_c2',
    carId: 'car_02',
    label: '1927 High-Proof Crystal Decanter',
    tag: 'item_tool',
    weight: 25,
    position: [7.2, 1.05, -1.56],
    worldFact:
      '150-proof crystal spirit decanter behind the curved Art Deco corner bar; seven tally notches etched along the neck.',
    perceivedDistortion:
      'Inside the clear liquor, the dark reflection of the window trees moves backward against the train.',
  },
  bar_ledger_c2: {
    id: 'bar_ledger_c2',
    carId: 'car_02',
    label: 'Leather Journal — Intercepted Note',
    tag: 'item_intel',
    weight: 30,
    position: [5.6, 1.10, -0.58],
    worldFact:
      'Light-brown leather-bound journal resting on the marble corner bar: "He doesn\'t make games for free. He\'s harvesting your attention. We are..."',
    perceivedDistortion:
      'The ink stops mid-sentence, pressed so deeply into the page that the next three sheets carry the same scar.',
  },
  gramophone_note_c2: {
    id: 'gramophone_note_c2',
    carId: 'car_02',
    label: 'Leather Journal — Note 02 (Conductor)',
    tag: 'item_intel',
    weight: 25,
    position: [-1.36, 0.77, -0.76],
    worldFact:
      'Light-brown leather-bound conductor journal on the port lounge table: "If the lights flicker three times, not twice, but three times. It\'s close. It consumes electricity to hold its form."',
    perceivedDistortion:
      'While you hold the journal open, the nearest brass sconce dips once—then pauses as if waiting to be counted.',
  },
  pressure_gauge_c3: {
    id: 'pressure_gauge_c3',
    carId: 'car_03',
    label: 'Leather Journal — Boiler Engineer Note',
    tag: 'item_intel',
    weight: 25,
    position: [-7.2, 1.15, -1.48],
    worldFact:
      'Light-brown leather-bound boiler log left on the port bulkhead ledge noting the 2-of-3 steam relief valve threshold and warning to stay off the loud upper catwalk when the knocking starts.',
    perceivedDistortion:
      'The pressure needle sketched inside the margin is drawn in soot—pointing steadily toward the crawlspace behind you.',
  },
  // Car 4: Sleeper / Berths Car + Curved Rear Corner Bar items
  bar_back_tool_c4: {
    id: 'bar_back_tool_c4',
    carId: 'car_04',
    label: 'Leather Journal — Rear Lounge Note',
    tag: 'item_tool',
    weight: 25,
    position: [-7.0, 1.10, -0.39],
    worldFact:
      'Light-brown leather-bound steward journal resting on the Car 4 curved rear corner bar counter, detailing the brake coupler pin and warning never to step onto the platform a second time.',
    perceivedDistortion:
      'Cold condensation beads along the leather spine even though the marble bar beneath it is bone-dry.',
  },
  pillow_note_c4: {
    id: 'pillow_note_c4',
    carId: 'car_04',
    label: 'Berth 01 Pillow Cipher Note',
    tag: 'item_intel',
    weight: 25,
    position: [-2.75, 1.04, -1.32],
    worldFact:
      'Folded conductor slip hidden beneath Cabin 01 pillow warning to crawl beneath the berth with the flashlight dark whenever it enters the corridor.',
    perceivedDistortion:
      'The pillow indentation is still pressed down, warm as if a head lifted away just before the door slid open.',
  },
  dining_key_c4: {
    id: 'dining_key_c4',
    carId: 'car_04',
    label: 'Sleeper Steward Master Key',
    tag: 'item_key',
    weight: 30,
    position: [2.22, 0.94, -0.45],
    worldFact:
      'Machined antique brass master berth and locomotive bulkhead key recovered from the fold-down desk inside Car 4 Cabin 02.',
    perceivedDistortion:
      'Every key groove is stamped with Car 04, even though five cars are coupled along the consist.',
  },
  berth_token_c4: {
    id: 'berth_token_c4',
    carId: 'car_04',
    label: 'Berth 03 Brass Signal Token',
    tag: 'item_key',
    weight: 20,
    position: [4.25, 1.04, -1.32],
    worldFact:
      'Stamped brass single-line railway staff token concealed inside Cabin 03 bedding.',
    perceivedDistortion:
      'The engraved station name shifts slightly whenever you glance away from the brass lamp.',
  },
  route_chart_c4: {
    id: 'route_chart_c4',
    carId: 'car_04',
    label: 'Leather Journal — Midnight Timetable Note',
    tag: 'item_intel',
    weight: 25,
    position: [9.22, 0.81, -0.45],
    worldFact:
      'Light-brown leather-bound timetable journal resting on Cabin 04 fold-down desk; every departure timestamp after midnight has been scraped away with a blade.',
    perceivedDistortion:
      'Beneath the scratched paper fibers, three station code boxes remain pressed into the next page.',
  },
  cab_breaker_c5: {
    id: 'cab_breaker_c5',
    carId: 'car_05',
    label: 'Leather Journal — Operator Cab Note',
    tag: 'item_tool',
    weight: 25,
    position: [-2.0, 0.48, -1.52],
    worldFact:
      'Light-brown leather-bound operator journal resting on the weathered blue Car 5 subway bench, recording the 5–10–24 station line and emergency cab breaker sequence.',
    perceivedDistortion:
      'The ink smells faintly of ozone and wet iron, matching the sparking fluorescent tubes overhead.',
  },
  station_key_c2: {
    id: 'station_key_c2',
    carId: 'car_02',
    label: 'Ashen Junction Master Relay Key',
    tag: 'item_key',
    weight: 30,
    position: [13.6, 1.35, 7.6],
    worldFact:
      'Brass railway relay key dropped from the Ashen Junction platform payphone coin-return chute after answering the dispatch check.',
    perceivedDistortion:
      'Cold frost clings to the bow, yet the coin chute whispered your seat number before the metal clattered out.',
  },
  station_cipher_c3: {
    id: 'station_cipher_c3',
    carId: 'car_03',
    label: 'Cinder Siding Dispatch Punchcard',
    tag: 'item_intel',
    weight: 30,
    position: [13.6, 1.35, 7.6],
    worldFact:
      'Stamped steel-edged timetable punchcard released from the Cinder Siding platform payphone box, calibrating Car 5 Finale interlocks.',
    perceivedDistortion:
      'Every perforation lines up with the flickering fluorescent tubes overhead—and one hole is still warm from the boiler.',
  },
  sprint_shoes_station: {
    id: 'sprint_shoes_station',
    carId: 'car_03',
    label: 'Track-Runner Sprint Shoes (2× Speed)',
    tag: 'item_tool',
    weight: 20,
    position: [8.4, 0.55, 6.4],
    worldFact:
      'Lightweight rubber-soled track shoes left beside the Cinder Siding bench. Wearing them doubles walking and sprinting speed (2.0×) across the train.',
    perceivedDistortion:
      'The treads are already coated in dry cinder ash, as if someone sprinted out of Car 4 and dropped them before the doors sealed.',
  },
  note_01_passenger: {
    id: 'note_01_passenger',
    carId: 'car_01',
    label: 'Leather Journal — Note 01 (Passenger)',
    tag: 'item_intel',
    weight: 25,
    position: [-4.4, 0.36, -1.05],
    worldFact:
      'Light-brown leather-bound passenger journal found under a Car 1 velvet booth seat: "If anybody finds this — I left my flashlight. Use it to blind it."',
    perceivedDistortion:
      'The graphite pressed so hard into the page that the final word tore clean through the paper.',
  },
  note_02_conductor: {
    id: 'note_02_conductor',
    carId: 'car_02',
    label: 'Leather Journal — Note 02 (Conductor)',
    tag: 'item_intel',
    weight: 25,
    position: [-8.6, 1.25, -1.52],
    worldFact:
      'Light-brown leather-bound conductor journal from Car 2: "If the lights flicker three times, not twice, but three times. It\'s close. It consumes electricity to hold its form."',
    perceivedDistortion:
      'While you hold the journal, the nearest brass sconce dips once—then pauses as if waiting to be counted.',
  },
  note_03_maintenance: {
    id: 'note_03_maintenance',
    carId: 'car_03',
    label: 'Leather Journal — Note 03 (Maintenance)',
    tag: 'item_intel',
    weight: 25,
    position: [-8.35, 1.18, 1.48],
    worldFact:
      'Light-brown leather-bound maintenance journal left beside the Car 3 electrical panel: "The power problem isn\'t electrical. I disconnected the whole panel. The knocking continued. It\'s manipulating the molecules."',
    perceivedDistortion:
      'The steel conduit beside the journal vibrates faintly at a frequency too steady to be the rails.',
  },
  note_04_suitcase: {
    id: 'note_04_suitcase',
    carId: 'car_04',
    label: 'Leather Journal — Note 04 (Suitcase)',
    tag: 'item_intel',
    weight: 25,
    position: [-5.6, 0.44, 1.15],
    worldFact:
      'Light-brown leather-bound journal resting on an abandoned Car 4 suitcase: "Don\'t Exit the Second time?"',
    perceivedDistortion:
      'The question mark is traced over three times, as though the writer was no longer sure which exit came first.',
  },
  note_05_final: {
    id: 'note_05_final',
    carId: 'car_05',
    label: 'Leather Journal — Note 05 (Final Warning)',
    tag: 'item_intel',
    weight: 25,
    position: [8.4, 1.12, -1.35],
    worldFact:
      'Light-brown leather-bound journal beside the Car 5 cab doorway covered in dozens of scratched tally lines: "I\'m adding another line, to remember the times. I\'ve tried to find a way back to society."',
    perceivedDistortion:
      'The newest tally mark along the bottom edge is still damp with black ink.',
  },
  timetable_card_24: {
    id: 'timetable_card_24',
    carId: 'car_04',
    label: 'Obscured Timetable Card ([__] – [__] – 24)',
    tag: 'item_intel',
    weight: 15,
    position: [6.2, 0.92, 1.48],
    worldFact:
      'Punched transit timetable card displaying three code positions: the first two digits are blacked out, leaving [ __ ] — [ __ ] — [ 24 ]. Cross-references Car 5 alcove markings (5, 10) → 5 – 10 – 24.',
    perceivedDistortion:
      'Along the back margin someone pressed a telephone receiver symbol beside the three slots.',
  },
};

export const NOTE_CATALOG: Record<string, NoteEntryDef> = {
  passenger_manifest_c1: {
    id: 'passenger_manifest_c1',
    code: 'MANIFEST NOTE',
    author: 'Car 01 Pullman Register',
    locationLabel: 'Car 01 · Starboard Marble Table',
    carId: 'car_01',
    body: 'Do not open Car 4 Berth 03 after midnight. Four tickets were punched at departure — Seat 04 was never supposed to board.',
    annotation: 'Counts toward unlocking the Car 02 forward bulkhead (+20 intel).',
  },
  note_01_passenger: {
    id: 'note_01_passenger',
    code: 'NOTE 01',
    author: 'A passenger',
    locationLabel: 'Car 01 · Under a velvet booth seat',
    carId: 'car_01',
    body: 'If anybody finds this — I left my flashlight. Use it to blind it.',
    annotation: 'Press [F] to toggle your flashlight beam and aim directly at the entity.',
  },
  note_02_conductor: {
    id: 'note_02_conductor',
    code: 'NOTE 02',
    author: 'A conductor',
    locationLabel: 'Car 02 · Inside the staff locker',
    carId: 'car_02',
    body: "If the lights flicker three times, not twice, but three times. It's close. It consumes electricity to hold its form.",
    annotation: '1 flicker = line instability · 2 flickers = approaching · 3 flickers = close & dangerous.',
  },
  gramophone_note_c2: {
    id: 'gramophone_note_c2',
    code: 'NOTE 02',
    author: 'A conductor',
    locationLabel: 'Car 02 · Port Lounge Marble Table',
    carId: 'car_02',
    body: "If the lights flicker three times, not twice, but three times. It's close. It consumes electricity to hold its form.",
    annotation: '1 flicker = line instability · 2 flickers = approaching · 3 flickers = close & dangerous.',
  },
  bar_ledger_c2: {
    id: 'bar_ledger_c2',
    code: 'INTERCEPTED NOTE',
    author: 'Unknown caller',
    locationLabel: 'Car 02 · Curved Art Deco Corner Bar',
    carId: 'car_02',
    body: "He doesn't make games for free. He's harvesting your attention. We are...",
    annotation: 'Counts toward unlocking the Car 03 forward bulkhead.',
  },
  note_03_maintenance: {
    id: 'note_03_maintenance',
    code: 'NOTE 03',
    author: 'A maintenance worker',
    locationLabel: 'Car 03 · Beside the electrical breaker panel',
    carId: 'car_03',
    body: "The power problem isn't electrical. I disconnected the whole panel. The knocking continued. It's manipulating the molecules.",
    annotation: 'The breaker box sits immediately beside this page.',
  },
  pressure_gauge_c3: {
    id: 'pressure_gauge_c3',
    code: 'BOILER NOTE',
    author: 'Boiler Engineer',
    locationLabel: 'Car 03 · Port Boiler Bulkhead Ledge',
    carId: 'car_03',
    body: "Bleed at least two of the three steam relief valves before trying the Car 4 bulkhead. Stay off the upper catwalk when it knocks — the steel grates carry every footstep.",
    annotation: 'Use the lower pipe crawlspace (Z −1.05) to stay quiet while bleeding valves (+25 intel).',
  },
  bar_back_tool_c4: {
    id: 'bar_back_tool_c4',
    code: 'LOUNGE NOTE',
    author: 'Night Steward',
    locationLabel: 'Car 04 · Curved Rear Lounge Bar',
    carId: 'car_04',
    body: 'The first time the side doors open, you can step onto the platform and come back. If you step off a second time, the train keeps moving without your body.',
    annotation: 'Coupler override note · Counts toward unlocking the Car 5 forward bulkhead (+25 tool).',
  },
  note_04_suitcase: {
    id: 'note_04_suitcase',
    code: 'NOTE 04',
    author: 'Someone who knows more',
    locationLabel: 'Car 04 · Inside an abandoned suitcase',
    carId: 'car_04',
    body: "Don't Exit the Second time?",
  },
  pillow_note_c4: {
    id: 'pillow_note_c4',
    code: 'PILLOW NOTE',
    author: 'Berth 01 Sleeper',
    locationLabel: 'Car 04 · Beneath Cabin 01 Pillow',
    carId: 'car_04',
    body: 'If it enters the corridor, drop low and slide beneath the berth. Keep the flashlight dark until it passes the glass.',
    annotation: 'Crouch [C] to crawl under any cabin lower bunk for full cover (+25 intel).',
  },
  route_chart_c4: {
    id: 'route_chart_c4',
    code: 'TIMETABLE NOTE',
    author: 'Sleeper Cabin 04 Desk',
    locationLabel: 'Car 04 · Cabin 04 Fold-Down Desk',
    carId: 'car_04',
    body: 'Every timestamp after midnight has been scraped off the schedule. Five cars coupled in the dark, and the station digits are split between Car 4 and the subway alcoves ahead.',
    annotation: 'Combine the Car 4 [__]–[__]–24 journal with the Car 5 alcove markings (+25 intel).',
  },
  timetable_card_24: {
    id: 'timetable_card_24',
    code: 'TIMETABLE 24',
    author: 'Nightline 05 Dispatch',
    locationLabel: 'Car 04 · Corridor Wall Ledge',
    carId: 'car_04',
    body: 'EXTERIOR STATION INTERCOM LINE — DIAL SEQUENCE:\n[  ██  ]  —  [  ██  ]  —  [  24  ]',
    annotation: 'Two numerals were scrawled onto the darkened alcoves ahead in Car 05.',
    isTimetableCard: true,
  },
  cab_breaker_c5: {
    id: 'cab_breaker_c5',
    code: 'CAB NOTE',
    author: 'Last Operator',
    locationLabel: 'Car 05 · Port Subway Commuter Bench',
    carId: 'car_05',
    body: "5 — 10 — 24. Scratched above the glass so I wouldn't forget the line. If you reach the dark cab ahead, pull the emergency brake — don't let the throttle carry us back to the start.",
    annotation: 'Grants Auxiliary Cab Override toward the Car 5 Conductor Controls (+25 tool).',
  },
  note_05_final: {
    id: 'note_05_final',
    code: 'NOTE 05',
    author: 'A final warning',
    locationLabel: 'Car 05 · Near the final door',
    carId: 'car_05',
    body: "I'm adding another line, to remember the times. I've tried to find a way back to society.",
    hasTallyMarks: true,
    tallyCount: 47,
  },
};

export const ORBITAL_DECISIONS: Record<string, OrbitalDecisionDef> = {
  decision_car_01: {
    id: 'decision_car_01',
    carId: 'car_01',
    prompt: 'Car 01 · Wide-Body Sleeper Corridor',
    options: [
      {
        id: 'c1_inspect_berths',
        label: 'Check the fore credenza crew credentials',
        subtext: 'Rational +2 · Logs World-Fact vs Perceived entry',
        angleOffsetDeg: 0,
        affinityDelta: { rational: 2 },
        proximityDelta: -0.05,
        grantItemId: 'conductor_id',
        message: 'Conductor ID Card verified & added (+25 item_intel).',
      },
      {
        id: 'c1_watch_dusk',
        label: 'Follow the silhouette pacing the starboard panes',
        subtext: 'Resonance +2 · Raises entity proximity',
        angleOffsetDeg: 120,
        affinityDelta: { resonance: 2 },
        proximityDelta: 0.22,
        journalEntry: {
          id: 'j_dusk_reflection',
          carId: 'car_01',
          title: 'Starboard Window Lag',
          tag: 'system_log',
          worldFact:
            'Double-glazed coach panes reflect interior tungsten strips at 12% opacity against dusk pines.',
          perceivedLayer:
            'Your reflection hesitated at the sleeper doorway even after you kept walking down the corridor.',
        },
        message: 'Window anomaly recorded in Dual-Layer Journal.',
      },
      {
        id: 'c1_grab_spanner',
        label: 'Claim the Pullman table inspection flashlight',
        subtext: 'Rupture +2 · Adds +25 item_tool toward unlock threshold',
        angleOffsetDeg: 240,
        affinityDelta: { rupture: 2 },
        proximityDelta: 0.06,
        grantItemId: 'flashlight',
        message: 'Metallic Flashlight acquired (+25 item_tool).',
      },
    ],
  },
  decision_car_02: {
    id: 'decision_car_02',
    carId: 'car_02',
    prompt: 'Car 02 · Bar & Lounge Cold-Shift',
    options: [
      {
        id: 'c2_audit_ledger',
        label: 'Cross-check the bar ledger against the frost line',
        subtext: 'Rational +2 · Adds +30 item_intel',
        angleOffsetDeg: 0,
        affinityDelta: { rational: 2 },
        proximityDelta: -0.04,
        grantItemId: 'bar_ledger_c2',
        message: 'Chilled Bar Service Ledger logged (+30 item_intel).',
      },
      {
        id: 'c2_take_lamp',
        label: 'Unlatch the brass gimbal oil lamp from Booth B',
        subtext: 'Rupture +2 · Adds +25 item_tool',
        angleOffsetDeg: 120,
        affinityDelta: { rupture: 2 },
        proximityDelta: 0.08,
        grantItemId: 'oil_lamp_c2',
        message: 'Gimbal Brass Oil Lamp secured (+25 item_tool).',
      },
      {
        id: 'c2_listen_winter',
        label: 'Hold silent as the winter air settles over the bar',
        subtext: 'Resonance +2 · Drops entity proximity',
        angleOffsetDeg: 240,
        affinityDelta: { resonance: 2 },
        proximityDelta: -0.14,
        message: 'Cabin hush steadied; presence drifted aft.',
      },
    ],
  },
  decision_car_03: {
    id: 'decision_car_03',
    carId: 'car_03',
    prompt: 'Car 03 · Boiler Dual-Loop Choreography',
    options: [
      {
        id: 'c3_catwalk_sprint',
        label: 'Commit to the Z +1.05 metal catwalk between valves',
        subtext: 'Rupture +2 · High grating acoustics, rapid valve bleed',
        angleOffsetDeg: 0,
        affinityDelta: { rupture: 2 },
        proximityDelta: 0.12,
        journalEntry: {
          id: 'j_c3_catwalk',
          carId: 'car_03',
          title: 'Upper Catwalk Acoustic Profile',
          tag: 'system_log',
          worldFact:
            'Steel diamond-grating catwalk at Z = +1.05 m offers unobstructed movement at 3.6 m/s with elevated footstep resonance.',
          perceivedLayer:
            'Every clang beneath your boots echoes back twice—once from the boiler hull, once from the darkness behind you.',
        },
        message: 'Catwalk acoustic profile logged.',
      },
      {
        id: 'c3_crawlspace_hide',
        label: 'Drop into the Z -1.05 pipe crawlspace (Y = 0.95 m)',
        subtext: 'Rational +2 · Muffled acoustics & concealed sightlines',
        angleOffsetDeg: 120,
        affinityDelta: { rational: 2 },
        proximityDelta: -0.12,
        grantItemId: 'pressure_gauge_c3',
        message: 'Crawlspace stealth path & Pressure Chart recorded.',
      },
      {
        id: 'c3_steam_veil',
        label: 'Use vented steam plumes to break line-of-sight',
        subtext: 'Resonance +2 · Logs steam occlusion entry',
        angleOffsetDeg: 240,
        affinityDelta: { resonance: 2 },
        proximityDelta: 0.05,
        journalEntry: {
          id: 'j_c3_steam_veil',
          carId: 'car_03',
          title: 'Steam Relief Plume Occlusion',
          tag: 'system_log',
          worldFact:
            'Bleeding 2 of 3 relief valves vents opaque vapor clouds and reduces boiler pressure below 65 PSI to release the forward bulkhead.',
          perceivedLayer:
            'Inside the white hiss of the steam, shapes hold still for an instant before dissolving into condensation.',
        },
        message: 'Steam occlusion behavior recorded in Journal.',
      },
    ],
  },
  decision_car_04: {
    id: 'decision_car_04',
    carId: 'car_04',
    prompt: 'Car 04 · Asymmetric Sleeper Berths & Curved Bar',
    options: [
      {
        id: 'c4_slip_behind_bar',
        label: 'Slip behind the curved corner bar for the coupler wrench',
        subtext: 'Rupture +2 · +25 item_tool',
        angleOffsetDeg: 0,
        affinityDelta: { rupture: 2 },
        proximityDelta: 0.06,
        grantItemId: 'bar_back_tool_c4',
        message: 'Corner Bar Coupler Pin Wrench secured (+25 item_tool).',
      },
      {
        id: 'c4_check_under_berth',
        label: 'Duck beneath a lower sleeper bunk as the lights dim',
        subtext: 'Rational +2 · Drops entity proximity & logs stealth cover',
        angleOffsetDeg: 120,
        affinityDelta: { rational: 2 },
        proximityDelta: -0.16,
        journalEntry: {
          id: 'j_c4_under_berth',
          carId: 'car_04',
          title: 'Under-Berth Acoustic Dead Zone',
          tag: 'system_log',
          worldFact:
            'All four wide-body lower bunks sit 0.72 m clear of the cabin floorboards, providing crawlable low-profile cover.',
          perceivedLayer:
            'From floor level, slow footsteps pause outside the sliding door tracks before fading toward the locomotive.',
        },
        message: 'Under-berth hiding protocol logged.',
      },
      {
        id: 'c4_listen_silence',
        label: 'Stand still in the offset corridor during the sensory strip',
        subtext: 'Resonance +2 · Surges proximity toward anomaly threshold',
        angleOffsetDeg: 240,
        affinityDelta: { resonance: 2 },
        proximityDelta: 0.24,
        grantItemId: 'pillow_note_c4',
        message: 'Sensory strip intensified; Berth 01 Cipher Note added.',
      },
    ],
  },
  decision_car_05: {
    id: 'decision_car_05',
    carId: 'car_05',
    prompt: 'Car 05 · Engine & Command Cab Finale',
    options: [
      {
        id: 'c5_brake',
        label: 'Favor Mechanical Emergency Brake & Decouple',
        subtext: 'Rational +3 · Weights Mechanical Stop branch',
        angleOffsetDeg: 0,
        affinityDelta: { rational: 3 },
        proximityDelta: -0.22,
        grantItemId: 'cab_breaker_c5',
        message: 'Aux Breaker Fuse pulled & mechanical brake primed.',
      },
      {
        id: 'c5_ride',
        label: 'Favor Resonance Crossing into the night rails',
        subtext: 'Resonance +4 · Raises proximity for Void Convergence',
        angleOffsetDeg: 180,
        affinityDelta: { resonance: 4 },
        proximityDelta: 0.26,
        message: 'Resonance alignment heightened at the Command Console.',
      },
    ],
  },
  decision_station_payphone_c2: {
    id: 'decision_station_payphone_c2',
    carId: 'car_02',
    prompt: 'Ashen Junction Payphone · "How many notches mark the 1927 bar decanter?"',
    options: [
      {
        id: 'phone_c2_seven',
        label: 'Answer: "Seven notches along the crystal neck"',
        subtext: 'Correct · Releases Ashen Junction Relay Key (+30 item_key)',
        angleOffsetDeg: 0,
        affinityDelta: { rational: 2 },
        proximityDelta: -0.06,
        grantItemId: 'station_key_c2',
        message: 'Coin return clicks open — Ashen Junction Master Relay Key (+30 item_key) acquired!',
      },
      {
        id: 'phone_c2_three',
        label: 'Answer: "Three frost rings on the mahogany counter"',
        subtext: 'False reading · Line crackles & raises entity proximity',
        angleOffsetDeg: 120,
        affinityDelta: { resonance: 1 },
        proximityDelta: 0.16,
        journalEntry: {
          id: 'j_station_c2_wrong',
          carId: 'car_02',
          title: 'Ashen Junction Payphone Static',
          tag: 'system_log',
          worldFact:
            'Station emergency handset requires verification from the Car 2 lounge bar inventory before releasing the relay key chute.',
          perceivedLayer:
            'The breathing on the other end paused, then matched the exact rhythm of your pulse.',
        },
        message: 'Wrong answer — static surges across the fluorescent tubes.',
      },
      {
        id: 'phone_c2_hangup',
        label: 'Set the cold handset back on the cradle',
        subtext: 'Step away · Check the Corner Bar clues first',
        angleOffsetDeg: 240,
        affinityDelta: { rational: 1 },
        proximityDelta: -0.02,
        message: 'Handset cradled. The payphone hum lingers in the mist.',
      },
    ],
  },
  decision_station_payphone_c3: {
    id: 'decision_station_payphone_c3',
    carId: 'car_03',
    prompt: 'Cinder Siding Payphone · "How many relief valves steady the boiler bulkhead?"',
    options: [
      {
        id: 'phone_c3_two',
        label: 'Answer: "Two of three valves, dropping below 65 PSI"',
        subtext: 'Correct · Releases Cinder Siding Dispatch Punchcard (+30 item_intel)',
        angleOffsetDeg: 0,
        affinityDelta: { rational: 2 },
        proximityDelta: -0.06,
        grantItemId: 'station_cipher_c3',
        message: 'Dispatch chute unlatches — Cinder Siding Dispatch Punchcard (+30 item_intel) acquired!',
      },
      {
        id: 'phone_c3_all',
        label: 'Answer: "Seal every valve and starve the furnace"',
        subtext: 'False reading · Steam surge & raises entity proximity',
        angleOffsetDeg: 120,
        affinityDelta: { rupture: 1 },
        proximityDelta: 0.18,
        journalEntry: {
          id: 'j_station_c3_wrong',
          carId: 'car_03',
          title: 'Cinder Siding Line Interference',
          tag: 'system_log',
          worldFact:
            'Car 3 boiler engineering chart specifies bleeding 2 of 3 relief valves to stabilize below 65 PSI.',
          perceivedLayer:
            'A distant whistle answered through the earpiece—coming from inside the train behind you.',
        },
        message: 'Incorrect pressure code — overhead fluorescents dip sharply.',
      },
      {
        id: 'phone_c3_hangup',
        label: 'Replace the receiver and watch the open train door',
        subtext: 'Step away · Return to inspect Car 3 pressure chart',
        angleOffsetDeg: 240,
        affinityDelta: { rational: 1 },
        proximityDelta: -0.02,
        message: 'Handset replaced; floor steam drifts across the wet slate.',
      },
    ],
  },
};

export const CAR_NODES: Record<CarNodeId, CarNodeSpec> = {
  car_01: {
    id: 'car_01',
    index: 1,
    name: 'Grand Pullman Saloon & Parlour',
    widthM: 3.7,
    biome: 'forest_dusk',
    biomeLabel: 'Dusk Pine Forest',
    baseTempF: 72,
    baseProximity: 0.14,
    unlockThreshold: 50,
    nextNodeId: 'car_02',
    prevNodeId: null,
    defaultDecisionId: 'decision_car_01',
    zones: [
      { id: 'c1_rear_v', kind: 'vestibule', label: 'Rear Marble Vestibule', xRange: [-12.5, -10.0], zRange: [-1.85, 1.85] },
      { id: 'c1_saloon', kind: 'corridor', label: 'First-Class Pullman Velvet Saloon', xRange: [-10.0, 4.5], zRange: [-1.85, 1.85] },
      { id: 'c1_parlour', kind: 'bar_end', label: 'Fore Tea Credenza & Parlour', xRange: [4.5, 10.0], zRange: [-1.85, 1.85] },
      { id: 'c1_front_v', kind: 'vestibule', label: 'Front Marble Vestibule', xRange: [10.0, 12.5], zRange: [-1.85, 1.85] },
    ],
    hotspots: [
      { id: 'hs_c1_manifest', label: 'Leather Journal — Manifest Note (+20 intel)', actionHint: 'Marble Table · Click or press [E] to Grab & Read', position: [-6.46, 0.77, 1.05], kind: 'item', itemId: 'passenger_manifest_c1' },
      { id: 'hs_c1_note_01', label: 'Leather Journal — Note 01 (+25 intel)', actionHint: 'Under Seat · Click or press [E] to Grab & Read', position: [-4.4, 0.36, -1.05], kind: 'item', itemId: 'note_01_passenger' },
      { id: 'hs_c1_flashlight', label: 'Pick up Flashlight', actionHint: 'Click or press [E]', position: [-2.26, 0.77, -0.89], kind: 'item', itemId: 'flashlight' },
      { id: 'hs_c1_master_key', label: 'Pick up Master Key', actionHint: 'Click or press [E]', position: [0.8, 0.96, 1.05], kind: 'item', itemId: 'master_key' },
      { id: 'hs_c1_conductor_id', label: 'Pick up ID Card', actionHint: 'Click or press [E]', position: [6.8, 1.08, -1.26], kind: 'item', itemId: 'conductor_id' },
      { id: 'hs_c1_front', label: 'Front Bulkhead → Car 2 Grand Bar (Score ≥ 50)', actionHint: 'Double-click or press [E]', position: [12.05, 1.35, 0.0], kind: 'door_front' },
    ],
  },
  car_02: {
    id: 'car_02',
    index: 2,
    name: 'Grand Corner Bar & Cabaret Lounge',
    widthM: 3.7,
    biome: 'winter_snow',
    biomeLabel: 'Winter Bare Birch & Snow',
    baseTempF: 48,
    baseProximity: 0.34,
    unlockThreshold: 50,
    nextNodeId: 'car_03',
    prevNodeId: 'car_01',
    defaultDecisionId: 'decision_car_02',
    zones: [
      { id: 'c2_rear_v', kind: 'vestibule', label: 'Rear Marble Vestibule', xRange: [-12.5, -10.0], zRange: [-1.85, 1.85] },
      { id: 'c2_booths', kind: 'corridor', label: 'Round Velvet Booths & Bistro Tables', xRange: [-10.0, 2.8], zRange: [-1.85, 1.85] },
      { id: 'c2_corner_bar', kind: 'bar_end', label: 'Curved Art Deco Corner Bar', xRange: [2.8, 10.0], zRange: [-1.85, 0.2] },
      { id: 'c2_cabaret', kind: 'corridor', label: 'Starboard Cocktail Tables', xRange: [2.8, 10.0], zRange: [0.2, 1.85] },
      { id: 'c2_front_v', kind: 'vestibule', label: 'Front Marble Vestibule', xRange: [10.0, 12.5], zRange: [-1.85, 1.85] },
    ],
    hotspots: [
      { id: 'hs_c2_music_player', label: 'Brass Gramophone — Mozart Horror Instrumental', actionHint: 'Click or press [E] to Turn ON / OFF', position: [-8.8, 1.05, 1.43], kind: 'gramophone_player' },
      { id: 'hs_c2_lamp', label: 'Pick up Car 2 Master Key (+25 key)', actionHint: 'Starboard Booth Table · Click or press [E]', position: [-4.6, 0.96, 0.91], kind: 'item', itemId: 'oil_lamp_c2' },
      { id: 'hs_c2_gramophone', label: 'Leather Journal — Note 02 (+25 intel)', actionHint: 'Lounge Table · Click or press [E] to Grab & Read', position: [-1.36, 0.77, -0.76], kind: 'item', itemId: 'gramophone_note_c2' },
      { id: 'hs_c2_ledger', label: 'Leather Journal — Intercepted Note (+30 intel)', actionHint: 'Corner Bar Counter · Click or press [E] to Grab & Read', position: [5.6, 1.10, -0.58], kind: 'item', itemId: 'bar_ledger_c2' },
      { id: 'hs_c2_spirits', label: '1927 Crystal Decanter (+25 tool)', actionHint: 'Behind Corner Bar · Click or press [E]', position: [7.2, 1.05, -1.56], kind: 'item', itemId: 'spirit_decanter_c2' },
      { id: 'hs_c2_rear', label: 'Rear Bulkhead → Car 1 Pullman Saloon', actionHint: 'Double-click or press [E]', position: [-12.05, 1.35, 0.0], kind: 'door_rear' },
      { id: 'hs_c2_front', label: 'Front Bulkhead → Car 3 Boiler (Score ≥ 50)', actionHint: 'Double-click or press [E]', position: [12.05, 1.35, 0.0], kind: 'door_front' },
      { id: 'hs_c2_station_door', label: 'Operational Side Door · Ashen Junction Platform', actionHint: 'Double-click or press [E] to Cycle Pneumatic Door', position: [11.2, 1.35, 1.62], kind: 'station_door' },
    ],
  },
  car_03: {
    id: 'car_03',
    index: 3,
    name: 'Maintenance / Boiler Car',
    widthM: 3.6,
    biome: 'autumn_fog',
    biomeLabel: 'Desolate Autumn & Ground Fog',
    baseTempF: 78,
    baseProximity: 0.44,
    unlockThreshold: 50,
    nextNodeId: 'car_04',
    prevNodeId: 'car_02',
    defaultDecisionId: 'decision_car_03',
    zones: [
      { id: 'c3_rear_v', kind: 'vestibule', label: 'Rear Vestibule', xRange: [-12.5, -10.0], zRange: [-1.8, 1.8] },
      { id: 'c3_catwalk', kind: 'boiler_loop', label: 'Upper Catwalk (Z +1.05 · Loud)', xRange: [-6.0, 6.0], zRange: [0.65, 1.8] },
      { id: 'c3_crawl', kind: 'boiler_loop', label: 'Pipe Crawlspace (Z -1.05 · Y 0.95m)', xRange: [-5.6, 5.6], zRange: [-1.8, -0.65] },
      { id: 'c3_cross', kind: 'corridor', label: 'Boiler Crossover Bay', xRange: [-10.0, 10.0], zRange: [-1.8, 1.8] },
      { id: 'c3_front_v', kind: 'vestibule', label: 'Front Vestibule', xRange: [10.0, 12.5], zRange: [-1.8, 1.8] },
    ],
    hotspots: [
      { id: 'hs_c3_note_03', label: 'Leather Journal — Note 03 (+25 intel)', actionHint: 'Beside Panel · Click or press [E] to Grab & Read', position: [-8.35, 1.18, 1.48], kind: 'item', itemId: 'note_03_maintenance' },
      { id: 'hs_c3_breaker', label: 'Car 3 Electrical Breaker Panel', actionHint: 'Click or press [E] to Restore Door Power', position: [-8.35, 1.52, 1.62], kind: 'breaker_panel' },
      { id: 'hs_c3_chart', label: 'Leather Journal — Boiler Note (+25 intel)', actionHint: 'Port Wall Ledge · Click or press [E] to Grab & Read', position: [-7.2, 1.15, -1.48], kind: 'item', itemId: 'pressure_gauge_c3' },
      { id: 'hs_c3_valve_rear', label: 'Steam Relief Valve 01 (Rear Manifold)', actionHint: 'Double-click or press [E] to Bleed', position: [-7.2, 1.35, 1.48], kind: 'valve', valveId: 'valve_rear' },
      { id: 'hs_c3_valve_mid', label: 'Steam Relief Valve 02 (Crawlspace Sub-Floor)', actionHint: 'Double-click or press [E] to Bleed', position: [0.0, 0.88, -1.52], kind: 'valve', valveId: 'valve_mid_lower' },
      { id: 'hs_c3_valve_front', label: 'Steam Relief Valve 03 (Forward Catwalk)', actionHint: 'Double-click or press [E] to Bleed', position: [7.0, 1.35, 1.48], kind: 'valve', valveId: 'valve_front' },
      { id: 'hs_c3_rear', label: 'Rear Bulkhead → Car 2 (Bar & Lounge)', actionHint: 'Double-click or press [E]', position: [-12.05, 1.35, 0.0], kind: 'door_rear' },
      { id: 'hs_c3_front', label: 'Front Bulkhead → Car 4 (Bleed 2/3 Valves)', actionHint: 'Double-click or press [E]', position: [12.05, 1.35, 0.0], kind: 'door_front' },
    ],
  },
  car_04: {
    id: 'car_04',
    index: 4,
    name: 'Sleeper / Berths & Curved Lounge',
    widthM: 3.7,
    biome: 'midnight_pine',
    biomeLabel: 'Midnight Pine Ridge',
    baseTempF: 60,
    baseProximity: 0.58,
    unlockThreshold: 50,
    nextNodeId: 'car_05',
    prevNodeId: 'car_03',
    defaultDecisionId: 'decision_car_04',
    zones: [
      { id: 'c4_rear_v', kind: 'vestibule', label: 'Rear Vestibule', xRange: [-12.5, -10.0], zRange: [-1.85, 1.85] },
      { id: 'c4_bar', kind: 'bar_end', label: 'Curved Rear Corner Bar & Lounge', xRange: [-10.0, -4.1], zRange: [-1.85, 1.85] },
      { id: 'c4_corridor', kind: 'corridor', label: 'Offset Starboard Corridor (Z +1.05..+1.85)', xRange: [-4.1, 10.0], zRange: [0.85, 1.85] },
      { id: 'c4_cab1', kind: 'sleeper_cabins', label: 'Sleeper Cabin 01 (Disturbed)', xRange: [-4.1, -0.6], zRange: [-1.85, 0.85] },
      { id: 'c4_cab2', kind: 'sleeper_cabins', label: 'Sleeper Cabin 02 (Steward Berth)', xRange: [-0.6, 2.9], zRange: [-1.85, 0.85] },
      { id: 'c4_cab3', kind: 'sleeper_cabins', label: 'Sleeper Cabin 03 (Vacant Berth)', xRange: [2.9, 6.4], zRange: [-1.85, 0.85] },
      { id: 'c4_cab4', kind: 'sleeper_cabins', label: 'Sleeper Cabin 04 (Timetable Desk)', xRange: [6.4, 9.9], zRange: [-1.85, 0.85] },
      { id: 'c4_front_v', kind: 'vestibule', label: 'Front Vestibule', xRange: [10.0, 12.5], zRange: [-1.85, 1.85] },
    ],
    hotspots: [
      // Curved rear corner bar & corridor journals
      { id: 'hs_c4_bar_tool', label: 'Leather Journal — Rear Lounge Note (+25 tool)', actionHint: 'Curved Bar Counter · Click or press [E] to Grab & Read', position: [-7.0, 1.10, -0.39], kind: 'item', itemId: 'bar_back_tool_c4' },
      { id: 'hs_c4_note_04', label: 'Leather Journal — Note 04 (+25 intel)', actionHint: 'Suitcase · Click or press [E] to Grab & Read', position: [-5.6, 0.44, 1.15], kind: 'item', itemId: 'note_04_suitcase' },
      { id: 'hs_c4_timetable', label: 'Leather Journal — Timetable 24 (+15 intel)', actionHint: 'Corridor Ledge · Click or press [E] to Grab & Read', position: [6.2, 0.92, 1.56], kind: 'item', itemId: 'timetable_card_24' },
      // 4 Sliding Cabin Doors (along Z = +0.85 corridor wall)
      { id: 'hs_c4_door_1', label: 'Cabin 01 Sliding Door', actionHint: 'Double-click or [E] to Slide Door', position: [-2.35, 1.25, 0.92], kind: 'cabin_door', cabinId: 'cabin_01' },
      { id: 'hs_c4_door_2', label: 'Cabin 02 Sliding Door', actionHint: 'Double-click or [E] to Slide Door', position: [1.15, 1.25, 0.92], kind: 'cabin_door', cabinId: 'cabin_02' },
      { id: 'hs_c4_door_3', label: 'Cabin 03 Sliding Door', actionHint: 'Double-click or [E] to Slide Door', position: [4.65, 1.25, 0.92], kind: 'cabin_door', cabinId: 'cabin_03' },
      { id: 'hs_c4_door_4', label: 'Cabin 04 Sliding Door', actionHint: 'Double-click or [E] to Slide Door', position: [8.15, 1.25, 0.92], kind: 'cabin_door', cabinId: 'cabin_04' },
      // 4 Pillow / Bedding Inspectables
      { id: 'hs_c4_pillow_1', label: 'Cabin 01 Disturbed Pillow & Bedding', actionHint: 'Inspect beneath pillow · Double-click or [E]', position: [-3.05, 1.06, -1.35], kind: 'pillow', cabinId: 'cabin_01' },
      { id: 'hs_c4_pillow_2', label: 'Cabin 02 Folded Bedding', actionHint: 'Inspect pillow · Double-click or [E]', position: [0.45, 1.06, -1.35], kind: 'pillow', cabinId: 'cabin_02' },
      { id: 'hs_c4_pillow_3', label: 'Cabin 03 Torn Pillow Seam', actionHint: 'Inspect bedding · Double-click or [E]', position: [3.95, 1.06, -1.35], kind: 'pillow', cabinId: 'cabin_03' },
      { id: 'hs_c4_pillow_4', label: 'Cabin 04 Damp Bedding', actionHint: 'Inspect pillow · Double-click or [E]', position: [7.45, 1.06, -1.35], kind: 'pillow', cabinId: 'cabin_04' },
      // Cabin Fold-Down Desk Items
      { id: 'hs_c4_key', label: 'Pick up Sleeper Steward Master Key (+30 key)', actionHint: 'Cabin 02 Desk · Click or press [E]', position: [2.22, 0.94, -0.45], kind: 'item', itemId: 'dining_key_c4' },
      { id: 'hs_c4_chart', label: 'Leather Journal — Timetable Note (+25 intel)', actionHint: 'Cabin 04 Desk · Click or press [E] to Grab & Read', position: [9.22, 0.81, -0.45], kind: 'item', itemId: 'route_chart_c4' },
      // Bulkheads
      { id: 'hs_c4_rear', label: 'Rear Bulkhead → Car 3 (Boiler)', actionHint: 'Double-click or press [E]', position: [-12.05, 1.35, 0.0], kind: 'door_rear' },
      { id: 'hs_c4_front', label: 'Front Bulkhead → Car 5 Engine Cab (Score ≥ 50)', actionHint: 'Double-click or press [E]', position: [12.05, 1.35, 0.0], kind: 'door_front' },
    ],
  },
  car_05: {
    id: 'car_05',
    index: 5,
    name: 'Subway Corridor & Conductor Cab',
    widthM: 3.7,
    biome: 'void_beacons',
    biomeLabel: 'Rushing Night Rails & Signal Beacons',
    baseTempF: 46,
    baseProximity: 0.72,
    unlockThreshold: 100,
    nextNodeId: null,
    prevNodeId: 'car_04',
    defaultDecisionId: 'decision_car_05',
    zones: [
      { id: 'c5_rear_v', kind: 'vestibule', label: 'Rear Subway Threshold', xRange: [-12.5, -10.0], zRange: [-1.85, 1.85] },
      { id: 'c5_corridor', kind: 'corridor', label: 'Subway Commuter Corridor', xRange: [-10.0, 9.2], zRange: [-1.85, 1.85] },
      { id: 'c5_deck', kind: 'command_deck', label: 'Dark Conductor Cab', xRange: [9.2, 12.5], zRange: [-1.85, 1.85] },
    ],
    hotspots: [
      { id: 'hs_c5_fuse', label: 'Leather Journal — Operator Cab Note (+25 tool)', actionHint: 'Transit Bench · Click or press [E] to Grab & Read', position: [-2.0, 0.48, -1.52], kind: 'item', itemId: 'cab_breaker_c5' },
      { id: 'hs_c5_note_05', label: 'Leather Journal — Note 05 (+25 intel)', actionHint: 'Near Final Door · Click or press [E] to Grab & Read', position: [8.4, 1.12, -1.35], kind: 'item', itemId: 'note_05_final' },
      { id: 'hs_c5_finale', label: 'Conductor Controls (Brake / Throttle)', actionHint: 'Double-click or press [E] to Engage Sequence', position: [11.1, 1.25, 0.0], kind: 'finale_console' },
      { id: 'hs_c5_rear', label: 'Rear Bulkhead → Car 4 (Sleeper Berths)', actionHint: 'Double-click or press [E]', position: [-12.05, 1.35, 0.0], kind: 'door_rear' },
    ],
  },
};

export const CAR_NODE_ORDER: CarNodeId[] = [
  'car_01',
  'car_02',
  'car_03',
  'car_04',
  'car_05',
];

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

/**
 * Deterministic physiological horror ramp (0.0 -> 1.0).
 * Begins stripping ambient rail clatter and desaturating lights above 0.58 proximity,
 * peaking tightly near 0.92+ (softened slightly when hiding under a sleeper berth).
 */
export function computeSensoryStripLevel(
  entityProximity: number,
  underBerth: boolean,
  trainHalted: boolean,
): number {
  if (trainHalted) return 0.15;
  const raw = clamp((entityProximity - 0.55) / 0.42, 0, 1);
  const eased = raw * raw * (3 - 2 * raw);
  return Math.round((underBerth ? eased * 0.72 : eased) * 1000) / 1000;
}

/**
 * Car 5 Full-Consist Combinatorial Finale Evaluator across ALL 5 cars + Car 3 valves.
 */
export function computeFinaleEvaluation(state: GameState): {
  totalScore: number;
  threshold: number;
  ready: boolean;
  intelScore: number;
  mechanicalScore: number;
  valveBonus: number;
  projectedBranch: FinaleEndingId;
  reason: string;
} {
  let intelScore = 0;
  let mechanicalScore = 0;

  for (const id of state.inventory) {
    const def = ITEM_CATALOG[id];
    if (!def) continue;
    if (def.tag === 'item_intel') {
      intelScore += def.weight;
    } else {
      mechanicalScore += def.weight;
    }
  }

  const valveBonus = state.car3.valvesBledCount * 25;
  const totalScore = intelScore + mechanicalScore + valveBonus;
  const threshold = 100;
  const ready = totalScore >= threshold;

  let projectedBranch: FinaleEndingId = 'MECHANICAL_STOP';
  if (
    state.affinity.resonance >= state.affinity.rational + 2 ||
    (state.entityProximity >= 0.82 && state.affinity.resonance >= 2)
  ) {
    projectedBranch = 'VOID_CONVERGENCE';
  } else if (intelScore > mechanicalScore + valveBonus * 0.5) {
    projectedBranch = 'ARCHIVE_REVELATION';
  } else {
    projectedBranch = 'MECHANICAL_STOP';
  }

  return {
    totalScore,
    threshold,
    ready,
    intelScore,
    mechanicalScore,
    valveBonus,
    projectedBranch,
    reason: ready
      ? `Consist score ${totalScore}/${threshold} ready → ${FINALE_ENDINGS[projectedBranch].title}`
      : `Need consist score ≥ ${threshold} (current ${totalScore}: items + boiler valves)`,
  };
}

/**
 * Multi-Vector Combinatorial Unlock Scoring Function per Car.
 */
export function computeNodeUnlockScore(
  state: GameState,
  nodeId: CarNodeId = state.currentNodeId,
): {
  score: number;
  threshold: number;
  unlocked: boolean;
  breakdown: { itemId: string; label: string; tag: ItemTag; contribution: number }[];
  reason: string;
} {
  const spec = CAR_NODES[nodeId];
  const breakdown: {
    itemId: string;
    label: string;
    tag: ItemTag;
    contribution: number;
  }[] = [];

  if (nodeId === 'car_05') {
    const fin = computeFinaleEvaluation(state);
    for (const id of state.inventory) {
      const def = ITEM_CATALOG[id];
      if (def) {
        breakdown.push({
          itemId: id,
          label: def.label,
          tag: def.tag,
          contribution: def.weight,
        });
      }
    }
    return {
      score: fin.totalScore,
      threshold: fin.threshold,
      unlocked: fin.ready,
      breakdown,
      reason: fin.reason,
    };
  }

  let sum = 0;
  for (const id of state.inventory) {
    const def = ITEM_CATALOG[id];
    if (!def) continue;
    const isLocal = def.carId === nodeId;
    const contribution = isLocal
      ? def.weight
      : def.tag === 'item_tool' || def.tag === 'item_key'
        ? Math.floor(def.weight * 0.5)
        : 0;
    if (contribution > 0) {
      sum += contribution;
      breakdown.push({
        itemId: id,
        label: def.label,
        tag: def.tag,
        contribution,
      });
    }
  }

  if (nodeId === 'car_03') {
    const breakerCredit = state.car3BreakerRestored ? 25 : 0;
    const score = state.car3.valvesBledCount * 25 + breakerCredit;
    const threshold = state.car3.requiredValves * 25;
    const unlocked = state.car3.pressureStabilized || score >= threshold;
    return {
      score,
      threshold,
      unlocked,
      breakdown,
      reason: unlocked
        ? `Bulkhead released (${state.car3.valvesBledCount}/3 valves${state.car3BreakerRestored ? ' + breaker restored' : ''} · ${state.car3.boilerPressurePsi} PSI)`
        : `Bleed ${state.car3.requiredValves - state.car3.valvesBledCount} more Steam Relief Valve(s) or restore Breaker Panel`,
    };
  }

  const unlocked = sum >= spec.unlockThreshold;
  return {
    score: sum,
    threshold: spec.unlockThreshold,
    unlocked,
    breakdown,
    reason: unlocked
      ? `Combinatorial score ${sum}/${spec.unlockThreshold} satisfied`
      : `Need score ≥ ${spec.unlockThreshold} (current ${sum}) via any item combination`,
  };
}

export function resolveActiveZoneLabel(
  carId: CarNodeId,
  x: number,
  z: number,
  underBerth = false,
): string {
  if (z > 1.92 && (carId === 'car_02' || carId === 'car_03')) {
    return carId === 'car_02'
      ? 'Station Layer · Ashen Junction Platform'
      : 'Station Layer · Cinder Siding Platform';
  }
  if (carId === 'car_04' && underBerth) {
    return 'Under-Berth Crawlspace (Hidden · Y 0.56m)';
  }
  const spec = CAR_NODES[carId];
  for (const zDef of spec.zones) {
    if (
      x >= zDef.xRange[0] &&
      x <= zDef.xRange[1] &&
      z >= zDef.zRange[0] &&
      z <= zDef.zRange[1]
    ) {
      return zDef.label;
    }
  }
  return spec.name;
}

export function createInitialGameState(
  initialCar: CarNodeId = 'car_01',
): GameState {
  const spec = CAR_NODES[initialCar];
  return {
    tick: 0,
    paused: false,
    currentNodeId: initialCar,
    flags: {
      transitionPlayed_car2_to_car3: false,
      transitionPlayed_car3_to_car4: false,
      transitionPlayed_car4_to_car5: false,
      eventPlayed_car4_sleeper_lunge: false,
      eventPlayed_second_station_exit: false,
    },
    inventory: [],
    affinity: {
      rational: 0,
      resonance: 0,
      rupture: 0,
    },
    entityProximity: spec.baseProximity,
    sensoryStripLevel: computeSensoryStripLevel(spec.baseProximity, false, false),
    noiseLevel: 10,
    temperatureF: spec.baseTempF,
    car3: {
      valves: {
        valve_rear: false,
        valve_mid_lower: false,
        valve_front: false,
      },
      valvesBledCount: 0,
      requiredValves: 2,
      pressureStabilized: false,
      boilerPressurePsi: 185,
      activeLane: 'crossover',
    },
    car4: {
      // First sleeper cabin (Cabin 01) starts open; Cabins 02–04 start closed so players peer through their square glass windows and slide them open!
      cabinDoors: {
        cabin_01: true,
        cabin_02: false,
        cabin_03: false,
        cabin_04: false,
      },
      inspectedPillows: {
        cabin_01: false,
        cabin_02: false,
        cabin_03: false,
        cabin_04: false,
      },
      underBerthHiding: false,
    },
    station: {
      activeCarId: null,
      phase: 'closed',
      visitedCars: {
        car_02: false,
        car_03: false,
      },
      payphoneSolved: {
        car_02: false,
        car_03: false,
      },
      doorEventCount: 0,
      hasStoppedAtCar3Station: false,
      sprintShoesCollected: false,
    },
    hasSprintShoes: false,
    visitCounts: {
      car_01: initialCar === 'car_01' ? 1 : 0,
      car_02: initialCar === 'car_02' ? 1 : 0,
      car_03: initialCar === 'car_03' ? 1 : 0,
      car_04: initialCar === 'car_04' ? 1 : 0,
      car_05: initialCar === 'car_05' ? 1 : 0,
    },
    stationExitCount: 0,
    car3BreakerRestored: false,
    unknownCallerHeard: false,
    ajarCabinDoorId: null,
    finaleEnding: null,
    trainHalted: false,
    journal: [
      {
        id: 'j_init_widebody',
        carId: 'car_01',
        title: 'Wide-Body Consist Geometry',
        tag: 'system_log',
        discoveredTick: 0,
        worldFact:
          'Five coupled wide-body cars (25.0 m × 3.7 m × 3.0 m; Car 3 Boiler 3.6 m). Bulkheads release via combinatorial score ≥ 50, Car 3 valves (2/3), and Car 5 Finale Console (≥ 100).',
        perceivedLayer:
          'The corridor feels wider than a passenger coach should be—yet every door behind you seems narrower the moment you look back.',
      },
    ],
    activeDecisionId: null,
    lastEventMessage:
      'Car 01 Wide-Body Sleeper & Lounge loaded — collect any items summing ≥ 50 (double-click or [E]) to unlock the forward bellows.',
  };
}

function addJournalEntry(
  journal: DualLayerJournalEntry[],
  entry: DualLayerJournalEntry,
): DualLayerJournalEntry[] {
  if (journal.some((e) => e.id === entry.id)) return journal;
  return [entry, ...journal];
}

/**
 * Pure Immutable Deterministic Game Reducer.
 */
export function gameReducer(state: GameState, action: GameAction): GameState {
  switch (action.type) {
    case 'TOGGLE_PAUSE': {
      const paused =
        typeof action.paused === 'boolean' ? action.paused : !state.paused;
      return {
        ...state,
        paused,
        lastEventMessage: paused
          ? 'Simulation paused — fixed-timestep clock halted.'
          : 'Simulation resumed.',
      };
    }

    case 'RESET_JOURNEY':
      return createInitialGameState('car_01');

    case 'RESTORE_STATE': {
      const base = createInitialGameState(action.state.currentNodeId);
      return {
        ...base,
        ...action.state,
        flags: {
          ...base.flags,
          ...action.state.flags,
        },
        visitCounts: action.state.visitCounts ?? base.visitCounts,
        stationExitCount: action.state.stationExitCount ?? 0,
        car3BreakerRestored: Boolean(action.state.car3BreakerRestored),
        unknownCallerHeard: Boolean(action.state.unknownCallerHeard),
        ajarCabinDoorId: action.state.ajarCabinDoorId ?? null,
        paused: false,
        activeDecisionId: null,
        lastEventMessage: `Restored saved journey in Car 0${CAR_NODES[action.state.currentNodeId].index}.`,
      };
    }

    case 'FIXED_TICK': {
      if (state.paused) return state;
      const spec = CAR_NODES[state.currentNodeId];
      const nextProximity =
        typeof action.creatureProximity === 'number'
          ? clamp(action.creatureProximity, 0, 1)
          : state.entityProximity;
      const boilerBonus =
        state.currentNodeId === 'car_03'
          ? (3 - state.car3.valvesBledCount) * 3.5
          : 0;
      const targetTemp =
        spec.baseTempF + boilerBonus - nextProximity * 14.0;
      const nextTemp =
        state.temperatureF +
        (targetTemp - state.temperatureF) * Math.min(1, 0.55 * action.dt);

      const underBerth =
        state.currentNodeId === 'car_04' && action.lane === 'under_berth';
      const nextSensory = computeSensoryStripLevel(
        nextProximity,
        underBerth,
        state.trainHalted,
      );

      const clampedNoise = Math.round(clamp(action.noiseLevel, 0, 100));
      return {
        ...state,
        tick: state.tick + 1,
        entityProximity: nextProximity,
        temperatureF: Math.round(nextTemp * 100) / 100,
        noiseLevel: clampedNoise,
        sensoryStripLevel: nextSensory,
        car3:
          state.car3.activeLane === action.lane
            ? state.car3
            : { ...state.car3, activeLane: action.lane },
        car4:
          state.car4.underBerthHiding === underBerth
            ? state.car4
            : { ...state.car4, underBerthHiding: underBerth },
      };
    }

    case 'COLLECT_ITEM': {
      const def = ITEM_CATALOG[action.itemId];
      if (!def) return state;
      if (state.inventory.includes(def.id)) {
        return {
          ...state,
          lastEventMessage: `${def.label} already in inventory.`,
        };
      }
      const nextInventory = [...state.inventory, def.id];
      const nextJournal = addJournalEntry(state.journal, {
        id: `j_${def.id}`,
        carId: def.carId,
        title: `${def.label} (+${def.weight} ${def.tag})`,
        tag: def.tag,
        discoveredTick: state.tick,
        worldFact: def.worldFact,
        perceivedLayer: def.perceivedDistortion,
      });
      const nextState: GameState = {
        ...state,
        inventory: nextInventory,
        journal: nextJournal,
        flags: { ...state.flags, [`has_${def.id}`]: true },
        lastEventMessage: '',
      };
      const evalRes = computeNodeUnlockScore(nextState, state.currentNodeId);
      return {
        ...nextState,
        lastEventMessage: `Collected ${def.label} (+${def.weight} ${def.tag}). ${evalRes.reason}.`,
      };
    }

    case 'TOGGLE_VALVE': {
      const prevOpen = state.car3.valves[action.valveId];
      const nextOpen =
        typeof action.forceState === 'boolean' ? action.forceState : !prevOpen;
      if (nextOpen === prevOpen) return state;

      const nextValves = {
        ...state.car3.valves,
        [action.valveId]: nextOpen,
      };
      const bledCount = Object.values(nextValves).filter(Boolean).length;
      const stabilized = bledCount >= state.car3.requiredValves;
      const psiTable = [185, 118, 62, 34];
      const psi = psiTable[bledCount] ?? 34;

      const nextJournal = nextOpen
        ? addJournalEntry(state.journal, {
            id: 'j_c3_steam_bleed',
            carId: 'car_03',
            title: 'Car 3 Boiler Relief Bleed',
            tag: 'system_log',
            discoveredTick: state.tick,
            worldFact:
              'Opening 2 of 3 relief valves vents opaque steam plumes and reduces manifold pressure to 62 PSI, releasing the forward bulkhead.',
            perceivedLayer:
              'The hissing plume swallows the far catwalk rails; something pauses just beyond the white wall of vapor.',
          })
        : state.journal;

      const nextProx = clamp(
        state.entityProximity + (nextOpen ? 0.1 : -0.04),
        0,
        1,
      );

      return {
        ...state,
        entityProximity: nextProx,
        sensoryStripLevel: computeSensoryStripLevel(
          nextProx,
          state.car4.underBerthHiding,
          state.trainHalted,
        ),
        noiseLevel: clamp(state.noiseLevel + (nextOpen ? 26 : 18), 0, 100),
        flags: {
          ...state.flags,
          car3PressureStabilized: stabilized,
          car3ElectricalSurge: !nextOpen && psi >= 185,
        },
        car3: {
          ...state.car3,
          valves: nextValves,
          valvesBledCount: bledCount,
          pressureStabilized: stabilized,
          boilerPressurePsi: psi,
        },
        journal: nextJournal,
        lastEventMessage: nextOpen
          ? stabilized
            ? `Steam valve bled (${bledCount}/3 · ${psi} PSI). Steam plume breaks sightlines — Car 3 forward bulkhead UNLOCKED.`
            : `Steam valve bled (${bledCount}/3 · ${psi} PSI). Loud hiss echoes across the consist — bleed ${state.car3.requiredValves - bledCount} more valve.`
          : psi >= 185
            ? `WARNING: All valves sealed (${psi} PSI) — boiler surge trips corridor breaker & bangs pipes loudly!`
            : `Steam valve shut (${bledCount}/3 · ${psi} PSI). Manifold pressure rising.`,
      };
    }

    case 'TOGGLE_CABIN_DOOR': {
      const prev = state.car4.cabinDoors[action.cabinId];
      const nextOpen =
        typeof action.forceOpen === 'boolean' ? action.forceOpen : !prev;
      const num = action.cabinId.slice(-2);
      return {
        ...state,
        car4: {
          ...state.car4,
          cabinDoors: {
            ...state.car4.cabinDoors,
            [action.cabinId]: nextOpen,
          },
        },
        lastEventMessage: `Sleeper Cabin ${num} sliding door ${nextOpen ? 'opened' : 'latched shut'}.`,
      };
    }

    case 'INSPECT_PILLOW': {
      const already = state.car4.inspectedPillows[action.cabinId];
      const nextCar4: Car4SleeperState = {
        ...state.car4,
        inspectedPillows: {
          ...state.car4.inspectedPillows,
          [action.cabinId]: true,
        },
      };

      if (action.cabinId === 'cabin_01') {
        const base = { ...state, car4: nextCar4 };
        return gameReducer(base, {
          type: 'COLLECT_ITEM',
          itemId: 'pillow_note_c4',
        });
      }
      if (action.cabinId === 'cabin_03') {
        const base = { ...state, car4: nextCar4 };
        return gameReducer(base, {
          type: 'COLLECT_ITEM',
          itemId: 'berth_token_c4',
        });
      }

      const journalId = `j_pillow_${action.cabinId}`;
      const isCab2 = action.cabinId === 'cabin_02';
      const nextJournal = addJournalEntry(state.journal, {
        id: journalId,
        carId: 'car_04',
        title: isCab2 ? 'Cabin 02 Folded Linen' : 'Cabin 04 Damp Bedding',
        tag: 'system_log',
        discoveredTick: state.tick,
        worldFact: isCab2
          ? 'Bed linens folded cleanly to railway regulations; no contraband beneath the bolster.'
          : 'Condensation dampness along the exterior port window soaked the corner of the pillowcase.',
        perceivedLayer: isCab2
          ? 'The sheets smell faintly of cold pine needles, as if the window stood open for hours.'
          : 'A handprint presses briefly into the damp cotton before flattening back out.',
      });

      const nextProx = clamp(
        state.entityProximity + (already ? 0 : 0.06),
        0,
        1,
      );

      return {
        ...state,
        entityProximity: nextProx,
        sensoryStripLevel: computeSensoryStripLevel(
          nextProx,
          state.car4.underBerthHiding,
          state.trainHalted,
        ),
        car4: nextCar4,
        journal: nextJournal,
        lastEventMessage: already
          ? `Cabin ${action.cabinId.slice(-2)} bedding already inspected.`
          : `Inspected Cabin ${action.cabinId.slice(-2)} bedding — entry logged in Dual-Layer Journal.`,
      };
    }

    case 'ACTIVATE_FINALE_CONSOLE': {
      const evalFin = computeFinaleEvaluation(state);
      if (!evalFin.ready && !action.forceOverride) {
        return {
          ...state,
          lastEventMessage: `Finale Console locked — ${evalFin.reason}.`,
        };
      }
      const ending = FINALE_ENDINGS[evalFin.projectedBranch];
      const nextJournal = addJournalEntry(state.journal, {
        id: `j_finale_${ending.id}`,
        carId: 'car_05',
        title: ending.title,
        tag: 'system_log',
        discoveredTick: state.tick,
        worldFact: ending.worldFactEpilogue,
        perceivedLayer: ending.perceivedEpilogue,
      });

      return {
        ...state,
        finaleEnding: ending.id,
        trainHalted: ending.haltsTrain,
        sensoryStripLevel: computeSensoryStripLevel(
          state.entityProximity,
          false,
          ending.haltsTrain,
        ),
        flags: {
          ...state.flags,
          finaleTriggered: true,
          finaleOverlayVisible: true,
        },
        journal: nextJournal,
        lastEventMessage: `${ending.title} engaged.`,
      };
    }

    case 'DISMISS_FINALE_OVERLAY':
      return {
        ...state,
        flags: { ...state.flags, finaleOverlayVisible: false },
      };

    case 'SET_ENTITY_PROXIMITY': {
      const nextProx = clamp(action.value, 0, 1);
      return {
        ...state,
        entityProximity: nextProx,
        sensoryStripLevel: computeSensoryStripLevel(
          nextProx,
          state.car4.underBerthHiding,
          state.trainHalted,
        ),
      };
    }

    case 'JUMP_CAR':
    case 'COMPLETE_TRANSITION': {
      const spec = CAR_NODES[action.targetNodeId];
      const nextProx = clamp(
        spec.baseProximity * 0.65 + state.entityProximity * 0.35,
        0,
        1,
      );
      return {
        ...state,
        currentNodeId: spec.id,
        visitCounts: {
          ...state.visitCounts,
          [spec.id]: (state.visitCounts[spec.id] ?? 0) + 1,
        },
        activeDecisionId: null,
        entityProximity: nextProx,
        sensoryStripLevel: computeSensoryStripLevel(
          nextProx,
          false,
          state.trainHalted,
        ),
        car4: { ...state.car4, underBerthHiding: false },
        station: {
          ...state.station,
          activeCarId: null,
          phase: 'closed',
        },
        lastEventMessage: `Entered Car 0${spec.index}: ${spec.name} (${spec.widthM.toFixed(1)}m wide · ${spec.biomeLabel}).`,
      };
    }

    case 'MARK_TRANSITION_PLAYED': {
      return {
        ...state,
        flags: {
          ...state.flags,
          [action.flagKey]: true,
        },
      };
    }

    case 'TRIGGER_STATION_DOOR': {
      // Strictly operational ONLY on Car 2 (Grand Corner Bar) and Car 3 (Boiler Car)
      if (state.currentNodeId !== 'car_02' && state.currentNodeId !== 'car_03') {
        return {
          ...state,
          lastEventMessage: 'Side vestibule doors are sealed on this car (operational on Cars 2 & 3 only).',
        };
      }
      const carKey: StationCarId = state.currentNodeId;
      const stationName = carKey === 'car_02' ? 'Ashen Junction' : 'Cinder Siding';
      const nextPhase =
        action.targetPhase ??
        (state.station.phase === 'active' || state.station.phase === 'opening'
          ? 'closing'
          : 'opening');

      return {
        ...state,
        activeDecisionId: null,
        station: {
          ...state.station,
          activeCarId: carKey,
          phase: nextPhase,
          visitedCars: {
            ...state.station.visitedCars,
            [carKey]: true,
          },
          doorEventCount: state.station.doorEventCount + 1,
        },
        flags: {
          ...state.flags,
          [`stationVisited_${carKey}`]: true,
        },
        lastEventMessage:
          nextPhase === 'opening'
            ? `Pneumatic hiss — side door sliding open onto ${stationName} Platform…`
            : `Pneumatic doors cycling shut — departing ${stationName} Platform…`,
      };
    }

    case 'TRIGGER_CAR3_STATION_STOP': {
      // Strictly one-shot guard: only fires once when Car 4 access is unlocked and player nears Car 3 forward end
      if (state.currentNodeId !== 'car_03') return state;
      if (state.station.hasStoppedAtCar3Station) return state;
      if (!computeNodeUnlockScore(state, 'car_03').unlocked) return state;

      return {
        ...state,
        activeDecisionId: null,
        station: {
          ...state.station,
          activeCarId: 'car_03',
          phase: 'opening',
          visitedCars: {
            ...state.station.visitedCars,
            car_03: true,
          },
          doorEventCount: state.station.doorEventCount + 1,
          hasStoppedAtCar3Station: true,
        },
        flags: {
          ...state.flags,
          hasStoppedAtCar3Station: true,
          stationVisited_car_03: true,
        },
        lastEventMessage: '',
      };
    }

    case 'COLLECT_SPRINT_SHOES': {
      if (state.hasSprintShoes) return state;
      const item = ITEM_CATALOG.sprint_shoes_station;
      const nextInventory = state.inventory.includes(item.id)
        ? state.inventory
        : [...state.inventory, item.id];
      const nextJournal = addJournalEntry(state.journal, {
        id: `j_item_${item.id}`,
        carId: 'car_03',
        title: item.label,
        tag: item.tag,
        discoveredTick: state.tick,
        worldFact: item.worldFact,
        perceivedLayer: item.perceivedDistortion,
      });

      return {
        ...state,
        inventory: nextInventory,
        hasSprintShoes: true,
        station: {
          ...state.station,
          sprintShoesCollected: true,
        },
        flags: {
          ...state.flags,
          hasSprintShoes: true,
        },
        journal: nextJournal,
        lastEventMessage: 'Equipped Track-Runner Sprint Shoes — movement & sprint speed doubled (2×).',
      };
    }

    case 'SET_STATION_PHASE': {
      if (!state.station.activeCarId) return state;
      const carKey = state.station.activeCarId;
      const stationName = carKey === 'car_02' ? 'Ashen Junction' : 'Cinder Siding';
      const nextJournal =
        action.phase === 'active'
          ? addJournalEntry(state.journal, {
              id: `j_station_arrived_${carKey}`,
              carId: carKey,
              title: `${stationName} Additive Platform`,
              tag: 'system_log',
              discoveredTick: state.tick,
              worldFact:
                `Train remains stationary at (0,0,0) beneath the ${stationName} stone platform overlay. Illuminated return doorway leads directly back into Car 0${carKey === 'car_02' ? '2' : '3'}.`,
              perceivedLayer:
                'Fluorescent tubes buzz over damp stone tiles; the station clock hands stand motionless while a payphone rings softly in the steam.',
            })
          : state.journal;

      return {
        ...state,
        station: {
          ...state.station,
          activeCarId: action.phase === 'closed' ? null : carKey,
          phase: action.phase,
        },
        journal: nextJournal,
        lastEventMessage:
          action.phase === 'active'
            ? `${stationName} Platform materialized outside the open vestibule — inspect the payphone or board back onto the train.`
            : `Side vestibule door sealed. Train accelerating back onto the night line.`,
      };
    }

    case 'INTERACT_STATION_PAYPHONE': {
      const carKey = state.station.activeCarId;
      if (!carKey || state.station.phase !== 'active') return state;
      if (state.station.payphoneSolved[carKey]) {
        return {
          ...state,
          lastEventMessage: 'The platform payphone line is dead — the reward chute is already empty.',
        };
      }
      // Conditional state check: if player already holds the verified car clue, auto-highlight or directly present the riddle!
      const hasBarProof =
        carKey === 'car_02' &&
        (state.inventory.includes('spirit_decanter_c2') ||
          state.inventory.includes('bar_ledger_c2'));
      const hasBoilerProof =
        carKey === 'car_03' &&
        (state.inventory.includes('pressure_gauge_c3') ||
          state.car3.pressureStabilized);

      if (hasBarProof) {
        const solvedState: GameState = {
          ...state,
          station: {
            ...state.station,
            payphoneSolved: { ...state.station.payphoneSolved, car_02: true },
          },
        };
        return gameReducer(solvedState, {
          type: 'COLLECT_ITEM',
          itemId: 'station_key_c2',
        });
      }
      if (hasBoilerProof) {
        const solvedState: GameState = {
          ...state,
          station: {
            ...state.station,
            payphoneSolved: { ...state.station.payphoneSolved, car_03: true },
          },
        };
        return gameReducer(solvedState, {
          type: 'COLLECT_ITEM',
          itemId: 'station_cipher_c3',
        });
      }

      // Otherwise open the Payphone Riddle in the 360° Orbital Choice Ring!
      return {
        ...state,
        activeDecisionId:
          carKey === 'car_02'
            ? 'decision_station_payphone_c2'
            : 'decision_station_payphone_c3',
        lastEventMessage:
          'Payphone handset lifted — answer the dispatch riddle in the Orbital Ring.',
      };
    }

    case 'OPEN_DECISION': {
      const spec = CAR_NODES[state.currentNodeId];
      const id = action.decisionId ?? spec.defaultDecisionId;
      if (!ORBITAL_DECISIONS[id]) return state;
      return {
        ...state,
        activeDecisionId: id,
        lastEventMessage: '360° Orbital Decision active — drag to rotate & select.',
      };
    }

    case 'DISMISS_DECISION':
      return state.activeDecisionId
        ? { ...state, activeDecisionId: null }
        : state;

    case 'SELECT_ORBITAL_OPTION': {
      const dec = ORBITAL_DECISIONS[action.decisionId];
      if (!dec) return state;
      const opt = dec.options.find((o) => o.id === action.optionId);
      if (!opt) return state;

      const nextProx = clamp(state.entityProximity + opt.proximityDelta, 0, 1);
      let nextState: GameState = {
        ...state,
        activeDecisionId: null,
        entityProximity: nextProx,
        sensoryStripLevel: computeSensoryStripLevel(
          nextProx,
          state.car4.underBerthHiding,
          state.trainHalted,
        ),
        affinity: {
          rational: state.affinity.rational + (opt.affinityDelta.rational ?? 0),
          resonance: state.affinity.resonance + (opt.affinityDelta.resonance ?? 0),
          rupture: state.affinity.rupture + (opt.affinityDelta.rupture ?? 0),
        },
        journal: opt.journalEntry
          ? addJournalEntry(state.journal, {
              ...opt.journalEntry,
              discoveredTick: state.tick,
            })
          : state.journal,
        lastEventMessage: opt.message,
      };

      if (opt.grantItemId) {
        if (opt.grantItemId === 'station_key_c2') {
          nextState = {
            ...nextState,
            station: {
              ...nextState.station,
              payphoneSolved: { ...nextState.station.payphoneSolved, car_02: true },
            },
          };
        } else if (opt.grantItemId === 'station_cipher_c3') {
          nextState = {
            ...nextState,
            station: {
              ...nextState.station,
              payphoneSolved: { ...nextState.station.payphoneSolved, car_03: true },
            },
          };
        }
        nextState = gameReducer(nextState, {
          type: 'COLLECT_ITEM',
          itemId: opt.grantItemId,
        });
      }
      return nextState;
    }

    case 'RESTORE_CAR3_BREAKER': {
      if (state.car3BreakerRestored) {
        return {
          ...state,
          lastEventMessage: 'The Car 3 breaker throw is already engaged—yet the knocking behind the bulkhead continues.',
        };
      }
      const nextProx = clamp(state.entityProximity + 0.14, 0, 1);
      const nextJournal = addJournalEntry(state.journal, {
        id: 'j_c3_breaker_anomaly',
        carId: 'car_03',
        title: 'Car 3 Breaker Restored — Molecular Anomaly',
        tag: 'system_log',
        discoveredTick: state.tick,
        worldFact:
          'Main Car 3 auxiliary breaker restored power to the door interlock. Even after disconnecting and re-seating the busbar, rhythmic knocking persisted inside the bulkhead.',
        perceivedLayer:
          'The overhead lamps flickered three crisp times—not twice, three times—and the air around the copper busbar tasted like ozone.',
      });
      return {
        ...state,
        car3BreakerRestored: true,
        entityProximity: nextProx,
        sensoryStripLevel: computeSensoryStripLevel(
          nextProx,
          state.car4.underBerthHiding,
          state.trainHalted,
        ),
        flags: {
          ...state.flags,
          car3BreakerRestored: true,
        },
        journal: nextJournal,
        lastEventMessage: 'Door breaker restored — lights flicker three times and knocking continues behind the steel.',
      };
    }

    case 'RECORD_STATION_EXIT_STEP': {
      const nextCount = state.stationExitCount + 1;
      const isSecond = nextCount === 2;
      const nextProx = clamp(state.entityProximity + (isSecond ? 0.2 : 0.04), 0, 1);
      const nextJournal = isSecond
        ? addJournalEntry(state.journal, {
            id: 'j_note04_second_exit',
            carId: state.currentNodeId,
            title: 'Second Platform Exit — Warning Fulfilled',
            tag: 'system_log',
            discoveredTick: state.tick,
            worldFact:
              'You tried to step off the train onto the platform a second time. Crawling pale figures rushed the doorway as the sliding doors slammed shut in your face, sealing you back inside the carriage.',
            perceivedLayer:
              '"Don\'t Exit the Second time?" — the warning was literal. The only way forward is through the train.',
          })
        : state.journal;
      return {
        ...state,
        stationExitCount: nextCount,
        entityProximity: nextProx,
        sensoryStripLevel: computeSensoryStripLevel(
          nextProx,
          false,
          state.trainHalted,
        ),
        journal: nextJournal,
        lastEventMessage: isSecond
          ? 'The side doors slammed shut — keep moving forward inside the train.'
          : state.lastEventMessage,
      };
    }

    case 'COMPLETE_UNKNOWN_CALLER': {
      const carKey: StationCarId =
        action.carId ?? state.station.activeCarId ?? 'car_03';
      const rewardItemId =
        carKey === 'car_02' ? 'station_key_c2' : 'station_cipher_c3';
      const nextJournal = addJournalEntry(state.journal, {
        id: 'j_unknown_caller_51024',
        carId: carKey,
        title: 'Incoming Intercom Transmission (5 – 10 – 24)',
        tag: 'system_log',
        discoveredTick: state.tick,
        worldFact:
          'Dialing 5 – 10 – 24 on the platform telephone opened an unknown intercom line: "He doesn\'t make games for free. He\'s harvesting your attention. We are..." followed by an unnatural laugh and dead line.',
        perceivedLayer:
          'For half a second before the receiver went dead, the static sounded exactly like your own breathing.',
      });
      const baseNext: GameState = {
        ...state,
        unknownCallerHeard: true,
        station: {
          ...state.station,
          payphoneSolved: {
            ...state.station.payphoneSolved,
            [carKey]: true,
          },
        },
        flags: {
          ...state.flags,
          unknownCallerHeard: true,
        },
        journal: nextJournal,
        lastEventMessage: 'Transmission severed — the payphone chute unlatches in the fog.',
      };
      return state.inventory.includes(rewardItemId)
        ? baseNext
        : gameReducer(baseNext, { type: 'COLLECT_ITEM', itemId: rewardItemId });
    }

    case 'SET_AJAR_CABIN_DOOR': {
      if (state.ajarCabinDoorId === action.cabinId) return state;
      return {
        ...state,
        ajarCabinDoorId: action.cabinId,
      };
    }

    case 'SET_MESSAGE':
      return {
        ...state,
        lastEventMessage: action.message,
      };
  }
}
