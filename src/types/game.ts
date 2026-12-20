import type { ExplorationSavedState } from './exploration';

export type ScreenId =
  | 'landing'
  | 'setup'
  | 'game'
  | 'arcade'
  | 'interlude'
  | 'chapterSelect'
  | 'gallery'
  | 'ending';

export type PanelId =
  | 'storyPanel'
  | 'caseFilePanel'
  | 'mapPanel'
  | 'inventoryPanel'
  | 'timelinePanel'
  | 'relationsPanel'
  | 'journalPanel'
  | 'puzzleNotebookPanel'
  | 'sideMissionsPanel'
  | 'seasonPanel'
  | 'achievementsPanel'
  | 'endingsPanel';

export type YearKey = 1920 | 1953 | 1986 | 2019;

export type RouteId =
  | 'OBSERVER'
  | 'TRUTHSEEKER'
  | 'PROTECTOR'
  | 'PARADOXIST'
  | 'ARCHITECT';

export type PuzzleType =
  | 'radio'
  | 'code'
  | 'lock'
  | 'fuse'
  | 'locker'
  | 'arcade'
  | 'familyWall'
  | 'doorTime'
  | 'photoCompare'
  | 'nullRoom'
  | 'coil'
  | 'voice'
  | 'subject'
  | 'operator'
  | 'origin';

export type ArcadeGameId =
  | 'maze'
  | 'runner'
  | 'breakout'
  | 'pong'
  | 'snake'
  | 'fisher'
  | 'defender'
  | 'nullascii'
  | 'drive';

export type TextSize = 'compact' | 'standard' | 'large' | 'xlarge';

export type PuzzleDifficulty = 'story' | 'standard' | 'archivist';

export type LayoutMode = 'cinematic' | 'cockpit' | 'feed';

export type GraphicsPreset = 'performance' | 'balanced' | 'cinematic';

export type TransitionIntensity = 'fast' | 'normal' | 'cinematic';

export type LocationArchetype =
  | 'forest'
  | 'bunker'
  | 'residential'
  | 'powerplant'
  | 'cave'
  | 'hq'
  | 'arcade';

export type TimelineEraKey = YearKey | 2052;

export type TransitionKind =
  | 'room'
  | 'building'
  | 'forest'
  | 'document'
  | 'evidence'
  | 'dialogue'
  | 'terminal'
  | 'arcade'
  | 'temporal'
  | 'episode'
  | 'season'
  | 'revelation';

export type TemporalVariant = 'stable' | 'unstable' | 'anomaly';

export type AmbientPropCategory = 'STORYTELLING' | 'EQUIPMENT' | 'DECORATIVE';

export type AmbientPropKind =
  | 'radio'
  | 'clock'
  | 'tv'
  | 'cassette'
  | 'photo'
  | 'drawer'
  | 'lightswitch'
  | 'window'
  | 'cabinet'
  | 'panel'
  | 'newspaper'
  | 'belonging';

export type PsychologicalEventKind =
  | 'clock_impossible'
  | 'tv_ghost'
  | 'radio_cross_decade'
  | 'photo_shift'
  | 'silhouette_vanish'
  | 'era_bleed_2052'
  | 'lamp_dim'
  | 'voice_echo';

export type InvestigatorTag = 'TRUST' | 'SUSPECT' | 'LOOPED' | 'VERIFY';

export type CharacterEmotionalState =
  | 'calm'
  | 'anxious'
  | 'defensive'
  | 'grieving'
  | 'confused'
  | 'angry'
  | 'relieved'
  | 'fearful'
  | 'determined';

export type ConversationApproach =
  | 'ask'
  | 'investigate'
  | 'reassure'
  | 'confront'
  | 'challenge'
  | 'negotiate'
  | 'reveal_evidence'
  | 'withhold'
  | 'doubt'
  | 'silent'
  | 'end';

export type MemoryTag =
  | 'helped'
  | 'threatened'
  | 'lied'
  | 'accused'
  | 'protected'
  | 'revealed_evidence'
  | 'concealed_info'
  | 'kept_promise'
  | 'broke_promise'
  | 'ignored_warning'
  | 'supported_other'
  | 'discovered_secret';

