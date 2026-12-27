import { useEffect, useRef, useState } from 'react';
import { PhoneCall, PhoneOff, X } from 'lucide-react';
import { NOTE_CATALOG, type StationCarId } from '../engine/gameReducer';

interface FoundNoteModalProps {
  noteId: string | null;
  onClose: () => void;
}

/**
 * Contemporary 2027 spatial-editorial journal note reader for all user-authored notes
 * and the obscured [__] – [__] – 24 Timetable Card.
 */
export function FoundNoteModal({ noteId, onClose }: FoundNoteModalProps) {
  useEffect(() => {
    if (!noteId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [noteId, onClose]);

  if (!noteId) return null;
  const note = NOTE_CATALOG[noteId];
  if (!note) return null;

  const tallyTotal = note.tallyCount ?? 47;
  const tallyGroups = note.hasTallyMarks ? Math.floor(tallyTotal / 5) : 0;
  const tallyRemainder = note.hasTallyMarks ? tallyTotal % 5 : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080c]/84 p-5 sm:p-8"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${note.code} — ${note.author}`}
        className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/[0.12] bg-[#0d1016] text-zinc-100 shadow-[0_32px_90px_-16px_rgba(0,0,0,0.88)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle 2027 precision top rim highlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none h-px w-full bg-gradient-to-r from-transparent via-amber-200/45 to-transparent"
        />

        {/* Header: Unboxed quiet editorial metadata + crisp circular close control */}
        <div className="flex items-start justify-between gap-6 px-7 pt-7 pb-5">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-medium text-zinc-400">
              <span className="text-amber-300/95">{note.code}</span>
              <span aria-hidden="true" className="text-zinc-600">
                ·
              </span>
              <span className="text-zinc-200">{note.author}</span>
            </div>
            <div className="text-xs text-zinc-500">{note.locationLabel}</div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close note"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/[0.06] text-zinc-300 transition-colors duration-150 hover:bg-white/[0.14] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mx-7 h-px bg-white/[0.07]" />

        {/* Focal Content: Crisp high-legibility 2027 editorial presentation of the exact note text */}
        <div className="px-7 py-8">
          {note.isTimetableCard ? (
            <div className="space-y-6">
              <div className="text-sm font-medium text-zinc-400">
                Platform Intercom Dial Sequence
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#141821] py-5">
                  <span className="font-mono text-2xl font-semibold tracking-widest text-zinc-700 select-none">
                    ██
                  </span>
                  <span className="mt-1.5 text-[11px] text-zinc-500">
                    Obscured
                  </span>
                </div>
                <div className="flex flex-col items-center justify-center rounded-xl border border-white/[0.08] bg-[#141821] py-5">
                  <span className="font-mono text-2xl font-semibold tracking-widest text-zinc-700 select-none">
                    ██
                  </span>
                  <span className="mt-1.5 text-[11px] text-zinc-500">
                    Obscured
                  </span>
                </div>
                <div className="flex flex-col items-center justify-center rounded-xl border border-amber-300/35 bg-amber-300/[0.08] py-5">
                  <span className="font-mono text-2xl font-semibold tracking-widest text-amber-200 tabular-nums">
                    24
                  </span>
                  <span className="mt-1.5 text-[11px] text-amber-200/75">
                    Legible
                  </span>
                </div>
              </div>

              <p className="text-sm leading-relaxed text-zinc-400">
                The first two route digits have been blacked out. Only{' '}
                <span className="font-mono font-semibold text-zinc-100 tabular-nums">
                  24
                </span>{' '}
                remains readable.
              </p>
            </div>
          ) : (
            <blockquote className="m-0 text-[22px] sm:text-[26px] font-medium leading-[1.42] tracking-[-0.018em] text-zinc-50 text-balance">
              &ldquo;{note.body}&rdquo;
            </blockquote>
          )}

          {/* Note 05: Minimalist 2027 architectural tally-mark display */}
          {note.hasTallyMarks && (
            <div className="mt-7 rounded-xl border border-white/[0.08] bg-white/[0.025] p-5">
              <div className="mb-3 flex items-baseline justify-between text-xs text-zinc-400">
                <span>Scratched along the margin</span>
                <span className="font-mono text-zinc-300 tabular-nums">
                  {tallyTotal} marks
                </span>
              </div>
              <svg
                viewBox="0 0 420 76"
                className="h-16 w-full text-zinc-200"
                aria-label={`${tallyTotal} scratched tally marks`}
              >
                {Array.from({ length: tallyGroups }).map((_, gIdx) => {
                  const col = gIdx % 5;
                  const row = Math.floor(gIdx / 5);
                  const ox = 10 + col * 80;
                  const oy = 8 + row * 34;
                  return (
                    <g
                      key={gIdx}
                      stroke="currentColor"
                      strokeWidth="2.1"
                      strokeLinecap="round"
                    >
                      <line x1={ox} y1={oy} x2={ox - 1} y2={oy + 22} />
                      <line x1={ox + 10} y1={oy + 1} x2={ox + 9} y2={oy + 23} />
                      <line x1={ox + 20} y1={oy - 1} x2={ox + 21} y2={oy + 22} />
                      <line x1={ox + 30} y1={oy + 1} x2={ox + 29} y2={oy + 23} />
                      <line
                        x1={ox - 5}
                        y1={oy + 19}
                        x2={ox + 36}
                        y2={oy + 3}
                        stroke="#f5c97a"
                        strokeWidth="2.2"
                      />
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
                      stroke="#ffffff"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                    />
                  );
                })}
              </svg>
            </div>
          )}

          {/* Clean secondary clue separated by generous whitespace & subtle hairline (no thick left bar) */}
          {note.annotation && (
            <div className="mt-7 border-t border-white/[0.08] pt-4 text-sm leading-relaxed text-zinc-400">
              {note.annotation}
            </div>
          )}
        </div>

        {/* Footer: Quiet status text + crisp high-contrast primary close action */}
        <div className="flex items-center justify-between gap-4 border-t border-white/[0.07] bg-white/[0.02] px-7 py-4">
          <span className="text-xs text-zinc-500">
            Saved to Journal · Press J anytime
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-zinc-100 px-5 py-2.5 text-sm font-medium text-zinc-950 transition-colors duration-150 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-300 cursor-pointer whitespace-nowrap shrink-0"
          >
            Continue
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
  isMuted?: boolean;
  onPlayDtmf?: (digit: string) => void;
  onPlayPickup?: () => void;
  onPlayStatic: (durationSec?: number) => void;
  onPlayLaugh: () => void;
  onPlayHangup?: () => void;
  onCompleteTransmission: (carId: StationCarId) => void;
  onClose: () => void;
}

const TRANSMISSION_LINES = [
  { text: '[Receiver lifts — landline hum and crackle…]', italic: true, speak: false },
  { text: "He doesn't make games for free.", italic: false, speak: true, rate: 0.86, pitch: 0.72 },
  { text: "He's harvesting your attention.", italic: false, speak: true, rate: 0.84, pitch: 0.68 },
  { text: 'We are...', italic: false, speak: true, rate: 0.72, pitch: 0.6 },
  { text: '[An unnatural laugh. The line goes dead.]', italic: true, speak: false, laugh: true },
];

function pickTelephoneVoice(): SpeechSynthesisVoice | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  const preferred = [
    'Google UK English Male',
    'Daniel',
    'Microsoft David',
    'Alex',
    'Arthur',
    'Google US English',
  ];
  for (const name of preferred) {
    const found = voices.find((v) => v.name.includes(name));
    if (found) return found;
  }
  return voices.find((v) => v.lang.toLowerCase().startsWith('en')) ?? voices[0] ?? null;
}

/**
 * Interactive Platform Telephone & 5 – 10 – 24 Unknown Caller Intercom Transmission
 * with authentic DTMF dial tones, landline crackle, and spoken voice synthesis.
 */
export function StationTelephoneModal({
  open,
  carId,
  ringing,
  hasTimetableClue,
  alreadyHeard,
  isMuted = false,
  onPlayDtmf,
  onPlayPickup,
  onPlayStatic,
  onPlayLaugh,
  onPlayHangup,
  onCompleteTransmission,
  onClose,
}: StationTelephoneModalProps) {
  const [dialed, setDialed] = useState('');
  const [phase, setPhase] = useState<'idle' | 'transmitting' | 'cutout'>('idle');
  const [visibleLineCount, setVisibleLineCount] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timersRef = useRef<number[]>([]);
  const callSessionRef = useRef(0);

  const stopSpeechAndTimers = () => {
    callSessionRef.current += 1;
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  useEffect(() => {
    if (!open) {
      stopSpeechAndTimers();
      setDialed('');
      setPhase('idle');
      setVisibleLineCount(0);
      setErrorMsg(null);
    } else if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      // Pre-warm available browser voices so speech begins without delay
      window.speechSynthesis.getVoices();
    }
    return () => stopSpeechAndTimers();
  }, [open]);

  if (!open) return null;

  const speakLine = (
    text: string,
    rate: number,
    pitch: number,
    sessionId: number,
    onDone: () => void,
  ) => {
    let finished = false;
    const finishOnce = () => {
      if (finished || callSessionRef.current !== sessionId) return;
      finished = true;
      onDone();
    };

    const estimatedMs = Math.max(1700, text.length * 92);
    const fallbackId = window.setTimeout(finishOnce, estimatedMs + 1400);
    timersRef.current.push(fallbackId);

    if (isMuted || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      const silentId = window.setTimeout(finishOnce, estimatedMs);
      timersRef.current.push(silentId);
      return;
    }

    try {
      const utter = new SpeechSynthesisUtterance(text);
      const voice = pickTelephoneVoice();
      if (voice) utter.voice = voice;
      utter.lang = voice?.lang || 'en-US';
      utter.rate = rate;
      utter.pitch = pitch;
      utter.volume = 0.96;
      utter.onend = () => {
        window.clearTimeout(fallbackId);
        finishOnce();
      };
      utter.onerror = () => {
        window.clearTimeout(fallbackId);
        const id = window.setTimeout(finishOnce, 1200);
        timersRef.current.push(id);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      const id = window.setTimeout(finishOnce, estimatedMs);
      timersRef.current.push(id);
    }
  };

  const beginTransmission = () => {
    stopSpeechAndTimers();
    const sessionId = callSessionRef.current;
    setErrorMsg(null);
    setPhase('transmitting');
    setVisibleLineCount(1);
    onPlayPickup?.();
    onPlayStatic(9.5);

    const runStep = (idx: number) => {
      if (callSessionRef.current !== sessionId) return;
      const entry = TRANSMISSION_LINES[idx];
      if (!entry) return;
      setVisibleLineCount(idx + 1);

      if (entry.laugh) {
        onPlayLaugh();
        const hangId = window.setTimeout(() => {
          if (callSessionRef.current !== sessionId) return;
          onPlayHangup?.();
          setPhase('cutout');
          onCompleteTransmission(carId);
        }, 1150);
        timersRef.current.push(hangId);
        return;
      }

      if (entry.speak) {
        speakLine(
          entry.text,
          entry.rate ?? 0.85,
          entry.pitch ?? 0.7,
          sessionId,
          () => {
            const pauseId = window.setTimeout(() => runStep(idx + 1), 480);
            timersRef.current.push(pauseId);
          },
        );
      }
    };

    const startVoiceId = window.setTimeout(() => runStep(1), 920);
    timersRef.current.push(startVoiceId);
  };

  const handleDigit = (d: string) => {
    if (phase !== 'idle') return;
    onPlayDtmf?.(d);
    setErrorMsg(null);
    const next = (dialed + d).slice(0, 5);
    setDialed(next);
    if (next === '51024') {
      const connectId = window.setTimeout(() => beginTransmission(), 240);
      timersRef.current.push(connectId);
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
                ? 'Active call · Unknown caller'
                : phase === 'cutout'
                  ? 'Line dead · Coin-return chute unlatched'
                  : ringing && !alreadyHeard
                    ? 'The handset was already ringing before you reached the booth.'
                    : 'Dial the 3-group dispatch sequence or lift the receiver.'}
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopSpeechAndTimers();
              onClose();
            }}
            aria-label="Hang up telephone"
            className="flex h-8 w-8 items-center justify-center border border-zinc-700 text-zinc-300 hover:border-amber-300/70 hover:text-amber-200 cursor-pointer"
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
              <div className="border border-zinc-800 bg-[#07090d] px-4 py-2.5 text-center font-mono text-lg tracking-[0.22em] text-amber-200 tabular-nums">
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
                          onPlayDtmf?.('CLR');
                          setDialed('');
                          setErrorMsg(null);
                        } else if (key === 'DIAL') {
                          onPlayDtmf?.('DIAL');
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
              Incoming Call · Unknown Caller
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
                  Line disconnected
                </span>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeechAndTimers();
                    onClose();
                  }}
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
