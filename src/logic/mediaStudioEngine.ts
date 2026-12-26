import type { CharacterArchetypeId } from '../assets/3d/characters/characterRig';
import { CHARACTER_ART_BIBLE } from '../assets/3d/characters/characterArtBible';
import type { CharacterExpressionId } from '../assets/3d/animations/facialExpressions';
import type { RigPropSocketId } from '../assets/3d/characters/characterRig';
import type { EpisodeDef, GameState, YearKey } from '../types/game';
import { EPISODES } from '../data/episodes';
import { resolveExplorationScene } from '../data/explorationScenes';
import type { ShareColorGradeId } from './shareStudioEngine';

// ============================================================================
// 1. Export Formats (Independent of gameplay canvas resolution)
// ============================================================================

export type StudioExportFormatId =
  | 'landscape_16x9'
  | 'portrait_4x5'
  | 'square_1x1'
  | 'vertical_9x16'
  | 'desktop_wallpaper_2k'
  | 'desktop_wallpaper_4k'
  | 'mobile_wallpaper'
  | 'transparent_character_1600'
  | 'transparent_character_square';

export interface StudioExportFormatSpec {
  id: StudioExportFormatId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  ratioLabel: string;
  supportsAlpha: boolean;
  category: 'social' | 'wallpaper' | 'cutout';
  usageHint: string;
  safePad: number;
}

export const STUDIO_EXPORT_FORMATS: StudioExportFormatSpec[] = [
  {
    id: 'landscape_16x9',
    label: '16:9 Landscape (1920×1080)',
    shortLabel: '16:9 HD',
    width: 1920,
    height: 1080,
    ratioLabel: '16:9',
    supportsAlpha: false,
    category: 'social',
    usageHint: 'YouTube · X · Press Kits',
    safePad: 72,
  },
  {
    id: 'portrait_4x5',
    label: '4:5 Portrait (1080×1350)',
    shortLabel: '4:5',
    width: 1080,
    height: 1350,
    ratioLabel: '4:5',
    supportsAlpha: false,
    category: 'social',
    usageHint: 'Instagram Feed · Posters',
    safePad: 56,
  },
  {
    id: 'square_1x1',
    label: '1:1 Square (1080×1080)',
    shortLabel: '1:1',
    width: 1080,
    height: 1080,
    ratioLabel: '1:1',
    supportsAlpha: false,
    category: 'social',
    usageHint: 'Instagram · Bluesky · Avatars',
    safePad: 52,
  },
  {
    id: 'vertical_9x16',
    label: '9:16 Vertical (1080×1920)',
    shortLabel: '9:16',
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
    supportsAlpha: false,
    category: 'social',
    usageHint: 'Reels · TikTok · Shorts',
    safePad: 68,
  },
  {
    id: 'desktop_wallpaper_2k',
    label: 'Desktop Wallpaper QHD (2560×1440)',
    shortLabel: '2K Wall',
    width: 2560,
    height: 1440,
    ratioLabel: '16:9',
    supportsAlpha: false,
    category: 'wallpaper',
    usageHint: 'Desktop Wallpaper (QHD)',
    safePad: 96,
  },
  {
    id: 'desktop_wallpaper_4k',
    label: 'Desktop Wallpaper 4K (3840×2160)',
    shortLabel: '4K Wall',
    width: 3840,
    height: 2160,
    ratioLabel: '16:9',
    supportsAlpha: false,
    category: 'wallpaper',
    usageHint: 'Desktop Wallpaper (4K UHD)',
    safePad: 140,
  },
  {
    id: 'mobile_wallpaper',
    label: 'Mobile Wallpaper (1170×2532)',
    shortLabel: 'Mobile',
    width: 1170,
    height: 2532,
    ratioLabel: '9:19.5',
    supportsAlpha: false,
    category: 'wallpaper',
    usageHint: 'iOS & Android Lock Screen',
    safePad: 76,
  },
  {
    id: 'transparent_character_1600',
    label: 'Transparent Character PNG (1600×2000)',
    shortLabel: 'Alpha 4:5',
    width: 1600,
    height: 2000,
    ratioLabel: '4:5',
    supportsAlpha: true,
    category: 'cutout',
    usageHint: 'Key Art Composites · Thumbnails',
    safePad: 40,
  },
  {
    id: 'transparent_character_square',
    label: 'Transparent Character PNG (2048×2048)',
    shortLabel: 'Alpha 1:1',
    width: 2048,
    height: 2048,
    ratioLabel: '1:1',
    supportsAlpha: true,
    category: 'cutout',
    usageHint: 'Store Assets · Press Cutouts',
    safePad: 40,
  },
];

export function resolveStudioExportFormat(id: StudioExportFormatId): StudioExportFormatSpec {
  return STUDIO_EXPORT_FORMATS.find((f) => f.id === id) ?? STUDIO_EXPORT_FORMATS[0];
}

// ============================================================================
// 2. Character Studio Catalog, Presets & Spoiler Safety
// ============================================================================

export type CharacterCameraPresetId =
  | 'full_body'
  | 'three_quarter'
  | 'portrait'
  | 'close_up'
  | 'low_angle'
  | 'rear_detail'
  | 'turnaround_front'
  | 'turnaround_side'
  | 'turnaround_rear';

