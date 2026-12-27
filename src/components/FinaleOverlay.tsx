import { Home, RotateCcw } from 'lucide-react';
import { type GameState } from '../engine/gameReducer';

interface FinaleOverlayProps {
  state: GameState;
  onReturnHome: () => void;
  onReset: () => void;
}

export function FinaleOverlay({
  state,
  onReturnHome,
  onReset,
}: FinaleOverlayProps) {
  if (!state.finaleEnding || !state.flags.finaleOverlayVisible) return null;

  const journalsCollected = state.inventory.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="You Stopped the Train — Journey Complete"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#040609]/92 p-6 sm:p-10"
    >
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0c1016] text-zinc-100 shadow-[0_32px_96px_-16px_rgba(0,0,0,0.94)]">
        {/* Top warm brass hairline highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-amber-200/55 to-transparent"
        />

        <div className="px-8 pt-10 pb-8 sm:px-10 sm:pt-12 sm:pb-9">
          {/* Quiet unboxed metadata header */}
          <div className="flex flex-wrap items-center gap-x-2 text-xs font-medium tracking-wide text-amber-200/85">
            <span>Nightline 05</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span className="text-zinc-400">End of the Line</span>
          </div>

          {/* Primary Victory Headline */}
          <h1 className="mt-4 font-serif text-3xl font-semibold tracking-tight text-zinc-50 sm:text-4xl text-balance">
            The Train Has Stopped
          </h1>

          {/* Concise Atmospheric Epilogue */}
          <p className="mt-5 text-[15px] leading-relaxed text-zinc-300">
            The 5–10–24 override locked the air brakes down the entire consist.
            Steel shrieked against frozen rail until the headlights settled into
            stillness—and for the first time tonight, the loop did not pull you
            back to Car 01.
          </p>

          <p className="mt-3 text-sm leading-relaxed text-zinc-400">
            Outside the dark cab glass, the snow falls straight down in quiet
            air. You survived Nightline 05.
          </p>

          {/* Clean unboxed run summary metadata */}
          <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/[0.08] pt-5 text-xs text-zinc-400 tabular-nums">
            <span>5 of 5 Cars Cleared</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>Stop Code 5–10–24</span>
            <span aria-hidden="true" className="text-zinc-600">
              ·
            </span>
            <span>{journalsCollected} Items Recovered</span>
          </div>

          {/* Primary & Secondary Actions */}
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={onReset}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/[0.14] bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-zinc-200 transition-colors duration-150 hover:bg-white/[0.1] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Play Again</span>
            </button>
            <button
              type="button"
              onClick={onReturnHome}
              className="flex items-center justify-center gap-2 rounded-xl bg-amber-200 px-6 py-2.5 text-sm font-semibold text-zinc-950 transition-colors duration-150 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer whitespace-nowrap"
            >
              <Home className="h-4 w-4" />
              <span>Return to Home</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
