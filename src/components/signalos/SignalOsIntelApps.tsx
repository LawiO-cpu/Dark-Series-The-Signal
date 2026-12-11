import { useEffect, useMemo, useState } from 'react';
import type { SignalOsAppContext } from './SignalOsCoreApps';
import { SignalOsStatusTag } from './signalOsUiHelpers';
import {
  CLEARANCE_META,
  SIGNAL_OS_FILES,
  SIGNAL_OS_THEMES,
  SURVEILLANCE_FEEDS,
} from '../../data/signalOsData';
import { CHARACTER_PROFILES, EMOTION_META } from '../../data/characterIntelligence';
import { PEOPLE } from '../../data/world';
import {
  describeRelationship,
  getCharacterState,
  getEncounteredStatements,
} from '../../logic/characterEngine';
import {
  computeClearanceLevel,
  getTemporalLogEntries,
  getVisibleNetworkNodes,
  hasClearance,
} from '../../logic/signalOsEngine';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import { soundEngine } from '../../audio/soundEngine';
import { CctvMonitorViewport } from './CctvMonitorViewport';
import type { SignalOsTheme } from '../../types/game';
import {
  AlertTriangle,
  Check,
  ChevronLeft,
  ChevronRight,
  Columns2,
  Eye,
  FastForward,
  FileText,
  KeyRound,
  Lock,
  Pause,
  Play,
  Radar,
  RefreshCw,
  Search,
  Shield,
  ZoomIn,
} from 'lucide-react';

