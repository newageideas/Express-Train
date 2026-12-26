import { ITEM_CATALOG } from './gameReducer';

export interface InventoryEntry {
  id: string;
  label: string;
  value: number;
}

export type FinaleOutcomeKind =
  | 'NONE'
  | 'BRAKE_ONLY'
  | 'DECOUPLE_ONLY'
  | 'DECOUPLE_AND_BRAKE';

export const FINALE_UNLOCK_THRESHOLD = 50;
export const ALCOVE_CODE_LEFT = 10; // Glowing neon "10" in darkened left (-Z) alcove
export const ALCOVE_CODE_RIGHT = 5; // Glowing neon "5" in darkened right (+Z) alcove

export interface FinaleConsoleState {
  totalWeightOrScore: number;
  threshold: number;
  codeLeft: number;
  codeRight: number;
  codeVerified: boolean;
  finaleUnlocked: boolean;
  safetyCoversOpen: boolean;
  brakeEngaged: boolean;
  rearCarsDecoupled: boolean;
  outcome: FinaleOutcomeKind;
  readoutText: string;
  faultFlashUntilMs: number;
}

/**
 * Converts authoritative GameState inventory IDs into weighted InventoryEntry records.
 */
export function buildInventoryEntries(inventoryIds: string[]): InventoryEntry[] {
  const entries: InventoryEntry[] = [];
  for (const id of inventoryIds) {
    const def = ITEM_CATALOG[id];
    if (def) {
      entries.push({
        id: def.id,
        label: def.label,
        value: def.weight,
      });
    }
  }
  return entries;
}

/**
 * Deterministic combinatorial inventory sum evaluator (threshold >= 50).
 */
export function computeInventoryTotalScore(inventory: InventoryEntry[]): number {
  return inventory.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
}

export function resolveFinaleOutcome(
  brakeEngaged: boolean,
  rearCarsDecoupled: boolean,
): FinaleOutcomeKind {
  if (brakeEngaged && rearCarsDecoupled) return 'DECOUPLE_AND_BRAKE';
  if (brakeEngaged) return 'BRAKE_ONLY';
  if (rearCarsDecoupled) return 'DECOUPLE_ONLY';
  return 'NONE';
}

export function formatFinaleReadout(
  totalWeightOrScore: number,
  codeVerified: boolean,
  brakeEngaged: boolean,
  rearCarsDecoupled: boolean,
): string {
  const hasFullLoad = totalWeightOrScore >= FINALE_UNLOCK_THRESHOLD;
  if (!codeVerified && !hasFullLoad) {
    return `LOCKED · ENTER ALCOVE CODE (L / R) · LOAD ${totalWeightOrScore} / ${FINALE_UNLOCK_THRESHOLD}`;
  }
  if (!codeVerified && hasFullLoad) {
    return `LOAD READY (${totalWeightOrScore} / ${FINALE_UNLOCK_THRESHOLD}) · DIAL ALCOVE CODE TO RELEASE GUARDS`;
  }
  const tierTag = hasFullLoad
    ? `LOAD ${totalWeightOrScore}/50`
    : `CODE 10-5 OVERRIDE · LOAD ${totalWeightOrScore}/50`;

  if (brakeEngaged && rearCarsDecoupled) {
    return hasFullLoad
      ? `OPTIMAL ISOLATION · DECOUPLED + EMERGENCY STOP (${tierTag})`
      : `ISOLATED STOP · DECOUPLED + EMERGENCY BRAKE (${tierTag})`;
  }
  if (brakeEngaged) {
    return `EMERGENCY BRAKE ENGAGED · CONSIST INTACT (${tierTag})`;
  }
  if (rearCarsDecoupled) {
    return `REAR CARS DECOUPLED · CAB RUNNING FREE (${tierTag})`;
  }
  return `CODE 10-5 VERIFIED · SAFETY GUARDS OPEN (${tierTag})`;
}

export function createInitialFinaleConsoleState(
  inventory: InventoryEntry[] = [],
): FinaleConsoleState {
  const totalWeightOrScore = computeInventoryTotalScore(inventory);
  const codeVerified = false;
  const finaleUnlocked = false;
  return {
    totalWeightOrScore,
    threshold: FINALE_UNLOCK_THRESHOLD,
    codeLeft: 0,
    codeRight: 0,
    codeVerified,
    finaleUnlocked,
    safetyCoversOpen: false,
    brakeEngaged: false,
    rearCarsDecoupled: false,
    outcome: 'NONE',
    readoutText: formatFinaleReadout(totalWeightOrScore, codeVerified, false, false),
    faultFlashUntilMs: 0,
  };
}

/**
 * Updates the tactile left/right alcove combination tumblers (Target: Left = 10, Right = 5).
 */
