import {
  Timestamp,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  where,
  type DocumentData,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '../firebase';
import { OperationType, handleFirestoreError } from '../firestoreErrors';
import {
  getCountryName,
  getMacroRegion,
  isGenericRelayHub,
  resolveTimezoneHub,
  roundCoarseCoord,
  type CoarseGeoHub,
} from '../data/geoHubs';
import {
  buildGlobalRelayMapFromBeacons,
  type GlobalRelayMapData,
  type GlobalRelayNode,
  type GlobalRelayRange,
  type RelaySourceStatus,
  type RelayTimelinePoint,
  type WorldSignalBeaconInput,
} from './telemetryHistorical';

export type TelemetryEventType =
  | 'session_start'
  | 'screen_view'
  | 'episode_start'
  | 'puzzle_solved'
  | 'ending_reached'
  | 'arcade_played'
  | 'episode_share'
  | 'funnel_step'
  | 'heartbeat';

export type FunnelStepId =
  | 'landing_viewed'
  | 'hero_preview'
  | 'instant_play'
  | 'setup_opened'
  | 'first_hotspot';

type FirestoreMilestoneType =
  | 'session_start'
  | 'episode_start'
  | 'puzzle_solved'
  | 'ending_reached'
  | 'arcade_played'
  | 'episode_share'
  | 'funnel_step';

const FIRESTORE_MILESTONES = new Set<TelemetryEventType>([
  'session_start',
  'episode_start',
  'puzzle_solved',
  'ending_reached',
  'arcade_played',
  'episode_share',
  'funnel_step',
]);

const VISITOR_STORAGE_KEY = 's86_telemetry_visitor_id';
const SESSION_STORAGE_KEY = 's86_telemetry_session_id';
const GEO_SESSION_CACHE_KEY = 's86_telemetry_geo_cache_v1';
const SETTINGS_STORAGE_KEY = 'signal1986_settings_v1';
const RELAY_CACHE_KEY = 's86_global_relay_cache_v2';

export type BeaconPersistenceStatus =
  | 'not_started'
  | 'pending'
  | 'recorded'
  | 'temporarily_failed'
  | 'retry_scheduled'
  | 'disabled_by_preference';

export interface RelayDiagnosticsSnapshot {
  beaconStatus: BeaconPersistenceStatus;
  beaconRetryAttempt: number;
  pendingWrites: number;
  failedWrites: number;
  pendingBeaconId: string | null;
  lastWriteAt: string | null;
  lastWriteError: string | null;
  lastReadAt: string | null;
  lastReadError: string | null;
  archiveStatus: RelaySourceStatus;
  liveStatus: 'online' | 'unavailable' | 'unchecked';
  totalFetchedDocs: number;
  hasMoreArchive: boolean;
  paginationTruncated: boolean;
  earliestSignalAt: string | null;
  latestSignalAt: string | null;
}

const MAX_BEACON_RETRIES = 3;
const BEACON_RETRY_DELAYS_MS = [2000, 6000, 18000];

let cachedVisitorId: string | null = null;
let cachedSessionId: string | null = null;
let sessionStartSent = false;
let beaconStatus: BeaconPersistenceStatus = 'not_started';
let pendingBeaconId: string | null = null;
let pendingBeaconPayload: {
  geo: CoarseGeoHub;
  episodeId: string;
  surface: 'landing' | 'game';
} | null = null;
let inFlightBeaconPromise: Promise<boolean> | null = null;
let beaconRetryAttempt = 0;
let beaconRetryTimer: number | null = null;
let lastWriteAt: string | null = null;
let lastWriteError: string | null = null;
let failedWritesCount = 0;
let lastReadAt: string | null = null;
let lastReadError: string | null = null;
let lastArchiveStatus: RelaySourceStatus = 'empty';
let lastLiveStatus: 'online' | 'unavailable' | 'unchecked' = 'unchecked';
let lastTotalFetchedDocs = 0;
let lastHasMoreArchive = false;
let lastPaginationTruncated = false;
let lastEarliestSignalAt: string | null = null;
let lastLatestSignalAt: string | null = null;
let cachedResolvedGeo: CoarseGeoHub | null = null;
let inFlightGeoPromise: Promise<CoarseGeoHub | null> | null = null;
let shareGeoEnabled: boolean | null = null;
let onlineRetryBound = false;
const sentEpisodeStarts = new Set<string>();
const sentFunnelSteps = new Set<string>();

export interface InitialAttributionContext {
  sharedEpisodeId: string | null;
  refSource: string | null;
}

let cachedAttribution: InitialAttributionContext | null = null;

export function getInitialAttributionContext(): InitialAttributionContext {
  if (cachedAttribution) return cachedAttribution;
  if (typeof window === 'undefined') {
    cachedAttribution = { sharedEpisodeId: null, refSource: null };
    return cachedAttribution;
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const rawEp = (params.get('ep') || '').trim().toLowerCase();
    const rawRef = (params.get('ref') || params.get('utm_source') || '').trim().toLowerCase();
    const sharedEpisodeId = /^[a-z0-9_-]{3,24}$/.test(rawEp) ? rawEp : null;
    const cleanRef = rawRef.replace(/[^a-z0-9_-]/g, '').slice(0, 32);
    const refSource = cleanRef || (sharedEpisodeId ? 'share' : null);
    cachedAttribution = { sharedEpisodeId, refSource };
    return cachedAttribution;
  } catch {
    cachedAttribution = { sharedEpisodeId: null, refSource: null };
    return cachedAttribution;
  }
}

function makeRandomToken(prefix: string): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function clearBeaconRetryTimer(): void {
  if (beaconRetryTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(beaconRetryTimer);
    beaconRetryTimer = null;
  }
}

function saveSessionGeoCache(geo: CoarseGeoHub): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(GEO_SESSION_CACHE_KEY, JSON.stringify(geo));
  } catch {
    // Ignore storage quota errors
  }
}

