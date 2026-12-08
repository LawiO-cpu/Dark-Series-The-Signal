import {
  CHARACTER_PROFILES,
  CHARACTER_PROPAGATION_RULES,
  EVIDENCE_REACTIONS,
  OPTIONAL_CONVERSATIONS,
  WITNESS_STATEMENTS,
  type OptionalConversationDef,
  type WitnessStatementDef,
} from '../data/characterIntelligence';
import { EVIDENCE_NODES, INVENTORY_ITEMS, PEOPLE } from '../data/world';
import type {
  CharacterEmotionalState,
  CharacterMetricDelta,
  CharacterPromise,
  CharacterRelationState,
  ConversationApproach,
  DialogueNode,
  DialogueOption,
  EpisodeChoice,
  EpisodeDef,
  GameState,
  MemoryTag,
  MissedOptionalEntry,
  RelationshipConsequenceEntry,
  YearKey,
} from '../types/game';

function clamp(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

/** Build fresh multi-dimensional initial states for all 6 canonical cast members. */
export function createInitialCharacterStates(): Record<string, CharacterRelationState> {
  const out: Record<string, CharacterRelationState> = {};
  PEOPLE.forEach((p) => {
    const prof = CHARACTER_PROFILES[p.id];
    const init = prof?.initialMetrics ?? {
      trust: p.baseAffinity,
      suspicion: 30,
      hostility: 15,
      attachment: 35,
      fear: 25,
      cooperation: p.baseAffinity,
      loyalty: 40,
      emotion: 'calm' as CharacterEmotionalState,
    };
    out[p.id] = {
      personId: p.id,
      trust: clamp(init.trust),
      suspicion: clamp(init.suspicion),
      hostility: clamp(init.hostility),
      attachment: clamp(init.attachment),
      fear: clamp(init.fear),
      cooperation: clamp(init.cooperation),
      loyalty: clamp(init.loyalty),
      emotion: init.emotion,
      disclosedInfo: [],
      concealedInfo: prof ? [...prof.initialConcealedIds] : [],
      knownPlayerActions: [],
      memories: [],
      unresolvedConflicts: [],
      timelineMemories: {},
      askedOptionalIds: [],
      presentedEvidenceIds: [],
      playerHypothesis: '',
    };
  });
  return out;
}

/** Backfill/sanitize characterStates safely when migrating legacy v1 saves. */
export function normalizeCharacterStates(
  raw: Record<string, Partial<CharacterRelationState>> | undefined,
  legacyRelations: Record<string, number>
): Record<string, CharacterRelationState> {
  const base = createInitialCharacterStates();
  Object.keys(base).forEach((pid) => {
    const b = base[pid];
    const r = raw?.[pid];
    const legacyTrust = legacyRelations[pid];
    if (!r || typeof r !== 'object') {
      if (typeof legacyTrust === 'number' && Number.isFinite(legacyTrust)) {
        base[pid] = {
          ...b,
          trust: clamp(legacyTrust),
          cooperation: clamp((b.cooperation + legacyTrust) / 2),
        };
      }
      return;
    }
    base[pid] = {
      ...b,
      ...r,
      personId: pid,
      trust: clamp(r.trust ?? legacyTrust ?? b.trust),
      suspicion: clamp(r.suspicion ?? b.suspicion),
      hostility: clamp(r.hostility ?? b.hostility),
      attachment: clamp(r.attachment ?? b.attachment),
      fear: clamp(r.fear ?? b.fear),
      cooperation: clamp(r.cooperation ?? b.cooperation),
      loyalty: clamp(r.loyalty ?? b.loyalty),
      emotion: r.emotion ?? b.emotion,
      disclosedInfo: Array.isArray(r.disclosedInfo) ? r.disclosedInfo : b.disclosedInfo,
      concealedInfo: Array.isArray(r.concealedInfo) ? r.concealedInfo : b.concealedInfo,
      knownPlayerActions: Array.isArray(r.knownPlayerActions) ? r.knownPlayerActions : [],
      memories: Array.isArray(r.memories) ? r.memories : [],
      unresolvedConflicts: Array.isArray(r.unresolvedConflicts) ? r.unresolvedConflicts : [],
      timelineMemories:
        r.timelineMemories && typeof r.timelineMemories === 'object' ? r.timelineMemories : {},
      askedOptionalIds: Array.isArray(r.askedOptionalIds) ? r.askedOptionalIds : [],
      presentedEvidenceIds: Array.isArray(r.presentedEvidenceIds) ? r.presentedEvidenceIds : [],
      playerHypothesis: typeof r.playerHypothesis === 'string' ? r.playerHypothesis : '',
    };
  });
  return base;
}

export function getCharacterState(state: GameState, personId: string): CharacterRelationState {
  const existing = state.characterStates?.[personId];
  if (existing) return existing;
  return normalizeCharacterStates(undefined, state.relations)[personId] ?? createInitialCharacterStates().daniel;
}

export function isSecondCycleActive(state: GameState): boolean {
  return (state.cycleCount ?? 1) >= 2 || state.unlockedEndings.length > 0;
}

/**
 * Pure narrative relationship descriptor (default UI — avoids reducing nuanced
 * relationships to a single raw morality score).
 */
export function describeRelationship(cs: CharacterRelationState): {
  label: string;
  toneCls: string;
  detail: string;
} {
  if (cs.hostility >= 58) {
    return {
      label: 'Actively hostile',
      toneCls: 'border-[#c75a4a]/70 bg-[#1e0d0b] text-[#f29688]',
      detail: 'Direct friction makes them reluctant to linger or share unprompted help.',
    };
  }
  if (cs.attachment >= 72 && cs.trust >= 66) {
    return {
      label: 'Unexpectedly protective',
      toneCls: 'border-[#5aa878]/70 bg-[#0d1f15] text-[#9be0b5]',
      detail: 'They share quiet warnings and look out for you despite the danger.',
    };
  }
  if (cs.trust >= 68 && cs.suspicion <= 34 && cs.cooperation >= 62) {
    return {
      label: 'Open and cooperative',
      toneCls: 'border-[#5ba4a4]/70 bg-[#0b1f21] text-[#9ee0d8]',
      detail: 'They speak candidly and answer follow-up questions without deflecting.',
    };
  }
  if (cs.attachment >= 52 && cs.suspicion >= 48) {
    return {
      label: 'Emotionally conflicted',
      toneCls: 'border-[#d99b43]/70 bg-[#1b150b] text-[#f7cf80]',
      detail: 'Part of them wants to trust you, yet doubts still hold them back.',
    };
  }
  if (cs.suspicion >= 60) {
    return {
      label: 'Suspicious',
      toneCls: 'border-[#b86d42]/70 bg-[#1c120b] text-[#f0b48c]',
      detail: 'They weigh every question carefully and keep sensitive dates close.',
    };
  }
  if (cs.cooperation <= 36) {
    return {
      label: 'Reluctant to cooperate',
      toneCls: 'border-[#64748b]/70 bg-[#0f141c] text-[#b4c0cf]',
      detail: 'Polite appeals alone won’t move them—bring documented proof instead.',
    };
  }
  if (cs.trust >= 54 && cs.hostility <= 26) {
    return {
      label: 'Cautiously optimistic',
      toneCls: 'border-[#6b997c]/65 bg-[#0e1a13] text-[#b0e0c1]',
      detail: 'Willing to listen, though still measuring whether you keep your word.',
    };
  }
  return {
    label: 'Guarded',
    toneCls: 'border-[#334155] bg-[#0b1017] text-[#cbd5e1]',
    detail: 'Measured and careful. Actions and evidence carry more weight than charm.',
  };
}

/**
 * Explicit temporal knowledge safeguard: prevents younger or non-seam-traveling
 * versions of a character from knowing events that have not happened yet.
 */
export function canCharacterKnowEvent(
  personId: string,
  appearanceYear: YearKey,
  eventYear: YearKey
): boolean {
  const prof = CHARACTER_PROFILES[personId];
  if (!prof) return eventYear <= appearanceYear;
  const ceiling = prof.maxKnownYearByAppearance[appearanceYear] ?? appearanceYear;
  return eventYear <= ceiling;
}

/** Infer understandable narrative approach intent for any dialogue option. */
export function inferDialogueApproach(opt: DialogueOption): ConversationApproach {
  if (opt.approach) return opt.approach;
  if (opt.isPresentEvidence || opt.requiresEvidenceId) return 'reveal_evidence';
  const text = `${opt.label} ${opt.tag ?? ''}`.toLowerCase();
  if (text.includes('silent') || text.includes('say nothing')) return 'silent';
  if (text.includes('leave') || text.includes('step back') || text.includes('end ')) return 'end';
  if (text.includes('hide') || text.includes('keep quiet') || text.includes('withhold') || text.includes('don’t tell')) {
    return 'withhold';
  }
  if (text.includes('confront') || text.includes('accuse') || text.includes('lying') || text.includes('admit') || text.includes('demand')) {
    return 'confront';
  }
  if (text.includes('challenge') || text.includes('contradict') || text.includes('impossible') || text.includes('prove')) {
    return 'challenge';
  }
  if (text.includes('promise') || text.includes('deal') || text.includes('trade') || text.includes('share')) {
    return 'negotiate';
  }
  if (text.includes('reassure') || text.includes('calm') || text.includes('sorry') || text.includes('safe') || text.includes('help') || text.includes('trust') || text.includes('care')) {
    return 'reassure';
  }
  if (text.includes('doubt') || text.includes('sure?') || text.includes('hesitate')) {
    return 'doubt';
  }
  if (text.includes('inspect') || text.includes('check') || text.includes('frequency') || text.includes('log') || text.includes('record') || text.includes('date') || text.includes('timestamp')) {
    return 'investigate';
  }
  return 'ask';
}

function applyMetricDelta(cs: CharacterRelationState, d: CharacterMetricDelta): CharacterRelationState {
  // Gradual evolution safeguard: cap single-interaction jumps to avoid wild swings
  const cap = (v?: number) => (v === undefined ? 0 : Math.max(-14, Math.min(14, v)));
  return {
    ...cs,
    trust: clamp(cs.trust + cap(d.trust)),
    suspicion: clamp(cs.suspicion + cap(d.suspicion)),
    hostility: clamp(cs.hostility + cap(d.hostility)),
    attachment: clamp(cs.attachment + cap(d.attachment)),
    fear: clamp(cs.fear + cap(d.fear)),
    cooperation: clamp(cs.cooperation + cap(d.cooperation)),
    loyalty: clamp(cs.loyalty + cap(d.loyalty)),
  };
}

function applyDisclosure(cs: CharacterRelationState, disclosureId?: string): CharacterRelationState {
  if (!disclosureId) return cs;
  const disclosedInfo = cs.disclosedInfo.includes(disclosureId)
    ? cs.disclosedInfo
    : [...cs.disclosedInfo, disclosureId];
  const concealedInfo = cs.concealedInfo.filter((id) => id !== disclosureId);
  return { ...cs, disclosedInfo, concealedInfo };
}

function propagateToNetwork(
  all: Record<string, CharacterRelationState>,
  sourcePersonId: string,
  tag: MemoryTag,
  episode: EpisodeDef
): { states: Record<string, CharacterRelationState>; rippleNotes: string[] } {
  const next = { ...all };
  const rippleNotes: string[] = [];
  for (const rule of CHARACTER_PROPAGATION_RULES) {
    if (rule.sourcePersonId !== sourcePersonId) continue;
    if (!rule.triggerTags.includes(tag)) continue;
    const target = next[rule.targetPersonId];
    if (!target) continue;
    // Respect temporal guard: don't ripple future 2019 actions backward to 1920 Emil
    if (!canCharacterKnowEvent(rule.targetPersonId, episode.year, episode.year)) continue;
    const memId = `prop_${episode.id}_${sourcePersonId}_${rule.targetPersonId}_${tag}`;
    if (target.memories.some((m) => m.id === memId)) continue;
    let updated = applyMetricDelta(target, rule.delta);
    updated = {
      ...updated,
      memories: [
        ...updated.memories.slice(-11),
        {
          id: memId,
          episodeCode: episode.code,
          year: episode.year,
          tag: 'supported_other',
          summary: rule.note,
          aboutPersonId: sourcePersonId,
        },
      ],
    };
    next[rule.targetPersonId] = updated;
    rippleNotes.push(rule.note);
  }
  return { states: next, rippleNotes };
}

function pushLog(
  log: RelationshipConsequenceEntry[],
  entry: RelationshipConsequenceEntry
): RelationshipConsequenceEntry[] {
  if (log.some((e) => e.id === entry.id)) return log;
  return [entry, ...log].slice(0, 40);
}

/** Generate a contextual, non-repetitive memory callback line when speaking with a character. */
export function getMemoryGreeting(
  personId: string,
  episode: EpisodeDef,
  state: GameState
): { text: string; kind: 'memory' | 'promise' | 'temporal' | 'second_cycle' } | null {
  const cs = getCharacterState(state, personId);
  const prof = CHARACTER_PROFILES[personId];
  const promises = (state.promises ?? []).filter((p) => p.personId === personId);

  // Active broken or fulfilled promise takes highest narrative priority
  const broken = promises.find((p) => p.status === 'broken');
  if (broken) {
    return {
      kind: 'promise',
      text: `They still remember the promise left unkept from ${broken.madeInEpisode}: "${broken.summary}"`,
    };
  }
  const kept = promises.find((p) => p.status === 'fulfilled');
  if (kept) {
    return {
      kind: 'promise',
      text: `Keeping your word from ${kept.madeInEpisode} visibly steadies their posture.`,
    };
  }

  // Temporal knowledge inversion note when meeting cross-era versions
  if (personId === 'maren' && episode.year === 1953 && state.completedEpisodes.includes('s1e2')) {
    return {
      kind: 'temporal',
      text: 'Temporal boundary: You remember speaking with Maren in 1986, but this 1953 version has not lived those thirty-three years yet.',
    };
  }
  if (personId === 'maren' && episode.year === 2019 && state.completedEpisodes.includes('s1e2')) {
    return {
      kind: 'temporal',
      text: 'Temporal continuity: For 2019 Maren, your conversation on the porch in 1986 happened thirty-three years ago.',
    };
  }
  if (personId === 'emil' && episode.year === 1920) {
    return {
      kind: 'temporal',
      text: 'Temporal boundary: 1920 Emil knows nothing beyond the November 1920 alignment unless you show him an artifact.',
    };
  }

  // Specific prior memory from an earlier episode (strictly filtering out future leaks!)
  const prior = [...cs.memories]
    .reverse()
    .find(
      (m) =>
        m.episodeCode !== episode.code &&
        canCharacterKnowEvent(personId, episode.year, m.year)
    );
  if (prior) {
    return {
      kind: 'memory',
      text: `Remembers (${prior.episodeCode}): ${prior.summary}`,
    };
  }

  // Active open promise reminder
  const active = promises.find((p) => p.status === 'active' && p.madeInEpisode !== episode.code);
  if (active) {
    return {
      kind: 'promise',
      text: `Open promise (${active.madeInEpisode}): ${active.summary}`,
    };
  }

  // Subtle Second Cycle echo
  if (isSecondCycleActive(state) && prof?.secondCycleEcho && cs.memories.length === 0) {
    return {
      kind: 'second_cycle',
      text: prof.secondCycleEcho,
    };
  }

  return null;
}

/** Update Character Intelligence state when the player chooses a main dialogue option. */
export function applyDialogueInteraction(
  prev: GameState,
  episode: EpisodeDef,
  node: DialogueNode,
  opt: DialogueOption
): {
  characterStates: Record<string, CharacterRelationState>;
  relations: Record<string, number>;
  relationshipLog: RelationshipConsequenceEntry[];
} {
  const states = normalizeCharacterStates(prev.characterStates, prev.relations);
  const pid = opt.relationDelta?.personId ?? node.personId;
  const current = states[pid] ?? getCharacterState(prev, pid);
  const approach = inferDialogueApproach(opt);
  const rawDelta = opt.relationDelta?.delta ?? 0;

  const memId = `dlg_${episode.id}_${node.id}_${opt.id}`;
  const alreadyRecorded = current.memories.some((m) => m.id === memId);

  let updated = current;
  let log = prev.relationshipLog ?? [];
  const relations = { ...prev.relations };

  if (!alreadyRecorded) {
    const metricDelta: CharacterMetricDelta = {
      trust: rawDelta,
      cooperation: Math.round(rawDelta * 0.8),
      suspicion:
        approach === 'withhold'
          ? 6
          : approach === 'confront'
          ? 4
          : rawDelta > 0
          ? -Math.max(1, Math.round(rawDelta * 0.5))
          : rawDelta < 0
          ? Math.abs(rawDelta)
          : 0,
      hostility:
        rawDelta < 0
          ? Math.max(2, Math.abs(Math.round(rawDelta * 0.8)))
          : approach === 'reassure'
          ? -3
          : 0,
      attachment: approach === 'reassure' ? 4 : rawDelta >= 8 ? 4 : 0,
      loyalty: approach === 'negotiate' || rawDelta >= 8 ? 3 : 0,
      fear: approach === 'confront' ? 2 : approach === 'reassure' ? -2 : 0,
    };

    const inferredTag: MemoryTag =
      opt.memoryTag ??
      (opt.isPresentEvidence
        ? 'revealed_evidence'
        : approach === 'withhold'
        ? 'concealed_info'
        : approach === 'confront'
        ? 'accused'
        : approach === 'reassure'
        ? 'helped'
        : rawDelta < 0
        ? 'accused'
        : 'helped');

    const nextEmotion: CharacterEmotionalState =
      opt.emotionShift ??
      (approach === 'reassure' && rawDelta > 0
        ? 'relieved'
        : approach === 'confront' && rawDelta < 0
        ? 'defensive'
        : opt.isPresentEvidence
        ? 'anxious'
        : updated.hostility + (metricDelta.hostility ?? 0) >= 58
        ? 'angry'
        : current.emotion);

    updated = applyMetricDelta(current, metricDelta);
    const prevEraMem = updated.timelineMemories[episode.year] ?? [];
    const summaryText = `Chose "${opt.label.slice(0, 68)}${opt.label.length > 68 ? '…' : ''}"`;

    updated = {
      ...updated,
      emotion: nextEmotion,
      knownPlayerActions: updated.knownPlayerActions.includes(opt.id)
        ? updated.knownPlayerActions
        : [...updated.knownPlayerActions, opt.id],
      memories: [
        ...updated.memories.slice(-11),
        {
          id: memId,
          episodeCode: episode.code,
          year: episode.year,
          tag: inferredTag,
          summary: summaryText,
        },
      ],
      unresolvedConflicts:
        rawDelta <= -5 && !updated.unresolvedConflicts.includes(episode.code)
          ? [...updated.unresolvedConflicts, `Unresolved tension during ${episode.code}`]
          : updated.unresolvedConflicts,
      timelineMemories: {
        ...updated.timelineMemories,
        [episode.year]: [...prevEraMem.slice(-5), `${episode.code}: ${summaryText}`],
      },
      lastInteraction: {
        episodeCode: episode.code,
        year: episode.year,
        summary: summaryText,
        approach,
      },
      conversationEndedEarly: false,
    };

    states[pid] = updated;
    relations[pid] = updated.trust;

    // Network propagation for meaningful actions
    const prop = propagateToNetwork(states, pid, inferredTag, episode);
    Object.assign(states, prop.states);
    Object.keys(prop.states).forEach((k) => {
      relations[k] = prop.states[k].trust;
    });

    // Log ONLY significant narrative milestones (avoid spammy minor notifications)
    if (current.trust < 68 && updated.trust >= 68) {
      const personName = PEOPLE.find((p) => p.id === pid)?.name ?? pid;
      log = pushLog(log, {
        id: `ally_${pid}`,
        episodeCode: episode.code,
        year: episode.year,
        personId: pid,
        kind: 'ally',
        text: `${personName} now speaks as a steady ally.`,
      });
    } else if (opt.isPresentEvidence) {
      const personName = PEOPLE.find((p) => p.id === pid)?.name ?? pid;
      log = pushLog(log, {
        id: `conf_${memId}`,
        episodeCode: episode.code,
        year: episode.year,
        personId: pid,
        kind: 'confrontation',
        text: `Pressed ${personName} with recovered evidence during ${episode.code}.`,
      });
    } else if (rawDelta <= -5) {
      const personName = PEOPLE.find((p) => p.id === pid)?.name ?? pid;
      log = pushLog(log, {
        id: `conflict_${memId}`,
        episodeCode: episode.code,
        year: episode.year,
        personId: pid,
        kind: 'conflict',
        text: `Sharp disagreement left ${personName} guarded after ${episode.code}.`,
      });
    }
  }

  return { characterStates: states, relations, relationshipLog: log };
}

/** Present an evidence node or inventory item directly to the active speaker. */
export function evaluateAndApplyEvidencePresentation(
  prev: GameState,
  episode: EpisodeDef,
  personId: string,
  targetId: string
): {
  reply: string;
  matched: boolean;
  alreadyPresented: boolean;
  anachronism: boolean;
  unlockedContradiction?: WitnessStatementDef;
  characterStates: Record<string, CharacterRelationState>;
  relations: Record<string, number>;
  discoveredContradictions: string[];
  relationshipLog: RelationshipConsequenceEntry[];
} {
  const states = normalizeCharacterStates(prev.characterStates, prev.relations);
  const current = states[personId] ?? getCharacterState(prev, personId);
  const relations = { ...prev.relations };
  let contradictions = prev.discoveredContradictions ?? [];
  let log = prev.relationshipLog ?? [];

  const evNode = EVIDENCE_NODES.find((e) => e.id === targetId);
  const invItem = INVENTORY_ITEMS.find((i) => i.id === targetId);
  const label = evNode?.title ?? invItem?.name ?? targetId;
  const itemYear: YearKey | 'ALL' = evNode?.year ?? invItem?.yearOrigin ?? 1986;
  const personName = PEOPLE.find((p) => p.id === personId)?.name ?? personId;

  const alreadyPresented = current.presentedEvidenceIds.includes(targetId);
  const authored = EVIDENCE_REACTIONS.find(
    (r) => r.personId === personId && r.targetId === targetId
  );

  // Check if presenting future-year evidence to a younger/earlier-era version
  const anachronism =
    typeof itemYear === 'number' && !canCharacterKnowEvent(personId, episode.year, itemYear);

  if (alreadyPresented) {
    return {
      reply: authored
        ? `${personName} nods briefly. "You already showed me ${label}. My answer hasn’t changed."`
        : `${personName} glances away. "We already went over ${label}."`,
      matched: Boolean(authored),
      alreadyPresented: true,
      anachronism,
      characterStates: states,
      relations,
      discoveredContradictions: contradictions,
      relationshipLog: log,
    };
  }

  if (authored) {
    const useYounger =
      authored.isAnachronismForYounger &&
      authored.youngerYearMax !== undefined &&
      episode.year <= authored.youngerYearMax &&
      authored.youngerReply;
    const replyText = useYounger ? authored.youngerReply! : authored.reply;

    let updated = applyMetricDelta(current, authored.delta);
    updated = applyDisclosure(updated, authored.disclosesId);
    const prevEraMem = updated.timelineMemories[episode.year] ?? [];
    updated = {
      ...updated,
      emotion: authored.emotion,
      presentedEvidenceIds: [...updated.presentedEvidenceIds, targetId],
      memories: [
        ...updated.memories.slice(-11),
        {
          id: `pres_${episode.id}_${personId}_${targetId}`,
          episodeCode: episode.code,
          year: episode.year,
          tag: authored.memoryTag,
          summary: authored.summary,
        },
      ],
      timelineMemories: {
        ...updated.timelineMemories,
        [episode.year]: [...prevEraMem.slice(-5), `${episode.code}: ${authored.summary}`],
      },
      lastInteraction: {
        episodeCode: episode.code,
        year: episode.year,
        summary: authored.summary,
        approach: 'reveal_evidence',
      },
    };
    states[personId] = updated;
    relations[personId] = updated.trust;

    const prop = propagateToNetwork(states, personId, authored.memoryTag, episode);
    Object.assign(states, prop.states);
    Object.keys(prop.states).forEach((k) => {
      relations[k] = prop.states[k].trust;
    });

    let unlockedContradiction: WitnessStatementDef | undefined;
    if (authored.unlocksContradictionId) {
      unlockedContradiction = WITNESS_STATEMENTS.find(
        (s) => s.id === authored.unlocksContradictionId
      );
      if (unlockedContradiction && !contradictions.includes(unlockedContradiction.id)) {
        contradictions = [...contradictions, unlockedContradiction.id];
        log = pushLog(log, {
          id: `contra_${unlockedContradiction.id}`,
          episodeCode: episode.code,
          year: episode.year,
          personId,
          kind: 'contradiction',
          text: `Contradiction uncovered with ${personName}: ${unlockedContradiction.contradictionTitle ?? label}.`,
        });
      }
    }

    if (authored.consequenceNote) {
      log = pushLog(log, {
        id: `disc_${personId}_${targetId}`,
        episodeCode: episode.code,
        year: episode.year,
        personId,
        kind: 'disclosure',
        text: authored.consequenceNote,
      });
    }

    return {
      reply: replyText,
      matched: true,
      alreadyPresented: false,
      anachronism: Boolean(anachronism || useYounger),
      unlockedContradiction,
      characterStates: states,
      relations,
      discoveredContradictions: contradictions,
      relationshipLog: log,
    };
  }

  // Anachronistic non-matched future evidence reaction
  if (anachronism && typeof itemYear === 'number') {
    const updated = applyMetricDelta(current, { suspicion: 4, fear: 5 });
    updated.emotion = 'confused';
    updated.presentedEvidenceIds = [...updated.presentedEvidenceIds, targetId];
    updated.lastInteraction = {
      episodeCode: episode.code,
      year: episode.year,
      summary: `Showed anachronistic ${itemYear} evidence (${label})`,
      approach: 'reveal_evidence',
    };
    states[personId] = updated;
    relations[personId] = updated.trust;
    return {
      reply: `${personName} freezes at the ${itemYear} marking on ${label}. "That date hasn’t happened yet. Either this is a forgery, or neither of us should be holding it in ${episode.year}."`,
      matched: false,
      alreadyPresented: false,
      anachronism: true,
      characterStates: states,
      relations,
      discoveredContradictions: contradictions,
      relationshipLog: log,
    };
  }

  // Weak or irrelevant evidence — realistic skeptical reaction, small suspicion rise (no free confession!)
  const updated = applyMetricDelta(current, { trust: -2, suspicion: 4 });
  updated.emotion = current.suspicion >= 50 ? 'defensive' : current.emotion;
  updated.presentedEvidenceIds = [...updated.presentedEvidenceIds, targetId];
  updated.lastInteraction = {
    episodeCode: episode.code,
    year: episode.year,
    summary: `Presented unrelated item (${label})`,
    approach: 'reveal_evidence',
  };
  states[personId] = updated;
  relations[personId] = updated.trust;

  return {
    reply:
      personId === 'voss'
        ? `Voss barely glances at ${label}. "That doesn’t tie me or my report to anything. Don’t throw random exhibits at an officer."`
        : personId === 'maren'
        ? `Maren tilts her head. "${label} is interesting, certainly—but it doesn’t establish what you’re implying."`
        : personId === 'operator'
        ? `Static crackles. "${label} is outside this frequency. Stay focused on what contradicts the log."`
        : `${personName} examines ${label} carefully, then shakes their head. "I’m not sure what I’m supposed to see here."`,
    matched: false,
    alreadyPresented: false,
    anachronism: false,
    characterStates: states,
    relations,
    discoveredContradictions: contradictions,
    relationshipLog: log,
  };
}

/** Check which optional conversations are currently eligible for an episode & speaker. */
export function getAvailableOptionalConvos(
  episodeId: string,
  personId: string,
  state: GameState
): { def: OptionalConversationDef; asked: boolean; lockedReason?: string }[] {
  const cs = getCharacterState(state, personId);
  const secondCycle = isSecondCycleActive(state);
  return OPTIONAL_CONVERSATIONS.filter(
    (c) => c.episodeId === episodeId && c.personId === personId
  )
    .filter((c) => !c.requiresSecondCycle || secondCycle)
    .map((def) => {
      const asked = cs.askedOptionalIds.includes(def.id);
      if (asked) return { def, asked: true };
      if (def.requiresEvidenceId && !state.discoveredEvidence.includes(def.requiresEvidenceId)) {
        const ev = EVIDENCE_NODES.find((e) => e.id === def.requiresEvidenceId);
        return { def, asked: false, lockedReason: `Requires evidence: ${ev?.title ?? def.requiresEvidenceId}` };
      }
      if (def.requiresMinTrust !== undefined && cs.trust < def.requiresMinTrust) {
        return { def, asked: false, lockedReason: 'They are not comfortable sharing this yet.' };
      }
      if (def.requiresMaxHostility !== undefined && cs.hostility > def.requiresMaxHostility) {
        return { def, asked: false, lockedReason: 'Closed while hostility remains high.' };
      }
      if (def.requiresMaxSuspicion !== undefined && cs.suspicion > def.requiresMaxSuspicion) {
        return { def, asked: false, lockedReason: 'Closed while suspicion remains high.' };
      }
      return { def, asked: false };
    });
}

/** Apply a one-time optional or Second Cycle conversation interaction (duplicate-safe). */
export function applyOptionalConversation(
  prev: GameState,
  episode: EpisodeDef,
  def: OptionalConversationDef
): {
  characterStates: Record<string, CharacterRelationState>;
  relations: Record<string, number>;
  promises: CharacterPromise[];
  relationshipLog: RelationshipConsequenceEntry[];
  applied: boolean;
} {
  const states = normalizeCharacterStates(prev.characterStates, prev.relations);
  const current = states[def.personId] ?? getCharacterState(prev, def.personId);
  const relations = { ...prev.relations };
  let promises = prev.promises ?? [];
  let log = prev.relationshipLog ?? [];

  if (current.askedOptionalIds.includes(def.id)) {
    return {
      characterStates: states,
      relations,
      promises,
      relationshipLog: log,
      applied: false,
    };
  }

  let updated = applyMetricDelta(current, def.delta);
  updated = applyDisclosure(updated, def.disclosesId);
  const prevEraMem = updated.timelineMemories[episode.year] ?? [];
  updated = {
    ...updated,
    emotion: def.emotion,
    askedOptionalIds: [...updated.askedOptionalIds, def.id],
    memories: [
      ...updated.memories.slice(-11),
      {
        id: `opt_${def.id}`,
        episodeCode: episode.code,
        year: episode.year,
        tag: def.memoryTag,
        summary: def.consequenceNote ?? def.label,
        aboutPersonId: def.aboutPersonId,
      },
    ],
    timelineMemories: {
      ...updated.timelineMemories,
      [episode.year]: [...prevEraMem.slice(-5), `${episode.code}: ${def.label}`],
    },
    lastInteraction: {
      episodeCode: episode.code,
      year: episode.year,
      summary: def.label,
      approach: def.approach,
    },
  };
  states[def.personId] = updated;
  relations[def.personId] = updated.trust;

  const prop = propagateToNetwork(states, def.personId, def.memoryTag, episode);
  Object.assign(states, prop.states);
  Object.keys(prop.states).forEach((k) => {
    relations[k] = prop.states[k].trust;
  });

  if (def.createsPromise && !promises.some((p) => p.id === def.createsPromise!.id)) {
    promises = [
      ...promises,
      {
        id: def.createsPromise.id,
        personId: def.personId,
        madeInEpisode: episode.code,
        madeInYear: episode.year,
        summary: def.createsPromise.summary,
        status: 'active',
      },
    ];
    log = pushLog(log, {
      id: `pmade_${def.createsPromise.id}`,
      episodeCode: episode.code,
      year: episode.year,
      personId: def.personId,
      kind: 'promise_made',
      text: def.createsPromise.summary,
    });
  } else if (def.consequenceNote) {
    log = pushLog(log, {
      id: `optlog_${def.id}`,
      episodeCode: episode.code,
      year: episode.year,
      personId: def.personId,
      kind: def.category === 'warning' ? 'warning' : 'disclosure',
      text: def.consequenceNote,
    });
  }

  return {
    characterStates: states,
    relations,
    promises,
    relationshipLog: log,
    applied: true,
  };
}

/** Explicitly challenge a witnessed statement once contradicting evidence is held. */
export function applyStatementChallenge(
  prev: GameState,
  episode: EpisodeDef,
  stmt: WitnessStatementDef
): {
  characterStates: Record<string, CharacterRelationState>;
  relations: Record<string, number>;
  discoveredContradictions: string[];
  relationshipLog: RelationshipConsequenceEntry[];
  applied: boolean;
} {
  const contradictions = prev.discoveredContradictions ?? [];
  const states = normalizeCharacterStates(prev.characterStates, prev.relations);
  const relations = { ...prev.relations };
  let log = prev.relationshipLog ?? [];

  if (contradictions.includes(stmt.id)) {
    return {
      characterStates: states,
      relations,
      discoveredContradictions: contradictions,
      relationshipLog: log,
      applied: false,
    };
  }

  const current = states[stmt.personId] ?? getCharacterState(prev, stmt.personId);
  let updated = applyMetricDelta(current, stmt.followUpDelta ?? { trust: 4, cooperation: 5 });
  updated = applyDisclosure(updated, stmt.disclosesId);
  updated = {
    ...updated,
    emotion: stmt.followUpEmotion ?? 'defensive',
    memories: [
      ...updated.memories.slice(-11),
      {
        id: `stmt_${stmt.id}`,
        episodeCode: episode.code,
        year: episode.year,
        tag: 'discovered_secret',
        summary: `Challenged discrepancy: ${stmt.contradictionTitle ?? stmt.quote.slice(0, 42)}`,
      },
    ],
    lastInteraction: {
      episodeCode: episode.code,
      year: episode.year,
      summary: `Resolved statement discrepancy (${stmt.contradictionTitle ?? 'timeline'})`,
      approach: 'challenge',
    },
  };
  states[stmt.personId] = updated;
  relations[stmt.personId] = updated.trust;

  const personName = PEOPLE.find((p) => p.id === stmt.personId)?.name ?? stmt.personId;
  log = pushLog(log, {
    id: `contra_${stmt.id}`,
    episodeCode: episode.code,
    year: episode.year,
    personId: stmt.personId,
    kind: 'contradiction',
    text: `Uncovered discrepancy with ${personName}: ${stmt.contradictionTitle ?? stmt.episodeCode}.`,
  });

  return {
    characterStates: states,
    relations,
    discoveredContradictions: [...contradictions, stmt.id],
    relationshipLog: log,
    applied: true,
  };
}

/** Sync episode decisions into Character Intelligence & resolve open promises cleanly. */
export function applyDecisionToCharacters(
  prev: GameState,
  episode: EpisodeDef,
  choice: EpisodeChoice
): {
  characterStates: Record<string, CharacterRelationState>;
  relations: Record<string, number>;
  promises: CharacterPromise[];
  relationshipLog: RelationshipConsequenceEntry[];
  missedOptionalConvos: MissedOptionalEntry[];
} {
  const states = normalizeCharacterStates(prev.characterStates, prev.relations);
  const relations = { ...prev.relations };
  let promises = [...(prev.promises ?? [])];
  let log = prev.relationshipLog ?? [];

  // Apply episode choice relation delta gradually
  if (choice.relationDelta) {
    const pid = choice.relationDelta.personId;
    const cur = states[pid] ?? getCharacterState(prev, pid);
    const d = choice.relationDelta.delta;
    const upd = applyMetricDelta(cur, {
      trust: d,
      cooperation: Math.round(d * 0.7),
      loyalty: d > 0 ? Math.round(d * 0.5) : -Math.abs(Math.round(d * 0.5)),
      suspicion: d > 0 ? -Math.round(d * 0.4) : Math.abs(Math.round(d * 0.6)),
    });
    upd.memories = [
      ...upd.memories.slice(-11),
      {
        id: `dec_${episode.id}_${choice.id}`,
        episodeCode: episode.code,
        year: episode.year,
        tag: d >= 0 ? 'helped' : 'ignored_warning',
        summary: choice.title,
      },
    ];
    states[pid] = upd;
    relations[pid] = upd.trust;
  }

  // Deterministic promise fulfilment / breaking checks based on choice meaning
  const cLower = `${choice.id} ${choice.title} ${choice.summary}`.toLowerCase();
  promises = promises.map((p) => {
    if (p.status !== 'active') return p;
    const personName = PEOPLE.find((x) => x.id === p.personId)?.name ?? p.personId;

    if (p.id === 'prom_voss_share' && (episode.id === 's1e4' || episode.id === 's2e4')) {
      const kept = cLower.includes('share') || cLower.includes('report') || cLower.includes('log') || cLower.includes('publish') || cLower.includes('copy');
      const broke = cLower.includes('burn') || cLower.includes('hide') || cLower.includes('erase') || cLower.includes('bury');
      if (kept || broke) {
        const cur = states[p.personId];
        if (cur) {
          const upd = applyMetricDelta(
            cur,
            kept
              ? { trust: 9, loyalty: 8, cooperation: 8, suspicion: -8 }
              : { trust: -10, suspicion: 12, hostility: 8, loyalty: -8 }
          );
          upd.emotion = kept ? 'relieved' : 'angry';
          upd.memories = [
            ...upd.memories.slice(-11),
            {
              id: `prom_res_${p.id}`,
              episodeCode: episode.code,
              year: episode.year,
              tag: kept ? 'kept_promise' : 'broke_promise',
              summary: kept ? 'Kept your word to share verified records.' : 'Withheld key records after promising transparency.',
            },
          ];
          states[p.personId] = upd;
          relations[p.personId] = upd.trust;
        }
        log = pushLog(log, {
          id: `pres_${p.id}`,
          episodeCode: episode.code,
          year: episode.year,
          personId: p.personId,
          kind: kept ? 'promise_kept' : 'promise_broken',
          text: kept
            ? `Fulfilled promise to ${personName} during ${episode.code}.`
            : `Broke earlier promise to ${personName} during ${episode.code}.`,
        });
        return { ...p, status: kept ? 'fulfilled' : 'broken', resolvedInEpisode: episode.code };
      }
    }

    if (p.id === 'prom_maren_archive' && episode.id === 's2e4') {
      const broke = cLower.includes('burn') || cLower.includes('destroy') || cLower.includes('erase');
      const kept = !broke;
      const cur = states[p.personId];
      if (cur) {
        const upd = applyMetricDelta(
          cur,
          kept
            ? { trust: 9, loyalty: 9, cooperation: 7, suspicion: -7 }
            : { trust: -11, suspicion: 11, hostility: 9, loyalty: -9 }
        );
        upd.emotion = kept ? 'relieved' : 'angry';
        upd.memories = [
          ...upd.memories.slice(-11),
          {
            id: `prom_res_${p.id}`,
            episodeCode: episode.code,
            year: episode.year,
            tag: kept ? 'kept_promise' : 'broke_promise',
            summary: kept ? 'Protected the restricted 1953 archive.' : 'Destroyed records Maren asked you to safeguard.',
          },
        ];
        states[p.personId] = upd;
        relations[p.personId] = upd.trust;
      }
      log = pushLog(log, {
        id: `pres_${p.id}`,
        episodeCode: episode.code,
        year: episode.year,
        personId: p.personId,
        kind: kept ? 'promise_kept' : 'promise_broken',
        text: kept
          ? `Fulfilled promise to protect ${personName}’s archive in ${episode.code}.`
          : `Broke promise to safeguard ${personName}’s archive in ${episode.code}.`,
      });
      return { ...p, status: kept ? 'fulfilled' : 'broken', resolvedInEpisode: episode.code };
    }

    if (p.id === 'prom_daniel_home' && episode.id === 's3e5') {
      const kept = choice.routeLean === 'PROTECTOR' || cLower.includes('daniel') || cLower.includes('save') || cLower.includes('home');
      const cur = states.daniel;
      if (cur) {
        const upd = applyMetricDelta(
          cur,
          kept
            ? { trust: 10, attachment: 10, loyalty: 10, fear: -10 }
            : { trust: -6, attachment: -4, fear: 6 }
        );
        upd.emotion = kept ? 'relieved' : 'grieving';
        states.daniel = upd;
        relations.daniel = upd.trust;
      }
      log = pushLog(log, {
        id: `pres_${p.id}`,
        episodeCode: episode.code,
        year: episode.year,
        personId: p.personId,
        kind: kept ? 'promise_kept' : 'promise_broken',
        text: kept
          ? 'Honored your River Road promise to put Daniel first at the Origin.'
          : 'Put the wider timeline ahead of your earlier promise to Daniel.',
      });
      return { ...p, status: kept ? 'fulfilled' : 'broken', resolvedInEpisode: episode.code };
    }

    return p;
  });

  // Record missed optional conversations for this episode in a spoiler-conscious way
  const existingMissed = prev.missedOptionalConvos ?? [];
  const nextMissed = [...existingMissed];
  const secondCycle = isSecondCycleActive(prev);
  OPTIONAL_CONVERSATIONS.filter(
    (c) => c.episodeId === episode.id && (!c.requiresSecondCycle || secondCycle)
  ).forEach((c) => {
    const cs = states[c.personId];
    const asked = cs?.askedOptionalIds.includes(c.id);
    if (!asked && !nextMissed.some((m) => m.id === c.id)) {
      nextMissed.push({
        id: c.id,
        episodeCode: episode.code,
        personId: c.personId,
        hint: c.missedHint,
      });
    }
  });

  return {
    characterStates: states,
    relations,
    promises,
    relationshipLog: log,
    missedOptionalConvos: nextMissed,
  };
}

/** Return witness statements encountered so far for a given person (no future spoilers!). */
export function getEncounteredStatements(
  personId: string,
  state: GameState,
  currentEpisodeIndex: number
): WitnessStatementDef[] {
  const epOrder: Record<string, number> = {
    s1e1: 0, s1e2: 1, s1e3: 2, s1e4: 3, s1e5: 4,
    s2e1: 5, s2e2: 6, s2e3: 7, s2e4: 8, s2e5: 9,
    s3e1: 10, s3e2: 11, s3e3: 12, s3e4: 13, s3e5: 14,
  };
  const maxSeen = Math.max(currentEpisodeIndex, state.highestEpisodeIndex);
  return WITNESS_STATEMENTS.filter(
    (s) => s.personId === personId && (epOrder[s.episodeId] ?? 99) <= maxSeen
  );
}
