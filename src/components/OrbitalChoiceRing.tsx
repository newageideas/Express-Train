import {
  ORBITAL_DECISIONS,
  type ProjectedOrbitalOption,
} from '../engine/gameReducer';

interface OrbitalChoiceRingProps {
  decisionId: string | null;
  projectedOptions: ProjectedOrbitalOption[];
  onSelect: (decisionId: string, optionId: string) => void;
  onDismiss: () => void;
}

export function OrbitalChoiceRing({
  decisionId,
  projectedOptions,
  onSelect,
  onDismiss,
}: OrbitalChoiceRingProps) {
  if (!decisionId) return null;
  const decision = ORBITAL_DECISIONS[decisionId];
  if (!decision) return null;

  return (
    <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
      {/* Quiet top prompt indicating active 360° thought ring */}
      <div className="pointer-events-auto absolute top-5 left-1/2 -translate-x-1/2 flex items-center gap-4 border border-amber-200/30 bg-[#0d1016]/90 px-4 py-2 text-xs text-zinc-100">
        <span className="font-medium">{decision.prompt}</span>
        <span className="text-zinc-400">·</span>
        <span className="font-mono text-[11px] text-amber-200/80">
          Drag 360° to read orbiting thoughts
        </span>
        <button
          type="button"
          onClick={onDismiss}
          className="border border-white/20 px-2 py-0.5 text-[11px] text-zinc-300 hover:bg-white hover:text-zinc-950 transition-colors cursor-pointer"
        >
          Esc
        </button>
      </div>

      {/* Floating 3D-projected counterclockwise orbiting options */}
      {projectedOptions.map((item) => {
        if (!item.visible) {
          // Subtle peripheral edge compass chevron so player knows to turn 360°
          const rx = Math.cos(item.edgeAngleRad) * 42;
          const ry = Math.sin(item.edgeAngleRad) * 34;
          return (
            <div
              key={item.option.id}
              className="absolute left-1/2 top-1/2 font-mono text-[10px] text-amber-200/65"
              style={{
                transform: `translate3d(calc(-50% + ${rx}vw), calc(-50% + ${ry}vh), 0)`,
              }}
            >
              ◆
            </div>
          );
        }

        return (
          <button
            key={item.option.id}
            type="button"
            onClick={() => onSelect(decision.id, item.option.id)}
            className={`pointer-events-auto absolute left-0 top-0 w-64 text-left border px-3.5 py-2.5 transition-colors cursor-pointer ${
              item.isCenterFocused
                ? 'border-amber-200/85 bg-[#12161f]/95 text-zinc-50'
                : 'border-white/25 bg-[#0c0f15]/88 text-zinc-200 hover:border-amber-200/75'
            }`}
            style={{
              opacity: item.opacity,
              transform: `translate3d(${item.screenX}px, ${item.screenY}px, 0) translate(-50%, -50%) scale(${item.scale})`,
            }}
          >
            <div className="text-xs font-semibold leading-snug">
              {item.option.label}
            </div>
            <div className="mt-1 font-mono text-[10px] text-zinc-400">
              {item.option.subtext}
            </div>
          </button>
        );
      })}
    </div>
  );
}
