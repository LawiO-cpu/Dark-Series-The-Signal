/**
 * Pure Node-safe Adaptive Camera Director framing profiles (v1.48.4 — Director's Camera).
 * Adjusts FOV, distance, height, look-at offset, dead zones, damping, and fog density
 * according to actual viewport geometry, playable space, nearby interaction points,
 * and accessibility/stability preferences — never relying solely on aspect ratio.
 */

export type CameraProfileId =
  | 'desktop_widescreen'
  | 'desktop_ultrawide'
  | 'tablet_landscape'
  | 'tablet_portrait'
  | 'mobile_landscape'
  | 'mobile_portrait'
  | 'establishing'
  | 'dialogue'
  | 'evidence_inspection'
  | 'photo_mode';

export interface CameraProfileInput {
  width: number;
  height: number;
  baseFov: number;
  baseCamY: number;
  baseZDist: number;
  baseLookY: number;
  establishingActive?: boolean;
  dialogueOpen?: boolean;
  inspectingEvidence?: boolean;
  photoModeActive?: boolean;
  isTouchDevice?: boolean;
  /** Respects user preference for calmer camera framing (wider dead zone, no sway). */
  cameraStability?: boolean;
  /** Reduces atmospheric fog density for sharper silhouettes & interactable contrast. */
  highVisibility?: boolean;
  reducedMotion?: boolean;
}

export interface AdaptiveCameraFrame {
  profileId: CameraProfileId;
  fov: number;
  zDist: number;
  camY: number;
  lookY: number;
  fogScale: number;
  /** Multiplier for horizontal pan follow bounds so characters stay framed cleanly. */
  panFollowScale: number;
  /** World-space horizontal dead zone (meters) before camera tracks small investigator shifts. */
  deadZoneX: number;
  /** World-percentage dead zone (for stepCameraDirector / 2.5D fallback). */
  deadZonePct: number;
  /** Multiplier for directional look-ahead lead space (0 when stable/reduced motion). */
  lookAheadScale: number;
  /** Exponential damping rate (higher = crisper follow, lower = calmer glide). */
  dampingLambda: number;
  /** Subtle ambient breathing sway multiplier (0 when reducedMotion or cameraStability). */
  swayScale: number;
}

export interface CameraCompositionInput {
  playerWorldX: number;
  npcWorldX?: number | null;
  dialogueOpen?: boolean;
  establishingActive?: boolean;
  discoveryTargetX?: number | null;
  nearbyPointsX?: number[];
  profileId: CameraProfileId;
  panFollowScale: number;
  baseTargetX: number;
  worldMinX?: number;
  worldMaxX?: number;
  cameraStability?: boolean;
  reducedMotion?: boolean;
}

export function resolveViewportCameraProfile(
  width: number,
  height: number,
  isTouchDevice = false
): CameraProfileId {
  const safeW = Math.max(200, width || 1280);
  const safeH = Math.max(200, height || 720);
  const aspect = safeW / safeH;
  const isPortrait = aspect < 0.92;
  const isShortLandscape = !isPortrait && safeH <= 500;

  if (isShortLandscape) return 'mobile_landscape';
  if (isPortrait) {
    return safeW >= 600 ? 'tablet_portrait' : 'mobile_portrait';
  }
  if (aspect >= 2.08) return 'desktop_ultrawide';
  if (isTouchDevice && safeW <= 1180) return 'tablet_landscape';
  return 'desktop_widescreen';
}

