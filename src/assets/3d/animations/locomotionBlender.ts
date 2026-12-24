import * as THREE from 'three';
import type { CharacterPose, NpcEmoteState, NpcIdleActivity } from '../../../types/exploration';
import type { CharacterArchetypeId, CharacterRig3D } from '../characters/characterRig';
import {
  computeFacialExpressionTargets,
  resolveCharacterExpression,
  type CharacterExpressionId,
} from './facialExpressions';

export type LocomotionStateId =
  | 'idle'
  | 'anticipate'
  | 'walk'
  | 'brisk'
  | 'turn'
  | 'stop'
  | 'crouch'
  | 'pickup'
  | 'inspect'
  | 'operate'
  | 'radio'
  | 'camera'
  | 'notebook'
  | 'present_evidence'
  | 'reflective_pause'
  | 'converse';

export type FootSupportPhase = 'double_support' | 'left_stance' | 'right_stance';

export interface LocomotionMachineState {
  currentState: LocomotionStateId;
  previousState: LocomotionStateId;
  /** Seconds elapsed inside current state. */
  stateTime: number;
  /** Smooth 0..1 blend weight for entering the active state. */
  transitionAlpha: number;
  /** Normalized 0..1 speed blend for idle->walk->brisk transitions. */
  speedBlend: number;
  /** Remaining anticipation pulse duration when accelerating from rest (seconds). */
  anticipationTimer: number;
  /** Remaining stopping settle follow-through duration (seconds). */
  stopTimer: number;
  /** Last frame actual physical ground speed (m/s). */
  lastSpeedMps: number;
  /** Deceleration intensity captured at start of stop (0..1). */
  stopIntensity: number;
  /** Active stance support foot for contact shadow & ankle grounding. */
  supportPhase: FootSupportPhase;
}

export function createLocomotionMachineState(): LocomotionMachineState {
  return {
    currentState: 'idle',
    previousState: 'idle',
    stateTime: 0,
    transitionAlpha: 1,
    speedBlend: 0,
    anticipationTimer: 0,
    stopTimer: 0,
    lastSpeedMps: 0,
    stopIntensity: 0,
    supportPhase: 'double_support',
  };
}

export interface LocomotionMachineInput {
  /** Requested pose from gameplay engine or contextual UI overlay. */
  pose: CharacterPose;
  /** Actual displacement-derived speed in meters/sec (never raw input intent). */
  actualSpeedMps: number;
  /** Stride cycle phase (radians) advanced strictly by actual meters walked. */
  stridePhase: number;
  /** True when the player is actively talking/conversing. */
  isConversing?: boolean;
  /** True during machinery/console operation beats. */
  isOperating?: boolean;
  /** True when the player has zero-lag stop/turn input (cancels contextual poses immediately). */
  movementActive?: boolean;
  reducedMotion?: boolean;
}

/**
 * Shared frame-rate-independent locomotion state machine (v1.48.3 — Character Studio).
 * Guarantees prompt interruption: moving or turning cancels inspect, pickup, operate,
 * notebook or reflective_pause immediately without cinematic lockouts.
 */
export function stepLocomotionStateMachine(
  prev: LocomotionMachineState,
  input: LocomotionMachineInput,
  dt: number
): LocomotionMachineState {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const speed = Math.max(0, Number.isFinite(input.actualSpeedMps) ? input.actualSpeedMps : 0);
  const isMoving = speed > 0.16;
  const wasMoving = prev.lastSpeedMps > 0.24;

  // Anticipation pulse on abrupt start from idle (purely visual — never delays real movement!)
  let anticipationTimer = Math.max(0, prev.anticipationTimer - safeDt);
  if (!wasMoving && isMoving && !input.reducedMotion && prev.currentState !== 'turn') {
    anticipationTimer = 0.11;
  }

  // Stop settle pulse on real deceleration into standstill
  let stopTimer = Math.max(0, prev.stopTimer - safeDt);
  let stopIntensity = prev.stopIntensity;
  const decel = Math.max(0, prev.lastSpeedMps - speed);
  if (wasMoving && !isMoving && !input.reducedMotion) {
    stopTimer = 0.24;
    stopIntensity = THREE.MathUtils.clamp(prev.lastSpeedMps / 3.8, 0.25, 1.0);
  } else if (decel > 1.2 && !isMoving && !input.reducedMotion) {
    stopTimer = Math.max(stopTimer, 0.2);
    stopIntensity = Math.max(stopIntensity, THREE.MathUtils.clamp(decel / 4.2, 0.2, 1.0));
  }
  if (isMoving) {
    stopTimer = 0;
  }

  let nextState: LocomotionStateId = 'idle';
  if (input.pose === 'turn') {
    nextState = 'turn';
  } else if (isMoving || input.movementActive) {
    if (anticipationTimer > 0.02) nextState = 'anticipate';
    else if (input.pose === 'brisk' || speed > 2.35) nextState = 'brisk';
    else nextState = 'walk';
  } else if (input.pose === 'present_evidence') {
    nextState = 'present_evidence';
  } else if (input.pose === 'camera') {
    nextState = 'camera';
  } else if (input.pose === 'radio') {
    nextState = 'radio';
  } else if (input.pose === 'notebook') {
    nextState = 'notebook';
  } else if (input.pose === 'operate' || input.isOperating) {
    nextState = 'operate';
  } else if (input.pose === 'pickup') {
    nextState = 'pickup';
  } else if (input.pose === 'crouch') {
    nextState = 'crouch';
  } else if (input.pose === 'inspect') {
    nextState = 'inspect';
  } else if (input.isConversing) {
    nextState = 'converse';
  } else if (input.pose === 'reflective_pause') {
    nextState = 'reflective_pause';
  } else if (stopTimer > 0.02) {
    nextState = 'stop';
  } else {
    nextState = 'idle';
  }

  const changed = nextState !== prev.currentState;
  const speedNorm = THREE.MathUtils.clamp(speed / 3.4, 0, 1);
  const speedBlend = THREE.MathUtils.damp(prev.speedBlend, speedNorm, 12, safeDt);
  const transitionAlpha = changed
    ? 0.0
    : THREE.MathUtils.damp(prev.transitionAlpha, 1.0, 14, safeDt);

  // Derive active support foot directly from stride sin phase for contact-shadow & grounding
  let supportPhase: FootSupportPhase = 'double_support';
  if (isMoving) {
    const s = Math.sin(input.stridePhase);
    if (s > 0.14) supportPhase = 'left_stance';
    else if (s < -0.14) supportPhase = 'right_stance';
  }

  return {
    currentState: nextState,
    previousState: changed ? prev.currentState : prev.previousState,
    stateTime: changed ? 0 : prev.stateTime + safeDt,
    transitionAlpha,
    speedBlend,
    anticipationTimer,
    stopTimer,
    lastSpeedMps: speed,
    stopIntensity: stopTimer > 0 ? stopIntensity : 0,
    supportPhase,
  };
}

