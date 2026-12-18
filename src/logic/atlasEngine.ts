import { EPISODES } from '../data/episodes';
import { MAP_ANOMALY_SCANS, getMapAnomalyKey, getTotalMapAnomalyCount } from '../data/guidanceSystems';
import { EVIDENCE_NODES, MAP_LOCATIONS, PEOPLE } from '../data/world';
import { getPsychologicalState } from '../logic/atmosphereDirector';
import { getEncounteredStatements } from '../logic/characterEngine';
import { getSignalOsState } from '../logic/signalOsEngine';
import type { EvidenceNode, FieldPhotoEntry, GameState, YearKey } from '../types/game';

export const ATLAS_SCHEMATIC_NOTICE =
  'SCHEMATIC CARTOGRAPHY · TOPOGRAPHY INTERPOLATED BETWEEN CANONICAL SCENES';

export interface AtlasLayerFlags {
  routes: boolean;
  evidence: boolean;
  rooms: boolean;
  encounters: boolean;
  disturbances: boolean;
}

export const DEFAULT_ATLAS_LAYERS: AtlasLayerFlags = {
  routes: true,
  evidence: true,
  rooms: true,
  encounters: true,
  disturbances: true,
};

export interface AtlasVisitedRoomSummary {
  id: string;
  name: string;
  episodeCode: string;
  visited: boolean;
  inspectedCount: number;
  totalHotspots: number;
}

export interface AtlasEncounterSummary {
  personId: string;
  name: string;
  role: string;
  affinity: number;
  statementsCount: number;
}

export interface AtlasDisturbanceSummary {
  id: string;
  title: string;
  kind: 'map_scan' | 'anomaly_journal' | 'unscanned_spike';
  year: YearKey;
  scanned: boolean;
  detail?: string;
}

export interface AtlasLinkedEpisodeSummary {
  id: string;
  index: number;
  code: string;
  title: string;
  year: YearKey;
  reached: boolean;
  isCurrent: boolean;
  completed: boolean;
}

export type AtlasNodeStatus = 'locked' | 'current' | 'unresolved' | 'anomaly' | 'cleared';

export interface AtlasNodeSummary {
  locationId: string;
  x: number;
  y: number;
  unlocked: boolean;
  isCurrent: boolean;
  status: AtlasNodeStatus;
  displayLabel: string;
  designation1986: string;
  desc: string;
  hasAnomalyInEra: boolean;
  isEraAnomalyScanned: boolean;
  unresolvedEvidenceCount: number;
  discoveredEvidenceNodes: EvidenceNode[];
  visitedRooms: AtlasVisitedRoomSummary[];
  encounteredPeople: AtlasEncounterSummary[];
  fieldPhotos: FieldPhotoEntry[];
  knownDisturbances: AtlasDisturbanceSummary[];
  linkedEpisodes: AtlasLinkedEpisodeSummary[];
}

export interface AtlasRouteEdge {
  key: string;
  fromId: string;
  toId: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  bothUnlocked: boolean;
  eitherUnlocked: boolean;
}

export interface AtlasOverview {
  selectedEra: YearKey;
  nodes: AtlasNodeSummary[];
  byId: Record<string, AtlasNodeSummary>;
  edges: AtlasRouteEdge[];
  chartedCount: number;
  totalSites: number;
  totalScanned: number;
  totalAnomalies: number;
}

