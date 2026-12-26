import type { CarZone, ClueDef, ClueId, PropDef, PropId } from './state';

/**
 * Canonical clue definitions for Car 2 — Bar & Lounge.
 * The 3-digit vestibule brass dial combination [4, 7, 3] is derived deterministically
 * from booth_table_a (ledger), liquor_shelf (etched vintage), and gramophone (track).
 */
export const CAR2_CLUES: Record<ClueId, ClueDef> = {
  clue_ledger_dial_1: {
    id: 'clue_ledger_dial_1',
    propId: 'booth_table_a',
    title: 'Bar Ledger Manifest — Dial I',
    category: 'MATH_SEQUENCE',
    summary:
      'Four unpaid tabs circled in heavy graphite on the booth manifest, all signed for Table 04. First brass dial: [4].',
    dialHint: { dialIndex: 0, digit: 4 },
  },
  clue_vintage_dial_2: {
    id: 'clue_vintage_dial_2',
    propId: 'liquor_shelf',
    title: 'Etched Spirit Vintage — Dial II',
    category: 'MATH_SEQUENCE',
    summary:
      'Seven vertical tally notches scratched deep into the neck of the 1927 high-proof spirit decanter. Second brass dial: [7].',
    dialHint: { dialIndex: 1, digit: 7 },
  },
  clue_gramophone_dial_3: {
    id: 'clue_gramophone_dial_3',
    propId: 'gramophone',
    title: 'Stalled Shellac Track — Dial III',
    category: 'MATH_SEQUENCE',
    summary:
      'The tonearm needle repeats endlessly inside Groove 03 ("Nocturne in Frost"). Third brass dial: [3].',
    dialHint: { dialIndex: 2, digit: 3 },
  },
  clue_valve_schematic: {
    id: 'clue_valve_schematic',
    propId: 'bar_counter',
    title: 'Bulkhead Pressure Plate',
    category: 'MECHANICAL_CUE',
    summary:
      'Stamped beneath the mahogany lip: "BEFORE THROWING DEADBOLT: SET PRESSURE VALVE TO BLEED. IF FROZEN BELOW 0°C, WARM BOLT WITH SPIRITS + FLAME."',
  },
};

export const CAR2_TARGET_DIALS: [number, number, number] = [
  CAR2_CLUES.clue_ledger_dial_1.dialHint!.digit,
  CAR2_CLUES.clue_vintage_dial_2.dialHint!.digit,
  CAR2_CLUES.clue_gramophone_dial_3.dialHint!.digit,
];

/**
 * Full deterministic prop catalog for Car 2 — Bar & Lounge.
 * Ordered aft-to-fore along xNormalized (0.0 -> 1.0).
 */
