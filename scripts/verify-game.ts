import assert from 'node:assert/strict';
import { EPISODES } from '../src/data/episodes';
import {
  ACHIEVEMENTS,
  CONTRADICTIONS,
  ENDINGS,
  EVIDENCE_LINKS,
  EVIDENCE_NODES,
  INVENTORY_ITEMS,
  MAP_LOCATIONS,
  PEOPLE,
  SIDE_MISSIONS,
  THEORIES,
  TIMELINE_EVENTS,
} from '../src/data/world';
import {
  computeAchievementSummary,
  evaluateSatisfiedAchievements,
  getAchievementProgress,
} from '../src/data/achievements';
import {
  DIFFICULTY_META,
  PUZZLE_INTERCEPTS,
  getPuzzleStageCount,
  getPuzzleTier,
} from '../src/data/puzzleLore';
import {
  ARCADE_MYSTERY_SECRETS,
  CHARACTER_WEB_EDGES,
  CHARACTER_WEB_POSITIONS,
  EPISODE_CALLBACKS,
  EXTRA_DIALOGUE_OPTIONS,
  ITEM_HOTSPOT_INTERACTIONS,
  buildCaseDossierReport,
  computeCharacterEpilogues,
  evaluateArcadeSecrets,
  higherDifficulty,
} from '../src/data/benchmarkEnrichments';
import {
  CHARACTER_PROFILES,
  CHARACTER_PROPAGATION_RULES,
  EVIDENCE_REACTIONS,
  OPTIONAL_CONVERSATIONS,
  WITNESS_STATEMENTS,
} from '../src/data/characterIntelligence';
import {
  applyDecisionToCharacters,
  applyDialogueInteraction,
  applyOptionalConversation,
  applyStatementChallenge,
  canCharacterKnowEvent,
  describeRelationship,
  evaluateAndApplyEvidencePresentation,
  getAvailableOptionalConvos,
  getCharacterState,
  getMemoryGreeting,
  isSecondCycleActive,
} from '../src/logic/characterEngine';
import {
  AUDIO_LAB_TRACKS,
  CLASSIFIED_ARCHIVE_RECORDS,
  NETWORK_NODES,
  PHOTO_LAB_CASES,
  RECOVERY_CASES,
  SCANNER_FREQUENCIES,
  SIGNAL_OS_APPS,
  SIGNAL_OS_FILES,
  SIGNAL_OS_MESSAGES,
  SURVEILLANCE_FEEDS,
  VFS_DIRECTORIES,
} from '../src/data/signalOsData';
import {
  checkAudioTrackSolution,
  computeClearanceLevel,
  getAvailableMessages,
  getSignalOsState,
  getTemporalLogEntries,
  getVisibleFiles,
  resolveOsTheme,
  validateFictionalAuthCode,
} from '../src/logic/signalOsEngine';
import {
  getTerminalAutocomplete,
} from '../src/logic/terminalCommands';
import {
  ANOMALY_REGISTRY,
  CHARACTER_PSYCH_MOMENTS,
  LOCATION_MEMORY_SHIFTS,
  MOTIF_REGISTRY,
  OBSERVER_EFFECT_STEPS,
  PSYCH_SEQUENCES,
  TEMPORAL_ECHO_REGISTRY,
  UNRELIABLE_RECORDS,
} from '../src/data/psychologicalData';
import {
  applyAnomalyInvestigationAction,
  canUnlockObserverSynthesis,
  computePsychologicalTension,
  createInitialPsychologicalState,
  deterministicRand,
  evaluateSafetyGate,
  getAnomalyEligibilityList,
  getCharacterReactionToAnomaly,
  getEffectivePsychSettings,
  getMotifProgressionStage,
  getPsychologicalState,
  recordLocationVisit,
  recordTriggeredAnomaly,
  registerSignalOsKernelAnomaly,
  selectNextAtmosphericEvent,
} from '../src/logic/atmosphereDirector';
import {
  SECOND_CYCLE_GHOST_NOTES,
} from '../src/data/immersiveSystems';
import {
  DEFAULT_SECOND_CYCLE_PERKS,
  MASTER_ARCHIVE_CODA,
  SECOND_CYCLE_SEASON_BRIEFS,
  appendCycleArchiveEntry,
  buildShareableTransmissionCard,
  computeCompletionMetrics,
  createCycleArchiveEntry,
  getCycleTierInfo,
  getForesightChoiceStatus,
  toRomanCycle,
} from '../src/data/secondCycleData';
import {
  buildNewCycleState,
  computeCaseResolution,
  computeRoute,
  createInitialGameState,
  exportSaveCode,
  normalizeGameState,
  parseImportedSave,
} from '../src/state/gameReducer';
import { buildCompactCloudPayloadJson } from '../src/state/cloudSave';
import {
  formatGeoLocationLine,
  formatRegionKey,
  getMacroRegion,
  resolveReadableRegion,
} from '../src/data/geoHubs';
import {
  aggregateCloudTelemetry,
  buildGlobalRelayMapFromBeacons,
  buildHistoricalActivitySeries,
  getDefaultGranularityForRange,
  mergeLandingGeo,
  resolveRangeBounds,
} from '../src/telemetry/telemetryHistorical';
import { evaluateTerminalCommand } from '../src/logic/terminalCommands';
import type { ArcadeGameId, PuzzleType } from '../src/types/game';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ✓ ${name}`);
}

console.log('Signal 1986 — Logic & Data Integrity Verification\n');

const evidenceIds = new Set(EVIDENCE_NODES.map((e) => e.id));
const itemIds = new Set(INVENTORY_ITEMS.map((i) => i.id));
const timelineIds = new Set(TIMELINE_EVENTS.map((t) => t.id));
const personIds = new Set(PEOPLE.map((p) => p.id));
const locationIds = new Set(MAP_LOCATIONS.map((l) => l.id));
const theoryIds = new Set(THEORIES.map((t) => t.id));
const endingIds = new Set(ENDINGS.map((e) => e.id));
const episodeById = new Map(EPISODES.map((e) => [e.id, e]));
const allChoiceIds = new Set(EPISODES.flatMap((e) => e.choices.map((c) => c.id)));

test('15 unique episodes indexed 0..14 across 3 seasons with complete scenes & puzzles', () => {
  assert.equal(EPISODES.length, 15);
  assert.equal(episodeById.size, 15);
  const puzzleIds = new Set<string>();
  EPISODES.forEach((ep, idx) => {
    assert.equal(ep.index, idx, `Episode ${ep.id} index mismatch`);
    assert.ok(ep.rooms.length >= 1, `Episode ${ep.id} missing rooms`);
    assert.ok(
      ep.hotspots.length >= Math.max(1, ep.minInspectToDecide),
      `Episode ${ep.id} has ${ep.hotspots.length} hotspots but requires ${ep.minInspectToDecide}`
    );
    assert.ok(ep.choices.length >= 2, `Episode ${ep.id} missing choices`);
    assert.ok(!puzzleIds.has(ep.puzzle.id), `Duplicate puzzle id ${ep.puzzle.id}`);
    puzzleIds.add(ep.puzzle.id);
    assert.equal(ep.puzzle.hints.length, 3, `Episode ${ep.id} puzzle must have 3 hints`);
  });
});

test('15/15 episodes have canonical interactive dialogue nodes (including 2-beat finale)', () => {
  EPISODES.forEach((ep) => {
    assert.ok(
      Array.isArray(ep.dialogue) && ep.dialogue.length >= 1,
      `Episode ${ep.id} is missing interactive dialogue`
    );
    ep.dialogue.forEach((node, nIdx) => {
      assert.ok(personIds.has(node.personId), `Unknown personId "${node.personId}" in ${ep.id} dialogue[${nIdx}]`);
      assert.ok(node.options.length >= 2, `Dialogue node ${node.id} in ${ep.id} needs >= 2 options`);
      node.options.forEach((opt) => {
        if (opt.nextIndex !== undefined && opt.nextIndex !== -1) {
          assert.ok(
            opt.nextIndex >= 0 && opt.nextIndex < ep.dialogue!.length,
            `Invalid nextIndex ${opt.nextIndex} on ${ep.id}:${node.id}:${opt.id}`
          );
        }
        if (opt.relationDelta) {
          assert.ok(
            personIds.has(opt.relationDelta.personId),
            `Unknown relationDelta personId "${opt.relationDelta.personId}" in ${ep.id}`
          );
        }
        if (opt.evidenceId) {
          assert.ok(evidenceIds.has(opt.evidenceId), `Unknown evidenceId "${opt.evidenceId}" in ${ep.id}`);
        }
      });
    });
  });
  const finale = episodeById.get('s3e5')!;
  assert.equal(finale.dialogue!.length, 2, 'S3 E5 should feature the 2-beat Emil + Operator climax exchange');
});

test('All 6 canonical endings are reachable via S3 E5 choices', () => {
  assert.equal(ENDINGS.length, 6);
  const finale = episodeById.get('s3e5')!;
  const finaleEndingIds = new Set(finale.choices.map((c) => c.endingId).filter(Boolean));
  ENDINGS.forEach((end) => {
    assert.ok(finaleEndingIds.has(end.id), `Ending ${end.id} is not reachable in S3 E5`);
  });
});

test('Zero broken ID references across episodes, world lore, links, theories, missions, and contradictions', () => {
  EPISODES.forEach((ep) => {
    assert.ok(locationIds.has(ep.locationId), `Invalid locationId ${ep.locationId} in ${ep.id}`);
    ep.unlocksLocations.forEach((l) => assert.ok(locationIds.has(l), `Invalid unlock location ${l} in ${ep.id}`));
    ep.unlocksTimelineIds.forEach((t) => assert.ok(timelineIds.has(t), `Invalid timeline ${t} in ${ep.id}`));
    ep.unlocksPeopleIds.forEach((p) => assert.ok(personIds.has(p), `Invalid person ${p} in ${ep.id}`));
    ep.hotspots.forEach((hs) => {
      if (hs.evidenceId) assert.ok(evidenceIds.has(hs.evidenceId), `Invalid hotspot evidenceId ${hs.evidenceId}`);
      if (hs.itemId) assert.ok(itemIds.has(hs.itemId), `Invalid hotspot itemId ${hs.itemId}`);
      if (hs.timelineId) assert.ok(timelineIds.has(hs.timelineId), `Invalid hotspot timelineId ${hs.timelineId}`);
    });
    if (ep.puzzle.rewardEvidenceId) {
      assert.ok(evidenceIds.has(ep.puzzle.rewardEvidenceId), `Invalid puzzle rewardEvidenceId ${ep.puzzle.rewardEvidenceId}`);
    }
    if (ep.puzzle.rewardItemId) {
      assert.ok(itemIds.has(ep.puzzle.rewardItemId), `Invalid puzzle rewardItemId ${ep.puzzle.rewardItemId}`);
    }
    ep.choices.forEach((ch) => {
      if (ch.requiresTheoryId) assert.ok(theoryIds.has(ch.requiresTheoryId), `Invalid requiresTheoryId ${ch.requiresTheoryId}`);
      if (ch.relationDelta) assert.ok(personIds.has(ch.relationDelta.personId), `Invalid choice personId ${ch.relationDelta.personId}`);
      if (ch.endingId) assert.ok(endingIds.has(ch.endingId), `Invalid choice endingId ${ch.endingId}`);
    });
  });

  EVIDENCE_LINKS.forEach((lnk) => {
    assert.ok(evidenceIds.has(lnk.from), `Invalid link.from ${lnk.from}`);
    assert.ok(evidenceIds.has(lnk.to), `Invalid link.to ${lnk.to}`);
  });

  const linkIds = new Set(EVIDENCE_LINKS.map((l) => l.id));
  THEORIES.forEach((th) => {
    th.requiredEvidence.forEach((ev) => assert.ok(evidenceIds.has(ev), `Invalid theory evidence ${ev}`));
    th.requiredLinks.forEach((lk) => assert.ok(linkIds.has(lk), `Invalid theory link ${lk}`));
  });

  CONTRADICTIONS.forEach((c) => {
    assert.ok(evidenceIds.has(c.triggerEvidenceId), `Invalid contradiction trigger ${c.triggerEvidenceId}`);
    assert.ok(theoryIds.has(c.resolvedByTheoryId), `Invalid contradiction theory ${c.resolvedByTheoryId}`);
  });

  SIDE_MISSIONS.forEach((m) => {
    if (m.rewardEvidenceId) assert.ok(evidenceIds.has(m.rewardEvidenceId), `Invalid mission reward ${m.rewardEvidenceId}`);
    assert.ok(m.steps.length >= 1, `Mission ${m.id} has no steps`);
    m.steps.forEach((s, i) => {
      assert.ok(s.options.some((o) => o.correct), `Mission ${m.id} step ${i} has no correct option`);
    });
  });

  CHARACTER_WEB_EDGES.forEach((edge) => {
    assert.ok(personIds.has(edge.from) && CHARACTER_WEB_POSITIONS[edge.from], `Invalid web edge from ${edge.from}`);
    assert.ok(personIds.has(edge.to) && CHARACTER_WEB_POSITIONS[edge.to], `Invalid web edge to ${edge.to}`);
    if (edge.secretTheoryId) assert.ok(theoryIds.has(edge.secretTheoryId), `Invalid web theory ${edge.secretTheoryId}`);
  });
});

test('100% of EXTRA_DIALOGUE_OPTIONS, ITEM_HOTSPOT_INTERACTIONS, and EPISODE_CALLBACKS resolve to live targets', () => {
  const extraEntries = Object.entries(EXTRA_DIALOGUE_OPTIONS);
  assert.ok(extraEntries.length >= 15, `Expected dialogue checks across all 15 episodes, got ${extraEntries.length}`);
  extraEntries.forEach(([key, options]) => {
    const [epId, rawIdx] = key.split(':');
    const ep = episodeById.get(epId);
    assert.ok(ep, `EXTRA_DIALOGUE_OPTIONS references unknown episode ${epId}`);
    const idx = Number(rawIdx);
    assert.ok(
      Number.isInteger(idx) && ep.dialogue && idx >= 0 && idx < ep.dialogue.length,
      `EXTRA_DIALOGUE_OPTIONS key "${key}" is out of range`
    );
    options.forEach((opt) => {
      if (opt.requiresEvidenceId) assert.ok(evidenceIds.has(opt.requiresEvidenceId), `Bad requiresEvidenceId ${opt.requiresEvidenceId}`);
      if (opt.requiresItemId) assert.ok(itemIds.has(opt.requiresItemId), `Bad requiresItemId ${opt.requiresItemId}`);
      if (opt.relationDelta) assert.ok(personIds.has(opt.relationDelta.personId), `Bad relationDelta ${opt.relationDelta.personId}`);
      if (opt.nextIndex !== undefined && opt.nextIndex !== -1) {
        assert.ok(opt.nextIndex >= 0 && opt.nextIndex < ep.dialogue!.length, `Bad nextIndex on ${opt.id}`);
      }
    });
  });

  ITEM_HOTSPOT_INTERACTIONS.forEach((ix) => {
    const ep = episodeById.get(ix.episodeId);
    assert.ok(ep, `Unknown episode ${ix.episodeId} in interaction ${ix.id}`);
    assert.ok(ep.hotspots.some((h) => h.id === ix.hotspotId), `Unknown hotspot ${ix.hotspotId} in ${ix.episodeId}`);
    assert.ok(itemIds.has(ix.itemId), `Unknown item ${ix.itemId} in interaction ${ix.id}`);
  });

  EPISODE_CALLBACKS.forEach((cb) => {
    assert.ok(episodeById.has(cb.episodeId), `Unknown callback episode ${cb.episodeId}`);
    assert.ok(allChoiceIds.has(cb.choiceId), `Unknown callback choiceId ${cb.choiceId}`);
  });
});

test('Staged puzzle difficulty invariants (story <= standard <= archivist) & intercepts present', () => {
  assert.ok(DIFFICULTY_META.story && DIFFICULTY_META.standard && DIFFICULTY_META.archivist);
  EPISODES.forEach((ep, idx) => {
    const pType: PuzzleType = ep.puzzle.type;
    const s = getPuzzleStageCount(pType, 'story');
    const st = getPuzzleStageCount(pType, 'standard');
    const a = getPuzzleStageCount(pType, 'archivist');
    assert.ok(s >= 1 && s <= st && st <= a, `Non-monotonic stages for ${pType}: ${s}/${st}/${a}`);
    assert.ok(getPuzzleTier(idx).roman.length >= 1, `Missing tier for episode index ${idx}`);
    assert.ok(PUZZLE_INTERCEPTS[pType], `Missing intercept lore for ${pType}`);
  });

  assert.equal(higherDifficulty('story', 'archivist'), 'archivist');
  assert.equal(higherDifficulty('standard', 'story'), 'standard');
  assert.equal(higherDifficulty(undefined, 'story'), 'story');
  assert.equal(higherDifficulty('archivist', undefined), 'archivist');
});

test('normalizeGameState clamps corrupt values, backfills legacy fields, and save export/import round-trips', () => {
  const migrated = normalizeGameState({
    playerName: 'Ada',
    currentEpisodeIndex: 999,
    highestEpisodeIndex: -5,
    stats: { trust: 140, fear: -20, evidence: 50.6, paradox: 999 },
    episodeDecisions: { s1e1: 'c_s1e1_answer' },
    // intentionally omit visitedChoiceIds, playerNotes, unlockedArcadeSecrets
  });
  assert.equal(migrated.currentEpisodeIndex, 14);
  assert.equal(migrated.highestEpisodeIndex, 14);
  assert.deepEqual(migrated.stats, { trust: 100, fear: 0, evidence: 51, paradox: 100 });
  assert.deepEqual(migrated.visitedChoiceIds, ['c_s1e1_answer']);
  assert.equal(migrated.playerNotes, '');
  assert.deepEqual(migrated.unlockedArcadeSecrets, []);

  const exported = exportSaveCode(migrated);
  const parsed = parseImportedSave(exported);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.state.playerName, 'Ada');
    assert.equal(parsed.state.currentEpisodeIndex, 14);
    assert.equal(parsed.state.started, true);
  }

  const bad = parseImportedSave('not valid json or base64!!!');
  assert.equal(bad.ok, false);
});

test('evaluateArcadeSecrets unlocks all 3 cabinet secrets at threshold scores', () => {
  const zeroScores: Record<ArcadeGameId, number> = {
    maze: 0,
    runner: 0,
    breakout: 0,
    pong: 0,
    snake: 0,
    fisher: 0,
    defender: 0,
    nullascii: 0,
    drive: 0,
  };
  assert.deepEqual(evaluateArcadeSecrets(zeroScores, []), []);
  const s1 = evaluateArcadeSecrets({ ...zeroScores, snake: 150 }, []);
  assert.ok(s1.includes('sec_arcade_any'));
  const s2 = evaluateArcadeSecrets({ ...zeroScores, maze: 250 }, s1);
  assert.ok(s2.includes('sec_arcade_maze'));
  const s3 = evaluateArcadeSecrets({ ...zeroScores, defender: 300 }, s2);
  assert.equal(s3.length, ARCADE_MYSTERY_SECRETS.length);
});

test('evaluateTerminalCommand handles core commands, protocol status, files, and locked/unlocked secrets', () => {
  const state = createInitialGameState('Jonas');
  const ep = EPISODES[0];
  const baseArgs = { state, episode: ep, routeId: computeRoute(state).id, puzzleDifficulty: 'standard' as const };

  assert.equal(evaluateTerminalCommand({ ...baseArgs, raw: 'clear' }).action, 'clear');
  assert.equal(evaluateTerminalCommand({ ...baseArgs, raw: 'exit' }).action, 'exit');
  assert.equal(evaluateTerminalCommand({ ...baseArgs, raw: 'unlock arcade' }).action, 'unlock_arcade');
  assert.match(evaluateTerminalCommand({ ...baseArgs, raw: 'help' }).reply, /COMMANDS:/);
  assert.match(evaluateTerminalCommand({ ...baseArgs, raw: 'ls' }).reply, /warden_protocol\.txt/);
  assert.match(evaluateTerminalCommand({ ...baseArgs, raw: 'cat warden_protocol.txt' }).reply, /WARDEN/);
  assert.match(evaluateTerminalCommand({ ...baseArgs, raw: 'protocol' }).reply, /STANDARD/);
  assert.equal(evaluateTerminalCommand({ ...baseArgs, raw: 'trace' }).sound, 'pulse');
  assert.equal(evaluateTerminalCommand({ ...baseArgs, raw: 'freq 86.6' }).sound, 'carrier');
  assert.match(evaluateTerminalCommand({ ...baseArgs, raw: 'years' }).reply, /1920/);
  assert.match(evaluateTerminalCommand({ ...baseArgs, raw: 'nonsense_xyz' }).reply, /UNKNOWN COMMAND/);

  // Locked vs unlocked secret command
  assert.match(evaluateTerminalCommand({ ...baseArgs, raw: 'cipher 1920' }).reply, /LOCKED/);
  const unlockedState = { ...state, unlockedArcadeSecrets: ['sec_arcade_maze'] };
  const unlockedRes = evaluateTerminalCommand({ ...baseArgs, state: unlockedState, raw: 'cipher 1920' });
  assert.equal(unlockedRes.sound, 'discovery');
  assert.match(unlockedRes.reply, /SECRET INTERCEPT/);
});

test('Character epilogues and exportable dossier report generate cleanly for all 6 endings', () => {
  const state = createInitialGameState('Martha');
  assert.equal(computeCaseResolution(state), 0);
  ENDINGS.forEach((end) => {
    const cards = computeCharacterEpilogues(state, end.id);
    assert.equal(cards.length, PEOPLE.length);
    cards.forEach((c) => assert.ok(c.outcome.length > 20));
    const report = buildCaseDossierReport(state, end.id);
    assert.ok(report.includes(end.code));
    assert.ok(report.includes('Martha'));
  });
});

test('Character Intelligence data integrity: profiles, statements, reactions, propagation, and optional threads', () => {
  const personIds = new Set(PEOPLE.map((p) => p.id));
  const episodeIds = new Set(EPISODES.map((e) => e.id));
  const evidenceIds = new Set(EVIDENCE_NODES.map((e) => e.id));
  const itemIds = new Set(INVENTORY_ITEMS.map((i) => i.id));
  const theoryIds = new Set(THEORIES.map((t) => t.id));
  const validTargets = new Set([...evidenceIds, ...itemIds]);

  // Every canonical cast member has a complete behavioral profile
  PEOPLE.forEach((p) => {
    const prof = CHARACTER_PROFILES[p.id];
    assert.ok(prof, `Missing CHARACTER_PROFILES entry for ${p.id}`);
    assert.ok(prof.motivations.length >= 1);
    assert.ok(prof.unresolvedQuestions.length >= 1);
    assert.ok(prof.silenceReply.length > 10);
    assert.ok(prof.earlyExitReply.length > 10);
    assert.ok(prof.secondCycleEcho.length > 10);
    if (prof.hiddenObjectiveTheoryId) {
      assert.ok(theoryIds.has(prof.hiddenObjectiveTheoryId), `Bad hiddenObjectiveTheoryId on ${p.id}`);
    }
    prof.confirmedFamilyTies.forEach((t) => {
      if (t.secretTheoryId) {
        assert.ok(theoryIds.has(t.secretTheoryId), `Bad family tie theoryId on ${p.id}`);
      }
    });
  });

  // Propagation rules reference valid cast members
  CHARACTER_PROPAGATION_RULES.forEach((r) => {
    assert.ok(personIds.has(r.sourcePersonId), `Bad sourcePersonId: ${r.sourcePersonId}`);
    assert.ok(personIds.has(r.targetPersonId), `Bad targetPersonId: ${r.targetPersonId}`);
    assert.notEqual(r.sourcePersonId, r.targetPersonId);
  });

  // Witness statements reference valid cast, episodes, and contradicting targets
  const stmtIds = new Set<string>();
  WITNESS_STATEMENTS.forEach((s) => {
    assert.ok(!stmtIds.has(s.id), `Duplicate statement id: ${s.id}`);
    stmtIds.add(s.id);
    assert.ok(personIds.has(s.personId), `Bad statement personId: ${s.personId}`);
    assert.ok(episodeIds.has(s.episodeId), `Bad statement episodeId: ${s.episodeId}`);
    if (s.contradictsEvidenceId) {
      assert.ok(
        validTargets.has(s.contradictsEvidenceId),
        `Bad statement contradictsEvidenceId: ${s.contradictsEvidenceId}`
      );
    }
  });

  // Evidence reactions reference valid cast, targets, disclosures, and contradictions
  EVIDENCE_REACTIONS.forEach((rx) => {
    assert.ok(personIds.has(rx.personId), `Bad reaction personId: ${rx.personId}`);
    assert.ok(validTargets.has(rx.targetId), `Bad reaction targetId: ${rx.targetId}`);
    if (rx.unlocksContradictionId) {
      assert.ok(stmtIds.has(rx.unlocksContradictionId), `Bad reaction contradictionId: ${rx.unlocksContradictionId}`);
    }
    if (rx.disclosesId) {
      assert.ok(
        CHARACTER_PROFILES[rx.personId].disclosures[rx.disclosesId],
        `Missing disclosure ${rx.disclosesId} on ${rx.personId}`
      );
    }
  });

  // Optional conversations reference valid cast, episodes, evidence, and disclosures
  const optIds = new Set<string>();
  OPTIONAL_CONVERSATIONS.forEach((oc) => {
    assert.ok(!optIds.has(oc.id), `Duplicate optional convo id: ${oc.id}`);
    optIds.add(oc.id);
    assert.ok(personIds.has(oc.personId), `Bad optional personId: ${oc.personId}`);
    assert.ok(episodeIds.has(oc.episodeId), `Bad optional episodeId: ${oc.episodeId}`);
    if (oc.requiresEvidenceId) {
      assert.ok(evidenceIds.has(oc.requiresEvidenceId), `Bad optional requiresEvidenceId: ${oc.requiresEvidenceId}`);
    }
    if (oc.disclosesId) {
      assert.ok(
        CHARACTER_PROFILES[oc.personId].disclosures[oc.disclosesId],
        `Missing optional disclosure ${oc.disclosesId} on ${oc.personId}`
      );
    }
  });
});

test('Character engine: multi-dimensional state, narrative descriptors, gradual deltas & duplicate-safe memory', () => {
  const s0 = createInitialGameState('Jonas');
  const ep1 = EPISODES[0]; // s1e1 with Inspector Voss
  const node = ep1.dialogue![0];
  const opt = node.options[0];

  const first = applyDialogueInteraction(s0, ep1, node, opt);
  const vossAfter1 = first.characterStates[node.personId];
  assert.ok(vossAfter1.memories.length >= 1);
  assert.equal(first.relations[node.personId], vossAfter1.trust);
  assert.ok(describeRelationship(vossAfter1).label.length > 0);

  // Repeating the exact same option must NOT double-apply memory or metric drift
  const s1 = { ...s0, characterStates: first.characterStates, relations: first.relations, relationshipLog: first.relationshipLog };
  const second = applyDialogueInteraction(s1, ep1, node, opt);
  assert.equal(second.characterStates[node.personId].memories.length, vossAfter1.memories.length);
  assert.equal(second.characterStates[node.personId].trust, vossAfter1.trust);

  // Narrative descriptors cover distinct relationship bands
  assert.equal(describeRelationship({ ...vossAfter1, hostility: 75 }).label, 'Actively hostile');
  assert.equal(
    describeRelationship({ ...vossAfter1, hostility: 5, trust: 76, attachment: 80 }).label,
    'Unexpectedly protective'
  );
  assert.equal(
    describeRelationship({ ...vossAfter1, hostility: 5, trust: 75, suspicion: 20, cooperation: 70, attachment: 40 }).label,
    'Open and cooperative'
  );
});

test('Evidence presentation: strong match, duplicate guard, weak rejection & temporal anachronism safeguard', () => {
  assert.equal(canCharacterKnowEvent('emil', 1920, 2019), false);
  assert.equal(canCharacterKnowEvent('emil', 1920, 1986), false);
  assert.equal(canCharacterKnowEvent('emil', 1920, 1920), true);
  assert.equal(canCharacterKnowEvent('hannah', 1986, 2019), false);
  assert.equal(canCharacterKnowEvent('voss', 1986, 2019), false);
  assert.equal(canCharacterKnowEvent('maren', 1953, 2019), false);
  assert.equal(canCharacterKnowEvent('operator', 1920, 2019), true);

  const s0 = createInitialGameState('Martha');
  const firstRx = EVIDENCE_REACTIONS[0];
  const ep = EPISODES.find((e) => e.year >= (firstRx.minYear ?? 1986)) ?? EPISODES[0];

  // Strong match
  const strong = evaluateAndApplyEvidencePresentation(s0, ep, firstRx.personId, firstRx.targetId);
  assert.equal(strong.matched, true);
  assert.equal(strong.alreadyPresented, false);

  // Duplicate guard
  const sAfterStrong = {
    ...s0,
    characterStates: strong.characterStates,
    relations: strong.relations,
    discoveredContradictions: strong.discoveredContradictions,
    relationshipLog: strong.relationshipLog,
  };
  const dup = evaluateAndApplyEvidencePresentation(sAfterStrong, ep, firstRx.personId, firstRx.targetId);
  assert.equal(dup.alreadyPresented, true);
  assert.equal(
    dup.characterStates[firstRx.personId].trust,
    strong.characterStates[firstRx.personId].trust
  );

  // Weak/irrelevant item raises suspicion without giving free confession
  const ep1986 = EPISODES[0];
  const vossBefore = getCharacterState(s0, 'voss');
  const weak = evaluateAndApplyEvidencePresentation(s0, ep1986, 'voss', 'item_flashlight');
  assert.equal(weak.matched, false);
  assert.equal(weak.alreadyPresented, false);
  assert.ok(weak.characterStates.voss.suspicion > vossBefore.suspicion);

  // Future artifact presented in 1920 triggers explicit temporal anachronism
  const ep1920 = EPISODES.find((e) => e.year === 1920)!;
  const ev2019 = EVIDENCE_NODES.find((e) => e.year === 2019)!;
  const ana = evaluateAndApplyEvidencePresentation(s0, ep1920, 'emil', ev2019.id);
  assert.equal(ana.anachronism, true);
});

test('Promises, statement challenges, Second Cycle echoes & v1->v2 save compatibility', () => {
  let st = createInitialGameState('Noah');
  assert.equal(isSecondCycleActive(st), false);

  // Second Cycle echoes stay hidden during first cycle
  const scDef = OPTIONAL_CONVERSATIONS.find((c) => c.requiresSecondCycle)!;
  const epSc = EPISODES.find((e) => e.id === scDef.episodeId)!;
  assert.equal(
    getAvailableOptionalConvos(epSc.id, scDef.personId, st).some((x) => x.def.id === scDef.id),
    false
  );
  const stCycle2 = { ...st, cycleCount: 2, unlockedEndings: ['end_loop'] };
  assert.equal(isSecondCycleActive(stCycle2), true);
  assert.equal(
    getAvailableOptionalConvos(epSc.id, scDef.personId, stCycle2).some((x) => x.def.id === scDef.id),
    true
  );

  // Create & verify a promise lifecycle + memory greeting
  const promDef = OPTIONAL_CONVERSATIONS.find((c) => c.createsPromise?.id === 'prom_maren_archive')!;
  const promEp = EPISODES.find((e) => e.id === promDef.episodeId)!;
  const optRes = applyOptionalConversation(st, promEp, promDef);
  assert.equal(optRes.applied, true);
  assert.equal(optRes.promises.some((p) => p.id === 'prom_maren_archive' && p.status === 'active'), true);
  st = { ...st, ...optRes };

  // Resolving s2e4 decision updates promise and logs missed optional threads
  const s2e4 = EPISODES.find((e) => e.id === 's2e4')!;
  const decRes = applyDecisionToCharacters(st, s2e4, s2e4.choices[0]);
  const resolved = decRes.promises.find((p) => p.id === 'prom_maren_archive');
  assert.ok(resolved && (resolved.status === 'fulfilled' || resolved.status === 'broken'));
  const stAfterDec = { ...st, ...decRes };
  const greeting = getMemoryGreeting('maren', EPISODES[9], stAfterDec);
  assert.ok(greeting && greeting.kind === 'promise');

  // Statement challenge records contradiction cleanly and is duplicate-safe
  const stmt = WITNESS_STATEMENTS.find((s) => Boolean(s.contradictsEvidenceId))!;
  const ch1 = applyStatementChallenge(st, EPISODES[0], stmt);
  assert.equal(ch1.applied, true);
  assert.ok(ch1.discoveredContradictions.includes(stmt.id));
  const ch2 = applyStatementChallenge({ ...st, ...ch1 }, EPISODES[0], stmt);
  assert.equal(ch2.applied, false);

  // Legacy v1 save migration backfills saveSchemaVersion: 2 and characterStates from relations
  const migrated = normalizeGameState({
    playerName: 'Claudia',
    currentEpisodeIndex: 2,
    relations: { voss: 72, maren: 41 },
  });
  assert.equal(migrated.saveSchemaVersion, 2);
  assert.equal(migrated.cycleCount, 1);
  assert.equal(migrated.characterStates?.voss.trust, 72);
  assert.equal(migrated.characterStates?.maren.trust, 41);
  const exported = exportSaveCode({ ...stAfterDec, discoveredContradictions: ch1.discoveredContradictions });
  assert.ok(exported.includes('"version": 2'));
  const reimported = parseImportedSave(exported);
  assert.equal(reimported.ok, true);
  if (reimported.ok) {
    assert.ok(reimported.state.discoveredContradictions?.includes(stmt.id));
    assert.equal(reimported.state.promises?.length, stAfterDec.promises?.length);
  }
});

test('SignalOS 2.0 data integrity & canonical cross-references', () => {
  const evIds = new Set(EVIDENCE_NODES.map((e) => e.id));
  const tlIds = new Set(TIMELINE_EVENTS.map((t) => t.id));
  const personIds = new Set(PEOPLE.map((p) => p.id));
  const dirSet = new Set<string>(VFS_DIRECTORIES);

  assert.equal(SIGNAL_OS_APPS.length, 13);
  assert.equal(new Set(SIGNAL_OS_APPS.map((a) => a.id)).size, 13);

  const fileIds = new Set<string>();
  for (const f of SIGNAL_OS_FILES) {
    assert.equal(fileIds.has(f.id), false, `Duplicate virtual file id: ${f.id}`);
    fileIds.add(f.id);
    assert.equal(dirSet.has(f.dir), true, `Unknown VFS dir ${f.dir} on ${f.id}`);
    if (f.linkedEvidenceId) {
      assert.equal(evIds.has(f.linkedEvidenceId), true, `Bad linkedEvidenceId ${f.linkedEvidenceId} on ${f.id}`);
    }
    if (f.linkedTimelineId) {
      assert.equal(tlIds.has(f.linkedTimelineId), true, `Bad linkedTimelineId ${f.linkedTimelineId} on ${f.id}`);
    }
  }

  assert.equal(new Set(CLASSIFIED_ARCHIVE_RECORDS.map((r) => r.id)).size, CLASSIFIED_ARCHIVE_RECORDS.length);
  for (const r of CLASSIFIED_ARCHIVE_RECORDS) {
    if (r.linkedEvidenceId) {
      assert.equal(evIds.has(r.linkedEvidenceId), true, `Bad archive evidence ${r.linkedEvidenceId}`);
    }
  }

  assert.equal(new Set(SIGNAL_OS_MESSAGES.map((m) => m.id)).size, SIGNAL_OS_MESSAGES.length);
  for (const m of SIGNAL_OS_MESSAGES) {
    assert.ok(
      personIds.has(m.fromId) || m.fromId === 'anonymous' || m.fromId === 'system',
      `Unknown message sender ${m.fromId}`
    );
  }

  assert.equal(AUDIO_LAB_TRACKS.length, 5);
  assert.equal(PHOTO_LAB_CASES.length, 4);
  assert.ok(SCANNER_FREQUENCIES.some((s) => s.freq === 86.6));
  assert.equal(NETWORK_NODES.length, 9);
  assert.equal(RECOVERY_CASES.length, 4);
  assert.equal(SURVEILLANCE_FEEDS.length, 5);
});

test('SignalOS 2.0 clearance progression, fictional auth codes & era themes', () => {
  const s0 = createInitialGameState('Jonas');
  assert.equal(computeClearanceLevel(s0), 'guest');

  // Fictional auth codes validate cleanly and reject unknown inputs
  assert.equal(validateFictionalAuthCode('0212-IRON').grants, 'investigator');
  assert.equal(validateFictionalAuthCode('warden 33').grants, 'operator');
  assert.equal(validateFictionalAuthCode('zero-beat').grants, 'admin');
  assert.equal(validateFictionalAuthCode('ORIGIN-1920').grants, 'classified');
  assert.equal(validateFictionalAuthCode('not-a-real-key').ok, false);

  const sInv = {
    ...s0,
    signalOs: { ...getSignalOsState(s0), unlockedClearanceCodes: ['0212-IRON'] },
  };
  assert.equal(computeClearanceLevel(sInv), 'investigator');

  const sCls = {
    ...s0,
    signalOs: { ...getSignalOsState(s0), unlockedClearanceCodes: ['ORIGIN-1920'] },
  };
  assert.equal(computeClearanceLevel(sCls), 'classified');

  // Auto theme adapts to episode year / echo state
  const ep1986 = EPISODES.find((e) => e.year === 1986)!;
  const ep2019 = EPISODES.find((e) => e.year === 2019)!;
  assert.equal(resolveOsTheme(s0, ep1986), '1986_classic');
  assert.equal(resolveOsTheme(s0, ep2019), '2019_archive');
  const sForced2052 = {
    ...s0,
    signalOs: {
      ...getSignalOsState(s0),
      settings: { ...getSignalOsState(s0).settings, theme: '2052_recovery' as const },
    },
  };
  assert.equal(resolveOsTheme(sForced2052, ep1986), '2052_recovery');
});

test('SignalOS 2.0 VFS filtering, Terminal 2.0 commands & autocomplete', () => {
  const s0 = createInitialGameState('Martha');
  const ep0 = EPISODES[0];

  // Hidden .ECHO_000 files stay hidden without showHidden / Second Cycle
  const defaultFiles = getVisibleFiles(s0);
  assert.equal(defaultFiles.some((x) => x.file.dir === '/SIGNAL_OS/.ECHO_000'), false);

  // Deleted trash files appear in TRASH filter
  const trashFiles = getVisibleFiles(s0, { dir: 'TRASH' });
  assert.ok(trashFiles.length > 0);
  assert.ok(trashFiles.every((x) => x.deleted));

  // Terminal 2.0 navigation, auth, app launch, legacy compatibility & autocomplete
  const pwdRes = evaluateTerminalCommand({
    raw: 'pwd',
    state: s0,
    episode: ep0,
    routeId: 'OBSERVER',
    puzzleDifficulty: 'standard',
    cwd: '/SIGNAL_OS',
  });
  assert.ok(pwdRes.reply.includes('/SIGNAL_OS'));

  const cdRes = evaluateTerminalCommand({
    raw: 'cd SYSTEM',
    state: s0,
    episode: ep0,
    routeId: 'OBSERVER',
    puzzleDifficulty: 'standard',
    cwd: '/SIGNAL_OS',
  });
  assert.equal(cdRes.newCwd, '/SIGNAL_OS/SYSTEM');

  const authRes = evaluateTerminalCommand({
    raw: 'auth 0212-IRON',
    state: s0,
    episode: ep0,
    routeId: 'OBSERVER',
    puzzleDifficulty: 'standard',
  });
  assert.equal(authRes.grantAuthCode, '0212-IRON');

  const openRes = evaluateTerminalCommand({
    raw: 'open photo',
    state: s0,
    episode: ep0,
    routeId: 'OBSERVER',
    puzzleDifficulty: 'standard',
  });
  assert.equal(openRes.action, 'open_app');
  assert.equal(openRes.openAppId, 'photo');

  const freqRes = evaluateTerminalCommand({
    raw: 'freq 86.6',
    state: s0,
    episode: ep0,
    routeId: 'OBSERVER',
    puzzleDifficulty: 'standard',
  });
  assert.ok(freqRes.reply.length > 10);

  const ac = getTerminalAutocomplete('open ph', s0, '/SIGNAL_OS');
  assert.ok(ac.some((c) => c.toLowerCase().includes('photo')));
});

test('SignalOS 2.0 Audio Lab solver, Temporal Logbook spoiler safety & legacy save migration', () => {
  // All 5 Audio Forensics tracks solve cleanly with their canonical target settings
  for (const track of AUDIO_LAB_TRACKS) {
    const ok = checkAudioTrackSolution(track, {
      reversed: Boolean(track.solution.reverse),
      band: track.solution.band ?? 'all',
      channel: track.solution.channel ?? 'stereo',
      noiseReduction: track.solution.minNoiseReduction ?? 0,
      speed: track.solution.speedMax ?? 1,
    });
    assert.equal(ok, true, `Canonical solution failed for audio track ${track.id}`);
  }

  // Temporal Logbook never leaks uncollected future timeline entries
  const fresh = createInitialGameState('Ulrich');
  const freshLog = getTemporalLogEntries(fresh);
  const unlockedSet = new Set(fresh.unlockedTimeline);
  for (const row of freshLog) {
    if (row.id.startsWith('tl_')) {
      assert.equal(unlockedSet.has(row.id.slice(3)), true, `Leaked locked timeline entry ${row.id}`);
    }
  }

  // Second Cycle GhostMail messages stay hidden on first cycle
  const cycle1Msgs = getAvailableMessages(fresh);
  assert.equal(cycle1Msgs.some((m) => Boolean(m.requiresSecondCycle)), false);

  // Legacy v1 save migration backfills valid signalOs state & survives export/import
  const migrated = normalizeGameState({
    playerName: 'Hannah',
    currentEpisodeIndex: 1,
    relations: { voss: 50 },
  });
  assert.ok(migrated.signalOs);
  assert.equal(migrated.signalOs?.cwd, '/SIGNAL_OS');
  assert.equal(migrated.signalOs?.settings.theme, 'auto');

  const customState = {
    ...migrated,
    signalOs: {
      ...getSignalOsState(migrated),
      unlockedClearanceCodes: ['0212-IRON'],
      recoveredFileIds: ['rec_01'],
      loggedAnomalies: ['anom_clock_2333'],
    },
  };
  const code = exportSaveCode(customState);
  const parsed = parseImportedSave(code);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.ok(parsed.state.signalOs?.unlockedClearanceCodes.includes('0212-IRON'));
    assert.ok(parsed.state.signalOs?.recoveredFileIds.includes('rec_01'));
    assert.ok(parsed.state.signalOs?.loggedAnomalies.includes('anom_clock_2333'));
  }
});

test('Psychological Immersion data integrity: anomalies, echoes, motifs, Observer Effect & dreams', () => {
  const evIds = new Set(EVIDENCE_NODES.map((e) => e.id));
  const personIds = new Set(PEOPLE.map((p) => p.id));
  const motifIds = new Set(MOTIF_REGISTRY.map((m) => m.id));
  const obsIds = new Set(OBSERVER_EFFECT_STEPS.map((o) => o.id));

  assert.ok(ANOMALY_REGISTRY.length >= 20);
  const anomIds = new Set<string>();
  const coveredArchetypes = new Set<string>();
  for (const a of ANOMALY_REGISTRY) {
    assert.equal(anomIds.has(a.id), false, `Duplicate anomaly id ${a.id}`);
    anomIds.add(a.id);
    a.archetypes.forEach((arch) => coveredArchetypes.add(arch));
    if (a.linkedEvidenceId) {
      assert.equal(evIds.has(a.linkedEvidenceId), true, `Bad linkedEvidenceId on ${a.id}`);
    }
    for (const pid of a.relatedPeople) {
      assert.equal(personIds.has(pid), true, `Bad personId ${pid} on ${a.id}`);
    }
    for (const mid of a.motifIds ?? []) {
      assert.equal(motifIds.has(mid), true, `Bad motifId ${mid} on ${a.id}`);
    }
    if (a.observerClueId) {
      assert.equal(obsIds.has(a.observerClueId), true, `Bad observerClueId on ${a.id}`);
    }
    assert.ok(a.accessibleAltText.length > 8);
    assert.ok(a.audioCaption.length > 5);
  }
  for (const arch of ['forest', 'bunker', 'residential', 'powerplant', 'cave', 'hq', 'arcade']) {
    assert.equal(coveredArchetypes.has(arch), true, `Missing anomaly coverage for ${arch}`);
  }

  assert.equal(new Set(LOCATION_MEMORY_SHIFTS.map((m) => m.id)).size, LOCATION_MEMORY_SHIFTS.length);
  assert.equal(new Set(TEMPORAL_ECHO_REGISTRY.map((e) => e.id)).size, TEMPORAL_ECHO_REGISTRY.length);
  assert.equal(OBSERVER_EFFECT_STEPS.length, 8);
  assert.equal(PSYCH_SEQUENCES.length, 4);
  assert.ok(UNRELIABLE_RECORDS.length >= 5);
  for (const cm of CHARACTER_PSYCH_MOMENTS) {
    assert.equal(personIds.has(cm.personId), true);
  }
});

test('Psychological tension pacing (0..4), season escalation & accessibility preset caps', () => {
  const s1State = createInitialGameState('Jonas');
  const s1e1 = EPISODES[0];
  const tS1 = computePsychologicalTension(s1State, s1e1, 0, { psychIntensity: 'atmospheric' });
  assert.ok(tS1.level >= 0 && tS1.level <= 2, 'Season 1 must cap ambient tension <= 2');

  const s1Min = computePsychologicalTension(
    { ...s1State, stats: { ...s1State.stats, paradox: 80 } },
    s1e1,
    120,
    { psychIntensity: 'minimal' }
  );
  assert.ok(s1Min.level <= 1, 'Minimal intensity preset must cap tension <= 1');

  const s3e5 = EPISODES[14];
  const s3High = computePsychologicalTension(
    {
      ...s1State,
      currentEpisodeIndex: 14,
      stats: { ...s1State.stats, paradox: 70, fear: 40 },
      discoveredEvidence: EVIDENCE_NODES.slice(0, 10).map((e) => e.id),
      cycleCount: 2,
    },
    s3e5,
    60,
    { psychIntensity: 'intense' }
  );
  assert.ok(s3High.level >= 3 && s3High.level <= 4);

  // Reduced motion strictly disables shake, distortion & screen interference
  const effRm = getEffectivePsychSettings({
    psychIntensity: 'intense',
    reducedMotion: true,
    audioEnabled: true,
  });
  assert.equal(effRm.toggles.cameraShake, false);
  assert.equal(effRm.toggles.environmentalDistortions, false);
  assert.equal(effRm.toggles.screenInterference, false);
});

test('Atmosphere Director safety gate, cooldowns, one-time persistence & deterministic PRNG', () => {
  const baseGate = {
    activePuzzle: false,
    evidenceInspection: false,
    mandatoryDialogueChoice: false,
    activeArcadeGameplay: false,
    saving: false,
    loading: false,
    settingsOpen: false,
    transitioning: false,
    tabHidden: false,
    paused: false,
    sequenceActive: false,
  };
  assert.equal(evaluateSafetyGate(baseGate).allowed, true);
  assert.equal(evaluateSafetyGate({ ...baseGate, activePuzzle: true }).allowed, false);
  assert.equal(evaluateSafetyGate({ ...baseGate, activeArcadeGameplay: true }).allowed, false);
  assert.equal(evaluateSafetyGate({ ...baseGate, evidenceInspection: true }).allowed, false);
  assert.equal(evaluateSafetyGate({ ...baseGate, mandatoryDialogueChoice: true }).allowed, false);
  assert.equal(evaluateSafetyGate({ ...baseGate, tabHidden: true }).allowed, false);
  assert.equal(evaluateSafetyGate({ ...baseGate, saving: true }).allowed, false);

  // One-time anomaly cannot re-trigger after firing; repeatable respects cooldown
  const epS2 = EPISODES[6];
  const st = {
    ...createInitialGameState('Martha'),
    currentEpisodeIndex: 6,
    stats: { trust: 50, fear: 25, evidence: 30, paradox: 30 },
  };
  const oneTime = ANOMALY_REGISTRY.find((a) => !a.repeatable && a.id === 'an_bunker_observer_reel')!;
  const now = 1_000_000;
  const afterOne = {
    ...st,
    psychological: recordTriggeredAnomaly(
      getPsychologicalState(st),
      oneTime,
      epS2,
      'bunker',
      now
    ),
  };
  const eligAfter = getAnomalyEligibilityList(afterOne, epS2, 'bunker', {}, now + 999_999);
  const oneRow = eligAfter.find((r) => r.anomaly.id === oneTime.id)!;
  assert.equal(oneRow.eligible, false);
  assert.ok(oneRow.reason?.includes('One-time'));

  const rep = ANOMALY_REGISTRY.find((a) => a.repeatable && a.id === 'an_forest_silhouette')!;
  const afterRep = {
    ...st,
    psychological: recordTriggeredAnomaly(getPsychologicalState(st), rep, EPISODES[0], 'forest', now),
  };
  const duringCd = getAnomalyEligibilityList(afterRep, EPISODES[0], 'forest', {}, now + 10_000)
    .find((r) => r.anomaly.id === rep.id)!;
  assert.equal(duringCd.eligible, false);
  assert.ok(duringCd.cooldownRemainingMs > 0);

  // Deterministic PRNG produces reproducible sequence & selection
  assert.equal(deterministicRand(198633, 7), deterministicRand(198633, 7));
  const pickA = selectNextAtmosphericEvent({
    state: st,
    episode: epS2,
    archetype: 'bunker',
    nowMs: now,
    seedStep: 4,
  });
  const pickB = selectNextAtmosphericEvent({
    state: st,
    episode: epS2,
    archetype: 'bunker',
    nowMs: now,
    seedStep: 4,
  });
  assert.deepEqual(pickA?.kind, pickB?.kind);
});

test('Environmental memory return visits, Observer Effect progression, SignalOS sync & motifs', () => {
  let psych = createInitialPsychologicalState();
  const ep = EPISODES[0];
  const v1 = recordLocationVisit(psych, 'loc_forest', 'forest', ep);
  assert.equal(v1.next.locationMemory.loc_forest.visits, 1);
  assert.equal(v1.surfacedShift, null, 'First visit should not report a return-visit shift');

  const v2 = recordLocationVisit(v1.next, 'loc_forest', 'forest', ep);
  assert.equal(v2.next.locationMemory.loc_forest.visits, 2);
  assert.ok(v2.surfacedShift !== null, 'Second visit should surface an authored shift');
  psych = v2.next;

  // Investigate anomalies & cross-sync SignalOS phantom UID 0000 to unlock Observer synthesis
  const aForest = ANOMALY_REGISTRY.find((a) => a.id === 'an_forest_silhouette')!;
  const aPhoto = ANOMALY_REGISTRY.find((a) => a.id === 'an_res_photo_figure')!;
  const aReel = ANOMALY_REGISTRY.find((a) => a.id === 'an_bunker_observer_reel')!;
  psych = applyAnomalyInvestigationAction(psych, aForest, 'photograph', ep, 'forest').next;
  psych = applyAnomalyInvestigationAction(psych, aPhoto, 'observe', ep, 'residential').next;
  psych = applyAnomalyInvestigationAction(psych, aReel, 'record', EPISODES[6], 'bunker').next;
  const sosSync = registerSignalOsKernelAnomaly(
    psych,
    'anom_old_user',
    'Phantom Account Flicker',
    'UID 0000 active',
    ep
  );
  assert.equal(sosSync.unlockedObserver, true);
  psych = sosSync.next;
  assert.equal(canUnlockObserverSynthesis(psych), true);

  // Motifs escalate smoothly across stages without premature revelation
  const m33 = MOTIF_REGISTRY.find((m) => m.id === 'motif_33')!;
  const earlyState = createInitialGameState('Claudia');
  assert.equal(getMotifProgressionStage(m33, earlyState), 1);
  const lateState = {
    ...earlyState,
    currentEpisodeIndex: 12,
    discoveredEvidence: ['ev_tunnel_log'],
  };
  assert.equal(getMotifProgressionStage(m33, lateState), 3);

  // Character Intelligence timeline boundary respected on 2052 anomaly reaction
  const voss1986 = getCharacterReactionToAnomaly('voss', 'an_bunker_timestamp_2052', 1986);
  assert.ok(voss1986 && voss1986.skeptical === true);
});

test('Psychological Immersion legacy save migration & export/import round-trip', () => {
  const migrated = normalizeGameState({
    playerName: 'Noah',
    currentEpisodeIndex: 3,
    relations: { maren: 64 },
  });
  assert.ok(migrated.psychological);
  assert.equal(migrated.psychological?.observerStage, 0);
  assert.equal(migrated.psychological?.debugSeed, 198633);

  const enriched = {
    ...migrated,
    psychological: {
      ...getPsychologicalState(migrated),
      observerCluesFound: ['obs_1_forest', 'obs_4_signalos_uid0'],
      seenSequenceIds: ['seq_familiar_room'],
      debugSeed: 4242,
    },
  };
  const exported = exportSaveCode(enriched);
  const parsed = parseImportedSave(exported);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.state.psychological?.observerStage, 2);
    assert.ok(parsed.state.psychological?.seenSequenceIds.includes('seq_familiar_room'));
    assert.equal(parsed.state.psychological?.debugSeed, 4242);
  }
});

test('Second Cycle data coverage: all 15 episodes have ghost notes, season briefs & foresight statuses', () => {
  for (const ep of EPISODES) {
    assert.ok(
      typeof SECOND_CYCLE_GHOST_NOTES[ep.id] === 'string' && SECOND_CYCLE_GHOST_NOTES[ep.id].length > 10,
      `Missing Second Cycle ghost note for ${ep.id}`
    );
  }
  assert.ok(SECOND_CYCLE_SEASON_BRIEFS[1].note.length > 10);
  assert.ok(SECOND_CYCLE_SEASON_BRIEFS[2].note.length > 10);
  assert.ok(SECOND_CYCLE_SEASON_BRIEFS[3].note.length > 10);

  assert.equal(toRomanCycle(1), 'I');
  assert.equal(toRomanCycle(2), 'II');
  assert.equal(toRomanCycle(6), 'VI');

  const st1 = createInitialGameState('Jonas');
  assert.equal(getCycleTierInfo(st1).isSecondCycle, false);

  const st2 = { ...st1, cycleCount: 2, unlockedEndings: ['end_quiet_band'] };
  assert.equal(getCycleTierInfo(st2).isSecondCycle, true);
  assert.equal(getCycleTierInfo(st2).allEndingsUnlocked, false);

  const stAll = { ...st2, unlockedEndings: ENDINGS.map((e) => e.id) };
  assert.equal(getCycleTierInfo(stAll).allEndingsUnlocked, true);

  const stBranch = {
    ...st2,
    episodeDecisions: { s1e1: 'c_s1e1_answer' },
    visitedChoiceIds: ['c_s1e1_answer', 'c_s1e1_maren'],
  };
  assert.equal(getForesightChoiceStatus('s1e1', 'c_s1e1_answer', stBranch), 'current');
  assert.equal(getForesightChoiceStatus('s1e1', 'c_s1e1_maren', stBranch), 'prior_cycle');
  assert.equal(getForesightChoiceStatus('s1e1', 'c_s1e1_quiet', stBranch), 'unexplored');
});

test('Second Cycle carryover engine: cycle increment, strict reset & selective SignalOS / Anomaly perks', () => {
  const base = createInitialGameState('Maren');
  const aForest = ANOMALY_REGISTRY.find((a) => a.id === 'an_forest_silhouette')!;
  const psychInvestigated = applyAnomalyInvestigationAction(
    getPsychologicalState(base),
    aForest,
    'photograph',
    EPISODES[0],
    'forest'
  ).next;

  const finishedPrior = {
    ...base,
    currentEpisodeIndex: 14,
    completedEpisodes: EPISODES.map((e) => e.id),
    episodeDecisions: { s1e1: 'c_s1e1_answer', s3e5: 'c_s3e5_quiet' },
    visitedChoiceIds: ['c_s1e1_answer', 'c_s3e5_quiet'],
    unlockedEndings: ['end_quiet_band'],
    unlockedAchievements: ['ach_first_clue', 'ach_ending'],
    unlockedArcadeSecrets: ['sec_arcade_any'],
    arcade: { ...base.arcade, cabinet09Unlocked: true },
    signalOs: {
      ...getSignalOsState(base),
      unlockedClearanceCodes: ['0212-IRON'],
      recoveredFileIds: ['rec_01'],
      repliedMessages: { msg_01: 'reply_01' },
    },
    psychological: {
      ...psychInvestigated,
      observerCluesFound: ['obs_1_forest', 'obs_4_signalos_uid0'],
      seenMotifIds: ['motif_33'],
    },
  };

  // Perks ON: carries SignalOS clearance + Anomaly log while resetting episode progress
  const nextCarry = buildNewCycleState(finishedPrior, 'Maren', {
    retainSignalOs: true,
    retainAnomalies: true,
    foresightBadges: true,
  });
  assert.equal(nextCarry.cycleCount, 2);
  assert.equal(nextCarry.completedEpisodes.length, 0);
  assert.deepEqual(nextCarry.episodeDecisions, {});
  assert.ok(nextCarry.unlockedEndings.includes('end_quiet_band'));
  assert.ok(nextCarry.visitedChoiceIds.includes('c_s1e1_answer'));
  assert.equal(nextCarry.arcade.cabinet09Unlocked, true);
  assert.ok(nextCarry.signalOs?.unlockedClearanceCodes.includes('0212-IRON'));
  assert.ok(nextCarry.signalOs?.recoveredFileIds.includes('rec_01'));
  assert.equal(Object.keys(nextCarry.signalOs?.repliedMessages ?? {}).length, 0);
  assert.ok(nextCarry.psychological?.observerCluesFound.includes('obs_1_forest'));
  assert.ok(nextCarry.psychological?.anomalyJournal[aForest.id]);
  assert.equal(nextCarry.psychological?.observerStage, 2);

  // Perks OFF: isolates both SignalOS and Psychological log cleanly
  const nextClean = buildNewCycleState(finishedPrior, 'Maren', {
    retainSignalOs: false,
    retainAnomalies: false,
    foresightBadges: false,
  });
  assert.equal(nextClean.cycleCount, 2);
  assert.equal(nextClean.signalOs?.unlockedClearanceCodes.length, 0);
  assert.equal(nextClean.psychological?.observerCluesFound.length, 0);
  assert.equal(nextClean.secondCyclePerks?.foresightBadges, false);
});

test('Final Transmission metrics, cycleHistory log, 6/6 Master Coda & Case Dossier', () => {
  const st = createInitialGameState('Hannah');
  const populated = {
    ...st,
    cycleCount: 2,
    completedEpisodes: EPISODES.map((e) => e.id),
    visitedChoiceIds: ['c_s1e1_answer', 'c_s1e1_maren', 'c_s3e5_quiet'],
    unlockedEndings: ENDINGS.map((e) => e.id),
    confirmedTheories: THEORIES.slice(0, 4).map((t) => t.id),
    arcade: { ...st.arcade, cabinet09Unlocked: true },
    psychological: {
      ...getPsychologicalState(st),
      observerCluesFound: ['obs_1_forest', 'obs_2_photo', 'obs_3_clock'],
    },
  };

  const route = computeRoute(populated).id;
  const casePct = computeCaseResolution(populated);
  const entry1 = createCycleArchiveEntry(populated, 'end_quiet_band', route, casePct);
  const entry2 = createCycleArchiveEntry(populated, 'end_true_origin', route, casePct);
  let hist = appendCycleArchiveEntry([], entry1);
  hist = appendCycleArchiveEntry(hist, entry1); // dedupe same cycle+ending
  hist = appendCycleArchiveEntry(hist, entry2);
  assert.equal(hist.length, 2);

  const metrics = computeCompletionMetrics(populated);
  assert.equal(metrics.episodesPct, 100);
  assert.equal(metrics.endingsCount, ENDINGS.length);
  assert.equal(metrics.cabinet09Unlocked, true);
  assert.equal(metrics.observerCluesCount, 3);
  assert.ok(metrics.overallMasteryPct >= 50 && metrics.overallMasteryPct <= 100);

  const card = buildShareableTransmissionCard(populated, 'end_true_origin', route, casePct);
  assert.ok(card.includes('FINAL TRANSMISSION'));
  assert.ok(card.includes('MASTER ARCHIVIST'));
  assert.ok(MASTER_ARCHIVE_CODA.code.includes('06 / 06'));

  const dossier = buildCaseDossierReport(populated, 'end_true_origin');
  assert.ok(dossier.includes('Observer Effect: 3 / 8 clues'));
  assert.ok(dossier.includes('Cabinet 09: UNLOCKED'));
});

test('Second Cycle & Final Transmission save migration and export/import round-trip', () => {
  const legacy = normalizeGameState({
    playerName: 'Jonas',
    unlockedEndings: ['end_quiet_band'],
  });
  assert.deepEqual(legacy.cycleHistory, []);
  assert.deepEqual(legacy.secondCyclePerks, DEFAULT_SECOND_CYCLE_PERKS);

  const entry = createCycleArchiveEntry(legacy, 'end_quiet_band', 'OBSERVER', 64);
  const withHistory = {
    ...legacy,
    cycleCount: 2,
    cycleHistory: appendCycleArchiveEntry(legacy.cycleHistory, entry),
    secondCyclePerks: {
      retainSignalOs: true,
      retainAnomalies: false,
      foresightBadges: true,
    },
  };
  const code = exportSaveCode(withHistory);
  const parsed = parseImportedSave(code);
  assert.equal(parsed.ok, true);
  if (parsed.ok) {
    assert.equal(parsed.state.cycleCount, 2);
    assert.equal(parsed.state.cycleHistory?.length, 1);
    assert.equal(parsed.state.cycleHistory?.[0]?.endingId, 'end_quiet_band');
    assert.equal(parsed.state.secondCyclePerks?.retainSignalOs, true);
    assert.equal(parsed.state.secondCyclePerks?.retainAnomalies, false);
  }
});

test('Achievements catalog, clearance ranks, live progress, and retroactive badge evaluation', () => {
  const ids = new Set(ACHIEVEMENTS.map((a) => a.id));
  assert.equal(ids.size, ACHIEVEMENTS.length);
  assert.ok(ACHIEVEMENTS.length >= 22);
  for (const a of ACHIEVEMENTS) {
    assert.ok(a.code.length >= 5);
    assert.ok(a.points >= 15);
    assert.ok(a.hint.length >= 10);
    assert.ok(a.rewardNote.length >= 10);
  }

  const base = createInitialGameState('Hannah');
  const startSummary = computeAchievementSummary(base);
  assert.equal(startSummary.rank.level, 1);
  assert.equal(startSummary.earnedPoints, 0);

  const partial = {
    ...base,
    tunedFrequencies: ['st_862_weather', 'st_866_carrier', 'st_871_morse'],
    arcade: { ...base.arcade, cabinet09Symbols: ['maze', 'runner'] as ('maze' | 'runner')[] },
  };
  const radioProg = getAchievementProgress('ach_radio_scanner', partial);
  assert.equal(radioProg.current, 3);
  assert.equal(radioProg.target, 5);
  assert.equal(radioProg.pct, 60);

  const partialSummary = computeAchievementSummary(partial);
  assert.ok(partialSummary.spotlightLocked.some((item) => item.def.id === 'ach_cab09_driver'));

  const mastered = {
    ...base,
    tunedFrequencies: ['st_862_weather', 'st_866_carrier', 'st_871_morse', 'st_875_emil', 'st_880_arcade'],
    confirmedTheories: THEORIES.map((t) => t.id),
    completedMissions: SIDE_MISSIONS.map((m) => m.id),
    unlockedEndings: ENDINGS.map((e) => e.id),
    arcade: { ...base.arcade, gamesPlayed: 5, mazeMaxStage: 3, cabinet09Unlocked: true },
  };
  const evaluated = evaluateSatisfiedAchievements(mastered);
  assert.ok(evaluated.includes('ach_radio_scanner'));
  assert.ok(evaluated.includes('ach_evidence_web'));
  assert.ok(evaluated.includes('ach_all_missions'));
  assert.ok(evaluated.includes('ach_cab09_driver'));
  assert.ok(evaluated.includes('ach_all_endings'));

  const highSummary = computeAchievementSummary({ ...mastered, unlockedAchievements: evaluated });
  assert.ok(highSummary.rank.level >= 4);
  assert.ok(highSummary.earnedPoints >= 350);
});

test('Historical telemetry range resolution, multi-day aggregation, and compact cloud save payload', () => {
  const fixedNow = Date.UTC(2026, 11, 12, 12, 0, 0);
  const b7 = resolveRangeBounds('7d', '', '', fixedNow);
  assert.equal(b7.overlapsNow, true);
  assert.equal(Math.round((b7.endMs - b7.startMs) / 86_400_000), 7);
  assert.equal(getDefaultGranularityForRange('7d', b7.startMs, b7.endMs), 'daily');

  const bAll = resolveRangeBounds('all', '', '', fixedNow);
  assert.equal(bAll.startMs, 0);
  assert.equal(getDefaultGranularityForRange('all', bAll.startMs, bAll.endMs), 'weekly');

  const bPast = resolveRangeBounds('custom', '2026-11-10', '2026-11-01', fixedNow);
  assert.ok(bPast.startMs <= bPast.endMs, 'Swapped custom dates should auto-order');
  assert.equal(bPast.overlapsNow, false);

  const day1 = Date.UTC(2026, 10, 3, 14, 0, 0);
  const day2 = Date.UTC(2026, 10, 5, 18, 0, 0);
  const sampleRows = [
    {
      id: 'e1',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'session_start',
      episodeId: 's1e1',
      detail: '',
      deviceType: 'mobile',
      referrerHost: 'share.s1e2',
      cycle: 1,
      createdAtMs: day1,
    },
    {
      id: 'e2',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'funnel_step',
      episodeId: 's1e1',
      detail: 'landing_viewed:hero',
      deviceType: 'mobile',
      referrerHost: 'share.s1e2',
      cycle: 1,
      createdAtMs: day1 + 1000,
    },
    {
      id: 'e3',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'episode_start',
      episodeId: 's1e1',
      detail: '',
      deviceType: 'mobile',
      referrerHost: 'share.s1e2',
      cycle: 1,
      createdAtMs: day1 + 2000,
    },
    {
      id: 'e4',
      visitorId: 'v1',
      sessionId: 's1',
      eventType: 'puzzle_solved',
      episodeId: 's1e1',
      detail: 'p1_radio',
      deviceType: 'mobile',
      referrerHost: 'share.s1e2',
      cycle: 1,
      createdAtMs: day1 + 45_000,
    },
    {
      id: 'e5',
      visitorId: 'v1',
      sessionId: 's2',
      eventType: 'episode_share',
      episodeId: 's1e2',
      detail: 'download:square:shielded',
      deviceType: 'desktop',
      referrerHost: 'direct',
      cycle: 1,
      createdAtMs: day2,
    },
  ];

  const agg = aggregateCloudTelemetry(sampleRows, [
    { countryCode: 'KE', countryName: 'Kenya', city: 'Nairobi', episodeId: 's1e1', createdAtMs: day1 },
  ]);
  assert.equal(agg.uniqueVisitors, 1);
  assert.equal(agg.returningVisitors, 1);
  assert.equal(agg.uniqueSessions, 2);
  assert.equal(agg.directSolves, 1);
  assert.equal(agg.totalShares, 1);
  assert.equal(agg.sharesByEpisode.s1e2, 1);
  assert.equal(agg.shareMethods.download, 1);
  assert.equal(agg.sharedEpReferrals.s1e2, 1);
  assert.equal(agg.acquisitionFunnel.byChannel.shared.landingViewed, 1);
  assert.equal(agg.acquisitionFunnel.byChannel.shared.puzzle1Solved, 1);

  const series = buildHistoricalActivitySeries({
    granularity: 'daily',
    bounds: bPast,
    cloudRows: sampleRows,
    expressDaily: [
      { date: '2026-11-04', httpHits: 999, sessions: 50, puzzlesSolved: 10, endingsReached: 2 },
    ],
  });
  assert.ok(series.length >= 10);
  const nov4 = series.find((b) => b.label === '11-04');
  assert.equal(nov4?.primary, 0, 'Past custom window must not mix in live Express counters');

  const base = createInitialGameState('Hannah');
  const withCheckpoints = {
    ...base,
    checkpoints: { s1e1: base, s1e2: base },
  };
  const compactJson = buildCompactCloudPayloadJson(withCheckpoints);
  assert.ok(compactJson.length >= 10 && compactJson.length <= 290_000);
  const reparsed = parseImportedSave(compactJson);
  assert.equal(reparsed.ok, true);
  if (reparsed.ok) {
    assert.equal(reparsed.state.playerName, 'Hannah');
    assert.deepEqual(reparsed.state.checkpoints, {});
  }
});

test('Landing page geography helpers, region breakdown, Homepage -> Play conversion & mergeLandingGeo', () => {
  assert.equal(getMacroRegion('KE'), 'Africa');
  assert.equal(getMacroRegion('US'), 'North America');
  assert.equal(getMacroRegion('DE'), 'Europe');
  assert.equal(getMacroRegion('XX'), 'Global');

  assert.equal(resolveReadableRegion('CA', 'US'), 'California');
  assert.equal(resolveReadableRegion('ON', 'CA'), 'Ontario');
  assert.equal(resolveReadableRegion('ENG', 'GB'), 'England');
  assert.equal(resolveReadableRegion('Bavaria', 'DE'), 'Bavaria');
  assert.equal(resolveReadableRegion('42', 'KE', 'Nairobi Area'), 'Nairobi Area');

  assert.equal(
    formatRegionKey({ region: 'California', countryCode: 'US', countryName: 'United States' }),
    'California, US',
  );
  assert.equal(
    formatGeoLocationLine({ city: 'Nairobi', region: 'Nairobi Area', countryCode: 'KE' }),
    'Nairobi, Nairobi Area, KE',
  );
  assert.equal(
    formatGeoLocationLine({ city: 'Berlin', region: 'Berlin', countryCode: 'DE' }),
    'Berlin, DE',
  );

  const now = Date.parse('2026-12-10T10:00:00.000Z');
  const landingRows = [
    {
      id: 'l1',
      visitorId: 'va',
      sessionId: 'sa',
      eventType: 'funnel_step',
      episodeId: 's1e1',
      detail: 'landing_viewed:direct',
      deviceType: 'desktop',
      referrerHost: 'direct',
      cycle: 1,
      countryCode: 'US',
      countryName: 'United States',
      region: 'California',
      city: 'Los Angeles',
      macroRegion: 'North America',
      surface: 'landing' as const,
      createdAtMs: now,
    },
    {
      id: 'l2',
      visitorId: 'va',
      sessionId: 'sa',
      eventType: 'funnel_step',
      episodeId: 's1e1',
      detail: 'instant_play:home',
      deviceType: 'desktop',
      referrerHost: 'direct',
      cycle: 1,
      countryCode: 'US',
      countryName: 'United States',
      region: 'California',
      city: 'Los Angeles',
      macroRegion: 'North America',
      surface: 'landing' as const,
      createdAtMs: now + 3000,
    },
    {
      id: 'l3',
      visitorId: 'vb',
      sessionId: 'sb',
      eventType: 'funnel_step',
      episodeId: 's1e1',
      detail: 'landing_viewed:direct',
      deviceType: 'mobile',
      referrerHost: 'direct',
      cycle: 1,
      countryCode: 'KE',
      countryName: 'Kenya',
      region: 'Nairobi Area',
      city: 'Nairobi',
      macroRegion: 'Africa',
      surface: 'landing' as const,
      createdAtMs: now + 5000,
    },
    {
      id: 'l4',
      visitorId: 'vc',
      sessionId: 'sc',
      eventType: 'session_start',
      episodeId: 's1e1',
      detail: 'resume',
      deviceType: 'desktop',
      referrerHost: 'direct',
      cycle: 1,
      countryCode: 'DE',
      countryName: 'Germany',
      region: 'Berlin',
      city: 'Berlin',
      macroRegion: 'Europe',
      surface: 'game' as const,
      createdAtMs: now + 7000,
    },
  ];

  const agg = aggregateCloudTelemetry(landingRows, []);
  assert.equal(agg.landingGeo.totalLandingVisits, 2);
  assert.equal(agg.landingGeo.countries['United States'], 1);
  assert.equal(agg.landingGeo.countries['Kenya'], 1);
  assert.equal(agg.landingGeo.countries['Germany'], undefined);
  assert.equal(agg.landingGeo.regions['California, US'], 1);
  assert.equal(agg.landingGeo.regions['Nairobi Area, KE'], 1);
  assert.equal(agg.landingGeo.macroRegions['North America'], 1);
  assert.equal(agg.landingGeo.macroRegions['Africa'], 1);

  const caConv = agg.landingGeo.conversionByRegion.find((r) => r.label === 'California, US');
  assert.ok(caConv);
  assert.equal(caConv.visits, 1);
  assert.equal(caConv.plays, 1);
  assert.equal(caConv.convertPct, 100);

  const keConv = agg.landingGeo.conversionByRegion.find((r) => r.label === 'Nairobi Area, KE');
  assert.ok(keConv);
  assert.equal(keConv.visits, 1);
  assert.equal(keConv.plays, 0);
  assert.equal(keConv.convertPct, 0);

  const merged = mergeLandingGeo(agg.landingGeo, {
    totalLandingVisits: 4,
    countries: { Kenya: 3, Japan: 1 },
    regions: { 'Nairobi Area, KE': 3, 'Tokyo, JP': 1 },
    cities: { 'Nairobi, KE': 3 },
    macroRegions: { Africa: 3, 'Asia-Pacific': 1 },
    conversionByRegion: [
      { label: 'Nairobi Area, KE', visits: 3, plays: 2, convertPct: 66.7 },
    ],
    conversionByCountry: [
      { label: 'Kenya', visits: 3, plays: 2, convertPct: 66.7 },
    ],
  });
  assert.equal(merged.totalLandingVisits, 4);
  assert.equal(merged.countries.Kenya, 3);
  assert.equal(merged.countries.Japan, 1);
  assert.equal(merged.regions['Tokyo, JP'], 1);
  const keMerged = merged.conversionByRegion.find((r) => r.label === 'Nairobi Area, KE');
  assert.ok(keMerged);
  assert.equal(keMerged.visits, 3);
  assert.equal(keMerged.plays, 2);
  assert.equal(keMerged.convertPct, 66.7);

  // Historical published telemetry_events (lacking geo) correlated with legacy world_signals (city+country only)
  const histT0 = Date.parse('2026-11-18T14:00:00.000Z');
  const histRows = [
    {
      id: 'h1',
      visitorId: 'hv1',
      sessionId: 'hs1',
      eventType: 'funnel_step',
      episodeId: 's1e1',
      detail: 'landing_viewed:direct',
      deviceType: 'mobile',
      referrerHost: 'direct',
      cycle: 1,
      createdAtMs: histT0,
    },
    {
      id: 'h2',
      visitorId: 'hv1',
      sessionId: 'hs1',
      eventType: 'episode_start',
      episodeId: 's1e1',
      detail: '',
      deviceType: 'mobile',
      referrerHost: 'direct',
      cycle: 1,
      createdAtMs: histT0 + 4000,
    },
    {
      id: 'h3',
      visitorId: 'hv2',
      sessionId: 'hs2',
      eventType: 'session_start',
      episodeId: 's1e1',
      detail: '',
      deviceType: 'desktop',
      referrerHost: 'direct',
      cycle: 1,
      countryCode: 'GB',
      countryName: 'United Kingdom',
      region: 'England',
      city: 'London',
      macroRegion: 'Europe',
      surface: 'game' as const,
      createdAtMs: histT0 + 900_000,
    },
  ];
  const histSignals = [
    {
      countryCode: 'US',
      countryName: 'United States',
      city: 'San Francisco',
      episodeId: 's1e1',
      createdAtMs: histT0 + 1800,
    },
    {
      countryCode: 'KE',
      countryName: 'Kenya',
      city: 'Nairobi',
      episodeId: 's1e1',
      createdAtMs: histT0 + 500_000,
    },
    {
      countryCode: 'KE',
      countryName: 'Kenya',
      city: 'Mombasa',
      episodeId: 's1e1',
      createdAtMs: histT0 + 600_000,
    },
  ];
  const histAgg = aggregateCloudTelemetry(histRows, histSignals);
  assert.equal(histAgg.regions['California, US'], 1, 'San Francisco world_signal must infer California, US');
  assert.equal(histAgg.countries.Kenya, 2, 'Unmatched historical world_signals must not clamp to 1');
  assert.equal(histAgg.regions['Nairobi Area, KE'], 1);
  assert.equal(histAgg.regions['Mombasa, KE'], 1);
  assert.equal(histAgg.landingGeo.regions['California, US'], 1);
  assert.equal(histAgg.sessionGeoById.hs1?.region, 'California');
  assert.equal(histAgg.sessionGeoById.hs1?.city, 'San Francisco');

  const relayNowMs = Date.parse('2026-12-12T12:00:00.000Z');
  const relayBeacons = [
    {
      countryCode: 'US',
      countryName: 'United States',
      city: 'San Francisco',
      lat: 37.8,
      lng: -122.4,
      episodeId: 's1e2',
      createdAtMs: relayNowMs - 14 * 86_400_000,
    },
    {
      countryCode: 'KE',
      countryName: 'Kenya',
      city: 'Nairobi',
      lat: -1.3,
      lng: 36.8,
      episodeId: 's1e1',
      createdAtMs: relayNowMs - 5 * 86_400_000,
    },
    {
      countryCode: 'DE',
      countryName: 'Germany',
      region: 'Berlin',
      city: 'Berlin',
      lat: 52.5,
      lng: 13.4,
      episodeId: 's2e1',
      createdAtMs: relayNowMs - 2 * 3_600_000,
    },
  ];
  const relayAll = buildGlobalRelayMapFromBeacons({
    expressNodes: [
      {
        id: 'DE_berlin_52.5_13.4',
        countryCode: 'DE',
        countryName: 'Germany',
        region: 'Berlin',
        city: 'Berlin',
        lat: 52.5,
        lng: 13.4,
        liveCount: 1,
        recentCount: 1,
        historicalCount: 1,
        topEpisode: 's2e1',
        lastSeenAt: new Date(relayNowMs - 10_000).toISOString(),
      },
    ],
    expressLiveCount: 1,
    beacons: relayBeacons,
    expressOk: true,
    cloudOk: true,
    range: 'all',
    nowMs: relayNowMs,
  });
  assert.equal(relayAll.nodes.length, 3, 'All-history relay map must include older launched regions');
  assert.equal(relayAll.countriesCount, 3);
  assert.equal(relayAll.liveCount, 1);
  assert.equal(relayAll.recentCount, 1);
  assert.equal(relayAll.historicalCount, 3);
  const sfRelay = relayAll.nodes.find((n) => n.city === 'San Francisco');
  const nboRelay = relayAll.nodes.find((n) => n.city === 'Nairobi');
  assert.equal(sfRelay?.region, 'California');
  assert.equal(sfRelay?.recentCount, 0);
  assert.equal(sfRelay?.historicalCount, 1);
  assert.equal(nboRelay?.region, 'Nairobi Area');

  const relay24h = buildGlobalRelayMapFromBeacons({
    expressNodes: [],
    expressLiveCount: 0,
    beacons: relayBeacons,
    cloudOk: true,
    range: '24h',
    nowMs: relayNowMs,
  });
  assert.equal(relay24h.nodes.length, 1, '24h window should only include nodes inside last 24h');
  assert.equal(relay24h.nodes[0].city, 'Berlin');
});

console.log(`\nAll ${passed} integrity & logic suites passed.`);
