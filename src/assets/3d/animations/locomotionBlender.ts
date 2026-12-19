import * as THREE from 'three';
import type { CharacterPose, NpcEmoteState, NpcIdleActivity } from '../../../types/exploration';
import type { CharacterArchetypeId, CharacterRig3D } from '../characters/characterRig';

export interface CharacterPerformanceProfile {
  archetype: CharacterArchetypeId;
  postureLean: number;
  headTilt: number;
  strideAmpScale: number;
  gestureEnergy: number;
  shoulderGuard: number;
}

export const CHARACTER_PERFORMANCE_PROFILES: Record<CharacterArchetypeId, CharacterPerformanceProfile> = {
  investigator: { archetype: 'investigator', postureLean: 0.02, headTilt: 0.02, strideAmpScale: 1.0, gestureEnergy: 0.9, shoulderGuard: 0.07 },
  voss: { archetype: 'voss', postureLean: -0.02, headTilt: 0.01, strideAmpScale: 0.92, gestureEnergy: 0.65, shoulderGuard: 0.12 },
  maren: { archetype: 'maren', postureLean: 0.03, headTilt: 0.04, strideAmpScale: 0.96, gestureEnergy: 1.05, shoulderGuard: 0.06 },
  emil: { archetype: 'emil', postureLean: 0.05, headTilt: 0.06, strideAmpScale: 0.88, gestureEnergy: 0.95, shoulderGuard: 0.08 },
  hannah: { archetype: 'hannah', postureLean: 0.01, headTilt: -0.02, strideAmpScale: 1.08, gestureEnergy: 1.15, shoulderGuard: 0.05 },
  daniel: { archetype: 'daniel', postureLean: 0.04, headTilt: 0.05, strideAmpScale: 1.12, gestureEnergy: 1.1, shoulderGuard: 0.14 },
  lukas: { archetype: 'lukas', postureLean: 0.03, headTilt: 0.02, strideAmpScale: 0.98, gestureEnergy: 0.8, shoulderGuard: 0.09 },
  jonas: { archetype: 'jonas', postureLean: 0.01, headTilt: 0.03, strideAmpScale: 0.94, gestureEnergy: 0.72, shoulderGuard: 0.11 },
  operator: { archetype: 'operator', postureLean: -0.01, headTilt: 0.0, strideAmpScale: 0.85, gestureEnergy: 0.55, shoulderGuard: 0.04 },
};

export function getCharacterPerformanceProfile(id: CharacterArchetypeId): CharacterPerformanceProfile {
  return CHARACTER_PERFORMANCE_PROFILES[id] ?? CHARACTER_PERFORMANCE_PROFILES.investigator;
}

export interface CharacterMotionTargets {
  pelvisY: number;
  torsoPitch: number;
  torsoRoll: number;
  headPitch: number;
  headYaw: number;
  leftHipX: number;
  leftKneeX: number;
  rightHipX: number;
  rightKneeX: number;
  leftShoulderX: number;
  leftShoulderZ: number;
  leftElbowX: number;
  rightShoulderX: number;
  rightShoulderZ: number;
  rightElbowX: number;
  scarf1X: number;
  scarf2X: number;
}

const DEFAULT_TARGETS: CharacterMotionTargets = {
  pelvisY: 0.72,
  torsoPitch: 0.02,
  torsoRoll: 0,
  headPitch: 0.03,
  headYaw: 0,
  leftHipX: 0,
  leftKneeX: 0.04,
  rightHipX: 0,
  rightKneeX: 0.04,
  leftShoulderX: 0.05,
  leftShoulderZ: -0.07,
  leftElbowX: -0.18,
  rightShoulderX: 0.04,
  rightShoulderZ: 0.07,
  rightElbowX: -0.22,
  scarf1X: 0.12,
  scarf2X: 0.18,
};

/**
 * Pure deterministic target solver for Investigator locomotion, aiming, turn, crouch, pickup & radio.
 * Exposed cleanly for unit verification as well as 60fps Three.js damping.
 */
