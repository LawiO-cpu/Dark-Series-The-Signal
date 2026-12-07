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
  | 'nullascii';

export type TextSize = 'compact' | 'standard' | 'large' | 'xlarge';

export type PuzzleDifficulty = 'story' | 'standard' | 'archivist';

export type LayoutMode = 'cockpit' | 'feed';

export type InvestigatorTag = 'TRUST' | 'SUSPECT' | 'LOOPED' | 'VERIFY';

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
  signalVolume: number;
  sfxVolume: number;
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

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: 'STORY' | 'DEDUCTION' | 'PUZZLE' | 'ARCADE' | 'TIMELINE';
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
}

export interface GameCheckpoint {
  episodeIndex: number;
  savedAt: string;
  snapshot: Omit<GameState, 'checkpoints' | 'arcade' | 'unlockedEndings' | 'unlockedAchievements'>;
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
  checkpoints: Record<number, GameCheckpoint>;
  arcade: ArcadeStats;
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
