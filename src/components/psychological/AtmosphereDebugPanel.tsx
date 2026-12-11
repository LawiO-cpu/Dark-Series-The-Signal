import { useEffect, useMemo, useRef, useState } from 'react';
import {
  PSYCH_INTENSITY_META,
  PSYCH_SEQUENCES,
  TEMPORAL_ECHO_REGISTRY,
  TENSION_LEVEL_META,
  type EnvironmentalAnomalyDef,
  type PsychSequenceDef,
  type TemporalEchoDef,
} from '../../data/psychologicalData';
import {
  computePsychologicalTension,
  evaluateSafetyGate,
  getAnomalyEligibilityList,
  getEffectivePsychSettings,
  getPsychologicalState,
  type AtmosphereSafetyContext,
} from '../../logic/atmosphereDirector';
import type {
  AccessibilitySettings,
  EpisodeDef,
  GameState,
  LocationArchetype,
  PsychologicalIntensityPreset,
} from '../../types/game';
import { Bug, Play, RotateCcw, ShieldAlert, VolumeX, X } from 'lucide-react';

interface AtmosphereDebugPanelProps {
  state: GameState;
  episode: EpisodeDef;
  archetype: LocationArchetype;
  dwellSeconds: number;
  settings: AccessibilitySettings;
  safetyContext: AtmosphereSafetyContext;
  onUpdateSettings: (patch: Partial<AccessibilitySettings>) => void;
  onUpdateSeed: (seed: number) => void;
  onPreviewAnomaly: (anomaly: EnvironmentalAnomalyDef) => void;
  onPreviewEcho: (echo: TemporalEchoDef) => void;
  onPreviewSilence: () => void;
  onPreviewSequence: (seq: PsychSequenceDef) => void;
  onResetCooldowns: () => void;
  onClose: () => void;
}

/**
 * Internal development & testing inspector for the Atmosphere Director.
 * Hidden during normal play (toggle with Ctrl+Shift+D or Settings).
 * All manual previews are strictly isolated and NEVER unlock story evidence or alter production saves.
 */
