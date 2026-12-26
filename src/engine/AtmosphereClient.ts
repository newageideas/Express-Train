import type { CreatureAIStateId } from './CreatureAI';
import type { CarNodeId } from './gameReducer';

export type AtmosphereEventKind =
  | 'pa_announcement'
  | 'environmental_whisper'
  | 'reflection_anomaly'
  | 'distant_signal';

export interface AtmosphereDirective {
  source: 'gemini' | 'offline';
  kind: AtmosphereEventKind;
  speaker: string;
  line: string;
  flickerBurst: boolean;
}

export interface AtmosphereRequestContext {
  carId: CarNodeId;
  creatureState: CreatureAIStateId;
  creatureCarId: CarNodeId;
  proximity: number;
  inventoryCount: number;
  playerHidden: boolean;
  tick: number;
  allowRemoteAI: boolean;
}

const OFFLINE_PA_BANK: Record<CarNodeId, { speaker: string; line: string; kind: AtmosphereEventKind }[]> = {
  car_01: [
    {
      speaker: 'PA INTERCOM · CAR 01',
      line: 'Nightline 05 departing timber siding. Passengers in Berth 04 are reminded to remain seated until ticket inspection concludes.',
      kind: 'pa_announcement',
    },
    {
      speaker: 'CABIN OBSERVATION',
      line: 'The brass luggage racks rattle in unison, though no suitcase shifts an inch.',
      kind: 'environmental_whisper',
    },
    {
      speaker: 'PA INTERCOM · STATIC',
      line: 'All forward vestibules remain sealed pending crew manifest verification… please do not look into the corridor glass after midnight.',
      kind: 'pa_announcement',
    },
  ],
  car_02: [
    {
      speaker: 'PA INTERCOM · CAR 02',
      line: 'Last service in the Grand Bar & Lounge. Mind the frost forming along the starboard vestibule seal.',
      kind: 'pa_announcement',
    },
    {
      speaker: 'REFLECTION ANOMALY',
      line: 'In the dark back-bar mirror, the chandelier sways opposite the motion of the train.',
      kind: 'reflection_anomaly',
    },
    {
      speaker: 'PA INTERCOM · STATIC',
      line: 'Ashen Junction signal cleared. Platform doors will cycle only while the consist holds stationary.',
      kind: 'pa_announcement',
    },
  ],
  car_03: [
    {
      speaker: 'PA INTERCOM · BOILER',
      line: 'Maintenance alert: steam manifold exceeding 160 PSI. Bleed relief valves before attempting forward bulkhead transit.',
      kind: 'pa_announcement',
    },
    {
      speaker: 'PIPE RESONANCE',
      line: 'Something heavy paces the steel catwalk above the low pipe crawlspace, pausing every time the steam hisses.',
      kind: 'distant_signal',
    },
    {
      speaker: 'PA INTERCOM · STATIC',
      line: 'Cinder Siding auxiliary stop logged. Keep hands clear of the flush subway side door.',
      kind: 'pa_announcement',
    },
  ],
  car_04: [
    {
      speaker: 'PA INTERCOM · SLEEPERS',
      line: 'Quiet hours are now in effect across Berths 01 through 04. Keep sliding compartment doors latched if footsteps pass in the corridor.',
      kind: 'pa_announcement',
    },
    {
      speaker: 'CABIN OBSERVATION',
      line: 'A latch clicks softly down the offset hallway—yet the timetable lists every sleeper compartment as vacant.',
      kind: 'environmental_whisper',
    },
    {
      speaker: 'REFLECTION ANOMALY',
      line: 'Through the square door glass, the aisle behind you appears longer than the carriage you just crossed.',
      kind: 'reflection_anomaly',
    },
  ],
  car_05: [
    {
      speaker: 'CAB RADIO · ENGINE 05',
      line: 'Locomotive interlock active. Verify both alcove clearance numerals before throwing the emergency brake override.',
      kind: 'pa_announcement',
    },
    {
      speaker: 'CABIN OBSERVATION',
      line: 'Overhead ballasts crackle above the dried smear on the floor, leaving the recessed side walls submerged in black.',
      kind: 'environmental_whisper',
    },
    {
      speaker: 'CAB RADIO · STATIC',
      line: 'No stations remain on the schedule beyond this milepost. Decouple or stop the consist while brake pressure holds.',
      kind: 'pa_announcement',
    },
  ],
};

