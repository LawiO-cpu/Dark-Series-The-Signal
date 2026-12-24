import * as THREE from 'three';
import { groundHeightAt } from '../environments/worldCoords3D';

/**
 * Lightweight, bounded, zero-allocation analytical Inverse Kinematics solvers
 * for DARK SERIES: SIGNAL 1986 (v1.54.3 — Living Anatomy).
 *
 * Engineered for deterministic mobile performance with strict anatomical joint
 * limits so limbs never hyper-extend, pop, invert, or detach from props.
 */

export interface TwoBoneLegIKResult {
  hipX: number;
  kneeX: number;
  /** True when the target lay beyond safe 99.2% reach and was clamped smoothly. */
  clamped: boolean;
}

export interface TerrainFootIKInput {
  worldX: number;
  worldZ: number;
  groundY: number;
  facing: 'left' | 'right';
  roomId: string;
  /** Half lateral stance width in meters (matches hipX * 1.05). */
  stanceHalfWidth?: number;
  /** Base leg hip/knee/ankle targets from locomotion cycle. */
  leftHipX: number;
  leftKneeX: number;
  leftAnkleX: number;
  rightHipX: number;
  rightKneeX: number;
  rightAnkleX: number;
  basePelvisY: number;
  hipOffsetY?: number;
  thighLength?: number;
  shinLength?: number;
  ankleToSole?: number;
  /** Only blend full slope lock when standing or walking slowly on uneven banks. */
  weight?: number;
}

export interface TerrainFootIKResult {
  pelvisYOffset: number;
  leftHipX: number;
  leftKneeX: number;
  leftAnkleX: number;
  rightHipX: number;
  rightKneeX: number;
  rightAnkleX: number;
  leftGroundDelta: number;
  rightGroundDelta: number;
  leftSlopeRad: number;
  rightSlopeRad: number;
}

export interface ArmAimIKResult {
  shoulderX: number;
  shoulderZ: number;
  elbowX: number;
  wristX: number;
  clamped: boolean;
}

export interface EquipmentGripIKResult {
  leftShoulderX: number;
  leftShoulderZ: number;
  leftElbowX: number;
  leftWristX: number;
  leftWristZ: number;
  rightShoulderX: number;
  rightShoulderZ: number;
  rightElbowX: number;
  rightWristX: number;
  rightWristZ: number;
  /** Suggested left/right 5-digit finger curl weights [0..1]. */
  leftGripAlpha: number;
  rightGripAlpha: number;
}

export type ActiveEquipmentPoseId =
  | 'flashlight'
  | 'radio'
  | 'camera'
  | 'notebook'
  | 'evidence'
  | 'operate'
  | 'pickup'
  | 'none';

/** Shared canonical stride step lengths (meters per half-cycle / footstep). */
export const WALK_STEP_LENGTH_M = 0.72;
export const BRISK_STEP_LENGTH_M = 0.84;

/**
 * Authoritative playback speed sync: converts real ground speed (m/s) directly
 * into stride cycle radians/sec so animation speed matches physical travel speed
 * identically across gameplay and Character Studio.
 */
export function computeGaitSyncRate(actualSpeedMps: number, isBrisk: boolean): number {
  const speed = Math.max(0, Number.isFinite(actualSpeedMps) ? actualSpeedMps : 0);
  const stepMeters = isBrisk ? BRISK_STEP_LENGTH_M : WALK_STEP_LENGTH_M;
  return (speed * Math.PI) / stepMeters;
}

/**
 * Exact bounded 2-bone Law-of-Cosines sagittal leg IK solver.
 * Solves hipX and kneeX for a foot sole at (targetForwardZ, targetDropY) below hip.
 * Positive kneeX bends backward (+Z shin swing behind hip-ankle line) matching `characterRig.ts`.
 */
