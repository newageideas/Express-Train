import { useEffect, useRef, useState } from 'react';
import {
  CAR_NODES,
  computeNodeUnlockScore,
  type CarNodeId,
  type GameState,
} from '../engine/gameReducer';
import {
  PauseLivingCanvas,
  type LivingPauseStateRef,
} from './PauseLivingCanvas';

interface PauseExpeditionOverlayProps {
  state: GameState;
  lastSavedLabel: string | null;
  subModalOpen?: boolean;
  onResume: () => void;
  onOpenOptions: () => void;
  onOpenJournal: () => void;
  onSaveProgress: () => void;
}

const PAUSE_BG_URL =
  '/assets/aistudio/Gemini_Generated_Image_08013ecd42537c14_2a19a4cd.jpeg';

const JINN_WHISPERS = [
  'It feeds on hesitation.',
  'Three flickers mean it is already on the roof.',
  'It consumes electricity to hold its form.',
  'Do not count the windows from outside.',
];

// Car-dependent precipitation when pausing / pressing Start in each carriage
const PAUSE_CAR_WEATHER: Record<
  CarNodeId,
  { mode: 'rain' | 'snow'; label: string }
> = {
  car_01: { mode: 'rain', label: 'Midnight Rain' },
  car_02: { mode: 'snow', label: 'Winter Snowfall' },
  car_03: { mode: 'rain', label: 'Storm Rain' },
  car_04: { mode: 'snow', label: 'Moonlit Snow' },
  car_05: { mode: 'rain', label: 'Driving Storm Rain' },
};

interface CarHotspotSpec {
  id: CarNodeId;
  lightIndex: number; // maps to LivingPauseStateRef.carLights[0..4]
  shortLabel: string;
  leftPct: number;
  topPct: number;
  widthPct: number;
  heightPct: number;
}

// Percentage coordinates locked strictly to the 16:9 5-car exterior composition
const TRAIN_CAR_HOTSPOTS: CarHotspotSpec[] = [
  {
    id: 'car_01',
    lightIndex: 0,
    shortLabel: 'Car 01',
    leftPct: 12.6,
    topPct: 33.8,
    widthPct: 8.6,
    heightPct: 18.2,
  },
  {
    id: 'car_02',
    lightIndex: 1,
    shortLabel: 'Car 02',
    leftPct: 20.4,
    topPct: 36.2,
    widthPct: 14.0,
    heightPct: 22.8,
  },
  {
    id: 'car_03',
    lightIndex: 2,
    shortLabel: 'Car 03',
    leftPct: 33.4,
    topPct: 41.2,
    widthPct: 18.8,
    heightPct: 27.4,
  },
  {
    id: 'car_04',
    lightIndex: 3,
    shortLabel: 'Car 04',
    leftPct: 51.2,
    topPct: 45.2,
    widthPct: 36.5,
    heightPct: 35.5,
  },
  {
    id: 'car_05',
    lightIndex: 4,
    shortLabel: 'Car 05',
    leftPct: 8.2,
    topPct: 30.8,
    widthPct: 6.4,
    heightPct: 15.6,
  },
];

