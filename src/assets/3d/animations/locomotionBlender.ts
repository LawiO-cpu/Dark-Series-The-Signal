import * as THREE from 'three';
import type { CharacterPose, NpcEmoteState } from '../../../types/exploration';
import type { CharacterRig3D } from '../characters/characterRig';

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
}): CharacterMotionTargets {
  const {
    pose,
    stridePhase,
    breathPhase,
    flashlightOn,
    aimPitchRad = 0,
    reducedMotion = false,
    anomalyShake = 0,
  } = params;

  const t: CharacterMotionTargets = { ...DEFAULT_TARGETS };
  const breath = reducedMotion ? 0 : Math.sin(breathPhase);

  if (pose === 'walk' || pose === 'brisk') {
    const isBrisk = pose === 'brisk';
    const swingAmp = isBrisk ? 0.62 : 0.44;
    const armAmp = isBrisk ? 0.54 : 0.36;
    const bobAmp = isBrisk ? 0.045 : 0.028;
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);

    t.pelvisY = 0.71 + Math.abs(s) * bobAmp;
    t.torsoPitch = isBrisk ? 0.16 : 0.08;
    t.torsoRoll = s * (isBrisk ? 0.05 : 0.03);
    t.headPitch = -0.04 + breath * 0.02;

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

  // Idle / breathing / flashlight aim / anomaly reaction
  t.pelvisY = 0.72 + breath * 0.01;
  t.torsoPitch = 0.02 + breath * 0.015;
  t.headPitch = 0.02 - breath * 0.02 + anomalyShake * 0.08;
  t.headYaw = anomalyShake * 0.22;
  t.leftShoulderX = 0.06 + breath * 0.03;
  t.leftElbowX = -0.2;

  if (flashlightOn) {
    t.rightShoulderX = -1.02 + THREE.MathUtils.clamp(aimPitchRad, -0.58, 0.52);
    t.rightElbowX = -0.32;
  } else {
    t.rightShoulderX = 0.05 - breath * 0.02;
    t.rightElbowX = -0.22;
  }

  t.scarf1X = 0.14 + Math.sin(breathPhase * 0.85) * 0.06;
  t.scarf2X = 0.2 + Math.cos(breathPhase * 0.9) * 0.08;
  return t;
}

export function computeNpcTargets(params: {
  emote: NpcEmoteState;
  breathPhase: number;
  isTalking: boolean;
  isEcho?: boolean;
  reducedMotion?: boolean;
}): CharacterMotionTargets {
  const { emote, breathPhase, isTalking, isEcho = false, reducedMotion = false } = params;
  const t: CharacterMotionTargets = { ...DEFAULT_TARGETS };
  const breath = reducedMotion ? 0 : Math.sin(breathPhase);

  t.pelvisY = 0.72 + breath * 0.008;
  t.torsoPitch = breath * 0.012;

  if (emote === 'watch_check') {
    t.headPitch = 0.34;
    t.headYaw = -0.18;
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
    t.headPitch = 0.18;
    t.leftShoulderX = -0.24;
    t.leftElbowX = -0.58;
    t.rightShoulderX = -0.18;
    t.rightElbowX = -0.45;
  } else if (isTalking && !reducedMotion) {
    const g = Math.sin(breathPhase * 2.1);
    t.headYaw = g * 0.1;
    t.headPitch = 0.04 + Math.cos(breathPhase * 1.7) * 0.04;
    t.rightShoulderX = -0.52 + g * 0.16;
    t.rightElbowX = -0.78 + g * 0.2;
    t.leftShoulderX = -0.18 - g * 0.08;
    t.leftElbowX = -0.38;
  } else if (isEcho && !reducedMotion) {
    // Subtle eerie stillness with slow head tilt
    t.headYaw = Math.sin(breathPhase * 0.6) * 0.09;
    t.headPitch = 0.06;
    t.pelvisY = 0.72 + Math.sin(breathPhase * 0.9) * 0.014;
  }

  return t;
}

/**
 * Smooth frame-rate-independent damping onto a 3D rig (zero allocations).
 */
export function applyMotionTargetsToRig(
  rig: CharacterRig3D,
  targets: CharacterMotionTargets,
  dt: number,
  facing: 'left' | 'right',
  options: { showFlashlight: boolean; showRadio: boolean }
): void {
  const lambda = 12;
  const targetYaw = facing === 'right' ? Math.PI * 0.44 : -Math.PI * 0.44;
  rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetYaw, 14, dt);

  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, targets.pelvisY, lambda, dt);
  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targets.torsoPitch, lambda, dt);
  rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, targets.torsoRoll, lambda, dt);
  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targets.headPitch, lambda, dt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targets.headYaw, lambda, dt);

  rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, targets.leftHipX, lambda, dt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, targets.leftKneeX, lambda, dt);
  rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, targets.rightHipX, lambda, dt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, targets.rightKneeX, lambda, dt);

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, targets.leftShoulderX, lambda, dt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, targets.leftShoulderZ, lambda, dt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, targets.leftElbowX, lambda, dt);

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, targets.rightShoulderX, lambda, dt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, targets.rightShoulderZ, lambda, dt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, targets.rightElbowX, lambda, dt);

  rig.scarfSeg1.rotation.x = THREE.MathUtils.damp(rig.scarfSeg1.rotation.x, targets.scarf1X, 9, dt);
  rig.scarfSeg2.rotation.x = THREE.MathUtils.damp(rig.scarfSeg2.rotation.x, targets.scarf2X, 8, dt);

  rig.flashlightProp.visible = options.showFlashlight;
  rig.radioProp.visible = options.showRadio;
}
