import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import geoip from 'geoip-lite';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type Auth } from 'firebase-admin/auth';
import {
  formatGeoLocationLine,
  formatRegionKey,
  getCountryName,
  getMacroRegion,
  isGenericRelayHub,
  resolveReadableRegion,
  resolveTimezoneHub,
  roundCoarseCoord,
  type CoarseGeoHub,
} from './src/data/geoHubs.ts';
import {
  applyArcadeTelemetryEvent,
  createEmptyArcadeBreakdown,
  resetArcadeBreakdown,
} from './src/telemetry/arcadeTelemetry.ts';

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const ROOT_DIR = import.meta.dirname;
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');
const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'schizoidlawi@gmail.com').trim().toLowerCase();

const ALLOWED_EVENTS = new Set([
  'session_start',
  'screen_view',
  'episode_start',
  'puzzle_solved',
  'ending_reached',
  'arcade_played',
  'episode_share',
  'funnel_step',
  'heartbeat',
]);
const ALLOWED_DEVICES = new Set(['mobile', 'tablet', 'desktop']);
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{8,64}$/;
const SAFE_SLUG_RE = /^[a-zA-Z0-9_-]{0,48}$/;

interface FirebaseAppletConfig {
  projectId?: string;
}

function initFirebaseAdminAuth(): Auth | null {
  try {
    const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    if (!parsed.projectId || parsed.projectId === 'remixed-project-id') {
      return null;
    }
    const adminApp = getApps().length
      ? getApp()
      : initializeApp({ projectId: parsed.projectId });
    return getAuth(adminApp);
  } catch {
    return null;
  }
}

const adminAuth = initFirebaseAdminAuth();

interface ActiveSession {
  sessionId: string;
  visitorId: string;
  currentScreen: string;
  surface: 'landing' | 'game';
  currentEpisode: string;
  deviceType: string;
  browser: string;
  os: string;
  referrerHost: string;
  cycle: number;
  startedAt: number;
  lastSeenAt: number;
  eventsCount: number;
  geo: CoarseGeoHub | null;
}

interface RecentGeoBucket {
  id: string;
  countryCode: string;
  countryName: string;
  region?: string;
  city: string;
  lat: number;
  lng: number;
  recentSessionLastSeen: Map<string, number>;
  episodeCounts: Record<string, number>;
  firstSeenAt: number;
  lastSeenAt: number;
}

interface LiveEventEntry {
  id: string;
  timestamp: string;
  visitorId: string;
  sessionId: string;
  eventType: string;
  episodeId: string;
  detail: string;
  deviceType: string;
  browser: string;
  os: string;
  referrerHost: string;
  cycle: number;
  surface: 'landing' | 'game';
  geoLabel?: string;
}

type GeoResolutionSource = 'edge_header' | 'ip_geoip' | 'timezone_hub' | 'unlocated';

interface SessionEngagementRecord {
  sessionId: string;
  visitorId: string;
  isReturning: boolean;
  channel: string;
  deviceType: string;
  startedAt: number;
  lastSeenAt: number;
  eventsCount: number;
  visitedEpisodes: Set<string>;
  funnelSteps: Set<string>;
  puzzlesSolvedCount: number;
  assistSolvesCount: number;
  endingsCount: number;
  sharesCount: number;
  arcadeCount: number;
  geo: CoarseGeoHub | null;
  geoSource: GeoResolutionSource;
  sessionGeoCounted: boolean;
  sessionGeoCountedKey?: {
    countryName: string;
    regionKey: string;
    cityKey: string;
    macroKey: string;
    geoSource: GeoResolutionSource;
  };
  visitedLanding: boolean;
  landingVisitCounted: boolean;
  landingGeoCounted: boolean;
  landingGeoCountedKey?: {
    countryName: string;
    regionKey: string;
    cityKey: string;
    macroKey: string;
  };
  startedPlayFromLanding: boolean;
  landingRegionKey: string;
  landingCountryName: string;
}

interface HourlyBucket {
  hourKey: string; // YYYY-MM-DDTHH
  label: string;   // HH:00
  sessions: number;
  events: number;
  puzzles: number;
}

interface DailyStat {
  date: string;
  httpHits: number;
  sessions: number;
  puzzlesSolved: number;
  endingsReached: number;
}

const SERVER_STARTED_AT = Date.now();
const MAX_RECENT_EVENTS = 160;
const MAX_ACTIVE_SESSIONS = 2000;
const MAX_SESSION_RECORDS = 1500;
const SESSION_TTL_MS = 90_000;
const GEO_RECENT_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_GEO_BUCKETS = 450;
const MAX_UNIQUE_TRACKED = 20_000;

let totalHttpPageHits = 0;
let totalLandingVisitsSinceBoot = 0;
let directSolveCount = 0;
let assistSolveCount = 0;
let totalShares = 0;
const uniqueVisitorIds = new Set<string>();
const seenReturningVisitorIds = new Set<string>();
const activeSessions = new Map<string, ActiveSession>();
const sessionRecords = new Map<string, SessionEngagementRecord>();
const recentGeoBuckets = new Map<string, RecentGeoBucket>();
const recentEvents: LiveEventEntry[] = [];
const eventCounts: Record<string, number> = {};
const episodeStarts: Record<string, number> = {};
const puzzlesSolved: Record<string, number> = {};
const endingsReached: Record<string, number> = {};
const screenViews: Record<string, number> = {};
const arcadePlayed: Record<string, number> = {};
const arcadeBreakdown = createEmptyArcadeBreakdown();
const deviceCounts: Record<string, number> = {};
const browserCounts: Record<string, number> = {};
const osCounts: Record<string, number> = {};
const referrerCounts: Record<string, number> = {};
const channelCounts: Record<string, number> = {};
const countryCounts: Record<string, number> = {};
const regionCounts: Record<string, number> = {};
const cityCounts: Record<string, number> = {};
const macroRegionCounts: Record<string, number> = {};
const geoSourceCounts: Record<GeoResolutionSource, number> = {
  edge_header: 0,
  ip_geoip: 0,
  timezone_hub: 0,
  unlocated: 0,
};
const landingCountryCounts: Record<string, number> = {};
const landingRegionCounts: Record<string, number> = {};
const landingCityCounts: Record<string, number> = {};
const landingMacroRegionCounts: Record<string, number> = {};
const landingRegionConversions = new Map<string, { label: string; visits: number; plays: number }>();
const landingCountryConversions = new Map<string, { label: string; visits: number; plays: number }>();
const sharesByEpisode: Record<string, number> = {};
const shareMethodCounts: Record<string, number> = {};
const sharedEpReferrals: Record<string, number> = {};
const cycleCounts: Record<string, number> = {};
const hourlyStats = new Map<string, HourlyBucket>();
const dailyStats = new Map<string, DailyStat>();

