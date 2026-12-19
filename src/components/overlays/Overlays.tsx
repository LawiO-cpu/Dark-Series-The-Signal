import { useEffect, useRef, useState, type RefObject } from 'react';
import { EPISODES } from '../../data/episodes';
import { EVIDENCE_NODES } from '../../data/world';
import { DIFFICULTY_META } from '../../data/puzzleLore';
import { PsychologicalSettingsBlock } from '../psychological/PsychologicalSettingsBlock';
import { LanguageSwitcher } from '../ui/LanguageSwitcher';
import type {
  AccessibilitySettings,
  EpisodeDef,
  GameState,
  GraphicsPreset,
  LayoutMode,
  PuzzleDifficulty,
  PuzzleProgress,
  SaveSlot,
  TextSize,
  TransitionIntensity,
} from '../../types/game';
import {
  computeCaseResolution,
  computeRoute,
  exportSaveCode,
  getGraphicsPresetPatch,
  parseImportedSave,
} from '../../state/gameReducer';
import { RELEASE_VERSION } from '../../data/environmentConfig';
import { soundEngine } from '../../audio/soundEngine';
import {
  BINDABLE_ACTION_LABELS,
  formatKeyLabel,
  resolveKeyBindings,
  type BindableActionId,
} from '../../logic/desktopInput';
import { useGamepad } from '../../hooks/useGamepad';
import {
  X,
  Volume2,
  VolumeX,
  Terminal,
  LogOut,
  Copy,
  Download,
  Upload,
  FileText,
  History,
  ShieldCheck,
  ArrowRight,
  Check,
  ChevronDown,
  Lightbulb,
  Sparkles,
  Wrench,
  SkipForward,
} from 'lucide-react';
import { AudioLevelMeter, OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import { ARCADE_MYSTERY_SECRETS, buildCaseDossierReport } from '../../data/benchmarkEnrichments';
import { PWAInstallButton } from '../pwa/PWAControls';
import type { RecoverySnapshot } from '../../state/durableStorage';
import { CloudSaveCard } from './CloudSaveCard';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

function useFocusTrap(containerRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const prevFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    if (!el.contains(document.activeElement)) {
      const focusables = el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR);
      focusables[0]?.focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || e.defaultPrevented) return;
      const focusables = Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
        (node) => node.offsetParent !== null || node === document.activeElement
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey) {
        if (document.activeElement === first || !el.contains(document.activeElement)) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last || !el.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (prevFocused && document.contains(prevFocused)) {
        prevFocused.focus();
      }
    };
  }, [containerRef]);
}