function readSessionGeoCache(): CoarseGeoHub | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(GEO_SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CoarseGeoHub;
    if (
      !parsed ||
      typeof parsed.countryCode !== 'string' ||
      !/^[A-Z]{2}$/.test(parsed.countryCode.toUpperCase()) ||
      typeof parsed.city !== 'string' ||
      !parsed.city.trim() ||
      typeof parsed.lat !== 'number' ||
      typeof parsed.lng !== 'number'
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function clearSessionGeoCache(): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.removeItem(GEO_SESSION_CACHE_KEY);
  } catch {
    // Ignore storage errors
  }
}

function setCachedResolvedGeo(next: CoarseGeoHub): void {
  if (!cachedResolvedGeo) {
    cachedResolvedGeo = next;
    saveSessionGeoCache(next);
    return;
  }
  // Never downgrade a specific city/country hub to a generic continent relay fallback
  if (isGenericRelayHub(next) && !isGenericRelayHub(cachedResolvedGeo)) {
    return;
  }
  cachedResolvedGeo = next;
  saveSessionGeoCache(next);
}

export function setTelemetryShareGeo(enabled: boolean): void {
  shareGeoEnabled = enabled;
  if (!enabled) {
    clearBeaconRetryTimer();
    pendingBeaconPayload = null;
    cachedResolvedGeo = null;
    clearSessionGeoCache();
    if (beaconStatus !== 'recorded') {
      beaconStatus = 'disabled_by_preference';
    }
  } else if (beaconStatus === 'disabled_by_preference') {
    beaconStatus = 'not_started';
  }
}

export function isTelemetryShareGeoEnabled(): boolean {
  if (shareGeoEnabled !== null) return shareGeoEnabled;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { broadcastLocation?: boolean };
      if (typeof parsed.broadcastLocation === 'boolean') {
        shareGeoEnabled = parsed.broadcastLocation;
        return parsed.broadcastLocation;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  shareGeoEnabled = true;
  return true;
}

export function getResolvedClientGeo(): CoarseGeoHub | null {
  if (!cachedResolvedGeo && isTelemetryShareGeoEnabled()) {
    cachedResolvedGeo = readSessionGeoCache();
  }
  return cachedResolvedGeo;
}

export function getClientTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
}

let isReturningVisitorCached: boolean | null = null;

export function getTelemetryVisitorId(): string {
  if (cachedVisitorId) return cachedVisitorId;
  try {
    const existing = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      cachedVisitorId = existing;
      if (isReturningVisitorCached === null) {
        const currentSess = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
        isReturningVisitorCached = !currentSess;
      }
      return existing;
    }
    const created = makeRandomToken('vis');
    window.localStorage.setItem(VISITOR_STORAGE_KEY, created);
    cachedVisitorId = created;
    isReturningVisitorCached = false;
    return created;
  } catch {
    cachedVisitorId = makeRandomToken('vis');
    isReturningVisitorCached = false;
    return cachedVisitorId;
  }
}

export function isReturningTelemetryVisitor(): boolean {
  getTelemetryVisitorId();
  return Boolean(isReturningVisitorCached);
}

