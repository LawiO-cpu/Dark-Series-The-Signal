import type {
  EpisodeDef,
  FieldPhotoEntry,
  FieldPhotoKind,
  Hotspot,
  TimelineEraKey,
  YearKey,
} from '../types/game';
import type { EnvironmentalAnomalyDef } from './psychologicalData';

export const CANONICAL_PHOTO_RULE_NOTICE =
  'FIELD PHOTOGRAPHY LOG · ONLY DESIGNATED EVIDENCE OR TEMPORAL ANOMALY FRAMES LINK TO THE CASE';

export interface DesignatedPhotoTarget {
  id: string;
  episodeId: string;
  roomId: string;
  title: string;
  kind: 'evidence' | 'temporal_anomaly';
  caption: string;
  linkedEvidenceId?: string;
  matchHotspotId?: string;
  requiresCompareEra?: boolean;
}

export const DESIGNATED_PHOTO_TARGETS: DesignatedPhotoTarget[] = [
  {
    id: 'cam_s1e1_bike',
    episodeId: 's1e1',
    roomId: 'bend',
    title: 'Daniel’s Ditch Bicycle & 8·6·6 Frame Tag',
    kind: 'evidence',
    caption: '35mm flash exposure confirms dry-mud tire pattern and handwritten masking-tape frequency strip.',
    linkedEvidenceId: 'ev_bike_bell',
    matchHotspotId: 'hs_s1e1_bike',
  },
  {
    id: 'cam_s1e1_chalk',
    episodeId: 's1e1',
    roomId: 'treeline',
    title: '02:12 Phosphor Guardrail Inscription',
    kind: 'evidence',
    caption: 'UV-assisted exposure isolates phosphor chalk stroke beneath recent rain streaks.',
    linkedEvidenceId: 'ev_chalk_time',
    matchHotspotId: 'hs_s1e1_chalk',
  },
  {
    id: 'cam_s1e2_map',
    episodeId: 's1e2',
    roomId: 'bedroom',
    title: 'Daniel’s Ridge Pin Map (33-Year Seam)',
    kind: 'evidence',
    caption: 'Macro frame preserves red thread tension converging on Blackwood Ridge and Tunnel 04.',
    linkedEvidenceId: 'ev_ridge_map',
    matchHotspotId: 'hs_s1e2_map',
  },
  {
    id: 'cam_s1e3_carving',
    episodeId: 's1e3',
    roomId: 'rafters',
    title: 'Shed Rafter Tri-Knot Carving (1920/1953/1986)',
    kind: 'temporal_anomaly',
    caption: 'Timber grain age matches pre-war framing despite fresh brass filings below the beam.',
    linkedEvidenceId: 'ev_tri_marks',
    matchHotspotId: 'hs_s1e3_carving',
  },
  {
    id: 'cam_s2e1_cabinet09',
    episodeId: 's2e1',
    roomId: 'backroom',
    title: 'Orbit Arcade B4 Conduit & Cabinet 09',
    kind: 'temporal_anomaly',
    caption: 'Long-exposure plate captures CRT phosphor burn reading 02:12 beside sealed municipal fuse box.',
    linkedEvidenceId: 'ev_arcade_conduit',
    matchHotspotId: 'hs_s2e1_pcb',
  },
  {
    id: 'cam_s2e3_archway',
    episodeId: 's2e3',
    roomId: 'portal',
    title: 'Tunnel 04 Concrete Archway Stress Seam',
    kind: 'temporal_anomaly',
    caption: 'Archway stone cleavage mirrors the 1953 survey photograph frame-for-frame.',
    linkedEvidenceId: 'ev_tunnel_seal',
    matchHotspotId: 'hs_s2e3_seam',
  },
  {
    id: 'cam_s2e4_negatives',
    episodeId: 's2e4',
    roomId: 'vault',
    title: 'Archive Negative Pair (1953 / 1986)',
    kind: 'evidence',
    caption: 'Contact plate documents identical archway geometry across thirty-three calendar years.',
    linkedEvidenceId: 'ev_maren_photo',
    matchHotspotId: 'hs_s2e4_negatives',
  },
  {
    id: 'cam_s3e1_coil',
    episodeId: 's3e1',
    roomId: 'workshop',
    title: 'Emil Vance 1920 Copper Resonance Coil',
    kind: 'evidence',
    caption: 'High-contrast still shows silk winding alignment matching later 1986 substation windings.',
    linkedEvidenceId: 'ev_emil_coil',
    matchHotspotId: 'hs_s3e1_coil',
  },
  {
    id: 'cam_s3e5_core',
    episodeId: 's3e5',
    roomId: 'origin',
    title: 'Origin Chamber Zero-Crossing Core',
    kind: 'temporal_anomaly',
    caption: 'SLR shutter catches standing-wave distortion rings around the brass core.',
    linkedEvidenceId: 'ev_origin_core',
    matchHotspotId: 'hs_s3e5_core',
  },
];