export function computeAtlasOverview(state: GameState, selectedEra: YearKey): AtlasOverview {
  const currentEpisode = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const unlockedLocSet = new Set(state.unlockedLocations ?? []);
  const scannedSet = new Set(state.scannedMapAnomalies ?? []);
  const inspectedSet = new Set(Object.values(state.inspectedHotspots ?? {}).flat());
  const discoveredEvSet = new Set(state.discoveredEvidence ?? []);
  const unlockedPeopleSet = new Set(state.unlockedPeople ?? []);
  const psych = getPsychologicalState(state);
  const os = getSignalOsState(state);
  const allPhotos = os.fieldPhotos ?? [];

  const nodes: AtlasNodeSummary[] = MAP_LOCATIONS.map((loc) => {
    const unlocked = unlockedLocSet.has(loc.id);
    const isCurrent = unlocked && loc.id === currentEpisode.locationId && selectedEra === currentEpisode.year;

    // Strict spoiler mask: locked/uncharted coordinates expose zero canonical labels, anomalies, rooms, or NPCs
    if (!unlocked) {
      return {
        locationId: loc.id,
        x: loc.x,
        y: loc.y,
        unlocked: false,
        isCurrent: false,
        status: 'locked',
        displayLabel: 'Uncharted Sector',
        designation1986: 'Sector Sealed',
        desc: '',
        hasAnomalyInEra: false,
        isEraAnomalyScanned: false,
        unresolvedEvidenceCount: 0,
        discoveredEvidenceNodes: [],
        visitedRooms: [],
        encounteredPeople: [],
        fieldPhotos: [],
        knownDisturbances: [],
        linkedEpisodes: [],
      };
    }

    const variant = loc.variants[selectedEra];
    const hasAnomalyInEra = Boolean(variant.anomaly);
    const eraAnomKey = getMapAnomalyKey(loc.id, selectedEra);
    const isEraAnomalyScanned = hasAnomalyInEra && scannedSet.has(eraAnomKey);

    const locEpisodes = EPISODES.filter((ep) => loc.episodeIds.includes(ep.id));
    const reachedEpisodes = locEpisodes.filter((ep) => ep.index <= state.highestEpisodeIndex);
    const reachedEpisodeCodes = new Set(reachedEpisodes.map((ep) => ep.code));
    const reachedEpisodeIds = new Set(reachedEpisodes.map((ep) => ep.id));

    let unresolvedEvidenceCount = 0;
    const visitedRooms: AtlasVisitedRoomSummary[] = [];
    const encounteredPersonIds = new Set<string>();

    for (const ep of reachedEpisodes) {
      const epHotspots = ep.hotspots ?? [];
      for (const hs of epHotspots) {
        if (!inspectedSet.has(hs.id)) unresolvedEvidenceCount += 1;
      }
      if (ep.dialogue) {
        for (const line of ep.dialogue) {
          if (line.personId && unlockedPeopleSet.has(line.personId)) {
            encounteredPersonIds.add(line.personId);
          }
        }
      }
      const savedPos = state.exploration?.playerPositionByEpisode?.[ep.id];
      const currentRoomInEp = state.currentRoomByEpisode?.[ep.id];
      const defaultRoomId = ep.rooms[0]?.id;

      for (const room of ep.rooms) {
        const roomHotspots = epHotspots.filter((h) => (h.roomId ?? defaultRoomId) === room.id);
        const roomInspected = roomHotspots.filter((h) => inspectedSet.has(h.id)).length;
        const visited =
          savedPos?.roomId === room.id ||
          currentRoomInEp === room.id ||
          roomInspected > 0 ||
          (room.id === defaultRoomId && ep.index <= state.highestEpisodeIndex);
        visitedRooms.push({
          id: `${ep.id}_${room.id}`,
          name: room.name,
          episodeCode: ep.code,
          visited,
          inspectedCount: roomInspected,
          totalHotspots: roomHotspots.length,
        });
      }
    }

    const discoveredEvidenceNodes = EVIDENCE_NODES.filter(
      (ev) => discoveredEvSet.has(ev.id) && reachedEpisodeCodes.has(ev.episodeCode)
    );

    const encounteredPeople: AtlasEncounterSummary[] = [];
    for (const pid of encounteredPersonIds) {
      const person = PEOPLE.find((p) => p.id === pid);
      if (!person) continue;
      const statements = getEncounteredStatements(pid, state, state.currentEpisodeIndex);
      encounteredPeople.push({
        personId: pid,
        name: person.name,
        role: person.role,
        affinity: state.relations?.[pid] ?? person.baseAffinity,
        statementsCount: statements.length,
      });
    }

    const knownDisturbances: AtlasDisturbanceSummary[] = [];
    if (hasAnomalyInEra) {
      const scanDef = MAP_ANOMALY_SCANS[eraAnomKey];
      if (isEraAnomalyScanned && scanDef) {
        knownDisturbances.push({
          id: eraAnomKey,
          title: `${scanDef.code} · ${scanDef.heading}`,
          kind: 'map_scan',
          year: selectedEra,
          scanned: true,
          detail: scanDef.stamp,
        });
      } else {
        knownDisturbances.push({
          id: eraAnomKey,
          title: `Unscanned Resonance Spike (${selectedEra})`,
          kind: 'unscanned_spike',
          year: selectedEra,
          scanned: false,
        });
      }
    }

    for (const entry of Object.values(psych.anomalyJournal ?? {})) {
      if (
        entry.episodeCode &&
        reachedEpisodeCodes.has(entry.episodeCode) &&
        !knownDisturbances.some((d) => d.id === entry.anomalyId)
      ) {
        knownDisturbances.push({
          id: entry.anomalyId,
          title: entry.title,
          kind: 'anomaly_journal',
          year: entry.year,
          scanned: entry.status !== 'observed' && entry.status !== 'unverified',
          detail: entry.classification,
        });
      }
    }

    const fieldPhotos = allPhotos.filter(
      (ph) => ph.locationId === loc.id && reachedEpisodeIds.has(ph.episodeId)
    );

    const linkedEpisodes: AtlasLinkedEpisodeSummary[] = locEpisodes.map((ep) => {
      const reached = ep.index <= state.highestEpisodeIndex;
      return {
        id: ep.id,
        index: ep.index,
        code: ep.code,
        title: reached ? ep.title : 'Sealed Chapter',
        year: ep.year,
        reached,
        isCurrent: ep.index === state.currentEpisodeIndex,
        completed: state.completedEpisodes.includes(ep.id),
      };
    });

    const hasUnfinishedReached = reachedEpisodes.some(
      (ep) => !state.completedEpisodes.includes(ep.id)
    );
    const status: AtlasNodeStatus = isCurrent
      ? 'current'
      : hasUnfinishedReached || unresolvedEvidenceCount > 0
      ? 'unresolved'
      : hasAnomalyInEra
      ? 'anomaly'
      : 'cleared';

    return {
      locationId: loc.id,
      x: loc.x,
      y: loc.y,
      unlocked: true,
      isCurrent,
      status,
      displayLabel: variant.label,
      designation1986: loc.name,
      desc: variant.desc,
      hasAnomalyInEra,
      isEraAnomalyScanned,
      unresolvedEvidenceCount,
      discoveredEvidenceNodes,
      visitedRooms,
      encounteredPeople,
      fieldPhotos,
      knownDisturbances,
      linkedEpisodes,
    };
  });

  const byId: Record<string, AtlasNodeSummary> = {};
  for (const n of nodes) byId[n.locationId] = n;

  const seenEdgeKeys = new Set<string>();
  const edges: AtlasRouteEdge[] = [];
  for (const loc of MAP_LOCATIONS) {
    for (const targetId of loc.connectedTo) {
      const pairKey = loc.id < targetId ? `${loc.id}__${targetId}` : `${targetId}__${loc.id}`;
      if (seenEdgeKeys.has(pairKey)) continue;
      seenEdgeKeys.add(pairKey);
      const target = MAP_LOCATIONS.find((l) => l.id === targetId);
      if (!target) continue;
      const u1 = unlockedLocSet.has(loc.id);
      const u2 = unlockedLocSet.has(target.id);
      edges.push({
        key: pairKey,
        fromId: loc.id,
        toId: target.id,
        fromX: loc.x,
        fromY: loc.y,
        toX: target.x,
        toY: target.y,
        bothUnlocked: u1 && u2,
        eitherUnlocked: u1 || u2,
      });
    }
  }

  return {
    selectedEra,
    nodes,
    byId,
    edges,
    chartedCount: nodes.filter((n) => n.unlocked).length,
    totalSites: MAP_LOCATIONS.length,
    totalScanned: (state.scannedMapAnomalies ?? []).length,
    totalAnomalies: getTotalMapAnomalyCount(),
  };
}
