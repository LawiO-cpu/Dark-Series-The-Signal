import {
  ANOMALY_REGISTRY,
  CHARACTER_PSYCH_MOMENTS,
  DEFAULT_PSYCH_EFFECTS,
  LOCATION_MEMORY_SHIFTS,
  MOTIF_REGISTRY,
  OBSERVER_EFFECT_STEPS,
  PSYCH_INTENSITY_META,
  PSYCH_SEQUENCES,
  SEASON_ESCALATION_META,
  TEMPORAL_ECHO_REGISTRY,
  TENSION_LEVEL_META,
  type CharacterPsychMoment,
  type EnvironmentalAnomalyDef,
  type LocationMemoryShiftDef,
  type MotifDef,
  type PsychSequenceDef,
  type TemporalEchoDef,
} from '../data/psychologicalData';
import { canCharacterKnowEvent, isSecondCycleActive } from './characterEngine';
import type {
  AccessibilitySettings,
  AnomalyInvestigationAction,
  AnomalyInvestigationStatus,
  AnomalyJournalRecord,
  AtmosphericLogEntry,
  DreamJournalRecord,
  EpisodeDef,
  GameState,
  LocationArchetype,
  LocationMemoryRecord,
  PsychologicalEffectToggles,
  PsychologicalIntensityPreset,
  PsychologicalState,
  PsychologicalTensionLevel,
  TimelineEraKey,
  YearKey,
} from '../types/game';

/* ========================= DETERMINISTIC PRNG ========================= */
/** Mulberry32 deterministic PRNG for reproducible tests & debug previews. */
export function deterministicRand(seed: number, step: number): number {
  let a = (Math.imul(seed | 0, 1664525) + Math.imul(step | 0, 1013904223) + 0x6d2b79f5) | 0;
  a = Math.imul(a ^ (a >>> 15), a | 1);
  a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
  return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
}

/* ========================= STATE MANAGEMENT ========================= */
export function createInitialPsychologicalState(): PsychologicalState {
  return {
    tensionLevel: 0,
    tensionScore: 10,
    locationMemory: {},
    anomalyJournal: {},
    anomalyCounts: {},
    anomalyLastTriggeredAt: {},
    seenEchoIds: [],
    seenMotifIds: [],
    seenSequenceIds: [],
    observerCluesFound: [],
    observerStage: 0,
    askedCharactersAbout: {},
    eventLog: [],
    debugSeed: 198633,
    contentNoticeAcknowledged: false,
    dreamJournal: [],
    dreamChoices: {},
    dreamFragments: {},
    dreamRestoredIds: [],
    dreamCompletedIds: [],
  };
}

export function normalizePsychologicalState(
  raw?: Partial<PsychologicalState>
): PsychologicalState {
  const base = createInitialPsychologicalState();
  if (!raw || typeof raw !== 'object') return base;
  const clampLevel = (n: unknown): PsychologicalTensionLevel => {
    const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : 0;
    if (v <= 0) return 0;
    if (v === 1) return 1;
    if (v === 2) return 2;
    if (v === 3) return 3;
    return 4;
  };
  const rawClues = Array.isArray(raw.observerCluesFound)
    ? raw.observerCluesFound.filter((x): x is string => typeof x === 'string')
    : [];
  const validObserverIds = new Set(OBSERVER_EFFECT_STEPS.map((s) => s.id));
  const observerCluesFound = Array.from(new Set(rawClues.filter((id) => validObserverIds.has(id))));

  return {
    tensionLevel: clampLevel(raw.tensionLevel),
    tensionScore:
      typeof raw.tensionScore === 'number' && Number.isFinite(raw.tensionScore)
        ? Math.max(0, Math.min(100, Math.round(raw.tensionScore)))
        : base.tensionScore,
    locationMemory:
      raw.locationMemory && typeof raw.locationMemory === 'object'
        ? (raw.locationMemory as Record<string, LocationMemoryRecord>)
        : {},
    anomalyJournal:
      raw.anomalyJournal && typeof raw.anomalyJournal === 'object'
        ? (raw.anomalyJournal as Record<string, AnomalyJournalRecord>)
        : {},
    anomalyCounts:
      raw.anomalyCounts && typeof raw.anomalyCounts === 'object'
        ? (raw.anomalyCounts as Record<string, number>)
        : {},
    anomalyLastTriggeredAt:
      raw.anomalyLastTriggeredAt && typeof raw.anomalyLastTriggeredAt === 'object'
        ? (raw.anomalyLastTriggeredAt as Record<string, number>)
        : {},
    seenEchoIds: Array.isArray(raw.seenEchoIds) ? raw.seenEchoIds.slice(0, 64) : [],
    seenMotifIds: Array.isArray(raw.seenMotifIds) ? raw.seenMotifIds.slice(0, 32) : [],
    seenSequenceIds: Array.isArray(raw.seenSequenceIds) ? raw.seenSequenceIds.slice(0, 16) : [],
    observerCluesFound,
    observerStage: Math.min(OBSERVER_EFFECT_STEPS.length, observerCluesFound.length),
    askedCharactersAbout:
      raw.askedCharactersAbout && typeof raw.askedCharactersAbout === 'object'
        ? (raw.askedCharactersAbout as Record<string, string[]>)
        : {},
    eventLog: Array.isArray(raw.eventLog) ? raw.eventLog.slice(0, 60) : [],
    debugSeed:
      typeof raw.debugSeed === 'number' && Number.isFinite(raw.debugSeed)
        ? Math.floor(raw.debugSeed)
        : 198633,
    contentNoticeAcknowledged: Boolean(raw.contentNoticeAcknowledged),
    dreamJournal: Array.isArray(raw.dreamJournal)
      ? (raw.dreamJournal.filter(
          (r): r is DreamJournalRecord =>
            Boolean(r) && typeof r === 'object' && typeof r.id === 'string' && typeof r.sequenceId === 'string'
        )).slice(0, 64)
      : [],
    dreamChoices:
      raw.dreamChoices && typeof raw.dreamChoices === 'object'
        ? (raw.dreamChoices as Record<string, string>)
        : {},
    dreamFragments:
      raw.dreamFragments && typeof raw.dreamFragments === 'object'
        ? (raw.dreamFragments as Record<string, string[]>)
        : {},
    dreamRestoredIds: Array.isArray(raw.dreamRestoredIds)
      ? raw.dreamRestoredIds.filter((x): x is string => typeof x === 'string').slice(0, 16)
      : [],
    dreamCompletedIds: Array.isArray(raw.dreamCompletedIds)
      ? raw.dreamCompletedIds.filter((x): x is string => typeof x === 'string').slice(0, 16)
      : [],
  };
}