export function listDesignatedPhotoTargetsForScene(
  episode: EpisodeDef,
  roomId: string,
  roomHotspots: Hotspot[],
  compareEra: TimelineEraKey | null,
  activeAnomaly: EnvironmentalAnomalyDef | null
): Array<{
  id: string;
  title: string;
  kind: 'evidence' | 'temporal_anomaly';
  linkedEvidenceId?: string;
  linkedAnomalyId?: string;
  caption: string;
}> {
  const results: Array<{
    id: string;
    title: string;
    kind: 'evidence' | 'temporal_anomaly';
    linkedEvidenceId?: string;
    linkedAnomalyId?: string;
    caption: string;
  }> = [];

  for (const tgt of DESIGNATED_PHOTO_TARGETS) {
    if (tgt.episodeId === episode.id && tgt.roomId === roomId) {
      results.push({
        id: tgt.id,
        title: tgt.title,
        kind: tgt.kind,
        linkedEvidenceId: tgt.linkedEvidenceId,
        caption: tgt.caption,
      });
    }
  }

  for (const hs of roomHotspots) {
    const already = results.some((r) => r.linkedEvidenceId && r.linkedEvidenceId === hs.evidenceId);
    if (!already && hs.evidenceId) {
      results.push({
        id: `cam_hs_${hs.id}`,
        title: `${hs.title} (Forensic Still)`,
        kind: 'evidence',
        linkedEvidenceId: hs.evidenceId,
        caption: `Close-frame photographic plate documenting ${hs.title.toLowerCase()} in ${episode.locationLabel}.`,
      });
    }
  }

  if (activeAnomaly) {
    results.unshift({
      id: `cam_anom_${activeAnomaly.id}`,
      title: `Anomaly: ${activeAnomaly.title}`,
      kind: 'temporal_anomaly',
      linkedAnomalyId: activeAnomaly.id,
      linkedEvidenceId: activeAnomaly.linkedEvidenceId,
      caption: `Shutter exposure captured during active ${activeAnomaly.classification} disturbance in ${episode.year}.`,
    });
  }

  if (compareEra && compareEra !== episode.year) {
    results.unshift({
      id: `cam_era_${episode.id}_${compareEra}`,
      title: `Temporal Comparison: ${episode.year} vs ${compareEra}`,
      kind: 'temporal_anomaly',
      caption: `Dual-era field frame documenting structural drift between ${episode.year} and ${compareEra} at ${episode.locationLabel}.`,
    });
  }

  return results;
}

export interface PhotoCaptureEvaluationInput {
  episode: EpisodeDef;
  roomId: string;
  roomName: string;
  compareEra?: TimelineEraKey | null;
  activeAnomaly?: EnvironmentalAnomalyDef | null;
  selectedTargetId?: string | null;
  roomHotspots: Hotspot[];
  existingPhotos: FieldPhotoEntry[];
  customAnnotation?: string;
}