export type StatementVeracity =
  | 'truth'
  | 'partial_truth'
  | 'misremembered'
  | 'misleading'
  | 'deliberate_lie'
  | 'hearsay'
  | 'temporal_drift';

export type PromiseStatus = 'active' | 'fulfilled' | 'broken';

export interface CharacterPromise {
  id: string;
  personId: string;
  madeInEpisode: string;
  madeInYear: YearKey;
  summary: string;
  status: PromiseStatus;
  resolvedInEpisode?: string;
}

export interface CharacterMemoryEntry {
  id: string;
  episodeCode: string;
  year: YearKey;
  tag: MemoryTag;
  summary: string;
  aboutPersonId?: string;
}

export interface CharacterMetricDelta {
  trust?: number;
  suspicion?: number;
  hostility?: number;
  attachment?: number;
  fear?: number;
  cooperation?: number;
  loyalty?: number;
}

export interface CharacterRelationState {
  personId: string;
  trust: number; // 0..100
  suspicion: number; // 0..100
  hostility: number; // 0..100
  attachment: number; // 0..100
  fear: number; // 0..100
  cooperation: number; // 0..100
  loyalty: number; // 0..100
  emotion: CharacterEmotionalState;
  disclosedInfo: string[];
  concealedInfo: string[];
  knownPlayerActions: string[];
  memories: CharacterMemoryEntry[];
  unresolvedConflicts: string[];
  timelineMemories: Partial<Record<YearKey, string[]>>;
  lastInteraction?: {
    episodeCode: string;
    year: YearKey;
    summary: string;
    approach: ConversationApproach;
  };
  conversationEndedEarly?: boolean;
  askedOptionalIds: string[];
  presentedEvidenceIds: string[];
  playerHypothesis: string;
}

export type RelationshipLogKind =
  | 'ally'
  | 'promise_made'
  | 'promise_kept'
  | 'promise_broken'
  | 'confrontation'
  | 'contradiction'
  | 'disclosure'
  | 'conflict'
  | 'warning'
  | 'missed_opportunity';

export interface RelationshipConsequenceEntry {
  id: string;
  episodeCode: string;
  year: YearKey;
  personId: string;
  kind: RelationshipLogKind;
  text: string;
}

export interface MissedOptionalEntry {
  id: string;
  episodeCode: string;
  personId: string;
  hint: string;
}

export interface AccessibilitySettings {
  highVisibility: boolean;
  reducedMotion: boolean;
  textSize: TextSize;
  layoutMode: LayoutMode;
  audioEnabled: boolean;
  audioCaptions: boolean;
  glitchEffects: boolean;
  puzzleContrast: boolean;
  hintDetail: 'standard' | 'guided';
  puzzleDifficulty: PuzzleDifficulty;
  dyslexiaFont: boolean;
  voiceBroadcasts: boolean;
  masterVolume: number;
  ambienceVolume: number;
  cinematicVolume: number;
  signalVolume: number;
  sfxVolume: number;
  graphicsPreset: GraphicsPreset;
  cinematicCamera: boolean;
  cameraShake: boolean;
  filmGrain: boolean;
  crtScanlines: boolean;
  lightningEffects: boolean;
  environmentalParticles: boolean;
  transitionIntensity: TransitionIntensity;
  letterboxing: boolean;
  showDetailedRelationshipStats: boolean;
  typewriterDialogue: boolean;
  psychIntensity?: PsychologicalIntensityPreset;
  psychEffects?: PsychologicalEffectToggles;
  broadcastLocation?: boolean;
  /** v1.47.3 Desktop Cinematic Edition preferences (all optional for full save compatibility). */
  hudScale?: number;
  immersiveHud?: boolean;
  gamepadDeadZone?: number;
  gamepadSensitivity?: number;
  keyBindings?: Partial<Record<'moveUp' | 'moveDown' | 'moveLeft' | 'moveRight' | 'interact' | 'flashlight' | 'radio' | 'pulse' | 'camera' | 'pause', string>>;
}

