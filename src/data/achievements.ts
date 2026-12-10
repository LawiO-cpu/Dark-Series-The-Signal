import type { AchievementDef, AchievementTier, GameState } from '../types/game';
import { EPISODES } from './episodes';
import { ACHIEVEMENTS, ENDINGS, SIDE_MISSIONS, THEORIES } from './world';

export interface AchievementTierVisual {
  id: AchievementTier;
  label: string;
  rankLabel: string;
  accent: string;
  bright: string;
  muted: string;
  frameBg: string;
  borderClass: string;
  glowRgba: string;
}

export const ACHIEVEMENT_TIER_META: Record<AchievementTier, AchievementTierVisual> = {
  field: {
    id: 'field',
    label: 'FIELD',
    rankLabel: 'Field Brass',
    accent: '#d99b43',
    bright: '#f3cb78',
    muted: '#8f6224',
    frameBg: '#16120c',
    borderClass: 'border-[#d99b43]/55',
    glowRgba: 'rgba(217, 155, 67, 0.24)',
  },
  classified: {
    id: 'classified',
    label: 'CLASSIFIED',
    rankLabel: 'Relay Cyan',
    accent: '#5ba4a4',
    bright: '#7be3da',
    muted: '#2f6565',
    frameBg: '#0b1619',
    borderClass: 'border-[#5ba4a4]/60',
    glowRgba: 'rgba(91, 164, 164, 0.24)',
  },
  archivist: {
    id: 'archivist',
    label: 'ARCHIVIST',
    rankLabel: 'Warden Gold',
    accent: '#eab867',
    bright: '#ffe4a1',
    muted: '#9e742d',
    frameBg: '#18130a',
    borderClass: 'border-[#eab867]/70',
    glowRgba: 'rgba(234, 184, 103, 0.30)',
  },
  anomaly: {
    id: 'anomaly',
    label: 'ANOMALY',
    rankLabel: '02:12 Fracture',
    accent: '#e27463',
    bright: '#ffb09c',
    muted: '#8f3f34',
    frameBg: '#1a0e0e',
    borderClass: 'border-[#e27463]/70',
    glowRgba: 'rgba(226, 116, 99, 0.32)',
  },
};

export interface InvestigatorRankDef {
  level: number;
  roman: string;
  title: string;
  minPoints: number;
  tagline: string;
  accent: string;
}

export const INVESTIGATOR_RANKS: InvestigatorRankDef[] = [
  {
    level: 1,
    roman: 'I',
    title: 'Night Listener',
    minPoints: 0,
    tagline: 'Scanning the 86.6 FM dead band along River Road.',
    accent: '#9fb0c4',
  },
  {
    level: 2,
    roman: 'II',
    title: 'Wire Analyst',
    minPoints: 70,
    tagline: 'Linking cross-era contradictions and witness logs.',
    accent: '#d99b43',
  },
  {
    level: 3,
    roman: 'III',
    title: 'Field Archivist',
    minPoints: 185,
    tagline: 'Clearance verified across substation and arcade telemetry.',
    accent: '#70c7c4',
  },
  {
    level: 4,
    roman: 'IV',
    title: 'Seam Warden',
    minPoints: 360,
    tagline: 'Trusted with Archivist cipher tolerances and 1953 vaults.',
    accent: '#f7cf80',
  },
  {
    level: 5,
    roman: 'V',
    title: 'Origin Architect',
    minPoints: 575,
    tagline: 'Master of Blackwood’s four Novembers and every surviving transmission.',
    accent: '#ff9c86',
  },
];

export interface AchievementProgressInfo {
  current: number;
  target: number;
  pct: number;
  unitLabel: string;
  showBar: boolean;
}

function countArchivistSolves(state: GameState): number {
  return Object.values(state.puzzleState).filter(
    (p) => p.solved && !p.skipped && (p.bestSolvedDifficulty ?? p.solvedDifficulty) === 'archivist'
  ).length;
}

