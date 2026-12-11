import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../../firebase';
import { OperationType, handleFirestoreError } from '../../firestoreErrors';
import { OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import {
  CampaignFunnelExploration,
  CohortQualitySplitCard,
  DonutDistributionChart,
  EpisodeFunnelMatrix,
  HomepageAcquisitionFunnel,
  HorizontalBarBreakdown,
  HourlyHeatmapStrip,
  SignalActivityChart,
  resolveEndingTitle,
  resolveEpisodeLabel,
  resolvePuzzleTitle,
  type AcquisitionFunnelData,
  type HourlyActivitySlot,
  type TimeSeriesBucket,
} from './TelemetryCharts';
import {
  Activity,
  Award,
  Clock,
  Cloud,
  Download,
  FileSpreadsheet,
  Globe2,
  Lock,
  LogOut,
  Radio,
  RefreshCw,
  Search,
  Share2,
  ShieldAlert,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';

const OWNER_EMAIL = 'schizoidlawi@gmail.com';

interface ExpressLiveSession {
  sessionId: string;
  visitorId: string;
  currentScreen: string;
  currentEpisode: string;
  deviceType: string;
  browser: string;
  os: string;
  referrerHost: string;
  cycle: number;
  idleSec: number;
  durationSec: number;
  eventsCount: number;
}

interface ExpressLiveEvent {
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
}

interface ExpressGaSummary {
  totalSessionsSinceBoot: number;
  newVisitorsCount: number;
  returningVisitorsCount: number;
  returningSessionRatePct: number;
  engagedSessionsCount: number;
  engagementRatePct: number;
  bounceRatePct: number;
  avgSessionDurationSec: number;
  medianSessionDurationSec: number;
  eventsPerSession: number;
  episodesPerSession: number;
  directSolveCount: number;
  assistSolveCount: number;
  directSolveRatePct: number;
  totalShares: number;
  endingConversionPct: number;
}

interface ExpressStatsPayload {
  serverStartedAt: string;
  uptimeSec: number;
  activeNow: number;
  totalHttpPageHits: number;
  uniqueVisitorsSinceBoot: number;
  eventCounts: Record<string, number>;
  episodeStarts: Record<string, number>;
  puzzlesSolved: Record<string, number>;
  endingsReached: Record<string, number>;
  screenViews: Record<string, number>;
  arcadePlayed: Record<string, number>;
  deviceCounts: Record<string, number>;
  browserCounts: Record<string, number>;
  osCounts: Record<string, number>;
  referrerCounts: Record<string, number>;
  channelCounts?: Record<string, number>;
  countryCounts?: Record<string, number>;
  cityCounts?: Record<string, number>;
  sharesByEpisode?: Record<string, number>;
  shareMethodCounts?: Record<string, number>;
  sharedEpReferrals?: Record<string, number>;
  acquisitionFunnel?: AcquisitionFunnelData;
  cycleCounts?: Record<string, number>;
  hourly24h?: HourlyActivitySlot[];
  gaSummary?: ExpressGaSummary;
  daily: {
    date: string;
    httpHits: number;
    sessions: number;
    puzzlesSolved: number;
    endingsReached: number;
  }[];
  liveSessions: ExpressLiveSession[];
  recentEvents: ExpressLiveEvent[];
}

interface FirestoreTelemetryRow {
  id: string;
  visitorId: string;
  sessionId: string;
  eventType: string;
  episodeId: string;
  detail: string;
  deviceType: string;
  referrerHost: string;
  cycle: number;
  createdAtMs: number;
}

interface FirestoreWorldSignalRow {
  countryCode: string;
  countryName: string;
  city: string;
  episodeId: string;
  createdAtMs: number;
}

interface OwnerConfigDoc {
  trackingEnabled: boolean;
  retentionDays: number;
  note: string;
}

type OperatorTab = 'overview' | 'acquisition' | 'behavior' | 'live' | 'cloud' | 'settings';

function formatDuration(sec: number): string {
  if (sec < 60) return `${sec}s`;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m < 60) return `${m}m ${s}s`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}

function topEntries(record: Record<string, number>, max = 8): [string, number][] {
  return Object.entries(record)
    .sort((a, b) => b[1] - a[1])
    .slice(0, max);
}

function mergeCounts(
  primary: Record<string, number>,
  secondary: Record<string, number>
): Record<string, number> {
  if (Object.keys(primary).length > 0) return primary;
  return secondary;
}

function classifyChannelClient(referrerHost: string): string {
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
      host
    )
  ) {
    return 'Social Media';
  }
  return 'Referral';
}

