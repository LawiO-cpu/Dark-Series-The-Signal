import type { NpcEmoteState } from '../../../types/exploration';
import type { CharacterArchetypeId } from '../characters/characterRig';

/**
 * Restrained Low-Poly Temporal Noir emotional expression library (v1.49.0 — Character Renaissance).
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
  | 'temporal_disorientation';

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
] as const;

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
    headPitchBias: 0,
    torsoPitchBias: 0,
    blinkRateScale: 1.0,
  },
  suspicion: {
    leftBrowY: -0.005,
    rightBrowY: 0.003,
    leftBrowTilt: -0.18,
    rightBrowTilt: 0.06,
    mouthOpen: 0,
    mouthCurve: -0.22,
    eyeSquint: 0.34,
    headPitchBias: -0.03,
    torsoPitchBias: -0.02,
    blinkRateScale: 0.72,
  },
  concern: {
    leftBrowY: 0.004,
    rightBrowY: 0.004,
    leftBrowTilt: 0.2,
    rightBrowTilt: -0.2,
    mouthOpen: 0.05,
    mouthCurve: -0.35,
    eyeSquint: 0.08,
    headPitchBias: 0.04,
    torsoPitchBias: 0.03,
    blinkRateScale: 1.1,
  },
  fear: {
    leftBrowY: 0.011,
    rightBrowY: 0.011,
    leftBrowTilt: 0.24,
    rightBrowTilt: -0.24,
    mouthOpen: 0.32,
    mouthCurve: -0.55,
    eyeSquint: 0,
    headPitchBias: -0.06,
    torsoPitchBias: -0.045,
    blinkRateScale: 0.38,
  },
  curiosity: {
    leftBrowY: 0.006,
    rightBrowY: 0.001,
    leftBrowTilt: -0.08,
    rightBrowTilt: -0.05,
    mouthOpen: 0.08,
    mouthCurve: 0.14,
    eyeSquint: 0,
    headPitchBias: 0.03,
    torsoPitchBias: 0.025,
    blinkRateScale: 0.95,
  },
  recognition: {
    leftBrowY: 0.009,
    rightBrowY: 0.009,
    leftBrowTilt: 0.04,
    rightBrowTilt: -0.04,
    mouthOpen: 0.18,
    mouthCurve: 0.26,
    eyeSquint: 0.05,
    headPitchBias: -0.02,
    torsoPitchBias: 0.03,
    blinkRateScale: 0.85,
  },
  grief: {
    leftBrowY: 0.003,
    rightBrowY: 0.003,
    leftBrowTilt: 0.28,
    rightBrowTilt: -0.28,
    mouthOpen: 0,
    mouthCurve: -0.68,
    eyeSquint: 0.28,
    headPitchBias: 0.11,
    torsoPitchBias: 0.055,
    blinkRateScale: 1.35,
  },
  determination: {
    leftBrowY: -0.005,
    rightBrowY: -0.005,
    leftBrowTilt: -0.22,
    rightBrowTilt: 0.22,
    mouthOpen: 0,
    mouthCurve: -0.1,
    eyeSquint: 0.26,
    headPitchBias: -0.02,
    torsoPitchBias: 0.02,
    blinkRateScale: 0.78,
  },
  temporal_disorientation: {
    leftBrowY: 0.008,
    rightBrowY: -0.003,
    leftBrowTilt: 0.16,
    rightBrowTilt: 0.14,
    mouthOpen: 0.24,
    mouthCurve: -0.28,
    eyeSquint: 0.12,
    headPitchBias: -0.04,
    torsoPitchBias: -0.025,
    blinkRateScale: 0.65,
  },
};

/**
 * Deterministic natural eyelid blink factor (0 = open, 1 = closed).
 * Uses character-seeded irregular intervals (~3.4s..5.4s) so NPCs never blink in robotic unison.
 */
export function computeBlinkAmount(
  timeSec: number,
  seedOffset = 0,
  blinkRateScale = 1,
  reducedMotion = false
): number {
  if (reducedMotion || blinkRateScale <= 0 || !Number.isFinite(timeSec)) return 0;
  const period = Math.max(2.6, 4.35 / Math.max(0.25, blinkRateScale));
  const localT = ((timeSec + seedOffset) % period + period) % period;
  const blinkDuration = 0.16;
  if (localT >= blinkDuration) return 0;
  const phase = localT / blinkDuration;
  // Quick crisp close, slightly softer reopen
  return phase < 0.42 ? phase / 0.42 : 1 - (phase - 0.42) / 0.58;
}

/**
 * Resolves the active canonical expression from live gameplay, dialogue, memory & anomaly cues.
 */
export function resolveCharacterExpression(params: {
  archetype: CharacterArchetypeId;
  emote?: NpcEmoteState;
  evidenceReaction?: 'match' | 'guarded' | 'anachronism' | null;
  anomalyIntensity?: number;
  tensionLevel?: number;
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

  if (secondCycleActive && archetype !== 'investigator') return 'recognition';
  if (isInspecting) return 'curiosity';
  if (tensionLevel >= 3) return 'fear';
  if (tensionLevel >= 2) return 'concern';
  if (isTalking && archetype === 'maren') return 'curiosity';
  if (isTalking && archetype === 'voss') return 'suspicion';
  if (isTalking && archetype === 'emil') return 'concern';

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
 * Computes frame-deterministic brow, eyelid blink, mouth, squint, and subtle posture targets.
 */
export function computeFacialExpressionTargets(params: {
  expression: CharacterExpressionId;
  timeSec: number;
  archetype?: CharacterArchetypeId;
  isTalking?: boolean;
  reducedMotion?: boolean;
}): FacialExpressionTargets {
  const {
    expression,
    timeSec,
    archetype = 'investigator',
    isTalking = false,
    reducedMotion = false,
  } = params;

  const preset = EXPRESSION_PRESETS[expression] ?? EXPRESSION_PRESETS.neutral;
  const seed = ARCHETYPE_BLINK_SEED[archetype] ?? 0;
  // Spectral Echo maintains an unnerving half-still gaze with rarer slow blinks
  const rateScale = archetype === 'operator' ? preset.blinkRateScale * 0.45 : preset.blinkRateScale;
  const blinkClose = computeBlinkAmount(timeSec, seed, rateScale, reducedMotion);

  const talkWave =
    isTalking && !reducedMotion
      ? Math.max(0, Math.sin(timeSec * 9.5 + seed) * 0.55 + Math.sin(timeSec * 15.2) * 0.3)
      : 0;

  // Gentle organic breathing micro-nod so characters feel present during dialogue pauses
  const subtleDrift = reducedMotion
    ? 0
    : Math.sin(timeSec * 1.45 + seed * 1.3) * (isTalking ? 0.016 : 0.008);
  const subtleTorsoDrift = reducedMotion
    ? 0
    : Math.sin(timeSec * 1.05 + seed) * 0.006;

  return {
    expression,
    leftBrowY: preset.leftBrowY,
    rightBrowY: preset.rightBrowY,
    leftBrowTilt: preset.leftBrowTilt,
    rightBrowTilt: preset.rightBrowTilt,
    blinkClose,
    mouthOpen: Math.min(1, preset.mouthOpen + talkWave * 0.6),
    mouthCurve: preset.mouthCurve,
    eyeSquint: preset.eyeSquint,
    headPitchBias: preset.headPitchBias + subtleDrift,
    torsoPitchBias: preset.torsoPitchBias + subtleTorsoDrift,
  };
}
