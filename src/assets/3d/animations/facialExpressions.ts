import type { NpcEmoteState } from '../../../types/exploration';
import { CHARACTER_ART_BIBLE } from '../characters/characterArtBible';
import type { CharacterArchetypeId } from '../characters/characterRig';

/**
 * Restrained Sculptural Character Noir emotional expression library
 * (v1.49.0 base, extended v1.54.1 — Faces of Blackwood).
 */
export type CharacterExpressionId =
  | 'neutral'
  | 'suspicion'
  | 'concern'
  | 'fear'
  | 'curiosity'
  | 'recognition'
  | 'grief'
  | 'determination'
  | 'temporal_disorientation'
  | 'fatigue'
  | 'conversational';

export const ALL_CHARACTER_EXPRESSIONS: readonly CharacterExpressionId[] = [
  'neutral',
  'suspicion',
  'concern',
  'fear',
  'curiosity',
  'recognition',
  'grief',
  'determination',
  'temporal_disorientation',
  'fatigue',
  'conversational',
] as const;

export type DialogueExpressionTone =
  | 'neutral'
  | 'urgent'
  | 'somber'
  | 'suspicious'
  | 'warm'
  | 'revelation';

export interface FacialExpressionTargets {
  expression: CharacterExpressionId;
  /** Vertical left/right eyebrow offset in local rig meters. */
  leftBrowY: number;
  rightBrowY: number;
  /** Z-tilt radians per eyebrow (+ tilts inner corner down for sternness). */
  leftBrowTilt: number;
  rightBrowTilt: number;
  /** Eyelid closure amount (0 = open, 1 = fully blinked closed). */
  blinkClose: number;
  /** Subtle jaw/mouth opening (0 = closed, 1 = parted in surprise/speech). */
  mouthOpen: number;
  /** Mouth vertical curve bias (-1 = somber downturn, +1 = slight warm recognition). */
  mouthCurve: number;
  /** Lower-lid / eye narrowing squint factor (0..1). */
  eyeSquint: number;
  /** v1.54.1 — Extended morph channels & context-sensitive gaze. */
  browInnerLift: number;
  browFurrow: number;
  lidDrop: number;
  noseSneer: number;
  lipPress: number;
  mouthSmile: number;
  gazeYawOffset: number;
  gazePitchOffset: number;
  /** Subtle posture adjustments fused cleanly with locomotion targets. */
  headPitchBias: number;
  torsoPitchBias: number;
}

interface ExpressionPreset {
  leftBrowY: number;
  rightBrowY: number;
  leftBrowTilt: number;
  rightBrowTilt: number;
  mouthOpen: number;
  mouthCurve: number;
  eyeSquint: number;
  browInnerLift: number;
  browFurrow: number;
  lidDrop: number;
  noseSneer: number;
  lipPress: number;
  mouthSmile: number;
  gazeYawOffset: number;
  gazePitchOffset: number;
  headPitchBias: number;
  torsoPitchBias: number;
  /** Blink cadence multiplier (0 suppresses blink during wide-eyed stare). */
  blinkRateScale: number;
}

