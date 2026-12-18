import { useEffect, useId, useMemo, useState } from 'react';
import { MAP_YEARS, MAP_ANOMALY_SCANS, getMapAnomalyKey } from '../../data/guidanceSystems';
import {
  ATLAS_SCHEMATIC_NOTICE,
  DEFAULT_ATLAS_LAYERS,
  computeAtlasOverview,
  type AtlasLayerFlags,
} from '../../logic/atlasEngine';
import type { GameState, YearKey } from '../../types/game';
import { EPISODES } from '../../data/episodes';
import { soundEngine } from '../../audio/soundEngine';
import { OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import { BlackwoodAtlas3DViewport } from './BlackwoodAtlas3DViewport';
import {
  ArrowUpRight,
  Box,
  Camera,
  Check,
  Compass,
  Eye,
  FileSearch,
  Layers,
  Map as MapIcon,
  Radar,
  Radio,
  Terminal,
  Users,
} from 'lucide-react';

export interface MapFocusTarget {
  locationId: string;
  year: YearKey;
  seq: number;
}

interface MapPanelProps {
  state: GameState;
  focusTarget?: MapFocusTarget | null;
  onScanAnomaly?: (locationId: string, year: YearKey) => void;
  onOpenRadio?: () => void;
  onOpenTerminal?: () => void;
  onJumpEpisode: (episodeIndex: number) => void;
  onReturnStory: () => void;
}

export function MapPanel({
  state,
  focusTarget,
  onScanAnomaly,
  onOpenRadio,
  onOpenTerminal,
  onJumpEpisode,
  onReturnStory,
}: MapPanelProps) {
  const mapGlowId = `mapGlow_${useId().replace(/:/g, '')}`;
  const currentEpisode = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const [activeYear, setActiveYear] = useState<YearKey>(focusTarget?.year ?? currentEpisode.year);
  const [selectedLocId, setSelectedLocId] = useState<string>(
    focusTarget?.locationId ?? currentEpisode.locationId
  );
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [layers, setLayers] = useState<AtlasLayerFlags>(DEFAULT_ATLAS_LAYERS);

  useEffect(() => {
    if (!focusTarget) return;
    setActiveYear(focusTarget.year);
    setSelectedLocId(focusTarget.locationId);
  }, [focusTarget]);

  const overview = useMemo(
    () => computeAtlasOverview(state, activeYear),
    [state, activeYear]
  );

  const scannedSet = useMemo(
    () => new Set(state.scannedMapAnomalies ?? []),
    [state.scannedMapAnomalies]
  );

  const unscannedByYear = useMemo(() => {
    const counts: Record<YearKey, number> = { 1920: 0, 1953: 0, 1986: 0, 2019: 0 };
    for (const yr of MAP_YEARS) {
      const ov = computeAtlasOverview(state, yr);
      for (const n of ov.nodes) {
        if (n.unlocked && n.hasAnomalyInEra && !n.isEraAnomalyScanned) {
          counts[yr] += 1;
        }
      }
    }
    return counts;
  }, [state]);

  const selectedNode =
    overview.byId[selectedLocId] ?? overview.nodes[0];
  const selectedAnomKey = getMapAnomalyKey(selectedNode.locationId, activeYear);
  const selectedAnomScan =
    selectedNode.unlocked && selectedNode.hasAnomalyInEra
      ? MAP_ANOMALY_SCANS[selectedAnomKey]
      : undefined;

  const eraColor =
    activeYear === 1920
      ? '#d2a15f'
      : activeYear === 1953
      ? '#5ba4a4'
      : activeYear === 1986
      ? '#d99b43'
      : '#7ea2c9';

  const toggleLayer = (key: keyof AtlasLayerFlags) => {
    soundEngine.playClick();
    setLayers((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const render2DSchematic = () => (
    <div className="relative h-[min(460px,calc(100dvh-250px))] min-h-[300px] w-full overflow-hidden border border-[#232d3b] bg-[#080c12]">
      <svg viewBox="0 0 1000 500" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id={mapGlowId} cx="55%" cy="45%" r="55%">
            <stop offset="0%" stopColor={eraColor} stopOpacity="0.16" />
            <stop offset="100%" stopColor="#07090d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="1000" height="500" fill={`url(#${mapGlowId})`} />
        <path d="M0 360 Q220 290 420 345 T1000 280" fill="none" stroke="#223244" strokeWidth="18" strokeOpacity="0.55" />
        <path d="M0 360 Q220 290 420 345 T1000 280" fill="none" stroke="#3c5673" strokeWidth="1.5" strokeOpacity="0.45" />
        <path d="M100 120 Q460 40 900 140" fill="none" stroke={eraColor} strokeOpacity="0.1" strokeDasharray="6 8" />
        <path d="M80 210 Q480 120 930 220" fill="none" stroke={eraColor} strokeOpacity="0.08" />

        {layers.routes &&
          overview.edges.map((edge) => (
            <line
              key={edge.key}
              x1={edge.fromX * 10}
              y1={edge.fromY * 5}
              x2={edge.toX * 10}
              y2={edge.toY * 5}
              stroke={edge.bothUnlocked ? eraColor : '#242f3e'}
              strokeOpacity={edge.bothUnlocked ? 0.36 : 0.45}
              strokeWidth={edge.bothUnlocked ? 1.8 : 1}
              strokeDasharray={edge.bothUnlocked ? undefined : '4 6'}
            />
          ))}

        {layers.disturbances &&
          overview.nodes.map((node) => {
            if (!node.unlocked || (!node.isCurrent && !node.hasAnomalyInEra)) return null;
            const ringCol = node.isCurrent
              ? '#eab867'
              : node.isEraAnomalyScanned
              ? '#4d8768'
              : '#5ba4a4';
            return (
              <g key={`ring_${node.locationId}`}>
                <circle
                  cx={node.x * 10}
                  cy={node.y * 5}
                  r={node.isCurrent ? 30 : 24}
                  fill="none"
                  stroke={ringCol}
                  strokeOpacity={node.isEraAnomalyScanned && !node.isCurrent ? 0.18 : 0.34}
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
                <circle
                  cx={node.x * 10}
                  cy={node.y * 5}
                  r={node.isCurrent ? 48 : 38}
                  fill="none"
                  stroke={ringCol}
                  strokeOpacity={node.isEraAnomalyScanned && !node.isCurrent ? 0.08 : 0.15}
                  strokeWidth="1"
                />
              </g>
            );
          })}
      </svg>

      {overview.nodes.map((node) => {
        const selected = node.locationId === selectedNode.locationId;
        const ringClass =
          node.status === 'current'
            ? 'border-[#f7dfad] bg-[#d99b43] text-[#07090d]'
            : node.status === 'unresolved'
            ? 'border-[#d99b43] bg-[#211a0f] text-[#eab867]'
            : node.status === 'anomaly'
            ? node.isEraAnomalyScanned
              ? 'border-[#3f6b53] bg-[#0d1913] text-[#83cba1]'
              : 'border-[#5ba4a4] bg-[#0e1f22] text-[#7cc2be]'
            : node.status === 'cleared'
            ? 'border-[#4b5c73] bg-[#131922] text-[#cbd5e1]'
            : 'border-[#253040] bg-[#0b0f16] text-[#4b5868]';

        return (
          <button
            key={node.locationId}
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSelectedLocId(node.locationId);
            }}
            style={{ left: `${node.x}%`, top: `${node.y}%` }}
            className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 focus-visible:z-30 ${
              selected ? 'z-20' : 'z-10'
            }`}
          >
            <span
              className={`relative flex h-7 w-7 items-center justify-center border font-mono text-[10px] font-semibold transition-transform ${ringClass} ${
                selected ? 'scale-125 ring-2 ring-[#eab867]/40' : 'group-hover:scale-110'
              }`}
            >
              {node.unlocked
                ? node.status === 'current'
                  ? '●'
                  : node.status === 'anomaly'
                  ? node.isEraAnomalyScanned
                    ? '✓'
                    : '∞'
                  : '◇'
                : '?'}
            </span>
            <span
              className={`px-1 py-0.5 font-mono text-[10px] tracking-wide bg-[#07090d]/92 border sm:px-1.5 sm:max-w-none sm:whitespace-nowrap ${
                selected
                  ? 'border-[#d99b43] text-[#f0f4f8] whitespace-nowrap'
                  : 'max-w-[82px] truncate border-transparent text-[#939fae]'
              }`}
            >
              {node.displayLabel}
              {node.unlocked && layers.evidence && node.unresolvedEvidenceCount > 0
                ? ` (${node.unresolvedEvidenceCount})`
                : ''}
            </span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1f2733] pb-3.5">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.18em] text-[#d99b43]">
            THE BLACKWOOD ATLAS · TEMPORAL CARTOGRAPHY
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
            The town changes when the year changes.
          </h2>
          <p className="mt-1 font-mono text-[10px] tracking-[0.12em] text-[#7a8a9c]">
            {ATLAS_SCHEMATIC_NOTICE}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 3D Diorama vs 2D Schematic Switcher */}
          <div
            className="flex border border-[#1f2733] bg-[#0c1118] p-1"
            role="group"
            aria-label="Atlas render mode"
          >
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setViewMode('3d');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[11px] ${
                viewMode === '3d'
                  ? 'border border-[#3a485d] bg-[#1c2432] text-[#f7dfad]'
                  : 'border border-transparent text-[#939fae] hover:text-[#e6eaef]'
              }`}
            >
              <Box className="h-3.5 w-3.5" />
              3D Atlas
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setViewMode('2d');
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 font-mono text-[11px] ${
                viewMode === '2d'
                  ? 'border border-[#3a485d] bg-[#1c2432] text-[#9ee0d8]'
                  : 'border border-transparent text-[#939fae] hover:text-[#e6eaef]'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              2D Schematic
            </button>
          </div>

          {/* 4-Era Timeline Morph Switcher */}
          <div
            className="grid grid-cols-4 gap-1 border border-[#1f2733] bg-[#0c1118] p-1"
            role="group"
            aria-label="Map year switcher"
          >
            {MAP_YEARS.map((yr) => {
              const pending = unscannedByYear[yr];
              return (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveYear(yr);
                  }}
                  title={pending > 0 ? `${yr}: ${pending} unscanned anomaly readings` : String(yr)}
                  className={`relative flex items-center justify-center gap-1.5 px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors sm:px-3 ${
                    activeYear === yr
                      ? 'border border-[#3a485d] bg-[#1c2432] text-[#f0f4f8]'
                      : 'border border-transparent text-[#939fae] hover:text-[#e6eaef]'
                  }`}
                >
                  <span>{yr}</span>
                  {pending > 0 && (
                    <span className="font-mono text-[9px] text-[#70d6d1]" aria-label={`${pending} unscanned`}>
                      ·{pending}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start">
        <section className="min-w-0 space-y-2.5">
          {/* Layer Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#939fae]">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1 text-[#7b8a9b]">
                <Layers className="h-3 w-3" />
                LAYERS:
              </span>
              {(
                [
                  { key: 'routes', label: 'Routes' },
                  { key: 'evidence', label: 'Evidence' },
                  { key: 'rooms', label: 'Rooms' },
                  { key: 'encounters', label: 'Contacts' },
                  { key: 'disturbances', label: 'Anomalies' },
                ] as const
              ).map(({ key, label }) => {
                const on = layers[key];
                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleLayer(key)}
                    className={`border px-2 py-0.5 transition-colors ${
                      on
                        ? 'border-[#3a4f52] bg-[#0b181d] text-[#9ee0d8]'
                        : 'border-[#1f2733] bg-[#090d13] text-[#647384]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <span className="font-mono tabular-nums" style={{ color: eraColor }}>
              ERA MORPH: {activeYear}
            </span>
          </div>

          {viewMode === '3d' ? (
            <BlackwoodAtlas3DViewport
              overview={overview}
              era={activeYear}
              selectedLocId={selectedNode.locationId}
              layers={layers}
              onSelectLocation={(locId) => {
                soundEngine.playClick();
                setSelectedLocId(locId);
              }}
              fallback={render2DSchematic()}
            />
          ) : (
            render2DSchematic()
          )}

          <p className="font-mono text-[11px] text-[#667282]">
            {overview.chartedCount} / {overview.totalSites} sites charted ·{' '}
            <span className={overview.totalScanned > 0 ? 'text-[#7cc2be]' : ''}>
              {overview.totalScanned} / {overview.totalAnomalies} anomalies logged
            </span>{' '}
            · Switch years above to inspect era construction and iron-vein shifts.
          </p>
        </section>

        {/* Caseboard Location File Detail */}
        <aside className="flex flex-col justify-between gap-4 border border-[#232d3b] bg-[#0c1118] p-4 lg:max-h-[calc(100dvh-215px)] lg:overflow-y-auto cockpit-scroll">
          <div className="space-y-4">
            <div className="border-b border-[#1f2733] pb-3">
              <p className="font-mono text-[11px] tracking-[0.16em]" style={{ color: eraColor }}>
                LOCATION DOSSIER · {activeYear}
              </p>
              <h3 className="mt-1 font-display text-2xl font-semibold text-[#f0f4f8]">
                {selectedNode.displayLabel}
              </h3>
              <p className="mt-0.5 text-xs text-[#939fae]">
                {selectedNode.unlocked
                  ? `1986 designation: ${selectedNode.designation1986}${
                      selectedNode.hasAnomalyInEra ? ' · Temporal activity detected' : ''
                    }`
                  : 'Sector shrouded — advance the case to chart coordinates and historical records.'}
              </p>
            </div>

            {selectedNode.unlocked ? (
              <>
                <div className="space-y-1 border border-[#1a222d] bg-[#06090e] px-3 py-2">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#7b8a9b]">LOCAL FIELD READING</span>
                    <span
                      style={{
                        color: selectedNode.hasAnomalyInEra
                          ? selectedNode.isEraAnomalyScanned
                            ? '#77c294'
                            : '#5ba4a4'
                          : '#939fae',
                      }}
                    >
                      {selectedNode.hasAnomalyInEra
                        ? selectedNode.isEraAnomalyScanned
                          ? 'SCAN LOGGED ✓'
                          : 'RESONANCE SPIKE'
                        : 'BASELINE'}
                    </span>
                  </div>
                  <OscilloscopeCanvas
                    heightClass="h-11"
                    grid={false}
                    color={selectedNode.hasAnomalyInEra ? '#5ba4a4' : eraColor}
                    secondaryColor={eraColor}
                    frequency={selectedNode.hasAnomalyInEra ? 4.2 : 1.6}
                    amplitude={selectedNode.hasAnomalyInEra ? 0.68 : 0.34}
                    noise={selectedNode.hasAnomalyInEra ? 0.24 : 0.06}
                    speed={selectedNode.hasAnomalyInEra ? 2.4 : 1.1}
                  />
                </div>

                <p className="reading-copy-sm text-[#cbd5e1]">{selectedNode.desc}</p>

                {/* Cross-Era Field Anomaly Scan Card */}
                {selectedNode.hasAnomalyInEra && selectedAnomScan && (
                  <div
                    className={`space-y-2 border p-3 ${
                      selectedNode.isEraAnomalyScanned
                        ? 'border-[#2f4b3c] bg-[#0a1410]'
                        : 'border-[#5ba4a4]/60 bg-[#08161a]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span
                        className={`inline-flex items-center gap-1.5 tracking-widest ${
                          selectedNode.isEraAnomalyScanned ? 'text-[#77c294]' : 'text-[#7cc2be]'
                        }`}
                      >
                        {selectedNode.isEraAnomalyScanned ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Radar className="h-3 w-3" />
                        )}
                        {selectedAnomScan.code}
                      </span>
                      <span className="text-[#939fae]">
                        {selectedNode.isEraAnomalyScanned ? 'LOGGED' : 'UNSCANNED'}
                      </span>
                    </div>

                    {selectedNode.isEraAnomalyScanned ? (
                      <>
                        <strong className="block text-xs font-semibold text-[#f0f4f8]">
                          {selectedAnomScan.heading}
                        </strong>
                        <p className="text-xs leading-relaxed text-[#c6d6d3]">
                          {selectedAnomScan.reading}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1f3329] pt-2">
                          <span className="font-mono text-[10px] text-[#7cc2be]">
                            {selectedAnomScan.stamp}
                          </span>
                          {selectedAnomScan.quickAction === 'radio' && onOpenRadio && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onOpenRadio();
                              }}
                              className="inline-flex items-center gap-1 border border-[#2c4a4c] px-2 py-0.5 font-mono text-[10px] text-[#9ee0d8] hover:border-[#5ba4a4]"
                            >
                              <Radio className="h-3 w-3" />
                              {selectedAnomScan.quickActionLabel ?? 'Pocket Radio'}
                            </button>
                          )}
                          {selectedAnomScan.quickAction === 'terminal' &&
                            state.terminalUnlocked &&
                            onOpenTerminal && (
                              <button
                                type="button"
                                onClick={() => {
                                  soundEngine.playClick();
                                  onOpenTerminal();
                                }}
                                className="inline-flex items-center gap-1 border border-[#2c4a4c] px-2 py-0.5 font-mono text-[10px] text-[#9ee0d8] hover:border-[#5ba4a4]"
                              >
                                <Terminal className="h-3 w-3" />
                                {selectedAnomScan.quickActionLabel ?? 'SignalOS'}
                              </button>
                            )}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-xs text-[#b7cccf]">
                          Cross-era interference spikes at this coordinate in {activeYear}. Record a field reading to log what shifted.
                        </p>
                        <button
                          type="button"
                          onClick={() => onScanAnomaly?.(selectedNode.locationId, activeYear)}
                          className="inline-flex w-full items-center justify-center gap-1.5 border border-[#5ba4a4] bg-[#5ba4a4]/15 px-3 py-2 font-mono text-[11px] font-semibold tracking-wider text-[#b7f0ea] transition-colors hover:bg-[#5ba4a4] hover:text-[#07090d]"
                        >
                          <Radar className="h-3.5 w-3.5" />
                          LOG FIELD SCAN (+2 EV)
                        </button>
                      </>
                    )}
                  </div>
                )}

                {/* Caseboard Integration: Rooms, Discovered Evidence, Contacts, Field Photos */}
                <div className="space-y-2 border-t border-[#1f2733] pt-3">
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-widest text-[#939fae]">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="h-3 w-3 text-[#8ad9a7]" />
                      ROOMS EXPLORED
                    </span>
                    <span>{selectedNode.visitedRooms.filter((r) => r.visited).length}/{selectedNode.visitedRooms.length}</span>
                  </div>
                  <div className="space-y-1">
                    {selectedNode.visitedRooms.map((rm) => (
                      <div
                        key={rm.id}
                        className="flex items-center justify-between gap-2 border border-[#1a222d] bg-[#070a0f] px-2.5 py-1.5 font-mono text-[10px]"
                      >
                        <span className={rm.visited ? 'text-[#e2e8f0]' : 'text-[#6c7b8c]'}>
                          {rm.episodeCode} · {rm.name}
                        </span>
                        <span className="text-[#8ad9a7]">
                          {rm.inspectedCount}/{rm.totalHotspots} clues
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#1f2733] pt-3">
                  <div className="flex items-center justify-between font-mono text-[10px] tracking-widest text-[#939fae]">
                    <span className="inline-flex items-center gap-1">
                      <FileSearch className="h-3 w-3 text-[#eab867]" />
                      CASE EVIDENCE &amp; PHOTOS
                    </span>
                    {selectedNode.unresolvedEvidenceCount > 0 && (
                      <span className="text-[#eab867]">
                        {selectedNode.unresolvedEvidenceCount} pending
                      </span>
                    )}
                  </div>
                  {selectedNode.discoveredEvidenceNodes.length > 0 ? (
                    <div className="space-y-1">
                      {selectedNode.discoveredEvidenceNodes.map((ev) => (
                        <div
                          key={ev.id}
                          className="border border-[#243040] bg-[#080d14] px-2.5 py-1.5 text-[11px]"
                        >
                          <strong className="block text-[#f3dfb7]">{ev.title}</strong>
                          <span className="text-[10px] text-[#9fb0c2]">{ev.summary}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="font-mono text-[10px] text-[#667282]">
                      No verified evidence nodes logged from this coordinate yet.
                    </p>
                  )}

                  {selectedNode.fieldPhotos.length > 0 && (
                    <div className="space-y-1 pt-1">
                      {selectedNode.fieldPhotos.slice(0, 3).map((ph) => (
                        <div
                          key={ph.id}
                          className="flex items-center justify-between gap-2 border border-[#223539] bg-[#071114] px-2.5 py-1 font-mono text-[10px] text-[#a5efe8]"
                        >
                          <span className="inline-flex items-center gap-1 truncate">
                            <Camera className="h-3 w-3 shrink-0" />
                            {ph.subjectTitle}
                          </span>
                          <span className="shrink-0 text-[#7a9aa0]">{ph.year}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {selectedNode.encounteredPeople.length > 0 && (
                  <div className="space-y-1.5 border-t border-[#1f2733] pt-3">
                    <p className="inline-flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#939fae]">
                      <Users className="h-3 w-3 text-[#9b8ee0]" />
                      ENCOUNTERED WITNESSES
                    </p>
                    <div className="space-y-1">
                      {selectedNode.encounteredPeople.map((p) => (
                        <div
                          key={p.personId}
                          className="flex items-center justify-between gap-2 border border-[#1d2533] bg-[#080c13] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="text-[#e2e8f0]">{p.name}</span>
                          <span className="font-mono text-[10px] text-[#a79ef0]">
                            Trust {p.affinity}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-2 border-t border-[#1f2733] pt-3">
                  <p className="font-mono text-[10px] tracking-widest text-[#939fae]">
                    ACROSS FOUR YEARS
                  </p>
                  <div className="space-y-1 text-xs">
                    {MAP_YEARS.map((yr) => {
                      const ovYr = computeAtlasOverview(state, yr).byId[selectedNode.locationId];
                      if (!ovYr) return null;
                      const yrAnom = ovYr.hasAnomalyInEra;
                      const yrScanned = yrAnom && scannedSet.has(getMapAnomalyKey(selectedNode.locationId, yr));
                      return (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setActiveYear(yr);
                          }}
                          className={`flex w-full items-center justify-between gap-2 px-1.5 py-1 text-left transition-colors ${
                            yr === activeYear
                              ? 'bg-[#131a24] text-[#eab867]'
                              : 'text-[#939fae] hover:bg-[#0f151e] hover:text-[#e6eaef]'
                          }`}
                        >
                          <span className="shrink-0 font-mono tabular-nums">{yr}</span>
                          <span className="min-w-0 flex-1 truncate">{ovYr.displayLabel}</span>
                          {yrAnom && (
                            <span
                              className={`shrink-0 font-mono text-[10px] ${
                                yrScanned ? 'text-[#77c294]' : 'text-[#70d6d1]'
                              }`}
                            >
                              {yrScanned ? '✓' : 'SCAN'}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2 border-t border-[#1f2733] pt-3">
                  <p className="font-mono text-[10px] tracking-widest text-[#939fae]">
                    LINKED EPISODES
                  </p>
                  {selectedNode.linkedEpisodes.map((ep) => (
                    <div
                      key={ep.id}
                      className="flex items-center justify-between gap-2 border border-[#1f2733] bg-[#070a0f] px-3 py-2 text-xs"
                    >
                      <div>
                        <strong className="block text-[#e6eaef]">
                          {ep.code} · {ep.title}
                        </strong>
                        <span className="font-mono text-[10px] text-[#667282]">
                          {ep.reached ? ep.year : 'Locked Timeline'}
                        </span>
                      </div>
                      {ep.isCurrent ? (
                        <button
                          type="button"
                          onClick={onReturnStory}
                          className="font-mono text-[11px] text-[#eab867] hover:underline"
                        >
                          Active ↗
                        </button>
                      ) : ep.reached ? (
                        <button
                          type="button"
                          onClick={() => onJumpEpisode(ep.index)}
                          className="inline-flex items-center gap-1 border border-[#2c3849] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#d99b43]"
                        >
                          Enter <ArrowUpRight className="h-3 w-3" />
                        </button>
                      ) : (
                        <span className="font-mono text-[10px] text-[#667282]">Locked</span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-2 border border-[#1f2733] bg-[#080c12] p-3">
                <div className="flex items-center gap-2 font-mono text-[10px] text-[#7a8999]">
                  <Compass className="h-3.5 w-3.5" />
                  <span>COORDINATE ENCRYPTED · ZERO SPOILER MODE</span>
                </div>
                <p className="text-sm text-[#768597]">
                  Continue following the investigation to chart this coordinate, inspect its rooms across eras, and unlock travel links.
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
