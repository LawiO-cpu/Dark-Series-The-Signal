import type {
  DreamJournalRecord,
  GameState,
  PsychologicalState,
} from '../types/game';
import type { DreamSequenceBlueprint } from '../data/dreamSequences';
import { isSecondCycleActive } from './characterEngine';
import { createLocomotionMachineState, type LocomotionMachineState } from '../assets/3d/animations/locomotionBlender';

export interface DynamicDreamContext {
  secondCycle: boolean;
  observerStage: number;
  discoveredEvidenceSet: Set<string>;
  priorChoices: Record<string, string>;
  priorChoiceLine: string | null;
  encounterGreeting: string;
  echoWhisper: string;
  symbolSummary: string;
  preCollectedFragments: string[];
  alreadyCompleted: boolean;
}

export interface DreamSessionState {
  playerX: number;
  playerZ: number;
  velX: number;
  velZ: number;
  facing: 'left' | 'right';
  stridePhase: number;
  breathPhase: number;
  isMoving: boolean;
  actualSpeedMps: number;
  locomotion: LocomotionMachineState;
  collectedFragments: string[];
  echoFollowed: boolean;
  symbolInspected: boolean;
  encounterTalked: boolean;
  radioFreqMhz: number;
  radioLocked: boolean;
  choiceMade: string | null;
  /** 0..1 smooth architectural alignment driven by collected fragments + radio lock. */
  restorationProgress: number;
  portalOpen: boolean;
  echoProgress: number; // 0..1 traveling along startPos -> endPos
  newJournalRecords: DreamJournalRecord[];
  activeCard: DreamActiveCard | null;
  objectiveText: string;
}

export type DreamActiveCard =
  | { kind: 'fragment'; title: string; yearTag: string; body: string; canonicalLink?: string }
  | { kind: 'symbol'; title: string; yearTag: string; body: string }
  | { kind: 'echo'; title: string; yearTag: string; body: string }
  | { kind: 'encounter'; title: string; yearTag: string; body: string; roleLabel: string }
  | { kind: 'choice'; title: string; prompt: string }
  | { kind: 'radio_locked'; title: string; body: string };

export type DreamInteractableKind = 'fragment' | 'symbol' | 'echo' | 'encounter' | 'portal';

export interface DreamInteractableHit {
  kind: DreamInteractableKind;
  id: string;
  label: string;
  x: number;
  z: number;
  dist: number;
}

export interface DreamSessionOutcome {
  sequenceId: string;
  completed: boolean;
  collectedFragments: string[];
  restored: boolean;
  choiceMade: string | null;
  journalRecords: DreamJournalRecord[];
}

function nowTimeStamp(): string {
  try {
    return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '02:12';
  }
}

/**
 * Adapts a dream blueprint to live story state:
 * discovered evidence, previous dream choices, Observer stage, and Second Cycle history.
 */
export function resolveDynamicDreamContext(
  bp: DreamSequenceBlueprint,
  state?: GameState
): DynamicDreamContext {
  const psych: PsychologicalState | undefined = state?.psychological;
  const secondCycle = state ? isSecondCycleActive(state) : false;
  const discoveredEvidenceSet = new Set(state?.discoveredEvidence ?? []);
  const priorChoices = psych?.dreamChoices ?? {};
  const observerStage = psych?.observerStage ?? 0;

  let priorChoiceLine: string | null = null;
  if (bp.encounter.priorChoiceResponse) {
    for (const choiceVal of Object.values(priorChoices)) {
      if (bp.encounter.priorChoiceResponse[choiceVal]) {
        priorChoiceLine = bp.encounter.priorChoiceResponse[choiceVal];
        break;
      }
    }
  }

  let encounterGreeting = bp.encounter.greeting;
  if (secondCycle) {
    encounterGreeting = bp.encounter.secondCycleLine;
  } else if (priorChoiceLine) {
    encounterGreeting = priorChoiceLine;
  } else if (
    bp.encounter.evidenceLine &&
    discoveredEvidenceSet.has(bp.encounter.evidenceLine.evidenceId)
  ) {
    encounterGreeting = bp.encounter.evidenceLine.text;
  }

  const echoWhisper = secondCycle ? bp.echo.cycleEchoWhisper : bp.echo.whisper;
  const symbolSummary =
    secondCycle || observerStage >= 3
      ? bp.symbol.cycleEchoSummary ?? bp.symbol.summary
      : bp.symbol.summary;

  return {
    secondCycle,
    observerStage,
    discoveredEvidenceSet,
    priorChoices,
    priorChoiceLine,
    encounterGreeting,
    echoWhisper,
    symbolSummary,
    preCollectedFragments: psych?.dreamFragments?.[bp.sequenceId] ?? [],
    alreadyCompleted: Boolean(psych?.dreamCompletedIds?.includes(bp.sequenceId)),
  };
}

