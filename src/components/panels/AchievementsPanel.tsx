import { useEffect, useMemo, useState } from 'react';
import type { AchievementDef, AchievementTier, GameState } from '../../types/game';
import { ACHIEVEMENTS } from '../../data/world';
import {
  ACHIEVEMENT_TIER_META,
  computeAchievementSummary,
  getAchievementProgress,
} from '../../data/achievements';
import { AchievementBadge } from '../visuals/AchievementBadge';
import { soundEngine } from '../../audio/soundEngine';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Lock,
  ShieldCheck,
  Sparkles,
  Target,
  X,
} from 'lucide-react';

type CategoryFilter = 'ALL' | AchievementDef['category'];
type StatusFilter = 'all' | 'unlocked' | 'locked';

const CATEGORY_OPTIONS: Array<{ id: CategoryFilter; label: string }> = [
  { id: 'ALL', label: 'All' },
  { id: 'STORY', label: 'Story' },
  { id: 'DEDUCTION', label: 'Deduction' },
  { id: 'PUZZLE', label: 'Puzzles' },
  { id: 'ARCADE', label: 'Arcade' },
  { id: 'TIMELINE', label: 'Timeline' },
];

const TIER_ORDER: AchievementTier[] = ['field', 'classified', 'archivist', 'anomaly'];

