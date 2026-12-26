import type { CreatureState } from './CreatureAI';
import type { CarNodeId, GameState } from './gameReducer';

export const NIGHTLINE_SAVE_KEY = 'nightline05_save_v2';
export const NIGHTLINE_PREFS_KEY = 'nightline05_prefs_v2';

export interface PlayerPreferences {
  mouseSensitivity: number; // 0.4 .. 2.0
  reduceMotion: boolean;
  highContrastPrompts: boolean;
  audioCaptions: boolean;
  aiDirectorEnabled: boolean;
}

export const DEFAULT_PLAYER_PREFERENCES: PlayerPreferences = {
  mouseSensitivity: 1.0,
  reduceMotion: false,
  highContrastPrompts: false,
  audioCaptions: true,
  aiDirectorEnabled: true,
};

export interface NightlineSavePayload {
  version: 2;
  savedAtIso: string;
  gameState: GameState;
  player: {
    carId: CarNodeId;
    x: number;
    z: number;
    yaw: number;
    composure: number; // 0..100 (player health/composure)
    flashlightOn: boolean;
    decoysRemaining: number;
  };
  creature: CreatureState;
  cabCode: {
    codeLeft: number;
    codeRight: number;
    codeVerified: boolean;
  };
}

export function serializeNightlineSave(payload: NightlineSavePayload): string {
  return JSON.stringify(payload);
}

export function parseNightlineSave(raw: string | null): NightlineSavePayload | null {
  if (!raw || raw.length > 250_000) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<NightlineSavePayload>;
    if (
      parsed.version !== 2 ||
      !parsed.gameState ||
      !parsed.player ||
      !parsed.creature ||
      typeof parsed.gameState.currentNodeId !== 'string' ||
      !Array.isArray(parsed.gameState.inventory) ||
      typeof parsed.player.x !== 'number' ||
      typeof parsed.player.z !== 'number' ||
      typeof parsed.creature.aiState !== 'string'
    ) {
      return null;
    }
    return parsed as NightlineSavePayload;
  } catch {
    return null;
  }
}

export function saveNightlineProgress(payload: NightlineSavePayload): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    window.localStorage.setItem(NIGHTLINE_SAVE_KEY, serializeNightlineSave(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadNightlineProgress(): NightlineSavePayload | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return parseNightlineSave(window.localStorage.getItem(NIGHTLINE_SAVE_KEY));
  } catch {
    return null;
  }
}

export function clearNightlineProgress(): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.removeItem(NIGHTLINE_SAVE_KEY);
  } catch {
    // Ignore storage unavailability
  }
}

export function loadPlayerPreferences(): PlayerPreferences {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ...DEFAULT_PLAYER_PREFERENCES };
    }
    const raw = window.localStorage.getItem(NIGHTLINE_PREFS_KEY);
    if (!raw) return { ...DEFAULT_PLAYER_PREFERENCES };
    const parsed = JSON.parse(raw) as Partial<PlayerPreferences>;
    return {
      mouseSensitivity:
        typeof parsed.mouseSensitivity === 'number'
          ? Math.max(0.4, Math.min(2.0, parsed.mouseSensitivity))
          : DEFAULT_PLAYER_PREFERENCES.mouseSensitivity,
      reduceMotion: Boolean(parsed.reduceMotion),
      highContrastPrompts: Boolean(parsed.highContrastPrompts),
      audioCaptions:
        typeof parsed.audioCaptions === 'boolean'
          ? parsed.audioCaptions
          : DEFAULT_PLAYER_PREFERENCES.audioCaptions,
      aiDirectorEnabled:
        typeof parsed.aiDirectorEnabled === 'boolean'
          ? parsed.aiDirectorEnabled
          : DEFAULT_PLAYER_PREFERENCES.aiDirectorEnabled,
    };
  } catch {
    return { ...DEFAULT_PLAYER_PREFERENCES };
  }
}

export function savePlayerPreferences(prefs: PlayerPreferences): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(NIGHTLINE_PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}
