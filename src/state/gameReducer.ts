import { EPISODES } from '../data/episodes';
import {
  EVIDENCE_LINKS,
  EVIDENCE_NODES,
  PEOPLE,
  THEORIES,
} from '../data/world';
import type {
  AccessibilitySettings,
  GameCheckpoint,
  GameState,
  GraphicsPreset,
  LayoutMode,
  RouteId,
  SaveSlot,
  SecondCycleCarryoverOptions,
  TransitionIntensity,
} from '../types/game';
import type { ExplorationSavedPosition, ExplorationSavedState } from '../types/exploration';
import { DEFAULT_SECOND_CYCLE_PERKS } from '../data/secondCycleData';
import { mirrorSlotsToVault, mirrorStateToVault } from './durableStorage';
import {
  createInitialCharacterStates,
  normalizeCharacterStates,
} from '../logic/characterEngine';
import {
  createInitialSignalOsState,
  normalizeSignalOsState,
} from '../logic/signalOsEngine';
import {
  createInitialPsychologicalState,
  normalizePsychologicalState,
} from '../logic/atmosphereDirector';
import { DEFAULT_PSYCH_EFFECTS } from '../data/psychologicalData';

export const STORAGE_KEY_STATE = 'signal1986_state_v1';
export const STORAGE_KEY_SETTINGS = 'signal1986_settings_v1';
export const STORAGE_KEY_SLOTS = 'signal1986_slots_v1';

export const DEFAULT_SETTINGS: AccessibilitySettings = {
  highVisibility: false,
  reducedMotion: false,
  textSize: 'standard',
  layoutMode: 'cinematic',
  audioEnabled: false,
  audioCaptions: true,
  glitchEffects: true,
  puzzleContrast: false,
  hintDetail: 'standard',
  puzzleDifficulty: 'standard',
  dyslexiaFont: false,
  voiceBroadcasts: false,
  masterVolume: 80,
  ambienceVolume: 38,
  cinematicVolume: 65,
  signalVolume: 70,
  sfxVolume: 55,
  graphicsPreset: 'balanced',
  cinematicCamera: true,
  cameraShake: true,
  filmGrain: true,
  crtScanlines: true,
  lightningEffects: true,
  environmentalParticles: true,
  transitionIntensity: 'normal',
  letterboxing: true,
  showDetailedRelationshipStats: false,
  typewriterDialogue: true,
  psychIntensity: 'atmospheric',
  psychEffects: { ...DEFAULT_PSYCH_EFFECTS },
  broadcastLocation: true,
  hudScale: 1,
  immersiveHud: false,
  gamepadDeadZone: 0.18,
  gamepadSensitivity: 1,
};

export function getGraphicsPresetPatch(
  preset: GraphicsPreset
): Partial<AccessibilitySettings> {
  if (preset === 'performance') {
    return {
      graphicsPreset: 'performance',
      cinematicCamera: false,
      cameraShake: false,
      filmGrain: false,
      crtScanlines: false,
      lightningEffects: false,
      environmentalParticles: false,
      transitionIntensity: 'fast',
      letterboxing: false,
      glitchEffects: false,
    };
  }
  if (preset === 'cinematic') {
    return {
      graphicsPreset: 'cinematic',
      cinematicCamera: true,
      cameraShake: true,
      filmGrain: true,
      crtScanlines: true,
      lightningEffects: true,
      environmentalParticles: true,
      transitionIntensity: 'cinematic',
      letterboxing: true,
      glitchEffects: true,
    };
  }
  return {
    graphicsPreset: 'balanced',
    cinematicCamera: true,
    cameraShake: true,
    filmGrain: true,
    crtScanlines: true,
    lightningEffects: true,
    environmentalParticles: true,
    transitionIntensity: 'normal',
    letterboxing: true,
    glitchEffects: true,
  };
}