export function AtmosphereDebugPanel({
  state,
  episode,
  archetype,
  dwellSeconds,
  settings,
  safetyContext,
  onUpdateSettings,
  onUpdateSeed,
  onPreviewAnomaly,
  onPreviewEcho,
  onPreviewSilence,
  onPreviewSequence,
  onResetCooldowns,
  onClose,
}: AtmosphereDebugPanelProps) {
  const [filterMode, setFilterMode] = useState<'all' | 'eligible' | 'location'>('location');
  const psych = useMemo(() => getPsychologicalState(state), [state]);
  const eff = useMemo(() => getEffectivePsychSettings(settings), [settings]);
  const tension = useMemo(
    () => computePsychologicalTension(state, episode, dwellSeconds, settings),
    [dwellSeconds, episode, settings, state]
  );
  const gate = useMemo(() => evaluateSafetyGate(safetyContext), [safetyContext]);
  const eligibility = useMemo(
    () =>
      getAnomalyEligibilityList(state, episode, archetype, settings, Date.now(), {
        dwellSeconds,
      }),
    [archetype, dwellSeconds, episode, settings, state]
  );

  const visibleRows = eligibility.filter((row) => {
    if (filterMode === 'eligible') return row.eligible;
    if (filterMode === 'location') return row.anomaly.archetypes.includes(archetype);
    return true;
  });

  const eligibleCount = eligibility.filter((r) => r.eligible).length;
  const visits = psych.locationMemory[episode.locationId]?.visits ?? 1;
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="psychDebugTitle"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[92] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden border border-[#eab867]/60 bg-[#080c12] font-mono text-xs text-[#dce5ef] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#1f2a38] bg-[#0d141d] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Bug className="h-4 w-4 text-[#eab867]" />
            <div>
              <p id="psychDebugTitle" className="text-[11px] font-bold tracking-[0.2em] text-[#eab867]">
                ATMOSPHERE DIRECTOR // INTERNAL DEBUG INSPECTOR
              </p>
              <p className="text-[10px] text-[#8d9cb0]">
                Toggle with Ctrl+Shift+D · Manual previews are read-only and never unlock story evidence
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="border border-[#2b3847] p-1.5 text-[#9fb0c2] hover:border-[#eab867] hover:text-[#eab867]"
            aria-label="Close debug panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-0 min-w-0 flex-1 gap-4 overflow-y-auto p-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
          {/* Left column: Telemetry & Anomaly Table */}
          <div className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div className="border border-[#1f2a38] bg-[#0b111a] p-2.5">
                <p className="text-[10px] text-[#8091a4]">TENSION</p>
                <p
                  className="mt-0.5 text-sm font-bold"
                  style={{ color: TENSION_LEVEL_META[tension.level].accentHex }}
                >
                  LVL {tension.level} ({tension.score}/100)
                </p>
              </div>
              <div className="border border-[#1f2a38] bg-[#0b111a] p-2.5">
                <p className="text-[10px] text-[#8091a4]">LOCATION / ERA</p>
                <p className="mt-0.5 font-semibold">
                  {archetype.toUpperCase()} · {episode.year}
                </p>
              </div>
              <div className="border border-[#1f2a38] bg-[#0b111a] p-2.5">
                <p className="text-[10px] text-[#8091a4]">DWELL / VISITS</p>
                <p className="mt-0.5 font-semibold">
                  {dwellSeconds}s · ×{visits}
                </p>
              </div>
              <div className="border border-[#1f2a38] bg-[#0b111a] p-2.5">
                <p className="text-[10px] text-[#8091a4]">SAFETY GATE</p>
                <p className={`mt-0.5 font-bold ${gate.allowed ? 'text-[#8ad9a7]' : 'text-[#f29f78]'}`}>
                  {gate.allowed ? 'OPEN' : 'BLOCKED'}
                </p>
              </div>
            </div>

            {!gate.allowed && (
              <div className="flex items-center gap-2 border border-[#e38d66]/50 bg-[#1a100d] px-3 py-2 text-[11px] text-[#f2b399]">
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
                Gate block reason: {gate.reason}
              </div>
            )}

            <div className="border border-[#1f2a38] bg-[#0b111a] p-3">
              <p className="text-[10px] text-[#8091a4]">TENSION FACTORS</p>
              <p className="mt-1 text-[11px] text-[#c4d1de]">{tension.factors.join(' · ')}</p>
            </div>

            {/* Eligibility Table */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-bold tracking-wider text-[#6bc2be]">
                  ANOMALY REGISTRY ({eligibleCount} ELIGIBLE NOW)
                </p>
                <div className="flex items-center gap-1">
                  {(['location', 'eligible', 'all'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setFilterMode(m)}
                      className={`border px-2 py-0.5 text-[10px] uppercase ${
                        filterMode === m
                          ? 'border-[#eab867] bg-[#eab867]/15 text-[#eab867]'
                          : 'border-[#253242] text-[#8d9cb0]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={onResetCooldowns}
                    className="ml-1 inline-flex items-center gap-1 border border-[#2a3848] px-2 py-0.5 text-[10px] text-[#cbd5e1] hover:border-[#6bc2be]"
                    title="Clear anomaly cooldown timers for testing"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    COOLDOWNS
                  </button>
                </div>
              </div>

              <div className="max-h-80 space-y-1.5 overflow-y-auto pr-1">
                {visibleRows.map(({ anomaly, eligible, reason, occurrences }) => (
                  <div
                    key={anomaly.id}
                    className="flex items-center justify-between gap-2 border border-[#1c2633] bg-[#0a0f16] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className={eligible ? 'text-[#8ad9a7]' : 'text-[#8394a6]'}>
                          {eligible ? 'READY' : 'WAIT'}
                        </span>
                        <span className="truncate font-bold text-[#edf2f7]">{anomaly.title}</span>
                        <span className="text-[#728294]">
                          ({occurrences}/{anomaly.maxOccurrences})
                        </span>
                      </div>
                      <p className="truncate text-[10px] text-[#7c8da0]">
                        {eligible
                          ? `P${anomaly.priority} · LVL ${anomaly.minTension}+ · ${anomaly.perceptionEffect} · ${anomaly.audioCue}`
                          : reason}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onPreviewAnomaly(anomaly);
                        onClose();
                      }}
                      className="inline-flex shrink-0 items-center gap-1 border border-[#2d3b4d] bg-[#101824] px-2 py-1 text-[10px] text-[#eab867] hover:border-[#eab867]"
                    >
                      <Play className="h-2.5 w-2.5" />
                      PREVIEW
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right column: Quick Previews, Accessibility Sim, Seed & History */}
          <div className="space-y-4">
            <div className="space-y-2 border border-[#1f2a38] bg-[#0b111a] p-3">
              <p className="text-[10px] font-bold tracking-wider text-[#eab867]">
                DIRECT ISOLATED PREVIEWS
              </p>
              <button
                type="button"
                onClick={() => {
                  onPreviewSilence();
                  onClose();
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 border border-[#2c3b4c] bg-[#0f1722] px-3 py-1.5 text-[10px] text-[#6bc2be] hover:border-[#6bc2be]"
              >
                <VolumeX className="h-3 w-3" />
                TRIGGER PURE SILENCE DROP (3.4s)
              </button>
              <div className="grid grid-cols-2 gap-1.5">
                {TEMPORAL_ECHO_REGISTRY.slice(0, 4).map((echo) => (
                  <button
                    key={echo.id}
                    type="button"
                    onClick={() => {
                      onPreviewEcho(echo);
                      onClose();
                    }}
                    className="truncate border border-[#243242] bg-[#0a0f17] px-2 py-1 text-left text-[10px] text-[#cbd5e1] hover:border-[#6bc2be]"
                    title={echo.title}
                  >
                    Echo {echo.sourceYear}
                  </button>
                ))}
              </div>
              <div className="space-y-1 pt-1">
                <p className="text-[10px] text-[#7f90a3]">TEMPORAL DREAMS (PREVIEW ONLY)</p>
                {PSYCH_SEQUENCES.map((seq) => (
                  <button
                    key={seq.id}
                    type="button"
                    onClick={() => {
                      onPreviewSequence(seq);
                      onClose();
                    }}
                    className="block w-full truncate border border-[#243242] bg-[#0a0f17] px-2 py-1 text-left text-[10px] text-[#dbe5f0] hover:border-[#eab867]"
                  >
                    ▶ {seq.title}
                  </button>
                ))}
              </div>
            </div>

            {/* Deterministic Seed & Accessibility Sim */}
            <div className="space-y-2.5 border border-[#1f2a38] bg-[#0b111a] p-3">
              <p className="text-[10px] font-bold tracking-wider text-[#eab867]">
                SEED &amp; ACCESSIBILITY SIMULATION
              </p>
              <label className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-[#95a5b8]">PRNG Seed</span>
                <input
                  type="number"
                  value={psych.debugSeed}
                  onChange={(e) => onUpdateSeed(Number(e.target.value) || 198633)}
                  className="w-28 border border-[#283647] bg-[#070b10] px-2 py-1 text-right text-[11px]"
                />
              </label>
              <div className="flex flex-wrap gap-1">
                {(Object.keys(PSYCH_INTENSITY_META) as PsychologicalIntensityPreset[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onUpdateSettings({ psychIntensity: p })}
                    className={`border px-2 py-1 text-[10px] uppercase ${
                      eff.preset === p
                        ? 'border-[#eab867] bg-[#eab867]/15 text-[#eab867]'
                        : 'border-[#253242] text-[#8d9cb0]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-2 pt-1 text-[10px]">
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={settings.reducedMotion}
                    onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                  />
                  Reduced motion
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={settings.audioCaptions}
                    onChange={(e) => onUpdateSettings({ audioCaptions: e.target.checked })}
                  />
                  Captions
                </label>
              </div>
            </div>

            {/* Performance & Event History */}
            <div className="space-y-2 border border-[#1f2a38] bg-[#0b111a] p-3">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-bold tracking-wider text-[#6bc2be]">
                  EVENT LOGGER ({psych.eventLog.length})
                </span>
                <span className="text-[#7c8da0]">
                  Opacity ×{eff.visualOpacityScale.toFixed(2)} · Audio ×{eff.audioGainScale.toFixed(2)}
                </span>
              </div>
              <div className="max-h-40 space-y-1 overflow-y-auto text-[10px]">
                {psych.eventLog.length === 0 ? (
                  <p className="text-[#69798b]">No atmospheric events logged yet.</p>
                ) : (
                  psych.eventLog.slice(0, 15).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 border-b border-[#17202c] pb-1"
                    >
                      <span className="truncate text-[#cbd5e1]">
                        <span className="text-[#eab867]">[{ev.kind}]</span> {ev.label}
                      </span>
                      <span className="shrink-0 text-[#728294]">
                        {ev.episodeCode} · {ev.timestamp}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
