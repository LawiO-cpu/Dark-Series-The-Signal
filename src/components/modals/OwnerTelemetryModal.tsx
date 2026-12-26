import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Timestamp,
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
  startAfter,
  where,
  type DocumentData,
  type Query,
  type QueryConstraint,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../../firebase';
import { OperationType, handleFirestoreError } from '../../firestoreErrors';
import {
  flushTelemetryOutbox,
  getRelayDiagnosticsState,
  retryPendingWorldSignal,
  type RelayDiagnosticsSnapshot,
} from '../../telemetry/telemetryClient';
import { OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import {
  aggregateCloudTelemetry,
  buildHistoricalActivitySeries,
  buildHourlyHeatmapProfile,
  getDefaultGranularityForRange,
  mergeAcquisitionFunnels,
  mergeLandingGeo,
  resolveRangeBounds,
  toLocalDateInputValue,
  type FirestoreTelemetryRow,
  type FirestoreWorldSignalRow,
  type HistoricalRangePreset,
  type LandingGeoSummary,
  type TimeGranularity,
} from '../../telemetry/telemetryHistorical';
import {
  mergeArcadeBreakdowns,
  resolveArcadeLabel,
  type ArcadeTelemetryBreakdown,
} from '../../telemetry/arcadeTelemetry';
import { ShareRegionalCardModal } from './ShareRegionalCardModal';
import type { RegionalCardSourceData } from '../../telemetry/regionalStatsCard';
import {
  CampaignFunnelExploration,
  CohortQualitySplitCard,
  DonutDistributionChart,
  EpisodeFunnelMatrix,
  HomepageAcquisitionFunnel,
  HorizontalBarBreakdown,
  HourlyHeatmapStrip,
  LandingGeographyPanel,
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
  Calendar,
  Clock,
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
const CLOUD_PAGE_SIZE = 1000;
const CLOUD_MAX_ROWS = 5000;
const WORLD_SIGNALS_PAGE_SIZE = 2000;
const WORLD_SIGNALS_MAX_ROWS = 6000;

interface ExpressLiveSession {
  sessionId: string;
  visitorId: string;
  currentScreen: string;
  surface?: 'landing' | 'game';
  currentEpisode: string;
  deviceType: string;
  browser: string;
  os: string;
  referrerHost: string;
  cycle: number;
  idleSec: number;
  durationSec: number;
  eventsCount: number;
  city?: string;
  region?: string;
  countryCode?: string;
  countryName?: string;
  macroRegion?: string;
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
  surface?: 'landing' | 'game';
  geoLabel?: string;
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
  arcadeBreakdown?: ArcadeTelemetryBreakdown;
  deviceCounts: Record<string, number>;
  browserCounts: Record<string, number>;
  osCounts: Record<string, number>;
  referrerCounts: Record<string, number>;
  channelCounts?: Record<string, number>;
  countryCounts?: Record<string, number>;
  regionCounts?: Record<string, number>;
  cityCounts?: Record<string, number>;
  macroRegionCounts?: Record<string, number>;
  geoResolution?: {
    locatedSessionsCount: number;
    unlocatedSessionsCount: number;
    geoCoveragePct: number;
    sources: {
      edge_header: number;
      ip_geoip: number;
      timezone_hub: number;
      unlocated: number;
    };
  };
  landingGeo?: LandingGeoSummary;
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

function mergeMaxCounts(
  cloudMap: Record<string, number>,
  expressMap: Record<string, number>,
  includeExpress: boolean,
): Record<string, number> {
  if (!includeExpress) return cloudMap;
  const out: Record<string, number> = { ...cloudMap };
  for (const [key, val] of Object.entries(expressMap)) {
    out[key] = Math.max(out[key] || 0, val || 0);
  }
  return out;
}

function formatRowLocationLabel(row: {
  city?: string;
  region?: string;
  countryCode?: string;
  countryName?: string;
}): string {
  const parts: string[] = [];
  if (row.city) parts.push(row.city);
  if (row.region && row.region.toLowerCase() !== (row.city || '').toLowerCase()) {
    parts.push(row.region);
  }
  if (row.countryCode) parts.push(row.countryCode);
  else if (row.countryName) parts.push(row.countryName);
  return parts.join(', ');
}

function mapSnapshotDocToRow(d: QueryDocumentSnapshot<DocumentData>): FirestoreTelemetryRow {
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
    countryCode: typeof raw.countryCode === 'string' ? raw.countryCode : undefined,
    countryName: typeof raw.countryName === 'string' ? raw.countryName : undefined,
    region: typeof raw.region === 'string' ? raw.region : undefined,
    city: typeof raw.city === 'string' ? raw.city : undefined,
    macroRegion: typeof raw.macroRegion === 'string' ? raw.macroRegion : undefined,
    surface: raw.surface === 'landing' || raw.surface === 'game' ? raw.surface : undefined,
    createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
  };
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
  const [loadingMoreCloud, setLoadingMoreCloud] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [expressStats, setExpressStats] = useState<ExpressStatsPayload | null>(null);
  const [cloudAllTimeTotalCount, setCloudAllTimeTotalCount] = useState<number>(0);
  const [cloudRangeTotalCount, setCloudRangeTotalCount] = useState<number>(0);
  const [cloudRows, setCloudRows] = useState<FirestoreTelemetryRow[]>([]);
  const [hasMoreCloud, setHasMoreCloud] = useState(false);
  const [worldSignalRows, setWorldSignalRows] = useState<FirestoreWorldSignalRow[]>([]);
  const [worldSignalsTotalCount, setWorldSignalsTotalCount] = useState<number | null>(null);
  const [worldSignalsHasMore, setWorldSignalsHasMore] = useState(false);
  const [worldSignalsReadError, setWorldSignalsReadError] = useState<string | null>(null);
  const [expressReadError, setExpressReadError] = useState<string | null>(null);
  const [relayDiag, setRelayDiag] = useState<RelayDiagnosticsSnapshot>(() =>
    getRelayDiagnosticsState()
  );
  const [ownerConfig, setOwnerConfig] = useState<OwnerConfigDoc>({
    trackingEnabled: true,
    retentionDays: 90,
    note: '',
  });
  const [savingNote, setSavingNote] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<OperatorTab>('overview');
  const [rangePreset, setRangePreset] = useState<HistoricalRangePreset>('30d');
  const [customFromDate, setCustomFromDate] = useState<string>(() =>
    toLocalDateInputValue(Date.now() - 30 * 86_400_000)
  );
  const [customToDate, setCustomToDate] = useState<string>(() =>
    toLocalDateInputValue(Date.now())
  );
  const [appliedCustomRange, setAppliedCustomRange] = useState<{ from: string; to: string }>(() => ({
    from: toLocalDateInputValue(Date.now() - 30 * 86_400_000),
    to: toLocalDateInputValue(Date.now()),
  }));
  const [chartGranularity, setChartGranularity] = useState<TimeGranularity>('daily');
  const [clientDimension, setClientDimension] = useState<'device' | 'browser' | 'os'>('device');
  const [eventFilter, setEventFilter] = useState<string>('all');
  const [beaconStatusFilter, setBeaconStatusFilter] = useState<'all' | 'solo' | 'matched' | 'upgraded'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [autoPulseExpress, setAutoPulseExpress] = useState(false);
  const [shareRegionalCardOpen, setShareRegionalCardOpen] = useState(false);

  const panelRef = useRef<HTMLDivElement | null>(null);
  const lastCloudCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);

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

  const activeBounds = useMemo(
    () =>
      resolveRangeBounds(
        rangePreset,
        appliedCustomRange.from,
        appliedCustomRange.to,
      ),
    [rangePreset, appliedCustomRange.from, appliedCustomRange.to]
  );

  const handleSelectRangePreset = (nextPreset: HistoricalRangePreset) => {
    setRangePreset(nextPreset);
    const previewBounds = resolveRangeBounds(
      nextPreset,
      appliedCustomRange.from,
      appliedCustomRange.to,
    );
    setChartGranularity(
      getDefaultGranularityForRange(nextPreset, previewBounds.startMs, previewBounds.endMs)
    );
  };

  const handleApplyCustomRange = () => {
    setAppliedCustomRange({ from: customFromDate, to: customToDate });
    const nextBounds = resolveRangeBounds('custom', customFromDate, customToDate);
    setChartGranularity(
      getDefaultGranularityForRange('custom', nextBounds.startMs, nextBounds.endMs)
    );
  };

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

  const buildTelemetryBaseConstraints = useCallback(
    (bounds: ReturnType<typeof resolveRangeBounds>): QueryConstraint[] => {
      const constraints: QueryConstraint[] = [];
      if (bounds.startMs > 0) {
        constraints.push(where('createdAt', '>=', Timestamp.fromMillis(bounds.startMs)));
      }
      if (bounds.hasEndCap) {
        constraints.push(where('createdAt', '<=', Timestamp.fromMillis(bounds.endMs)));
      }
      constraints.push(orderBy('createdAt', 'desc'));
      return constraints;
    },
    []
  );

  const loadAllTelemetry = useCallback(async () => {
    if (!authReady || !user || !isVerifiedOwner) return;
    setLoadingData(true);
    setDataError(null);
    lastCloudCursorRef.current = null;
    setHasMoreCloud(false);

    const queryBounds = resolveRangeBounds(
      rangePreset,
      appliedCustomRange.from,
      appliedCustomRange.to,
    );

    try {
      const idToken = await user.getIdToken();

      // Isolate Express fetch so a transient server error never blocks Firestore archive reads
      try {
        const expressRes = await fetch('/api/owner/stats', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!expressRes.ok) {
          const errPayload = (await expressRes.json().catch(() => ({}))) as { error?: string };
          setExpressReadError(errPayload.error || `Express stats returned HTTP ${expressRes.status}`);
        } else {
          const expressJson = (await expressRes.json()) as ExpressStatsPayload;
          setExpressStats(expressJson);
          setExpressReadError(null);
        }
      } catch (expErr) {
        setExpressReadError(
          expErr instanceof Error ? expErr.message : 'Unable to reach Express live telemetry.'
        );
      }

      const baseConstraints = buildTelemetryBaseConstraints(queryBounds);

      try {
        const allCountSnap = await getCountFromServer(collection(db, 'telemetry_events'));
        const allTotal = allCountSnap.data().count;
        setCloudAllTimeTotalCount(allTotal);

        if (queryBounds.startMs > 0 || queryBounds.hasEndCap) {
          const rangeCountSnap = await getCountFromServer(
            query(collection(db, 'telemetry_events'), ...baseConstraints)
          );
          setCloudRangeTotalCount(rangeCountSnap.data().count);
        } else {
          setCloudRangeTotalCount(allTotal);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'telemetry_events');
      }

      try {
        const q = query(
          collection(db, 'telemetry_events'),
          ...baseConstraints,
          limit(CLOUD_PAGE_SIZE)
        );
        const snap = await getDocs(q);
        const rows = snap.docs.map(mapSnapshotDocToRow);
        setCloudRows(rows);
        lastCloudCursorRef.current = snap.docs[snap.docs.length - 1] ?? null;
        setHasMoreCloud(snap.docs.length === CLOUD_PAGE_SIZE);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'telemetry_events');
      }

      // Paginate world_signals safely up to WORLD_SIGNALS_MAX_ROWS (Firestore rule max 2000/page)
      try {
        const worldBaseConstraints: QueryConstraint[] = [];
        if (queryBounds.startMs > 0) {
          worldBaseConstraints.push(where('createdAt', '>=', Timestamp.fromMillis(queryBounds.startMs)));
        }
        if (queryBounds.hasEndCap) {
          worldBaseConstraints.push(where('createdAt', '<=', Timestamp.fromMillis(queryBounds.endMs)));
        }
        worldBaseConstraints.push(orderBy('createdAt', 'desc'));

        const wRows: FirestoreWorldSignalRow[] = [];
        let wCursor: QueryDocumentSnapshot<DocumentData> | null = null;
        let hasMoreSignals = false;
        const maxPages = Math.ceil(WORLD_SIGNALS_MAX_ROWS / WORLD_SIGNALS_PAGE_SIZE);

        for (let page = 0; page < maxPages; page += 1) {
          const batchLimit = Math.min(WORLD_SIGNALS_PAGE_SIZE, WORLD_SIGNALS_MAX_ROWS - wRows.length);
          if (batchLimit <= 0) {
            hasMoreSignals = true;
            break;
          }
          const wq: Query<DocumentData> = query(
            collection(db, 'world_signals'),
            ...worldBaseConstraints,
            ...(wCursor ? [startAfter(wCursor)] : []),
            limit(batchLimit),
          );
          const wSnap: QuerySnapshot<DocumentData> = await getDocs(wq);
          wSnap.docs.forEach((d: QueryDocumentSnapshot<DocumentData>) => {
            const raw = d.data() as Record<string, unknown>;
            const ts = raw.createdAt as Timestamp | undefined;
            wRows.push({
              id: d.id,
              countryCode: String(raw.countryCode || 'US'),
              countryName: String(raw.countryName || 'Unknown'),
              region: typeof raw.region === 'string' ? raw.region : undefined,
              macroRegion: typeof raw.macroRegion === 'string' ? raw.macroRegion : undefined,
              city: String(raw.city || ''),
              surface: raw.surface === 'landing' || raw.surface === 'game' ? raw.surface : undefined,
              episodeId: String(raw.episodeId || ''),
              createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
            });
          });
          if (wSnap.docs.length < batchLimit) {
            hasMoreSignals = false;
            break;
          }
          wCursor = wSnap.docs[wSnap.docs.length - 1] ?? null;
          hasMoreSignals = true;
        }

        setWorldSignalRows(wRows);
        setWorldSignalsHasMore(hasMoreSignals);
        setWorldSignalsReadError(null);
        try {
          const wCountSnap = await getCountFromServer(collection(db, 'world_signals'));
          setWorldSignalsTotalCount(wCountSnap.data().count);
        } catch {
          setWorldSignalsTotalCount(null);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setWorldSignalsReadError(msg.slice(0, 180));
        setWorldSignalsTotalCount(null);
        setWorldSignalsHasMore(false);
      }
      setRelayDiag(getRelayDiagnosticsState());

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
  }, [
    appliedCustomRange.from,
    appliedCustomRange.to,
    authReady,
    buildTelemetryBaseConstraints,
    isVerifiedOwner,
    rangePreset,
    user,
  ]);

  const handleLoadMoreCloud = async () => {
    if (
      !authReady ||
      !user ||
      !isVerifiedOwner ||
      loadingMoreCloud ||
      !hasMoreCloud ||
      !lastCloudCursorRef.current ||
      cloudRows.length >= CLOUD_MAX_ROWS
    ) {
      return;
    }
    setLoadingMoreCloud(true);
    setDataError(null);
    const queryBounds = resolveRangeBounds(
      rangePreset,
      appliedCustomRange.from,
      appliedCustomRange.to,
    );
    try {
      const baseConstraints = buildTelemetryBaseConstraints(queryBounds);
      const q = query(
        collection(db, 'telemetry_events'),
        ...baseConstraints,
        startAfter(lastCloudCursorRef.current),
        limit(CLOUD_PAGE_SIZE)
      );
      const snap = await getDocs(q);
      const nextRows = snap.docs.map(mapSnapshotDocToRow);
      setCloudRows((prev) => {
        const seen = new Set(prev.map((r) => r.id));
        const merged = [...prev];
        for (const r of nextRows) {
          if (!seen.has(r.id)) merged.push(r);
        }
        return merged.slice(0, CLOUD_MAX_ROWS);
      });
      lastCloudCursorRef.current = snap.docs[snap.docs.length - 1] ?? null;
      setHasMoreCloud(snap.docs.length === CLOUD_PAGE_SIZE);
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'telemetry_events');
    } finally {
      setLoadingMoreCloud(false);
    }
  };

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
      window: {
        preset: rangePreset,
        label: activeBounds.label,
        startIso: activeBounds.startMs > 0 ? new Date(activeBounds.startMs).toISOString() : 'beginning',
        endIso: new Date(activeBounds.endMs).toISOString(),
      },
      expressLive: expressStats,
      cloudLoadedCount: cloudRows.length,
      cloudRangeTotalCount,
      cloudAllTimeTotalCount,
      cloudEvents: cloudRows,
      worldSignals: worldSignalRows,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signal-1986-ga-insights-${rangePreset}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const headers = [
      'Timestamp',
      'EventType',
      'Surface',
      'EpisodeId',
      'Detail',
      'Country',
      'Region',
      'City',
      'Device',
      'Referrer',
      'Cycle',
      'VisitorId',
      'SessionId',
    ];
    const rows = cloudRows.map((r) => {
      const sGeo = r.sessionId ? cloudSummary.sessionGeoById[r.sessionId] : undefined;
      return [
        new Date(r.createdAtMs).toISOString(),
        r.eventType,
        r.surface || '',
        r.episodeId,
        r.detail,
        r.countryName || sGeo?.countryName || r.countryCode || sGeo?.countryCode || '',
        r.region || sGeo?.region || '',
        r.city || sGeo?.city || '',
        r.deviceType,
        r.referrerHost,
        r.cycle,
        r.visitorId,
        r.sessionId,
      ];
    });
    const csvLines = [headers, ...rows].map((line) => line.map(escapeCsvCell).join(','));
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `signal-1986-cloud-events-${rangePreset}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const cloudSummary = useMemo(
    () => aggregateCloudTelemetry(cloudRows, worldSignalRows),
    [cloudRows, worldSignalRows]
  );

  // Check whether Express's live boot overlaps the selected historical window
  const includeExpressForWindow = activeBounds.overlapsNow;

  // Unified GA Metrics (Historical Firestore range + current Express live window when overlapping)
  const gaKpis = useMemo(() => {
    const exp = includeExpressForWindow ? expressStats?.gaSummary : undefined;
    const expVisitors = includeExpressForWindow ? expressStats?.uniqueVisitorsSinceBoot ?? 0 : 0;

    const totalVisitors = Math.max(expVisitors, cloudSummary.uniqueVisitors);
    const totalSessions = Math.max(exp?.totalSessionsSinceBoot ?? 0, cloudSummary.uniqueSessions);
    const returningVisitors = Math.max(
      exp?.returningVisitorsCount ?? 0,
      cloudSummary.returningVisitors
    );
    const newVisitors = Math.max(0, totalVisitors - returningVisitors);
    const returningRatePct =
      totalVisitors > 0 ? Math.round((returningVisitors / totalVisitors) * 1000) / 10 : 0;

    // For short real-time windows (12h/24h) where Express has heartbeat-accurate durations, use Express if equal/larger;
    // for multi-day historical windows, rely on historical Firestore sessions when present.
    const isShortLiveWindow = rangePreset === '12h' || rangePreset === '24h';
    const preferExpressRates =
      Boolean(exp && exp.totalSessionsSinceBoot > 0) &&
      (cloudSummary.uniqueSessions === 0 ||
        (isShortLiveWindow && exp!.totalSessionsSinceBoot >= cloudSummary.uniqueSessions));

    const cloudEngagePct =
      cloudSummary.uniqueSessions > 0
        ? Math.round((cloudSummary.engagedSessions / cloudSummary.uniqueSessions) * 1000) / 10
        : 0;
    const cloudBouncePct =
      cloudSummary.uniqueSessions > 0
        ? Math.round((cloudSummary.bounceSessions / cloudSummary.uniqueSessions) * 1000) / 10
        : 0;
    const cloudEndingConvPct =
      cloudSummary.uniqueSessions > 0
        ? Math.round((cloudSummary.endingSessions / cloudSummary.uniqueSessions) * 1000) / 10
        : 0;

    const engagementRatePct = preferExpressRates ? exp!.engagementRatePct : cloudEngagePct;
    const bounceRatePct = preferExpressRates ? exp!.bounceRatePct : cloudBouncePct;
    const avgDurationSec = preferExpressRates ? exp!.avgSessionDurationSec : cloudSummary.avgDurSec;
    const medianDurationSec = preferExpressRates
      ? exp!.medianSessionDurationSec
      : cloudSummary.medianDurSec;
    const eventsPerSession = preferExpressRates
      ? exp!.eventsPerSession
      : cloudSummary.uniqueSessions > 0
      ? Math.round((cloudRows.length / cloudSummary.uniqueSessions) * 10) / 10
      : 0;

    const directSolves = Math.max(exp?.directSolveCount ?? 0, cloudSummary.directSolves);
    const assistSolves = Math.max(exp?.assistSolveCount ?? 0, cloudSummary.assistSolves);
    const solveDenom = directSolves + assistSolves;
    const directSolveRatePct =
      solveDenom > 0 ? Math.round((directSolves / solveDenom) * 1000) / 10 : 100;

    const totalShares = Math.max(exp?.totalShares ?? 0, cloudSummary.totalShares);
    const endingConversionPct = preferExpressRates ? exp!.endingConversionPct : cloudEndingConvPct;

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
      totalShares,
      endingConversionPct,
    };
  }, [
    cloudRows.length,
    cloudSummary,
    expressStats?.gaSummary,
    expressStats?.uniqueVisitorsSinceBoot,
    includeExpressForWindow,
    rangePreset,
  ]);

  const activitySeries = useMemo<TimeSeriesBucket[]>(
    () =>
      buildHistoricalActivitySeries({
        granularity: chartGranularity,
        bounds: activeBounds,
        cloudRows,
        expressDaily: expressStats?.daily,
        expressHourly24h: expressStats?.hourly24h,
      }),
    [activeBounds, chartGranularity, cloudRows, expressStats?.daily, expressStats?.hourly24h]
  );

  const hourlyHeatmapData = useMemo(
    () =>
      buildHourlyHeatmapProfile({
        preset: rangePreset,
        bounds: activeBounds,
        cloudRows,
        expressHourly24h: includeExpressForWindow ? expressStats?.hourly24h : [],
      }),
    [activeBounds, cloudRows, expressStats?.hourly24h, includeExpressForWindow, rangePreset]
  );

  const mergedEpisodes = useMemo(
    () => mergeMaxCounts(cloudSummary.episodes, expressStats?.episodeStarts ?? {}, includeExpressForWindow),
    [cloudSummary.episodes, expressStats?.episodeStarts, includeExpressForWindow]
  );
  const mergedPuzzles = useMemo(
    () => mergeMaxCounts(cloudSummary.puzzles, expressStats?.puzzlesSolved ?? {}, includeExpressForWindow),
    [cloudSummary.puzzles, expressStats?.puzzlesSolved, includeExpressForWindow]
  );
  const mergedEndings = useMemo(
    () => mergeMaxCounts(cloudSummary.endings, expressStats?.endingsReached ?? {}, includeExpressForWindow),
    [cloudSummary.endings, expressStats?.endingsReached, includeExpressForWindow]
  );
  const mergedReferrers = useMemo(
    () => mergeMaxCounts(cloudSummary.referrers, expressStats?.referrerCounts ?? {}, includeExpressForWindow),
    [cloudSummary.referrers, expressStats?.referrerCounts, includeExpressForWindow]
  );
  const mergedChannels = useMemo(
    () => mergeMaxCounts(cloudSummary.channels, expressStats?.channelCounts ?? {}, includeExpressForWindow),
    [cloudSummary.channels, expressStats?.channelCounts, includeExpressForWindow]
  );
  const mergedCountries = useMemo(
    () => mergeMaxCounts(cloudSummary.countries, expressStats?.countryCounts ?? {}, includeExpressForWindow),
    [cloudSummary.countries, expressStats?.countryCounts, includeExpressForWindow]
  );
  const mergedRegions = useMemo(
    () => mergeMaxCounts(cloudSummary.regions, expressStats?.regionCounts ?? {}, includeExpressForWindow),
    [cloudSummary.regions, expressStats?.regionCounts, includeExpressForWindow]
  );
  const mergedCities = useMemo(
    () => mergeMaxCounts(cloudSummary.cities, expressStats?.cityCounts ?? {}, includeExpressForWindow),
    [cloudSummary.cities, expressStats?.cityCounts, includeExpressForWindow]
  );
  const mergedMacroRegions = useMemo(
    () =>
      mergeMaxCounts(
        cloudSummary.macroRegions,
        expressStats?.macroRegionCounts ?? {},
        includeExpressForWindow
      ),
    [cloudSummary.macroRegions, expressStats?.macroRegionCounts, includeExpressForWindow]
  );
  const mergedLandingGeo = useMemo(
    () =>
      includeExpressForWindow
        ? mergeLandingGeo(cloudSummary.landingGeo, expressStats?.landingGeo)
        : cloudSummary.landingGeo,
    [cloudSummary.landingGeo, expressStats?.landingGeo, includeExpressForWindow]
  );
  const mergedCycles = useMemo(
    () => mergeMaxCounts(cloudSummary.cycles, expressStats?.cycleCounts ?? {}, includeExpressForWindow),
    [cloudSummary.cycles, expressStats?.cycleCounts, includeExpressForWindow]
  );
  const mergedSharesByEpisode = useMemo(
    () =>
      mergeMaxCounts(
        cloudSummary.sharesByEpisode,
        expressStats?.sharesByEpisode ?? {},
        includeExpressForWindow
      ),
    [cloudSummary.sharesByEpisode, expressStats?.sharesByEpisode, includeExpressForWindow]
  );
  const mergedSharedEpReferrals = useMemo(
    () =>
      mergeMaxCounts(
        cloudSummary.sharedEpReferrals,
        expressStats?.sharedEpReferrals ?? {},
        includeExpressForWindow
      ),
    [cloudSummary.sharedEpReferrals, expressStats?.sharedEpReferrals, includeExpressForWindow]
  );
  const mergedAcquisitionFunnel = useMemo(
    () =>
      includeExpressForWindow
        ? mergeAcquisitionFunnels(cloudSummary.acquisitionFunnel, expressStats?.acquisitionFunnel)
        : cloudSummary.acquisitionFunnel,
    [cloudSummary.acquisitionFunnel, expressStats?.acquisitionFunnel, includeExpressForWindow]
  );
  const mergedScreensAndArcade = useMemo(
    () =>
      mergeMaxCounts(
        cloudSummary.arcade,
        { ...(expressStats?.screenViews ?? {}), ...(expressStats?.arcadePlayed ?? {}) },
        includeExpressForWindow
      ),
    [cloudSummary.arcade, expressStats?.screenViews, expressStats?.arcadePlayed, includeExpressForWindow]
  );
  const mergedArcadeBreakdown = useMemo(
    () =>
      mergeArcadeBreakdowns(
        cloudSummary.arcadeBreakdown,
        includeExpressForWindow ? expressStats?.arcadeBreakdown : null
      ),
    [cloudSummary.arcadeBreakdown, expressStats?.arcadeBreakdown, includeExpressForWindow]
  );
  const totalArcadeRounds =
    mergedArcadeBreakdown.sampleCabinetRounds +
    mergedArcadeBreakdown.breakModeRounds +
    mergedArcadeBreakdown.fullArcadeRounds;

  const regionalCardSource = useMemo<RegionalCardSourceData>(
    () => ({
      variant: 'owner',
      windowLabel: activeBounds.label,
      countries: mergedCountries,
      regions: mergedRegions,
      cities: mergedCities,
      macroRegions: mergedMacroRegions,
      liveCount: includeExpressForWindow ? expressStats?.activeNow ?? 0 : 0,
    }),
    [
      activeBounds.label,
      mergedCountries,
      mergedRegions,
      mergedCities,
      mergedMacroRegions,
      includeExpressForWindow,
      expressStats?.activeNow,
    ]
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
      return topEntries(includeExpressForWindow ? expressStats?.browserCounts ?? {} : {}, 6);
    }
    if (clientDimension === 'os') {
      return topEntries(includeExpressForWindow ? expressStats?.osCounts ?? {} : {}, 6);
    }
    return topEntries(
      mergeMaxCounts(cloudSummary.devices, expressStats?.deviceCounts ?? {}, includeExpressForWindow),
      6
    );
  }, [clientDimension, cloudSummary.devices, expressStats, includeExpressForWindow]);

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
        ev.browser.toLowerCase().includes(q) ||
        (ev.geoLabel || '').toLowerCase().includes(q)
      );
    });
  }, [expressStats, eventFilter, searchQuery]);

  const filteredCloudRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cloudRows.filter((r) => {
      if (eventFilter !== 'all' && r.eventType !== eventFilter) return false;
      if (!q) return true;
      const sGeo = r.sessionId ? cloudSummary.sessionGeoById[r.sessionId] : undefined;
      const city = r.city || sGeo?.city || '';
      const region = r.region || sGeo?.region || '';
      const country = r.countryName || sGeo?.countryName || '';
      return (
        r.eventType.toLowerCase().includes(q) ||
        r.episodeId.toLowerCase().includes(q) ||
        r.detail.toLowerCase().includes(q) ||
        r.visitorId.toLowerCase().includes(q) ||
        r.referrerHost.toLowerCase().includes(q) ||
        city.toLowerCase().includes(q) ||
        region.toLowerCase().includes(q) ||
        country.toLowerCase().includes(q)
      );
    });
  }, [cloudRows, cloudSummary.sessionGeoById, eventFilter, searchQuery]);

  const filteredWorldSignals = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cloudSummary.reconciledWorldSignals.filter((w) => {
      if (beaconStatusFilter !== 'all' && w.matchStatus !== beaconStatusFilter) return false;
      if (!q) return true;
      return (
        w.locationLabel.toLowerCase().includes(q) ||
        w.city.toLowerCase().includes(q) ||
        (w.region || '').toLowerCase().includes(q) ||
        w.countryName.toLowerCase().includes(q) ||
        w.countryCode.toLowerCase().includes(q) ||
        w.episodeId.toLowerCase().includes(q) ||
        (w.id || '').toLowerCase().includes(q)
      );
    });
  }, [beaconStatusFilter, cloudSummary.reconciledWorldSignals, searchQuery]);

  const totalPuzzlesSolved = Object.values(mergedPuzzles).reduce((a, b) => a + b, 0);
  const totalEndingsReached = Object.values(mergedEndings).reduce((a, b) => a + b, 0);

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-[#04060a]/95"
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
              {expressReadError && (
                <div className="border border-[#d99b43]/50 bg-[#1a1308] p-2.5 font-mono text-xs text-[#f5d79b]">
                  Express live buffer unavailable ({expressReadError}). Showing persistent Firestore archive.
                </div>
              )}
              {worldSignalsReadError && (
                <div className="border border-red-500/45 bg-red-950/30 p-2.5 font-mono text-xs text-red-200">
                  World Signals archive read error: {worldSignalsReadError}
                </div>
              )}
              {worldSignalsTotalCount !== null &&
                worldSignalsTotalCount > worldSignalRows.length &&
                rangePreset !== 'all' && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border border-[#5ba4a4]/45 bg-[#0c1b1d] px-3 py-2 font-mono text-xs text-[#9ee8e4]">
                    <span>
                      {worldSignalsTotalCount - worldSignalRows.length} archived relay{' '}
                      {worldSignalsTotalCount - worldSignalRows.length === 1 ? 'ping is' : 'pings are'}{' '}
                      outside the <strong>{activeBounds.label}</strong> window ({worldSignalRows.length}{' '}
                      / {worldSignalsTotalCount} loaded).
                    </span>
                    <button
                      type="button"
                      onClick={() => handleSelectRangePreset('all')}
                      className="border border-[#5ce1d4]/60 bg-[#081316] px-2.5 py-1 text-[11px] font-semibold text-[#5ce1d4] hover:bg-[#5ce1d4] hover:text-[#07090d]"
                    >
                      Show All Time
                    </button>
                  </div>
                )}
              {statusMessage && (
                <div className="border border-[#5ba4a4]/40 bg-[#0c1b1d] p-2.5 font-mono text-xs text-[#70c7c4]">
                  {statusMessage}
                </div>
              )}

              {/* Historical Date Window Selector */}
              <div className="flex flex-col gap-2.5 border border-[#1e2937] bg-[#0b1017] p-3 sm:p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#d99b43]">
                      <Calendar className="h-3.5 w-3.5" />
                      Window
                    </span>
                    {(
                      [
                        { id: '12h', label: '12h' },
                        { id: '24h', label: '24h' },
                        { id: '7d', label: '7 Days' },
                        { id: '30d', label: '30 Days' },
                        { id: '90d', label: '90 Days' },
                        { id: 'all', label: 'All Time' },
                        { id: 'custom', label: 'Custom' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectRangePreset(opt.id)}
                        className={`inline-flex min-h-[38px] items-center whitespace-nowrap shrink-0 border px-2.5 font-mono text-[11px] transition-colors touch-manipulation sm:min-h-[30px] ${
                          rangePreset === opt.id
                            ? 'border-[#d99b43] bg-[#d99b43]/18 font-semibold text-[#f7dfad]'
                            : 'border-[#1f2937] bg-[#070b11] text-[#9aa7b8] hover:border-[#334155] hover:text-[#f0f4f8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums text-[#9aa7b8]">
                    <span>
                      <strong className="text-[#f0f4f8]">{activeBounds.label}</strong> · Loaded{' '}
                      <strong className="text-[#70c7c4]">{cloudRows.length}</strong> /{' '}
                      {cloudRangeTotalCount} in window ({cloudAllTimeTotalCount} all-time)
                    </span>
                    {hasMoreCloud && cloudRows.length < CLOUD_MAX_ROWS && (
                      <button
                        type="button"
                        onClick={() => void handleLoadMoreCloud()}
                        disabled={loadingMoreCloud}
                        className="inline-flex min-h-[34px] items-center whitespace-nowrap border border-[#5ba4a4]/60 bg-[#0d1c1f] px-2.5 py-1 font-mono text-[11px] text-[#70c7c4] transition-colors hover:border-[#70c7c4] disabled:opacity-50 sm:min-h-[28px]"
                      >
                        {loadingMoreCloud ? 'Loading...' : '+ Load Older (+1,000)'}
                      </button>
                    )}
                  </div>
                </div>

                {rangePreset === 'custom' && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#161f2b] pt-2.5 font-mono text-xs">
                    <label className="flex items-center gap-1.5 text-[#9aa7b8]">
                      <span>From</span>
                      <input
                        type="date"
                        value={customFromDate}
                        max={customToDate}
                        onChange={(e) => setCustomFromDate(e.target.value)}
                        className="min-h-[38px] border border-[#253244] bg-[#070b11] px-2.5 py-1 text-xs text-[#f0f4f8] focus:border-[#d99b43] focus:outline-none sm:min-h-[30px]"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-[#9aa7b8]">
                      <span>To</span>
                      <input
                        type="date"
                        value={customToDate}
                        min={customFromDate}
                        max={toLocalDateInputValue(Date.now())}
                        onChange={(e) => setCustomToDate(e.target.value)}
                        className="min-h-[38px] border border-[#253244] bg-[#070b11] px-2.5 py-1 text-xs text-[#f0f4f8] focus:border-[#d99b43] focus:outline-none sm:min-h-[30px]"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handleApplyCustomRange}
                      disabled={loadingData}
                      className="min-h-[38px] bg-[#d99b43] px-3.5 py-1 text-xs font-semibold text-[#07090d] transition-colors hover:bg-[#eab867] disabled:opacity-50 sm:min-h-[30px]"
                    >
                      Apply Dates
                    </button>
                  </div>
                )}
              </div>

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
                    {gaKpis.totalShares} shared · {cloudRangeTotalCount} in range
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
                      <option value="funnel_step">Funnel Steps</option>
                      <option value="episode_share">Card Shares</option>
                      {activeTab === 'live' && <option value="screen_view">Screen Views</option>}
                    </select>
                  </div>
                )}
              </div>

              {/* TAB 1: GA OVERVIEW */}
              {activeTab === 'overview' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] text-[#9aa7b8]">
                        Range: <strong className="text-[#eab867]">{activeBounds.label}</strong>
                        {!includeExpressForWindow && ' · Cloud archive only'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {(
                          [
                            { id: 'hourly', label: 'Hourly' },
                            { id: 'daily', label: 'Daily' },
                            { id: 'weekly', label: 'Weekly' },
                          ] as const
                        ).map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setChartGranularity(g.id)}
                            className={`inline-flex min-h-[40px] items-center whitespace-nowrap shrink-0 border px-3 font-mono text-[11px] transition-colors touch-manipulation sm:min-h-[30px] sm:px-2.5 ${
                              chartGranularity === g.id
                                ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f7dfad]'
                                : 'border-[#1f2937] bg-[#0b1017] text-[#9aa7b8] hover:text-[#f0f4f8]'
                            }`}
                          >
                            {g.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <SignalActivityChart
                      title={
                        chartGranularity === 'hourly'
                          ? `Signal Activity (${activeBounds.label} · Hourly)`
                          : chartGranularity === 'weekly'
                          ? `Weekly Activity Trend (${activeBounds.label})`
                          : `Daily Activity Trend (${activeBounds.label})`
                      }
                      subtitle={
                        chartGranularity === 'hourly'
                          ? 'Hourly player milestones vs. puzzle & ending completions (up to 72h window)'
                          : chartGranularity === 'weekly'
                          ? 'Weekly player milestones vs. puzzle & ending completions across history'
                          : 'Daily aggregated Express hits and Firestore milestones across selected dates'
                      }
                      series={activitySeries}
                      primaryName={chartGranularity === 'hourly' ? 'Events' : 'Hits / Events'}
                      secondaryName="Solves & Endings"
                      emptyLabel="No activity recorded for this historical window yet."
                    />
                  </div>

                  <HourlyHeatmapStrip
                    slots={hourlyHeatmapData.slots}
                    title={
                      hourlyHeatmapData.isAggregateProfile
                        ? `Peak Hours Profile (${activeBounds.label})`
                        : '24-Hour Signal Traffic Intensity'
                    }
                    subtitle={
                      hourlyHeatmapData.isAggregateProfile
                        ? 'Aggregate UTC time-of-day distribution across the selected historical window'
                        : 'UTC hourly event volume & puzzle completions (last 24 hours)'
                    }
                  />

                  <HomepageAcquisitionFunnel funnel={mergedAcquisitionFunnel} />

                  <LandingGeographyPanel
                    landingGeo={mergedLandingGeo}
                    allGeo={{
                      countries: mergedCountries,
                      regions: mergedRegions,
                      cities: mergedCities,
                      macroRegions: mergedMacroRegions,
                    }}
                  />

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
                  <LandingGeographyPanel
                    landingGeo={mergedLandingGeo}
                    allGeo={{
                      countries: mergedCountries,
                      regions: mergedRegions,
                      cities: mergedCities,
                      macroRegions: mergedMacroRegions,
                    }}
                  />

                  {/* Source & Visit-Location Parity Check */}
                  <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#161f2b] pb-2.5">
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                          Source &amp; Visit-Location Parity Check
                        </h4>
                        <p className="text-xs text-[#939fae]">
                          Reconciles live Express operator telemetry against persistent Firestore archives. Note: no external GA4 tag is embedded; &ldquo;GA4 &middot; 86.6 FM&rdquo; is this in-app first-party model.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {(worldSignalsHasMore || cloudRows.length < cloudRangeTotalCount) && (
                          <span className="border border-[#d99b43]/55 bg-[#181208] px-2 py-0.5 font-mono text-[10px] text-[#f5d79b]">
                            Partial Archive Loaded
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setShareRegionalCardOpen(true)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap border border-[#d99b43]/70 bg-[#1a1308] px-3 font-mono text-[11px] font-semibold text-[#f4cf8b] transition-colors hover:bg-[#d99b43] hover:text-[#07090d] touch-manipulation sm:min-h-[32px]"
                        >
                          <Share2 className="h-3.5 w-3.5" />
                          Share Regional Card
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid gap-2.5 font-mono text-[11px] sm:grid-cols-2 lg:grid-cols-4">
                      <div className="border border-[#17212e] bg-[#080d14] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">EXPRESS LIVE (OPERATOR)</span>
                        <strong className="mt-0.5 block text-base text-[#eab867] tabular-nums">
                          {expressStats?.geoResolution
                            ? `${expressStats.geoResolution.geoCoveragePct}% located`
                            : expressReadError
                            ? 'Unavailable'
                            : '—'}
                        </strong>
                        <span className="mt-0.5 block text-[10px] text-[#9aa7b8] tabular-nums">
                          {expressStats?.geoResolution
                            ? `${expressStats.geoResolution.locatedSessionsCount} located · ${expressStats.geoResolution.unlocatedSessionsCount} missing`
                            : 'Awaiting live stats'}
                        </span>
                      </div>
                      <div className="border border-[#17212e] bg-[#080d14] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">EXPRESS GEO SOURCES</span>
                        <strong className="mt-0.5 block text-[#70c7c4] tabular-nums">
                          {expressStats?.geoResolution
                            ? `Edge ${expressStats.geoResolution.sources.edge_header} · IP ${expressStats.geoResolution.sources.ip_geoip}`
                            : '—'}
                        </strong>
                        <span className="mt-0.5 block text-[10px] text-[#9aa7b8] tabular-nums">
                          {expressStats?.geoResolution
                            ? `TZ Hub ${expressStats.geoResolution.sources.timezone_hub} · None ${expressStats.geoResolution.sources.unlocated}`
                            : 'Boot-scoped buffer'}
                        </span>
                      </div>
                      <div className="border border-[#17212e] bg-[#080d14] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">FIRESTORE SESSIONS</span>
                        <strong className="mt-0.5 block text-base text-[#70c7c4] tabular-nums">
                          {cloudSummary.geoDiagnostics.geoCoveragePct}% located
                        </strong>
                        <span className="mt-0.5 block text-[10px] text-[#9aa7b8] tabular-nums">
                          {cloudSummary.geoDiagnostics.locatedSessions}/{cloudSummary.geoDiagnostics.totalSessions} sess · {cloudSummary.geoDiagnostics.missingGeoSessions} missing
                        </span>
                      </div>
                      <div className="border border-[#17212e] bg-[#080d14] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">BEACON RECONCILIATION</span>
                        <strong className="mt-0.5 block text-[#f0f4f8] tabular-nums">
                          {worldSignalRows.length} / {worldSignalsTotalCount ?? worldSignalRows.length} beacons
                        </strong>
                        <span className="mt-0.5 block text-[10px] text-[#9aa7b8] tabular-nums">
                          {cloudSummary.geoDiagnostics.matchedWorldSignals} matched ({cloudSummary.geoDiagnostics.upgradedFromBeaconSessions} upgraded) · {cloudSummary.geoDiagnostics.unmatchedWorldSignals} solo
                        </span>
                        <button
                          type="button"
                          onClick={() => setActiveTab('cloud')}
                          className="mt-1.5 font-mono text-[10px] text-[#5ce1d4] underline-offset-2 hover:underline"
                        >
                          Inspect all {worldSignalRows.length} relay pings →
                        </button>
                      </div>
                    </div>

                    {(cloudSummary.geoDiagnostics.genericFallbackSessions > 0 ||
                      cloudSummary.geoDiagnostics.untaggedLegacyLandingBeacons > 0 ||
                      expressStats?.landingGeo?.totalLandingVisits !== cloudSummary.landingGeo.totalLandingVisits) && (
                      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-[#161f2b] pt-2 font-mono text-[10px] text-[#9aa7b8]">
                        {cloudSummary.geoDiagnostics.genericFallbackSessions > 0 && (
                          <span>
                            Generic continent-relay sessions: <strong className="text-[#eab867]">{cloudSummary.geoDiagnostics.genericFallbackSessions}</strong>
                          </span>
                        )}
                        {cloudSummary.geoDiagnostics.untaggedLegacyLandingBeacons > 0 && (
                          <span>
                            Legacy pre-surface beacons inferred as landing: <strong className="text-[#eab867]">{cloudSummary.geoDiagnostics.untaggedLegacyLandingBeacons}</strong>
                          </span>
                        )}
                        <span>
                          Landing visits — Express: <strong className="text-[#f0f4f8]">{expressStats?.landingGeo?.totalLandingVisits ?? 0}</strong> · Cloud: <strong className="text-[#f0f4f8]">{cloudSummary.landingGeo.totalLandingVisits}</strong>
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="grid gap-4 lg:grid-cols-2">
                    <DonutDistributionChart
                      title="Acquisition Channels"
                      items={topEntries(mergedChannels, 6)}
                      centerLabel="Channels"
                      emptyLabel="No session channel attributions yet."
                    />
                    <div>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-[#8f9cab]">
                          {clientDimension === 'device'
                            ? 'Cloud + Express'
                            : 'Live Express buffer only (since boot)'}
                        </span>
                        <div className="flex items-center gap-1.5">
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
                      </div>
                      <DonutDistributionChart
                        title={`Client Technology (${clientDimension.toUpperCase()})`}
                        items={clientItems}
                        centerLabel={clientDimension}
                        emptyLabel={
                          clientDimension === 'device'
                            ? 'Client distribution populates as new sessions connect.'
                            : 'Browser and OS counts are tracked in the live Express buffer since server boot.'
                        }
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
                    <HorizontalBarBreakdown
                      title="Shared Episode Invites"
                      subtitle="Arrivals via ?ep= share links"
                      items={topEntries(mergedSharedEpReferrals, 8)}
                      accentColor="#eab867"
                      labelResolver={resolveEpisodeLabel}
                      emptyLabel="No visitors arrived via shared episode links in this window."
                    />
                    <HorizontalBarBreakdown
                      title="Top Regions / States"
                      subtitle="All landing & active session regions"
                      items={topEntries(mergedRegions, 250)}
                      accentColor="#e5a94c"
                      emptyLabel="Regional breakdown populates with location sharing."
                      initialVisibleCount={10}
                    />
                    <HorizontalBarBreakdown
                      title="Top Countries"
                      subtitle="Coarse IP & world signal relay breakdown"
                      items={topEntries(mergedCountries, 250)}
                      accentColor="#70c7c4"
                      emptyLabel="No country signals recorded in this window."
                      initialVisibleCount={10}
                    />
                    <HorizontalBarBreakdown
                      title="Top City Relays"
                      subtitle="All anonymized city-level hubs"
                      items={topEntries(mergedCities, 250)}
                      accentColor="#d99b43"
                      emptyLabel="City hubs appear as players connect with location pulse."
                      initialVisibleCount={10}
                    />
                    <HorizontalBarBreakdown
                      title="Referrer Hostnames"
                      subtitle="Source domains bringing visitors"
                      items={topEntries(mergedReferrers, 8)}
                      accentColor="#91c0ee"
                      emptyLabel="No referrer data captured in this window."
                    />
                  </div>
                </div>
              )}

              {/* TAB 3: BEHAVIOR, RETENTION FUNNEL & ENGAGEMENT */}
              {activeTab === 'behavior' && (
                <div className="space-y-4">
                  <HomepageAcquisitionFunnel funnel={mergedAcquisitionFunnel} />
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
                        emptyLabel="No Season 3 endings recorded in this window."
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
                      emptyLabel="No puzzles solved in this window."
                    />
                    <HorizontalBarBreakdown
                      title="Episode Snapshot Shares"
                      subtitle="Cards generated & shared across cloud + live"
                      items={topEntries(mergedSharesByEpisode, 8)}
                      accentColor="#eab867"
                      labelResolver={resolveEpisodeLabel}
                      emptyLabel="No episode snapshot cards shared in this window."
                    />
                    <HorizontalBarBreakdown
                      title="Screens & Arcade Visits"
                      subtitle="Express screen & Orbit Arcade activity"
                      items={topEntries(mergedScreensAndArcade, 8)}
                      accentColor="#91c0ee"
                      labelResolver={resolveArcadeLabel}
                      emptyLabel="No screen transitions or arcade sessions recorded in this window."
                    />
                  </div>

                  {/* Dedicated Orbit Arcade, Break Mode & Sample Cabinet Breakdown */}
                  <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-5">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                          Orbit Arcade &amp; Instant Play
                        </h4>
                        <p className="text-xs text-[#939fae]">
                          Sample cabinet, Break Mode trios, and individual Orbit Arcade cabinets &amp; rounds
                        </p>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-[#70c7c4]">
                        {totalArcadeRounds.toLocaleString()} total rounds
                      </span>
                    </div>

                    <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="border border-[#1c2635] bg-[#080c12] p-3">
                        <div className="font-mono text-[10px] tracking-[0.12em] text-[#939fae] uppercase">
                          Sample Cabinet
                        </div>
                        <div className="mt-1 font-display text-xl font-semibold tabular-nums text-[#f0f4f8]">
                          {mergedArcadeBreakdown.sampleCabinetOpens.toLocaleString()}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#70c7c4]">
                          {mergedArcadeBreakdown.sampleCabinetRounds.toLocaleString()} rounds · Best{' '}
                          {mergedArcadeBreakdown.sampleCabinetBestScore.toLocaleString()}
                        </div>
                      </div>

                      <div className="border border-[#1c2635] bg-[#080c12] p-3">
                        <div className="font-mono text-[10px] tracking-[0.12em] text-[#939fae] uppercase">
                          Break Mode (Instant Play)
                        </div>
                        <div className="mt-1 font-display text-xl font-semibold tabular-nums text-[#f0f4f8]">
                          {mergedArcadeBreakdown.breakModeOpens.toLocaleString()}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#eab867]">
                          {mergedArcadeBreakdown.breakModeRounds.toLocaleString()} rounds ·{' '}
                          {mergedArcadeBreakdown.breakModeTrioCompletes.toLocaleString()} trios cleared
                        </div>
                      </div>

                      <div className="border border-[#1c2635] bg-[#080c12] p-3">
                        <div className="font-mono text-[10px] tracking-[0.12em] text-[#939fae] uppercase">
                          Orbit Arcade Floor
                        </div>
                        <div className="mt-1 font-display text-xl font-semibold tabular-nums text-[#f0f4f8]">
                          {mergedArcadeBreakdown.floorVisits.toLocaleString()}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#91c0ee]">
                          {mergedArcadeBreakdown.fullArcadeCabinetOpens.toLocaleString()} opens ·{' '}
                          {mergedArcadeBreakdown.fullArcadeRounds.toLocaleString()} rounds
                        </div>
                      </div>

                      <div className="border border-[#1c2635] bg-[#080c12] p-3">
                        <div className="font-mono text-[10px] tracking-[0.12em] text-[#939fae] uppercase">
                          Top Trio Best Score
                        </div>
                        <div className="mt-1 font-display text-xl font-semibold tabular-nums text-[#f0f4f8]">
                          {mergedArcadeBreakdown.breakModeBestTrioScore.toLocaleString()}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] tabular-nums text-[#939fae]">
                          {Object.keys(mergedArcadeBreakdown.cabinetRounds).length} active cabinets
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                      <HorizontalBarBreakdown
                        title="Rounds by Cabinet"
                        subtitle="Full Arcade, Break Mode & Sample Runner"
                        items={topEntries(mergedArcadeBreakdown.cabinetRounds, 9)}
                        accentColor="#70c7c4"
                        labelResolver={resolveArcadeLabel}
                        emptyLabel="No arcade rounds recorded in this window yet."
                      />
                      <HorizontalBarBreakdown
                        title="Cabinet Opens & Launches"
                        subtitle="Selections across arcade modes"
                        items={topEntries(mergedArcadeBreakdown.cabinetOpens, 9)}
                        accentColor="#91c0ee"
                        labelResolver={resolveArcadeLabel}
                        emptyLabel="No individual cabinet launches recorded yet."
                      />
                      <HorizontalBarBreakdown
                        title="Best Scores by Cabinet"
                        subtitle="Highest reported score per cabinet"
                        items={topEntries(mergedArcadeBreakdown.cabinetBestScores, 9)}
                        accentColor="#d99b43"
                        labelResolver={resolveArcadeLabel}
                        emptyLabel="Scores appear after players finish rounds."
                      />
                    </div>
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
                      <table className="w-full min-w-[460px] text-left font-mono text-xs sm:min-w-0">
                        <thead className="sticky top-0 bg-[#0b1017]">
                          <tr className="border-b border-[#1c2635] text-[11px] text-[#939fae]">
                            <th className="py-2 pr-3 font-normal">Visitor</th>
                            <th className="py-2 pr-3 font-normal">Surface · Chapter</th>
                            <th className="py-2 pr-3 font-normal">Location</th>
                            <th className="hidden py-2 pr-3 font-normal md:table-cell">Client</th>
                            <th className="hidden py-2 pr-3 font-normal sm:table-cell">Referrer</th>
                            <th className="py-2 text-right font-normal">Session / Idle</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(expressStats?.liveSessions ?? []).map((s) => {
                            const locText = formatRowLocationLabel(s);
                            return (
                              <tr
                                key={s.sessionId}
                                className="h-10 border-b border-[#131b26] text-[#dce3ec] transition-colors hover:bg-[#101722]"
                              >
                                <td className="py-2 pr-3 text-[#eab867]">{s.visitorId}</td>
                                <td className="py-2 pr-3">
                                  <span className="text-[#70c7c4]">
                                    {s.surface === 'landing' ? 'Landing' : 'Game'}
                                  </span>{' '}
                                  · {s.currentScreen} · {s.currentEpisode} (C{s.cycle})
                                </td>
                                <td className="py-2 pr-3 text-[#cbd5e1]">{locText || 'Stealth'}</td>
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
                            );
                          })}
                          {(expressStats?.liveSessions.length ?? 0) === 0 && (
                            <tr>
                              <td colSpan={6} className="py-8 text-center text-[#939fae]">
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
                            {ev.geoLabel && (
                              <span className="text-[#70c7c4]">· {ev.geoLabel}</span>
                            )}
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
                <div className="space-y-4">
                  {/* World Signal Relay Pings (1:1 parity with Global Signal Network) */}
                  <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                          World Signal Relay Pings (<span className="font-mono text-sm text-[#5ce1d4]">world_signals</span>)
                        </h4>
                        <p className="text-xs text-[#939fae]">
                          Showing {filteredWorldSignals.length} of {worldSignalRows.length} loaded relay pings ({worldSignalsTotalCount ?? worldSignalRows.length} all-time in Firestore) — 1:1 parity with Global Signal Network.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                        {(
                          [
                            { id: 'all', label: `All (${worldSignalRows.length})` },
                            { id: 'solo', label: `Beacon Only (${cloudSummary.geoDiagnostics.unmatchedWorldSignals})` },
                            { id: 'matched', label: `Matched (${cloudSummary.geoDiagnostics.matchedWorldSignals - cloudSummary.geoDiagnostics.upgradedFromBeaconSessions})` },
                            { id: 'upgraded', label: `Upgraded (${cloudSummary.geoDiagnostics.upgradedFromBeaconSessions})` },
                          ] as const
                        ).map((f) => (
                          <button
                            key={f.id}
                            type="button"
                            onClick={() => setBeaconStatusFilter(f.id)}
                            className={`border px-2 py-1 transition-colors ${
                              beaconStatusFilter === f.id
                                ? 'border-[#5ce1d4] bg-[#0c2024] text-[#9ff3ea]'
                                : 'border-[#243244] bg-[#070b11] text-[#9aa7b8] hover:text-[#f0f4f8]'
                            }`}
                          >
                            {f.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-3 max-h-[300px] overflow-auto cockpit-scroll">
                      <table className="w-full min-w-[460px] text-left font-mono text-xs sm:min-w-0">
                        <thead className="sticky top-0 bg-[#0b1017]">
                          <tr className="border-b border-[#1c2635] text-[11px] text-[#939fae]">
                            <th className="py-2 pr-3 font-normal">Timestamp</th>
                            <th className="py-2 pr-3 font-normal">Location</th>
                            <th className="py-2 pr-3 font-normal">Surface</th>
                            <th className="py-2 pr-3 font-normal">Episode</th>
                            <th className="py-2 pr-3 font-normal">Session Match</th>
                            <th className="hidden py-2 text-right font-normal md:table-cell">Beacon ID</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredWorldSignals.map((w, idx) => (
                            <tr
                              key={w.id || `${w.createdAtMs}_${w.city}_${idx}`}
                              className="h-9 border-b border-[#131b26] text-[#dce3ec] transition-colors hover:bg-[#101722]"
                            >
                              <td className="py-1.5 pr-3 whitespace-nowrap tabular-nums text-[#9aa7b8]">
                                {new Date(w.createdAtMs).toLocaleString()}
                              </td>
                              <td className="py-1.5 pr-3 text-[#f0f4f8]">{w.locationLabel}</td>
                              <td className="py-1.5 pr-3 text-[#70c7c4]">{w.surface || 'legacy'}</td>
                              <td className="py-1.5 pr-3 text-[#eab867]">{w.episodeId || '—'}</td>
                              <td className="py-1.5 pr-3">
                                <span
                                  className={
                                    w.matchStatus === 'solo'
                                      ? 'text-[#eab867]'
                                      : w.matchStatus === 'upgraded'
                                      ? 'text-[#5ce1d4]'
                                      : 'text-[#77c294]'
                                  }
                                >
                                  {w.matchStatus === 'solo'
                                    ? 'Beacon Only'
                                    : w.matchStatus === 'upgraded'
                                    ? 'Upgraded'
                                    : 'Matched'}
                                </span>
                              </td>
                              <td className="hidden py-1.5 text-right text-[#8f9cab] md:table-cell">
                                {(w.id || '—').slice(0, 22)}
                              </td>
                            </tr>
                          ))}
                          {!loadingData && filteredWorldSignals.length === 0 && (
                            <tr>
                              <td colSpan={6} className="py-6 text-center text-[#939fae]">
                                No relay pings match the current filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                          Persistent Cloud Milestone Log
                        </h4>
                        <p className="text-xs text-[#939fae]">
                          Showing {filteredCloudRows.length} matching records (loaded {cloudRows.length}{' '}
                          of {cloudRangeTotalCount} in window · {cloudAllTimeTotalCount} total Firestore
                          events)
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {hasMoreCloud && cloudRows.length < CLOUD_MAX_ROWS && (
                          <button
                            type="button"
                            onClick={() => void handleLoadMoreCloud()}
                            disabled={loadingMoreCloud}
                            className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#5ba4a4]/60 bg-[#0d1c1f] px-3 py-1.5 font-mono text-xs text-[#70c7c4] hover:border-[#70c7c4] disabled:opacity-50 sm:min-h-[34px]"
                          >
                            {loadingMoreCloud ? 'Loading...' : 'Load Older (+1,000)'}
                          </button>
                        )}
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
                      <table className="w-full min-w-[460px] text-left font-mono text-xs sm:min-w-0">
                        <thead className="sticky top-0 bg-[#0b1017]">
                          <tr className="border-b border-[#1c2635] text-[11px] text-[#939fae]">
                            <th className="py-2 pr-3 font-normal">Timestamp</th>
                            <th className="py-2 pr-3 font-normal">Event</th>
                            <th className="py-2 pr-3 font-normal">Episode / Detail</th>
                            <th className="hidden py-2 pr-3 font-normal lg:table-cell">Location</th>
                            <th className="hidden py-2 pr-3 font-normal sm:table-cell">Device</th>
                            <th className="hidden py-2 pr-3 font-normal md:table-cell">Referrer</th>
                            <th className="py-2 text-right font-normal">Visitor</th>
                          </tr>
                        </thead>
                        <tbody>
                          {loadingData && cloudRows.length === 0 ? (
                            [0, 1, 2, 3, 4].map((idx) => (
                              <tr key={idx} className="h-10 border-b border-[#131b26]">
                                <td colSpan={7} className="py-2">
                                  <div className="h-4 animate-pulse bg-[#131b26]" />
                                </td>
                              </tr>
                            ))
                          ) : (
                            filteredCloudRows.map((r) => {
                              const sGeo = r.sessionId ? cloudSummary.sessionGeoById[r.sessionId] : undefined;
                              const locLabel = formatRowLocationLabel({
                                city: r.city || sGeo?.city,
                                region: r.region || sGeo?.region,
                                countryCode: r.countryCode || sGeo?.countryCode,
                                countryName: r.countryName || sGeo?.countryName,
                              });
                              return (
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
                                  <td className="hidden py-2 pr-3 text-[#cbd5e1] lg:table-cell">
                                    {locLabel || '—'}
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
                              );
                            })
                          )}
                          {!loadingData && filteredCloudRows.length === 0 && (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-[#939fae]">
                                No Firestore milestone events match the current filter.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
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
                  <div className="space-y-3 border border-[#1e2937] bg-[#0b1017] p-4 sm:p-5 lg:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
                          Global Signal Network Diagnostics
                        </h4>
                        <p className="mt-0.5 text-xs text-[#939fae]">
                          Owner-only health readout for Firestore <span className="font-mono">world_signals</span> persistence, archive reads, and retry state.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRelayDiag(getRelayDiagnosticsState());
                            void loadAllTelemetry();
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#253244] bg-[#0e1520] px-3 py-1 font-mono text-xs text-[#dce3ec] hover:border-[#5ce1d4]"
                        >
                          <RefreshCw className="h-3.5 w-3.5 text-[#5ce1d4]" />
                          Refresh Check
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            void Promise.allSettled([
                              flushTelemetryOutbox(),
                              retryPendingWorldSignal(),
                            ]).finally(() => {
                              setRelayDiag(getRelayDiagnosticsState());
                            });
                          }}
                          className="inline-flex min-h-[34px] items-center gap-1.5 border border-[#d99b43]/60 bg-[#171209] px-3 py-1 font-mono text-xs text-[#eab867] hover:bg-[#d99b43] hover:text-[#07090d]"
                        >
                          Flush Outbox &amp; Retry
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-2 border-t border-[#161f2b] pt-3 font-mono text-[11px] sm:grid-cols-2 lg:grid-cols-4">
                      <div className="border border-[#192330] bg-[#070b11] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">BEACON WRITE STATE</span>
                        <strong className="mt-0.5 block text-[#eab867]">{relayDiag.beaconStatus}</strong>
                        <span className="block text-[10px] text-[#939fae]">
                          Pending: {relayDiag.pendingWrites} · Failed: {relayDiag.failedWrites}
                        </span>
                      </div>
                      <div className="border border-[#192330] bg-[#070b11] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">PERSISTENT OUTBOX</span>
                        <strong className="mt-0.5 block text-[#70c7c4] tabular-nums">
                          {relayDiag.outboxTotalPending} queued
                        </strong>
                        <span className="block text-[10px] text-[#939fae] tabular-nums">
                          Milestones: {relayDiag.milestonePendingWrites} pend · {relayDiag.milestoneFailedWrites} fail
                        </span>
                      </div>
                      <div className="border border-[#192330] bg-[#070b11] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">WORLD_SIGNALS DOCS</span>
                        <strong className="mt-0.5 block text-[#f0f4f8] tabular-nums">
                          {worldSignalsTotalCount !== null ? worldSignalsTotalCount : 'Unavailable'}
                        </strong>
                        <span className="block text-[10px] text-[#939fae] tabular-nums">
                          Sampled: {worldSignalRows.length} · Map fetched: {relayDiag.totalFetchedDocs}
                        </span>
                      </div>
                      <div className="border border-[#192330] bg-[#070b11] p-2.5">
                        <span className="block text-[10px] text-[#8f9cab]">LAST READ / WRITE</span>
                        <strong className="mt-0.5 block truncate text-[#dce3ec]">
                          R: {relayDiag.lastReadAt ? new Date(relayDiag.lastReadAt).toLocaleTimeString() : '—'}
                        </strong>
                        <span className="block truncate text-[10px] text-[#939fae]">
                          B: {relayDiag.lastWriteAt ? new Date(relayDiag.lastWriteAt).toLocaleTimeString() : '—'} · M: {relayDiag.lastMilestoneWriteAt ? new Date(relayDiag.lastMilestoneWriteAt).toLocaleTimeString() : '—'}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1 font-mono text-[11px] text-[#9aa7b8]">
                      <p>
                        Coverage:{' '}
                        <span className="text-[#dce3ec]">
                          {relayDiag.earliestSignalAt ? new Date(relayDiag.earliestSignalAt).toLocaleDateString() : '—'}
                          {' → '}
                          {relayDiag.latestSignalAt ? new Date(relayDiag.latestSignalAt).toLocaleDateString() : '—'}
                        </span>
                        {' · '}Archive: <span className="text-[#70c7c4]">{relayDiag.archiveStatus}</span> · live:{relayDiag.liveStatus}
                      </p>
                      {(worldSignalsReadError || relayDiag.lastReadError || relayDiag.lastWriteError || relayDiag.lastMilestoneWriteError) && (
                        <div className="border border-red-500/35 bg-red-950/25 p-2 text-red-200">
                          {worldSignalsReadError && <p>Owner archive read error: {worldSignalsReadError}</p>}
                          {relayDiag.lastReadError && <p>Map archive read error: {relayDiag.lastReadError}</p>}
                          {relayDiag.lastWriteError && <p>Last beacon write error: {relayDiag.lastWriteError}</p>}
                          {relayDiag.lastMilestoneWriteError && <p>Last milestone write error: {relayDiag.lastMilestoneWriteError}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {shareRegionalCardOpen && (
        <ShareRegionalCardModal
          isOpen={shareRegionalCardOpen}
          onClose={() => setShareRegionalCardOpen(false)}
          source={regionalCardSource}
        />
      )}
    </div>
  );
}
