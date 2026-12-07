import { useEffect, useMemo, useRef, useState } from 'react';
import { OscilloscopeCanvas } from './SignalVisualizers';

export type SignalLoaderVariant = 'signal' | 'case' | 'map' | 'arcade';

const ERA_YEARS = [1920, 1953, 1986, 2019] as const;

const VARIANT_PALETTE: Record<
  SignalLoaderVariant,
  { accent: string; secondary: string; code: string; sub: string; freq: string }
> = {
  signal: {
    accent: '#e8ac4e',
    secondary: '#70c7c4',
    code: 'CH 86.6 FM',
    sub: 'DEAD-BAND CARRIER',
    freq: '86.6 FM',
  },
  case: {
    accent: '#e8ac4e',
    secondary: '#70c7c4',
    code: 'ARCHIVE INDEX',
    sub: 'CROSS-ERA EVIDENCE SYNC',
    freq: '86.6 FM',
  },
  map: {
    accent: '#70c7c4',
    secondary: '#e8ac4e',
    code: 'IRON VEIN GRID',
    sub: 'TOPOGRAPHIC SEAM LOCK',
    freq: '33.0 kHz',
  },
  arcade: {
    accent: '#70c7c4',
    secondary: '#e8ac4e',
    code: 'CRT 60 HZ',
    sub: 'PHOSPHOR WARM-UP · BLACKWOOD',
    freq: '88.4 FM',
  },
};

/* Faceted low-poly copper coil / 33-year temporal compass SVG */
function LowPolyCoilReticle({
  accent,
  secondary,
  locked = false,
  sizeClass = 'h-16 w-16',
}: {
  accent: string;
  secondary: string;
  locked?: boolean;
  sizeClass?: string;
}) {
  return (
    <svg
      viewBox="0 0 120 120"
      className={`${sizeClass} shrink-0 overflow-visible`}
      aria-hidden="true"
    >
      {/* Subtle outer calibration ticks (4 eras: 1920/1953/1986/2019) */}
      <g stroke={accent} strokeOpacity="0.45" strokeWidth="1.2">
        <line x1="60" y1="3" x2="60" y2="12" />
        <line x1="117" y1="60" x2="108" y2="60" />
        <line x1="60" y1="117" x2="60" y2="108" />
        <line x1="3" y1="60" x2="12" y2="60" />
      </g>

      {/* Outer rotating octagonal low-poly brass ring */}
      <g className={locked ? '' : 'loader-coil-cw'} style={{ transformOrigin: '60px 60px' }}>
        <polygon
          points="60,12 94,26 108,60 94,94 60,108 26,94 12,60 26,26"
          fill="none"
          stroke={accent}
          strokeOpacity="0.55"
          strokeWidth="1.35"
        />
        <polygon
          points="60,12 94,26 60,22"
          fill={accent}
          fillOpacity="0.22"
        />
        <polygon
          points="60,108 26,94 60,98"
          fill={secondary}
          fillOpacity="0.22"
        />
        <circle cx="60" cy="12" r="2.2" fill={accent} />
        <circle cx="60" cy="108" r="2" fill={secondary} />
      </g>

      {/* Inner counter-rotating faceted triangle/triquetra core */}
      <g className={locked ? '' : 'loader-coil-ccw'} style={{ transformOrigin: '60px 60px' }}>
        <polygon
          points="60,25 90,78 30,78"
          fill={accent}
          fillOpacity="0.06"
          stroke={secondary}
          strokeOpacity="0.7"
          strokeWidth="1.25"
        />
        <polygon
          points="60,95 30,42 90,42"
          fill={secondary}
          fillOpacity="0.05"
          stroke={accent}
          strokeOpacity="0.45"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
      </g>

      {/* Low-poly faceted crystal center */}
      <g>
        <polygon points="60,44 74,60 60,60" fill={accent} fillOpacity={locked ? '0.95' : '0.68'} />
        <polygon points="60,44 46,60 60,60" fill={accent} fillOpacity={locked ? '0.65' : '0.35'} />
        <polygon points="60,76 74,60 60,60" fill={secondary} fillOpacity={locked ? '0.8' : '0.48'} />
        <polygon points="60,76 46,60 60,60" fill="#0d1520" stroke={accent} strokeOpacity="0.6" strokeWidth="0.8" />
        <circle
          cx="60"
          cy="60"
          r={locked ? '3.5' : '2.4'}
          fill="#fff5dd"
          className={locked ? '' : 'animate-pulse'}
        />
      </g>
    </svg>
  );
}

