import type { EpisodeDef } from '../types/game';
import type { ExplorationSceneDef } from '../types/exploration';
import { resolveEpisodeArchetype } from './environmentConfig';

const NPC_ROOM_BY_EPISODE: Record<string, string> = {
  s1e1: 'bend',
  s1e2: 'window',
  s1e3: 'door',
  s1e4: 'meters',
  s1e5: 'bulkhead',
  s2e1: 'counter',
  s2e2: 'wall',
  s2e4: 'table',
};

export function getCanonicalNpcRoomId(episode: EpisodeDef): string {
  const mapped = NPC_ROOM_BY_EPISODE[episode.id];
  if (mapped && episode.rooms.some((r) => r.id === mapped)) {
    return mapped;
  }
  return episode.rooms[0]?.id ?? '';
}

const CUSTOM_SCENES: Record<string, ExplorationSceneDef> = {
  's1e1:bend': {
    episodeId: 's1e1',
    roomId: 'bend',
    title: 'River Road · Guardrail Bend',
    subtitle: 'Wet gravel shoulder beneath humming utility poles',
    archetype: 'forest',
    era: 1986,
    worldWidthPct: 148,
    groundHorizonPct: 74,
    depthSpanPct: 11,
    minScale: 0.88,
    maxScale: 1.05,
    interiorAudio: false,
    defaultSpawn: { x: 20, depth: 0.48, facing: 'right' },
    corridors: [
      { minX: 5, maxX: 96, minDepth: 0.08, maxDepth: 0.45, surface: 'gravel' },
      { minX: 5, maxX: 96, minDepth: 0.45, maxDepth: 0.96, surface: 'asphalt' },
    ],
    obstacles: [
      { id: 'obs_ditch_rocks', label: 'Drainage boulder', minX: 70, maxX: 73, minDepth: 0.78, maxDepth: 0.98 },
    ],
    navNodes: [
      { id: 'n_west', x: 14, depth: 0.48, neighbors: ['n_bike'] },
      { id: 'n_bike', x: 34, depth: 0.52, neighbors: ['n_west', 'n_voss'] },
      { id: 'n_voss', x: 52, depth: 0.44, neighbors: ['n_bike', 'n_radio'] },
      { id: 'n_radio', x: 64, depth: 0.54, neighbors: ['n_voss', 'n_receiver'] },
      { id: 'n_receiver', x: 78, depth: 0.48, neighbors: ['n_radio', 'n_east_path'] },
      { id: 'n_east_path', x: 93, depth: 0.5, neighbors: ['n_receiver'] },
    ],
    exits: [
      {
        id: 'exit_bend_to_treeline',
        targetRoomId: 'treeline',
        label: 'Pine Treeline',
        hint: 'Follow wet footpath toward the ridge',
        x: 94.5,
        depth: 0.5,
        triggerXMin: 91,
        triggerXMax: 98,
        side: 'right',
        kind: 'path',
        spawnOnReturn: { x: 87, depth: 0.5, facing: 'left' },
      },
    ],
    lightingZones: [
      {
        id: 'lz_bike_dynamo',
        x: 34,
        y: 66,
        radiusPx: 140,
        colorRgba: '245, 198, 114',
        intensity: 0.24,
        floorReflection: true,
      },
      {
        id: 'lz_sodium_lamp',
        x: 62,
        y: 34,
        radiusPx: 290,
        colorRgba: '234, 184, 103',
        intensity: 0.34,
        flicker: true,
        radioReactive: true,
        floorReflection: true,
      },
      {
        id: 'lz_radio_glow',
        x: 64,
        y: 64,
        radiusPx: 115,
        colorRgba: '112, 214, 209',
        intensity: 0.22,
        radioReactive: true,
      },
    ],
    audioEmitters: [
      { id: 'ae_river_water', kind: 'water_lap', x: 14, depth: 0.2, range: 38, baseGain: 0.28, label: 'River current' },
      { id: 'ae_overhead_wire', kind: 'wire_hum', x: 60, depth: 0.3, range: 52, baseGain: 0.36, label: '60 Hz utility buzz' },
      { id: 'ae_sodium_ballast', kind: 'streetlight', x: 62, depth: 0.45, range: 40, baseGain: 0.24 },
    ],
    props: [
      { id: 'pr_pole_west', kind: 'utility_pole', x: 24, depth: 0.08, layer: 'mid', scale: 1.05 },
      { id: 'pr_bike_mesh', kind: 'bicycle', x: 34, depth: 0.62, layer: 'walk', hotspotId: 'hs_s1e1_bike' },
      { id: 'pr_pole_sodium', kind: 'utility_pole', x: 62, depth: 0.14, layer: 'mid', scale: 1.12 },
      { id: 'pr_radio_ditch', kind: 'field_radio', x: 64, depth: 0.72, layer: 'walk', hotspotId: 'hs_s1e1_radio' },
      { id: 'pr_guardrail_run', kind: 'guardrail', x: 74, depth: 0.18, layer: 'mid' },
      { id: 'pr_fg_pine_l', kind: 'pine_trunk', x: 11, depth: 0.98, layer: 'fg', occlusion: true },
      { id: 'pr_fg_pine_r', kind: 'pine_trunk', x: 89, depth: 0.98, layer: 'fg', occlusion: true },
    ],
    npcAnchor: { x: 52, depth: 0.44 },
    puzzleAnchor: { x: 78, depth: 0.46 },
    openingCaption: 'SEASON ONE · EPISODE ONE · NOV 06, 1986 · 23:41',
  },

  's1e1:treeline': {
    episodeId: 's1e1',
    roomId: 'treeline',
    title: 'River Road · Pine Treeline',
    subtitle: 'Muddy footpath toward Blackwood Substation',
    archetype: 'forest',
    era: 1986,
    worldWidthPct: 148,
    groundHorizonPct: 74,
    depthSpanPct: 11,
    minScale: 0.87,
    maxScale: 1.05,
    interiorAudio: false,
    defaultSpawn: { x: 12, depth: 0.52, facing: 'right' },
    corridors: [
      { minX: 4, maxX: 95, minDepth: 0.12, maxDepth: 0.92, surface: 'earth' },
    ],
    obstacles: [
      { id: 'obs_stump_mid', label: 'Felled cedar root', minX: 39, maxX: 42, minDepth: 0.15, maxDepth: 0.38 },
    ],
    navNodes: [
      { id: 'n_west_exit', x: 7, depth: 0.5, neighbors: ['n_clearing'] },
      { id: 'n_clearing', x: 28, depth: 0.52, neighbors: ['n_west_exit', 'n_token'] },
      { id: 'n_token', x: 52, depth: 0.68, neighbors: ['n_clearing', 'n_guardrail'] },
      { id: 'n_guardrail', x: 78, depth: 0.34, neighbors: ['n_token', 'n_bench'] },
      { id: 'n_bench', x: 84, depth: 0.5, neighbors: ['n_guardrail'] },
    ],
    exits: [
      {
        id: 'exit_treeline_to_bend',
        targetRoomId: 'bend',
        label: 'Guardrail Bend',
        hint: 'Return west to River Road asphalt',
        x: 5.5,
        depth: 0.5,
        triggerXMin: 2,
        triggerXMax: 9,
        side: 'left',
        kind: 'path',
        spawnOnReturn: { x: 12, depth: 0.52, facing: 'right' },
      },
    ],
    lightingZones: [
      {
        id: 'lz_substation_glare',
        x: 84,
        y: 36,
        radiusPx: 250,
        colorRgba: '112, 199, 196',
        intensity: 0.2,
        radioReactive: true,
      },
      {
        id: 'lz_token_glint',
        x: 52,
        y: 74,
        radiusPx: 95,
        colorRgba: '234, 184, 103',
        intensity: 0.16,
      },
    ],
    audioEmitters: [
      { id: 'ae_canopy_rain', kind: 'rain_canopy', x: 35, depth: 0.4, range: 60, baseGain: 0.34, label: 'Rain in wet pine needles' },
      { id: 'ae_substation_drone', kind: 'wire_hum', x: 88, depth: 0.35, range: 45, baseGain: 0.28, label: 'Distant substation transformer' },
    ],
    props: [
      { id: 'pr_tree_wall_1', kind: 'pine_trunk', x: 22, depth: 0.1, layer: 'mid', scale: 1.15 },
      { id: 'pr_tree_wall_2', kind: 'pine_trunk', x: 64, depth: 0.12, layer: 'mid', scale: 1.12 },
      { id: 'pr_chalk_post', kind: 'guardrail', x: 78, depth: 0.2, layer: 'mid', hotspotId: 'hs_s1e1_chalk' },
      { id: 'pr_substation_sign', kind: 'signpost', x: 88, depth: 0.28, layer: 'walk' },
      { id: 'pr_fg_bough_l', kind: 'pine_trunk', x: 16, depth: 0.99, layer: 'fg', occlusion: true },
      { id: 'pr_fg_bough_c', kind: 'pine_trunk', x: 48, depth: 0.98, layer: 'fg', occlusion: true },
      { id: 'pr_fg_bough_r', kind: 'pine_trunk', x: 92, depth: 0.99, layer: 'fg', occlusion: true },
    ],
    puzzleAnchor: { x: 84, depth: 0.48 },
    openingCaption: 'BLACKWOOD RIDGE · FOOTPATH TO SUBSTATION',
  },
};

