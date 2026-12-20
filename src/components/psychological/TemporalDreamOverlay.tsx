import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { PsychSequenceDef } from '../../data/psychologicalData';
import type { AccessibilitySettings, GameState, PsychologicalAudioCueKind } from '../../types/game';
import { getDreamBlueprint } from '../../data/dreamSequences';
import {
  applyDreamChoice,
  applyDreamRadioFrequency,
  createDreamSessionState,
  findNearestDreamInteractable,
  getDreamRadioSignalStrength,
  resolveDynamicDreamContext,
  triggerDreamInteraction,
  type DreamActiveCard,
  type DreamInteractableHit,
  type DreamSessionOutcome,
} from '../../logic/dreamEngine';
import { getEffectivePsychSettings } from '../../logic/atmosphereDirector';
import {
  UnifiedInputController,
  detectTouchCapability,
} from '../../logic/unifiedInputController';
import { soundEngine } from '../../audio/soundEngine';
import { TouchControls } from '../exploration/TouchControls';
import { Dream3DViewport, type DreamProjectedCue } from './Dream3DViewport';
import {
  Check,
  Compass,
  DoorOpen,
  Link2,
  LogOut,
  Minus,
  Plus,
  Radio,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { EPISODES } from '../../data/episodes';

interface TemporalDreamOverlayProps {
  sequence: PsychSequenceDef;
  gameState?: GameState;
  settings?: Partial<AccessibilitySettings>;
  previewOnly?: boolean;
  onComplete: (skipped: boolean, outcome?: DreamSessionOutcome) => void;
}

const SOUND_CUE_MAP: Record<
  'fragment' | 'symbol' | 'echo' | 'talk' | 'portal',
  PsychologicalAudioCueKind
> = {
  fragment: 'reversed_chime',
  symbol: 'clock_2333',
  echo: 'dialogue_fragment',
  talk: 'dialogue_fragment',
  portal: 'elec_resonance',
};

/**
 * Interactive 3D Temporal Dream Explorer (v1.50.0 — Lucid Signal).
 * - Replaces static ASCII/JPEG presentation with a live surreal Low-Poly Temporal Noir 3D world.
 * - Uses shared UnifiedInputController (keyboard/mouse/touch/gamepad) and upgraded v1.49.0 rigs.
 * - Non-destructive: never loses inventory, evidence, or saves; supports safe early exit via Leave Dream [Esc].
 * - Distinguishes symbolic dream imagery clearly from canonical case facts.
 */
export function TemporalDreamOverlay({
  sequence,
  gameState,
  settings,
  previewOnly = false,
  onComplete,
}: TemporalDreamOverlayProps) {
  const blueprint = useMemo(() => getDreamBlueprint(sequence.id), [sequence.id]);
  const dynamicCtx = useMemo(
    () => resolveDynamicDreamContext(blueprint, gameState),
    [blueprint, gameState]
  );
  const episodeCode = useMemo(() => {
    if (!gameState) return `S${blueprint.season}`;
    const ep = EPISODES[gameState.currentEpisodeIndex] ?? EPISODES[0];
    return ep?.code ?? `S${blueprint.season}`;
  }, [blueprint.season, gameState]);

  const eff = useMemo(() => getEffectivePsychSettings(settings), [settings]);
  const flashSensitivity = settings?.lightningEffects === false || settings?.glitchEffects === false;
  const cameraStability = settings?.cameraShake === false;

  const touchInfo = useMemo(() => detectTouchCapability(), []);
  const inputController = useMemo(() => new UnifiedInputController(), []);
  const sessionRef = useRef(createDreamSessionState(blueprint, dynamicCtx));

  // Reset session when sequence changes
  const prevSeqIdRef = useRef(blueprint.sequenceId);
  if (prevSeqIdRef.current !== blueprint.sequenceId) {
    prevSeqIdRef.current = blueprint.sequenceId;
    sessionRef.current = createDreamSessionState(blueprint, dynamicCtx);
  }

  const [radioOpen, setRadioOpen] = useState(false);
  const [radioFreq, setRadioFreq] = useState(() => sessionRef.current.radioFreqMhz);
  const [radioLocked, setRadioLocked] = useState(() => sessionRef.current.radioLocked);
  const [collectedCount, setCollectedCount] = useState(() => sessionRef.current.collectedFragments.length);
  const [echoFollowed, setEchoFollowed] = useState(() => sessionRef.current.echoFollowed);
  const [portalOpen, setPortalOpen] = useState(() => sessionRef.current.portalOpen);
  const [objectiveText, setObjectiveText] = useState(() => sessionRef.current.objectiveText);
  const [activeCard, setActiveCard] = useState<DreamActiveCard | null>(null);
  const [nearestHit, setNearestHit] = useState<DreamInteractableHit | null>(null);
  const [projectedCue, setProjectedCue] = useState<DreamProjectedCue | null>(null);
  const [captionText, setCaptionText] = useState<string | null>(null);
  const [selectedChoiceMsg, setSelectedChoiceMsg] = useState<string | null>(null);

  const controlsDisabled = Boolean(activeCard || selectedChoiceMsg);
  const signalStrength = getDreamRadioSignalStrength(radioFreq, blueprint);

  // Sync compact landscape flag for TouchControls
  const [compactLandscape, setCompactLandscape] = useState(false);
  useEffect(() => {
    const check = () => {
      if (typeof window === 'undefined') return;
      setCompactLandscape(window.innerWidth > window.innerHeight && window.innerHeight <= 520);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  // Gentle dream entrance ambience & caption
  useEffect(() => {
    setCaptionText(eff.audioCaptions ? 'Low dream carrier hum resonates beneath wet air' : null);
    soundEngine.playPsychologicalLayer('sub_drone', {
      intensity01: eff.audioGainScale * 0.55,
      caption: eff.audioCaptions ? 'Low dream carrier hum' : undefined,
      allowSudden: false,
      allowLowFreq: eff.toggles.lowFrequencyAudio,
    });
  }, [blueprint.sequenceId, eff.audioCaptions, eff.audioGainScale, eff.toggles.lowFrequencyAudio]);

  // Clear stuck inputs on card open, backgrounding, blur, orientation change, or unmount
  const resetAllInputs = useCallback(() => {
    inputController.resetAll();
  }, [inputController]);

  useEffect(() => {
    if (controlsDisabled) resetAllInputs();
  }, [controlsDisabled, resetAllInputs]);

  useEffect(() => {
    const onAbort = () => resetAllInputs();
    window.addEventListener('blur', onAbort);
    window.addEventListener('pagehide', onAbort);
    window.addEventListener('orientationchange', onAbort);
    document.addEventListener('visibilitychange', onAbort);
    return () => {
      window.removeEventListener('blur', onAbort);
      window.removeEventListener('pagehide', onAbort);
      window.removeEventListener('orientationchange', onAbort);
      document.removeEventListener('visibilitychange', onAbort);
      resetAllInputs();
    };
  }, [resetAllInputs]);

  const buildOutcome = useCallback(
    (completed: boolean): DreamSessionOutcome => {
      const s = sessionRef.current;
      return {
        sequenceId: blueprint.sequenceId,
        completed,
        collectedFragments: [...s.collectedFragments],
        restored: s.radioLocked && s.collectedFragments.length >= blueprint.fragments.length,
        choiceMade: s.choiceMade,
        journalRecords: [...s.newJournalRecords],
      };
    },
    [blueprint.fragments.length, blueprint.sequenceId]
  );

  const handleLeaveSafely = useCallback(() => {
    resetAllInputs();
    onComplete(true, buildOutcome(false));
  }, [buildOutcome, onComplete, resetAllInputs]);

  const syncUiFromSession = useCallback(() => {
    const s = sessionRef.current;
    setCollectedCount(s.collectedFragments.length);
    setEchoFollowed(s.echoFollowed);
    setRadioLocked(s.radioLocked);
    setPortalOpen(s.portalOpen);
    setObjectiveText(s.objectiveText);
    setActiveCard(s.activeCard);
  }, []);

  const executeInteract = useCallback(
    (explicitHit?: DreamInteractableHit | null) => {
      const hit = explicitHit ?? findNearestDreamInteractable(sessionRef.current, blueprint);
      if (!hit) return;
      const { soundCue } = triggerDreamInteraction(
        sessionRef.current,
        blueprint,
        dynamicCtx,
        hit,
        episodeCode
      );
      resetAllInputs();
      setRadioOpen(false);
      syncUiFromSession();

      if (hit.kind === 'fragment') {
        const fr = blueprint.fragments.find((f) => f.id === hit.id);
        if (fr && eff.audioCaptions) setCaptionText(fr.audioCaption);
      } else if (hit.kind === 'echo' && eff.audioCaptions) {
        setCaptionText('Distant footstep pauses inside the echo');
      } else if (hit.kind === 'portal' && eff.audioCaptions) {
        setCaptionText('Warm amber harmonic opens ahead');
      }

      soundEngine.playPsychologicalLayer(SOUND_CUE_MAP[soundCue], {
        intensity01: eff.audioGainScale * 0.75,
        allowSudden: eff.toggles.suddenSounds,
        allowLowFreq: eff.toggles.lowFrequencyAudio,
      });
    },
    [blueprint, dynamicCtx, eff.audioCaptions, eff.audioGainScale, eff.toggles.lowFrequencyAudio, eff.toggles.suddenSounds, episodeCode, resetAllInputs, syncUiFromSession]
  );

  const handleTuneRadio = useCallback(
    (nextFreq: number) => {
      const clamped = Math.max(20, Math.min(108, Number(nextFreq.toFixed(1))));
      setRadioFreq(clamped);
      const justLocked = applyDreamRadioFrequency(sessionRef.current, blueprint, clamped, episodeCode);
      if (justLocked) {
        soundEngine.playPsychologicalLayer('elec_resonance', {
          intensity01: eff.audioGainScale * 0.85,
          caption: eff.audioCaptions
            ? `Carrier locked at ${blueprint.radioTargetMhz.toFixed(1)} MHz`
            : undefined,
          allowSudden: false,
          allowLowFreq: eff.toggles.lowFrequencyAudio,
        });
        if (eff.audioCaptions) {
          setCaptionText(`Carrier aligned · ${blueprint.radioTargetMhz.toFixed(1)} MHz`);
        }
        syncUiFromSession();
        setRadioOpen(false);
      }
    },
    [blueprint, eff.audioCaptions, eff.audioGainScale, eff.toggles.lowFrequencyAudio, episodeCode, syncUiFromSession]
  );

  const handlePickChoice = useCallback(
    (choiceId: string) => {
      const opt = blueprint.choices.find((c) => c.id === choiceId);
      if (!opt) return;
      applyDreamChoice(sessionRef.current, blueprint, choiceId, episodeCode);
      setActiveCard(null);
      setSelectedChoiceMsg(opt.whisperBack);
      soundEngine.playPsychologicalLayer('reversed_chime', {
        intensity01: eff.audioGainScale * 0.72,
        allowSudden: false,
        allowLowFreq: eff.toggles.lowFrequencyAudio,
      });
    },
    [blueprint, eff.audioGainScale, eff.toggles.lowFrequencyAudio, episodeCode]
  );

  const dismissCard = useCallback(() => {
    sessionRef.current.activeCard = null;
    setActiveCard(null);
  }, []);

  // Unified keyboard bindings (WASD/Arrows, Shift brisk, E interact, R radio, Esc safe exit)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();

      if (key === 'escape') {
        e.preventDefault();
        if (selectedChoiceMsg) {
          onComplete(false, buildOutcome(true));
        } else if (activeCard) {
          dismissCard();
        } else if (radioOpen) {
          setRadioOpen(false);
        } else {
          handleLeaveSafely();
        }
        return;
      }

      if (selectedChoiceMsg) {
        if (key === 'enter' || key === ' ') {
          e.preventDefault();
          onComplete(false, buildOutcome(true));
        }
        return;
      }

      if (activeCard) {
        if (activeCard.kind !== 'choice' && (key === 'enter' || key === ' ' || key === 'e')) {
          e.preventDefault();
          dismissCard();
        }
        return;
      }

      if (key === 'r') {
        e.preventDefault();
        setRadioOpen((v) => !v);
        return;
      }

      if (key === 'e' || key === 'enter') {
        e.preventDefault();
        executeInteract();
        return;
      }

      if (key === 'shift') {
        inputController.setKeyboardBrisk(true);
        return;
      }
      if (key === 'a' || key === 'arrowleft') {
        e.preventDefault();
        inputController.setKeyboardDir('left', true);
      } else if (key === 'd' || key === 'arrowright') {
        e.preventDefault();
        inputController.setKeyboardDir('right', true);
      } else if (key === 'w' || key === 'arrowup') {
        e.preventDefault();
        inputController.setKeyboardDir('up', true);
      } else if (key === 's' || key === 'arrowdown') {
        e.preventDefault();
        inputController.setKeyboardDir('down', true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (key === 'shift') inputController.setKeyboardBrisk(false);
      else if (key === 'a' || key === 'arrowleft') inputController.setKeyboardDir('left', false);
      else if (key === 'd' || key === 'arrowright') inputController.setKeyboardDir('right', false);
      else if (key === 'w' || key === 'arrowup') inputController.setKeyboardDir('up', false);
      else if (key === 's' || key === 'arrowdown') inputController.setKeyboardDir('down', false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    activeCard,
    buildOutcome,
    dismissCard,
    executeInteract,
    handleLeaveSafely,
    inputController,
    onComplete,
    radioOpen,
    selectedChoiceMsg,
  ]);

  const handleTelemetry = useCallback((t: { nearestHit: DreamInteractableHit | null; cue: DreamProjectedCue | null }) => {
    setNearestHit((prev) => (prev?.id === t.nearestHit?.id && prev?.kind === t.nearestHit?.kind ? prev : t.nearestHit));
    setProjectedCue(t.cue);
  }, []);

  const handlePortalWalkIn = useCallback(() => {
    if (activeCard || selectedChoiceMsg) return;
    resetAllInputs();
    sessionRef.current.activeCard = {
      kind: 'choice',
      title: blueprint.shortTitle,
      prompt: blueprint.choicePrompt,
    };
    setActiveCard(sessionRef.current.activeCard);
  }, [activeCard, blueprint.choicePrompt, blueprint.shortTitle, resetAllInputs, selectedChoiceMsg]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={blueprint.title}
      className="fixed inset-0 z-[70] overflow-hidden bg-[#05080d]"
    >
      {/* Full-bleed live interactive 3D Dream World */}
      <Dream3DViewport
        blueprint={blueprint}
        sessionRef={sessionRef}
        inputController={inputController}
        graphicsPreset={settings?.graphicsPreset ?? 'balanced'}
        controlsDisabled={controlsDisabled}
        radioOpen={radioOpen}
        reducedMotion={eff.reducedMotion}
        flashSensitivity={flashSensitivity}
        highVisibility={eff.highVisibility}
        cameraStability={cameraStability}
        secondCycle={dynamicCtx.secondCycle}
        onTelemetry={handleTelemetry}
        onTapInteract={(hit) => executeInteract(hit)}
        onPortalWalkIn={handlePortalWalkIn}
      />

      {/* Soft cinematic vignette (never blocks center playfield) */}
      {!eff.highVisibility && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 48%, rgba(4,7,12,0) 48%, rgba(3,5,9,0.72) 100%)',
          }}
        />
      )}

      {/* World-projected floating [E] interaction marker (hidden when off-screen/behind camera) */}
      {projectedCue && projectedCue.visible && !controlsDisabled && !radioOpen && (
        <button
          type="button"
          onClick={() => executeInteract(nearestHit)}
          style={{
            left: `${projectedCue.xPct}%`,
            top: `${projectedCue.yPct}%`,
            transform: 'translate(-50%, -100%)',
          }}
          className="absolute z-20 inline-flex items-center gap-1.5 rounded-[4px] border border-[#eab867]/90 bg-[#0b1018]/90 px-2.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#f7e2b8] shadow-lg transition hover:bg-[#1a1308]"
        >
          <span className="border border-[#eab867]/70 bg-[#eab867]/20 px-1 text-[9px] text-[#eab867]">
            E
          </span>
          <span className="max-w-[180px] truncate">{projectedCue.label}</span>
        </button>
      )}

      {/* Top minimal header */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-col gap-1.5 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 border border-[#243242]/80 bg-[#060a11]/82 px-3 py-2 backdrop-blur-sm">
          <div className="flex min-w-0 items-center gap-2.5">
            <Sparkles className="h-4 w-4 shrink-0 text-[#eab867]" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[9px] font-semibold tracking-[0.18em] text-[#eab867]">
                  {previewOnly ? 'PREVIEW · ' : ''}
                  {blueprint.symbolicBadge}
                </span>
                {dynamicCtx.secondCycle && (
                  <span className="border border-[#6bc2be]/50 bg-[#0c2326]/80 px-1.5 py-0.2 font-mono text-[9px] text-[#7be0db]">
                    CYCLE II
                  </span>
                )}
              </div>
              <h2 className="truncate font-display text-sm font-semibold tracking-wide text-[#f2f6fa] sm:text-base">
                {blueprint.title}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {/* Compact progress pips */}
            <div className="hidden items-center gap-2 border border-[#223041] bg-[#0a1019]/90 px-2.5 py-1 font-mono text-[10px] text-[#b9c8d8] md:flex">
              <span className="inline-flex items-center gap-1">
                <Compass className="h-3 w-3 text-[#70d6d1]" />
                {collectedCount}/{blueprint.fragments.length}
              </span>
              <span className="text-[#334155]">·</span>
              <span className={echoFollowed ? 'text-[#8ad9a7]' : 'text-[#8d9cb0]'}>
                ECHO {echoFollowed ? '✓' : '○'}
              </span>
              <span className="text-[#334155]">·</span>
              <span className={radioLocked ? 'text-[#8ad9a7]' : 'text-[#eab867]'}>
                {blueprint.radioTargetMhz.toFixed(1)} {radioLocked ? '✓' : 'MHz'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setRadioOpen((v) => !v)}
              aria-pressed={radioOpen}
              className={`inline-flex min-h-[36px] items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider transition ${
                radioOpen || radioLocked
                  ? 'border-[#6bc2be] bg-[#0c2427]/90 text-[#8fe4df]'
                  : 'border-[#2f3d4f] bg-[#0b111a]/90 text-[#cbd5e1] hover:border-[#eab867]'
              }`}
            >
              <Radio className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{radioLocked ? 'LOCKED' : 'RADIO [R]'}</span>
            </button>

            <button
              type="button"
              onClick={handleLeaveSafely}
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#344254] bg-[#0b111a]/90 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-[#d1dbe6] transition hover:border-[#eab867] hover:text-[#eab867]"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Leave Dream [Esc]</span>
            </button>
          </div>
        </div>

        {/* Single crisp objective line */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="inline-flex max-w-full items-center gap-2 border border-[#1f2d3b]/80 bg-[#060a11]/78 px-3 py-1 font-mono text-[10px] text-[#cfdbe8] backdrop-blur-sm sm:text-[11px]">
            <DoorOpen className={`h-3.5 w-3.5 shrink-0 ${portalOpen ? 'text-[#eab867]' : 'text-[#6bc2be]'}`} />
            <span className="truncate">{objectiveText}</span>
          </p>

          {eff.audioCaptions && captionText && (
            <span className="hidden items-center gap-1.5 border border-[#243242]/80 bg-[#070b12]/80 px-2.5 py-1 font-mono text-[10px] text-[#9bb0c4] sm:inline-flex">
              <Volume2 className="h-3 w-3 text-[#6bc2be]" />
              [{captionText}]
            </span>
          )}
        </div>
      </header>

      {/* Compact Analog Radio Tuner Drawer */}
      {radioOpen && !controlsDisabled && (
        <aside
          aria-label="Pocket Dream Radio Tuner"
          className="absolute right-4 top-28 z-30 w-[min(320px,calc(100vw-2rem))] border border-[#345058] bg-[#071016]/94 p-3.5 shadow-2xl backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.16em] text-[#70d6d1]">
              <Radio className="h-3.5 w-3.5" />
              POCKET RECEIVER · DREAM BAND
            </div>
            <button
              type="button"
              onClick={() => setRadioOpen(false)}
              aria-label="Close receiver"
              className="p-0.5 text-[#8ca0b3] hover:text-[#f2f6fa]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-bold tabular-nums text-[#f4d9a3]">
              {radioFreq.toFixed(1)} <span className="text-xs text-[#8d9cb0]">MHz</span>
            </span>
            <span className="font-mono text-[10px] text-[#6bc2be]">
              SIGNAL {Math.round(signalStrength * 100)}%
            </span>
          </div>

          {/* Signal Strength Bar */}
          <div className="mt-1.5 h-2 w-full overflow-hidden border border-[#223640] bg-[#04080c]">
            <div
              className="h-full transition-all duration-150"
              style={{
                width: `${Math.round(signalStrength * 100)}%`,
                backgroundColor: signalStrength >= 1 ? '#8ad9a7' : signalStrength > 0.65 ? '#eab867' : '#6bc2be',
              }}
            />
          </div>

          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleTuneRadio(radioFreq - 0.1)}
              aria-label="Decrease frequency by 0.1 MHz"
              className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#2c3f4d] bg-[#0b151d] text-[#dbe5f0] hover:border-[#70d6d1]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={20}
              max={108}
              step={0.1}
              value={radioFreq}
              onChange={(e) => handleTuneRadio(parseFloat(e.target.value))}
              aria-label="Dream radio frequency in MHz"
              className="h-2 flex-1 cursor-pointer accent-[#eab867]"
            />
            <button
              type="button"
              onClick={() => handleTuneRadio(radioFreq + 0.1)}
              aria-label="Increase frequency by 0.1 MHz"
              className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#2c3f4d] bg-[#0b151d] text-[#dbe5f0] hover:border-[#70d6d1]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <p className="mt-2.5 text-[11px] leading-snug text-[#a6b8c9]">{blueprint.radioHint}</p>
        </aside>
      )}

      {/* Active Discovery / Encounter / Portal Choice Card */}
      {activeCard && (
        <div className="absolute inset-x-0 bottom-5 z-40 mx-auto w-[min(640px,calc(100vw-2rem))] border border-[#eab867]/65 bg-[#060a11]/95 p-4 shadow-2xl backdrop-blur-md sm:p-5">
          {activeCard.kind === 'choice' ? (
            <>
              <p className="font-mono text-[10px] tracking-[0.2em] text-[#eab867]">
                {blueprint.symbolicBadge} · WAKING THRESHOLD
              </p>
              <h3 className="mt-1 font-display text-xl font-semibold text-[#f5f8fc]">
                {activeCard.prompt}
              </h3>
              <div className="mt-3 grid gap-2">
                {blueprint.choices.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handlePickChoice(opt.id)}
                    className="flex items-center justify-between gap-3 border border-[#29384a] bg-[#0b121b] px-3.5 py-2.5 text-left transition hover:border-[#eab867] hover:bg-[#141a22]"
                  >
                    <span className="text-sm font-medium text-[#eef4fa]">{opt.label}</span>
                    <span className="shrink-0 border border-[#324459] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-wider text-[#eab867]">
                      {opt.tone}
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.16em]">
                  <span className="text-[#eab867]">
                    {activeCard.kind === 'fragment'
                      ? 'MEMORY FRAGMENT'
                      : activeCard.kind === 'symbol'
                        ? 'SUBCONSCIOUS SYMBOL'
                        : activeCard.kind === 'echo'
                          ? 'TEMPORAL ECHO'
                          : activeCard.kind === 'radio_locked'
                            ? 'ALIGNMENT COMPLETE'
                            : activeCard.roleLabel.toUpperCase()}
                  </span>
                  {'yearTag' in activeCard && (
                    <span className="text-[#6bc2be]">{activeCard.yearTag}</span>
                  )}
                  <span className="border border-[#334155] bg-[#0d141e] px-1.5 py-0.5 text-[9px] text-[#9fb0c2]">
                    SYMBOLIC
                  </span>
                </div>
                <button
                  type="button"
                  onClick={dismissCard}
                  className="p-0.5 text-[#8d9cb0] hover:text-[#f2f6fa]"
                  aria-label="Close note"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <h3 className="mt-1 font-display text-lg font-semibold text-[#f3f7fb] sm:text-xl">
                {activeCard.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#cfdbe8]">{activeCard.body}</p>
              {activeCard.kind === 'fragment' && activeCard.canonicalLink && (
                <p className="mt-2.5 inline-flex items-center gap-1.5 border border-[#6bc2be]/45 bg-[#091d20] px-2.5 py-1 font-mono text-[10px] text-[#88dfd8]">
                  <Link2 className="h-3 w-3 shrink-0" />
                  LINKED TO DISCOVERED EVIDENCE: {activeCard.canonicalLink}
                </p>
              )}
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={dismissCard}
                  className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#eab867] bg-[#eab867]/15 px-4 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#f5e1bc] hover:bg-[#eab867]/25"
                >
                  <Check className="h-3.5 w-3.5" />
                  CONTINUE [ENTER]
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* Final Waking Echo Line */}
      {selectedChoiceMsg && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#04070c]/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg border border-[#eab867]/75 bg-[#060a11]/96 p-6 text-center shadow-2xl">
            <p className="font-mono text-[10px] tracking-[0.22em] text-[#6bc2be]">
              WAKING FROM {blueprint.shortTitle.toUpperCase()}
            </p>
            <p className="mt-3 font-display text-xl leading-snug text-[#f4f7fb] sm:text-2xl">
              {selectedChoiceMsg}
            </p>
            <p className="mt-2 font-mono text-[10px] text-[#8b9eb2]">
              Inventory, evidence &amp; saves remain intact. Recorded in Dream Journal.
            </p>
            <button
              type="button"
              onClick={() => onComplete(false, buildOutcome(true))}
              className="mt-5 inline-flex min-h-[42px] items-center gap-2 border border-[#eab867] bg-[#eab867]/20 px-6 py-2 font-mono text-xs font-semibold tracking-[0.16em] text-[#f8e7c5] hover:bg-[#eab867]/30"
            >
              RETURN TO SCENE
            </button>
          </div>
        </div>
      )}

      {/* Touch Controls for phones, tablets & touchscreen laptops */}
      {touchInfo.hasTouch && !selectedChoiceMsg && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-30 px-3 pb-2">
          <TouchControls
            canInteract={Boolean(nearestHit)}
            interactLabel={nearestHit?.label}
            disabled={controlsDisabled}
            radioOpen={radioOpen}
            compactLandscape={compactLandscape}
            onAnalogMove={(x, y, mag) => inputController.setTouchAnalog(x, y, mag)}
            onDirectionChange={(dir, active) => inputController.setTouchDigitalDir(dir, active)}
            onBriskChange={(active) => inputController.setTouchBrisk(active)}
            onInteract={() => executeInteract()}
            onToggleRadio={() => setRadioOpen((v) => !v)}
            onResetInputs={resetAllInputs}
          />
        </div>
      )}

      {/* Quiet desktop controls legend (only on non-touch screens when no card is open) */}
      {!touchInfo.hasTouch && !controlsDisabled && (
        <div className="pointer-events-none absolute bottom-3 left-4 z-20 flex items-center gap-3 border border-[#1d2836]/80 bg-[#05080d]/78 px-3 py-1 font-mono text-[10px] text-[#95a6b8]">
          <span>WASD / Arrows / Click: Move</span>
          <span>·</span>
          <span>Shift: Brisk</span>
          <span>·</span>
          <span>E: Interact</span>
          <span>·</span>
          <span>R: Radio</span>
        </div>
      )}
    </div>
  );
}
