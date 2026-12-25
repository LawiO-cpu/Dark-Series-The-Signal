import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AccessibilitySettings,
  AnomalyInvestigationAction,
  DiscoveryEntry,
  EpisodeChoice,
  EpisodeDef,
  FieldPhotoEntry,
  GameState,
  Hotspot,
  LayoutMode,
  PuzzleProgress,
  TimelineEraKey,
  YearKey,
} from '../../types/game';
import type {
  CameraDirectorState,
  CharacterInputState,
  CharacterKinematicsState,
  ExplorationSavedPosition,
  NpcEmoteState,
} from '../../types/exploration';
import {
  ERA_TREATMENTS,
  type AmbientPropDef,
  type EnvironmentProfile,
  type EraTreatment,
} from '../../data/environmentConfig';
import type {
  EnvironmentalAnomalyDef,
  LocationMemoryShiftDef,
  PsychSequenceDef,
  TemporalEchoDef,
} from '../../data/psychologicalData';
import type { HiddenInkDecal } from '../../data/immersiveSystems';
import { getCanonicalNpcRoomId, resolveExplorationScene } from '../../data/explorationScenes';
import {
  computeDepthMetrics,
  findActiveExit,
  findNavigationPath,
  findNearestInteractable,
  resolveExitSpawn,
  screenYToDepth,
  type ExplorationTarget,
} from '../../logic/navigationEngine';
import {
  createInitialCameraDirector,
  createInitialKinematics,
  stepCameraDirector,
  stepCharacterKinematics,
} from '../../logic/explorationEngine';
import { UnifiedInputController } from '../../logic/unifiedInputController';
import {
  triggerExplorationFootstep,
  triggerNearbyEmitterCue,
} from '../../logic/spatialAudioEngine';
import { Episode25DWorlds } from './Episode25DWorlds';
import { SceneAtmosphere, type ScenePropStates } from '../visuals/SceneAtmosphere';
import { LocationIntroSlate } from '../visuals/CinematicTransitionOverlay';
import { PerceptionOverlay } from '../psychological/PerceptionOverlay';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import { soundEngine } from '../../audio/soundEngine';
import { getCharacterState } from '../../logic/characterEngine';
import { computeNpcAwareness } from '../../assets/3d/animations/locomotionBlender';
import { PlayerCharacter } from './PlayerCharacter';
import { NPCCharacter, PuzzleDeviceNode } from './NPCCharacter';
import { EnvironmentLighting, ForegroundOcclusionLayer } from './EnvironmentLayers';
import { AmbientPropBeacon, HotspotMarker, SceneExitMarker } from './InteractionPrompt';
import { ExplorationHUD } from './ExplorationHUD';
import { TouchControls } from './TouchControls';
import { RiverRoadWorld } from './RiverRoadWorld';
import { useDeviceProfile } from '../../hooks/useDeviceProfile';
import { useGamepad, type GamepadAction } from '../../hooks/useGamepad';
import {
  formatKeyLabel,
  getInputPromptSpec,
  matchesKeyBinding,
  resolveKeyBindings,
} from '../../logic/desktopInput';
import {
  Temporal3DViewport,
  type ProjectedStageAnchors,
  type Temporal3DViewportHandle,
} from './Temporal3DViewport';
import {
  DEFAULT_PHOTO_MODE_STATE,
  getPhotoCropRatio,
  PhotoModeOverlay,
  type PhotoModeState,
} from './PhotoModeOverlay';
import { SHARE_COLOR_GRADES, type ShareColorGradeId } from '../../logic/shareStudioEngine';
import {
  ERA_VISUAL_CONDITIONS,
  resolveLocationTemporalSpec,
} from '../../assets/3d/environments/temporalMorph3D';
import {
  FIELD_REFLECTION_CANON_NOTICE,
  getInvestigatorFieldReflection,
  JOURNAL_REFLECTION_PROMPTS,
  type FieldReflectionNote,
  type FieldReflectionTrigger,
} from '../../data/fieldReflections';
import {
  CANONICAL_PHOTO_RULE_NOTICE,
  evaluateFieldPhotoCapture,
  listDesignatedPhotoTargetsForScene,
  type PhotoCaptureEvaluationResult,
} from '../../data/fieldPhotography';
import {
  CarrierSolvedPrompt,
  EvidenceToast,
  HotspotInspectionCloseUp,
  OpeningCinematicCurtain,
} from './S1E1CinematicOverlays';
import { BookOpen, Camera, Compass, History, Lock, MessageSquare, Puzzle, Sparkles, Volume2, X } from 'lucide-react';

export type StageOverlayMode = 'none' | 'dialogue' | 'puzzle' | 'decide' | 'brief';

interface ExplorationStageProps {
  state: GameState;
  episode: EpisodeDef;
  settings?: AccessibilitySettings;
  currentRoomId: string;
  envProfile: EnvironmentProfile;
  eraTreatment: EraTreatment;
  eraAccent: {
    border: string;
    tag: string;
    text: string;
    bar: string;
  };
  nowTask: string;
  roomHotspots: Hotspot[];
  inspected: string[];
  totalHotspots: number;
  ambientProps: AmbientPropDef[];
  propStates: ScenePropStates;
  activePropNote: { prop: AmbientPropDef; toggledOn: boolean } | null;
  onClosePropNote: () => void;
  hiddenInkDecals: HiddenInkDecal[];
  flashlightOn: boolean;
  onToggleFlashlight: () => void;
  pulseActive: boolean;
  onTriggerPulse: () => void;
  modalBlocked: boolean;
  tabHidden: boolean;
  highlightedHotspotId: string | null;
  showLocationSlate: boolean;
  onDismissLocationSlate: () => void;
  activeDiscovery: DiscoveryEntry | null;
  onCloseDiscovery: () => void;
  activeAnomaly: EnvironmentalAnomalyDef | null;
  activeEcho: TemporalEchoDef | null;
  activeSilenceCaption: string | null;
  memoryShift: LocationMemoryShiftDef | null;
  previewEventMode: boolean;
  silhouetteDismissed: boolean;
  onDismissSilhouette: () => void;
  psychActionsTaken: AnomalyInvestigationAction[];
  onAnomalyAction: (anom: EnvironmentalAnomalyDef, act: AnomalyInvestigationAction) => void;
  onDismissAnomaly: () => void;
  onDismissEcho: () => void;
  onDismissMemoryShift?: () => void;
  onThunderStrike: () => void;
  onInspectHotspot: (hs: Hotspot) => void;
  onInteractProp: (prop: AmbientPropDef) => void;
  onChangeRoom: (roomId: string) => void;
  hasDialogue: boolean;
  dialogueFinished: boolean;
  speakerId: string | null;
  speakerName: string;
  speakerRole?: string;
  dialogueContext?: string;
  activeDialogueText?: string | null;
  dialogueBubbleLine?: string | null;
  dialogueBubbleSpeaker?: string;
  lastPlayerSpeech?: string | null;
  dialogueTranscriptCount?: number;
  puzzleProg: PuzzleProgress;
  decisionReady: boolean;
  pendingOutcome: boolean;
  chosenChoice?: EpisodeChoice;
  radioOpen: boolean;
  radioNear866?: boolean;
  cassetteOpen: boolean;
  availableTapesCount: number;
  onToggleRadio: (open: boolean) => void;
  onToggleCassette: (open: boolean) => void;
  onOpenCaseFile: () => void;
  onOpenMapAt?: (locationId: string, year: YearKey) => void;
  onOpenInventory?: () => void;
  onOpenTerminal?: () => void;
  onOpenArcade?: () => void;
  onOpenAssist: () => void;
  onOpenShareModal: () => void;
  onOpenPhotoStudio?: (capture: {
    dataUrl: string;
    label: string;
    roomName: string;
    colorGrade: ShareColorGradeId;
  }) => void;
  onOpenReplayGallery?: () => void;
  onChangeLayoutMode?: (mode: LayoutMode) => void;
  onContinueNextEpisode: () => void;
  milestoneSequence: PsychSequenceDef | null;
  onOpenDreamSequence?: (seq: PsychSequenceDef) => void;
  storyTabRequest?: { tab: 'scene' | 'talk' | 'puzzle' | 'decide'; seq: number } | null;
  scrollToPuzzleSignal?: number;
  puzzleFocus: boolean;
  savedPosition?: ExplorationSavedPosition | null;
  onSavePosition?: (episodeId: string, pos: ExplorationSavedPosition) => void;
  onMarkOpeningSeen?: (episodeId: string) => void;
  canReplayOpening?: boolean;
  replayOpeningSeq?: number;
  lastDialogueOptionId?: string | null;
  presentEvidencePulseSeq?: number;
  evidenceReactionTone?: 'match' | 'guarded' | 'anachronism' | null;
  savedFieldJournalNote?: string;
  onSaveFieldJournalNote?: (episodeId: string, note: string) => void;
  onCaptureFieldPhoto?: (result: PhotoCaptureEvaluationResult) => void;
  onOpenPhotoLab?: () => void;
  renderDiscoveryCard: () => ReactNode;
  renderDiscoveryActions?: () => ReactNode;
  renderDialogueContent: () => ReactNode;
  renderPuzzleContent: () => ReactNode;
  renderDecisionContent: () => ReactNode;
  renderOutcomeCard: () => ReactNode;
  renderNarrativeBlocks: () => ReactNode;
  renderFieldToolReactions: () => ReactNode;
}