// Procedural Web Audio sound effects (strictly disposed on Resume / ESC / unmount)
class PauseHotspotAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;

  private ensureCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    if (!this.noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 2.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  /** Low metallic chassis scrape + guttural resonant hiss (Under-Train Creature Eyes) */
  public playCreatureHissScrape(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(124, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.78);

    const scrapeBp = ctx.createBiquadFilter();
    scrapeBp.type = 'bandpass';
    scrapeBp.frequency.setValueAtTime(440, now);
    scrapeBp.frequency.exponentialRampToValueAtTime(150, now + 0.78);
    scrapeBp.Q.value = 6.2;

    const scrapeGain = ctx.createGain();
    scrapeGain.gain.setValueAtTime(0.0001, now);
    scrapeGain.gain.linearRampToValueAtTime(0.24, now + 0.05);
    scrapeGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);

    osc.connect(scrapeBp);
    scrapeBp.connect(scrapeGain);
    scrapeGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.9);

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const hissBp = ctx.createBiquadFilter();
    hissBp.type = 'bandpass';
    hissBp.frequency.setValueAtTime(1520, now);
    hissBp.frequency.exponentialRampToValueAtTime(520, now + 1.0);
    hissBp.Q.value = 3.0;

    const hissGain = ctx.createGain();
    hissGain.gain.setValueAtTime(0.0001, now);
    hissGain.gain.linearRampToValueAtTime(0.28, now + 0.08);
    hissGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);

    src.connect(hissBp);
    hissBp.connect(hissGain);
    hissGain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 1.15);
  }

  /** Eerie whispered / reverse-reverb shadow swell (Floating Shadow Jinn) */
  public playJinnWhisperSwell(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;

    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(580, now);
    formant.frequency.exponentialRampToValueAtTime(1760, now + 0.92);
    formant.frequency.exponentialRampToValueAtTime(380, now + 1.4);
    formant.Q.value = 8.5;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.25, now + 0.88);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);

    src.connect(formant);
    formant.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 1.5);

    for (const freq of [293.66, 311.13]) {
      const tone = ctx.createOscillator();
      tone.type = 'sine';
      tone.frequency.setValueAtTime(freq, now);
      tone.frequency.exponentialRampToValueAtTime(freq * 0.92, now + 1.35);

      const tg = ctx.createGain();
      tg.gain.setValueAtTime(0.0001, now);
      tg.gain.exponentialRampToValueAtTime(0.05, now + 0.85);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);

      tone.connect(tg);
      tg.connect(ctx.destination);
      tone.start(now);
      tone.stop(now + 1.45);
    }
  }

  /** Faint distant hollow train horn, wind chime & distant thunder roll (Full Moon) */
  public playMoonStormHorn(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(520, now);
    lp.connect(ctx.destination);

    for (const freq of [164.81, 196.0, 246.94]) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.985, now + 2.2);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.044, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 2.3);

      osc.connect(g);
      g.connect(lp);
      osc.start(now);
      osc.stop(now + 2.35);
    }

    // Soft distant thunder rumble
    const rumble = ctx.createBufferSource();
    rumble.buffer = this.noiseBuf;
    const rLp = ctx.createBiquadFilter();
    rLp.type = 'lowpass';
    rLp.frequency.setValueAtTime(140, now);
    const rGain = ctx.createGain();
    rGain.gain.setValueAtTime(0.0001, now);
    rGain.gain.linearRampToValueAtTime(0.22, now + 0.14);
    rGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    rumble.connect(rLp);
    rLp.connect(rGain);
    rGain.connect(ctx.destination);
    rumble.start(now);
    rumble.stop(now + 2.0);

    // High wind chime shimmer
    const chime = ctx.createOscillator();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(1760, now + 0.15);
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.0001, now + 0.15);
    cg.gain.linearRampToValueAtTime(0.025, now + 0.22);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);
    chime.connect(cg);
    cg.connect(ctx.destination);
    chime.start(now + 0.15);
    chime.stop(now + 1.95);
  }

  /** Heavy electrical breaker switch + fluorescent hum (Toggling train car lights) */
  public playBreakerToggle(turningOn: boolean): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const click = ctx.createOscillator();
    click.type = 'square';
    click.frequency.setValueAtTime(turningOn ? 320 : 190, now);
    click.frequency.exponentialRampToValueAtTime(turningOn ? 780 : 85, now + 0.045);

    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.08, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    click.connect(cg);
    cg.connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.06);

    if (turningOn) {
      const hum = ctx.createOscillator();
      hum.type = 'sawtooth';
      hum.frequency.setValueAtTime(120, now + 0.03);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(240, now + 0.03);
      bp.Q.value = 4.0;
      const hg = ctx.createGain();
      hg.gain.setValueAtTime(0.0001, now + 0.03);
      hg.gain.linearRampToValueAtTime(0.04, now + 0.08);
      hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);
      hum.connect(bp);
      bp.connect(hg);
      hg.connect(ctx.destination);
      hum.start(now + 0.03);
      hum.stop(now + 0.45);
    }
  }

  /** Metallic brass oil-lantern clink (Car 4 Rear Lantern) */
  public playLanternClink(turningOn: boolean): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(turningOn ? 1180 : 840, now);
    osc.frequency.exponentialRampToValueAtTime(turningOn ? 1620 : 520, now + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  /** Pressurized steam hiss burst (Car 5 Locomotive) */
  public playSteamHiss(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(920, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    src.connect(hp);
    hp.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.9);
  }

  public dispose(): void {
    if (this.ctx) {
      const c = this.ctx;
      this.ctx = null;
      this.noiseBuf = null;
      void c.close().catch(() => {
        // Ignore already-closed context
      });
    }
  }
}

function getCarExpeditionStatus(
  state: GameState,
  carId: CarNodeId,
): { statusLabel: string; toneClass: string; detail: string } {
  const spec = CAR_NODES[carId];
  const currentIdx = CAR_NODES[state.currentNodeId].index;
  const unlock = computeNodeUnlockScore(state, carId);
  const visited = (state.visitCounts[carId] ?? 0) > 0;

  if (state.currentNodeId === carId) {
    return {
      statusLabel: 'Current',
      toneClass: 'text-[#e8c67c]',
      detail: unlock.unlocked
        ? `${spec.biomeLabel} · Forward bulkhead ready`
        : `${spec.biomeLabel} · ${unlock.reason}`,
    };
  }

  if (spec.index < currentIdx || (visited && unlock.unlocked)) {
    return {
      statusLabel: 'Cleared',
      toneClass: 'text-emerald-300/90',
      detail: `${spec.biomeLabel} · Traversed`,
    };
  }

  if (visited) {
    return {
      statusLabel: 'Visited',
      toneClass: 'text-sky-300/90',
      detail: `${spec.biomeLabel} · ${unlock.reason}`,
    };
  }

  return {
    statusLabel: 'Locked',
    toneClass: 'text-zinc-500',
    detail: `${spec.biomeLabel} · Ahead on the consist`,
  };
}

