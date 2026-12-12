import { Suspense, lazy, useEffect, useState } from 'react';
import type { PsychSequenceDef } from '../../data/psychologicalData';
import type { AccessibilitySettings } from '../../types/game';
import { getEffectivePsychSettings } from '../../logic/atmosphereDirector';
import { soundEngine } from '../../audio/soundEngine';
import { ArrowRight, FastForward, Sparkles, Volume2 } from 'lucide-react';
import { AsciiMagicStage, type AsciiMagicPreset } from '../visuals/AsciiMagicStage';

const AnomalyThreeStage = lazy(() =>
  import('../visuals/AnomalyThreeStage').then((m) => ({ default: m.AnomalyThreeStage }))
);

interface TemporalDreamOverlayProps {
  sequence: PsychSequenceDef;
  settings?: Partial<AccessibilitySettings>;
  previewOnly?: boolean;
  onComplete: (skipped: boolean) => void;
}

function getDreamAsciiConfig(
  sequenceId: string,
  beatIdx: number
): {
  preset: AsciiMagicPreset;
  accentHex: string;
  secondaryHex: string;
  label: string;
  clockValue: string;
} {
  if (sequenceId === 'seq_familiar_room') {
    if (beatIdx === 1) {
      return {
        preset: 'clock_0212',
        accentHex: '#eab867',
        secondaryHex: '#6bc2be',
        label: 'ASCII TELEMETRY · FLIP-CLOCK STALL',
        clockValue: '23:33',
      };
    }
    if (beatIdx === 2) {
      return {
        preset: 'forest_static',
        accentHex: '#93c5c0',
        secondaryHex: '#eab867',
        label: 'ASCII AMBIENT · WINDOW RAIN DRIFT',
        clockValue: '02:12',
      };
    }
    return {
      preset: 'temporal_dream',
      accentHex: '#70c7c4',
      secondaryHex: '#eab867',
      label: 'ASCII IMPRESSION · CORRIDOR THRESHOLD',
      clockValue: '23:33',
    };
  }

  if (sequenceId === 'seq_overlapping_voices') {
    if (beatIdx === 0) {
      return {
        preset: 'carrier_wave',
        accentHex: '#70c7c4',
        secondaryHex: '#eab867',
        label: 'ASCII CARRIER · DUAL VOICE BLEED',
        clockValue: '02:12',
      };
    }
    if (beatIdx === 1) {
      return {
        preset: 'clock_0212',
        accentHex: '#eab867',
        secondaryHex: '#e27463',
        label: 'ASCII SEAM LOCK · DEAD AIR',
        clockValue: '02:12',
      };
    }
    return {
      preset: 'temporal_dream',
      accentHex: '#84d2ce',
      secondaryHex: '#eab867',
      label: 'ASCII IMPRESSION · STAIRWELL ECHO',
      clockValue: '02:12',
    };
  }

  if (sequenceId === 'seq_incompatible_decades') {
    if (beatIdx === 0) {
      return {
        preset: 'origin_octahedron',
        accentHex: '#eab867',
        secondaryHex: '#70c7c4',
        label: 'ASCII PHASE NODE · FOUR-ERA ARTIFACTS',
        clockValue: '19:86',
      };
    }
    return {
      preset: 'clock_0212',
      accentHex: '#e8b86a',
      secondaryHex: '#70c7c4',
      label: 'ASCII ARCHIVE · MARGIN INDEX',
      clockValue: '19:53',
    };
  }

  if (sequenceId === 'seq_prior_cycle_hallway') {
    if (beatIdx === 0) {
      return {
        preset: 'forest_static',
        accentHex: '#70c7c4',
        secondaryHex: '#eab867',
        label: 'ASCII FIELD PLATE · NORTH RIDGE PINES',
        clockValue: '23:33',
      };
    }
    if (beatIdx === 1) {
      return {
        preset: 'origin_octahedron',
        accentHex: '#e27463',
        secondaryHex: '#70c7c4',
        label: 'ASCII CAUSAL LOOP · PRIOR CYCLE',
        clockValue: '23:33',
      };
    }
    return {
      preset: 'temporal_dream',
      accentHex: '#eab867',
      secondaryHex: '#70c7c4',
      label: 'ASCII RECALL · RIVER ROAD 02:12',
      clockValue: '02:12',
    };
  }

  return {
    preset: 'temporal_dream',
    accentHex: '#eab867',
    secondaryHex: '#70c7c4',
    label: 'ASCII PHASE IMPRESSION',
    clockValue: '02:12',
  };
}

/**
 * Authored, short, skippable cinematic Psychological Sequence / Temporal Dream overlay.
 * Explicitly non-destructive: never alters inventory, evidence, or save files.
 */