export function computeAdaptiveCameraFrame(input: CameraProfileInput): AdaptiveCameraFrame {
  const safeW = Math.max(200, input.width || 1280);
  const safeH = Math.max(200, input.height || 720);
  const baseProfile = resolveViewportCameraProfile(safeW, safeH, Boolean(input.isTouchDevice));
  const reduced = Boolean(input.reducedMotion);
  const stable = Boolean(input.cameraStability) || reduced;

  let fov = input.baseFov;
  let zDist = input.baseZDist;
  let camY = input.baseCamY;
  let lookY = input.baseLookY;
  let fogScale = 1.0;
  let panFollowScale = 1.0;
  let deadZoneX = 0.55;
  let deadZonePct = 2.8;
  let lookAheadScale = 1.0;
  let dampingLambda = 6.2;
  let swayScale = 1.0;
  let profileId: CameraProfileId = baseProfile;

  // Baseline framing adjustments per viewport shape
  switch (baseProfile) {
    case 'desktop_ultrawide':
      fov = Math.max(28, input.baseFov - 2.5);
      zDist = input.baseZDist * 0.96;
      camY = input.baseCamY - 0.08;
      panFollowScale = 0.85;
      fogScale = 0.96;
      deadZoneX = 0.72;
      deadZonePct = 3.4;
      lookAheadScale = 1.1;
      dampingLambda = 5.8;
      break;
    case 'tablet_landscape':
      fov = input.baseFov + 2.5;
      zDist = input.baseZDist * 1.06;
      camY = input.baseCamY + 0.06;
      panFollowScale = 1.05;
      fogScale = 0.92;
      deadZoneX = 0.5;
      deadZonePct = 2.5;
      lookAheadScale = 0.85;
      dampingLambda = 6.0;
      break;
    case 'tablet_portrait':
      fov = input.baseFov + 10;
      zDist = input.baseZDist * 1.24;
      camY = input.baseCamY + 0.25;
      lookY = input.baseLookY - 0.04;
      panFollowScale = 1.18;
      fogScale = 0.86;
      deadZoneX = 0.36;
      deadZonePct = 2.0;
      lookAheadScale = 0.55;
      dampingLambda = 6.6;
      break;
    case 'mobile_landscape':
      // Short phones (e.g. 844x390, 932x430): keep horizon readable without excessive crop
      fov = input.baseFov + 5;
      zDist = input.baseZDist * 1.04;
      camY = input.baseCamY - 0.06;
      lookY = input.baseLookY + 0.08;
      panFollowScale = 1.08;
      fogScale = 0.88;
      deadZoneX = 0.42;
      deadZonePct = 2.2;
      lookAheadScale = 0.7;
      dampingLambda = 6.8;
      break;
    case 'mobile_portrait':
      // Narrow phones (320x568..430x932): widen vertical cone & pull back so clues + investigator stay visible
      fov = Math.min(56, input.baseFov + 16);
      zDist = input.baseZDist * 1.38;
      camY = input.baseCamY + 0.34;
      lookY = input.baseLookY - 0.1;
      panFollowScale = 1.26;
      fogScale = 0.82;
      deadZoneX = 0.28;
      deadZonePct = 1.6;
      lookAheadScale = 0.35;
      dampingLambda = 7.2;
      break;
    case 'desktop_widescreen':
    default:
      break;
  }

  // Gameplay-mode overrides (layered atop viewport shape)
  if (input.photoModeActive) {
    profileId = 'photo_mode';
    fogScale *= 0.92;
    lookAheadScale = 0;
    swayScale = 0;
  } else if (input.inspectingEvidence) {
    profileId = 'evidence_inspection';
    zDist = Math.max(6.2, zDist * 0.78);
    lookY += 0.1;
    fogScale *= 0.86;
    lookAheadScale = 0;
    dampingLambda = 5.4;
  } else if (input.dialogueOpen) {
    profileId = 'dialogue';
    // Keep both speakers visible even in portrait without aggressive clipping
    zDist =
      baseProfile === 'mobile_portrait'
        ? Math.min(13.2, zDist * 0.92)
        : baseProfile === 'tablet_portrait'
        ? Math.min(11.6, zDist * 0.9)
        : Math.min(8.8, zDist - 1.45);
    camY -= baseProfile === 'mobile_portrait' ? 0.08 : 0.18;
    lookY += 0.12;
    lookAheadScale = 0;
    deadZoneX = 0.25;
    dampingLambda = 5.2;
  } else if (input.establishingActive && !stable) {
    profileId = 'establishing';
    zDist = Math.min(17.5, zDist * 1.14);
    camY += 0.32;
    lookY += 0.14;
    fogScale *= 0.9;
    lookAheadScale = 0;
    dampingLambda = 3.2;
    swayScale = 0.5;
  }

  // Accessibility & camera stability overrides
  if (stable) {
    deadZoneX = Math.max(deadZoneX, 0.95);
    deadZonePct = Math.max(deadZonePct, 5.0);
    lookAheadScale = 0;
    swayScale = 0;
    dampingLambda = reduced ? 18 : Math.min(dampingLambda, 4.4);
  }
  if (input.highVisibility) {
    fogScale = Math.min(fogScale, 0.62);
  }

  return {
    profileId,
    fov: Math.round(Math.max(26, Math.min(58, fov)) * 10) / 10,
    zDist: Math.round(Math.max(5.5, Math.min(17.5, zDist)) * 100) / 100,
    camY: Math.round(camY * 100) / 100,
    lookY: Math.round(lookY * 100) / 100,
    fogScale: Math.round(fogScale * 100) / 100,
    panFollowScale: Math.round(panFollowScale * 100) / 100,
    deadZoneX: Math.round(deadZoneX * 100) / 100,
    deadZonePct: Math.round(deadZonePct * 100) / 100,
    lookAheadScale: Math.round(lookAheadScale * 100) / 100,
    dampingLambda: Math.round(dampingLambda * 100) / 100,
    swayScale: Math.round(swayScale * 100) / 100,
  };
}

/**
 * Pure horizontal dead-zone filter: holds the current camera target steady while
 * micro-movements remain inside [-deadZone, +deadZone], eliminating jitter.
 */