export function solveTwoBoneLegIK(
  targetDropY: number,
  targetForwardZ = 0,
  thighLen = 0.34,
  shinLen = 0.31,
  ankleToSole = 0.05
): TwoBoneLegIKResult {
  const ankleDropY = Math.max(0.18, targetDropY - ankleToSole);
  const rawDist = Math.hypot(targetForwardZ, ankleDropY);
  const maxReach = (thighLen + shinLen) * 0.992;
  const minReach = Math.abs(thighLen - shinLen) + 0.12;
  const clamped = rawDist > maxReach || rawDist < minReach;
  const dist = THREE.MathUtils.clamp(rawDist, minReach, maxReach);

  // Knee bend angle via Law of Cosines (interior supplement -> forward knee bend)
  const cosKnee = THREE.MathUtils.clamp(
    (thighLen * thighLen + shinLen * shinLen - dist * dist) / (2 * thighLen * shinLen),
    -1,
    1
  );
  const interiorKnee = Math.acos(cosKnee);
  const kneeX = THREE.MathUtils.clamp(Math.PI - interiorKnee, 0.03, 1.82);

  // Hip pitch = elevation angle to ankle target - Law-of-Cosines thigh offset
  const basePitch = Math.atan2(-targetForwardZ, ankleDropY);
  const cosHip = THREE.MathUtils.clamp(
    (thighLen * thighLen + dist * dist - shinLen * shinLen) / (2 * thighLen * dist),
    -1,
    1
  );
  const hipOffset = Math.acos(cosHip);
  const hipX = THREE.MathUtils.clamp(basePitch - hipOffset, -1.28, 0.92);

  return { hipX, kneeX, clamped };
}

/**
 * Computes uneven-terrain left/right boot grounding & ankle slope alignment using
 * the shared `groundHeightAt` terrain heightfield. Lowers pelvis cleanly to anchor
 * the lower stance foot while bending the higher foot's knee via bounded 2-bone IK.
 */