function escapeCsvCell(value: string | number): string {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function OwnerTelemetryModal({ onClose }: { onClose: () => void }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [expressStats, setExpressStats] = useState<ExpressStatsPayload | null>(null);
  const [cloudTotalCount, setCloudTotalCount] = useState<number>(0);
  const [cloudRows, setCloudRows] = useState<FirestoreTelemetryRow[]>([]);
  const [worldSignalRows, setWorldSignalRows] = useState<FirestoreWorldSignalRow[]>([]);
  const [ownerConfig, setOwnerConfig] = useState<OwnerConfigDoc>({
    trackingEnabled: true,
    retentionDays: 90,
    note: '',
  });
  const [savingNote, setSavingNote] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OperatorTab>('overview');
  const [chartWindow, setChartWindow] = useState<'hourly' | 'daily'>('hourly');
  const [clientDimension, setClientDimension] = useState<'device' | 'browser' | 'os'>('device');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoPulseExpress, setAutoPulseExpress] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const isVerifiedOwner = Boolean(
    user && user.emailVerified && user.email?.trim().toLowerCase() === OWNER_EMAIL
  );

  const refreshExpressOnly = useCallback(async () => {
    if (!authReady || !user || !isVerifiedOwner) return;
    try {
      const idToken = await user.getIdToken();
      const expressRes = await fetch('/api/owner/stats', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!expressRes.ok) return;
      const expressJson = (await expressRes.json()) as ExpressStatsPayload;
      setExpressStats(expressJson);
    } catch {
      // Silent background express refresh
    }
  }, [authReady, isVerifiedOwner, user]);

  const loadAllTelemetry = useCallback(async () => {
    if (!authReady || !user || !isVerifiedOwner) return;
    setLoadingData(true);
    setDataError(null);

    try {
      const idToken = await user.getIdToken();

      const expressRes = await fetch('/api/owner/stats', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!expressRes.ok) {
        const errPayload = (await expressRes.json().catch(() => ({}))) as { error?: string };
        throw new Error(errPayload.error || `Express stats returned HTTP ${expressRes.status}`);
      }
      const expressJson = (await expressRes.json()) as ExpressStatsPayload;
      setExpressStats(expressJson);

      try {
        const countSnap = await getCountFromServer(collection(db, 'telemetry_events'));
        setCloudTotalCount(countSnap.data().count);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'telemetry_events');
      }

      try {
        const q = query(
          collection(db, 'telemetry_events'),
          orderBy('createdAt', 'desc'),
          limit(400)
        );
        const snap = await getDocs(q);
        const rows: FirestoreTelemetryRow[] = snap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const ts = raw.createdAt as Timestamp | undefined;
          return {
            id: d.id,
            visitorId: String(raw.visitorId || ''),
            sessionId: String(raw.sessionId || ''),
            eventType: String(raw.eventType || ''),
            episodeId: String(raw.episodeId || ''),
            detail: String(raw.detail || ''),
            deviceType: String(raw.deviceType || 'desktop'),
            referrerHost: String(raw.referrerHost || 'direct'),
            cycle: typeof raw.cycle === 'number' ? raw.cycle : 1,
            createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        });
        setCloudRows(rows);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'telemetry_events');
      }

      try {
        const wq = query(
          collection(db, 'world_signals'),
          orderBy('createdAt', 'desc'),
          limit(150)
        );
        const wSnap = await getDocs(wq);
        const wRows: FirestoreWorldSignalRow[] = wSnap.docs.map((d) => {
          const raw = d.data() as Record<string, unknown>;
          const ts = raw.createdAt as Timestamp | undefined;
          return {
            countryCode: String(raw.countryCode || 'US'),
            countryName: String(raw.countryName || 'Unknown'),
            city: String(raw.city || ''),
            episodeId: String(raw.episodeId || ''),
            createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
          };
        });
        setWorldSignalRows(wRows);
      } catch {
        // Non-fatal fallback: geo still populates from Express telemetry
      }

      try {
        const cfgSnap = await getDoc(doc(db, 'owner_settings', 'telemetry_config'));
        if (cfgSnap.exists()) {
          const d = cfgSnap.data() as Partial<OwnerConfigDoc>;
          setOwnerConfig({
            trackingEnabled: d.trackingEnabled ?? true,
            retentionDays: typeof d.retentionDays === 'number' ? d.retentionDays : 90,
            note: typeof d.note === 'string' ? d.note : '',
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, 'owner_settings/telemetry_config');
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Unable to load owner telemetry.');
    } finally {
      setLoadingData(false);
    }
  }, [authReady, isVerifiedOwner, user]);

  useEffect(() => {
    if (authReady && isVerifiedOwner) {
      void loadAllTelemetry();
    }
  }, [authReady, isVerifiedOwner, loadAllTelemetry]);

  useEffect(() => {
    if (!autoPulseExpress || !authReady || !isVerifiedOwner) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshExpressOnly();
      }
    }, 30_000);
    return () => window.clearInterval(id);
  }, [autoPulseExpress, authReady, isVerifiedOwner, refreshExpressOnly]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAutoPulseExpress(false);
    await signOut(auth);
    setExpressStats(null);
    setCloudRows([]);
    setWorldSignalRows([]);
  };

  const handleSaveConfig = async () => {
    if (!user || !isVerifiedOwner) return;
    setSavingNote(true);
    setStatusMessage(null);
    try {
      await setDoc(doc(db, 'owner_settings', 'telemetry_config'), {
        trackingEnabled: ownerConfig.trackingEnabled,
        retentionDays: Math.max(1, Math.min(3650, Math.round(ownerConfig.retentionDays || 90))),
        note: ownerConfig.note.slice(0, 500),
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setStatusMessage('Operator settings saved to Firestore.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'owner_settings/telemetry_config');
    } finally {
      setSavingNote(false);
    }
  };

  const handleResetExpressBuffer = async () => {
    if (!user || !isVerifiedOwner) return;
    setStatusMessage(null);
    try {
      const idToken = await user.getIdToken();
      const res = await fetch('/api/owner/reset', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (!res.ok) throw new Error('Reset failed.');
      setStatusMessage('Express live session buffer cleared.');
      await loadAllTelemetry();
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Failed to reset Express counters.');
    }
  };

  const handleExportReport = () => {
    const report = {
      exportedAt: new Date().toISOString(),
      expressLive: expressStats,
      cloudSampleCount: cloudRows.length,
      cloudTotalCount,
      cloudSampleEvents: cloudRows,
      worldSignalsSample: worldSignalRows,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signal-1986-ga-insights-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const headers = [
      'Timestamp',
      'EventType',
      'EpisodeId',
      'Detail',
      'Device',
      'Referrer',
      'Cycle',
      'VisitorId',
      'SessionId',
    ];
    const rows = cloudRows.map((r) => [
      new Date(r.createdAtMs).toISOString(),
      r.eventType,
      r.episodeId,
      r.detail,
      r.deviceType,
      r.referrerHost,
      r.cycle,
      r.visitorId,
      r.sessionId,
    ]);
    const csvLines = [headers, ...rows].map((line) => line.map(escapeCsvCell).join(','));
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signal-1986-cloud-events-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cloudSummary = useMemo(() => {
    const visitors = new Set<string>();
    const sessions = new Set<string>();
    const sessionsByVisitor = new Map<string, Set<string>>();
    const sessionBounds = new Map<
      string,
      { minMs: number; maxMs: number; events: number; eps: Set<string>; engagedAction: boolean }
    >();
    const episodes: Record<string, number> = {};
    const puzzles: Record<string, number> = {};
    const endings: Record<string, number> = {};
    const devices: Record<string, number> = {};
    const referrers: Record<string, number> = {};
    const channels: Record<string, number> = {};
    const arcade: Record<string, number> = {};
    const cycles: Record<string, number> = {};
    let directSolves = 0;
    let assistSolves = 0;

    for (const r of cloudRows) {
      if (r.visitorId) visitors.add(r.visitorId);
      if (r.sessionId) {
        sessions.add(r.sessionId);
        if (r.visitorId) {
          const vs = sessionsByVisitor.get(r.visitorId) ?? new Set<string>();
          vs.add(r.sessionId);
          sessionsByVisitor.set(r.visitorId, vs);
        }
        const cur = sessionBounds.get(r.sessionId) ?? {
          minMs: r.createdAtMs,
          maxMs: r.createdAtMs,
          events: 0,
          eps: new Set<string>(),
          engagedAction: false,
        };
        cur.minMs = Math.min(cur.minMs, r.createdAtMs);
        cur.maxMs = Math.max(cur.maxMs, r.createdAtMs);
        cur.events += 1;
        if (r.episodeId) cur.eps.add(r.episodeId);
        if (
          r.eventType === 'puzzle_solved' ||
          r.eventType === 'ending_reached' ||
          r.eventType === 'arcade_played'
        ) {
          cur.engagedAction = true;
        }
        sessionBounds.set(r.sessionId, cur);
      }

      if (r.eventType === 'session_start') {
        devices[r.deviceType] = (devices[r.deviceType] || 0) + 1;
        referrers[r.referrerHost] = (referrers[r.referrerHost] || 0) + 1;
        const ch = classifyChannelClient(r.referrerHost);
        channels[ch] = (channels[ch] || 0) + 1;
        const cycLabel = r.cycle > 1 ? `Cycle ${r.cycle}` : 'Cycle 1';
        cycles[cycLabel] = (cycles[cycLabel] || 0) + 1;
      } else if (r.eventType === 'episode_start' && r.episodeId) {
        episodes[r.episodeId] = (episodes[r.episodeId] || 0) + 1;
      } else if (r.eventType === 'puzzle_solved' && r.detail) {
        puzzles[r.detail] = (puzzles[r.detail] || 0) + 1;
        if (r.detail.includes('_skip')) assistSolves += 1;
        else directSolves += 1;
      } else if (r.eventType === 'ending_reached' && r.detail) {
        endings[r.detail] = (endings[r.detail] || 0) + 1;
      } else if (r.eventType === 'arcade_played' && r.episodeId) {
        arcade[r.episodeId] = (arcade[r.episodeId] || 0) + 1;
      }
    }

    let returningVisitors = 0;
    for (const sSet of sessionsByVisitor.values()) {
      if (sSet.size > 1) returningVisitors += 1;
    }

    let engagedSessions = 0;
    let bounceSessions = 0;
    const durations: number[] = [];
    for (const sb of sessionBounds.values()) {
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

    const countries: Record<string, number> = {};
    const cities: Record<string, number> = {};
    for (const w of worldSignalRows) {
      countries[w.countryName] = (countries[w.countryName] || 0) + 1;
      if (w.city) {
        const key = `${w.city}, ${w.countryCode}`;
        cities[key] = (cities[key] || 0) + 1;
      }
    }

    return {
      uniqueVisitors: visitors.size,
      newVisitors: Math.max(0, visitors.size - returningVisitors),
      returningVisitors,
      uniqueSessions: sessions.size,
      engagedSessions,
      bounceSessions,
      avgDurSec,
      medianDurSec,
      directSolves,
      assistSolves,
      episodes,
      puzzles,
      endings,
      devices,
      referrers,
      channels,
      cycles,
      countries,
      cities,
      arcade,
    };
  }, [cloudRows, worldSignalRows]);

  // Unified GA Metrics (Express live + Cloud historical fallback/merge)
  const gaKpis = useMemo(() => {
    const exp = expressStats?.gaSummary;
    const totalVisitors = Math.max(
      expressStats?.uniqueVisitorsSinceBoot ?? 0,
      cloudSummary.uniqueVisitors
    );
    const totalSessions = Math.max(
      exp?.totalSessionsSinceBoot ?? 0,
      cloudSummary.uniqueSessions
    );
    const returningVisitors = Math.max(
      exp?.returningVisitorsCount ?? 0,
      cloudSummary.returningVisitors
    );
    const newVisitors = Math.max(0, totalVisitors - returningVisitors);
    const returningRatePct =
      totalVisitors > 0 ? Math.round((returningVisitors / totalVisitors) * 1000) / 10 : 0;

    const hasExpressRecords = (exp?.totalSessionsSinceBoot ?? 0) > 0;
    const engagementRatePct = hasExpressRecords
      ? exp!.engagementRatePct
      : cloudSummary.uniqueSessions > 0
      ? Math.round((cloudSummary.engagedSessions / cloudSummary.uniqueSessions) * 1000) / 10
      : 0;
    const bounceRatePct = hasExpressRecords
      ? exp!.bounceRatePct
      : cloudSummary.uniqueSessions > 0
      ? Math.round((cloudSummary.bounceSessions / cloudSummary.uniqueSessions) * 1000) / 10
      : 0;

    const avgDurationSec = hasExpressRecords ? exp!.avgSessionDurationSec : cloudSummary.avgDurSec;
    const medianDurationSec = hasExpressRecords
      ? exp!.medianSessionDurationSec
      : cloudSummary.medianDurSec;
    const eventsPerSession = hasExpressRecords
      ? exp!.eventsPerSession
      : cloudSummary.uniqueSessions > 0
      ? Math.round((cloudRows.length / cloudSummary.uniqueSessions) * 10) / 10
      : 0;

    const directSolves = Math.max(exp?.directSolveCount ?? 0, cloudSummary.directSolves);
    const assistSolves = Math.max(exp?.assistSolveCount ?? 0, cloudSummary.assistSolves);
    const solveDenom = directSolves + assistSolves;
    const directSolveRatePct =
      solveDenom > 0 ? Math.round((directSolves / solveDenom) * 1000) / 10 : 100;

    return {
      totalVisitors,
      newVisitors,
      returningVisitors,
      returningRatePct,
      totalSessions,
      engagementRatePct,
      bounceRatePct,
      avgDurationSec,
      medianDurationSec,
      eventsPerSession,
      directSolves,
      assistSolves,
      directSolveRatePct,
      totalShares: exp?.totalShares ?? 0,
      endingConversionPct: exp?.endingConversionPct ?? 0,
    };
  }, [cloudRows.length, cloudSummary, expressStats?.gaSummary, expressStats?.uniqueVisitorsSinceBoot]);

  const activitySeries = useMemo<TimeSeriesBucket[]>(() => {
    if (chartWindow === 'daily') {
      const expressDaily = expressStats?.daily ?? [];
      if (expressDaily.length > 1) {
        return expressDaily.map((d) => ({
          label: d.date.slice(5),
          primary: d.httpHits,
          secondary: d.sessions + d.puzzlesSolved,
          primaryLabel: 'Hits',
          secondaryLabel: 'Milestones',
        }));
      }
      const byDay = new Map<string, { total: number; solves: number }>();
      for (const row of cloudRows) {
        const day = new Date(row.createdAtMs).toISOString().slice(5, 10);
        const cur = byDay.get(day) ?? { total: 0, solves: 0 };
        cur.total += 1;
        if (row.eventType === 'puzzle_solved' || row.eventType === 'ending_reached') {
          cur.solves += 1;
        }
        byDay.set(day, cur);
      }
      return Array.from(byDay.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([date, vals]) => ({
          label: date,
          primary: vals.total,
          secondary: vals.solves,
          primaryLabel: 'Events',
          secondaryLabel: 'Solves',
        }));
    }

    const now = Date.now();
    const buckets: { startMs: number; label: string; events: number; milestones: number }[] = [];
    const currentHour = new Date(now);
    currentHour.setMinutes(0, 0, 0);
    for (let i = 11; i >= 0; i--) {
      const slotMs = currentHour.getTime() - i * 3600_000;
      const d = new Date(slotMs);
      const hh = String(d.getHours()).padStart(2, '0');
      buckets.push({ startMs: slotMs, label: `${hh}:00`, events: 0, milestones: 0 });
    }

    for (const r of cloudRows) {
      const idx = buckets.findIndex(
        (b) => r.createdAtMs >= b.startMs && r.createdAtMs < b.startMs + 3600_000
      );
      if (idx >= 0) {
        buckets[idx].events += 1;
        if (r.eventType === 'puzzle_solved' || r.eventType === 'ending_reached') {
          buckets[idx].milestones += 1;
        }
      }
    }

    if (cloudRows.length === 0 && expressStats?.recentEvents.length) {
      for (const ev of expressStats.recentEvents) {
        const ts = Date.parse(ev.timestamp);
        const idx = buckets.findIndex((b) => ts >= b.startMs && ts < b.startMs + 3600_000);
        if (idx >= 0) {
          buckets[idx].events += 1;
          if (ev.eventType === 'puzzle_solved' || ev.eventType === 'ending_reached') {
            buckets[idx].milestones += 1;
          }
        }
      }
    }

    return buckets.map((b) => ({
      label: b.label,
      primary: b.events,
      secondary: b.milestones,
      primaryLabel: 'Events',
      secondaryLabel: 'Solves & Endings',
    }));
  }, [chartWindow, cloudRows, expressStats]);

  const hourly24hSlots = useMemo<HourlyActivitySlot[]>(() => {
    if (expressStats?.hourly24h && expressStats.hourly24h.some((h) => h.events > 0)) {
      return expressStats.hourly24h;
    }
    const now = Date.now();
    const out: HourlyActivitySlot[] = [];
    const cur = new Date(now);
    cur.setUTCMinutes(0, 0, 0);
    for (let i = 23; i >= 0; i--) {
      const slotStart = cur.getTime() - i * 3600_000;
      const iso = new Date(slotStart).toISOString();
      const slot: HourlyActivitySlot = {
        hourKey: iso.slice(0, 13),
        label: `${iso.slice(11, 13)}:00`,
        sessions: 0,
        events: 0,
        puzzles: 0,
      };
      for (const r of cloudRows) {
        if (r.createdAtMs >= slotStart && r.createdAtMs < slotStart + 3600_000) {
          slot.events += 1;
          if (r.eventType === 'session_start') slot.sessions += 1;
          if (r.eventType === 'puzzle_solved') slot.puzzles += 1;
        }
      }
      out.push(slot);
    }
    return out;
  }, [cloudRows, expressStats?.hourly24h]);

  const mergedEpisodes = useMemo(
    () => mergeCounts(cloudSummary.episodes, expressStats?.episodeStarts ?? {}),
    [cloudSummary.episodes, expressStats]
  );
  const mergedPuzzles = useMemo(
    () => mergeCounts(cloudSummary.puzzles, expressStats?.puzzlesSolved ?? {}),
    [cloudSummary.puzzles, expressStats]
  );
  const mergedEndings = useMemo(
    () => mergeCounts(cloudSummary.endings, expressStats?.endingsReached ?? {}),
    [cloudSummary.endings, expressStats]
  );
  const mergedReferrers = useMemo(
    () => mergeCounts(expressStats?.referrerCounts ?? {}, cloudSummary.referrers),
    [cloudSummary.referrers, expressStats]
  );
  const mergedChannels = useMemo(
    () => mergeCounts(expressStats?.channelCounts ?? {}, cloudSummary.channels),
    [cloudSummary.channels, expressStats]
  );
  const mergedCountries = useMemo(
    () => mergeCounts(expressStats?.countryCounts ?? {}, cloudSummary.countries),
    [cloudSummary.countries, expressStats]
  );
  const mergedCities = useMemo(
    () => mergeCounts(expressStats?.cityCounts ?? {}, cloudSummary.cities),
    [cloudSummary.cities, expressStats]
  );
  const mergedCycles = useMemo(
    () => mergeCounts(expressStats?.cycleCounts ?? {}, cloudSummary.cycles),
    [cloudSummary.cycles, expressStats]
  );

  const campaignFunnelSteps = useMemo(() => {
    const sess = gaKpis.totalSessions;
    const s1e1 = mergedEpisodes.s1e1 ?? 0;
    const s1Clear = mergedEpisodes.s1e5 ?? 0;
    const s2Enter = mergedEpisodes.s2e1 ?? 0;
    const s3Enter = mergedEpisodes.s3e1 ?? 0;
    const endingTotal = Object.values(mergedEndings).reduce((a, b) => a + b, 0);
    return [
      { id: 'sess', label: 'Session Starts', count: Math.max(sess, s1e1) },
      { id: 's1e1', label: 'S1 E1 Started', count: s1e1 },
      { id: 's1e5', label: 'S1 Finale Reached', count: s1Clear },
      { id: 's2e1', label: 'Season 2 Entered', count: s2Enter },
      { id: 's3e1', label: 'Season 3 Entered', count: s3Enter },
      { id: 'end', label: 'Ending Reached', count: endingTotal },
    ];
  }, [gaKpis.totalSessions, mergedEndings, mergedEpisodes]);

  const clientItems = useMemo(() => {
    if (clientDimension === 'browser') {
      return topEntries(expressStats?.browserCounts ?? {}, 6);
    }
    if (clientDimension === 'os') {
      return topEntries(expressStats?.osCounts ?? {}, 6);
    }
    return topEntries(mergeCounts(expressStats?.deviceCounts ?? {}, cloudSummary.devices), 6);
  }, [clientDimension, cloudSummary.devices, expressStats]);

  const filteredLiveEvents = useMemo(() => {
    const list = expressStats?.recentEvents ?? [];
    const q = searchQuery.trim().toLowerCase();
    return list.filter((ev) => {
      if (eventFilter !== 'all' && ev.eventType !== eventFilter) return false;
      if (!q) return true;
      return (
        ev.eventType.toLowerCase().includes(q) ||
        ev.episodeId.toLowerCase().includes(q) ||
        ev.detail.toLowerCase().includes(q) ||
        ev.visitorId.toLowerCase().includes(q) ||
        ev.browser.toLowerCase().includes(q)
      );
    });
  }, [expressStats, eventFilter, searchQuery]);

  const filteredCloudRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cloudRows.filter((r) => {
      if (eventFilter !== 'all' && r.eventType !== eventFilter) return false;
      if (!q) return true;
      return (
        r.eventType.toLowerCase().includes(q) ||
        r.episodeId.toLowerCase().includes(q) ||
        r.detail.toLowerCase().includes(q) ||
        r.visitorId.toLowerCase().includes(q) ||
        r.referrerHost.toLowerCase().includes(q)
      );
    });
  }, [cloudRows, eventFilter, searchQuery]);

  const totalPuzzlesSolved = Object.values(mergedPuzzles).reduce((a, b) => a + b, 0);
  const totalEndingsReached = Object.values(mergedEndings).reduce((a, b) => a + b, 0);

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#04060a]/92 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ownerTelemetryTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="my-auto flex max-h-[calc(100dvh-1.25rem)] w-full max-w-[1400px] flex-col overflow-hidden border border-[#283546] bg-[#070b11] shadow-2xl sm:max-h-[93dvh]"
      >
        {/* Top Operator Bar */}
        <div className="relative shrink-0 overflow-hidden border-b border-[#1c2635] bg-[#080d14] px-3 py-2.5 sm:px-6 sm:py-3.5">
          {isVerifiedOwner && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 opacity-25">
              <OscilloscopeCanvas
                heightClass="h-5 sm:h-6"
                grid={false}
                color="#d99b43"
                secondaryColor="#5ba4a4"
                frequency={expressStats && expressStats.activeNow > 0 ? 3.2 : 1.8}
                amplitude={expressStats && expressStats.activeNow > 0 ? 0.58 : 0.28}
                noise={0.08}
                speed={expressStats && expressStats.activeNow > 0 ? 1.5 : 0.8}
              />
            </div>
          )}

          <div className="relative flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center border border-[#d99b43]/45 bg-[#120e08] text-[#eab867] sm:h-10 sm:w-10">
                <Radio className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 font-mono text-[10px] text-[#9aa7b8] sm:gap-2 sm:text-xs">
                  <span className="shrink-0 text-[#d99b43]">GA4 · 86.6 FM INSIGHTS</span>
                  <span aria-hidden="true" className="hidden sm:inline">
                    ·
                  </span>
                  <span className="hidden truncate font-mono sm:inline">{OWNER_EMAIL}</span>
                  {expressStats && isVerifiedOwner && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="shrink-0 tabular-nums text-[#70c7c4]">
                        Up {formatDuration(expressStats.uptimeSec)}
                      </span>
                    </>
                  )}
                </div>
                <h2
                  id="ownerTelemetryTitle"
                  className="truncate font-display text-lg font-semibold leading-tight tracking-tight text-[#f0f4f8] sm:text-2xl"
                >
                  Signal 1986 Operator Analytics
                </h2>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {isVerifiedOwner && (
                <>
                  <button
                    type="button"
                    aria-pressed={autoPulseExpress}
                    onClick={() => setAutoPulseExpress((v) => !v)}
                    title="Toggle 30s live Express polling"
                    className={`hidden items-center gap-1.5 whitespace-nowrap shrink-0 border px-2.5 py-1.5 font-mono text-xs transition-colors md:inline-flex ${
                      autoPulseExpress
                        ? 'border-[#5ba4a4] bg-[#5ba4a4]/15 text-[#70c7c4]'
                        : 'border-[#222e3e] bg-[#0c121b] text-[#9aa7b8] hover:text-[#f0f4f8]'
                    }`}
                  >
                    <Activity className="h-3.5 w-3.5" />
                    {autoPulseExpress ? 'Live 30s On' : 'Live 30s Off'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void loadAllTelemetry()}
                    disabled={loadingData}
                    aria-label="Refresh telemetry"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border border-[#222e3e] bg-[#0c121b] px-2.5 py-1.5 font-mono text-xs text-[#dce3ec] transition-colors touch-manipulation hover:border-[#d99b43] hover:text-[#f0f4f8] disabled:opacity-50 sm:min-h-[36px] sm:min-w-0 sm:px-3"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 text-[#5ba4a4] ${loadingData ? 'animate-spin' : ''}`}
                    />
                    <span className="hidden sm:inline">Refresh</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportReport}
                    disabled={!expressStats && cloudRows.length === 0}
                    className="hidden items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#222e3e] bg-[#0c121b] px-3 py-1.5 font-mono text-xs text-[#dce3ec] transition-colors hover:border-[#d99b43] hover:text-[#f0f4f8] lg:inline-flex disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5 text-[#d99b43]" />
                    JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    aria-label="Sign out"
                    className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border border-[#3a2525] bg-[#160d0d] px-2.5 py-1.5 font-mono text-xs text-[#fca5a5] transition-colors touch-manipulation hover:border-[#ef4444] sm:min-h-[36px] sm:min-w-0 sm:px-3"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Sign Out</span>
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close operator telemetry console"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center text-[#9aa7b8] transition-colors touch-manipulation hover:text-[#f0f4f8] sm:min-h-[36px] sm:min-w-[36px]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Main Scroll Area */}
        <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll p-3 sm:p-5 lg:p-6">
          {!authReady ? (
            <div className="space-y-4 py-8">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-24 animate-pulse border border-[#1a2330] bg-[#0b1017]" />
                ))}
              </div>
              <p className="text-center font-mono text-xs text-[#9aa7b8]">
                Checking operator session...
              </p>
            </div>
          ) : !user ? (
            <div className="mx-auto my-6 max-w-md space-y-5 border border-[#1f2937] bg-[#0b1017] p-6 text-center sm:p-7">
              <div className="mx-auto flex h-12 w-12 items-center justify-center border border-[#d99b43]/40 bg-[#141008] text-[#eab867]">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">
                  Private Operator Access
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#a9b4c2]">
                  Sign in with <span className="font-mono text-[#eab867]">{OWNER_EMAIL}</span> to
                  inspect live Express server telemetry and persistent Firestore analytics.
                </p>
              </div>
              {authError && (
                <p className="border border-red-500/40 bg-red-950/30 p-2.5 font-mono text-xs text-red-300">
                  {authError}
                </p>
              )}
              <button
                type="button"
                onClick={() => void handleSignIn()}
                disabled={authBusy}
                className="min-h-[44px] w-full bg-[#d99b43] px-4 py-2.5 text-xs font-semibold tracking-[0.14em] text-[#07090d] transition-colors touch-manipulation hover:bg-[#eab867] disabled:opacity-50"
              >
                {authBusy ? 'Opening Google Sign-In...' : 'Sign In with Google'}
              </button>
            </div>
          ) : !isVerifiedOwner ? (
            <div className="mx-auto my-6 max-w-md space-y-4 border border-red-500/40 bg-[#140b0d] p-6 text-center sm:p-7">
              <ShieldAlert className="mx-auto h-9 w-9 text-red-400" />
              <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">Access Denied</h3>
              <p className="text-sm leading-relaxed text-[#cbd5e1]">
                Signed in as{' '}
                <span className="font-mono text-red-300">{user.email || 'unknown'}</span>. Both the
                Express backend and Firestore security rules allow operator telemetry only for the
                creator account.
              </p>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="min-h-[44px] border border-[#3a2626] bg-[#1f1012] px-4 py-2 font-mono text-xs text-[#fca5a5] touch-manipulation hover:border-red-400"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <div className="space-y-4 sm:space-y-5">
              {dataError && (
                <div className="border border-red-500/40 bg-red-950/30 p-3 font-mono text-xs text-red-200">
                  {dataError}
                </div>
              )}
              {statusMessage && (
                <div className="border border-[#5ba4a4]/40 bg-[#0c1b1d] p-2.5 font-mono text-xs text-[#70c7c4]">
                  {statusMessage}
                </div>
              )}

              {/* GA4-Style 6-Card Executive KPI Strip */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6 lg:gap-3">
                <div className="border border-[#1e2937] bg-[#0b1017] p-3 sm:p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#9aa7b8]">
                    <span className="truncate">Active Live</span>
                    <Activity
                      className={`h-3.5 w-3.5 shrink-0 ${
                        expressStats?.activeNow ? 'text-[#16a34a]' : 'text-[#5ba4a4]'
                      }`}
                    />
                  </div>
                  <div className="mt-1 flex items-baseline gap-2">
                    <strong className="font-mono text-2xl font-semibold tabular-nums text-[#f0f4f8]">
                      {expressStats?.activeNow ?? 0}
                    </strong>
                    {expressStats && expressStats.activeNow > 0 && (
                      <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#4ade80]">
                        <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#16a34a]" />
                        Now
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#8f9cab]">
                    {expressStats?.totalHttpPageHits ?? 0} HTTP hits
                  </p>
                </div>

                <div className="border border-[#1e2937] bg-[#0b1017] p-3 sm:p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#9aa7b8]">
                    <span className="truncate">Users &amp; Sessions</span>
                    <Users className="h-3.5 w-3.5 shrink-0 text-[#eab867]" />
                  </div>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#f0f4f8]">
                    {gaKpis.totalVisitors}
                  </strong>
                  <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#8f9cab]">
                    {gaKpis.totalSessions} sess · {gaKpis.returningRatePct}% ret
                  </p>
                </div>

                <div className="border border-[#1e2937] bg-[#0b1017] p-3 sm:p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#9aa7b8]">
                    <span className="truncate">Engagement Rate</span>
                    <TrendingUp className="h-3.5 w-3.5 shrink-0 text-[#77c294]" />
                  </div>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#f0f4f8]">
                    {gaKpis.engagementRatePct}%
                  </strong>
                  <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#8f9cab]">
                    {gaKpis.bounceRatePct}% bounce · {gaKpis.eventsPerSession} ev/ses
                  </p>
                </div>

                <div className="border border-[#1e2937] bg-[#0b1017] p-3 sm:p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#9aa7b8]">
                    <span className="truncate">Avg Session Time</span>
                    <Clock className="h-3.5 w-3.5 shrink-0 text-[#70c7c4]" />
                  </div>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#f0f4f8]">
                    {formatDuration(gaKpis.avgDurationSec)}
                  </strong>
                  <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#8f9cab]">
                    Median {formatDuration(gaKpis.medianDurationSec)}
                  </p>
                </div>

                <div className="border border-[#1e2937] bg-[#0b1017] p-3 sm:p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#9aa7b8]">
                    <span className="truncate">Direct Solve Rate</span>
                    <Award className="h-3.5 w-3.5 shrink-0 text-[#d99b43]" />
                  </div>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#f0f4f8]">
                    {gaKpis.directSolveRatePct}%
                  </strong>
                  <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#8f9cab]">
                    {totalPuzzlesSolved} solves · {gaKpis.assistSolves} assist
                  </p>
                </div>

                <div className="border border-[#1e2937] bg-[#0b1017] p-3 sm:p-3.5">
                  <div className="flex items-center justify-between text-[11px] text-[#9aa7b8]">
                    <span className="truncate">Endings &amp; Shares</span>
                    <Share2 className="h-3.5 w-3.5 shrink-0 text-[#91c0ee]" />
                  </div>
                  <strong className="mt-1 block font-mono text-2xl font-semibold tabular-nums text-[#f0f4f8]">
                    {totalEndingsReached}
                  </strong>
                  <p className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#8f9cab]">
                    {gaKpis.totalShares} cards shared · {cloudTotalCount} cloud
                  </p>
                </div>
              </div>

              {/* GA Workspace Navigation Tabs & Filters */}
              <div className="flex flex-col gap-2.5 border-b border-[#1c2635] pb-2.5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-nowrap gap-1.5 overflow-x-auto cockpit-scroll pb-0.5">
                  {(
                    [
                      { id: 'overview', label: 'Overview' },
                      { id: 'acquisition', label: 'Acquisition & Geo' },
                      { id: 'behavior', label: 'Behavior & Funnel' },
                      { id: 'live', label: `Real-Time (${expressStats?.activeNow ?? 0})` },
                      { id: 'cloud', label: `Cloud Archive (${cloudRows.length})` },
                      { id: 'settings', label: 'Controls' },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setActiveTab(t.id)}
                      className={`inline-flex min-h-[44px] items-center whitespace-nowrap shrink-0 border px-3 font-mono text-xs transition-colors touch-manipulation sm:min-h-[36px] sm:px-3.5 ${
                        activeTab === t.id
                          ? 'border-[#d99b43] bg-[#d99b43]/16 font-medium text-[#f7dfad]'
                          : 'border-[#1f2937] bg-[#0b1017] text-[#9aa7b8] hover:border-[#334155] hover:text-[#f0f4f8]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {(activeTab === 'live' || activeTab === 'cloud') && (
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <div className="relative flex-1 sm:flex-initial">
                      <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8f9cab]" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Filter visitor, episode..."
                        className="min-h-[44px] w-full border border-[#1f2937] bg-[#0b1017] py-1.5 pr-2.5 pl-8 font-mono text-base text-[#f0f4f8] placeholder-[#8f9cab] focus:border-[#d99b43] focus:outline-none sm:min-h-[36px] sm:w-52 sm:text-xs"
                      />
                    </div>
                    <select
                      value={eventFilter}
                      onChange={(e) => setEventFilter(e.target.value)}
                      aria-label="Filter telemetry event type"
                      className="min-h-[44px] w-full border border-[#1f2937] bg-[#0b1017] px-2.5 py-1.5 font-mono text-base text-[#dce3ec] focus:border-[#d99b43] focus:outline-none sm:min-h-[36px] sm:w-auto sm:text-xs"
                    >
                      <option value="all">All Events</option>
                      <option value="session_start">Session Starts</option>
                      <option value="episode_start">Episode Starts</option>
                      <option value="puzzle_solved">Puzzles Solved</option>
                      <option value="ending_reached">Endings Reached</option>
                      <option value="arcade_played">Arcade Visits</option>
                      {activeTab === 'live' && <option value="funnel_step">Funnel Steps</option>}
                      {activeTab === 'live' && <option value="episode_share">Card Shares</option>}
                      {activeTab === 'live' && <option value="screen_view">Screen Views</option>}
                    </select>
                  </div>
                )}
              </div>

              {/* TAB 1: GA OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setChartWindow('hourly')}
                        className={`inline-flex min-h-[40px] items-center whitespace-nowrap shrink-0 border px-3 font-mono text-[11px] transition-colors touch-manipulation sm:min-h-[30px] sm:px-2.5 ${
                          chartWindow === 'hourly'
                            ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f7dfad]'
                            : 'border-[#1f2937] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                        }`}
                      >
                        Last 12 Hours
                      </button>
                      <button
                        type="button"
                        onClick={() => setChartWindow('daily')}
                        className={`inline-flex min-h-[40px] items-center whitespace-nowrap shrink-0 border px-3 font-mono text-[11px] transition-colors touch-manipulation sm:min-h-[30px] sm:px-2.5 ${
                          chartWindow === 'daily'
                            ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f7dfad]'
                            : 'border-[#1f2937] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                        }`}
                      >
                        Daily Trend
                      </button>
                    </div>
                    <SignalActivityChart
                      title={
                        chartWindow === 'hourly'
                          ? 'Signal Activity Pulse (Last 12 Hours)'
                          : 'Daily Traffic & Investigation Trend'
                      }
                      subtitle={
                        chartWindow === 'hourly'
                          ? 'Hourly player milestones vs. puzzle & ending completions'
                          : 'Aggregated Express page hits and Firestore player milestones by day'
                      }
                      series={activitySeries}
                      primaryName={chartWindow === 'hourly' ? 'Events' : 'Hits / Events'}
                      secondaryName="Solves & Endings"
                      emptyLabel="No activity recorded for this window yet."
                    />
                  </div>

                  <HourlyHeatmapStrip slots={hourly24hSlots} />

                  <HomepageAcquisitionFunnel funnel={expressStats?.acquisitionFunnel} />

                  <div className="grid gap-4 lg:grid-cols-2">
                    <CohortQualitySplitCard
                      newVisitors={gaKpis.newVisitors}
                      returningVisitors={gaKpis.returningVisitors}
                      directSolves={gaKpis.directSolves}
                      assistSolves={gaKpis.assistSolves}
                      engagedRatePct={gaKpis.engagementRatePct}
                      bounceRatePct={gaKpis.bounceRatePct}
                    />
                    <DonutDistributionChart
                      title="Acquisition Channel Grouping"
                      items={topEntries(mergedChannels, 6)}
                      centerLabel="Sessions"
                      emptyLabel="Channel attribution populates on new session starts."
                    />
                  </div>
                </div>
              )}

              {/* TAB 2: ACQUISITION, GEOGRAPHY & TECHNOLOGY */}
              {activeTab === 'acquisition' && (
                <div className="space-y-4">
                  <div className="grid gap-4 lg:grid-cols-2">
                    <DonutDistributionChart
                      title="Acquisition Channels"
                      items={topEntries(mergedChannels, 6)}
                      centerLabel="Channels"
                      emptyLabel="No session channel attributions yet."
                    />
                    <div>
                      <div className="mb-2 flex items-center justify-end gap-1.5">
                        {(
                          [
                            { id: 'device', label: 'Devices' },
                            { id: 'browser', label: 'Browsers' },
                            { id: 'os', label: 'OS' },
                          ] as const
                        ).map((dim) => (
                          <button
                            key={dim.id}
                            type="button"
                            onClick={() => setClientDimension(dim.id)}
                            className={`inline-flex min-h-[40px] items-center whitespace-nowrap shrink-0 border px-3 font-mono text-[11px] transition-colors touch-manipulation sm:min-h-[30px] sm:px-2.5 ${
                              clientDimension === dim.id
                                ? 'border-[#5ba4a4] bg-[#5ba4a4]/15 text-[#70c7c4]'
                                : 'border-[#1f2937] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                            }`}
                          >
                            {dim.label}
                          </button>
                        ))}
                      </div>
                      <DonutDistributionChart
                        title={`Client Technology (${clientDimension.toUpperCase()})`}
                        items={clientItems}
                        centerLabel={clientDimension}
                        emptyLabel="Client distribution populates as new sessions connect."
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                    <HorizontalBarBreakdown
                      title="Shared Episode Invites"
                      subtitle="Sessions arriving via ?ep= share links"
                      items={topEntries(expressStats?.sharedEpReferrals ?? {}, 8)}
                      accentColor="#eab867"
                      labelResolver={resolveEpisodeLabel}
                      emptyLabel="No visitors arrived via shared episode links yet."
                    />
                    <HorizontalBarBreakdown
                      title="Top Countries"
                      subtitle="Coarse IP & world signal relay breakdown"
                      items={topEntries(mergedCountries, 8)}
                      accentColor="#70c7c4"
                      emptyLabel="No country signals recorded yet."
                    />
                    <HorizontalBarBreakdown
                      title="Top City Relays"
                      subtitle="Anonymized city-level hubs"
                      items={topEntries(mergedCities, 8)}
                      accentColor="#d99b43"
                      emptyLabel="City hubs appear as players connect with location pulse."
                    />
                    <HorizontalBarBreakdown
                      title="Referrer Hostnames"
                      subtitle="Source domains bringing visitors"
                      items={topEntries(mergedReferrers, 8)}
                      accentColor="#91c0ee"
                      emptyLabel="No referrer data captured yet."
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: BEHAVIOR, RETENTION FUNNEL & ENGAGEMENT */}
              {activeTab === 'behavior' && (
                <div className="space-y-4">
                  <HomepageAcquisitionFunnel funnel={expressStats?.acquisitionFunnel} />
                  <CampaignFunnelExploration steps={campaignFunnelSteps} />

                  <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
                    <EpisodeFunnelMatrix
                      episodeStarts={mergedEpisodes}
                      puzzlesSolved={mergedPuzzles}
                    />
                    <div className="space-y-4">
                      <DonutDistributionChart
                        title="Endings Reached"
                        items={topEntries(mergedEndings, 6)}
                        centerLabel="Endings"
                        labelResolver={resolveEndingTitle}
                        emptyLabel="No Season 3 endings recorded yet."
                      />
                      <DonutDistributionChart
                        title="Campaign Cycle Depth"
                        items={topEntries(mergedCycles, 5)}
                        centerLabel="Sessions"
                        emptyLabel="Cycle counts appear as investigators begin runs."
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <HorizontalBarBreakdown
                      title="Top Puzzles Solved"
                      subtitle="Direct completions vs. guided assists"
                      items={topEntries(mergedPuzzles, 8)}
                      accentColor="#5ba4a4"
                      labelResolver={resolvePuzzleTitle}
                      emptyLabel="No puzzles solved yet."
                    />
                    <HorizontalBarBreakdown
                      title="Episode Snapshot Shares"
                      subtitle="Cards generated & shared to social apps"
                      items={topEntries(expressStats?.sharesByEpisode ?? {}, 8)}
                      accentColor="#eab867"
                      emptyLabel="No episode snapshot cards shared in this server boot yet."
                    />
                    <HorizontalBarBreakdown
                      title="Screens & Arcade Visits"
                      subtitle="Express screen & Orbit Arcade engagement"
                      items={topEntries(
                        mergeCounts(expressStats?.screenViews ?? {}, cloudSummary.arcade),
                        8
                      )}
                      accentColor="#91c0ee"
                      emptyLabel="No screen transitions recorded yet."
                    />
                  </div>
                </div>
              )}

              {/* TAB 4: EXPRESS REAL-TIME */}
              {activeTab === 'live' && (
                <div className="space-y-4">
                  <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                          Active Live Sessions
                        </h4>
                        <p className="text-xs text-[#939fae]">
                          Players sending heartbeats to Express within the last 90 seconds
                        </p>
                      </div>
                      <span className="shrink-0 font-mono text-xs tabular-nums text-[#70c7c4]">
                        {expressStats?.liveSessions.length ?? 0} online
                      </span>
                    </div>

                    <div className="mt-3 max-h-72 overflow-auto cockpit-scroll">
                      <table className="w-full min-w-[420px] text-left font-mono text-xs sm:min-w-0">
                        <thead className="sticky top-0 bg-[#0b1017]">
                          <tr className="border-b border-[#1c2635] text-[11px] text-[#939fae]">
                            <th className="py-2 pr-3 font-normal">Visitor</th>
                            <th className="py-2 pr-3 font-normal">Screen &amp; Chapter</th>
                            <th className="hidden py-2 pr-3 font-normal md:table-cell">Client</th>
                            <th className="hidden py-2 pr-3 font-normal sm:table-cell">Referrer</th>
                            <th className="py-2 text-right font-normal">Session / Idle</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(expressStats?.liveSessions ?? []).map((s) => (
                            <tr
                              key={s.sessionId}
                              className="h-10 border-b border-[#131b26] text-[#dce3ec] transition-colors hover:bg-[#101722]"
                            >
                              <td className="py-2 pr-3 text-[#eab867]">{s.visitorId}</td>
                              <td className="py-2 pr-3">
                                {s.currentScreen} · {s.currentEpisode} (C{s.cycle})
                              </td>
                              <td className="hidden py-2 pr-3 text-[#9aa7b8] md:table-cell">
                                {s.deviceType} / {s.os} / {s.browser}
                              </td>
                              <td className="hidden py-2 pr-3 text-[#9aa7b8] sm:table-cell">
                                {s.referrerHost}
                              </td>
                              <td className="py-2 text-right tabular-nums text-[#70c7c4]">
                                {formatDuration(s.durationSec)} · {s.idleSec}s ago
                              </td>
                            </tr>
                          ))}
                          {(expressStats?.liveSessions.length ?? 0) === 0 && (
                            <tr>
                              <td colSpan={5} className="py-8 text-center text-[#939fae]">
                                No active sessions in the last 90 seconds. Click Refresh to poll
                                Express.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-5">
                    <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                      Recent Express Event Stream
                    </h4>
                    <div className="mt-3 max-h-64 space-y-1.5 overflow-y-auto cockpit-scroll font-mono text-xs">
                      {filteredLiveEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="flex flex-wrap items-center justify-between gap-2 border-b border-[#131b26] py-1.5 hover:bg-[#101722]"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="tabular-nums text-[#939fae]">
                              {ev.timestamp.slice(11, 19)}
                            </span>
                            <span className="text-[#eab867]">{ev.eventType}</span>
                            <span aria-hidden="true" className="text-[#39495e]">
                              ·
                            </span>
                            <span className="text-[#e6eaef]">
                              {ev.detail || ev.episodeId || 'root'}
                            </span>
                          </div>
                          <span className="text-[#9aa7b8]">
                            {ev.visitorId} · {ev.deviceType} / {ev.browser}
                          </span>
                        </div>
                      ))}
                      {filteredLiveEvents.length === 0 && (
                        <p className="py-6 text-center text-[#939fae]">
                          No matching live events recorded in this Express server window.
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 5: FIRESTORE CLOUD ARCHIVE */}
              {activeTab === 'cloud' && (
                <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                        Persistent Cloud Milestone Log
                      </h4>
                      <p className="text-xs text-[#939fae]">
                        Showing {filteredCloudRows.length} matching records from {cloudTotalCount}{' '}
                        total Firestore events
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={cloudRows.length === 0}
                        className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#243040] bg-[#0d141f] px-3 py-1.5 font-mono text-xs text-[#dce3ec] hover:border-[#70c7c4] disabled:opacity-50 sm:min-h-[34px]"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#70c7c4]" />
                        Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={handleExportReport}
                        disabled={!expressStats && cloudRows.length === 0}
                        className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#243040] bg-[#0d141f] px-3 py-1.5 font-mono text-xs text-[#dce3ec] hover:border-[#d99b43] disabled:opacity-50 sm:min-h-[34px]"
                      >
                        <Download className="h-3.5 w-3.5 text-[#d99b43]" />
                        Export JSON
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 max-h-[390px] overflow-auto cockpit-scroll">
                    <table className="w-full min-w-[440px] text-left font-mono text-xs sm:min-w-0">
                      <thead className="sticky top-0 bg-[#0b1017]">
                        <tr className="border-b border-[#1c2635] text-[11px] text-[#939fae]">
                          <th className="py-2 pr-3 font-normal">Timestamp</th>
                          <th className="py-2 pr-3 font-normal">Event</th>
                          <th className="py-2 pr-3 font-normal">Episode / Detail</th>
                          <th className="hidden py-2 pr-3 font-normal sm:table-cell">Device</th>
                          <th className="hidden py-2 pr-3 font-normal md:table-cell">Referrer</th>
                          <th className="py-2 text-right font-normal">Visitor</th>
                        </tr>
                      </thead>
                      <tbody>
                        {loadingData && cloudRows.length === 0 ? (
                          [0, 1, 2, 3, 4].map((idx) => (
                            <tr key={idx} className="h-10 border-b border-[#131b26]">
                              <td colSpan={6} className="py-2">
                                <div className="h-4 animate-pulse bg-[#131b26]" />
                              </td>
                            </tr>
                          ))
                        ) : (
                          filteredCloudRows.map((r) => (
                            <tr
                              key={r.id}
                              className="h-10 border-b border-[#131b26] text-[#dce3ec] transition-colors hover:bg-[#101722]"
                            >
                              <td className="py-2 pr-3 whitespace-nowrap tabular-nums text-[#9aa7b8]">
                                <span className="sm:hidden">
                                  {new Date(r.createdAtMs).toLocaleString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                                <span className="hidden sm:inline">
                                  {new Date(r.createdAtMs).toLocaleString()}
                                </span>
                              </td>
                              <td className="py-2 pr-3 text-[#eab867]">{r.eventType}</td>
                              <td className="py-2 pr-3">
                                {r.episodeId || '—'} {r.detail ? `· ${r.detail}` : ''}
                              </td>
                              <td className="hidden py-2 pr-3 text-[#9aa7b8] sm:table-cell">
                                {r.deviceType}
                              </td>
                              <td className="hidden py-2 pr-3 text-[#9aa7b8] md:table-cell">
                                {r.referrerHost}
                              </td>
                              <td className="py-2 text-right text-[#70c7c4]">
                                {r.visitorId.slice(0, 12)}
                              </td>
                            </tr>
                          ))
                        )}
                        {!loadingData && filteredCloudRows.length === 0 && (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-[#939fae]">
                              No Firestore milestone events match the current filter.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 6: OPERATOR CONTROLS & NOTES */}
              {activeTab === 'settings' && (
                <div className="grid gap-4 lg:grid-cols-2">
                  <div className="border border-[#1e2937] bg-[#0b1017] p-4 sm:p-5">
                    <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                      Personal Operator Notes
                    </h4>
                    <p className="mt-1 text-xs text-[#939fae]">
                      Stored privately in Firestore (
                      <span className="font-mono">owner_settings/telemetry_config</span>) for{' '}
                      {OWNER_EMAIL}.
                    </p>
                    <textarea
                      value={ownerConfig.note}
                      onChange={(e) =>
                        setOwnerConfig((prev) => ({ ...prev, note: e.target.value }))
                      }
                      maxLength={500}
                      rows={4}
                      placeholder="Log release dates, promotional links, or observed player drop-off points..."
                      className="mt-3 w-full border border-[#1f2937] bg-[#070a0f] p-3 text-base leading-relaxed text-[#f0f4f8] focus:border-[#d99b43] focus:outline-none sm:text-xs"
                    />
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-[#939fae]">
                        {ownerConfig.note.length} / 500 characters
                      </span>
                      <button
                        type="button"
                        disabled={savingNote}
                        onClick={() => void handleSaveConfig()}
                        className="min-h-[44px] w-full bg-[#d99b43] px-4 py-2 text-xs font-semibold tracking-[0.12em] text-[#07090d] transition-colors touch-manipulation hover:bg-[#eab867] disabled:opacity-50 sm:min-h-[36px] sm:w-auto"
                      >
                        {savingNote ? 'Saving...' : 'Save Note'}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-4 border border-[#1e2937] bg-[#0b1017] p-4 sm:p-5">
                    <div>
                      <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                        Express Server Maintenance
                      </h4>
                      <p className="mt-1 text-xs text-[#939fae]">
                        Manage live polling, export JSON/CSV reports, or clear the in-memory
                        Express session buffer.
                      </p>
                    </div>

                    <div className="space-y-2 border-t border-[#161f2b] pt-3 text-xs text-[#a9b4c2]">
                      <div className="flex justify-between gap-2 font-mono">
                        <span>Express Boot Time</span>
                        <span className="text-right text-[#e2e8f0]">
                          {expressStats
                            ? new Date(expressStats.serverStartedAt).toLocaleString()
                            : '—'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 font-mono">
                        <span>World Signals Sampled</span>
                        <span className="inline-flex items-center gap-1.5 text-right text-[#70c7c4]">
                          <Globe2 className="h-3.5 w-3.5" />
                          {worldSignalRows.length} hubs
                        </span>
                      </div>
                      <div className="flex justify-between gap-2 font-mono">
                        <span>Authenticated Operator</span>
                        <span className="truncate text-right text-[#70c7c4]">{user.email}</span>
                      </div>
                      <div className="flex justify-between gap-2 font-mono">
                        <span>Shortcut Access</span>
                        <span className="text-right text-[#eab867]">?owner=1 · Ctrl+Shift+O</span>
                      </div>
                    </div>

                    <div className="flex flex-col gap-2 pt-1 sm:flex-row sm:flex-wrap sm:gap-2.5">
                      <button
                        type="button"
                        aria-pressed={autoPulseExpress}
                        onClick={() => setAutoPulseExpress((v) => !v)}
                        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-2 border px-3.5 py-2 font-mono text-xs transition-colors touch-manipulation sm:min-h-[36px] sm:w-auto ${
                          autoPulseExpress
                            ? 'border-[#5ba4a4] bg-[#5ba4a4]/15 text-[#70c7c4]'
                            : 'border-[#253244] bg-[#0e1520] text-[#e2e8f0] hover:border-[#5ba4a4]'
                        }`}
                      >
                        <Activity className="h-3.5 w-3.5" />
                        {autoPulseExpress ? 'Auto-Refresh 30s: On' : 'Auto-Refresh 30s: Off'}
                      </button>
                      <button
                        type="button"
                        onClick={handleExportReport}
                        disabled={!expressStats && cloudRows.length === 0}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#253244] bg-[#0e1520] px-3.5 py-2 font-mono text-xs text-[#e2e8f0] touch-manipulation hover:border-[#d99b43] disabled:opacity-50 sm:min-h-[36px] sm:w-auto"
                      >
                        <Download className="h-3.5 w-3.5 text-[#d99b43]" />
                        JSON Snapshot
                      </button>
                      <button
                        type="button"
                        onClick={handleExportCsv}
                        disabled={cloudRows.length === 0}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#253244] bg-[#0e1520] px-3.5 py-2 font-mono text-xs text-[#e2e8f0] touch-manipulation hover:border-[#70c7c4] disabled:opacity-50 sm:min-h-[36px] sm:w-auto"
                      >
                        <FileSpreadsheet className="h-3.5 w-3.5 text-[#70c7c4]" />
                        CSV Events
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleResetExpressBuffer()}
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#3a2424] bg-[#160c0c] px-3.5 py-2 font-mono text-xs text-[#fca5a5] touch-manipulation hover:border-[#ef4444] sm:min-h-[36px] sm:w-auto"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Reset Live Buffer
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
