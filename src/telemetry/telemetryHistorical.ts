import {
  formatRegionKey,
  getCountryName,
  getMacroRegion,
  isGenericRelayHub,
  resolveReadableRegion,
  roundCoarseCoord,
} from '../data/geoHubs';
import type {
  AcquisitionFunnelData,
  FunnelMetricsBucket,
  HourlyActivitySlot,
  TimeSeriesBucket,
} from '../components/modals/TelemetryCharts';
import {
  applyArcadeTelemetryEvent,
  createEmptyArcadeBreakdown,
  type ArcadeTelemetryBreakdown,
} from './arcadeTelemetry';

export type HistoricalRangePreset = '12h' | '24h' | '7d' | '30d' | '90d' | 'all' | 'custom';
export type TimeGranularity = 'hourly' | 'daily' | 'weekly';

export interface FirestoreTelemetryRow {
  id: string;
  visitorId: string;
  sessionId: string;
  eventType: string;
  episodeId: string;
  detail: string;
  deviceType: string;
  referrerHost: string;
  cycle: number;
  countryCode?: string;
  countryName?: string;
  region?: string;
  city?: string;
  macroRegion?: string;
  surface?: 'landing' | 'game';
  createdAtMs: number;
}

export interface FirestoreWorldSignalRow {
  id?: string;
  countryCode: string;
  countryName: string;
  region?: string;
  macroRegion?: string;
  city: string;
  surface?: 'landing' | 'game';
  episodeId: string;
  createdAtMs: number;
}

export interface ReconciledWorldSignalRow extends FirestoreWorldSignalRow {
  locationLabel: string;
  regionKey: string;
  countryLabel: string;
  macroLabel: string;
  matchStatus: 'matched' | 'upgraded' | 'solo';
  matchedSessionId?: string;
}

export interface LandingRegionConversionRow {
  label: string;
  visits: number;
  plays: number;
  convertPct: number;
}

export interface LandingGeoSummary {
  totalLandingVisits: number;
  countries: Record<string, number>;
  regions: Record<string, number>;
  cities: Record<string, number>;
  macroRegions: Record<string, number>;
  conversionByRegion: LandingRegionConversionRow[];
  conversionByCountry: LandingRegionConversionRow[];
}

export interface HistoricalRangeBounds {
  preset: HistoricalRangePreset;
  startMs: number;
  endMs: number;
  hasEndCap: boolean;
  label: string;
  overlapsNow: boolean;
}

export function toLocalDateInputValue(ms: number): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function resolveRangeBounds(
  preset: HistoricalRangePreset,
  customFrom: string,
  customTo: string,
  nowMs = Date.now(),
): HistoricalRangeBounds {
  const hour = 3_600_000;
  const day = 86_400_000;

  if (preset === '12h') {
    return {
      preset,
      startMs: nowMs - 12 * hour,
      endMs: nowMs,
      hasEndCap: false,
      label: 'Last 12 Hours',
      overlapsNow: true,
    };
  }
  if (preset === '24h') {
    return {
      preset,
      startMs: nowMs - 24 * hour,
      endMs: nowMs,
      hasEndCap: false,
      label: 'Last 24 Hours',
      overlapsNow: true,
    };
  }
  if (preset === '7d') {
    return {
      preset,
      startMs: nowMs - 7 * day,
      endMs: nowMs,
      hasEndCap: false,
      label: 'Last 7 Days',
      overlapsNow: true,
    };
  }
  if (preset === '30d') {
    return {
      preset,
      startMs: nowMs - 30 * day,
      endMs: nowMs,
      hasEndCap: false,
      label: 'Last 30 Days',
      overlapsNow: true,
    };
  }
  if (preset === '90d') {
    return {
      preset,
      startMs: nowMs - 90 * day,
      endMs: nowMs,
      hasEndCap: false,
      label: 'Last 90 Days',
      overlapsNow: true,
    };
  }
  if (preset === 'all') {
    return {
      preset,
      startMs: 0,
      endMs: nowMs,
      hasEndCap: false,
      label: 'All Historical Data',
      overlapsNow: true,
    };
  }

  // Custom date range
  const parseLocalStart = (val: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 0, 0, 0, 0).getTime();
  };
  const parseLocalEnd = (val: string): number | null => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(val.trim());
    if (!m) return null;
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 23, 59, 59, 999).getTime();
  };

  let startMs = parseLocalStart(customFrom) ?? nowMs - 30 * day;
  let endMs = parseLocalEnd(customTo) ?? nowMs;
  if (startMs > endMs) {
    const tmp = startMs;
    startMs = parseLocalStart(customTo) ?? endMs - day;
    endMs = parseLocalEnd(customFrom) ?? tmp;
  }
  const todayStr = toLocalDateInputValue(nowMs);
  const overlapsNow = !customTo || customTo >= todayStr;
  return {
    preset,
    startMs,
    endMs,
    hasEndCap: true,
    label: `${customFrom || toLocalDateInputValue(startMs)} → ${customTo || todayStr}`,
    overlapsNow,
  };
}

export function getDefaultGranularityForRange(
  preset: HistoricalRangePreset,
  startMs: number,
  endMs: number,
): TimeGranularity {
  if (preset === '12h' || preset === '24h') return 'hourly';
  if (preset === '7d' || preset === '30d') return 'daily';
  if (preset === '90d' || preset === 'all') return 'weekly';
  const spanDays = Math.max(1, (endMs - startMs) / 86_400_000);
  if (spanDays <= 2) return 'hourly';
  if (spanDays <= 45) return 'daily';
  return 'weekly';
}

export function classifyChannelClient(referrerHost: string): string {
  const host = (referrerHost || 'direct').toLowerCase();
  if (!host || host === 'direct') return 'Direct';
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
  if (
    /(twitter\.com|x\.com|t\.co|reddit\.com|instagram\.com|facebook\.com|l\.instagram|fb\.|tiktok\.com|threads\.net|discord\.com|discord\.gg|youtube\.com|youtu\.be|linkedin\.com)/.test(
      host,
    )
  ) {
    return 'Social Media';
  }
  return 'Referral';
}

function emptyFunnelBucket(): FunnelMetricsBucket {
  return {
    landingViewed: 0,
    heroPreview: 0,
    instantPlay: 0,
    setupOpened: 0,
    episode1Started: 0,
    firstHotspot: 0,
    puzzle1Solved: 0,
    episode2Started: 0,
  };
}

interface CloudSessionRecord {
  sessionId: string;
  visitorId: string;
  channel: string;
  deviceType: string;
  minMs: number;
  maxMs: number;
  events: number;
  eps: Set<string>;
  funnelSteps: Set<string>;
  engagedAction: boolean;
  countryCode?: string;
  countryName?: string;
  region?: string;
  city?: string;
  macroRegion?: string;
}