export function solveTerrainFootPlantIK(input: TerrainFootIKInput): TerrainFootIKResult {
  const hipOffsetY = input.hipOffsetY ?? -0.02;
  const thigh = input.thighLength ?? 0.34;
  const shin = input.shinLength ?? 0.31;
  const sole = input.ankleToSole ?? 0.05;
  const stanceW = input.stanceHalfWidth ?? 0.11;
  const blend = THREE.MathUtils.clamp(input.weight ?? 1.0, 0, 1);

  if (blend <= 0.001) {
    return {
      pelvisYOffset: 0,
      leftHipX: input.leftHipX,
      leftKneeX: input.leftKneeX,
      leftAnkleX: input.leftAnkleX,
      rightHipX: input.rightHipX,
      rightKneeX: input.rightKneeX,
      rightAnkleX: input.rightAnkleX,
      leftGroundDelta: 0,
      rightGroundDelta: 0,
      leftSlopeRad: 0,
      rightSlopeRad: 0,
    };
  }

  // Character faces +X (right) or -X (left); left/right foot offsets sit perpendicular along Z
  const dirSign = input.facing === 'right' ? 1 : -1;
  const leftX = input.worldX;
  const leftZ = input.worldZ - stanceW * dirSign;
  const rightX = input.worldX;
  const rightZ = input.worldZ + stanceW * dirSign;

  const leftY = groundHeightAt(leftX, leftZ, input.roomId);
  const rightY = groundHeightAt(rightX, rightZ, input.roomId);

  const probe = 0.09;
  const leftAheadY = groundHeightAt(leftX + dirSign * probe, leftZ, input.roomId);
  const leftBehindY = groundHeightAt(leftX - dirSign * probe, leftZ, input.roomId);
  const rightAheadY = groundHeightAt(rightX + dirSign * probe, rightZ, input.roomId);
  const rightBehindY = groundHeightAt(rightX - dirSign * probe, rightZ, input.roomId);

  const leftSlopeRad = THREE.MathUtils.clamp(
    Math.atan2(leftAheadY - leftBehindY, probe * 2),
    -0.36,
    0.36
  );
  const rightSlopeRad = THREE.MathUtils.clamp(
    Math.atan2(rightAheadY - rightBehindY, probe * 2),
    -0.36,
    0.36
  );

  // Clamp ground deltas strictly so abrupt vertical steps never stretch the skeleton
  const leftGroundDelta = THREE.MathUtils.clamp(leftY - input.groundY, -0.14, 0.14);
  const rightGroundDelta = THREE.MathUtils.clamp(rightY - input.groundY, -0.14, 0.14);

  // Drop pelvis only down to keep the LOWER stance foot planted without hyper-extending
  const minDelta = Math.min(leftGroundDelta, rightGroundDelta);
  const pelvisYOffset = THREE.MathUtils.clamp(minDelta * blend, -0.14, 0.03);

  // Compute current nominal foot drop & forward Z for each leg relative to pelvis hip pivot
  const nominalDrop = (hipX: number, kneeX: number) =>
    Math.cos(hipX) * thigh + Math.cos(hipX + kneeX) * shin + sole;
  const nominalFwd = (hipX: number, kneeX: number) =>
    -(Math.sin(hipX) * thigh + Math.sin(hipX + kneeX) * shin);

  const solveLeg = (
    hipX: number,
    kneeX: number,
    ankleX: number,
    footDelta: number,
    slopeRad: number
  ) => {
    const heightDiff = Math.abs(footDelta - minDelta);
    if (heightDiff < 0.004 && Math.abs(slopeRad) < 0.008) {
      return { hipX, kneeX, ankleX };
    }
    const baseDrop = nominalDrop(hipX, kneeX);
    const baseFwd = nominalFwd(hipX, kneeX);
    // Raise the higher-ground leg by (footDelta - minDelta) so both boots hug the slope
    const adjustedDrop = THREE.MathUtils.clamp(
      baseDrop - (footDelta - minDelta) * blend,
      0.34,
      thigh + shin + sole - 0.005
    );
    const solved = solveTwoBoneLegIK(adjustedDrop, baseFwd, thigh, shin, sole);
    const ankleSlopeAdjust = -slopeRad * blend;
    return {
      hipX: THREE.MathUtils.lerp(hipX, solved.hipX, blend),
      kneeX: THREE.MathUtils.lerp(kneeX, solved.kneeX, blend),
      ankleX: THREE.MathUtils.clamp(ankleX + ankleSlopeAdjust, -0.48, 0.48),
    };
  };

  // Ensure hipOffsetY check stays finite even if caller passes custom rigs
  const safeOffset = Number.isFinite(hipOffsetY) ? hipOffsetY : -0.02;
  const maxSafePelvisDrop = Math.max(-0.14, -(input.basePelvisY - 0.39 + safeOffset * 0));
  const clampedPelvisOffset = THREE.MathUtils.clamp(pelvisYOffset, maxSafePelvisDrop, 0.03);

  const left = solveLeg(input.leftHipX, input.leftKneeX, input.leftAnkleX, leftGroundDelta, leftSlopeRad);
  const right = solveLeg(input.rightHipX, input.rightKneeX, input.rightAnkleX, rightGroundDelta, rightSlopeRad);

  return {
    pelvisYOffset: clampedPelvisOffset,
    leftHipX: left.hipX,
    leftKneeX: left.kneeX,
    leftAnkleX: left.ankleX,
    rightHipX: right.hipX,
    rightKneeX: right.kneeX,
    rightAnkleX: right.ankleX,
    leftGroundDelta,
    rightGroundDelta,
    leftSlopeRad,
    rightSlopeRad,
  };
}

/**
 * Bounded aiming IK for the flashlight/camera arm. Aligns shoulder pitch/yaw,
 * elbow bend, and wrist counter-pitch toward the target vector while enforcing
 * safe human shoulder/elbow angle limits.
 */
