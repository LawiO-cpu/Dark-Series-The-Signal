import { useEffect, useState } from 'react';
import type {
  TemporalVariant,
  TimelineEraKey,
  TransitionKind,
} from '../../types/game';
import { ERA_TREATMENTS } from '../../data/environmentConfig';
import { AsciiMagicStage } from './AsciiMagicStage';

export interface ActiveTransitionState {
  id: number;
  kind: TransitionKind;
  durationMs: number;
  title?: string;
  subtitle?: string;
  lines?: string;
  fromYear?: TimelineEraKey;
  toYear?: TimelineEraKey;
  locationLabel?: string;
  frequencyCode?: string;
  temporalVariant?: TemporalVariant;
  skippable: boolean;
  letterbox: boolean;
}

/**
 * Reusable Cinematic Transition Engine.
 * - Ordinary transitions (room, building, forest, document, evidence, dialogue, terminal, arcade)
 *   are crisp, fast, and non-blocking.
 * - Major transitions (temporal, episode, season, revelation) present layered atmospheric
 *   sequences with optional letterboxing, restrained chromatic separation, distorted clock
 *   readout, cross-timeline ghost frames, and Skip (ESC / click).
 */
export function CinematicTransitionOverlay({
  transition,
  onSkip,
  letterboxingEnabled = true,
  reducedMotion = false,
  flashSensitivity = false,
}: {
  transition: ActiveTransitionState;
  onSkip: () => void;
  letterboxingEnabled?: boolean;
  reducedMotion?: boolean;
  flashSensitivity?: boolean;
}) {
  const calmVisuals = reducedMotion || flashSensitivity;
  const [phase, setPhase] = useState<'in' | 'peak' | 'out'>('in');
  const [clockText, setClockText] = useState('02:12');

  useEffect(() => {
    setPhase('in');
    const tPeak = window.setTimeout(
      () => setPhase('peak'),
      Math.max(40, Math.round(transition.durationMs * 0.28))
    );
    const tOut = window.setTimeout(
      () => setPhase('out'),
      Math.max(120, Math.round(transition.durationMs * 0.78))
    );
    return () => {
      window.clearTimeout(tPeak);
      window.clearTimeout(tOut);
    };
  }, [transition.id, transition.durationMs]);

  useEffect(() => {
    if (transition.kind !== 'temporal' || calmVisuals) {
      setClockText('02:12');
      return;
    }
    const frames = ['02:12', '02:11', '33:33', '02:12', '19:53', '02:12'];
    let idx = 0;
    const iv = window.setInterval(() => {
      idx = (idx + 1) % frames.length;
      setClockText(frames[idx]);
    }, 170);
    return () => window.clearInterval(iv);
  }, [transition.id, transition.kind, calmVisuals]);

  useEffect(() => {
    if (!transition.skippable) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [transition.skippable, onSkip]);

  const kind = transition.kind;

  // 1. Lightweight fast contextual transitions (non-intrusive)
  if (
    kind === 'room' ||
    kind === 'building' ||
    kind === 'forest' ||
    kind === 'document' ||
    kind === 'evidence' ||
    kind === 'dialogue'
  ) {
    const bgStyle =
      kind === 'forest'
        ? 'bg-gradient-to-r from-[#070b10]/0 via-[#15222b]/75 to-[#070b10]/0 cin-mist-sweep'
        : kind === 'document'
        ? 'bg-[#e8d9b8]/14 cin-quick-fade'
        : kind === 'evidence'
        ? 'bg-[radial-gradient(circle_at_center,rgba(232,172,78,0.22)_0%,rgba(7,9,13,0.45)_75%)] cin-quick-fade'
        : kind === 'dialogue'
        ? 'bg-[#07090d]/42 cin-quick-fade'
        : kind === 'building'
        ? 'bg-[#06090e]/85 cin-exposure-fade'
        : 'bg-[#070a0f]/68 cin-room-wipe';

    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none fixed inset-0 z-[72] will-change-[opacity] ${bgStyle}`}
        style={{ animationDuration: `${transition.durationMs}ms` }}
      >
        {kind === 'dialogue' && letterboxingEnabled && (
          <>
            <div className="absolute inset-x-0 top-0 h-5 bg-[#04060a]/85" />
            <div className="absolute inset-x-0 bottom-0 h-5 bg-[#04060a]/85" />
          </>
        )}
      </div>
    );
  }

  // 2. CRT power-on / scan collapse for SignalOS Terminal & Orbit Arcade
  if (kind === 'terminal' || kind === 'arcade') {
    const isArcade = kind === 'arcade';
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[75] flex items-center justify-center overflow-hidden bg-[#040609]/88 cin-quick-fade"
        style={{ animationDuration: `${transition.durationMs}ms` }}
      >
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-24">
          <AsciiMagicStage
            preset={isArcade ? 'origin_octahedron' : 'carrier_wave'}
            variant="backdrop"
            accentHex={isArcade ? '#f7cf80' : '#70c7c4'}
            secondaryHex={isArcade ? '#d99b43' : '#eab867'}
            cols={46}
            rows={12}
            fps={calmVisuals ? 4 : 12}
            intensity01={calmVisuals ? 0.45 : 0.75}
            reducedMotion={calmVisuals}
          />
        </div>
        {!calmVisuals && (
          <div
            className={`relative z-10 h-[3px] w-full max-w-4xl cin-crt-beam ${
              isArcade
                ? 'bg-gradient-to-r from-transparent via-[#f7cf80] to-transparent shadow-[0_0_28px_rgba(232,172,78,0.85)]'
                : 'bg-gradient-to-r from-transparent via-[#70c7c4] to-transparent shadow-[0_0_24px_rgba(112,199,196,0.85)]'
            }`}
          />
        )}
        {transition.title && (
          <div className="absolute bottom-10 z-10 font-mono text-[11px] tracking-[0.28em] text-[#cbd5e1]/85">
            {transition.title}
          </div>
        )}
      </div>
    );
  }

  // 3. Full Reusable Temporal Travel Experience (3 variants: stable | unstable | anomaly)
  if (kind === 'temporal') {
    const variant: TemporalVariant = transition.temporalVariant ?? 'stable';
    const fromEra = transition.fromYear ?? 1986;
    const toEra = transition.toYear ?? 1986;
    const toTreat = ERA_TREATMENTS[toEra] ?? ERA_TREATMENTS[1986];
    const variantBadge =
      variant === 'anomaly'
        ? 'TEMPORAL ANOMALY · HIGH PARADOX'
        : variant === 'unstable'
        ? 'UNSTABLE SEAM PASSAGE'
        : 'CARRIER PHASE LOCKED';
    const accent =
      variant === 'anomaly'
        ? '#e27463'
        : variant === 'unstable'
        ? '#70c7c4'
        : toTreat.accentHex;

    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Temporal transition from ${fromEra} to ${toEra}`}
        onClick={transition.skippable ? onSkip : undefined}
        className={`fixed inset-0 z-[85] flex flex-col items-center justify-center overflow-hidden bg-[#04060a] px-6 text-center transition-opacity duration-300 ${
          phase === 'out' ? 'opacity-0' : 'opacity-100'
        }`}
      >
        {/* Subtle cross-timeline ambient radial wash (NO harsh strobing) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-transform duration-700"
          style={{
            background: `radial-gradient(circle at 50% 48%, ${accent}26 0%, rgba(112,199,196,0.08) 38%, rgba(4,6,10,0.98) 78%)`,
            transform: calmVisuals ? 'none' : phase === 'peak' ? 'scale(1.12)' : 'scale(0.96)',
          }}
        />

        {/* Overlapping octagonal low-poly seam rings + procedural ASCII phase knot */}
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-22">
          <AsciiMagicStage
            preset={phase === 'peak' ? 'clock_0212' : 'origin_octahedron'}
            variant="backdrop"
            accentHex={accent}
            secondaryHex="#70c7c4"
            clockValue={clockText}
            cols={50}
            rows={14}
            fps={calmVisuals ? 4 : 12}
            intensity01={calmVisuals ? 0.5 : 0.8}
            reducedMotion={calmVisuals}
          />
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 360 360"
          className="pointer-events-none absolute h-[320px] w-[320px] opacity-40 sm:h-[420px] sm:w-[420px]"
        >
          <polygon
            points="180,22 292,68 338,180 292,292 180,338 68,292 22,180 68,68"
            fill="none"
            stroke={accent}
            strokeWidth="1"
            className={calmVisuals ? 'origin-center' : 'origin-center loader-coil-cw'}
          />
          <polygon
            points="180,64 262,98 296,180 262,262 180,296 98,262 64,180 98,98"
            fill="none"
            stroke="#70c7c4"
            strokeWidth="0.9"
            strokeDasharray="6 6"
            className={calmVisuals ? 'origin-center' : 'origin-center loader-coil-ccw'}
          />
        </svg>

        {/* Subtle analog interference roll (hidden when flash-sensitive / reduced motion) */}
        {!calmVisuals && (
          <div aria-hidden="true" className="loader-scan-beam pointer-events-none absolute inset-x-0 top-0 h-20" />
        )}

        {/* Optional cinematic letterbox bars */}
        {letterboxingEnabled && transition.letterbox && (
          <>
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-[#020306] sm:h-12" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-[#020306] sm:h-12" />
          </>
        )}

        {/* Ghost timeline year echo behind main readout */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute select-none font-display text-[110px] font-semibold tracking-[0.14em] text-[#f1f5f9]/[0.045] sm:text-[168px]"
          style={{
            transform: calmVisuals
              ? 'none'
              : phase === 'peak'
              ? 'translateX(6px) scale(1.03)'
              : 'translateX(-6px) scale(0.98)',
            transition: calmVisuals ? 'none' : 'transform 700ms ease-out',
          }}
        >
          {phase === 'in' ? fromEra : toEra}
        </div>

        {/* Center arrival dossier card */}
        <div className="relative z-10 max-w-lg space-y-3.5">
          <div className="flex items-center justify-center gap-3 font-mono text-[10px] tracking-[0.28em]">
            <span style={{ color: accent }}>{variantBadge}</span>
            <span className="text-[#4b5a6d]">·</span>
            <span className="tabular-nums text-[#9ee0d8]">{clockText}</span>
          </div>

          {/* Subtle chromatic-separated year crossing (disabled when calmVisuals) */}
          <div className="relative flex items-center justify-center gap-4 font-display text-4xl font-semibold tracking-[0.14em] text-[#f4f7fb] sm:text-5xl">
            <span className="text-[#8c9bae]/75">{fromEra}</span>
            <span className="font-mono text-lg" style={{ color: accent }}>
              →
            </span>
            <span
              className="relative"
              style={
                calmVisuals
                  ? undefined
                  : {
                      textShadow:
                        variant === 'anomaly'
                          ? '-2px 0 rgba(226,116,99,0.55), 2px 0 rgba(112,199,196,0.55)'
                          : '-1px 0 rgba(232,172,78,0.35), 1px 0 rgba(112,199,196,0.35)',
                    }
              }
            >
              {toEra}
            </span>
          </div>

          {transition.locationLabel && (
            <p className="font-mono text-xs tracking-[0.24em] text-[#f7dfad] uppercase">
              {transition.locationLabel}
            </p>
          )}

          <p className="mx-auto max-w-md text-xs text-[#b4c0cf]">
            {transition.subtitle ?? toTreat.descriptor}
          </p>

          {/* RF Frequency sweep indicator */}
          <div className="mx-auto mt-2 max-w-xs border border-[#273244] bg-[#090d14]/90 px-3 py-1.5 font-mono text-[10px] tracking-[0.2em] text-[#9ee0d8]">
            <span>{transition.frequencyCode ?? '86.6 FM'}</span>
            <span className="mx-2 text-[#4b5a6d]">|</span>
            <span className="text-[#cbd5e1]">
              {phase === 'in'
                ? 'DETUNING CARRIER...'
                : phase === 'peak'
                ? 'CROSSING SEAM...'
                : 'ARRIVAL LOCKED'}
            </span>
          </div>
        </div>

        {transition.skippable && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSkip();
            }}
            className="absolute right-4 bottom-12 z-20 border border-[#2c3849] bg-[#0a0f16]/90 px-3 py-1 font-mono text-[10px] tracking-widest text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f7dfad] sm:right-6 sm:bottom-14"
          >
            SKIP [ESC]
          </button>
        )}
      </div>
    );
  }

  // 4. Episode / Season / Revelation full cinematic slate
  const isRevelation = kind === 'revelation';
  const isSeason = kind === 'season';
  const slateLines = (transition.lines ?? '').split('\n').filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={transition.title ?? 'Scene transition'}
      onClick={transition.skippable ? onSkip : undefined}
      className={`fixed inset-0 z-[82] flex flex-col items-center justify-center bg-[#05070b]/96 px-6 text-center transition-opacity duration-300 ${
        phase === 'out' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: isRevelation
            ? 'radial-gradient(circle at 50% 50%, rgba(226,116,99,0.16), transparent 64%)'
            : isSeason
            ? 'radial-gradient(circle at 50% 48%, rgba(232,172,78,0.16), rgba(112,199,196,0.06) 44%, transparent 72%)'
            : 'radial-gradient(circle at 50% 50%, rgba(232,172,78,0.1), transparent 60%)',
        }}
      />

      {(isRevelation || isSeason) && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-16">
          <AsciiMagicStage
            preset={isRevelation ? 'origin_octahedron' : 'temporal_dream'}
            variant="backdrop"
            accentHex={isRevelation ? '#e27463' : '#eab867'}
            secondaryHex="#70c7c4"
            cols={50}
            rows={14}
            fps={10}
            intensity01={0.7}
            reducedMotion={reducedMotion}
          />
        </div>
      )}

      {letterboxingEnabled && transition.letterbox && (
        <>
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-10 bg-[#020306] sm:h-12" />
          <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-10 bg-[#020306] sm:h-12" />
        </>
      )}

      <div className="relative z-10 max-w-lg space-y-2.5">
        <div className="mx-auto h-px w-14 bg-[#d99b43]/70" />
        {transition.toYear && (
          <span className="block font-mono text-[10px] tracking-[0.32em] text-[#70c7c4]">
            {transition.toYear}
            {transition.frequencyCode ? ` · ${transition.frequencyCode}` : ''}
          </span>
        )}
        {transition.title && (
          <h2 className="font-display text-3xl font-semibold tracking-[0.06em] text-[#f4f7fb] sm:text-4xl">
            {transition.title}
          </h2>
        )}
        {transition.subtitle && (
          <p className="font-mono text-xs tracking-[0.18em] text-[#eab867] uppercase">
            {transition.subtitle}
          </p>
        )}
        {slateLines.length > 0 && (
          <div className="space-y-1 pt-1 font-mono text-[11px] tracking-[0.16em] text-[#b4c0cf]">
            {slateLines.map((ln, idx) => (
              <p key={idx} className="loader-line-in">
                {ln}
              </p>
            ))}
          </div>
        )}
        <div className="mx-auto h-px w-14 bg-[#273244]" />
      </div>

      {transition.skippable && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
          className="absolute right-4 bottom-12 z-20 border border-[#2c3849] bg-[#0a0f16]/90 px-3 py-1 font-mono text-[10px] tracking-widest text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f7dfad] sm:right-6 sm:bottom-14"
        >
          SKIP [ESC]
        </button>
      )}
    </div>
  );
}

/**
 * Elegant lower-left cinematic location & year introduction card
 * displayed briefly when entering a new episode or sub-room.
 */
export function LocationIntroSlate({
  year,
  locationLabel,
  roomName,
  atmosphereSubtitle,
  continuityNote,
  visible,
}: {
  year: TimelineEraKey;
  locationLabel: string;
  roomName?: string;
  atmosphereSubtitle: string;
  continuityNote?: string;
  visible: boolean;
}) {
  if (!visible) return null;
  const treat = ERA_TREATMENTS[year] ?? ERA_TREATMENTS[1986];

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute bottom-3 left-3 z-20 max-w-[min(88%,392px)] border-l-2 bg-[#060a11]/88 px-3.5 py-2.5 shadow-2xl backdrop-blur-[1px] transition-all duration-500 cin-slate-in"
      style={{ borderColor: treat.accentHex }}
    >
      <div className="flex flex-wrap items-baseline gap-1.5 font-mono text-[10px] tracking-[0.2em]">
        <span className="tabular-nums font-semibold" style={{ color: treat.accentHex }}>
          {year}
        </span>
        <span aria-hidden="true" className="text-[#4b5a6d]">·</span>
        <span className="text-[#dce6f0] uppercase">{locationLabel}</span>
      </div>
      {roomName && (
        <p className="mt-0.5 font-display text-lg font-semibold leading-tight tracking-wide text-[#f4f7fb]">
          {roomName}
        </p>
      )}
      <p className="mt-0.5 text-[11px] leading-snug text-[#cbd5e1]">{atmosphereSubtitle}</p>
      {continuityNote && (
        <p className="mt-1 font-mono text-[10px] text-[#f2cb7e]/90">{continuityNote}</p>
      )}
    </div>
  );
}
