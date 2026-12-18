import {
  AUDIO_LAB_TRACKS,
  CLEARANCE_META,
  CLEARANCE_ORDER,
  FICTIONAL_AUTH_CODES,
  NETWORK_NODES,
  SIGNAL_OS_ANOMALIES,
  SIGNAL_OS_FILES,
  SIGNAL_OS_MESSAGES,
  VFS_DIRECTORIES,
  type AudioBand,
  type AudioChannel,
  type AudioTrackDef,
  type NetworkNodeDef,
  type SignalOsAnomalyDef,
  type SignalOsMessageDef,
  type VfsDirectory,
  type VirtualFileDef,
} from '../data/signalOsData';
import { WITNESS_STATEMENTS } from '../data/characterIntelligence';
import { CONTRADICTIONS, EVIDENCE_NODES, TIMELINE_EVENTS } from '../data/world';
import { isSecondCycleActive } from './characterEngine';
import type {
  EpisodeDef,
  FieldPhotoEntry,
  GameState,
  SignalOsClearance,
  SignalOsResolvedTheme,
  SignalOsSettings,
  SignalOsState,
  YearKey,
} from '../types/game';

export const DEFAULT_SIGNAL_OS_SETTINGS: SignalOsSettings = {
  theme: 'auto',
  crtIntensity: 55,
  scanlines: true,
  interference: true,
  textSize: 'md',
  highContrast: false,
  typewriterSpeed: 'fast',
  systemSounds: true,
  skipBoot: false,
  bootSpeed: 'normal',
  terminalAssist: true,
  notifications: 'all',
};

export function createInitialSignalOsState(): SignalOsState {
  const initialDeleted = SIGNAL_OS_FILES.filter((f) => f.initiallyDeleted).map((f) => f.id);
  return {
    bootSeen: false,
    unlockedClearanceCodes: [],
    bookmarkedFiles: ['vf_readme_shift', 'vf_missing_daniel'],
    recentFiles: [],
    recentApps: ['files', 'messages', 'terminal'],
    deletedFiles: initialDeleted,
    readMessageIds: [],
    archivedMessageIds: [],
    deletedMessageIds: [],
    repliedMessages: {},
    drafts: [],
    sentMessages: [],
    scannedNodes: ['node_research'],
    recoveredFileIds: [],
    audioAnalyzedIds: [],
    photoMarkersFound: [],
    photoAnnotations: {},
    fieldPhotos: [],
    surveillanceFlaggedIds: [],
    scannerBookmarks: [86.6],
    recordedSignals: [],
    loggedAnomalies: [],
    cwd: '/SIGNAL_OS',
    commandHistory: [],
    unlockedSecrets: [],
    dismissedNotifications: [],
    flaggedDocs: [],
    settings: { ...DEFAULT_SIGNAL_OS_SETTINGS },
  };
}

export const MAX_FIELD_PHOTOS = 24;

function normalizeFieldPhotos(raw: unknown): FieldPhotoEntry[] {
  if (!Array.isArray(raw)) return [];
  const validYears = new Set<number>([1920, 1953, 1986, 2019, 2052]);
  const out: FieldPhotoEntry[] = [];
  const seenIds = new Set<string>();
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Partial<FieldPhotoEntry>;
    if (typeof obj.id !== 'string' || !obj.id || seenIds.has(obj.id)) continue;
    if (typeof obj.episodeId !== 'string' || typeof obj.subjectTitle !== 'string') continue;
    seenIds.add(obj.id);
    const kind =
      obj.kind === 'evidence' || obj.kind === 'temporal_anomaly' || obj.kind === 'scene'
        ? obj.kind
        : 'scene';
    const year: YearKey =
      typeof obj.year === 'number' && validYears.has(obj.year) ? (obj.year as YearKey) : 1986;
    const compareYear: YearKey | null =
      typeof obj.compareYear === 'number' && validYears.has(obj.compareYear)
        ? (obj.compareYear as YearKey)
        : null;
    out.push({
      id: obj.id.slice(0, 64),
      episodeId: obj.episodeId.slice(0, 16),
      episodeCode: typeof obj.episodeCode === 'string' ? obj.episodeCode.slice(0, 24) : obj.episodeId.toUpperCase(),
      roomId: typeof obj.roomId === 'string' ? obj.roomId.slice(0, 32) : 'main',
      locationId: typeof obj.locationId === 'string' ? obj.locationId.slice(0, 32) : 'river_road',
      locationLabel: typeof obj.locationLabel === 'string' ? obj.locationLabel.slice(0, 48) : 'Blackwood',
      year,
      compareYear,
      kind,
      targetId: typeof obj.targetId === 'string' ? obj.targetId.slice(0, 48) : undefined,
      subjectTitle: obj.subjectTitle.slice(0, 72),
      caption: typeof obj.caption === 'string' ? obj.caption.slice(0, 220) : '',
      linkedEvidenceId: typeof obj.linkedEvidenceId === 'string' ? obj.linkedEvidenceId.slice(0, 48) : undefined,
      linkedAnomalyId: typeof obj.linkedAnomalyId === 'string' ? obj.linkedAnomalyId.slice(0, 48) : undefined,
      annotation: typeof obj.annotation === 'string' ? obj.annotation.slice(0, 180) : '',
      timestampLabel: typeof obj.timestampLabel === 'string' ? obj.timestampLabel.slice(0, 32) : 'FIELD',
      isCanonicalTarget: Boolean(obj.isCanonicalTarget),
    });
    if (out.length >= MAX_FIELD_PHOTOS) break;
  }
  return out;
}

