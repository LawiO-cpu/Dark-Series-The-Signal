import { useMemo, useState } from 'react';
import { EPISODES } from '../../data/episodes';
import { ENDINGS } from '../../data/world';

export interface TimeSeriesBucket {
  label: string;
  primary: number;
  secondary: number;
  primaryLabel: string;
  secondaryLabel: string;
}

/* ========================= 1. SIGNAL ACTIVITY AREA + BAR CHART ========================= */
export function SignalActivityChart({
  title,
  subtitle,
  series,
  primaryName,
  secondaryName,
  emptyLabel,
}: {
  title: string;
  subtitle: string;
  series: TimeSeriesBucket[];
  primaryName: string;
  secondaryName: string;
  emptyLabel: string;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const height = 196;
  const padL = 32;
  const padR = 14;
  const padT = 14;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const maxVal = useMemo(() => {
    let m = 1;
    for (const pt of series) {
      if (pt.primary > m) m = pt.primary;
      if (pt.secondary > m) m = pt.secondary;
    }
    return Math.max(4, Math.ceil(m * 1.15));
  }, [series]);

  const points = useMemo(() => {
    if (series.length === 0) return [];
    const stepX = series.length === 1 ? 0 : plotW / (series.length - 1);
    return series.map((pt, i) => {
      const x = series.length === 1 ? padL + plotW / 2 : padL + i * stepX;
      const y1 = padT + plotH - (pt.primary / maxVal) * plotH;
      const y2 = padT + plotH - (pt.secondary / maxVal) * plotH;
      return { ...pt, x, y1, y2, i };
    });
  }, [series, maxVal, plotW, plotH]);

  const primaryLine = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y1.toFixed(1)}`).join(' ');
  const primaryArea =
    points.length > 0
      ? `${primaryLine} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const secondaryLine = points.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y2.toFixed(1)}`).join(' ');

  const activePoint = hoverIdx !== null ? points[hoverIdx] : points[points.length - 1];
  const gridTicks = [0, 0.5, 1].map((t) => ({
    y: padT + plotH * (1 - t),
    val: Math.round(maxVal * t),
  }));

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
        <div className="min-w-0">
          <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">{title}</h4>
          <p className="text-xs text-[#939fae]">{subtitle}</p>
        </div>
        {activePoint && (
          <div className="flex flex-wrap items-center gap-2.5 font-mono text-[11px] tabular-nums sm:gap-3 sm:text-xs">
            <span className="text-[#cbd5e1]">{activePoint.label}</span>
            <span className="text-[#eab867]">
              {primaryName}: {activePoint.primary}
            </span>
            <span className="text-[#70c7c4]">
              {secondaryName}: {activePoint.secondary}
            </span>
          </div>
        )}
      </div>

      {points.length === 0 ? (
        <div className="mt-3 flex h-36 items-center justify-center border border-[#161f2b] bg-[#080c12] px-4 text-center font-mono text-xs text-[#939fae] sm:h-44">
          {emptyLabel}
        </div>
      ) : (
        <div className="mt-2.5">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="h-40 w-full overflow-visible touch-manipulation sm:h-48 lg:h-52"
            role="img"
            aria-label={title}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <defs>
              <linearGradient id="s86TelemetryAmberFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#d99b43" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#d99b43" stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {gridTicks.map((g, idx) => (
              <g key={idx}>
                <line
                  x1={padL}
                  y1={g.y}
                  x2={width - padR}
                  y2={g.y}
                  stroke="#1c2635"
                  strokeDasharray={idx === 0 ? undefined : '3 4'}
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={g.y + 3}
                  textAnchor="end"
                  fill="#8f9cab"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {g.val}
                </text>
              </g>
            ))}

            {points.map((p) => {
              const barH = Math.max(0, padT + plotH - p.y2);
              return (
                <rect
                  key={`bar-${p.i}`}
                  x={p.x - 5}
                  y={p.y2}
                  width={10}
                  height={barH}
                  fill="#5ba4a4"
                  fillOpacity={hoverIdx === p.i ? 0.55 : 0.25}
                />
              );
            })}

            {points.length > 1 && (
              <>
                <path d={primaryArea} fill="url(#s86TelemetryAmberFill)" />
                <path d={primaryLine} fill="none" stroke="#e5a94c" strokeWidth="2.2" strokeLinejoin="round" />
                <path d={secondaryLine} fill="none" stroke="#70c7c4" strokeWidth="1.4" strokeDasharray="4 3" />
              </>
            )}

            {points.map((p) => {
              const active = hoverIdx === p.i;
              const hitW = Math.max(18, plotW / Math.max(1, points.length));
              return (
                <g key={`pt-${p.i}`}>
                  {active && (
                    <line
                      x1={p.x}
                      y1={padT}
                      x2={p.x}
                      y2={padT + plotH}
                      stroke="#39495e"
                      strokeWidth="1"
                    />
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y1}
                    r={active ? 4.5 : 2.8}
                    fill={active ? '#fff3d6' : '#e5a94c'}
                    stroke="#0b1017"
                    strokeWidth="1.5"
                  />
                  <circle
                    cx={p.x}
                    cy={p.y2}
                    r={active ? 4 : 2.2}
                    fill="#70c7c4"
                    stroke="#0b1017"
                    strokeWidth="1.2"
                  />
                  <rect
                    x={p.x - hitW / 2}
                    y={padT}
                    width={hitW}
                    height={plotH + padB}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoverIdx(p.i)}
                    onClick={() => setHoverIdx(p.i)}
                  />
                </g>
              );
            })}

            {points.map((p) => {
              const step = Math.max(1, Math.ceil(points.length / 6));
              if (p.i % step !== 0 && p.i !== points.length - 1) return null;
              return (
                <text
                  key={`lbl-${p.i}`}
                  x={p.x}
                  y={height - 6}
                  textAnchor="middle"
                  fill={hoverIdx === p.i ? '#f0f4f8' : '#8f9cab'}
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {p.label}
                </text>
              );
            })}
          </svg>

          <div className="mt-2 flex flex-wrap items-center gap-4 border-t border-[#161f2b] pt-2 font-mono text-[11px] text-[#9aa7b8] sm:gap-5">
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-4 bg-[#e5a94c]" />
              {primaryName}
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="inline-block h-2 w-4 bg-[#5ba4a4]" />
              {secondaryName}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================= 2. 15-EPISODE PROGRESSION FUNNEL ========================= */
export function EpisodeFunnelMatrix({
  episodeStarts,
  puzzlesSolved,
}: {
  episodeStarts: Record<string, number>;
  puzzlesSolved: Record<string, number>;
}) {
  const [seasonFilter, setSeasonFilter] = useState<'all' | 1 | 2 | 3>('all');

  const rows = useMemo(() => {
    return EPISODES.filter((ep) => seasonFilter === 'all' || ep.season === seasonFilter).map((ep) => {
      const starts = episodeStarts[ep.id] ?? 0;
      const solvesDirect = puzzlesSolved[ep.puzzle.id] ?? 0;
      const solvesSkip = puzzlesSolved[`${ep.puzzle.id}_skip`] ?? 0;
      const solves = solvesDirect + solvesSkip;
      return {
        id: ep.id,
        code: ep.code,
        title: ep.title,
        year: ep.year,
        season: ep.season,
        starts,
        solves,
      };
    });
  }, [episodeStarts, puzzlesSolved, seasonFilter]);

  const maxCount = useMemo(
    () => Math.max(1, ...rows.map((r) => Math.max(r.starts, r.solves))),
    [rows],
  );

  const totalStarts = rows.reduce((sum, r) => sum + r.starts, 0);

  return (
    <div className="flex flex-col border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
            Episode Progression &amp; Puzzle Funnel
          </h4>
          <p className="text-xs text-[#939fae]">
            Starts vs. solved mysteries across all 15 episodes
          </p>
        </div>
        <div className="flex w-full flex-nowrap items-center gap-1 overflow-x-auto cockpit-scroll border border-[#1f2b3a] bg-[#070b11] p-1 sm:w-auto">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 1, label: 'S1 · 1986' },
              { id: 2, label: 'S2 · Fold' },
              { id: 3, label: 'S3 · Origin' },
            ] as const
          ).map((opt) => (
            <button
              key={String(opt.id)}
              type="button"
              onClick={() => setSeasonFilter(opt.id)}
              className={`inline-flex min-h-[40px] flex-1 items-center justify-center whitespace-nowrap shrink-0 px-3 font-mono text-[11px] transition-colors touch-manipulation sm:min-h-[30px] sm:flex-initial sm:px-2.5 ${
                seasonFilter === opt.id
                  ? 'bg-[#d99b43] font-semibold text-[#07090d]'
                  : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {totalStarts === 0 && rows.every((r) => r.solves === 0) ? (
        <div className="mt-3.5 flex h-40 items-center justify-center border border-[#161f2b] bg-[#080c12] px-4 text-center font-mono text-xs text-[#939fae] sm:h-48">
          Episode telemetry will populate as visitors begin Season 1–3 chapters.
        </div>
      ) : (
        <div className="mt-3.5 max-h-[340px] space-y-2.5 overflow-y-auto cockpit-scroll pr-1">
          {rows.map((r) => {
            const startPct = Math.round((r.starts / maxCount) * 100);
            const solvePct = Math.round((r.solves / maxCount) * 100);
            return (
              <div
                key={r.id}
                className="grid grid-cols-[minmax(108px,43%)_1fr_48px] items-center gap-2 text-xs sm:grid-cols-[minmax(160px,220px)_1fr_64px] sm:gap-3"
              >
                <div className="flex min-w-0 items-center">
                  <span className="shrink-0 font-mono text-[11px] text-[#eab867]">{r.code}</span>
                  <span className="mx-1.5 shrink-0 text-[#59687a]">·</span>
                  <span className="truncate text-[#e2e8f0]" title={r.title}>
                    {r.title}
                  </span>
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="h-2 w-full bg-[#131b26]">
                    <div
                      className="h-full bg-[#d99b43] transition-[width] duration-300"
                      style={{ width: `${Math.max(r.starts > 0 ? 4 : 0, startPct)}%` }}
                    />
                  </div>
                  <div className="h-1.5 w-full bg-[#101720]">
                    <div
                      className="h-full bg-[#5ba4a4] transition-[width] duration-300"
                      style={{ width: `${Math.max(r.solves > 0 ? 4 : 0, solvePct)}%` }}
                    />
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] tabular-nums">
                  <span className="text-[#eab867]">{r.starts}</span>
                  <span className="mx-1 text-[#59687a]">/</span>
                  <span className="text-[#70c7c4]">{r.solves}</span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#161f2b] pt-2.5 font-mono text-[11px] text-[#9aa7b8]">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2 w-3 bg-[#d99b43]" />
            Episode starts
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-block h-2 w-3 bg-[#5ba4a4]" />
            Puzzles solved
          </span>
        </div>
        <span className="tabular-nums">{totalStarts} starts shown</span>
      </div>
    </div>
  );
}

/* ========================= 3. DONUT RING GAUGE ========================= */
const SEGMENT_COLORS = ['#d99b43', '#5ba4a4', '#eab867', '#7aa2d4', '#b77fb3', '#8ca0b3'];

export function DonutDistributionChart({
  title,
  items,
  emptyLabel,
  centerLabel,
  labelResolver,
}: {
  title: string;
  items: [string, number][];
  emptyLabel: string;
  centerLabel: string;
  labelResolver?: (key: string) => string;
}) {
  const [activeKey, setActiveKey] = useState<string | null>(null);

  const total = useMemo(() => items.reduce((sum, [, v]) => sum + v, 0), [items]);
  const radius = 50;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    if (total === 0) return [];
    let offset = 0;
    return items.map(([key, value], idx) => {
      const frac = value / total;
      const arcLen = Math.max(0, frac * circumference - (items.length > 1 ? 2.5 : 0));
      const dashOffset = -offset;
      offset += frac * circumference;
      return {
        key,
        label: labelResolver ? labelResolver(key) : key,
        value,
        pct: Math.round(frac * 100),
        color: SEGMENT_COLORS[idx % SEGMENT_COLORS.length],
        arcLen,
        dashOffset,
      };
    });
  }, [items, total, circumference, labelResolver]);

  const focused = segments.find((s) => s.key === activeKey);

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">{title}</h4>

      {total === 0 ? (
        <div className="mt-3.5 flex h-32 items-center justify-center border border-[#161f2b] bg-[#080c12] px-4 text-center font-mono text-xs text-[#939fae] sm:h-36">
          {emptyLabel}
        </div>
      ) : (
        <div className="mt-3.5 flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-5">
          <div className="relative h-32 w-32 shrink-0 sm:h-36 sm:w-36">
            <svg viewBox="0 0 130 130" className="h-full w-full -rotate-90" role="img" aria-label={title}>
              <circle cx="65" cy="65" r={radius} fill="none" stroke="#151f2c" strokeWidth="14" />
              {segments.map((seg) => (
                <circle
                  key={seg.key}
                  cx="65"
                  cy="65"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={activeKey === seg.key ? 17 : 14}
                  strokeDasharray={`${seg.arcLen} ${circumference}`}
                  strokeDashoffset={seg.dashOffset}
                  className="cursor-pointer transition-all duration-150"
                  onMouseEnter={() => setActiveKey(seg.key)}
                  onClick={() => setActiveKey((prev) => (prev === seg.key ? null : seg.key))}
                  onMouseLeave={() => setActiveKey(null)}
                />
              ))}
            </svg>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <strong className="font-mono text-lg font-semibold tabular-nums text-[#f0f4f8] sm:text-xl">
                {focused ? focused.value : total}
              </strong>
              <span className="max-w-[78px] truncate font-mono text-[10px] text-[#9aa7b8]">
                {focused ? `${focused.pct}%` : centerLabel}
              </span>
            </div>
          </div>

          <div className="w-full min-w-0 flex-1 space-y-1">
            {segments.map((seg) => (
              <button
                key={seg.key}
                type="button"
                onMouseEnter={() => setActiveKey(seg.key)}
                onClick={() => setActiveKey((prev) => (prev === seg.key ? null : seg.key))}
                onMouseLeave={() => setActiveKey(null)}
                className={`flex min-h-[40px] w-full items-center justify-between gap-2 border-b border-[#161f2b] py-1.5 text-left text-xs transition-colors touch-manipulation sm:min-h-[32px] ${
                  activeKey === seg.key ? 'text-[#f0f4f8]' : 'text-[#dce3ec]'
                }`}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate">{seg.label}</span>
                </span>
                <span className="shrink-0 font-mono tabular-nums text-[#9aa7b8]">
                  <strong className="text-[#f0f4f8]">{seg.value}</strong> · {seg.pct}%
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* ========================= 4. PROPORTIONAL BAR LIST ========================= */
export function HorizontalBarBreakdown({
  title,
  subtitle,
  items,
  accentColor = '#d99b43',
  emptyLabel,
  labelResolver,
}: {
  title: string;
  subtitle?: string;
  items: [string, number][];
  accentColor?: string;
  emptyLabel: string;
  labelResolver?: (key: string) => string;
}) {
  const maxVal = useMemo(() => Math.max(1, ...items.map(([, v]) => v)), [items]);
  const total = useMemo(() => items.reduce((s, [, v]) => s + v, 0), [items]);

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">{title}</h4>
      {subtitle && <p className="text-xs text-[#939fae]">{subtitle}</p>}

      {items.length === 0 ? (
        <div className="mt-3.5 flex h-28 items-center justify-center border border-[#161f2b] bg-[#080c12] px-4 text-center font-mono text-xs text-[#939fae] sm:h-32">
          {emptyLabel}
        </div>
      ) : (
        <div className="mt-3.5 space-y-2.5">
          {items.map(([key, count]) => {
            const w = Math.max(6, Math.round((count / maxVal) * 100));
            const share = total > 0 ? Math.round((count / total) * 100) : 0;
            const label = labelResolver ? labelResolver(key) : key;
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-[#e2e8f0]" title={label}>
                    {label}
                  </span>
                  <span className="shrink-0 font-mono tabular-nums text-[#9aa7b8]">
                    <strong className="text-[#f0f4f8]">{count}</strong> · {share}%
                  </span>
                </div>
                <div className="h-1.5 w-full bg-[#131b26]">
                  <div
                    className="h-full transition-[width] duration-300"
                    style={{ width: `${w}%`, backgroundColor: accentColor }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function resolveEndingTitle(endingId: string): string {
  const found = ENDINGS.find((e) => e.id === endingId);
  return found ? `${found.code} · ${found.title}` : endingId;
}

export function resolvePuzzleTitle(puzzleSlug: string): string {
  const skipped = puzzleSlug.endsWith('_skip');
  const cleanId = skipped ? puzzleSlug.slice(0, -5) : puzzleSlug;
  const ep = EPISODES.find((e) => e.puzzle.id === cleanId);
  if (!ep) return puzzleSlug;
  return `${ep.code} · ${ep.puzzle.title}${skipped ? ' (Assist)' : ''}`;
}
