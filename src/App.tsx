import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EPISODES } from './data/episodes';
import {
  ACHIEVEMENTS,
  CABINET_09_SYMBOLS,
  CABINET_09_SYMBOL_THRESHOLD,
  ENDINGS,
  EVIDENCE_LINKS,
  EVIDENCE_NODES,
  INVENTORY_ITEMS,
  MAP_LOCATIONS,
  SEASON_META,
  SIDE_MISSIONS,
  THEORIES,
  TIMELINE_EVENTS,
} from './data/world';
import {
  computeAchievementSummary,
  evaluateSatisfiedAchievements,
} from './data/achievements';
import {
  ITEM_INSPECTIONS,
  MAP_ANOMALY_SCANS,
  computeActionableGuidance,
  getMapAnomalyKey,
} from './data/guidanceSystems';
import { DIFFICULTY_META } from './data/puzzleLore';
import type {
  AccessibilitySettings,
  AnomalyInvestigationAction,
  AnomalyInvestigationStatus,
  ArcadeGameId,
  DialogueOption,
  EpisodeChoice,
  GameState,
  Hotspot,
  InvestigatorTag,
  LocationArchetype,
  PanelId,
  PuzzleDifficulty,
  SaveSlot,
  ScreenId,
  SecondCycleCarryoverOptions,
  SignalOsAppId,
  SignalOsState,
  StatDelta,
  TemporalVariant,
  TimelineEraKey,
  TransitionKind,
  YearKey,
} from './types/game';
import type { ExplorationSavedPosition } from './types/exploration';
import {
  resolveEpisodeArchetype,
} from './data/environmentConfig';
import {
  ANOMALY_REGISTRY,
  OBSERVER_EFFECT_STEPS,
  type EnvironmentalAnomalyDef,
  type LocationMemoryShiftDef,
  type PsychSequenceDef,
  type TemporalEchoDef,
} from './data/psychologicalData';
import {
  applyAnomalyInvestigationAction,
  computePsychologicalTension,
  getPsychologicalState,
  recordLocationVisit,
  recordTriggeredAnomaly,
  registerSignalOsKernelAnomaly,
} from './logic/atmosphereDirector';
import {
  applySettingsToDocument,
  buildNewCycleState,
  clampStat,
  computeCaseResolution,
  computeRoute,
  createInitialGameState,
  loadSavedState,
  loadSaveSlots,
  loadSettings,
  makeCheckpoint,
  normalizeGameState,
  persistSaveSlots,
  persistSettings,
  persistState,
  STORAGE_KEY_SLOTS,
  STORAGE_KEY_STATE,
} from './state/gameReducer';
import {
  appendCycleArchiveEntry,
  createCycleArchiveEntry,
} from './data/secondCycleData';
import {
  clearVaultStorage,
  listRecoverySnapshots,
  loadVaultBackup,
  recordRecoverySnapshot,
  requestPersistentStorage,
  type RecoverySnapshot,
} from './state/durableStorage';
import { evaluateTerminalCommand } from './logic/terminalCommands';
import { getSignalOsState, MAX_FIELD_PHOTOS, validateFictionalAuthCode } from './logic/signalOsEngine';
import type { PhotoCaptureEvaluationResult } from './data/fieldPhotography';
import type {
  SignalOsAnomalyDef,
  SignalOsMessageDef,
  SignalOsMessageReply,
} from './data/signalOsData';
import {
  OPTIONAL_CONVERSATIONS,
  WITNESS_STATEMENTS,
} from './data/characterIntelligence';
import {
  applyDecisionToCharacters,
  applyDialogueInteraction,
  applyOptionalConversation,
  applyStatementChallenge,
  evaluateAndApplyEvidencePresentation,
  normalizeCharacterStates,
} from './logic/characterEngine';
import { soundEngine } from './audio/soundEngine';
import {
  getInitialAttributionContext,
  setTelemetryShareGeo,
  trackFunnelStep,
  trackTelemetryEvent,
} from './telemetry/telemetryClient';
import {
  ChapterSelectScreen,
  EndingGalleryScreen,
  EndingScreen,
  InterludeScreen,
  LandingScreen,
  SetupScreen,
  type IncomingShareContext,
} from './components/screens/LandingAndMeta';
import type { CaseFileTab } from './components/panels/CaseFilePanel';
import type { MapFocusTarget } from './components/panels/MapPanel';
import type { InventoryUseTarget } from './components/panels/CasebookPanels';
import type { PuzzleAssistRequest } from './components/puzzles/PuzzleWorkbench';
import type { CassettePlaybackInfo } from './components/puzzles/CassettePlayerDeck';
import {
  ARCADE_MYSTERY_SECRETS,
  ITEM_HOTSPOT_INTERACTIONS,
  evaluateArcadeSecrets,
  higherDifficulty,
} from './data/benchmarkEnrichments';
import {
  CONTRADICTION_CONFRONTATIONS,
  FALSE_TRAIL_HYPOTHESES,
  TOWN_RECORD_CLIPPINGS,
  type CassetteReverseSecret,
  type CausalEchoDef,
  type RadioStationDef,
} from './data/immersiveSystems';
import { OfflineIndicator, PWAUpdateToast } from './components/pwa/PWAControls';
import { SectionErrorBoundary } from './components/pwa/ErrorBoundary';
import { AchievementUnlockToast } from './components/overlays/AchievementToast';

import { MiniSignalBars, OscilloscopeCanvas } from './components/visuals/SignalVisualizers';
import {
  SignalLoader,
  TemporalBootOverlay,
  type SignalLoaderVariant,
} from './components/visuals/SignalLoader';
import {
  CinematicTransitionOverlay,
  type ActiveTransitionState,
} from './components/visuals/CinematicTransitionOverlay';
import {
  BookOpen,
  Briefcase,
  ChevronDown,
  Camera,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Disc,
  FileSearch,
  Gamepad2,
  HelpCircle,
  Keyboard,
  Layers,
  MoreHorizontal,
  NotebookPen,
  Pause,
  Play,
  Search,
  Terminal,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
  Infinity as InfinityIcon,
  Hash,
  Sparkles,
  CornerUpLeft,
} from 'lucide-react';

const StoryPanel = lazy(() =>
  import('./components/screens/StoryPanel').then((m) => ({ default: m.StoryPanel }))
);
const CaseFilePanel = lazy(() =>
  import('./components/panels/CaseFilePanel').then((m) => ({ default: m.CaseFilePanel }))
);
const MapPanel = lazy(() =>
  import('./components/panels/MapPanel').then((m) => ({ default: m.MapPanel }))
);
const ArcadeScreen = lazy(() =>
  import('./components/arcade/ArcadeScreen').then((m) => ({ default: m.ArcadeScreen }))
);

const loadCasebook = () => import('./components/panels/CasebookPanels');
const AchievementsPanel = lazy(() => loadCasebook().then((m) => ({ default: m.AchievementsPanel })));
const EndingsPanel = lazy(() => loadCasebook().then((m) => ({ default: m.EndingsPanel })));
const InventoryPanel = lazy(() => loadCasebook().then((m) => ({ default: m.InventoryPanel })));
const JournalPanel = lazy(() => loadCasebook().then((m) => ({ default: m.JournalPanel })));
const PeoplePanel = lazy(() => loadCasebook().then((m) => ({ default: m.PeoplePanel })));
const PuzzleNotebookPanel = lazy(() => loadCasebook().then((m) => ({ default: m.PuzzleNotebookPanel })));
const SeasonsPanel = lazy(() => loadCasebook().then((m) => ({ default: m.SeasonsPanel })));
const SideMissionsPanel = lazy(() => loadCasebook().then((m) => ({ default: m.SideMissionsPanel })));
const TimelinePanel = lazy(() => loadCasebook().then((m) => ({ default: m.TimelinePanel })));

const loadOverlays = () => import('./components/overlays/Overlays');
const LandingSettingsModal = lazy(() => loadOverlays().then((m) => ({ default: m.LandingSettingsModal })));
const PauseOverlay = lazy(() => loadOverlays().then((m) => ({ default: m.PauseOverlay })));
const RescueAssistTray = lazy(() => loadOverlays().then((m) => ({ default: m.RescueAssistTray })));
const ReturnRecapModal = lazy(() => loadOverlays().then((m) => ({ default: m.ReturnRecapModal })));
const SignalOsDesktop = lazy(() =>
  import('./components/signalos/SignalOsDesktop').then((m) => ({ default: m.SignalOsDesktop }))
);
const TemporalDreamOverlay = lazy(() =>
  import('./components/psychological/TemporalDreamOverlay').then((m) => ({
    default: m.TemporalDreamOverlay,
  }))
);
const AtmosphereDebugPanel = lazy(() =>
  import('./components/psychological/AtmosphereDebugPanel').then((m) => ({
    default: m.AtmosphereDebugPanel,
  }))
);
const DeveloperMediaStudioModal = lazy(() =>
  import('./components/modals/DeveloperMediaStudioModal').then((m) => ({
    default: m.DeveloperMediaStudioModal,
  }))
);
const SignalRunTeaserModal = lazy(() =>
  import('./components/arcade/SignalRunTeaserModal').then((m) => ({
    default: m.SignalRunTeaserModal,
  }))
);
const OrbitBreakModeModal = lazy(() =>
  import('./components/arcade/OrbitBreakModeModal').then((m) => ({
    default: m.OrbitBreakModeModal,
  }))
);

const loadDetectiveTools = () => import('./components/overlays/DetectiveTools');
const GlobalSearchModal = lazy(() => loadDetectiveTools().then((m) => ({ default: m.GlobalSearchModal })));
const ScratchpadDrawer = lazy(() => loadDetectiveTools().then((m) => ({ default: m.ScratchpadDrawer })));
const ShortcutHelpModal = lazy(() => loadDetectiveTools().then((m) => ({ default: m.ShortcutHelpModal })));
const OwnerTelemetryModal = lazy(() =>
  import('./components/modals/OwnerTelemetryModal').then((m) => ({ default: m.OwnerTelemetryModal }))
);
const GlobalRelayMapModal = lazy(() =>
  import('./components/modals/GlobalRelayMapModal').then((m) => ({ default: m.GlobalRelayMapModal }))
);

function PanelLoader({
  label = 'TUNING SIGNAL...',
  variant = 'signal',
}: {
  label?: string;
  variant?: SignalLoaderVariant;
}) {
  return <SignalLoader label={label} variant={variant} />;
}