export function applyCameraDeadZone(
  currentX: number,
  desiredX: number,
  deadZone: number
): number {
  const dz = Math.max(0, deadZone);
  const delta = desiredX - currentX;
  if (Math.abs(delta) <= dz) return currentX;
  return desiredX - Math.sign(delta) * dz;
}

/**
 * Reframe camera horizontally from player position, nearby interaction points,
 * dialogue two-shot geometry, discovery focus, and establishing room composition.
 * Always keeps the player safely inside the visible playable frame.
 */
export function computeCameraCompositionTarget(input: CameraCompositionInput): number {
  const minX = input.worldMinX ?? -11.5;
  const maxX = input.worldMaxX ?? 11.5;
  const clamp = (v: number) => Math.max(minX, Math.min(maxX, v));

  if (input.reducedMotion) {
    return clamp(input.baseTargetX);
  }

  let target = input.baseTargetX;

  // Establishing shot: lean softly toward room center & landmark cluster
  if (input.establishingActive && !input.cameraStability && !input.dialogueOpen) {
    const landmarkCenter =
      input.nearbyPointsX && input.nearbyPointsX.length > 0
        ? input.nearbyPointsX.reduce((acc, x) => acc + x, 0) / input.nearbyPointsX.length
        : 0;
    const roomAnchor = Math.max(minX * 0.55, Math.min(maxX * 0.55, landmarkCenter * 0.5));
    target = input.playerWorldX * 0.42 + roomAnchor * 0.58;
    return clamp(target);
  }

  // Dialogue two-shot: keep both investigator and speaker framed cleanly
  if (input.dialogueOpen && typeof input.npcWorldX === 'number' && Number.isFinite(input.npcWorldX)) {
    const mid = (input.playerWorldX + input.npcWorldX) * 0.5;
    const weight =
      input.profileId === 'mobile_portrait' || input.profileId === 'tablet_portrait'
        ? 0.84
        : 0.72;
    target = input.baseTargetX + (mid - input.baseTargetX) * weight;
    return clamp(target);
  }

  // Discovery framing: subtly lead toward the inspected object without leaving player out of frame
  if (typeof input.discoveryTargetX === 'number' && Number.isFinite(input.discoveryTargetX)) {
    const delta = input.discoveryTargetX - input.playerWorldX;
    const maxLead = input.cameraStability ? 0.9 : 2.1;
    const lead = Math.max(-maxLead, Math.min(maxLead, delta * 0.48));
    target = input.baseTargetX + lead;
    return clamp(target);
  }

  // Subtle ambient POI bias toward nearby interaction points within comfortable sightline
  if (!input.cameraStability && input.nearbyPointsX && input.nearbyPointsX.length > 0) {
    let weightedSum = 0;
    let totalW = 0;
    const maxRange = 6.5;
    for (let i = 0; i < input.nearbyPointsX.length; i++) {
      const px = input.nearbyPointsX[i];
      if (!Number.isFinite(px)) continue;
      const dist = Math.abs(px - input.playerWorldX);
      if (dist < 0.35 || dist > maxRange) continue;
      const w = 1 - dist / maxRange;
      weightedSum += (px - input.playerWorldX) * w;
      totalW += w;
    }
    if (totalW > 0.001) {
      const maxBias =
        input.profileId === 'mobile_portrait'
          ? 0.65
          : input.profileId === 'tablet_portrait'
          ? 0.9
          : 1.35;
      const bias = Math.max(-maxBias, Math.min(maxBias, (weightedSum / totalW) * 0.28));
      target = input.baseTargetX + bias * Math.min(1, input.panFollowScale);
    }
  }

  return clamp(target);
}

/**
 * Pure projection visibility check (used by Temporal3DViewport.projectToViewportPct).
 * Explicitly hides behind-camera or off-screen markers instead of clamping them to edges.
 */
export interface ProjectedAnchorResult {
  xPct: number;
  yPct: number;
  visible: boolean;
  offscreenEdge: 'left' | 'right' | 'top' | 'bottom' | null;
}

export function classifyProjectedNdc(ndcX: number, ndcY: number, ndcZ: number): ProjectedAnchorResult {
  const behind = ndcZ > 1 || ndcZ < -1;
  const rawX = (ndcX * 0.5 + 0.5) * 100;
  const rawY = (-ndcY * 0.5 + 0.5) * 100;

  let offscreenEdge: ProjectedAnchorResult['offscreenEdge'] = null;
  if (rawX < 2) offscreenEdge = 'left';
  else if (rawX > 98) offscreenEdge = 'right';
  else if (rawY < 3) offscreenEdge = 'top';
  else if (rawY > 97) offscreenEdge = 'bottom';

  const visible = !behind && offscreenEdge === null && Number.isFinite(rawX) && Number.isFinite(rawY);
  return {
    xPct: Math.round(rawX * 10) / 10,
    yPct: Math.round(rawY * 10) / 10,
    visible,
    offscreenEdge: behind ? 'bottom' : offscreenEdge,
  };
}
