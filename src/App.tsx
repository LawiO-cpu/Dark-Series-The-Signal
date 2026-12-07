import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EPISODES } from './data/episodes';
import {
  EVIDENCE_LINKS,
  INVENTORY_ITEMS,
  MAP_LOCATIONS,
  SEASON_META,
  SIDE_MISSIONS,
  THEORIES,
} from './data/world';
import {
  ITEM_INSPECTIONS,
  MAP_ANOMALY_SCANS,
  computeActionableGuidance,
  getMapAnomalyKey,
} from './data/guidanceSystems';
import { DIFFICULTY_META } from './data/puzzleLore';
import type {
  AccessibilitySettings,
  ArcadeGameId,
  DialogueOption,
  EpisodeChoice,
  GameState,
  Hotspot,
  InvestigatorTag,
  PanelId,
  PuzzleDifficulty,
  SaveSlot,
  ScreenId,
  StatDelta,
  YearKey,
} from './types/game';
import {
  applySettingsToDocument,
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
} from './state/gameReducer';
import {
  clearVaultStorage,
  listRecoverySnapshots,
  loadVaultBackup,
  recordRecoverySnapshot,
  requestPersistentStorage,
  type RecoverySnapshot,
} from './state/durableStorage';
import { evaluateTerminalCommand } from './logic/terminalCommands';
import { soundEngine } from './audio/soundEngine';
import {
  ChapterSelectScreen,
  EndingGalleryScreen,
  EndingScreen,
  InterludeScreen,
  LandingScreen,
  SetupScreen,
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

import { MiniSignalBars, OscilloscopeCanvas } from './components/visuals/SignalVisualizers';
import {
  SignalLoader,
  TemporalBootOverlay,
  type SignalLoaderVariant,
} from './components/visuals/SignalLoader';
import {
  BookOpen,
  Briefcase,
  ChevronDown,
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
const SignalOsOverlay = lazy(() => loadOverlays().then((m) => ({ default: m.SignalOsOverlay })));

const loadDetectiveTools = () => import('./components/overlays/DetectiveTools');
const GlobalSearchModal = lazy(() => loadDetectiveTools().then((m) => ({ default: m.GlobalSearchModal })));
const ScratchpadDrawer = lazy(() => loadDetectiveTools().then((m) => ({ default: m.ScratchpadDrawer })));
const ShortcutHelpModal = lazy(() => loadDetectiveTools().then((m) => ({ default: m.ShortcutHelpModal })));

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
  const [recapOpen, setRecapOpen] = useState(false);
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
  const [assistRequest, setAssistRequest] = useState<PuzzleAssistRequest | null>(null);
  const [scrollToPuzzleSignal, setScrollToPuzzleSignal] = useState(0);
  const [toast, setToast] = useState<{ type: string; title: string; body: string } | null>(null);
  const [caption, setCaption] = useState<string | null>(null);
  const [unlockBanner, setUnlockBanner] = useState<{ title: string; text: string; action: () => void } | null>(null);
  const [mapFocus, setMapFocus] = useState<MapFocusTarget | null>(null);
  const [highlightedHotspotId, setHighlightedHotspotId] = useState<string | null>(null);
  const [storyTabRequest, setStoryTabRequest] = useState<{
    tab: 'scene' | 'talk' | 'puzzle' | 'decide';
    seq: number;
  } | null>(null);

  const bootTimerRef = useRef<number | null>(null);
  const bootAfterRef = useRef<(() => void) | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const navSeqRef = useRef(0);
  const pendingSnapshotReasonRef = useRef<RecoverySnapshot['reason'] | null>(null);

  useEffect(() => {
    return () => {
      if (bootTimerRef.current !== null) window.clearTimeout(bootTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
      if (highlightTimerRef.current !== null) window.clearTimeout(highlightTimerRef.current);
    };
  }, []);

  const showToast = useCallback((type: string, title: string, body: string) => {
    setToast({ type, title, body });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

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

  const episode = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const route = useMemo(() => computeRoute(state), [state]);
  const casePct = useMemo(() => computeCaseResolution(state), [state]);

  // Keep procedural era soundscape synced with current episode year
  useEffect(() => {
    soundEngine.setEra(episode.year);
  }, [episode.year]);

  // Silence continuous radio/cassette loops if navigating out of the active game screen
  useEffect(() => {
    if (screen !== 'game') {
      soundEngine.setRadioMonitor(false);
      soundEngine.setCassetteHiss(false);
    }
  }, [screen]);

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
      if (p === 'caseFilePanel') {
        setCaseFileTab(tab ?? (guidance.caseCount > 0 ? guidance.casePreferredTab : 'board'));
      }
      setPanel(p);
      setMoreOpen(false);
      setMobileMoreOpen(false);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [guidance.caseCount, guidance.casePreferredTab]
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

  const modalBlocked =
    pauseOpen ||
    terminalOpen ||
    assistOpen ||
    searchOpen ||
    scratchpadOpen ||
    shortcutsOpen ||
    recapOpen ||
    landingSettingsOpen ||
    puzzleFocus ||
    mobileMoreOpen;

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

  // Global keyboard shortcuts (Ctrl+K search, N notes, ? help, ` terminal, V pulse, C case file, M map, Esc pause/close)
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
          } else {
            (e.target as HTMLElement).blur();
          }
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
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
        else if (puzzleFocus) setPuzzleFocus(false);
        else if (terminalOpen) setTerminalOpen(false);
        else if (assistOpen) setAssistOpen(false);
        else if (mobileMoreOpen) setMobileMoreOpen(false);
        else if (moreOpen) setMoreOpen(false);
        else if (statusOpen) setStatusOpen(false);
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
          if (next && (settings.layoutMode ?? 'cockpit') !== 'feed') {
            setCassetteOpen(false);
          }
        } else if (e.key === 'n' || e.key === 'N') {
          e.preventDefault();
          setScratchpadOpen(true);
        } else if (e.key === 'c' || e.key === 'C') {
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
    terminalOpen,
    assistOpen,
    moreOpen,
    mobileMoreOpen,
    statusOpen,
    landingSettingsOpen,
    recapOpen,
    radioOpen,
    cassetteOpen,
    settings.layoutMode,
    puzzleFocus,
    triggerPulse,
    selectPanel,
  ]);

  /* ---------------- GAMEPLAY HANDLERS ---------------- */
  const handleStartNewGame = (playerName: string, difficulty?: PuzzleDifficulty) => {
    const activeDiff = difficulty ?? settings.puzzleDifficulty;
    if (difficulty && difficulty !== settings.puzzleDifficulty) {
      updateSettings({ puzzleDifficulty: difficulty });
    }
    const fresh = createInitialGameState(playerName);
    fresh.started = true;
    fresh.lastSavedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    // Preserve meta unlocks (arcade scores, secrets, visited branches, endings, achievements) across fresh timelines
    fresh.arcade = state.arcade;
    fresh.unlockedEndings = state.unlockedEndings;
    fresh.unlockedAchievements = state.unlockedAchievements;
    fresh.unlockedArcadeSecrets = state.unlockedArcadeSecrets;
    fresh.visitedChoiceIds = state.visitedChoiceIds;
    fresh.checkpoints[0] = makeCheckpoint(fresh, 0);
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
    runTemporalBoot(
      `SIGNAL_OS // CARRIER LOCK 86.6 FM\nTARGET: BLACKWOOD · NOV 06, 1986 · 23:41\nINVESTIGATOR: ${playerName.toUpperCase()}\nPROTOCOL: ${diffMeta.label.toUpperCase()} (${diffMeta.code})\n\n> EVERY SIGNAL HAS ALREADY HAPPENED.`,
      () => setScreen('game')
    );
  };

  const handleInspectHotspot = (hs: Hotspot) => {
    const alreadyInspected = (state.inspectedHotspots[episode.id] ?? []).includes(hs.id);
    soundEngine.playDiscovery(hs.soundCue ?? `Evidence logged: ${hs.title}`);
    if (alreadyInspected) return;

    const willUnlockArcade = !!hs.unlocksArcade && !state.arcadeUnlocked;
    const willBeFirstEvidence = !!hs.evidenceId && state.discoveredEvidence.length === 0;
    const willEarnFirstClue =
      (!!hs.evidenceId || state.discoveredEvidence.length >= 1) &&
      !state.unlockedAchievements.includes('ach_first_clue');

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
          setScreen('arcade');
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
    if (willEarnFirstClue) {
      showToast('ACHIEVEMENT', 'First Trace', 'Milestone recorded in this timeline.');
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
    const willEarnPresent =
      !!opt.isPresentEvidence && !state.unlockedAchievements.includes('ach_evidence_present');
    setState((prev) => {
      const epId = episode.id;
      const idx = prev.dialogueIndexByEpisode[epId] ?? 0;
      const node = episode.dialogue?.[idx];
      if (!node) return prev;
      const nextIdx = opt.nextIndex === undefined ? idx + 1 : opt.nextIndex;
      const finished = nextIdx < 0 || nextIdx >= (episode.dialogue?.length ?? 0);

      const relations = { ...prev.relations };
      if (opt.relationDelta) {
        relations[opt.relationDelta.personId] = clampStat(
          (relations[opt.relationDelta.personId] ?? 50) + opt.relationDelta.delta
        );
      }

      const consequences = opt.consequence
        ? [...prev.consequences, { episodeCode: episode.code, text: opt.consequence }]
        : prev.consequences;

      const unlockedAchievements = opt.isPresentEvidence
        ? addAchievement(prev.unlockedAchievements, 'ach_evidence_present')
        : prev.unlockedAchievements;

      return {
        ...prev,
        stats: applyDelta(prev.stats, opt.statDelta),
        relations,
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
    if (willEarnPresent) {
      showToast('ACHIEVEMENT', 'Caught in the Wire', 'Confronted a witness with recovered evidence.');
    } else {
      showToast('DIALOGUE', 'Choice recorded', 'Your reply shaped local trust and testimony.');
    }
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
    const willEarn866 =
      pid === 'puz_radio' && !skipped && !state.unlockedAchievements.includes('ach_866_lock');
    const willEarnArchivist =
      !skipped &&
      activeDiff === 'archivist' &&
      !state.unlockedAchievements.includes('ach_archivist_lock');
    const willEarnClean =
      willBeClean && !state.unlockedAchievements.includes('ach_clean_sweep');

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

    if (willUnlockTerminal) {
      setUnlockBanner({
        title: 'SIGNAL_OS TERMINAL ACTIVE',
        text: 'Press ` or open Terminal in the sidebar to scan local logs.',
        action: () => {
          setUnlockBanner(null);
          setTerminalOpen(true);
        },
      });
    }

    const earnedAchTitle = willEarnArchivist
      ? 'Deep Vein Decoder'
      : willEarn866
      ? '86.6 Locked'
      : willEarnClean
      ? 'Steady Hand'
      : null;

    showToast(
      earnedAchTitle ? 'ACHIEVEMENT' : skipped ? 'ASSIST' : isReplay ? 'UPGRADED' : 'SOLVED',
      earnedAchTitle ?? episode.puzzle.title,
      skipped
        ? isReplay
          ? 'Replay exited. Original lock record kept.'
          : 'Obstacle bypassed. Step 4 is now unlocked.'
        : bonusEvidence > 0
        ? `Archivist lock unsealed (+${bonusEvidence} bonus Evidence) · Intercept addendum decrypted.`
        : isReplay
        ? `Replay cleared on ${DIFFICULTY_META[activeDiff].label} protocol.`
        : earnedAchTitle === '86.6 Locked'
        ? 'Carrier locked. Step 4 decision is ready.'
        : earnedAchTitle === 'Steady Hand'
        ? 'Clean first-pass solve with no assists. Step 4 is ready.'
        : 'Obstacle cleared & Seam Intercept unsealed. Step 4 is ready.'
    );
  };

  const handleMakeDecision = (choice: EpisodeChoice) => {
    if (state.episodeDecisions[episode.id]) return;
    soundEngine.playDiscovery('Decision recorded & autosaved');

    const newAchTitle =
      choice.endingId && !state.unlockedAchievements.includes('ach_ending')
        ? 'Final Carrier'
        : episode.id === 's1e5' && !state.unlockedAchievements.includes('ach_season1')
        ? 'Through the Seam'
        : episode.id === 's2e5' && !state.unlockedAchievements.includes('ach_season2')
        ? 'Between Years'
        : null;

    setState((prev) => {
      if (prev.episodeDecisions[episode.id]) return prev;
      const completedEpisodes = prev.completedEpisodes.includes(episode.id)
        ? prev.completedEpisodes
        : [...prev.completedEpisodes, episode.id];
      const relations = { ...prev.relations };
      if (choice.relationDelta) {
        relations[choice.relationDelta.personId] = clampStat(
          (relations[choice.relationDelta.personId] ?? 50) + choice.relationDelta.delta
        );
      }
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

      return {
        ...prev,
        stats: applyDelta(prev.stats, choice.statDelta),
        routeScores,
        relations,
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
    });
    pendingSnapshotReasonRef.current = 'DECISION_MADE';

    if (newAchTitle) {
      showToast('ACHIEVEMENT', newAchTitle, 'Milestone recorded in this timeline.');
    }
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
      runTemporalBoot('FINAL CARRIER LOCKED · 86.6 FM\nCOMPILING TIMELINE OUTCOME...', () => {
        setScreen('ending');
      });
      return;
    }
    if (episode.episodeNum === 5 && (episode.season === 1 || episode.season === 2)) {
      setInterludeSeason(episode.season);
      runTemporalBoot(`SEASON 0${episode.season} COMPLETE\nSHIFTING SEAM...`, () => {
        setScreen('interlude');
      });
      return;
    }
    const nextIdx = episode.index + 1;
    const nextEp = EPISODES[nextIdx];
    const yearChanged = nextEp.year !== episode.year;
    if (yearChanged) {
      runTemporalBoot(
        `TEMPORAL SHIFT // ${episode.year} → ${nextEp.year}\nLOCATION: ${nextEp.locationLabel.toUpperCase()}\nCARRIER: ${nextEp.frequencyCode}`,
        () => enterEpisode(nextIdx)
      );
    } else {
      enterEpisode(nextIdx);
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

  /* ---------------- SIGNAL_OS TERMINAL ---------------- */
  const handleTerminalCommand = (raw: string) => {
    const res = evaluateTerminalCommand({
      raw,
      state,
      episode,
      routeId: route.id,
      puzzleDifficulty: settings.puzzleDifficulty,
    });
    if (res.action === 'clear') {
      setState((p) => ({ ...p, terminalHistory: [res.reply] }));
      return;
    }
    if (res.action === 'exit') {
      setTerminalOpen(false);
      return;
    }
    if (res.sound === 'discovery') {
      soundEngine.playDiscovery(res.discoveryLabel ?? 'SignalOS Intercept');
    } else if (res.sound === 'pulse') {
      soundEngine.playPulse();
    } else if (res.sound === 'carrier') {
      soundEngine.playTone(866, 0.25, 'sine', 'signal', 0.14);
    }
    const willUnlockArcade = res.action === 'unlock_arcade';
    const willEarnTerminal = !state.unlockedAchievements.includes('ach_terminal');
    setState((p) => ({
      ...p,
      arcadeUnlocked: p.arcadeUnlocked || willUnlockArcade,
      unlockedAchievements: addAchievement(p.unlockedAchievements, 'ach_terminal'),
      terminalHistory: [...p.terminalHistory.slice(-40), `> ${raw}`, res.reply],
    }));
    if (willEarnTerminal) {
      showToast('ACHIEVEMENT', 'SignalOS Access', 'Milestone recorded in this timeline.');
    }
  };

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
      const maxStage = Math.max(prev.arcade.mazeMaxStage, mazeStage ?? 1);
      if (maxStage >= 2) badges.add('badge_maze');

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
          scores: nextScores,
          lastGame: gameId,
          gamesPlayed: prev.arcade.gamesPlayed + 1,
          badges: Array.from(badges),
          mazeMaxStage: maxStage,
        },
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
    setState(normalized);
    persistState(normalized);
    setPauseOpen(false);
    setScreen('game');
    setPanel('storyPanel');
    showToast('RECOVERED', `${snap.episodeCode} snapshot restored`, `${snap.reasonLabel} · ${snap.createdAtLabel}`);
  };

  const handleResetTimeline = () => {
    try {
      localStorage.removeItem('signal1986_state_v1');
      localStorage.removeItem('signal1986_slots_v1');
    } catch {
      // Ignore storage access restrictions (e.g. private browsing / sandboxed iframe)
    }
    void clearVaultStorage();
    setRecoverySnapshots([]);
    setSlots([null, null, null]);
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
    <div className="min-h-dvh overflow-x-clip bg-[#07090d] text-[#e6eaef]">
      <a href="#app" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] bg-[#d99b43] px-3 py-1.5 text-xs font-semibold text-[#07090d]">
        Skip to game
      </a>
      <div className="grain-overlay" aria-hidden="true" />
      <div className="scanline-overlay" aria-hidden="true" />

      {/* CLEAN 3-ZONE TOP BAR */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#1a222d] bg-[#07090d]/95 px-2.5 backdrop-blur-xs sm:gap-4 sm:px-6">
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
                className="inline-flex h-8 w-8 items-center justify-center border border-[#253040] bg-[#0c1118] font-mono text-[11px] text-[#cbd5e1] whitespace-nowrap hover:border-[#d99b43] hover:text-[#eab867] sm:h-auto sm:w-auto sm:gap-1.5 sm:px-2.5 sm:py-1.5"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden xl:inline text-[10px] text-[#667282]">⌘K</span>
              </button>
              <button
                type="button"
                onClick={() => setScratchpadOpen(true)}
                title="Investigator scratchpad (N)"
                aria-label="Open scratchpad"
                className={`inline-flex h-8 w-8 items-center justify-center border font-mono text-[11px] whitespace-nowrap transition-colors sm:h-auto sm:w-auto sm:gap-1.5 sm:px-2.5 sm:py-1.5 ${
                  state.playerNotes.trim()
                    ? 'border-[#3a4f52] bg-[#0a1417] text-[#9ee0d8] hover:border-[#5ba4a4]'
                    : 'border-[#253040] bg-[#0c1118] text-[#cbd5e1] hover:border-[#d99b43]'
                }`}
              >
                <NotebookPen className="h-3.5 w-3.5" />
                <span className="hidden xl:inline text-[10px] text-[#667282]">N</span>
              </button>
              <button
                type="button"
                onClick={() => setShortcutsOpen(true)}
                title="Keyboard shortcuts (?)"
                aria-label="Keyboard shortcuts"
                className="hidden sm:inline-flex items-center border border-[#253040] bg-[#0c1118] px-2 py-1.5 font-mono text-[11px] text-[#939fae] hover:border-[#d99b43] hover:text-[#f0f4f8]"
              >
                <Keyboard className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <button
            type="button"
            aria-pressed={settings.audioEnabled}
            aria-label={settings.audioEnabled ? 'Mute sound' : 'Enable sound'}
            onClick={() => updateSettings({ audioEnabled: !settings.audioEnabled })}
            className={`inline-flex h-8 w-8 items-center justify-center border font-mono text-[11px] whitespace-nowrap transition-colors sm:h-auto sm:w-auto sm:gap-1.5 sm:px-3 sm:py-1.5 ${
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
            onContinue={() => setRecapOpen(true)}
            onNewGame={() => setScreen('setup')}
            onOpenChapters={() => {
              setChapterReturnTo('landing');
              setScreen('chapterSelect');
            }}
            onOpenGallery={() => setScreen('gallery')}
            onOpenSettings={() => setLandingSettingsOpen(true)}
          />
        )}

        {screen === 'setup' && (
          <SetupScreen
            initialName={state.playerName}
            initialDifficulty={settings.puzzleDifficulty}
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
              enterEpisode(targetIdx);
              setScreen('game');
            }}
          />
        )}

        {screen === 'chapterSelect' && (
          <ChapterSelectScreen
            state={state}
            onEnterEpisode={(idx, useCp) => {
              enterEpisode(idx, useCp);
              setScreen('game');
            }}
            onBack={() => setScreen(chapterReturnTo === 'game' && state.started ? 'game' : 'landing')}
          />
        )}

        {screen === 'gallery' && (
          <EndingGalleryScreen state={state} onBack={() => setScreen('landing')} />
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
              playerName={state.playerName}
              returnLabel={`${episode.code} · ${episode.locationLabel}`}
              onRecordScore={handleRecordArcadeScore}
              onReturnToStory={() => setScreen('game')}
            />
          </Suspense>
        )}

        {/* ========================= ACTIVE GAME SCREEN ========================= */}
        {screen === 'game' && (
          <div
            className={`mx-auto flex max-w-[1600px] min-h-[calc(100dvh-56px)] pb-16 lg:pb-0 ${
              panel === 'storyPanel' && (settings.layoutMode ?? 'cockpit') !== 'feed'
                ? 'lg:h-[calc(100dvh-56px)] lg:overflow-hidden'
                : ''
            }`}
          >
            {/* Desktop Sidebar */}
            <aside
              className={`relative hidden lg:flex flex-col justify-between border-r border-[#1a222d] bg-[#090d13] transition-all duration-200 shrink-0 ${
                sidebarCollapsed ? 'w-[72px]' : 'w-[236px]'
              }`}
            >
              <div className="p-3 space-y-5">
                <div className="flex items-start justify-between gap-2 border-b border-[#161e29] pb-3 px-1">
                  {!sidebarCollapsed && (
                    <div className="min-w-0">
                      <span className="block font-mono text-[10px] tracking-widest text-[#d99b43]">
                        SEASON 0{episode.season}
                      </span>
                      <strong className="block truncate font-display text-xl text-[#f0f4f8]">
                        {SEASON_META[episode.season].title}
                      </strong>
                      <small className="font-mono text-[10px] text-[#667282]">
                        EPISODE 0{episode.episodeNum} · {episode.year}
                      </small>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setSidebarCollapsed((c) => !c)}
                    aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    className="border border-[#1f2733] p-1 text-[#939fae] hover:border-[#d99b43] hover:text-[#f0f4f8]"
                  >
                    {sidebarCollapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
                  </button>
                </div>

                {/* Primary Nav */}
                <nav className="space-y-1" aria-label="Game navigation">
                  {!sidebarCollapsed && (
                    <span className="block px-2 pb-1 font-mono text-[10px] tracking-widest text-[#586575]">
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
                        className={`relative flex w-full items-center justify-between gap-2.5 px-2.5 py-2.5 text-xs font-medium transition-colors ${
                          active
                            ? 'bg-[#161e2a] text-[#eab867] border border-[#2c3849]'
                            : 'text-[#9aa6b4] border border-transparent hover:bg-[#101620] hover:text-[#f0f4f8]'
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
                                  ? 'border-[#5ba4a4]/70 bg-[#0b2125] text-[#9ee8e1]'
                                  : 'border-[#d99b43]/75 bg-[#241a0a] text-[#f7dfad]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          ) : 'count' in item && item.count !== undefined ? (
                            <span className="font-mono text-[11px] tabular-nums text-[#667282]">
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
                    className={`flex w-full items-center gap-2.5 px-2.5 py-2.5 text-xs font-medium transition-colors ${
                      moreOpen
                        ? 'bg-[#161e2a] text-[#f0f4f8] border border-[#2c3849]'
                        : 'text-[#9aa6b4] border border-transparent hover:bg-[#101620] hover:text-[#f0f4f8]'
                    }`}
                  >
                    <MoreHorizontal className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span>More</span>}
                  </button>
                </nav>

                {/* Orbit Arcade Shortcut */}
                <div className="border-t border-[#161e29] pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (!state.arcadeUnlocked) {
                        setState((p) => ({ ...p, arcadeUnlocked: true }));
                        showToast('ORBIT ARCADE', 'Free Play activated', '8 cabinets ready — story state is preserved.');
                      }
                      setScreen('arcade');
                    }}
                    className="flex w-full items-center justify-between gap-2 border border-[#2b261c] bg-[#12100b] px-2.5 py-2.5 text-left transition-colors hover:border-[#d99b43]"
                    title="Orbit Arcade"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Gamepad2 className="h-4 w-4 shrink-0 text-[#d99b43]" />
                      {!sidebarCollapsed && (
                        <span className="truncate">
                          <strong className="block text-xs text-[#f0f4f8]">Orbit Arcade</strong>
                          <small className="block font-mono text-[10px] text-[#9fb0c2]">FREE PLAY · 8 GAMES</small>
                        </span>
                      )}
                    </span>
                    {!sidebarCollapsed && (
                      <span className="font-mono text-[10px] text-[#d99b43]">
                        {state.arcadeUnlocked ? 'OPEN' : 'TRY'}
                      </span>
                    )}
                  </button>
                </div>

                {/* Context Tools */}
                <div className="space-y-1 border-t border-[#161e29] pt-4">
                  {!sidebarCollapsed && (
                    <span className="block px-2 pb-1 font-mono text-[10px] tracking-widest text-[#586575]">
                      CONTEXT TOOLS
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setSearchOpen(true)}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-xs text-[#9aa6b4] hover:bg-[#101620] hover:text-[#f0f4f8]"
                    title="Search archive (Ctrl+K)"
                  >
                    <span className="flex items-center gap-2.5">
                      <Search className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span>Search</span>}
                    </span>
                    {!sidebarCollapsed && <span className="font-mono text-[10px] text-[#556272]">⌘K</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setScratchpadOpen(true)}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-xs text-[#9aa6b4] hover:bg-[#101620] hover:text-[#f0f4f8]"
                    title="Investigator Scratchpad (N)"
                  >
                    <span className="flex items-center gap-2.5">
                      <NotebookPen className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span>Scratchpad</span>}
                    </span>
                    {!sidebarCollapsed && <span className="font-mono text-[10px] text-[#556272]">N</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssistOpen(true)}
                    className="flex w-full items-center gap-2.5 px-2.5 py-2 text-xs text-[#9aa6b4] hover:bg-[#101620] hover:text-[#f0f4f8]"
                    title="Player Assist"
                  >
                    <HelpCircle className="h-4 w-4 shrink-0" />
                    {!sidebarCollapsed && <span>Assist</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTerminalOpen(true)}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-xs text-[#7cc2be] hover:bg-[#0d1c1f]"
                    title="SignalOS Terminal (`)"
                  >
                    <span className="flex items-center gap-2.5">
                      <Terminal className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span>Terminal</span>}
                    </span>
                    {!sidebarCollapsed && <span className="font-mono text-[10px] text-[#4c7977]">`</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShortcutsOpen(true)}
                    className="flex w-full items-center justify-between gap-2 px-2.5 py-2 text-xs text-[#9aa6b4] hover:bg-[#101620] hover:text-[#f0f4f8]"
                    title="Keyboard shortcuts (?)"
                  >
                    <span className="flex items-center gap-2.5">
                      <Keyboard className="h-4 w-4 shrink-0" />
                      {!sidebarCollapsed && <span>Shortcuts</span>}
                    </span>
                    {!sidebarCollapsed && <span className="font-mono text-[10px] text-[#556272]">?</span>}
                  </button>
                </div>
              </div>

              {/* Status Drawer Popover Trigger + Live Carrier Monitor at bottom of sidebar */}
              {!sidebarCollapsed && (
                <div className="border-t border-[#161e29] p-3 space-y-2.5">
                  <div className="border border-[#1a222d] bg-[#06090e] px-2.5 py-1.5 space-y-1">
                    <div className="flex items-center justify-between font-mono text-[10px] text-[#8c9bae] tabular-nums">
                      <span>{episode.frequencyCode}</span>
                      <span className={state.stats.paradox >= 28 ? 'text-[#c75a4a]' : 'text-[#5ba4a4]'}>
                        {episode.year}
                      </span>
                    </div>
                    <OscilloscopeCanvas
                      heightClass="h-7"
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
                    className="flex w-full items-center justify-between border border-[#1f2733] bg-[#0c1118] px-3 py-2 text-left hover:border-[#323e50]"
                  >
                    <div>
                      <span className="block font-mono text-[10px] text-[#8c9bae]">STATUS · {casePct}% CASE</span>
                      <strong className="font-mono text-xs text-[#eab867]">{route.id}</strong>
                    </div>
                    <ChevronDown className={`h-4 w-4 text-[#939fae] transition-transform ${statusOpen ? 'rotate-180' : ''}`} />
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
                        { id: 'achievementsPanel', label: `Achievements (${state.unlockedAchievements.length})`, sub: 'Unlocked milestones', icon: Trophy },
                        { id: 'endingsPanel', label: `Endings (${state.unlockedEndings.length}/6)`, sub: 'Known outcomes', icon: InfinityIcon },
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
              className={`relative flex-1 min-w-0 ${
                panel === 'storyPanel' && (settings.layoutMode ?? 'cockpit') !== 'feed'
                  ? 'px-3 py-2.5 sm:px-4 lg:flex lg:min-h-0 lg:flex-col lg:overflow-hidden lg:px-5 lg:py-3'
                  : 'px-4 py-5 sm:px-6 lg:px-8 lg:py-6'
              }`}
            >
              {/* System Unlock Banner */}
              {unlockBanner && (
                <div className="mb-3 shrink-0 flex flex-wrap items-center justify-between gap-3 border border-[#d99b43]/60 bg-[#15120b] px-4 py-2.5">
                  <div>
                    <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">NEW INVESTIGATION TOOL</span>
                    <strong className="block text-sm text-[#f0f4f8]">{unlockBanner.title}</strong>
                    <p className="text-xs text-[#cbd5e1]">{unlockBanner.text}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={unlockBanner.action} className="border border-[#d99b43] px-3.5 py-1.5 font-mono text-xs text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]">
                      Open
                    </button>
                    <button type="button" onClick={() => setUnlockBanner(null)} aria-label="Dismiss" className="p-1 text-[#939fae]">
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )}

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
                className={
                  panel === 'storyPanel' && (settings.layoutMode ?? 'cockpit') !== 'feed'
                    ? 'mx-auto w-full max-w-[1440px] lg:flex lg:min-h-0 lg:flex-1 lg:flex-col'
                    : panel === 'caseFilePanel' || panel === 'mapPanel'
                    ? 'mx-auto w-full max-w-[1220px]'
                    : 'mx-auto w-full max-w-[1040px]'
                }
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
                    hintDetail={settings.hintDetail}
                    puzzleDifficulty={settings.puzzleDifficulty}
                    voiceBroadcasts={settings.voiceBroadcasts}
                    layoutMode={settings.layoutMode ?? 'cockpit'}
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
                    onOpenTerminal={() => setTerminalOpen(true)}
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
                    onOpenTheories={() => selectPanel('caseFilePanel', 'theories')}
                    onOpenChapterSelect={() => {
                      setChapterReturnTo('game');
                      setScreen('chapterSelect');
                    }}
                    onClearPinned={() => setState((p) => ({ ...p, pinnedEvidence: [] }))}
                    onChangeRoom={(roomId) =>
                      setState((p) => ({
                        ...p,
                        currentRoomByEpisode: { ...p.currentRoomByEpisode, [episode.id]: roomId },
                      }))
                    }
                    onInspectHotspot={handleInspectHotspot}
                    onItemHotspotReaction={handleItemHotspotReaction}
                    onDialogueOption={handleDialogueOption}
                    onSetPersonTag={handleSetPersonTag}
                    onPuzzleAttempt={handlePuzzleAttempt}
                    onPuzzleSolve={() => handlePuzzleSolve(false)}
                    onReplayPuzzle={(targetDiff) => handleReplayPuzzle(episode.index, targetDiff)}
                    onCancelPuzzleReplay={handleCancelPuzzleReplay}
                    onCassetteComplete={(tapeId) => {
                      const willEarnCassette = !state.unlockedAchievements.includes('ach_cassette');
                      setState((p) => ({
                        ...p,
                        playedCassettes: p.playedCassettes.includes(tapeId) ? p.playedCassettes : [...p.playedCassettes, tapeId],
                        unlockedAchievements: addAchievement(p.unlockedAchievements, 'ach_cassette'),
                      }));
                      if (willEarnCassette) {
                        showToast('ACHIEVEMENT', 'Magnetic Ghost', 'Milestone recorded in this timeline.');
                      }
                    }}
                    onMakeDecision={handleMakeDecision}
                    onContinueNextEpisode={handleContinueNextEpisode}
                    onMessage={showToast}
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
                    onOpenTerminal={() => setTerminalOpen(true)}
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
                    onOpenArcade={() => setScreen('arcade')}
                    onOpenRadio={() => {
                      setPanel('storyPanel');
                      setRadioOpen(true);
                    }}
                    onOpenTerminal={() => setTerminalOpen(true)}
                    onInspectItem={handleInspectInventoryItem}
                    onUseItemInScene={handleUseItemInScene}
                  />
                )}

                {panel === 'timelinePanel' && <TimelinePanel state={state} />}
                {panel === 'relationsPanel' && (
                  <PeoplePanel state={state} onSetPersonTag={handleSetPersonTag} />
                )}
                {panel === 'journalPanel' && <JournalPanel state={state} />}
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
                <div className="safe-bottom-sheet fixed inset-x-0 z-40 max-h-[72dvh] space-y-3 overflow-y-auto cockpit-scroll border-t border-[#2c3849] bg-[#0c1118] p-3.5 lg:hidden">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-mono text-[11px] text-[#d99b43] sm:text-xs">CASEBOOK · PROGRESS · TOOLS</span>
                  <button type="button" onClick={() => setMobileMoreOpen(false)} aria-label="Close menu" className="shrink-0 p-1">
                    <X className="h-4 w-4 text-[#939fae]" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {(
                    [
                      ['timelinePanel', 'Timeline'],
                      ['relationsPanel', 'People'],
                      ['journalPanel', 'Journal'],
                      ['puzzleNotebookPanel', 'Puzzle Notebook'],
                      ['sideMissionsPanel', 'Side Missions'],
                      ['seasonPanel', 'Seasons'],
                      ['achievementsPanel', 'Achievements'],
                      ['endingsPanel', 'Endings'],
                    ] as [PanelId, string][]
                  ).map(([id, label]) => (
                    <button key={id} type="button" onClick={() => selectPanel(id)} className="border border-[#1f2733] bg-[#070a0f] py-2.5 px-3 text-left text-[#e6eaef]">
                      {label}
                    </button>
                  ))}
                  <button type="button" onClick={() => { setMobileMoreOpen(false); setScreen('arcade'); }} className="border border-[#d99b43]/50 bg-[#15120c] py-2.5 px-3 text-left text-[#eab867]">
                    Orbit Arcade
                  </button>
                  <button type="button" onClick={() => { setMobileMoreOpen(false); setStatusOpen(true); }} className="border border-[#1f2733] bg-[#070a0f] py-2.5 px-3 text-left text-[#e6eaef]">
                    Player Status
                  </button>
                  <button type="button" onClick={() => { setMobileMoreOpen(false); setSearchOpen(true); }} className="border border-[#1f2733] bg-[#070a0f] py-2.5 px-3 text-left text-[#e6eaef]">
                    Archive Search
                  </button>
                  <button type="button" onClick={() => { setMobileMoreOpen(false); setScratchpadOpen(true); }} className="border border-[#1f2733] bg-[#070a0f] py-2.5 px-3 text-left text-[#e6eaef]">
                    Scratchpad Notes
                  </button>
                  <button type="button" onClick={() => { setMobileMoreOpen(false); setAssistOpen(true); }} className="border border-[#1f2733] bg-[#070a0f] py-2.5 px-3 text-left text-[#e6eaef]">
                    Assist
                  </button>
                  <button type="button" onClick={() => { setMobileMoreOpen(false); setTerminalOpen(true); }} className="border border-[#264146] bg-[#071215] py-2.5 px-3 text-left text-[#7cc2be]">
                    Terminal
                  </button>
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
          className="fixed inset-0 z-40 bg-[#04060a]/85 backdrop-blur-xs"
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
            setScreen('arcade');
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
        />
      )}

      {terminalOpen && (
        <SignalOsOverlay
          episode={episode}
          history={state.terminalHistory}
          unlockedArcadeSecrets={state.unlockedArcadeSecrets}
          onRunCommand={handleTerminalCommand}
          onClose={() => setTerminalOpen(false)}
        />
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

      <OfflineIndicator />
      <PWAUpdateToast />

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

      {/* AUDIO CAPTION BAR */}
      {caption && settings.audioCaptions && (
        <div className="safe-bottom-toast pointer-events-none fixed left-1/2 z-[60] max-w-[calc(100vw-1.5rem)] -translate-x-1/2 truncate border border-[#2c3849] bg-[#070a0f]/95 px-3 py-1.5 font-mono text-[11px] text-[#cbd5e1] sm:px-4 sm:text-xs" role="status" aria-live="polite">
          <span className="mr-1.5 text-[#d99b43] sm:mr-2">♪</span>
          <span>{caption}</span>
        </div>
      )}

      {/* PINNED MINI-CASSETTE BAR (persists when browsing other panels or minimized) */}
      {screen === 'game' && bgTape && (panel !== 'storyPanel' || !cassetteOpen) && (
        <aside
          aria-label="Pinned cassette mini-player"
          className="safe-bottom-toast fixed inset-x-2.5 z-[55] flex items-center gap-2 border border-[#493b25] bg-[#0e1116]/96 px-2.5 py-2 shadow-xl backdrop-blur-xs sm:inset-x-auto sm:left-4 sm:max-w-xs sm:gap-2.5 sm:px-3"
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
              if ((settings.layoutMode ?? 'cockpit') !== 'feed') {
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

      {/* FEEDBACK TOAST */}
      {toast && (
        <div className="safe-bottom-toast fixed inset-x-3 z-[60] border border-[#d99b43]/70 bg-[#0c1118]/98 px-3.5 py-2.5 shadow-xl sm:inset-x-auto sm:right-4 sm:max-w-xs sm:px-4 sm:py-3" role="status" aria-live="polite">
          <span className="block font-mono text-[10px] tracking-widest text-[#d99b43]">{toast.type}</span>
          <strong className="block text-sm text-[#f0f4f8]">{toast.title}</strong>
          <span className="block text-xs text-[#939fae]">{toast.body}</span>
        </div>
      )}
    </div>
  );
}