export function normalizeSignalOsState(raw?: Partial<SignalOsState>): SignalOsState {
  const base = createInitialSignalOsState();
  if (!raw || typeof raw !== 'object') return base;
  const s = raw.settings ?? ({} as Partial<SignalOsSettings>);
  const validTheme =
    s.theme === 'auto' ||
    s.theme === '1986_classic' ||
    s.theme === '2019_archive' ||
    s.theme === '2052_recovery'
      ? s.theme
      : 'auto';
  const validText = s.textSize === 'sm' || s.textSize === 'md' || s.textSize === 'lg' ? s.textSize : 'md';
  const validType =
    s.typewriterSpeed === 'instant' || s.typewriterSpeed === 'fast' || s.typewriterSpeed === 'classic'
      ? s.typewriterSpeed
      : 'fast';
  const validNotif =
    s.notifications === 'all' || s.notifications === 'key' || s.notifications === 'silent'
      ? s.notifications
      : 'all';
  const validCwd =
    typeof raw.cwd === 'string' && (VFS_DIRECTORIES as readonly string[]).includes(raw.cwd)
      ? raw.cwd
      : '/SIGNAL_OS';

  return {
    bootSeen: Boolean(raw.bootSeen),
    unlockedClearanceCodes: Array.isArray(raw.unlockedClearanceCodes) ? raw.unlockedClearanceCodes : [],
    bookmarkedFiles: Array.isArray(raw.bookmarkedFiles) ? raw.bookmarkedFiles : base.bookmarkedFiles,
    recentFiles: Array.isArray(raw.recentFiles) ? raw.recentFiles.slice(0, 12) : [],
    recentApps: Array.isArray(raw.recentApps) ? raw.recentApps.slice(0, 6) : base.recentApps,
    deletedFiles: Array.isArray(raw.deletedFiles) ? raw.deletedFiles : base.deletedFiles,
    readMessageIds: Array.isArray(raw.readMessageIds) ? raw.readMessageIds : [],
    archivedMessageIds: Array.isArray(raw.archivedMessageIds) ? raw.archivedMessageIds : [],
    deletedMessageIds: Array.isArray(raw.deletedMessageIds) ? raw.deletedMessageIds : [],
    repliedMessages:
      raw.repliedMessages && typeof raw.repliedMessages === 'object' ? raw.repliedMessages : {},
    drafts: Array.isArray(raw.drafts) ? raw.drafts : [],
    sentMessages: Array.isArray(raw.sentMessages) ? raw.sentMessages : [],
    scannedNodes: Array.isArray(raw.scannedNodes) && raw.scannedNodes.length > 0 ? raw.scannedNodes : ['node_research'],
    recoveredFileIds: Array.isArray(raw.recoveredFileIds) ? raw.recoveredFileIds : [],
    audioAnalyzedIds: Array.isArray(raw.audioAnalyzedIds) ? raw.audioAnalyzedIds : [],
    photoMarkersFound: Array.isArray(raw.photoMarkersFound) ? raw.photoMarkersFound : [],
    photoAnnotations:
      raw.photoAnnotations && typeof raw.photoAnnotations === 'object' ? raw.photoAnnotations : {},
    fieldPhotos: normalizeFieldPhotos(raw.fieldPhotos),
    surveillanceFlaggedIds: Array.isArray(raw.surveillanceFlaggedIds) ? raw.surveillanceFlaggedIds : [],
    scannerBookmarks:
      Array.isArray(raw.scannerBookmarks) && raw.scannerBookmarks.length > 0
        ? raw.scannerBookmarks
        : [86.6],
    recordedSignals: Array.isArray(raw.recordedSignals) ? raw.recordedSignals : [],
    loggedAnomalies: Array.isArray(raw.loggedAnomalies) ? raw.loggedAnomalies : [],
    cwd: validCwd,
    commandHistory: Array.isArray(raw.commandHistory) ? raw.commandHistory.slice(-40) : [],
    unlockedSecrets: Array.isArray(raw.unlockedSecrets) ? raw.unlockedSecrets : [],
    dismissedNotifications: Array.isArray(raw.dismissedNotifications) ? raw.dismissedNotifications : [],
    flaggedDocs: Array.isArray(raw.flaggedDocs) ? raw.flaggedDocs : [],
    settings: {
      theme: validTheme,
      crtIntensity:
        typeof s.crtIntensity === 'number' && Number.isFinite(s.crtIntensity)
          ? Math.max(0, Math.min(100, Math.round(s.crtIntensity)))
          : DEFAULT_SIGNAL_OS_SETTINGS.crtIntensity,
      scanlines: s.scanlines === undefined ? true : Boolean(s.scanlines),
      interference: s.interference === undefined ? true : Boolean(s.interference),
      textSize: validText,
      highContrast: Boolean(s.highContrast),
      typewriterSpeed: validType,
      systemSounds: s.systemSounds === undefined ? true : Boolean(s.systemSounds),
      skipBoot: Boolean(s.skipBoot),
      bootSpeed: s.bootSpeed === 'fast' ? 'fast' : 'normal',
      terminalAssist: s.terminalAssist === undefined ? true : Boolean(s.terminalAssist),
      notifications: validNotif,
    },
  };
}

