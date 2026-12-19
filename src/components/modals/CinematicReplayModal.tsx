import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Film, Play, ShieldCheck, X } from 'lucide-react';
import type { GameState } from '../../types/game';
import {
  collectUnlockedCinematicReplays,
  createIsolatedReplaySession,
  REPLAY_CATEGORY_META,
  verifyReplayIsolationUnchanged,
  type CinematicReplayCategory,
  type CinematicReplayEntry,
  type IsolatedReplaySession,
} from '../../logic/cinematicReplayEngine';
import { SceneArt } from '../visuals/SceneArt';
import { soundEngine } from '../../audio/soundEngine';

interface CinematicReplayModalProps {
  state: GameState;
  onClose: () => void;
  embedded?: boolean;
}

const CATEGORY_ORDER: CinematicReplayCategory[] = [
  'introduction',
  'encounter',
  'radio_resonance',
  'temporal_event',
  'conclusion',
  'ending',
];

export default function CinematicReplayModal({
  state,
  onClose,
  embedded = false,
}: CinematicReplayModalProps) {
  const entries = useMemo(() => collectUnlockedCinematicReplays(state), [state]);
  const [filter, setFilter] = useState<'all' | CinematicReplayCategory>('all');
  const [activeSession, setActiveSession] = useState<IsolatedReplaySession | null>(null);

  const filtered = useMemo(
    () => (filter === 'all' ? entries : entries.filter((e) => e.category === filter)),
    [entries, filter]
  );

  const activeEntry: CinematicReplayEntry | null = useMemo(
    () =>
      activeSession ? entries.find((e) => e.id === activeSession.entryId) ?? null : null,
    [activeSession, entries]
  );

  const isolationIntact = activeSession
    ? verifyReplayIsolationUnchanged(activeSession, state)
    : true;

  useEffect(() => {
    if (embedded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeSession) setActiveSession(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSession, embedded, onClose]);

  const startReplay = (entry: CinematicReplayEntry) => {
    soundEngine.playClick();
    setActiveSession(createIsolatedReplaySession(entry, state));
  };

  const stepBeat = (delta: number) => {
    if (!activeSession || !activeEntry) return;
    soundEngine.playClick();
    const next = Math.max(
      0,
      Math.min(activeEntry.beats.length - 1, activeSession.beatIndex + delta)
    );
    setActiveSession({ ...activeSession, beatIndex: next });
  };

  const content = (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4 sm:p-5">
      {/* Isolation Notice */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c2633] pb-3 text-xs text-[#9fb0c2]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#6bc4be]" />
          <span>
            Isolated replay theatre — revisiting moments never alters your active save or duplicates rewards.
          </span>
        </div>
        <span className="font-mono text-[11px] tabular-nums text-[#7c8ea2]">
          {entries.length} unlocked moment{entries.length === 1 ? '' : 's'}
          {!isolationIntact ? ' · snapshot drifted' : ''}
        </span>
      </div>

      {activeEntry && activeSession ? (
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setActiveSession(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap border border-[#2a384b] bg-[#0d131c] px-3 font-mono text-xs text-[#cbd5e1] hover:border-[#e8aa4f] hover:text-[#f8fafc]"
            >
              <ChevronLeft className="h-4 w-4" />
              Back to Gallery
            </button>
            <span className="font-mono text-[11px] tabular-nums text-[#8ea0b5]">
              {REPLAY_CATEGORY_META[activeEntry.category].label} · Beat {activeSession.beatIndex + 1} /{' '}
              {activeEntry.beats.length}
            </span>
          </div>

          <div className="relative aspect-[16/9] w-full overflow-hidden border border-[#263446] bg-[#05080d]">
            <div className="h-full w-full opacity-90">
              <SceneArt theme={activeEntry.artTheme} year={activeEntry.year} />
            </div>
            <div className="absolute inset-0 bg-gradient-to-t from-[#05080d]/95 via-[#05080d]/40 to-[#05080d]/55" />

            <div className="absolute inset-x-0 top-0 flex items-center justify-between px-4 py-3 font-mono text-[11px] text-[#cbd5e1] sm:px-6">
              <span>
                {activeEntry.episodeCode} · {activeEntry.year} · {activeEntry.locationLabel}
              </span>
              <span className="text-[#e8aa4f]">{activeEntry.frequencyCode}</span>
            </div>

            <div className="absolute inset-x-0 bottom-0 p-4 sm:p-7">
              <p className="font-mono text-[11px] text-[#6bc4be]">
                {activeEntry.beats[activeSession.beatIndex]?.speaker}
              </p>
              <h3 className="mt-1 font-display text-xl font-semibold text-[#f8fafc] sm:text-3xl">
                {activeEntry.title}
              </h3>
              <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#d7e0ea] sm:text-base">
                {activeEntry.beats[activeSession.beatIndex]?.text}
              </p>
              {activeEntry.beats[activeSession.beatIndex]?.caption && (
                <p className="mt-2 font-mono text-[11px] text-[#8fa1b6]">
                  {activeEntry.beats[activeSession.beatIndex]?.caption}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={activeSession.beatIndex === 0}
              onClick={() => stepBeat(-1)}
              className="inline-flex min-h-[44px] items-center gap-1.5 border border-[#2a384b] bg-[#0d131c] px-4 font-mono text-xs text-[#cbd5e1] hover:border-[#e8aa4f] disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
              Previous Beat
            </button>
            <button
              type="button"
              disabled={activeSession.beatIndex >= activeEntry.beats.length - 1}
              onClick={() => stepBeat(1)}
              className="inline-flex min-h-[44px] items-center gap-1.5 bg-[#e8aa4f] px-4 font-mono text-xs font-semibold text-[#07090d] hover:bg-[#f2be70] disabled:opacity-40"
            >
              Next Beat
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Category Filter Tabs */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setFilter('all');
              }}
              className={`min-h-[38px] whitespace-nowrap border px-3 font-mono text-[11px] transition-colors ${
                filter === 'all'
                  ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                  : 'border-[#223040] bg-[#0c121b] text-[#9fb0c2] hover:border-[#3c4e64]'
              }`}
            >
              All ({entries.length})
            </button>
            {CATEGORY_ORDER.map((cat) => {
              const count = entries.filter((e) => e.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  disabled={count === 0}
                  onClick={() => {
                    soundEngine.playClick();
                    setFilter(cat);
                  }}
                  className={`min-h-[38px] whitespace-nowrap border px-3 font-mono text-[11px] transition-colors disabled:opacity-35 ${
                    filter === cat
                      ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                      : 'border-[#223040] bg-[#0c121b] text-[#9fb0c2] hover:border-[#3c4e64]'
                  }`}
                >
                  {REPLAY_CATEGORY_META[cat].shortLabel} ({count})
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-2 border border-[#1d2734] bg-[#080c12] px-6 py-16 text-center">
              <Film className="h-6 w-6 text-[#6c7e92]" />
              <p className="text-sm text-[#cbd5e1]">No unlocked moments in this category yet.</p>
              <p className="text-xs text-[#7c8ea2]">
                Continue investigating Blackwood to archive scenes, encounters, and endings here.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => startReplay(entry)}
                  className="group flex flex-col overflow-hidden border border-[#223040] bg-[#0b1018] text-left transition-colors hover:border-[#e8aa4f]"
                >
                  <div className="relative h-28 w-full overflow-hidden bg-[#05080d]">
                    <div className="h-full w-full transition-transform duration-300 group-hover:scale-105">
                      <SceneArt theme={entry.artTheme} year={entry.year} />
                    </div>
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0b1018] via-[#0b1018]/25 to-transparent" />
                    <span className="absolute right-2.5 top-2.5 inline-flex h-8 w-8 items-center justify-center border border-[#e8aa4f]/70 bg-[#070b11]/85 text-[#e8aa4f]">
                      <Play className="h-3.5 w-3.5 translate-x-[1px]" />
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3">
                    <div className="font-mono text-[10px] text-[#8ea0b5]">
                      {REPLAY_CATEGORY_META[entry.category].label} · {entry.episodeCode} · {entry.year}
                    </div>
                    <div className="font-display text-lg font-semibold leading-tight text-[#f1f5f9]">
                      {entry.title}
                    </div>
                    <p className="line-clamp-1 text-xs text-[#8ea0b5]">{entry.subtitle}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );

  if (embedded) return content;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060a]/88 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="replay-gallery-title"
    >
      <div className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden border border-[#2a384b] bg-[#090e15] shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#1c2633] bg-[#0c121b] px-4 py-3 sm:px-5">
          <div>
            <p className="font-mono text-[10px] text-[#6bc4be]">
              Director&apos;s Lens · Isolated Archive
            </p>
            <h2
              id="replay-gallery-title"
              className="font-display text-xl font-semibold text-[#f1f5f9] sm:text-2xl"
            >
              Cinematic Replay Gallery
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cinematic Replay Gallery"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#243040] bg-[#101722] text-[#9fb0c2] hover:border-[#e8aa4f] hover:text-[#f8fafc]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>
        {content}
      </div>
    </div>
  );
}