export function computeInvestigatorTargets(params: {
  pose: CharacterPose;
  stridePhase: number;
  breathPhase: number;
  flashlightOn: boolean;
  aimPitchRad?: number;
  reducedMotion?: boolean;
  anomalyShake?: number;
  tensionLevel?: number;
  archetype?: CharacterArchetypeId;
}): CharacterMotionTargets {
  const {
    pose,
    stridePhase,
    breathPhase,
    flashlightOn,
    aimPitchRad = 0,
    reducedMotion = false,
    anomalyShake = 0,
    tensionLevel = 0,
    archetype = 'investigator',
  } = params;

  const prof = getCharacterPerformanceProfile(archetype);
  const t: CharacterMotionTargets = { ...DEFAULT_TARGETS };
  const clampedTension = THREE.MathUtils.clamp(tensionLevel, 0, 4);
  const breath = reducedMotion ? 0 : Math.sin(breathPhase * (1 + clampedTension * 0.14));
  const tensionShoulders = clampedTension * 0.045;

  if (pose === 'walk' || pose === 'brisk') {
    const isBrisk = pose === 'brisk';
    const swingAmp = (isBrisk ? 0.62 : 0.44) * prof.strideAmpScale;
    const armAmp = (isBrisk ? 0.54 : 0.36) * prof.strideAmpScale;
    const bobAmp = isBrisk ? 0.045 : 0.028;
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);

    t.pelvisY = 0.71 + Math.abs(s) * bobAmp;
    t.torsoPitch = (isBrisk ? 0.16 : 0.08) + prof.postureLean;
    t.torsoRoll = s * (isBrisk ? 0.05 : 0.03);
    t.headPitch = -0.04 + prof.headTilt + breath * 0.02;

    t.leftHipX = -s * swingAmp;
    t.rightHipX = s * swingAmp;
    t.leftKneeX = Math.max(0.06, -c * (isBrisk ? 0.52 : 0.36));
    t.rightKneeX = Math.max(0.06, c * (isBrisk ? 0.52 : 0.36));

    t.leftShoulderX = s * armAmp;
    t.leftElbowX = -0.32 - Math.max(0, s) * 0.25;

    if (flashlightOn) {
      t.rightShoulderX = -0.95 + THREE.MathUtils.clamp(aimPitchRad, -0.55, 0.55) + s * 0.08;
      t.rightElbowX = -0.38;
    } else {
      t.rightShoulderX = -s * armAmp;
      t.rightElbowX = -0.3 - Math.max(0, -s) * 0.25;
    }

    t.scarf1X = (isBrisk ? 0.62 : 0.38) + Math.abs(c) * 0.16;
    t.scarf2X = (isBrisk ? 0.55 : 0.32) + Math.sin(stridePhase * 1.4) * 0.18;
    return t;
  }

  if (pose === 'turn') {
    t.pelvisY = 0.7;
    t.torsoPitch = 0.06;
    t.torsoRoll = 0.08;
    t.headYaw = 0.2;
    t.leftHipX = -0.14;
    t.leftKneeX = 0.22;
    t.rightHipX = 0.14;
    t.rightKneeX = 0.14;
    t.rightShoulderX = flashlightOn ? -0.95 : -0.18;
    t.scarf1X = 0.28;
    t.scarf2X = 0.32;
    return t;
  }

  if (pose === 'crouch') {
    t.pelvisY = 0.45;
    t.torsoPitch = 0.42;
    t.headPitch = -0.15;
    t.leftHipX = -0.92;
    t.leftKneeX = 1.65;
    t.rightHipX = -0.45;
    t.rightKneeX = 1.18;
    t.leftShoulderX = 0.22;
    t.leftElbowX = -0.48;
    t.rightShoulderX = -0.82;
    t.rightElbowX = -0.36;
    t.scarf1X = 0.45;
    t.scarf2X = 0.35;
    return t;
  }

  if (pose === 'pickup') {
    t.pelvisY = 0.56;
    t.torsoPitch = 0.36;
    t.headPitch = 0.16;
    t.leftHipX = -0.48;
    t.leftKneeX = 0.92;
    t.rightHipX = -0.32;
    t.rightKneeX = 0.72;
    t.rightShoulderX = -1.08;
    t.rightElbowX = -0.18;
    t.leftShoulderX = 0.24;
    t.leftElbowX = -0.25;
    return t;
  }

  if (pose === 'inspect') {
    t.pelvisY = 0.67;
    t.torsoPitch = 0.2;
    t.headPitch = 0.12;
    t.leftHipX = -0.18;
    t.leftKneeX = 0.28;
    t.rightHipX = 0.16;
    t.rightKneeX = 0.12;
    t.rightShoulderX = -0.92;
    t.rightElbowX = -0.42;
    return t;
  }

  if (pose === 'present_evidence') {
    t.pelvisY = 0.715 + breath * 0.006;
    t.torsoPitch = 0.08;
    t.headPitch = 0.06;
    t.headYaw = 0.05;
    t.rightShoulderX = -1.16;
    t.rightShoulderZ = -0.12;
    t.rightElbowX = -0.34;
    t.leftShoulderX = -0.22;
    t.leftElbowX = -0.58;
    return t;
  }

  if (pose === 'reflective_pause') {
    t.pelvisY = 0.715 + breath * 0.007;
    t.torsoPitch = 0.03;
    t.headPitch = 0.11;
    t.headYaw = 0.14;
    t.leftShoulderX = -0.52;
    t.leftShoulderZ = 0.16;
    t.leftElbowX = -0.95;
    t.rightShoulderX = 0.04;
    t.rightElbowX = -0.28;
    return t;
  }

  if (pose === 'radio') {
    t.pelvisY = 0.715 + breath * 0.008;
    t.torsoPitch = 0.04;
    t.headPitch = 0.12;
    t.headYaw = 0.14;
    t.rightShoulderX = -1.24;
    t.rightShoulderZ = -0.18;
    t.rightElbowX = -1.18;
    t.leftShoulderX = 0.1;
    t.leftElbowX = -0.32;
    return t;
  }

  if (pose === 'camera') {
    t.pelvisY = 0.715 + breath * 0.004;
    t.torsoPitch = 0.04;
    t.headPitch = 0.05 + THREE.MathUtils.clamp(aimPitchRad * 0.45, -0.25, 0.25);
    t.headYaw = 0.06;
    t.rightShoulderX = -1.26 + THREE.MathUtils.clamp(aimPitchRad * 0.5, -0.35, 0.35);
    t.rightShoulderZ = -0.16;
    t.rightElbowX = -1.15;
    t.leftShoulderX = -1.12;
    t.leftShoulderZ = 0.18;
    t.leftElbowX = -1.08;
    return t;
  }

  if (pose === 'notebook') {
    t.pelvisY = 0.715 + breath * 0.006;
    t.torsoPitch = 0.09;
    t.headPitch = 0.24;
    t.headYaw = 0.04;
    t.rightShoulderX = -0.82;
    t.rightShoulderZ = -0.14;
    t.rightElbowX = -0.96;
    t.leftShoulderX = -0.74;
    t.leftShoulderZ = 0.14;
    t.leftElbowX = -0.88;
    return t;
  }

  // Idle / nervous / breathing / flashlight aim / tension / anomaly reaction
  const isNervous = pose === 'nervous' || clampedTension >= 2;
  t.pelvisY = 0.72 + breath * 0.01;
  t.torsoPitch = prof.postureLean + breath * 0.015 + (isNervous ? -0.025 : 0);
  t.headPitch = prof.headTilt - breath * 0.02 + (reducedMotion ? 0 : anomalyShake * 0.08);
  t.headYaw = reducedMotion ? 0 : anomalyShake * 0.22 + (isNervous ? Math.sin(breathPhase * 1.35) * 0.1 : 0);
  t.leftShoulderX = 0.06 + breath * 0.03 - tensionShoulders * 1.6;
  t.leftShoulderZ = -prof.shoulderGuard - tensionShoulders * 0.4;
  t.leftElbowX = -0.2 - tensionShoulders * 3.8;

  if (flashlightOn) {
    t.rightShoulderX = -1.02 + THREE.MathUtils.clamp(aimPitchRad, -0.58, 0.52);
    t.rightElbowX = -0.32;
  } else {
    t.rightShoulderX = 0.05 - breath * 0.02 - tensionShoulders * 1.2;
    t.rightElbowX = -0.22 - tensionShoulders * 3.2;
  }

  t.scarf1X = 0.14 + (reducedMotion ? 0 : Math.sin(breathPhase * 0.85) * 0.06);
  t.scarf2X = 0.2 + (reducedMotion ? 0 : Math.cos(breathPhase * 0.9) * 0.08);
  return t;
}