export interface StatDelta {
  trust?: number;
  fear?: number;
  evidence?: number;
  paradox?: number;
}

export interface Hotspot {
  id: string;
  label: string;
  category: 'EVIDENCE' | 'DETAIL' | 'ITEM' | 'SIGNAL' | 'ARCHIVE';
  x: number; // percentage 0-100
  y: number; // percentage 0-100
  roomId?: string;
  requiresFlashlight?: boolean;
  title: string;
  description: string;
  evidenceId?: string;
  itemId?: string;
  timelineId?: string;
  unlocksArcade?: boolean;
  unlocksTerminal?: boolean;
  statDelta?: StatDelta;
  puzzleClue?: string;
  soundCue?: string;
}

export interface SubRoom {
  id: string;
  name: string;
  shortDesc: string;
}

export interface DialogueOption {
  id: string;
  label: string;
  reply: string;
  nextIndex?: number; // undefined advances to +1, -1 ends conversation
  statDelta?: StatDelta;
  relationDelta?: { personId: string; delta: number };
  evidenceId?: string;
  consequence?: string;
  tag?: string;
  requiresStat?: { stat: 'trust' | 'fear' | 'evidence' | 'paradox'; min: number };
  requiresEvidenceId?: string;
  requiresItemId?: string;
  requiresRelation?: { personId: string; min: number };
  isPresentEvidence?: boolean;
  approach?: ConversationApproach;
  memoryTag?: MemoryTag;
  emotionShift?: CharacterEmotionalState;
}

export interface DialogueNode {
  id: string;
  speaker: string;
  initials: string;
  role: string;
  personId: string;
  context: string;
  text: string;
  echoText?: string;
  options: DialogueOption[];
}

export interface CassetteTape {
  id: string;
  title: string;
  durationSec: number;
  label: string;
  transcript: string[];
  puzzleClue?: string;
}

export interface PuzzleDef {
  id: string;
  type: PuzzleType;
  title: string;
  subtitle: string;
  summary: string;
  hints: [string, string, string]; // 1: nudge, 2: stronger rule, 3: reveal one step text
  assistedLabel: string;
  rewardEvidenceId?: string;
  rewardItemId?: string;
  rewardStat?: StatDelta;
}

export interface EpisodeChoice {
  id: string;
  title: string;
  summary: string;
  routeLean: RouteId;
  impactNote: string;
  requiresTheoryId?: string;
  outcomeTitle: string;
  outcomeText: string;
  changes: string[];
  statDelta: StatDelta;
  relationDelta?: { personId: string; delta: number };
  consequenceRecord: string;
  endingId?: string; // used on final episode S3 E5
}

export interface EpisodeDef {
  id: string; // e.g. 's1e1'
  index: number; // 0..14
  season: 1 | 2 | 3;
  episodeNum: 1 | 2 | 3 | 4 | 5;
  code: string; // 'S1 E1'
  title: string;
  year: YearKey;
  locationId: string;
  locationLabel: string;
  timeLabel: string;
  frequencyCode: string;
  artTheme: string;
  sceneText: string;
  environmentTitle: string;
  environmentText: string;
  echoTitle: string;
  echoText: string;
  originTitle?: string;
  originText?: string;
  originFacts?: string[];
  minInspectToDecide: number;
  rooms: SubRoom[];
  hotspots: Hotspot[];
  flashlightNote: string;
  cassette?: CassetteTape;
  dialogue?: DialogueNode[];
  puzzle: PuzzleDef;
  terminalHint?: string;
  terminalLogs?: Record<string, string>;
  decisionTitle: string;
  decisionContext: string;
  riskPreview?: string;
  choices: EpisodeChoice[];
  nextHookTitle: string;
  nextHookText: string;
  unlocksLocations: string[];
  unlocksTimelineIds: string[];
  unlocksPeopleIds: string[];
  unlocksMissionId?: string;
  unlocksTerminal?: boolean;
  unlocksArcade?: boolean;
}

export interface EvidenceNode {
  id: string;
  title: string;
  year: YearKey | 'ALL';
  category: 'SIGNAL' | 'OBJECT' | 'TESTIMONY' | 'RECORD' | 'ANOMALY';
  summary: string;
  detail: string;
  x: number; // % on board
  y: number; // % on board
  episodeCode: string;
}