export default function App() {
  const [settings, setSettings] = useState<AccessibilitySettings>(() => loadSettings());
  const [state, setState] = useState<GameState>(() => loadSavedState() ?? createInitialGameState());
  const [slots, setSlots] = useState<(SaveSlot | null)[]>(() => loadSaveSlots());
  const [recoverySnapshots, setRecoverySnapshots] = useState<RecoverySnapshot[]>([]);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);

  const [screen, setScreen] = useState<ScreenId>('landing');
  const [panel, setPanel] = useState<PanelId>('storyPanel');
  const [caseFileTab, setCaseFileTab] = useState<CaseFileTab>('board');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [landingSettingsOpen, setLandingSettingsOpen] = useState(false);
  const [ownerConsoleOpen, setOwnerConsoleOpen] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('owner') === '1'
  );
  const [incomingShareContext, setIncomingShareContext] = useState<IncomingShareContext | null>(() => {
    const attr = getInitialAttributionContext();
    if (!attr.sharedEpisodeId) return null;
    const matched = EPISODES.find((e) => e.id === attr.sharedEpisodeId);
    if (!matched) return null;
    return {
      episode: matched,
      refSource: attr.refSource || 'share',
    };
  });
  const [globalMapOpen, setGlobalMapOpen] = useState(false);
  const [recapOpen, setRecapOpen] = useState(false);
  const [signalOsLaunchApp, setSignalOsLaunchApp] = useState<SignalOsAppId | null>(null);
  const [activeDreamSeq, setActiveDreamSeq] = useState<{
    seq: PsychSequenceDef;
    previewOnly: boolean;
  } | null>(null);
  const [psychDebugOpen, setPsychDebugOpen] = useState(false);
  const [mediaStudioOpen, setMediaStudioOpen] = useState(false);
  const [signalRunTeaserOpen, setSignalRunTeaserOpen] = useState(false);
  const [breakModeOpen, setBreakModeOpen] = useState(false);
  const [breakModeInitialTrio, setBreakModeInitialTrio] = useState<string | null>(null);
  const [breakModeInitialGames, setBreakModeInitialGames] = useState<ArcadeGameId[] | null>(null);
  const [arcadeInitialGame, setArcadeInitialGame] = useState<ArcadeGameId | null>(null);
  const [psychPreviewEvent, setPsychPreviewEvent] = useState<
    | { kind: 'anomaly'; anomaly: EnvironmentalAnomalyDef }
    | { kind: 'echo'; echo: TemporalEchoDef }
    | { kind: 'silence' }
    | null
  >(null);
  const [activeMemoryShift, setActiveMemoryShift] = useState<LocationMemoryShiftDef | null>(null);
  const sceneDwellRef = useRef<{
    sec: number;
    archetype: LocationArchetype;
    activePuzzle: boolean;
    evidenceInspection: boolean;
    mandatoryDialogueChoice: boolean;
  }>({
    sec: 0,
    archetype: 'residential',
    activePuzzle: false,
    evidenceInspection: false,
    mandatoryDialogueChoice: false,
  });
  const [sceneDwellInfo, setSceneDwellInfo] = useState(sceneDwellRef.current);
  const lastVisitedEpKeyRef = useRef<string | null>(null);
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [assistOpen, setAssistOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scratchpadOpen, setScratchpadOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [cassetteOpen, setCassetteOpen] = useState(false);
  const [radioOpen, setRadioOpen] = useState(false);
  const [bgTape, setBgTape] = useState<CassettePlaybackInfo | null>(null);
  const [puzzleFocus, setPuzzleFocus] = useState(false);
  const [pulseActive, setPulseActive] = useState(false);
  const [interludeSeason, setInterludeSeason] = useState<1 | 2>(1);
  const [chapterReturnTo, setChapterReturnTo] = useState<'landing' | 'game'>('landing');
  const [bootText, setBootText] = useState<string | null>(null);
  const [activeTransition, setActiveTransition] = useState<ActiveTransitionState | null>(null);
  const [assistRequest, setAssistRequest] = useState<PuzzleAssistRequest | null>(null);
  const [scrollToPuzzleSignal, setScrollToPuzzleSignal] = useState(0);
  const [toast, setToast] = useState<{ type: string; title: string; body: string } | null>(null);
  const [achievementQueue, setAchievementQueue] = useState<string[]>([]);
  const [achievementToastPaused, setAchievementToastPaused] = useState(false);
  const [caption, setCaption] = useState<string | null>(null);
  const [unlockBanner, setUnlockBanner] = useState<{ title: string; text: string; action: () => void } | null>(null);
  const [unlockBannerVisible, setUnlockBannerVisible] = useState(false);
  const [unlockBannerPaused, setUnlockBannerPaused] = useState(false);
  const unlockCloseTimerRef = useRef<number | null>(null);
  const [mapFocus, setMapFocus] = useState<MapFocusTarget | null>(null);
  const [highlightedHotspotId, setHighlightedHotspotId] = useState<string | null>(null);
  const [storyTabRequest, setStoryTabRequest] = useState<{
    tab: 'scene' | 'talk' | 'puzzle' | 'decide';
    seq: number;
  } | null>(null);

  const bootTimerRef = useRef<number | null>(null);
  const bootAfterRef = useRef<(() => void) | null>(null);
  const transTimerRef = useRef<number | null>(null);
  const transMidTimerRef = useRef<number | null>(null);
  const transAfterRef = useRef<(() => void) | null>(null);
  const transSeqRef = useRef(0);
  const pulseTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const navSeqRef = useRef(0);
  const pendingSnapshotReasonRef = useRef<RecoverySnapshot['reason'] | null>(null);
  const memoryShiftTimerRef = useRef<number | null>(null);
  const prevAchievementsRef = useRef<Set<string>>(new Set(state.unlockedAchievements));
  const suppressBadgeFanfareRef = useRef<boolean>(false);
  const lastSoundedBadgeIdRef = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    return () => {
      if (bootTimerRef.current !== null) window.clearTimeout(bootTimerRef.current);
      if (transTimerRef.current !== null) window.clearTimeout(transTimerRef.current);
      if (transMidTimerRef.current !== null) window.clearTimeout(transMidTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
      if (memoryShiftTimerRef.current !== null) window.clearTimeout(memoryShiftTimerRef.current);
      if (unlockCloseTimerRef.current !== null) window.clearTimeout(unlockCloseTimerRef.current);
    };
  }, []);

  const showToast = useCallback((type: string, title: string, body: string) => {
    setToast({ type, title, body });
  }, []);

  const dismissUnlockBanner = useCallback(() => {
    setUnlockBannerVisible(false);
    if (unlockCloseTimerRef.current !== null) window.clearTimeout(unlockCloseTimerRef.current);
    unlockCloseTimerRef.current = window.setTimeout(() => {
      setUnlockBanner(null);
      unlockCloseTimerRef.current = null;
    }, 240);
  }, []);

  const modalBlocked =
    pauseOpen ||
    terminalOpen ||
    assistOpen ||
    searchOpen ||
    scratchpadOpen ||
    shortcutsOpen ||
    recapOpen ||
    landingSettingsOpen ||
    ownerConsoleOpen ||
    globalMapOpen ||
    psychDebugOpen ||
    mediaStudioOpen ||
    signalRunTeaserOpen ||
    breakModeOpen ||
    puzzleFocus ||
    mobileMoreOpen ||
    Boolean(activeDreamSeq);

  useEffect(() => {
    if (!unlockBanner || modalBlocked || achievementQueue.length > 0) {
      setUnlockBannerVisible(false);
      return;
    }
    if (unlockCloseTimerRef.current !== null) {
      window.clearTimeout(unlockCloseTimerRef.current);
      unlockCloseTimerRef.current = null;
    }
    const enterRaf = window.requestAnimationFrame(() => setUnlockBannerVisible(true));
    if (unlockBannerPaused) {
      return () => window.cancelAnimationFrame(enterRaf);
    }
    const t = window.setTimeout(() => {
      dismissUnlockBanner();
    }, 5200);
    return () => {
      window.cancelAnimationFrame(enterRaf);
      window.clearTimeout(t);
    };
  }, [unlockBanner, unlockBannerPaused, modalBlocked, achievementQueue.length, dismissUnlockBanner]);

  useEffect(() => {
    if (!toast || modalBlocked || achievementQueue.length > 0 || Boolean(unlockBanner)) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast, modalBlocked, achievementQueue.length, unlockBanner]);

  // Evaluate retroactive & multi-step achievements continuously
  useEffect(() => {
    const evaluated = evaluateSatisfiedAchievements(state);
    if (evaluated.length > state.unlockedAchievements.length) {
      setState((prev) => {
        const merged = evaluateSatisfiedAchievements(prev);
        if (merged.length <= prev.unlockedAchievements.length) return prev;
        return { ...prev, unlockedAchievements: merged };
      });
    }
  }, [state]);

  // Enqueue celebratory badge toast for newly unlocked achievements
  useEffect(() => {
    const prevSet = prevAchievementsRef.current;
    const nextIds = state.unlockedAchievements;
    const suppressed = suppressBadgeFanfareRef.current || screen === 'landing' || !state.started;

    const newlyUnlocked = nextIds.filter((id) => !prevSet.has(id));
    prevAchievementsRef.current = new Set(nextIds);
    suppressBadgeFanfareRef.current = false;

    if (!suppressed && newlyUnlocked.length > 0) {
      setAchievementQueue((q) => {
        const merged = [...q];
        for (const id of newlyUnlocked) {
          if (!merged.includes(id)) merged.push(id);
        }
        return merged;
      });
    }
  }, [state.unlockedAchievements, state.started, screen]);

  const activeAchievementDef = useMemo(
    () => (achievementQueue.length > 0 ? ACHIEVEMENTS.find((a) => a.id === achievementQueue[0]) ?? null : null),
    [achievementQueue]
  );

  useEffect(() => {
    if (!activeAchievementDef || modalBlocked) {
      if (!activeAchievementDef) lastSoundedBadgeIdRef.current = null;
      return;
    }
    if (lastSoundedBadgeIdRef.current !== activeAchievementDef.id) {
      lastSoundedBadgeIdRef.current = activeAchievementDef.id;
      soundEngine.playAchievementUnlock(
        activeAchievementDef.tier,
        `Commendation unlocked: ${activeAchievementDef.title}`
      );
    }
    if (achievementToastPaused) return;
    const t = window.setTimeout(() => {
      setAchievementQueue((q) => q.slice(1));
    }, 4600);
    return () => window.clearTimeout(t);
  }, [activeAchievementDef, modalBlocked, achievementToastPaused]);

  useEffect(() => {
    soundEngine.setCaptionListener((txt) => {
      setCaption(txt);
    });
    return () => soundEngine.setCaptionListener(null);
  }, []);

  useEffect(() => {
    if (!caption) return;
    const t = window.setTimeout(() => setCaption(null), 2600);
    return () => window.clearTimeout(t);
  }, [caption]);

  // Apply accessibility settings to DOM & sound engine
  useEffect(() => {
    applySettingsToDocument(settings);
    persistSettings(settings);
    soundEngine.syncSettings(settings);
    setTelemetryShareGeo(settings.broadcastLocation ?? true);
  }, [settings]);

  // Hydrate durable IndexedDB mirror on mount (auto-recover if localStorage was wiped)
  useEffect(() => {
    let active = true;
    void requestPersistentStorage().then((res) => {
      if (active) setStoragePersisted(res);
    });
    void listRecoverySnapshots().then((snaps) => {
      if (active) setRecoverySnapshots(snaps);
    });
    if (!loadSavedState()) {
      void loadVaultBackup().then((backup) => {
        if (!active) return;
        if (backup.slots && backup.slots.some(Boolean)) {
          const sanitized = [0, 1, 2].map((i) => {
            const s = backup.slots?.[i];
            return s && s.state ? { ...s, state: normalizeGameState(s.state, true) } : null;
          });
          setSlots(sanitized);
          persistSaveSlots(sanitized);
        }
        if (backup.state && backup.state.started) {
          const restored = normalizeGameState(backup.state, true);
          suppressBadgeFanfareRef.current = true;
          setState(restored);
          persistState(restored);
          const restoredEp = EPISODES[restored.currentEpisodeIndex] ?? EPISODES[0];
          showToast('RECOVERY', 'Offline vault restored', `${restoredEp.code} · ${restoredEp.title}`);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [showToast]);

  // Auto-persist active game state & flush any queued recovery snapshot purely after state commits
  useEffect(() => {
    if (state.started) {
      persistState(state);
      const pendingReason = pendingSnapshotReasonRef.current;
      if (pendingReason) {
        pendingSnapshotReasonRef.current = null;
        const epNow = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
        void recordRecoverySnapshot(
          state,
          pendingReason,
          epNow.code,
          epNow.title,
          computeCaseResolution(state)
        ).then((snaps) => {
          if (snaps.length > 0) setRecoverySnapshots(snaps);
        });
      }
    }
  }, [state]);

  const updateSettings = useCallback((patch: Partial<AccessibilitySettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const finishTemporalBoot = useCallback(() => {
    if (bootTimerRef.current !== null) {
      window.clearTimeout(bootTimerRef.current);
      bootTimerRef.current = null;
    }
    const next = bootAfterRef.current;
    bootAfterRef.current = null;
    setBootText(null);
    next?.();
  }, []);

  const runTemporalBoot = useCallback(
    (lines: string, after: () => void) => {
      if (bootTimerRef.current !== null) {
        window.clearTimeout(bootTimerRef.current);
        bootTimerRef.current = null;
      }
      if (settings.reducedMotion) {
        bootAfterRef.current = null;
        setBootText(null);
        after();
        return;
      }
      soundEngine.playTemporalShift();
      bootAfterRef.current = after;
      setBootText(lines);
      bootTimerRef.current = window.setTimeout(() => {
        finishTemporalBoot();
      }, 1250);
    },
    [settings.reducedMotion, finishTemporalBoot]
  );

  const finishTransition = useCallback(() => {
    if (transTimerRef.current !== null) {
      window.clearTimeout(transTimerRef.current);
      transTimerRef.current = null;
    }
    if (transMidTimerRef.current !== null) {
      window.clearTimeout(transMidTimerRef.current);
      transMidTimerRef.current = null;
    }
    const pending = transAfterRef.current;
    transAfterRef.current = null;
    setActiveTransition(null);
    pending?.();
  }, []);

  const triggerTransition = useCallback(
    (
      opts: {
        kind: TransitionKind;
        title?: string;
        subtitle?: string;
        lines?: string;
        fromYear?: TimelineEraKey;
        toYear?: TimelineEraKey;
        locationLabel?: string;
        frequencyCode?: string;
        temporalVariant?: TemporalVariant;
      },
      after?: () => void
    ) => {
      // Safely cancel any overlapping transition on rapid navigation
      if (transTimerRef.current !== null) {
        window.clearTimeout(transTimerRef.current);
        transTimerRef.current = null;
      }
      if (transMidTimerRef.current !== null) {
        window.clearTimeout(transMidTimerRef.current);
        transMidTimerRef.current = null;
      }
      const prevPending = transAfterRef.current;
      transAfterRef.current = null;
      prevPending?.();

      const major =
        opts.kind === 'temporal' ||
        opts.kind === 'episode' ||
        opts.kind === 'season' ||
        opts.kind === 'revelation';

      if (settings.reducedMotion) {
        setActiveTransition(null);
        after?.();
        return;
      }

      const intensity = settings.transitionIntensity ?? 'normal';
      const speedMul = intensity === 'fast' ? 0.58 : intensity === 'cinematic' ? 1.28 : 1;
      const baseMs: Record<TransitionKind, number> = {
        room: 260,
        building: 380,
        forest: 420,
        document: 260,
        evidence: 320,
        dialogue: 280,
        terminal: 340,
        arcade: 380,
        episode: 1100,
        temporal: 1650,
        season: 1450,
        revelation: 1550,
      };
      const durationMs = Math.max(180, Math.round(baseMs[opts.kind] * speedMul));

      soundEngine.playTransitionSfx(opts.kind, opts.temporalVariant);

      transSeqRef.current += 1;
      setActiveTransition({
        id: transSeqRef.current,
        kind: opts.kind,
        durationMs,
        title: opts.title,
        subtitle: opts.subtitle,
        lines: opts.lines,
        fromYear: opts.fromYear,
        toYear: opts.toYear,
        locationLabel: opts.locationLabel,
        frequencyCode: opts.frequencyCode,
        temporalVariant: opts.temporalVariant,
        skippable: major,
        letterbox: major && (settings.letterboxing ?? true),
      });

      if (after) {
        if (major) {
          transAfterRef.current = after;
          transMidTimerRef.current = window.setTimeout(() => {
            transMidTimerRef.current = null;
            const fn = transAfterRef.current;
            transAfterRef.current = null;
            fn?.();
          }, Math.round(durationMs * 0.72));
        } else {
          // Execute fast navigation at peak opacity (~35%) so switching feels instant & crisp
          transAfterRef.current = after;
          transMidTimerRef.current = window.setTimeout(() => {
            transMidTimerRef.current = null;
            const fn = transAfterRef.current;
            transAfterRef.current = null;
            fn?.();
          }, Math.round(durationMs * 0.32));
        }
      }

      transTimerRef.current = window.setTimeout(() => {
        transTimerRef.current = null;
        const fn = transAfterRef.current;
        transAfterRef.current = null;
        setActiveTransition(null);
        fn?.();
      }, durationMs);
    },
    [settings.reducedMotion, settings.transitionIntensity, settings.letterboxing]
  );

  const openArcadeWithTransition = useCallback(() => {
    trackTelemetryEvent('arcade_played', {
      episodeId: 'arcade_floor',
      detail: 'orbit_arcade',
      cycle: state.cycleCount ?? 1,
    });
    triggerTransition(
      { kind: 'arcade', title: 'ORBIT ARCADE · POWERING CRT FLOOR' },
      () => setScreen('arcade')
    );
  }, [state.cycleCount, triggerTransition]);

  const launchShortcutHandledRef = useRef(false);
  useEffect(() => {
    if (launchShortcutHandledRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const launch = params.get('launch');
    if (!launch) return;
    launchShortcutHandledRef.current = true;
    const validGames = new Set<string>([
      'maze',
      'runner',
      'breakout',
      'pong',
      'snake',
      'fisher',
      'defender',
      'nullascii',
      'drive',
    ]);
    if (launch === 'runner') {
      setSignalRunTeaserOpen(true);
    } else if (launch === 'break') {
      const trioParam = params.get('trio');
      const gamesParam = params.get('games');
      if (gamesParam) {
        const parsed = gamesParam
          .split(',')
          .map((s) => s.trim())
          .filter((s): s is ArcadeGameId => validGames.has(s));
        if (parsed.length === 3) {
          setBreakModeInitialGames(parsed);
          setBreakModeInitialTrio(null);
        }
      } else if (trioParam) {
        setBreakModeInitialTrio(trioParam);
        setBreakModeInitialGames(null);
      }
      setBreakModeOpen(true);
    } else if (launch === 'arcade') {
      const gameParam = params.get('game');
      if (gameParam && validGames.has(gameParam)) {
        setArcadeInitialGame(gameParam as ArcadeGameId);
      }
      openArcadeWithTransition();
    }
    params.delete('launch');
    params.delete('trio');
    params.delete('games');
    params.delete('game');
    const rest = params.toString();
    const nextUrl = `${window.location.pathname}${rest ? `?${rest}` : ''}${window.location.hash}`;
    window.history.replaceState({}, '', nextUrl);
  }, [openArcadeWithTransition]);

  const openTerminalWithTransition = useCallback(() => {
    triggerTransition(
      { kind: 'terminal', title: 'SIGNAL_OS v1.9 // CONNECTING' },
      () => setTerminalOpen(true)
    );
  }, [triggerTransition]);

  const openPhotoLabFromField = useCallback(() => {
    setSignalOsLaunchApp('photo');
    openTerminalWithTransition();
  }, [openTerminalWithTransition]);

  const episode = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const route = useMemo(() => computeRoute(state), [state]);
  const casePct = useMemo(() => computeCaseResolution(state), [state]);

  // Keep layered procedural location & era soundscape synced smoothly
  useEffect(() => {
    const tension = Math.min(1, (state.stats.paradox * 0.65 + state.stats.fear * 0.35) / 100);
    if (screen === 'arcade') {
      soundEngine.setLocationEnvironment('arcade', 1986, 0.16);
    } else if (screen === 'game' && (panel === 'caseFilePanel' || panel === 'journalPanel')) {
      soundEngine.setLocationEnvironment('hq', episode.year, tension * 0.65);
    } else {
      const archetype = resolveEpisodeArchetype(episode.id, episode.locationId);
      soundEngine.setLocationEnvironment(archetype, episode.year, tension);
    }
  }, [screen, panel, episode.id, episode.locationId, episode.year, state.stats.paradox, state.stats.fear]);

  // Smoothly duck ambience while pause, landing settings, global map, or owner console modal is open
  useEffect(() => {
    soundEngine.setPausedDuck(pauseOpen || landingSettingsOpen || ownerConsoleOpen || globalMapOpen);
  }, [pauseOpen, landingSettingsOpen, ownerConsoleOpen, globalMapOpen]);

  // Anonymous first-party Express + Firestore telemetry lifecycle
  useEffect(() => {
    trackTelemetryEvent('session_start', {
      episodeId: episode.id,
      detail: screen,
      cycle: state.cycleCount ?? 1,
    });
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        trackTelemetryEvent('heartbeat', {
          episodeId: episode.id,
          detail: screen,
          cycle: state.cycleCount ?? 1,
        });
      }
    }, 45_000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    trackTelemetryEvent('screen_view', {
      episodeId: episode.id,
      detail: screen,
      cycle: state.cycleCount ?? 1,
    });
  }, [screen, episode.id, state.cycleCount]);

  useEffect(() => {
    if (screen === 'game') {
      trackTelemetryEvent('episode_start', {
        episodeId: episode.id,
        detail: episode.code,
        cycle: state.cycleCount ?? 1,
      });
    }
  }, [screen, episode.id, episode.code, state.cycleCount]);

  // Silence continuous radio/cassette loops if navigating out of the active game screen
  useEffect(() => {
    if (screen !== 'game') {
      soundEngine.setRadioMonitor(false);
      soundEngine.setCassetteHiss(false);
    }
  }, [screen]);

  // Keep browser document.title synced with active screen/episode for bookmarks & accessibility
  useEffect(() => {
    const base = 'DARK Series — Signal 1986';
    if (screen === 'landing') {
      document.title = base;
    } else if (screen === 'setup') {
      document.title = `New Cycle Setup · ${base}`;
    } else if (screen === 'chapterSelect') {
      document.title = `Timeline Flowchart · ${base}`;
    } else if (screen === 'gallery') {
      document.title = `Ending Gallery · ${base}`;
    } else if (screen === 'arcade') {
      document.title = `Orbit Arcade · ${base}`;
    } else if (screen === 'interlude') {
      document.title = `Season Interlude · ${base}`;
    } else if (screen === 'ending') {
      const end = ENDINGS.find((e) => e.id === (state.lastEndingId ?? '')) ?? ENDINGS[0];
      document.title = `${end.title} (${end.code}) · ${base}`;
    } else {
      document.title = `${episode.code} · ${episode.title} (${episode.year}) · ${base}`;
    }
  }, [screen, episode.code, episode.title, episode.year, state.lastEndingId]);

  const applyDelta = (stats: GameState['stats'], d?: StatDelta): GameState['stats'] => {
    if (!d) return stats;
    return {
      trust: clampStat(stats.trust + (d.trust ?? 0)),
      fear: clampStat(stats.fear + (d.fear ?? 0)),
      evidence: clampStat(stats.evidence + (d.evidence ?? 0)),
      paradox: clampStat(stats.paradox + (d.paradox ?? 0)),
    };
  };

  const addAchievement = (arr: string[], id: string): string[] =>
    arr.includes(id) ? arr : [...arr, id];

  const triggerPulse = useCallback(() => {
    if (pulseTimerRef.current !== null) {
      window.clearTimeout(pulseTimerRef.current);
    }
    soundEngine.playPulse();
    setPulseActive(true);
    pulseTimerRef.current = window.setTimeout(() => {
      pulseTimerRef.current = null;
      setPulseActive(false);
    }, 2600);
  }, []);

  const guidance = useMemo(
    () => computeActionableGuidance(state, episode),
    [state, episode]
  );

  const selectPanel = useCallback(
    (p: PanelId, tab?: CaseFileTab) => {
      soundEngine.playClick();
      const apply = () => {
        if (p === 'caseFilePanel') {
          setCaseFileTab(tab ?? (guidance.caseCount > 0 ? guidance.casePreferredTab : 'board'));
        }
        setPanel(p);
        setMoreOpen(false);
        setMobileMoreOpen(false);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      };
      if (p !== panel && (p === 'caseFilePanel' || p === 'journalPanel')) {
        triggerTransition({ kind: 'document' }, apply);
      } else {
        apply();
      }
    },
    [guidance.caseCount, guidance.casePreferredTab, panel, triggerTransition]
  );

  const handleOpenMapAt = useCallback((locationId: string, year: YearKey) => {
    soundEngine.playClick();
    navSeqRef.current += 1;
    setMapFocus({ locationId, year, seq: navSeqRef.current });
    setPanel('mapPanel');
    setMoreOpen(false);
    setMobileMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Keep canonical link, og:url, and share image URLs synced with the active deployment origin
  useEffect(() => {
    try {
      const origin = window.location.origin;
      const canonicalHref = `${origin}${window.location.pathname}`;
      let canonicalEl = document.querySelector('link[rel="canonical"]');
      if (!canonicalEl) {
        canonicalEl = document.createElement('link');
        canonicalEl.setAttribute('rel', 'canonical');
        document.head.appendChild(canonicalEl);
      }
      canonicalEl.setAttribute('href', canonicalHref);

      let ogUrlEl = document.querySelector('meta[property="og:url"]');
      if (!ogUrlEl) {
        ogUrlEl = document.createElement('meta');
        ogUrlEl.setAttribute('property', 'og:url');
        document.head.appendChild(ogUrlEl);
      }
      ogUrlEl.setAttribute('content', canonicalHref);

      const ogImgEl = document.querySelector('meta[property="og:image"]');
      if (ogImgEl) ogImgEl.setAttribute('content', `${origin}/og-card.png`);
      const twImgEl = document.querySelector('meta[name="twitter:image"]');
      if (twImgEl) twImgEl.setAttribute('content', `${origin}/og-card.png`);
    } catch {
      // Ignore DOM/sandbox URL issues
    }
  }, []);

  // Global keyboard shortcuts (Ctrl+K search, Ctrl+Shift+D debug, N notes, ? help, ` terminal, V pulse, C case file, M map, Esc pause/close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // Allow Ctrl+K / Cmd+K even when inside inputs while playing
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (screen === 'game') {
          e.preventDefault();
          setSearchOpen((o) => !o);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setOwnerConsoleOpen((o) => !o);
        return;
      }

      if (import.meta.env.DEV && (e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'd') {
        if (screen === 'game') {
          e.preventDefault();
          setPsychDebugOpen((o) => !o);
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setMediaStudioOpen((o) => !o);
        return;
      }

      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable)
      ) {
        if (e.key === 'Escape') {
          if (searchOpen) {
            e.preventDefault();
            setSearchOpen(false);
          } else if (scratchpadOpen) {
            e.preventDefault();
            setScratchpadOpen(false);
          } else if (terminalOpen) {
            e.preventDefault();
            setTerminalOpen(false);
          } else if (psychDebugOpen) {
            e.preventDefault();
            setPsychDebugOpen(false);
          } else {
            (e.target as HTMLElement).blur();
          }
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.defaultPrevented) return;
      if (e.key === '?' && (screen === 'game' || shortcutsOpen)) {
        e.preventDefault();
        setShortcutsOpen((o) => !o);
      } else if (e.key === '`' && screen === 'game') {
        e.preventDefault();
        setTerminalOpen((o) => !o);
      } else if (e.key === 'Escape') {
        if (searchOpen) setSearchOpen(false);
        else if (scratchpadOpen) setScratchpadOpen(false);
        else if (shortcutsOpen) setShortcutsOpen(false);
        else if (psychDebugOpen) setPsychDebugOpen(false);
        else if (mediaStudioOpen) setMediaStudioOpen(false);
        else if (signalRunTeaserOpen) setSignalRunTeaserOpen(false);
        else if (breakModeOpen) setBreakModeOpen(false);
        else if (puzzleFocus) setPuzzleFocus(false);
        else if (terminalOpen) setTerminalOpen(false);
        else if (assistOpen) setAssistOpen(false);
        else if (mobileMoreOpen) setMobileMoreOpen(false);
        else if (moreOpen) setMoreOpen(false);
        else if (statusOpen) setStatusOpen(false);
        else if (ownerConsoleOpen) setOwnerConsoleOpen(false);
        else if (globalMapOpen) setGlobalMapOpen(false);
        else if (landingSettingsOpen) setLandingSettingsOpen(false);
        else if (recapOpen) setRecapOpen(false);
        else if (radioOpen) setRadioOpen(false);
        else if (cassetteOpen) setCassetteOpen(false);
        else if (screen === 'game') setPauseOpen((o) => !o);
      } else if (screen === 'game' && !modalBlocked) {
        if ((e.key === 'v' || e.key === 'V') && panel === 'storyPanel') {
          triggerPulse();
        } else if ((e.key === 'r' || e.key === 'R') && panel === 'storyPanel') {
          e.preventDefault();
          soundEngine.playClick();
          const next = !radioOpen;
          setRadioOpen(next);
          if (next && (settings.layoutMode ?? 'cinematic') !== 'feed') {
            setCassetteOpen(false);
          }
        } else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          setScratchpadOpen(true);
        } else if (e.key === 'c' || e.key === 'C' || e.key === 'j' || e.key === 'J') {
          e.preventDefault();
          selectPanel(panel === 'caseFilePanel' ? 'storyPanel' : 'caseFilePanel');
        } else if (e.key === 'm' || e.key === 'M') {
          e.preventDefault();
          selectPanel(panel === 'mapPanel' ? 'storyPanel' : 'mapPanel');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    screen,
    panel,
    modalBlocked,
    searchOpen,
    scratchpadOpen,
    shortcutsOpen,
    psychDebugOpen,
    mediaStudioOpen,
    signalRunTeaserOpen,
    breakModeOpen,
    terminalOpen,
    assistOpen,
    moreOpen,
    mobileMoreOpen,
    statusOpen,
    landingSettingsOpen,
    ownerConsoleOpen,
    globalMapOpen,
    recapOpen,
    radioOpen,
    cassetteOpen,
    settings.layoutMode,
    puzzleFocus,
    triggerPulse,
    selectPanel,
  ]);

  /* ---------------- GAMEPLAY HANDLERS ---------------- */
  const handleStartNewGame = (
    playerName: string,
    difficulty?: PuzzleDifficulty,
    perks?: SecondCycleCarryoverOptions
  ) => {
    const activeDiff = difficulty ?? settings.puzzleDifficulty;
    if (difficulty && difficulty !== settings.puzzleDifficulty) {
      updateSettings({ puzzleDifficulty: difficulty });
    }
    const fresh = buildNewCycleState(state, playerName, perks);
    setState(fresh);
    persistState(fresh);
    setPanel('storyPanel');
    setCassetteOpen(false);
    setRadioOpen(false);
    setBgTape(null);
    soundEngine.setCassetteHiss(false);
    soundEngine.setRadioMonitor(false);
    setPuzzleFocus(false);
    const diffMeta = DIFFICULTY_META[activeDiff];
    const cycleNum = fresh.cycleCount ?? 1;
    const cycleBanner = cycleNum > 1 ? `CYCLE ${cycleNum} · SECOND CYCLE ACTIVE\n` : '';
    runTemporalBoot(
      `SIGNAL_OS // CARRIER LOCK 86.6 FM\n${cycleBanner}TARGET: BLACKWOOD · NOV 06, 1986 · 23:41\nINVESTIGATOR: ${playerName.toUpperCase()}\nPROTOCOL: ${diffMeta.label.toUpperCase()} (${diffMeta.code})\n\n> EVERY SIGNAL HAS ALREADY HAPPENED.`,
      () => setScreen('game')
    );
  };

  const handleInstantPlay = () => {
    const fallbackName = state.playerName?.trim() || 'Alex';
    const activeDiff = settings.puzzleDifficulty || 'standard';
    trackFunnelStep(
      'instant_play',
      incomingShareContext?.episode.id ?? 's1e1',
      incomingShareContext ? `ep_${incomingShareContext.episode.id}` : 'direct',
      state.cycleCount ?? 1
    );
    handleStartNewGame(fallbackName, activeDiff);
  };

  const handleInspectHotspot = (hs: Hotspot) => {
    trackFunnelStep('first_hotspot', episode.id, hs.id, state.cycleCount ?? 1);
    const alreadyInspected = (state.inspectedHotspots[episode.id] ?? []).includes(hs.id);
    soundEngine.playDiscovery(hs.soundCue ?? `Evidence logged: ${hs.title}`);
    if (alreadyInspected) return;
    if (hs.evidenceId) {
      triggerTransition({ kind: 'evidence' });
    }

    const willUnlockArcade = !!hs.unlocksArcade && !state.arcadeUnlocked;
    const willBeFirstEvidence = !!hs.evidenceId && state.discoveredEvidence.length === 0;

    setState((prev) => {
      const epId = episode.id;
      const list = prev.inspectedHotspots[epId] ?? [];
      if (list.includes(hs.id)) return prev;

      const discoveredEvidence =
        hs.evidenceId && !prev.discoveredEvidence.includes(hs.evidenceId)
          ? [...prev.discoveredEvidence, hs.evidenceId]
          : prev.discoveredEvidence;
      const inventory =
        hs.itemId && !prev.inventory.includes(hs.itemId)
          ? [...prev.inventory, hs.itemId]
          : prev.inventory;
      const unlockedTimeline =
        hs.timelineId && !prev.unlockedTimeline.includes(hs.timelineId)
          ? [...prev.unlockedTimeline, hs.timelineId]
          : prev.unlockedTimeline;

      const puzId = episode.puzzle.id;
      const prevPuz = prev.puzzleState[puzId] ?? {
        encountered: true,
        solved: false,
        skipped: false,
        attempts: [],
        assistTierUsed: 0,
        discoveredClues: [],
      };
      const discoveredClues =
        hs.puzzleClue && !prevPuz.discoveredClues.includes(hs.puzzleClue)
          ? [...prevPuz.discoveredClues, hs.puzzleClue]
          : prevPuz.discoveredClues;

      const arcadeUnlocked = prev.arcadeUnlocked || !!hs.unlocksArcade;
      const terminalUnlocked = prev.terminalUnlocked || !!hs.unlocksTerminal;

      const achievements =
        discoveredEvidence.length >= 1
          ? addAchievement(prev.unlockedAchievements, 'ach_first_clue')
          : prev.unlockedAchievements;

      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      return {
        ...prev,
        stats: applyDelta(prev.stats, hs.statDelta),
        inspectedHotspots: { ...prev.inspectedHotspots, [epId]: [...list, hs.id] },
        discoveredEvidence,
        inventory,
        unlockedTimeline,
        arcadeUnlocked,
        terminalUnlocked,
        onboardingStep: Math.max(prev.onboardingStep, 1),
        puzzleState: {
          ...prev.puzzleState,
          [puzId]: { ...prevPuz, encountered: true, discoveredClues },
        },
        discoveries: [
          {
            id: `${hs.id}_${Date.now()}`,
            episodeCode: episode.code,
            category: hs.category,
            title: hs.title,
            text: hs.description,
            timestamp: nowTime,
          },
          ...prev.discoveries,
        ],
        unlockedAchievements: achievements,
        lastSavedAt: nowTime,
      };
    });

    if (willUnlockArcade) {
      setUnlockBanner({
        title: 'ORBIT ARCADE UNLOCKED',
        text: 'You found Daniel’s brass token. Take a break across 8 playable cabinets anytime.',
        action: () => {
          setUnlockBanner(null);
          openArcadeWithTransition();
        },
      });
    } else if (willBeFirstEvidence) {
      setUnlockBanner({
        title: 'CASE FILE ACTIVE',
        text: 'Your first evidence card is pinned. Collect a second to draw red-thread deductions.',
        action: () => {
          setUnlockBanner(null);
          selectPanel('caseFilePanel');
        },
      });
    }
  };

  const handleItemHotspotReaction = (reactionId: string) => {
    const ix = ITEM_HOTSPOT_INTERACTIONS.find((r) => r.id === reactionId);
    if (!ix) return;
    if (state.itemInteractionsFound.includes(reactionId)) return;
    soundEngine.playDiscovery(`Field tool reading: ${ix.title}`);

    setState((prev) => {
      if (prev.itemInteractionsFound.includes(reactionId)) return prev;
      const puzId = episode.puzzle.id;
      const prevPuz = prev.puzzleState[puzId] ?? {
        encountered: true,
        solved: false,
        skipped: false,
        attempts: [],
        assistTierUsed: 0,
        discoveredClues: [],
      };
      const discoveredClues =
        ix.puzzleClue && !prevPuz.discoveredClues.includes(ix.puzzleClue)
          ? [...prevPuz.discoveredClues, ix.puzzleClue]
          : prevPuz.discoveredClues;
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      return {
        ...prev,
        stats: applyDelta(prev.stats, ix.statDelta),
        itemInteractionsFound: [...prev.itemInteractionsFound, reactionId],
        puzzleState: {
          ...prev.puzzleState,
          [puzId]: { ...prevPuz, encountered: true, discoveredClues },
        },
        discoveries: [
          {
            id: `${ix.id}_${Date.now()}`,
            episodeCode: episode.code,
            category: 'TOOL',
            title: ix.title,
            text: ix.text,
            timestamp: nowTime,
          },
          ...prev.discoveries,
        ],
        lastSavedAt: nowTime,
      };
    });
    showToast('FIELD TOOL', ix.title, ix.puzzleClue ?? 'Hidden reading logged in your Case File.');
  };

  const handleScanMapAnomaly = useCallback(
    (locationId: string, year: YearKey) => {
      const key = getMapAnomalyKey(locationId, year);
      const scan = MAP_ANOMALY_SCANS[key];
      const loc = MAP_LOCATIONS.find((l) => l.id === locationId);
      if (!scan || !loc) return;
      if ((state.scannedMapAnomalies ?? []).includes(key)) return;

      soundEngine.playDiscovery(`Anomaly scan logged: ${scan.heading}`);
      setState((prev) => {
        const existing = prev.scannedMapAnomalies ?? [];
        if (existing.includes(key)) return prev;
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          stats: applyDelta(prev.stats, { evidence: 2, paradox: 1 }),
          scannedMapAnomalies: [...existing, key],
          discoveries: [
            {
              id: `map_anom_${key}_${Date.now()}`,
              episodeCode: `${year}`,
              category: 'MAP SCAN',
              title: `${loc.variants[year].label} · ${scan.heading}`,
              text: `${scan.reading} (${scan.stamp})`,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast('ANOMALY LOGGED', scan.heading, `${scan.stamp} · +2 Evidence, +1 Paradox`);
    },
    [state.scannedMapAnomalies, showToast]
  );

  const handleInspectInventoryItem = useCallback(
    (itemId: string) => {
      const secret = ITEM_INSPECTIONS[itemId];
      const item = INVENTORY_ITEMS.find((i) => i.id === itemId);
      if (!secret || !item) return;
      if ((state.inspectedItems ?? []).includes(itemId)) return;

      soundEngine.playDiscovery(`Close-up logged: ${secret.reverseTitle}`);
      setState((prev) => {
        const existing = prev.inspectedItems ?? [];
        if (existing.includes(itemId)) return prev;
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          stats: applyDelta(prev.stats, { evidence: 2 }),
          inspectedItems: [...existing, itemId],
          discoveries: [
            {
              id: `item_rev_${itemId}_${Date.now()}`,
              episodeCode: episode.code,
              category: 'ITEM DETAIL',
              title: `${item.name} — ${secret.reverseTitle}`,
              text: `${secret.reverseText} (${secret.clueStamp})`,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast('ITEM EXAMINED', secret.reverseTitle, `${secret.clueStamp} · +2 Evidence`);
    },
    [state.inspectedItems, episode.code, showToast]
  );

  const handleSetPersonTag = useCallback((personId: string, tag: InvestigatorTag | null) => {
    setState((prev) => {
      const next = { ...(prev.personTags ?? {}) };
      if (tag === null) delete next[personId];
      else next[personId] = tag;
      return { ...prev, personTags: next };
    });
  }, []);

  const handleSaveExplorationPosition = useCallback(
    (episodeId: string, pos: ExplorationSavedPosition) => {
      setState((prev) => {
        const current = prev.exploration?.playerPositionByEpisode?.[episodeId];
        if (
          current &&
          current.roomId === pos.roomId &&
          Math.abs(current.x - pos.x) < 0.25 &&
          Math.abs(current.depth - pos.depth) < 0.02 &&
          current.facing === pos.facing
        ) {
          return prev;
        }
        return {
          ...prev,
          exploration: {
            ...(prev.exploration ?? {}),
            playerPositionByEpisode: {
              ...(prev.exploration?.playerPositionByEpisode ?? {}),
              [episodeId]: pos,
            },
            openingSeenByEpisode: prev.exploration?.openingSeenByEpisode ?? {},
          },
        };
      });
    },
    []
  );

  const handleMarkExplorationOpeningSeen = useCallback((episodeId: string) => {
    setState((prev) => {
      if (prev.exploration?.openingSeenByEpisode?.[episodeId]) return prev;
      return {
        ...prev,
        exploration: {
          ...(prev.exploration ?? {}),
          playerPositionByEpisode: prev.exploration?.playerPositionByEpisode ?? {},
          openingSeenByEpisode: {
            ...(prev.exploration?.openingSeenByEpisode ?? {}),
            [episodeId]: true,
          },
          propStatesByEpisode: prev.exploration?.propStatesByEpisode ?? {},
        },
      };
    });
  }, []);

  const handleSetExplorationPropState = useCallback(
    (episodeId: string, propKey: string, value: boolean) => {
      setState((prev) => {
        const currentMap = prev.exploration?.propStatesByEpisode?.[episodeId] ?? {};
        if (currentMap[propKey] === value) return prev;
        return {
          ...prev,
          exploration: {
            ...(prev.exploration ?? {}),
            playerPositionByEpisode: prev.exploration?.playerPositionByEpisode ?? {},
            openingSeenByEpisode: prev.exploration?.openingSeenByEpisode ?? {},
            propStatesByEpisode: {
              ...(prev.exploration?.propStatesByEpisode ?? {}),
              [episodeId]: {
                ...currentMap,
                [propKey]: value,
              },
            },
          },
        };
      });
    },
    []
  );

  const handleSaveFieldJournalNote = useCallback(
    (episodeId: string, note: string) => {
      const trimmed = note.slice(0, 420);
      setState((prev) => {
        const currentNote = prev.exploration?.fieldJournalByEpisode?.[episodeId] ?? '';
        if (currentNote === trimmed) return prev;
        const nextJournal = { ...(prev.exploration?.fieldJournalByEpisode ?? {}) };
        if (trimmed.trim().length === 0) {
          delete nextJournal[episodeId];
        } else {
          nextJournal[episodeId] = trimmed;
        }
        return {
          ...prev,
          exploration: {
            ...(prev.exploration ?? {}),
            playerPositionByEpisode: prev.exploration?.playerPositionByEpisode ?? {},
            openingSeenByEpisode: prev.exploration?.openingSeenByEpisode ?? {},
            fieldJournalByEpisode: nextJournal,
          },
        };
      });
    },
    []
  );

  const handleCaptureFieldPhoto = useCallback(
    (result: PhotoCaptureEvaluationResult) => {
      const { entry, isDuplicateTarget } = result;
      setState((prev) => {
        const os = getSignalOsState(prev);
        const nextPhotos = [entry, ...(os.fieldPhotos ?? [])].slice(0, MAX_FIELD_PHOTOS);
        const shouldGrantEvidence = Boolean(
          entry.isCanonicalTarget &&
            !isDuplicateTarget &&
            entry.linkedEvidenceId &&
            !prev.discoveredEvidence.includes(entry.linkedEvidenceId)
        );
        const shouldLogCanonical = Boolean(entry.isCanonicalTarget && !isDuplicateTarget);
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const nextDiscovered =
          shouldGrantEvidence && entry.linkedEvidenceId
            ? [...prev.discoveredEvidence, entry.linkedEvidenceId]
            : prev.discoveredEvidence;
        const nextDiscoveries = shouldLogCanonical
          ? [
              {
                id: `fph_disc_${entry.id}`,
                episodeCode: entry.episodeCode,
                category: entry.kind === 'temporal_anomaly' ? 'ANOMALY PHOTO' : 'FIELD PHOTO',
                title: entry.subjectTitle,
                text: `${entry.caption}${entry.annotation ? ` · Note: "${entry.annotation}"` : ''}`,
                timestamp: nowTime,
              },
              ...prev.discoveries,
            ]
          : prev.discoveries;
        return {
          ...prev,
          signalOs: {
            ...os,
            fieldPhotos: nextPhotos,
          },
          discoveredEvidence: nextDiscovered,
          discoveries: nextDiscoveries,
          stats: shouldGrantEvidence ? applyDelta(prev.stats, { evidence: 2 }) : prev.stats,
          lastSavedAt: nowTime,
        };
      });
      if (entry.isCanonicalTarget && !isDuplicateTarget) {
        showToast(
          entry.kind === 'temporal_anomaly' ? 'ANOMALY PHOTO' : 'FIELD PHOTO',
          entry.subjectTitle,
          'Indexed in SignalOS Photo Lab Contact Sheet.'
        );
      } else {
        showToast('SLR EXPOSURE', entry.subjectTitle, 'Saved in SignalOS Photo Lab.');
      }
    },
    [showToast]
  );

  const handleSetEvidenceTag = useCallback((evidenceId: string, tag: InvestigatorTag | null) => {
    setState((prev) => {
      const next = { ...(prev.evidenceTags ?? {}) };
      if (tag === null) delete next[evidenceId];
      else next[evidenceId] = tag;
      return { ...prev, evidenceTags: next };
    });
  }, []);

  const handleDeredactDoc = useCallback(
    (docId: string) => {
      const clip = TOWN_RECORD_CLIPPINGS.find((c) => c.id === docId);
      if (!clip) return;
      if ((state.deredactedDocs ?? []).includes(docId)) return;

      soundEngine.playDiscovery(`De-redacted: ${clip.headline}`);
      setState((prev) => {
        const existing = prev.deredactedDocs ?? [];
        if (existing.includes(docId)) return prev;
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          stats: applyDelta(prev.stats, { evidence: 2 }),
          deredactedDocs: [...existing, docId],
          discoveries: [
            {
              id: `deredact_${docId}_${Date.now()}`,
              episodeCode: episode.code,
              category: 'DE-REDACTED',
              title: `${clip.headline} (${clip.year})`,
              text: clip.redactedText,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast('LINE DE-REDACTED', clip.redactedStamp, '+2 Evidence logged to Archive');
    },
    [state.deredactedDocs, episode.code, showToast]
  );

  const handleUseItemInScene = useCallback(
    (itemId: string, target: InventoryUseTarget) => {
      const item = INVENTORY_ITEMS.find((i) => i.id === itemId);
      soundEngine.playClick();
      setPanel('storyPanel');
      setMoreOpen(false);
      setMobileMoreOpen(false);

      if (target.kind === 'hotspot') {
        if (target.roomId) {
          setState((prev) => ({
            ...prev,
            currentRoomByEpisode: { ...prev.currentRoomByEpisode, [episode.id]: target.roomId! },
          }));
        }
        navSeqRef.current += 1;
        setStoryTabRequest({ tab: 'scene', seq: navSeqRef.current });
        setHighlightedHotspotId(target.hotspotId);
        if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = window.setTimeout(() => {
          setHighlightedHotspotId(null);
          highlightTimerRef.current = null;
        }, 6000);
        showToast(
          'FIELD TOOL READY',
          item?.name ?? 'Item Ready',
          `Tap the highlighted hotspot or field tool bar to ${target.label.toLowerCase()}.`
        );
      } else if (target.kind === 'dialogue') {
        navSeqRef.current += 1;
        setStoryTabRequest({ tab: 'talk', seq: navSeqRef.current });
        showToast(
          'PRESENT IN TALK',
          item?.name ?? 'Item Ready',
          `Open the highlighted item option during ${episode.code}’s conversation.`
        );
      } else {
        navSeqRef.current += 1;
        setStoryTabRequest({ tab: 'scene', seq: navSeqRef.current });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [episode.code, episode.id, showToast]
  );

  const handleDialogueOption = (opt: DialogueOption) => {
    setState((prev) => {
      const epId = episode.id;
      const idx = prev.dialogueIndexByEpisode[epId] ?? 0;
      const node = episode.dialogue?.[idx];
      if (!node) return prev;
      const nextIdx = opt.nextIndex === undefined ? idx + 1 : opt.nextIndex;
      const finished = nextIdx < 0 || nextIdx >= (episode.dialogue?.length ?? 0);

      const ci = applyDialogueInteraction(prev, episode, node, opt);

      const consequences = opt.consequence
        ? [...prev.consequences, { episodeCode: episode.code, text: opt.consequence }]
        : prev.consequences;

      const unlockedAchievements = opt.isPresentEvidence
        ? addAchievement(prev.unlockedAchievements, 'ach_evidence_present')
        : prev.unlockedAchievements;

      return {
        ...prev,
        stats: applyDelta(prev.stats, opt.statDelta),
        relations: ci.relations,
        characterStates: ci.characterStates,
        relationshipLog: ci.relationshipLog,
        consequences,
        unlockedAchievements,
        dialogueIndexByEpisode: { ...prev.dialogueIndexByEpisode, [epId]: finished ? idx : nextIdx },
        dialogueDone: { ...prev.dialogueDone, [epId]: finished },
        dialogueTranscripts: {
          ...prev.dialogueTranscripts,
          [epId]: [
            ...(prev.dialogueTranscripts[epId] ?? []),
            { speaker: node.speaker, text: node.text, choiceLabel: opt.label, reply: opt.reply },
          ],
        },
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
    });
  };

  const handlePresentEvidence = (personId: string, targetId: string) => {
    const preview = evaluateAndApplyEvidencePresentation(state, episode, personId, targetId);

    if (!preview.alreadyPresented) {
      setState((prev) => {
        const res = evaluateAndApplyEvidencePresentation(prev, episode, personId, targetId);
        if (res.alreadyPresented) return prev;
        return {
          ...prev,
          relations: res.relations,
          characterStates: res.characterStates,
          discoveredContradictions: res.discoveredContradictions,
          relationshipLog: res.relationshipLog,
          unlockedAchievements: res.matched
            ? addAchievement(prev.unlockedAchievements, 'ach_evidence_present')
            : prev.unlockedAchievements,
          lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
      });
    }

    if (preview.unlockedContradiction) {
      soundEngine.playDiscovery('Witness contradiction recorded');
      showToast(
        'UPDATE',
        'Contradiction uncovered',
        preview.unlockedContradiction.contradictionTitle ?? 'Logged in Character Dossier.'
      );
    } else if (preview.anachronism && !preview.alreadyPresented) {
      showToast('UPDATE', 'Temporal anomaly', 'This witness noticed a date beyond their own year.');
    }

    return {
      reply: preview.reply,
      matched: preview.matched,
      alreadyPresented: preview.alreadyPresented,
      anachronism: preview.anachronism,
      contradictionTitle: preview.unlockedContradiction?.contradictionTitle,
    };
  };

  const handleAskOptionalConvo = (defId: string) => {
    const def = OPTIONAL_CONVERSATIONS.find((c) => c.id === defId);
    if (!def) return;
    setState((prev) => {
      const res = applyOptionalConversation(prev, episode, def);
      if (!res.applied) return prev;
      return {
        ...prev,
        relations: res.relations,
        characterStates: res.characterStates,
        promises: res.promises,
        relationshipLog: res.relationshipLog,
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
    });
    if (def.createsPromise) {
      showToast('UPDATE', 'Promise recorded', def.createsPromise.summary);
    }
  };

  const handleChallengeStatement = (statementId: string) => {
    const stmt = WITNESS_STATEMENTS.find((s) => s.id === statementId);
    if (!stmt) return;
    const isNew = !(state.discoveredContradictions ?? []).includes(statementId);
    setState((prev) => {
      const res = applyStatementChallenge(prev, episode, stmt);
      if (!res.applied) return prev;
      return {
        ...prev,
        relations: res.relations,
        characterStates: res.characterStates,
        discoveredContradictions: res.discoveredContradictions,
        relationshipLog: res.relationshipLog,
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
    });
    if (isNew) {
      soundEngine.playDiscovery('Statement discrepancy resolved');
      showToast(
        'UPDATE',
        'Discrepancy recorded',
        stmt.contradictionTitle ?? 'Updated in Character Dossier.'
      );
    }
  };

  const handleRemainSilent = (personId: string) => {
    setState((prev) => {
      const states = normalizeCharacterStates(prev.characterStates, prev.relations);
      const cur = states[personId];
      if (!cur) return prev;
      const key = `silent_${episode.id}`;
      if (cur.knownPlayerActions.includes(key)) return prev;
      states[personId] = {
        ...cur,
        knownPlayerActions: [...cur.knownPlayerActions, key],
        lastInteraction: {
          episodeCode: episode.code,
          year: episode.year,
          summary: 'Chose silence and waited them out.',
          approach: 'silent',
        },
      };
      return { ...prev, characterStates: states };
    });
  };

  const handleUpdatePersonHypothesis = (personId: string, text: string) => {
    setState((prev) => {
      const states = normalizeCharacterStates(prev.characterStates, prev.relations);
      const cur = states[personId];
      if (!cur) return prev;
      states[personId] = { ...cur, playerHypothesis: text.slice(0, 400) };
      return { ...prev, characterStates: states };
    });
  };

  const handlePuzzleAttempt = (label: string, isCorrect?: boolean) => {
    const paradoxHit =
      isCorrect === false ? DIFFICULTY_META[settings.puzzleDifficulty].paradoxPenalty : 0;
    setState((prev) => {
      const pid = episode.puzzle.id;
      const cur = prev.puzzleState[pid] ?? {
        encountered: true,
        solved: false,
        skipped: false,
        attempts: [],
        assistTierUsed: 0,
        discoveredClues: [],
      };
      return {
        ...prev,
        stats:
          paradoxHit > 0
            ? { ...prev.stats, paradox: clampStat(prev.stats.paradox + paradoxHit) }
            : prev.stats,
        puzzleState: {
          ...prev.puzzleState,
          [pid]: { ...cur, encountered: true, attempts: [...cur.attempts, label] },
        },
      };
    });
  };

  const handleReplayPuzzle = (episodeIndex: number, targetDifficulty?: PuzzleDifficulty) => {
    const targetEp = EPISODES[episodeIndex];
    if (!targetEp) return;
    if (targetDifficulty && targetDifficulty !== settings.puzzleDifficulty) {
      updateSettings({ puzzleDifficulty: targetDifficulty });
    }
    const pid = targetEp.puzzle.id;
    setState((prev) => {
      const cur = prev.puzzleState[pid] ?? {
        encountered: true,
        solved: false,
        skipped: false,
        attempts: [],
        assistTierUsed: 0,
        discoveredClues: [],
      };
      return {
        ...prev,
        currentEpisodeIndex: episodeIndex,
        puzzleState: {
          ...prev.puzzleState,
          [pid]: { ...cur, encountered: true, replayActive: true },
        },
      };
    });
    setPanel('storyPanel');
    setCassetteOpen(false);
    setScrollToPuzzleSignal((s) => s + 1);
    const label = targetDifficulty ? DIFFICULTY_META[targetDifficulty].label : DIFFICULTY_META[settings.puzzleDifficulty].label;
    showToast('LOCK REPLAY', targetEp.puzzle.title, `Re-running on ${label} protocol — story progress stays intact.`);
  };

  const handleCancelPuzzleReplay = () => {
    const pid = episode.puzzle.id;
    setState((prev) => {
      const cur = prev.puzzleState[pid];
      if (!cur || !cur.replayActive) return prev;
      return {
        ...prev,
        puzzleState: {
          ...prev.puzzleState,
          [pid]: { ...cur, replayActive: false },
        },
      };
    });
  };

  const handlePuzzleSolve = (skipped = false) => {
    setPuzzleFocus(false);
    const pid = episode.puzzle.id;
    const existingProg = state.puzzleState[pid];
    const isReplay = !!existingProg?.solved && !!existingProg?.replayActive;
    if (existingProg?.solved && !isReplay) return;

    const activeDiff = settings.puzzleDifficulty;
    const prevBestDiff = existingProg?.bestSolvedDifficulty ?? (existingProg?.skipped ? undefined : existingProg?.solvedDifficulty);
    const wasAlreadyArchivist = prevBestDiff === 'archivist';
    const isFirstArchivistUpgrade = !skipped && activeDiff === 'archivist' && !wasAlreadyArchivist;
    const bonusEvidence = isFirstArchivistUpgrade ? DIFFICULTY_META.archivist.bonusEvidence : 0;
    const priorAttempts = existingProg?.attempts ?? [];
    const willBeClean =
      !skipped &&
      (existingProg?.assistTierUsed ?? 0) === 0 &&
      priorAttempts.every((a) => a.includes('✓'));

    const willUnlockTerminal = !isReplay && !!episode.unlocksTerminal && !state.terminalUnlocked;

    setState((prev) => {
      const cur = prev.puzzleState[pid] ?? {
        encountered: true,
        solved: false,
        skipped: false,
        attempts: [],
        assistTierUsed: 0,
        discoveredClues: [],
      };
      const curIsReplay = cur.solved && !!cur.replayActive;
      if (cur.solved && !curIsReplay) return prev;

      const discoveredEvidence =
        episode.puzzle.rewardEvidenceId && !prev.discoveredEvidence.includes(episode.puzzle.rewardEvidenceId)
          ? [...prev.discoveredEvidence, episode.puzzle.rewardEvidenceId]
          : prev.discoveredEvidence;
      const inventory =
        episode.puzzle.rewardItemId && !prev.inventory.includes(episode.puzzle.rewardItemId)
          ? [...prev.inventory, episode.puzzle.rewardItemId]
          : prev.inventory;

      let achievements = prev.unlockedAchievements;
      if (pid === 'puz_radio' && !skipped) {
        achievements = addAchievement(achievements, 'ach_866_lock');
      }
      if (!skipped && activeDiff === 'archivist') {
        achievements = addAchievement(achievements, 'ach_archivist_lock');
      }
      if (!skipped && cur.assistTierUsed === 0 && cur.attempts.every((a) => a.includes('✓'))) {
        achievements = addAchievement(achievements, 'ach_clean_sweep');
      }

      const terminalUnlocked = prev.terminalUnlocked || !!episode.unlocksTerminal;
      const arcadeUnlocked = prev.arcadeUnlocked || !!episode.unlocksArcade;

      const baseReward = episode.puzzle.rewardStat ?? {};
      const curPrevBest = cur.bestSolvedDifficulty ?? (cur.skipped ? undefined : cur.solvedDifficulty);
      const nextBest = higherDifficulty(curPrevBest, skipped ? undefined : activeDiff);
      const grantArchivistBonus = !skipped && activeDiff === 'archivist' && curPrevBest !== 'archivist';

      let reward: StatDelta | undefined;
      if (curIsReplay) {
        // On replay, prevent farming base reward; grant only Archivist upgrade bonus or remainder of skipped evidence
        const skippedMakeup = cur.skipped && !skipped ? Math.ceil((baseReward.evidence ?? 0) / 2) : 0;
        const totalEv = skippedMakeup + (grantArchivistBonus ? DIFFICULTY_META.archivist.bonusEvidence : 0);
        reward = totalEv > 0 ? { evidence: totalEv } : undefined;
      } else {
        reward = skipped
          ? { evidence: Math.floor((baseReward.evidence ?? 0) / 2) }
          : grantArchivistBonus
          ? { ...baseReward, evidence: (baseReward.evidence ?? 0) + DIFFICULTY_META.archivist.bonusEvidence }
          : baseReward;
      }

      return {
        ...prev,
        stats: applyDelta(prev.stats, reward),
        discoveredEvidence,
        inventory,
        terminalUnlocked,
        arcadeUnlocked,
        onboardingStep: Math.max(prev.onboardingStep, 2),
        puzzleState: {
          ...prev.puzzleState,
          [pid]: {
            ...cur,
            encountered: true,
            solved: true,
            skipped: skipped ? (curIsReplay ? cur.skipped : true) : false,
            solvedDifficulty: skipped ? cur.solvedDifficulty : activeDiff,
            bestSolvedDifficulty: nextBest,
            replayActive: false,
          },
        },
        unlockedAchievements: achievements,
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
    });
    pendingSnapshotReasonRef.current = 'PUZZLE_SOLVED';
    trackTelemetryEvent('puzzle_solved', {
      episodeId: episode.id,
      detail: skipped ? `${pid}_skip` : pid,
      cycle: state.cycleCount ?? 1,
    });

    if (willUnlockTerminal) {
      setUnlockBanner({
        title: 'SIGNAL_OS TERMINAL ACTIVE',
        text: 'Press ` or open Terminal in the sidebar to scan local logs.',
        action: () => {
          setUnlockBanner(null);
          openTerminalWithTransition();
        },
      });
    }

    showToast(
      skipped ? 'ASSIST' : isReplay ? 'UPGRADED' : 'SOLVED',
      episode.puzzle.title,
      skipped
        ? isReplay
          ? 'Replay exited. Original lock record kept.'
          : 'Obstacle bypassed. Step 4 is now unlocked.'
        : bonusEvidence > 0
        ? `Archivist lock unsealed (+${bonusEvidence} bonus Evidence) · Intercept addendum decrypted.`
        : isReplay
        ? `Replay cleared on ${DIFFICULTY_META[activeDiff].label} protocol.`
        : 'Obstacle cleared & Seam Intercept unsealed. Step 4 is ready.'
    );
  };

  const handleMakeDecision = (choice: EpisodeChoice) => {
    if (state.episodeDecisions[episode.id]) return;
    soundEngine.playDiscovery('Decision recorded & autosaved');

    setState((prev) => {
      if (prev.episodeDecisions[episode.id]) return prev;
      const completedEpisodes = prev.completedEpisodes.includes(episode.id)
        ? prev.completedEpisodes
        : [...prev.completedEpisodes, episode.id];
      const ciDecision = applyDecisionToCharacters(prev, episode, choice);
      const routeScores = {
        ...prev.routeScores,
        [choice.routeLean]: (prev.routeScores[choice.routeLean] ?? 0) + 2,
      };
      let unlockedEndings = prev.unlockedEndings;
      let unlockedAchievements = prev.unlockedAchievements;
      if (choice.endingId) {
        if (!unlockedEndings.includes(choice.endingId)) {
          unlockedEndings = [...unlockedEndings, choice.endingId];
        }
        unlockedAchievements = addAchievement(unlockedAchievements, 'ach_ending');
        trackTelemetryEvent('ending_reached', {
          episodeId: episode.id,
          detail: choice.endingId,
          cycle: prev.cycleCount ?? 1,
        });
      }
      if (episode.id === 's1e5') {
        unlockedAchievements = addAchievement(unlockedAchievements, 'ach_season1');
      }
      if (episode.id === 's2e5') {
        unlockedAchievements = addAchievement(unlockedAchievements, 'ach_season2');
      }

      const visitedChoiceIds = prev.visitedChoiceIds.includes(choice.id)
        ? prev.visitedChoiceIds
        : [...prev.visitedChoiceIds, choice.id];

      const nextBase: GameState = {
        ...prev,
        stats: applyDelta(prev.stats, choice.statDelta),
        routeScores,
        relations: ciDecision.relations,
        characterStates: ciDecision.characterStates,
        promises: ciDecision.promises,
        relationshipLog: ciDecision.relationshipLog,
        missedOptionalConvos: ciDecision.missedOptionalConvos,
        completedEpisodes,
        episodeDecisions: { ...prev.episodeDecisions, [episode.id]: choice.id },
        visitedChoiceIds,
        pendingOutcomeEpisodeId: episode.id,
        consequences: [...prev.consequences, { episodeCode: episode.code, text: choice.consequenceRecord }],
        unlockedEndings,
        lastEndingId: choice.endingId ?? prev.lastEndingId,
        unlockedAchievements,
        onboardingStep: 4,
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      if (choice.endingId) {
        const finalRoute = computeRoute(nextBase).id;
        const finalCasePct = computeCaseResolution(nextBase);
        const archiveEntry = createCycleArchiveEntry(
          nextBase,
          choice.endingId,
          finalRoute,
          finalCasePct
        );
        nextBase.cycleHistory = appendCycleArchiveEntry(prev.cycleHistory, archiveEntry);
      }

      return nextBase;
    });
    pendingSnapshotReasonRef.current = 'DECISION_MADE';
  };

  const enterEpisode = useCallback((nextIdx: number, useCheckpoint = false) => {
    const nextEp = EPISODES[nextIdx];
    if (!nextEp) return;
    setState((prev) => {
      if (useCheckpoint && prev.checkpoints[nextIdx]) {
        const snap = prev.checkpoints[nextIdx].snapshot;
        return {
          ...snap,
          checkpoints: prev.checkpoints,
          arcade: prev.arcade,
          unlockedEndings: prev.unlockedEndings,
          unlockedAchievements: prev.unlockedAchievements,
          unlockedArcadeSecrets: prev.unlockedArcadeSecrets,
          visitedChoiceIds: prev.visitedChoiceIds,
          playerNotes: prev.playerNotes,
          pendingOutcomeEpisodeId: null,
        };
      }
      const unlockedLocations = Array.from(new Set([...prev.unlockedLocations, ...nextEp.unlocksLocations, nextEp.locationId]));
      const unlockedTimeline = Array.from(new Set([...prev.unlockedTimeline, ...nextEp.unlocksTimelineIds]));
      const unlockedPeople = Array.from(new Set([...prev.unlockedPeople, ...nextEp.unlocksPeopleIds]));
      const nextPuz = prev.puzzleState[nextEp.puzzle.id] ?? {
        encountered: true,
        solved: false,
        skipped: false,
        attempts: [],
        assistTierUsed: 0,
        discoveredClues: [],
      };
      const updated: GameState = {
        ...prev,
        currentEpisodeIndex: nextIdx,
        highestEpisodeIndex: Math.max(prev.highestEpisodeIndex, nextIdx),
        pendingOutcomeEpisodeId: null,
        unlockedLocations,
        unlockedTimeline,
        unlockedPeople,
        puzzleState: {
          ...prev.puzzleState,
          [nextEp.puzzle.id]: { ...nextPuz, encountered: true },
        },
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      if (!updated.checkpoints[nextIdx]) {
        updated.checkpoints = { ...updated.checkpoints, [nextIdx]: makeCheckpoint(updated, nextIdx) };
      }
      return updated;
    });
    pendingSnapshotReasonRef.current = 'EPISODE_ENTER';
    setPanel('storyPanel');
    setCassetteOpen(false);
    setPuzzleFocus(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleContinueNextEpisode = () => {
    if (episode.index === EPISODES.length - 1) {
      triggerTransition(
        {
          kind: 'revelation',
          title: 'Final Carrier Locked',
          subtitle: '86.6 FM · Compiling Timeline Outcome',
          toYear: episode.year,
          frequencyCode: '86.6 FM',
          lines: 'ALL FOUR ERAS ALIGNED\nRESOLVING BLACKWOOD RECORD...',
        },
        () => setScreen('ending')
      );
      return;
    }
    if (episode.episodeNum === 5 && (episode.season === 1 || episode.season === 2)) {
      setInterludeSeason(episode.season);
      triggerTransition(
        {
          kind: 'season',
          title: `Season 0${episode.season} Complete`,
          subtitle: SEASON_META[episode.season].title,
          toYear: episode.year,
          frequencyCode: episode.frequencyCode,
          lines: 'SEAM PRESSURE RISING\nPREPARING NEXT ARCHIVE FOLD...',
        },
        () => setScreen('interlude')
      );
      return;
    }
    const nextIdx = episode.index + 1;
    const nextEp = EPISODES[nextIdx];
    const yearChanged = nextEp.year !== episode.year;
    if (yearChanged) {
      const variant: TemporalVariant =
        state.stats.paradox >= 55
          ? 'anomaly'
          : state.stats.paradox >= 28 || nextEp.id === 's2e5'
          ? 'unstable'
          : 'stable';
      triggerTransition(
        {
          kind: 'temporal',
          fromYear: episode.year,
          toYear: nextEp.year,
          locationLabel: `${nextEp.code} · ${nextEp.locationLabel}`,
          frequencyCode: nextEp.frequencyCode,
          temporalVariant: variant,
        },
        () => enterEpisode(nextIdx)
      );
    } else {
      const nextArchetype = resolveEpisodeArchetype(nextEp.id, nextEp.locationId);
      triggerTransition(
        {
          kind: nextArchetype === 'forest' ? 'forest' : 'episode',
          title: nextEp.title,
          subtitle: `${nextEp.code} · ${nextEp.locationLabel}`,
          toYear: nextEp.year,
          frequencyCode: nextEp.frequencyCode,
        },
        () => enterEpisode(nextIdx)
      );
    }
  };

  /* ---------------- CASE FILE & SIDE MISSIONS ---------------- */
  const handleConnectEvidence = (linkId: string) => {
    const link = EVIDENCE_LINKS.find((l) => l.id === linkId);
    if (!link || state.discoveredLinks.includes(linkId)) return;
    setState((prev) => {
      if (prev.discoveredLinks.includes(linkId)) return prev;
      return {
        ...prev,
        discoveredLinks: [...prev.discoveredLinks, linkId],
        stats: applyDelta(prev.stats, { evidence: 6, paradox: link.paradoxDelta ?? 0 }),
        onboardingStep: Math.max(prev.onboardingStep, 3),
        unlockedAchievements: addAchievement(prev.unlockedAchievements, 'ach_first_link'),
      };
    });
    showToast('DEDUCTION', 'Evidence linked', link.conclusion);
  };

  const handlePinToggle = (evidenceId: string) => {
    setState((prev) => {
      const exists = prev.pinnedEvidence.includes(evidenceId);
      if (exists) {
        return { ...prev, pinnedEvidence: prev.pinnedEvidence.filter((x) => x !== evidenceId) };
      }
      const next = [...prev.pinnedEvidence, evidenceId].slice(-3);
      return { ...prev, pinnedEvidence: next };
    });
  };

  const handleConfirmTheory = (theoryId: string) => {
    const th = THEORIES.find((t) => t.id === theoryId);
    if (!th || state.confirmedTheories.includes(theoryId)) return;
    setState((prev) => {
      if (prev.confirmedTheories.includes(theoryId)) return prev;
      return {
        ...prev,
        confirmedTheories: [...prev.confirmedTheories, theoryId],
        stats: applyDelta(prev.stats, { evidence: 10 }),
        unlockedAchievements: addAchievement(prev.unlockedAchievements, 'ach_first_theory'),
      };
    });
    showToast('THEORY CONFIRMED', th.title, th.implication);
  };

  /* ---------------- IMMERSIVE SYSTEMS HANDLERS ---------------- */
  const handleLogRadioStation = useCallback(
    (station: RadioStationDef) => {
      soundEngine.playDiscovery(`Radio intercept: ${station.freq.toFixed(1)} FM`);
      setState((prev) => {
        const cur = prev.tunedFrequencies ?? [];
        if (cur.includes(station.id)) return prev;
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          tunedFrequencies: [...cur, station.id],
          stats: applyDelta(prev.stats, station.rewardStat),
          discoveries: [
            {
              id: `${station.id}_${Date.now()}`,
              episodeCode: episode.code,
              category: 'RADIO',
              title: `${station.freq.toFixed(1)} FM · ${station.title}`,
              text: station.transcript,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast(
        'DEAD-BAND INTERCEPT',
        `${station.freq.toFixed(1)} FM · ${station.title}`,
        station.terminalCmd
          ? `SignalOS command unlocked: "${station.terminalCmd}".`
          : station.subNote
      );
    },
    [episode.code, showToast]
  );

  const handleDiscoverReverseSecret = useCallback(
    (secret: CassetteReverseSecret) => {
      setState((prev) => {
        const cur = prev.reversedTapes ?? [];
        if (cur.includes(secret.tapeId)) return prev;
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          reversedTapes: [...cur, secret.tapeId],
          stats: applyDelta(prev.stats, secret.rewardStat),
          discoveries: [
            {
              id: `rev_${secret.tapeId}_${Date.now()}`,
              episodeCode: episode.code,
              category: 'SIGNAL',
              title: secret.label,
              text: secret.insightNote,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast(
        'B-SIDE DECODED',
        secret.label,
        secret.terminalCmd
          ? `SignalOS command revealed: "${secret.terminalCmd}".`
          : secret.insightNote
      );
    },
    [episode.code, showToast]
  );

  const handleClaimCausalEcho = useCallback(
    (echo: CausalEchoDef) => {
      setState((prev) => {
        const cur = prev.claimedCausalEchoes ?? [];
        if (cur.includes(echo.id)) return prev;
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          claimedCausalEchoes: [...cur, echo.id],
          stats: applyDelta(prev.stats, echo.rewardStat),
          discoveries: [
            {
              id: `${echo.id}_${Date.now()}`,
              episodeCode: episode.code,
              category: 'ECHO',
              title: echo.title,
              text: echo.description,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast('CAUSAL ECHO', echo.title, `${echo.fromYear} → ${echo.toYear} physical ripple recorded.`);
    },
    [episode.code, showToast]
  );

  const handleTapParadoxWhisper = useCallback(
    (episodeId: string) => {
      setState((prev) => {
        const cur = prev.paradoxWhispersUsed ?? [];
        if (cur.includes(episodeId)) return prev;
        return {
          ...prev,
          paradoxWhispersUsed: [...cur, episodeId],
          stats: applyDelta(prev.stats, { paradox: 2, trust: -1 }),
          lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
      });
      showToast('STATIC ECHO', 'Bleed-through tapped', 'A future clue slipped across (+2 Paradox, −1 Trust).');
    },
    [showToast]
  );

  const handleSelectFalseTrail = useCallback(
    (trailId: string | null) => {
      setState((prev) => ({
        ...prev,
        activeFalseTrailId: trailId,
        lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      }));
      if (trailId) {
        const ft = FALSE_TRAIL_HYPOTHESES.find((f) => f.id === trailId);
        if (ft) {
          showToast('HYPOTHESIS PINNED', ft.title.replace(/^Working Hypothesis:\s*/i, ''), 'Test it against hard evidence as you investigate.');
        }
      }
    },
    [showToast]
  );

  const handleReviseFalseTrail = useCallback(
    (trailId: string) => {
      const ft = FALSE_TRAIL_HYPOTHESES.find((f) => f.id === trailId);
      if (!ft) return;
      setState((prev) => {
        const cur = prev.revisedFalseTrails ?? [];
        if (cur.includes(trailId)) return prev;
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          activeFalseTrailId: prev.activeFalseTrailId === trailId ? null : prev.activeFalseTrailId,
          revisedFalseTrails: [...cur, trailId],
          stats: applyDelta(prev.stats, ft.rewardStat),
          discoveries: [
            {
              id: `rev_${ft.id}_${Date.now()}`,
              episodeCode: episode.code,
              category: 'DEDUCTION',
              title: `Revised: ${ft.title.replace(/^Working Hypothesis:\s*/i, '')}`,
              text: ft.debunkedText,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast('THEORY REVISED', ft.title.replace(/^Working Hypothesis:\s*/i, ''), 'False trail overturned — bonus insight gained.');
    },
    [episode.code, showToast]
  );

  const handleConfrontationResult = useCallback(
    (contradictionId: string, correct: boolean) => {
      const conf = CONTRADICTION_CONFRONTATIONS[contradictionId];
      if (!conf) return;
      if (!correct) {
        setState((prev) => ({
          ...prev,
          stats: applyDelta(prev.stats, { trust: -2 }),
          lastSavedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }));
        showToast('DEFLECTION', conf.speaker, 'Weak angle (−2 Trust). Present the concrete anomaly.');
        return;
      }
      setState((prev) => {
        const cur = prev.resolvedConfrontations ?? [];
        if (cur.includes(contradictionId)) return prev;
        const relations = {
          ...prev.relations,
          [conf.personId]: clampStat((prev.relations[conf.personId] ?? 50) + conf.relationBonus),
        };
        const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        return {
          ...prev,
          resolvedConfrontations: [...cur, contradictionId],
          stats: applyDelta(prev.stats, conf.rewardStat),
          relations,
          discoveries: [
            {
              id: `conf_${contradictionId}_${Date.now()}`,
              episodeCode: episode.code,
              category: 'TESTIMONY',
              title: `Admission: ${conf.speaker}`,
              text: conf.admissionNote,
              timestamp: nowTime,
            },
            ...prev.discoveries,
          ],
          lastSavedAt: nowTime,
        };
      });
      showToast('ADMISSION LOGGED', conf.speaker, conf.admissionNote);
    },
    [episode.code, showToast]
  );

  const handleAdvanceMission = (missionId: string, completed: boolean) => {
    const m = SIDE_MISSIONS.find((x) => x.id === missionId);
    if (!m) return;
    setState((prev) => {
      const nextStep = (prev.missionStepIndex[missionId] ?? 0) + 1;
      const completedMissions =
        completed && !prev.completedMissions.includes(missionId)
          ? [...prev.completedMissions, missionId]
          : prev.completedMissions;
      const discoveredEvidence =
        completed && m.rewardEvidenceId && !prev.discoveredEvidence.includes(m.rewardEvidenceId)
          ? [...prev.discoveredEvidence, m.rewardEvidenceId]
          : prev.discoveredEvidence;
      const achievements = completed
        ? addAchievement(prev.unlockedAchievements, 'ach_side_mission')
        : prev.unlockedAchievements;
      return {
        ...prev,
        missionStepIndex: { ...prev.missionStepIndex, [missionId]: nextStep },
        completedMissions,
        discoveredEvidence,
        stats: completed ? applyDelta(prev.stats, m.rewardStat) : prev.stats,
        unlockedAchievements: achievements,
      };
    });
    if (completed) showToast('SIDE MISSION', m.title, m.rewardSummary);
  };

  /* ---------------- SIGNAL_OS 2.0 DESKTOP & TERMINAL ---------------- */
  const handleUpdateSignalOs = useCallback((updater: (prev: SignalOsState) => SignalOsState) => {
    setState((p) => {
      const current = getSignalOsState(p);
      const next = updater(current);
      return next === current ? p : { ...p, signalOs: next };
    });
  }, []);

  const handleSignalOsLogDiscovery = useCallback(
    (title: string, text: string, category = 'SignalOS') => {
      setState((p) => {
        if (p.discoveries.some((d) => d.title === title)) return p;
        return {
          ...p,
          discoveries: [
            {
              id: `sos_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              episodeCode: episode.code,
              category,
              title,
              text,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            },
            ...p.discoveries,
          ],
        };
      });
    },
    [episode.code]
  );

  const handleSignalOsDiscoverEvidence = useCallback(
    (evidenceId: string, sourceLabel: string) => {
      const node = EVIDENCE_NODES.find((e) => e.id === evidenceId);
      if (!node) return;
      if (state.discoveredEvidence.includes(evidenceId)) return;
      soundEngine.playDiscovery(`Evidence logged: ${node.title}`);
      setState((p) => {
        if (p.discoveredEvidence.includes(evidenceId)) return p;
        const alreadyDisc = p.discoveries.some((d) => d.title === `Evidence: ${node.title}`);
        return {
          ...p,
          discoveredEvidence: [...p.discoveredEvidence, evidenceId],
          stats: applyDelta(p.stats, { evidence: 4 }),
          unlockedAchievements: addAchievement(p.unlockedAchievements, 'ach_first_clue'),
          discoveries: alreadyDisc
            ? p.discoveries
            : [
                {
                  id: `sos_ev_${evidenceId}`,
                  episodeCode: episode.code,
                  category: 'Evidence',
                  title: `Evidence: ${node.title}`,
                  text: `Verified via ${sourceLabel}. ${node.summary}`,
                  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                },
                ...p.discoveries,
              ],
        };
      });
      showToast('EVIDENCE SYNCED', node.title, `Logged to Case File via ${sourceLabel}.`);
    },
    [episode.code, showToast, state.discoveredEvidence]
  );

  const handleSignalOsUnlockTimeline = useCallback((timelineId: string) => {
    if (!TIMELINE_EVENTS.some((t) => t.id === timelineId)) return;
    setState((p) =>
      p.unlockedTimeline.includes(timelineId)
        ? p
        : { ...p, unlockedTimeline: [...p.unlockedTimeline, timelineId] }
    );
  }, []);

  const handleSignalOsAuthCode = useCallback(
    (rawCode: string): { ok: boolean; message: string } => {
      const check = validateFictionalAuthCode(rawCode);
      if (!check.ok || !check.grants) {
        soundEngine.playError('Clearance token not recognized');
        return {
          ok: false,
          message: `Token "${rawCode.trim() || '(empty)'}" rejected. Check station logs for valid fictional relay keys.`,
        };
      }
      const already = getSignalOsState(state).unlockedClearanceCodes.includes(check.normalized);
      if (!already) {
        setState((p) => {
          const cur = getSignalOsState(p);
          return {
            ...p,
            signalOs: {
              ...cur,
              unlockedClearanceCodes: cur.unlockedClearanceCodes.includes(check.normalized)
                ? cur.unlockedClearanceCodes
                : [...cur.unlockedClearanceCodes, check.normalized],
            },
          };
        });
        soundEngine.playDiscovery(`Clearance key accepted: ${check.label}`);
        showToast('CLEARANCE UPDATED', check.label ?? check.normalized, `Granted ${check.grants.toUpperCase()} access.`);
      }
      return {
        ok: true,
        message: already
          ? `Token ${check.normalized} is already active (${check.grants.toUpperCase()}).`
          : `Accepted: ${check.label}. Clearance elevated to ${check.grants.toUpperCase()}.`,
      };
    },
    [showToast, state]
  );

  const handleSignalOsReplyMessage = useCallback(
    (msg: SignalOsMessageDef, reply: SignalOsMessageReply) => {
      const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      soundEngine.playPulse();
      setState((p) => {
        const curOs = getSignalOsState(p);
        if (curOs.repliedMessages[msg.id]) return p;

        const nextOs: SignalOsState = {
          ...curOs,
          readMessageIds: curOs.readMessageIds.includes(msg.id)
            ? curOs.readMessageIds
            : [...curOs.readMessageIds, msg.id],
          repliedMessages: { ...curOs.repliedMessages, [msg.id]: reply.id },
          sentMessages: [
            {
              id: `sent_${msg.id}_${Date.now()}`,
              to: `${msg.fromLabel} <${msg.fromAddress}>`,
              subject: `Re: ${msg.subject}`,
              body: reply.replyBody,
              timestamp: `${episode.year} · ${nowLabel}`,
              year: episode.year,
            },
            ...curOs.sentMessages,
          ],
        };

        const charStates = normalizeCharacterStates(p.characterStates, p.relations);
        const existingChar = charStates[msg.fromId];
        let nextRelations = p.relations;
        let nextLog = p.relationshipLog ?? [];

        if (existingChar) {
          const d = reply.delta ?? {};
          const clampMetric = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
          const updatedTrust = clampMetric(existingChar.trust + (d.trust ?? 0));
          const updatedChar = {
            ...existingChar,
            trust: updatedTrust,
            suspicion: clampMetric(existingChar.suspicion + (d.suspicion ?? 0)),
            hostility: clampMetric(existingChar.hostility + (d.hostility ?? 0)),
            attachment: clampMetric(existingChar.attachment + (d.attachment ?? 0)),
            fear: clampMetric(existingChar.fear + (d.fear ?? 0)),
            cooperation: clampMetric(existingChar.cooperation + (d.cooperation ?? 0)),
            loyalty: clampMetric(existingChar.loyalty + (d.loyalty ?? 0)),
            emotion: reply.emotion ?? existingChar.emotion,
            memories: reply.memoryTag
              ? [
                  {
                    id: `mem_mail_${msg.id}`,
                    episodeCode: episode.code,
                    year: episode.year,
                    tag: reply.memoryTag,
                    summary: reply.memorySummary ?? `GhostMail reply: "${reply.label}"`,
                  },
                  ...existingChar.memories,
                ].slice(0, 24)
              : existingChar.memories,
          };
          charStates[msg.fromId] = updatedChar;
          nextRelations = { ...p.relations, [msg.fromId]: updatedTrust };
          if (reply.memorySummary || (d.trust ?? 0) !== 0 || (d.suspicion ?? 0) !== 0) {
            const logKind: 'ally' | 'warning' | 'disclosure' =
              (d.trust ?? 0) > 0
                ? 'ally'
                : (d.suspicion ?? 0) > 0 || (d.hostility ?? 0) > 0
                  ? 'warning'
                  : 'disclosure';
            nextLog = [
              {
                id: `rlog_mail_${msg.id}_${Date.now()}`,
                episodeCode: episode.code,
                year: episode.year,
                personId: msg.fromId,
                kind: logKind,
                text: `GhostMail (${msg.subject}): ${reply.memorySummary ?? reply.label}`,
              },
              ...nextLog,
            ].slice(0, 40);
          }
        }

        return {
          ...p,
          signalOs: nextOs,
          characterStates: charStates,
          relations: nextRelations,
          relationshipLog: nextLog,
        };
      });
      showToast('GHOSTMAIL SENT', `Re: ${msg.subject}`, `${msg.fromLabel} logged your response.`);
    },
    [episode.code, episode.year, showToast]
  );

  const handleTerminalCommand = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const curOs = getSignalOsState(state);
    const res = evaluateTerminalCommand({
      raw: trimmed,
      state,
      episode,
      routeId: route.id,
      puzzleDifficulty: settings.puzzleDifficulty,
      cwd: curOs.cwd,
    });
    if (res.action === 'clear') {
      setState((p) => {
        const osPrev = getSignalOsState(p);
        return {
          ...p,
          terminalHistory: [res.reply],
          signalOs: {
            ...osPrev,
            commandHistory: [...osPrev.commandHistory.slice(-49), trimmed],
          },
        };
      });
      return;
    }
    if (res.action === 'exit') {
      setTerminalOpen(false);
      return;
    }
    if (res.action === 'open_app' && res.openAppId) {
      setSignalOsLaunchApp(res.openAppId);
    }
    if (res.sound === 'discovery') {
      soundEngine.playDiscovery(res.discoveryLabel ?? 'SignalOS Intercept');
    } else if (res.sound === 'pulse') {
      soundEngine.playPulse();
    } else if (res.sound === 'carrier') {
      soundEngine.playTone(866, 0.25, 'sine', 'signal', 0.14);
    } else if (res.sound === 'error') {
      soundEngine.playError('Terminal command error');
    }
    const willUnlockArcade = res.action === 'unlock_arcade';
    setState((p) => {
      const osPrev = getSignalOsState(p);
      const nextCodes =
        res.grantAuthCode && !osPrev.unlockedClearanceCodes.includes(res.grantAuthCode)
          ? [...osPrev.unlockedClearanceCodes, res.grantAuthCode]
          : osPrev.unlockedClearanceCodes;
      const nextSecrets =
        res.unlockSecretId && !osPrev.unlockedSecrets.includes(res.unlockSecretId)
          ? [...osPrev.unlockedSecrets, res.unlockSecretId]
          : osPrev.unlockedSecrets;
      const nextNodes =
        res.scanNodeId && !osPrev.scannedNodes.includes(res.scanNodeId)
          ? [...osPrev.scannedNodes, res.scanNodeId]
          : osPrev.scannedNodes;
      return {
        ...p,
        arcadeUnlocked: p.arcadeUnlocked || willUnlockArcade,
        unlockedAchievements: addAchievement(p.unlockedAchievements, 'ach_terminal'),
        terminalHistory: [...p.terminalHistory.slice(-48), `> ${trimmed}`, res.reply],
        signalOs: {
          ...osPrev,
          cwd: res.newCwd ?? osPrev.cwd,
          unlockedClearanceCodes: nextCodes,
          unlockedSecrets: nextSecrets,
          scannedNodes: nextNodes,
          commandHistory: [...osPrev.commandHistory.slice(-49), trimmed],
        },
      };
    });
  };

  /* ---------------- PSYCHOLOGICAL IMMERSION & ATMOSPHERE DIRECTOR (v1.33.0) ---------------- */
  const episodeRef = useRef(episode);
  episodeRef.current = episode;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // Track deliberate location visits & surface return-visit Environmental Memory shifts
  useEffect(() => {
    if (screen !== 'game') return;
    const epNow = episodeRef.current;
    const visitKey = `${epNow.id}:${epNow.locationId}`;
    if (lastVisitedEpKeyRef.current === visitKey) return;
    lastVisitedEpKeyRef.current = visitKey;
    const arch = resolveEpisodeArchetype(epNow.id, epNow.locationId);
    const snapshot = stateRef.current;
    const preview = recordLocationVisit(
      getPsychologicalState(snapshot),
      epNow.locationId,
      arch,
      epNow
    );

    if (memoryShiftTimerRef.current !== null) {
      window.clearTimeout(memoryShiftTimerRef.current);
      memoryShiftTimerRef.current = null;
    }

    setState((p) => {
      const curPsych = getPsychologicalState(p);
      const { next } = recordLocationVisit(curPsych, epNow.locationId, arch, epNow);
      const tension = computePsychologicalTension(p, epNow, 0, settingsRef.current);
      return {
        ...p,
        psychological: { ...next, tensionLevel: tension.level, tensionScore: tension.score },
      };
    });

    if (preview.surfacedShift) {
      const shiftToSurface = preview.surfacedShift;
      memoryShiftTimerRef.current = window.setTimeout(() => {
        setActiveMemoryShift(shiftToSurface);
      }, 650);
    } else {
      setActiveMemoryShift(null);
    }
  }, [episode.id, episode.locationId, screen]);

  const handleSceneDwellChange = useCallback(
    (
      sec: number,
      archetype: LocationArchetype,
      safety: { activePuzzle: boolean; evidenceInspection: boolean; mandatoryDialogueChoice: boolean }
    ) => {
      const next = { sec, archetype, ...safety };
      sceneDwellRef.current = next;
      if (import.meta.env.DEV && psychDebugOpen) {
        setSceneDwellInfo(next);
      }
    },
    [psychDebugOpen]
  );

  const handleAnomalyTriggered = useCallback(
    (anomaly: EnvironmentalAnomalyDef, archetype: LocationArchetype) => {
      setState((p) => {
        const cur = getPsychologicalState(p);
        const tension = computePsychologicalTension(p, episode, sceneDwellRef.current.sec, settings);
        const updated = recordTriggeredAnomaly(
          { ...cur, tensionLevel: tension.level, tensionScore: tension.score },
          anomaly,
          episode,
          archetype,
          Date.now(),
          false
        );
        return { ...p, psychological: updated };
      });
    },
    [episode, settings]
  );

  const handleEchoTriggered = useCallback(
    (echo: TemporalEchoDef, archetype: LocationArchetype) => {
      setState((p) => {
        const cur = getPsychologicalState(p);
        return {
          ...p,
          psychological: {
            ...cur,
            seenEchoIds: cur.seenEchoIds.includes(echo.id)
              ? cur.seenEchoIds
              : [...cur.seenEchoIds, echo.id],
            eventLog: [
              {
                id: `alog_echo_${echo.id}_${Date.now()}`,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                episodeCode: episode.code,
                year: episode.year,
                archetype,
                tensionLevel: cur.tensionLevel,
                kind: 'echo' as const,
                refId: echo.id,
                label: `Echo ${echo.sourceYear}: ${echo.title}`,
              },
              ...cur.eventLog,
            ].slice(0, 60),
          },
        };
      });
    },
    [episode.code, episode.year]
  );

  const handleSilenceTriggered = useCallback(
    (archetype: LocationArchetype) => {
      setState((p) => {
        const cur = getPsychologicalState(p);
        return {
          ...p,
          psychological: {
            ...cur,
            eventLog: [
              {
                id: `alog_silence_${Date.now()}`,
                timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                episodeCode: episode.code,
                year: episode.year,
                archetype,
                tensionLevel: cur.tensionLevel,
                kind: 'silence' as const,
                refId: 'pure_silence',
                label: 'Intentional atmospheric silence (no scare)',
              },
              ...cur.eventLog,
            ].slice(0, 60),
          },
        };
      });
    },
    [episode.code, episode.year]
  );

  const handleAnomalyAction = useCallback(
    (
      anomaly: EnvironmentalAnomalyDef,
      action: AnomalyInvestigationAction,
      archetype: LocationArchetype,
      personId?: string
    ) => {
      soundEngine.playClick();
      let unlockedObs: string | null = null;
      let isNew = false;
      setState((p) => {
        const cur = getPsychologicalState(p);
        const res = applyAnomalyInvestigationAction(cur, anomaly, action, episode, archetype, personId);
        unlockedObs = res.unlockedObserverClue;
        isNew = res.newlyLogged;
        if (action === 'photograph') {
          const os = getSignalOsState(p);
          const alreadyLogged = (os.fieldPhotos ?? []).some(
            (ph) => ph.linkedAnomalyId === anomaly.id && ph.episodeId === episode.id
          );
          if (!alreadyLogged) {
            const room = episode.rooms[0]?.id ?? 'scene';
            const roomTitle = episode.rooms[0]?.name ?? episode.locationLabel;
            const nowLabel = `${episode.year} · ${new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}`;
            const nextPhoto = {
              id: `fph_anom_${anomaly.id}_${Date.now()}`,
              episodeId: episode.id,
              episodeCode: episode.code,
              roomId: room,
              locationId: episode.locationId,
              locationLabel: `${episode.locationLabel} (${roomTitle})`,
              year: episode.year,
              compareYear: null,
              kind: 'temporal_anomaly' as const,
              targetId: `cam_anom_${anomaly.id}`,
              subjectTitle: `Anomaly: ${anomaly.title}`,
              caption: `SLR exposure captured during ${anomaly.classification} disturbance.`,
              linkedEvidenceId: anomaly.linkedEvidenceId,
              linkedAnomalyId: anomaly.id,
              annotation: '',
              timestampLabel: nowLabel,
              isCanonicalTarget: true,
            };
            return {
              ...p,
              psychological: res.next,
              signalOs: {
                ...os,
                fieldPhotos: [nextPhoto, ...(os.fieldPhotos ?? [])].slice(0, MAX_FIELD_PHOTOS),
              },
            };
          }
        }
        return { ...p, psychological: res.next };
      });
      if (unlockedObs) {
        const step = OBSERVER_EFFECT_STEPS.find((s) => s.id === unlockedObs);
        if (step) {
          soundEngine.playDiscovery(`Observer Effect thread: ${step.title}`);
          showToast('OBSERVER EFFECT', step.title, 'Recorded in the Temporal Anomaly Journal.');
        }
      } else if (isNew) {
        showToast('ANOMALY LOGGED', anomaly.title, 'Saved in Journal → Anomalies & Observer.');
      } else if (action !== 'signalos' && action !== 'ask_char') {
        showToast('OBSERVATION UPDATED', anomaly.title, `Action recorded: ${action.toUpperCase()}.`);
      }
    },
    [episode, showToast]
  );

  const handleSignalOsKernelAnomaly = useCallback(
    (anom: SignalOsAnomalyDef) => {
      let unlocked = false;
      setState((p) => {
        const cur = getPsychologicalState(p);
        const res = registerSignalOsKernelAnomaly(cur, anom.id, anom.title, anom.detail, episode);
        unlocked = res.unlockedObserver;
        return { ...p, psychological: res.next };
      });
      if (unlocked) {
        showToast(
          'OBSERVER EFFECT',
          'Phantom Session UID 0000',
          'Linked SignalOS session to the Observer Effect board in your Journal.'
        );
      }
    },
    [episode, showToast]
  );

  const handleObserveArcadeAnomaly = useCallback(
    (anomalyId: 'an_arcade_cab06_hum' | 'an_arcade_cab09_glow' | 'an_arcade_score_2052') => {
      const def = ANOMALY_REGISTRY.find((a) => a.id === anomalyId);
      if (!def) return;
      handleAnomalyAction(def, 'observe', 'arcade');
    },
    [handleAnomalyAction]
  );

  const handleUpdateAnomalyStatus = useCallback(
    (anomalyId: string, status: AnomalyInvestigationStatus) => {
      setState((p) => {
        const cur = getPsychologicalState(p);
        const rec = cur.anomalyJournal[anomalyId];
        if (!rec) return p;
        return {
          ...p,
          psychological: {
            ...cur,
            anomalyJournal: {
              ...cur.anomalyJournal,
              [anomalyId]: { ...rec, status },
            },
          },
        };
      });
    },
    []
  );

  const handleUpdateAnomalyNote = useCallback((anomalyId: string, playerNote: string) => {
    setState((p) => {
      const cur = getPsychologicalState(p);
      const rec = cur.anomalyJournal[anomalyId];
      if (!rec) return p;
      return {
        ...p,
        psychological: {
          ...cur,
          anomalyJournal: {
            ...cur.anomalyJournal,
            [anomalyId]: { ...rec, playerNote },
          },
        },
      };
    });
  }, []);

  const handleUnlockObserverSynthesis = useCallback(() => {
    soundEngine.playDiscovery('Observer Effect synthesis completed');
    setState((p) => {
      const cur = getPsychologicalState(p);
      if (cur.observerCluesFound.includes('obs_8_synthesis')) return p;
      const nextClues = [...cur.observerCluesFound, 'obs_8_synthesis'];
      return {
        ...p,
        psychological: {
          ...cur,
          observerCluesFound: nextClues,
          observerStage: nextClues.length,
        },
      };
    });
    showToast(
      'OBSERVER EFFECT',
      'Optional Synthesis Complete',
      'The recurring watcher across timelines has been identified in your Anomaly Journal.'
    );
  }, [showToast]);

  /* ---------------- ORBIT ARCADE ---------------- */
  const prevArcadeSecretsRef = useRef<string[]>(state.unlockedArcadeSecrets);
  useEffect(() => {
    const prev = prevArcadeSecretsRef.current;
    const newlyUnlocked = state.unlockedArcadeSecrets.filter((id) => !prev.includes(id));
    prevArcadeSecretsRef.current = state.unlockedArcadeSecrets;
    if (newlyUnlocked.length > 0) {
      const sec = ARCADE_MYSTERY_SECRETS.find((s) => s.id === newlyUnlocked[0]);
      if (sec) {
        soundEngine.playDiscovery(`Arcade secret unsealed: ${sec.title}`);
        showToast(
          'CABINET SECRET',
          sec.title,
          sec.id === 'sec_arcade_any'
            ? `Unlocked Tape Z in Cassette Archive & SignalOS "${sec.terminalCmd}".`
            : `Hidden SignalOS command unlocked: "${sec.terminalCmd}".`
        );
      }
    }
  }, [state.unlockedArcadeSecrets, showToast]);

  const prevCab09SymbolsRef = useRef<ArcadeGameId[]>(state.arcade.cabinet09Symbols ?? []);
  useEffect(() => {
    const prev = prevCab09SymbolsRef.current;
    const cur = state.arcade.cabinet09Symbols ?? [];
    const added = cur.filter((id) => !prev.includes(id));
    prevCab09SymbolsRef.current = cur;
    if (added.length > 0 && !state.arcade.cabinet09Unlocked) {
      const sym = CABINET_09_SYMBOLS.find((s) => s.gameId === added[0]);
      if (sym) {
        soundEngine.playDiscovery(`Cabinet 09 hidden symbol logged: ${sym.glyph}`);
        showToast(
          'HIDDEN SYMBOL FOUND',
          `${sym.glyph} · ${sym.glyphName}`,
          `Logged from ${sym.title} (${cur.length}/3 needed for unplugged Cabinet 09).`
        );
      }
    }
  }, [state.arcade.cabinet09Symbols, state.arcade.cabinet09Unlocked, showToast]);

  const handleRecordArcadeScore = useCallback((gameId: ArcadeGameId, score: number, mazeStage?: number) => {
    setState((prev) => {
      const best = Math.max(prev.arcade.scores[gameId] ?? 0, Math.floor(score));
      const nextScores = { ...prev.arcade.scores, [gameId]: best };
      const badges = new Set(prev.arcade.badges);
      badges.add('badge_first');
      if (gameId === 'runner' && best >= 400) badges.add('badge_runner');
      if (gameId === 'breakout' && best >= 350) badges.add('badge_breakout');
      if (gameId === 'pong' && best >= 300) badges.add('badge_pong');
      if (gameId === 'snake' && best >= 250) badges.add('badge_snake');
      if (gameId === 'fisher' && best >= 300) badges.add('badge_fisher');
      if (gameId === 'defender' && best >= 400) badges.add('badge_defender');
      if (gameId === 'nullascii' && best >= 250) badges.add('badge_nullascii');
      if (gameId === 'drive' && best >= 330) badges.add('badge_drive');
      const maxStage = Math.max(prev.arcade.mazeMaxStage, mazeStage ?? 1);
      if (maxStage >= 2) badges.add('badge_maze');

      const symSet = new Set<ArcadeGameId>(prev.arcade.cabinet09Symbols ?? []);
      if (gameId !== 'drive' && best >= CABINET_09_SYMBOL_THRESHOLD) {
        symSet.add(gameId);
      }

      const nextSecrets = evaluateArcadeSecrets(nextScores, prev.unlockedArcadeSecrets);

      let achievements = prev.unlockedAchievements;
      if (!achievements.includes('ach_arcade')) achievements = [...achievements, 'ach_arcade'];
      if (maxStage >= 2 && !achievements.includes('ach_maze')) achievements = [...achievements, 'ach_maze'];
      if (nextSecrets.length > 0 && !achievements.includes('ach_arcade_secret')) {
        achievements = [...achievements, 'ach_arcade_secret'];
      }

      return {
        ...prev,
        unlockedAchievements: achievements,
        unlockedArcadeSecrets: nextSecrets,
        arcade: {
          ...prev.arcade,
          scores: nextScores,
          lastGame: gameId,
          gamesPlayed: prev.arcade.gamesPlayed + 1,
          badges: Array.from(badges),
          mazeMaxStage: maxStage,
          cabinet09Symbols: Array.from(symSet),
        },
      };
    });
  }, []);

  const handleCaptureCab09Flicker = useCallback(() => {
    setState((prev) => {
      if (prev.arcade.cabinet09FlickerCaptured) return prev;
      return {
        ...prev,
        arcade: {
          ...prev.arcade,
          cabinet09FlickerCaptured: true,
        },
      };
    });
    showToast(
      'TRANSMISSION CAPTURED',
      'TX-01 · Flicker Bleed',
      'Residual 86.6 FM carrier sampled from unplugged Cabinet 09.'
    );
  }, [showToast]);

  const handleUnlockCabinet09 = useCallback(() => {
    setState((prev) => {
      if (prev.arcade.cabinet09Unlocked) return prev;
      return {
        ...prev,
        arcade: {
          ...prev.arcade,
          cabinet09Unlocked: true,
        },
      };
    });
    showToast(
      'CABINET 09 ONLINE',
      'Blackwood Midnight Drive',
      'Unplugged relay awakened on 86.6 FM. Collect 5 radio fragments for hidden Case File evidence.'
    );
  }, [showToast]);

  const prevCab09EvidenceRef = useRef<boolean>(state.discoveredEvidence.includes('ev_cab09_dashreel'));
  useEffect(() => {
    const hasNow = state.discoveredEvidence.includes('ev_cab09_dashreel');
    if (hasNow && !prevCab09EvidenceRef.current) {
      soundEngine.playDiscovery('Hidden evidence recovered: River Road Dash-Tape · 02:09');
      showToast(
        'HIDDEN EVIDENCE UNSEALED',
        'River Road Dash-Tape · 02:09',
        'Added to your Case File Evidence Board (+6 Evidence, +4 Paradox).'
      );
    }
    prevCab09EvidenceRef.current = hasNow;
  }, [state.discoveredEvidence, showToast]);

  const handleUnlockCab09Evidence = useCallback(() => {
    setState((prev) => {
      if (prev.discoveredEvidence.includes('ev_cab09_dashreel')) return prev;
      return {
        ...prev,
        discoveredEvidence: [...prev.discoveredEvidence, 'ev_cab09_dashreel'],
        stats: {
          ...prev.stats,
          evidence: clampStat(prev.stats.evidence + 6),
          paradox: clampStat(prev.stats.paradox + 4),
        },
        discoveries: [
          {
            id: `disc_cab09_${Date.now()}`,
            episodeCode: 'CAB 09',
            category: 'SIGNAL',
            title: 'River Road Dash-Tape · 02:09',
            text: 'Recovered from Cabinet 09 (Blackwood Midnight Drive): three minutes before 02:12, Daniel recognized approaching headlights on River Road.',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
          ...prev.discoveries,
        ],
      };
    });
  }, []);

  /* ---------------- SAVE SLOTS ---------------- */
  const saveToSlot = (slotNum: 1 | 2 | 3) => {
    const entry: SaveSlot = {
      slot: slotNum,
      savedAt: new Date().toLocaleString(),
      playerName: state.playerName || 'Investigator',
      episodeCode: episode.code,
      episodeTitle: episode.title,
      route: route.id,
      casePct,
      state: JSON.parse(JSON.stringify(state)),
    };
    const next = [...slots];
    next[slotNum - 1] = entry;
    setSlots(next);
    persistSaveSlots(next);
    showToast('SAVED', `Slot 0${slotNum} updated`, `${episode.code} · ${episode.title}`);
  };

  const loadFromSlot = (slotNum: 1 | 2 | 3) => {
    const slot = slots[slotNum - 1];
    if (!slot) return;
    const normalized = normalizeGameState(slot.state, true);
    suppressBadgeFanfareRef.current = true;
    setState(normalized);
    persistState(normalized);
    setPauseOpen(false);
    setScreen('game');
    setPanel('storyPanel');
    showToast('LOADED', `Restored Slot 0${slotNum}`, `${slot.episodeCode} · ${slot.episodeTitle}`);
  };

  const deleteSlot = (slotNum: 1 | 2 | 3) => {
    const next = [...slots];
    next[slotNum - 1] = null;
    setSlots(next);
    persistSaveSlots(next);
  };

  const handleRestoreSnapshot = (snap: RecoverySnapshot) => {
    void recordRecoverySnapshot(state, 'PRE_RESTORE', episode.code, episode.title, casePct).then(
      (updated) => {
        if (updated.length > 0) setRecoverySnapshots(updated);
      }
    );
    const normalized = normalizeGameState(snap.state, true);
    suppressBadgeFanfareRef.current = true;
    setState(normalized);
    persistState(normalized);
    setPauseOpen(false);
    setScreen('game');
    setPanel('storyPanel');
    showToast('RECOVERED', `${snap.episodeCode} snapshot restored`, `${snap.reasonLabel} · ${snap.createdAtLabel}`);
  };

  const handleResetTimeline = () => {
    try {
      localStorage.removeItem(STORAGE_KEY_STATE);
      localStorage.removeItem(STORAGE_KEY_SLOTS);
    } catch {
      // Ignore storage access restrictions (e.g. private browsing / sandboxed iframe)
    }
    void clearVaultStorage();
    setRecoverySnapshots([]);
    setSlots([null, null, null]);
    suppressBadgeFanfareRef.current = true;
    setAchievementQueue([]);
    setState(createInitialGameState());
    setPauseOpen(false);
    setScreen('landing');
    showToast('RESET', 'Timeline cleared', 'All local & vault saves cleared. Accessibility kept.');
  };

  const activeNotebookCount = EPISODES.filter(
    (e) => state.puzzleState[e.puzzle.id]?.encountered && !state.puzzleState[e.puzzle.id]?.solved
  ).length;

  const currentPuzzleProg = state.puzzleState[episode.puzzle.id] ?? {
    encountered: true,
    solved: false,
    skipped: false,
    attempts: [],
    assistTierUsed: 0,
    discoveredClues: [],
  };

  return (
    <div
      data-arcade-active={screen === 'arcade' ? 'true' : 'false'}
      className="min-h-dvh overflow-x-clip bg-[#07090d] text-[#e6eaef]"
    >
      <a href="#app" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] bg-[#d99b43] px-3 py-1.5 text-xs font-semibold text-[#07090d]">
        Skip to game
      </a>
      <div className="grain-overlay" aria-hidden="true" />
      <div className="scanline-overlay" aria-hidden="true" />

      {/* CLEAN 3-ZONE TOP BAR */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#1a222d] bg-[#07090d]/97 px-2.5 sm:gap-4 sm:px-6">
        <button
          type="button"
          onClick={() => {
            setPauseOpen(false);
            setScreen('landing');
          }}
          className="flex min-w-0 items-center gap-2 text-left whitespace-nowrap shrink sm:gap-2.5 sm:shrink-0"
          aria-label="DARK Series home"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center border border-[#d99b43]/70 font-display text-base font-bold text-[#eab867]">
            D
          </span>
          <span className="truncate font-mono text-[11px] font-semibold tracking-[0.14em] text-[#f0f4f8] sm:text-xs sm:tracking-[0.2em]">
            DARK<span className="hidden min-[360px]:inline"> SERIES</span>
          </span>
        </button>

        {screen === 'game' ? (
          <div className="hidden min-w-0 items-center gap-3 font-mono text-xs text-[#939fae] md:flex">
            <span className="truncate text-[#e6eaef]">
              {episode.code} · {episode.title}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{episode.locationLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#77c294]">Saved</span>
          </div>
        ) : (
          <div className="hidden font-mono text-[11px] tracking-[0.18em] text-[#667282] md:block">
            SIGNAL 1986 · 86.6 FM
          </div>
        )}

        <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
          {screen === 'game' && (
            <>
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                title="Search discovered archive (Ctrl+K / ⌘K)"
                aria-label="Search archive"
                className="inline-flex h-9 w-9 items-center justify-center border border-[#324054] bg-[#0f1621] font-mono text-[11px] text-[#e6eaef] whitespace-nowrap transition-colors touch-manipulation hover:border-[#d99b43] hover:text-[#f7dfad] sm:h-auto sm:w-auto sm:gap-1.5 sm:px-2.5 sm:py-1.5"
              >
                <Search className="h-3.5 w-3.5 text-[#9fb9d4]" />
                <span className="hidden xl:inline text-[10px] text-[#b4c2d1]">⌘K</span>
              </button>
              <button
                type="button"
                onClick={() => setScratchpadOpen(true)}
                title="Investigator scratchpad (N)"
                aria-label="Open scratchpad"
                className={`inline-flex h-9 w-9 items-center justify-center border font-mono text-[11px] whitespace-nowrap transition-colors touch-manipulation sm:h-auto sm:w-auto sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${
                  state.playerNotes.trim()
                    ? 'border-[#4a7c80] bg-[#0c1c20] text-[#b5ece6] hover:border-[#70d6d1]'
                    : 'border-[#324054] bg-[#0f1621] text-[#e6eaef] hover:border-[#d99b43]'
                }`}
              >
                <NotebookPen className="h-3.5 w-3.5 text-[#eab867]" />
                <span className="hidden xl:inline text-[10px] text-[#b4c2d1]">N</span>
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
                className="hidden sm:inline-flex items-center gap-1 border border-[#324054] bg-[#0f1621] px-2 py-1.5 font-mono text-[11px] text-[#dbe5f0] transition-colors hover:border-[#d99b43] hover:text-[#f7dfad]"
              >
                <Keyboard className="h-3.5 w-3.5" />
                <span className="hidden xl:inline text-[10px] text-[#b4c2d1]">?</span>
              </button>
            </>
          )}
          <button
            type="button"
            aria-pressed={settings.audioEnabled}
            aria-label={settings.audioEnabled ? 'Mute sound' : 'Enable sound'}
            onClick={() => updateSettings({ audioEnabled: !settings.audioEnabled })}
            className={`inline-flex h-9 w-9 items-center justify-center border font-mono text-[11px] whitespace-nowrap transition-colors touch-manipulation sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 ${
              settings.audioEnabled
                ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f7dfad]'
                : 'border-[#253040] bg-[#0c1118] text-[#939fae] hover:text-[#e6eaef]'
            }`}
          >
            {settings.audioEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{settings.audioEnabled ? 'Sound On' : 'Sound'}</span>
            {settings.audioEnabled && (
              <span className="hidden sm:inline-flex">
                <MiniSignalBars active={settings.audioEnabled} />
              </span>
            )}
          </button>
          {screen === 'game' && (
            <button
              type="button"
              onClick={() => setPauseOpen(true)}
              aria-label="Pause game"
              className="inline-flex h-8 w-8 items-center justify-center border border-[#253040] bg-[#0c1118] font-mono text-[11px] text-[#e6eaef] whitespace-nowrap hover:border-[#d99b43] sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5"
            >
              <Pause className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Pause</span>
            </button>
          )}
        </div>
      </header>

      <main id="app" tabIndex={-1}>
        {screen === 'landing' && (
          <LandingScreen
            state={state}
            hasSave={state.started}
            settingsReducedMotion={settings.reducedMotion}
            settingsAudioEnabled={settings.audioEnabled}
            settingsGraphicsPreset={settings.graphicsPreset}
            settingsFlashSensitivity={!settings.glitchEffects}
            incomingShareContext={incomingShareContext}
            onDismissIncomingShare={() => setIncomingShareContext(null)}
            onJumpToSharedEpisode={(idx) => {
              enterEpisode(idx);
              setScreen('game');
            }}
            onContinue={() => setRecapOpen(true)}
            onInstantContinue={() => {
              enterEpisode(state.currentEpisodeIndex);
              setScreen('game');
            }}
            onInstantPlay={handleInstantPlay}
            onNewGame={() => {
              trackFunnelStep(
                'setup_opened',
                incomingShareContext?.episode.id ?? 's1e1',
                state.started ? 'new_cycle' : 'custom',
                state.cycleCount ?? 1
              );
              setScreen('setup');
            }}
            onOpenChapters={() => {
              setChapterReturnTo('landing');
              setScreen('chapterSelect');
            }}
            onOpenGallery={() => setScreen('gallery')}
            onOpenSettings={() => setLandingSettingsOpen(true)}
            onChangeGraphicsPreset={(preset) => updateSettings({ graphicsPreset: preset })}
            onToggleAudio={() => updateSettings({ audioEnabled: !settings.audioEnabled })}
            onOpenGlobalMap={() => setGlobalMapOpen(true)}
            onOpenBreakMode={() => setBreakModeOpen(true)}
            onOpenFullArcade={openArcadeWithTransition}
            onOpenMediaStudio={() => setMediaStudioOpen(true)}
          />
        )}

        {screen === 'setup' && (
          <SetupScreen
            initialName={state.playerName}
            initialDifficulty={settings.puzzleDifficulty}
            isSecondCycleUnlocked={state.unlockedEndings.length > 0 || (state.cycleCount ?? 1) >= 2}
            nextCycleNumber={state.unlockedEndings.length > 0 ? (state.cycleCount ?? 1) + 1 : 1}
            initialPerks={state.secondCyclePerks}
            cycleHistory={state.cycleHistory}
            onStart={handleStartNewGame}
            onBack={() => setScreen('landing')}
          />
        )}

        {screen === 'interlude' && (
          <InterludeScreen
            completedSeason={interludeSeason}
            state={state}
            onContinue={() => {
              const targetIdx = interludeSeason === 1 ? 5 : 10;
              const targetEp = EPISODES[targetIdx];
              triggerTransition(
                {
                  kind: 'temporal',
                  fromYear: episode.year,
                  toYear: targetEp.year,
                  locationLabel: `SEASON 0${interludeSeason + 1} · ${targetEp.locationLabel}`,
                  frequencyCode: targetEp.frequencyCode,
                  temporalVariant: interludeSeason === 2 ? 'unstable' : 'stable',
                },
                () => {
                  enterEpisode(targetIdx);
                  setScreen('game');
                }
              );
            }}
          />
        )}

        {screen === 'chapterSelect' && (
          <ChapterSelectScreen
            state={state}
            onEnterEpisode={(idx, useCp) => {
              const targetEp = EPISODES[idx] ?? EPISODES[0];
              if (targetEp.year !== episode.year) {
                triggerTransition(
                  {
                    kind: 'temporal',
                    fromYear: episode.year,
                    toYear: targetEp.year,
                    locationLabel: `${targetEp.code} · ${targetEp.locationLabel}`,
                    frequencyCode: targetEp.frequencyCode,
                    temporalVariant: 'stable',
                  },
                  () => {
                    enterEpisode(idx, useCp);
                    setScreen('game');
                  }
                );
              } else {
                triggerTransition(
                  {
                    kind: 'building',
                  },
                  () => {
                    enterEpisode(idx, useCp);
                    setScreen('game');
                  }
                );
              }
            }}
            onBack={() => setScreen(chapterReturnTo === 'game' && state.started ? 'game' : 'landing')}
          />
        )}

        {screen === 'gallery' && (
          <EndingGalleryScreen
            state={state}
            onBack={() => setScreen('landing')}
            onOpenChapters={() => {
              setChapterReturnTo('landing');
              setScreen('chapterSelect');
            }}
          />
        )}

        {screen === 'ending' && (
          <EndingScreen
            endingId={state.lastEndingId ?? 'end_quiet_band'}
            state={state}
            onRestart={() => setScreen('setup')}
            onReturnTitle={() => setScreen('landing')}
          />
        )}

        {screen === 'arcade' && (
          <Suspense
            fallback={
              <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-4xl items-center justify-center p-4 sm:p-8">
                <PanelLoader label="BOOTING ORBIT ARCADE..." variant="arcade" />
              </div>
            }
          >
            <ArcadeScreen
              arcade={state.arcade}
              unlockedSecrets={state.unlockedArcadeSecrets}
              hasCab09Evidence={state.discoveredEvidence.includes('ev_cab09_dashreel')}
              playerName={state.playerName}
              returnLabel={`${episode.code} · ${episode.locationLabel}`}
              initialGame={arcadeInitialGame}
              onRecordScore={handleRecordArcadeScore}
              onCaptureCab09Flicker={handleCaptureCab09Flicker}
              onUnlockCabinet09={handleUnlockCabinet09}
              onUnlockCab09Evidence={handleUnlockCab09Evidence}
              onObserveArcadeAnomaly={handleObserveArcadeAnomaly}
              onOpenShuffleChallenge={() => setBreakModeOpen(true)}
              onReturnToStory={() =>
                triggerTransition({ kind: 'arcade', title: 'RETURNING TO INVESTIGATION' }, () =>
                  setScreen('game')
                )
              }
            />
          </Suspense>
        )}

        {/* ========================= ACTIVE GAME SCREEN ========================= */}
        {screen === 'game' && (
          <div
            className={`mx-auto flex w-full min-w-0 min-h-[calc(100dvh-57px)] pb-16 lg:pb-0 ${
              panel === 'storyPanel' && (settings.layoutMode ?? 'cinematic') === 'cinematic'
                ? 'max-w-none viewport-lock-lg'
                : panel === 'storyPanel' && (settings.layoutMode ?? 'cinematic') !== 'feed'
                ? 'max-w-[1600px] viewport-lock-lg'
                : 'max-w-[1600px]'
            }`}
          >
            {/* Desktop Sidebar (auto-hidden in full-bleed Cinematic Exploration so 85-95% of viewport belongs to the living world) */}
            <aside
              className={`relative hidden ${
                panel === 'storyPanel' && (settings.layoutMode ?? 'cinematic') === 'cinematic'
                  ? 'lg:hidden'
                  : 'lg:flex'
              } lg:h-full min-h-0 flex-col justify-between border-r border-[#1f2937] bg-[#090d13] transition-all duration-200 shrink-0 ${
                sidebarCollapsed ? 'w-[72px]' : 'w-[240px]'
              }`}
            >
              <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll p-2.5 space-y-3">
                <div className="flex items-start justify-between gap-2 border-b border-[#1a2432] pb-2.5 px-1">
                  {!sidebarCollapsed && (
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] tracking-widest text-[#e5a94c]">
                        SEASON 0{episode.season}
                      </span>
                      <strong className="block truncate font-display text-lg leading-tight text-[#f4f7fb]">
                        {SEASON_META[episode.season].title}
                      </strong>
                      <small className="font-mono text-[10px] text-[#8ea0b5]">
                        EPISODE 0{episode.episodeNum} · {episode.year}
                      </small>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed((c) => !c)}
                    aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    className="border border-[#273344] bg-[#0d131d] p-1 text-[#b4c2d1] hover:border-[#d99b43] hover:text-[#f4f7fb]"
                  >
                    {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                  </button>
                </div>

                {/* Primary Nav */}
                <nav className="space-y-0.5" aria-label="Game navigation">
                  {!sidebarCollapsed && (
                    <span className="block px-1.5 pb-1 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#8ea0b5]">
                      PLAY &amp; INVESTIGATE
                    </span>
                  )}
                  {(
                    [
                      { id: 'storyPanel', label: 'Story', icon: Play, badge: 0, tone: 'amber' as const },
                      {
                        id: 'caseFilePanel',
                        label: 'Case File',
                        icon: FileSearch,
                        count: state.discoveredEvidence.length,
                        badge: guidance.caseCount,
                        tone: 'amber' as const,
                        hint:
                          guidance.caseCount > 0
                            ? `${guidance.caseCount} ready in Case File`
                            : undefined,
                      },
                      {
                        id: 'mapPanel',
                        label: 'Map',
                        icon: Compass,
                        badge: guidance.mapCount,
                        tone: 'cyan' as const,
                        hint:
                          guidance.mapCount > 0
                            ? `${guidance.mapCount} unscanned anomaly ${guidance.mapCount === 1 ? 'reading' : 'readings'}`
                            : undefined,
                      },
                      {
                        id: 'inventoryPanel',
                        label: 'Inventory',
                        icon: Briefcase,
                        count: state.inventory.length,
                        badge: guidance.itemsCount,
                        tone: guidance.activeInSceneItemCount > 0 ? ('cyan' as const) : ('amber' as const),
                        hint:
                          guidance.activeInSceneItemCount > 0
                            ? `${guidance.activeInSceneItemCount} usable in current episode`
                            : guidance.itemsCount > 0
                            ? `${guidance.itemsCount} unexamined item${guidance.itemsCount === 1 ? '' : 's'}`
                            : undefined,
                      },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = panel === item.id;
                    const hasBadge = item.badge > 0;
                    const isCyan = item.tone === 'cyan';
                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={'hint' in item && item.hint ? `${item.label} — ${item.hint}` : item.label}
                        onClick={() => selectPanel(item.id)}
                        className={`relative flex w-full items-center justify-between gap-2 px-2.5 py-2 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#17202e] text-[#f4cf8b] border border-[#3a4b63]'
                            : 'text-[#b7c4d3] border border-transparent hover:bg-[#101722] hover:text-[#f4f7fb]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 whitespace-nowrap">
                          <span className="relative">
                            <Icon className="h-4 w-4 shrink-0" />
                            {sidebarCollapsed && hasBadge && (
                              <span
                                className={`absolute -top-1 -right-1 h-2 w-2 rounded-full animate-pulse ${
                                  isCyan ? 'bg-[#70d6d1]' : 'bg-[#eab867]'
                                }`}
                                aria-hidden="true"
                              />
                            )}
                          </span>
                          {!sidebarCollapsed && <span>{item.label}</span>}
                        </span>
                        {!sidebarCollapsed &&
                          (hasBadge ? (
                            <span
                              className={`inline-flex min-w-[20px] items-center justify-center border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums ${
                                isCyan
                                  ? 'border-[#5ba4a4]/80 bg-[#0b2328] text-[#a7f0e9]'
                                  : 'border-[#d99b43]/80 bg-[#261b0a] text-[#f7dfad]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          ) : 'count' in item && item.count !== undefined ? (
                            <span className="font-mono text-[11px] tabular-nums text-[#8ea0b5]">
                              {item.count}
                            </span>
                          ) : null)}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    aria-expanded={moreOpen}
                    onClick={() => setMoreOpen((o) => !o)}
                    className={`flex w-full items-center justify-between gap-2 px-2.5 py-2 text-xs font-medium transition-colors ${
                      moreOpen
                        ? 'bg-[#17202e] text-[#f4f7fb] border border-[#3a4b63]'
                        : 'text-[#b7c4d3] border border-transparent hover:bg-[#101722] hover:text-[#f4f7fb]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <MoreHorizontal className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span>More</span>}
                    </span>
                    {!sidebarCollapsed && (
                      <ChevronRight className={`h-3.5 w-3.5 text-[#7c8ea3] transition-transform ${moreOpen ? 'rotate-180 text-[#eab867]' : ''}`} />
                    )}
                  </button>
                </nav>

                {/* Orbit Arcade Shortcut */}
                <div className="border-t border-[#1a2432] pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!state.arcadeUnlocked) {
                        setState((p) => ({ ...p, arcadeUnlocked: true }));
                        showToast('ORBIT ARCADE', 'Free Play activated', '8 cabinets ready — story state is preserved.');
                      }
                      openArcadeWithTransition();
                    }}
                    className="flex w-full items-center justify-between gap-2 border border-[#4a3b22] bg-[#16120a] px-2.5 py-2 text-left transition-colors hover:border-[#eab867] hover:bg-[#1d170c]"
                    title="Orbit Arcade"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Gamepad2 className="h-4 w-4 shrink-0 text-[#eab867]" />
                      {!sidebarCollapsed && (
                        <span className="truncate">
                          <strong className="block text-xs leading-tight text-[#f4f7fb]">Orbit Arcade</strong>
                          <small className="block font-mono text-[10px] text-[#c2b295]">
                            FREE PLAY · {state.arcade.cabinet09Unlocked ? '9 CABINETS' : '8 CABINETS'}
                          </small>
                        </span>
                      )}
                    </span>
                    {!sidebarCollapsed && (
                      <span className="border border-[#d99b43]/60 bg-[#241a0a] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#f7dfad]">
                        {state.arcadeUnlocked ? 'OPEN' : 'TRY'}
                      </span>
                    )}
                  </button>
                </div>

                {/* High-Visibility Context Tools Dock */}
                <div className="space-y-1.5 border-t border-[#1a2432] pt-2.5" aria-label="Context tools">
                  {!sidebarCollapsed && (
                    <div className="flex items-center justify-between px-1">
                      <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#eab867]">
                        CONTEXT TOOLS
                      </span>
                      <span className="h-px flex-1 ml-2 bg-[#2b3647]" aria-hidden="true" />
                    </div>
                  )}

                  {sidebarCollapsed ? (
                    <div className="space-y-1.5">
                      <button
                        type="button"
                        onClick={() => setSearchOpen(true)}
                        className="flex w-full items-center justify-center border border-[#2a374a] bg-[#0f1621] p-2 text-[#e6eaef] transition-colors hover:border-[#d99b43] hover:text-[#f7dfad]"
                        title="Search archive (Ctrl+K)"
                        aria-label="Search archive"
                      >
                        <Search className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setScratchpadOpen(true)}
                        className={`relative flex w-full items-center justify-center border p-2 transition-colors ${
                          state.playerNotes.trim()
                            ? 'border-[#4a7c80] bg-[#0c1c20] text-[#b5ece6] hover:border-[#70d6d1]'
                            : 'border-[#2a374a] bg-[#0f1621] text-[#e6eaef] hover:border-[#d99b43]'
                        }`}
                        title="Investigator Scratchpad (N)"
                        aria-label="Investigator Scratchpad"
                      >
                        <NotebookPen className="h-4 w-4 text-[#eab867]" />
                        {state.playerNotes.trim() && (
                          <span className="absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-[#70d6d1]" aria-hidden="true" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAssistOpen(true)}
                        className={`flex w-full items-center justify-center border p-2 transition-colors ${
                          !currentPuzzleProg.solved
                            ? 'border-[#4f3e22] bg-[#17120a] text-[#f4cf8b] hover:border-[#eab867]'
                            : 'border-[#2a374a] bg-[#0f1621] text-[#e6eaef] hover:border-[#d99b43]'
                        }`}
                        title="Player Assist"
                        aria-label="Player Assist"
                      >
                        <HelpCircle className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setShortcutsOpen(true)}
                        className="flex w-full items-center justify-center border border-[#2a374a] bg-[#0f1621] p-2 text-[#e6eaef] transition-colors hover:border-[#d99b43]"
                        title="Keyboard shortcuts (?)"
                        aria-label="Keyboard shortcuts"
                      >
                        <Keyboard className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={openTerminalWithTransition}
                        className="flex w-full items-center justify-center border border-[#3d7074] bg-[#0a1c20] p-2 text-[#9ee8e1] transition-colors hover:border-[#70d6d1] hover:bg-[#0e262b]"
                        title="SignalOS Terminal (`)"
                        aria-label="SignalOS Terminal"
                      >
                        <Terminal className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaStudioOpen(true)}
                        className="flex w-full items-center justify-center border border-[#4f3e22] bg-[#14110b] p-2 text-[#f4cf8b] transition-colors hover:border-[#eab867] hover:bg-[#1e180d]"
                        title="Media Studio (Ctrl/Cmd+Shift+M)"
                        aria-label="Media Studio"
                      >
                        <Camera className="h-4 w-4" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSearchOpen(true)}
                          className="group flex flex-col justify-between gap-1 border border-[#2c3a4e] bg-[#0f1622] px-2.5 py-2 text-left transition-colors hover:border-[#d99b43] hover:bg-[#151f2e]"
                          title="Search archive (Ctrl+K)"
                        >
                          <span className="flex w-full items-center justify-between">
                            <Search className="h-3.5 w-3.5 text-[#93bde4] group-hover:text-[#f4cf8b]" />
                            <kbd className="border border-[#384960] bg-[#080c12] px-1 py-0 font-mono text-[10px] leading-tight text-[#cbd5e1]">
                              ⌘K
                            </kbd>
                          </span>
                          <span className="text-[11px] font-medium text-[#edf2f7]">Search</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setScratchpadOpen(true)}
                          className={`group flex flex-col justify-between gap-1 border px-2.5 py-2 text-left transition-colors ${
                            state.playerNotes.trim()
                              ? 'border-[#3f6f74] bg-[#0b1b1f] hover:border-[#70d6d1]'
                              : 'border-[#2c3a4e] bg-[#0f1622] hover:border-[#d99b43] hover:bg-[#151f2e]'
                          }`}
                          title="Investigator Scratchpad (N)"
                        >
                          <span className="flex w-full items-center justify-between">
                            <span className="relative">
                              <NotebookPen className="h-3.5 w-3.5 text-[#eab867]" />
                              {state.playerNotes.trim() && (
                                <span className="absolute -top-0.5 -right-1 h-1.5 w-1.5 rounded-full bg-[#70d6d1]" aria-hidden="true" />
                              )}
                            </span>
                            <kbd className="border border-[#384960] bg-[#080c12] px-1 py-0 font-mono text-[10px] leading-tight text-[#cbd5e1]">
                              N
                            </kbd>
                          </span>
                          <span className="text-[11px] font-medium text-[#edf2f7]">Notes</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setAssistOpen(true)}
                          className={`group flex flex-col justify-between gap-1 border px-2.5 py-2 text-left transition-colors ${
                            !currentPuzzleProg.solved
                              ? 'border-[#5a4522] bg-[#17120a] hover:border-[#f4cf8b] hover:bg-[#21190c]'
                              : 'border-[#2c3a4e] bg-[#0f1622] hover:border-[#d99b43] hover:bg-[#151f2e]'
                          }`}
                          title="Player Assist — clues, guidance & pacing"
                        >
                          <span className="flex w-full items-center justify-between">
                            <HelpCircle className="h-3.5 w-3.5 text-[#f4cf8b]" />
                            {!currentPuzzleProg.solved && (
                              <span className="font-mono text-[10px] font-semibold leading-tight text-[#eab867]">
                                HELP
                              </span>
                            )}
                          </span>
                          <span className="text-[11px] font-medium text-[#edf2f7]">Assist</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setShortcutsOpen(true)}
                          className="group flex flex-col justify-between gap-1 border border-[#2c3a4e] bg-[#0f1622] px-2.5 py-2 text-left transition-colors hover:border-[#d99b43] hover:bg-[#151f2e]"
                          title="Keyboard shortcuts (?)"
                        >
                          <span className="flex w-full items-center justify-between">
                            <Keyboard className="h-3.5 w-3.5 text-[#b5c4d6] group-hover:text-[#f4cf8b]" />
                            <kbd className="border border-[#384960] bg-[#080c12] px-1 py-0 font-mono text-[10px] leading-tight text-[#cbd5e1]">
                              ?
                            </kbd>
                          </span>
                          <span className="text-[11px] font-medium text-[#edf2f7]">Shortcuts</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={openTerminalWithTransition}
                        className="flex w-full items-center justify-between gap-2 border border-[#3c7377] bg-[#0a1d21] px-2.5 py-2 text-xs font-medium text-[#b1f0e9] transition-colors hover:border-[#70d6d1] hover:bg-[#0f292e]"
                        title="SignalOS Terminal (`)"
                      >
                        <span className="flex items-center gap-2">
                          <Terminal className="h-4 w-4 shrink-0 text-[#7ce0d7]" />
                          <span>SignalOS Terminal</span>
                        </span>
                        <kbd className="border border-[#3f7a7e] bg-[#061215] px-1.5 py-0 font-mono text-[10px] leading-tight text-[#a6ece5]">
                          `
                        </kbd>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMediaStudioOpen(true)}
                        className="flex w-full items-center justify-between gap-2 border border-[#5a4522] bg-[#16120b] px-2.5 py-2 text-xs font-medium text-[#f7dfad] transition-colors hover:border-[#eab867] hover:bg-[#20190e]"
                        title="Character & Media Studio (Ctrl/Cmd+Shift+M)"
                      >
                        <span className="flex items-center gap-2">
                          <Camera className="h-4 w-4 shrink-0 text-[#eab867]" />
                          <span>Media Studio</span>
                        </span>
                        <kbd className="border border-[#614a25] bg-[#0d0a06] px-1.5 py-0 font-mono text-[10px] leading-tight text-[#eab867]">
                          ⇧M
                        </kbd>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Status Drawer Popover Trigger + Live Carrier Monitor at bottom of sidebar */}
              {!sidebarCollapsed && (
                <div className="shrink-0 border-t border-[#1a2432] bg-[#080b10] p-2.5 space-y-1.5">
                  <div className="border border-[#1f2a38] bg-[#06090e] px-2 py-1 space-y-0.5">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#9fb0c2] tabular-nums">
                      <span>{episode.frequencyCode}</span>
                      <span className={state.stats.paradox >= 28 ? 'text-[#e07b6b]' : 'text-[#70c7c4]'}>
                        {episode.year}
                      </span>
                    </div>
                    <OscilloscopeCanvas
                      heightClass="h-5"
                      grid={false}
                      color={
                        state.stats.paradox >= 28
                          ? '#c75a4a'
                          : episode.year === 1953
                          ? '#5ba4a4'
                          : episode.year === 2019
                          ? '#7ea2c9'
                          : '#d99b43'
                      }
                      frequency={2.1 + (state.stats.paradox / 100) * 1.8}
                      amplitude={0.5}
                      noise={0.08 + (state.stats.paradox / 100) * 0.35}
                      speed={1.5}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setStatusOpen((o) => !o)}
                    className="flex w-full items-center justify-between border border-[#273344] bg-[#0e141e] px-2.5 py-1.5 text-left transition-colors hover:border-[#d99b43]"
                  >
                    <div>
                      <span className="block font-mono text-[10px] text-[#9fb0c2]">STATUS · {casePct}% CASE</span>
                      <strong className="font-mono text-xs text-[#f4cf8b]">{route.id}</strong>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-[#b4c2d1] transition-transform ${statusOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              )}

              {/* Desktop More Drawer */}
              {moreOpen && (
                <div className="absolute top-0 left-full z-40 h-full w-72 overflow-y-auto border-r border-[#2c3849] bg-[#0b1017] p-4 shadow-2xl space-y-5">
                  <div className="flex items-center justify-between border-b border-[#1f2733] pb-3">
                    <div>
                      <span className="font-mono text-[10px] text-[#d99b43]">MORE</span>
                      <strong className="block text-sm text-[#f0f4f8]">Casebook &amp; progress</strong>
                    </div>
                    <button type="button" onClick={() => setMoreOpen(false)} aria-label="Close menu" className="text-[#939fae] hover:text-[#f0f4f8]">
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <span className="block px-2 pb-1 font-mono text-[10px] text-[#667282]">CASEBOOK</span>
                    {(
                      [
                        { id: 'timelinePanel', label: 'Timeline', sub: 'Events across four years', icon: Clock },
                        { id: 'relationsPanel', label: 'People', sub: 'Relationships & dossiers', icon: Users },
                        { id: 'journalPanel', label: 'Journal', sub: 'Leads & consequences', icon: BookOpen },
                        { id: 'puzzleNotebookPanel', label: `Puzzle Notebook (${activeNotebookCount})`, sub: 'Clues & attempt history', icon: Hash },
                        { id: 'sideMissionsPanel', label: `Side Missions (${state.completedMissions.length}/4)`, sub: 'Optional threads', icon: Sparkles },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => selectPanel(m.id)}
                          className={`flex w-full items-start gap-2.5 p-2 text-left text-xs ${
                            panel === m.id ? 'bg-[#161e2a] text-[#eab867]' : 'text-[#cbd5e1] hover:bg-[#111722]'
                          }`}
                        >
                          <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#939fae]" />
                          <span>
                            <strong className="block">{m.label}</strong>
                            <small className="text-[10px] text-[#667282]">{m.sub}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1 border-t border-[#161e29] pt-3">
                    <span className="block px-2 pb-1 font-mono text-[10px] text-[#667282]">PROGRESS</span>
                    {(
                      [
                        { id: 'seasonPanel', label: 'Seasons', sub: 'All 15 episodes', icon: Layers },
                        {
                          id: 'achievementsPanel',
                          label: `Badges (${state.unlockedAchievements.length}/${ACHIEVEMENTS.length})`,
                          sub: `${computeAchievementSummary(state).rank.title} · ${computeAchievementSummary(state).earnedPoints} pts`,
                          icon: Trophy,
                        },
                        { id: 'endingsPanel', label: `Endings (${state.unlockedEndings.length}/${ENDINGS.length})`, sub: 'Known outcomes', icon: InfinityIcon },
                      ] as const
                    ).map((m) => {
                      const Icon = m.icon;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => selectPanel(m.id)}
                          className={`flex w-full items-start gap-2.5 p-2 text-left text-xs ${
                            panel === m.id ? 'bg-[#161e2a] text-[#eab867]' : 'text-[#cbd5e1] hover:bg-[#111722]'
                          }`}
                        >
                          <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#939fae]" />
                          <span>
                            <strong className="block">{m.label}</strong>
                            <small className="text-[10px] text-[#667282]">{m.sub}</small>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </aside>

            {/* MAIN CONTENT COLUMN */}
            <section
              className={`relative w-full min-w-0 max-w-full flex-1 ${
                panel === 'storyPanel' && (settings.layoutMode ?? 'cinematic') === 'cinematic'
                  ? 'p-0 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden'
                  : panel === 'storyPanel' && (settings.layoutMode ?? 'cinematic') === 'cockpit'
                  ? 'px-3 py-2.5 sm:px-4 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden lg:px-5 lg:py-3'
                  : 'px-4 py-5 sm:px-6 lg:px-8 lg:py-6'
              }`}
            >
              {/* Floating Pop-In / Pop-Out System Unlock Toast (no layout shift) */}

              {/* First Night Guide is now rendered inline inside StoryPanel for S1 E1 */}

              {/* Return to Thread bar when browsing casebook */}
              {panel !== 'storyPanel' && (
                <button
                  type="button"
                  onClick={() => setPanel('storyPanel')}
                  className="mb-3 inline-flex max-w-full items-center gap-2 border border-[#2c3849] bg-[#0c1118] px-3 py-1 font-mono text-[11px] text-[#eab867] hover:border-[#d99b43]"
                >
                  <CornerUpLeft className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">
                    Return to {episode.code} · {episode.title}
                  </span>
                </button>
              )}

              {/* Floating Player State Panel */}
              {statusOpen && (
                <div className="mb-3 shrink-0 space-y-2.5 border border-[#2c3849] bg-[#0c1118] p-3 sm:space-y-3 sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block truncate font-mono text-[10px] tracking-widest text-[#d99b43]">PLAYER STATE · {state.playerName}</span>
                      <strong className="block text-base text-[#f0f4f8] sm:text-lg">{route.id}</strong>
                      <p className="text-xs text-[#939fae]">{route.hint}</p>
                    </div>
                    <button type="button" onClick={() => setStatusOpen(false)} aria-label="Close status" className="shrink-0 p-1 text-[#939fae] hover:text-[#f0f4f8]">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums sm:grid-cols-4 sm:gap-3">
                    {(
                      [
                        { label: 'TRUST', val: state.stats.trust, col: '#77c294' },
                        { label: 'FEAR', val: state.stats.fear, col: '#939fae' },
                        { label: 'EVIDENCE', val: state.stats.evidence, col: '#d99b43' },
                        { label: 'PARADOX', val: state.stats.paradox, col: '#c75a4a' },
                      ] as const
                    ).map((s) => (
                      <div key={s.label} className="space-y-1">
                        <div className="flex justify-between">
                          <span className="text-[#939fae]">{s.label}</span>
                          <strong className="text-[#f0f4f8]">{s.val}</strong>
                        </div>
                        <div className="h-1.5 w-full bg-[#161e29]">
                          <div className="h-full" style={{ width: `${s.val}%`, backgroundColor: s.col }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ACTIVE PANEL */}
              <div
                className={`min-w-0 ${
                  panel === 'storyPanel' && (settings.layoutMode ?? 'cinematic') === 'cinematic'
                    ? 'w-full lg:flex lg:min-h-0 lg:flex-1 lg:flex-col'
                    : panel === 'storyPanel' && (settings.layoutMode ?? 'cinematic') === 'cockpit'
                    ? 'mx-auto w-full max-w-[1440px] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col'
                    : panel === 'caseFilePanel' || panel === 'mapPanel'
                    ? 'mx-auto w-full max-w-[1220px]'
                    : 'mx-auto w-full max-w-[1040px]'
                }`}
              >
                <Suspense
                  fallback={
                    <PanelLoader
                      variant={
                        panel === 'mapPanel'
                          ? 'map'
                          : panel === 'caseFilePanel'
                          ? 'case'
                          : 'signal'
                      }
                      label={
                        panel === 'mapPanel'
                          ? 'CALIBRATING BLACKWOOD MAP...'
                          : panel === 'caseFilePanel'
                          ? 'INDEXING CASE FILE...'
                          : panel === 'inventoryPanel'
                          ? 'RETRIEVING FIELD ITEMS...'
                          : 'TUNING SIGNAL MODULE...'
                      }
                    />
                  }
                >
                {panel === 'storyPanel' && (
                  <StoryPanel
                    state={state}
                    episode={episode}
                    settings={settings}
                    hintDetail={settings.hintDetail}
                    puzzleDifficulty={settings.puzzleDifficulty}
                    voiceBroadcasts={settings.voiceBroadcasts}
                    layoutMode={settings.layoutMode ?? 'cinematic'}
                    onChangeLayoutMode={(m) => updateSettings({ layoutMode: m })}
                    onToggleVoiceBroadcasts={(on) => updateSettings({ voiceBroadcasts: on })}
                    onChangeDifficulty={(d) => updateSettings({ puzzleDifficulty: d })}
                    modalBlocked={modalBlocked}
                    pulseActive={pulseActive}
                    cassetteOpen={cassetteOpen}
                    radioOpen={radioOpen}
                    puzzleFocus={puzzleFocus}
                    assistRequest={assistRequest}
                    onConsumeAssist={() => setAssistRequest(null)}
                    scrollToPuzzleSignal={scrollToPuzzleSignal}
                    onToggleCassette={setCassetteOpen}
                    onToggleRadio={setRadioOpen}
                    onLogRadioStation={handleLogRadioStation}
                    onDiscoverReverseSecret={handleDiscoverReverseSecret}
                    onCassettePlaybackChange={setBgTape}
                    onClaimCausalEcho={handleClaimCausalEcho}
                    onTapParadoxWhisper={handleTapParadoxWhisper}
                    onDismissOnboarding={() =>
                      setState((p) => ({ ...p, onboardingDismissed: true }))
                    }
                    onOpenTerminal={openTerminalWithTransition}
                    onTogglePuzzleFocus={setPuzzleFocus}
                    onTriggerPulse={triggerPulse}
                    onOpenAssist={() => setAssistOpen(true)}
                    guidance={guidance}
                    highlightedHotspotId={highlightedHotspotId}
                    storyTabRequest={storyTabRequest}
                    onClearHighlight={() => setHighlightedHotspotId(null)}
                    onOpenCaseFile={() => selectPanel('caseFilePanel')}
                    onOpenCaseTab={(tab) => selectPanel('caseFilePanel', tab)}
                    onOpenMapAt={handleOpenMapAt}
                    onOpenInventory={() => selectPanel('inventoryPanel')}
                    onOpenArcade={openArcadeWithTransition}
                    onSaveExplorationPosition={handleSaveExplorationPosition}
                    onMarkOpeningSeen={handleMarkExplorationOpeningSeen}
                    onSetPropState={handleSetExplorationPropState}
                    onSaveFieldJournalNote={handleSaveFieldJournalNote}
                    onCaptureFieldPhoto={handleCaptureFieldPhoto}
                    onOpenPhotoLab={openPhotoLabFromField}
                    onOpenTheories={() => selectPanel('caseFilePanel', 'theories')}
                    onOpenChapterSelect={() => {
                      setChapterReturnTo('game');
                      setScreen('chapterSelect');
                    }}
                    onClearPinned={() => setState((p) => ({ ...p, pinnedEvidence: [] }))}
                    onChangeRoom={(roomId) =>
                      triggerTransition({ kind: 'room' }, () =>
                        setState((p) => ({
                          ...p,
                          currentRoomByEpisode: { ...p.currentRoomByEpisode, [episode.id]: roomId },
                        }))
                      )
                    }
                    onInspectHotspot={handleInspectHotspot}
                    onItemHotspotReaction={handleItemHotspotReaction}
                    onDialogueOption={handleDialogueOption}
                    onPresentEvidence={handlePresentEvidence}
                    onAskOptionalConvo={handleAskOptionalConvo}
                    onChallengeStatement={handleChallengeStatement}
                    onRemainSilent={handleRemainSilent}
                    onSetPersonTag={handleSetPersonTag}
                    onPuzzleAttempt={handlePuzzleAttempt}
                    onPuzzleSolve={() => handlePuzzleSolve(false)}
                    onReplayPuzzle={(targetDiff) => handleReplayPuzzle(episode.index, targetDiff)}
                    onCancelPuzzleReplay={handleCancelPuzzleReplay}
                    onCassetteComplete={(tapeId) => {
                      setState((p) => ({
                        ...p,
                        playedCassettes: p.playedCassettes.includes(tapeId) ? p.playedCassettes : [...p.playedCassettes, tapeId],
                        unlockedAchievements: addAchievement(p.unlockedAchievements, 'ach_cassette'),
                      }));
                    }}
                    onMakeDecision={handleMakeDecision}
                    onContinueNextEpisode={handleContinueNextEpisode}
                    onMessage={showToast}
                    externalPreviewEvent={psychPreviewEvent}
                    onConsumeExternalPreview={() => setPsychPreviewEvent(null)}
                    memoryShift={activeMemoryShift}
                    onDismissMemoryShift={() => setActiveMemoryShift(null)}
                    onAnomalyTriggered={handleAnomalyTriggered}
                    onEchoTriggered={handleEchoTriggered}
                    onSilenceTriggered={handleSilenceTriggered}
                    onAnomalyAction={handleAnomalyAction}
                    onOpenDreamSequence={(seq) => setActiveDreamSeq({ seq, previewOnly: false })}
                    onDwellChange={handleSceneDwellChange}
                  />
                )}

                {panel === 'caseFilePanel' && (
                  <CaseFilePanel
                    state={state}
                    initialTab={caseFileTab}
                    onConnect={handleConnectEvidence}
                    onPinToggle={handlePinToggle}
                    onConfirmTheory={handleConfirmTheory}
                    onMoveBoardNode={(nodeId, x, y) =>
                      setState((p) => ({
                        ...p,
                        boardLayout: { ...(p.boardLayout ?? {}), [nodeId]: { x, y } },
                      }))
                    }
                    onApplyBoardLayout={(layout) =>
                      setState((p) => ({
                        ...p,
                        boardLayout: { ...(p.boardLayout ?? {}), ...layout },
                      }))
                    }
                    onResetBoardLayout={() =>
                      setState((p) => ({ ...p, boardLayout: {} }))
                    }
                    onSelectFalseTrail={handleSelectFalseTrail}
                    onReviseFalseTrail={handleReviseFalseTrail}
                    onConfrontationResult={handleConfrontationResult}
                    onSetEvidenceTag={handleSetEvidenceTag}
                    onDeredactDoc={handleDeredactDoc}
                  />
                )}

                {panel === 'mapPanel' && (
                  <MapPanel
                    state={state}
                    focusTarget={mapFocus}
                    onScanAnomaly={handleScanMapAnomaly}
                    onOpenRadio={() => {
                      setPanel('storyPanel');
                      setRadioOpen(true);
                    }}
                    onOpenTerminal={openTerminalWithTransition}
                    onJumpEpisode={(idx) => enterEpisode(idx, false)}
                    onReturnStory={() => setPanel('storyPanel')}
                  />
                )}

                {panel === 'inventoryPanel' && (
                  <InventoryPanel
                    state={state}
                    onOpenCassette={() => {
                      setPanel('storyPanel');
                      setCassetteOpen(true);
                    }}
                    onOpenArcade={openArcadeWithTransition}
                    onOpenRadio={() => {
                      setPanel('storyPanel');
                      setRadioOpen(true);
                    }}
                    onOpenTerminal={openTerminalWithTransition}
                    onInspectItem={handleInspectInventoryItem}
                    onUseItemInScene={handleUseItemInScene}
                  />
                )}

                {panel === 'timelinePanel' && <TimelinePanel state={state} />}
                {panel === 'relationsPanel' && (
                  <PeoplePanel
                    state={state}
                    showDetailedStats={settings.showDetailedRelationshipStats}
                    onSetPersonTag={handleSetPersonTag}
                    onUpdateHypothesis={handleUpdatePersonHypothesis}
                  />
                )}
                {panel === 'journalPanel' && (
                  <JournalPanel
                    state={state}
                    settings={settings}
                    onUpdateAnomalyStatus={handleUpdateAnomalyStatus}
                    onUpdateAnomalyNote={handleUpdateAnomalyNote}
                    onPinEvidence={handlePinToggle}
                    onUnlockObserverSynthesis={handleUnlockObserverSynthesis}
                    onReplaySequence={(seq) => setActiveDreamSeq({ seq, previewOnly: false })}
                    onOpenSignalOs={openTerminalWithTransition}
                  />
                )}
                {panel === 'puzzleNotebookPanel' && (
                  <PuzzleNotebookPanel state={state} onReplayPuzzle={handleReplayPuzzle} />
                )}
                {panel === 'sideMissionsPanel' && (
                  <SideMissionsPanel state={state} onAdvanceMission={handleAdvanceMission} />
                )}
                {panel === 'seasonPanel' && (
                  <SeasonsPanel
                    state={state}
                    onSelectEpisode={(idx) => enterEpisode(idx, false)}
                    onEnterWithCheckpoint={(idx, useCp) => enterEpisode(idx, useCp)}
                  />
                )}
                {panel === 'achievementsPanel' && <AchievementsPanel state={state} />}
                {panel === 'endingsPanel' && <EndingsPanel state={state} />}
                </Suspense>
              </div>
            </section>

            {/* Compact Mobile Bottom Navigation (<= 15% height cap) */}
            <nav className="safe-bottom-nav fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-[#1f2733] bg-[#07090d]/98 lg:hidden" aria-label="Primary mobile navigation">
              {(
                [
                  { id: 'storyPanel', label: 'Story', icon: Play, badge: 0, tone: 'amber' as const },
                  { id: 'caseFilePanel', label: 'Case', icon: FileSearch, badge: guidance.caseCount, tone: 'amber' as const },
                  { id: 'mapPanel', label: 'Map', icon: Compass, badge: guidance.mapCount, tone: 'cyan' as const },
                  {
                    id: 'inventoryPanel',
                    label: 'Items',
                    icon: Briefcase,
                    badge: guidance.itemsCount,
                    tone: guidance.activeInSceneItemCount > 0 ? ('cyan' as const) : ('amber' as const),
                  },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = panel === m.id && !mobileMoreOpen;
                const isCyan = m.tone === 'cyan';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => selectPanel(m.id)}
                    aria-label={m.badge > 0 ? `${m.label} (${m.badge} actionable)` : m.label}
                    className={`relative flex flex-col items-center justify-center gap-0.5 font-mono text-[10px] ${
                      active ? 'text-[#eab867]' : 'text-[#939fae]'
                    }`}
                  >
                    <span className="relative">
                      <Icon className="h-4 w-4" />
                      {m.badge > 0 && (
                        <span
                          className={`absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center border px-1 font-mono text-[10px] font-semibold leading-none tabular-nums ${
                            isCyan
                              ? 'border-[#5ba4a4] bg-[#0a2226] text-[#a9f0e8]'
                              : 'border-[#d99b43] bg-[#261a08] text-[#fde5b4]'
                          }`}
                        >
                          {m.badge > 9 ? '9+' : m.badge}
                        </span>
                      )}
                    </span>
                    <span>{m.label}</span>
                  </button>
                );
              })}
              <button
                type="button"
                aria-expanded={mobileMoreOpen}
                onClick={() => setMobileMoreOpen((o) => !o)}
                className={`flex flex-col items-center justify-center gap-0.5 font-mono text-[10px] ${
                  mobileMoreOpen ? 'text-[#eab867]' : 'text-[#939fae]'
                }`}
              >
                <MoreHorizontal className="h-4 w-4" />
                <span>More</span>
              </button>
            </nav>

            {/* Mobile More Sheet */}
            {mobileMoreOpen && (
              <>
                <div
                  className="fixed inset-0 z-30 bg-[#04060a]/65 lg:hidden"
                  onClick={() => setMobileMoreOpen(false)}
                  aria-hidden="true"
                />
                <div className="safe-bottom-sheet fixed inset-x-0 z-40 max-h-[76dvh] space-y-3.5 overflow-y-auto cockpit-scroll border-t border-[#324156] bg-[#0a0f16] p-3.5 shadow-2xl lg:hidden">
                  <div className="flex items-center justify-between gap-2 border-b border-[#1c2635] pb-2">
                    <span className="truncate font-mono text-[11px] font-semibold tracking-wider text-[#f4cf8b]">
                      TOOLS · CASEBOOK · PROGRESS
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileMoreOpen(false)}
                      aria-label="Close menu"
                      className="shrink-0 border border-[#2b384a] bg-[#101722] p-1 text-[#cbd5e1]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Mobile Context Tools first for immediate access */}
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-[#eab867]">
                      CONTEXT TOOLS
                    </span>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => { setMobileMoreOpen(false); setSearchOpen(true); }}
                        className="flex items-center gap-2 border border-[#2f3e54] bg-[#101824] px-3 py-2.5 text-left font-medium text-[#f0f4f8]"
                      >
                        <Search className="h-4 w-4 shrink-0 text-[#93bde4]" />
                        <span>Search</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMobileMoreOpen(false); setScratchpadOpen(true); }}
                        className="flex items-center gap-2 border border-[#2f3e54] bg-[#101824] px-3 py-2.5 text-left font-medium text-[#f0f4f8]"
                      >
                        <NotebookPen className="h-4 w-4 shrink-0 text-[#eab867]" />
                        <span>Scratchpad</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMobileMoreOpen(false); setAssistOpen(true); }}
                        className="flex items-center gap-2 border border-[#5a4522] bg-[#18130a] px-3 py-2.5 text-left font-medium text-[#f7dfad]"
                      >
                        <HelpCircle className="h-4 w-4 shrink-0 text-[#f4cf8b]" />
                        <span>Player Assist</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMobileMoreOpen(false); openTerminalWithTransition(); }}
                        className="flex items-center gap-2 border border-[#3c7377] bg-[#0a1d21] px-3 py-2.5 text-left font-medium text-[#b1f0e9]"
                      >
                        <Terminal className="h-4 w-4 shrink-0 text-[#7ce0d7]" />
                        <span>Terminal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMobileMoreOpen(false); setMediaStudioOpen(true); }}
                        className="col-span-2 flex items-center justify-between gap-2 border border-[#5a4522] bg-[#16120b] px-3 py-2.5 text-left font-medium text-[#f7dfad]"
                      >
                        <span className="flex items-center gap-2">
                          <Camera className="h-4 w-4 shrink-0 text-[#eab867]" />
                          <span>Media Studio</span>
                        </span>
                        <span className="font-mono text-[10px] text-[#eab867]">3D CAST</span>
                      </button>
                    </div>
                  </div>

                  {/* Orbit Arcade & Status */}
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      type="button"
                      onClick={() => { setMobileMoreOpen(false); openArcadeWithTransition(); }}
                      className="flex items-center gap-2 border border-[#d99b43]/70 bg-[#1a140a] px-3 py-2.5 text-left font-semibold text-[#f7dfad]"
                    >
                      <Gamepad2 className="h-4 w-4 shrink-0 text-[#eab867]" />
                      <span>Orbit Arcade</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => { setMobileMoreOpen(false); setStatusOpen(true); }}
                      className="flex items-center justify-between border border-[#2f3e54] bg-[#101824] px-3 py-2.5 text-left font-medium text-[#f0f4f8]"
                    >
                      <span>Status</span>
                      <span className="font-mono text-[10px] text-[#eab867]">{casePct}%</span>
                    </button>
                  </div>

                  {/* Casebook & Progress */}
                  <div className="space-y-1.5">
                    <span className="block font-mono text-[10px] font-semibold tracking-[0.16em] text-[#8ea0b5]">
                      CASEBOOK &amp; PROGRESS
                    </span>
                    <div className="grid grid-cols-2 gap-1.5 text-xs">
                      {(
                        [
                          ['timelinePanel', 'Timeline'],
                          ['relationsPanel', 'People'],
                          ['journalPanel', 'Journal'],
                          ['puzzleNotebookPanel', 'Puzzle Notebook'],
                          ['sideMissionsPanel', 'Side Missions'],
                          ['seasonPanel', 'Seasons'],
                          ['achievementsPanel', `Badges (${state.unlockedAchievements.length}/${ACHIEVEMENTS.length})`],
                          ['endingsPanel', 'Endings'],
                        ] as [PanelId, string][]
                      ).map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => selectPanel(id)}
                          className="min-h-[44px] border border-[#232f40] bg-[#0b1018] px-3 py-2 text-left text-[#dbe5f0] touch-manipulation hover:border-[#d99b43]"
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* PUZZLE FOCUS BACKDROP */}
      {puzzleFocus && (
        <div
          className="fixed inset-0 z-40 bg-[#04060a]/88"
          onClick={() => setPuzzleFocus(false)}
          aria-hidden="true"
        />
      )}

      {/* OVERLAYS */}
      <Suspense fallback={null}>
      {landingSettingsOpen && (
        <LandingSettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setLandingSettingsOpen(false)}
          onOpenOwnerTelemetry={() => {
            setLandingSettingsOpen(false);
            setOwnerConsoleOpen(true);
          }}
        />
      )}

      {ownerConsoleOpen && (
        <OwnerTelemetryModal onClose={() => setOwnerConsoleOpen(false)} />
      )}

      {globalMapOpen && (
        <GlobalRelayMapModal
          broadcastLocation={settings.broadcastLocation ?? true}
          reducedMotion={settings.reducedMotion}
          onToggleBroadcast={() => {
            const next = !(settings.broadcastLocation ?? true);
            setTelemetryShareGeo(next);
            updateSettings({ broadcastLocation: next });
            trackTelemetryEvent('heartbeat', {
              episodeId: episode.id,
              detail: screen,
              cycle: state.cycleCount ?? 1,
            });
          }}
          onClose={() => setGlobalMapOpen(false)}
        />
      )}

      {recapOpen && (
        <ReturnRecapModal
          state={state}
          onResume={() => {
            setRecapOpen(false);
            setScreen('game');
          }}
          onOpenCaseFile={() => {
            setRecapOpen(false);
            setCaseFileTab('board');
            setScreen('game');
            setPanel('caseFilePanel');
          }}
          onClose={() => setRecapOpen(false)}
        />
      )}

      {pauseOpen && (
        <PauseOverlay
          state={state}
          settings={settings}
          slots={slots}
          recoverySnapshots={recoverySnapshots}
          storagePersisted={storagePersisted}
          onRestoreSnapshot={handleRestoreSnapshot}
          onClose={() => setPauseOpen(false)}
          onQuickSave={() => {
            persistState(state);
            void recordRecoverySnapshot(state, 'QUICK_SAVE', episode.code, episode.title, casePct).then(
              (snaps) => {
                if (snaps.length > 0) setRecoverySnapshots(snaps);
              }
            );
            showToast('SAVED', 'Quick save & snapshot stored', `${episode.code} · ${episode.title}`);
          }}
          onSaveSlot={saveToSlot}
          onLoadSlot={loadFromSlot}
          onDeleteSlot={deleteSlot}
          onImportSave={(imported) => {
            setState(imported);
            persistState(imported);
            setPauseOpen(false);
            setScreen('game');
            setPanel('storyPanel');
            const targetEp = EPISODES[imported.currentEpisodeIndex] ?? EPISODES[0];
            showToast('IMPORTED', 'Save file restored', `${targetEp.code} · ${targetEp.title}`);
          }}
          onUpdateSettings={updateSettings}
          onOpenArcade={() => {
            setPauseOpen(false);
            openArcadeWithTransition();
          }}
          onOpenChapterSelect={() => {
            setPauseOpen(false);
            setChapterReturnTo('game');
            setScreen('chapterSelect');
          }}
          onReturnTitle={() => {
            setPauseOpen(false);
            setScreen('landing');
          }}
          onResetTimeline={handleResetTimeline}
          onOpenDebugInspector={import.meta.env.DEV ? () => setPsychDebugOpen(true) : undefined}
          onOpenGlobalMap={() => setGlobalMapOpen(true)}
        />
      )}

      {terminalOpen && (
        <SignalOsDesktop
          state={state}
          episode={episode}
          globalSettings={settings}
          pendingOpenApp={signalOsLaunchApp}
          onConsumePendingOpenApp={() => setSignalOsLaunchApp(null)}
          onUpdateOs={handleUpdateSignalOs}
          onRunTerminalCommand={handleTerminalCommand}
          onDiscoverEvidence={handleSignalOsDiscoverEvidence}
          onPinEvidence={handlePinToggle}
          onLogDiscovery={handleSignalOsLogDiscovery}
          onKernelAnomalyLogged={handleSignalOsKernelAnomaly}
          onUnlockTimeline={handleSignalOsUnlockTimeline}
          onReplyMessage={handleSignalOsReplyMessage}
          onAuthCode={handleSignalOsAuthCode}
          onUpdateHypothesis={handleUpdatePersonHypothesis}
          onOpenCaseFile={() => selectPanel('caseFilePanel')}
          onOpenArcade={() => openArcadeWithTransition()}
          onClose={() => setTerminalOpen(false)}
        />
      )}

      {activeDreamSeq && (
        <TemporalDreamOverlay
          sequence={activeDreamSeq.seq}
          gameState={state}
          settings={settings}
          previewOnly={activeDreamSeq.previewOnly}
          onComplete={(_skipped, outcome) => {
            const finished = activeDreamSeq;
            setActiveDreamSeq(null);
            if (!finished.previewOnly) {
              setState((p) => {
                const cur = getPsychologicalState(p);
                const seenIds = cur.seenSequenceIds.includes(finished.seq.id)
                  ? cur.seenSequenceIds
                  : [...cur.seenSequenceIds, finished.seq.id];

                const nextFragments = { ...(cur.dreamFragments ?? {}) };
                if (outcome && outcome.collectedFragments.length > 0) {
                  const existing = nextFragments[finished.seq.id] ?? [];
                  nextFragments[finished.seq.id] = Array.from(
                    new Set([...existing, ...outcome.collectedFragments])
                  );
                }

                const nextChoices = { ...(cur.dreamChoices ?? {}) };
                if (outcome?.choiceMade) {
                  nextChoices[finished.seq.id] = outcome.choiceMade;
                }

                const nextRestored = outcome?.restored
                  ? Array.from(new Set([...(cur.dreamRestoredIds ?? []), finished.seq.id]))
                  : (cur.dreamRestoredIds ?? []);

                const nextCompleted = outcome?.completed
                  ? Array.from(new Set([...(cur.dreamCompletedIds ?? []), finished.seq.id]))
                  : (cur.dreamCompletedIds ?? []);

                const existingJournal = cur.dreamJournal ?? [];
                const seenJournalIds = new Set(existingJournal.map((j) => j.id));
                const addedJournal = (outcome?.journalRecords ?? []).filter(
                  (j) => !seenJournalIds.has(j.id)
                );
                const nextJournal = [...addedJournal, ...existingJournal].slice(0, 60);

                const alreadyLoggedSeen = cur.seenSequenceIds.includes(finished.seq.id);
                return {
                  ...p,
                  psychological: {
                    ...cur,
                    seenSequenceIds: seenIds,
                    dreamFragments: nextFragments,
                    dreamChoices: nextChoices,
                    dreamRestoredIds: nextRestored,
                    dreamCompletedIds: nextCompleted,
                    dreamJournal: nextJournal,
                    eventLog: alreadyLoggedSeen
                      ? cur.eventLog
                      : [
                          {
                            id: `alog_seq_${finished.seq.id}_${Date.now()}`,
                            timestamp: new Date().toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            }),
                            episodeCode: episode.code,
                            year: episode.year,
                            archetype: sceneDwellRef.current.archetype,
                            tensionLevel: cur.tensionLevel,
                            kind: 'sequence' as const,
                            refId: finished.seq.id,
                            label: finished.seq.title,
                          },
                          ...cur.eventLog,
                        ].slice(0, 60),
                  },
                };
              });
            }
          }}
        />
      )}

      {import.meta.env.DEV && psychDebugOpen && (
        <AtmosphereDebugPanel
          state={state}
          episode={episode}
          archetype={sceneDwellInfo.archetype}
          dwellSeconds={sceneDwellInfo.sec}
          settings={settings}
          safetyContext={{
            activePuzzle: sceneDwellInfo.activePuzzle,
            evidenceInspection: sceneDwellInfo.evidenceInspection,
            mandatoryDialogueChoice: sceneDwellInfo.mandatoryDialogueChoice,
            activeArcadeGameplay: screen === 'arcade',
            saving: false,
            loading: false,
            settingsOpen: pauseOpen || landingSettingsOpen,
            transitioning: Boolean(activeTransition),
            tabHidden: typeof document !== 'undefined' && document.visibilityState === 'hidden',
            paused: pauseOpen,
            sequenceActive: Boolean(activeDreamSeq),
          }}
          onUpdateSettings={updateSettings}
          onUpdateSeed={(seed) =>
            setState((p) => ({
              ...p,
              psychological: { ...getPsychologicalState(p), debugSeed: seed },
            }))
          }
          onPreviewAnomaly={(anomaly) => {
            setScreen('game');
            setPanel('storyPanel');
            setPsychPreviewEvent({ kind: 'anomaly', anomaly });
          }}
          onPreviewEcho={(echo) => {
            setScreen('game');
            setPanel('storyPanel');
            setPsychPreviewEvent({ kind: 'echo', echo });
          }}
          onPreviewSilence={() => {
            setScreen('game');
            setPanel('storyPanel');
            setPsychPreviewEvent({ kind: 'silence' });
          }}
          onPreviewSequence={(seq) => setActiveDreamSeq({ seq, previewOnly: true })}
          onResetCooldowns={() =>
            setState((p) => {
              const cur = getPsychologicalState(p);
              return {
                ...p,
                psychological: { ...cur, anomalyLastTriggeredAt: {} },
              };
            })
          }
          onClose={() => setPsychDebugOpen(false)}
        />
      )}

      {mediaStudioOpen && (
        <SectionErrorBoundary label="Media Studio">
          <Suspense fallback={null}>
            <DeveloperMediaStudioModal
              isOpen={mediaStudioOpen}
              onClose={() => setMediaStudioOpen(false)}
              gameState={state}
              currentEpisode={episode}
              currentRoomId={state.currentRoomByEpisode?.[episode.id]}
              isDevCreator={Boolean(import.meta.env.DEV)}
            />
          </Suspense>
        </SectionErrorBoundary>
      )}

      {signalRunTeaserOpen && (
        <SectionErrorBoundary label="Signal Run Preview">
          <Suspense fallback={null}>
            <SignalRunTeaserModal
              isOpen={signalRunTeaserOpen}
              audioEnabled={settings.audioEnabled}
              reducedMotion={settings.reducedMotion}
              onClose={() => setSignalRunTeaserOpen(false)}
              onStartEpisodeOne={() => {
                setSignalRunTeaserOpen(false);
                handleInstantPlay();
              }}
            />
          </Suspense>
        </SectionErrorBoundary>
      )}

      {breakModeOpen && (
        <SectionErrorBoundary label="Orbit Arcade Break Mode">
          <Suspense fallback={null}>
            <OrbitBreakModeModal
              isOpen={breakModeOpen}
              audioEnabled={settings.audioEnabled}
              reducedMotion={settings.reducedMotion}
              hasSave={state.started}
              initialTrioId={breakModeInitialTrio}
              initialGames={breakModeInitialGames}
              onClose={() => {
                setBreakModeOpen(false);
                requestAnimationFrame(() => {
                  const btn = document.querySelector<HTMLButtonElement>('[data-menu-item="arcade"]');
                  btn?.focus();
                });
              }}
              onEnterMainGame={() => {
                setBreakModeOpen(false);
                handleInstantPlay();
              }}
              onOpenFullArcade={() => {
                setBreakModeOpen(false);
                openArcadeWithTransition();
              }}
            />
          </Suspense>
        </SectionErrorBoundary>
      )}

      {searchOpen && (
        <GlobalSearchModal
          state={state}
          onClose={() => setSearchOpen(false)}
          onNavigate={({ panel: targetPanel, episodeIndex, openCassette }) => {
            setSearchOpen(false);
            if (typeof episodeIndex === 'number' && episodeIndex !== state.currentEpisodeIndex) {
              enterEpisode(episodeIndex, false);
            }
            if (targetPanel) {
              selectPanel(targetPanel);
            }
            if (openCassette) {
              setPanel('storyPanel');
              setCassetteOpen(true);
            }
          }}
        />
      )}

      {scratchpadOpen && (
        <ScratchpadDrawer
          episode={episode}
          notes={state.playerNotes}
          onChange={(next) => setState((p) => ({ ...p, playerNotes: next }))}
          onClose={() => setScratchpadOpen(false)}
        />
      )}

      {shortcutsOpen && <ShortcutHelpModal onClose={() => setShortcutsOpen(false)} />}

      <OfflineIndicator
        compact={screen === 'game' && panel === 'storyPanel'}
        hidden={modalBlocked}
        raised={Boolean(screen === 'game' && bgTape && (panel !== 'storyPanel' || !cassetteOpen))}
      />
      <PWAUpdateToast
        suppressed={
          modalBlocked ||
          Boolean(activeAchievementDef) ||
          Boolean(unlockBanner) ||
          (screen === 'game' && panel === 'storyPanel')
        }
      />

      {assistOpen && (
        <RescueAssistTray
          episode={episode}
          progress={currentPuzzleProg}
          inspectedCount={(state.inspectedHotspots[episode.id] ?? []).length}
          hasDialogue={(episode.dialogue?.length ?? 0) > 0}
          dialogueDone={Boolean(state.dialogueDone[episode.id])}
          onClose={() => setAssistOpen(false)}
          onAssistStep={(tier) => {
            setState((p) => {
              const pid = episode.puzzle.id;
              const cur = p.puzzleState[pid] ?? currentPuzzleProg;
              return {
                ...p,
                puzzleState: {
                  ...p.puzzleState,
                  [pid]: { ...cur, assistTierUsed: Math.max(cur.assistTierUsed, tier) },
                },
              };
            });
          }}
          onJumpToTab={(tab, withPulse) => {
            setPanel('storyPanel');
            setMoreOpen(false);
            setMobileMoreOpen(false);
            navSeqRef.current += 1;
            setStoryTabRequest({ tab, seq: navSeqRef.current });
            if (tab === 'puzzle') {
              setScrollToPuzzleSignal((s) => s + 1);
            }
            if (withPulse) {
              triggerPulse();
            }
          }}
          onRevealOneStep={() => {
            setPanel('storyPanel');
            setMoreOpen(false);
            setMobileMoreOpen(false);
            navSeqRef.current += 1;
            setStoryTabRequest({ tab: 'puzzle', seq: navSeqRef.current });
            setScrollToPuzzleSignal((s) => s + 1);
            setAssistRequest({
              puzzleId: episode.puzzle.id,
              kind: 'reveal',
              seq: navSeqRef.current,
            });
          }}
          onAssistedSolve={() => {
            setPanel('storyPanel');
            setMoreOpen(false);
            setMobileMoreOpen(false);
            navSeqRef.current += 1;
            setStoryTabRequest({ tab: 'puzzle', seq: navSeqRef.current });
            setScrollToPuzzleSignal((s) => s + 1);
            setAssistRequest({
              puzzleId: episode.puzzle.id,
              kind: 'solve',
              seq: navSeqRef.current,
            });
          }}
          onSkipPuzzle={() => {
            setPanel('storyPanel');
            setMoreOpen(false);
            setMobileMoreOpen(false);
            handlePuzzleSolve(true);
            navSeqRef.current += 1;
            setStoryTabRequest({ tab: 'puzzle', seq: navSeqRef.current });
            setScrollToPuzzleSignal((s) => s + 1);
          }}
        />
      )}
      </Suspense>

      {/* TEMPORAL BOOT TRANSITION */}
      {bootText && (
        <TemporalBootOverlay
          lines={bootText}
          durationMs={1250}
          onSkip={finishTemporalBoot}
        />
      )}

      {/* REUSABLE CINEMATIC TRANSITION ENGINE */}
      {activeTransition && (
        <CinematicTransitionOverlay
          transition={activeTransition}
          letterboxingEnabled={settings.letterboxing ?? true}
          reducedMotion={Boolean(settings.reducedMotion)}
          flashSensitivity={!(settings.glitchEffects ?? true)}
          onSkip={finishTransition}
        />
      )}

      {/* AUDIO CAPTION BAR */}
      {caption && settings.audioCaptions && (
        <div
          className={`${
            (screen === 'game' && bgTape && (panel !== 'storyPanel' || !cassetteOpen)) || toast
              ? 'safe-bottom-toast-raised'
              : 'safe-bottom-toast'
          } pointer-events-none fixed left-1/2 z-[61] max-w-[calc(100vw-1.5rem)] -translate-x-1/2 truncate border border-[#2c3849] bg-[#070a0f]/95 px-3 py-1.5 font-mono text-[11px] text-[#cbd5e1] sm:px-4 sm:text-xs`}
          role="status"
          aria-live="polite"
        >
          <span className="mr-1.5 text-[#d99b43] sm:mr-2">♪</span>
          <span>{caption}</span>
        </div>
      )}

      {/* PINNED MINI-CASSETTE BAR (persists when browsing other panels or minimized) */}
      {screen === 'game' && bgTape && (panel !== 'storyPanel' || !cassetteOpen) && (
        <aside
          aria-label="Pinned cassette mini-player"
          className="safe-bottom-toast fixed inset-x-2.5 z-[55] flex items-center gap-2 border border-[#493b25] bg-[#0e1116]/97 px-2.5 py-2 shadow-xl sm:inset-x-auto sm:left-4 sm:max-w-xs sm:gap-2.5 sm:px-3"
        >
          <Disc
            className={`h-4 w-4 shrink-0 ${
              bgTape.reverse ? 'text-[#5ba4a4]' : 'text-[#eab867]'
            } ${bgTape.playing ? 'reel-spin' : ''}`}
          />
          <div className="min-w-0 flex-1">
            <span className="block truncate font-mono text-[10px] tracking-wider text-[#d99b43]">
              {bgTape.label}
              {bgTape.reverse ? ' · REV' : ''}
              {bgTape.slow ? ' · 0.5×' : ''}
            </span>
            <strong className="block truncate text-xs text-[#f0f4f8]">{bgTape.title}</strong>
          </div>
          <button
            type="button"
            aria-label={bgTape.playing ? 'Pause background tape' : 'Resume background tape'}
            onClick={() => {
              const next = !bgTape.playing;
              soundEngine.playCassetteClick(next);
              setBgTape((prev) => (prev ? { ...prev, playing: next } : null));
            }}
            className="border border-[#2c3849] bg-[#141a24] p-1.5 text-[#eab867] hover:border-[#d99b43]"
          >
            {bgTape.playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setPanel('storyPanel');
              if ((settings.layoutMode ?? 'cinematic') !== 'feed') {
                setRadioOpen(false);
              }
              setCassetteOpen(true);
            }}
            className="border border-[#2c3849] bg-[#141a24] px-2 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f0f4f8]"
          >
            Deck
          </button>
          <button
            type="button"
            aria-label="Stop and close mini-player"
            onClick={() => {
              soundEngine.setCassetteMode(false, false);
              soundEngine.setCassetteHiss(false);
              setBgTape(null);
            }}
            className="p-1 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </aside>
      )}

      {/* ACHIEVEMENT UNLOCK CELEBRATION (deferred while modals are active) */}
      {activeAchievementDef && !modalBlocked && (
        <AchievementUnlockToast
          badge={activeAchievementDef}
          queueRemaining={Math.max(0, achievementQueue.length - 1)}
          onPauseChange={setAchievementToastPaused}
          onInspectHall={() => {
            setAchievementToastPaused(false);
            setAchievementQueue([]);
            if (screen !== 'game') {
              setScreen('game');
            }
            selectPanel('achievementsPanel');
          }}
          onDismiss={() => {
            setAchievementToastPaused(false);
            setAchievementQueue((q) => q.slice(1));
          }}
        />
      )}

      {/* FEEDBACK TOAST (non-blocking, suppressed during modals or higher-priority notices) */}
      {toast && !modalBlocked && !activeAchievementDef && !unlockBanner && (
        <div
          className={`${
            screen === 'game' && bgTape && (panel !== 'storyPanel' || !cassetteOpen)
              ? 'safe-bottom-toast-raised'
              : 'safe-bottom-toast'
          } toast-settle-in pointer-events-none fixed inset-x-3 z-[60] border border-[#232f40] border-l-2 bg-[#0c1118]/97 px-3.5 py-2.5 shadow-xl sm:inset-x-auto sm:right-4 sm:max-w-xs sm:px-4 sm:py-3 ${
            /ANOMALY|PARADOX|ECHO|STATIC/i.test(toast.type)
              ? 'border-l-[#d86655]'
              : /SOLVED|CONFIRMED|UNLOCK/i.test(toast.type)
              ? 'border-l-[#77c294]'
              : /FIELD TOOL|SIGNAL|SLR|LOCK/i.test(toast.type)
              ? 'border-l-[#70c7c4]'
              : 'border-l-[#d99b43]'
          }`}
          role="status"
          aria-live="polite"
        >
          <span className="block font-mono text-[10px] tracking-[0.18em] text-[#d99b43]">{toast.type}</span>
          <strong className="block text-sm font-medium text-[#f0f4f8]">{toast.title}</strong>
          <span className="block text-xs leading-snug text-[#9fb0c2]">{toast.body}</span>
        </div>
      )}
      {/* FLOATING POP-IN / POP-OUT INVESTIGATION TOOL TOAST (below modals, non-blocking body) */}
      {unlockBanner && !modalBlocked && !activeAchievementDef && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed top-[58px] right-3 z-[62] w-[min(23rem,calc(100vw-1.5rem))] border border-[#d99b43]/70 border-l-2 border-l-[#eab867] bg-[#120f0a]/97 px-3.5 py-2.5 shadow-[0_14px_36px_rgba(0,0,0,0.75)] transition-all duration-200 ease-out sm:right-4 ${
            unlockBannerVisible ? 'translate-y-0 scale-100 opacity-100' : '-translate-y-3 scale-[0.98] opacity-0'
          }`}
        >
          <div className="flex items-start justify-between gap-2.5">
            <div className="min-w-0">
              <span className="block font-mono text-[10px] tracking-[0.16em] text-[#d99b43]">
                NEW INVESTIGATION TOOL
              </span>
              <strong className="mt-0.5 block text-sm leading-tight text-[#f0f4f8]">
                {unlockBanner.title}
              </strong>
              <p className="mt-0.5 text-xs leading-snug text-[#cbd5e1]">{unlockBanner.text}</p>
            </div>
            <button
              type="button"
              onClick={dismissUnlockBanner}
              onMouseEnter={() => setUnlockBannerPaused(true)}
              onMouseLeave={() => setUnlockBannerPaused(false)}
              onFocus={() => setUnlockBannerPaused(true)}
              onBlur={() => setUnlockBannerPaused(false)}
              aria-label="Dismiss"
              className="pointer-events-auto shrink-0 p-1 text-[#939fae] hover:text-[#f0f4f8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] text-[#8b7a5e]">
              {unlockBannerPaused ? 'Paused' : 'Auto-dismissing'}
            </span>
            <button
              type="button"
              onClick={unlockBanner.action}
              onMouseEnter={() => setUnlockBannerPaused(true)}
              onMouseLeave={() => setUnlockBannerPaused(false)}
              onFocus={() => setUnlockBannerPaused(true)}
              onBlur={() => setUnlockBannerPaused(false)}
              className="pointer-events-auto border border-[#d99b43] bg-[#1e170c] px-3 py-1 font-mono text-[11px] font-medium text-[#f7dfad] transition-colors hover:bg-[#d99b43] hover:text-[#07090d]"
            >
              Open
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
