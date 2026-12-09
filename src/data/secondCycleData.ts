import type {
  CycleArchiveEntry,
  GameState,
  RouteId,
  SecondCycleCarryoverOptions,
} from '../types/game';
import { EPISODES } from './episodes';
import { ENDINGS, EVIDENCE_LINKS, EVIDENCE_NODES, SIDE_MISSIONS, THEORIES } from './world';
import { ARCADE_MYSTERY_SECRETS } from './benchmarkEnrichments';
import { OBSERVER_EFFECT_STEPS } from './psychologicalData';

export const DEFAULT_SECOND_CYCLE_PERKS: SecondCycleCarryoverOptions = {
  retainSignalOs: false,
  retainAnomalies: true,
  foresightBadges: true,
};

export interface CycleTierInfo {
  cycleNumber: number;
  roman: string;
  designation: string;
  summary: string;
  isSecondCycle: boolean;
  allEndingsUnlocked: boolean;
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

export function toRomanCycle(n: number): string {
  const idx = Math.max(0, Math.floor(n) - 1);
  return ROMAN_NUMERALS[idx] ?? String(Math.floor(n));
}

export function getCycleTierInfo(state: GameState): CycleTierInfo {
  const cycleNumber = Math.max(1, state.cycleCount ?? 1);
  const endingsCount = state.unlockedEndings.length;
  const isSecondCycle = cycleNumber >= 2 || endingsCount > 0;
  const allEndingsUnlocked = endingsCount >= ENDINGS.length;

  let designation = 'FIRST SIGNAL';
  let summary = 'Initial investigation along River Road (November 1986).';
  if (allEndingsUnlocked) {
    designation = 'MASTER ARCHIVIST · 06/06';
    summary = 'All six Final Transmissions resolved; complete cross-era foresight unlocked.';
  } else if (endingsCount >= 3 || cycleNumber >= 4) {
    designation = 'BRAID BREAKER';
    summary = 'Multiple divergent timelines recorded; characters and SignalOS sense prior-cycle residue.';
  } else if (isSecondCycle) {
    designation = 'SECOND CYCLE · ECHO WALKER';
    summary = 'Prior-timeline margin notes, foresight branch markers, and hidden 86.6 FM whispers are active.';
  }

  return {
    cycleNumber,
    roman: toRomanCycle(cycleNumber),
    designation,
    summary,
    isSecondCycle,
    allEndingsUnlocked,
  };
}

export const SECOND_CYCLE_SEASON_BRIEFS: Record<1 | 2 | 3, { title: string; note: string }> = {
  1: {
    title: 'SEASON 01 · SECOND CYCLE DIVERGENCE',
    note: 'Listen twice to River Road and Daniel’s bedroom desk. Back-mask early cassettes and check Orbit Arcade before crossing Tunnel 04.',
  },
  2: {
    title: 'SEASON 02 · SECOND CYCLE DIVERGENCE',
    note: 'Challenge witness statements directly in the Character Dossier and wedge the 1953 iron door so 1986 inherits the draft.',
  },
  3: {
    title: 'SEASON 03 · SECOND CYCLE DIVERGENCE',
    note: 'Return Emil’s silk-wrapped spool inside the Origin Chamber, verify all Case File theories, or seal Locker 14 cleanly for hidden outcomes.',
  },
};

export type ForesightBranchStatus = 'current' | 'prior_cycle' | 'unexplored';

export function getForesightChoiceStatus(
  episodeId: string,
  choiceId: string,
  state: GameState
): ForesightBranchStatus {
  if (state.episodeDecisions[episodeId] === choiceId) {
    return 'current';
  }
  if (state.visitedChoiceIds.includes(choiceId)) {
    return 'prior_cycle';
  }
  return 'unexplored';
}

export function createCycleArchiveEntry(
  state: GameState,
  endingId: string,
  route: RouteId,
  casePct: number
): CycleArchiveEntry {
  const end = ENDINGS.find((e) => e.id === endingId) ?? ENDINGS[0];
  return {
    cycleNumber: Math.max(1, state.cycleCount ?? 1),
    playerName: state.playerName || 'Investigator',
    endingId: end.id,
    endingCode: end.code,
    endingTitle: end.title,
    route,
    casePct,
    paradox: state.stats.paradox,
    trust: state.stats.trust,
    completedAt: new Date().toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }),
  };
}

export function appendCycleArchiveEntry(
  history: CycleArchiveEntry[] | undefined,
  entry: CycleArchiveEntry
): CycleArchiveEntry[] {
  const existing = Array.isArray(history) ? history : [];
  const filtered = existing.filter(
    (item) => !(item.cycleNumber === entry.cycleNumber && item.endingId === entry.endingId)
  );
  return [...filtered, entry].slice(-12);
}

