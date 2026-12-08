import { useEffect, useState } from 'react';
import type { PsychSequenceDef } from '../../data/psychologicalData';
import type { AccessibilitySettings } from '../../types/game';
import { getEffectivePsychSettings } from '../../logic/atmosphereDirector';
import { soundEngine } from '../../audio/soundEngine';
import { ArrowRight, FastForward, Sparkles, Volume2 } from 'lucide-react';

interface TemporalDreamOverlayProps {
  sequence: PsychSequenceDef;
  settings?: Partial<AccessibilitySettings>;
  previewOnly?: boolean;
  onComplete: (skipped: boolean) => void;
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
      {/* Layered low-poly atmospheric backdrop */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <img
          src={beat.imageSrc}
          alt=""
          className={`h-full w-full object-cover opacity-35 transition-all duration-1000 ${
            eff.reducedMotion ? '' : 'scale-[1.03]'
          }`}
          style={{ filter: beat.cssFilter }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(8,12,18,0.28) 0%, rgba(4,6,10,0.92) 78%)',
          }}
        />
      </div>

      {/* Top clear distinction header */}
      <header className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-[#1f2937]/80 bg-[#05080d]/75 px-5 py-3 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-[#eab867]" />
          <span className="font-mono text-[11px] font-semibold tracking-[0.2em] text-[#eab867]">
            {previewOnly ? 'DEBUG PREVIEW · ' : ''}PERCEPTUAL SEQUENCE // TEMPORAL DREAM
          </span>
        </div>
        <button
          type="button"
          onClick={() => onComplete(true)}
          className="inline-flex items-center gap-1.5 border border-[#2d3846] bg-[#0b1017] px-3 py-1 font-mono text-[10px] tracking-[0.16em] text-[#cbd5e1] transition hover:border-[#eab867] hover:text-[#eab867]"
        >
          <FastForward className="h-3 w-3" />
          SKIP [ESC]
        </button>
      </header>

      {/* Main narrative beat */}
      <main className="relative z-10 mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-8">
        <p className="font-mono text-[11px] tracking-[0.22em] text-[#6bc2be]">
          {sequence.title.toUpperCase()} · {beat.yearTag}
        </p>
        <h2 className="mt-2 font-display text-2xl font-semibold tracking-wide text-[#f4f7fb] sm:text-4xl">
          {beat.heading}
        </h2>
        <p className="mt-5 text-base leading-relaxed text-[#d7e0ea] sm:text-lg">
          {beat.body}
        </p>

        {eff.audioCaptions && (
          <div className="mt-6 inline-flex w-fit items-center gap-2 border border-[#243242] bg-[#090e15]/85 px-3 py-1.5 font-mono text-[11px] text-[#9bb0c4]">
            <Volume2 className="h-3.5 w-3.5 text-[#6bc2be]" />
            <span>[{beat.audioCaption}]</span>
          </div>
        )}
      </main>

      {/* Bottom progress & advance bar */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 border-t border-[#1f2937]/80 bg-[#05080d]/82 px-5 py-4 backdrop-blur-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            {sequence.beats.map((_, i) => (
              <span
                key={i}
                className="h-1.5 w-8 transition-colors"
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
          className="inline-flex items-center gap-2 border border-[#eab867] bg-[#eab867]/15 px-5 py-2 font-mono text-xs font-semibold tracking-[0.16em] text-[#f5e3bf] transition hover:bg-[#eab867]/25"
        >
          <span>{isLast ? 'RETURN TO SCENE' : 'CONTINUE'}</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </footer>
    </div>
  );
}