export interface CharacterPerformanceProfile {
  archetype: CharacterArchetypeId;
  postureLean: number;
  headTilt: number;
  strideAmpScale: number;
  gestureEnergy: number;
  shoulderGuard: number;
  weightShiftScale: number;
  coatFlareScale: number;
}

export const CHARACTER_PERFORMANCE_PROFILES: Record<CharacterArchetypeId, CharacterPerformanceProfile> = {
  investigator: {
    archetype: 'investigator',
    postureLean: 0.02,
    headTilt: 0.02,
    strideAmpScale: 1.0,
    gestureEnergy: 0.9,
    shoulderGuard: 0.07,
    weightShiftScale: 1.0,
    coatFlareScale: 1.0,
  },
  voss: {
    archetype: 'voss',
    postureLean: -0.02,
    headTilt: 0.01,
    strideAmpScale: 0.92,
    gestureEnergy: 0.65,
    shoulderGuard: 0.12,
    weightShiftScale: 0.72,
    coatFlareScale: 0.85,
  },
  maren: {
    archetype: 'maren',
    postureLean: 0.03,
    headTilt: 0.04,
    strideAmpScale: 0.96,
    gestureEnergy: 1.05,
    shoulderGuard: 0.06,
    weightShiftScale: 1.05,
    coatFlareScale: 1.12,
  },
  emil: {
    archetype: 'emil',
    postureLean: 0.05,
    headTilt: 0.06,
    strideAmpScale: 0.88,
    gestureEnergy: 0.95,
    shoulderGuard: 0.08,
    weightShiftScale: 0.85,
    coatFlareScale: 0.75,
  },
  hannah: {
    archetype: 'hannah',
    postureLean: 0.01,
    headTilt: -0.02,
    strideAmpScale: 1.08,
    gestureEnergy: 1.15,
    shoulderGuard: 0.05,
    weightShiftScale: 1.2,
    coatFlareScale: 0.92,
  },
  daniel: {
    archetype: 'daniel',
    postureLean: 0.04,
    headTilt: 0.05,
    strideAmpScale: 1.12,
    gestureEnergy: 1.1,
    shoulderGuard: 0.14,
    weightShiftScale: 1.25,
    coatFlareScale: 0.88,
  },
  lukas: {
    archetype: 'lukas',
    postureLean: 0.03,
    headTilt: 0.02,
    strideAmpScale: 0.98,
    gestureEnergy: 0.8,
    shoulderGuard: 0.09,
    weightShiftScale: 0.9,
    coatFlareScale: 0.96,
  },
  jonas: {
    archetype: 'jonas',
    postureLean: 0.01,
    headTilt: 0.03,
    strideAmpScale: 0.94,
    gestureEnergy: 0.72,
    shoulderGuard: 0.11,
    weightShiftScale: 0.68,
    coatFlareScale: 0.78,
  },
  operator: {
    archetype: 'operator',
    postureLean: -0.01,
    headTilt: 0.0,
    strideAmpScale: 0.85,
    gestureEnergy: 0.55,
    shoulderGuard: 0.04,
    weightShiftScale: 0.45,
    coatFlareScale: 1.18,
  },
};

export function getCharacterPerformanceProfile(id: CharacterArchetypeId): CharacterPerformanceProfile {
  return CHARACTER_PERFORMANCE_PROFILES[id] ?? CHARACTER_PERFORMANCE_PROFILES.investigator;
}

export interface CharacterMotionTargets {
  pelvisY: number;
  pelvisX: number;
  pelvisYaw: number;
  torsoPitch: number;
  torsoYaw: number;
  torsoRoll: number;
  coatHemX: number;
  headPitch: number;
  headYaw: number;
  eyeYaw: number;
  eyePitch: number;
  leftHipX: number;
  leftKneeX: number;
  leftAnkleX: number;
  rightHipX: number;
  rightKneeX: number;
  rightAnkleX: number;
  leftShoulderX: number;
  leftShoulderZ: number;
  leftElbowX: number;
  rightShoulderX: number;
  rightShoulderZ: number;
  rightElbowX: number;
  scarf1X: number;
  scarf2X: number;
  leftBrowY: number;
  rightBrowY: number;
  leftBrowTilt: number;
  rightBrowTilt: number;
  blinkClose: number;
  mouthOpen: number;
  mouthCurve: number;
  eyeSquint: number;
  hairSwayX: number;
}

const DEFAULT_TARGETS: CharacterMotionTargets = {
  pelvisY: 0.72,
  pelvisX: 0,
  pelvisYaw: 0,
  torsoPitch: 0.02,
  torsoYaw: 0,
  torsoRoll: 0,
  coatHemX: 0.02,
  headPitch: 0.03,
  headYaw: 0,
  eyeYaw: 0,
  eyePitch: 0,
  leftHipX: 0,
  leftKneeX: 0.04,
  leftAnkleX: -0.04,
  rightHipX: 0,
  rightKneeX: 0.04,
  rightAnkleX: -0.04,
  leftShoulderX: 0.05,
  leftShoulderZ: -0.07,
  leftElbowX: -0.18,
  rightShoulderX: 0.04,
  rightShoulderZ: 0.07,
  rightElbowX: -0.22,
  scarf1X: 0.12,
  scarf2X: 0.18,
  leftBrowY: 0,
  rightBrowY: 0,
  leftBrowTilt: 0,
  rightBrowTilt: 0,
  blinkClose: 0,
  mouthOpen: 0,
  mouthCurve: 0,
  eyeSquint: 0,
  hairSwayX: 0,
};

/**
 * Exact FK foot-plant solver: computes the lowest sole height relative to local y = 0
 * so crouched, striding and shifting characters stay grounded flush on terrain with
 * minimal hovering or sinking (zero allocations).
 */