export function getSignalOsState(state: GameState): SignalOsState {
  return normalizeSignalOsState(state.signalOs);
}

/* ========================= ACCESS CONTROL ========================= */
export function hasClearance(current: SignalOsClearance, required: SignalOsClearance): boolean {
  return CLEARANCE_META[current].rank >= CLEARANCE_META[required].rank;
}

/**
 * Deterministic fictional clearance derived solely from in-game progression
 * and discovered in-world station tokens (never real credentials).
 */
export function computeClearanceLevel(state: GameState): SignalOsClearance {
  const os = getSignalOsState(state);
  let rank = 0; // guest

  const epMax = Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex);
  const evCount = state.discoveredEvidence.length;
  const theoryCount = state.confirmedTheories.length;

  if (evCount >= 2 || epMax >= 1) rank = Math.max(rank, 1); // research
  if (evCount >= 5 || epMax >= 3 || state.terminalUnlocked) rank = Math.max(rank, 2); // investigator
  if (state.inventory.includes('item_tunnel_badge') || theoryCount >= 2 || epMax >= 6) {
    rank = Math.max(rank, 3); // operator
  }
  if (epMax >= 10 || state.unlockedArcadeSecrets.length >= 1 || os.recoveredFileIds.length >= 3) {
    rank = Math.max(rank, 4); // admin
  }
  if (theoryCount >= 4 || epMax >= 13 || state.unlockedEndings.length >= 1) {
    rank = Math.max(rank, 5); // classified
  }

  for (const code of os.unlockedClearanceCodes) {
    const def = FICTIONAL_AUTH_CODES[code.toUpperCase()];
    if (def) {
      rank = Math.max(rank, CLEARANCE_META[def.grants].rank);
    }
  }

  return CLEARANCE_ORDER[Math.min(CLEARANCE_ORDER.length - 1, rank)];
}

export function validateFictionalAuthCode(raw: string): {
  ok: boolean;
  normalized: string;
  grants?: SignalOsClearance;
  label?: string;
} {
  const normalized = raw.trim().toUpperCase().replace(/\s+/g, '-');
  const hit = FICTIONAL_AUTH_CODES[normalized];
  if (!hit) return { ok: false, normalized };
  return { ok: true, normalized, grants: hit.grants, label: hit.label };
}

/* ========================= THEME RESOLVER ========================= */
export function resolveOsTheme(state: GameState, episode: EpisodeDef): SignalOsResolvedTheme {
  const os = getSignalOsState(state);
  if (os.settings.theme !== 'auto') return os.settings.theme;
  if (state.stats.paradox >= 72 && episode.season === 3) return '2052_recovery';
  if (episode.year === 2019) return '2019_archive';
  return '1986_classic';
}

