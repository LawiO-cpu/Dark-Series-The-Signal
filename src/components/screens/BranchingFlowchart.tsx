import { useState } from 'react';
import { EPISODES } from '../../data/episodes';
import { ENDINGS, SEASON_META } from '../../data/world';
import type { GameState, RouteId } from '../../types/game';
import { Check, GitBranch, Lock, RotateCcw } from 'lucide-react';

const ROUTE_COLORS: Record<RouteId, string> = {
  OBSERVER: '#939fae',
  TRUTHSEEKER: '#eab867',
  PROTECTOR: '#77c294',
  PARADOXIST: '#e07b6b',
  ARCHITECT: '#5ba4a4',
};

export function BranchingFlowchart({
  state,
  onEnterEpisode,
}: {
  state: GameState;
  onEnterEpisode: (index: number, useCheckpoint: boolean) => void;
}) {
  const [seasonFilter, setSeasonFilter] = useState<'all' | 1 | 2 | 3>('all');

  const visitedSet = new Set<string>([
    ...state.visitedChoiceIds,
    ...Object.values(state.episodeDecisions),
  ]);
  const totalBranches = EPISODES.reduce((sum, ep) => sum + ep.choices.length, 0);
  const exploredBranches = EPISODES.reduce(
    (sum, ep) => sum + ep.choices.filter((c) => visitedSet.has(c.id)).length,
    0
  );

  const seasonsToShow = seasonFilter === 'all' ? ([1, 2, 3] as const) : ([seasonFilter] as const);

  return (
    <div className="space-y-5">
      {/* Legend & filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border border-[#1f2733] bg-[#0a0e14] p-3.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['all', 1, 2, 3] as const).map((s) => (
            <button
              key={String(s)}
              type="button"
              onClick={() => setSeasonFilter(s)}
              className={`px-3 py-1 font-mono text-[11px] transition-colors ${
                seasonFilter === s
                  ? 'border border-[#d99b43] bg-[#19140c] text-[#eab867]'
                  : 'border border-[#1f2733] text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              {s === 'all' ? 'ALL SEASONS' : `SEASON 0${s}`}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-[10px] text-[#939fae]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 border border-[#d99b43] bg-[#2a1f0f]" />
            ACTIVE RUN
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 border border-[#5ba4a4] bg-[#0c1d20]" />
            PAST TIMELINE
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 border border-dashed border-[#384659]" />
            UNEXPLORED
          </span>
          <span className="text-[#eab867] tabular-nums">
            {exploredBranches}/{totalBranches} BRANCHES · {state.unlockedEndings.length}/{ENDINGS.length} ENDINGS
          </span>
        </div>
      </div>

      {/* Season lanes */}
      <div className="space-y-6">
        {seasonsToShow.map((s) => {
          const eps = EPISODES.filter((e) => e.season === s);
          return (
            <section key={s} className="space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1f2733] pb-1.5">
                <h3 className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">
                  SEASON 0{s} · {SEASON_META[s].title}
                </h3>
                <span className="font-mono text-[10px] text-[#667282]">{SEASON_META[s].years}</span>
              </div>

              <div className="relative space-y-0 pl-5 sm:pl-7">
                {/* Vertical timeline spine */}
                <div
                  className="pointer-events-none absolute top-4 bottom-4 left-2 sm:left-2.5 w-px bg-gradient-to-b from-[#d99b43]/60 via-[#324052] to-[#5ba4a4]/60"
                  aria-hidden="true"
                />

                {eps.map((ep, rowIdx) => {
                  const unlocked = ep.index <= state.highestEpisodeIndex;
                  const isCurrent = ep.index === state.currentEpisodeIndex;
                  const activeChoiceId = state.episodeDecisions[ep.id];
                  const hasCp = !!state.checkpoints[ep.index];
                  const puz = state.puzzleState[ep.puzzle.id];
                  const bestDiff = puz?.bestSolvedDifficulty ?? puz?.solvedDifficulty;

                  return (
                    <div key={ep.id} className={`relative ${rowIdx < eps.length - 1 ? 'pb-4' : ''}`}>
                      {/* Spine node marker */}
                      <span
                        className={`absolute -left-[18px] sm:-left-[23px] top-4 h-3 w-3 rounded-full border ${
                          isCurrent
                            ? 'border-[#eab867] bg-[#d99b43] shadow-[0_0_8px_rgba(234,184,103,0.6)]'
                            : activeChoiceId
                            ? 'border-[#77c294] bg-[#163122]'
                            : unlocked
                            ? 'border-[#5ba4a4] bg-[#0d1c20]'
                            : 'border-[#2c3849] bg-[#07090d]'
                        }`}
                        aria-hidden="true"
                      />

                      <div
                        className={`border p-3.5 transition-colors ${
                          isCurrent
                            ? 'border-[#d99b43] bg-[#12100b]'
                            : unlocked
                            ? 'border-[#212b38] bg-[#0b1017]'
                            : 'border-[#161d27] bg-[#080b10] opacity-55'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">
                              {ep.code}
                            </span>
                            <span className="font-mono text-[10px] text-[#667282]">· {ep.year} ·</span>
                            <strong className="text-sm text-[#f0f4f8]">{ep.title}</strong>
                            {isCurrent && (
                              <span className="border border-[#d99b43]/50 bg-[#1e170a] px-1.5 py-0.5 font-mono text-[10px] text-[#eab867]">
                                CURRENT
                              </span>
                            )}
                            {bestDiff === 'archivist' && !puz?.skipped && (
                              <span className="border border-[#c75a4a]/50 bg-[#1c0f0d] px-1.5 py-0.5 font-mono text-[10px] text-[#e07b6b]">
                                ARCHIVIST LOCK
                              </span>
                            )}
                          </div>

                          {unlocked ? (
                            <div className="flex items-center gap-1.5">
                              {hasCp && (
                                <button
                                  type="button"
                                  onClick={() => onEnterEpisode(ep.index, true)}
                                  className="inline-flex items-center gap-1 border border-[#2c3849] bg-[#0e151f] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#5ba4a4] hover:text-[#9ee0d8]"
                                  title="Rewind timeline to this episode's saved checkpoint to branch differently"
                                >
                                  <RotateCcw className="h-3 w-3" />
                                  Branch
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onEnterEpisode(ep.index, false)}
                                className="border border-[#d99b43]/60 px-2.5 py-1 font-mono text-[10px] text-[#eab867] hover:bg-[#d99b43] hover:text-[#07090d]"
                              >
                                Jump
                              </button>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#556272]">
                              <Lock className="h-3 w-3" /> Locked
                            </span>
                          )}
                        </div>

                        {/* Branch choices strip */}
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {ep.choices.map((ch) => {
                            const isActive = activeChoiceId === ch.id;
                            const seenEver = visitedSet.has(ch.id);
                            const col = ROUTE_COLORS[ch.routeLean];
                            const endObj = ch.endingId
                              ? ENDINGS.find((e) => e.id === ch.endingId)
                              : undefined;
                            const endUnlocked = ch.endingId
                              ? state.unlockedEndings.includes(ch.endingId)
                              : false;

                            return (
                              <div
                                key={ch.id}
                                className={`flex flex-col justify-between gap-1.5 border p-2.5 text-left ${
                                  isActive
                                    ? 'border-[#d99b43] bg-[#1a140a]'
                                    : seenEver
                                    ? 'border-[#335a5f] bg-[#0a1619]'
                                    : 'border-dashed border-[#273242] bg-[#070a0f]'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                                  <span style={{ color: col }}>{ch.routeLean}</span>
                                  {isActive ? (
                                    <span className="inline-flex items-center gap-0.5 text-[#eab867]">
                                      <Check className="h-2.5 w-2.5" /> TAKEN
                                    </span>
                                  ) : seenEver ? (
                                    <span className="inline-flex items-center gap-0.5 text-[#5ba4a4]">
                                      <GitBranch className="h-2.5 w-2.5" /> SEEN
                                    </span>
                                  ) : (
                                    <span className="text-[#4e5b6c]">UNEXPLORED</span>
                                  )}
                                </div>

                                <p
                                  className={`text-xs leading-snug ${
                                    unlocked || seenEver
                                      ? isActive
                                        ? 'text-[#f8f3e8] font-medium'
                                        : 'text-[#b7c2d0]'
                                      : 'text-[#4f5c6d]'
                                  }`}
                                >
                                  {unlocked || seenEver ? ch.title : 'Reach this episode to reveal fork'}
                                </p>

                                {endObj && (
                                  <div
                                    className={`mt-1 border-t pt-1 font-mono text-[10px] ${
                                      endUnlocked
                                        ? 'border-[#2c453a] text-[#77c294]'
                                        : 'border-[#1a222d] text-[#667282]'
                                    }`}
                                  >
                                    → {endObj.code}: {endUnlocked ? endObj.title : 'Ending Locked'}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