export function createInitialGameState(playerName = ''): GameState {
  const relations: Record<string, number> = {};
  PEOPLE.forEach((p) => {
    relations[p.id] = p.baseAffinity;
  });

  return {
    playerName,
    started: false,
    currentEpisodeIndex: 0,
    highestEpisodeIndex: 0,
    completedEpisodes: [],
    stats: {
      trust: 50,
      fear: 20,
      evidence: 0,
      paradox: 0,
    },
    routeScores: {
      OBSERVER: 1,
      TRUTHSEEKER: 0,
      PROTECTOR: 0,
      PARADOXIST: 0,
      ARCHITECT: 0,
    },
    inspectedHotspots: {},
    currentRoomByEpisode: {},
    dialogueDone: {},
    dialogueIndexByEpisode: {},
    dialogueTranscripts: {},
    puzzleState: {
      puz_radio: {
        encountered: true,
        solved: false,
        skipped: false,
        attempts: [],
        assistTierUsed: 0,
        discoveredClues: [],
      },
    },
    episodeDecisions: {},
    pendingOutcomeEpisodeId: null,
    discoveredEvidence: [],
    pinnedEvidence: [],
    discoveredLinks: [],
    confirmedTheories: [],
    boardLayout: {},
    inventory: ['item_flashlight'],
    unlockedTimeline: ['tl_1986_signal'],
    unlockedLocations: ['river_road', 'daniels_house', 'orbit_arcade'],
    unlockedPeople: ['daniel', 'voss', 'maren'],
    relations,
    saveSchemaVersion: 2,
    cycleCount: 1,
    cycleHistory: [],
    secondCyclePerks: { ...DEFAULT_SECOND_CYCLE_PERKS },
    characterStates: createInitialCharacterStates(),
    promises: [],
    discoveredContradictions: [],
    missedOptionalConvos: [],
    relationshipLog: [],
    signalOs: createInitialSignalOsState(),
    psychological: createInitialPsychologicalState(),
    discoveries: [],
    consequences: [],
    playedCassettes: [],
    completedMissions: [],
    missionStepIndex: {},
    arcadeUnlocked: false,
    terminalUnlocked: false,
    onboardingStep: 0,
    onboardingDismissed: false,
    unlockedSystems: [],
    unlockedAchievements: [],
    unlockedEndings: [],
    lastEndingId: null,
    terminalHistory: [
      'SIGNAL_OS v1.9 // LOCAL TEMPORAL RELAY TERMINAL',
      'Type "help" for context commands, or press a quick action above.',
    ],
    lastSavedAt: null,
    playerNotes: '',
    itemInteractionsFound: [],
    unlockedArcadeSecrets: [],
    visitedChoiceIds: [],
    tunedFrequencies: [],
    reversedTapes: [],
    activeFalseTrailId: null,
    revisedFalseTrails: [],
    resolvedConfrontations: [],
    claimedCausalEchoes: [],
    paradoxWhispersUsed: [],
    scannedMapAnomalies: [],
    inspectedItems: [],
    personTags: {},
    evidenceTags: {},
    deredactedDocs: [],
    checkpoints: {},
    arcade: {
      scores: {
        maze: 0,
        runner: 0,
        breakout: 0,
        pong: 0,
        snake: 0,
        fisher: 0,
        defender: 0,
        nullascii: 0,
        drive: 0,
      },
      lastGame: null,
      gamesPlayed: 0,
      badges: [],
      mazeMaxStage: 1,
      cabinet09Unlocked: false,
      cabinet09Symbols: [],
      cabinet09FlickerCaptured: false,
    },
    exploration: {
      playerPositionByEpisode: {},
      openingSeenByEpisode: {},
      propStatesByEpisode: {},
    },
  };
}