const EXPRESSION_PRESETS: Record<CharacterExpressionId, ExpressionPreset> = {
  neutral: {
    leftBrowY: 0,
    rightBrowY: 0,
    leftBrowTilt: 0,
    rightBrowTilt: 0,
    mouthOpen: 0,
    mouthCurve: 0,
    eyeSquint: 0,
    browInnerLift: 0,
    browFurrow: 0,
    lidDrop: 0,
    noseSneer: 0,
    lipPress: 0,
    mouthSmile: 0,
    gazeYawOffset: 0,
    gazePitchOffset: 0,
    headPitchBias: 0,
    torsoPitchBias: 0,
    blinkRateScale: 1.0,
  },
  suspicion: {
    leftBrowY: -0.0045,
    rightBrowY: 0.0022,
    leftBrowTilt: -0.16,
    rightBrowTilt: 0.06,
    mouthOpen: 0,
    mouthCurve: -0.2,
    eyeSquint: 0.36,
    browInnerLift: 0,
    browFurrow: 0.42,
    lidDrop: 0.16,
    noseSneer: 0.22,
    lipPress: 0.32,
    mouthSmile: 0,
    gazeYawOffset: 0.08,
    gazePitchOffset: -0.02,
    headPitchBias: -0.03,
    torsoPitchBias: -0.02,
    blinkRateScale: 0.72,
  },
  concern: {
    leftBrowY: 0.0036,
    rightBrowY: 0.0036,
    leftBrowTilt: 0.18,
    rightBrowTilt: -0.18,
    mouthOpen: 0.04,
    mouthCurve: -0.32,
    eyeSquint: 0.08,
    browInnerLift: 0.56,
    browFurrow: 0.18,
    lidDrop: 0.06,
    noseSneer: 0.05,
    lipPress: 0.12,
    mouthSmile: 0,
    gazeYawOffset: 0,
    gazePitchOffset: 0.02,
    headPitchBias: 0.04,
    torsoPitchBias: 0.028,
    blinkRateScale: 1.1,
  },
  fear: {
    leftBrowY: 0.0095,
    rightBrowY: 0.0095,
    leftBrowTilt: 0.22,
    rightBrowTilt: -0.22,
    mouthOpen: 0.28,
    mouthCurve: -0.48,
    eyeSquint: 0,
    browInnerLift: 0.68,
    browFurrow: 0.14,
    lidDrop: 0,
    noseSneer: 0.16,
    lipPress: 0,
    mouthSmile: 0,
    gazeYawOffset: 0,
    gazePitchOffset: -0.05,
    headPitchBias: -0.055,
    torsoPitchBias: -0.04,
    blinkRateScale: 0.38,
  },
  curiosity: {
    leftBrowY: 0.0052,
    rightBrowY: 0.001,
    leftBrowTilt: -0.07,
    rightBrowTilt: -0.04,
    mouthOpen: 0.06,
    mouthCurve: 0.12,
    eyeSquint: 0.04,
    browInnerLift: 0.18,
    browFurrow: 0.06,
    lidDrop: 0,
    noseSneer: 0,
    lipPress: 0,
    mouthSmile: 0.18,
    gazeYawOffset: -0.03,
    gazePitchOffset: 0.02,
    headPitchBias: 0.028,
    torsoPitchBias: 0.022,
    blinkRateScale: 0.95,
  },
  recognition: {
    leftBrowY: 0.0072,
    rightBrowY: 0.0072,
    leftBrowTilt: 0.03,
    rightBrowTilt: -0.03,
    mouthOpen: 0.14,
    mouthCurve: 0.26,
    eyeSquint: 0.1,
    browInnerLift: 0.2,
    browFurrow: 0,
    lidDrop: 0,
    noseSneer: 0,
    lipPress: 0,
    mouthSmile: 0.42,
    gazeYawOffset: 0,
    gazePitchOffset: -0.01,
    headPitchBias: -0.02,
    torsoPitchBias: 0.028,
    blinkRateScale: 0.85,
  },
  grief: {
    leftBrowY: 0.0025,
    rightBrowY: 0.0025,
    leftBrowTilt: 0.24,
    rightBrowTilt: -0.24,
    mouthOpen: 0,
    mouthCurve: -0.6,
    eyeSquint: 0.26,
    browInnerLift: 0.72,
    browFurrow: 0.26,
    lidDrop: 0.24,
    noseSneer: 0.12,
    lipPress: 0.2,
    mouthSmile: 0,
    gazeYawOffset: -0.04,
    gazePitchOffset: 0.09,
    headPitchBias: 0.1,
    torsoPitchBias: 0.05,
    blinkRateScale: 1.32,
  },
  determination: {
    leftBrowY: -0.0042,
    rightBrowY: -0.0042,
    leftBrowTilt: -0.18,
    rightBrowTilt: 0.18,
    mouthOpen: 0,
    mouthCurve: -0.08,
    eyeSquint: 0.24,
    browInnerLift: 0,
    browFurrow: 0.56,
    lidDrop: 0.1,
    noseSneer: 0.18,
    lipPress: 0.48,
    mouthSmile: 0,
    gazeYawOffset: 0,
    gazePitchOffset: -0.02,
    headPitchBias: -0.02,
    torsoPitchBias: 0.02,
    blinkRateScale: 0.78,
  },
  temporal_disorientation: {
    leftBrowY: 0.0068,
    rightBrowY: -0.0026,
    leftBrowTilt: 0.14,
    rightBrowTilt: 0.12,
    mouthOpen: 0.2,
    mouthCurve: -0.24,
    eyeSquint: 0.12,
    browInnerLift: 0.42,
    browFurrow: 0.34,
    lidDrop: 0.08,
    noseSneer: 0.08,
    lipPress: 0,
    mouthSmile: 0,
    gazeYawOffset: 0.11,
    gazePitchOffset: -0.04,
    headPitchBias: -0.036,
    torsoPitchBias: -0.022,
    blinkRateScale: 0.65,
  },
  fatigue: {
    leftBrowY: -0.0028,
    rightBrowY: -0.0028,
    leftBrowTilt: 0.08,
    rightBrowTilt: -0.08,
    mouthOpen: 0.04,
    mouthCurve: -0.22,
    eyeSquint: 0.22,
    browInnerLift: 0.24,
    browFurrow: 0.12,
    lidDrop: 0.38,
    noseSneer: 0,
    lipPress: 0.08,
    mouthSmile: 0,
    gazeYawOffset: -0.02,
    gazePitchOffset: 0.06,
    headPitchBias: 0.065,
    torsoPitchBias: 0.035,
    blinkRateScale: 1.48,
  },
  conversational: {
    leftBrowY: 0.0018,
    rightBrowY: 0.0012,
    leftBrowTilt: 0.02,
    rightBrowTilt: -0.02,
    mouthOpen: 0.06,
    mouthCurve: 0.08,
    eyeSquint: 0.05,
    browInnerLift: 0.08,
    browFurrow: 0.04,
    lidDrop: 0.02,
    noseSneer: 0,
    lipPress: 0,
    mouthSmile: 0.14,
    gazeYawOffset: 0,
    gazePitchOffset: 0,
    headPitchBias: 0.015,
    torsoPitchBias: 0.012,
    blinkRateScale: 1.04,
  },
};

