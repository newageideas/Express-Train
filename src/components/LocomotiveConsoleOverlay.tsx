import { X, Volume2, Sun, Wind, ShieldAlert, Unlink } from 'lucide-react';
import {
  type CabSimulationSnapshot,
  type ReverserPosition,
  type TrainBrakeMode,
  type TransitionController,
} from '../engine/TransitionController';

interface LocomotiveConsoleOverlayProps {
  open: boolean;
  snapshot: CabSimulationSnapshot;
  controller: TransitionController;
  inventoryCount: number;
  onClose: () => void;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function valueToAngle(value: number, min: number, max: number, startDeg = -132, endDeg = 132): number {
  const t = clamp((value - min) / (max - min), 0, 1);
  return startDeg + t * (endDeg - startDeg);
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const start = polarToCartesian(cx, cy, r, endDeg);
  const end = polarToCartesian(cx, cy, r, startDeg);
  const largeArc = endDeg - startDeg <= 180 ? '0' : '1';
  return `M ${start.x.toFixed(1)} ${start.y.toFixed(1)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

function AnalogDial({
  label,
  unit,
  value,
  min,
  max,
  majorStep,
  redStart,
  redEnd,
  amberStart,
  amberEnd,
  parchment = false,
  secondaryValue,
  secondaryLabel,
  subReadout,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  majorStep: number;
  redStart?: number;
  redEnd?: number;
  amberStart?: number;
  amberEnd?: number;
  parchment?: boolean;
  secondaryValue?: number;
  secondaryLabel?: string;
  subReadout?: string;
}) {
  const cx = 74;
  const cy = 74;
  const r = 56;
  const angle = valueToAngle(value, min, max);
  const secAngle = secondaryValue !== undefined ? valueToAngle(secondaryValue, min, max) : null;

  const ticks: { val: number; major: boolean }[] = [];
  const minorStep = majorStep / 2;
  for (let v = min; v <= max + 0.001; v += minorStep) {
    const isMajor = Math.abs(((v - min) % majorStep)) < 0.01 || Math.abs(((v - min) % majorStep) - majorStep) < 0.01;
    ticks.push({ val: Math.round(v), major: isMajor });
  }

  const faceBg = parchment ? '#e6d8b5' : '#11151b';
  const tickColor = parchment ? '#272017' : '#d6cbb8';
  const textColor = parchment ? '#241c13' : '#e6dcc8';
  const subColor = parchment ? '#5c4b34' : '#8a929e';

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 148 148" className="h-[132px] w-[132px] sm:h-[144px] sm:w-[144px]">
        <defs>
          <linearGradient id={`brass-${label.replace(/\s+/g, '')}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c9a55c" />
            <stop offset="48%" stopColor="#6e5326" />
            <stop offset="100%" stopColor="#b58d46" />
          </linearGradient>
          <linearGradient id={`glass-${label.replace(/\s+/g, '')}`} x1="0%" y1="0%" x2="70%" y2="85%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.22" />
            <stop offset="38%" stopColor="#ffffff" stopOpacity="0.04" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.16" />
          </linearGradient>
        </defs>

        {/* Cast-steel housing ring & aged brass bezel */}
        <circle cx={cx} cy={cy} r={71} fill="#0a0d12" stroke="#2c333d" strokeWidth="2" />
        <circle cx={cx} cy={cy} r={66} fill={`url(#brass-${label.replace(/\s+/g, '')})`} />
        <circle cx={cx} cy={cy} r={60.5} fill={faceBg} stroke="#1a1610" strokeWidth="1.5" />

        {/* Colored operating arcs */}
        {amberStart !== undefined && amberEnd !== undefined && (
          <path
            d={describeArc(cx, cy, r - 4, valueToAngle(amberStart, min, max), valueToAngle(amberEnd, min, max))}
            fill="none"
            stroke="#d97706"
            strokeWidth="4.5"
            strokeOpacity="0.85"
          />
        )}
        {redStart !== undefined && redEnd !== undefined && (
          <path
            d={describeArc(cx, cy, r - 4, valueToAngle(redStart, min, max), valueToAngle(redEnd, min, max))}
            fill="none"
            stroke="#b91c1c"
            strokeWidth="4.5"
            strokeOpacity="0.9"
          />
        )}

        {/* Graduated scale ticks & numerals */}
        {ticks.map((tk, idx) => {
          const deg = valueToAngle(tk.val, min, max);
          const pOuter = polarToCartesian(cx, cy, r, deg);
          const pInner = polarToCartesian(cx, cy, tk.major ? r - 9 : r - 5, deg);
          const pLbl = polarToCartesian(cx, cy, r - 18, deg);
          return (
            <g key={idx}>
              <line
                x1={pOuter.x}
                y1={pOuter.y}
                x2={pInner.x}
                y2={pInner.y}
                stroke={tickColor}
                strokeWidth={tk.major ? 1.6 : 0.9}
                strokeOpacity={tk.major ? 0.92 : 0.55}
              />
              {tk.major && (
                <text
                  x={pLbl.x}
                  y={pLbl.y + 3}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize="8.5"
                  fontFamily="ui-monospace, SFMono-Regular, monospace"
                  fontWeight="600"
                >
                  {tk.val}
                </text>
              )}
            </g>
          );
        })}

        {/* Dial title & unit */}
        <text
          x={cx}
          y={cy - 17}
          textAnchor="middle"
          fill={subColor}
          fontSize="7.2"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
          letterSpacing="0.8"
        >
          {label.toUpperCase()}
        </text>
        <text
          x={cx}
          y={cy + 27}
          textAnchor="middle"
          fill={subColor}
          fontSize="7.5"
          fontFamily="ui-monospace, SFMono-Regular, monospace"
        >
          {unit}
        </text>

        {/* Mechanical drum sub-readout (odometer / dual-needle label) */}
        {subReadout && (
          <g>
            <rect
              x={cx - 28}
              y={cy + 33}
              width={56}
              height={14}
              rx={1.5}
              fill={parchment ? '#1c1813' : '#06080c'}
              stroke="#5c4a2b"
              strokeWidth="0.9"
            />
            <text
              x={cx}
              y={cy + 42.5}
              textAnchor="middle"
              fill="#f4e6c1"
              fontSize="8"
              fontFamily="ui-monospace, SFMono-Regular, monospace"
            >
              {subReadout}
            </text>
          </g>
        )}

        {/* Secondary needle (Main Reservoir red needle on Dual-Needle Air Gauge) */}
        {secAngle !== null && (
          <g transform={`rotate(${secAngle.toFixed(2)} ${cx} ${cy})`}>
            <polygon
              points={`${cx - 1.6},${cy + 11} ${cx + 1.6},${cy + 11} ${cx + 0.5},${cy - 45} ${cx - 0.5},${cy - 45}`}
              fill="#dc2626"
            />
          </g>
        )}

        {/* Primary spring-damped needle */}
        <g transform={`rotate(${angle.toFixed(2)} ${cx} ${cy})`}>
          <polygon
            points={`${cx - 2.2},${cy + 14} ${cx + 2.2},${cy + 14} ${cx + 0.7},${cy - 49} ${cx - 0.7},${cy - 49}`}
            fill={parchment ? '#181410' : '#f4e6c1'}
          />
          <circle cx={cx} cy={cy} r={6.5} fill="#8a6c35" stroke="#1b150c" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r={2.3} fill="#d6b46d" />
        </g>

        {/* Subtle convex glass specular sweep */}
        <circle cx={cx} cy={cy} r={60} fill={`url(#glass-${label.replace(/\s+/g, '')})`} pointerEvents="none" />
      </svg>
      {secondaryLabel && (
        <div className="mt-0.5 font-mono text-[10px] tracking-wide text-zinc-400">
          {secondaryLabel}
        </div>
      )}
    </div>
  );
}