export function clampStat(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function computeRoute(state: GameState): { id: RouteId; hint: string } {
  const entries = Object.entries(state.routeScores) as [RouteId, number][];
  entries.sort((a, b) => b[1] - a[1]);
  const top = entries[0]?.[0] ?? 'OBSERVER';
  const hints: Record<RouteId, string> = {
    OBSERVER: 'Measured and cautious — watching patterns before touching the wire.',
    TRUTHSEEKER: 'Evidence first — chasing primary records across every seam.',
    PROTECTOR: 'People over paradox — anchoring allies and keeping Daniel in view.',
    PARADOXIST: 'Leaning into resonance — testing how far the fracture bends.',
    ARCHITECT: 'Managing causality — willing to seal or steer the loop yourself.',
  };
  return { id: top, hint: hints[top] };
}

export function computeCaseResolution(state: GameState): number {
  const total = EVIDENCE_NODES.length + EVIDENCE_LINKS.length + THEORIES.length;
  const done =
    state.discoveredEvidence.length +
    state.discoveredLinks.length +
    state.confirmedTheories.length;
  return Math.min(100, Math.round((done / total) * 100));
}

export function computeSeriesCompletion(state: GameState): number {
  return Math.min(100, Math.round((state.completedEpisodes.length / EPISODES.length) * 100));
}

export function buildNewCycleState(
  prev: GameState,
  playerName: string,
  perks?: SecondCycleCarryoverOptions
): GameState {
  const isSecond = prev.unlockedEndings.length > 0 || (prev.cycleCount ?? 1) >= 2;
  const resolvedPerks: SecondCycleCarryoverOptions = perks ??
    prev.secondCyclePerks ?? { ...DEFAULT_SECOND_CYCLE_PERKS };
  const fresh = createInitialGameState(playerName);
  fresh.started = true;
  fresh.lastSavedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  fresh.arcade = prev.arcade;
  fresh.unlockedEndings = prev.unlockedEndings;
  fresh.unlockedAchievements = prev.unlockedAchievements;
  fresh.unlockedArcadeSecrets = prev.unlockedArcadeSecrets;
  fresh.visitedChoiceIds = prev.visitedChoiceIds;
  fresh.cycleHistory = prev.cycleHistory ?? [];
  fresh.secondCyclePerks = { ...resolvedPerks };
  fresh.cycleCount = prev.unlockedEndings.length > 0 ? (prev.cycleCount ?? 1) + 1 : 1;

  if (isSecond && resolvedPerks.retainSignalOs && prev.signalOs) {
    const baseOs = createInitialSignalOsState();
    fresh.signalOs = {
      ...baseOs,
      bootSeen: prev.signalOs.bootSeen,
      unlockedClearanceCodes: [...prev.signalOs.unlockedClearanceCodes],
      recoveredFileIds: [...prev.signalOs.recoveredFileIds],
      unlockedSecrets: [...prev.signalOs.unlockedSecrets],
      settings: { ...prev.signalOs.settings },
    };
  }

  if (isSecond && resolvedPerks.retainAnomalies && prev.psychological) {
    const basePsych = createInitialPsychologicalState();
    fresh.psychological = {
      ...basePsych,
      anomalyJournal: { ...prev.psychological.anomalyJournal },
      seenMotifIds: [...prev.psychological.seenMotifIds],
      observerCluesFound: [...prev.psychological.observerCluesFound],
      observerStage: prev.psychological.observerCluesFound.length,
      debugSeed: prev.psychological.debugSeed,
      contentNoticeAcknowledged: prev.psychological.contentNoticeAcknowledged,
    };
  }

  fresh.checkpoints[0] = makeCheckpoint(fresh, 0);
  return fresh;
}

export function makeCheckpoint(state: GameState, episodeIndex: number): GameCheckpoint {
  const { checkpoints, arcade, unlockedEndings, unlockedAchievements, ...rest } = state;
  void checkpoints;
  void arcade;
  void unlockedEndings;
  void unlockedAchievements;
  return {
    episodeIndex,
    savedAt: new Date().toLocaleString(),
    snapshot: JSON.parse(JSON.stringify(rest)),
  };
}

export function normalizeGameState(candidate: Partial<GameState>, forceStarted = false): GameState {
  const name = typeof candidate.playerName === 'string' ? candidate.playerName : '';
  const base = createInitialGameState(name);
  const rawIdx = typeof candidate.currentEpisodeIndex === 'number' && Number.isFinite(candidate.currentEpisodeIndex)
    ? candidate.currentEpisodeIndex
    : 0;
  const safeIdx = Math.max(0, Math.min(EPISODES.length - 1, Math.floor(rawIdx)));
  const rawHighest = typeof candidate.highestEpisodeIndex === 'number' && Number.isFinite(candidate.highestEpisodeIndex)
    ? candidate.highestEpisodeIndex
    : safeIdx;
  const safeHighest = Math.max(safeIdx, Math.min(EPISODES.length - 1, Math.floor(rawHighest)));

  return {
    ...base,
    ...candidate,
    playerName: name,
    started: forceStarted ? true : Boolean(candidate.started),
    currentEpisodeIndex: safeIdx,
    highestEpisodeIndex: safeHighest,
    completedEpisodes: Array.isArray(candidate.completedEpisodes) ? candidate.completedEpisodes : base.completedEpisodes,
    discoveredEvidence: Array.isArray(candidate.discoveredEvidence) ? candidate.discoveredEvidence : base.discoveredEvidence,
    pinnedEvidence: Array.isArray(candidate.pinnedEvidence) ? candidate.pinnedEvidence : base.pinnedEvidence,
    discoveredLinks: Array.isArray(candidate.discoveredLinks) ? candidate.discoveredLinks : base.discoveredLinks,
    confirmedTheories: Array.isArray(candidate.confirmedTheories) ? candidate.confirmedTheories : base.confirmedTheories,
    inventory: Array.isArray(candidate.inventory) ? candidate.inventory : base.inventory,
    unlockedTimeline: Array.isArray(candidate.unlockedTimeline) ? candidate.unlockedTimeline : base.unlockedTimeline,
    unlockedLocations: Array.isArray(candidate.unlockedLocations) ? candidate.unlockedLocations : base.unlockedLocations,
    unlockedPeople: Array.isArray(candidate.unlockedPeople) ? candidate.unlockedPeople : base.unlockedPeople,
    discoveries: Array.isArray(candidate.discoveries) ? candidate.discoveries : base.discoveries,
    consequences: Array.isArray(candidate.consequences) ? candidate.consequences : base.consequences,
    playedCassettes: Array.isArray(candidate.playedCassettes) ? candidate.playedCassettes : base.playedCassettes,
    completedMissions: Array.isArray(candidate.completedMissions) ? candidate.completedMissions : base.completedMissions,
    unlockedAchievements: Array.isArray(candidate.unlockedAchievements) ? candidate.unlockedAchievements : base.unlockedAchievements,
    unlockedEndings: Array.isArray(candidate.unlockedEndings) ? candidate.unlockedEndings : base.unlockedEndings,
    terminalHistory: Array.isArray(candidate.terminalHistory) ? candidate.terminalHistory : base.terminalHistory,
    playerNotes: typeof candidate.playerNotes === 'string' ? candidate.playerNotes : '',
    itemInteractionsFound: Array.isArray(candidate.itemInteractionsFound) ? candidate.itemInteractionsFound : [],
    unlockedArcadeSecrets: Array.isArray(candidate.unlockedArcadeSecrets) ? candidate.unlockedArcadeSecrets : [],
    visitedChoiceIds: Array.isArray(candidate.visitedChoiceIds)
      ? candidate.visitedChoiceIds
      : Object.values(candidate.episodeDecisions ?? {}).filter((v): v is string => typeof v === 'string'),
    tunedFrequencies: Array.isArray(candidate.tunedFrequencies) ? candidate.tunedFrequencies : [],
    reversedTapes: Array.isArray(candidate.reversedTapes) ? candidate.reversedTapes : [],
    activeFalseTrailId: typeof candidate.activeFalseTrailId === 'string' ? candidate.activeFalseTrailId : null,
    revisedFalseTrails: Array.isArray(candidate.revisedFalseTrails) ? candidate.revisedFalseTrails : [],
    resolvedConfrontations: Array.isArray(candidate.resolvedConfrontations) ? candidate.resolvedConfrontations : [],
    claimedCausalEchoes: Array.isArray(candidate.claimedCausalEchoes) ? candidate.claimedCausalEchoes : [],
    paradoxWhispersUsed: Array.isArray(candidate.paradoxWhispersUsed) ? candidate.paradoxWhispersUsed : [],
    scannedMapAnomalies: Array.isArray(candidate.scannedMapAnomalies) ? candidate.scannedMapAnomalies : [],
    inspectedItems: Array.isArray(candidate.inspectedItems) ? candidate.inspectedItems : [],
    personTags:
      candidate.personTags && typeof candidate.personTags === 'object' && !Array.isArray(candidate.personTags)
        ? candidate.personTags
        : {},
    evidenceTags:
      candidate.evidenceTags && typeof candidate.evidenceTags === 'object' && !Array.isArray(candidate.evidenceTags)
        ? candidate.evidenceTags
        : {},
    deredactedDocs: Array.isArray(candidate.deredactedDocs) ? candidate.deredactedDocs : [],
    boardLayout: candidate.boardLayout && typeof candidate.boardLayout === 'object' ? candidate.boardLayout : {},
    stats: {
      trust: clampStat(candidate.stats?.trust ?? base.stats.trust),
      fear: clampStat(candidate.stats?.fear ?? base.stats.fear),
      evidence: clampStat(candidate.stats?.evidence ?? base.stats.evidence),
      paradox: clampStat(candidate.stats?.paradox ?? base.stats.paradox),
    },
    routeScores: { ...base.routeScores, ...(candidate.routeScores ?? {}) },
    relations: { ...base.relations, ...(candidate.relations ?? {}) },
    saveSchemaVersion: 2,
    cycleCount:
      typeof candidate.cycleCount === 'number' && Number.isFinite(candidate.cycleCount)
        ? Math.max(1, Math.floor(candidate.cycleCount))
        : 1,
    cycleHistory: Array.isArray(candidate.cycleHistory) ? candidate.cycleHistory.slice(-12) : [],
    secondCyclePerks: {
      retainSignalOs: Boolean(candidate.secondCyclePerks?.retainSignalOs),
      retainAnomalies:
        candidate.secondCyclePerks?.retainAnomalies === undefined
          ? DEFAULT_SECOND_CYCLE_PERKS.retainAnomalies
          : Boolean(candidate.secondCyclePerks.retainAnomalies),
      foresightBadges:
        candidate.secondCyclePerks?.foresightBadges === undefined
          ? DEFAULT_SECOND_CYCLE_PERKS.foresightBadges
          : Boolean(candidate.secondCyclePerks.foresightBadges),
    },
    characterStates: normalizeCharacterStates(candidate.characterStates, {
      ...base.relations,
      ...(candidate.relations ?? {}),
    }),
    promises: Array.isArray(candidate.promises) ? candidate.promises : [],
    discoveredContradictions: Array.isArray(candidate.discoveredContradictions)
      ? candidate.discoveredContradictions
      : [],
    missedOptionalConvos: Array.isArray(candidate.missedOptionalConvos)
      ? candidate.missedOptionalConvos
      : [],
    relationshipLog: Array.isArray(candidate.relationshipLog) ? candidate.relationshipLog : [],
    signalOs: normalizeSignalOsState(candidate.signalOs),
    psychological: normalizePsychologicalState(candidate.psychological),
    arcade: {
      ...base.arcade,
      ...(candidate.arcade ?? {}),
      badges: Array.isArray(candidate.arcade?.badges) ? candidate.arcade.badges : base.arcade.badges,
      scores: { ...base.arcade.scores, ...(candidate.arcade?.scores ?? {}) },
      cabinet09Unlocked: Boolean(candidate.arcade?.cabinet09Unlocked),
      cabinet09Symbols: Array.isArray(candidate.arcade?.cabinet09Symbols)
        ? candidate.arcade.cabinet09Symbols
        : [],
      cabinet09FlickerCaptured: Boolean(candidate.arcade?.cabinet09FlickerCaptured),
    },
    exploration: normalizeExplorationState(candidate.exploration),
  };
}

function normalizeExplorationState(raw: unknown): ExplorationSavedState {
  const result: ExplorationSavedState = {
    playerPositionByEpisode: {},
    openingSeenByEpisode: {},
    propStatesByEpisode: {},
    fieldJournalByEpisode: {},
  };
  if (!raw || typeof raw !== 'object') return result;
  const obj = raw as {
    playerPositionByEpisode?: Record<string, Partial<ExplorationSavedPosition>>;
    openingSeenByEpisode?: Record<string, unknown>;
    propStatesByEpisode?: Record<string, Record<string, unknown>>;
    fieldJournalByEpisode?: Record<string, unknown>;
  };

  if (obj.playerPositionByEpisode && typeof obj.playerPositionByEpisode === 'object') {
    for (const [epId, pos] of Object.entries(obj.playerPositionByEpisode)) {
      const ep = EPISODES.find((e) => e.id === epId);
      if (!ep || !pos || typeof pos !== 'object') continue;
      const validRoom =
        typeof pos.roomId === 'string' && ep.rooms.some((r) => r.id === pos.roomId)
          ? pos.roomId
          : ep.rooms[0]?.id ?? '';
      if (!validRoom) continue;
      const x =
        typeof pos.x === 'number' && Number.isFinite(pos.x)
          ? Math.max(4, Math.min(96, pos.x))
          : 22;
      const depth =
        typeof pos.depth === 'number' && Number.isFinite(pos.depth)
          ? Math.max(0, Math.min(1, pos.depth))
          : 0.45;
      const facing = pos.facing === 'left' || pos.facing === 'right' ? pos.facing : 'right';
      result.playerPositionByEpisode[epId] = { x, depth, roomId: validRoom, facing };
    }
  }

  if (obj.openingSeenByEpisode && typeof obj.openingSeenByEpisode === 'object') {
    for (const [epId, seen] of Object.entries(obj.openingSeenByEpisode)) {
      if (typeof seen === 'boolean' && seen) {
        result.openingSeenByEpisode[epId] = true;
      }
    }
  }

  if (obj.propStatesByEpisode && typeof obj.propStatesByEpisode === 'object') {
    const validEpIds = new Set(EPISODES.map((e) => e.id));
    for (const [epId, map] of Object.entries(obj.propStatesByEpisode)) {
      if (!validEpIds.has(epId) || !map || typeof map !== 'object') continue;
      const cleanMap: Record<string, boolean> = {};
      for (const [k, v] of Object.entries(map)) {
        if (typeof k === 'string' && k.length > 0 && k.length <= 48 && typeof v === 'boolean') {
          cleanMap[k] = v;
        }
      }
      if (Object.keys(cleanMap).length > 0) {
        result.propStatesByEpisode![epId] = cleanMap;
      }
    }
  }

  if (obj.fieldJournalByEpisode && typeof obj.fieldJournalByEpisode === 'object') {
    const validEpIds = new Set(EPISODES.map((e) => e.id));
    for (const [epId, note] of Object.entries(obj.fieldJournalByEpisode)) {
      if (!validEpIds.has(epId) || typeof note !== 'string') continue;
      const trimmed = note.slice(0, 420);
      if (trimmed.length > 0) {
        result.fieldJournalByEpisode![epId] = trimmed;
      }
    }
  }

  return result;
}

export function loadSavedState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STATE);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GameState>;
    return normalizeGameState(parsed);
  } catch {
    return null;
  }
}

