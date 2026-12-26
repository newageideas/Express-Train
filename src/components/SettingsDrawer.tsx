import { useState } from 'react';
import {
  Activity,
  BedDouble,
  BookOpen,
  Compass,
  Crosshair,
  Flame,
  Flashlight,
  Gauge,
  Layers,
  Lock,
  RotateCcw,
  Save,
  ShieldAlert,
  Sliders,
  Sparkles,
  Unlock,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import {
  CAR_NODES,
  CAR_NODE_ORDER,
  FINALE_ENDINGS,
  ITEM_CATALOG,
  computeFinaleEvaluation,
  computeNodeUnlockScore,
  type CarNodeId,
  type GameState,
  type PlayerTelemetry,
  type StationCarId,
  type StationDoorEvent,
  type ValveId,
} from '../engine/gameReducer';
import type { CreatureState } from '../engine/CreatureAI';
import type { PlayerPreferences } from '../engine/SaveSystem';
import type { PlayerSurvivalStatus } from '../engine/Train3DEngine';
import type { CabSimulationSnapshot } from '../engine/TransitionController';

interface SettingsDrawerProps {
  open: boolean;
  state: GameState;
  telemetry: PlayerTelemetry;
  cabSnapshot: CabSimulationSnapshot;
  creature: CreatureState;
  playerStatus: PlayerSurvivalStatus;
  preferences: PlayerPreferences;
  isMuted: boolean;
  isPointerLocked: boolean;
  hasSavedProgress: boolean;
  lastSavedLabel: string | null;
  devModeDefault: boolean;
  onClose: () => void;
  onUpdatePreferences: (patch: Partial<PlayerPreferences>) => void;
  onSaveProgress: () => void;
  onRestoreProgress: () => void;
  onRestartJourney: () => void;
  onToggleFlashlight: () => void;
  onTossDecoy: () => void;
  onOpenJournal: () => void;
  onOpenOrbital: () => void;
  onToggleMute: () => void;
  onRequestPointerLock: () => void;
  // Opt-in Developer Diagnostics callbacks (hidden from ordinary players by default)
  onJumpCar: (carId: CarNodeId) => void;
  onSeamlessTransition: (fromCar: CarNodeId, toCar: CarNodeId) => void;
  onTeleportCar3Lane: (lane: 'catwalk' | 'crawlspace' | 'crossover') => void;
  onTeleportCar4Spot: (spot: 'corridor' | 'behind_bar' | 'under_berth') => void;
  onOpenStationLayer: (carId: StationCarId, autoOpen: boolean) => void;
  onToggleStationDoor: () => void;
  lastStationHook: StationDoorEvent | null;
  onToggleValve: (valveId: ValveId) => void;
  onOpenCar5Desk: (grantCharge: boolean) => void;
  onTriggerFinaleOverride: () => void;
  onSetProximity: (value: number) => void;
  onClearProximityOverride: () => void;
}

const VALVE_LABELS: { id: ValveId; label: string }[] = [
  { id: 'valve_rear', label: 'V1 Rear' },
  { id: 'valve_mid_lower', label: 'V2 Crawlspace' },
  { id: 'valve_front', label: 'V3 Forward' },
];

export function SettingsDrawer({
  open,
  state,
  telemetry,
  cabSnapshot,
  creature,
  playerStatus,
  preferences,
  isMuted,
  isPointerLocked,
  hasSavedProgress,
  lastSavedLabel,
  devModeDefault,
  onClose,
  onUpdatePreferences,
  onSaveProgress,
  onRestoreProgress,
  onRestartJourney,
  onToggleFlashlight,
  onTossDecoy,
  onOpenJournal,
  onOpenOrbital,
  onToggleMute,
  onRequestPointerLock,
  onJumpCar,
  onSeamlessTransition,
  onTeleportCar3Lane,
  onTeleportCar4Spot,
  onOpenStationLayer,
  onToggleStationDoor,
  lastStationHook,
  onToggleValve,
  onOpenCar5Desk,
  onTriggerFinaleOverride,
  onSetProximity,
  onClearProximityOverride,
}: SettingsDrawerProps) {
  const [devUnlocked, setDevUnlocked] = useState(devModeDefault);

  if (!open) return null;

  const unlock = computeNodeUnlockScore(state, state.currentNodeId);
  const finaleEval = computeFinaleEvaluation(state);
  const currentSpec = CAR_NODES[state.currentNodeId];

  return (
    <aside className="fixed top-14 right-4 z-30 flex max-h-[calc(100vh-4.5rem)] w-88 flex-col border border-zinc-700/85 bg-[#0c1017]/96 text-zinc-100 shadow-2xl">
      {/* Drawer Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-2.5">
        <div>
          <div className="text-xs font-semibold tracking-wide text-zinc-100">
            Nightline 05 · Menu & Settings
          </div>
          <div className="font-mono text-[10px] text-zinc-400">
            Car 0{currentSpec.index} · {currentSpec.name}
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          aria-label="Close settings"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-3.5 overflow-y-auto px-4 py-3.5 text-xs">
        {/* Player Survival & Quick Actions */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onOpenJournal}
            className="flex items-center justify-center gap-1.5 border border-amber-300/45 bg-amber-500/10 px-2.5 py-2 font-mono text-[11px] text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5" />
            <span>Journal [J]</span>
          </button>
          <button
            type="button"
            onClick={onOpenOrbital}
            className="flex items-center justify-center gap-1.5 border border-zinc-700 bg-zinc-900 px-2.5 py-2 font-mono text-[11px] text-zinc-200 hover:border-zinc-500 transition-colors cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Orbital [Space]</span>
          </button>
          <button
            type="button"
            onClick={onToggleFlashlight}
            disabled={!playerStatus.hasFlashlight}
            className={`flex items-center justify-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
              !playerStatus.hasFlashlight
                ? 'border-zinc-800 bg-zinc-950 text-zinc-600 cursor-not-allowed'
                : playerStatus.flashlightOn
                  ? 'border-amber-300/70 bg-amber-500/15 text-amber-100 cursor-pointer'
                  : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500 cursor-pointer'
            }`}
          >
            <Flashlight className="h-3.5 w-3.5" />
            <span>
              {!playerStatus.hasFlashlight
                ? 'No Light'
                : playerStatus.flashlightOn
                  ? 'Light ON [F]'
                  : 'Light OFF [F]'}
            </span>
          </button>
          <button
            type="button"
            onClick={onTossDecoy}
            disabled={playerStatus.decoysRemaining <= 0}
            className={`flex items-center justify-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] transition-colors ${
              playerStatus.decoysRemaining <= 0
                ? 'border-zinc-800 bg-zinc-950 text-zinc-600 cursor-not-allowed'
                : 'border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-amber-300/60 cursor-pointer'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" />
            <span>Decoy ({playerStatus.decoysRemaining}) [G]</span>
          </button>
          <button
            type="button"
            onClick={onRequestPointerLock}
            className="flex items-center justify-center gap-1.5 border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 hover:border-zinc-500 transition-colors cursor-pointer"
          >
            <Crosshair className="h-3.5 w-3.5" />
            <span>{isPointerLocked ? 'Unlock Look' : 'Pointer Lock'}</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center justify-center gap-1.5 border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 font-mono text-[11px] text-zinc-200 hover:border-zinc-500 transition-colors cursor-pointer"
          >
            {isMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-rose-400" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
            )}
            <span>{isMuted ? 'Audio Muted' : 'Audio On'}</span>
          </button>
        </div>

        {/* Current Carriage Objective & Collected Evidence */}
        <section className="space-y-2 border border-zinc-800 bg-[#090c11] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span>Forward Bulkhead Clearance</span>
            <span
              className={`flex items-center gap-1 ${
                unlock.unlocked ? 'text-emerald-400' : 'text-amber-300'
              }`}
            >
              {unlock.unlocked ? (
                <Unlock className="h-3 w-3" />
              ) : (
                <Lock className="h-3 w-3" />
              )}
              {unlock.score}/{unlock.threshold}
            </span>
          </div>
          <div className="h-1.5 w-full bg-zinc-800">
            <div
              className={`h-full transition-all ${
                unlock.unlocked ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
              style={{
                width: `${Math.min(100, (unlock.score / Math.max(1, unlock.threshold)) * 100)}%`,
              }}
            />
          </div>
          <p className="font-mono text-[10px] text-zinc-400">{unlock.reason}</p>
          {state.inventory.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-0.5">
              {state.inventory.map((id) => {
                const def = ITEM_CATALOG[id];
                return (
                  <span
                    key={id}
                    className="border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300"
                  >
                    {def ? def.label : id}
                  </span>
                );
              })}
            </div>
          )}
        </section>

        {/* Accessibility & Experience Settings */}
        <section className="space-y-2.5 border border-zinc-800 bg-[#090c11] p-3">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <Sliders className="h-3 w-3 text-amber-300" />
            <span>Controls & Accessibility</span>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-300">
              <span>Mouse Look Sensitivity</span>
              <span>{preferences.mouseSensitivity.toFixed(1)}×</span>
            </div>
            <input
              type="range"
              min={4}
              max={20}
              value={Math.round(preferences.mouseSensitivity * 10)}
              onChange={(e) =>
                onUpdatePreferences({
                  mouseSensitivity: Number(e.target.value) / 10,
                })
              }
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <label className="flex items-center justify-between font-mono text-[10px] text-zinc-300 cursor-pointer">
            <span>Reduce Camera Sway & Bob</span>
            <input
              type="checkbox"
              checked={preferences.reduceMotion}
              onChange={(e) =>
                onUpdatePreferences({ reduceMotion: e.target.checked })
              }
              className="accent-amber-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between font-mono text-[10px] text-zinc-300 cursor-pointer">
            <span>High-Contrast Prompts</span>
            <input
              type="checkbox"
              checked={preferences.highContrastPrompts}
              onChange={(e) =>
                onUpdatePreferences({ highContrastPrompts: e.target.checked })
              }
              className="accent-amber-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between font-mono text-[10px] text-zinc-300 cursor-pointer">
            <span>Audio Cue Captions</span>
            <input
              type="checkbox"
              checked={preferences.audioCaptions}
              onChange={(e) =>
                onUpdatePreferences({ audioCaptions: e.target.checked })
              }
              className="accent-amber-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between font-mono text-[10px] text-zinc-300 cursor-pointer">
            <span>Dynamic PA Intercom Director</span>
            <input
              type="checkbox"
              checked={preferences.aiDirectorEnabled}
              onChange={(e) =>
                onUpdatePreferences({ aiDirectorEnabled: e.target.checked })
              }
              className="accent-amber-400 cursor-pointer"
            />
          </label>
        </section>

        {/* Save, Restore & Restart Journey */}
        <section className="space-y-2 border border-zinc-800 bg-[#090c11] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span>Journey Persistence</span>
            {lastSavedLabel && (
              <span className="text-emerald-400">{lastSavedLabel}</span>
            )}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={onSaveProgress}
              className="flex items-center justify-center gap-1.5 border border-emerald-400/50 bg-emerald-500/12 px-2 py-1.5 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
            >
              <Save className="h-3 w-3" />
              <span>Save Progress</span>
            </button>
            <button
              type="button"
              onClick={onRestoreProgress}
              disabled={!hasSavedProgress}
              className={`flex items-center justify-center gap-1.5 border px-2 py-1.5 font-mono text-[10px] ${
                hasSavedProgress
                  ? 'border-sky-400/50 bg-sky-500/12 text-sky-200 hover:bg-sky-500/20 cursor-pointer'
                  : 'border-zinc-800 bg-zinc-950 text-zinc-600 cursor-not-allowed'
              }`}
            >
              <RotateCcw className="h-3 w-3" />
              <span>Restore Save</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onRestartJourney}
            className="w-full border border-rose-500/40 bg-rose-500/10 py-1.5 font-mono text-[10px] text-rose-200 hover:bg-rose-500/20 cursor-pointer"
          >
            Restart New Journey (Car 01)
          </button>
        </section>

        {/* Controls Legend */}
        <div className="border-t border-zinc-800 pt-2.5 font-mono text-[10px] leading-relaxed text-zinc-400">
          Drag / Pointer-Lock Look · WASD Move · Shift Sprint · Hold [C] or [Ctrl]
          Crouch & Hide · Click or [E] Interact · [F] Flashlight · [G] Toss Decoy ·
          [J] Journal · [Space] Orbital Ring · [P] Pause
        </div>

        {/* Strict Opt-In Developer Diagnostics Boundary (Hidden from normal players) */}
        <div className="border-t border-zinc-800 pt-2.5">
          <button
            type="button"
            onClick={() => setDevUnlocked((prev) => !prev)}
            className="flex w-full items-center justify-between border border-zinc-800 bg-[#080a0f] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-zinc-500 hover:border-zinc-600 hover:text-zinc-300 cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Wrench className="h-3 w-3" />
              <span>Developer Diagnostics</span>
            </span>
            <span>{devUnlocked ? 'HIDE' : 'OPT-IN'}</span>
          </button>
        </div>

        {devUnlocked && (
          <div className="space-y-3 border border-amber-500/25 bg-[#0a0c11] p-2.5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-amber-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>QA & Debug Tools (Not Shown in Normal Play)</span>
            </div>

            {/* Creature AI Live Diagnostics */}
            <section className="space-y-1.5 border border-rose-500/25 bg-[#120d10] p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-rose-300">
                <span className="flex items-center gap-1.5">
                  <Activity className="h-3 w-3" />
                  <span>Creature AI · {creature.aiState}</span>
                </span>
                <span>{creature.carId.toUpperCase()}</span>
              </div>
              <div className="grid grid-cols-3 gap-1 font-mono text-[10px] text-zinc-400">
                <div>X {creature.x.toFixed(1)}m</div>
                <div>Z {creature.z.toFixed(1)}m</div>
                <div>Susp {Math.round(creature.suspicion * 100)}%</div>
                <div>Prox {Math.round(state.entityProximity * 100)}%</div>
                <div>CD {creature.attackCooldown.toFixed(1)}s</div>
                <div>{playerStatus.isHidden ? 'HIDDEN' : 'EXPOSED'}</div>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(state.entityProximity * 100)}
                  onChange={(e) => onSetProximity(Number(e.target.value) / 100)}
                  className="flex-1 accent-rose-400 cursor-pointer"
                />
                <button
                  type="button"
                  onClick={onClearProximityOverride}
                  className="border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[9px] text-zinc-300 hover:border-rose-400 cursor-pointer"
                >
                  Auto AI
                </button>
              </div>
            </section>

            {/* Spatial & LOD Telemetry */}
            <section className="space-y-1 border border-zinc-800 bg-[#090c11] p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <span className="flex items-center gap-1.5">
                  <Layers className="h-3 w-3 text-sky-400" />
                  <span>Spatial & LOD</span>
                </span>
                <span>T+{state.tick}</span>
              </div>
              <div className="grid grid-cols-3 gap-1 font-mono text-[10px] text-zinc-400">
                <div>X {telemetry.x.toFixed(1)}m</div>
                <div>Z {telemetry.z.toFixed(2)}m</div>
                <div>Noise {state.noiseLevel}dB</div>
              </div>
              <div className="font-mono text-[10px] text-sky-300">
                {telemetry.lodStats.tierLabel}
              </div>
            </section>

            {/* 5-Car Consist Jump & Bellows */}
            <section className="space-y-2">
              <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                Consist Jump & Bellows
              </div>
              <div className="grid grid-cols-5 gap-1">
                {CAR_NODE_ORDER.map((cid) => {
                  const c = CAR_NODES[cid];
                  const active = state.currentNodeId === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onJumpCar(cid)}
                      className={`border py-1 font-mono text-[10px] transition-colors cursor-pointer ${
                        active
                          ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                          : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600'
                      }`}
                    >
                      C0{c.index}
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-2 gap-1">
                {(
                  [
                    ['car_01', 'car_02', 'Bellows 1 → 2'],
                    ['car_02', 'car_03', 'Bellows 2 → 3'],
                    ['car_03', 'car_04', 'Bellows 3 → 4'],
                    ['car_04', 'car_05', 'Bellows 4 → 5'],
                  ] as [CarNodeId, CarNodeId, string][]
                ).map(([from, to, label]) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onSeamlessTransition(from, to)}
                    className="border border-zinc-800 bg-[#10151d] px-2 py-1 font-mono text-[10px] text-zinc-300 hover:border-sky-400/70 cursor-pointer"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>

            {/* Station Layer QA */}
            <section className="space-y-1.5 border border-teal-400/25 bg-[#0c1416] p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-teal-300">
                <span>Station Layer (C2 & C3)</span>
                <span>{state.station.phase.toUpperCase()}</span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => onOpenStationLayer('car_02', true)}
                  className="border border-teal-400/40 bg-teal-500/10 px-2 py-1 font-mono text-[10px] text-teal-200 cursor-pointer"
                >
                  Car 2 · Ashen Jct
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStationLayer('car_03', true)}
                  className="border border-teal-400/40 bg-teal-500/10 px-2 py-1 font-mono text-[10px] text-teal-200 cursor-pointer"
                >
                  Car 3 · Cinder Sdg
                </button>
              </div>
              {(state.currentNodeId === 'car_02' || state.currentNodeId === 'car_03') && (
                <button
                  type="button"
                  onClick={onToggleStationDoor}
                  className="w-full border border-zinc-700 bg-zinc-900 py-1 font-mono text-[10px] text-zinc-200 cursor-pointer"
                >
                  {state.station.phase === 'active'
                    ? 'Close Side Door'
                    : 'Open Side Door'}
                </button>
              )}
              {lastStationHook && (
                <div className="font-mono text-[9px] text-zinc-400">
                  Last hook: {lastStationHook.carId} · {lastStationHook.phase}
                </div>
              )}
            </section>

            {/* Car 3 Boiler QA */}
            <section className="space-y-1.5 border border-amber-500/25 bg-[#12100d] p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-amber-300">
                <span className="flex items-center gap-1">
                  <Flame className="h-3 w-3" />
                  <span>Car 3 Boiler</span>
                </span>
                <span>{state.car3.boilerPressurePsi} PSI</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => onTeleportCar3Lane('catwalk')}
                  className="border border-amber-400/35 bg-amber-500/10 px-1 py-1 font-mono text-[9px] text-amber-200 cursor-pointer"
                >
                  Catwalk
                </button>
                <button
                  type="button"
                  onClick={() => onTeleportCar3Lane('crawlspace')}
                  className="border border-sky-400/35 bg-sky-500/10 px-1 py-1 font-mono text-[9px] text-sky-200 cursor-pointer"
                >
                  Crawlspace
                </button>
                <button
                  type="button"
                  onClick={() => onTeleportCar3Lane('crossover')}
                  className="border border-zinc-700 bg-zinc-900 px-1 py-1 font-mono text-[9px] text-zinc-300 cursor-pointer"
                >
                  Aft Bay
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {VALVE_LABELS.map((v) => {
                  const openValve = state.car3.valves[v.id];
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onToggleValve(v.id)}
                      className={`border px-1 py-1 font-mono text-[9px] cursor-pointer ${
                        openValve
                          ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                          : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                      }`}
                    >
                      {v.label} {openValve ? 'ON' : 'OFF'}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Car 4 Sleepers QA */}
            <section className="space-y-1.5 border border-indigo-400/25 bg-[#0e1019] p-2.5">
              <div className="flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-indigo-300">
                <BedDouble className="h-3 w-3" />
                <span>Car 4 Spots</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => onTeleportCar4Spot('corridor')}
                  className="border border-indigo-400/35 bg-indigo-500/10 px-1 py-1 font-mono text-[9px] text-indigo-200 cursor-pointer"
                >
                  Corridor
                </button>
                <button
                  type="button"
                  onClick={() => onTeleportCar4Spot('behind_bar')}
                  className="border border-amber-400/35 bg-amber-500/10 px-1 py-1 font-mono text-[9px] text-amber-200 cursor-pointer"
                >
                  Behind Bar
                </button>
                <button
                  type="button"
                  onClick={() => onTeleportCar4Spot('under_berth')}
                  className="border border-sky-400/35 bg-sky-500/10 px-1 py-1 font-mono text-[9px] text-sky-200 cursor-pointer"
                >
                  Under Bunk
                </button>
              </div>
            </section>

            {/* Car 5 Finale QA */}
            <section className="space-y-1.5 border border-rose-400/30 bg-[#140e10] p-2.5">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-rose-300">
                <span className="flex items-center gap-1">
                  <Gauge className="h-3 w-3" />
                  <span>Car 5 Finale</span>
                </span>
                <span>{cabSnapshot.finale.totalWeightOrScore}/50</span>
              </div>
              <div className="font-mono text-[9px] text-zinc-400">
                Projected: {FINALE_ENDINGS[finaleEval.projectedBranch].title}
              </div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => onOpenCar5Desk(false)}
                  className="border border-amber-400/50 bg-amber-500/10 py-1 font-mono text-[9px] text-amber-200 cursor-pointer"
                >
                  Enter Car 5
                </button>
                <button
                  type="button"
                  onClick={() => onOpenCar5Desk(true)}
                  className="border border-emerald-400/50 bg-emerald-500/15 py-1 font-mono text-[9px] text-emerald-200 cursor-pointer"
                >
                  Car 5 + Grant ≥50
                </button>
              </div>
              <button
                type="button"
                onClick={onTriggerFinaleOverride}
                className="w-full border border-rose-400/60 bg-rose-500/15 py-1 font-mono text-[9px] text-rose-100 cursor-pointer"
              >
                Test Finale Overlay
              </button>
            </section>
          </div>
        )}
      </div>
    </aside>
  );
}