export interface NpcAwarenessInput {
  speakerId: string | null;
  roomId: string;
  npcX: number;
  npcDepth: number;
  npcFacingLeft: boolean;
  playerX: number;
  playerDepth: number;
  /** Optional world X of recent sound/radio/hotspot/beam cue */
  attentionTargetX?: number | null;
  /** Optional world Y (0..100) of attention cue */
  attentionTargetY?: number | null;
  anomalyIntensity?: number;
  isTalking?: boolean;
  dialogueFinished?: boolean;
  lastDialogueOptionId?: string | null;
  trust?: number;
  rememberedEncounters?: number;
  disclosedCount?: number;
  watchCheckPulse?: boolean;
}

export interface NpcAwarenessResult {
  emote: NpcEmoteState;
  idleActivity: NpcIdleActivity;
  lookYaw: number;
  lookPitch: number;
  noticingApproach: boolean;
  turningToSound: boolean;
  reactingToAnomaly: boolean;
  recognizedPriorEncounter: boolean;
}

export function resolveDefaultIdleActivity(speakerId: string | null, roomId: string): NpcIdleActivity {
  if (speakerId === 'operator') return 'echo_float';
  if (speakerId === 'voss') return 'watch_check';
  if (speakerId === 'emil') return 'desk_work';
  if (speakerId === 'hannah') return 'counter_lean';
  if (speakerId === 'daniel') return 'fidget';
  if (speakerId === 'maren') {
    return roomId === 'window' || roomId === 'wall' ? 'inspect_board' : 'stand';
  }
  return 'stand';
}

