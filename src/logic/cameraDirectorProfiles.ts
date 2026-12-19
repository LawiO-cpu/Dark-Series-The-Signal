/**
 * Pure Node-safe Adaptive Camera Director framing profiles (v1.47.1 & v1.47.2).
 * Adjusts FOV, distance, height, look-at offset, and fog density according to
 * actual viewport geometry and gameplay state — never relying solely on aspect ratio.
 */

export type CameraProfileId =
  | 'desktop_widescreen'
  | 'desktop_ultrawide'
  | 'tablet_landscape'
  | 'tablet_portrait'
  | 'mobile_landscape'
  | 'mobile_portrait'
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
  dialogueOpen?: boolean;
  inspectingEvidence?: boolean;
  photoModeActive?: boolean;
  isTouchDevice?: boolean;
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

  let fov = input.baseFov;
  let zDist = input.baseZDist;
  let camY = input.baseCamY;
  let lookY = input.baseLookY;
  let fogScale = 1.0;
  let panFollowScale = 1.0;
  let profileId: CameraProfileId = baseProfile;

  // Baseline framing adjustments per viewport shape
  switch (baseProfile) {
    case 'desktop_ultrawide':
      fov = Math.max(28, input.baseFov - 2.5);
      zDist = input.baseZDist * 0.96;
      camY = input.baseCamY - 0.08;
      panFollowScale = 0.85;
      fogScale = 0.96;
      break;
    case 'tablet_landscape':
      fov = input.baseFov + 2.5;
      zDist = input.baseZDist * 1.06;
      camY = input.baseCamY + 0.06;
      panFollowScale = 1.05;
      fogScale = 0.92;
      break;
    case 'tablet_portrait':
      fov = input.baseFov + 10;
      zDist = input.baseZDist * 1.24;
      camY = input.baseCamY + 0.25;
      lookY = input.baseLookY - 0.04;
      panFollowScale = 1.18;
      fogScale = 0.86;
      break;
    case 'mobile_landscape':
      // Short phones (e.g. 844x390, 932x430): keep horizon readable without excessive crop
      fov = input.baseFov + 5;
      zDist = input.baseZDist * 1.04;
      camY = input.baseCamY - 0.06;
      lookY = input.baseLookY + 0.08;
      panFollowScale = 1.08;
      fogScale = 0.88;
      break;
    case 'mobile_portrait':
      // Narrow phones (320x568..430x932): widen vertical cone & pull back so clues + investigator stay visible
      fov = Math.min(56, input.baseFov + 16);
      zDist = input.baseZDist * 1.38;
      camY = input.baseCamY + 0.34;
      lookY = input.baseLookY - 0.1;
      panFollowScale = 1.26;
      fogScale = 0.82;
      break;
    case 'desktop_widescreen':
    default:
      break;
  }

  // Gameplay-mode overrides (layered atop viewport shape)
  if (input.photoModeActive) {
    profileId = 'photo_mode';
    fogScale *= 0.92;
  } else if (input.inspectingEvidence) {
    profileId = 'evidence_inspection';
    zDist = Math.max(6.2, zDist * 0.78);
    lookY += 0.1;
    fogScale *= 0.86;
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
  }

  return {
    profileId,
    fov: Math.round(Math.max(26, Math.min(58, fov)) * 10) / 10,
    zDist: Math.round(Math.max(5.5, Math.min(17.5, zDist)) * 100) / 100,
    camY: Math.round(camY * 100) / 100,
    lookY: Math.round(lookY * 100) / 100,
    fogScale: Math.round(fogScale * 100) / 100,
    panFollowScale: Math.round(panFollowScale * 100) / 100,
  };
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
