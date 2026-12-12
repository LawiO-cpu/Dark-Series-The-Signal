import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { geoGraticule10, geoNaturalEarth1, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import countriesAtlas from 'world-atlas/countries-110m.json';
import { EPISODES } from '../../data/episodes';
import {
  fetchGlobalRelayMap,
  getResolvedClientGeo,
  type GlobalRelayMapData,
  type GlobalRelayNode,
} from '../../telemetry/telemetryClient';
import {
  Compass,
  Eye,
  EyeOff,
  Globe2,
  Radio,
  RefreshCw,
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
  return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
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
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [filterMode, setFilterMode] = useState<'archive' | '24h' | 'live'>('archive');
  const [regionPreset, setRegionPreset] = useState<MapRegionPreset>('global');
  const [zoomScale, setZoomScale] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const refreshTimerRef = useRef<number | null>(null);

  const loadMap = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchGlobalRelayMap({ range: 'all', docLimit: 1200 });
      setData(res);
      setSelectedId((prev) => {
        if (prev && res.nodes.some((n) => n.id === prev)) return prev;
        return res.nodes[0]?.id ?? null;
      });
    } catch {
      setError('Unable to reach the global relay feed right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMap();
    refreshTimerRef.current = window.setInterval(() => {
      void loadMap();
    }, 30_000);
    return () => {
      if (refreshTimerRef.current !== null) window.clearInterval(refreshTimerRef.current);
    };
  }, [loadMap]);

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
    if (filterMode === 'live') {
      return nodes.filter((n) => n.liveCount > 0);
    }
    if (filterMode === '24h') {
      return nodes.filter((n) => n.liveCount > 0 || n.recentCount > 0);
    }
    return nodes;
  }, [data, filterMode]);

  const visibleCountriesCount = useMemo(
    () => new Set(visibleNodes.map((n) => n.countryCode)).size,
    [visibleNodes],
  );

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

  // Subtle relay arcs between the top live nodes (if >= 2 nodes exist)
  const relayArcs = useMemo(() => {
    if (projectedNodes.length < 2) return [];
    const anchor = projectedNodes[0];
    return projectedNodes.slice(1, 9).map((target) => {
      const mx = (anchor.x + target.x) / 2;
      const my = (anchor.y + target.y) / 2 - Math.min(48, Math.hypot(target.x - anchor.x, target.y - anchor.y) * 0.18);
      return {
        id: `${anchor.node.id}_${target.node.id}`,
        d: `M ${anchor.x.toFixed(1)} ${anchor.y.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${target.x.toFixed(1)} ${target.y.toFixed(1)}`,
        live: anchor.node.liveCount > 0 && target.node.liveCount > 0,
      };
    });
  }, [projectedNodes]);

  // Compute active viewBox from region preset + zoom multiplier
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
      <section className="my-auto flex max-h-[calc(100dvh-1rem)] w-full max-w-[1320px] flex-col overflow-hidden border border-[#2a384b] bg-[#080c12] shadow-2xl sm:max-h-[92dvh]">
        {/* Sticky Top Header */}
        <header className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1d2735] bg-[#090e15] px-3.5 py-2.5 sm:px-6 sm:py-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#5ce1d4] sm:text-[11px]">
              <Globe2 className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">86.6 FM · GLOBAL INTERCEPT NETWORK</span>
            </div>
            <h2
              id="globalRelayMapTitle"
              className="mt-0.5 truncate font-display text-lg font-semibold text-[#f3f6fa] sm:text-2xl"
            >
              Active Signal Relays Worldwide
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => void loadMap()}
              disabled={loading}
              aria-label="Refresh global relay map"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 border border-[#283548] bg-[#0d141e] px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] transition-colors touch-manipulation hover:border-[#5ce1d4] hover:text-[#f0f4f8] disabled:opacity-50 sm:min-h-[36px] sm:min-w-0 sm:px-3"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-[#5ce1d4]' : 'text-[#5ce1d4]'}`} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close global relay map"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#283548] bg-[#0d141e] p-1.5 text-[#9aa7b8] transition-colors touch-manipulation hover:border-[#d99b43] hover:text-[#f0f4f8] sm:min-h-[36px] sm:min-w-[36px]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll p-3 sm:p-5 space-y-3 sm:space-y-4">
          {/* Compact KPI & Privacy Ribbon */}
          <div className="grid min-w-0 gap-2.5 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
            <div className="grid min-w-0 grid-cols-3 gap-px border border-[#1f2937] bg-[#1f2937] font-mono tabular-nums">
              <div className="min-w-0 bg-[#0b1017] px-2.5 py-2 sm:px-4">
                <span className="block truncate text-[9px] tracking-wider text-[#939fae] sm:text-[10px]">LIVE NOW</span>
                <strong className="mt-0.5 block text-lg font-semibold text-[#5ce1d4] sm:text-xl">
                  {data ? data.liveCount : '—'}
                </strong>
              </div>
              <div className="min-w-0 bg-[#0b1017] px-2.5 py-2 sm:px-4">
                <span className="block truncate text-[9px] tracking-wider text-[#939fae] sm:text-[10px]">
                  {filterMode === 'archive' ? 'ALL SIGNALS' : 'SIGNALS (24H)'}
                </span>
                <strong className="mt-0.5 block text-lg font-semibold text-[#eab867] sm:text-xl">
                  {data ? (filterMode === 'archive' ? data.historicalCount : data.recentCount) : '—'}
                </strong>
              </div>
              <div className="min-w-0 bg-[#0b1017] px-2.5 py-2 sm:px-4">
                <span className="block truncate text-[9px] tracking-wider text-[#939fae] sm:text-[10px]">COUNTRIES</span>
                <strong className="mt-0.5 block text-lg font-semibold text-[#f0f4f8] sm:text-xl">
                  {data ? visibleCountriesCount : '—'}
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
                    City-level hub only · No IP or GPS stored
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleBroadcast}
                aria-pressed={broadcastLocation}
                className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 border px-3 py-1.5 font-mono text-[10px] transition-colors whitespace-nowrap touch-manipulation sm:min-h-[34px] sm:px-2.5 ${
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
              <div className="flex min-w-0 flex-col gap-2 border-b border-[#17212e] bg-[#0a1018] px-2.5 py-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:px-3">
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
                        className={`inline-flex min-h-[38px] items-center whitespace-nowrap px-2.5 font-mono text-[10px] transition-colors touch-manipulation sm:min-h-[30px] ${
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
                      DRAG GLOBE TO ORBIT · CLICK BEACON
                    </span>
                  )}
                </div>

                <div className="flex min-w-0 w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end sm:gap-1.5">
                  <div className="flex min-w-0 border border-[#243142] bg-[#070b10]">
                    <button
                      type="button"
                      onClick={() => setViewMode('2d')}
                      aria-pressed={viewMode === '2d'}
                      className={`inline-flex min-h-[38px] items-center px-2.5 font-mono text-[10px] whitespace-nowrap touch-manipulation sm:min-h-[30px] ${
                        viewMode === '2d' ? 'bg-[#0b2124] text-[#5ce1d4]' : 'text-[#939fae] hover:text-[#f0f4f8]'
                      }`}
                    >
                      2D Radar
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('3d')}
                      aria-pressed={viewMode === '3d'}
                      className={`inline-flex min-h-[38px] items-center border-l border-[#243142] px-2.5 font-mono text-[10px] whitespace-nowrap touch-manipulation sm:min-h-[30px] ${
                        viewMode === '3d' ? 'bg-[#1a150c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
                      }`}
                    >
                      3D Globe
                    </button>
                  </div>

                  <div className="flex min-w-0 border border-[#243142] bg-[#070b10]">
                    <button
                      type="button"
                      onClick={() => setFilterMode('archive')}
                      className={`inline-flex min-h-[38px] items-center px-2.5 font-mono text-[10px] whitespace-nowrap touch-manipulation sm:min-h-[30px] ${
                        filterMode === 'archive' ? 'bg-[#1a150c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
                      }`}
                    >
                      All History
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterMode('24h')}
                      className={`inline-flex min-h-[38px] items-center border-l border-[#243142] px-2.5 font-mono text-[10px] whitespace-nowrap touch-manipulation sm:min-h-[30px] ${
                        filterMode === '24h' ? 'bg-[#141a24] text-[#cbd5e1]' : 'text-[#939fae] hover:text-[#f0f4f8]'
                      }`}
                    >
                      24h
                    </button>
                    <button
                      type="button"
                      onClick={() => setFilterMode('live')}
                      className={`inline-flex min-h-[38px] items-center border-l border-[#243142] px-2.5 font-mono text-[10px] whitespace-nowrap touch-manipulation sm:min-h-[30px] ${
                        filterMode === 'live' ? 'bg-[#0b2124] text-[#5ce1d4]' : 'text-[#939fae] hover:text-[#f0f4f8]'
                      }`}
                    >
                      Live
                    </button>
                  </div>

                  {viewMode === '2d' && (
                    <div className="flex shrink-0 border border-[#243142] bg-[#070b10]">
                      <button
                        type="button"
                        aria-label="Zoom out"
                        onClick={() => setZoomScale((z) => Math.max(1, Number((z - 0.35).toFixed(2))))}
                        disabled={zoomScale <= 1}
                        className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center text-[#cbd5e1] touch-manipulation hover:text-[#5ce1d4] disabled:opacity-35 sm:min-h-[30px] sm:min-w-[30px]"
                      >
                        <ZoomOut className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label="Zoom in"
                        onClick={() => setZoomScale((z) => Math.min(2.2, Number((z + 0.35).toFixed(2))))}
                        disabled={zoomScale >= 2.2}
                        className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center border-l border-[#243142] text-[#cbd5e1] touch-manipulation hover:text-[#5ce1d4] disabled:opacity-35 sm:min-h-[30px] sm:min-w-[30px]"
                      >
                        <ZoomIn className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Map / 3D Globe Projection Viewport (HUD sits below on <sm so pins are never obscured) */}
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
                      onSelectNode={(id) => setSelectedId(id)}
                    />
                  </Suspense>
                ) : (
                <svg
                  viewBox={viewBoxStr}
                  className="h-full w-full select-none"
                  role="img"
                  aria-label="World map showing anonymized live and recent Signal 1986 player locations"
                >
                  <defs>
                    <radialGradient id="s86RadarBg" cx="50%" cy="48%" r="60%">
                      <stop offset="0%" stopColor="#0d1824" stopOpacity="0.85" />
                      <stop offset="100%" stopColor="#05080d" stopOpacity="1" />
                    </radialGradient>
                  </defs>

                  <rect x={0} y={0} width={MAP_WIDTH} height={MAP_HEIGHT} fill="url(#s86RadarBg)" />

                  {/* Latitude / Longitude Graticule */}
                  <path
                    d={graticulePath}
                    fill="none"
                    stroke="#14202e"
                    strokeWidth={0.55}
                    strokeDasharray="2 3"
                  />

                  {/* Natural Earth Country Polygons */}
                  <g>
                    {countryPaths.map((c) => (
                      <path
                        key={c.id}
                        d={c.d}
                        fill="#0f1824"
                        stroke="#23344a"
                        strokeWidth={0.55}
                      />
                    ))}
                  </g>

                  {/* Signal Relay Arcs */}
                  <g className="pointer-events-none">
                    {relayArcs.map((arc) => (
                      <path
                        key={arc.id}
                        d={arc.d}
                        fill="none"
                        stroke={arc.live ? '#5ce1d4' : '#d99b43'}
                        strokeOpacity={arc.live ? 0.35 : 0.16}
                        strokeWidth={arc.live ? 1 : 0.75}
                        strokeDasharray={arc.live ? undefined : '3 3'}
                      />
                    ))}
                  </g>

                  {/* Active & Recent Geo Nodes */}
                  <g>
                    {projectedNodes.map(({ node, x, y }) => {
                      const isLive = node.liveCount > 0;
                      const isRecent24h = !isLive && node.recentCount > 0;
                      const isSelected = inspectedEntry?.node.id === node.id;
                      const isSelf =
                        clientGeo &&
                        clientGeo.countryCode === node.countryCode &&
                        clientGeo.city.toLowerCase() === node.city.toLowerCase();
                      const radius = isLive
                        ? Math.min(7.5, 4 + Math.log2(node.liveCount + 1) * 1.4)
                        : isRecent24h
                        ? Math.min(5.5, 3.2 + Math.log2(node.recentCount + 1))
                        : Math.min(5, 2.8 + Math.log2((node.historicalCount || 1) + 1) * 0.85);

                      return (
                        <g
                          key={node.id}
                          transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredId(node.id)}
                          onMouseLeave={() => setHoveredId(null)}
                          onClick={() => setSelectedId(node.id)}
                        >
                          {/* Larger transparent touch target */}
                          <circle r={13} fill="transparent" />

                          {isLive && !reducedMotion && (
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
                            <g stroke="#f8fafc" strokeWidth={0.9} strokeOpacity={0.85} fill="none">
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
                              strokeWidth={1}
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
                              fillOpacity={0.88}
                              stroke="#090704"
                              strokeWidth={1}
                            />
                          ) : (
                            <circle
                              r={radius}
                              fill="#1e2c3d"
                              stroke="#8fa8c2"
                              strokeWidth={1.3}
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
                    <div className="border border-[#233245] bg-[#070b11]/92 px-4 py-3 font-mono text-xs text-[#9aa7b8]">
                      {loading
                        ? 'Scanning global 86.6 FM carrier frequencies...'
                        : error
                        ? error
                        : filterMode === 'live'
                        ? 'No live operators broadcasting in the last 90s. Switch to All History or 24h.'
                        : filterMode === '24h'
                        ? 'No signals logged in the last 24h. Switch to All History for previous regions.'
                        : 'No relay beacons recorded yet.'}
                    </div>
                  </div>
                )}
                </div>

                {/* Inspected Node Readout (stacks cleanly below map on mobile, overlays as HUD on sm+; zero backdrop-blur over 3D canvas) */}
                {inspectedEntry && (
                  <div
                    className={`flex flex-wrap items-center justify-between gap-2 border-t border-[#17212e] bg-[#070b11]/95 px-3 py-2 font-mono text-[11px] sm:pointer-events-none sm:absolute sm:inset-x-2.5 sm:bottom-2.5 sm:border sm:border-[#233245] sm:py-1.5 ${
                      viewMode === '3d' ? 'sm:bg-[#070b11]/95' : 'sm:bg-[#070b11]/92 sm:backdrop-blur-xs'
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[#f3f6fa]">
                        {formatNodeRegionLine(inspectedEntry.node)}
                      </span>
                      <span className="ml-2 text-[10px] text-[#939fae]">
                        {inspectedEntry.node.lat.toFixed(1)}°, {inspectedEntry.node.lng.toFixed(1)}°
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] tabular-nums">
                      <span
                        className={
                          inspectedEntry.node.liveCount > 0
                            ? 'text-[#5ce1d4]'
                            : inspectedEntry.node.recentCount > 0
                            ? 'text-[#eab867]'
                            : 'text-[#9ab0c7]'
                        }
                      >
                        {inspectedEntry.node.liveCount > 0
                          ? `● ${inspectedEntry.node.liveCount} LIVE`
                          : inspectedEntry.node.recentCount > 0
                          ? `◆ ${inspectedEntry.node.recentCount} IN 24H`
                          : `◎ ${inspectedEntry.node.historicalCount} LOGGED`}
                      </span>
                      <span className="text-[#cbd5e1]">{getEpisodeTitle(inspectedEntry.node.topEpisode)}</span>
                      <span className="text-[#8f9cab]">{formatRelativeAge(inspectedEntry.node.lastSeenAt)}</span>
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
                  <span className="inline-flex items-center gap-1.5 text-[#9ab0c7]">
                    <span className="inline-block h-2.5 w-2.5 rounded-full border border-[#8fa8c2] bg-[#1e2c3d]" aria-hidden="true" />
                    Previous Signal
                  </span>
                  {clientGeo && (
                    <span className="inline-flex items-center gap-1.5 text-[#cbd5e1]">
                      <Compass className="h-3 w-3 text-[#eab867]" />
                      Your Region ({clientGeo.city})
                    </span>
                  )}
                </div>
                <span className="text-[#7d8b9c]">
                  {data ? `Source: ${data.source.toUpperCase()}` : 'Syncing...'}
                </span>
              </div>
            </div>

            {/* Right Column: Regional Relay Directory */}
            <aside className="flex min-h-[200px] min-w-0 max-h-[340px] flex-col overflow-hidden border border-[#1f2b3a] bg-[#0a0f16] lg:h-[clamp(340px,56dvh,540px)] lg:max-h-none">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#182230] px-3.5 py-2.5">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#eab867]">
                  <Radio className="h-3.5 w-3.5" />
                  <span>REGIONAL RELAYS ({visibleNodes.length})</span>
                </div>
                <span className="font-mono text-[10px] text-[#8f9cab]">TAP TO INSPECT</span>
              </div>

              <div className="min-h-0 flex-1 divide-y divide-[#151e2a] overflow-y-auto cockpit-scroll">
                {visibleNodes.length === 0 ? (
                  <div className="p-4 font-mono text-xs text-[#8f9cab]">
                    {loading ? 'Loading active relay nodes...' : 'No nodes match the current filter.'}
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
                                  : 'text-[#8fa8c2]'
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
                            <span className="block text-xs font-semibold text-[#9ab0c7]">
                              {node.historicalCount}
                            </span>
                          )}
                          <span className="block text-[10px] text-[#8f9cab]">
                            {node.liveCount > 0
                              ? `${node.historicalCount} total`
                              : node.recentCount > 0
                              ? node.historicalCount > node.recentCount
                                ? `24h · ${node.historicalCount} total`
                                : '24h total'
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
    </div>
  );
}