export function getPsychologicalState(state: GameState): PsychologicalState {
  return state.psychological
    ? normalizePsychologicalState(state.psychological)
    : createInitialPsychologicalState();
}

/* ========================= ACCESSIBILITY CONTROLLER ========================= */
export interface EffectivePsychConfig {
  preset: PsychologicalIntensityPreset;
  intervalMultiplier: number;
  maxTensionCap: PsychologicalTensionLevel;
  audioGainScale: number;
  visualOpacityScale: number;
  toggles: PsychologicalEffectToggles;
  reducedMotion: boolean;
  highVisibility: boolean;
  audioEnabled: boolean;
  audioCaptions: boolean;
}

export function getEffectivePsychSettings(
  settings?: Partial<AccessibilitySettings>
): EffectivePsychConfig {
  const preset: PsychologicalIntensityPreset =
    settings?.psychIntensity && PSYCH_INTENSITY_META[settings.psychIntensity]
      ? settings.psychIntensity
      : 'atmospheric';
  const meta = PSYCH_INTENSITY_META[preset];
  const userToggles = settings?.psychEffects;
  const reducedMotion = Boolean(settings?.reducedMotion);
  const glitchOk = settings?.glitchEffects !== false;
  const lightningOk = settings?.lightningEffects !== false;
  const shakeOk = settings?.cameraShake !== false;

  const merged: PsychologicalEffectToggles = {
    ...DEFAULT_PSYCH_EFFECTS,
    ...meta.defaultToggles,
    ...(userToggles ?? {}),
  };

  // Respect global accessibility & comfort preferences strictly
  if (!meta.allowOptionalAnomalies && !userToggles?.optionalAnomalies) {
    merged.optionalAnomalies = false;
  }
  if (reducedMotion) {
    merged.cameraShake = false;
    merged.environmentalDistortions = false;
    merged.screenInterference = false;
  }
  if (!glitchOk) {
    merged.screenInterference = false;
  }
  if (!lightningOk) {
    merged.lightning = false;
  }
  if (!shakeOk) {
    merged.cameraShake = false;
  }

  return {
    preset,
    intervalMultiplier: meta.intervalMultiplier,
    maxTensionCap: meta.maxTensionCap,
    audioGainScale: settings?.audioEnabled === false ? 0 : meta.audioGainScale,
    visualOpacityScale: reducedMotion
      ? Math.min(0.45, meta.visualOpacityScale)
      : settings?.highVisibility
        ? Math.min(0.5, meta.visualOpacityScale)
        : meta.visualOpacityScale,
    toggles: merged,
    reducedMotion,
    highVisibility: Boolean(settings?.highVisibility),
    audioEnabled: Boolean(settings?.audioEnabled),
    audioCaptions: settings?.audioCaptions !== false,
  };
}