export function getTelemetrySessionId(): string {
  if (cachedSessionId) return cachedSessionId;
  try {
    const existing = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      cachedSessionId = existing;
      return existing;
    }
    const created = makeRandomToken('ses');
    window.sessionStorage.setItem(SESSION_STORAGE_KEY, created);
    cachedSessionId = created;
    return created;
  } catch {
    cachedSessionId = makeRandomToken('ses');
    return cachedSessionId;
  }
}

export function detectDeviceType(): 'mobile' | 'tablet' | 'desktop' {
  if (typeof window === 'undefined') return 'desktop';
  const w = window.innerWidth;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

export function getReferrerHost(): string {
  const attr = getInitialAttributionContext();
  if (attr.sharedEpisodeId) {
    return `share.${attr.sharedEpisodeId}`;
  }
  if (attr.refSource && attr.refSource !== 'direct') {
    return `ref.${attr.refSource}`;
  }
  if (typeof document === 'undefined' || !document.referrer) return 'direct';
  try {
    const u = new URL(document.referrer);
    if (typeof window !== 'undefined' && u.hostname === window.location.hostname) {
      return 'internal';
    }
    return u.hostname.slice(0, 100).toLowerCase() || 'direct';
  } catch {
    return 'direct';
  }
}

function sanitizeSlug(value: string | undefined, maxLen = 32): string {
  if (!value) return '';
  return value.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, maxLen);
}

function sanitizeDetail(value: string | undefined): string {
  if (!value) return '';
  return value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 110);
}

function resolveYearForEpisode(episodeId: string): 1920 | 1953 | 1986 | 2019 {
  if (episodeId.startsWith('s3e')) return 1920;
  if (episodeId.startsWith('s2e1') || episodeId.startsWith('s2e2')) return 1953;
  if (episodeId.startsWith('s2e4') || episodeId.startsWith('s2e5')) return 2019;
  return 1986;
}

function sanitizeGeoText(value: string | undefined, maxLen = 64): string {
  if (!value) return '';
  return value.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, maxLen);
}

function buildSanitizedGeoFields(geo: CoarseGeoHub | null | undefined): {
  countryCode?: string;
  countryName?: string;
  region?: string;
  city?: string;
  macroRegion?: string;
} {
  if (!geo) return {};
  const out: {
    countryCode?: string;
    countryName?: string;
    region?: string;
    city?: string;
    macroRegion?: string;
  } = {};
  const upperCc = (geo.countryCode || '').trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(upperCc)) {
    out.countryCode = upperCc;
    const cName = sanitizeGeoText(geo.countryName || getCountryName(upperCc), 64);
    if (cName) out.countryName = cName;
    const mReg = sanitizeGeoText(geo.macroRegion || getMacroRegion(upperCc), 32);
    if (mReg) out.macroRegion = mReg;
  }
  const cleanReg = sanitizeGeoText(geo.region, 64);
  if (cleanReg) out.region = cleanReg;
  const cleanCity = sanitizeGeoText(geo.city, 64);
  if (cleanCity) out.city = cleanCity;
  return out;
}

async function resolveGeoForMilestone(
  shareGeo: boolean,
  timeZone: string,
  expressPromise: Promise<CoarseGeoHub | null> | null,
): Promise<CoarseGeoHub | null> {
  if (!shareGeo) return null;
  const cached = getResolvedClientGeo();
  if (cached && !isGenericRelayHub(cached)) return cached;
  const source = expressPromise ?? inFlightGeoPromise;
  if (source) {
    try {
      const winner = await Promise.race<CoarseGeoHub | null>([
        source,
        new Promise<null>((resolve) => {
          window.setTimeout(() => resolve(null), 2200);
        }),
      ]);
      if (winner) {
        setCachedResolvedGeo(winner);
        return getResolvedClientGeo() ?? winner;
      }
    } catch {
      // Fallback cleanly to cached or timezone hub below
    }
  }
  const postRace = getResolvedClientGeo();
  if (postRace) return postRace;
  const tzFallback = timeZone ? resolveTimezoneHub(timeZone) : null;
  if (tzFallback) {
    setCachedResolvedGeo(tzFallback);
  }
  return tzFallback;
}