function countCleanSweeps(state: GameState): number {
  return Object.values(state.puzzleState).filter(
    (p) => p.solved && !p.skipped && p.assistTierUsed === 0 && p.attempts.every((a) => a.includes('✓'))
  ).length;
}

export function getAchievementProgress(
  achievementId: string,
  state: GameState
): AchievementProgressInfo {
  const unlocked = state.unlockedAchievements.includes(achievementId);
  const completedCount = state.completedEpisodes.length;
  const s1Ids = EPISODES.filter((e) => e.season === 1).map((e) => e.id);
  const s2Ids = EPISODES.filter((e) => e.season === 2).map((e) => e.id);
  const s1Done = s1Ids.filter((id) => state.completedEpisodes.includes(id) || !!state.episodeDecisions[id]).length;
  const s2Done = s2Ids.filter((id) => state.completedEpisodes.includes(id) || !!state.episodeDecisions[id]).length;

  const make = (current: number, target: number, unitLabel: string, showBar = true): AchievementProgressInfo => {
    const clamped = unlocked ? target : Math.max(0, Math.min(target, current));
    return {
      current: clamped,
      target,
      pct: Math.round((clamped / Math.max(1, target)) * 100),
      unitLabel,
      showBar,
    };
  };

  switch (achievementId) {
    case 'ach_radio_scanner':
      return make(state.tunedFrequencies?.length ?? 0, 5, 'FM stations');
    case 'ach_season1':
      return make(s1Done, 5, 'S1 episodes');
    case 'ach_season2':
      return make(s2Done, 5, 'S2 episodes');
    case 'ach_evidence_web':
      return make(state.confirmedTheories.length, THEORIES.length, 'theories');
    case 'ach_all_missions':
      return make(state.completedMissions.length, SIDE_MISSIONS.length, 'missions');
    case 'ach_archivist_veteran':
      return make(countArchivistSolves(state), 5, 'Archivist locks');
    case 'ach_cab09_driver':
      return make(
        state.arcade.cabinet09Unlocked ? 3 : (state.arcade.cabinet09Symbols?.length ?? 0),
        3,
        'Cabinet glyphs'
      );
    case 'ach_ending':
      return make(Math.min(EPISODES.length, Math.max(completedCount, state.highestEpisodeIndex)), EPISODES.length, 'episodes');
    case 'ach_all_endings':
      return make(state.unlockedEndings.length, ENDINGS.length, 'endings');
    default:
      return make(unlocked ? 1 : 0, 1, unlocked ? 'unlocked' : 'locked', false);
  }
}

/**
 * Computes any achievement IDs that are legitimately satisfied by the player's current save state
 * (supports retroactive upgrades cleanly when adding new badges or catching edge paths).
 */
export function evaluateSatisfiedAchievements(state: GameState): string[] {
  const earned = new Set<string>(state.unlockedAchievements);

  if (state.discoveredEvidence.length >= 1) earned.add('ach_first_clue');
  if (state.puzzleState.puz_radio?.solved && !state.puzzleState.puz_radio?.skipped) {
    earned.add('ach_866_lock');
  }
  if (state.discoveredLinks.length >= 1) earned.add('ach_first_link');
  if (state.confirmedTheories.length >= 1) earned.add('ach_first_theory');
  if (state.playedCassettes.length >= 1) earned.add('ach_cassette');
  if ((state.signalOs?.commandHistory?.length ?? 0) >= 1) earned.add('ach_terminal');
  if ((state.arcade.gamesPlayed ?? 0) >= 1) earned.add('ach_arcade');
  if ((state.arcade.mazeMaxStage ?? 1) >= 2) earned.add('ach_maze');
  if (state.completedMissions.length >= 1) earned.add('ach_side_mission');
  if (countCleanSweeps(state) >= 1) earned.add('ach_clean_sweep');
  if (countArchivistSolves(state) >= 1) earned.add('ach_archivist_lock');
  if ((state.unlockedArcadeSecrets?.length ?? 0) >= 1) earned.add('ach_arcade_secret');
  if (state.unlockedEndings.length >= 1) earned.add('ach_ending');
  if (state.completedEpisodes.includes('s1e5') || !!state.episodeDecisions.s1e5) {
    earned.add('ach_season1');
  }
  if (state.completedEpisodes.includes('s2e5') || !!state.episodeDecisions.s2e5) {
    earned.add('ach_season2');
  }

  // New chaseable & mastery achievements
  if ((state.tunedFrequencies?.length ?? 0) >= 5) earned.add('ach_radio_scanner');
  if (state.confirmedTheories.length >= THEORIES.length) earned.add('ach_evidence_web');
  if (state.completedMissions.length >= SIDE_MISSIONS.length) earned.add('ach_all_missions');
  if (countArchivistSolves(state) >= 5) earned.add('ach_archivist_veteran');
  if (state.arcade.cabinet09Unlocked) earned.add('ach_cab09_driver');
  if (state.unlockedEndings.length >= ENDINGS.length) earned.add('ach_all_endings');

  const validIds = new Set(ACHIEVEMENTS.map((a) => a.id));
  return Array.from(earned).filter((id) => validIds.has(id));
}

