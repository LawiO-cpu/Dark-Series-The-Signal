import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { EPISODES } from '../../data/episodes';
import { ENDINGS, SEASON_META } from '../../data/world';
import { DIFFICULTY_META } from '../../data/puzzleLore';
import {
  buildCaseDossierReport,
  computeCharacterEpilogues,
} from '../../data/benchmarkEnrichments';
import { computeEndingBreakdown } from '../../data/immersiveSystems';
import {
  DEFAULT_SECOND_CYCLE_PERKS,
  MASTER_ARCHIVE_CODA,
  buildShareableTransmissionCard,
  computeCompletionMetrics,
  getCycleTierInfo,
  toRomanCycle,
} from '../../data/secondCycleData';
import { computeAchievementSummary } from '../../data/achievements';
import { computeActionableGuidance } from '../../data/guidanceSystems';
import {
  fetchGlobalRelayMap,
  trackFunnelStep,
  type GlobalRelayMapData,
} from '../../telemetry/telemetryClient';
import type {
  CycleArchiveEntry,
  EpisodeDef,
  GameState,
  PuzzleDifficulty,
  SecondCycleCarryoverOptions,
} from '../../types/game';
import { computeCaseResolution, computeRoute } from '../../state/gameReducer';
import { soundEngine } from '../../audio/soundEngine';
import { CoverArt, EndingArt } from '../visuals/SceneArt';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import { useLanguage } from '../../i18n/LanguageContext';
import { OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import { AsciiMagicStage } from '../visuals/AsciiMagicStage';

const AnomalyThreeStage = lazy(() =>
  import('../visuals/AnomalyThreeStage').then((m) => ({ default: m.AnomalyThreeStage }))
);
import { PWAInstallButton } from '../pwa/PWAControls';
import { SectionErrorBoundary } from '../pwa/ErrorBoundary';
import { CreditsModal } from '../modals/CreditsModal';
import { BranchingFlowchart } from './BranchingFlowchart';

export interface EndingCinematographySpec {
  accent: string;
  secondary: string;
  vignetteCss: string;
  filterCss: string;
  motto: string;
}

export const ENDING_CINEMATOGRAPHY: Record<string, EndingCinematographySpec> = {
  end_quiet_band: {
    accent: '#9fb4c7',
    secondary: '#d99b43',
    vignetteCss: 'from-[#06090e] via-[#0b131e]/25 to-[#06090e]/55',
    filterCss: 'saturate(0.68) contrast(1.04)',
    motto: '00.0 FM · Stillness restored',
  },
  end_eternal_866: {
    accent: '#eab867',
    secondary: '#70c7c4',
    vignetteCss: 'from-[#0d0a06] via-[#1c1308]/20 to-[#07090d]/45',
    filterCss: 'saturate(1.08) contrast(1.06)',
    motto: '86.6 FM ∞ · The loop endures',
  },
  end_mercy_crossing: {
    accent: '#70c7c4',
    secondary: '#e8c68c',
    vignetteCss: 'from-[#060c10] via-[#0d2028]/25 to-[#060a0e]/45',
    filterCss: 'saturate(0.95) brightness(1.02)',
    motto: 'Single passage · Dawn breaks',
  },
  end_open_fracture: {
    accent: '#e27463',
    secondary: '#70c7c4',
    vignetteCss: 'from-[#100809] via-[#1a0d16]/25 to-[#07090d]/50',
    filterCss: 'saturate(1.18) contrast(1.1)',
    motto: '1920 · 1953 · 1986 · 2019',
  },
  end_unwitnessed: {
    accent: '#8a99ab',
    secondary: '#9fb4c7',
    vignetteCss: 'from-[#06080c] via-transparent to-[#05070b]/60',
    filterCss: 'saturate(0.55) contrast(1.08)',
    motto: 'Sealed dossier · Receiver only',
  },
  end_true_origin: {
    accent: '#f7cf80',
    secondary: '#9ee0d8',
    vignetteCss: 'from-[#0b0906] via-[#211a0c]/20 to-[#06080c]/42',
    filterCss: 'saturate(1.05) brightness(1.04)',
    motto: '1920 · Unbent century',
  },
};

function EndingGeometricEmblem({
  endingId,
  accent,
  secondary,
}: {
  endingId: string;
  accent: string;
  secondary: string;
}) {
  return (
    <svg
      viewBox="0 0 80 80"
      className="pointer-events-none h-14 w-14 shrink-0 opacity-85 sm:h-16 sm:w-16"
      aria-hidden="true"
    >
      <circle cx="40" cy="40" r="32" fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="1" />
      {endingId === 'end_quiet_band' && (
        <line x1="14" y1="40" x2="66" y2="40" stroke={accent} strokeWidth="2" strokeDasharray="3 4" />
      )}
      {endingId === 'end_eternal_866' && (
        <>
          <circle cx="40" cy="40" r="19" fill="none" stroke={accent} strokeWidth="1.6" />
          <polygon points="40,18 60,52 20,52" fill="none" stroke={secondary} strokeWidth="1.4" />
        </>
      )}
      {endingId === 'end_mercy_crossing' && (
        <>
          <path d="M18 46 Q40 18 62 46" fill="none" stroke={accent} strokeWidth="1.8" />
          <line x1="40" y1="22" x2="40" y2="58" stroke={secondary} strokeWidth="1.4" />
        </>
      )}
      {endingId === 'end_open_fracture' && (
        <>
          <polygon points="40,12 68,40 40,68 12,40" fill="none" stroke={accent} strokeWidth="1.6" />
          <polygon points="40,22 58,40 40,58 22,40" fill="none" stroke={secondary} strokeWidth="1.3" />
        </>
      )}
      {endingId === 'end_unwitnessed' && (
        <rect x="24" y="24" width="32" height="32" fill="none" stroke={accent} strokeWidth="1.6" />
      )}
      {endingId === 'end_true_origin' && (
        <>
          <circle cx="40" cy="40" r="8" fill={accent} fillOpacity="0.8" />
          <polygon points="40,12 64,54 16,54" fill="none" stroke={accent} strokeWidth="1.6" />
          <circle cx="40" cy="40" r="24" fill="none" stroke={secondary} strokeWidth="1" strokeDasharray="4 4" />
        </>
      )}
    </svg>
  );
}
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  GitBranch,
  Globe2,
  Lock,
  Printer,
  Radio,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';

export interface IncomingShareContext {
  episode: EpisodeDef;
  refSource: string;
}

/* ========================= LANDING SCREEN ========================= */
export function LandingScreen({
  state,
  hasSave,
  settingsReducedMotion = false,
  settingsAudioEnabled = true,
  incomingShareContext = null,
  onDismissIncomingShare,
  onJumpToSharedEpisode,
  onContinue,
  onInstantPlay,
  onNewGame,
  onOpenChapters,
  onOpenGallery,
  onOpenSettings,
  onOpenGlobalMap,
  onOpenSignalRunTeaser,
  onOpenBreakMode,
}: {
  state: GameState;
  hasSave: boolean;
  settingsReducedMotion?: boolean;
  settingsAudioEnabled?: boolean;
  incomingShareContext?: IncomingShareContext | null;
  onDismissIncomingShare?: () => void;
  onJumpToSharedEpisode?: (episodeIndex: number) => void;
  onContinue: () => void;
  onInstantPlay: () => void;
  onNewGame: () => void;
  onOpenChapters: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onOpenGlobalMap?: () => void;
  onOpenSignalRunTeaser?: () => void;
  onOpenBreakMode?: () => void;
}) {
  const { t } = useLanguage();
  const ep = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const route = computeRoute(state);
  const casePct = computeCaseResolution(state);
  const cycleTier = getCycleTierInfo(state);
  const achSummary = computeAchievementSummary(state);
  const s2Unlocked = state.highestEpisodeIndex >= 5;
  const s3Unlocked = state.highestEpisodeIndex >= 10;

  const [previewActive, setPreviewActive] = useState(false);
  const [previewPhase, setPreviewPhase] = useState<'carrier' | 'clock'>('carrier');
  const [relaySummary, setRelaySummary] = useState<GlobalRelayMapData | null>(null);
  const [creditsOpen, setCreditsOpen] = useState(false);

  useEffect(() => {
    trackFunnelStep(
      'landing_viewed',
      incomingShareContext?.episode.id ?? (hasSave ? ep.id : 's1e1'),
      hasSave ? 'returning' : 'fresh',
      state.cycleCount ?? 1
    );
  }, [ep.id, hasSave, incomingShareContext?.episode.id, state.cycleCount]);

  useEffect(() => {
    let active = true;
    void fetchGlobalRelayMap({ range: 'all', docLimit: 300 })
      .then((data) => {
        if (active) setRelaySummary(data);
      })
      .catch(() => {
        // Offline fallback handled cleanly by null state
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!previewActive) return;
    if (settingsReducedMotion) {
      setPreviewPhase('carrier');
      return;
    }
    const id = window.setInterval(() => {
      setPreviewPhase((p) => (p === 'carrier' ? 'clock' : 'carrier'));
    }, 3200);
    return () => window.clearInterval(id);
  }, [previewActive, settingsReducedMotion]);

  useEffect(() => {
    return () => {
      soundEngine.setRadioMonitor(false);
    };
  }, []);

  const toggleHeroPreview = () => {
    const next = !previewActive;
    setPreviewActive(next);
    soundEngine.playHeroSignalPreview(next);
    if (next) {
      trackFunnelStep(
        'hero_preview',
        incomingShareContext?.episode.id ?? 's1e1',
        settingsAudioEnabled ? 'audio_on' : 'visual_only',
        state.cycleCount ?? 1
      );
    }
  };

  const nextLeadLabel = useMemo(() => {
    if (!hasSave) return '';
    const guidance = computeActionableGuidance(state, ep);
    const puzzleSolved = Boolean(state.puzzleState[ep.puzzle.id]?.solved);
    const decisionMade = Boolean(state.episodeDecisions[ep.id]);
    const inspectedCount = (state.inspectedHotspots[ep.id] ?? []).length;
    const totalHotspots = ep.hotspots.length;

    if (puzzleSolved && !decisionMade) {
      return `Make episode decision (${ep.code})`;
    }
    if (!puzzleSolved) {
      return `Crack "${ep.puzzle.title}"`;
    }
    if (inspectedCount < totalHotspots) {
      const rem = totalHotspots - inspectedCount;
      return `Inspect ${rem} remaining scene lead${rem > 1 ? 's' : ''}`;
    }
    if (guidance.caseCount > 0) {
      return `Link ${guidance.caseCount} open Case File deduction${guidance.caseCount > 1 ? 's' : ''}`;
    }
    if (guidance.mapCount > 0) {
      return `Scan ${guidance.mapCount} temporal anomaly indicator${guidance.mapCount > 1 ? 's' : ''}`;
    }
    return `Advance ${ep.locationLabel} (${ep.year})`;
  }, [ep, hasSave, state]);

  const topRelayNode = relaySummary?.nodes[0] ?? null;
  const topRelayEp = topRelayNode
    ? EPISODES.find((item) => item.id === topRelayNode.topEpisode) ?? null
    : null;

  const sharedEp = incomingShareContext?.episode ?? null;
  const canJumpShared =
    Boolean(sharedEp) &&
    hasSave &&
    (sharedEp?.index ?? 99) <= state.highestEpisodeIndex &&
    Boolean(onJumpToSharedEpisode);

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-[1360px] flex-col justify-between gap-2.5 px-3 pt-2 pb-4 sm:gap-3.5 sm:px-6 sm:pt-3 sm:pb-5 lg:gap-3.5 lg:px-8 lg:pt-3.5 lg:pb-4">
      {/* Compact utility & feature meta row */}
      <div className="relative z-10 flex shrink-0 flex-col gap-1.5 border-b border-[#1a222d] pb-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-3 sm:pb-2">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] tracking-[0.14em] text-[#939fae] sm:gap-3 sm:text-xs sm:tracking-[0.18em]">
          <span className="truncate">
            DARK SERIES <span className="text-[#d99b43]">·</span> SIGNAL 1986
          </span>
          <span className="hidden text-[10px] tracking-[0.14em] text-[#667282] xl:inline">
            {t.landing.utilityMeta}
          </span>
          {cycleTier.isSecondCycle && (
            <span className="border border-[#d99b43]/60 bg-[#17120a] px-2 py-0.5 text-[10px] tabular-nums tracking-[0.14em] text-[#eab867]">
              CYCLE {cycleTier.roman} · {state.unlockedEndings.length}/{ENDINGS.length} ENDINGS
            </span>
          )}
        </div>
        <div className="flex w-full min-w-0 flex-wrap items-center gap-1.5 sm:w-auto sm:flex-nowrap sm:shrink-0 sm:gap-2">
          <PWAInstallButton compact />
          {onOpenGlobalMap && (
            <button
              type="button"
              onClick={onOpenGlobalMap}
              aria-label={t.landing.globalNetwork || 'Global Signal Network'}
              className="inline-flex min-h-[44px] min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap border border-[#253040] bg-[#0c1118] px-2.5 py-1 font-mono text-[10px] tabular-nums text-[#cbd5e1] transition-colors touch-manipulation hover:border-[#5ce1d4] hover:text-[#f0f4f8] sm:min-h-[34px] sm:flex-none sm:px-3 sm:py-1.5 sm:text-[11px]"
            >
              <Globe2 className="h-3.5 w-3.5 shrink-0 text-[#5ce1d4]" />
              <span className="truncate">
                <span className="hidden sm:inline">{t.landing.globalNetwork || 'Global Signal Network'}</span>
                <span className="sm:hidden">{t.landing.globalNetworkShort}</span>
                {relaySummary && relaySummary.liveCount > 0
                  ? ` · ${relaySummary.liveCount} live`
                  : relaySummary && relaySummary.recentCount > 0
                  ? ` · ${relaySummary.recentCount}`
                  : relaySummary && relaySummary.countriesCount > 0
                  ? ` · ${relaySummary.countriesCount}`
                  : ''}
              </span>
            </button>
          )}
          <LanguageSwitcher variant="compact" />
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border border-[#253040] bg-[#0c1118] px-3 py-1 font-mono text-[10px] text-[#cbd5e1] transition-colors touch-manipulation hover:border-[#d99b43] hover:text-[#f0f4f8] sm:min-h-[34px] sm:px-3 sm:py-1.5 sm:text-[11px]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#d99b43]" />
            <span>{t.landing.settings}</span>
          </button>
        </div>
      </div>

      {/* Main 2-column viewport-scaled hero */}
      <div className="grid flex-1 items-center gap-4 sm:gap-5 lg:grid-cols-[1.12fr_1fr] lg:gap-8 xl:gap-10">
        <div className="relative aspect-[16/9] min-h-[190px] w-full overflow-hidden border border-[#1f2733] sm:min-h-[240px] lg:max-h-[415px] lg:min-h-[280px] xl:max-h-[460px]">
          <div className={`h-full w-full ${settingsReducedMotion ? '' : 'title-living-drift'}`}>
            <CoverArt />
          </div>

          {/* Interactive 86.6 FM carrier 3D WebGL field + ASCII trace when toggled */}
          {previewActive && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#06090f]/60">
              {!settingsReducedMotion && (
                <SectionErrorBoundary label="Signal Field" fallback={null}>
                  <Suspense fallback={null}>
                    <div className="pointer-events-none absolute inset-0 opacity-72 mix-blend-screen">
                      <AnomalyThreeStage
                        mode="carrier_hero"
                        intensity01={0.78}
                        reducedMotion={false}
                      />
                    </div>
                  </Suspense>
                </SectionErrorBoundary>
              )}
              <AsciiMagicStage
                preset={previewPhase === 'clock' ? 'clock_0212' : 'carrier_wave'}
                variant="backdrop"
                clockValue="02:12"
                cols={42}
                rows={11}
                fps={10}
                intensity01={0.85}
                accentHex="#eab867"
                secondaryHex="#70c7c4"
                reducedMotion={settingsReducedMotion}
                className="relative z-[1] opacity-75"
              />
            </div>
          )}

          {/* Tune 86.6 FM Preview Trigger */}
          <div className="absolute top-2.5 right-2.5 z-10 sm:top-3 sm:right-3">
            <button
              type="button"
              aria-pressed={previewActive}
              onClick={toggleHeroPreview}
              className={`inline-flex min-h-[44px] items-center gap-1.5 whitespace-nowrap border px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] transition-colors touch-manipulation sm:min-h-[34px] ${
                previewActive
                  ? 'border-[#d99b43] bg-[#1a1308]/95 text-[#f7dfad]'
                  : 'border-[#2c3849] bg-[#070a0f]/92 text-[#e2e8f0] hover:border-[#d99b43] hover:text-[#f7dfad]'
              }`}
            >
              {previewActive ? (
                <>
                  {settingsAudioEnabled ? (
                    <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#eab867]" />
                  ) : (
                    <VolumeX className="h-3.5 w-3.5 shrink-0 text-[#eab867]" />
                  )}
                  <span>{t.landing.stopRadio}</span>
                </>
              ) : (
                <>
                  <Radio className="h-3.5 w-3.5 shrink-0 text-[#70c7c4]" />
                  <span>{t.landing.tuneRadio}</span>
                </>
              )}
            </button>
          </div>

          <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#06080c]/95 via-[#06080c]/65 to-transparent px-3 pt-4 pb-2 sm:px-4 sm:pt-6 sm:pb-2.5">
            {previewActive && (
              <p className="mb-1 truncate font-mono text-[10px] tracking-[0.06em] text-[#f5d79b] sm:text-[11px]">
                {settingsAudioEnabled
                  ? '“Daniel? Don’t follow the 02:12 tape into the clearing…”'
                  : '86.6 FM visual carrier sweep active · Enable Sound for live audio'}
              </p>
            )}
            <div className="mb-1 flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.12em] text-[#939fae] sm:tracking-[0.18em]">
              <span className="truncate text-[#eab867]">
                {previewActive ? '86.6 FM · RECEIVER LOCKED' : '86.6 FM · CARRIER TRACE'}
              </span>
              <span className="shrink-0 tabular-nums">BLACKWOOD · 02:12</span>
            </div>
            <OscilloscopeCanvas
              heightClass="h-6 sm:h-7"
              grid={false}
              color="#d99b43"
              secondaryColor="#5ba4a4"
              frequency={previewActive ? 3.8 : 2.6}
              amplitude={previewActive ? 0.84 : 0.52}
              noise={previewActive ? 0.22 : 0.14}
              speed={previewActive ? 2.1 : 1.35}
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col justify-center space-y-2.5 py-0.5 sm:space-y-3 lg:space-y-3">
          {sharedEp && (
            <div className="flex items-start justify-between gap-2.5 border border-[#2f4255] bg-[#0b131d] px-3 py-2 sm:px-3.5">
              <div className="min-w-0 flex-1 space-y-1">
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#70c7c4]">
                  INTERCEPTED SIGNAL · {sharedEp.code} · {sharedEp.year}
                </p>
                <p className="text-xs leading-snug text-[#dce5ef]">
                  A listener relayed <strong className="font-medium text-[#f8fafc]">{sharedEp.title}</strong> ({sharedEp.frequencyCode}). Begin Episode 1 to trace how the broadcast reaches {sharedEp.year}
                  {canJumpShared ? ', or jump directly.' : '.'}
                </p>
                {canJumpShared && (
                  <button
                    type="button"
                    onClick={() => onJumpToSharedEpisode?.(sharedEp.index)}
                    className="inline-flex min-h-[32px] items-center gap-1 font-mono text-[11px] font-medium text-[#eab867] underline-offset-4 hover:underline"
                  >
                    Open {sharedEp.code} directly
                    <ArrowRight className="h-3 w-3" />
                  </button>
                )}
              </div>
              {onDismissIncomingShare && (
                <button
                  type="button"
                  onClick={onDismissIncomingShare}
                  aria-label="Dismiss intercepted signal notice"
                  className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center text-[#7c8a9b] hover:text-[#f0f4f8]"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          )}

          <p className="font-mono text-[10px] tracking-[0.2em] text-[#d99b43] sm:text-[11px] sm:tracking-[0.22em]">
            {t.landing.eyebrow}
          </p>

          <h1
            className="font-display text-[clamp(1.9rem,7.2vw,3rem)] font-semibold leading-[1.02] tracking-tight text-[#f0f4f8] lg:text-[clamp(2.35rem,4.1vw,3.9rem)]"
            style={{ textWrap: 'balance' }}
          >
            {t.landing.heroLine1}
            <br />
            <em className="font-normal italic text-[#e8c68c]">{t.landing.heroLine2}</em>
          </h1>

          <p className="max-w-lg text-sm leading-relaxed text-[#a9b4c2] sm:text-[15px]">
            {t.landing.heroSub}
          </p>

          {hasSave && (
            <div className="flex flex-col gap-2 border border-[#2b3647] bg-[#0c1118] px-3 py-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-3.5">
              <div className="min-w-0 flex-1">
                <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">{t.landing.welcomeBack}</span>
                <strong className="block truncate text-sm text-[#f0f4f8]">{state.playerName || 'Investigator'}</strong>
                <p className="truncate text-[11px] text-[#cbd5e1]">
                  S{ep.season} E{ep.episodeNum} · {ep.title}
                </p>
                {nextLeadLabel && (
                  <p className="mt-0.5 truncate font-mono text-[10px] text-[#70c7c4]">
                    Next lead: {nextLeadLabel}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2 border-t border-[#1b2432] pt-1.5 font-mono text-left tabular-nums sm:flex sm:shrink-0 sm:gap-4 sm:border-t-0 sm:pt-0 sm:text-right">
                <div>
                  <strong className="block text-xs text-[#eab867]">{route.id}</strong>
                  <small className="text-[10px] text-[#667282]">{t.landing.routeLabel}</small>
                </div>
                <div>
                  <strong className="block text-xs text-[#f0f4f8]">{casePct}%</strong>
                  <small className="text-[10px] text-[#667282]">{t.landing.caseLabel}</small>
                </div>
                <div>
                  <strong className="block text-xs" style={{ color: achSummary.rank.accent }}>
                    {achSummary.unlockedCount}/{achSummary.totalCount}
                  </strong>
                  <small className="text-[10px] text-[#667282]">{t.landing.badgesLabel}</small>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-1.5 pt-0.5">
            <div className="flex flex-col gap-2 sm:flex-row sm:gap-2.5">
              {hasSave ? (
                <>
                  <button
                    type="button"
                    onClick={onContinue}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap bg-[#d99b43] px-4 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#07090d] transition-colors touch-manipulation hover:bg-[#eab867] sm:min-h-[42px] sm:px-6 sm:py-2.5 sm:tracking-[0.16em]"
                  >
                    {t.landing.continueBtn}
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={onNewGame}
                    className="min-h-[44px] whitespace-nowrap border border-[#2c3849] bg-[#0e141d] px-4 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#e6eaef] transition-colors touch-manipulation hover:border-[#d99b43] sm:min-h-[42px] sm:px-5 sm:py-2.5 sm:tracking-[0.16em]"
                  >
                    {cycleTier.isSecondCycle ? t.landing.secondCycleBtn : t.landing.newGameBtn}
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={onInstantPlay}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap bg-[#d99b43] px-5 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#07090d] transition-colors touch-manipulation hover:bg-[#eab867] sm:min-h-[42px] sm:px-7 sm:py-2.5 sm:tracking-[0.16em]"
                  >
                    {t.landing.startEp1Btn}
                    <ArrowRight className="h-4 w-4 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={onNewGame}
                    className="min-h-[44px] whitespace-nowrap border border-[#2c3849] bg-[#0e141d] px-4 py-2.5 text-xs font-medium tracking-[0.1em] text-[#cbd5e1] transition-colors touch-manipulation hover:border-[#d99b43] hover:text-[#f0f4f8] sm:min-h-[42px] sm:px-5 sm:py-2.5"
                  >
                    {t.landing.customizeBtn}
                  </button>
                </>
              )}
            </div>
            {!hasSave && (
              <p className="font-mono text-[10px] tracking-[0.06em] text-[#8392a5]">
                {t.landing.freeNote}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#939fae] sm:gap-x-4">
            <button type="button" onClick={onOpenChapters} className="inline-flex min-h-[40px] items-center underline-offset-4 hover:text-[#eab867] hover:underline sm:min-h-0">
              {t.landing.chapterSelect}
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={onOpenGallery} className="inline-flex min-h-[40px] items-center underline-offset-4 hover:text-[#eab867] hover:underline sm:min-h-0">
              {t.landing.endingGallery}
            </button>
            <span aria-hidden="true">·</span>
            <button type="button" onClick={() => setCreditsOpen(true)} className="inline-flex min-h-[40px] items-center underline-offset-4 hover:text-[#eab867] hover:underline sm:min-h-0">
              {t.landing.credits}
            </button>
            <span className="hidden text-[#4e5968] sm:inline" aria-hidden="true">|</span>
            <span className="truncate font-mono text-[10px] text-[#7c8a9b]">
              {hasSave
                ? `Saved · ${state.lastSavedAt ?? 'Active'}`
                : topRelayNode
                ? `Latest relay: ${topRelayNode.city}${
                    topRelayNode.region && topRelayNode.region.toLowerCase() !== topRelayNode.city.toLowerCase()
                      ? `, ${topRelayNode.region}`
                      : ''
                  }, ${topRelayNode.countryCode}${topRelayEp ? ` · ${topRelayEp.code}` : ''}`
                : t.landing.offlineAutosave}
            </span>
          </div>
        </div>
      </div>

      {/* Balanced 2-Column Instant-Play Arcade Rail (fits cleanly above the fold on 1280x720+) */}
      {(onOpenSignalRunTeaser || onOpenBreakMode) && (
        <div
          className={`grid shrink-0 gap-2.5 sm:gap-3 ${
            onOpenSignalRunTeaser && onOpenBreakMode ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {onOpenSignalRunTeaser && (
            <button
              type="button"
              onClick={onOpenSignalRunTeaser}
              className="arcade-cabinet-shell group relative flex w-full min-w-0 flex-col gap-2 overflow-hidden rounded-[10px] p-2.5 text-left transition-all touch-manipulation hover:border-[#f4cf8b]/75 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
            >
              {/* Recessed Miniature Curved CRT Monitor Well */}
              <div className="w-full shrink-0 rounded-[10px] border border-[#243244] bg-[#030509] p-1 shadow-[inset_0_3px_12px_rgba(0,0,0,0.95)] sm:w-[116px]">
                <div className="relative h-[68px] w-full overflow-hidden rounded-[7px] bg-[#050911] sm:h-[60px]">
                  <svg
                    viewBox="0 0 180 90"
                    className="h-full w-full"
                    aria-hidden="true"
                    preserveAspectRatio="xMidYMid slice"
                  >
                    <defs>
                      <linearGradient id="promoSky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#040812" />
                        <stop offset="100%" stopColor="#122133" />
                      </linearGradient>
                    </defs>
                    <rect width="180" height="90" fill="url(#promoSky)" />
                    <circle cx="144" cy="24" r="14" fill="#f4cf8b" fillOpacity="0.16" />
                    <circle cx="144" cy="24" r="5" fill="#fff0cc" fillOpacity="0.68" />
                    <path d="M158 68 L161 28 L164 68" fill="none" stroke="#1f3249" strokeWidth="1.5" />
                    <circle cx="161" cy="26" r="2.2" fill="#d86655" className="arcade-arc-flicker" />
                    <path
                      d="M0 68 L14 48 L24 68 L38 42 L52 68 L68 50 L84 68 L100 44 L116 68 L134 50 L150 68 L168 46 L180 68 Z"
                      fill="#0a1522"
                    />
                    <rect x="0" y="68" width="180" height="22" fill="#080f18" />
                    <line x1="0" y1="68" x2="180" y2="68" stroke="#5ce1d4" strokeOpacity="0.72" strokeWidth="1.3" />
                    <g className="arcade-road-scroll">
                      <line x1="-10" y1="78" x2="10" y2="78" stroke="#d99b43" strokeOpacity="0.72" strokeWidth="2" />
                      <line x1="34" y1="78" x2="54" y2="78" stroke="#d99b43" strokeOpacity="0.72" strokeWidth="2" />
                      <line x1="78" y1="78" x2="98" y2="78" stroke="#d99b43" strokeOpacity="0.72" strokeWidth="2" />
                      <line x1="122" y1="78" x2="142" y2="78" stroke="#d99b43" strokeOpacity="0.72" strokeWidth="2" />
                      <line x1="166" y1="78" x2="186" y2="78" stroke="#d99b43" strokeOpacity="0.72" strokeWidth="2" />
                    </g>
                    <polygon points="74,68 79,54 85,61 91,50 97,68" fill="#5ce1d4" fillOpacity="0.34" stroke="#9ee0d8" strokeWidth="1.3" />
                    <path d="M126 42 L134 34 L142 46 L150 35 L158 44" fill="none" stroke="#ffaea0" strokeWidth="1.8" className="arcade-arc-flicker" />
                    <g transform="translate(110, 32)" className="arcade-shard-bob">
                      <circle cx="0" cy="0" r="10" fill="#d99b43" fillOpacity="0.22" />
                      <polygon points="0,-7.5 6.5,0 0,7.5 -6.5,0" fill="#fff0cc" stroke="#d99b43" strokeWidth="1" />
                    </g>
                    <g transform="translate(46, 62)" className="arcade-runner-hop">
                      <path d="M-4 -18 C-11 -19, -16 -14, -22 -15" fill="none" stroke="#5ce1d4" strokeWidth="2.2" strokeLinecap="round" />
                      <line x1="-1" y1="-8" x2="-6" y2="0" stroke="#f0f4f8" strokeWidth="2.1" />
                      <line x1="1" y1="-8" x2="6" y2="-1" stroke="#f0f4f8" strokeWidth="2.1" />
                      <rect x="-3" y="-18" width="6" height="10" fill="#1b2c40" stroke="#f0f4f8" strokeWidth="1" />
                      <circle cx="0" cy="-22" r="3.4" fill="#0e1724" stroke="#f0f4f8" strokeWidth="1" />
                    </g>
                  </svg>
                  <div aria-hidden="true" className="arcade-crt-glass pointer-events-none absolute inset-0" />
                  <span className="arcade-blink-prompt pointer-events-none absolute top-1 left-1.5 font-mono text-[8px] font-bold tracking-[0.12em] text-[#fce3ad]">
                    86.6 FM
                  </span>
                  <span className="pointer-events-none absolute right-1.5 bottom-1 font-mono text-[8px] tracking-[0.1em] text-[#7ae6db]">
                    3 ROUNDS
                  </span>
                </div>
              </div>

              <div className="flex min-w-0 flex-1 items-center justify-between gap-2.5">
                <div className="min-w-0 space-y-0.5">
                  <p className="truncate font-mono text-[9px] font-semibold tracking-[0.14em] text-[#7ae6db] uppercase">
                    {t.landing.signalRunnerEyebrow || 'Instant Play · 30s Mini-Game'}
                  </p>
                  <p className="arcade-marquee-title truncate font-display text-base font-bold leading-tight tracking-[0.06em] text-[#fff2d4] group-hover:text-[#fde6a6] sm:text-lg">
                    SIGNAL RUNNER
                  </p>
                  <p className="line-clamp-1 text-[11px] leading-snug text-[#a9b9ca]">
                    {t.landing.signalRunnerDesc || 'Jump fractures, duck static arcs & grab amber 86.6 fragments'}
                  </p>
                </div>
                <span className="arcade-dome-btn-amber inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1 rounded-[8px] px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
                  {t.landing.playBtn}
                  <ArrowRight className="h-3.5 w-3.5" />
                </span>
              </div>
            </button>
          )}

          {onOpenBreakMode && (
            <button
              type="button"
              onClick={onOpenBreakMode}
              className="arcade-cabinet-shell group relative flex w-full min-w-0 items-center justify-between gap-3 overflow-hidden rounded-[10px] px-3 py-2.5 text-left transition-all touch-manipulation hover:border-[#7ae6db]/75 sm:px-3.5"
            >
              <div className="flex min-w-0 items-center gap-3">
                {/* Miniature 3-Cabinet CRT Selector Pips */}
                <div className="hidden shrink-0 items-center gap-1 rounded-[8px] border border-[#243244] bg-[#030509] p-1 shadow-[inset_0_2px_10px_rgba(0,0,0,0.95)] sm:flex">
                  {[
                    { num: '02', color: '#70c7c4' },
                    { num: '03', color: '#f4cf8b' },
                    { num: '07', color: '#df7867' },
                  ].map((cab) => (
                    <span
                      key={cab.num}
                      className="relative flex h-9 w-8 items-center justify-center overflow-hidden rounded-[5px] border border-[#24364a] bg-[#060b14] font-mono text-[9px] font-bold tracking-[0.06em]"
                      style={{ color: cab.color }}
                    >
                      {cab.num}
                      <span
                        aria-hidden="true"
                        className="arcade-crt-glass pointer-events-none absolute inset-0 opacity-70"
                      />
                    </span>
                  ))}
                </div>

                <div className="min-w-0 space-y-0.5">
                  <p className="truncate font-mono text-[9px] font-semibold tracking-[0.14em] text-[#f4cf8b] uppercase">
                    ORBIT ARCADE · 1986
                  </p>
                  <p className="arcade-marquee-title truncate font-display text-base font-bold leading-tight tracking-[0.06em] text-[#e6fbf8] group-hover:text-[#fff2d4] sm:text-lg">
                    {t.arcade.breakTitle}
                  </p>
                  <p className="line-clamp-1 text-[11px] leading-snug text-[#9fb2c7]">
                    {t.landing.breakModeDesc}
                  </p>
                </div>
              </div>

              <span className="arcade-dome-btn-teal inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1 rounded-[8px] px-3 py-1.5 font-mono text-[10px] font-bold tracking-[0.12em] uppercase">
                {t.landing.playThreeBtn}
                <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </button>
          )}
        </div>
      )}

      {/* Compact 3-Season Progression Strip + Inline Meta */}
      <div className="shrink-0 space-y-1.5">
        <section className="grid gap-px border border-[#1f2733] bg-[#1f2733] sm:grid-cols-3" aria-label="Season progression">
          <div className="flex items-center justify-between gap-2 bg-[#0c1118] px-3 py-1.5 sm:px-4 sm:py-2">
            <div className="min-w-0">
              <span className="block truncate font-mono text-[10px] tracking-widest text-[#d99b43]">S1 · 1986</span>
              <strong className="block truncate font-display text-sm leading-tight text-[#f0f4f8] sm:text-base">THE SIGNAL</strong>
            </div>
            <span className="shrink-0 font-mono text-[10px] text-[#eab867]">AVAILABLE</span>
          </div>
          <div className="flex items-center justify-between gap-2 bg-[#0a0e14] px-3 py-1.5 sm:px-4 sm:py-2">
            <div className="min-w-0">
              <span className="block truncate font-mono text-[10px] tracking-widest text-[#667282]">S2 · 1953 / 1986 / 2019</span>
              <strong className={`block truncate font-display text-sm leading-tight sm:text-base ${s2Unlocked ? 'text-[#f0f4f8]' : 'text-[#667282]'}`}>
                THE LOOP
              </strong>
            </div>
            <span className={`shrink-0 font-mono text-[10px] ${s2Unlocked ? 'text-[#5ba4a4]' : 'text-[#4e5968]'}`}>
              {s2Unlocked ? 'UNLOCKED' : 'LOCKED'}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 bg-[#0a0e14] px-3 py-1.5 sm:px-4 sm:py-2">
            <div className="min-w-0">
              <span className="block truncate font-mono text-[10px] tracking-widest text-[#667282]">S3 · 1920 — 2019</span>
              <strong className={`block truncate font-display text-sm leading-tight sm:text-base ${s3Unlocked ? 'text-[#f0f4f8]' : 'text-[#667282]'}`}>
                {s3Unlocked ? 'THE ORIGIN' : '[REDACTED]'}
              </strong>
            </div>
            <span className={`shrink-0 font-mono text-[10px] ${s3Unlocked ? 'text-[#eab867]' : 'text-[#4e5968]'}`}>
              {s3Unlocked ? 'UNLOCKED' : 'LOCKED'}
            </span>
          </div>
        </section>

        <footer className="flex flex-col gap-0.5 font-mono text-[10px] tracking-wider text-[#667282] sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-x-2">
          <span className="xl:hidden">15 EPISODES · 15 PUZZLES · 9 ARCADE · 6 ENDINGS</span>
          <span className="hidden xl:inline">
            Copyright © 2026 Lawi Osino Odera. All Rights Reserved.
          </span>
          <span className="truncate">
            {topRelayNode
              ? `${topRelayNode.city}, ${topRelayNode.countryCode}${topRelayEp ? ` · ${topRelayEp.code}` : ''} · `
              : ''}
            <span className="xl:hidden">© 2026 Lawi Osino Odera</span>
            <span className="hidden xl:inline">OFFLINE LOCAL SAVE</span>
          </span>
        </footer>
      </div>
      <CreditsModal isOpen={creditsOpen} onClose={() => setCreditsOpen(false)} />
    </section>
  );
}

/* ========================= SETUP SCREEN ========================= */
export function SetupScreen({
  initialName,
  initialDifficulty,
  isSecondCycleUnlocked = false,
  nextCycleNumber = 1,
  initialPerks,
  cycleHistory = [],
  onStart,
  onBack,
}: {
  initialName: string;
  initialDifficulty: PuzzleDifficulty;
  isSecondCycleUnlocked?: boolean;
  nextCycleNumber?: number;
  initialPerks?: SecondCycleCarryoverOptions;
  cycleHistory?: CycleArchiveEntry[];
  onStart: (
    name: string,
    difficulty: PuzzleDifficulty,
    perks?: SecondCycleCarryoverOptions
  ) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState(initialName);
  const [difficulty, setDifficulty] = useState<PuzzleDifficulty>(initialDifficulty);
  const [perks, setPerks] = useState<SecondCycleCarryoverOptions>(
    initialPerks ?? { ...DEFAULT_SECOND_CYCLE_PERKS }
  );
  const nextRoman = toRomanCycle(Math.max(1, nextCycleNumber));

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-xl flex-col justify-center px-3 py-4 sm:px-6 sm:py-6">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onStart(name.trim() || 'Alex', difficulty, isSecondCycleUnlocked ? perks : undefined);
        }}
        className="space-y-3 border border-[#232d3b] bg-[#0c1118] p-4 sm:space-y-4 sm:p-6"
      >
        <div className="space-y-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#d99b43] sm:text-[11px]">
              {isSecondCycleUnlocked
                ? `SECOND CYCLE PROTOCOL · CYCLE ${nextRoman}`
                : 'WHO ANSWERS THE RADIO?'}
            </p>
            {isSecondCycleUnlocked && (
              <span className="border border-[#5ba4a4]/60 bg-[#0b1a1d] px-2 py-0.5 font-mono text-[10px] text-[#70c7c4]">
                NEW GAME+
              </span>
            )}
          </div>
          <h2 className="font-display text-3xl font-semibold leading-tight text-[#f0f4f8] sm:text-4xl">
            {isSecondCycleUnlocked ? 'Re-enter November 1986.' : 'Enter a name.'}
          </h2>
          <p className="text-xs text-[#939fae]">
            {isSecondCycleUnlocked
              ? 'Prior timeline echoes, margin notes, and unlocked endings remain recorded across cycles.'
              : 'The game learns who you become from the choices you make.'}
          </p>
        </div>

        <label className="block space-y-1.5 sm:space-y-2">
          <span className="block font-mono text-[11px] tracking-widest text-[#939fae]">NAME</span>
          <input
            type="text"
            autoFocus
            maxLength={24}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            className="w-full border border-[#2c3849] bg-[#070a0f] px-3.5 py-2.5 text-base text-[#f0f4f8] outline-none placeholder:text-[#4b5868] focus:border-[#d99b43] sm:px-4 sm:py-3"
          />
        </label>

        {isSecondCycleUnlocked && (
          <fieldset className="space-y-2 border border-[#2b3442] bg-[#090d14] p-3 sm:p-3.5">
            <legend className="px-1 font-mono text-[10px] tracking-[0.16em] text-[#eab867]">
              SECOND CYCLE · TIMELINE CARRYOVER
            </legend>
            {(
              [
                {
                  key: 'foresightBadges' as const,
                  label: 'Temporal Foresight Tags',
                  desc: 'Mark choices already taken in prior cycles alongside unexplored branches.',
                },
                {
                  key: 'retainAnomalies' as const,
                  label: 'Carry Anomaly & Observer Log',
                  desc: 'Keep recorded Observer Effect clues, motifs, and anomaly hypotheses.',
                },
                {
                  key: 'retainSignalOs' as const,
                  label: 'Carry SignalOS Clearance & Files',
                  desc: 'Preserve unlocked SignalOS auth codes and recovered files at start.',
                },
              ]
            ).map((opt) => {
              const on = perks[opt.key];
              return (
                <div
                  key={opt.key}
                  className="flex items-center justify-between gap-3 border-b border-[#18202c] pb-2 last:border-b-0 last:pb-0"
                >
                  <div className="min-w-0">
                    <strong className="block text-xs font-medium text-[#f0f4f8]">{opt.label}</strong>
                    <span className="block text-[11px] text-[#939fae]">{opt.desc}</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={opt.label}
                    onClick={() => setPerks((p) => ({ ...p, [opt.key]: !p[opt.key] }))}
                    className={`shrink-0 border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                      on
                        ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f8d284]'
                        : 'border-[#2c3849] bg-[#070a0f] text-[#939fae]'
                    }`}
                  >
                    {on ? 'ON' : 'OFF'}
                  </button>
                </div>
              );
            })}
            {cycleHistory.length > 0 && (
              <p className="pt-1 font-mono text-[10px] text-[#70c7c4]">
                LAST CYCLE: #{cycleHistory[cycleHistory.length - 1].cycleNumber} ·{' '}
                {cycleHistory[cycleHistory.length - 1].endingTitle} ({cycleHistory[cycleHistory.length - 1].route})
              </p>
            )}
          </fieldset>
        )}

        <fieldset className="space-y-2 sm:space-y-2.5">
          <legend className="font-mono text-[10px] tracking-widest text-[#939fae] sm:text-[11px]">
            WARDEN PROTOCOL · PUZZLE DIFFICULTY
          </legend>
          <div className="grid gap-2 sm:gap-2.5">
            {(['story', 'standard', 'archivist'] as const).map((id) => {
              const meta = DIFFICULTY_META[id];
              const active = difficulty === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setDifficulty(id)}
                  aria-pressed={active}
                  className={`border p-3 text-left transition-colors sm:p-3.5 ${
                    active
                      ? 'border-[#d99b43] bg-[#14120c]'
                      : 'border-[#222c3a] bg-[#080c12] hover:border-[#37465b]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-sm font-semibold text-[#f0f4f8]">{meta.label}</strong>
                    <span
                      className="font-mono text-[10px] tracking-widest"
                      style={{ color: meta.accent }}
                    >
                      {meta.code}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[#cbd5e1]">{meta.tagline}</p>
                  <span className="mt-1.5 block font-mono text-[10px] text-[#7c8a9b]">
                    {meta.stageRule}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-[#667282]">
            Adjustable anytime from Pause → Settings or directly beside any puzzle.
          </p>
        </fieldset>

        <button
          type="submit"
          className="w-full bg-[#d99b43] py-3 text-xs font-semibold tracking-[0.18em] text-[#07090d] transition-colors hover:bg-[#eab867]"
        >
          {isSecondCycleUnlocked ? `BEGIN CYCLE ${nextRoman} · ENTER 1986` : 'ENTER 1986'}
        </button>

        <button
          type="button"
          onClick={onBack}
          className="block w-full text-center text-xs text-[#939fae] hover:text-[#e6eaef]"
        >
          Return to title
        </button>
      </form>
    </section>
  );
}

/* ========================= SEASON INTERLUDE ========================= */
export function InterludeScreen({
  completedSeason,
  state,
  onContinue,
}: {
  completedSeason: 1 | 2;
  state: GameState;
  onContinue: () => void;
}) {
  const route = computeRoute(state);
  const casePct = computeCaseResolution(state);
  const isS1 = completedSeason === 1;

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-2xl flex-col items-center justify-center space-y-3.5 px-4 py-6 text-center sm:space-y-4 sm:px-6 sm:py-8">
      <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#d99b43]/50 bg-[#17120a] font-mono text-sm tracking-widest text-[#eab867] sm:h-20 sm:w-20 sm:text-base">
        {isS1 ? '86.6' : '02:12'}
      </div>
      <div className="w-full max-w-sm border-y border-[#1f2733] py-1.5">
        <OscilloscopeCanvas
          heightClass="h-9 sm:h-10"
          grid={false}
          color={isS1 ? '#d99b43' : '#5ba4a4'}
          secondaryColor={isS1 ? '#5ba4a4' : '#d99b43'}
          frequency={isS1 ? 2.8 : 3.6}
          amplitude={0.58}
          noise={0.12}
          speed={1.8}
        />
      </div>
      <p className="font-mono text-[11px] tracking-[0.22em] text-[#d99b43] sm:text-xs sm:tracking-[0.24em]">
        {isS1 ? 'SEASON ONE COMPLETE' : 'SEASON TWO COMPLETE'}
      </p>
      <h1 className="font-display text-3xl font-semibold leading-tight text-[#f0f4f8] sm:text-5xl lg:text-6xl">
        {isS1 ? 'The signal was you.' : 'Every year is still running.'}
      </h1>
      <p className="reading-copy max-w-lg text-[#a9b4c2]">
        {isS1
          ? 'The Service Tunnel does not cross beneath Blackwood. It folds across thirty-three-year seams — linking 1953, 1986, and 2019 along a single iron vein.'
          : 'Daniel crossed into November 1953 so Cassette A could exist. Now the Null Room drops downward to the night in 1920 when Emil Vance wound the first copper coil.'}
      </p>
      <div className="grid w-full max-w-md grid-cols-3 gap-2 border-y border-[#1f2733] py-3 font-mono tabular-nums sm:gap-4 sm:py-4">
        <div><span className="block text-[10px] text-[#667282]">ROUTE</span><strong className="text-xs text-[#eab867] sm:text-sm">{route.id}</strong></div>
        <div><span className="block text-[10px] text-[#667282]">CASE</span><strong className="text-xs text-[#f0f4f8] sm:text-sm">{casePct}%</strong></div>
        <div><span className="block text-[10px] text-[#667282]">PARADOX</span><strong className="text-xs text-[#c75a4a] sm:text-sm">{state.stats.paradox}</strong></div>
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="inline-flex w-full items-center justify-center gap-2 bg-[#d99b43] px-5 py-3 text-xs font-semibold tracking-[0.14em] text-[#07090d] hover:bg-[#eab867] sm:w-auto sm:px-8 sm:py-3.5 sm:tracking-[0.18em]"
      >
        BEGIN SEASON {completedSeason + 1} · {SEASON_META[(completedSeason + 1) as 2 | 3].title}
        <ArrowRight className="h-4 w-4 shrink-0" />
      </button>
    </section>
  );
}

/* ========================= CHAPTER SELECT ========================= */
export function ChapterSelectScreen({
  state,
  onEnterEpisode,
  onBack,
}: {
  state: GameState;
  onEnterEpisode: (episodeIndex: number, useCheckpoint: boolean) => void;
  onBack: () => void;
}) {
  const [view, setView] = useState<'list' | 'flowchart'>('flowchart');

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-[1280px] flex-col gap-4 px-3 py-4 sm:px-6 lg:py-5 viewport-lock-lg">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-3 border-b border-[#1f2733] pb-3.5">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#d99b43]">
            CHAPTER SELECT &amp; TIMELINE FORKS
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
            Re-enter a resolved point in the timeline.
          </h2>
          <p className="mt-0.5 max-w-2xl text-xs text-[#939fae] sm:text-sm">
            Reached episodes restore saved start-of-episode checkpoints so you can branch forward honestly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-[#2c3849] bg-[#0a0f16]">
            <button
              type="button"
              onClick={() => setView('flowchart')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-xs ${
                view === 'flowchart' ? 'bg-[#1a140c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Flowchart
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`border-l border-[#2c3849] px-3 py-1.5 font-mono text-xs ${
                view === 'list' ? 'bg-[#1a140c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              Cards
            </button>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="border border-[#2c3849] bg-[#131922] px-4 py-1.5 text-xs font-medium text-[#e6eaef] hover:border-[#d99b43]"
          >
            Return
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-4 lg:overflow-y-auto cockpit-scroll lg:pr-1">
        {view === 'flowchart' ? (
          <BranchingFlowchart state={state} onEnterEpisode={onEnterEpisode} />
        ) : (
          ([1, 2, 3] as const).map((season) => (
            <div key={season} className="space-y-2">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-display text-xl font-semibold text-[#f0f4f8]">
                  Season 0{season} · {SEASON_META[season].title}
                </h3>
                <span className="font-mono text-[11px] text-[#667282]">
                  {SEASON_META[season].years}
                </span>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                {EPISODES.filter((e) => e.season === season).map((ep) => {
                  const reached = state.started && ep.index <= state.highestEpisodeIndex;
                  const hasCp = !!state.checkpoints[ep.index];
                  const done = state.completedEpisodes.includes(ep.id);
                  return (
                    <article
                      key={ep.id}
                      className={`flex flex-col justify-between gap-2.5 border p-3 ${
                        reached
                          ? 'border-[#283446] bg-[#0c1118]'
                          : 'border-[#161c26] bg-[#090c11] opacity-60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#939fae]">
                          <span>
                            {ep.code} · {ep.year}
                          </span>
                          {done ? (
                            <span className="text-[#77c294]">DONE</span>
                          ) : (
                            !reached && <Lock className="h-3 w-3" />
                          )}
                        </div>
                        <strong className="mt-1 block text-sm text-[#f0f4f8]">{ep.title}</strong>
                        <small className="mt-0.5 block truncate text-[11px] text-[#667282]">
                          {ep.locationLabel}
                        </small>
                      </div>
                      <button
                        type="button"
                        disabled={!reached}
                        onClick={() => onEnterEpisode(ep.index, hasCp)}
                        className="w-full border border-[#2c3849] bg-[#131922] py-1.5 font-mono text-[10px] text-[#e6eaef] hover:border-[#d99b43] disabled:opacity-35"
                      >
                        {hasCp ? 'Load Checkpoint' : reached ? 'Jump Here' : 'Locked'}
                      </button>
                    </article>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

/* ========================= ENDING GALLERY ========================= */
export function EndingGalleryScreen({
  state,
  onBack,
  onOpenChapters,
}: {
  state: GameState;
  onBack: () => void;
  onOpenChapters?: () => void;
}) {
  const metrics = computeCompletionMetrics(state);
  const tier = getCycleTierInfo(state);

  return (
    <section className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-[1260px] flex-col justify-between gap-4 px-3 py-4 sm:px-6 lg:py-5 viewport-lock-lg">
      <header className="flex shrink-0 flex-wrap items-end justify-between gap-3 border-b border-[#1f2733] pb-3.5">
        <div>
          <p className="font-mono text-[11px] tracking-[0.2em] text-[#d99b43]">
            ENDING GALLERY · CYCLE {tier.roman}
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
            Known outcomes &amp; archive mastery.
          </h2>
          <p className="mt-0.5 text-xs text-[#939fae] sm:text-sm">
            {metrics.endingsCount} of {metrics.totalEndings} transmissions · {metrics.branchesVisited}/{metrics.totalBranches} timeline forks · {metrics.overallMasteryPct}% overall mastery
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOpenChapters && state.started && (
            <button
              type="button"
              onClick={onOpenChapters}
              className="inline-flex items-center gap-1.5 border border-[#5ba4a4]/60 bg-[#0b191d] px-3.5 py-2 font-mono text-xs text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d]"
            >
              <GitBranch className="h-3.5 w-3.5" />
              Branch Flowchart
            </button>
          )}
          <button
            type="button"
            onClick={onBack}
            className="border border-[#2c3849] bg-[#131922] px-4 py-2 text-xs font-medium text-[#e6eaef] hover:border-[#d99b43]"
          >
            Return
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 space-y-4 lg:overflow-y-auto cockpit-scroll lg:pr-1">
        {tier.allEndingsUnlocked && (
          <aside className="border border-[#eab867]/60 bg-[#15110a] p-4 sm:p-5 space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1.5 tracking-[0.18em] text-[#eab867]">
                <Sparkles className="h-3.5 w-3.5" />
                {MASTER_ARCHIVE_CODA.code}
              </span>
              <span className="text-[#70c7c4]">{MASTER_ARCHIVE_CODA.signalState}</span>
            </div>
            <h3 className="font-display text-2xl font-semibold text-[#f8f3e8]">
              {MASTER_ARCHIVE_CODA.title}
            </h3>
            <p className="text-xs leading-relaxed text-[#dfd2b8] sm:text-sm">
              {MASTER_ARCHIVE_CODA.body}
            </p>
          </aside>
        )}

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ENDINGS.map((end) => {
            const open = state.unlockedEndings.includes(end.id);
            return (
              <article
                key={end.id}
                className={`flex flex-col justify-between gap-2.5 border p-4 sm:p-5 ${
                  open ? 'border-[#d99b43]/55 bg-[#12100c]' : 'border-[#1f2733] bg-[#0b0f15]'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="text-[#d99b43]">{end.code}</span>
                    <span className="text-[#939fae]">{open ? end.tag : 'LOCKED'}</span>
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">
                    {open ? end.title : '[Undiscovered Transmission]'}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#a9b4c2] sm:text-sm">
                    {open ? end.epilogue : `Hint: ${end.hint}`}
                  </p>
                </div>
                {open && (
                  <div className="flex items-center justify-between gap-2 border-t border-[#2b2419] pt-2 font-mono text-[10px] text-[#eab867]">
                    <span>{end.signalState}</span>
                    <span>{end.routeLabel}</span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/* ========================= FINAL TRANSMISSION ENDING SCREEN ========================= */
export function EndingScreen({
  endingId,
  state,
  onRestart,
  onReturnTitle,
}: {
  endingId: string;
  state: GameState;
  onRestart: () => void;
  onReturnTitle: () => void;
}) {
  const [copiedCard, setCopiedCard] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const end = ENDINGS.find((e) => e.id === endingId) ?? ENDINGS[0];
  const cine = ENDING_CINEMATOGRAPHY[end.id] ?? ENDING_CINEMATOGRAPHY.end_quiet_band;
  const route = computeRoute(state);
  const casePct = computeCaseResolution(state);
  const tier = getCycleTierInfo(state);
  const metrics = computeCompletionMetrics(state);
  const achSummary = computeAchievementSummary(state);
  const archivistSolves = Object.values(state.puzzleState).filter(
    (p) => p.solved && !p.skipped && (p.bestSolvedDifficulty ?? p.solvedDifficulty) === 'archivist'
  ).length;
  const cleanSweeps = Object.values(state.puzzleState).filter(
    (p) => p.solved && !p.skipped && p.assistTierUsed === 0 && p.attempts.every((a) => a.includes('✓'))
  ).length;
  const epilogues = computeCharacterEpilogues(state, end.id);
  const breakdown = computeEndingBreakdown(state, end.id);

  const handleDownloadDossier = () => {
    const text = buildCaseDossierReport(state, end.id);
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signal-1986-dossier-${(state.playerName || 'investigator').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  const handleCopyShareCard = async () => {
    const summary = buildShareableTransmissionCard(state, end.id, route.id, casePct);
    try {
      await navigator.clipboard.writeText(summary);
      setCopiedCard(true);
      window.setTimeout(() => setCopiedCard(false), 2600);
    } catch {
      // Fallback copy unavailable in restricted browser context
    }
  };

  const handlePlayEndingTone = () => {
    const cue =
      end.id === 'end_quiet_band'
        ? 'silence_drop'
        : end.id === 'end_true_origin'
        ? 'reversed_chime'
        : end.id === 'end_open_fracture'
        ? 'elec_resonance'
        : 'radio_static';
    soundEngine.playPsychologicalLayer(cue, {
      intensity01: 0.72,
      caption: `${end.code}: ${end.signalState}`,
      allowSudden: true,
      allowLowFreq: true,
    });
  };

  return (
    <section className="print-dossier mx-auto max-w-4xl space-y-6 px-3 py-6 sm:space-y-8 sm:px-6 sm:py-10">
      <div className="relative h-56 overflow-hidden border border-[#2a3545] sm:h-76 lg:h-84">
        <div className="h-full w-full" style={{ filter: cine.filterCss }}>
          <EndingArt endingId={end.id} />
        </div>
        <div className={`absolute inset-0 bg-gradient-to-t ${cine.vignetteCss}`} />
        <div className="absolute inset-x-3.5 bottom-3 flex flex-wrap items-end justify-between gap-2.5 sm:inset-x-6 sm:bottom-5 sm:gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <EndingGeometricEmblem endingId={end.id} accent={cine.accent} secondary={cine.secondary} />
            <div className="min-w-0 font-mono">
              <span className="block text-[10px] tracking-[0.2em]" style={{ color: cine.accent }}>
                86.6 FM · FINAL CARRIER · CYCLE {tier.roman}
              </span>
              <strong className="block truncate text-xs text-[#f0f4f8] sm:text-sm">{end.signalState}</strong>
              <small className="block text-[10px] text-[#9fb0c2] sm:text-[11px]">{cine.motto}</small>
            </div>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={handlePlayEndingTone}
              className="no-print inline-flex items-center gap-1.5 border border-[#d99b43]/60 bg-[#0c1017]/90 px-2.5 py-1 font-mono text-[10px] text-[#eab867] hover:bg-[#d99b43] hover:text-[#07090d]"
              title="Audition this transmission's carrier tone"
            >
              <Volume2 className="h-3 w-3" />
              Carrier Tone
            </button>
            <div className="w-28 shrink-0 sm:w-48">
              <OscilloscopeCanvas
                heightClass="h-8 sm:h-10"
                grid={false}
                color="#eab867"
                secondaryColor="#5ba4a4"
                frequency={end.id === 'end_quiet_band' ? 0.6 : 2.9}
                amplitude={end.id === 'end_quiet_band' ? 0.14 : 0.6}
                noise={end.id === 'end_open_fracture' ? 0.42 : 0.08}
                speed={end.id === 'end_quiet_band' ? 0.5 : 1.9}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-5 sm:space-y-6">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] sm:gap-3 sm:text-xs">
          <span className="text-[#d99b43]">FINAL TRANSMISSION</span>
          <span className="text-[#667282]">·</span>
          <span className="text-[#939fae]">{end.code}</span>
          <span className="text-[#667282]">·</span>
          <span className="text-[#eab867]">{end.tag}</span>
          <span className="text-[#667282]">·</span>
          <span className="text-[#70c7c4]">{metrics.overallMasteryPct}% ARCHIVE MASTERY</span>
        </div>

        <h1 className="font-display text-3xl font-semibold leading-tight text-[#f0f4f8] sm:text-5xl lg:text-6xl">{end.title}</h1>
        <p className="reading-copy text-base text-[#e6eaef] sm:text-lg">{end.summary}</p>
        <p className="reading-copy text-[#a9b4c2]">{end.epilogue}</p>

        <div className="grid grid-cols-2 gap-3 border-y border-[#1f2733] py-4 font-mono tabular-nums sm:grid-cols-5 sm:gap-4 sm:py-5">
          <div className="min-w-0"><span className="block text-[10px] text-[#667282]">INVESTIGATOR</span><strong className="block truncate text-sm text-[#f0f4f8]">{state.playerName}</strong></div>
          <div><span className="block text-[10px] text-[#667282]">ROUTE</span><strong className="text-sm text-[#eab867]">{route.id}</strong></div>
          <div><span className="block text-[10px] text-[#667282]">CASE RESOLVED</span><strong className="text-sm text-[#f0f4f8]">{casePct}%</strong></div>
          <div><span className="block text-[10px] text-[#667282]">CLEAN SWEEPS</span><strong className="text-sm text-[#77c294]">{cleanSweeps} / {EPISODES.length}</strong></div>
          <div><span className="block text-[10px] text-[#667282]">ENDINGS FOUND</span><strong className="text-sm text-[#5ba4a4]">{state.unlockedEndings.length} / {ENDINGS.length}</strong></div>
        </div>

        {/* Completion Systems Telemetry Strip */}
        <div className="grid grid-cols-2 gap-2.5 border border-[#1f2733] bg-[#0a0e15] p-3 font-mono text-[10px] sm:grid-cols-4 sm:p-4">
          <div>
            <span className="block text-[#7c8a9b]">BRANCHES LIVED</span>
            <strong className="text-xs text-[#f0f4f8]">{metrics.branchesVisited} / {metrics.totalBranches}</strong>
          </div>
          <div>
            <span className="block text-[#7c8a9b]">OBSERVER EFFECT</span>
            <strong className="text-xs text-[#70c7c4]">{metrics.observerCluesCount} / {metrics.totalObserverClues} CLUES</strong>
          </div>
          <div>
            <span className="block text-[#7c8a9b]">ORBIT ARCADE</span>
            <strong className="text-xs text-[#eab867]">
              {metrics.arcadeSecretsCount}/{metrics.totalArcadeSecrets} SECRETS {metrics.cabinet09Unlocked ? '· CAB-09 OPEN' : ''}
            </strong>
          </div>
          <div>
            <span className="block text-[#7c8a9b]">SIDE MISSIONS</span>
            <strong className="text-xs text-[#77c294]">{metrics.missionsCount} / {metrics.totalMissions} RESOLVED</strong>
          </div>
          <div className="col-span-2 flex flex-col items-start gap-1 border-t border-[#161f2b] pt-2.5 sm:col-span-4 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
            <span className="text-[#7c8a9b]">
              CLEARANCE {achSummary.rank.roman} ·{' '}
              <strong style={{ color: achSummary.rank.accent }}>{achSummary.rank.title.toUpperCase()}</strong>
            </span>
            <strong className="text-xs text-[#f7cf80] tabular-nums">
              {achSummary.unlockedCount} / {achSummary.totalCount} BADGES · {achSummary.earnedPoints} / {achSummary.maxPoints} PTS
            </strong>
          </div>
        </div>

        {archivistSolves > 0 && (
          <p className="font-mono text-xs text-[#e07b6b]">
            ARCHIVIST CLEARANCE · {archivistSolves} / {EPISODES.length} Warden Protocol locks unsealed under full cipher rules.
          </p>
        )}

        {tier.allEndingsUnlocked && (
          <section className="border border-[#eab867]/60 bg-[#15110a] p-4 sm:p-5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1.5 tracking-[0.18em] text-[#eab867]">
                <Sparkles className="h-3.5 w-3.5" />
                {MASTER_ARCHIVE_CODA.code}
              </span>
              <span className="text-[#70c7c4]">{MASTER_ARCHIVE_CODA.signalState}</span>
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#f8f3e8]">
              {MASTER_ARCHIVE_CODA.title}
            </h2>
            <p className="text-xs leading-relaxed text-[#dfd2b8] sm:text-sm">
              {MASTER_ARCHIVE_CODA.body}
            </p>
          </section>
        )}

        {/* Reactive Character Epilogue Cards */}
        <section className="space-y-3 pt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1f2733] pb-2">
            <h2 className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">
              WHAT BECAME OF BLACKWOOD · REACTIVE EPILOGUES
            </h2>
            <span className="font-mono text-[10px] text-[#667282]">SHAPED BY TRUST &amp; TIMELINE CHOICES</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {epilogues.map((card) => (
              <article key={card.personId} className="border border-[#1f2733] bg-[#0b1017] p-4 space-y-2.5">
                <div className="flex items-center gap-3">
                  <CharacterPortrait personId={card.personId} size="sm" affinity={card.affinity} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <strong className="truncate text-sm text-[#f0f4f8]">{card.name}</strong>
                      <span className="shrink-0 font-mono text-[10px] text-[#eab867]">{card.statusTag}</span>
                    </div>
                    <small className="block font-mono text-[10px] text-[#667282]">
                      {card.role} · Trust {card.affinity}%
                    </small>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-[#b7c2d0]">{card.outcome}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Why This Ending? Pivotal Decision Breakdown */}
        {breakdown.pivots.length > 0 && (
          <section className="space-y-3 pt-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1f2733] pb-2">
              <h2 className="font-mono text-xs tracking-[0.18em] text-[#5ba4a4]">
                WHY THIS ENDING? · PIVOTAL TIMELINE FACTORS
              </h2>
              <span className="font-mono text-[10px] text-[#667282]">DECISION AUDIT</span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {breakdown.pivots.map((pv) => (
                <article
                  key={pv.label}
                  className="border border-[#1f2937] bg-[#0a1017] p-3.5 space-y-1"
                >
                  <span className="block font-mono text-[10px] tracking-widest text-[#eab867]">
                    {pv.label}
                  </span>
                  <p className="text-xs leading-relaxed text-[#cbd5e1]">{pv.detail}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Prior Cycle History Log */}
        {(state.cycleHistory?.length ?? 0) > 0 && (
          <section className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1f2733] pb-2">
              <h2 className="font-mono text-xs tracking-[0.18em] text-[#eab867]">
                RECORDED TIMELINE CYCLES
              </h2>
              <span className="font-mono text-[10px] text-[#667282]">
                {state.cycleHistory!.length} COMPLETED RUN{state.cycleHistory!.length > 1 ? 'S' : ''}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              {state.cycleHistory!.slice(-4).map((entry) => (
                <div
                  key={`${entry.cycleNumber}_${entry.endingId}`}
                  className="flex items-center justify-between gap-3 border border-[#1a222d] bg-[#0a0e14] px-3 py-2 font-mono text-[11px]"
                >
                  <div className="min-w-0">
                    <strong className="block truncate text-[#f0f4f8]">
                      CYCLE {toRomanCycle(entry.cycleNumber)} · {entry.endingTitle}
                    </strong>
                    <span className="text-[10px] text-[#8ea0b5]">
                      {entry.playerName} · {entry.route} · {entry.casePct}% Case
                    </span>
                  </div>
                  <span className="shrink-0 text-[10px] text-[#70c7c4]">{entry.completedAt}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Spoiler-Safe Fork Hints for Remaining Locked Endings */}
        {breakdown.lockedHints.length > 0 && (
          <section className="no-print space-y-3 pt-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1f2733] pb-2">
              <h2 className="font-mono text-xs tracking-[0.18em] text-[#939fae]">
                OTHER TRANSMISSIONS · SPOILER-SAFE FORK HINTS
              </h2>
              <span className="font-mono text-[10px] text-[#667282]">
                {ENDINGS.length - state.unlockedEndings.length} STILL UNDISCOVERED
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {breakdown.lockedHints.map((lh) => (
                <article
                  key={lh.code}
                  className="border border-dashed border-[#273242] bg-[#090d13] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#d99b43]">{lh.code}</span>
                    <span className="text-[#7c8a9b]">{lh.titleHint}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[#a9b4c2]">{lh.nudge}</p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* New Game+ Second Cycle Ghost Notes Banner */}
        <aside className="no-print border-l-2 border-[#d99b43] bg-[#14100a] px-4 py-3 text-xs">
          <span className="block font-mono text-[10px] tracking-[0.18em] text-[#eab867]">
            SECOND CYCLE UNLOCKED · NEW GAME+ READY (CYCLE {toRomanCycle(tier.cycleNumber + 1)})
          </span>
          <p className="mt-1 leading-relaxed text-[#e6d7b9]">
            Begin a Second Cycle with customizable carryover perks or jump back via Branch Flowchart to uncover unexplored branches, back-masked tapes, and remaining endings.
          </p>
        </aside>

        <div className="no-print grid grid-cols-1 gap-2.5 pt-2 sm:flex sm:flex-wrap sm:gap-3">
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center justify-center gap-2 bg-[#d99b43] px-6 py-3 text-xs font-semibold tracking-widest text-[#07090d] hover:bg-[#eab867] sm:px-7 sm:py-3.5"
          >
            <RotateCcw className="h-4 w-4 shrink-0" />
            BEGIN CYCLE {toRomanCycle(tier.cycleNumber + 1)} (NG+)
          </button>
          <button
            type="button"
            onClick={() => void handleCopyShareCard()}
            className="inline-flex items-center justify-center gap-2 border border-[#d99b43]/60 bg-[#14110b] px-5 py-3 font-mono text-xs text-[#eab867] hover:bg-[#d99b43] hover:text-[#07090d] sm:py-3.5"
          >
            {copiedCard ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
            {copiedCard ? 'Summary Copied' : 'Copy Summary Card'}
          </button>
          <button
            type="button"
            onClick={handleDownloadDossier}
            className="inline-flex items-center justify-center gap-2 border border-[#5ba4a4]/70 bg-[#0c1a1d] px-5 py-3 font-mono text-xs text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d] sm:py-3.5"
          >
            <Download className="h-4 w-4 shrink-0" />
            Export Case Dossier
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 border border-[#2c3849] bg-[#131922] px-5 py-3 font-mono text-xs text-[#e6eaef] hover:border-[#eab867] sm:py-3.5"
          >
            <Printer className="h-4 w-4 shrink-0" />
            Print / PDF
          </button>
          <button
            type="button"
            onClick={() => setCreditsOpen(true)}
            className="border border-[#2c3849] bg-[#131922] px-5 py-3 text-center font-mono text-xs text-[#cbd5e1] hover:border-[#70c7c4] sm:py-3.5"
          >
            Credits
          </button>
          <button
            type="button"
            onClick={onReturnTitle}
            className="border border-[#2c3849] bg-[#131922] px-6 py-3 text-center text-xs font-medium tracking-wider text-[#e6eaef] hover:border-[#d99b43] sm:py-3.5"
          >
            Return to Title
          </button>
        </div>
      </div>
      <CreditsModal isOpen={creditsOpen} onClose={() => setCreditsOpen(false)} />
    </section>
  );
}
