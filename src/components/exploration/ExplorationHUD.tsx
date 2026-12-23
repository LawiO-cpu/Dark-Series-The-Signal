import { useState } from 'react';
import {
  Aperture,
  BookOpen,
  Briefcase,
  Camera,
  Compass,
  Disc,
  FileSearch,
  Film,
  Flashlight,
  Gamepad2,
  HelpCircle,
  History,
  List,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  Pause,
  Radar,
  Radio,
  RotateCcw,
  Share2,
  Terminal,
  X,
} from 'lucide-react';
import type { EpisodeDef, LayoutMode, TimelineEraKey, YearKey } from '../../types/game';
import { EPISODES } from '../../data/episodes';
import { soundEngine } from '../../audio/soundEngine';
import {
  getInputPromptSpec,
  type InputDeviceMode,
  type KeyBindingsMap,
} from '../../logic/desktopInput';

interface ExplorationHUDProps {
  episode: EpisodeDef;
  roomName: string;
  eraAccent: {
    text: string;
    border: string;
    tag: string;
    bar: string;
  };
  inspectedCount: number;
  totalHotspots: number;
  nowTask: string;
  flashlightOn: boolean;
  radioOpen: boolean;
  cassetteOpen: boolean;
  cameraOpen?: boolean;
  availableTapesCount: number;
  briefOpen: boolean;
  directoryOpen: boolean;
  pendingOutcome: boolean;
  decisionReady: boolean;
  chosenChoice: boolean;
  puzzleSolved: boolean;
  hasDialogue: boolean;
  dialogueFinished: boolean;
  canReplayOpening?: boolean;
  onReplayOpening?: () => void;
  supportedCompareEras?: TimelineEraKey[];
  activeCompareEra?: TimelineEraKey | null;
  onCycleCompareEra?: () => void;
  onToggleFlashlight: () => void;
  onTriggerPulse: () => void;
  onToggleRadio: (open: boolean) => void;
  onToggleCassette: (open: boolean) => void;
  onToggleCamera?: () => void;
  onToggleBrief: () => void;
  onToggleDirectory: () => void;
  onOpenCaseFile: () => void;
  onOpenMapAt?: (locationId: string, year: YearKey) => void;
  onOpenInventory?: () => void;
  onOpenTerminal?: () => void;
  onOpenArcade?: () => void;
  onOpenAssist: () => void;
  onOpenShareModal: () => void;
  onOpenPhotoMode?: () => void;
  onOpenReplayGallery?: () => void;
  onChangeLayoutMode?: (mode: LayoutMode) => void;
  onPrimaryAction: () => void;
  inputMode?: InputDeviceMode;
  keyBindings?: Partial<KeyBindingsMap>;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  onOpenPause?: () => void;
  calmOpeningHud?: boolean;
  npcPresent?: boolean;
  speakerName?: string;
}