/**
 * Pure deterministic NPC environmental awareness solver using canonical character memory & trust.
 */
export function computeNpcAwareness(input: NpcAwarenessInput): NpcAwarenessResult {
  const {
    speakerId,
    roomId,
    npcX,
    npcDepth,
    npcFacingLeft,
    playerX,
    playerDepth,
    attentionTargetX = null,
    attentionTargetY = null,
    anomalyIntensity = 0,
    isTalking = false,
    dialogueFinished = false,
    lastDialogueOptionId = null,
    trust = 50,
    rememberedEncounters = 0,
    disclosedCount = 0,
    watchCheckPulse = false,
  } = input;

  const distX = playerX - npcX;
  const dist2d = Math.hypot(distX, (playerDepth - npcDepth) * 14);
  const noticingApproach = dist2d <= 26;
  const reactingToAnomaly = anomalyIntensity >= 0.4;
  const turningToSound =
    attentionTargetX !== null && Math.abs(attentionTargetX - npcX) <= 38 && !isTalking;
  const recognizedPriorEncounter = rememberedEncounters > 0 || disclosedCount > 0;

  let emote: NpcEmoteState = 'idle';
  if (lastDialogueOptionId === 'c') emote = 'shaken';
  else if (lastDialogueOptionId === 'b') emote = 'guarded';
  else if (lastDialogueOptionId === 'a') emote = 'tense';
  else if (reactingToAnomaly) emote = speakerId === 'daniel' || speakerId === 'hannah' ? 'shaken' : 'tense';
  else if (trust < 38) emote = 'guarded';
  else if (watchCheckPulse && !noticingApproach && !turningToSound) emote = 'watch_check';
  else if (noticingApproach && recognizedPriorEncounter && !dialogueFinished) emote = 'tense';

  const idleActivity = resolveDefaultIdleActivity(speakerId, roomId);

  // Local head yaw is relative to body facing (positive turns right relative to chest, clamped subtly)
  const bodySign = npcFacingLeft ? -1 : 1;
  let desiredWorldDir = 0;
  if (turningToSound && attentionTargetX !== null) {
    desiredWorldDir = THREE.MathUtils.clamp((attentionTargetX - npcX) / 28, -0.52, 0.52);
  } else if (noticingApproach || isTalking) {
    desiredWorldDir = THREE.MathUtils.clamp(distX / 24, -0.45, 0.45);
  }
  const lookYaw = THREE.MathUtils.clamp(desiredWorldDir * bodySign * 0.65, -0.48, 0.48);

  let lookPitch = 0;
  if (turningToSound && attentionTargetY !== null) {
    lookPitch = THREE.MathUtils.clamp((attentionTargetY - 48) * 0.006, -0.22, 0.24);
  } else if (reactingToAnomaly) {
    lookPitch = -0.14;
  }

  return {
    emote,
    idleActivity,
    lookYaw,
    lookPitch,
    noticingApproach,
    turningToSound,
    reactingToAnomaly,
    recognizedPriorEncounter,
  };
}

