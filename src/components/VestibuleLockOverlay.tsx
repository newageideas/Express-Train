import { useEffect, useRef } from 'react';
import { Flame, Lock, Unlock, X } from 'lucide-react';
import { CAR2_CLUES } from '../car2Props';
import { COLD_STRAIN_THRESHOLD_C } from '../car2Engine';
import { renderVestibuleLockCanvas } from '../car2Renderer';
import type { Car2State, ChoiceAction, PressureValveState } from '../state';

interface VestibuleLockOverlayProps {
  state: Car2State;
  frameTick: number;
  onDispatch: (action: ChoiceAction) => void;
}

const VALVE_STATES: PressureValveState[] = ['closed', 'bleed', 'open'];

export function VestibuleLockOverlay({
  state,
  frameTick,
  onDispatch,
}: VestibuleLockOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lock = state.vestibuleLock;
  const env = state.environment;

  const hasLamp = state.inventory.includes('oil_lamp');
  const hasSpirits = state.inventory.includes('spirit_decanter');
  const canDeIce = hasLamp && hasSpirits;
  const coldStrain =
    env.ambientTempC < COLD_STRAIN_THRESHOLD_C && lock.deIcedTurnsRemaining <= 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderVestibuleLockCanvas(ctx, state, frameTick);
  }, [state, frameTick]);

  // Map discovered clues to dial hints (0, 1, 2)
  const knownDialDigit = (dialIndex: 0 | 1 | 2): number | null => {
    for (const cid of lock.cluesFound) {
      const def = CAR2_CLUES[cid];
      if (def.dialHint && def.dialHint.dialIndex === dialIndex) {
        return def.dialHint.digit;
      }
    }
    return null;
  };

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-[#090a0c]/88 p-4"
      role="dialog"
      aria-label="Vestibule Bulkhead Lock Mechanism"
    >
      <div className="w-full max-w-2xl border border-[#e8e4d9]/40 bg-[#0d0f13] text-[#e8e4d9]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#e8e4d9]/20 px-5 py-3.5">
          <div className="flex items-center gap-3">
            {lock.unlocked ? (
              <Unlock className="h-4 w-4 text-[#e8e4d9]" />
            ) : (
              <Lock className="h-4 w-4 text-[#e8e4d9]" />
            )}
            <div>
              <h2 className="text-sm font-semibold tracking-wide">
                Forward Vestibule Bulkhead Lock
              </h2>
              <p className="font-mono text-xs text-[#e8e4d9]/65">
                {env.ambientTempC.toFixed(1)}°C · Noise {env.noiseLevel}/100 · Failed Attempts {lock.failedAttempts}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onDispatch({ type: 'CLOSE_LOCK_OVERLAY' })}
            className="flex items-center gap-1.5 border border-[#e8e4d9]/25 px-3 py-1.5 text-xs font-medium hover:bg-[#e8e4d9] hover:text-[#090a0c] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Close
          </button>
        </div>

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-5 p-5">
          {/* Left: 1-bit Close-Up Canvas + Thermal Status */}
          <div className="md:col-span-6 flex flex-col gap-3">
            <div className="border border-[#e8e4d9]/30 bg-[#090a0c]">
              <canvas
                ref={canvasRef}
                width={320}
                height={176}
                className="block w-full h-auto"
                style={{ imageRendering: 'pixelated' }}
              />
            </div>

            {/* Stage 1: Thermal Status & De-Icing */}
            <div className="border border-[#e8e4d9]/20 bg-[#111318] p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#e8e4d9]/75">
                  01. Thermal Clearance
                </span>
                <span className="font-mono font-semibold">
                  {lock.isFrozenShut
                    ? 'SEIZED (< 0°C)'
                    : lock.deIcedTurnsRemaining > 0
                      ? `WARMED (${lock.deIcedTurnsRemaining}T)`
                      : 'CLEAR (>= 0°C)'}
                </span>
              </div>

              {coldStrain && (
                <p className="mt-2 font-mono text-[11px] leading-snug text-[#e8e4d9]/90 border-t border-[#e8e4d9]/15 pt-2">
                  Cold-Strain Active (&lt; -6°C): Fine-motor dial and valve turns incur +6 noise fumble until warmed.
                </p>
              )}

              {lock.isFrozenShut && !lock.unlocked && (
                <button
                  type="button"
                  disabled={!canDeIce}
                  onClick={() => onDispatch({ type: 'LOCK_DEICE' })}
                  className={`mt-2.5 flex w-full items-center justify-center gap-2 border px-3 py-2 text-xs font-semibold transition-colors ${
                    canDeIce
                      ? 'border-[#e8e4d9] bg-[#e8e4d9] text-[#090a0c] hover:bg-[#e8e4d9]/90 cursor-pointer'
                      : 'border-[#e8e4d9]/20 bg-transparent text-[#e8e4d9]/40 cursor-not-allowed'
                  }`}
                >
                  <Flame className="h-3.5 w-3.5" />
                  {canDeIce
                    ? 'Warm Bolt (Oil Lamp + Spirits)'
                    : 'Need Oil Lamp (Booth B) + Spirits (Shelf)'}
                </button>
              )}
            </div>
          </div>

          {/* Right: Stage 2 (Pressure Valve), Stage 3 (Brass Dials), and Deadbolt Throw */}
          <div className="md:col-span-6 flex flex-col justify-between gap-4">
            {/* Stage 2: Pressure Valve */}
            <div className="border border-[#e8e4d9]/20 bg-[#111318] p-3">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="font-medium text-[#e8e4d9]/75">
                  02. Pneumatic Pressure Valve
                </span>
                <span className="font-mono text-[11px] text-[#e8e4d9]/70">
                  {lock.pressureValve === 'bleed' ? 'Vacuum Released' : 'Pressurized'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {VALVE_STATES.map((valve) => {
                  const active = lock.pressureValve === valve;
                  return (
                    <button
                      key={valve}
                      type="button"
                      disabled={lock.unlocked}
                      onClick={() => onDispatch({ type: 'LOCK_SET_VALVE', valve })}
                      className={`py-2 text-xs font-mono uppercase tracking-wider border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#e8e4d9] bg-[#e8e4d9] text-[#090a0c] font-semibold'
                          : 'border-[#e8e4d9]/25 text-[#e8e4d9]/80 hover:border-[#e8e4d9]/70'
                      }`}
                    >
                      {valve}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Stage 3: Brass Dials */}
            <div className="border border-[#e8e4d9]/20 bg-[#111318] p-3">
              <div className="flex items-center justify-between text-xs mb-2.5">
                <span className="font-medium text-[#e8e4d9]/75">
                  03. Brass Combination Dials
                </span>
                <span className="font-mono text-[11px] text-[#e8e4d9]/65">
                  Clues {lock.cluesFound.filter((c) => CAR2_CLUES[c].dialHint).length}/3
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {([0, 1, 2] as const).map((idx) => {
                  const known = knownDialDigit(idx);
                  const roman = idx === 0 ? 'Dial I' : idx === 1 ? 'Dial II' : 'Dial III';
                  return (
                    <div
                      key={idx}
                      className="flex flex-col items-center border border-[#e8e4d9]/20 bg-[#090a0c] p-2"
                    >
                      <span className="font-mono text-[10px] text-[#e8e4d9]/55">
                        {roman}
                      </span>
                      <button
                        type="button"
                        disabled={lock.unlocked}
                        onClick={() =>
                          onDispatch({
                            type: 'LOCK_STEP_DIAL',
                            dialIndex: idx,
                            delta: 1,
                          })
                        }
                        className="mt-1 w-full border border-[#e8e4d9]/20 py-0.5 font-mono text-xs hover:bg-[#e8e4d9] hover:text-[#090a0c] transition-colors cursor-pointer"
                        aria-label={`Increment ${roman}`}
                      >
                        +
                      </button>
                      <span className="my-1.5 font-mono text-2xl font-semibold tabular-nums">
                        {lock.brassDials[idx]}
                      </span>
                      <button
                        type="button"
                        disabled={lock.unlocked}
                        onClick={() =>
                          onDispatch({
                            type: 'LOCK_STEP_DIAL',
                            dialIndex: idx,
                            delta: -1,
                          })
                        }
                        className="w-full border border-[#e8e4d9]/20 py-0.5 font-mono text-xs hover:bg-[#e8e4d9] hover:text-[#090a0c] transition-colors cursor-pointer"
                        aria-label={`Decrement ${roman}`}
                      >
                        −
                      </button>
                      <span className="mt-1.5 font-mono text-[10px] text-[#e8e4d9]/55">
                        {known !== null ? `Clue: ${known}` : 'Clue: ?'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Deadbolt Action / Transition */}
            {lock.unlocked ? (
              <button
                type="button"
                onClick={() => onDispatch({ type: 'ENTER_CAR_3' })}
                className="w-full border border-[#e8e4d9] bg-[#e8e4d9] py-2.5 text-xs font-semibold tracking-wide text-[#090a0c] hover:bg-[#e8e4d9]/90 transition-colors cursor-pointer"
              >
                Unlatch Bulkhead &amp; Enter Car 3
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onDispatch({ type: 'LOCK_THROW_DEADBOLT' })}
                className="w-full border border-[#e8e4d9] bg-[#e8e4d9] py-2.5 text-xs font-semibold tracking-wide text-[#090a0c] hover:bg-[#e8e4d9]/90 transition-colors cursor-pointer"
              >
                Throw Heavy Deadbolt
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