async function persistFirestoreMilestone(payload: {
  visitorId: string;
  sessionId: string;
  eventType: FirestoreMilestoneType;
  episodeId: string;
  detail: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
  referrerHost: string;
  cycle: number;
  surface: 'landing' | 'game';
  shareGeo: boolean;
  timeZone: string;
  expressGeoPromise: Promise<CoarseGeoHub | null> | null;
}): Promise<void> {
  const geo = await resolveGeoForMilestone(
    payload.shareGeo,
    payload.timeZone,
    payload.expressGeoPromise,
  );
  const geoFields = buildSanitizedGeoFields(geo);
  const eventId = `evt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  const path = `telemetry_events/${eventId}`;
  try {
    await setDoc(doc(db, 'telemetry_events', eventId), {
      visitorId: payload.visitorId,
      sessionId: payload.sessionId,
      eventType: payload.eventType,
      episodeId: payload.episodeId,
      detail: payload.detail,
      deviceType: payload.deviceType,
      referrerHost: payload.referrerHost,
      cycle: payload.cycle,
      surface: payload.surface,
      ...geoFields,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

function formatErrorSummary(error: unknown): string {
  if (!error) return 'Unknown error';
  if (typeof error === 'object' && error !== null) {
    const code = 'code' in error && typeof error.code === 'string' ? error.code : '';
    const message =
      'message' in error && typeof error.message === 'string' ? error.message : String(error);
    return code ? `${code}: ${message}`.slice(0, 180) : message.slice(0, 180);
  }
  return String(error).slice(0, 180);
}

function bindOnlineRetryListener(): void {
  if (onlineRetryBound || typeof window === 'undefined') return;
  onlineRetryBound = true;
  window.addEventListener('online', () => {
    if (
      pendingBeaconPayload &&
      beaconStatus !== 'recorded' &&
      beaconStatus !== 'pending' &&
      isTelemetryShareGeoEnabled()
    ) {
      void retryPendingWorldSignal();
    }
  });
}

function scheduleBeaconRetry(): void {
  if (typeof window === 'undefined') return;
  if (!isTelemetryShareGeoEnabled()) {
    beaconStatus = 'disabled_by_preference';
    pendingBeaconPayload = null;
    clearBeaconRetryTimer();
    return;
  }
  if (beaconRetryAttempt >= MAX_BEACON_RETRIES) {
    beaconStatus = 'temporarily_failed';
    return;
  }
  const delay = BEACON_RETRY_DELAYS_MS[beaconRetryAttempt] ?? BEACON_RETRY_DELAYS_MS[BEACON_RETRY_DELAYS_MS.length - 1];
  beaconRetryAttempt += 1;
  beaconStatus = 'retry_scheduled';
  clearBeaconRetryTimer();
  beaconRetryTimer = window.setTimeout(() => {
    beaconRetryTimer = null;
    if (pendingBeaconPayload && beaconStatus !== 'recorded') {
      void persistCoarseWorldSignal(
        pendingBeaconPayload.geo,
        pendingBeaconPayload.episodeId,
        pendingBeaconPayload.surface,
      );
    }
  }, delay);
}

async function persistCoarseWorldSignal(
  geo: CoarseGeoHub,
  episodeId: string,
  surface: 'landing' | 'game' = 'game',
): Promise<boolean> {
  bindOnlineRetryListener();
  if (beaconStatus === 'recorded') return true;
  if (!isTelemetryShareGeoEnabled()) {
    beaconStatus = 'disabled_by_preference';
    pendingBeaconPayload = null;
    clearBeaconRetryTimer();
    return false;
  }
  if (inFlightBeaconPromise) {
    return inFlightBeaconPromise;
  }

  // Keep a stable beacon ID across retry attempts for idempotent document writes
  if (!pendingBeaconId) {
    pendingBeaconId = `sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  }
  const signalId = pendingBeaconId;
  pendingBeaconPayload = { geo, episodeId, surface };
  clearBeaconRetryTimer();
  beaconStatus = 'pending';

  const path = `world_signals/${signalId}`;
  const cleanCode = /^[A-Z]{2}$/.test(geo.countryCode.toUpperCase())
    ? geo.countryCode.toUpperCase()
    : 'US';
  const cleanCountry = (geo.countryName || getCountryName(cleanCode)).trim().slice(0, 64);
  const cleanCity = sanitizeGeoText(geo.city || cleanCountry, 64) || cleanCountry;
  const cleanRegion = sanitizeGeoText(geo.region, 64);
  const cleanMacro = sanitizeGeoText(geo.macroRegion || getMacroRegion(cleanCode), 32);
  const safeLat = Math.max(-85, Math.min(85, roundCoarseCoord(geo.lat)));
  const safeLng = Math.max(-180, Math.min(180, roundCoarseCoord(geo.lng)));
  const safeEp = sanitizeSlug(episodeId || 's1e1', 32) || 's1e1';
  const year = resolveYearForEpisode(safeEp);

  const task = (async (): Promise<boolean> => {
    // Re-check opt-out immediately before performing the Firestore write
    if (!isTelemetryShareGeoEnabled()) {
      beaconStatus = 'disabled_by_preference';
      pendingBeaconPayload = null;
      return false;
    }
    try {
      await setDoc(doc(db, 'world_signals', signalId), {
        countryCode: cleanCode,
        countryName: cleanCountry,
        ...(cleanRegion ? { region: cleanRegion } : {}),
        ...(cleanMacro ? { macroRegion: cleanMacro } : {}),
        city: cleanCity,
        surface,
        lat: safeLat,
        lng: safeLng,
        episodeId: safeEp,
        year,
        createdAt: serverTimestamp(),
      });
      // Confirm persistence ONLY after Firestore resolves successfully
      beaconStatus = 'recorded';
      lastWriteAt = new Date().toISOString();
      lastWriteError = null;
      pendingBeaconPayload = null;
      beaconRetryAttempt = 0;
      clearBeaconRetryTimer();
      return true;
    } catch (error) {
      failedWritesCount += 1;
      lastWriteError = formatErrorSummary(error);
      beaconStatus = 'temporarily_failed';
      console.warn('[SignalNetwork] Beacon write deferred for retry:', path, lastWriteError);
      scheduleBeaconRetry();
      return false;
    } finally {
      inFlightBeaconPromise = null;
    }
  })();

  inFlightBeaconPromise = task;
  return task;
}

