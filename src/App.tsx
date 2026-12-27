import { useEffect, useRef, useState } from 'react';
import {
  EyeOff,
  Flashlight,
  Gauge,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Settings,
  Volume2,
} from 'lucide-react';
import {
  CognitiveJournalOverlay,
  type JournalTab,
} from './components/CognitiveJournalOverlay';
import {
  FoundNoteModal,
  StationTelephoneModal,
} from './components/DiegeticOverlays';
import { ExpressTrainHomeScene } from './components/ExpressTrainHomeScene';
import { FinaleOverlay } from './components/FinaleOverlay';
import { LocomotiveConsoleOverlay } from './components/LocomotiveConsoleOverlay';
import { OrbitalChoiceRing } from './components/OrbitalChoiceRing';
import { PauseExpeditionOverlay } from './components/PauseExpeditionOverlay';
import { SettingsDrawer } from './components/SettingsDrawer';
import {
  requestAtmosphereDirective,
  type AtmosphereDirective,
} from './engine/AtmosphereClient';
import {
  createInitialCreatureState,
  type CreatureState,
} from './engine/CreatureAI';
import {
  CAR_NODES,
  ITEM_CATALOG,
  createInitialGameState,
  type CarNodeId,
  type GameState,
  type PlayerTelemetry,
  type ProjectedOrbitalOption,
  type StationCarId,
  type StationDoorEvent,
  type ValveId,
} from './engine/gameReducer';
import {
  clearNightlineProgress,
  loadNightlineProgress,
  loadPlayerPreferences,
  saveNightlineProgress,
  savePlayerPreferences,
  type NightlineSavePayload,
  type PlayerPreferences,
} from './engine/SaveSystem';
import {
  getLayer5TransitionController,
  type CabSimulationSnapshot,
} from './engine/TransitionController';
import {
  Train3DEngine,
  type PlayerSurvivalStatus,
  type VestibuleCutsceneId,
} from './engine/Train3DEngine';
import { Car3BoilerPrototype } from './car3-1bit/Car3BoilerPrototype';

const BOARD_TRAIN_CUTSCENE_SRC =
  '/assets/aistudio/gemini_generated_video_3c0289c0_bc56f015.mp4';

const VESTIBULE_CUTSCENE_SRC: Record<VestibuleCutsceneId, string> = {
  car1_to_car2: '/assets/aistudio/gemini_generated_video_b2c649f5_7ab802e6.mp4',
  car2_to_car3: '/assets/aistudio/gemini_generated_video_1132d726_1f56c837.mp4',
  car3_to_car4: '/assets/aistudio/gemini_generated_video_c3d8b2cd_8783f79a.mp4',
  car4_to_car5:
    '/assets/aistudio/grok-video-ea570f16-ab14-43e1-8b86-63fa4bef7896_89961513.mp4',
  car4_sleeper_lunge:
    '/assets/aistudio/gemini_generated_video_cfe529e0_d49134f5.mp4',
};

/** Immediately flushes the HTML5 media decoder & VRAM buffer so finished videos never slow down Three.js gameplay. */
function releaseVideoMemory(vid: HTMLVideoElement | null): void {
  if (!vid) return;
  vid.pause();
  vid.muted = true;
  vid.volume = 0;
  vid.removeAttribute('src');
  while (vid.firstChild) {
    vid.removeChild(vid.firstChild);
  }
  vid.load();
}

const INITIAL_TELEMETRY: PlayerTelemetry = {
  x: -11.0,
  y: 1.65,
  z: 0.0,
  cameraHeight: 1.65,
  yawDeg: 90,
  speed: 0,
  lane: 'vestibule',
  activeZoneLabel: 'Rear Entry Vestibule',
  isTransitioning: false,
  lodStats: {
    tierLabel: 'Hero 4K · Mid 2K · Bg 1K (Culled)',
    heroCount: 0,
    midCount: 0,
    bgCount: 0,
  },
  nearPrompt: null,
};

const INITIAL_PLAYER_STATUS: PlayerSurvivalStatus = {
  composure: 100,
  isHidden: false,
  flashlightOn: false,
  hasFlashlight: false,
  decoysRemaining: 3,
  isDowned: false,
};