/* ========================= 1. INLINE MODULE / PANEL LOADER ========================= */
export function SignalLoader({
  label = 'TUNING SIGNAL...',
  sublabel,
  variant = 'signal',
}: {
  label?: string;
  sublabel?: string;
  variant?: SignalLoaderVariant;
}) {
  const palette = VARIANT_PALETTE[variant];

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={label}
      className="relative flex min-h-[250px] w-full flex-col items-center justify-center overflow-hidden border border-[#233042] bg-[#080d14] px-5 py-8 shadow-2xl sm:min-h-[310px] sm:px-8"
    >
      {/* Subtle radial glow & moving calibration scan beam */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(circle at 50% 42%, ${palette.accent}18, transparent 62%)`,
        }}
      />
      <div aria-hidden="true" className="loader-scan-beam pointer-events-none absolute inset-x-0 h-14" />

      {/* Architectural corner calibration brackets */}
      <span aria-hidden="true" className="pointer-events-none absolute top-2.5 left-2.5 h-3 w-3 border-t border-l" style={{ borderColor: palette.accent }} />
      <span aria-hidden="true" className="pointer-events-none absolute top-2.5 right-2.5 h-3 w-3 border-t border-r" style={{ borderColor: palette.accent }} />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 left-2.5 h-3 w-3 border-b border-l" style={{ borderColor: palette.secondary }} />
      <span aria-hidden="true" className="pointer-events-none absolute bottom-2.5 right-2.5 h-3 w-3 border-b border-r" style={{ borderColor: palette.secondary }} />

      <div className="relative z-10 flex w-full max-w-sm flex-col items-center gap-4 text-center">
        <LowPolyCoilReticle accent={palette.accent} secondary={palette.secondary} sizeClass="h-16 w-16 sm:h-[72px] sm:w-[72px]" />

        <div className="space-y-1">
          <div className="flex items-center justify-center gap-2 font-mono text-[10px] tracking-[0.22em]" style={{ color: palette.accent }}>
            <span className="inline-block h-1.5 w-1.5 animate-pulse" style={{ backgroundColor: palette.accent }} />
            <span>{palette.code}</span>
            <span className="text-[#4a5a70]">·</span>
            <span className="text-[#93a3b7]">{sublabel ?? palette.sub}</span>
          </div>
          <p className="font-mono text-xs font-medium tracking-[0.18em] text-[#f1f5f9] sm:text-sm">
            {label}
          </p>
        </div>

        {/* Analog FM frequency ruler with sweeping needle */}
        <div className="w-full space-y-1.5">
          <div className="relative h-6 w-full overflow-hidden border border-[#1f2c3d] bg-[#05080d] px-2">
            {/* Ruler ticks */}
            <div className="flex h-full items-end justify-between pb-1" aria-hidden="true">
              {Array.from({ length: 25 }).map((_, i) => (
                <span
                  key={i}
                  className={i % 6 === 0 ? 'h-3 w-px bg-[#586b82]' : i % 3 === 0 ? 'h-2 w-px bg-[#334257]' : 'h-1.5 w-px bg-[#1f2a38]'}
                />
              ))}
            </div>
            {/* Sweeping illuminated tuning needle */}
            <span
              aria-hidden="true"
              className="loader-dial-needle absolute inset-y-0 left-0 w-0.5"
              style={{
                backgroundColor: palette.accent,
                boxShadow: `0 0 10px ${palette.accent}, 0 0 18px ${palette.accent}88`,
              }}
            />
          </div>

          <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[#7b8a9b]">
            <span>1920</span>
            <span>1953</span>
            <span style={{ color: palette.accent }}>1986</span>
            <span>2019</span>
          </div>
        </div>

        {/* 12-segment phosphor LED signal bar */}
        <div className="grid w-full max-w-[220px] grid-cols-12 gap-1" aria-hidden="true">
          {Array.from({ length: 12 }).map((_, i) => (
            <span
              key={i}
              className="loader-led-seg h-1.5"
              style={{
                backgroundColor: i >= 9 ? palette.secondary : palette.accent,
                animationDelay: `${i * 75}ms`,
              }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

/* ========================= 2. FULL-SCREEN TEMPORAL BOOT / SEAM SHIFT ========================= */
function parseBootMeta(lines: string) {
  const shiftMatch = lines.match(/(1920|1953|1986|2019)\s*(?:→|->|to)\s*(1920|1953|1986|2019)/i);
  const singleYearMatch = lines.match(/\b(1920|1953|1986|2019)\b/);
  const freqMatch = lines.match(/\b(\d{2,3}\.\d)\s*(FM|kHz|MHz)\b/i);
  const isFinale = /FINAL CARRIER|OUTCOME/i.test(lines);
  const isSeason = /SEASON\s+0?\d\s+COMPLETE/i.test(lines);

  const fromYear = shiftMatch ? Number(shiftMatch[1]) : null;
  const toYear = shiftMatch
    ? Number(shiftMatch[2])
    : singleYearMatch
    ? Number(singleYearMatch[1])
    : 1986;

  const targetFreq = freqMatch ? Number(freqMatch[1]) : 86.6;
  const freqUnit = freqMatch ? freqMatch[2] : 'FM';

  const badge = isFinale
    ? 'FINAL TRANSMISSION'
    : isSeason
    ? '33-YEAR SEAM FOLD'
    : fromYear && fromYear !== toYear
    ? `SEAM SHIFT · ${fromYear} → ${toYear}`
    : 'SIGNAL_OS // BOOT SEQUENCE';

  return { fromYear, toYear, targetFreq, freqUnit, isFinale, isSeason, badge };
}

export function TemporalBootOverlay({
  lines,
  durationMs = 1250,
  onSkip,
}: {
  lines: string;
  durationMs?: number;
  onSkip?: () => void;
}) {
  const meta = useMemo(() => parseBootMeta(lines), [lines]);
  const splitLines = useMemo(() => lines.split('\n'), [lines]);
  const [progress, setProgress] = useState(0);
  const startRef = useRef<number | null>(null);

  useEffect(() => {
    startRef.current = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const elapsed = now - (startRef.current ?? now);
      const pct = Math.min(1, elapsed / Math.max(300, durationMs));
      setProgress(pct);
      if (pct < 1) {
        raf = requestAnimationFrame(tick);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [lines, durationMs]);

  useEffect(() => {
    if (!onSkip) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSkip]);

  const locked = progress >= 0.78;
  const phaseLabel = locked ? 'CARRIER LOCKED' : progress >= 0.42 ? 'PHASE SYNC' : 'SEEKING CARRIER';

  // Jitter frequency toward targetFreq and snap cleanly once locked
  const liveFreq = useMemo(() => {
    if (locked) return meta.targetFreq.toFixed(1);
    const decay = Math.pow(1 - progress / 0.78, 1.6);
    const wobble = Math.sin(progress * 48) * 3.4 * decay + Math.cos(progress * 71) * 1.1 * decay;
    return (meta.targetFreq + wobble).toFixed(1);
  }, [locked, progress, meta.targetFreq]);

  const visibleCount = Math.max(
    1,
    Math.min(splitLines.length, Math.ceil((progress / 0.76) * splitLines.length))
  );
  const activeSegments = Math.round(progress * 18);

  const primaryColor = meta.isFinale ? '#f7cf80' : meta.isSeason ? '#70c7c4' : '#e8ac4e';
  const secondaryColor = meta.isSeason ? '#e8ac4e' : '#70c7c4';

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-[70] flex cursor-pointer items-center justify-center overflow-y-auto bg-[#04060a]/98"
      role="status"
      aria-live="assertive"
      onClick={() => onSkip?.()}
    >
      {/* Ambient radial vignette & scan beam */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${primaryColor}1c, rgba(4,6,10,0.96) 64%)`,
        }}
      />
      <div aria-hidden="true" className="loader-scan-beam pointer-events-none fixed inset-x-0 h-24 opacity-80" />

      <div
        className="relative z-10 my-auto w-full max-w-xl border border-[#2a3648] bg-[#070b11]/95 p-4 shadow-[0_30px_90px_rgba(0,0,0,0.9)] sm:p-6"
        onClick={(e) => {
          e.stopPropagation();
          onSkip?.();
        }}
      >
        {/* Architectural corner brackets */}
        <span aria-hidden="true" className="pointer-events-none absolute -top-px -left-px h-3.5 w-3.5 border-t-2 border-l-2" style={{ borderColor: primaryColor }} />
        <span aria-hidden="true" className="pointer-events-none absolute -top-px -right-px h-3.5 w-3.5 border-t-2 border-r-2" style={{ borderColor: primaryColor }} />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -left-px h-3.5 w-3.5 border-b-2 border-l-2" style={{ borderColor: secondaryColor }} />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-px -right-px h-3.5 w-3.5 border-b-2 border-r-2" style={{ borderColor: secondaryColor }} />

        <div className="space-y-4">
          {/* Top instrument bar: Coil reticle + live locking frequency readout */}
          <div className="flex items-center justify-between gap-3 border-b border-[#1c2635] pb-3.5">
            <div className="flex min-w-0 items-center gap-3">
              <LowPolyCoilReticle
                accent={primaryColor}
                secondary={secondaryColor}
                locked={locked}
                sizeClass="h-12 w-12 sm:h-14 sm:w-14"
              />
              <div className="min-w-0">
                <p
                  className="truncate font-mono text-[10px] tracking-[0.2em]"
                  style={{ color: primaryColor }}
                >
                  {meta.badge}
                </p>
                <div className="mt-0.5 flex items-baseline gap-2 font-mono tabular-nums">
                  <strong className="text-xl font-semibold tracking-tight text-[#f8fafc] sm:text-2xl">
                    {liveFreq}
                  </strong>
                  <span className="text-xs text-[#93a3b7]">{meta.freqUnit}</span>
                </div>
              </div>
            </div>

            <div className="shrink-0 text-right font-mono">
              <span
                className={`inline-flex items-center gap-1.5 border px-2 py-0.5 text-[10px] tracking-[0.14em] transition-colors ${
                  locked
                    ? 'border-[#8ad9a7]/70 bg-[#0d1f16] text-[#8ad9a7]'
                    : 'border-[#334257] bg-[#0b111a] text-[#eab867]'
                }`}
              >
                <span
                  className={`inline-block h-1.5 w-1.5 ${locked ? 'bg-[#8ad9a7]' : 'animate-pulse bg-[#eab867]'}`}
                />
                {phaseLabel}
              </span>
              <span className="mt-1 block text-[10px] tabular-nums text-[#6d7d91]">
                {Math.round(progress * 100)}% LOCK
              </span>
            </div>
          </div>

          {/* 4-Era 33-Year Seam Track */}
          <div className="space-y-1.5">
            <div className="relative flex items-center justify-between px-1">
              <div aria-hidden="true" className="absolute inset-x-4 top-1/2 h-px -translate-y-1/2 bg-[#1f2b3c]" />
              {ERA_YEARS.map((yr) => {
                const isTarget = yr === meta.toYear;
                const isOrigin = meta.fromYear !== null && yr === meta.fromYear && yr !== meta.toYear;
                const active = isTarget && progress >= 0.35;
                return (
                  <div key={yr} className="relative z-10 flex flex-col items-center gap-1">
                    <span
                      className={`h-2.5 w-2.5 rotate-45 border transition-all duration-200 ${
                        active
                          ? 'scale-110 border-[#fff5dd]'
                          : isOrigin
                          ? 'border-[#70c7c4] bg-[#0e2326]'
                          : 'border-[#2c3a4e] bg-[#070b11]'
                      }`}
                      style={
                        active
                          ? {
                              backgroundColor: primaryColor,
                              boxShadow: `0 0 12px ${primaryColor}`,
                            }
                          : undefined
                      }
                    />
                    <span
                      className={`font-mono text-[10px] tabular-nums tracking-wider ${
                        active
                          ? 'font-semibold text-[#f8fafc]'
                          : isOrigin
                          ? 'text-[#70c7c4]'
                          : 'text-[#5c6b7e]'
                      }`}
                    >
                      {yr}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Cascading SignalOS transmission log */}
          <div className="min-h-[96px] space-y-1 border border-[#1a2433] bg-[#04070c] p-3 font-mono text-xs leading-relaxed sm:min-h-[112px] sm:p-4 sm:text-[13px]">
            {splitLines.slice(0, visibleCount).map((line, idx) => {
              const isLast = idx === visibleCount - 1;
              const isEpigraph = line.trim().startsWith('>');
              if (!line.trim()) {
                return <div key={idx} className="h-2" />;
              }
              return (
                <p
                  key={idx}
                  className={
                    isEpigraph
                      ? 'loader-line-in break-words pt-0.5 font-display text-base italic tracking-normal text-[#f7dfad] sm:text-lg'
                      : idx === 0
                      ? 'loader-line-in break-words font-semibold tracking-wider text-[#f8fafc]'
                      : 'loader-line-in break-words text-[#e8ac4e]'
                  }
                >
                  {line}
                  {isLast && !locked && (
                    <span className="loader-cursor ml-1 inline-block text-[#70c7c4]" aria-hidden="true">
                      ▊
                    </span>
                  )}
                </p>
              );
            })}
          </div>

          {/* Live carrier oscilloscope settling as lock tightens */}
          <div className="border border-[#26291f] bg-[#04070a] px-3 py-2">
            <OscilloscopeCanvas
              heightClass="h-11 sm:h-12"
              color={primaryColor}
              secondaryColor={secondaryColor}
              frequency={locked ? 2.6 : 4.4}
              amplitude={locked ? 0.56 : 0.72}
              noise={locked ? 0.05 : 0.36}
              speed={locked ? 1.6 : 3.6}
              label="Temporal carrier lock waveform"
            />
          </div>

          {/* Segmented lock bar + discreet skip prompt */}
          <div className="flex items-center justify-between gap-3 pt-0.5">
            <div className="grid flex-1 grid-cols-[repeat(18,minmax(0,1fr))] gap-0.5 sm:gap-1" aria-hidden="true">
              {Array.from({ length: 18 }).map((_, i) => {
                const lit = i < activeSegments;
                return (
                  <span
                    key={i}
                    className="h-1.5 transition-colors duration-75"
                    style={{
                      backgroundColor: lit
                        ? i >= 14
                          ? '#8ad9a7'
                          : primaryColor
                        : '#161f2b',
                      boxShadow: lit && i === activeSegments - 1 ? `0 0 8px ${primaryColor}` : undefined,
                    }}
                  />
                );
              })}
            </div>
            {onSkip && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSkip();
                }}
                className="shrink-0 font-mono text-[10px] tracking-[0.16em] text-[#7b8a9b] transition-colors hover:text-[#f1f5f9]"
              >
                SKIP
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