/* ========================= 9. GHOST NETWORK MAP ========================= */
export function NetworkMapApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, theme } = ctx;
  const nodes = useMemo(() => getVisibleNetworkNodes(state), [state]);
  const [selectedId, setSelectedId] = useState(nodes[0]?.node.id ?? 'node_research');
  const [pinging, setPinging] = useState(false);

  const selected = nodes.find((n) => n.node.id === selectedId) ?? nodes[0];

  const runScan = () => {
    if (!selected || selected.locked) return;
    setPinging(true);
    soundEngine.playPulse();
    window.setTimeout(() => {
      setPinging(false);
      ctx.onUpdateOs((p) => ({
        ...p,
        scannedNodes: p.scannedNodes.includes(selected.node.id)
          ? p.scannedNodes
          : [...p.scannedNodes, selected.node.id],
      }));
      if (selected.node.discoveryText) {
        ctx.onLogDiscovery(
          `Node ${selected.node.code}: ${selected.node.name}`,
          selected.node.discoveryText,
          'NETWORK'
        );
      }
    }, 320);
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 lg:grid-cols-[1fr_285px]">
      <div className="flex flex-col min-h-0 p-3 space-y-2">
        <div className="flex items-center justify-between font-mono text-[10px]" style={{ color: theme.textMuted }}>
          <span>SIMULATED LOCAL RELAY MESH · {nodes.length} NODES DETECTED (100% OFFLINE)</span>
          <span>Click any node to inspect</span>
        </div>
        <div className="relative min-h-[260px] flex-1 overflow-hidden border bg-black/55" style={{ borderColor: theme.borderHex }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            {nodes.map(({ node }) =>
              node.linksTo.map((targetId) => {
                const target = nodes.find((x) => x.node.id === targetId)?.node;
                if (!target || node.id > target.id) return null;
                const phantom = node.status === 'PHANTOM' || target.status === 'PHANTOM';
                return (
                  <line
                    key={`${node.id}_${target.id}`}
                    x1={node.x}
                    y1={node.y}
                    x2={target.x}
                    y2={target.y}
                    stroke={phantom ? '#e38d66' : theme.secondaryHex}
                    strokeOpacity={phantom ? 0.65 : 0.35}
                    strokeWidth={0.5}
                    strokeDasharray={phantom ? '1.6 1.6' : undefined}
                  />
                );
              })
            )}
          </svg>
          {nodes.map(({ node, locked, scanned }) => {
            const isSel = selected?.node.id === node.id;
            const dotColor =
              node.status === 'PHANTOM'
                ? '#e38d66'
                : locked
                ? '#94a3b8'
                : scanned
                ? '#8ad9a7'
                : theme.accentHex;
            return (
              <button
                key={node.id}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setSelectedId(node.id);
                }}
                style={{ left: `${node.x}%`, top: `${node.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-0.5 transition-transform hover:scale-105"
              >
                <span
                  className="flex h-6 w-6 items-center justify-center rounded-full border-2 bg-black/85 font-mono text-[10px]"
                  style={{
                    borderColor: isSel ? '#ffffff' : dotColor,
                    color: dotColor,
                    boxShadow: isSel ? `0 0 12px ${dotColor}` : undefined,
                  }}
                >
                  {locked ? '×' : node.status === 'PHANTOM' ? '!' : '●'}
                </span>
                <span className="whitespace-nowrap border bg-black/90 px-1 py-0.5 font-mono text-[10px]" style={{ borderColor: isSel ? theme.accentHex : theme.borderHex, color: theme.textPrimary }}>
                  {node.code}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <aside className="overflow-y-auto border-t p-3.5 space-y-3 lg:border-t-0 lg:border-l cockpit-scroll" style={{ borderColor: theme.borderHex }}>
        {selected && (
          <>
            <div className="space-y-1 border-b pb-2.5" style={{ borderColor: theme.borderHex }}>
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span style={{ color: theme.accentHex }}>{selected.node.code} · {selected.node.ip}</span>
                <SignalOsStatusTag
                  label={selected.locked ? 'LOCKED' : selected.node.status}
                  tone={selected.node.status === 'PHANTOM' ? 'danger' : selected.scanned ? 'ok' : 'teal'}
                />
              </div>
              <h3 className="text-sm font-semibold" style={{ color: theme.textPrimary }}>{selected.node.name}</h3>
              <p className="font-mono text-[10px]" style={{ color: theme.textMuted }}>{selected.node.location}</p>
              <p className="font-mono text-[10px]" style={{ color: theme.secondaryHex }}>CLOCK: {selected.node.yearStamp}</p>
            </div>

            {selected.node.impossibleStamp && (
              <div className="border border-[#c75a4a]/60 bg-[#220e0b]/70 p-2 font-mono text-[10px] text-[#f29688]">
                !! {selected.node.impossibleStamp}
              </div>
            )}

            <p className="text-xs leading-relaxed" style={{ color: theme.textPrimary }}>
              {selected.node.description}
            </p>

            {selected.locked ? (
              <div className="border p-2.5 font-mono text-[10px] space-y-1" style={{ borderColor: '#8f4438', color: '#f29688' }}>
                <span className="flex items-center gap-1"><Lock className="h-3 w-3" /> REQUIRES {CLEARANCE_META[selected.node.clearance].label.toUpperCase()}</span>
                <p style={{ color: theme.textMuted }}>{CLEARANCE_META[selected.node.clearance].unlockHint}</p>
              </div>
            ) : (
              <>
                <button
                  type="button"
                  onClick={runScan}
                  disabled={pinging}
                  className="inline-flex w-full items-center justify-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-semibold"
                  style={{ borderColor: theme.accentHex, backgroundColor: theme.accentSoft, color: theme.accentHex }}
                >
                  <Radar className={`h-3.5 w-3.5 ${pinging ? 'animate-spin' : ''}`} />
                  {pinging ? 'Pinging Node…' : selected.scanned ? 'Re-Ping Node' : 'Ping & Scan Node'}
                </button>

                {selected.scanned && (
                  <pre className="whitespace-pre-wrap border bg-black/45 p-2.5 font-mono text-[10px] leading-relaxed" style={{ borderColor: theme.borderHex, color: theme.secondaryHex }}>
                    {selected.node.scanLog.join('\n')}
                  </pre>
                )}

                {selected.node.attachedFileIds.length > 0 && (
                  <div className="space-y-1 pt-1">
                    <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>MOUNTED FILES</span>
                    {selected.node.attachedFileIds.map((fid) => {
                      const f = SIGNAL_OS_FILES.find((x) => x.id === fid);
                      if (!f) return null;
                      return (
                        <button
                          key={fid}
                          type="button"
                          onClick={() => ctx.onOpenApp('files', { fileId: fid })}
                          className="flex w-full items-center gap-1.5 border px-2 py-1 text-left font-mono text-[10px] hover:bg-white/5"
                          style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                        >
                          <FileText className="h-3 w-3 shrink-0" style={{ color: theme.accentHex }} />
                          <span className="truncate">{f.name}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </>
            )}
          </>
        )}
      </aside>
    </div>
  );
}

/* ========================= 10. SURVEILLANCE CENTRE ========================= */
export function SurveillanceCentreApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, theme, globalSettings } = ctx;
  const clearance = computeClearanceLevel(state);
  const [feedId, setFeedId] = useState(SURVEILLANCE_FEEDS[0].id);
  const [playing, setPlaying] = useState(false);
  const [sec, setSec] = useState(0);
  const [subFrame, setSubFrame] = useState(0);
  const [fastSpeed, setFastSpeed] = useState(false);
  const [irBoost, setIrBoost] = useState(false);
  const [zoomed, setZoomed] = useState(false);
  const [compareFrame, setCompareFrame] = useState(false);

  const feed = SURVEILLANCE_FEEDS.find((f) => f.id === feedId) ?? SURVEILLANCE_FEEDS[0];
  const locked = !hasClearance(clearance, feed.clearance);
  const flagged = os.surveillanceFlaggedIds.includes(feed.id);
  const nearAnomaly = Math.abs(sec - feed.anomalyTime) <= 2.5;
  const currentEvent = [...feed.events].reverse().find((ev) => sec >= ev.time) ?? feed.events[0];

  useEffect(() => {
    setPlaying(false);
    setSec(0);
    setSubFrame(0);
    setCompareFrame(false);
    setZoomed(false);
  }, [feed.id]);

  useEffect(() => {
    if (!playing || locked) return;
    const intervalMs = fastSpeed ? 145 : 220;
    const id = window.setInterval(() => {
      setSubFrame((sf) => {
        const nextSf = (sf + 1) % 3;
        if (nextSf === 0) {
          setSec((p) => {
            const next = p + 1 >= feed.durationSec ? 0 : p + 1;
            if (Math.abs(next - feed.anomalyTime) === 0) {
              soundEngine.playStaticBurst(0.06);
            }
            return next;
          });
        }
        return nextSf;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [playing, locked, fastSpeed, feed.durationSec, feed.anomalyTime]);

  const stepSec = (delta: number) => {
    setPlaying(false);
    setSubFrame(0);
    ctx.playUiClick();
    setSec((p) => Math.max(0, Math.min(feed.durationSec, p + delta)));
  };

  const extractAnomaly = () => {
    soundEngine.playDiscovery(`CCTV anomaly logged: ${feed.camCode}`);
    ctx.onUpdateOs((p) => ({
      ...p,
      surveillanceFlaggedIds: p.surveillanceFlaggedIds.includes(feed.id)
        ? p.surveillanceFlaggedIds
        : [...p.surveillanceFlaggedIds, feed.id],
    }));
    ctx.onLogDiscovery(`${feed.camCode} · ${feed.anomalyType}`, feed.anomalyDetail, 'SURVEILLANCE');
    if (feed.linkedEvidenceId) {
      ctx.onDiscoverEvidence(feed.linkedEvidenceId, `CCTV ${feed.camCode}`);
    }
  };

  const clockLabel = currentEvent.jumpedClock ?? `${feed.dateLabel} 00:${String(sec).padStart(2, '0')}`;

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[200px_1fr]">
      <aside className="max-h-36 overflow-y-auto border-b p-2 space-y-1.5 md:max-h-none md:border-r md:border-b-0 cockpit-scroll" style={{ borderColor: theme.borderHex }}>
        <p className="px-1 font-mono text-[10px]" style={{ color: theme.textMuted }}>ARCHIVED FEEDS (FICTIONAL)</p>
        {SURVEILLANCE_FEEDS.map((f) => {
          const isLocked = !hasClearance(clearance, f.clearance);
          const done = os.surveillanceFlaggedIds.includes(f.id);
          const sel = f.id === feed.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                ctx.playUiClick();
                setFeedId(f.id);
              }}
              className="w-full border p-2 text-left"
              style={{
                borderColor: sel ? theme.accentHex : theme.borderHex,
                backgroundColor: sel ? theme.accentSoft : 'rgba(0,0,0,0.2)',
              }}
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span style={{ color: theme.accentHex }}>{f.camCode} · {f.year}</span>
                {isLocked ? <Lock className="h-3 w-3 text-[#e08b65]" /> : done ? <Check className="h-3 w-3 text-[#8ad9a7]" /> : null}
              </div>
              <span className="block truncate text-xs" style={{ color: theme.textPrimary }}>{f.location}</span>
            </button>
          );
        })}
      </aside>

      <div className="min-h-0 overflow-y-auto p-3.5 space-y-3 cockpit-scroll">
        {locked ? (
          <div className="border border-[#8f4438] bg-[#220e0b]/60 p-4 space-y-2">
            <strong className="flex items-center gap-2 font-mono text-xs text-[#f29688]">
              <Lock className="h-4 w-4" />
              {feed.camCode} ARCHIVE SEALED · {CLEARANCE_META[feed.clearance].label.toUpperCase()}
            </strong>
            <p className="text-xs" style={{ color: theme.textMuted }}>{CLEARANCE_META[feed.clearance].unlockHint}</p>
          </div>
        ) : (
          <>
            <div className={compareFrame ? 'grid grid-cols-1 gap-2 sm:grid-cols-2' : ''}>
              <CctvMonitorViewport
                feed={feed}
                sec={sec}
                subFrame={subFrame}
                playing={playing}
                nearAnomaly={nearAnomaly}
                clockLabel={clockLabel}
                irBoost={irBoost}
                zoomed={zoomed}
                crtIntensity={os.settings.crtIntensity}
                scanlinesEnabled={os.settings.scanlines}
                reducedMotion={globalSettings.reducedMotion}
                highVisibility={globalSettings.highVisibility}
                glitchEffects={globalSettings.glitchEffects ?? true}
                accentHex={theme.accentHex}
              />

              {compareFrame && (
                <div className="relative h-56 overflow-hidden border bg-black sm:h-64" style={{ borderColor: theme.borderHex }}>
                  <img
                    src={feed.src}
                    alt="Baseline frame 00:00"
                    className="h-full w-full object-cover"
                    style={{
                      filter: irBoost
                        ? 'grayscale(1) contrast(1.4) brightness(1.04) sepia(0.22) hue-rotate(85deg)'
                        : feed.altFilter,
                      transform: zoomed ? 'scale(1.24)' : 'scale(1.03)',
                    }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.22)_0px,rgba(0,0,0,0.22)_1px,transparent_1px,transparent_3px)]" />
                  <div aria-hidden="true" className="pointer-events-none absolute inset-2">
                    <span className="absolute top-0 left-0 h-3 w-3 border-t border-l border-[#e2e8f0]/35" />
                    <span className="absolute top-0 right-0 h-3 w-3 border-t border-r border-[#e2e8f0]/35" />
                    <span className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-[#e2e8f0]/35" />
                    <span className="absolute bottom-0 right-0 h-3 w-3 border-b border-r border-[#e2e8f0]/35" />
                  </div>
                  <span className="absolute top-3 left-3 bg-black/82 px-2 py-0.5 font-mono text-[10px]" style={{ color: theme.secondaryHex }}>
                    REFERENCE BASELINE · {feed.dateLabel} 00:00:00
                  </span>
                </div>
              )}
            </div>

            {/* Scrubber & transport */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    const next = !playing;
                    setPlaying(next);
                    soundEngine.playCassetteClick(next);
                  }}
                  className="inline-flex min-h-[34px] items-center gap-1 border px-2.5 py-1 whitespace-nowrap"
                  style={{ borderColor: theme.accentHex, backgroundColor: playing ? theme.accentSoft : 'transparent', color: theme.accentHex }}
                >
                  {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {playing ? 'Pause' : 'Play'}
                </button>
                <button
                  type="button"
                  onClick={() => stepSec(-1)}
                  title="Step back 1 second"
                  aria-label="Step back 1 second"
                  className="inline-flex min-h-[34px] items-center justify-center border px-2 py-1"
                  style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => stepSec(1)}
                  title="Step forward 1 second"
                  aria-label="Step forward 1 second"
                  className="inline-flex min-h-[34px] items-center justify-center border px-2 py-1"
                  style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <input
                  type="range"
                  min={0}
                  max={feed.durationSec}
                  value={sec}
                  onChange={(e) => {
                    setPlaying(false);
                    setSubFrame(0);
                    setSec(Number(e.target.value));
                  }}
                  aria-label="Scrub CCTV timeline"
                  className="min-w-[110px] flex-1 accent-[#eab867]"
                />
                <span className="tabular-nums text-[10px]" style={{ color: theme.textMuted }}>
                  00:{String(sec).padStart(2, '0')} / 00:{String(feed.durationSec).padStart(2, '0')}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <button
                  type="button"
                  aria-pressed={fastSpeed}
                  onClick={() => {
                    ctx.playUiClick();
                    setFastSpeed((v) => !v);
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1 border px-2 py-1 whitespace-nowrap"
                  style={{
                    borderColor: fastSpeed ? theme.accentHex : theme.borderHex,
                    backgroundColor: fastSpeed ? theme.accentSoft : 'transparent',
                    color: fastSpeed ? theme.accentHex : theme.textMuted,
                  }}
                >
                  <FastForward className="h-3 w-3" />
                  {fastSpeed ? '1.5× Tape' : '1× Tape'}
                </button>
                <button
                  type="button"
                  aria-pressed={irBoost}
                  onClick={() => {
                    ctx.playUiClick();
                    setIrBoost((v) => !v);
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1 border px-2 py-1 whitespace-nowrap"
                  style={{
                    borderColor: irBoost ? '#5be0a8' : theme.borderHex,
                    backgroundColor: irBoost ? 'rgba(52,180,128,0.12)' : 'transparent',
                    color: irBoost ? '#7be3b5' : theme.textMuted,
                  }}
                >
                  <Eye className="h-3 w-3" />
                  IR Phosphor
                </button>
                <button
                  type="button"
                  aria-pressed={zoomed}
                  onClick={() => {
                    ctx.playUiClick();
                    setZoomed((v) => !v);
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1 border px-2 py-1 whitespace-nowrap"
                  style={{
                    borderColor: zoomed ? theme.secondaryHex : theme.borderHex,
                    backgroundColor: zoomed ? 'rgba(91,164,164,0.12)' : 'transparent',
                    color: zoomed ? theme.secondaryHex : theme.textMuted,
                  }}
                >
                  <ZoomIn className="h-3 w-3" />
                  1.25× Zoom
                </button>
                <button
                  type="button"
                  aria-pressed={compareFrame}
                  onClick={() => {
                    ctx.playUiClick();
                    setCompareFrame((v) => !v);
                  }}
                  className="inline-flex min-h-[32px] items-center gap-1 border px-2 py-1 whitespace-nowrap"
                  style={{
                    borderColor: compareFrame ? theme.secondaryHex : theme.borderHex,
                    backgroundColor: compareFrame ? 'rgba(91,164,164,0.12)' : 'transparent',
                    color: compareFrame ? theme.secondaryHex : theme.textMuted,
                  }}
                >
                  <Columns2 className="h-3 w-3" />
                  Compare Baseline
                </button>
              </div>
            </div>

            {/* Event markers */}
            <div className="space-y-1">
              {feed.events.map((ev) => (
                <button
                  key={ev.time}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setSubFrame(0);
                    ctx.playUiClick();
                    setSec(ev.time);
                  }}
                  className="flex w-full items-center justify-between gap-2 border px-2.5 py-1.5 text-left font-mono text-[10px]"
                  style={{
                    borderColor: currentEvent.time === ev.time ? theme.accentHex : theme.borderHex,
                    backgroundColor: ev.isAnomaly ? 'rgba(227,141,102,0.1)' : 'rgba(0,0,0,0.2)',
                    color: ev.isAnomaly ? '#f7cf80' : theme.textPrimary,
                  }}
                >
                  <span>{ev.caption}</span>
                  <span className="shrink-0 tabular-nums">00:{String(ev.time).padStart(2, '0')}</span>
                </button>
              ))}
            </div>

            {/* Anomaly extraction */}
            <div className="flex flex-wrap items-center justify-between gap-2 border p-3 text-xs" style={{ borderColor: flagged ? '#5aa878' : theme.borderHex, backgroundColor: theme.bgPanel }}>
              <div className="min-w-0 flex-1">
                <strong className="block font-mono text-[10px]" style={{ color: flagged ? '#9be0b5' : theme.accentHex }}>
                  {flagged ? '✓ EVIDENCE EXTRACTED' : nearAnomaly ? `DETECTED: ${feed.anomalyLabel}` : 'SCRUB TO ANOMALY MARKER TO EXTRACT EVIDENCE'}
                </strong>
                {(flagged || nearAnomaly) && (
                  <p className="mt-0.5 text-[11px]" style={{ color: theme.textMuted }}>{feed.anomalyDetail}</p>
                )}
              </div>
              {!flagged && (
                <button
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setSec(feed.anomalyTime);
                    extractAnomaly();
                  }}
                  className="shrink-0 border px-3 py-1.5 font-mono text-[10px] font-semibold"
                  style={{ borderColor: theme.accentHex, backgroundColor: theme.accentSoft, color: theme.accentHex }}
                >
                  Extract Anomaly Frame
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/* ========================= 11. PERSONNEL DATABASE ========================= */
export function PersonnelDatabaseApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, theme, globalSettings } = ctx;
  const [query, setQuery] = useState('');
  const known = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PEOPLE.filter((p) => state.unlockedPeople.includes(p.id)).filter((p) => {
      if (!q) return true;
      const prof = CHARACTER_PROFILES[p.id];
      return `${p.name} ${p.role} ${prof?.occupation ?? ''} ${p.yearsKnown.join(' ')}`.toLowerCase().includes(q);
    });
  }, [state.unlockedPeople, query]);

  const [selectedId, setSelectedId] = useState(known[0]?.id ?? 'daniel');
  const person = known.find((p) => p.id === selectedId) ?? known[0] ?? null;

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[220px_1fr]">
      <aside className="max-h-44 overflow-y-auto border-b p-2 space-y-2 md:max-h-none md:border-r md:border-b-0 cockpit-scroll" style={{ borderColor: theme.borderHex }}>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2 h-3 w-3 -translate-y-1/2 opacity-60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search personnel…"
            className="w-full border bg-black/40 py-1 pr-2 pl-7 font-mono text-[11px]"
            style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
          />
        </div>
        <div className="space-y-1">
          {known.map((p) => {
            const cs = getCharacterState(state, p.id);
            const rel = describeRelationship(cs);
            const sel = person?.id === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setSelectedId(p.id);
                }}
                className="flex w-full items-center gap-2 border p-2 text-left"
                style={{
                  borderColor: sel ? theme.accentHex : theme.borderHex,
                  backgroundColor: sel ? theme.accentSoft : 'rgba(0,0,0,0.2)',
                }}
              >
                <CharacterPortrait personId={p.id} size="sm" emotion={cs.emotion} />
                <div className="min-w-0 flex-1">
                  <strong className="block truncate text-xs" style={{ color: theme.textPrimary }}>{p.name}</strong>
                  <span className="block truncate font-mono text-[10px]" style={{ color: theme.textMuted }}>{rel.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      <div className="min-h-0 overflow-y-auto p-4 cockpit-scroll">
        {!person ? (
          <p className="font-mono text-xs" style={{ color: theme.textMuted }}>No matching known personnel.</p>
        ) : (
          (() => {
            const cs = getCharacterState(state, person.id);
            const prof = CHARACTER_PROFILES[person.id];
            const rel = describeRelationship(cs);
            const em = EMOTION_META[cs.emotion];
            const stmts = getEncounteredStatements(person.id, state, state.currentEpisodeIndex);
            const relatedFiles = SIGNAL_OS_FILES.filter((f) => f.linkedPersonId === person.id && !f.requiresRecoveryId);
            const visibleTies = (prof?.confirmedFamilyTies ?? []).filter(
              (t) => !t.secretTheoryId || state.confirmedTheories.includes(t.secretTheoryId)
            );
            const hiddenOpen = !person.secretTheoryId || state.confirmedTheories.includes(person.secretTheoryId);
            return (
              <div className="space-y-3.5 text-xs">
                <header className="flex flex-wrap items-center gap-3 border-b pb-3" style={{ borderColor: theme.borderHex }}>
                  <CharacterPortrait personId={person.id} size="md" emotion={cs.emotion} />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-xl font-semibold" style={{ color: theme.textPrimary }}>{person.name}</h3>
                    <p style={{ color: theme.textMuted }}>{prof?.occupation ?? person.role}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                      <SignalOsStatusTag label={rel.label} tone="teal" />
                      <span className={em.color}>Mood: {em.label}</span>
                      {globalSettings.showDetailedRelationshipStats && (
                        <span style={{ color: theme.accentHex }}>· Trust {cs.trust}% / Susp {cs.suspicion}%</span>
                      )}
                    </div>
                  </div>
                </header>

                <section className="space-y-1.5">
                  <span className="font-mono text-[10px] tracking-widest" style={{ color: theme.secondaryHex }}>CONFIRMED FACTS</span>
                  <p className="leading-relaxed" style={{ color: theme.textPrimary }}>{person.summary}</p>
                  <p className="font-mono text-[10px]" style={{ color: theme.accentHex }}>
                    KNOWN ERAS: {person.yearsKnown.join(' · ')}
                  </p>
                  {prof && Object.entries(prof.locationsByYear).map(([yr, loc]) => (
                    <p key={yr} className="text-[11px]" style={{ color: theme.textMuted }}>
                      <strong className="font-mono text-[10px]">{yr}:</strong> {loc}
                    </p>
                  ))}
                  {visibleTies.length > 0 && (
                    <ul className="pt-1 space-y-0.5 text-[11px]" style={{ color: theme.textPrimary }}>
                      {visibleTies.map((t) => <li key={t.label}>· {t.label}</li>)}
                    </ul>
                  )}
                </section>

                {stmts.length > 0 && (
                  <section className="space-y-1.5 border-t pt-2.5" style={{ borderColor: theme.borderHex }}>
                    <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>RECORDED STATEMENTS ({stmts.length})</span>
                    {stmts.map((s) => (
                      <div key={s.id} className="border bg-black/25 p-2 text-[11px]" style={{ borderColor: theme.borderHex }}>
                        <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>{s.episodeCode} · {s.year}</span>
                        <p className="italic">“{s.quote}”</p>
                        {(state.discoveredContradictions ?? []).includes(s.id) && (
                          <p className="mt-1 text-[#9ee0d8]">✓ {s.veracityNote}</p>
                        )}
                      </div>
                    ))}
                  </section>
                )}

                {relatedFiles.length > 0 && (
                  <section className="space-y-1 border-t pt-2.5" style={{ borderColor: theme.borderHex }}>
                    <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>RELEVANT SIGNAL_OS DOCUMENTS</span>
                    <div className="flex flex-wrap gap-1.5">
                      {relatedFiles.map((f) => (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => ctx.onOpenApp('files', { fileId: f.id })}
                          className="border px-2 py-1 font-mono text-[10px]"
                          style={{ borderColor: theme.borderHex, color: theme.accentHex }}
                        >
                          {f.name} →
                        </button>
                      ))}
                    </div>
                  </section>
                )}

                {prof && (
                  <section className="space-y-1 border-t pt-2.5" style={{ borderColor: theme.borderHex }}>
                    <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>UNRESOLVED QUESTIONS</span>
                    {prof.unresolvedQuestions.map((q) => (
                      <p key={q} className="text-[11px]" style={{ color: theme.textMuted }}>? {q}</p>
                    ))}
                  </section>
                )}

                <section className="space-y-1 border-t pt-2.5" style={{ borderColor: theme.borderHex }}>
                  <label htmlFor={`os_hyp_${person.id}`} className="block font-mono text-[10px]" style={{ color: theme.accentHex }}>
                    YOUR HYPOTHESIS (UNVERIFIED — SYNCED WITH CASEBOOK)
                  </label>
                  <textarea
                    id={`os_hyp_${person.id}`}
                    rows={2}
                    maxLength={400}
                    value={cs.playerHypothesis}
                    onChange={(e) => ctx.onUpdateHypothesis(person.id, e.target.value)}
                    placeholder="Record personal theory separate from confirmed facts…"
                    className="w-full border bg-black/40 p-2 text-xs"
                    style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                  />
                </section>

                <section className="border-t pt-2.5" style={{ borderColor: theme.borderHex }}>
                  <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>RESTRICTED RECORD</span>
                  {hiddenOpen ? (
                    <p className="mt-1 text-xs" style={{ color: theme.accentHex }}>{person.secretNote}</p>
                  ) : (
                    <p className="mt-1 italic text-[11px]" style={{ color: theme.textMuted }}>
                      [SEALED] Confirm related theory on the Caseboard to unseal concealed identity or motive notes.
                    </p>
                  )}
                </section>
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}

/* ========================= 12. TEMPORAL LOGBOOK ========================= */
export function TemporalLogbookApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, theme } = ctx;
  const rows = useMemo(() => getTemporalLogEntries(state), [state]);
  const [filterRel, setFilterRel] = useState<'ALL' | 'VERIFIED' | 'CONFLICTING' | 'ANOMALY'>('ALL');
  const [compareA, setCompareA] = useState<number>(1953);
  const [compareB, setCompareB] = useState<number>(1986);

  const filtered = rows.filter((r) => (filterRel === 'ALL' ? true : r.reliability === filterRel));
  const listA = rows.filter((r) => r.year === compareA);
  const listB = rows.filter((r) => r.year === compareB);

  return (
    <div className="h-full overflow-y-auto p-3.5 space-y-4 cockpit-scroll">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2.5" style={{ borderColor: theme.borderHex }}>
        <div>
          <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>CHRONOLOGICAL CONSISTENCY ENGINE</span>
          <p className="text-xs" style={{ color: theme.textMuted }}>
            Shows only legitimately discovered events, contradictions &amp; anomalies (never spoils undiscovered future entries).
          </p>
        </div>
        <div className="flex flex-wrap gap-1 font-mono text-[10px]">
          {(['ALL', 'VERIFIED', 'CONFLICTING', 'ANOMALY'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterRel(k)}
              className="border px-2 py-1"
              style={{
                borderColor: filterRel === k ? theme.accentHex : theme.borderHex,
                color: filterRel === k ? theme.accentHex : theme.textMuted,
              }}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {/* Era side-by-side comparison */}
      <div className="grid grid-cols-1 gap-2 border p-2.5 sm:grid-cols-2" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
        {[
          { label: 'ERA A', yr: compareA, setYr: setCompareA, items: listA },
          { label: 'ERA B', yr: compareB, setYr: setCompareB, items: listB },
        ].map((pane) => (
          <div key={pane.label} className="space-y-1.5 border bg-black/25 p-2" style={{ borderColor: theme.borderHex }}>
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span style={{ color: theme.secondaryHex }}>{pane.label} COMPARE</span>
              <select
                value={pane.yr}
                onChange={(e) => pane.setYr(Number(e.target.value))}
                className="border bg-black/60 px-1.5 py-0.5 text-[10px]"
                style={{ borderColor: theme.borderHex, color: theme.accentHex }}
              >
                {[1920, 1953, 1986, 2019, 2052].map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>
            {pane.items.length === 0 ? (
              <p className="font-mono text-[10px]" style={{ color: theme.textMuted }}>No entries logged for {pane.yr} yet.</p>
            ) : (
              pane.items.slice(0, 3).map((it) => (
                <p key={it.id} className="text-[11px]" style={{ color: theme.textPrimary }}>
                  · <strong>{it.title}</strong> ({it.reliability})
                </p>
              ))
            )}
          </div>
        ))}
      </div>

      <div className="space-y-2">
        {filtered.map((row) => (
          <article key={row.id} className="border bg-black/25 p-3 space-y-1 text-xs" style={{ borderColor: theme.borderHex }}>
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
              <span style={{ color: theme.accentHex }}>{row.dateLabel} · {row.source}</span>
              <SignalOsStatusTag
                label={row.reliability}
                tone={row.reliability === 'VERIFIED' ? 'ok' : row.reliability === 'CONFLICTING' ? 'warn' : row.reliability === 'ANOMALY' ? 'danger' : 'neutral'}
              />
            </div>
            <strong className="block" style={{ color: theme.textPrimary }}>{row.title}</strong>
            <p className="text-[11px]" style={{ color: theme.textMuted }}>{row.detail}</p>
            {row.conflictNote && (
              <p className="flex items-start gap-1.5 pt-1 font-mono text-[10px] text-[#f7cf80]">
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                <span>{row.conflictNote}</span>
              </p>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

/* ========================= 13. SIGNAL_OS SETTINGS & AUTH ========================= */
export function SignalOsSettingsApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, theme } = ctx;
  const clearance = computeClearanceLevel(state);
  const [tokenInput, setTokenInput] = useState('');
  const [authMsg, setAuthMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const s = os.settings;

  const patchSettings = (patch: Partial<typeof s>) => {
    ctx.playUiClick();
    ctx.onUpdateOs((p) => ({ ...p, settings: { ...p.settings, ...patch } }));
  };

  return (
    <div className="h-full overflow-y-auto p-4 space-y-4 text-xs cockpit-scroll">
      {/* Clearance & Fictional Station Token */}
      <section className="border p-3.5 space-y-2.5" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
        <div className="flex items-center justify-between gap-2">
          <strong className="flex items-center gap-1.5 font-mono text-xs" style={{ color: theme.accentHex }}>
            <Shield className="h-4 w-4" />
            CLEARANCE &amp; FICTIONAL AUTHENTICATION
          </strong>
          <SignalOsStatusTag label={`${CLEARANCE_META[clearance].code} · ${CLEARANCE_META[clearance].label.toUpperCase()}`} tone="teal" />
        </div>
        <p className="text-[11px]" style={{ color: theme.textMuted }}>
          Clearance grows automatically as you collect evidence and advance seasons. You may also enter fictional station override keys found inside SignalOS files (never enter real passwords).
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const res = ctx.onAuthCode(tokenInput);
            setAuthMsg({ ok: res.ok, text: res.message });
            if (res.ok) setTokenInput('');
          }}
          className="flex flex-wrap gap-2"
        >
          <div className="relative min-w-[160px] flex-1">
            <KeyRound className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-60" />
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="e.g. 0212-IRON"
              aria-label="Fictional station override token"
              className="w-full border bg-black/50 py-1.5 pr-2.5 pl-8 font-mono text-xs uppercase"
              style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
            />
          </div>
          <button
            type="submit"
            className="border px-3.5 py-1.5 font-mono text-[11px] font-semibold"
            style={{ borderColor: theme.accentHex, backgroundColor: theme.accentSoft, color: theme.accentHex }}
          >
            Verify Token
          </button>
        </form>
        {authMsg && (
          <p className={`font-mono text-[10px] ${authMsg.ok ? 'text-[#9be0b5]' : 'text-[#f29688]'}`}>
            {authMsg.text}
          </p>
        )}
      </section>

      {/* Era Theme */}
      <section className="space-y-2 border p-3.5" style={{ borderColor: theme.borderHex }}>
        <strong className="block font-mono text-[11px]" style={{ color: theme.accentHex }}>
          OPERATING SYSTEM ERA THEME
        </strong>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              { id: 'auto', title: 'Auto (By Era)', sub: 'Adapts to 1986 / 2019 / high-paradox 2052' },
              { id: '1986_classic', title: SIGNAL_OS_THEMES['1986_classic'].name, sub: '1986 Amber Phosphor' },
              { id: '2019_archive', title: SIGNAL_OS_THEMES['2019_archive'].name, sub: '2019 Teal Archive' },
              { id: '2052_recovery', title: SIGNAL_OS_THEMES['2052_recovery'].name, sub: '2052 Damaged Recovery' },
            ] as { id: SignalOsTheme; title: string; sub: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => patchSettings({ theme: opt.id })}
              className="border p-2 text-left"
              style={{
                borderColor: s.theme === opt.id ? theme.accentHex : theme.borderHex,
                backgroundColor: s.theme === opt.id ? theme.accentSoft : 'rgba(0,0,0,0.2)',
              }}
            >
              <strong className="block font-mono text-[11px]" style={{ color: theme.textPrimary }}>{opt.title}</strong>
              <span className="text-[10px]" style={{ color: theme.textMuted }}>{opt.sub}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Display, Audio & Boot toggles */}
      <section className="space-y-2.5 border p-3.5 font-mono text-[11px]" style={{ borderColor: theme.borderHex }}>
        <strong className="block" style={{ color: theme.accentHex }}>DISPLAY, SOUND &amp; ACCESSIBILITY</strong>
        <label className="block space-y-1">
          <div className="flex justify-between">
            <span style={{ color: theme.textMuted }}>CRT CURVATURE &amp; GLOW INTENSITY</span>
            <span>{s.crtIntensity}%</span>
          </div>
          <input type="range" min={0} max={100} value={s.crtIntensity} onChange={(e) => patchSettings({ crtIntensity: Number(e.target.value) })} className="w-full accent-[#eab867]" />
        </label>
        {[
          { key: 'scanlines' as const, label: 'CRT Scanlines' },
          { key: 'interference' as const, label: 'Occasional Screen Interference & Anomalies' },
          { key: 'highContrast' as const, label: 'High-Contrast Text & Borders' },
          { key: 'systemSounds' as const, label: 'Mechanical Interface Sounds' },
          { key: 'skipBoot' as const, label: 'Skip BIOS Boot Sequence Automatically' },
          { key: 'terminalAssist' as const, label: 'Terminal Quick-Command Bar & Autocomplete' },
        ].map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between gap-2 border-t pt-2" style={{ borderColor: theme.borderHex }}>
            <span style={{ color: theme.textPrimary }}>{label}</span>
            <button
              type="button"
              aria-pressed={s[key]}
              onClick={() => patchSettings({ [key]: !s[key] })}
              className="min-w-[54px] border px-2.5 py-0.5 text-[10px]"
              style={{
                borderColor: s[key] ? theme.accentHex : theme.borderHex,
                backgroundColor: s[key] ? theme.accentSoft : 'transparent',
                color: s[key] ? theme.accentHex : theme.textMuted,
              }}
            >
              {s[key] ? 'ON' : 'OFF'}
            </button>
          </div>
        ))}
        <div className="grid grid-cols-1 gap-2 border-t pt-2 sm:grid-cols-3" style={{ borderColor: theme.borderHex }}>
          <label className="space-y-1">
            <span className="block text-[10px]" style={{ color: theme.textMuted }}>TEXT SIZE</span>
            <select value={s.textSize} onChange={(e) => patchSettings({ textSize: e.target.value as 'sm' | 'md' | 'lg' })} className="w-full border bg-black/50 px-2 py-1 text-[10px]" style={{ borderColor: theme.borderHex }}>
              <option value="sm">Compact</option>
              <option value="md">Standard</option>
              <option value="lg">Large</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-[10px]" style={{ color: theme.textMuted }}>BOOT SPEED</span>
            <select value={s.bootSpeed} onChange={(e) => patchSettings({ bootSpeed: e.target.value as 'fast' | 'normal' })} className="w-full border bg-black/50 px-2 py-1 text-[10px]" style={{ borderColor: theme.borderHex }}>
              <option value="fast">Fast</option>
              <option value="normal">Normal Analog</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="block text-[10px]" style={{ color: theme.textMuted }}>NOTIFICATIONS</span>
            <select value={s.notifications} onChange={(e) => patchSettings({ notifications: e.target.value as 'all' | 'key' | 'silent' })} className="w-full border bg-black/50 px-2 py-1 text-[10px]" style={{ borderColor: theme.borderHex }}>
              <option value="all">All</option>
              <option value="key">Key Only</option>
              <option value="silent">Silent</option>
            </select>
          </label>
        </div>
        <div className="pt-2">
          <button
            type="button"
            onClick={ctx.onReplayBoot}
            className="inline-flex items-center gap-1.5 border px-3 py-1.5 text-[10px]"
            style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
          >
            <RefreshCw className="h-3 w-3" />
            Replay BIOS Boot Diagnostics
          </button>
        </div>
      </section>
    </div>
  );
}
