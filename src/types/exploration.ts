import type { LocationArchetype, TimelineEraKey } from './game';

export type SurfaceMaterial = 'gravel' | 'asphalt' | 'wood' | 'concrete' | 'earth' | 'tile';

export type CharacterPose =
  | 'idle'
  | 'walk'
  | 'brisk'
  | 'turn'
  | 'flashlight'
  | 'radio'
  | 'camera'
  | 'notebook'
  | 'inspect'
  | 'crouch'
  | 'pickup'
  | 'present_evidence'
  | 'reflective_pause'
  | 'operate'
  | 'nervous';

export type HeldEquipmentId =
  | 'none'
  | 'flashlight'
  | 'radio'
  | 'camera'
  | 'notebook'
  | 'cassette'
  | 'compass';

export type NpcEmoteState = 'idle' | 'watch_check' | 'tense' | 'guarded' | 'shaken';

export interface WalkableCorridor {
  minX: number; // world % 0..100
  maxX: number;
  minDepth: number; // 0 (back edge of corridor) .. 1 (front edge of corridor)
  maxDepth: number;
  surface: SurfaceMaterial;
}

export interface CollisionObstacle {
  id: string;
  label: string;
  minX: number;
  maxX: number;
  minDepth: number;
  maxDepth: number;
}

export interface NavigationNode {
  id: string;
  x: number;
  depth: number;
  neighbors: string[];
}

export interface SceneExitDef {
  id: string;
  targetRoomId: string;
  label: string;
  hint: string;
  x: number;
  depth: number;
  triggerXMin: number;
  triggerXMax: number;
  triggerDepthMin?: number;
  triggerDepthMax?: number;
  side: 'left' | 'right' | 'interior';
  kind: 'path' | 'door' | 'stairs' | 'archway';
  spawnOnReturn: {
    x: number;
    depth: number;
    facing: 'left' | 'right';
  };
}

export interface LightingZoneDef {
  id: string;
  x: number;
  y: number;
  radiusPx: number;
  colorRgba: string;
  intensity: number;
  flicker?: boolean;
  radioReactive?: boolean;
  floorReflection?: boolean;
}

export interface AudioEmitterDef {
  id: string;
  kind:
    | 'wire_hum'
    | 'streetlight'
    | 'water_lap'
    | 'rain_canopy'
    | 'machinery'
    | 'arcade_hum'
    | 'tube_buzz'
    | 'echo_drone';
  x: number;
  depth: number;
  range: number;
  baseGain: number;
  label?: string;
}

export interface ParallaxPropDef {
  id: string;
  kind:
    | 'pine_trunk'
    | 'utility_pole'
    | 'guardrail'
    | 'bicycle'
    | 'field_radio'
    | 'signpost'
    | 'desk'
    | 'cabinet'
    | 'pipe_column'
    | 'arch_pillar';
  x: number;
  depth: number;
  layer: 'bg' | 'mid' | 'walk' | 'fg';
  scale?: number;
  occlusion?: boolean;
  hotspotId?: string;
}

export interface ExplorationSceneDef {
  episodeId: string;
  roomId: string;
  title: string;
  subtitle: string;
  archetype: LocationArchetype;
  era: TimelineEraKey;
  worldWidthPct: number;
  groundHorizonPct: number; // baseline screen Y% for depth=0
  depthSpanPct: number; // extra downward screen Y% from depth=0 to depth=1
  minScale: number; // character scale at depth=0
  maxScale: number; // character scale at depth=1
  interiorAudio: boolean;
  defaultSpawn: {
    x: number;
    depth: number;
    facing: 'left' | 'right';
  };
  corridors: WalkableCorridor[];
  obstacles: CollisionObstacle[];
  navNodes: NavigationNode[];
  exits: SceneExitDef[];
  lightingZones: LightingZoneDef[];
  audioEmitters: AudioEmitterDef[];
  props: ParallaxPropDef[];
  npcAnchor?: {
    x: number;
    depth: number;
  };
  puzzleAnchor: {
    x: number;
    depth: number;
  };
  openingCaption: string;
}

export interface CharacterKinematicsState {
  x: number;
  depth: number;
  vx: number;
  vDepth: number;
  facing: 'left' | 'right';
  pose: CharacterPose;
  stridePhase: number;
  breathPhase: number;
  turnTimer: number;
  inspectTimer: number;
  inspectMode?: 'inspect' | 'crouch' | 'pickup';
  isMoving: boolean;
  surface: SurfaceMaterial;
  screenScale: number;
  screenYPct: number;
  /** Physical displacement-derived speed in meters/sec (v1.48.1). */
  actualSpeedMps?: number;
  /** Actual horizontal+depth displacement in meters from the last step. */
  lastDisplacementM?: number;
  /** Consecutive ticks where attempted waypoint movement yielded negligible displacement. */
  blockedTicks?: number;
}

export interface CharacterInputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  brisk: boolean;
  targetX: number | null;
  targetDepth: number | null;
  waypoints: { x: number; depth: number }[];
  /** Optional continuous analog vector [-1..1] normalized after radial dead zone. */
  moveX?: number;
  moveY?: number;
  moveMagnitude?: number;
  /** Optional radial dead zone override (0.04..0.45). */
  deadZone?: number;
}

export interface CameraDirectorState {
  x: number; // tracked world X (0..100)
  depth: number;
  zoom: number;
  lookAheadX: number;
  panPct: number;
  offsetVw: number;
  focusActive: boolean;
  distortion: number;
}

export type NpcIdleActivity =
  | 'stand'
  | 'watch_check'
  | 'inspect_board'
  | 'desk_work'
  | 'counter_lean'
  | 'fidget'
  | 'echo_float';

export interface ExplorationSavedPosition {
  x: number;
  depth: number;
  roomId: string;
  facing: 'left' | 'right';
}

export interface ExplorationSavedState {
  playerPositionByEpisode: Record<string, ExplorationSavedPosition>;
  openingSeenByEpisode: Record<string, boolean>;
  propStatesByEpisode?: Record<string, Record<string, boolean>>;
  fieldJournalByEpisode?: Record<string, string>;
}