/* ========================= TENSION COMPUTATION (NATURAL RISE & FALL) ========================= */
export interface ComputedTension {
  level: PsychologicalTensionLevel;
  score: number; // 0..100
  label: string;
  factors: string[];
}

export function computePsychologicalTension(
  state: GameState,
  episode: EpisodeDef,
  dwellSeconds = 0,
  settings?: Partial<AccessibilitySettings>
): ComputedTension {
  const eff = getEffectivePsychSettings(settings);
  const seasonNum = (episode.season === 1 || episode.season === 2 || episode.season === 3
    ? episode.season
    : 1) as 1 | 2 | 3;
  const seasonMeta = SEASON_ESCALATION_META[seasonNum];
  const psych = getPsychologicalState(state);
  const factors: string[] = [];

  let score = seasonMeta.baseTension;
  factors.push(`S${seasonNum} baseline (+${seasonMeta.baseTension})`);

  // Natural episode pacing wave (rises toward season finale, breathes after episode transitions)
  const epWithinSeason = state.currentEpisodeIndex % 5; // 0..4
  const waveBonus = [0, 7, 13, 9, 18][epWithinSeason] ?? 6;
  score += waveBonus;
  factors.push(`Episode wave E${epWithinSeason + 1} (+${waveBonus})`);

  // Temporal paradox & fear stats
  const paradoxAdd = Math.min(22, Math.round(state.stats.paradox * 0.45));
  if (paradoxAdd > 0) {
    score += paradoxAdd;
    factors.push(`Paradox drift (+${paradoxAdd})`);
  }
  const fearAdd = Math.min(10, Math.round(state.stats.fear * 0.22));
  if (fearAdd > 0) {
    score += fearAdd;
    factors.push(`Investigation strain (+${fearAdd})`);
  }

  // Recently discovered clues & confirmed theories
  const evidenceAdd = Math.min(12, Math.floor(state.discoveredEvidence.length * 1.1));
  if (evidenceAdd > 0) {
    score += evidenceAdd;
    factors.push(`Case evidence depth (+${evidenceAdd})`);
  }

  // Environmental dwell modulation (gentle ebb & flow so tension rises and falls naturally)
  const dwellWave = Math.round(Math.sin((dwellSeconds / 90) * Math.PI) * 8);
  const dwellRamp = Math.min(9, Math.floor(dwellSeconds / 40) * 3);
  const dwellNet = dwellRamp + dwellWave;
  if (dwellNet !== 0) {
    score += dwellNet;
    factors.push(`Scene dwell rhythm (${dwellNet >= 0 ? '+' : ''}${dwellNet})`);
  }

  // Return visit familiarity unease
  const visitRec = psych.locationMemory[episode.locationId];
  if (visitRec && visitRec.visits >= 2) {
    const vBonus = Math.min(8, (visitRec.visits - 1) * 3);
    score += vBonus;
    factors.push(`Familiar return ×${visitRec.visits} (+${vBonus})`);
  }

  // Second Cycle subtle baseline recognition
  if (isSecondCycleActive(state)) {
    score += 10;
    factors.push('Second Cycle resonance (+10)');
  }

  // Confirmed theories briefly ground the investigator slightly before finale revelations
  if (state.confirmedTheories.length >= 2 && seasonNum < 3) {
    score -= 6;
    factors.push('Confirmed deduction clarity (-6)');
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let rawLevel: PsychologicalTensionLevel = 0;
  if (score >= 82) rawLevel = 4;
  else if (score >= 60) rawLevel = 3;
  else if (score >= 36) rawLevel = 2;
  else if (score >= 16) rawLevel = 1;
  else rawLevel = 0;

  // Respect season ceiling (S3 finale / major paradox can reach 4) and player preset cap
  const capped = Math.min(
    rawLevel,
    seasonMeta.maxAmbientTension,
    eff.maxTensionCap
  ) as PsychologicalTensionLevel;

  return {
    level: capped,
    score,
    label: TENSION_LEVEL_META[capped].name,
    factors,
  };
}

/* ========================= SAFETY GATE ========================= */
export interface AtmosphereSafetyContext {
  activePuzzle: boolean;
  evidenceInspection: boolean;
  mandatoryDialogueChoice: boolean;
  activeArcadeGameplay: boolean;
  saving: boolean;
  loading: boolean;
  settingsOpen: boolean;
  transitioning: boolean;
  tabHidden: boolean;
  paused: boolean;
  sequenceActive: boolean;
}

export function evaluateSafetyGate(
  ctx: AtmosphereSafetyContext
): { allowed: boolean; reason?: string } {
  if (ctx.tabHidden) return { allowed: false, reason: 'Browser tab inactive' };
  if (ctx.paused) return { allowed: false, reason: 'Game paused' };
  if (ctx.loading) return { allowed: false, reason: 'Loading screen active' };
  if (ctx.saving) return { allowed: false, reason: 'Save operation in progress' };
  if (ctx.settingsOpen) return { allowed: false, reason: 'Settings menu open' };
  if (ctx.transitioning) return { allowed: false, reason: 'Scene transition running' };
  if (ctx.sequenceActive) return { allowed: false, reason: 'Psychological sequence active' };
  if (ctx.activeArcadeGameplay) return { allowed: false, reason: 'Active arcade mini-game' };
  if (ctx.activePuzzle) return { allowed: false, reason: 'Active puzzle workbench' };
  if (ctx.evidenceInspection) return { allowed: false, reason: 'Inspecting evidence/hotspot' };
  if (ctx.mandatoryDialogueChoice) return { allowed: false, reason: 'Mandatory decision active' };
  return { allowed: true };
}

/* ========================= ENVIRONMENTAL MEMORY ========================= */
export function recordLocationVisit(
  psych: PsychologicalState,
  locationKey: string,
  archetype: LocationArchetype,
  episode: EpisodeDef
): { next: PsychologicalState; surfacedShift: LocationMemoryShiftDef | null } {
  const prev = psych.locationMemory[locationKey];
  const visits = (prev?.visits ?? 0) + 1;
  const notedChanges = prev?.notedChanges ? [...prev.notedChanges] : [];

  let surfacedShift: LocationMemoryShiftDef | null = null;
  if (visits >= 2) {
    const candidate = LOCATION_MEMORY_SHIFTS.find(
      (s) =>
        s.archetype === archetype &&
        visits >= s.minVisits &&
        (!s.minSeason || episode.season >= s.minSeason) &&
        !notedChanges.includes(s.id)
    );
    if (candidate) {
      surfacedShift = candidate;
      notedChanges.push(candidate.id);
    }
  }

  const nextRec: LocationMemoryRecord = {
    locationKey,
    visits,
    firstEpisodeCode: prev?.firstEpisodeCode ?? episode.code,
    lastEpisodeCode: episode.code,
    lastYear: episode.year,
    notedChanges,
  };

  const nextMotifs =
    surfacedShift?.motifId && !psych.seenMotifIds.includes(surfacedShift.motifId)
      ? [...psych.seenMotifIds, surfacedShift.motifId]
      : psych.seenMotifIds;

  const nextLog: AtmosphericLogEntry[] = surfacedShift
    ? [
        {
          id: `alog_ms_${surfacedShift.id}_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          episodeCode: episode.code,
          year: episode.year,
          archetype,
          tensionLevel: psych.tensionLevel,
          kind: 'memory_shift' as const,
          refId: surfacedShift.id,
          label: `${surfacedShift.title} (visit #${visits})`,
        },
        ...psych.eventLog,
      ].slice(0, 60)
    : psych.eventLog;

  return {
    next: {
      ...psych,
      locationMemory: { ...psych.locationMemory, [locationKey]: nextRec },
      seenMotifIds: nextMotifs,
      eventLog: nextLog,
    },
    surfacedShift,
  };
}

/* ========================= ANOMALY ELIGIBILITY & SCHEDULER ========================= */
export interface AnomalyEligibilityItem {
  anomaly: EnvironmentalAnomalyDef;
  eligible: boolean;
  reason?: string;
  cooldownRemainingMs: number;
  occurrences: number;
}

export function getAnomalyEligibilityList(
  state: GameState,
  episode: EpisodeDef,
  archetype: LocationArchetype,
  settings?: Partial<AccessibilitySettings>,
  nowMs: number = Date.now(),
  opts?: { eraOverride?: TimelineEraKey; dwellSeconds?: number; ignoreCooldowns?: boolean }
): AnomalyEligibilityItem[] {
  const psych = getPsychologicalState(state);
  const eff = getEffectivePsychSettings(settings);
  const tension = computePsychologicalTension(state, episode, opts?.dwellSeconds ?? 0, settings);
  const era: TimelineEraKey = opts?.eraOverride ?? episode.year;
  const visits = psych.locationMemory[episode.locationId]?.visits ?? 1;
  const secondCycle = isSecondCycleActive(state);

  return ANOMALY_REGISTRY.map((anomaly) => {
    const occurrences = psych.anomalyCounts[anomaly.id] ?? 0;
    const lastAt = psych.anomalyLastTriggeredAt[anomaly.id] ?? 0;
    const scaledCooldown = Math.round(anomaly.cooldownMs * eff.intervalMultiplier);
    const cooldownRemainingMs =
      lastAt > 0 ? Math.max(0, scaledCooldown - (nowMs - lastAt)) : 0;

    let reason: string | undefined;
    if (!anomaly.archetypes.includes(archetype)) {
      reason = `Location mismatch (needs ${anomaly.archetypes.join('/')})`;
    } else if (!anomaly.eras.includes(era)) {
      reason = `Timeline mismatch (needs ${anomaly.eras.join('/')})`;
    } else if (!eff.toggles.optionalAnomalies && anomaly.significance !== 'revelation') {
      reason = 'Optional anomalies disabled in settings';
    } else if (!eff.toggles[anomaly.effectCategory]) {
      reason = `Effect category "${anomaly.effectCategory}" disabled`;
    } else if (anomaly.requiresSecondCycle && !secondCycle) {
      reason = 'Requires Second Cycle';
    } else if (episode.season < anomaly.minSeason) {
      reason = `Requires Season ${anomaly.minSeason}+`;
    } else if (
      anomaly.minEpisodeIndex !== undefined &&
      state.currentEpisodeIndex < anomaly.minEpisodeIndex
    ) {
      reason = `Requires episode #${anomaly.minEpisodeIndex + 1}+`;
    } else if (tension.level < anomaly.minTension) {
      reason = `Tension LVL ${tension.level} < required LVL ${anomaly.minTension}`;
    } else if (anomaly.minParadox !== undefined && state.stats.paradox < anomaly.minParadox) {
      reason = `Paradox ${state.stats.paradox} < ${anomaly.minParadox}`;
    } else if (anomaly.minVisits !== undefined && visits < anomaly.minVisits) {
      reason = `Requires ${anomaly.minVisits}+ visits`;
    } else if (
      anomaly.requiredEvidenceIds &&
      anomaly.requiredEvidenceIds.some((id) => !state.discoveredEvidence.includes(id))
    ) {
      reason = 'Missing required evidence prerequisite';
    } else if (!anomaly.repeatable && occurrences >= 1) {
      reason = 'One-time anomaly already completed';
    } else if (occurrences >= anomaly.maxOccurrences) {
      reason = `Max occurrences reached (${occurrences}/${anomaly.maxOccurrences})`;
    } else if (!opts?.ignoreCooldowns && cooldownRemainingMs > 0) {
      reason = `Cooldown (${Math.ceil(cooldownRemainingMs / 1000)}s remaining)`;
    }

    return {
      anomaly,
      eligible: !reason,
      reason,
      cooldownRemainingMs,
      occurrences,
    };
  });
}

export type ScheduledAtmosphericEvent =
  | { kind: 'anomaly'; anomaly: EnvironmentalAnomalyDef }
  | { kind: 'echo'; echo: TemporalEchoDef }
  | { kind: 'silence'; holdMs: number; caption: string };

export function selectNextAtmosphericEvent(input: {
  state: GameState;
  episode: EpisodeDef;
  archetype: LocationArchetype;
  settings?: Partial<AccessibilitySettings>;
  nowMs?: number;
  dwellSeconds?: number;
  lastRefId?: string | null;
  seedStep?: number;
}): ScheduledAtmosphericEvent | null {
  const { state, episode, archetype, settings, lastRefId } = input;
  const nowMs = input.nowMs ?? Date.now();
  const psych = getPsychologicalState(state);
  const eff = getEffectivePsychSettings(settings);
  const tension = computePsychologicalTension(state, episode, input.dwellSeconds ?? 0, settings);

  if (tension.level === 0) return null;
  if (!eff.toggles.optionalAnomalies) return null;

  const roll =
    input.seedStep !== undefined
      ? deterministicRand(psych.debugSeed, input.seedStep)
      : Math.random();

  // ~22% chance of PURE INTENTIONAL SILENCE (no scare follows—subverts jumpscare conditioning)
  if (roll < 0.22) {
    return {
      kind: 'silence',
      holdMs: 3400,
      caption: 'Ambient room tone recedes into unexpected stillness—nothing follows.',
    };
  }

  // ~20% chance of a Temporal Echo overlap (when distortions allowed)
  if (roll < 0.42 && eff.toggles.environmentalDistortions) {
    const echoes = TEMPORAL_ECHO_REGISTRY.filter(
      (e) =>
        e.archetypes.includes(archetype) &&
        episode.season >= e.minSeason &&
        tension.level >= e.minTension &&
        e.id !== lastRefId
    );
    if (echoes.length > 0) {
      const unseen = echoes.filter((e) => !psych.seenEchoIds.includes(e.id));
      const pool = unseen.length > 0 ? unseen : echoes;
      const pickRoll =
        input.seedStep !== undefined
          ? deterministicRand(psych.debugSeed, input.seedStep + 17)
          : Math.random();
      const chosen = pool[Math.floor(pickRoll * pool.length)];
      return { kind: 'echo', echo: chosen };
    }
  }

  const eligible = getAnomalyEligibilityList(state, episode, archetype, settings, nowMs, {
    dwellSeconds: input.dwellSeconds,
  })
    .filter((item) => item.eligible && item.anomaly.id !== lastRefId)
    .map((item) => item.anomaly);

  if (eligible.length === 0) return null;

  // Prefer unseen Observer/Revelation/higher-priority anomalies via weighted selection
  const weights = eligible.map((a) => {
    const unseenBoost = (psych.anomalyCounts[a.id] ?? 0) === 0 ? 1.8 : 0.65;
    return Math.max(1, a.priority * unseenBoost);
  });
  const total = weights.reduce((acc, w) => acc + w, 0);
  const pickRoll =
    input.seedStep !== undefined
      ? deterministicRand(psych.debugSeed, input.seedStep + 31)
      : Math.random();
  let cursor = pickRoll * total;
  for (let i = 0; i < eligible.length; i++) {
    cursor -= weights[i];
    if (cursor <= 0) return { kind: 'anomaly', anomaly: eligible[i] };
  }
  return { kind: 'anomaly', anomaly: eligible[0] };
}

/* ========================= RECORDING & INVESTIGATION ACTIONS ========================= */
export function recordTriggeredAnomaly(
  psych: PsychologicalState,
  anomaly: EnvironmentalAnomalyDef,
  episode: EpisodeDef,
  archetype: LocationArchetype,
  nowMs: number = Date.now(),
  autoJournal = false
): PsychologicalState {
  const prevCount = psych.anomalyCounts[anomaly.id] ?? 0;
  const nextCounts = { ...psych.anomalyCounts, [anomaly.id]: prevCount + 1 };
  const nextLast = { ...psych.anomalyLastTriggeredAt, [anomaly.id]: nowMs };
  const nextMotifs = Array.from(
    new Set([...psych.seenMotifIds, ...(anomaly.motifIds ?? [])])
  );

  const nextLog: AtmosphericLogEntry[] = [
    {
      id: `alog_${anomaly.id}_${nowMs}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      episodeCode: episode.code,
      year: episode.year,
      archetype,
      tensionLevel: psych.tensionLevel,
      kind: (anomaly.observerClueId ? 'observer' : 'anomaly') as AtmosphericLogEntry['kind'],
      refId: anomaly.id,
      label: anomaly.title,
    },
    ...psych.eventLog,
  ].slice(0, 60);

  let nextJournal = psych.anomalyJournal;
  if (autoJournal && anomaly.investigable) {
    const existing = psych.anomalyJournal[anomaly.id];
    nextJournal = {
      ...psych.anomalyJournal,
      [anomaly.id]: existing
        ? { ...existing, occurrences: existing.occurrences + 1 }
        : {
            anomalyId: anomaly.id,
            title: anomaly.title,
            classification: anomaly.classification,
            locationLabel: episode.locationLabel,
            archetype,
            year: episode.year,
            episodeCode: episode.code,
            observation: anomaly.subtitle,
            actionsTaken: ['observe'],
            linkedEvidenceId: anomaly.linkedEvidenceId,
            relatedPeople: anomaly.relatedPeople,
            playerNote: '',
            status: 'observed',
            isObserverEffect: Boolean(anomaly.observerClueId),
            firstSeenAt: `${episode.code} · ${episode.year}`,
            occurrences: 1,
          },
    };
  }

  return {
    ...psych,
    anomalyCounts: nextCounts,
    anomalyLastTriggeredAt: nextLast,
    anomalyJournal: nextJournal,
    seenMotifIds: nextMotifs,
    eventLog: nextLog,
  };
}

export function applyAnomalyInvestigationAction(
  psych: PsychologicalState,
  anomaly: EnvironmentalAnomalyDef,
  action: AnomalyInvestigationAction,
  episode: EpisodeDef,
  archetype: LocationArchetype,
  personId?: string
): {
  next: PsychologicalState;
  newlyLogged: boolean;
  unlockedObserverClue: string | null;
} {
  const existing = psych.anomalyJournal[anomaly.id];
  const actionsTaken = Array.from(
    new Set<AnomalyInvestigationAction>([...(existing?.actionsTaken ?? []), action])
  );

  let nextStatus: AnomalyInvestigationStatus = existing?.status ?? 'observed';
  if (actionsTaken.length >= 3 && (nextStatus === 'observed' || nextStatus === 'unverified')) {
    nextStatus = 'investigating';
  } else if (action === 'signalos' && nextStatus === 'observed') {
    nextStatus = 'investigating';
  } else if (
    (action === 'photograph' || action === 'record' || action === 'examine') &&
    nextStatus === 'observed'
  ) {
    nextStatus = 'unverified';
  }

  const record: AnomalyJournalRecord = existing
    ? {
        ...existing,
        actionsTaken,
        status: nextStatus,
      }
    : {
        anomalyId: anomaly.id,
        title: anomaly.title,
        classification: anomaly.classification,
        locationLabel: episode.locationLabel,
        archetype,
        year: episode.year,
        episodeCode: episode.code,
        observation: anomaly.subtitle,
        actionsTaken,
        linkedEvidenceId: anomaly.linkedEvidenceId,
        relatedPeople: anomaly.relatedPeople,
        playerNote: '',
        status: nextStatus,
        isObserverEffect: Boolean(anomaly.observerClueId),
        firstSeenAt: `${episode.code} · ${episode.year}`,
        occurrences: Math.max(1, psych.anomalyCounts[anomaly.id] ?? 1),
      };

  const nextAsked = { ...psych.askedCharactersAbout };
  let unlockedObserverClue: string | null = null;
  let nextObserver = [...psych.observerCluesFound];

  if (anomaly.observerClueId && !nextObserver.includes(anomaly.observerClueId)) {
    nextObserver.push(anomaly.observerClueId);
    unlockedObserverClue = anomaly.observerClueId;
  }

  if (action === 'ask_char' && personId) {
    const askedList = nextAsked[anomaly.id] ?? [];
    if (!askedList.includes(personId)) {
      nextAsked[anomaly.id] = [...askedList, personId];
    }
    if (
      anomaly.observerClueId &&
      (personId === 'maren' || personId === 'operator') &&
      !nextObserver.includes('obs_7_cycle_echo')
    ) {
      nextObserver.push('obs_7_cycle_echo');
      unlockedObserverClue = unlockedObserverClue ?? 'obs_7_cycle_echo';
    }
  }

  const nextMotifs = Array.from(
    new Set([...psych.seenMotifIds, ...(anomaly.motifIds ?? [])])
  );

  nextObserver = Array.from(new Set(nextObserver));

  return {
    next: {
      ...psych,
      anomalyJournal: { ...psych.anomalyJournal, [anomaly.id]: record },
      seenMotifIds: nextMotifs,
      observerCluesFound: nextObserver,
      observerStage: nextObserver.length,
      askedCharactersAbout: nextAsked,
    },
    newlyLogged: !existing,
    unlockedObserverClue,
  };
}

/** Sync a SignalOS kernel anomaly directly into the Anomaly Journal & Observer Effect mystery. */
export function registerSignalOsKernelAnomaly(
  psych: PsychologicalState,
  signalOsAnomalyId: string,
  title: string,
  detail: string,
  episode: EpisodeDef
): { next: PsychologicalState; unlockedObserver: boolean } {
  const jId = `sos_${signalOsAnomalyId}`;
  const existing = psych.anomalyJournal[jId];
  const isObs = signalOsAnomalyId === 'anom_old_user' || signalOsAnomalyId === 'anom_ghost_ping';

  const record: AnomalyJournalRecord = existing
    ? { ...existing, occurrences: existing.occurrences + 1 }
    : {
        anomalyId: jId,
        title: `SignalOS: ${title}`,
        classification: signalOsAnomalyId === 'anom_clock_2333' ? 'chronological' : 'electronic',
        locationLabel: 'SignalOS 2.0 Terminal',
        archetype: 'hq',
        year: episode.year,
        episodeCode: episode.code,
        observation: detail,
        actionsTaken: ['observe', 'signalos'],
        relatedPeople: isObs ? ['operator', 'maren'] : ['maren'],
        playerNote: '',
        status: 'investigating',
        isObserverEffect: isObs,
        firstSeenAt: `${episode.code} · ${episode.year}`,
        occurrences: 1,
      };

  const nextObserver = [...psych.observerCluesFound];
  let unlockedObserver = false;
  if (isObs && !nextObserver.includes('obs_4_signalos_uid0')) {
    nextObserver.push('obs_4_signalos_uid0');
    unlockedObserver = true;
  }

  const extraMotifs: string[] = [];
  if (signalOsAnomalyId === 'anom_clock_2333') extraMotifs.push('motif_2333', 'motif_33');
  if (signalOsAnomalyId === 'anom_voice_line') extraMotifs.push('motif_second_ring', 'motif_0212');

  return {
    next: {
      ...psych,
      anomalyJournal: { ...psych.anomalyJournal, [jId]: record },
      observerCluesFound: nextObserver,
      observerStage: nextObserver.length,
      seenMotifIds: Array.from(new Set([...psych.seenMotifIds, ...extraMotifs])),
      eventLog: [
        {
          id: `alog_sos_${signalOsAnomalyId}_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          episodeCode: episode.code,
          year: episode.year,
          archetype: 'hq' as const,
          tensionLevel: psych.tensionLevel,
          kind: (isObs ? 'observer' : 'anomaly') as AtmosphericLogEntry['kind'],
          refId: signalOsAnomalyId,
          label: `SignalOS · ${title}`,
        },
        ...psych.eventLog,
      ].slice(0, 60),
    },
    unlockedObserver,
  };
}