export interface EvidenceLink {
  id: string;
  from: string;
  to: string;
  conclusion: string;
  questionSolved?: string;
  paradoxDelta?: number;
  isContradiction?: boolean;
}

export interface TheoryDef {
  id: string;
  title: string;
  statement: string;
  requiredEvidence: string[];
  requiredLinks: string[];
  implication: string;
  resolvesContradictionId?: string;
}

export interface ContradictionDef {
  id: string;
  title: string;
  factA: string;
  factB: string;
  pressureNote: string;
  triggerEvidenceId: string;
  resolvedByTheoryId: string;
  resolutionText: string;
}

export interface InventoryItem {
  id: string;
  name: string;
  category: 'tools' | 'evidence' | 'access';
  yearOrigin: YearKey;
  shortDesc: string;
  detail: string;
  relevantEpisodes: string[];
  temporalNote: string;
  iconKey: string;
}

export interface TimelineEvent {
  id: string;
  year: YearKey;
  dateLabel: string;
  title: string;
  summary: string;
  status: 'confirmed' | 'unresolved';
  peopleIds: string[];
  evidenceIds: string[];
  conflictNote?: string;
}

export interface PersonDef {
  id: string;
  name: string;
  initials: string;
  role: string;
  yearsKnown: YearKey[];
  baseAffinity: number;
  summary: string;
  secretNote: string;
  secretTheoryId?: string;
}

export interface MapLocationDef {
  id: string;
  name: string;
  x: number;
  y: number;
  connectedTo: string[];
  variants: Record<YearKey, { label: string; desc: string; anomaly?: boolean }>;
  episodeIds: string[];
}

export interface SideMissionDef {
  id: string;
  title: string;
  season: 1 | 2 | 3;
  mechanic: string;
  unlockEpisodeIndex: number;
  teaser: string;
  steps: {
    prompt: string;
    options: { label: string; correct: boolean; feedback: string }[];
  }[];
  rewardSummary: string;
  rewardEvidenceId?: string;
  rewardStat: StatDelta;
}

export type AchievementTier = 'field' | 'classified' | 'archivist' | 'anomaly';

export type AchievementEmblemKind =
  | 'trace'
  | 'carrier866'
  | 'redthread'
  | 'hypothesis'
  | 'cassette'
  | 'terminal'
  | 'quarter'
  | 'maze'
  | 'seam'
  | 'cycle'
  | 'dossier'
  | 'clean'
  | 'cipher'
  | 'witness'
  | 'ghostcab'
  | 'finalwave'
  | 'radioband'
  | 'constellation'
  | 'allthreads'
  | 'ironvault'
  | 'cab09'
  | 'sovereign';

export interface AchievementDef {
  id: string;
  code: string;
  title: string;
  description: string;
  category: 'STORY' | 'DEDUCTION' | 'PUZZLE' | 'ARCADE' | 'TIMELINE';
  tier: AchievementTier;
  points: number;
  emblem: AchievementEmblemKind;
  hint: string;
  rewardNote: string;
  secret?: boolean;
}

export interface EndingDef {
  id: string;
  code: string;
  title: string;
  tag: string;
  routeLabel: string;
  signalState: string;
  summary: string;
  epilogue: string;
  hint: string;
}

export interface DiscoveryEntry {
  id: string;
  episodeCode: string;
  category: string;
  title: string;
  text: string;
  timestamp: string;
}

export interface PuzzleProgress {
  encountered: boolean;
  solved: boolean;
  skipped: boolean;
  attempts: string[];
  assistTierUsed: number; // 0..5
  discoveredClues: string[];
  solvedDifficulty?: PuzzleDifficulty;
  bestSolvedDifficulty?: PuzzleDifficulty;
  replayActive?: boolean;
}

export interface DialogueTranscriptItem {
  speaker: string;
  text: string;
  choiceLabel: string;
  reply: string;
}