export interface CharacterCameraPresetSpec {
  id: CharacterCameraPresetId;
  label: string;
  /** Offset relative to character origin (meters). */
  cameraPos: [number, number, number];
  target: [number, number, number];
  fov: number;
  /** Normalized azimuth in radians around +Y (0 = straight front +Z). */
  azimuthRad: number;
  /** Elevation angle in radians above horizon (negative = low angle). */
  elevationRad: number;
  /** Vertical region focus ('full' | 'head_shoulders' | 'face'). */
  framingZone: 'full' | 'head_shoulders' | 'face';
  /** Breathing margin multiplier (> 1 prevents cropped heads, feet, or equipment). */
  margin: number;
}

export const CHARACTER_CAMERA_PRESETS: CharacterCameraPresetSpec[] = [
  {
    id: 'full_body',
    label: 'Full Body',
    cameraPos: [0.22, 0.98, 3.6],
    target: [0, 0.88, 0],
    fov: 32,
    azimuthRad: 0.06,
    elevationRad: 0.03,
    framingZone: 'full',
    margin: 1.3,
  },
  {
    id: 'three_quarter',
    label: '3/4 Hero',
    cameraPos: [1.55, 1.15, 2.85],
    target: [0, 0.92, 0],
    fov: 34,
    azimuthRad: 0.56,
    elevationRad: 0.07,
    framingZone: 'full',
    margin: 1.26,
  },
  {
    id: 'portrait',
    label: 'Portrait',
    cameraPos: [0.24, 1.48, 1.22],
    target: [0, 1.38, 0],
    fov: 30,
    azimuthRad: 0.2,
    elevationRad: 0.04,
    framingZone: 'head_shoulders',
    margin: 1.22,
  },
  {
    id: 'close_up',
    label: 'Facial Close-Up',
    cameraPos: [0.14, 1.47, 0.78],
    target: [0, 1.44, 0.02],
    fov: 28,
    azimuthRad: 0.16,
    elevationRad: 0.03,
    framingZone: 'face',
    margin: 1.25,
  },
  {
    id: 'low_angle',
    label: 'Low Angle',
    cameraPos: [-0.95, 0.58, 2.75],
    target: [0, 0.98, 0],
    fov: 38,
    azimuthRad: -0.34,
    elevationRad: -0.14,
    framingZone: 'full',
    margin: 1.3,
  },
  {
    id: 'rear_detail',
    label: 'Rear Silhouette',
    cameraPos: [-0.95, 1.18, -3.0],
    target: [0, 0.92, 0],
    fov: 34,
    azimuthRad: Math.PI + 0.3,
    elevationRad: 0.06,
    framingZone: 'full',
    margin: 1.26,
  },
  {
    id: 'turnaround_front',
    label: 'Front (0°)',
    cameraPos: [0, 0.92, 3.6],
    target: [0, 0.9, 0],
    fov: 30,
    azimuthRad: 0,
    elevationRad: 0.01,
    framingZone: 'full',
    margin: 1.3,
  },
  {
    id: 'turnaround_side',
    label: 'Side (90°)',
    cameraPos: [3.6, 0.92, 0],
    target: [0, 0.9, 0],
    fov: 30,
    azimuthRad: Math.PI * 0.5,
    elevationRad: 0.01,
    framingZone: 'full',
    margin: 1.3,
  },
  {
    id: 'turnaround_rear',
    label: 'Rear (180°)',
    cameraPos: [0, 0.92, -3.6],
    target: [0, 0.9, 0],
    fov: 30,
    azimuthRad: Math.PI,
    elevationRad: 0.01,
    framingZone: 'full',
    margin: 1.3,
  },
];