export function computeFootPlantPelvisY(
  targets: Pick<
    CharacterMotionTargets,
    'leftHipX' | 'leftKneeX' | 'leftAnkleX' | 'rightHipX' | 'rightKneeX' | 'rightAnkleX'
  >,
  metrics: {
    hipOffsetY?: number;
    thighLength?: number;
    shinLength?: number;
    ankleToSole?: number;
  } = {}
): number {
  const hipOffsetY = metrics.hipOffsetY ?? -0.02;
  const thigh = metrics.thighLength ?? 0.34;
  const shin = metrics.shinLength ?? 0.31;
  const sole = metrics.ankleToSole ?? 0.05;

  const legDrop = (hipX: number, kneeX: number) => {
    const thighY = Math.cos(hipX) * thigh;
    const shinY = Math.cos(hipX + kneeX) * shin;
    return thighY + shinY + sole;
  };

  const leftDrop = legDrop(targets.leftHipX, targets.leftKneeX);
  const rightDrop = legDrop(targets.rightHipX, targets.rightKneeX);
  // Anchor pelvis so the lowest planted foot rests exactly on ground (local y = 0)
  const supportDrop = Math.max(leftDrop, rightDrop);
  return THREE.MathUtils.clamp(supportDrop - hipOffsetY, 0.38, 0.78);
}

