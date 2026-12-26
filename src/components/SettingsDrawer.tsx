import {
  Activity,
  BedDouble,
  BookOpen,
  Compass,
  Crosshair,
  Flame,
  Gauge,
  Layers,
  Lock,
  Unlock,
  Volume2,
  VolumeX,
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
import type { CabSimulationSnapshot } from '../engine/TransitionController';

interface SettingsDrawerProps {
  open: boolean;
  state: GameState;
  telemetry: PlayerTelemetry;
  cabSnapshot: CabSimulationSnapshot;
  isMuted: boolean;
  isPointerLocked: boolean;
  onClose: () => void;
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
  onOpenJournal: () => void;
  onOpenOrbital: () => void;
  onToggleMute: () => void;
  onRequestPointerLock: () => void;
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
  isMuted,
  isPointerLocked,
  onClose,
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
  onOpenJournal,
  onOpenOrbital,
  onToggleMute,
  onRequestPointerLock,
}: SettingsDrawerProps) {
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
            Architecture & Consist Controls
          </div>
          <div className="font-mono text-[10px] text-zinc-400">
            Wide-Body 25m · Deterministic Fixed-Step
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
        {/* Quick Actions */}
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

        {/* Live Spatial & LOD Telemetry */}
        <section className="space-y-1.5 border border-zinc-800 bg-[#090c11] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Layers className="h-3 w-3 text-sky-400" />
              <span>Spatial & LOD Telemetry</span>
            </span>
            <span>T+{state.tick}</span>
          </div>
          <div className="font-mono text-[11px] text-zinc-200">
            {telemetry.activeZoneLabel}
          </div>
          <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px] text-zinc-400">
            <div>X {telemetry.x.toFixed(1)}m</div>
            <div>Z {telemetry.z.toFixed(2)}m</div>
            <div>Eye {telemetry.cameraHeight.toFixed(2)}m</div>
            <div>Temp {state.temperatureF.toFixed(1)}°F</div>
            <div>Noise {state.noiseLevel}dB</div>
            <div>Yaw {telemetry.yawDeg}°</div>
          </div>
          <div className="border-t border-zinc-800/80 pt-1.5 font-mono text-[10px] text-zinc-400">
            <div className="text-sky-300">{telemetry.lodStats.tierLabel}</div>
            <div>
              Active LODs: Hero {telemetry.lodStats.heroCount} · Mid{' '}
              {telemetry.lodStats.midCount} · Bg {telemetry.lodStats.bgCount}
            </div>
          </div>
        </section>

        {/* Physiological Horror Ramp & Sensory Delivery */}
        <section className="space-y-2 border border-rose-500/25 bg-[#120d10] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-rose-300">
            <span className="flex items-center gap-1.5">
              <Activity className="h-3 w-3" />
              <span>Physiological Sensory Strip</span>
            </span>
            <span>{Math.round(state.sensoryStripLevel * 100)}%</span>
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
            <span>Entity Proximity</span>
            <span className="text-zinc-200">
              {Math.round(state.entityProximity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(state.entityProximity * 100)}
            onChange={(e) => onSetProximity(Number(e.target.value) / 100)}
            className="w-full accent-rose-400 cursor-pointer"
          />
          <p className="font-mono text-[10px] text-zinc-400">
            Above 55%: strips rail clatter, dims/desaturates lanterns & tightens pulse.
          </p>
        </section>

        {/* Multi-Vector Combinatorial Unlock */}
        <section className="space-y-2 border border-zinc-800 bg-[#090c11] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            <span>Multi-Vector Bulkhead Gate</span>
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
                    {def ? `${def.label} (+${def.weight})` : id}
                  </span>
                );
              })}
            </div>
          )}
        </section>

        {/* 5-Car Wide-Body Consist Jump */}
        <section className="space-y-2">
          <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
            Wide-Body 5-Car Consist ({currentSpec.widthM.toFixed(1)}m × 3.0m × 25m)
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
                  className={`border py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                      : 'border-zinc-800 bg-zinc-900 text-zinc-400 hover:border-zinc-600 hover:text-zinc-200'
                  }`}
                >
                  C0{c.index}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1">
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
                className="border border-zinc-800 bg-[#10151d] px-2 py-1 font-mono text-[10px] text-zinc-300 hover:border-sky-400/70 hover:text-sky-200 transition-colors cursor-pointer"
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* Selective Additive Station Layer (Cars 2 & 3 Operational Side Doors) */}
        <section className="space-y-2 border border-teal-400/25 bg-[#0c1416] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-teal-300">
            <span>Additive Station Layer (C2 & C3)</span>
            <span>{state.station.phase.toUpperCase()}</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenStationLayer('car_02', true)}
              className="border border-teal-400/40 bg-teal-500/10 px-2 py-1 font-mono text-[10px] text-teal-200 hover:bg-teal-500/20 cursor-pointer"
            >
              Car 2 · Ashen Jct
            </button>
            <button
              type="button"
              onClick={() => onOpenStationLayer('car_03', true)}
              className="border border-teal-400/40 bg-teal-500/10 px-2 py-1 font-mono text-[10px] text-teal-200 hover:bg-teal-500/20 cursor-pointer"
            >
              Car 3 · Cinder Sdg
            </button>
          </div>
          {(state.currentNodeId === 'car_02' || state.currentNodeId === 'car_03') && (
            <button
              type="button"
              onClick={onToggleStationDoor}
              className="w-full border border-zinc-700 bg-zinc-900 py-1 font-mono text-[10px] text-zinc-200 hover:border-teal-300/60 cursor-pointer"
            >
              {state.station.phase === 'active'
                ? 'Close Pneumatic Side Door'
                : 'Open Pneumatic Side Door'}
            </button>
          )}
          {lastStationHook && (
            <div className="font-mono text-[10px] text-zinc-400">
              Hook: onStationDoorOpen({lastStationHook.carId} · {lastStationHook.phase})
            </div>
          )}
        </section>

        {/* Car 3 Maintenance / Boiler Dual-Loop Spec */}
        <section className="space-y-2 border border-amber-500/25 bg-[#12100d] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-amber-300">
            <span className="flex items-center gap-1.5">
              <Flame className="h-3 w-3" />
              <span>Car 3 Boiler (3.6m · Dual-Loop)</span>
            </span>
            <span>{state.car3.boilerPressurePsi} PSI</span>
          </div>

          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => onTeleportCar3Lane('catwalk')}
              className="border border-amber-400/35 bg-amber-500/10 px-1.5 py-1 font-mono text-[10px] text-amber-200 hover:bg-amber-500/20 cursor-pointer"
            >
              Catwalk +1.05
            </button>
            <button
              type="button"
              onClick={() => onTeleportCar3Lane('crawlspace')}
              className="border border-sky-400/35 bg-sky-500/10 px-1.5 py-1 font-mono text-[10px] text-sky-200 hover:bg-sky-500/20 cursor-pointer"
            >
              Crawl -1.05
            </button>
            <button
              type="button"
              onClick={() => onTeleportCar3Lane('crossover')}
              className="border border-zinc-700 bg-zinc-900 px-1.5 py-1 font-mono text-[10px] text-zinc-300 hover:border-zinc-500 cursor-pointer"
            >
              Aft Bay
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1 pt-0.5">
            {VALVE_LABELS.map((v) => {
              const openValve = state.car3.valves[v.id];
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onToggleValve(v.id)}
                  className={`border px-1.5 py-1 font-mono text-[10px] transition-colors cursor-pointer ${
                    openValve
                      ? 'border-emerald-400/70 bg-emerald-500/15 text-emerald-200'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-amber-300/60'
                  }`}
                >
                  {v.label} {openValve ? 'ON' : 'OFF'}
                </button>
              );
            })}
          </div>
        </section>

        {/* Car 4 Sleeper / Berths & Curved Corner Bar Hooks */}
        <section className="space-y-2 border border-indigo-400/25 bg-[#0e1019] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-indigo-300">
            <span className="flex items-center gap-1.5">
              <BedDouble className="h-3 w-3" />
              <span>Car 4 Sleepers & Curved Bar</span>
            </span>
            <span>4 Cabins</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            <button
              type="button"
              onClick={() => onTeleportCar4Spot('corridor')}
              className="border border-indigo-400/35 bg-indigo-500/10 px-1.5 py-1 font-mono text-[10px] text-indigo-200 hover:bg-indigo-500/20 cursor-pointer"
            >
              Corridor
            </button>
            <button
              type="button"
              onClick={() => onTeleportCar4Spot('behind_bar')}
              className="border border-amber-400/35 bg-amber-500/10 px-1.5 py-1 font-mono text-[10px] text-amber-200 hover:bg-amber-500/20 cursor-pointer"
            >
              Behind Bar
            </button>
            <button
              type="button"
              onClick={() => onTeleportCar4Spot('under_berth')}
              className="border border-sky-400/35 bg-sky-500/10 px-1.5 py-1 font-mono text-[10px] text-sky-200 hover:bg-sky-500/20 cursor-pointer"
            >
              Under Bunk
            </button>
          </div>
        </section>

        {/* Car 5 Subway Commuter Corridor & Forced-Open Conductor Cab */}
        <section className="space-y-2 border border-rose-400/30 bg-[#140e10] p-3">
          <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-rose-300">
            <span className="flex items-center gap-1.5">
              <Gauge className="h-3 w-3" />
              <span>Car 5 Subway Corridor & Cab</span>
            </span>
            <span>
              {cabSnapshot.finale.totalWeightOrScore}/50
            </span>
          </div>
          <div className="font-mono text-[10px] text-zinc-400">
            Projected: {FINALE_ENDINGS[finaleEval.projectedBranch].title}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onOpenCar5Desk(false)}
              className="border border-amber-400/50 bg-amber-500/10 py-1.5 font-mono text-[10px] text-amber-200 hover:bg-amber-500/20 cursor-pointer"
            >
              Enter Car 5 Subway
            </button>
            <button
              type="button"
              onClick={() => onOpenCar5Desk(true)}
              className="border border-emerald-400/50 bg-emerald-500/15 py-1.5 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
            >
              Car 5 + Unlock (≥50)
            </button>
          </div>
          <button
            type="button"
            onClick={onTriggerFinaleOverride}
            className="w-full border border-rose-400/60 bg-rose-500/15 py-1.5 font-mono text-[10px] text-rose-100 hover:bg-rose-500/25 cursor-pointer"
          >
            Test Narrative Finale Overlay
          </button>
        </section>

        {/* Omnidirectional Controls Legend */}
        <div className="border-t border-zinc-800 pt-2.5 font-mono text-[10px] leading-relaxed text-zinc-400">
          Drag 360° Look · WASD Move · Shift Sprint · Hold [C] Crouch · Double-Click or
          [E] Interact · [Space] Orbital Ring · [J] Journal · [P] Pause
        </div>
      </div>
    </aside>
  );
}
