import * as THREE from 'three';
import type { GraphicsPreset, PsychologicalEventKind, YearKey } from '../../../types/game';
import type { ScenePropStates } from '../../../components/visuals/SceneAtmosphere';
import type { PainterlyBackdropSet } from '../../atmosphere/painterlyBackdrops';
import { createPainterlyBackdrops, getEraAtmospherePalette } from '../../atmosphere/painterlyBackdrops';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import { buildAtmosphereSystem3D } from '../atmosphere/atmosphereSystem3D';
import type { TemporalMorphState } from './temporalMorph3D';
import { buildDeskGroup3D, buildInstrumentUnit3D, buildInteriorShell3D, SceneBuilderTracker } from './roomProps3D';
import { buildRiverRoadScene3D } from './riverRoadScene3D';
import { worldPctTo3D } from './worldCoords3D';
import { buildWaveAScene3D } from './waveAScenes3D';
import { buildWaveBScene3D } from './waveBScenes3D';
import { buildWaveCScene3D } from './waveCScenes3D';

export interface UnifiedSceneUpdateParams {
  timeSec: number;
  dt: number;
  episodeId: string;
  roomId: string;
  hasRadio: boolean;
  hasToken: boolean;
  cruiserVisible: boolean;
  vossShaken: boolean;
  flashlightOn: boolean;
  aimWorldX: number;
  aimWorldY: number;
  radioNear866: boolean;
  carrierResonanceActive: boolean;
  anomalyIntensity: number;
  reducedMotion: boolean;
  flashSensitivity: boolean;
  thunderPulse: number;
  puzzleSolved: boolean;
  inspectedIds: string[];
  propStates?: ScenePropStates;
  temporalMorph?: TemporalMorphState;
  cycleCount?: number;
  activeAnomalyKind?: PsychologicalEventKind | null;
}

export interface UnifiedScene3DHandle {
  root: THREE.Group;
  backdrops: PainterlyBackdropSet;
  anchorNodes: Record<string, THREE.Object3D>;
  secondaryNpcAnchor?: { x: number; depth: number; speakerId: string } | null;
  cameraHint?: { fov: number; camY: number; zDist: number; lookY: number };
  updateEnvironment: (params: UnifiedSceneUpdateParams) => void;
  dispose: () => void;
}

/**
 * Helper to create a standardized Three.js hotspot anchor marker node positioned
 * from canonical 2D hotspot coordinates.
 */
export function registerSceneAnchor(
  root: THREE.Group,
  anchorNodes: Record<string, THREE.Object3D>,
  id: string,
  xPct: number,
  yPct: number,
  roomId: string,
  yLift?: number
): THREE.Vector3 {
  const depth = yPct >= 62 ? 0.62 : 0.45;
  const pos = worldPctTo3D(xPct, depth, roomId);
  const height = yLift ?? Math.max(0.22, (74 - yPct) * 0.045);
  const anchor = new THREE.Object3D();
  anchor.position.set(pos.x, pos.y + height, pos.z);
  root.add(anchor);
  anchorNodes[id] = anchor;
  return anchor.position;
}

export function registerPuzzleAnchor(
  root: THREE.Group,
  anchorNodes: Record<string, THREE.Object3D>,
  xPct: number,
  depth: number,
  roomId: string,
  yLift = 1.05
): THREE.Vector3 {
  const pos = worldPctTo3D(xPct, depth, roomId);
  const anchor = new THREE.Object3D();
  anchor.position.set(pos.x, pos.y + yLift, pos.z);
  root.add(anchor);
  anchorNodes['puzzle_terminal'] = anchor;
  return anchor.position;
}

export interface BuildEpisodeSceneOptions {
  episodeId: string;
  roomId: string;
  year: YearKey;
  mats: NoirMaterialLibrary;
  maxAnisotropy: number;
  graphicsPreset: GraphicsPreset;
  castShadows: boolean;
  inspectedIds: string[];
  puzzleAnchor: { x: number; depth: number };
  exits: { id: string; side: 'left' | 'right' | 'interior' }[];
}

export type EpisodeWaveBuilder = (opts: BuildEpisodeSceneOptions) => UnifiedScene3DHandle | null;

const registeredWaveBuilders: EpisodeWaveBuilder[] = [];

export function registerEpisodeWaveBuilder(builder: EpisodeWaveBuilder): void {
  if (!registeredWaveBuilders.includes(builder)) {
    registeredWaveBuilders.push(builder);
  }
}

/**
 * Fallback/base interior 3D scene builder so any episode before wave specialization
 * still renders a cohesive Low-Poly Temporal Noir diorama cleanly.
 */
