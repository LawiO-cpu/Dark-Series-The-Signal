import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { EPISODES } from '../../data/episodes';
import { ACHIEVEMENTS, EVIDENCE_NODES, INVENTORY_ITEMS, PEOPLE, THEORIES } from '../../data/world';
import { trackTelemetryEvent } from '../../telemetry/telemetryClient';
import { DIFFICULTY_META } from '../../data/puzzleLore';
import {
  EPISODE_CALLBACKS,
  EXTRA_DIALOGUE_OPTIONS,
  ITEM_HOTSPOT_INTERACTIONS,
  SECRET_ARCADE_CASSETTE,
} from '../../data/benchmarkEnrichments';
import {
  CAUSAL_ECHOES,
  HIDDEN_INK_DECALS,
  INVESTIGATOR_TAG_META,
  INVESTIGATOR_TAG_ORDER,
  PARADOX_STATIC_WHISPERS,
  PERSONAL_MEMORY_TAPES,
  SECOND_CYCLE_GHOST_NOTES,
  getOperatorSymmetryLine,
  type CassetteReverseSecret,
  type CausalEchoDef,
  type RadioStationDef,
} from '../../data/immersiveSystems';
import {
  getConfirmedInsightsForEpisode,
  getEvidenceLinkHook,
  type ActionableGuidance,
} from '../../data/guidanceSystems';
import {
  SECOND_CYCLE_SEASON_BRIEFS,
  getCycleTierInfo,
  getForesightChoiceStatus,
} from '../../data/secondCycleData';
import type { CaseFileTab } from '../panels/CaseFilePanel';
import type {
  AccessibilitySettings,
  AnomalyInvestigationAction,
  DialogueOption,
  DiscoveryEntry,
  EpisodeChoice,
  EpisodeDef,
  GameState,
  Hotspot,
  InvestigatorTag,
  LayoutMode,
  LocationArchetype,
  PuzzleDifficulty,
  YearKey,
} from '../../types/game';
import {
  ERA_TREATMENTS,
  getAmbientPropsForEpisode,
  getEnvironmentProfile,
  type AmbientPropDef,
} from '../../data/environmentConfig';
import type {
  EnvironmentalAnomalyDef,
  LocationMemoryShiftDef,
  PsychSequenceDef,
  TemporalEchoDef,
} from '../../data/psychologicalData';
import {
  computePsychologicalTension,
  evaluateSafetyGate,
  getAvailableSequenceForEpisode,
  getCharacterPsychMoment,
  getCharacterReactionToAnomaly,
  getEffectivePsychSettings,
  getNextAtmosphereIntervalMs,
  getPsychologicalState,
  selectNextAtmosphericEvent,
} from '../../logic/atmosphereDirector';
import { PerceptionOverlay } from '../psychological/PerceptionOverlay';
import { computeCaseResolution, computeRoute } from '../../state/gameReducer';
import {
  APPROACH_META,
  CHARACTER_PROFILES,
  EMOTION_META,
} from '../../data/characterIntelligence';
import {
  describeRelationship,
  getAvailableOptionalConvos,
  getCharacterState,
  getEncounteredStatements,
  getMemoryGreeting,
  inferDialogueApproach,
} from '../../logic/characterEngine';
import { SceneArt } from '../visuals/SceneArt';
import { SceneAtmosphere, type ScenePropStates } from '../visuals/SceneAtmosphere';
import { LocationIntroSlate } from '../visuals/CinematicTransitionOverlay';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import { OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import { PuzzleWorkbench, type PuzzleAssistRequest } from '../puzzles/PuzzleWorkbench';
import {
  CassettePlayerDeck,
  type CassettePlaybackInfo,
} from '../puzzles/CassettePlayerDeck';
import { PocketRadioDrawer } from '../puzzles/PocketRadioDrawer';
import { soundEngine } from '../../audio/soundEngine';
import {
  ArrowRight,
  Briefcase,
  Check,
  Columns2,
  Compass,
  Disc,
  FileSearch,
  Flashlight,
  HelpCircle,
  Link2,
  ListChecks,
  Lock,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pin,
  Radar,
  Radio,
  RotateCcw,
  ScrollText,
  Share2,
  Sparkles,
  Tag,
  Wrench,
  X,
} from 'lucide-react';

import { ExplorationStage } from '../exploration/ExplorationStage';
import type { ExplorationSavedPosition } from '../../types/exploration';
import type { PhotoCaptureEvaluationResult } from '../../data/fieldPhotography';

const EpisodeShareModal = lazy(() => import('../modals/EpisodeShareModal'));

type CockpitTab = 'scene' | 'talk' | 'puzzle' | 'decide';
type HudPopover = 'objectives' | 'guide' | 'paradox' | 'pinned' | null;

interface StoryPanelProps {
  state: GameState;
  episode: EpisodeDef;
  settings?: AccessibilitySettings;
  hintDetail: 'standard' | 'guided';
  puzzleDifficulty: PuzzleDifficulty;
  voiceBroadcasts: boolean;
  layoutMode?: LayoutMode;
  onChangeLayoutMode?: (mode: LayoutMode) => void;
  onToggleVoiceBroadcasts: (on: boolean) => void;
  onChangeDifficulty?: (difficulty: PuzzleDifficulty) => void;
  modalBlocked: boolean;
  pulseActive: boolean;
  cassetteOpen: boolean;
  radioOpen?: boolean;
  puzzleFocus: boolean;
  assistRequest?: PuzzleAssistRequest | null;
  onConsumeAssist?: () => void;
  scrollToPuzzleSignal?: number;
  onToggleCassette: (open: boolean) => void;
  onToggleRadio?: (open: boolean) => void;
  onLogRadioStation?: (station: RadioStationDef) => void;
  onDiscoverReverseSecret?: (secret: CassetteReverseSecret) => void;
  onCassettePlaybackChange?: (info: CassettePlaybackInfo | null) => void;
  onClaimCausalEcho?: (echo: CausalEchoDef) => void;
  onTapParadoxWhisper?: (episodeId: string) => void;
  onDismissOnboarding?: () => void;
  onOpenTerminal?: () => void;
  onTogglePuzzleFocus: (on: boolean) => void;
  onTriggerPulse: () => void;
  onOpenAssist: () => void;
  guidance?: ActionableGuidance;
  highlightedHotspotId?: string | null;
  storyTabRequest?: { tab: CockpitTab; seq: number } | null;
  onClearHighlight?: () => void;
  onOpenCaseFile: () => void;
  onOpenCaseTab?: (tab: CaseFileTab) => void;
  onOpenMapAt?: (locationId: string, year: YearKey) => void;
  onOpenInventory?: () => void;
  onOpenArcade?: () => void;
  onSaveExplorationPosition?: (episodeId: string, pos: ExplorationSavedPosition) => void;
  onMarkOpeningSeen?: (episodeId: string) => void;
  onSetPropState?: (episodeId: string, propKey: string, value: boolean) => void;
  onSaveFieldJournalNote?: (episodeId: string, note: string) => void;
  onCaptureFieldPhoto?: (result: PhotoCaptureEvaluationResult) => void;
  onOpenPhotoLab?: () => void;
  onOpenTheories: () => void;
  onOpenChapterSelect: () => void;
  onClearPinned: () => void;
  onChangeRoom: (roomId: string) => void;
  onInspectHotspot: (hs: Hotspot) => void;
  onItemHotspotReaction: (reactionId: string) => void;
  onDialogueOption: (option: DialogueOption) => void;
  onPresentEvidence?: (
    personId: string,
    targetId: string
  ) =>
    | {
        reply: string;
        matched: boolean;
        alreadyPresented: boolean;
        anachronism: boolean;
        contradictionTitle?: string;
      }
    | void;
  onAskOptionalConvo?: (defId: string) => void;
  onChallengeStatement?: (statementId: string) => void;
  onRemainSilent?: (personId: string) => void;
  onSetPersonTag?: (personId: string, tag: InvestigatorTag | null) => void;
  onPuzzleAttempt: (label: string, isCorrect?: boolean) => void;
  onPuzzleSolve: () => void;
  onReplayPuzzle: (targetDifficulty?: PuzzleDifficulty) => void;
  onCancelPuzzleReplay: () => void;
  onCassetteComplete: (tapeId: string) => void;
  onMakeDecision: (choice: EpisodeChoice) => void;
  onContinueNextEpisode: () => void;
  onMessage: (type: 'UPDATE' | 'ERROR' | 'SOLVED', title: string, body: string) => void;
  externalPreviewEvent?:
    | { kind: 'anomaly'; anomaly: EnvironmentalAnomalyDef }
    | { kind: 'echo'; echo: TemporalEchoDef }
    | { kind: 'silence' }
    | null;
  onConsumeExternalPreview?: () => void;
  memoryShift?: LocationMemoryShiftDef | null;
  onDismissMemoryShift?: () => void;
  onAnomalyTriggered?: (anomaly: EnvironmentalAnomalyDef, archetype: LocationArchetype) => void;
  onEchoTriggered?: (echo: TemporalEchoDef, archetype: LocationArchetype) => void;
  onSilenceTriggered?: (archetype: LocationArchetype) => void;
  onAnomalyAction?: (
    anomaly: EnvironmentalAnomalyDef,
    action: AnomalyInvestigationAction,
    archetype: LocationArchetype,
    personId?: string
  ) => void;
  onOpenDreamSequence?: (seq: PsychSequenceDef) => void;
  onDwellChange?: (
    sec: number,
    archetype: LocationArchetype,
    safety: { activePuzzle: boolean; evidenceInspection: boolean; mandatoryDialogueChoice: boolean }
  ) => void;
}

function checkDialogueOption(
  opt: DialogueOption,
  state: GameState,
  showDetailedStats = false
): { unlocked: boolean; isSpecial: boolean; badge?: string; lockReason?: string } {
  const isSpecial = !!(
    opt.requiresStat ||
    opt.requiresEvidenceId ||
    opt.requiresItemId ||
    opt.requiresRelation ||
    opt.isPresentEvidence
  );
  if (!isSpecial) return { unlocked: true, isSpecial: false };

  if (opt.requiresEvidenceId && !state.discoveredEvidence.includes(opt.requiresEvidenceId)) {
    const ev = EVIDENCE_NODES.find((e) => e.id === opt.requiresEvidenceId);
    return {
      unlocked: false,
      isSpecial: true,
      badge: opt.tag ?? 'PRESENT EVIDENCE',
      lockReason: `Requires evidence: ${ev?.title ?? opt.requiresEvidenceId}`,
    };
  }
  if (opt.requiresItemId && !state.inventory.includes(opt.requiresItemId)) {
    const it = INVENTORY_ITEMS.find((i) => i.id === opt.requiresItemId);
    return {
      unlocked: false,
      isSpecial: true,
      badge: opt.tag ?? 'PRESENT ITEM',
      lockReason: `Requires item: ${it?.name ?? opt.requiresItemId}`,
    };
  }
  if (opt.requiresStat) {
    const cur = state.stats[opt.requiresStat.stat] ?? 0;
    const label = opt.requiresStat.stat.toUpperCase();
    if (cur < opt.requiresStat.min) {
      return {
        unlocked: false,
        isSpecial: true,
        badge: `${label} ≥ ${opt.requiresStat.min}`,
        lockReason: `Requires ${label} ${opt.requiresStat.min}+ (current: ${cur})`,
      };
    }
    return {
      unlocked: true,
      isSpecial: true,
      badge: `${label} ${cur}/${opt.requiresStat.min}`,
    };
  }
  if (opt.requiresRelation) {
    const cur = state.relations[opt.requiresRelation.personId] ?? 50;
    const person = PEOPLE.find((p) => p.id === opt.requiresRelation!.personId);
    const shortName =
      person?.name.split(' ')[0].toUpperCase() ?? opt.requiresRelation.personId.toUpperCase();
    if (cur < opt.requiresRelation.min) {
      return {
        unlocked: false,
        isSpecial: true,
        badge: showDetailedStats
          ? `${shortName} TRUST ≥ ${opt.requiresRelation.min}`
          : `${shortName} · STRONGER TRUST`,
        lockReason: showDetailedStats
          ? `Requires ${person?.name ?? shortName} trust ${opt.requiresRelation.min}+ (current: ${cur})`
          : `${person?.name ?? shortName} is not comfortable opening up about this yet.`,
      };
    }
    return {
      unlocked: true,
      isSpecial: true,
      badge: showDetailedStats ? `${shortName} TRUST ${cur}` : `${shortName} · TRUSTED`,
    };
  }
  return {
    unlocked: true,
    isSpecial: true,
    badge: opt.tag ?? (opt.requiresItemId ? 'PRESENT ITEM' : 'PRESENT EVIDENCE'),
  };
}

export function StoryPanel({
  state,
  episode,
  settings,
  hintDetail,
  puzzleDifficulty,
  voiceBroadcasts,
  layoutMode = 'cinematic',
  onChangeLayoutMode,
  onToggleVoiceBroadcasts,
  onChangeDifficulty,
  modalBlocked,
  pulseActive,
  cassetteOpen,
  radioOpen = false,
  puzzleFocus,
  assistRequest = null,
  onConsumeAssist,
  scrollToPuzzleSignal = 0,
  onToggleCassette,
  onToggleRadio,
  onLogRadioStation,
  onDiscoverReverseSecret,
  onCassettePlaybackChange,
  onClaimCausalEcho,
  onTapParadoxWhisper,
  onDismissOnboarding,
  onOpenTerminal,
  onTogglePuzzleFocus,
  onTriggerPulse,
  onOpenAssist,
  guidance,
  highlightedHotspotId = null,
  storyTabRequest = null,
  onClearHighlight,
  onOpenCaseFile,
  onOpenCaseTab,
  onOpenMapAt,
  onOpenInventory,
  onOpenArcade,
  onSaveExplorationPosition,
  onMarkOpeningSeen,
  onSetPropState,
  onSaveFieldJournalNote,
  onCaptureFieldPhoto,
  onOpenPhotoLab,
  onOpenTheories,
  onOpenChapterSelect,
  onClearPinned,
  onChangeRoom,
  onInspectHotspot,
  onItemHotspotReaction,
  onDialogueOption,
  onPresentEvidence,
  onAskOptionalConvo,
  onChallengeStatement,
  onRemainSilent,
  onSetPersonTag,
  onPuzzleAttempt,
  onPuzzleSolve,
  onReplayPuzzle,
  onCancelPuzzleReplay,
  onCassetteComplete,
  onMakeDecision,
  onContinueNextEpisode,
  onMessage,
  externalPreviewEvent = null,
  onConsumeExternalPreview,
  memoryShift = null,
  onDismissMemoryShift,
  onAnomalyTriggered,
  onEchoTriggered,
  onSilenceTriggered,
  onAnomalyAction,
  onOpenDreamSequence,
  onDwellChange,
}: StoryPanelProps) {
  const isCinematic = layoutMode === 'cinematic';
  const isCockpit = layoutMode === 'cockpit';
  const canReplayS1E1Opening =
    episode.id === 's1e1' && Boolean(state.exploration?.openingSeenByEpisode?.s1e1);
  const [replayOpeningSeq, setReplayOpeningSeq] = useState(0);

  const handleReplayOpening = () => {
    if (!canReplayS1E1Opening) return;
    if (!isCinematic && onChangeLayoutMode) {
      onChangeLayoutMode('cinematic');
    }
    setReplayOpeningSeq((n) => n + 1);
  };

  const [flashlightOn, setFlashlightOn] = useState(false);
  const [lastDialogueOptionId, setLastDialogueOptionId] = useState<string | null>(null);
  const [presentEvidenceState, setPresentEvidenceState] = useState<{
    seq: number;
    tone: 'match' | 'guarded' | 'anachronism';
  } | null>(null);
  const [radioFreqMhz, setRadioFreqMhz] = useState<number>(86.6);
  const beamRef = useRef<{ x: number; y: number }>({ x: 50, y: 50 });
  const parallaxRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const stageViewportRef = useRef<HTMLDivElement | null>(null);
  const cameraParallaxRef = useRef<HTMLDivElement | null>(null);
  const pointerRafRef = useRef<number | null>(null);
  const [activeDiscovery, setActiveDiscovery] = useState<DiscoveryEntry | null>(null);
  const [showRecent, setShowRecent] = useState(false);
  const [showTranscript, setShowTranscript] = useState(false);
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [sceneToast, setSceneToast] = useState<{ type: string; title: string } | null>(null);
  const [activeTab, setActiveTab] = useState<CockpitTab>('scene');
  const [hudPopover, setHudPopover] = useState<HudPopover>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareInitialTab, setShareInitialTab] = useState<'studio' | 'replay'>('studio');
  const [shareCapturedPhoto, setShareCapturedPhoto] = useState<{
    dataUrl: string;
    label?: string;
    roomName?: string;
    colorGrade?: import('../../logic/shareStudioEngine').ShareColorGradeId;
  } | null>(null);
  const [tagPickerOpen, setTagPickerOpen] = useState(false);
  const [evidenceDrawerOpen, setEvidenceDrawerOpen] = useState(false);
  const [conversationPaused, setConversationPaused] = useState(false);
  const [liveFeedback, setLiveFeedback] = useState<{
    speaker: string;
    badge: string;
    text: string;
    note?: string;
    tone: 'neutral' | 'match' | 'warn' | 'anachronism';
  } | null>(null);
  const [typedLen, setTypedLen] = useState<number>(9999);

  // Cinematic camera, interactive ambient props, location intro slate & rare anomalies
  const [cameraFocus, setCameraFocus] = useState<{ x: number; y: number } | null>(null);
  const [cameraShaking, setCameraShaking] = useState(false);
  const [showLocationSlate, setShowLocationSlate] = useState(true);
  const [localPropStates, setLocalPropStates] = useState<ScenePropStates>({});
  const propStates: ScenePropStates = useMemo(() => {
    const saved = state.exploration?.propStatesByEpisode?.[episode.id];
    if (!saved) return localPropStates;
    return { ...localPropStates, ...saved };
  }, [state.exploration?.propStatesByEpisode, episode.id, localPropStates]);
  const [activePropNote, setActivePropNote] = useState<{ prop: AmbientPropDef; toggledOn: boolean } | null>(null);
  const [activeAnomaly, setActiveAnomaly] = useState<EnvironmentalAnomalyDef | null>(null);
  const [activeEcho, setActiveEcho] = useState<TemporalEchoDef | null>(null);
  const [activeSilenceCaption, setActiveSilenceCaption] = useState<string | null>(null);
  const [previewEventMode, setPreviewEventMode] = useState<boolean>(false);
  const [dwellSeconds, setDwellSeconds] = useState<number>(0);
  const [tabHidden, setTabHidden] = useState<boolean>(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
  );
  const [silhouetteDismissed, setSilhouetteDismissed] = useState(false);

  const sceneToastTimerRef = useRef<number | null>(null);
  const cameraFocusTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const slateTimerRef = useRef<number | null>(null);
  const anomalyTimerRef = useRef<number | null>(null);
  const lastEventRefId = useRef<string | null>(null);
  const swipeStartXRef = useRef<number | null>(null);
  const swipeStartYRef = useRef<number | null>(null);

  const investigateRef = useRef<HTMLElement | null>(null);
  const puzzleRef = useRef<HTMLElement | null>(null);
  const decisionRef = useRef<HTMLElement | null>(null);
  const cockpitBodyRef = useRef<HTMLDivElement | null>(null);

  const pendingOutcome = state.pendingOutcomeEpisodeId === episode.id;

  const cinematicCameraOn = (settings?.cinematicCamera ?? true) && !(settings?.reducedMotion ?? false);
  const cameraShakeOn = (settings?.cameraShake ?? true) && !(settings?.reducedMotion ?? false);
  const letterboxOn = settings?.letterboxing ?? true;
  const captionsOn = settings?.audioCaptions ?? true;

  // Lock camera completely during puzzle solving, dialogue, reading modals, or reduced motion
  const cameraLocked =
    modalBlocked ||
    puzzleFocus ||
    !cinematicCameraOn ||
    (isCockpit && (activeTab === 'talk' || activeTab === 'puzzle'));

  const triggerMicroShake = () => {
    if (!cameraShakeOn || cameraLocked) return;
    setCameraShaking(true);
    if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = window.setTimeout(() => {
      setCameraShaking(false);
      shakeTimerRef.current = null;
    }, 390);
  };

  // Reset transient visual & cockpit tab state when changing episodes
  useEffect(() => {
    setActiveDiscovery(null);
    setShowRecent(false);
    setLastReply(null);
    setLastDialogueOptionId(null);
    setLiveFeedback(null);
    setEvidenceDrawerOpen(false);
    setConversationPaused(false);
    setSceneToast(null);
    setActiveTab('scene');
    setHudPopover(null);
    setCameraFocus(null);
    setActivePropNote(null);
    setLocalPropStates({});
    setActiveAnomaly(null);
    setSilhouetteDismissed(false);
    if (sceneToastTimerRef.current !== null) {
      window.clearTimeout(sceneToastTimerRef.current);
      sceneToastTimerRef.current = null;
    }
    if (cameraFocusTimerRef.current !== null) {
      window.clearTimeout(cameraFocusTimerRef.current);
      cameraFocusTimerRef.current = null;
    }
    return () => {
      if (pointerRafRef.current !== null) {
        window.cancelAnimationFrame(pointerRafRef.current);
        pointerRafRef.current = null;
      }
    };
  }, [episode.id]);

  const flushPointerVisuals = () => {
    if (pointerRafRef.current !== null) return;
    pointerRafRef.current = window.requestAnimationFrame(() => {
      pointerRafRef.current = null;
      const stageEl = stageViewportRef.current;
      if (stageEl) {
        stageEl.style.setProperty('--beam-x', `${beamRef.current.x.toFixed(2)}%`);
        stageEl.style.setProperty('--beam-y', `${beamRef.current.y.toFixed(2)}%`);
      }
      const panEl = cameraParallaxRef.current;
      if (panEl) {
        panEl.style.transform = `translate3d(${parallaxRef.current.x.toFixed(2)}px, ${parallaxRef.current.y.toFixed(2)}px, 0)`;
      }
    });
  };

  // Show crisp LocationIntroSlate briefly when arriving in a new episode or sub-room
  const activeRoomKey = state.currentRoomByEpisode[episode.id] ?? episode.rooms[0]?.id ?? '';
  useEffect(() => {
    setActivePropNote(null);
    setActiveAnomaly(null);
    setShowLocationSlate(true);
    if (slateTimerRef.current !== null) window.clearTimeout(slateTimerRef.current);
    slateTimerRef.current = window.setTimeout(() => {
      setShowLocationSlate(false);
      slateTimerRef.current = null;
    }, 2800);
  }, [episode.id, activeRoomKey]);

  const envProfile = useMemo(
    () =>
      getEnvironmentProfile(
        episode.id,
        episode.locationId,
        episode.year,
        activeRoomKey,
        activeAnomaly?.visualKind === 'era_bleed_2052' ? 2052 : null
      ),
    [episode.id, episode.locationId, episode.year, activeRoomKey, activeAnomaly?.visualKind]
  );

  const eraTreatment = ERA_TREATMENTS[envProfile.era];
  const ambientProps = useMemo(
    () => getAmbientPropsForEpisode(episode.id, activeRoomKey),
    [episode.id, activeRoomKey]
  );

  const psychState = useMemo(() => getPsychologicalState(state), [state]);
  const currentTension = useMemo(
    () => computePsychologicalTension(state, episode, dwellSeconds, settings),
    [dwellSeconds, episode, settings, state]
  );
  const milestoneSequence = useMemo(
    () => getAvailableSequenceForEpisode(state, episode, settings),
    [episode, settings, state]
  );

  // Suspend atmospheric processing when browser tab is inactive
  useEffect(() => {
    const onVis = () => setTabHidden(document.visibilityState === 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Reset dwell timer & transient overlays on episode/room change
  useEffect(() => {
    setDwellSeconds(0);
    setActiveAnomaly(null);
    setActiveEcho(null);
    setActiveSilenceCaption(null);
    setPreviewEventMode(false);
  }, [episode.id, activeRoomKey]);

  // Increment dwell counter while actively exploring (every 5s to keep renders light)
  useEffect(() => {
    if (tabHidden || modalBlocked) return;
    const id = window.setInterval(() => {
      setDwellSeconds((s) => s + 5);
    }, 5000);
    return () => window.clearInterval(id);
  }, [modalBlocked, tabHidden]);

  const activePuzzleGate = puzzleFocus || (isCockpit && activeTab === 'puzzle');
  const evidenceInspectGate = Boolean(activeDiscovery || activePropNote);
  const mandatoryChoiceGate = isCockpit && activeTab === 'decide';

  useEffect(() => {
    onDwellChange?.(dwellSeconds, envProfile.archetype, {
      activePuzzle: activePuzzleGate,
      evidenceInspection: evidenceInspectGate,
      mandatoryDialogueChoice: mandatoryChoiceGate,
    });
  }, [
    activePuzzleGate,
    dwellSeconds,
    envProfile.archetype,
    evidenceInspectGate,
    mandatoryChoiceGate,
    onDwellChange,
  ]);

  const psychStateRef = useRef(state);
  psychStateRef.current = state;
  const psychSettingsRef = useRef(settings);
  psychSettingsRef.current = settings;
  const psychEpisodeRef = useRef(episode);
  psychEpisodeRef.current = episode;
  const dwellSecondsRef = useRef(dwellSeconds);
  dwellSecondsRef.current = dwellSeconds;
  const onConsumeExternalPreviewRef = useRef(onConsumeExternalPreview);
  onConsumeExternalPreviewRef.current = onConsumeExternalPreview;
  const onAnomalyTriggeredRef = useRef(onAnomalyTriggered);
  onAnomalyTriggeredRef.current = onAnomalyTriggered;
  const onEchoTriggeredRef = useRef(onEchoTriggered);
  onEchoTriggeredRef.current = onEchoTriggered;
  const onSilenceTriggeredRef = useRef(onSilenceTriggered);
  onSilenceTriggeredRef.current = onSilenceTriggered;

  // Consume isolated debug-panel previews without modifying production saves/evidence
  useEffect(() => {
    if (!externalPreviewEvent) return;
    const eff = getEffectivePsychSettings(psychSettingsRef.current);
    if (anomalyTimerRef.current !== null) window.clearTimeout(anomalyTimerRef.current);
    setPreviewEventMode(true);
    setActiveAnomaly(null);
    setActiveEcho(null);
    setActiveSilenceCaption(null);
    if (externalPreviewEvent.kind === 'anomaly') {
      const a = externalPreviewEvent.anomaly;
      setSilhouetteDismissed(false);
      setActiveAnomaly(a);
      if (a.silenceDipMs) soundEngine.triggerAtmosphericSilence(a.silenceDipMs, 1100);
      soundEngine.playPsychologicalLayer(a.audioCue, {
        pan: a.stereoPan,
        intensity01: eff.audioGainScale,
        caption: eff.audioCaptions ? a.audioCaption : undefined,
        allowSudden: eff.toggles.suddenSounds,
        allowLowFreq: eff.toggles.lowFrequencyAudio,
      });
      anomalyTimerRef.current = window.setTimeout(() => {
        setActiveAnomaly(null);
        setPreviewEventMode(false);
      }, Math.max(a.durationMs, 9000));
    } else if (externalPreviewEvent.kind === 'echo') {
      const ec = externalPreviewEvent.echo;
      setActiveEcho(ec);
      soundEngine.playPsychologicalLayer(ec.audioCue, {
        intensity01: eff.audioGainScale * 0.85,
        caption: eff.audioCaptions ? ec.audioCaption : undefined,
        allowLowFreq: eff.toggles.lowFrequencyAudio,
      });
      anomalyTimerRef.current = window.setTimeout(() => {
        setActiveEcho(null);
        setPreviewEventMode(false);
      }, ec.durationMs + 2500);
    } else if (externalPreviewEvent.kind === 'silence') {
      const cap = 'Ambient sound drops into deliberate stillness—nothing follows.';
      setActiveSilenceCaption(cap);
      soundEngine.triggerAtmosphericSilence(3400, 1400, eff.audioCaptions ? cap : undefined);
      anomalyTimerRef.current = window.setTimeout(() => {
        setActiveSilenceCaption(null);
        setPreviewEventMode(false);
      }, 4600);
    }
    onConsumeExternalPreviewRef.current?.();
  }, [externalPreviewEvent]);

  // Central Atmosphere Director: schedules contextual anomalies, temporal echoes, or pure silence
  useEffect(() => {
    const gate = evaluateSafetyGate({
      activePuzzle: activePuzzleGate,
      evidenceInspection: evidenceInspectGate,
      mandatoryDialogueChoice: mandatoryChoiceGate,
      activeArcadeGameplay: false,
      saving: false,
      loading: false,
      settingsOpen: modalBlocked,
      transitioning: false,
      tabHidden,
      paused: modalBlocked,
      sequenceActive: false,
    });

    if (!gate.allowed || (isCockpit && activeTab !== 'scene')) {
      if (!previewEventMode) {
        setActiveAnomaly((prev) => (prev ? null : prev));
        setActiveEcho((prev) => (prev ? null : prev));
        setActiveSilenceCaption((prev) => (prev ? null : prev));
      }
      return;
    }

    if (activeAnomaly || activeEcho || activeSilenceCaption) return;

    const curSettings = psychSettingsRef.current;
    const eff = getEffectivePsychSettings(curSettings);
    if (!eff.toggles.optionalAnomalies) return;

    const baseDelay = getNextAtmosphereIntervalMs(currentTension.level, curSettings);
    const delayMs = baseDelay + Math.floor(Math.random() * 14000);

    const schedule = window.setTimeout(() => {
      const latestSettings = psychSettingsRef.current;
      const latestEff = getEffectivePsychSettings(latestSettings);
      const picked = selectNextAtmosphericEvent({
        state: psychStateRef.current,
        episode: psychEpisodeRef.current,
        archetype: envProfile.archetype,
        settings: latestSettings,
        dwellSeconds: dwellSecondsRef.current,
        lastRefId: lastEventRefId.current,
      });
      if (!picked) return;
      setPreviewEventMode(false);
      if (anomalyTimerRef.current !== null) window.clearTimeout(anomalyTimerRef.current);

      if (picked.kind === 'silence') {
        lastEventRefId.current = 'pure_silence';
        setActiveSilenceCaption(latestEff.audioCaptions ? picked.caption : null);
        soundEngine.triggerAtmosphericSilence(
          picked.holdMs,
          1400,
          latestEff.audioCaptions ? picked.caption : undefined
        );
        onSilenceTriggeredRef.current?.(envProfile.archetype);
        anomalyTimerRef.current = window.setTimeout(() => {
          setActiveSilenceCaption(null);
          anomalyTimerRef.current = null;
        }, picked.holdMs + 1000);
        return;
      }

      if (picked.kind === 'echo') {
        lastEventRefId.current = picked.echo.id;
        setActiveEcho(picked.echo);
        soundEngine.playPsychologicalLayer(picked.echo.audioCue, {
          intensity01: latestEff.audioGainScale * 0.85,
          caption: latestEff.audioCaptions ? picked.echo.audioCaption : undefined,
          allowLowFreq: latestEff.toggles.lowFrequencyAudio,
        });
        onEchoTriggeredRef.current?.(picked.echo, envProfile.archetype);
        anomalyTimerRef.current = window.setTimeout(() => {
          setActiveEcho(null);
          anomalyTimerRef.current = null;
        }, picked.echo.durationMs + 2200);
        return;
      }

      const anom = picked.anomaly;
      lastEventRefId.current = anom.id;
      setSilhouetteDismissed(false);
      setActiveAnomaly(anom);
      if (anom.silenceDipMs) {
        soundEngine.triggerAtmosphericSilence(anom.silenceDipMs, 1200);
      }
      soundEngine.playPsychologicalLayer(anom.audioCue, {
        pan: anom.stereoPan,
        intensity01: latestEff.audioGainScale,
        caption: latestEff.audioCaptions ? anom.audioCaption : undefined,
        allowSudden: latestEff.toggles.suddenSounds,
        allowLowFreq: latestEff.toggles.lowFrequencyAudio,
      });
      onAnomalyTriggeredRef.current?.(anom, envProfile.archetype);
      // Give players comfortable time to read/click investigation buttons on investigable anomalies
      const stayMs = anom.investigable ? Math.max(anom.durationMs, 11500) : anom.durationMs;
      anomalyTimerRef.current = window.setTimeout(() => {
        setActiveAnomaly(null);
        anomalyTimerRef.current = null;
      }, stayMs);
    }, delayMs);

    return () => {
      window.clearTimeout(schedule);
    };
  }, [
    activeAnomaly,
    activeEcho,
    activePuzzleGate,
    activeSilenceCaption,
    activeTab,
    currentTension.level,
    envProfile.archetype,
    episode.id,
    evidenceInspectGate,
    isCockpit,
    mandatoryChoiceGate,
    modalBlocked,
    previewEventMode,
    tabHidden,
  ]);

  useEffect(() => {
    return () => {
      if (sceneToastTimerRef.current !== null) window.clearTimeout(sceneToastTimerRef.current);
      if (cameraFocusTimerRef.current !== null) window.clearTimeout(cameraFocusTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      if (slateTimerRef.current !== null) window.clearTimeout(slateTimerRef.current);
      if (anomalyTimerRef.current !== null) window.clearTimeout(anomalyTimerRef.current);
    };
  }, []);

  // Scroll or jump to puzzle workbench when requested from Puzzle Notebook
  useEffect(() => {
    if (scrollToPuzzleSignal === 0) return;
    if (isCockpit) {
      setActiveTab('puzzle');
      return;
    }
    const t = window.setTimeout(() => {
      puzzleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    return () => window.clearTimeout(t);
  }, [scrollToPuzzleSignal, isCockpit]);

  // Keep puzzle tab active when entering Focus mode
  useEffect(() => {
    if (puzzleFocus && isCockpit) {
      setActiveTab('puzzle');
    }
  }, [puzzleFocus, isCockpit]);

  // Auto-surface Decide tab once an episode decision locks in
  useEffect(() => {
    if (pendingOutcome && isCockpit) {
      setActiveTab('decide');
    }
  }, [pendingOutcome, isCockpit]);

  // Honor external cockpit tab jump requests (e.g. Inventory "Present in Talk" / "Use in Scene")
  useEffect(() => {
    if (!storyTabRequest) return;
    if (isCockpit) {
      setActiveTab(storyTabRequest.tab);
    }
  }, [storyTabRequest, isCockpit]);

  // Scroll cockpit tab body back to top on tab switch
  useEffect(() => {
    if (isCockpit && cockpitBodyRef.current) {
      cockpitBodyRef.current.scrollTop = 0;
    }
  }, [activeTab, isCockpit]);

  // All cassettes unlocked through current progress + secret Orbit Arcade Tape Z
  const availableTapes = useMemo(() => {
    const base = EPISODES.filter(
      (ep) =>
        ep.cassette &&
        (ep.index <= state.highestEpisodeIndex || state.playedCassettes.includes(ep.cassette.id))
    ).map((ep) => ({ episodeCode: ep.code, tape: ep.cassette! }));
    if (
      state.unlockedArcadeSecrets.includes('sec_arcade_any') ||
      state.playedCassettes.includes(SECRET_ARCADE_CASSETTE.id)
    ) {
      base.push({ episodeCode: 'ORBIT', tape: SECRET_ARCADE_CASSETTE });
    }
    return base;
  }, [state.highestEpisodeIndex, state.playedCassettes, state.unlockedArcadeSecrets]);

  // Past-choice callbacks reacting to earlier decisions in this timeline
  const activeCallbacks = useMemo(() => {
    const picked = new Set(Object.values(state.episodeDecisions));
    return EPISODE_CALLBACKS.filter((cb) => cb.episodeId === episode.id && picked.has(cb.choiceId));
  }, [episode.id, state.episodeDecisions]);

  // Unlocked Personal "Missing 02:12" memory tapes
  const personalTapes = useMemo(
    () =>
      PERSONAL_MEMORY_TAPES.filter(
        (pt) =>
          state.highestEpisodeIndex >= pt.unlockEpisodeIndex ||
          state.playedCassettes.includes(pt.tape.id)
      ),
    [state.highestEpisodeIndex, state.playedCassettes]
  );

  // Cross-era physical causal echoes triggered by earlier player choices
  const activeCausalEchoes = useMemo(() => {
    const currentDecisions = new Set(Object.values(state.episodeDecisions));
    return CAUSAL_ECHOES.filter(
      (ce) =>
        ce.targetEpisodeId === episode.id &&
        (state.visitedChoiceIds.includes(ce.triggerChoiceId) ||
          currentDecisions.has(ce.triggerChoiceId))
    );
  }, [episode.id, state.visitedChoiceIds, state.episodeDecisions]);

  // UV / Flashlight hidden-ink chalk & phosphor decals for this episode
  const hiddenInkDecals = HIDDEN_INK_DECALS[episode.id] ?? [];

  // NG+ Second Cycle Ghost Note left by player's prior completed timeline
  const cycleTier = getCycleTierInfo(state);
  const ghostNote = cycleTier.isSecondCycle
    ? SECOND_CYCLE_GHOST_NOTES[episode.id] ?? null
    : null;
  const seasonCycleBrief = cycleTier.isSecondCycle
    ? SECOND_CYCLE_SEASON_BRIEFS[episode.season]
    : null;
  const showForesight =
    cycleTier.isSecondCycle && (state.secondCyclePerks?.foresightBadges ?? true);

  // The Operator's reactive symmetry line on late-Season 3 episodes
  const operatorSymmetryLine =
    episode.id === 's3e4' || episode.id === 's3e5' ? getOperatorSymmetryLine(state) : null;

  // High-Paradox static echo whisper for current episode
  const paradoxWhisper = PARADOX_STATIC_WHISPERS[episode.id];
  const paradoxWhisperRevealed = (state.paradoxWhispersUsed ?? []).includes(episode.id);

  const currentRoomId = state.currentRoomByEpisode[episode.id] ?? episode.rooms[0]?.id ?? 'default';
  const inspected = state.inspectedHotspots[episode.id] ?? [];
  const totalHotspots = episode.hotspots.length;
  const roomHotspots = episode.hotspots.filter((h) => !h.roomId || h.roomId === currentRoomId);

  // Inventory tool reactions available for already-inspected hotspots in this room
  const roomToolReactions = useMemo(() => {
    const roomHsIds = new Set(roomHotspots.map((h) => h.id));
    return ITEM_HOTSPOT_INTERACTIONS.filter(
      (ix) =>
        ix.episodeId === episode.id &&
        roomHsIds.has(ix.hotspotId) &&
        inspected.includes(ix.hotspotId) &&
        state.inventory.includes(ix.itemId)
    );
  }, [episode.id, roomHotspots, inspected, state.inventory]);

  const puzzleProg = state.puzzleState[episode.puzzle.id] ?? {
    encountered: true,
    solved: false,
    skipped: false,
    attempts: [],
    assistTierUsed: 0,
    discoveredClues: [],
  };

  const hasDialogue = !!episode.dialogue && episode.dialogue.length > 0;
  const dialogueFinished = !hasDialogue || !!state.dialogueDone[episode.id];
  const dialogueIdx = state.dialogueIndexByEpisode[episode.id] ?? 0;
  const activeDialogueNode = hasDialogue && !dialogueFinished ? episode.dialogue![dialogueIdx] : null;
  const effectiveDialogueOptions = useMemo(() => {
    if (!activeDialogueNode) return [];
    const extras = EXTRA_DIALOGUE_OPTIONS[`${episode.id}:${dialogueIdx}`] ?? [];
    return [...activeDialogueNode.options, ...extras];
  }, [activeDialogueNode, episode.id, dialogueIdx]);
  const transcript = state.dialogueTranscripts[episode.id] ?? [];
  const typewriterEnabled =
    (settings?.typewriterDialogue ?? true) && !(settings?.reducedMotion ?? false);
  const showDetailedRelStats = settings?.showDetailedRelationshipStats ?? false;

  useEffect(() => {
    setConversationPaused(false);
    if (!activeDialogueNode) {
      setTypedLen(9999);
      return;
    }
    const total = activeDialogueNode.text.length;
    if (!typewriterEnabled) {
      setTypedLen(total);
      return;
    }
    setTypedLen(0);
    const id = window.setInterval(() => {
      setTypedLen((prev) => {
        if (prev >= total) {
          window.clearInterval(id);
          return total;
        }
        return Math.min(total, prev + 3);
      });
    }, 18);
    return () => window.clearInterval(id);
  }, [activeDialogueNode?.id, activeDialogueNode?.text, typewriterEnabled]);

  const resolvedTab: CockpitTab = !hasDialogue && activeTab === 'talk' ? 'scene' : activeTab;

  const decisionReady = inspected.length >= episode.minInspectToDecide && puzzleProg.solved;
  const chosenChoiceId = state.episodeDecisions[episode.id];
  const chosenChoice = episode.choices.find((c) => c.id === chosenChoiceId);

  // Objective checklist count
  const objectives = useMemo(() => {
    const list: { label: string; done: boolean }[] = [
      {
        label: `Inspect scene clues (${Math.min(inspected.length, episode.minInspectToDecide)}/${episode.minInspectToDecide})`,
        done: inspected.length >= episode.minInspectToDecide,
      },
    ];
    if (hasDialogue) {
      list.push({
        label: `Speak with ${episode.dialogue![0].speaker}`,
        done: dialogueFinished,
      });
    }
    list.push({
      label: `Resolve ${episode.puzzle.title}`,
      done: puzzleProg.solved,
    });
    list.push({
      label: 'Make the episode decision',
      done: !!chosenChoiceId,
    });
    return list;
  }, [inspected.length, episode, hasDialogue, dialogueFinished, puzzleProg.solved, chosenChoiceId]);

  const completedObj = objectives.filter((o) => o.done).length;

  // Determine current 4-step flow stage
  const flowStage: 'orient' | 'investigate' | 'resolve' | 'decide' =
    inspected.length === 0
      ? 'orient'
      : inspected.length < episode.minInspectToDecide
      ? 'investigate'
      : !puzzleProg.solved
      ? 'resolve'
      : 'decide';

  const EPISODE_OBJECTIVE_COPY: Record<
    string,
    { orient: string; investigate: string; resolve: string }
  > = {
    s1e1: {
      orient: 'Inspect Daniel’s upright bicycle beneath the bend.',
      investigate: 'Inspect the hissing field radio — or answer Inspector Voss.',
      resolve: 'Tune the analog receiver to 86.6 FM.',
    },
    s1e2: {
      orient: 'Examine Daniel’s desk notes and cassette before dawn.',
      investigate: 'Check the ridge tacks and window glass — or speak with Maren.',
      resolve: 'Decode the four-digit cassette latch cipher.',
    },
    s1e3: {
      orient: 'Inspect the carved marks beside the Blackwood Shed door.',
      investigate: 'Check the silk wire and rafters for the remaining symbol.',
      resolve: 'Align the three iron drums on the mechanical lock.',
    },
    s1e4: {
      orient: 'Check the 02:12 grid drop printout along the panel wall.',
      investigate: 'Inspect the brass balance plate before rerouting power.',
      resolve: 'Balance all three basement transformer circuits.',
    },
    s1e5: {
      orient: 'Check the blackout countdown log by the tunnel arch.',
      investigate: 'Inspect the vibrating bulkhead hatch and 1953 rail stub.',
      resolve: 'Unlock Tunnel Service Locker #4.',
    },
    s2e1: {
      orient: 'Inspect Cabinet 06’s conduit bridge on the arcade floor.',
      investigate: 'Trace the timestamp slip and switchboard trunk line.',
      resolve: 'Route the arcade conduit circuit left to right.',
    },
    s2e2: {
      orient: 'Examine the four-year recurrence clippings on the wall.',
      investigate: 'Check the hearth note before reconstructing the timeline.',
      resolve: 'Order the four family wall links chronologically.',
    },
    s2e3: {
      orient: 'Inspect the tri-way marker at the 02:12 junction.',
      investigate: 'Review the survey note before stabilizing the crossing.',
      resolve: 'Select the three years in stabilization order.',
    },
    s2e4: {
      orient: 'Inspect Archive Frame A beneath the desk lamp.',
      investigate: 'Check the clinic transfer receipt in the stacks.',
      resolve: 'Verify the matching archive identity frames.',
    },
    s2e5: {
      orient: 'Examine Daniel’s subjective thread inside the Null Room.',
      investigate: 'Check the paired echoes along the inner threshold.',
      resolve: 'Sequence Daniel’s memories from first to last.',
    },
    s3e1: {
      orient: 'Inspect Emil’s 1920 coil notes on the mill workbench.',
      investigate: 'Check the three harmonic markings before energizing.',
      resolve: 'Calibrate the first coil without overload.',
    },
    s3e2: {
      orient: 'Inspect the opening phrase marker by the copper mast.',
      investigate: 'Examine the wax cylinder stamp and singing arc.',
      resolve: 'Assemble the four First Voice transmission fragments.',
    },
    s3e3: {
      orient: 'Inspect the Subject 33 dossier on the vault desk.',
      investigate: 'Compare the confiscated pocket effects and grease-pencil note.',
      resolve: 'Select the four facts proving the contradiction.',
    },
    s3e4: {
      orient: 'Inspect the Operator voiceprint log at the bunker console.',
      investigate: 'Check the cycle odometer and seated posture cues.',
      resolve: 'Complete the Operator handshake verification.',
    },
    s3e5: {
      orient: 'Examine the zero-crossing axis at the heart of the chamber.',
      investigate: 'Inspect Emil’s master throw and oak notch records.',
      resolve: 'Synchronize all four November harmonics.',
    },
  };
  const epCopy = EPISODE_OBJECTIVE_COPY[episode.id];

  const nowTask = pendingOutcome
    ? 'Decision locked in — review impact and continue.'
    : flowStage === 'orient'
    ? epCopy?.orient ?? `Sweep ${episode.locationLabel} and inspect glowing clues.`
    : flowStage === 'investigate'
    ? epCopy?.investigate ?? `Inspect ${episode.minInspectToDecide - inspected.length} more clue(s) in the scene.`
    : flowStage === 'resolve'
    ? epCopy?.resolve ?? `Resolve ${episode.puzzle.title}.`
    : episode.decisionTitle;

  const focusCta = pendingOutcome
    ? 'Continue'
    : flowStage === 'resolve'
    ? 'Go to Puzzle'
    : flowStage === 'decide'
    ? 'Go to Decision'
    : 'Investigate';

  const handleToggleRadioDrawer = (open: boolean) => {
    if ((isCockpit || isCinematic) && open && cassetteOpen) {
      onToggleCassette(false);
    }
    onToggleRadio?.(open);
  };

  const handleToggleCassetteDrawer = (open: boolean) => {
    if ((isCockpit || isCinematic) && open && radioOpen) {
      onToggleRadio?.(false);
    }
    onToggleCassette(open);
  };

  const handleFocusAction = () => {
    setHudPopover(null);
    if (pendingOutcome) {
      onContinueNextEpisode();
    } else if (flowStage === 'resolve') {
      if (isCockpit) {
        setActiveTab('puzzle');
      } else {
        puzzleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else if (flowStage === 'decide') {
      if (isCockpit) {
        setActiveTab('decide');
      } else {
        decisionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    } else if (isCockpit) {
      setActiveTab('scene');
      onTriggerPulse();
    } else {
      investigateRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Keyboard 1-4 for active dialogue options & F for flashlight (blocked while modals are open)
  useEffect(() => {
    if (modalBlocked) return;
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        (e.target instanceof HTMLElement && e.target.isContentEditable) ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey
      ) {
        return;
      }
      if (e.defaultPrevented) return;
      if (e.key === 'Escape' && hudPopover !== null) {
        e.preventDefault();
        setHudPopover(null);
        return;
      }
      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        soundEngine.playClick();
        setFlashlightOn((v) => !v);
        return;
      }
      if (!activeDialogueNode) return;
      if (isCockpit && resolvedTab !== 'talk') return;
      const num = Number(e.key);
      if (num >= 1 && num <= effectiveDialogueOptions.length) {
        const opt = effectiveDialogueOptions[num - 1];
        const status = checkDialogueOption(opt, state);
        if (!status.unlocked) return;
        soundEngine.playClick();
        setLastReply(`${activeDialogueNode.speaker}: ${opt.reply}`);
        setLastDialogueOptionId(opt.id);
        onDialogueOption(opt);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    activeDialogueNode,
    effectiveDialogueOptions,
    state,
    onDialogueOption,
    modalBlocked,
    isCockpit,
    resolvedTab,
    hudPopover,
  ]);

  const handleInspect = (hs: Hotspot) => {
    if (hs.requiresFlashlight && !flashlightOn) {
      soundEngine.playError('Too dark — turn on your flashlight first');
      onMessage('UPDATE', 'Too dark to inspect', 'Toggle FLASHLIGHT (F) to examine this faint detail.');
      return;
    }
    if (highlightedHotspotId === hs.id) {
      onClearHighlight?.();
    }
    setActivePropNote(null);
    setShowLocationSlate(false);
    // Gentle camera push-in toward discovered evidence/hotspot
    if (!cameraLocked) {
      setCameraFocus({
        x: ((Math.max(15, Math.min(85, hs.x)) - 50) / 50) * -18,
        y: ((Math.max(20, Math.min(80, hs.y)) - 50) / 50) * -11,
      });
      if (cameraFocusTimerRef.current !== null) window.clearTimeout(cameraFocusTimerRef.current);
      cameraFocusTimerRef.current = window.setTimeout(() => {
        setCameraFocus(null);
        cameraFocusTimerRef.current = null;
      }, 2800);
      if (hs.evidenceId) triggerMicroShake();
    }
    onInspectHotspot(hs);
    setActiveDiscovery({
      id: hs.id,
      episodeCode: episode.code,
      category: hs.category,
      title: hs.title,
      text: hs.description,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    setSceneToast({ type: `${hs.category} LOGGED`, title: hs.title });
    if (sceneToastTimerRef.current !== null) {
      window.clearTimeout(sceneToastTimerRef.current);
    }
    sceneToastTimerRef.current = window.setTimeout(() => {
      setSceneToast(null);
      sceneToastTimerRef.current = null;
    }, 2600);
  };

  const handleInteractProp = (prop: AmbientPropDef) => {
    setActiveDiscovery(null);
    setShowLocationSlate(false);
    let nextToggle = false;
    if (prop.toggleKey) {
      nextToggle = !propStates[prop.toggleKey];
      setLocalPropStates((prev) => ({ ...prev, [prop.toggleKey!]: nextToggle }));
      onSetPropState?.(episode.id, prop.toggleKey, nextToggle);
    }
    soundEngine.playPropSfx(prop.kind, prop.caption);
    setActivePropNote({ prop, toggledOn: nextToggle });
    if (!cameraLocked) {
      setCameraFocus({
        x: ((Math.max(12, Math.min(88, prop.x)) - 50) / 50) * -12,
        y: ((Math.max(18, Math.min(82, prop.y)) - 50) / 50) * -8,
      });
      if (cameraFocusTimerRef.current !== null) window.clearTimeout(cameraFocusTimerRef.current);
      cameraFocusTimerRef.current = window.setTimeout(() => {
        setCameraFocus(null);
        cameraFocusTimerRef.current = null;
      }, 2200);
    }
  };

  const pinnedNodes = state.pinnedEvidence
    .map((id) => EVIDENCE_NODES.find((e) => e.id === id))
    .filter(Boolean);

  const route = computeRoute(state);
  const casePct = computeCaseResolution(state);
  const lastConsequence = state.consequences[state.consequences.length - 1];
  const highParadox = state.stats.paradox >= 28;
  const sweepPct = totalHotspots > 0 ? Math.round((inspected.length / totalHotspots) * 100) : 100;
  const seasonPct = Math.round(((episode.index + 1) / EPISODES.length) * 100);
  const showOnboarding = episode.id === 's1e1' && !state.onboardingDismissed;
  const [cockpitGuideCollapsed, setCockpitGuideCollapsed] = useState(false);
  const darkClueDone =
    flashlightOn ||
    episode.hotspots.some((h) => h.requiresFlashlight && inspected.includes(h.id));
  const onboardingDoneCount =
    (inspected.length > 0 ? 1 : 0) + (darkClueDone ? 1 : 0) + (puzzleProg.solved ? 1 : 0);

  const eraAccent =
    episode.year === 1920
      ? {
          border: 'border-[#d69b60]/45',
          bar: 'bg-[#d69b60]',
          text: 'text-[#e5b37c]',
          tag: 'bg-[#21170e] border-[#d69b60]/50',
        }
      : episode.year === 1953
      ? {
          border: 'border-[#70c7c4]/45',
          bar: 'bg-[#70c7c4]',
          text: 'text-[#89dbd8]',
          tag: 'bg-[#0c1d1f] border-[#70c7c4]/50',
        }
      : episode.year === 2019
      ? {
          border: 'border-[#8ab4f8]/45',
          bar: 'bg-[#8ab4f8]',
          text: 'text-[#a6c7fb]',
          tag: 'bg-[#0e1726] border-[#8ab4f8]/50',
        }
      : {
          border: 'border-[#e8ac4e]/45',
          bar: 'bg-[#e8ac4e]',
          text: 'text-[#f2c26f]',
          tag: 'bg-[#1f170a] border-[#e8ac4e]/50',
        };

  // ---------------- SHARED MODULAR RENDER BLOCKS ----------------

  const renderDiscoveryInteractiveFooter = () => {
    if (!activeDiscovery) return null;
    const matchingIx = ITEM_HOTSPOT_INTERACTIONS.filter(
      (ix) =>
        ix.episodeId === episode.id &&
        ix.hotspotId === activeDiscovery.id &&
        state.inventory.includes(ix.itemId)
    );
    const inspectedHs = episode.hotspots.find((h) => h.id === activeDiscovery.id);
    const linkHook = getEvidenceLinkHook(state, inspectedHs?.evidenceId);
    const readyTheory = guidance?.readyTheories[0];
    const localAnom = guidance?.unscannedAnomalies.find((a) => a.locId === episode.locationId);
    const mapTargetYear = localAnom?.year ?? episode.year;

    return (
      <div className="space-y-1.5 pt-0.5">
        {matchingIx.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {matchingIx.map((ix) => {
              const used = state.itemInteractionsFound.includes(ix.id);
              return (
                <button
                  key={ix.id}
                  type="button"
                  disabled={used}
                  onClick={() => {
                    onItemHotspotReaction(ix.id);
                    setActiveDiscovery({
                      id: ix.hotspotId,
                      episodeCode: episode.code,
                      category: 'SIGNAL',
                      title: ix.title,
                      text: ix.text,
                      timestamp: new Date().toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      }),
                    });
                  }}
                  className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                    used
                      ? 'border-[#2f4538] bg-[#0d1712] text-[#77c294] cursor-default'
                      : 'border-[#5ba4a4] bg-[#0b1c20] text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d]'
                  }`}
                >
                  <Wrench className="h-3 w-3" />
                  {used ? `✓ USED · ${ix.title}` : ix.actionLabel}
                </button>
              );
            })}
          </div>
        )}
        {linkHook && (
          <button
            type="button"
            onClick={() => (onOpenCaseTab ? onOpenCaseTab('board') : onOpenCaseFile())}
            className="flex w-full items-center justify-between gap-2 border border-[#d99b43]/65 bg-[#1b150a] px-2.5 py-1.5 text-left font-mono text-[10px] text-[#f7dfad] transition-colors hover:border-[#eab867] hover:bg-[#261d0e]"
          >
            <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
              <Link2 className="h-3 w-3 shrink-0 text-[#eab867]" />
              <span className="truncate">Matches {linkHook.partner.title}</span>
            </span>
            <span className="shrink-0 text-[#eab867]">Link in Case →</span>
          </button>
        )}
        {!linkHook && readyTheory && (
          <button
            type="button"
            onClick={() => (onOpenCaseTab ? onOpenCaseTab('theories') : onOpenTheories())}
            className="flex w-full items-center justify-between gap-2 border border-[#d99b43]/65 bg-[#1b150a] px-2.5 py-1.5 text-left font-mono text-[10px] text-[#f7dfad] transition-colors hover:border-[#eab867] hover:bg-[#261d0e]"
          >
            <span className="truncate">Theory ready: {readyTheory.title}</span>
            <span className="shrink-0 text-[#eab867]">Confirm →</span>
          </button>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#77c294]">
          <span>CASE FILE UPDATED</span>
          <div className="flex items-center gap-3">
            {onOpenMapAt && (
              <button
                type="button"
                onClick={() => onOpenMapAt(episode.locationId, mapTargetYear)}
                className="inline-flex items-center gap-1 text-[#7cc2be] hover:underline"
              >
                <Compass className="h-3 w-3" />
                {localAnom ? `Scan Map (${localAnom.year}) →` : 'Check on Map →'}
              </button>
            )}
            <button
              type="button"
              onClick={onOpenCaseFile}
              className="text-[#eab867] hover:underline"
            >
              Case File →
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderDiscoveryCard = (floating: boolean) => {
    if (!activeDiscovery) return null;
    return (
      <div
        className={
          floating
            ? 'absolute inset-x-2 bottom-2 z-20 max-h-[76%] overflow-y-auto cockpit-scroll border border-[#d99b43]/80 bg-[#0d0b07]/96 p-2.5 shadow-[0_18px_40px_rgba(0,0,0,0.85)] backdrop-blur-xs space-y-1.5 sm:inset-x-2.5 sm:bottom-2.5 sm:max-h-[60%] sm:p-3.5 sm:space-y-2'
            : 'border border-[#d99b43]/55 bg-[#12100b] p-4 space-y-2'
        }
      >
        <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
          <span className="text-[#d99b43]">
            {activeDiscovery.category} DISCOVERED · {activeDiscovery.episodeCode}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowRecent((r) => !r)}
              className="text-[#939fae] hover:text-[#e6eaef]"
            >
              Recent ({state.discoveries.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveDiscovery(null);
                setShowRecent(false);
              }}
              aria-label="Close discovery"
              className="text-[#939fae] hover:text-[#f0f4f8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <strong className={floating ? 'block text-sm font-semibold text-[#f0f4f8]' : 'block text-base text-[#f0f4f8]'}>
          {activeDiscovery.title}
        </strong>
        <p className={floating ? 'text-xs leading-relaxed text-[#d8dee6]' : 'reading-copy-sm text-[#d1d7de]'}>
          {activeDiscovery.text}
        </p>
        {renderDiscoveryInteractiveFooter()}

        {floating && showRecent && state.discoveries.length > 0 && (
          <div className="mt-2 border-t border-[#2a2318] pt-2 space-y-1">
            <span className="block font-mono text-[10px] text-[#939fae]">RECENT LOGS</span>
            {state.discoveries.slice(0, 4).map((d) => (
              <div key={d.id} className="truncate text-[11px] text-[#cbd5e1]">
                <strong className="text-[#f0f4f8]">{d.title}</strong>
                <span className="text-[#667282]"> · {d.episodeCode}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderSceneViewport = (mode: 'cockpit' | 'feed') => (
    <div
      ref={stageViewportRef}
      className={`relative w-full overflow-hidden bg-[#07090d] select-none ${
        mode === 'cockpit'
          ? 'cockpit-stage-pane aspect-[16/8.6] min-h-[200px] shrink-0 sm:aspect-[16/8.8] lg:aspect-[16/9] lg:min-h-[240px]'
          : 'aspect-[16/7.4] min-h-[220px] border-b border-[#1f2733]'
      } ${flashlightOn ? 'touch-none' : ''}`}
      onTouchStart={(e) => {
        if (flashlightOn || episode.rooms.length <= 1) return;
        const t = e.touches[0];
        if (!t) return;
        swipeStartXRef.current = t.clientX;
        swipeStartYRef.current = t.clientY;
      }}
      onTouchEnd={(e) => {
        if (flashlightOn || episode.rooms.length <= 1) return;
        if (swipeStartXRef.current === null || swipeStartYRef.current === null) return;
        const t = e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - swipeStartXRef.current;
        const dy = t.clientY - swipeStartYRef.current;
        swipeStartXRef.current = null;
        swipeStartYRef.current = null;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          const idx = episode.rooms.findIndex((rm) => rm.id === currentRoomId);
          if (idx < 0) return;
          const nextIdx =
            dx < 0
              ? (idx + 1) % episode.rooms.length
              : (idx - 1 + episode.rooms.length) % episode.rooms.length;
          soundEngine.playClick();
          onChangeRoom(episode.rooms[nextIdx].id);
        }
      }}
      onPointerDown={(e) => {
        if (!flashlightOn) return;
        const r = e.currentTarget.getBoundingClientRect();
        const nx = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
        const ny = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
        beamRef.current = { x: nx, y: ny };
        flushPointerVisuals();
      }}
      onPointerMove={(e) => {
        const needsBeam = flashlightOn;
        const needsSilhouette = activeAnomaly?.visualKind === 'silhouette_vanish' && !silhouetteDismissed;
        const needsParallax = e.pointerType === 'mouse' && !cameraLocked && !cameraFocus;
        if (!needsBeam && !needsSilhouette && !needsParallax) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (r.width <= 0 || r.height <= 0) return;
        const nx = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
        const ny = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
        let dirty = false;
        if (needsBeam) {
          beamRef.current = { x: nx, y: ny };
          dirty = true;
        }
        if (needsSilhouette && Math.hypot(nx - 62, ny - 58) < 13) {
          setSilhouetteDismissed(true);
        }
        if (needsParallax) {
          parallaxRef.current = {
            x: ((nx - 50) / 50) * -5.5,
            y: ((ny - 50) / 50) * -3.5,
          };
          dirty = true;
        }
        if (dirty) flushPointerVisuals();
      }}
      onPointerLeave={() => {
        parallaxRef.current = { x: 0, y: 0 };
        flushPointerVisuals();
      }}
    >
      {/* Low-Poly 3D SceneArt inside Cinematic Camera Wrapper */}
      <div
        className={`h-full w-full ${cameraShaking ? 'cin-micro-shake' : ''}`}
      >
        <div
          ref={cameraParallaxRef}
          className="h-full w-full transition-transform duration-150 ease-out"
        >
          <div
            className={`h-full w-full transition-transform duration-700 ease-out ${
              !cameraLocked && !cameraFocus ? 'cin-establish-active' : ''
            }`}
            style={{
              transform: cameraLocked
                ? 'scale(1.01) translate3d(0px, 0px, 0)'
                : cameraFocus
                ? `scale(1.085) translate3d(${cameraFocus.x}px, ${cameraFocus.y}px, 0)`
                : undefined,
              filter:
                settings?.highVisibility
                  ? undefined
                  : activeAnomaly?.visualKind === 'era_bleed_2052'
                  ? ERA_TREATMENTS[2052].cssFilter
                  : eraTreatment.cssFilter,
              transition: 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), filter 750ms ease',
            }}
          >
            <SceneArt theme={episode.artTheme} year={episode.year} roomId={currentRoomId} />
          </div>
        </div>
      </div>

      <SceneAtmosphere
        year={episode.year}
        flashlightOn={flashlightOn}
        beamRefExternal={beamRef}
        profile={envProfile}
        settings={settings}
        paused={modalBlocked || tabHidden}
        activeAnomaly={activeAnomaly?.visualKind ?? null}
        silhouetteDismissed={silhouetteDismissed}
        propStates={propStates}
        onThunderStrike={() => {
          soundEngine.playThunder();
          triggerMicroShake();
        }}
      />

      {/* Hidden-Ink / UV Lamp Decals (strictly revealed inside flashlight beam) */}
      {flashlightOn && hiddenInkDecals.length > 0 && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{ clipPath: 'circle(148px at var(--beam-x, 50%) var(--beam-y, 50%))' }}
        >
          {hiddenInkDecals.map((d, i) => (
            <div
              key={`${episode.id}_ink_${i}`}
              style={{ left: `${d.x}%`, top: `${d.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 -rotate-3 text-center font-mono select-none"
            >
              <span className="block text-sm font-bold tracking-[0.22em] text-[#9ff3ea] drop-shadow-[0_0_8px_rgba(91,164,164,0.95)]">
                {d.glyph}
              </span>
              <span className="block text-[10px] tracking-widest text-[#f7dfad]/85">
                [{d.caption}]
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Dynamic Brass Flashlight mask */}
      {flashlightOn && (
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background:
              'radial-gradient(circle 165px at var(--beam-x, 50%) var(--beam-y, 50%), rgba(247,223,173,0.14) 0%, rgba(7,9,13,0.45) 55%, rgba(4,6,10,0.88) 100%)',
          }}
        />
      )}

      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0b1017]/90 via-transparent to-[#07090d]/42" />

      {/* Subtle optional cinematic letterboxing during Dialogue / Decision focus */}
      {letterboxOn && isCockpit && (activeTab === 'talk' || activeTab === 'decide') && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 z-10 h-3 bg-[#030508]/90 transition-all duration-500"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-3 bg-[#030508]/90 transition-all duration-500"
          />
        </>
      )}

      {/* Top-left overlay cues: clue counter + clear mode separation tag */}
      <div className="pointer-events-none absolute top-2.5 left-2.5 z-10 flex flex-wrap items-center gap-1.5">
        {mode === 'cockpit' && (
          <span className="border border-[#2c3849]/80 bg-[#07090d]/84 px-2 py-0.5 font-mono text-[10px] tabular-nums text-[#cbd5e1]">
            <span className={inspected.length >= episode.minInspectToDecide ? 'text-[#77c294]' : 'text-[#eab867]'}>
              {inspected.length}/{totalHotspots}
            </span>{' '}
            CLUES
          </span>
        )}
        {mode === 'cockpit' && (
          <span
            className={`hidden border px-2 py-0.5 font-mono text-[10px] tracking-wider sm:inline-block ${
              activeTab === 'puzzle'
                ? 'border-[#5ba4a4]/65 bg-[#09181b]/84 text-[#9ee0d8]'
                : activeTab === 'talk'
                ? 'border-[#d99b43]/55 bg-[#19130a]/84 text-[#f7dfad]'
                : activeTab === 'decide'
                ? 'border-[#c75a4a]/65 bg-[#1b0e0d]/84 text-[#f5b4a9]'
                : 'border-[#273244]/80 bg-[#07090d]/78 text-[#9fb0c2]'
            }`}
          >
            {activeTab === 'puzzle'
              ? 'PUZZLE · CAM LOCKED'
              : activeTab === 'talk'
              ? 'DIALOGUE · STEADY'
              : activeTab === 'decide'
              ? 'DECISION'
              : `EXPLORE · ${episode.year}`}
          </span>
        )}
        {episode.rooms.length > 1 && !flashlightOn && (
          <span className="border border-[#2c3849]/70 bg-[#07090d]/75 px-2 py-0.5 font-mono text-[10px] text-[#9fb0c2] sm:hidden">
            SWIPE ↔ VIEW
          </span>
        )}
      </div>

      {/* Investigation Sonar Pulse Sweep Overlay */}
      {pulseActive && (
        <div
          className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          aria-hidden="true"
        >
          <div className="h-44 w-44 rounded-full border border-[#5ba4a4]/80 animate-ping" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(91,164,164,0.14)_0%,transparent_65%)]" />
        </div>
      )}

      <span className="pointer-events-none absolute top-2.5 right-2.5 z-10 border border-[#2c3849] bg-[#07090d]/85 px-2.5 py-0.5 font-mono text-[10px] tracking-widest text-[#eab867]">
        {episode.frequencyCode}
      </span>

      {/* Subtle Interactive Environmental Objects (distinct from primary narrative evidence hotspots) */}
      {ambientProps.map((prop) => {
        const isToggled = prop.toggleKey ? Boolean(propStates[prop.toggleKey]) : false;
        const isActive = activePropNote?.prop.id === prop.id;
        return (
          <button
            key={prop.id}
            type="button"
            title={`${prop.label} (${prop.category.toLowerCase()})`}
            aria-label={`Inspect ${prop.label} — ${prop.category.toLowerCase()} object`}
            onClick={() => handleInteractProp(prop)}
            style={{ left: `${prop.x}%`, top: `${prop.y}%` }}
            className={`group absolute z-10 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 rounded-full border px-1.5 py-0.5 font-mono text-[10px] transition-all duration-200 ${
              isActive
                ? 'border-[#70c7c4] bg-[#0a1d20]/94 text-[#d2faf5] opacity-100'
                : isToggled
                ? 'border-[#eab867]/65 bg-[#171209]/85 text-[#f7dfad] opacity-85 hover:opacity-100'
                : 'border-[#475569]/65 bg-[#070a0f]/62 text-[#b4c0cf] opacity-55 hover:border-[#70c7c4]/75 hover:bg-[#091518]/90 hover:text-[#e2e8f0] hover:opacity-100'
            }`}
          >
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${
                prop.category === 'EQUIPMENT'
                  ? 'bg-[#eab867]'
                  : prop.category === 'STORYTELLING'
                  ? 'bg-[#70c7c4]'
                  : 'bg-[#94a3b8]'
              }`}
            />
            <span className="hidden max-w-0 overflow-hidden whitespace-nowrap transition-all duration-200 group-hover:max-w-[116px] group-hover:pr-1 group-focus-visible:max-w-[116px] group-focus-visible:pr-1 sm:inline">
              {prop.label}
            </span>
          </button>
        );
      })}

      {/* Interactive Scene Hotspots (primary evidence & narrative clues) */}
      {roomHotspots.map((hs, hsIdx) => {
        const done = inspected.includes(hs.id);
        const hiddenDark = hs.requiresFlashlight && !flashlightOn && !done;
        const clampedX = Math.max(10, Math.min(90, hs.x));
        const clampedY = Math.max(24, Math.min(82, hs.y));
        const fullLabel = hiddenDark ? 'Faint mark (Lamp)' : hs.label;
        const isSpotlit = highlightedHotspotId === hs.id;
        return (
          <button
            key={hs.id}
            type="button"
            title={fullLabel}
            aria-label={fullLabel}
            onClick={() => handleInspect(hs)}
            style={{ left: `${clampedX}%`, top: `${clampedY}%` }}
            className={`group absolute z-15 -translate-x-1/2 -translate-y-1/2 flex items-center gap-1 border px-2 py-1 font-mono text-[10px] shadow-[0_6px_18px_rgba(0,0,0,0.65)] transition-all duration-150 sm:gap-1.5 sm:px-2.5 sm:py-1.5 sm:text-[11px] ${
              isSpotlit
                ? 'z-20 scale-105 border-[#70d6d1] bg-[#0a2326]/96 text-[#d2faf5] ring-2 ring-[#70d6d1]/70 shadow-[0_0_24px_rgba(91,164,164,0.85)]'
                : done
                ? 'border-[#3a5443] bg-[#0e1913]/92 text-[#9ecbb0]'
                : hiddenDark
                ? 'border-[#253040]/50 bg-[#07090d]/55 text-[#667282] opacity-60 hover:opacity-95'
                : 'border-[#d99b43] bg-[#0d1015]/94 text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]'
            }`}
          >
            {(pulseActive && !done) || isSpotlit ? (
              <span
                className={`pulse-ring pointer-events-none absolute inset-0 border ${
                  isSpotlit ? 'border-[#70d6d1]' : 'border-[#eab867]'
                }`}
                aria-hidden="true"
              />
            ) : null}
            <span>{isSpotlit ? '◎' : done ? '✓' : hiddenDark ? '◐' : '◇'}</span>
            <span className="font-semibold tabular-nums sm:hidden">{hsIdx + 1}</span>
            <span className="hidden whitespace-nowrap sm:inline">
              {isSpotlit ? `Use tool · ${fullLabel}` : fullLabel}
            </span>
          </button>
        );
      })}

      {/* Compact Ambient Object Inspection Note */}
      {activePropNote && !activeDiscovery && (
        <div
          role="region"
          aria-label={activePropNote.prop.title}
          className="absolute right-3 bottom-3 left-3 z-25 max-w-md border border-[#3a4f52] bg-[#070c11]/95 px-3.5 py-2.5 shadow-xl backdrop-blur-xs sm:left-3 sm:right-auto"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] tracking-[0.18em] text-[#70c7c4]">
                {activePropNote.prop.category} · OBJECT
              </span>
              <strong className="block text-xs font-semibold text-[#f1f5f9]">
                {activePropNote.prop.title}
              </strong>
            </div>
            <button
              type="button"
              aria-label="Close object note"
              onClick={() => setActivePropNote(null)}
              className="p-0.5 text-[#939fae] hover:text-[#f1f5f9]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-[#cbd5e1]">
            {activePropNote.toggledOn || !activePropNote.prop.alternateNote
              ? activePropNote.prop.note
              : activePropNote.prop.alternateNote}
          </p>
          {activePropNote.prop.eraEchoNote && state.highestEpisodeIndex >= 5 && (
            <p className="mt-1 font-mono text-[10px] text-[#eab867]">
              ↳ {activePropNote.prop.eraEchoNote}
            </p>
          )}
        </div>
      )}

      {/* Floating discovery card in cockpit mode */}
      {mode === 'cockpit' && renderDiscoveryCard(true)}

      {/* Cinematic Location Introduction Slate (fades out automatically) */}
      <LocationIntroSlate
        year={envProfile.era}
        locationLabel={episode.locationLabel}
        roomName={
          episode.rooms.length > 1
            ? episode.rooms.find((rm) => rm.id === currentRoomId)?.name
            : undefined
        }
        atmosphereSubtitle={envProfile.atmosphereSubtitle}
        continuityNote={envProfile.continuityNote}
        visible={
          showLocationSlate &&
          !activeDiscovery &&
          !activePropNote &&
          !sceneToast &&
          (!isCockpit || activeTab === 'scene')
        }
      />

      {/* Optional Milestone Temporal Dream Prompt */}
      {milestoneSequence &&
        onOpenDreamSequence &&
        !activeAnomaly &&
        !activeEcho &&
        !activeDiscovery &&
        !activePropNote && (
          <button
            type="button"
            onClick={() => onOpenDreamSequence(milestoneSequence)}
            className="absolute right-3 bottom-3 z-20 inline-flex items-center gap-1.5 border border-[#eab867]/60 bg-[#0b0f16]/90 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#f3dfb7] shadow-lg backdrop-blur-sm transition hover:bg-[#eab867]/20"
            title={milestoneSequence.subtitle}
          >
            <Sparkles className="h-3 w-3 text-[#eab867]" />
            <span>TEMPORAL DREAM READY</span>
          </button>
        )}

      {/* Restrained Psychological Perception, Echo, Silence & Anomaly Investigation Overlay */}
      {!activeDiscovery && !activePropNote && (
        <PerceptionOverlay
          settings={settings}
          activeAnomaly={activeAnomaly}
          activeEcho={activeEcho}
          activeSilenceCaption={activeSilenceCaption}
          memoryShift={memoryShift}
          previewOnly={previewEventMode}
          suspendThreeD={modalBlocked || (isCockpit && activeTab !== 'scene')}
          actionsTaken={
            activeAnomaly
              ? psychState.anomalyJournal[activeAnomaly.id]?.actionsTaken ?? []
              : []
          }
          onAction={(anom, act) => {
            if (act === 'ask_char') {
              if (isCockpit) setActiveTab('talk');
              const primaryPerson = episode.dialogue?.[0]?.personId ?? anom.relatedPeople[0];
              onAnomalyAction?.(anom, act, envProfile.archetype, primaryPerson);
              if (primaryPerson) {
                const rx = getCharacterReactionToAnomaly(primaryPerson, anom.id, episode.year);
                const pName = PEOPLE.find((p) => p.id === primaryPerson)?.name ?? primaryPerson;
                if (rx) {
                  setLiveFeedback({
                    speaker: pName,
                    badge: rx.skeptical ? 'SKEPTICAL REACTION' : 'ANOMALY REACTION',
                    text: rx.quote,
                    note: `Logged in Anomaly Journal under "${anom.title}".`,
                    tone: rx.skeptical ? 'warn' : 'match',
                  });
                }
              }
              return;
            }
            if (act === 'signalos') {
              onAnomalyAction?.(anom, act, envProfile.archetype);
              onOpenTerminal?.();
              return;
            }
            onAnomalyAction?.(anom, act, envProfile.archetype);
          }}
          onDismissAnomaly={() => {
            setActiveAnomaly(null);
            setPreviewEventMode(false);
          }}
          onDismissEcho={() => {
            setActiveEcho(null);
            setPreviewEventMode(false);
          }}
          onDismissMemoryShift={() => onDismissMemoryShift?.()}
        />
      )}

      {/* Inline discovery toast (suppressed in cockpit when discovery overlay is open) */}
      {sceneToast && !(mode === 'cockpit' && activeDiscovery) && (
        <div className="pointer-events-none absolute bottom-3 left-3 z-25 border-l-2 border-[#d99b43] bg-[#070a0f]/95 px-3.5 py-2 font-mono shadow-lg">
          <span className="block text-[10px] tracking-widest text-[#d99b43]">{sceneToast.type}</span>
          <strong className="text-xs text-[#f0f4f8]">{sceneToast.title}</strong>
        </div>
      )}
    </div>
  );

  const renderFieldToolReactions = (compact: boolean) => {
    if (roomToolReactions.length === 0) return null;
    return (
      <div
        className={`flex flex-wrap items-center gap-2 ${
          compact
            ? 'border-t border-[#162228] bg-[#071114] px-3 py-1.5'
            : 'border border-[#223539] bg-[#071114] px-3.5 py-2.5'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-wider text-[#5ba4a4]">
          <Wrench className="h-3 w-3" />
          FIELD TOOL
        </span>
        {roomToolReactions.map((ix) => {
          const used = state.itemInteractionsFound.includes(ix.id);
          const item = INVENTORY_ITEMS.find((i) => i.id === ix.itemId);
          return (
            <button
              key={ix.id}
              type="button"
              onClick={() => {
                if (!used) {
                  onItemHotspotReaction(ix.id);
                } else {
                  soundEngine.playClick();
                }
                setActiveDiscovery({
                  id: ix.hotspotId,
                  episodeCode: episode.code,
                  category: 'SIGNAL',
                  title: `${ix.title} (${item?.name ?? 'Field Tool'})`,
                  text: ix.text,
                  timestamp: new Date().toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                });
              }}
              className={`inline-flex max-w-full min-w-0 items-center gap-1.5 border px-2 py-1 font-mono text-[10px] transition-colors ${
                used
                  ? 'border-[#2f4538] bg-[#0e1913] text-[#9ecbb0]'
                  : 'border-[#5ba4a4]/80 bg-[#0d1f23] text-[#c7ece8] hover:bg-[#5ba4a4] hover:text-[#07090d]'
              }`}
            >
              <span className="shrink-0">{used ? '✓' : '◇'}</span>
              <span className="truncate">{ix.actionLabel}</span>
            </button>
          );
        })}
      </div>
    );
  };

  const renderNarrativeBlocks = (compact: boolean) => (
    <div className={compact ? 'space-y-3.5' : 'space-y-4'}>
      <p className={compact ? 'reading-copy-sm text-[#e2e7ed]' : 'reading-copy max-w-3xl text-[#e2e7ed]'}>
        {episode.sceneText}
      </p>

      {/* Reactive Past-Choice Callback Strip */}
      {activeCallbacks.length > 0 && (
        <div className="space-y-1.5 border-l-2 border-[#5ba4a4] bg-[#071114] px-3.5 py-2.5 text-xs">
          <span className="block font-mono text-[10px] tracking-[0.16em] text-[#5ba4a4]">
            TIMELINE CALLBACK · MEMORY RIPPLE
          </span>
          {activeCallbacks.map((cb) => (
            <p key={cb.choiceId} className="leading-relaxed text-[#c3d9dc]">
              <span className="mr-1.5 font-mono text-[10px] text-[#eab867]">[{cb.fromCode}]</span>
              {cb.text}
            </p>
          ))}
        </div>
      )}

      {/* Cross-Era Causal Echo Cards */}
      {activeCausalEchoes.length > 0 && (
        <div className="space-y-2">
          {activeCausalEchoes.map((ce) => {
            const claimed = (state.claimedCausalEchoes ?? []).includes(ce.id);
            return (
              <aside
                key={ce.id}
                className={`border p-3 text-xs space-y-1.5 ${
                  claimed
                    ? 'border-[#2f4a3a] bg-[#0b1611]'
                    : 'border-[#5ba4a4]/65 bg-[#08161a]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="inline-flex items-center gap-1.5 tracking-[0.14em] text-[#9ee0d8]">
                    <Sparkles className="h-3 w-3 text-[#eab867]" />
                    CAUSAL ECHO · {ce.triggerEpisodeCode} ({ce.fromYear} → {ce.toYear})
                  </span>
                  <span className={claimed ? 'text-[#77c294]' : 'text-[#eab867]'}>
                    {claimed ? '✓ LOGGED' : ce.objectLabel.toUpperCase()}
                  </span>
                </div>
                <strong className="block text-sm text-[#f0f4f8]">{ce.title}</strong>
                <p className="leading-relaxed text-[#c7dce0]">{ce.description}</p>
                {!claimed && onClaimCausalEcho && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playDiscovery(`Causal echo logged: ${ce.title}`);
                      onClaimCausalEcho(ce);
                    }}
                    className="inline-flex items-center gap-1.5 border border-[#5ba4a4] bg-[#0d2226] px-3 py-1 font-mono text-[10px] font-semibold text-[#c7ece8] hover:bg-[#5ba4a4] hover:text-[#07090d]"
                  >
                    <Sparkles className="h-3 w-3" />
                    Log Causal Echo
                  </button>
                )}
              </aside>
            );
          })}
        </div>
      )}

      {/* Operator Choice Symmetry Echo (S3 E4 / S3 E5) */}
      {operatorSymmetryLine && (
        <aside className="border-l-2 border-[#c75a4a]/80 bg-[#140c0c] px-3.5 py-2.5 text-xs">
          <span className="block font-mono text-[10px] tracking-[0.16em] text-[#e07b6b]">
            OPERATOR SYMMETRY · MIRRORED GESTURE
          </span>
          <p className="mt-1 italic leading-relaxed text-[#ead4d0]">{operatorSymmetryLine}</p>
        </aside>
      )}

      {/* New Game+ ("Second Cycle") Ghost Note & Divergence Brief */}
      {ghostNote && (
        <aside className="border-l-2 border-[#d99b43]/80 bg-[#130f09]/90 px-3.5 py-2.5 text-xs space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-[0.16em] text-[#eab867]">
              CYCLE {cycleTier.roman} · PRIOR MARGIN NOTE
            </span>
            <span className="font-mono text-[10px] text-[#70c7c4]">
              {cycleTier.designation}
            </span>
          </div>
          <p className="italic leading-relaxed text-[#ecd8af]">“{ghostNote}”</p>
          {seasonCycleBrief && (
            <p className="border-t border-[#292116] pt-1 font-mono text-[10px] leading-relaxed text-[#a8997e]">
              {seasonCycleBrief.title}: {seasonCycleBrief.note}
            </p>
          )}
        </aside>
      )}

      {/* Environment & Consequence strip */}
      <div
        className={`grid gap-3 border-y border-[#1a222d] py-3 text-xs ${
          compact ? 'sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2' : 'sm:grid-cols-2'
        }`}
      >
        <div>
          <span className="font-mono text-[10px] tracking-widest text-[#939fae]">
            ENVIRONMENT · {episode.environmentTitle}
          </span>
          <p className="mt-1 leading-relaxed text-[#a9b4c2]">{episode.environmentText}</p>
        </div>
        <div>
          <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">
            {lastConsequence ? 'WHAT FOLLOWED YOU HERE' : 'TEMPORAL ECHO'}
          </span>
          <p className="mt-1 leading-relaxed text-[#a9b4c2]">
            {lastConsequence ? `${lastConsequence.episodeCode}: ${lastConsequence.text}` : episode.echoText}
          </p>
        </div>
      </div>

      {/* Season 3 Origin Dossier */}
      {episode.originTitle && (
        <div className="border border-[#3a2f20] bg-[#110e0a] p-3.5 space-y-1.5">
          <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">
            ORIGIN DOSSIER · {episode.originTitle}
          </span>
          <p className="text-xs leading-relaxed text-[#d6cec1]">{episode.originText}</p>
          {episode.originFacts && (
            <p className="font-mono text-[11px] text-[#eab867]">{episode.originFacts.join(' · ')}</p>
          )}
        </div>
      )}
    </div>
  );

  const renderDialogueContent = (compact: boolean) => {
    if (!hasDialogue) return null;
    const fallbackNode = episode.dialogue?.[0] ?? null;
    const speakerId = activeDialogueNode?.personId ?? fallbackNode?.personId ?? null;
    if (!activeDialogueNode && !lastReply && !liveFeedback && transcript.length === 0 && !speakerId) {
      return null;
    }

    const cs = speakerId ? getCharacterState(state, speakerId) : null;
    const relDesc = cs ? describeRelationship(cs) : null;
    const emMeta = cs ? EMOTION_META[cs.emotion] : null;
    const prof = speakerId ? CHARACTER_PROFILES[speakerId] : undefined;
    const memGreeting = speakerId ? getMemoryGreeting(speakerId, episode, state) : null;
    const optConvos = speakerId ? getAvailableOptionalConvos(episode.id, speakerId, state) : [];
    const witnessStmts = speakerId
      ? getEncounteredStatements(speakerId, state, episode.index).filter(
          (s) => Boolean(s.contradictsEvidenceId)
        )
      : [];
    const speakerName =
      activeDialogueNode?.speaker ??
      fallbackNode?.speaker ??
      PEOPLE.find((p) => p.id === speakerId)?.name ??
      'Contact';

    const presentableItems = [
      ...state.discoveredEvidence
        .map((id) => {
          const ev = EVIDENCE_NODES.find((x) => x.id === id);
          return ev ? { id: ev.id, title: ev.title, year: ev.year, kind: 'EVIDENCE' as const } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
      ...state.inventory
        .map((id) => {
          const it = INVENTORY_ITEMS.find((x) => x.id === id);
          return it ? { id: it.id, title: it.name, year: it.yearOrigin, kind: 'ITEM' as const } : null;
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x)),
    ];

    const isTyping =
      Boolean(activeDialogueNode) && typedLen < (activeDialogueNode?.text.length ?? 0);
    const displayedQuote = activeDialogueNode
      ? activeDialogueNode.text.slice(0, typedLen)
      : '';

    const renderFeedbackBanner = () => {
      if (!liveFeedback) return null;
      const toneCls =
        liveFeedback.tone === 'match'
          ? 'border-[#5ba4a4]/65 bg-[#08171a] text-[#dff7f4]'
          : liveFeedback.tone === 'anachronism'
          ? 'border-[#eab867]/75 bg-[#1b1509] text-[#fbe6ba]'
          : liveFeedback.tone === 'warn'
          ? 'border-[#b86d42]/65 bg-[#1a110b] text-[#f5ceb4]'
          : 'border-[#2c3849] bg-[#0b1018] text-[#dbe4ee]';
      return (
        <div className={`border p-3 text-xs space-y-1 ${toneCls}`}>
          <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
            <span className="tracking-wider uppercase opacity-90">
              {liveFeedback.badge} · {liveFeedback.speaker}
            </span>
            <button
              type="button"
              onClick={() => setLiveFeedback(null)}
              className="opacity-70 hover:opacity-100"
              aria-label="Dismiss response"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          <p className="leading-relaxed italic">{liveFeedback.text}</p>
          {liveFeedback.note && (
            <p className="pt-1 font-mono text-[10px] leading-snug text-[#cbd5e1]">
              ◇ {liveFeedback.note}
            </p>
          )}
        </div>
      );
    };

    const renderEvidenceDrawer = () => {
      if (!evidenceDrawerOpen || !speakerId || !onPresentEvidence) return null;
      return (
        <div className="border border-[#2b394c] bg-[#060a10] p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2 border-b border-[#192230] pb-1.5 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 text-[#eab867]">
              <Briefcase className="h-3 w-3" />
              PRESENT EVIDENCE OR ITEM TO {speakerName.toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => setEvidenceDrawerOpen(false)}
              className="text-[#939fae] hover:text-[#f0f4f8]"
            >
              Close
            </button>
          </div>
          {presentableItems.length === 0 ? (
            <p className="text-xs text-[#7c8a9b]">
              Inspect clues in the scene first to build evidence you can show witnesses.
            </p>
          ) : (
            <div className="grid max-h-48 gap-1.5 overflow-y-auto cockpit-scroll sm:grid-cols-2">
              {presentableItems.map((entry) => {
                const shown = cs?.presentedEvidenceIds.includes(entry.id) ?? false;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      const res = onPresentEvidence(speakerId, entry.id);
                      const tone: 'match' | 'guarded' | 'anachronism' = res?.anachronism
                        ? 'anachronism'
                        : res?.matched
                        ? 'match'
                        : 'guarded';
                      setPresentEvidenceState((prev) => ({ seq: (prev?.seq ?? 0) + 1, tone }));
                      if (res) {
                        setLiveFeedback({
                          speaker: speakerName,
                          badge: res.anachronism
                            ? 'TEMPORAL ANACHRONISM'
                            : res.contradictionTitle
                            ? `CONTRADICTION · ${res.contradictionTitle}`
                            : res.matched
                            ? 'EVIDENCE REACTION'
                            : res.alreadyPresented
                            ? 'ALREADY SHOWN'
                            : 'SKEPTICAL REACTION',
                          text: res.reply,
                          tone: res.anachronism
                            ? 'anachronism'
                            : res.matched
                            ? 'match'
                            : res.alreadyPresented
                            ? 'neutral'
                            : 'warn',
                        });
                      }
                    }}
                    className={`flex items-center justify-between gap-2 border px-2.5 py-2 text-left text-xs transition-colors ${
                      shown
                        ? 'border-[#1d2633] bg-[#080c12] text-[#7c8a9b]'
                        : 'border-[#263244] bg-[#0c121b] text-[#e6eaef] hover:border-[#d99b43] hover:bg-[#17130c]'
                    }`}
                  >
                    <span className="min-w-0 truncate">
                      <span className="block truncate font-medium">{entry.title}</span>
                      <span className="font-mono text-[10px] text-[#7c8a9b]">
                        {entry.kind} · {entry.year}
                      </span>
                    </span>
                    {shown ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-[#5aa878]" />
                    ) : (
                      <ArrowRight className="h-3 w-3 shrink-0 text-[#d99b43]" />
                    )}
                  </button>
                );
              })}
            </div>
          )}
          <p className="font-mono text-[10px] text-[#667282]">
            Strong matches unlock disclosures or expose contradictions. Weak or unrelated items raise suspicion.
          </p>
        </div>
      );
    };

    const renderOptionalAndContradictions = () => {
      if (!speakerId) return null;
      if (optConvos.length === 0 && witnessStmts.length === 0) return null;
      return (
        <div className="space-y-3 border-t border-[#1a222d] pt-3">
          {optConvos.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#939fae]">
                OPTIONAL THREADS · {speakerName.toUpperCase()}
              </p>
              <div className="space-y-1.5">
                {optConvos.map(({ def, asked, lockedReason }) => {
                  const am = APPROACH_META[def.approach];
                  if (lockedReason) {
                    return (
                      <div
                        key={def.id}
                        aria-disabled="true"
                        className="flex items-start justify-between gap-2 border border-dashed border-[#242e3c] bg-[#070a0f] px-3 py-2 text-xs opacity-65"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          <Lock className="mt-0.5 h-3 w-3 shrink-0 text-[#64748b]" />
                          <div className="min-w-0">
                            <span className="block text-[#8c9bae]">{def.label}</span>
                            <span className="block font-mono text-[10px] text-[#667282]">
                              {lockedReason}
                            </span>
                          </div>
                        </div>
                        <span className={`shrink-0 border px-1.5 py-0.5 font-mono text-[10px] ${am.cls}`}>
                          {am.label}
                        </span>
                      </div>
                    );
                  }
                  return (
                    <button
                      key={def.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (!asked) onAskOptionalConvo?.(def.id);
                        setLiveFeedback({
                          speaker: speakerName,
                          badge: def.requiresSecondCycle
                            ? 'SECOND CYCLE ECHO'
                            : def.createsPromise
                            ? 'PROMISE RECORDED'
                            : am.label,
                          text: def.reply,
                          note: def.consequenceNote ?? def.createsPromise?.summary,
                          tone: def.requiresSecondCycle ? 'anachronism' : 'match',
                        });
                      }}
                      className={`flex w-full items-start justify-between gap-2 border px-3 py-2 text-left text-xs transition-colors ${
                        asked
                          ? 'border-[#1d2633] bg-[#080c12] text-[#8c9bae] hover:border-[#324052]'
                          : def.requiresSecondCycle
                          ? 'border-[#d99b43]/60 bg-[#171209] text-[#fbe3b0] hover:border-[#eab867]'
                          : 'border-[#253244] bg-[#0b1119] text-[#dce5ef] hover:border-[#5ba4a4] hover:bg-[#0c1a1f]'
                      }`}
                    >
                      <span className="flex items-start gap-2 min-w-0">
                        {asked ? (
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5aa878]" />
                        ) : def.requiresSecondCycle ? (
                          <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#eab867]" />
                        ) : (
                          <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5ba4a4]" />
                        )}
                        <span className="min-w-0">
                          <span className="block">{def.label}</span>
                          {def.createsPromise && !asked && (
                            <span className="block font-mono text-[10px] text-[#eab867]">
                              Commits to a promise · remembered in later episodes
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        {def.requiresSecondCycle && (
                          <span className="border border-[#d99b43]/60 bg-[#21180a] px-1.5 py-0.5 font-mono text-[10px] text-[#f7cf80]">
                            2ND CYCLE
                          </span>
                        )}
                        <span className={`border px-1.5 py-0.5 font-mono text-[10px] ${am.cls}`}>
                          {asked ? 'RECALL' : am.label}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {witnessStmts.length > 0 && (
            <div className="space-y-1.5">
              <p className="font-mono text-[10px] tracking-[0.16em] text-[#5ba4a4]">
                STATEMENT CROSS-CHECK ({witnessStmts.length})
              </p>
              {witnessStmts.map((stmt) => {
                const discovered = (state.discoveredContradictions ?? []).includes(stmt.id);
                const reqId = stmt.contradictsEvidenceId!;
                const hasProof =
                  state.discoveredEvidence.includes(reqId) || state.inventory.includes(reqId);
                const proofLabel =
                  EVIDENCE_NODES.find((e) => e.id === reqId)?.title ??
                  INVENTORY_ITEMS.find((i) => i.id === reqId)?.name ??
                  reqId;
                return (
                  <div
                    key={stmt.id}
                    className={`border px-3 py-2 text-xs space-y-1.5 ${
                      discovered
                        ? 'border-[#5ba4a4]/45 bg-[#081518]'
                        : 'border-[#1f2937] bg-[#080c12]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                      <span className="text-[#939fae]">
                        {stmt.episodeCode} · {stmt.year} STATEMENT
                      </span>
                      {discovered && (
                        <span className="border border-[#5ba4a4]/60 px-1.5 py-0.5 text-[#9ee0d8]">
                          DISCREPANCY RESOLVED
                        </span>
                      )}
                    </div>
                    <p className="italic text-[#cbd5e1]">“{stmt.quote}”</p>
                    {discovered ? (
                      <p className="text-[11px] leading-snug text-[#9ee0d8]">{stmt.veracityNote}</p>
                    ) : hasProof ? (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onChallengeStatement?.(stmt.id);
                          setLiveFeedback({
                            speaker: speakerName,
                            badge: `CONTRADICTION · ${stmt.contradictionTitle ?? stmt.episodeCode}`,
                            text: stmt.followUpReply ?? stmt.contradictionExplanation ?? stmt.veracityNote,
                            note: stmt.veracityNote,
                            tone: 'match',
                          });
                        }}
                        className="inline-flex items-center gap-1.5 border border-[#d99b43]/70 bg-[#1a140a] px-2.5 py-1 font-mono text-[10px] text-[#f7dfad] hover:border-[#eab867]"
                      >
                        <ScrollText className="h-3 w-3" />
                        Challenge with {proofLabel}
                      </button>
                    ) : (
                      <p className="font-mono text-[10px] text-[#667282]">
                        Requires corroborating record to verify or challenge.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      );
    };

    return (
      <section
        className={`relative overflow-hidden ${
          compact
            ? 'space-y-2'
            : 'border border-[#2b3647] bg-[#090d14] p-5 space-y-4'
        } ${emMeta && !compact ? `bg-gradient-to-br ${emMeta.bgTint}` : ''}`}
        aria-label="Active conversation"
      >
        {!compact ? (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] pb-2 font-mono text-[10px]">
            <div className="flex items-center gap-2 text-[#d99b43]">
              <MessageSquare className="h-3.5 w-3.5" />
              <span>{activeDialogueNode ? activeDialogueNode.context : 'CONVERSATION COMPLETE'}</span>
            </div>
            <div className="flex items-center gap-3 text-[#939fae]">
              {transcript.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowTranscript((v) => !v)}
                  className="hover:text-[#eab867]"
                >
                  {showTranscript ? 'Hide Transcript' : `Transcript (${transcript.length})`}
                </button>
              )}
              {activeDialogueNode && !conversationPaused && (
                <span>1–{effectiveDialogueOptions.length} keys</span>
              )}
            </div>
          </div>
        ) : (
          activeDialogueNode && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[10px]">
              <div className="flex flex-wrap items-center gap-1.5">
                {relDesc && emMeta && (
                  <>
                    <span
                      title={relDesc.detail}
                      className={`border px-1.5 py-0.5 leading-none ${relDesc.toneCls}`}
                    >
                      {relDesc.label}
                    </span>
                    <span className={emMeta.color}>· {emMeta.label}</span>
                  </>
                )}
                {(() => {
                  const activeTag = (state.personTags ?? {})[activeDialogueNode.personId];
                  if (activeTag) {
                    const tm = INVESTIGATOR_TAG_META[activeTag];
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setTagPickerOpen((v) => !v);
                        }}
                        title="Your hunch tag — click to change"
                        className={`inline-flex items-center gap-1 border px-1.5 py-0.5 leading-none transition-opacity hover:opacity-90 ${tm.badgeCls}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${tm.dotCls}`} />
                        {tm.label}
                      </button>
                    );
                  }
                  if (!onSetPersonTag) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setTagPickerOpen((v) => !v);
                      }}
                      title="Stamp a personal hunch tag on this person"
                      className="inline-flex items-center gap-1 border border-[#243040] bg-[#0a0f16] px-1.5 py-0.5 leading-none text-[#7c8a9b] hover:border-[#d99b43] hover:text-[#eab867]"
                    >
                      <Tag className="h-2.5 w-2.5" />
                      Tag
                    </button>
                  );
                })()}
                {activeDialogueNode.echoText && (
                  <span className="truncate text-[#5ba4a4]">
                    ◇ {activeDialogueNode.echoText}
                  </span>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2.5 text-[#8fa0b3]">
                {transcript.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowTranscript((v) => !v)}
                    className="hover:text-[#eab867]"
                  >
                    {showTranscript ? 'Hide Log' : `Log (${transcript.length})`}
                  </button>
                )}
                {!conversationPaused && <span>1–{effectiveDialogueOptions.length}</span>}
              </div>
            </div>
          )
        )}

        {activeDialogueNode ? (
          <div
            className={
              compact
                ? 'space-y-2'
                : 'grid gap-4 sm:grid-cols-[172px_1fr]'
            }
          >
            {compact && tagPickerOpen && onSetPersonTag && (
              <div className="flex flex-wrap items-center gap-1">
                {INVESTIGATOR_TAG_ORDER.map((tagKey) => {
                  const cur = (state.personTags ?? {})[activeDialogueNode.personId] === tagKey;
                  const tm = INVESTIGATOR_TAG_META[tagKey];
                  return (
                    <button
                      key={tagKey}
                      type="button"
                      aria-pressed={cur}
                      onClick={() => {
                        soundEngine.playClick();
                        onSetPersonTag(activeDialogueNode.personId, cur ? null : tagKey);
                        setTagPickerOpen(false);
                      }}
                      className={`border px-1.5 py-0.5 font-mono text-[10px] leading-none transition-colors ${
                        cur
                          ? tm.activeCls
                          : 'border-[#253040] bg-[#080c12] text-[#939fae] hover:border-[#3a485d] hover:text-[#e6eaef]'
                      }`}
                    >
                      {tm.label}
                    </button>
                  );
                })}
              </div>
            )}
            {!compact && (
              <div className="flex items-center gap-3 sm:flex-col sm:items-start">
                <CharacterPortrait
                  personId={activeDialogueNode.personId}
                  size="md"
                  affinity={state.relations[activeDialogueNode.personId]}
                  emotion={cs?.emotion}
                  year={episode.year}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <strong className="truncate text-sm text-[#f0f4f8]">
                      {activeDialogueNode.speaker}
                    </strong>
                    <span className="border border-[#263244] bg-[#070a0f] px-1 py-0.5 font-mono text-[10px] leading-none text-[#939fae]">
                      {episode.year}
                    </span>
                    {(() => {
                      const activeTag = (state.personTags ?? {})[activeDialogueNode.personId];
                      if (activeTag) {
                        const tm = INVESTIGATOR_TAG_META[activeTag];
                        return (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setTagPickerOpen((v) => !v);
                            }}
                            title="Your hunch tag — click to change"
                            className={`inline-flex items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] leading-none transition-opacity hover:opacity-90 ${tm.badgeCls}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${tm.dotCls}`} />
                            {tm.label}
                          </button>
                        );
                      }
                      if (!onSetPersonTag) return null;
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setTagPickerOpen((v) => !v);
                          }}
                          title="Stamp a personal hunch tag on this person"
                          className="inline-flex items-center gap-1 border border-[#243040] bg-[#0a0f16] px-1.5 py-0.5 font-mono text-[10px] leading-none text-[#7c8a9b] hover:border-[#d99b43] hover:text-[#eab867]"
                        >
                          <Tag className="h-2.5 w-2.5" />
                          Tag
                        </button>
                      );
                    })()}
                  </div>
                  <small className="block text-xs text-[#939fae]">{activeDialogueNode.role}</small>
                  {relDesc && emMeta && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span
                        title={relDesc.detail}
                        className={`border px-1.5 py-0.5 font-mono text-[10px] leading-none ${relDesc.toneCls}`}
                      >
                        {relDesc.label}
                      </span>
                      <span className={`font-mono text-[10px] ${emMeta.color}`}>
                        · {emMeta.label}
                      </span>
                    </div>
                  )}
                  {showDetailedRelStats && cs && (
                    <div className="mt-1.5 grid grid-cols-2 gap-x-2.5 gap-y-1 border-t border-[#1a222d] pt-1.5 font-mono text-[10px] tabular-nums text-[#939fae]">
                      <span>TRUST {cs.trust}</span>
                      <span>SUSP {cs.suspicion}</span>
                      <span>COOP {cs.cooperation}</span>
                      <span>BOND {cs.attachment}</span>
                    </div>
                  )}
                  {tagPickerOpen && onSetPersonTag && (
                    <div className="mt-1.5 flex flex-wrap items-center gap-1">
                      {INVESTIGATOR_TAG_ORDER.map((tagKey) => {
                        const cur = (state.personTags ?? {})[activeDialogueNode.personId] === tagKey;
                        const tm = INVESTIGATOR_TAG_META[tagKey];
                        return (
                          <button
                            key={tagKey}
                            type="button"
                            aria-pressed={cur}
                            onClick={() => {
                              soundEngine.playClick();
                              onSetPersonTag(activeDialogueNode.personId, cur ? null : tagKey);
                              setTagPickerOpen(false);
                            }}
                            className={`border px-1.5 py-0.5 font-mono text-[10px] leading-none transition-colors ${
                              cur
                                ? tm.activeCls
                                : 'border-[#253040] bg-[#080c12] text-[#939fae] hover:border-[#3a485d] hover:text-[#e6eaef]'
                            }`}
                          >
                            {tm.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}
            <div className="space-y-3">
              {memGreeting && (
                <p
                  className={`border-l-2 pl-2.5 font-mono text-[10px] leading-snug ${
                    memGreeting.kind === 'promise'
                      ? 'border-[#d99b43] text-[#f7cf80]'
                      : memGreeting.kind === 'temporal'
                      ? 'border-[#5ba4a4] text-[#9ee0d8]'
                      : memGreeting.kind === 'second_cycle'
                      ? 'border-[#eab867] text-[#fbe3b0]'
                      : 'border-[#475569] text-[#a9b4c2]'
                  }`}
                >
                  {memGreeting.text}
                </p>
              )}
              {(() => {
                if (!speakerId) return null;
                const moment = getCharacterPsychMoment(
                  speakerId,
                  episode,
                  state,
                  currentTension.level
                );
                if (!moment) return null;
                return (
                  <div className="border-l-2 border-[#e38d66]/65 bg-[#120d0c]/75 px-2.5 py-1.5 text-[11px]">
                    <span className="block font-mono text-[10px] tracking-[0.14em] text-[#e38d66]">
                      {moment.label}
                    </span>
                    <p className="italic text-[#dfd2cc]">{moment.quote}</p>
                  </div>
                );
              })()}
              {activeDialogueNode.echoText && !compact && (
                <p className="font-mono text-[11px] text-[#5ba4a4]">◇ {activeDialogueNode.echoText}</p>
              )}
              {conversationPaused ? (
                <div className="space-y-3 border border-[#2c3849] bg-[#070b11] p-4">
                  <p className="font-mono text-[10px] tracking-widest text-[#939fae]">
                    CONVERSATION PAUSED · YOU STEPPED BACK
                  </p>
                  <p className="text-xs italic leading-relaxed text-[#cbd5e1]">
                    {prof?.earlyExitReply ?? `${activeDialogueNode.speaker} waits quietly while you gather your thoughts.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setConversationPaused(false);
                    }}
                    className="bg-[#d99b43] px-4 py-2 font-mono text-[11px] font-semibold tracking-wider text-[#070a0f] hover:bg-[#eab867]"
                  >
                    RESUME CONVERSATION
                  </button>
                </div>
              ) : (
                <>
                  <p
                    onClick={() => {
                      if (isTyping) setTypedLen(activeDialogueNode.text.length);
                    }}
                    title={isTyping ? 'Click to reveal full line immediately' : undefined}
                    className={`max-w-[68ch] ${
                      compact ? 'reading-copy-sm text-[#f0f4f8]' : 'reading-copy text-[#f0f4f8]'
                    } ${isTyping ? 'cursor-pointer' : ''}`}
                  >
                    “{displayedQuote}
                    {isTyping ? <span className="ml-0.5 inline-block animate-pulse text-[#d99b43]">▍</span> : '”'}
                  </p>
                  {renderFeedbackBanner()}
                  <div
                    className={
                      compact && effectiveDialogueOptions.length >= 4
                        ? 'grid gap-1.5 pt-0.5 sm:grid-cols-2'
                        : 'space-y-1.5 pt-0.5'
                    }
                  >
                    {effectiveDialogueOptions.map((opt, idx) => {
                      const status = checkDialogueOption(opt, state, showDetailedRelStats);
                      const approach = inferDialogueApproach(opt);
                      const am = APPROACH_META[approach];
                      if (!status.unlocked) {
                        return (
                          <div
                            key={opt.id}
                            aria-disabled="true"
                            className={`flex w-full items-start justify-between gap-2.5 border border-dashed border-[#26303d] bg-[#080b10] text-left opacity-65 ${
                              compact ? 'px-3 py-1.5' : 'px-3.5 py-2'
                            }`}
                          >
                            <div className="flex items-start gap-2 min-w-0">
                              <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#5e6a7a]" />
                              <div className="min-w-0">
                                <span className="block text-xs text-[#7d8a9a] line-through decoration-[#3e4a59]">
                                  {opt.label}
                                </span>
                                <span className="block pt-0.5 font-mono text-[10px] text-[#667282]">
                                  {status.lockReason}
                                </span>
                              </div>
                            </div>
                            {status.badge && (
                              <span className="shrink-0 border border-[#2a3442] px-1.5 py-0.5 font-mono text-[10px] text-[#8c9bae]">
                                {status.badge}
                              </span>
                            )}
                          </div>
                        );
                      }
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setLiveFeedback(null);
                            setLastReply(`${activeDialogueNode.speaker}: ${opt.reply}`);
                            setLastDialogueOptionId(opt.id);
                            onDialogueOption(opt);
                          }}
                          className={`flex w-full items-start justify-between gap-2.5 border text-left transition-colors ${
                            compact ? 'px-3 py-1.5 text-xs' : 'px-3.5 py-2.5 text-xs sm:text-sm'
                          } ${
                            status.isSpecial
                              ? opt.isPresentEvidence
                                ? 'border-[#d99b43]/70 bg-[#17120a] text-[#f7dfad] hover:border-[#eab867] hover:bg-[#22190c]'
                                : 'border-[#447c7c]/80 bg-[#091619] text-[#d6f0ed] hover:border-[#5ba4a4] hover:bg-[#0e2226]'
                              : 'border-[#253040] bg-[#0e141d] text-[#e6eaef] hover:border-[#d99b43] hover:bg-[#17130d]'
                          }`}
                        >
                          <span className="flex items-start gap-2.5 min-w-0">
                            <span
                              className={`mt-0.5 font-mono text-xs ${
                                status.isSpecial && !opt.isPresentEvidence
                                  ? 'text-[#5ba4a4]'
                                  : 'text-[#d99b43]'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            <span>{opt.label}</span>
                          </span>
                          <span className="mt-0.5 flex shrink-0 items-center gap-1.5">
                            <span className={`border px-1.5 py-0.5 font-mono text-[10px] tracking-wider ${am.cls}`}>
                              {am.label}
                            </span>
                            {status.badge && !opt.isPresentEvidence && (
                              <span className="border border-[#5ba4a4]/60 px-1.5 py-0.5 font-mono text-[10px] tracking-wider text-[#7cc2be]">
                                {status.badge}
                              </span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Secondary contextual conversation actions */}
                  <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-[10px]">
                    {onPresentEvidence && (
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setEvidenceDrawerOpen((v) => !v);
                        }}
                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 transition-colors ${
                          evidenceDrawerOpen
                            ? 'border-[#d99b43] bg-[#1a140a] text-[#f7dfad]'
                            : 'border-[#263244] bg-[#080c12] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#eab867]'
                        }`}
                      >
                        <Briefcase className="h-3 w-3" />
                        Present Evidence ({presentableItems.length})
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        if (speakerId) onRemainSilent?.(speakerId);
                        setLiveFeedback({
                          speaker: activeDialogueNode.speaker,
                          badge: 'SILENCE',
                          text:
                            prof?.silenceReply ??
                            `${activeDialogueNode.speaker} studies the quiet between you before waiting for your answer.`,
                          tone: 'neutral',
                        });
                      }}
                      className="border border-[#263244] bg-[#080c12] px-2.5 py-1.5 text-[#a9b4c2] hover:border-[#475569] hover:text-[#f0f4f8]"
                    >
                      Remain silent
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setEvidenceDrawerOpen(false);
                        setConversationPaused(true);
                      }}
                      className="border border-[#202938] bg-[#070a0f] px-2.5 py-1.5 text-[#7c8a9b] hover:border-[#3a485d] hover:text-[#cbd5e1]"
                    >
                      Step back
                    </button>
                  </div>
                </>
              )}
              {renderEvidenceDrawer()}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {speakerId && relDesc && emMeta && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#1a222d] bg-[#080c12]/85 px-3 py-2">
                <div className="flex items-center gap-2.5">
                  <CharacterPortrait
                    personId={speakerId}
                    size="sm"
                    affinity={state.relations[speakerId]}
                    emotion={cs?.emotion}
                  />
                  <div>
                    <strong className="block text-xs text-[#f0f4f8]">{speakerName}</strong>
                    <span className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <span className={`border px-1.5 py-0.5 leading-none ${relDesc.toneCls}`}>
                        {relDesc.label}
                      </span>
                      <span className={emMeta.color}>· {emMeta.label}</span>
                    </span>
                  </div>
                </div>
                {onPresentEvidence && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setEvidenceDrawerOpen((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] transition-colors ${
                      evidenceDrawerOpen
                        ? 'border-[#d99b43] bg-[#1a140a] text-[#f7dfad]'
                        : 'border-[#263244] bg-[#0c121b] text-[#cbd5e1] hover:border-[#d99b43]'
                    }`}
                  >
                    <Briefcase className="h-3 w-3" />
                    Present Evidence ({presentableItems.length})
                  </button>
                )}
              </div>
            )}
            {lastReply ? (() => {
              const splitIdx = lastReply.indexOf(': ');
              const spk = splitIdx > 0 ? lastReply.slice(0, splitIdx) : null;
              const body = splitIdx > 0 ? lastReply.slice(splitIdx + 2) : lastReply;
              return (
                <div className="border-l-2 border-[#d99b43]/55 bg-[#080d14]/80 px-3.5 py-2.5 space-y-1">
                  {spk && (
                    <span className="block font-mono text-[10px] tracking-[0.14em] text-[#eab867] uppercase">
                      {spk} · Last Reply
                    </span>
                  )}
                  <p className="reading-copy-sm text-[#dce5ef]">{body}</p>
                </div>
              );
            })() : (
              <p className="text-xs text-[#939fae]">
                Main testimony complete. You can still follow optional leads, present newly found evidence, or move on to the puzzle.
              </p>
            )}
            {renderFeedbackBanner()}
            {renderEvidenceDrawer()}
          </div>
        )}

        {!conversationPaused && renderOptionalAndContradictions()}

        {(showTranscript || (compact && !activeDialogueNode)) && transcript.length > 0 && (
          <div className="space-y-2 border-t border-[#1a222d] pt-3 text-xs text-[#939fae]">
            {transcript.map((item, i) => (
              <div key={i} className="space-y-0.5 border-b border-[#141c27] pb-2 last:border-0">
                <p>
                  <strong className="text-[#e6eaef]">{item.speaker}:</strong> “{item.text}”
                </p>
                <p className="text-[#d99b43]">→ You: {item.choiceLabel}</p>
                <p className="italic text-[#cbd5e1]">{item.reply}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  const renderPuzzleContent = (compact: boolean) => (
    <>
      {puzzleFocus && (
        <div
          aria-hidden="true"
          onClick={() => onTogglePuzzleFocus(false)}
          className="fixed inset-0 z-40 bg-[#04060a]/80 backdrop-blur-[2px]"
        />
      )}
      <section
        ref={puzzleRef}
        className={
          puzzleFocus
            ? 'fixed inset-2 z-50 m-auto max-h-[calc(100dvh-1rem)] max-w-2xl space-y-3 overflow-x-hidden overflow-y-auto cockpit-scroll border border-[#d99b43] bg-[#0a0e14] p-3.5 shadow-2xl sm:inset-4 sm:max-h-[90dvh] sm:space-y-4 sm:p-6'
            : compact
            ? 'min-w-0 max-w-full space-y-3.5'
            : 'min-w-0 max-w-full space-y-4 border-t border-[#1f2733] pt-6'
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">
              {compact ? 'PHASE 3 · PUZZLE' : 'STEP 3'}
            </span>
            <h3 className={compact ? 'text-base font-semibold text-[#f0f4f8]' : 'text-lg font-semibold text-[#f0f4f8]'}>
              Resolve what blocks you
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onChangeDifficulty && (
              <label className="inline-flex items-center gap-1.5 border border-[#253040] bg-[#080c12] px-2 py-1 font-mono text-[10px] text-[#939fae]">
                <span className="hidden sm:inline">PROTOCOL</span>
                <select
                  value={puzzleDifficulty}
                  onChange={(e) => onChangeDifficulty(e.target.value as PuzzleDifficulty)}
                  aria-label="Puzzle difficulty"
                  className="bg-transparent font-mono text-[11px] outline-none cursor-pointer"
                  style={{ color: DIFFICULTY_META[puzzleDifficulty].accent }}
                >
                  <option value="story" className="bg-[#0c1118] text-[#f0f4f8]">
                    Listener
                  </option>
                  <option value="standard" className="bg-[#0c1118] text-[#f0f4f8]">
                    Investigator
                  </option>
                  <option value="archivist" className="bg-[#0c1118] text-[#f0f4f8]">
                    Archivist
                  </option>
                </select>
              </label>
            )}
            <button
              type="button"
              onClick={onOpenAssist}
              className="font-mono text-xs text-[#939fae] hover:text-[#eab867]"
            >
              Assist
            </button>
            <button
              type="button"
              onClick={() => onTogglePuzzleFocus(!puzzleFocus)}
              className="inline-flex items-center gap-1 border border-[#253040] px-2.5 py-1 font-mono text-[11px] text-[#cbd5e1] hover:border-[#d99b43]"
            >
              {puzzleFocus ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              {puzzleFocus ? 'Exit Focus' : 'Focus'}
            </button>
          </div>
        </div>

        {puzzleFocus && pinnedNodes.length > 0 && (
          <div className="border border-[#1f2733] bg-[#070a0f] px-3 py-2 font-mono text-[11px] text-[#eab867]">
            Pinned: {pinnedNodes.map((n) => `${n!.title} — ${n!.summary}`).join(' | ')}
          </div>
        )}

        {(() => {
          const verifiedTips = getConfirmedInsightsForEpisode(state, episode.id);
          if (verifiedTips.length === 0) return null;
          return (
            <div className="border border-[#2e4b3c] bg-[#0a1410] px-3 py-2 space-y-1">
              <span className="block font-mono text-[10px] tracking-widest text-[#77c294]">
                ✓ VERIFIED CASE INSIGHT{verifiedTips.length > 1 ? 'S' : ''}
              </span>
              {verifiedTips.map((tip) => (
                <p key={tip.theoryId} className="text-xs leading-snug text-[#cfe0d7]">
                  <strong className="font-semibold text-[#f0f4f8]">{tip.label}:</strong> {tip.insight}
                </p>
              ))}
            </div>
          );
        })()}

        <PuzzleWorkbench
          puzzle={episode.puzzle}
          episodeIndex={episode.index}
          difficulty={puzzleDifficulty}
          progress={puzzleProg}
          hintDetail={hintDetail}
          assistRequest={assistRequest}
          onConsumeAssist={onConsumeAssist}
          onAttempt={onPuzzleAttempt}
          onSolve={onPuzzleSolve}
          onReplay={onReplayPuzzle}
          onCancelReplay={onCancelPuzzleReplay}
          onMessage={onMessage}
        />
      </section>
    </>
  );

  const renderOutcomeCard = (compact: boolean) => {
    if (!pendingOutcome || !chosenChoice) return null;
    return (
      <section
        className={
          compact
            ? 'border border-[#d99b43]/60 bg-[#110f0b] p-4 sm:p-5 space-y-4'
            : 'border border-[#d99b43]/60 bg-[#110f0b] p-6 sm:p-8 space-y-5'
        }
        aria-live="polite"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2b2419] pb-2.5 font-mono text-[10px]">
          <span className="text-[#eab867]">DECISION LOCKED IN · {episode.code}</span>
          <span className="text-[#77c294]">AUTOSAVED</span>
        </div>

        <div className="space-y-1.5">
          <p className="font-mono text-[10px] tracking-widest text-[#939fae]">CHOICE RECORDED</p>
          <h3 className={compact ? 'font-display text-2xl font-semibold text-[#f0f4f8]' : 'font-display text-3xl font-semibold text-[#f0f4f8]'}>
            {chosenChoice.outcomeTitle}
          </h3>
          <p className={compact ? 'reading-copy-sm text-[#d8dce1]' : 'reading-copy text-[#d8dce1]'}>
            {chosenChoice.outcomeText}
          </p>
        </div>

        <p className="font-mono text-xs text-[#eab867]">{chosenChoice.changes.join(' · ')}</p>

        <div className="border border-[#252c36] bg-[#0a0d12] p-3.5 space-y-1">
          <span className="font-mono text-[10px] tracking-widest text-[#5ba4a4]">NEXT TRANSMISSION</span>
          <strong className="block text-sm text-[#f0f4f8]">{episode.nextHookTitle}</strong>
          <p className="text-xs text-[#939fae]">{episode.nextHookText}</p>
        </div>

        <div className="grid grid-cols-3 gap-3 border-y border-[#242a33] py-2.5 font-mono text-xs tabular-nums">
          <div>
            <span className="block text-[10px] text-[#667282]">ROUTE</span>
            <strong className="text-[#eab867]">{route.id}</strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#667282]">CASE</span>
            <strong className="text-[#f0f4f8]">{casePct}%</strong>
          </div>
          <div>
            <span className="block text-[10px] text-[#667282]">NEXT</span>
            <strong className="text-[#f0f4f8]">
              {episode.index < EPISODES.length - 1 ? EPISODES[episode.index + 1].code : 'ENDING'}
            </strong>
          </div>
        </div>

        {guidance && (guidance.caseCount > 0 || guidance.mapCount > 0 || guidance.itemsCount > 0) && (
          <div className="border border-[#22303c] bg-[#080d14] px-3 py-2.5 space-y-2">
            <span className="block font-mono text-[10px] tracking-widest text-[#939fae]">
              OPTIONAL · ACTIVE LEADS BEFORE ADVANCING
            </span>
            <div className="flex flex-wrap gap-2">
              {guidance.caseCount > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenCaseTab
                      ? onOpenCaseTab(guidance.casePreferredTab)
                      : onOpenCaseFile()
                  }
                  className="inline-flex items-center gap-1.5 border border-[#d99b43]/55 bg-[#19130a] px-2.5 py-1 font-mono text-[10px] text-[#f7dfad] transition-colors hover:border-[#eab867] hover:bg-[#241b0e]"
                >
                  <FileSearch className="h-3 w-3 text-[#eab867]" />
                  {guidance.readyTheories.length > 0
                    ? `${guidance.readyTheories.length} ${guidance.readyTheories.length === 1 ? 'theory' : 'theories'} ready`
                    : guidance.readyLinks.length > 0
                    ? `${guidance.readyLinks.length} ${guidance.readyLinks.length === 1 ? 'link' : 'links'} ready`
                    : `${guidance.readyConfrontations.length} contradiction${guidance.readyConfrontations.length === 1 ? '' : 's'}`}
                  {' →'}
                </button>
              )}
              {guidance.mapCount > 0 && onOpenMapAt && (
                <button
                  type="button"
                  onClick={() => {
                    const first = guidance.unscannedAnomalies[0];
                    onOpenMapAt(first.locId, first.year);
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#5ba4a4]/55 bg-[#09181b] px-2.5 py-1 font-mono text-[10px] text-[#a9e8e1] transition-colors hover:border-[#70d6d1] hover:bg-[#0f252a]"
                >
                  <Compass className="h-3 w-3 text-[#70d6d1]" />
                  {guidance.mapCount} unscanned {guidance.mapCount === 1 ? 'anomaly' : 'anomalies'} →
                </button>
              )}
              {guidance.itemsCount > 0 && onOpenInventory && (
                <button
                  type="button"
                  onClick={onOpenInventory}
                  className="inline-flex items-center gap-1.5 border border-[#324354] bg-[#0e151f] px-2.5 py-1 font-mono text-[10px] text-[#d5e0ec] transition-colors hover:border-[#d99b43] hover:text-[#f7dfad]"
                >
                  <Briefcase className="h-3 w-3 text-[#eab867]" />
                  {guidance.activeInSceneItemCount > 0
                    ? `${guidance.activeInSceneItemCount} item usable here`
                    : `${guidance.uninspectedOwnedItems.length} unexamined ${guidance.uninspectedOwnedItems.length === 1 ? 'item' : 'items'}`}
                  {' →'}
                </button>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onContinueNextEpisode}
            className="inline-flex items-center gap-2 bg-[#d99b43] px-5 py-2.5 text-xs font-semibold tracking-widest text-[#07090d] hover:bg-[#eab867]"
          >
            {episode.index === EPISODES.length - 1 ? 'RECEIVE FINAL TRANSMISSION' : 'CONTINUE TO NEXT EPISODE'}
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenCaseFile}
            className="border border-[#2c3849] bg-[#131922] px-4 py-2.5 text-xs font-medium text-[#e6eaef] hover:border-[#d99b43]"
          >
            Review Case File
          </button>
        </div>
      </section>
    );
  };

  const renderDecisionContent = (compact: boolean) => (
    <section
      ref={decisionRef}
      className={compact ? 'space-y-3.5' : 'space-y-4 border-t border-[#1f2733] pt-6'}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">
            {compact ? 'PHASE 4 · DECISION' : 'STEP 4'}
          </span>
          <h3 className={compact ? 'text-base font-semibold text-[#f0f4f8]' : 'text-lg font-semibold text-[#f0f4f8]'}>
            Make the episode decision
          </h3>
        </div>
        <span className="font-mono text-[11px] text-[#939fae]">
          {chosenChoice
            ? 'Recorded in this timeline'
            : decisionReady
            ? 'Ready to decide'
            : 'Locked until steps complete'}
        </span>
      </div>

      {!chosenChoice &&
        guidance &&
        (guidance.openContradictions.length > 0 ||
          guidance.readyTheories.length > 0 ||
          guidance.readyLinks.length > 0) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border border-[#d99b43]/40 bg-[#14100a] px-3 py-2 font-mono text-[10px]">
            <span className="text-[#e7cf9d]">
              <strong className="text-[#eab867]">CASE NOTE ·</strong>{' '}
              {[
                guidance.openContradictions.length > 0
                  ? `${guidance.openContradictions.length} unresolved ${guidance.openContradictions.length === 1 ? 'contradiction' : 'contradictions'}`
                  : null,
                guidance.readyTheories.length > 0
                  ? `${guidance.readyTheories.length} ${guidance.readyTheories.length === 1 ? 'theory' : 'theories'} ready`
                  : null,
                guidance.readyLinks.length > 0
                  ? `${guidance.readyLinks.length} ${guidance.readyLinks.length === 1 ? 'link' : 'links'} unpinned`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
            <button
              type="button"
              onClick={() =>
                onOpenCaseTab
                  ? onOpenCaseTab(guidance.casePreferredTab)
                  : onOpenCaseFile()
              }
              className="shrink-0 text-[#eab867] hover:underline"
            >
              Check Case →
            </button>
          </div>
        )}

      {chosenChoice ? (
        <div className="border border-[#2f4538] bg-[#0d1611] p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="text-[#77c294]">✓ DECISION RECORDED · {chosenChoice.routeLean}</span>
            <span className="text-[#939fae]">LOCKED IN THIS TIMELINE</span>
          </div>
          <strong className="block font-display text-2xl text-[#f0f4f8]">{chosenChoice.title}</strong>
          <p className="text-xs leading-relaxed text-[#cbd5e1]">{chosenChoice.outcomeText}</p>
          <p className="font-mono text-[11px] text-[#eab867]">{chosenChoice.changes.join(' · ')}</p>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={onContinueNextEpisode}
              className="inline-flex items-center gap-1.5 bg-[#d99b43] px-4 py-2 text-xs font-semibold tracking-wider text-[#07090d] hover:bg-[#eab867]"
            >
              {episode.index === EPISODES.length - 1 ? 'View Final Transmission' : 'Continue Forward'}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenChapterSelect}
              className="border border-[#2c3849] bg-[#131922] px-4 py-2 text-xs text-[#cbd5e1] hover:border-[#d99b43]"
            >
              Branch via Checkpoint
            </button>
          </div>
        </div>
      ) : !decisionReady ? (
        <div className="flex flex-wrap items-center justify-between gap-4 border border-[#1f2733] bg-[#080c12] p-4">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#667282]" />
            <div>
              <strong className="block text-sm text-[#cbd5e1]">Not ready yet.</strong>
              <p className="text-xs text-[#8a98a8]">
                {inspected.length < episode.minInspectToDecide
                  ? `Inspect at least ${episode.minInspectToDecide} clue(s) in the scene (${inspected.length}/${episode.minInspectToDecide}).`
                  : `Resolve "${episode.puzzle.title}" in the Puzzle phase to unlock your decision.`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleFocusAction}
            className="border border-[#2c3849] bg-[#131922] px-3.5 py-2 text-xs text-[#e6eaef] hover:border-[#d99b43]"
          >
            {inspected.length < episode.minInspectToDecide ? 'Back to Scene' : 'Open Puzzle'}
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          <div className="space-y-1">
            <p className="font-mono text-[10px] tracking-widest text-[#d99b43]">THE SIGNAL IS WAITING</p>
            <h4 className={compact ? 'font-display text-2xl font-semibold text-[#f0f4f8]' : 'font-display text-3xl font-semibold text-[#f0f4f8]'}>
              {episode.decisionTitle}
            </h4>
            <p className="text-xs sm:text-sm text-[#939fae]">{episode.decisionContext}</p>
            {episode.riskPreview && (
              <p className="pt-0.5 font-mono text-[11px] text-[#5ba4a4]">{episode.riskPreview}</p>
            )}
          </div>

          <div className="grid gap-2.5">
            {episode.choices.map((ch) => {
              const reqTheory = ch.requiresTheoryId
                ? THEORIES.find((t) => t.id === ch.requiresTheoryId)
                : undefined;
              const lockedByTheory =
                !!ch.requiresTheoryId && !state.confirmedTheories.includes(ch.requiresTheoryId);
              const foresight = showForesight
                ? getForesightChoiceStatus(episode.id, ch.id, state)
                : null;
              if (lockedByTheory) {
                return (
                  <div
                    key={ch.id}
                    className="flex flex-col gap-1.5 border border-[#2a2322] bg-[#0a0b10] p-3.5 text-left"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                      <div className="flex items-center gap-2">
                        <span className="text-[#939fae]">{ch.routeLean}</span>
                        {foresight === 'prior_cycle' && (
                          <span className="border border-[#5ba4a4]/40 bg-[#0b181b] px-1.5 py-0.5 text-[#70c7c4]">
                            SEEN PRIOR CYCLE
                          </span>
                        )}
                        {foresight === 'unexplored' && (
                          <span className="border border-[#d99b43]/40 bg-[#17120a] px-1.5 py-0.5 text-[#eab867]">
                            UNEXPLORED PATH
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={onOpenTheories}
                        className="text-[#eab867] hover:underline"
                      >
                        Requires theory: {reqTheory?.title ?? 'Case File'} → Open Theories
                      </button>
                    </div>
                    <strong className="text-sm sm:text-base font-semibold text-[#9aa6b4]">
                      {ch.title}
                    </strong>
                    <p className="text-xs text-[#7b8a9b]">{ch.summary}</p>
                    <small className="text-[11px] text-[#5e6a7a]">{ch.impactNote}</small>
                  </div>
                );
              }
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onMakeDecision(ch)}
                  className="group flex flex-col gap-1 border border-[#2c3849] bg-[#0c1118] p-3.5 text-left transition-colors hover:border-[#d99b43] hover:bg-[#14110c]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                    <div className="flex items-center gap-2">
                      <span className="text-[#d99b43]">{ch.routeLean}</span>
                      {foresight === 'prior_cycle' && (
                        <span className="border border-[#5ba4a4]/40 bg-[#0b181b] px-1.5 py-0.5 text-[#70c7c4]">
                          SEEN PRIOR CYCLE
                        </span>
                      )}
                      {foresight === 'unexplored' && (
                        <span className="border border-[#d99b43]/40 bg-[#17120a] px-1.5 py-0.5 text-[#eab867]">
                          UNEXPLORED PATH
                        </span>
                      )}
                    </div>
                    <span className="text-[#667282] group-hover:text-[#eab867]">Select →</span>
                  </div>
                  <strong className="text-sm sm:text-base font-semibold text-[#f0f4f8]">
                    {ch.title}
                  </strong>
                  <p className="text-xs text-[#cbd5e1]">{ch.summary}</p>
                  <small className="text-[11px] text-[#7c8999]">{ch.impactNote}</small>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );

  // ---------------- CINEMATIC 2.5D EXPLORATION STAGE (RECOMMENDED) ----------------

  if (isCinematic) {
    const fallbackNode = episode.dialogue?.[0] ?? null;
    const stageSpeakerId = activeDialogueNode?.personId ?? fallbackNode?.personId ?? null;
    const stageSpeakerPerson = PEOPLE.find((p) => p.id === stageSpeakerId);
    const stageSpeakerName =
      activeDialogueNode?.speaker ??
      fallbackNode?.speaker ??
      stageSpeakerPerson?.name ??
      'Contact';
    const stageSpeakerRole =
      activeDialogueNode?.role ?? fallbackNode?.role ?? stageSpeakerPerson?.role ?? undefined;
    const stageDialogueContext = activeDialogueNode?.context ?? fallbackNode?.context ?? undefined;
    const activeDialogueText = activeDialogueNode?.text ?? null;
    const rawNpcLine =
      liveFeedback?.text ??
      (lastReply && lastReply.startsWith(`${stageSpeakerName}: `)
        ? lastReply.slice(stageSpeakerName.length + 2)
        : lastReply) ??
      activeDialogueNode?.text ??
      null;
    const dialogueBubbleLine = rawNpcLine;
    const dialogueBubbleSpeaker = liveFeedback?.speaker ?? stageSpeakerName;
    const lastPlayerSpeech =
      transcript.length > 0 ? transcript[transcript.length - 1].choiceLabel : null;

    return (
      <div className="relative h-full w-full min-h-0 min-w-0">
        <ExplorationStage
          state={state}
          episode={episode}
          settings={settings}
          currentRoomId={currentRoomId}
          envProfile={envProfile}
          eraTreatment={eraTreatment}
          eraAccent={eraAccent}
          nowTask={nowTask}
          roomHotspots={roomHotspots}
          inspected={inspected}
          totalHotspots={totalHotspots}
          ambientProps={ambientProps}
          propStates={propStates}
          activePropNote={activePropNote}
          onClosePropNote={() => setActivePropNote(null)}
          hiddenInkDecals={hiddenInkDecals}
          flashlightOn={flashlightOn}
          onToggleFlashlight={() => setFlashlightOn((v) => !v)}
          pulseActive={pulseActive}
          onTriggerPulse={onTriggerPulse}
          modalBlocked={modalBlocked}
          tabHidden={tabHidden}
          highlightedHotspotId={highlightedHotspotId}
          showLocationSlate={showLocationSlate}
          onDismissLocationSlate={() => setShowLocationSlate(false)}
          activeDiscovery={activeDiscovery}
          onCloseDiscovery={() => setActiveDiscovery(null)}
          activeAnomaly={activeAnomaly}
          activeEcho={activeEcho}
          activeSilenceCaption={activeSilenceCaption}
          memoryShift={memoryShift}
          previewEventMode={previewEventMode}
          silhouetteDismissed={silhouetteDismissed}
          onDismissSilhouette={() => setSilhouetteDismissed(true)}
          psychActionsTaken={
            activeAnomaly
              ? psychState.anomalyJournal[activeAnomaly.id]?.actionsTaken ?? []
              : []
          }
          onAnomalyAction={(anom, act) => {
            if (act === 'signalos') {
              onAnomalyAction?.(anom, act, envProfile.archetype);
              onOpenTerminal?.();
              return;
            }
            const primaryPerson = episode.dialogue?.[0]?.personId ?? anom.relatedPeople[0];
            onAnomalyAction?.(anom, act, envProfile.archetype, act === 'ask_char' ? primaryPerson : undefined);
            if (act === 'ask_char' && primaryPerson) {
              const rx = getCharacterReactionToAnomaly(primaryPerson, anom.id, episode.year);
              const pName = PEOPLE.find((p) => p.id === primaryPerson)?.name ?? primaryPerson;
              if (rx) {
                setLiveFeedback({
                  speaker: pName,
                  badge: rx.skeptical ? 'SKEPTICAL REACTION' : 'ANOMALY REACTION',
                  text: rx.quote,
                  note: `Logged in Anomaly Journal under "${anom.title}".`,
                  tone: rx.skeptical ? 'warn' : 'match',
                });
              }
            }
          }}
          onDismissAnomaly={() => {
            setActiveAnomaly(null);
            setPreviewEventMode(false);
          }}
          onDismissEcho={() => {
            setActiveEcho(null);
            setPreviewEventMode(false);
          }}
          onDismissMemoryShift={() => onDismissMemoryShift?.()}
          onThunderStrike={() => {
            soundEngine.playThunder();
            triggerMicroShake();
          }}
          onInspectHotspot={handleInspect}
          onInteractProp={handleInteractProp}
          onChangeRoom={onChangeRoom}
          hasDialogue={hasDialogue}
          dialogueFinished={dialogueFinished}
          speakerId={stageSpeakerId}
          speakerName={stageSpeakerName}
          speakerRole={stageSpeakerRole}
          dialogueContext={stageDialogueContext}
          activeDialogueText={activeDialogueText}
          dialogueBubbleLine={dialogueBubbleLine}
          dialogueBubbleSpeaker={dialogueBubbleSpeaker}
          lastPlayerSpeech={lastPlayerSpeech}
          dialogueTranscriptCount={transcript.length}
          puzzleProg={puzzleProg}
          decisionReady={decisionReady}
          pendingOutcome={pendingOutcome}
          chosenChoice={chosenChoice}
          radioOpen={radioOpen}
          radioNear866={radioOpen && Math.abs(radioFreqMhz - 86.6) <= 0.2}
          cassetteOpen={cassetteOpen}
          availableTapesCount={availableTapes.length + personalTapes.length}
          onToggleRadio={handleToggleRadioDrawer}
          onToggleCassette={handleToggleCassetteDrawer}
          onOpenCaseFile={onOpenCaseFile}
          onOpenMapAt={onOpenMapAt}
          onOpenInventory={onOpenInventory}
          onOpenTerminal={onOpenTerminal}
          onOpenArcade={onOpenArcade}
          onOpenAssist={onOpenAssist}
          onOpenShareModal={() => {
            setShareCapturedPhoto(null);
            setShareInitialTab('studio');
            setShareModalOpen(true);
          }}
          onOpenPhotoStudio={(capture) => {
            setShareCapturedPhoto(capture);
            setShareInitialTab('studio');
            setShareModalOpen(true);
          }}
          onOpenReplayGallery={() => {
            setShareCapturedPhoto(null);
            setShareInitialTab('replay');
            setShareModalOpen(true);
          }}
          onChangeLayoutMode={onChangeLayoutMode}
          onContinueNextEpisode={onContinueNextEpisode}
          milestoneSequence={milestoneSequence}
          onOpenDreamSequence={onOpenDreamSequence}
          storyTabRequest={storyTabRequest}
          scrollToPuzzleSignal={scrollToPuzzleSignal}
          puzzleFocus={puzzleFocus}
          savedPosition={state.exploration?.playerPositionByEpisode?.[episode.id] ?? null}
          onSavePosition={onSaveExplorationPosition}
          onMarkOpeningSeen={onMarkOpeningSeen}
          canReplayOpening={canReplayS1E1Opening}
          replayOpeningSeq={replayOpeningSeq}
          lastDialogueOptionId={lastDialogueOptionId}
          presentEvidencePulseSeq={presentEvidenceState?.seq ?? 0}
          evidenceReactionTone={presentEvidenceState?.tone ?? null}
          savedFieldJournalNote={state.exploration?.fieldJournalByEpisode?.[episode.id] ?? ''}
          onSaveFieldJournalNote={onSaveFieldJournalNote}
          onCaptureFieldPhoto={onCaptureFieldPhoto}
          onOpenPhotoLab={onOpenPhotoLab}
          renderDiscoveryCard={() => renderDiscoveryCard(false)}
          renderDiscoveryActions={() => (
            <>
              {renderDiscoveryInteractiveFooter()}
              {renderFieldToolReactions(true)}
            </>
          )}
          renderDialogueContent={() => renderDialogueContent(true)}
          renderPuzzleContent={() => renderPuzzleContent(true)}
          renderDecisionContent={() => renderDecisionContent(true)}
          renderOutcomeCard={() => renderOutcomeCard(true)}
          renderNarrativeBlocks={() => renderNarrativeBlocks(true)}
          renderFieldToolReactions={() => renderFieldToolReactions(true)}
        />

        {radioOpen && onLogRadioStation && (
          <>
            <div
              aria-hidden="true"
              onClick={() => handleToggleRadioDrawer(false)}
              className="fixed inset-0 z-30 bg-[#04060a]/55 lg:pointer-events-none lg:bg-transparent"
            />
            <div
              role="dialog"
              aria-label="Pocket dead-band FM radio"
              className="safe-bottom-sheet fixed inset-x-2 z-40 max-h-[76dvh] overflow-y-auto cockpit-scroll shadow-[0_24px_60px_rgba(0,0,0,0.88)] sm:inset-x-3 lg:inset-x-auto lg:right-5 lg:bottom-4 lg:w-[500px]"
            >
              <PocketRadioDrawer
                year={episode.year}
                paradox={state.stats.paradox}
                tunedIds={state.tunedFrequencies ?? []}
                onLogStation={onLogRadioStation}
                onFrequencyProbe={setRadioFreqMhz}
                onOpenTerminal={onOpenTerminal}
                onClose={() => handleToggleRadioDrawer(false)}
              />
            </div>
          </>
        )}

        {cassetteOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => handleToggleCassetteDrawer(false)}
              className="fixed inset-0 z-30 bg-[#04060a]/55 lg:pointer-events-none lg:bg-transparent"
            />
            <div
              role="dialog"
              aria-label="Portable cassette player"
              className="safe-bottom-sheet fixed inset-x-2 z-40 max-h-[76dvh] overflow-y-auto cockpit-scroll shadow-[0_24px_60px_rgba(0,0,0,0.88)] sm:inset-x-3 lg:inset-x-auto lg:right-5 lg:bottom-4 lg:w-[540px]"
            >
              <CassettePlayerDeck
                tape={episode.cassette}
                availableTapes={availableTapes}
                personalTapes={personalTapes}
                playedIds={state.playedCassettes}
                reversedIds={state.reversedTapes ?? []}
                voiceEnabled={voiceBroadcasts}
                onToggleVoice={onToggleVoiceBroadcasts}
                onDiscoverReverseSecret={onDiscoverReverseSecret}
                onPlaybackChange={onCassettePlaybackChange}
                onOpenTerminal={onOpenTerminal}
                onClose={() => handleToggleCassetteDrawer(false)}
                onComplete={onCassetteComplete}
              />
            </div>
          </>
        )}

        {shareModalOpen && (
          <Suspense fallback={null}>
            <EpisodeShareModal
              episode={episode}
              playerName={state.playerName}
              route={computeRoute(state).id}
              casePct={computeCaseResolution(state)}
              achievementsUnlocked={state.unlockedAchievements.length}
              totalAchievements={ACHIEVEMENTS.length}
              cycleCount={state.cycleCount ?? 1}
              currentRoomName={episode.rooms.find((r) => r.id === activeRoomKey)?.name}
              gameState={state}
              initialTab={shareInitialTab}
              initialTemplate={shareCapturedPhoto ? 'photo_mode' : undefined}
              capturedPhoto={shareCapturedPhoto}
              onClose={() => {
                setShareModalOpen(false);
                setShareCapturedPhoto(null);
                setShareInitialTab('studio');
              }}
              onRecordShare={({ aspect, method, spoilerShield }) => {
                trackTelemetryEvent('episode_share', {
                  episodeId: episode.id,
                  detail: `${method}:${aspect}:${spoilerShield ? 'shielded' : 'open'}`,
                  cycle: state.cycleCount ?? 1,
                });
              }}
            />
          </Suspense>
        )}
      </div>
    );
  }

  // ---------------- COCKPIT MODE (READER SPLIT-PANE) ----------------

  if (isCockpit) {
    const phaseTabs: {
      id: CockpitTab;
      step: string;
      label: string;
      done: boolean;
      dot?: 'amber' | 'teal';
      locked?: boolean;
    }[] = [
      {
        id: 'scene',
        step: '1',
        label: 'SCENE',
        done: inspected.length >= episode.minInspectToDecide,
        dot: flowStage === 'orient' || flowStage === 'investigate' ? 'amber' : undefined,
      },
      ...(hasDialogue
        ? [
            {
              id: 'talk' as const,
              step: '2',
              label: 'TALK',
              done: dialogueFinished,
              dot: !dialogueFinished ? ('teal' as const) : undefined,
            },
          ]
        : []),
      {
        id: 'puzzle',
        step: hasDialogue ? '3' : '2',
        label: 'PUZZLE',
        done: puzzleProg.solved,
        dot: flowStage === 'resolve' ? 'amber' : undefined,
      },
      {
        id: 'decide',
        step: hasDialogue ? '4' : '3',
        label: 'DECIDE',
        done: !!chosenChoiceId,
        dot: flowStage === 'decide' || pendingOutcome ? 'amber' : undefined,
        locked: !decisionReady && !chosenChoice,
      },
    ];

    // Contextual footer advance cue for right pane
    const nextFooterAction: { label: string; onClick: () => void; primary?: boolean } | null =
      pendingOutcome
        ? {
            label:
              episode.index === EPISODES.length - 1
                ? 'Final Transmission →'
                : 'Next Episode →',
            onClick: onContinueNextEpisode,
            primary: true,
          }
        : resolvedTab === 'scene'
        ? hasDialogue && !dialogueFinished
          ? { label: 'Next: Talk →', onClick: () => setActiveTab('talk') }
          : { label: 'Next: Puzzle →', onClick: () => setActiveTab('puzzle') }
        : resolvedTab === 'talk'
        ? { label: 'Next: Puzzle →', onClick: () => setActiveTab('puzzle') }
        : resolvedTab === 'puzzle'
        ? {
            label: puzzleProg.solved ? 'Next: Decide →' : 'View Decision →',
            onClick: () => setActiveTab('decide'),
            primary: puzzleProg.solved && decisionReady,
          }
        : chosenChoice
        ? {
            label:
              episode.index === EPISODES.length - 1
                ? 'Final Transmission →'
                : 'Continue Forward →',
            onClick: onContinueNextEpisode,
            primary: true,
          }
        : {
            label: '← Back to Scene',
            onClick: () => setActiveTab('scene'),
          };

    return (
      <div className="flex w-full min-w-0 max-w-full flex-col gap-2.5 lg:h-full lg:min-h-0">
        {/* Click-away layer for open HUD popovers */}
        {hudPopover !== null && (
          <div
            aria-hidden="true"
            onClick={() => setHudPopover(null)}
            className="fixed inset-0 z-20"
          />
        )}

        {/* SLIM UNIFIED TOP HUD BAR */}
        <header
          className={`relative z-30 shrink-0 border ${eraAccent.border} bg-[#0a0e15]`}
        >
          {/* Season overall progress hairline */}
          <div className="h-[2px] w-full bg-[#141a24]">
            <div
              className={`h-full transition-all duration-300 ${eraAccent.bar}`}
              style={{ width: `${seasonPct}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 px-2.5 py-2 sm:px-4">
            {/* Title + Era */}
            <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
              <span
                className={`shrink-0 border px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-[0.14em] ${eraAccent.tag} ${eraAccent.text}`}
              >
                {episode.year}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <h2 className="truncate font-display text-lg font-semibold leading-tight text-[#f0f4f8] sm:text-xl">
                    {episode.title}
                  </h2>
                  <span className="hidden shrink-0 font-mono text-[10px] tracking-[0.14em] text-[#9fb0c2] sm:inline">
                    {episode.code}
                  </span>
                </div>
                <p className="truncate font-mono text-[10px] text-[#8b98a8]">
                  <span className="text-[#d99b43]">NOW:</span> {nowTask}
                </p>
              </div>
            </div>

            {/* Compact Popover Chips + Primary CTA (never overflows narrow phones) */}
            <div className="flex w-full min-w-0 max-w-full flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end">
              {canReplayS1E1Opening && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    handleReplayOpening();
                  }}
                  title="Replay S1 E1 Opening Cinematic"
                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 border border-[#2c3849] bg-[#0d121a] px-2 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#eab867] hover:text-[#f7dfad]"
                >
                  <RotateCcw className="h-3 w-3 text-[#eab867]" />
                  <span className="hidden md:inline">Replay Intro</span>
                </button>
              )}
              {showOnboarding && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setHudPopover((p) => (p === 'guide' ? null : 'guide'));
                  }}
                  aria-expanded={hudPopover === 'guide'}
                  className={`border px-2 py-1 font-mono text-[10px] tabular-nums whitespace-nowrap transition-colors ${
                    hudPopover === 'guide'
                      ? 'border-[#5ba4a4] bg-[#0e2226] text-[#c7ece8]'
                      : 'border-[#2b3c44] bg-[#0a1318] text-[#7cc2be] hover:border-[#5ba4a4]'
                  }`}
                >
                  Guide ({onboardingDoneCount}/3)
                </button>
              )}

              {highParadox && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setHudPopover((p) => (p === 'paradox' ? null : 'paradox'));
                  }}
                  aria-expanded={hudPopover === 'paradox'}
                  className={`paradox-glitch border px-2 py-1 font-mono text-[10px] transition-colors ${
                    hudPopover === 'paradox'
                      ? 'border-[#c75a4a] bg-[#2a110e] text-[#f5c4bc]'
                      : 'border-[#5c2c26] bg-[#170b0a] text-[#e07b6b] hover:border-[#c75a4a]'
                  }`}
                >
                  Paradox {state.stats.paradox}
                  {paradoxWhisper && !paradoxWhisperRevealed ? ' · !' : ''}
                </button>
              )}

              {pinnedNodes.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setHudPopover((p) => (p === 'pinned' ? null : 'pinned'));
                  }}
                  aria-expanded={hudPopover === 'pinned'}
                  className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px] transition-colors ${
                    hudPopover === 'pinned'
                      ? 'border-[#d99b43] bg-[#1a140b] text-[#f7dfad]'
                      : 'border-[#2c342e] bg-[#0b1014] text-[#d99b43] hover:border-[#d99b43]'
                  }`}
                >
                  <Pin className="h-3 w-3" />
                  {pinnedNodes.length}
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setHudPopover((p) => (p === 'objectives' ? null : 'objectives'));
                }}
                aria-expanded={hudPopover === 'objectives'}
                className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px] tabular-nums transition-colors ${
                  hudPopover === 'objectives'
                    ? 'border-[#d99b43] bg-[#17120a] text-[#f7dfad]'
                    : 'border-[#242e3d] bg-[#0d121a] text-[#cbd5e1] hover:border-[#d99b43]'
                }`}
              >
                <ListChecks className="h-3 w-3 text-[#eab867]" />
                <span>
                  {completedObj}/{objectives.length}
                </span>
              </button>

              <button
                type="button"
                onClick={onOpenAssist}
                title="Investigation hints & assist"
                className="inline-flex items-center gap-1 border border-[#242e3d] bg-[#0d121a] px-2 py-1 font-mono text-[10px] text-[#9fb0c2] hover:border-[#d99b43] hover:text-[#eab867]"
              >
                <HelpCircle className="h-3 w-3" />
                <span className="hidden sm:inline">Assist</span>
              </button>

              {onChangeLayoutMode && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onChangeLayoutMode('cinematic');
                    }}
                    title="Switch to Cinematic 2.5D Exploration Mode"
                    className="inline-flex items-center gap-1 border border-[#2b3c44] bg-[#0a1318] px-2 py-1 font-mono text-[10px] text-[#7cc2be] hover:border-[#5ba4a4] hover:text-[#e6eaef]"
                  >
                    <span>Cinematic</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onChangeLayoutMode('feed');
                    }}
                    title="Switch to Classic vertical scrolling Feed layout"
                    className="inline-flex items-center gap-1 border border-[#242e3d] bg-[#0d121a] px-2 py-1 font-mono text-[10px] text-[#9fb0c2] hover:border-[#5ba4a4] hover:text-[#e6eaef]"
                  >
                    <ScrollText className="h-3 w-3" />
                    <span className="hidden xl:inline">Feed</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setHudPopover(null);
                  setShareModalOpen(true);
                }}
                title="Capture & share episode snapshot card"
                className="inline-flex items-center gap-1 border border-[#242e3d] bg-[#0d121a] px-2 py-1 font-mono text-[10px] text-[#9fb0c2] hover:border-[#d99b43] hover:text-[#eab867]"
              >
                <Share2 className="h-3 w-3" />
                <span className="hidden sm:inline">Share</span>
              </button>

              <button
                type="button"
                onClick={handleFocusAction}
                className="ml-auto bg-[#d99b43] px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#07090d] transition-colors hover:bg-[#eab867] whitespace-nowrap sm:ml-0 sm:px-3 sm:text-[11px]"
              >
                <span className="sm:hidden">
                  {pendingOutcome
                    ? 'Next →'
                    : flowStage === 'resolve'
                    ? 'Puzzle →'
                    : flowStage === 'decide'
                    ? 'Decide →'
                    : 'Scan'}
                </span>
                <span className="hidden sm:inline">{focusCta}</span>
              </button>
            </div>
          </div>

          {/* POPOVER PANELS */}
          {hudPopover === 'objectives' && (
            <div className="absolute inset-x-2 top-full z-30 mt-1 border border-[#2d3848] bg-[#0b1017] p-3.5 shadow-2xl space-y-2 sm:inset-x-auto sm:right-2 sm:w-72">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="tracking-widest text-[#d99b43]">EPISODE OBJECTIVES</span>
                <span className="tabular-nums text-[#9fb0c2]">
                  {completedObj}/{objectives.length}
                </span>
              </div>
              <ul className="space-y-1.5 border-t border-[#18202c] pt-2 text-xs">
                {objectives.map((o) => (
                  <li
                    key={o.label}
                    className={`flex items-center gap-2 ${
                      o.done ? 'text-[#77c294]' : 'text-[#cbd5e1]'
                    }`}
                  >
                    {o.done ? (
                      <Check className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <span className="inline-block w-3.5 shrink-0 text-center text-[#667282]">·</span>
                    )}
                    <span>{o.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {hudPopover === 'guide' && showOnboarding && (
            <div className="absolute inset-x-2 top-full z-30 mt-1 border border-[#2b3c44] bg-[#0a1318] p-3.5 shadow-2xl space-y-2.5 text-xs sm:inset-x-auto sm:right-2 sm:w-[380px]">
              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                <span className="tracking-[0.16em] text-[#5ba4a4]">
                  FIRST NIGHT · THREE QUICK HABITS
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onDismissOnboarding?.();
                    setHudPopover(null);
                  }}
                  className="text-[#7fa2ad] hover:text-[#f0f4f8]"
                >
                  Dismiss
                </button>
              </div>
              <div className="space-y-1.5 font-mono text-[11px]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('scene');
                    onTriggerPulse();
                    setHudPopover(null);
                  }}
                  className={`flex w-full items-center gap-2 border px-2.5 py-1.5 text-left ${
                    inspected.length > 0
                      ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                      : 'border-[#d99b43]/60 bg-[#15120b] text-[#f7dfad]'
                  }`}
                >
                  <span>{inspected.length > 0 ? '✓' : '1.'}</span>
                  <span>Inspect a glowing hotspot on the stage</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setFlashlightOn((v) => !v);
                    setHudPopover(null);
                  }}
                  className={`flex w-full items-center gap-2 border px-2.5 py-1.5 text-left ${
                    darkClueDone
                      ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                      : 'border-[#243240] bg-[#0b1017] text-[#cbd5e1] hover:border-[#eab867]'
                  }`}
                >
                  <span>{darkClueDone ? '✓' : '2.'}</span>
                  <span>Sweep Flashlight (F) for hidden ink decals</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('puzzle');
                    setHudPopover(null);
                  }}
                  className={`flex w-full items-center gap-2 border px-2.5 py-1.5 text-left ${
                    puzzleProg.solved
                      ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                      : 'border-[#243240] bg-[#0b1017] text-[#cbd5e1] hover:border-[#5ba4a4]'
                  }`}
                >
                  <span>{puzzleProg.solved ? '✓' : '3.'}</span>
                  <span>Tune 86.6 FM in Puzzle tab (or Radio R)</span>
                </button>
              </div>
            </div>
          )}

          {hudPopover === 'paradox' && highParadox && (
            <div className="paradox-glitch absolute inset-x-2 top-full z-30 mt-1 border border-[#5c2c26] bg-[#140b0a] p-3.5 shadow-2xl space-y-2.5 font-mono text-xs text-[#e07b6b] sm:inset-x-auto sm:right-2 sm:w-[380px]">
              <div className="flex items-center justify-between gap-2">
                <span>SIGNAL DRIFT · PARADOX {state.stats.paradox}</span>
                <button
                  type="button"
                  onClick={() => setHudPopover(null)}
                  aria-label="Close paradox monitor"
                  className="text-[#c99b94] hover:text-[#f0f4f8]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <OscilloscopeCanvas
                heightClass="h-6"
                grid={false}
                color="#c75a4a"
                secondaryColor="#d99b43"
                frequency={4.6}
                amplitude={0.62}
                noise={0.42}
                speed={3.1}
              />
              {paradoxWhisper && !paradoxWhisperRevealed ? (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playStaticBurst(0.16, 'Paradox static echo tapped');
                    onTapParadoxWhisper?.(episode.id);
                  }}
                  className="w-full border border-[#7c352c] bg-[#24100e] px-3 py-1.5 text-[10px] font-semibold text-[#f3b5ac] transition-colors hover:bg-[#c75a4a] hover:text-[#07090d]"
                >
                  Tap Static Echo (+2 Paradox)
                </button>
              ) : (
                paradoxWhisper && (
                  <p className="border-t border-[#3b201d] pt-2 text-[11px] leading-relaxed text-[#f1c4bd]">
                    {paradoxWhisper}
                  </p>
                )
              )}
            </div>
          )}

          {hudPopover === 'pinned' && pinnedNodes.length > 0 && (
            <div className="absolute inset-x-2 top-full z-30 mt-1 border border-[#2c342e] bg-[#0b1014] p-3.5 shadow-2xl space-y-2 text-xs sm:inset-x-auto sm:right-2 sm:w-80">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="inline-flex items-center gap-1 text-[#d99b43]">
                  <Pin className="h-3 w-3" /> PINNED ({pinnedNodes.length}/3)
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearPinned();
                    setHudPopover(null);
                  }}
                  className="text-[#939fae] hover:text-[#f0f4f8]"
                >
                  Clear all
                </button>
              </div>
              <div className="space-y-1.5 border-t border-[#18221e] pt-2">
                {pinnedNodes.map((n) => (
                  <div key={n!.id}>
                    <strong className="text-[#f0f4f8]">{n!.title}</strong>
                    <span className="ml-1 font-mono text-[10px] text-[#667282]">({n!.year})</span>
                    <p className="text-[11px] text-[#9fb0c2]">{n!.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </header>

        {/* SPLIT-PANE MAIN COCKPIT STAGE */}
        <div className="grid w-full min-w-0 max-w-full grid-cols-1 gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1.28fr)_minmax(0,1fr)]">
          {/* LEFT PANE: PINNED SCENE STAGE + BOTTOM DOCK */}
          <div className="flex w-full min-h-0 min-w-0 max-w-full flex-col overflow-hidden border border-[#1f2733] bg-[#0b1017]">
            {renderSceneViewport('cockpit')}

            {/* Bottom Room & Tool Dock */}
            <div className="shrink-0 border-t border-[#1f2733] bg-[#080c12]">
              <div className="h-[2px] w-full bg-[#141b25]">
                <div
                  className="h-full bg-[#d99b43] transition-all duration-300"
                  style={{ width: `${sweepPct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-1.5 px-2.5 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
                {/* Room Switcher */}
                <div className="flex flex-wrap items-center gap-1">
                  {episode.rooms.map((rm) => {
                    const rmHs = episode.hotspots.filter((h) => !h.roomId || h.roomId === rm.id);
                    const remaining = rmHs.filter((h) => !inspected.includes(h.id)).length;
                    return (
                      <button
                        key={rm.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          onChangeRoom(rm.id);
                        }}
                        className={`border px-2.5 py-1 text-[11px] transition-colors ${
                          currentRoomId === rm.id
                            ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f7dfad]'
                            : 'border-[#253040] bg-[#0e141d] text-[#939fae] hover:text-[#f0f4f8]'
                        }`}
                      >
                        <span>{rm.name}</span>
                        {hintDetail === 'guided' && rmHs.length > 0 && (
                          <span
                            className={`ml-1 font-mono text-[10px] tabular-nums ${
                              remaining === 0 ? 'text-[#77c294]' : 'text-[#eab867]'
                            }`}
                          >
                            {remaining === 0 ? '✓' : remaining}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Compact Field Tools */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    aria-pressed={flashlightOn}
                    title="Toggle brass flashlight (F)"
                    onClick={() => {
                      soundEngine.playClick();
                      setFlashlightOn((v) => !v);
                    }}
                    className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[11px] transition-colors ${
                      flashlightOn
                        ? 'border-[#eab867] bg-[#eab867]/20 text-[#f7dfad]'
                        : 'border-[#253040] bg-[#0e141d] text-[#cbd5e1] hover:border-[#d99b43]'
                    }`}
                  >
                    <Flashlight className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{flashlightOn ? 'Lamp ON' : 'Lamp'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onTriggerPulse}
                    title="Reveal interactable hotspots (V)"
                    className="inline-flex items-center gap-1 border border-[#253040] bg-[#0e141d] px-2 py-1 font-mono text-[11px] text-[#cbd5e1] hover:border-[#5ba4a4]"
                  >
                    <Radar className="h-3.5 w-3.5 text-[#5ba4a4]" />
                    <span className="hidden sm:inline">Pulse</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={radioOpen}
                    title="Toggle pocket dead-band FM tuner (R)"
                    onClick={() => {
                      soundEngine.playClick();
                      handleToggleRadioDrawer(!radioOpen);
                    }}
                    className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[11px] transition-colors ${
                      radioOpen
                        ? 'border-[#5ba4a4] bg-[#0d2226] text-[#9ee0d8]'
                        : 'border-[#253040] bg-[#0e141d] text-[#cbd5e1] hover:border-[#5ba4a4]'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5 text-[#5ba4a4]" />
                    <span>
                      Radio{(state.tunedFrequencies ?? []).length > 0 ? ` (${(state.tunedFrequencies ?? []).length})` : ''}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={cassetteOpen}
                    title="Open portable cassette deck"
                    onClick={() => {
                      soundEngine.playClick();
                      handleToggleCassetteDrawer(!cassetteOpen);
                    }}
                    className={`inline-flex items-center gap-1 border px-2 py-1 font-mono text-[11px] transition-colors ${
                      cassetteOpen
                        ? 'border-[#d99b43] bg-[#21180b] text-[#f7dfad]'
                        : episode.cassette || availableTapes.length > 0 || personalTapes.length > 0
                        ? 'border-[#3b3326] bg-[#14110c] text-[#eab867] hover:border-[#d99b43]'
                        : 'border-[#253040] bg-[#0e141d] text-[#939fae]'
                    }`}
                  >
                    <Disc className="h-3.5 w-3.5" />
                    <span>
                      Tape
                      {availableTapes.length + personalTapes.length > 0
                        ? ` (${availableTapes.length + personalTapes.length})`
                        : ''}
                    </span>
                  </button>
                  {onOpenMapAt && (() => {
                    const localAnom = guidance?.unscannedAnomalies.find(
                      (a) => a.locId === episode.locationId
                    );
                    const targetYr = localAnom?.year ?? episode.year;
                    return (
                      <button
                        type="button"
                        title={
                          localAnom
                            ? `Survey anomaly at ${episode.locationLabel} (${localAnom.year})`
                            : `Triangulate ${episode.locationLabel} on Map`
                        }
                        onClick={() => {
                          soundEngine.playClick();
                          onOpenMapAt(episode.locationId, targetYr);
                        }}
                        className={`relative inline-flex items-center gap-1 border px-2 py-1 font-mono text-[11px] transition-colors ${
                          localAnom
                            ? 'border-[#3c6f72] bg-[#0a1a1d] text-[#a9e8e1] hover:border-[#70d6d1]'
                            : 'border-[#253040] bg-[#0e141d] text-[#cbd5e1] hover:border-[#5ba4a4]'
                        }`}
                      >
                        <Compass className="h-3.5 w-3.5 text-[#5ba4a4]" />
                        <span className="hidden sm:inline">Map</span>
                        {localAnom && (
                          <span
                            className="h-1.5 w-1.5 rounded-full bg-[#70d6d1] animate-pulse"
                            aria-label="Unscanned anomaly at this site"
                          />
                        )}
                      </button>
                    );
                  })()}
                </div>
              </div>

              {renderFieldToolReactions(true)}
            </div>
          </div>

          {/* RIGHT PANE: SELF-CONTAINED PHASE TABS */}
          <div className="flex w-full min-h-0 min-w-0 max-w-full flex-col overflow-hidden border border-[#1f2733] bg-[#0b1017]">
            {/* Phase Tab Strip */}
            <nav
              aria-label="Episode phases"
              className={`grid w-full min-w-0 shrink-0 border-b border-[#1f2733] bg-[#080c12] ${
                hasDialogue ? 'grid-cols-4' : 'grid-cols-3'
              }`}
            >
              {phaseTabs.map((t) => {
                const active = resolvedTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => {
                      soundEngine.playClick();
                      setActiveTab(t.id);
                    }}
                    className={`relative flex min-w-0 items-center justify-center gap-0.5 overflow-hidden border-r border-[#171f2b] px-1 py-2.5 font-mono text-[9.5px] tracking-[0.04em] whitespace-nowrap transition-colors last:border-r-0 sm:gap-1.5 sm:px-2 sm:text-[10px] sm:tracking-[0.12em] ${
                      active
                        ? 'bg-[#0f1621] font-semibold text-[#f7dfad]'
                        : t.done
                        ? 'text-[#77c294] hover:bg-[#0c121b]'
                        : 'text-[#8c9aab] hover:bg-[#0c121b] hover:text-[#e6eaef]'
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-[2px] bg-[#eab867]"
                      />
                    )}
                    {t.done ? (
                      <Check className="h-3 w-3 shrink-0 text-[#77c294]" />
                    ) : t.locked ? (
                      <Lock className="h-2.5 w-2.5 shrink-0 text-[#667282]" />
                    ) : (
                      <span className="shrink-0 text-[#667282]">{t.step}</span>
                    )}
                    <span className="truncate">{t.label}</span>
                    {!active && t.dot && !t.done && (
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 shrink-0 ${
                          t.dot === 'teal' ? 'bg-[#5ba4a4]' : 'bg-[#eab867]'
                        }`}
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {/* Scrollable Tab Body */}
            <div
              ref={cockpitBodyRef}
              className="min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto cockpit-scroll p-3 sm:p-5"
            >
              {resolvedTab === 'scene' && (
                <div className="min-w-0 max-w-full space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#8c9aab]">
                    <span>
                      {episode.locationLabel.toUpperCase()} · {episode.timeLabel}
                    </span>
                    <span className="tabular-nums text-[#9fb0c2]">
                      {inspected.length}/{totalHotspots} logged
                    </span>
                  </div>

                  {showOnboarding && (
                    <aside
                      aria-label="First night quick-start guide"
                      className="border border-[#2b3c44] bg-[#0a1318] p-3 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                        <span className="tracking-[0.14em] text-[#5ba4a4] tabular-nums">
                          HOW TO PLAY · FIRST NIGHT ({onboardingDoneCount}/3)
                        </span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setCockpitGuideCollapsed((v) => !v);
                            }}
                            className="text-[#9fb0c2] hover:text-[#f0f4f8] whitespace-nowrap"
                          >
                            {cockpitGuideCollapsed ? 'Show steps' : 'Minimize'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onDismissOnboarding?.();
                            }}
                            className="text-[#7fa2ad] hover:text-[#f0f4f8] whitespace-nowrap"
                          >
                            Hide guide
                          </button>
                        </div>
                      </div>

                      {!cockpitGuideCollapsed && (
                        <>
                          <p className="text-xs leading-relaxed text-[#cbd5e1]">
                            Work through the 4 phases above (<strong className="text-[#f0f4f8]">Scene → Talk → Puzzle → Decide</strong>). Inspect clues here first to unlock conversation options, puzzle codes, and the final episode decision.
                          </p>
                          <div className="grid gap-1.5 font-mono text-[11px]">
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onTriggerPulse();
                              }}
                              className={`flex min-h-[40px] w-full items-center justify-between gap-2 border px-2.5 py-1.5 text-left transition-colors ${
                                inspected.length > 0
                                  ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                                  : 'border-[#d99b43]/70 bg-[#15120b] text-[#f7dfad] hover:border-[#eab867]'
                              }`}
                            >
                              <span>
                                {inspected.length > 0 ? '✓' : '1.'} Tap a glowing hotspot on the stage (or below)
                              </span>
                              <span className="shrink-0 text-[10px] opacity-85">
                                {inspected.length > 0 ? 'Done' : 'Pulse'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                setFlashlightOn((v) => !v);
                              }}
                              className={`flex min-h-[40px] w-full items-center justify-between gap-2 border px-2.5 py-1.5 text-left transition-colors ${
                                darkClueDone
                                  ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                                  : 'border-[#243240] bg-[#0b1017] text-[#cbd5e1] hover:border-[#eab867]'
                              }`}
                            >
                              <span>
                                {darkClueDone ? '✓' : '2.'} Sweep the Lamp (F) across dark areas for hidden ink
                              </span>
                              <span className="shrink-0 text-[10px] opacity-85">
                                {flashlightOn ? 'Lamp ON' : darkClueDone ? 'Done' : 'Turn On'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                setActiveTab('puzzle');
                              }}
                              className={`flex min-h-[40px] w-full items-center justify-between gap-2 border px-2.5 py-1.5 text-left transition-colors ${
                                puzzleProg.solved
                                  ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                                  : 'border-[#243240] bg-[#0b1017] text-[#cbd5e1] hover:border-[#5ba4a4]'
                              }`}
                            >
                              <span>
                                {puzzleProg.solved ? '✓' : '3.'} Tune 86.6 FM in Puzzle (use Radio or Tape tools anytime)
                              </span>
                              <span className="shrink-0 text-[10px] opacity-85">
                                {puzzleProg.solved ? 'Solved' : 'Open Puzzle'}
                              </span>
                            </button>
                          </div>
                          {onboardingDoneCount === 3 && (
                            <div className="flex items-center justify-between gap-2 border-t border-[#1e2f36] pt-2 text-[11px] text-[#8fd1a8]">
                              <span>First Night basics complete — check Case File &amp; Map as clues pile up.</span>
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onDismissOnboarding?.();
                                }}
                                className="shrink-0 border border-[#2f4a3a] bg-[#0c1812] px-2.5 py-1 font-mono text-[10px] text-[#8fd1a8] hover:border-[#5ba4a4]"
                              >
                                Done
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </aside>
                  )}

                  {renderNarrativeBlocks(true)}

                  {/* Quick Hotspot Access Buttons */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="tracking-widest text-[#d99b43]">
                        ROOM HOTSPOTS
                      </span>
                      <span className="text-[#788696]">
                        Min {episode.minInspectToDecide} to decide
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {roomHotspots.map((hs, hsIdx) => {
                        const done = inspected.includes(hs.id);
                        return (
                          <button
                            key={hs.id}
                            type="button"
                            onClick={() => handleInspect(hs)}
                            className={`inline-flex max-w-full items-center gap-1.5 border px-2.5 py-1.5 text-left text-xs transition-colors ${
                              done
                                ? 'border-[#2f4538] bg-[#0e1812] text-[#9ecbb0]'
                                : 'border-[#2c3849] bg-[#111722] text-[#e6eaef] hover:border-[#d99b43]'
                            }`}
                          >
                            <span className="shrink-0 font-mono text-[10px] tabular-nums opacity-80">
                              {done ? '✓' : '◇'} {hsIdx + 1}
                            </span>
                            <span className="truncate">
                              {hs.label}
                              {hs.requiresFlashlight && !done ? ' (Lamp)' : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs leading-relaxed text-[#8ea0b5]">{episode.flashlightNote}</p>
                  </div>
                </div>
              )}

              {resolvedTab === 'talk' && renderDialogueContent(true)}

              {resolvedTab === 'puzzle' && renderPuzzleContent(true)}

              {resolvedTab === 'decide' &&
                (pendingOutcome && chosenChoice
                  ? renderOutcomeCard(true)
                  : renderDecisionContent(true))}
            </div>

            {/* Slim Tab Footer Bar */}
            <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[#1f2733] bg-[#080c12] px-4 py-2 font-mono text-[11px]">
              <span className="tabular-nums text-[#8ea0b5]">
                S{episode.season} E{episode.episodeNum} · {episode.index + 1}/{EPISODES.length}
              </span>
              {nextFooterAction && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    nextFooterAction.onClick();
                  }}
                  className={
                    nextFooterAction.primary
                      ? 'bg-[#d99b43] px-3 py-1 font-semibold tracking-wider text-[#07090d] hover:bg-[#eab867]'
                      : 'border border-[#283344] bg-[#0e141d] px-2.5 py-1 text-[#eab867] hover:border-[#d99b43]'
                  }
                >
                  {nextFooterAction.label}
                </button>
              )}
            </footer>
          </div>
        </div>

        {/* FLOATING SLIDE-OVER DRAWER: POCKET RADIO */}
        {radioOpen && onLogRadioStation && (
          <>
            <div
              aria-hidden="true"
              onClick={() => handleToggleRadioDrawer(false)}
              className="fixed inset-0 z-30 bg-[#04060a]/55 lg:pointer-events-none lg:bg-transparent"
            />
            <div
              role="dialog"
              aria-label="Pocket dead-band FM radio"
              className="safe-bottom-sheet fixed inset-x-2 z-40 max-h-[76dvh] overflow-y-auto cockpit-scroll shadow-[0_24px_60px_rgba(0,0,0,0.88)] sm:inset-x-3 lg:inset-x-auto lg:right-5 lg:bottom-4 lg:w-[500px]"
            >
              <PocketRadioDrawer
                year={episode.year}
                paradox={state.stats.paradox}
                tunedIds={state.tunedFrequencies ?? []}
                onLogStation={onLogRadioStation}
                onOpenTerminal={onOpenTerminal}
                onClose={() => handleToggleRadioDrawer(false)}
              />
            </div>
          </>
        )}

        {/* FLOATING SLIDE-OVER DRAWER: PORTABLE CASSETTE DECK */}
        {cassetteOpen && (
          <>
            <div
              aria-hidden="true"
              onClick={() => handleToggleCassetteDrawer(false)}
              className="fixed inset-0 z-30 bg-[#04060a]/55 lg:pointer-events-none lg:bg-transparent"
            />
            <div
              role="dialog"
              aria-label="Portable cassette player"
              className="safe-bottom-sheet fixed inset-x-2 z-40 max-h-[76dvh] overflow-y-auto cockpit-scroll shadow-[0_24px_60px_rgba(0,0,0,0.88)] sm:inset-x-3 lg:inset-x-auto lg:right-5 lg:bottom-4 lg:w-[540px]"
            >
              <CassettePlayerDeck
                tape={episode.cassette}
                availableTapes={availableTapes}
                personalTapes={personalTapes}
                playedIds={state.playedCassettes}
                reversedIds={state.reversedTapes ?? []}
                voiceEnabled={voiceBroadcasts}
                onToggleVoice={onToggleVoiceBroadcasts}
                onDiscoverReverseSecret={onDiscoverReverseSecret}
                onPlaybackChange={onCassettePlaybackChange}
                onOpenTerminal={onOpenTerminal}
                onClose={() => handleToggleCassetteDrawer(false)}
                onComplete={onCassetteComplete}
              />
            </div>
          </>
        )}

        {shareModalOpen && (
          <Suspense fallback={null}>
            <EpisodeShareModal
              episode={episode}
              playerName={state.playerName}
              route={computeRoute(state).id}
              casePct={computeCaseResolution(state)}
              achievementsUnlocked={state.unlockedAchievements.length}
              totalAchievements={ACHIEVEMENTS.length}
              cycleCount={state.cycleCount ?? 1}
              currentRoomName={episode.rooms.find((r) => r.id === activeRoomKey)?.name}
              gameState={state}
              initialTab={shareInitialTab}
              initialTemplate={shareCapturedPhoto ? 'photo_mode' : undefined}
              capturedPhoto={shareCapturedPhoto}
              onClose={() => {
                setShareModalOpen(false);
                setShareCapturedPhoto(null);
                setShareInitialTab('studio');
              }}
              onRecordShare={({ aspect, method, spoilerShield }) => {
                trackTelemetryEvent('episode_share', {
                  episodeId: episode.id,
                  detail: `${method}:${aspect}:${spoilerShield ? 'shielded' : 'open'}`,
                  cycle: state.cycleCount ?? 1,
                });
              }}
            />
          </Suspense>
        )}
      </div>
    );
  }

  // ---------------- CLASSIC FEED MODE (OPT-IN VERTICAL SCROLL) ----------------

  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      {/* Scene Head with subtle era-tinted accent */}
      <header
        className={`relative flex flex-wrap items-end justify-between gap-4 border-b ${eraAccent.border} pt-2 pb-4`}
      >
        <span aria-hidden="true" className={`absolute top-0 left-0 h-[2px] w-24 ${eraAccent.bar}`} />
        <div>
          <p className={`flex flex-wrap items-center gap-2 font-mono text-xs tracking-[0.18em] ${eraAccent.text}`}>
            <span
              className={`border px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.16em] ${eraAccent.tag}`}
            >
              {episode.year}
            </span>
            <span>
              {episode.code} · {episode.locationLabel.toUpperCase()} / {episode.timeLabel}
            </span>
          </p>
          <h2 className="mt-1.5 font-display text-3xl font-semibold text-[#f0f4f8] sm:text-4xl">
            {episode.title}
          </h2>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className="font-mono text-xs text-[#9fb0c2] tabular-nums">
            {episode.frequencyCode} · {completedObj}/{objectives.length} goals
          </span>
          {canReplayS1E1Opening && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                handleReplayOpening();
              }}
              title="Replay S1 E1 Opening Cinematic"
              className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#2c3849] bg-[#0d121a] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#eab867] hover:text-[#f7dfad]"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#eab867]" />
              Replay Opening
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setShareModalOpen(true);
            }}
            title="Capture & share episode snapshot card"
            className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#2c3849] bg-[#0d121a] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#eab867]"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share Card
          </button>
          {onChangeLayoutMode && (
            <>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeLayoutMode('cinematic');
                }}
                title="Switch to Cinematic 2.5D Exploration Mode"
                className="inline-flex items-center gap-1.5 border border-[#2b3c44] bg-[#0a1318] px-2.5 py-1 font-mono text-[10px] text-[#7cc2be] hover:border-[#5ba4a4] hover:text-[#e6eaef]"
              >
                Cinematic
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChangeLayoutMode('cockpit');
                }}
                title="Switch to Compact Cockpit split-pane layout"
                className="inline-flex items-center gap-1.5 border border-[#2c3849] bg-[#0d121a] px-2.5 py-1 font-mono text-[10px] text-[#eab867] hover:border-[#d99b43]"
              >
                <Columns2 className="h-3.5 w-3.5" />
                Cockpit View
              </button>
            </>
          )}
        </div>
      </header>

      {/* 4-Step Episode Flow */}
      <div
        className="grid grid-cols-4 gap-2 border border-[#1f2733] bg-[#0a0e14] p-2.5 text-center font-mono text-[11px]"
        aria-label="Episode flow"
      >
        {(
          [
            { id: 'orient', n: '1', label: 'ORIENT' },
            { id: 'investigate', n: '2', label: 'INVESTIGATE' },
            { id: 'resolve', n: '3', label: 'RESOLVE' },
            { id: 'decide', n: '4', label: 'DECIDE' },
          ] as const
        ).map((s, idx) => {
          const order = ['orient', 'investigate', 'resolve', 'decide'].indexOf(flowStage);
          const done = idx < order || pendingOutcome;
          const active = idx === order && !pendingOutcome;
          return (
            <div
              key={s.id}
              className={`flex items-center justify-center gap-1.5 py-1 transition-colors ${
                active ? 'text-[#eab867] font-semibold' : done ? 'text-[#77c294]' : 'text-[#556272]'
              }`}
            >
              <span>{done ? '✓' : s.n}</span>
              <span className="hidden sm:inline">{s.label}</span>
            </div>
          );
        })}
      </div>

      {/* Episode Focus Rail */}
      <section className="flex flex-wrap items-center justify-between gap-4 border border-[#283242] bg-[#0c1118] px-4 py-3">
        <div className="min-w-0 flex-1">
          <span className="font-mono text-[10px] tracking-[0.18em] text-[#d99b43]">
            NOW · CURRENT TASK
          </span>
          <strong className="mt-0.5 block truncate text-sm text-[#f0f4f8]">{nowTask}</strong>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden font-mono text-xs tabular-nums text-[#939fae] sm:inline">
            {completedObj} / {objectives.length}
          </span>
          <button
            type="button"
            onClick={handleFocusAction}
            className="bg-[#d99b43] px-4 py-2 text-xs font-semibold tracking-wider text-[#07090d] hover:bg-[#eab867] whitespace-nowrap"
          >
            {focusCta}
          </button>
          <button
            type="button"
            onClick={onOpenAssist}
            className="inline-flex items-center gap-1 text-xs text-[#939fae] hover:text-[#eab867] whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5" /> Assist
          </button>
        </div>
      </section>

      {/* Pinned Evidence Tray */}
      {pinnedNodes.length > 0 && (
        <section
          className="flex flex-wrap items-center justify-between gap-3 border border-[#2c342e] bg-[#0b1014] px-4 py-2.5 text-xs"
          aria-label="Pinned evidence"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#d99b43]">
              <Pin className="h-3 w-3" /> PINNED ({pinnedNodes.length}/3)
            </span>
            {pinnedNodes.map((n) => (
              <span key={n!.id} className="text-[#cbd5e1]">
                {n!.title} <span className="text-[#667282]">({n!.year})</span>
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={onClearPinned}
            className="font-mono text-[10px] text-[#939fae] hover:text-[#e6eaef]"
          >
            Clear
          </button>
        </section>
      )}

      {/* Gentle First-Minute Guided Rhythm (S1 E1 only) */}
      {showOnboarding && (
        <aside
          aria-label="First night quick guide"
          className="border border-[#2b3c44] bg-[#0a1318] px-4 py-3 text-xs space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] tracking-[0.18em] text-[#5ba4a4]">
              FIRST NIGHT GUIDE · THREE QUICK HABITS
            </span>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onDismissOnboarding?.();
              }}
              className="font-mono text-[10px] text-[#7fa2ad] hover:text-[#f0f4f8]"
            >
              Dismiss
            </button>
          </div>
          <div className="grid gap-2 sm:grid-cols-3 font-mono text-[11px]">
            <button
              type="button"
              onClick={() => investigateRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className={`flex items-center gap-2 border px-2.5 py-2 text-left transition-colors ${
                inspected.length > 0
                  ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                  : 'border-[#d99b43]/60 bg-[#15120b] text-[#f7dfad]'
              }`}
            >
              <span>{inspected.length > 0 ? '✓' : '1.'}</span>
              <span>Inspect a glowing hotspot</span>
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setFlashlightOn((v) => !v);
              }}
              className={`flex items-center gap-2 border px-2.5 py-2 text-left transition-colors ${
                darkClueDone
                  ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                  : 'border-[#243240] bg-[#0b1017] text-[#cbd5e1] hover:border-[#eab867]'
              }`}
            >
              <span>{darkClueDone ? '✓' : '2.'}</span>
              <span>Sweep Flashlight (F) for hidden ink</span>
            </button>
            <button
              type="button"
              onClick={() => puzzleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
              className={`flex items-center gap-2 border px-2.5 py-2 text-left transition-colors ${
                puzzleProg.solved
                  ? 'border-[#2f4a3a] bg-[#0c1812] text-[#8fd1a8]'
                  : 'border-[#243240] bg-[#0b1017] text-[#cbd5e1] hover:border-[#5ba4a4]'
              }`}
            >
              <span>{puzzleProg.solved ? '✓' : '3.'}</span>
              <span>Tune 86.6 FM (or Radio R)</span>
            </button>
          </div>
        </aside>
      )}

      {/* Paradox Echo Strip */}
      {highParadox && (
        <div className="paradox-glitch border border-[#4a2824] bg-[#140b0a] px-4 py-2.5 space-y-2 font-mono text-xs text-[#e07b6b]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="shrink-0">SIGNAL DRIFT · PARADOX {state.stats.paradox}</span>
            <div className="hidden flex-1 max-w-[200px] sm:block">
              <OscilloscopeCanvas
                heightClass="h-5"
                grid={false}
                color="#c75a4a"
                secondaryColor="#d99b43"
                frequency={4.6}
                amplitude={0.62}
                noise={0.42}
                speed={3.1}
              />
            </div>
            {paradoxWhisper && !paradoxWhisperRevealed ? (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playStaticBurst(0.16, 'Paradox static echo tapped');
                  onTapParadoxWhisper?.(episode.id);
                }}
                className="shrink-0 border border-[#7c352c] bg-[#24100e] px-2.5 py-1 text-[10px] font-semibold text-[#f3b5ac] transition-colors hover:bg-[#c75a4a] hover:text-[#07090d]"
              >
                Tap Static Echo (+2 Paradox)
              </button>
            ) : (
              <span className="shrink-0 text-[10px] text-[#c99b94]">
                {paradoxWhisperRevealed ? 'ECHO TAPPED · ∞' : '∞'}
              </span>
            )}
          </div>
          {paradoxWhisper && paradoxWhisperRevealed && (
            <p className="border-t border-[#3b201d] pt-1.5 text-[11px] leading-relaxed text-[#f1c4bd]">
              {paradoxWhisper}
            </p>
          )}
        </div>
      )}

      {/* MAIN SCENE VISUAL + HOTSPOTS */}
      <article className="border border-[#1f2733] bg-[#0b1017]">
        {renderSceneViewport('feed')}

        {/* SCENE PROSE & INTERACTIVE SECTIONS */}
        <div className="p-5 sm:p-7 space-y-8">
          <div className="space-y-4">
            {renderNarrativeBlocks(false)}

            {/* Collapsible Objectives drawer */}
            <details className="border border-[#1a222d] bg-[#080c12] px-4 py-2.5">
              <summary className="flex cursor-pointer items-center justify-between text-xs text-[#cbd5e1]">
                <span>Episode objectives</span>
                <strong className="font-mono text-[#eab867] tabular-nums">
                  {completedObj} / {objectives.length}
                </strong>
              </summary>
              <ul className="mt-3 space-y-1.5 border-t border-[#161e29] pt-2.5 text-xs">
                {objectives.map((o) => (
                  <li
                    key={o.label}
                    className={`flex items-center gap-2 ${
                      o.done ? 'text-[#77c294]' : 'text-[#939fae]'
                    }`}
                  >
                    {o.done ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <span className="inline-block w-3.5 text-center">·</span>
                    )}
                    <span>{o.label}</span>
                  </li>
                ))}
              </ul>
            </details>
          </div>

          {/* STEP 2: INVESTIGATE */}
          <section ref={investigateRef} className="space-y-4 border-t border-[#1f2733] pt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">STEP 2</span>
                <h3 className="text-lg font-semibold text-[#f0f4f8]">Investigate the scene</h3>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#939fae]">
                {inspected.length} / {totalHotspots} inspected
                {hintDetail === 'guided' && inspected.length >= totalHotspots && totalHotspots > 0 && (
                  <span className="ml-2 text-[#77c294]">· ALL LOGGED</span>
                )}
              </span>
            </div>

            {/* Scene Sweep Meter */}
            <div className="h-1.5 w-full bg-[#141b25]">
              <div
                className="h-full bg-[#d99b43] transition-all duration-300"
                style={{ width: `${sweepPct}%` }}
              />
            </div>

            {/* Sub-rooms + Tool buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {episode.rooms.map((rm) => {
                  const rmHs = episode.hotspots.filter((h) => !h.roomId || h.roomId === rm.id);
                  const remaining = rmHs.filter((h) => !inspected.includes(h.id)).length;
                  return (
                    <button
                      key={rm.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        onChangeRoom(rm.id);
                      }}
                      className={`border px-3 py-1.5 text-xs transition-colors ${
                        currentRoomId === rm.id
                          ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f7dfad]'
                          : 'border-[#253040] bg-[#0e141d] text-[#939fae] hover:text-[#f0f4f8]'
                      }`}
                    >
                      <span>{rm.name}</span>
                      {hintDetail === 'guided' && rmHs.length > 0 && (
                        <span
                          className={`ml-1.5 font-mono text-[10px] tabular-nums ${
                            remaining === 0 ? 'text-[#77c294]' : 'text-[#eab867]'
                          }`}
                        >
                          {remaining === 0 ? '✓' : `(${remaining} left)`}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={flashlightOn}
                  title="Toggle brass flashlight (F)"
                  onClick={() => {
                    soundEngine.playClick();
                    setFlashlightOn((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-xs transition-colors ${
                    flashlightOn
                      ? 'border-[#eab867] bg-[#eab867]/20 text-[#f7dfad]'
                      : 'border-[#253040] bg-[#0e141d] text-[#cbd5e1] hover:border-[#d99b43]'
                  }`}
                >
                  <Flashlight className="h-3.5 w-3.5" />
                  Flashlight {flashlightOn ? 'ON' : ''}
                </button>
                <button
                  type="button"
                  onClick={onTriggerPulse}
                  title="Reveal interactable hotspots (V)"
                  className="inline-flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-3 py-1.5 font-mono text-xs text-[#cbd5e1] hover:border-[#5ba4a4]"
                >
                  <Radar className="h-3.5 w-3.5 text-[#5ba4a4]" />
                  Pulse
                </button>
                <button
                  type="button"
                  aria-pressed={radioOpen}
                  title="Toggle pocket dead-band FM tuner (R)"
                  onClick={() => {
                    soundEngine.playClick();
                    onToggleRadio?.(!radioOpen);
                  }}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-xs transition-colors ${
                    radioOpen
                      ? 'border-[#5ba4a4] bg-[#0d2226] text-[#9ee0d8]'
                      : 'border-[#253040] bg-[#0e141d] text-[#cbd5e1] hover:border-[#5ba4a4]'
                  }`}
                >
                  <Radio className="h-3.5 w-3.5 text-[#5ba4a4]" />
                  Radio{(state.tunedFrequencies ?? []).length > 0 ? ` (${(state.tunedFrequencies ?? []).length})` : ''}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleCassette(!cassetteOpen)}
                  className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-xs ${
                    cassetteOpen || episode.cassette || availableTapes.length > 0 || personalTapes.length > 0
                      ? 'border-[#3b3326] bg-[#14110c] text-[#eab867] hover:border-[#d99b43]'
                      : 'border-[#253040] bg-[#0e141d] text-[#939fae]'
                  }`}
                >
                  <Disc className="h-3.5 w-3.5" />
                  Cassette
                  {availableTapes.length + personalTapes.length > 0
                    ? ` (${availableTapes.length + personalTapes.length})`
                    : ''}
                </button>
              </div>
            </div>

            {/* Quick hotspot list buttons */}
            <div className="flex flex-wrap gap-2">
              {roomHotspots.map((hs) => {
                const done = inspected.includes(hs.id);
                return (
                  <button
                    key={hs.id}
                    type="button"
                    onClick={() => handleInspect(hs)}
                    className={`border px-3.5 py-2 text-xs transition-colors ${
                      done
                        ? 'border-[#2f4538] bg-[#0e1812] text-[#9ecbb0]'
                        : 'border-[#2c3849] bg-[#111722] text-[#e6eaef] hover:border-[#d99b43]'
                    }`}
                  >
                    {done ? '✓ ' : 'Inspect: '}
                    {hs.label}
                    {hs.requiresFlashlight && !done ? ' (Lamp)' : ''}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#667282]">{episode.flashlightNote}</p>

            {renderFieldToolReactions(false)}

            {renderDiscoveryCard(false)}

            {showRecent && state.discoveries.length > 0 && (
              <div className="border border-[#1f2733] bg-[#080c12] p-4 space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#939fae]">
                  <span>RECENT DISCOVERIES</span>
                  <button type="button" onClick={() => setShowRecent(false)}>
                    Close
                  </button>
                </div>
                {state.discoveries.slice(0, 5).map((d) => (
                  <div key={d.id} className="border-b border-[#161d28] pb-1.5 last:border-0 text-xs">
                    <strong className="text-[#e6eaef]">{d.title}</strong>
                    <span className="text-[#667282]"> · {d.episodeCode}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Inline Pocket Radio Tuner */}
            {radioOpen && onLogRadioStation && (
              <PocketRadioDrawer
                year={episode.year}
                paradox={state.stats.paradox}
                tunedIds={state.tunedFrequencies ?? []}
                onLogStation={onLogRadioStation}
                onOpenTerminal={onOpenTerminal}
                onClose={() => onToggleRadio?.(false)}
              />
            )}

            {/* Inline Portable Cassette Deck */}
            {cassetteOpen && (
              <CassettePlayerDeck
                tape={episode.cassette}
                availableTapes={availableTapes}
                personalTapes={personalTapes}
                playedIds={state.playedCassettes}
                reversedIds={state.reversedTapes ?? []}
                voiceEnabled={voiceBroadcasts}
                onToggleVoice={onToggleVoiceBroadcasts}
                onDiscoverReverseSecret={onDiscoverReverseSecret}
                onPlaybackChange={onCassettePlaybackChange}
                onOpenTerminal={onOpenTerminal}
                onClose={() => onToggleCassette(false)}
                onComplete={onCassetteComplete}
              />
            )}
          </section>

          {/* CINEMATIC DIALOGUE BOX */}
          {renderDialogueContent(false)}

          {/* STEP 3: RESOLVE (PUZZLE WORKBENCH) */}
          {renderPuzzleContent(false)}

          {/* STEP 4: EPISODE DECISION */}
          {!pendingOutcome && renderDecisionContent(false)}
        </div>
      </article>

      {/* EPISODE OUTCOME CARD */}
      {renderOutcomeCard(false)}

      {/* Episode progress bar */}
      <footer className="space-y-1.5 pt-2">
        <div className="flex justify-between font-mono text-xs text-[#667282] tabular-nums">
          <span>
            Season {episode.season} · Episode {episode.episodeNum} of 5
          </span>
          <span>
            Overall {episode.index + 1} / {EPISODES.length}
          </span>
        </div>
        <div className="h-1 w-full bg-[#141a24]">
          <div
            className="h-full bg-[#d99b43]/80 transition-all duration-300"
            style={{ width: `${seasonPct}%` }}
          />
        </div>
      </footer>

      {shareModalOpen && (
        <Suspense fallback={null}>
          <EpisodeShareModal
            episode={episode}
            playerName={state.playerName}
            route={computeRoute(state).id}
            casePct={computeCaseResolution(state)}
            achievementsUnlocked={state.unlockedAchievements.length}
            totalAchievements={ACHIEVEMENTS.length}
            cycleCount={state.cycleCount ?? 1}
            currentRoomName={episode.rooms.find((r) => r.id === activeRoomKey)?.name}
            gameState={state}
            initialTab={shareInitialTab}
            initialTemplate={shareCapturedPhoto ? 'photo_mode' : undefined}
            capturedPhoto={shareCapturedPhoto}
            onClose={() => {
              setShareModalOpen(false);
              setShareCapturedPhoto(null);
              setShareInitialTab('studio');
            }}
            onRecordShare={({ aspect, method, spoilerShield }) => {
              trackTelemetryEvent('episode_share', {
                episodeId: episode.id,
                detail: `${method}:${aspect}:${spoilerShield ? 'shielded' : 'open'}`,
                cycle: state.cycleCount ?? 1,
              });
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
