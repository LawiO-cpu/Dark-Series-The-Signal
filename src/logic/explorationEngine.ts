import type {
  CameraDirectorState,
  CharacterInputState,
  CharacterKinematicsState,
  CharacterPose,
  ExplorationSceneDef,
  SurfaceMaterial,
} from '../types/exploration';
import { clampToWalkableCorridors, computeDepthMetrics } from './navigationEngine';
import {
  ACCEL_MPS2,
  BRISK_SPEED_MPS,
  DECEL_MPS2,
  REVERSE_ACCEL_MPS2,
  WALK_SPEED_MPS,
  WORLD_X_SCALE,
  WORLD_Z_DEPTH,
  worldDisplacementMeters,
} from '../assets/3d/environments/worldCoords3D';

export interface SpatialAudioChannel {
  id: string;
  kind: ExplorationSceneDef['audioEmitters'][number]['kind'];
  gain: number;
  pan: number; // -1 left .. +1 right
}

export function createInitialKinematics(
  scene: ExplorationSceneDef,
  override?: { x: number; depth: number; facing: 'left' | 'right' }
): CharacterKinematicsState {
  const rawX = override?.x ?? scene.defaultSpawn.x;
  const rawD = override?.depth ?? scene.defaultSpawn.depth;
  const clamped = clampToWalkableCorridors(scene, rawX, rawD);
  const metrics = computeDepthMetrics(scene, clamped.depth);
  return {
    x: clamped.x,
    depth: clamped.depth,
    vx: 0,
    vDepth: 0,
    facing: override?.facing ?? scene.defaultSpawn.facing,
    pose: 'idle',
    stridePhase: 0,
    breathPhase: 0,
    turnTimer: 0,
    inspectTimer: 0,
    inspectMode: 'inspect',
    isMoving: false,
    surface: clamped.surface,
    screenScale: metrics.scale,
    screenYPct: metrics.screenYPct,
    actualSpeedMps: 0,
    lastDisplacementM: 0,
    blockedTicks: 0,
  };
}

export function createInitialCameraDirector(
  scene: ExplorationSceneDef,
  playerX: number,
  playerDepth: number,
  wideEstablishing = true
): CameraDirectorState {
  const scrollT = Math.max(0, Math.min(1, (playerX - 14) / 72));
  const maxPanPct = ((scene.worldWidthPct - 100) / scene.worldWidthPct) * 100;
  const panPct = -scrollT * maxPanPct;
  return {
    x: playerX,
    depth: playerDepth,
    zoom: wideEstablishing ? 0.985 : 1,
    lookAheadX: 0,
    panPct,
    offsetVw: (panPct / 100) * scene.worldWidthPct,
    focusActive: false,
    distortion: 0,
  };
}

function approachVelocity(
  currentMps: number,
  targetMps: number,
  dt: number
): number {
  if (Math.abs(targetMps) < 0.001) {
    const decel = DECEL_MPS2 * dt;
    return Math.abs(currentMps) <= decel ? 0 : currentMps - Math.sign(currentMps) * decel;
  }
  const reversing = currentMps !== 0 && Math.sign(currentMps) !== Math.sign(targetMps);
  const rate = reversing ? REVERSE_ACCEL_MPS2 : ACCEL_MPS2;
  const step = rate * dt;
  return currentMps < targetMps
    ? Math.min(targetMps, currentMps + step)
    : Math.max(targetMps, currentMps - step);
}