export interface MasterCompletionMetrics {
  episodesPct: number;
  casePct: number;
  endingsCount: number;
  totalEndings: number;
  branchesVisited: number;
  totalBranches: number;
  arcadeSecretsCount: number;
  totalArcadeSecrets: number;
  cabinet09Unlocked: boolean;
  observerCluesCount: number;
  totalObserverClues: number;
  missionsCount: number;
  totalMissions: number;
  overallMasteryPct: number;
}

export function computeCompletionMetrics(state: GameState): MasterCompletionMetrics {
  const totalBranches = EPISODES.reduce((sum, ep) => sum + ep.choices.length, 0);
  const visitedSet = new Set<string>([
    ...state.visitedChoiceIds,
    ...Object.values(state.episodeDecisions),
  ]);
  const branchesVisited = EPISODES.reduce(
    (sum, ep) => sum + ep.choices.filter((c) => visitedSet.has(c.id)).length,
    0
  );
  const episodesPct = Math.min(
    100,
    Math.round((state.completedEpisodes.length / EPISODES.length) * 100)
  );
  const endingsCount = state.unlockedEndings.length;
  const totalEndings = ENDINGS.length;
  const arcadeSecretsCount = state.unlockedArcadeSecrets.length;
  const totalArcadeSecrets = ARCADE_MYSTERY_SECRETS.length;
  const cabinet09Unlocked = Boolean(state.arcade?.cabinet09Unlocked);
  const observerCluesCount = state.psychological?.observerCluesFound?.length ?? 0;
  const totalObserverClues = OBSERVER_EFFECT_STEPS.length;
  const missionsCount = state.completedMissions.length;
  const totalMissions = SIDE_MISSIONS.length;

  // Weighted mastery across story, deduction, branching endings, mysteries
  const weighted =
    (state.completedEpisodes.length / EPISODES.length) * 0.25 +
    (endingsCount / Math.max(1, totalEndings)) * 0.3 +
    (branchesVisited / Math.max(1, totalBranches)) * 0.15 +
    (Math.min(1, state.confirmedTheories.length / 4)) * 0.15 +
    ((arcadeSecretsCount + (cabinet09Unlocked ? 1 : 0)) / (totalArcadeSecrets + 1)) * 0.08 +
    (observerCluesCount / Math.max(1, totalObserverClues)) * 0.07;

  const caseDenominator = Math.max(
    1,
    EVIDENCE_NODES.length + EVIDENCE_LINKS.length + THEORIES.length
  );

  return {
    episodesPct,
    casePct: Math.min(
      100,
      Math.round(
        ((state.discoveredEvidence.length + state.discoveredLinks.length + state.confirmedTheories.length) /
          caseDenominator) *
          100
      )
    ),
    endingsCount,
    totalEndings,
    branchesVisited,
    totalBranches,
    arcadeSecretsCount,
    totalArcadeSecrets,
    cabinet09Unlocked,
    observerCluesCount,
    totalObserverClues,
    missionsCount,
    totalMissions,
    overallMasteryPct: Math.min(100, Math.round(weighted * 100)),
  };
}

export const MASTER_ARCHIVE_CODA = {
  code: 'FINAL ARCHIVE · 06 / 06 TRANSMISSIONS RESOLVED',
  title: 'The Complete Tape of Blackwood',
  signalState: 'FOUR ERAS CALIBRATED · 86.6 FM ARCHIVE SEALED',
  body: 'Across six cycles—unspooling Emil’s copper wire, holding the 2019 chair, pulling Daniel back through the rain, letting all four Novembers overlap, locking Locker 14, and comforting Emil in 1920—every version of Blackwood has now been witnessed and logged. Whatever frequency you leave tuned tonight belongs to you alone.',
};

export function buildShareableTransmissionCard(
  state: GameState,
  endingId: string,
  route: RouteId,
  casePct: number
): string {
  const end = ENDINGS.find((e) => e.id === endingId) ?? ENDINGS[0];
  const tier = getCycleTierInfo(state);
  const obsCount = state.psychological?.observerCluesFound?.length ?? 0;
  return [
    'DARK SERIES — SIGNAL 1986 // FINAL TRANSMISSION',
    `${end.code}: ${end.title} (${end.tag})`,
    `Carrier: ${end.signalState}`,
    `Investigator: ${state.playerName || 'Investigator'} · Cycle ${tier.roman} (${tier.designation})`,
    `Route: ${route} | Case Resolved: ${casePct}% | Endings: ${state.unlockedEndings.length}/${ENDINGS.length}`,
    `Observer Clues: ${obsCount}/${OBSERVER_EFFECT_STEPS.length} | Arcade Secrets: ${state.unlockedArcadeSecrets.length}/${ARCADE_MYSTERY_SECRETS.length}`,
    '"Every signal has already happened."',
  ].join('\n');
}