export interface ArcadeStats {
  scores: Record<ArcadeGameId, number>;
  lastGame: ArcadeGameId | null;
  gamesPlayed: number;
  badges: string[];
  mazeMaxStage: number;
  cabinet09Unlocked: boolean;
  cabinet09Symbols: ArcadeGameId[];
  cabinet09FlickerCaptured: boolean;
}

export interface GameCheckpoint {
  episodeIndex: number;
  savedAt: string;
  snapshot: Omit<GameState, 'checkpoints' | 'arcade' | 'unlockedEndings' | 'unlockedAchievements'>;
}

export type SignalOsTheme = 'auto' | '1986_classic' | '2019_archive' | '2052_recovery';
export type SignalOsResolvedTheme = '1986_classic' | '2019_archive' | '2052_recovery';
export type SignalOsClearance =
  | 'guest'
  | 'research'
  | 'investigator'
  | 'operator'
  | 'admin'
  | 'classified';

export type SignalOsAppId =
  | 'files'
  | 'archives'
  | 'messages'
  | 'terminal'
  | 'audio'
  | 'photo'
  | 'scanner'
  | 'network'
  | 'recovery'
  | 'surveillance'
  | 'personnel'
  | 'timelog'
  | 'settings';

export interface SignalOsSettings {
  theme: SignalOsTheme;
  crtIntensity: number; // 0..100
  scanlines: boolean;
  interference: boolean;
  textSize: 'sm' | 'md' | 'lg';
  highContrast: boolean;
  typewriterSpeed: 'instant' | 'fast' | 'classic';
  systemSounds: boolean;
  skipBoot: boolean;
  bootSpeed: 'fast' | 'normal';
  terminalAssist: boolean;
  notifications: 'all' | 'key' | 'silent';
}

export interface SignalOsDraft {
  id: string;
  to: string;
  subject: string;
  body: string;
  updatedAt: string;
}

export interface SignalOsSentMessage {
  id: string;
  to: string;
  subject: string;
  body: string;
  timestamp: string;
  year: YearKey;
}

export type FieldPhotoKind = 'scene' | 'evidence' | 'temporal_anomaly';

export interface FieldPhotoEntry {
  id: string;
  episodeId: string;
  episodeCode: string;
  roomId: string;
  locationId: string;
  locationLabel: string;
  year: YearKey;
  compareYear?: YearKey | null;
  kind: FieldPhotoKind;
  targetId?: string;
  subjectTitle: string;
  caption: string;
  linkedEvidenceId?: string;
  linkedAnomalyId?: string;
  annotation: string;
  timestampLabel: string;
  isCanonicalTarget: boolean;
}

export interface SignalOsState {
  bootSeen: boolean;
  unlockedClearanceCodes: string[];
  bookmarkedFiles: string[];
  recentFiles: string[];
  recentApps: SignalOsAppId[];
  deletedFiles: string[];
  readMessageIds: string[];
  archivedMessageIds: string[];
  deletedMessageIds: string[];
  repliedMessages: Record<string, string>;
  drafts: SignalOsDraft[];
  sentMessages: SignalOsSentMessage[];
  scannedNodes: string[];
  recoveredFileIds: string[];
  audioAnalyzedIds: string[];
  photoMarkersFound: string[];
  photoAnnotations: Record<string, string>;
  fieldPhotos?: FieldPhotoEntry[];
  surveillanceFlaggedIds: string[];
  scannerBookmarks: number[];
  recordedSignals: string[];
  loggedAnomalies: string[];
  cwd: string;
  commandHistory: string[];
  unlockedSecrets: string[];
  dismissedNotifications: string[];
  flaggedDocs: string[];
  settings: SignalOsSettings;
}