/**
 * Pure deterministic target solver for Investigator locomotion, aiming, turn, crouch,
 * pickup, operate, radio, camera, notebook, evidence & idle weight shifting.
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
  locomotionState?: LocomotionMachineState;
  expression?: CharacterExpressionId;
  timeSec?: number;
  anomalyIntensity?: number;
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
    locomotionState,
    expression,
    timeSec,
    anomalyIntensity = 0,
  } = params;

  const prof = getCharacterPerformanceProfile(archetype);
  const t: CharacterMotionTargets = { ...DEFAULT_TARGETS };
  const clampedTension = THREE.MathUtils.clamp(tensionLevel, 0, 4);
  const exprId =
    expression ??
    resolveCharacterExpression({
      archetype,
      tensionLevel: clampedTension,
      anomalyIntensity,
      isInspecting: pose === 'inspect' || pose === 'camera' || pose === 'notebook',
    });
  const expr = computeFacialExpressionTargets({
    expression: exprId,
    timeSec: timeSec ?? breathPhase * 0.85,
    archetype,
    reducedMotion,
  });
  t.leftBrowY = expr.leftBrowY;
  t.rightBrowY = expr.rightBrowY;
  t.leftBrowTilt = expr.leftBrowTilt;
  t.rightBrowTilt = expr.rightBrowTilt;
  t.blinkClose = expr.blinkClose;
  t.mouthOpen = expr.mouthOpen;
  t.mouthCurve = expr.mouthCurve;
  t.eyeSquint = expr.eyeSquint;
  t.hairSwayX = reducedMotion
    ? 0
    : pose === 'brisk'
    ? 0.055 + Math.sin(stridePhase * 1.1) * 0.024
    : pose === 'walk'
    ? 0.032 + Math.sin(stridePhase) * 0.014
    : Math.sin((timeSec ?? breathPhase) * 0.85) * 0.012;

  const breathFreq = 1 + clampedTension * 0.14;
  const breath = reducedMotion ? 0 : Math.sin(breathPhase * breathFreq);
  const shift = reducedMotion ? 0 : Math.sin(breathPhase * 0.42) * prof.weightShiftScale;
  const tensionShoulders = clampedTension * 0.045;

  // Map machine state to active target if present (keeps legacy pose-only callers 100% compatible)
  const activeState = locomotionState?.currentState;
  const isAnticipating = activeState === 'anticipate' && !reducedMotion;

  if (pose === 'walk' || pose === 'brisk') {
    const isBrisk = pose === 'brisk';
    const swingAmp = (isBrisk ? 0.62 : 0.44) * prof.strideAmpScale;
    const armAmp = (isBrisk ? 0.54 : 0.36) * prof.strideAmpScale;
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);

    // Opposite pelvis yaw vs torso twist for natural human contrapposto
    t.pelvisYaw = s * (isBrisk ? 0.1 : 0.065);
    t.torsoYaw = -s * (isBrisk ? 0.12 : 0.075);
    t.pelvisX = s * (isBrisk ? 0.018 : 0.012);

    t.torsoPitch =
      (isBrisk ? 0.16 : 0.08) + prof.postureLean + (isAnticipating ? 0.075 : 0);
    t.torsoRoll = s * (isBrisk ? 0.045 : 0.028);
    t.coatHemX = (isBrisk ? 0.24 : 0.13) + Math.abs(c) * 0.08 * prof.coatFlareScale;

    t.headPitch = -0.035 + prof.headTilt + breath * 0.018;
    t.headYaw = s * -0.04;
    t.eyeYaw = THREE.MathUtils.clamp(t.headYaw * -0.5, -0.22, 0.22);

    t.leftHipX = -s * swingAmp;
    t.rightHipX = s * swingAmp;
    // Knee lifts cleanly during swing phase; near-straightened during stance phase
    t.leftKneeX = Math.max(0.05, -c * (isBrisk ? 0.56 : 0.38) + (s > 0 ? 0.05 : 0));
    t.rightKneeX = Math.max(0.05, c * (isBrisk ? 0.56 : 0.38) + (s < 0 ? 0.05 : 0));

    // Believable ankle heel-strike (dorsiflex) & toe-off (plantarflex) compensation
    t.leftAnkleX = THREE.MathUtils.clamp(-(t.leftHipX + t.leftKneeX * 0.65) + Math.max(0, c) * 0.18, -0.45, 0.42);
    t.rightAnkleX = THREE.MathUtils.clamp(-(t.rightHipX + t.rightKneeX * 0.65) + Math.max(0, -c) * 0.18, -0.45, 0.42);

    // Compute exact ground-planted pelvis height (eliminates float & sink!)
    t.pelvisY = computeFootPlantPelvisY(t) + (isAnticipating ? -0.018 : 0);

    t.leftShoulderX = s * armAmp;
    t.leftShoulderZ = -prof.shoulderGuard * 0.85;
    t.leftElbowX = -0.32 - Math.max(0, s) * 0.25;

    if (flashlightOn) {
      const clampedAim = THREE.MathUtils.clamp(aimPitchRad, -0.58, 0.52);
      // Natural bent-elbow detective grip aimed along forward horizon + aim pitch
      t.rightShoulderX = -0.66 - clampedAim * 0.62 + s * 0.045;
      t.rightShoulderZ = -0.06;
      t.rightElbowX = -0.82 - clampedAim * 0.32 + Math.abs(c) * 0.03;
    } else {
      t.rightShoulderX = -s * armAmp;
      t.rightShoulderZ = prof.shoulderGuard * 0.85;
      t.rightElbowX = -0.3 - Math.max(0, -s) * 0.25;
    }

    t.scarf1X = (isBrisk ? 0.62 : 0.38) + Math.abs(c) * 0.16;
    t.scarf2X = (isBrisk ? 0.55 : 0.32) + Math.sin(stridePhase * 1.4) * 0.18;
    return t;
  }

  if (pose === 'turn') {
    t.torsoPitch = 0.06;
    t.torsoRoll = 0.075;
    t.torsoYaw = 0.16;
    t.pelvisYaw = 0.06;
    t.coatHemX = 0.18 * prof.coatFlareScale;
    t.headYaw = 0.22;
    t.eyeYaw = 0.16;
    t.leftHipX = -0.14;
    t.leftKneeX = 0.22;
    t.leftAnkleX = -0.08;
    t.rightHipX = 0.14;
    t.rightKneeX = 0.14;
    t.rightAnkleX = -0.12;
    t.pelvisY = computeFootPlantPelvisY(t);
    if (flashlightOn) {
      const clampedAim = THREE.MathUtils.clamp(aimPitchRad, -0.58, 0.52);
      t.rightShoulderX = -0.68 - clampedAim * 0.6;
      t.rightShoulderZ = -0.06;
      t.rightElbowX = -0.82 - clampedAim * 0.3;
    } else {
      t.rightShoulderX = -0.18;
    }
    t.scarf1X = 0.28;
    t.scarf2X = 0.32;
    return t;
  }

  if (pose === 'crouch') {
    t.torsoPitch = 0.42;
    t.coatHemX = 0.32 * prof.coatFlareScale;
    t.headPitch = -0.15;
    t.leftHipX = -0.92;
    t.leftKneeX = 1.65;
    t.leftAnkleX = -0.45;
    t.rightHipX = -0.45;
    t.rightKneeX = 1.18;
    t.rightAnkleX = -0.35;
    t.pelvisY = Math.min(0.47, computeFootPlantPelvisY(t));
    t.leftShoulderX = 0.22;
    t.leftElbowX = -0.48;
    const crouchAim = THREE.MathUtils.clamp(aimPitchRad, -0.62, 0.38);
    t.rightShoulderX = -0.64 - crouchAim * 0.48;
    t.rightShoulderZ = -0.05;
    t.rightElbowX = -0.78 - crouchAim * 0.25;
    t.scarf1X = 0.45;
    t.scarf2X = 0.35;
    return t;
  }

  if (pose === 'pickup') {
    t.torsoPitch = 0.36;
    t.torsoYaw = -0.14;
    t.coatHemX = 0.26 * prof.coatFlareScale;
    t.headPitch = 0.16;
    t.eyePitch = 0.12;
    t.leftHipX = -0.48;
    t.leftKneeX = 0.92;
    t.leftAnkleX = -0.28;
    t.rightHipX = -0.32;
    t.rightKneeX = 0.72;
    t.rightAnkleX = -0.22;
    t.pelvisY = computeFootPlantPelvisY(t);
    t.rightShoulderX = -1.08;
    t.rightElbowX = -0.18;
    t.leftShoulderX = 0.24;
    t.leftElbowX = -0.25;
    return t;
  }

  if (pose === 'inspect') {
    t.torsoPitch = 0.2;
    t.coatHemX = 0.14 * prof.coatFlareScale;
    t.headPitch = 0.14;
    t.eyePitch = 0.1;
    t.leftHipX = -0.18;
    t.leftKneeX = 0.28;
    t.leftAnkleX = -0.08;
    t.rightHipX = 0.16;
    t.rightKneeX = 0.12;
    t.rightAnkleX = -0.14;
    t.pelvisY = computeFootPlantPelvisY(t);
    const inspectAim = THREE.MathUtils.clamp(aimPitchRad, -0.58, 0.4);
    t.rightShoulderX = -0.72 - inspectAim * 0.42;
    t.rightShoulderZ = -0.06;
    t.rightElbowX = -0.74 - inspectAim * 0.22;
    t.leftShoulderX = -0.18;
    t.leftElbowX = -0.48;
    return t;
  }

  if (pose === 'operate') {
    // Alternating two-handed console/machinery dial & switch operation
    const opWave = reducedMotion ? 0 : Math.sin(breathPhase * 2.2);
    t.torsoPitch = 0.14;
    t.torsoYaw = opWave * 0.06;
    t.headPitch = 0.1 + Math.cos(breathPhase * 1.4) * 0.04;
    t.eyePitch = 0.08;
    t.eyeYaw = opWave * 0.08;
    t.leftHipX = -0.1;
    t.leftKneeX = 0.16;
    t.leftAnkleX = -0.06;
    t.rightHipX = 0.08;
    t.rightKneeX = 0.1;
    t.rightAnkleX = -0.12;
    t.pelvisY = computeFootPlantPelvisY(t);
    t.rightShoulderX = -0.98 + opWave * 0.12;
    t.rightShoulderZ = -0.12;
    t.rightElbowX = -0.58 - opWave * 0.16;
    t.leftShoulderX = -0.78 - opWave * 0.1;
    t.leftShoulderZ = 0.12;
    t.leftElbowX = -0.72 + opWave * 0.14;
    return t;
  }

  if (pose === 'present_evidence') {
    t.pelvisY = 0.715 + breath * 0.005;
    t.torsoPitch = 0.08;
    t.torsoYaw = -0.08;
    t.headPitch = 0.05;
    t.headYaw = 0.04;
    t.rightShoulderX = -1.16;
    t.rightShoulderZ = -0.12;
    t.rightElbowX = -0.34;
    t.leftShoulderX = -0.22;
    t.leftElbowX = -0.58;
    return t;
  }

  if (pose === 'reflective_pause') {
    t.pelvisY = 0.715 + breath * 0.006;
    t.pelvisX = shift * 0.015;
    t.torsoPitch = 0.03;
    t.torsoRoll = shift * 0.016;
    t.headPitch = 0.11;
    t.headYaw = 0.14;
    t.eyeYaw = 0.08;
    t.leftShoulderX = -0.52;
    t.leftShoulderZ = 0.16;
    t.leftElbowX = -0.95;
    t.rightShoulderX = 0.04;
    t.rightElbowX = -0.28;
    return t;
  }

  if (pose === 'radio') {
    t.pelvisY = 0.715 + breath * 0.006;
    t.torsoPitch = 0.04;
    t.headPitch = 0.12;
    t.headYaw = 0.12;
    t.eyePitch = 0.08;
    t.rightShoulderX = -1.24;
    t.rightShoulderZ = -0.18;
    t.rightElbowX = -1.18;
    // Left hand poised at tuning knob
    t.leftShoulderX = -0.68;
    t.leftShoulderZ = 0.24;
    t.leftElbowX = -1.04;
    return t;
  }

  if (pose === 'camera') {
    t.pelvisY = 0.715 + breath * 0.003;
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
    const write = reducedMotion ? 0 : Math.sin(breathPhase * 3.1) * 0.05;
    t.pelvisY = 0.715 + breath * 0.005;
    t.torsoPitch = 0.09;
    t.headPitch = 0.24;
    t.headYaw = 0.04;
    t.eyePitch = 0.12;
    t.rightShoulderX = -0.82 + write;
    t.rightShoulderZ = -0.14;
    t.rightElbowX = -0.96 - write * 0.8;
    t.leftShoulderX = -0.74;
    t.leftShoulderZ = 0.14;
    t.leftElbowX = -0.88;
    return t;
  }

  // Idle / nervous / breathing / weight-shift / flashlight aim / tension / stop settle
  const isNervous = pose === 'nervous' || clampedTension >= 2;
  const stopWave =
    activeState === 'stop' && locomotionState
      ? Math.sin(Math.min(Math.PI, (locomotionState.stateTime / 0.24) * Math.PI)) *
        locomotionState.stopIntensity
      : 0;

  t.pelvisX = shift * 0.018;
  t.pelvisYaw = shift * 0.035;
  t.torsoRoll = -shift * 0.022;
  t.torsoPitch =
    prof.postureLean + breath * 0.015 + (isNervous ? -0.025 : 0) + stopWave * 0.075;
  t.coatHemX = 0.03 + stopWave * 0.22 * prof.coatFlareScale;

  // Opposite-side subtle knee flex matches real standing weight shift
  t.leftKneeX = 0.04 + Math.max(0, shift) * 0.08 + stopWave * 0.08;
  t.rightKneeX = 0.04 + Math.max(0, -shift) * 0.08 + stopWave * 0.08;
  t.leftAnkleX = -t.leftKneeX * 0.5;
  t.rightAnkleX = -t.rightKneeX * 0.5;
  t.pelvisY = computeFootPlantPelvisY(t) + breath * 0.008 - stopWave * 0.018;

  const idleAimClamped = THREE.MathUtils.clamp(aimPitchRad, -0.58, 0.52);
  t.headPitch =
    prof.headTilt -
    breath * 0.018 +
    (flashlightOn ? -idleAimClamped * 0.38 : 0) +
    (reducedMotion ? 0 : anomalyShake * 0.08);
  t.headYaw =
    reducedMotion
      ? 0
      : anomalyShake * 0.22 +
        (isNervous ? Math.sin(breathPhase * 1.35) * 0.1 : Math.sin(breathPhase * 0.34) * 0.045);
  t.eyeYaw = reducedMotion ? 0 : THREE.MathUtils.clamp(Math.sin(breathPhase * 0.52) * 0.08, -0.22, 0.22);
  if (flashlightOn) {
    t.eyePitch = THREE.MathUtils.clamp(-idleAimClamped * 0.28, -0.14, 0.14);
  }

  t.leftShoulderX = 0.06 + breath * 0.028 - tensionShoulders * 1.6;
  t.leftShoulderZ = -prof.shoulderGuard - tensionShoulders * 0.4;
  t.leftElbowX = -0.2 - tensionShoulders * 3.8;

  if (flashlightOn) {
    t.rightShoulderX = -0.68 - idleAimClamped * 0.62 + breath * 0.012;
    t.rightShoulderZ = -0.06;
    t.rightElbowX = -0.84 - idleAimClamped * 0.32 - breath * 0.01;
  } else {
    t.rightShoulderX = 0.05 - breath * 0.02 - tensionShoulders * 1.2;
    t.rightElbowX = -0.22 - tensionShoulders * 3.2;
  }

  t.scarf1X = 0.14 + (reducedMotion ? 0 : Math.sin(breathPhase * 0.85) * 0.06) + stopWave * 0.14;
  t.scarf2X = 0.2 + (reducedMotion ? 0 : Math.cos(breathPhase * 0.9) * 0.08) + stopWave * 0.16;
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
  expression?: CharacterExpressionId;
  timeSec?: number;
  anomalyIntensity?: number;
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
    expression,
    timeSec,
    anomalyIntensity = 0,
  } = params;
  const prof = getCharacterPerformanceProfile(archetype);
  const t: CharacterMotionTargets = { ...DEFAULT_TARGETS };
  const exprId =
    expression ??
    resolveCharacterExpression({
      archetype,
      emote,
      evidenceReaction,
      anomalyIntensity,
      secondCycleActive,
      isTalking,
    });
  const expr = computeFacialExpressionTargets({
    expression: exprId,
    timeSec: timeSec ?? breathPhase * 0.72,
    archetype,
    isTalking,
    reducedMotion,
  });
  t.leftBrowY = expr.leftBrowY;
  t.rightBrowY = expr.rightBrowY;
  t.leftBrowTilt = expr.leftBrowTilt;
  t.rightBrowTilt = expr.rightBrowTilt;
  t.blinkClose = expr.blinkClose;
  t.mouthOpen = expr.mouthOpen;
  t.mouthCurve = expr.mouthCurve;
  t.eyeSquint = expr.eyeSquint;
  t.hairSwayX = reducedMotion ? 0 : Math.sin((timeSec ?? breathPhase) * 0.9) * (isEcho ? 0.032 : 0.01);

  const breath = reducedMotion ? 0 : Math.sin(breathPhase);
  const shift = reducedMotion ? 0 : Math.sin(breathPhase * 0.36) * prof.weightShiftScale;

  // Eye tracking subtly leads head turn (clamped to realistic anatomical bounds)
  const clampedYaw = THREE.MathUtils.clamp(lookYaw, -0.48, 0.48);
  const clampedPitch = THREE.MathUtils.clamp(lookPitch, -0.26, 0.26);

  t.pelvisX = isEcho ? 0 : shift * 0.015;
  t.torsoRoll = isEcho ? 0 : -shift * 0.018;
  t.pelvisY = 0.72 + breath * 0.008;
  t.torsoPitch = prof.postureLean + expr.torsoPitchBias + breath * 0.012;
  t.headYaw = clampedYaw;
  t.headPitch = prof.headTilt + expr.headPitchBias + clampedPitch;
  t.eyeYaw = THREE.MathUtils.clamp(clampedYaw * 0.55, -0.28, 0.28);
  t.eyePitch = THREE.MathUtils.clamp(clampedPitch * 0.65, -0.16, 0.16);
  t.leftKneeX = 0.04 + Math.max(0, shift) * 0.06;
  t.rightKneeX = 0.04 + Math.max(0, -shift) * 0.06;
  t.leftAnkleX = -t.leftKneeX * 0.5;
  t.rightAnkleX = -t.rightKneeX * 0.5;

  if (evidenceReaction === 'match') {
    t.torsoPitch = 0.09;
    t.headPitch = 0.06 + clampedPitch * 0.6;
    t.rightShoulderX = -0.68;
    t.rightElbowX = -0.76;
    t.leftShoulderX = -0.28;
    t.leftElbowX = -0.52;
  } else if (evidenceReaction === 'anachronism') {
    t.torsoPitch = -0.07;
    t.headPitch = -0.06;
    t.headYaw = clampedYaw * 0.5 + 0.14;
    t.eyeYaw = THREE.MathUtils.clamp(clampedYaw * 0.5 + 0.1, -0.28, 0.28);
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
    t.headYaw = -0.18 + clampedYaw * 0.3;
    t.eyePitch = 0.14;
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
    t.headPitch = 0.18 + clampedPitch * 0.5;
    t.eyePitch = 0.1;
    t.leftShoulderX = -0.24;
    t.leftElbowX = -0.58;
    t.rightShoulderX = -0.18;
    t.rightElbowX = -0.45;
  } else if (isTalking && !reducedMotion) {
    // Expressive, restrained conversational beats scaled by canonical archetype energy
    const mode = Math.abs(dialogueBeat) % 3;
    const g = Math.sin(breathPhase * 2.1 + dialogueBeat * 1.3) * prof.gestureEnergy;
    t.headYaw = THREE.MathUtils.clamp(clampedYaw + g * 0.09, -0.48, 0.48);
    t.headPitch = prof.headTilt + clampedPitch + Math.cos(breathPhase * 1.7) * 0.045;
    t.torsoYaw = g * 0.045;
    if (mode === 0) {
      t.rightShoulderX = -0.56 + g * 0.16;
      t.rightElbowX = -0.82 + g * 0.2;
      t.leftShoulderX = -0.2 - g * 0.08;
      t.leftElbowX = -0.42;
    } else if (mode === 1) {
      t.leftShoulderX = -0.68 + g * 0.06;
      t.leftElbowX = -1.05;
      t.rightShoulderX = -0.28 + g * 0.12;
      t.rightElbowX = -0.58;
    } else {
      t.rightShoulderX = -0.48 + g * 0.14;
      t.rightElbowX = -0.74 + g * 0.16;
      t.leftShoulderX = -0.46 - g * 0.12;
      t.leftElbowX = -0.72;
    }
  } else if (isEcho && !reducedMotion) {
    t.headYaw = clampedYaw + Math.sin(breathPhase * 0.6) * 0.09;
    t.headPitch = 0.06 + clampedPitch;
    t.pelvisY = 0.72 + Math.sin(breathPhase * 0.9) * 0.014;
    t.coatHemX = 0.12 + Math.sin(breathPhase * 1.1) * 0.06;
  } else if (!reducedMotion) {
    const slow = Math.sin(breathPhase * 0.75);
    if (idleActivity === 'watch_check') {
      if (slow > 0.55) {
        t.leftShoulderX = -0.76;
        t.leftElbowX = -1.02;
        t.headPitch = 0.24;
        t.eyePitch = 0.12;
      } else {
        t.rightShoulderX = -0.18;
        t.rightElbowX = -0.45;
        t.headYaw = clampedYaw + Math.sin(breathPhase * 0.45) * 0.16;
      }
    } else if (idleActivity === 'inspect_board' || idleActivity === 'desk_work') {
      t.torsoPitch = 0.08;
      t.rightShoulderX = -0.56 + slow * 0.1;
      t.rightElbowX = -0.72;
      t.headPitch = 0.1 + clampedPitch;
    } else if (idleActivity === 'counter_lean') {
      t.torsoPitch = 0.06;
      t.leftShoulderX = -0.38;
      t.leftElbowX = -0.66;
      t.rightShoulderX = -0.34;
      t.rightElbowX = -0.62;
    } else if (idleActivity === 'fidget') {
      t.headYaw = clampedYaw + slow * 0.22;
      t.leftShoulderX = -0.22 + slow * 0.08;
      t.leftElbowX = -0.52;
      t.torsoRoll = slow * 0.03;
    }
  }

  if (secondCycleActive && !isTalking && evidenceReaction === null) {
    t.headYaw = THREE.MathUtils.clamp(t.headYaw + 0.08, -0.48, 0.48);
  }

  if (anomalyFlinch > 0 && !reducedMotion) {
    t.torsoPitch -= 0.06 * anomalyFlinch;
    t.headYaw += Math.sin(breathPhase * 5.2) * 0.12 * anomalyFlinch;
  }

  if (!isEcho) {
    t.pelvisY = computeFootPlantPelvisY(t) + (emote === 'shaken' ? -0.02 : 0);
  }

  return t;
}

/**
 * Pure physically grounded contact shadow scale helper.
 */