export function retryPendingWorldSignal(): Promise<boolean> {
  if (beaconStatus === 'recorded') return Promise.resolve(true);
  if (!isTelemetryShareGeoEnabled()) {
    beaconStatus = 'disabled_by_preference';
    return Promise.resolve(false);
  }
  const payload =
    pendingBeaconPayload ??
    (cachedResolvedGeo ? { geo: cachedResolvedGeo, episodeId: 's1e1', surface: 'game' as const } : null);
  if (!payload) return Promise.resolve(false);
  beaconRetryAttempt = 0;
  return persistCoarseWorldSignal(payload.geo, payload.episodeId, payload.surface);
}

export function getRelayDiagnosticsState(): RelayDiagnosticsSnapshot {
  return {
    beaconStatus,
    beaconRetryAttempt,
    pendingWrites: pendingBeaconPayload && beaconStatus !== 'recorded' ? 1 : 0,
    failedWrites: failedWritesCount,
    pendingBeaconId: beaconStatus === 'recorded' ? null : pendingBeaconId,
    lastWriteAt,
    lastWriteError,
    lastReadAt,
    lastReadError,
    archiveStatus: lastArchiveStatus,
    liveStatus: lastLiveStatus,
    totalFetchedDocs: lastTotalFetchedDocs,
    hasMoreArchive: lastHasMoreArchive,
    paginationTruncated: lastPaginationTruncated,
    earliestSignalAt: lastEarliestSignalAt,
    latestSignalAt: lastLatestSignalAt,
  };
}

export interface TrackOptions {
  episodeId?: string;
  detail?: string;
  cycle?: number;
  surface?: 'landing' | 'game';
}