// Sliding-window rate limiter per coarse bucket for public ingest routes
const rateWindows = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(bucketKey: string, limitPerMin = 120): boolean {
  const now = Date.now();
  if (rateWindows.size > 5000) {
    for (const [k, v] of rateWindows.entries()) {
      if (v.resetAt <= now) rateWindows.delete(k);
    }
  }
  const existing = rateWindows.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    rateWindows.set(bucketKey, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (existing.count >= limitPerMin) return false;
  existing.count += 1;
  return true;
}

function getTodayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getHourKey(ts = Date.now()): { hourKey: string; label: string } {
  const iso = new Date(ts).toISOString();
  const hourKey = iso.slice(0, 13);
  const label = `${iso.slice(11, 13)}:00`;
  return { hourKey, label };
}

function ensureHourlyStat(ts = Date.now()): HourlyBucket {
  const { hourKey, label } = getHourKey(ts);
  let entry = hourlyStats.get(hourKey);
  if (!entry) {
    if (hourlyStats.size >= 72) {
      const oldestKey = hourlyStats.keys().next().value;
      if (oldestKey) hourlyStats.delete(oldestKey);
    }
    entry = { hourKey, label, sessions: 0, events: 0, puzzles: 0 };
    hourlyStats.set(hourKey, entry);
  }
  return entry;
}

function classifyChannel(referrerHost: string): string {
  const host = (referrerHost || 'direct').toLowerCase();
  if (host === 'direct' || !host) return 'Direct';
  if (host === 'internal') return 'Internal';
  if (host.startsWith('share.')) return 'Shared Invite';
  if (host.startsWith('ref.')) {
    const tag = host.slice(4);
    if (/(^x$|twitter|reddit|instagram|fb|facebook|tiktok|threads|discord|whatsapp|wa)/.test(tag)) {
      return 'Social Media';
    }
    return tag === 'share' ? 'Shared Invite' : 'Referral';
  }
  if (/(google\.|bing\.com|duckduckgo\.|yahoo\.|search\.|ecosia\.|yandex\.|baidu\.)/.test(host)) {
    return 'Organic Search';
  }
  if (/(twitter\.com|x\.com|t\.co|reddit\.com|instagram\.com|facebook\.com|l\.instagram|fb\.|tiktok\.com|threads\.net|discord\.com|discord\.gg|youtube\.com|youtu\.be|linkedin\.com)/.test(host)) {
    return 'Social Media';
  }
  return 'Referral';
}

interface FunnelMetricsBucket {
  landingViewed: number;
  heroPreview: number;
  instantPlay: number;
  setupOpened: number;
  episode1Started: number;
  firstHotspot: number;
  puzzle1Solved: number;
  episode2Started: number;
}

function summarizeFunnel(records: SessionEngagementRecord[]): FunnelMetricsBucket {
  const out: FunnelMetricsBucket = {
    landingViewed: 0,
    heroPreview: 0,
    instantPlay: 0,
    setupOpened: 0,
    episode1Started: 0,
    firstHotspot: 0,
    puzzle1Solved: 0,
    episode2Started: 0,
  };
  for (const r of records) {
    if (r.funnelSteps.has('landing_viewed')) out.landingViewed += 1;
    if (r.funnelSteps.has('hero_preview')) out.heroPreview += 1;
    if (r.funnelSteps.has('instant_play')) out.instantPlay += 1;
    if (r.funnelSteps.has('setup_opened')) out.setupOpened += 1;
    if (r.funnelSteps.has('episode1_started')) out.episode1Started += 1;
    if (r.funnelSteps.has('first_hotspot')) out.firstHotspot += 1;
    if (r.funnelSteps.has('puzzle1_solved')) out.puzzle1Solved += 1;
    if (r.funnelSteps.has('episode2_started')) out.episode2Started += 1;
  }
  return out;
}

function ensureDailyStat(dateKey: string): DailyStat {
  let entry = dailyStats.get(dateKey);
  if (!entry) {
    if (dailyStats.size >= 365) {
      const oldestKey = dailyStats.keys().next().value;
      if (oldestKey) dailyStats.delete(oldestKey);
    }
    entry = { date: dateKey, httpHits: 0, sessions: 0, puzzlesSolved: 0, endingsReached: 0 };
    dailyStats.set(dateKey, entry);
  }
  return entry;
}

function incrementCounter(map: Record<string, number>, key: string, maxKeys = 120): void {
  if (!key) return;
  if (!(key in map) && Object.keys(map).length >= maxKeys) return;
  map[key] = (map[key] || 0) + 1;
}

function decrementCounter(map: Record<string, number>, key: string): void {
  if (!key || !(key in map)) return;
  const next = (map[key] || 0) - 1;
  if (next <= 0) delete map[key];
  else map[key] = next;
}

function parseUserAgent(uaRaw: string | undefined): {
  isBot: boolean;
  browser: string;
  os: string;
  deviceType: 'mobile' | 'tablet' | 'desktop';
} {
  const ua = (uaRaw || '').slice(0, 320);
  const lower = ua.toLowerCase();
  const isBot = /bot|crawler|spider|headless|curl|wget|python-requests|googlehc|uptime/i.test(lower);

  let browser = 'Other';
  if (lower.includes('edg/')) browser = 'Edge';
  else if (lower.includes('opr/') || lower.includes('opera')) browser = 'Opera';
  else if (lower.includes('firefox/')) browser = 'Firefox';
  else if (lower.includes('chrome/') && !lower.includes('edg/')) browser = 'Chrome';
  else if (lower.includes('safari/') && !lower.includes('chrome/')) browser = 'Safari';

  let os = 'Other';
  if (lower.includes('iphone') || lower.includes('ipad') || lower.includes('ios')) os = 'iOS';
  else if (lower.includes('android')) os = 'Android';
  else if (lower.includes('windows')) os = 'Windows';
  else if (lower.includes('mac os') || lower.includes('macintosh')) os = 'macOS';
  else if (lower.includes('linux')) os = 'Linux';

  let deviceType: 'mobile' | 'tablet' | 'desktop' = 'desktop';
  if (lower.includes('ipad') || lower.includes('tablet')) deviceType = 'tablet';
  else if (lower.includes('mobile') || lower.includes('iphone') || lower.includes('android')) deviceType = 'mobile';

  return { isBot, browser, os, deviceType };
}

function sanitizeReferrerHost(rawRef: unknown, fallbackHeader?: string): string {
  const candidate = typeof rawRef === 'string' && rawRef.trim() ? rawRef.trim() : fallbackHeader || '';
  if (!candidate) return 'direct';
  if (/^[a-zA-Z0-9.-]{1,100}$/.test(candidate)) {
    return candidate.toLowerCase();
  }
  try {
    const u = new URL(candidate);
    return u.hostname.slice(0, 100).toLowerCase() || 'direct';
  } catch {
    return 'direct';
  }
}

function sanitizeShortText(value: unknown, maxLen = 96): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001f\u007f<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

function pruneExpiredSessions(now = Date.now()): void {
  for (const [sid, session] of activeSessions.entries()) {
    if (now - session.lastSeenAt > SESSION_TTL_MS) {
      activeSessions.delete(sid);
    }
  }
  for (const [bucketId, bucket] of recentGeoBuckets.entries()) {
    for (const [sid, seenAt] of bucket.recentSessionLastSeen.entries()) {
      if (now - seenAt > GEO_RECENT_TTL_MS) {
        bucket.recentSessionLastSeen.delete(sid);
      }
    }
    if (bucket.recentSessionLastSeen.size === 0 || now - bucket.lastSeenAt > GEO_RECENT_TTL_MS) {
      recentGeoBuckets.delete(bucketId);
    }
  }
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/, '').trim();
  if (!normalized || normalized === '::1' || normalized === '127.0.0.1' || normalized === '0.0.0.0') {
    return true;
  }
  if (
    normalized.startsWith('10.') ||
    normalized.startsWith('192.168.') ||
    normalized.startsWith('fc') ||
    normalized.startsWith('fd') ||
    normalized.startsWith('fe80:')
  ) {
    return true;
  }
  const octets = normalized.split('.');
  if (octets.length === 4 && octets[0] === '172') {
    const second = Number(octets[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function extractClientIpTransient(req: Request): string {
  const candidates: string[] = [];
  const headerKeys = ['cf-connecting-ip', 'true-client-ip', 'fastly-client-ip', 'x-real-ip', 'x-forwarded-for'];
  for (const key of headerKeys) {
    const val = req.headers[key];
    if (typeof val === 'string' && val.trim()) {
      const parts = val.split(',').map((p) => p.trim()).filter(Boolean);
      candidates.push(...parts);
    }
  }
  const firstPublic = candidates.find((p) => !isPrivateOrLoopbackIp(p));
  if (firstPublic) return firstPublic.replace(/^::ffff:/, '');
  const reqIp = (req.ip || '').replace(/^::ffff:/, '').trim();
  return reqIp;
}

function readEdgeHeader(req: Request, key: string): string {
  const raw = req.headers[key];
  return typeof raw === 'string' ? raw.trim() : '';
}

function safeDecodeHeaderCity(raw: string): string {
  if (!raw) return '';
  try {
    return sanitizeShortText(decodeURIComponent(raw), 48);
  } catch {
    return sanitizeShortText(raw, 48);
  }
}

function resolveEdgeGeoHeaders(req: Request, tzHubFallback: CoarseGeoHub | null): {
  partialCountry?: string;
  partialRegion?: string;
  partialCity?: string;
  fullGeo: CoarseGeoHub | null;
} {
  // Check App Engine, Cloudflare, Vercel, and generic proxy/LB geo headers
  const gaeCountry = readEdgeHeader(req, 'x-appengine-country').toUpperCase();
  const gaeLatLng = readEdgeHeader(req, 'x-appengine-citylatlong');
  const gaeCity = safeDecodeHeaderCity(readEdgeHeader(req, 'x-appengine-city'));
  const gaeRegion = safeDecodeHeaderCity(readEdgeHeader(req, 'x-appengine-region'));

  const cfCountry = readEdgeHeader(req, 'cf-ipcountry').toUpperCase();
  const cfLat = Number(readEdgeHeader(req, 'cf-iplatitude'));
  const cfLng = Number(readEdgeHeader(req, 'cf-iplongitude'));
  const cfCity = safeDecodeHeaderCity(readEdgeHeader(req, 'cf-ipcity'));
  const cfRegion = safeDecodeHeaderCity(readEdgeHeader(req, 'cf-region'));

  const vcCountry = readEdgeHeader(req, 'x-vercel-ip-country').toUpperCase();
  const vcLat = Number(readEdgeHeader(req, 'x-vercel-ip-latitude'));
  const vcLng = Number(readEdgeHeader(req, 'x-vercel-ip-longitude'));
  const vcCity = safeDecodeHeaderCity(readEdgeHeader(req, 'x-vercel-ip-city'));
  const vcRegion = safeDecodeHeaderCity(readEdgeHeader(req, 'x-vercel-ip-country-region'));

  const genCountry = (readEdgeHeader(req, 'x-client-geo-country') || readEdgeHeader(req, 'x-geo-country')).toUpperCase();
  const genCity = safeDecodeHeaderCity(readEdgeHeader(req, 'x-client-geo-city') || readEdgeHeader(req, 'x-geo-city'));
  const genRegion = safeDecodeHeaderCity(readEdgeHeader(req, 'x-client-geo-region') || readEdgeHeader(req, 'x-geo-region'));

  const pickValidCc = (cc: string): string => (/^[A-Z]{2}$/.test(cc) && cc !== 'ZZ' && cc !== 'XX' && cc !== 'T1' ? cc : '');

  const buildFromCoords = (cc: string, city: string, region: string, lat: number, lng: number): CoarseGeoHub | null => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -85 || lat > 85 || lng < -180 || lng > 180) {
      return null;
    }
    const cleanCity = city || tzHubFallback?.city || getCountryName(cc);
    return {
      countryCode: cc,
      countryName: getCountryName(cc),
      region: resolveReadableRegion(region, cc, tzHubFallback?.region, cleanCity),
      macroRegion: getMacroRegion(cc),
      city: cleanCity,
      lat: roundCoarseCoord(lat),
      lng: roundCoarseCoord(lng),
    };
  };

  if (pickValidCc(gaeCountry) && gaeLatLng.includes(',')) {
    const [latStr, lngStr] = gaeLatLng.split(',');
    const built = buildFromCoords(gaeCountry, gaeCity, gaeRegion, Number(latStr), Number(lngStr));
    if (built) return { fullGeo: built };
  }
  if (pickValidCc(cfCountry) && Number.isFinite(cfLat) && Number.isFinite(cfLng)) {
    const built = buildFromCoords(cfCountry, cfCity, cfRegion, cfLat, cfLng);
    if (built) return { fullGeo: built };
  }
  if (pickValidCc(vcCountry) && Number.isFinite(vcLat) && Number.isFinite(vcLng)) {
    const built = buildFromCoords(vcCountry, vcCity, vcRegion, vcLat, vcLng);
    if (built) return { fullGeo: built };
  }

  return {
    partialCountry: pickValidCc(gaeCountry) || pickValidCc(cfCountry) || pickValidCc(vcCountry) || pickValidCc(genCountry) || undefined,
    partialRegion: gaeRegion || cfRegion || vcRegion || genRegion || undefined,
    partialCity: gaeCity || cfCity || vcCity || genCity || undefined,
    fullGeo: null,
  };
}

function resolveCoarseGeoTransient(
  req: Request,
  bodyTimeZone: unknown,
): { geo: CoarseGeoHub | null; source: GeoResolutionSource } {
  const tzHubFallback = resolveTimezoneHub(typeof bodyTimeZone === 'string' ? bodyTimeZone : null);

  // 1. Platform / CDN edge geo headers (zero latency, coarse)
  const edge = resolveEdgeGeoHeaders(req, tzHubFallback);
  if (edge.fullGeo) {
    return { geo: edge.fullGeo, source: 'edge_header' };
  }

  // 2. Offline MaxMind GeoLite2 lookup on transient public IP (IP is discarded immediately)
  const ip = extractClientIpTransient(req);
  if (ip && !isPrivateOrLoopbackIp(ip)) {
    try {
      const hit = geoip.lookup(ip);
      if (hit && hit.country && Array.isArray(hit.ll) && hit.ll.length === 2) {
        const [rawLat, rawLng] = hit.ll;
        if (Number.isFinite(rawLat) && Number.isFinite(rawLng)) {
          const code = (edge.partialCountry || hit.country).toUpperCase();
          const tzHub = hit.timezone ? resolveTimezoneHub(hit.timezone) : tzHubFallback;
          const cleanCity =
            edge.partialCity || sanitizeShortText(hit.city, 48) || tzHub?.city || getCountryName(code);
          return {
            geo: {
              countryCode: code,
              countryName: getCountryName(code),
              region: resolveReadableRegion(
                edge.partialRegion || hit.region,
                code,
                tzHub?.region,
                cleanCity,
              ),
              macroRegion: getMacroRegion(code),
              city: cleanCity,
              lat: roundCoarseCoord(rawLat),
              lng: roundCoarseCoord(rawLng),
            },
            source: 'ip_geoip',
          };
        }
      }
    } catch {
      // Fall through to partial edge header or timezone fallback
    }
  }

  // 3. Preserve partial edge header country/region/city even when lat/lng header is omitted
  if (edge.partialCountry) {
    const cc = edge.partialCountry;
    const sameCountryTz = tzHubFallback && tzHubFallback.countryCode === cc ? tzHubFallback : null;
    const cleanCity = edge.partialCity || sameCountryTz?.city || getCountryName(cc);
    return {
      geo: {
        countryCode: cc,
        countryName: getCountryName(cc),
        region: resolveReadableRegion(edge.partialRegion, cc, sameCountryTz?.region, cleanCity),
        macroRegion: getMacroRegion(cc),
        city: cleanCity,
        lat: roundCoarseCoord(sameCountryTz?.lat ?? 0),
        lng: roundCoarseCoord(sameCountryTz?.lng ?? 0),
      },
      source: 'edge_header',
    };
  }

  // 4. Coarse IANA timezone fallback (privacy-safe, zero GPS, works behind local/private proxies)
  if (tzHubFallback) {
    return { geo: tzHubFallback, source: 'timezone_hub' };
  }
  return { geo: null, source: 'unlocated' };
}

function makeGeoBucketId(geo: CoarseGeoHub): string {
  const safeCity = geo.city.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'hub';
  return `${geo.countryCode}_${safeCity}_${geo.lat.toFixed(1)}_${geo.lng.toFixed(1)}`;
}

function maskVisitorId(id: string): string {
  if (id.length <= 10) return id;
  return `${id.slice(0, 6)}...${id.slice(-4)}`;
}

async function requireOwner(req: Request, res: Response, next: NextFunction): Promise<void> {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');

  if (!adminAuth) {
    res.status(503).json({ error: 'Firebase authentication is not configured on this server.' });
    return;
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Owner authentication required.' });
    return;
  }

  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = (decoded.email || '').trim().toLowerCase();
    if (!decoded.email_verified || email !== OWNER_EMAIL) {
      res.status(403).json({ error: 'Forbidden: personal owner access only.' });
      return;
    }
    (req as Request & { ownerUser?: { uid: string; email: string } }).ownerUser = {
      uid: decoded.uid,
      email,
    };
    next();
  } catch {
    res.status(401).json({ error: 'Authentication token expired or invalid.' });
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  // First-party HTTP page hit counter (ad-blocker-proof)
  app.use((req, _res, next) => {
    if (
      req.method === 'GET' &&
      !req.path.startsWith('/api/') &&
      !req.path.startsWith('/@') &&
      !req.path.startsWith('/src/') &&
      !req.path.startsWith('/node_modules/') &&
      !req.path.includes('.')
    ) {
      const ua = parseUserAgent(req.headers['user-agent']);
      if (!ua.isBot) {
        totalHttpPageHits += 1;
        const today = ensureDailyStat(getTodayKey());
        today.httpHits += 1;
      }
    }
    next();
  });

  // Public minimal health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'signal-1986-express', uptimeSec: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000) });
  });

  // Public first-party telemetry endpoint
  app.post('/api/telemetry/collect', (req, res) => {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      res.status(400).json({ error: 'Invalid telemetry payload.' });
      return;
    }

    const visitorId = typeof body.visitorId === 'string' ? body.visitorId.trim() : '';
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const eventType = typeof body.eventType === 'string' ? body.eventType.trim() : '';

    if (!SAFE_ID_RE.test(visitorId) || !SAFE_ID_RE.test(sessionId) || !ALLOWED_EVENTS.has(eventType)) {
      res.status(400).json({ error: 'Malformed telemetry identifiers or event type.' });
      return;
    }

    if (!checkRateLimit(`collect:${sessionId}`, 140)) {
      res.status(429).json({ error: 'Rate limit exceeded.' });
      return;
    }

    const ua = parseUserAgent(req.headers['user-agent']);
    const deviceType =
      typeof body.deviceType === 'string' && ALLOWED_DEVICES.has(body.deviceType)
        ? body.deviceType
        : ua.deviceType;
    const episodeId =
      typeof body.episodeId === 'string' && SAFE_SLUG_RE.test(body.episodeId)
        ? body.episodeId
        : '';
    const detail = sanitizeShortText(body.detail, 96);
    const referrerHost = sanitizeReferrerHost(body.referrerHost, req.headers.referer);
    const cycleNum =
      typeof body.cycle === 'number' && Number.isFinite(body.cycle)
        ? Math.max(1, Math.min(99, Math.floor(body.cycle)))
        : 1;
    const shareGeo = body.shareGeo !== false;
    const geoLookup = shareGeo
      ? resolveCoarseGeoTransient(req, body.timeZone)
      : { geo: null, source: 'unlocated' as GeoResolutionSource };
    const resolvedGeo = geoLookup.geo;
    const resolvedGeoSource = geoLookup.source;

    const now = Date.now();
    pruneExpiredSessions(now);

    const priorBootVisitor = uniqueVisitorIds.has(visitorId);
    const clientReturning = body.isReturning === true;
    const isReturningSession = priorBootVisitor || clientReturning;
    if (uniqueVisitorIds.size < MAX_UNIQUE_TRACKED) {
      uniqueVisitorIds.add(visitorId);
    }
    if (isReturningSession && seenReturningVisitorIds.size < MAX_UNIQUE_TRACKED) {
      seenReturningVisitorIds.add(visitorId);
    }

    const channel = classifyChannel(referrerHost);

    const rawSurface =
      body.surface === 'landing' || body.surface === 'game' ? body.surface : undefined;
    const isLandingFunnel =
      eventType === 'funnel_step' &&
      (detail.startsWith('landing_viewed') || detail.startsWith('hero_preview'));
    const surface: 'landing' | 'game' =
      rawSurface || (isLandingFunnel ? 'landing' : 'game');

    let session = activeSessions.get(sessionId);
    if (!session) {
      if (activeSessions.size >= MAX_ACTIVE_SESSIONS) {
        const oldestSid = activeSessions.keys().next().value;
        if (oldestSid) activeSessions.delete(oldestSid);
      }
      session = {
        sessionId,
        visitorId,
        currentScreen: detail || 'landing',
        surface,
        currentEpisode: episodeId || 's1e1',
        deviceType,
        browser: ua.browser,
        os: ua.os,
        referrerHost,
        cycle: cycleNum,
        startedAt: now,
        lastSeenAt: now,
        eventsCount: 0,
        geo: resolvedGeo,
      };
      activeSessions.set(sessionId, session);
    }

    let engagementRec = sessionRecords.get(sessionId);
    if (!engagementRec) {
      if (sessionRecords.size >= MAX_SESSION_RECORDS) {
        const oldestSid = sessionRecords.keys().next().value;
        if (oldestSid) sessionRecords.delete(oldestSid);
      }
      engagementRec = {
        sessionId,
        visitorId,
        isReturning: isReturningSession,
        channel,
        deviceType,
        startedAt: now,
        lastSeenAt: now,
        eventsCount: 0,
        visitedEpisodes: new Set<string>(),
        funnelSteps: new Set<string>(),
        puzzlesSolvedCount: 0,
        assistSolvesCount: 0,
        endingsCount: 0,
        sharesCount: 0,
        arcadeCount: 0,
        geo: resolvedGeo,
        geoSource: resolvedGeoSource,
        sessionGeoCounted: false,
        visitedLanding: false,
        landingVisitCounted: false,
        landingGeoCounted: false,
        startedPlayFromLanding: false,
        landingRegionKey: '',
        landingCountryName: '',
      };
      sessionRecords.set(sessionId, engagementRec);
    }

    const geoQualityScore = (geo: CoarseGeoHub | null, src: GeoResolutionSource): number => {
      if (!geo) return 0;
      const base: Record<GeoResolutionSource, number> = {
        unlocated: 0,
        timezone_hub: 10,
        ip_geoip: 20,
        edge_header: 30,
      };
      return base[src] + (isGenericRelayHub(geo) ? 0 : 5) + (geo.city ? 2 : 0);
    };

    session.lastSeenAt = now;
    session.eventsCount += 1;
    session.cycle = cycleNum;
    if (!shareGeo) {
      session.geo = null;
      engagementRec.geo = null;
    } else if (
      resolvedGeo &&
      (!engagementRec.geo ||
        geoQualityScore(resolvedGeo, resolvedGeoSource) >=
          geoQualityScore(engagementRec.geo, engagementRec.geoSource))
    ) {
      session.geo = resolvedGeo;
      engagementRec.geo = resolvedGeo;
      engagementRec.geoSource = resolvedGeoSource;
    } else if (engagementRec.geo) {
      session.geo = engagementRec.geo;
    }
    if (episodeId) session.currentEpisode = episodeId;
    if (eventType === 'screen_view' && detail) {
      session.currentScreen = detail;
      session.surface = detail === 'landing' ? 'landing' : 'game';
    } else if (rawSurface) {
      session.surface = rawSurface;
    }

    engagementRec.lastSeenAt = now;
    if (episodeId) engagementRec.visitedEpisodes.add(episodeId);

    const syncSessionGeoCounters = (geo: CoarseGeoHub | null) => {
      if (!geo) return;
      const nextKey = {
        countryName: geo.countryName,
        regionKey: formatRegionKey(geo),
        cityKey: geo.city ? `${geo.city}, ${geo.countryCode}` : '',
        macroKey: geo.macroRegion || getMacroRegion(geo.countryCode),
        geoSource: engagementRec.geoSource,
      };
      const prev = engagementRec.sessionGeoCountedKey;
      if (
        prev &&
        prev.countryName === nextKey.countryName &&
        prev.regionKey === nextKey.regionKey &&
        prev.cityKey === nextKey.cityKey &&
        prev.macroKey === nextKey.macroKey &&
        prev.geoSource === nextKey.geoSource
      ) {
        return;
      }
      if (prev) {
        decrementCounter(countryCounts, prev.countryName);
        decrementCounter(regionCounts, prev.regionKey);
        decrementCounter(macroRegionCounts, prev.macroKey);
        if (prev.cityKey) decrementCounter(cityCounts, prev.cityKey);
        if (geoSourceCounts[prev.geoSource] > 0) geoSourceCounts[prev.geoSource] -= 1;
      }
      engagementRec.sessionGeoCounted = true;
      engagementRec.sessionGeoCountedKey = nextKey;
      incrementCounter(countryCounts, nextKey.countryName, 250);
      incrementCounter(regionCounts, nextKey.regionKey, 400);
      incrementCounter(macroRegionCounts, nextKey.macroKey, 24);
      if (nextKey.cityKey) {
        incrementCounter(cityCounts, nextKey.cityKey, 400);
      }
      geoSourceCounts[nextKey.geoSource] = (geoSourceCounts[nextKey.geoSource] || 0) + 1;
    };

    const syncLandingVisitGeoCounters = (geo: CoarseGeoHub | null) => {
      if (!geo) return;
      const nextKey = {
        countryName: geo.countryName,
        regionKey: formatRegionKey(geo),
        cityKey: geo.city ? `${geo.city}, ${geo.countryCode}` : '',
        macroKey: geo.macroRegion || getMacroRegion(geo.countryCode),
      };
      const prev = engagementRec.landingGeoCountedKey;
      if (
        prev &&
        prev.countryName === nextKey.countryName &&
        prev.regionKey === nextKey.regionKey &&
        prev.cityKey === nextKey.cityKey &&
        prev.macroKey === nextKey.macroKey
      ) {
        return;
      }
      if (prev) {
        decrementCounter(landingCountryCounts, prev.countryName);
        decrementCounter(landingRegionCounts, prev.regionKey);
        decrementCounter(landingMacroRegionCounts, prev.macroKey);
        if (prev.cityKey) decrementCounter(landingCityCounts, prev.cityKey);
        const prevRegConv = landingRegionConversions.get(prev.regionKey);
        if (prevRegConv) {
          prevRegConv.visits = Math.max(0, prevRegConv.visits - 1);
          if (engagementRec.startedPlayFromLanding) {
            prevRegConv.plays = Math.max(0, prevRegConv.plays - 1);
          }
          if (prevRegConv.visits === 0) landingRegionConversions.delete(prev.regionKey);
        }
        const prevCtyConv = landingCountryConversions.get(prev.countryName);
        if (prevCtyConv) {
          prevCtyConv.visits = Math.max(0, prevCtyConv.visits - 1);
          if (engagementRec.startedPlayFromLanding) {
            prevCtyConv.plays = Math.max(0, prevCtyConv.plays - 1);
          }
          if (prevCtyConv.visits === 0) landingCountryConversions.delete(prev.countryName);
        }
      }
      engagementRec.landingGeoCounted = true;
      engagementRec.landingGeoCountedKey = nextKey;
      engagementRec.landingRegionKey = nextKey.regionKey;
      engagementRec.landingCountryName = nextKey.countryName;
      incrementCounter(landingCountryCounts, nextKey.countryName, 250);
      incrementCounter(landingRegionCounts, nextKey.regionKey, 400);
      incrementCounter(landingMacroRegionCounts, nextKey.macroKey, 24);
      if (nextKey.cityKey) {
        incrementCounter(landingCityCounts, nextKey.cityKey, 400);
      }
      const regConv = landingRegionConversions.get(nextKey.regionKey) ?? {
        label: nextKey.regionKey,
        visits: 0,
        plays: 0,
      };
      regConv.visits += 1;
      if (engagementRec.startedPlayFromLanding) regConv.plays += 1;
      landingRegionConversions.set(nextKey.regionKey, regConv);

      const ctyConv = landingCountryConversions.get(nextKey.countryName) ?? {
        label: nextKey.countryName,
        visits: 0,
        plays: 0,
      };
      ctyConv.visits += 1;
      if (engagementRec.startedPlayFromLanding) ctyConv.plays += 1;
      landingCountryConversions.set(nextKey.countryName, ctyConv);
    };

    if (shareGeo && session.geo) {
      // Backfill & upgrade session geo counters whenever quality improves (never stuck on fallback)
      syncSessionGeoCounters(session.geo);
      if (engagementRec.visitedLanding) {
        syncLandingVisitGeoCounters(session.geo);
      }
      const bucketId = makeGeoBucketId(session.geo);
      let bucket = recentGeoBuckets.get(bucketId);
      if (!bucket) {
        if (recentGeoBuckets.size >= MAX_GEO_BUCKETS) {
          const oldestKey = recentGeoBuckets.keys().next().value;
          if (oldestKey) recentGeoBuckets.delete(oldestKey);
        }
        bucket = {
          id: bucketId,
          countryCode: session.geo.countryCode,
          countryName: session.geo.countryName,
          region: session.geo.region,
          city: session.geo.city,
          lat: session.geo.lat,
          lng: session.geo.lng,
          recentSessionLastSeen: new Map<string, number>(),
          episodeCounts: {},
          firstSeenAt: now,
          lastSeenAt: now,
        };
        recentGeoBuckets.set(bucketId, bucket);
      }
      bucket.lastSeenAt = now;
      if (bucket.firstSeenAt > now) bucket.firstSeenAt = now;
      if (bucket.recentSessionLastSeen.has(sessionId) || bucket.recentSessionLastSeen.size < 500) {
        bucket.recentSessionLastSeen.set(sessionId, now);
      }
      if (episodeId) {
        incrementCounter(bucket.episodeCounts, episodeId, 24);
      }
    }

    if (eventType !== 'heartbeat') {
      engagementRec.eventsCount += 1;
      incrementCounter(eventCounts, eventType);
      const today = ensureDailyStat(getTodayKey());
      const hourBucket = ensureHourlyStat(now);
      hourBucket.events += 1;

      const recordSessionGeoOnce = (geo: CoarseGeoHub | null) => {
        syncSessionGeoCounters(geo);
      };

      const recordLandingVisitGeo = (geo: CoarseGeoHub | null) => {
        engagementRec.visitedLanding = true;
        if (!engagementRec.landingVisitCounted) {
          engagementRec.landingVisitCounted = true;
          totalLandingVisitsSinceBoot += 1;
        }
        syncLandingVisitGeoCounters(geo);
      };

      const markPlayFromLanding = () => {
        if (!engagementRec.visitedLanding || engagementRec.startedPlayFromLanding) return;
        engagementRec.startedPlayFromLanding = true;
        if (engagementRec.landingRegionKey) {
          const cur = landingRegionConversions.get(engagementRec.landingRegionKey);
          if (cur) cur.plays += 1;
        }
        if (engagementRec.landingCountryName) {
          const cur = landingCountryConversions.get(engagementRec.landingCountryName);
          if (cur) cur.plays += 1;
        }
      };

      if (eventType === 'session_start') {
        today.sessions += 1;
        hourBucket.sessions += 1;
        incrementCounter(deviceCounts, deviceType);
        incrementCounter(browserCounts, ua.browser);
        incrementCounter(osCounts, ua.os);
        incrementCounter(referrerCounts, referrerHost);
        incrementCounter(channelCounts, channel);
        if (referrerHost.startsWith('share.')) {
          const sharedEp = referrerHost.slice(6).slice(0, 24);
          if (sharedEp) incrementCounter(sharedEpReferrals, sharedEp, 32);
        }
        incrementCounter(cycleCounts, cycleNum > 1 ? `Cycle ${cycleNum}` : 'Cycle 1');
        recordSessionGeoOnce(session.geo);
        if (surface === 'landing') {
          recordLandingVisitGeo(session.geo);
        }
      } else if (eventType === 'screen_view' && detail) {
        incrementCounter(screenViews, detail);
        if (detail === 'landing') {
          recordLandingVisitGeo(session.geo);
        }
      } else if (eventType === 'funnel_step' && detail) {
        const stepId = detail.split(':')[0] || '';
        if (
          stepId === 'landing_viewed' ||
          stepId === 'hero_preview' ||
          stepId === 'instant_play' ||
          stepId === 'setup_opened' ||
          stepId === 'first_hotspot'
        ) {
          engagementRec.funnelSteps.add(stepId);
        }
        if (stepId === 'landing_viewed') {
          recordLandingVisitGeo(session.geo);
        } else if (stepId === 'instant_play' || stepId === 'setup_opened') {
          markPlayFromLanding();
        }
      } else if (eventType === 'episode_start' && episodeId) {
        incrementCounter(episodeStarts, episodeId);
        if (episodeId === 's1e1') {
          engagementRec.funnelSteps.add('episode1_started');
        } else if (/^s(1e[2-5]|[23]e[1-5])$/.test(episodeId)) {
          engagementRec.funnelSteps.add('episode2_started');
        }
        markPlayFromLanding();
      } else if (eventType === 'puzzle_solved' && detail) {
        today.puzzlesSolved += 1;
        hourBucket.puzzles += 1;
        incrementCounter(puzzlesSolved, detail);
        if (episodeId === 's1e1' || detail.startsWith('p1_') || detail.startsWith('s1e1')) {
          engagementRec.funnelSteps.add('puzzle1_solved');
        }
        if (detail.includes('_skip')) {
          assistSolveCount += 1;
          engagementRec.assistSolvesCount += 1;
        } else {
          directSolveCount += 1;
        }
        engagementRec.puzzlesSolvedCount += 1;
      } else if (eventType === 'ending_reached' && detail) {
        today.endingsReached += 1;
        incrementCounter(endingsReached, detail);
        engagementRec.endingsCount += 1;
      } else if (eventType === 'arcade_played' && episodeId) {
        incrementCounter(arcadePlayed, episodeId);
        applyArcadeTelemetryEvent(arcadeBreakdown, episodeId, detail);
        engagementRec.arcadeCount += 1;
      } else if (eventType === 'episode_share') {
        totalShares += 1;
        engagementRec.sharesCount += 1;
        if (episodeId) incrementCounter(sharesByEpisode, episodeId, 24);
        const methodKey = detail.split(':')[0] || 'share';
        incrementCounter(shareMethodCounts, methodKey, 24);
      }

      recentEvents.unshift({
        id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date(now).toISOString(),
        visitorId: maskVisitorId(visitorId),
        sessionId: maskVisitorId(sessionId),
        eventType,
        episodeId,
        detail,
        deviceType,
        browser: ua.browser,
        os: ua.os,
        referrerHost,
        cycle: cycleNum,
        surface,
        geoLabel: session.geo ? formatGeoLocationLine(session.geo) : undefined,
      });
      if (recentEvents.length > MAX_RECENT_EVENTS) {
        recentEvents.length = MAX_RECENT_EVENTS;
      }
    }

    res.status(202).json({
      ok: true,
      geo: shareGeo ? session.geo : null,
    });
  });

  // Public anonymized global relay map endpoint (zero PII, coarse city/region hubs only)
  app.get('/api/network/map', (req, res) => {
    if (!checkRateLimit(`netmap:${req.headers['accept-language']?.slice(0, 16) || 'global'}`, 180)) {
      res.status(429).json({ error: 'Too many map requests.' });
      return;
    }

    const now = Date.now();
    pruneExpiredSessions(now);

    const nodeMap = new Map<
      string,
      {
        id: string;
        countryCode: string;
        countryName: string;
        region?: string;
        city: string;
        lat: number;
        lng: number;
        liveCount: number;
        recentCount: number;
        episodeCounts: Record<string, number>;
        firstSeenAtMs: number;
        lastSeenAtMs: number;
      }
    >();

    for (const bucket of recentGeoBuckets.values()) {
      nodeMap.set(bucket.id, {
        id: bucket.id,
        countryCode: bucket.countryCode,
        countryName: bucket.countryName,
        region: bucket.region,
        city: bucket.city,
        lat: bucket.lat,
        lng: bucket.lng,
        liveCount: 0,
        recentCount: bucket.recentSessionLastSeen.size,
        episodeCounts: { ...bucket.episodeCounts },
        firstSeenAtMs: bucket.firstSeenAt,
        lastSeenAtMs: bucket.lastSeenAt,
      });
    }

    for (const session of activeSessions.values()) {
      if (!session.geo) continue;
      const id = makeGeoBucketId(session.geo);
      let node = nodeMap.get(id);
      if (!node) {
        node = {
          id,
          countryCode: session.geo.countryCode,
          countryName: session.geo.countryName,
          region: session.geo.region,
          city: session.geo.city,
          lat: session.geo.lat,
          lng: session.geo.lng,
          liveCount: 0,
          recentCount: 0,
          episodeCounts: {},
          firstSeenAtMs: session.startedAt || session.lastSeenAt,
          lastSeenAtMs: session.lastSeenAt,
        };
        nodeMap.set(id, node);
      } else {
        if (!node.region && session.geo.region) {
          node.region = session.geo.region;
        }
        node.firstSeenAtMs = Math.min(node.firstSeenAtMs, session.startedAt || session.lastSeenAt);
      }
      node.liveCount += 1;
      node.recentCount = Math.max(node.recentCount, node.liveCount);
      node.lastSeenAtMs = Math.max(node.lastSeenAtMs, session.lastSeenAt);
      if (session.currentEpisode) {
        node.episodeCounts[session.currentEpisode] = (node.episodeCounts[session.currentEpisode] || 0) + 1;
      }
    }

    const countries = new Set<string>();
    let liveTotal = 0;
    let recentTotal = 0;

    const allSorted = Array.from(nodeMap.values())
      .map((n) => {
        countries.add(n.countryCode);
        liveTotal += n.liveCount;
        recentTotal += n.recentCount;
        const topEpEntry = Object.entries(n.episodeCounts).sort((a, b) => b[1] - a[1])[0];
        return {
          id: n.id,
          countryCode: n.countryCode,
          countryName: n.countryName,
          region: resolveReadableRegion(n.region, n.countryCode, undefined, n.city),
          city: n.city,
          lat: n.lat,
          lng: n.lng,
          liveCount: n.liveCount,
          recentCount: n.recentCount,
          historicalCount: Math.max(n.recentCount, n.liveCount),
          topEpisode: topEpEntry?.[0] || 's1e1',
          firstSeenAt: new Date(n.firstSeenAtMs).toISOString(),
          lastSeenAt: new Date(n.lastSeenAtMs).toISOString(),
        };
      })
      .sort((a, b) => b.liveCount - a.liveCount || b.recentCount - a.recentCount);

    const maxExpressNodes = 450;
    const nodes = allSorted.slice(0, maxExpressNodes);

    res.setHeader('Cache-Control', 'no-store, max-age=0');
    res.json({
      generatedAt: new Date(now).toISOString(),
      serverStartedAt: new Date(SERVER_STARTED_AT).toISOString(),
      liveCount: liveTotal,
      recentCount: recentTotal,
      countriesCount: countries.size,
      totalBuckets: allSorted.length,
      displayedBuckets: nodes.length,
      truncated: allSorted.length > nodes.length,
      nodes,
    });
  });

  // Owner-only: verify identity
  app.get('/api/owner/verify', requireOwner, (req, res) => {
    const ownerUser = (req as Request & { ownerUser?: { uid: string; email: string } }).ownerUser;
    res.json({
      authorized: true,
      email: ownerUser?.email || OWNER_EMAIL,
      uid: ownerUser?.uid || '',
      serverStartedAt: new Date(SERVER_STARTED_AT).toISOString(),
      uptimeSec: Math.floor((Date.now() - SERVER_STARTED_AT) / 1000),
    });
  });

  // Owner-only: full Express server telemetry dashboard payload
  app.get('/api/owner/stats', requireOwner, (_req, res) => {
    const now = Date.now();
    pruneExpiredSessions(now);

    const liveSessions = Array.from(activeSessions.values())
      .sort((a, b) => b.lastSeenAt - a.lastSeenAt)
      .slice(0, 100)
      .map((s) => ({
        sessionId: maskVisitorId(s.sessionId),
        visitorId: maskVisitorId(s.visitorId),
        currentScreen: s.currentScreen,
        surface: s.surface,
        currentEpisode: s.currentEpisode,
        deviceType: s.deviceType,
        browser: s.browser,
        os: s.os,
        referrerHost: s.referrerHost,
        cycle: s.cycle,
        idleSec: Math.max(0, Math.round((now - s.lastSeenAt) / 1000)),
        durationSec: Math.max(0, Math.round((now - s.startedAt) / 1000)),
        eventsCount: s.eventsCount,
        city: s.geo?.city || '',
        region: s.geo?.region || '',
        countryCode: s.geo?.countryCode || '',
        countryName: s.geo?.countryName || '',
        macroRegion: s.geo?.macroRegion || '',
      }));

    const records = Array.from(sessionRecords.values());
    const totalTrackedSessions = Math.max(records.length, eventCounts.session_start || 0);
    const durationsSec = records
      .map((r) => Math.max(0, Math.round((r.lastSeenAt - r.startedAt) / 1000)))
      .sort((a, b) => a - b);
    const avgSessionDurationSec =
      durationsSec.length > 0
        ? Math.round(durationsSec.reduce((acc, s) => acc + s, 0) / durationsSec.length)
        : 0;
    const medianSessionDurationSec =
      durationsSec.length > 0
        ? durationsSec[Math.floor(durationsSec.length / 2)]
        : 0;

    let engagedCount = 0;
    let bounceCount = 0;
    let totalEventsAcrossSessions = 0;
    let totalEpisodesAcrossSessions = 0;
    let sessionsWithEnding = 0;
    let returningSessionCount = 0;

    for (const r of records) {
      const durSec = (r.lastSeenAt - r.startedAt) / 1000;
      const isEngaged =
        durSec >= 30 ||
        r.visitedEpisodes.size >= 2 ||
        r.puzzlesSolvedCount >= 1 ||
        r.endingsCount >= 1 ||
        r.sharesCount >= 1 ||
        r.arcadeCount >= 1;
      if (isEngaged) engagedCount += 1;
      else if (r.eventsCount <= 2 && durSec < 15) bounceCount += 1;

      if (r.isReturning) returningSessionCount += 1;
      if (r.endingsCount > 0) sessionsWithEnding += 1;
      totalEventsAcrossSessions += r.eventsCount;
      totalEpisodesAcrossSessions += r.visitedEpisodes.size;
    }

    const denom = Math.max(1, records.length);
    const returningVisitorsCount = seenReturningVisitorIds.size;
    const newVisitorsCount = Math.max(0, uniqueVisitorIds.size - returningVisitorsCount);
    const totalPuzzleAll = directSolveCount + assistSolveCount;

    // Build chronological last 24h hourly strip
    const hourly24h: HourlyBucket[] = [];
    for (let i = 23; i >= 0; i -= 1) {
      const slotTs = now - i * 3600_000;
      const { hourKey, label } = getHourKey(slotTs);
      const found = hourlyStats.get(hourKey);
      hourly24h.push(
        found ? { ...found } : { hourKey, label, sessions: 0, events: 0, puzzles: 0 }
      );
    }

    const acquisitionFunnel = {
      all: summarizeFunnel(records),
      byChannel: {
        shared: summarizeFunnel(records.filter((r) => r.channel === 'Shared Invite')),
        direct: summarizeFunnel(records.filter((r) => r.channel === 'Direct')),
        socialOrReferral: summarizeFunnel(
          records.filter((r) => r.channel === 'Social Media' || r.channel === 'Referral' || r.channel === 'Organic Search')
        ),
      },
      byDevice: {
        mobile: summarizeFunnel(records.filter((r) => r.deviceType === 'mobile')),
        desktop: summarizeFunnel(records.filter((r) => r.deviceType === 'desktop')),
        tablet: summarizeFunnel(records.filter((r) => r.deviceType === 'tablet')),
      },
    };

    const formatConversionList = (m: Map<string, { label: string; visits: number; plays: number }>) =>
      Array.from(m.values())
        .sort((a, b) => b.visits - a.visits || b.plays - a.plays)
        .slice(0, 12)
        .map((row) => ({
          label: row.label,
          visits: row.visits,
          plays: row.plays,
          convertPct: row.visits > 0 ? Math.min(100, Math.round((row.plays / row.visits) * 1000) / 10) : 0,
        }));

    const locatedSessionsCount = records.filter((r) => Boolean(r.geo)).length;
    const unlocatedSessionsCount = Math.max(0, records.length - locatedSessionsCount);
    const geoCoveragePct = records.length
      ? Math.round((locatedSessionsCount / records.length) * 1000) / 10
      : 0;
    const currentGeoSources: Record<GeoResolutionSource, number> = {
      ...geoSourceCounts,
      unlocated: unlocatedSessionsCount,
    };

    // Reconcile recentGeoBuckets so any hub visible on /api/network/map is guaranteed in /api/owner/stats
    const reconciledCountries: Record<string, number> = { ...countryCounts };
    const reconciledRegions: Record<string, number> = { ...regionCounts };
    const reconciledCities: Record<string, number> = { ...cityCounts };
    const reconciledMacros: Record<string, number> = { ...macroRegionCounts };
    for (const bucket of recentGeoBuckets.values()) {
      const weight = Math.max(1, bucket.recentSessionLastSeen.size);
      const cc = (bucket.countryCode || '').toUpperCase();
      const cName = bucket.countryName || getCountryName(cc);
      const regLabel = resolveReadableRegion(bucket.region, cc, undefined, bucket.city);
      const regKey = formatRegionKey({ region: regLabel, countryCode: cc, countryName: cName, city: bucket.city });
      const macroKey = getMacroRegion(cc);
      reconciledCountries[cName] = Math.max(reconciledCountries[cName] || 0, weight);
      reconciledRegions[regKey] = Math.max(reconciledRegions[regKey] || 0, weight);
      reconciledMacros[macroKey] = Math.max(reconciledMacros[macroKey] || 0, weight);
      if (bucket.city) {
        const cityKey = cc ? `${bucket.city}, ${cc}` : bucket.city;
        reconciledCities[cityKey] = Math.max(reconciledCities[cityKey] || 0, weight);
      }
    }

    res.json({
      serverStartedAt: new Date(SERVER_STARTED_AT).toISOString(),
      uptimeSec: Math.floor((now - SERVER_STARTED_AT) / 1000),
      activeNow: activeSessions.size,
      totalHttpPageHits,
      uniqueVisitorsSinceBoot: uniqueVisitorIds.size,
      eventCounts,
      episodeStarts,
      puzzlesSolved,
      endingsReached,
      screenViews,
      arcadePlayed,
      arcadeBreakdown,
      deviceCounts,
      browserCounts,
      osCounts,
      referrerCounts,
      channelCounts,
      countryCounts: reconciledCountries,
      regionCounts: reconciledRegions,
      cityCounts: reconciledCities,
      macroRegionCounts: reconciledMacros,
      geoResolution: {
        locatedSessionsCount,
        unlocatedSessionsCount,
        geoCoveragePct,
        sources: currentGeoSources,
      },
      landingGeo: {
        totalLandingVisits: Math.max(
          totalLandingVisitsSinceBoot,
          records.filter((r) => r.visitedLanding).length,
        ),
        countries: landingCountryCounts,
        regions: landingRegionCounts,
        cities: landingCityCounts,
        macroRegions: landingMacroRegionCounts,
        conversionByRegion: formatConversionList(landingRegionConversions),
        conversionByCountry: formatConversionList(landingCountryConversions),
      },
      sharesByEpisode,
      shareMethodCounts,
      sharedEpReferrals,
      acquisitionFunnel,
      cycleCounts,
      hourly24h,
      gaSummary: {
        totalSessionsSinceBoot: totalTrackedSessions,
        newVisitorsCount,
        returningVisitorsCount,
        returningSessionRatePct: records.length
          ? Math.round((returningSessionCount / denom) * 1000) / 10
          : 0,
        engagedSessionsCount: engagedCount,
        engagementRatePct: records.length ? Math.round((engagedCount / denom) * 1000) / 10 : 0,
        bounceRatePct: records.length ? Math.round((bounceCount / denom) * 1000) / 10 : 0,
        avgSessionDurationSec,
        medianSessionDurationSec,
        eventsPerSession: records.length
          ? Math.round((totalEventsAcrossSessions / denom) * 10) / 10
          : 0,
        episodesPerSession: records.length
          ? Math.round((totalEpisodesAcrossSessions / denom) * 10) / 10
          : 0,
        directSolveCount,
        assistSolveCount,
        directSolveRatePct: totalPuzzleAll
          ? Math.round((directSolveCount / totalPuzzleAll) * 1000) / 10
          : 100,
        totalShares,
        endingConversionPct: records.length
          ? Math.round((sessionsWithEnding / denom) * 1000) / 10
          : 0,
      },
      daily: Array.from(dailyStats.values()),
      liveSessions,
      recentEvents,
    });
  });

  // Owner-only: reset in-memory Express live buffer
  app.post('/api/owner/reset', requireOwner, (_req, res) => {
    totalHttpPageHits = 0;
    totalLandingVisitsSinceBoot = 0;
    directSolveCount = 0;
    assistSolveCount = 0;
    totalShares = 0;
    geoSourceCounts.edge_header = 0;
    geoSourceCounts.ip_geoip = 0;
    geoSourceCounts.timezone_hub = 0;
    geoSourceCounts.unlocated = 0;
    uniqueVisitorIds.clear();
    seenReturningVisitorIds.clear();
    activeSessions.clear();
    sessionRecords.clear();
    recentGeoBuckets.clear();
    landingRegionConversions.clear();
    landingCountryConversions.clear();
    recentEvents.length = 0;
    for (const bucket of [
      eventCounts,
      episodeStarts,
      puzzlesSolved,
      endingsReached,
      screenViews,
      arcadePlayed,
      deviceCounts,
      browserCounts,
      osCounts,
      referrerCounts,
      channelCounts,
      countryCounts,
      regionCounts,
      cityCounts,
      macroRegionCounts,
      landingCountryCounts,
      landingRegionCounts,
      landingCityCounts,
      landingMacroRegionCounts,
      sharesByEpisode,
      shareMethodCounts,
      sharedEpReferrals,
      cycleCounts,
    ]) {
      for (const k of Object.keys(bucket)) delete bucket[k];
    }
    hourlyStats.clear();
    dailyStats.clear();
    resetArcadeBreakdown(arcadeBreakdown);
    res.json({ ok: true, resetAt: new Date().toISOString() });
  });

  // Never serve unknown /api routes as HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const httpServer = http.createServer(app);
  const isProduction = process.env.NODE_ENV === 'production';
  const disableHmr = process.env.DISABLE_HMR === 'true' || Boolean(process.env.K_SERVICE);
  if (!isProduction) {
    if (disableHmr) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: disableHmr ? false : { server: httpServer },
        ws: disableHmr ? false : { server: httpServer },
        watch: disableHmr ? null : {},
      },
      appType: 'spa',
    });
    if (disableHmr) {
      app.get('/@vite/client', (_req, res) => {
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const ctx = {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
  return ctx;
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
export class ErrorOverlay extends HTMLElement {}
`);
      });
    }
    app.use(vite.middlewares);
  } else {
    app.use(express.static(DIST_DIR, { maxAge: '1h', index: false }));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(DIST_DIR, 'index.html'));
    });
  }

  httpServer.listen(PORT, HOST, () => {
    console.log(`Signal 1986 Express server listening on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Express server:', err);
  process.exit(1);
});