export function computeDreamObjective(
  bp: DreamSequenceBlueprint,
  fragmentsCount: number,
  radioLocked: boolean,
  portalOpen: boolean
): string {
  const total = bp.fragments.length;
  if (portalOpen) {
    return 'Step into the lit doorway to choose what you carry awake.';
  }
  if (fragmentsCount < total && !radioLocked) {
    return `Gather memory fragments (${fragmentsCount}/${total}) and tune the receiver (${bp.radioTargetMhz.toFixed(1)} MHz · [R]).`;
  }
  if (fragmentsCount < total) {
    return `Gather remaining memory fragments (${fragmentsCount}/${total}).`;
  }
  if (!radioLocked) {
    return `Tune the pocket receiver to ${bp.radioTargetMhz.toFixed(1)} MHz ([R]) to align the room.`;
  }
  return 'The doorway stabilizes ahead.';
}

export function createDreamSessionState(
  bp: DreamSequenceBlueprint,
  ctx: DynamicDreamContext
): DreamSessionState {
  const collected = bp.fragments
    .filter((f) => ctx.preCollectedFragments.includes(f.id))
    .map((f) => f.id);
  const startRadio = Number((bp.radioTargetMhz - 4.2).toFixed(1));
  const clampedStart = startRadio < 20 ? Number((bp.radioTargetMhz + 3.8).toFixed(1)) : startRadio;
  return {
    playerX: bp.spawnPos[0],
    playerZ: bp.spawnPos[1],
    velX: 0,
    velZ: 0,
    facing: 'right',
    stridePhase: 0,
    breathPhase: 0,
    isMoving: false,
    actualSpeedMps: 0,
    locomotion: createLocomotionMachineState(),
    collectedFragments: collected,
    echoFollowed: false,
    symbolInspected: false,
    encounterTalked: false,
    radioFreqMhz: clampedStart,
    radioLocked: false,
    choiceMade: ctx.priorChoices[bp.sequenceId] ?? null,
    restorationProgress: collected.length / (bp.fragments.length + 1),
    portalOpen: false,
    echoProgress: 0,
    newJournalRecords: [],
    activeCard: null,
    objectiveText: computeDreamObjective(bp, collected.length, false, false),
  };
}

/**
 * Pure frame-rate-independent dream movement solver with diagonal normalization,
 * responsive acceleration/deceleration, reliable platform clamping, and
 * displacement-derived stride phase.
 */