export interface PhotoCaptureEvaluationResult {
  entry: FieldPhotoEntry;
  isDuplicateTarget: boolean;
  rewardNotice: string;
}

/**
 * Evaluates a 1986 SLR shutter capture cleanly:
 * - Arbitrary scene snapshots return kind='scene' & isCanonicalTarget=false (zero evidence reward).
 * - Designated targets or active anomalies return kind='evidence' | 'temporal_anomaly' & isCanonicalTarget=true.
 */
export function evaluateFieldPhotoCapture(
  input: PhotoCaptureEvaluationInput
): PhotoCaptureEvaluationResult {
  const {
    episode,
    roomId,
    roomName,
    compareEra = null,
    activeAnomaly = null,
    selectedTargetId = null,
    roomHotspots,
    existingPhotos,
    customAnnotation = '',
  } = input;

  const designatedList = listDesignatedPhotoTargetsForScene(
    episode,
    roomId,
    roomHotspots,
    compareEra,
    activeAnomaly
  );

  const matched =
    selectedTargetId && selectedTargetId !== 'scene_general'
      ? designatedList.find((t) => t.id === selectedTargetId) ?? null
      : null;

  const now = new Date();
  const timestampLabel = `${episode.year} · ${now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  if (!matched) {
    const id = `fph_scene_${episode.id}_${roomId}_${Date.now()}`;
    const entry: FieldPhotoEntry = {
      id,
      episodeId: episode.id,
      episodeCode: episode.code,
      roomId,
      locationId: episode.locationId,
      locationLabel: `${episode.locationLabel} (${roomName})`,
      year: episode.year as YearKey,
      compareYear: compareEra && compareEra !== episode.year ? (compareEra as YearKey) : null,
      kind: 'scene',
      subjectTitle: `Field Snapshot · ${roomName}`,
      caption: `Routine reference exposure at ${episode.locationLabel}. No forensic anomaly targeted.`,
      annotation: customAnnotation.trim().slice(0, 180),
      timestampLabel,
      isCanonicalTarget: false,
    };
    return {
      entry,
      isDuplicateTarget: false,
      rewardNotice: 'ORDINARY FIELD SNAPSHOT · LOGGED TO PHOTO LAB (NO NEW EVIDENCE)',
    };
  }

  const alreadyPhotographed = existingPhotos.some(
    (p) => p.isCanonicalTarget && p.targetId === matched.id && p.episodeId === episode.id
  );
  const kind: FieldPhotoKind = matched.kind;
  const entry: FieldPhotoEntry = {
    id: `fph_${matched.id}_${Date.now()}`,
    episodeId: episode.id,
    episodeCode: episode.code,
    roomId,
    locationId: episode.locationId,
    locationLabel: `${episode.locationLabel} (${roomName})`,
    year: episode.year as YearKey,
    compareYear: compareEra && compareEra !== episode.year ? (compareEra as YearKey) : null,
    kind,
    targetId: matched.id,
    subjectTitle: matched.title,
    caption: matched.caption,
    linkedEvidenceId: matched.linkedEvidenceId,
    linkedAnomalyId: matched.linkedAnomalyId,
    annotation: customAnnotation.trim().slice(0, 180),
    timestampLabel,
    isCanonicalTarget: true,
  };

  return {
    entry,
    isDuplicateTarget: alreadyPhotographed,
    rewardNotice: alreadyPhotographed
      ? 'DESIGNATED SUBJECT RE-CAPTURED · SENT TO SIGNALOS PHOTO LAB'
      : kind === 'temporal_anomaly'
      ? 'TEMPORAL ANOMALY PHOTOGRAPHED · SENT TO SIGNALOS PHOTO LAB'
      : 'EVIDENCE PHOTOGRAPH CAPTURED · SENT TO SIGNALOS PHOTO LAB',
  };
}