/* ========================= MOTIF PROGRESSION ========================= */
export function getMotifProgressionStage(motif: MotifDef, state: GameState): 0 | 1 | 2 | 3 {
  const psych = getPsychologicalState(state);
  const evidenceMatches = motif.evidenceTriggers.filter((id) =>
    state.discoveredEvidence.includes(id)
  ).length;
  const seenInAnomaly = psych.seenMotifIds.includes(motif.id);

  if (
    state.currentEpisodeIndex >= motif.minEpisodeForStage3 &&
    (evidenceMatches >= 1 || seenInAnomaly || state.confirmedTheories.length >= 3)
  ) {
    return 3;
  }
  if (
    (state.currentEpisodeIndex >= motif.minEpisodeForStage2 && (evidenceMatches >= 1 || seenInAnomaly)) ||
    evidenceMatches >= 2
  ) {
    return 2;
  }
  if (seenInAnomaly || evidenceMatches >= 1 || motif.id === 'motif_33' || motif.id === 'motif_866') {
    return 1;
  }
  return 0;
}

/* ========================= PSYCHOLOGICAL SEQUENCES ========================= */
export function getAvailableSequenceForEpisode(
  state: GameState,
  episode: EpisodeDef,
  settings?: Partial<AccessibilitySettings>
): PsychSequenceDef | null {
  const eff = getEffectivePsychSettings(settings);
  if (!eff.toggles.psychologicalSequences) return null;
  const psych = getPsychologicalState(state);
  return (
    PSYCH_SEQUENCES.find(
      (seq) =>
        seq.unlockEpisodeIndex === episode.index &&
        !psych.seenSequenceIds.includes(seq.id)
    ) ?? null
  );
}

