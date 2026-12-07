import assert from 'node:assert/strict';
import { EPISODES } from '../src/data/episodes';
import {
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
  computeCaseResolution,
  computeRoute,
  createInitialGameState,
  exportSaveCode,
  normalizeGameState,
  parseImportedSave,
} from '../src/state/gameReducer';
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

console.log(`\nAll ${passed} integrity & logic suites passed.`);
