import { useEffect, useMemo, useRef } from 'react';
import { Radio, Volume2, VolumeX } from 'lucide-react';
import type { MenuEnvironmentTheme } from './BlackwoodMenuScene';
import type { MenuRadioTransmission } from '../../data/menuEnvironmentCatalog';
import { soundEngine } from '../../audio/soundEngine';

export interface FrequencyReadout {
  freqMhz: number;
  lockStrength: number; // 0..1
  isLocked: boolean;
  station: string;
  transmission: string;
}

const THEME_TRANSMISSIONS: Record<MenuEnvironmentTheme, string> = {
  s1: '“Daniel? Don’t follow the 02:12 tape into the clearing…”',
  s2: '“Substation log repeats every thirty-three minutes. Check the breaker.”',
  s3: '“Before the tower stood, the river already carried the tone.”',
  cycle2: '“Same frequency. Different voice. You remember this road.”',
};

/** Pure analog tuner evaluator for 86.6 FM carrier detection. */
export function evaluateMenuFrequency(
  freqMhz: number,
  theme: MenuEnvironmentTheme
): FrequencyReadout {
  const clamped = Math.max(84.0, Math.min(90.0, Math.round(freqMhz * 10) / 10));
  const dist866 = Math.abs(clamped - 86.6);
  const lock866 = Math.max(0, 1 - dist866 / 0.9);
  const isLocked = dist866 <= 0.15;

  if (isLocked) {
    return {
      freqMhz: clamped,
      lockStrength: 1,
      isLocked: true,
      station: '86.6 FM · BLACKWOOD CARRIER',
      transmission: THEME_TRANSMISSIONS[theme],
    };
  }
  if (Math.abs(clamped - 88.2) <= 0.2) {
    return {
      freqMhz: clamped,
      lockStrength: 0.42,
      isLocked: false,
      station: '88.2 FM · WEATHER BEACON',
      transmission: '“…heavy mist along River Road. Visibility under twenty yards…”',
    };
  }
  if (Math.abs(clamped - 85.1) <= 0.2) {
    return {
      freqMhz: clamped,
      lockStrength: 0.36,
      isLocked: false,
      station: '85.1 FM · TIME TONE',
      transmission: '“…02:12:00… tone holds steady… 02:12:00…”',
    };
  }
  return {
    freqMhz: clamped,
    lockStrength: Math.min(0.28, lock866 * 0.45),
    isLocked: false,
    station: `${clamped.toFixed(1)} FM · STATIC BAND`,
    transmission:
      lock866 > 0.25 ? 'Carrier drifting nearby — tune toward 86.6 FM.' : 'Open static. Sweep the dial.',
  };
}

export interface MenuRadioTunerProps {
  theme: MenuEnvironmentTheme;
  frequencyMhz: number;
  onFrequencyChange: (freq: number) => void;
  audioActive: boolean;
  onToggleAudio: () => void;
  audioEnabled: boolean;
  reducedMotion?: boolean;
  compact?: boolean;
  /** Optional spoiler-safe transmissions unlocked strictly from verified progress. */
  unlockedTransmissions?: MenuRadioTransmission[];
}

/**
 * Interactive 86.6 FM Analog Radio Tuner (v1.53.0)
 * - Strictly user-initiated audio (never autoplays against preferences)
 * - Reactive oscilloscope waveform synced to carrier lock & reducedMotion
 * - Accessible slider, quick-lock 86.6 button & live carrier status
 */
