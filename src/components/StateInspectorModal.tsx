import { useState } from 'react';
import { Check, Copy, RotateCcw, X } from 'lucide-react';
import { verifyJsonRoundTrip } from '../car2Engine';
import type { Car2State } from '../state';

interface StateInspectorModalProps {
  state: Car2State;
  onClose: () => void;
  onReset: () => void;
}

export function StateInspectorModal({
  state,
  onClose,
  onReset,
}: StateInspectorModalProps) {
  const [copied, setCopied] = useState(false);
  const check = verifyJsonRoundTrip(state);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(JSON.stringify(state, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#090a0c]/88 p-4"
      role="dialog"
      aria-label="Deterministic State & JSON Round-Trip Inspector"
    >
      <div className="flex max-h-[86vh] w-full max-w-3xl flex-col border border-[#e8e4d9]/35 bg-[#0d0f13] text-[#e8e4d9]">
        <div className="flex items-center justify-between border-b border-[#e8e4d9]/20 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold">
              Serializable Car 2 State &amp; Round-Trip Verifier
            </h2>
            <p className="font-mono text-xs text-[#e8e4d9]/65">
              JSON Round-Trip: {check.ok ? 'PASS' : 'FAIL'} · {check.byteLength} bytes · Turn {state.turn} · Zero Math.random / Date.now
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 border border-[#e8e4d9]/25 px-3 py-1.5 text-xs hover:bg-[#e8e4d9] hover:text-[#090a0c] transition-colors cursor-pointer"
            >
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy JSON'}
            </button>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1.5 border border-[#e8e4d9]/25 px-3 py-1.5 text-xs hover:bg-[#e8e4d9] hover:text-[#090a0c] transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Car 2
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1 border border-[#e8e4d9]/25 px-2.5 py-1.5 text-xs hover:bg-[#e8e4d9] hover:text-[#090a0c] transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              Close
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 overflow-y-auto p-5">
          <div className="md:col-span-5 flex flex-col gap-3">
            <div className="border border-[#e8e4d9]/20 bg-[#111318] p-3">
              <h3 className="text-xs font-semibold text-[#e8e4d9]/80 mb-2">
                Thermal Threshold Events
              </h3>
              {state.environment.thermalEvents.length === 0 ? (
                <p className="font-mono text-[11px] text-[#e8e4d9]/50">
                  No temperature thresholds crossed yet (currently {state.environment.ambientTempC}°C).
                </p>
              ) : (
                <ul className="space-y-1.5 font-mono text-[11px] text-[#e8e4d9]/85">
                  {state.environment.thermalEvents.map((evt, i) => (
                    <li key={i} className="border-b border-[#e8e4d9]/10 pb-1 last:border-0">
                      {evt}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {state.handoff && (
              <div className="border border-[#e8e4d9]/45 bg-[#161921] p-3">
                <h3 className="text-xs font-semibold mb-1.5">
                  Car 3 Handoff Snapshot (ENTER_CAR_3)
                </h3>
                <pre className="overflow-x-auto font-mono text-[11px] text-[#e8e4d9]/85">
                  {JSON.stringify(state.handoff, null, 2)}
                </pre>
              </div>
            )}
          </div>

          <div className="md:col-span-7 border border-[#e8e4d9]/20 bg-[#090a0c] p-3">
            <pre className="max-h-[56vh] overflow-auto font-mono text-[11px] leading-relaxed text-[#e8e4d9]/85">
              {JSON.stringify(state, null, 2)}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