export function computeNpcTargets(params: {
  emote: NpcEmoteState;
  breathPhase: number;
  isTalking: boolean;
  isEcho?: boolean;
  reducedMotion?: boolean;
  idleActivity?: NpcIdleActivity;
  lookYaw?: number;
  lookPitch?: number;
  anomalyFlinch?: number;
  archetype?: CharacterArchetypeId;
  dialogueBeat?: number;
  evidenceReaction?: 'match' | 'guarded' | 'anachronism' | null;
  secondCycleActive?: boolean;
}): CharacterMotionTargets {
  const {
    emote,
    breathPhase,
    isTalking,
    isEcho = false,
    reducedMotion = false,
    idleActivity = 'stand',
    lookYaw = 0,
    lookPitch = 0,
    anomalyFlinch = 0,
    archetype = 'voss',
    dialogueBeat = 0,
    evidenceReaction = null,
    secondCycleActive = false,
  } = params;
  const prof = getCharacterPerformanceProfile(archetype);
  const t: CharacterMotionTargets = { ...DEFAULT_TARGETS };
  const breath = reducedMotion ? 0 : Math.sin(breathPhase);

  t.pelvisY = 0.72 + breath * 0.008;
  t.torsoPitch = prof.postureLean + breath * 0.012;
  t.headYaw = THREE.MathUtils.clamp(lookYaw, -0.48, 0.48);
  t.headPitch = prof.headTilt + lookPitch;

  if (evidenceReaction === 'match') {
    t.torsoPitch = 0.09;
    t.headPitch = 0.06 + lookPitch * 0.6;
    t.rightShoulderX = -0.68;
    t.rightElbowX = -0.76;
    t.leftShoulderX = -0.28;
    t.leftElbowX = -0.52;
  } else if (evidenceReaction === 'anachronism') {
    t.torsoPitch = -0.07;
    t.headPitch = -0.06;
    t.headYaw = lookYaw * 0.5 + 0.14;
    t.leftShoulderX = -0.48;
    t.leftElbowX = -1.04;
    t.rightShoulderX = -0.55;
    t.rightElbowX = -1.02;
  } else if (evidenceReaction === 'guarded') {
    t.torsoPitch = -0.03;
    t.leftShoulderX = -0.42;
    t.leftShoulderZ = 0.2;
    t.leftElbowX = -1.05;
    t.rightShoulderX = -0.4;
    t.rightShoulderZ = -0.2;
    t.rightElbowX = -1.0;
  } else if (emote === 'watch_check') {
    t.headPitch = 0.34;
    t.headYaw = -0.18 + lookYaw * 0.3;
    t.leftShoulderX = -0.92;
    t.leftShoulderZ = 0.26;
    t.leftElbowX = -1.16;
    t.rightShoulderX = 0.08;
    t.rightElbowX = -0.26;
  } else if (emote === 'tense' || emote === 'guarded') {
    t.torsoPitch = -0.04;
    t.leftShoulderX = -0.45;
    t.leftShoulderZ = 0.22;
    t.leftElbowX = -1.08;
    t.rightShoulderX = -0.42;
    t.rightShoulderZ = -0.2;
    t.rightElbowX = -1.04;
  } else if (emote === 'shaken') {
    t.pelvisY = 0.7;
    t.torsoPitch = 0.09;
    t.headPitch = 0.18 + lookPitch * 0.5;
    t.leftShoulderX = -0.24;
    t.leftElbowX = -0.58;
    t.rightShoulderX = -0.18;
    t.rightElbowX = -0.45;
  } else if (isTalking && !reducedMotion) {
    // Expressive conversational beats driven by breath + beat count
    const mode = Math.abs(dialogueBeat) % 3;
    const g = Math.sin(breathPhase * 2.1 + dialogueBeat * 1.3) * prof.gestureEnergy;
    t.headYaw = lookYaw + g * 0.1;
    t.headPitch = prof.headTilt + lookPitch + Math.cos(breathPhase * 1.7) * 0.045;
    if (mode === 0) {
      // Explanatory open palm
      t.rightShoulderX = -0.56 + g * 0.18;
      t.rightElbowX = -0.82 + g * 0.22;
      t.leftShoulderX = -0.2 - g * 0.08;
      t.leftElbowX = -0.42;
    } else if (mode === 1) {
      // Thoughtful hand-to-chin / pause
      t.leftShoulderX = -0.68 + g * 0.06;
      t.leftElbowX = -1.05;
      t.rightShoulderX = -0.28 + g * 0.12;
      t.rightElbowX = -0.58;
    } else {
      // Two-hand earnest emphasis
      t.rightShoulderX = -0.48 + g * 0.16;
      t.rightElbowX = -0.74 + g * 0.18;
      t.leftShoulderX = -0.46 - g * 0.14;
      t.leftElbowX = -0.72;
    }
  } else if (isEcho && !reducedMotion) {
    t.headYaw = lookYaw + Math.sin(breathPhase * 0.6) * 0.09;
    t.headPitch = 0.06 + lookPitch;
    t.pelvisY = 0.72 + Math.sin(breathPhase * 0.9) * 0.014;
  } else if (!reducedMotion) {
    const slow = Math.sin(breathPhase * 0.75);
    if (idleActivity === 'watch_check') {
      if (slow > 0.55) {
        t.leftShoulderX = -0.76;
        t.leftElbowX = -1.02;
        t.headPitch = 0.24;
      } else {
        t.rightShoulderX = -0.18;
        t.rightElbowX = -0.45;
        t.headYaw = lookYaw + Math.sin(breathPhase * 0.45) * 0.16;
      }
    } else if (idleActivity === 'inspect_board' || idleActivity === 'desk_work') {
      t.torsoPitch = 0.08;
      t.rightShoulderX = -0.56 + slow * 0.1;
      t.rightElbowX = -0.72;
      t.headPitch = 0.1 + lookPitch;
    } else if (idleActivity === 'counter_lean') {
      t.torsoPitch = 0.06;
      t.leftShoulderX = -0.38;
      t.leftElbowX = -0.66;
      t.rightShoulderX = -0.34;
      t.rightElbowX = -0.62;
    } else if (idleActivity === 'fidget') {
      t.headYaw = lookYaw + slow * 0.22;
      t.leftShoulderX = -0.22 + slow * 0.08;
      t.leftElbowX = -0.52;
      t.torsoRoll = slow * 0.03;
    }
  }

  if (secondCycleActive && !isTalking && evidenceReaction === null) {
    // Subtle uncanny Second Cycle head-tilt recognition
    t.headYaw = THREE.MathUtils.clamp(t.headYaw + 0.08, -0.48, 0.48);
  }

  if (anomalyFlinch > 0 && !reducedMotion) {
    t.torsoPitch -= 0.06 * anomalyFlinch;
    t.headYaw += Math.sin(breathPhase * 5.2) * 0.12 * anomalyFlinch;
  }

  return t;
}

