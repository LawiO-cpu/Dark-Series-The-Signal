import { useState } from 'react';
import {
  DEFAULT_PSYCH_EFFECTS,
  PSYCH_CONTENT_NOTICE,
  PSYCH_EFFECT_LABELS,
  PSYCH_INTENSITY_META,
} from '../../data/psychologicalData';
import type {
  AccessibilitySettings,
  PsychologicalEffectCategory,
  PsychologicalIntensityPreset,
} from '../../types/game';
import { Bug, ChevronDown, ChevronRight, Info } from 'lucide-react';

interface PsychologicalSettingsBlockProps {
  settings: AccessibilitySettings;
  onUpdate: (patch: Partial<AccessibilitySettings>) => void;
  onOpenDebugInspector?: () => void;
}

const PRESET_ORDER: PsychologicalIntensityPreset[] = [
  'minimal',
  'subtle',
  'atmospheric',
  'intense',
];

export function PsychologicalSettingsBlock({
  settings,
  onUpdate,
  onOpenDebugInspector,
}: PsychologicalSettingsBlockProps) {
  const [showFineToggles, setShowFineToggles] = useState(false);
  const activePreset: PsychologicalIntensityPreset = settings.psychIntensity ?? 'atmospheric';
  const toggles = {
    ...DEFAULT_PSYCH_EFFECTS,
    ...PSYCH_INTENSITY_META[activePreset].defaultToggles,
    ...(settings.psychEffects ?? {}),
  };

  const applyPreset = (preset: PsychologicalIntensityPreset) => {
    const meta = PSYCH_INTENSITY_META[preset];
    onUpdate({
      psychIntensity: preset,
      psychEffects: { ...meta.defaultToggles },
      lightningEffects: meta.defaultToggles.lightning,
      cameraShake: meta.defaultToggles.cameraShake,
    });
  };

  const toggleEffect = (key: PsychologicalEffectCategory) => {
    const nextVal = !toggles[key];
    const patch: Partial<AccessibilitySettings> = {
      psychEffects: { ...toggles, [key]: nextVal },
    };
    if (key === 'lightning') patch.lightningEffects = nextVal;
    if (key === 'cameraShake') patch.cameraShake = nextVal;
    if (key === 'screenInterference') patch.glitchEffects = nextVal;
    onUpdate(patch);
  };

  return (
    <div className="space-y-3 border-t border-[#1f2936] pt-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[11px] font-semibold tracking-[0.18em] text-[#eab867]">
            PSYCHOLOGICAL IMMERSION &amp; COMFORT
          </p>
          <p className="mt-0.5 text-[11px] text-[#8d9cb0]">
            Adjust atmospheric uncertainty independently. Essential clues remain accessible at every setting.
          </p>
        </div>
        {import.meta.env.DEV && onOpenDebugInspector && (
          <button
            type="button"
            onClick={onOpenDebugInspector}
            className="inline-flex items-center gap-1 border border-[#263242] bg-[#0a0f16] px-2 py-1 font-mono text-[10px] text-[#7f91a6] transition hover:border-[#eab867] hover:text-[#eab867]"
            title="Internal Atmosphere Director testing console (Ctrl+Shift+D)"
          >
            <Bug className="h-3 w-3" />
            DEV INSPECTOR
          </button>
        )}
      </div>

      {/* 4 Presets */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {PRESET_ORDER.map((id) => {
          const meta = PSYCH_INTENSITY_META[id];
          const selected = activePreset === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => applyPreset(id)}
              className={`border p-2.5 text-left transition ${
                selected
                  ? 'border-[#eab867] bg-[#eab867]/14 text-[#f5e7c9]'
                  : 'border-[#1f2936] bg-[#0a0f16] text-[#aebccf] hover:border-[#344356]'
              }`}
            >
              <span className="block font-mono text-[10px] tracking-wider text-[#6bc2be]">
                {meta.badge}
              </span>
              <strong className="mt-0.5 block text-xs">{meta.label}</strong>
            </button>
          );
        })}
      </div>
      <p className="text-[11px] leading-relaxed text-[#9cb0c4]">
        {PSYCH_INTENSITY_META[activePreset].description}
      </p>

      {/* Expandable 10 individual toggles */}
      <button
        type="button"
        onClick={() => setShowFineToggles((v) => !v)}
        className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.16em] text-[#6bc2be] hover:underline"
      >
        {showFineToggles ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        {showFineToggles ? 'HIDE INDIVIDUAL EFFECT CONTROLS' : 'CUSTOMIZE INDIVIDUAL EFFECTS (10)'}
      </button>

      {showFineToggles && (
        <div className="grid gap-2 sm:grid-cols-2">
          {PSYCH_EFFECT_LABELS.map((item) => {
            const on = toggles[item.key];
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => toggleEffect(item.key)}
                aria-pressed={on}
                className={`flex items-start justify-between gap-2 border px-2.5 py-2 text-left transition ${
                  on
                    ? 'border-[#2f4558] bg-[#0c141d] text-[#e6edf5]'
                    : 'border-[#1a222d] bg-[#080c11] text-[#6f8094]'
                }`}
              >
                <div className="min-w-0">
                  <span className="block text-[11px] font-medium">{item.label}</span>
                  <span className="block text-[10px] opacity-80">{item.desc}</span>
                </div>
                <span
                  className={`shrink-0 font-mono text-[10px] font-bold ${
                    on ? 'text-[#8ad9a7]' : 'text-[#6c7b8c]'
                  }`}
                >
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Concise non-clinical Content Notice */}
      <div className="flex items-start gap-2 border border-[#1f2c3a] bg-[#090d14] p-2.5 text-[10px] leading-relaxed text-[#8fa2b5]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#eab867]" />
        <span>{PSYCH_CONTENT_NOTICE}</span>
      </div>
    </div>
  );
}
