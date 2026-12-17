import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AccessibilitySettings,
  AnomalyInvestigationAction,
  DiscoveryEntry,
  EpisodeChoice,
  EpisodeDef,
  GameState,
  Hotspot,
  LayoutMode,
  PuzzleProgress,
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
import { PlayerCharacter } from './PlayerCharacter';
import { NPCCharacter, PuzzleDeviceNode } from './NPCCharacter';
import { EnvironmentLighting, ForegroundOcclusionLayer } from './EnvironmentLayers';
import { AmbientPropBeacon, HotspotMarker, SceneExitMarker } from './InteractionPrompt';
import { ExplorationHUD } from './ExplorationHUD';
import { TouchControls } from './TouchControls';
import { RiverRoadWorld } from './RiverRoadWorld';
import { RiverRoad3DViewport, type ProjectedStageAnchors } from './RiverRoad3DViewport';
import {
  CarrierSolvedPrompt,
  EvidenceToast,
  HotspotInspectionCloseUp,
  OpeningCinematicCurtain,
} from './S1E1CinematicOverlays';
import { BookOpen, Compass, Lock, Puzzle, Sparkles, Volume2, X } from 'lucide-react';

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
  const cinematicCameraOn = settings?.cinematicCamera ?? true;
  const audioOn = settings?.audioEnabled ?? true;
  const audioCaptions = settings?.audioCaptions ?? true;

  const isS1E1 = episode.id === 's1e1';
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
  const [watchCheckPulse, setWatchCheckPulse] = useState(false);
  const [carrierResonanceActive, setCarrierResonanceActive] = useState(false);
  const [carrierSolvedPrompt, setCarrierSolvedPrompt] = useState(false);

  const stageOuterRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<{ x: number; y: number }>({ x: 46, y: 54 });
  const aimWorldRef = useRef<{ x: number; y: number }>({ x: 46, y: 54 });
  const flashlightOnRef = useRef<boolean>(flashlightOn);
  const radioOpenRef = useRef<boolean>(radioOpen);
  const kinematicsRef = useRef<CharacterKinematicsState>(kinematics);
  const cameraRef = useRef<CameraDirectorState>(camera);
  const waypointsRef = useRef<{ x: number; depth: number }[]>([]);
  const pendingTargetRef = useRef<ExplorationTarget | null>(null);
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
  const prevPuzzleSolvedRef = useRef<boolean>(puzzleProg.solved);
  const cruiserSoundPlayedRef = useRef<boolean>(vossArrived);
  const discoveryPulseRef = useRef<boolean>(false);
  const savedPositionRef = useRef<ExplorationSavedPosition | null | undefined>(savedPosition);
  const pendingReplayRef = useRef<boolean>(false);
  const lastHandledReplaySeqRef = useRef<number>(0);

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
    if (!isS1E1) {
      setWebGlActive(false);
      setProjectedAnchors(null);
    }
  }, [isS1E1]);

  useEffect(() => {
    return () => {
      if (idleSaveTimerRef.current !== null) window.clearTimeout(idleSaveTimerRef.current);
      if (playerBubbleTimerRef.current !== null) window.clearTimeout(playerBubbleTimerRef.current);
      if (stageToastTimerRef.current !== null) window.clearTimeout(stageToastTimerRef.current);
      if (carrierTimerRef.current !== null) window.clearTimeout(carrierTimerRef.current);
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
    waypointsRef.current = [];
    setWaypoints([]);
    pendingTargetRef.current = null;
    inputRef.current = {
      left: false,
      right: false,
      up: false,
      down: false,
      brisk: false,
      targetX: null,
      targetDepth: null,
      waypoints: [],
    };
    setOverlay('none');
    setDirectoryOpen(false);
    setCloseUpHotspot(null);
    setPlayerBubbleText(null);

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
      (replayNow || !state.exploration?.openingSeenByEpisode?.s1e1);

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
  }, [episode.id, currentRoomId, scene, state.exploration?.openingSeenByEpisode?.s1e1]);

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
    waypointsRef.current = [];
    setWaypoints([]);
    pendingTargetRef.current = null;
    setOpeningActive(true);
  }, [
    isS1E1,
    currentRoomId,
    scene,
    onChangeRoom,
    onDismissLocationSlate,
    onCloseDiscovery,
    onClosePropNote,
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

  // S1 E1 Inspector Voss cruiser arrival trigger on Bend
  useEffect(() => {
    if (!isS1E1 || currentRoomId !== 'bend' || vossArrived) return;
    if (dialogueFinished || inspected.length >= 1 || kinematics.x >= 40) {
      setVossArrived(true);
      if (!cruiserSoundPlayedRef.current && audioOn && !openingActive) {
        cruiserSoundPlayedRef.current = true;
        soundEngine.playCruiserApproach(
          audioCaptions ? 'Wet gravel crunches as a county patrol cruiser glides out of the fog' : undefined
        );
      }
    }
  }, [isS1E1, currentRoomId, vossArrived, dialogueFinished, inspected.length, kinematics.x, audioOn, audioCaptions, openingActive]);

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
        waypointsRef.current = [];
        setWaypoints([]);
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
      waypointsRef.current = chain;
      setWaypoints(chain);
      pendingTargetRef.current = target;
    },
    [scene, executeWorldTarget]
  );

  // Physics & Camera Director loop (pauses cleanly when modalBlocked, tabHidden, opening, close-up, or modal overlay active)
  const simulationPaused =
    modalBlocked ||
    tabHidden ||
    openingActive ||
    Boolean(closeUpHotspot) ||
    overlay === 'puzzle' ||
    overlay === 'decide' ||
    overlay === 'brief';

  useEffect(() => {
    if (simulationPaused) {
      inputRef.current = {
        left: false,
        right: false,
        up: false,
        down: false,
        brisk: false,
        targetX: null,
        targetDepth: null,
        waypoints: [],
      };
      return;
    }

    let rafId = 0;
    let last = performance.now();
    let frameCount = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      frameCount += 1;

      const inp = inputRef.current;
      const manual = inp.left || inp.right || inp.up || inp.down;
      if (manual && waypointsRef.current.length > 0) {
        waypointsRef.current = [];
        setWaypoints([]);
        pendingTargetRef.current = null;
      }

      const activeWp = waypointsRef.current[0] ?? null;
      const effectiveInput: CharacterInputState = {
        ...inp,
        targetX: activeWp ? activeWp.x : null,
        targetDepth: activeWp ? activeWp.depth : null,
      };

      const prevMoving = kinematicsRef.current.isMoving;
      const { state: nextK, reachedWaypoint, stepPulse } = stepCharacterKinematics(
        kinematicsRef.current,
        effectiveInput,
        scene,
        dt,
        {
          flashlightOn: flashlightOnRef.current,
          radioOpen: radioOpenRef.current,
          isInspecting: false,
          inspectMode: kinematicsRef.current.inspectMode,
        }
      );

      if (reachedWaypoint && waypointsRef.current.length > 0) {
        const rest = waypointsRef.current.slice(1);
        waypointsRef.current = rest;
        setWaypoints(rest);
        if (rest.length === 0 && pendingTargetRef.current) {
          const target = pendingTargetRef.current;
          pendingTargetRef.current = null;
          executeWorldTarget(target);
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
          discoveryFocus: discoveryPulseRef.current || nextK.inspectTimer > 0.05,
          dialogueFocus: overlay === 'dialogue',
          anomalyIntensity: activeAnomaly ? 0.5 : 0,
        }
      );

      kinematicsRef.current = nextK;
      cameraRef.current = nextCam;

      // Sync React visual state cleanly without touching global save state
      if (nextK.isMoving || prevMoving || nextK.turnTimer > 0 || nextK.inspectTimer > 0 || Math.abs(nextCam.x - nextK.x) > 0.08 || frameCount % 3 === 0) {
        setKinematics(nextK);
        setCamera(nextCam);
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
    audioOn,
    activeAnomaly,
    executeWorldTarget,
    persistCurrentPosition,
    triggerRoomExit,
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
      inputRef.current.brisk = e.shiftKey;

      const stageBusyOverlay =
        openingActive || Boolean(closeUpHotspot) || overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief';

      if (openingActive && (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        soundEngine.playClick();
        setOpeningActive(false);
        onMarkOpeningSeen?.(episode.id);
        return;
      }

      if (e.key === 'Escape') {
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

      // Block stage exploration/panel hotkeys (R, J, M, V, F, movement) while modal overlays or opening are active
      if (stageBusyOverlay) {
        if (['r', 'R', 'j', 'J', 'm', 'M', 'v', 'V', 'f', 'F', 'c', 'C'].includes(e.key)) {
          e.preventDefault();
          e.stopPropagation();
          e.stopImmediatePropagation();
        }
        return;
      }

      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        inputRef.current.left = true;
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        inputRef.current.right = true;
      } else if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') {
        e.preventDefault();
        inputRef.current.up = true;
      } else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') {
        e.preventDefault();
        inputRef.current.down = true;
      } else if ((e.key === 'e' || e.key === 'E' || e.key === ' ') && overlay === 'none') {
        if (nearestTarget) {
          e.preventDefault();
          executeWorldTarget(nearestTarget);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      inputRef.current.brisk = e.shiftKey;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') inputRef.current.left = false;
      else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') inputRef.current.right = false;
      else if (e.key === 'w' || e.key === 'W' || e.key === 'ArrowUp') inputRef.current.up = false;
      else if (e.key === 's' || e.key === 'S' || e.key === 'ArrowDown') inputRef.current.down = false;
    };

    const onBlur = () => {
      inputRef.current.left = false;
      inputRef.current.right = false;
      inputRef.current.up = false;
      inputRef.current.down = false;
      inputRef.current.brisk = false;
    };

    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [modalBlocked, openingActive, closeUpHotspot, overlay, directoryOpen, nearestTarget, executeWorldTarget, onCloseDiscovery, onMarkOpeningSeen, episode.id]);

  const worldScale = scene.worldWidthPct / 100;
  const lampOrigin = useMemo(
    () => ({
      x: kinematics.x + (kinematics.facing === 'right' ? 2.1 : -2.1),
      y: kinematics.screenYPct - 9.5,
    }),
    [kinematics.x, kinematics.facing, kinematics.screenYPct]
  );

  const flashlightDeg = useMemo(() => {
    const dx = aimWorld.x - lampOrigin.x;
    const dy = aimWorld.y - lampOrigin.y;
    return (Math.atan2(dx, -dy) * 180) / Math.PI;
  }, [aimWorld, lampOrigin]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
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
      if (openingActive || closeUpHotspot || overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief') return;
      onDismissLocationSlate();
      setOpeningTitleVisible(false);
      setDirectoryOpen(false);
      pendingTargetRef.current = null;
      inputRef.current.brisk = isDoubleClick;

      const chain = findNavigationPath(
        scene,
        { x: kinematicsRef.current.x, depth: kinematicsRef.current.depth },
        { x: worldX, depth: goalDepth }
      );
      waypointsRef.current = chain;
      setWaypoints(chain);
    },
    [openingActive, closeUpHotspot, overlay, onDismissLocationSlate, scene]
  );

  const handleStageBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button, [data-stage-ui="true"]')) return;
    if (isS1E1 && webGlActive) return;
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

  const vossEmote: NpcEmoteState = useMemo(() => {
    if (!isS1E1 || speakerId !== 'voss') return 'idle';
    if (lastDialogueOptionId === 'c') return 'shaken';
    if (lastDialogueOptionId === 'b') return 'guarded';
    if (lastDialogueOptionId === 'a') return 'tense';
    return watchCheckPulse ? 'watch_check' : 'idle';
  }, [isS1E1, speakerId, lastDialogueOptionId, watchCheckPulse]);

  const playerAmbientRimHex = useMemo(() => {
    if (!isS1E1) return '#eab867';
    if (currentRoomId === 'treeline') {
      return kinematics.x >= 70 ? '#70c7c4' : '#6ea89c';
    }
    if (Math.abs(kinematics.x - 62) <= 18) return '#eab867';
    if (Math.abs(kinematics.x - 43) <= 12 && vossArrived) return '#f7dfad';
    return '#70a8b0';
  }, [isS1E1, currentRoomId, kinematics.x, vossArrived]);

  const isHybrid3D = isS1E1 && webGlActive;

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
          overlay === 'dialogue'
            ? dialogueBubbleLine ?? null
            : !dialogueFinished && distToNpc <= 16
            ? activeDialogueText ?? null
            : null;
        const showBubble =
          Boolean(snippet) && overlay !== 'puzzle' && overlay !== 'decide' && overlay !== 'brief';

        const proj = isHybrid3D ? projectedAnchors?.npcHead : null;
        const leftPct = proj ? proj.xPct : scene.npcAnchor.x;
        const topPct = proj ? proj.yPct : npcDepthMetrics.screenYPct;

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
              emote={vossEmote}
              speechSnippet={showBubble ? snippet : null}
              speechHeader={overlay === 'dialogue' ? dialogueBubbleSpeaker ?? speakerName : speakerName}
              showTalkHint={overlay === 'none'}
              reducedMotion={reducedMotion}
              hideSprite={isHybrid3D}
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
              pose={kinematics.pose}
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
      className="relative h-[calc(100dvh-113px)] min-h-[340px] w-full overflow-hidden bg-[#04060a] select-none sm:min-h-[400px] lg:h-full lg:min-h-0"
    >
      {/* HYBRID LOW-POLY 3D + PAINTERLY STAGE FOR S1 E1 */}
      {isS1E1 && (
        <RiverRoad3DViewport
          roomId={currentRoomId}
          year={episode.year}
          graphicsPreset={graphicsPreset}
          kinematics={kinematics}
          cameraDirector={camera}
          aimWorld={aimWorld}
          flashlightOn={flashlightOn}
          radioOpen={radioOpen}
          radioNear866={(radioOpen && radioNear866) || carrierResonanceActive}
          carrierResonanceActive={carrierResonanceActive}
          hasRadio={hasRadio}
          hasToken={hasToken}
          inspectedIds={inspected}
          cruiserVisible={vossArrived}
          showNpc={showNpc}
          speakerId={speakerId}
          npcAnchor={scene.npcAnchor ?? null}
          npcFacingLeft={kinematics.x < (scene.npcAnchor?.x ?? 52)}
          npcEmote={vossEmote}
          dialogueOpen={overlay === 'dialogue'}
          dialogueFinished={dialogueFinished}
          puzzleAnchor={scene.puzzleAnchor}
          puzzleSolved={puzzleProg.solved}
          exits={scene.exits}
          goalPoint={activeGoal}
          anomalyIntensity={activeAnomaly ? 0.85 : radioNear866 ? 0.55 : 0}
          reducedMotion={reducedMotion}
          flashSensitivity={flashSensitivity}
          paused={modalBlocked || tabHidden || openingActive}
          onWebGlStatusChange={setWebGlActive}
          onProjectedAnchors={setProjectedAnchors}
          onGroundClick={handleGroundNavClick}
          onAimWorldChange={(xPct, viewYPct) => {
            setAimWorld({ x: xPct, y: viewYPct });
            beamRef.current = { x: xPct, y: viewYPct };
          }}
        />
      )}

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
        onToggleFlashlight={onToggleFlashlight}
        onTriggerPulse={onTriggerPulse}
        onToggleRadio={onToggleRadio}
        onToggleCassette={onToggleCassette}
        onToggleBrief={() => setOverlay((o) => (o === 'brief' ? 'none' : 'brief'))}
        onToggleDirectory={() => setDirectoryOpen((d) => !d)}
        onOpenCaseFile={onOpenCaseFile}
        onOpenMapAt={onOpenMapAt}
        onOpenInventory={onOpenInventory}
        onOpenTerminal={onOpenTerminal}
        onOpenArcade={onOpenArcade}
        onOpenAssist={onOpenAssist}
        onOpenShareModal={onOpenShareModal}
        onChangeLayoutMode={onChangeLayoutMode}
        onPrimaryAction={() => {
          if (pendingOutcome) onContinueNextEpisode();
          else if (decisionReady || chosenChoice) setOverlay('decide');
          else if (inspected.length >= episode.minInspectToDecide && !puzzleProg.solved) setOverlay('puzzle');
          else if (hasDialogue && !dialogueFinished) setOverlay('dialogue');
          else setOverlay('puzzle');
        }}
      />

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
        onSkipOrComplete={() => {
          setOpeningActive(false);
          onMarkOpeningSeen?.(episode.id);
        }}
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
                className={`absolute bottom-14 sm:bottom-13 z-25 ${
                  ex.side === 'left' ? 'left-3' : 'right-3'
                }`}
              >
                <SceneExitMarker
                  exit={ex}
                  remainingClues={meta.remainingClues}
                  totalClues={meta.totalClues}
                  hasPendingContact={meta.hasPendingContact}
                  isNear={isNear}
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
          className="pointer-events-none absolute bottom-3 left-3 right-3 z-25 flex flex-wrap items-end justify-between gap-2"
        >
          <div className="flex flex-wrap items-center gap-2">
            <div className="pointer-events-auto hidden sm:flex items-center gap-2 bg-[#06090e]/78 px-3 py-1.5 font-mono text-[10px] text-[#9fb0c2] backdrop-blur-none">
              <span>Move: WASD / Arrows or Click · Shift: Brisk</span>
              <span aria-hidden="true">·</span>
              <span>E: Interact</span>
              <span aria-hidden="true">·</span>
              <span>F: Lamp</span>
              <span aria-hidden="true">·</span>
              <span>R: Radio</span>
            </div>

            <TouchControls
              canInteract={Boolean(nearestTarget)}
              interactLabel={nearestTarget?.label}
              onDirectionChange={(dir, active) => {
                inputRef.current[dir] = active;
              }}
              onInteract={() => {
                if (nearestTarget) executeWorldTarget(nearestTarget);
              }}
            />
          </div>

          {milestoneSequence &&
            onOpenDreamSequence &&
            !activeAnomaly &&
            !activeEcho && (
              <button
                type="button"
                onClick={() => onOpenDreamSequence(milestoneSequence)}
                className="pointer-events-auto inline-flex items-center gap-1.5 border border-[#eab867]/60 bg-[#0b0f16]/90 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#f3dfb7] shadow-lg backdrop-blur-none hover:bg-[#eab867]/20"
              >
                <Sparkles className="h-3 w-3 text-[#eab867]" />
                <span>TEMPORAL DREAM READY</span>
              </button>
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

      {/* NON-BLOCKING EVIDENCE TOAST */}
      {stageToast && overlay === 'none' && (
        <div className="pointer-events-none absolute top-16 left-3 z-35 max-w-sm">
          <EvidenceToast toast={stageToast} onDismiss={() => setStageToast(null)} />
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

      {/* FLOATING BOTTOM DIALOGUE RIBBON */}
      {overlay === 'dialogue' && hasDialogue && (
        <div
          data-stage-ui="true"
          className="absolute inset-x-2 bottom-2 z-40 mx-auto max-h-[40dvh] max-w-4xl overflow-y-auto cockpit-scroll border border-[#2c3849] bg-[#080c13]/94 p-3 shadow-[0_-12px_40px_rgba(0,0,0,0.88)] backdrop-blur-none sm:inset-x-4 sm:bottom-3 sm:max-h-[42dvh] sm:p-4"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#1b2431] pb-2">
            <div className="flex items-center gap-2.5">
              {speakerId && <CharacterPortrait personId={speakerId} size="sm" year={episode.year} />}
              <div>
                <span className="block font-mono text-[10px] tracking-widest text-[#d99b43]">
                  {dialogueContext ?? 'IN-WORLD CONVERSATION'}
                </span>
                <div className="flex flex-wrap items-baseline gap-2">
                  <strong className="text-sm text-[#f0f4f8]">{speakerName}</strong>
                  {speakerRole && (
                    <span className="hidden font-mono text-[10px] text-[#8fa0b3] sm:inline">
                      · {speakerRole}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOverlay('none')}
              className="inline-flex items-center gap-1 border border-[#2c3849] bg-[#101620] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#eab867]"
            >
              <X className="h-3.5 w-3.5" />
              Back to Scene
            </button>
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
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