export function ExplorationStage({
  state,
  episode,
  settings,
  currentRoomId,
  envProfile,
  eraTreatment,
  eraAccent,
  nowTask,
  roomHotspots,
  inspected,
  totalHotspots,
  ambientProps,
  propStates,
  activePropNote,
  onClosePropNote,
  hiddenInkDecals,
  flashlightOn,
  onToggleFlashlight,
  pulseActive,
  onTriggerPulse,
  modalBlocked,
  tabHidden,
  highlightedHotspotId,
  showLocationSlate,
  onDismissLocationSlate,
  activeDiscovery,
  onCloseDiscovery,
  activeAnomaly,
  activeEcho,
  activeSilenceCaption,
  memoryShift,
  previewEventMode,
  silhouetteDismissed,
  onDismissSilhouette,
  psychActionsTaken,
  onAnomalyAction,
  onDismissAnomaly,
  onDismissEcho,
  onDismissMemoryShift,
  onThunderStrike,
  onInspectHotspot,
  onInteractProp,
  onChangeRoom,
  hasDialogue,
  dialogueFinished,
  speakerId,
  speakerName,
  speakerRole,
  dialogueContext,
  activeDialogueText,
  dialogueBubbleLine,
  dialogueBubbleSpeaker,
  lastPlayerSpeech,
  dialogueTranscriptCount = 0,
  puzzleProg,
  decisionReady,
  pendingOutcome,
  chosenChoice,
  radioOpen,
  radioNear866 = false,
  cassetteOpen,
  availableTapesCount,
  onToggleRadio,
  onToggleCassette,
  onOpenCaseFile,
  onOpenMapAt,
  onOpenInventory,
  onOpenTerminal,
  onOpenArcade,
  onOpenAssist,
  onOpenShareModal,
  onOpenPhotoStudio,
  onOpenReplayGallery,
  onChangeLayoutMode,
  onContinueNextEpisode,
  milestoneSequence,
  onOpenDreamSequence,
  storyTabRequest,
  scrollToPuzzleSignal = 0,
  puzzleFocus,
  savedPosition,
  onSavePosition,
  onMarkOpeningSeen,
  canReplayOpening = false,
  replayOpeningSeq = 0,
  lastDialogueOptionId = null,
  presentEvidencePulseSeq = 0,
  evidenceReactionTone = null,
  savedFieldJournalNote = '',
  onSaveFieldJournalNote,
  onCaptureFieldPhoto,
  onOpenPhotoLab,
  renderDiscoveryCard,
  renderDiscoveryActions,
  renderDialogueContent,
  renderPuzzleContent,
  renderDecisionContent,
  renderOutcomeCard,
  renderNarrativeBlocks,
  renderFieldToolReactions,
}: ExplorationStageProps) {
  const reducedMotion = settings?.reducedMotion ?? false;
  const flashSensitivity = !(settings?.glitchEffects ?? true);
  const graphicsPreset = settings?.graphicsPreset ?? 'balanced';
  const highVis = settings?.highVisibility ?? false;
  const largeText = (settings?.textSize ?? 'standard') === 'large';
  const cinematicCameraOn = settings?.cinematicCamera ?? true;
  const cameraShakeOn = settings?.cameraShake ?? true;
  const cameraStabilityOn = !cinematicCameraOn || !cameraShakeOn;
  const audioOn = settings?.audioEnabled ?? true;
  const audioCaptions = settings?.audioCaptions ?? true;

  const isS1E1 = episode.id === 's1e1';
  const deviceProfile = useDeviceProfile();
  const keyBindings = useMemo(() => resolveKeyBindings(settings?.keyBindings), [settings?.keyBindings]);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [gamepadNotice, setGamepadNotice] = useState<string | null>(null);
  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);
  const blockedNoticeCooldownRef = useRef(0);
  const blockedNoticeTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (blockedNoticeTimerRef.current !== null) {
        window.clearTimeout(blockedNoticeTimerRef.current);
      }
    };
  }, []);
  const hasRadio = state.inventory.includes('item_radio');
  const hasToken = state.inventory.includes('item_token');
  const [webGlActive, setWebGlActive] = useState<boolean>(false);
  const [projectedAnchors, setProjectedAnchors] = useState<ProjectedStageAnchors | null>(null);

  const scene = useMemo(
    () => resolveExplorationScene(episode, currentRoomId),
    [episode, currentRoomId]
  );

  const canonicalNpcRoomId = useMemo(() => getCanonicalNpcRoomId(episode), [episode]);
  const showNpc = hasDialogue && currentRoomId === canonicalNpcRoomId;

  const [kinematics, setKinematics] = useState<CharacterKinematicsState>(() => {
    const useSaved = savedPosition && savedPosition.roomId === currentRoomId;
    return createInitialKinematics(
      scene,
      useSaved
        ? { x: savedPosition.x, depth: savedPosition.depth, facing: savedPosition.facing }
        : undefined
    );
  });
  const [camera, setCamera] = useState<CameraDirectorState>(() =>
    createInitialCameraDirector(scene, kinematics.x, kinematics.depth, true)
  );
  const [aimWorld, setAimWorld] = useState<{ x: number; y: number }>({ x: 46, y: 54 });
  const [overlay, setOverlay] = useState<StageOverlayMode>('none');
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [waypoints, setWaypoints] = useState<{ x: number; depth: number }[]>([]);
  const [playerBubbleText, setPlayerBubbleText] = useState<string | null>(null);
  const [openingActive, setOpeningActive] = useState<boolean>(
    () => isS1E1 && currentRoomId === 'bend' && !state.exploration?.openingSeenByEpisode?.s1e1
  );
  const [openingTitleVisible, setOpeningTitleVisible] = useState<boolean>(
    () => isS1E1 && currentRoomId === 'bend' && Boolean(state.exploration?.openingSeenByEpisode?.s1e1)
  );
  const [closeUpHotspot, setCloseUpHotspot] = useState<Hotspot | null>(null);
  const [stageToast, setStageToast] = useState<{ category: string; title: string } | null>(null);
  const [vossArrived, setVossArrived] = useState<boolean>(
    () => !isS1E1 || dialogueFinished || inspected.length > 0 || (savedPosition?.x ?? 20) >= 42
  );
  const [hasMovedOnStage, setHasMovedOnStage] = useState<boolean>(
    () => inspected.length > 0 || (savedPosition?.x ?? 20) >= 24
  );
  useEffect(() => {
    setHasMovedOnStage(inspected.length > 0 || (savedPosition?.x ?? 20) >= 24);
  }, [episode.id]);
  const [watchCheckPulse, setWatchCheckPulse] = useState(false);
  const [carrierResonanceActive, setCarrierResonanceActive] = useState(false);
  const [carrierSolvedPrompt, setCarrierSolvedPrompt] = useState(false);
  const [attentionCue, setAttentionCue] = useState<{ x: number; y: number } | null>(null);
  const [temporalCompareEra, setTemporalCompareEra] = useState<TimelineEraKey | null>(null);
  const [walkingConvoActive, setWalkingConvoActive] = useState(false);
  const [presentEvidenceActive, setPresentEvidenceActive] = useState(false);
  const [reflectivePauseActive, setReflectivePauseActive] = useState(false);
  const [activeFieldReflection, setActiveFieldReflection] = useState<FieldReflectionNote | null>(null);
  const [cameraMode, setCameraMode] = useState(false);
  const [selectedPhotoTargetId, setSelectedPhotoTargetId] = useState<string>('scene_general');
  const [photoNoteDraft, setPhotoNoteDraft] = useState('');
  const [shutterFlashActive, setShutterFlashActive] = useState(false);
  const [photoModeOpen, setPhotoModeOpen] = useState(false);
  const [photoModeState, setPhotoModeState] = useState<PhotoModeState>(DEFAULT_PHOTO_MODE_STATE);
  const [lastPhotoFeedback, setLastPhotoFeedback] = useState<{
    notice: string;
    entry: FieldPhotoEntry;
  } | null>(null);

  const stageOuterRef = useRef<HTMLDivElement | null>(null);
  const viewport3DRef = useRef<Temporal3DViewportHandle | null>(null);
  const beamRef = useRef<{ x: number; y: number }>({ x: 46, y: 54 });
  const aimWorldRef = useRef<{ x: number; y: number }>({ x: 46, y: 54 });
  const flashlightOnRef = useRef<boolean>(flashlightOn);
  const radioOpenRef = useRef<boolean>(radioOpen);
  const kinematicsRef = useRef<CharacterKinematicsState>(kinematics);
  const cameraRef = useRef<CameraDirectorState>(camera);
  const waypointsRef = useRef<{ x: number; depth: number }[]>([]);
  const pendingTargetRef = useRef<ExplorationTarget | null>(null);
  const inputControllerRef = useRef<UnifiedInputController>(
    new UnifiedInputController({ deadZone: settings?.gamepadDeadZone ?? 0.18 })
  );
  const inputRef = useRef<CharacterInputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    brisk: false,
    targetX: null,
    targetDepth: null,
    waypoints: [],
  });

  useEffect(() => {
    inputControllerRef.current.setDeadZone(settings?.gamepadDeadZone ?? 0.18);
  }, [settings?.gamepadDeadZone]);

  const clearAllMovementInputs = useCallback(() => {
    inputControllerRef.current.resetAll();
    if (waypointsRef.current.length > 0) {
      waypointsRef.current = [];
      setWaypoints([]);
    }
    pendingTargetRef.current = null;
    inputRef.current = {
      left: false,
      right: false,
      up: false,
      down: false,
      brisk: false,
      moveX: 0,
      moveY: 0,
      moveMagnitude: 0,
      targetX: null,
      targetDepth: null,
      waypoints: [],
    };
  }, []);
  const prevRoomRef = useRef<{ episodeId: string; roomId: string }>({
    episodeId: episode.id,
    roomId: currentRoomId,
  });
  const roomSpawnGuardUntilRef = useRef<number>(0);
  const exitLockRef = useRef<boolean>(false);
  const idleSaveTimerRef = useRef<number | null>(null);
  const lastSavedSnapshotRef = useRef<string>('');
  const lastEmitterCueAtRef = useRef<number>(0);
  const lastGroundClickRef = useRef<{ time: number; x: number }>({ time: 0, x: 0 });
  const prevTranscriptRef = useRef<{ episodeId: string; count: number }>({
    episodeId: episode.id,
    count: dialogueTranscriptCount,
  });
  const playerBubbleTimerRef = useRef<number | null>(null);
  const stageToastTimerRef = useRef<number | null>(null);
  const carrierTimerRef = useRef<number | null>(null);
  const attentionTimerRef = useRef<number | null>(null);
  const prevPuzzleSolvedRef = useRef<boolean>(puzzleProg.solved);
  const cruiserSoundPlayedRef = useRef<boolean>(vossArrived);
  const discoveryPulseRef = useRef<boolean>(false);
  const savedPositionRef = useRef<ExplorationSavedPosition | null | undefined>(savedPosition);
  const pendingReplayRef = useRef<boolean>(false);
  const lastHandledReplaySeqRef = useRef<number>(0);
  const lastHandledEvidenceSeqRef = useRef<number>(0);
  const presentEvidenceTimerRef = useRef<number | null>(null);
  const fieldReflectionTimerRef = useRef<number | null>(null);
  const lastReflectionAtRef = useRef<number>(0);
  const shownReflectionIdsRef = useRef<Set<string>>(new Set());
  const stillSecondsRef = useRef<number>(0);
  const prevInspectedCountRef = useRef<number>(inspected.length);
  const prevRadio866Ref = useRef<boolean>(radioNear866);

  const openingSeenS1E1Ref = useRef<boolean>(Boolean(state.exploration?.openingSeenByEpisode?.s1e1));
  openingSeenS1E1Ref.current = Boolean(state.exploration?.openingSeenByEpisode?.s1e1);

  aimWorldRef.current = aimWorld;
  beamRef.current = aimWorld;
  flashlightOnRef.current = flashlightOn;
  radioOpenRef.current = radioOpen;
  kinematicsRef.current = kinematics;
  cameraRef.current = camera;
  discoveryPulseRef.current = Boolean(activeDiscovery);
  savedPositionRef.current = savedPosition;

  const persistCurrentPosition = useCallback(() => {
    if (!onSavePosition) return;
    const k = kinematicsRef.current;
    const roundedX = Math.round(k.x * 10) / 10;
    const roundedD = Math.round(k.depth * 100) / 100;
    const sig = `${episode.id}:${currentRoomId}:${roundedX}:${roundedD}:${k.facing}`;
    if (lastSavedSnapshotRef.current === sig) return;
    lastSavedSnapshotRef.current = sig;
    onSavePosition(episode.id, {
      roomId: currentRoomId,
      x: roundedX,
      depth: roundedD,
      facing: k.facing,
    });
  }, [onSavePosition, episode.id, currentRoomId]);

  useEffect(() => {
    setProjectedAnchors(null);
    setAttentionCue(null);
  }, [episode.id, currentRoomId]);

  const triggerAttentionCue = useCallback((x: number, y: number) => {
    setAttentionCue({ x, y });
    if (attentionTimerRef.current !== null) window.clearTimeout(attentionTimerRef.current);
    attentionTimerRef.current = window.setTimeout(() => {
      setAttentionCue(null);
      attentionTimerRef.current = null;
    }, 4200);
  }, []);

  useEffect(() => {
    if (pulseActive) {
      triggerAttentionCue(kinematicsRef.current.x, kinematicsRef.current.screenYPct);
    }
  }, [pulseActive, triggerAttentionCue]);

  useEffect(() => {
    return () => {
      if (idleSaveTimerRef.current !== null) window.clearTimeout(idleSaveTimerRef.current);
      if (playerBubbleTimerRef.current !== null) window.clearTimeout(playerBubbleTimerRef.current);
      if (stageToastTimerRef.current !== null) window.clearTimeout(stageToastTimerRef.current);
      if (carrierTimerRef.current !== null) window.clearTimeout(carrierTimerRef.current);
      if (attentionTimerRef.current !== null) window.clearTimeout(attentionTimerRef.current);
      if (presentEvidenceTimerRef.current !== null) window.clearTimeout(presentEvidenceTimerRef.current);
      if (fieldReflectionTimerRef.current !== null) window.clearTimeout(fieldReflectionTimerRef.current);
      persistCurrentPosition();
    };
  }, [persistCurrentPosition]);

  // Spawn investigator cleanly when changing episodes or traversing room exits
  useEffect(() => {
    const prev = prevRoomRef.current;
    const saved = savedPositionRef.current;
    let spawn: { x: number; depth: number; facing: 'left' | 'right' } | undefined;

    if (prev.episodeId === episode.id && prev.roomId !== currentRoomId) {
      spawn = pendingReplayRef.current ? undefined : resolveExitSpawn(scene, prev.roomId);
    } else if (!pendingReplayRef.current && saved && saved.roomId === currentRoomId) {
      spawn = {
        x: saved.x,
        depth: saved.depth,
        facing: saved.facing,
      };
    }

    prevRoomRef.current = { episodeId: episode.id, roomId: currentRoomId };
    exitLockRef.current = false;
    roomSpawnGuardUntilRef.current = performance.now() + 650;

    const nextK = createInitialKinematics(scene, spawn);
    const nextCam = createInitialCameraDirector(scene, nextK.x, nextK.depth, true);
    kinematicsRef.current = nextK;
    cameraRef.current = nextCam;
    setKinematics(nextK);
    setCamera(nextCam);
    clearAllMovementInputs();
    setOverlay('none');
    setDirectoryOpen(false);
    setCloseUpHotspot(null);
    setPlayerBubbleText(null);
    setWalkingConvoActive(false);
    setReflectivePauseActive(false);
    stillSecondsRef.current = 0;
    if (prev.episodeId !== episode.id) {
      setTemporalCompareEra(null);
      setActiveFieldReflection(null);
      shownReflectionIdsRef.current.clear();
      prevInspectedCountRef.current = inspected.length;
    }

    const aimX = nextK.facing === 'left' ? 60 : 46;
    setAimWorld({ x: aimX, y: 54 });
    beamRef.current = { x: aimX, y: 54 };

    const replayNow =
      pendingReplayRef.current && episode.id === 's1e1' && currentRoomId === 'bend';
    if (replayNow) {
      pendingReplayRef.current = false;
    }

    const shouldPlayOpening =
      episode.id === 's1e1' &&
      currentRoomId === 'bend' &&
      (replayNow || !openingSeenS1E1Ref.current);

    if (shouldPlayOpening) {
      setOpeningActive(true);
      setOpeningTitleVisible(false);
      // Start camera slightly wide so the reveal eases naturally into the investigator
      const wideCam = { ...nextCam, zoom: 0.94 };
      cameraRef.current = wideCam;
      setCamera(wideCam);
      return;
    }

    setOpeningActive(false);
    if (episode.id === 's1e1' && currentRoomId === 'bend') {
      setOpeningTitleVisible(true);
      const t = window.setTimeout(() => setOpeningTitleVisible(false), 3800);
      return () => window.clearTimeout(t);
    }
    setOpeningTitleVisible(false);
  }, [episode.id, currentRoomId, scene, clearAllMovementInputs]);

  const triggerOpeningReplay = useCallback(() => {
    if (!isS1E1) return;
    onDismissLocationSlate();
    onCloseDiscovery();
    onClosePropNote();
    setOverlay('none');
    setDirectoryOpen(false);
    setCloseUpHotspot(null);
    setOpeningTitleVisible(false);

    if (currentRoomId !== 'bend') {
      pendingReplayRef.current = true;
      exitLockRef.current = true;
      onChangeRoom('bend');
      return;
    }

    const bendResetK = createInitialKinematics(scene);
    const bendWideCam = {
      ...createInitialCameraDirector(scene, bendResetK.x, bendResetK.depth, true),
      zoom: 0.94,
    };
    kinematicsRef.current = bendResetK;
    cameraRef.current = bendWideCam;
    setKinematics(bendResetK);
    setCamera(bendWideCam);
    clearAllMovementInputs();
    setOpeningActive(true);
  }, [
    isS1E1,
    currentRoomId,
    scene,
    onChangeRoom,
    onDismissLocationSlate,
    onCloseDiscovery,
    onClosePropNote,
    clearAllMovementInputs,
  ]);

  useEffect(() => {
    if (replayOpeningSeq > lastHandledReplaySeqRef.current) {
      lastHandledReplaySeqRef.current = replayOpeningSeq;
      triggerOpeningReplay();
    }
  }, [replayOpeningSeq, triggerOpeningReplay]);

  // S1 E1 positional ditch radio static loop while the modified radio still lies in the ditch
  useEffect(() => {
    if (!isS1E1 || currentRoomId !== 'bend' || hasRadio || !audioOn || modalBlocked || tabHidden || openingActive || overlay !== 'none' || closeUpHotspot) {
      return;
    }
    const id = window.setInterval(() => {
      const kx = kinematicsRef.current.x;
      const dist = Math.abs(kx - 64);
      if (dist <= 28) {
        const proximity = Math.max(0.08, 1 - dist / 28);
        const pan = Math.max(-0.9, Math.min(0.9, (64 - kx) / 24));
        soundEngine.playPositionalRadioStatic(proximity, pan);
      }
    }, 920);
    return () => window.clearInterval(id);
  }, [isS1E1, currentRoomId, hasRadio, audioOn, modalBlocked, tabHidden, openingActive, overlay, closeUpHotspot]);

  // S1 E1 Inspector Voss cruiser arrival trigger on Bend (waits until close-up modal closes so the headlights sweep live)
  useEffect(() => {
    if (!isS1E1 || currentRoomId !== 'bend' || vossArrived) return;
    if (openingActive || closeUpHotspot || overlay !== 'none') return;
    if (dialogueFinished || inspected.length >= 1 || kinematics.x >= 40) {
      setVossArrived(true);
      if (!cruiserSoundPlayedRef.current && audioOn) {
        cruiserSoundPlayedRef.current = true;
        soundEngine.playCruiserApproach(
          audioCaptions ? 'Wet gravel crunches as a county patrol cruiser glides out of the fog' : undefined
        );
      }
    }
  }, [isS1E1, currentRoomId, vossArrived, dialogueFinished, inspected.length, kinematics.x, audioOn, audioCaptions, openingActive, closeUpHotspot, overlay]);

  // Periodic wristwatch check animation for Inspector Voss while waiting at the bend
  useEffect(() => {
    if (!isS1E1 || !showNpc || dialogueFinished) {
      setWatchCheckPulse(false);
      return;
    }
    const id = window.setInterval(() => {
      setWatchCheckPulse((v) => !v);
    }, 4600);
    return () => window.clearInterval(id);
  }, [isS1E1, showNpc, dialogueFinished]);

  // Post-lock 86.6 FM carrier resonance sequence in S1 E1
  useEffect(() => {
    if (!isS1E1) {
      prevPuzzleSolvedRef.current = puzzleProg.solved;
      return;
    }
    if (!prevPuzzleSolvedRef.current && puzzleProg.solved && !puzzleProg.skipped) {
      setCarrierResonanceActive(true);
      setCarrierSolvedPrompt(true);
      if (audioOn) {
        soundEngine.triggerAtmosphericSilence(950, 850);
        window.setTimeout(() => {
          soundEngine.playBicycleBellEcho(
            audioCaptions ? 'Three faint bicycle bell chimes echo back across the wet pines' : undefined
          );
        }, 550);
      }
      if (carrierTimerRef.current !== null) window.clearTimeout(carrierTimerRef.current);
      carrierTimerRef.current = window.setTimeout(() => {
        setCarrierResonanceActive(false);
        carrierTimerRef.current = null;
      }, 5800);
    }
    prevPuzzleSolvedRef.current = puzzleProg.solved;
  }, [isS1E1, puzzleProg.solved, puzzleProg.skipped, audioOn, audioCaptions]);

  // Two-way investigator reply speech bubble whenever transcript advances
  useEffect(() => {
    const prev = prevTranscriptRef.current;
    if (prev.episodeId !== episode.id) {
      prevTranscriptRef.current = { episodeId: episode.id, count: dialogueTranscriptCount };
      return;
    }
    if (dialogueTranscriptCount > prev.count && lastPlayerSpeech) {
      prevTranscriptRef.current = { episodeId: episode.id, count: dialogueTranscriptCount };
      setPlayerBubbleText(lastPlayerSpeech);
      if (playerBubbleTimerRef.current !== null) window.clearTimeout(playerBubbleTimerRef.current);
      playerBubbleTimerRef.current = window.setTimeout(() => {
        setPlayerBubbleText(null);
        playerBubbleTimerRef.current = null;
      }, 3800);
    } else {
      prevTranscriptRef.current = { episodeId: episode.id, count: dialogueTranscriptCount };
    }
  }, [episode.id, dialogueTranscriptCount, lastPlayerSpeech]);

  const temporalSpec = useMemo(
    () => resolveLocationTemporalSpec(episode.locationId, episode.year),
    [episode.locationId, episode.year]
  );

  const cycleCount = state.cycleCount ?? 1;
  const tensionLevel = useMemo(
    () =>
      Math.min(
        4,
        Math.floor((state.stats.fear + state.stats.paradox) / 35) +
          (activeAnomaly ? 2 : 0) +
          (radioNear866 ? 1 : 0)
      ),
    [state.stats.fear, state.stats.paradox, activeAnomaly, radioNear866]
  );

  const handleCycleCompareEra = useCallback(() => {
    const eras = temporalSpec.supportedEras;
    if (eras.length <= 1) return;
    setTemporalCompareEra((prev) => {
      if (prev === null) {
        const idx = eras.indexOf(episode.year);
        return eras[(idx + 1) % eras.length];
      }
      const nextIdx = (eras.indexOf(prev) + 1) % eras.length;
      const nextEra = eras[nextIdx];
      return nextEra === episode.year ? null : nextEra;
    });
  }, [temporalSpec.supportedEras, episode.year]);

  const designatedPhotoTargets = useMemo(
    () =>
      listDesignatedPhotoTargetsForScene(
        episode,
        currentRoomId,
        roomHotspots,
        temporalCompareEra,
        activeAnomaly
      ),
    [episode, currentRoomId, roomHotspots, temporalCompareEra, activeAnomaly]
  );

  useEffect(() => {
    setCameraMode(false);
    setLastPhotoFeedback(null);
    setSelectedPhotoTargetId(designatedPhotoTargets[0]?.id ?? 'scene_general');
  }, [episode.id, currentRoomId]);

  useEffect(() => {
    if (
      selectedPhotoTargetId !== 'scene_general' &&
      !designatedPhotoTargets.some((t) => t.id === selectedPhotoTargetId)
    ) {
      setSelectedPhotoTargetId(designatedPhotoTargets[0]?.id ?? 'scene_general');
    }
  }, [designatedPhotoTargets, selectedPhotoTargetId]);

  const triggerShutterCapture = useCallback(() => {
    const result = evaluateFieldPhotoCapture({
      episode,
      roomId: currentRoomId,
      roomName: scene.title,
      compareEra: temporalCompareEra,
      activeAnomaly,
      selectedTargetId: selectedPhotoTargetId,
      roomHotspots,
      existingPhotos: state.signalOs?.fieldPhotos ?? [],
      customAnnotation: photoNoteDraft,
    });
    if (audioOn) {
      soundEngine.playCameraShutter(
        audioCaptions ? '35mm SLR shutter clicks and film winds forward' : undefined
      );
    }
    if (!flashSensitivity && !reducedMotion) {
      setShutterFlashActive(true);
      window.setTimeout(() => setShutterFlashActive(false), 180);
    }
    onCaptureFieldPhoto?.(result);
    setPhotoNoteDraft('');
    setLastPhotoFeedback({ notice: result.rewardNotice, entry: result.entry });
  }, [
    episode,
    currentRoomId,
    scene.title,
    temporalCompareEra,
    activeAnomaly,
    selectedPhotoTargetId,
    roomHotspots,
    state.signalOs?.fieldPhotos,
    photoNoteDraft,
    audioOn,
    audioCaptions,
    flashSensitivity,
    reducedMotion,
    onCaptureFieldPhoto,
  ]);

  const triggerFieldReflection = useCallback(
    (triggerKind: FieldReflectionTrigger, hotspotId?: string | null) => {
      const now = Date.now();
      if (triggerKind !== 'arrival' && now - lastReflectionAtRef.current < 16000) return;
      const note = getInvestigatorFieldReflection({
        episodeId: episode.id,
        year: episode.year,
        locationId: episode.locationId,
        triggerKind,
        hotspotId,
        tensionLevel,
        cycleCount,
        inspectedCount: inspected.length,
      });
      if (shownReflectionIdsRef.current.has(note.id)) return;
      shownReflectionIdsRef.current.add(note.id);
      lastReflectionAtRef.current = now;
      setActiveFieldReflection(note);
      if (fieldReflectionTimerRef.current !== null) window.clearTimeout(fieldReflectionTimerRef.current);
      fieldReflectionTimerRef.current = window.setTimeout(() => {
        setActiveFieldReflection(null);
        fieldReflectionTimerRef.current = null;
      }, 6500);
    },
    [episode.id, episode.year, episode.locationId, tensionLevel, cycleCount, inspected.length]
  );

  useEffect(() => {
    if (presentEvidencePulseSeq > lastHandledEvidenceSeqRef.current) {
      lastHandledEvidenceSeqRef.current = presentEvidencePulseSeq;
      setPresentEvidenceActive(true);
      if (presentEvidenceTimerRef.current !== null) window.clearTimeout(presentEvidenceTimerRef.current);
      presentEvidenceTimerRef.current = window.setTimeout(() => {
        setPresentEvidenceActive(false);
        presentEvidenceTimerRef.current = null;
      }, 2200);
    }
  }, [presentEvidencePulseSeq]);

  // Trigger optional non-canonical field reflections cleanly with cooldowns (never colliding with title cards or carrier prompt)
  useEffect(() => {
    if (openingActive || openingTitleVisible || showLocationSlate || overlay !== 'none' || closeUpHotspot || carrierSolvedPrompt) return;
    const t = window.setTimeout(() => {
      triggerFieldReflection(cycleCount > 1 ? 'second_cycle' : 'arrival');
    }, isS1E1 ? 2600 : 1100);
    return () => window.clearTimeout(t);
  }, [episode.id, isS1E1, openingActive, openingTitleVisible, showLocationSlate, overlay, closeUpHotspot, carrierSolvedPrompt, cycleCount, triggerFieldReflection]);

  useEffect(() => {
    if (inspected.length > prevInspectedCountRef.current) {
      const latestId = inspected[inspected.length - 1] ?? null;
      prevInspectedCountRef.current = inspected.length;
      if (!closeUpHotspot && overlay === 'none') {
        triggerFieldReflection('discovery', latestId);
      }
    } else {
      prevInspectedCountRef.current = inspected.length;
    }
  }, [inspected, closeUpHotspot, overlay, triggerFieldReflection]);

  useEffect(() => {
    if (radioNear866 && !prevRadio866Ref.current && overlay === 'none') {
      triggerFieldReflection('radio_resonance');
    }
    prevRadio866Ref.current = radioNear866;
  }, [radioNear866, overlay, triggerFieldReflection]);

  // Honor external overlay jumps (Puzzle Notebook, Decision lock, Inventory)
  useEffect(() => {
    if (scrollToPuzzleSignal > 0 || puzzleFocus) setOverlay('puzzle');
  }, [scrollToPuzzleSignal, puzzleFocus]);

  useEffect(() => {
    if (pendingOutcome) setOverlay('decide');
  }, [pendingOutcome]);

  useEffect(() => {
    if (!storyTabRequest) return;
    if (storyTabRequest.tab === 'talk' && hasDialogue) setOverlay('dialogue');
    else if (storyTabRequest.tab === 'puzzle') setOverlay('puzzle');
    else if (storyTabRequest.tab === 'decide') setOverlay('decide');
    else setOverlay('none');
  }, [storyTabRequest, hasDialogue]);

  // Portal clue/contact counts for each exit
  const getRoomPortalMeta = useCallback(
    (roomId: string) => {
      const defaultRoomId = episode.rooms[0]?.id;
      const roomHs = episode.hotspots.filter((h) => (h.roomId ?? defaultRoomId) === roomId);
      const remainingClues = roomHs.filter((h) => !inspected.includes(h.id)).length;
      const hasPendingContact = hasDialogue && !dialogueFinished && canonicalNpcRoomId === roomId;
      return {
        totalClues: roomHs.length,
        remainingClues,
        hasPendingContact,
      };
    },
    [episode.hotspots, episode.rooms, inspected, hasDialogue, dialogueFinished, canonicalNpcRoomId]
  );

  const npcDepthMetrics = useMemo(
    () =>
      scene.npcAnchor
        ? computeDepthMetrics(scene, scene.npcAnchor.depth)
        : computeDepthMetrics(scene, 0.44),
    [scene]
  );

  const puzzleDepthMetrics = useMemo(
    () => computeDepthMetrics(scene, scene.puzzleAnchor.depth),
    [scene]
  );

  const worldTargets = useMemo<ExplorationTarget[]>(() => {
    const items: ExplorationTarget[] = [];

    for (const hs of roomHotspots) {
      const done = inspected.includes(hs.id);
      const needsLamp = Boolean(hs.requiresFlashlight && !flashlightOn && !done);
      items.push({
        kind: 'hotspot',
        id: hs.id,
        x: Math.max(8, Math.min(91, hs.x)),
        depth: hs.y >= 62 ? 0.62 : 0.45,
        screenY: Math.max(24, Math.min(76, hs.y)),
        label: needsLamp ? 'Faint mark (Lamp)' : hs.label,
        done,
        needsLamp,
        hs,
      });
    }

    for (const prop of ambientProps) {
      items.push({
        kind: 'prop',
        id: `prop_${prop.id}`,
        x: Math.max(8, Math.min(92, prop.x)),
        depth: 0.46,
        screenY: Math.max(24, Math.min(76, prop.y)),
        label: prop.label,
        prop,
      });
    }

    if (showNpc && scene.npcAnchor) {
      items.push({
        kind: 'npc',
        id: 'npc_stage',
        x: scene.npcAnchor.x,
        depth: scene.npcAnchor.depth,
        screenY: npcDepthMetrics.screenYPct - 8,
        label: dialogueFinished ? `${speakerName} (Spoken)` : `Talk · ${speakerName}`,
      });
    }

    items.push({
      kind: 'puzzle',
      id: 'puzzle_terminal',
      x: scene.puzzleAnchor.x,
      depth: scene.puzzleAnchor.depth,
      screenY: puzzleDepthMetrics.screenYPct - 6,
      label: decisionReady
        ? 'Broadcast Decision'
        : puzzleProg.solved
        ? `Solved · ${episode.puzzle.title}`
        : `Solve · ${episode.puzzle.title}`,
    });

    for (const ex of scene.exits) {
      const m = computeDepthMetrics(scene, ex.depth);
      items.push({
        kind: 'exit',
        id: ex.id,
        x: ex.x,
        depth: ex.depth,
        screenY: m.screenYPct,
        label: ex.label,
        exit: ex,
      });
    }

    return items;
  }, [
    roomHotspots,
    inspected,
    flashlightOn,
    ambientProps,
    showNpc,
    scene,
    npcDepthMetrics.screenYPct,
    dialogueFinished,
    speakerName,
    puzzleDepthMetrics.screenYPct,
    decisionReady,
    puzzleProg.solved,
    episode.puzzle.title,
  ]);

  const nearestTarget = useMemo(
    () =>
      findNearestInteractable(
        worldTargets,
        kinematics.x,
        kinematics.depth,
        aimWorld,
        flashlightOn
      ),
    [worldTargets, kinematics.x, kinematics.depth, aimWorld, flashlightOn]
  );

  const triggerRoomExit = useCallback(
    (targetRoomId: string) => {
      if (exitLockRef.current) return;
      exitLockRef.current = true;
      soundEngine.playClick();
      persistCurrentPosition();
      onChangeRoom(targetRoomId);
    },
    [onChangeRoom, persistCurrentPosition]
  );

  const executeWorldTarget = useCallback(
    (target: ExplorationTarget) => {
      onDismissLocationSlate();
      setOpeningTitleVisible(false);
      if (target.kind === 'hotspot') {
        if (target.hs.requiresFlashlight && !flashlightOnRef.current) {
          onInspectHotspot(target.hs);
          return;
        }
        const mode: 'inspect' | 'crouch' | 'pickup' =
          target.hs.id === 'hs_s1e1_radio'
            ? 'pickup'
            : target.hs.id === 'hs_s1e1_bike' || target.hs.id === 'hs_s1e1_token'
            ? 'crouch'
            : 'inspect';
        kinematicsRef.current = {
          ...kinematicsRef.current,
          inspectTimer: 0.65,
          inspectMode: mode,
          facing: target.x >= kinematicsRef.current.x ? 'right' : 'left',
        };
        setKinematics(kinematicsRef.current);
        onInspectHotspot(target.hs);
        triggerAttentionCue(target.x, target.screenY);
        setCloseUpHotspot(target.hs);
        setStageToast({ category: target.hs.category, title: target.hs.title });
        if (stageToastTimerRef.current !== null) window.clearTimeout(stageToastTimerRef.current);
        stageToastTimerRef.current = window.setTimeout(() => {
          setStageToast(null);
          stageToastTimerRef.current = null;
        }, 3400);
      } else if (target.kind === 'prop') {
        kinematicsRef.current = {
          ...kinematicsRef.current,
          inspectTimer: 0.45,
          inspectMode: 'inspect',
          facing: target.x >= kinematicsRef.current.x ? 'right' : 'left',
        };
        triggerAttentionCue(target.x, target.screenY);
        onInteractProp(target.prop);
      } else if (target.kind === 'npc') {
        soundEngine.playClick();
        onCloseDiscovery();
        onClosePropNote();
        setCloseUpHotspot(null);
        if (isS1E1 && !vossArrived) {
          setVossArrived(true);
          if (!cruiserSoundPlayedRef.current && audioOn) {
            cruiserSoundPlayedRef.current = true;
            soundEngine.playCruiserApproach();
          }
        }
        kinematicsRef.current = {
          ...kinematicsRef.current,
          facing: target.x >= kinematicsRef.current.x ? 'right' : 'left',
        };
        setKinematics(kinematicsRef.current);
        setOverlay('dialogue');
      } else if (target.kind === 'puzzle') {
        soundEngine.playClick();
        onCloseDiscovery();
        onClosePropNote();
        setCloseUpHotspot(null);
        setOverlay(decisionReady || chosenChoice ? 'decide' : 'puzzle');
      } else if (target.kind === 'exit') {
        triggerRoomExit(target.exit.targetRoomId);
      }
    },
    [
      isS1E1,
      vossArrived,
      audioOn,
      onDismissLocationSlate,
      onInspectHotspot,
      onInteractProp,
      onCloseDiscovery,
      onClosePropNote,
      decisionReady,
      chosenChoice,
      triggerRoomExit,
      triggerAttentionCue,
    ]
  );

  const triggerOrWalkToTarget = useCallback(
    (target: ExplorationTarget) => {
      const k = kinematicsRef.current;
      const dist = Math.hypot(target.x - k.x, (target.depth - k.depth) * 10);
      const beamDist = Math.hypot(target.x - aimWorldRef.current.x, target.screenY - aimWorldRef.current.y);
      const canRemoteBeam =
        target.kind === 'hotspot' &&
        flashlightOnRef.current &&
        target.screenY <= 56 &&
        beamDist <= 14 &&
        Math.abs(target.x - k.x) <= 28;
      const threshold = target.kind === 'exit' ? 8.5 : target.kind === 'npc' ? 14 : 12;

      if (dist <= threshold || canRemoteBeam) {
        inputControllerRef.current.cancelWaypoints();
        if (waypointsRef.current.length > 0) {
          waypointsRef.current = [];
          setWaypoints([]);
        }
        pendingTargetRef.current = null;
        executeWorldTarget(target);
        return;
      }

      soundEngine.playClick();
      const goalX =
        target.kind === 'npc'
          ? k.x <= target.x
            ? Math.max(8, target.x - 10)
            : Math.min(92, target.x + 10)
          : target.x;

      const chain = findNavigationPath(scene, { x: k.x, depth: k.depth }, { x: goalX, depth: target.depth });
      inputControllerRef.current.setWaypoints(chain, { brisk: false, pendingTargetId: target.id });
      waypointsRef.current = chain;
      setWaypoints(chain);
      pendingTargetRef.current = target;
    },
    [scene, executeWorldTarget]
  );

  // Physics & Camera Director loop (pauses cleanly when modalBlocked, tabHidden, opening, photo mode, close-up, or modal overlay active)
  const simulationPaused =
    modalBlocked ||
    tabHidden ||
    openingActive ||
    photoModeOpen ||
    Boolean(closeUpHotspot) ||
    overlay === 'puzzle' ||
    overlay === 'decide' ||
    overlay === 'brief';

  useEffect(() => {
    if (simulationPaused) {
      clearAllMovementInputs();
      return;
    }

    let rafId = 0;
    let last = performance.now();
    let frameCount = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frameCount += 1;

      const controller = inputControllerRef.current;
      const gpAxes = gamepadAxesRef.current;
      controller.setGamepadSample(
        gpAxes.x,
        gpAxes.y,
        settings?.gamepadDeadZone ?? 0.18,
        settings?.gamepadSensitivity ?? 1
      );

      // Right stick subtly aims flashlight / camera look target in exploration
      if (Math.hypot(gpAxes.rx, gpAxes.ry) > 0.16) {
        beamRef.current = {
          x: Math.max(4, Math.min(96, beamRef.current.x + gpAxes.rx * dt * 48)),
          y: Math.max(8, Math.min(92, beamRef.current.y + gpAxes.ry * dt * 40)),
        };
        if (frameCount % 3 === 0) {
          setAimWorld({ x: beamRef.current.x, y: beamRef.current.y });
        }
      }

      const frame = controller.resolveFrame();
      const manual = frame.hasManualInput;
      if (frame.cancelledWaypoints) {
        waypointsRef.current = [];
        setWaypoints([]);
        pendingTargetRef.current = null;
      }

      inputRef.current = frame.input;

      const prevMoving = kinematicsRef.current.isMoving;
      const {
        state: nextK,
        reachedWaypoint,
        stepPulse,
        blockedPath,
      } = stepCharacterKinematics(
        kinematicsRef.current,
        frame.input,
        scene,
        dt,
        {
          flashlightOn: flashlightOnRef.current,
          radioOpen: radioOpenRef.current,
          isInspecting: false,
          inspectMode: kinematicsRef.current.inspectMode,
        }
      );

      if (blockedPath) {
        controller.cancelWaypoints();
        if (waypointsRef.current.length > 0) {
          waypointsRef.current = [];
          setWaypoints([]);
        }
        pendingTargetRef.current = null;
        const nowMs = performance.now();
        if (nowMs - blockedNoticeCooldownRef.current > 2400) {
          blockedNoticeCooldownRef.current = nowMs;
          setBlockedNotice('Path blocked — steer around the obstacle.');
          if (blockedNoticeTimerRef.current !== null) {
            window.clearTimeout(blockedNoticeTimerRef.current);
          }
          blockedNoticeTimerRef.current = window.setTimeout(() => {
            setBlockedNotice(null);
            blockedNoticeTimerRef.current = null;
          }, 2100);
        }
      } else if (reachedWaypoint && controller.getWaypoints().length > 0) {
        const { remaining, finishedTargetId } = controller.advanceWaypoint();
        waypointsRef.current = remaining;
        setWaypoints(remaining);
        if (remaining.length === 0 && (finishedTargetId || pendingTargetRef.current)) {
          const target = pendingTargetRef.current;
          pendingTargetRef.current = null;
          if (target) executeWorldTarget(target);
        }
      }

      const nextCam = stepCameraDirector(
        cameraRef.current,
        nextK.x,
        nextK.depth,
        nextK.facing,
        scene,
        dt,
        {
          reducedMotion,
          cinematicCamera: cinematicCameraOn,
          cameraStability: cameraStabilityOn,
          discoveryFocus: discoveryPulseRef.current || nextK.inspectTimer > 0.05,
          dialogueFocus: overlay === 'dialogue',
          targetFocusX: overlay === 'dialogue' ? scene.npcAnchor?.x ?? null : null,
          anomalyIntensity: activeAnomaly ? 0.5 : 0,
        }
      );

      const prevCam = cameraRef.current;
      const prevK = kinematicsRef.current;
      kinematicsRef.current = nextK;
      cameraRef.current = nextCam;

      // Sync React visual state cleanly without spinning idle renders every frame
      const movedOrAnimated =
        nextK.isMoving ||
        prevMoving ||
        nextK.turnTimer > 0 ||
        prevK.turnTimer > 0 ||
        nextK.inspectTimer > 0 ||
        prevK.inspectTimer > 0 ||
        Math.abs(nextCam.x - prevCam.x) > 0.03 ||
        Math.abs(nextCam.offsetVw - prevCam.offsetVw) > 0.03 ||
        Math.abs(nextCam.zoom - prevCam.zoom) > 0.002 ||
        Math.abs(nextK.breathPhase - prevK.breathPhase) > 0.12;
      if (movedOrAnimated && (nextK.isMoving || prevMoving || frameCount % 4 === 0)) {
        setKinematics(nextK);
        setCamera(nextCam);
        if (nextK.isMoving) {
          setHasMovedOnStage(true);
        }
      }

      // Track calm idle pause for investigator breathing/reflective pause & optional reflection
      if (
        !nextK.isMoving &&
        nextK.inspectTimer <= 0 &&
        overlay === 'none' &&
        !openingActive &&
        !closeUpHotspot
      ) {
        stillSecondsRef.current += dt;
        if (stillSecondsRef.current >= 4.5 && stillSecondsRef.current - dt < 4.5) {
          setReflectivePauseActive(true);
          triggerFieldReflection('quiet_pause');
        }
      } else {
        if (stillSecondsRef.current >= 4.5) {
          setReflectivePauseActive(false);
        }
        stillSecondsRef.current = 0;
      }

      // Schedule position persistence only once character stops moving cleanly
      if (prevMoving && !nextK.isMoving) {
        if (idleSaveTimerRef.current !== null) window.clearTimeout(idleSaveTimerRef.current);
        idleSaveTimerRef.current = window.setTimeout(() => {
          persistCurrentPosition();
        }, 420);
      }

      // Spatial footsteps & distant emitter cues
      if (audioOn && stepPulse) {
        triggerExplorationFootstep(nextK.surface, nextK.x, nextK.pose === 'brisk');
      }
      if (audioOn && nextK.isMoving && now - lastEmitterCueAtRef.current > 4800) {
        lastEmitterCueAtRef.current = now;
        triggerNearbyEmitterCue(scene, nextK.x, nextK.depth);
      }

      // Automatic physical scene edge transition after spawn safety cooldown
      if (overlay === 'none' && !manual && now >= roomSpawnGuardUntilRef.current) {
        const activeExit = findActiveExit(scene, nextK.x, nextK.depth);
        if (activeExit && (Math.abs(nextK.vx) > 2 || waypointsRef.current.length > 0)) {
          triggerRoomExit(activeExit.targetRoomId);
          return;
        }
      } else if (overlay === 'none' && manual && now >= roomSpawnGuardUntilRef.current) {
        const activeExit = findActiveExit(scene, nextK.x, nextK.depth);
        if (activeExit) {
          triggerRoomExit(activeExit.targetRoomId);
          return;
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    simulationPaused,
    scene,
    overlay,
    reducedMotion,
    cinematicCameraOn,
    cameraStabilityOn,
    audioOn,
    activeAnomaly,
    openingActive,
    closeUpHotspot,
    executeWorldTarget,
    persistCurrentPosition,
    triggerFieldReflection,
    triggerRoomExit,
    clearAllMovementInputs,
    settings?.gamepadDeadZone,
    settings?.gamepadSensitivity,
  ]);

  // Keyboard bindings (WASD / Arrows + Shift + E + Esc) & overlay shortcut conflict prevention
  useEffect(() => {
    const isTypingTarget = (t: EventTarget | null) =>
      t instanceof HTMLInputElement ||
      t instanceof HTMLTextAreaElement ||
      t instanceof HTMLSelectElement ||
      (t instanceof HTMLElement && t.isContentEditable);

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalBlocked || isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;

      const stageBusyOverlay =
        openingActive ||
        photoModeOpen ||
        Boolean(closeUpHotspot) ||
        overlay === 'puzzle' ||
        overlay === 'decide' ||
        overlay === 'brief';

      if (!stageBusyOverlay) {
        inputControllerRef.current.setKeyboardBrisk(e.shiftKey);
      }

      if (openingActive) {
        const isMoveKey =
          matchesKeyBinding(e.key, 'moveLeft', keyBindings) ||
          matchesKeyBinding(e.key, 'moveRight', keyBindings) ||
          matchesKeyBinding(e.key, 'moveUp', keyBindings) ||
          matchesKeyBinding(e.key, 'moveDown', keyBindings);
        if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter' || isMoveKey) {
          if (!isMoveKey) {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();
          } else {
            if (matchesKeyBinding(e.key, 'moveUp', keyBindings) || matchesKeyBinding(e.key, 'moveDown', keyBindings)) {
              e.preventDefault();
            }
            if (matchesKeyBinding(e.key, 'moveLeft', keyBindings)) inputControllerRef.current.setKeyboardDir('left', true);
            if (matchesKeyBinding(e.key, 'moveRight', keyBindings)) inputControllerRef.current.setKeyboardDir('right', true);
            if (matchesKeyBinding(e.key, 'moveUp', keyBindings)) inputControllerRef.current.setKeyboardDir('up', true);
            if (matchesKeyBinding(e.key, 'moveDown', keyBindings)) inputControllerRef.current.setKeyboardDir('down', true);
            setHasMovedOnStage(true);
          }
          soundEngine.playClick();
          onDismissLocationSlate();
          setOpeningActive(false);
          onMarkOpeningSeen?.(episode.id);
          return;
        }
      }

      if (e.key === 'Escape') {
        if (photoModeOpen) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setPhotoModeOpen(false);
          return;
        }
        if (cameraMode) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setCameraMode(false);
          return;
        }
        if (directoryOpen) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setDirectoryOpen(false);
          return;
        }
        if (closeUpHotspot) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setCloseUpHotspot(null);
          onCloseDiscovery();
          return;
        }
        if (overlay !== 'none') {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
          setOverlay('none');
          return;
        }
      }

      // Block stage exploration/panel hotkeys (R, J, M, V, F, C, P, movement) while modal overlays or opening are active
      if (stageBusyOverlay) {
        if (['r', 'R', 'j', 'J', 'm', 'M', 'v', 'V', 'f', 'F', 'c', 'C', 'p', 'P'].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
        }
        return;
      }

      if (photoModeOpen && (e.key === 'h' || e.key === 'H')) {
        e.preventDefault();
        setPhotoModeState((prev) => ({ ...prev, hideHud: !prev.hideHud }));
        return;
      }

      if (photoModeOpen) return;

      if (matchesKeyBinding(e.key, 'camera', keyBindings) && overlay === 'none') {
        e.preventDefault();
        soundEngine.playClick();
        setCameraMode((prev) => !prev);
        return;
      }

      if (matchesKeyBinding(e.key, 'pulse', keyBindings) && overlay === 'none') {
        e.preventDefault();
        e.stopPropagation();
        onTriggerPulse();
        return;
      }

      if (cameraMode && e.key === 'Enter' && overlay === 'none') {
        e.preventDefault();
        triggerShutterCapture();
        return;
      }

      if (matchesKeyBinding(e.key, 'moveLeft', keyBindings)) {
        inputControllerRef.current.setKeyboardDir('left', true);
      } else if (matchesKeyBinding(e.key, 'moveRight', keyBindings)) {
        inputControllerRef.current.setKeyboardDir('right', true);
      } else if (matchesKeyBinding(e.key, 'moveUp', keyBindings)) {
        e.preventDefault();
        inputControllerRef.current.setKeyboardDir('up', true);
      } else if (matchesKeyBinding(e.key, 'moveDown', keyBindings)) {
        e.preventDefault();
        inputControllerRef.current.setKeyboardDir('down', true);
      } else if (matchesKeyBinding(e.key, 'interact', keyBindings) && overlay === 'none') {
        if (nearestTarget) {
          e.preventDefault();
          executeWorldTarget(nearestTarget);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      inputControllerRef.current.setKeyboardBrisk(e.shiftKey);
      if (matchesKeyBinding(e.key, 'moveLeft', keyBindings)) inputControllerRef.current.setKeyboardDir('left', false);
      else if (matchesKeyBinding(e.key, 'moveRight', keyBindings)) inputControllerRef.current.setKeyboardDir('right', false);
      else if (matchesKeyBinding(e.key, 'moveUp', keyBindings)) inputControllerRef.current.setKeyboardDir('up', false);
      else if (matchesKeyBinding(e.key, 'moveDown', keyBindings)) inputControllerRef.current.setKeyboardDir('down', false);
    };

    const onHardReset = () => {
      clearAllMovementInputs();
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onHardReset);
    window.addEventListener('contextmenu', onHardReset);
    window.addEventListener('pagehide', onHardReset);
    window.addEventListener('orientationchange', onHardReset);
    window.addEventListener('resize', onHardReset);
    document.addEventListener('visibilitychange', onHardReset);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onHardReset);
      window.removeEventListener('contextmenu', onHardReset);
      window.removeEventListener('pagehide', onHardReset);
      window.removeEventListener('orientationchange', onHardReset);
      window.removeEventListener('resize', onHardReset);
      document.removeEventListener('visibilitychange', onHardReset);
      clearAllMovementInputs();
    };
  }, [
    modalBlocked,
    openingActive,
    photoModeOpen,
    closeUpHotspot,
    overlay,
    directoryOpen,
    cameraMode,
    nearestTarget,
    executeWorldTarget,
    triggerShutterCapture,
    onCloseDiscovery,
    onMarkOpeningSeen,
    onTriggerPulse,
    keyBindings,
    episode.id,
    clearAllMovementInputs,
  ]);

  // Browser fullscreen state sync (handles Escape/browser exit safely)
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (typeof document === 'undefined') return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => undefined);
    } else {
      const target = stageOuterRef.current ?? document.documentElement;
      target.requestFullscreen?.().catch(() => undefined);
    }
  }, []);

  // Single unified Gamepad API hook (shared pattern with Signal Run teaser)
  const handleGamepadAction = useCallback(
    (action: GamepadAction) => {
      if (modalBlocked || tabHidden) return;
      if (openingActive) {
        if (action === 'confirm' || action === 'back' || action === 'pause') {
          soundEngine.playClick();
          setOpeningActive(false);
          onMarkOpeningSeen?.(episode.id);
        }
        return;
      }
      if (action === 'back') {
        if (photoModeOpen) setPhotoModeOpen(false);
        else if (cameraMode) setCameraMode(false);
        else if (directoryOpen) setDirectoryOpen(false);
        else if (closeUpHotspot) {
          setCloseUpHotspot(null);
          onCloseDiscovery();
        } else if (overlay !== 'none') setOverlay('none');
        return;
      }
      if (action === 'confirm') {
        if (cameraMode && overlay === 'none') triggerShutterCapture();
        else if (overlay === 'none' && nearestTarget) executeWorldTarget(nearestTarget);
        return;
      }
      if (action === 'triggerRight' && cameraMode && overlay === 'none') {
        triggerShutterCapture();
        return;
      }
      if (action === 'flashlight' && overlay === 'none') {
        soundEngine.playClick();
        onToggleFlashlight();
      } else if (action === 'radio' && overlay === 'none') {
        soundEngine.playClick();
        onToggleRadio(!radioOpen);
      } else if (action === 'nextTab' && overlay === 'none') {
        onTriggerPulse();
      } else if (action === 'prevTab' && overlay === 'none') {
        soundEngine.playClick();
        setCameraMode((prev) => !prev);
      } else if (action === 'select') {
        soundEngine.playClick();
        onOpenCaseFile();
      } else if (action === 'pause') {
        // Dispatch Escape to reuse global Pause/modal dismissal flow cleanly
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      }
    },
    [
      modalBlocked,
      tabHidden,
      openingActive,
      photoModeOpen,
      cameraMode,
      directoryOpen,
      closeUpHotspot,
      overlay,
      nearestTarget,
      radioOpen,
      episode.id,
      onMarkOpeningSeen,
      onCloseDiscovery,
      onToggleFlashlight,
      onToggleRadio,
      onTriggerPulse,
      onOpenCaseFile,
      executeWorldTarget,
      triggerShutterCapture,
    ]
  );

  const { connected: gamepadConnected, inputMode, axesRef: gamepadAxesRef } = useGamepad({
    enabled: !tabHidden,
    deadZone: settings?.gamepadDeadZone ?? 0.18,
    sensitivity: settings?.gamepadSensitivity ?? 1,
    onAction: handleGamepadAction,
    onDisconnect: () => {
      setGamepadNotice('Controller disconnected — switched to keyboard/mouse.');
      window.setTimeout(() => setGamepadNotice(null), 3200);
    },
  });
  const activeInputMode = deviceProfile.showTouchControls && !gamepadConnected ? 'touch' : inputMode;
  const promptSpec = useMemo(() => getInputPromptSpec(activeInputMode, keyBindings), [activeInputMode, keyBindings]);

  // Stable callbacks for TouchControls, OpeningCinematicCurtain & Temporal3DViewport
  const handleTouchAnalogMove = useCallback((x: number, y: number, mag: number) => {
    inputControllerRef.current.setTouchAnalog(x, y, mag);
  }, []);
  const handleTouchDirectionChange = useCallback((dir: 'left' | 'right' | 'up' | 'down', active: boolean) => {
    inputControllerRef.current.setTouchDigitalDir(dir, active);
  }, []);
  const handleTouchBriskChange = useCallback((active: boolean) => {
    inputControllerRef.current.setTouchBrisk(active);
  }, []);
  const handleTouchInteract = useCallback(() => {
    if (nearestTarget) executeWorldTarget(nearestTarget);
  }, [nearestTarget, executeWorldTarget]);
  const handleTouchToggleRadio = useCallback(() => {
    onToggleRadio(!radioOpenRef.current);
  }, [onToggleRadio]);
  const handleTouchToggleCamera = useCallback(() => {
    soundEngine.playClick();
    setCameraMode((prev) => !prev);
  }, []);
  const handleOpeningSkipOrComplete = useCallback(() => {
    onDismissLocationSlate();
    setOpeningActive(false);
    setOpeningTitleVisible(false);
    onMarkOpeningSeen?.(episode.id);
  }, [episode.id, onDismissLocationSlate, onMarkOpeningSeen]);
  const handleViewportAimChange = useCallback((xPct: number, viewYPct: number) => {
    setAimWorld((prev) =>
      Math.abs(prev.x - xPct) < 0.08 && Math.abs(prev.y - viewYPct) < 0.08
        ? prev
        : { x: xPct, y: viewYPct }
    );
    beamRef.current = { x: xPct, y: viewYPct };
  }, []);

  const worldScale = scene.worldWidthPct / 100;
  const lampOrigin = useMemo(
    () => ({
      x: kinematics.x + (kinematics.facing === 'right' ? 2.1 : -2.1),
      y: kinematics.screenYPct - 9.5,
    }),
    [kinematics.x, kinematics.facing, kinematics.screenYPct]
  );

  const flashlightDeg = useMemo(() => {
    const dirSign = kinematics.facing === 'right' ? 1 : -1;
    const rawDx = aimWorld.x - lampOrigin.x;
    const safeDx = dirSign * Math.max(4, rawDx * dirSign);
    const dy = aimWorld.y - lampOrigin.y;
    return (Math.atan2(safeDx, -dy) * 180) / Math.PI;
  }, [aimWorld, lampOrigin, kinematics.facing]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    // When WebGL is active, let Temporal3DViewport's raycast aim handler stay authoritative across ALL episodes
    if (webGlActive) return;
    const el = stageOuterRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const viewX = ((e.clientX - rect.left) / rect.width) * 100;
    const viewY = Math.max(8, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    const worldX = Math.max(0, Math.min(100, (viewX - camera.offsetVw) / worldScale));

    setAimWorld({ x: worldX, y: viewY });
    beamRef.current = { x: worldX, y: viewY };

    if (activeAnomaly?.visualKind === 'silhouette_vanish' && !silhouetteDismissed) {
      if (Math.hypot(worldX - 62, viewY - 58) < 13) {
        onDismissSilhouette();
      }
    }
  };

  const handleGroundNavClick = useCallback(
    (worldX: number, goalDepth: number, isDoubleClick: boolean) => {
      if (
        openingActive ||
        photoModeOpen ||
        closeUpHotspot ||
        overlay === 'puzzle' ||
        overlay === 'decide' ||
        overlay === 'brief'
      ) {
        return;
      }
      onDismissLocationSlate();
      setOpeningTitleVisible(false);
      setDirectoryOpen(false);
      pendingTargetRef.current = null;

      const chain = findNavigationPath(
        scene,
        { x: kinematicsRef.current.x, depth: kinematicsRef.current.depth },
        { x: worldX, depth: goalDepth }
      );
      inputControllerRef.current.setWaypoints(chain, {
        brisk: isDoubleClick,
        pendingTargetId: null,
      });
      waypointsRef.current = chain;
      setWaypoints(chain);
      setHasMovedOnStage(true);
    },
    [openingActive, photoModeOpen, closeUpHotspot, overlay, onDismissLocationSlate, scene]
  );

  const handleStageBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, [data-stage-ui="true"]')) return;
    // Prevent competing legacy 2D click navigation across ALL 15 episodes when WebGL raycast is active
    if (webGlActive) return;
    if (openingActive || closeUpHotspot || overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief') return;

    const el = stageOuterRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewX = ((e.clientX - rect.left) / rect.width) * 100;
    const viewY = ((e.clientY - rect.top) / rect.height) * 100;
    const worldX = Math.max(4, Math.min(96, (viewX - camera.offsetVw) / worldScale));
    const goalDepth = screenYToDepth(scene, viewY);

    const now = performance.now();
    const isDoubleClick =
      e.detail >= 2 ||
      (now - lastGroundClickRef.current.time <= 340 && Math.abs(worldX - lastGroundClickRef.current.x) <= 8);
    lastGroundClickRef.current = { time: now, x: worldX };

    handleGroundNavClick(worldX, goalDepth, e.shiftKey || isDoubleClick);
  };

  const scrollT = Math.max(0, Math.min(1, (camera.x - 14) / 72));
  const dialogueLift = overlay === 'dialogue' && !reducedMotion ? -9 : 0;
  const activeGoal = waypoints[waypoints.length - 1] ?? null;

  const npcAwareness = useMemo(() => {
    if (!showNpc || !scene.npcAnchor) {
      return {
        emote: 'idle' as NpcEmoteState,
        idleActivity: 'stand' as const,
        lookYaw: 0,
        lookPitch: 0,
        noticingApproach: false,
        turningToSound: false,
        reactingToAnomaly: false,
        recognizedPriorEncounter: false,
      };
    }
    const charState = speakerId ? getCharacterState(state, speakerId) : undefined;
    const soundTargetX =
      attentionCue?.x ??
      (radioOpen && radioNear866 ? kinematics.x : flashlightOn ? aimWorld.x : null);
    const soundTargetY =
      attentionCue?.y ??
      (radioOpen && radioNear866 ? kinematics.screenYPct : flashlightOn ? aimWorld.y : null);
    return computeNpcAwareness({
      speakerId,
      roomId: currentRoomId,
      npcX: scene.npcAnchor.x,
      npcDepth: scene.npcAnchor.depth,
      npcFacingLeft: kinematics.x < scene.npcAnchor.x,
      playerX: kinematics.x,
      playerDepth: kinematics.depth,
      attentionTargetX: soundTargetX,
      attentionTargetY: soundTargetY,
      anomalyIntensity: activeAnomaly ? 0.85 : radioNear866 ? 0.5 : 0,
      isTalking: overlay === 'dialogue',
      dialogueFinished,
      lastDialogueOptionId,
      trust: charState?.trust ?? 50,
      rememberedEncounters: (charState?.memories?.length ?? 0) + ((state.cycleCount ?? 1) > 1 ? 1 : 0),
      disclosedCount: charState?.disclosedInfo?.length ?? 0,
      watchCheckPulse,
    });
  }, [
    showNpc,
    scene.npcAnchor,
    speakerId,
    state,
    attentionCue,
    radioOpen,
    radioNear866,
    flashlightOn,
    aimWorld.x,
    aimWorld.y,
    kinematics.x,
    kinematics.depth,
    kinematics.screenYPct,
    currentRoomId,
    activeAnomaly,
    overlay,
    dialogueFinished,
    lastDialogueOptionId,
    watchCheckPulse,
  ]);

  const playerAmbientRimHex = useMemo(() => {
    if (!isS1E1) return '#eab867';
    if (currentRoomId === 'treeline') {
      return kinematics.x >= 70 ? '#70c7c4' : '#6ea89c';
    }
    if (Math.abs(kinematics.x - 62) <= 18) return '#eab867';
    if (Math.abs(kinematics.x - 43) <= 12 && vossArrived) return '#f7dfad';
    return '#70a8b0';
  }, [isS1E1, currentRoomId, kinematics.x, vossArrived]);

  const isHybrid3D = webGlActive;

  const nearbyInteractionPoints = useMemo(() => {
    const pts: { x: number; depth: number; priority?: number }[] = [];
    for (const hs of roomHotspots) {
      if (!inspected.includes(hs.id)) {
        pts.push({ x: hs.x, depth: hs.y >= 62 ? 0.62 : 0.45, priority: 2 });
      }
    }
    if (!puzzleProg.solved && scene.puzzleAnchor) {
      pts.push({ x: scene.puzzleAnchor.x, depth: scene.puzzleAnchor.depth, priority: 2 });
    }
    for (const ex of scene.exits) {
      pts.push({ x: ex.x, depth: ex.depth, priority: 1 });
    }
    return pts;
  }, [roomHotspots, inspected, puzzleProg.solved, scene.puzzleAnchor, scene.exits]);

  const discoveryTarget = useMemo(() => {
    if (activeDiscovery && nearestTarget) {
      return { x: nearestTarget.x, depth: nearestTarget.depth };
    }
    if (closeUpHotspot) {
      return { x: closeUpHotspot.x, depth: closeUpHotspot.y >= 62 ? 0.62 : 0.45 };
    }
    return null;
  }, [activeDiscovery, nearestTarget, closeUpHotspot]);

  const interactiveWorldAnchors = (
    <>
      {/* Click-to-Walk Destination Ring (2D fallback only; 3D draws ring on wet road) */}
      {activeGoal && !isHybrid3D && (
        <div
          aria-hidden="true"
          style={{
            left: `${activeGoal.x}%`,
            top: `${computeDepthMetrics(scene, activeGoal.depth).screenYPct}%`,
          }}
          className="pointer-events-none absolute z-15 -translate-x-1/2 -translate-y-1/2"
        >
          <div className="flex h-3.5 w-9 items-center justify-center rounded-full border border-[#eab867]/80 bg-[#eab867]/15 shadow-[0_0_12px_rgba(234,184,103,0.35)]">
            <span className="h-1 w-3 rounded-full bg-[#f7dfad]/85" />
          </div>
        </div>
      )}

      {/* Walk-Plane Depth-Sorted NPC */}
      {showNpc && scene.npcAnchor && (() => {
        const isEcho =
          speakerId === 'operator' || /ECHO|INTERCOM|PLAYBACK/i.test(dialogueContext ?? '');
        const isNear = nearestTarget?.kind === 'npc';
        const distToNpc = Math.hypot(
          kinematics.x - scene.npcAnchor.x,
          (kinematics.depth - scene.npcAnchor.depth) * 12
        );
        const snippet =
          overlay === 'dialogue' || walkingConvoActive
            ? dialogueBubbleLine ?? activeDialogueText ?? null
            : !dialogueFinished && distToNpc <= 16
            ? activeDialogueText ?? null
            : null;
        const showBubble =
          Boolean(snippet) && overlay !== 'puzzle' && overlay !== 'decide' && overlay !== 'brief';

        const proj = isHybrid3D ? projectedAnchors?.npcHead : null;
        if (isHybrid3D && proj && !proj.visible) return null;
        const leftPct = proj ? proj.xPct : scene.npcAnchor.x;
        const topPct = proj ? proj.yPct : npcDepthMetrics.screenYPct;
        const speechHeader =
          overlay === 'dialogue' || walkingConvoActive
            ? dialogueBubbleSpeaker ?? speakerName
            : npcAwareness.reactingToAnomaly
            ? `${speakerName} · On Edge`
            : npcAwareness.recognizedPriorEncounter
            ? `${speakerName} · Remembers`
            : speakerName;

        return (
          <div
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              zIndex: showBubble ? 30 : npcDepthMetrics.zIndex,
              transform: isHybrid3D ? undefined : `scale(${npcDepthMetrics.scale.toFixed(3)})`,
              transformOrigin: '50% 100%',
            }}
            className="pointer-events-auto absolute"
          >
            <NPCCharacter
              speakerId={speakerId}
              speakerName={speakerName}
              year={episode.year}
              facingLeft={kinematics.x < scene.npcAnchor.x}
              isEcho={isEcho}
              finished={dialogueFinished}
              isNear={isNear}
              emote={npcAwareness.emote}
              speechSnippet={showBubble ? snippet : null}
              speechHeader={speechHeader}
              showTalkHint={overlay === 'none'}
              reducedMotion={reducedMotion}
              hideSprite={isHybrid3D}
              largeText={largeText}
              onClick={() => {
                const t = worldTargets.find((w) => w.kind === 'npc');
                if (t) triggerOrWalkToTarget(t);
              }}
            />
          </div>
        );
      })()}

      {/* Walk-Plane Depth-Sorted Era Puzzle Hardware */}
      {(() => {
        const proj = isHybrid3D ? projectedAnchors?.puzzle : null;
        if (isHybrid3D && proj && !proj.visible) return null;
        const leftPct = proj ? proj.xPct : scene.puzzleAnchor.x;
        const topPct = proj ? proj.yPct : puzzleDepthMetrics.screenYPct;
        return (
          <div
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              zIndex: nearestTarget?.kind === 'puzzle' ? 27 : puzzleDepthMetrics.zIndex,
              transform: isHybrid3D ? undefined : `scale(${puzzleDepthMetrics.scale.toFixed(3)})`,
              transformOrigin: '50% 100%',
            }}
            className="pointer-events-auto absolute"
          >
            <PuzzleDeviceNode
              year={episode.year}
              title={episode.puzzle.title}
              solved={puzzleProg.solved}
              decisionReady={decisionReady}
              chosen={Boolean(chosenChoice)}
              isNear={nearestTarget?.kind === 'puzzle'}
              alignRight={leftPct >= 72}
              hideSprite={isHybrid3D}
              onClick={() => {
                const t = worldTargets.find((w) => w.kind === 'puzzle');
                if (t) triggerOrWalkToTarget(t);
              }}
            />
          </div>
        );
      })()}

      {/* Subtle Ambient Props */}
      {ambientProps.map((prop) => {
        const proj = isHybrid3D ? projectedAnchors?.props?.[prop.id] : null;
        if (isHybrid3D && proj && !proj.visible) return null;
        const cx = proj ? proj.xPct : Math.max(8, Math.min(92, prop.x));
        const cy = proj ? proj.yPct : Math.max(24, Math.min(76, prop.y));
        const isToggled = prop.toggleKey ? Boolean(propStates[prop.toggleKey]) : false;
        const isNear = nearestTarget?.kind === 'prop' && nearestTarget.prop.id === prop.id;
        const beamLit = flashlightOn && Math.hypot(prop.x - aimWorld.x, prop.y - aimWorld.y) <= 12;
        return (
          <div key={prop.id} className="pointer-events-auto">
            <AmbientPropBeacon
              prop={prop}
              x={cx}
              y={cy}
              toggledOn={isToggled}
              isNear={isNear}
              beamLit={beamLit}
              interactGlyph={promptSpec.interact}
              onClick={() => {
                const t = worldTargets.find((w) => w.id === `prop_${prop.id}`);
                if (t) triggerOrWalkToTarget(t);
              }}
            />
          </div>
        );
      })}

      {/* Diegetic Optical Reticle Hotspots */}
      {roomHotspots.map((hs, idx) => {
        const proj = isHybrid3D ? projectedAnchors?.hotspots?.[hs.id] : null;
        if (isHybrid3D && proj && !proj.visible) return null;
        const cx = proj ? proj.xPct : Math.max(8, Math.min(91, hs.x));
        const cy = proj ? proj.yPct : Math.max(24, Math.min(76, hs.y));
        const done = inspected.includes(hs.id);
        const needsLamp = Boolean(hs.requiresFlashlight && !flashlightOn && !done);
        const isNear = nearestTarget?.kind === 'hotspot' && nearestTarget.hs.id === hs.id;
        const isSpotlit = highlightedHotspotId === hs.id;
        const beamIlluminates =
          flashlightOn && Math.hypot(hs.x - aimWorld.x, hs.y - aimWorld.y) <= 13;

        return (
          <div key={hs.id} className="pointer-events-auto">
            <HotspotMarker
              hotspot={hs}
              index={idx}
              x={cx}
              y={cy}
              done={done}
              needsLamp={needsLamp}
              isNear={isNear}
              isSpotlit={isSpotlit}
              beamIlluminates={beamIlluminates}
              pulseActive={pulseActive}
              dialogueActive={overlay === 'dialogue'}
              reducedMotion={reducedMotion}
              interactGlyph={promptSpec.interact}
              lampGlyph={promptSpec.flashlight}
              onClick={() => {
                const t = worldTargets.find((w) => w.kind === 'hotspot' && w.id === hs.id);
                if (t) triggerOrWalkToTarget(t);
              }}
            />
          </div>
        );
      })}

      {/* Depth-Sorted Playable Investigator Character */}
      {(() => {
        const proj = isHybrid3D ? projectedAnchors?.playerHead : null;
        if (isHybrid3D && proj && !proj.visible) return null;
        const leftPct = proj ? proj.xPct : kinematics.x;
        const topPct = proj ? proj.yPct : kinematics.screenYPct;
        return (
          <div
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              zIndex: playerBubbleText ? 30 : computeDepthMetrics(scene, kinematics.depth).zIndex,
            }}
            className="pointer-events-none absolute"
          >
            <PlayerCharacter
              year={episode.year}
              pose={
                presentEvidenceActive
                  ? 'present_evidence'
                  : reflectivePauseActive
                  ? 'reflective_pause'
                  : kinematics.pose
              }
              facing={kinematics.facing}
              stridePhase={kinematics.stridePhase}
              breathPhase={kinematics.breathPhase}
              screenScale={isHybrid3D ? 1 : kinematics.screenScale}
              flashlightOn={flashlightOn}
              flashlightDeg={flashlightDeg}
              ambientRimHex={playerAmbientRimHex}
              speechBubble={
                overlay !== 'puzzle' && overlay !== 'decide' && overlay !== 'brief' && !closeUpHotspot
                  ? playerBubbleText
                  : null
              }
              reducedMotion={reducedMotion}
              hideSprite={isHybrid3D}
              largeText={largeText}
            />
          </div>
        );
      })()}

      {/* Hotspot Radar Pulse Wave */}
      {pulseActive && (
        <div
          aria-hidden="true"
          style={{
            left: `${(isHybrid3D ? projectedAnchors?.playerHead?.xPct : null) ?? kinematics.x}%`,
            top: `${(isHybrid3D ? projectedAnchors?.playerHead?.yPct : null) ?? kinematics.screenYPct - 9}%`,
          }}
          className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
        >
          <div className="h-52 w-52 rounded-full border border-[#5ba4a4]/80 animate-ping" />
        </div>
      )}
    </>
  );

  return (
    <div
      ref={stageOuterRef}
      onPointerMove={handleStagePointerMove}
      onClick={handleStageBackgroundClick}
      className="relative h-[calc(100dvh-113px)] min-h-[260px] w-full overflow-hidden bg-[#04060a] select-none sm:min-h-[340px] lg:h-full lg:min-h-0"
    >
      {/* UNIFIED HYBRID LOW-POLY 3D + PAINTERLY STAGE (S1 E1 -> S3 E5) */}
      <Temporal3DViewport
        ref={viewport3DRef}
        episodeId={episode.id}
        roomId={currentRoomId}
        locationId={episode.locationId}
        year={episode.year}
        graphicsPreset={graphicsPreset}
        kinematics={kinematics}
        cameraDirector={camera}
        aimWorld={aimWorld}
        flashlightOn={flashlightOn}
        radioOpen={radioOpen}
        cameraModeActive={cameraMode}
        cassetteOpen={cassetteOpen}
        radioNear866={(radioOpen && radioNear866) || carrierResonanceActive}
        carrierResonanceActive={carrierResonanceActive}
        hasRadio={hasRadio}
        hasToken={hasToken}
        inspectedIds={inspected}
        propStates={propStates}
        cruiserVisible={vossArrived}
        showNpc={showNpc}
        speakerId={speakerId}
        npcAnchor={scene.npcAnchor ?? null}
        npcFacingLeft={kinematics.x < (scene.npcAnchor?.x ?? 52)}
        npcEmote={npcAwareness.emote}
        npcIdleActivity={npcAwareness.idleActivity}
        npcLookYaw={npcAwareness.lookYaw}
        npcLookPitch={npcAwareness.lookPitch}
        npcAnomalyFlinch={npcAwareness.reactingToAnomaly ? 1 : 0}
        dialogueOpen={overlay === 'dialogue' || walkingConvoActive}
        dialogueFinished={dialogueFinished}
        puzzleAnchor={scene.puzzleAnchor}
        puzzleSolved={puzzleProg.solved}
        exits={scene.exits}
        goalPoint={activeGoal}
        anomalyIntensity={activeAnomaly ? 0.85 : radioNear866 ? 0.55 : 0}
        activeAnomalyKind={activeAnomaly?.visualKind ?? null}
        temporalCompareEra={temporalCompareEra}
        cycleCount={cycleCount}
        tensionLevel={tensionLevel}
        dialogueBeat={dialogueTranscriptCount}
        presentEvidencePulse={presentEvidenceActive}
        evidenceReaction={presentEvidenceActive ? evidenceReactionTone : null}
        reflectivePauseActive={reflectivePauseActive}
        reducedMotion={reducedMotion}
        flashSensitivity={flashSensitivity}
        cinematicCamera={cinematicCameraOn}
        cameraStability={cameraStabilityOn}
        highVisibility={highVis}
        nearbyInteractionPoints={nearbyInteractionPoints}
        discoveryTarget={discoveryTarget}
        paused={modalBlocked || tabHidden || openingActive || photoModeOpen}
        photoMode={photoModeOpen ? photoModeState : null}
        onWebGlStatusChange={setWebGlActive}
        onProjectedAnchors={setProjectedAnchors}
        onGroundClick={handleGroundNavClick}
        onAimWorldChange={handleViewportAimChange}
      />

      {/* ALIGNED INTERACTIVE 3D->2D BUBBLE, HOTSPOT & CHARACTER OVERLAY LAYER */}
      {isHybrid3D ? (
        <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
          {interactiveWorldAnchors}
        </div>
      ) : (
        /* PANORAMIC 2.5D FALLBACK / EPISODES s1e2-s3e5 */
        <div
          className="relative h-full will-change-transform"
          style={{
            width: `${scene.worldWidthPct}%`,
            transformOrigin: `${kinematics.x.toFixed(1)}% 62%`,
            transform: `translate3d(${camera.panPct.toFixed(2)}%, ${dialogueLift}%, 0) scale(${camera.zoom.toFixed(3)})`,
            transition: reducedMotion ? 'none' : 'transform 190ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Background Layer + Era Color Treatment */}
          <div
            className="absolute inset-0"
            style={{
              filter: highVis
                ? undefined
                : activeAnomaly?.visualKind === 'era_bleed_2052'
                ? ERA_TREATMENTS[2052].cssFilter
                : eraTreatment.cssFilter,
              transition: 'filter 750ms ease',
            }}
          >
            {isS1E1 ? (
              <RiverRoadWorld
                roomId={currentRoomId}
                scrollT={scrollT}
                flashlightOn={flashlightOn}
                aimWorld={aimWorld}
                inspectedIds={inspected}
                hasRadio={hasRadio}
                hasToken={hasToken}
                cruiserVisible={vossArrived}
                vossShaken={lastDialogueOptionId === 'c'}
                radioNear866={(radioOpen && radioNear866) || carrierResonanceActive}
                carrierResonanceActive={carrierResonanceActive}
                reducedMotion={reducedMotion}
                flashSensitivity={flashSensitivity}
              />
            ) : (
              <Episode25DWorlds
                episodeId={episode.id}
                roomId={currentRoomId}
                year={episode.year}
                scrollT={scrollT}
                flashlightOn={flashlightOn}
                aimWorld={aimWorld}
                inspectedIds={inspected}
                propStates={propStates}
                radioNear866={radioOpen && radioNear866}
                reducedMotion={reducedMotion}
              />
            )}
          </div>

          {/* Dynamic Atmosphere & Weather Particles */}
          <SceneAtmosphere
            year={episode.year}
            flashlightOn={flashlightOn}
            beam={aimWorld}
            beamRefExternal={beamRef}
            profile={envProfile}
            settings={settings}
            paused={modalBlocked || tabHidden}
            activeAnomaly={activeAnomaly?.visualKind ?? null}
            silhouetteDismissed={silhouetteDismissed}
            propStates={propStates}
            onThunderStrike={onThunderStrike}
          />

          {/* Wet Ground Reflections, Reactive Streetlights, Hidden Ink & Volumetric Flashlight */}
          <EnvironmentLighting
            scene={scene}
            flashlightOn={flashlightOn}
            aimWorld={aimWorld}
            lampOrigin={lampOrigin}
            beamDeg={flashlightDeg}
            playerX={kinematics.x}
            playerScreenY={kinematics.screenYPct}
            radioSignalNear866={radioOpen && radioNear866}
            hiddenInkDecals={hiddenInkDecals}
            reducedMotion={reducedMotion}
          />

          {interactiveWorldAnchors}
        </div>
      )}

      {/* 2.5D Foreground Occlusion Layer (2D fallback only; 3D renders actual foreground trees & fog) */}
      {!isHybrid3D && (
        <ForegroundOcclusionLayer scene={scene} scrollT={scrollT} reducedMotion={reducedMotion} />
      )}

      {/* Restrained Atmospheric Vignette & Subtle Film Grain Edge */}
      <div className="pointer-events-none absolute inset-0 z-25 bg-gradient-to-t from-[#04060a]/88 via-transparent to-[#04060a]/64" />

      {/* MINIMAL CINEMATIC HUD */}
      <ExplorationHUD
        episode={episode}
        roomName={scene.title}
        eraAccent={eraAccent}
        inspectedCount={inspected.length}
        totalHotspots={totalHotspots}
        nowTask={nowTask}
        flashlightOn={flashlightOn}
        radioOpen={radioOpen}
        cassetteOpen={cassetteOpen}
        cameraOpen={cameraMode}
        availableTapesCount={availableTapesCount}
        briefOpen={overlay === 'brief'}
        directoryOpen={directoryOpen}
        pendingOutcome={pendingOutcome}
        decisionReady={decisionReady}
        chosenChoice={Boolean(chosenChoice)}
        puzzleSolved={puzzleProg.solved}
        hasDialogue={hasDialogue}
        dialogueFinished={dialogueFinished}
        canReplayOpening={isS1E1 && canReplayOpening}
        onReplayOpening={triggerOpeningReplay}
        supportedCompareEras={temporalSpec.supportedEras}
        activeCompareEra={temporalCompareEra}
        onCycleCompareEra={handleCycleCompareEra}
        onToggleFlashlight={onToggleFlashlight}
        onTriggerPulse={onTriggerPulse}
        onToggleRadio={onToggleRadio}
        onToggleCassette={onToggleCassette}
        onToggleCamera={() => setCameraMode((prev) => !prev)}
        onToggleBrief={() => setOverlay((o) => (o === 'brief' ? 'none' : 'brief'))}
        onToggleDirectory={() => setDirectoryOpen((d) => !d)}
        onOpenCaseFile={onOpenCaseFile}
        onOpenMapAt={onOpenMapAt}
        onOpenInventory={onOpenInventory}
        onOpenTerminal={onOpenTerminal}
        onOpenArcade={onOpenArcade}
        onOpenAssist={onOpenAssist}
        onOpenShareModal={onOpenShareModal}
        onOpenPhotoMode={
          isHybrid3D
            ? () => {
                setCameraMode(false);
                setPhotoModeState(DEFAULT_PHOTO_MODE_STATE);
                setPhotoModeOpen(true);
              }
            : undefined
        }
        onOpenReplayGallery={onOpenReplayGallery}
        onChangeLayoutMode={onChangeLayoutMode}
        inputMode={activeInputMode}
        keyBindings={keyBindings}
        isFullscreen={isFullscreen}
        onToggleFullscreen={handleToggleFullscreen}
        onOpenPause={() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        }}
        calmOpeningHud={true}
        npcPresent={isS1E1 ? vossArrived : true}
        speakerName={speakerName}
        onPrimaryAction={() => {
          if (pendingOutcome) onContinueNextEpisode();
          else if (decisionReady || chosenChoice) setOverlay('decide');
          else if (inspected.length >= episode.minInspectToDecide && !puzzleProg.solved) setOverlay('puzzle');
          else if (hasDialogue && !dialogueFinished && (!isS1E1 || vossArrived)) setOverlay('dialogue');
          else if (inspected.length < episode.minInspectToDecide) {
            const nextClue = worldTargets.find((t) => t.kind === 'hotspot' && !t.done);
            if (nextClue) triggerOrWalkToTarget(nextClue);
            else {
              const exitTarget = worldTargets.find((t) => t.kind === 'exit');
              if (exitTarget) triggerOrWalkToTarget(exitTarget);
              else setOverlay('puzzle');
            }
          } else setOverlay('puzzle');
        }}
      />

      {(gamepadNotice || blockedNotice) && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute left-1/2 bottom-20 z-40 max-w-[calc(100%-1.5rem)] -translate-x-1/2 border border-[#3d4d64] bg-[#080c12]/94 px-3.5 py-1.5 font-mono text-[11px] text-[#f7dfad] shadow-lg sm:bottom-5"
        >
          {gamepadNotice ?? blockedNotice}
        </div>
      )}

      {/* S1 E1 Wide Establishing Title Banner (post-intro re-entry) */}
      {openingTitleVisible && !openingActive && overlay === 'none' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-20 z-30 flex justify-center px-4"
        >
          <div className="bg-[#05080d]/72 px-5 py-2.5 text-center backdrop-blur-none">
            <p className="font-mono text-[10px] tracking-[0.28em] text-[#eab867]">
              {scene.openingCaption}
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-semibold tracking-wide text-[#f4f7fb] sm:text-3xl">
              THE DEAD FREQUENCY
            </h2>
          </div>
        </div>
      )}

      {/* S1 E1 BLACK-SCREEN CINEMATIC OPENING */}
      <OpeningCinematicCurtain
        visible={openingActive}
        audioEnabled={audioOn}
        audioCaptions={audioCaptions}
        reducedMotion={reducedMotion}
        onSkipOrComplete={handleOpeningSkipOrComplete}
      />

      {/* SCENE EXITS / DOORWAY PORTALS */}
      {overlay === 'none' && !activeDiscovery && !activePropNote && (
        <>
          {scene.exits.map((ex) => {
            const meta = getRoomPortalMeta(ex.targetRoomId);
            const isNear = nearestTarget?.kind === 'exit' && nearestTarget.exit.id === ex.id;
            return (
              <div
                key={ex.id}
                className={`absolute z-25 ${
                  deviceProfile.showTouchControls
                    ? deviceProfile.isShortLandscape
                      ? 'bottom-36'
                      : 'bottom-44'
                    : 'bottom-14 sm:bottom-13'
                } ${
                  ex.side === 'left' ? 'left-3' : 'right-3'
                }`}
              >
                <SceneExitMarker
                  exit={ex}
                  remainingClues={meta.remainingClues}
                  totalClues={meta.totalClues}
                  hasPendingContact={meta.hasPendingContact}
                  isNear={isNear}
                  interactGlyph={promptSpec.interact}
                  onClick={() => {
                    const t = worldTargets.find((w) => w.kind === 'exit' && w.id === ex.id);
                    if (t) triggerOrWalkToTarget(t);
                  }}
                />
              </div>
            );
          })}
        </>
      )}

      {/* BOTTOM CONTROLS BAR + MOBILE TOUCH PAD */}
      {overlay === 'none' && !activeDiscovery && !activePropNote && (
        <div
          data-stage-ui="true"
          className="pointer-events-none absolute bottom-3 left-3 right-3 z-25 flex flex-col items-stretch gap-2"
        >
          {milestoneSequence &&
            onOpenDreamSequence &&
            !activeAnomaly &&
            !activeEcho && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => onOpenDreamSequence(milestoneSequence)}
                  className="pointer-events-auto inline-flex items-center gap-1.5 border border-[#eab867]/60 bg-[#0b0f16]/90 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#f3dfb7] shadow-lg backdrop-blur-none hover:bg-[#eab867]/20"
                >
                  <Sparkles className="h-3 w-3 text-[#eab867]" />
                  <span>TEMPORAL DREAM READY</span>
                </button>
              </div>
            )}

          {!deviceProfile.showTouchControls ? (
            showLocationSlate &&
            !openingActive &&
            !openingTitleVisible &&
            !closeUpHotspot &&
            overlay === 'none' &&
            !activeDiscovery &&
            !activePropNote ? null : (
              <div className="flex flex-wrap items-end justify-between gap-2">
                {!hasMovedOnStage && inspected.length === 0 && !openingActive && !closeUpHotspot ? (
                  <div
                    role="status"
                    className="pointer-events-none hidden sm:flex items-center gap-2.5 border-l-2 border-[#f2cb7e] bg-[#060a11]/86 px-3.5 py-2 font-mono text-[11px] text-[#dce6f0] shadow-xl transition-opacity duration-500"
                  >
                    <span className="text-[#f2cb7e]">
                      {activeInputMode === 'gamepad'
                        ? 'L-Stick / D-Pad'
                        : isS1E1 && currentRoomId === 'bend'
                        ? 'WASD / Arrows / Click road'
                        : 'WASD / Arrows / Click floor'}
                    </span>
                    <span aria-hidden="true" className="text-[#566778]">·</span>
                    <span>
                      {isS1E1 && currentRoomId === 'bend'
                        ? 'Follow the warm headlight to Daniel’s bicycle'
                        : 'Follow the warm light to inspect glowing clues'}
                    </span>
                  </div>
                ) : (
                  <div className="pointer-events-auto hidden sm:flex items-center gap-2 bg-[#06090e]/74 px-3 py-1.5 font-mono text-[11px] text-[#9fb2c2]/90 backdrop-blur-none">
                    {activeInputMode === 'gamepad' ? (
                      <>
                        <span>L-Stick: Move</span>
                        <span aria-hidden="true">·</span>
                        <span>R-Stick: Aim</span>
                        <span aria-hidden="true">·</span>
                        <span>{promptSpec.interact}: Interact</span>
                        <span aria-hidden="true">·</span>
                        <span>{promptSpec.flashlight}: Lamp</span>
                        <span aria-hidden="true">·</span>
                        <span>{promptSpec.radio}: Radio</span>
                        <span aria-hidden="true">·</span>
                        <span>{promptSpec.pause}: Pause</span>
                      </>
                    ) : (
                      <>
                        <span>
                          Move: {formatKeyLabel(keyBindings.moveUp)}/{formatKeyLabel(keyBindings.moveLeft)}/{formatKeyLabel(keyBindings.moveDown)}/{formatKeyLabel(keyBindings.moveRight)} or Arrows
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{promptSpec.interact}: Interact</span>
                        <span aria-hidden="true">·</span>
                        <span>{promptSpec.flashlight}: Lamp</span>
                        <span aria-hidden="true">·</span>
                        <span>{promptSpec.radio}: Radio</span>
                      </>
                    )}
                  </div>
                )}
              </div>
            )
          ) : (
            <TouchControls
              canInteract={Boolean(nearestTarget)}
              interactLabel={nearestTarget?.label}
              disabled={simulationPaused}
              flashlightOn={flashlightOn}
              radioOpen={radioOpen}
              cameraActive={cameraMode}
              deadZone={settings?.gamepadDeadZone ?? 0.18}
              sensitivity={settings?.gamepadSensitivity ?? 1}
              compactLandscape={deviceProfile.isShortLandscape}
              onAnalogMove={handleTouchAnalogMove}
              onDirectionChange={handleTouchDirectionChange}
              onBriskChange={handleTouchBriskChange}
              onInteract={handleTouchInteract}
              onToggleFlashlight={onToggleFlashlight}
              onToggleRadio={handleTouchToggleRadio}
              onToggleCamera={handleTouchToggleCamera}
              onResetInputs={clearAllMovementInputs}
            />
          )}
        </div>
      )}

      {/* ACCESSIBLE SCENE CLUE & NAVIGATION DIRECTORY DRAWER */}
      {directoryOpen && (
        <aside
          data-stage-ui="true"
          aria-label="Scene clues and exits directory"
          className="absolute top-16 right-3 z-40 max-h-[65dvh] w-72 overflow-y-auto cockpit-scroll border border-[#2c3849] bg-[#090d14]/96 p-3 shadow-2xl backdrop-blur-none space-y-2.5"
        >
          <div className="flex items-center justify-between border-b border-[#1b2432] pb-2">
            <span className="font-mono text-[10px] tracking-widest text-[#eab867]">
              SCENE DIRECTORY
            </span>
            <button
              type="button"
              onClick={() => setDirectoryOpen(false)}
              aria-label="Close scene directory"
              className="text-[#939fae] hover:text-[#f0f4f8]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="space-y-1">
            {worldTargets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setDirectoryOpen(false);
                  triggerOrWalkToTarget(t);
                }}
                className="flex w-full items-center justify-between gap-2 border border-[#1d2634] bg-[#0d131c] px-2.5 py-1.5 text-left font-mono text-[11px] text-[#d8e1ec] hover:border-[#eab867]"
              >
                <span className="truncate">{t.label}</span>
                <span className="shrink-0 text-[9px] uppercase text-[#70c7c4]">
                  {t.kind === 'hotspot' && t.done ? '✓' : t.kind}
                </span>
              </button>
            ))}
          </div>
        </aside>
      )}

      {/* LOCATION INTRO SLATE */}
      <LocationIntroSlate
        year={envProfile.era}
        locationLabel={episode.locationLabel}
        roomName={episode.rooms.length > 1 ? scene.title : undefined}
        atmosphereSubtitle={envProfile.atmosphereSubtitle}
        continuityNote={envProfile.continuityNote}
        visible={
          showLocationSlate &&
          !openingActive &&
          !openingTitleVisible &&
          !closeUpHotspot &&
          overlay === 'none' &&
          !activeDiscovery &&
          !activePropNote
        }
      />

      {/* PSYCHOLOGICAL PERCEPTION OVERLAY */}
      {!activeDiscovery && !activePropNote && overlay === 'none' && (
        <PerceptionOverlay
          settings={settings}
          activeAnomaly={activeAnomaly}
          activeEcho={activeEcho}
          activeSilenceCaption={activeSilenceCaption}
          memoryShift={memoryShift}
          previewOnly={previewEventMode}
          suspendThreeD={modalBlocked}
          actionsTaken={psychActionsTaken}
          onAction={(anom, act) => {
            if (act === 'ask_char') setOverlay('dialogue');
            onAnomalyAction(anom, act);
          }}
          onDismissAnomaly={onDismissAnomaly}
          onDismissEcho={onDismissEcho}
          onDismissMemoryShift={() => onDismissMemoryShift?.()}
        />
      )}

      {/* FLOATING AMBIENT PROP NOTE */}
      {activePropNote && !activeDiscovery && overlay === 'none' && (
        <div
          data-stage-ui="true"
          role="region"
          aria-label={activePropNote.prop.title}
          className="absolute right-3 bottom-3 left-3 z-30 max-w-lg border border-[#3a4f52] bg-[#070c11]/95 px-4 py-3 shadow-2xl backdrop-blur-none sm:left-4 sm:right-auto"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] tracking-[0.18em] text-[#70c7c4]">
                {activePropNote.prop.category} · OBJECT
              </span>
              <strong className="block text-sm font-semibold text-[#f1f5f9]">
                {activePropNote.prop.title}
              </strong>
            </div>
            <button
              type="button"
              aria-label="Close object note"
              onClick={onClosePropNote}
              className="p-0.5 text-[#939fae] hover:text-[#f1f5f9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#cbd5e1]">
            {activePropNote.toggledOn || !activePropNote.prop.alternateNote
              ? activePropNote.prop.note
              : activePropNote.prop.alternateNote}
          </p>
        </div>
      )}

      {/* NON-BLOCKING EVIDENCE TOAST (suppressed during close-up modal or carrier lock prompt) */}
      {stageToast && overlay === 'none' && !closeUpHotspot && !carrierSolvedPrompt && (
        <div
          className={`pointer-events-none absolute left-3 z-35 max-w-[min(22rem,calc(100%-1.5rem))] ${
            temporalCompareEra !== null ? 'top-[8.25rem] sm:top-[6.75rem]' : 'top-16'
          }`}
        >
          <EvidenceToast toast={stageToast} onDismiss={() => setStageToast(null)} />
        </div>
      )}

      {/* NON-CANONICAL TEMPORAL ECHO LENS COMPARISON BAR (v1.39.0) */}
      {temporalCompareEra !== null && overlay === 'none' && !openingActive && (
        <div
          data-stage-ui="true"
          role="region"
          aria-label="Temporal Echo Lens Field Observation"
          className="absolute top-16 right-3 left-3 z-32 mx-auto max-w-xl border border-[#4a8584]/70 bg-[#070d14]/92 px-3.5 py-2.5 shadow-2xl"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-[#8be3df]">
              <History className="h-3.5 w-3.5 shrink-0" />
              <span>
                ECHO LENS · {temporalCompareEra} · OPTIONAL FIELD OBSERVATION · NON-CANONICAL
              </span>
            </div>
            <button
              type="button"
              onClick={() => setTemporalCompareEra(null)}
              className="border border-[#2c444b] bg-[#0d1920] px-2 py-0.5 font-mono text-[10px] text-[#cde8e6] hover:border-[#8be3df]"
            >
              Return to {episode.year}
            </button>
          </div>
          <p className={`mt-1 text-[#d4dfe9] ${largeText ? 'text-sm leading-relaxed' : 'text-xs leading-relaxed'}`}>
            {temporalSpec.structuralNotesByEra[temporalCompareEra] ??
              ERA_VISUAL_CONDITIONS[temporalCompareEra].fieldComparisonNote}
          </p>
        </div>
      )}

      {/* DIRECTOR'S LENS PHOTO MODE (v1.44.0) */}
      {photoModeOpen && (
        <PhotoModeOverlay
          episodeCode={episode.code}
          episodeTitle={episode.title}
          locationLabel={episode.locationLabel}
          roomName={scene.title}
          year={episode.year}
          photoState={photoModeState}
          onChange={setPhotoModeState}
          onClose={() => setPhotoModeOpen(false)}
          onCaptureToStudio={() => {
            const grade =
              SHARE_COLOR_GRADES.find((g) => g.id === photoModeState.colorGrade) ??
              SHARE_COLOR_GRADES[0];
            const dataUrl = viewport3DRef.current?.capturePhotoFrame({
              maxWidth: 1920,
              cssFilter: grade.cssFilter,
              tintRgba: grade.tintRgba,
              cropRatio: getPhotoCropRatio(photoModeState.crop),
            });
            soundEngine.playCameraShutter();
            setPhotoModeOpen(false);
            if (dataUrl && onOpenPhotoStudio) {
              onOpenPhotoStudio({
                dataUrl,
                label: `${episode.code} · ${scene.title}`,
                roomName: scene.title,
                colorGrade: photoModeState.colorGrade,
              });
            } else {
              onOpenShareModal();
            }
          }}
        />
      )}

      {/* 1986 SLR FIELD PHOTOGRAPHY VIEWFINDER (v1.42.0) */}
      {!photoModeOpen && cameraMode && overlay === 'none' && !openingActive && !closeUpHotspot && (
        <div
          data-stage-ui="true"
          role="region"
          aria-label="1986 SLR Field Camera Viewfinder"
          className="pointer-events-none absolute inset-0 z-32 flex flex-col justify-between p-3 sm:p-5"
        >
          {/* Optical 35mm Reticle Framing */}
          <div className="pointer-events-none relative mx-auto mt-12 h-24 w-full max-w-2xl border border-[#eab867]/35">
            <div className="absolute top-0 left-0 h-4 w-4 border-t-2 border-l-2 border-[#eab867]" />
            <div className="absolute top-0 right-0 h-4 w-4 border-t-2 border-r-2 border-[#eab867]" />
            <div className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2 border-[#eab867]" />
            <div className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2 border-[#eab867]" />
            <div className="absolute top-1/2 left-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#eab867]/60" />
            <span className="absolute top-1.5 left-2 bg-[#06090e]/85 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.16em] text-[#f3d18d]">
              SLR 35MM · {episode.year} · ASA 400
              {temporalCompareEra && temporalCompareEra !== episode.year
                ? ` · ECHO ${temporalCompareEra}`
                : ''}
            </span>
            <span className="absolute top-1.5 right-2 bg-[#06090e]/85 px-1.5 py-0.5 font-mono text-[9px] text-[#8fd8d4]">
              {(state.signalOs?.fieldPhotos?.length ?? 0)} FRAME(S) SAVED
            </span>
          </div>

          {shutterFlashActive && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-white/30 transition-opacity duration-150"
            />
          )}

          {/* Viewfinder Capture Controls */}
          <div className="pointer-events-auto mx-auto mb-12 w-full max-w-2xl border border-[#3a4859] bg-[#080d14]/96 p-3 shadow-2xl space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-[#eab867]">
                <Camera className="h-3.5 w-3.5" />
                <span>FIELD CAMERA · {scene.title.toUpperCase()}</span>
              </div>
              <button
                type="button"
                onClick={() => setCameraMode(false)}
                className="inline-flex items-center gap-1 border border-[#2b3748] bg-[#101722] px-2 py-0.5 font-mono text-[10px] text-[#cbd5e1] hover:border-[#eab867]"
              >
                <X className="h-3 w-3" />
                Lower Camera [Esc]
              </button>
            </div>

            <p className="font-mono text-[10px] text-[#8fa0b3]">
              {CANONICAL_PHOTO_RULE_NOTICE}
            </p>

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
              <label className="block">
                <span className="mb-1 block font-mono text-[9px] tracking-wider text-[#8fa0b3]">
                  FRAMED SUBJECT
                </span>
                <select
                  value={selectedPhotoTargetId}
                  onChange={(e) => setSelectedPhotoTargetId(e.target.value)}
                  className="w-full border border-[#2b3849] bg-[#0b1119] px-2 py-1.5 font-mono text-[11px] text-[#e2e8f0] focus:border-[#eab867] focus:outline-none"
                >
                  {designatedPhotoTargets.map((tgt) => (
                    <option key={tgt.id} value={tgt.id}>
                      {tgt.kind === 'temporal_anomaly' ? '[ANOMALY] ' : '[EVIDENCE] '}
                      {tgt.title}
                    </option>
                  ))}
                  <option value="scene_general">
                    [SNAPSHOT] General Scene Frame · {scene.title}
                  </option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block font-mono text-[9px] tracking-wider text-[#8fa0b3]">
                  INVESTIGATOR MARGIN NOTE (OPTIONAL)
                </span>
                <input
                  type="text"
                  maxLength={140}
                  value={photoNoteDraft}
                  onChange={(e) => setPhotoNoteDraft(e.target.value)}
                  placeholder="Chalk angle, lamp reflection, time mark..."
                  className="w-full border border-[#2b3849] bg-[#0b1119] px-2 py-1.5 text-[11px] text-[#e2e8f0] placeholder:text-[#5b6a7c] focus:border-[#eab867] focus:outline-none"
                />
              </label>

              <div className="flex items-end">
                <button
                  type="button"
                  onClick={triggerShutterCapture}
                  className="inline-flex min-h-[34px] w-full items-center justify-center gap-1.5 border border-[#eab867] bg-[#d99b43] px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#07090d] hover:bg-[#f0c77c] sm:w-auto"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Expose Frame
                </button>
              </div>
            </div>

            {lastPhotoFeedback && (
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#325154] bg-[#09161a] px-2.5 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-[10px] font-semibold text-[#9be0b5]">
                    {lastPhotoFeedback.notice}
                  </p>
                  <p className="truncate text-[11px] text-[#d4dde8]">
                    {lastPhotoFeedback.entry.subjectTitle} · {lastPhotoFeedback.entry.caption}
                  </p>
                </div>
                {onOpenPhotoLab && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setCameraMode(false);
                      onOpenPhotoLab();
                    }}
                    className="shrink-0 border border-[#5ba4a4] bg-[#0d2428] px-2.5 py-1 font-mono text-[10px] text-[#a5efe8] hover:bg-[#14353b]"
                  >
                    Inspect in Photo Lab →
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* NON-CANONICAL OPTIONAL INVESTIGATOR FIELD REFLECTION (v1.40.0) */}
      {activeFieldReflection &&
        overlay === 'none' &&
        !openingActive &&
        !closeUpHotspot &&
        !activeDiscovery &&
        !activePropNote &&
        !carrierSolvedPrompt &&
        !stageToast && (
          <div
            data-stage-ui="true"
            role="status"
            className="absolute right-3 bottom-16 left-3 z-30 max-w-md border border-[#3a4a5e]/80 bg-[#070b11]/92 px-3.5 py-2.5 shadow-xl sm:right-auto sm:left-4"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9px] tracking-[0.16em] text-[#eab867]">
                {activeFieldReflection.label}
              </span>
              <button
                type="button"
                aria-label="Dismiss field reflection"
                onClick={() => setActiveFieldReflection(null)}
                className="p-0.5 text-[#8ea0b2] hover:text-[#f1f5f9]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className={`mt-1 text-[#d6e0eb] ${largeText ? 'text-sm leading-relaxed' : 'text-xs leading-relaxed'}`}>
              {activeFieldReflection.text}
            </p>
          </div>
        )}

      {/* NON-MODAL WALK & TALK BAR (v1.40.0) */}
      {walkingConvoActive && overlay === 'none' && hasDialogue && !openingActive && (
        <div
          data-stage-ui="true"
          className="absolute bottom-14 left-3 z-32 flex flex-wrap items-center gap-2 border border-[#4a3a22] bg-[#0a0f16]/94 px-3 py-1.5 shadow-lg sm:bottom-13"
        >
          <MessageSquare className="h-3.5 w-3.5 text-[#eab867]" />
          <span className="font-mono text-[10px] tracking-[0.1em] text-[#e8d5b2]">
            Walk &amp; Talk with {speakerName} · Move freely
          </span>
          <button
            type="button"
            onClick={() => setOverlay('dialogue')}
            className="border border-[#eab867]/60 bg-[#1a150c] px-2 py-0.5 font-mono text-[10px] text-[#f3dfb7] hover:bg-[#eab867]/20"
          >
            Re-open Choices [E]
          </button>
          <button
            type="button"
            aria-label="End Walk & Talk"
            onClick={() => setWalkingConvoActive(false)}
            className="p-0.5 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* POST-86.6 FM CARRIER LOCK CASSETTE PROMPT */}
      {isS1E1 && carrierSolvedPrompt && overlay === 'none' && !closeUpHotspot && !activeDiscovery && (
        <div className="pointer-events-none absolute inset-x-3 bottom-16 z-35 mx-auto max-w-lg">
          <CarrierSolvedPrompt
            visible={carrierSolvedPrompt}
            onPlayTape={() => {
              setCarrierSolvedPrompt(false);
              onToggleCassette(true);
            }}
            onOpenDecision={() => {
              setCarrierSolvedPrompt(false);
              setOverlay('decide');
            }}
            onDismiss={() => setCarrierSolvedPrompt(false)}
          />
        </div>
      )}

      {/* MACRO CLOSE-UP INSPECTION VIGNETTE */}
      <HotspotInspectionCloseUp
        hotspot={closeUpHotspot}
        year={episode.year}
        onClose={() => {
          setCloseUpHotspot(null);
          onCloseDiscovery();
        }}
        onOpenRadio={() => onToggleRadio(true)}
        onOpenCassette={() => onToggleCassette(true)}
        extraFooter={renderDiscoveryActions?.()}
      />

      {/* FLOATING HOTSPOT DISCOVERY RIBBON (for non-closeup or follow-up reactions) */}
      {activeDiscovery && !closeUpHotspot && overlay === 'none' && (
        <div
          data-stage-ui="true"
          className="absolute inset-x-3 bottom-3 z-35 mx-auto max-w-2xl space-y-2 sm:inset-x-6"
        >
          {renderDiscoveryCard()}
          {renderFieldToolReactions()}
        </div>
      )}

      {/* DELIBERATE LOWER-THIRD DIALOGUE RIBBON (keeps 3D characters & expressions framed above) */}
      {overlay === 'dialogue' && hasDialogue && (
        <div
          data-stage-ui="true"
          className="absolute inset-x-2 bottom-2 z-40 mx-auto max-h-[48dvh] max-w-4xl overflow-y-auto cockpit-scroll border border-[#2c3849] border-t-2 border-t-[#f2cb7e]/75 bg-[#060a11]/92 p-2.5 shadow-[0_-18px_48px_rgba(0,0,0,0.82)] backdrop-blur-none sm:inset-x-4 sm:bottom-3 sm:max-h-[42dvh] sm:px-5 sm:py-3"
        >
          <div className="mb-2 flex items-center justify-between gap-2 border-b border-[#1c2836] pb-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {speakerId && <CharacterPortrait personId={speakerId} size="sm" year={episode.year} />}
              <div className="min-w-0">
                <span className="block truncate font-mono text-[10px] tracking-[0.18em] text-[#f2cb7e]/90">
                  {dialogueContext ?? 'IN-WORLD CONVERSATION'}
                </span>
                <div className="flex flex-wrap items-baseline gap-1.5">
                  <strong className="truncate font-display text-lg font-semibold leading-tight tracking-wide text-[#f4f7fb]">
                    {speakerName}
                  </strong>
                  {speakerRole && (
                    <span className="hidden truncate font-mono text-[10px] text-[#9fb2c2] sm:inline">
                      · {speakerRole}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setWalkingConvoActive(true);
                  setOverlay('none');
                }}
                title="Continue in Field · Walk & Talk"
                className="inline-flex items-center gap-1 border border-[#4b3c25] bg-[#16120b] px-2.5 py-1 font-mono text-[10px] text-[#f2cb7e] transition-colors hover:border-[#f2cb7e]"
              >
                <MessageSquare className="h-3 w-3" />
                <span className="hidden sm:inline">Walk &amp; Talk</span>
                <span className="sm:hidden">Field</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setWalkingConvoActive(false);
                  setOverlay('none');
                }}
                className="inline-flex items-center gap-1 border border-[#2c3849] bg-[#0e1520] px-2 py-1 font-mono text-[10px] text-[#cbd5e1] transition-colors hover:border-[#f2cb7e]"
              >
                <X className="h-3 w-3" />
                <span className="hidden sm:inline">Back</span>
              </button>
            </div>
          </div>
          {renderDialogueContent()}
        </div>
      )}

      {/* CENTERED OVERLAY: PUZZLE WORKBENCH / DECISION / EPISODE BRIEF */}
      {(overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief') && (
        <div
          data-stage-ui="true"
          className="absolute inset-0 z-45 flex items-center justify-center bg-[#04060a]/78 p-2.5 backdrop-blur-none sm:p-6"
        >
          <div className="relative flex max-h-full w-full max-w-3xl flex-col overflow-hidden border border-[#2c3849] bg-[#0a0f17] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#1d2634] bg-[#070b11] px-4 py-2.5">
              <div className="flex items-center gap-2 font-mono text-[11px] tracking-wider text-[#eab867]">
                {overlay === 'puzzle' ? (
                  <>
                    <Puzzle className="h-3.5 w-3.5 text-[#5ba4a4]" />
                    <span>WORKBENCH · {episode.puzzle.title}</span>
                  </>
                ) : overlay === 'decide' ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-[#eab867]" />
                    <span>DECISION · {episode.code}</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="h-3.5 w-3.5 text-[#eab867]" />
                    <span>SCENE BRIEF · {episode.title}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                {overlay === 'puzzle' && !decisionReady && (
                  <span className="hidden font-mono text-[10px] text-[#788696] sm:inline">
                    <Lock className="mr-1 inline h-3 w-3" />
                    {inspected.length}/{episode.minInspectToDecide} clues logged
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setOverlay('none')}
                  className="inline-flex items-center gap-1 border border-[#2c3849] bg-[#101620] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#eab867]"
                >
                  <X className="h-3.5 w-3.5" />
                  Return to Scene
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll p-4 sm:p-6">
              {overlay === 'puzzle' && renderPuzzleContent()}
              {overlay === 'decide' && (pendingOutcome && chosenChoice ? renderOutcomeCard() : renderDecisionContent())}
              {overlay === 'brief' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#1b2432] pb-2 font-mono text-[10px] text-[#8fa0b3]">
                    <span>
                      {episode.locationLabel.toUpperCase()} · {episode.timeLabel} · {episode.frequencyCode}
                    </span>
                    {onOpenMapAt && (
                      <button
                        type="button"
                        onClick={() => {
                          setOverlay('none');
                          onOpenMapAt(episode.locationId, episode.year);
                        }}
                        className="inline-flex items-center gap-1 text-[#5ba4a4] hover:text-[#9ee0d8]"
                      >
                        <Compass className="h-3 w-3" />
                        Open Map
                      </button>
                    )}
                  </div>
                  {renderNarrativeBlocks()}
                  <div className="border-t border-[#1b2432] pt-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10px] tracking-[0.14em] text-[#eab867]">
                        {FIELD_REFLECTION_CANON_NOTICE}
                      </span>
                      <span className="font-mono text-[10px] text-[#788696]">
                        {savedFieldJournalNote.length}/420
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#9fb0c2]">
                      {JOURNAL_REFLECTION_PROMPTS[episode.id] ??
                        'Record an optional spatial observation from this scene.'}
                    </p>
                    {onSaveFieldJournalNote && (
                      <textarea
                        value={savedFieldJournalNote}
                        maxLength={420}
                        rows={3}
                        onChange={(e) => onSaveFieldJournalNote(episode.id, e.target.value)}
                        placeholder="Optional margin note (non-canonical field observation)..."
                        className="mt-2 w-full border border-[#263244] bg-[#070b11] px-2.5 py-2 text-xs text-[#e2e8f0] placeholder:text-[#5c6c7e] focus:border-[#eab867] focus:outline-none"
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
