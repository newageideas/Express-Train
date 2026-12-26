/**
 * Layer 1 + Layer 2 Serializable State Types.
 * Strictly JSON-serializable: plain records, arrays, primitives, and tuples only.
 * Zero Date.now(), Math.random(), Maps, Sets, or class instances.
 */

export type CarZone = 'lounge' | 'bar' | 'vestibule';

export type PropId =
  | 'bar_counter'
  | 'liquor_shelf'
  | 'booth_table_a'
  | 'booth_table_b'
  | 'gramophone'
  | 'ice_bucket'
  | 'window_panes'
  | 'vestibule_door';

export type ClueId =
  | 'clue_ledger_dial_1'
  | 'clue_vintage_dial_2'
  | 'clue_gramophone_dial_3'
  | 'clue_valve_schematic';

export type InventoryItemId = 'oil_lamp' | 'spirit_decanter' | 'brass_coaster_note';

export type PressureValveState = 'closed' | 'bleed' | 'open';

export interface PropDef {
  id: PropId;
  label: string;
  zone: CarZone;
  /** Horizontal normalized anchor across Car 2 (0.0 = aft lounge, 1.0 = forward vestibule) */
  xNormalized: number;
  /** Parallax/render depth layer (0 = exterior/back wall, 1 = midground wall, 2 = interactive foreground) */
  depthLayer: number;
  inspectable: boolean;
  interactable: boolean;
  revealedClueId?: ClueId;
  flags: Record<string, boolean>;
  noiseOnUse: number;
  inspectText: string;
  interactLabel: string;
  interactText: string;
  /** Optional alternate interact text when prop state has already toggled */
  interactAltText?: string;
}

export interface PropState {
  id: PropId;
  inspected: boolean;
  interacted: boolean;
  flags: Record<string, boolean>;
}

export interface ClueDef {
  id: ClueId;
  propId: PropId;
  title: string;
  category: 'MATH_SEQUENCE' | 'ENTITY_LORE' | 'MECHANICAL_CUE';
  summary: string;
  /** Optional dial position (0..2) and digit (0..9) decoded by this clue */
  dialHint?: {
    dialIndex: 0 | 1 | 2;
    digit: number;
  };
}

export interface EnvironmentState {
  /** Current cabin temperature in °C (starts at 16, clamped [-12, 22]) */
  ambientTempC: number;
  /** Equilibrium temperature dictated deterministically by entityDistance */
  targetTempC: number;
  /** Discrete proximity step: 0 = inside vestibule/car, 3 = distant car */
  entityDistance: number;
  /** Acoustic attraction index (0–100, decays deterministically each turn) */
  noiseLevel: number;
  /** Normalized frost coverage (0–1), derived deterministically from ambientTempC */
  frostLevel: number;
  /** Deterministic turn-indexed log of crossed thermal thresholds */
  thermalEvents: string[];
}

export interface VestibuleLockState {
  /** Three rotary brass dials (0–9 each) */
  brassDials: [number, number, number];
  /** Target combination derived deterministically from Car 2 prop clues */
  targetDials: [number, number, number];
  /** Pneumatic bulkhead pressure valve */
  pressureValve: PressureValveState;
  /** True when ambientTempC < 0 and not currently thermally de-iced */
  isFrozenShut: boolean;
  /** Remaining warm turns after applying oil lamp + spirit decanter thermal de-ice */
  deIcedTurnsRemaining: number;
  /** True once deadbolt has been successfully thrown */
  deadboltCleared: boolean;
  /** Count of forced frozen pulls or wrong dial/valve attempts */
  failedAttempts: number;
  /** Discovered clue IDs feeding the lock puzzle */
  cluesFound: ClueId[];
  /** True once all 3 mechanical/thermal stages succeed */
  unlocked: boolean;
}

export interface NarrativeLogEntry {
  turn: number;
  tag: 'OBSERVE' | 'ACTION' | 'THERMAL' | 'LOCK' | 'ENTITY' | 'TRANSITION';
  text: string;
}

export interface Car3HandoffSnapshot {
  fromCar: 'car_02';
  toCar: 'car_03';
  completedOnTurn: number;
  finalAmbientTempC: number;
  finalEntityDistance: number;
  finalNoiseLevel: number;
  failedAttempts: number;
  cluesFound: ClueId[];
  inventory: InventoryItemId[];
  deIcedManually: boolean;
  coldStrainTriggered: boolean;
}

export interface Car2State {
  carId: 'car_02';
  carName: string;
  turn: number;
  activeZone: CarZone;
  focusedPropId: PropId;
  lockOverlayOpen: boolean;
  props: Record<PropId, PropState>;
  environment: EnvironmentState;
  vestibuleLock: VestibuleLockState;
  inventory: InventoryItemId[];
  log: NarrativeLogEntry[];
  handoff: Car3HandoffSnapshot | null;
}

/**
 * Layer 1-compatible typed branching choice engine contract.
 */
export type ChoiceAction =
  | { type: 'MOVE_ZONE'; zone: CarZone }
  | { type: 'INSPECT_PROP'; propId: PropId }
  | { type: 'INTERACT_PROP'; propId: PropId }
  | { type: 'WAIT_QUIET' }
  | { type: 'OPEN_LOCK_OVERLAY' }
  | { type: 'CLOSE_LOCK_OVERLAY' }
  | { type: 'LOCK_DEICE' }
  | { type: 'LOCK_SET_VALVE'; valve: PressureValveState }
  | { type: 'LOCK_STEP_DIAL'; dialIndex: 0 | 1 | 2; delta: -1 | 1 }
  | { type: 'LOCK_SET_DIAL'; dialIndex: 0 | 1 | 2; value: number }
  | { type: 'LOCK_THROW_DEADBOLT' }
  | { type: 'ENTER_CAR_3' };

export interface ChoiceOption {
  id: string;
  label: string;
  detail: string;
  category: 'inspect' | 'interact' | 'thermal' | 'lock' | 'wait' | 'transition';
  noiseEstimate: number;
  coldStrainRisk: boolean;
  disabled?: boolean;
  disabledReason?: string;
  action: ChoiceAction;
}