/**
 * Pure physically grounded contact shadow scale helper (shrinks & softens slightly during crouch/turn).
 */
export function computeContactShadowScale(pose: CharacterPose): { sx: number; sz: number; opacity: number } {
  if (pose === 'crouch') return { sx: 1.24, sz: 1.18, opacity: 0.78 };
  if (pose === 'pickup' || pose === 'inspect') return { sx: 1.12, sz: 1.08, opacity: 0.72 };
  if (pose === 'brisk') return { sx: 1.06, sz: 0.94, opacity: 0.64 };
  if (pose === 'turn') return { sx: 0.92, sz: 0.96, opacity: 0.6 };
  return { sx: 1.0, sz: 1.0, opacity: 0.68 };
}

/**
 * Pure damped stopping-settle pitch & pelvis dip so characters feel weighted when halting from a walk.
 */
export function computeStopSettleOffset(
  prevSpeed: number,
  currentSpeed: number,
  reducedMotion = false
): { pitchImpulse: number; pelvisDip: number } {
  if (reducedMotion) return { pitchImpulse: 0, pelvisDip: 0 };
  const decel = Math.max(0, prevSpeed - currentSpeed);
  const k = Math.min(1, decel / 4.5);
  return {
    pitchImpulse: k * 0.085,
    pelvisDip: k * 0.024,
  };
}

