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

export interface HourlyActivitySlot {
  hourKey: string;
  label: string;
  sessions: number;
  events: number;
  puzzles: number;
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

  const primaryLine = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y1.toFixed(1)}`)
    .join(' ');
  const primaryArea =
    points.length > 0
      ? `${primaryLine} L ${points[points.length - 1].x.toFixed(1)} ${(padT + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padT + plotH).toFixed(1)} Z`
      : '';
  const secondaryLine = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y2.toFixed(1)}`)
    .join(' ');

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
              const barW = Math.max(2, Math.min(8, Math.floor((plotW / Math.max(1, points.length)) * 0.48)));
              return (
                <rect
                  key={`bar-${p.i}`}
                  x={p.x - barW / 2}
                  y={p.y2}
                  width={barW}
                  height={barH}
                  fill="#5ba4a4"
                  fillOpacity={hoverIdx === p.i ? 0.6 : 0.24}
                />
              );
            })}

            {points.length > 1 && (
              <>
                <path d={primaryArea} fill="url(#s86TelemetryAmberFill)" />
                <path
                  d={primaryLine}
                  fill="none"
                  stroke="#e5a94c"
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                />
                <path
                  d={secondaryLine}
                  fill="none"
                  stroke="#70c7c4"
                  strokeWidth="1.4"
                  strokeDasharray="4 3"
                />
              </>
            )}

            {points.map((p) => {
              const active = hoverIdx === p.i;
              const hitW = Math.max(16, plotW / Math.max(1, points.length));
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
                    r={active ? 4.5 : 2.6}
                    fill={active ? '#fff3d6' : '#e5a94c'}
                    stroke="#0b1017"
                    strokeWidth="1.4"
                  />
                  <circle
                    cx={p.x}
                    cy={p.y2}
                    r={active ? 4 : 2.1}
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
              const step = Math.max(1, Math.ceil(points.length / 8));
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

/* ========================= 2. 15-EPISODE PROGRESSION & RETENTION FUNNEL ========================= */
export function EpisodeFunnelMatrix({
  episodeStarts,
  puzzlesSolved,
}: {
  episodeStarts: Record<string, number>;
  puzzlesSolved: Record<string, number>;
}) {
  const [seasonFilter, setSeasonFilter] = useState<'all' | 1 | 2 | 3>('all');

  const rows = useMemo(() => {
    const baseS1E1 = Math.max(1, episodeStarts.s1e1 ?? 0);
    return EPISODES.filter((ep) => seasonFilter === 'all' || ep.season === seasonFilter).map(
      (ep) => {
        const starts = episodeStarts[ep.id] ?? 0;
        const solvesDirect = puzzlesSolved[ep.puzzle.id] ?? 0;
        const solvesSkip = puzzlesSolved[`${ep.puzzle.id}_skip`] ?? 0;
        const solves = solvesDirect + solvesSkip;
        const conversionPct = starts > 0 ? Math.min(100, Math.round((solves / starts) * 100)) : 0;
        const retentionVsEp1 =
          episodeStarts.s1e1 && episodeStarts.s1e1 > 0
            ? Math.min(100, Math.round((starts / baseS1E1) * 100))
            : null;
        return {
          id: ep.id,
          code: ep.code,
          title: ep.title,
          year: ep.year,
          season: ep.season,
          starts,
          solvesDirect,
          solvesSkip,
          solves,
          conversionPct,
          retentionVsEp1,
        };
      }
    );
  }, [episodeStarts, puzzlesSolved, seasonFilter]);

  const maxCount = useMemo(
    () => Math.max(1, ...rows.map((r) => Math.max(r.starts, r.solves))),
    [rows]
  );

  const totalStarts = rows.reduce((sum, r) => sum + r.starts, 0);
  const totalSolves = rows.reduce((sum, r) => sum + r.solves, 0);

  return (
    <div className="flex flex-col border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-0">
          <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
            Episode Progression &amp; Solve Conversion
          </h4>
          <p className="text-xs text-[#939fae]">
            Episode starts vs. direct &amp; assisted puzzle completions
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
        <div className="mt-3.5 max-h-[360px] space-y-2.5 overflow-y-auto cockpit-scroll pr-1">
          {rows.map((r) => {
            const startPct = Math.round((r.starts / maxCount) * 100);
            const directPct = Math.round((r.solvesDirect / maxCount) * 100);
            const skipPct = Math.round((r.solvesSkip / maxCount) * 100);
            return (
              <div
                key={r.id}
                className="grid grid-cols-[minmax(108px,40%)_1fr_76px] items-center gap-2 text-xs sm:grid-cols-[minmax(160px,215px)_1fr_100px] sm:gap-3"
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
                  <div className="flex h-1.5 w-full bg-[#101720]">
                    <div
                      className="h-full bg-[#5ba4a4] transition-[width] duration-300"
                      style={{ width: `${Math.max(r.solvesDirect > 0 ? 3 : 0, directPct)}%` }}
                    />
                    {r.solvesSkip > 0 && (
                      <div
                        className="h-full bg-[#c98456] transition-[width] duration-300"
                        style={{ width: `${Math.max(2, skipPct)}%` }}
                      />
                    )}
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] tabular-nums">
                  <span className="text-[#eab867]">{r.starts}</span>
                  <span className="mx-0.5 text-[#59687a]">/</span>
                  <span className="text-[#70c7c4]">{r.solves}</span>
                  <span className="ml-1 hidden text-[10px] text-[#8f9cab] sm:inline">
                    ({r.conversionPct}%)
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#161f2b] pt-2.5 font-mono text-[11px] text-[#9aa7b8]">
        <div className="flex flex-wrap items-center gap-3.5">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-3 bg-[#d99b43]" />
            Starts
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-3 bg-[#5ba4a4]" />
            Direct Solves
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2 w-3 bg-[#c98456]" />
            Assisted
          </span>
        </div>
        <span className="tabular-nums">
          {totalStarts} starts · {totalSolves} solves
        </span>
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
  initialVisibleCount = 10,
}: {
  title: string;
  subtitle?: string;
  items: [string, number][];
  accentColor?: string;
  emptyLabel: string;
  labelResolver?: (key: string) => string;
  initialVisibleCount?: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const maxVal = useMemo(() => Math.max(1, ...items.map(([, v]) => v)), [items]);
  const total = useMemo(() => items.reduce((s, [, v]) => s + v, 0), [items]);
  const visibleItems = expanded ? items : items.slice(0, initialVisibleCount);
  const hiddenCount = Math.max(0, items.length - visibleItems.length);

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">{title}</h4>
          {subtitle && <p className="text-xs text-[#939fae]">{subtitle}</p>}
        </div>
        {items.length > initialVisibleCount && (
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="shrink-0 border border-[#243244] bg-[#070b11] px-2 py-0.5 font-mono text-[10px] text-[#70c7c4] transition-colors hover:border-[#5ce1d4] hover:text-[#f0f4f8]"
          >
            {expanded ? `Top ${initialVisibleCount}` : `All (${items.length})`}
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-3.5 flex h-28 items-center justify-center border border-[#161f2b] bg-[#080c12] px-4 text-center font-mono text-xs text-[#939fae] sm:h-32">
          {emptyLabel}
        </div>
      ) : (
        <div className={`mt-3.5 space-y-2.5 ${expanded ? 'max-h-72 overflow-y-auto pr-1 cockpit-scroll' : ''}`}>
          {visibleItems.map(([key, count]) => {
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
          {!expanded && hiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setExpanded(true)}
              className="w-full border border-[#1c2635] bg-[#080d14] py-1.5 font-mono text-[10px] text-[#9aa7b8] transition-colors hover:border-[#5ba4a4] hover:text-[#70c7c4]"
            >
              Show {hiddenCount} more recorded {hiddenCount === 1 ? 'entry' : 'entries'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ========================= 5. GA4 DUAL COHORT & SOLVE QUALITY SPLIT ========================= */
export function CohortQualitySplitCard({
  newVisitors,
  returningVisitors,
  directSolves,
  assistSolves,
  engagedRatePct,
  bounceRatePct,
}: {
  newVisitors: number;
  returningVisitors: number;
  directSolves: number;
  assistSolves: number;
  engagedRatePct: number;
  bounceRatePct: number;
}) {
  const totalVis = Math.max(1, newVisitors + returningVisitors);
  const newPct = newVisitors + returningVisitors > 0 ? Math.round((newVisitors / totalVis) * 100) : 100;
  const retPct = newVisitors + returningVisitors > 0 ? 100 - newPct : 0;

  const totalSolves = Math.max(1, directSolves + assistSolves);
  const dirPct = directSolves + assistSolves > 0 ? Math.round((directSolves / totalSolves) * 100) : 100;
  const astPct = directSolves + assistSolves > 0 ? 100 - dirPct : 0;

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
        Audience Retention &amp; Solve Quality
      </h4>
      <p className="text-xs text-[#939fae]">
        Cohort return rate, session engagement quality, and unassisted puzzle solves
      </p>

      <div className="mt-4 space-y-4">
        {/* New vs Returning Visitors */}
        <div>
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-[#cbd5e1]">New vs Returning Players</span>
            <span className="tabular-nums text-[#9aa7b8]">
              <strong className="text-[#eab867]">{newVisitors}</strong> new ·{' '}
              <strong className="text-[#70c7c4]">{returningVisitors}</strong> returning
            </span>
          </div>
          <div className="mt-1.5 flex h-2.5 w-full overflow-hidden bg-[#131b26]">
            <div className="h-full bg-[#d99b43] transition-[width]" style={{ width: `${newPct}%` }} />
            <div className="h-full bg-[#5ba4a4] transition-[width]" style={{ width: `${retPct}%` }} />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-[#7e8e9f]">
            <span>New {newPct}%</span>
            <span>Returning {retPct}%</span>
          </div>
        </div>

        {/* Engaged vs Bounced Sessions */}
        <div>
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-[#cbd5e1]">Session Engagement vs Bounce</span>
            <span className="tabular-nums text-[#9aa7b8]">
              <strong className="text-[#77c294]">{engagedRatePct}%</strong> engaged ·{' '}
              <strong className="text-[#e07b6b]">{bounceRatePct}%</strong> bounce
            </span>
          </div>
          <div className="mt-1.5 flex h-2.5 w-full overflow-hidden bg-[#131b26]">
            <div
              className="h-full bg-[#59a87a] transition-[width]"
              style={{ width: `${Math.min(100, engagedRatePct)}%` }}
            />
            <div
              className="h-full bg-[#c75a4a] transition-[width]"
              style={{ width: `${Math.min(100 - engagedRatePct, bounceRatePct)}%` }}
            />
          </div>
        </div>

        {/* Direct Solve vs Assisted Solve */}
        <div>
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="text-[#cbd5e1]">Puzzle Mastery Split</span>
            <span className="tabular-nums text-[#9aa7b8]">
              <strong className="text-[#70c7c4]">{directSolves}</strong> direct ·{' '}
              <strong className="text-[#c98456]">{assistSolves}</strong> assist
            </span>
          </div>
          <div className="mt-1.5 flex h-2.5 w-full overflow-hidden bg-[#131b26]">
            <div className="h-full bg-[#5ba4a4] transition-[width]" style={{ width: `${dirPct}%` }} />
            <div className="h-full bg-[#c98456] transition-[width]" style={{ width: `${astPct}%` }} />
          </div>
          <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-[#7e8e9f]">
            <span>Direct {dirPct}%</span>
            <span>Guided/Skipped {astPct}%</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ========================= 6. 24-HOUR PEAK ACTIVITY HEAT STRIP ========================= */
export function HourlyHeatmapStrip({
  slots,
  title = '24-Hour Signal Traffic Intensity',
  subtitle = 'UTC hourly event volume & puzzle completions',
}: {
  slots: HourlyActivitySlot[];
  title?: string;
  subtitle?: string;
}) {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const maxEvents = useMemo(() => Math.max(1, ...slots.map((s) => s.events)), [slots]);
  const peakSlot = useMemo(() => {
    let best: HourlyActivitySlot | null = null;
    for (const s of slots) {
      if (!best || s.events > best.events) best = s;
    }
    return best;
  }, [slots]);

  const focused = selectedIdx !== null ? slots[selectedIdx] : peakSlot;

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">{title}</h4>
          <p className="text-xs text-[#939fae]">{subtitle}</p>
        </div>
        {focused && (
          <div className="font-mono text-[11px] tabular-nums text-[#cbd5e1]">
            <span className="text-[#eab867]">{focused.label} UTC</span> · {focused.events} events ·{' '}
            {focused.sessions} sessions · {focused.puzzles} solves
          </div>
        )}
      </div>

      <div className="mt-3.5 grid grid-cols-6 gap-1 sm:grid-cols-12 lg:grid-cols-[repeat(24,minmax(0,1fr))]">
        {slots.map((slot, idx) => {
          const ratio = slot.events / maxEvents;
          const bg =
            slot.events === 0
              ? 'bg-[#101722] border-[#192230]'
              : ratio > 0.72
              ? 'bg-[#d99b43] border-[#f4c77b] text-[#07090d]'
              : ratio > 0.4
              ? 'bg-[#8f682d] border-[#c88d3a]'
              : 'bg-[#21464b] border-[#387478]';
          const active = selectedIdx === idx;
          return (
            <button
              key={slot.hourKey || idx}
              type="button"
              onMouseEnter={() => setSelectedIdx(idx)}
              onClick={() => setSelectedIdx((cur) => (cur === idx ? null : idx))}
              title={`${slot.label} UTC: ${slot.events} events, ${slot.sessions} sessions`}
              className={`flex h-9 flex-col items-center justify-end border p-0.5 font-mono text-[9px] tabular-nums transition-transform ${bg} ${
                active ? 'ring-1 ring-[#f8fafc]' : ''
              }`}
            >
              <span className={ratio > 0.72 ? 'text-[#07090d] font-bold' : 'text-[#cbd5e1]'}>
                {slot.label.slice(0, 2)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ========================= 7. GA4 MACRO CONVERSION FUNNEL ========================= */
export interface FunnelStepMetric {
  id: string;
  label: string;
  count: number;
  note?: string;
}

export function CampaignFunnelExploration({
  steps,
}: {
  steps: FunnelStepMetric[];
}) {
  const top = Math.max(1, steps[0]?.count ?? 1);

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
            Campaign Conversion Funnel
          </h4>
          <p className="text-xs text-[#939fae]">
            Step-by-step player progression from initial arrival through Season 3 finale
          </p>
        </div>
        <span className="font-mono text-xs tabular-nums text-[#70c7c4]">
          {steps.length > 1 && steps[0].count > 0
            ? `${Math.round((steps[steps.length - 1].count / top) * 1000) / 10}% overall completion`
            : '0% completion'}
        </span>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        {steps.map((step, idx) => {
          const pctOfStart = steps[0]?.count > 0 ? Math.min(100, Math.round((step.count / top) * 100)) : 0;
          const prevCount = idx > 0 ? steps[idx - 1].count : step.count;
          const stepRate =
            idx === 0
              ? 100
              : prevCount > 0
              ? Math.min(100, Math.round((step.count / prevCount) * 100))
              : 0;

          return (
            <div
              key={step.id}
              className="flex flex-col justify-between border border-[#1a2433] bg-[#080d14] p-3"
            >
              <div>
                <div className="flex items-center justify-between font-mono text-[10px] text-[#7e8e9f]">
                  <span>STEP 0{idx + 1}</span>
                  <span className={idx > 0 ? 'text-[#70c7c4]' : 'text-[#eab867]'}>
                    {idx === 0 ? 'ENTRY' : `${stepRate}% step`}
                  </span>
                </div>
                <div className="mt-1 font-mono text-xs font-medium text-[#e2e8f0]">{step.label}</div>
              </div>
              <div className="mt-3">
                <div className="flex items-baseline justify-between font-mono">
                  <strong className="text-xl font-semibold tabular-nums text-[#f8fafc]">
                    {step.count}
                  </strong>
                  <span className="text-[11px] tabular-nums text-[#eab867]">{pctOfStart}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-[#131b26]">
                  <div
                    className="h-full bg-[#d99b43] transition-[width] duration-300"
                    style={{ width: `${Math.max(step.count > 0 ? 6 : 0, pctOfStart)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export interface FunnelMetricsBucket {
  landingViewed: number;
  heroPreview: number;
  instantPlay: number;
  setupOpened: number;
  episode1Started: number;
  firstHotspot: number;
  puzzle1Solved: number;
  episode2Started: number;
}

export interface AcquisitionFunnelData {
  all: FunnelMetricsBucket;
  byChannel: {
    shared: FunnelMetricsBucket;
    direct: FunnelMetricsBucket;
    socialOrReferral: FunnelMetricsBucket;
  };
  byDevice: {
    mobile: FunnelMetricsBucket;
    desktop: FunnelMetricsBucket;
    tablet: FunnelMetricsBucket;
  };
}

export function HomepageAcquisitionFunnel({
  funnel,
}: {
  funnel: AcquisitionFunnelData | null | undefined;
}) {
  const [segment, setSegment] = useState<'all' | 'shared' | 'direct' | 'mobile' | 'desktop'>('all');

  const bucket = useMemo<FunnelMetricsBucket>(() => {
    if (!funnel) {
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
    switch (segment) {
      case 'shared':
        return funnel.byChannel.shared;
      case 'direct':
        return funnel.byChannel.direct;
      case 'mobile':
        return funnel.byDevice.mobile;
      case 'desktop':
        return funnel.byDevice.desktop;
      case 'all':
      default:
        return funnel.all;
    }
  }, [funnel, segment]);

  const e1StartsTotal = Math.max(
    bucket.episode1Started,
    bucket.instantPlay
  );
  const entryTop = Math.max(1, bucket.landingViewed, e1StartsTotal);

  const stages = [
    { id: 'landing', label: 'Landing Viewed', count: bucket.landingViewed },
    { id: 'preview', label: '86.6 FM Preview', count: bucket.heroPreview },
    { id: 'e1', label: 'E1 Started', count: e1StartsTotal },
    { id: 'hotspot', label: '1st Lead Inspected', count: bucket.firstHotspot },
    { id: 'puzzle1', label: 'E1 Cipher Solved', count: bucket.puzzle1Solved },
    { id: 'ep2', label: 'Episode 2+ Reached', count: bucket.episode2Started },
  ];

  const leadToPlayPct =
    bucket.landingViewed > 0
      ? Math.min(100, Math.round((e1StartsTotal / bucket.landingViewed) * 1000) / 10)
      : 0;
  const totalEntrySplit = Math.max(1, bucket.instantPlay + bucket.setupOpened);
  const instantPct =
    bucket.instantPlay + bucket.setupOpened > 0
      ? Math.round((bucket.instantPlay / totalEntrySplit) * 100)
      : 0;
  const setupPct =
    bucket.instantPlay + bucket.setupOpened > 0 ? 100 - instantPct : 0;

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h4 className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
            Homepage-to-Play Acquisition Funnel
          </h4>
          <p className="text-xs text-[#939fae]">
            Landing visits, 86.6 FM preview auditions, Episode 1 starts, and Episode 2 retention
          </p>
        </div>

        <div className="flex flex-nowrap items-center gap-1 overflow-x-auto cockpit-scroll border border-[#1f2b3a] bg-[#070b11] p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'shared', label: 'Shared Links' },
              { id: 'direct', label: 'Direct' },
              { id: 'mobile', label: 'Mobile' },
              { id: 'desktop', label: 'Desktop' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSegment(opt.id)}
              className={`inline-flex min-h-[40px] items-center justify-center whitespace-nowrap shrink-0 px-3 font-mono text-[11px] transition-colors touch-manipulation sm:min-h-[30px] sm:px-2.5 ${
                segment === opt.id
                  ? 'bg-[#5ba4a4] font-semibold text-[#07090d]'
                  : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3.5 grid gap-2 sm:grid-cols-2 lg:grid-cols-6">
        {stages.map((stage, idx) => {
          const pctOfTop =
            bucket.landingViewed > 0 || e1StartsTotal > 0
              ? Math.min(100, Math.round((stage.count / entryTop) * 100))
              : 0;
          const prevCount = idx > 0 ? stages[idx - 1].count : stage.count;
          const stepConv =
            idx === 0
              ? 100
              : prevCount > 0
              ? Math.min(100, Math.round((stage.count / prevCount) * 100))
              : 0;

          return (
            <div
              key={stage.id}
              className="flex flex-col justify-between border border-[#1a2433] bg-[#080d14] p-3"
            >
              <div>
                <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-[#7e8e9f]">
                  <span>STAGE 0{idx + 1}</span>
                  <span className={idx > 0 ? 'text-[#70c7c4]' : 'text-[#eab867]'}>
                    {idx === 0 ? 'TOP' : `${stepConv}% step`}
                  </span>
                </div>
                <div className="mt-1 font-mono text-xs font-medium text-[#e2e8f0]">
                  {stage.label}
                </div>
              </div>
              <div className="mt-3">
                <div className="flex items-baseline justify-between font-mono">
                  <strong className="text-xl font-semibold tabular-nums text-[#f8fafc]">
                    {stage.count}
                  </strong>
                  <span className="text-[11px] tabular-nums text-[#eab867]">{pctOfTop}%</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full bg-[#131b26]">
                  <div
                    className="h-full bg-[#5ba4a4] transition-[width] duration-300"
                    style={{ width: `${Math.max(stage.count > 0 ? 6 : 0, pctOfTop)}%` }}
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Entry Path Split & Lead Conversion Summary */}
      <div className="mt-3.5 grid gap-3 border-t border-[#161f2b] pt-3 sm:grid-cols-2 sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-[#cbd5e1]">Entry Path Split (Instant Play vs. Setup)</span>
            <span className="tabular-nums text-[#9aa7b8]">
              <strong className="text-[#eab867]">{bucket.instantPlay}</strong> instant ·{' '}
              <strong className="text-[#70c7c4]">{bucket.setupOpened}</strong> setup
            </span>
          </div>
          <div className="flex h-2 w-full overflow-hidden bg-[#131b26]">
            <div className="h-full bg-[#d99b43] transition-[width]" style={{ width: `${instantPct}%` }} />
            <div className="h-full bg-[#5ba4a4] transition-[width]" style={{ width: `${setupPct}%` }} />
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs sm:justify-end sm:gap-4">
          <span className="tabular-nums text-[#9aa7b8]">
            Homepage → Play:{' '}
            <strong className="text-[#eab867]">{leadToPlayPct}%</strong>
          </span>
          <span className="tabular-nums text-[#9aa7b8]">
            E1 Solve → E2 Retention:{' '}
            <strong className="text-[#70c7c4]">
              {bucket.puzzle1Solved > 0
                ? `${Math.min(100, Math.round((bucket.episode2Started / bucket.puzzle1Solved) * 100))}%`
                : '—'}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}

export interface GeoConversionItem {
  label: string;
  visits: number;
  plays: number;
  convertPct: number;
}

export interface GeoDimensionSet {
  countries: Record<string, number>;
  regions: Record<string, number>;
  cities: Record<string, number>;
  macroRegions: Record<string, number>;
}

export interface LandingGeoData extends GeoDimensionSet {
  totalLandingVisits: number;
  conversionByRegion: GeoConversionItem[];
  conversionByCountry: GeoConversionItem[];
}

export function LandingGeographyPanel({
  landingGeo,
  allGeo,
}: {
  landingGeo: LandingGeoData;
  allGeo: GeoDimensionSet;
}) {
  const [surfaceScope, setSurfaceScope] = useState<'landing' | 'all'>('all');
  const [geoDimension, setGeoDimension] = useState<'regions' | 'countries' | 'cities' | 'macroRegions'>(
    'regions',
  );
  const [convLevel, setConvLevel] = useState<'region' | 'country'>('region');
  const [showAllLocations, setShowAllLocations] = useState(false);
  const [geoSearch, setGeoSearch] = useState('');

  const activeSet = surfaceScope === 'landing' ? landingGeo : allGeo;
  const activeRecord = activeSet[geoDimension] ?? {};

  const allEntries = useMemo(() => {
    const q = geoSearch.trim().toLowerCase();
    return Object.entries(activeRecord)
      .filter(([label]) => !q || label.toLowerCase().includes(q))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [activeRecord, geoSearch]);
  const barItems = useMemo(
    () => (showAllLocations || geoSearch.trim() ? allEntries : allEntries.slice(0, 12)),
    [allEntries, geoSearch, showAllLocations],
  );
  const maxBar = useMemo(() => Math.max(1, ...barItems.map(([, v]) => v)), [barItems]);
  const totalCount = useMemo(() => allEntries.reduce((s, [, v]) => s + v, 0), [allEntries]);

  const conversionRows =
    convLevel === 'region' ? landingGeo.conversionByRegion : landingGeo.conversionByCountry;

  const uniqueRegionsCount = Object.keys(activeSet.regions ?? {}).length;
  const uniqueCountriesCount = Object.keys(activeSet.countries ?? {}).length;

  return (
    <div className="border border-[#1e2937] bg-[#0b1017] p-3.5 sm:p-4 lg:p-5">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.14em] text-[#5ce1d4]">
            <span>GEOGRAPHIC INTELLIGENCE</span>
            <span aria-hidden="true" className="text-[#39495e]">
              ·
            </span>
            <span className="tabular-nums text-[#eab867]">
              {landingGeo.totalLandingVisits} LANDING VISITS · {uniqueRegionsCount} REGIONS ·{' '}
              {uniqueCountriesCount} COUNTRIES
            </span>
          </div>
          <h4 className="mt-0.5 font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
            Visitor Regions, Locations &amp; Homepage Conversion
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex border border-[#1f2b3a] bg-[#070b11] p-0.5">
            <button
              type="button"
              onClick={() => setSurfaceScope('landing')}
              className={`min-h-[34px] whitespace-nowrap px-2.5 font-mono text-[11px] transition-colors sm:min-h-[28px] ${
                surfaceScope === 'landing'
                  ? 'bg-[#d99b43] font-semibold text-[#07090d]'
                  : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              Landing Page
            </button>
            <button
              type="button"
              onClick={() => setSurfaceScope('all')}
              className={`min-h-[34px] whitespace-nowrap px-2.5 font-mono text-[11px] transition-colors sm:min-h-[28px] ${
                surfaceScope === 'all'
                  ? 'bg-[#5ba4a4] font-semibold text-[#07090d]'
                  : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              All Sessions
            </button>
          </div>

          <div className="flex flex-nowrap overflow-x-auto cockpit-scroll border border-[#1f2b3a] bg-[#070b11] p-0.5">
            {(
              [
                { id: 'regions', label: 'Regions' },
                { id: 'countries', label: 'Countries' },
                { id: 'cities', label: 'Cities' },
                { id: 'macroRegions', label: 'Macro' },
              ] as const
            ).map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => setGeoDimension(d.id)}
                className={`min-h-[34px] whitespace-nowrap shrink-0 px-2.5 font-mono text-[11px] transition-colors sm:min-h-[28px] ${
                  geoDimension === d.id
                    ? 'bg-[#172331] font-semibold text-[#5ce1d4]'
                    : 'text-[#939fae] hover:text-[#f0f4f8]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        {/* Left: Ranked Regions / Countries / Cities / Macro Breakdown */}
        <div className="flex flex-col border border-[#17212e] bg-[#080d14] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#161f2b] pb-2">
            <span className="font-mono text-[11px] font-semibold text-[#e2e8f0]">
              {surfaceScope === 'landing' ? 'Homepage Visits' : 'All Sessions & Beacons'} by{' '}
              {geoDimension === 'regions'
                ? 'State / Region'
                : geoDimension === 'countries'
                ? 'Country'
                : geoDimension === 'cities'
                ? 'City Hub'
                : 'Macro-Region'}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] tabular-nums text-[#8f9cab]">
                {barItems.length < allEntries.length
                  ? `Showing ${barItems.length} of ${allEntries.length} · ${totalCount} located`
                  : `${allEntries.length} hubs · ${totalCount} located`}
              </span>
              {allEntries.length > 12 && !geoSearch.trim() && (
                <button
                  type="button"
                  onClick={() => setShowAllLocations((v) => !v)}
                  className="border border-[#243244] bg-[#070b11] px-2 py-0.5 font-mono text-[10px] text-[#70c7c4] hover:border-[#5ce1d4]"
                >
                  {showAllLocations ? 'Top 12' : `Show All (${allEntries.length})`}
                </button>
              )}
            </div>
          </div>

          <input
            type="text"
            value={geoSearch}
            onChange={(e) => setGeoSearch(e.target.value)}
            placeholder="Search city, region, or country (e.g. Johannesburg)..."
            className="mt-2.5 w-full border border-[#1f2937] bg-[#070b11] px-2.5 py-1.5 font-mono text-[11px] text-[#f0f4f8] placeholder-[#6f7e91] focus:border-[#5ba4a4] focus:outline-none"
          />

          {barItems.length === 0 ? (
            <div className="flex min-h-[160px] flex-col items-center justify-center gap-2.5 px-4 text-center font-mono text-xs text-[#939fae]">
              <span>
                {geoSearch.trim()
                  ? `No recorded locations match "${geoSearch.trim()}".`
                  : surfaceScope === 'landing'
                  ? 'No landing-only location records in this filter yet.'
                  : 'Geographic signals populate as sessions connect with location sharing enabled.'}
              </span>
              {surfaceScope === 'landing' &&
                !geoSearch.trim() &&
                Object.values(allGeo.countries ?? {}).reduce((a, b) => a + b, 0) > 0 && (
                  <button
                    type="button"
                    onClick={() => setSurfaceScope('all')}
                    className="border border-[#5ba4a4]/60 bg-[#0d1f22] px-3 py-1.5 text-[11px] text-[#70c7c4] transition-colors hover:border-[#70c7c4] hover:text-[#f0f4f8]"
                  >
                    Show All Historical Relay Beacons (
                    {Object.values(allGeo.countries ?? {}).reduce((a, b) => a + b, 0)})
                  </button>
                )}
            </div>
          ) : (
            <div
              className={`mt-3 space-y-2.5 ${
                showAllLocations || geoSearch.trim() ? 'max-h-[300px] overflow-y-auto pr-1 cockpit-scroll' : ''
              }`}
            >
              {barItems.map(([label, count]) => {
                const w = Math.max(6, Math.round((count / maxBar) * 100));
                const sharePct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
                return (
                  <div key={label} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate text-[#e2e8f0]" title={label}>
                        {label}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-[#9aa7b8]">
                        <strong className="text-[#f0f4f8]">{count}</strong> · {sharePct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-[#131b26]">
                      <div
                        className="h-full transition-[width] duration-300"
                        style={{
                          width: `${w}%`,
                          backgroundColor: surfaceScope === 'landing' ? '#d99b43' : '#5ba4a4',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              {!showAllLocations && !geoSearch.trim() && allEntries.length > barItems.length && (
                <button
                  type="button"
                  onClick={() => setShowAllLocations(true)}
                  className="w-full border border-[#1c2635] bg-[#070b11] py-1.5 font-mono text-[10px] text-[#70c7c4] transition-colors hover:border-[#5ce1d4]"
                >
                  Show all {allEntries.length} recorded hubs ({allEntries.length - barItems.length} hidden)
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right: Regional Homepage -> Play Conversion Table */}
        <div className="flex flex-col border border-[#17212e] bg-[#080d14] p-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-[#161f2b] pb-2">
            <span className="font-mono text-[11px] font-semibold text-[#e2e8f0]">
              Homepage → Play Conversion
            </span>
            <div className="flex border border-[#1f2b3a] bg-[#06090f] p-0.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => setConvLevel('region')}
                className={`px-2 py-0.5 transition-colors ${
                  convLevel === 'region'
                    ? 'bg-[#1a2636] text-[#eab867]'
                    : 'text-[#8f9cab] hover:text-[#f0f4f8]'
                }`}
              >
                Region
              </button>
              <button
                type="button"
                onClick={() => setConvLevel('country')}
                className={`px-2 py-0.5 transition-colors ${
                  convLevel === 'country'
                    ? 'bg-[#1a2636] text-[#eab867]'
                    : 'text-[#8f9cab] hover:text-[#f0f4f8]'
                }`}
              >
                Country
              </button>
            </div>
          </div>

          {conversionRows.length === 0 ? (
            <div className="flex min-h-[160px] items-center justify-center px-4 text-center font-mono text-xs text-[#939fae]">
              Regional Homepage → Episode 1 conversion rates appear once located landing visits are logged.
            </div>
          ) : (
            <div className="mt-2 max-h-[260px] overflow-auto cockpit-scroll">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-[#161f2b] text-[10px] text-[#8f9cab]">
                    <th className="py-1.5 pr-2 font-normal">
                      {convLevel === 'region' ? 'Region / State' : 'Country'}
                    </th>
                    <th className="py-1.5 px-2 text-right font-normal">Visits</th>
                    <th className="py-1.5 px-2 text-right font-normal">Played</th>
                    <th className="py-1.5 pl-2 text-right font-normal">Conv %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#131b26]">
                  {conversionRows.map((row) => (
                    <tr key={row.label} className="hover:bg-[#0e1520]">
                      <td className="max-w-[160px] truncate py-2 pr-2 text-[#e2e8f0]" title={row.label}>
                        {row.label}
                      </td>
                      <td className="py-2 px-2 text-right text-[#cbd5e1]">{row.visits}</td>
                      <td className="py-2 px-2 text-right text-[#70c7c4]">{row.plays}</td>
                      <td className="py-2 pl-2 text-right font-semibold text-[#eab867]">
                        {row.convertPct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function resolveEpisodeLabel(episodeId: string): string {
  const ep = EPISODES.find((e) => e.id === episodeId);
  return ep ? `${ep.code} · ${ep.title}` : episodeId;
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
