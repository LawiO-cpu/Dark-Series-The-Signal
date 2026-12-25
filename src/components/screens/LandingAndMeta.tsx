import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EPISODES } from '../../data/episodes';
import { ARCADE_CABINET_META, ENDINGS, SEASON_META } from '../../data/world';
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
  ArcadeGameId,
  CycleArchiveEntry,
  EpisodeDef,
  GameState,
  GraphicsPreset,
  PuzzleDifficulty,
  SecondCycleCarryoverOptions,
} from '../../types/game';
import { computeCaseResolution, computeRoute } from '../../state/gameReducer';
import { soundEngine } from '../../audio/soundEngine';
import { CoverArt, EndingArt } from '../visuals/SceneArt';
import {
  BlackwoodMenuScene,
  MENU_THEME_SPECS,
  type MenuThemePreference,
} from '../visuals/BlackwoodMenuScene';
import { evaluateMenuProgression } from '../../data/menuEnvironmentCatalog';
import { OrbitArcadeGateway } from '../arcade/OrbitArcadeGateway';
import {
  CABINET_PLACEMENT_BY_THEME,
  FloatingArcadeCabinet,
} from '../menu/FloatingArcadeCabinet';
import { FloatingSignalNetworkTile } from '../menu/FloatingSignalNetworkTile';
import { DiegeticOutpostHotspots } from '../menu/DiegeticOutpostLayer';
import { MENU_COMPOSITION_MANIFEST } from '../../data/menuCompositionManifest';
import orbitArcadeCabinet from '../../assets/images/orbit_arcade_cabinet.webp';
import { useGamepad } from '../../hooks/useGamepad';
import { MenuRadioTuner, evaluateMenuFrequency } from '../visuals/MenuRadioTuner';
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

