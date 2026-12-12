import { Suspense, lazy } from 'react';
import type {
  EnvironmentalAnomalyDef,
  LocationMemoryShiftDef,
  TemporalEchoDef,
} from '../../data/psychologicalData';
import type {
  AccessibilitySettings,
  AnomalyInvestigationAction,
  PerceptionEffectKind,
} from '../../types/game';
import { getEffectivePsychSettings } from '../../logic/atmosphereDirector';
import {
  Camera,
  Check,
  Eye,
  MessageSquare,
  Mic,
  Search,
  Terminal,
  VolumeX,
  X,
} from 'lucide-react';
import { AsciiMagicStage, type AsciiMagicPreset } from '../visuals/AsciiMagicStage';

const AnomalyThreeStage = lazy(() =>
  import('../visuals/AnomalyThreeStage').then((m) => ({ default: m.AnomalyThreeStage }))
);

function getAnomalyAsciiPreset(
  visualKind: EnvironmentalAnomalyDef['visualKind']
): { preset: AsciiMagicPreset; clockValue: string; accent: string } {
  switch (visualKind) {
    case 'clock_impossible':
    case 'tv_ghost':
      return { preset: 'clock_0212', clockValue: '02:12', accent: '#eab867' };
    case 'era_bleed_2052':
      return { preset: 'clock_0212', clockValue: '23:33', accent: '#e27463' };
    case 'radio_cross_decade':
    case 'voice_echo':
      return { preset: 'carrier_wave', clockValue: '86.6', accent: '#70c7c4' };
    case 'silhouette_vanish':
    case 'photo_shift':
      return { preset: 'temporal_dream', clockValue: '02:12', accent: '#eab867' };
    case 'lamp_dim':
    default:
      return { preset: 'forest_static', clockValue: '02:12', accent: '#70c7c4' };
  }
}

export interface PerceptionOverlayProps {
  settings?: Partial<AccessibilitySettings>;
  activeAnomaly: EnvironmentalAnomalyDef | null;
  activeEcho: TemporalEchoDef | null;
  activeSilenceCaption: string | null;
  memoryShift: LocationMemoryShiftDef | null;
  actionsTaken?: AnomalyInvestigationAction[];
  previewOnly?: boolean;
  suspendThreeD?: boolean;
  onAction: (anomaly: EnvironmentalAnomalyDef, action: AnomalyInvestigationAction) => void;
  onDismissAnomaly: () => void;
  onDismissEcho: () => void;
  onDismissMemoryShift: () => void;
}

const ACTION_META: Record<
  AnomalyInvestigationAction,
  { label: string; icon: typeof Eye }
> = {
  observe: { label: 'Log Observation', icon: Eye },
  photograph: { label: 'Photograph', icon: Camera },
  record: { label: 'Record Audio', icon: Mic },
  examine: { label: 'Examine Area', icon: Search },
  ask_char: { label: 'Ask Character', icon: MessageSquare },
  signalos: { label: 'SignalOS', icon: Terminal },
};