/* ========================= VIRTUAL FILE SYSTEM ========================= */
export function isFileUnlockedInStory(file: VirtualFileDef, state: GameState): boolean {
  const os = getSignalOsState(state);
  const epMax = Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex);
  if (file.requiresRecoveryId && !os.recoveredFileIds.includes(file.requiresRecoveryId)) {
    return false;
  }
  if (file.requiresSecondCycle && !isSecondCycleActive(state)) {
    return false;
  }
  if (file.requiresArcadeSecret && state.unlockedArcadeSecrets.length === 0) {
    return false;
  }
  if (file.minEpisodeIndex !== undefined && epMax < file.minEpisodeIndex) {
    return false;
  }
  return true;
}

export function getVisibleFiles(
  state: GameState,
  opts?: {
    dir?: VfsDirectory | 'ALL' | 'BOOKMARKS' | 'RECENT' | 'TRASH';
    showHidden?: boolean;
    query?: string;
    category?: string;
    sortBy?: 'name' | 'date' | 'size' | 'year';
  }
): { file: VirtualFileDef; locked: boolean; deleted: boolean; bookmarked: boolean }[] {
  const os = getSignalOsState(state);
  const clearance = computeClearanceLevel(state);
  const q = (opts?.query ?? '').trim().toLowerCase();

  let list = SIGNAL_OS_FILES.filter((f) => isFileUnlockedInStory(f, state)).filter((f) => {
    const isDel = os.deletedFiles.includes(f.id);
    if (opts?.dir === 'TRASH') return isDel;
    if (isDel) return false;
    if (f.hidden && !opts?.showHidden && opts?.dir !== '/SIGNAL_OS/.ECHO_000') return false;
    if (opts?.dir === 'BOOKMARKS') return os.bookmarkedFiles.includes(f.id);
    if (opts?.dir === 'RECENT') return os.recentFiles.includes(f.id);
    if (opts?.dir && opts.dir !== 'ALL' && opts.dir !== '/SIGNAL_OS') {
      return f.dir === opts.dir;
    }
    return true;
  });

  if (opts?.category && opts.category !== 'ALL') {
    list = list.filter((f) => f.category === opts.category);
  }

  if (q) {
    list = list.filter((f) => {
      const canRead = hasClearance(clearance, f.clearance);
      if (f.name.toLowerCase().includes(q) || f.author.toLowerCase().includes(q) || f.dir.toLowerCase().includes(q)) {
        return true;
      }
      return canRead && f.content.toLowerCase().includes(q);
    });
  }

  const mapped = list.map((file) => ({
    file,
    locked: !hasClearance(clearance, file.clearance),
    deleted: os.deletedFiles.includes(file.id),
    bookmarked: os.bookmarkedFiles.includes(file.id),
  }));

  const sortBy = opts?.sortBy ?? 'name';
  mapped.sort((a, b) => {
    if (opts?.dir === 'RECENT') {
      return os.recentFiles.indexOf(a.file.id) - os.recentFiles.indexOf(b.file.id);
    }
    if (sortBy === 'size') return b.file.sizeKb - a.file.sizeKb;
    if (sortBy === 'date') return b.file.modified.localeCompare(a.file.modified);
    if (sortBy === 'year') return a.file.year - b.file.year;
    return a.file.name.localeCompare(b.file.name);
  });

  return mapped;
}

export function resolveDirectoryPath(cwd: string, arg: string): VfsDirectory | null {
  const cleaned = arg.trim();
  if (!cleaned || cleaned === '~' || cleaned === '/') return '/SIGNAL_OS';
  if (cleaned === '..') {
    return '/SIGNAL_OS';
  }
  const upperCandidate = cleaned.startsWith('/SIGNAL_OS')
    ? cleaned
    : cleaned.startsWith('/')
    ? `/SIGNAL_OS${cleaned}`
    : cwd === '/SIGNAL_OS'
    ? `/SIGNAL_OS/${cleaned}`
    : `/SIGNAL_OS/${cleaned}`;
  const match = VFS_DIRECTORIES.find(
    (d) => d.toLowerCase() === upperCandidate.replace(/\/+$/, '').toLowerCase()
  );
  return match ?? null;
}