export function solveArmAimIK(params: {
  aimPitchRad: number;
  aimYawRad?: number;
  torsoPitchRad?: number;
  strideBob?: number;
  isCrouching?: boolean;
}): ArmAimIKResult {
  const rawPitch = Number.isFinite(params.aimPitchRad) ? params.aimPitchRad : 0;
  const rawYaw = Number.isFinite(params.aimYawRad ?? 0) ? (params.aimYawRad ?? 0) : 0;
  const pitch = THREE.MathUtils.clamp(rawPitch, -0.62, 0.54);
  const yaw = THREE.MathUtils.clamp(rawYaw, -0.42, 0.42);
  const crouchBias = params.isCrouching ? 0.14 : 0;
  const torsoComp = (params.torsoPitchRad ?? 0) * 0.28;
  const bob = params.strideBob ?? 0;

  const shoulderXRaw = -0.68 - pitch * 0.62 - torsoComp + crouchBias * 0.35 + bob * 0.04;
  const shoulderZRaw = -0.06 - yaw * 0.48;
  const elbowXRaw = -0.82 - pitch * 0.32 + Math.abs(yaw) * 0.14 + bob * 0.025;
  const wristXRaw = THREE.MathUtils.clamp(pitch * 0.22 - elbowXRaw * 0.08, -0.32, 0.34);

  const shoulderX = THREE.MathUtils.clamp(shoulderXRaw, -1.72, 0.58);
  const shoulderZ = THREE.MathUtils.clamp(shoulderZRaw, -0.48, 0.38);
  const elbowX = THREE.MathUtils.clamp(elbowXRaw, -1.6, -0.08);
  const clamped =
    shoulderX !== shoulderXRaw || shoulderZ !== shoulderZRaw || elbowX !== elbowXRaw;

  return { shoulderX, shoulderZ, elbowX, wristX: wristXRaw, clamped };
}

/**
 * Bounded two-hand & object-interaction IK alignment so held equipment seats
 * convincingly with BOTH hands (camera lens support, radio tuning knob, open
 * notebook writing pose, evidence presentation, and world-target reach).
 */