export const CAR2_PROPS: Record<PropId, PropDef> = {
  window_panes: {
    id: 'window_panes',
    label: 'Exterior Window Panes',
    zone: 'lounge',
    xNormalized: 0.13,
    depthLayer: 0,
    inspectable: true,
    interactable: true,
    flags: {
      wipedCondensation: false,
      frostedOver: false,
    },
    noiseOnUse: 4,
    inspectText:
      'Tall rectangular panes frame a rushing treeline of bare winter birch. Rime crystals creep inward from the aluminum mullions whenever the cabin cools.',
    interactLabel: 'Wipe Frost from Glass',
    interactText:
      'You drag your cuff across the freezing glass. For one heartbeat the silhouette of something tall paces the track embankment before vanishing behind a telegraph pole.',
    interactAltText:
      'Fresh ice ferns bloom immediately across the wiped smear. The outer panes radiate bitter cold.',
  },
  booth_table_a: {
    id: 'booth_table_a',
    label: 'Booth Table A (Manifest)',
    zone: 'lounge',
    xNormalized: 0.25,
    depthLayer: 2,
    inspectable: true,
    interactable: true,
    revealedClueId: 'clue_ledger_dial_1',
    flags: {
      ledgerOpened: false,
      coasterTaken: false,
    },
    noiseOnUse: 5,
    inspectText:
      'A bolted mahogany booth with a folded leather bar ledger and damp cardboard coasters. Four entries are ringed in thick graphite: "TABLE 04 — SETTLE AT BULKHEAD."',
    interactLabel: 'Pocket Coaster Notes',
    interactText:
      'You lift the heavy embossed coaster beneath the ledger. On the underside, scratched with a fingernail: "Silence drives it back down the train. Sound brings the frost."',
    interactAltText:
      'Only the open bar ledger remains on Booth Table A, its four circled rows still legible.',
  },
  booth_table_b: {
    id: 'booth_table_b',
    label: 'Booth Table B (Oil Lamp)',
    zone: 'lounge',
    xNormalized: 0.38,
    depthLayer: 2,
    inspectable: true,
    interactable: true,
    flags: {
      lampLit: true,
      lampTaken: false,
    },
    noiseOnUse: 6,
    inspectText:
      'A heavy brass candelabra and storm-chimney oil lamp sit bolted inside a gimbal ring. The steady flame casts a tight Bayer-dithered halo over the dark upholstery.',
    interactLabel: 'Take Brass Oil Lamp',
    interactText:
      'You unlatch the gimbal clasp and take the warm brass oil lamp. Paired with high-proof spirits, its wick can thaw a seized steel deadbolt.',
    interactAltText:
      'The brass gimbal ring on Booth Table B sits empty; the oil lamp is already in your pack.',
  },
  gramophone: {
    id: 'gramophone',
    label: 'Brass Horn Gramophone',
    zone: 'lounge',
    xNormalized: 0.50,
    depthLayer: 2,
    inspectable: true,
    interactable: true,
    revealedClueId: 'clue_gramophone_dial_3',
    flags: {
      playing: false,
      stalled: true,
    },
    noiseOnUse: 28,
    inspectText:
      'A tarnished brass-horn gramophone bolted to the lounge credenza. The steel needle rests frozen in Track 03 ("Nocturne in Frost") on a cracked 78 RPM shellac disc.',
    interactLabel: 'Toggle Gramophone Crank',
    interactText:
      'You wind the brass crank. Scratchy waltz strings blare through the horn—loud enough to echo down the vestibule and draw unwanted attention.',
    interactAltText:
      'You brake the felt platter and lift the tonearm. The discordant waltz dies abruptly, leaving only the rhythm of the rails.',
  },
  bar_counter: {
    id: 'bar_counter',
    label: 'Mahogany Bar & Footrail',
    zone: 'bar',
    xNormalized: 0.62,
    depthLayer: 2,
    inspectable: true,
    interactable: true,
    revealedClueId: 'clue_valve_schematic',
    flags: {
      bellRung: false,
      plateRead: false,
    },
    noiseOnUse: 24,
    inspectText:
      'A long mahogany bar lined with a dull brass footrail and an oxidized service bell. Riveted beneath the counter lip is a brass bulkhead plate detailing the vestibule pressure-bleed sequence.',
    interactLabel: 'Strike Brass Service Bell',
    interactText:
      'PING—a sharp metallic chime slices through the cabin air. Noise spikes violently, and the overhead lanterns tremble in response.',
    interactAltText:
      'You tap the brass service bell again. A hollow ring reverberates toward the vestibule bulkhead.',
  },
  liquor_shelf: {
    id: 'liquor_shelf',
    label: 'Backlit Liquor Shelf',
    zone: 'bar',
    xNormalized: 0.72,
    depthLayer: 1,
    inspectable: true,
    interactable: true,
    revealedClueId: 'clue_vintage_dial_2',
    flags: {
      bottlesIntact: true,
      bottlesCracked: false,
      decanterTaken: false,
    },
    noiseOnUse: 12,
    inspectText:
      'Rows of backlit bottles rattle gently behind brass retaining wires. One crystal spirit decanter bears seven deep tally notches etched across its 1927 vintage neck.',
    interactLabel: 'Take High-Proof Spirit Decanter',
    interactText:
      'Glass clinks loudly as you slip the 150-proof spirit decanter past the retaining wire. Its volatile alcohol can fuel an emergency thermal de-ice at the vestibule lock.',
    interactAltText:
      'An empty ring in the dust marks where the spirit decanter stood. Several neighboring bottles show hairline cold fractures.',
  },
  ice_bucket: {
    id: 'ice_bucket',
    label: 'Brass Ice Bucket',
    zone: 'bar',
    xNormalized: 0.80,
    depthLayer: 2,
    inspectable: true,
    interactable: true,
    flags: {
      frozen: false,
      melted: true,
    },
    noiseOnUse: 6,
    inspectText:
      'A hammered brass ice bucket sits on the mahogany edge—a silent barometer of cabin temperature.',
    interactLabel: 'Tap Ice Bucket Surface',
    interactText:
      'Your knuckles strike the brass rim to test the surface inside.',
  },
  vestibule_door: {
    id: 'vestibule_door',
    label: 'Forward Vestibule Bulkhead',
    zone: 'vestibule',
    xNormalized: 0.93,
    depthLayer: 2,
    inspectable: true,
    interactable: true,
    flags: {
      examinedLock: false,
      deIcedOnce: false,
    },
    noiseOnUse: 8,
    inspectText:
      'A riveted steel bulkhead linking Car 2 to Car 3. Fitted with a pneumatic pressure valve, three numbered brass rotary dials, and a heavy iron deadbolt.',
    interactLabel: 'Inspect Bulkhead Lock Mechanism',
    interactText:
      'You step close to the vestibule bulkhead and study the three-stage lock mechanism.',
  },
};

export const CAR2_PROP_ORDER: PropId[] = [
  'window_panes',
  'booth_table_a',
  'booth_table_b',
  'gramophone',
  'bar_counter',
  'liquor_shelf',
  'ice_bucket',
  'vestibule_door',
];

export const ZONE_META: Record<
  CarZone,
  { label: string; rangeLabel: string; props: PropId[] }
> = {
  lounge: {
    label: 'Aft Lounge',
    rangeLabel: '0.00–0.55',
    props: ['window_panes', 'booth_table_a', 'booth_table_b', 'gramophone'],
  },
  bar: {
    label: 'Mahogany Bar',
    rangeLabel: '0.55–0.85',
    props: ['bar_counter', 'liquor_shelf', 'ice_bucket'],
  },
  vestibule: {
    label: 'Forward Vestibule',
    rangeLabel: '0.85–1.00',
    props: ['vestibule_door'],
  },
};

export const CHOICE_TEMPLATES = {
  waitQuietLabel: 'Hold Breath & Stay Silent',
  waitQuietDetail: 'Sheds noise cleanly so the entity recedes and cabin warmth recovers.',
  deIceLabel: 'Pour Spirits & Ignite Oil Lamp on Deadbolt',
  deIceDetail: 'Thaws the frozen vestibule deadbolt for 3 turns (requires Oil Lamp + Spirit Decanter).',
  enterCar3Label: 'Unlatch Bulkhead & Enter Car 3',
  enterCar3Detail: 'Commits Car 2 state and emits the serializable Car 3 handoff snapshot.',
} as const;