export interface AchievementSummary {
  unlockedCount: number;
  totalCount: number;
  completionPct: number;
  earnedPoints: number;
  maxPoints: number;
  rank: InvestigatorRankDef;
  nextRank: InvestigatorRankDef | null;
  rankProgressPct: number;
  tierCounts: Record<AchievementTier, { unlocked: number; total: number }>;
  spotlightLocked: Array<{ def: AchievementDef; progress: AchievementProgressInfo }>;
}

export function computeAchievementSummary(state: GameState): AchievementSummary {
  const unlockedSet = new Set(state.unlockedAchievements);
  let earnedPoints = 0;
  let maxPoints = 0;
  let unlockedCount = 0;

  const tierCounts: Record<AchievementTier, { unlocked: number; total: number }> = {
    field: { unlocked: 0, total: 0 },
    classified: { unlocked: 0, total: 0 },
    archivist: { unlocked: 0, total: 0 },
    anomaly: { unlocked: 0, total: 0 },
  };

  const spotlightCandidates: Array<{ def: AchievementDef; progress: AchievementProgressInfo }> = [];

  for (const def of ACHIEVEMENTS) {
    maxPoints += def.points;
    tierCounts[def.tier].total += 1;
    if (unlockedSet.has(def.id)) {
      earnedPoints += def.points;
      unlockedCount += 1;
      tierCounts[def.tier].unlocked += 1;
    } else {
      const progress = getAchievementProgress(def.id, state);
      if (progress.showBar && progress.current > 0) {
        spotlightCandidates.push({ def, progress });
      }
    }
  }

  spotlightCandidates.sort((a, b) => b.progress.pct - a.progress.pct || a.def.points - b.def.points);

  let rank = INVESTIGATOR_RANKS[0];
  for (const candidate of INVESTIGATOR_RANKS) {
    if (earnedPoints >= candidate.minPoints) {
      rank = candidate;
    }
  }
  const nextRankIdx = INVESTIGATOR_RANKS.findIndex((r) => r.level === rank.level) + 1;
  const nextRank = nextRankIdx < INVESTIGATOR_RANKS.length ? INVESTIGATOR_RANKS[nextRankIdx] : null;
  const rankProgressPct = nextRank
    ? Math.max(
        0,
        Math.min(
          100,
          Math.round(((earnedPoints - rank.minPoints) / Math.max(1, nextRank.minPoints - rank.minPoints)) * 100)
        )
      )
    : 100;

  return {
    unlockedCount,
    totalCount: ACHIEVEMENTS.length,
    completionPct: Math.round((unlockedCount / Math.max(1, ACHIEVEMENTS.length)) * 100),
    earnedPoints,
    maxPoints,
    rank,
    nextRank,
    rankProgressPct,
    tierCounts,
    spotlightLocked: spotlightCandidates.slice(0, 3),
  };
}