/**
 * Deterministic natural eyelid blink factor (0 = open, 1 = closed).
 * Uses character-seeded irregular intervals (~3.2s..5.8s) so NPCs never blink in robotic unison.
 */
export function computeBlinkAmount(
  timeSec: number,
  seedOffset = 0,
  blinkRateScale = 1,
  reducedMotion = false
): number {
  if (reducedMotion || blinkRateScale <= 0 || !Number.isFinite(timeSec)) return 0;
  const period = Math.max(2.6, 4.35 / Math.max(0.25, blinkRateScale));
  const localT = (((timeSec + seedOffset) % period) + period) % period;
  const blinkDuration = 0.16;
  if (localT >= blinkDuration) return 0;
  const phase = localT / blinkDuration;
  return phase < 0.42 ? phase / 0.42 : 1 - (phase - 0.42) / 0.58;
}

/**
 * Resolves the active canonical expression from live gameplay, dialogue tone, fatigue,
 * memory & anomaly cues — defaulting to restrained conversational delivery during normal speech.
 */
export function resolveCharacterExpression(params: {
  archetype: CharacterArchetypeId;
  emote?: NpcEmoteState;
  evidenceReaction?: 'match' | 'guarded' | 'anachronism' | null;
  anomalyIntensity?: number;
  tensionLevel?: number;
  fatigueLevel?: number;
  dialogueTone?: DialogueExpressionTone;
  secondCycleActive?: boolean;
  isTalking?: boolean;
  isInspecting?: boolean;
  defaultExpression?: CharacterExpressionId;
}): CharacterExpressionId {
  const {
    archetype,
    emote = 'idle',
    evidenceReaction = null,
    anomalyIntensity = 0,
    tensionLevel = 0,
    fatigueLevel = 0,
    dialogueTone = 'neutral',
    secondCycleActive = false,
    isTalking = false,
    isInspecting = false,
    defaultExpression,
  } = params;

  if (evidenceReaction === 'anachronism') return 'temporal_disorientation';
  if (evidenceReaction === 'match') return 'recognition';
  if (evidenceReaction === 'guarded') return 'suspicion';

  if (anomalyIntensity >= 0.65) {
    return archetype === 'operator' ? 'temporal_disorientation' : 'fear';
  }
  if (anomalyIntensity >= 0.35 && archetype === 'investigator') {
    return 'temporal_disorientation';
  }

  if (emote === 'shaken') {
    return archetype === 'emil' || archetype === 'maren' ? 'grief' : 'fear';
  }
  if (emote === 'guarded') return 'suspicion';
  if (emote === 'tense') return tensionLevel >= 2 ? 'determination' : 'concern';
  if (emote === 'watch_check') return 'suspicion';

  if (dialogueTone === 'somber') return 'grief';
  if (dialogueTone === 'suspicious') return 'suspicion';
  if (dialogueTone === 'warm') return 'recognition';
  if (dialogueTone === 'revelation') return 'curiosity';
  if (dialogueTone === 'urgent') return tensionLevel >= 2 ? 'fear' : 'determination';

  if (secondCycleActive && archetype !== 'investigator') return 'recognition';
  if (fatigueLevel >= 0.6 && !isInspecting) return 'fatigue';
  if (isInspecting) return 'curiosity';
  if (tensionLevel >= 3) return 'fear';
  if (tensionLevel >= 2) return 'concern';
  if (isTalking) return 'conversational';

  return defaultExpression ?? (archetype === 'operator' ? 'temporal_disorientation' : 'neutral');
}