export function trackTelemetryEvent(
  eventType: TelemetryEventType,
  options: TrackOptions = {},
): void {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  if (eventType === 'session_start') {
    if (sessionStartSent) return;
    sessionStartSent = true;
  }

  const episodeId = sanitizeSlug(options.episodeId, 32);
  if (eventType === 'episode_start') {
    const key = episodeId || 'unknown';
    if (sentEpisodeStarts.has(key)) return;
    sentEpisodeStarts.add(key);
  }

  const visitorId = getTelemetryVisitorId();
  const isReturning = isReturningTelemetryVisitor();
  const sessionId = getTelemetrySessionId();
  const deviceType = detectDeviceType();
  const referrerHost = getReferrerHost();
  const detail = sanitizeDetail(options.detail);
  const shareGeo = isTelemetryShareGeoEnabled();
  const timeZone = shareGeo ? getClientTimeZone() : '';
  const cycle =
    typeof options.cycle === 'number' && Number.isFinite(options.cycle)
      ? Math.max(1, Math.min(99, Math.floor(options.cycle)))
      : 1;
  const inferredSurface: 'landing' | 'game' =
    options.surface ??
    (detail === 'landing' ||
    (eventType === 'funnel_step' &&
      (detail.startsWith('landing_viewed') || detail.startsWith('hero_preview')))
      ? 'landing'
      : 'game');

  // 1. Send to first-party Express server (ad-blocker-proof + live active sessions + coarse IP geo)
  const geoPromise: Promise<CoarseGeoHub | null> = fetch('/api/telemetry/collect', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    keepalive: true,
    body: JSON.stringify({
      visitorId,
      sessionId,
      eventType,
      episodeId,
      detail,
      deviceType,
      referrerHost,
      cycle,
      surface: inferredSurface,
      shareGeo,
      timeZone,
      isReturning,
    }),
  })
    .then(async (res): Promise<CoarseGeoHub | null> => {
      if (!res.ok) {
        if (shareGeo) {
          const fallback = getResolvedClientGeo() ?? resolveTimezoneHub(timeZone);
          if (fallback) {
            setCachedResolvedGeo(fallback);
            if (beaconStatus !== 'recorded' && beaconStatus !== 'pending' && beaconStatus !== 'retry_scheduled') {
              void persistCoarseWorldSignal(fallback, episodeId || 's1e1', inferredSurface).catch(() => {});
            }
            return fallback;
          }
        }
        return null;
      }
      const json = (await res.json()) as { geo?: CoarseGeoHub | null };
      if (shareGeo) {
        const resolved = json.geo ?? getResolvedClientGeo() ?? resolveTimezoneHub(timeZone);
        if (resolved) {
          setCachedResolvedGeo(resolved);
          const bestGeo = getResolvedClientGeo() ?? resolved;
          if (beaconStatus !== 'recorded' && beaconStatus !== 'pending' && beaconStatus !== 'retry_scheduled') {
            void persistCoarseWorldSignal(bestGeo, episodeId || 's1e1', inferredSurface).catch(
              () => {},
            );
          }
          return bestGeo;
        }
      }
      return null;
    })
    .catch((): CoarseGeoHub | null => {
      // Offline / fallback: resolve timezone hub locally if sharing is enabled
      if (shareGeo) {
        const localHub = getResolvedClientGeo() ?? resolveTimezoneHub(timeZone);
        if (localHub) {
          setCachedResolvedGeo(localHub);
          if (beaconStatus !== 'recorded' && beaconStatus !== 'pending' && beaconStatus !== 'retry_scheduled') {
            void persistCoarseWorldSignal(localHub, episodeId || 's1e1', inferredSurface).catch(
              () => {},
            );
          }
          return localHub;
        }
      }
      return null;
    });

  if (shareGeo && (!inFlightGeoPromise || !cachedResolvedGeo)) {
    inFlightGeoPromise = geoPromise;
  }

  // 2. Persist meaningful milestones to Firestore for cross-restart cloud history
  if (FIRESTORE_MILESTONES.has(eventType)) {
    void persistFirestoreMilestone({
      visitorId,
      sessionId,
      eventType: eventType as FirestoreMilestoneType,
      episodeId,
      detail,
      deviceType,
      referrerHost,
      cycle,
      surface: inferredSurface,
      shareGeo,
      timeZone,
      expressGeoPromise: geoPromise,
    }).catch(() => {
      // Never disrupt gameplay if offline or quota-capped
    });
  }
}

export function trackFunnelStep(
  step: FunnelStepId,
  episodeId = 's1e1',
  extraDetail?: string,
  cycle = 1
): void {
  if (typeof window === 'undefined') return;
  if (sentFunnelSteps.has(step)) return;
  sentFunnelSteps.add(step);
  const attr = getInitialAttributionContext();
  const detailParts: string[] = [step];
  if (extraDetail) detailParts.push(extraDetail.replace(/:/g, '_').slice(0, 40));
  if (attr.sharedEpisodeId) detailParts.push(`ep_${attr.sharedEpisodeId}`);
  const surface: 'landing' | 'game' =
    step === 'landing_viewed' || step === 'hero_preview' ? 'landing' : 'game';
  trackTelemetryEvent('funnel_step', {
    episodeId,
    detail: detailParts.join(':'),
    cycle,
    surface,
  });
}

export type ArcadeTelemetryPayload =
  | { kind: 'sample_open'; cycle?: number }
  | { kind: 'sample_round'; reason: 'cleared' | 'static_hit' | 'skipped'; score: number; cycle?: number }
  | { kind: 'break_open'; trioId?: string; cycle?: number }
  | { kind: 'break_start'; trioId?: string; gameId: string; cycle?: number }
  | {
      kind: 'break_round';
      trioId?: string;
      gameId: string;
      endedBy: 'timer' | 'gameover' | 'skip' | 'hiscore';
      score: number;
      cycle?: number;
    }
  | { kind: 'break_trio_complete'; trioId?: string; totalScore: number; cycle?: number }
  | { kind: 'cabinet_open'; gameId: string; cycle?: number }
  | { kind: 'cabinet_round'; gameId: string; score: number; stage?: number; cycle?: number };