/* ========================= MESSAGE SERVICE ========================= */
export function getAvailableMessages(state: GameState): SignalOsMessageDef[] {
  const epMax = Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex);
  const secondCycle = isSecondCycleActive(state);
  return SIGNAL_OS_MESSAGES.filter((m) => {
    if (m.requiresSecondCycle && !secondCycle) return false;
    if (epMax < m.minEpisodeIndex) return false;
    if (m.requiresEvidenceId && !state.discoveredEvidence.includes(m.requiresEvidenceId)) return false;
    if (m.minTrust !== undefined && (state.relations[m.fromId] ?? 50) < m.minTrust) return false;
    return true;
  });
}

export function getUnreadMessageCount(state: GameState): number {
  const os = getSignalOsState(state);
  return getAvailableMessages(state).filter(
    (m) =>
      !os.readMessageIds.includes(m.id) &&
      !os.deletedMessageIds.includes(m.id) &&
      !os.archivedMessageIds.includes(m.id)
  ).length;
}

/* ========================= NETWORK SIMULATOR ========================= */
export function getVisibleNetworkNodes(state: GameState): {
  node: NetworkNodeDef;
  locked: boolean;
  scanned: boolean;
}[] {
  const os = getSignalOsState(state);
  const epMax = Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex);
  const clearance = computeClearanceLevel(state);
  const secondCycle = isSecondCycleActive(state);

  return NETWORK_NODES.filter((n) => {
    if (n.requiresSecondCycleOrLate) {
      return secondCycle || epMax >= 7 || os.unlockedSecrets.includes('ghost_ping') || state.stats.paradox >= 40;
    }
    if (n.minEpisodeIndex !== undefined && epMax < n.minEpisodeIndex) return false;
    return true;
  }).map((node) => ({
    node,
    locked: !hasClearance(clearance, node.clearance),
    scanned: os.scannedNodes.includes(node.id),
  }));
}

/* ========================= AUDIO LAB VERIFICATION ========================= */
export function checkAudioTrackSolution(
  track: AudioTrackDef,
  params: {
    reversed: boolean;
    band: AudioBand;
    channel: AudioChannel;
    noiseReduction: number;
    speed: number;
  }
): boolean {
  const sol = track.solution;
  if (sol.reverse && !params.reversed) return false;
  if (sol.band && params.band !== sol.band) return false;
  if (sol.channel && params.channel !== sol.channel) return false;
  if (sol.minNoiseReduction !== undefined && params.noiseReduction < sol.minNoiseReduction) return false;
  if (sol.speedMax !== undefined && params.speed > sol.speedMax) return false;
  return true;
}

export function getUnlockedAudioTracks(state: GameState): AudioTrackDef[] {
  const epMax = Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex);
  return AUDIO_LAB_TRACKS.filter(
    (t) => t.minEpisodeIndex === undefined || epMax >= t.minEpisodeIndex
  );
}

/* ========================= TEMPORAL LOGBOOK ========================= */
export interface TemporalLogRow {
  id: string;
  year: number;
  dateLabel: string;
  title: string;
  source: string;
  reliability: 'VERIFIED' | 'CONFLICTING' | 'ANOMALY' | 'UNRESOLVED';
  detail: string;
  conflictNote?: string;
  linkedEvidenceId?: string;
  peopleIds?: string[];
}

/**
 * Combines legitimately unlocked canonical timeline events, active contradictions,
 * discovered witness discrepancies, and logged SignalOS anomalies without leaking
 * undiscovered future chronology.
 */