/**
 * Smooth frame-rate-independent damping onto a 3D rig (zero allocations).
 */
export function applyMotionTargetsToRig(
  rig: CharacterRig3D,
  targets: CharacterMotionTargets,
  dt: number,
  facing: 'left' | 'right',
  options: {
    showFlashlight: boolean;
    showRadio: boolean;
    showEvidenceProp?: boolean;
    showCamera?: boolean;
    showNotebook?: boolean;
    showCassette?: boolean;
    showCompass?: boolean;
  }
): void {
  const lambdaBody = 12;
  const lambdaHead = 8.5; // Natural neck inertia slightly lags torso rotation
  const lambdaLimbs = 13;
  const targetYaw = facing === 'right' ? Math.PI * 0.44 : -Math.PI * 0.44;
  rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetYaw, 11.5, dt);

  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, targets.pelvisY, lambdaBody, dt);
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targets.torsoPitch, lambdaBody, dt);
  rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, targets.torsoRoll, lambdaBody, dt);
  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targets.headPitch, lambdaHead, dt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targets.headYaw, lambdaHead, dt);

  rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, targets.leftHipX, lambdaLimbs, dt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, targets.leftKneeX, lambdaLimbs, dt);
  rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, targets.rightHipX, lambdaLimbs, dt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, targets.rightKneeX, lambdaLimbs, dt);

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, targets.leftShoulderX, lambdaBody, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, targets.leftShoulderZ, lambdaBody, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, targets.leftElbowX, lambdaBody, dt);

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, targets.rightShoulderX, lambdaBody, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, targets.rightShoulderZ, lambdaBody, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, targets.rightElbowX, lambdaBody, dt);

  rig.scarfSeg1.rotation.x = THREE.MathUtils.damp(rig.scarfSeg1.rotation.x, targets.scarf1X, 8.2, dt);
  rig.scarfSeg2.rotation.x = THREE.MathUtils.damp(rig.scarfSeg2.rotation.x, targets.scarf2X, 6.8, dt);

  rig.flashlightProp.visible = options.showFlashlight;
  rig.radioProp.visible = options.showRadio;
  rig.evidenceProp.visible = Boolean(options.showEvidenceProp);
  rig.cameraProp.visible = Boolean(options.showCamera);
  rig.notebookProp.visible = Boolean(options.showNotebook);
  rig.cassetteProp.visible = Boolean(options.showCassette);
  rig.compassProp.visible = Boolean(options.showCompass);
}