export interface FramingBounds {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

/**
 * Pure Box3 auto-framing solver guaranteeing heads, footwear, and extended equipment
 * never clip outside the camera frustum at any aspect ratio or character height.
 */
export function computeAutoFramedCamera(
  bounds: FramingBounds,
  presetId: CharacterCameraPresetId,
  aspect: number
): { position: [number, number, number]; target: [number, number, number]; fov: number } {
  const preset =
    CHARACTER_CAMERA_PRESETS.find((p) => p.id === presetId) ?? CHARACTER_CAMERA_PRESETS[0];
  const safeAspect = Math.max(0.35, Math.min(3.5, Number.isFinite(aspect) ? aspect : 16 / 9));

  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cz = (bounds.minZ + bounds.maxZ) * 0.5;
  const fullH = Math.max(0.4, bounds.maxY - bounds.minY);
  const fullW = Math.max(0.35, Math.hypot(bounds.maxX - bounds.minX, bounds.maxZ - bounds.minZ));

  let targetY = bounds.minY + fullH * 0.5;
  let fitHeight = fullH;
  let fitWidth = fullW;

  if (preset.framingZone === 'head_shoulders') {
    targetY = bounds.maxY - fullH * 0.16;
    fitHeight = fullH * 0.36;
    fitWidth = fullW * 0.58;
  } else if (preset.framingZone === 'face') {
    targetY = bounds.maxY - fullH * 0.12;
    fitHeight = fullH * 0.21;
    fitWidth = fullW * 0.38;
  }

  const vFovRad = (preset.fov * Math.PI) / 180;
  const tanHalfV = Math.tan(vFovRad * 0.5);
  const tanHalfH = tanHalfV * safeAspect;

  const distV = (fitHeight * 0.5 * preset.margin) / tanHalfV;
  const distH = (fitWidth * 0.5 * preset.margin) / tanHalfH;
  const dist = Math.max(0.55, Math.max(distV, distH));

  const cosEl = Math.cos(preset.elevationRad);
  const sinEl = Math.sin(preset.elevationRad);
  const px = cx + Math.sin(preset.azimuthRad) * cosEl * dist;
  const py = Math.max(0.18, targetY + sinEl * dist);
  const pz = cz + Math.cos(preset.azimuthRad) * cosEl * dist;

  return {
    position: [px, py, pz],
    target: [cx, targetY, cz],
    fov: preset.fov,
  };
}

export type CharacterStudioPoseId =
  | 'idle'
  | 'walk'
  | 'investigate'
  | 'crouch'
  | 'flashlight_aim'
  | 'radio_listen'
  | 'camera_frame'
  | 'notebook_read'
  | 'evidence_hold'
  | 'operate_tool';

export const CHARACTER_POSE_PRESETS: Array<{ id: CharacterStudioPoseId; label: string }> = [
  { id: 'idle', label: 'Idle Breath' },
  { id: 'walk', label: 'Walk Cycle' },
  { id: 'investigate', label: 'Investigate' },
  { id: 'crouch', label: 'Crouch Inspect' },
  { id: 'flashlight_aim', label: 'Flashlight Aim' },
  { id: 'radio_listen', label: 'Radio Listen' },
  { id: 'camera_frame', label: 'SLR Frame' },
  { id: 'notebook_read', label: 'Field Notes' },
  { id: 'evidence_hold', label: 'Hold Evidence' },
  { id: 'operate_tool', label: 'Operate Tool' },
];

export type CharacterEquipmentOptionId = 'none' | RigPropSocketId;

export const CHARACTER_EQUIPMENT_OPTIONS: Array<{
  id: CharacterEquipmentOptionId;
  label: string;
}> = [
  { id: 'none', label: 'None' },
  { id: 'flashlight', label: 'Flashlight' },
  { id: 'radio', label: 'Pocket Radio' },
  { id: 'evidence', label: 'Evidence Folio' },
  { id: 'camera', label: 'SLR Camera' },
  { id: 'notebook', label: 'Field Notebook' },
  { id: 'cassette', label: 'Cassette Deck' },
  { id: 'compass', label: 'Compass' },
  { id: 'tool', label: 'Utility Tool' },
];

/**
 * Character-specific signature default poses & equipment for Media Studio and cast lineups.
 * Stops defaulting every character (archivist, horologist, county inspector) to holding a flashlight.
 */
export function getDefaultStudioPresentation(characterId: CharacterArchetypeId): {
  pose: CharacterStudioPoseId;
  equipment: CharacterEquipmentOptionId;
} {
  switch (characterId) {
    case 'maren':
      return { pose: 'notebook_read', equipment: 'notebook' };
    case 'emil':
      return { pose: 'operate_tool', equipment: 'tool' };
    case 'voss':
      return { pose: 'idle', equipment: 'none' };
    case 'investigator':
      return { pose: 'flashlight_aim', equipment: 'flashlight' };
    case 'hannah':
      return { pose: 'idle', equipment: 'cassette' };
    case 'daniel':
      return { pose: 'radio_listen', equipment: 'radio' };
    case 'lukas':
      return { pose: 'evidence_hold', equipment: 'evidence' };
    case 'jonas':
      return { pose: 'idle', equipment: 'compass' };
    case 'operator':
      return { pose: 'idle', equipment: 'none' };
    default:
      return { pose: 'idle', equipment: 'none' };
  }
}

export const CHARACTER_EXPRESSION_OPTIONS: Array<{ id: CharacterExpressionId; label: string }> = [
  { id: 'neutral', label: 'Neutral' },
  { id: 'suspicion', label: 'Suspicion' },
  { id: 'concern', label: 'Concern' },
  { id: 'fear', label: 'Fear' },
  { id: 'curiosity', label: 'Curiosity' },
  { id: 'recognition', label: 'Recognition' },
  { id: 'grief', label: 'Grief' },
  { id: 'determination', label: 'Determination' },
  { id: 'temporal_disorientation', label: 'Disoriented' },
  { id: 'fatigue', label: 'Fatigue' },
  { id: 'conversational', label: 'Conversational' },
];

export type StudioLightingPresetId =
  | 'sculpting_inspection'
  | 'handcrafted_noir'
  | 'neutral_studio'
  | 'cinematic_noir'
  | 'hero_lighting'
  | 'in_world'
  | 'noir_rim'
  | 'moonlight_exterior'
  | 'amber_archive'
  | 'neutral_turntable'
  | 'dramatic_split'
  | 'studio_softbox';

export interface StudioLightingPresetSpec {
  id: StudioLightingPresetId;
  label: string;
  keyColor: number;
  keyIntensity: number;
  keyPos: [number, number, number];
  fillColor: number;
  fillIntensity: number;
  fillPos: [number, number, number];
  rimColor: number;
  rimIntensity: number;
  rimPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  bgColor: number;
  fogDensity: number;
  envIntensity: number;
}

export const STUDIO_LIGHTING_PRESETS: StudioLightingPresetSpec[] = [
  {
    id: 'sculpting_inspection',
    label: 'Sculpting Inspection',
    keyColor: 0xfbfaf7,
    keyIntensity: 2.0,
    keyPos: [2.4, 3.0, 3.2],
    fillColor: 0xdce3ec,
    fillIntensity: 0.95,
    fillPos: [-2.8, 1.9, 2.4],
    rimColor: 0xd8dfe8,
    rimIntensity: 0.85,
    rimPos: [-0.8, 2.3, -3.0],
    hemiSky: 0xeaf0f6,
    hemiGround: 0x50555e,
    hemiIntensity: 0.78,
    bgColor: 0x3b414a,
    fogDensity: 0,
    envIntensity: 0.65,
  },
  {
    id: 'handcrafted_noir',
    label: 'Handcrafted Noir',
    keyColor: 0xf3d4a4,
    keyIntensity: 2.35,
    keyPos: [2.6, 2.9, 2.5],
    fillColor: 0x627f9b,
    fillIntensity: 0.62,
    fillPos: [-2.9, 1.5, 2.0],
    rimColor: 0x73b8c0,
    rimIntensity: 1.55,
    rimPos: [-1.7, 2.5, -2.6],
    hemiSky: 0x7592aa,
    hemiGround: 0x161c24,
    hemiIntensity: 0.46,
    bgColor: 0x121820,
    fogDensity: 0,
    envIntensity: 0.72,
  },
  {
    id: 'neutral_studio',
    label: 'Neutral Studio',
    keyColor: 0xfaf7f2,
    keyIntensity: 2.15,
    keyPos: [2.2, 3.3, 3.4],
    fillColor: 0xd6e0ec,
    fillIntensity: 1.15,
    fillPos: [-2.8, 1.8, 2.5],
    rimColor: 0xd0dce8,
    rimIntensity: 1.35,
    rimPos: [-0.4, 2.5, -3.0],
    hemiSky: 0xecf0f5,
    hemiGround: 0x414650,
    hemiIntensity: 0.92,
    bgColor: 0x262c35,
    fogDensity: 0,
    envIntensity: 1.15,
  },
  {
    id: 'cinematic_noir',
    label: 'Cinematic Noir',
    keyColor: 0xf4cc8f,
    keyIntensity: 2.45,
    keyPos: [2.5, 3.0, 2.6],
    fillColor: 0x5c7c9a,
    fillIntensity: 0.58,
    fillPos: [-2.8, 1.3, 1.9],
    rimColor: 0x64d2cd,
    rimIntensity: 2.25,
    rimPos: [-1.8, 2.4, -2.5],
    hemiSky: 0x6a90ad,
    hemiGround: 0x10161e,
    hemiIntensity: 0.48,
    bgColor: 0x060b12,
    fogDensity: 0.028,
    envIntensity: 0.88,
  },
  {
    id: 'hero_lighting',
    label: 'Hero Lighting',
    keyColor: 0xffecd2,
    keyIntensity: 2.55,
    keyPos: [1.9, 2.7, 3.0],
    fillColor: 0x8fb8db,
    fillIntensity: 0.88,
    fillPos: [-2.5, 1.7, 2.4],
    rimColor: 0x74dbd5,
    rimIntensity: 2.35,
    rimPos: [-1.6, 2.6, -2.4],
    hemiSky: 0xaac4da,
    hemiGround: 0x1a202a,
    hemiIntensity: 0.68,
    bgColor: 0x0c131d,
    fogDensity: 0.016,
    envIntensity: 1.08,
  },
  {
    id: 'in_world',
    label: 'In-World',
    keyColor: 0xb9d6f0,
    keyIntensity: 2.0,
    keyPos: [-2.4, 3.6, 2.5],
    fillColor: 0x3b586e,
    fillIntensity: 0.66,
    fillPos: [2.5, 1.2, 2.1],
    rimColor: 0xe6ad5c,
    rimIntensity: 1.65,
    rimPos: [2.2, 2.0, -2.3],
    hemiSky: 0x6183a1,
    hemiGround: 0x111920,
    hemiIntensity: 0.56,
    bgColor: 0x070e17,
    fogDensity: 0.036,
    envIntensity: 0.86,
  },
  {
    id: 'noir_rim',
    label: 'Temporal Noir',
    keyColor: 0xf4cc8f,
    keyIntensity: 2.35,
    keyPos: [2.4, 3.1, 2.8],
    fillColor: 0x6b8da8,
    fillIntensity: 0.72,
    fillPos: [-2.8, 1.4, 2.0],
    rimColor: 0x64d2cd,
    rimIntensity: 2.15,
    rimPos: [-1.8, 2.4, -2.6],
    hemiSky: 0x7ba0b8,
    hemiGround: 0x131921,
    hemiIntensity: 0.58,
    bgColor: 0x070c14,
    fogDensity: 0.032,
    envIntensity: 0.92,
  },
  {
    id: 'moonlight_exterior',
    label: 'River Moonlight',
    keyColor: 0xb7d4ee,
    keyIntensity: 2.05,
    keyPos: [-2.6, 3.8, 2.4],
    fillColor: 0x3b586e,
    fillIntensity: 0.65,
    fillPos: [2.4, 1.0, 2.2],
    rimColor: 0xe6ad5c,
    rimIntensity: 1.55,
    rimPos: [2.2, 1.9, -2.4],
    hemiSky: 0x5c7d9b,
    hemiGround: 0x0f171d,
    hemiIntensity: 0.56,
    bgColor: 0x060b12,
    fogDensity: 0.038,
    envIntensity: 0.85,
  },
  {
    id: 'amber_archive',
    label: 'Amber Archive',
    keyColor: 0xf5c078,
    keyIntensity: 2.45,
    keyPos: [2.0, 2.6, 2.6],
    fillColor: 0x7a6550,
    fillIntensity: 0.68,
    fillPos: [-2.6, 1.2, 1.8],
    rimColor: 0x99b8d4,
    rimIntensity: 1.4,
    rimPos: [-1.6, 2.2, -2.4],
    hemiSky: 0xb2987c,
    hemiGround: 0x1b150f,
    hemiIntensity: 0.52,
    bgColor: 0x0e0c09,
    fogDensity: 0.025,
    envIntensity: 0.9,
  },
  {
    id: 'neutral_turntable',
    label: 'Neutral Model',
    keyColor: 0xf8f6f2,
    keyIntensity: 2.2,
    keyPos: [2.4, 3.4, 3.2],
    fillColor: 0xd4dce6,
    fillIntensity: 1.1,
    fillPos: [-2.8, 1.8, 2.4],
    rimColor: 0xc2d1e0,
    rimIntensity: 1.25,
    rimPos: [0.2, 2.6, -3.0],
    hemiSky: 0xe6ebf0,
    hemiGround: 0x3b4048,
    hemiIntensity: 0.88,
    bgColor: 0x22272f,
    fogDensity: 0,
    envIntensity: 1.12,
  },
  {
    id: 'dramatic_split',
    label: 'Chiaroscuro Split',
    keyColor: 0xf7ce8c,
    keyIntensity: 2.85,
    keyPos: [3.4, 2.1, 0.8],
    fillColor: 0x2e455c,
    fillIntensity: 0.28,
    fillPos: [-3.2, 1.4, 1.2],
    rimColor: 0x60d1cc,
    rimIntensity: 2.4,
    rimPos: [-2.2, 2.4, -2.4],
    hemiSky: 0x3c5268,
    hemiGround: 0x090c10,
    hemiIntensity: 0.3,
    bgColor: 0x04070b,
    fogDensity: 0.02,
    envIntensity: 0.65,
  },
  {
    id: 'studio_softbox',
    label: 'Softbox Key Art',
    keyColor: 0xfff1dc,
    keyIntensity: 2.15,
    keyPos: [1.6, 2.8, 3.2],
    fillColor: 0xaed0e8,
    fillIntensity: 1.0,
    fillPos: [-2.2, 2.0, 2.8],
    rimColor: 0x7fd4cf,
    rimIntensity: 1.8,
    rimPos: [-1.4, 2.5, -2.2],
    hemiSky: 0xbfd0e0,
    hemiGround: 0x1d242d,
    hemiIntensity: 0.72,
    bgColor: 0x0c1118,
    fogDensity: 0.015,
    envIntensity: 1.05,
  },
];

export interface StudioCharacterEntry {
  id: CharacterArchetypeId;
  displayName: string;
  role: string;
  availableYears: YearKey[];
  spoilerGated: boolean;
  unlocked: boolean;
  lockReason?: string;
}

const CHARACTER_UNLOCK_RULES: Record<
  CharacterArchetypeId,
  {
    years: YearKey[];
    spoilerGated: boolean;
    requiredEpisodes: string[];
    lockHint?: string;
  }
> = {
  investigator: { years: [1920, 1953, 1986, 2019], spoilerGated: false, requiredEpisodes: [] },
  voss: { years: [1953, 1986], spoilerGated: false, requiredEpisodes: [] },
  maren: { years: [1953, 1986, 2019], spoilerGated: false, requiredEpisodes: [] },
  emil: { years: [1986], spoilerGated: false, requiredEpisodes: [] },
  hannah: { years: [1986, 2019], spoilerGated: false, requiredEpisodes: [] },
  daniel: { years: [1986], spoilerGated: false, requiredEpisodes: [] },
  lukas: {
    years: [1953, 1986],
    spoilerGated: true,
    requiredEpisodes: ['s1e3', 's2e1'],
    lockHint: 'Encountered in Season 2.',
  },
  jonas: {
    years: [1953, 1986],
    spoilerGated: true,
    requiredEpisodes: ['s2e2', 's3e1'],
    lockHint: 'Encountered deeper in the timeline.',
  },
  operator: {
    years: [1986, 2019],
    spoilerGated: true,
    requiredEpisodes: ['s2e5', 's3e4', 's3e5'],
    lockHint: 'Protected spoiler reveal (late campaign).',
  },
};

export function getAvailableStudioCharacters(
  state: GameState | null | undefined,
  creatorUnlockAll: boolean
): StudioCharacterEntry[] {
  const completed = state?.completedEpisodes ?? [];
  const currentIdx = state?.currentEpisodeIndex ?? 0;
  const highestIdx = Math.max(currentIdx, state?.highestEpisodeIndex ?? 0);
  const unlockedEpIdSet = new Set<string>(completed);
  EPISODES.forEach((ep, idx) => {
    if (idx <= highestIdx) unlockedEpIdSet.add(ep.id);
  });
  const ids = Object.keys(CHARACTER_ART_BIBLE) as CharacterArchetypeId[];

  return ids.map((id) => {
    const spec = CHARACTER_ART_BIBLE[id];
    const rule = CHARACTER_UNLOCK_RULES[id];
    const metProgress =
      !rule.spoilerGated ||
      rule.requiredEpisodes.some((ep) => unlockedEpIdSet.has(ep)) ||
      (state?.unlockedEndings?.length ?? 0) > 0;
    const unlocked = creatorUnlockAll || metProgress;

    return {
      id,
      displayName: spec.displayName,
      role: spec.archetypeRole,
      availableYears: rule.years,
      spoilerGated: rule.spoilerGated,
      unlocked,
      lockReason: unlocked ? undefined : rule.lockHint,
    };
  });
}

// ============================================================================
// 3. Environment Studio Catalog & Controlled Flythrough Camera Paths
// ============================================================================

export type EnvironmentCameraPresetId =
  | 'establishing'
  | 'architectural'
  | 'prop_detail'
  | 'character_in_scene';

export interface EnvironmentCameraPresetSpec {
  id: EnvironmentCameraPresetId;
  label: string;
  cameraPos: [number, number, number];
  target: [number, number, number];
  focalLengthMm: number;
}

export const ENVIRONMENT_CAMERA_PRESETS: EnvironmentCameraPresetSpec[] = [
  {
    id: 'establishing',
    label: 'Wide Establishing',
    cameraPos: [0.0, 2.35, 8.8],
    target: [0.0, 1.15, -0.5],
    focalLengthMm: 28,
  },
  {
    id: 'architectural',
    label: 'Architecture',
    cameraPos: [-3.4, 2.8, 6.2],
    target: [0.8, 1.45, -1.5],
    focalLengthMm: 35,
  },
  {
    id: 'prop_detail',
    label: 'Prop Detail',
    cameraPos: [1.65, 1.38, 3.1],
    target: [0.25, 0.85, -0.4],
    focalLengthMm: 50,
  },
  {
    id: 'character_in_scene',
    label: 'Hero in World',
    cameraPos: [-1.45, 1.48, 4.15],
    target: [-0.1, 1.12, 0.2],
    focalLengthMm: 45,
  },
];

export type EnvironmentFlythroughId =
  | 'none'
  | 'slow_dolly_in'
  | 'lateral_pan'
  | 'establishing_crane'
  | 'orbit_landmark';

export const ENVIRONMENT_FLYTHROUGH_PATHS: Array<{
  id: EnvironmentFlythroughId;
  label: string;
  durationSec: number;
}> = [
  { id: 'none', label: 'Manual Orbit', durationSec: 0 },
  { id: 'slow_dolly_in', label: 'Slow Dolly In', durationSec: 6 },
  { id: 'lateral_pan', label: 'Lateral Track', durationSec: 6 },
  { id: 'establishing_crane', label: 'Crane Reveal', durationSec: 7 },
  { id: 'orbit_landmark', label: 'Landmark Orbit', durationSec: 8 },
];

export function evaluateFlythroughPath(
  pathId: EnvironmentFlythroughId,
  t01: number
): { position: [number, number, number]; target: [number, number, number] } {
  const t = Math.max(0, Math.min(1, t01));
  const ease = t * t * (3 - 2 * t);

  if (pathId === 'slow_dolly_in') {
    return {
      position: [0.4 - ease * 0.4, 2.2 - ease * 0.55, 9.6 - ease * 4.4],
      target: [0, 1.15 + ease * 0.12, -0.6],
    };
  }
  if (pathId === 'lateral_pan') {
    const x = -4.2 + ease * 8.4;
    return {
      position: [x, 2.05, 6.8],
      target: [x * 0.28, 1.15, -0.8],
    };
  }
  if (pathId === 'establishing_crane') {
    return {
      position: [-1.8 + ease * 2.4, 4.4 - ease * 2.75, 10.2 - ease * 3.8],
      target: [0, 1.05, -0.75],
    };
  }
  if (pathId === 'orbit_landmark') {
    const angle = -0.68 + ease * 1.36;
    const radius = 7.4;
    return {
      position: [Math.sin(angle) * radius, 2.25 + Math.sin(t * Math.PI) * 0.45, Math.cos(angle) * radius],
      target: [0, 1.15, -0.5],
    };
  }
  return {
    position: [0, 2.35, 8.8],
    target: [0, 1.15, -0.5],
  };
}

/** Converts 35mm full-frame focal length (18..100mm) to vertical FOV degrees (16:9 sensor). */
export function focalLengthToFovDeg(focalLengthMm: number): number {
  const clamped = Math.max(18, Math.min(100, focalLengthMm));
  // 35mm full-frame vertical sensor height = 24mm
  const fovRad = 2 * Math.atan(24 / (2 * clamped));
  return Math.round((fovRad * 180) / Math.PI * 10) / 10;
}

export interface StudioEnvironmentEntry {
  episodeId: string;
  code: string;
  title: string;
  season: 1 | 2 | 3;
  year: YearKey;
  roomId: string;
  roomName: string;
  locationLabel: string;
  unlocked: boolean;
  lockReason?: string;
}

export function getAvailableStudioEnvironments(
  state: GameState | null | undefined,
  creatorUnlockAll: boolean
): StudioEnvironmentEntry[] {
  const completed = state?.completedEpisodes ?? [];
  const currentIdx = state?.currentEpisodeIndex ?? 0;
  const highestIdx = Math.max(currentIdx, state?.highestEpisodeIndex ?? 0);

  const list: StudioEnvironmentEntry[] = [];
  EPISODES.forEach((ep: EpisodeDef, idx: number) => {
    const unlocked =
      creatorUnlockAll ||
      idx === 0 ||
      idx <= highestIdx ||
      completed.includes(ep.id);

    const firstRoom = ep.rooms[0];
    const roomId = firstRoom?.id ?? `${ep.id}_main`;
    const scene = resolveExplorationScene(ep, roomId);
    const roomName = firstRoom?.name || ep.locationLabel;
    list.push({
      episodeId: ep.id,
      code: ep.code,
      title: ep.title,
      season: ep.season,
      year: ep.year,
      roomId: scene.roomId,
      roomName,
      locationLabel: ep.locationLabel,
      unlocked,
      lockReason: unlocked ? undefined : 'Reach this episode to unlock its location.',
    });
  });

  return list;
}

// ============================================================================
// 4. Independent Studio Rendering Settings
// ============================================================================

export type StudioBackgroundMode =
  | 'studio_dark'
  | 'studio_neutral'
  | 'transparent'
  | 'environment';

export type CharacterPresentationMode =
  | 'solo'
  | 'lineup'
  | 'cast_lineup'
  | 'maren_compare'
  | 'investigator_compare'
  | 'quality_compare';

export interface StudioRenderSettings {
  exposure: number;
  colorGrade: ShareColorGradeId;
  shadowQuality: 'off' | 'standard' | 'high' | 'ultra';
  antiAliasing: 'off' | 'fxaa' | 'msaa';
  depthOfField: boolean;
  dofAperture: number;
  dofFocus: number;
  atmosphereIntensity: number;
  showBackground: boolean;
  showCharacter: boolean;
  showInterface: boolean;
  backgroundMode: StudioBackgroundMode;
  outputFormatId: StudioExportFormatId;
  presentationMode: CharacterPresentationMode;
  showPedestal: boolean;
  wireframeOverlay: boolean;
  seamlessStudioBg: boolean;
  contactShadowStrength: number;
  keyLightScale: number;
  fillLightScale: number;
  rimLightScale: number;
  roughnessScale: number;
}

export const DEFAULT_STUDIO_RENDER_SETTINGS: StudioRenderSettings = {
  exposure: 1.12,
  colorGrade: 'noir_original',
  shadowQuality: 'high',
  antiAliasing: 'msaa',
  depthOfField: false,
  dofAperture: 0.35,
  dofFocus: 3.4,
  atmosphereIntensity: 0.65,
  showBackground: true,
  showCharacter: true,
  showInterface: true,
  backgroundMode: 'studio_dark',
  outputFormatId: 'landscape_16x9',
  presentationMode: 'solo',
  showPedestal: true,
  wireframeOverlay: false,
  seamlessStudioBg: true,
  contactShadowStrength: 0.78,
  keyLightScale: 1.0,
  fillLightScale: 1.0,
  rimLightScale: 1.0,
  roughnessScale: 1.0,
};

export function resolveShadowMapSize(quality: StudioRenderSettings['shadowQuality']): number {
  if (quality === 'ultra') return 4096;
  if (quality === 'high') return 2048;
  if (quality === 'standard') return 1024;
  return 0;
}

// ============================================================================
// 5. Promotional Showcase Templates (Genuine Assets + Honest Provenance)
// ============================================================================

export type ShowcaseTemplateId =
  | 'character_reveal'
  | 'environment_reveal'
  | 'before_after'
  | 'episode_announcement'
  | 'development_progress'
  | 'behind_the_scenes'
  | 'gameplay_feature'
  | 'wallpaper_release';

export interface ShowcaseTemplateSpec {
  id: ShowcaseTemplateId;
  label: string;
  eyebrow: string;
  defaultHeadline: string;
  defaultSubline: string;
  defaultFormatId: StudioExportFormatId;
  provenanceLabel: string;
  accentHex: string;
  secondaryHex: string;
  suggestedSource: 'character' | 'environment' | 'comparison';
}

export const SHOWCASE_TEMPLATES: ShowcaseTemplateSpec[] = [
  {
    id: 'character_reveal',
    label: 'Character Reveal',
    eyebrow: 'Character Showcase · In-Game 3D Model',
    defaultHeadline: 'Investigator (1986)',
    defaultSubline: 'Real-time mid-poly stylized realism character model captured in engine.',
    defaultFormatId: 'portrait_4x5',
    provenanceLabel: 'In-Engine 3D Capture',
    accentHex: '#e8aa4f',
    secondaryHex: '#6bc4be',
    suggestedSource: 'character',
  },
  {
    id: 'environment_reveal',
    label: 'Environment Reveal',
    eyebrow: 'Blackwood Location · Real-Time 3D',
    defaultHeadline: 'River Road, 1986',
    defaultSubline: 'Low-Poly Temporal Noir architecture, lighting, and atmosphere.',
    defaultFormatId: 'landscape_16x9',
    provenanceLabel: 'In-Engine 3D Capture',
    accentHex: '#6bc4be',
    secondaryHex: '#e8aa4f',
    suggestedSource: 'environment',
  },
  {
    id: 'before_after',
    label: 'Before & After',
    eyebrow: 'Development Evolution Comparison',
    defaultHeadline: 'Visual Pipeline Upgrade',
    defaultSubline: 'Comparing an earlier authorized build capture with the current engine render.',
    defaultFormatId: 'landscape_16x9',
    provenanceLabel: 'Authorized Build Comparison',
    accentHex: '#e8aa4f',
    secondaryHex: '#6bc4be',
    suggestedSource: 'comparison',
  },
  {
    id: 'episode_announcement',
    label: 'Episode Announcement',
    eyebrow: 'New Episode Spotlight · 86.6 FM',
    defaultHeadline: 'Season 01, Episode 01',
    defaultSubline: 'A stranded bicycle beneath the pine ridge. Something answers on the dial.',
    defaultFormatId: 'portrait_4x5',
    provenanceLabel: 'In-Engine Promotional Frame',
    accentHex: '#e8aa4f',
    secondaryHex: '#6bc4be',
    suggestedSource: 'environment',
  },
  {
    id: 'development_progress',
    label: 'Development Progress',
    eyebrow: 'Production Update · Work in Progress',
    defaultHeadline: 'Material & Lighting Pass',
    defaultSubline: 'Real-time progress from the active build. Subject to refinement.',
    defaultFormatId: 'square_1x1',
    provenanceLabel: 'Work-in-Progress Build Capture',
    accentHex: '#6bc4be',
    secondaryHex: '#e8aa4f',
    suggestedSource: 'character',
  },
  {
    id: 'behind_the_scenes',
    label: 'Behind the Scenes',
    eyebrow: 'Technical Art Notes',
    defaultHeadline: 'Anatomy & Rig Breakdown',
    defaultSubline: 'Smooth PBR skin, sculpted facial morph targets, and hand-socketed gear.',
    defaultFormatId: 'landscape_16x9',
    provenanceLabel: 'Real-Time Studio Render',
    accentHex: '#d9985a',
    secondaryHex: '#8db9e6',
    suggestedSource: 'character',
  },
  {
    id: 'gameplay_feature',
    label: 'Gameplay Feature',
    eyebrow: 'Feature Spotlight',
    defaultHeadline: 'Explore & Investigate',
    defaultSubline: 'Live 3D environments, diegetic radio tuning, and branching interviews.',
    defaultFormatId: 'vertical_9x16',
    provenanceLabel: 'Actual Gameplay Scene Render',
    accentHex: '#e8aa4f',
    secondaryHex: '#6bc4be',
    suggestedSource: 'environment',
  },
  {
    id: 'wallpaper_release',
    label: 'Wallpaper Release',
    eyebrow: 'Official Wallpaper',
    defaultHeadline: 'DARK SERIES: SIGNAL 1986',
    defaultSubline: 'Clean high-resolution key scene captured from the live 3D engine.',
    defaultFormatId: 'desktop_wallpaper_2k',
    provenanceLabel: 'In-Engine Key Scene',
    accentHex: '#e8aa4f',
    secondaryHex: '#6bc4be',
    suggestedSource: 'environment',
  },
];

export interface StudioBrandingOptions {
  showLogo: boolean;
  headline: string;
  subline: string;
  episodeBadge: string;
  creatorCredit: string;
  cleanExport: boolean;
  showProvenanceTag: boolean;
}

export const DEFAULT_STUDIO_BRANDING: StudioBrandingOptions = {
  showLogo: true,
  headline: 'DARK SERIES: SIGNAL 1986',
  subline: 'Blackwood County · 86.6 FM',
  episodeBadge: 'S1 E1 · 1986',
  creatorCredit: 'DARK SERIES: SIGNAL 1986',
  cleanExport: false,
  showProvenanceTag: true,
};

// ============================================================================
// 6. Browser Video Capture Capability Detection
// ============================================================================

export interface VideoCaptureCapabilities {
  supported: boolean;
  preferredMimeType: string;
  extension: 'webm' | 'mp4';
  availableMimeTypes: string[];
  limitationNote: string;
}

export function detectVideoCaptureSupport(): VideoCaptureCapabilities {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return {
      supported: false,
      preferredMimeType: '',
      extension: 'webm',
      availableMimeTypes: [],
      limitationNote: 'MediaRecorder is unavailable in this browser context. PNG exports remain available.',
    };
  }

  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];
  const available = candidates.filter((mime) => {
    try {
      return typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime);
    } catch {
      return false;
    }
  });

  if (available.length === 0) {
    return {
      supported: false,
      preferredMimeType: '',
      extension: 'webm',
      availableMimeTypes: [],
      limitationNote: 'No compatible browser video codec reported by MediaRecorder. Use PNG exports instead.',
    };
  }

  const preferred = available[0];
  const isMp4 = preferred.includes('mp4');
  return {
    supported: true,
    preferredMimeType: preferred,
    extension: isMp4 ? 'mp4' : 'webm',
    availableMimeTypes: available,
    limitationNote: isMp4
      ? 'Recording directly to MP4 (H.264) where supported. Audio is muted by default for turntables.'
      : 'Recording to WebM (VP9/VP8). Safari/iOS may require conversion to MP4 for certain social apps. Audio is muted by default.',
  };
}