/* ========================= LANDING ACCESSIBILITY MODAL ========================= */
export function LandingSettingsModal({
  settings,
  onChange,
  onClose,
  onOpenOwnerTelemetry,
}: {
  settings: AccessibilitySettings;
  onChange: (patch: Partial<AccessibilitySettings>) => void;
  onClose: () => void;
  onOpenOwnerTelemetry?: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogRef);

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060a]/85 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="landingSettingsTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="my-auto flex max-h-[calc(100dvh-1.25rem)] w-full max-w-lg flex-col overflow-hidden border border-[#2c3849] bg-[#0c1118] shadow-2xl sm:max-h-[90dvh]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#1f2733] px-4 py-3.5 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.18em] text-[#d99b43] sm:text-[11px]">ACCESSIBILITY</p>
            <h2 id="landingSettingsTitle" className="mt-0.5 font-display text-2xl font-semibold leading-tight text-[#f0f4f8]">
              Before you enter.
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="shrink-0 p-1.5 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto cockpit-scroll px-4 py-3 text-sm sm:space-y-3 sm:px-6 sm:py-4">
          <div className="border-b border-[#1f2733] pb-3">
            <LanguageSwitcher variant="grid" />
          </div>
          <SettingToggle
            label="High Visibility"
            desc="Sharper borders and higher text contrast; disables grain"
            on={settings.highVisibility}
            onToggle={() => onChange({ highVisibility: !settings.highVisibility })}
          />
          <SettingToggle
            label="Reduced Motion"
            desc="Disables ambient transitions and pulsing effects"
            on={settings.reducedMotion}
            onToggle={() => onChange({ reducedMotion: !settings.reducedMotion })}
          />
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] py-2.5 sm:flex-nowrap sm:gap-4">
            <div className="min-w-0 flex-1">
              <strong className="block text-sm font-medium text-[#f0f4f8]">Text Size</strong>
              <small className="text-xs text-[#939fae]">Adjust reading copy without scaling the whole interface</small>
            </div>
            <select
              value={settings.textSize}
              onChange={(e) => onChange({ textSize: e.target.value as TextSize })}
              className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
            >
              <option value="compact">Compact</option>
              <option value="standard">Standard</option>
              <option value="large">Large</option>
              <option value="xlarge">Extra Large</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] py-2.5 sm:flex-nowrap sm:gap-4">
            <div className="min-w-0 flex-1">
              <strong className="block text-sm font-medium text-[#f0f4f8]">Game Page Layout</strong>
              <small className="text-xs text-[#939fae]">
                Cinematic Exploration puts a walkable investigator in a 2.5D world; Cockpit &amp; Feed offer classic Reader modes
              </small>
            </div>
            <select
              value={settings.layoutMode ?? 'cinematic'}
              onChange={(e) => onChange({ layoutMode: e.target.value as LayoutMode })}
              aria-label="Game page layout mode"
              className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
            >
              <option value="cinematic">Cinematic Exploration (Recommended)</option>
              <option value="cockpit">Reader · Compact Cockpit</option>
              <option value="feed">Reader · Classic Feed</option>
            </select>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] py-2.5 sm:flex-nowrap sm:gap-4">
            <div className="min-w-0 flex-1">
              <strong className="block text-sm font-medium text-[#f0f4f8]">Puzzle Difficulty</strong>
              <small className="text-xs text-[#939fae]">
                {DIFFICULTY_META[settings.puzzleDifficulty].stageRule}
              </small>
            </div>
            <select
              value={settings.puzzleDifficulty}
              onChange={(e) => onChange({ puzzleDifficulty: e.target.value as PuzzleDifficulty })}
              aria-label="Puzzle difficulty"
              className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
            >
              <option value="story">Listener (Story)</option>
              <option value="standard">Investigator (Staged)</option>
              <option value="archivist">Archivist (Full Cipher)</option>
            </select>
          </div>
          <SettingToggle
            label="Dyslexia-Friendly Font"
            desc="Switches reading copy to Atkinson Hyperlegible with extra spacing"
            on={settings.dyslexiaFont}
            onToggle={() => onChange({ dyslexiaFont: !settings.dyslexiaFont })}
          />
          <SettingToggle
            label="Game Audio"
            desc="Generated ambience, signal tones, and puzzle feedback"
            on={settings.audioEnabled}
            onToggle={() => onChange({ audioEnabled: !settings.audioEnabled })}
          />
          <SettingToggle
            label="Radio Voice Readout"
            desc="Optional synthesized speech readout for cassette transcripts"
            on={settings.voiceBroadcasts}
            onToggle={() => onChange({ voiceBroadcasts: !settings.voiceBroadcasts })}
          />
          <SettingToggle
            label="Audio Captions"
            desc="Show important non-speech sound cues & environmental subtitles"
            on={settings.audioCaptions}
            onToggle={() => onChange({ audioCaptions: !settings.audioCaptions })}
          />
          <SettingToggle
            label="Broadcast Anonymous Region"
            desc="Share your coarse city/region on the public Global Relays world map (no IP or GPS stored)"
            on={settings.broadcastLocation ?? true}
            onToggle={() => onChange({ broadcastLocation: !(settings.broadcastLocation ?? true) })}
          />
          <GraphicsCinematicBlock settings={settings} onUpdate={onChange} />

          <section
            aria-label="Copyright and proprietary license"
            className="mt-2 space-y-1.5 border border-[#1a222d] bg-[#070a0f] p-3 font-mono text-[10px] leading-relaxed text-[#8392a5]"
          >
            <strong className="block tracking-[0.14em] text-[#cbd5e1]">
              Copyright © 2026 Lawi Osino Odera. All Rights Reserved.
            </strong>
            <p className="text-[#939fae]">DARK SERIES: SIGNAL 1986</p>
            <p>
              This software, including its original source code, narrative, characters, artwork, visual design, puzzles and associated creative materials, is proprietary intellectual property.
            </p>
            <p>
              No part of this project may be copied, reproduced, modified, redistributed, commercially exploited or republished without prior written permission from the copyright holder. Unauthorized redistribution or creation of derivative works is prohibited, except where expressly permitted by applicable law.
            </p>
          </section>
        </div>

        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-[#1f2733] bg-[#090d14] px-4 py-3 text-[11px] text-[#667282] sm:px-6">
          <span>Preferences save locally and can be adjusted anytime from Pause.</span>
          <div className="flex items-center gap-3">
            {onOpenOwnerTelemetry && (
              <button
                type="button"
                onClick={onOpenOwnerTelemetry}
                className="inline-flex min-h-[36px] items-center px-1.5 font-mono text-[10px] tracking-widest text-[#667282] underline decoration-[#2c3849] underline-offset-4 transition-colors touch-manipulation hover:text-[#d99b43] sm:min-h-0 sm:px-0"
              >
                OPERATOR
              </button>
            )}
            <span className="font-mono text-[10px] tracking-widest text-[#939fae]">SIGNAL 1986 · {RELEASE_VERSION}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function GraphicsCinematicBlock({
  settings,
  onUpdate,
  onOpenDebugInspector,
}: {
  settings: AccessibilitySettings;
  onUpdate: (patch: Partial<AccessibilitySettings>) => void;
  onOpenDebugInspector?: () => void;
}) {
  const presets: { id: GraphicsPreset; label: string; hint: string }[] = [
    { id: 'performance', label: 'Performance', hint: 'Minimal motion & fast cuts' },
    { id: 'balanced', label: 'Balanced', hint: 'Recommended atmosphere' },
    { id: 'cinematic', label: 'Cinematic', hint: 'Full mist, rain & camera' },
  ];

  return (
    <div className="mt-2 space-y-2 border border-[#1f2937] bg-[#080c12] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong className="block font-mono text-[11px] tracking-[0.18em] text-[#eab867]">
            GRAPHICS &amp; CINEMATIC WORLD
          </strong>
          <small className="text-xs text-[#939fae]">
            Low-poly 3D scenes stay active across all modes
          </small>
        </div>
        <span className="font-mono text-[10px] tracking-widest text-[#70c7c4]">
          {(settings.graphicsPreset ?? 'balanced').toUpperCase()}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-1.5 pt-1">
        {presets.map((p) => {
          const active = (settings.graphicsPreset ?? 'balanced') === p.id;
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={active}
              onClick={() => onUpdate(getGraphicsPresetPatch(p.id))}
              className={`border px-2 py-2 text-left transition-colors ${
                active
                  ? 'border-[#d99b43] bg-[#d99b43]/16 text-[#f7dfad]'
                  : 'border-[#253040] bg-[#0b1017] text-[#b4c0cf] hover:border-[#5ba4a4]'
              }`}
            >
              <span className="block font-mono text-[11px] font-semibold">{p.label}</span>
              <span className="mt-0.5 block text-[10px] leading-tight text-[#939fae]">{p.hint}</span>
            </button>
          );
        })}
      </div>

      <div className="pt-1">
        <SettingToggle
          label="Cinematic Camera"
          desc="Slow establishing drift, depth parallax & evidence push-in (locked during puzzles & dialogue)"
          on={settings.cinematicCamera ?? true}
          onToggle={() => onUpdate({ cinematicCamera: !(settings.cinematicCamera ?? true) })}
        />
        <SettingToggle
          label="Camera Shake"
          desc="Subtle micro-shake during distant thunder & major discoveries"
          on={settings.cameraShake ?? true}
          onToggle={() => onUpdate({ cameraShake: !(settings.cameraShake ?? true) })}
        />
        <SettingToggle
          label="Environmental Particles"
          desc="Location-specific rain, window condensation, mist, drips, steam & dust motes"
          on={settings.environmentalParticles ?? true}
          onToggle={() => onUpdate({ environmentalParticles: !(settings.environmentalParticles ?? true) })}
        />
        <SettingToggle
          label="Lightning Effects"
          desc="Occasional restrained sky illumination during storms (non-strobing)"
          on={settings.lightningEffects ?? true}
          onToggle={() => onUpdate({ lightningEffects: !(settings.lightningEffects ?? true) })}
        />
        <SettingToggle
          label="Film Grain"
          desc="Subtle 1986 analog 35mm texture overlay"
          on={settings.filmGrain ?? true}
          onToggle={() => onUpdate({ filmGrain: !(settings.filmGrain ?? true) })}
        />
        <SettingToggle
          label="CRT Scanlines"
          desc="Faint horizontal phosphor line overlay"
          on={settings.crtScanlines ?? true}
          onToggle={() => onUpdate({ crtScanlines: !(settings.crtScanlines ?? true) })}
        />
        <SettingToggle
          label="Cinematic Letterboxing"
          desc="Restrained frame bars during major temporal shifts, dialogue & revelations"
          on={settings.letterboxing ?? true}
          onToggle={() => onUpdate({ letterboxing: !(settings.letterboxing ?? true) })}
        />
        <SettingToggle
          label="Typewriter Dialogue"
          desc="Character-by-character conversation pacing (click quote anytime to reveal immediately)"
          on={settings.typewriterDialogue ?? true}
          onToggle={() => onUpdate({ typewriterDialogue: !(settings.typewriterDialogue ?? true) })}
        />
        <SettingToggle
          label="Detailed Relationship Metrics"
          desc="Optional numeric gauges alongside narrative descriptors (never reveals hidden motives)"
          on={settings.showDetailedRelationshipStats ?? false}
          onToggle={() =>
            onUpdate({
              showDetailedRelationshipStats: !(settings.showDetailedRelationshipStats ?? false),
            })
          }
        />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 sm:flex-nowrap sm:gap-4">
          <div className="min-w-0 flex-1">
            <strong className="block text-sm font-medium text-[#f0f4f8]">Transition Intensity</strong>
            <small className="block text-xs text-[#939fae]">
              Controls speed of room, building, CRT &amp; temporal transitions (all major cuts skippable)
            </small>
          </div>
          <select
            value={settings.transitionIntensity ?? 'normal'}
            onChange={(e) => onUpdate({ transitionIntensity: e.target.value as TransitionIntensity })}
            aria-label="Transition intensity"
            className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
          >
            <option value="fast">Fast</option>
            <option value="normal">Normal</option>
            <option value="cinematic">Cinematic</option>
          </select>
        </div>
        <DesktopControllerSettingsBlock settings={settings} onUpdate={onUpdate} />
        <PsychologicalSettingsBlock
          settings={settings}
          onUpdate={onUpdate}
          onOpenDebugInspector={onOpenDebugInspector}
        />
      </div>
    </div>
  );
}

const REBINDABLE_ORDER: BindableActionId[] = [
  'moveUp',
  'moveDown',
  'moveLeft',
  'moveRight',
  'interact',
  'flashlight',
  'radio',
];

function DesktopControllerSettingsBlock({
  settings,
  onUpdate,
}: {
  settings: AccessibilitySettings;
  onUpdate: (patch: Partial<AccessibilitySettings>) => void;
}) {
  const { connected, controllerName, inputMode } = useGamepad({
    enabled: true,
    deadZone: settings.gamepadDeadZone ?? 0.18,
    sensitivity: settings.gamepadSensitivity ?? 1,
  });
  const [rebinding, setRebinding] = useState<BindableActionId | null>(null);
  const bindings = resolveKeyBindings(settings.keyBindings);
  const hudScale = settings.hudScale ?? 1;
  const deadZone = settings.gamepadDeadZone ?? 0.18;
  const sensitivity = settings.gamepadSensitivity ?? 1;

  useEffect(() => {
    if (!rebinding) return;
    const onCapture = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.key === 'Escape') {
        setRebinding(null);
        return;
      }
      onUpdate({
        keyBindings: {
          ...(settings.keyBindings ?? {}),
          [rebinding]: e.key,
        },
      });
      setRebinding(null);
    };
    window.addEventListener('keydown', onCapture, true);
    return () => window.removeEventListener('keydown', onCapture, true);
  }, [rebinding, settings.keyBindings, onUpdate]);

  return (
    <div className="mt-3 space-y-2.5 border border-[#233244] bg-[#070b11] p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <strong className="block font-mono text-[11px] tracking-[0.18em] text-[#eab867]">
            DESKTOP HUD &amp; CONTROLLER
          </strong>
          <small className="text-xs text-[#939fae]">
            Active input: {inputMode.toUpperCase()}
            {connected && controllerName ? ` · ${controllerName.slice(0, 32)}` : ' · No controller detected'}
          </small>
        </div>
      </div>

      <SettingToggle
        label="Immersive HUD"
        desc="Gently dims stage UI bars when idle; full opacity on hover or focus"
        on={Boolean(settings.immersiveHud ?? false)}
        onToggle={() => onUpdate({ immersiveHud: !settings.immersiveHud })}
      />

      <div className="space-y-1 border-b border-[#1a222d] py-2">
        <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
          <span>HUD Scale</span>
          <span className="font-mono text-[11px] text-[#eab867]">{Math.round(hudScale * 100)}%</span>
        </div>
        <input
          type="range"
          min={85}
          max={125}
          step={5}
          value={Math.round(hudScale * 100)}
          aria-label="HUD scale percentage"
          onChange={(e) => onUpdate({ hudScale: Number(e.target.value) / 100 })}
          className="signal-slider w-full"
        />
      </div>

      <div className="grid grid-cols-1 gap-2 border-b border-[#1a222d] py-2 sm:grid-cols-2">
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
            <span>Stick Dead Zone</span>
            <span className="font-mono text-[11px] text-[#70c7c4]">{Math.round(deadZone * 100)}%</span>
          </div>
          <input
            type="range"
            min={8}
            max={40}
            step={2}
            value={Math.round(deadZone * 100)}
            aria-label="Controller stick dead zone"
            onChange={(e) => onUpdate({ gamepadDeadZone: Number(e.target.value) / 100 })}
            className="signal-slider w-full"
          />
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs text-[#cbd5e1]">
            <span>Stick Sensitivity</span>
            <span className="font-mono text-[11px] text-[#70c7c4]">{sensitivity.toFixed(1)}×</span>
          </div>
          <input
            type="range"
            min={6}
            max={16}
            step={1}
            value={Math.round(sensitivity * 10)}
            aria-label="Controller stick sensitivity"
            onChange={(e) => onUpdate({ gamepadSensitivity: Number(e.target.value) / 10 })}
            className="signal-slider w-full"
          />
        </div>
      </div>

      <div className="pt-1">
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-mono text-[10px] tracking-[0.14em] text-[#9fb0c2]">KEY BINDINGS</span>
          <button
            type="button"
            onClick={() => onUpdate({ keyBindings: undefined })}
            className="font-mono text-[10px] text-[#70c7c4] underline-offset-2 hover:underline"
          >
            Reset Defaults
          </button>
        </div>
        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {REBINDABLE_ORDER.map((action) => (
            <button
              key={action}
              type="button"
              onClick={() => setRebinding(rebinding === action ? null : action)}
              className={`flex min-h-[34px] items-center justify-between border px-2.5 py-1.5 text-left text-xs transition-colors ${
                rebinding === action
                  ? 'border-[#eab867] bg-[#21190b] text-[#f7dfad]'
                  : 'border-[#253040] bg-[#0b1017] text-[#cbd5e1] hover:border-[#5ba4a4]'
              }`}
            >
              <span className="truncate">{BINDABLE_ACTION_LABELS[action]}</span>
              <span className="ml-2 shrink-0 font-mono text-[11px] text-[#eab867]">
                {rebinding === action ? 'Press key…' : formatKeyLabel(bindings[action])}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function SettingToggle({
  label,
  desc,
  on,
  onToggle,
}: {
  label: string;
  desc?: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-[#1a222d] py-2.5 sm:gap-4">
      <div className="min-w-0 flex-1">
        <strong className="block text-sm font-medium text-[#f0f4f8]">{label}</strong>
        {desc && <small className="block text-xs leading-snug text-[#939fae]">{desc}</small>}
      </div>
      <button
        type="button"
        aria-pressed={on}
        onClick={onToggle}
        className={`min-w-[68px] shrink-0 border px-3 py-1.5 font-mono text-xs transition-colors sm:min-w-[74px] ${
          on
            ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
            : 'border-[#2c3849] bg-[#070a0f] text-[#939fae] hover:text-[#e6eaef]'
        }`}
      >
        {on ? 'ON' : 'OFF'}
      </button>
    </div>
  );
}

/* ========================= RETURN RECAP 3-BEAT MODAL ========================= */
export function ReturnRecapModal({
  state,
  onResume,
  onOpenCaseFile,
  onClose,
}: {
  state: GameState;
  onResume: () => void;
  onOpenCaseFile: () => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogRef);

  const ep = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const latestEvidence = state.discoveredEvidence
    .slice(-3)
    .map((id) => EVIDENCE_NODES.find((e) => e.id === id)?.title)
    .filter(Boolean) as string[];
  const lastConsequence = state.consequences[state.consequences.length - 1];

  const puzzleSolved = !!state.puzzleState[ep.puzzle.id]?.solved;
  const chosen = !!state.episodeDecisions[ep.id];
  const pending = state.pendingOutcomeEpisodeId === ep.id;
  const inspected = (state.inspectedHotspots[ep.id] ?? []).length;

  let activeTitle = ep.puzzle.title;
  let activeSummary = ep.puzzle.summary;
  if (pending) {
    activeTitle = `Outcome ready · ${ep.title}`;
    activeSummary = `You recorded your decision for ${ep.code}. Resume to review the consequence and advance forward.`;
  } else if (chosen) {
    activeTitle = `Ready to continue`;
    activeSummary = `Your choice for ${ep.code} is logged. Open the scene to proceed to the next transmission or revisit notes.`;
  } else if (puzzleSolved && inspected >= ep.minInspectToDecide) {
    activeTitle = ep.decisionTitle;
    activeSummary = ep.decisionContext;
  } else if (puzzleSolved) {
    const remaining = ep.minInspectToDecide - inspected;
    activeTitle = `Inspect ${remaining} more clue${remaining === 1 ? '' : 's'}`;
    activeSummary = `${ep.puzzle.title} is cleared. Examine ${remaining} more hotspot${remaining === 1 ? '' : 's'} at ${ep.locationLabel} to unlock the episode decision.`;
  }

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060a]/88 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="returnRecapTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="my-auto flex max-h-[calc(100dvh-1.25rem)] w-full max-w-3xl flex-col overflow-hidden border border-[#2c3849] bg-[#0c1118] shadow-2xl sm:max-h-[90dvh]"
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#1f2733] px-4 py-3 sm:px-7 sm:py-5">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.18em] text-[#d99b43] sm:text-xs">PREVIOUSLY · SIGNAL 1986</p>
            <h2
              id="returnRecapTitle"
              className="mt-0.5 font-display text-2xl font-semibold leading-tight text-[#f0f4f8] sm:text-3xl"
            >
              Your investigation, in three beats.
            </h2>
            <p className="mt-0.5 font-mono text-[11px] text-[#939fae] sm:text-xs">
              Season {ep.season} · Episode {ep.episodeNum} · {ep.title} ({ep.year})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recap"
            className="shrink-0 p-1.5 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll px-4 py-3 sm:px-7 sm:py-5">
          <div className="grid gap-2.5 sm:gap-4 md:grid-cols-3">
            <article className="space-y-1.5 border border-[#1f2733] bg-[#070a0f] p-3 sm:space-y-2 sm:p-4">
              <span className="font-mono text-[10px] text-[#939fae]">01 · WHAT HAPPENED</span>
              <strong className="block text-sm text-[#f0f4f8]">The signal carried you here.</strong>
              <p className="text-xs leading-relaxed text-[#a9b4c2]">
                {lastConsequence ? lastConsequence.text : `You answered 86.6 FM at ${ep.locationLabel} in ${ep.year}.`}
              </p>
            </article>
            <article className="space-y-1.5 border border-[#1f2733] bg-[#070a0f] p-3 sm:space-y-2 sm:p-4">
              <span className="font-mono text-[10px] text-[#939fae]">02 · WHAT YOU KNOW</span>
              <strong className="block text-sm text-[#f0f4f8]">Evidence carried forward</strong>
              {latestEvidence.length === 0 ? (
                <p className="text-xs text-[#667282]">No evidence logged yet.</p>
              ) : (
                <ul className="space-y-1 text-xs text-[#cbd5e1]">
                  {latestEvidence.map((t) => <li key={t}>· {t}</li>)}
                </ul>
              )}
            </article>
            <article className="space-y-1.5 border border-[#d99b43]/50 bg-[#14110c] p-3 sm:space-y-2 sm:p-4">
              <span className="font-mono text-[10px] text-[#d99b43]">03 · WHAT YOU WERE DOING</span>
              <strong className="block text-sm text-[#f0f4f8]">{activeTitle}</strong>
              <p className="text-xs leading-relaxed text-[#cbd5e1]">{activeSummary}</p>
            </article>
          </div>
          {(() => {
            const latestRel = state.relationshipLog?.[0];
            const activePromises = (state.promises ?? []).filter((p) => p.status === 'active');
            const contraCount = (state.discoveredContradictions ?? []).length;
            if (!latestRel && activePromises.length === 0 && contraCount === 0) return null;
            return (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border border-[#1f2937] bg-[#080c12] px-3.5 py-2.5 text-xs">
                <div className="min-w-0 flex-1">
                  <span className="font-mono text-[10px] tracking-wider text-[#5ba4a4]">
                    RECENT RELATIONSHIP SHIFT ·{' '}
                  </span>
                  <span className="text-[#cbd5e1]">
                    {latestRel
                      ? `${latestRel.episodeCode}: ${latestRel.text}`
                      : activePromises[0]
                      ? `Open promise (${activePromises[0].madeInEpisode}): ${activePromises[0].summary}`
                      : `${contraCount} witness discrepancy recorded.`}
                  </span>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2 font-mono text-[10px] text-[#939fae]">
                  {activePromises.length > 0 && (
                    <span className="border border-[#d99b43]/40 bg-[#16120b] px-2 py-0.5 text-[#f7cf80]">
                      {activePromises.length} OPEN PROMISE{activePromises.length === 1 ? '' : 'S'}
                    </span>
                  )}
                  {contraCount > 0 && (
                    <span className="border border-[#5ba4a4]/40 bg-[#091619] px-2 py-0.5 text-[#9ee0d8]">
                      {contraCount} CONTRADICTION{contraCount === 1 ? '' : 'S'}
                    </span>
                  )}
                </div>
              </div>
            );
          })()}
        </div>

        <div className="shrink-0 space-y-2 border-t border-[#1f2733] bg-[#090d14] px-4 py-3 sm:px-7 sm:py-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-3">
            <button
              type="button"
              onClick={onResume}
              className="w-full bg-[#d99b43] px-5 py-2.5 text-center text-xs font-semibold tracking-widest text-[#07090d] hover:bg-[#eab867] sm:w-auto sm:px-6"
            >
              RESUME INVESTIGATION
            </button>
            <button
              type="button"
              onClick={onOpenCaseFile}
              className="w-full border border-[#2c3849] bg-[#131922] px-5 py-2.5 text-center text-xs font-medium text-[#e6eaef] hover:border-[#d99b43] sm:w-auto"
            >
              Review Case File
            </button>
          </div>
          <p className="text-[10px] text-[#667282] sm:text-[11px]">
            This recap uses only evidence and progress already recorded in your local save.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ========================= PAUSE OVERLAY ========================= */
export function PauseOverlay({
  state,
  settings,
  slots,
  recoverySnapshots = [],
  storagePersisted = null,
  onRestoreSnapshot,
  onClose,
  onQuickSave,
  onSaveSlot,
  onLoadSlot,
  onDeleteSlot,
  onImportSave,
  onUpdateSettings,
  onOpenArcade,
  onOpenChapterSelect,
  onReturnTitle,
  onResetTimeline,
  onOpenDebugInspector,
  onOpenGlobalMap,
}: {
  state: GameState;
  settings: AccessibilitySettings;
  slots: (SaveSlot | null)[];
  recoverySnapshots?: RecoverySnapshot[];
  storagePersisted?: boolean | null;
  onRestoreSnapshot?: (snapshot: RecoverySnapshot) => void;
  onClose: () => void;
  onQuickSave: () => void;
  onSaveSlot: (slot: 1 | 2 | 3) => void;
  onLoadSlot: (slot: 1 | 2 | 3) => void;
  onDeleteSlot: (slot: 1 | 2 | 3) => void;
  onImportSave: (imported: GameState) => void;
  onUpdateSettings: (patch: Partial<AccessibilitySettings>) => void;
  onOpenArcade: () => void;
  onOpenChapterSelect: () => void;
  onReturnTitle: () => void;
  onResetTimeline: () => void;
  onOpenDebugInspector?: () => void;
  onOpenGlobalMap?: () => void;
}) {
  const dialogRef = useRef<HTMLElement | null>(null);
  useFocusTrap(dialogRef);

  const [tab, setTab] = useState<'main' | 'saves' | 'settings'>('main');
  const [confirmReset, setConfirmReset] = useState(false);
  const [importText, setImportText] = useState('');
  const [transferMsg, setTransferMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const ep = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const route = computeRoute(state);
  const casePct = computeCaseResolution(state);

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060a]/88 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pauseTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="my-auto flex max-h-[calc(100dvh-1.25rem)] w-full max-w-2xl flex-col overflow-hidden border border-[#2c3849] bg-[#0c1118] shadow-2xl sm:max-h-[90dvh]"
      >
        <div className="shrink-0 space-y-3 border-b border-[#1f2733] px-4 pt-3.5 pb-2.5 sm:px-6 sm:pt-5 sm:pb-3">
          <header className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.18em] text-[#d99b43] sm:text-[11px]">GAME PAUSED</p>
              <h2 id="pauseTitle" className="mt-0.5 font-display text-2xl font-semibold leading-tight text-[#f0f4f8] sm:text-3xl">
                Signal suspended.
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Resume game"
              className="shrink-0 p-1.5 text-[#939fae] hover:text-[#f0f4f8]"
            >
              <X className="h-5 w-5" />
            </button>
          </header>

          <div className="flex flex-wrap items-center justify-between gap-3 border border-[#1f2733] bg-[#070a0f] px-3 py-2 sm:px-4 sm:py-2.5">
            <div className="min-w-0 flex-1">
              <span className="font-mono text-[10px] text-[#939fae]">CURRENT EPISODE</span>
              <strong className="block truncate text-sm text-[#f0f4f8]">{ep.code} · {ep.title}</strong>
              <small className="block truncate text-[11px] text-[#939fae] sm:text-xs">{ep.locationLabel} · {ep.year}</small>
            </div>
            <div className="flex shrink-0 gap-4 font-mono text-right tabular-nums sm:gap-6">
              <div><strong className="block text-xs text-[#eab867] sm:text-sm">{route.id}</strong><span className="text-[10px] text-[#667282]">ROUTE</span></div>
              <div><strong className="block text-xs text-[#f0f4f8] sm:text-sm">{casePct}%</strong><span className="text-[10px] text-[#667282]">CASE</span></div>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 sm:flex" role="tablist">
            {(['main', 'saves', 'settings'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={`whitespace-nowrap px-2 py-1.5 font-mono text-[11px] uppercase sm:px-4 sm:text-xs ${
                  tab === t ? 'border border-[#323e50] bg-[#1a222f] text-[#eab867]' : 'border border-transparent text-[#939fae]'
                }`}
              >
                {t === 'main' ? 'Menu' : t === 'saves' ? 'Save / Load' : 'Settings'}
              </button>
            ))}
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll px-4 py-3.5 sm:px-6 sm:py-5">
        {tab === 'main' && (
          <div className="space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button type="button" onClick={onClose} className="sm:col-span-2 bg-[#d99b43] py-3 text-xs font-semibold tracking-widest text-[#07090d] hover:bg-[#eab867]">
                RESUME INVESTIGATION
              </button>
              <button type="button" onClick={onQuickSave} className="border border-[#2c3849] bg-[#131922] py-2.5 text-xs font-medium text-[#e6eaef] hover:border-[#d99b43]">
                Quick Save
              </button>
              <button type="button" onClick={onOpenArcade} className="border border-[#2c3849] bg-[#131922] py-2.5 text-xs font-medium text-[#e6eaef] hover:border-[#d99b43]">
                Orbit Arcade
              </button>
              <button type="button" onClick={onOpenChapterSelect} className="border border-[#2c3849] bg-[#131922] py-2.5 text-xs font-medium text-[#e6eaef] hover:border-[#d99b43]">
                Chapter Select
              </button>
              {onOpenGlobalMap && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenGlobalMap();
                  }}
                  className="min-h-[44px] border border-[#2c3849] bg-[#131922] py-2.5 text-xs font-medium text-[#9ff3ea] touch-manipulation hover:border-[#5ce1d4]"
                >
                  Global Relays Map
                </button>
              )}
              <button
                type="button"
                onClick={onReturnTitle}
                className={`${onOpenGlobalMap ? 'sm:col-span-2 ' : ''}min-h-[44px] border border-[#2c3849] bg-[#131922] py-2.5 text-xs font-medium text-[#e6eaef] touch-manipulation hover:border-[#d99b43]`}
              >
                Return to Title
              </button>
            </div>
            <p className="font-mono text-[11px] text-[#667282]">
              AUTOSAVE · {state.lastSavedAt ? `Last saved ${state.lastSavedAt}` : 'Saved automatically on every discovery.'}
            </p>
          </div>
        )}

        {tab === 'saves' && (
          <div className="space-y-3">
            <p className="text-xs text-[#939fae]">Three independent local slots. Loading restores that exact investigation snapshot.</p>
            {([1, 2, 3] as const).map((num) => {
              const slot = slots[num - 1];
              return (
                <div key={num} className="flex flex-wrap items-center justify-between gap-3 border border-[#1f2733] bg-[#070a0f] p-4">
                  <div>
                    <span className="font-mono text-[10px] text-[#d99b43]">SLOT 0{num}</span>
                    {slot ? (
                      <>
                        <strong className="block text-sm text-[#f0f4f8]">
                          {slot.playerName} · {slot.episodeCode} · {slot.episodeTitle}
                        </strong>
                        <small className="font-mono text-[11px] text-[#667282]">
                          {slot.route} · Case {slot.casePct}% · {slot.savedAt}
                        </small>
                      </>
                    ) : (
                      <strong className="block text-sm text-[#667282]">Empty slot</strong>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => onSaveSlot(num)}
                      className="border border-[#d99b43]/60 px-3 py-1.5 font-mono text-xs text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                    >
                      Save
                    </button>
                    {slot && (
                      <>
                        <button
                          type="button"
                          onClick={() => onLoadSlot(num)}
                          className="border border-[#2c3849] bg-[#131922] px-3 py-1.5 font-mono text-xs text-[#e6eaef] hover:border-[#5ba4a4]"
                        >
                          Load
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSlot(num)}
                          className="border border-[#3d2522] px-2.5 py-1.5 font-mono text-xs text-[#c75a4a]"
                        >
                          Clear
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            <div className="flex flex-wrap items-center justify-between gap-2 border border-[#233238] bg-[#081115] px-3.5 py-2.5 font-mono text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#8fd4d0]">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                OFFLINE VAULT MIRROR · ACTIVE (INDEXEDDB + LOCAL)
              </span>
              <span className="text-[#9fb0c2]">
                {storagePersisted === true
                  ? 'PERSISTENT STORAGE LOCKED'
                  : storagePersisted === false
                  ? 'BROWSER-MANAGED EVICTION'
                  : 'LOCAL DEVICE STORAGE'}
              </span>
            </div>

            <CloudSaveCard
              state={state}
              episodeCode={ep.code}
              episodeTitle={ep.title}
              casePct={casePct}
              onRestoreCloudState={onImportSave}
            />

            {onRestoreSnapshot && (
              <details className="border border-[#232d3b] bg-[#070a0f] p-3.5 sm:p-4">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-1 font-mono text-xs text-[#9ee0d8]">
                  <span className="inline-flex items-center gap-1.5">
                    <History className="h-3.5 w-3.5 shrink-0" />
                    AUTOMATIC RECOVERY SNAPSHOTS ({recoverySnapshots.length}/5)
                  </span>
                  <span className="text-[10px] text-[#8c9bae]">ROLLING LOCAL JOURNAL</span>
                </summary>
                <div className="mt-3 space-y-2 text-xs">
                  <p className="text-[#9fb0c2]">
                    Saved automatically on episode transitions, solved locks, decisions, and quick saves. Your current timeline is backed up right before restoring.
                  </p>
                  {recoverySnapshots.length === 0 ? (
                    <p className="border border-[#1c2532] bg-[#0a0f16] px-3 py-2.5 font-mono text-[11px] text-[#8c9bae]">
                      No snapshots recorded yet. Advance an episode, solve a lock, or press Quick Save.
                    </p>
                  ) : (
                    recoverySnapshots.map((snap) => (
                      <div
                        key={snap.id}
                        className="flex flex-wrap items-center justify-between gap-2 border border-[#1f2937] bg-[#0b111a] px-3 py-2.5"
                      >
                        <div>
                          <span className="font-mono text-[10px] text-[#e8ac4e]">
                            {snap.reasonLabel.toUpperCase()} · {snap.createdAtLabel}
                          </span>
                          <strong className="block text-xs text-[#f1f5f9]">
                            {snap.episodeCode} · {snap.episodeTitle}
                          </strong>
                          <small className="font-mono text-[10px] text-[#8c9bae]">
                            Case {snap.casePct}% · Evidence {snap.state.discoveredEvidence.length}
                          </small>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRestoreSnapshot(snap)}
                          className="border border-[#5ba4a4]/70 bg-[#0d1d20] px-3 py-1 font-mono text-[11px] text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d]"
                        >
                          Restore
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </details>
            )}

            <details className="mt-2 border border-[#232d3b] bg-[#070a0f] p-4">
              <summary className="cursor-pointer font-mono text-xs text-[#eab867]">
                BACKUP &amp; TRANSFER SAVE · EXPORT / IMPORT JSON
              </summary>
              <div className="mt-3 space-y-3 text-xs">
                <p className="text-[#939fae]">
                  Copy or download your current investigation as a local file to back it up or continue on another browser.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const code = exportSaveCode(state);
                      navigator.clipboard?.writeText(code).then(
                        () => setTransferMsg({ ok: true, text: 'Save JSON copied to clipboard.' }),
                        () => {
                          setImportText(code);
                          setTransferMsg({ ok: true, text: 'Clipboard blocked — full save JSON placed in the box below.' });
                        }
                      );
                    }}
                    className="inline-flex items-center gap-1.5 border border-[#d99b43]/60 px-3 py-1.5 font-mono text-[11px] text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Save JSON
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const code = exportSaveCode(state);
                      const blob = new Blob([code], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `signal1986-${ep.id}-save.json`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
                      setTransferMsg({ ok: true, text: `Downloaded signal1986-${ep.id}-save.json.` });
                    }}
                    className="inline-flex items-center gap-1.5 border border-[#2c3849] bg-[#131922] px-3 py-1.5 font-mono text-[11px] text-[#e6eaef] hover:border-[#5ba4a4]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Save
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const report = buildCaseDossierReport(state, state.lastEndingId ?? undefined);
                      const blob = new Blob([report], { type: 'text/plain;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `signal1986-case-dossier-${ep.id}.txt`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
                      setTransferMsg({ ok: true, text: `Exported readable dossier signal1986-case-dossier-${ep.id}.txt.` });
                    }}
                    className="inline-flex items-center gap-1.5 border border-[#3a4f52] bg-[#0b1518] px-3 py-1.5 font-mono text-[11px] text-[#9ee0d8] hover:border-[#5ba4a4]"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    Export Case Dossier (.txt)
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 border border-[#2c3849] bg-[#131922] px-3 py-1.5 font-mono text-[11px] text-[#e6eaef] hover:border-[#d99b43]">
                    <Upload className="h-3.5 w-3.5" />
                    Load File
                    <input
                      type="file"
                      accept=".json,application/json,text/plain"
                      className="sr-only"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        file.text().then((txt) => {
                          const res = parseImportedSave(txt);
                          if (res.ok) {
                            onImportSave(res.state);
                            setTransferMsg({ ok: true, text: 'Save file imported.' });
                          } else {
                            setTransferMsg({ ok: false, text: res.error });
                          }
                        });
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                <div className="space-y-2 pt-1">
                  <textarea
                    rows={3}
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="Paste exported Signal 1986 save JSON here..."
                    className="w-full border border-[#253040] bg-[#04060a] p-2.5 font-mono text-[11px] text-[#cbd5e1] outline-none focus:border-[#d99b43]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const res = parseImportedSave(importText);
                      if (res.ok) {
                        setImportText('');
                        onImportSave(res.state);
                        setTransferMsg({ ok: true, text: 'Save restored successfully.' });
                      } else {
                        setTransferMsg({ ok: false, text: res.error });
                      }
                    }}
                    className="border border-[#5ba4a4]/70 bg-[#0d1d20] px-3.5 py-1.5 font-mono text-[11px] text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d]"
                  >
                    Restore Pasted Save
                  </button>
                </div>

                {transferMsg && (
                  <p className={`font-mono text-[11px] ${transferMsg.ok ? 'text-[#77c294]' : 'text-[#e07b6b]'}`}>
                    {transferMsg.text}
                  </p>
                )}
              </div>
            </details>
          </div>
        )}

        {tab === 'settings' && (
          <div className="space-y-3">
            <SettingToggle label="High Visibility" on={settings.highVisibility} onToggle={() => onUpdateSettings({ highVisibility: !settings.highVisibility })} />
            <SettingToggle label="Dyslexia-Friendly Font" desc="Atkinson Hyperlegible with wider letter & line spacing" on={settings.dyslexiaFont} onToggle={() => onUpdateSettings({ dyslexiaFont: !settings.dyslexiaFont })} />
            <SettingToggle label="Reduced Motion" on={settings.reducedMotion} onToggle={() => onUpdateSettings({ reducedMotion: !settings.reducedMotion })} />
            <SettingToggle label="Game Audio" desc="Synthesized room drone, radio tones, and SFX" on={settings.audioEnabled} onToggle={() => onUpdateSettings({ audioEnabled: !settings.audioEnabled })} />
            <SettingToggle label="Radio Voice Readout" desc="Optional synthesized speech for cassette transcripts" on={settings.voiceBroadcasts} onToggle={() => onUpdateSettings({ voiceBroadcasts: !settings.voiceBroadcasts })} />
            <SettingToggle label="Audio Captions" desc="Visual text for non-speech audio cues" on={settings.audioCaptions} onToggle={() => onUpdateSettings({ audioCaptions: !settings.audioCaptions })} />
            <SettingToggle label="Glitch Effects" desc="Subtle Paradox distortion on high resonance" on={settings.glitchEffects} onToggle={() => onUpdateSettings({ glitchEffects: !settings.glitchEffects })} />
            <SettingToggle label="Puzzle Contrast" desc="Stronger borders and selection rings in puzzles" on={settings.puzzleContrast} onToggle={() => onUpdateSettings({ puzzleContrast: !settings.puzzleContrast })} />
            <SettingToggle
              label="Broadcast Anonymous Region"
              desc="Share coarse city/region on the Global Relays map (no IP or GPS stored)"
              on={settings.broadcastLocation ?? true}
              onToggle={() => onUpdateSettings({ broadcastLocation: !(settings.broadcastLocation ?? true) })}
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1a222d] py-2">
              <div>
                <strong className="block text-sm font-medium text-[#f0f4f8]">Offline App (PWA)</strong>
                <small className="text-xs text-[#939fae]">Install Signal 1986 locally for full offline play</small>
              </div>
              <PWAInstallButton compact />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] py-2 sm:flex-nowrap sm:gap-4">
              <strong className="min-w-0 flex-1 text-sm font-medium text-[#f0f4f8]">Text Size</strong>
              <select
                value={settings.textSize}
                onChange={(e) => onUpdateSettings({ textSize: e.target.value as TextSize })}
                className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="large">Large</option>
                <option value="xlarge">Extra Large</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] py-2 sm:flex-nowrap sm:gap-4">
              <div className="min-w-0 flex-1">
                <strong className="block text-sm font-medium text-[#f0f4f8]">Game Page Layout</strong>
                <small className="block text-xs leading-snug text-[#939fae]">
                  Cinematic Exploration puts a walkable investigator directly in the room; Reader modes use panels or linear text
                </small>
              </div>
              <select
                value={settings.layoutMode ?? 'cinematic'}
                onChange={(e) => onUpdateSettings({ layoutMode: e.target.value as LayoutMode })}
                aria-label="Game page layout mode"
                className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
              >
                <option value="cinematic">Cinematic Exploration (Recommended)</option>
                <option value="cockpit">Reader · Compact Cockpit</option>
                <option value="feed">Reader · Classic Feed</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] py-2 sm:flex-nowrap sm:gap-4">
              <div className="min-w-0 flex-1">
                <strong className="block text-sm font-medium text-[#f0f4f8]">Puzzle Difficulty</strong>
                <small className="block text-xs leading-snug text-[#939fae]">
                  {DIFFICULTY_META[settings.puzzleDifficulty].stageRule}
                </small>
              </div>
              <select
                value={settings.puzzleDifficulty}
                onChange={(e) => onUpdateSettings({ puzzleDifficulty: e.target.value as PuzzleDifficulty })}
                aria-label="Puzzle difficulty"
                className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
              >
                <option value="story">Listener (Story)</option>
                <option value="standard">Investigator (Staged)</option>
                <option value="archivist">Archivist (Full Cipher)</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] py-2 sm:flex-nowrap sm:gap-4">
              <strong className="min-w-0 flex-1 text-sm font-medium text-[#f0f4f8]">Hint Detail</strong>
              <select
                value={settings.hintDetail}
                onChange={(e) => onUpdateSettings({ hintDetail: e.target.value as 'standard' | 'guided' })}
                className="w-full max-w-full shrink-0 border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-sm text-[#f0f4f8] sm:w-auto sm:py-1.5 sm:text-xs"
              >
                <option value="standard">Standard</option>
                <option value="guided">Guided</option>
              </select>
            </div>

            <GraphicsCinematicBlock
              settings={settings}
              onUpdate={onUpdateSettings}
              onOpenDebugInspector={
                onOpenDebugInspector
                  ? () => {
                      onClose();
                      onOpenDebugInspector();
                    }
                  : undefined
              }
            />

            <div className="space-y-3 pt-2">
              <div className="space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px] text-[#7b8a9b]">
                  <span>OUTPUT SPECTRUM</span>
                  <span className={settings.audioEnabled ? 'text-[#5ba4a4]' : 'text-[#586575]'}>
                    {settings.audioEnabled ? 'LIVE' : 'MUTED'}
                  </span>
                </div>
                <AudioLevelMeter enabled={settings.audioEnabled} masterVolume={settings.masterVolume} />
              </div>
              {(
                [
                  { k: 'masterVolume', label: 'Master' },
                  { k: 'ambienceVolume', label: 'Ambience' },
                  { k: 'cinematicVolume', label: 'Cinematic & Cuts' },
                  { k: 'signalVolume', label: 'Signals & Tape' },
                  { k: 'sfxVolume', label: 'UI & Puzzles' },
                ] as const
              ).map((m) => {
                const val = settings[m.k] ?? 65;
                return (
                  <div key={m.k} className="flex items-center justify-between gap-2.5 sm:gap-4">
                    <span className="flex w-28 shrink-0 items-center gap-1.5 truncate text-xs text-[#cbd5e1] sm:w-40 sm:gap-2">
                      {settings.audioEnabled ? <Volume2 className="h-3.5 w-3.5 shrink-0 text-[#d99b43]" /> : <VolumeX className="h-3.5 w-3.5 shrink-0 text-[#667282]" />}
                      <span className="truncate">{m.label}</span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={val}
                      onChange={(e) => onUpdateSettings({ [m.k]: Number(e.target.value) })}
                      className="signal-slider min-w-0 flex-1"
                      aria-label={`${m.label} volume`}
                    />
                    <span className="w-9 shrink-0 text-right font-mono text-xs tabular-nums text-[#939fae]">{val}%</span>
                  </div>
                );
              })}
            </div>

            <details className="mt-4 border border-[#3d2522] bg-[#140b0a] p-3.5">
              <summary className="cursor-pointer font-mono text-xs text-[#e07b6b]">
                DATA &amp; PROGRESS · MANAGE RESET
              </summary>
              <div className="mt-3 space-y-2.5 text-xs text-[#cbd5e1]">
                <p>Resetting clears story progress, checkpoints, manual saves, and Orbit Arcade scores. Accessibility settings remain.</p>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="border border-[#c75a4a] px-4 py-1.5 font-mono text-xs text-[#e07b6b] hover:bg-[#c75a4a] hover:text-[#07090d]"
                  >
                    Reset Timeline
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmReset(false);
                        onResetTimeline();
                      }}
                      className="bg-[#c75a4a] px-4 py-1.5 font-mono text-xs font-semibold text-[#07090d]"
                    >
                      Confirm Full Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmReset(false)}
                      className="border border-[#2c3849] px-3 py-1.5 text-xs text-[#939fae]"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </details>
          </div>
        )}
        </div>
      </section>
    </div>
  );
}

/* ========================= SIGNAL_OS LOCAL TERMINAL ========================= */
export function SignalOsOverlay({
  episode,
  history,
  unlockedArcadeSecrets = [],
  onRunCommand,
  onClose,
}: {
  episode: EpisodeDef;
  history: string[];
  unlockedArcadeSecrets?: string[];
  onRunCommand: (cmd: string) => void;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLElement | null>(null);
  useFocusTrap(dialogRef);

  const [input, setInput] = useState('');
  const [spike, setSpike] = useState(0);
  const [cmdLog, setCmdLog] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const outRef = useRef<HTMLPreElement | null>(null);

  useEffect(() => {
    if (outRef.current) outRef.current.scrollTop = outRef.current.scrollHeight;
  }, [history]);

  const secretCmds = ARCADE_MYSTERY_SECRETS.filter((s) =>
    unlockedArcadeSecrets.includes(s.id)
  ).map((s) => s.terminalCmd);

  const knownCommands = [
    'help',
    'ls',
    'trace',
    'status',
    'scan',
    'log',
    'decode',
    'years',
    'dossier',
    'protocol',
    'freq 86.6',
    'cat carrier_866.log',
    'cat iron_vein.map',
    'cat warden_protocol.txt',
    'cat clue_fragment.enc',
    ...(episode.cassette ? ['cat cassette_index.txt'] : []),
    ...(episode.season === 3 ? ['cat origin_axis.key'] : []),
    ...secretCmds,
    'unlock arcade',
    'clear',
    'exit',
  ];

  const quickCmds = ['help', 'ls', 'trace', 'status', 'scan', 'decode', 'years', 'clear'];

  const suggestion =
    input.trim().length > 0
      ? knownCommands.find((c) => c.startsWith(input.toLowerCase()) && c !== input.toLowerCase()) ?? ''
      : '';

  const submit = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();
    if (lower === 'exit' || lower === 'quit' || lower === 'close' || lower === 'q') {
      soundEngine.playClick();
      onClose();
      return;
    }
    soundEngine.playTone(680, 0.04, 'square', 'signal', 0.06);
    setSpike((s) => s + 1);
    setCmdLog((prev) => (prev[prev.length - 1] === trimmed ? prev : [...prev.slice(-29), trimmed]));
    setHistoryIdx(-1);
    onRunCommand(trimmed);
    setInput('');
  };

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#030507]/88 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="signalOsTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        ref={dialogRef}
        className="my-auto flex h-[min(560px,calc(100dvh-1.25rem))] w-full max-w-2xl flex-col overflow-hidden border border-[#3a4f52] bg-[#060b0d] font-mono text-xs text-[#9ad1c9] shadow-2xl sm:max-h-[90dvh]"
      >
        <header className="flex shrink-0 items-center justify-between gap-2.5 border-b border-[#1c2d30] px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <Terminal className="h-4 w-4 shrink-0 text-[#5ba4a4]" />
            <div className="min-w-0">
              <span className="block truncate text-[10px] text-[#5ba4a4]">SIGNAL_OS · LOCAL TERMINAL</span>
              <strong id="signalOsTitle" className="block truncate text-xs text-[#e6f3f1] sm:text-sm">TEMPORAL SERVICE TERMINAL</strong>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit terminal"
            className="inline-flex shrink-0 items-center gap-1.5 border border-[#5ba4a4]/60 bg-[#0d1e22] px-2.5 py-1 text-[11px] font-medium text-[#e6f3f1] transition-colors hover:border-[#d99b43] hover:bg-[#1a1811] hover:text-[#f7dfad] sm:px-3 sm:py-1.5"
          >
            <X className="h-3.5 w-3.5" />
            <span>Exit</span>
            <span className="hidden text-[10px] text-[#7fa7a2] sm:inline">(Esc)</span>
          </button>
        </header>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-0.5 border-b border-[#152225] bg-[#081013] px-3 py-1.5 text-[10px] text-[#6fa19b] sm:px-4 sm:py-2 sm:text-[11px]">
          <div className="flex flex-wrap gap-x-3 gap-y-0.5 sm:gap-x-4">
            <span>LOC: {episode.locationLabel.toUpperCase()}</span>
            <span>YEAR: {episode.year}</span>
            <span>CH: {episode.frequencyCode}</span>
          </div>
        </div>

        {/* Live SignalOS Carrier Oscilloscope */}
        <div className="shrink-0 border-b border-[#152225] bg-[#04080a] px-3 py-1 sm:py-1.5">
          <OscilloscopeCanvas
            heightClass="h-9 sm:h-11"
            color="#5ba4a4"
            secondaryColor="#d99b43"
            frequency={3.1}
            amplitude={0.58}
            noise={0.12}
            speed={2.1}
            spikeSignal={spike}
            label="SignalOS live carrier waveform"
          />
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[#152225] px-3 py-1.5 sm:gap-1.5 sm:px-4 sm:py-2">
          {quickCmds.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => submit(c)}
              className="border border-[#1f3438] bg-[#0a1518] px-2 py-0.5 text-[10px] text-[#9ad1c9] hover:border-[#5ba4a4] sm:px-2.5 sm:py-1 sm:text-[11px]"
            >
              {c}
            </button>
          ))}
          <button
            type="button"
            onClick={onClose}
            className="ml-auto border border-[#4a322d] bg-[#140c0b] px-2 py-0.5 text-[10px] text-[#e8a89d] hover:border-[#c75a4a] hover:text-[#f8d7d1] sm:px-2.5 sm:py-1 sm:text-[11px]"
          >
            exit
          </button>
        </div>

        <pre ref={outRef} className="min-h-0 flex-1 overflow-y-auto cockpit-scroll break-words whitespace-pre-wrap p-3 text-[11px] leading-relaxed text-[#b2e0d9] sm:p-4 sm:text-xs">
          {history.join('\n')}
        </pre>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit(input);
          }}
          className="relative flex shrink-0 items-center gap-2 border-t border-[#1c2d30] bg-[#081013] px-3 py-2.5 sm:px-4 sm:py-3"
        >
          <span className="text-[#d99b43]">&gt;</span>
          <div className="relative min-w-0 flex-1">
            {suggestion && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 hidden items-center whitespace-pre text-xs text-[#3f6460] sm:flex"
              >
                <span className="opacity-0">{input}</span>
                <span>{suggestion.slice(input.length)}</span>
              </span>
            )}
            <input
              type="text"
              autoFocus
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                setHistoryIdx(-1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape' || e.key === '`') {
                  e.preventDefault();
                  onClose();
                } else if (e.key === 'Tab' && suggestion) {
                  e.preventDefault();
                  setInput(suggestion);
                } else if (e.key === 'ArrowUp') {
                  if (cmdLog.length === 0) return;
                  e.preventDefault();
                  const next = historyIdx === -1 ? cmdLog.length - 1 : Math.max(0, historyIdx - 1);
                  setHistoryIdx(next);
                  setInput(cmdLog[next]);
                } else if (e.key === 'ArrowDown') {
                  if (historyIdx === -1) return;
                  e.preventDefault();
                  if (historyIdx + 1 >= cmdLog.length) {
                    setHistoryIdx(-1);
                    setInput('');
                  } else {
                    const next = historyIdx + 1;
                    setHistoryIdx(next);
                    setInput(cmdLog[next]);
                  }
                }
              }}
              placeholder="type command (Tab / ↑↓)"
              className="relative w-full min-w-0 bg-transparent text-base text-[#e6f3f1] outline-none placeholder:text-[#446360] sm:text-xs"
            />
          </div>
          {suggestion && (
            <span className="hidden text-[10px] text-[#4b7570] sm:inline">TAB</span>
          )}
        </form>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#152225] bg-[#060c0e] px-3 py-2 text-[10px] text-[#6a8f8a] sm:px-4">
          <span className="hidden sm:inline">Esc · ` · click outside · type &ldquo;exit&rdquo; · ↑↓ history · Tab</span>
          <span className="sm:hidden">Tap quick command or type &ldquo;exit&rdquo;</span>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 text-[#d99b43] hover:text-[#f7dfad]"
          >
            <LogOut className="h-3 w-3" />
            <span>Exit Terminal</span>
          </button>
        </footer>
      </section>
    </div>
  );
}

/* ========================= PLAYER ASSIST 5-STEP LADDER ========================= */
export function RescueAssistTray({
  episode,
  progress,
  inspectedCount,
  hasDialogue = false,
  dialogueDone = false,
  onClose,
  onJumpToTab,
  onAssistStep,
  onRevealOneStep,
  onAssistedSolve,
  onSkipPuzzle,
}: {
  episode: EpisodeDef;
  progress: PuzzleProgress;
  inspectedCount: number;
  hasDialogue?: boolean;
  dialogueDone?: boolean;
  onClose: () => void;
  onJumpToTab?: (tab: 'scene' | 'talk' | 'puzzle' | 'decide', withPulse?: boolean) => void;
  onAssistStep: (tier: 1 | 2 | 3 | 4 | 5) => void;
  onRevealOneStep: () => void;
  onAssistedSolve: () => void;
  onSkipPuzzle: () => void;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useFocusTrap(dialogRef);

  const tierUsed = Math.max(0, Math.min(5, progress.assistTierUsed ?? 0));
  const canAssistPuzzle = !progress.solved || Boolean(progress.replayActive);

  // Persist open state for already-unlocked inline hints so reopening shows them immediately
  const [expandedTiers, setExpandedTiers] = useState<Record<1 | 2 | 3, boolean>>({
    1: tierUsed >= 1,
    2: tierUsed >= 2,
    3: tierUsed >= 3,
  });
  const [goalOpen, setGoalOpen] = useState(false);
  const [confirmSkip, setConfirmSkip] = useState(false);
  const [justUnlocked, setJustUnlocked] = useState<number | null>(null);
  const unlockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (unlockTimerRef.current !== null) window.clearTimeout(unlockTimerRef.current);
    };
  }, []);

  const cluesDone = inspectedCount >= episode.minInspectToDecide;
  const cluesLeft = Math.max(0, episode.minInspectToDecide - inspectedCount);
  const talkRemaining = hasDialogue && !dialogueDone;
  const allReady = cluesDone && progress.solved && !progress.replayActive;

  const flashUnlocked = (tier: number) => {
    setJustUnlocked(tier);
    if (unlockTimerRef.current !== null) window.clearTimeout(unlockTimerRef.current);
    unlockTimerRef.current = window.setTimeout(() => {
      setJustUnlocked((cur) => (cur === tier ? null : cur));
      unlockTimerRef.current = null;
    }, 1200);
  };

  const handleToggleHint = (tier: 1 | 2) => {
    const alreadyUnlocked = tierUsed >= tier;
    if (!alreadyUnlocked) {
      soundEngine.playDiscovery(`Hint ${tier} unlocked`);
      onAssistStep(tier);
      setExpandedTiers((prev) => ({ ...prev, [tier]: true }));
      flashUnlocked(tier);
    } else {
      soundEngine.playClick();
      setExpandedTiers((prev) => ({ ...prev, [tier]: !prev[tier] }));
    }
  };

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060a]/84 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="rescueTitle"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        className="my-auto flex max-h-[calc(100dvh-1.25rem)] w-full max-w-lg flex-col overflow-hidden border border-[#323e50] bg-[#0c1118] shadow-2xl sm:max-h-[90dvh]"
      >
        {/* Pinned Header + 5-Step Escalation Meter */}
        <div className="shrink-0 space-y-2.5 border-b border-[#1f2733] px-4 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[10px] tracking-[0.18em] text-[#d99b43]">
                PLAYER ASSIST · {episode.code} · {episode.year}
              </p>
              <h3
                id="rescueTitle"
                className="mt-0.5 font-display text-2xl font-semibold leading-tight text-[#f0f4f8]"
              >
                Field Guidance
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close player assist"
              className="shrink-0 border border-transparent p-1 text-[#939fae] hover:border-[#2c3849] hover:text-[#f0f4f8]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="grid flex-1 grid-cols-5 gap-1" aria-hidden="true">
              {[1, 2, 3, 4, 5].map((seg) => (
                <span
                  key={seg}
                  className={`h-1 transition-colors ${
                    tierUsed >= seg
                      ? seg <= 2
                        ? 'bg-[#eab867]'
                        : seg <= 4
                        ? 'bg-[#5ba4a4]'
                        : 'bg-[#c75a4a]'
                      : 'bg-[#1c2430]'
                  }`}
                />
              ))}
            </div>
            <span className="shrink-0 font-mono text-[10px] tabular-nums text-[#939fae]">
              TIER {tierUsed}/5
            </span>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto cockpit-scroll px-4 py-3 sm:px-5 sm:py-4">
          {/* Live Episode Checklist with One-Tap Jumps */}
          <div className="border border-[#1f2a38] bg-[#080c12] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] tracking-widest text-[#939fae]">
                {allReady ? 'ALL STEPS COMPLETE' : 'EPISODE CHECKLIST'}
              </span>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setGoalOpen((g) => !g);
                }}
                className="inline-flex items-center gap-1 font-mono text-[10px] text-[#eab867] hover:underline"
              >
                <span>{goalOpen ? 'Hide Goal' : 'Goal Summary'}</span>
                <ChevronDown
                  className={`h-3 w-3 transition-transform ${goalOpen ? 'rotate-180' : ''}`}
                />
              </button>
            </div>

            {goalOpen && (
              <p className="border-t border-[#18212d] pt-2 text-xs leading-relaxed text-[#cbd5e1]">
                <strong className="text-[#f0f4f8]">{episode.title}:</strong> {episode.puzzle.summary}
              </p>
            )}

            <div className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className={cluesDone ? 'text-[#8fd1a8]' : 'text-[#e6eaef]'}>
                  {cluesDone ? '✓' : '○'} Clues ({inspectedCount}/{episode.minInspectToDecide} min)
                  {!cluesDone && (
                    <span className="ml-1 text-[11px] text-[#939fae]">
                      — {cluesLeft} left
                    </span>
                  )}
                </span>
                {!cluesDone && onJumpToTab && (
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToTab('scene', true);
                      onClose();
                    }}
                    className="shrink-0 border border-[#2c3849] bg-[#111822] px-2 py-0.5 font-mono text-[10px] text-[#f7dfad] hover:border-[#d99b43]"
                  >
                    Pulse Scene →
                  </button>
                )}
              </div>

              {hasDialogue && (
                <div className="flex items-center justify-between gap-2">
                  <span className={!talkRemaining ? 'text-[#8fd1a8]' : 'text-[#e6eaef]'}>
                    {!talkRemaining ? '✓' : '○'} Conversation
                  </span>
                  {talkRemaining && onJumpToTab && (
                    <button
                      type="button"
                      onClick={() => {
                        onJumpToTab('talk');
                        onClose();
                      }}
                      className="shrink-0 border border-[#2c3849] bg-[#111822] px-2 py-0.5 font-mono text-[10px] text-[#cbd5e1] hover:border-[#d99b43]"
                    >
                      Open Talk →
                    </button>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className={!canAssistPuzzle ? 'text-[#8fd1a8]' : 'text-[#e6eaef]'}>
                  {!canAssistPuzzle ? '✓' : '○'} Puzzle: {episode.puzzle.title}
                </span>
                {canAssistPuzzle && onJumpToTab && (
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToTab('puzzle');
                      onClose();
                    }}
                    className="shrink-0 border border-[#2c3849] bg-[#111822] px-2 py-0.5 font-mono text-[10px] text-[#9ee0d8] hover:border-[#5ba4a4]"
                  >
                    View →
                  </button>
                )}
              </div>
            </div>

            {allReady && onJumpToTab && (
              <button
                type="button"
                onClick={() => {
                  onJumpToTab('decide');
                  onClose();
                }}
                className="mt-1 inline-flex w-full items-center justify-center gap-1.5 bg-[#d99b43] px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#07090d] hover:bg-[#eab867]"
              >
                READY · OPEN DECIDE TAB <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Field Clues Already Collected for This Puzzle */}
          {progress.discoveredClues.length > 0 && (
            <div className="border border-[#243832] bg-[#091410] px-3 py-2 space-y-1">
              <span className="block font-mono text-[10px] tracking-widest text-[#77c294]">
                CLUES FOUND IN SCENE ({progress.discoveredClues.length})
              </span>
              {progress.discoveredClues.map((clue, idx) => (
                <p key={idx} className="text-[11px] leading-snug text-[#cfe0d7]">
                  · {clue}
                </p>
              ))}
            </div>
          )}

          {/* 5-Step Escalating Hint & Rescue Ladder */}
          <div className="space-y-2">
            <p className="font-mono text-[10px] tracking-widest text-[#7b8a9b]">
              PUZZLE GUIDANCE · {episode.puzzle.title.toUpperCase()}
            </p>

            {/* Step 1: Inline Hint */}
            <div
              className={`border transition-colors ${
                justUnlocked === 1
                  ? 'border-[#eab867] bg-[#1e170a] ring-1 ring-[#eab867]/60'
                  : tierUsed >= 1
                  ? 'border-[#5a4522] bg-[#13100a]'
                  : 'border-[#253040] bg-[#070a0f] hover:border-[#d99b43]'
              }`}
            >
              <button
                type="button"
                aria-expanded={expandedTiers[1]}
                onClick={() => handleToggleHint(1)}
                className="flex w-full items-center justify-between gap-2.5 p-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[11px] font-semibold ${
                      tierUsed >= 1
                        ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                        : 'border-[#2c3849] text-[#d99b43]'
                    }`}
                  >
                    {tierUsed >= 1 ? <Check className="h-3.5 w-3.5" /> : '1'}
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-semibold text-[#f0f4f8]">
                      NUDGE HINT
                    </strong>
                    <small className="block text-[11px] text-[#939fae]">
                      Point me in the right direction.
                    </small>
                  </div>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 font-mono text-[10px] ${
                    tierUsed >= 1 ? 'text-[#eab867]' : 'text-[#939fae]'
                  }`}
                >
                  {tierUsed >= 1 ? (expandedTiers[1] ? 'SHOWN' : 'SHOW') : 'REVEAL'}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      expandedTiers[1] ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
              {tierUsed >= 1 && expandedTiers[1] && (
                <div className="border-t border-[#2d2415] bg-[#0e0b06] px-3.5 py-2.5 text-xs leading-relaxed text-[#f6e4bc]">
                  <span className="mr-1.5 inline-flex items-center gap-1 font-mono text-[10px] text-[#eab867]">
                    <Lightbulb className="h-3 w-3" /> HINT 1:
                  </span>
                  {episode.puzzle.hints[0]}
                </div>
              )}
            </div>

            {/* Step 2: Inline Stronger Hint */}
            <div
              className={`border transition-colors ${
                justUnlocked === 2
                  ? 'border-[#eab867] bg-[#1e170a] ring-1 ring-[#eab867]/60'
                  : tierUsed >= 2
                  ? 'border-[#5a4522] bg-[#13100a]'
                  : 'border-[#253040] bg-[#070a0f] hover:border-[#d99b43]'
              }`}
            >
              <button
                type="button"
                aria-expanded={expandedTiers[2]}
                onClick={() => handleToggleHint(2)}
                className="flex w-full items-center justify-between gap-2.5 p-3 text-left"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[11px] font-semibold ${
                      tierUsed >= 2
                        ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                        : 'border-[#2c3849] text-[#d99b43]'
                    }`}
                  >
                    {tierUsed >= 2 ? <Check className="h-3.5 w-3.5" /> : '2'}
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-semibold text-[#f0f4f8]">
                      STRONGER HINT
                    </strong>
                    <small className="block text-[11px] text-[#939fae]">
                      Narrow down the exact rule or pattern.
                    </small>
                  </div>
                </div>
                <span
                  className={`shrink-0 inline-flex items-center gap-1 font-mono text-[10px] ${
                    tierUsed >= 2 ? 'text-[#eab867]' : 'text-[#939fae]'
                  }`}
                >
                  {tierUsed >= 2 ? (expandedTiers[2] ? 'SHOWN' : 'SHOW') : 'REVEAL'}
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      expandedTiers[2] ? 'rotate-180' : ''
                    }`}
                  />
                </span>
              </button>
              {tierUsed >= 2 && expandedTiers[2] && (
                <div className="border-t border-[#2d2415] bg-[#0e0b06] px-3.5 py-2.5 text-xs leading-relaxed text-[#f6e4bc]">
                  <span className="mr-1.5 inline-flex items-center gap-1 font-mono text-[10px] text-[#eab867]">
                    <Lightbulb className="h-3 w-3" /> HINT 2:
                  </span>
                  {episode.puzzle.hints[1]}
                </div>
              )}
            </div>

            {/* Step 3: Reveal One Step (Pre-fills workbench AND jumps straight to Puzzle tab!) */}
            <div
              className={`border transition-colors ${
                tierUsed >= 3
                  ? 'border-[#336064] bg-[#081518]'
                  : 'border-[#253040] bg-[#070a0f] hover:border-[#5ba4a4]'
              } ${!canAssistPuzzle ? 'opacity-50' : ''}`}
            >
              <button
                type="button"
                disabled={!canAssistPuzzle}
                onClick={() => {
                  onAssistStep(3);
                  onRevealOneStep();
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-2.5 p-3 text-left disabled:cursor-not-allowed"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center border font-mono text-[11px] font-semibold ${
                      tierUsed >= 3
                        ? 'border-[#5ba4a4] bg-[#5ba4a4]/20 text-[#9ee8e1]'
                        : 'border-[#2c3849] text-[#5ba4a4]'
                    }`}
                  >
                    {tierUsed >= 3 ? <Check className="h-3.5 w-3.5" /> : '3'}
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-semibold text-[#f0f4f8]">
                      REVEAL ONE STEP
                    </strong>
                    <small className="block text-[11px] text-[#939fae]">
                      Pre-fills part of the current stage and opens the workbench.
                    </small>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 border border-[#2f565a] bg-[#0b1f23] px-2 py-0.5 font-mono text-[10px] text-[#9ee8e1]">
                  <Wrench className="h-3 w-3" />
                  {canAssistPuzzle ? (tierUsed >= 3 ? 'RE-APPLY →' : 'APPLY →') : 'SOLVED'}
                </span>
              </button>
              {tierUsed >= 3 && episode.puzzle.hints[2] && (
                <div className="border-t border-[#1b3438] bg-[#061013] px-3.5 py-2 text-xs leading-relaxed text-[#bfe6e2]">
                  <span className="mr-1.5 font-mono text-[10px] text-[#7cc2be]">STEP NOTE:</span>
                  {episode.puzzle.hints[2]}
                </div>
              )}
            </div>

            {/* Step 4: Assisted Solve (Fills active stage & jumps to Puzzle tab to confirm) */}
            <button
              type="button"
              disabled={!canAssistPuzzle}
              onClick={() => {
                onAssistStep(4);
                onAssistedSolve();
                onClose();
              }}
              className="flex w-full items-center justify-between gap-2.5 border border-[#2a4a4e] bg-[#081518] p-3 text-left transition-colors hover:border-[#70d6d1] disabled:cursor-not-allowed disabled:opacity-45"
            >
              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-[#5ba4a4]/60 bg-[#0d2428] font-mono text-[11px] font-semibold text-[#9ee8e1]">
                  4
                </span>
                <div className="min-w-0">
                  <strong className="block text-xs font-semibold text-[#f0f4f8]">
                    ASSISTED SOLVE
                  </strong>
                  <small className="block text-[11px] text-[#9eb8bc]">
                    {episode.puzzle.assistedLabel} on the workbench for you to confirm.
                  </small>
                </div>
              </div>
              <span className="shrink-0 inline-flex items-center gap-1 border border-[#5ba4a4]/70 bg-[#5ba4a4]/18 px-2 py-0.5 font-mono text-[10px] font-semibold text-[#c7f5f0]">
                <Sparkles className="h-3 w-3" />
                {canAssistPuzzle ? 'FILL →' : 'SOLVED'}
              </span>
            </button>

            {/* Step 5: Skip Puzzle with safe 2-tap confirm */}
            {!confirmSkip ? (
              <button
                type="button"
                disabled={!canAssistPuzzle}
                onClick={() => {
                  soundEngine.playClick();
                  setConfirmSkip(true);
                }}
                className="flex w-full items-center justify-between gap-2.5 border border-[#3d2522] bg-[#140b0a] p-3 text-left transition-colors hover:border-[#c75a4a] disabled:cursor-not-allowed disabled:opacity-45"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center border border-[#5c2c26] font-mono text-[11px] font-semibold text-[#e07b6b]">
                    5
                  </span>
                  <div className="min-w-0">
                    <strong className="block text-xs font-semibold text-[#f0f4f8]">
                      SKIP PUZZLE
                    </strong>
                    <small className="block text-[11px] text-[#b49691]">
                      Bypass directly (reduced evidence; endings stay unlocked).
                    </small>
                  </div>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 font-mono text-[10px] text-[#e07b6b]">
                  <SkipForward className="h-3 w-3" />
                  {canAssistPuzzle ? 'SKIP' : 'SOLVED'}
                </span>
              </button>
            ) : (
              <div className="border border-[#c75a4a] bg-[#1d0d0b] p-3 space-y-2.5">
                <p className="text-xs leading-relaxed text-[#f4c6be]">
                  <strong className="text-[#f0f4f8]">Skip {episode.puzzle.title}?</strong> You can
                  always replay it later from the Puzzle Notebook for full clearance.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setConfirmSkip(false);
                    }}
                    className="border border-[#3b2926] px-3 py-1.5 font-mono text-[10px] text-[#cbd5e1] hover:text-[#f0f4f8]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onAssistStep(5);
                      onSkipPuzzle();
                      onClose();
                    }}
                    className="bg-[#c75a4a] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#07090d] hover:bg-[#dc6e5d]"
                  >
                    Confirm Skip →
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pinned Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#1f2733] bg-[#090d13] px-4 py-2.5 sm:px-5">
          <span className="font-mono text-[10px] text-[#7b8a9b]">
            Hints never lock endings.
          </span>
          <div className="flex items-center gap-2">
            {canAssistPuzzle && onJumpToTab && (
              <button
                type="button"
                onClick={() => {
                  onJumpToTab('puzzle');
                  onClose();
                }}
                className="inline-flex items-center gap-1 border border-[#d99b43]/70 bg-[#d99b43]/14 px-3 py-1.5 font-mono text-[10px] font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Back to Puzzle <ArrowRight className="h-3 w-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="border border-[#2c3849] px-3 py-1.5 font-mono text-[10px] text-[#cbd5e1] hover:border-[#939fae] hover:text-[#f0f4f8]"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