export function ExplorationHUD({
  episode,
  roomName,
  eraAccent,
  inspectedCount,
  totalHotspots,
  nowTask,
  flashlightOn,
  radioOpen,
  cassetteOpen,
  cameraOpen = false,
  availableTapesCount,
  briefOpen,
  directoryOpen,
  pendingOutcome,
  decisionReady,
  chosenChoice,
  puzzleSolved,
  hasDialogue,
  dialogueFinished,
  canReplayOpening,
  onReplayOpening,
  supportedCompareEras,
  activeCompareEra,
  onCycleCompareEra,
  onToggleFlashlight,
  onTriggerPulse,
  onToggleRadio,
  onToggleCassette,
  onToggleCamera,
  onToggleBrief,
  onToggleDirectory,
  onOpenCaseFile,
  onOpenMapAt,
  onOpenInventory,
  onOpenTerminal,
  onOpenArcade,
  onOpenAssist,
  onOpenShareModal,
  onOpenPhotoMode,
  onOpenReplayGallery,
  onChangeLayoutMode,
  onPrimaryAction,
  inputMode = 'keyboard',
  keyBindings,
  isFullscreen = false,
  onToggleFullscreen,
  onOpenPause,
  calmOpeningHud = false,
  npcPresent = true,
  speakerName,
}: ExplorationHUDProps) {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [objectiveExpanded, setObjectiveExpanded] = useState(false);
  const prompts = getInputPromptSpec(inputMode, keyBindings);

  const EPISODE_PUZZLE_CTA: Record<string, string> = {
    s1e1: 'Tune 86.6 FM →',
    s1e2: 'Decode Cipher →',
    s1e3: 'Align Lock →',
    s1e4: 'Balance Power →',
    s1e5: 'Open Locker →',
    s2e1: 'Route Circuit →',
    s2e2: 'Order Wall →',
    s2e3: 'Stabilize Door →',
    s2e4: 'Match Frames →',
    s2e5: 'Sequence Echoes →',
    s3e1: 'Calibrate Coil →',
    s3e2: 'Decode Voice →',
    s3e3: 'Verify Record →',
    s3e4: 'Verify Operator →',
    s3e5: 'Sync Origin →',
  };

  const shortSpeaker =
    episode.id === 's1e1'
      ? 'Voss'
      : speakerName
      ? speakerName.replace(/^(Inspector|Dr\.|The)\s+/i, '').trim().split(/\s+/)[0]
      : '';

  const primaryLabel = pendingOutcome
    ? episode.index === EPISODES.length - 1
      ? 'Final Transmission →'
      : 'Next Episode →'
    : decisionReady
    ? 'Decide →'
    : puzzleSolved
    ? 'View Decision'
    : inspectedCount >= episode.minInspectToDecide
    ? EPISODE_PUZZLE_CTA[episode.id] ?? 'Open Puzzle'
    : hasDialogue && !dialogueFinished && (!calmOpeningHud || npcPresent)
    ? episode.id === 's1e1'
      ? 'Speak to Voss →'
      : shortSpeaker
      ? `Speak to ${shortSpeaker} →`
      : 'Speak →'
    : calmOpeningHud && inspectedCount < episode.minInspectToDecide
    ? 'Inspect Clue →'
    : EPISODE_PUZZLE_CTA[episode.id] ?? 'Open Puzzle';

  return (
    <header
      data-stage-ui="true"
      data-hud-chrome="true"
      className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-2 bg-gradient-to-b from-[#05070b]/84 via-[#05070b]/35 to-transparent p-2.5 sm:p-3.5"
    >
      {/* Top-Left: Quiet Typographic Location Slate & Subtle Current Objective */}
      <div className="pointer-events-auto max-w-[min(92vw,480px)] border-l-2 border-[#f2cb7e]/70 bg-[#060a11]/84 px-3 py-1.5 backdrop-blur-[1px]">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className={`font-mono text-[11px] font-semibold tracking-wider ${eraAccent.text}`}>
            {episode.year}
          </span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <strong className="font-display text-base font-semibold text-[#f4f7fb] sm:text-lg">
            {episode.title}
          </strong>
          <span aria-hidden="true" className="hidden text-[#475569] sm:inline">·</span>
          <span className="hidden font-mono text-[10px] text-[#9fb2c2] sm:inline">
            {roomName}
          </span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className="font-mono text-[10px] tabular-nums text-[#dce6f0]">
            <span className={inspectedCount >= episode.minInspectToDecide ? 'text-[#7ae6db]' : 'text-[#f2cb7e]'}>
              {inspectedCount}/{totalHotspots}
            </span>{' '}
            clues
          </span>
        </div>
        <button
          type="button"
          onClick={() => setObjectiveExpanded((v) => !v)}
          aria-expanded={objectiveExpanded}
          className={`mt-0.5 block w-full text-left font-mono text-[10px] text-[#a6b8c8] hover:text-[#f4f7fb] ${
            objectiveExpanded ? 'whitespace-normal leading-snug' : 'truncate'
          }`}
          title="Tap to expand or collapse objective"
        >
          <span className="text-[#f2cb7e]">NOW:</span> {nowTask}
        </button>
      </div>

      {/* Top-Right: Minimal Field Tool Dock & Primary CTA */}
      <div className="pointer-events-auto relative flex flex-wrap items-center gap-1.5">
        {!calmOpeningHud && canReplayOpening && onReplayOpening && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onReplayOpening();
            }}
            title="Replay S1 E1 Opening Cinematic"
            className="inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#2c3849] bg-[#080c12]/88 px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-none transition-colors hover:border-[#eab867] hover:text-[#f7dfad]"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#eab867]" />
            <span className="hidden sm:inline">Replay Opening</span>
          </button>
        )}

        <button
          type="button"
          aria-pressed={flashlightOn}
          onClick={() => {
            soundEngine.playClick();
            onToggleFlashlight();
          }}
          title={`Toggle Brass Flashlight (${prompts.flashlight})`}
          className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-none transition-colors ${
            flashlightOn
              ? 'border-[#eab867] bg-[#21190b]/92 text-[#f7dfad]'
              : 'border-[#253040] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#eab867]'
          }`}
        >
          <Flashlight className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">{flashlightOn ? 'Lamp ON' : 'Lamp'}</span>
        </button>

        <button
          type="button"
          aria-pressed={radioOpen}
          onClick={() => {
            soundEngine.playClick();
            onToggleRadio(!radioOpen);
          }}
          title={`Toggle Pocket Radio (${prompts.radio})`}
          className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-none transition-colors ${
            radioOpen
              ? 'border-[#5ba4a4] bg-[#0d2226]/92 text-[#9ee0d8]'
              : 'border-[#253040] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#5ba4a4]'
          }`}
        >
          <Radio className="h-3.5 w-3.5 text-[#5ba4a4]" />
          <span className="hidden md:inline">Radio</span>
        </button>

        <button
          type="button"
          onClick={onTriggerPulse}
          title={`Pulse nearby clues (${prompts.pulse})`}
          className="inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#253040] bg-[#080c12]/88 px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-none hover:border-[#5ba4a4]"
        >
          <Radar className="h-3.5 w-3.5 text-[#5ba4a4]" />
          <span className="hidden md:inline">Pulse</span>
        </button>

        {!calmOpeningHud && onToggleCamera && (
          <button
            type="button"
            aria-pressed={cameraOpen}
            onClick={() => {
              soundEngine.playClick();
              onToggleCamera();
            }}
            title="Toggle 1986 SLR Field Camera (P)"
            className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-none transition-colors ${
              cameraOpen
                ? 'border-[#eab867] bg-[#21180a]/92 text-[#f7dfad]'
                : 'border-[#253040] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#eab867]'
            }`}
          >
            <Camera className="h-3.5 w-3.5 text-[#eab867]" />
            <span className="hidden md:inline">{cameraOpen ? 'SLR ON' : 'Camera'}</span>
          </button>
        )}

        {!calmOpeningHud && supportedCompareEras && supportedCompareEras.length > 1 && onCycleCompareEra && (
          <button
            type="button"
            aria-pressed={Boolean(activeCompareEra)}
            onClick={() => {
              soundEngine.playClick();
              onCycleCompareEra();
            }}
            title="Optional Non-Canonical Echo Lens: compare historical era state"
            className={`inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-none transition-colors ${
              activeCompareEra
                ? 'border-[#9b7ee0] bg-[#191229]/94 text-[#e2d6ff]'
                : 'border-[#253040] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#9b7ee0]'
            }`}
          >
            <History className="h-3.5 w-3.5 text-[#b59ef0]" />
            <span className="hidden md:inline">
              {activeCompareEra ? `Echo · ${activeCompareEra}` : 'Echo Lens'}
            </span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onOpenCaseFile();
          }}
          title="Investigation Journal & Case File (J / C)"
          className="inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#253040] bg-[#080c12]/88 px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-none hover:border-[#eab867]"
        >
          <FileSearch className="h-3.5 w-3.5 text-[#eab867]" />
          <span className="hidden lg:inline">Journal</span>
        </button>

        {!calmOpeningHud && onOpenMapAt && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenMapAt(episode.locationId, episode.year);
            }}
            title="Blackwood Map (M)"
            className="hidden sm:inline-flex min-h-[32px] items-center gap-1.5 whitespace-nowrap shrink-0 border border-[#253040] bg-[#080c12]/88 px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-none hover:border-[#5ba4a4]"
          >
            <Compass className="h-3.5 w-3.5 text-[#5ba4a4]" />
          </button>
        )}

        <button
          type="button"
          aria-expanded={toolsOpen}
          onClick={() => {
            soundEngine.playClick();
            setToolsOpen((o) => !o);
          }}
          title="Tools, Reader Mode & Directory"
          className={`inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap shrink-0 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-none transition-colors ${
            toolsOpen
              ? 'border-[#eab867] bg-[#17120a]/95 text-[#f7dfad]'
              : 'border-[#253040] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#eab867]'
          }`}
        >
          {toolsOpen ? <X className="h-3.5 w-3.5" /> : <MoreHorizontal className="h-3.5 w-3.5" />}
          <span className="hidden sm:inline">Dock</span>
        </button>

        {onToggleFullscreen && (
          <button
            type="button"
            aria-pressed={isFullscreen}
            onClick={() => {
              soundEngine.playClick();
              onToggleFullscreen();
            }}
            title={isFullscreen ? 'Exit Fullscreen (Esc)' : 'Enter Fullscreen'}
            aria-label={isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen'}
            className="hidden sm:inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap shrink-0 border border-[#253040] bg-[#080c12]/88 px-2 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-none hover:border-[#eab867]"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5 text-[#eab867]" /> : <Maximize2 className="h-3.5 w-3.5 text-[#cbd5e1]" />}
          </button>
        )}

        {onOpenPause && (
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              onOpenPause();
            }}
            title={`Pause (${prompts.pause})`}
            aria-label="Pause"
            className="hidden sm:inline-flex min-h-[32px] items-center gap-1 whitespace-nowrap shrink-0 border border-[#253040] bg-[#080c12]/88 px-2 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-none hover:border-[#eab867]"
          >
            <Pause className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onPrimaryAction();
          }}
          className="min-h-[32px] whitespace-nowrap shrink-0 bg-[#d99b43] px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#07090d] hover:bg-[#eab867]"
        >
          {chosenChoice && !pendingOutcome ? 'Decision' : primaryLabel}
        </button>

        {/* Collapsible Field Dock Drawer */}
        {toolsOpen && (
          <div className="absolute right-0 top-full z-40 mt-1.5 w-64 border border-[#2c3849] bg-[#090d14]/98 p-2.5 shadow-2xl space-y-2">
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onToggleCassette(!cassetteOpen);
                  setToolsOpen(false);
                }}
                className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#d99b43]"
              >
                <Disc className="h-3.5 w-3.5 text-[#eab867]" />
                Tape {availableTapesCount > 0 ? `(${availableTapesCount})` : ''}
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onToggleBrief();
                  setToolsOpen(false);
                }}
                className={`flex items-center gap-1.5 border px-2.5 py-2 ${
                  briefOpen
                    ? 'border-[#eab867] bg-[#1a140b] text-[#f7dfad]'
                    : 'border-[#253040] bg-[#0e141d] text-[#cbd5e1] hover:border-[#eab867]'
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-[#eab867]" />
                Scene Brief
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onToggleDirectory();
                  setToolsOpen(false);
                }}
                className={`flex items-center gap-1.5 border px-2.5 py-2 ${
                  directoryOpen
                    ? 'border-[#70d6d1] bg-[#0b1f22] text-[#d2faf5]'
                    : 'border-[#253040] bg-[#0e141d] text-[#cbd5e1] hover:border-[#5ba4a4]'
                }`}
              >
                <List className="h-3.5 w-3.5 text-[#5ba4a4]" />
                Scene Clues
              </button>

              {onOpenInventory && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenInventory();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#eab867]"
                >
                  <Briefcase className="h-3.5 w-3.5 text-[#eab867]" />
                  Inventory
                </button>
              )}

              {onOpenMapAt && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenMapAt(episode.locationId, episode.year);
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#5ba4a4]"
                >
                  <Compass className="h-3.5 w-3.5 text-[#5ba4a4]" />
                  Map [M]
                </button>
              )}

              {onOpenTerminal && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenTerminal();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#2f5256] bg-[#09181c] px-2.5 py-2 text-[#9ee0d8] hover:border-[#70d6d1]"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  SignalOS [`]
                </button>
              )}

              {onOpenArcade && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenArcade();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#4a3b22] bg-[#15110a] px-2.5 py-2 text-[#f4cf8b] hover:border-[#eab867]"
                >
                  <Gamepad2 className="h-3.5 w-3.5" />
                  Orbit Arcade
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenAssist();
                  setToolsOpen(false);
                }}
                className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#eab867]"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#9fb0c2]" />
                Assist
              </button>

              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenShareModal();
                  setToolsOpen(false);
                }}
                className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#eab867]"
              >
                <Share2 className="h-3.5 w-3.5 text-[#9fb0c2]" />
                Share Studio
              </button>

              {onOpenPhotoMode && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenPhotoMode();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#2f4556] bg-[#0b151e] px-2.5 py-2 text-[#cde3f5] hover:border-[#eab867]"
                >
                  <Aperture className="h-3.5 w-3.5 text-[#e8aa4f]" />
                  Photo Mode
                </button>
              )}

              {calmOpeningHud && canReplayOpening && onReplayOpening && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onReplayOpening();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#f2cb7e]"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[#f2cb7e]" />
                  Replay Intro
                </button>
              )}

              {calmOpeningHud && onToggleCamera && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onToggleCamera();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#f2cb7e]"
                >
                  <Camera className="h-3.5 w-3.5 text-[#f2cb7e]" />
                  {cameraOpen ? 'SLR ON' : 'Camera [P]'}
                </button>
              )}

              {calmOpeningHud && supportedCompareEras && supportedCompareEras.length > 1 && onCycleCompareEra && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onCycleCompareEra();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#253040] bg-[#0e141d] px-2.5 py-2 text-[#cbd5e1] hover:border-[#9b7ee0]"
                >
                  <History className="h-3.5 w-3.5 text-[#b59ef0]" />
                  {activeCompareEra ? `Echo · ${activeCompareEra}` : 'Echo Lens'}
                </button>
              )}

              {onOpenReplayGallery && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenReplayGallery();
                    setToolsOpen(false);
                  }}
                  className="flex items-center gap-1.5 border border-[#2d4a49] bg-[#0a1819] px-2.5 py-2 text-[#b8e6e2] hover:border-[#6bc4be]"
                >
                  <Film className="h-3.5 w-3.5 text-[#6bc4be]" />
                  Replays
                </button>
              )}
            </div>

            {onChangeLayoutMode && (
              <div className="border-t border-[#1b2432] pt-2">
                <span className="mb-1 block font-mono text-[9px] tracking-widest text-[#7c8c9e]">
                  VIEW MODE
                </span>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onChangeLayoutMode('cockpit');
                      setToolsOpen(false);
                    }}
                    className="border border-[#2b3c44] bg-[#0a1318] px-2 py-1.5 text-[#7cc2be] hover:border-[#5ba4a4]"
                  >
                    Reader · Cockpit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      onChangeLayoutMode('feed');
                      setToolsOpen(false);
                    }}
                    className="border border-[#253040] bg-[#0e141d] px-2 py-1.5 text-[#cbd5e1] hover:border-[#5ba4a4]"
                  >
                    Reader · Feed
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