function renderDisturbanceLayer(
  effect: PerceptionEffectKind,
  opacityScale: number,
  reducedMotion: boolean,
  overlapImage?: string
) {
  if (effect === 'none' || opacityScale <= 0.05) return null;
  const base = Math.max(0.12, Math.min(1, opacityScale));

  switch (effect) {
    case 'peripheral_shadow':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{
            background:
              'radial-gradient(ellipse at 14% 58%, rgba(4,7,12,0.58) 0%, transparent 44%), radial-gradient(ellipse at 88% 42%, rgba(4,7,12,0.48) 0%, transparent 40%)',
            opacity: 0.72 * base,
          }}
        />
      );
    case 'vignette_close':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{
            boxShadow: `inset 0 0 ${Math.round(135 * base)}px rgba(3,5,10,0.82)`,
          }}
        />
      );
    case 'desaturate':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{
            backdropFilter: `saturate(${Math.max(0.35, 1 - 0.55 * base).toFixed(2)}) brightness(0.95)`,
          }}
        />
      );
    case 'focal_drift':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{
            boxShadow: 'inset 0 0 84px rgba(10,14,22,0.55)',
            backdropFilter: reducedMotion ? undefined : `contrast(${(1 + 0.08 * base).toFixed(2)})`,
          }}
        />
      );
    case 'chromatic_edge':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-700"
          style={{
            boxShadow: `inset 2px 0 18px rgba(107,194,190,${(0.24 * base).toFixed(2)}), inset -2px 0 18px rgba(227,141,102,${(0.24 * base).toFixed(2)})`,
          }}
        />
      );
    case 'analog_shift':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            opacity: 0.22 * base,
            backgroundImage:
              'repeating-linear-gradient(0deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 4px)',
          }}
        />
      );
    case 'depth_pull':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, transparent 34%, rgba(6,10,16,0.58) 100%)',
            opacity: 0.78 * base,
          }}
        />
      );
    case 'delayed_reflection':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{
            background:
              'linear-gradient(122deg, rgba(234,184,103,0.09) 0%, transparent 38%, rgba(107,194,190,0.09) 100%)',
            opacity: 0.85 * base,
          }}
        />
      );
    case 'amber_dip':
      return (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-1000"
          style={{
            background:
              'radial-gradient(circle at 62% 38%, rgba(234,184,103,0.16), rgba(12,8,4,0.48) 72%)',
            opacity: 0.75 * base,
          }}
        />
      );
    case 'temporal_overlap':
      return overlapImage ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-1000"
          style={{ opacity: 0.22 * base }}
        >
          <img
            src={overlapImage}
            alt=""
            className="h-full w-full object-cover mix-blend-screen"
            style={{ filter: 'saturate(0.45) contrast(1.2) hue-rotate(15deg)' }}
          />
        </div>
      ) : null;
  }
}

/**
 * Restrained, photosensitivity-safe psychological perception overlay rendered inside the scene viewport.
 * Never blocks hotspots, text legibility, puzzles, or navigation.
 */