function buildFallbackInterior3D(opts: BuildEpisodeSceneOptions): UnifiedScene3DHandle {
  const { episodeId, roomId, year, mats, maxAnisotropy, graphicsPreset, castShadows, puzzleAnchor, exits } = opts;
  const pal = getEraAtmospherePalette(year);
  const backdrops = createPainterlyBackdrops(year, maxAnisotropy);
  const tr = new SceneBuilderTracker();
  const root = new THREE.Group();
  const anchorNodes: Record<string, THREE.Object3D> = {};

  const shell = buildInteriorShell3D(tr, mats, {
    floorMat: mats.weatheredConcrete,
    wallMat: mats.weatheredConcrete,
    ribMat: mats.oldTimber,
    castShadows,
    exitLeft: exits.some((e) => e.side === 'left'),
    exitRight: exits.some((e) => e.side === 'right'),
  });
  root.add(shell);

  const desk = buildDeskGroup3D(tr, mats, castShadows, { hasLamp: true, lampColor: pal.sodiumHex });
  const deskPos = worldPctTo3D(puzzleAnchor.x, puzzleAnchor.depth, roomId);
  desk.position.set(deskPos.x, 0, deskPos.z - 0.35);
  root.add(desk);

  const unit = buildInstrumentUnit3D(tr, mats, 'oscilloscope', year, castShadows);
  unit.position.set(deskPos.x, 0.83, deskPos.z - 0.35);
  root.add(unit);
  registerPuzzleAnchor(root, anchorNodes, puzzleAnchor.x, puzzleAnchor.depth, roomId, 1.35);

  const keyLight = new THREE.PointLight(pal.sodiumHex, 16, 17, 1.55);
  keyLight.position.set(deskPos.x, 2.8, 0.6);
  root.add(keyLight);

  const deskPoolMat = tr.mat(
    new THREE.MeshBasicMaterial({
      color: pal.sodiumHex,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  const deskPoolGeo = tr.geo(new THREE.CircleGeometry(2.6, 20));
  deskPoolGeo.rotateX(-Math.PI / 2);
  const deskPool = new THREE.Mesh(deskPoolGeo, deskPoolMat);
  deskPool.position.set(deskPos.x, 0.02, 0.45);
  root.add(deskPool);

  const atmo = buildAtmosphereSystem3D(
    {
      seed: episodeId.charCodeAt(1) * 100 + roomId.length,
      year,
      graphicsPreset,
      isExterior: false,
      hasRain: false,
      hasDust: true,
      hasDrips: false,
      hasSparks: false,
      hasMist: true,
      baseAnomalyLevel: 0,
      anomalyCenter: new THREE.Vector3(0, 1.9, -1.2),
    },
    mats,
    backdrops
  );
  root.add(atmo.group);

  return {
    root,
    backdrops,
    anchorNodes,
    updateEnvironment: (u) => {
      atmo.update(u);
    },
    dispose: () => {
      atmo.dispose();
      backdrops.dispose();
      tr.dispose();
    },
  };
}

/**
 * Unified 3D scene factory across all 15 episodes & 23 canonical rooms.
 */
export function buildEpisodeScene3D(opts: BuildEpisodeSceneOptions): UnifiedScene3DHandle {
  if (opts.episodeId === 's1e1') {
    const s1 = buildRiverRoadScene3D({
      roomId: opts.roomId,
      year: opts.year,
      mats: opts.mats,
      maxAnisotropy: opts.maxAnisotropy,
      graphicsPreset: opts.graphicsPreset,
      castShadows: opts.castShadows,
      inspectedBike: opts.inspectedIds.includes('hs_s1e1_bike'),
    });
    return {
      root: s1.root,
      backdrops: s1.backdrops,
      anchorNodes: s1.anchorNodes,
      updateEnvironment: (u) =>
        s1.updateEnvironment({
          timeSec: u.timeSec,
          dt: u.dt,
          roomId: u.roomId,
          hasRadio: u.hasRadio,
          hasToken: u.hasToken,
          cruiserVisible: u.cruiserVisible,
          vossShaken: u.vossShaken,
          flashlightOn: u.flashlightOn,
          aimWorldX: u.aimWorldX,
          aimWorldY: u.aimWorldY,
          radioNear866: u.radioNear866,
          carrierResonanceActive: u.carrierResonanceActive,
          anomalyIntensity: u.anomalyIntensity,
          reducedMotion: u.reducedMotion,
          flashSensitivity: u.flashSensitivity,
          thunderPulse: u.thunderPulse,
          puzzleSolved: u.puzzleSolved,
          inspectedIds: u.inspectedIds,
          temporalMorph: u.temporalMorph,
          cycleCount: u.cycleCount,
          activeAnomalyKind: u.activeAnomalyKind,
        }),
      dispose: s1.dispose,
    };
  }

  const waveA = buildWaveAScene3D(opts);
  if (waveA) return waveA;

  const waveB = buildWaveBScene3D(opts);
  if (waveB) return waveB;

  const waveC = buildWaveCScene3D(opts);
  if (waveC) return waveC;

  for (const builder of registeredWaveBuilders) {
    const built = builder(opts);
    if (built) return built;
  }

  return buildFallbackInterior3D(opts);
}