const BRAKE_MODES: TrainBrakeMode[] = ['RELEASE', 'LAP', 'SERVICE', 'EMERGENCY'];
const REVERSER_POSITIONS: ReverserPosition[] = ['REVERSE', 'NEUTRAL', 'FORWARD'];

export function LocomotiveConsoleOverlay({
  open,
  snapshot,
  controller,
  inventoryCount,
  onClose,
}: LocomotiveConsoleOverlayProps) {
  if (!open) return null;

  const { finale } = snapshot;
  const codeLeftMatch = finale.codeLeft === 10;
  const codeRightMatch = finale.codeRight === 5;
  const hasFullLoad = finale.totalWeightOrScore >= finale.threshold;

  return (
    <div
      role="dialog"
      aria-label="Car 5 Locomotive Instrument Console"
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col border-t-2 border-[#7c6133] bg-[#0e1217] text-zinc-100 shadow-[0_-18px_50px_rgba(0,0,0,0.92)]"
    >
      {/* Brushed Brass & Riveted Iron Console Top Rail */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 bg-[#151a22] px-4 py-2">
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#dfb86d]">
            Engine Cab · Control Desk 05
          </span>
          <span className="hidden sm:inline font-mono text-[11px] text-zinc-400">
            {snapshot.lastNotice}
          </span>
        </div>

        <div className="flex items-center gap-3">
          <div className="font-mono text-[11px] text-zinc-300">
            LOAD SUM:{' '}
            <span className={hasFullLoad ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
              {finale.totalWeightOrScore} / {finale.threshold}
            </span>{' '}
            <span className="text-zinc-500">({inventoryCount} items)</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 border border-zinc-600 bg-[#1c232d] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-zinc-200 hover:border-[#dfb86d] hover:text-[#f5d896] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Step Back [Esc]
          </button>
        </div>
      </div>

      {/* Main Instrument Panel: Upper Analog Dials + Lower Mechanical Levers & Finale Interlock */}
      <div className="mx-auto grid w-full max-w-[1380px] grid-cols-1 gap-3 px-4 py-3 lg:grid-cols-12">
        {/* LEFT + CENTER (7 cols): 4 Spring-Damped Analog Dials + Mechanical Levers */}
        <div className="flex flex-col gap-3 lg:col-span-7">
          {/* 4 Primary Photorealistic Analog Dials */}
          <div className="grid grid-cols-2 gap-2 border border-zinc-800 bg-[#0a0d12] px-3 py-2.5 sm:grid-cols-4">
            <AnalogDial
              label="Speed"
              unit="KM/H"
              value={snapshot.needleSpeed}
              min={0}
              max={120}
              majorStep={20}
              redStart={95}
              redEnd={120}
              subReadout={`${snapshot.odometerKm.toFixed(1)} KM`}
            />
            <AnalogDial
              label="Traction"
              unit="AMPS"
              value={snapshot.needleAmps}
              min={-200}
              max={600}
              majorStep={200}
              amberStart={-200}
              amberEnd={0}
              redStart={460}
              redEnd={600}
              subReadout={`${Math.round(snapshot.tractionAmps)} A`}
            />
            <AnalogDial
              label="Boiler Chest"
              unit="PSI"
              value={snapshot.needleBoilerPsi}
              min={0}
              max={250}
              majorStep={50}
              redStart={215}
              redEnd={250}
              parchment
              subReadout={`${Math.round(snapshot.boilerPsi)} PSI`}
            />
            <AnalogDial
              label="Air Brake"
              unit="PIPE / RES"
              value={snapshot.needleBrakePipePsi}
              secondaryValue={snapshot.needleReservoirPsi}
              min={0}
              max={140}
              majorStep={20}
              redStart={0}
              redEnd={50}
              subReadout={`${Math.round(snapshot.brakePipePsi)}/${Math.round(snapshot.mainReservoirPsi)}`}
              secondaryLabel="Ivory: Pipe · Red: Main Res"
            />
          </div>

          {/* Mechanical Throttle, Reverser, Train Brake & Auxiliary Switches */}
          <div className="grid grid-cols-1 gap-2.5 border border-zinc-800 bg-[#12171f] p-3 sm:grid-cols-12">
            {/* Throttle Quadrant IDLE..N8 */}
            <div className="sm:col-span-5">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <span>Throttle Quadrant</span>
                <span className="text-[#dfb86d]">
                  {snapshot.throttleNotch === 0 ? 'IDLE' : `NOTCH N${snapshot.throttleNotch}`}
                </span>
              </div>
              <div className="grid grid-cols-9 gap-1">
                {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                  const active = snapshot.throttleNotch === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => controller.setThrottleNotch(n)}
                      className={`border py-1.5 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'border-[#e8c274] bg-[#7c5d26] text-[#fff6df]'
                          : 'border-zinc-700 bg-[#0b0f15] text-zinc-400 hover:border-zinc-500 hover:text-zinc-200'
                      }`}
                    >
                      {n === 0 ? 'ID' : n}
                    </button>
                  );
                })}
              </div>

              {/* Interlocked Reverser */}
              <div className="mt-2.5 flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                  Reverser {snapshot.throttleNotch !== 0 ? '(Interlocked)' : ''}
                </span>
                <div className="flex gap-1">
                  {REVERSER_POSITIONS.map((pos) => {
                    const active = snapshot.reverser === pos;
                    const short = pos === 'FORWARD' ? 'FWD' : pos === 'NEUTRAL' ? 'N' : 'REV';
                    return (
                      <button
                        key={pos}
                        type="button"
                        onClick={() => controller.setReverser(pos)}
                        className={`border px-2.5 py-1 font-mono text-[10px] font-semibold cursor-pointer ${
                          active
                            ? 'border-amber-300 bg-amber-600/35 text-amber-100'
                            : 'border-zinc-700 bg-[#0b0f15] text-zinc-400 hover:border-zinc-500'
                        }`}
                      >
                        {short}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Train Air Brake & Independent Brake */}
            <div className="sm:col-span-4 border-t border-zinc-800 pt-2 sm:border-t-0 sm:border-l sm:pl-3 sm:pt-0">
              <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <span>Train Air Brake</span>
                <span className={snapshot.trainBrakeMode === 'EMERGENCY' ? 'text-red-400' : 'text-zinc-200'}>
                  {snapshot.trainBrakeMode}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {BRAKE_MODES.map((m) => {
                  const active = snapshot.trainBrakeMode === m;
                  const isEmerg = m === 'EMERGENCY';
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => controller.setTrainBrakeMode(m)}
                      className={`border py-1 font-mono text-[10px] font-semibold cursor-pointer ${
                        active
                          ? isEmerg
                            ? 'border-red-400 bg-red-700/75 text-white'
                            : 'border-amber-300 bg-amber-600/35 text-amber-100'
                          : 'border-zinc-700 bg-[#0b0f15] text-zinc-400 hover:border-zinc-500'
                      }`}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>

              <div className="mt-2">
                <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
                  <span>INDEP. BRAKE</span>
                  <span>{Math.round(snapshot.independentBrake * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(snapshot.independentBrake * 100)}
                  onChange={(e) => controller.setIndependentBrake(Number(e.target.value) / 100)}
                  className="mt-1 h-1.5 w-full accent-[#d4a853] cursor-pointer"
                />
              </div>
            </div>

            {/* Brass Auxiliary Toggle Switches */}
            <div className="sm:col-span-3 flex flex-col justify-between gap-1.5 border-t border-zinc-800 pt-2 sm:border-t-0 sm:border-l sm:pl-3 sm:pt-0">
              <button
                type="button"
                onClick={() => controller.toggleHeadlamp()}
                className={`flex items-center justify-between border px-2 py-1 font-mono text-[10px] cursor-pointer ${
                  snapshot.headlampOn
                    ? 'border-amber-300/80 bg-amber-500/20 text-amber-100'
                    : 'border-zinc-700 bg-[#0b0f15] text-zinc-400'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Sun className="h-3 w-3" /> HEADLAMP
                </span>
                <span>{snapshot.headlampOn ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => controller.toggleSanding()}
                className={`flex items-center justify-between border px-2 py-1 font-mono text-[10px] cursor-pointer ${
                  snapshot.sandingOn
                    ? 'border-amber-300/80 bg-amber-500/20 text-amber-100'
                    : 'border-zinc-700 bg-[#0b0f15] text-zinc-400'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Wind className="h-3 w-3" /> SANDING
                </span>
                <span>{snapshot.sandingOn ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onMouseDown={() => controller.setHornActive(true)}
                onMouseUp={() => controller.setHornActive(false)}
                onMouseLeave={() => controller.setHornActive(false)}
                onTouchStart={() => controller.setHornActive(true)}
                onTouchEnd={() => controller.setHornActive(false)}
                className={`flex items-center justify-between border px-2 py-1 font-mono text-[10px] cursor-pointer ${
                  snapshot.hornActive
                    ? 'border-red-400 bg-red-600/40 text-white'
                    : 'border-zinc-700 bg-[#0b0f15] text-zinc-300 hover:border-zinc-500'
                }`}
              >
                <span className="flex items-center gap-1.5">
                  <Volume2 className="h-3 w-3" /> AIR HORN
                </span>
                <span>HOLD</span>
              </button>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): ALCOVE COMBINATION INTERLOCK (10 / 5) + GUARDED FINALE SWITCHES */}
        <div className="flex flex-col justify-between gap-2.5 border border-[#6e5429] bg-[#10141b] p-3 lg:col-span-5">
          {/* Diegetic Brass Combination Code Tumblers (Matched to Left "10" & Right "5" Dark Alcoves) */}
          <div>
            <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#dfb86d]">
                Conductor Interlock · Alcove Code
              </span>
              <span
                className={`font-mono text-[10px] font-semibold uppercase ${
                  finale.codeVerified ? 'text-emerald-400' : 'text-zinc-400'
                }`}
              >
                {finale.codeVerified ? 'VERIFIED 10 - 5' : 'LOCKED'}
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2.5">
              {/* Left Wall Alcove Tumbler (Target: 10) */}
              <div className="border border-zinc-700 bg-[#090c11] p-2">
                <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-400">
                  Left Wall Alcove
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <button
                    type="button"
                    disabled={finale.codeVerified}
                    onClick={() =>
                      controller.setCombinationCode((finale.codeLeft + 15) % 16, finale.codeRight)
                    }
                    className="h-8 w-8 border border-zinc-700 bg-[#151b24] font-mono text-sm text-zinc-200 hover:border-[#dfb86d] disabled:opacity-40 cursor-pointer"
                  >
                    -
                  </button>
                  <span
                    className={`font-mono text-xl font-bold tabular-nums ${
                      codeLeftMatch ? 'text-[#ff574d]' : 'text-[#f2e5c6]'
                    }`}
                  >
                    {String(finale.codeLeft).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    disabled={finale.codeVerified}
                    onClick={() =>
                      controller.setCombinationCode((finale.codeLeft + 1) % 16, finale.codeRight)
                    }
                    className="h-8 w-8 border border-zinc-700 bg-[#151b24] font-mono text-sm text-zinc-200 hover:border-[#dfb86d] disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Right Wall Alcove Tumbler (Target: 5) */}
              <div className="border border-zinc-700 bg-[#090c11] p-2">
                <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-400">
                  Right Wall Alcove
                </div>
                <div className="mt-1.5 flex items-center justify-between">
                  <button
                    type="button"
                    disabled={finale.codeVerified}
                    onClick={() =>
                      controller.setCombinationCode(finale.codeLeft, (finale.codeRight + 15) % 16)
                    }
                    className="h-8 w-8 border border-zinc-700 bg-[#151b24] font-mono text-sm text-zinc-200 hover:border-[#dfb86d] disabled:opacity-40 cursor-pointer"
                  >
                    -
                  </button>
                  <span
                    className={`font-mono text-xl font-bold tabular-nums ${
                      codeRightMatch ? 'text-[#3cf0ff]' : 'text-[#f2e5c6]'
                    }`}
                  >
                    {String(finale.codeRight).padStart(2, '0')}
                  </span>
                  <button
                    type="button"
                    disabled={finale.codeVerified}
                    onClick={() =>
                      controller.setCombinationCode(finale.codeLeft, (finale.codeRight + 1) % 16)
                    }
                    className="h-8 w-8 border border-zinc-700 bg-[#151b24] font-mono text-sm text-zinc-200 hover:border-[#dfb86d] disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Live Combinatorial Readout Strip */}
            <div
              className={`mt-2 border px-2.5 py-1.5 font-mono text-[10px] leading-snug ${
                snapshot.lampCrimsonFault
                  ? 'border-red-500/80 bg-red-950/50 text-red-200'
                  : finale.finaleUnlocked
                    ? 'border-emerald-600/60 bg-emerald-950/35 text-emerald-200'
                    : 'border-zinc-800 bg-[#090c11] text-amber-200/90'
              }`}
            >
              {finale.readoutText}
            </div>
          </div>

          {/* Guarded Finale Switches (Brass Safety Covers Flip Open on Code 10-5 Verification) */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => controller.triggerEmergencyBrakeOverride()}
              className={`flex flex-col items-start justify-between border-2 p-2.5 text-left transition-colors cursor-pointer ${
                finale.brakeEngaged
                  ? 'border-red-400 bg-red-900/70 text-white'
                  : finale.safetyCoversOpen
                    ? 'border-red-600/90 bg-[#2a1114] text-red-100 hover:bg-red-900/55'
                    : 'border-zinc-700 bg-[#161a21] text-zinc-500'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <ShieldAlert className="h-4 w-4 text-red-400" />
                <span className="font-mono text-[9px] uppercase">
                  {finale.brakeEngaged
                    ? 'ENGAGED'
                    : finale.safetyCoversOpen
                      ? 'GUARD OPEN'
                      : 'COVER LOCKED'}
                </span>
              </div>
              <div className="mt-2 font-mono text-[11px] font-bold uppercase leading-tight">
                Emergency Brake Override
              </div>
            </button>

            <button
              type="button"
              onClick={() => controller.triggerDecoupleRearCars()}
              className={`flex flex-col items-start justify-between border-2 p-2.5 text-left transition-colors cursor-pointer ${
                finale.rearCarsDecoupled
                  ? 'border-amber-300 bg-amber-800/65 text-amber-50'
                  : finale.safetyCoversOpen
                    ? 'border-amber-600/90 bg-[#241c0f] text-amber-100 hover:bg-amber-900/45'
                    : 'border-zinc-700 bg-[#161a21] text-zinc-500'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <Unlink className="h-4 w-4 text-amber-300" />
                <span className="font-mono text-[9px] uppercase">
                  {finale.rearCarsDecoupled
                    ? 'DECOUPLED'
                    : finale.safetyCoversOpen
                      ? 'GUARD OPEN'
                      : 'COVER LOCKED'}
                </span>
              </div>
              <div className="mt-2 font-mono text-[11px] font-bold uppercase leading-tight">
                Decouple Rear Cars
              </div>
            </button>
          </div>

          {/* Brass Indicator Lamps & One-Shot Car 3 Standstill Hold Progress */}
          <div className="border-t border-zinc-800 pt-2">
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className={snapshot.lampAmberDecoupleReady ? 'text-amber-300' : 'text-zinc-600'}>
                [DECOUPLE READY]
              </span>
              <span className={snapshot.lampGreenSafeStop ? 'text-emerald-400' : 'text-zinc-600'}>
                [SAFE STOP]
              </span>
              <span className={snapshot.lampCrimsonFault ? 'text-red-400' : 'text-zinc-600'}>
                [FAULT]
              </span>
            </div>

            {snapshot.transitionState !== 'IDLE' && (
              <div className="mt-1.5">
                <div className="flex items-center justify-between font-mono text-[10px] text-amber-200">
                  <span>
                    {snapshot.transitionState === 'DECELERATING'
                      ? `DECELERATING (${snapshot.currentSpeed.toFixed(1)} KM/H)`
                      : snapshot.transitionState === 'HOLDING_STOP'
                        ? 'HOLDING STANDSTILL FOR DOOR RELEASE...'
                        : 'CAR 3 SIDE DOOR TRANSITION LOCKED IN'}
                  </span>
                  <span>{Math.round(snapshot.stopHoldProgress * 100)}%</span>
                </div>
                <div className="mt-1 h-1.5 w-full bg-zinc-900 border border-zinc-700">
                  <div
                    className="h-full bg-[#dfb86d] transition-all duration-100"
                    style={{ width: `${Math.round(snapshot.stopHoldProgress * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