export function App() {
  const [mode, setMode] = useState<'car3_1bit' | 'consist_3d'>('consist_3d');
  const [entryStage, setEntryStage] = useState<
    'intro' | 'home' | 'boarding' | 'playing'
  >('intro');
  const [introFading, setIntroFading] = useState(false);
  const [videoMutedFallback, setVideoMutedFallback] = useState(false);
  const [videoBlockedFallback, setVideoBlockedFallback] = useState(false);
  const [boardingMutedFallback, setBoardingMutedFallback] = useState(false);
  const [boardingBlockedFallback, setBoardingBlockedFallback] = useState(false);
  const [homeWhisper, setHomeWhisper] = useState<string | null>(null);
  const [resumeOnBoard, setResumeOnBoard] = useState(false);
  const [homeLoopVideoReady, setHomeLoopVideoReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const boardingVideoRef = useRef<HTMLVideoElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const existingSave = loadNightlineProgress();

  // Auto-detect optional /home-loop.mp4 (verifying video/* MIME type so SPA index.html fallback is ignored)
  useEffect(() => {
    let cancelled = false;
    fetch('/home-loop.mp4', { method: 'HEAD' })
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (!cancelled && res.ok && ct.toLowerCase().startsWith('video/')) {
          setHomeLoopVideoReady(true);
        }
      })
      .catch(() => {
        // Optional looping video not present; use live photorealistic shader scene
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const triggerIntroFadeOut = () => {
    if (introFading || entryStage !== 'intro') return;
    setIntroFading(true);
    if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
    fadeTimerRef.current = window.setTimeout(() => {
      releaseVideoMemory(videoRef.current);
      setEntryStage('home');
      setIntroFading(false);
    }, 800);
  };

  const completeBoardingCutscene = () => {
    releaseVideoMemory(boardingVideoRef.current);
    setBoardingMutedFallback(false);
    setBoardingBlockedFallback(false);
    setEntryStage('playing');
  };

  useEffect(() => {
    return () => {
      if (fadeTimerRef.current !== null) window.clearTimeout(fadeTimerRef.current);
    };
  }, []);

  // Attempt unmuted autoplay first; gracefully fall back to muted autoplay (+ Unmute button) or click-to-play
  useEffect(() => {
    if (entryStage !== 'intro') return;
    const vid = videoRef.current;
    if (!vid) return;

    let cancelled = false;
    const tryPlay = async () => {
      try {
        vid.muted = false;
        await vid.play();
      } catch {
        if (cancelled) return;
        try {
          vid.muted = true;
          setVideoMutedFallback(true);
          await vid.play();
        } catch {
          if (!cancelled) setVideoBlockedFallback(true);
        }
      }
    };
    void tryPlay();

    return () => {
      cancelled = true;
    };
  }, [entryStage]);

  // Play Board Train wake-up cutscene once when Board Train is clicked, then start Car 1 immediately on ended
  useEffect(() => {
    if (entryStage !== 'boarding') return;
    const vid = boardingVideoRef.current;
    if (!vid) return;

    let cancelled = false;
    const startBoarding = async () => {
      try {
        vid.currentTime = 0;
        vid.volume = 1;
        vid.muted = false;
        await vid.play();
      } catch {
        if (cancelled) return;
        try {
          vid.muted = true;
          setBoardingMutedFallback(true);
          await vid.play();
        } catch {
          if (!cancelled) setBoardingBlockedFallback(true);
        }
      }
    };
    void startBoarding();

    return () => {
      cancelled = true;
      releaseVideoMemory(vid);
    };
  }, [entryStage]);

  useEffect(() => {
    if (!homeWhisper) return;
    const id = window.setTimeout(() => setHomeWhisper(null), 5000);
    return () => window.clearTimeout(id);
  }, [homeWhisper]);

  if (mode === 'car3_1bit') {
    return <Car3BoilerPrototype onSwitchTo3D={() => setMode('consist_3d')} />;
  }

  if (entryStage === 'boarding') {
    return (
      <div
        className="fixed inset-0 z-[100] flex h-screen w-screen items-center justify-center overflow-hidden bg-black select-none"
        aria-label="Boarding Nightline 05 Cutscene"
      >
        <video
          ref={boardingVideoRef}
          src={BOARD_TRAIN_CUTSCENE_SRC}
          autoPlay
          playsInline
          preload="auto"
          onEnded={completeBoardingCutscene}
          onError={completeBoardingCutscene}
          className="block h-full w-full bg-black object-cover"
        />

        {boardingBlockedFallback && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/70">
            <button
              type="button"
              onClick={() => {
                const v = boardingVideoRef.current;
                if (!v) return;
                v.muted = false;
                setBoardingMutedFallback(false);
                setBoardingBlockedFallback(false);
                void v.play().catch(() => completeBoardingCutscene());
              }}
              className="border border-[#d8b46d]/80 bg-[#140e08]/92 px-7 py-3 font-mono text-xs uppercase tracking-[0.24em] text-[#f5e6c8] hover:bg-[#251a0f] cursor-pointer whitespace-nowrap"
            >
              Play Sequence
            </button>
          </div>
        )}

        {boardingMutedFallback && !boardingBlockedFallback && (
          <button
            type="button"
            onClick={() => {
              if (boardingVideoRef.current) {
                boardingVideoRef.current.muted = false;
                setBoardingMutedFallback(false);
              }
            }}
            className="absolute bottom-6 left-6 flex items-center gap-2 border border-white/25 bg-black/65 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-200 hover:border-amber-300/75 hover:text-amber-100 cursor-pointer whitespace-nowrap"
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>Unmute</span>
          </button>
        )}

        <button
          type="button"
          onClick={completeBoardingCutscene}
          className="absolute bottom-6 right-6 border border-white/25 bg-black/65 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-200 transition-colors hover:border-amber-300/75 hover:text-amber-100 cursor-pointer whitespace-nowrap"
        >
          Skip
        </button>
      </div>
    );
  }

  if (entryStage !== 'playing') {
    const showHomeUI = entryStage === 'home' || introFading;
    return (
      <div className="relative h-screen w-screen overflow-hidden bg-[#0b0907] select-none">
        {/* Stage 2 Live Photorealistic Home Screen (or seamless /home-loop.mp4 if provided), preloaded behind Stage 1 video */}
        <div className="absolute inset-0 z-0">
          {homeLoopVideoReady ? (
            <video
              src="/home-loop.mp4"
              autoPlay
              loop
              muted
              playsInline
              preload="auto"
              onError={() => setHomeLoopVideoReady(false)}
              className="h-full w-full object-cover"
            />
          ) : (
            <ExpressTrainHomeScene
              interactive={entryStage === 'home'}
              onPassengerWhisper={(line) => setHomeWhisper(line)}
            />
          )}
        </div>

        {/* Home Screen Editorial Title & Board Train CTA (cross-fades in cleanly over live 3D scene) */}
        <div
          className={`pointer-events-none absolute inset-0 z-10 flex flex-col justify-between transition-opacity duration-700 ${
            showHomeUI ? 'opacity-100' : 'opacity-0'
          }`}
        >
          {/* Subtle top & bottom gradient scrims for crisp readability without obstructing the 3D scene */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-44"
            style={{
              background:
                'linear-gradient(to bottom, rgba(7, 5, 4, 0.72) 0%, rgba(7, 5, 4, 0.28) 55%, rgba(7, 5, 4, 0) 100%)',
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-48"
            style={{
              background:
                'linear-gradient(to top, rgba(7, 5, 4, 0.8) 0%, rgba(7, 5, 4, 0.34) 55%, rgba(7, 5, 4, 0) 100%)',
            }}
          />

          <header className="relative flex flex-col items-center pt-10 text-center">
            <h1 className="font-serif text-4xl font-normal tracking-[0.28em] text-[#f3e5c8] sm:text-5xl">
              EXPRESS TRAIN
            </h1>
            <div className="mt-3 h-px w-28 bg-[#c8a35f]/65" />
            <p className="mt-2.5 font-mono text-[11px] uppercase tracking-[0.26em] text-[#d6be92]/85">
              Nightline 05 · Departing After Midnight
            </p>
          </header>

          <div className="relative flex flex-col items-center gap-3 pb-11">
            {homeWhisper && (
              <p className="max-w-md border border-[#c8a35f]/35 bg-[#0c0907]/85 px-4 py-2 text-center font-serif text-xs italic text-[#efe3cb]">
                {homeWhisper}
              </p>
            )}

            <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setResumeOnBoard(false);
                  setEntryStage('boarding');
                }}
                className="border border-[#d8b46d] bg-[#1b130b]/92 px-8 py-3 font-mono text-xs uppercase tracking-[0.24em] text-[#f8ebd0] transition-colors hover:bg-[#2c1f11] cursor-pointer whitespace-nowrap"
              >
                Board Train
              </button>

              {existingSave && (
                <button
                  type="button"
                  onClick={() => {
                    setResumeOnBoard(true);
                    setEntryStage('playing');
                  }}
                  className="border border-[#b99658]/55 bg-[#110d09]/88 px-5 py-3 font-mono text-[11px] uppercase tracking-[0.18em] text-[#e0caa2] transition-colors hover:border-[#d8b46d] hover:text-[#f8ebd0] cursor-pointer whitespace-nowrap"
                >
                  Continue · Car 0{CAR_NODES[existingSave.player.carId].index}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Stage 1 Full-Screen Intro Video with smooth 800ms cross-fade out */}
        {entryStage === 'intro' && (
          <div
            className={`absolute inset-0 z-20 bg-black transition-opacity duration-[800ms] ease-out ${
              introFading ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              preload="auto"
              onEnded={triggerIntroFadeOut}
              onError={triggerIntroFadeOut}
              className="h-full w-full object-cover"
            >
              <source src="/intro.mp4" type="video/mp4" />
              <source
                src="/assets/aistudio/56987331-C1F4-4034-BA42-5A9E8C403B77_D043690C-0CD6-4C20-942D-2340D3A76FD1_821904fe.mp4"
                type="video/mp4"
              />
            </video>

            {/* Autoplay blocked fallback (if browser refuses even muted autoplay) */}
            {videoBlockedFallback && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/65">
                <button
                  type="button"
                  onClick={() => {
                    const v = videoRef.current;
                    if (!v) return;
                    v.muted = false;
                    setVideoMutedFallback(false);
                    setVideoBlockedFallback(false);
                    void v.play().catch(() => triggerIntroFadeOut());
                  }}
                  className="border border-[#d8b46d]/80 bg-[#140e08]/92 px-7 py-3 font-mono text-xs uppercase tracking-[0.24em] text-[#f5e6c8] hover:bg-[#251a0f] cursor-pointer whitespace-nowrap"
                >
                  Play Intro
                </button>
              </div>
            )}

            {/* Bottom-left Unmute button only when browser required muted autoplay */}
            {videoMutedFallback && !videoBlockedFallback && (
              <button
                type="button"
                onClick={() => {
                  if (videoRef.current) {
                    videoRef.current.muted = false;
                    setVideoMutedFallback(false);
                  }
                }}
                className="absolute bottom-6 left-6 flex items-center gap-2 border border-white/25 bg-black/65 px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-zinc-200 hover:border-amber-300/75 hover:text-amber-100 cursor-pointer whitespace-nowrap"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Unmute</span>
              </button>
            )}

            {/* Minimal Bottom-Right Skip Intro button */}
            <button
              type="button"
              onClick={triggerIntroFadeOut}
              className="absolute bottom-6 right-6 border border-white/25 bg-black/65 px-4 py-2 font-mono text-[11px] uppercase tracking-[0.2em] text-zinc-200 transition-colors hover:border-amber-300/75 hover:text-amber-100 cursor-pointer whitespace-nowrap"
            >
              Skip Intro
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <Train3DConsistView
      autoRestoreSaved={resumeOnBoard}
      onSwitchToCar3={() => setMode('car3_1bit')}
    />
  );
}

function Train3DConsistView({
  autoRestoreSaved,
  onSwitchToCar3,
}: {
  autoRestoreSaved: boolean;
  onSwitchToCar3: () => void;
}) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Train3DEngine | null>(null);
  const atmosphereSeqRef = useRef(0);
  const prefsRef = useRef<PlayerPreferences>(loadPlayerPreferences());

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState('car_01'),
  );
  const [telemetry, setTelemetry] = useState<PlayerTelemetry>(INITIAL_TELEMETRY);
  const [creature, setCreature] = useState<CreatureState>(() =>
    createInitialCreatureState('car_01'),
  );
  const [playerStatus, setPlayerStatus] = useState<PlayerSurvivalStatus>(
    INITIAL_PLAYER_STATUS,
  );
  const [preferences, setPreferences] = useState<PlayerPreferences>(
    () => prefsRef.current,
  );
  const [projectedOptions, setProjectedOptions] = useState<
    ProjectedOrbitalOption[]
  >([]);
  const [cabSnapshot, setCabSnapshot] = useState<CabSimulationSnapshot>(() =>
    getLayer5TransitionController().getSnapshot(),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [journalOpen, setJournalOpen] = useState(false);
  const [journalTab, setJournalTab] = useState<JournalTab>('records');
  const [cabConsoleOpen, setCabConsoleOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [lastStationHook, setLastStationHook] = useState<StationDoorEvent | null>(
    null,
  );
  const [savedPayload, setSavedPayload] = useState<NightlineSavePayload | null>(
    () => loadNightlineProgress(),
  );
  const [resumeBannerDismissed, setResumeBannerDismissed] = useState(false);
  const [lastSavedLabel, setLastSavedLabel] = useState<string | null>(null);
  const [activeDirective, setActiveDirective] =
    useState<AtmosphereDirective | null>(null);
  const [audioCaption, setAudioCaption] = useState<string | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);
  const [telephoneModal, setTelephoneModal] = useState<{
    open: boolean;
    carId: StationCarId;
    ringing: boolean;
  }>({ open: false, carId: 'car_03', ringing: false });
  const [activeVestibuleCutscene, setActiveVestibuleCutscene] =
    useState<VestibuleCutsceneId | null>(null);
  const [cutsceneNeedsManualPlay, setCutsceneNeedsManualPlay] = useState(false);
  const activeVestibuleCutsceneRef = useRef<VestibuleCutsceneId | null>(null);
  const vestibuleVideoRef = useRef<HTMLVideoElement | null>(null);

  const devModeDefault =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('dev') === '1';

  const stopVestibuleVideoAudio = () => {
    releaseVideoMemory(vestibuleVideoRef.current);
  };

  const handleVestibuleCutsceneEnded = () => {
    if (!activeVestibuleCutsceneRef.current) return;
    activeVestibuleCutsceneRef.current = null;
    // Immediately stop/mute audio and flush video decoder memory so the hard cut stays crisp and WebGL stays fast
    stopVestibuleVideoAudio();
    // Strictly execute scene swap (unmount previous car, mount preloaded next car) on video ended
    engineRef.current?.completeVestibuleCutsceneSwap();
    setActiveVestibuleCutscene(null);
    setCutsceneNeedsManualPlay(false);
  };

  useEffect(() => {
    if (!activeVestibuleCutscene) return;
    const vid = vestibuleVideoRef.current;
    if (!vid) return;

    let cancelled = false;
    const startPlayback = async () => {
      try {
        vid.currentTime = 0;
        vid.volume = 1;
        vid.muted = false;
        await vid.play();
      } catch {
        if (cancelled) return;
        try {
          vid.muted = true;
          await vid.play();
        } catch {
          if (!cancelled) setCutsceneNeedsManualPlay(true);
        }
      }
    };
    void startPlayback();

    return () => {
      cancelled = true;
      releaseVideoMemory(vid);
    };
  }, [activeVestibuleCutscene]);

  useEffect(() => {
    prefsRef.current = preferences;
    savePlayerPreferences(preferences);
    engineRef.current?.applyPreferences(preferences);
  }, [preferences]);

  useEffect(() => {
    if (!activeDirective) return;
    const id = window.setTimeout(() => setActiveDirective(null), 7500);
    return () => window.clearTimeout(id);
  }, [activeDirective]);

  useEffect(() => {
    if (!audioCaption) return;
    const id = window.setTimeout(() => setAudioCaption(null), 4200);
    return () => window.clearTimeout(id);
  }, [audioCaption]);

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    let cancelled = false;
    const engine = new Train3DEngine(
      container,
      {
        onStateChange: (next) => setGameState(next),
        onTelemetry: (next) => setTelemetry(next),
        onOrbitalUpdate: (opts) => setProjectedOptions(opts),
        onPointerLockChange: (locked) => setIsPointerLocked(locked),
        onAudioChange: (muted) => setIsMuted(muted),
        onStationDoorOpen: (evt) => setLastStationHook(evt),
        onCreatureUpdate: (nextCreature) => setCreature(nextCreature),
        onPlayerStatusUpdate: (nextStatus) => setPlayerStatus(nextStatus),
        onAudioCaption: (caption) => {
          if (prefsRef.current.audioCaptions) {
            setAudioCaption(caption);
          }
        },
        onAtmosphereRequest: (ctx) => {
          const seq = atmosphereSeqRef.current++;
          void requestAtmosphereDirective(
            {
              ...ctx,
              allowRemoteAI: prefsRef.current.aiDirectorEnabled,
            },
            seq,
          ).then((directive) => {
            if (cancelled) return;
            setActiveDirective(directive);
            if (directive.flickerBurst) {
              engineRef.current?.triggerFlickerBurst(1.9);
            }
          });
        },
        onCabUpdate: (snap) => {
          setCabSnapshot(snap);
          if (snap.transitionVisualStage === 'CAR3_SLIDE_OPEN') {
            setCabConsoleOpen(false);
          }
        },
        onOpenSurvivalJournal: () => {
          setJournalTab('survival');
          setJournalOpen(true);
        },
        onOpenCabConsole: () => {
          setCabConsoleOpen(true);
        },
        onOpenNote: (noteId) => {
          setActiveNoteId(noteId);
        },
        onOpenTelephone: (carId, ringing) => {
          setTelephoneModal({ open: true, carId, ringing });
        },
        onVestibuleCutsceneStart: (cutsceneId) => {
          setSettingsOpen(false);
          setJournalOpen(false);
          setActiveNoteId(null);
          setCutsceneNeedsManualPlay(false);
          activeVestibuleCutsceneRef.current = cutsceneId;
          setActiveVestibuleCutscene(cutsceneId);
        },
      },
      'car_01',
    );
    engine.applyPreferences(prefsRef.current);
    engineRef.current = engine;

    if (autoRestoreSaved) {
      const latest = loadNightlineProgress();
      if (latest) {
        engine.restoreSavePayload(latest);
        setResumeBannerDismissed(true);
      }
    }

    return () => {
      cancelled = true;
      engine.dispose();
      engineRef.current = null;
    };
  }, [autoRestoreSaved]);

  const keyContextRef = useRef({
    paused: false,
    anyModalOpen: false,
    orbitalOpen: false,
    isDowned: false,
    finaleVisible: false,
  });
  keyContextRef.current = {
    paused: gameState.paused,
    anyModalOpen:
      Boolean(activeNoteId) ||
      telephoneModal.open ||
      cabConsoleOpen ||
      journalOpen ||
      settingsOpen,
    orbitalOpen: Boolean(gameState.activeDecisionId),
    isDowned: playerStatus.isDowned,
    finaleVisible: Boolean(
      gameState.finaleEnding && gameState.flags.finaleOverlayVisible,
    ),
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (activeVestibuleCutsceneRef.current) return;

      if (e.code === 'KeyJ') {
        setJournalOpen((prev) => !prev);
      } else if (e.code === 'KeyT') {
        setSettingsOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        const ctx = keyContextRef.current;
        if (ctx.anyModalOpen) {
          setActiveNoteId(null);
          setTelephoneModal((prev) => ({ ...prev, open: false }));
          setCabConsoleOpen(false);
          setJournalOpen(false);
          setSettingsOpen(false);
        } else if (
          !ctx.paused &&
          !ctx.orbitalOpen &&
          !ctx.isDowned &&
          !ctx.finaleVisible
        ) {
          engineRef.current?.togglePause();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Automatically close the cab console overlay if the player leaves Car 5
  useEffect(() => {
    if (gameState.currentNodeId !== 'car_05' && cabConsoleOpen) {
      setCabConsoleOpen(false);
    }
  }, [gameState.currentNodeId, cabConsoleOpen]);

  const handleUpdatePreferences = (patch: Partial<PlayerPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveProgress = () => {
    const eng = engineRef.current;
    if (!eng) return;
    const payload = eng.exportSavePayload();
    if (saveNightlineProgress(payload)) {
      setSavedPayload(payload);
      setResumeBannerDismissed(true);
      setLastSavedLabel('Saved');
      window.setTimeout(() => setLastSavedLabel(null), 2500);
    }
  };

  const handleRestoreProgress = () => {
    const latest = loadNightlineProgress() ?? savedPayload;
    if (!latest || !engineRef.current) return;
    engineRef.current.restoreSavePayload(latest);
    setResumeBannerDismissed(true);
    setSettingsOpen(false);
  };

  const handleRestartJourney = () => {
    clearNightlineProgress();
    setSavedPayload(null);
    setResumeBannerDismissed(true);
    setCabConsoleOpen(false);
    setSettingsOpen(false);
    engineRef.current?.resetNewJourney();
  };

  const handleTogglePause = () => {
    engineRef.current?.togglePause();
  };

  const handleJumpCar = (carId: CarNodeId) => {
    if (carId === 'car_05') {
      engineRef.current?.jumpToCar5Cab();
    } else {
      engineRef.current?.dispatch({ type: 'JUMP_CAR', targetNodeId: carId });
    }
  };

  const handleSeamlessTransition = (fromCar: CarNodeId, toCar: CarNodeId) => {
    engineRef.current?.triggerSeamlessTransition(fromCar, toCar, true);
  };

  const handleTeleportCar3Lane = (lane: 'catwalk' | 'crawlspace' | 'crossover') => {
    engineRef.current?.teleportCar3Lane(lane);
  };

  const handleTeleportCar4Spot = (spot: 'corridor' | 'behind_bar' | 'under_berth') => {
    engineRef.current?.teleportCar4Spot(spot);
  };

  const handleOpenStationLayer = (carId: StationCarId, autoOpen: boolean) => {
    engineRef.current?.teleportToStationDoor(carId, autoOpen);
    setSettingsOpen(false);
  };

  const handleToggleStationDoor = () => {
    engineRef.current?.dispatch({ type: 'TRIGGER_STATION_DOOR' });
  };

  const handleToggleValve = (valveId: ValveId) => {
    engineRef.current?.dispatch({ type: 'TOGGLE_VALVE', valveId });
  };

  const handleOpenCar5Desk = (grantCharge: boolean) => {
    if (grantCharge) {
      const keys = Object.keys(ITEM_CATALOG);
      let acc = 0;
      for (const id of keys) {
        engineRef.current?.dispatch({ type: 'COLLECT_ITEM', itemId: id });
        acc += ITEM_CATALOG[id].weight;
        if (acc >= 60) break;
      }
    }
    engineRef.current?.jumpToCar5Cab();
    setCabConsoleOpen(true);
    setSettingsOpen(false);
  };

  const handleTriggerFinaleOverride = () => {
    if (gameState.currentNodeId !== 'car_05') {
      engineRef.current?.jumpToCar5Cab();
    }
    engineRef.current?.dispatch({
      type: 'ACTIVATE_FINALE_CONSOLE',
      forceOverride: true,
    });
    setSettingsOpen(false);
  };

  const handleSetProximity = (value: number) => {
    engineRef.current?.dispatch({ type: 'SET_ENTITY_PROXIMITY', value });
  };

  const handleClearProximityOverride = () => {
    engineRef.current?.clearProximityOverride();
  };

  const handleSelectOrbital = (decisionId: string, optionId: string) => {
    engineRef.current?.dispatch({
      type: 'SELECT_ORBITAL_OPTION',
      decisionId,
      optionId,
    });
  };

  const handleDismissOrbital = () => {
    engineRef.current?.dispatch({ type: 'DISMISS_DECISION' });
  };

  const finaleVisible = Boolean(
    gameState.finaleEnding && gameState.flags.finaleOverlayVisible,
  );
  const inCar5 = gameState.currentNodeId === 'car_05';
  const stage = cabSnapshot.transitionVisualStage;
  const activeCarSpec = CAR_NODES[gameState.currentNodeId];
  const hurtVignetteOpacity =
    playerStatus.composure < 85
      ? Math.min(0.65, ((85 - playerStatus.composure) / 85) * 0.65)
      : 0;

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0a0d12] select-none">
      {/* Unobstructed Full-Viewport 3D Wide-Body Train Canvas */}
      <div
        ref={viewportRef}
        className="h-full w-full cursor-grab active:cursor-grabbing"
      />

      {/* Low-Composure Edge Vignette (pure CSS gradient, no blur/backdrop-filter) */}
      {hurtVignetteOpacity > 0.02 && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-300"
          style={{
            opacity: hurtVignetteOpacity,
            background:
              'radial-gradient(circle at center, transparent 48%, rgba(127, 29, 29, 0.72) 100%)',
          }}
        />
      )}

      {/* One-Shot Car 3 Transition Visual Cue */}
      {stage !== 'NONE' && (
        <div
          aria-hidden="true"
          className={`pointer-events-none fixed inset-0 z-50 transition-opacity duration-300 ${
            stage === 'HISS_FADE'
              ? 'bg-[#070a0f]/75 opacity-100'
              : stage === 'FLUORESCENT_FLICKER'
                ? 'bg-[#d9ecff]/25 opacity-90'
                : 'bg-[#05070a]/55 opacity-80'
          }`}
        />
      )}

      {/* Minimal Center Aim Dot for Raycast Precision */}
      {!journalOpen &&
        !gameState.paused &&
        !finaleVisible &&
        !cabConsoleOpen &&
        !playerStatus.isDowned && (
          <div
            aria-hidden="true"
            className="pointer-events-none fixed left-1/2 top-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 border border-white/75 bg-transparent"
          />
        )}

      {/* Subtle Diegetic Top-Left Survival Context (No telemetry clutter) */}
      <div className="pointer-events-none fixed top-4 left-4 z-20 flex flex-col gap-1.5">
        <div className="flex items-center gap-2.5 border border-zinc-800/90 bg-[#0b0e14]/90 px-3 py-1.5 font-mono text-[11px] text-zinc-200">
          <span className="text-amber-300">CAR 0{activeCarSpec.index}</span>
          <span className="text-zinc-500">·</span>
          <span className="text-zinc-300">{activeCarSpec.name}</span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10px]">
          {playerStatus.isHidden && (
            <div className="flex items-center gap-1 border border-emerald-400/50 bg-[#081410]/92 px-2 py-0.5 text-emerald-200">
              <EyeOff className="h-3 w-3" />
              <span>HIDDEN</span>
            </div>
          )}
          {playerStatus.hasFlashlight && (
            <div
              className={`flex items-center gap-1 border px-2 py-0.5 ${
                playerStatus.flashlightOn
                  ? 'border-amber-300/60 bg-[#1a150a]/92 text-amber-200'
                  : 'border-zinc-800 bg-[#0b0e14]/88 text-zinc-400'
              }`}
            >
              <Flashlight className="h-3 w-3" />
              <span>{playerStatus.flashlightOn ? 'ON [F]' : 'OFF [F]'}</span>
            </div>
          )}
          {playerStatus.decoysRemaining > 0 && (
            <div className="border border-zinc-800 bg-[#0b0e14]/88 px-2 py-0.5 text-zinc-300">
              DECOY ×{playerStatus.decoysRemaining} [G]
            </div>
          )}
          {playerStatus.composure < 95 && (
            <div className="border border-rose-500/50 bg-[#180c0e]/92 px-2 py-0.5 text-rose-200">
              COMPOSURE {playerStatus.composure}%
            </div>
          )}
        </div>
      </div>

      {/* Returning Player Save-Restore Banner */}
      {savedPayload && !resumeBannerDismissed && !gameState.paused && (
        <div className="fixed top-20 left-4 z-30 flex items-center gap-3 border border-amber-300/45 bg-[#0c1017]/95 px-3.5 py-2 font-mono text-[11px] text-zinc-200 shadow-lg">
          <span>
            Saved journey in Car 0{CAR_NODES[savedPayload.player.carId].index}
          </span>
          <button
            type="button"
            onClick={handleRestoreProgress}
            className="flex items-center gap-1 border border-amber-300/70 bg-amber-500/15 px-2.5 py-1 text-amber-100 hover:bg-amber-500/25 cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Continue</span>
          </button>
          <button
            type="button"
            onClick={() => setResumeBannerDismissed(true)}
            className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Atmospheric PA Intercom / Psychological Directive Banner */}
      {activeDirective && !journalOpen && !finaleVisible && !cabConsoleOpen && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none fixed top-16 left-1/2 z-20 w-[min(92vw,34rem)] -translate-x-1/2 border border-zinc-700/80 bg-[#090c11]/94 px-4 py-2.5 shadow-xl"
        >
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wider text-amber-300/90">
            <Radio className="h-3 w-3" />
            <span>{activeDirective.speaker}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-zinc-200">
            {activeDirective.line}
          </p>
        </div>
      )}

      {/* MINIMALIST MICRO-HUD: top-right Car 5 Console toggle, Car 3 1-Bit switch, Play/Pause & Settings icon */}
      {!gameState.paused && (
        <div className="fixed top-4 right-4 z-30 flex items-center gap-2">
        {inCar5 && (
          <button
            type="button"
            onClick={() => setCabConsoleOpen((prev) => !prev)}
            className={`flex h-9 items-center gap-1.5 border px-2.5 font-mono text-[11px] uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap ${
              cabConsoleOpen
                ? 'border-[#dfb86d] bg-[#3b2c12] text-[#fff0ca]'
                : 'border-[#7c6133] bg-[#0c1017]/92 text-[#dfb86d] hover:border-[#dfb86d] hover:text-[#fff0ca]'
            }`}
          >
            <Gauge className="h-3.5 w-3.5" />
            Cab Console
          </button>
        )}

        <button
          type="button"
          onClick={onSwitchToCar3}
          className="flex h-9 items-center justify-center border border-zinc-700/85 bg-[#0c1017]/92 px-2.5 font-mono text-[11px] uppercase tracking-wide text-zinc-200 hover:border-amber-300/75 hover:text-amber-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          Car 3 · 1-Bit
        </button>

        <button
          type="button"
          onClick={handleTogglePause}
          aria-label={gameState.paused ? 'Resume simulation' : 'Pause simulation'}
          title={gameState.paused ? 'Resume [P / ESC]' : 'Pause [P / ESC]'}
          className="flex h-9 w-9 items-center justify-center border border-zinc-700/85 bg-[#0c1017]/92 text-zinc-200 hover:border-amber-300/75 hover:text-amber-200 transition-colors cursor-pointer"
        >
          {gameState.paused ? (
            <Play className="h-4 w-4" />
          ) : (
            <Pause className="h-4 w-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setSettingsOpen((prev) => !prev)}
          aria-label="Toggle menu and settings"
          title="Menu & Settings [T]"
          className={`flex h-9 w-9 items-center justify-center border transition-colors cursor-pointer ${
            settingsOpen
              ? 'border-amber-300 bg-amber-500/20 text-amber-200'
              : 'border-zinc-700/85 bg-[#0c1017]/92 text-zinc-200 hover:border-amber-300/75 hover:text-amber-200'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>
      )}

      {/* Accessibility Audio Cue Caption Strip */}
      {preferences.audioCaptions &&
        audioCaption &&
        !gameState.paused &&
        !journalOpen &&
        !finaleVisible && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed bottom-22 left-1/2 z-20 -translate-x-1/2 border border-zinc-700/80 bg-[#080b10]/92 px-3.5 py-1 font-mono text-[11px] text-zinc-200"
          >
            {audioCaption}
          </div>
        )}

      {/* Contextual Diegetic Target Prompt */}
      {telemetry.nearPrompt &&
        !activeVestibuleCutscene &&
        !gameState.paused &&
        !gameState.activeDecisionId &&
        !journalOpen &&
        !cabConsoleOpen &&
        !finaleVisible && (
          <div
            className={`pointer-events-none fixed bottom-7 left-1/2 z-20 -translate-x-1/2 px-4 py-2 text-center ${
              preferences.highContrastPrompts
                ? 'border-2 border-amber-200 bg-black text-white'
                : 'border border-amber-200/40 bg-[#0b0e14]/92'
            }`}
          >
            <div className="text-xs font-medium text-zinc-100">
              {telemetry.nearPrompt.label}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-amber-200/90">
              {telemetry.nearPrompt.actionHint}
            </div>
          </div>
        )}

      {/* Overwhelmed / Fair Recovery Overlay (when composure hits 0 from creature strikes) */}
      {playerStatus.isDowned && !finaleVisible && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#090507]/85">
          <div className="flex max-w-md flex-col items-center gap-3 border border-rose-500/50 bg-[#120b0e] px-8 py-7 text-center shadow-2xl">
            <div className="font-mono text-xs uppercase tracking-widest text-rose-300">
              Composure Broken
            </div>
            <p className="text-xs leading-relaxed text-zinc-300">
              The Conductor&apos;s shadow forced you back into the dark. Use crouch
              cover [C], closed sleeper cabins, vented steam, or brass decoy tokens
              [G] to break pursuit.
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => engineRef.current?.recoverFromDowned()}
                className="border border-amber-300/80 bg-amber-500/15 px-4 py-1.5 font-mono text-xs text-amber-100 hover:bg-amber-500/25 cursor-pointer"
              >
                Recover & Continue
              </button>
              {savedPayload && (
                <button
                  type="button"
                  onClick={handleRestoreProgress}
                  className="border border-sky-400/60 bg-sky-500/12 px-4 py-1.5 font-mono text-xs text-sky-200 hover:bg-sky-500/20 cursor-pointer"
                >
                  Restore Save
                </button>
              )}
              <button
                type="button"
                onClick={handleRestartJourney}
                className="border border-zinc-700 bg-zinc-900 px-4 py-1.5 font-mono text-xs text-zinc-200 hover:border-zinc-500 cursor-pointer"
              >
                Restart Car 01
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Live Interactive 5-Car Horror Pause Screen */}
      {gameState.paused &&
        !playerStatus.isDowned &&
        !finaleVisible &&
        !activeVestibuleCutscene && (
          <PauseExpeditionOverlay
            state={gameState}
            lastSavedLabel={lastSavedLabel}
            subModalOpen={
              settingsOpen ||
              journalOpen ||
              Boolean(activeNoteId) ||
              telephoneModal.open ||
              cabConsoleOpen
            }
            onResume={handleTogglePause}
            onOpenOptions={() => setSettingsOpen(true)}
            onOpenJournal={() => setJournalOpen(true)}
            onSaveProgress={handleSaveProgress}
          />
        )}

      {/* Photorealistic Tactile Car 5 Locomotive Instrument Console */}
      <LocomotiveConsoleOverlay
        open={cabConsoleOpen && inCar5 && !finaleVisible}
        snapshot={cabSnapshot}
        controller={getLayer5TransitionController()}
        inventoryCount={gameState.inventory.length}
        onClose={() => setCabConsoleOpen(false)}
      />

      {/* 360° Orbital Decision Ring */}
      <OrbitalChoiceRing
        decisionId={gameState.activeDecisionId}
        projectedOptions={projectedOptions}
        onSelect={handleSelectOrbital}
        onDismiss={handleDismissOrbital}
      />

      {/* Player Menu, Accessibility & Opt-In Developer Diagnostics Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        state={gameState}
        telemetry={telemetry}
        cabSnapshot={cabSnapshot}
        creature={creature}
        playerStatus={playerStatus}
        preferences={preferences}
        isMuted={isMuted}
        isPointerLocked={isPointerLocked}
        hasSavedProgress={Boolean(savedPayload)}
        lastSavedLabel={lastSavedLabel}
        devModeDefault={devModeDefault}
        onClose={() => setSettingsOpen(false)}
        onUpdatePreferences={handleUpdatePreferences}
        onSaveProgress={handleSaveProgress}
        onRestoreProgress={handleRestoreProgress}
        onRestartJourney={handleRestartJourney}
        onToggleFlashlight={() => engineRef.current?.toggleFlashlight()}
        onTossDecoy={() => engineRef.current?.tossDistractionCoin()}
        onJumpCar={handleJumpCar}
        onSeamlessTransition={handleSeamlessTransition}
        onTeleportCar3Lane={handleTeleportCar3Lane}
        onTeleportCar4Spot={handleTeleportCar4Spot}
        onOpenStationLayer={handleOpenStationLayer}
        onToggleStationDoor={handleToggleStationDoor}
        lastStationHook={lastStationHook}
        onToggleValve={handleToggleValve}
        onOpenCar5Desk={handleOpenCar5Desk}
        onTriggerFinaleOverride={handleTriggerFinaleOverride}
        onSetProximity={handleSetProximity}
        onClearProximityOverride={handleClearProximityOverride}
        onOpenJournal={() => {
          setSettingsOpen(false);
          setJournalOpen(true);
        }}
        onOpenOrbital={() => {
          setSettingsOpen(false);
          engineRef.current?.dispatch({ type: 'OPEN_DECISION' });
        }}
        onToggleMute={() => engineRef.current?.toggleMute()}
        onRequestPointerLock={() => engineRef.current?.requestPointerLock()}
      />

      {/* Dual-Layer Cognitive-Dissonance & Editable Survival Journal */}
      <CognitiveJournalOverlay
        open={journalOpen}
        initialTab={journalTab}
        state={gameState}
        onClose={() => setJournalOpen(false)}
      />

      {/* Diegetic Handwritten Notes 01–05 & Timetable Card Reader */}
      <FoundNoteModal
        noteId={activeNoteId}
        onClose={() => setActiveNoteId(null)}
      />

      {/* Interactive Platform Telephone & 5 – 10 – 24 Unknown Caller Intercom Transmission */}
      <StationTelephoneModal
        open={telephoneModal.open}
        carId={telephoneModal.carId}
        ringing={telephoneModal.ringing}
        hasTimetableClue={gameState.inventory.includes('timetable_card_24')}
        alreadyHeard={gameState.unknownCallerHeard}
        onPlayStatic={(dur) => engineRef.current?.playTelephoneStatic(dur)}
        onPlayLaugh={() => engineRef.current?.playTelephoneLaugh()}
        onCompleteTransmission={(carId) => {
          engineRef.current?.dispatch({
            type: 'COMPLETE_UNKNOWN_CALLER',
            carId,
          });
        }}
        onClose={() =>
          setTelephoneModal((prev) => ({ ...prev, open: false }))
        }
      />

      {/* Car 5 Finale Resolution Overlay */}
      <FinaleOverlay
        state={gameState}
        onDismiss={() =>
          engineRef.current?.dispatch({ type: 'DISMISS_FINALE_OVERLAY' })
        }
        onReset={handleRestartJourney}
      />

      {/* Locked Opaque Fixed 16:9 Full-Viewport Transition & Horror Event Overlay (hard-cut handoff strictly on video ended) */}
      {activeVestibuleCutscene && (
        <div
          className="fixed inset-0 z-[100] flex h-screen w-screen items-center justify-center overflow-hidden bg-black"
          aria-label={
            activeVestibuleCutscene === 'car4_sleeper_lunge'
              ? 'Car 4 Sleeper Corridor Horror Event'
              : activeVestibuleCutscene === 'car4_to_car5'
                ? 'Car 4 to Car 5 Transition Sequence'
                : activeVestibuleCutscene === 'car3_to_car4'
                  ? 'Car 3 to Car 4 Transition Sequence'
                  : activeVestibuleCutscene === 'car2_to_car3'
                    ? 'Car 2 to Car 3 Transition Sequence'
                    : 'Car 1 to Car 2 Transition Sequence'
          }
        >
          <video
            key={activeVestibuleCutscene}
            ref={vestibuleVideoRef}
            src={VESTIBULE_CUTSCENE_SRC[activeVestibuleCutscene]}
            autoPlay
            playsInline
            preload="auto"
            onEnded={handleVestibuleCutsceneEnded}
            onError={handleVestibuleCutsceneEnded}
            className="block aspect-video h-full w-full bg-black object-cover"
          />
          {cutsceneNeedsManualPlay && (
            <div className="absolute inset-0 flex items-center justify-center bg-black">
              <button
                type="button"
                onClick={() => {
                  const vid = vestibuleVideoRef.current;
                  if (!vid) return;
                  setCutsceneNeedsManualPlay(false);
                  void vid.play().catch(() => handleVestibuleCutsceneEnded());
                }}
                className="border border-amber-300/80 bg-[#140e08] px-7 py-3 font-mono text-xs uppercase tracking-[0.22em] text-amber-100 hover:bg-[#24190e] cursor-pointer whitespace-nowrap"
              >
                Continue
              </button>
            </div>
          )}
        </div>
      )}
    </main>
  );
}

export default App;
