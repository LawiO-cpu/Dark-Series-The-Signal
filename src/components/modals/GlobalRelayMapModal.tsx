import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { EPISODES } from '../../data/episodes';
import { getMacroRegion } from '../../data/geoHubs';
import {
  fetchGlobalRelayLiveOnly,
  fetchGlobalRelayMap,
  getResolvedClientGeo,
  type GlobalRelayMapData,
  type GlobalRelayNode,
  type GlobalRelayRange,
} from '../../telemetry/telemetryClient';
import type { RegionalCardSourceData } from '../../telemetry/regionalStatsCard';
import { ShareRegionalCardModal } from './ShareRegionalCardModal';
import {
  AlertTriangle,
  Compass,
  Eye,
  EyeOff,
  Globe2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Search,
  Share2,
  ShieldCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

const ThreeSignalGlobe = lazy(() =>
  import('../visuals/ThreeSignalGlobe').then((m) => ({ default: m.ThreeSignalGlobe })),
);

const MAP_WIDTH = 960;
const MAP_HEIGHT = 480;

type MapRegionPreset = 'global' | 'americas' | 'emea' | 'apac';

const REGION_VIEWBOX: Record<MapRegionPreset, { label: string; vb: [number, number, number, number] }> = {
  global: { label: 'Global', vb: [0, 0, MAP_WIDTH, MAP_HEIGHT] },
  americas: { label: 'Americas', vb: [70, 35, 360, 410] },
  emea: { label: 'Europe & Africa', vb: [385, 30, 310, 370] },
  apac: { label: 'Asia & Pacific', vb: [570, 50, 385, 390] },
};

const FILTER_OPTIONS: ReadonlyArray<{ id: GlobalRelayRange; label: string }> = [
  { id: 'all', label: 'All History' },
  { id: '30d', label: '30d' },
  { id: '7d', label: '7d' },
  { id: '24h', label: '24h' },
  { id: 'live', label: 'Live Now' },
];

function formatRelativeAge(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'just now';
  const diffSec = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  if (diffDays < 30) return `${diffDays}d ago`;
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatShortDate(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 'Unknown';
  return new Date(ts).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatNodeRegionLine(node: GlobalRelayNode): string {
  const reg = (node.region || '').trim();
  if (reg && reg.toLowerCase() !== node.city.toLowerCase()) {
    return `${node.city}, ${reg} · ${node.countryName}`;
  }
  return `${node.city}, ${node.countryName}`;
}

function getEpisodeTitle(epId: string): string {
  const found = EPISODES.find((e) => e.id === epId);
  return found ? `${found.code} · ${found.title}` : epId.toUpperCase();
}

function formatArchiveStatusBadge(data: GlobalRelayMapData | null): {
  tone: 'ok' | 'warn' | 'error' | 'muted';
  label: string;
} {
  if (!data) return { tone: 'muted', label: 'Syncing...' };
  switch (data.sourceStatus) {
    case 'both':
      return { tone: 'ok', label: 'Live + Archive' };
    case 'archive_only':
      return { tone: 'ok', label: 'Archive Only' };
    case 'live_only':
      return { tone: 'warn', label: 'Live Only' };
    case 'cached':
      return { tone: 'warn', label: 'Cached Archive' };
    case 'archive_unavailable':
      return { tone: 'error', label: 'Archive Unavailable' };
    case 'both_unavailable':
      return { tone: 'error', label: 'Network Unavailable' };
    case 'empty':
      return { tone: 'muted', label: 'No Beacons Yet' };
  }
}

export function GlobalRelayMapModal({
  broadcastLocation,
  reducedMotion,
  onToggleBroadcast,
  onClose,
}: {
  broadcastLocation: boolean;
  reducedMotion: boolean;
  onToggleBroadcast: () => void;
  onClose: () => void;
}) {
  const [data, setData] = useState<GlobalRelayMapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [filterMode, setFilterMode] = useState<GlobalRelayRange>('all');
  const [regionPreset, setRegionPreset] = useState<MapRegionPreset>('global');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoomScale, setZoomScale] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [shareCardOpen, setShareCardOpen] = useState(false);

  // Historical Timeline Playback (strictly driven by verified timestamped beacons)
  const [timelineGranularity, setTimelineGranularity] = useState<'daily' | 'monthly'>('daily');
  const [timelineActive, setTimelineActive] = useState(false);
  const [timelinePlaying, setTimelinePlaying] = useState(false);
  const [timelineIndex, setTimelineIndex] = useState(0);

  const refreshTimerRef = useRef<number | null>(null);
  const loadedDocLimitRef = useRef(2000);

  const loadMap = useCallback(async (opts?: { docLimit?: number; range?: GlobalRelayRange }) => {
    const targetLimit = opts?.docLimit ?? loadedDocLimitRef.current;
    const isExpand = targetLimit > loadedDocLimitRef.current;
    if (isExpand) {
      setLoadingOlder(true);
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetchGlobalRelayMap({ range: 'all', docLimit: targetLimit });
      loadedDocLimitRef.current = targetLimit;
      setData(res);
      if (res.sourceStatus === 'both_unavailable') {
        setError(res.archiveError || 'Unable to reach live relay service or historical archive.');
      }
      setSelectedId((prev) => {
        if (prev && res.nodes.some((n) => n.id === prev)) return prev;
        return res.nodes[0]?.id ?? null;
      });
    } catch {
      setError('Unable to reach the global signal network right now.');
    } finally {
      setLoading(false);
      setLoadingOlder(false);
    }
  }, []);

  // Refresh live Express sessions every 30s without re-reading the entire Firestore archive
  const refreshLiveOverlay = useCallback(async () => {
    const live = await fetchGlobalRelayLiveOnly();
    if (!live.expressOk) return;
    setData((prev) => {
      if (!prev) return prev;
      const byId = new Map<string, GlobalRelayNode>();
      for (const n of prev.nodes) {
        byId.set(n.id, { ...n, liveCount: 0 });
      }
      for (const en of live.nodes) {
        const existing = byId.get(en.id);
        if (existing) {
          existing.liveCount = en.liveCount;
          existing.recentCount = Math.max(existing.recentCount, en.recentCount, en.liveCount);
          existing.historicalCount = Math.max(existing.historicalCount, existing.recentCount, existing.liveCount);
          existing.lastSeenAt =
            Date.parse(en.lastSeenAt) > Date.parse(existing.lastSeenAt)
              ? en.lastSeenAt
              : existing.lastSeenAt;
          existing.archiveStatus = en.liveCount > 0 ? 'live' : existing.recentCount > 0 ? 'recent_24h' : 'archived';
        } else {
          byId.set(en.id, {
            ...en,
            firstSeenAt: en.firstSeenAt || en.lastSeenAt,
            archiveStatus: en.liveCount > 0 ? 'live' : en.recentCount > 0 ? 'recent_24h' : 'archived',
          });
        }
      }
      const nextNodes = Array.from(byId.values()).sort((a, b) => {
        if (b.liveCount !== a.liveCount) return b.liveCount - a.liveCount;
        if (b.recentCount !== a.recentCount) return b.recentCount - a.recentCount;
        if (b.historicalCount !== a.historicalCount) return b.historicalCount - a.historicalCount;
        return (Date.parse(b.lastSeenAt) || 0) - (Date.parse(a.lastSeenAt) || 0);
      });
      return {
        ...prev,
        liveCount: Math.max(live.liveCount, nextNodes.reduce((acc, n) => acc + n.liveCount, 0)),
        nodes: nextNodes,
      };
    });
  }, []);

  useEffect(() => {
    void loadMap();
    refreshTimerRef.current = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshLiveOverlay();
      }
    }, 30_000);
    return () => {
      if (refreshTimerRef.current !== null) window.clearInterval(refreshTimerRef.current);
    };
  }, [loadMap, refreshLiveOverlay]);

  const timelineSeries = useMemo(() => {
    if (!data) return [];
    return timelineGranularity === 'monthly' ? data.timelineMonthly : data.timelineDaily;
  }, [data, timelineGranularity]);

  useEffect(() => {
    if (timelineSeries.length > 0) {
      setTimelineIndex((prev) => Math.min(prev, timelineSeries.length - 1));
    } else {
      setTimelineActive(false);
      setTimelinePlaying(false);
    }
  }, [timelineSeries.length]);

  const timelineIndexRef = useRef(timelineIndex);
  timelineIndexRef.current = timelineIndex;

  useEffect(() => {
    if (!timelinePlaying || !timelineActive || timelineSeries.length < 2) return;
    const timer = window.setInterval(() => {
      const next = timelineIndexRef.current + 1;
      if (next >= timelineSeries.length) {
        setTimelinePlaying(false);
        return;
      }
      timelineIndexRef.current = next;
      setTimelineIndex(next);
    }, reducedMotion ? 1100 : 650);
    return () => window.clearInterval(timer);
  }, [reducedMotion, timelineActive, timelinePlaying, timelineSeries.length]);

  const activeTimelinePoint = timelineActive ? timelineSeries[timelineIndex] ?? null : null;
  const highlightedHubIds = useMemo(() => {
    if (!activeTimelinePoint) return null;
    return new Set(activeTimelinePoint.hubIds);
  }, [activeTimelinePoint]);

  // Build memoized Natural Earth SVG country paths & graticule once
  const { countryPaths, graticulePath, projection } = useMemo(() => {
    const topo = countriesAtlas as unknown as Topology<{
      countries: GeometryCollection;
    }>;
    const countriesGeo = feature(topo, topo.objects.countries);
    const proj = geoNaturalEarth1().fitExtent(
      [
        [16, 16],
        [MAP_WIDTH - 16, MAP_HEIGHT - 16],
      ],
      countriesGeo,
    );
    const pathGen = geoPath(proj);
    const paths = countriesGeo.features.map((f, idx) => ({
      id: String(f.id ?? idx),
      d: pathGen(f) ?? '',
    }));
    const grat = pathGen(geoGraticule10()) ?? '';
    return { countryPaths: paths, graticulePath: grat, projection: proj };
  }, []);

  const visibleNodes = useMemo(() => {
    const nodes = data?.nodes ?? [];
    const nowMs = Date.now();
    const cutoff7d = nowMs - 7 * 86_400_000;
    const cutoff30d = nowMs - 30 * 86_400_000;
    const q = searchQuery.trim().toLowerCase();

    return nodes.filter((n) => {
      if (filterMode === 'live' && n.liveCount <= 0) return false;
      if (filterMode === '24h' && n.liveCount <= 0 && n.recentCount <= 0) return false;
      if (filterMode === '7d') {
        const lastMs = Date.parse(n.lastSeenAt) || 0;
        if (n.liveCount <= 0 && n.recentCount <= 0 && lastMs < cutoff7d) return false;
      }
      if (filterMode === '30d') {
        const lastMs = Date.parse(n.lastSeenAt) || 0;
        if (n.liveCount <= 0 && n.recentCount <= 0 && lastMs < cutoff30d) return false;
      }
      if (!q) return true;
      return (
        n.city.toLowerCase().includes(q) ||
        (n.region || '').toLowerCase().includes(q) ||
        n.countryName.toLowerCase().includes(q) ||
        n.countryCode.toLowerCase().includes(q)
      );
    });
  }, [data, filterMode, searchQuery]);

  const visibleCountriesCount = useMemo(
    () => new Set(visibleNodes.map((n) => n.countryCode)).size,
    [visibleNodes],
  );

  const visibleSignalCount = useMemo(() => {
    if (filterMode === 'live') return visibleNodes.reduce((acc, n) => acc + n.liveCount, 0);
    if (filterMode === '24h') return visibleNodes.reduce((acc, n) => acc + n.recentCount, 0);
    return visibleNodes.reduce((acc, n) => acc + n.historicalCount, 0);
  }, [filterMode, visibleNodes]);

  const relayCardSource = useMemo<RegionalCardSourceData>(() => {
    const countries: Record<string, number> = {};
    const regions: Record<string, number> = {};
    const cities: Record<string, number> = {};
    const macroRegions: Record<string, number> = {};
    const pins = visibleNodes.map((n) => {
      const weight =
        filterMode === 'live'
          ? n.liveCount
          : filterMode === '24h'
          ? Math.max(n.recentCount, n.liveCount)
          : Math.max(n.historicalCount, n.recentCount, n.liveCount);
      const cName = n.countryName || n.countryCode;
      countries[cName] = (countries[cName] || 0) + weight;
      const rName = n.region ? `${n.region}, ${n.countryCode}` : cName;
      regions[rName] = (regions[rName] || 0) + weight;
      const cityName = n.city ? `${n.city}, ${n.countryCode}` : cName;
      cities[cityName] = (cities[cityName] || 0) + weight;
      const macro = getMacroRegion(n.countryCode);
      macroRegions[macro] = (macroRegions[macro] || 0) + weight;
      return {
        label: n.city || cName,
        countryCode: n.countryCode,
        lat: n.lat,
        lng: n.lng,
        weight,
        isLive: n.liveCount > 0,
      };
    });

    const windowLabel =
      filterMode === 'live'
        ? 'Live Now'
        : filterMode === '24h'
        ? 'Last 24 Hours'
        : filterMode === '7d'
        ? 'Last 7 Days'
        : filterMode === '30d'
        ? 'Last 30 Days'
        : 'All Time';

    return {
      variant: 'community',
      windowLabel,
      countries,
      regions,
      cities,
      macroRegions,
      totalSignalsOverride: visibleSignalCount,
      countriesCountOverride: visibleCountriesCount,
      hubsCountOverride: visibleNodes.length,
      liveCount: visibleNodes.reduce((acc, n) => acc + (n.liveCount > 0 ? 1 : 0), 0),
      pins,
    };
  }, [filterMode, visibleCountriesCount, visibleNodes, visibleSignalCount]);

  const projectedNodes = useMemo(() => {
    return visibleNodes
      .map((node) => {
        const coords = projection([node.lng, node.lat]);
        if (!coords) return null;
        return { node, x: coords[0], y: coords[1] };
      })
      .filter((item): item is { node: GlobalRelayNode; x: number; y: number } => item !== null);
  }, [visibleNodes, projection]);

  const clientGeo = broadcastLocation ? getResolvedClientGeo() : null;
  const activeInspectId = hoveredId ?? selectedId;
  const inspectedEntry = useMemo(
    () => projectedNodes.find((p) => p.node.id === activeInspectId) ?? projectedNodes[0] ?? null,
    [projectedNodes, activeInspectId],
  );

  const relayArcs = useMemo(() => {
    if (projectedNodes.length < 2) return [];
    const anchor = projectedNodes[0];
    return projectedNodes.slice(1, 9).map((target) => {
      const mx = (anchor.x + target.x) / 2;
      const my =
        (anchor.y + target.y) / 2 -
        Math.min(48, Math.hypot(target.x - anchor.x, target.y - anchor.y) * 0.18);
      return {
        id: `${anchor.node.id}_${target.node.id}`,
        d: `M ${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
        live: anchor.node.liveCount > 0 && target.node.liveCount > 0,
      };
    });
  }, [projectedNodes]);

  const viewBoxStr = useMemo(() => {
    const [bx, by, bw, bh] = REGION_VIEWBOX[regionPreset].vb;
    const z = Math.max(1, Math.min(2.2, zoomScale));
    const nw = bw / z;
    const nh = bh / z;
    let cx = bx + bw / 2;
    let cy = by + bh / 2;
    if (z > 1 && inspectedEntry && regionPreset === 'global') {
      cx = inspectedEntry.x;
      cy = inspectedEntry.y;
    }
    const vx = Math.max(0, Math.min(MAP_WIDTH - nw, cx - nw / 2));
    const vy = Math.max(0, Math.min(MAP_HEIGHT - nh, cy - nh / 2));
    return `${vx.toFixed(1)} ${vy.toFixed(1)} ${nw.toFixed(1)} ${nh.toFixed(1)}`;
  }, [regionPreset, zoomScale, inspectedEntry]);

  const statusBadge = formatArchiveStatusBadge(data);
  const archiveFailed =
    data?.sourceStatus === 'archive_unavailable' || data?.sourceStatus === 'both_unavailable';
  const showMiddleKpiUnavailable =
    archiveFailed && filterMode !== 'live' && filterMode !== '24h';

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#030509]/92 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="globalRelayMapTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section className="my-auto flex max-h-[calc(100dvh-1rem)] w-full max-w-[1340px] flex-col overflow-hidden border border-[#2a384b] bg-[#080c12] shadow-2xl sm:max-h-[92dvh]">
        {/* Sticky Top Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1d2735] bg-[#090e15] px-3.5 py-2.5 sm:px-6 sm:py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#5ce1d4] sm:text-[11px]">
              <Globe2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">86.6 FM · COARSE ANONYMIZED RELAY ARCHIVE</span>
            </div>
            <h2
              id="globalRelayMapTitle"
              className="mt-0.5 truncate font-display text-lg font-semibold text-[#f3f6fa] sm:text-2xl"
            >
              Global Signal Network
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => void loadMap()}
              disabled={loading}
              aria-label="Refresh global signal network"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border border-[#283548] bg-[#0d141e] px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] transition-colors touch-manipulation hover:border-[#5ce1d4] hover:text-[#f0f4f8] disabled:opacity-50 sm:min-h-[36px] sm:min-w-0 sm:px-3"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#5ce1d4]' : 'text-[#5ce1d4]'}`}
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close global signal network"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#283548] bg-[#0d141e] p-1.5 text-[#9aa7b8] transition-colors touch-manipulation hover:border-[#d99b43] hover:text-[#f0f4f8] sm:min-h-[36px] sm:min-w-[36px]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto cockpit-scroll p-3 sm:space-y-4 sm:p-5">
          {/* Archive Availability Notice (Never hides failure as 0 signals) */}
          {data && (data.sourceStatus === 'archive_unavailable' || data.sourceStatus === 'both_unavailable' || data.sourceStatus === 'cached') && (
            <div
              role="status"
              className={`flex flex-wrap items-center justify-between gap-2 border px-3 py-2 font-mono text-[11px] ${
                data.sourceStatus === 'cached'
                  ? 'border-[#d99b43]/55 bg-[#171209] text-[#f5d79b]'
                  : 'border-red-500/45 bg-[#1a0d0f] text-red-200'
              }`}
            >
              <span className="inline-flex items-center gap-2">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                {data.sourceStatus === 'cached'
                  ? `Showing cached historical archive while Firestore is unreachable.${data.archiveError ? ` (${data.archiveError})` : ''}`
                  : data.sourceStatus === 'archive_unavailable'
                  ? `Historical archive unavailable — live sessions only.${data.archiveError ? ` (${data.archiveError})` : ''}`
                  : `Live relay service and historical archive unavailable.${data.archiveError ? ` (${data.archiveError})` : ''}`}
              </span>
              <button
                type="button"
                onClick={() => void loadMap()}
                className="border border-current/40 px-2.5 py-0.5 text-[10px] hover:bg-white/10"
              >
                Retry
              </button>
            </div>
          )}

          {/* Compact KPI & Privacy Ribbon */}
          <div className="grid min-w-0 gap-2.5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="grid min-w-0 grid-cols-3 gap-px border border-[#1f2937] bg-[#1f2937] font-mono tabular-nums">
              <div className="min-w-0 bg-[#0b1017] px-2.5 py-2 sm:px-4">
                <span className="block truncate text-[10px] tracking-wider text-[#939fae]">
                  LIVE SESSIONS
                </span>
                <strong className="mt-0.5 block text-lg font-semibold text-[#5ce1d4] sm:text-xl">
                  {data ? (data.sourceStatus === 'both_unavailable' ? '—' : data.liveCount) : '—'}
                </strong>
              </div>
              <div className="min-w-0 bg-[#0b1017] px-2.5 py-2 sm:px-4">
                <span className="block truncate text-[10px] tracking-wider text-[#939fae]">
                  {filterMode === 'all'
                    ? 'ARCHIVED SIGNALS'
                    : filterMode === '30d'
                    ? 'SIGNALS (30D)'
                    : filterMode === '7d'
                    ? 'SIGNALS (7D)'
                    : filterMode === '24h'
                    ? 'SIGNALS (24H)'
                    : 'ACTIVE BEACONS'}
                </span>
                <strong className="mt-0.5 block text-lg font-semibold text-[#eab867] sm:text-xl">
                  {!data || showMiddleKpiUnavailable ? '—' : visibleSignalCount}
                </strong>
              </div>
              <div className="min-w-0 bg-[#0b1017] px-2.5 py-2 sm:px-4">
                <span className="block truncate text-[10px] tracking-wider text-[#939fae]">
                  COUNTRIES
                </span>
                <strong className="mt-0.5 block text-lg font-semibold text-[#f0f4f8] sm:text-xl">
                  {!data || showMiddleKpiUnavailable ? '—' : visibleCountriesCount}
                </strong>
              </div>
            </div>

            <div className="flex min-w-0 flex-col items-stretch justify-between gap-2.5 border border-[#1f2937] bg-[#0b1017] px-3 py-2.5 sm:flex-row sm:items-center sm:px-4 sm:py-2">
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <ShieldCheck className="h-4 w-4 shrink-0 text-[#5ce1d4]" />
                <div className="min-w-0">
                  <span className="block truncate font-mono text-[10px] text-[#cbd5e1]">
                    {broadcastLocation
                      ? clientGeo
                        ? `RELAYING: ${clientGeo.city.toUpperCase()}, ${clientGeo.countryCode}`
                        : 'RELAYING: COARSE REGION ONLY'
                      : 'STEALTH MODE · LOCATION HIDDEN'}
                  </span>
                  <span className="block truncate text-[11px] text-[#8f9cab]">
                    Approximate city-level hub · No IP or GPS stored
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleBroadcast}
                aria-pressed={broadcastLocation}
                className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap border px-3 py-1.5 font-mono text-[10px] transition-colors touch-manipulation sm:min-h-[34px] sm:px-2.5 ${
                  broadcastLocation
                    ? 'border-[#5ce1d4]/60 bg-[#0b1f22] text-[#9ff3ea] hover:bg-[#5ce1d4] hover:text-[#07090d]'
                    : 'border-[#334155] bg-[#0f151f] text-[#9aa7b8] hover:border-[#d99b43] hover:text-[#f0f4f8]'
                }`}
              >
                {broadcastLocation ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                {broadcastLocation ? 'Sharing: ON' : 'Sharing: OFF'}
              </button>
            </div>
          </div>

          {/* Main Stage: World Radar Map + Regional Relay Roster */}
          <div className="grid min-w-0 grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1.68fr)_minmax(0,1fr)] lg:items-stretch">
            {/* Map Canvas Panel */}
            <div className="flex min-w-0 flex-col overflow-hidden border border-[#1f2b3a] bg-[#060a0f]">
              {/* Map Toolbar */}
              <div className="flex min-w-0 flex-col gap-2 border-b border-[#17212e] bg-[#0a1018] px-2.5 py-2 sm:px-3">
                <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-1">
                    {viewMode === '2d' ? (
                      (Object.keys(REGION_VIEWBOX) as MapRegionPreset[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => {
                            setRegionPreset(key);
                            setZoomScale(1);
                          }}
                          className={`inline-flex min-h-[36px] items-center whitespace-nowrap px-2.5 font-mono text-[10px] transition-colors touch-manipulation sm:min-h-[30px] ${
                            regionPreset === key
                              ? 'border border-[#5ce1d4]/60 bg-[#0c2024] text-[#a7f5ec]'
                              : 'border border-transparent text-[#939fae] hover:text-[#f0f4f8]'
                          }`}
                        >
                          {REGION_VIEWBOX[key].label}
                        </button>
                      ))
                    ) : (
                      <span className="inline-flex min-h-[30px] items-center px-1.5 font-mono text-[10px] tracking-wider text-[#5ce1d4]">
                        DRAG TO ORBIT · SCROLL TO ZOOM · CLICK BEACON
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="flex border border-[#243142] bg-[#070b10]">
                      <button
                        type="button"
                        onClick={() => setViewMode('2d')}
                        aria-pressed={viewMode === '2d'}
                        className={`inline-flex min-h-[36px] items-center whitespace-nowrap px-2.5 font-mono text-[10px] touch-manipulation sm:min-h-[30px] ${
                          viewMode === '2d' ? 'bg-[#0b2124] text-[#5ce1d4]' : 'text-[#939fae] hover:text-[#f0f4f8]'
                        }`}
                      >
                        2D Radar
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('3d')}
                        aria-pressed={viewMode === '3d'}
                        className={`inline-flex min-h-[36px] items-center whitespace-nowrap border-l border-[#243142] px-2.5 font-mono text-[10px] touch-manipulation sm:min-h-[30px] ${
                          viewMode === '3d' ? 'bg-[#1a150c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
                        }`}
                      >
                        3D Globe
                      </button>
                    </div>

                    {viewMode === '2d' && (
                      <div className="flex shrink-0 border border-[#243142] bg-[#070b10]">
                        <button
                          type="button"
                          aria-label="Zoom out"
                          onClick={() => setZoomScale((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
                          disabled={zoomScale <= 1}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center text-[#cbd5e1] touch-manipulation hover:text-[#5ce1d4] disabled:opacity-35 sm:min-h-[30px] sm:min-w-[30px]"
                        >
                          <ZoomOut className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label="Zoom in"
                          onClick={() => setZoomScale((z) => Math.min(2.2, Number((z + 0.35).toFixed(2))))}
                          disabled={zoomScale >= 2.2}
                          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center border-l border-[#243142] text-[#cbd5e1] touch-manipulation hover:text-[#5ce1d4] disabled:opacity-35 sm:min-h-[30px] sm:min-w-[30px]"
                        >
                          <ZoomIn className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 5-mode Time Range Filter Row */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#141d28] pt-2">
                  <div className="flex max-w-full flex-nowrap overflow-x-auto border border-[#243142] bg-[#070b10]">
                    {FILTER_OPTIONS.map((opt, idx) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFilterMode(opt.id)}
                        aria-pressed={filterMode === opt.id}
                        className={`inline-flex min-h-[40px] shrink-0 items-center whitespace-nowrap px-2.5 font-mono text-[10px] transition-colors touch-manipulation sm:min-h-[28px] ${
                          idx > 0 ? 'border-l border-[#243142]' : ''
                        } ${
                          filterMode === opt.id
                            ? opt.id === 'live'
                              ? 'bg-[#0b2124] text-[#5ce1d4]'
                              : opt.id === 'all'
                              ? 'bg-[#1a150c] text-[#eab867]'
                              : 'bg-[#141d2a] text-[#e2e8f0]'
                            : 'text-[#939fae] hover:text-[#f0f4f8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {data?.hasMoreArchive && (
                      <button
                        type="button"
                        disabled={loadingOlder}
                        onClick={() => void loadMap({ docLimit: Math.min(4000, loadedDocLimitRef.current + 1000) })}
                        className="inline-flex min-h-[40px] items-center whitespace-nowrap border border-[#5ba4a4]/60 bg-[#0d1c1f] px-2.5 py-1 font-mono text-[10px] text-[#70c7c4] hover:border-[#70c7c4] disabled:opacity-50 sm:min-h-[28px]"
                      >
                        {loadingOlder ? 'Loading...' : '+ Load Older Archive'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!data || visibleNodes.length === 0}
                      onClick={() => setShareCardOpen(true)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap border border-[#d99b43]/70 bg-[#1a1308] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#f4cf8b] transition-colors hover:bg-[#d99b43] hover:text-[#07090d] disabled:opacity-40 sm:min-h-[28px]"
                    >
                      <Share2 className="h-3 w-3" />
                      Share Card
                    </button>
                  </div>
                </div>
              </div>

              {/* Map / 3D Globe Projection Viewport */}
              <div className="relative flex flex-1 flex-col bg-[#05080d]">
                <div className="relative aspect-[16/10] min-h-[210px] w-full flex-1 overflow-hidden sm:aspect-[16/9] sm:min-h-[300px] lg:min-h-[360px]">
                  {viewMode === '3d' ? (
                    <Suspense
                      fallback={
                        <div className="flex h-full w-full items-center justify-center bg-[#05080d] font-mono text-xs text-[#939fae]">
                          Initializing 3D carrier sphere...
                        </div>
                      }
                    >
                      <ThreeSignalGlobe
                        nodes={visibleNodes}
                        selectedId={inspectedEntry?.node.id ?? null}
                        clientGeo={clientGeo}
                        reducedMotion={reducedMotion}
                        highlightedHubIds={highlightedHubIds}
                        onSelectNode={(id) => setSelectedId(id)}
                      />
                    </Suspense>
                  ) : (
                    <svg
                      viewBox={viewBoxStr}
                      className="h-full w-full select-none"
                      role="img"
                      aria-label="World map showing anonymized live, recent, and archived Signal 1986 relay hubs"
                    >
                      <defs>
                        <radialGradient id="s86RadarBg" cx="50%" cy="48%" r="60%">
                          <stop offset="0%" stopColor="#0d1824" stopOpacity="0.85" />
                          <stop offset="100%" stopColor="#05080d" stopOpacity="1" />
                        </radialGradient>
                      </defs>

                      <rect x={0} y={0} width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#s86RadarBg)" />

                      <path
                        d={graticulePath}
                        fill="none"
                        stroke="#14202e"
                        strokeWidth={0.55}
                        strokeDasharray="2 3"
                      />

                      <g>
                        {countryPaths.map((c) => (
                          <path
                            key={c.id}
                            d={c.d}
                            fill="#0f1824"
                            stroke="#2a3e57"
                            strokeWidth={0.58}
                          />
                        ))}
                      </g>

                      <g className="pointer-events-none">
                        {relayArcs.map((arc) => (
                          <path
                            key={arc.id}
                            d={arc.d}
                            fill="none"
                            stroke={arc.live ? '#5ce1d4' : '#d99b43'}
                            strokeOpacity={arc.live ? 0.36 : 0.16}
                            strokeWidth={arc.live ? 1 : 0.75}
                            strokeDasharray={arc.live ? undefined : '3 3'}
                          />
                        ))}
                      </g>

                      <g>
                        {projectedNodes.map(({ node, x, y }) => {
                          const isLive = node.liveCount > 0;
                          const isRecent24h = !isLive && node.recentCount > 0;
                          const isSelected = inspectedEntry?.node.id === node.id;
                          const inTimeline = !highlightedHubIds || highlightedHubIds.has(node.id);
                          const isSelf =
                            clientGeo &&
                            clientGeo.countryCode === node.countryCode &&
                            clientGeo.city.toLowerCase() === node.city.toLowerCase();
                          const radius = isLive
                            ? Math.min(7.5, 4 + Math.log2(node.liveCount + 1) * 1.4)
                            : isRecent24h
                            ? Math.min(5.5, 3.2 + Math.log2(node.recentCount + 1))
                            : Math.min(5.2, 3.0 + Math.log2((node.historicalCount || 1) + 1) * 0.85);

                          return (
                            <g
                              key={node.id}
                              transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                              className="cursor-pointer"
                              opacity={inTimeline ? 1 : 0.18}
                              onMouseEnter={() => setHoveredId(node.id)}
                              onMouseLeave={() => setHoveredId(null)}
                              onClick={() => setSelectedId(node.id)}
                            >
                              <circle r={13} fill="transparent" />

                              {isLive && !reducedMotion && inTimeline && (
                                <circle
                                  r={radius + 5}
                                  fill="none"
                                  stroke="#5ce1d4"
                                  strokeOpacity={0.45}
                                  strokeWidth={0.9}
                                >
                                  <animate
                                    attributeName="r"
                                    from={String(radius + 1)}
                                    to={String(radius + 11)}
                                    dur="2.4s"
                                    repeatCount="indefinite"
                                  />
                                  <animate
                                    attributeName="stroke-opacity"
                                    from="0.65"
                                    to="0"
                                    dur="2.4s"
                                    repeatCount="indefinite"
                                  />
                                </circle>
                              )}

                              {isSelected && (
                                <g stroke="#f8fafc" strokeWidth={0.9} strokeOpacity={0.9} fill="none">
                                  <circle r={radius + 5.5} strokeDasharray="3 2" />
                                  <line x1={-(radius + 9)} y1={0} x2={-(radius + 4)} y2={0} />
                                  <line x1={radius + 4} y1={0} x2={radius + 9} y2={0} />
                                  <line x1={0} y1={-(radius + 9)} x2={0} y2={-(radius + 4)} />
                                  <line x1={0} y1={radius + 4} x2={0} y2={radius + 9} />
                                </g>
                              )}

                              {isSelf && (
                                <circle
                                  r={radius + 3.2}
                                  fill="none"
                                  stroke="#eab867"
                                  strokeWidth={1.1}
                                  strokeDasharray="2 1.5"
                                />
                              )}

                              {isLive ? (
                                <circle
                                  r={radius}
                                  fill="#5ce1d4"
                                  stroke="#041215"
                                  strokeWidth={1.2}
                                />
                              ) : isRecent24h ? (
                                <polygon
                                  points={`0,${-radius} ${radius},0 0,${radius} ${-radius},0`}
                                  fill="#eab867"
                                  fillOpacity={0.92}
                                  stroke="#090704"
                                  strokeWidth={1}
                                />
                              ) : (
                                <circle
                                  r={radius}
                                  fill="#273b52"
                                  stroke="#9ab8d8"
                                  strokeWidth={1.45}
                                />
                              )}
                            </g>
                          );
                        })}
                      </g>
                    </svg>
                  )}

                  {!inspectedEntry && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 text-center">
                      <div className="max-w-sm border border-[#233245] bg-[#070b11]/94 px-4 py-3 font-mono text-xs text-[#9aa7b8]">
                        {loading
                          ? 'Scanning global 86.6 FM carrier archive...'
                          : error
                          ? error
                          : archiveFailed && filterMode !== 'live'
                          ? 'Historical archive unavailable right now. Retry above or check Live Now.'
                          : searchQuery.trim()
                          ? `No relay hubs match "${searchQuery.trim()}".`
                          : filterMode === 'live'
                          ? 'No live operators broadcasting in the last 90s. Switch to All History or 24h.'
                          : filterMode === '24h'
                          ? 'No signals logged in the last 24h. Switch to All History for archived regions.'
                          : filterMode === '7d'
                          ? 'No signals logged in the last 7 days. Switch to All History for older regions.'
                          : filterMode === '30d'
                          ? 'No signals logged in the last 30 days. Switch to All History for older regions.'
                          : 'No relay beacons recorded yet.'}
                      </div>
                    </div>
                  )}
                </div>

                {/* Historical Timeline Playback Strip (only when real multi-period history exists) */}
                {timelineSeries.length > 1 && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-[#17212e] bg-[#080d14] px-3 py-2 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        if (!timelineActive) {
                          setTimelineActive(true);
                          setTimelineIndex(0);
                          setTimelinePlaying(true);
                        } else {
                          setTimelinePlaying((p) => !p);
                        }
                      }}
                      className="inline-flex min-h-[30px] items-center gap-1 border border-[#2a394c] bg-[#0d1520] px-2.5 text-[#5ce1d4] hover:border-[#5ce1d4]"
                    >
                      {timelinePlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                      {timelinePlaying ? 'Pause' : 'Playback'}
                    </button>
                    {timelineActive && (
                      <button
                        type="button"
                        onClick={() => {
                          setTimelineActive(false);
                          setTimelinePlaying(false);
                        }}
                        className="border border-[#2a394c] px-2 py-1 text-[#9aa7b8] hover:text-[#f0f4f8]"
                      >
                        Reset
                      </button>
                    )}
                    <div className="flex border border-[#243142] bg-[#070b10]">
                      <button
                        type="button"
                        onClick={() => setTimelineGranularity('daily')}
                        className={`px-2 py-1 ${
                          timelineGranularity === 'daily' ? 'bg-[#1a150c] text-[#eab867]' : 'text-[#939fae]'
                        }`}
                      >
                        Daily
                      </button>
                      <button
                        type="button"
                        onClick={() => setTimelineGranularity('monthly')}
                        className={`border-l border-[#243142] px-2 py-1 ${
                          timelineGranularity === 'monthly' ? 'bg-[#1a150c] text-[#eab867]' : 'text-[#939fae]'
                        }`}
                      >
                        Monthly
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={Math.max(0, timelineSeries.length - 1)}
                      value={timelineIndex}
                      aria-label="Historical signal timeline playback"
                      onChange={(e) => {
                        setTimelineActive(true);
                        setTimelinePlaying(false);
                        setTimelineIndex(Number(e.target.value));
                      }}
                      className="min-w-[100px] flex-1 accent-[#5ce1d4]"
                    />
                    <span className="shrink-0 tabular-nums text-[#cbd5e1]">
                      {activeTimelinePoint
                        ? `${activeTimelinePoint.label} · ${activeTimelinePoint.activeHubs} hubs · ${activeTimelinePoint.cumulativeCount} beacons`
                        : `${timelineSeries.length} ${timelineGranularity === 'daily' ? 'days' : 'months'} indexed`}
                    </span>
                  </div>
                )}

                {/* Selected Relay History Detail Card */}
                {inspectedEntry && (
                  <div className="grid gap-1.5 border-t border-[#17212e] bg-[#070b11] px-3 py-2.5 font-mono text-[11px] sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-semibold text-[#f3f6fa]">
                          {formatNodeRegionLine(inspectedEntry.node)}
                        </span>
                        <span className="text-[10px] text-[#8f9cab]">
                          Approximate city-level hub ({inspectedEntry.node.lat.toFixed(1)}°, {inspectedEntry.node.lng.toFixed(1)}°)
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] tabular-nums text-[#9aa7b8]">
                        <span>First recorded: <strong className="text-[#dce3ec]">{formatShortDate(inspectedEntry.node.firstSeenAt || inspectedEntry.node.lastSeenAt)}</strong></span>
                        <span>Last seen: <strong className="text-[#dce3ec]">{formatRelativeAge(inspectedEntry.node.lastSeenAt)}</strong></span>
                        <span>Top chapter: <strong className="text-[#eab867]">{getEpisodeTitle(inspectedEntry.node.topEpisode)}</strong></span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[10px] tabular-nums sm:justify-end">
                      <span className="border border-[#5ce1d4]/40 bg-[#0b1f22] px-2 py-0.5 text-[#5ce1d4]">
                        {inspectedEntry.node.liveCount} live
                      </span>
                      <span className="border border-[#eab867]/40 bg-[#181308] px-2 py-0.5 text-[#eab867]">
                        {inspectedEntry.node.recentCount} in 24h
                      </span>
                      <span className="border border-[#7f9fc2]/45 bg-[#121d2a] px-2 py-0.5 text-[#a9c5e3]">
                        {inspectedEntry.node.historicalCount} archived
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Legend Footer */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#17212e] bg-[#090e15] px-3 py-2 font-mono text-[10px] text-[#9aa7b8]">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex items-center gap-1.5 text-[#5ce1d4]">
                    <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#5ce1d4]" aria-hidden="true" />
                    Live Now
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#eab867]">
                    <span className="inline-block h-2 w-2 rotate-45 bg-[#eab867]" aria-hidden="true" />
                    Recent 24h
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-[#a9c5e3]">
                    <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#9ab8d8] bg-[#273b52]" aria-hidden="true" />
                    Archived Signal
                  </span>
                  {clientGeo && (
                    <span className="inline-flex items-center gap-1.5 text-[#cbd5e1]">
                      <Compass className="h-3 w-3 text-[#eab867]" />
                      Your Region ({clientGeo.city})
                    </span>
                  )}
                </div>
                <span
                  className={
                    statusBadge.tone === 'error'
                      ? 'text-red-300'
                      : statusBadge.tone === 'warn'
                      ? 'text-[#eab867]'
                      : statusBadge.tone === 'ok'
                      ? 'text-[#70c7c4]'
                      : 'text-[#8f9cab]'
                  }
                >
                  {statusBadge.label}
                  {data?.truncated ? ` · ${data.displayedBuckets}/${data.totalBuckets} hubs` : ''}
                </span>
              </div>
            </div>

            {/* Right Column: Searchable Regional Relay Directory */}
            <aside className="flex min-h-[220px] min-w-0 max-h-[380px] flex-col overflow-hidden border border-[#1f2b3a] bg-[#0a0f16] lg:h-[clamp(380px,62dvh,600px)] lg:max-h-none">
              <div className="shrink-0 space-y-2 border-b border-[#182230] px-3.5 py-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#eab867]">
                    <Radio className="h-3.5 w-3.5" />
                    <span>REGIONAL HUBS ({visibleNodes.length})</span>
                  </div>
                  <span className="font-mono text-[10px] text-[#8f9cab]">
                    {data?.totalFetchedBeacons ? `${data.totalFetchedBeacons} beacons` : 'TAP TO INSPECT'}
                  </span>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#8f9cab]" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search country, region, or city..."
                    aria-label="Search relay locations"
                    className="min-h-[42px] w-full border border-[#223041] bg-[#070b11] py-1 pr-2.5 pl-8 font-mono text-base text-[#f0f4f8] placeholder:text-[#7c8a9b] focus:border-[#5ce1d4] focus:outline-none sm:min-h-[36px] sm:text-xs"
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 divide-y divide-[#151e2a] overflow-y-auto cockpit-scroll">
                {visibleNodes.length === 0 ? (
                  <div className="p-4 font-mono text-xs text-[#8f9cab]">
                    {loading
                      ? 'Loading relay hubs...'
                      : archiveFailed && filterMode !== 'live'
                      ? 'Historical archive unavailable.'
                      : 'No relay hubs match this filter.'}
                  </div>
                ) : (
                  visibleNodes.map((node) => {
                    const selected = inspectedEntry?.node.id === node.id;
                    const isSelf =
                      clientGeo &&
                      clientGeo.countryCode === node.countryCode &&
                      clientGeo.city.toLowerCase() === node.city.toLowerCase();
                    const hasRegionSub =
                      node.region && node.region.toLowerCase() !== node.city.toLowerCase();

                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedId(node.id)}
                        className={`flex min-h-[54px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors touch-manipulation ${
                          selected ? 'bg-[#121c29]' : 'hover:bg-[#0e1520]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`font-mono text-[10px] ${
                                node.liveCount > 0
                                  ? 'text-[#5ce1d4]'
                                  : node.recentCount > 0
                                  ? 'text-[#eab867]'
                                  : 'text-[#9ab8d8]'
                              }`}
                              aria-hidden="true"
                            >
                              {node.liveCount > 0 ? '●' : node.recentCount > 0 ? '◆' : '◎'}
                            </span>
                            <strong className="truncate text-xs font-medium text-[#f0f4f8]">
                              {node.city}
                              {hasRegionSub ? `, ${node.region}` : ''}
                            </strong>
                            <span className="shrink-0 font-mono text-[10px] text-[#8f9cab]">
                              {node.countryCode}
                            </span>
                            {isSelf && (
                              <span className="shrink-0 font-mono text-[10px] text-[#eab867]">
                                · YOU
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-2 truncate font-mono text-[10px] text-[#939fae]">
                            <span className="truncate">{getEpisodeTitle(node.topEpisode)}</span>
                            <span aria-hidden="true">·</span>
                            <span className="shrink-0">{formatRelativeAge(node.lastSeenAt)}</span>
                          </div>
                        </div>

                        <div className="shrink-0 text-right font-mono tabular-nums">
                          {node.liveCount > 0 ? (
                            <span className="block text-xs font-semibold text-[#5ce1d4]">
                              {node.liveCount} live
                            </span>
                          ) : node.recentCount > 0 ? (
                            <span className="block text-xs font-semibold text-[#eab867]">
                              {node.recentCount}
                            </span>
                          ) : (
                            <span className="block text-xs font-semibold text-[#a9c5e3]">
                              {node.historicalCount}
                            </span>
                          )}
                          <span className="block text-[10px] text-[#8f9cab]">
                            {node.liveCount > 0
                              ? `${node.historicalCount} total`
                              : node.recentCount > 0
                              ? node.historicalCount > node.recentCount
                                ? `24h · ${node.historicalCount} total`
                                : '24h beacons'
                              : 'archived'}
                          </span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </aside>
          </div>
        </div>
      </section>

      {shareCardOpen && (
        <ShareRegionalCardModal
          isOpen={shareCardOpen}
          onClose={() => setShareCardOpen(false)}
          source={relayCardSource}
          defaultValueMode="percent"
        />
      )}
    </div>
  );
}
