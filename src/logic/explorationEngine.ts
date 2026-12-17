import type {
  CameraDirectorState,
  CharacterInputState,
  CharacterKinematicsState,
  CharacterPose,
  ExplorationSceneDef,
  SurfaceMaterial,
} from '../types/exploration';
import { clampToWalkableCorridors, computeDepthMetrics } from './navigationEngine';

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
): { state: CharacterKinematicsState; reachedWaypoint: boolean; stepPulse: boolean } {
  const dt = Math.max(0.001, Math.min(0.05, dtRaw));
  const maxSpeedX = scene.worldWidthPct >= 140 ? (input.brisk ? 34 : 21) : input.brisk ? 36 : 24;
  const maxSpeedDepth = input.brisk ? 0.95 : 0.65;
  const accel = 135;
  const friction = 115;

  let dirX = 0;
  let dirD = 0;
  let reachedWaypoint = false;

  if (input.left) dirX -= 1;
  if (input.right) dirX += 1;
  if (input.up) dirD -= 1;
  if (input.down) dirD += 1;

  // Click-to-walk / waypoint navigation when no directional keys are held
  if (dirX === 0 && dirD === 0 && input.targetX !== null) {
    const tDepth = input.targetDepth ?? prev.depth;
    const dx = input.targetX - prev.x;
    const dd = (tDepth - prev.depth) * 28;
    const dist = Math.hypot(dx, dd);
    if (dist <= 1.25) {
      reachedWaypoint = true;
    } else {
      dirX = dx / Math.max(0.01, dist);
      dirD = (dd / Math.max(0.01, dist)) * 1.15;
    }
  }

  let vx = prev.vx;
  if (Math.abs(dirX) > 0.02) {
    const targetVx = dirX * maxSpeedX;
    const step = accel * dt;
    vx = vx < targetVx ? Math.min(targetVx, vx + step) : Math.max(targetVx, vx - step);
  } else {
    const decel = friction * dt;
    vx = Math.abs(vx) <= decel ? 0 : vx - Math.sign(vx) * decel;
  }

  let vDepth = prev.vDepth;
  if (Math.abs(dirD) > 0.02) {
    const targetVd = dirD * maxSpeedDepth;
    const stepD = 4.8 * dt;
    vDepth = vDepth < targetVd ? Math.min(targetVd, vDepth + stepD) : Math.max(targetVd, vDepth - stepD);
  } else {
    const decelD = 4.4 * dt;
    vDepth = Math.abs(vDepth) <= decelD ? 0 : vDepth - Math.sign(vDepth) * decelD;
  }

  const nextPos = clampToWalkableCorridors(
    scene,
    prev.x + vx * dt,
    prev.depth + vDepth * dt,
    prev.x,
    prev.depth
  );

  const isMoving = Math.abs(vx) > 1.8 || Math.abs(vDepth) > 0.05;
  let facing = prev.facing;
  let turnTimer = Math.max(0, prev.turnTimer - dt);
  if (vx < -1.5 && facing !== 'left') {
    facing = 'left';
    turnTimer = 0.14;
  } else if (vx > 1.5 && facing !== 'right') {
    facing = 'right';
    turnTimer = 0.14;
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
  else if (isMoving) pose = input.brisk || Math.abs(vx) > 26 ? 'brisk' : 'walk';
  else if (inspectTimer > 0.05) pose = inspectMode;
  else if (context.radioOpen) pose = 'radio';
  else if (context.flashlightOn) pose = 'flashlight';

  const prevStepHalf = Math.floor(prev.stridePhase / Math.PI);
  const strideRate = pose === 'brisk' ? 14.5 : 9.8;
  const stridePhase = isMoving ? prev.stridePhase + dt * strideRate : prev.stridePhase;
  const nextStepHalf = Math.floor(stridePhase / Math.PI);
  const stepPulse = isMoving && nextStepHalf > prevStepHalf;

  const breathPhase = (prev.breathPhase + dt * 2.1) % (Math.PI * 2);
  const metrics = computeDepthMetrics(scene, nextPos.depth);

  return {
    state: {
      x: nextPos.x,
      depth: nextPos.depth,
      vx,
      vDepth,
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
    },
    reachedWaypoint,
    stepPulse,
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
  }
): CameraDirectorState {
  const dt = Math.max(0.001, Math.min(0.05, dtRaw));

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

  const targetLookAhead = options.dialogueFocus ? 0 : facing === 'right' ? 4.2 : -4.2;
  const smooth = 1 - Math.exp(-5.4 * dt);
  const lookAheadX = prev.lookAheadX + (targetLookAhead - prev.lookAheadX) * (1 - Math.exp(-3.2 * dt));
  const camX = prev.x + (playerX + lookAheadX - prev.x) * smooth;
  const camDepth = prev.depth + (playerDepth - prev.depth) * smooth;

  const targetZoom = options.discoveryFocus
    ? 1.07
    : options.dialogueFocus
    ? 1.04
    : 1;
  const zoom = prev.zoom + (targetZoom - prev.zoom) * (1 - Math.exp(-2.6 * dt));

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
    focusActive: options.discoveryFocus || options.dialogueFocus,
    distortion: Math.max(0, Math.min(1, options.anomalyIntensity)),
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
