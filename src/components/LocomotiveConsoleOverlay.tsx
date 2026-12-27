import { useCallback, useEffect, useRef, useState } from 'react';
import { X, Volume2, Sun, Wind, OctagonAlert, Delete, CornerDownLeft } from 'lucide-react';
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
  onPlayKeyBeep?: (digit: string) => void;
  onStopCodeVictory?: () => void;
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

/**
 * Checks whether 3 numeric tokens match {5, 10, 24} in ANY order.
 */
function matchesSet51024(slots: string[]): boolean {
  if (slots.length !== 3 || slots.some((s) => s.trim() === '')) return false;
  const nums = slots.map((s) => Number.parseInt(s, 10)).sort((a, b) => a - b);
  return nums[0] === 5 && nums[1] === 10 && nums[2] === 24;
}

/**
 * Checks whether a continuous digit stream matches any permutation of 5, 10, 24
 * (e.g. "51024", "52410", "10524", "10245", "24510", "24105", or with "05").
 * Returns the 3 matched tokens in the order entered, or null if not yet a match.
 */
function parseContinuous51024(raw: string): [string, string, string] | null {
  const clean = raw.replace(/\D/g, '');
  const patterns: [string, [string, string, string]][] = [
    ['51024', ['5', '10', '24']],
    ['52410', ['5', '24', '10']],
    ['10524', ['10', '5', '24']],
    ['10245', ['10', '24', '5']],
    ['24510', ['24', '5', '10']],
    ['24105', ['24', '10', '5']],
    ['051024', ['5', '10', '24']],
    ['052410', ['5', '24', '10']],
    ['100524', ['10', '5', '24']],
    ['102405', ['10', '24', '5']],
    ['240510', ['24', '5', '10']],
    ['241005', ['24', '10', '5']],
  ];
  for (const [pat, tuple] of patterns) {
    if (clean === pat) return tuple;
  }
  return null;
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
    const isMajor =
      Math.abs((v - min) % majorStep) < 0.01 ||
      Math.abs(((v - min) % majorStep) - majorStep) < 0.01;
    ticks.push({ val: Math.round(v), major: isMajor });
  }

  const faceBg = parchment ? '#e6d8b5' : '#11151b';
  const tickColor = parchment ? '#272017' : '#d6cbb8';
  const textColor = parchment ? '#241c13' : '#e6dcc8';
  const subColor = parchment ? '#5c4b34' : '#8a929e';

  return (
    <div className="flex flex-col items-center">
      <svg viewBox="0 0 148 148" className="h-[112px] w-[112px] sm:h-[126px] sm:w-[126px]">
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

        <circle cx={cx} cy={cy} r={71} fill="#0a0d12" stroke="#2c333d" strokeWidth="2" />
        <circle cx={cx} cy={cy} r={66} fill={`url(#brass-${label.replace(/\s+/g, '')})`} />
        <circle cx={cx} cy={cy} r={60.5} fill={faceBg} stroke="#1a1610" strokeWidth="1.5" />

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

        {secAngle !== null && (
          <g transform={`rotate(${secAngle.toFixed(2)} ${cx} ${cy})`}>
            <polygon
              points={`${cx - 1.6},${cy + 11} ${cx + 1.6},${cy + 11} ${cx + 0.5},${cy - 45} ${cx - 0.5},${cy - 45}`}
              fill="#dc2626"
            />
          </g>
        )}

        <g transform={`rotate(${angle.toFixed(2)} ${cx} ${cy})`}>
          <polygon
            points={`${cx - 2.2},${cy + 14} ${cx + 2.2},${cy + 14} ${cx + 0.7},${cy - 49} ${cx - 0.7},${cy - 49}`}
            fill={parchment ? '#181410' : '#f4e6c1'}
          />
          <circle cx={cx} cy={cy} r={6.5} fill="#8a6c35" stroke="#1b150c" strokeWidth="1.2" />
          <circle cx={cx} cy={cy} r={2.3} fill="#d6b46d" />
        </g>

        <circle cx={cx} cy={cy} r={60} fill={`url(#glass-${label.replace(/\s+/g, '')})`} pointerEvents="none" />
      </svg>
    </div>
  );
}