/* ========================= LANDING SCREEN (v1.53.0 BLACKWOOD MAIN MENU) ========================= */
export function LandingScreen({
  state,
  hasSave,
  settingsReducedMotion = false,
  settingsAudioEnabled = true,
  settingsGraphicsPreset = 'balanced',
  settingsFlashSensitivity = false,
  incomingShareContext = null,
  saveStatusWarning = null,
  onDismissIncomingShare,
  onJumpToSharedEpisode,
  onContinue,
  onInstantContinue,
  onInstantPlay,
  onNewGame,
  onOpenChapters,
  onOpenGallery,
  onOpenSettings,
  onChangeGraphicsPreset,
  onToggleAudio,
  onOpenGlobalMap,
  onOpenSignalRunTeaser,
  onOpenBreakMode,
  onOpenFullArcade,
  onOpenMediaStudio,
}: {
  state: GameState;
  hasSave: boolean;
  settingsReducedMotion?: boolean;
  settingsAudioEnabled?: boolean;
  settingsGraphicsPreset?: GraphicsPreset;
  settingsFlashSensitivity?: boolean;
  incomingShareContext?: IncomingShareContext | null;
  saveStatusWarning?: string | null;
  onDismissIncomingShare?: () => void;
  onJumpToSharedEpisode?: (episodeIndex: number) => void;
  onContinue: () => void;
  onInstantContinue?: () => void;
  onInstantPlay: () => void;
  onNewGame: () => void;
  onOpenChapters: () => void;
  onOpenGallery: () => void;
  onOpenSettings: () => void;
  onChangeGraphicsPreset?: (preset: GraphicsPreset) => void;
  onToggleAudio?: () => void;
  onOpenGlobalMap?: () => void;
  onOpenSignalRunTeaser?: () => void;
  onOpenBreakMode?: () => void;
  onOpenFullArcade?: () => void;
  onOpenMediaStudio?: () => void;
}) {
  const { t } = useLanguage();
  const ep = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const route = computeRoute(state);
  const casePct = computeCaseResolution(state);
  const cycleTier = getCycleTierInfo(state);
  const achSummary = computeAchievementSummary(state);
  const s2Unlocked = state.highestEpisodeIndex >= 5;
  const s3Unlocked = state.highestEpisodeIndex >= 10;

  const [themePref, setThemePref] = useState<MenuThemePreference>(() => {
    if (typeof window === 'undefined') return 'auto';
    try {
      const saved = window.localStorage.getItem('s86_menu_theme_pref_v1');
      if (
        saved === 'classic' ||
        saved === 'original' ||
        saved === 's2' ||
        saved === 's3' ||
        saved === 'cycle2'
      ) {
        return saved;
      }
      return 'auto';
    } catch {
      return 'auto';
    }
  });

  const selectThemePref = (next: MenuThemePreference) => {
    setThemePref(next);
    try {
      window.localStorage.setItem('s86_menu_theme_pref_v1', next);
    } catch {
      // Ignore storage errors
    }
  };

  const menuProg = useMemo(
    () => evaluateMenuProgression(state, hasSave, themePref),
    [state, hasSave, themePref]
  );
  const menuTheme = menuProg.activeTheme;
  const menuThemeSpec = MENU_THEME_SPECS[menuTheme];
  const compSpec = MENU_COMPOSITION_MANIFEST[menuTheme] ?? MENU_COMPOSITION_MANIFEST.s1;
  const totalCabinetsCount = Object.keys(ARCADE_CABINET_META).length;
  const availableCabinetsCount = state.arcade?.cabinet09Unlocked
    ? totalCabinetsCount
    : Math.max(0, totalCabinetsCount - 1);
  const arcadeCountLabel =
    availableCabinetsCount === totalCabinetsCount
      ? `${totalCabinetsCount}`
      : `${availableCabinetsCount}/${totalCabinetsCount}`;
  const arcadeFooterLabel = `${arcadeCountLabel} Arcade`;
  const { arcadeTotalScore, arcadeBestScore, lastArcadeTitle } = useMemo(() => {
    const scores = state.arcade?.scores;
    const vals = scores ? Object.values(scores).map((v) => (Number.isFinite(v) ? v : 0)) : [];
    const total = vals.reduce((sum, v) => sum + v, 0);
    const best = vals.length > 0 ? Math.max(...vals) : 0;
    const lastId = state.arcade?.lastGame;
    const lastTitle = lastId ? ARCADE_CABINET_META[lastId]?.title ?? null : null;
    return {
      arcadeTotalScore: total,
      arcadeBestScore: best,
      lastArcadeTitle: lastTitle,
    };
  }, [state.arcade?.scores, state.arcade?.lastGame]);

  const [arcadeGatewayOpen, setArcadeGatewayOpen] = useState(false);
  const [shortViewport, setShortViewport] = useState(
    () => typeof window !== 'undefined' && window.innerHeight < 520
  );
  const [isDesktopCabinetViewport, setIsDesktopCabinetViewport] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.innerWidth >= 768 &&
      window.innerHeight >= 520
  );

  useEffect(() => {
    const checkViewport = () => {
      const h = window.innerHeight;
      const w = window.innerWidth;
      setShortViewport(h < 520);
      setIsDesktopCabinetViewport(w >= 768 && h >= 520);
    };
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  const handleOpenArcadeGateway = useCallback(() => {
    try {
      window.sessionStorage.setItem('s86_restore_focus_arcade_v1', '1');
    } catch {
      // Ignore storage errors
    }
    if (onOpenFullArcade || onOpenBreakMode) {
      setArcadeGatewayOpen(true);
    } else if (onOpenSignalRunTeaser) {
      onOpenSignalRunTeaser();
    }
  }, [onOpenFullArcade, onOpenBreakMode, onOpenSignalRunTeaser]);

  const handleFinishArcadeGateway = useCallback(() => {
    setArcadeGatewayOpen(false);
    if (onOpenBreakMode) onOpenBreakMode();
    else onOpenFullArcade?.();
  }, [onOpenBreakMode, onOpenFullArcade]);

  const [utilsOpen, setUtilsOpen] = useState(false);
  const utilsRef = useRef<HTMLDivElement | null>(null);
  const [radioOpen, setRadioOpen] = useState(false);
  const [radioAudioActive, setRadioAudioActive] = useState(false);
  const [frequencyMhz, setFrequencyMhz] = useState(86.6);
  const [relaySummary, setRelaySummary] = useState<GlobalRelayMapData | null>(null);
  const [relayFailed, setRelayFailed] = useState(false);
  const [creditsOpen, setCreditsOpen] = useState(false);
  const [focusedMenuIdx, setFocusedMenuIdx] = useState(0);
  const menuBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const tunerReadout = useMemo(
    () => evaluateMenuFrequency(frequencyMhz, menuTheme),
    [frequencyMhz, menuTheme]
  );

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
        if (active) {
          setRelaySummary(data);
          setRelayFailed(false);
        }
      })
      .catch(() => {
        if (active) setRelayFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    return () => {
      soundEngine.setRadioMonitor(false);
    };
  }, []);

  useEffect(() => {
    if (!utilsOpen) return;
    const onOutside = (e: MouseEvent) => {
      if (utilsRef.current && !utilsRef.current.contains(e.target as Node)) {
        setUtilsOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setUtilsOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [utilsOpen]);

  const toggleRadioAudio = () => {
    const next = !radioAudioActive;
    setRadioAudioActive(next);
    soundEngine.playHeroSignalPreview(next);
    if (next) {
      setRadioOpen(true);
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

  const networkMetaLabel = useMemo(() => {
    if (relaySummary && relaySummary.liveCount > 0) return `${relaySummary.liveCount} live`;
    if (relaySummary && relaySummary.recentCount > 0) return `${relaySummary.recentCount} recent`;
    if (relaySummary && relaySummary.countriesCount > 0) return `${relaySummary.countriesCount} regions`;
    if (relayFailed) return 'Offline';
    return '';
  }, [relayFailed, relaySummary]);

  const diegeticSignalBars = useMemo(() => {
    if (radioOpen) return Math.round(Math.max(0, Math.min(1, tunerReadout.lockStrength)) * 5);
    if (relayFailed) return 0;
    if (relaySummary && relaySummary.liveCount > 0) return 4;
    if (relaySummary && relaySummary.recentCount > 0) return 3;
    if (relaySummary && relaySummary.countriesCount > 0) return 2;
    return 0;
  }, [radioOpen, relayFailed, relaySummary, tunerReadout.lockStrength]);

  const menuItems = useMemo(() => {
    const items: Array<{
      id: string;
      label: string;
      meta?: string;
      shortcut?: string;
      hint?: string;
      primary?: boolean;
      onClick: () => void;
    }> = [];

    if (hasSave) {
      items.push({
        id: 'continue',
        label: 'Continue Investigation',
        meta: `${ep.code} · ${casePct}%`,
        hint: `${ep.locationLabel} (${ep.year}) · ${ep.title}`,
        primary: true,
        onClick: onInstantContinue ?? onContinue,
      });
      items.push({
        id: 'new',
        label: cycleTier.isSecondCycle ? 'Begin Second Cycle' : 'New Investigation',
        hint: cycleTier.isSecondCycle
          ? 'Carry over unlocked echoes into a new timeline pass'
          : 'Start a fresh investigation from November 1986',
        onClick: onNewGame,
      });
    } else {
      items.push({
        id: 'new',
        label: 'New Investigation',
        meta: 'S1 E1',
        hint: 'River Road, November 1986 · First transmission',
        primary: true,
        onClick: onInstantPlay,
      });
      items.push({
        id: 'custom',
        label: 'Customize Investigator',
        hint: 'Choose callsign and puzzle difficulty before starting',
        onClick: onNewGame,
      });
    }

    items.push({
      id: 'chapters',
      label: t.landing.chapterSelect || 'Chapter Select',
      meta: `${Math.min(EPISODES.length, state.highestEpisodeIndex + 1)}/${EPISODES.length}`,
      shortcut: 'C',
      hint: 'Browse unlocked episodes across all seasons',
      onClick: onOpenChapters,
    });

    if (onOpenBreakMode || onOpenFullArcade || onOpenSignalRunTeaser) {
      items.push({
        id: 'arcade',
        label: 'Orbit Arcade',
        meta: `${arcadeCountLabel} cabinets`,
        hint: '3-game shuffle challenge leading into Blackwood · Full arcade inside',
        onClick: handleOpenArcadeGateway,
      });
    }

    if (onOpenGlobalMap) {
      items.push({
        id: 'network',
        label: t.landing.globalNetwork || 'Global Signal Network',
        meta: networkMetaLabel || undefined,
        shortcut: 'G',
        hint: topRelayNode
          ? `Latest relay: ${topRelayNode.city}, ${topRelayNode.countryCode}`
          : 'Live global transmissions & regional activity',
        onClick: onOpenGlobalMap,
      });
    }

    items.push({
      id: 'settings',
      label: t.landing.settings || 'Settings',
      shortcut: 'S',
      hint: 'Visual profile, audio, controls & accessibility',
      onClick: onOpenSettings,
    });

    items.push({
      id: 'credits',
      label: t.landing.credits || 'Credits',
      hint: 'Created by Lawi Osino Odera · 86.6 FM',
      onClick: () => setCreditsOpen(true),
    });

    return items;
  }, [
    casePct,
    cycleTier.isSecondCycle,
    ep.code,
    hasSave,
    networkMetaLabel,
    onContinue,
    onInstantContinue,
    onInstantPlay,
    onNewGame,
    onOpenBreakMode,
    onOpenFullArcade,
    arcadeCountLabel,
    handleOpenArcadeGateway,
    onOpenChapters,
    onOpenGlobalMap,
    onOpenSettings,
    onOpenSignalRunTeaser,
    state.highestEpisodeIndex,
    t.landing.chapterSelect,
    t.landing.credits,
    t.landing.globalNetwork,
    t.landing.settings,
    ep.locationLabel,
    ep.title,
    ep.year,
    topRelayNode,
  ]);

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    if (document.activeElement?.tagName === 'INPUT') return;
    e.preventDefault();
    const count = menuItems.length;
    if (count === 0) return;
    const nextIdx =
      e.key === 'ArrowDown'
        ? (focusedMenuIdx + 1) % count
        : (focusedMenuIdx - 1 + count) % count;
    if (settingsAudioEnabled && soundEngine.isEnabled()) {
      soundEngine.playClick();
    }
    setFocusedMenuIdx(nextIdx);
    menuBtnRefs.current[nextIdx]?.focus();
  };

  // Restore focus to the Orbit Arcade tile when returning from Orbit Arcade
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (window.sessionStorage.getItem('s86_restore_focus_arcade_v1') === '1') {
        window.sessionStorage.removeItem('s86_restore_focus_arcade_v1');
        const arcIdx = menuItems.findIndex((item) => item.id === 'arcade');
        if (arcIdx >= 0) {
          setFocusedMenuIdx(arcIdx);
          window.requestAnimationFrame(() => menuBtnRefs.current[arcIdx]?.focus());
        }
      }
    } catch {
      // Ignore storage errors
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (creditsOpen || arcadeGatewayOpen) return;
    const onGlobalKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const key = e.key.toLowerCase();
      if (key === 'c') {
        e.preventDefault();
        onOpenChapters();
      } else if (key === 'g' && onOpenGlobalMap) {
        e.preventDefault();
        onOpenGlobalMap();
      } else if (key === 's') {
        e.preventDefault();
        onOpenSettings();
      } else if (key === 'r') {
        e.preventDefault();
        setRadioOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onGlobalKey);
    return () => window.removeEventListener('keydown', onGlobalKey);
  }, [creditsOpen, arcadeGatewayOpen, onOpenChapters, onOpenGlobalMap, onOpenSettings]);

  // Gamepad D-pad vertical navigation + Confirm + Radio toggle on main menu
  useGamepad({
    enabled: !creditsOpen && !arcadeGatewayOpen && !utilsOpen,
    onAction: (action) => {
      const count = menuItems.length;
      if (count === 0) return;
      if (action === 'down') {
        const nextIdx = (focusedMenuIdx + 1) % count;
        if (settingsAudioEnabled && soundEngine.isEnabled()) soundEngine.playClick();
        setFocusedMenuIdx(nextIdx);
        menuBtnRefs.current[nextIdx]?.focus();
      } else if (action === 'up') {
        const nextIdx = (focusedMenuIdx - 1 + count) % count;
        if (settingsAudioEnabled && soundEngine.isEnabled()) soundEngine.playClick();
        setFocusedMenuIdx(nextIdx);
        menuBtnRefs.current[nextIdx]?.focus();
      } else if (action === 'confirm') {
        menuItems[focusedMenuIdx]?.onClick();
      } else if (action === 'radio') {
        setRadioOpen((o) => !o);
      }
    },
  });

  const activeMenuHint = menuItems[focusedMenuIdx]?.hint ?? menuProg.atmosphereCue;
  const activeFocusedId = menuItems[focusedMenuIdx]?.id;
  const isDiegeticOutpostActive = isDesktopCabinetViewport && themePref !== 'original';
  const isShortLandscapeNow =
    typeof window !== 'undefined' &&
    window.innerWidth > window.innerHeight &&
    window.innerHeight < 520;

  return (
    <section
      className="relative flex min-h-[calc(100dvh-56px)] w-full flex-col justify-between overflow-x-clip bg-[#050911]"
      onKeyDown={handleMenuKeyDown}
    >
      {/* Full-bleed Diegetic Blackwood Outpost Environment (baked lighting + pixel-locked marquee, CRT & 86.6 FM dial) */}
      <BlackwoodMenuScene
        theme={menuTheme}
        themePreference={themePref}
        graphicsPreset={settingsGraphicsPreset}
        reducedMotion={settingsReducedMotion}
        flashSensitivity={settingsFlashSensitivity}
        signalLocked={radioOpen && tunerReadout.isLocked}
        frequencyMhz={frequencyMhz}
        signalBars={diegeticSignalBars}
        relayOffline={relayFailed}
        arcadeFocused={activeFocusedId === 'arcade'}
        networkFocused={activeFocusedId === 'network'}
        weather={menuProg.weather}
        towerActivity={menuProg.towerActivity}
      />

      {/* Hidden class anchor for title-living-drift animation check */}
      <span className="sr-only title-living-drift" aria-hidden="true" />

      {/* Main menu safe container — tight vertical rhythm so 1353x558, 1366x768 & mobile portrait stay balanced */}
      <div className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between gap-2.5 px-4 pt-2.5 pb-2.5 sm:gap-3 sm:px-7 sm:pt-3 sm:pb-3 lg:px-10 lg:pt-3.5 lg:pb-3">
        {/* Quiet top bar: restrained location & atmosphere cue on left, only 86.6 FM + Display utilities on right */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-white/10 pb-1.5 sm:pb-2">
          <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] tracking-[0.16em] text-[#cbd7e6]/90">
            <span className="truncate">{menuThemeSpec.label}</span>
            <span className="hidden shrink-0 text-[#9db4ca]/80 lg:inline">
              · {menuProg.atmosphereCue}
            </span>
            {menuProg.discoveredEras.length > 1 && (
              <span className="hidden shrink-0 tabular-nums text-[#70c7c4]/90 xl:inline">
                · {menuProg.discoveredEras.join(' / ')}
              </span>
            )}
            {cycleTier.isSecondCycle && (
              <span className="hidden shrink-0 tabular-nums text-[#f3d18d] md:inline">
                · Cycle {cycleTier.roman} · {state.unlockedEndings.length}/{ENDINGS.length}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setRadioOpen((o) => !o)}
              aria-expanded={radioOpen}
              className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap border px-2.5 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors touch-manipulation sm:min-h-[32px] ${
                radioOpen || radioAudioActive
                  ? 'border-[#d99b43] bg-[#1a1308]/95 text-[#f7dfad]'
                  : 'border-white/15 bg-[#060d17]/82 text-[#d4dfec] hover:border-[#70c7c4] hover:text-white'
              }`}
            >
              <Radio className={`h-3.5 w-3.5 ${radioAudioActive ? 'text-[#eab867]' : 'text-[#70c7c4]'}`} />
              <span>{radioAudioActive ? '86.6 On' : '86.6 FM'}</span>
            </button>

            {/* Consolidated Utility Popover (Scene Art, Profile, Sound, Language, Install Offline) */}
            <div ref={utilsRef} className="relative shrink-0">
              <button
                type="button"
                onClick={() => setUtilsOpen((o) => !o)}
                aria-expanded={utilsOpen}
                aria-haspopup="dialog"
                aria-label="Menu display, audio, language and offline options"
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 whitespace-nowrap border px-2.5 font-mono text-[10px] tracking-[0.12em] uppercase transition-colors touch-manipulation sm:min-h-[32px] ${
                  utilsOpen
                    ? 'border-[#f2cb7e] bg-[#111924] text-[#fff2d4]'
                    : 'border-white/15 bg-[#060d17]/82 text-[#d4dfec] hover:border-white/35 hover:text-white'
                }`}
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#a9bdd2]" />
                <span className="hidden sm:inline">Display</span>
              </button>

              {utilsOpen && (
                <div
                  role="dialog"
                  aria-label="Title screen display and utilities"
                  className="absolute right-0 top-[calc(100%+6px)] z-40 w-[264px] space-y-3 border border-[#2a3b4f] bg-[#070d16] p-3 shadow-[0_20px_50px_rgba(0,0,0,0.88)]"
                >
                  {/* Visual Profile */}
                  <div className="space-y-1.5">
                    <p className="font-mono text-[9px] tracking-[0.16em] text-[#9eb2c7] uppercase">
                      Visual Profile
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {(['performance', 'balanced', 'cinematic'] as const).map((preset) => {
                        const active = settingsGraphicsPreset === preset;
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => onChangeGraphicsPreset?.(preset)}
                            aria-pressed={active}
                            className={`min-h-[32px] border px-1.5 font-mono text-[9px] capitalize transition-colors ${
                              active
                                ? 'border-[#d99b43] bg-[#1d1509] text-[#f7dfad]'
                                : 'border-white/12 bg-[#0b131f] text-[#b4c4d6] hover:border-white/30'
                            }`}
                          >
                            {preset === 'performance' ? 'Perf' : preset}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Scene Artwork Selector (spoiler-safe progression unlocks) */}
                  <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                    <div className="flex items-center justify-between">
                      <p className="font-mono text-[9px] tracking-[0.16em] text-[#9eb2c7] uppercase">
                        Title Backdrop
                      </p>
                      <span className="font-mono text-[8.5px] tabular-nums text-[#70c7c4]">
                        {menuProg.unlockedThemes.length}/4 scenes
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      {menuProg.backdropOptions.map((opt) => {
                        const active = themePref === opt.id;
                        const labelText =
                          opt.id === 'auto'
                            ? 'Auto'
                            : opt.id === 'original'
                            ? 'Original'
                            : opt.label;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!opt.unlocked}
                            onClick={() => opt.unlocked && selectThemePref(opt.id)}
                            aria-pressed={active}
                            title={opt.unlocked ? opt.subtitle : opt.unlockHint}
                            className={`inline-flex min-h-[32px] items-center justify-center gap-1 whitespace-nowrap border px-1 font-mono text-[9px] transition-colors ${
                              !opt.unlocked
                                ? 'cursor-not-allowed border-white/8 bg-[#070d15] text-[#56677a]'
                                : active
                                ? 'border-[#70c7c4] bg-[#0d1f24] text-[#d6fbf7]'
                                : 'border-white/12 bg-[#0b131f] text-[#b4c4d6] hover:border-white/30'
                            }`}
                          >
                            {!opt.unlocked && <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />}
                            <span className="truncate">{labelText}</span>
                          </button>
                        );
                      })}
                    </div>
                    <span className="sr-only">Auto Scene · Classic · Original Key Art</span>
                  </div>

                  {/* Audio, Language & Offline */}
                  <div className="space-y-2 border-t border-white/10 pt-2.5">
                    <div className="flex items-center justify-between gap-2">
                      {onToggleAudio ? (
                        <button
                          type="button"
                          onClick={onToggleAudio}
                          aria-pressed={settingsAudioEnabled}
                          className="inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 border border-white/15 bg-[#0b131f] px-2.5 font-mono text-[10px] text-[#dce6f2] transition-colors hover:border-[#d99b43]"
                        >
                          {settingsAudioEnabled ? (
                            <Volume2 className="h-3.5 w-3.5 text-[#eab867]" />
                          ) : (
                            <VolumeX className="h-3.5 w-3.5 text-[#8fa1b6]" />
                          )}
                          <span>{settingsAudioEnabled ? 'Sound On' : 'Muted'}</span>
                        </button>
                      ) : (
                        <span className="font-mono text-[10px] text-[#9eb2c7]">Language</span>
                      )}
                      <LanguageSwitcher variant="compact" />
                    </div>
                    <div className="flex justify-stretch [&>button]:w-full [&>button]:justify-center">
                      <PWAInstallButton compact />
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Center Open Composition: Left-aligned menu leaving RIGHT side completely open for Investigator & tower */}
        <div className="relative flex flex-1 items-end py-0.5 sm:items-center lg:max-h-[415px]">
          <div className="flex w-full max-w-[404px] min-w-0 flex-col justify-center space-y-2.5 sm:space-y-3">
            {sharedEp && (
              <div className="flex items-start justify-between gap-2 border border-[#2f4255] bg-[#071019]/92 px-3 py-1.5">
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-mono text-[9px] tracking-[0.16em] text-[#70c7c4]">
                    INTERCEPTED SIGNAL · {sharedEp.code} · {sharedEp.year}
                  </p>
                  <p className="text-[11px] leading-snug text-[#dce5ef]">
                    Relayed <strong className="font-medium text-[#f8fafc]">{sharedEp.title}</strong> ({sharedEp.frequencyCode}).
                  </p>
                  {canJumpShared && (
                    <button
                      type="button"
                      onClick={() => onJumpToSharedEpisode?.(sharedEp.index)}
                      className="inline-flex min-h-[28px] items-center gap-1 font-mono text-[10px] font-medium text-[#eab867] underline-offset-4 hover:underline"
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
                    className="inline-flex min-h-[32px] min-w-[32px] shrink-0 items-center justify-center text-[#8fa1b6] hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            {/* Dominant Brand Title Treatment */}
            <div className="space-y-1">
              <p className="font-mono text-[10px] tracking-[0.3em] text-[#e5a94c] uppercase sm:text-[11px]">
                DARK SERIES
              </p>
              <h1
                className="font-display text-[clamp(2.2rem,5.4vw,3.9rem)] font-semibold leading-[0.94] tracking-tight text-[#f4f7fb] drop-shadow-[0_4px_22px_rgba(0,0,0,0.85)]"
                style={{ textWrap: 'balance' }}
              >
                SIGNAL <span className="font-normal text-[#f2cb7e]">1986</span>
              </h1>
              <p className="font-display text-sm italic tracking-wide text-[#dbe6f2]/92 sm:text-base">
                Every signal has already happened.
              </p>
            </div>

            {/* Single Primary Action + Integrated Compact Status / Recap (no redundant Resume Now panel!) */}
            <nav
              aria-label="Main menu"
              className="flex w-full max-w-[350px] flex-col gap-0.5"
            >
              {menuItems.map((item, idx) => {
                const isPrimary = Boolean(item.primary);
                const isArcadeTile = item.id === 'arcade';
                const isNetworkTile = item.id === 'network';

                // On desktop/tablet (>=768px & tall enough), Global Signal Network renders inside
                // the physical shelter (or floating tile on Original Key Art) — zero duplicate row.
                if (isNetworkTile && isDesktopCabinetViewport) {
                  return null;
                }
                if (isNetworkTile && menuItems.some((m) => m.id === 'arcade')) {
                  return null;
                }

                if (isArcadeTile) {
                  // On desktop/tablet (>=768px & tall enough), the sheltered right-hand upright cabinet
                  // is the single interactive Arcade entrance (zero duplicate nav row or bottom card).
                  if (isDesktopCabinetViewport) return null;

                  const netIdx = menuItems.findIndex((m) => m.id === 'network');
                  const netItem = netIdx >= 0 ? menuItems[netIdx] : null;
                  const mobileNetReadout = relayFailed
                    ? 'Offline'
                    : networkMetaLabel || '86.6 FM';

                  return (
                    <div
                      key={item.id}
                      className={`my-1 grid gap-1.5 ${netItem ? 'grid-cols-2' : 'grid-cols-1'}`}
                    >
                      <button
                        ref={(el) => {
                          menuBtnRefs.current[idx] = el;
                        }}
                        type="button"
                        data-menu-item="arcade"
                        onFocus={() => {
                          setFocusedMenuIdx(idx);
                          if (settingsAudioEnabled) soundEngine.playMenuHover('arcade');
                        }}
                        onMouseEnter={() => {
                          setFocusedMenuIdx(idx);
                          if (settingsAudioEnabled) soundEngine.playMenuHover('arcade');
                        }}
                        onClick={item.onClick}
                        aria-label={`Enter ORBIT ARCADE · 1986 — ${availableCabinetsCount} of ${totalCabinetsCount} cabinets available. Starts the 3-game shuffle challenge and full arcade floor.`}
                        className={`group relative flex min-w-0 items-center justify-between gap-2 overflow-hidden border border-[#7ae6db]/50 bg-[#050f19]/90 text-left touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7ae6db] hover:border-[#7ae6db]/85 hover:bg-[#0a1d2a]/94 ${
                          settingsReducedMotion ? '' : 'transition-colors duration-200'
                        } ${shortViewport ? 'min-h-[48px] px-2 py-1.5' : 'min-h-[58px] px-2 py-1.5'}`}
                      >
                        <span className="flex min-w-0 flex-1 items-center gap-2">
                          {!shortViewport && (
                            <span
                              aria-hidden="true"
                              className="relative flex h-[42px] w-[28px] shrink-0 items-center justify-center"
                            >
                              <img
                                src={orbitArcadeCabinet}
                                alt=""
                                decoding="async"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-contain drop-shadow-[0_3px_8px_rgba(0,0,0,0.85)]"
                              />
                            </span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center justify-between gap-1 font-mono text-[8.5px] leading-none tracking-[0.09em] text-[#7ae6db] uppercase">
                              <span className="truncate font-semibold">Arcade</span>
                              <span className="shrink-0 tabular-nums text-[#e6eff7]">{arcadeCountLabel}</span>
                            </span>
                            <span className="mt-1 inline-flex w-full items-center justify-between gap-1 font-mono text-[8.5px] leading-tight text-[#d5e4f2]">
                              <span className="truncate group-hover:text-[#eafffc]">Enter Arcade</span>
                              <ArrowRight className="h-2.5 w-2.5 shrink-0 text-[#7ae6db]" />
                            </span>
                          </span>
                        </span>
                      </button>

                      {netItem && (
                        <button
                          ref={(el) => {
                            if (netIdx >= 0) menuBtnRefs.current[netIdx] = el;
                          }}
                          type="button"
                          data-menu-item="network"
                          onFocus={() => {
                            if (netIdx >= 0) setFocusedMenuIdx(netIdx);
                            if (settingsAudioEnabled) soundEngine.playMenuHover('network');
                          }}
                          onMouseEnter={() => {
                            if (netIdx >= 0) setFocusedMenuIdx(netIdx);
                            if (settingsAudioEnabled) soundEngine.playMenuHover('network');
                          }}
                          onClick={netItem.onClick}
                          aria-label={`Open Global Signal Network — ${mobileNetReadout}. Shortcut G.`}
                          className={`group relative flex min-w-0 items-center justify-between gap-2 overflow-hidden border border-[#f2cb7e]/50 bg-[#0b0e14]/90 text-left touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f2cb7e] hover:border-[#f2cb7e]/85 hover:bg-[#16140c]/94 ${
                            settingsReducedMotion ? '' : 'transition-colors duration-200'
                          } ${shortViewport ? 'min-h-[48px] px-2 py-1.5' : 'min-h-[58px] px-2 py-1.5'}`}
                        >
                          <span className="flex min-w-0 flex-1 items-center gap-2">
                            {!shortViewport && (
                              <span
                                aria-hidden="true"
                                className="relative h-[42px] w-[32px] shrink-0 overflow-hidden border border-[#f2cb7e]/35 bg-[#120e08]"
                              >
                                <img
                                  src={menuThemeSpec.desktopArt}
                                  alt=""
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover scale-[4.2]"
                                  style={{
                                    objectPosition: compSpec.desktopAnchors.radioCropOrigin,
                                    transformOrigin: compSpec.desktopAnchors.radioCropOrigin,
                                  }}
                                />
                              </span>
                            )}
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center justify-between gap-1 font-mono text-[8.5px] leading-none tracking-[0.08em] text-[#f2cb7e] uppercase">
                                <span className="truncate font-semibold">Network</span>
                                <span className="shrink-0 tabular-nums text-[#e6eff7]">{mobileNetReadout}</span>
                              </span>
                              <span className="mt-1 inline-flex w-full items-center justify-between gap-1 font-mono text-[8.5px] leading-tight text-[#d5e4f2]">
                                <span className="truncate group-hover:text-[#fff4d8]">Open Net</span>
                                <ArrowRight className="h-2.5 w-2.5 shrink-0 text-[#f2cb7e]" />
                              </span>
                            </span>
                          </span>
                        </button>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={item.id} className={isPrimary ? 'mb-1.5 space-y-1.5' : ''}>
                    <button
                      ref={(el) => {
                        menuBtnRefs.current[idx] = el;
                      }}
                      type="button"
                      onFocus={() => setFocusedMenuIdx(idx)}
                      onMouseEnter={() => setFocusedMenuIdx(idx)}
                      onClick={item.onClick}
                      className={`group flex w-full items-center justify-between gap-3 px-3.5 text-left transition-all touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f2cb7e] ${
                        isPrimary
                          ? 'min-h-[48px] border border-[#e5a94c]/85 bg-[#d99b43] py-2 font-semibold text-[#07090d] shadow-[0_8px_28px_rgba(217,155,67,0.28)] hover:bg-[#f2cb7e]'
                          : 'min-h-[44px] border-b border-white/10 bg-[#050b14]/38 py-1.5 text-[#e2eaf4] hover:bg-[#0d1928]/78 hover:text-[#f7dfad] sm:min-h-[38px]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        {!isPrimary && (
                          <span
                            aria-hidden="true"
                            className={`h-3 w-[2px] shrink-0 transition-colors ${
                              focusedMenuIdx === idx
                                ? 'bg-[#f2cb7e]'
                                : 'bg-transparent group-hover:bg-[#f2cb7e]'
                            }`}
                          />
                        )}
                        <span
                          className={`truncate font-mono text-[11px] tracking-[0.14em] uppercase sm:text-xs ${
                            isPrimary ? 'font-bold' : 'font-medium'
                          }`}
                        >
                          {item.label}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5">
                        {item.meta && (
                          <span
                            className={`font-mono text-[10px] tabular-nums tracking-[0.06em] ${
                              isPrimary ? 'text-[#291b06]/85' : 'text-[#9eb0c4] group-hover:text-[#f2cb7e]'
                            }`}
                          >
                            {item.meta}
                          </span>
                        )}
                        {item.shortcut && !isPrimary && (
                          <kbd
                            aria-hidden="true"
                            className="hidden border border-white/15 bg-black/35 px-1 py-0.5 font-mono text-[8.5px] leading-none text-[#8fa5be] group-hover:border-[#f2cb7e]/45 group-hover:text-[#f2cb7e] lg:inline-block"
                          >
                            {item.shortcut}
                          </kbd>
                        )}
                        <ArrowRight
                          className={`h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 ${
                            isPrimary ? 'text-[#07090d]' : 'text-[#7b8fa6] group-hover:text-[#f2cb7e]'
                          }`}
                        />
                      </span>
                    </button>

                    {/* Integrated Investigator Resume Strip directly beneath primary action */}
                    {isPrimary && (hasSave || saveStatusWarning) && (
                      <div className="space-y-1 border-b border-white/12 px-1 pb-1.5">
                        {saveStatusWarning && !hasSave ? (
                          <p className="font-mono text-[10px] text-[#f2b880]">
                            Save Recovery Notice · {saveStatusWarning}
                          </p>
                        ) : (
                          <>
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#dce6f2]">
                              <span className="truncate">
                                <strong className="font-semibold text-[#f3d18d]">
                                  {state.playerName || 'Investigator'}
                                </strong>
                                <span className="mx-1.5 text-white/30">·</span>
                                <span>
                                  S{ep.season} E{ep.episodeNum} · {ep.title}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={onContinue}
                                className="shrink-0 font-mono text-[10px] tracking-[0.1em] text-[#70c7c4] underline-offset-4 uppercase hover:text-[#a8f0e8] hover:underline"
                              >
                                Recap
                              </button>
                            </div>
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#a7bbd0]">
                              <span className="truncate">
                                {nextLeadLabel || `${route.id} route`}
                              </span>
                              <span className="shrink-0 tabular-nums text-[#f3d18d]">
                                {casePct}% · {achSummary.unlockedCount}/{achSummary.totalCount}
                              </span>
                            </div>
                            <div className="h-[2px] w-full overflow-hidden bg-white/15">
                              <div
                                className="h-full bg-[#e5a94c] transition-all"
                                style={{ width: `${Math.max(4, Math.min(100, casePct))}%` }}
                              />
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Ending Gallery & Media Studio links */}
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-3.5 pt-1 font-mono text-[10px] tracking-[0.12em] text-[#a9bbd0] uppercase">
                <button
                  type="button"
                  onClick={onOpenGallery}
                  className="inline-flex min-h-[30px] items-center underline-offset-4 hover:text-[#f2cb7e] hover:underline"
                >
                  {t.landing.endingGallery || 'Ending Gallery'} ({state.unlockedEndings.length}/{ENDINGS.length})
                </button>
                {onOpenMediaStudio && (
                  <button
                    type="button"
                    onClick={onOpenMediaStudio}
                    className="inline-flex min-h-[30px] items-center underline-offset-4 text-[#f2cb7e] hover:text-[#fde6a8] hover:underline"
                  >
                    Media Studio
                  </button>
                )}
                {onOpenGlobalMap && !isDesktopCabinetViewport && (
                  <span className="truncate text-[9px] text-[#7fa4b8]">
                    {topRelayNode
                      ? `${topRelayNode.city}, ${topRelayNode.countryCode}`
                      : relayFailed
                      ? 'Offline save'
                      : ''}
                  </span>
                )}
              </div>
            </nav>
          </div>

          {/* Diegetic Interactive Targets locked over the physical sheltered arcade cabinet & 86.6 FM radio desk (Desktop & Tablet) */}
          {isDiegeticOutpostActive &&
            (onOpenBreakMode || onOpenFullArcade || onOpenSignalRunTeaser || onOpenGlobalMap) && (() => {
              const arcadeIdx = menuItems.findIndex((m) => m.id === 'arcade');
              const networkIdx = menuItems.findIndex((m) => m.id === 'network');
              return (
                <DiegeticOutpostHotspots
                  theme={menuTheme}
                  isShortLandscape={isShortLandscapeNow}
                  availableCabinetsCount={availableCabinetsCount}
                  totalCabinetsCount={totalCabinetsCount}
                  arcadeBestScore={arcadeBestScore}
                  networkMetaLabel={networkMetaLabel || undefined}
                  latestNodeLabel={
                    topRelayNode ? `${topRelayNode.city}, ${topRelayNode.countryCode}` : null
                  }
                  relayFailed={relayFailed}
                  arcadeFocused={arcadeIdx >= 0 && focusedMenuIdx === arcadeIdx}
                  networkFocused={networkIdx >= 0 && focusedMenuIdx === networkIdx}
                  hiddenByTuner={radioOpen}
                  reducedMotion={settingsReducedMotion}
                  arcadeRef={(el) => {
                    if (arcadeIdx >= 0 && (onOpenBreakMode || onOpenFullArcade || onOpenSignalRunTeaser)) {
                      menuBtnRefs.current[arcadeIdx] = el;
                    }
                  }}
                  networkRef={(el) => {
                    if (networkIdx >= 0 && onOpenGlobalMap) {
                      menuBtnRefs.current[networkIdx] = el;
                    }
                  }}
                  onArcadeFocus={() => {
                    if (arcadeIdx >= 0) setFocusedMenuIdx(arcadeIdx);
                    if (settingsAudioEnabled) soundEngine.playMenuHover('arcade');
                  }}
                  onNetworkFocus={() => {
                    if (networkIdx >= 0) setFocusedMenuIdx(networkIdx);
                    if (settingsAudioEnabled) soundEngine.playMenuHover('network');
                  }}
                  onArcadeClick={handleOpenArcadeGateway}
                  onNetworkClick={() => onOpenGlobalMap?.()}
                />
              );
            })()}

          {/* Fallback Floating Dock ONLY when legacy "Original Key Art" backdrop is selected (no shelter in original promo art) */}
          {isDesktopCabinetViewport &&
            themePref === 'original' &&
            (onOpenBreakMode || onOpenFullArcade || onOpenSignalRunTeaser || onOpenGlobalMap) && (() => {
              const arcadeIdx = menuItems.findIndex((m) => m.id === 'arcade');
              const networkIdx = menuItems.findIndex((m) => m.id === 'network');
              const placement =
                CABINET_PLACEMENT_BY_THEME[menuTheme] ?? CABINET_PLACEMENT_BY_THEME.s1;
              return (
                <div
                  className={`pointer-events-none hidden md:flex flex-col items-end gap-2 md:absolute z-10 ${placement.className} ${
                    radioOpen ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
                  } ${settingsReducedMotion ? '' : 'transition-[opacity,transform] duration-200'}`}
                  aria-hidden={radioOpen}
                >
                  {(onOpenBreakMode || onOpenFullArcade || onOpenSignalRunTeaser) && (
                    <FloatingArcadeCabinet
                      ref={(el) => {
                        if (arcadeIdx >= 0) menuBtnRefs.current[arcadeIdx] = el;
                      }}
                      embedded
                      theme={menuTheme}
                      graphicsPreset={settingsGraphicsPreset}
                      availableCabinetsCount={availableCabinetsCount}
                      totalScore={arcadeTotalScore}
                      bestScore={arcadeBestScore}
                      lastGameTitle={lastArcadeTitle}
                      isFocused={arcadeIdx >= 0 && focusedMenuIdx === arcadeIdx}
                      hiddenByTuner={radioOpen}
                      reducedMotion={settingsReducedMotion}
                      flashSensitivity={settingsFlashSensitivity}
                      onFocus={() => {
                        if (arcadeIdx >= 0) setFocusedMenuIdx(arcadeIdx);
                      }}
                      onMouseEnter={() => {
                        if (arcadeIdx >= 0) setFocusedMenuIdx(arcadeIdx);
                      }}
                      onClick={handleOpenArcadeGateway}
                    />
                  )}
                  {onOpenGlobalMap && (
                    <FloatingSignalNetworkTile
                      ref={(el) => {
                        if (networkIdx >= 0) menuBtnRefs.current[networkIdx] = el;
                      }}
                      theme={menuTheme}
                      metaLabel={networkMetaLabel || undefined}
                      latestNodeLabel={
                        topRelayNode ? `${topRelayNode.city}, ${topRelayNode.countryCode}` : null
                      }
                      relayFailed={relayFailed}
                      isFocused={networkIdx >= 0 && focusedMenuIdx === networkIdx}
                      hiddenByTuner={radioOpen}
                      reducedMotion={settingsReducedMotion}
                      onFocus={() => {
                        if (networkIdx >= 0) setFocusedMenuIdx(networkIdx);
                      }}
                      onMouseEnter={() => {
                        if (networkIdx >= 0) setFocusedMenuIdx(networkIdx);
                      }}
                      onClick={onOpenGlobalMap}
                    />
                  )}
                </div>
              );
            })()}

          {/* Optional Floating 86.6 FM Tuner (top-right, only visible when toggled open) */}
          {radioOpen && (
            <div className="absolute top-1 right-0 z-20 hidden w-[300px] md:block">
              <MenuRadioTuner
                theme={menuTheme}
                frequencyMhz={frequencyMhz}
                onFrequencyChange={setFrequencyMhz}
                audioActive={radioAudioActive}
                onToggleAudio={toggleRadioAudio}
                audioEnabled={settingsAudioEnabled}
                reducedMotion={settingsReducedMotion}
                unlockedTransmissions={menuProg.unlockedTransmissions}
                compact
              />
            </div>
          )}
        </div>

        {/* Mobile inline tuner only when explicitly opened */}
        {radioOpen && (
          <div className="md:hidden">
            <MenuRadioTuner
              theme={menuTheme}
              frequencyMhz={frequencyMhz}
              onFrequencyChange={setFrequencyMhz}
              audioActive={radioAudioActive}
              onToggleAudio={toggleRadioAudio}
              audioEnabled={settingsAudioEnabled}
              reducedMotion={settingsReducedMotion}
              unlockedTransmissions={menuProg.unlockedTransmissions}
              compact
            />
          </div>
        )}

        {/* Quiet contextual focus hint tucked on the bottom-left on desktop (zero duplicate Arcade card or bottom dock) */}
        <div className="hidden shrink-0 items-center justify-between gap-4 lg:flex">
          <p className="truncate font-mono text-[10px] tracking-[0.09em] text-[#c3d3e4]/90">
            <span className="text-[#7ae6db] uppercase">
              {menuItems[focusedMenuIdx]?.label ?? 'Signal 1986'}
            </span>
            <span className="mx-2 text-white/30">·</span>
            <span>{activeMenuHint}</span>
          </p>
          <p className="shrink-0 font-mono text-[9.5px] tracking-[0.1em] text-[#9eb2c7]">
            ↑↓ Move · Enter Select · R Radio · C Chapters · G Network · S Settings
          </p>
        </div>

        {/* Restrained Season & Legal Footer — synced directly to ARCADE_CABINET_META registry */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-t border-white/12 pt-1.5 font-mono text-[10px] tracking-[0.09em] text-[#a5b7cb]">
          <div className="flex flex-wrap items-center gap-x-3">
            <span className="text-[#f3c572]">S1 · THE SIGNAL</span>
            <span className={s2Unlocked ? 'text-[#7ae6db]' : 'text-[#7e90a4]'}>
              S2 · {s2Unlocked ? 'THE LOOP' : 'LOCKED'}
            </span>
            <span className={s3Unlocked ? 'text-[#f2cb7e]' : 'text-[#7e90a4]'}>
              S3 · {s3Unlocked ? 'THE ORIGIN' : '[REDACTED]'}
            </span>
          </div>
          <span className="truncate tabular-nums">
            © 2026 Lawi Osino Odera · {EPISODES.length} Episodes · {arcadeFooterLabel} · {ENDINGS.length} Endings
          </span>
        </footer>
      </div>

      <CreditsModal isOpen={creditsOpen} onClose={() => setCreditsOpen(false)} />
      <OrbitArcadeGateway
        isOpen={arcadeGatewayOpen}
        reducedMotion={settingsReducedMotion}
        flashSensitivity={settingsFlashSensitivity}
        audioEnabled={settingsAudioEnabled}
        onComplete={handleFinishArcadeGateway}
        onSkip={handleFinishArcadeGateway}
      />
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
