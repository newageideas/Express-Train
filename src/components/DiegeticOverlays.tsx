import { useEffect, useRef, useState } from 'react';
import { PhoneCall, PhoneOff, X } from 'lucide-react';
import { NOTE_CATALOG, type StationCarId } from '../engine/gameReducer';

interface FoundNoteModalProps {
  noteId: string | null;
  onClose: () => void;
}

/**
 * Diegetic aged railway stationery reader for Notes 01–05 & the obscured [__] – [__] – 24 Timetable Card.
 * Renders Note 05 with dozens of hand-scratched tally marks showing countless previous attempts.
 */
export function FoundNoteModal({ noteId, onClose }: FoundNoteModalProps) {
  if (!noteId) return null;
  const note = NOTE_CATALOG[noteId];
  if (!note) return null;

  const tallyGroups = note.hasTallyMarks
    ? Math.floor((note.tallyCount ?? 47) / 5)
    : 0;
  const tallyRemainder = note.hasTallyMarks ? (note.tallyCount ?? 47) % 5 : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080c]/82 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${note.code} — ${note.author}`}
        className={`relative w-full max-w-lg border px-7 py-7 shadow-2xl ${
          note.isTimetableCard
            ? 'border-[#b9985a] bg-[#ece3cf] text-[#1c1917]'
            : 'border-[#9a8666] bg-[#f1e7d2] text-[#1f1a16]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle aged paper edge rules */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 border border-[#574938]/25"
        />

        <div className="relative flex items-start justify-between gap-4 border-b border-[#574938]/30 pb-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#6b5539]">
              {note.code} · {note.author}
            </div>
            <div className="mt-1 font-mono text-[10px] text-[#78654e]">
              {note.locationLabel}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close note"
            className="flex h-7 w-7 items-center justify-center border border-[#574938]/40 text-[#3e3123] hover:bg-[#574938]/12 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Main handwritten / stamped body */}
        <div className="relative py-6">
          {note.isTimetableCard ? (
            <div className="space-y-4 text-center">
              <div className="font-mono text-[11px] uppercase tracking-[0.24em] text-[#5c4830]">
                Nightline 05 · Platform Intercom Routing
              </div>
              <div className="flex items-center justify-center gap-3 font-mono text-2xl font-bold tracking-widest">
                <span className="border-2 border-[#3b2f1f] bg-[#221d17] px-3.5 py-2 text-[#221d17] select-none">
                  05
                </span>
                <span className="text-[#5c4830]">—</span>
                <span className="border-2 border-[#3b2f1f] bg-[#221d17] px-3.5 py-2 text-[#221d17] select-none">
                  10
                </span>
                <span className="text-[#5c4830]">—</span>
                <span className="border-2 border-[#3b2f1f] bg-[#f8f2e4] px-3.5 py-2 text-[#1c1917]">
                  24
                </span>
              </div>
              <p className="font-mono text-[11px] text-[#574938]">
                First two route digits obliterated in black ink. Only <strong className="text-[#1c1917]">24</strong> remains legible.
              </p>
            </div>
          ) : (
            <p className="font-serif text-lg leading-relaxed italic text-[#1e1814]">
              &ldquo;{note.body}&rdquo;
            </p>
          )}

          {/* Note 05 scratched tally marks representing countless failed cycles */}
          {note.hasTallyMarks && (
            <div className="mt-6 border-t border-[#574938]/25 pt-4">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#6b5539]">
                Scratched along the lower margin
              </div>
              <svg
                viewBox="0 0 420 76"
                className="h-20 w-full text-[#241c17]"
                aria-label="Dozens of scratched tally marks"
              >
                {Array.from({ length: tallyGroups }).map((_, gIdx) => {
                  const col = gIdx % 5;
                  const row = Math.floor(gIdx / 5);
                  const ox = 10 + col * 80;
                  const oy = 8 + row * 34;
                  return (
                    <g key={gIdx} stroke="currentColor" strokeWidth="2.1" strokeLinecap="round">
                      <line x1={ox} y1={oy} x2={ox - 1} y2={oy + 22} />
                      <line x1={ox + 10} y1={oy + 1} x2={ox + 9} y2={oy + 23} />
                      <line x1={ox + 20} y1={oy - 1} x2={ox + 21} y2={oy + 22} />
                      <line x1={ox + 30} y1={oy + 1} x2={ox + 29} y2={oy + 23} />
                      <line x1={ox - 5} y1={oy + 19} x2={ox + 36} y2={oy + 3} strokeWidth="2.3" />
                    </g>
                  );
                })}
                {Array.from({ length: tallyRemainder }).map((_, rIdx) => {
                  const col = tallyGroups % 5;
                  const row = Math.floor(tallyGroups / 5);
                  const ox = 10 + col * 80 + rIdx * 10;
                  const oy = 8 + row * 34;
                  return (
                    <line
                      key={`rem-${rIdx}`}
                      x1={ox}
                      y1={oy}
                      x2={ox + (rIdx % 2 === 0 ? -1 : 1)}
                      y2={oy + 23}
                      stroke="#111111"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
            </div>
          )}

          {note.annotation && (
            <p className="mt-4 border-l-2 border-[#7c5d33] pl-3 font-mono text-[11px] text-[#59462f]">
              {note.annotation}
            </p>
          )}
        </div>

        <div className="relative flex items-center justify-between border-t border-[#574938]/30 pt-3">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#6e5c47]">
            Logged to Journal [J]
          </span>
          <button
            type="button"
            onClick={onClose}
            className="border border-[#3d2e1e] bg-[#2a2017] px-4 py-1.5 font-mono text-[11px] uppercase tracking-wider text-[#f3e6cc] hover:bg-[#3c2d1f] cursor-pointer whitespace-nowrap"
          >
            Pocket Note
          </button>
        </div>
      </div>
    </div>
  );
}

interface StationTelephoneModalProps {
  open: boolean;
  carId: StationCarId;
  ringing: boolean;
  hasTimetableClue: boolean;
  alreadyHeard: boolean;
  onPlayStatic: (durationSec?: number) => void;
  onPlayLaugh: () => void;
  onCompleteTransmission: (carId: StationCarId) => void;
  onClose: () => void;
}

const TRANSMISSION_LINES = [
  { delayMs: 250, text: '[Heavy line static crackles in the earpiece…]', italic: true },
  { delayMs: 1350, text: "He doesn't make games for free.", italic: false },
  { delayMs: 3000, text: "He's harvesting your attention.", italic: false },
  { delayMs: 4650, text: 'We are...', italic: false },
  { delayMs: 6050, text: '[An unnatural laugh. The transmission cuts out.]', italic: true, laugh: true },
];

/**
 * Interactive Platform Telephone & 5 – 10 – 24 Unknown Caller Intercom Transmission.
 */
export function StationTelephoneModal({
  open,
  carId,
  ringing,
  hasTimetableClue,
  alreadyHeard,
  onPlayStatic,
  onPlayLaugh,
  onCompleteTransmission,
  onClose,
}: StationTelephoneModalProps) {
  const [dialed, setDialed] = useState('');
  const [phase, setPhase] = useState<'idle' | 'transmitting' | 'cutout'>('idle');
  const [visibleLineCount, setVisibleLineCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
  };

  useEffect(() => {
    if (!open) {
      clearTimers();
      setDialed('');
      setPhase('idle');
      setVisibleLineCount(0);
      setErrorMsg(null);
    }
    return () => clearTimers();
  }, [open]);

  if (!open) return null;

  const beginTransmission = () => {
    clearTimers();
    setErrorMsg(null);
    setPhase('transmitting');
    setVisibleLineCount(0);
    onPlayStatic(5.9);

    TRANSMISSION_LINES.forEach((entry, idx) => {
      const id = window.setTimeout(() => {
        setVisibleLineCount(idx + 1);
        if (entry.laugh) {
          onPlayLaugh();
          const cutId = window.setTimeout(() => {
            setPhase('cutout');
            onCompleteTransmission(carId);
          }, 1150);
          timersRef.current.push(cutId);
        }
      }, entry.delayMs);
      timersRef.current.push(id);
    });
  };

  const handleDigit = (d: string) => {
    if (phase !== 'idle') return;
    setErrorMsg(null);
    const next = (dialed + d).slice(0, 5);
    setDialed(next);
    if (next === '51024') {
      beginTransmission();
    } else if (next.length === 5) {
      setErrorMsg('Dead tone — sequence unrecognized. Try clearing and dialing again.');
    }
  };

  const formatDialed = (raw: string) => {
    const a = raw.slice(0, 1) || '_';
    const b = raw.slice(1, 3).padEnd(2, '_');
    const c = raw.slice(3, 5).padEnd(2, '_');
    return `${a}  –  ${b}  –  ${c}`;
  };

  const stationName = carId === 'car_02' ? 'Ashen Junction' : 'Cinder Siding';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#05070b]/84 p-4"
      onClick={phase === 'transmitting' ? undefined : onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${stationName} Platform Telephone`}
        className="w-full max-w-md border border-[#6e5c3e] bg-[#0e1116] p-6 text-zinc-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-zinc-800 pb-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-amber-300/90">
              {stationName} · Platform Telephone
            </div>
            <div className="mt-1 font-mono text-[10px] text-zinc-400">
              {phase === 'transmitting'
                ? 'Incoming intercom transmission · Unknown caller'
                : phase === 'cutout'
                  ? 'Line dead · Coin-return chute unlatched'
                  : ringing && !alreadyHeard
                    ? 'The handset was already ringing before you reached the booth.'
                    : 'Dial the 3-group dispatch sequence or lift the receiver.'}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hang up telephone"
            className="flex h-7 w-7 items-center justify-center border border-zinc-700 text-zinc-300 hover:border-amber-300/70 hover:text-amber-200 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {phase === 'idle' ? (
          <div className="mt-5 space-y-5">
            {/* Answer the pre-ringing line directly */}
            {ringing && (
              <button
                type="button"
                onClick={beginTransmission}
                className="flex w-full items-center justify-center gap-2 border border-amber-300/75 bg-amber-500/15 px-4 py-2.5 font-mono text-xs uppercase tracking-widest text-amber-100 hover:bg-amber-500/25 cursor-pointer whitespace-nowrap"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>Answer Ringing Line</span>
              </button>
            )}

            {/* Brass keypad dialer for 5 - 10 - 24 */}
            <div>
              <div className="mb-2 flex items-center justify-between font-mono text-[10px] uppercase tracking-wider text-zinc-400">
                <span>Manual Intercom Dial</span>
                {hasTimetableClue && (
                  <span className="text-amber-300/85">Timetable: [__] – [__] – 24</span>
                )}
              </div>
              <div className="border border-zinc-800 bg-[#07090d] px-4 py-2.5 text-center font-mono text-lg tracking-[0.22em] text-amber-200">
                {formatDialed(dialed)}
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'DIAL'].map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        if (key === 'CLR') {
                          setDialed('');
                          setErrorMsg(null);
                        } else if (key === 'DIAL') {
                          if (dialed === '51024') {
                            beginTransmission();
                          } else {
                            setErrorMsg('No carrier — verify the 5 – 10 – 24 routing digits.');
                          }
                        } else {
                          handleDigit(key);
                        }
                      }}
                      className="border border-zinc-700/90 bg-[#151a22] py-2 font-mono text-xs text-zinc-200 hover:border-amber-300/70 hover:text-amber-100 cursor-pointer"
                    >
                      {key}
                    </button>
                  ),
                )}
              </div>

              {errorMsg && (
                <p className="mt-2.5 font-mono text-[11px] text-rose-300">{errorMsg}</p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-3 border border-zinc-800 bg-[#080a0e] p-4">
            <div className="font-mono text-[10px] uppercase tracking-[0.22em] text-amber-300/85">
              Incoming Intercom Transmission · Unknown Caller
            </div>

            <div className="min-h-[9.5rem] space-y-2.5 pt-1">
              {TRANSMISSION_LINES.slice(0, visibleLineCount).map((line, i) => (
                <p
                  key={i}
                  className={
                    line.italic
                      ? 'font-mono text-[11px] italic text-zinc-400'
                      : 'font-serif text-[15px] leading-relaxed text-zinc-100'
                  }
                >
                  {line.italic ? line.text : `"${line.text}"`}
                </p>
              ))}
            </div>

            {phase === 'cutout' && (
              <div className="flex items-center justify-between border-t border-zinc-800 pt-3">
                <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Carrier lost · Logged to Journal
                </span>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex items-center gap-1.5 border border-zinc-600 bg-zinc-900 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-wider text-zinc-200 hover:border-amber-300/70 hover:text-amber-100 cursor-pointer whitespace-nowrap"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>Cradle Handset</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