const BRAKE_MODES: TrainBrakeMode[] = ['RELEASE', 'LAP', 'SERVICE', 'EMERGENCY'];
const REVERSER_POSITIONS: ReverserPosition[] = ['REVERSE', 'NEUTRAL', 'FORWARD'];

export function LocomotiveConsoleOverlay({
  open,
  snapshot,
  controller,
  onPlayKeyBeep,
  onStopCodeVictory,
  onClose,
}: LocomotiveConsoleOverlayProps) {
  const [slots, setSlots] = useState<[string, string, string]>(['', '', '']);
  const [activeSlot, setActiveSlot] = useState(0);
  const [rawDigits, setRawDigits] = useState('');
  const [status, setStatus] = useState<'ready' | 'accepted' | 'rejected'>('ready');
  const victoryTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!open) {
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
        victoryTimerRef.current = null;
      }
      setSlots(['', '', '']);
      setActiveSlot(0);
      setRawDigits('');
      setStatus('ready');
    }
    return () => {
      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
        victoryTimerRef.current = null;
      }
    };
  }, [open]);

  const engageVictoryStop = useCallback(
    (matchedTuple: [string, string, string]) => {
      if (status === 'accepted') return;
      setSlots(matchedTuple);
      setStatus('accepted');
      controller.setThrottleNotch(0);
      controller.setTrainBrakeMode('EMERGENCY');
      controller.setIndependentBrake(1);

      if (victoryTimerRef.current !== null) {
        window.clearTimeout(victoryTimerRef.current);
      }
      victoryTimerRef.current = window.setTimeout(() => {
        victoryTimerRef.current = null;
        onStopCodeVictory?.();
        onClose();
      }, 1350);
    },
    [controller, onClose, onStopCodeVictory, status],
  );

  const handleClear = useCallback(() => {
    if (status === 'accepted') return;
    onPlayKeyBeep?.('CLR');
    setSlots(['', '', '']);
    setActiveSlot(0);
    setRawDigits('');
    setStatus('ready');
  }, [onPlayKeyBeep, status]);

  const handleDigit = useCallback(
    (digit: string) => {
      if (status === 'accepted') return;
      onPlayKeyBeep?.(digit);
      setStatus('ready');

      // 1) Check continuous raw digit stream first (allows typing e.g. 5-1-0-2-4 or 2-4-1-0-5 effortlessly)
      const nextRaw = (rawDigits + digit).slice(0, 6);
      setRawDigits(nextRaw);
      const streamMatch = parseContinuous51024(nextRaw);
      if (streamMatch) {
        engageVictoryStop(streamMatch);
        return;
      }

      // 2) Update slot-based entry so the 3 displays always stay clear and legible
      setSlots((prev) => {
        const next: [string, string, string] = [...prev] as [string, string, string];
        let idx = activeSlot;
        let currentVal = next[idx];

        // Auto-advance slot when a 2-digit number is complete or single-digit "5" is followed by another digit
        if (currentVal.length >= 2 || (currentVal === '5' && idx < 2)) {
          idx = Math.min(2, idx + 1);
          currentVal = next[idx].length >= 2 ? '' : next[idx];
        }

        const updatedVal = (currentVal + digit).slice(0, 2);
        next[idx] = updatedVal;

        if (matchesSet51024(next)) {
          engageVictoryStop(next);
          return next;
        }

        if ((updatedVal.length === 2 || updatedVal === '5') && idx < 2) {
          setActiveSlot(idx + 1);
        } else {
          setActiveSlot(idx);
        }
        return next;
      });
    },
    [activeSlot, engageVictoryStop, onPlayKeyBeep, rawDigits, status],
  );

  const handleNextOrSubmit = useCallback(() => {
    if (status === 'accepted') return;
    onPlayKeyBeep?.('DIAL');

    const streamMatch = parseContinuous51024(rawDigits);
    if (streamMatch) {
      engageVictoryStop(streamMatch);
      return;
    }

    if (matchesSet51024(slots)) {
      engageVictoryStop(slots);
      return;
    }

    // If current slot has a value and we're not on the last slot, advance to next slot
    if (activeSlot < 2 && slots[activeSlot].length > 0) {
      setActiveSlot(activeSlot + 1);
      setStatus('ready');
      return;
    }

    // All slots attempted or explicit STOP pressed with wrong combination
    if (slots.every((s) => s.length > 0)) {
      setStatus('rejected');
    }
  }, [activeSlot, engageVictoryStop, onPlayKeyBeep, rawDigits, slots, status]);

  const handleBackspace = useCallback(() => {
    if (status === 'accepted') return;
    onPlayKeyBeep?.('CLR');
    setStatus('ready');
    setRawDigits((prev) => prev.slice(0, -1));
    setSlots((prev) => {
      const next: [string, string, string] = [...prev] as [string, string, string];
      let idx = activeSlot;
      if (next[idx].length === 0 && idx > 0) {
        idx -= 1;
        setActiveSlot(idx);
      }
      next[idx] = next[idx].slice(0, -1);
      return next;
    });
  }, [activeSlot, onPlayKeyBeep, status]);

  // Direct physical keyboard support while standing at the Car 5 conductor panel
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        e.preventDefault();
        handleDigit(e.key);
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleNextOrSubmit();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Delete') {
        e.preventDefault();
        handleClear();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleBackspace, handleClear, handleDigit, handleNextOrSubmit, onClose, open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Car 5 Conductor Controls"
      className="fixed inset-x-0 bottom-0 z-40 flex flex-col border-t-2 border-[#7c6133] bg-[#0e1217] text-zinc-100 shadow-[0_-18px_50px_rgba(0,0,0,0.92)]"
    >
      {/* Top Rail */}
      <div className="flex items-center justify-between gap-3 border-b border-zinc-800 bg-[#151a22] px-5 py-2.5">
        <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-[#dfb86d] whitespace-nowrap">
          Car 05 · Conductor Controls
        </span>

        <button
          type="button"
          onClick={onClose}
          className="flex items-center gap-1.5 border border-zinc-600 bg-[#1c232d] px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-zinc-200 hover:border-[#dfb86d] hover:text-[#f5d896] cursor-pointer whitespace-nowrap"
        >
          <X className="h-3.5 w-3.5" />
          Step Back
        </button>
      </div>

      {/* Upper Analog Gauges Row */}
      <div className="mx-auto w-full max-w-[1360px] px-4 pt-3">
        <div className="grid grid-cols-2 gap-2 border border-zinc-800 bg-[#0a0d12] px-3 py-2 sm:grid-cols-4">
          <AnalogDial
            label="Speed"
            unit="KM/H"
            value={status === 'accepted' ? 0 : snapshot.needleSpeed}
            min={0}
            max={120}
            majorStep={20}
            redStart={95}
            redEnd={120}
            subReadout={status === 'accepted' ? 'HALTING' : `${snapshot.odometerKm.toFixed(1)} KM`}
          />
          <AnalogDial
            label="Traction"
            unit="AMPS"
            value={status === 'accepted' ? 0 : snapshot.needleAmps}
            min={-200}
            max={600}
            majorStep={200}
            amberStart={-200}
            amberEnd={0}
            redStart={460}
            redEnd={600}
            subReadout={`${status === 'accepted' ? 0 : Math.round(snapshot.tractionAmps)} A`}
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
          />
        </div>
      </div>

      {/* Lower Control Desk: LEFT BRAKE LEVER  |  CENTER STOP-CODE PANEL  |  RIGHT THROTTLE LEVER */}
      <div className="mx-auto grid w-full max-w-[1360px] grid-cols-1 gap-3 px-4 py-3 lg:grid-cols-12">
        {/* LEFT LEVER (3 cols): Emergency & Train Air Brake */}
        <div className="flex flex-col justify-between gap-2.5 border border-zinc-800 bg-[#12171f] p-3 lg:col-span-3">
          <div>
            <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <span>Left Lever · Air Brake</span>
              <span className={snapshot.trainBrakeMode === 'EMERGENCY' ? 'text-red-400' : 'text-zinc-200'}>
                {snapshot.trainBrakeMode}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {BRAKE_MODES.map((m) => {
                const active = snapshot.trainBrakeMode === m;
                const isEmerg = m === 'EMERGENCY';
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => controller.setTrainBrakeMode(m)}
                    className={`border py-1.5 font-mono text-[10px] font-semibold cursor-pointer ${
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
          </div>

          <div>
            <div className="flex items-center justify-between font-mono text-[10px] text-zinc-400">
              <span>INDEPENDENT BRAKE</span>
              <span className="tabular-nums">{Math.round(snapshot.independentBrake * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(snapshot.independentBrake * 100)}
              onChange={(e) => controller.setIndependentBrake(Number(e.target.value) / 100)}
              className="mt-1.5 h-1.5 w-full accent-[#d4a853] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onMouseDown={() => controller.setHornActive(true)}
            onMouseUp={() => controller.setHornActive(false)}
            onMouseLeave={() => controller.setHornActive(false)}
            onTouchStart={() => controller.setHornActive(true)}
            onTouchEnd={() => controller.setHornActive(false)}
            className={`flex items-center justify-between border px-3 py-1.5 font-mono text-[10px] cursor-pointer ${
              snapshot.hornActive
                ? 'border-red-400 bg-red-600/40 text-white'
                : 'border-zinc-700 bg-[#0b0f15] text-zinc-300 hover:border-zinc-500'
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5" /> AIR HORN
            </span>
            <span>HOLD</span>
          </button>
        </div>

        {/* CENTER PANEL BETWEEN THE LEVERS (6 cols): 5 · 10 · 24 Emergency Stop Override Keypad */}
        <div className="flex flex-col justify-between gap-2.5 border-2 border-[#8c6c36] bg-[#0b0f15] p-3.5 shadow-[inset_0_0_24px_rgba(0,0,0,0.65)] lg:col-span-6">
          <div className="flex items-center justify-between border-b border-zinc-800 pb-2">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#e8c274]">
              Emergency Stop Code Panel
            </span>
            <span
              className={`font-mono text-[10px] font-semibold uppercase tracking-wider ${
                status === 'accepted'
                  ? 'text-emerald-400'
                  : status === 'rejected'
                    ? 'text-rose-400'
                    : 'text-zinc-400'
              }`}
            >
              {status === 'accepted'
                ? 'Code Accepted · Halting Train'
                : status === 'rejected'
                  ? 'Invalid Code · Retry'
                  : 'Enter 3-Number Stop Code'}
            </span>
          </div>

          {/* 3 Illuminated Segmented Code Slots */}
          <div className="grid grid-cols-3 gap-2.5">
            {slots.map((val, idx) => {
              const isSelected = activeSlot === idx && status !== 'accepted';
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={status === 'accepted'}
                  onClick={() => {
                    setActiveSlot(idx);
                    setStatus('ready');
                  }}
                  className={`flex flex-col items-center justify-center border py-2.5 transition-colors cursor-pointer ${
                    status === 'accepted'
                      ? 'border-emerald-400 bg-emerald-950/50 text-emerald-200'
                      : status === 'rejected'
                        ? 'border-rose-500/80 bg-rose-950/35 text-rose-200'
                        : isSelected
                          ? 'border-[#e8c274] bg-[#18140c] text-[#fff0ca]'
                          : 'border-zinc-700 bg-[#07090d] text-zinc-200 hover:border-zinc-500'
                  }`}
                >
                  <span className="font-mono text-2xl font-bold tracking-[0.18em] tabular-nums">
                    {val || '__'}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Tactile Numeric Keypad (0–9, Backspace, Next/Enter) + Stop Train Action */}
          <div className="grid grid-cols-6 gap-1.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((num) => (
              <button
                key={num}
                type="button"
                disabled={status === 'accepted'}
                onClick={() => handleDigit(num)}
                className="border border-zinc-700 bg-[#151b24] py-2 font-mono text-sm font-semibold text-zinc-100 hover:border-[#dfb86d] hover:text-[#fff0ca] active:bg-[#232c3a] disabled:opacity-45 cursor-pointer tabular-nums"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              disabled={status === 'accepted'}
              onClick={handleBackspace}
              aria-label="Backspace digit"
              className="flex items-center justify-center border border-zinc-700 bg-[#1a1618] py-2 font-mono text-xs text-zinc-300 hover:border-rose-400 hover:text-rose-200 disabled:opacity-45 cursor-pointer"
            >
              <Delete className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={status === 'accepted'}
              onClick={handleNextOrSubmit}
              aria-label="Next slot or confirm code"
              className="flex items-center justify-center gap-1 border border-[#967336] bg-[#2a2112] py-2 font-mono text-[11px] font-semibold uppercase text-[#f5d896] hover:border-[#e8c274] hover:bg-[#3a2d18] disabled:opacity-45 cursor-pointer"
            >
              <CornerDownLeft className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={status === 'accepted'}
              onClick={handleClear}
              className="border border-zinc-700 bg-[#141820] py-2 font-mono text-[11px] uppercase tracking-wider text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-45 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              disabled={status === 'accepted'}
              onClick={handleNextOrSubmit}
              className={`col-span-2 flex items-center justify-center gap-2 border py-2 font-mono text-xs font-bold uppercase tracking-[0.16em] transition-colors cursor-pointer ${
                status === 'accepted'
                  ? 'border-emerald-400 bg-emerald-700/75 text-white'
                  : 'border-red-500/90 bg-red-950/75 text-red-100 hover:bg-red-800/80'
              }`}
            >
              <OctagonAlert className="h-4 w-4" />
              <span>{status === 'accepted' ? 'Stopping Train…' : 'Engage Stop'}</span>
            </button>
          </div>
        </div>

        {/* RIGHT LEVER (3 cols): Throttle Quadrant & Auxiliaries */}
        <div className="flex flex-col justify-between gap-2.5 border border-zinc-800 bg-[#12171f] p-3 lg:col-span-3">
          <div>
            <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              <span>Right Lever · Throttle</span>
              <span className="text-[#dfb86d]">
                {snapshot.throttleNotch === 0 ? 'IDLE' : `N${snapshot.throttleNotch}`}
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => {
                const active = snapshot.throttleNotch === n;
                return (
                  <button
                    key={n}
                    type="button"
                    onClick={() => controller.setThrottleNotch(n)}
                    className={`border py-1 font-mono text-[10px] font-semibold transition-colors cursor-pointer ${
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
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Reverser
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
                    className={`border px-2 py-1 font-mono text-[10px] font-semibold cursor-pointer ${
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

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => controller.toggleHeadlamp()}
              className={`flex items-center justify-center gap-1 border px-2 py-1.5 font-mono text-[10px] cursor-pointer ${
                snapshot.headlampOn
                  ? 'border-amber-300/80 bg-amber-500/20 text-amber-100'
                  : 'border-zinc-700 bg-[#0b0f15] text-zinc-400'
              }`}
            >
              <Sun className="h-3 w-3" /> LAMP
            </button>
            <button
              type="button"
              onClick={() => controller.toggleSanding()}
              className={`flex items-center justify-center gap-1 border px-2 py-1.5 font-mono text-[10px] cursor-pointer ${
                snapshot.sandingOn
                  ? 'border-amber-300/80 bg-amber-500/20 text-amber-100'
                  : 'border-zinc-700 bg-[#0b0f15] text-zinc-400'
              }`}
            >
              <Wind className="h-3 w-3" /> SAND
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