export function getTemporalLogEntries(state: GameState): TemporalLogRow[] {
  const os = getSignalOsState(state);
  const rows: TemporalLogRow[] = [];

  TIMELINE_EVENTS.filter((ev) => state.unlockedTimeline.includes(ev.id)).forEach((ev) => {
    rows.push({
      id: `tl_${ev.id}`,
      year: ev.year,
      dateLabel: ev.dateLabel,
      title: ev.title,
      source: 'Case Timeline Registry',
      reliability: ev.conflictNote ? 'CONFLICTING' : ev.status === 'confirmed' ? 'VERIFIED' : 'UNRESOLVED',
      detail: ev.summary,
      conflictNote: ev.conflictNote,
      linkedEvidenceId: ev.evidenceIds[0],
      peopleIds: ev.peopleIds,
    });
  });

  CONTRADICTIONS.filter((c) => state.discoveredEvidence.includes(c.triggerEvidenceId)).forEach((c) => {
    const resolved = state.confirmedTheories.includes(c.resolvedByTheoryId);
    const ev = EVIDENCE_NODES.find((e) => e.id === c.triggerEvidenceId);
    rows.push({
      id: `ctr_${c.id}`,
      year: typeof ev?.year === 'number' ? ev.year : 1986,
      dateLabel: `${ev?.year ?? 1986} · DISCREPANCY`,
      title: c.title,
      source: 'Evidence Board Cross-Check',
      reliability: resolved ? 'VERIFIED' : 'CONFLICTING',
      detail: `${c.factA} vs. ${c.factB}`,
      conflictNote: resolved ? `Resolved: ${c.resolutionText}` : c.pressureNote,
      linkedEvidenceId: c.triggerEvidenceId,
    });
  });

  (state.discoveredContradictions ?? []).forEach((sid) => {
    const stmt = WITNESS_STATEMENTS.find((s) => s.id === sid);
    if (!stmt) return;
    rows.push({
      id: `ws_${stmt.id}`,
      year: stmt.year,
      dateLabel: `${stmt.episodeCode} · ${stmt.year}`,
      title: stmt.contradictionTitle ?? 'Witness Testimony Discrepancy',
      source: 'Character Intelligence Log',
      reliability: 'CONFLICTING',
      detail: `“${stmt.quote}”`,
      conflictNote: stmt.veracityNote,
      linkedEvidenceId: stmt.contradictsEvidenceId,
      peopleIds: [stmt.personId],
    });
  });

  os.loggedAnomalies.forEach((aid) => {
    const anom = SIGNAL_OS_ANOMALIES.find((a) => a.id === aid);
    if (!anom) return;
    rows.push({
      id: `an_${anom.id}`,
      year: anom.yearTag.includes('2052') ? 2052 : anom.yearTag.includes('1953') ? 1953 : 1986,
      dateLabel: `${anom.yearTag} · ${anom.code}`,
      title: anom.title,
      source: 'SignalOS Kernel Monitor',
      reliability: 'ANOMALY',
      detail: anom.detail,
    });
  });

  return rows.sort((a, b) => a.year - b.year || a.dateLabel.localeCompare(b.dateLabel));
}

/* ========================= SYSTEM ANOMALIES ========================= */
export function pickSignalOsAnomaly(
  state: GameState,
  lastId?: string | null
): SignalOsAnomalyDef {
  const pool = SIGNAL_OS_ANOMALIES.filter(
    (a) =>
      (a.minParadox === undefined || state.stats.paradox >= a.minParadox) &&
      a.id !== lastId
  );
  const safe = pool.length > 0 ? pool : SIGNAL_OS_ANOMALIES;
  return safe[Math.floor(Math.random() * safe.length)];
}

/* ========================= NOTIFICATIONS ========================= */
export interface SignalOsNotification {
  id: string;
  title: string;
  body: string;
  kind: 'message' | 'recovery' | 'anomaly' | 'clearance';
  targetApp: 'messages' | 'recovery' | 'timelog' | 'network' | 'files';
}

export function buildSignalOsNotifications(state: GameState): SignalOsNotification[] {
  const os = getSignalOsState(state);
  const out: SignalOsNotification[] = [];
  const unread = getUnreadMessageCount(state);
  if (unread > 0) {
    out.push({
      id: `notif_unread_${unread}`,
      title: `${unread} unread GhostMail message${unread === 1 ? '' : 's'}`,
      body: 'Open GhostMail Relay to inspect incoming transmissions and reply.',
      kind: 'message',
      targetApp: 'messages',
    });
  }
  const remRecovery = 4 - os.recoveredFileIds.length;
  if (remRecovery > 0) {
    out.push({
      id: 'notif_recovery_queue',
      title: `${remRecovery} corrupted sector${remRecovery === 1 ? '' : 's'} queued`,
      body: 'File Recovery Utility can reconstruct damaged 1953–2019 records.',
      kind: 'recovery',
      targetApp: 'recovery',
    });
  }
  if (isSecondCycleActive(state) && !os.unlockedSecrets.includes('ghost_ping')) {
    out.push({
      id: 'notif_second_cycle',
      title: 'Prior-cycle checksum detected',
      body: 'Hidden directory /SIGNAL_OS/.ECHO_000 and Ghost Node 000 are active.',
      kind: 'anomaly',
      targetApp: 'files',
    });
  }
  return out.filter((n) => !os.dismissedNotifications.includes(n.id));
}
