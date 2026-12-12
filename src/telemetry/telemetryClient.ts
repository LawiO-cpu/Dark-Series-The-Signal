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
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { OperationType, handleFirestoreError } from '../firestoreErrors';
import {
  getCountryName,
  getMacroRegion,
  resolveTimezoneHub,
  roundCoarseCoord,
  type CoarseGeoHub,
} from '../data/geoHubs';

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
const SETTINGS_STORAGE_KEY = 'signal1986_settings_v1';

let cachedVisitorId: string | null = null;
let cachedSessionId: string | null = null;
let sessionStartSent = false;
let worldSignalSent = false;
let cachedResolvedGeo: CoarseGeoHub | null = null;
let inFlightGeoPromise: Promise<CoarseGeoHub | null> | null = null;
let shareGeoEnabled: boolean | null = null;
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

export function setTelemetryShareGeo(enabled: boolean): void {
  shareGeoEnabled = enabled;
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
  if (cachedResolvedGeo) return cachedResolvedGeo;
  const source = expressPromise ?? inFlightGeoPromise;
  if (source) {
    try {
      const winner = await Promise.race<CoarseGeoHub | null>([
        source,
        new Promise<null>((resolve) => {
          window.setTimeout(() => resolve(null), 900);
        }),
      ]);
      if (winner) return winner;
    } catch {
      // Fallback cleanly to timezone hub below
    }
  }
  if (cachedResolvedGeo) return cachedResolvedGeo;
  return timeZone ? resolveTimezoneHub(timeZone) : null;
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

async function persistCoarseWorldSignal(
  geo: CoarseGeoHub,
  episodeId: string,
  surface: 'landing' | 'game' = 'game',
): Promise<void> {
  if (worldSignalSent) return;
  worldSignalSent = true;
  const signalId = `sig_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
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
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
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
      if (!res.ok) return null;
      const json = (await res.json()) as { geo?: CoarseGeoHub | null };
      if (shareGeo && json.geo) {
        cachedResolvedGeo = json.geo;
        if (!worldSignalSent) {
          void persistCoarseWorldSignal(json.geo, episodeId || 's1e1', inferredSurface).catch(
            () => {},
          );
        }
        return json.geo;
      }
      return null;
    })
    .catch((): CoarseGeoHub | null => {
      // Offline / fallback: resolve timezone hub locally if sharing is enabled
      if (shareGeo) {
        const localHub = resolveTimezoneHub(timeZone);
        if (localHub) {
          cachedResolvedGeo = localHub;
          if (!worldSignalSent) {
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

export interface GlobalRelayNode {
  id: string;
  countryCode: string;
  countryName: string;
  region?: string;
  city: string;
  lat: number;
  lng: number;
  liveCount: number;
  recentCount: number;
  topEpisode: string;
  lastSeenAt: string;
}

export interface GlobalRelayMapData {
  generatedAt: string;
  liveCount: number;
  recentCount: number;
  countriesCount: number;
  nodes: GlobalRelayNode[];
  source: 'hybrid' | 'express' | 'cloud';
}

function makeClientBucketId(countryCode: string, city: string, lat: number, lng: number): string {
  const safeCity = city.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'hub';
  return `${countryCode}_${safeCity}_${roundCoarseCoord(lat).toFixed(1)}_${roundCoarseCoord(lng).toFixed(1)}`;
}

export async function fetchGlobalRelayMap(): Promise<GlobalRelayMapData> {
  const merged = new Map<string, GlobalRelayNode>();
  let expressOk = false;
  let cloudOk = false;
  let expressLiveCount = 0;

  // 1. Fetch live + recent 24h clusters from Express first-party backend
  try {
    const res = await fetch('/api/network/map', { cache: 'no-store' });
    if (res.ok) {
      const payload = (await res.json()) as {
        generatedAt: string;
        liveCount: number;
        recentCount: number;
        countriesCount: number;
        nodes: GlobalRelayNode[];
      };
      expressOk = true;
      expressLiveCount = payload.liveCount || 0;
      for (const n of payload.nodes || []) {
        merged.set(n.id, { ...n });
      }
    }
  } catch {
    // Express unavailable (e.g. offline mode)
  }

  // 2. Merge recent 24h immutable beacons from Firestore (survives Cloud Run cold restarts)
  try {
    const since = Timestamp.fromMillis(Date.now() - 24 * 60 * 60 * 1000);
    const q = query(
      collection(db, 'world_signals'),
      where('createdAt', '>=', since),
      orderBy('createdAt', 'desc'),
      limit(120),
    );
    const snap = await getDocs(q);
    cloudOk = true;
    const cloudBucketCounts = new Map<string, { count: number; lastMs: number; ep: string }>();

    snap.forEach((docSnap) => {
      const d = docSnap.data() as {
        countryCode?: string;
        countryName?: string;
        city?: string;
        lat?: number;
        lng?: number;
        episodeId?: string;
        createdAt?: { toMillis?: () => number };
      };
      if (!d.countryCode || !d.city || typeof d.lat !== 'number' || typeof d.lng !== 'number') return;
      const lat = roundCoarseCoord(d.lat);
      const lng = roundCoarseCoord(d.lng);
      const id = makeClientBucketId(d.countryCode, d.city, lat, lng);
      const createdMs = d.createdAt?.toMillis?.() ?? Date.now();
      const prev = cloudBucketCounts.get(id);
      if (prev) {
        prev.count += 1;
        if (createdMs > prev.lastMs) {
          prev.lastMs = createdMs;
          prev.ep = d.episodeId || prev.ep;
        }
      } else {
        cloudBucketCounts.set(id, { count: 1, lastMs: createdMs, ep: d.episodeId || 's1e1' });
      }

      if (!merged.has(id)) {
        merged.set(id, {
          id,
          countryCode: d.countryCode,
          countryName: d.countryName || getCountryName(d.countryCode),
          city: d.city,
          lat,
          lng,
          liveCount: 0,
          recentCount: 1,
          topEpisode: d.episodeId || 's1e1',
          lastSeenAt: new Date(createdMs).toISOString(),
        });
      }
    });

    for (const [id, info] of cloudBucketCounts.entries()) {
      const existing = merged.get(id);
      if (existing) {
        existing.recentCount = Math.max(existing.recentCount, info.count, existing.liveCount);
        const existingMs = Date.parse(existing.lastSeenAt) || 0;
        if (info.lastMs > existingMs) {
          existing.lastSeenAt = new Date(info.lastMs).toISOString();
          existing.topEpisode = info.ep;
        }
      }
    }
  } catch {
    // Firestore query may fail offline or if composite index is building; fall back cleanly to Express
  }

  const nodes = Array.from(merged.values())
    .sort((a, b) => b.liveCount - a.liveCount || b.recentCount - a.recentCount)
    .slice(0, 180);

  const countries = new Set(nodes.map((n) => n.countryCode));
  const recentTotal = nodes.reduce((acc, n) => acc + n.recentCount, 0);
  const liveTotal = Math.max(expressLiveCount, nodes.reduce((acc, n) => acc + n.liveCount, 0));

  return {
    generatedAt: new Date().toISOString(),
    liveCount: liveTotal,
    recentCount: recentTotal,
    countriesCount: countries.size,
    nodes,
    source: expressOk && cloudOk ? 'hybrid' : expressOk ? 'express' : 'cloud',
  };
}