/* ========================= CHARACTER INTELLIGENCE REACTIONS ========================= */
export function getCharacterPsychMoment(
  personId: string,
  episode: EpisodeDef,
  state: GameState,
  tensionLevel: PsychologicalTensionLevel
): CharacterPsychMoment | null {
  const secondCycle = isSecondCycleActive(state);
  const matches = CHARACTER_PSYCH_MOMENTS.filter(
    (m) =>
      m.personId === personId &&
      episode.season >= m.minSeason &&
      tensionLevel >= m.minTension &&
      m.eras.includes(episode.year) &&
      (!m.requiresSecondCycle || secondCycle)
  );
  if (matches.length === 0) return null;
  // Deterministic per episode + person so it feels authored, not erratic flicker
  const preferred = matches.find((m) => m.requiresSecondCycle) ?? matches[matches.length - 1];
  return preferred;
}

export function getCharacterReactionToAnomaly(
  personId: string,
  anomalyId: string,
  episodeYear: YearKey
): { quote: string; skeptical: boolean } | null {
  const def = ANOMALY_REGISTRY.find((a) => a.id === anomalyId);
  if (!def) return null;

  // Respect canonical timeline knowledge boundaries (e.g. Voss 1986 cannot casually discuss 2052)
  if (anomalyId.includes('2052') && !canCharacterKnowEvent(personId, episodeYear, 2019)) {
    return {
      quote:
        '“Twenty fifty-two? You’re staring at wet static and misreading a burned bulb. Give me numbers that belong to this century.”',
      skeptical: true,
    };
  }

  const authored = def.characterReactions?.[personId];
  if (authored) {
    return {
      quote: `“${authored}”`,
      skeptical: personId === 'voss',
    };
  }
  return null;
}

/* ========================= COMPUTE NEXT INTERVAL ========================= */
export function getNextAtmosphereIntervalMs(
  tensionLevel: PsychologicalTensionLevel,
  settings?: Partial<AccessibilitySettings>
): number {
  const eff = getEffectivePsychSettings(settings);
  const baseByLevel: Record<PsychologicalTensionLevel, number> = {
    0: 68000,
    1: 46000,
    2: 36000,
    3: 29000,
    4: 25000,
  };
  return Math.round(baseByLevel[tensionLevel] * eff.intervalMultiplier);
}

export function canUnlockObserverSynthesis(psych: PsychologicalState): boolean {
  const coreCount = psych.observerCluesFound.filter((id) => id !== 'obs_8_synthesis').length;
  return coreCount >= 4 && !psych.observerCluesFound.includes('obs_8_synthesis');
}
