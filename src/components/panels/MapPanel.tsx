import { useEffect, useId, useMemo, useState } from 'react';
import { EPISODES } from '../../data/episodes';
import { MAP_LOCATIONS } from '../../data/world';
import {
  MAP_ANOMALY_SCANS,
  MAP_YEARS,
  getMapAnomalyKey,
  getTotalMapAnomalyCount,
} from '../../data/guidanceSystems';
import type { GameState, YearKey } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';
import { OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import { ArrowUpRight, Check, Radar, Radio, Terminal } from 'lucide-react';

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
  const currentEpisode = EPISODES[state.currentEpisodeIndex];
  const [activeYear, setActiveYear] = useState<YearKey>(focusTarget?.year ?? currentEpisode.year);
  const [selectedLocId, setSelectedLocId] = useState<string>(
    focusTarget?.locationId ?? currentEpisode.locationId
  );

  useEffect(() => {
    if (!focusTarget) return;
    setActiveYear(focusTarget.year);
    setSelectedLocId(focusTarget.locationId);
  }, [focusTarget]);

  const scannedSet = useMemo(
    () => new Set(state.scannedMapAnomalies ?? []),
    [state.scannedMapAnomalies]
  );

  const unscannedByYear = useMemo(() => {
    const counts: Record<YearKey, number> = { 1920: 0, 1953: 0, 1986: 0, 2019: 0 };
    for (const loc of MAP_LOCATIONS) {
      if (!state.unlockedLocations.includes(loc.id)) continue;
      for (const yr of MAP_YEARS) {
        if (loc.variants[yr].anomaly && !scannedSet.has(getMapAnomalyKey(loc.id, yr))) {
          counts[yr] += 1;
        }
      }
    }
    return counts;
  }, [state.unlockedLocations, scannedSet]);

  const totalAnomalies = useMemo(() => getTotalMapAnomalyCount(), []);
  const totalScanned = (state.scannedMapAnomalies ?? []).length;

  const selectedLoc = MAP_LOCATIONS.find((l) => l.id === selectedLocId) ?? MAP_LOCATIONS[0];
  const variant = selectedLoc.variants[activeYear];
  const isUnlocked = state.unlockedLocations.includes(selectedLoc.id);
  const selectedAnomKey = getMapAnomalyKey(selectedLoc.id, activeYear);
  const selectedAnomScan = variant.anomaly ? MAP_ANOMALY_SCANS[selectedAnomKey] : undefined;
  const isSelectedAnomScanned = scannedSet.has(selectedAnomKey);

  const eraColor =
    activeYear === 1920
      ? '#d2a15f'
      : activeYear === 1953
      ? '#5ba4a4'
      : activeYear === 1986
      ? '#d99b43'
      : '#7ea2c9';

  const getNodeStatus = (locId: string) => {
    if (!state.unlockedLocations.includes(locId)) return 'locked';
    if (locId === currentEpisode.locationId && activeYear === currentEpisode.year) return 'current';
    const loc = MAP_LOCATIONS.find((l) => l.id === locId);
    if (!loc) return 'cleared';
    const eps = EPISODES.filter((e) => loc.episodeIds.includes(e.id));
    const hasUnfinished = eps.some(
      (e) => e.index <= state.highestEpisodeIndex && !state.completedEpisodes.includes(e.id)
    );
    if (hasUnfinished) return 'unresolved';
    if (loc.variants[activeYear].anomaly) return 'anomaly';
    return 'cleared';
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1f2733] pb-3.5">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.18em] text-[#d99b43]">TEMPORAL NAVIGATION</p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
            The town changes when the year changes.
          </h2>
        </div>
        <div
          className="grid w-full grid-cols-4 gap-1 border border-[#1f2733] bg-[#0c1118] p-1 sm:flex sm:w-auto sm:items-center"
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
                title={pending > 0 ? `${yr}: ${pending} unscanned anomaly${pending > 1 ? ' readings' : ' reading'}` : String(yr)}
                className={`relative flex items-center justify-center gap-1.5 px-2 py-1.5 font-mono text-xs tabular-nums transition-colors sm:px-3.5 ${
                  activeYear === yr
                    ? 'bg-[#1c2432] text-[#f0f4f8] border border-[#3a485d]'
                    : 'text-[#939fae] border border-transparent hover:text-[#e6eaef]'
                }`}
              >
                <span>{yr}</span>
                {pending > 0 && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-[#5ba4a4] shadow-[0_0_6px_rgba(91,164,164,0.9)]"
                    aria-label={`${pending} unscanned`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
        <section className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#939fae]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Current ({currentEpisode.locationLabel})</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="text-[#eab867]">Evidence</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="text-[#5ba4a4]">Anomaly (scannable)</span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="text-[#667282]">Unknown</span>
            </div>
            <span className="font-mono tabular-nums" style={{ color: eraColor }}>
              YEAR: {activeYear}
            </span>
          </div>

          {/* Interactive SVG + Node Town Map */}
          <div className="relative h-[min(440px,calc(100dvh-260px))] min-h-[290px] w-full overflow-hidden border border-[#232d3b] bg-[#080c12]">
            {/* Topographic river & ridge lines */}
            <svg viewBox="0 0 1000 500" preserveAspectRatio="none" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
              <defs>
                <radialGradient id={mapGlowId} cx="55%" cy="45%" r="55%">
                  <stop offset="0%" stopColor={eraColor} stopOpacity="0.16" />
                  <stop offset="100%" stopColor="#07090d" stopOpacity="0" />
                </radialGradient>
              </defs>
              <rect width="1000" height="500" fill={`url(#${mapGlowId})`} />
              {/* Blackwood creek / river */}
              <path d="M0 360 Q220 290 420 345 T1000 280" fill="none" stroke="#223244" strokeWidth="18" strokeOpacity="0.55" />
              <path d="M0 360 Q220 290 420 345 T1000 280" fill="none" stroke="#3c5673" strokeWidth="1.5" strokeOpacity="0.45" />
              {/* Ridge contour arcs */}
              <path d="M100 120 Q460 40 900 140" fill="none" stroke={eraColor} strokeOpacity="0.1" strokeDasharray="6 8" />
              <path d="M80 210 Q480 120 930 220" fill="none" stroke={eraColor} strokeOpacity="0.08" />

              {/* Connections */}
              {MAP_LOCATIONS.map((loc) =>
                loc.connectedTo.map((targetId) => {
                  if (loc.id > targetId) return null;
                  const target = MAP_LOCATIONS.find((l) => l.id === targetId);
                  if (!target) return null;
                  const bothKnown =
                    state.unlockedLocations.includes(loc.id) &&
                    state.unlockedLocations.includes(target.id);
                  return (
                    <line
                      key={`${loc.id}_${targetId}`}
                      x1={loc.x * 10}
                      y1={loc.y * 5}
                      x2={target.x * 10}
                      y2={target.y * 5}
                      stroke={bothKnown ? eraColor : '#242f3e'}
                      strokeOpacity={bothKnown ? 0.36 : 0.45}
                      strokeWidth={bothKnown ? 1.8 : 1}
                      strokeDasharray={bothKnown ? undefined : '4 6'}
                    />
                  );
                })
              )}

              {/* Concentric anomaly & active-node signal ripples */}
              {MAP_LOCATIONS.map((loc) => {
                const unlocked = state.unlockedLocations.includes(loc.id);
                if (!unlocked) return null;
                const isCur = loc.id === currentEpisode.locationId && activeYear === currentEpisode.year;
                const isAnom = loc.variants[activeYear].anomaly;
                if (!isCur && !isAnom) return null;
                const anomScanned = isAnom && scannedSet.has(getMapAnomalyKey(loc.id, activeYear));
                const ringCol = isCur ? '#eab867' : anomScanned ? '#4d8768' : '#5ba4a4';
                return (
                  <g key={`ring_${loc.id}`}>
                    <circle
                      cx={loc.x * 10}
                      cy={loc.y * 5}
                      r={isCur ? 30 : 24}
                      fill="none"
                      stroke={ringCol}
                      strokeOpacity={anomScanned && !isCur ? 0.18 : 0.32}
                      strokeWidth="1"
                      strokeDasharray="4 4"
                    />
                    <circle
                      cx={loc.x * 10}
                      cy={loc.y * 5}
                      r={isCur ? 48 : 38}
                      fill="none"
                      stroke={ringCol}
                      strokeOpacity={anomScanned && !isCur ? 0.08 : 0.15}
                      strokeWidth="1"
                    />
                  </g>
                );
              })}
            </svg>

            {/* Location Nodes */}
            {MAP_LOCATIONS.map((loc) => {
              const status = getNodeStatus(loc.id);
              const selected = loc.id === selectedLocId;
              const unlocked = status !== 'locked';
              const hasAnomHere = unlocked && Boolean(loc.variants[activeYear].anomaly);
              const anomScanned = hasAnomHere && scannedSet.has(getMapAnomalyKey(loc.id, activeYear));
              const needsScan = hasAnomHere && !anomScanned;
              const ringClass =
                status === 'current'
                  ? 'border-[#f7dfad] bg-[#d99b43] text-[#07090d]'
                  : status === 'unresolved'
                  ? 'border-[#d99b43] bg-[#211a0f] text-[#eab867]'
                  : status === 'anomaly'
                  ? anomScanned
                    ? 'border-[#3f6b53] bg-[#0d1913] text-[#83cba1]'
                    : 'border-[#5ba4a4] bg-[#0e1f22] text-[#7cc2be]'
                  : status === 'cleared'
                  ? 'border-[#4b5c73] bg-[#131922] text-[#cbd5e1]'
                  : 'border-[#253040] bg-[#0b0f16] text-[#4b5868]';

              return (
                <button
                  key={loc.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedLocId(loc.id);
                  }}
                  style={{ left: `${loc.x}%`, top: `${loc.y}%` }}
                  className={`group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 focus-visible:z-30 ${
                    selected ? 'z-20' : 'z-10'
                  }`}
                >
                  <span
                    className={`relative flex h-7 w-7 items-center justify-center border font-mono text-[10px] font-semibold transition-transform ${ringClass} ${
                      selected ? 'scale-125 ring-2 ring-[#eab867]/40' : 'group-hover:scale-110'
                    }`}
                  >
                    {unlocked
                      ? status === 'current'
                        ? '●'
                        : status === 'anomaly'
                        ? anomScanned
                          ? '✓'
                          : '∞'
                        : '◇'
                      : '?'}
                    {needsScan && (
                      <span
                        className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-[#70d6d1] ring-2 ring-[#080c12] animate-pulse"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <span
                    className={`px-1 py-0.5 font-mono text-[10px] tracking-wide bg-[#07090d]/92 border sm:px-1.5 sm:max-w-none sm:whitespace-nowrap ${
                      selected
                        ? 'border-[#d99b43] text-[#f0f4f8] whitespace-nowrap'
                        : 'max-w-[78px] truncate border-transparent text-[#939fae]'
                    }`}
                  >
                    {unlocked ? loc.variants[activeYear].label : 'Unknown'}
                  </span>
                </button>
              );
            })}
          </div>

          <p className="font-mono text-[11px] text-[#667282]">
            {state.unlockedLocations.length} / {MAP_LOCATIONS.length} sites charted ·{' '}
            <span className={totalScanned > 0 ? 'text-[#7cc2be]' : ''}>
              {totalScanned} / {totalAnomalies} anomalies logged
            </span>{' '}
            · Flip years to survey iron-vein shifts.
          </p>
        </section>

        {/* Location File Detail */}
        <aside className="flex flex-col justify-between gap-4 border border-[#232d3b] bg-[#0c1118] p-4 lg:max-h-[calc(100dvh-215px)] lg:overflow-y-auto cockpit-scroll">
          <div className="space-y-4">
            <div className="border-b border-[#1f2733] pb-3">
              <p className="font-mono text-[11px] tracking-[0.16em]" style={{ color: eraColor }}>
                LOCATION FILE · {activeYear}
              </p>
              <h3 className="mt-1 font-display text-2xl font-semibold text-[#f0f4f8]">
                {isUnlocked ? variant.label : 'Uncharted Location'}
              </h3>
              {isUnlocked && (
                <p className="mt-0.5 text-xs text-[#939fae]">
                  1986 designation: {selectedLoc.name}
                  {variant.anomaly ? ' · Temporal activity detected' : ''}
                </p>
              )}
            </div>

            {isUnlocked ? (
              <>
                <div className="border border-[#1a222d] bg-[#06090e] px-3 py-2 space-y-1">
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="text-[#7b8a9b]">LOCAL FIELD READING</span>
                    <span
                      style={{
                        color: variant.anomaly
                          ? isSelectedAnomScanned
                            ? '#77c294'
                            : '#5ba4a4'
                          : '#939fae',
                      }}
                    >
                      {variant.anomaly
                        ? isSelectedAnomScanned
                          ? 'SCAN LOGGED ✓'
                          : 'RESONANCE SPIKE'
                        : 'BASELINE'}
                    </span>
                  </div>
                  <OscilloscopeCanvas
                    heightClass="h-11"
                    grid={false}
                    color={variant.anomaly ? '#5ba4a4' : eraColor}
                    secondaryColor={eraColor}
                    frequency={variant.anomaly ? 4.2 : 1.6}
                    amplitude={variant.anomaly ? 0.68 : 0.34}
                    noise={variant.anomaly ? 0.24 : 0.06}
                    speed={variant.anomaly ? 2.4 : 1.1}
                  />
                </div>

                <p className="reading-copy-sm text-[#cbd5e1]">{variant.desc}</p>

                {/* Cross-Era Field Anomaly Scan Card */}
                {variant.anomaly && selectedAnomScan && (
                  <div
                    className={`border p-3 space-y-2 ${
                      isSelectedAnomScanned
                        ? 'border-[#2f4b3c] bg-[#0a1410]'
                        : 'border-[#5ba4a4]/60 bg-[#08161a]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span
                        className={`inline-flex items-center gap-1.5 tracking-widest ${
                          isSelectedAnomScanned ? 'text-[#77c294]' : 'text-[#7cc2be]'
                        }`}
                      >
                        {isSelectedAnomScanned ? (
                          <Check className="h-3 w-3" />
                        ) : (
                          <Radar className="h-3 w-3" />
                        )}
                        {selectedAnomScan.code}
                      </span>
                      <span className="text-[#939fae]">
                        {isSelectedAnomScanned ? 'LOGGED' : 'UNSCANNED'}
                      </span>
                    </div>

                    {isSelectedAnomScanned ? (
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
                          Cross-era interference spikes at this coordinate in {activeYear}. Record a field reading to log what changed beneath the site.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            onScanAnomaly?.(selectedLoc.id, activeYear);
                          }}
                          className="inline-flex w-full items-center justify-center gap-1.5 border border-[#5ba4a4] bg-[#5ba4a4]/15 px-3 py-2 font-mono text-[11px] font-semibold tracking-wider text-[#b7f0ea] transition-colors hover:bg-[#5ba4a4] hover:text-[#07090d]"
                        >
                          <Radar className="h-3.5 w-3.5" />
                          LOG FIELD SCAN (+2 EV)
                        </button>
                      </>
                    )}
                  </div>
                )}

                <div className="space-y-2 border-t border-[#1f2733] pt-3">
                  <p className="font-mono text-[10px] tracking-widest text-[#939fae]">ACROSS FOUR YEARS</p>
                  <div className="space-y-1 text-xs">
                    {MAP_YEARS.map((yr) => {
                      const yrVariant = selectedLoc.variants[yr];
                      const yrAnom = Boolean(yrVariant.anomaly);
                      const yrScanned = yrAnom && scannedSet.has(getMapAnomalyKey(selectedLoc.id, yr));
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
                          <span className="min-w-0 flex-1 truncate">{yrVariant.label}</span>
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
                  <p className="font-mono text-[10px] tracking-widest text-[#939fae]">LINKED EPISODES</p>
                  {selectedLoc.episodeIds.map((eid) => {
                    const ep = EPISODES.find((e) => e.id === eid);
                    if (!ep) return null;
                    const reached = ep.index <= state.highestEpisodeIndex;
                    const isCurrent = ep.index === state.currentEpisodeIndex;
                    return (
                      <div key={eid} className="flex items-center justify-between gap-2 border border-[#1f2733] bg-[#070a0f] px-3 py-2 text-xs">
                        <div>
                          <strong className="block text-[#e6eaef]">{ep.code} · {ep.title}</strong>
                          <span className="font-mono text-[10px] text-[#667282]">{ep.year}</span>
                        </div>
                        {isCurrent ? (
                          <button type="button" onClick={onReturnStory} className="font-mono text-[11px] text-[#eab867] hover:underline">
                            Active ↗
                          </button>
                        ) : reached ? (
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
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-sm text-[#667282]">
                Continue following the investigation to chart this coordinate in Blackwood.
              </p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