export function computeContactShadowScale(
  pose: CharacterPose,
  supportPhase: FootSupportPhase = 'double_support'
): { sx: number; sz: number; opacity: number } {
  const phaseBoost = supportPhase === 'double_support' ? 1.0 : 0.96;
  if (pose === 'crouch') return { sx: 1.24, sz: 1.18, opacity: 0.78 };
  if (pose === 'pickup' || pose === 'inspect' || pose === 'operate') {
    return { sx: 1.12, sz: 1.08, opacity: 0.72 };
  }
  if (pose === 'brisk') return { sx: 1.06 * phaseBoost, sz: 0.94, opacity: 0.64 };
  if (pose === 'turn') return { sx: 0.92, sz: 0.96, opacity: 0.6 };
  return { sx: 1.0 * phaseBoost, sz: 1.0, opacity: 0.68 };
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
    flashlightOn?: boolean;
    aimPitchRad?: number;
    showRadio: boolean;
    showEvidenceProp?: boolean;
    showCamera?: boolean;
    showNotebook?: boolean;
    showCassette?: boolean;
    showCompass?: boolean;
    showTool?: boolean;
  }
): void {
  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const lambdaBody = 12;
  const lambdaHead = 8.5; // Natural neck inertia lags torso slightly
  const lambdaEyes = 18; // Eyes saccade faster than head
  const lambdaLimbs = 13.5;

  const targetYaw = facing === 'right' ? Math.PI * 0.44 : -Math.PI * 0.44;
  rig.root.rotation.y = THREE.MathUtils.damp(rig.root.rotation.y, targetYaw, 11.5, safeDt);

  rig.pelvis.position.x = THREE.MathUtils.damp(rig.pelvis.position.x, targets.pelvisX, lambdaBody, safeDt);
  rig.pelvis.position.y = THREE.MathUtils.damp(rig.pelvis.position.y, targets.pelvisY, lambdaBody, safeDt);
  rig.pelvis.rotation.y = THREE.MathUtils.damp(rig.pelvis.rotation.y, targets.pelvisYaw, lambdaBody, safeDt);

  rig.torso.rotation.x = THREE.MathUtils.damp(rig.torso.rotation.x, targets.torsoPitch, lambdaBody, safeDt);
  rig.torso.rotation.y = THREE.MathUtils.damp(rig.torso.rotation.y, targets.torsoYaw, lambdaBody, safeDt);
  rig.torso.rotation.z = THREE.MathUtils.damp(rig.torso.rotation.z, targets.torsoRoll, lambdaBody, safeDt);
  rig.coatHem.rotation.x = THREE.MathUtils.damp(rig.coatHem.rotation.x, targets.coatHemX, 9.5, safeDt);

  rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, targets.headPitch, lambdaHead, safeDt);
  rig.headGroup.rotation.y = THREE.MathUtils.damp(rig.headGroup.rotation.y, targets.headYaw, lambdaHead, safeDt);

  // Subtle anatomical eye-tracking saccade ahead of head rotation
  const eYaw = THREE.MathUtils.clamp(targets.eyeYaw, -0.28, 0.28);
  const ePitch = THREE.MathUtils.clamp(targets.eyePitch, -0.16, 0.16);
  rig.leftEye.rotation.y = THREE.MathUtils.damp(rig.leftEye.rotation.y, eYaw, lambdaEyes, safeDt);
  rig.rightEye.rotation.y = THREE.MathUtils.damp(rig.rightEye.rotation.y, eYaw, lambdaEyes, safeDt);
  rig.leftEye.rotation.x = THREE.MathUtils.damp(rig.leftEye.rotation.x, ePitch, lambdaEyes, safeDt);
  rig.rightEye.rotation.x = THREE.MathUtils.damp(rig.rightEye.rotation.x, ePitch, lambdaEyes, safeDt);

  rig.leftHip.rotation.x = THREE.MathUtils.damp(rig.leftHip.rotation.x, targets.leftHipX, lambdaLimbs, safeDt);
  rig.leftKnee.rotation.x = THREE.MathUtils.damp(rig.leftKnee.rotation.x, targets.leftKneeX, lambdaLimbs, safeDt);
  rig.leftAnkle.rotation.x = THREE.MathUtils.damp(rig.leftAnkle.rotation.x, targets.leftAnkleX, lambdaLimbs, safeDt);

  rig.rightHip.rotation.x = THREE.MathUtils.damp(rig.rightHip.rotation.x, targets.rightHipX, lambdaLimbs, safeDt);
  rig.rightKnee.rotation.x = THREE.MathUtils.damp(rig.rightKnee.rotation.x, targets.rightKneeX, lambdaLimbs, safeDt);
  rig.rightAnkle.rotation.x = THREE.MathUtils.damp(rig.rightAnkle.rotation.x, targets.rightAnkleX, lambdaLimbs, safeDt);

  rig.leftShoulder.rotation.x = THREE.MathUtils.damp(rig.leftShoulder.rotation.x, targets.leftShoulderX, lambdaBody, safeDt);
  rig.leftShoulder.rotation.z = THREE.MathUtils.damp(rig.leftShoulder.rotation.z, targets.leftShoulderZ, lambdaBody, safeDt);
  rig.leftElbow.rotation.x = THREE.MathUtils.damp(rig.leftElbow.rotation.x, targets.leftElbowX, lambdaBody, safeDt);

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, targets.rightShoulderX, lambdaBody, safeDt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, targets.rightShoulderZ, lambdaBody, safeDt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, targets.rightElbowX, lambdaBody, safeDt);

  rig.scarfSeg1.rotation.x = THREE.MathUtils.damp(rig.scarfSeg1.rotation.x, targets.scarf1X, 8.2, safeDt);
  rig.scarfSeg2.rotation.x = THREE.MathUtils.damp(rig.scarfSeg2.rotation.x, targets.scarf2X, 6.8, safeDt);

  // Restrained facial expression damping: brows, blinking eyelids, mouth & hair sway
  const lambdaFace = 15;
  const lambdaBlink = 34; // Fast natural eyelid snap
  rig.leftBrow.position.y = THREE.MathUtils.damp(
    rig.leftBrow.position.y,
    rig.baseBrowY + targets.leftBrowY,
    lambdaFace,
    safeDt
  );
  rig.rightBrow.position.y = THREE.MathUtils.damp(
    rig.rightBrow.position.y,
    rig.baseBrowY + targets.rightBrowY,
    lambdaFace,
    safeDt
  );
  rig.leftBrow.rotation.z = THREE.MathUtils.damp(
    rig.leftBrow.rotation.z,
    -rig.baseBrowTilt + targets.leftBrowTilt,
    lambdaFace,
    safeDt
  );
  rig.rightBrow.rotation.z = THREE.MathUtils.damp(
    rig.rightBrow.rotation.z,
    rig.baseBrowTilt + targets.rightBrowTilt,
    lambdaFace,
    safeDt
  );

  const lidScale = THREE.MathUtils.clamp(
    Math.max(targets.blinkClose, targets.eyeSquint * 0.32),
    0.08,
    1.08
  );
  const lidY = 0.16 - (lidScale - 0.08) * 0.011;
  rig.leftEyelid.scale.y = THREE.MathUtils.damp(rig.leftEyelid.scale.y, lidScale, lambdaBlink, safeDt);
  rig.rightEyelid.scale.y = THREE.MathUtils.damp(rig.rightEyelid.scale.y, lidScale, lambdaBlink, safeDt);
  rig.leftEyelid.position.y = THREE.MathUtils.damp(rig.leftEyelid.position.y, lidY, lambdaBlink, safeDt);
  rig.rightEyelid.position.y = THREE.MathUtils.damp(rig.rightEyelid.position.y, lidY, lambdaBlink, safeDt);

  rig.mouthLine.scale.y = THREE.MathUtils.damp(
    rig.mouthLine.scale.y,
    1 + targets.mouthOpen * 1.45,
    16,
    safeDt
  );
  rig.mouthLine.position.y = THREE.MathUtils.damp(
    rig.mouthLine.position.y,
    rig.baseMouthY + targets.mouthCurve * 0.0035,
    12,
    safeDt
  );
  rig.hairSwayGroup.rotation.x = THREE.MathUtils.damp(
    rig.hairSwayGroup.rotation.x,
    targets.hairSwayX,
    7.5,
    safeDt
  );

  // Drive GPU facial morph targets on Balanced & Cinematic sculpted head meshes
  const morphMesh = rig.headMorphMesh;
  if (morphMesh?.morphTargetDictionary && morphMesh.morphTargetInfluences) {
    const dict = morphMesh.morphTargetDictionary;
    const inf = morphMesh.morphTargetInfluences;
    const dampMorph = (name: string, target: number, lambda: number) => {
      const idx = dict[name];
      if (idx === undefined || idx < 0 || idx >= inf.length) return;
      const clamped = THREE.MathUtils.clamp(target, 0, 1);
      inf[idx] = THREE.MathUtils.damp(inf[idx], clamped, lambda, safeDt);
    };

    dampMorph('brow_raise', (targets.leftBrowY + targets.rightBrowY) * 45, lambdaFace);
    dampMorph(
      'brow_furrow',
      Math.max(0, targets.leftBrowTilt * -2.2, targets.rightBrowTilt * 2.2) + targets.eyeSquint * 0.45,
      lambdaFace
    );
    dampMorph(
      'cheek_squint',
      targets.eyeSquint * 0.75 + Math.max(0, targets.mouthCurve) * 0.55,
      lambdaFace
    );
    dampMorph('jaw_open', targets.mouthOpen, 16);
    dampMorph('mouth_frown', Math.max(0, -targets.mouthCurve) * 0.85, 12);
  }

  // Dynamic world-space orientation compensation for every hand-socketed prop
  // so equipment physically points forward / upright regardless of arm swing or crouch pitch.
  const rightChainX = rig.torso.rotation.x + rig.rightShoulder.rotation.x + rig.rightElbow.rotation.x;
  const leftChainX = rig.torso.rotation.x + rig.leftShoulder.rotation.x + rig.leftElbow.rotation.x;
  const aimPitch = THREE.MathUtils.clamp(options.aimPitchRad ?? 0, -0.58, 0.52);
  const lampOn = Boolean(options.flashlightOn);

  // Flashlight barrel is along prop local +Y: totalX = PI/2 - aimPitch -> points straight along aim vector
  const desiredTorchPitch = lampOn ? aimPitch : -0.58;
  rig.flashlightProp.rotation.x = Math.PI * 0.5 - desiredTorchPitch - rightChainX;

  // Toggle incandescent lens glow cleanly so OFF clearly looks unlit
  const targetLensEmissive = lampOn ? 2.4 : 0.0;
  rig.flashlightLensMat.emissiveIntensity = THREE.MathUtils.damp(
    rig.flashlightLensMat.emissiveIntensity,
    targetLensEmissive,
    22,
    safeDt
  );

  // Camera lens is along prop local +Z: totalX = -aimPitch keeps lens aimed forward at target height
  rig.cameraProp.rotation.x = -aimPitch - rightChainX;

  // Radio antenna (+Y) stands upright tilted slightly back for readability
  rig.radioProp.rotation.x = -0.18 - rightChainX;

  // Evidence folio, cassette deck & screwdriver/tool point cleanly forward/upright
  rig.evidenceProp.rotation.x = -0.16 - rightChainX;
  rig.cassetteProp.rotation.x = -0.22 - rightChainX;
  rig.compassProp.rotation.x = -1.08 - rightChainX;
  rig.toolProp.rotation.x = Math.PI * 0.5 + 0.08 - rightChainX;

  // Left-hand notebook tilts comfortably upward for reading/writing
  rig.notebookProp.rotation.x = -0.56 - leftChainX;

  rig.flashlightProp.visible = options.showFlashlight;
  rig.radioProp.visible = options.showRadio;
  rig.evidenceProp.visible = Boolean(options.showEvidenceProp);
  rig.cameraProp.visible = Boolean(options.showCamera);
  rig.notebookProp.visible = Boolean(options.showNotebook);
  rig.cassetteProp.visible = Boolean(options.showCassette);
  rig.compassProp.visible = Boolean(options.showCompass);
  rig.toolProp.visible = Boolean(options.showTool);

  // Drive continuous GPU Linear Blend Skinning skeleton bones on flagship rigs (Investigator & Voss)
  if (rig.skinnedHandle) {
    rig.skinnedHandle.syncFromRigTransforms(rig);
  }
}