export function resolveExplorationScene(
  episode: EpisodeDef,
  roomId: string
): ExplorationSceneDef {
  const customKey = `${episode.id}:${roomId}`;
  if (CUSTOM_SCENES[customKey]) {
    return CUSTOM_SCENES[customKey];
  }

  const archetype = resolveEpisodeArchetype(episode.id, episode.locationId);
  const roomIdx = Math.max(0, episode.rooms.findIndex((r) => r.id === roomId));
  const room = episode.rooms[roomIdx] ?? episode.rooms[0];
  const prevRoom = roomIdx > 0 ? episode.rooms[roomIdx - 1] : null;
  const nextRoom =
    roomIdx >= 0 && roomIdx < episode.rooms.length - 1 ? episode.rooms[roomIdx + 1] : null;

  const isExterior = archetype === 'forest' || archetype === 'powerplant';
  const worldWidthPct =
    archetype === 'forest' || archetype === 'cave' || archetype === 'powerplant'
      ? 144
      : archetype === 'bunker' || archetype === 'hq'
      ? 126
      : 118;

  const surface =
    archetype === 'forest'
      ? 'earth'
      : archetype === 'residential'
      ? 'wood'
      : archetype === 'arcade'
      ? 'tile'
      : 'concrete';

  const exits = [];
  if (prevRoom) {
    exits.push({
      id: `exit_${roomId}_to_${prevRoom.id}`,
      targetRoomId: prevRoom.id,
      label: prevRoom.name,
      hint: prevRoom.shortDesc,
      x: 5.5,
      depth: 0.5,
      triggerXMin: 2,
      triggerXMax: 9,
      side: 'left' as const,
      kind: isExterior ? ('path' as const) : ('door' as const),
      spawnOnReturn: { x: 13, depth: 0.5, facing: 'right' as const },
    });
  }
  if (nextRoom) {
    exits.push({
      id: `exit_${roomId}_to_${nextRoom.id}`,
      targetRoomId: nextRoom.id,
      label: nextRoom.name,
      hint: nextRoom.shortDesc,
      x: 94.5,
      depth: 0.5,
      triggerXMin: 91,
      triggerXMax: 98,
      side: 'right' as const,
      kind: isExterior ? ('path' as const) : ('door' as const),
      spawnOnReturn: { x: 87, depth: 0.5, facing: 'left' as const },
    });
  }

  const canonicalNpcRoom = getCanonicalNpcRoomId(episode);
  const showNpc = Boolean(episode.dialogue?.length && roomId === canonicalNpcRoom);

  const props: ExplorationSceneDef['props'] =
    archetype === 'forest'
      ? [
          { id: 'fg_l', kind: 'pine_trunk', x: 12, depth: 0.99, layer: 'fg', occlusion: true },
          { id: 'fg_r', kind: 'pine_trunk', x: 90, depth: 0.99, layer: 'fg', occlusion: true },
        ]
      : archetype === 'cave' || archetype === 'bunker'
      ? [
          { id: 'fg_l', kind: 'pipe_column', x: 10, depth: 0.98, layer: 'fg', occlusion: true },
          { id: 'fg_r', kind: 'arch_pillar', x: 91, depth: 0.98, layer: 'fg', occlusion: true },
        ]
      : [];

  return {
    episodeId: episode.id,
    roomId: room?.id ?? roomId,
    title: `${episode.locationLabel} · ${room?.name ?? episode.title}`,
    subtitle: room?.shortDesc ?? episode.environmentTitle,
    archetype,
    era: episode.year,
    worldWidthPct,
    groundHorizonPct: 74,
    depthSpanPct: 11,
    minScale: 0.88,
    maxScale: 1.05,
    interiorAudio: !isExterior,
    defaultSpawn: { x: 22, depth: 0.5, facing: 'right' },
    corridors: [{ minX: 4, maxX: 96, minDepth: 0.1, maxDepth: 0.92, surface }],
    obstacles: [],
    navNodes: [
      { id: 'n_l', x: 12, depth: 0.5, neighbors: ['n_m'] },
      { id: 'n_m', x: 50, depth: 0.5, neighbors: ['n_l', 'n_r'] },
      { id: 'n_r', x: 86, depth: 0.5, neighbors: ['n_m'] },
    ],
    exits,
    lightingZones: [
      {
        id: 'lz_primary',
        x: 54,
        y: 38,
        radiusPx: 260,
        colorRgba:
          episode.year === 1920
            ? '229, 169, 85'
            : episode.year === 1953
            ? '112, 199, 196'
            : episode.year === 2019
            ? '124, 181, 217'
            : '234, 184, 103',
        intensity: 0.25,
        radioReactive: true,
      },
    ],
    audioEmitters: [
      {
        id: 'ae_room_primary',
        kind:
          archetype === 'arcade'
            ? 'arcade_hum'
            : archetype === 'powerplant'
            ? 'machinery'
            : archetype === 'cave'
            ? 'echo_drone'
            : archetype === 'forest'
            ? 'rain_canopy'
            : 'tube_buzz',
        x: 58,
        depth: 0.35,
        range: 65,
        baseGain: 0.26,
      },
    ],
    props,
    npcAnchor: showNpc ? { x: 56, depth: 0.44 } : undefined,
    puzzleAnchor: { x: nextRoom ? 78 : 82, depth: 0.48 },
    openingCaption: `${episode.timeLabel.toUpperCase()} · ${episode.locationLabel.toUpperCase()}`,
  };
}