export function trackArcadeEvent(payload: ArcadeTelemetryPayload): void {
  if (typeof window === 'undefined') return;
  const clampScore = (n: number) =>
    Number.isFinite(n) ? Math.max(0, Math.min(9_999_999, Math.floor(n))) : 0;
  const safeTok = (raw: string | undefined, fallback: string, maxLen = 24) => {
    const clean = (raw || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, maxLen);
    return clean || fallback;
  };
  const cycle = payload.cycle ?? 1;

  switch (payload.kind) {
    case 'sample_open':
      trackTelemetryEvent('arcade_played', {
        episodeId: 'sample_runner',
        detail: 'sample_cabinet:open',
        surface: 'landing',
        cycle,
      });
      return;
    case 'sample_round':
      trackTelemetryEvent('arcade_played', {
        episodeId: 'sample_runner',
        detail: `sample_cabinet:round:${safeTok(payload.reason, 'cleared')}:${clampScore(payload.score)}`,
        surface: 'landing',
        cycle,
      });
      return;
    case 'break_open':
      trackTelemetryEvent('arcade_played', {
        episodeId: 'break_mode',
        detail: `break_mode:open:${safeTok(payload.trioId, 'default')}`,
        surface: 'landing',
        cycle,
      });
      return;
    case 'break_start': {
      const gameId = safeTok(payload.gameId, 'unknown', 20);
      trackTelemetryEvent('arcade_played', {
        episodeId: `break_${gameId}`,
        detail: `break_mode:start:${safeTok(payload.trioId, 'default')}:${gameId}`,
        surface: 'landing',
        cycle,
      });
      return;
    }
    case 'break_round': {
      const gameId = safeTok(payload.gameId, 'unknown', 20);
      trackTelemetryEvent('arcade_played', {
        episodeId: `break_${gameId}`,
        detail: `break_mode:round:${safeTok(payload.trioId, 'default')}:${gameId}:${safeTok(payload.endedBy, 'timer')}:${clampScore(payload.score)}`,
        surface: 'landing',
        cycle,
      });
      return;
    }
    case 'break_trio_complete':
      trackTelemetryEvent('arcade_played', {
        episodeId: 'break_mode',
        detail: `break_mode:trio_complete:${safeTok(payload.trioId, 'default')}:${clampScore(payload.totalScore)}`,
        surface: 'landing',
        cycle,
      });
      return;
    case 'cabinet_open': {
      const gameId = safeTok(payload.gameId, 'unknown', 20);
      trackTelemetryEvent('arcade_played', {
        episodeId: `cab_${gameId}`,
        detail: `orbit_arcade:open:${gameId}`,
        surface: 'game',
        cycle,
      });
      return;
    }
    case 'cabinet_round': {
      const gameId = safeTok(payload.gameId, 'unknown', 20);
      const stagePart =
        typeof payload.stage === 'number' && Number.isFinite(payload.stage)
          ? `:${Math.max(1, Math.min(999, Math.floor(payload.stage)))}`
          : '';
      trackTelemetryEvent('arcade_played', {
        episodeId: `cab_${gameId}`,
        detail: `orbit_arcade:round:${gameId}:${clampScore(payload.score)}${stagePart}`,
        surface: 'game',
        cycle,
      });
      return;
    }
  }
}

export type { GlobalRelayMapData, GlobalRelayNode, GlobalRelayRange, RelaySourceStatus, RelayTimelinePoint };

function saveRelayCache(data: GlobalRelayMapData): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    window.sessionStorage.setItem(RELAY_CACHE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors
  }
}