export function TemporalDreamOverlay({
  sequence,
  settings,
  previewOnly = false,
  onComplete,
}: TemporalDreamOverlayProps) {
  const [beatIdx, setBeatIdx] = useState(0);
  const eff = getEffectivePsychSettings(settings);
  const beat = sequence.beats[beatIdx] ?? sequence.beats[0];
  const isLast = beatIdx >= sequence.beats.length - 1;
  const asciiCfg = getDreamAsciiConfig(sequence.id, beatIdx);

  useEffect(() => {
    if (!beat) return;
    soundEngine.playPsychologicalLayer(beat.audioCue, {
      intensity01: eff.audioGainScale * 0.85,
      caption: eff.audioCaptions ? beat.audioCaption : undefined,
      allowSudden: eff.toggles.suddenSounds,
      allowLowFreq: eff.toggles.lowFrequencyAudio,
    });
  }, [beat, beatIdx, eff.audioCaptions, eff.audioGainScale, eff.toggles.lowFrequencyAudio, eff.toggles.suddenSounds]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onComplete(true);
      } else if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
        e.preventDefault();
        if (isLast) onComplete(false);
        else setBeatIdx((i) => i + 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isLast, onComplete]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={sequence.title}
      className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-[#05070b]"
    >
      {/* Layered low-poly atmospheric backdrop + subtle procedural ASCII ghost wash */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={beat.imageSrc}
          alt=""
          className={`h-full w-full object-cover opacity-35 transition-all duration-1000 ${
            eff.reducedMotion ? '' : 'scale-[1.03]'
          }`}
          style={{ filter: beat.cssFilter }}
        />
        {!eff.highVisibility && !eff.reducedMotion && (
          <Suspense fallback={null}>
            <div className="pointer-events-none absolute inset-0 opacity-45 mix-blend-screen">
              <AnomalyThreeStage
                mode="dream_vortex"
                intensity01={eff.visualOpacityScale * 0.85}
                reducedMotion={eff.reducedMotion}
              />
            </div>
          </Suspense>
        )}
        {!eff.highVisibility && (
          <div className="absolute inset-0 flex items-center justify-center opacity-20 mix-blend-screen">
            <AsciiMagicStage
              preset={asciiCfg.preset}
              variant="backdrop"
              accentHex={asciiCfg.accentHex}
              secondaryHex={asciiCfg.secondaryHex}
              clockValue={asciiCfg.clockValue}
              cols={54}
              rows={15}
              fps={10}
              intensity01={eff.visualOpacityScale}
              reducedMotion={eff.reducedMotion}
            />
          </div>
        )}
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(8,12,18,0.28) 0%, rgba(4,6,10,0.92) 78%)',
          }}
        />
      </div>

      {/* Top clear distinction header */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#1f2937]/80 bg-[#05080d]/95 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <Sparkles className="h-4 w-4 shrink-0 text-[#eab867]" />
          <span className="truncate font-mono text-[10px] font-semibold tracking-[0.14em] text-[#eab867] sm:text-[11px] sm:tracking-[0.2em]">
            {previewOnly ? 'DEBUG PREVIEW · ' : ''}PERCEPTUAL SEQUENCE // TEMPORAL DREAM
          </span>
        </div>
        <button
          type="button"
          onClick={() => onComplete(true)}
          className="inline-flex shrink-0 items-center gap-1.5 border border-[#2d3846] bg-[#0b1017] px-3 py-1.5 font-mono text-[10px] tracking-[0.16em] text-[#cbd5e1] transition hover:border-[#eab867] hover:text-[#eab867]"
        >
          <FastForward className="h-3 w-3" />
          SKIP [ESC]
        </button>
      </header>

      {/* Main narrative beat + framed phosphor ASCII plate */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl min-h-0 flex-1 flex-col justify-center overflow-y-auto px-4 py-5 sm:px-6 sm:py-8">
        <p className="font-mono text-[10px] tracking-[0.18em] text-[#6bc2be] sm:text-[11px] sm:tracking-[0.22em]">
          {sequence.title.toUpperCase()} · {beat.yearTag}
        </p>
        <h2 className="mt-1.5 font-display text-2xl font-semibold tracking-wide text-[#f4f7fb] sm:mt-2 sm:text-4xl">
          {beat.heading}
        </h2>

        <AsciiMagicStage
          preset={asciiCfg.preset}
          variant="panel"
          accentHex={asciiCfg.accentHex}
          secondaryHex={asciiCfg.secondaryHex}
          clockValue={asciiCfg.clockValue}
          label={asciiCfg.label}
          sublabel={beat.yearTag}
          cols={44}
          rows={11}
          fps={11}
          intensity01={eff.visualOpacityScale}
          reducedMotion={eff.reducedMotion}
          className="mt-4"
        />

        <p className="mt-4 text-sm leading-relaxed text-[#d7e0ea] sm:mt-5 sm:text-lg">
          {beat.body}
        </p>

        {eff.audioCaptions && (
          <div className="mt-4 inline-flex w-fit max-w-full items-center gap-2 border border-[#243242] bg-[#090e15]/85 px-3 py-1.5 font-mono text-[11px] text-[#9bb0c4] sm:mt-5">
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#6bc2be]" />
            <span className="truncate">[{beat.audioCaption}]</span>
          </div>
        )}
      </main>

      {/* Bottom progress & advance bar */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-t border-[#1f2937]/80 bg-[#05080d]/95 px-4 py-3.5 sm:px-5 sm:py-4">
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5">
            {sequence.beats.map((_, i) => (
              <span
                key={i}
                className="h-1.5 w-6 transition-colors sm:w-8"
                style={{
                  backgroundColor: i <= beatIdx ? '#eab867' : '#263140',
                }}
              />
            ))}
          </div>
          <p className="font-mono text-[10px] text-[#7f90a3]">
            Beat {beatIdx + 1} of {sequence.beats.length} · Progress, inventory &amp; saves are unaffected
          </p>
        </div>

        <button
          type="button"
          onClick={() => (isLast ? onComplete(false) : setBeatIdx((i) => i + 1))}
          className="inline-flex min-h-[40px] shrink-0 items-center gap-2 border border-[#eab867] bg-[#eab867]/15 px-4 py-2 font-mono text-xs font-semibold tracking-[0.14em] text-[#f5e3bf] transition hover:bg-[#eab867]/25 sm:px-5 sm:tracking-[0.16em]"
        >
          <span>{isLast ? 'RETURN TO SCENE' : 'CONTINUE'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </footer>
    </div>
  );
}