export function PauseExpeditionOverlay({
  state,
  lastSavedLabel,
  subModalOpen = false,
  onResume,
  onOpenOptions,
  onOpenJournal,
  onSaveProgress,
}: PauseExpeditionOverlayProps) {
  const [uiHidden, setUiHidden] = useState(true);
  const [selectedCarId, setSelectedCarId] = useState<CarNodeId>(
    state.currentNodeId,
  );
  const [hoveredCarId, setHoveredCarId] = useState<CarNodeId | null>(null);
  const [hoverLabel, setHoverLabel] = useState<{
    text: string;
    leftPct: number;
    topPct: number;
  } | null>(null);
  // Per-car user power toggles: [Car1, Car2, Car3, Car4, Car5Headlamp, Car4Lantern]
  const [lightPowered, setLightPowered] = useState<boolean[]>([
    true,
    true,
    true,
    true,
    true,
    true,
  ]);
  const [shakeSeq, setShakeSeq] = useState(0);
  const [jinnWhisper, setJinnWhisper] = useState<string | null>(null);
  const [reduceMotion, setReduceMotion] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<PauseHotspotAudio | null>(null);
  const timersRef = useRef<number[]>([]);
  const whisperIdxRef = useRef(0);
  const lightPoweredRef = useRef(lightPowered);
  lightPoweredRef.current = lightPowered;

  // Shared mutable real-time simulation state read directly by WebGL2 shader every frame
  const livingStateRef = useRef<LivingPauseStateRef>({
    carLights: [1, 1, 1, 1, 1, 1],
    pointerX: 0.5,
    pointerY: 0.5,
    creatureFlare: 0,
    creatureHover: 0,
    jinnPulseTime: -1,
    jinnHover: 0,
    lightningFlash: 0,
    moonChill: 0,
    steamBurst: 0,
  });

  // Per-channel surge boost & forced 3-flicker timer
  const simAuxRef = useRef({
    targetPointerX: 0.5,
    targetPointerY: 0.5,
    targetCreatureHover: 0,
    targetJinnHover: 0,
    creatureFlareTimer: 0,
    moonChillTimer: 0,
    lightningTimer: 0,
    steamTimer: 0,
    surgeBoost: [0, 0, 0, 0, 0, 0],
    threeFlickerTimer: 0,
    nextAutoBlackoutAt: 4.5,
    autoBlackoutCar: 3,
    autoBlackoutTimer: 0,
    nextThreeFlickerAt: 11.5,
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReduceMotion(mq.matches);
    const onChange = () => setReduceMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  };

  const getAudio = () => {
    if (!audioRef.current) {
      audioRef.current = new PauseHotspotAudio();
    }
    return audioRef.current;
  };

  const cleanupMediaAndTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
    audioRef.current?.dispose();
    audioRef.current = null;
  };

  useEffect(() => {
    return () => {
      cleanupMediaAndTimers();
    };
  }, []);

  useEffect(() => {
    setSelectedCarId(state.currentNodeId);
  }, [state.currentNodeId]);

  // Real-time autonomous lighting, flicker, blackout, entity & weather animation loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      elapsed += dt;

      const s = livingStateRef.current;
      const aux = simAuxRef.current;
      const powered = lightPoweredRef.current;

      // Smooth cursor parallax & hover lerps
      s.pointerX += (aux.targetPointerX - s.pointerX) * Math.min(1, dt * 6);
      s.pointerY += (aux.targetPointerY - s.pointerY) * Math.min(1, dt * 6);
      s.creatureHover +=
        (aux.targetCreatureHover - s.creatureHover) * Math.min(1, dt * 8);
      s.jinnHover += (aux.targetJinnHover - s.jinnHover) * Math.min(1, dt * 8);

      // Decay active click timers
      if (aux.creatureFlareTimer > 0) {
        aux.creatureFlareTimer = Math.max(0, aux.creatureFlareTimer - dt);
        s.creatureFlare = Math.min(1, aux.creatureFlareTimer / 0.35);
      } else {
        s.creatureFlare = 0;
      }

      if (s.jinnPulseTime >= 0) {
        s.jinnPulseTime += dt;
        if (s.jinnPulseTime > 2.3) s.jinnPulseTime = -1;
      }

      if (aux.moonChillTimer > 0) {
        aux.moonChillTimer = Math.max(0, aux.moonChillTimer - dt);
        const target = Math.min(1, aux.moonChillTimer / 0.8);
        s.moonChill += (target - s.moonChill) * Math.min(1, dt * 4.5);
      } else {
        s.moonChill *= Math.max(0, 1 - dt * 2.0);
      }

      if (aux.lightningTimer > 0) {
        aux.lightningTimer = Math.max(0, aux.lightningTimer - dt);
        // Realistic double-strike lightning envelope
        const p = aux.lightningTimer;
        if (p > 0.56) {
          s.lightningFlash = Math.min(1, (p - 0.56) / 0.08);
        } else if (p > 0.38) {
          s.lightningFlash = 0.12;
        } else if (p > 0.24) {
          s.lightningFlash = 0.88;
        } else {
          s.lightningFlash = (p / 0.24) * 0.45;
        }
      } else {
        s.lightningFlash = 0;
      }

      if (aux.steamTimer > 0) {
        aux.steamTimer = Math.max(0, aux.steamTimer - dt);
        s.steamBurst = Math.min(1, aux.steamTimer / 0.6);
      } else {
        s.steamBurst = 0;
      }

      // Autonomous realistic lights going OFF & ON across individual cars
      if (elapsed >= aux.nextAutoBlackoutAt) {
        aux.autoBlackoutCar = Math.floor(Math.random() * 6);
        aux.autoBlackoutTimer = 1.45 + Math.random() * 1.9;
        aux.nextAutoBlackoutAt = elapsed + 3.4 + Math.random() * 3.8;
      }
      if (aux.autoBlackoutTimer > 0) {
        aux.autoBlackoutTimer = Math.max(0, aux.autoBlackoutTimer - dt);
      }

      // Periodic Nightline 05 iconic 3-flicker warning surge across the consist
      if (elapsed >= aux.nextThreeFlickerAt) {
        aux.threeFlickerTimer = 1.42;
        aux.nextThreeFlickerAt = elapsed + 13.0 + Math.random() * 6.5;
      }
      let threeFlickerMult = 1.0;
      if (aux.threeFlickerTimer > 0) {
        aux.threeFlickerTimer = Math.max(0, aux.threeFlickerTimer - dt);
        const phase = 1.42 - aux.threeFlickerTimer;
        // Three crisp blackout dips: [0.05..0.19], [0.34..0.48], [0.64..0.88]
        if (
          (phase > 0.05 && phase < 0.19) ||
          (phase > 0.34 && phase < 0.48) ||
          (phase > 0.64 && phase < 0.90)
        ) {
          threeFlickerMult = 0.06;
        } else if (phase > 0.90 && phase < 1.15) {
          threeFlickerMult = 1.24; // warm surge back on
        }
      }

      // Compute final per-car illumination values
      for (let i = 0; i < 6; i++) {
        if (aux.surgeBoost[i] > 0) {
          aux.surgeBoost[i] = Math.max(0, aux.surgeBoost[i] - dt * 1.8);
        }

        if (!powered[i]) {
          // User switched this car / lantern OFF — dark night glass with faint dying filament flicker if freshly toggled
          s.carLights[i] = aux.surgeBoost[i] * 0.18;
          continue;
        }

        // Organic tungsten / oil-lantern subtle flicker
        const hum =
          0.95 +
          0.05 * Math.sin(elapsed * (3.1 + i * 1.13) + i * 2.1) +
          0.03 * Math.sin(elapsed * (11.7 + i * 2.7));

        let level = hum + aux.surgeBoost[i] * 0.48;

        // If this car is currently experiencing an autonomous blackout dip
        if (aux.autoBlackoutTimer > 0 && aux.autoBlackoutCar === i) {
          const bt = aux.autoBlackoutTimer;
          // Stutter off -> stay dark -> stutter back on
          if (bt > 0.38 && bt < 1.25) {
            level = 0.04;
          } else {
            level = Math.sin(elapsed * 42.0) > 0 ? 0.85 : 0.08;
          }
        }

        // Apply 3-flicker electrical drain (strongest on Cars 2, 3, 4 & rear lantern)
        if (i !== 4) {
          level *= threeFlickerMult;
        }

        s.carLights[i] = Math.max(0, Math.min(1.55, level));
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Keyboard shortcuts while pause screen is active: [H] Hide/Show UI, [ESC] Resume
  useEffect(() => {
    if (subModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyH') {
        e.preventDefault();
        setUiHidden((prev) => !prev);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        cleanupMediaAndTimers();
        onResume();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onResume, subModalOpen]);

  const handleStagePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return;
    simAuxRef.current.targetPointerX = Math.max(
      0,
      Math.min(1, (e.clientX - rect.left) / rect.width),
    );
    simAuxRef.current.targetPointerY = Math.max(
      0,
      Math.min(1, (e.clientY - rect.top) / rect.height),
    );
  };

  const handleResumeClick = () => {
    cleanupMediaAndTimers();
    onResume();
  };

  const handleCreatureEyesClick = () => {
    getAudio().playCreatureHissScrape();
    simAuxRef.current.creatureFlareTimer = 1.9;
    // Brief sympathetic light dip in Car 4 right above the creature
    simAuxRef.current.autoBlackoutCar = 3;
    simAuxRef.current.autoBlackoutTimer = 1.15;
    setShakeSeq((s) => s + 1);
  };

  const handleShadowJinnClick = () => {
    getAudio().playJinnWhisperSwell();
    livingStateRef.current.jinnPulseTime = 0.0;
    // Trigger the iconic 3-flicker blackout wave across the consist!
    simAuxRef.current.threeFlickerTimer = 1.42;
    const line = JINN_WHISPERS[whisperIdxRef.current % JINN_WHISPERS.length];
    whisperIdxRef.current += 1;
    setJinnWhisper(line);
    scheduleTimer(() => setJinnWhisper(null), 4200);
  };

  const handleMoonClick = () => {
    getAudio().playMoonStormHorn();
    simAuxRef.current.lightningTimer = 0.64;
    simAuxRef.current.moonChillTimer = 5.0;
  };

  const handleToggleCar = (car: CarHotspotSpec) => {
    setSelectedCarId(car.id);
    const idx = car.lightIndex;
    const nextOn = !lightPoweredRef.current[idx];
    setLightPowered((prev) => {
      const next = [...prev];
      next[idx] = nextOn;
      return next;
    });
    simAuxRef.current.surgeBoost[idx] = 1.0;

    if (car.id === 'car_05') {
      simAuxRef.current.steamTimer = 1.8;
      getAudio().playSteamHiss();
    } else {
      getAudio().playBreakerToggle(nextOn);
    }
  };

  const handleSelectCarFromPanel = (carId: CarNodeId) => {
    const hotspot = TRAIN_CAR_HOTSPOTS.find((h) => h.id === carId);
    if (hotspot) {
      handleToggleCar(hotspot);
    } else {
      setSelectedCarId(carId);
    }
  };

  const handleToggleLantern = () => {
    const nextOn = !lightPoweredRef.current[5];
    setLightPowered((prev) => {
      const next = [...prev];
      next[5] = nextOn;
      return next;
    });
    simAuxRef.current.surgeBoost[5] = 1.0;
    getAudio().playLanternClink(nextOn);
  };

  const allLightsOn = lightPowered.some(Boolean);
  const handleToggleConsistPower = () => {
    const targetOn = !allLightsOn;
    setLightPowered([targetOn, targetOn, targetOn, targetOn, targetOn, targetOn]);
    for (let i = 0; i < 6; i++) {
      simAuxRef.current.surgeBoost[i] = 1.0;
    }
    getAudio().playBreakerToggle(targetOn);
  };

  const activeInspectCarId = hoveredCarId ?? selectedCarId;
  const inspectedSpec = CAR_NODES[activeInspectCarId];
  const inspectedStatus = getCarExpeditionStatus(state, activeInspectCarId);
  const inspectedHotspot = TRAIN_CAR_HOTSPOTS.find(
    (h) => h.id === activeInspectCarId,
  );
  const inspectedCarLit = inspectedHotspot
    ? lightPowered[inspectedHotspot.lightIndex]
    : true;
  const activeWeather = PAUSE_CAR_WEATHER[state.currentNodeId];

  return (
    <div
      className="fixed inset-0 z-[35] flex items-center justify-center overflow-hidden bg-[#05080d] select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Nightline 05 Live Interactive Pause Screen"
    >
      {/* Micro-shake wrapper triggered by clicking under-train creature eyes */}
      <div
        key={shakeSeq}
        className={`relative flex h-full w-full items-center justify-center overflow-hidden ${
          shakeSeq > 0 ? 'pause-micro-shake' : ''
        }`}
      >
        {/* Locked 16:9 Living WebGL2 Stage (pixel-aligned hotspots at every screen aspect ratio) */}
        <div
          ref={stageRef}
          onMouseMove={handleStagePointerMove}
          className="relative shrink-0 overflow-hidden"
          style={{
            width: 'max(100vw, calc(100vh * 16 / 9))',
            height: 'max(100vh, calc(100vw * 9 / 16))',
          }}
        >
          {/* Real-Time WebGL2 Living Scene Shader (Moving Train, Car-Dependent Rain/Snow, Tree Sway, Floating Jinn, On/Off Lights, Fog & Eyes) */}
          <PauseLivingCanvas
            imageUrl={PAUSE_BG_URL}
            stateRef={livingStateRef}
            reduceMotion={reduceMotion}
            weatherMode={activeWeather.mode}
          />

          {/* ================================================================
           * INTERACTIVE PERCENTAGE-POSITIONED HOTSPOTS (ALWAYS ACTIVE EVEN WHEN UI HIDDEN)
           * ================================================================ */}

          {/* 1. Individual Train Cars (Cars 1–5 — hover inspects, click toggles car lights / locomotive steam) */}
          {TRAIN_CAR_HOTSPOTS.map((car) => {
            const isHovered = hoveredCarId === car.id;
            const isSelected = selectedCarId === car.id;
            const isLit = lightPowered[car.lightIndex];
            const carName = CAR_NODES[car.id].name.split('&')[0].trim();
            return (
              <button
                key={car.id}
                type="button"
                aria-label={`${car.shortLabel} ${carName} — click to ${isLit ? 'cut' : 'restore'} lights`}
                onMouseEnter={() => {
                  setHoveredCarId(car.id);
                  setHoverLabel({
                    text:
                      car.id === 'car_05'
                        ? `Car 05 · Locomotive — Click to vent steam & toggle headlamp`
                        : `${car.shortLabel} · ${carName} — Click to turn lights ${isLit ? 'off' : 'on'}`,
                    leftPct: car.leftPct + car.widthPct * 0.5,
                    topPct: Math.max(12, car.topPct - 2.2),
                  });
                }}
                onMouseLeave={() => {
                  setHoveredCarId((prev) => (prev === car.id ? null : prev));
                  setHoverLabel(null);
                }}
                onFocus={() => setHoveredCarId(car.id)}
                onBlur={() =>
                  setHoveredCarId((prev) => (prev === car.id ? null : prev))
                }
                onClick={() => {
                  handleToggleCar(car);
                  setHoverLabel({
                    text:
                      car.id === 'car_05'
                        ? `Car 05 · Locomotive — Headlamp ${!isLit ? 'ON' : 'OFF'}`
                        : `${car.shortLabel} · ${carName} — Lights ${!isLit ? 'ON' : 'OFF'}`,
                    leftPct: car.leftPct + car.widthPct * 0.5,
                    topPct: Math.max(12, car.topPct - 2.2),
                  });
                }}
                className="group absolute z-10 cursor-pointer focus-visible:outline-none"
                style={{
                  left: `${car.leftPct}%`,
                  top: `${car.topPct}%`,
                  width: `${car.widthPct}%`,
                  height: `${car.heightPct}%`,
                }}
              >
                {/* Delicate brass corner outline on hover/selection */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none block h-full w-full border transition-opacity duration-200 ${
                    isHovered
                      ? 'border-[#e5c176]/70 bg-[#e5c176]/5 opacity-100'
                      : isSelected && !uiHidden
                        ? 'border-[#c8a35f]/30 bg-transparent opacity-100'
                        : 'border-transparent opacity-0'
                  }`}
                />
              </button>
            );
          })}

          {/* 2. Car 4 Rear Exterior Brass Lantern Hotspot (click to snuff / relight) */}
          <button
            type="button"
            aria-label={`Rear brass lantern — click to ${lightPowered[5] ? 'snuff out' : 'relight'}`}
            onMouseEnter={() =>
              setHoverLabel({
                text: `Rear Brass Lantern — Click to ${lightPowered[5] ? 'snuff out' : 'relight'}`,
                leftPct: 89.2,
                topPct: 56.5,
              })
            }
            onMouseLeave={() => setHoverLabel(null)}
            onClick={() => {
              const nextOn = !lightPowered[5];
              handleToggleLantern();
              setHoverLabel({
                text: `Rear Brass Lantern — ${nextOn ? 'Lit' : 'Snuffed Out'}`,
                leftPct: 89.2,
                topPct: 56.5,
              });
            }}
            className="absolute z-20 cursor-pointer rounded-full transition-opacity hover:ring-1 hover:ring-amber-300/60 focus-visible:ring-1 focus-visible:ring-amber-300/80 focus-visible:outline-none"
            style={{
              left: '87.4%',
              top: '58.5%',
              width: '5.8%',
              height: '9.5%',
            }}
          />

          {/* 3. Full Moon Hotspot (click for lunar lightning squall & cold horn echo) */}
          <button
            type="button"
            aria-label="Full moon — click to summon cold lunar squall and horn echo"
            onMouseEnter={() =>
              setHoverLabel({
                text: 'Full Moon — Click to summon lunar squall',
                leftPct: 34.4,
                topPct: 23.0,
              })
            }
            onMouseLeave={() => setHoverLabel(null)}
            onClick={handleMoonClick}
            className="absolute z-20 cursor-pointer rounded-full transition-opacity hover:ring-1 hover:ring-sky-200/45 focus-visible:ring-1 focus-visible:ring-sky-200/70 focus-visible:outline-none"
            style={{
              left: '29.8%',
              top: '5.0%',
              width: '9.2%',
              height: '16.5%',
            }}
          />

          {/* 4. Floating Shadow Jinn Hotspot (above Car 3 — hover intensifies levitation, click pulses mist & 3-flicker blackout) */}
          <button
            type="button"
            aria-label="Floating shadow entity above Car 3 — click to disturb"
            onMouseEnter={() => {
              simAuxRef.current.targetJinnHover = 1;
              setHoverLabel({
                text: 'Shadow Entity — Click to disturb',
                leftPct: 50.5,
                topPct: 23.8,
              });
            }}
            onMouseLeave={() => {
              simAuxRef.current.targetJinnHover = 0;
              setHoverLabel(null);
            }}
            onClick={handleShadowJinnClick}
            className="absolute z-20 cursor-pointer focus-visible:ring-1 focus-visible:ring-sky-200/45 focus-visible:outline-none"
            style={{
              left: '41.0%',
              top: '25.5%',
              width: '20.5%',
              height: '19.5%',
            }}
          />

          {/* Minimalist Lore Whisper Tooltip beside Shadow Jinn */}
          {jinnWhisper && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute z-30 -translate-x-1/2 border border-sky-200/25 bg-[#06090f]/90 px-4 py-1.5 font-serif text-xs italic tracking-wide text-zinc-100 shadow-2xl"
              style={{ left: '51%', top: '20.0%' }}
            >
              &ldquo;{jinnWhisper}&rdquo;
            </div>
          )}

          {/* 5. Under-Train Creature Crimson Eyes Hotspot (Car 4 chassis — top priority hitbox) */}
          <button
            type="button"
            aria-label="Clawed creature beneath Car 4 — click to provoke"
            onMouseEnter={() => {
              simAuxRef.current.targetCreatureHover = 1;
              setHoverLabel({
                text: 'Something Under Car 04 — Click',
                leftPct: 64.6,
                topPct: 70.8,
              });
            }}
            onMouseLeave={() => {
              simAuxRef.current.targetCreatureHover = 0;
              setHoverLabel(null);
            }}
            onClick={handleCreatureEyesClick}
            className="absolute z-30 cursor-pointer focus-visible:ring-1 focus-visible:ring-rose-500/65 focus-visible:outline-none"
            style={{
              left: '58.5%',
              top: '72.0%',
              width: '12.5%',
              height: '11.5%',
            }}
          />

          {/* Subtle Diegetic Hover Prompt (floats cleanly above hovered hotspot, even with UI hidden) */}
          {hoverLabel && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute z-40 -translate-x-1/2 -translate-y-full border border-[#c8a35f]/40 bg-[#070b12]/90 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#f3e3c2] shadow-lg whitespace-nowrap"
              style={{
                left: `${hoverLabel.leftPct}%`,
                top: `${hoverLabel.topPct}%`,
              }}
            >
              {hoverLabel.text}
            </div>
          )}
        </div>
      </div>

      {/* ====================================================================
       * VIEWPORT-ANCHORED EDITORIAL PAUSE HUD (CLEANLY TOGGLED VIA [H] HIDE UI)
       * ==================================================================== */}

      {/* Top-Right [H] Show/Hide UI + Quick [ESC] Resume when UI is hidden */}
      <div className="absolute top-5 right-5 z-50 flex items-center gap-2">
        {uiHidden && (
          <button
            type="button"
            onClick={handleResumeClick}
            className="border border-[#dfb86d]/70 bg-[#171109]/88 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#fdf1d6] transition-colors hover:border-[#f3d48c] hover:bg-[#271d0f] cursor-pointer whitespace-nowrap"
          >
            [ESC] Resume
          </button>
        )}
        <button
          type="button"
          onClick={() => setUiHidden((prev) => !prev)}
          className="border border-[#c8a35f]/45 bg-[#090d14]/88 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-[#e5cfa3] transition-colors hover:border-[#e5c176] hover:text-[#fff3d6] cursor-pointer whitespace-nowrap"
        >
          {uiHidden ? '[H] Show UI' : '[H] Hide UI'}
        </button>
      </div>

      {/* Left-Side 5-Car Expedition Status Readout & Action Controls */}
      <div
        className={`pointer-events-none absolute inset-0 z-40 flex flex-col justify-between p-6 transition-opacity duration-200 sm:p-8 ${
          uiHidden ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {/* Top-Left 5-Car Expedition Status Panel */}
        <aside
          className={`w-full max-w-[21rem] border border-[#c8a35f]/32 bg-[#080c13]/84 p-5 shadow-2xl ${
            uiHidden ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#c8a35f]">
            <span>Nightline 05 · Paused</span>
            <span className="text-sky-200/80">{activeWeather.label}</span>
          </div>
          <h2 className="mt-1.5 font-serif text-lg font-normal tracking-wide text-[#f3e6cb]">
            5-Car Expedition Status
          </h2>
          <div className="mt-3 h-px w-full bg-[#c8a35f]/22" />

          {/* Interactive 5-Car Status List */}
          <div className="mt-3 flex flex-col gap-1">
            {(['car_01', 'car_02', 'car_03', 'car_04', 'car_05'] as CarNodeId[]).map(
              (cid) => {
                const spec = CAR_NODES[cid];
                const info = getCarExpeditionStatus(state, cid);
                const hotspot = TRAIN_CAR_HOTSPOTS.find((h) => h.id === cid);
                const lit = hotspot ? lightPowered[hotspot.lightIndex] : true;
                const selected = activeInspectCarId === cid;
                return (
                  <button
                    key={cid}
                    type="button"
                    onMouseEnter={() => setHoveredCarId(cid)}
                    onMouseLeave={() =>
                      setHoveredCarId((prev) => (prev === cid ? null : prev))
                    }
                    onClick={() => handleSelectCarFromPanel(cid)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#c8a35f]/14 text-[#f8ebd0]'
                        : 'text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2 font-mono text-[11px]">
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 ${
                          lit ? 'bg-amber-300' : 'bg-zinc-600'
                        }`}
                      />
                      <span className="truncate">
                        0{spec.index} · {spec.name.split('&')[0].trim()}
                      </span>
                    </span>
                    <span
                      className={`shrink-0 font-mono text-[10px] uppercase tracking-wider ${info.toneClass}`}
                    >
                      {info.statusLabel}
                    </span>
                  </button>
                );
              },
            )}
          </div>

          {/* Inspected Car Detail Readout */}
          <div className="mt-3.5 border-t border-white/10 pt-3">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-mono text-[11px] font-medium text-[#f2dfb7]">
                Car 0{inspectedSpec.index} · {inspectedSpec.name}
              </span>
              <span
                className={`shrink-0 font-mono text-[9px] uppercase tracking-wider ${
                  inspectedCarLit ? 'text-amber-300/90' : 'text-zinc-500'
                }`}
              >
                {inspectedCarLit ? 'Power On' : 'Blackout'}
              </span>
            </div>
            <p className="mt-1 font-mono text-[10px] leading-relaxed text-zinc-400">
              {inspectedStatus.statusLabel} · {inspectedStatus.detail}
            </p>
            <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.12em] text-zinc-500">
              Click cars, lantern, moon, or entities to interact
            </p>
          </div>
        </aside>

        {/* Bottom-Left Menu Controls */}
        <div
          className={`flex flex-wrap items-center gap-2.5 ${
            uiHidden ? 'pointer-events-none' : 'pointer-events-auto'
          }`}
        >
          <button
            type="button"
            onClick={handleResumeClick}
            className="border border-[#dfb86d] bg-[#1b140b]/94 px-6 py-2.5 font-mono text-xs uppercase tracking-[0.2em] text-[#fdf1d6] transition-colors hover:bg-[#2d2111] cursor-pointer whitespace-nowrap"
          >
            [Resume]
          </button>

          <button
            type="button"
            onClick={onOpenOptions}
            className="border border-zinc-600/80 bg-[#090d14]/90 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-zinc-200 transition-colors hover:border-[#c8a35f] hover:text-[#f8ebd0] cursor-pointer whitespace-nowrap"
          >
            [Options]
          </button>

          <button
            type="button"
            onClick={handleToggleConsistPower}
            className="border border-zinc-700/85 bg-[#090d14]/90 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-amber-200/90 transition-colors hover:border-amber-300/80 hover:text-amber-100 cursor-pointer whitespace-nowrap"
          >
            {allLightsOn ? 'Cut Power' : 'Restore Power'}
          </button>

          <button
            type="button"
            onClick={onOpenJournal}
            className="border border-zinc-700/85 bg-[#090d14]/90 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-zinc-300 transition-colors hover:border-[#c8a35f] hover:text-[#f8ebd0] cursor-pointer whitespace-nowrap"
          >
            Journal [J]
          </button>

          <button
            type="button"
            onClick={onSaveProgress}
            className="border border-zinc-700/85 bg-[#090d14]/90 px-4 py-2.5 font-mono text-xs uppercase tracking-[0.16em] text-emerald-200/90 transition-colors hover:border-emerald-400/70 hover:text-emerald-100 cursor-pointer whitespace-nowrap"
          >
            {lastSavedLabel ?? 'Save Progress'}
          </button>
        </div>
      </div>
    </div>
  );
}
