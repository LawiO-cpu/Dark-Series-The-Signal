import assert from 'node:assert/strict';
import {
  buildFallbackCanvasGradeFilter,
  getGraphicsRenderSpec,
  inferRoomWeather,
  resolveLightingProfile,
} from '../src/assets/3d/lighting/lightingDirector3D';
import {
  createBeveledBoxGeometry,
  createIrregularPuddleGeometry,
} from '../src/assets/3d/geometry/chamferedGeometry';
import { buildFacetedPineTree } from '../src/assets/3d/vegetation/facetedForest';
import { TypedDisposableRegistry, createTypedShaderMaterial } from '../src/assets/3d/core/threeTypes';
import { DREAM_BLUEPRINTS, getDreamBlueprint } from '../src/data/dreamSequences';
import {
  applyDreamChoice,
  applyDreamRadioFrequency,
  computeDreamRestorationTarget,
  createDreamSessionState,
  findNearestDreamInteractable,
  getDreamRadioSignalStrength,
  resolveDynamicDreamContext,
  stepDreamMovement,
  triggerDreamInteraction,
} from '../src/logic/dreamEngine';
import { normalizePsychologicalState } from '../src/logic/atmosphereDirector';
import { evaluateMenuProgression } from '../src/data/menuEnvironmentCatalog';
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
  MAX_FIELD_PHOTOS,
  checkAudioTrackSolution,
  computeClearanceLevel,
  getAvailableMessages,
  getSignalOsState,
  getTemporalLogEntries,
  getVisibleFiles,
  normalizeSignalOsState,
  resolveOsTheme,
  validateFictionalAuthCode,
} from '../src/logic/signalOsEngine';
import {
  getTerminalAutocomplete,
} from '../src/logic/terminalCommands';
import {
  buildApprovedShareUrl,
  buildExportFilename,
  buildShareCardViewModel,
  listShareTemplates,
  SHARE_FORMATS,
  validatePngBytes,
} from '../src/logic/shareStudioEngine';
import {
  collectUnlockedCinematicReplays,
  createIsolatedReplaySession,
  verifyReplayIsolationUnchanged,
} from '../src/logic/cinematicReplayEngine';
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
import { getEraAtmospherePalette } from '../src/assets/atmosphere/painterlyBackdrops';
import {
  groundHeightAt,
  threeDToWorldPct,
  worldPctTo3D,
} from '../src/assets/3d/environments/riverRoadScene3D';
import * as THREE from 'three';
import type { NoirMaterialLibrary } from '../src/assets/3d/materials/noirMaterials';
import {
  applyMotionTargetsToRig,
  computeContactShadowScale,
  computeFootPlantPelvisY,
  computeInvestigatorTargets,
  computeNpcAwareness,
  computeNpcTargets,
  computeStopSettleOffset,
  createLocomotionMachineState,
  getCharacterPerformanceProfile,
  resolveDefaultIdleActivity,
  stepLocomotionStateMachine,
} from '../src/assets/3d/animations/locomotionBlender';
import {
  CHARACTER_GLTF_ASSET_MAP,
  matchClipToLocomotionState,
} from '../src/assets/3d/animations/gltfClipAdapter';
import {
  applyMaterialMorphBlend,
  computeTemporalMorphState,
  buildFrequencyMotif3D,
  resolveLocationTemporalSpec,
  ERA_VISUAL_CONDITIONS,
} from '../src/assets/3d/environments/temporalMorph3D';
import {
  buildCharacterRig3D,
  getCharacterBodyProportions,
  type CharacterArchetypeId,
} from '../src/assets/3d/characters/characterRig';
import { CHARACTER_MORPH_TARGET_NAMES } from '../src/assets/3d/characters/stylizedCharacterGeometry';
import {
  FIELD_REFLECTION_CANON_NOTICE,
  getInvestigatorFieldReflection,
  JOURNAL_REFLECTION_PROMPTS,
} from '../src/data/fieldReflections';
import {
  computeVehiclePassState,
  computePuddleRippleState,
} from '../src/assets/3d/environments/livingWorld3D';
import {
  buildArcadeTokenAndFlyer3D,
  buildArchiveNegatives3D,
  buildCassetteRecorder3D,
  buildChalkGuardrailStub3D,
  buildCompass3D,
  buildDanielBicycle3D,
  buildEmilSpool3D,
  buildFieldCamera3D,
  buildFieldNotebook3D,
  buildFlashlight3D,
  buildPocketRadio3D,
  buildSubstationPass3D,
  buildTriMarkKey3D,
} from '../src/assets/3d/equipment/investigationEquipment3D';
import {
  evaluateFieldPhotoCapture,
  listDesignatedPhotoTargetsForScene,
} from '../src/data/fieldPhotography';
import {
  ATLAS_SCHEMATIC_NOTICE,
  DEFAULT_ATLAS_LAYERS,
  computeAtlasOverview,
} from '../src/logic/atlasEngine';
import {
  buildBlackwoodAtlas3D,
  computeAtlasTerrainY,
  locationToAtlasXZ,
} from '../src/assets/3d/atlas/blackwoodAtlas3D';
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
import fs from 'node:fs';
import path from 'node:path';
import {
  CHARACTER_ART_BIBLE,
  resolveCharacterArtSpec,
} from '../src/assets/3d/characters/characterArtBible';
import {
  createCharacterPbrMaterials,
  getSharedCharacterTextures,
} from '../src/assets/3d/materials/characterMaterials3D';
import {
  ALL_CHARACTER_EXPRESSIONS,
  computeBlinkAmount,
  computeFacialExpressionTargets,
  resolveCharacterExpression,
} from '../src/assets/3d/animations/facialExpressions';
import { resolveCharacterLightSpec } from '../src/assets/3d/lighting/lightingDirector3D';
import {
  DEFAULT_SETTINGS,
  buildNewCycleState,
  computeCaseResolution,
  computeRoute,
  createInitialGameState,
  exportSaveCode,
  getGraphicsPresetPatch,
  makeCheckpoint,
  normalizeGameState,
  parseImportedSave,
} from '../src/state/gameReducer';
import { buildCompactCloudPayloadJson } from '../src/state/cloudSave';
import {
  formatGeoLocationLine,
  formatRegionKey,
  getMacroRegion,
  inferRegionFromCity,
  isGenericRelayHub,
  resolveReadableRegion,
  resolveTimezoneHub,
} from '../src/data/geoHubs';
import {
  aggregateCloudTelemetry,
  buildGlobalRelayMapFromBeacons,
  buildHistoricalActivitySeries,
  getDefaultGranularityForRange,
  mergeLandingGeo,
  resolveRangeBounds,
} from '../src/telemetry/telemetryHistorical';
import {
  applyArcadeTelemetryEvent,
  createEmptyArcadeBreakdown,
  mergeArcadeBreakdowns,
  parseArcadeEventDetail,
  resolveArcadeLabel,
} from '../src/telemetry/arcadeTelemetry';
import {
  REGIONAL_CARD_FORMATS,
  buildRegionalCardCaption,
  buildRegionalCardFilename,
  buildRegionalCardViewModel,
  resolvePinsFromGeoMaps,
} from '../src/telemetry/regionalStatsCard';
import { evaluateTerminalCommand } from '../src/logic/terminalCommands';
import { getCanonicalNpcRoomId, resolveExplorationScene } from '../src/data/explorationScenes';
import {
  clampToWalkableCorridors,
  computeDepthMetrics,
  findActiveExit,
  findNavigationPath,
  findNearestInteractable,
  resolveExitSpawn,
  segmentIntersectsObstacle,
} from '../src/logic/navigationEngine';
import {
  UnifiedInputController,
  applyAnalogDeadZone,
  normalizeMoveVector,
} from '../src/logic/unifiedInputController';
import {
  computeSpatialAudioMix,
  createInitialCameraDirector,
  createInitialKinematics,
  stepCameraDirector,
  stepCharacterKinematics,
} from '../src/logic/explorationEngine';
import {
  applyCameraDeadZone,
  classifyProjectedNdc,
  computeAdaptiveCameraFrame,
  computeCameraCompositionTarget,
  resolveViewportCameraProfile,
} from '../src/logic/cameraDirectorProfiles';
import {
  DEFAULT_KEY_BINDINGS,
  formatKeyLabel,
  getInputPromptSpec,
  matchesKeyBinding,
  resolveDesktopShellProfile,
  resolveKeyBindings,
} from '../src/logic/desktopInput';
import type { ArcadeGameId, LayoutMode, PuzzleType } from '../src/types/game';
import {
  ASSET_MANIFEST,
  BRAND_ICONOGRAPHY,
  BRAND_LOGOS,
  BRAND_PALETTE,
  BRAND_TYPOGRAPHY,
  CAMPAIGN_CONCEPTS,
  EPISODE_COVERS,
  OFFICIAL_KEY_ART,
  PRESS_KIT,
  SEASON_POSTERS,
  SOCIAL_CREATIVE_TEMPLATES,
  buildAssetManifestJson,
  buildPressKitMarkdown,
} from '../src/data/brandKitData';
import { APP_VERSION, SAVE_SCHEMA_VERSION } from '../src/config/appRelease';
import {
  classifyStorageError,
  computeSaveChecksum,
  resolveSaveConflict,
  validateAndInspectSave,
} from '../src/logic/saveIntegrity';
import { applyGamepadDeadZone } from '../src/hooks/useGamepad';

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

test('Cinematic Exploration Engine resolves all 15 episode rooms and S1 E1 River Road bidirectional path', () => {
  for (const ep of EPISODES) {
    const npcRoom = getCanonicalNpcRoomId(ep);
    assert.ok(ep.rooms.some((r) => r.id === npcRoom), `Canonical NPC room invalid for ${ep.id}`);
    for (const rm of ep.rooms) {
      const sc = resolveExplorationScene(ep, rm.id);
      assert.equal(sc.episodeId, ep.id);
      assert.equal(sc.roomId, rm.id);
      assert.ok(sc.corridors.length >= 1, `Scene ${ep.id}:${rm.id} missing walkable corridors`);
      assert.ok(sc.worldWidthPct >= 110, `Scene ${ep.id}:${rm.id} world width too narrow`);
      const k = createInitialKinematics(sc);
      assert.ok(k.x >= 0 && k.x <= 100);
      assert.ok(k.depth >= 0 && k.depth <= 1);
    }
  }

  const s1e1 = episodeById.get('s1e1')!;
  const bend = resolveExplorationScene(s1e1, 'bend');
  const treeline = resolveExplorationScene(s1e1, 'treeline');
  assert.equal(getCanonicalNpcRoomId(s1e1), 'bend');
  assert.ok(bend.lightingZones.some((lz) => lz.radioReactive), 'River Road needs radio-reactive lighting');
  assert.ok(bend.audioEmitters.length >= 2 && treeline.audioEmitters.length >= 2);
  assert.equal(findActiveExit(bend, 94, 0.5)?.targetRoomId, 'treeline');
  assert.equal(findActiveExit(treeline, 5, 0.5)?.targetRoomId, 'bend');
  assert.equal(findActiveExit(bend, 50, 0.5), null);
  assert.equal(resolveExitSpawn(treeline, 'bend').facing, 'right');
  assert.equal(resolveExitSpawn(bend, 'treeline').facing, 'left');
});

test('Exploration kinematics, obstacle avoidance, depth scaling, and camera director behave deterministically', () => {
  const s1e1 = episodeById.get('s1e1')!;
  const bend = resolveExplorationScene(s1e1, 'bend');
  let k = createInitialKinematics(bend, { x: 20, depth: 0.48, facing: 'right' });

  // Walk right for ~1s in 16ms increments
  let stepCount = 0;
  for (let i = 0; i < 60; i++) {
    const res = stepCharacterKinematics(
      k,
      { left: false, right: true, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
      bend,
      1 / 60,
      { flashlightOn: false, radioOpen: false, isInspecting: false }
    );
    k = res.state;
    if (res.stepPulse) stepCount += 1;
  }
  assert.ok(k.x > 30, 'Player should walk right along River Road');
  assert.equal(k.pose, 'walk');
  assert.ok(stepCount >= 2, 'Walking stride should emit step pulses');

  // Turn left triggers brief turn pose before facing flips cleanly
  const turnRes = stepCharacterKinematics(
    { ...k, vx: -5 },
    { left: true, right: false, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
    bend,
    0.016,
    { flashlightOn: false, radioOpen: false, isInspecting: false }
  );
  assert.equal(turnRes.state.facing, 'left');
  assert.equal(turnRes.state.pose, 'turn');

  // Idle with Pocket Radio vs Flashlight poses
  const radioPose = stepCharacterKinematics(
    { ...k, vx: 0, vDepth: 0, turnTimer: 0 },
    { left: false, right: false, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
    bend,
    0.016,
    { flashlightOn: false, radioOpen: true, isInspecting: false }
  );
  assert.equal(radioPose.state.pose, 'radio');

  const lampPose = stepCharacterKinematics(
    { ...k, vx: 0, vDepth: 0, turnTimer: 0 },
    { left: false, right: false, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
    bend,
    0.016,
    { flashlightOn: true, radioOpen: false, isInspecting: false }
  );
  assert.equal(lampPose.state.pose, 'flashlight');

  // Obstacle clamping & Dijkstra detour around River Road drainage boulder
  const clampedObs = clampToWalkableCorridors(bend, 71.5, 0.9, 68, 0.9);
  assert.ok(clampedObs.x <= 70, 'Collision should block walking through obstacle interior');
  const detour = findNavigationPath(bend, { x: 64, depth: 0.9 }, { x: 76, depth: 0.9 });
  assert.ok(detour.length >= 2, 'Detour path around obstacle should route through navNodes');

  // Depth scaling increases toward foreground
  const farMetrics = computeDepthMetrics(bend, 0.1);
  const nearMetrics = computeDepthMetrics(bend, 0.9);
  assert.ok(nearMetrics.scale > farMetrics.scale);
  assert.ok(nearMetrics.zIndex > farMetrics.zIndex);

  // Camera director look-ahead & discovery zoom
  let cam = createInitialCameraDirector(bend, k.x, k.depth, true);
  for (let i = 0; i < 12; i++) {
    cam = stepCameraDirector(cam, k.x, k.depth, 'right', bend, 0.05, {
      reducedMotion: false,
      cinematicCamera: true,
      discoveryFocus: true,
      dialogueFocus: false,
      anomalyIntensity: 0,
    });
  }
  assert.ok(cam.zoom > 1, 'Discovery focus should smoothly zoom camera in');
  assert.ok(cam.lookAheadX > 0, 'Facing right should lead camera forward');

  // Spatial audio mix stereo pan & proximity attenuation
  const mixLeft = computeSpatialAudioMix(bend, 14, 0.2);
  const river = mixLeft.find((c) => c.id === 'ae_river_water');
  assert.ok(river && river.gain > 0.2);
});

test('S1 E1 River Road hotspots, flashlight-gated chalk note, and save/layout preservation invariants hold', () => {
  const s1e1 = episodeById.get('s1e1')!;
  const bike = s1e1.hotspots.find((h) => h.id === 'hs_s1e1_bike')!;
  const radio = s1e1.hotspots.find((h) => h.id === 'hs_s1e1_radio')!;
  const token = s1e1.hotspots.find((h) => h.id === 'hs_s1e1_token')!;
  const chalk = s1e1.hotspots.find((h) => h.id === 'hs_s1e1_chalk')!;

  assert.equal(bike.evidenceId, 'ev_bike_bell');
  assert.ok(bike.puzzleClue?.includes('8 · 6 · 6'));
  assert.equal(radio.itemId, 'item_radio');
  assert.equal(radio.evidenceId, 'ev_866_signal');
  assert.equal(token.itemId, 'item_token');
  assert.equal(token.unlocksArcade, true);
  assert.equal(chalk.requiresFlashlight, true);
  assert.ok(chalk.description.includes('02:12') && chalk.description.includes('VOSS'));

  // Elevated beam inspection works when flashlight illuminates elevated hotspot
  const elevatedTarget = findNearestInteractable(
    [
      {
        kind: 'hotspot',
        id: chalk.id,
        x: chalk.x,
        depth: 0.45,
        screenY: 50,
        label: chalk.label,
        done: false,
        needsLamp: false,
        hs: chalk,
      },
    ],
    chalk.x - 18,
    0.5,
    { x: chalk.x, y: 50 },
    true
  );
  assert.equal(elevatedTarget?.id, chalk.id, 'Flashlight beam should target elevated clue within sweep range');

  // State normalization clamps exploration positions safely and preserves valid layouts
  const initial = createInitialGameState('Alex');
  const norm = normalizeGameState({
    ...initial,
    exploration: {
      playerPositionByEpisode: {
        s1e1: { roomId: 'treeline', x: 999, depth: -4, facing: 'left' },
      },
      openingSeenByEpisode: { s1e1: true },
    },
  });
  assert.equal(norm.exploration?.playerPositionByEpisode.s1e1.x, 96);
  assert.equal(norm.exploration?.playerPositionByEpisode.s1e1.depth, 0);
  assert.equal(norm.exploration?.playerPositionByEpisode.s1e1.roomId, 'treeline');

  const validModes: LayoutMode[] = ['cinematic', 'cockpit', 'feed'];
  assert.equal(validModes.length, 3);
});

test('v1.35.0 S1 E1 vertical slice: crouch/pickup poses, Voss dialogue, puz_radio stages, 3 decisions & S1 E2 hook', () => {
  const s1e1 = episodeById.get('s1e1')!;
  const bend = resolveExplorationScene(s1e1, 'bend');
  const k0 = createInitialKinematics(bend, { x: 34, depth: 0.62, facing: 'right' });

  const crouchRes = stepCharacterKinematics(
    k0,
    { left: false, right: false, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
    bend,
    0.016,
    { flashlightOn: false, radioOpen: false, isInspecting: true, inspectMode: 'crouch' }
  );
  assert.equal(crouchRes.state.pose, 'crouch', 'Bicycle inspection should enter crouch pose');

  const pickupRes = stepCharacterKinematics(
    k0,
    { left: false, right: false, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
    bend,
    0.016,
    { flashlightOn: false, radioOpen: false, isInspecting: true, inspectMode: 'pickup' }
  );
  assert.equal(pickupRes.state.pose, 'pickup', 'Field radio inspection should enter pickup pose');

  // Voss dialogue options & S1 E1 choices & S1 E2 hook remain canonical
  assert.equal(s1e1.dialogue?.[0].id, 'dlg_s1e1_1');
  assert.equal(s1e1.dialogue?.[0].personId, 'voss');
  assert.deepEqual(
    s1e1.dialogue?.[0].options.map((o) => o.id),
    ['a', 'b', 'c']
  );

  assert.equal(getPuzzleStageCount('radio', 'story'), 1);
  assert.equal(getPuzzleStageCount('radio', 'standard'), 1);
  assert.equal(getPuzzleStageCount('radio', 'archivist'), 2);

  assert.deepEqual(
    s1e1.choices.map((c) => c.id),
    ['c_s1e1_home', 'c_s1e1_maren', 'c_s1e1_answer']
  );
  assert.ok(s1e1.nextHookTitle.includes('Tape Before Dawn'));
  assert.ok(s1e1.nextHookText.includes('FOR AFTER 02:12'));

  // openingSeenByEpisode defaults to empty object on fresh normalizeGameState
  const cleanNorm = normalizeGameState({});
  assert.deepEqual(cleanNorm.exploration?.openingSeenByEpisode, {});
});

test('v1.35.0 Living World full coverage: all 15 episodes & rooms resolve 2.5D exploration scenes, portals & 42 hotspots', () => {
  assert.equal(EPISODES.length, 15, 'All 15 canonical episodes remain present');
  let totalHotspots = 0;

  for (const ep of EPISODES) {
    assert.ok(ep.rooms.length >= 1, `${ep.id} should define at least 1 exploration room`);
    const npcRoom = getCanonicalNpcRoomId(ep);
    assert.ok(
      ep.rooms.some((r) => r.id === npcRoom),
      `${ep.id} canonical NPC room ${npcRoom} must exist in episode.rooms`
    );

    const seenRoomIds = new Set(ep.rooms.map((r) => r.id));
    for (const room of ep.rooms) {
      const sc = resolveExplorationScene(ep, room.id);
      assert.equal(sc.episodeId, ep.id);
      assert.equal(sc.roomId, room.id);
      assert.ok(sc.worldWidthPct >= 100, `${ep.id}:${room.id} worldWidthPct >= 100`);
      assert.ok(sc.corridors.length >= 1, `${ep.id}:${room.id} must have walkable corridors`);
      for (const c of sc.corridors) {
        assert.ok(c.minX < c.maxX && c.minDepth < c.maxDepth, `${ep.id}:${room.id} corridor bounds valid`);
      }
      for (const ex of sc.exits) {
        assert.ok(seenRoomIds.has(ex.targetRoomId), `${ep.id}:${room.id} exit targets valid room ${ex.targetRoomId}`);
      }
    }

    for (const hs of ep.hotspots) {
      totalHotspots += 1;
      const hsRoomId = hs.roomId ?? ep.rooms[0].id;
      assert.ok(seenRoomIds.has(hsRoomId), `${hs.id} roomId ${hsRoomId} must exist in ${ep.id}`);
      assert.ok(hs.x >= 0 && hs.x <= 100 && hs.y >= 0 && hs.y <= 100, `${hs.id} coords normalized`);
    }
  }

  assert.equal(totalHotspots, 43, 'All 43 canonical hotspots preserved across 15 episodes');

  const replayState = normalizeGameState({
    exploration: {
      playerPositionByEpisode: {},
      openingSeenByEpisode: { s1e1: true },
    },
  });
  assert.equal(replayState.exploration?.openingSeenByEpisode.s1e1, true);
});

test('v1.36.0 Low-Poly Temporal Noir: 3D world projection, sculpted terrain height, era palettes & locomotion rig targets', () => {
  // 1. 2.5D <-> 3D coordinate round-trip precision for River Road Bend & Treeline
  for (const [xPct, depth] of [
    [20, 0.48],
    [34, 0.62],
    [52, 0.44],
    [64, 0.72],
    [78, 0.46],
  ]) {
    const p3 = worldPctTo3D(xPct, depth, 'bend');
    const back = threeDToWorldPct(p3.x, p3.z);
    assert.ok(Math.abs(back.xPct - xPct) < 0.05, `xPct round-trip should match for ${xPct}`);
    assert.ok(Math.abs(back.depth - depth) < 0.01, `depth round-trip should match for ${depth}`);
    assert.ok(Number.isFinite(p3.y), 'Terrain elevation must be finite');
  }

  // Forest bank elevation behind guardrail rises above road crown
  assert.ok(groundHeightAt(0, -6.5, 'bend') > groundHeightAt(0, 1.0, 'bend'));
  assert.ok(groundHeightAt(0, -5.0, 'treeline') > groundHeightAt(0, 0.2, 'treeline'));

  // 2. Era atmosphere palettes exist cleanly for all canonical eras
  ([1920, 1953, 1986, 2019, 2052] as const).forEach((yr) => {
    const pal = getEraAtmospherePalette(yr);
    assert.ok(pal.skyTop.startsWith('#') && pal.skyHorizon.startsWith('#'));
    assert.ok(typeof pal.sodiumHex === 'number' && typeof pal.moonHex === 'number');
  });

  // 3. Articulated locomotion blender pose kinematics
  const idle = computeInvestigatorTargets({ pose: 'idle', stridePhase: 0, breathPhase: 0, flashlightOn: true });
  const walk = computeInvestigatorTargets({ pose: 'walk', stridePhase: Math.PI / 2, breathPhase: 0, flashlightOn: true });
  const crouch = computeInvestigatorTargets({ pose: 'crouch', stridePhase: 0, breathPhase: 0, flashlightOn: true });
  const radio = computeInvestigatorTargets({ pose: 'radio', stridePhase: 0, breathPhase: 0, flashlightOn: false });

  assert.ok(crouch.pelvisY < idle.pelvisY, 'Crouch must lower pelvis close to ground');
  assert.ok(crouch.leftKneeX > 1.0, 'Crouch must flex knee joints');
  assert.ok(Math.abs(walk.leftHipX - walk.rightHipX) > 0.5, 'Walk stride swings opposite legs');
  assert.ok(radio.rightShoulderX < -1.0 && radio.rightElbowX < -1.0, 'Radio pose raises arm to ear');

  const vossWatch = computeNpcTargets({ emote: 'watch_check', breathPhase: 0, isTalking: false });
  assert.ok(vossWatch.leftElbowX < -1.0 && vossWatch.headPitch > 0.2, 'Voss watch_check raises watch wrist & tilts head');
});

test('Phase 0 Baseline: Static artwork, portraits, PWA icons & episode artTheme coverage exist on disk', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const requiredImages = [
    'src/assets/images/cover_signal_lowpoly_1796638468982.jpg',
    'src/assets/images/scene_river_road_1796638473851.jpg',
    'src/assets/images/scene_daniels_room_1796638475298.jpg',
    'src/assets/images/scene_forest_tower_1796638481147.jpg',
    'src/assets/images/scene_orbit_arcade_1796638484470.jpg',
    'src/assets/images/scene_temporal_chamber_1796638485969.jpg',
    'src/assets/images/portrait_daniel_lind_1796639688434.jpg',
    'src/assets/images/portrait_maren_keller_1796639691590.jpg',
    'src/assets/images/portrait_inspector_voss_1796639695584.jpg',
    'src/assets/images/portrait_hannah_mercer_1796639696663.jpg',
    'src/assets/images/portrait_emil_vance_1796639700023.jpg',
    'src/assets/images/portrait_the_operator_1796639700615.jpg',
  ];
  for (const rel of requiredImages) {
    const abs = path.join(root, rel);
    assert.ok(fs.existsSync(abs), `Missing required game image: ${rel}`);
    assert.ok(fs.statSync(abs).size > 1000, `Empty or corrupt image file: ${rel}`);
  }

  const requiredPwa = [
    'public/icon.svg',
    'public/apple-touch-icon.png',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/og-card.png',
  ];
  for (const rel of requiredPwa) {
    const abs = path.join(root, rel);
    assert.ok(fs.existsSync(abs), `Missing required PWA/SEO asset: ${rel}`);
    assert.ok(fs.statSync(abs).size > 500, `Empty PWA asset: ${rel}`);
  }

  const validArtThemes = new Set([
    'river_road',
    'daniels_room',
    'forest_shed',
    'substation',
    'mill_1920',
    'tower_1920',
    'arcade',
    'keller_study',
    'tunnel',
    'temporal_door',
    'archive',
    'null_room',
    'vault_1953',
    'bunker_2019',
    'origin_chamber',
  ]);
  for (const ep of EPISODES) {
    assert.ok(validArtThemes.has(ep.artTheme), `Episode ${ep.id} artTheme "${ep.artTheme}" lacks share/scene preset`);
  }
});

test('Phase 0 Baseline: Multi-room exploration portal symmetry, checkpoints, cloud save ceiling & graphics presets', () => {
  // 1. Every multi-room exit A -> B has a symmetric return exit B -> A
  for (const ep of EPISODES) {
    if (ep.rooms.length < 2) continue;
    for (const room of ep.rooms) {
      const sc = resolveExplorationScene(ep, room.id);
      assert.ok(sc.exits.length >= 1, `Multi-room episode ${ep.id} room ${room.id} should expose an exit`);
      for (const ex of sc.exits) {
        const targetScene = resolveExplorationScene(ep, ex.targetRoomId);
        const returnExit = targetScene.exits.find((r) => r.targetRoomId === room.id);
        assert.ok(
          returnExit,
          `${ep.id}: exit ${room.id} -> ${ex.targetRoomId} is missing symmetric return portal`
        );
      }
    }
  }

  // 2. Checkpoints omit transient/global buckets and preserve episode snapshot cleanly
  const heavyState = createInitialGameState('Investigator');
  heavyState.currentEpisodeIndex = 7;
  heavyState.discoveredEvidence = EVIDENCE_NODES.map((e) => e.id);
  heavyState.discoveredLinks = EVIDENCE_LINKS.map((l) => l.id);
  heavyState.confirmedTheories = THEORIES.map((t) => t.id);
  heavyState.completedEpisodes = EPISODES.slice(0, 14).map((e) => e.id);
  heavyState.terminalHistory = Array.from({ length: 120 }, (_, i) => `LOG LINE ${i}: SIGNAL_OS TELEMETRY TRACE`);
  for (const ep of EPISODES) {
    heavyState.dialogueTranscripts[ep.id] = Array.from({ length: 30 }, (_, i) => ({
      speaker: 'Voss',
      text: `Transcript line ${i} for ${ep.id} with temporal verification details.`,
      choiceLabel: `Option ${i + 1}`,
      reply: `Logged field response ${i + 1} for ${ep.id}.`,
    }));
  }

  const cp = makeCheckpoint(heavyState, 7);
  assert.equal(cp.episodeIndex, 7);
  assert.equal('checkpoints' in cp.snapshot, false, 'Checkpoint snapshot must omit nested checkpoints');
  assert.equal('arcade' in cp.snapshot, false, 'Checkpoint snapshot must omit persistent arcade scores');
  assert.equal(cp.snapshot.discoveredEvidence.length, EVIDENCE_NODES.length);

  // 3. Compact cloud payload stays strictly within Firestore rules limit (<= 290,000 bytes)
  const cloudJson = buildCompactCloudPayloadJson(heavyState);
  assert.ok(cloudJson.length > 10 && cloudJson.length <= 290_000, `Cloud payload exceeded ceiling: ${cloudJson.length}`);
  const parsedCloud = JSON.parse(cloudJson) as { state?: { checkpoints?: Record<string, unknown> } };
  assert.deepEqual(parsedCloud.state?.checkpoints, {}, 'Cloud payload strips heavy checkpoints map');

  // 4. Graphics presets & accessibility defaults stay strictly within valid bounds
  const perf = getGraphicsPresetPatch('performance');
  const cine = getGraphicsPresetPatch('cinematic');
  const bal = getGraphicsPresetPatch('balanced');
  assert.equal(perf.filmGrain, false);
  assert.equal(perf.environmentalParticles, false);
  assert.equal(cine.transitionIntensity, 'cinematic');
  assert.equal(bal.transitionIntensity, 'normal');
  assert.ok(DEFAULT_SETTINGS.masterVolume >= 0 && DEFAULT_SETTINGS.masterVolume <= 100);
});

test('v1.37.0 Worlds of Blackwood: Unified 3D coordinates, 23 rooms, 43 hotspot anchors, characters & era palettes', () => {
  const root = path.resolve(import.meta.dirname, '..');

  // 1. All unified 3D pipeline modules exist on disk
  const requiredModules = [
    'src/assets/3d/materials/noirMaterials.ts',
    'src/assets/3d/characters/characterRig.ts',
    'src/assets/3d/animations/locomotionBlender.ts',
    'src/assets/3d/atmosphere/atmosphereSystem3D.ts',
    'src/assets/3d/environments/worldCoords3D.ts',
    'src/assets/3d/environments/roomProps3D.ts',
    'src/assets/3d/environments/episodeScenes3D.ts',
    'src/assets/3d/environments/riverRoadScene3D.ts',
    'src/assets/3d/environments/waveAScenes3D.ts',
    'src/assets/3d/environments/waveBScenes3D.ts',
    'src/assets/3d/environments/waveCScenes3D.ts',
    'src/components/exploration/Temporal3DViewport.tsx',
  ];
  for (const rel of requiredModules) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing unified 3D module: ${rel}`);
  }

  // 2. Concatenate 3D scene builders to verify all 43 canonical hotspots are registered as 3D anchors
  const combinedSceneSource = [
    'src/assets/3d/environments/riverRoadScene3D.ts',
    'src/assets/3d/environments/waveAScenes3D.ts',
    'src/assets/3d/environments/waveBScenes3D.ts',
    'src/assets/3d/environments/waveCScenes3D.ts',
  ]
    .map((rel) => fs.readFileSync(path.join(root, rel), 'utf8'))
    .join('\n');

  let roomCount = 0;
  let hotspotCount = 0;
  for (const ep of EPISODES) {
    for (const rm of ep.rooms) {
      roomCount += 1;
      const sc = resolveExplorationScene(ep, rm.id);

      // Walkable floor samples remain finite & well-bounded
      for (const xPct of [10, 50, 90]) {
        for (const depth of [0.15, 0.5, 0.85]) {
          const pt = worldPctTo3D(xPct, depth, rm.id);
          assert.ok(Number.isFinite(pt.y), `${ep.id}:${rm.id} height must be finite`);
          assert.ok(pt.y >= -0.5 && pt.y <= 3.0, `${ep.id}:${rm.id} walkable height out of bounds: ${pt.y}`);
          const back = threeDToWorldPct(pt.x, pt.z);
          assert.ok(Math.abs(back.xPct - xPct) < 0.05 && Math.abs(back.depth - depth) < 0.01);
        }
      }

      // Puzzle & NPC anchors map to finite 3D coords
      const puz3 = worldPctTo3D(sc.puzzleAnchor.x, sc.puzzleAnchor.depth, rm.id);
      assert.ok(Number.isFinite(puz3.x) && Number.isFinite(puz3.y) && Number.isFinite(puz3.z));
      if (sc.npcAnchor) {
        const npc3 = worldPctTo3D(sc.npcAnchor.x, sc.npcAnchor.depth, rm.id);
        assert.ok(Number.isFinite(npc3.x) && Number.isFinite(npc3.y) && Number.isFinite(npc3.z));
      }
      for (const ex of sc.exits) {
        const ex3 = worldPctTo3D(ex.x, ex.depth, rm.id);
        assert.ok(Number.isFinite(ex3.x) && Number.isFinite(ex3.y) && Number.isFinite(ex3.z));
      }
    }

    for (const hs of ep.hotspots) {
      hotspotCount += 1;
      const hsRoomId = hs.roomId ?? ep.rooms[0].id;
      const p3 = worldPctTo3D(hs.x, hs.y >= 62 ? 0.62 : 0.45, hsRoomId);
      assert.ok(Number.isFinite(p3.x) && Number.isFinite(p3.y) && Number.isFinite(p3.z), `${hs.id} 3D coord invalid`);
      assert.ok(
        combinedSceneSource.includes(hs.id),
        `Hotspot ${hs.id} (${ep.id}) missing 3D scene anchor registration`
      );
    }
  }
  assert.equal(roomCount, 23, 'All 23 canonical rooms covered across 15 episodes');
  assert.equal(hotspotCount, 43, 'All 43 canonical hotspots registered in 3D scene builders');

  // 3. Locomotion blender supports all canonical investigator poses and NPC/echo emotes
  for (const pose of ['idle', 'walk', 'turn', 'flashlight', 'radio', 'crouch', 'pickup'] as const) {
    const t = computeInvestigatorTargets({ pose, stridePhase: 1.2, breathPhase: 0.8, flashlightOn: true });
    for (const val of Object.values(t)) {
      assert.ok(Number.isFinite(val), `Pose ${pose} produced non-finite joint value`);
    }
  }
  for (const emote of ['idle', 'watch_check', 'tense', 'guarded', 'shaken'] as const) {
    for (const isEcho of [false, true]) {
      const n = computeNpcTargets({ emote, breathPhase: 0.6, isTalking: true, isEcho });
      for (const val of Object.values(n)) {
        assert.ok(Number.isFinite(val), `NPC emote ${emote} (echo=${isEcho}) produced non-finite joint value`);
      }
    }
  }

  // 4. Era atmosphere palettes remain distinct across canonical years
  const skySet = new Set(([1920, 1953, 1986, 2019, 2052] as const).map((yr) => getEraAtmospherePalette(yr).skyTop));
  assert.ok(skySet.size >= 4, 'Era atmosphere sky palettes should remain visually distinct');
});

test('v1.38.0 The Living Blackwood & SignalOS Upgrade: NPC awareness, living world, prop persistence & lab invariants', () => {
  const root = path.resolve(import.meta.dirname, '..');

  // 1. Living Blackwood helper module exists on disk
  assert.ok(
    fs.existsSync(path.join(root, 'src/assets/3d/environments/livingWorld3D.ts')),
    'Missing livingWorld3D.ts module'
  );

  // 2. NPC idle activity assignment by character & room archetype
  assert.equal(resolveDefaultIdleActivity('operator', 'origin'), 'echo_float');
  assert.equal(resolveDefaultIdleActivity('voss', 'bend'), 'watch_check');
  assert.equal(resolveDefaultIdleActivity('emil', 'mill'), 'desk_work');
  assert.equal(resolveDefaultIdleActivity('hannah', 'arcade'), 'counter_lean');
  assert.equal(resolveDefaultIdleActivity('daniel', 'bedroom'), 'fidget');
  assert.equal(resolveDefaultIdleActivity('maren', 'window'), 'inspect_board');
  assert.equal(resolveDefaultIdleActivity('maren', 'wall'), 'inspect_board');
  assert.equal(resolveDefaultIdleActivity('maren', 'archive'), 'stand');

  // 3. NPC environmental awareness: approach, sound cue, anomaly reaction & prior encounter memory
  const approach = computeNpcAwareness({
    speakerId: 'voss',
    roomId: 'bend',
    npcX: 60,
    npcDepth: 0.5,
    npcFacingLeft: true,
    playerX: 44,
    playerDepth: 0.52,
    anomalyIntensity: 0,
    isTalking: false,
    dialogueFinished: false,
    trust: 55,
    rememberedEncounters: 0,
    disclosedCount: 0,
  });
  assert.equal(approach.noticingApproach, true, 'NPC within 26 units must notice approaching investigator');
  assert.ok(Math.abs(approach.lookYaw) > 0.1, 'Approaching investigator must turn NPC head');

  const soundCue = computeNpcAwareness({
    speakerId: 'maren',
    roomId: 'window',
    npcX: 50,
    npcDepth: 0.5,
    npcFacingLeft: false,
    playerX: 10,
    playerDepth: 0.5,
    attentionTargetX: 74,
    attentionTargetY: 32,
    anomalyIntensity: 0,
    isTalking: false,
  });
  assert.equal(soundCue.turningToSound, true, 'Attention cue within range turns NPC toward sound/evidence');
  assert.ok(soundCue.lookYaw > 0.2);
  assert.ok(soundCue.lookPitch < 0);

  const anomalyDaniel = computeNpcAwareness({
    speakerId: 'daniel',
    roomId: 'bedroom',
    npcX: 55,
    npcDepth: 0.5,
    npcFacingLeft: true,
    playerX: 12,
    playerDepth: 0.5,
    anomalyIntensity: 0.72,
  });
  assert.equal(anomalyDaniel.reactingToAnomaly, true);
  assert.equal(anomalyDaniel.emote, 'shaken');

  const anomalyVoss = computeNpcAwareness({
    speakerId: 'voss',
    roomId: 'bend',
    npcX: 55,
    npcDepth: 0.5,
    npcFacingLeft: true,
    playerX: 12,
    playerDepth: 0.5,
    anomalyIntensity: 0.65,
  });
  assert.equal(anomalyVoss.reactingToAnomaly, true);
  assert.equal(anomalyVoss.emote, 'tense');

  const rememberedApproach = computeNpcAwareness({
    speakerId: 'maren',
    roomId: 'archive',
    npcX: 52,
    npcDepth: 0.5,
    npcFacingLeft: true,
    playerX: 40,
    playerDepth: 0.5,
    rememberedEncounters: 2,
    disclosedCount: 1,
    dialogueFinished: false,
    trust: 60,
  });
  assert.equal(rememberedApproach.recognizedPriorEncounter, true);
  assert.equal(rememberedApproach.emote, 'tense');

  for (const act of ['stand', 'watch_check', 'desk_work', 'inspect_board', 'counter_lean', 'fidget', 'echo_float'] as const) {
    const poseTargets = computeNpcTargets({
      emote: 'idle',
      breathPhase: 1.1,
      isTalking: false,
      idleActivity: act,
      lookYaw: 0.22,
      lookPitch: -0.08,
      anomalyFlinch: 0.8,
    });
    for (const val of Object.values(poseTargets)) {
      assert.ok(Number.isFinite(val), `Idle activity ${act} produced non-finite joint value`);
    }
  }

  // 4. Deterministic distant vehicle highway schedule
  let sawActiveVehicle = false;
  for (let t = 0; t < 160; t += 1.5) {
    const v1 = computeVehiclePassState(t, 1986, 26);
    const v2 = computeVehiclePassState(t, 1986, 26);
    assert.deepEqual(v1, v2, 'Vehicle schedule must be deterministic');
    assert.ok(v1.x >= -24 && v1.x <= 24, `Vehicle X out of bounds: ${v1.x}`);
    assert.ok(v1.direction === 1 || v1.direction === -1);
    if (v1.active) sawActiveVehicle = true;
  }
  assert.ok(sawActiveVehicle, 'Highway vehicle should become active during schedule window');

  // 5. Environmental persistence (propStatesByEpisode): normalize, save/load, checkpoints, Second Cycle, cloud ceiling
  const legacyNorm = normalizeGameState({ playerName: 'Jonas' });
  assert.deepEqual(legacyNorm.exploration?.propStatesByEpisode, {});

  const dirtyPropSave = normalizeGameState({
    playerName: 'Martha',
    exploration: {
      playerPositionByEpisode: {},
      openingSeenByEpisode: {},
      propStatesByEpisode: {
        s1e1: {
          lampDimmed: true,
          radioTuned: false,
          invalidNum: 42,
        },
        invalid_ep_xyz: {
          lampDimmed: true,
        },
      } as unknown as Record<string, Record<string, boolean>>,
    },
  });
  assert.deepEqual(dirtyPropSave.exploration?.propStatesByEpisode, {
    s1e1: { lampDimmed: true, radioTuned: false },
  });

  const propStateExport = exportSaveCode(dirtyPropSave);
  const propStateImport = parseImportedSave(propStateExport);
  assert.equal(propStateImport.ok, true);
  if (propStateImport.ok) {
    assert.deepEqual(propStateImport.state.exploration?.propStatesByEpisode, {
      s1e1: { lampDimmed: true, radioTuned: false },
    });
  }

  const cpProp = makeCheckpoint(dirtyPropSave, 0);
  assert.deepEqual(cpProp.snapshot.exploration?.propStatesByEpisode, {
    s1e1: { lampDimmed: true, radioTuned: false },
  });

  const nextCycleFromProps = buildNewCycleState(dirtyPropSave, 'end_loop');
  assert.deepEqual(
    nextCycleFromProps.exploration?.propStatesByEpisode,
    {},
    'Second Cycle reset clears environmental prop toggles for the fresh loop'
  );

  const cloudStateWithProps = createInitialGameState('Claudia');
  cloudStateWithProps.exploration = {
    playerPositionByEpisode: { s1e1: { roomId: 'bend', x: 34, depth: 0.5, facing: 'right' } },
    openingSeenByEpisode: { s1e1: true },
    propStatesByEpisode: Object.fromEntries(
      EPISODES.map((ep) => [ep.id, { lampDimmed: true, windowWiped: true, cabinetPeek: true }])
    ),
  };
  const compactPropCloud = buildCompactCloudPayloadJson(cloudStateWithProps);
  assert.ok(compactPropCloud.length <= 290_000, `Cloud payload with prop states exceeded ceiling: ${compactPropCloud.length}`);

  // 6. SignalOS Photo Lab & Surveillance Centre data invariants
  for (const ph of PHOTO_LAB_CASES) {
    assert.ok(ph.labelA.length > 0 && ph.labelB.length > 0);
    assert.ok(ph.metaA.camera.length > 0 && ph.metaB.camera.length > 0);
    assert.ok(ph.markers.length >= 1);
    for (const m of ph.markers) {
      assert.ok(m.x >= 0 && m.x <= 100 && m.y >= 0 && m.y <= 100, `Marker ${m.id} out of bounds`);
      assert.ok(m.label.length > 0 && m.detail.length > 0);
    }
  }
  for (const feed of SURVEILLANCE_FEEDS) {
    assert.ok(feed.durationSec > 0);
    assert.ok(feed.anomalyTime >= 0 && feed.anomalyTime <= feed.durationSec, `Feed ${feed.id} anomalyTime invalid`);
    assert.ok(feed.events.some((ev) => ev.isAnomaly), `Feed ${feed.id} must flag at least one anomaly event`);
    for (const ev of feed.events) {
      assert.ok(ev.time >= 0 && ev.time <= feed.durationSec, `Feed ${feed.id} event time out of bounds`);
    }
  }
});

test('v1.39.0 Echoes Across Time: deterministic cross-era morphing, invariant world coords, 86.6 MHz motif & accessibility guards', () => {
  // 1. Canonical multi-era locations resolve supported eras & notes cleanly
  for (const locId of ['river_road', 'tunnel_04', 'old_mill', 'orbit_arcade']) {
    const spec = resolveLocationTemporalSpec(locId, 1986);
    assert.ok(spec.supportedEras.length >= 2, `${locId} should expose at least 2 historical eras`);
    assert.ok(spec.anchorLabel.length > 5);
  }
  for (const era of [1920, 1953, 1986, 2019, 2052] as const) {
    const cond = ERA_VISUAL_CONDITIONS[era];
    assert.ok(cond.fieldComparisonNote.toLowerCase().includes('optional field observation'));
    assert.ok(cond.foliageScale > 0 && Number.isFinite(cond.lampHex));
  }

  // 2. Deterministic temporal morph calculation across eras & radio/anomaly triggers
  const m1 = computeTemporalMorphState({
    locationId: 'river_road',
    nativeEra: 1986,
    targetEraOverride: 1953,
    anomalyIntensity: 0,
    radioNear866: true,
    carrierResonanceActive: true,
    currentWeight: 0,
    dt: 0.032,
    cycleCount: 1,
    reducedMotion: false,
    flashSensitivity: false,
  });
  const m2 = computeTemporalMorphState({
    locationId: 'river_road',
    nativeEra: 1986,
    targetEraOverride: 1953,
    anomalyIntensity: 0,
    radioNear866: true,
    carrierResonanceActive: true,
    currentWeight: 0,
    dt: 0.032,
    cycleCount: 1,
    reducedMotion: false,
    flashSensitivity: false,
  });
  assert.deepEqual(m1, m2, 'computeTemporalMorphState must be strictly deterministic');
  assert.equal(m1.targetEra, 1953);
  assert.ok(m1.morphWeight > 0 && m1.morphWeight <= 1);
  assert.ok(m1.displacementAmplitude > 0);
  assert.ok(m1.carrierWaveStrength >= 0.8);

  // 3. Reduced motion & flash sensitivity lock wave displacement to zero & snap cleanly
  const rmState = computeTemporalMorphState({
    locationId: 'tunnel_04',
    nativeEra: 1986,
    targetEraOverride: 2052,
    activeAnomalyKind: 'era_bleed_2052',
    anomalyIntensity: 0.9,
    radioNear866: true,
    carrierResonanceActive: true,
    currentWeight: 0,
    dt: 0.016,
    cycleCount: 2,
    reducedMotion: true,
    flashSensitivity: false,
  });
  assert.equal(rmState.displacementAmplitude, 0, 'reducedMotion must force static wave displacement');
  assert.equal(rmState.isAccessibleStatic, true);
  assert.equal(rmState.morphWeight, 1);

  const fsState = computeTemporalMorphState({
    locationId: 'orbit_arcade',
    nativeEra: 1986,
    targetEraOverride: null,
    anomalyIntensity: 0.8,
    radioNear866: true,
    carrierResonanceActive: false,
    currentWeight: 0.2,
    dt: 0.016,
    cycleCount: 2,
    reducedMotion: false,
    flashSensitivity: true,
  });
  assert.equal(fsState.displacementAmplitude, 0, 'flashSensitivity must force static wave displacement');
  assert.equal(fsState.secondCycleActive, true);

  // 4. Invariant walkable corridors & world coordinate stability across temporal states
  const s1e1 = episodeById.get('s1e1')!;
  const bend = resolveExplorationScene(s1e1, 'bend');
  assert.ok(bend.corridors.length >= 1);
  const pBefore = worldPctTo3D(45, 0.52, 'bend');
  const pAfter = worldPctTo3D(45, 0.52, 'bend');
  assert.deepEqual(pBefore, pAfter);

  // 5. 86.6 MHz geometric frequency motif & material morph blending work cleanly & dispose without GPU leaks
  const stdMat = new THREE.MeshStandardMaterial({ flatShading: true });
  const basicMat = new THREE.MeshBasicMaterial();
  const stubMats = {
    wetAsphalt: stdMat.clone(),
    weatheredConcrete: stdMat.clone(),
    rustedMetal: stdMat.clone(),
    paintedSteelDark: stdMat.clone(),
    paintedSteelCruiser: stdMat.clone(),
    oldTimber: stdMat.clone(),
    warmTimber: stdMat.clone(),
    pineFoliageDark: stdMat.clone(),
    pineFoliageMid: stdMat.clone(),
    grass: stdMat.clone(),
    skinNoir: stdMat.clone(),
    leather: stdMat.clone(),
    paper: stdMat.clone(),
    brass: stdMat.clone(),
    fabricScarf: stdMat.clone(),
    analogueElectronics: stdMat.clone(),
    sodiumBulb: basicMat.clone(),
    headlightGlow: basicMat.clone(),
    radioCyanGlow: basicMat.clone(),
    crtGlow: basicMat.clone(),
    anomalyShard: stdMat.clone(),
    temporalCorruption: stdMat.clone(),
    eraAccent: stdMat.clone(),
    dispose: () => {
      stdMat.dispose();
      basicMat.dispose();
    },
  } as unknown as NoirMaterialLibrary;
  const stubShadowTex = new THREE.Texture();

  applyMaterialMorphBlend(stubMats, 1986, 1953, m1.morphWeight);
  assert.ok(stubMats.pineFoliageDark.color.getHex() !== 0xffffff);

  const motif = buildFrequencyMotif3D(0x70d6d1, 1);
  assert.ok(motif.group.children.length >= 10, '86.6 MHz motif should contain rings, plane, ghost octahedra, wire lattice & shards');
  assert.doesNotThrow(() => {
    motif.update({
      timeSec: 1.4,
      dt: 0.016,
      strength: m1.carrierWaveStrength,
      displacementAmp: m1.displacementAmplitude,
      echoVisibility: m1.echoVisibility,
      accentHex: 0x70d6d1,
      reducedMotion: false,
      flashSensitivity: false,
      secondCycleActive: true,
    });
    assert.equal(motif.group.visible, true);
    motif.dispose();
  });

  // 6. All 9 character archetypes build 3D rigs with handheld evidence prop, distinct proportions & profiles, and dispose cleanly
  const archetypes: CharacterArchetypeId[] = [
    'investigator',
    'voss',
    'maren',
    'emil',
    'hannah',
    'daniel',
    'lukas',
    'jonas',
    'operator',
  ];

  const heights = new Set<number>();
  for (const id of archetypes) {
    const props = getCharacterBodyProportions(id);
    heights.add(Math.round(props.heightScale * 100));
    const prof = getCharacterPerformanceProfile(id);
    assert.ok(Number.isFinite(prof.gestureEnergy) && prof.strideAmpScale > 0);
    const rig = buildCharacterRig3D(id, 1986, stubMats, stubShadowTex);
    assert.ok(rig.evidenceProp, `${id} rig must include handheld evidenceProp node`);
    assert.ok(rig.geometriesToDispose.length >= 8, `${id} rig should compose low-poly limbs cleanly`);
    assert.doesNotThrow(() => {
      rig.geometriesToDispose.forEach((g) => g.dispose());
      rig.materialsToDispose.forEach((m) => m.dispose());
    });
  }
  assert.ok(heights.size >= 6, 'Cast silhouettes should span distinct physical heights/builds');
  stubShadowTex.dispose();
  Object.values(stubMats).forEach((v) => {
    if (v && typeof (v as THREE.Material).dispose === 'function') {
      (v as THREE.Material).dispose();
    }
  });
  stdMat.dispose();
  basicMat.dispose();
});

test('v1.40.0 Voices of Blackwood: evidence/tension poses, NPC reactions, non-canonical field reflections & save bounds', () => {
  // 1. Investigator performance poses: present_evidence, reflective_pause, and tension levels 0..4
  const presentPose = computeInvestigatorTargets({
    pose: 'present_evidence',
    stridePhase: 0,
    breathPhase: 0.4,
    flashlightOn: false,
    tensionLevel: 1,
  });
  assert.ok(presentPose.rightShoulderX < -1.0, 'present_evidence extends hand forward');

  const calmIdle = computeInvestigatorTargets({
    pose: 'idle',
    stridePhase: 0,
    breathPhase: 0.6,
    flashlightOn: false,
    tensionLevel: 0,
  });
  const highTensionIdle = computeInvestigatorTargets({
    pose: 'idle',
    stridePhase: 0,
    breathPhase: 0.6,
    flashlightOn: false,
    tensionLevel: 4,
  });
  assert.ok(
    highTensionIdle.torsoPitch < calmIdle.torsoPitch && highTensionIdle.leftElbowX < calmIdle.leftElbowX,
    'Elevated tension should stiffen posture & pull shoulders/elbows closer'
  );

  const reflectivePose = computeInvestigatorTargets({
    pose: 'reflective_pause',
    stridePhase: 0,
    breathPhase: 0.9,
    flashlightOn: false,
    tensionLevel: 0,
  });
  assert.ok(reflectivePose.headPitch > 0.05 && reflectivePose.headYaw > 0.05, 'reflective_pause tilts & turns head thoughtfully');

  // 2. NPC dialogue beats & evidence reactions produce finite targets cleanly
  for (const reaction of ['match', 'guarded', 'anachronism', null] as const) {
    const npcPose = computeNpcTargets({
      archetype: 'voss',
      emote: 'idle',
      breathPhase: 0.7,
      isTalking: true,
      dialogueBeat: 3,
      evidenceReaction: reaction,
      secondCycleActive: true,
    });
    for (const val of Object.values(npcPose)) {
      assert.ok(Number.isFinite(val), `Invalid NPC target for ${reaction}`);
    }
  }

  // 4. Optional non-canonical field reflections & journal prompts cover all 15 episodes cleanly
  for (const ep of EPISODES) {
    assert.ok(
      typeof JOURNAL_REFLECTION_PROMPTS[ep.id] === 'string' && JOURNAL_REFLECTION_PROMPTS[ep.id].length > 10,
      `Missing field reflection prompt for ${ep.id}`
    );
    const refl = getInvestigatorFieldReflection({
      episodeId: ep.id,
      year: ep.year,
      locationId: ep.locationId,
      triggerKind: 'arrival',
    });
    assert.equal(refl.label, FIELD_REFLECTION_CANON_NOTICE);
    assert.ok(refl.text.length > 12);
  }
  const cycleRefl = getInvestigatorFieldReflection({
    episodeId: 's1e1',
    year: 1986,
    locationId: 'river_road',
    triggerKind: 'second_cycle',
    cycleCount: 2,
  });
  assert.equal(cycleRefl.label, FIELD_REFLECTION_CANON_NOTICE);

  // 5. Save compatibility & bounded fieldJournalByEpisode within 290KB cloud save ceiling
  const legacySave = normalizeGameState({ playerName: 'Hannah' });
  assert.deepEqual(legacySave.exploration?.fieldJournalByEpisode ?? {}, {});

  const oversizedNote = 'X'.repeat(900);
  const sanitized = normalizeGameState({
    ...legacySave,
    exploration: {
      playerPositionByEpisode: {},
      openingSeenByEpisode: { s1e1: true },
      propStatesByEpisode: {},
      fieldJournalByEpisode: {
        s1e1: oversizedNote,
        invalid_ep_key: 'should be stripped',
      },
    },
  });
  assert.equal(sanitized.exploration?.fieldJournalByEpisode?.s1e1?.length, 420);
  assert.equal(sanitized.exploration?.fieldJournalByEpisode?.invalid_ep_key, undefined);

  const cloudCheck = buildCompactCloudPayloadJson({
    ...sanitized,
    exploration: {
      playerPositionByEpisode: { s1e1: { roomId: 'bend', x: 34, depth: 0.5, facing: 'right' } },
      openingSeenByEpisode: { s1e1: true },
      propStatesByEpisode: {},
      fieldJournalByEpisode: Object.fromEntries(
        EPISODES.map((ep) => [ep.id, 'Observed 86.6 MHz seam alignment across era anchors.'])
      ),
    },
  });
  assert.ok(cloudCheck.length <= 290_000, `Cloud payload exceeded ceiling: ${cloudCheck.length}`);
  assert.equal(EPISODES.length, 15);
  assert.equal(ENDINGS.length, 6);
});

test('v1.42.0 Field Investigator: 3D equipment models, held poses, SLR field photography rules, & SignalOS persistence', () => {
  const stdMat = new THREE.MeshStandardMaterial({ color: 0x334455, flatShading: true });
  const basicMat = new THREE.MeshBasicMaterial({ color: 0x112233 });
  const stubShadowTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  stubShadowTex.needsUpdate = true;
  const stubMats = {
    wetAsphalt: stdMat,
    weatheredConcrete: stdMat,
    rustedMetal: stdMat,
    paintedSteelDark: stdMat,
    paintedSteelCruiser: stdMat,
    paintedSteelBike: stdMat,
    oldTimber: stdMat,
    warmTimber: stdMat,
    brick: stdMat,
    paper: stdMat,
    ceramicTile: stdMat,
    pineBark: stdMat,
    pineFoliageDark: stdMat,
    pineFoliageMid: stdMat,
    gravel: stdMat,
    mud: stdMat,
    grass: stdMat,
    glass: stdMat,
    fabricCoat: stdMat,
    fabricScarf: stdMat,
    leather: stdMat,
    analogueElectronics: stdMat,
    brass: stdMat,
    copperWire: stdMat,
    puddleWater: stdMat,
    skinNoir: stdMat,
    sodiumBulb: basicMat,
    headlampBeam: basicMat,
    radioCyanGlow: basicMat,
    crtGlow: basicMat,
    anomalyShard: stdMat,
    temporalCorruption: stdMat,
    eraAccent: stdMat,
    dispose: () => {},
  } as unknown as NoirMaterialLibrary;

  // 1. All 13 multi-part low-poly equipment/artifact 3D builders build & dispose cleanly
  const builtAssets = [
    buildPocketRadio3D(stubMats),
    buildDanielBicycle3D(stubMats, true),
    buildArcadeTokenAndFlyer3D(stubMats),
    buildChalkGuardrailStub3D(stubMats),
    buildFlashlight3D(stubMats, true),
    buildCassetteRecorder3D(stubMats),
    buildFieldCamera3D(stubMats),
    buildFieldNotebook3D(stubMats),
    buildCompass3D(stubMats, 0.5),
    buildTriMarkKey3D(stubMats),
    buildSubstationPass3D(stubMats),
    buildEmilSpool3D(stubMats),
    buildArchiveNegatives3D(stubMats),
  ];
  for (const built of builtAssets) {
    assert.ok(built.group.children.length >= 2, 'Equipment builder should create multi-part geometry');
    built.dispose();
  }

  // 2. CharacterRig3D includes new held equipment props & animation poses

  const invRig = buildCharacterRig3D('investigator', 1986, stubMats, stubShadowTex);
  assert.ok(invRig.cameraProp.children.length >= 2, 'Investigator rig should hold multi-part 1986 SLR camera');
  assert.ok(invRig.notebookProp.children.length >= 2, 'Investigator rig should include field notebook prop');
  assert.ok(invRig.cassetteProp.children.length >= 2, 'Investigator rig should include cassette prop');
  assert.ok(invRig.compassProp.children.length >= 2, 'Investigator rig should include brass compass prop');
  assert.equal(invRig.cameraProp.visible, false);

  const camPose = computeInvestigatorTargets({
    pose: 'camera',
    stridePhase: 0,
    breathPhase: 0.5,
    flashlightOn: false,
  });
  const nbPose = computeInvestigatorTargets({
    pose: 'notebook',
    stridePhase: 0,
    breathPhase: 0.5,
    flashlightOn: false,
  });
  assert.ok(camPose.rightShoulderX < -1.1 && camPose.rightElbowX < -0.9, 'Camera pose raises SLR to eye level');
  assert.ok(nbPose.leftElbowX < -0.6 && nbPose.headPitch > 0.15, 'Notebook pose looks down at notes');

  stubShadowTex.dispose();
  stdMat.dispose();
  basicMat.dispose();

  // 3. Field photography canonical separation & duplicate prevention
  const ep1 = EPISODES[0];
  const bendHotspots = ep1.hotspots.filter((h) => (h.roomId ?? ep1.rooms[0].id) === 'bend');
  const targets = listDesignatedPhotoTargetsForScene(ep1, 'bend', bendHotspots, null, null);
  assert.ok(targets.some((t) => t.id === 'cam_s1e1_bike'));

  const ordinarySnap = evaluateFieldPhotoCapture({
    episode: ep1,
    roomId: 'bend',
    roomName: 'Guardrail Bend',
    selectedTargetId: 'scene_general',
    roomHotspots: bendHotspots,
    existingPhotos: [],
    customAnnotation: 'Wet sodium mist along asphalt.',
  });
  assert.equal(ordinarySnap.entry.kind, 'scene');
  assert.equal(ordinarySnap.entry.isCanonicalTarget, false);
  assert.equal(ordinarySnap.entry.linkedEvidenceId, undefined);
  assert.equal(ordinarySnap.isDuplicateTarget, false);

  const evCapture = evaluateFieldPhotoCapture({
    episode: ep1,
    roomId: 'bend',
    roomName: 'Guardrail Bend',
    selectedTargetId: 'cam_s1e1_bike',
    roomHotspots: bendHotspots,
    existingPhotos: [ordinarySnap.entry],
    customAnnotation: '8.6.6 handwritten strip.',
  });
  assert.equal(evCapture.entry.kind, 'evidence');
  assert.equal(evCapture.entry.isCanonicalTarget, true);
  assert.equal(evCapture.entry.linkedEvidenceId, 'ev_bike_bell');
  assert.equal(evCapture.isDuplicateTarget, false);

  const dupCapture = evaluateFieldPhotoCapture({
    episode: ep1,
    roomId: 'bend',
    roomName: 'Guardrail Bend',
    selectedTargetId: 'cam_s1e1_bike',
    roomHotspots: bendHotspots,
    existingPhotos: [evCapture.entry],
  });
  assert.equal(dupCapture.isDuplicateTarget, true);

  // 4. SignalOS persistence bounds & compact cloud payload check
  const overflowPhotos = Array.from({ length: 32 }, (_, idx) => ({
    ...evCapture.entry,
    id: `fph_test_${idx}`,
    annotation: 'A'.repeat(400),
  }));
  const cleanOs = normalizeSignalOsState({ fieldPhotos: overflowPhotos });
  assert.equal((cleanOs.fieldPhotos ?? []).length, MAX_FIELD_PHOTOS);
  assert.ok((cleanOs.fieldPhotos?.[0]?.annotation.length ?? 0) <= 240);

  const sWithPhotos = {
    ...createInitialGameState(),
    signalOs: cleanOs,
  };
  const payloadLen = buildCompactCloudPayloadJson(sWithPhotos).length;
  assert.ok(payloadLen <= 290_000, `Cloud payload with 24 field photos exceeded ceiling: ${payloadLen}`);
});

test('v1.43.0 The Blackwood Atlas: schematic overview, investigation layers, strict spoiler masking & 3D diorama', () => {
  assert.ok(
    ATLAS_SCHEMATIC_NOTICE.includes('SCHEMATIC CARTOGRAPHY'),
    'Atlas must clearly state schematic cartography notice'
  );

  // 1. Fresh state: river_road unlocked, future sectors locked & spoiler-masked
  const initialState = createInitialGameState();
  for (const yr of [1920, 1953, 1986, 2019] as const) {
    const ov = computeAtlasOverview(initialState, yr);
    assert.equal(ov.totalSites, MAP_LOCATIONS.length);
    assert.ok(ov.edges.length >= 10, 'Connected edges should deduplicate cleanly');

    const rr = ov.byId['river_road'];
    assert.equal(rr.unlocked, true);
    assert.ok(rr.unresolvedEvidenceCount >= 1);
    assert.ok(rr.visitedRooms.length >= 1);

    const bunker = ov.byId['relay_bunker'];
    assert.equal(bunker.unlocked, false);
    assert.equal(bunker.displayLabel, 'Uncharted Sector');
    assert.equal(bunker.designation1986, 'Sector Sealed');
    assert.equal(bunker.desc, '');
    assert.equal(bunker.hasAnomalyInEra, false);
    assert.equal(bunker.unresolvedEvidenceCount, 0);
    assert.equal(bunker.visitedRooms.length, 0);
    assert.equal(bunker.discoveredEvidenceNodes.length, 0);
    assert.equal(bunker.encounteredPeople.length, 0);
    assert.equal(bunker.knownDisturbances.length, 0);
    assert.equal(bunker.linkedEpisodes.length, 0);
  }

  // 2. Scanned anomaly, inspected hotspots & encountered witness populate Caseboard layers cleanly
  const activeState = {
    ...initialState,
    inspectedHotspots: {
      ...initialState.inspectedHotspots,
      s1e1: ['hs_s1e1_bike', 'hs_s1e1_radio'],
    },
    discoveredEvidence: ['ev_bike_bell', 'ev_866_signal'],
    scannedMapAnomalies: ['river_road:1986'],
    unlockedPeople: ['daniel', 'voss'],
    relations: { ...initialState.relations, voss: 64 },
  };
  const activeOv = computeAtlasOverview(activeState, 1986);
  const activeRr = activeOv.byId['river_road'];
  assert.equal(activeRr.isEraAnomalyScanned, true);
  assert.ok(activeRr.discoveredEvidenceNodes.some((e) => e.id === 'ev_bike_bell'));
  assert.ok(activeRr.encounteredPeople.some((p) => p.personId === 'voss'));
  assert.ok(activeRr.knownDisturbances.some((d) => d.scanned === true));

  // 3. Topographical elevation & 3D Atlas build/morph/dispose safety
  const millXZ = locationToAtlasXZ(42, 12);
  const roadXZ = locationToAtlasXZ(18, 64);
  assert.ok(
    computeAtlasTerrainY(millXZ.x, millXZ.z) > computeAtlasTerrainY(roadXZ.x, roadXZ.z),
    'Northern ridge mill elevation should exceed southern river road channel'
  );

  const atlas3d = buildBlackwoodAtlas3D({
    initialEra: 1986,
    initialOverview: activeOv,
    graphicsPreset: 'balanced',
    castShadows: false,
  });
  assert.equal(atlas3d.landmarkPickMeshes.length, MAP_LOCATIONS.length);
  for (const yr of [1920, 1953, 1986, 2019] as const) {
    atlas3d.update({
      overview: computeAtlasOverview(activeState, yr),
      era: yr,
      selectedLocId: 'river_road',
      layers: DEFAULT_ATLAS_LAYERS,
      timeSec: 1.5,
      reducedMotion: false,
    });
  }
  atlas3d.dispose();
});

test('v1.44.0 Director\'s Lens: 10 templates, 7 formats, spoiler-free default, PNG validation & isolated replay gallery', () => {
  // 1. Exact 7 purpose-built export dimensions
  assert.equal(SHARE_FORMATS.length, 7);
  const expectedDims = [
    '1080x1080',
    '1080x1350',
    '1080x1920',
    '1200x675',
    '1200x630',
    '1920x1080',
    '3840x2160',
  ];
  for (const dim of expectedDims) {
    assert.ok(
      SHARE_FORMATS.some((f) => `${f.width}x${f.height}` === dim),
      `Missing required Share Studio export format ${dim}`
    );
  }

  // 2. Approved public URL policy never leaks private dev origins when unconfigured
  assert.equal(buildApprovedShareUrl('s1e1'), '');
  assert.equal(
    buildApprovedShareUrl('s1e2', 'https://signal1986.example/'),
    'https://signal1986.example/?ep=s1e2&ref=share'
  );

  // 3. PNG header signature + IHDR dimension validation
  const validPng = new Uint8Array(32);
  validPng.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
  const dv = new DataView(validPng.buffer);
  dv.setUint32(16, 1200, false);
  dv.setUint32(20, 630, false);
  const okCheck = validatePngBytes(validPng);
  assert.equal(okCheck.valid, true);
  assert.equal(okCheck.width, 1200);
  assert.equal(okCheck.height, 630);
  assert.equal(validatePngBytes(new Uint8Array([1, 2, 3])).valid, false);

  // 4. Fresh state strictly gates unearned templates (zero fabricated achievements/endings/scores)
  const freshState = createInitialGameState();
  const freshTemplates = listShareTemplates(freshState, false);
  assert.equal(freshTemplates.length, 10);
  assert.equal(freshTemplates.find((t) => t.id === 'episode')?.available, true);
  assert.equal(freshTemplates.find((t) => t.id === 'profile')?.available, true);
  assert.equal(freshTemplates.find((t) => t.id === 'dossier')?.available, true);
  assert.equal(freshTemplates.find((t) => t.id === 'season')?.available, false);
  assert.equal(freshTemplates.find((t) => t.id === 'ending')?.available, false);
  assert.equal(freshTemplates.find((t) => t.id === 'second_cycle')?.available, false);
  assert.equal(freshTemplates.find((t) => t.id === 'arcade')?.available, false);
  assert.equal(freshTemplates.find((t) => t.id === 'photo_mode')?.available, false);

  // 5. Spoiler-free defaults hide canonical ending titles, evidence descriptions & secret achievements
  const ep1 = EPISODES[0];
  const richState = normalizeGameState({
    ...freshState,
    playerName: 'Maren Test',
    highestEpisodeIndex: 4,
    completedEpisodes: ['s1e1', 's1e2', 's1e3', 's1e4', 's1e5'],
    discoveredEvidence: ['ev_bike_bell'],
    unlockedAchievements: [ACHIEVEMENTS[0].id],
    unlockedEndings: [ENDINGS[0].id],
    cycleCount: 2,
    cycleHistory: [
      {
        cycleNumber: 1,
        playerName: 'Maren Test',
        endingId: ENDINGS[0].id,
        endingCode: ENDINGS[0].code,
        endingTitle: ENDINGS[0].title,
        route: 'TRUTHSEEKER',
        casePct: 72,
        paradox: 30,
        trust: 65,
        completedAt: '2026-12-18T00:00:00Z',
      },
    ],
    arcade: {
      ...freshState.arcade,
      scores: { ...freshState.arcade.scores, runner: 1450 },
      gamesPlayed: 3,
    },
  });

  const richTemplates = listShareTemplates(richState, true);
  assert.equal(richTemplates.every((t) => t.available), true, 'All 10 templates unlock cleanly with real progress');

  const shieldedEnding = buildShareCardViewModel({
    template: 'ending',
    format: 'og_1200x630',
    state: richState,
    episode: ep1,
    includeSpoilers: false,
    includeStats: false,
    includeBranding: true,
    showLabels: true,
    colorGrade: 'noir_original',
    fieldNote: '',
  });
  assert.equal(shieldedEnding.title, 'Final Transmission Logged');
  assert.ok(!shieldedEnding.title.includes(ENDINGS[0].title));
  assert.equal(shieldedEnding.stats.length, 0, 'Personal stats hidden until opted in');

  const openEnding = buildShareCardViewModel({
    template: 'ending',
    format: 'og_1200x630',
    state: richState,
    episode: ep1,
    includeSpoilers: true,
    includeStats: true,
    includeBranding: true,
    showLabels: true,
    colorGrade: 'sodium_amber',
    fieldNote: 'Unforgettable finale.',
  });
  assert.equal(openEnding.title, ENDINGS[0].title);
  assert.ok(openEnding.stats.length === 4);

  const fn = buildExportFilename('episode', 's1e1', SHARE_FORMATS[4]);
  assert.equal(fn, 'signal-1986-episode-s1e1-1200x630.png');

  // 6. Isolated Cinematic Replay Gallery exposes strictly unlocked moments & never mutates state
  const replays = collectUnlockedCinematicReplays(richState);
  assert.ok(replays.some((r) => r.category === 'introduction' && r.episodeId === 's1e1'));
  assert.ok(replays.some((r) => r.category === 'ending' && r.endingId === ENDINGS[0].id));
  assert.ok(
    !replays.some((r) => r.episodeId === 's3e4'),
    'Locked future episodes must never appear in Cinematic Replay Gallery'
  );
  const session = createIsolatedReplaySession(replays[0], richState);
  assert.equal(verifyReplayIsolationUnchanged(session, richState), true);
});

test('v1.45.0 Beyond the Signal — Brand identity, 4 key art files, 15 covers, 15 social templates, 6 campaigns & honest press kit', () => {

  // 1. Original SVG brand logos exist on disk and declare clean vector roots
  assert.equal(BRAND_LOGOS.length, 4);
  for (const logo of BRAND_LOGOS) {
    const abs = path.join(process.cwd(), 'public', logo.svgPath.replace(/^\//, ''));
    assert.ok(fs.existsSync(abs), `Missing SVG brand asset: ${abs}`);
    const content = fs.readFileSync(abs, 'utf8');
    assert.ok(content.includes('<svg'), `${logo.svgPath} must be valid SVG`);
  }
  assert.ok(BRAND_PALETTE.length >= 6);
  assert.ok(BRAND_TYPOGRAPHY.length >= 4);
  assert.ok(BRAND_ICONOGRAPHY.length >= 6);

  // 2. All 4 official text-free key art files exist on disk and are labeled concept_key_art
  assert.equal(OFFICIAL_KEY_ART.length, 4);
  for (const art of OFFICIAL_KEY_ART) {
    assert.equal(art.textFree, true);
    assert.equal(art.classification, 'concept_key_art');
    const abs = path.join(process.cwd(), art.filePath);
    assert.ok(fs.existsSync(abs), `Missing key art image: ${abs}`);
    const stat = fs.statSync(abs);
    assert.ok(stat.size > 10_000, `Key art image unexpectedly small: ${art.filePath}`);
  }

  // 3. Coordinated 15 canonical episode covers + 3 season posters
  assert.equal(EPISODE_COVERS.length, EPISODES.length);
  for (const ep of EPISODES) {
    const cov = EPISODE_COVERS.find((c) => c.episodeId === ep.id);
    assert.ok(cov, `Missing episode cover for ${ep.id}`);
    assert.equal(cov!.title, ep.title, `Cover title must match canonical title for ${ep.id}`);
    assert.equal(cov!.code, ep.code);
  }
  assert.equal(SEASON_POSTERS.length, 3);

  // 4. All 15 reusable social creative template categories with captions
  assert.equal(SOCIAL_CREATIVE_TEMPLATES.length, 15);
  for (const tpl of SOCIAL_CREATIVE_TEMPLATES) {
    assert.ok(tpl.caption.trim().length > 20, `Template ${tpl.id} must include a ready-to-post caption`);
    assert.ok(tpl.headline.trim().length > 4);
  }

  // 5. All 6 coordinated campaign concepts present
  const requiredCampaigns = [
    'The Signal Is Still Broadcasting',
    'What Happened at 02:12?',
    'Blackwood Across Time',
    'The People of Blackwood',
    'Inside the Investigation',
    'Building Blackwood',
  ];
  assert.equal(CAMPAIGN_CONCEPTS.length, 6);
  for (const title of requiredCampaigns) {
    assert.ok(
      CAMPAIGN_CONCEPTS.some((c) => c.title === title),
      `Missing campaign concept: ${title}`
    );
  }

  // 6. Press kit uses developer placeholders and distinguishes concept art vs gameplay
  assert.ok(PRESS_KIT.releaseDateStatus.includes('[DEVELOPER'));
  assert.ok(PRESS_KIT.developerPlaceholder.includes('[DEVELOPER'));
  assert.ok(PRESS_KIT.contactEmailPlaceholder.includes('[DEVELOPER'));
  assert.ok(PRESS_KIT.mediaNote.toLowerCase().includes('concept'));
  const md = buildPressKitMarkdown();
  assert.ok(md.includes('DARK SERIES: SIGNAL 1986'));
  assert.ok(!/\b(?:IGN|Metacritic|Game of the Year|Award[- ]Winning|10\/10)\b/i.test(md), 'No invented scores/awards');

  // 7. Every asset manifest path exists on disk
  assert.ok(ASSET_MANIFEST.length >= 20);
  for (const entry of ASSET_MANIFEST) {
    const abs = path.join(process.cwd(), entry.path.replace(/^\//, ''));
    assert.ok(fs.existsSync(abs), `Asset manifest entry missing on disk: ${entry.path}`);
  }
  const json = JSON.parse(buildAssetManifestJson());
  assert.equal(json.assets.length, ASSET_MANIFEST.length);
  assert.equal(json.version, APP_VERSION);
});

test('v1.46.1 Operation Stability — Shared WebGL lifecycle, CSS tokens, storage keys, boundaries, Signal Run teaser & architecture docs', () => {
  // 1. Shared WebGL lifecycle module used by all 5 Three.js renderers
  const lifecycleSrc = fs.readFileSync(path.join(process.cwd(), 'src/utils/webglLifecycle.ts'), 'utf8');
  assert.ok(lifecycleSrc.includes('isSoftwareWebGL'));
  assert.ok(lifecycleSrc.includes('attachWebGLContextHandlers'));
  assert.ok(lifecycleSrc.includes('disposeThreeObjectTree'));

  const webglFiles = [
    'src/components/exploration/Temporal3DViewport.tsx',
    'src/components/exploration/EvidenceThreeViewer.tsx',
    'src/components/panels/BlackwoodAtlas3DViewport.tsx',
    'src/components/visuals/AnomalyThreeStage.tsx',
    'src/components/visuals/ThreeSignalGlobe.tsx',
  ];
  for (const rel of webglFiles) {
    const src = fs.readFileSync(path.join(process.cwd(), rel), 'utf8');
    assert.ok(src.includes('webglLifecycle'), `${rel} must reuse shared webglLifecycle helper`);
    assert.ok(!src.includes('SOFTWARE_GPU_REGEX'), `${rel} must not keep duplicate SOFTWARE_GPU_REGEX`);
  }

  // 2. ThreeSignalGlobe now guards WebGL context loss & offscreen frames
  const globeSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/visuals/ThreeSignalGlobe.tsx'), 'utf8');
  assert.ok(globeSrc.includes('attachWebGLContextHandlers'));
  assert.ok(globeSrc.includes('IntersectionObserver'));

  // 3. App.tsx uses STORAGE_KEY constants (no hardcoded localStorage keys)
  const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(!appSrc.includes("localStorage.removeItem('signal1986_state_v1')"));
  assert.ok(!appSrc.includes("localStorage.removeItem('signal1986_slots_v1')"));
  assert.ok(appSrc.includes('STORAGE_KEY_STATE'));
  assert.ok(appSrc.includes('STORAGE_KEY_SLOTS'));
  assert.ok(appSrc.includes('SectionErrorBoundary'));

  // 4. ErrorBoundary exposes SectionErrorBoundary
  const ebSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/pwa/ErrorBoundary.tsx'), 'utf8');
  assert.ok(ebSrc.includes('export class SectionErrorBoundary'));

  // 5. CSS defines semantic --z-* scale & single consolidated prefers-reduced-motion block
  const cssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('--z-modal:'));
  assert.ok(cssSrc.includes('--z-media-studio:'));
  const rmMatches = cssSrc.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)/g) ?? [];
  assert.equal(rmMatches.length, 1, 'Duplicate prefers-reduced-motion media queries must be consolidated');

  // 6. 3-Round Signal Run homepage teaser exists and connects cleanly to S1 E1
  const teaserSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/arcade/SignalRunTeaserModal.tsx'), 'utf8');
  assert.ok(teaserSrc.includes('onStartEpisodeOne'));
  assert.ok(teaserSrc.includes('86.6 FM'));
  assert.ok(teaserSrc.includes('Enter S1 E1: The Dead Frequency'));
  assert.ok(appSrc.includes('SignalRunTeaserModal'));

  // 7. Architecture & Technical Debt register exists
  const archPath = path.join(process.cwd(), 'docs/ARCHITECTURE.md');
  assert.ok(fs.existsSync(archPath), 'docs/ARCHITECTURE.md must exist');
  const archSrc = fs.readFileSync(archPath, 'utf8');
  assert.ok(archSrc.includes('Technical Debt Register'));
  assert.ok(archSrc.includes('durableStorage.ts'));
});

test('v1.46.3–v1.46.5 Operation Stability — Version sync, save integrity, conflict guard, Gamepad deadzone, PWA NetworkOnly & CI', () => {
  // 1. Authoritative version matches package.json
  const pkg = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
  assert.equal(pkg.version, APP_VERSION);

  // 2. Save inspection guards malformed JSON, future schema, and checksum drift without silent delete
  assert.equal(validateAndInspectSave('{cut off').valid, false);
  const future = validateAndInspectSave(JSON.stringify({ version: SAVE_SCHEMA_VERSION + 5, state: {} }));
  assert.equal(future.valid, false);
  assert.equal(future.incompatibleFutureSchema, true);

  const sampleState = { playerName: 'Tester', episode: 's1e1' };
  const validChecksum = computeSaveChecksum(JSON.stringify(sampleState));
  const okSave = validateAndInspectSave(
    JSON.stringify({ version: SAVE_SCHEMA_VERSION, checksum: validChecksum, state: sampleState })
  );
  assert.equal(okSave.valid, true);
  assert.equal(okSave.checksumValid, true);

  const tampered = validateAndInspectSave(
    JSON.stringify({ version: SAVE_SCHEMA_VERSION, checksum: 'deadbeef', state: sampleState })
  );
  assert.equal(tampered.valid, false);
  assert.equal(tampered.checksumValid, false);

  // 3. Conflict resolution strictly protects newer local saves & flags divergent progress
  assert.equal(
    resolveSaveConflict(
      { cycle: 1, casePct: 40, completedEpisodes: 3, updatedAtMs: 500_000, source: 'local' },
      { cycle: 1, casePct: 40, completedEpisodes: 3, updatedAtMs: 0, source: 'cloud' }
    ),
    'keep_local'
  );
  assert.equal(
    resolveSaveConflict(
      { cycle: 2, casePct: 60, completedEpisodes: 8, updatedAtMs: 900_000, source: 'local' },
      { cycle: 1, casePct: 40, completedEpisodes: 5, updatedAtMs: 880_000, source: 'cloud' }
    ),
    'keep_local'
  );
  assert.equal(
    resolveSaveConflict(
      { cycle: 1, casePct: 50, completedEpisodes: 6, updatedAtMs: 900_000, source: 'local' },
      { cycle: 1, casePct: 80, completedEpisodes: 10, updatedAtMs: 200_000, source: 'cloud' }
    ),
    'prompt_user'
  );
  assert.equal(classifyStorageError(new Error('QuotaExceededError')).kind, 'quota_exceeded');

  // 4. Cloud save never synthesizes Date.now() for missing server timestamps
  const cloudSrc = fs.readFileSync(path.join(process.cwd(), 'src/state/cloudSave.ts'), 'utf8');
  assert.ok(cloudSrc.includes('computeSaveChecksum'));
  assert.ok(cloudSrc.includes(': 0,'));

  // 5. Gamepad deadzone helper suppresses drift and clamps full tilt
  assert.equal(applyGamepadDeadZone(0.05, 0.05, 0.18).magnitude, 0);
  const full = applyGamepadDeadZone(1, 1, 0.18, 1.2);
  assert.ok(full.magnitude <= 1.0001 && full.magnitude > 0.99);

  // 6. PWA excludes dev-only promo art & keeps Firebase endpoints NetworkOnly
  const viteSrc = fs.readFileSync(path.join(process.cwd(), 'vite.config.ts'), 'utf8');
  assert.ok(viteSrc.includes('key_art_*'));
  assert.ok(viteSrc.includes('NetworkOnly'));

  // 7. CI workflow, CHANGELOG, Operation Stability report & standout Signal Run teaser card exist
  assert.ok(fs.existsSync(path.join(process.cwd(), '.github/workflows/ci.yml')));
  assert.ok(fs.existsSync(path.join(process.cwd(), 'CHANGELOG.md')));
  assert.ok(fs.existsSync(path.join(process.cwd(), 'docs/OPERATION_STABILITY.md')));
  const landingSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  assert.ok(landingSrc.includes('ORBIT ARCADE · 1986'));
});

test('v1.47.0 The Invisible Details — SIGNAL RUNNER teaser match, micro-interactions, character grounding, anti-overlap toasts, credits & 6 ending palettes', () => {
  const root = process.cwd();

  // 1. Rebuilt 3-round teaser genuinely matches in-game SIGNAL RUNNER mechanics
  const teaserSrc = fs.readFileSync(path.join(root, 'src/components/arcade/SignalRunTeaserModal.tsx'), 'utf8');
  assert.ok(teaserSrc.includes('temporal fractures'), 'Teaser must describe temporal fractures');
  assert.ok(teaserSrc.includes('overhead static arcs'), 'Teaser must describe overhead static arcs');
  assert.ok(teaserSrc.includes('amber 86.6 fragments'), 'Teaser must describe amber 86.6 fragments');
  assert.ok(teaserSrc.includes('COYOTE_WINDOW') && teaserSrc.includes('JUMP_BUFFER_WINDOW'));
  assert.ok(teaserSrc.includes('maxCombo') && teaserSrc.includes('Math.min(8, s.combo + 1)'));
  assert.ok(teaserSrc.includes('useGamepad') && teaserSrc.includes('Duck / Slide'));

  // 2. Micro-interaction pure puddle ripple math stays bounded & periodic
  const ripA = computePuddleRippleState(0.2, 0);
  const ripB = computePuddleRippleState(2.6, 0);
  assert.ok(Math.abs(ripA.scale - ripB.scale) < 0.001, 'Ripple curve must loop cleanly');
  assert.ok(ripA.opacity >= 0 && ripA.opacity <= 0.45);
  const lwSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/livingWorld3D.ts'), 'utf8');
  assert.ok(lwSrc.includes('buildPuddleRipple3D'));
  assert.ok(lwSrc.includes('buildAmbientDustDrift3D'));
  assert.ok(lwSrc.includes('buildAnimatedMachineryDial3D'));

  // 3. Character contact shadow & stop-settle inertia behave physically and respect reducedMotion
  assert.ok(computeContactShadowScale('crouch').sx > computeContactShadowScale('idle').sx);
  assert.ok(computeContactShadowScale('turn').sx < computeContactShadowScale('idle').sx);
  const settleWalkStop = computeStopSettleOffset(4.2, 0, false);
  assert.ok(settleWalkStop.pitchImpulse > 0 && settleWalkStop.pelvisDip > 0);
  const settleReduced = computeStopSettleOffset(4.2, 0, true);
  assert.equal(settleReduced.pitchImpulse, 0);
  assert.equal(settleReduced.pelvisDip, 0);

  // 4. App feedback toast suppresses overlap during achievement celebrations
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  assert.ok(
    appSrc.includes('{toast && !modalBlocked && !activeAchievementDef && !unlockBanner && ('),
    'Toast must not overlap modals, achievement banners, or unlock banners'
  );

  // 5. All 6 canonical endings have distinct cinematography entries & Credits modal exists
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  assert.ok(landingSrc.includes('title-living-drift'));
  assert.ok(landingSrc.includes('ORBIT ARCADE · 1986'));
  for (const end of ENDINGS) {
    assert.ok(
      landingSrc.includes(`${end.id}:`),
      `Ending ${end.id} missing dedicated ENDING_CINEMATOGRAPHY entry`
    );
  }
  const creditsSrc = fs.readFileSync(path.join(root, 'src/components/modals/CreditsModal.tsx'), 'utf8');
  assert.ok(creditsSrc.includes('Lawi Osino Odera'));
  assert.ok(creditsSrc.includes('Three.js'));

  // 6. Consolidated reduced-motion block guards new animations
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('.title-living-drift'));
  assert.ok(cssSrc.includes('.toast-settle-in'));
  assert.equal((cssSrc.match(/@media\s*\(prefers-reduced-motion:\s*reduce\)/g) ?? []).length, 1);

  // 7. Polish report exists on disk
  assert.ok(fs.existsSync(path.join(root, 'docs/POLISH_REPORT_V147.md')));
});

test('v1.47.1–v1.47.2 Framing & Pocket Blackwood — Adaptive camera profiles, off-screen projection fix, pointer guard, rig craft & Touch Controls 2.0', () => {
  const root = process.cwd();

  // 1. All 8 mobile/tablet viewports + desktop widescreen + ultrawide resolve exact camera profiles
  const matrix: Array<[number, number, boolean, string]> = [
    [320, 568, true, 'mobile_portrait'],
    [360, 640, true, 'mobile_portrait'],
    [390, 844, true, 'mobile_portrait'],
    [430, 932, true, 'mobile_portrait'],
    [844, 390, true, 'mobile_landscape'],
    [932, 430, true, 'mobile_landscape'],
    [768, 1024, true, 'tablet_portrait'],
    [1024, 768, true, 'tablet_landscape'],
    [1440, 900, false, 'desktop_widescreen'],
    [2560, 1080, false, 'desktop_ultrawide'],
  ];
  for (const [w, h, touch, expected] of matrix) {
    assert.equal(
      resolveViewportCameraProfile(w, h, touch),
      expected,
      `Viewport ${w}x${h} (touch=${touch}) should resolve ${expected}`
    );
    const frame = computeAdaptiveCameraFrame({
      width: w,
      height: h,
      baseFov: 38,
      baseCamY: 2.35,
      baseZDist: 9.8,
      baseLookY: 1.05,
      isTouchDevice: touch,
    });
    assert.equal(frame.profileId, expected);
    assert.ok(frame.fov >= 26 && frame.fov <= 58, `FOV bounded for ${w}x${h}`);
    assert.ok(frame.zDist >= 5.5 && frame.zDist <= 17.5, `zDist bounded for ${w}x${h}`);
  }

  // Gameplay-mode overrides layer cleanly over viewport profiles
  assert.equal(
    computeAdaptiveCameraFrame({
      width: 390,
      height: 844,
      baseFov: 38,
      baseCamY: 2.35,
      baseZDist: 9.8,
      baseLookY: 1.05,
      dialogueOpen: true,
      isTouchDevice: true,
    }).profileId,
    'dialogue'
  );
  assert.equal(
    computeAdaptiveCameraFrame({
      width: 1440,
      height: 900,
      baseFov: 38,
      baseCamY: 2.35,
      baseZDist: 9.8,
      baseLookY: 1.05,
      inspectingEvidence: true,
    }).profileId,
    'evidence_inspection'
  );
  assert.equal(
    computeAdaptiveCameraFrame({
      width: 1440,
      height: 900,
      baseFov: 38,
      baseCamY: 2.35,
      baseZDist: 9.8,
      baseLookY: 1.05,
      photoModeActive: true,
    }).profileId,
    'photo_mode'
  );

  // 2. Off-screen & behind-camera markers are explicitly hidden instead of clamped
  const inView = classifyProjectedNdc(0, 0, 0.2);
  assert.equal(inView.visible, true);
  assert.equal(inView.offscreenEdge, null);

  const behind = classifyProjectedNdc(0, 0, 1.2);
  assert.equal(behind.visible, false);

  const offRight = classifyProjectedNdc(1.4, 0, 0.3);
  assert.equal(offRight.visible, false);
  assert.equal(offRight.offscreenEdge, 'right');

  const offLeft = classifyProjectedNdc(-1.2, 0, 0.3);
  assert.equal(offLeft.visible, false);
  assert.equal(offLeft.offscreenEdge, 'left');

  // 3. Competing 2D/3D pointer handlers disabled across ALL 15 episodes when WebGL active
  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');
  assert.equal(
    (stageSrc.match(/if\s*\(\s*webGlActive\s*\)\s*return;/g) ?? []).length >= 2,
    true,
    'Both pointer move and background click must guard on webGlActive'
  );
  assert.equal(
    stageSrc.includes('isS1E1 && webGlActive'),
    false,
    'Legacy S1E1-only WebGL pointer guard must be removed'
  );

  // 4. Refined character rig silhouettes present
  const rigSrc = fs.readFileSync(path.join(root, 'src/assets/3d/characters/characterRig.ts'), 'utf8');
  assert.ok(rigSrc.includes('bootCuff'));
  assert.ok(rigSrc.includes('toeCap'));
  assert.ok(rigSrc.includes('cuff'));
  assert.ok(rigSrc.includes('thumb'));

  // 5. Touch Controls 2.0 invariants
  const touchSrc = fs.readFileSync(path.join(root, 'src/components/exploration/TouchControls.tsx'), 'utf8');
  for (const token of [
    'setPointerCapture',
    'onPointerCancel',
    'onLostPointerCapture',
    'visibilitychange',
    'orientationchange',
    'leftHanded',
    'disabled',
  ]) {
    assert.ok(touchSrc.includes(token), `TouchControls.tsx missing required invariant: ${token}`);
  }

  // 6. Expandable objective readout in ExplorationHUD
  const hudSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationHUD.tsx'), 'utf8');
  assert.ok(hudSrc.includes('objectiveExpanded'));
  assert.ok(hudSrc.includes('aria-expanded'));

  // 7. Device profile hook & framing/pocket report exist
  assert.ok(fs.existsSync(path.join(root, 'src/hooks/useDeviceProfile.ts')));
  assert.ok(fs.existsSync(path.join(root, 'docs/FRAMING_POCKET_REPORT_V147.md')));
});

test('v1.47.3–v1.47.4 Desktop Cinematic & Interface Refinement — Shell profiles, rebindable keys, unified Gamepad, design tokens & HUD controls', () => {
  const root = process.cwd();

  // 1. All 5 desktop display profiles resolve expected shell IDs & non-zero bounds
  const desktopMatrix: Array<[number, number, string]> = [
    [1366, 768, 'laptop_compact'],
    [1920, 1080, 'desktop_fhd'],
    [2560, 1440, 'desktop_qhd'],
    [3840, 2160, 'desktop_4k'],
    [3440, 1440, 'desktop_ultrawide'],
  ];
  for (const [w, h, expected] of desktopMatrix) {
    const p = resolveDesktopShellProfile(w, h);
    assert.equal(p.id, expected, `Desktop ${w}x${h} should resolve ${expected}`);
    assert.ok(p.maxHudWidthPx >= 1200 && p.maxHudWidthPx <= 2800);
    assert.ok(p.recommendedHudScale >= 0.85 && p.recommendedHudScale <= 1.25);
  }

  // 2. Rebindable keys & secondary Arrow/Space safety fallbacks
  const custom = resolveKeyBindings({ moveUp: 'i', interact: 'Enter' });
  assert.equal(custom.moveUp, 'i');
  assert.equal(custom.moveLeft, DEFAULT_KEY_BINDINGS.moveLeft);
  assert.equal(matchesKeyBinding('i', 'moveUp', custom), true);
  assert.equal(matchesKeyBinding('ArrowUp', 'moveUp', custom), true);
  assert.equal(matchesKeyBinding('Enter', 'interact', custom), true);
  assert.equal(matchesKeyBinding(' ', 'interact', custom), true);

  // 3. Input-device prompt glyphs switch accurately between keyboard, gamepad & touch
  assert.equal(getInputPromptSpec('keyboard', custom).interact, 'Enter');
  assert.equal(getInputPromptSpec('gamepad').interact, 'A');
  assert.equal(getInputPromptSpec('gamepad').pause, 'Start');
  assert.equal(getInputPromptSpec('touch').interact, 'Tap');

  // 4. Single unified useGamepad hook wired across main stage, arcade, teaser & settings
  const hookSrc = fs.readFileSync(path.join(root, 'src/hooks/useGamepad.ts'), 'utf8');
  assert.ok(hookSrc.includes('onDisconnect') && hookSrc.includes('DEFAULT_GAMEPAD_BUTTON_MAP'));
  assert.ok(hookSrc.includes('connectedRef'));

  for (const file of [
    'src/components/exploration/ExplorationStage.tsx',
    'src/components/arcade/ArcadeScreen.tsx',
    'src/components/arcade/SignalRunTeaserModal.tsx',
    'src/components/overlays/Overlays.tsx',
  ]) {
    assert.ok(
      fs.readFileSync(path.join(root, file), 'utf8').includes('useGamepad'),
      `Expected unified useGamepad integration in ${file}`
    );
  }

  // 5. Desktop HUD exposes fullscreen toggle, pause button, immersive mode & scaling
  const hudSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationHUD.tsx'), 'utf8');
  assert.ok(hudSrc.includes('onToggleFullscreen'));
  assert.ok(hudSrc.includes('onOpenPause'));
  assert.ok(hudSrc.includes('data-hud-chrome'));

  // 6. Settings modal includes Desktop HUD & Controller block + shared design tokens in index.css
  const overlaysSrc = fs.readFileSync(path.join(root, 'src/components/overlays/Overlays.tsx'), 'utf8');
  assert.ok(overlaysSrc.includes('DesktopControllerSettingsBlock'));
  assert.ok(overlaysSrc.includes('Immersive HUD'));
  assert.ok(overlaysSrc.includes('HUD Scale'));

  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');
  assert.ok(cssSrc.includes('--hud-scale'));
  assert.ok(cssSrc.includes('--btn-h-touch'));
  assert.ok(cssSrc.includes('data-immersive-hud="true"'));

  // 7. Report exists on disk
  assert.ok(fs.existsSync(path.join(root, 'docs/DESKTOP_UI_REPORT_V147.md')));
});

test('Global Signal Network 2.0 — Historical persistence lifecycle, 5-range filtering, source status, rolling 24h expiry, 3D world map & landing fixes', () => {
  const root = process.cwd();
  const now = Date.UTC(2026, 11, 19, 12, 0, 0);
  const hour = 3_600_000;
  const day = 86_400_000;

  const sampleBeacons = [
    // Old (>30d) historical beacon in Nairobi
    { countryCode: 'KE', countryName: 'Kenya', region: 'Nairobi County', city: 'Nairobi', lat: -1.3, lng: 36.8, episodeId: 's1e1', createdAtMs: now - 45 * day },
    // 10d old beacon in Berlin (inside 30d & all, outside 7d & 24h)
    { countryCode: 'DE', countryName: 'Germany', region: 'Berlin', city: 'Berlin', lat: 52.5, lng: 13.4, episodeId: 's1e3', createdAtMs: now - 10 * day },
    // 3d old beacon in Tokyo (inside 7d, 30d & all, outside 24h)
    { countryCode: 'JP', countryName: 'Japan', region: 'Tokyo', city: 'Tokyo', lat: 35.7, lng: 139.7, episodeId: 's2e1', createdAtMs: now - 3 * day },
    // 2h old beacon in Toronto (inside 24h, 7d, 30d & all)
    { countryCode: 'CA', countryName: 'Canada', region: 'Ontario', city: 'Toronto', lat: 43.7, lng: -79.4, episodeId: 's1e2', createdAtMs: now - 2 * hour },
    // Older beacon in Toronto (35d ago) to confirm firstSeenAt tracks earliest timestamp
    { countryCode: 'CA', countryName: 'Canada', region: 'Ontario', city: 'Toronto', lat: 43.7, lng: -79.4, episodeId: 's1e1', createdAtMs: now - 35 * day },
  ];

  // 1. All History includes >24h & >30d archived beacons and tracks firstSeenAt accurately
  const allData = buildGlobalRelayMapFromBeacons({
    expressNodes: [],
    expressLiveCount: 0,
    beacons: sampleBeacons,
    expressOk: true,
    cloudOk: true,
    range: 'all',
    nowMs: now,
  });
  assert.equal(allData.sourceStatus, 'both');
  assert.equal(allData.nodes.length, 4);
  assert.equal(allData.totalBuckets, 4);
  assert.equal(allData.truncated, false);
  const torontoAll = allData.nodes.find((n) => n.city === 'Toronto');
  assert.ok(torontoAll, 'Toronto must exist in all-history view');
  assert.equal(torontoAll.recentCount, 1, 'Only 1 Toronto beacon is within the last 24h');
  assert.equal(torontoAll.historicalCount, 2, 'Both Toronto beacons count in historical total');
  assert.equal(torontoAll.firstSeenAt, new Date(now - 35 * day).toISOString());
  assert.equal(torontoAll.lastSeenAt, new Date(now - 2 * hour).toISOString());

  // 2. Signal >24h old excluded from 24h range, while 7d/30d/live behave accurately
  const r24h = buildGlobalRelayMapFromBeacons({ beacons: sampleBeacons, expressOk: true, cloudOk: true, range: '24h', nowMs: now });
  assert.deepEqual(r24h.nodes.map((n) => n.city), ['Toronto']);

  const r7d = buildGlobalRelayMapFromBeacons({ beacons: sampleBeacons, expressOk: true, cloudOk: true, range: '7d', nowMs: now });
  assert.deepEqual(new Set(r7d.nodes.map((n) => n.city)), new Set(['Toronto', 'Tokyo']));

  const r30d = buildGlobalRelayMapFromBeacons({ beacons: sampleBeacons, expressOk: true, cloudOk: true, range: '30d', nowMs: now });
  assert.deepEqual(new Set(r30d.nodes.map((n) => n.city)), new Set(['Toronto', 'Tokyo', 'Berlin']));

  const rLive = buildGlobalRelayMapFromBeacons({ beacons: sampleBeacons, expressOk: true, cloudOk: true, range: 'live', nowMs: now });
  assert.equal(rLive.nodes.length, 0);

  // 3. Unavailable archive is NEVER disguised as an empty zero-history archive
  const archiveDown = buildGlobalRelayMapFromBeacons({
    expressNodes: [],
    beacons: [],
    expressOk: true,
    cloudOk: false,
    archiveError: 'permission-denied',
    range: 'all',
    nowMs: now,
  });
  assert.equal(archiveDown.sourceStatus, 'archive_unavailable');
  assert.equal(archiveDown.archiveError, 'permission-denied');

  const bothDown = buildGlobalRelayMapFromBeacons({
    expressNodes: [],
    beacons: [],
    expressOk: false,
    cloudOk: false,
    range: 'all',
    nowMs: now,
  });
  assert.equal(bothDown.sourceStatus, 'both_unavailable');

  // 4. Aggregated daily & monthly timeline buckets built strictly from real timestamps
  assert.ok(allData.timelineDaily.length >= 4, 'Daily timeline should contain distinct real beacon dates');
  assert.ok(allData.timelineMonthly.length >= 2, 'Monthly timeline should span multiple real months');
  assert.equal(allData.timelineDaily[allData.timelineDaily.length - 1]?.cumulativeCount, 5);

  // 5. Source invariants: persistence retry state machine, rolling 24h map expiry & no silent catch
  const clientSrc = fs.readFileSync(path.join(root, 'src/telemetry/telemetryClient.ts'), 'utf8');
  assert.equal(clientSrc.includes('worldSignalSent = true'), false, 'Premature worldSignalSent lock must be removed');
  assert.ok(clientSrc.includes("beaconStatus = 'recorded'"));
  assert.ok(clientSrc.includes('BEACON_RETRY_DELAYS_MS'));
  assert.ok(clientSrc.includes('startAfter(cursor)'));
  assert.ok(clientSrc.includes('getRelayDiagnosticsState'));
  assert.ok(clientSrc.includes('retryPendingWorldSignal'));
  assert.ok(clientSrc.includes('fetchGlobalRelayLiveOnly'));

  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
  assert.ok(serverSrc.includes('recentSessionLastSeen: Map<string, number>'));
  assert.equal(serverSrc.includes('recentSessionIds: Set<string>'), false);

  // 6. ThreeSignalGlobe renders real world-atlas outlines & InstancedMesh (no 45/90 slice truncation)
  const globeSrc = fs.readFileSync(path.join(root, 'src/components/visuals/ThreeSignalGlobe.tsx'), 'utf8');
  assert.ok(globeSrc.includes('world-atlas/countries-110m.json'));
  assert.ok(globeSrc.includes('buildWorldOutlineGeometry'));
  assert.ok(globeSrc.includes('THREE.InstancedMesh'));
  assert.equal(globeSrc.includes('nodes.slice(0, isSoftware ? 45 : 90)'), false);

  // 7. Global Signal Network modal, owner diagnostics & landing screenshot overlap fixes
  const modalSrc = fs.readFileSync(path.join(root, 'src/components/modals/GlobalRelayMapModal.tsx'), 'utf8');
  assert.ok(modalSrc.includes('Global Signal Network'));
  assert.ok(modalSrc.includes('Search country, region, or city'));
  assert.ok(modalSrc.includes('Approximate city-level hub'));
  assert.ok(modalSrc.includes('Load Older Archive'));

  const ownerSrc = fs.readFileSync(path.join(root, 'src/components/modals/OwnerTelemetryModal.tsx'), 'utf8');
  assert.ok(ownerSrc.includes('Global Signal Network Diagnostics'));
  assert.ok(ownerSrc.includes('retryPendingWorldSignal'));

  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  const landingOnlySrc = landingSrc.slice(0, landingSrc.indexOf('SETUP SCREEN'));
  assert.ok(landingOnlySrc.includes('Global Signal Network'));
  assert.equal(landingOnlySrc.includes('viewport-lock-lg'), false, 'LandingScreen must not clip vertically on short desktop viewports');

  const pwaSrc = fs.readFileSync(path.join(root, 'src/components/pwa/PWAControls.tsx'), 'utf8');
  assert.ok(pwaSrc.includes('top: \'calc(4rem + env(safe-area-inset-top, 0px))\''), 'Update toast must sit clear of the bottom-left S1 card');

  // 8. Firestore rules remain hardened (no PII allowed in world_signals)
  const rulesSrc = fs.readFileSync(path.join(root, 'firestore.rules'), 'utf8');
  assert.ok(rulesSrc.includes('function isValidWorldSignal'));
  assert.ok(rulesSrc.includes('allow update: if false;'));
  assert.equal(rulesSrc.includes("'email'"), true); // Only inside AdminMember check
});

test('v1.48.1 Unified Movement — Input controller, diagonal normalization, dead zones, displacement-driven gait, obstacle stalling & 3D walkable raycast', () => {
  const root = process.cwd();

  // 1. Dead zone & vector normalization helpers
  const insideDz = applyAnalogDeadZone(0.1, 0.08, 0.18, 1);
  assert.equal(insideDz.magnitude, 0, 'Input inside radial dead zone must yield zero output');
  const diagVec = normalizeMoveVector(1, 1);
  assert.ok(Math.abs(diagVec.magnitude - 1) < 0.001, 'Diagonal vector must normalize to unit length');
  assert.ok(Math.abs(diagVec.x - Math.SQRT1_2) < 0.001 && Math.abs(diagVec.y - Math.SQRT1_2) < 0.001);

  // 2. UnifiedInputController: diagonal normalization, manual cancel of click-to-walk, brisk clearing & full reset
  const ctrl = new UnifiedInputController({ deadZone: 0.18 });
  ctrl.setWaypoints(
    [
      { x: 40, depth: 0.5 },
      { x: 55, depth: 0.5 },
    ],
    { brisk: true, pendingTargetId: 'hs_test' }
  );
  let frame = ctrl.resolveFrame();
  assert.equal(frame.source, 'waypoint');
  assert.equal(frame.input.brisk, true, 'Double-click waypoint run sets autoWalkBrisk');

  // Advance through path completion: brisk MUST clear automatically
  ctrl.advanceWaypoint();
  assert.equal(ctrl.getSnapshot().autoWalkBrisk, true);
  const done = ctrl.advanceWaypoint();
  assert.equal(done.finishedTargetId, 'hs_test');
  assert.equal(ctrl.getSnapshot().autoWalkBrisk, false, 'autoWalkBrisk must clear when path completes');

  // Manual keyboard diagonal input cancels active waypoint & brisk immediately
  ctrl.setWaypoints([{ x: 70, depth: 0.5 }], { brisk: true, pendingTargetId: 'hs_other' });
  ctrl.setKeyboardDir('right', true);
  ctrl.setKeyboardDir('up', true);
  frame = ctrl.resolveFrame();
  assert.equal(frame.source, 'keyboard');
  assert.equal(ctrl.getWaypoints().length, 0, 'Manual input must cancel click-to-walk immediately');
  assert.equal(ctrl.getSnapshot().autoWalkBrisk, false, 'Manual cancel must clear autoWalkBrisk');
  assert.ok(Math.abs((frame.input.moveMagnitude ?? 0) - 1) < 0.001, 'Keyboard diagonal moveMagnitude must equal 1');

  // Analog gamepad inside dead zone produces zero movement
  ctrl.clearKeyboard();
  ctrl.setGamepadSample(0.08, 0.05, 0.18, 1);
  frame = ctrl.resolveFrame();
  assert.equal(frame.source, 'none');
  assert.equal(frame.input.moveMagnitude, 0);

  // Touch analog move + resetAll guarantees zero stuck state
  ctrl.setTouchAnalog(0.7, 0.7);
  ctrl.setTouchBrisk(true);
  assert.equal(ctrl.resolveFrame().source, 'touch');
  ctrl.resetAll();
  frame = ctrl.resolveFrame();
  assert.equal(frame.source, 'none');
  assert.equal(frame.input.brisk, false);
  assert.equal(frame.input.left, false);
  assert.equal(frame.input.right, false);

  // 3. Kinematics: diagonal physical speed matches cardinal speed & clean stop has zero creep
  const s1e1 = episodeById.get('s1e1')!;
  const bend = resolveExplorationScene(s1e1, 'bend');

  let card = createInitialKinematics(bend, { x: 40, depth: 0.5, facing: 'right' });
  let diag = createInitialKinematics(bend, { x: 40, depth: 0.5, facing: 'right' });
  let cardSpeed = 0;
  let diagSpeed = 0;
  for (let i = 0; i < 30; i++) {
    const cr = stepCharacterKinematics(
      card,
      { left: false, right: true, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
      bend,
      1 / 60,
      { flashlightOn: false, radioOpen: false, isInspecting: false }
    );
    card = cr.state;
    cardSpeed = cr.actualSpeedMps;

    const dr = stepCharacterKinematics(
      diag,
      { left: false, right: true, up: true, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
      bend,
      1 / 60,
      { flashlightOn: false, radioOpen: false, isInspecting: false }
    );
    diag = dr.state;
    diagSpeed = dr.actualSpeedMps;
  }
  assert.ok(
    Math.abs(cardSpeed - diagSpeed) < 0.15,
    `Diagonal physical speed (${diagSpeed.toFixed(2)}) must match cardinal speed (${cardSpeed.toFixed(2)})`
  );

  // Release stops cleanly with zero residual velocity
  for (let i = 0; i < 30; i++) {
    const stop = stepCharacterKinematics(
      card,
      { left: false, right: false, up: false, down: false, brisk: false, targetX: null, targetDepth: null, waypoints: [] },
      bend,
      1 / 60,
      { flashlightOn: false, radioOpen: false, isInspecting: false }
    );
    card = stop.state;
  }
  assert.equal(card.vx, 0, 'Character velocity must snap cleanly to zero after release');
  assert.equal(card.isMoving, false);

  // 4. Displacement-driven footsteps & obstacle stalling detection
  // River Road drainage boulder blocks x=70..76 at depth=0.84..0.98
  let stalled = createInitialKinematics(bend, { x: 69.3, depth: 0.9, facing: 'right' });
  let sawBlocked = false;
  let pulsesWhileBlocked = 0;
  for (let i = 0; i < 40; i++) {
    const res = stepCharacterKinematics(
      stalled,
      { left: false, right: false, up: false, down: false, brisk: false, targetX: 74, targetDepth: 0.9, waypoints: [{ x: 74, depth: 0.9 }] },
      bend,
      1 / 60,
      { flashlightOn: false, radioOpen: false, isInspecting: false }
    );
    stalled = res.state;
    if (res.displacementMeters < 0.004 && res.stepPulse) pulsesWhileBlocked += 1;
    if (res.blockedPath) sawBlocked = true;
  }
  assert.equal(pulsesWhileBlocked, 0, 'Blocked character must not emit footsteps in place');
  assert.equal(sawBlocked, true, 'Stalled waypoint path must emit blockedPath so navigation cancels cleanly');

  // 5. Exact Liang–Barsky segment vs obstacle check (diagonal miss vs hit)
  const obs = { minX: 40, maxX: 50, minDepth: 0.4, maxDepth: 0.6 };
  assert.equal(segmentIntersectsObstacle(30, 0.2, 42, 0.85, obs), false, 'Diagonal segment bypassing obstacle should not report hit');
  assert.equal(segmentIntersectsObstacle(30, 0.5, 60, 0.5, obs), true, 'Horizontal segment crossing obstacle must report hit');

  // 6. Source invariants across viewport, touch controls, device profile & stage
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  assert.ok(vpSrc.includes('walkable_surface_proxy'));
  assert.ok(vpSrc.includes('intersectObjects(bundle.walkableMeshes, false)'));

  const touchSrc = fs.readFileSync(path.join(root, 'src/components/exploration/TouchControls.tsx'), 'utf8');
  for (const token of ['onAnalogMove', 'dpad', 'OPACITY_STEPS', 'pagehide', 'h-12 w-12', 'onToggleFlashlight', 'onToggleRadio', 'onToggleCamera']) {
    assert.ok(touchSrc.includes(token), `TouchControls.tsx missing v1.48.1 invariant: ${token}`);
  }

  const profileSrc = fs.readFileSync(path.join(root, 'src/hooks/useDeviceProfile.ts'), 'utf8');
  assert.ok(profileSrc.includes('detectTouchCapability'));

  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');
  assert.ok(stageSrc.includes('UnifiedInputController'));
  assert.ok(stageSrc.includes('clearAllMovementInputs'));
  assert.ok(stageSrc.includes('photoModeOpen'));
  assert.ok(stageSrc.includes('blockedPath'));
});

test('v1.48.2 Noir Render Pipeline — Lighting director, presets, beveled/puddle geometry, PBR maps, live NPC swap & graded Photo Mode', () => {
  const root = process.cwd();

  // 1. S1E1 benchmark profiles & complete coverage across all 15 episodes & rooms
  const s1e1Bend = resolveLightingProfile('s1e1', 'bend', 1986);
  const s1e1Tree = resolveLightingProfile('s1e1', 'treeline', 1986);
  assert.equal(s1e1Bend.profileId, 's1e1:bend:1986:rain');
  assert.equal(s1e1Tree.profileId, 's1e1:treeline:1986:rain');
  assert.notEqual(s1e1Bend.key.colorHex, s1e1Tree.key.colorHex, 'S1E1 rooms must have distinct lighting profiles');
  assert.ok(s1e1Bend.rim.intensity > 1.0 && s1e1Bend.fill.intensity > 0.35);

  let roomsChecked = 0;
  for (const ep of EPISODES) {
    const rooms = new Set<string>(ep.rooms?.map((r) => r.id) ?? ['bend']);
    for (const roomId of rooms) {
      roomsChecked += 1;
      const weather = inferRoomWeather(ep.id, roomId, ep.year);
      const prof = resolveLightingProfile(ep.id, roomId, ep.year, weather);
      assert.ok(prof.key.intensity > 0 && prof.fill.intensity > 0 && prof.rim.intensity > 0);
      assert.ok(prof.hemi.intensity > 0 && prof.fog.density > 0 && prof.fog.density < 0.08);
      assert.ok(prof.shadow.normalBias > 0 && prof.shadow.bias < 0 && prof.shadow.radius > 1);
      assert.ok(prof.grade.exposure > 0.8 && prof.grade.exposure < 1.6);
      const fb = buildFallbackCanvasGradeFilter(prof.grade);
      assert.ok(fb.cssFilter.includes('contrast(') && fb.cssFilter.includes('saturate('));
      assert.ok(fb.vignetteOpacity >= 0 && fb.vignetteOpacity <= 0.6);
    }
  }
  assert.ok(roomsChecked >= 15, `Expected to validate all episode rooms, checked ${roomsChecked}`);

  // 2. Graphics presets & software WebGL degradation policy
  const perf = getGraphicsRenderSpec('performance', false);
  const bal = getGraphicsRenderSpec('balanced', false);
  const cin = getGraphicsRenderSpec('cinematic', false);
  const sw = getGraphicsRenderSpec('cinematic', true);

  assert.equal(perf.allowPostProcessing, false);
  assert.equal(perf.allowTransmission, false);
  assert.equal(perf.allowShadows, false);

  assert.equal(bal.allowPostProcessing, true);
  assert.equal(bal.allowBloom, true);
  assert.equal(bal.allowTransmission, false);
  assert.equal(bal.shadowMapSize, 1024);

  assert.equal(cin.allowPostProcessing, true);
  assert.equal(cin.allowBloom, true);
  assert.equal(cin.allowTransmission, true);
  assert.equal(cin.grainEnabled, true);
  assert.ok(cin.shadowMapSize <= 1536, 'Shadow map resolution must stay capped <= 1536');

  assert.equal(sw.allowPostProcessing, false, 'Software WebGL must skip post-processing for responsiveness');
  assert.equal(sw.allowTransmission, false);
  assert.equal(sw.maxDpr, 1);

  // 3. Procedural chamfered box & irregular rain puddle geometries are finite & textured
  const bevel = createBeveledBoxGeometry(1.2, 0.8, 0.6, 0.025, 1);
  const bPos = bevel.attributes.position;
  const bNorm = bevel.attributes.normal;
  assert.ok(bPos && bPos.count > 24, 'Beveled box should contain chamfered faces beyond a 24-vert cube');
  assert.ok(bNorm && bNorm.count === bPos.count);
  for (let i = 0; i < bPos.count; i++) {
    assert.ok(Number.isFinite(bPos.getX(i)) && Number.isFinite(bPos.getY(i)) && Number.isFinite(bPos.getZ(i)));
  }
  bevel.dispose();

  const puddle = createIrregularPuddleGeometry(1986, 1.4, 0.9, 20);
  const pPos = puddle.attributes.position;
  const pUv = puddle.attributes.uv;
  assert.ok(pPos && pPos.count >= 20);
  assert.ok(pUv && pUv.count === pPos.count);
  puddle.dispose();

  // 4. Temporal3DViewport invariants: no speakerId scene rebuild, lighting director, EffectComposer & Photo Mode parity
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  assert.equal(
    /\[props\.episodeId,\s*props\.roomId,\s*props\.year,\s*props\.graphicsPreset,\s*props\.speakerId\]/.test(vpSrc),
    false,
    'props.speakerId must NOT trigger full WebGL/scene reconstruction'
  );
  for (const token of [
    'resolveLightingProfile',
    'createNoirEnvironmentMap',
    'getGraphicsRenderSpec',
    'createAAAPostPipeline',
    'buildFallbackCanvasGradeFilter',
    'desiredNpcArchetype !== currentNpcArchetype',
    'walkable_surface_proxy',
    'intersectObjects(bundle.walkableMeshes, false)',
  ]) {
    assert.ok(vpSrc.includes(token), `Temporal3DViewport.tsx missing v1.48.2 invariant: ${token}`);
  }

  // 5. PBR material maps, S1E1 benchmark scene & shared beveled prop rollout invariants
  const matSrc = fs.readFileSync(path.join(root, 'src/assets/3d/materials/noirMaterials.ts'), 'utf8');
  for (const token of ['SRGBColorSpace', 'NoColorSpace', 'normalMap', 'clearcoatRoughnessMap', 'metalnessMap', 'sheen', 'allowTransmission', 'updateWaterRipples']) {
    assert.ok(matSrc.includes(token), `noirMaterials.ts missing PBR invariant: ${token}`);
  }

  const riverSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/riverRoadScene3D.ts'), 'utf8');
  for (const token of ['createIrregularPuddleGeometry', 'createVolumetricShaftMaterial', 'createGroundLightPoolMaterial', 'createContactShadowPlane', 'createBeveledBoxGeometry']) {
    assert.ok(riverSrc.includes(token), `riverRoadScene3D.ts missing benchmark invariant: ${token}`);
  }

  const propsSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/roomProps3D.ts'), 'utf8');
  assert.ok(propsSrc.includes('createBeveledBoxGeometry'), 'Shared roomProps3D builders must apply selective bevels');

  const ldSrc = fs.readFileSync(path.join(root, 'src/assets/3d/lighting/lightingDirector3D.ts'), 'utf8');
  assert.ok(ldSrc.includes('(col - 0.45) * uContrast + 0.45'), 'Grading shader must use sRGB mid-grey pivot after OutputPass');
});

test('v1.48.3 Character Studio — ShadowMap fix, articulated rigs, locomotion state machine, foot planting, eye tracking & glTF clip adapter', () => {
  const root = process.cwd();

  // 1. Removed THREE.PCFSoftShadowMap must be gone from both 3D viewports
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  const atlasSrc = fs.readFileSync(path.join(root, 'src/components/panels/BlackwoodAtlas3DViewport.tsx'), 'utf8');
  assert.equal(vpSrc.includes('PCFSoftShadowMap'), false, 'Temporal3DViewport must not use removed PCFSoftShadowMap');
  assert.equal(atlasSrc.includes('PCFSoftShadowMap'), false, 'BlackwoodAtlas3DViewport must not use removed PCFSoftShadowMap');
  assert.ok(vpSrc.includes('THREE.PCFShadowMap'));
  assert.ok(atlasSrc.includes('THREE.PCFShadowMap'));

  // 2. All 9 canonical archetypes across eras build cleanly with ankles, eyes, coatHem, hand sockets & toolProp
  const stdMat = new THREE.MeshStandardMaterial({ color: 0x334455, flatShading: true });
  const basicMat = new THREE.MeshBasicMaterial({ color: 0x112233 });
  const stubShadowTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  stubShadowTex.needsUpdate = true;
  const stubMats = {
    wetAsphalt: stdMat,
    weatheredConcrete: stdMat,
    rustedMetal: stdMat,
    paintedSteelDark: stdMat,
    paintedSteelCruiser: stdMat,
    paintedSteelBike: stdMat,
    oldTimber: stdMat,
    warmTimber: stdMat,
    brick: stdMat,
    paper: stdMat,
    ceramicTile: stdMat,
    pineBark: stdMat,
    pineFoliageDark: stdMat,
    pineFoliageMid: stdMat,
    gravel: stdMat,
    mud: stdMat,
    grass: stdMat,
    glass: stdMat,
    fabricCoat: stdMat,
    fabricScarf: stdMat,
    leather: stdMat,
    analogueElectronics: stdMat,
    brass: stdMat,
    copperWire: stdMat,
    puddleWater: stdMat,
    skinNoir: stdMat,
    sodiumBulb: basicMat,
    headlightGlow: basicMat,
    radioCyanGlow: basicMat,
    crtGlow: basicMat,
    anomalyShard: stdMat,
    temporalCorruption: stdMat,
    eraAccent: stdMat,
    dispose: () => {},
  } as unknown as NoirMaterialLibrary;

  const archetypes: CharacterArchetypeId[] = [
    'investigator',
    'voss',
    'maren',
    'emil',
    'hannah',
    'daniel',
    'lukas',
    'jonas',
    'operator',
  ];
  const eras = [1920, 1953, 1986, 2019] as const;

  for (const id of archetypes) {
    const props = getCharacterBodyProportions(id);
    assert.ok(props.shoulderWidthScale > 0.8 && props.hipWidthScale > 0.8 && props.headScale > 0.9);
    const rig = buildCharacterRig3D(id, eras[archetypes.indexOf(id) % eras.length], stubMats, stubShadowTex);
    assert.ok(rig.leftAnkle && rig.rightAnkle, `${id} missing ankle joints`);
    assert.ok(rig.leftEye && rig.rightEye, `${id} missing eye-tracking pivots`);
    assert.ok(rig.coatHem, `${id} missing articulated coatHem`);
    assert.ok(rig.leftHandSocket && rig.rightHandSocket, `${id} missing hand sockets`);
    assert.ok(rig.toolProp, `${id} missing machinery toolProp`);
    assert.equal(rig.propSockets.notebook, rig.leftHandSocket, 'Notebook must seat in left hand socket');
    assert.equal(rig.propSockets.flashlight, rig.rightHandSocket, 'Flashlight must seat in right hand socket');
    assert.equal(rig.propSockets.radio, rig.rightHandSocket, 'Radio must seat in right hand socket');
    assert.equal(rig.propSockets.camera, rig.rightHandSocket, 'Camera must seat in right hand socket');
    assert.equal(rig.propSockets.tool, rig.rightHandSocket, 'Tool must seat in right hand socket');

    // Verify equipment visibility toggling via applyMotionTargetsToRig
    const opTarget = computeInvestigatorTargets({
      pose: 'operate',
      stridePhase: 0,
      breathPhase: 0.6,
      flashlightOn: false,
      archetype: id,
    });
    applyMotionTargetsToRig(rig, opTarget, 1 / 60, 'right', {
      showFlashlight: false,
      showRadio: false,
      showTool: true,
    });
    assert.equal(rig.toolProp.visible, true);
    assert.equal(rig.flashlightProp.visible, false);

    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
  }
  stubShadowTex.dispose();
  stdMat.dispose();
  basicMat.dispose();

  // 3. Shared locomotion state machine: anticipate -> walk -> brisk -> stop -> idle & instant cancel
  let st = createLocomotionMachineState();
  assert.equal(st.currentState, 'idle');

  st = stepLocomotionStateMachine(st, { pose: 'walk', actualSpeedMps: 1.8, stridePhase: 0.3 }, 1 / 60);
  assert.equal(st.currentState, 'anticipate', 'Starting from rest triggers brief visual anticipation');

  for (let i = 0; i < 12; i++) {
    st = stepLocomotionStateMachine(st, { pose: 'walk', actualSpeedMps: 1.9, stridePhase: i * 0.25 }, 1 / 60);
  }
  assert.equal(st.currentState, 'walk');

  st = stepLocomotionStateMachine(st, { pose: 'brisk', actualSpeedMps: 3.1, stridePhase: 3.2 }, 1 / 60);
  assert.equal(st.currentState, 'brisk');

  st = stepLocomotionStateMachine(st, { pose: 'idle', actualSpeedMps: 0.0, stridePhase: 3.2 }, 1 / 60);
  assert.equal(st.currentState, 'stop', 'Stopping from brisk enters weighted stop settle');

  for (let i = 0; i < 20; i++) {
    st = stepLocomotionStateMachine(st, { pose: 'idle', actualSpeedMps: 0.0, stridePhase: 3.2 }, 1 / 60);
  }
  assert.equal(st.currentState, 'idle');

  // Contextual pose must cancel immediately when player begins moving (zero cinematic lock)
  st = stepLocomotionStateMachine(st, { pose: 'operate', actualSpeedMps: 0, stridePhase: 0, isOperating: true }, 1 / 60);
  assert.equal(st.currentState, 'operate');
  st = stepLocomotionStateMachine(
    st,
    { pose: 'operate', actualSpeedMps: 1.6, stridePhase: 0.2, isOperating: true, movementActive: true },
    1 / 60
  );
  assert.ok(st.currentState === 'anticipate' || st.currentState === 'walk', 'Movement must interrupt operate immediately');

  // 4. Frame-rate stability (30 Hz vs 60 Hz vs 120 Hz converge cleanly to finite bounds)
  for (const hz of [30, 60, 120]) {
    let sim = createLocomotionMachineState();
    const dt = 1 / hz;
    for (let i = 0; i < hz; i++) {
      sim = stepLocomotionStateMachine(sim, { pose: 'walk', actualSpeedMps: 2.0, stridePhase: i * dt * 4.2 }, dt);
      assert.ok(Number.isFinite(sim.speedBlend) && Number.isFinite(sim.transitionAlpha));
    }
    assert.equal(sim.currentState, 'walk');
  }

  // 5. Foot-plant FK solver keeps stance grounded and avoids hovering/sinking
  const idleY = computeFootPlantPelvisY({ leftHipX: 0, leftKneeX: 0.04, leftAnkleX: -0.02, rightHipX: 0, rightKneeX: 0.04, rightAnkleX: -0.02 });
  const crouchY = computeFootPlantPelvisY({ leftHipX: -0.92, leftKneeX: 1.65, leftAnkleX: -0.45, rightHipX: -0.45, rightKneeX: 1.18, rightAnkleX: -0.35 });
  assert.ok(idleY >= 0.7 && idleY <= 0.74, `Standing pelvisY should be ~0.72, got ${idleY}`);
  assert.ok(crouchY < idleY, 'Crouched pelvisY must drop below standing height');

  // 6. NPC eye tracking stays anatomically clamped under extreme look inputs
  const npcExtreme = computeNpcTargets({
    archetype: 'maren',
    emote: 'idle',
    breathPhase: 0.5,
    isTalking: false,
    lookYaw: 2.5,
    lookPitch: -1.8,
  });
  assert.ok(Math.abs(npcExtreme.eyeYaw) <= 0.28 && Math.abs(npcExtreme.eyePitch) <= 0.16);
  assert.ok(Math.abs(npcExtreme.headYaw) <= 0.48 && Math.abs(npcExtreme.headPitch) <= 0.34);

  // 7. Optional glTF adapter defaults empty (zero 404s without Blender) & maps clips accurately
  assert.equal(Object.keys(CHARACTER_GLTF_ASSET_MAP).length, 0, 'Default glTF asset map must stay empty when no GLB assets are bundled');
  const clips = ['Rig_Idle', 'Rig_Walk', 'Rig_FastRun', 'Rig_Interact', 'Rig_Talk'];
  assert.equal(matchClipToLocomotionState(clips, 'idle'), 'Rig_Idle');
  assert.equal(matchClipToLocomotionState(clips, 'walk'), 'Rig_Walk');
  assert.equal(matchClipToLocomotionState(clips, 'brisk'), 'Rig_FastRun');
  assert.equal(matchClipToLocomotionState(clips, 'operate'), 'Rig_Interact');
  assert.equal(matchClipToLocomotionState(clips, 'converse'), 'Rig_Talk');
  assert.equal(matchClipToLocomotionState([], 'idle'), null);

  // 8. Viewport integrates locomotion state machine & optional glTF adapter
  assert.ok(vpSrc.includes('stepLocomotionStateMachine'));
  assert.ok(
    vpSrc.includes('tryUpgradeCharacterAssetWithGltf') && vpSrc.includes('createUnifiedCharacterAsset'),
    'Temporal3DViewport must use unified hybrid character asset provider wrapping loadOptionalGltfCharacter'
  );
  assert.ok(vpSrc.includes('computeContactShadowScale'));
});

test("v1.48.4 Director's Camera — Composition profiles, dead zones, establishing/two-shot/discovery framing, marker culling, resize sync & environment craftsmanship", () => {
  const root = path.resolve(import.meta.dirname, '..');

  // 1. All viewport camera profiles & gameplay shot modes behave distinctly and stay bounded
  const base = { baseFov: 36, baseCamY: 2.15, baseZDist: 10.6, baseLookY: 1.05 };
  const desktop = computeAdaptiveCameraFrame({ ...base, width: 1280, height: 720 });
  const ultrawide = computeAdaptiveCameraFrame({ ...base, width: 2560, height: 1080 });
  const tabLand = computeAdaptiveCameraFrame({ ...base, width: 1024, height: 768, isTouchDevice: true });
  const tabPort = computeAdaptiveCameraFrame({ ...base, width: 768, height: 1024, isTouchDevice: true });
  const mobLand = computeAdaptiveCameraFrame({ ...base, width: 844, height: 390, isTouchDevice: true });
  const mobPort = computeAdaptiveCameraFrame({ ...base, width: 390, height: 844, isTouchDevice: true });
  const establishing = computeAdaptiveCameraFrame({ ...base, width: 1280, height: 720, establishingActive: true });
  const dialogue = computeAdaptiveCameraFrame({ ...base, width: 1280, height: 720, dialogueOpen: true });
  const evidence = computeAdaptiveCameraFrame({ ...base, width: 1280, height: 720, inspectingEvidence: true });
  const photo = computeAdaptiveCameraFrame({ ...base, width: 1280, height: 720, photoModeActive: true });

  assert.equal(desktop.profileId, 'desktop_widescreen');
  assert.equal(ultrawide.profileId, 'desktop_ultrawide');
  assert.equal(tabLand.profileId, 'tablet_landscape');
  assert.equal(tabPort.profileId, 'tablet_portrait');
  assert.equal(mobLand.profileId, 'mobile_landscape');
  assert.equal(mobPort.profileId, 'mobile_portrait');
  assert.equal(establishing.profileId, 'establishing');
  assert.equal(dialogue.profileId, 'dialogue');
  assert.equal(evidence.profileId, 'evidence_inspection');
  assert.equal(photo.profileId, 'photo_mode');
  assert.ok(establishing.zDist > desktop.zDist, 'Establishing shot pulls wider than standard desktop');
  assert.ok(mobPort.zDist > desktop.zDist && mobPort.fov > desktop.fov, 'Portrait mobile reframes wider & farther');
  assert.ok(evidence.zDist < desktop.zDist, 'Evidence inspection moves closer');

  // 2. Accessibility & camera stability preferences suppress sway, look-ahead, and fog
  const stableFrame = computeAdaptiveCameraFrame({
    ...base,
    width: 1280,
    height: 720,
    establishingActive: true,
    cameraStability: true,
  });
  assert.notEqual(stableFrame.profileId, 'establishing', 'Stable camera skips establishing pull-back');
  assert.equal(stableFrame.lookAheadScale, 0);
  assert.equal(stableFrame.swayScale, 0);
  assert.ok(stableFrame.deadZoneX >= 0.95);

  const reducedFrame = computeAdaptiveCameraFrame({
    ...base,
    width: 1280,
    height: 720,
    reducedMotion: true,
  });
  assert.equal(reducedFrame.swayScale, 0);
  assert.equal(reducedFrame.lookAheadScale, 0);

  const hiVisFrame = computeAdaptiveCameraFrame({
    ...base,
    width: 1280,
    height: 720,
    highVisibility: true,
  });
  assert.ok(hiVisFrame.fogScale <= 0.62, `High-visibility mode must soften fog haze, got ${hiVisFrame.fogScale}`);

  // 3. Dead-zone filter holds camera steady on micro-shifts and tracks beyond threshold
  assert.equal(applyCameraDeadZone(1.0, 1.35, 0.55), 1.0, 'Inside dead zone holds steady');
  assert.equal(applyCameraDeadZone(1.0, 0.55, 0.55), 1.0, 'On dead zone boundary holds steady');
  const outside = applyCameraDeadZone(1.0, 3.0, 0.55);
  assert.ok(Math.abs(outside - 2.45) < 1e-6, `Expected dead-zone edge follow 2.45, got ${outside}`);

  // 4. Composition framing: establishing, dialogue two-shot, discovery lead, nearby POI bias
  const estX = computeCameraCompositionTarget({
    playerWorldX: -4.0,
    nearbyPointsX: [0, 2, 4],
    establishingActive: true,
    profileId: 'establishing',
    panFollowScale: 1,
    baseTargetX: -4.0,
  });
  assert.ok(estX > -4.0, 'Establishing shot leans toward room landmark cluster');

  const twoShotX = computeCameraCompositionTarget({
    playerWorldX: -2.0,
    npcWorldX: 4.0,
    dialogueOpen: true,
    profileId: 'dialogue',
    panFollowScale: 1,
    baseTargetX: -2.0,
  });
  assert.ok(twoShotX > -1.0 && twoShotX < 2.5, `Dialogue two-shot must frame midpoint, got ${twoShotX}`);

  const discX = computeCameraCompositionTarget({
    playerWorldX: 0,
    discoveryTargetX: 3.5,
    profileId: 'desktop_widescreen',
    panFollowScale: 1,
    baseTargetX: 0,
  });
  assert.ok(discX > 0 && discX <= 2.1, `Discovery framing leads moderately toward target, got ${discX}`);

  const poiX = computeCameraCompositionTarget({
    playerWorldX: 0,
    nearbyPointsX: [3.2, 4.1],
    profileId: 'desktop_widescreen',
    panFollowScale: 1,
    baseTargetX: 0,
  });
  assert.ok(poiX > 0, 'Nearby interaction points gently bias lead space');

  // 5. stepCameraDirector honors dead zone, cameraStability & two-shot midpoint
  const s1e1Scene = resolveExplorationScene(EPISODES[0], 'bend');
  const cam0 = createInitialCameraDirector(s1e1Scene, 50, 0.5);
  const stableStep = stepCameraDirector(cam0, 51.2, 0.5, 'right', s1e1Scene, 1 / 60, {
    reducedMotion: false,
    cinematicCamera: true,
    cameraStability: true,
    discoveryFocus: false,
    dialogueFocus: false,
    anomalyIntensity: 0.8,
  });
  assert.equal(stableStep.distortion, 0, 'cameraStability suppresses camera distortion');
  assert.equal(stableStep.zoom, 1, 'cameraStability keeps zoom fixed at 1');

  const camNeutral = createInitialCameraDirector(s1e1Scene, 50, 0.5, false);
  const estStep = stepCameraDirector(camNeutral, 50, 0.5, 'right', s1e1Scene, 0.05, {
    reducedMotion: false,
    cinematicCamera: true,
    discoveryFocus: false,
    dialogueFocus: false,
    establishingFocus: true,
    anomalyIntensity: 0,
  });
  assert.ok(estStep.zoom < 1, `Establishing mode smoothly pulls zoom wider than 1, got ${estStep.zoom}`);

  // 6. Off-screen & behind-camera marker culling (never clamps genuine off-screen markers)
  assert.equal(classifyProjectedNdc(0, 0, 1.4).visible, false, 'Behind-camera Z>1 must hide');
  assert.equal(classifyProjectedNdc(-1.3, 0, 0.2).visible, false, 'Off-left must hide');
  assert.equal(classifyProjectedNdc(1.3, 0, 0.2).visible, false, 'Off-right must hide');
  assert.equal(classifyProjectedNdc(0, 0.1, 0.2).visible, true, 'In-frame anchor remains visible');

  // 7. Source-level invariants: NPC/player marker culling, resize anchor invalidation & environment craftsmanship
  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  const roomPropsSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/roomProps3D.ts'), 'utf8');
  const atmoSrc = fs.readFileSync(path.join(root, 'src/assets/3d/atmosphere/atmosphereSystem3D.ts'), 'utf8');
  const rrSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/riverRoadScene3D.ts'), 'utf8');

  // Both NPC and playerHead check proj.visible before rendering overlays
  const visChecks = stageSrc.match(/if \(isHybrid3D && proj && !proj\.visible\) return null;/g) ?? [];
  assert.ok(visChecks.length >= 5, `Expected >=5 3D visibility culling checks (NPC, player, puzzle, props, hotspots), found ${visChecks.length}`);
  assert.ok(vpSrc.includes('forceAnchorReproject = true'), 'ResizeObserver must invalidate anchor projection cache');
  assert.ok(vpSrc.includes('updateInteriorAmbientMotion'), 'Viewport must tick interior curtain ambient drift');
  assert.ok(vpSrc.includes('computeCameraCompositionTarget'), 'Viewport must use Director composition helper');
  assert.ok(vpSrc.includes('applyCameraDeadZone'), 'Viewport must apply horizontal dead zone');
  assert.ok(roomPropsSrc.includes('window_curtain_l') && roomPropsSrc.includes('exit_threshold_l'), 'Room shell includes curtains and doorway threshold glow');
  assert.ok(roomPropsSrc.includes('updateInteriorAmbientMotion'), 'roomProps3D exports curtain ambient drift updater');
  assert.ok(atmoSrc.includes('rippleMesh') && atmoSrc.includes('windGust'), 'Atmosphere includes rain ripples and cohesive wind gust');
  assert.ok(rrSrc.includes('lanternLight') && rrSrc.includes('rippleMesh'), 'River Road includes treeline exit lantern and puddle rain ripples');

  // 8. Canonical S1E1 evidence & puzzle coordinates remain intact & reachable
  const bend = resolveExplorationScene(EPISODES[0], 'bend');
  const treeline = resolveExplorationScene(EPISODES[0], 'treeline');
  const bendMinX = Math.min(...bend.corridors.map((c) => c.minX));
  const bendMaxX = Math.max(...bend.corridors.map((c) => c.maxX));
  const treeMinX = Math.min(...treeline.corridors.map((c) => c.minX));
  const treeMaxX = Math.max(...treeline.corridors.map((c) => c.maxX));
  assert.ok(bendMinX <= 34 && bendMaxX >= 64, 'S1E1 bend bike & radio reachable');
  assert.ok(treeline.puzzleAnchor.x >= treeMinX && treeline.puzzleAnchor.x <= treeMaxX, 'S1E1 treeline receiver reachable');
});

test('v1.49.0 Character Renaissance — Art Bible, era variants, PBR materials, 9 facial expressions, blinking, sculpted rigs across quality tiers & character lighting', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const archetypes: CharacterArchetypeId[] = [
    'investigator',
    'voss',
    'maren',
    'emil',
    'hannah',
    'daniel',
    'lukas',
    'jonas',
    'operator',
  ];

  // 1. All 9 canonical characters defined with distinct silhouettes, hairstyles & skin tones
  const hairStyles = new Set<string>();
  for (const id of archetypes) {
    const spec = CHARACTER_ART_BIBLE[id];
    assert.ok(spec, `Missing Character Art Bible entry for ${id}`);
    assert.ok(spec.heightScale >= 0.85 && spec.heightScale <= 1.1);
    assert.ok(spec.signatureAccessories.length >= 4);
    hairStyles.add(spec.hairStyle);
  }
  assert.ok(hairStyles.size >= 8, `Expected >=8 distinct hairstyles, got ${hairStyles.size}`);

  // Era continuity variants (Voss 1953/1986, Maren 1953/1986/2019, Investigator across eras)
  const voss1953 = resolveCharacterArtSpec('voss', 1953);
  const voss1986 = resolveCharacterArtSpec('voss', 1986);
  assert.equal(voss1953.headwear, 'fedora');
  assert.equal(voss1986.headwear, 'police_cap');
  assert.notEqual(voss1953.hairHex, voss1986.hairHex, 'Voss ages visibly between 1953 and 1986');

  const maren1986 = resolveCharacterArtSpec('maren', 1986);
  const maren2019 = resolveCharacterArtSpec('maren', 2019);
  assert.notEqual(maren1986.hairHex, maren2019.hairHex, 'Maren turns silver-streaked in 2019');

  // 2. Shared character PBR material module is Node-safe and creates complete material sets
  const texSet = getSharedCharacterTextures();
  assert.ok(texSet && 'woolAlbedo' in texSet && 'leatherRoughness' in texSet);
  for (const quality of ['performance', 'balanced', 'cinematic'] as const) {
    const cMats = createCharacterPbrMaterials(voss1986, { quality });
    assert.ok(cMats.coatMat && cMats.skinMat && cMats.scarfMat && cMats.hairMat && cMats.eyelidMat);
    assert.equal(cMats.coatMat.sheen > 0, quality !== 'performance');
    cMats.materialsToDispose.forEach((m) => m.dispose());
  }

  // 3. All 11 canonical expressions produce distinct, finite facial targets & honor reducedMotion blinks
  assert.equal(ALL_CHARACTER_EXPRESSIONS.length, 11);
  const signatures = new Set<string>();
  for (const expr of ALL_CHARACTER_EXPRESSIONS) {
    const ft = computeFacialExpressionTargets({
      expression: expr,
      timeSec: 1.2,
      archetype: 'voss',
      isTalking: false,
      reducedMotion: false,
    });
    assert.ok(Number.isFinite(ft.leftBrowY) && Number.isFinite(ft.rightBrowY));
    assert.ok(Number.isFinite(ft.leftBrowTilt) && Number.isFinite(ft.rightBrowTilt));
    assert.ok(Number.isFinite(ft.mouthOpen) && Number.isFinite(ft.mouthCurve));
    signatures.add(`${ft.leftBrowY.toFixed(4)}|${ft.rightBrowY.toFixed(4)}|${ft.leftBrowTilt.toFixed(3)}|${ft.mouthCurve.toFixed(3)}`);
  }
  assert.equal(signatures.size, ALL_CHARACTER_EXPRESSIONS.length, 'Every canonical emotion must produce a distinct facial signature');

  // Deterministic blinking fires inside blink window & suppresses under reducedMotion
  let maxBlink = 0;
  for (let i = 0; i < 60; i++) {
    maxBlink = Math.max(maxBlink, computeBlinkAmount(i * 0.1, 0, 1, false));
  }
  assert.ok(maxBlink > 0.7, `Expected natural blink peak > 0.7, got ${maxBlink}`);
  assert.equal(computeBlinkAmount(0.06, 0, 1, true), 0, 'reducedMotion must suppress blinking');

  assert.equal(
    resolveCharacterExpression({ archetype: 'voss', evidenceReaction: 'anachronism' }),
    'temporal_disorientation'
  );
  assert.equal(
    resolveCharacterExpression({ archetype: 'maren', evidenceReaction: 'match' }),
    'recognition'
  );
  assert.equal(
    resolveCharacterExpression({ archetype: 'voss', emote: 'guarded' }),
    'suspicion'
  );

  // 4. All 9 character rigs build cleanly across performance/balanced/cinematic with sculpted face nodes
  const stubMat = new THREE.MeshBasicMaterial();
  const stubTex = new THREE.Texture();
  const stubMats = new Proxy({} as Record<string, THREE.Material>, {
    get: () => stubMat,
  }) as unknown as Parameters<typeof buildCharacterRig3D>[2];

  for (const id of archetypes) {
    const perfRig = buildCharacterRig3D(id, 1986, stubMats, stubTex, { quality: 'performance' });
    const cineRig = buildCharacterRig3D(id, 1986, stubMats, stubTex, { quality: 'cinematic' });
    assert.ok(cineRig.leftBrow && cineRig.rightBrow && cineRig.leftEyelid && cineRig.rightEyelid && cineRig.mouthLine && cineRig.hairSwayGroup);
    assert.ok(
      cineRig.geometriesToDispose.length >= perfRig.geometriesToDispose.length,
      `Cinematic tier (${cineRig.geometriesToDispose.length}) should have >= Performance micro-detail (${perfRig.geometriesToDispose.length}) for ${id}`
    );
    perfRig.geometriesToDispose.forEach((g) => g.dispose());
    perfRig.materialsToDispose.forEach((m) => m.dispose());
    cineRig.geometriesToDispose.forEach((g) => g.dispose());
    cineRig.materialsToDispose.forEach((m) => m.dispose());
  }
  stubMat.dispose();
  stubTex.dispose();

  // 5. Dedicated character lighting specs cover exteriors, interiors, underground & anomalies
  const bendProfile = resolveLightingProfile('s1e1', 'bend', 1986);
  const tunnelProfile = resolveLightingProfile('s2e2', 'tunnel', 1953);
  const chamberProfile = resolveLightingProfile('s3e5', 'chamber', 2019);
  const bendCharLight = resolveCharacterLightSpec(bendProfile);
  const tunnelCharLight = resolveCharacterLightSpec(tunnelProfile);
  const chamberCharLight = resolveCharacterLightSpec(chamberProfile);
  assert.ok(tunnelCharLight.fillIntensity > bendCharLight.fillIntensity, 'Dark underground tunnels boost soft face fill');
  assert.ok(chamberCharLight.rimIntensity > tunnelCharLight.rimIntensity, 'Anomaly chamber boosts silhouette rim separation');

  // 6. Viewport & locomotion wiring verification
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  const locoSrc = fs.readFileSync(path.join(root, 'src/assets/3d/animations/locomotionBlender.ts'), 'utf8');
  assert.ok(vpSrc.includes('charKeyFillLight') && vpSrc.includes('charRimLight'), 'Viewport must mount dedicated character fill/rim rig');
  assert.ok(vpSrc.includes('quality: activePreset'), 'Viewport must pass graphicsPreset quality tier to character rigs');
  assert.ok(locoSrc.includes('computeFacialExpressionTargets') && locoSrc.includes('rig.leftEyelid'), 'Locomotion blender drives blinking eyelids & brows');
  assert.equal(Object.keys(CHARACTER_GLTF_ASSET_MAP).length, 0, 'Keep glTF asset map empty when no Blender GLB assets exist');
});

test('v1.50.0 Lucid Signal — Interactive 3D Temporal Dreams, blueprints, movement/clamping, radio lock, dynamic context, Dream Journal & legacy save safety', () => {
  const root = path.resolve(process.cwd());

  const ids = [
    'seq_familiar_room',
    'seq_overlapping_voices',
    'seq_incompatible_decades',
    'seq_prior_cycle_hallway',
  ];
  assert.equal(Object.keys(DREAM_BLUEPRINTS).length, 4, 'Expected 4 authored 3D dream blueprints spanning S1–S3');

  for (const id of ids) {
    const bp = getDreamBlueprint(id);
    assert.equal(bp.sequenceId, id);
    assert.ok(bp.platforms.length >= 3, `${id} needs walkable fractured slabs`);
    assert.equal(bp.fragments.length, 3, `${id} must define 3 collectible memory fragments`);
    assert.equal(bp.choices.length, 3, `${id} must define 3 waking choices`);
    assert.ok(bp.radioTargetMhz >= 20 && bp.radioTargetMhz <= 108, `${id} radio target out of FM band`);
    assert.ok(bp.walkBounds.minX < bp.walkBounds.maxX && bp.walkBounds.minZ < bp.walkBounds.maxZ);
    assert.ok(bp.symbolicBadge.toUpperCase().includes('SYMBOLIC'), `${id} must clearly distinguish symbolic dream imagery`);
  }

  // Movement solver: diagonal normalization, strict walkBounds clamping, displacement-derived stride
  const famBp = getDreamBlueprint('seq_familiar_room');
  const baseCtx = resolveDynamicDreamContext(famBp);
  const sess = createDreamSessionState(famBp, baseCtx);
  const startX = sess.playerX;
  const startZ = sess.playerZ;
  for (let i = 0; i < 12; i++) {
    stepDreamMovement(sess, 1, 1, false, 0.04, famBp.walkBounds);
  }
  assert.ok(sess.playerX > startX && sess.playerZ > startZ, 'Diagonal movement advances both axes');
  assert.ok(sess.stridePhase > 0, 'Stride phase must derive from real displacement');
  // Clamp test against far negative X / positive Z
  for (let i = 0; i < 80; i++) {
    stepDreamMovement(sess, -1, 1, true, 0.05, famBp.walkBounds);
  }
  assert.equal(sess.playerX, famBp.walkBounds.minX, 'Player must clamp cleanly to minX');
  assert.equal(sess.playerZ, famBp.walkBounds.maxZ, 'Player must clamp cleanly to maxZ');

  // Dynamic context adapts to discovered evidence, prior choices, observer stage & second cycle
  const evState = {
    discoveredEvidence: ['ev_866_signal'],
    unlockedEndings: [],
    cycleCount: 1,
    psychological: { observerStage: 3, dreamChoices: { seq_familiar_room: 'trust_signal' } },
  } as unknown as Parameters<typeof resolveDynamicDreamContext>[1];
  const famWithEv = resolveDynamicDreamContext(famBp, evState);
  assert.ok(famWithEv.encounterGreeting.includes('86.6'), 'Encounter adapts to discovered canonical evidence');
  assert.ok(famWithEv.symbolSummary.includes('chalk'), 'Symbol note adapts to Observer stage >= 3');

  const cycleState = {
    discoveredEvidence: ['ev_866_signal'],
    unlockedEndings: ['end_1'],
    cycleCount: 2,
    psychological: { observerStage: 3, dreamChoices: {} },
  } as unknown as Parameters<typeof resolveDynamicDreamContext>[1];
  const cycleCtx = resolveDynamicDreamContext(famBp, cycleState);
  assert.equal(cycleCtx.secondCycle, true);
  assert.ok(cycleCtx.encounterGreeting.includes('hallway'), 'Second Cycle unlocks distinct alternate-era dialogue');

  const s2Bp = getDreamBlueprint('seq_overlapping_voices');
  const s2Ctx = resolveDynamicDreamContext(s2Bp, evState);
  assert.ok(s2Ctx.priorChoiceLine && s2Ctx.priorChoiceLine.includes('radio'), 'S2 dream reacts to S1 dream choice');

  // Fragment collection + radio lock opens portal & populates spoiler-safe symbolic Dream Journal
  const flowSess = createDreamSessionState(famBp, famWithEv);
  for (const fr of famBp.fragments) {
    flowSess.playerX = fr.position[0];
    flowSess.playerZ = fr.position[2];
    const hit = findNearestDreamInteractable(flowSess, famBp);
    assert.ok(hit && hit.kind === 'fragment', `Should detect fragment ${fr.id}`);
    triggerDreamInteraction(flowSess, famBp, famWithEv, hit!, 'S1E3');
  }
  assert.equal(flowSess.collectedFragments.length, 3);
  assert.equal(flowSess.portalOpen, false, 'Portal waits until radio carrier is aligned');
  assert.ok(
    flowSess.newJournalRecords.some((r) => r.canonicalLinkLabel === '86.6 FM Carrier Log'),
    'Journal record links discovered canonical evidence without conflating it with facts'
  );
  assert.ok(
    flowSess.newJournalRecords.every((r) => r.isSymbolic === true),
    'Every dream journal entry must be tagged isSymbolic: true'
  );

  // Radio signal strength & lock
  assert.ok(getDreamRadioSignalStrength(famBp.radioTargetMhz, famBp) === 1);
  assert.ok(getDreamRadioSignalStrength(famBp.radioTargetMhz - 3, famBp) < 0.6);
  const lockedNow = applyDreamRadioFrequency(flowSess, famBp, famBp.radioTargetMhz, 'S1E3');
  assert.equal(lockedNow, true);
  assert.equal(flowSess.portalOpen, true, 'Portal opens once all fragments + radio lock complete');
  assert.equal(computeDreamRestorationTarget(famBp, 3, true), 1);

  // Waking choice persistence
  const choiceRec = applyDreamChoice(flowSess, famBp, 'trust_signal', 'S1E3');
  assert.ok(choiceRec && flowSess.choiceMade === 'trust_signal');

  // Legacy save compatibility (missing new dream fields normalize safely without breaking SAVE_SCHEMA_VERSION)
  assert.equal(SAVE_SCHEMA_VERSION, 2);
  const legacyNorm = normalizePsychologicalState({ seenSequenceIds: ['seq_familiar_room'] });
  assert.ok(Array.isArray(legacyNorm.dreamJournal) && legacyNorm.dreamJournal.length === 0);
  assert.ok(legacyNorm.dreamChoices && typeof legacyNorm.dreamChoices === 'object');
  assert.ok(legacyNorm.dreamFragments && typeof legacyNorm.dreamFragments === 'object');
  assert.ok(Array.isArray(legacyNorm.dreamRestoredIds) && Array.isArray(legacyNorm.dreamCompletedIds));

  // Wiring checks: real 3D viewport, shared controls, safe exit, Dream Journal & no primary AsciiMagicStage
  const overlaySrc = fs.readFileSync(path.join(root, 'src/components/psychological/TemporalDreamOverlay.tsx'), 'utf8');
  const dreamVpSrc = fs.readFileSync(path.join(root, 'src/components/psychological/Dream3DViewport.tsx'), 'utf8');
  const dreamSceneSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/dreamScene3D.ts'), 'utf8');
  const journalSrc = fs.readFileSync(path.join(root, 'src/components/psychological/AnomalyJournalSection.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

  assert.ok(overlaySrc.includes('Dream3DViewport'), 'TemporalDreamOverlay must mount interactive Dream3DViewport');
  assert.ok(overlaySrc.includes('TouchControls') && overlaySrc.includes('UnifiedInputController'), 'Overlay reuses unified controls & mobile TouchControls');
  assert.ok(overlaySrc.includes('Leave Dream [Esc]'), 'Overlay provides optional safe exit');
  assert.ok(!overlaySrc.includes('AsciiMagicStage'), 'Primary dream presentation must no longer rely on AsciiMagicStage');
  assert.ok(dreamVpSrc.includes('PCFShadowMap') && dreamVpSrc.includes('classifyProjectedNdc'), 'Dream3DViewport uses PCFShadowMap & offscreen marker culling');
  assert.ok(dreamSceneSrc.includes('buildCharacterRig3D') && dreamSceneSrc.includes('createBeveledBoxGeometry'), 'Dream world reuses v1.49.0 rigs & chamfered noir geometry');
  assert.ok(journalSrc.includes('dreamJournal') && journalSrc.includes('CANONICAL LINK:'), 'AnomalyJournalSection displays spoiler-safe Dream Journal');
  assert.ok(appSrc.includes('gameState={state}') && appSrc.includes('dreamCompletedIds'), 'App passes live state & merges dream outcomes non-destructively');
});

test('Analytics, Visit Location & Parity — Expanded geo hubs, generic relay detection, beacon upgrades & source wiring', () => {
  const root = path.resolve(process.cwd());
  // 1. Expanded global timezones resolve to real countries rather than generic relays
  const tzExpectations: Array<[string, string, string]> = [
    ['Africa/Dar_es_Salaam', 'TZ', 'Tanzania'],
    ['Africa/Kampala', 'UG', 'Uganda'],
    ['Europe/Zagreb', 'HR', 'Croatia'],
    ['Asia/Colombo', 'LK', 'Sri Lanka'],
    ['America/Edmonton', 'CA', 'Canada'],
    ['America/Costa_Rica', 'CR', 'Costa Rica'],
  ];
  for (const [tz, expectedCode, expectedCountry] of tzExpectations) {
    const hub = resolveTimezoneHub(tz);
    assert.ok(hub, `Expected timezone hub for ${tz}`);
    assert.equal(hub.countryCode, expectedCode, `${tz} should map to ${expectedCode}`);
    assert.equal(hub.countryName, expectedCountry, `${tz} should map to ${expectedCountry}`);
    assert.equal(isGenericRelayHub(hub), false, `${tz} should not fall back to generic relay`);
  }

  // 2. isGenericRelayHub accurately distinguishes relay fallbacks from real city hubs
  assert.equal(isGenericRelayHub({ countryCode: 'EU', countryName: 'Europe', city: 'Central Relay' }), true);
  assert.equal(isGenericRelayHub({ countryCode: 'XX', countryName: 'Americas', city: 'Americas Relay' }), true);
  assert.equal(isGenericRelayHub({ countryCode: 'XX', countryName: 'Africa', city: 'Africa Relay' }), true);
  assert.equal(isGenericRelayHub({ countryCode: 'KE', countryName: 'Kenya', city: 'Nairobi' }), false);
  assert.equal(isGenericRelayHub({ countryCode: 'GB', countryName: 'United Kingdom', city: 'London' }), false);

  // 3. aggregateCloudTelemetry upgrades generic-relay sessions via non-generic world_signals & computes diagnostics
  const baseMs = 1_760_000_000_000;
  const rows = [
    {
      id: 'ev1',
      visitorId: 'v_generic',
      sessionId: 's_generic',
      eventType: 'session_start',
      episodeId: 'S1E1',
      detail: 'landing',
      deviceType: 'Desktop',
      referrerHost: 'direct',
      cycle: 1,
      countryCode: 'EU',
      countryName: 'Europe',
      region: 'Europe',
      city: 'Central Relay',
      macroRegion: 'Europe',
      surface: 'landing' as const,
      createdAtMs: baseMs,
    },
    {
      id: 'ev2',
      visitorId: 'v_missing',
      sessionId: 's_missing',
      eventType: 'session_start',
      episodeId: 'S1E1',
      detail: 'landing',
      deviceType: 'Mobile',
      referrerHost: 'direct',
      cycle: 1,
      surface: 'landing' as const,
      createdAtMs: baseMs + 600_000,
    },
  ];
  const beacons = [
    {
      countryCode: 'DE',
      countryName: 'Germany',
      region: 'Berlin',
      macroRegion: 'Europe',
      city: 'Berlin',
      surface: 'landing' as const,
      episodeId: 'S1E1',
      createdAtMs: baseMs + 10_000,
    },
    {
      countryCode: 'US',
      countryName: 'United States',
      region: 'California',
      macroRegion: 'North America',
      city: 'San Francisco',
      episodeId: 'LANDING',
      createdAtMs: baseMs + 900_000,
    },
  ];
  const agg = aggregateCloudTelemetry(rows, beacons);
  assert.equal(agg.geoDiagnostics.totalSessions, 2, 'Counts all sessions');
  assert.equal(agg.geoDiagnostics.upgradedFromBeaconSessions, 1, 'Upgrades generic relay session with accurate beacon');
  assert.equal(agg.geoDiagnostics.matchedWorldSignals, 1, 'Matches beacon 1-to-1 without double counting');
  assert.equal(agg.geoDiagnostics.unmatchedWorldSignals, 1, 'Counts unmatched beacon outside window');
  assert.equal(agg.geoDiagnostics.locatedSessions, 1, 'Counts upgraded session as located');
  assert.equal(agg.geoDiagnostics.missingGeoSessions, 1, 'Reports unlocated session accurately');
  assert.equal(agg.geoDiagnostics.geoCoveragePct, 50, 'Coverage % matches 1/2 sessions');
  assert.equal(agg.geoDiagnostics.genericFallbackSessions, 0, 'Upgraded session is no longer counted as generic fallback');
  assert.equal(agg.geoDiagnostics.untaggedLegacyLandingBeacons, 1, 'Detects legacy LANDING beacon missing surface tag');
  assert.equal(agg.countries['Germany'], 1, 'Upgraded session attributed to Germany');
  assert.equal(agg.countries['Europe'] ?? 0, 0, 'Generic relay country replaced without double count');

  // 4. Source wiring checks across Express, Client, Modal & Charts
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
  const clientSrc = fs.readFileSync(path.join(root, 'src/telemetry/telemetryClient.ts'), 'utf8');
  const modalSrc = fs.readFileSync(path.join(root, 'src/components/modals/OwnerTelemetryModal.tsx'), 'utf8');
  const chartsSrc = fs.readFileSync(path.join(root, 'src/components/modals/TelemetryCharts.tsx'), 'utf8');

  assert.ok(serverSrc.includes('cf-ipcountry') && serverSrc.includes('x-vercel-ip-country') && serverSrc.includes('x-real-ip'), 'server.ts reads CDN/proxy geo & IP headers');
  assert.ok(serverSrc.includes('recordSessionGeoOnce') && serverSrc.includes('totalLandingVisitsSinceBoot') && serverSrc.includes('geoResolution'), 'server.ts backfills session geo, tracks cumulative landing visits, and exposes geoResolution');
  assert.ok(clientSrc.includes('s86_telemetry_geo_cache_v1') && clientSrc.includes('2200') && clientSrc.includes('isGenericRelayHub'), 'telemetryClient.ts caches non-generic geo and tolerates cold starts');
  assert.ok(modalSrc.includes('WORLD_SIGNALS_MAX_ROWS') && modalSrc.includes('expressReadError') && modalSrc.includes('Source & Visit-Location Parity Check'), 'OwnerTelemetryModal paginates world_signals, isolates Express errors, and renders parity diagnostics');
  assert.ok(chartsSrc.includes('allEntries') && chartsSrc.includes('totalCount'), 'TelemetryCharts computes location shares from all entries rather than only top 10');
});

test('Arcade Telemetry — Sample cabinet, Break Mode trios, per-cabinet rounds, merging & owner console wiring', () => {
  const root = path.resolve(process.cwd());

  // 1. Structured parser handles all 3 modes + legacy floor visit
  assert.deepEqual(parseArcadeEventDetail('sample_runner', 'sample_cabinet:open'), {
    mode: 'sample_runner',
    action: 'open',
    gameId: 'runner',
  });
  assert.deepEqual(parseArcadeEventDetail('sample_runner', 'sample_cabinet:round:cleared:1450'), {
    mode: 'sample_runner',
    action: 'round',
    gameId: 'runner',
    reason: 'cleared',
    score: 1450,
  });
  assert.deepEqual(parseArcadeEventDetail('break_mode', 'break_mode:open:midnight_rush'), {
    mode: 'break_mode',
    action: 'open',
    trioId: 'midnight_rush',
  });
  assert.deepEqual(parseArcadeEventDetail('break_pong', 'break_mode:round:midnight_rush:pong:timer:320'), {
    mode: 'break_mode',
    action: 'round',
    trioId: 'midnight_rush',
    gameId: 'pong',
    reason: 'timer',
    score: 320,
  });
  assert.deepEqual(parseArcadeEventDetail('break_mode', 'break_mode:trio_complete:midnight_rush:980'), {
    mode: 'break_mode',
    action: 'trio_complete',
    trioId: 'midnight_rush',
    score: 980,
  });
  assert.deepEqual(parseArcadeEventDetail('cab_maze', 'orbit_arcade:round:maze:740:3'), {
    mode: 'orbit_arcade',
    action: 'round',
    gameId: 'maze',
    score: 740,
    stage: 3,
  });
  assert.deepEqual(parseArcadeEventDetail('arcade_floor', 'orbit_arcade'), {
    mode: 'orbit_arcade',
    action: 'floor_visit',
  });

  // 2. Aggregator & merge max deduplication
  const b = createEmptyArcadeBreakdown();
  applyArcadeTelemetryEvent(b, 'sample_runner', 'sample_cabinet:open');
  applyArcadeTelemetryEvent(b, 'sample_runner', 'sample_cabinet:round:cleared:1200');
  applyArcadeTelemetryEvent(b, 'break_mode', 'break_mode:open:starter');
  applyArcadeTelemetryEvent(b, 'break_pong', 'break_mode:start:starter:pong');
  applyArcadeTelemetryEvent(b, 'break_pong', 'break_mode:round:starter:pong:timer:260');
  applyArcadeTelemetryEvent(b, 'break_mode', 'break_mode:trio_complete:starter:810');
  applyArcadeTelemetryEvent(b, 'arcade_floor', 'orbit_arcade');
  applyArcadeTelemetryEvent(b, 'cab_runner', 'orbit_arcade:open:runner');
  applyArcadeTelemetryEvent(b, 'cab_runner', 'orbit_arcade:round:runner:1650');

  assert.equal(b.sampleCabinetOpens, 1);
  assert.equal(b.sampleCabinetRounds, 1);
  assert.equal(b.sampleCabinetBestScore, 1200);
  assert.equal(b.breakModeOpens, 1);
  assert.equal(b.breakModeRounds, 1);
  assert.equal(b.breakModeTrioCompletes, 1);
  assert.equal(b.breakModeBestTrioScore, 810);
  assert.equal(b.floorVisits, 1);
  assert.equal(b.fullArcadeCabinetOpens, 1);
  assert.equal(b.fullArcadeRounds, 1);
  assert.equal(b.cabinetRounds.runner, 2, 'Combines sample runner & full cabinet runner rounds');
  assert.equal(b.cabinetBestScores.runner, 1650);
  assert.equal(b.cabinetRounds.pong, 1);

  const cloudAgg = aggregateCloudTelemetry(
    [
      {
        id: 'arc1',
        visitorId: 'v_arc',
        sessionId: 's_arc',
        eventType: 'arcade_played',
        episodeId: 'sample_runner',
        detail: 'sample_cabinet:round:static_hit:900',
        deviceType: 'mobile',
        referrerHost: 'direct',
        cycle: 1,
        surface: 'landing',
        createdAtMs: 1_760_000_000_000,
      },
    ],
    []
  );
  assert.equal(cloudAgg.arcadeBreakdown.sampleCabinetRounds, 1);
  assert.equal(cloudAgg.arcadeBreakdown.sampleCabinetBestScore, 900);

  const merged = mergeArcadeBreakdowns(cloudAgg.arcadeBreakdown, b);
  assert.equal(merged.sampleCabinetRounds, 1, 'Max-merges Cloud & Express without double counting');
  assert.equal(merged.sampleCabinetBestScore, 1200);
  assert.equal(merged.breakModeTrioCompletes, 1);

  // 3. Human-readable label resolver
  assert.equal(resolveArcadeLabel('cab_runner'), 'Signal Runner');
  assert.equal(resolveArcadeLabel('break_pong'), 'Twin Frequency (Break)');
  assert.equal(resolveArcadeLabel('sample_runner'), 'Signal Run (Sample Cabinet)');
  assert.equal(resolveArcadeLabel('break_mode'), 'Orbit Break Mode');
  assert.equal(resolveArcadeLabel('arcade_floor'), 'Orbit Arcade Floor');

  // 4. Source wiring & firestore.rules constraint sanity
  const sampleSrc = fs.readFileSync(path.join(root, 'src/components/arcade/SignalRunTeaserModal.tsx'), 'utf8');
  const breakSrc = fs.readFileSync(path.join(root, 'src/components/arcade/OrbitBreakModeModal.tsx'), 'utf8');
  const arcadeSrc = fs.readFileSync(path.join(root, 'src/components/arcade/ArcadeScreen.tsx'), 'utf8');
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');
  const modalSrc = fs.readFileSync(path.join(root, 'src/components/modals/OwnerTelemetryModal.tsx'), 'utf8');

  assert.ok(sampleSrc.includes("kind: 'sample_open'") && sampleSrc.includes("kind: 'sample_round'"));
  assert.ok(breakSrc.includes("kind: 'break_open'") && breakSrc.includes("kind: 'break_start'") && breakSrc.includes("kind: 'break_round'") && breakSrc.includes("kind: 'break_trio_complete'"));
  assert.ok(!breakSrc.includes('ROUND_DURATION_SEC'), 'Landing Orbit Arcade should launch full cabinets without a timer cap');
  assert.ok(breakSrc.includes('CABINET_TARGET_HISCORES') && breakSrc.includes("finalizeRound('hiscore', hud.score)"), 'Passing hi-score must trigger redirect flow');
  assert.ok(breakSrc.includes('BREAK_TRIOS') && breakSrc.includes('shuffleLineup'), '3-game shuffle option must remain available');
  assert.ok(arcadeSrc.includes("kind: 'cabinet_open'") && arcadeSrc.includes("kind: 'cabinet_round'"));
  assert.ok(serverSrc.includes('applyArcadeTelemetryEvent') && serverSrc.includes('resetArcadeBreakdown'));
  assert.ok(modalSrc.includes('Orbit Arcade &amp; Instant Play') && modalSrc.includes('expressStats?.arcadePlayed'));

  // All canonical episodeIds match firestore.rules ^[a-zA-Z0-9_\-]*$ and <= 32 chars
  const sampleIds = ['sample_runner', 'break_mode', 'break_defender', 'arcade_floor', 'cab_nullascii'];
  for (const id of sampleIds) {
    assert.ok(id.length <= 32 && /^[a-zA-Z0-9_-]*$/.test(id), `episodeId ${id} violates firestore.rules`);
  }
});

test('Regional Stats Card — 4 social formats, % vs raw counts, privacy rollup, captions & console/map wiring', () => {
  const root = path.resolve(process.cwd());

  // 1. All 4 social aspect ratios exist with exact dimensions
  assert.equal(REGIONAL_CARD_FORMATS.length, 4);
  const ratios = REGIONAL_CARD_FORMATS.map((f) => `${f.ratioLabel}:${f.width}x${f.height}`).sort();
  assert.deepEqual(ratios, [
    '16:9:1200x675',
    '1:1:1080x1080',
    '4:5:1080x1350',
    '9:16:1080x1920',
  ]);

  // 2. View model handles % only, raw counts, and single-hit rollup into Other
  const sampleSource = {
    variant: 'owner' as const,
    windowLabel: 'Last 30 Days',
    countries: { Germany: 40, 'United Kingdom': 30, Kenya: 28, Japan: 1, Brazil: 1 },
    regions: { 'Berlin, DE': 40, 'England, GB': 30 },
    cities: { 'Berlin, DE': 40, 'London, GB': 30, 'Nairobi, KE': 28 },
    macroRegions: { Europe: 70, Africa: 28, Asia: 1, 'South America': 1 },
    shareUrl: 'https://signal1986.app',
  };

  const vmPct = buildRegionalCardViewModel(sampleSource, {
    groupBy: 'countries',
    valueMode: 'percent',
    layout: 'map_plus_bars',
    groupTinyIntoOther: true,
  });
  assert.equal(vmPct.countriesReached, 5);
  assert.equal(vmPct.rows.length, 4, '3 main countries + Other (2)');
  assert.equal(vmPct.rows[0].label, 'Germany');
  assert.equal(vmPct.rows[0].pct, 40);
  assert.equal(vmPct.rows[3].isOther, true);
  assert.equal(vmPct.rows[3].count, 2);

  const capPct = buildRegionalCardCaption(vmPct);
  assert.ok(capPct.includes('Germany (40%)'), 'Percent caption includes share %');
  assert.ok(!capPct.includes('100 anonymous signals logged'), 'Percent-only caption hides raw signal count');
  assert.ok(capPct.includes('utm_source=social_card'), 'Caption includes clean social attribution UTM');

  const vmCounts = buildRegionalCardViewModel(
    { ...sampleSource, variant: 'community' },
    { groupBy: 'countries', valueMode: 'counts', layout: 'dispatch_only' }
  );
  assert.equal(vmCounts.title, 'GLOBAL SIGNAL NETWORK');
  const capCounts = buildRegionalCardCaption(vmCounts);
  assert.ok(capCounts.includes('100 anonymous signals logged'), 'Raw-count caption includes total signal count');

  // 3. Pin resolution & filenames
  const pins = resolvePinsFromGeoMaps(sampleSource.cities, sampleSource.countries);
  assert.ok(pins.length >= 3, 'Resolves coarse radar pins from city/country maps');
  assert.ok(buildRegionalCardFilename('countries', 'story_1080x1920', 'percent').includes('9x16'));

  // 4. Wiring checks for OwnerTelemetryModal, GlobalRelayMapModal & ShareRegionalCardModal
  const ownerSrc = fs.readFileSync(path.join(root, 'src/components/modals/OwnerTelemetryModal.tsx'), 'utf8');
  const mapSrc = fs.readFileSync(path.join(root, 'src/components/modals/GlobalRelayMapModal.tsx'), 'utf8');
  const shareModalSrc = fs.readFileSync(path.join(root, 'src/components/modals/ShareRegionalCardModal.tsx'), 'utf8');

  assert.ok(ownerSrc.includes('ShareRegionalCardModal') && ownerSrc.includes('Share Regional Card'));
  assert.ok(mapSrc.includes('ShareRegionalCardModal') && mapSrc.includes('Share Card'));
  assert.ok(
    shareModalSrc.includes('% Only (Reach)') &&
      shareModalSrc.includes('Raw Counts + %') &&
      shareModalSrc.includes('REGIONAL_CARD_FORMATS') &&
      shareModalSrc.includes('Group single-signal hubs into')
  );
});

test('Suite 62: Flashlight grip, barrel direction, equipment orientation & responsive viewports', () => {
  const root = path.resolve(import.meta.dirname, '..');
  const stubMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
  const stubMats = new Proxy(
    {},
    {
      get: (_t, prop) => (prop === 'dispose' ? () => {} : stubMat),
    }
  ) as unknown as Parameters<typeof buildCharacterRig3D>[2];
  const stubTex = new THREE.Texture();

  const rig = buildCharacterRig3D('investigator', 1986, stubMats, stubTex);
  rig.root.rotation.set(0, 0, 0); // Character local +Z = forward

  // Step rig to settle damped angles for a given pose & aim
  const settlePose = (
    pose: Parameters<typeof computeInvestigatorTargets>[0]['pose'],
    flashlightOn: boolean,
    aimPitchRad: number
  ) => {
    const targets = computeInvestigatorTargets({
      pose,
      stridePhase: 0.4,
      breathPhase: 0.2,
      flashlightOn,
      aimPitchRad,
      reducedMotion: true,
    });
    for (let i = 0; i < 90; i += 1) {
      applyMotionTargetsToRig(rig, targets, 0.03, 'right', {
        showFlashlight: pose !== 'camera' && pose !== 'radio' && pose !== 'operate',
        flashlightOn,
        aimPitchRad,
        showRadio: pose === 'radio',
        showCamera: pose === 'camera',
        showTool: pose === 'operate',
      });
    }
    rig.root.updateMatrixWorld(true);
  };

  const propDirInCharSpace = (obj: THREE.Object3D, localAxis: THREE.Vector3) => {
    const qWorld = new THREE.Quaternion();
    const qRoot = new THREE.Quaternion();
    obj.getWorldQuaternion(qWorld);
    rig.root.getWorldQuaternion(qRoot);
    return localAxis.clone().applyQuaternion(qWorld).applyQuaternion(qRoot.invert()).normalize();
  };

  // 1. Flashlight barrel (+Y in flashlightProp) must point FORWARD (+Z), never straight up (+Y)
  for (const pose of ['idle', 'walk', 'brisk', 'crouch', 'inspect'] as const) {
    for (const pitch of [-0.35, 0, 0.32]) {
      settlePose(pose, true, pitch);
      const dir = propDirInCharSpace(rig.flashlightProp, new THREE.Vector3(0, 1, 0));
      assert.ok(
        dir.z > 0.72,
        `Flashlight in ${pose} (pitch=${pitch}) must point forward (+Z > 0.72), got z=${dir.z.toFixed(3)}, y=${dir.y.toFixed(3)}`
      );
      assert.ok(
        Math.abs(dir.y) < 0.65,
        `Flashlight in ${pose} (pitch=${pitch}) must not point straight up into the sky, got y=${dir.y.toFixed(3)}`
      );
      // Confirm beam origin sits ahead of the prop pivot in world forward direction
      const pPivot = new THREE.Vector3();
      const pOrigin = new THREE.Vector3();
      rig.flashlightProp.getWorldPosition(pPivot);
      rig.flashlightBeamOrigin.getWorldPosition(pOrigin);
      const worldDelta = pOrigin.sub(pPivot);
      assert.ok(worldDelta.length() > 0.12, 'flashlightBeamOrigin must project forward of pivot');
    }
  }

  // 2. Flashlight lens emissive dims cleanly when OFF and illuminates warmly when ON
  settlePose('idle', true, 0);
  assert.ok(rig.flashlightLensMat.emissiveIntensity > 1.8, 'Flashlight lens must glow when ON');
  settlePose('idle', false, 0);
  assert.ok(rig.flashlightLensMat.emissiveIntensity < 0.05, 'Flashlight lens must dim to unlit when OFF');

  // 3. Camera lens (+Z) points forward, radio antenna (+Y) stands upright, tool tip (+Y) aims forward
  settlePose('camera', false, 0);
  const camDir = propDirInCharSpace(rig.cameraProp, new THREE.Vector3(0, 0, 1));
  assert.ok(camDir.z > 0.9, `Camera lens must point forward (+Z), got z=${camDir.z.toFixed(3)}`);

  settlePose('radio', false, 0);
  const radioUp = propDirInCharSpace(rig.radioProp, new THREE.Vector3(0, 1, 0));
  assert.ok(radioUp.y > 0.85, `Radio antenna must point upright (+Y), got y=${radioUp.y.toFixed(3)}`);

  settlePose('operate', false, 0);
  const toolDir = propDirInCharSpace(rig.toolProp, new THREE.Vector3(0, 1, 0));
  assert.ok(toolDir.z > 0.85, `Console tool must point forward (+Z), got z=${toolDir.z.toFixed(3)}`);

  rig.geometriesToDispose.forEach((g) => g.dispose());
  rig.materialsToDispose.forEach((m) => m.dispose());
  stubMat.dispose();
  stubTex.dispose();

  // 4. Viewport volumetric beam cone, forward-hemisphere clamp, disposal & responsive layout wiring
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');

  assert.ok(vpSrc.includes('flashlight_volumetric_cone'), 'Temporal3DViewport renders volumetric beam cone');
  assert.ok(vpSrc.includes('torchLight.target.updateMatrixWorld()'), 'SpotLight target matrix updates every frame');
  assert.ok(vpSrc.includes('torchConeGeo.dispose()') && vpSrc.includes('torchGlowTex.dispose()'), 'Flashlight GPU assets disposed');
  assert.ok(stageSrc.includes('const safeDx = dirSign * Math.max(4, rawDx * dirSign)'), '2D fallback clamps flashlight to forward hemisphere');
  assert.ok(stageSrc.includes('min-h-[260px]'), 'ExplorationStage supports short landscape mobile viewports');
  assert.ok(landingSrc.includes('FloatingArcadeCabinet') && landingSrc.includes('lg:max-h-[415px]'), 'Landing homepage places floating 1986 Orbit Arcade cabinet with balanced hero clamp');
});

test('v1.53.0 The Blackwood Main Menu — living 3D menu, non-autoplay tuner, dev isolation, mobile floating stick & arcade ergonomics', () => {
  const root = process.cwd();
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  const sceneSrc = fs.readFileSync(path.join(root, 'src/components/visuals/BlackwoodMenuScene.tsx'), 'utf8');
  const tunerSrc = fs.readFileSync(path.join(root, 'src/components/visuals/MenuRadioTuner.tsx'), 'utf8');
  const touchSrc = fs.readFileSync(path.join(root, 'src/components/exploration/TouchControls.tsx'), 'utf8');
  const breakSrc = fs.readFileSync(path.join(root, 'src/components/arcade/OrbitBreakModeModal.tsx'), 'utf8');
  const arcadeSrc = fs.readFileSync(path.join(root, 'src/components/arcade/ArcadeScreen.tsx'), 'utf8');
  const runnerSrc = fs.readFileSync(path.join(root, 'src/components/arcade/SignalRunTeaserModal.tsx'), 'utf8');

  // 1. Cinematic Hybrid Blackwood menu scene & lazy-loaded optimized 3D engine + static fallback
  const realtimeSrc = fs.readFileSync(path.join(root, 'src/components/visuals/BlackwoodRealtime3D.tsx'), 'utf8');
  assert.ok(sceneSrc.includes('resolveMenuEnvironmentTheme'), 'Menu scene resolves progress theme');
  assert.ok(sceneSrc.includes("cycle2") && sceneSrc.includes("s3") && sceneSrc.includes("s2") && sceneSrc.includes("s1"));
  assert.ok(sceneSrc.includes('menuHeroS1Desktop') && sceneSrc.includes('menuHeroS1Portrait'), 'Menu scene uses dedicated desktop & mobile portrait pre-rendered WebP artwork');
  assert.ok(sceneSrc.includes('keyArtLandscape') && sceneSrc.includes('keyArtPortrait'), 'Menu scene preserves original key art option & fallback');
  assert.ok(sceneSrc.includes('visibilitychange') && sceneSrc.includes('data-paused'), 'Menu scene pauses animations when hidden or idle');
  assert.ok(sceneSrc.includes("import('./BlackwoodRealtime3D')"), 'Real-time 3D scene is lazy-loaded only in Cinematic mode');
  assert.ok(realtimeSrc.includes('buildCharacterRig3D') && realtimeSrc.includes('InstancedMesh') && realtimeSrc.includes('mergeGeometries'), 'Lazy 3D engine reuses Investigator rig with InstancedMesh forest and merged tower/guardrail');
  assert.ok(realtimeSrc.includes('SpotLight') && realtimeSrc.includes('createVolumetricShaftMaterial') && realtimeSrc.includes('buildPuddleRipple3D'), 'Lazy 3D engine uses localized flashlight SpotLight, Fresnel volumetric beam & puddle ripples');
  assert.ok(realtimeSrc.includes('renderer.compile(scene, camera)'), 'Lazy 3D engine precompiles shaders on hardware WebGL');

  // 2. Main menu navigation, integrated resume strip, consolidated Display utilities, non-autoplay tuner & dev tool isolation
  assert.ok(landingSrc.includes('Continue Investigation'));
  assert.ok(landingSrc.includes('New Investigation'));
  assert.ok(landingSrc.includes('Orbit Arcade'));
  assert.ok(landingSrc.includes('Global Signal Network'));
  assert.ok(landingSrc.includes('Classic') && landingSrc.includes('Auto Scene') && landingSrc.includes('Original'), 'Menu offers Auto Scene / Classic / Original artwork options');
  assert.ok(landingSrc.includes('Visual Profile') && landingSrc.includes('onChangeGraphicsPreset'), 'Display popover wires live Visual Profile selector');
  assert.ok(!landingSrc.includes('>Resume Now<') && landingSrc.includes('Integrated Investigator Resume Strip'), 'Redundant Resume Now panel replaced by integrated resume strip');
  assert.ok(landingSrc.includes('Save Recovery Notice'));
  assert.ok(landingSrc.includes('Every signal has already happened.'));
  assert.ok(landingSrc.includes('MenuRadioTuner'));
  assert.ok(appSrc.includes('{mediaStudioOpen && (') && appSrc.includes('isDevCreator={Boolean(import.meta.env.DEV)}'), 'Media Studio reachable while keeping spoiler lock gated to DEV');
  assert.ok(tunerSrc.includes('evaluateMenuFrequency') && tunerSrc.includes('if (!audioActive) return;'), 'Tuner never autoplays audio');

  // 3. Mobile movement controls benchmark upgrades
  assert.ok(touchSrc.includes('TOUCH_PAD_RADIUS = 40'), 'Larger 40px ergonomic thumbstick radius');
  assert.ok(touchSrc.includes('TOUCH_AUTO_BRISK_THRESHOLD = 0.86'), 'Outer amber auto-brisk threshold for one-thumb play');
  assert.ok(touchSrc.includes('computeStickVector') && touchSrc.includes('resolveDpadSlideDirs'));
  assert.ok(touchSrc.includes('floatMode') && touchSrc.includes('haptics'), 'Floating stick & haptic preferences persisted');
  assert.ok(touchSrc.includes('Open touch control layout options'), 'Anti-accidental controls tuner drawer');

  // 4. Arcade controls ergonomics across all 3 arcade surfaces
  assert.ok(breakSrc.includes('Relative thumb-drag'), 'OrbitBreakModeModal supports relative thumb-drag steering');
  assert.ok(breakSrc.includes('Continuous chained swipes'), 'OrbitBreakModeModal chains swipes without lifting');
  assert.ok(breakSrc.includes('Slide-across directional pad'), 'OrbitBreakModeModal supports slide-across D-pad rail');
  assert.ok(arcadeSrc.includes('Slide-across directional controls'), 'ArcadeScreen supports slide-across directional rail');
  assert.ok(runnerSrc.includes('handleCanvasPointerMove'), 'SignalRunTeaserModal supports swipe up/down gestures');
});

test('Suite 64: The Living Homepage progression catalog, spoiler safety, dynamic atmosphere & Orbit Arcade doorway gateway', () => {
  const root = process.cwd();
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  const sceneSrc = fs.readFileSync(path.join(root, 'src/components/visuals/BlackwoodMenuScene.tsx'), 'utf8');
  const tunerSrc = fs.readFileSync(path.join(root, 'src/components/visuals/MenuRadioTuner.tsx'), 'utf8');
  const gatewaySrc = fs.readFileSync(path.join(root, 'src/components/arcade/OrbitArcadeGateway.tsx'), 'utf8');
  const arcadeSrc = fs.readFileSync(path.join(root, 'src/components/arcade/ArcadeScreen.tsx'), 'utf8');
  const cssSrc = fs.readFileSync(path.join(root, 'src/index.css'), 'utf8');

  // 1. Missing / corrupt save fallback
  const safeNull = evaluateMenuProgression(null, false, 'cycle2');
  assert.equal(safeNull.usedSafeDefault, true);
  assert.equal(safeNull.activeTheme, 's1');
  assert.deepEqual(safeNull.unlockedThemes, ['s1']);
  assert.deepEqual(safeNull.discoveredEras, [1986]);
  assert.equal(safeNull.weather, 'mist');
  assert.equal(safeNull.towerActivity, 'dormant');

  // 2. Locked preference cannot spoof undiscovered seasons
  const freshS3Pref = evaluateMenuProgression(
    { highestEpisodeIndex: 1, completedEpisodes: ['s1e1'], unlockedEndings: [], cycleCount: 1 },
    true,
    's3'
  );
  assert.equal(freshS3Pref.activeTheme, 's1');
  assert.equal(freshS3Pref.towerActivity, 'pulsing');
  assert.equal(freshS3Pref.backdropOptions.find((o) => o.id === 's3')?.unlocked, false);

  // 3. Verified Season 2 / Season 3 / Cycle II unlocks & radio echoes
  const s2State = evaluateMenuProgression(
    { highestEpisodeIndex: 6, completedEpisodes: ['s1e5'], unlockedEndings: [], cycleCount: 1 },
    true,
    'auto'
  );
  assert.equal(s2State.activeTheme, 's2');
  assert.equal(s2State.weather, 'rain');
  assert.ok(s2State.unlockedThemes.includes('s2') && !s2State.unlockedThemes.includes('s3'));
  assert.ok(s2State.unlockedTransmissions.some((t) => t.id === 'tx_s2_hum'));
  assert.ok(!s2State.unlockedTransmissions.some((t) => t.id === 'tx_s3_horizon'));

  const s3Classic = evaluateMenuProgression(
    { highestEpisodeIndex: 11, completedEpisodes: ['s1e5', 's2e5'], unlockedEndings: [], cycleCount: 1 },
    true,
    'classic'
  );
  assert.equal(s3Classic.activeTheme, 's1', 'Classic Blackwood override always restores S1');
  assert.ok(s3Classic.unlockedThemes.includes('s3'));

  const cycle2 = evaluateMenuProgression(
    { highestEpisodeIndex: 14, completedEpisodes: ['s1e5', 's2e5'], unlockedEndings: ['end_quiet_band'], cycleCount: 2 },
    true,
    'auto'
  );
  assert.equal(cycle2.activeTheme, 'cycle2');
  assert.equal(cycle2.weather, 'amber-haze');
  assert.equal(cycle2.towerActivity, 'harmonic');
  assert.ok(cycle2.unlockedTransmissions.some((t) => t.id === 'tx_cycle2_echo'));

  // 4. Wiring across menu scene, radio tuner, landing & CSS
  assert.ok(sceneSrc.includes('weather') && sceneSrc.includes('towerActivity') && sceneSrc.includes('menu-rain-sheen'));
  assert.ok(tunerSrc.includes('unlockedTransmissions'));
  assert.ok(landingSrc.includes('evaluateMenuProgression') && landingSrc.includes('OrbitArcadeGateway'));
  assert.ok(landingSrc.includes('FloatingArcadeCabinet') && landingSrc.includes('orbitArcadeCabinet'));
  assert.ok(cssSrc.includes('menu-rain-sheen') && cssSrc.includes('orbit-gateway-zoom'));

  // 5. Orbit Arcade doorway gateway & lobby art continuity
  assert.ok(gatewaySrc.includes('orbitArcadeLobby') && gatewaySrc.includes('Enter Now'));
  assert.ok(gatewaySrc.includes('reducedMotion') && gatewaySrc.includes('onSkip'));
  assert.ok(arcadeSrc.includes('orbitArcadeLobby'), 'ArcadeScreen lobby shares cohesive WebP artwork');
  assert.ok(!arcadeSrc.includes('/src/assets/images/scene_orbit_arcade_'), 'No stale hardcoded string path in ArcadeScreen');
});

test('Suite 65: Floating 1986 upright arcade cabinet, CRT previews, safe zones, explicit labels & 3-shuffle modal flow', () => {
  const root = process.cwd();
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  const cabinetSrc = fs.readFileSync(path.join(root, 'src/components/menu/FloatingArcadeCabinet.tsx'), 'utf8');
  const sceneSrc = fs.readFileSync(path.join(root, 'src/components/visuals/BlackwoodMenuScene.tsx'), 'utf8');
  const arcadeSrc = fs.readFileSync(path.join(root, 'src/components/arcade/ArcadeScreen.tsx'), 'utf8');
  const translationsSrc = fs.readFileSync(path.join(root, 'src/i18n/translations.ts'), 'utf8');

  // 1. Floating authentic 1986 arcade cabinet assets exist and stay lean
  for (const rel of [
    'src/assets/images/orbit_arcade_cabinet.webp',
    'src/assets/images/crt_preview_runner.webp',
    'src/assets/images/crt_preview_breakout.webp',
  ]) {
    assert.ok(fs.existsSync(path.join(root, rel)), `Missing cabinet asset: ${rel}`);
  }

  // 2. Zero second WebGL renderer, safe per-theme placement, CRT scanlines & static fallback
  assert.ok(!cabinetSrc.includes('THREE.') && !cabinetSrc.includes('getContext('), 'Cabinet must not create a second WebGL context');
  assert.ok(cabinetSrc.includes('CABINET_PLACEMENT_BY_THEME') && cabinetSrc.includes('cycle2') && cabinetSrc.includes('s3'), 'Theme-specific safe placement zones defined');
  assert.ok(cabinetSrc.includes('crtPreviewRunner') && cabinetSrc.includes('crtPreviewBreakout') && cabinetSrc.includes('orbitArcadeLobby'), 'Attract-mode CRT previews reuse optimized WebP frames');
  assert.ok(cabinetSrc.includes("graphicsPreset !== 'performance'") && cabinetSrc.includes('reducedMotion') && cabinetSrc.includes('flashSensitivity'), 'Static fallback in Performance / reducedMotion / flashSensitivity');
  assert.ok(cabinetSrc.includes('cabinet-crt-scanlines') && cabinetSrc.includes('ORBIT ARCADE') && cabinetSrc.includes('ENTER ARCADE'), 'Authentic marquee, scanlines & CRT prompt');
  assert.ok(cabinetSrc.includes('visibilitychange'), 'Attract-mode rotation pauses when tab is hidden');

  // 3. Single accessible entry per breakpoint, no duplicate dock/promo card, focus restoration
  assert.ok(landingSrc.includes('isDesktopCabinetViewport'), 'Renders floating cabinet on desktop/tablet and compact launcher on mobile/short viewports');
  assert.ok(landingSrc.includes('availableCabinetsCount'), 'Cabinet displays real cabinet count (8 or 9)');
  assert.ok(landingSrc.includes('s86_restore_focus_arcade_v1'), 'Focus restoration key saved on Arcade exit');
  assert.ok(landingSrc.includes('shortViewport'), 'Adapts cleanly on short viewports');
  assert.ok(landingSrc.includes('useGamepad'), 'Landing supports gamepad navigation on the main menu');
  assert.ok(!landingSrc.includes('GameModeSelectorDock'), 'Removed floating GameModeSelectorDock');
  assert.ok(!landingSrc.includes('OrbitArcadeModeGateway'), 'Removed redundant OrbitArcadeModeGateway');
  assert.ok(!landingSrc.includes('PLAY ×3'), 'Removed ambiguous PLAY ×3 badge');

  // 4. Explicit mode labels & 3-shuffle modal flow into main game
  assert.ok(translationsSrc.includes("playThreeBtn: '3-Game Challenge'"), 'Explicit 3-Game Challenge label');
  assert.ok(translationsSrc.includes("startBreakBtn: 'Start 3-Game Challenge'"), 'Explicit Start 3-Game Challenge label');
  assert.ok(translationsSrc.includes("shuffleBtn: 'Shuffle Trio'"), 'Explicit Shuffle Trio label');
  assert.ok(arcadeSrc.includes('Quick Play'), 'Arcade lobby exposes Quick Play');
  assert.ok(arcadeSrc.includes('3-Game Challenge'), 'Arcade lobby exposes 3-Game Challenge');
  assert.ok(arcadeSrc.includes('Return to Story'), 'Arcade lobby exposes Return to Story');
  assert.ok(appSrc.includes('onOpenShuffleChallenge'), 'App wires onOpenShuffleChallenge into ArcadeScreen');
  assert.ok(landingSrc.includes('if (onOpenBreakMode) onOpenBreakMode();'), 'Main menu Orbit Arcade cabinet opens the 3-shuffle modal first');
  assert.ok(landingSrc.includes('data-menu-item="arcade"'), 'Orbit Arcade launcher exposes focus-restoration anchor');
  assert.ok(appSrc.includes('onEnterMainGame') && appSrc.includes("querySelector<HTMLButtonElement>('[data-menu-item=\"arcade\"]')"), 'Closing shuffle modal restores focus to Orbit Arcade');

  // 5. BlackwoodMenuScene remains pure without floating mode-switch coupling
  assert.ok(!sceneSrc.includes('activeMode'), 'BlackwoodMenuScene has no floating activeMode coupling');
});

test('Suite 66: AAA HDR post-processing pipeline parity & floating Global Signal Network tile', () => {
  const root = process.cwd();
  const pipelineSrc = fs.readFileSync(path.join(root, 'src/assets/3d/lighting/aaaPostPipeline.ts'), 'utf8');
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  const menu3dSrc = fs.readFileSync(path.join(root, 'src/components/visuals/BlackwoodRealtime3D.tsx'), 'utf8');
  const dream3dSrc = fs.readFileSync(path.join(root, 'src/components/psychological/Dream3DViewport.tsx'), 'utf8');
  const netTileSrc = fs.readFileSync(path.join(root, 'src/components/menu/FloatingSignalNetworkTile.tsx'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  const cabinetSrc = fs.readFileSync(path.join(root, 'src/components/menu/FloatingArcadeCabinet.tsx'), 'utf8');

  // 1. HalfFloat HDR, MSAA, selective bloom, ACES output, SMAA, velocity motion blur & fallback
  for (const token of [
    'HalfFloatType',
    'samples:',
    'UnrealBloomPass',
    'OutputPass',
    'SMAAPass',
    'uVelocity',
    'uChromatic',
    'uLift',
    'uGamma',
    'uGain',
    'uVignette',
    'uGrain',
    'if (!renderSpec.allowPostProcessing)',
    'reducedMotion',
    'flashSensitivity',
  ]) {
    assert.ok(pipelineSrc.includes(token), `aaaPostPipeline.ts missing invariant: ${token}`);
  }

  // 2. All 3 real-time 3D viewports share createAAAPostPipeline & resize/dispose cleanly
  for (const [name, src] of [
    ['Temporal3DViewport', vpSrc],
    ['BlackwoodRealtime3D', menu3dSrc],
    ['Dream3DViewport', dream3dSrc],
  ] as const) {
    assert.ok(src.includes('createAAAPostPipeline'), `${name} must use shared createAAAPostPipeline`);
    assert.ok(src.includes('postPipeline.resize('), `${name} must resize postPipeline`);
    assert.ok(src.includes('postPipeline.dispose()'), `${name} must dispose postPipeline`);
  }

  // 3. BlackwoodRealtime3D replaces flat ad-hoc ground/road/guardrail materials with PBR library maps
  assert.ok(menu3dSrc.includes('mats.wetAsphalt.clone()'), 'Menu road uses PBR wetAsphalt maps');
  assert.ok(menu3dSrc.includes('mats.grass.clone()'), 'Menu terrain uses PBR grass maps');
  assert.ok(menu3dSrc.includes('mats.rustedMetal.clone()') && menu3dSrc.includes('mats.oldTimber.clone()'), 'Menu guardrail uses PBR rustedMetal & oldTimber maps');

  // 4. Floating Global Signal Network tile sits cleanly beneath cabinet with zero duplicate nav row
  assert.ok(netTileSrc.includes('data-menu-item="network"') && netTileSrc.includes('data-floating-network="true"'));
  assert.ok(!netTileSrc.includes('animate-pulse') && !netTileSrc.includes('animate-ping'), 'No pulsing status dots on network tile');
  assert.ok(cabinetSrc.includes('embedded'), 'FloatingArcadeCabinet supports stacked embedded mode');
  assert.ok(landingSrc.includes('FloatingSignalNetworkTile') && landingSrc.includes('isNetworkTile && isDesktopCabinetViewport'), 'Zero duplicate network row on desktop/tablet');
});

test('Suite 67: Diegetic sheltered outpost homepage compositions, manifest & pixel-locked overlays', () => {
  const root = process.cwd();
  const manifestSrc = fs.readFileSync(path.join(root, 'src/data/menuCompositionManifest.ts'), 'utf8');
  const layerSrc = fs.readFileSync(path.join(root, 'src/components/menu/DiegeticOutpostLayer.tsx'), 'utf8');
  const sceneSrc = fs.readFileSync(path.join(root, 'src/components/visuals/BlackwoodMenuScene.tsx'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');

  // 1. All 4 dynamic compositions + portrait artwork exist and stay ultra-lean (<= 85 KB each)
  for (const rel of [
    'src/assets/images/menu_hero_s1_desktop.webp',
    'src/assets/images/menu_hero_s1_portrait.webp',
    'src/assets/images/menu_hero_s2_desktop.webp',
    'src/assets/images/menu_hero_s3_desktop.webp',
    'src/assets/images/menu_hero_cycle2_desktop.webp',
  ]) {
    const full = path.join(root, rel);
    assert.ok(fs.existsSync(full), `Missing diegetic scene asset: ${rel}`);
    const kb = fs.statSync(full).size / 1024;
    assert.ok(kb <= 85, `Expected lean WebP <= 85 KB for ${rel}, got ${kb.toFixed(1)} KB`);
  }

  // 2. Shared reusable manifest contains anchors, unlock rules, object-fit projector & fallbacks
  for (const token of [
    'MENU_COMPOSITION_MANIFEST',
    'mapArtworkRectToViewport',
    'desktopAnchors',
    'portraitAnchors',
    'unlockRequirement',
    'navSafeZone',
    'focalPoints',
    'lightingProfile',
    'performanceFallback',
    'River Road Timber Outpost',
    'Substation Monitoring Bay',
    'Origin Observation Shelter',
    'Alternate Band Outpost',
  ]) {
    assert.ok(manifestSrc.includes(token), `menuCompositionManifest.ts missing: ${token}`);
  }

  // 3. Diegetic interactive layers: zero second WebGL context, zero pulsing dots, aligned ResizeObserver targets
  assert.ok(!layerSrc.includes('THREE.') && !layerSrc.includes('getContext('), 'Diegetic layer must not add WebGL contexts');
  assert.ok(!layerSrc.includes('animate-pulse') && !layerSrc.includes('animate-ping'), 'No pulsing decorative dots');
  assert.ok(layerSrc.includes('data-diegetic-arcade="true"') && layerSrc.includes('data-diegetic-network="true"'));
  assert.ok(layerSrc.includes('data-menu-item="arcade"') && layerSrc.includes('data-menu-item="network"'));
  assert.ok(layerSrc.includes('useContainerSize(wrapperRef)') && layerSrc.includes('absolute inset-0 z-10'));

  // 4. BlackwoodMenuScene locks bezel overlay inside parallax frame & LandingAndMeta preserves Original Art fallback
  assert.ok(sceneSrc.includes('DiegeticOutpostBezelOverlay') && sceneSrc.includes('MENU_COMPOSITION_MANIFEST'));
  assert.ok(sceneSrc.includes('enableRealtime3D = false'), 'Homepage stays pre-rendered by default with 0 WebGL overhead');
  assert.ok(landingSrc.includes('isDiegeticOutpostActive') && landingSrc.includes('DiegeticOutpostHotspots'));
  assert.ok(landingSrc.includes("themePref === 'original'"), 'Original Art backdrop falls back to floating cabinet + network tile');

  // 5. Final mastering pass: registry-synced arcade counts, complete marquee clamp, honest VU strip, hover SFX & paired mobile launchers
  assert.ok(landingSrc.includes('Object.keys(ARCADE_CABINET_META).length'), 'Arcade count derived directly from ARCADE_CABINET_META');
  assert.ok(!landingSrc.includes('15 Episodes · 9 Arcade · 6 Endings'), 'Footer must not hardcode 9 Arcade');
  assert.ok(landingSrc.includes('arcadeFooterLabel'), 'Footer displays synced arcadeFooterLabel');
  assert.ok(landingSrc.includes('radioCropOrigin'), 'Mobile Signal Network launcher crops from the active scene artwork');
  assert.ok(landingSrc.includes('playMenuHover'), 'Hover/focus cues use restrained throttled soundEngine.playMenuHover');
  assert.ok(layerSrc.includes('marqueeRect.width * 0.098'), 'Marquee text clamped by both width and height');
  assert.ok(layerSrc.includes('ARCADE_CABINET_META.runner.title'), 'CRT attract labels pull from ARCADE_CABINET_META');
  assert.ok(layerSrc.includes('relayOffline') && layerSrc.includes('signalBars'), 'Analog VU signal strip reflects real relay/tuner telemetry only');
  assert.ok(manifestSrc.includes('radioCropOrigin') && manifestSrc.includes('arcadeCropOrigin'), 'Manifest provides environmental thumbnail crop origins');
});

test('Suite 68: S1 E1 opening five-minute vertical slice pacing, diegetic lighting, calm HUD & Voss arrival flow', () => {
  const root = process.cwd();
  const overlaysSrc = fs.readFileSync(path.join(root, 'src/components/exploration/S1E1CinematicOverlays.tsx'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');
  const hudSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationHUD.tsx'), 'utf8');
  const river3dSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/riverRoadScene3D.ts'), 'utf8');
  const river2dSrc = fs.readFileSync(path.join(root, 'src/components/exploration/RiverRoadWorld.tsx'), 'utf8');
  const storySrc = fs.readFileSync(path.join(root, 'src/components/screens/StoryPanel.tsx'), 'utf8');

  // 1. Brisk translucent cold-open veil (no 4.85s blackout wait)
  assert.ok(!overlaysSrc.includes('}, reducedMotion ? 2300 : 4850);'), 'Cold-open must not block for 4.85s');
  assert.ok(overlaysSrc.includes('bg-[#040910]/74'), 'Cold-open opens transparently over live misty River Road scene');
  assert.ok(overlaysSrc.includes('Tune Pocket Radio [R]'), 'Radio close-up routes directly into Pocket Radio tuning');

  // 2. Seamless handoff, movement-key skip, suppressed double-slate & Voss arrival deferred past close-up
  assert.ok(stageSrc.includes('isMoveKey'), 'First movement key dismisses cold-open and begins walking immediately');
  assert.ok(stageSrc.includes('if (openingActive || closeUpHotspot || overlay !== \'none\') return;'), 'Voss cruiser waits for close-up modal to close before arriving');
  assert.ok(stageSrc.includes('!closeUpHotspot && !carrierSolvedPrompt'), 'Evidence toast suppressed during close-up or carrier lock prompt');
  assert.ok(stageSrc.includes('Follow the warm headlight to Daniel’s bicycle'), 'Auto-retiring diegetic first-step cue guides players naturally');
  assert.ok(stageSrc.includes('calmOpeningHud={true}') && stageSrc.includes('npcPresent={isS1E1 ? vossArrived : true}'), 'Calm HUD enabled across all episodes while keeping Voss arrival gate in S1 E1');

  // 3. Calm progressive HUD & honest next-step guidance
  assert.ok(hudSrc.includes('calmOpeningHud') && hudSrc.includes("'Tune 86.6 FM →'") && hudSrc.includes("'Speak to Voss →'") && hudSrc.includes("'Inspect Clue →'"));
  assert.ok(storySrc.includes('Inspect Daniel’s upright bicycle beneath the bend.'));
  assert.ok(storySrc.includes('Tune the analog receiver to 86.6 FM.'));

  // 4. Diegetic leading-line lighting in both 3D & 2.5D River Road
  assert.ok(river3dSrc.includes('ditchRadioPool') && river3dSrc.includes('ditchRadioLight'), '3D ditch radio emits subtle cyan backlit dial glow before pickup');
  assert.ok(river3dSrc.includes('exitLampLight'), '3D bend exit post provides warm trailhead lantern linking to Pine Treeline');
  assert.ok(river2dSrc.includes('bg-[#7ae6db]/22') && river2dSrc.includes('bg-[#f2cb7e]/14'), '2.5D fallback mirrors cyan radio & warm trailhead leading lights');
});

test('Suite 69: All 15 episodes share mastered lighting, calm HUD, arrival pacing, anti-overlap & bespoke copy', () => {
  const root = process.cwd();
  const lightingSrc = fs.readFileSync(path.join(root, 'src/assets/3d/lighting/lightingDirector3D.ts'), 'utf8');
  const propsSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/roomProps3D.ts'), 'utf8');
  const slateSrc = fs.readFileSync(path.join(root, 'src/components/visuals/CinematicTransitionOverlay.tsx'), 'utf8');
  const storySrc = fs.readFileSync(path.join(root, 'src/components/screens/StoryPanel.tsx'), 'utf8');
  const hudSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationHUD.tsx'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');
  const fallbackSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/episodeScenes3D.ts'), 'utf8');

  const allIds = [
    's1e1', 's1e2', 's1e3', 's1e4', 's1e5',
    's2e1', 's2e2', 's2e3', 's2e4', 's2e5',
    's3e1', 's3e2', 's3e3', 's3e4', 's3e5',
  ];

  // 1. All 15 episodes have bespoke objective copy and puzzle CTAs
  assert.ok(storySrc.includes('EPISODE_OBJECTIVE_COPY'), 'StoryPanel defines EPISODE_OBJECTIVE_COPY');
  assert.ok(hudSrc.includes('EPISODE_PUZZLE_CTA'), 'ExplorationHUD defines EPISODE_PUZZLE_CTA');
  for (const id of allIds) {
    assert.ok(storySrc.includes(`${id}: {`), `Missing bespoke nowTask copy for ${id}`);
    assert.ok(hudSrc.includes(`${id}: '`), `Missing bespoke puzzle CTA for ${id}`);
  }

  // 2. Arrival slate tightened to 2.8s & anti-overlap guard active on bottom-left strip
  assert.ok(storySrc.includes('}, 2800);'), 'LocationIntroSlate auto-dismiss tightened to 2.8s');
  assert.ok(!storySrc.includes('}, 4550);'), 'Legacy 4.55s arrival slate timer removed');
  assert.ok(slateSrc.includes('font-display text-lg font-semibold'), 'LocationIntroSlate uses display serif hierarchy');
  assert.ok(stageSrc.includes('showLocationSlate &&\n            !openingActive &&\n            !openingTitleVisible &&\n            !closeUpHotspot &&\n            overlay === \'none\' &&\n            !activeDiscovery &&\n            !activePropNote ? null :'), 'Bottom-left control bar yields to LocationIntroSlate');
  assert.ok(stageSrc.includes('Follow the warm light to inspect glowing clues'), 'Auto-retiring first-step cue covers remaining episodes');
  assert.ok(stageSrc.includes('speakerName={speakerName}'), 'ExplorationHUD receives speakerName for honest Talk CTAs');

  // 3. Upgraded shared 3D lighting benchmark & diegetic exit/desk light pools
  assert.ok(lightingSrc.includes('intensity: 0.98') && lightingSrc.includes('intensity: 0.94') && lightingSrc.includes('intensity: 0.96'), 'Shared lighting profiles match HDR envProbe radiance benchmark');
  assert.ok(lightingSrc.includes('Math.max(baseGrade.exposure + 0.06, 1.2)'), 'Underground damp rooms lifted cleanly without flattening shadows');
  assert.ok(propsSrc.includes('thresholdHalo') && propsSrc.includes('sliverMat'), 'Interior exit doors feature layered warm threshold spill and ajar light sliver');
  assert.ok(fallbackSrc.includes('deskPool'), 'Fallback interior rooms include grounded warm desk pool');
});

test('Suite 70: 3D environment craft, vegetation, shared props, hero rigs & lower-third dialogue framing', () => {
  const root = process.cwd();
  const noirMatSrc = fs.readFileSync(path.join(root, 'src/assets/3d/materials/noirMaterials.ts'), 'utf8');
  const charMatSrc = fs.readFileSync(path.join(root, 'src/assets/3d/materials/characterMaterials3D.ts'), 'utf8');
  const forestSrc = fs.readFileSync(path.join(root, 'src/assets/3d/vegetation/facetedForest.ts'), 'utf8');
  const riverSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/riverRoadScene3D.ts'), 'utf8');
  const propsSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/roomProps3D.ts'), 'utf8');
  const rigSrc = fs.readFileSync(path.join(root, 'src/assets/3d/characters/characterRig.ts'), 'utf8');
  const faceSrc = fs.readFileSync(path.join(root, 'src/assets/3d/animations/facialExpressions.ts'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');

  // 1. PBR wet-rain sheen & eye catchlights
  assert.ok(noirMatSrc.includes('clearcoat: 0.86') && noirMatSrc.includes('clearcoat: 1.0'), 'Wet asphalt and cruiser clearcoat calibrated');
  assert.ok(
    charMatSrc.includes('clearcoat: spec.garmentWear >= 0.42 ? 0.04 : 0') &&
      charMatSrc.includes('clearcoat: useSheen ? fabricCfg.clearcoat : 0'),
    'Matte wool coats eliminate plastic clearcoat and gate damp tint off on performance'
  );
  assert.ok(charMatSrc.includes('color: isEcho ? 0xe6ffff : 0xfff5e4'), 'Nocturnal eye catchlights stay legible');

  // 2. Sculpted Blackwood vegetation, S1 E1 landmarks & shared furniture/arcade props
  assert.ok(forestSrc.includes('stubCount') && forestSrc.includes('tierMat') && forestSrc.includes('chipGeo'), 'Conifers include deadwood stubs, crown tiering, and boulder stone chips');
  assert.ok(riverSrc.includes('bend_exit_lantern_post') && riverSrc.includes('bracketGeo') && riverSrc.includes('stumpContact') && riverSrc.includes('treelinePuzContact'), 'S1 E1 landmarks and contact shadows upgraded');
  assert.ok(propsSrc.includes('centerDrawer') && propsSrc.includes('deskAo') && propsSrc.includes('desktopGlow'), 'Shared desks include center drawer, AO shadow, and lamp pool');
  assert.ok(propsSrc.includes('ballTop') && propsSrc.includes('coinDoor') && propsSrc.includes('cabAo'), 'In-world Orbit Arcade cabinets match homepage hero detail');

  // 3. Investigator & Voss benchmarks + remaining cast silhouette accessories + chin/brow planes
  assert.ok(rigSrc.includes('strapBuckle') && rigSrc.includes('cord') && rigSrc.includes('rivetGeo'), 'Investigator rig upgraded with strap buckle, headphone cord, and satchel rivets');
  assert.ok(rigSrc.includes('shoulderMic') && rigSrc.includes('badgeStar'), 'Voss rig upgraded with shoulder radio mic and layered shield star');
  assert.ok(rigSrc.includes('folioClasp') && rigSrc.includes('pencil') && rigSrc.includes('lanyard') && rigSrc.includes('packStrapGeo'), 'Cast accessories refined across Maren, Emil, Hannah, and Daniel');
  assert.ok(rigSrc.includes('chinBevel') && rigSrc.includes('browRidge'), 'Facial planes catch directional lighting cleanly');

  // 4. Organic breathing drift & deliberate lower-third dialogue framing
  assert.ok(faceSrc.includes('subtleDrift') && faceSrc.includes('subtleTorsoDrift'), 'Characters exhibit subtle breath-coupled dialogue micro-drift');
  assert.ok(stageSrc.includes('sm:max-h-[42dvh]') && stageSrc.includes('border-t-[#f2cb7e]/75'), 'Dialogue ribbon frames 3D characters clearly above lower-third subtitles');
});

test('Suite 71: Cross-platform input glyphs, disconnected nav-graph guard, semantic markers & flash-safe transitions', () => {
  // 1. Directional key formatting across keyboard bindings & prompt specs
  assert.equal(formatKeyLabel('ArrowUp'), '↑');
  assert.equal(formatKeyLabel('ArrowDown'), '↓');
  assert.equal(formatKeyLabel('ArrowLeft'), '←');
  assert.equal(formatKeyLabel('ArrowRight'), '→');
  assert.equal(formatKeyLabel(' '), 'Space');
  assert.equal(formatKeyLabel('Escape'), 'Esc');
  assert.equal(formatKeyLabel('e'), 'E');
  assert.equal(getInputPromptSpec('gamepad').interact, 'A');
  assert.equal(getInputPromptSpec('touch').interact, 'Tap');
  assert.equal(getInputPromptSpec('keyboard', { interact: 'ArrowRight' }).interact, '→');

  // 2. Disconnected navigation graph never produces an obstacle-clipping chain
  const s1e1 = episodeById.get('s1e1')!;
  const baseScene = resolveExplorationScene(s1e1, 'bend');
  const disconnectedScene = {
    ...baseScene,
    obstacles: [{ id: 'wall', minX: 40, maxX: 44, minDepth: 0, maxDepth: 1, label: 'Wall' }],
    navNodes: [
      { id: 'left_island', x: 20, depth: 0.5, neighbors: [] },
      { id: 'right_island', x: 70, depth: 0.5, neighbors: [] },
    ],
  };
  const safePath = findNavigationPath(disconnectedScene, { x: 20, depth: 0.5 }, { x: 70, depth: 0.5 });
  assert.equal(safePath.length, 1, 'Unreachable graph goal must not return multi-node wall-clipping chain');
  assert.ok(safePath[0].x < 40, 'Blocked disconnected goal should keep player safely on starting side');

  // 3. Semantic interaction states, dynamic glyphs, focus rings & flash-safe transitions
  const root = process.cwd();
  const promptSrc = fs.readFileSync(path.join(root, 'src/components/exploration/InteractionPrompt.tsx'), 'utf8');
  const stageSrc = fs.readFileSync(path.join(root, 'src/components/exploration/ExplorationStage.tsx'), 'utf8');
  const overlaySrc = fs.readFileSync(path.join(root, 'src/components/visuals/CinematicTransitionOverlay.tsx'), 'utf8');
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

  assert.ok(
    promptSrc.includes('interactGlyph?: string') &&
      promptSrc.includes('lampGlyph?: string') &&
      promptSrc.includes('data-interaction-state={interactionState}') &&
      promptSrc.includes('focus-visible:ring-2'),
    'World markers must expose semantic states, device-aware glyphs, and keyboard focus rings'
  );
  assert.ok(
    stageSrc.includes('interactGlyph={promptSpec.interact}') &&
      stageSrc.includes('lampGlyph={promptSpec.flashlight}') &&
      stageSrc.includes('formatKeyLabel(keyBindings.moveUp)') &&
      stageSrc.includes('Path blocked — steer around the obstacle.'),
    'ExplorationStage must pass dynamic glyphs, format bound keys cleanly, and report blocked paths'
  );
  assert.ok(
    stageSrc.includes("window.addEventListener('orientationchange', onHardReset)") &&
      stageSrc.includes("window.addEventListener('resize', onHardReset)") &&
      stageSrc.includes("document.addEventListener('visibilitychange', onHardReset)") &&
      stageSrc.includes('window.clearTimeout(blockedNoticeTimerRef.current)'),
    'ExplorationStage must hard-reset movement on interruptions and clean up notice timers'
  );
  assert.ok(
    overlaySrc.includes('const calmVisuals = reducedMotion || flashSensitivity;') &&
      overlaySrc.includes("if (transition.kind !== 'temporal' || calmVisuals)") &&
      overlaySrc.includes('{!calmVisuals && (') &&
      appSrc.includes('flashSensitivity={!(settings.glitchEffects ?? true)}'),
    'CinematicTransitionOverlay must suppress flicker/scan/chromatic effects under reducedMotion or flashSensitivity'
  );
});

test('Suite 72: Three.js r187 merged forest draw calls, typed uniforms/disposal, AA dedupe, GTAO, Timer, RectAreaLight & CubeCamera probe', () => {
  // 1. Pine trees merge static bark & canopy sub-parts into <= 3 meshes total (down from 8-10)
  const barkMat = new THREE.MeshStandardMaterial({ flatShading: true });
  const darkMat = new THREE.MeshStandardMaterial({ flatShading: true });
  const midMat = new THREE.MeshStandardMaterial({ flatShading: true });
  const stubMats = {
    pineBark: barkMat,
    pineFoliageDark: darkMat,
    pineFoliageMid: midMat,
  } as unknown as NoirMaterialLibrary;
  const pine = buildFacetedPineTree(42, 1.1, stubMats, false);
  let meshCount = 0;
  let canopyMeshes = 0;
  pine.group.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      meshCount += 1;
      (obj as THREE.Mesh).geometry.dispose();
    }
  });
  pine.canopyGroup.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) canopyMeshes += 1;
  });
  assert.ok(meshCount >= 2 && meshCount <= 3, `Expected 2-3 merged meshes per pine tree, got ${meshCount}`);
  assert.ok(canopyMeshes >= 1 && canopyMeshes <= 2, `Expected 1-2 merged foliage meshes per canopy, got ${canopyMeshes}`);

  // 2. TypedDisposableRegistry deduplicates shared resources (exact single dispose per resource)
  const reg = new TypedDisposableRegistry();
  const g = new THREE.BoxGeometry(1, 1, 1);
  let gDisposed = 0;
  const origGDispose = g.dispose.bind(g);
  g.dispose = () => {
    gDisposed += 1;
    origGDispose();
  };
  let mDisposed = 0;
  const origMDispose = barkMat.dispose.bind(barkMat);
  barkMat.dispose = () => {
    mDisposed += 1;
    origMDispose();
  };
  reg.geo(g);
  reg.geo(g);
  reg.mat(barkMat);
  reg.mat(barkMat);
  reg.dispose();
  assert.equal(gDisposed, 1, 'Shared geometry must be disposed exactly once');
  assert.equal(mDisposed, 1, 'Shared material must be disposed exactly once');
  darkMat.dispose();
  midMat.dispose();

  // 3. Typed ShaderMaterial factory preserves strongly-typed uniforms
  const typedMat = createTypedShaderMaterial({
    uniforms: {
      uStrength: { value: 0.75 },
      uOffset: { value: new THREE.Vector2(1, 2) },
    },
    vertexShader: 'void main() { gl_Position = vec4(position, 1.0); }',
    fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }',
  });
  assert.equal(typedMat.uniforms.uStrength.value, 0.75);
  assert.equal(typedMat.uniforms.uOffset.value.x, 1);
  typedMat.dispose();

  // 4. Pipeline AA deduplication, optional GTAOPass, SceneBuilderTracker, Timer, RectAreaLight & CubeCamera probe
  const root = process.cwd();
  const postSrc = fs.readFileSync(path.join(root, 'src/assets/3d/lighting/aaaPostPipeline.ts'), 'utf8');
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  const propsSrc = fs.readFileSync(path.join(root, 'src/assets/3d/environments/roomProps3D.ts'), 'utf8');

  assert.ok(
    postSrc.includes('AAACinematicsUniforms') &&
      postSrc.includes('if (isCinematic && actualSamples === 0)') &&
      postSrc.includes('new GTAOPass(') &&
      postSrc.includes('gtaoPass?.dispose();'),
    'aaaPostPipeline must use typed uniforms, eliminate double AA, and gate/dispose GTAOPass cleanly'
  );
  assert.ok(
    propsSrc.includes('new TypedDisposableRegistry()') && propsSrc.includes('tex<T extends THREE.Texture>'),
    'SceneBuilderTracker must deduplicate geometries, materials, and textures'
  );
  assert.ok(
    vpSrc.includes('new THREE.Timer()') &&
      vpSrc.includes('frameTimer.dispose()') &&
      vpSrc.includes('ensureRectAreaLightInit()') &&
      vpSrc.includes('captureLocalReflectionProbe(') &&
      vpSrc.includes('localReflectionProbe?.dispose()'),
    'Temporal3DViewport must use THREE.Timer, practical RectAreaLights, and one-shot CubeCamera reflection probe with cleanup'
  );
});

test('Suite 73: Cinematic Stylized Realism character overhaul — smooth PBR, mid-poly tiers, 5 GPU morph targets & all 9 cast', () => {
  const stdMat = new THREE.MeshStandardMaterial({ color: 0x334455, flatShading: true });
  const basicMat = new THREE.MeshBasicMaterial({ color: 0x99aabb });
  const stubShadowTex = new THREE.Texture();
  const stubMats = {
    paper: stdMat,
    brass: stdMat,
    glass: stdMat,
    rustedMetal: stdMat,
    paintedSteelDark: stdMat,
    paintedSteelCruiser: stdMat,
    paintedSteelBike: stdMat,
    analogueElectronics: stdMat,
    radioCyanGlow: basicMat,
    temporalCorruption: stdMat,
    eraAccent: stdMat,
  } as unknown as NoirMaterialLibrary;

  const allCast: CharacterArchetypeId[] = [
    'investigator',
    'voss',
    'maren',
    'emil',
    'hannah',
    'daniel',
    'lukas',
    'jonas',
    'operator',
  ];
  const tiers = ['performance', 'balanced', 'cinematic'] as const;

  // 1. All character PBR materials use smooth shading (flatShading === false) contrasting low-poly worlds
  const invSpec = resolveCharacterArtSpec('investigator', 1986);
  const invMats = createCharacterPbrMaterials(invSpec, { quality: 'cinematic' });
  assert.equal(invMats.skinMat.flatShading, false, 'Character skin must be smooth-shaded');
  assert.equal(invMats.hairMat.flatShading, false, 'Character hair must be smooth-shaded');
  assert.equal(invMats.coatMat.flatShading, false, 'Character coat must be smooth-shaded');
  assert.equal(invMats.trousersMat.flatShading, false, 'Character trousers must be smooth-shaded');
  assert.equal(invMats.leatherMat.flatShading, false, 'Character leather must be smooth-shaded');
  assert.equal(invMats.lipMat.flatShading, false, 'Character lips must be smooth-shaded');
  assert.equal(invMats.scleraMat.flatShading, false, 'Character sclera must be smooth-shaded');
  assert.equal(invMats.irisMat.flatShading, false, 'Character iris must be smooth-shaded');
  assert.ok(invMats.irisMat.clearcoat >= 0.9, 'Corneal eye clearcoat should remain crisp');
  invMats.materialsToDispose.forEach((m) => m.dispose());

  // 2. Vertex budget & morph targets scale cleanly across Performance / Balanced / Cinematic
  const vertexCounts: Record<(typeof tiers)[number], number> = {
    performance: 0,
    balanced: 0,
    cinematic: 0,
  };
  for (const tier of tiers) {
    const rig = buildCharacterRig3D('investigator', 1986, stubMats, stubShadowTex, { quality: tier });
    assert.ok(rig.headMorphMesh, `Investigator (${tier}) must expose headMorphMesh`);
    const posAttr = rig.headMorphMesh!.geometry.attributes.position;
    vertexCounts[tier] = posAttr.count;
    if (tier === 'performance') {
      assert.equal(rig.headMorphMesh!.geometry.morphAttributes.position, undefined, 'Performance tier skips morph buffers for lower memory');
    } else {
      assert.ok(rig.headMorphMesh!.morphTargetDictionary, `${tier} head mesh must populate morphTargetDictionary`);
      assert.ok(rig.headMorphMesh!.morphTargetInfluences, `${tier} head mesh must populate morphTargetInfluences`);
      for (const name of CHARACTER_MORPH_TARGET_NAMES) {
        assert.ok(
          name in rig.headMorphMesh!.morphTargetDictionary!,
          `${tier} head mesh missing morph target: ${name}`
        );
      }
    }
    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
  }
  assert.ok(
    vertexCounts.cinematic > vertexCounts.balanced && vertexCounts.balanced > vertexCounts.performance,
    `Mid-poly head resolution must scale (perf=${vertexCounts.performance}, bal=${vertexCounts.balanced}, cin=${vertexCounts.cinematic})`
  );

  // 3. All 9 canonical characters + era variants build cleanly across Balanced/Cinematic/Performance
  const variants: Array<[CharacterArchetypeId, 1920 | 1953 | 1986 | 2019]> = [
    ...allCast.map((id): [CharacterArchetypeId, 1986] => [id, 1986]),
    ['voss', 1953],
    ['maren', 1953],
    ['maren', 2019],
    ['investigator', 1920],
    ['investigator', 1953],
    ['investigator', 2019],
  ];
  for (const [id, yr] of variants) {
    const rig = buildCharacterRig3D(id, yr, stubMats, stubShadowTex, { quality: 'balanced' });
    assert.ok(rig.headMorphMesh && rig.headMorphMesh.morphTargetInfluences?.length === 10, `${id} (${yr}) missing 10 facial morph targets`);
    assert.equal(rig.contactShadow.parent, rig.root);
    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
  }

  // 4. applyMotionTargetsToRig drives non-NaN GPU morph target influences across dialogue emotions
  const testRig = buildCharacterRig3D('voss', 1986, stubMats, stubShadowTex, { quality: 'cinematic' });
  const testEmotions = ['fear', 'suspicion', 'grief', 'recognition', 'curiosity'] as const;
  for (const emotion of testEmotions) {
    const expr = computeFacialExpressionTargets({
      expression: emotion,
      timeSec: 1.2,
      isTalking: true,
      archetype: 'voss',
      reducedMotion: false,
    });
    const targets = {
      ...computeNpcTargets({
        emote: 'tense',
        breathPhase: 0.4,
        isTalking: true,
        archetype: 'voss',
        expression: emotion,
        timeSec: 1.2,
        reducedMotion: false,
      }),
      ...expr,
    };
    for (let i = 0; i < 20; i += 1) {
      applyMotionTargetsToRig(testRig, targets, 1 / 60, 'right', {
        showFlashlight: false,
        flashlightOn: false,
        showRadio: false,
      });
    }
    for (const val of testRig.headMorphMesh!.morphTargetInfluences!) {
      assert.ok(Number.isFinite(val) && val >= 0 && val <= 1, `Emotion ${emotion} yielded out-of-range morph weight ${val}`);
    }
  }
  const fearDict = testRig.headMorphMesh!.morphTargetDictionary!;
  assert.ok(
    testRig.headMorphMesh!.morphTargetInfluences![fearDict.brow_raise] > 0 ||
      testRig.headMorphMesh!.morphTargetInfluences![fearDict.jaw_open] > 0 ||
      testRig.headMorphMesh!.morphTargetInfluences![fearDict.brow_furrow] > 0,
    'Facial morph targets should respond visibly to dialogue expressions'
  );
  testRig.geometriesToDispose.forEach((g) => g.dispose());
  testRig.materialsToDispose.forEach((m) => m.dispose());

  // 5. Source wiring checks
  const root = process.cwd();
  const rigSrc = fs.readFileSync(path.join(root, 'src/assets/3d/characters/characterRig.ts'), 'utf8');
  const blendSrc = fs.readFileSync(path.join(root, 'src/assets/3d/animations/locomotionBlender.ts'), 'utf8');
  assert.ok(rigSrc.includes('stylizedCharacterGeometry') && rigSrc.includes('headMorphMesh'), 'characterRig must integrate stylizedCharacterGeometry and headMorphMesh');
  assert.ok(blendSrc.includes('morphTargetInfluences') && blendSrc.includes("dampMorph('brow_raise'"), 'locomotionBlender must drive GPU morph targets');

  stdMat.dispose();
  basicMat.dispose();
  stubShadowTex.dispose();
});

import * as studioMod from '../src/logic/mediaStudioEngine';
import { validatePngBytes as validateStudioPngBytes } from '../src/logic/shareStudioEngine';

// Suite 74: Promotional Asset Creation Suite (Character Studio, Environment Studio, Export Formats & Spoiler Safety)
test('Promotional Asset Studio — export formats, spoiler gates, flythroughs, optics, templates & wiring', () => {
  const studio = studioMod;
  const validatePngBytes = validateStudioPngBytes;

  // 1. Verify all required export resolutions & alpha cutouts
  const expectedFormats: Array<[string, number, number, boolean]> = [
    ['landscape_16x9', 1920, 1080, false],
    ['portrait_4x5', 1080, 1350, false],
    ['square_1x1', 1080, 1080, false],
    ['vertical_9x16', 1080, 1920, false],
    ['desktop_wallpaper_2k', 2560, 1440, false],
    ['desktop_wallpaper_4k', 3840, 2160, false],
    ['mobile_wallpaper', 1170, 2532, false],
    ['transparent_character_1600', 1600, 2000, true],
    ['transparent_character_square', 2048, 2048, true],
  ];
  for (const [id, w, h, alpha] of expectedFormats) {
    const spec = studio.resolveStudioExportFormat(id as any);
    assert.equal(spec.width, w, `${id} width mismatch`);
    assert.equal(spec.height, h, `${id} height mismatch`);
    assert.equal(spec.supportsAlpha, alpha, `${id} alpha flag mismatch`);
  }

  // 2. Verify spoiler gating defaults ON for protected late-campaign characters & episodes
  const freshState = {
    currentEpisodeIndex: 0,
    highestEpisodeIndex: 0,
    completedEpisodes: [],
    unlockedEndings: [],
  } as any;
  const lockedChars = studio.getAvailableStudioCharacters(freshState, false);
  const byId = Object.fromEntries(lockedChars.map((c) => [c.id, c]));
  assert.equal(byId.investigator.unlocked, true, 'Investigator should always be unlocked');
  assert.equal(byId.voss.unlocked, true, 'Voss should be unlocked early');
  assert.equal(byId.lukas.unlocked, false, 'Lukas must remain spoiler-locked on fresh save');
  assert.equal(byId.jonas.unlocked, false, 'Jonas must remain spoiler-locked on fresh save');
  assert.equal(byId.operator.unlocked, false, 'Operator must remain spoiler-locked on fresh save');

  const creatorChars = studio.getAvailableStudioCharacters(freshState, true);
  assert.ok(creatorChars.every((c) => c.unlocked), 'Creator override unlocks all characters');

  const lockedEnvs = studio.getAvailableStudioEnvironments(freshState, false);
  assert.equal(lockedEnvs[0].unlocked, true, 'S1E1 location unlocked at start');
  assert.equal(lockedEnvs[lockedEnvs.length - 1].unlocked, false, 'Late episode remains locked');
  const creatorEnvs = studio.getAvailableStudioEnvironments(freshState, true);
  assert.ok(creatorEnvs.every((e) => e.unlocked), 'Creator override unlocks all environments');

  // 3. Verify lighting presets, camera presets, and independent shadow resolutions
  assert.ok(studio.STUDIO_LIGHTING_PRESETS.length >= 6, 'Expected at least 6 studio lighting presets');
  assert.ok(studio.CHARACTER_CAMERA_PRESETS.length >= 6, 'Expected at least 6 character camera presets');
  assert.equal(studio.resolveShadowMapSize('off'), 0);
  assert.equal(studio.resolveShadowMapSize('standard'), 1024);
  assert.equal(studio.resolveShadowMapSize('high'), 2048);
  assert.equal(studio.resolveShadowMapSize('ultra'), 4096);

  // 4. Verify flythrough paths yield finite bounded camera coordinates
  for (const pathSpec of studio.ENVIRONMENT_FLYTHROUGH_PATHS) {
    for (const t of [0, 0.5, 1]) {
      const sample = studio.evaluateFlythroughPath(pathSpec.id, t);
      for (const v of [...sample.position, ...sample.target]) {
        assert.ok(Number.isFinite(v), `${pathSpec.id}@${t} produced non-finite coordinate`);
      }
    }
  }

  // 5. Verify focal length optics (18mm -> 100mm monotonically decreases vertical FOV)
  const f18 = studio.focalLengthToFovDeg(18);
  const f35 = studio.focalLengthToFovDeg(35);
  const f50 = studio.focalLengthToFovDeg(50);
  const f100 = studio.focalLengthToFovDeg(100);
  assert.ok(f18 > f35 && f35 > f50 && f50 > f100, `Expected monotonic FOV decrease: ${f18}, ${f35}, ${f50}, ${f100}`);

  // 6. Verify all 8 requested promotional templates exist with honest provenance labels
  const expectedTemplates = [
    'character_reveal',
    'environment_reveal',
    'before_after',
    'episode_announcement',
    'development_progress',
    'behind_the_scenes',
    'gameplay_feature',
    'wallpaper_release',
  ];
  const tplIds = new Set(studio.SHOWCASE_TEMPLATES.map((t) => t.id));
  for (const id of expectedTemplates) {
    assert.ok(tplIds.has(id as any), `Missing showcase template: ${id}`);
  }
  for (const tpl of studio.SHOWCASE_TEMPLATES) {
    assert.ok(tpl.provenanceLabel.length >= 8, `Template ${tpl.id} must declare honest provenance`);
  }

  // 7. Node-safe video capability detection fallback & PNG magic header check
  const caps = studio.detectVideoCaptureSupport();
  assert.equal(caps.supported, false, 'Node runtime should cleanly report MediaRecorder unavailable');
  assert.ok(caps.limitationNote.length > 10, 'Limitation note must be informative');

  const pngBytes = new Uint8Array(32);
  pngBytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52], 0);
  const pngDv = new DataView(pngBytes.buffer);
  pngDv.setUint32(16, 1600, false);
  pngDv.setUint32(20, 2000, false);
  const pngCheck = validatePngBytes(pngBytes);
  assert.equal(pngCheck.valid, true, 'PNG header validator accepts valid magic bytes & IHDR dimensions');
  assert.equal(pngCheck.width, 1600);
  assert.equal(pngCheck.height, 2000);
  assert.equal(validatePngBytes(new Uint8Array([1, 2, 3, 4])).valid, false, 'PNG header validator rejects invalid bytes');

  // 8. Source wiring checks across Character Studio, Environment Studio, Export, Modal & lazy App mount
  const root = process.cwd();
  const charVp = fs.readFileSync(path.join(root, 'src/components/studio/CharacterStudioViewport.tsx'), 'utf8');
  const envVp = fs.readFileSync(path.join(root, 'src/components/studio/EnvironmentStudioViewport.tsx'), 'utf8');
  const panels = fs.readFileSync(path.join(root, 'src/components/studio/PromotionalStudioPanels.tsx'), 'utf8');
  const exportUtil = fs.readFileSync(path.join(root, 'src/utils/studioExport.ts'), 'utf8');
  const modal = fs.readFileSync(path.join(root, 'src/components/modals/DeveloperMediaStudioModal.tsx'), 'utf8');
  const app = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');

  assert.ok(
    (charVp.includes('buildCharacterRig3D') || charVp.includes('createUnifiedCharacterAsset')) &&
      charVp.includes('OrbitControls'),
    'CharacterStudioViewport reuses gameplay rigs and OrbitControls'
  );
  assert.ok(envVp.includes('buildEpisodeScene3D') && envVp.includes('evaluateFlythroughPath'), 'EnvironmentStudioViewport reuses gameplay scenes and flythroughs');
  assert.ok(panels.includes('composeBeforeAfterPng') && panels.includes('startCanvasVideoRecording'), 'PromotionalStudioPanels integrates comparisons and video capture');
  assert.ok(exportUtil.includes('captureThreeSnapshotCanvas') && exportUtil.includes('validatePngBytes'), 'studioExport handles temporary high-res capture and PNG verification');
  assert.ok(modal.includes('PromotionalStudioPanels') && modal.includes('BRAND_LOGOS'), 'DeveloperMediaStudioModal keeps all legacy tabs alongside new 3D studios');
  assert.ok(app.includes('DeveloperMediaStudioModal') && app.includes('Suspense') && app.includes('isDevCreator'), 'App lazy-loads Media Studio with creator flag');
});

// Suite 75: Flagship Continuous SkinnedMesh Skeleton (Investigator & Voss) + Articulated 5-Digit Hands
test('Flagship Skinned Character Rig — 17-bone skeleton, normalized weights, 5-digit hands & live sync', () => {
  const stdMat = new THREE.MeshStandardMaterial();
  const basicMat = new THREE.MeshBasicMaterial();
  const stubShadowTex = new THREE.Texture();
  const stubMats = {
    brass: stdMat,
    glass: stdMat,
    paper: stdMat,
    paintedSteelCruiser: stdMat,
    radioCyanGlow: basicMat,
    lampGlow: basicMat,
    chrome: stdMat,
    steel: stdMat,
    rubberTire: stdMat,
    wood: stdMat,
    darkLeather: stdMat,
  } as unknown as Parameters<typeof buildCharacterRig3D>[2];

  // 1. ALL 9 canonical characters use genuine 17-bone GPU SkinnedMesh continuous bodies (Sculptural Character Noir Phase 1)
  const allCast: Array<Parameters<typeof buildCharacterRig3D>[0]> = [
    'investigator',
    'voss',
    'maren',
    'emil',
    'hannah',
    'daniel',
    'lukas',
    'jonas',
    'operator',
  ];
  for (const id of allCast) {
    for (const quality of ['performance', 'balanced', 'cinematic'] as const) {
      const rig = buildCharacterRig3D(id, 1986, stubMats, stubShadowTex, { quality });
      assert.equal(rig.rigMode, 'skinned_skeleton', `${id} (${quality}) must use skinned_skeleton`);
      assert.ok(rig.skinnedHandle, `${id} (${quality}) must expose skinnedHandle`);
      assert.equal(rig.skinnedHandle!.skeleton.bones.length, 17, 'Expected 17 canonical anatomical bones');
      assert.equal(
        rig.skinnedHandle!.skinnedMeshes.length,
        11,
        'Expected 11 continuous SkinnedMeshes on human_v4 (6 base + 4 coat panels + rear vent underlay)'
      );
      assert.ok(rig.skinnedHandle!.vertexCount > 600, `${id} (${quality}) should have high-fidelity vertex count`);

      // Verify EVERY vertex skinWeight sums to 1.0 ± 1e-3 and zero NaNs in positions/normals/weights
      for (const sm of rig.skinnedHandle!.skinnedMeshes) {
        const pos = sm.geometry.attributes.position as THREE.BufferAttribute;
        const w = sm.geometry.attributes.skinWeight as THREE.BufferAttribute;
        const idx = sm.geometry.attributes.skinIndex as THREE.BufferAttribute;
        assert.ok(pos && w && idx, `${sm.name} missing skinning attributes`);
        for (let i = 0; i < pos.count; i += 1) {
          assert.ok(
            Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
            `${sm.name} vertex ${i} position NaN`
          );
          const sum = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
          assert.ok(
            Math.abs(sum - 1) < 0.001,
            `${sm.name} vertex ${i} skinWeight sum ${sum} !== 1`
          );
          assert.ok(
            idx.getX(i) < 17 && idx.getY(i) < 17 && idx.getZ(i) < 17 && idx.getW(i) < 17,
            `${sm.name} vertex ${i} skinIndex out of bounds`
          );
        }
      }

      // Verify articulated 5-digit hands (4 individual fingers + opposed thumb per side)
      assert.ok(rig.leftElbow.getObjectByName('left_articulated_hand'), `${id} missing left 5-digit articulated hand`);
      assert.ok(rig.rightElbow.getObjectByName('right_articulated_hand'), `${id} missing right 5-digit articulated hand`);
      assert.ok(rig.leftElbow.getObjectByName('left_finger_index'), `${id} missing left index finger`);
      assert.ok(rig.rightElbow.getObjectByName('right_finger_pinky'), `${id} missing right pinky finger`);
      assert.ok(rig.rightElbow.getObjectByName('right_thumb_pivot'), `${id} missing right opposed thumb`);

      rig.skinnedHandle!.dispose();
      rig.geometriesToDispose.forEach((g) => g.dispose());
      rig.materialsToDispose.forEach((m) => m.dispose());
    }
  }

  // 2. Explicit forceProcedural flag remains available solely for before/after QA comparison
  const marenProc = buildCharacterRig3D('maren', 1986, stubMats, stubShadowTex, {
    quality: 'balanced',
    forceProcedural: true,
  });
  assert.equal(marenProc.rigMode, 'segmented_procedural', 'forceProcedural must select legacy fallback for QA comparison');
  assert.equal(marenProc.skinnedHandle, undefined);
  marenProc.geometriesToDispose.forEach((g) => g.dispose());
  marenProc.materialsToDispose.forEach((m) => m.dispose());

  // 3. Live animation sync drives actual 17-bone Skeleton transforms during walk, crouch & flashlight aim
  const invRig = buildCharacterRig3D('investigator', 1986, stubMats, stubShadowTex, { quality: 'cinematic' });
  const initialKneeRot = invRig.skinnedHandle!.bones.left_knee.rotation.x;
  const targets = computeInvestigatorTargets({
    pose: 'walk',
    stridePhase: 1.4,
    breathPhase: 0.6,
    flashlightOn: true,
    archetype: 'investigator',
    expression: 'determination',
    timeSec: 1.0,
  });
  for (let i = 0; i < 18; i += 1) {
    applyMotionTargetsToRig(invRig, targets, 1 / 60, 'right', {
      showFlashlight: true,
      flashlightOn: true,
      showRadio: false,
    });
  }
  assert.notEqual(
    invRig.skinnedHandle!.bones.left_knee.rotation.x,
    initialKneeRot,
    'Live walk animation must drive left_knee SkinnedMesh bone rotation'
  );
  assert.ok(
    Math.abs(invRig.skinnedHandle!.bones.right_shoulder.rotation.x) > 0.05 ||
      Math.abs(invRig.skinnedHandle!.bones.right_elbow.rotation.x) > 0.05,
    'Flashlight aim must drive right arm SkinnedMesh bones'
  );
  invRig.skinnedHandle!.dispose();
  invRig.geometriesToDispose.forEach((g) => g.dispose());
  invRig.materialsToDispose.forEach((m) => m.dispose());

  stdMat.dispose();
  basicMat.dispose();
  stubShadowTex.dispose();
});

// Suite 76: Character Studio & Media Studio Upgrade — Auto-Framing, 9 Presets, Presentation Modes & Turnaround Sheet
test('Character Studio Upgrade — Box3 auto-framing, 9 camera presets, 4 lighting presets, collapsible inspector & turnaround sheet', () => {
  const studio = studioMod;
  // 1. Exact 9 canonical camera presets with directional angles & margins
  const expectedPresets = [
    'full_body',
    'three_quarter',
    'portrait',
    'close_up',
    'low_angle',
    'rear_detail',
    'turnaround_front',
    'turnaround_side',
    'turnaround_rear',
  ];
  const presetIds = new Set(studio.CHARACTER_CAMERA_PRESETS.map((p) => p.id));
  for (const id of expectedPresets) {
    assert.ok(presetIds.has(id as any), `Missing camera preset: ${id}`);
  }
  const frontPreset = studio.CHARACTER_CAMERA_PRESETS.find((p) => p.id === 'turnaround_front')!;
  const sidePreset = studio.CHARACTER_CAMERA_PRESETS.find((p) => p.id === 'turnaround_side')!;
  const rearPreset = studio.CHARACTER_CAMERA_PRESETS.find((p) => p.id === 'turnaround_rear')!;
  assert.ok(Math.abs(frontPreset.azimuthRad) < 0.01, 'Front turnaround preset must face 0 rad');
  assert.ok(Math.abs(sidePreset.azimuthRad - Math.PI * 0.5) < 0.01, 'Side turnaround preset must face +90 deg');
  assert.ok(Math.abs(rearPreset.azimuthRad - Math.PI) < 0.01, 'Rear turnaround preset must face 180 deg');

  // 2. Box3 auto-framing math guarantees zero cropping across heights & aspect ratios
  const boundsList = [
    { label: 'voss_tall', minX: -0.35, minY: 0, minZ: -0.25, maxX: 0.35, maxY: 1.84, maxZ: 0.25 },
    { label: 'investigator', minX: -0.34, minY: 0, minZ: -0.24, maxX: 0.34, maxY: 1.72, maxZ: 0.24 },
    { label: 'crouched', minX: -0.36, minY: 0, minZ: -0.32, maxX: 0.36, maxY: 1.2, maxZ: 0.32 },
  ];
  const aspects = [16 / 9, 4 / 5, 1, 9 / 16];
  for (const b of boundsList) {
    const height = b.maxY - b.minY;
    for (const aspect of aspects) {
      const framed = studio.computeAutoFramedCamera(b, 'full_body', aspect);
      const dx = framed.position[0] - framed.target[0];
      const dy = framed.position[1] - framed.target[1];
      const dz = framed.position[2] - framed.target[2];
      const dist = Math.hypot(dx, dy, dz);
      const tanHalfV = Math.tan(((framed.fov * Math.PI) / 180) * 0.5);
      const minRequiredDist = (height * 0.5) / tanHalfV;
      assert.ok(
        dist >= minRequiredDist,
        `Auto-frame too close for ${b.label} @ aspect ${aspect.toFixed(2)}: ${dist.toFixed(2)} < ${minRequiredDist.toFixed(2)}`
      );
      assert.ok(
        framed.position.every((n) => Number.isFinite(n)) && framed.target.every((n) => Number.isFinite(n)),
        `Non-finite auto-frame output for ${b.label}`
      );
    }
  }

  // Side/rear angles position camera strictly along expected world axes
  const invBounds = boundsList[1];
  const sideCam = studio.computeAutoFramedCamera(invBounds, 'turnaround_side', 16 / 9);
  const rearCam = studio.computeAutoFramedCamera(invBounds, 'turnaround_rear', 16 / 9);
  assert.ok(sideCam.position[0] > 1.5 && Math.abs(sideCam.position[2]) < 0.05, 'Side camera must sit on +X axis');
  assert.ok(rearCam.position[2] < -1.5 && Math.abs(rearCam.position[0]) < 0.05, 'Rear camera must sit on -Z axis');

  // 3. Verify 4 requested named lighting presets & extended render settings defaults
  const lightIds = new Set(studio.STUDIO_LIGHTING_PRESETS.map((l) => l.id));
  for (const id of ['neutral_studio', 'cinematic_noir', 'hero_lighting', 'in_world']) {
    assert.ok(lightIds.has(id as any), `Missing core studio lighting preset: ${id}`);
  }
  const rs = studio.DEFAULT_STUDIO_RENDER_SETTINGS;
  for (const key of [
    'presentationMode',
    'showPedestal',
    'wireframeOverlay',
    'seamlessStudioBg',
    'contactShadowStrength',
    'keyLightScale',
    'fillLightScale',
    'rimLightScale',
    'roughnessScale',
  ] as const) {
    assert.ok(key in rs, `DEFAULT_STUDIO_RENDER_SETTINGS missing ${key}`);
  }

  // 4. Source wiring checks for non-wrapping tabs, collapsible inspector, presentation modes & turnaround exporter
  const root = process.cwd();
  const modal = fs.readFileSync(path.join(root, 'src/components/modals/DeveloperMediaStudioModal.tsx'), 'utf8');
  const panels = fs.readFileSync(path.join(root, 'src/components/studio/PromotionalStudioPanels.tsx'), 'utf8');
  const charVp = fs.readFileSync(path.join(root, 'src/components/studio/CharacterStudioViewport.tsx'), 'utf8');
  const exportUtil = fs.readFileSync(path.join(root, 'src/utils/studioExport.ts'), 'utf8');

  assert.ok(
    modal.includes('flex-nowrap') && modal.includes('overflow-x-auto') && modal.includes('shrink-0 whitespace-nowrap'),
    'Media Studio tab bar must prevent wrapping and clipping'
  );
  assert.ok(
    panels.includes('InspectorSection') && panels.includes('aria-expanded') && panels.includes('composeTurnaroundSheetPng'),
    'PromotionalStudioPanels must provide collapsible InspectorSection accordions and turnaround sheet export'
  );
  assert.ok(
    panels.includes('animationPlaying') && panels.includes('quality_compare') && panels.includes('lineup'),
    'PromotionalStudioPanels must wire animation playback, lineup, and quality comparison modes'
  );
  assert.ok(
    charVp.includes('captureTurnaroundViews') &&
      charVp.includes('autoFrameNow') &&
      charVp.includes('wireframeOverlay') &&
      charVp.includes('createCycloramaBackdrop'),
    'CharacterStudioViewport must implement turnaround capture, Box3 auto-framing, wireframe overlay, and cyclorama'
  );
  assert.ok(exportUtil.includes('export async function composeTurnaroundSheetPng'), 'studioExport must export composeTurnaroundSheetPng');
});

// Suite 77: Character Screenshot Bugfixes — Shoulder/Cuff Alignment, Hand Grips, NPC Prop Aim, Headgear, Hair & Facial Surface Clearance
test('Suite 77: Flagship shoulder alignment, articulated prop grip, NPC prop aim, headgear axis, hair clearance & facial Z clearance', () => {
  const stdMat = new THREE.MeshStandardMaterial();
  const basicMat = new THREE.MeshBasicMaterial();
  const stubShadowTex = new THREE.Texture();
  const stubMats = {
    brass: stdMat,
    glass: stdMat,
    paper: stdMat,
    paintedSteelCruiser: stdMat,
    radioCyanGlow: basicMat,
    lampGlow: basicMat,
    chrome: stdMat,
    steel: stdMat,
    rubberTire: stdMat,
    wood: stdMat,
    darkLeather: stdMat,
  } as unknown as Parameters<typeof buildCharacterRig3D>[2];

  // 1. Flagship shoulder/wrist X aligns with skeleton bones (±0.001) & cuffs hug wrists with zero floating offset
  for (const id of ['investigator', 'voss'] as const) {
    const rig = buildCharacterRig3D(id, 1953, stubMats, stubShadowTex, { quality: 'cinematic' });
    const boneLX = rig.skinnedHandle!.bones.left_shoulder.position.x;
    const boneRX = rig.skinnedHandle!.bones.right_shoulder.position.x;
    assert.ok(Math.abs(rig.leftShoulder.position.x - boneLX) < 0.001, `${id} leftShoulder X mismatch vs skeleton bone`);
    assert.ok(Math.abs(rig.rightShoulder.position.x - boneRX) < 0.001, `${id} rightShoulder X mismatch vs skeleton bone`);

    // 2. Articulated fingers & thumb close firmly around active props (negative palmar X curl) and relax when empty-handed
    assert.ok(rig.leftHandGrip && rig.rightHandGrip, `${id} must expose leftHandGrip & rightHandGrip`);
    const idleTargets = computeInvestigatorTargets({
      pose: 'idle',
      stridePhase: 0,
      breathPhase: 0,
      flashlightOn: true,
      archetype: id,
      expression: 'neutral',
      timeSec: 0,
    });
    for (let i = 0; i < 60; i += 1) {
      applyMotionTargetsToRig(rig, idleTargets, 1 / 60, 'right', {
        showFlashlight: true,
        flashlightOn: true,
        showRadio: false,
      });
    }
    for (const f of rig.rightHandGrip!.fingers) {
      assert.ok(f.basePivot.rotation.x < -0.9, `${id} gripped finger must curl forward (< -0.9 rad), got ${f.basePivot.rotation.x}`);
    }
    for (let i = 0; i < 60; i += 1) {
      applyMotionTargetsToRig(rig, idleTargets, 1 / 60, 'right', {
        showFlashlight: false,
        flashlightOn: false,
        showRadio: false,
      });
    }
    for (const f of rig.rightHandGrip!.fingers) {
      assert.ok(f.basePivot.rotation.x > -0.5, `${id} open finger must relax (> -0.5 rad), got ${f.basePivot.rotation.x}`);
    }

    // 3. Forehead hairline clears brows and mouth/brows sit proud of sculpted face surface
    rig.root.updateMatrixWorld(true);
    const hg = rig.headGroup;
    assert.ok(rig.mouthLine.position.z >= 0.08, `${id} mouthLine.z (${rig.mouthLine.position.z.toFixed(3)}) must clear sculpted lip surface (>= 0.08)`);
    assert.ok(rig.leftBrow.position.z >= 0.06, `${id} leftBrow.z (${rig.leftBrow.position.z.toFixed(3)}) must clear brow ridge (>= 0.06)`);
    assert.ok(rig.rightBrow.position.z >= 0.06, `${id} rightBrow.z (${rig.rightBrow.position.z.toFixed(3)}) must clear brow ridge (>= 0.06)`);
    let minHairFrontY = Infinity;
    rig.hairSwayGroup?.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry.attributes.position) {
        const p = o.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < p.count; i += 1) {
          const lv = hg.worldToLocal(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(o.matrixWorld));
          if (lv.z > 0.05 && Math.abs(lv.x) < 0.08 && lv.y < minHairFrontY) minHairFrontY = lv.y;
        }
      }
    });
    assert.ok(
      minHairFrontY > rig.leftBrow.position.y + 0.015,
      `${id} hair cap front (${minHairFrontY.toFixed(3)}) must clear brows (${rig.leftBrow.position.y.toFixed(3)})`
    );

    rig.skinnedHandle!.dispose();
    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
  }

  // 4. NPC holding a prop raises right shoulder/elbow naturally (prevents flashlight jutting horizontally from hanging hip)
  const npcFlash = computeNpcTargets({ emote: 'idle', breathPhase: 0, isTalking: false, holdingProp: true, flashlightOn: true });
  const npcProp = computeNpcTargets({ emote: 'idle', breathPhase: 0, isTalking: false, holdingProp: true, flashlightOn: false });
  assert.ok(npcFlash.rightShoulderX < -0.45 && npcFlash.rightElbowX < -0.65, 'NPC aiming flashlight must raise arm');
  assert.ok(npcProp.rightShoulderX < -0.25 && npcProp.rightElbowX < -0.65, 'NPC holding prop must flex elbow');

  // 5. Headphone band axis and full-rig HUD stats wiring checks
  const root = process.cwd();
  const rigSrc = fs.readFileSync(path.join(root, 'src/assets/3d/characters/characterRig.ts'), 'utf8');
  const hairSrc = fs.readFileSync(path.join(root, 'src/assets/3d/characters/stylizedCharacterGeometry.ts'), 'utf8');
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/studio/CharacterStudioViewport.tsx'), 'utf8');
  const panelsSrc = fs.readFileSync(path.join(root, 'src/components/studio/PromotionalStudioPanels.tsx'), 'utf8');

  assert.ok(!rigSrc.includes('band.rotation.y = Math.PI / 2'), 'Headphone band must not rotate 90deg across the forehead');
  assert.ok(rigSrc.includes('FLAGSHIP_SHOULDER_BASE_X'), 'characterRig must share FLAGSHIP_SHOULDER_BASE_X with skinnedCharacterBuilder');
  assert.ok(hairSrc.includes('Math.max(y, 0.042'), 'stylizedCharacterGeometry hair cap must lift front hairline above brows');
  assert.ok(vpSrc.includes('meshes: totalMeshes') && panelsSrc.includes('rigStats.meshes'), 'Character Studio HUD must report full-rig mesh count');

  stdMat.dispose();
  basicMat.dispose();
  stubShadowTex.dispose();
});

// Suite 78: Sculptural Character Noir Phase 1 — Full-Cast Hybrid Pipeline Registry & Era Alignment
test('Suite 78: Sculptural Character Noir Phase 1 — authoritative registry, zero fake GLB URLs, full-cast bone alignment & hair clearance', async () => {
  const pipeline = await import('../src/assets/3d/characters/characterPipeline');
  const summary = pipeline.getCharacterPipelineSummary();
  assert.equal(summary.totalCast, 9, 'Expected 9 canonical characters in registry');
  assert.equal(summary.skinnedCast, 9, 'All 9 canonical characters must run skinned pipeline in Phase 1');
  assert.equal(summary.externalGltfAssets, 0, 'Zero nonexistent external GLB URLs permitted');
  assert.equal(summary.canonicalBones, 17);
  assert.equal(summary.morphTargetsPerHead, 10);
  assert.equal(summary.renderer, 'webgl2');

  // Verify deferred tech ledger keeps WebGPU/TSL, Rapier, Meshopt, KTX2 honestly deferred
  const evalMap = new Map(pipeline.SCULPTURAL_TECH_EVALUATION.map((e) => [e.id, e]));
  assert.equal(evalMap.get('webgl2')?.status, 'active_production');
  assert.equal(evalMap.get('glb_gltf')?.status, 'adapter_ready_no_assets');
  assert.equal(evalMap.get('meshopt')?.status, 'deferred_evaluation');
  assert.equal(evalMap.get('ktx2')?.status, 'deferred_evaluation');
  assert.equal(evalMap.get('rapier')?.status, 'deferred_evaluation');
  assert.equal(evalMap.get('webgpu_tsl')?.status, 'deferred_evaluation');

  const stdMat = new THREE.MeshStandardMaterial();
  const basicMat = new THREE.MeshBasicMaterial();
  const stubShadowTex = new THREE.Texture();
  const stubMats = {
    brass: stdMat,
    glass: stdMat,
    paper: stdMat,
    paintedSteelCruiser: stdMat,
    radioCyanGlow: basicMat,
    lampGlow: basicMat,
    chrome: stdMat,
    steel: stdMat,
    rubberTire: stdMat,
    wood: stdMat,
    darkLeather: stdMat,
  } as unknown as Parameters<typeof buildCharacterRig3D>[2];

  // Every character x canonical era variant must maintain exact shoulder-bone alignment and brow clearance
  for (const entry of Object.values(pipeline.CHARACTER_ASSET_REGISTRY)) {
    assert.equal(entry.optionalGltfUrl, null, `${entry.id} must not register nonexistent GLB URL`);
    assert.equal(entry.backend, 'procedural_skinned');
    for (const year of entry.eraYears) {
      const rig = buildCharacterRig3D(entry.id, year, stubMats, stubShadowTex, { quality: 'balanced' });
      assert.equal(rig.rigMode, 'skinned_skeleton', `${entry.id} (${year}) must be skinned`);
      const boneLX = rig.skinnedHandle!.bones.left_shoulder.position.x;
      const boneRX = rig.skinnedHandle!.bones.right_shoulder.position.x;
      assert.ok(Math.abs(rig.leftShoulder.position.x - boneLX) < 0.001, `${entry.id} (${year}) left shoulder bone drift`);
      assert.ok(Math.abs(rig.rightShoulder.position.x - boneRX) < 0.001, `${entry.id} (${year}) right shoulder bone drift`);

      rig.root.updateMatrixWorld(true);
      const hg = rig.headGroup;
      let minHairY = Infinity;
      rig.hairSwayGroup?.traverse((o) => {
        if (o instanceof THREE.Mesh && o.geometry.attributes.position) {
          const p = o.geometry.attributes.position as THREE.BufferAttribute;
          for (let i = 0; i < p.count; i += 1) {
            const lv = hg.worldToLocal(
              new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(o.matrixWorld)
            );
            if (lv.z > 0.05 && Math.abs(lv.x) < 0.08 && lv.y < minHairY) minHairY = lv.y;
          }
        }
      });
      assert.ok(
        minHairY > rig.leftBrow.position.y + 0.01,
        `${entry.id} (${year}) hair front (${minHairY.toFixed(3)}) must clear brows (${rig.leftBrow.position.y.toFixed(3)})`
      );
      rig.skinnedHandle!.dispose();
      rig.geometriesToDispose.forEach((g) => g.dispose());
      rig.materialsToDispose.forEach((m) => m.dispose());
    }
  }

  stdMat.dispose();
  basicMat.dispose();
  stubShadowTex.dispose();
});

// Suite 79: v1.54.0 Sculptural Foundation — Unified Procedural + GLB Provider, Proportions & Flagship Anatomical Lofts
test('Suite 79: v1.54.0 Sculptural Foundation — adjustable proportions, flagship sculptural_v2 cross-sections & unified hybrid provider', async () => {
  const artBible = await import('../src/assets/3d/characters/characterArtBible');
  const adapter = await import('../src/assets/3d/animations/gltfClipAdapter');

  // 1. Adjustable proportions resolve cleanly with clamping and era aging (non-mutating)
  const voss86 = artBible.resolveCharacterProportions('voss', 1986);
  const voss53 = artBible.resolveCharacterProportions('voss', 1953);
  assert.equal(voss86.age, 'mature');
  assert.equal(voss53.age, 'adult');
  assert.notEqual(voss86.physique, voss53.physique, 'Voss 1953 vs 1986 physique should reflect aging');
  const clamped = artBible.resolveCharacterProportions('investigator', 1986, {
    limbLength: 9.0,
    postureForwardLean: 5.0,
    shoulderSlope: 0.1,
  });
  assert.equal(clamped.limbLength, 1.12);
  assert.equal(clamped.postureForwardLean, 0.14);
  assert.equal(clamped.shoulderSlope, 0.8);

  // 2. Unified provider constructs flagship sculptural_v2 rigs for Investigator & Voss, baseline_skinned for others
  const stdMat = new THREE.MeshStandardMaterial();
  const basicMat = new THREE.MeshBasicMaterial();
  const stubShadowTex = new THREE.Texture();
  const stubMats = {
    brass: stdMat,
    glass: stdMat,
    paper: stdMat,
    paintedSteelCruiser: stdMat,
    radioCyanGlow: basicMat,
    lampGlow: basicMat,
    chrome: stdMat,
    steel: stdMat,
    rubberTire: stdMat,
    wood: stdMat,
    darkLeather: stdMat,
  } as unknown as Parameters<typeof buildCharacterRig3D>[2];

  for (const id of ['investigator', 'voss'] as const) {
    const asset = adapter.createUnifiedCharacterAsset({
      archetype: id,
      year: 1986,
      mats: stubMats,
      contactShadowTex: stubShadowTex,
      quality: 'cinematic',
    });
    assert.equal(asset.source, 'procedural_skinned');
    assert.equal(asset.materialProfile.anatomyProfile, 'human_v4');
    assert.equal(asset.skeleton?.bones.length, 17);
    assert.equal(asset.morphTargetNames.length, 10);
    assert.ok(asset.sockets.rightHand && asset.sockets.leftHand && asset.sockets.head && asset.sockets.pelvis && asset.sockets.back);

    // Check anatomical flat-oval wrist cross-section (narrower X than Z) on arm mesh
    const arm = asset.rig.skinnedHandle!.skinnedMeshes.find((m) => m.name === 'skinned_left_arm')!;
    const pos = arm.geometry.attributes.position as THREE.BufferAttribute;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < pos.count; i += 1) {
      if (Math.abs(pos.getY(i) - 0.735) < 0.005) {
        const x = pos.getX(i), z = pos.getZ(i);
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    const wristSpanX = maxX - minX;
    const wristSpanZ = maxZ - minZ;
    assert.ok(wristSpanX < wristSpanZ, `${id} wrist should be oval (X=${wristSpanX.toFixed(4)} < Z=${wristSpanZ.toFixed(4)})`);

    // 3. Reliable procedural fallback when registry is empty or external GLB load fails
    const emptyUpgrade = await adapter.tryUpgradeCharacterAssetWithGltf(asset, { assetMap: {} });
    assert.equal(emptyUpgrade, false, 'Empty registry must keep procedural rig live');
    assert.equal(asset.source, 'procedural_skinned');

    asset.dispose();
  }

  const marenAsset = adapter.createUnifiedCharacterAsset({
    archetype: 'maren',
    year: 1986,
    mats: stubMats,
    contactShadowTex: stubShadowTex,
    quality: 'balanced',
    characterPrototype: 'v3_maren_prototype',
  });
  assert.equal(marenAsset.materialProfile.anatomyProfile, 'renaissance_v3');
  marenAsset.dispose();

  // 4. Both Gameplay and Media Studio consume the single unified provider (no competing loader)
  const root = process.cwd();
  const studioVp = fs.readFileSync(path.join(root, 'src/components/studio/CharacterStudioViewport.tsx'), 'utf8');
  const gameVp = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  assert.ok(
    studioVp.includes('createUnifiedCharacterAsset') && studioVp.includes('tryUpgradeCharacterAssetWithGltf'),
    'CharacterStudioViewport must use unified hybrid character provider'
  );
  assert.ok(
    gameVp.includes('createUnifiedCharacterAsset') && gameVp.includes('tryUpgradeCharacterAssetWithGltf'),
    'Temporal3DViewport must use unified hybrid character provider'
  );
  assert.ok(Object.keys(adapter.CHARACTER_GLTF_ASSET_MAP).length === 0, 'CHARACTER_GLTF_ASSET_MAP must stay empty without verified GLB files');

  stdMat.dispose();
  basicMat.dispose();
  stubShadowTex.dispose();
});

// Suite 80: v1.54.1 Faces of Blackwood — Procedural Facial Anatomy, Identity Profiles, 10 Morphs & Zero-Clip Hairline
test('Suite 80: v1.54.1 Faces of Blackwood — distinct faces, 10 morphs, hairline clearance, facial hair & restrained gaze/dialogue', async () => {
  const artBible = await import('../src/assets/3d/characters/characterArtBible');
  const faceGeo = await import('../src/assets/3d/characters/stylizedCharacterGeometry');
  const exprMod = await import('../src/assets/3d/animations/facialExpressions');

  const cast: CharacterArchetypeId[] = [
    'investigator', 'voss', 'maren', 'emil', 'hannah', 'daniel', 'lukas', 'jonas', 'operator',
  ];

  // 1. All 9 characters have distinct facial identities (no recolored universal head)
  const faceSigs = new Set<string>();
  for (const id of cast) {
    const f = artBible.resolveCharacterFace(id, 1986);
    faceSigs.add(`${f.faceWidth.toFixed(2)}|${f.jawWidth.toFixed(2)}|${f.noseBridgeCurve.toFixed(2)}|${f.eyeSpacing.toFixed(2)}|${f.hairlineRecession.toFixed(2)}|${f.facialHair}`);
    assert.ok(f.eyeSize >= 0.8 && f.eyeSize <= 1.06, `${id} eyeSize should avoid oversized cartoon proportions`);
  }
  assert.equal(faceSigs.size, 9, 'Every canonical character must carry a distinct facial identity signature');

  // Era facial aging differs for Voss (1953 vs 1986) and Maren (1953 vs 2019)
  const voss53 = artBible.resolveCharacterFace('voss', 1953);
  const voss86 = artBible.resolveCharacterFace('voss', 1986);
  assert.ok(voss86.ageWrinkleDepth > voss53.ageWrinkleDepth && voss86.hairlineRecession > voss53.hairlineRecession);
  const maren53 = artBible.resolveCharacterFace('maren', 1953);
  const maren19 = artBible.resolveCharacterFace('maren', 2019);
  assert.ok(maren19.ageWrinkleDepth > maren53.ageWrinkleDepth && maren19.cheekboneProminence > maren53.cheekboneProminence);

  // 2. Sculpted head produces 10 named morph targets on Balanced/Cinematic & zero NaNs across all cast
  assert.equal(faceGeo.CHARACTER_MORPH_TARGET_NAMES.length, 10);
  const stdMat = new THREE.MeshStandardMaterial();
  const basicMat = new THREE.MeshBasicMaterial();
  const stubShadowTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  stubShadowTex.needsUpdate = true;
  const stubMats = new Proxy({} as any, { get: () => stdMat });

  for (const id of cast) {
    const rig = buildCharacterRig3D(id, 1986, stubMats, stubShadowTex, { quality: 'balanced' });
    const headMesh = rig.headMorphMesh!;
    assert.ok(headMesh, `${id} missing headMorphMesh`);
    assert.equal(headMesh.morphTargetInfluences?.length, 10, `${id} expected 10 morph targets`);
    assert.ok(rig.leftLowerLid && rig.rightLowerLid, `${id} must expose upper & lower sculpted eyelids`);
    assert.ok(rig.mouthLine.getObjectByName('mouth_crease'), `${id} lips must carry recessed mouth crease`);

    // Verify hair shell outer vertices sit cleanly outside ACTUAL headMesh surface at the hairline
    const f = artBible.resolveCharacterFace(id, 1986);
    const [, legacyFhY, legacyFhZ] = faceGeo.computeHeadSurfacePoint(0, 0.55, 0.835, f);
    const isV4 = rig.skinnedHandle?.anatomyProfile === 'human_v4';
    const sampleY = isV4 ? computeHandcraftedHeadLandmarks(f).hairlineY + 0.034 : legacyFhY;
    let maxFrontHairZ = -Infinity;
    rig.hairSwayGroup.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.geometry.attributes.position) return;
      const hPos = obj.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < hPos.count; i += 1) {
        const hz = hPos.getZ(i) + rig.hairSwayGroup.position.z;
        const hx = Math.abs(hPos.getX(i));
        const hy = hPos.getY(i) + rig.hairSwayGroup.position.y;
        if (hx < 0.04 && Math.abs(hy - sampleY) < 0.014 && hz > maxFrontHairZ) {
          maxFrontHairZ = hz;
        }
      }
    });
    let fhZ = legacyFhZ;
    if (isV4) {
      const headPos = headMesh.geometry.attributes.position as THREE.BufferAttribute;
      let maxForeheadZ = -Infinity;
      for (let i = 0; i < headPos.count; i += 1) {
        const sx = Math.abs(headPos.getX(i));
        const sy = headPos.getY(i);
        const sz = headPos.getZ(i);
        if (sx < 0.04 && Math.abs(sy - sampleY) < 0.014 && sz > maxForeheadZ) {
          maxForeheadZ = sz;
        }
      }
      if (Number.isFinite(maxForeheadZ)) fhZ = maxForeheadZ;
    }
    if (id !== 'emil') {
      assert.ok(
        maxFrontHairZ > fhZ + 0.002,
        `${id} front hair shell (${maxFrontHairZ.toFixed(4)}) must clear forehead skin (${fhZ.toFixed(4)}) by >= 2mm`
      );
    }

    // Check finite vertices & normals on head geometry
    const hNorm = headMesh.geometry.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < hNorm.count; i += 1) {
      assert.ok(
        Number.isFinite(hNorm.getX(i)) && Number.isFinite(hNorm.getY(i)) && Number.isFinite(hNorm.getZ(i)),
        `${id} head normal NaN at ${i}`
      );
    }

    // Apply all 11 expressions and confirm morphs stay [0,1], gaze stays bounded, features stay attached
    for (const expr of exprMod.ALL_CHARACTER_EXPRESSIONS) {
      const ft = exprMod.computeFacialExpressionTargets({
        expression: expr,
        timeSec: 1.4,
        archetype: id,
        isTalking: expr === 'conversational',
        fatigueLevel: expr === 'fatigue' ? 0.8 : 0,
      });
      const targets = {
        ...computeNpcTargets({ emote: 'idle', breathPhase: 0.3, isTalking: expr === 'conversational', archetype: id, expression: expr, timeSec: 1.4 }),
        ...ft,
      };
      for (let s = 0; s < 12; s += 1) {
        applyMotionTargetsToRig(rig, targets, 1 / 60, 'right', { showFlashlight: false, showRadio: false });
      }
      for (const w of headMesh.morphTargetInfluences!) {
        assert.ok(Number.isFinite(w) && w >= 0 && w <= 1, `${id}/${expr} invalid morph weight ${w}`);
      }
      assert.ok(Math.abs(rig.leftEye.rotation.y) <= 0.29 && Math.abs(rig.leftEye.rotation.x) <= 0.17, `${id}/${expr} gaze out of bounds`);
      assert.ok(rig.mouthLine.position.z >= 0.08 && rig.leftBrow.position.z >= 0.06, `${id}/${expr} detached face feature`);
    }

    rig.skinnedHandle?.dispose();
    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
  }

  // 3. Dialogue context & fatigue resolution stay restrained
  assert.equal(exprMod.resolveCharacterExpression({ archetype: 'voss', isTalking: true }), 'conversational');
  assert.equal(exprMod.resolveCharacterExpression({ archetype: 'emil', fatigueLevel: 0.78 }), 'fatigue');
  assert.equal(exprMod.resolveCharacterExpression({ archetype: 'maren', dialogueTone: 'somber' }), 'grief');
  assert.equal(exprMod.resolveCharacterExpression({ archetype: 'voss', dialogueTone: 'suspicious' }), 'suspicion');

  stdMat.dispose();
  basicMat.dispose();
  stubShadowTex.dispose();
});

// ---------------------------------------------------------------------------
// Suite 81: v1.54.3 — Living Anatomy (Weights, IK, Gait Sync, Physics Eval, Input)
// ---------------------------------------------------------------------------
const s81Three = await import('three');
const s81RigMod = await import('../src/assets/3d/characters/characterRig');
const s81LocoMod = await import('../src/assets/3d/animations/locomotionBlender');
const s81IkMod = await import('../src/assets/3d/animations/characterIK');
const s81PhysMod = await import('../src/logic/physicsPrototypeEval');
const s81InputMod = await import('../src/logic/unifiedInputController');

test('v1.54.3 Living Anatomy — authoritative wrist rig, skin weights, gait sync, bounded IK, physics eval & input hardening', () => {
  const THREE = s81Three;
  const { buildCharacterRig3D } = s81RigMod;
  const {
    applyMotionTargetsToRig,
    computeInvestigatorTargets,
    createLocomotionMachineState,
    stepLocomotionStateMachine,
  } = s81LocoMod;
  const ikMod = s81IkMod;
  const { runRapierControllerEvaluation } = s81PhysMod;
  const { UnifiedInputController } = s81InputMod;

  const stdMat = new THREE.MeshStandardMaterial();
  const stubShadowTex = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
  stubShadowTex.needsUpdate = true;
  const stubMats = new Proxy({} as any, { get: () => stdMat });

  // 1. Skin weight normalization, zero NaNs, and authoritative wrist bone parity
  for (const id of ['investigator', 'voss'] as const) {
    const rig = buildCharacterRig3D(id, 1986, stubMats, stubShadowTex, { quality: 'balanced' });
    assert.ok(rig.leftWrist && rig.rightWrist, `${id} must expose leftWrist & rightWrist groups`);
    assert.ok(rig.skinnedHandle, `${id} must expose skinnedHandle`);

    let skinnedMeshCount = 0;
    for (const sm of rig.skinnedHandle.skinnedMeshes) {
      skinnedMeshCount += 1;
      const pos = sm.geometry.attributes.position as THREE.BufferAttribute;
      const norm = sm.geometry.attributes.normal as THREE.BufferAttribute;
      const sw = sm.geometry.attributes.skinWeight as THREE.BufferAttribute;
      assert.ok(sw, `${id} skinned mesh ${sm.name} missing skinWeight attribute`);
      for (let i = 0; i < pos.count; i += 1) {
        assert.ok(
          Number.isFinite(pos.getX(i)) && Number.isFinite(pos.getY(i)) && Number.isFinite(pos.getZ(i)),
          `${id}/${sm.name} NaN position at ${i}`
        );
        if (norm) {
          assert.ok(
            Number.isFinite(norm.getX(i)) && Number.isFinite(norm.getY(i)) && Number.isFinite(norm.getZ(i)),
            `${id}/${sm.name} NaN normal at ${i}`
          );
        }
        const sum = sw.getX(i) + sw.getY(i) + sw.getZ(i) + sw.getW(i);
        assert.ok(
          Number.isFinite(sum) && Math.abs(sum - 1) < 1e-3,
          `${id}/${sm.name} skin weight sum ${sum} != 1 at ${i}`
        );
      }
    }
    assert.ok(skinnedMeshCount >= 1, `${id} must contain at least one SkinnedMesh`);

    // Authoritative wrist rotation parity across equipment poses
    const poses: Array<{
      pose: 'camera' | 'radio' | 'notebook' | 'present_evidence' | 'crouch' | 'pickup' | 'operate';
      opts: Record<string, boolean>;
    }> = [
      { pose: 'camera', opts: { showCamera: true } },
      { pose: 'radio', opts: { showRadio: true } },
      { pose: 'notebook', opts: { showNotebook: true } },
      { pose: 'present_evidence', opts: { showEvidenceProp: true } },
      { pose: 'crouch', opts: { showFlashlight: true, flashlightOn: true } },
      { pose: 'pickup', opts: { showFlashlight: false } },
      { pose: 'operate', opts: { showTool: true } },
    ];
    for (const { pose, opts } of poses) {
      const targets = computeInvestigatorTargets({
        pose,
        stridePhase: 0.4,
        breathPhase: 0.6,
        flashlightOn: Boolean(opts.flashlightOn),
        interactionTargetLocal: pose === 'pickup' || pose === 'operate' ? [0.2, -0.1, 0.35] : null,
      });
      for (let s = 0; s < 14; s += 1) {
        applyMotionTargetsToRig(rig, targets, 1 / 60, 'right', opts as any);
      }
      const lBone = rig.skinnedHandle.bones.left_wrist;
      const rBone = rig.skinnedHandle.bones.right_wrist;
      assert.ok(lBone && rBone, `${id} missing left_wrist/right_wrist bones`);
      assert.ok(
        Math.abs(lBone.rotation.x - rig.leftWrist.rotation.x) < 1e-4 &&
          Math.abs(lBone.rotation.z - rig.leftWrist.rotation.z) < 1e-4,
        `${id}/${pose} left wrist bone desynced from rig`
      );
      assert.ok(
        Math.abs(rBone.rotation.x - rig.rightWrist.rotation.x) < 1e-4 &&
          Math.abs(rBone.rotation.z - rig.rightWrist.rotation.z) < 1e-4,
        `${id}/${pose} right wrist bone desynced from rig`
      );
    }

    rig.skinnedHandle.dispose();
    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
  }

  // 2. Gait speed synchronization & anti-skating amplitude taper
  const walkRate = ikMod.computeGaitSyncRate(1.85, false);
  const briskRate = ikMod.computeGaitSyncRate(2.85, true);
  assert.ok(Math.abs(walkRate - (1.85 * Math.PI) / ikMod.WALK_STEP_LENGTH_M) < 1e-6);
  assert.ok(Math.abs(briskRate - (2.85 * Math.PI) / ikMod.BRISK_STEP_LENGTH_M) < 1e-6);
  assert.equal(ikMod.computeGaitSyncRate(NaN, false), 0);
  assert.equal(ikMod.computeGaitSyncRate(-2, false), 0);

  const slowWalk = computeInvestigatorTargets({
    pose: 'walk',
    stridePhase: Math.PI / 2,
    breathPhase: 0,
    flashlightOn: true,
    actualSpeedMps: 0.35,
  });
  const fullWalk = computeInvestigatorTargets({
    pose: 'walk',
    stridePhase: Math.PI / 2,
    breathPhase: 0,
    flashlightOn: true,
    actualSpeedMps: 1.85,
  });
  assert.ok(
    Math.abs(slowWalk.leftHipX - slowWalk.rightHipX) < Math.abs(fullWalk.leftHipX - fullWalk.rightHipX),
    'low-speed walk must taper stride amplitude to prevent skating'
  );

  // Smooth walk <-> brisk blend and distinct turn / converse postures
  let loco = createLocomotionMachineState();
  for (let i = 0; i < 30; i += 1) {
    loco = stepLocomotionStateMachine(
      loco,
      { pose: 'brisk', actualSpeedMps: 2.8, stridePhase: i * 0.2, isConversing: false, isOperating: false, movementActive: true, reducedMotion: false },
      1 / 60
    );
  }
  assert.ok(loco.speedBlend > 0.5 && loco.lastSpeedMps > 2.0, 'locomotion state machine must ramp speedBlend into brisk');
  const turnTargets = computeInvestigatorTargets({
    pose: 'turn',
    stridePhase: 0.6,
    breathPhase: 0.2,
    flashlightOn: true,
  });
  const converseState = createLocomotionMachineState();
  converseState.currentState = 'converse';
  const converseTargets = computeInvestigatorTargets({
    pose: 'idle',
    stridePhase: 0,
    breathPhase: 0.4,
    flashlightOn: false,
    locomotionState: converseState,
  });
  assert.ok(Number.isFinite(turnTargets.torsoYaw) && Number.isFinite(converseTargets.leftElbowX));
  assert.notEqual(turnTargets.torsoYaw, converseTargets.torsoYaw);

  // 3. Bounded analytical IK solvers
  const legFar = ikMod.solveTwoBoneLegIK(2.5, 1.5);
  assert.equal(legFar.clamped, true);
  assert.ok(Number.isFinite(legFar.hipX) && Number.isFinite(legFar.kneeX) && legFar.kneeX >= 0.03 && legFar.kneeX <= 1.82);

  const terrainBend = ikMod.solveTerrainFootPlantIK({
    worldX: 0,
    worldZ: -2.45,
    groundY: 0.024,
    facing: 'right',
    roomId: 'bend',
    leftHipX: 0,
    leftKneeX: 0.05,
    leftAnkleX: 0,
    rightHipX: 0,
    rightKneeX: 0.05,
    rightAnkleX: 0,
    basePelvisY: 0.78,
    weight: 1,
  });
  assert.ok(
    Number.isFinite(terrainBend.pelvisYOffset) &&
      (Math.abs(terrainBend.leftSlopeRad) > 1e-4 || Math.abs(terrainBend.rightSlopeRad) > 1e-4 || Math.abs(terrainBend.pelvisYOffset) > 1e-4),
    'terrain foot IK should respond to River Road bank slope'
  );

  const aimExtreme = ikMod.solveArmAimIK({ aimPitchRad: 9, aimYawRad: -9 });
  assert.ok(Number.isFinite(aimExtreme.shoulderX) && aimExtreme.shoulderX >= -1.72 && aimExtreme.shoulderX <= 0.58);
  assert.ok(Number.isFinite(aimExtreme.shoulderZ) && aimExtreme.shoulderZ >= -0.48 && aimExtreme.shoulderZ <= 0.38);
  assert.ok(Number.isFinite(aimExtreme.elbowX) && aimExtreme.elbowX >= -1.6 && aimExtreme.elbowX <= -0.08);
  assert.ok(Number.isFinite(aimExtreme.wristX) && aimExtreme.wristX >= -0.32 && aimExtreme.wristX <= 0.34);

  const gripClamped = ikMod.solveEquipmentGripIK({
    equipment: 'pickup',
    interactionTargetLocal: [5, 5, 5],
  });
  assert.ok(
    Number.isFinite(gripClamped.rightShoulderX) &&
      gripClamped.rightShoulderX >= -1.68 &&
      gripClamped.rightShoulderX <= -0.22 &&
      gripClamped.rightElbowX >= -1.48 &&
      gripClamped.rightElbowX <= -0.12,
    'unreachable interaction target must clamp cleanly within safe arm bounds'
  );

  // 4. Isolated Rapier controller evaluation harness
  const evalReport = runRapierControllerEvaluation(120);
  assert.equal(evalReport.recommendation, 'KEEP_EXISTING');
  assert.equal(evalReport.analytic.boundaryViolations, 0);
  assert.equal(evalReport.analytic.tunnelingEvents, 0);
  assert.equal(evalReport.analytic.estimatedBundleDeltaKb, 0);

  // 5. UnifiedInputController acceptance hardening
  const input = new UnifiedInputController();
  input.setTouchAnalog(NaN, Infinity, NaN);
  let snap = input.resolveFrame();
  assert.equal(snap.input.moveX, 0);
  assert.equal(snap.input.moveY, 0);
  assert.equal(snap.hasManualInput, false);

  input.setKeyboardDir('left', true);
  input.setKeyboardDir('right', true);
  snap = input.resolveFrame();
  assert.equal(snap.input.moveX, 0, 'opposing keyboard directions must cancel');
  input.clearKeyboard();

  input.setKeyboardDir('right', true);
  input.setKeyboardDir('up', true);
  snap = input.resolveFrame();
  assert.ok(
    Math.abs(Math.hypot(snap.input.moveX ?? 0, snap.input.moveY ?? 0) - 1) < 1e-3,
    'diagonal vector must normalize to 1'
  );

  input.setWaypoints([{ x: 80, depth: 0.5 }]);
  input.setTouchAnalog(0.8, 0.2, 0.8);
  assert.equal(input.getSnapshot().waypoints.length, 0, 'touch analog input must cancel active waypoints');

  input.resetAll();
  snap = input.resolveFrame();
  assert.equal(snap.input.moveX, 0);
  assert.equal(snap.input.moveY, 0);
  assert.equal(snap.input.brisk, false);
  assert.equal(snap.hasManualInput, false);

  stdMat.dispose();
  stubShadowTex.dispose();
});

test('Suite 82: v1.55.0 — Flagship Character Mastering (investigator & voss only)', () => {
  const stdMat = new THREE.MeshStandardMaterial({ color: 0x808080 });
  const stubMats = {
    coat: stdMat,
    brass: stdMat,
    leather: stdMat,
    paper: stdMat,
    glass: stdMat,
    paintedSteelDark: stdMat,
    paintedSteelCruiser: stdMat,
    rustedMetal: stdMat,
    analogueElectronics: stdMat,
    radioCyanGlow: stdMat,
    eraAccent: stdMat,
    temporalCorruption: stdMat,
  } as unknown as NoirMaterialLibrary;
  const stubShadowTex = new THREE.Texture();

  const countEffectiveVisible = (root: THREE.Object3D, exclude: THREE.Object3D) => {
    let meshes = 0;
    let skinned = 0;
    const isVis = (o: THREE.Object3D): boolean => {
      let cur: THREE.Object3D | null = o;
      while (cur) {
        if (!cur.visible) return false;
        if (cur === root) break;
        cur = cur.parent;
      }
      return true;
    };
    root.traverse((o) => {
      if (o === exclude || !isVis(o)) return;
      if ((o as THREE.Mesh).isMesh) {
        meshes += 1;
        if ((o as THREE.SkinnedMesh).isSkinnedMesh) skinned += 1;
      }
    });
    return { meshes, skinned };
  };

  for (const id of ['investigator', 'voss'] as const) {
    const spec = resolveCharacterArtSpec(id, 1986);
    const charMats = createCharacterPbrMaterials(spec, { quality: 'cinematic' });

    // 1. Matte calibrated PBR skin, wool, hair & leather (zero plastic coat clearcoat)
    assert.ok(charMats.coatMat.clearcoat <= 0.05, `${id} wool coat must have no vinyl clearcoat`);
    assert.ok(charMats.coatMat.roughness >= 0.84, `${id} wool coat must be matte`);
    assert.equal(charMats.coatMat.metalness, 0, `${id} wool coat metalness must be 0`);
    assert.ok(charMats.skinMat.roughness >= 0.72, `${id} skin must be matte-calibrated`);
    assert.equal(charMats.skinMat.metalness, 0, `${id} skin metalness must be 0`);
    assert.ok(charMats.irisMat.clearcoat >= 0.9, `${id} iris corneal clearcoat preserved`);
    assert.equal(charMats.coatMat.name, 'coat_wool', `${id} materials must carry semantic names`);
    assert.equal(charMats.skinMat.name, 'skin', `${id} skin must carry semantic name`);

    // 2. Build balanced & cinematic flagship rigs and verify silhouette, draw calls & invariants
    for (const quality of ['balanced', 'cinematic'] as const) {
      const rig = buildCharacterRig3D(id, 1986, stubMats, stubShadowTex, { quality });
      assert.equal(rig.skinnedHandle?.skeleton.bones.length, 17, `${id}/${quality} preserves 17 bones`);
      assert.equal(rig.skinnedHandle?.anatomyProfile, 'human_v4');
      assert.equal(
        rig.headMorphMesh?.geometry.morphAttributes.position?.length,
        10,
        `${id}/${quality} preserves 10 facial morph targets`
      );

      const eff = countEffectiveVisible(rig.root, rig.contactShadow);
      assert.ok(
        eff.meshes <= 115,
        `${id}/${quality} effective visible meshes (${eff.meshes}) must stay lean`
      );
      assert.equal(eff.skinned, 11, `${id}/${quality} keeps 11 continuous skinned meshes on human_v4`);

      // Front coat panel width remains trim and tailored
      const panelMesh = rig.skinnedHandle?.skinnedMeshes.find(
        (m) => m.name === 'coat_panel_front_left'
      );
      assert.ok(panelMesh, `${id} missing coat_panel_front_left`);
      panelMesh.geometry.computeBoundingBox();
      const panelBox = panelMesh.geometry.boundingBox!;
      const panelSpan = panelBox.max.x - panelBox.min.x;
      assert.ok(panelSpan < 0.28, `${id}/${quality} front coat panel span (${panelSpan.toFixed(3)}m) must stay tailored`);

      // Verify facial landmarks stay seated in front of head surface
      assert.ok(rig.mouthLine.position.z >= 0.08, `${id} mouthLine.z (${rig.mouthLine.position.z}) must sit forward`);
      assert.ok(rig.leftBrow.position.z >= 0.06 && rig.rightBrow.position.z >= 0.06, `${id} brows must sit forward`);

      const disposeRig = (r: ReturnType<typeof buildCharacterRig3D>) => {
        r.geometriesToDispose.forEach((g) => g.dispose());
        r.materialsToDispose.forEach((m) => m.dispose());
        r.skinnedHandle?.dispose();
      };
      disposeRig(rig);
    }
    charMats.materialsToDispose.forEach((m) => m.dispose());
  }

  // 3. All 7 remaining characters migrated to human_v4 by default, preserving v2 fallback
  const migratedCast = ['maren', 'emil', 'hannah', 'daniel', 'lukas', 'jonas', 'operator'] as const;
  for (const id of migratedCast) {
    const rig = buildCharacterRig3D(id, 1986, stubMats, stubShadowTex, { quality: 'balanced' });
    assert.equal(rig.skinnedHandle?.anatomyProfile, 'human_v4', `Migrated character ${id} must default to human_v4`);
    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
    rig.skinnedHandle?.dispose();
  }

  stdMat.dispose();
  stubShadowTex.dispose();
});

test('83. v1.56.0 — Faces, Forms & Fabrics (Full Cast Migration, Era Silhouettes & Media Studio Access)', () => {

  const ALL_CAST = [
    'investigator',
    'voss',
    'maren',
    'emil',
    'hannah',
    'daniel',
    'lukas',
    'jonas',
    'operator',
  ] as const;

  const stdMat = new THREE.MeshStandardMaterial({ color: 0x444444 });
  const stubMats = new Proxy(
    {},
    { get: () => stdMat }
  ) as unknown as import('../src/assets/3d/materials/noirMaterials').NoirMaterialLibrary;
  const stubShadowTex = new THREE.Texture();

  // 1. Distinct parametric facial profiles & garment patterns across cast
  const faceSignatures = new Set<string>();
  const garmentPatterns = new Set<string>();
  const fabricTypes = new Set<string>();

  for (const id of ALL_CAST) {
    const spec = resolveCharacterArtSpec(id, 1986);
    const f = spec.face;
    faceSignatures.add(
      [
        f.craniumHeight?.toFixed(2),
        f.craniumWidth?.toFixed(2),
        f.jawWidth.toFixed(2),
        f.noseProjection?.toFixed(2),
        f.browArch?.toFixed(2),
        f.eyeLidShape,
        f.hairTexture,
      ].join('|')
    );
    if (spec.garmentPattern) garmentPatterns.add(spec.garmentPattern);
    if (spec.fabricType) fabricTypes.add(spec.fabricType);

    const rig = buildCharacterRig3D(id, 1986, stubMats, stubShadowTex, { quality: 'balanced' });
    assert.equal(rig.skinnedHandle?.anatomyProfile, 'human_v4', `${id} must default to human_v4`);
    assert.ok(rig.torso.getObjectByName('wardrobe_outer_coat'), `${id} must expose wardrobe_outer_coat for layer isolation`);

    // Count effective draw calls (visible meshes) & verify grounded sole
    let meshCount = 0;
    rig.root.updateMatrixWorld(true);
    const box = new THREE.Box3();
    rig.root.traverse((obj) => {
      if (obj === rig.contactShadow) return;
      if (obj instanceof THREE.Mesh && obj.visible) {
        // Skip hidden inactive props for draw-call count and bounding box
        let p: THREE.Object3D | null = obj;
        let vis = true;
        while (p) {
          if (!p.visible) {
            vis = false;
            break;
          }
          p = p.parent;
        }
        if (vis) {
          meshCount += 1;
          box.expandByObject(obj);
        }
      }
    });
    assert.ok(meshCount <= 80, `${id} balanced mesh count (${meshCount}) exceeded <= 80 budget`);
    assert.ok(Math.abs(box.min.y) <= 0.03, `${id} sole minY=${box.min.y.toFixed(4)} must remain grounded near 0`);

    rig.geometriesToDispose.forEach((g) => g.dispose());
    rig.materialsToDispose.forEach((m) => m.dispose());
    rig.skinnedHandle?.dispose();
  }

  assert.equal(faceSignatures.size, ALL_CAST.length, 'Every character must have a unique parametric facial signature');
  assert.ok(garmentPatterns.size >= 6, `Expected >= 6 distinct garment patterns across cast, got ${garmentPatterns.size}`);
  assert.ok(fabricTypes.size >= 4, `Expected >= 4 distinct fabric types across cast, got ${fabricTypes.size}`);

  // 2. Era-authentic garment & headwear silhouette differentiation
  const inv1920 = resolveCharacterArtSpec('investigator', 1920);
  const inv1953 = resolveCharacterArtSpec('investigator', 1953);
  const inv2019 = resolveCharacterArtSpec('investigator', 2019);
  assert.notEqual(inv1920.garmentPattern, inv2019.garmentPattern, 'Investigator 1920 & 2019 must differ in garment cut');
  assert.notEqual(inv1953.fabricType, inv2019.fabricType, 'Investigator 1953 & 2019 must differ in fabric response');

  const voss1953 = resolveCharacterArtSpec('voss', 1953);
  const voss1986 = resolveCharacterArtSpec('voss', 1986);
  assert.equal(voss1953.headwear, 'fedora');
  assert.equal(voss1986.headwear, 'police_cap');

  // 3. Media Studio accessible in App.tsx (un-gated), LandingAndMeta.tsx, and Cast 4 lineup present
  const root = process.cwd();
  const appSrc = fs.readFileSync(path.join(root, 'src/App.tsx'), 'utf8');
  const landingSrc = fs.readFileSync(path.join(root, 'src/components/screens/LandingAndMeta.tsx'), 'utf8');
  const panelsSrc = fs.readFileSync(path.join(root, 'src/components/studio/PromotionalStudioPanels.tsx'), 'utf8');
  assert.ok(appSrc.includes('{mediaStudioOpen && (') && !appSrc.includes('{import.meta.env.DEV && mediaStudioOpen && ('), 'Media Studio modal must be reachable outside dev builds');
  assert.ok(appSrc.includes('isDevCreator={Boolean(import.meta.env.DEV)}'), 'Spoiler-safety isDevCreator flag must remain gated to DEV');
  assert.ok(landingSrc.includes('onOpenMediaStudio'), 'LandingScreen must expose Media Studio access');
  assert.ok(panelsSrc.includes("cast_lineup") && panelsSrc.includes('Hide Coat'), 'Inspection Lab must expose Cast 4 lineup and layer isolation toggles');

  stdMat.dispose();
  stubShadowTex.dispose();
});

test('84. Renaissance 2.0 — GLB 10-Point Validator, Maren v3 Prototype & Character Default Poses', async () => {
  const gltfAdapter = await import('../src/assets/3d/animations/gltfClipAdapter');
  const mediaEngine = await import('../src/logic/mediaStudioEngine');

  // 1. Asset-first registry stays strictly empty without real hosted GLB models
  assert.equal(
    Object.keys(gltfAdapter.CHARACTER_GLTF_ASSET_MAP).length,
    0,
    'CHARACTER_GLTF_ASSET_MAP must remain empty with no fabricated GLBs'
  );
  assert.equal(
    Object.keys(gltfAdapter.CHARACTER_GLTF_PROVENANCE_REGISTRY).length,
    0,
    'CHARACTER_GLTF_PROVENANCE_REGISTRY must remain empty without verified external assets'
  );

  // 2. 10-point GLB validator runs cleanly & rejects unverified missing provenance
  const stdMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
  const stubMats = new Proxy(
    {},
    { get: () => stdMat }
  ) as unknown as import('../src/assets/3d/materials/noirMaterials').NoirMaterialLibrary;
  const stubShadowTex = new THREE.Texture();

  const marenV3 = buildCharacterRig3D('maren', 1986, stubMats, stubShadowTex, {
    quality: 'balanced',
    characterPrototype: 'v3_maren_prototype',
  });
  const marenV2 = buildCharacterRig3D('maren', 1986, stubMats, stubShadowTex, {
    quality: 'balanced',
    characterPrototype: 'v2',
  });

  const report = gltfAdapter.validateGltfCharacterAsset({
    archetype: 'maren',
    scene: marenV3.root,
    animations: [],
    tier: 'balanced',
    provenance: null,
  });
  const expectedChecks = [
    'skeleton_compatibility',
    'bind_pose',
    'orientation_and_scale',
    'animation_compatibility',
    'facial_morph_targets',
    'material_compatibility',
    'equipment_sockets',
    'geometry_complexity',
    'texture_dimensions',
    'licensing_and_provenance',
  ];
  assert.equal(report.checks.length, 10, 'Validator must execute all 10 production checks');
  for (const cid of expectedChecks) {
    assert.ok(
      report.checks.some((c) => c.id === cid),
      `Missing validator check: ${cid}`
    );
  }
  assert.equal(
    report.approvedForProduction,
    false,
    'Asset without provenance & animation clips must NOT pass production approval'
  );
  const provCheck = report.checks.find((c) => c.id === 'licensing_and_provenance');
  assert.equal(provCheck?.status, 'fail', 'Missing provenance must explicitly fail check');

  // 3. Maren v3 prototype vs v2 structural differences
  assert.equal(marenV3.skinnedHandle?.anatomyProfile, 'renaissance_v3');
  assert.equal(marenV2.skinnedHandle?.anatomyProfile, 'sculptural_v2');

  // Maren v3 integrates nose directly into head topology (no floating primitive nose mesh)
  assert.equal(
    marenV3.headGroup.getObjectByName('sculpted_nose'),
    undefined,
    'Maren v3 must integrate nose bridge/tip/nostrils directly into head mesh'
  );
  assert.ok(marenV3.headMorphMesh, 'Maren v3 must expose headMorphMesh');
  assert.equal(
    marenV3.headMorphMesh.geometry.morphAttributes.position?.length,
    10,
    'Maren v3 indexed head must retain all 10 canonical morph targets'
  );
  const nAttr = marenV3.headMorphMesh.geometry.attributes.normal;
  assert.ok(nAttr && nAttr.count > 1000, 'Maren v3 indexed head must provide high-density smooth normals');
  for (let i = 0; i < nAttr.count; i++) {
    assert.ok(Number.isFinite(nAttr.getX(i)) && Number.isFinite(nAttr.getY(i)) && Number.isFinite(nAttr.getZ(i)));
  }

  // Separate wearable garment structures
  assert.ok(marenV3.torso.getObjectByName('maren_inner_blouse'), 'Maren v3 must expose separate inner knit blouse');
  assert.ok(marenV3.torso.getObjectByName('wardrobe_outer_coat'), 'Maren v3 must expose separate structured outer coat');
  assert.ok(marenV3.torso.getObjectByName('maren_folded_scarf'), 'Maren v3 must expose separate continuous folded cloth scarf');
  assert.ok(marenV3.headGroup.getObjectByName('cast_headwear_pince_nez'), 'Maren v3 must expose wire spectacles');

  // Conflicting single-shell torso/coat cone meshes must be hidden on Maren v3
  for (const sm of marenV3.skinnedHandle?.skinnedMeshes ?? []) {
    if (sm.name === 'skinned_torso_shoulders' || sm.name === 'skinned_coat_skirt') {
      assert.equal(sm.visible, false, `${sm.name} must be hidden behind Maren v3 separate coat & blouse`);
    }
  }

  // Hairpin MUST sit strictly in the rear chignon bun (z < -0.10), never protruding from forehead
  const hairMesh = marenV3.hairSwayGroup.children.find((c) => c.name === 'merged_static_hair') ?? marenV3.hairSwayGroup.children[0];
  assert.ok(hairMesh, 'Maren v3 hair group must contain merged sculptural hair locks');
  const pinBox = new THREE.Box3();
  let hasRearHairpin = false;
  marenV3.hairSwayGroup.traverse((o) => {
    if (o.name === 'maren_rear_hairpin') {
      hasRearHairpin = true;
      pinBox.setFromObject(o);
    }
  });
  if (hasRearHairpin) {
    assert.ok(pinBox.max.z < -0.09, `Maren rear hairpin must stay behind skull, got max.z=${pinBox.max.z.toFixed(4)}`);
  }

  // Grounded sole check
  marenV3.root.updateMatrixWorld(true);
  const v3Box = new THREE.Box3();
  marenV3.root.traverse((obj) => {
    if (obj === marenV3.contactShadow) return;
    if (obj instanceof THREE.Mesh && obj.visible) {
      let p: THREE.Object3D | null = obj;
      let vis = true;
      while (p) {
        if (!p.visible) {
          vis = false;
          break;
        }
        p = p.parent;
      }
      if (vis) v3Box.expandByObject(obj);
    }
  });
  assert.ok(Math.abs(v3Box.min.y) <= 0.03, `Maren v3 sole minY=${v3Box.min.y.toFixed(4)} must remain grounded near 0`);

  // 4. Character-specific default poses (stop giving everyone a flashlight)
  assert.deepEqual(mediaEngine.getDefaultStudioPresentation('maren'), {
    pose: 'notebook_read',
    equipment: 'notebook',
  });
  assert.deepEqual(mediaEngine.getDefaultStudioPresentation('emil'), {
    pose: 'operate_tool',
    equipment: 'tool',
  });
  assert.deepEqual(mediaEngine.getDefaultStudioPresentation('voss'), {
    pose: 'idle',
    equipment: 'none',
  });
  assert.deepEqual(mediaEngine.getDefaultStudioPresentation('investigator'), {
    pose: 'flashlight_aim',
    equipment: 'flashlight',
  });

  // Dispose cleanly
  for (const r of [marenV3, marenV2]) {
    r.geometriesToDispose.forEach((g) => g.dispose());
    r.materialsToDispose.forEach((m) => m.dispose());
    r.skinnedHandle?.dispose();
  }
  stdMat.dispose();
  stubShadowTex.dispose();
});

test('85. v1.55.0 Sculpted Asset Pipeline — Variant registry, 5-gate approval, rollback, inventory & shared viewport parity', async () => {
  const root = path.resolve(process.cwd());
  const gltfAdapter = await import('../src/assets/3d/animations/gltfClipAdapter');
  const pipeline = await import('../src/assets/3d/characters/characterPipeline');

  // 1. All production registries MUST remain strictly empty until genuine sculpted GLBs are approved
  assert.equal(Object.keys(gltfAdapter.CHARACTER_GLTF_ASSET_MAP).length, 0);
  assert.equal(gltfAdapter.CHARACTER_GLTF_VARIANT_MAP.length, 0);
  assert.equal(Object.keys(gltfAdapter.CHARACTER_GLTF_PROVENANCE_REGISTRY).length, 0);
  assert.equal(Object.keys(gltfAdapter.CHARACTER_GLTF_APPROVAL_REGISTRY).length, 0);

  // 2. Pipeline summary reflects v1.55.0 zero-external-asset honest state
  const summary = pipeline.getCharacterPipelineSummary();
  assert.equal(summary.version, '1.55.0-sculpted-pipeline');
  assert.equal(summary.externalGltfAssets, 0);
  assert.equal(summary.registeredVariants, 0);
  assert.equal(summary.approvedGltfAssets, 0);
  assert.equal(summary.totalCast, 9);

  // 3. Deterministic variant precedence & strict 5-gate approval enforcement (in-memory fixture only)
  const makeApproval = (
    assetId: string,
    overrides: Partial<import('../src/assets/3d/animations/gltfClipAdapter').CharacterAssetApprovalRecord> = {}
  ): import('../src/assets/3d/animations/gltfClipAdapter').CharacterAssetApprovalRecord => ({
    assetId,
    archetype: 'maren',
    version: '1.0.0',
    status: 'approved',
    gates: {
      fileValidationPassed: true,
      visualApproved: true,
      animationTested: true,
      equipmentTested: true,
      gameplayCompatTested: true,
    },
    reviewer: 'qa',
    ...overrides,
  });

  const variantMap = [
    { id: 'maren_base', archetype: 'maren' as const, assetUrl: '/fake/base.glb', label: 'Base' },
    { id: 'maren_1986', archetype: 'maren' as const, assetUrl: '/fake/1986.glb', year: 1986 as const, label: '1986' },
    {
      id: 'maren_1986_cine',
      archetype: 'maren' as const,
      assetUrl: '/fake/1986_cine.glb',
      year: 1986 as const,
      tier: 'cinematic' as const,
      label: '1986 Cine',
    },
    {
      id: 'maren_1986_cine_coat',
      archetype: 'maren' as const,
      assetUrl: '/fake/1986_cine_coat.glb',
      year: 1986 as const,
      tier: 'cinematic' as const,
      wardrobeVariant: 'archivist_coat',
      label: '1986 Cine Coat',
    },
  ];

  // Unapproved (fileValidationPassed=true only) MUST NOT activate when requireApproval is true
  const onlyValidated = makeApproval('maren_base', {
    status: 'in_review',
    gates: {
      fileValidationPassed: true,
      visualApproved: false,
      animationTested: false,
      equipmentTested: false,
      gameplayCompatTested: false,
    },
  });
  assert.equal(gltfAdapter.isCharacterApprovalReady(onlyValidated), false);
  assert.equal(
    gltfAdapter.resolveApprovedGltfAsset('maren', {
      year: 1986,
      tier: 'cinematic',
      variantMap,
      approvalRegistry: { maren_base: onlyValidated },
      requireApproval: true,
    }),
    null,
    'Asset passing file validation alone must NOT replace live gameplay character'
  );

  // Full specificity precedence when all variants are approved
  const approvalRegistry: Record<string, import('../src/assets/3d/animations/gltfClipAdapter').CharacterAssetApprovalRecord> = {
    maren_base: makeApproval('maren_base'),
    maren_1986: makeApproval('maren_1986'),
    maren_1986_cine: makeApproval('maren_1986_cine'),
    maren_1986_cine_coat: makeApproval('maren_1986_cine_coat'),
  };

  assert.equal(
    gltfAdapter.resolveApprovedGltfAsset('maren', {
      year: 1986,
      tier: 'cinematic',
      wardrobeVariant: 'archivist_coat',
      variantMap,
      approvalRegistry,
    })?.assetId,
    'maren_1986_cine_coat'
  );
  assert.equal(
    gltfAdapter.resolveApprovedGltfAsset('maren', {
      year: 1986,
      tier: 'cinematic',
      variantMap,
      approvalRegistry,
    })?.assetId,
    'maren_1986_cine'
  );
  assert.equal(
    gltfAdapter.resolveApprovedGltfAsset('maren', {
      year: 1986,
      tier: 'balanced',
      variantMap,
      approvalRegistry,
    })?.assetId,
    'maren_1986'
  );
  assert.equal(
    gltfAdapter.resolveApprovedGltfAsset('maren', {
      year: 1953,
      tier: 'balanced',
      variantMap,
      approvalRegistry,
    })?.assetId,
    'maren_base'
  );

  // 4. Rollback immediately falls back to next approved entry or procedural null
  approvalRegistry.maren_1986_cine_coat = gltfAdapter.rollbackCharacterApproval(
    approvalRegistry.maren_1986_cine_coat,
    'Silhouette clipping test'
  );
  assert.equal(approvalRegistry.maren_1986_cine_coat.status, 'rolled_back');
  assert.equal(
    gltfAdapter.resolveApprovedGltfAsset('maren', {
      year: 1986,
      tier: 'cinematic',
      wardrobeVariant: 'archivist_coat',
      variantMap,
      approvalRegistry,
    })?.assetId,
    'maren_1986_cine'
  );

  // Missing one single gate blocks activation even if status says 'approved'
  const missingOneGate = makeApproval('maren_base', {
    gates: {
      fileValidationPassed: true,
      visualApproved: true,
      animationTested: true,
      equipmentTested: false,
      gameplayCompatTested: true,
    },
  });
  assert.equal(gltfAdapter.isCharacterApprovalReady(missingOneGate), false);

  // 5. inspectGltfSceneInventory runs cleanly on a procedural CharacterRig3D fallback root
  const stubMat = new THREE.MeshStandardMaterial({ color: 0x334455 });
  const stubShadowTex = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  stubShadowTex.needsUpdate = true;
  const stubMats = new Proxy({} as Record<string, THREE.Material>, {
    get: () => stubMat,
  }) as unknown as NoirMaterialLibrary;
  const procRig = buildCharacterRig3D('voss', 1986, stubMats, stubShadowTex, { quality: 'balanced' });
  const inv = gltfAdapter.inspectGltfSceneInventory({
    archetype: 'voss',
    scene: procRig.root,
    animations: [],
    tier: 'balanced',
    provenance: null,
  });
  assert.equal(inv.validation.checks.length, 10, 'Validator must emit all 10 checks');
  assert.ok(inv.skeletonHierarchy.length >= 17, 'Procedural rig must expose >=17 bones in skeleton hierarchy');
  assert.ok(inv.bounds.heightM >= 1.5 && inv.bounds.heightM <= 2.1, `Unexpected Voss height ${inv.bounds.heightM}m`);
  assert.ok(inv.materials.length > 0, 'Inventory must list materials');
  assert.ok(inv.sockets.rightHand && inv.sockets.leftHand && inv.sockets.head, 'Core equipment sockets must resolve');
  assert.equal(inv.validation.approvedForProduction, false, 'Missing provenance must fail licensing check');
  procRig.geometriesToDispose.forEach((g) => g.dispose());
  procRig.materialsToDispose.forEach((m) => m.dispose());
  procRig.skinnedHandle?.dispose();
  stubMat.dispose();
  stubShadowTex.dispose();

  // 6. Static parity & gating invariants across all 3 viewports, Media Studio modal & documentation
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/exploration/Temporal3DViewport.tsx'), 'utf8');
  const charStudioSrc = fs.readFileSync(path.join(root, 'src/components/studio/CharacterStudioViewport.tsx'), 'utf8');
  const envStudioSrc = fs.readFileSync(path.join(root, 'src/components/studio/EnvironmentStudioViewport.tsx'), 'utf8');
  const modalSrc = fs.readFileSync(path.join(root, 'src/components/modals/DeveloperMediaStudioModal.tsx'), 'utf8');
  const importLabSrc = fs.readFileSync(path.join(root, 'src/components/studio/CharacterImportLab.tsx'), 'utf8');
  const docSrc = fs.readFileSync(path.join(root, 'docs/CHARACTER_GLB_PIPELINE.md'), 'utf8');

  for (const [label, src] of [
    ['Temporal3DViewport', vpSrc],
    ['CharacterStudioViewport', charStudioSrc],
    ['EnvironmentStudioViewport', envStudioSrc],
  ] as const) {
    assert.ok(src.includes('createUnifiedCharacterAsset'), `${label} must call createUnifiedCharacterAsset`);
    assert.ok(src.includes('tryUpgradeCharacterAssetWithGltf'), `${label} must call tryUpgradeCharacterAssetWithGltf`);
  }
  assert.ok(vpSrc.includes('attachNpcGltfUpgrade') && vpSrc.includes('secondaryNpcGltf'), 'Temporal3DViewport must support GLB upgrades on primary & secondary NPCs');
  assert.ok(modalSrc.includes('isDevCreator && tab === \'import_lab\'') && modalSrc.includes('Import Lab (Dev)'), 'Import Lab must be strictly gated behind isDevCreator');
  assert.ok(importLabSrc.includes('parseLocalGltfCharacterBuffer') && importLabSrc.includes('rollbackCharacterApproval'), 'CharacterImportLab must use local buffer parser & rollback helper');
  assert.ok(docSrc.includes('5-Gate') && docSrc.includes('CHARACTER_GLTF_VARIANT_MAP'), 'Pipeline documentation must cover variant registry and 5-gate approval workflow');
});

test('86. Telemetry ping parity, Johannesburg/Gauteng resolution, outbox durability & geo upgrade contracts', () => {
  // 1. Johannesburg / Gauteng resolves cleanly across timezone hub, city-region map, and region key
  const jhbHub = resolveTimezoneHub('Africa/Johannesburg');
  assert.ok(jhbHub, 'Africa/Johannesburg must resolve to a geo hub');
  assert.equal(jhbHub.countryCode, 'ZA');
  assert.equal(jhbHub.city, 'Johannesburg');
  assert.equal(jhbHub.region, 'Gauteng');
  assert.equal(inferRegionFromCity('Johannesburg', 'ZA'), 'Gauteng');
  assert.equal(inferRegionFromCity('Pretoria', 'ZA'), 'Gauteng');
  assert.equal(formatRegionKey({ region: 'Gauteng', countryCode: 'ZA' }), 'Gauteng, ZA');

  // 2. Solo world_signals ping from Johannesburg, Gauteng ('game' surface) appears in every Operator Insights geo bucket & reconciledWorldSignals
  const soloNow = Date.UTC(2026, 11, 20, 12, 0, 0);
  const soloAgg = aggregateCloudTelemetry([], [
    {
      id: 'ws_jhb_solo_001',
      countryCode: 'ZA',
      countryName: 'South Africa',
      region: 'Gauteng',
      macroRegion: 'Africa',
      city: 'Johannesburg',
      surface: 'game',
      episodeId: 'ep1',
      createdAtMs: soloNow,
    },
  ]);
  assert.equal(soloAgg.countries['South Africa'], 1, 'Solo beacon country must appear in Operator Insights countries');
  assert.equal(soloAgg.regions['Gauteng, ZA'], 1, 'Solo beacon region must appear in Operator Insights regions');
  assert.equal(soloAgg.cities['Johannesburg, ZA'], 1, 'Solo beacon city must appear in Operator Insights cities');
  assert.equal(soloAgg.macroRegions['Africa'], 1, 'Solo beacon macro region must appear in Operator Insights macroRegions');
  assert.equal(soloAgg.reconciledWorldSignals.length, 1);
  assert.equal(soloAgg.reconciledWorldSignals[0].id, 'ws_jhb_solo_001');
  assert.equal(soloAgg.reconciledWorldSignals[0].matchStatus, 'solo');
  assert.ok(
    soloAgg.reconciledWorldSignals[0].locationLabel.includes('Johannesburg'),
    `Expected Johannesburg in locationLabel, got ${soloAgg.reconciledWorldSignals[0].locationLabel}`
  );

  // 3. Per-session geo merge upgrades generic continent relay hub when another event in same session has specific city
  const genericThenSpecific = aggregateCloudTelemetry(
    [
      {
        id: 'ev_later_generic',
        visitorId: 'vis_za_001',
        sessionId: 'ses_za_upgrade_001',
        eventType: 'heartbeat',
        episodeId: 'ep1',
        detail: '',
        deviceType: 'desktop',
        referrerHost: 'direct',
        cycle: 1,
        countryCode: 'ZA',
        countryName: 'South Africa',
        region: 'Africa Relay',
        city: 'Africa Relay',
        macroRegion: 'Africa',
        surface: 'game',
        createdAtMs: soloNow + 60_000,
      },
      {
        id: 'ev_earlier_specific',
        visitorId: 'vis_za_001',
        sessionId: 'ses_za_upgrade_001',
        eventType: 'session_start',
        episodeId: 'ep1',
        detail: '',
        deviceType: 'desktop',
        referrerHost: 'direct',
        cycle: 1,
        countryCode: 'ZA',
        countryName: 'South Africa',
        region: 'Gauteng',
        city: 'Johannesburg',
        macroRegion: 'Africa',
        surface: 'game',
        createdAtMs: soloNow,
      },
    ],
    [
      {
        id: 'ws_za_match_001',
        countryCode: 'ZA',
        countryName: 'South Africa',
        region: 'Gauteng',
        macroRegion: 'Africa',
        city: 'Johannesburg',
        surface: 'game',
        episodeId: 'ep1',
        createdAtMs: soloNow + 10_000,
      },
    ]
  );
  assert.equal(genericThenSpecific.cities['Johannesburg, ZA'], 1, 'Specific city must replace generic continent relay hub in session geo merge');
  assert.equal(genericThenSpecific.regions['Gauteng, ZA'], 1, 'Specific region must replace generic continent relay region in session geo merge');
  assert.equal(genericThenSpecific.reconciledWorldSignals.length, 1);
  assert.equal(genericThenSpecific.reconciledWorldSignals[0].matchStatus, 'matched');
  assert.equal(genericThenSpecific.reconciledWorldSignals[0].matchedSessionId, 'ses_za_upgrade_001');

  // 4. Static contracts: no silent drops, persistent outbox, geo upgrades, and full Operator Insights visibility
  const root = process.cwd();
  const ownerModalSrc = fs.readFileSync(path.join(root, 'src/components/modals/OwnerTelemetryModal.tsx'), 'utf8');
  const chartsSrc = fs.readFileSync(path.join(root, 'src/components/modals/TelemetryCharts.tsx'), 'utf8');
  const clientSrc = fs.readFileSync(path.join(root, 'src/telemetry/telemetryClient.ts'), 'utf8');
  const serverSrc = fs.readFileSync(path.join(root, 'server.ts'), 'utf8');

  assert.ok(ownerModalSrc.includes('World Signal Relay Pings'), 'OwnerTelemetryModal must render World Signal Relay Pings table');
  assert.ok(ownerModalSrc.includes('Show All Time'), 'OwnerTelemetryModal must offer Show All Time when beacons exist outside range');
  assert.ok(ownerModalSrc.includes('topEntries(mergedRegions, 250)'), 'Regions list must not be truncated to 8');
  assert.ok(ownerModalSrc.includes('topEntries(mergedCountries, 250)'), 'Countries list must not be truncated to 8');
  assert.ok(ownerModalSrc.includes('topEntries(mergedCities, 250)'), 'Cities list must not be truncated to 8');
  assert.ok(ownerModalSrc.includes('worldSignalsReadError'), 'OwnerTelemetryModal must surface worldSignalsReadError prominently');
  assert.ok(ownerModalSrc.includes('flushTelemetryOutbox'), 'OwnerTelemetryModal must wire flushTelemetryOutbox to retry controls');

  assert.ok(
    chartsSrc.includes("useState<'landing' | 'all'>('all')"),
    'LandingGeographyPanel must default surfaceScope to all so game-surface pings are visible immediately'
  );
  assert.ok(chartsSrc.includes('Show All ('), 'TelemetryCharts must offer expandable Show All toggle for geo breakdowns');

  assert.ok(clientSrc.includes('OUTBOX_STORAGE_KEY'), 'telemetryClient must define persistent localStorage outbox key');
  assert.ok(clientSrc.includes('export function flushTelemetryOutbox') || clientSrc.includes('export async function flushTelemetryOutbox'), 'telemetryClient must export flushTelemetryOutbox');
  assert.ok(clientSrc.includes('ensureSessionMilestoneForBeacon'), 'telemetryClient must ensure matching session_start milestone when emitting beacon');
  assert.ok(clientSrc.includes('stripGeoFromOutbox'), 'telemetryClient must strip geo from outbox on privacy opt-out');
  assert.ok(
    !clientSrc.includes('if (typeof navigator !== \'undefined\' && navigator.onLine === false) return;'),
    'telemetryClient must not silently drop events while offline'
  );

  assert.ok(serverSrc.includes('syncSessionGeoCounters'), 'server.ts must upgrade session geo counters when higher-quality geo arrives');
  assert.ok(serverSrc.includes('syncLandingVisitGeoCounters'), 'server.ts must upgrade landing geo counters when higher-quality geo arrives');
  assert.ok(serverSrc.includes('decrementCounter'), 'server.ts must decrement superseded geo counters during upgrade');
  assert.ok(serverSrc.includes('reconciledRegions') && serverSrc.includes('reconciledCities'), 'server.ts must reconcile recentGeoBuckets into /api/owner/stats');
});

import {
  computeHandcraftedHeadLandmarks,
  createHandcraftedHeadGeometry,
} from '../src/assets/3d/characters/handcraftedHumanCore';
import { SKINNED_BONE_INDEX } from '../src/assets/3d/characters/skinnedCharacterBuilder';

// Suite 87: Project HUMAN — Handcrafted Sculptural Noir (Version B Prototype — Investigator 1986 ONLY)
test('Project HUMAN v4 — handcrafted head winding/morphs, paneled coat weights, A/B isolation & studio benchmarks', () => {
  const stdMat = new THREE.MeshStandardMaterial();
  const basicMat = new THREE.MeshBasicMaterial();
  const stubShadowTex = new THREE.Texture();
  const stubMats = {
    brass: stdMat,
    glass: stdMat,
    paper: stdMat,
    paintedSteelCruiser: stdMat,
    radioCyanGlow: basicMat,
    lampGlow: basicMat,
    chrome: stdMat,
    steel: stdMat,
    rubberTire: stdMat,
    wood: stdMat,
    darkLeather: stdMat,
  } as unknown as Parameters<typeof buildCharacterRig3D>[2];

  const invSpec = resolveCharacterArtSpec('investigator', 1986);
  const lm = computeHandcraftedHeadLandmarks(invSpec.face);
  assert.ok(lm.noseTipZ > lm.eyeZ + 0.025, 'Nose tip must project forward beyond orbital eye plane');
  assert.ok(lm.browY > lm.eyeY && lm.eyeY > lm.noseTipY && lm.noseTipY > lm.mouthY && lm.mouthY > lm.chinY, 'Vertical facial landmarks must obey anatomical ordering');

  // 1. Handcrafted head geometry checks across all 3 quality tiers
  const headVerts: Record<string, number> = {};
  for (const q of ['performance', 'balanced', 'cinematic'] as const) {
    const geo = createHandcraftedHeadGeometry(invSpec.face, q);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    const norm = geo.attributes.normal as THREE.BufferAttribute;
    const uv = geo.attributes.uv as THREE.BufferAttribute;
    assert.ok(pos && norm && uv && geo.index, `Head (${q}) missing core attributes/index`);
    headVerts[q] = pos.count;

    let outwardDotSum = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const px = pos.getX(i);
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      const nx = norm.getX(i);
      const ny = norm.getY(i);
      const nz = norm.getZ(i);
      assert.ok(Number.isFinite(px) && Number.isFinite(py) && Number.isFinite(pz), `Head (${q}) NaN vertex ${i}`);
      assert.ok(Number.isFinite(nx) && Number.isFinite(ny) && Number.isFinite(nz), `Head (${q}) NaN normal ${i}`);
      outwardDotSum += px * nx + (py - lm.headCenterY) * ny + pz * nz;
    }
    assert.ok(outwardDotSum > 0, `Head (${q}) winding must face outward (dot sum=${outwardDotSum})`);

    if (q === 'performance') {
      assert.equal(geo.morphAttributes.position?.length ?? 0, 0, 'Performance head skips GPU morph targets');
    } else {
      assert.equal(geo.morphAttributes.position?.length, 10, `Head (${q}) must author exact 10 canonical morph targets`);
      const names = geo.morphAttributes.position!.map((a) => a.name);
      assert.deepEqual(names, [...CHARACTER_MORPH_TARGET_NAMES], 'Morph target order must remain frozen');
    }
    geo.dispose();
  }
  assert.ok(headVerts.cinematic > headVerts.balanced && headVerts.balanced > headVerts.performance, 'Head mesh density must scale across tiers');

  // 2. Compare Investigator 1986 Version A (v2 fallback) vs Version B (human_v4)
  const rigA = buildCharacterRig3D('investigator', 1986, stubMats, stubShadowTex, {
    quality: 'cinematic',
    characterPrototype: 'v2',
  });
  const rigB = buildCharacterRig3D('investigator', 1986, stubMats, stubShadowTex, {
    quality: 'cinematic',
    characterPrototype: 'human_v4',
  });

  const measureRig = (rig: ReturnType<typeof buildCharacterRig3D>) => {
    let meshes = 0;
    let skinned = 0;
    let verts = 0;
    let tris = 0;
    rig.root.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh) || !obj.visible) return;
      meshes += 1;
      if (obj instanceof THREE.SkinnedMesh) skinned += 1;
      const g = obj.geometry;
      verts += g.attributes.position.count;
      tris += g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    });
    return { meshes, skinned, verts, tris: Math.round(tris) };
  };
  const statsA = measureRig(rigA);
  const statsB = measureRig(rigB);
  console.log(
    `  [Project HUMAN Metrics] Investigator 1986 Cinematic: Ver.A=${statsA.meshes}m (${statsA.skinned}sk) ${statsA.verts}v ${statsA.tris}t | Ver.B=${statsB.meshes}m (${statsB.skinned}sk) ${statsB.verts}v ${statsB.tris}t`
  );

  assert.equal(rigA.skinnedHandle!.anatomyProfile, 'sculptural_v2', 'Version A must remain sculptural_v2 fallback');
  assert.equal(rigB.skinnedHandle!.anatomyProfile, 'human_v4', 'Version B must use human_v4 anatomy profile');
  assert.equal(rigA.skinnedHandle!.skeleton.bones.length, 17);
  assert.equal(rigB.skinnedHandle!.skeleton.bones.length, 17);
  assert.equal(rigA.skinnedHandle!.skinnedMeshes.length, 7, 'Version A preserves 7-mesh circular skirt rig');
  assert.equal(rigB.skinnedHandle!.skinnedMeshes.length, 11, 'Version B mounts 11 SkinnedMeshes (6 base + 4 coat panels + rear vent underlay)');
  assert.ok(!rigB.headGroup.getObjectByName('sculpted_nose'), 'Version B must NOT mount separate floating sculpted_nose');
  assert.notEqual(
    rigA.headMorphMesh!.geometry.attributes.position.count,
    rigB.headMorphMesh!.geometry.attributes.position.count,
    'Version B must use distinct handcrafted head geometry'
  );

  // Verify genuine separate trench coat panels + localized left_hip / right_hip skin weights!
  const panelNames = ['coat_panel_front_left', 'coat_panel_front_right', 'coat_panel_rear_left', 'coat_panel_rear_right', 'coat_rear_vent_underlay'];
  for (const pn of panelNames) {
    const pm = rigB.skinnedHandle!.skinnedMeshes.find((m) => m.name === pn);
    assert.ok(pm, `Version B missing genuine coat panel: ${pn}`);
    const w = pm!.geometry.attributes.skinWeight as THREE.BufferAttribute;
    const idx = pm!.geometry.attributes.skinIndex as THREE.BufferAttribute;
    const pos = pm!.geometry.attributes.position as THREE.BufferAttribute;
    let leftHipWeightSum = 0;
    let rightHipWeightSum = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const s = w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i);
      assert.ok(Math.abs(s - 1) < 0.002, `${pn} vertex ${i} skin weight sum ${s} !== 1`);
      if (pos.getY(i) < 0.5) {
        const pair: Array<[number, number]> = [
          [idx.getX(i), w.getX(i)],
          [idx.getY(i), w.getY(i)],
          [idx.getZ(i), w.getZ(i)],
          [idx.getW(i), w.getW(i)],
        ];
        for (const [bi, bw] of pair) {
          if (bi === SKINNED_BONE_INDEX.left_hip) leftHipWeightSum += bw;
          if (bi === SKINNED_BONE_INDEX.right_hip) rightHipWeightSum += bw;
        }
      }
    }
    if (pn.endsWith('_left')) {
      assert.ok(leftHipWeightSum > rightHipWeightSum * 5, `${pn} lower hem must follow left_hip independently`);
    } else if (pn.endsWith('_right')) {
      assert.ok(rightHipWeightSum > leftHipWeightSum * 5, `${pn} lower hem must follow right_hip independently`);
    }
  }

  // Verify almond eyelids animate smoothly without snapping to legacy coordinates
  const targets = computeInvestigatorTargets({
    pose: 'walk',
    stridePhase: 1.2,
    breathPhase: 0.4,
    flashlightOn: false,
    archetype: 'investigator',
    expression: 'fatigue',
    timeSec: 0.5,
  });
  for (let i = 0; i < 16; i += 1) {
    applyMotionTargetsToRig(rigB, targets, 1 / 60, 'right', {
      showFlashlight: false,
      flashlightOn: false,
      showRadio: false,
    });
  }
  assert.ok(rigB.leftEyelid.userData.almondLid, 'Version B upper eyelid must carry almondLid metadata');
  assert.ok(Number.isFinite(rigB.leftEyelid.rotation.x) && rigB.leftEyelid.position.y > 0.14 && rigB.leftEyelid.position.y < 0.16, 'Almond lid blink stays seated on orbital eye height');
  assert.ok(rigB.headMorphMesh!.morphTargetInfluences!.every((v) => Number.isFinite(v) && v >= 0 && v <= 1));

  // Verify ALL 9 canonical characters + era variants default to human_v4 and cleanly support v2 fallback
  const fullCastIds = ['investigator', 'voss', 'maren', 'emil', 'hannah', 'daniel', 'lukas', 'jonas', 'operator'] as const;
  const castRigsToDispose: ReturnType<typeof buildCharacterRig3D>[] = [];
  for (const cid of fullCastIds) {
    const rV4 = buildCharacterRig3D(cid, 1986, stubMats, stubShadowTex, { quality: 'balanced', isEcho: cid === 'operator' });
    const rV2 = buildCharacterRig3D(cid, 1986, stubMats, stubShadowTex, { quality: 'balanced', characterPrototype: 'v2', isEcho: cid === 'operator' });
    assert.equal(rV4.skinnedHandle!.anatomyProfile, 'human_v4', `${cid} default must be human_v4`);
    assert.equal(rV4.skinnedHandle!.skinnedMeshes.length, 11, `${cid} human_v4 must mount 11 SkinnedMeshes`);
    assert.ok(!rV4.headGroup.getObjectByName('sculpted_nose'), `${cid} human_v4 must integrate nose into head mesh`);
    assert.equal(rV2.skinnedHandle!.anatomyProfile, 'sculptural_v2', `${cid} explicit v2 fallback must stay sculptural_v2`);
    assert.equal(rV2.skinnedHandle!.skinnedMeshes.length, 7, `${cid} v2 fallback must preserve 7 SkinnedMeshes`);
    castRigsToDispose.push(rV4, rV2);
  }

  // Verify non-1986 era variants also build cleanly on human_v4 (Investigator 1920/1953/2019, Voss 1953)
  for (const [cid, yr] of [['investigator', 1920], ['investigator', 1953], ['investigator', 2019], ['voss', 1953]] as const) {
    const rEra = buildCharacterRig3D(cid, yr, stubMats, stubShadowTex, { quality: 'balanced' });
    assert.equal(rEra.skinnedHandle!.anatomyProfile, 'human_v4', `${cid} ${yr} must default to human_v4`);
    assert.equal(rEra.skinnedHandle!.skinnedMeshes.length, 11, `${cid} ${yr} must mount 11 SkinnedMeshes`);
    castRigsToDispose.push(rEra);
  }

  // Verify Maren v3 prototype stays available when explicitly requested (for maren_compare)
  const marenV3Keep = buildCharacterRig3D('maren', 1986, stubMats, stubShadowTex, {
    quality: 'balanced',
    characterPrototype: 'v3_maren_prototype',
  });
  assert.equal(marenV3Keep.skinnedHandle!.anatomyProfile, 'renaissance_v3', 'Maren explicit v3_maren_prototype must remain intact');
  castRigsToDispose.push(marenV3Keep);

  // Verify Studio Lighting Benchmark presets, A/B compare UI wiring, PWA warning suppression & telemetry dedup
  const studio = studioMod;
  const lightIds = new Set(studio.STUDIO_LIGHTING_PRESETS.map((p) => p.id));
  assert.ok(lightIds.has('sculpting_inspection'), 'Missing sculpting_inspection benchmark preset');
  assert.ok(lightIds.has('handcrafted_noir'), 'Missing handcrafted_noir benchmark preset');

  const root = process.cwd();
  const vpSrc = fs.readFileSync(path.join(root, 'src/components/studio/CharacterStudioViewport.tsx'), 'utf8');
  const panelSrc = fs.readFileSync(path.join(root, 'src/components/studio/PromotionalStudioPanels.tsx'), 'utf8');
  const viteSrc = fs.readFileSync(path.join(root, 'vite.config.ts'), 'utf8');
  const telemSrc = fs.readFileSync(path.join(root, 'src/telemetry/telemetryClient.ts'), 'utf8');
  assert.ok(vpSrc.includes('investigator_compare') && vpSrc.includes("human_v4"), 'CharacterStudioViewport must wire investigator_compare & human_v4');
  assert.ok(panelSrc.includes('Cast A vs B') && panelSrc.includes('sculpting_inspection') && panelSrc.includes('handcrafted_noir'), 'PromotionalStudioPanels must expose Cast A vs B and both benchmark presets');
  assert.ok(viteSrc.includes('suppressWarnings: true'), 'vite.config.ts must suppress empty dev-dist precache glob warnings');
  assert.ok(telemSrc.includes('WRITTEN_DOCS_KEY'), 'telemetryClient.ts must deduplicate immutable doc creates per session');

  for (const r of [rigA, rigB, ...castRigsToDispose]) {
    r.skinnedHandle?.dispose();
    r.geometriesToDispose.forEach((g) => g.dispose());
    r.materialsToDispose.forEach((m) => m.dispose());
  }
  stdMat.dispose();
  basicMat.dispose();
  stubShadowTex.dispose();
});

console.log(`\nAll ${passed} integrity & logic suites passed.`);