function readRelayCache(): GlobalRelayMapData | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = window.sessionStorage.getItem(RELAY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GlobalRelayMapData;
    if (!parsed || !Array.isArray(parsed.nodes)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function fetchGlobalRelayLiveOnly(): Promise<{
  expressOk: boolean;
  liveCount: number;
  nodes: GlobalRelayNode[];
}> {
  try {
    const res = await fetch('/api/network/map', { cache: 'no-store' });
    if (!res.ok) {
      lastLiveStatus = 'unavailable';
      return { expressOk: false, liveCount: 0, nodes: [] };
    }
    const payload = (await res.json()) as {
      liveCount: number;
      nodes: GlobalRelayNode[];
    };
    lastLiveStatus = 'online';
    return {
      expressOk: true,
      liveCount: payload.liveCount || 0,
      nodes: payload.nodes || [],
    };
  } catch {
    lastLiveStatus = 'unavailable';
    return { expressOk: false, liveCount: 0, nodes: [] };
  }
}

export async function fetchGlobalRelayMap(options?: {
  range?: GlobalRelayRange;
  docLimit?: number;
  pageSize?: number;
  maxPages?: number;
  allowCacheFallback?: boolean;
}): Promise<GlobalRelayMapData> {
  const range = options?.range ?? 'all';
  const maxDocs = Math.max(100, Math.min(4000, options?.docLimit ?? 2000));
  const pageSize = Math.max(100, Math.min(500, options?.pageSize ?? 500));
  const maxPages = Math.max(1, Math.min(8, options?.maxPages ?? Math.ceil(maxDocs / pageSize)));
  const allowCacheFallback = options?.allowCacheFallback ?? true;
  const nowMs = Date.now();
  let expressOk = false;
  let cloudOk = false;
  let archiveError: string | null = null;
  let hasMoreArchive = false;
  let expressLiveCount = 0;
  let expressNodes: GlobalRelayNode[] = [];

  // 1. Fetch live + rolling 24h clusters from Express first-party backend
  const liveRes = await fetchGlobalRelayLiveOnly();
  expressOk = liveRes.expressOk;
  expressLiveCount = liveRes.liveCount;
  expressNodes = liveRes.nodes;

  // 2. Fetch immutable world_signals beacons from Firestore with cursor-based pagination
  const beacons: WorldSignalBeaconInput[] = [];
  if (range !== 'live') {
    try {
      const sinceMs =
        range === '24h'
          ? nowMs - 24 * 60 * 60 * 1000
          : range === '7d'
          ? nowMs - 7 * 24 * 60 * 60 * 1000
          : range === '30d'
          ? nowMs - 30 * 24 * 60 * 60 * 1000
          : 0;

      let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
      for (let pageIdx = 0; pageIdx < maxPages; pageIdx += 1) {
        const remaining = maxDocs - beacons.length;
        if (remaining <= 0) {
          hasMoreArchive = true;
          break;
        }
        const batchSize = Math.min(pageSize, remaining);
        const constraints: QueryConstraint[] = [
          ...(sinceMs > 0 ? [where('createdAt', '>=', Timestamp.fromMillis(sinceMs))] : []),
          orderBy('createdAt', 'desc'),
          ...(cursor ? [startAfter(cursor)] : []),
          limit(batchSize),
        ];
        const q = query(collection(db, 'world_signals'), ...constraints);
        const snap = await getDocs(q);
        cloudOk = true;

        snap.forEach((docSnap) => {
          const d = docSnap.data() as {
            countryCode?: string;
            countryName?: string;
            region?: string;
            city?: string;
            lat?: number;
            lng?: number;
            episodeId?: string;
            createdAt?: { toMillis?: () => number };
          };
          const createdAtMs = d.createdAt?.toMillis?.();
          beacons.push({
            countryCode: d.countryCode,
            countryName: d.countryName,
            region: d.region,
            city: d.city,
            lat: d.lat,
            lng: d.lng,
            episodeId: d.episodeId,
            createdAtMs: typeof createdAtMs === 'number' && Number.isFinite(createdAtMs) ? createdAtMs : nowMs,
          });
        });

        if (snap.docs.length < batchSize) {
          hasMoreArchive = false;
          break;
        }
        cursor = snap.docs[snap.docs.length - 1] ?? null;
        if (pageIdx === maxPages - 1 || beacons.length >= maxDocs) {
          hasMoreArchive = true;
        }
      }
      lastReadAt = new Date().toISOString();
      lastReadError = null;
    } catch (error) {
      archiveError = formatErrorSummary(error);
      lastReadError = archiveError;
      console.warn('[SignalNetwork] Archive read unavailable:', archiveError);
    }
  } else {
    // Live-only mode intentionally skips historical archive read
    cloudOk = true;
  }

  let result = buildGlobalRelayMapFromBeacons({
    expressNodes,
    expressLiveCount,
    beacons,
    expressOk,
    cloudOk,
    archiveError,
    hasMoreArchive,
    range,
    nowMs,
  });

  if (!cloudOk && allowCacheFallback) {
    const cached = readRelayCache();
    if (cached && cached.nodes.length > 0) {
      result = {
        ...cached,
        liveCount: expressOk ? expressLiveCount : 0,
        sourceStatus: 'cached',
        archiveError: archiveError || 'Archive unavailable; showing last cached snapshot.',
        range,
      };
    }
  } else if (cloudOk && range === 'all' && result.nodes.length > 0) {
    saveRelayCache(result);
  }

  lastArchiveStatus = result.sourceStatus;
  lastTotalFetchedDocs = result.totalFetchedBeacons;
  lastHasMoreArchive = result.hasMoreArchive;
  lastPaginationTruncated = result.truncated;
  lastEarliestSignalAt = result.earliestSeenAt ?? null;
  lastLatestSignalAt = result.latestSeenAt ?? null;

  return result;
}