export function PerceptionOverlay({
  settings,
  activeAnomaly,
  activeEcho,
  activeSilenceCaption,
  memoryShift,
  actionsTaken = [],
  previewOnly = false,
  suspendThreeD = false,
  onAction,
  onDismissAnomaly,
  onDismissEcho,
  onDismissMemoryShift,
}: PerceptionOverlayProps) {
  const eff = getEffectivePsychSettings(settings);
  const allowDistort = eff.toggles.environmentalDistortions && !eff.highVisibility;
  const showThreeStage = Boolean(activeAnomaly && allowDistort && !eff.reducedMotion && !suspendThreeD);
  const anomalyAccentHex =
    activeAnomaly?.significance === 'observer'
      ? '#e38d66'
      : activeAnomaly?.significance === 'revelation'
        ? '#eab867'
        : '#6bc2be';

  return (
    <>
      {/* Subtle perceptual effect layer (pointer-events-none) */}
      {activeAnomaly &&
        allowDistort &&
        renderDisturbanceLayer(
          activeAnomaly.perceptionEffect,
          eff.visualOpacityScale,
          eff.reducedMotion,
          activeAnomaly.overlapImage
        )}

      {/* Three.js spatial anomaly WebGL stage (suspended automatically when modals cover scene) */}
      {showThreeStage && activeAnomaly && (
        <Suspense fallback={null}>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden mix-blend-screen transition-opacity duration-700"
            style={{ opacity: Math.min(0.44, 0.36 * eff.visualOpacityScale) }}
          >
            <AnomalyThreeStage
              mode={activeAnomaly.visualKind}
              intensity01={eff.visualOpacityScale}
              reducedMotion={eff.reducedMotion}
            />
          </div>
        </Suspense>
      )}

      {/* Architectural Phase-Shift Reticle & Classification Telemetry Frame */}
      {activeAnomaly && allowDistort && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-2.5 z-[5] ${
            eff.reducedMotion ? '' : 'anom-reticle-drift'
          }`}
        >
          <span
            className="absolute top-0 left-0 h-4 w-4 border-t-2 border-l-2"
            style={{ borderColor: anomalyAccentHex }}
          />
          <span
            className="absolute top-0 right-0 h-4 w-4 border-t-2 border-r-2"
            style={{ borderColor: anomalyAccentHex }}
          />
          <span
            className="absolute bottom-0 left-0 h-4 w-4 border-b-2 border-l-2"
            style={{ borderColor: anomalyAccentHex }}
          />
          <span
            className="absolute bottom-0 right-0 h-4 w-4 border-b-2 border-r-2"
            style={{ borderColor: anomalyAccentHex }}
          />
          <div
            className="absolute top-1.5 left-6 flex items-center gap-1.5 border bg-[#060a0f]/88 px-2 py-0.5 font-mono text-[9px] tracking-[0.18em]"
            style={{ borderColor: `${anomalyAccentHex}66`, color: anomalyAccentHex }}
          >
            <span
              className="inline-block h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: anomalyAccentHex }}
            />
            <span>SIGNAL INTEGRITY // PHASE SHIFT</span>
          </div>
        </div>
      )}

      {/* Subtle procedural ASCII trace for active psychological anomalies */}
      {activeAnomaly &&
        allowDistort &&
        !eff.reducedMotion &&
        (() => {
          const cfg = getAnomalyAsciiPreset(activeAnomaly.visualKind);
          return (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 overflow-hidden mix-blend-screen transition-opacity duration-700"
              style={{ opacity: Math.min(0.22, 0.16 * eff.visualOpacityScale) }}
            >
              <AsciiMagicStage
                preset={cfg.preset}
                variant="hud"
                accentHex={cfg.accent}
                secondaryHex="#70c7c4"
                clockValue={cfg.clockValue}
                cols={44}
                rows={12}
                fps={9}
                intensity01={eff.visualOpacityScale}
                reducedMotion={eff.reducedMotion}
                className="h-full w-full"
              />
            </div>
          );
        })()}

      {/* Subtle temporal echo overlapping image + ASCII echo impression */}
      {activeEcho && allowDistort && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-1000"
          style={{ opacity: Math.min(0.24, 0.2 * eff.visualOpacityScale) }}
        >
          <img
            src={activeEcho.imageSrc}
            alt=""
            className="h-full w-full object-cover mix-blend-lighten"
            style={{
              filter:
                activeEcho.sourceYear === 1920
                  ? 'sepia(0.55) contrast(1.12)'
                  : activeEcho.sourceYear === 2052
                    ? 'saturate(0.3) contrast(1.22)'
                    : 'saturate(0.55) hue-rotate(-10deg)',
            }}
          />
          {!eff.reducedMotion && (
            <div className="absolute inset-0 flex items-center justify-center opacity-55 mix-blend-screen">
              <AsciiMagicStage
                preset={activeEcho.sourceYear === 2052 ? 'origin_octahedron' : 'forest_static'}
                variant="hud"
                accentHex={activeEcho.sourceYear === 1920 ? '#eab867' : '#70c7c4'}
                secondaryHex="#eab867"
                cols={44}
                rows={12}
                fps={9}
                intensity01={eff.visualOpacityScale}
                reducedMotion={eff.reducedMotion}
              />
            </div>
          )}
        </div>
      )}

      {/* Intentional Pure Silence whisper (no scare follows) */}
      {activeSilenceCaption && !activeAnomaly && !activeEcho && (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute bottom-3 left-1/2 z-20 flex -translate-x-1/2 items-center gap-2 border border-[#2a3644]/90 bg-[#080c12]/88 px-3.5 py-1.5 backdrop-blur-sm"
        >
          <VolumeX className="h-3.5 w-3.5 shrink-0 text-[#6bc2be]" />
          <span className="font-mono text-[11px] tracking-wide text-[#cbd5e1]">
            {activeSilenceCaption}
          </span>
        </div>
      )}

      {/* Return-visit Environmental Memory Shift strip */}
      {memoryShift && !activeAnomaly && !activeEcho && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-3 left-3 z-20 max-w-md border border-[#d99b43]/45 bg-[#0b0f15]/92 px-3.5 py-2.5 shadow-xl backdrop-blur-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] tracking-[0.18em] text-[#eab867]">
                {memoryShift.kind === 'ordinary_evolution'
                  ? 'SITE CHANGE · RETURN VISIT'
                  : memoryShift.kind === 'temporal_shift'
                    ? 'TEMPORAL SHIFT · RETURN VISIT'
                    : 'FAMILIARITY ANOMALY · RETURN VISIT'}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#f1f5f9]">
                {memoryShift.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#b5c2d1]">
                {memoryShift.detail}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissMemoryShift}
              className="shrink-0 p-1 text-[#8292a4] transition hover:text-[#f1f5f9]"
              aria-label="Dismiss location memory note"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Temporal Echo non-blocking observation strip */}
      {activeEcho && !activeAnomaly && (
        <div
          role="status"
          aria-live="polite"
          className="absolute bottom-3 left-3 z-20 max-w-lg border border-[#6bc2be]/55 bg-[#080f16]/92 px-3.5 py-2.5 shadow-xl backdrop-blur-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] font-semibold tracking-[0.18em] text-[#6bc2be]">
                {previewOnly ? 'PREVIEW · ' : ''}TEMPORAL ECHO · {activeEcho.sourceYear}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#eef4f8]">
                {activeEcho.title}
              </p>
              <p className="mt-0.5 text-[11px] leading-relaxed text-[#bfd0de]">
                {activeEcho.caption}
              </p>
              {activeEcho.optionalClueText && (
                <p className="mt-1 border-l-2 border-[#6bc2be]/50 pl-2 text-[10px] text-[#92b5c4]">
                  Note: {activeEcho.optionalClueText}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onDismissEcho}
              className="shrink-0 p-1 text-[#8292a4] transition hover:text-[#f1f5f9]"
              aria-label="Dismiss temporal echo"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active Environmental Anomaly compact investigation card (zero backdrop-blur when 3D WebGL stage is mounted) */}
      {activeAnomaly && (
        <div
          role="status"
          aria-live="polite"
          className={`absolute bottom-3 left-3 right-3 z-20 max-w-xl border p-3.5 shadow-2xl sm:right-auto ${
            showThreeStage ? 'bg-[#090d13]/96' : 'bg-[#090d13]/94 backdrop-blur-sm'
          }`}
          style={{
            borderColor:
              activeAnomaly.significance === 'observer'
                ? 'rgba(227, 141, 102, 0.7)'
                : activeAnomaly.significance === 'revelation'
                  ? 'rgba(234, 184, 103, 0.78)'
                  : 'rgba(107, 194, 190, 0.5)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p
                className="font-mono text-[10px] font-bold tracking-[0.18em]"
                style={{
                  color:
                    activeAnomaly.significance === 'observer'
                      ? '#e38d66'
                      : activeAnomaly.significance === 'revelation'
                        ? '#eab867'
                        : '#6bc2be',
                }}
              >
                {previewOnly ? 'DEBUG PREVIEW · ' : ''}
                {activeAnomaly.observerClueId
                  ? 'THE OBSERVER EFFECT · ANOMALY'
                  : `ANOMALY · ${activeAnomaly.classification.toUpperCase()}`}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#f1f5f9]">
                {activeAnomaly.title}
              </p>
            </div>
            <button
              type="button"
              onClick={onDismissAnomaly}
              className="shrink-0 p-1 text-[#8292a4] transition hover:text-[#f1f5f9]"
              aria-label="Dismiss anomaly observation"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-1 text-[11px] leading-relaxed text-[#c9d4e0]">
            {activeAnomaly.subtitle}
          </p>

          {(eff.audioCaptions || eff.highVisibility) && (
            <p className="mt-1 font-mono text-[10px] text-[#8da2b5]">
              [Alt] {activeAnomaly.accessibleAltText}
            </p>
          )}

          {activeAnomaly.investigable && !previewOnly && (
            <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
              {activeAnomaly.availableActions.map((act) => {
                const meta = ACTION_META[act];
                const Icon = meta.icon;
                const done = actionsTaken.includes(act);
                return (
                  <button
                    key={act}
                    type="button"
                    onClick={() => onAction(activeAnomaly, act)}
                    className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] tracking-wider transition ${
                      done
                        ? 'border-[#8ad9a7]/60 bg-[#0d1f16] text-[#8ad9a7]'
                        : 'border-[#2f3c4c] bg-[#101722] text-[#e2e8f0] hover:border-[#eab867] hover:text-[#eab867]'
                    }`}
                  >
                    {done ? <Check className="h-3 w-3" /> : <Icon className="h-3 w-3" />}
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {previewOnly && (
            <p className="mt-2 font-mono text-[10px] text-[#eab867]">
              Preview mode active — production evidence, journal &amp; save files are untouched.
            </p>
          )}
        </div>
      )}
    </>
  );
}