const CREATURE_TENSE_LINES: Record<'near' | 'hidden' | 'adjacent', string[]> = {
  near: [
    'Intercom feedback whines—heavy footsteps slow to a halt just meters away.',
    'The fluorescent tubes sag together as cold air pours down the aisle.',
  ],
  hidden: [
    'Slow, measured steps linger outside your cover, then scrape back toward the vestibule.',
    'You hold your breath. Something listens from the corridor before turning away.',
  ],
  adjacent: [
    'Through the coupling bellows, a dull metallic knock echoes from the adjoining carriage.',
    'Distant footsteps cross the next car over—searching the vestibules.',
  ],
};

/**
 * Deterministic offline authored atmospheric director (zero external calls, never fails).
 */
export function selectOfflineAtmosphereDirective(
  ctx: AtmosphereRequestContext,
  sequenceIndex: number,
): AtmosphereDirective {
  // Rare unsettling fourth-wall PA intercom intercept when tension builds
  if (sequenceIndex > 0 && sequenceIndex % 5 === 2 && ctx.proximity >= 0.42) {
    return {
      source: 'offline',
      kind: 'pa_announcement',
      speaker: 'PA INTERCOM · INTERCEPT',
      line: 'I see your screen, tape it.',
      flickerBurst: true,
    };
  }

  if (ctx.playerHidden && ctx.proximity >= 0.45) {
    const line = CREATURE_TENSE_LINES.hidden[sequenceIndex % CREATURE_TENSE_LINES.hidden.length];
    return {
      source: 'offline',
      kind: 'environmental_whisper',
      speaker: 'STEALTH · LISTENING',
      line,
      flickerBurst: true,
    };
  }
  if (ctx.creatureCarId === ctx.carId && ctx.proximity >= 0.62) {
    const line = CREATURE_TENSE_LINES.near[sequenceIndex % CREATURE_TENSE_LINES.near.length];
    return {
      source: 'offline',
      kind: 'distant_signal',
      speaker: 'PROXIMITY ALERT',
      line,
      flickerBurst: true,
    };
  }
  if (ctx.creatureCarId !== ctx.carId && (ctx.creatureState === 'INVESTIGATING' || ctx.creatureState === 'LURKING') && sequenceIndex % 3 === 1) {
    const line = CREATURE_TENSE_LINES.adjacent[sequenceIndex % CREATURE_TENSE_LINES.adjacent.length];
    return {
      source: 'offline',
      kind: 'distant_signal',
      speaker: 'ADJACENT CARRIAGE',
      line,
      flickerBurst: false,
    };
  }

  const bank = OFFLINE_PA_BANK[ctx.carId];
  const pick = bank[sequenceIndex % bank.length];
  return {
    source: 'offline',
    kind: pick.kind,
    speaker: pick.speaker,
    line: pick.line,
    flickerBurst: ctx.proximity > 0.52,
  };
}

/**
 * Requests a contextual atmospheric announcement from the server-side Gemini endpoint
 * with strict timeout and seamless deterministic offline fallback.
 * Never blocks gameplay, doors, puzzles, or saves.
 */
export async function requestAtmosphereDirective(
  ctx: AtmosphereRequestContext,
  sequenceIndex: number,
): Promise<AtmosphereDirective> {
  if (!ctx.allowRemoteAI || typeof fetch !== 'function') {
    return selectOfflineAtmosphereDirective(ctx, sequenceIndex);
  }

  const controller = new AbortController();
  const timeoutId = globalThis.setTimeout(() => controller.abort(), 3800);

  try {
    const res = await fetch('/api/atmosphere', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        carId: ctx.carId,
        creatureState: ctx.creatureState,
        creatureSameCar: ctx.creatureCarId === ctx.carId,
        proximity: Math.round(ctx.proximity * 100) / 100,
        inventoryCount: ctx.inventoryCount,
        playerHidden: ctx.playerHidden,
      }),
    });

    if (!res.ok) {
      return selectOfflineAtmosphereDirective(ctx, sequenceIndex);
    }

    const data = (await res.json()) as {
      ok?: boolean;
      directive?: {
        kind?: AtmosphereEventKind;
        speaker?: string;
        line?: string;
        flickerBurst?: boolean;
      };
    };

    if (data.ok && data.directive && typeof data.directive.line === 'string' && data.directive.line.trim().length > 0) {
      return {
        source: 'gemini',
        kind: data.directive.kind ?? 'pa_announcement',
        speaker: (data.directive.speaker || 'PA INTERCOM').slice(0, 40),
        line: data.directive.line.trim().slice(0, 220),
        flickerBurst: Boolean(data.directive.flickerBurst),
      };
    }

    return selectOfflineAtmosphereDirective(ctx, sequenceIndex);
  } catch {
    return selectOfflineAtmosphereDirective(ctx, sequenceIndex);
  } finally {
    globalThis.clearTimeout(timeoutId);
  }
}