const ARCHETYPE_BLINK_SEED: Record<CharacterArchetypeId, number> = {
  investigator: 0.4,
  voss: 1.7,
  maren: 2.9,
  emil: 0.95,
  hannah: 3.3,
  daniel: 2.15,
  lukas: 1.25,
  jonas: 3.85,
  operator: 0.0,
};

/**
 * Computes frame-deterministic brow, eyelid blink/droop, mouth, 10-morph channels,
 * context-sensitive gaze, and subtle posture targets respecting each character's
 * resting facial expression tendency.
 */
export function computeFacialExpressionTargets(params: {
  expression: CharacterExpressionId;
  timeSec: number;
  archetype?: CharacterArchetypeId;
  isTalking?: boolean;
  fatigueLevel?: number;
  reducedMotion?: boolean;
}): FacialExpressionTargets {
  const {
    expression,
    timeSec,
    archetype = 'investigator',
    isTalking = false,
    fatigueLevel = 0,
    reducedMotion = false,
  } = params;

  const preset = EXPRESSION_PRESETS[expression] ?? EXPRESSION_PRESETS.neutral;
  const tendency = CHARACTER_ART_BIBLE[archetype]?.face?.expressionTendency ?? {
    browRestBias: 0,
    squintRestBias: 0,
    mouthRestCurve: 0,
    blinkRateScale: 1,
  };
  const seed = ARCHETYPE_BLINK_SEED[archetype] ?? 0;
  const clampedFatigue = Math.max(0, Math.min(1, fatigueLevel));

  // Combine expression + character cadence (Operator blinks slowly and rarely)
  const baseCadence = preset.blinkRateScale * tendency.blinkRateScale * (1 + clampedFatigue * 0.25);
  const blinkClose = computeBlinkAmount(timeSec, seed, baseCadence, reducedMotion);

  // Subtle restrained speech lip-sync modulation
  const talkWave =
    isTalking && !reducedMotion
      ? Math.max(0, Math.sin(timeSec * 9.5 + seed) * 0.48 + Math.sin(timeSec * 15.2) * 0.24)
      : 0;
  const microBrowWave =
    isTalking && !reducedMotion ? Math.sin(timeSec * 2.4 + seed) * 0.0014 : 0;

  // Restrained organic gaze micro-saccade so listening characters never stare like mannequins
  const microGazeYaw =
    reducedMotion || archetype === 'operator'
      ? 0
      : Math.sin(timeSec * 0.62 + seed * 1.9) * (isTalking ? 0.032 : 0.02);
  const microGazePitch =
    reducedMotion || archetype === 'operator'
      ? 0
      : Math.cos(timeSec * 0.48 + seed) * 0.012;

  const subtleDrift = reducedMotion
    ? 0
    : Math.sin(timeSec * 1.45 + seed * 1.3) * (isTalking ? 0.014 : 0.007);
  const subtleTorsoDrift = reducedMotion
    ? 0
    : Math.sin(timeSec * 1.05 + seed) * 0.005;

  const lidDrop = Math.min(0.52, preset.lidDrop + clampedFatigue * 0.28);

  return {
    expression,
    leftBrowY: preset.leftBrowY + tendency.browRestBias + microBrowWave,
    rightBrowY: preset.rightBrowY + tendency.browRestBias + microBrowWave * 0.7,
    leftBrowTilt: preset.leftBrowTilt,
    rightBrowTilt: preset.rightBrowTilt,
    blinkClose,
    mouthOpen: Math.min(1, preset.mouthOpen + talkWave * 0.5),
    mouthCurve: Math.max(-1, Math.min(1, preset.mouthCurve + tendency.mouthRestCurve * 0.5)),
    eyeSquint: Math.min(1, preset.eyeSquint + tendency.squintRestBias * 0.6 + clampedFatigue * 0.14),
    browInnerLift: Math.min(1, preset.browInnerLift + clampedFatigue * 0.1),
    browFurrow: Math.min(1, preset.browFurrow),
    lidDrop,
    noseSneer: Math.min(1, preset.noseSneer),
    lipPress: Math.min(1, preset.lipPress),
    mouthSmile: Math.min(1, preset.mouthSmile),
    gazeYawOffset: Math.max(-0.18, Math.min(0.18, preset.gazeYawOffset + microGazeYaw)),
    gazePitchOffset: Math.max(-0.12, Math.min(0.12, preset.gazePitchOffset + microGazePitch)),
    headPitchBias: preset.headPitchBias + subtleDrift + clampedFatigue * 0.03,
    torsoPitchBias: preset.torsoPitchBias + subtleTorsoDrift,
  };
}
