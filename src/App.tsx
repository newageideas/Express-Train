import { useEffect, useRef, useState } from 'react';
import { Gauge, Pause, Play, Settings } from 'lucide-react';
import {
  CognitiveJournalOverlay,
  type JournalTab,
} from './components/CognitiveJournalOverlay';
import { FinaleOverlay } from './components/FinaleOverlay';
import { LocomotiveConsoleOverlay } from './components/LocomotiveConsoleOverlay';
import { OrbitalChoiceRing } from './components/OrbitalChoiceRing';
import { SettingsDrawer } from './components/SettingsDrawer';
import {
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
  getLayer5TransitionController,
  type CabSimulationSnapshot,
} from './engine/TransitionController';
import { Train3DEngine } from './engine/Train3DEngine';
import { Car3BoilerPrototype } from './car3-1bit/Car3BoilerPrototype';
import { LiveTitleScene } from './components/LiveTitleScene';

const INITIAL_TELEMETRY: PlayerTelemetry = {
  x: -3.8,
  y: 1.65,
  z: 0.0,
  cameraHeight: 1.65,
  yawDeg: 90,
  speed: 0,
  lane: 'vestibule',
  activeZoneLabel: 'Engine Cab Approach',
  isTransitioning: false,
  lodStats: {
    tierLabel: 'Hero 4K · Mid 2K · Bg 1K (Culled)',
    heroCount: 0,
    midCount: 0,
    bgCount: 0,
  },
  nearPrompt: null,
};

export function App() {
  const [started, setStarted] = useState(false);
  const [mode, setMode] = useState<'car3_1bit' | 'consist_3d'>('consist_3d');

  if (!started) {
    return <LiveTitleScene onBegin={() => setStarted(true)} />;
  }

  if (mode === 'car3_1bit') {
    return <Car3BoilerPrototype onSwitchTo3D={() => setMode('consist_3d')} />;
  }

  return <Train3DConsistView onSwitchToCar3={() => setMode('car3_1bit')} />;
}

function Train3DConsistView({ onSwitchToCar3 }: { onSwitchToCar3: () => void }) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<Train3DEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>(() =>
    createInitialGameState('car_05'),
  );
  const [telemetry, setTelemetry] = useState<PlayerTelemetry>(INITIAL_TELEMETRY);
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

  useEffect(() => {
    const container = viewportRef.current;
    if (!container) return;

    const engine = new Train3DEngine(
      container,
      {
        onStateChange: (next) => setGameState(next),
        onTelemetry: (next) => setTelemetry(next),
        onOrbitalUpdate: (opts) => setProjectedOptions(opts),
        onPointerLockChange: (locked) => setIsPointerLocked(locked),
        onAudioChange: (muted) => setIsMuted(muted),
        onStationDoorOpen: (evt) => setLastStationHook(evt),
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
      },
      'car_05',
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.code === 'KeyJ') {
        setJournalOpen((prev) => !prev);
      } else if (e.code === 'KeyT') {
        setSettingsOpen((prev) => !prev);
      } else if (e.code === 'KeyC' && gameState.currentNodeId === 'car_05') {
        setCabConsoleOpen((prev) => !prev);
      } else if (e.code === 'Escape') {
        setCabConsoleOpen(false);
        setJournalOpen(false);
        setSettingsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [gameState.currentNodeId]);

  // Automatically close the cab console overlay if the player leaves Car 5
  useEffect(() => {
    if (gameState.currentNodeId !== 'car_05' && cabConsoleOpen) {
      setCabConsoleOpen(false);
    }
  }, [gameState.currentNodeId, cabConsoleOpen]);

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
      // Collect enough catalog items deterministically so totalWeightOrScore >= 50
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

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[#0a0d12] select-none">
      {/* Unobstructed Full-Viewport 3D Wide-Body Train Canvas */}
      <div ref={viewportRef} className="h-full w-full cursor-grab active:cursor-grabbing" />

      {/* One-Shot Car 3 Transition Visual Cue (Pneumatic Hiss -> Fluorescent Flicker -> Door Release) */}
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
      {!journalOpen && !gameState.paused && !finaleVisible && !cabConsoleOpen && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed left-1/2 top-1/2 z-10 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 border border-white/75 bg-transparent"
        />
      )}

      {/* MINIMALIST MICRO-HUD: top-right Car 5 Console toggle, Car 3 1-Bit switch, Play/Pause & Settings icon */}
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
            Cab Console [C]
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
          title={gameState.paused ? 'Resume [P]' : 'Pause [P]'}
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
          aria-label="Toggle settings and consist controls"
          title="Settings & Consist [T]"
          className={`flex h-9 w-9 items-center justify-center border transition-colors cursor-pointer ${
            settingsOpen
              ? 'border-amber-300 bg-amber-500/20 text-amber-200'
              : 'border-zinc-700/85 bg-[#0c1017]/92 text-zinc-200 hover:border-amber-300/75 hover:text-amber-200'
          }`}
        >
          <Settings className="h-4 w-4" />
        </button>
      </div>

      {/* Contextual Diegetic Target Prompt */}
      {telemetry.nearPrompt &&
        !gameState.paused &&
        !gameState.activeDecisionId &&
        !journalOpen &&
        !cabConsoleOpen &&
        !finaleVisible && (
          <div className="pointer-events-none fixed bottom-7 left-1/2 z-20 -translate-x-1/2 border border-amber-200/40 bg-[#0b0e14]/92 px-4 py-2 text-center">
            <div className="text-xs font-medium text-zinc-100">
              {telemetry.nearPrompt.label}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-amber-200/85">
              {telemetry.nearPrompt.actionHint}
            </div>
          </div>
        )}

      {/* Subtle Pause Scrim */}
      {gameState.paused && !journalOpen && !finaleVisible && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-[#07090d]/70">
          <div className="flex flex-col items-center gap-3 border border-zinc-700 bg-[#0d1117] px-8 py-6 text-center">
            <div className="font-mono text-xs uppercase tracking-widest text-amber-300">
              Simulation Paused
            </div>
            <p className="max-w-xs text-xs text-zinc-400">
              Fixed-timestep physics and deterministic reducer clock are halted.
            </p>
            <div className="mt-2 flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleTogglePause}
                className="border border-amber-300/80 bg-amber-500/15 px-4 py-1.5 font-mono text-xs text-amber-100 hover:bg-amber-500/25 cursor-pointer"
              >
                Resume [P]
              </button>
              <button
                type="button"
                onClick={() => setJournalOpen(true)}
                className="border border-zinc-700 bg-zinc-900 px-4 py-1.5 font-mono text-xs text-zinc-200 hover:border-zinc-500 cursor-pointer"
              >
                Journal [J]
              </button>
            </div>
          </div>
        </div>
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

      {/* Compact Settings & Verification Drawer */}
      <SettingsDrawer
        open={settingsOpen}
        state={gameState}
        telemetry={telemetry}
        cabSnapshot={cabSnapshot}
        isMuted={isMuted}
        isPointerLocked={isPointerLocked}
        onClose={() => setSettingsOpen(false)}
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

      {/* Car 5 Finale Resolution Overlay */}
      <FinaleOverlay
        state={gameState}
        onDismiss={() =>
          engineRef.current?.dispatch({ type: 'DISMISS_FINALE_OVERLAY' })
        }
        onReset={() => engineRef.current?.dispatch({ type: 'RESET_JOURNEY' })}
      />
    </main>
  );
}

export default App;