export function MenuRadioTuner({
  theme,
  frequencyMhz,
  onFrequencyChange,
  audioActive,
  onToggleAudio,
  audioEnabled,
  reducedMotion = false,
  compact = false,
  unlockedTransmissions,
}: MenuRadioTunerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const readout = useMemo(() => {
    const base = evaluateMenuFrequency(frequencyMhz, theme);
    if (base.isLocked && unlockedTransmissions && unlockedTransmissions.length > 0) {
      const bandHits = unlockedTransmissions.filter((tx) => Math.abs(tx.freqMhz - 86.6) <= 0.15);
      const latest = bandHits[bandHits.length - 1];
      if (latest) {
        return { ...base, station: latest.station, transmission: latest.text };
      }
    }
    return base;
  }, [frequencyMhz, theme, unlockedTransmissions]);

  // Reflect live lock state into audio engine only while user actively enabled the receiver
  useEffect(() => {
    if (!audioActive) return;
    if (audioEnabled) {
      soundEngine.setRadioMonitor(true);
    }
  }, [audioActive, audioEnabled]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let phase = 0;

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Subtle center baseline
      ctx.strokeStyle = 'rgba(112, 199, 196, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const lock = readout.lockStrength;
      const amp = (h * 0.22) + lock * (h * 0.2) + (audioActive ? h * 0.06 : 0);
      const noiseAmt = (1 - lock) * 0.55;
      const color = readout.isLocked ? '#f7cf80' : lock > 0.35 ? '#70c7c4' : '#7b8fa6';

      ctx.strokeStyle = color;
      ctx.lineWidth = readout.isLocked ? 1.85 : 1.35;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const t = x / w;
        const carrier = Math.sin(t * Math.PI * (5 + lock * 6) + phase) * amp;
        const harm = Math.sin(t * Math.PI * 14 - phase * 1.6) * amp * (0.18 + lock * 0.22);
        const jitter =
          reducedMotion
            ? 0
            : Math.sin(x * 13.3 + phase * 8.1) * amp * noiseAmt;
        const envelope = Math.sin(t * Math.PI);
        const y = h / 2 + (carrier + harm + jitter) * (0.35 + envelope * 0.65);
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      if (!reducedMotion) {
        phase += audioActive ? 0.12 : 0.045;
        raf = requestAnimationFrame(draw);
      }
    };

    draw();
    return () => cancelAnimationFrame(raf);
  }, [readout.isLocked, readout.lockStrength, audioActive, reducedMotion]);

  const pct = Math.round(readout.lockStrength * 100);

  return (
    <div
      className={`border border-[#243244]/85 bg-[#060a11]/88 ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5 sm:px-4 sm:py-3'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] tracking-[0.14em]">
          <Radio
            className={`h-3.5 w-3.5 shrink-0 ${
              readout.isLocked ? 'text-[#f7cf80]' : 'text-[#70c7c4]'
            }`}
          />
          <span
            className={`truncate font-semibold ${
              readout.isLocked ? 'text-[#f7dfad]' : 'text-[#cbd5e1]'
            }`}
          >
            {readout.station}
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleAudio}
          aria-pressed={audioActive}
          className={`inline-flex min-h-[34px] shrink-0 items-center gap-1.5 border px-2.5 font-mono text-[10px] tracking-[0.1em] uppercase transition-colors touch-manipulation ${
            audioActive
              ? 'border-[#d99b43] bg-[#1a1308] text-[#f7dfad]'
              : 'border-[#2b3b4f] bg-[#0b121c] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f7dfad]'
          }`}
        >
          {audioActive ? (
            audioEnabled ? (
              <Volume2 className="h-3.5 w-3.5 text-[#eab867]" />
            ) : (
              <VolumeX className="h-3.5 w-3.5 text-[#eab867]" />
            )
          ) : (
            <Volume2 className="h-3.5 w-3.5 text-[#70c7c4]" />
          )}
          <span>{audioActive ? 'Mute' : 'Tune'}</span>
        </button>
      </div>

      {/* Reactive analog waveform */}
      <div className="relative mt-2 overflow-hidden border border-[#1a2533] bg-[#04070c]">
        <canvas
          ref={canvasRef}
          width={320}
          height={compact ? 36 : 44}
          className={`block w-full ${compact ? 'h-9' : 'h-11'}`}
          aria-hidden="true"
        />
        <span className="pointer-events-none absolute top-1 right-1.5 font-mono text-[9px] tabular-nums text-[#8fa1b6]">
          LOCK {pct}%
        </span>
      </div>

      {/* Analog tuning dial */}
      <div className="mt-2 flex items-center gap-2.5">
        <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#7c8ea3]">84.0</span>
        <input
          type="range"
          min={84.0}
          max={90.0}
          step={0.1}
          value={frequencyMhz}
          onChange={(e) => onFrequencyChange(Number(e.target.value))}
          aria-label="Tune analog radio frequency in MHz"
          className="h-2 flex-1 cursor-pointer appearance-none rounded-none bg-[#16202e] accent-[#eab867]"
        />
        <button
          type="button"
          onClick={() => onFrequencyChange(86.6)}
          className={`shrink-0 border px-1.5 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
            readout.isLocked
              ? 'border-[#eab867] bg-[#1a1308] text-[#f7dfad]'
              : 'border-[#2b3b4f] bg-[#0b121c] text-[#9fb2c7] hover:border-[#eab867] hover:text-[#f7dfad]'
          }`}
          title="Snap to 86.6 FM"
        >
          86.6
        </button>
      </div>

      <p
        className={`mt-1.5 truncate font-mono text-[10px] tracking-[0.04em] ${
          readout.isLocked ? 'text-[#f5d79b]' : 'text-[#8ea0b5]'
        }`}
      >
        {audioActive && !audioEnabled
          ? 'Visual carrier active · Enable Sound in Settings for audio.'
          : readout.transmission}
      </p>
    </div>
  );
}