export function setCombinationCodeAction(
  prev: FinaleConsoleState,
  codeLeft: number,
  codeRight: number,
): { state: FinaleConsoleState; justUnlocked: boolean } {
  const clampedLeft = Math.max(0, Math.min(15, Math.round(codeLeft)));
  const clampedRight = Math.max(0, Math.min(15, Math.round(codeRight)));
  const codeVerified =
    prev.codeVerified ||
    (clampedLeft === ALCOVE_CODE_LEFT && clampedRight === ALCOVE_CODE_RIGHT);
  const unlockedNow = prev.finaleUnlocked || codeVerified;
  const justUnlocked = !prev.finaleUnlocked && unlockedNow;

  const next: FinaleConsoleState = {
    ...prev,
    codeLeft: clampedLeft,
    codeRight: clampedRight,
    codeVerified,
    finaleUnlocked: unlockedNow,
    safetyCoversOpen: prev.safetyCoversOpen || unlockedNow,
    outcome: resolveFinaleOutcome(prev.brakeEngaged, prev.rearCarsDecoupled),
    readoutText: formatFinaleReadout(
      prev.totalWeightOrScore,
      codeVerified,
      prev.brakeEngaged,
      prev.rearCarsDecoupled,
    ),
  };

  return { state: next, justUnlocked };
}

/**
 * Synchronizes authoritative inventory score into FinaleConsoleState without ever resetting
 * already-unlocked safety covers, verified combination codes, or engaged brake/decouple flags.
 */
export function syncFinaleInventory(
  prev: FinaleConsoleState,
  inventory: InventoryEntry[],
): { state: FinaleConsoleState; justUnlocked: boolean } {
  const totalWeightOrScore = computeInventoryTotalScore(inventory);
  const unlockedNow = prev.finaleUnlocked || prev.codeVerified;
  const justUnlocked = !prev.finaleUnlocked && unlockedNow;

  const next: FinaleConsoleState = {
    ...prev,
    totalWeightOrScore,
    finaleUnlocked: unlockedNow,
    safetyCoversOpen: prev.safetyCoversOpen || unlockedNow,
    outcome: resolveFinaleOutcome(prev.brakeEngaged, prev.rearCarsDecoupled),
    readoutText: formatFinaleReadout(
      totalWeightOrScore,
      prev.codeVerified,
      prev.brakeEngaged,
      prev.rearCarsDecoupled,
    ),
  };
  return { state: next, justUnlocked };
}

/**
 * Engages EMERGENCY BRAKE OVERRIDE (one-shot per flag, gated by verified alcove combination).
 */
export function engageEmergencyBrakeAction(
  prev: FinaleConsoleState,
  nowMs: number,
): { state: FinaleConsoleState; status: 'LOCKED' | 'ALREADY_ENGAGED' | 'ENGAGED' } {
  if (!prev.finaleUnlocked) {
    return {
      status: 'LOCKED',
      state: {
        ...prev,
        faultFlashUntilMs: nowMs + 750,
        readoutText: `SAFETY COVER LOCKED · DIAL ALCOVE CODE (L / R) FIRST`,
      },
    };
  }
  if (prev.brakeEngaged) {
    return { status: 'ALREADY_ENGAGED', state: prev };
  }
  const brakeEngaged = true;
  return {
    status: 'ENGAGED',
    state: {
      ...prev,
      brakeEngaged,
      outcome: resolveFinaleOutcome(brakeEngaged, prev.rearCarsDecoupled),
      readoutText: formatFinaleReadout(
        prev.totalWeightOrScore,
        prev.codeVerified,
        brakeEngaged,
        prev.rearCarsDecoupled,
      ),
    },
  };
}

/**
 * Engages DECOUPLE REAR CARS (one-shot per flag, gated by verified alcove combination).
 */
export function engageDecoupleRearCarsAction(
  prev: FinaleConsoleState,
  nowMs: number,
): { state: FinaleConsoleState; status: 'LOCKED' | 'ALREADY_ENGAGED' | 'ENGAGED' } {
  if (!prev.finaleUnlocked) {
    return {
      status: 'LOCKED',
      state: {
        ...prev,
        faultFlashUntilMs: nowMs + 750,
        readoutText: `SAFETY COVER LOCKED · DIAL ALCOVE CODE (L / R) FIRST`,
      },
    };
  }
  if (prev.rearCarsDecoupled) {
    return { status: 'ALREADY_ENGAGED', state: prev };
  }
  const rearCarsDecoupled = true;
  return {
    status: 'ENGAGED',
    state: {
      ...prev,
      rearCarsDecoupled,
      outcome: resolveFinaleOutcome(prev.brakeEngaged, rearCarsDecoupled),
      readoutText: formatFinaleReadout(
        prev.totalWeightOrScore,
        prev.codeVerified,
        prev.brakeEngaged,
        rearCarsDecoupled,
      ),
    },
  };
}