export function stepDreamMovement(
  state: DreamSessionState,
  moveX: number,
  moveZ: number,
  brisk: boolean,
  dt: number,
  bounds: DreamSequenceBlueprint['walkBounds']
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const mag = Math.hypot(moveX, moveZ);
  const nx = mag > 1 ? moveX / mag : moveX;
  const nz = mag > 1 ? moveZ / mag : moveZ;

  const maxSpeed = brisk ? 4.4 : 2.95;
  const targetVx = nx * maxSpeed;
  const targetVz = nz * maxSpeed * 0.78;
  const accelLambda = mag > 0.05 ? 14 : 16;

  state.velX += (targetVx - state.velX) * (1 - Math.exp(-accelLambda * safeDt));
  state.velZ += (targetVz - state.velZ) * (1 - Math.exp(-accelLambda * safeDt));

  const prevX = state.playerX;
  const prevZ = state.playerZ;
  state.playerX = Math.max(bounds.minX, Math.min(bounds.maxX, state.playerX + state.velX * safeDt));
  state.playerZ = Math.max(bounds.minZ, Math.min(bounds.maxZ, state.playerZ + state.velZ * safeDt));

  const disp = Math.hypot(state.playerX - prevX, state.playerZ - prevZ);
  state.actualSpeedMps = disp / safeDt;
  state.isMoving = state.actualSpeedMps > 0.14;

  if (state.isMoving) {
    state.stridePhase += disp * 3.15;
    if (Math.abs(state.velX) > 0.08) {
      state.facing = state.velX >= 0 ? 'right' : 'left';
    }
  }
  state.breathPhase += safeDt * 1.45;
}

export function getDreamRadioSignalStrength(
  freqMhz: number,
  bp: DreamSequenceBlueprint
): number {
  const diff = Math.abs(freqMhz - bp.radioTargetMhz);
  if (diff <= bp.radioToleranceMhz) return 1;
  return Math.max(0, 1 - diff / 5.5);
}

export function computeDreamRestorationTarget(
  bp: DreamSequenceBlueprint,
  collectedCount: number,
  radioLocked: boolean
): number {
  const totalSteps = bp.fragments.length + 1;
  const done = collectedCount + (radioLocked ? 1 : 0);
  return Math.min(1, done / totalSteps);
}

export function getEchoWorldPos(
  bp: DreamSequenceBlueprint,
  echoProgress: number
): [number, number] {
  const t = Math.max(0, Math.min(1, echoProgress));
  return [
    bp.echo.startPos[0] + (bp.echo.endPos[0] - bp.echo.startPos[0]) * t,
    bp.echo.startPos[1] + (bp.echo.endPos[1] - bp.echo.startPos[1]) * t,
  ];
}