export interface GameState {
  playerName: string;
  started: boolean;
  currentEpisodeIndex: number;
  highestEpisodeIndex: number;
  completedEpisodes: string[];
  stats: {
    trust: number;
    fear: number;
    evidence: number;
    paradox: number;
  };
  routeScores: Record<RouteId, number>;
  inspectedHotspots: Record<string, string[]>; // episodeId -> hotspotIds
  currentRoomByEpisode: Record<string, string>;
  dialogueDone: Record<string, boolean>;
  dialogueIndexByEpisode: Record<string, number>;
  dialogueTranscripts: Record<string, DialogueTranscriptItem[]>;
  puzzleState: Record<string, PuzzleProgress>;
  episodeDecisions: Record<string, string>; // episodeId -> choiceId
  pendingOutcomeEpisodeId: string | null;
  discoveredEvidence: string[];
  pinnedEvidence: string[];
  discoveredLinks: string[];
  confirmedTheories: string[];
  boardLayout?: Record<string, { x: number; y: number }>;
  inventory: string[];
  unlockedTimeline: string[];
  unlockedLocations: string[];
  unlockedPeople: string[];
  relations: Record<string, number>;
  discoveries: DiscoveryEntry[];
  consequences: { episodeCode: string; text: string }[];
  playedCassettes: string[];
  completedMissions: string[];
  missionStepIndex: Record<string, number>;
  arcadeUnlocked: boolean;
  terminalUnlocked: boolean;
  onboardingStep: number; // 0..3, 4 = done/skipped
  onboardingDismissed: boolean;
  unlockedSystems: string[];
  unlockedAchievements: string[];
  unlockedEndings: string[];
  lastEndingId: string | null;
  terminalHistory: string[];
  lastSavedAt: string | null;
  playerNotes: string;
  itemInteractionsFound: string[];
  unlockedArcadeSecrets: string[];
  visitedChoiceIds: string[];
  tunedFrequencies: string[];
  reversedTapes: string[];
  activeFalseTrailId: string | null;
  revisedFalseTrails: string[];
  resolvedConfrontations: string[];
  claimedCausalEchoes: string[];
  paradoxWhispersUsed: string[];
  scannedMapAnomalies: string[];
  inspectedItems: string[];
  personTags: Record<string, InvestigatorTag>;
  evidenceTags: Record<string, InvestigatorTag>;
  deredactedDocs: string[];
  saveSchemaVersion?: number;
  cycleCount?: number;
  cycleHistory?: CycleArchiveEntry[];
  secondCyclePerks?: SecondCycleCarryoverOptions;
  characterStates?: Record<string, CharacterRelationState>;
  promises?: CharacterPromise[];
  discoveredContradictions?: string[];
  missedOptionalConvos?: MissedOptionalEntry[];
  relationshipLog?: RelationshipConsequenceEntry[];
  signalOs?: SignalOsState;
  psychological?: PsychologicalState;
  checkpoints: Record<number, GameCheckpoint>;
  arcade: ArcadeStats;
  exploration?: ExplorationSavedState;
}

/* ========================= PSYCHOLOGICAL IMMERSION (v1.33.0) ========================= */
export type PsychologicalTensionLevel = 0 | 1 | 2 | 3 | 4;

export type PsychologicalIntensityPreset =
  | 'minimal'
  | 'subtle'
  | 'atmospheric'
  | 'intense';

export type AnomalyClassification =
  | 'environmental'
  | 'auditory'
  | 'visual'
  | 'chronological'
  | 'electronic'
  | 'memory'
  | 'unclassified';

export type AnomalyInvestigationStatus =
  | 'observed'
  | 'unverified'
  | 'investigating'
  | 'connected'
  | 'explained';

export type AnomalyInvestigationAction =
  | 'observe'
  | 'photograph'
  | 'record'
  | 'examine'
  | 'ask_char'
  | 'signalos';

export type PerceptionEffectKind =
  | 'none'
  | 'peripheral_shadow'
  | 'focal_drift'
  | 'chromatic_edge'
  | 'desaturate'
  | 'vignette_close'
  | 'analog_shift'
  | 'depth_pull'
  | 'delayed_reflection'
  | 'temporal_overlap'
  | 'amber_dip';

export type PsychologicalAudioCueKind =
  | 'footsteps_distant'
  | 'breath_room'
  | 'mech_vibration'
  | 'elec_resonance'
  | 'radio_static'
  | 'tape_hiss'
  | 'sub_drone'
  | 'clock_backward'
  | 'clock_2333'
  | 'knock_distant'
  | 'phone_ring'
  | 'dialogue_fragment'
  | 'distorted_tape'
  | 'silence_drop'
  | 'arcade_hum'
  | 'reversed_chime';