function summarizeCloudFunnel(records: CloudSessionRecord[]): FunnelMetricsBucket {
  const out = emptyFunnelBucket();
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

export function mergeFunnelBuckets(
  a?: FunnelMetricsBucket | null,
  b?: FunnelMetricsBucket | null,
): FunnelMetricsBucket {
  return {
    landingViewed: Math.max(a?.landingViewed ?? 0, b?.landingViewed ?? 0),
    heroPreview: Math.max(a?.heroPreview ?? 0, b?.heroPreview ?? 0),
    instantPlay: Math.max(a?.instantPlay ?? 0, b?.instantPlay ?? 0),
    setupOpened: Math.max(a?.setupOpened ?? 0, b?.setupOpened ?? 0),
    episode1Started: Math.max(a?.episode1Started ?? 0, b?.episode1Started ?? 0),
    firstHotspot: Math.max(a?.firstHotspot ?? 0, b?.firstHotspot ?? 0),
    puzzle1Solved: Math.max(a?.puzzle1Solved ?? 0, b?.puzzle1Solved ?? 0),
    episode2Started: Math.max(a?.episode2Started ?? 0, b?.episode2Started ?? 0),
  };
}

export function mergeAcquisitionFunnels(
  cloudFunnel: AcquisitionFunnelData,
  expressFunnel?: AcquisitionFunnelData | null,
): AcquisitionFunnelData {
  if (!expressFunnel) return cloudFunnel;
  return {
    all: mergeFunnelBuckets(cloudFunnel.all, expressFunnel.all),
    byChannel: {
      shared: mergeFunnelBuckets(cloudFunnel.byChannel.shared, expressFunnel.byChannel.shared),
      direct: mergeFunnelBuckets(cloudFunnel.byChannel.direct, expressFunnel.byChannel.direct),
      socialOrReferral: mergeFunnelBuckets(
        cloudFunnel.byChannel.socialOrReferral,
        expressFunnel.byChannel.socialOrReferral,
      ),
    },
    byDevice: {
      mobile: mergeFunnelBuckets(cloudFunnel.byDevice.mobile, expressFunnel.byDevice.mobile),
      desktop: mergeFunnelBuckets(cloudFunnel.byDevice.desktop, expressFunnel.byDevice.desktop),
      tablet: mergeFunnelBuckets(cloudFunnel.byDevice.tablet, expressFunnel.byDevice.tablet),
    },
  };
}

export interface SessionGeoSummary {
  countryCode?: string;
  countryName?: string;
  region?: string;
  city?: string;
  macroRegion?: string;
}

export interface CloudGeoDiagnostics {
  totalSessions: number;
  locatedSessions: number;
  missingGeoSessions: number;
  geoCoveragePct: number;
  genericFallbackSessions: number;
  matchedWorldSignals: number;
  unmatchedWorldSignals: number;
  upgradedFromBeaconSessions: number;
  untaggedLegacyLandingBeacons: number;
}

export interface AggregatedCloudTelemetry {
  uniqueVisitors: number;
  newVisitors: number;
  returningVisitors: number;
  uniqueSessions: number;
  engagedSessions: number;
  bounceSessions: number;
  endingSessions: number;
  avgDurSec: number;
  medianDurSec: number;
  directSolves: number;
  assistSolves: number;
  totalShares: number;
  episodes: Record<string, number>;
  puzzles: Record<string, number>;
  endings: Record<string, number>;
  devices: Record<string, number>;
  referrers: Record<string, number>;
  channels: Record<string, number>;
  cycles: Record<string, number>;
  countries: Record<string, number>;
  regions: Record<string, number>;
  cities: Record<string, number>;
  macroRegions: Record<string, number>;
  landingGeo: LandingGeoSummary;
  sessionGeoById: Record<string, SessionGeoSummary>;
  geoDiagnostics: CloudGeoDiagnostics;
  reconciledWorldSignals: ReconciledWorldSignalRow[];
  arcade: Record<string, number>;
  arcadeBreakdown: ArcadeTelemetryBreakdown;
  sharesByEpisode: Record<string, number>;
  shareMethods: Record<string, number>;
  sharedEpReferrals: Record<string, number>;
  acquisitionFunnel: AcquisitionFunnelData;
}

export function aggregateCloudTelemetry(
  cloudRows: FirestoreTelemetryRow[],
  worldSignalRows: FirestoreWorldSignalRow[],
): AggregatedCloudTelemetry {
  const visitors = new Set<string>();
  const sessions = new Set<string>();
  const sessionsByVisitor = new Map<string, Set<string>>();
  const sessionMap = new Map<string, CloudSessionRecord>();

  const episodes: Record<string, number> = {};
  const puzzles: Record<string, number> = {};
  const endings: Record<string, number> = {};
  const devices: Record<string, number> = {};
  const referrers: Record<string, number> = {};
  const channels: Record<string, number> = {};
  const arcade: Record<string, number> = {};
  const arcadeBreakdown = createEmptyArcadeBreakdown();
  const cycles: Record<string, number> = {};
  const sharesByEpisode: Record<string, number> = {};
  const shareMethods: Record<string, number> = {};
  const sharedEpReferrals: Record<string, number> = {};
  const sessionsWithEnding = new Set<string>();
  let directSolves = 0;
  let assistSolves = 0;
  let totalShares = 0;

  for (const r of cloudRows) {
    if (r.visitorId) visitors.add(r.visitorId);
    const ch = classifyChannelClient(r.referrerHost);

    let sRec: CloudSessionRecord | undefined;
    if (r.sessionId) {
      sessions.add(r.sessionId);
      if (r.visitorId) {
        const vs = sessionsByVisitor.get(r.visitorId) ?? new Set<string>();
        vs.add(r.sessionId);
        sessionsByVisitor.set(r.visitorId, vs);
      }
      sRec = sessionMap.get(r.sessionId);
      if (!sRec) {
        sRec = {
          sessionId: r.sessionId,
          visitorId: r.visitorId,
          channel: ch,
          deviceType: r.deviceType || 'desktop',
          minMs: r.createdAtMs,
          maxMs: r.createdAtMs,
          events: 0,
          eps: new Set<string>(),
          funnelSteps: new Set<string>(),
          engagedAction: false,
        };
        sessionMap.set(r.sessionId, sRec);
      }
      sRec.minMs = Math.min(sRec.minMs, r.createdAtMs);
      sRec.maxMs = Math.max(sRec.maxMs, r.createdAtMs);
      sRec.events += 1;
      if (r.referrerHost && r.referrerHost !== 'direct') sRec.channel = ch;
      if (r.episodeId) sRec.eps.add(r.episodeId);
      if (r.countryCode || r.countryName || r.region || r.city) {
        const curHasGeo = Boolean(sRec.countryCode || sRec.countryName || sRec.region || sRec.city);
        const curIsGeneric = curHasGeo ? isGenericRelayHub(sRec) : true;
        const nextIsGeneric = isGenericRelayHub(r);
        const curHasCity = Boolean(sRec.city);
        const nextHasCity = Boolean(r.city);
        const shouldReplace =
          !curHasGeo ||
          (curIsGeneric && !nextIsGeneric) ||
          (!nextIsGeneric && !curHasCity && nextHasCity);
        if (shouldReplace) {
          sRec.countryCode = r.countryCode || sRec.countryCode;
          sRec.countryName = r.countryName || sRec.countryName;
          sRec.region = r.region || sRec.region;
          sRec.city = r.city || sRec.city;
          sRec.macroRegion = r.macroRegion || sRec.macroRegion;
        } else {
          if (r.countryCode && !sRec.countryCode) sRec.countryCode = r.countryCode;
          if (r.countryName && !sRec.countryName) sRec.countryName = r.countryName;
          if (r.region && !sRec.region) sRec.region = r.region;
          if (r.city && !sRec.city) sRec.city = r.city;
          if (r.macroRegion && !sRec.macroRegion) sRec.macroRegion = r.macroRegion;
        }
      }
      if (
        r.eventType === 'puzzle_solved' ||
        r.eventType === 'ending_reached' ||
        r.eventType === 'arcade_played' ||
        r.eventType === 'episode_share'
      ) {
        sRec.engagedAction = true;
      }
    }

    if (r.eventType === 'session_start') {
      devices[r.deviceType] = (devices[r.deviceType] || 0) + 1;
      referrers[r.referrerHost] = (referrers[r.referrerHost] || 0) + 1;
      channels[ch] = (channels[ch] || 0) + 1;
      if (r.referrerHost.startsWith('share.')) {
        const sharedEp = r.referrerHost.slice(6).slice(0, 24);
        if (sharedEp) {
          sharedEpReferrals[sharedEp] = (sharedEpReferrals[sharedEp] || 0) + 1;
        }
      }
      const cycLabel = r.cycle > 1 ? `Cycle ${r.cycle}` : 'Cycle 1';
      cycles[cycLabel] = (cycles[cycLabel] || 0) + 1;
    } else if (r.eventType === 'funnel_step' && r.detail) {
      const stepId = r.detail.split(':')[0] || '';
      if (
        sRec &&
        (stepId === 'landing_viewed' ||
          stepId === 'hero_preview' ||
          stepId === 'instant_play' ||
          stepId === 'setup_opened' ||
          stepId === 'first_hotspot')
      ) {
        sRec.funnelSteps.add(stepId);
      }
    } else if (r.eventType === 'episode_start' && r.episodeId) {
      episodes[r.episodeId] = (episodes[r.episodeId] || 0) + 1;
      if (sRec) {
        if (r.episodeId === 's1e1') {
          sRec.funnelSteps.add('episode1_started');
        } else if (/^s(1e[2-5]|[23]e[1-5])$/.test(r.episodeId)) {
          sRec.funnelSteps.add('episode2_started');
        }
      }
    } else if (r.eventType === 'puzzle_solved' && r.detail) {
      puzzles[r.detail] = (puzzles[r.detail] || 0) + 1;
      if (r.detail.includes('_skip')) assistSolves += 1;
      else directSolves += 1;
      if (sRec && (r.episodeId === 's1e1' || r.detail.startsWith('p1_') || r.detail.startsWith('s1e1'))) {
        sRec.funnelSteps.add('puzzle1_solved');
      }
    } else if (r.eventType === 'ending_reached' && r.detail) {
      endings[r.detail] = (endings[r.detail] || 0) + 1;
      if (r.sessionId) sessionsWithEnding.add(r.sessionId);
    } else if (r.eventType === 'arcade_played' && r.episodeId) {
      arcade[r.episodeId] = (arcade[r.episodeId] || 0) + 1;
      applyArcadeTelemetryEvent(arcadeBreakdown, r.episodeId, r.detail || '');
    } else if (r.eventType === 'episode_share') {
      totalShares += 1;
      if (r.episodeId) {
        sharesByEpisode[r.episodeId] = (sharesByEpisode[r.episodeId] || 0) + 1;
      }
      const methodKey = (r.detail || '').split(':')[0] || 'share';
      shareMethods[methodKey] = (shareMethods[methodKey] || 0) + 1;
    }
  }

  let returningVisitors = 0;
  for (const sSet of sessionsByVisitor.values()) {
    if (sSet.size > 1) returningVisitors += 1;
  }

  let engagedSessions = 0;
  let bounceSessions = 0;
  const durations: number[] = [];
  const allSessionRecords = Array.from(sessionMap.values());
  for (const sb of allSessionRecords) {
    const durSec = Math.max(0, Math.round((sb.maxMs - sb.minMs) / 1000));
    durations.push(durSec);
    if (sb.engagedAction || sb.eps.size >= 2 || durSec >= 30) {
      engagedSessions += 1;
    } else if (sb.events <= 1) {
      bounceSessions += 1;
    }
  }
  durations.sort((a, b) => a - b);
  const avgDurSec =
    durations.length > 0
      ? Math.round(durations.reduce((acc, s) => acc + s, 0) / durations.length)
      : 0;
  const medianDurSec = durations.length > 0 ? durations[Math.floor(durations.length / 2)] : 0;

  // Correlate historical `world_signals` (city + country) onto matching sessions lacking geo OR
  // sessions stuck on a generic continent relay fallback (1-to-1, zero double-count).
  const CORRELATION_WINDOW_MS = 180_000;
  const matchedWorldIndices = new Set<number>();
  const worldSignalMatchMap = new Map<number, { status: 'matched' | 'upgraded'; sessionId: string }>();
  let upgradedFromBeaconSessions = 0;
  const sortedSessions = [...allSessionRecords].sort((a, b) => a.minMs - b.minMs);

  for (const s of sortedSessions) {
    const hasGeo = Boolean(s.countryCode || s.countryName || s.region || s.city);
    const hasGenericOnly = hasGeo && isGenericRelayHub(s);
    if (hasGeo && !hasGenericOnly) continue;
    let bestIdx = -1;
    let bestScore = Number.POSITIVE_INFINITY;

    for (let i = 0; i < worldSignalRows.length; i += 1) {
      if (matchedWorldIndices.has(i)) continue;
      const w = worldSignalRows[i];
      if (hasGenericOnly && isGenericRelayHub(w)) continue;
      const deltaMin = Math.abs(w.createdAtMs - s.minMs);
      const withinRange =
        w.createdAtMs >= s.minMs - CORRELATION_WINDOW_MS &&
        w.createdAtMs <= s.maxMs + CORRELATION_WINDOW_MS;
      if (!withinRange) continue;

      const epMatch = Boolean(w.episodeId && s.eps.has(w.episodeId));
      const score = deltaMin - (epMatch ? 30_000 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1) {
      matchedWorldIndices.add(bestIdx);
      const w = worldSignalRows[bestIdx];
      const cc = (w.countryCode || '').toUpperCase();
      s.countryCode = cc;
      s.countryName = w.countryName || (cc ? getCountryName(cc) : 'Unknown Region');
      s.region = resolveReadableRegion(w.region, cc, undefined, w.city);
      s.city = w.city;
      s.macroRegion = w.macroRegion || (cc ? getMacroRegion(cc) : 'Global');
      if (hasGenericOnly) {
        upgradedFromBeaconSessions += 1;
        worldSignalMatchMap.set(bestIdx, { status: 'upgraded', sessionId: s.sessionId });
      } else {
        worldSignalMatchMap.set(bestIdx, { status: 'matched', sessionId: s.sessionId });
      }
    }
  }

  // Second pass: link remaining beacons emitted by already-located non-generic sessions
  // (1 beacon per session, matching country + city/region within session window) so they are
  // reported as 'matched' rather than double-counted as 'solo'.
  const sessionsMatchedInPass1 = new Set<string>(
    Array.from(worldSignalMatchMap.values()).map((m) => m.sessionId)
  );
  for (const s of sortedSessions) {
    if (sessionsMatchedInPass1.has(s.sessionId)) continue;
    const sCc = (s.countryCode || '').toUpperCase();
    const sCity = (s.city || '').trim().toLowerCase();
    const sReg = resolveReadableRegion(s.region, sCc, undefined, s.city).trim().toLowerCase();
    if (!sCc && !sCity) continue;
    if (isGenericRelayHub(s)) continue;

    let bestIdx = -1;
    let bestScore = Number.POSITIVE_INFINITY;
    for (let i = 0; i < worldSignalRows.length; i += 1) {
      if (matchedWorldIndices.has(i)) continue;
      const w = worldSignalRows[i];
      const withinRange =
        w.createdAtMs >= s.minMs - CORRELATION_WINDOW_MS &&
        w.createdAtMs <= s.maxMs + CORRELATION_WINDOW_MS;
      if (!withinRange) continue;
      const wCc = (w.countryCode || '').toUpperCase();
      if (sCc && wCc && sCc !== wCc) continue;
      const wCity = (w.city || '').trim().toLowerCase();
      const wReg = resolveReadableRegion(w.region, wCc, undefined, w.city).trim().toLowerCase();
      const sameCity = Boolean(sCity && wCity && sCity === wCity);
      const sameRegionOnly = Boolean((!sCity || !wCity) && sReg && wReg && sReg === wReg);
      if (!sameCity && !sameRegionOnly) continue;

      const deltaMin = Math.abs(w.createdAtMs - s.minMs);
      const epMatch = Boolean(w.episodeId && s.eps.has(w.episodeId));
      const score = deltaMin - (epMatch ? 30_000 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }

    if (bestIdx !== -1) {
      matchedWorldIndices.add(bestIdx);
      worldSignalMatchMap.set(bestIdx, { status: 'matched', sessionId: s.sessionId });
    }
  }

  const countries: Record<string, number> = {};
  const regions: Record<string, number> = {};
  const cities: Record<string, number> = {};
  const macroRegions: Record<string, number> = {};
  const sessionGeoById: Record<string, SessionGeoSummary> = {};
  let locatedSessions = 0;
  let genericFallbackSessions = 0;

  for (const s of allSessionRecords) {
    if (!s.countryCode && !s.countryName && !s.region && !s.city) continue;
    locatedSessions += 1;
    if (isGenericRelayHub(s)) genericFallbackSessions += 1;
    const cc = (s.countryCode || '').toUpperCase();
    const countryLabel = s.countryName || (cc ? getCountryName(cc) : 'Unknown Region');
    const regLabel = resolveReadableRegion(s.region, cc, undefined, s.city);
    const regKey = formatRegionKey({
      region: regLabel,
      countryCode: cc,
      countryName: countryLabel,
      city: s.city,
    });
    const macroLabel = s.macroRegion || (cc ? getMacroRegion(cc) : 'Global');
    countries[countryLabel] = (countries[countryLabel] || 0) + 1;
    regions[regKey] = (regions[regKey] || 0) + 1;
    macroRegions[macroLabel] = (macroRegions[macroLabel] || 0) + 1;
    if (s.city) {
      const cityKey = cc ? `${s.city}, ${cc}` : s.city;
      cities[cityKey] = (cities[cityKey] || 0) + 1;
    }
    sessionGeoById[s.sessionId] = {
      countryCode: cc || undefined,
      countryName: countryLabel,
      region: regLabel,
      city: s.city || undefined,
      macroRegion: macroLabel,
    };
  }

  // Apply all remaining unmatched historical `world_signals` beacons at full +1 weight
  const unmatchedWorldSignals: FirestoreWorldSignalRow[] = [];
  const reconciledWorldSignals: ReconciledWorldSignalRow[] = [];
  for (let i = 0; i < worldSignalRows.length; i += 1) {
    const w = worldSignalRows[i];
    const cc = (w.countryCode || '').toUpperCase();
    const countryLabel = w.countryName || (cc ? getCountryName(cc) : 'Unknown Region');
    const regLabel = resolveReadableRegion(w.region, cc, undefined, w.city);
    const regKey = formatRegionKey({
      region: regLabel,
      countryCode: cc,
      countryName: countryLabel,
      city: w.city,
    });
    const macroLabel = w.macroRegion || (cc ? getMacroRegion(cc) : 'Global');
    const locParts: string[] = [];
    if (w.city) locParts.push(w.city);
    if (regLabel && regLabel.toLowerCase() !== (w.city || '').toLowerCase()) locParts.push(regLabel);
    if (cc) locParts.push(cc);
    else if (countryLabel) locParts.push(countryLabel);
    const matchInfo = worldSignalMatchMap.get(i);
    reconciledWorldSignals.push({
      ...w,
      countryCode: cc,
      countryName: countryLabel,
      region: regLabel,
      macroRegion: macroLabel,
      locationLabel: locParts.join(', ') || countryLabel,
      regionKey: regKey,
      countryLabel,
      macroLabel,
      matchStatus: matchInfo ? matchInfo.status : 'solo',
      matchedSessionId: matchInfo?.sessionId,
    });
    if (matchedWorldIndices.has(i)) continue;
    unmatchedWorldSignals.push(w);
    countries[countryLabel] = (countries[countryLabel] || 0) + 1;
    regions[regKey] = (regions[regKey] || 0) + 1;
    macroRegions[macroLabel] = (macroRegions[macroLabel] || 0) + 1;
    if (w.city) {
      const key = cc ? `${w.city}, ${cc}` : w.city;
      cities[key] = (cities[key] || 0) + 1;
    }
  }

  // Landing Page / Homepage visitor geography & conversion rate by region
  const landingCountries: Record<string, number> = {};
  const landingRegions: Record<string, number> = {};
  const landingCities: Record<string, number> = {};
  const landingMacroRegions: Record<string, number> = {};
  const regConvMap = new Map<string, { label: string; visits: number; plays: number }>();
  const ctyConvMap = new Map<string, { label: string; visits: number; plays: number }>();
  let totalLandingVisits = 0;

  for (const s of allSessionRecords) {
    const isLandingSession =
      s.funnelSteps.has('landing_viewed') || s.funnelSteps.has('hero_preview');
    if (!isLandingSession) continue;
    totalLandingVisits += 1;

    if (!s.countryCode && !s.countryName && !s.region && !s.city) continue;
    const cc = (s.countryCode || '').toUpperCase();
    const countryLabel = s.countryName || (cc ? getCountryName(cc) : 'Unknown Region');
    const regLabel = resolveReadableRegion(s.region, cc, undefined, s.city);
    const regKey = formatRegionKey({
      region: regLabel,
      countryCode: cc,
      countryName: countryLabel,
      city: s.city,
    });
    const macroLabel = s.macroRegion || (cc ? getMacroRegion(cc) : 'Global');
    const startedPlay =
      s.funnelSteps.has('instant_play') ||
      s.funnelSteps.has('setup_opened') ||
      s.funnelSteps.has('episode1_started') ||
      s.eps.size > 1;

    landingCountries[countryLabel] = (landingCountries[countryLabel] || 0) + 1;
    landingRegions[regKey] = (landingRegions[regKey] || 0) + 1;
    landingMacroRegions[macroLabel] = (landingMacroRegions[macroLabel] || 0) + 1;
    if (s.city) {
      const cKey = cc ? `${s.city}, ${cc}` : s.city;
      landingCities[cKey] = (landingCities[cKey] || 0) + 1;
    }

    const rConv = regConvMap.get(regKey) ?? { label: regKey, visits: 0, plays: 0 };
    rConv.visits += 1;
    if (startedPlay) rConv.plays += 1;
    regConvMap.set(regKey, rConv);

    const cConv = ctyConvMap.get(countryLabel) ?? { label: countryLabel, visits: 0, plays: 0 };
    cConv.visits += 1;
    if (startedPlay) cConv.plays += 1;
    ctyConvMap.set(countryLabel, cConv);
  }

  // Enrich landing geo with unmatched world_signals recorded from landing (or legacy pre-tag beacons)
  let untaggedLegacyLandingBeacons = 0;
  for (const w of unmatchedWorldSignals) {
    const isExplicitLanding = w.surface === 'landing';
    const epLower = (w.episodeId || '').toLowerCase();
    const isLegacyInitialBeacon =
      w.surface === undefined && (!epLower || epLower === 's1e1' || epLower === 'landing');
    if (!isExplicitLanding && !isLegacyInitialBeacon) continue;
    if (!isExplicitLanding && isLegacyInitialBeacon) {
      untaggedLegacyLandingBeacons += 1;
    }

    const cc = (w.countryCode || '').toUpperCase();
    const countryLabel = w.countryName || (cc ? getCountryName(cc) : 'Unknown Region');
    const regLabel = resolveReadableRegion(w.region, cc, undefined, w.city);
    const regKey = formatRegionKey({
      region: regLabel,
      countryCode: cc,
      countryName: countryLabel,
      city: w.city,
    });
    const macroLabel = w.macroRegion || (cc ? getMacroRegion(cc) : 'Global');

    totalLandingVisits += 1;
    landingCountries[countryLabel] = (landingCountries[countryLabel] || 0) + 1;
    landingRegions[regKey] = (landingRegions[regKey] || 0) + 1;
    landingMacroRegions[macroLabel] = (landingMacroRegions[macroLabel] || 0) + 1;
    if (w.city) {
      const key = cc ? `${w.city}, ${cc}` : w.city;
      landingCities[key] = (landingCities[key] || 0) + 1;
    }

    const rConv = regConvMap.get(regKey) ?? { label: regKey, visits: 0, plays: 0 };
    rConv.visits += 1;
    regConvMap.set(regKey, rConv);

    const cConv = ctyConvMap.get(countryLabel) ?? { label: countryLabel, visits: 0, plays: 0 };
    cConv.visits += 1;
    ctyConvMap.set(countryLabel, cConv);
  }

  const formatConvRows = (m: Map<string, { label: string; visits: number; plays: number }>) =>
    Array.from(m.values())
      .sort((a, b) => b.visits - a.visits || b.plays - a.plays)
      .slice(0, 15)
      .map((row) => ({
        label: row.label,
        visits: row.visits,
        plays: row.plays,
        convertPct:
          row.visits > 0 ? Math.min(100, Math.round((row.plays / row.visits) * 1000) / 10) : 0,
      }));

  const landingGeo: LandingGeoSummary = {
    totalLandingVisits,
    countries: landingCountries,
    regions: landingRegions,
    cities: landingCities,
    macroRegions: landingMacroRegions,
    conversionByRegion: formatConvRows(regConvMap),
    conversionByCountry: formatConvRows(ctyConvMap),
  };

  const acquisitionFunnel: AcquisitionFunnelData = {
    all: summarizeCloudFunnel(allSessionRecords),
    byChannel: {
      shared: summarizeCloudFunnel(allSessionRecords.filter((r) => r.channel === 'Shared Invite')),
      direct: summarizeCloudFunnel(allSessionRecords.filter((r) => r.channel === 'Direct')),
      socialOrReferral: summarizeCloudFunnel(
        allSessionRecords.filter(
          (r) =>
            r.channel === 'Social Media' ||
            r.channel === 'Referral' ||
            r.channel === 'Organic Search',
        ),
      ),
    },
    byDevice: {
      mobile: summarizeCloudFunnel(allSessionRecords.filter((r) => r.deviceType === 'mobile')),
      desktop: summarizeCloudFunnel(allSessionRecords.filter((r) => r.deviceType === 'desktop')),
      tablet: summarizeCloudFunnel(allSessionRecords.filter((r) => r.deviceType === 'tablet')),
    },
  };

  const missingGeoSessions = Math.max(0, allSessionRecords.length - locatedSessions);
  const geoDiagnostics: CloudGeoDiagnostics = {
    totalSessions: allSessionRecords.length,
    locatedSessions,
    missingGeoSessions,
    geoCoveragePct:
      allSessionRecords.length > 0
        ? Math.round((locatedSessions / allSessionRecords.length) * 1000) / 10
        : 0,
    genericFallbackSessions,
    matchedWorldSignals: matchedWorldIndices.size,
    unmatchedWorldSignals: unmatchedWorldSignals.length,
    upgradedFromBeaconSessions,
    untaggedLegacyLandingBeacons,
  };

  return {
    uniqueVisitors: visitors.size,
    newVisitors: Math.max(0, visitors.size - returningVisitors),
    returningVisitors,
    uniqueSessions: sessions.size,
    engagedSessions,
    bounceSessions,
    endingSessions: sessionsWithEnding.size,
    avgDurSec,
    medianDurSec,
    directSolves,
    assistSolves,
    totalShares,
    episodes,
    puzzles,
    endings,
    devices,
    referrers,
    channels,
    cycles,
    countries,
    regions,
    cities,
    macroRegions,
    landingGeo,
    sessionGeoById,
    geoDiagnostics,
    reconciledWorldSignals,
    arcade,
    arcadeBreakdown,
    sharesByEpisode,
    shareMethods,
    sharedEpReferrals,
    acquisitionFunnel,
  };
}

function mergeCountMapsMax(
  a: Record<string, number>,
  b: Record<string, number>,
): Record<string, number> {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    out[k] = Math.max(out[k] || 0, v || 0);
  }
  return out;
}

function mergeConvRowLists(
  a: LandingRegionConversionRow[],
  b: LandingRegionConversionRow[],
): LandingRegionConversionRow[] {
  const map = new Map<string, { label: string; visits: number; plays: number }>();
  for (const row of a) {
    map.set(row.label, { label: row.label, visits: row.visits, plays: row.plays });
  }
  for (const row of b) {
    const existing = map.get(row.label);
    if (!existing) {
      map.set(row.label, { label: row.label, visits: row.visits, plays: row.plays });
    } else {
      existing.visits = Math.max(existing.visits, row.visits);
      existing.plays = Math.max(existing.plays, row.plays);
    }
  }
  return Array.from(map.values())
    .sort((x, y) => y.visits - x.visits || y.plays - x.plays)
    .slice(0, 15)
    .map((r) => ({
      label: r.label,
      visits: r.visits,
      plays: r.plays,
      convertPct: r.visits > 0 ? Math.min(100, Math.round((r.plays / r.visits) * 1000) / 10) : 0,
    }));
}

export function mergeLandingGeo(
  cloudLanding: LandingGeoSummary,
  expressLanding?: LandingGeoSummary | null,
): LandingGeoSummary {
  if (!expressLanding) return cloudLanding;
  return {
    totalLandingVisits: Math.max(
      cloudLanding.totalLandingVisits,
      expressLanding.totalLandingVisits,
    ),
    countries: mergeCountMapsMax(cloudLanding.countries, expressLanding.countries),
    regions: mergeCountMapsMax(cloudLanding.regions, expressLanding.regions),
    cities: mergeCountMapsMax(cloudLanding.cities, expressLanding.cities),
    macroRegions: mergeCountMapsMax(cloudLanding.macroRegions, expressLanding.macroRegions),
    conversionByRegion: mergeConvRowLists(
      cloudLanding.conversionByRegion,
      expressLanding.conversionByRegion,
    ),
    conversionByCountry: mergeConvRowLists(
      cloudLanding.conversionByCountry,
      expressLanding.conversionByCountry,
    ),
  };
}

export function buildHistoricalActivitySeries(params: {
  granularity: TimeGranularity;
  bounds: HistoricalRangeBounds;
  cloudRows: FirestoreTelemetryRow[];
  expressDaily?: {
    date: string;
    httpHits: number;
    sessions: number;
    puzzlesSolved: number;
    endingsReached: number;
  }[];
  expressHourly24h?: HourlyActivitySlot[];
}): TimeSeriesBucket[] {
  const { granularity, bounds, cloudRows, expressDaily = [], expressHourly24h = [] } = params;

  if (granularity === 'hourly') {
    const endAnchor = new Date(bounds.endMs);
    endAnchor.setMinutes(0, 0, 0);
    const totalHours = Math.max(12, Math.min(72, Math.ceil((bounds.endMs - bounds.startMs) / 3_600_000)));
    const expressByHour = new Map<string, HourlyActivitySlot>();
    if (bounds.overlapsNow) {
      for (const h of expressHourly24h) expressByHour.set(h.hourKey, h);
    }

    const buckets: { startMs: number; hourKey: string; label: string; events: number; milestones: number }[] = [];
    for (let i = totalHours - 1; i >= 0; i -= 1) {
      const slotMs = endAnchor.getTime() - i * 3_600_000;
      const d = new Date(slotMs);
      const iso = d.toISOString();
      const hourKey = iso.slice(0, 13);
      const hh = String(d.getHours()).padStart(2, '0');
      const label = totalHours > 24 ? `${iso.slice(5, 10)} ${hh}:00` : `${hh}:00`;
      buckets.push({ startMs: slotMs, hourKey, label, events: 0, milestones: 0 });
    }

    for (const r of cloudRows) {
      const idx = buckets.findIndex(
        (b) => r.createdAtMs >= b.startMs && r.createdAtMs < b.startMs + 3_600_000,
      );
      if (idx >= 0) {
        buckets[idx].events += 1;
        if (r.eventType === 'puzzle_solved' || r.eventType === 'ending_reached') {
          buckets[idx].milestones += 1;
        }
      }
    }

    for (const b of buckets) {
      const exp = expressByHour.get(b.hourKey);
      if (exp) {
        b.events = Math.max(b.events, exp.events);
        b.milestones = Math.max(b.milestones, exp.puzzles);
      }
    }

    return buckets.map((b) => ({
      label: b.label,
      primary: b.events,
      secondary: b.milestones,
      primaryLabel: 'Events',
      secondaryLabel: 'Solves & Endings',
    }));
  }

  // Daily or Weekly aggregation across historical date range
  const dayMs = 86_400_000;
  let effectiveStartMs = bounds.startMs;
  if (effectiveStartMs <= 0) {
    // All time: anchor to earliest known cloud event or 30 days ago
    let earliest = bounds.endMs - 29 * dayMs;
    for (const r of cloudRows) {
      if (r.createdAtMs > 0 && r.createdAtMs < earliest) earliest = r.createdAtMs;
    }
    effectiveStartMs = earliest;
  }

  const startDay = new Date(effectiveStartMs);
  startDay.setUTCHours(0, 0, 0, 0);
  const endDay = new Date(bounds.endMs);
  endDay.setUTCHours(0, 0, 0, 0);

  const byDay = new Map<string, { events: number; milestones: number }>();
  const curDayMs = startDay.getTime();
  const maxDaysSpan = Math.min(180, Math.max(1, Math.round((endDay.getTime() - curDayMs) / dayMs) + 1));
  const clampedStartMs = endDay.getTime() - (maxDaysSpan - 1) * dayMs;

  for (let i = 0; i < maxDaysSpan; i += 1) {
    const key = new Date(clampedStartMs + i * dayMs).toISOString().slice(0, 10);
    byDay.set(key, { events: 0, milestones: 0 });
  }

  for (const r of cloudRows) {
    const dayKey = new Date(r.createdAtMs).toISOString().slice(0, 10);
    const cur = byDay.get(dayKey) ?? { events: 0, milestones: 0 };
    cur.events += 1;
    if (r.eventType === 'puzzle_solved' || r.eventType === 'ending_reached') {
      cur.milestones += 1;
    }
    byDay.set(dayKey, cur);
  }

  if (bounds.overlapsNow) {
    for (const d of expressDaily) {
      if (d.date < new Date(clampedStartMs).toISOString().slice(0, 10)) continue;
      const cur = byDay.get(d.date) ?? { events: 0, milestones: 0 };
      const expressEvents = Math.max(d.httpHits, d.sessions + d.puzzlesSolved + d.endingsReached);
      const expressMilestones = d.puzzlesSolved + d.endingsReached;
      byDay.set(d.date, {
        events: Math.max(cur.events, expressEvents),
        milestones: Math.max(cur.milestones, expressMilestones),
      });
    }
  }

  const sortedDays = Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  if (granularity === 'daily') {
    return sortedDays.map(([dateKey, vals]) => ({
      label: dateKey.slice(5),
      primary: vals.events,
      secondary: vals.milestones,
      primaryLabel: 'Events / Hits',
      secondaryLabel: 'Solves & Endings',
    }));
  }

  // Weekly grouping (buckets of 7 days starting Monday/anchor)
  const weeklyMap = new Map<string, { events: number; milestones: number }>();
  for (const [dateKey, vals] of sortedDays) {
    const d = new Date(`${dateKey}T00:00:00Z`);
    const utcDay = d.getUTCDay();
    const diffToMon = (utcDay + 6) % 7;
    const monday = new Date(d.getTime() - diffToMon * dayMs);
    const weekKey = monday.toISOString().slice(0, 10);
    const cur = weeklyMap.get(weekKey) ?? { events: 0, milestones: 0 };
    cur.events += vals.events;
    cur.milestones += vals.milestones;
    weeklyMap.set(weekKey, cur);
  }

  return Array.from(weeklyMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([weekKey, vals]) => ({
      label: `W/${weekKey.slice(5)}`,
      primary: vals.events,
      secondary: vals.milestones,
      primaryLabel: 'Weekly Events',
      secondaryLabel: 'Weekly Solves',
    }));
}

export function buildHourlyHeatmapProfile(params: {
  preset: HistoricalRangePreset;
  bounds: HistoricalRangeBounds;
  cloudRows: FirestoreTelemetryRow[];
  expressHourly24h?: HourlyActivitySlot[];
}): { slots: HourlyActivitySlot[]; isAggregateProfile: boolean } {
  const { preset, bounds, cloudRows, expressHourly24h = [] } = params;
  const isShortWindow = preset === '12h' || preset === '24h';

  if (isShortWindow) {
    const now = bounds.endMs;
    const cur = new Date(now);
    cur.setUTCMinutes(0, 0, 0);
    const expressByHour = new Map<string, HourlyActivitySlot>();
    for (const h of expressHourly24h) expressByHour.set(h.hourKey, h);

    const out: HourlyActivitySlot[] = [];
    for (let i = 23; i >= 0; i -= 1) {
      const slotStart = cur.getTime() - i * 3_600_000;
      const iso = new Date(slotStart).toISOString();
      const hourKey = iso.slice(0, 13);
      const slot: HourlyActivitySlot = {
        hourKey,
        label: `${iso.slice(11, 13)}:00`,
        sessions: 0,
        events: 0,
        puzzles: 0,
      };
      for (const r of cloudRows) {
        if (r.createdAtMs >= slotStart && r.createdAtMs < slotStart + 3_600_000) {
          slot.events += 1;
          if (r.eventType === 'session_start') slot.sessions += 1;
          if (r.eventType === 'puzzle_solved') slot.puzzles += 1;
        }
      }
      const exp = expressByHour.get(hourKey);
      if (exp) {
        slot.events = Math.max(slot.events, exp.events);
        slot.sessions = Math.max(slot.sessions, exp.sessions);
        slot.puzzles = Math.max(slot.puzzles, exp.puzzles);
      }
      out.push(slot);
    }
    return { slots: out, isAggregateProfile: false };
  }

  // Multi-day aggregate UTC hour-of-day profile (00:00..23:00 across all loaded historical days)
  const slots: HourlyActivitySlot[] = Array.from({ length: 24 }, (_, hh) => ({
    hourKey: `utc_${String(hh).padStart(2, '0')}`,
    label: `${String(hh).padStart(2, '0')}:00`,
    sessions: 0,
    events: 0,
    puzzles: 0,
  }));

  for (const r of cloudRows) {
    const hh = new Date(r.createdAtMs).getUTCHours();
    const target = slots[hh];
    if (!target) continue;
    target.events += 1;
    if (r.eventType === 'session_start') target.sessions += 1;
    if (r.eventType === 'puzzle_solved') target.puzzles += 1;
  }

  if (bounds.overlapsNow) {
    for (const h of expressHourly24h) {
      const hh = Number(h.label.slice(0, 2));
      const target = Number.isFinite(hh) ? slots[hh] : undefined;
      if (target) {
        target.events = Math.max(target.events, h.events);
        target.sessions = Math.max(target.sessions, h.sessions);
        target.puzzles = Math.max(target.puzzles, h.puzzles);
      }
    }
  }

  return { slots, isAggregateProfile: true };
}

export type GlobalRelayRange = 'live' | '24h' | '7d' | '30d' | 'all';

export type RelaySourceStatus =
  | 'both'
  | 'live_only'
  | 'archive_only'
  | 'archive_unavailable'
  | 'both_unavailable'
  | 'cached'
  | 'empty';

export interface RelayTimelinePoint {
  key: string;
  label: string;
  count: number;
  cumulativeCount: number;
  activeHubs: number;
  hubIds: string[];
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
  historicalCount: number;
  topEpisode: string;
  firstSeenAt?: string;
  lastSeenAt: string;
  archiveStatus?: 'live' | 'recent_24h' | 'archived';
}

export interface GlobalRelayMapData {
  generatedAt: string;
  liveCount: number;
  recentCount: number;
  historicalCount: number;
  countriesCount: number;
  nodes: GlobalRelayNode[];
  source: 'hybrid' | 'express' | 'cloud' | 'none';
  sourceStatus: RelaySourceStatus;
  archiveError?: string | null;
  totalBuckets: number;
  displayedBuckets: number;
  truncated: boolean;
  totalFetchedBeacons: number;
  hasMoreArchive: boolean;
  earliestSeenAt?: string | null;
  latestSeenAt?: string | null;
  timelineDaily: RelayTimelinePoint[];
  timelineMonthly: RelayTimelinePoint[];
  range: GlobalRelayRange;
}

export interface WorldSignalBeaconInput {
  countryCode?: string;
  countryName?: string;
  region?: string;
  city?: string;
  lat?: number;
  lng?: number;
  episodeId?: string;
  createdAtMs?: number;
}

export function makeRelayBucketId(countryCode: string, city: string, lat: number, lng: number): string {
  const safeCity =
    city
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 24) || 'hub';
  return `${countryCode.toUpperCase()}_${safeCity}_${roundCoarseCoord(lat).toFixed(1)}_${roundCoarseCoord(lng).toFixed(1)}`;
}

function buildTimelineSeries(
  entries: Array<{ createdMs: number; hubId: string }>,
  granularity: 'daily' | 'monthly',
): RelayTimelinePoint[] {
  if (entries.length === 0) return [];
  const sorted = [...entries].sort((a, b) => a.createdMs - b.createdMs);
  const buckets = new Map<string, { count: number; hubs: Set<string> }>();
  for (const e of sorted) {
    const iso = new Date(e.createdMs).toISOString();
    const key = granularity === 'daily' ? iso.slice(0, 10) : iso.slice(0, 7);
    let rec = buckets.get(key);
    if (!rec) {
      rec = { count: 0, hubs: new Set<string>() };
      buckets.set(key, rec);
    }
    rec.count += 1;
    rec.hubs.add(e.hubId);
  }
  let cumulativeCount = 0;
  const cumulativeHubs = new Set<string>();
  const out: RelayTimelinePoint[] = [];
  for (const [key, rec] of Array.from(buckets.entries()).sort((a, b) => a[0].localeCompare(b[0]))) {
    cumulativeCount += rec.count;
    for (const h of rec.hubs) cumulativeHubs.add(h);
    const label =
      granularity === 'daily'
        ? key.slice(5)
        : new Date(`${key}-01T00:00:00Z`).toLocaleDateString('en-US', {
            month: 'short',
            year: '2-digit',
            timeZone: 'UTC',
          });
    out.push({
      key,
      label,
      count: rec.count,
      cumulativeCount,
      activeHubs: cumulativeHubs.size,
      hubIds: Array.from(cumulativeHubs),
    });
  }
  return out;
}

export function buildGlobalRelayMapFromBeacons(params: {
  expressNodes?: GlobalRelayNode[];
  expressLiveCount?: number;
  beacons: WorldSignalBeaconInput[];
  expressOk?: boolean;
  cloudOk?: boolean;
  archiveError?: string | null;
  hasMoreArchive?: boolean;
  maxDisplayedNodes?: number;
  range?: GlobalRelayRange;
  nowMs?: number;
}): GlobalRelayMapData {
  const {
    expressNodes = [],
    expressLiveCount = 0,
    beacons,
    expressOk = false,
    cloudOk = false,
    archiveError = null,
    hasMoreArchive = false,
    maxDisplayedNodes = 800,
    range = 'all',
    nowMs = Date.now(),
  } = params;

  const recentCutoffMs = nowMs - 86_400_000;
  const rangeCutoffMs =
    range === 'live'
      ? nowMs - 90_000
      : range === '24h'
      ? recentCutoffMs
      : range === '7d'
      ? nowMs - 7 * 86_400_000
      : range === '30d'
      ? nowMs - 30 * 86_400_000
      : 0;

  const merged = new Map<string, GlobalRelayNode>();

  for (const n of expressNodes) {
    const cc = (n.countryCode || '').trim().toUpperCase();
    const resolvedRegion = resolveReadableRegion(n.region, cc, undefined, n.city);
    const live = n.liveCount || 0;
    const recent = Math.max(n.recentCount || 0, live);
    const historical = Math.max(n.historicalCount || 0, recent);
    const lastSeenAt = n.lastSeenAt || new Date(nowMs).toISOString();
    const firstSeenAt = n.firstSeenAt || lastSeenAt;
    merged.set(n.id, {
      ...n,
      countryCode: cc || n.countryCode,
      countryName: n.countryName || getCountryName(cc),
      region: resolvedRegion,
      liveCount: live,
      recentCount: recent,
      historicalCount: historical,
      firstSeenAt,
      lastSeenAt,
      archiveStatus: live > 0 ? 'live' : recent > 0 ? 'recent_24h' : 'archived',
    });
  }

  const cloudBuckets = new Map<
    string,
    {
      count24h: number;
      countTotal: number;
      firstMs: number;
      lastMs: number;
      ep: string;
      region?: string;
    }
  >();

  const timelineEntries: Array<{ createdMs: number; hubId: string }> = [];
  let earliestMs: number | null = null;
  let latestMs: number | null = null;

  for (const b of beacons) {
    if (!b.countryCode || !b.city || typeof b.lat !== 'number' || typeof b.lng !== 'number') {
      continue;
    }
    const createdMs = typeof b.createdAtMs === 'number' && Number.isFinite(b.createdAtMs) ? b.createdAtMs : nowMs;
    if (earliestMs === null || createdMs < earliestMs) earliestMs = createdMs;
    if (latestMs === null || createdMs > latestMs) latestMs = createdMs;
    if (rangeCutoffMs > 0 && createdMs < rangeCutoffMs) continue;

    const cc = b.countryCode.trim().toUpperCase();
    const lat = roundCoarseCoord(b.lat);
    const lng = roundCoarseCoord(b.lng);
    const id = makeRelayBucketId(cc, b.city, lat, lng);
    const is24h = createdMs >= recentCutoffMs;
    const resolvedRegion = resolveReadableRegion(b.region, cc, undefined, b.city);

    timelineEntries.push({ createdMs, hubId: id });

    const prev = cloudBuckets.get(id);
    if (prev) {
      prev.countTotal += 1;
      if (is24h) prev.count24h += 1;
      if (!prev.region && resolvedRegion) prev.region = resolvedRegion;
      if (createdMs < prev.firstMs) prev.firstMs = createdMs;
      if (createdMs > prev.lastMs) {
        prev.lastMs = createdMs;
        prev.ep = b.episodeId || prev.ep;
      }
    } else {
      cloudBuckets.set(id, {
        count24h: is24h ? 1 : 0,
        countTotal: 1,
        firstMs: createdMs,
        lastMs: createdMs,
        ep: b.episodeId || 's1e1',
        region: resolvedRegion,
      });
    }

    if (!merged.has(id)) {
      const iso = new Date(createdMs).toISOString();
      merged.set(id, {
        id,
        countryCode: cc,
        countryName: b.countryName || getCountryName(cc),
        region: resolvedRegion,
        city: b.city,
        lat,
        lng,
        liveCount: 0,
        recentCount: is24h ? 1 : 0,
        historicalCount: 1,
        topEpisode: b.episodeId || 's1e1',
        firstSeenAt: iso,
        lastSeenAt: iso,
        archiveStatus: is24h ? 'recent_24h' : 'archived',
      });
    }
  }

  for (const [id, info] of cloudBuckets.entries()) {
    const existing = merged.get(id);
    if (!existing) continue;
    existing.recentCount = Math.max(existing.recentCount, info.count24h, existing.liveCount);
    existing.historicalCount = Math.max(
      existing.historicalCount,
      info.countTotal,
      existing.recentCount,
      existing.liveCount,
    );
    if (!existing.region && info.region) {
      existing.region = info.region;
    }
    const existingFirstMs = Date.parse(existing.firstSeenAt || existing.lastSeenAt) || info.firstMs;
    if (info.firstMs < existingFirstMs) {
      existing.firstSeenAt = new Date(info.firstMs).toISOString();
    }
    const existingLastMs = Date.parse(existing.lastSeenAt) || 0;
    if (info.lastMs > existingLastMs) {
      existing.lastSeenAt = new Date(info.lastMs).toISOString();
      existing.topEpisode = info.ep;
    }
    existing.archiveStatus =
      existing.liveCount > 0
        ? 'live'
        : existing.recentCount > 0
        ? 'recent_24h'
        : 'archived';
  }

  const filtered = Array.from(merged.values()).filter((n) => {
    if (range === 'live') return n.liveCount > 0;
    if (range === '24h') return n.liveCount > 0 || n.recentCount > 0;
    if (range === '7d' || range === '30d') {
      const lastMs = Date.parse(n.lastSeenAt) || 0;
      return n.liveCount > 0 || n.recentCount > 0 || (lastMs >= rangeCutoffMs && n.historicalCount > 0);
    }
    return n.liveCount > 0 || n.recentCount > 0 || n.historicalCount > 0;
  });

  const sortedAll = filtered.sort((a, b) => {
    if (b.liveCount !== a.liveCount) return b.liveCount - a.liveCount;
    if (b.recentCount !== a.recentCount) return b.recentCount - a.recentCount;
    if (b.historicalCount !== a.historicalCount) return b.historicalCount - a.historicalCount;
    return (Date.parse(b.lastSeenAt) || 0) - (Date.parse(a.lastSeenAt) || 0);
  });

  const safeLimit = Math.max(50, maxDisplayedNodes);
  const nodes = sortedAll.slice(0, safeLimit);

  const countries = new Set(nodes.map((n) => n.countryCode));
  const recentTotal = nodes.reduce((acc, n) => acc + n.recentCount, 0);
  const historicalTotal = nodes.reduce((acc, n) => acc + n.historicalCount, 0);
  const liveTotal = Math.max(expressLiveCount, nodes.reduce((acc, n) => acc + n.liveCount, 0));

  let sourceStatus: RelaySourceStatus;
  if (!expressOk && !cloudOk) {
    sourceStatus = 'both_unavailable';
  } else if (!cloudOk) {
    sourceStatus = 'archive_unavailable';
  } else if (nodes.length === 0) {
    sourceStatus = 'empty';
  } else if (expressOk && cloudOk) {
    sourceStatus = 'both';
  } else if (cloudOk) {
    sourceStatus = 'archive_only';
  } else {
    sourceStatus = 'live_only';
  }

  const source: GlobalRelayMapData['source'] =
    expressOk && cloudOk ? 'hybrid' : expressOk ? 'express' : cloudOk ? 'cloud' : 'none';

  return {
    generatedAt: new Date(nowMs).toISOString(),
    liveCount: liveTotal,
    recentCount: recentTotal,
    historicalCount: historicalTotal,
    countriesCount: countries.size,
    nodes,
    source,
    sourceStatus,
    archiveError,
    totalBuckets: sortedAll.length,
    displayedBuckets: nodes.length,
    truncated: sortedAll.length > nodes.length,
    totalFetchedBeacons: beacons.length,
    hasMoreArchive,
    earliestSeenAt: earliestMs !== null ? new Date(earliestMs).toISOString() : null,
    latestSeenAt: latestMs !== null ? new Date(latestMs).toISOString() : null,
    timelineDaily: buildTimelineSeries(timelineEntries, 'daily'),
    timelineMonthly: buildTimelineSeries(timelineEntries, 'monthly'),
    range,
  };
}