export function findNearestDreamInteractable(
  session: DreamSessionState,
  bp: DreamSequenceBlueprint,
  maxDist = 2.05
): DreamInteractableHit | null {
  const candidates: DreamInteractableHit[] = [];

  for (const fr of bp.fragments) {
    if (session.collectedFragments.includes(fr.id)) continue;
    const d = Math.hypot(session.playerX - fr.position[0], session.playerZ - fr.position[2]);
    if (d <= maxDist) {
      candidates.push({
        kind: 'fragment',
        id: fr.id,
        label: `Collect · ${fr.title}`,
        x: fr.position[0],
        z: fr.position[2],
        dist: d,
      });
    }
  }

  if (!session.symbolInspected) {
    const d = Math.hypot(
      session.playerX - bp.symbol.position[0],
      session.playerZ - bp.symbol.position[2]
    );
    if (d <= maxDist + 0.35) {
      candidates.push({
        kind: 'symbol',
        id: bp.symbol.id,
        label: `Examine · ${bp.symbol.title}`,
        x: bp.symbol.position[0],
        z: bp.symbol.position[2],
        dist: d,
      });
    }
  }

  if (!session.echoFollowed) {
    const [ex, ez] = getEchoWorldPos(bp, session.echoProgress);
    const d = Math.hypot(session.playerX - ex, session.playerZ - ez);
    if (d <= maxDist + 0.35) {
      candidates.push({
        kind: 'echo',
        id: bp.echo.id,
        label: `Follow · ${bp.echo.label}`,
        x: ex,
        z: ez,
        dist: d,
      });
    }
  }

  const encD = Math.hypot(
    session.playerX - bp.encounter.position[0],
    session.playerZ - bp.encounter.position[1]
  );
  if (encD <= maxDist + 0.4) {
    candidates.push({
      kind: 'encounter',
      id: bp.encounter.id,
      label: `Speak · ${bp.encounter.displayName}`,
      x: bp.encounter.position[0],
      z: bp.encounter.position[1],
      dist: encD,
    });
  }

  if (session.portalOpen) {
    const pd = Math.hypot(session.playerX - bp.portalPos[0], session.playerZ - bp.portalPos[1]);
    if (pd <= maxDist + 0.45) {
      candidates.push({
        kind: 'portal',
        id: 'portal_exit',
        label: 'Awaken · Enter Doorway',
        x: bp.portalPos[0],
        z: bp.portalPos[1],
        dist: pd,
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => a.dist - b.dist);
  return candidates[0];
}

export function createDreamJournalRecord(
  bp: DreamSequenceBlueprint,
  params: {
    id: string;
    kind: DreamJournalRecord['kind'];
    title: string;
    summary: string;
    yearTag: string;
    canonicalLinkLabel?: string;
    episodeCode: string;
  }
): DreamJournalRecord {
  return {
    id: `dj_${bp.sequenceId}_${params.id}`,
    sequenceId: bp.sequenceId,
    season: bp.season,
    kind: params.kind,
    title: params.title,
    summary: params.summary,
    yearTag: params.yearTag,
    isSymbolic: true,
    canonicalLinkLabel: params.canonicalLinkLabel,
    episodeCode: params.episodeCode,
    discoveredAt: nowTimeStamp(),
  };
}

export function triggerDreamInteraction(
  session: DreamSessionState,
  bp: DreamSequenceBlueprint,
  ctx: DynamicDreamContext,
  hit: DreamInteractableHit,
  episodeCode: string
): { soundCue: 'fragment' | 'symbol' | 'echo' | 'talk' | 'portal' } {
  const pushUnique = (rec: DreamJournalRecord) => {
    if (!session.newJournalRecords.some((r) => r.id === rec.id)) {
      session.newJournalRecords.push(rec);
    }
  };

  if (hit.kind === 'fragment') {
    const fr = bp.fragments.find((f) => f.id === hit.id);
    if (fr && !session.collectedFragments.includes(fr.id)) {
      session.collectedFragments.push(fr.id);
      const hasEv = Boolean(fr.linkedEvidenceId && ctx.discoveredEvidenceSet.has(fr.linkedEvidenceId));
      const body = hasEv ? fr.evidenceSummary : fr.baseSummary;
      const canonicalLink = hasEv ? fr.linkedEvidenceLabel : undefined;
      pushUnique(
        createDreamJournalRecord(bp, {
          id: fr.id,
          kind: 'memory_fragment',
          title: fr.title,
          summary: body,
          yearTag: fr.yearTag,
          canonicalLinkLabel: canonicalLink,
          episodeCode,
        })
      );
      session.activeCard = {
        kind: 'fragment',
        title: fr.title,
        yearTag: fr.yearTag,
        body,
        canonicalLink,
      };
      session.portalOpen =
        session.collectedFragments.length >= bp.fragments.length && session.radioLocked;
      session.objectiveText = computeDreamObjective(
        bp,
        session.collectedFragments.length,
        session.radioLocked,
        session.portalOpen
      );
    }
    return { soundCue: 'fragment' };
  }

  if (hit.kind === 'symbol') {
    session.symbolInspected = true;
    pushUnique(
      createDreamJournalRecord(bp, {
        id: bp.symbol.id,
        kind: 'symbol',
        title: bp.symbol.title,
        summary: ctx.symbolSummary,
        yearTag: bp.symbol.yearTag,
        episodeCode,
      })
    );
    session.activeCard = {
      kind: 'symbol',
      title: bp.symbol.title,
      yearTag: bp.symbol.yearTag,
      body: ctx.symbolSummary,
    };
    return { soundCue: 'symbol' };
  }

  if (hit.kind === 'echo') {
    session.echoFollowed = true;
    pushUnique(
      createDreamJournalRecord(bp, {
        id: bp.echo.id,
        kind: 'echo',
        title: bp.echo.label,
        summary: ctx.echoWhisper,
        yearTag: String(bp.echo.year),
        episodeCode,
      })
    );
    session.activeCard = {
      kind: 'echo',
      title: bp.echo.label,
      yearTag: String(bp.echo.year),
      body: ctx.echoWhisper,
    };
    return { soundCue: 'echo' };
  }

  if (hit.kind === 'encounter') {
    session.encounterTalked = true;
    pushUnique(
      createDreamJournalRecord(bp, {
        id: bp.encounter.id,
        kind: 'character_variant',
        title: bp.encounter.displayName,
        summary: ctx.encounterGreeting,
        yearTag: String(bp.encounter.year),
        episodeCode,
      })
    );
    session.activeCard = {
      kind: 'encounter',
      title: bp.encounter.displayName,
      yearTag: String(bp.encounter.year),
      roleLabel: bp.encounter.roleLabel,
      body: ctx.encounterGreeting,
    };
    return { soundCue: 'talk' };
  }

  // Portal awakens choice before exit
  session.activeCard = {
    kind: 'choice',
    title: bp.shortTitle,
    prompt: bp.choicePrompt,
  };
  return { soundCue: 'portal' };
}

export function applyDreamRadioFrequency(
  session: DreamSessionState,
  bp: DreamSequenceBlueprint,
  freqMhz: number,
  episodeCode: string
): boolean {
  const clamped = Math.max(20, Math.min(108, Number(freqMhz.toFixed(1))));
  session.radioFreqMhz = clamped;
  const locked = getDreamRadioSignalStrength(clamped, bp) >= 1;
  if (locked && !session.radioLocked) {
    session.radioLocked = true;
    const rec = createDreamJournalRecord(bp, {
      id: 'restoration',
      kind: 'restoration',
      title: `${bp.radioTargetMhz.toFixed(1)} MHz Alignment`,
      summary: `Locked the dream carrier to ${bp.radioTargetMhz.toFixed(1)} MHz, drawing the fractured architecture back into alignment.`,
      yearTag: String(bp.era),
      episodeCode,
    });
    if (!session.newJournalRecords.some((r) => r.id === rec.id)) {
      session.newJournalRecords.push(rec);
    }
    session.portalOpen = session.collectedFragments.length >= bp.fragments.length;
    session.objectiveText = computeDreamObjective(
      bp,
      session.collectedFragments.length,
      true,
      session.portalOpen
    );
    session.activeCard = {
      kind: 'radio_locked',
      title: `CARRIER LOCKED · ${bp.radioTargetMhz.toFixed(1)} MHz`,
      body: session.portalOpen
        ? 'The fractured floor snaps into place and the doorway ahead opens.'
        : 'The floor slabs settle. Collect the remaining memory fragments to open the doorway.',
    };
    return true;
  }
  return false;
}

export function applyDreamChoice(
  session: DreamSessionState,
  bp: DreamSequenceBlueprint,
  choiceId: string,
  episodeCode: string
): DreamJournalRecord | null {
  const opt = bp.choices.find((c) => c.id === choiceId);
  if (!opt) return null;
  session.choiceMade = choiceId;
  const rec = createDreamJournalRecord(bp, {
    id: `choice_${choiceId}`,
    kind: 'choice',
    title: `Waking Anchor: ${opt.label}`,
    summary: opt.journalSummary,
    yearTag: String(bp.era),
    episodeCode,
  });
  if (!session.newJournalRecords.some((r) => r.id === rec.id)) {
    session.newJournalRecords.push(rec);
  }
  return rec;
}