export function AchievementsPanel({ state }: { state: GameState }) {
  const [category, setCategory] = useState<CategoryFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const summary = useMemo(() => computeAchievementSummary(state), [state]);
  const unlockedSet = useMemo(
    () => new Set(state.unlockedAchievements),
    [state.unlockedAchievements]
  );

  const categoryCounts = useMemo(() => {
    const map: Record<CategoryFilter, { unlocked: number; total: number }> = {
      ALL: { unlocked: summary.unlockedCount, total: summary.totalCount },
      STORY: { unlocked: 0, total: 0 },
      DEDUCTION: { unlocked: 0, total: 0 },
      PUZZLE: { unlocked: 0, total: 0 },
      ARCADE: { unlocked: 0, total: 0 },
      TIMELINE: { unlocked: 0, total: 0 },
    };
    for (const a of ACHIEVEMENTS) {
      map[a.category].total += 1;
      if (unlockedSet.has(a.id)) map[a.category].unlocked += 1;
    }
    return map;
  }, [summary.totalCount, summary.unlockedCount, unlockedSet]);

  const filtered = useMemo(() => {
    const tierWeight: Record<AchievementTier, number> = {
      anomaly: 4,
      archivist: 3,
      classified: 2,
      field: 1,
    };
    return ACHIEVEMENTS.filter((a) => {
      if (category !== 'ALL' && a.category !== category) return false;
      const isUnlocked = unlockedSet.has(a.id);
      if (statusFilter === 'unlocked' && !isUnlocked) return false;
      if (statusFilter === 'locked' && isUnlocked) return false;
      return true;
    }).sort((a, b) => {
      const aOpen = unlockedSet.has(a.id) ? 1 : 0;
      const bOpen = unlockedSet.has(b.id) ? 1 : 0;
      if (aOpen !== bOpen) return bOpen - aOpen;
      const aProg = getAchievementProgress(a.id, state);
      const bProg = getAchievementProgress(b.id, state);
      if (!aOpen && aProg.pct !== bProg.pct) return bProg.pct - aProg.pct;
      return tierWeight[b.tier] - tierWeight[a.tier];
    });
  }, [category, state, statusFilter, unlockedSet]);

  const selectedIndex = useMemo(
    () => (selectedId ? filtered.findIndex((a) => a.id === selectedId) : -1),
    [filtered, selectedId]
  );
  const selectedDef = useMemo(
    () => (selectedId ? ACHIEVEMENTS.find((a) => a.id === selectedId) ?? null : null),
    [selectedId]
  );

  useEffect(() => {
    if (!selectedDef) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setSelectedId(null);
      } else if (e.key === 'ArrowRight' && selectedIndex >= 0 && selectedIndex < filtered.length - 1) {
        setSelectedId(filtered[selectedIndex + 1].id);
      } else if (e.key === 'ArrowLeft' && selectedIndex > 0) {
        setSelectedId(filtered[selectedIndex - 1].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filtered, selectedDef, selectedIndex]);

  const rankTierForBadge: AchievementTier =
    summary.rank.level >= 5
      ? 'anomaly'
      : summary.rank.level >= 4
      ? 'archivist'
      : summary.rank.level >= 3
      ? 'classified'
      : 'field';

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* INVESTIGATOR CLEARANCE & TROPHY SUMMARY */}
      <header className="relative overflow-hidden border border-[#253142] bg-[#0a0f16] p-3.5 sm:p-6">
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{
            background: `linear-gradient(90deg, transparent, ${summary.rank.accent}, transparent)`,
          }}
        />
        <div className="flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3 sm:gap-4">
            <AchievementBadge
              emblem={summary.rank.level >= 5 ? 'sovereign' : summary.rank.level >= 3 ? 'constellation' : 'carrier866'}
              tier={rankTierForBadge}
              unlocked={summary.unlockedCount > 0}
              size="md"
              className="sm:hidden"
            />
            <AchievementBadge
              emblem={summary.rank.level >= 5 ? 'sovereign' : summary.rank.level >= 3 ? 'constellation' : 'carrier866'}
              tier={rankTierForBadge}
              unlocked={summary.unlockedCount > 0}
              size="lg"
              className="hidden sm:inline-flex"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px] tracking-[0.14em] sm:tracking-[0.18em]">
                <span style={{ color: summary.rank.accent }}>
                  CLEARANCE {summary.rank.roman} · {summary.rank.title.toUpperCase()}
                </span>
                <span className="text-[#5c6b7e]">/</span>
                <span className="text-[#939fae] tabular-nums">{summary.completionPct}% RECORDED</span>
              </div>
              <h2 className="font-display text-xl leading-tight font-semibold text-[#f0f4f8] sm:text-3xl lg:text-4xl">
                Commendations &amp; Archive Seals
              </h2>
              <p className="max-w-xl text-xs leading-relaxed text-[#a9b4c2] sm:text-sm">
                {summary.rank.tagline}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-[#1c2533] pt-3 font-mono tabular-nums sm:flex sm:items-center sm:gap-6 lg:border-t-0 lg:pt-0">
            <div>
              <span className="block text-[10px] tracking-widest text-[#7c8a9b]">BADGES</span>
              <strong className="text-lg text-[#f7cf80] sm:text-2xl">
                {summary.unlockedCount}
                <span className="text-xs font-normal text-[#6f8094] sm:text-sm"> / {summary.totalCount}</span>
              </strong>
            </div>
            <div>
              <span className="block text-[10px] tracking-widest text-[#7c8a9b]">ARCHIVE PTS</span>
              <strong className="text-lg text-[#f0f4f8] sm:text-2xl">
                {summary.earnedPoints}
                <span className="text-xs font-normal text-[#6f8094] sm:text-sm"> / {summary.maxPoints}</span>
              </strong>
            </div>
          </div>
        </div>

        {/* Next Clearance Progress + Tier Breakdown */}
        <div className="mt-5 space-y-3 border-t border-[#1a222d] pt-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
              <span className="inline-flex items-center gap-1.5 text-[#cbd5e1]">
                <ShieldCheck className="h-3.5 w-3.5" style={{ color: summary.rank.accent }} />
                {summary.nextRank
                  ? `Next Clearance: ${summary.nextRank.roman} · ${summary.nextRank.title}`
                  : 'Maximum Clearance Achieved · All Archive Protocols Open'}
              </span>
              <span className="text-[#939fae]">
                {summary.nextRank
                  ? `${summary.nextRank.minPoints - summary.earnedPoints} PTS remaining (${summary.rankProgressPct}%)`
                  : `${summary.earnedPoints} PTS TOTAL`}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden bg-[#131b26]">
              <div
                className="h-full transition-[width] duration-500"
                style={{
                  width: `${summary.rankProgressPct}%`,
                  background: `linear-gradient(90deg, ${summary.rank.accent}, #f7cf80)`,
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 font-mono text-[10px] tabular-nums sm:grid-cols-4">
            {TIER_ORDER.map((t) => {
              const meta = ACHIEVEMENT_TIER_META[t];
              const counts = summary.tierCounts[t];
              return (
                <div
                  key={t}
                  className="flex items-center justify-between border border-[#1a2330] bg-[#080c12] px-2.5 py-2"
                >
                  <span style={{ color: meta.accent }}>{meta.label}</span>
                  <span className="text-[#cbd5e1]">
                    {counts.unlocked}
                    <span className="text-[#667282]">/{counts.total}</span>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </header>

      {/* ACTIVE CHASE SPOTLIGHT (ONLY IF PARTIALLY PROGRESSED LOCKED BADGES EXIST) */}
      {summary.spotlightLocked.length > 0 && (
        <section className="space-y-2">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] sm:tracking-[0.16em]">
            <span className="inline-flex items-center gap-1.5 text-[#eab867]">
              <Target className="h-3.5 w-3.5 shrink-0" />
              CLOSE TO UNLOCKING
            </span>
            <span className="hidden text-[#7c8a9b] sm:inline">TAP ANY BADGE FOR UNSEAL INTEL</span>
            <span className="text-[#7c8a9b] sm:hidden">SWIPE · TAP TO INSPECT</span>
          </div>
          <div className="grid grid-flow-col auto-cols-[84%] gap-2.5 overflow-x-auto snap-x snap-mandatory cockpit-scroll pb-1 sm:grid-flow-row sm:auto-cols-auto sm:grid-cols-3 sm:overflow-visible sm:pb-0">
            {summary.spotlightLocked.map(({ def, progress }) => {
              const meta = ACHIEVEMENT_TIER_META[def.tier];
              return (
                <button
                  key={def.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedId(def.id);
                  }}
                  className="snap-start touch-manipulation flex min-h-[76px] items-center gap-3 border border-[#232f40] bg-[#0c1118] p-3 text-left transition-colors hover:border-[#d99b43]/70 hover:bg-[#111722]"
                >
                  <AchievementBadge
                    emblem={def.emblem}
                    tier={def.tier}
                    unlocked={false}
                    secret={def.secret}
                    size="sm"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                      <span style={{ color: meta.accent }}>{def.code}</span>
                      <span className="text-[#eab867]">{progress.pct}%</span>
                    </div>
                    <strong className="block truncate text-xs text-[#f0f4f8]">
                      {def.secret ? 'Classified Seal' : def.title}
                    </strong>
                    <div className="h-1 w-full overflow-hidden bg-[#17202d]">
                      <div
                        className="h-full"
                        style={{ width: `${progress.pct}%`, backgroundColor: meta.accent }}
                      />
                    </div>
                    <span className="block truncate font-mono text-[10px] text-[#8c9bae] tabular-nums">
                      {progress.current}/{progress.target} {progress.unitLabel}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* FILTER & STATUS CONTROLS */}
      <div className="flex flex-col gap-2.5 border-b border-[#1f2733] pb-3.5 sm:flex-row sm:items-center sm:justify-between sm:pb-4">
        <div
          className="flex flex-nowrap gap-1.5 overflow-x-auto cockpit-scroll pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0"
          role="tablist"
          aria-label="Achievement categories"
        >
          {CATEGORY_OPTIONS.map((opt) => {
            const active = category === opt.id;
            const c = categoryCounts[opt.id];
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundEngine.playClick();
                  setCategory(opt.id);
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap border px-3 font-mono text-[11px] transition-colors tabular-nums touch-manipulation sm:min-h-[34px] sm:px-2.5 ${
                  active
                    ? 'border-[#d99b43] bg-[#1a140c] text-[#f7cf80]'
                    : 'border-[#202b3a] bg-[#0b1017] text-[#939fae] hover:border-[#39495f] hover:text-[#e6eaef]'
                }`}
              >
                <span>{opt.label}</span>
                <span className="opacity-70">{c.unlocked}/{c.total}</span>
              </button>
            );
          })}
        </div>

        <div className="grid w-full grid-cols-3 gap-1.5 font-mono text-[11px] sm:flex sm:w-auto sm:items-center sm:gap-1">
          {(['all', 'unlocked', 'locked'] as StatusFilter[]).map((st) => {
            const active = statusFilter === st;
            const label =
              st === 'all'
                ? 'All'
                : st === 'unlocked'
                ? `Earned (${summary.unlockedCount})`
                : `Locked (${summary.totalCount - summary.unlockedCount})`;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setStatusFilter(st);
                }}
                className={`inline-flex min-h-[44px] items-center justify-center whitespace-nowrap border px-2 transition-colors tabular-nums touch-manipulation sm:min-h-[34px] sm:px-2.5 ${
                  active
                    ? 'border-[#5ba4a4] bg-[#0c1a1d] text-[#7be3da]'
                    : 'border-[#1d2735] bg-[#090d13] text-[#8c9bae] hover:text-[#e6eaef]'
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* BADGE RACK GRID */}
      {filtered.length === 0 ? (
        <div className="border border-dashed border-[#243143] bg-[#0a0e14] px-5 py-10 text-center space-y-2">
          <Award className="mx-auto h-7 w-7 text-[#667282]" />
          <p className="text-sm text-[#cbd5e1]">No commendations match this filter yet.</p>
          <p className="font-mono text-[11px] text-[#7c8a9b]">
            Switch back to All or explore another category to inspect earn conditions.
          </p>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3">
          {filtered.map((a) => {
            const unlocked = unlockedSet.has(a.id);
            const meta = ACHIEVEMENT_TIER_META[a.tier];
            const prog = getAchievementProgress(a.id, state);
            const isClassifiedLocked = !unlocked && !!a.secret && prog.current === 0;

            return (
              <button
                key={a.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setSelectedId(a.id);
                }}
                className={`group touch-manipulation relative flex items-start gap-3 border p-3.5 text-left transition-all sm:gap-3.5 sm:p-4 ${
                  unlocked
                    ? `${meta.borderClass} bg-[#0e1218] hover:-translate-y-0.5 hover:bg-[#141922]`
                    : 'border-[#1c2533] bg-[#090d13] hover:border-[#324156] hover:bg-[#0d131c]'
                }`}
              >
                <AchievementBadge
                  emblem={a.emblem}
                  tier={a.tier}
                  unlocked={unlocked}
                  secret={a.secret}
                  size="md"
                  className="mt-0.5 transition-transform duration-200 group-hover:scale-105"
                />

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] tabular-nums">
                    <span className="truncate" style={{ color: unlocked ? meta.accent : '#7c8a9b' }}>
                      {a.code} · {meta.label} · +{a.points}
                    </span>
                    {unlocked ? (
                      <span className="inline-flex shrink-0 items-center gap-1 text-[#77c294]">
                        <Check className="h-3 w-3" />
                        EARNED
                      </span>
                    ) : (
                      <Lock className="h-3 w-3 shrink-0 text-[#5c6b7e]" />
                    )}
                  </div>

                  <strong
                    className={`block text-sm leading-snug ${
                      unlocked ? 'text-[#f8fafc]' : 'text-[#c4d0de]'
                    }`}
                  >
                    {isClassifiedLocked ? 'Classified Anomaly Seal' : a.title}
                  </strong>

                  <p className="text-xs leading-relaxed text-[#939fae]">
                    {isClassifiedLocked
                      ? 'Unsealed only through hidden 86.6 FM cabinet or multi-cycle divergence.'
                      : a.description}
                  </p>

                  {!unlocked && prog.showBar && (
                    <div className="space-y-1 pt-1">
                      <div className="h-1 w-full overflow-hidden bg-[#17202c]">
                        <div
                          className="h-full transition-[width] duration-300"
                          style={{
                            width: `${prog.pct}%`,
                            backgroundColor: prog.current > 0 ? meta.accent : '#2a3748',
                          }}
                        />
                      </div>
                      <div className="flex items-center justify-between font-mono text-[10px] text-[#7c8a9b] tabular-nums">
                        <span>
                          {prog.current} / {prog.target} {prog.unitLabel}
                        </span>
                        <span>{prog.pct}%</span>
                      </div>
                    </div>
                  )}

                  {!unlocked && !prog.showBar && !isClassifiedLocked && (
                    <p className="pt-0.5 font-mono text-[10px] text-[#7c8a9b]">
                      Inspect for unseal protocol →
                    </p>
                  )}

                  {unlocked && (
                    <p className="pt-0.5 font-mono text-[10px] text-[#eab867]/90">
                      {a.category} · Inspect commendation →
                    </p>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* BADGE INSPECTOR MODAL */}
      {selectedDef && (() => {
        const unlocked = unlockedSet.has(selectedDef.id);
        const meta = ACHIEVEMENT_TIER_META[selectedDef.tier];
        const prog = getAchievementProgress(selectedDef.id, state);
        const isSecretHidden = !unlocked && !!selectedDef.secret && prog.current === 0;
        const canPrev = selectedIndex > 0;
        const canNext = selectedIndex >= 0 && selectedIndex < filtered.length - 1;

        return (
          <div
            className="modal-safe-pad fixed inset-0 z-[75] flex items-center justify-center overflow-y-auto bg-black/80 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-label={`Badge details: ${isSecretHidden ? 'Classified Anomaly Seal' : selectedDef.title}`}
            onClick={() => setSelectedId(null)}
          >
            <div
              className={`my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-lg flex-col overflow-hidden border bg-[#0b1017] shadow-2xl sm:max-h-[90dvh] ${
                unlocked ? meta.borderClass : 'border-[#273344]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[#1c2635] bg-[#090d14] px-4 py-2.5 sm:px-6 sm:py-3.5">
                <div className="min-w-0 truncate font-mono text-[10px] tracking-[0.16em] tabular-nums">
                  <span style={{ color: meta.accent }}>
                    {selectedDef.code} · {meta.rankLabel.toUpperCase()}
                  </span>
                  <span className="text-[#5c6b7e]"> · </span>
                  <span className="text-[#939fae]">{selectedDef.category}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Close badge details"
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center border border-[#232f40] text-[#939fae] touch-manipulation hover:border-[#d99b43] hover:text-[#f0f4f8] sm:min-h-[34px] sm:min-w-[34px]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll p-4 sm:p-6">
                <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:items-start sm:gap-5 sm:text-left">
                  <div className="flex shrink-0 flex-col items-center gap-2 border border-[#1c2533] bg-[#070a0f] p-3.5 sm:p-4">
                    <AchievementBadge
                      emblem={selectedDef.emblem}
                      tier={selectedDef.tier}
                      unlocked={unlocked}
                      secret={selectedDef.secret}
                      size="xl"
                    />
                    <span
                      className="font-mono text-[10px] tracking-widest tabular-nums"
                      style={{ color: unlocked ? meta.bright : '#7c8a9b' }}
                    >
                      {unlocked ? `+${selectedDef.points} PTS EARNED` : `${selectedDef.points} PTS`}
                    </span>
                  </div>

                  <div className="min-w-0 flex-1 space-y-3">
                    <div>
                      <div className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-widest">
                        {unlocked ? (
                          <span className="inline-flex items-center gap-1 text-[#77c294]">
                            <Sparkles className="h-3 w-3" />
                            SEAL RECORDED IN TIMELINE
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#939fae]">
                            <Lock className="h-3 w-3" />
                            SEAL LOCKED
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
                        {isSecretHidden ? 'Classified Anomaly Seal' : selectedDef.title}
                      </h3>
                    </div>

                    <p className="text-sm leading-relaxed text-[#cbd5e1]">
                      {isSecretHidden
                        ? 'This anomaly badge remains sealed until you uncover hidden 86.6 FM artifacts or multiple divergent endings.'
                        : selectedDef.description}
                    </p>

                    {prog.showBar && (
                      <div className="space-y-1.5 border border-[#1b2432] bg-[#080c12] p-3 text-left">
                        <div className="flex items-center justify-between font-mono text-[10px] tabular-nums">
                          <span className="text-[#939fae]">PROGRESS</span>
                          <span style={{ color: meta.bright }}>
                            {prog.current} / {prog.target} {prog.unitLabel} ({prog.pct}%)
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden bg-[#151e2a]">
                          <div
                            className="h-full"
                            style={{ width: `${prog.pct}%`, backgroundColor: meta.accent }}
                          />
                        </div>
                      </div>
                    )}

                    <div className="border border-[#d99b43]/35 bg-[#12100b] px-3.5 py-2.5 text-left">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-widest text-[#eab867]">
                        <Compass className="h-3 w-3" />
                        {unlocked ? 'ARCHIVE NOTE' : 'UNSEAL PROTOCOL'}
                      </span>
                      <p className="mt-1 text-xs leading-relaxed text-[#e4d6b8]">
                        {unlocked
                          ? selectedDef.rewardNote
                          : isSecretHidden
                          ? 'Follow Orbit Arcade oddities beyond Cabinet 06 or pursue all endings across Season 3 branches.'
                          : selectedDef.hint}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 items-center justify-between border-t border-[#1c2635] bg-[#090d14] px-4 py-2.5 sm:px-6 sm:py-3">
                <button
                  type="button"
                  disabled={!canPrev}
                  onClick={() => canPrev && setSelectedId(filtered[selectedIndex - 1].id)}
                  className="inline-flex min-h-[44px] min-w-[84px] items-center justify-center gap-1 border border-[#232f40] px-3 font-mono text-[11px] whitespace-nowrap text-[#cbd5e1] touch-manipulation hover:border-[#d99b43] disabled:opacity-35 sm:min-h-[34px] sm:min-w-0"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="font-mono text-[10px] text-[#7c8a9b] tabular-nums">
                  {selectedIndex >= 0 ? `${selectedIndex + 1} / ${filtered.length}` : ''}
                </span>
                <button
                  type="button"
                  disabled={!canNext}
                  onClick={() => canNext && setSelectedId(filtered[selectedIndex + 1].id)}
                  className="inline-flex min-h-[44px] min-w-[84px] items-center justify-center gap-1 border border-[#232f40] px-3 font-mono text-[11px] whitespace-nowrap text-[#cbd5e1] touch-manipulation hover:border-[#d99b43] disabled:opacity-35 sm:min-h-[34px] sm:min-w-0"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