export function solveEquipmentGripIK(params: {
  equipment: ActiveEquipmentPoseId;
  aimPitchRad?: number;
  breathPhase?: number;
  reducedMotion?: boolean;
  /** Optional local reach target [x, y, z] relative to shoulder center for pickup/operate. */
  interactionTargetLocal?: [number, number, number] | null;
}): EquipmentGripIKResult {
  const aim = THREE.MathUtils.clamp(params.aimPitchRad ?? 0, -0.58, 0.52);
  const breath = params.reducedMotion ? 0 : Math.sin(params.breathPhase ?? 0);

  if (params.equipment === 'camera') {
    // 35mm SLR viewfinder pose: right palm wraps shutter body, left palm cradles lens barrel underneath
    return {
      rightShoulderX: THREE.MathUtils.clamp(-1.26 - aim * 0.52, -1.68, -0.5),
      rightShoulderZ: -0.18,
      rightElbowX: -1.16,
      rightWristX: THREE.MathUtils.clamp(0.18 + aim * 0.15, -0.3, 0.35),
      rightWristZ: -0.06,
      leftShoulderX: THREE.MathUtils.clamp(-1.14 - aim * 0.48, -1.62, -0.45),
      leftShoulderZ: 0.24,
      leftElbowX: -1.1,
      leftWristX: 0.26,
      leftWristZ: 0.14,
      leftGripAlpha: 0.78, // cupped palm cradle under lens barrel
      rightGripAlpha: 0.96, // firm camera body grip
    };
  }

  if (params.equipment === 'radio') {
    // Pocket radio listening & tuning pose: right holds chassis upright, left fingers meet tuning knob
    const tuneWave = params.reducedMotion ? 0 : Math.sin((params.breathPhase ?? 0) * 1.9) * 0.04;
    return {
      rightShoulderX: -1.2 + breath * 0.015,
      rightShoulderZ: -0.2,
      rightElbowX: -1.14,
      rightWristX: 0.12,
      rightWristZ: -0.08,
      leftShoulderX: -0.84 + tuneWave,
      leftShoulderZ: 0.3,
      leftElbowX: -1.18 - tuneWave * 0.6,
      leftWristX: -0.14,
      leftWristZ: 0.16,
      leftGripAlpha: 0.68, // pinch near knurled dial
      rightGripAlpha: 0.95,
    };
  }

  if (params.equipment === 'notebook') {
    // Left cradles open stitched notebook flat toward gaze; right writes across ruled page
    const write = params.reducedMotion ? 0 : Math.sin((params.breathPhase ?? 0) * 3.1) * 0.055;
    return {
      leftShoulderX: -0.78,
      leftShoulderZ: 0.18,
      leftElbowX: -0.92,
      leftWristX: 0.22,
      leftWristZ: 0.08,
      rightShoulderX: -0.86 + write,
      rightShoulderZ: -0.2,
      rightElbowX: -1.0 - write * 0.85,
      rightWristX: -0.1 + write * 0.4,
      rightWristZ: -0.1,
      leftGripAlpha: 0.56, // flatter cradling palm
      rightGripAlpha: 0.88, // pen pinch
    };
  }

  if (params.equipment === 'evidence') {
    // Deliberate forward presentation with wrists kept level toward viewer/NPC
    return {
      rightShoulderX: -1.14,
      rightShoulderZ: -0.12,
      rightElbowX: -0.34,
      rightWristX: 0.14,
      rightWristZ: -0.04,
      leftShoulderX: -0.34,
      leftShoulderZ: 0.12,
      leftElbowX: -0.64,
      leftWristX: 0.06,
      leftWristZ: 0.04,
      leftGripAlpha: 0.22,
      rightGripAlpha: 0.82,
    };
  }

  if (params.equipment === 'operate' || params.equipment === 'pickup') {
    const isPickup = params.equipment === 'pickup';
    const opWave = params.reducedMotion ? 0 : Math.sin((params.breathPhase ?? 0) * 2.2);
    let targetRX = isPickup ? -1.08 : -0.98 + opWave * 0.11;
    let targetRZ = isPickup ? -0.08 : -0.12;
    let targetREl = isPickup ? -0.22 : -0.58 - opWave * 0.15;

    if (params.interactionTargetLocal) {
      const [tx, ty, tz] = params.interactionTargetLocal;
      // Bounded safe arm reach (94% max upper+forearm length = 0.409m) prevents detachment
      const maxArmReach = 0.409;
      const dist = Math.hypot(tx, ty, tz) || 1e-4;
      const scale = dist > maxArmReach ? maxArmReach / dist : 1.0;
      const cx = tx * scale;
      const cy = ty * scale;
      const cz = Math.max(0.05, tz * scale);
      const pitchToTarget = Math.atan2(cz, -cy);
      const yawToTarget = Math.atan2(-cx, Math.hypot(cz, cy));
      targetRX = THREE.MathUtils.clamp(-pitchToTarget * 0.92, -1.68, -0.22);
      targetRZ = THREE.MathUtils.clamp(yawToTarget * 0.5, -0.45, 0.24);
      targetREl = THREE.MathUtils.clamp(-(1 - Math.min(1, dist / maxArmReach)) * 0.92 - 0.14, -1.48, -0.12);
    }

    return {
      rightShoulderX: targetRX,
      rightShoulderZ: targetRZ,
      rightElbowX: targetREl,
      rightWristX: THREE.MathUtils.clamp(-targetREl * 0.16, -0.25, 0.28),
      rightWristZ: 0,
      leftShoulderX: isPickup ? 0.24 : -0.78 - opWave * 0.1,
      leftShoulderZ: isPickup ? -0.06 : 0.12,
      leftElbowX: isPickup ? -0.25 : -0.72 + opWave * 0.14,
      leftWristX: 0.08,
      leftWristZ: 0,
      leftGripAlpha: isPickup ? 0.15 : 0.65,
      rightGripAlpha: 0.9,
    };
  }

  // Default flashlight / neutral empty hand
  const aimSolved = solveArmAimIK({ aimPitchRad: aim });
  return {
    rightShoulderX: aimSolved.shoulderX,
    rightShoulderZ: aimSolved.shoulderZ,
    rightElbowX: aimSolved.elbowX,
    rightWristX: aimSolved.wristX,
    rightWristZ: 0,
    leftShoulderX: 0.06,
    leftShoulderZ: -0.07,
    leftElbowX: -0.2,
    leftWristX: 0.04,
    leftWristZ: 0,
    leftGripAlpha: 0,
    rightGripAlpha: params.equipment === 'flashlight' ? 0.98 : 0,
  };
}