export function stepCharacterKinematics(
  prev: CharacterKinematicsState,
  input: CharacterInputState,
  scene: ExplorationSceneDef,
  dtRaw: number,
  context: {
    flashlightOn: boolean;
    radioOpen: boolean;
    isInspecting: boolean;
    inspectMode?: 'inspect' | 'crouch' | 'pickup';
  }
): {
  state: CharacterKinematicsState;
  reachedWaypoint: boolean;
  stepPulse: boolean;
  blockedPath: boolean;
  actualSpeedMps: number;
  displacementMeters: number;
} {
  const dt = Math.max(0.001, Math.min(0.05, dtRaw));
  const deadZone = Math.max(0.04, Math.min(0.45, input.deadZone ?? 0.14));
  const maxSpeedMps = input.brisk ? BRISK_SPEED_MPS : WALK_SPEED_MPS;

  let dirX = 0;
  let dirZ = 0;
  let reachedWaypoint = false;
  let usingWaypoint = false;

  // Prefer continuous analog vector when supplied (normalized inside controller),
  // otherwise fall back cleanly to boolean keyboard/D-pad directions.
  const hasAnalog =
    typeof input.moveX === 'number' &&
    typeof input.moveY === 'number' &&
    Math.hypot(input.moveX, input.moveY) > deadZone;

  if (hasAnalog) {
    const rawX = input.moveX ?? 0;
    const rawY = input.moveY ?? 0;
    const mag = Math.hypot(rawX, rawY);
    const clampedMag = Math.min(1, mag);
    dirX = (rawX / mag) * clampedMag;
    dirZ = (rawY / mag) * clampedMag;
  } else {
    if (input.left) dirX -= 1;
    if (input.right) dirX += 1;
    if (input.up) dirZ -= 1;
    if (input.down) dirZ += 1;
    const dMag = Math.hypot(dirX, dirZ);
    // Strict diagonal normalization so diagonal movement matches cardinal speed in meters/sec
    if (dMag > 1) {
      dirX /= dMag;
      dirZ /= dMag;
    }
  }

  // Click-to-walk / waypoint navigation when no manual directional input is active
  if (dirX === 0 && dirZ === 0 && input.targetX !== null) {
    const tDepth = input.targetDepth ?? prev.depth;
    const dxMeters = (input.targetX - prev.x) * WORLD_X_SCALE;
    const dzMeters = (tDepth - prev.depth) * WORLD_Z_DEPTH;
    const distMeters = Math.hypot(dxMeters, dzMeters);
    // Physical arrival threshold (~0.32m) avoids orbiting or overshooting
    if (distMeters <= 0.32) {
      reachedWaypoint = true;
    } else {
      usingWaypoint = true;
      dirX = dxMeters / distMeters;
      dirZ = dzMeters / distMeters;
      // Gentle arrival deceleration inside 0.7m so stopping at clues feels grounded
      if (distMeters < 0.7) {
        const taper = Math.max(0.35, distMeters / 0.7);
        dirX *= taper;
        dirZ *= taper;
      }
    }
  }

  // Convert stored %/s and depth/s velocities to physical m/s for unified acceleration/reversal
  const prevVxMps = prev.vx * WORLD_X_SCALE;
  const prevVzMps = prev.vDepth * WORLD_Z_DEPTH;

  const targetVxMps = dirX * maxSpeedMps;
  const targetVzMps = dirZ * maxSpeedMps;

  let vxMps = approachVelocity(prevVxMps, targetVxMps, dt);
  let vzMps = approachVelocity(prevVzMps, targetVzMps, dt);

  // Clean zero-snap under tiny threshold to prevent residual sliding creep
  if (Math.abs(targetVxMps) < 0.001 && Math.abs(vxMps) < 0.04) vxMps = 0;
  if (Math.abs(targetVzMps) < 0.001 && Math.abs(vzMps) < 0.04) vzMps = 0;

  const vx = vxMps / WORLD_X_SCALE;
  const vDepth = vzMps / WORLD_Z_DEPTH;

  const rawNextX = prev.x + vx * dt;
  const rawNextDepth = prev.depth + vDepth * dt;
  const nextPos = clampToWalkableCorridors(scene, rawNextX, rawNextDepth, prev.x, prev.depth);

  // Measure REAL physical displacement after collision clamping
  const actualDxPct = nextPos.x - prev.x;
  const actualDd = nextPos.depth - prev.depth;
  const displacementMeters = worldDisplacementMeters(actualDxPct, actualDd);
  const actualSpeedMps = displacementMeters / dt;

  // Kill residual velocity along blocked axes so we never accumulate wall-push energy
  const blockedX = Math.abs(rawNextX - nextPos.x) > 0.01 && Math.abs(actualDxPct) < 0.002;
  const blockedZ = Math.abs(rawNextDepth - nextPos.depth) > 0.002 && Math.abs(actualDd) < 0.0005;
  const finalVx = blockedX ? 0 : vx;
  const finalVDepth = blockedZ ? 0 : vDepth;

  // Track stalled waypoint navigation so unreachable/blocked clicks cleanly cancel
  const attemptingMove = usingWaypoint && Math.hypot(targetVxMps, targetVzMps) > 0.4;
  const stalledNow = attemptingMove && displacementMeters < 0.004;
  const blockedTicks = stalledNow ? (prev.blockedTicks ?? 0) + 1 : 0;
  const blockedPath = blockedTicks >= 24; // ~0.4s stalled against obstacle

  // Animation movement state derived strictly from ACTUAL character displacement (never attempted velocity)
  const isMoving = actualSpeedMps > 0.18;

  let facing = prev.facing;
  let turnTimer = Math.max(0, prev.turnTimer - dt);
  // Responsive facing flip from either active horizontal intent or real horizontal displacement
  if (dirX < -0.18 && facing !== 'left') {
    facing = 'left';
    turnTimer = 0.13;
  } else if (dirX > 0.18 && facing !== 'right') {
    facing = 'right';
    turnTimer = 0.13;
  } else if (actualDxPct < -0.02 && facing !== 'left' && Math.abs(dirX) <= 0.18) {
    facing = 'left';
    turnTimer = 0.13;
  } else if (actualDxPct > 0.02 && facing !== 'right' && Math.abs(dirX) <= 0.18) {
    facing = 'right';
    turnTimer = 0.13;
  }

  const inspectTimer = context.isInspecting
    ? 0.65
    : Math.max(0, prev.inspectTimer - dt);
  const inspectMode = context.isInspecting
    ? context.inspectMode ?? 'inspect'
    : inspectTimer > 0.05
    ? prev.inspectMode ?? 'inspect'
    : 'inspect';

  let pose: CharacterPose = 'idle';
  if (turnTimer > 0.01) pose = 'turn';
  else if (isMoving) pose = actualSpeedMps > WALK_SPEED_MPS + 0.55 || input.brisk ? 'brisk' : 'walk';
  else if (inspectTimer > 0.05) pose = inspectMode;
  else if (context.radioOpen) pose = 'radio';
  else if (context.flashlightOn) pose = 'flashlight';

  // Drive stride cycle & footstep pulses strictly from ACTUAL meters traveled!
  // ~0.72m per footstep yields grounded natural pacing across walk & brisk speeds.
  const prevStepHalf = Math.floor(prev.stridePhase / Math.PI);
  const stridePerMeter = Math.PI / (pose === 'brisk' ? 0.84 : 0.72);
  const stridePhase = isMoving ? prev.stridePhase + displacementMeters * stridePerMeter : prev.stridePhase;
  const nextStepHalf = Math.floor(stridePhase / Math.PI);
  const stepPulse = isMoving && nextStepHalf > prevStepHalf;

  const breathPhase = (prev.breathPhase + dt * 2.1) % (Math.PI * 2);
  const metrics = computeDepthMetrics(scene, nextPos.depth);

  return {
    state: {
      x: nextPos.x,
      depth: nextPos.depth,
      vx: finalVx,
      vDepth: finalVDepth,
      facing,
      pose,
      stridePhase,
      breathPhase,
      turnTimer,
      inspectTimer,
      inspectMode,
      isMoving,
      surface: nextPos.surface,
      screenScale: metrics.scale,
      screenYPct: metrics.screenYPct,
      actualSpeedMps,
      lastDisplacementM: displacementMeters,
      blockedTicks: blockedPath ? 0 : blockedTicks,
    },
    reachedWaypoint,
    stepPulse,
    blockedPath,
    actualSpeedMps,
    displacementMeters,
  };
}

