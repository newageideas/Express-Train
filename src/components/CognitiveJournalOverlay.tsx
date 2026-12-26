import { useEffect, useState } from 'react';
import {
  BookOpen,
  Eye,
  Footprints,
  PenLine,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  CAR_NODES,
  computeNodeUnlockScore,
  type GameState,
} from '../engine/gameReducer';

export type JournalTab = 'records' | 'survival';

interface SurvivalNote {
  id: string;
  title: string;
  body: string;
  carLabel: string;
  updatedAt: string;
}

interface CognitiveJournalOverlayProps {
  open: boolean;
  initialTab?: JournalTab;
  state: GameState;
  onClose: () => void;
}

const STORAGE_KEY = 'nightline05_survival_journal_v1';

const DEFAULT_NOTES: SurvivalNote[] = [
  {
    id: 'note_cinder_01',
    title: 'Car 3 Side Door · Cinder Siding',
    body: 'Brakes screeched dead after bleeding the boiler valves. The flush subway door slid open onto darkness and a single flickering arc light over concrete.',
    carLabel: 'Car 03 · Cinder Siding',
    updatedAt: 'Initial Entry',
  },
];

function loadSavedNotes(): SurvivalNote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_NOTES;
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as SurvivalNote[];
    }
  } catch {
    // Fallback cleanly if storage unavailable
  }
  return DEFAULT_NOTES;
}