export function persistState(state: GameState) {
  try {
    localStorage.setItem(STORAGE_KEY_STATE, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
  void mirrorStateToVault(state);
}

export function loadSettings(): AccessibilitySettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
      return prefersReduced
        ? { ...DEFAULT_SETTINGS, reducedMotion: true, cinematicCamera: false, cameraShake: false }
        : DEFAULT_SETTINGS;
    }
    const parsed = JSON.parse(raw) as Partial<AccessibilitySettings>;
    const validDiff =
      parsed.puzzleDifficulty === 'story' ||
      parsed.puzzleDifficulty === 'standard' ||
      parsed.puzzleDifficulty === 'archivist'
        ? parsed.puzzleDifficulty
        : 'standard';
    const validPreset: GraphicsPreset =
      parsed.graphicsPreset === 'performance' ||
      parsed.graphicsPreset === 'balanced' ||
      parsed.graphicsPreset === 'cinematic'
        ? parsed.graphicsPreset
        : 'balanced';
    const validTrans: TransitionIntensity =
      parsed.transitionIntensity === 'fast' ||
      parsed.transitionIntensity === 'normal' ||
      parsed.transitionIntensity === 'cinematic'
        ? parsed.transitionIntensity
        : 'normal';
    const validCinVol =
      typeof parsed.cinematicVolume === 'number' && Number.isFinite(parsed.cinematicVolume)
        ? Math.max(0, Math.min(100, Math.round(parsed.cinematicVolume)))
        : DEFAULT_SETTINGS.cinematicVolume;
    const rawLayout = (parsed as { layoutMode?: string }).layoutMode;
    const validLayout: LayoutMode =
      rawLayout === 'cockpit' || rawLayout === 'feed'
        ? rawLayout
        : 'cinematic';
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      layoutMode: validLayout,
      puzzleDifficulty: validDiff,
      graphicsPreset: validPreset,
      transitionIntensity: validTrans,
      cinematicVolume: validCinVol,
      showDetailedRelationshipStats: Boolean(parsed.showDetailedRelationshipStats ?? false),
      typewriterDialogue: parsed.typewriterDialogue === undefined ? true : Boolean(parsed.typewriterDialogue),
      hudScale:
        typeof parsed.hudScale === 'number' && Number.isFinite(parsed.hudScale)
          ? Math.max(0.85, Math.min(1.25, parsed.hudScale))
          : 1,
      immersiveHud: Boolean(parsed.immersiveHud ?? false),
      gamepadDeadZone:
        typeof parsed.gamepadDeadZone === 'number' && Number.isFinite(parsed.gamepadDeadZone)
          ? Math.max(0.08, Math.min(0.4, parsed.gamepadDeadZone))
          : 0.18,
      gamepadSensitivity:
        typeof parsed.gamepadSensitivity === 'number' && Number.isFinite(parsed.gamepadSensitivity)
          ? Math.max(0.6, Math.min(1.6, parsed.gamepadSensitivity))
          : 1,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function persistSettings(settings: AccessibilitySettings) {
  try {
    localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSaveSlots(): (SaveSlot | null)[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_SLOTS);
    if (!raw) return [null, null, null];
    const parsed = JSON.parse(raw) as (SaveSlot | null)[];
    const sanitizeSlot = (slot: SaveSlot | null | undefined): SaveSlot | null => {
      if (!slot || !slot.state || typeof slot.state !== 'object') return null;
      return { ...slot, state: normalizeGameState(slot.state, true) };
    };
    return [sanitizeSlot(parsed[0]), sanitizeSlot(parsed[1]), sanitizeSlot(parsed[2])];
  } catch {
    return [null, null, null];
  }
}

export function persistSaveSlots(slots: (SaveSlot | null)[]) {
  try {
    localStorage.setItem(STORAGE_KEY_SLOTS, JSON.stringify(slots));
  } catch {
    // ignore
  }
  void mirrorSlotsToVault(slots);
}

export function applySettingsToDocument(settings: AccessibilitySettings) {
  const root = document.documentElement;
  root.setAttribute('data-high-visibility', String(settings.highVisibility));
  root.setAttribute('data-reduced-motion', String(settings.reducedMotion));
  root.setAttribute('data-text-size', settings.textSize);
  root.setAttribute('data-glitch', String(settings.glitchEffects));
  root.setAttribute('data-puzzle-contrast', String(settings.puzzleContrast));
  root.setAttribute('data-dyslexia-font', String(settings.dyslexiaFont));
  root.setAttribute('data-graphics-preset', settings.graphicsPreset ?? 'balanced');
  root.setAttribute('data-film-grain', String(settings.filmGrain ?? true));
  root.setAttribute('data-crt-scanlines', String(settings.crtScanlines ?? true));
  root.setAttribute('data-camera-shake', String(settings.cameraShake ?? true));
  root.setAttribute('data-cinematic-camera', String(settings.cinematicCamera ?? true));
  root.setAttribute('data-letterbox', String(settings.letterboxing ?? true));
  root.setAttribute('data-immersive-hud', String(settings.immersiveHud ?? false));
  const hudScale =
    typeof settings.hudScale === 'number' && Number.isFinite(settings.hudScale)
      ? Math.max(0.85, Math.min(1.25, settings.hudScale))
      : 1;
  root.style.setProperty('--hud-scale', String(hudScale));
}

export function formatScore(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

export function formatTimeMMSS(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function exportSaveCode(state: GameState): string {
  const payload = {
    app: 'signal1986',
    version: 2,
    exportedAt: new Date().toISOString(),
    state,
  };
  return JSON.stringify(payload, null, 2);
}

function decodeBase64Utf8(b64: string): string {
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

export function parseImportedSave(raw: string): { ok: true; state: GameState } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: 'Paste a save JSON export first.' };
  try {
    const decoded = trimmed.startsWith('{') ? trimmed : decodeBase64Utf8(trimmed);
    const parsed = JSON.parse(decoded) as { app?: string; state?: Partial<GameState> } & Partial<GameState>;
    const candidate: Partial<GameState> | undefined =
      parsed && typeof parsed === 'object' && parsed.state && typeof parsed.state === 'object'
        ? parsed.state
        : parsed;
    if (!candidate || typeof candidate.currentEpisodeIndex !== 'number') {
      return { ok: false, error: 'Unrecognized save format. Please paste a valid Signal 1986 export.' };
    }
    const merged = normalizeGameState(
      {
        ...candidate,
        playerName: typeof candidate.playerName === 'string' && candidate.playerName.trim() ? candidate.playerName : 'Investigator',
      },
      true
    );
    merged.lastSavedAt = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    return { ok: true, state: merged };
  } catch {
    return { ok: false, error: 'Could not read save data. Check that the full text was copied.' };
  }
}
