import * as THREE from 'three';
import type { CharacterPose, NpcEmoteState, NpcIdleActivity } from '../../../types/exploration';
import type { CharacterArchetypeId, CharacterRig3D } from '../characters/characterRig';
import {
  computeFacialExpressionTargets,
  resolveCharacterExpression,
  type CharacterExpressionId,
} from './facialExpressions';
import {
  solveArmAimIK,
  solveEquipmentGripIK,
  solveTerrainFootPlantIK,
} from './characterIK';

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
  leftWristX?: number;
  leftWristZ?: number;
  rightShoulderX: number;
  rightShoulderZ: number;
  rightElbowX: number;
  rightWristX?: number;
  rightWristZ?: number;
  /** Optional 5-digit finger/thumb grip curl overrides [0..1]. */
  leftGripAlpha?: number;
  rightGripAlpha?: number;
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
  browInnerLift?: number;
  browFurrow?: number;
  lidDrop?: number;
  noseSneer?: number;
  lipPress?: number;
  mouthSmile?: number;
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
  leftWristX: 0.02,
  leftWristZ: 0,
  rightShoulderX: 0.04,
  rightShoulderZ: 0.07,
  rightElbowX: -0.22,
  rightWristX: 0.03,
  rightWristZ: 0,
  leftGripAlpha: 0,
  rightGripAlpha: 0,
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
  browInnerLift: 0,
  browFurrow: 0,
  lidDrop: 0,
  noseSneer: 0,
  lipPress: 0,
  mouthSmile: 0,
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
  aimYawRad?: number;
  /** Actual ground speed (m/s) used to prevent low-speed foot sliding & blend walk <-> brisk smoothly. */
  actualSpeedMps?: number;
  reducedMotion?: boolean;
  anomalyShake?: number;
  tensionLevel?: number;
  archetype?: CharacterArchetypeId;
  locomotionState?: LocomotionMachineState;
  expression?: CharacterExpressionId;
  timeSec?: number;
  anomalyIntensity?: number;
  /** Optional world-space terrain sample context for left/right foot-plant slope IK. */
  terrain?: {
    worldX: number;
    worldZ: number;
    groundY: number;
    facing: 'left' | 'right';
    roomId: string;
    weight?: number;
  };
  /** Optional bounded local interaction reach target [x, y, z] relative to shoulder center. */
  interactionTargetLocal?: [number, number, number] | null;
}): CharacterMotionTargets {
  const {
    pose,
    stridePhase,
    breathPhase,
    flashlightOn,
    aimPitchRad = 0,
    aimYawRad = 0,
    actualSpeedMps,
    reducedMotion = false,
    anomalyShake = 0,
    tensionLevel = 0,
    archetype = 'investigator',
    locomotionState,
    expression,
    timeSec,
    anomalyIntensity = 0,
    terrain,
    interactionTargetLocal = null,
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
  t.browInnerLift = expr.browInnerLift;
  t.browFurrow = expr.browFurrow;
  t.lidDrop = expr.lidDrop;
  t.noseSneer = expr.noseSneer;
  t.lipPress = expr.lipPress;
  t.mouthSmile = expr.mouthSmile;
  t.eyeYaw = THREE.MathUtils.clamp(t.eyeYaw + expr.gazeYawOffset, -0.28, 0.28);
  t.eyePitch = THREE.MathUtils.clamp(t.eyePitch + expr.gazePitchOffset, -0.16, 0.16);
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

  const applyTerrainIK = (defaultWeight = 1.0) => {
    if (!terrain) return;
    const ik = solveTerrainFootPlantIK({
      worldX: terrain.worldX,
      worldZ: terrain.worldZ,
      groundY: terrain.groundY,
      facing: terrain.facing,
      roomId: terrain.roomId,
      leftHipX: t.leftHipX,
      leftKneeX: t.leftKneeX,
      leftAnkleX: t.leftAnkleX,
      rightHipX: t.rightHipX,
      rightKneeX: t.rightKneeX,
      rightAnkleX: t.rightAnkleX,
      basePelvisY: t.pelvisY,
      weight: terrain.weight ?? defaultWeight,
    });
    t.pelvisY = THREE.MathUtils.clamp(t.pelvisY + ik.pelvisYOffset, 0.38, 0.8);
    t.leftHipX = ik.leftHipX;
    t.leftKneeX = ik.leftKneeX;
    t.leftAnkleX = ik.leftAnkleX;
    t.rightHipX = ik.rightHipX;
    t.rightKneeX = ik.rightKneeX;
    t.rightAnkleX = ik.rightAnkleX;
  };

  // Map machine state to active target if present (keeps legacy pose-only callers 100% compatible)
  const activeState = locomotionState?.currentState;
  const isAnticipating = activeState === 'anticipate' && !reducedMotion;

  if (pose === 'walk' || pose === 'brisk') {
    const resolvedSpeed =
      typeof actualSpeedMps === 'number'
        ? Math.max(0, actualSpeedMps)
        : pose === 'brisk'
        ? 4.6
        : 2.6;
    // Continuous walk<->brisk blend prevents abrupt pose popping at speed threshold
    const briskBlend =
      pose === 'brisk'
        ? Math.max(0.65, THREE.MathUtils.clamp((resolvedSpeed - 2.6) / 1.8, 0, 1))
        : THREE.MathUtils.clamp((resolvedSpeed - 2.8) / 1.8, 0, 0.65);
    // Low-speed amplitude taper eliminates foot sliding during accel / decel stops
    const speedT = THREE.MathUtils.clamp((resolvedSpeed - 0.08) / 1.35, 0.25, 1.0);
    const smoothSpeedAmp = speedT * speedT * (3 - 2 * speedT);

    const swingAmp = THREE.MathUtils.lerp(0.44, 0.62, briskBlend) * prof.strideAmpScale * smoothSpeedAmp;
    const armAmp = THREE.MathUtils.lerp(0.36, 0.54, briskBlend) * prof.strideAmpScale * smoothSpeedAmp;
    const kneeAmp = THREE.MathUtils.lerp(0.38, 0.56, briskBlend) * smoothSpeedAmp;
    const s = Math.sin(stridePhase);
    const c = Math.cos(stridePhase);
    const strideBounce = Math.abs(s) * THREE.MathUtils.lerp(0.012, 0.022, briskBlend) * smoothSpeedAmp;

    // Opposite pelvis yaw vs torso twist for natural human contrapposto
    t.pelvisYaw = s * THREE.MathUtils.lerp(0.065, 0.1, briskBlend) * smoothSpeedAmp;
    t.torsoYaw = -s * THREE.MathUtils.lerp(0.075, 0.12, briskBlend) * smoothSpeedAmp;
    t.pelvisX = s * THREE.MathUtils.lerp(0.012, 0.018, briskBlend) * smoothSpeedAmp;

    t.torsoPitch =
      THREE.MathUtils.lerp(0.08, 0.16, briskBlend) * (0.65 + 0.35 * smoothSpeedAmp) +
      prof.postureLean +
      (isAnticipating ? 0.075 : 0);
    t.torsoRoll = s * THREE.MathUtils.lerp(0.028, 0.045, briskBlend) * smoothSpeedAmp;
    t.coatHemX =
      THREE.MathUtils.lerp(0.13, 0.24, briskBlend) * smoothSpeedAmp +
      Math.abs(c) * 0.08 * prof.coatFlareScale * smoothSpeedAmp;

    t.headPitch = -0.035 + prof.headTilt + breath * 0.018 - briskBlend * 0.02;
    t.headYaw = s * -0.04 * smoothSpeedAmp;
    t.eyeYaw = THREE.MathUtils.clamp(t.headYaw * -0.5 + aimYawRad * 0.22, -0.22, 0.22);

    t.leftHipX = -s * swingAmp;
    t.rightHipX = s * swingAmp;
    // Knee lifts cleanly during swing phase; near-straightened during stance phase
    t.leftKneeX = Math.max(0.045, -c * kneeAmp + (s > 0 ? 0.05 : 0));
    t.rightKneeX = Math.max(0.045, c * kneeAmp + (s < 0 ? 0.05 : 0));

    // Believable ankle heel-strike (dorsiflex) & toe-off (plantarflex) compensation
    t.leftAnkleX = THREE.MathUtils.clamp(-(t.leftHipX + t.leftKneeX * 0.65) + Math.max(0, c) * 0.18 * smoothSpeedAmp, -0.45, 0.42);
    t.rightAnkleX = THREE.MathUtils.clamp(-(t.rightHipX + t.rightKneeX * 0.65) + Math.max(0, -c) * 0.18 * smoothSpeedAmp, -0.45, 0.42);

    // Compute exact ground-planted pelvis height + subtle double-frequency stride bounce
    t.pelvisY = computeFootPlantPelvisY(t) + strideBounce * 0.45 + (isAnticipating ? -0.018 : 0);
    applyTerrainIK(0.65);

    t.leftShoulderX = s * armAmp;
    t.leftShoulderZ = -prof.shoulderGuard * 0.85;
    t.leftElbowX = -0.28 - Math.max(0, s) * 0.25 * smoothSpeedAmp;
    t.leftWristX = THREE.MathUtils.clamp(-t.leftElbowX * 0.14, -0.22, 0.22);

    if (flashlightOn) {
      const aim = solveArmAimIK({
        aimPitchRad,
        aimYawRad,
        torsoPitchRad: t.torsoPitch,
        strideBob: c * smoothSpeedAmp,
      });
      t.rightShoulderX = aim.shoulderX;
      t.rightShoulderZ = aim.shoulderZ;
      t.rightElbowX = aim.elbowX;
      t.rightWristX = aim.wristX;
      t.rightGripAlpha = 0.98;
    } else {
      t.rightShoulderX = -s * armAmp;
      t.rightShoulderZ = prof.shoulderGuard * 0.85;
      t.rightElbowX = -0.26 - Math.max(0, -s) * 0.25 * smoothSpeedAmp;
      t.rightWristX = THREE.MathUtils.clamp(-t.rightElbowX * 0.14, -0.22, 0.22);
    }

    t.scarf1X = THREE.MathUtils.lerp(0.38, 0.62, briskBlend) * smoothSpeedAmp + Math.abs(c) * 0.16;
    t.scarf2X = THREE.MathUtils.lerp(0.32, 0.55, briskBlend) * smoothSpeedAmp + Math.sin(stridePhase * 1.4) * 0.18;
    return t;
  }

  if (pose === 'turn') {
    const turnWave = reducedMotion ? 0 : Math.sin((locomotionState?.stateTime ?? 0.06) * Math.PI * 6.5);
    t.torsoPitch = 0.06;
    t.torsoRoll = 0.075 * (0.7 + 0.3 * Math.abs(turnWave));
    t.torsoYaw = 0.16;
    t.pelvisYaw = 0.08;
    t.pelvisX = turnWave * 0.014;
    t.coatHemX = 0.2 * prof.coatFlareScale;
    t.headYaw = 0.24;
    t.eyeYaw = 0.18;
    // Pivot weight transfer & slight heel lift during in-place turn
    t.leftHipX = -0.14 - turnWave * 0.05;
    t.leftKneeX = 0.24 + Math.max(0, turnWave) * 0.1;
    t.leftAnkleX = -0.09;
    t.rightHipX = 0.12 + turnWave * 0.05;
    t.rightKneeX = 0.16 + Math.max(0, -turnWave) * 0.1;
    t.rightAnkleX = -0.12;
    t.pelvisY = computeFootPlantPelvisY(t);
    applyTerrainIK(0.85);
    if (flashlightOn) {
      const aim = solveArmAimIK({ aimPitchRad, aimYawRad, torsoPitchRad: t.torsoPitch });
      t.rightShoulderX = aim.shoulderX;
      t.rightShoulderZ = aim.shoulderZ;
      t.rightElbowX = aim.elbowX;
      t.rightWristX = aim.wristX;
      t.rightGripAlpha = 0.96;
    } else {
      t.rightShoulderX = -0.18;
      t.rightElbowX = -0.34;
    }
    t.leftShoulderX = 0.12;
    t.leftElbowX = -0.36;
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
    applyTerrainIK(0.5);
    t.leftShoulderX = 0.22;
    t.leftElbowX = -0.48;
    const aim = solveArmAimIK({
      aimPitchRad: THREE.MathUtils.clamp(aimPitchRad, -0.62, 0.38),
      aimYawRad,
      torsoPitchRad: t.torsoPitch,
      isCrouching: true,
    });
    t.rightShoulderX = aim.shoulderX;
    t.rightShoulderZ = aim.shoulderZ;
    t.rightElbowX = aim.elbowX;
    t.rightWristX = aim.wristX;
    t.rightGripAlpha = flashlightOn ? 0.96 : 0.2;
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
    applyTerrainIK(0.7);
    const grip = solveEquipmentGripIK({
      equipment: 'pickup',
      breathPhase,
      reducedMotion,
      interactionTargetLocal,
    });
    Object.assign(t, grip);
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
    applyTerrainIK(1.0);
    const aim = solveArmAimIK({
      aimPitchRad: THREE.MathUtils.clamp(aimPitchRad, -0.58, 0.4),
      aimYawRad,
      torsoPitchRad: t.torsoPitch,
    });
    t.rightShoulderX = aim.shoulderX - 0.04;
    t.rightShoulderZ = aim.shoulderZ;
    t.rightElbowX = aim.elbowX + 0.08;
    t.rightWristX = aim.wristX;
    t.leftShoulderX = -0.18;
    t.leftElbowX = -0.48;
    t.rightGripAlpha = flashlightOn ? 0.96 : 0.4;
    return t;
  }

  if (pose === 'operate') {
    // Alternating two-handed console/machinery dial & switch operation with optional reach target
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
    applyTerrainIK(1.0);
    const grip = solveEquipmentGripIK({
      equipment: 'operate',
      breathPhase,
      reducedMotion,
      interactionTargetLocal,
    });
    Object.assign(t, grip);
    return t;
  }

  if (pose === 'present_evidence') {
    t.pelvisY = 0.715 + breath * 0.005;
    applyTerrainIK(1.0);
    t.torsoPitch = 0.08;
    t.torsoYaw = -0.08;
    t.headPitch = 0.05;
    t.headYaw = 0.04;
    Object.assign(t, solveEquipmentGripIK({ equipment: 'evidence', breathPhase, reducedMotion }));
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
    t.leftWristX = 0.12;
    t.rightShoulderX = 0.04;
    t.rightElbowX = -0.28;
    applyTerrainIK(1.0);
    return t;
  }

  if (pose === 'radio') {
    t.pelvisY = 0.715 + breath * 0.006;
    t.torsoPitch = 0.04;
    t.headPitch = 0.12;
    t.headYaw = 0.12;
    t.eyePitch = 0.08;
    Object.assign(t, solveEquipmentGripIK({ equipment: 'radio', breathPhase, reducedMotion }));
    applyTerrainIK(1.0);
    return t;
  }

  if (pose === 'camera') {
    t.pelvisY = 0.715 + breath * 0.003;
    t.torsoPitch = 0.04;
    t.headPitch = 0.05 + THREE.MathUtils.clamp(aimPitchRad * 0.45, -0.25, 0.25);
    t.headYaw = 0.06;
    Object.assign(t, solveEquipmentGripIK({ equipment: 'camera', aimPitchRad, breathPhase, reducedMotion }));
    applyTerrainIK(1.0);
    return t;
  }

  if (pose === 'notebook') {
    t.pelvisY = 0.715 + breath * 0.005;
    t.torsoPitch = 0.09;
    t.headPitch = 0.24;
    t.headYaw = 0.04;
    t.eyePitch = 0.12;
    Object.assign(t, solveEquipmentGripIK({ equipment: 'notebook', breathPhase, reducedMotion }));
    applyTerrainIK(1.0);
    return t;
  }

  // Dedicated calm conversational player stance when dialogue overlay is open
  if (activeState === 'converse') {
    const convWave = reducedMotion ? 0 : Math.sin(breathPhase * 1.15);
    t.pelvisX = shift * 0.014;
    t.pelvisYaw = shift * 0.025;
    t.torsoRoll = -shift * 0.015;
    t.torsoPitch = prof.postureLean + breath * 0.012;
    t.headPitch = prof.headTilt + convWave * 0.028;
    t.headYaw = convWave * 0.05;
    t.leftKneeX = 0.05 + Math.max(0, shift) * 0.06;
    t.rightKneeX = 0.05 + Math.max(0, -shift) * 0.06;
    t.leftAnkleX = -t.leftKneeX * 0.5;
    t.rightAnkleX = -t.rightKneeX * 0.5;
    t.pelvisY = computeFootPlantPelvisY(t) + breath * 0.006;
    applyTerrainIK(1.0);
    t.leftShoulderX = -0.26 + convWave * 0.04;
    t.leftShoulderZ = -0.06;
    t.leftElbowX = -0.56;
    t.leftWristX = 0.08;
    if (flashlightOn) {
      const aim = solveArmAimIK({ aimPitchRad, aimYawRad, torsoPitchRad: t.torsoPitch });
      t.rightShoulderX = aim.shoulderX;
      t.rightShoulderZ = aim.shoulderZ;
      t.rightElbowX = aim.elbowX;
      t.rightWristX = aim.wristX;
      t.rightGripAlpha = 0.96;
    } else {
      t.rightShoulderX = -0.22 - convWave * 0.05;
      t.rightElbowX = -0.52;
      t.rightWristX = 0.06;
    }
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
  applyTerrainIK(1.0);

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
  t.eyeYaw = reducedMotion ? 0 : THREE.MathUtils.clamp(Math.sin(breathPhase * 0.52) * 0.08 + aimYawRad * 0.28, -0.22, 0.22);
  if (flashlightOn) {
    t.eyePitch = THREE.MathUtils.clamp(-idleAimClamped * 0.28, -0.14, 0.14);
  }

  t.leftShoulderX = 0.06 + breath * 0.028 - tensionShoulders * 1.6;
  t.leftShoulderZ = -prof.shoulderGuard - tensionShoulders * 0.4;
  t.leftElbowX = -0.2 - tensionShoulders * 3.8;
  t.leftWristX = THREE.MathUtils.clamp(-t.leftElbowX * 0.12, -0.2, 0.2);

  if (flashlightOn) {
    const aim = solveArmAimIK({
      aimPitchRad: idleAimClamped,
      aimYawRad,
      torsoPitchRad: t.torsoPitch,
      strideBob: breath * 0.25,
    });
    t.rightShoulderX = aim.shoulderX;
    t.rightShoulderZ = aim.shoulderZ;
    t.rightElbowX = aim.elbowX;
    t.rightWristX = aim.wristX;
    t.rightGripAlpha = 0.98;
  } else {
    t.rightShoulderX = 0.05 - breath * 0.02 - tensionShoulders * 1.2;
    t.rightElbowX = -0.22 - tensionShoulders * 3.2;
    t.rightWristX = THREE.MathUtils.clamp(-t.rightElbowX * 0.12, -0.2, 0.2);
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
  /** Optional: raises forearm naturally when NPC is carrying or aiming a held studio/scene prop. */
  holdingProp?: boolean;
  flashlightOn?: boolean;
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
    holdingProp = false,
    flashlightOn = false,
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
  t.browInnerLift = expr.browInnerLift;
  t.browFurrow = expr.browFurrow;
  t.lidDrop = expr.lidDrop;
  t.noseSneer = expr.noseSneer;
  t.lipPress = expr.lipPress;
  t.mouthSmile = expr.mouthSmile;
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
  t.eyeYaw = THREE.MathUtils.clamp(clampedYaw * 0.55 + expr.gazeYawOffset, -0.28, 0.28);
  t.eyePitch = THREE.MathUtils.clamp(clampedPitch * 0.65 + expr.gazePitchOffset, -0.16, 0.16);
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

  if (holdingProp && !isTalking && evidenceReaction === null && emote === 'idle') {
    if (flashlightOn) {
      t.rightShoulderX = -0.58 + breath * 0.015;
      t.rightShoulderZ = -0.04;
      t.rightElbowX = -0.84;
    } else {
      t.rightShoulderX = -0.34 + breath * 0.012;
      t.rightShoulderZ = -0.02;
      t.rightElbowX = -0.78;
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
  if (rig.leftWrist) {
    const lwx = THREE.MathUtils.clamp(targets.leftWristX ?? -targets.leftElbowX * 0.14, -0.36, 0.38);
    const lwz = THREE.MathUtils.clamp(targets.leftWristZ ?? 0, -0.28, 0.28);
    rig.leftWrist.rotation.x = THREE.MathUtils.damp(rig.leftWrist.rotation.x, lwx, lambdaLimbs, safeDt);
    rig.leftWrist.rotation.z = THREE.MathUtils.damp(rig.leftWrist.rotation.z, lwz, lambdaLimbs, safeDt);
  }

  rig.rightShoulder.rotation.x = THREE.MathUtils.damp(rig.rightShoulder.rotation.x, targets.rightShoulderX, lambdaBody, safeDt);
  rig.rightShoulder.rotation.z = THREE.MathUtils.damp(rig.rightShoulder.rotation.z, targets.rightShoulderZ, lambdaBody, safeDt);
  rig.rightElbow.rotation.x = THREE.MathUtils.damp(rig.rightElbow.rotation.x, targets.rightElbowX, lambdaBody, safeDt);
  if (rig.rightWrist) {
    const rwx = THREE.MathUtils.clamp(targets.rightWristX ?? -targets.rightElbowX * 0.14, -0.36, 0.38);
    const rwz = THREE.MathUtils.clamp(targets.rightWristZ ?? 0, -0.28, 0.28);
    rig.rightWrist.rotation.x = THREE.MathUtils.damp(rig.rightWrist.rotation.x, rwx, lambdaLimbs, safeDt);
    rig.rightWrist.rotation.z = THREE.MathUtils.damp(rig.rightWrist.rotation.z, rwz, lambdaLimbs, safeDt);
  }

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

  const lidBase = Math.max(targets.blinkClose, (targets.lidDrop ?? 0) * 0.72, targets.eyeSquint * 0.34);
  const almondUpper = rig.leftEyelid.userData?.almondLid as
    | { baseY: number; baseScaleY: number }
    | undefined;
  if (almondUpper) {
    // Almond eyelid rotates gently forward/down over cornea when blinking or drooping
    const blinkRot = lidBase * 0.56;
    const dropY = almondUpper.baseY - lidBase * 0.0042;
    rig.leftEyelid.rotation.x = THREE.MathUtils.damp(rig.leftEyelid.rotation.x, blinkRot, lambdaBlink, safeDt);
    rig.rightEyelid.rotation.x = THREE.MathUtils.damp(rig.rightEyelid.rotation.x, blinkRot, lambdaBlink, safeDt);
    rig.leftEyelid.position.y = THREE.MathUtils.damp(rig.leftEyelid.position.y, dropY, lambdaBlink, safeDt);
    rig.rightEyelid.position.y = THREE.MathUtils.damp(rig.rightEyelid.position.y, dropY, lambdaBlink, safeDt);
  } else {
    const lidScale = THREE.MathUtils.clamp(0.2 + lidBase * 0.92, 0.2, 1.12);
    const lidY = 0.159 - (lidScale - 0.2) * 0.011;
    rig.leftEyelid.scale.y = THREE.MathUtils.damp(rig.leftEyelid.scale.y, lidScale, lambdaBlink, safeDt);
    rig.rightEyelid.scale.y = THREE.MathUtils.damp(rig.rightEyelid.scale.y, lidScale, lambdaBlink, safeDt);
    rig.leftEyelid.position.y = THREE.MathUtils.damp(rig.leftEyelid.position.y, lidY, lambdaBlink, safeDt);
    rig.rightEyelid.position.y = THREE.MathUtils.damp(rig.rightEyelid.position.y, lidY, lambdaBlink, safeDt);
  }

  if (rig.leftLowerLid && rig.rightLowerLid) {
    const almondLower = rig.leftLowerLid.userData?.almondLid as
      | { baseY: number; baseScaleY: number }
      | undefined;
    if (almondLower) {
      const sq = THREE.MathUtils.clamp(targets.eyeSquint + (targets.mouthSmile ?? 0) * 0.35, 0, 1);
      const liftY = almondLower.baseY + sq * 0.0024;
      rig.leftLowerLid.rotation.x = THREE.MathUtils.damp(rig.leftLowerLid.rotation.x, -sq * 0.18, lambdaFace, safeDt);
      rig.rightLowerLid.rotation.x = THREE.MathUtils.damp(rig.rightLowerLid.rotation.x, -sq * 0.18, lambdaFace, safeDt);
      rig.leftLowerLid.position.y = THREE.MathUtils.damp(rig.leftLowerLid.position.y, liftY, lambdaFace, safeDt);
      rig.rightLowerLid.position.y = THREE.MathUtils.damp(rig.rightLowerLid.position.y, liftY, lambdaFace, safeDt);
    } else {
      const lowerScale = THREE.MathUtils.clamp(0.22 + targets.eyeSquint * 0.38 + (targets.mouthSmile ?? 0) * 0.16, 0.22, 0.68);
      const lowerY = 0.144 + (lowerScale - 0.22) * 0.008;
      rig.leftLowerLid.scale.y = THREE.MathUtils.damp(rig.leftLowerLid.scale.y, lowerScale, lambdaFace, safeDt);
      rig.rightLowerLid.scale.y = THREE.MathUtils.damp(rig.rightLowerLid.scale.y, lowerScale, lambdaFace, safeDt);
      rig.leftLowerLid.position.y = THREE.MathUtils.damp(rig.leftLowerLid.position.y, lowerY, lambdaFace, safeDt);
      rig.rightLowerLid.position.y = THREE.MathUtils.damp(rig.rightLowerLid.position.y, lowerY, lambdaFace, safeDt);
    }
  }

  rig.mouthLine.scale.y = THREE.MathUtils.damp(
    rig.mouthLine.scale.y,
    1 + targets.mouthOpen * 1.25 - (targets.lipPress ?? 0) * 0.2,
    16,
    safeDt
  );
  rig.mouthLine.position.y = THREE.MathUtils.damp(
    rig.mouthLine.position.y,
    rig.baseMouthY + targets.mouthCurve * 0.0032,
    12,
    safeDt
  );
  rig.hairSwayGroup.rotation.x = THREE.MathUtils.damp(
    rig.hairSwayGroup.rotation.x,
    targets.hairSwayX,
    7.5,
    safeDt
  );

  // Drive all 10 GPU facial morph targets on Balanced & Cinematic sculpted head meshes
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
      targets.browFurrow !== undefined
        ? targets.browFurrow
        : Math.max(0, targets.leftBrowTilt * -2.2, targets.rightBrowTilt * 2.2) + targets.eyeSquint * 0.45,
      lambdaFace
    );
    dampMorph(
      'cheek_squint',
      targets.eyeSquint * 0.72 + Math.max(0, targets.mouthCurve) * 0.52,
      lambdaFace
    );
    dampMorph('jaw_open', targets.mouthOpen, 16);
    dampMorph('mouth_frown', Math.max(0, -targets.mouthCurve) * 0.85, 12);
    dampMorph('mouth_smile', targets.mouthSmile ?? Math.max(0, targets.mouthCurve) * 0.75, 12);
    dampMorph('brow_concern', targets.browInnerLift ?? 0, lambdaFace);
    dampMorph('lid_close', Math.max(targets.blinkClose, targets.lidDrop ?? 0), lambdaBlink);
    dampMorph('nose_sneer', targets.noseSneer ?? 0, lambdaFace);
    dampMorph('lip_press', targets.lipPress ?? 0, lambdaFace);
  }

  // Dynamic world-space orientation compensation for every hand-socketed prop
  // so equipment physically points forward / upright regardless of arm swing, wrist flex or crouch pitch.
  const rightChainX =
    rig.torso.rotation.x +
    rig.rightShoulder.rotation.x +
    rig.rightElbow.rotation.x +
    (rig.rightWrist?.rotation.x ?? 0);
  const leftChainX =
    rig.torso.rotation.x +
    rig.leftShoulder.rotation.x +
    rig.leftElbow.rotation.x +
    (rig.leftWrist?.rotation.x ?? 0);
  const aimPitch = THREE.MathUtils.clamp(options.aimPitchRad ?? 0, -0.58, 0.52);
  const lampOn = Boolean(options.flashlightOn);

  // Flashlight barrel is along prop local +Y: totalX = PI/2 - aimPitch -> points straight along aim vector
  // When switched off, lower naturally alongside forearm rather than protruding sideways from the wrist
  const desiredTorchPitch = lampOn ? aimPitch : -0.92;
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

  // Dynamic 5-digit hand grip closing: prop-specific finger/thumb curl weights
  const dampHandGrip = (hand: CharacterRig3D['rightHandGrip'], gripAlpha: number) => {
    if (!hand) return;
    const g = THREE.MathUtils.clamp(gripAlpha, 0, 1);
    for (const f of hand.fingers) {
      const targetBase = THREE.MathUtils.lerp(f.openCurl, f.gripCurl, g);
      f.basePivot.rotation.x = THREE.MathUtils.damp(f.basePivot.rotation.x, targetBase, 16, safeDt);
      f.midPivot.rotation.x = THREE.MathUtils.damp(f.midPivot.rotation.x, targetBase * 0.72, 16, safeDt);
    }
    const tx = THREE.MathUtils.lerp(hand.openThumbRot[0], hand.gripThumbRot[0], g);
    const ty = THREE.MathUtils.lerp(hand.openThumbRot[1], hand.gripThumbRot[1], g);
    const tz = THREE.MathUtils.lerp(hand.openThumbRot[2], hand.gripThumbRot[2], g);
    hand.thumbPivot.rotation.x = THREE.MathUtils.damp(hand.thumbPivot.rotation.x, tx, 16, safeDt);
    hand.thumbPivot.rotation.y = THREE.MathUtils.damp(hand.thumbPivot.rotation.y, ty, 16, safeDt);
    hand.thumbPivot.rotation.z = THREE.MathUtils.damp(hand.thumbPivot.rotation.z, tz, 16, safeDt);
  };

  const rightHolding =
    options.showFlashlight ||
    options.showRadio ||
    Boolean(options.showEvidenceProp) ||
    Boolean(options.showCamera) ||
    Boolean(options.showCassette) ||
    Boolean(options.showCompass) ||
    Boolean(options.showTool);
  const leftHolding = Boolean(options.showNotebook) || Boolean(options.showCamera) || options.showRadio;
  const targetRightGrip =
    targets.rightGripAlpha && targets.rightGripAlpha > 0
      ? targets.rightGripAlpha
      : rightHolding
      ? 1
      : 0;
  const targetLeftGrip =
    targets.leftGripAlpha && targets.leftGripAlpha > 0
      ? targets.leftGripAlpha
      : leftHolding
      ? 0.72
      : 0;
  dampHandGrip(rig.rightHandGrip, rightHolding ? targetRightGrip : 0);
  dampHandGrip(rig.leftHandGrip, leftHolding ? targetLeftGrip : 0);

  // Drive continuous GPU Linear Blend Skinning skeleton bones as the single final authority
  if (rig.skinnedHandle) {
    rig.skinnedHandle.syncFromRigTransforms(rig);
  }
}