export function CognitiveJournalOverlay({
  open,
  initialTab = 'records',
  state,
  onClose,
}: CognitiveJournalOverlayProps) {
  const [activeTab, setActiveTab] = useState<JournalTab>(initialTab);
  const [notes, setNotes] = useState<SurvivalNote[]>(() => loadSavedNotes());
  const [draftTitle, setDraftTitle] = useState('');
  const [draftBody, setDraftBody] = useState('');

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [open, initialTab]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors
    }
  }, [notes]);

  if (!open) return null;

  const unlock = computeNodeUnlockScore(state, state.currentNodeId);
  const carSpec = CAR_NODES[state.currentNodeId];

  const handleAddNote = () => {
    const trimmedBody = draftBody.trim();
    const trimmedTitle = draftTitle.trim() || `Field Note · Car 0${carSpec.index}`;
    if (!trimmedBody) return;
    const next: SurvivalNote = {
      id: `note_${Date.now()}_${notes.length}`,
      title: trimmedTitle,
      body: trimmedBody,
      carLabel: `Car 0${carSpec.index} · ${carSpec.name}`,
      updatedAt: `T+${state.tick}`,
    };
    setNotes((prev) => [next, ...prev]);
    setDraftTitle('');
    setDraftBody('');
  };

  const handleUpdateNote = (id: string, field: 'title' | 'body', value: string) => {
    setNotes((prev) =>
      prev.map((n) =>
        n.id === id ? { ...n, [field]: value, updatedAt: `T+${state.tick}` } : n,
      ),
    );
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#07090d]/85 p-4 sm:p-8">
      <div className="flex max-h-[86vh] w-full max-w-4xl flex-col border border-zinc-700/80 bg-[#0d1117] text-zinc-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-zinc-800 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <BookOpen className="h-4 w-4 text-amber-300" />
            <div>
              <h2 className="text-sm font-semibold tracking-wide text-zinc-100">
                Cognitive-Dissonance & Survival Journal
              </h2>
              <p className="font-mono text-[11px] text-zinc-400">
                Dual-Layer Field Records · Editable Survivor Notes (Saved Locally)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {state.hasSprintShoes && (
              <span className="flex items-center gap-1.5 border border-amber-400/50 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] text-amber-200">
                <Footprints className="h-3.5 w-3.5" />
                <span>SPRINT SHOES · 2× SPEED</span>
              </span>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex items-center gap-1.5 border border-zinc-700 px-2.5 py-1 font-mono text-[11px] text-zinc-300 hover:border-zinc-400 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Close [J]</span>
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div className="flex items-center border-b border-zinc-800 bg-[#0a0d12] px-5">
          <button
            type="button"
            onClick={() => setActiveTab('records')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'records'
                ? 'border-amber-300 text-amber-200'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Field Records ({state.journal.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('survival')}
            className={`flex items-center gap-2 border-b-2 px-4 py-2.5 font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer ${
              activeTab === 'survival'
                ? 'border-sky-300 text-sky-200'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <PenLine className="h-3.5 w-3.5" />
            <span>Editable Survival Notes ({notes.length})</span>
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 gap-3 border-b border-zinc-800 bg-[#0a0d12] px-5 py-3 sm:grid-cols-3">
          <div className="border border-zinc-800/90 bg-[#10151d] px-3 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Active Consist Node
            </div>
            <div className="mt-0.5 text-xs font-medium text-zinc-100">
              Car 0{carSpec.index} · {carSpec.name}
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
              {carSpec.widthM.toFixed(1)}m × 3.0m × 25.0m · Tick {state.tick}
            </div>
          </div>

          <div className="border border-zinc-800/90 bg-[#10151d] px-3 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Multi-Vector Bulkhead Score
            </div>
            <div className="mt-0.5 flex items-baseline gap-2">
              <span
                className={`font-mono text-sm font-semibold ${
                  unlock.unlocked ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {unlock.score} / {unlock.threshold}
              </span>
              <span className="font-mono text-[10px] text-zinc-400">
                {unlock.unlocked ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>
            <div className="mt-0.5 truncate font-mono text-[10px] text-zinc-400">
              {unlock.reason}
            </div>
          </div>

          <div className="border border-zinc-800/90 bg-[#10151d] px-3 py-2">
            <div className="font-mono text-[10px] uppercase tracking-wider text-zinc-400">
              Psychological Affinity Vector
            </div>
            <div className="mt-1 flex items-center gap-3 font-mono text-[11px]">
              <span className="text-sky-300">RAT {state.affinity.rational}</span>
              <span className="text-amber-300">RES {state.affinity.resonance}</span>
              <span className="text-rose-300">RUP {state.affinity.rupture}</span>
            </div>
            <div className="mt-0.5 font-mono text-[10px] text-zinc-400">
              Inventory: {state.inventory.length} item(s) · Gear:{' '}
              {state.hasSprintShoes ? 'Sprint Shoes (2×)' : 'Standard'}
            </div>
          </div>
        </div>

        {activeTab === 'records' ? (
          <>
            {/* Column Legend */}
            <div className="grid grid-cols-1 border-b border-zinc-800 bg-[#0c1016] text-[10px] font-mono uppercase tracking-wider sm:grid-cols-2">
              <div className="flex items-center gap-2 border-b border-zinc-800 px-5 py-2 text-emerald-300 sm:border-b-0 sm:border-r">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>World-Fact Layer (Immutable Physical Truth)</span>
              </div>
              <div className="flex items-center gap-2 px-5 py-2 text-amber-300">
                <Eye className="h-3.5 w-3.5" />
                <span>Perceived Layer (Psychological Distortion)</span>
              </div>
            </div>

            {/* Dual-Layer Entries */}
            <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/90">
              {state.journal.map((entry) => (
                <div key={entry.id} className="bg-[#0d1117]">
                  <div className="flex items-center justify-between border-b border-zinc-800/60 bg-[#11161f] px-5 py-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-[10px] uppercase text-zinc-400">
                        {entry.carId.replace('_', ' ')}
                      </span>
                      <span className="text-xs font-semibold text-zinc-100">
                        {entry.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 font-mono text-[10px] text-zinc-400">
                      <span className="border border-zinc-700 px-1.5 py-0.5 text-zinc-300">
                        {entry.tag}
                      </span>
                      <span>T+{entry.discoveredTick}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2">
                    <div className="border-b border-zinc-800/60 px-5 py-3.5 sm:border-b-0 sm:border-r">
                      <p className="text-xs leading-relaxed text-zinc-200">
                        {entry.worldFact}
                      </p>
                    </div>
                    <div className="bg-[#121016] px-5 py-3.5">
                      <p className="text-xs italic leading-relaxed text-amber-100/90">
                        “{entry.perceivedLayer}”
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* Editable Survival Journal Tab */
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {/* Compose New Entry */}
            <div className="border border-sky-400/30 bg-[#0f141c] p-3.5 space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-wider text-sky-300">
                New Survival Log Entry
              </div>
              <input
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                placeholder="Entry heading (e.g. Cinder Siding Payphone Code / Car 4 Cabins)"
                className="w-full border border-zinc-700 bg-[#090c11] px-3 py-1.5 font-mono text-xs text-zinc-100 placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
              />
              <textarea
                rows={3}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                placeholder="Write observations, payphone riddle answers, valve states, or survival notes…"
                className="w-full resize-none border border-zinc-700 bg-[#090c11] px-3 py-2 text-xs leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:border-sky-400 focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] text-zinc-400">
                  Auto-saved locally · Accessible anytime via [J]
                </span>
                <button
                  type="button"
                  onClick={handleAddNote}
                  disabled={!draftBody.trim()}
                  className="flex items-center gap-1.5 border border-sky-400/60 bg-sky-500/15 px-3 py-1.5 font-mono text-[11px] text-sky-100 hover:bg-sky-500/25 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Entry</span>
                </button>
              </div>
            </div>

            {/* Editable Saved Notes List */}
            <div className="space-y-3">
              {notes.map((note) => (
                <div
                  key={note.id}
                  className="border border-zinc-800 bg-[#10141b] p-3.5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={note.title}
                      onChange={(e) => handleUpdateNote(note.id, 'title', e.target.value)}
                      className="flex-1 bg-transparent text-xs font-semibold text-amber-100 focus:outline-none border-b border-transparent focus:border-amber-300/60 pb-0.5"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono text-[10px] text-zinc-400">
                        {note.carLabel} · {note.updatedAt}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteNote(note.id)}
                        aria-label="Delete survival note"
                        className="p-1 text-zinc-500 hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={note.body}
                    onChange={(e) => handleUpdateNote(note.id, 'body', e.target.value)}
                    className="w-full resize-y border border-zinc-800/80 bg-[#0b0e14] px-2.5 py-2 text-xs leading-relaxed text-zinc-200 focus:border-sky-400/60 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
