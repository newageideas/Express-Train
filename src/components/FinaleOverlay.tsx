import { RotateCcw, ShieldCheck, Eye, X } from 'lucide-react';
import {
  FINALE_ENDINGS,
  computeFinaleEvaluation,
  type GameState,
} from '../engine/gameReducer';

interface FinaleOverlayProps {
  state: GameState;
  onDismiss: () => void;
  onReset: () => void;
}

export function FinaleOverlay({
  state,
  onDismiss,
  onReset,
}: FinaleOverlayProps) {
  if (!state.finaleEnding || !state.flags.finaleOverlayVisible) return null;

  const ending = FINALE_ENDINGS[state.finaleEnding];
  const evalFin = computeFinaleEvaluation(state);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#06080c]/88 p-4 sm:p-8">
      <div className="w-full max-w-2xl border border-zinc-700 bg-[#0d1117] text-zinc-100 shadow-2xl">
        <div className="flex items-start justify-between border-b border-zinc-800 px-6 py-4">
          <div>
            <div className="font-mono text-[10px] uppercase tracking-widest text-amber-300">
              Car 05 · Engine / Command Cab Resolution
            </div>
            <h2 className="mt-1 text-base font-semibold text-zinc-50">
              {ending.title}
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-zinc-400">
              {ending.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            aria-label="Continue inspecting cab"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Combinatorial 5-Car Score Summary */}
        <div className="grid grid-cols-4 gap-2 border-b border-zinc-800 bg-[#0a0d12] px-6 py-3 font-mono text-[11px]">
          <div>
            <div className="text-[10px] text-zinc-500">CONSIST TOTAL</div>
            <div className="font-semibold text-emerald-400">
              {evalFin.totalScore} / {evalFin.threshold}
            </div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-500">INTEL WEIGHT</div>
            <div className="text-zinc-200">+{evalFin.intelScore}</div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-500">TOOL / KEY</div>
            <div className="text-zinc-200">+{evalFin.mechanicalScore}</div>
          </div>
          <div>
            <div className="text-[10px] text-zinc-500">BOILER VALVES</div>
            <div className="text-zinc-200">+{evalFin.valveBonus}</div>
          </div>
        </div>

        {/* Dual-Layer World-Fact vs Perceived Epilogue */}
        <div className="grid grid-cols-1 divide-y divide-zinc-800 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <div className="p-5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>World-Fact Epilogue</span>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-zinc-200">
              {ending.worldFactEpilogue}
            </p>
          </div>
          <div className="bg-[#121016] p-5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-300">
              <Eye className="h-3.5 w-3.5" />
              <span>Perceived Epilogue</span>
            </div>
            <p className="mt-2.5 text-xs italic leading-relaxed text-amber-100/90">
              “{ending.perceivedEpilogue}”
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-zinc-800 px-6 py-3.5">
          <button
            type="button"
            onClick={onDismiss}
            className="border border-zinc-700 bg-zinc-900 px-4 py-1.5 font-mono text-xs text-zinc-200 hover:border-zinc-500 cursor-pointer"
          >
            Inspect Command Cab
          </button>
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 border border-amber-300/80 bg-amber-500/15 px-4 py-1.5 font-mono text-xs text-amber-100 hover:bg-amber-500/25 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset 5-Car Run</span>
          </button>
        </div>
      </div>
    </div>
  );
}