export type PsychologicalEffectCategory =
  | 'suddenSounds'
  | 'whispers'
  | 'silhouettes'
  | 'environmentalDistortions'
  | 'lightning'
  | 'screenInterference'
  | 'cameraShake'
  | 'lowFrequencyAudio'
  | 'psychologicalSequences'
  | 'optionalAnomalies';

export type PsychologicalEffectToggles = Record<PsychologicalEffectCategory, boolean>;

export interface AnomalyJournalRecord {
  anomalyId: string;
  title: string;
  classification: AnomalyClassification;
  locationLabel: string;
  archetype: LocationArchetype;
  year: YearKey;
  episodeCode: string;
  observation: string;
  actionsTaken: AnomalyInvestigationAction[];
  linkedEvidenceId?: string;
  relatedPeople: string[];
  playerNote: string;
  status: AnomalyInvestigationStatus;
  isObserverEffect?: boolean;
  firstSeenAt: string;
  occurrences: number;
}

export interface LocationMemoryRecord {
  locationKey: string;
  visits: number;
  firstEpisodeCode: string;
  lastEpisodeCode: string;
  lastYear: YearKey;
  notedChanges: string[];
}

export interface AtmosphericLogEntry {
  id: string;
  timestamp: string;
  episodeCode: string;
  year: YearKey;
  archetype: LocationArchetype;
  tensionLevel: PsychologicalTensionLevel;
  kind: 'anomaly' | 'echo' | 'silence' | 'sequence' | 'memory_shift' | 'observer' | 'debug';
  refId: string;
  label: string;
  suppressedReason?: string;
}

export interface DreamJournalRecord {
  id: string;
  sequenceId: string;
  season: 1 | 2 | 3;
  kind: 'memory_fragment' | 'echo' | 'symbol' | 'restoration' | 'choice' | 'character_variant';
  title: string;
  summary: string;
  yearTag: string;
  /** Explicitly marks surreal dream imagery versus confirmed physical case evidence. */
  isSymbolic: true;
  /** Optional label linking a dream discovery to canonical discovered evidence (spoiler-safe). */
  canonicalLinkLabel?: string;
  episodeCode: string;
  discoveredAt: string;
}

export interface PsychologicalState {
  tensionLevel: PsychologicalTensionLevel;
  tensionScore: number; // 0..100
  locationMemory: Record<string, LocationMemoryRecord>;
  anomalyJournal: Record<string, AnomalyJournalRecord>;
  anomalyCounts: Record<string, number>;
  anomalyLastTriggeredAt: Record<string, number>;
  seenEchoIds: string[];
  seenMotifIds: string[];
  seenSequenceIds: string[];
  observerCluesFound: string[];
  observerStage: number; // 0..8
  askedCharactersAbout: Record<string, string[]>; // anomalyId -> personId[]
  eventLog: AtmosphericLogEntry[];
  debugSeed: number;
  contentNoticeAcknowledged: boolean;
  /** Optional v1.50.0 interactive 3D Temporal Dream state (fully backwards-compatible with Save Schema v2). */
  dreamJournal?: DreamJournalRecord[];
  dreamChoices?: Record<string, string>;
  dreamFragments?: Record<string, string[]>;
  dreamRestoredIds?: string[];
  dreamCompletedIds?: string[];
}

export interface SecondCycleCarryoverOptions {
  retainSignalOs: boolean;
  retainAnomalies: boolean;
  foresightBadges: boolean;
}

export interface CycleArchiveEntry {
  cycleNumber: number;
  playerName: string;
  endingId: string;
  endingCode: string;
  endingTitle: string;
  route: RouteId;
  casePct: number;
  paradox: number;
  trust: number;
  completedAt: string;
}

export interface SaveSlot {
  slot: 1 | 2 | 3;
  savedAt: string;
  playerName: string;
  episodeCode: string;
  episodeTitle: string;
  route: RouteId;
  casePct: number;
  state: GameState;
}