export function stepCameraDirector(
  prev: CameraDirectorState,
  playerX: number,
  playerDepth: number,
  facing: 'left' | 'right',
  scene: ExplorationSceneDef,
  dtRaw: number,
  options: {
    reducedMotion: boolean;
    cinematicCamera: boolean;
    discoveryFocus: boolean;
    dialogueFocus: boolean;
    anomalyIntensity: number;
    cameraStability?: boolean;
    establishingFocus?: boolean;
    targetFocusX?: number | null;
    deadZonePct?: number;
  }
): CameraDirectorState {
  const dt = Math.max(0.001, Math.min(0.05, dtRaw));
  const stable = Boolean(options.cameraStability);

  if (options.reducedMotion || !options.cinematicCamera) {
    const fixedT = options.reducedMotion ? 0.5 : Math.max(0, Math.min(1, (playerX - 14) / 72));
    const maxPanPct = ((scene.worldWidthPct - 100) / scene.worldWidthPct) * 100;
    const panPct = -fixedT * maxPanPct;
    return {
      x: playerX,
      depth: playerDepth,
      zoom: 1,
      lookAheadX: 0,
      panPct,
      offsetVw: (panPct / 100) * scene.worldWidthPct,
      focusActive: options.discoveryFocus || options.dialogueFocus,
      distortion: 0,
    };
  }

  const deadZone = Math.max(0, options.deadZonePct ?? (stable ? 5.2 : 2.8));
  const targetLookAhead =
    stable || options.dialogueFocus || options.establishingFocus
      ? 0
      : facing === 'right'
      ? 4.2
      : -4.2;
  const lookSmooth = 1 - Math.exp(-(stable ? 2.4 : 3.2) * dt);
  const lookAheadX = prev.lookAheadX + (targetLookAhead - prev.lookAheadX) * lookSmooth;

  // Compute desired framing X from player + optional two-shot / discovery focus target
  let desiredX = playerX + lookAheadX;
  if (typeof options.targetFocusX === 'number' && Number.isFinite(options.targetFocusX)) {
    if (options.dialogueFocus) {
      desiredX = playerX * 0.45 + options.targetFocusX * 0.55;
    } else if (options.discoveryFocus) {
      const lead = Math.max(-8, Math.min(8, (options.targetFocusX - playerX) * 0.42));
      desiredX = playerX + lead;
    }
  }

  // Apply horizontal dead zone so micro-adjustments don't drag the camera
  const dx = desiredX - prev.x;
  const deadZonedTargetX =
    options.dialogueFocus || options.discoveryFocus || Math.abs(dx) > deadZone
      ? Math.abs(dx) > deadZone
        ? desiredX - Math.sign(dx) * deadZone * 0.65
        : desiredX
      : prev.x;

  const smooth = 1 - Math.exp(-(stable ? 3.8 : 5.4) * dt);
  const camX = prev.x + (deadZonedTargetX - prev.x) * smooth;
  const camDepth = prev.depth + (playerDepth - prev.depth) * smooth;

  const targetZoom = options.establishingFocus
    ? 0.94
    : options.discoveryFocus
    ? 1.07
    : options.dialogueFocus
    ? 1.04
    : 1;
  const zoom = stable ? 1 : prev.zoom + (targetZoom - prev.zoom) * (1 - Math.exp(-2.6 * dt));

  const scrollT = Math.max(0, Math.min(1, (camX - 14) / 72));
  const maxPanPct = ((scene.worldWidthPct - 100) / scene.worldWidthPct) * 100;
  const panPct = -scrollT * maxPanPct;
  const offsetVw = (panPct / 100) * scene.worldWidthPct;

  return {
    x: camX,
    depth: camDepth,
    zoom,
    lookAheadX,
    panPct,
    offsetVw,
    focusActive: options.discoveryFocus || options.dialogueFocus || Boolean(options.establishingFocus),
    distortion: stable ? 0 : Math.max(0, Math.min(1, options.anomalyIntensity)),
  };
}

export function computeSurfaceFromPosition(
  scene: ExplorationSceneDef,
  x: number,
  depth: number
): SurfaceMaterial {
  return clampToWalkableCorridors(scene, x, depth).surface;
}

export function computeSpatialAudioMix(
  scene: ExplorationSceneDef,
  playerX: number,
  playerDepth: number
): SpatialAudioChannel[] {
  return scene.audioEmitters.map((em) => {
    const dx = em.x - playerX;
    const dd = (em.depth - playerDepth) * 20;
    const dist = Math.hypot(dx, dd);
    const attenuation = Math.max(0, 1 - dist / Math.max(8, em.range));
    const gain = Math.min(1, em.baseGain * attenuation * attenuation);
    const pan = Math.max(-0.9, Math.min(0.9, dx / 36));
    return { id: em.id, kind: em.kind, gain, pan };
  });
}
