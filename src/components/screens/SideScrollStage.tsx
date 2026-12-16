import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type {
  AccessibilitySettings,
  AnomalyInvestigationAction,
  DiscoveryEntry,
  EpisodeChoice,
  EpisodeDef,
  GameState,
  Hotspot,
  LayoutMode,
  PuzzleProgress,
  YearKey,
} from '../../types/game';
import {
  ERA_TREATMENTS,
  type AmbientPropDef,
  type EnvironmentProfile,
  type EraTreatment,
} from '../../data/environmentConfig';
import type { LocationArchetype } from '../../types/game';
import type {
  EnvironmentalAnomalyDef,
  LocationMemoryShiftDef,
  PsychSequenceDef,
  TemporalEchoDef,
} from '../../data/psychologicalData';
import type { HiddenInkDecal } from '../../data/immersiveSystems';
import { EPISODES } from '../../data/episodes';
import { SceneArt } from '../visuals/SceneArt';
import { SceneAtmosphere, type ScenePropStates } from '../visuals/SceneAtmosphere';
import { LocationIntroSlate } from '../visuals/CinematicTransitionOverlay';
import { PerceptionOverlay } from '../psychological/PerceptionOverlay';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import { soundEngine } from '../../audio/soundEngine';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Disc,
  FileSearch,
  Flashlight,
  HelpCircle,
  Lock,
  MessageSquare,
  Puzzle,
  Radar,
  Radio,
  Share2,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';

export type StageOverlayMode = 'none' | 'dialogue' | 'puzzle' | 'decide' | 'brief';

interface SideScrollStageProps {
  state: GameState;
  episode: EpisodeDef;
  settings?: AccessibilitySettings;
  currentRoomId: string;
  envProfile: EnvironmentProfile;
  eraTreatment: EraTreatment;
  eraAccent: {
    border: string;
    tag: string;
    text: string;
    bar: string;
  };
  roomHotspots: Hotspot[];
  inspected: string[];
  totalHotspots: number;
  ambientProps: AmbientPropDef[];
  propStates: ScenePropStates;
  activePropNote: { prop: AmbientPropDef; toggledOn: boolean } | null;
  onClosePropNote: () => void;
  hiddenInkDecals: HiddenInkDecal[];
  flashlightOn: boolean;
  onToggleFlashlight: () => void;
  pulseActive: boolean;
  onTriggerPulse: () => void;
  modalBlocked: boolean;
  tabHidden: boolean;
  highlightedHotspotId: string | null;
  showLocationSlate: boolean;
  onDismissLocationSlate: () => void;
  activeDiscovery: DiscoveryEntry | null;
  onCloseDiscovery: () => void;
  activeAnomaly: EnvironmentalAnomalyDef | null;
  activeEcho: TemporalEchoDef | null;
  activeSilenceCaption: string | null;
  memoryShift: LocationMemoryShiftDef | null;
  previewEventMode: boolean;
  silhouetteDismissed: boolean;
  onDismissSilhouette: () => void;
  psychActionsTaken: AnomalyInvestigationAction[];
  onAnomalyAction: (anom: EnvironmentalAnomalyDef, act: AnomalyInvestigationAction) => void;
  onDismissAnomaly: () => void;
  onDismissEcho: () => void;
  onDismissMemoryShift?: () => void;
  onThunderStrike: () => void;
  onInspectHotspot: (hs: Hotspot) => void;
  onInteractProp: (prop: AmbientPropDef) => void;
  onChangeRoom: (roomId: string) => void;
  hasDialogue: boolean;
  dialogueFinished: boolean;
  speakerId: string | null;
  speakerName: string;
  speakerRole?: string;
  dialogueContext?: string;
  activeDialogueText?: string | null;
  dialogueBubbleLine?: string | null;
  dialogueBubbleSpeaker?: string;
  lastPlayerSpeech?: string | null;
  dialogueTranscriptCount?: number;
  puzzleProg: PuzzleProgress;
  decisionReady: boolean;
  pendingOutcome: boolean;
  chosenChoice?: EpisodeChoice;
  radioOpen: boolean;
  cassetteOpen: boolean;
  availableTapesCount: number;
  onToggleRadio: (open: boolean) => void;
  onToggleCassette: (open: boolean) => void;
  onOpenCaseFile: () => void;
  onOpenMapAt?: (locationId: string, year: YearKey) => void;
  onOpenAssist: () => void;
  onOpenShareModal: () => void;
  onChangeLayoutMode?: (mode: LayoutMode) => void;
  onContinueNextEpisode: () => void;
  milestoneSequence: PsychSequenceDef | null;
  onOpenDreamSequence?: (seq: PsychSequenceDef) => void;
  storyTabRequest?: { tab: 'scene' | 'talk' | 'puzzle' | 'decide'; seq: number } | null;
  scrollToPuzzleSignal?: number;
  puzzleFocus: boolean;
  renderDiscoveryCard: () => ReactNode;
  renderDialogueContent: () => ReactNode;
  renderPuzzleContent: () => ReactNode;
  renderDecisionContent: () => ReactNode;
  renderOutcomeCard: () => ReactNode;
  renderNarrativeBlocks: () => ReactNode;
  renderFieldToolReactions: () => ReactNode;
}

type WorldTarget =
  | { kind: 'hotspot'; id: string; x: number; y: number; label: string; done: boolean; needsLamp: boolean; hs: Hotspot }
  | { kind: 'prop'; id: string; x: number; y: number; label: string; prop: AmbientPropDef }
  | { kind: 'npc'; id: string; x: number; y: number; label: string }
  | { kind: 'puzzle'; id: string; x: number; y: number; label: string }
  | { kind: 'portal'; id: string; x: number; y: number; label: string; roomId: string };

const GROUND_Y_PCT = 81;

function HotspotGlyph({ category, done }: { category: string; done: boolean }) {
  if (done) {
    return (
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M3.5 8.5L6.5 11.5L12.5 5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }
  switch (category) {
    case 'SIGNAL':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="10" r="1.6" fill="currentColor" />
          <path d="M5 7.5A4.2 4.2 0 0 1 11 7.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M2.8 5.2A7.2 7.2 0 0 1 13.2 5.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'ITEM':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="5.5" cy="8" r="2.6" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 8H13.5M11.5 8V10.5M13.5 8V10" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'TIMELINE':
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <circle cx="8" cy="8" r="5" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 5V8.2L10.3 9.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M8 2.5L13.5 8L8 13.5L2.5 8Z" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="8" cy="8" r="1.5" fill="currentColor" />
        </svg>
      );
  }
}

function ForegroundParallaxSilhouettes({
  archetype,
  scrollT,
  stageWidthPct,
  reducedMotion,
}: {
  archetype: LocationArchetype;
  scrollT: number;
  stageWidthPct: number;
  reducedMotion: boolean;
}) {
  const fgWidthPct = Math.round(stageWidthPct * 1.15);
  const fgMaxPan = ((fgWidthPct - 100) / fgWidthPct) * 100;
  const fgPan = reducedMotion ? -fgMaxPan * 0.5 : -scrollT * fgMaxPan;
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-25 overflow-hidden"
    >
      <div
        className="relative h-full will-change-transform"
        style={{
          width: `${fgWidthPct}%`,
          transform: `translate3d(${fgPan.toFixed(2)}%, 0, 0)`,
          transition: reducedMotion ? 'none' : 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg
          viewBox="0 0 1280 720"
          preserveAspectRatio="none"
          className="h-full w-full opacity-70"
        >
          {archetype === 'forest' && (
            <g fill="#04070a">
              <path d="M0 0 L85 0 L48 165 L92 185 L34 390 L64 415 L0 640 Z" />
              <path d="M1280 0 L1185 0 L1228 190 L1182 215 L1242 420 L1208 450 L1280 680 Z" />
              <path d="M180 0 Q235 45 280 18 Q310 62 365 26 L365 0 Z" opacity="0.65" />
              <path d="M880 0 Q940 54 995 22 Q1040 58 1105 16 L1105 0 Z" opacity="0.65" />
              <path d="M0 680 Q320 650 640 684 Q960 704 1280 672 L1280 720 L0 720 Z" />
            </g>
          )}
          {(archetype === 'bunker' || archetype === 'cave' || archetype === 'powerplant') && (
            <g fill="#040609">
              <rect x="0" y="0" width="38" height="720" />
              <rect x="1242" y="0" width="38" height="720" />
              <path d="M38 0 L165 0 L38 145 Z" opacity="0.85" />
              <path d="M1242 0 L1115 0 L1242 145 Z" opacity="0.85" />
              <rect x="0" y="0" width="1280" height="18" opacity="0.8" />
              <path d="M190 18 Q340 58 490 18" fill="none" stroke="#080c12" strokeWidth="4" />
              <path d="M770 18 Q940 64 1110 18" fill="none" stroke="#080c12" strokeWidth="4" />
              <rect x="0" y="688" width="1280" height="32" />
            </g>
          )}
          {(archetype === 'residential' || archetype === 'hq' || archetype === 'arcade') && (
            <g fill="#04060a">
              <rect x="0" y="0" width="44" height="720" opacity="0.88" />
              <rect x="1236" y="0" width="44" height="720" opacity="0.88" />
              <rect x="0" y="0" width="1280" height="16" opacity="0.72" />
              <rect x="0" y="688" width="1280" height="32" opacity="0.92" />
            </g>
          )}
        </svg>
      </div>
    </div>
  );
}

function StageNpcSvg({
  personId,
  finished,
  isEcho,
  facingLeft,
  reducedMotion,
}: {
  personId: string | null;
  finished: boolean;
  isEcho: boolean;
  facingLeft: boolean;
  reducedMotion: boolean;
}) {
  const strokeColor = isEcho ? '#70d6d1' : finished ? '#5ba4a4' : '#eab867';
  const fillBody = isEcho ? 'rgba(13, 28, 34, 0.72)' : '#131b25';
  const fillHead = isEcho ? 'rgba(18, 38, 46, 0.78)' : '#192330';

  return (
    <svg
      width="58"
      height="102"
      viewBox="0 0 58 102"
      style={{ transform: facingLeft ? 'scaleX(-1)' : undefined }}
      className={`mx-auto drop-shadow-[0_10px_16px_rgba(0,0,0,0.88)] transition-transform group-hover:scale-105 ${
        reducedMotion ? '' : 'stage-breath'
      } ${isEcho ? 'opacity-85' : ''}`}
      aria-hidden="true"
    >
      <ellipse cx="29" cy="98" rx="18" ry="4" fill="rgba(0,0,0,0.68)" />
      <ellipse
        cx="29"
        cy="98"
        rx="13"
        ry="2.5"
        fill={isEcho ? 'rgba(112,214,209,0.26)' : finished ? 'rgba(91,164,164,0.18)' : 'rgba(234,184,103,0.2)'}
      />

      {/* Echo / 86.6 FM Frequency Rings for Operator & Intercom Voices */}
      {isEcho && (
        <g opacity="0.65">
          <path d="M12 24 A17 17 0 0 1 18 10" fill="none" stroke="#70d6d1" strokeWidth="1.1" strokeDasharray="2 2" />
          <path d="M46 24 A17 17 0 0 0 40 10" fill="none" stroke="#70d6d1" strokeWidth="1.1" strokeDasharray="2 2" />
        </g>
      )}

      {/* Coat & Legs Silhouette */}
      <path
        d={
          personId === 'emil'
            ? 'M18 44 C18 32, 40 32, 40 44 L41 74 L35 74 L34 95 L30 95 L29 76 L25 95 L21 95 L21 74 L16 74 Z'
            : personId === 'hannah'
            ? 'M18 45 C18 34, 40 34, 40 45 L42 68 L35 68 L34 95 L30 95 L29 73 L25 95 L21 95 L21 68 L16 68 Z'
            : 'M17 44 C17 31, 41 31, 41 44 L44 77 L35 77 L34 95 L30 95 L29 77 L25 95 L21 95 L21 77 L14 77 Z'
        }
        fill={fillBody}
        stroke={strokeColor}
        strokeWidth="1.25"
        strokeDasharray={isEcho ? '3 2' : undefined}
      />

      {/* Role-Authentic Accents */}
      {personId === 'voss' && (
        <>
          <path d="M24 37 L29 48 L34 37" fill="none" stroke="#36485e" strokeWidth="1.2" />
          <circle cx="34" cy="45" r="1.6" fill="#eab867" />
        </>
      )}
      {personId === 'maren' && (
        <>
          <rect x="35" y="47" width="4" height="16" rx="1.5" fill="#2c3e4c" stroke="#9ee0d8" strokeWidth="0.8" />
          <circle cx="31" cy="39" r="1.4" fill="#d99b43" />
        </>
      )}
      {personId === 'hannah' && (
        <path d="M23 36 L29 45 L35 36" fill="none" stroke="#eab867" strokeWidth="1.2" />
      )}
      {personId === 'emil' && (
        <path d="M24 48 Q29 52 34 48" fill="none" stroke="#d99b43" strokeWidth="1.1" />
      )}
      {(personId === 'daniel' || personId === 'operator') && (
        <rect x="19" y="54" width="6" height="9" rx="1" fill="#0d151c" stroke="#5ba4a4" strokeWidth="0.9" />
      )}

      {/* Head */}
      <circle
        cx="29"
        cy="23"
        r="8.5"
        fill={fillHead}
        stroke={strokeColor}
        strokeWidth="1.25"
        strokeDasharray={isEcho ? '3 2' : undefined}
      />

      {/* Character Headgear / Spectacles */}
      {personId === 'voss' && (
        <path d="M20 18 L39 18 L36 13 L22 13 Z" fill="#18222e" stroke="#eab867" strokeWidth="1" />
      )}
      {personId === 'emil' && (
        <circle cx="32" cy="23" r="2.3" fill="none" stroke="#d99b43" strokeWidth="0.9" />
      )}
      {(personId === 'operator' || personId === 'daniel') && (
        <path d="M21 21 A8.5 8.5 0 0 1 37 21" fill="none" stroke={strokeColor} strokeWidth="1.8" />
      )}

      {!finished && <circle cx="29" cy="7" r="2.4" fill={strokeColor} opacity="0.92" />}
    </svg>
  );
}

function StageHardwareSvg({
  year,
  solved,
  decisionReady,
}: {
  year: YearKey;
  solved: boolean;
  decisionReady: boolean;
}) {
  const accent = decisionReady ? '#eab867' : year === 1920 ? '#d99b43' : year === 1953 ? '#eab867' : '#70d6d1';
  const led = solved ? '#77c294' : '#eab867';

  if (year === 1920) {
    // 1920 Brass Harmonic Copper Coil & Telegraph Key
    return (
      <svg width="60" height="72" viewBox="0 0 60 72" className="mx-auto drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-105" aria-hidden="true">
        <ellipse cx="30" cy="69" rx="19" ry="3.5" fill="rgba(0,0,0,0.72)" />
        <rect x="27" y="42" width="6" height="26" fill="#231b12" stroke="#5b452a" strokeWidth="1" />
        <rect x="18" y="64" width="24" height="4.5" rx="1" fill="#2b2116" />
        <rect x="11" y="20" width="38" height="24" rx="2" fill="#17120c" stroke={accent} strokeWidth="1.3" />
        {/* Silk-wound copper cylinder */}
        <rect x="17" y="10" width="16" height="16" rx="2" fill="#6b3e1d" stroke="#eab867" strokeWidth="1.1" />
        <line x1="17" y1="14" x2="33" y2="14" stroke="#f7dfad" strokeOpacity="0.45" strokeWidth="0.9" />
        <line x1="17" y1="18" x2="33" y2="18" stroke="#f7dfad" strokeOpacity="0.45" strokeWidth="0.9" />
        <line x1="17" y1="22" x2="33" y2="22" stroke="#f7dfad" strokeOpacity="0.45" strokeWidth="0.9" />
        {/* Analog Brass Gauge & Filament Bulb */}
        <circle cx="41" cy="31" r="5" fill="#090806" stroke="#d99b43" strokeWidth="1" />
        <line x1="41" y1="31" x2="44" y2="28" stroke="#f7dfad" strokeWidth="1.1" />
        <circle cx="25" cy="7" r="2.8" fill={led} opacity="0.9" />
      </svg>
    );
  }

  if (year === 1953) {
    // 1953 Bakelite Vacuum-Tube Relay Console
    return (
      <svg width="60" height="72" viewBox="0 0 60 72" className="mx-auto drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-105" aria-hidden="true">
        <ellipse cx="30" cy="69" rx="19" ry="3.5" fill="rgba(0,0,0,0.72)" />
        <path d="M15 44 Q8 57 14 68" fill="none" stroke="#2d261d" strokeWidth="2" />
        <rect x="26" y="42" width="8" height="26" fill="#181c22" stroke="#363e49" strokeWidth="1" />
        <rect x="20" y="65" width="20" height="4" rx="1" fill="#21262e" />
        <rect x="10" y="16" width="40" height="28" rx="3" fill="#151412" stroke={accent} strokeWidth="1.35" />
        {/* Twin glowing vacuum tubes */}
        <rect x="17" y="8" width="5" height="9" rx="2.5" fill="rgba(234,184,103,0.35)" stroke="#eab867" strokeWidth="1" />
        <rect x="26" y="8" width="5" height="9" rx="2.5" fill="rgba(234,184,103,0.35)" stroke="#eab867" strokeWidth="1" />
        {/* Bakelite frequency dial + status lamp */}
        <circle cx="24" cy="30" r="6" fill="#090b0e" stroke="#94a3b8" strokeWidth="1" />
        <line x1="24" y1="30" x2="27.5" y2="26.5" stroke="#eab867" strokeWidth="1.3" />
        <rect x="35" y="23" width="10" height="12" rx="1" fill="#0b0e12" stroke="#334155" strokeWidth="0.9" />
        <circle cx="40" cy="38" r="2.2" fill={led} />
      </svg>
    );
  }

  // 1986 CRT Oscilloscope / 2019 Forensic Spectral Analyzer
  return (
    <svg width="60" height="72" viewBox="0 0 60 72" className="mx-auto drop-shadow-[0_8px_14px_rgba(0,0,0,0.9)] transition-transform group-hover:scale-105" aria-hidden="true">
      <ellipse cx="30" cy="69" rx="19" ry="3.5" fill="rgba(0,0,0,0.72)" />
      <path d="M16 42 Q6 56 12 68" fill="none" stroke="#263442" strokeWidth="2" strokeLinecap="round" />
      <rect x="26" y="42" width="8" height="26" fill="#141d28" stroke="#2b3a4b" strokeWidth="1" />
      <rect x="21" y="65" width="18" height="4" rx="1" fill="#1c2735" />
      <rect x="10" y="14" width="40" height="30" rx="2.5" fill="#0c151e" stroke={accent} strokeWidth="1.4" />
      <rect x="15" y="18" width="22" height="14" rx="1" fill="#050b10" stroke="#29404b" strokeWidth="1" />
      <path
        d={year === 2019 ? 'M17 28 L20 22 L23 26 L26 19 L29 27 L32 21 L35 26' : 'M17 25 L21 25 L23 20 L26 29 L29 22 L31 25 L35 25'}
        fill="none"
        stroke={accent}
        strokeWidth="1.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="43" cy="21" r="2.6" fill="#1b2836" stroke="#64748b" strokeWidth="0.9" />
      <circle cx="43" cy="29" r="2.6" fill="#1b2836" stroke="#64748b" strokeWidth="0.9" />
      <circle cx="17" cy="38" r="2" fill={led} />
      <circle cx="24" cy="38" r="2" fill="#5ba4a4" />
      <rect x="31" y="36.5" width="13" height="3" rx="0.5" fill="#1a2634" />
      <line x1="42" y1="3" x2="42" y2="14" stroke="#70c7c4" strokeWidth="1.5" />
      <circle cx="42" cy="3" r="2.5" fill={accent} />
    </svg>
  );
}

export function SideScrollStage({
  state,
  episode,
  settings,
  currentRoomId,
  envProfile,
  eraTreatment,
  eraAccent,
  roomHotspots,
  inspected,
  totalHotspots,
  ambientProps,
  propStates,
  activePropNote,
  onClosePropNote,
  hiddenInkDecals,
  flashlightOn,
  onToggleFlashlight,
  pulseActive,
  onTriggerPulse,
  modalBlocked,
  tabHidden,
  highlightedHotspotId,
  showLocationSlate,
  onDismissLocationSlate,
  activeDiscovery,
  onCloseDiscovery,
  activeAnomaly,
  activeEcho,
  activeSilenceCaption,
  memoryShift,
  previewEventMode,
  silhouetteDismissed,
  onDismissSilhouette,
  psychActionsTaken,
  onAnomalyAction,
  onDismissAnomaly,
  onDismissEcho,
  onDismissMemoryShift,
  onThunderStrike,
  onInspectHotspot,
  onInteractProp,
  onChangeRoom,
  hasDialogue,
  dialogueFinished,
  speakerId,
  speakerName,
  speakerRole,
  dialogueContext,
  activeDialogueText,
  dialogueBubbleLine,
  dialogueBubbleSpeaker,
  lastPlayerSpeech,
  dialogueTranscriptCount = 0,
  puzzleProg,
  decisionReady,
  pendingOutcome,
  chosenChoice,
  radioOpen,
  cassetteOpen,
  availableTapesCount,
  onToggleRadio,
  onToggleCassette,
  onOpenCaseFile,
  onOpenMapAt,
  onOpenAssist,
  onOpenShareModal,
  onChangeLayoutMode,
  onContinueNextEpisode,
  milestoneSequence,
  onOpenDreamSequence,
  storyTabRequest,
  scrollToPuzzleSignal = 0,
  puzzleFocus,
  renderDiscoveryCard,
  renderDialogueContent,
  renderPuzzleContent,
  renderDecisionContent,
  renderOutcomeCard,
  renderNarrativeBlocks,
  renderFieldToolReactions,
}: SideScrollStageProps) {
  const reducedMotion = settings?.reducedMotion ?? false;
  const highVis = settings?.highVisibility ?? false;

  // Player & walking physics (horizontal 6% .. 94% across world coordinates)
  const [playerX, setPlayerX] = useState<number>(22);
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [isWalking, setIsWalking] = useState<boolean>(false);
  const [walkTargetX, setWalkTargetX] = useState<number | null>(null);
  const [stridePhase, setStridePhase] = useState<number>(0);

  // Cursor / flashlight aim in world % coordinates (0..100)
  const [aimWorld, setAimWorld] = useState<{ x: number; y: number }>({ x: 46, y: 54 });
  const [overlay, setOverlay] = useState<StageOverlayMode>('none');
  const [pendingAction, setPendingAction] = useState<WorldTarget | null>(null);
  const [playerBubbleText, setPlayerBubbleText] = useState<string | null>(null);

  const stageOuterRef = useRef<HTMLDivElement | null>(null);
  const beamRef = useRef<{ x: number; y: number }>({ x: 46, y: 54 });
  const aimWorldRef = useRef<{ x: number; y: number }>({ x: 46, y: 54 });
  const flashlightOnRef = useRef<boolean>(flashlightOn);
  const keysHeldRef = useRef<{ left: boolean; right: boolean }>({ left: false, right: false });
  const shiftHeldRef = useRef<boolean>(false);
  const fastWalkRef = useRef<boolean>(false);
  const lastGroundClickRef = useRef<{ time: number; x: number }>({ time: 0, x: 0 });
  const prevRoomMetaRef = useRef<{ episodeId: string; roomIdx: number } | null>(null);
  const prevTranscriptRef = useRef<{ episodeId: string; count: number }>({
    episodeId: episode.id,
    count: dialogueTranscriptCount,
  });
  const playerBubbleTimerRef = useRef<number | null>(null);
  const playerXRef = useRef<number>(22);
  const walkTargetRef = useRef<number | null>(null);
  const pendingActionRef = useRef<WorldTarget | null>(null);
  const strideAccRef = useRef<number>(0);

  playerXRef.current = playerX;
  walkTargetRef.current = walkTargetX;
  pendingActionRef.current = pendingAction;
  aimWorldRef.current = aimWorld;
  flashlightOnRef.current = flashlightOn;

  const currentRoomIdx = useMemo(
    () => Math.max(0, episode.rooms.findIndex((r) => r.id === currentRoomId)),
    [episode.rooms, currentRoomId]
  );
  const currentRoom = episode.rooms[currentRoomIdx];
  const prevRoom = currentRoomIdx > 0 ? episode.rooms[currentRoomIdx - 1] : null;
  const nextRoom =
    currentRoomIdx >= 0 && currentRoomIdx < episode.rooms.length - 1
      ? episode.rooms[currentRoomIdx + 1]
      : null;

  // Reset stage state cleanly with doorway spawn memory when navigating adjacent rooms
  useEffect(() => {
    const prevMeta = prevRoomMetaRef.current;
    let spawnX = 22;
    let spawnFacing: 'left' | 'right' = 'right';

    if (prevMeta && prevMeta.episodeId === episode.id && prevMeta.roomIdx !== currentRoomIdx) {
      if (currentRoomIdx > prevMeta.roomIdx) {
        spawnX = 14;
        spawnFacing = 'right';
      } else {
        spawnX = 86;
        spawnFacing = 'left';
      }
    }
    prevRoomMetaRef.current = { episodeId: episode.id, roomIdx: currentRoomIdx };

    setPlayerX(spawnX);
    playerXRef.current = spawnX;
    setFacing(spawnFacing);
    setWalkTargetX(null);
    walkTargetRef.current = null;
    fastWalkRef.current = false;
    setPendingAction(null);
    pendingActionRef.current = null;
    setIsWalking(false);
    setPlayerBubbleText(null);
    if (playerBubbleTimerRef.current !== null) {
      window.clearTimeout(playerBubbleTimerRef.current);
      playerBubbleTimerRef.current = null;
    }
    const defaultAimX = spawnFacing === 'left' ? 62 : 46;
    setAimWorld({ x: defaultAimX, y: 54 });
    beamRef.current = { x: defaultAimX, y: 54 };
    setOverlay('none');
  }, [episode.id, currentRoomId, currentRoomIdx]);

  // Show two-way investigator speech bubble briefly whenever the player speaks a line
  useEffect(() => {
    const prev = prevTranscriptRef.current;
    if (prev.episodeId !== episode.id) {
      prevTranscriptRef.current = { episodeId: episode.id, count: dialogueTranscriptCount };
      return;
    }
    if (dialogueTranscriptCount > prev.count && lastPlayerSpeech) {
      prevTranscriptRef.current = { episodeId: episode.id, count: dialogueTranscriptCount };
      setPlayerBubbleText(lastPlayerSpeech);
      if (playerBubbleTimerRef.current !== null) {
        window.clearTimeout(playerBubbleTimerRef.current);
      }
      playerBubbleTimerRef.current = window.setTimeout(() => {
        setPlayerBubbleText(null);
        playerBubbleTimerRef.current = null;
      }, 3800);
    } else {
      prevTranscriptRef.current = { episodeId: episode.id, count: dialogueTranscriptCount };
    }
  }, [episode.id, dialogueTranscriptCount, lastPlayerSpeech]);

  useEffect(() => {
    return () => {
      if (playerBubbleTimerRef.current !== null) {
        window.clearTimeout(playerBubbleTimerRef.current);
      }
    };
  }, []);

  // Honor external jumps from Case File, Inventory, Puzzle Notebook, or Decision lock
  useEffect(() => {
    if (scrollToPuzzleSignal > 0 || puzzleFocus) {
      setOverlay('puzzle');
    }
  }, [scrollToPuzzleSignal, puzzleFocus]);

  useEffect(() => {
    if (pendingOutcome) {
      setOverlay('decide');
    }
  }, [pendingOutcome]);

  useEffect(() => {
    if (!storyTabRequest) return;
    if (storyTabRequest.tab === 'talk' && hasDialogue) setOverlay('dialogue');
    else if (storyTabRequest.tab === 'puzzle') setOverlay('puzzle');
    else if (storyTabRequest.tab === 'decide') setOverlay('decide');
    else setOverlay('none');
  }, [storyTabRequest, hasDialogue]);

  // Anchor each episode's dialogue contact to the room matching their scene context
  const npcRoomId = useMemo(() => {
    const firstRoomId = episode.rooms[0]?.id ?? currentRoomId;
    const preferredByEpisode: Record<string, string> = {
      s1e1: 'bend',
      s1e2: 'window',
      s1e3: 'door',
      s1e4: 'meters',
      s1e5: 'bulkhead',
      s2e1: 'counter',
      s2e2: 'wall',
      s2e4: 'table',
    };
    const mapped = preferredByEpisode[episode.id];
    if (mapped && episode.rooms.some((r) => r.id === mapped)) {
      return mapped;
    }
    return firstRoomId;
  }, [episode.id, episode.rooms, currentRoomId]);

  const getRoomPortalMeta = useCallback(
    (roomId: string) => {
      const defaultRoomId = episode.rooms[0]?.id;
      const roomHs = episode.hotspots.filter((h) => (h.roomId ?? defaultRoomId) === roomId);
      const remainingClues = roomHs.filter((h) => !inspected.includes(h.id)).length;
      const hasPendingContact = hasDialogue && !dialogueFinished && npcRoomId === roomId;
      return {
        totalClues: roomHs.length,
        remainingClues,
        hasPendingContact,
      };
    },
    [episode.hotspots, episode.rooms, inspected, hasDialogue, dialogueFinished, npcRoomId]
  );

  // Determine in-world NPC placement (only rendered inside their anchored room) & puzzle hardware node placement
  const showNpc = hasDialogue && currentRoomId === npcRoomId;
  const npcX = 56;
  const puzzleNodeX = nextRoom ? 78 : 82;

  const worldTargets = useMemo<WorldTarget[]>(() => {
    const items: WorldTarget[] = [];

    for (const hs of roomHotspots) {
      const done = inspected.includes(hs.id);
      const needsLamp = Boolean(hs.requiresFlashlight && !flashlightOn && !done);
      items.push({
        kind: 'hotspot',
        id: hs.id,
        x: Math.max(10, Math.min(89, hs.x)),
        y: Math.max(26, Math.min(72, hs.y)),
        label: needsLamp ? 'Faint mark (Lamp)' : hs.label,
        done,
        needsLamp,
        hs,
      });
    }

    for (const prop of ambientProps) {
      items.push({
        kind: 'prop',
        id: `prop_${prop.id}`,
        x: Math.max(10, Math.min(90, prop.x)),
        y: Math.max(26, Math.min(76, prop.y)),
        label: prop.label,
        prop,
      });
    }

    if (showNpc) {
      items.push({
        kind: 'npc',
        id: 'npc_stage',
        x: npcX,
        y: 66,
        label: dialogueFinished ? `${speakerName} (Spoken)` : `Talk · ${speakerName}`,
      });
    }

    items.push({
      kind: 'puzzle',
      id: 'puzzle_terminal',
      x: puzzleNodeX,
      y: 64,
      label: decisionReady
        ? 'Broadcast Decision'
        : puzzleProg.solved
        ? `Solved · ${episode.puzzle.title}`
        : `Solve · ${episode.puzzle.title}`,
    });

    if (prevRoom) {
      items.push({
        kind: 'portal',
        id: `portal_prev_${prevRoom.id}`,
        x: 5,
        y: 72,
        label: prevRoom.name,
        roomId: prevRoom.id,
      });
    }
    if (nextRoom) {
      items.push({
        kind: 'portal',
        id: `portal_next_${nextRoom.id}`,
        x: 95,
        y: 72,
        label: nextRoom.name,
        roomId: nextRoom.id,
      });
    }

    return items;
  }, [
    roomHotspots,
    inspected,
    flashlightOn,
    ambientProps,
    showNpc,
    dialogueFinished,
    speakerName,
    puzzleNodeX,
    decisionReady,
    puzzleProg.solved,
    episode.puzzle.title,
    prevRoom,
    nextRoom,
  ]);

  const nearestTarget = useMemo(() => {
    let best: { target: WorldTarget; dist: number } | null = null;
    for (const t of worldTargets) {
      const d = Math.abs(t.x - playerX);
      const threshold = t.kind === 'portal' ? 8 : t.kind === 'npc' ? 13.5 : 11.5;
      if (d <= threshold && (!best || d < best.dist)) {
        best = { target: t, dist: d };
      }
    }
    return best?.target ?? null;
  }, [worldTargets, playerX]);

  const executeWorldTarget = useCallback(
    (target: WorldTarget) => {
      onDismissLocationSlate();
      if (target.kind === 'hotspot') {
        onInspectHotspot(target.hs);
      } else if (target.kind === 'prop') {
        onInteractProp(target.prop);
      } else if (target.kind === 'npc') {
        soundEngine.playClick();
        onCloseDiscovery();
        onClosePropNote();
        setFacing(target.x >= playerXRef.current ? 'right' : 'left');
        setOverlay('dialogue');
      } else if (target.kind === 'puzzle') {
        soundEngine.playClick();
        onCloseDiscovery();
        onClosePropNote();
        setOverlay(decisionReady || chosenChoice ? 'decide' : 'puzzle');
      } else if (target.kind === 'portal') {
        soundEngine.playClick();
        onChangeRoom(target.roomId);
      }
    },
    [
      onDismissLocationSlate,
      onInspectHotspot,
      onInteractProp,
      onCloseDiscovery,
      onClosePropNote,
      decisionReady,
      chosenChoice,
      onChangeRoom,
    ]
  );

  // Trigger an interaction: elevated hotspots inspect remotely via flashlight beam, NPCs pause at conversational spacing
  const triggerOrWalkToTarget = useCallback(
    (target: WorldTarget) => {
      const dist = Math.abs(target.x - playerXRef.current);
      const beamDist = Math.hypot(target.x - aimWorldRef.current.x, target.y - aimWorldRef.current.y);
      const canRemoteBeamInspect =
        target.kind === 'hotspot' &&
        flashlightOnRef.current &&
        target.y <= 54 &&
        (beamDist <= 16 || dist <= 28);
      const standThreshold = target.kind === 'npc' ? 13.5 : 11.5;

      if (dist <= standThreshold || canRemoteBeamInspect) {
        if ((canRemoteBeamInspect && dist > 11.5) || target.kind === 'npc') {
          setFacing(target.x >= playerXRef.current ? 'right' : 'left');
        }
        setWalkTargetX(null);
        fastWalkRef.current = false;
        setPendingAction(null);
        executeWorldTarget(target);
      } else {
        soundEngine.playClick();
        fastWalkRef.current = shiftHeldRef.current;
        setPendingAction(target);
        const destX =
          target.kind === 'npc'
            ? playerXRef.current <= target.x
              ? Math.max(8, target.x - 9.5)
              : Math.min(92, target.x + 9.5)
            : target.x;
        setWalkTargetX(destX);
      }
    },
    [executeWorldTarget]
  );

  // Archetype-scaled panoramic world stage width (wider for outdoor forests/caves, tighter for interiors)
  const stageWidthPct = useMemo(() => {
    switch (envProfile.archetype) {
      case 'forest':
      case 'cave':
      case 'powerplant':
        return 148;
      case 'bunker':
      case 'hq':
        return 126;
      default:
        return 118;
    }
  }, [envProfile.archetype]);

  // 2D Character Walk & Camera Physics Loop
  const controlsPaused = modalBlocked || tabHidden || overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief';

  useEffect(() => {
    if (controlsPaused) {
      keysHeldRef.current = { left: false, right: false };
      shiftHeldRef.current = false;
      fastWalkRef.current = false;
      setIsWalking(false);
      return;
    }

    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      let dir = 0;
      if (keysHeldRef.current.left) dir -= 1;
      if (keysHeldRef.current.right) dir += 1;

      const curX = playerXRef.current;
      const targetX = walkTargetRef.current;
      const baseSpeed = stageWidthPct >= 140 ? 22 : 25;

      if (dir !== 0) {
        // Manual keyboard movement cancels click-to-walk target
        if (targetX !== null) {
          setWalkTargetX(null);
          walkTargetRef.current = null;
          fastWalkRef.current = false;
          setPendingAction(null);
          pendingActionRef.current = null;
        }
        const brisk = shiftHeldRef.current;
        const speed = brisk ? 36 : baseSpeed;
        const nextX = Math.max(5, Math.min(95, curX + dir * speed * dt));
        playerXRef.current = nextX;
        setPlayerX(nextX);
        setFacing(dir < 0 ? 'left' : 'right');
        setIsWalking(true);
        strideAccRef.current += dt * (brisk ? 14 : 9.5);
        setStridePhase(strideAccRef.current);
      } else if (targetX !== null) {
        const diff = targetX - curX;
        if (Math.abs(diff) <= 1.2) {
          playerXRef.current = targetX;
          setPlayerX(targetX);
          setWalkTargetX(null);
          walkTargetRef.current = null;
          fastWalkRef.current = false;
          setIsWalking(false);
          const pending = pendingActionRef.current;
          if (pending) {
            setPendingAction(null);
            pendingActionRef.current = null;
            executeWorldTarget(pending);
          }
        } else {
          const stepDir = diff > 0 ? 1 : -1;
          const brisk = shiftHeldRef.current || fastWalkRef.current;
          const speed = brisk ? 37 : baseSpeed + 3;
          const nextX = Math.max(5, Math.min(95, curX + stepDir * speed * dt));
          playerXRef.current = nextX;
          setPlayerX(nextX);
          setFacing(stepDir < 0 ? 'left' : 'right');
          setIsWalking(true);
          strideAccRef.current += dt * (brisk ? 14.5 : 10.5);
          setStridePhase(strideAccRef.current);
        }
      } else {
        setIsWalking(false);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [controlsPaused, executeWorldTarget, stageWidthPct]);

  // Keyboard bindings: A/D or ArrowLeft/ArrowRight to walk, Shift for brisk stride, E/Space to interact, Esc to close overlays
  useEffect(() => {
    const isTypingTarget = (t: EventTarget | null) =>
      t instanceof HTMLInputElement ||
      t instanceof HTMLTextAreaElement ||
      t instanceof HTMLSelectElement ||
      (t instanceof HTMLElement && t.isContentEditable);

    const onKeyDown = (e: KeyboardEvent) => {
      if (modalBlocked || isTypingTarget(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      shiftHeldRef.current = e.shiftKey;

      if (e.key === 'Escape' && overlay !== 'none') {
        e.preventDefault();
        setOverlay('none');
        return;
      }

      if (overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief') return;

      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        keysHeldRef.current.left = true;
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        keysHeldRef.current.right = true;
      } else if ((e.key === 'e' || e.key === 'E' || e.key === ' ') && overlay === 'none') {
        if (nearestTarget) {
          e.preventDefault();
          executeWorldTarget(nearestTarget);
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      shiftHeldRef.current = e.shiftKey;
      if (e.key === 'a' || e.key === 'A' || e.key === 'ArrowLeft') {
        keysHeldRef.current.left = false;
      } else if (e.key === 'd' || e.key === 'D' || e.key === 'ArrowRight') {
        keysHeldRef.current.right = false;
      }
    };

    const onBlur = () => {
      keysHeldRef.current = { left: false, right: false };
      shiftHeldRef.current = false;
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [modalBlocked, overlay, nearestTarget, executeWorldTarget]);

  // Panoramic world camera horizontal pan proportional to stageWidthPct
  const scrollT = useMemo(() => Math.max(0, Math.min(1, (playerX - 14) / 72)), [playerX]);
  const worldScale = stageWidthPct / 100;
  const maxPanPct = ((stageWidthPct - 100) / stageWidthPct) * 100;
  const worldPanPct = reducedMotion ? -maxPanPct * 0.5 : -scrollT * maxPanPct;
  const worldOffsetVw = (worldPanPct / 100) * stageWidthPct;

  // Dynamic conic flashlight angle from character's lamp hand to pointer aim
  const lampOrigin = useMemo(
    () => ({
      x: playerX + (facing === 'right' ? 2.1 : -2.1),
      y: GROUND_Y_PCT - 9.5,
    }),
    [playerX, facing]
  );

  const flashlightBeam = useMemo(() => {
    const dx = aimWorld.x - lampOrigin.x;
    const dy = aimWorld.y - lampOrigin.y;
    // CSS conic-gradient 0deg is UP, clockwise. atan2(dx, -dy) gives clockwise degrees from UP.
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    const dist = Math.hypot(dx, dy);
    return { deg, dist };
  }, [aimWorld, lampOrigin]);

  // Sync beamRef for SceneAtmosphere particles
  useEffect(() => {
    beamRef.current = aimWorld;
  }, [aimWorld]);

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = stageOuterRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    // Convert viewport pointer to world % accounting for worldOffsetVw and worldScale
    const viewX = ((e.clientX - rect.left) / rect.width) * 100;
    const viewY = Math.max(8, Math.min(94, ((e.clientY - rect.top) / rect.height) * 100));
    const worldX = Math.max(0, Math.min(100, (viewX - worldOffsetVw) / worldScale));

    setAimWorld({ x: worldX, y: viewY });
    if (activeAnomaly?.visualKind === 'silhouette_vanish' && !silhouetteDismissed) {
      if (Math.hypot(worldX - 62, viewY - 58) < 13) {
        onDismissSilhouette();
      }
    }
  };

  const handleStageBackgroundClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only walk if clicking directly on the stage ground/background, not buttons/overlays
    if ((e.target as HTMLElement).closest('button, [data-stage-ui="true"]')) return;
    if (overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief') return;

    const el = stageOuterRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const viewX = ((e.clientX - rect.left) / rect.width) * 100;
    const worldX = Math.max(5, Math.min(95, (viewX - worldOffsetVw) / worldScale));
    const now = performance.now();
    const isDoubleClick =
      e.detail >= 2 ||
      (now - lastGroundClickRef.current.time <= 340 && Math.abs(worldX - lastGroundClickRef.current.x) <= 8);
    lastGroundClickRef.current = { time: now, x: worldX };

    onDismissLocationSlate();
    setPendingAction(null);
    fastWalkRef.current = e.shiftKey || isDoubleClick;
    setWalkTargetX(worldX);
  };

  const legSwing = isWalking ? Math.sin(stridePhase) * 18 : 0;
  const bodyBob = isWalking ? Math.abs(Math.sin(stridePhase)) * -2.2 : 0;

  const dialogueCameraLiftPct = overlay === 'dialogue' && !reducedMotion ? -10.5 : 0;

  return (
    <div
      ref={stageOuterRef}
      onPointerMove={handleStagePointerMove}
      onClick={handleStageBackgroundClick}
      className="relative h-[calc(100dvh-113px)] min-h-[320px] w-full overflow-hidden bg-[#05070b] select-none sm:min-h-[380px] lg:h-full lg:min-h-0"
    >
      {/* PANORAMIC 2D SIDE-SCROLLING WORLD STAGE */}
      <div
        className="relative h-full will-change-transform"
        style={{
          width: `${stageWidthPct}%`,
          transform: `translate3d(${worldPanPct.toFixed(2)}%, ${dialogueCameraLiftPct}%, 0)`,
          transition: reducedMotion ? 'none' : 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        {/* Background Artwork with Era Grading */}
        <div
          className="absolute inset-0"
          style={{
            filter: highVis
              ? undefined
              : activeAnomaly?.visualKind === 'era_bleed_2052'
              ? ERA_TREATMENTS[2052].cssFilter
              : eraTreatment.cssFilter,
            transition: 'filter 750ms ease',
          }}
        >
          <SceneArt theme={episode.artTheme} year={episode.year} roomId={currentRoomId} />
        </div>

        {/* Living Weather / Particle Canvas */}
        <SceneAtmosphere
          year={episode.year}
          flashlightOn={flashlightOn}
          beam={aimWorld}
          beamRefExternal={beamRef}
          profile={envProfile}
          settings={settings}
          paused={modalBlocked || tabHidden}
          activeAnomaly={activeAnomaly?.visualKind ?? null}
          silhouetteDismissed={silhouetteDismissed}
          propStates={propStates}
          onThunderStrike={onThunderStrike}
        />

        {/* Hidden-Ink Decals (strictly revealed inside flashlight pool around aimWorld) */}
        {flashlightOn && hiddenInkDecals.length > 0 && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10"
            style={{
              clipPath: `circle(165px at ${aimWorld.x.toFixed(1)}% ${aimWorld.y.toFixed(1)}%)`,
            }}
          >
            {hiddenInkDecals.map((d, i) => (
              <div
                key={`${episode.id}_ink_${i}`}
                style={{ left: `${d.x}%`, top: `${d.y}%` }}
                className="absolute -translate-x-1/2 -translate-y-1/2 -rotate-3 text-center font-mono select-none"
              >
                <span className="block text-sm font-bold tracking-[0.22em] text-[#9ff3ea] drop-shadow-[0_0_10px_rgba(91,164,164,0.95)]">
                  {d.glyph}
                </span>
                <span className="block text-[10px] tracking-widest text-[#f7dfad]/90">
                  [{d.caption}]
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Dynamic Directional Flashlight Darkness + Conic Beam + Cursor Aim Reticle */}
        {flashlightOn && (
          <div className="pointer-events-none absolute inset-0 z-10">
            {/* Ambient dark veil with bright pool around investigator and cursor */}
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle 195px at ${aimWorld.x.toFixed(1)}% ${aimWorld.y.toFixed(
                  1
                )}%, rgba(247,223,173,0.14) 0%, rgba(7,9,13,0.5) 55%, rgba(4,6,10,0.88) 100%)`,
              }}
            />
            {/* Warm ambient ground bounce beneath the investigator's lamp */}
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(ellipse 110px 52px at ${playerX.toFixed(1)}% ${(GROUND_Y_PCT + 1).toFixed(
                  1
                )}%, rgba(234,184,103,0.18) 0%, transparent 72%)`,
              }}
            />
            {/* Volumetric directional cone from investigator's brass lamp */}
            <div
              className="absolute inset-0 mix-blend-screen"
              style={{
                background: `conic-gradient(from ${(flashlightBeam.deg - 16).toFixed(
                  1
                )}deg at ${lampOrigin.x.toFixed(1)}% ${lampOrigin.y.toFixed(
                  1
                )}%, rgba(247,223,173,0) 0deg, rgba(247,223,173,0.24) 16deg, rgba(247,223,173,0) 32deg)`,
                maskImage: `radial-gradient(circle 440px at ${lampOrigin.x.toFixed(1)}% ${lampOrigin.y.toFixed(
                  1
                )}%, black 0%, rgba(0,0,0,0.48) 55%, transparent 100%)`,
                WebkitMaskImage: `radial-gradient(circle 440px at ${lampOrigin.x.toFixed(1)}% ${lampOrigin.y.toFixed(
                  1
                )}%, black 0%, rgba(0,0,0,0.48) 55%, transparent 100%)`,
              }}
            />
            {/* Optical cursor reticle inside flashlight beam */}
            <div
              style={{ left: `${aimWorld.x.toFixed(2)}%`, top: `${aimWorld.y.toFixed(2)}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              <div className="relative h-7 w-7 rounded-full border border-[#f7dfad]/30 shadow-[0_0_16px_rgba(247,223,173,0.22)]">
                <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#f7dfad]/70" />
              </div>
            </div>
          </div>
        )}

        {/* Ground Walk-Plane Shadow, Drifting Fog & Subtle Path Horizon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[27%] bg-gradient-to-t from-[#04060a]/95 via-[#070b11]/55 to-transparent"
        />
        <div
          aria-hidden="true"
          style={{ top: `${GROUND_Y_PCT - 7}%` }}
          className={`pointer-events-none absolute -inset-x-6 z-10 h-16 bg-gradient-to-r from-transparent via-[#9ee0d8]/10 to-transparent blur-xl ${
            reducedMotion ? '' : 'stage-fog-drift'
          }`}
        />
        <div
          aria-hidden="true"
          style={{ top: `${GROUND_Y_PCT}%` }}
          className="pointer-events-none absolute inset-x-0 z-10 h-px bg-gradient-to-r from-transparent via-[#d99b43]/30 to-transparent"
        />

        {/* Click-to-Walk Destination Ring */}
        {walkTargetX !== null && (
          <div
            aria-hidden="true"
            style={{ left: `${walkTargetX}%`, top: `${GROUND_Y_PCT}%` }}
            className="pointer-events-none absolute z-15 -translate-x-1/2 -translate-y-1/2"
          >
            <div className="flex h-4 w-10 items-center justify-center rounded-full border border-[#eab867]/85 bg-[#eab867]/15 shadow-[0_0_14px_rgba(234,184,103,0.35)]">
              <span className="h-1.5 w-3.5 rounded-full bg-[#f7dfad]/85" />
            </div>
          </div>
        )}

        {/* IN-WORLD NPC SILHOUETTE + CONVERSATION BUBBLE */}
        {showNpc && (() => {
          const isNpcEcho =
            speakerId === 'operator' || /ECHO|INTERCOM|PLAYBACK/i.test(dialogueContext ?? '');
          const isNpcNear = Math.abs(playerX - npcX) <= 15;
          const activeSpeechSnippet =
            overlay === 'dialogue'
              ? dialogueBubbleLine
              : !dialogueFinished && isNpcNear
              ? activeDialogueText ?? null
              : null;
          const showSpeechBubble =
            Boolean(activeSpeechSnippet) && overlay !== 'puzzle' && overlay !== 'decide' && overlay !== 'brief';

          return (
            <button
              type="button"
              onClick={() => {
                const npcTarget = worldTargets.find((t) => t.kind === 'npc');
                if (npcTarget) triggerOrWalkToTarget(npcTarget);
              }}
              style={{ left: `${npcX}%`, top: `${GROUND_Y_PCT}%` }}
              aria-label={`Speak with ${speakerName}`}
              className={`group absolute -translate-x-1/2 -translate-y-full pb-1 focus-visible:outline-none ${
                showSpeechBubble ? 'z-30' : 'z-20'
              }`}
            >
              {/* Diegetic In-World Speech Bubble (Proximity Whisper or Live Conversation) */}
              {showSpeechBubble && (
                <div
                  className={`pointer-events-none mx-auto mb-2 w-max max-w-[205px] sm:max-w-[250px] border px-3 py-2 text-left shadow-[0_12px_28px_rgba(0,0,0,0.92)] backdrop-blur-md transition-all ${
                    isNpcEcho
                      ? 'border-[#70d6d1]/80 bg-[#07161b]/96 text-[#dffaf6]'
                      : 'border-[#eab867]/85 bg-[#0d1016]/96 text-[#f7f2e7]'
                  }`}
                >
                  <div className="mb-0.5 flex items-center justify-between gap-2 font-mono text-[9px] tracking-wider uppercase">
                    <span className={`truncate ${isNpcEcho ? 'text-[#70d6d1]' : 'text-[#eab867]'}`}>
                      {overlay === 'dialogue' ? dialogueBubbleSpeaker ?? speakerName : speakerName}
                    </span>
                    {overlay === 'none' && (
                      <span className="shrink-0 border border-[#eab867]/60 bg-[#eab867]/15 px-1 text-[8px] font-bold text-[#f7dfad]">
                        E · TALK
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-3 text-[11px] leading-snug italic text-[#e2e8f0]">
                    “{activeSpeechSnippet}”
                  </p>
                  <svg
                    width="14"
                    height="7"
                    viewBox="0 0 14 7"
                    className="mx-auto -mb-[15px] mt-1 block"
                    aria-hidden="true"
                  >
                    <path
                      d="M1 0 L7 6 L13 0 Z"
                      fill={isNpcEcho ? '#07161b' : '#0d1016'}
                      stroke={isNpcEcho ? '#70d6d1' : '#eab867'}
                      strokeWidth="1"
                    />
                  </svg>
                </div>
              )}

              {/* Floating Interaction Nameplate with Portrait Medallion */}
              <div
                className={`mb-2 inline-flex items-center gap-2 border px-2.5 py-1 font-mono text-[10px] whitespace-nowrap shadow-[0_8px_20px_rgba(0,0,0,0.85)] backdrop-blur-sm transition-all ${
                  nearestTarget?.kind === 'npc'
                    ? 'border-[#eab867] bg-[#161108]/95 text-[#f7dfad] scale-105'
                    : 'border-[#2c3849]/90 bg-[#080c12]/90 text-[#d8e1ec] opacity-90 group-hover:border-[#eab867] group-hover:opacity-100'
                }`}
              >
                {speakerId && (
                  <span className="h-5 w-5 shrink-0 overflow-hidden rounded-full border border-[#eab867]/50 bg-[#0a0f17]">
                    <CharacterPortrait personId={speakerId} size="sm" year={episode.year} className="!h-5 !w-5" />
                  </span>
                )}
                {nearestTarget?.kind === 'npc' && !showSpeechBubble && (
                  <span className="border border-[#eab867]/70 bg-[#eab867]/20 px-1 text-[9px] font-bold text-[#f7dfad]">
                    E
                  </span>
                )}
                <MessageSquare className={`h-3 w-3 shrink-0 ${isNpcEcho ? 'text-[#70d6d1]' : 'text-[#eab867]'}`} />
                <span className="max-w-[155px] truncate">
                  {isNpcEcho
                    ? `${speakerName} · Signal`
                    : dialogueFinished
                    ? speakerName
                    : `Talk · ${speakerName}`}
                </span>
              </div>

              <StageNpcSvg
                personId={speakerId}
                finished={dialogueFinished}
                isEcho={isNpcEcho}
                facingLeft={playerX < npcX}
                reducedMotion={reducedMotion}
              />
            </button>
          );
        })()}

        {/* IN-WORLD PUZZLE / DECISION HARDWARE NODE (ERA-AUTHENTIC) */}
        <button
          type="button"
          onClick={() => {
            const pTarget = worldTargets.find((t) => t.kind === 'puzzle');
            if (pTarget) triggerOrWalkToTarget(pTarget);
          }}
          style={{ left: `${puzzleNodeX}%`, top: `${GROUND_Y_PCT}%` }}
          aria-label={decisionReady ? 'Broadcast episode decision' : `Open puzzle: ${episode.puzzle.title}`}
          className={`group absolute -translate-x-1/2 -translate-y-full pb-1 focus-visible:outline-none ${
            nearestTarget?.kind === 'puzzle' ? 'z-25' : 'z-20'
          }`}
        >
          <div
            className={`mb-2 flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] whitespace-nowrap shadow-[0_8px_20px_rgba(0,0,0,0.85)] backdrop-blur-sm transition-all ${
              nearestTarget?.kind === 'puzzle'
                ? 'border-[#70d6d1] bg-[#091c20]/96 text-[#d2faf5] scale-105'
                : decisionReady
                ? 'border-[#d99b43] bg-[#171108]/92 text-[#f7dfad]'
                : 'border-[#2f4b52] bg-[#081216]/90 text-[#9ee0d8] group-hover:border-[#70d6d1]'
            }`}
          >
            {nearestTarget?.kind === 'puzzle' && (
              <span className="border border-[#70d6d1]/70 bg-[#70d6d1]/20 px-1 text-[9px] font-bold">
                E
              </span>
            )}
            <Puzzle className="h-3 w-3 shrink-0" />
            <span className="max-w-[175px] truncate">
              {chosenChoice
                ? 'Decision Logged'
                : decisionReady
                ? 'Signal Ready · Decide'
                : puzzleProg.solved
                ? 'Puzzle Solved'
                : episode.puzzle.title}
            </span>
          </div>
          <StageHardwareSvg
            year={episode.year}
            solved={puzzleProg.solved}
            decisionReady={decisionReady}
          />
        </button>

        {/* SUBTLE IN-WORLD AMBIENT PROPS (Diegetic Diamond Micro-Beacons) */}
        {ambientProps.map((prop) => {
          const isToggled = prop.toggleKey ? Boolean(propStates[prop.toggleKey]) : false;
          const isNear = nearestTarget?.kind === 'prop' && nearestTarget.prop.id === prop.id;
          const clampedPropX = Math.max(10, Math.min(90, prop.x));
          const clampedPropY = Math.max(24, Math.min(75, prop.y));
          const beamLit =
            flashlightOn && Math.hypot(clampedPropX - aimWorld.x, clampedPropY - aimWorld.y) <= 12;

          return (
            <button
              key={prop.id}
              type="button"
              onClick={() => {
                const t = worldTargets.find((w) => w.id === `prop_${prop.id}`);
                if (t) triggerOrWalkToTarget(t);
              }}
              style={{ left: `${clampedPropX}%`, top: `${clampedPropY}%` }}
              aria-label={`Inspect ${prop.label}`}
              className="group absolute z-15 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center focus-visible:outline-none"
            >
              {/* Diamond Micro-Beacon */}
              <span
                className={`h-2.5 w-2.5 rotate-45 border transition-all duration-200 ${
                  isNear
                    ? 'scale-125 border-[#70d6d1] bg-[#70d6d1]/40 shadow-[0_0_12px_rgba(112,214,209,0.7)]'
                    : isToggled
                    ? 'border-[#eab867] bg-[#eab867]/35 shadow-[0_0_10px_rgba(234,184,103,0.45)]'
                    : beamLit
                    ? 'scale-110 border-[#70c7c4] bg-[#70c7c4]/30'
                    : prop.category === 'EQUIPMENT'
                    ? 'border-[#eab867]/65 bg-[#090d14]/75 opacity-75 group-hover:scale-125 group-hover:opacity-100'
                    : 'border-[#70c7c4]/60 bg-[#090d14]/75 opacity-70 group-hover:scale-125 group-hover:opacity-100'
                }`}
              />
              {/* Floating Label Revealed on Hover, Focus, or Proximity */}
              <span
                className={`pointer-events-none absolute bottom-full mb-1 flex items-center gap-1 whitespace-nowrap border px-2 py-0.5 font-mono text-[10px] shadow-lg backdrop-blur-sm transition-all duration-150 ${
                  isNear
                    ? 'opacity-100 translate-y-0 border-[#70c7c4] bg-[#0a1d20]/95 text-[#d2faf5]'
                    : 'opacity-0 translate-y-1 border-[#2c3849]/90 bg-[#070a0f]/92 text-[#cbd5e1] group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100'
                }`}
              >
                {isNear && (
                  <span className="border border-[#70c7c4]/70 px-1 text-[9px] font-bold">E</span>
                )}
                <span>{prop.label}</span>
              </span>
            </button>
          );
        })}

        {/* DIEGETIC OPTICAL RETICLE HOTSPOTS ON THE STAGE */}
        {roomHotspots.map((hs, idx) => {
          const done = inspected.includes(hs.id);
          const hiddenDark = hs.requiresFlashlight && !flashlightOn && !done;
          const clampedX = Math.max(10, Math.min(89, hs.x));
          const clampedY = Math.max(26, Math.min(72, hs.y));
          const isNear = nearestTarget?.kind === 'hotspot' && nearestTarget.hs.id === hs.id;
          const isSpotlit = highlightedHotspotId === hs.id;
          const beamIlluminates =
            flashlightOn && Math.hypot(clampedX - aimWorld.x, clampedY - aimWorld.y) <= 13;
          const isElevatedBeam =
            clampedY <= 54 &&
            flashlightOn &&
            !isNear &&
            (beamIlluminates || Math.abs(clampedX - playerX) <= 28);
          const fullLabel = hiddenDark ? 'Faint mark (Lamp)' : hs.label;
          const showPlacard =
            isNear || isSpotlit || (pulseActive && !done) || (beamIlluminates && !done);

          return (
            <button
              key={hs.id}
              type="button"
              onClick={() => {
                const t = worldTargets.find((w) => w.kind === 'hotspot' && w.id === hs.id);
                if (t) triggerOrWalkToTarget(t);
              }}
              style={{ left: `${clampedX}%`, top: `${clampedY}%` }}
              aria-label={fullLabel}
              className={`group absolute -translate-x-1/2 -translate-y-1/2 flex h-11 w-11 items-center justify-center rounded-full transition-all focus-visible:outline-none ${
                isSpotlit || isNear ? 'z-25 scale-110' : done ? 'z-10' : 'z-15'
              } ${overlay === 'dialogue' && done && !isSpotlit ? 'opacity-35' : ''}`}
            >
              {/* Sonar / Spotlight Pulse Ring */}
              {(pulseActive && !done) || isSpotlit ? (
                <span
                  aria-hidden="true"
                  className="pulse-ring pointer-events-none absolute inset-0 rounded-full border border-[#eab867]"
                />
              ) : null}

              {/* Outer Rotating Dashed Optical Ring */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0.5 rounded-full border border-dashed transition-all duration-300 ${
                  !reducedMotion && (!done || isSpotlit || beamIlluminates) ? 'stage-reticle-spin' : ''
                } ${
                  isSpotlit
                    ? 'border-[#70d6d1]/95 opacity-100'
                    : isNear
                    ? 'border-[#eab867]/95 opacity-100'
                    : done
                    ? 'border-[#4b7259]/45 opacity-55'
                    : hiddenDark && !beamIlluminates
                    ? 'border-[#3e4c5e]/35 opacity-30 group-hover:opacity-80'
                    : beamIlluminates
                    ? 'border-[#f7dfad]/90 opacity-100'
                    : 'border-[#d99b43]/55 opacity-75 group-hover:border-[#eab867] group-hover:opacity-100'
                }`}
              />

              {/* Inner Optical Lens Badge */}
              <span
                className={`relative flex h-7 w-7 items-center justify-center rounded-full border backdrop-blur-sm transition-all duration-200 ${
                  isSpotlit
                    ? 'border-[#70d6d1] bg-[#0a2326]/95 text-[#d2faf5] shadow-[0_0_18px_rgba(112,214,209,0.55)]'
                    : isNear
                    ? 'border-[#eab867] bg-[#1a1308]/95 text-[#fff0cf] shadow-[0_0_18px_rgba(234,184,103,0.55)]'
                    : done
                    ? 'border-[#3a5443]/90 bg-[#0c1711]/88 text-[#8fc7a4]'
                    : hiddenDark && !beamIlluminates
                    ? 'border-[#253040]/50 bg-[#07090d]/55 text-[#667282]/75 opacity-55 group-hover:opacity-95'
                    : beamIlluminates
                    ? 'border-[#f7dfad] bg-[#1d1509]/92 text-[#fff1c7] shadow-[0_0_16px_rgba(247,223,173,0.45)]'
                    : 'border-[#d99b43]/85 bg-[#0a0e15]/88 text-[#f7dfad] shadow-[0_4px_14px_rgba(0,0,0,0.75)] group-hover:scale-110 group-hover:border-[#eab867]'
                }`}
              >
                <HotspotGlyph category={hs.timelineId ? 'TIMELINE' : hs.category} done={done} />
              </span>

              {/* Floating Editorial Placard (Blooms on Hover, Proximity, Pulse, or Beam Sweep) */}
              <span
                className={`pointer-events-none absolute bottom-full mb-1.5 flex items-center gap-1.5 whitespace-nowrap border px-2.5 py-1 font-mono text-[10px] shadow-[0_8px_22px_rgba(0,0,0,0.88)] backdrop-blur-sm transition-all duration-150 ${
                  showPlacard
                    ? 'opacity-100 translate-y-0'
                    : 'opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 group-focus-visible:opacity-100 group-focus-visible:translate-y-0'
                } ${
                  isSpotlit
                    ? 'border-[#70d6d1] bg-[#092023]/96 text-[#d2faf5]'
                    : isNear
                    ? 'border-[#eab867] bg-[#1a1308]/96 text-[#fff0cf]'
                    : done
                    ? 'border-[#3a5443] bg-[#0d1812]/94 text-[#9ecbb0]'
                    : 'border-[#d99b43]/85 bg-[#0a0d13]/94 text-[#f7dfad]'
                }`}
              >
                {isNear ? (
                  <span className="border border-[#eab867]/80 bg-[#eab867]/20 px-1 text-[9px] font-bold text-[#f7dfad]">
                    E
                  </span>
                ) : isElevatedBeam && !done ? (
                  <span className="border border-[#70d6d1]/60 bg-[#70d6d1]/15 px-1 text-[8px] font-semibold tracking-wider text-[#9ee0d8]">
                    BEAM
                  </span>
                ) : null}
                <span className="text-[9px] text-[#94a3b8] sm:hidden">#{idx + 1}</span>
                <span>{fullLabel}</span>
              </span>
            </button>
          );
        })}

        {/* WALKABLE 2D INVESTIGATOR CHARACTER */}
        <div
          aria-hidden="true"
          style={{
            left: `${playerX}%`,
            top: `${GROUND_Y_PCT}%`,
            transform: `translate(-50%, -100%)`,
          }}
          className={`pointer-events-none absolute will-change-transform ${
            playerBubbleText ? 'z-30' : 'z-25'
          }`}
        >
          {/* Two-Way Investigator Reply Speech Bubble */}
          {playerBubbleText && overlay !== 'puzzle' && overlay !== 'decide' && overlay !== 'brief' && (
            <div className="mx-auto mb-2 w-max max-w-[205px] sm:max-w-[240px] border border-[#70d6d1]/85 bg-[#071419]/96 px-2.5 py-1.5 text-left shadow-[0_10px_24px_rgba(0,0,0,0.92)] backdrop-blur-md">
              <span className="mb-0.5 block font-mono text-[8px] tracking-widest text-[#70d6d1]">
                YOU · {episode.year}
              </span>
              <p className="line-clamp-3 text-[11px] leading-snug text-[#e2f7f5]">
                “{playerBubbleText}”
              </p>
              <svg
                width="12"
                height="6"
                viewBox="0 0 12 6"
                className="mx-auto -mb-[12px] mt-1 block"
                aria-hidden="true"
              >
                <path d="M1 0 L6 5 L11 0 Z" fill="#071419" stroke="#70d6d1" strokeWidth="1" />
              </svg>
            </div>
          )}

          <svg
            width="68"
            height="110"
            viewBox="0 0 68 110"
            className={`overflow-visible drop-shadow-[0_12px_20px_rgba(0,0,0,0.92)] ${
              !isWalking && !reducedMotion ? 'stage-breath' : ''
            }`}
            style={{
              transform: `translateY(${bodyBob.toFixed(1)}px) scaleX(${facing === 'left' ? -1 : 1})`,
            }}
          >
            {/* Ground shadow + Subtle Footstep Dust */}
            <ellipse cx="34" cy="105" rx="19" ry="4" fill="rgba(0,0,0,0.72)" />
            {isWalking && (
              <g opacity="0.45">
                <circle cx="17" cy="103" r="3" fill="#94a3b8" />
                <circle cx="11" cy="101" r="2" fill="#94a3b8" />
              </g>
            )}

            {/* Back & Front Legs with stride swing */}
            <g transform={`rotate(${(-legSwing).toFixed(1)} 34 68)`}>
              <rect x="28" y="68" width="5.5" height="33" rx="2.5" fill="#101720" stroke="#2c3a4b" strokeWidth="1" />
              <path d="M27 99 L37 99 L38 103 L27 103 Z" fill="#1a222d" />
            </g>
            <g transform={`rotate(${legSwing.toFixed(1)} 34 68)`}>
              <rect x="35" y="68" width="5.5" height="33" rx="2.5" fill="#16202c" stroke="#3c4c60" strokeWidth="1" />
              <path d="M34 99 L44 99 L45 103 L34 103 Z" fill="#232d3b" />
            </g>

            {/* Fluttering Scarf Tail */}
            <path
              d={
                isWalking
                  ? 'M25 34 Q14 39 8 36 Q15 44 26 40 Z'
                  : 'M25 34 Q19 42 18 48 Q23 47 26 40 Z'
              }
              fill="#8b3430"
              opacity="0.92"
            />

            {/* Field Coat, Collar & Walkman/Radio Satchel */}
            <path
              d="M23 36 C23 29, 45 29, 45 36 L49 75 L37 76 L31 76 L19 75 Z"
              fill="#192330"
              stroke="#eab867"
              strokeOpacity="0.6"
              strokeWidth="1.2"
            />
            <path d="M28 33 L34 42 L40 33" fill="none" stroke="#eab867" strokeOpacity="0.45" strokeWidth="1.1" />
            <rect x="21" y="54" width="9" height="12" rx="1.5" fill="#121820" stroke="#5ba4a4" strokeWidth="1" />
            <circle cx="25.5" cy="57.5" r="1" fill="#70d6d1" />
            <line x1="23" y1="36" x2="24" y2="54" stroke="#5ba4a4" strokeWidth="1.1" />

            {/* Head + Retro Headphones */}
            <circle cx="34" cy="20" r="8.5" fill="#1e2a38" stroke="#eab867" strokeOpacity="0.72" strokeWidth="1.2" />
            <path d="M26 19 A8.5 8.5 0 0 1 42 19" fill="none" stroke="#d99b43" strokeWidth="2" />
            <rect x="30.5" y="17" width="3.5" height="6" rx="1.5" fill="#d99b43" />

            {/* Arm + Brass Flashlight pointing toward aim */}
            <g
              transform={`rotate(${(
                facing === 'right'
                  ? Math.max(-45, Math.min(45, flashlightBeam.deg - 90))
                  : Math.max(-45, Math.min(45, -flashlightBeam.deg - 90))
              ).toFixed(1)} 36 40)`}
            >
              <line x1="36" y1="40" x2="51" y2="41" stroke="#243140" strokeWidth="5" strokeLinecap="round" />
              <rect x="49" y="38.5" width="8.5" height="4.5" rx="1" fill="#d99b43" />
              {flashlightOn && (
                <>
                  <circle cx="58.5" cy="40.8" r="6" fill="rgba(255,241,199,0.28)" />
                  <circle cx="58" cy="40.8" r="3" fill="#fff1c7" opacity="0.96" />
                </>
              )}
            </g>
          </svg>
        </div>

        {/* Sonar Pulse Wave */}
        {pulseActive && (
          <div
            aria-hidden="true"
            style={{ left: `${playerX}%`, top: `${GROUND_Y_PCT - 10}%` }}
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2"
          >
            <div className="h-52 w-52 rounded-full border border-[#5ba4a4]/80 animate-ping" />
          </div>
        )}
      </div>

      {/* FOREGROUND 2.5D PARALLAX SILHOUETTES */}
      <ForegroundParallaxSilhouettes
        archetype={envProfile.archetype}
        scrollT={scrollT}
        stageWidthPct={stageWidthPct}
        reducedMotion={reducedMotion}
      />

      {/* EDGE GRADIENT VIGNETTE */}
      <div className="pointer-events-none absolute inset-0 z-25 bg-gradient-to-t from-[#05070b]/88 via-transparent to-[#05070b]/68" />

      {/* MINIMAL TOP HUD OVERLAY */}
      <header
        data-stage-ui="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-wrap items-start justify-between gap-2 bg-gradient-to-b from-[#05070b]/82 via-[#05070b]/35 to-transparent p-2.5 sm:p-3.5"
      >
        {/* Left: Clean Unboxed Location & Progress Slate */}
        <div className="pointer-events-auto flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 bg-[#070a0f]/78 px-3 py-1.5 backdrop-blur-sm">
          <span className={`font-mono text-[11px] font-semibold tracking-wider ${eraAccent.text}`}>
            {episode.year}
          </span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <strong className="font-display text-base font-semibold text-[#f0f4f8] sm:text-lg">
            {episode.title}
          </strong>
          <span aria-hidden="true" className="hidden text-[#475569] sm:inline">·</span>
          <span className="hidden font-mono text-[10px] text-[#9fb0c2] sm:inline">
            {currentRoom?.name ?? episode.locationLabel}
          </span>
          <span aria-hidden="true" className="text-[#475569]">·</span>
          <span className="font-mono text-[10px] tabular-nums text-[#cbd5e1]">
            <span className={inspected.length >= episode.minInspectToDecide ? 'text-[#77c294]' : 'text-[#eab867]'}>
              {inspected.length}/{totalHotspots}
            </span>{' '}
            clues
          </span>
        </div>

        {/* Right: Sleek Tactile Field Tools & Reader Mode Escape */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            aria-pressed={flashlightOn}
            onClick={() => {
              soundEngine.playClick();
              onToggleFlashlight();
            }}
            title="Toggle Brass Flashlight (F)"
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-xs transition-colors ${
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
            onClick={onTriggerPulse}
            title="Pulse scene hotspots (V)"
            className="inline-flex items-center gap-1.5 border border-[#253040] bg-[#080c12]/88 px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-xs hover:border-[#5ba4a4]"
          >
            <Radar className="h-3.5 w-3.5 text-[#5ba4a4]" />
            <span className="hidden sm:inline">Pulse</span>
          </button>

          <button
            type="button"
            aria-pressed={radioOpen}
            onClick={() => {
              soundEngine.playClick();
              onToggleRadio(!radioOpen);
            }}
            title="Toggle Pocket Radio (R)"
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-xs transition-colors ${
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
            aria-pressed={cassetteOpen}
            onClick={() => {
              soundEngine.playClick();
              onToggleCassette(!cassetteOpen);
            }}
            title="Open Cassette Deck"
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-xs transition-colors ${
              cassetteOpen
                ? 'border-[#d99b43] bg-[#21180b]/92 text-[#f7dfad]'
                : 'border-[#253040] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#d99b43]'
            }`}
          >
            <Disc className="h-3.5 w-3.5 text-[#eab867]" />
            <span className="hidden md:inline">Tape{availableTapesCount > 0 ? ` (${availableTapesCount})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setOverlay((o) => (o === 'brief' ? 'none' : 'brief'));
            }}
            title="Read Episode Brief & Echoes"
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] backdrop-blur-xs transition-colors ${
              overlay === 'brief'
                ? 'border-[#eab867] bg-[#1a140b]/92 text-[#f7dfad]'
                : 'border-[#253040] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#eab867]'
            }`}
          >
            <BookOpen className="h-3.5 w-3.5 text-[#eab867]" />
            <span className="hidden sm:inline">Brief</span>
          </button>

          {onOpenMapAt && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onOpenMapAt(episode.locationId, episode.year);
              }}
              title="Temporal Map"
              className="inline-flex items-center gap-1.5 border border-[#253040] bg-[#080c12]/88 px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-xs hover:border-[#5ba4a4]"
            >
              <Compass className="h-3.5 w-3.5 text-[#5ba4a4]" />
            </button>
          )}

          <button
            type="button"
            onClick={onOpenCaseFile}
            title="Case File (C)"
            className="inline-flex items-center gap-1.5 border border-[#253040] bg-[#080c12]/88 px-2.5 py-1.5 font-mono text-[11px] text-[#cbd5e1] backdrop-blur-xs hover:border-[#eab867]"
          >
            <FileSearch className="h-3.5 w-3.5 text-[#eab867]" />
          </button>

          <button
            type="button"
            onClick={onOpenAssist}
            title="Assist & Hints"
            className="inline-flex items-center gap-1 border border-[#253040] bg-[#080c12]/88 px-2 py-1.5 font-mono text-[11px] text-[#9fb0c2] backdrop-blur-xs hover:border-[#eab867]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onOpenShareModal}
            title="Share Episode Snapshot"
            className="hidden sm:inline-flex items-center gap-1 border border-[#253040] bg-[#080c12]/88 px-2 py-1.5 font-mono text-[11px] text-[#9fb0c2] backdrop-blur-xs hover:border-[#eab867]"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>

          {onChangeLayoutMode && (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onChangeLayoutMode('cockpit');
              }}
              title="Switch to Reader Mode (Compact Cockpit)"
              className="border border-[#2b3c44] bg-[#0a1318]/90 px-2.5 py-1.5 font-mono text-[10px] text-[#7cc2be] backdrop-blur-xs hover:border-[#5ba4a4] hover:text-[#e6eaef]"
            >
              Reader Mode
            </button>
          )}

          {/* Contextual Primary Action */}
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              if (pendingOutcome) onContinueNextEpisode();
              else if (decisionReady || chosenChoice) setOverlay('decide');
              else if (inspected.length >= episode.minInspectToDecide && !puzzleProg.solved) setOverlay('puzzle');
              else if (hasDialogue && !dialogueFinished) setOverlay('dialogue');
              else setOverlay('puzzle');
            }}
            className="bg-[#d99b43] px-3 py-1.5 font-mono text-[11px] font-semibold tracking-wider text-[#07090d] hover:bg-[#eab867]"
          >
            {pendingOutcome
              ? episode.index === EPISODES.length - 1
                ? 'Final Transmission →'
                : 'Next Episode →'
              : decisionReady
              ? 'Decide →'
              : puzzleProg.solved
              ? 'View Decision'
              : 'Open Puzzle'}
          </button>
        </div>
      </header>

      {/* VIEWPORT-ANCHORED ROOM EDGE DOORWAY PORTALS WITH CLUE & CONTACT INDICATORS */}
      {overlay === 'none' && !activeDiscovery && !activePropNote && (
        <>
          {prevRoom && (() => {
            const meta = getRoomPortalMeta(prevRoom.id);
            const isNear = nearestTarget?.kind === 'portal' && nearestTarget.roomId === prevRoom.id;
            return (
              <button
                type="button"
                data-stage-ui="true"
                onClick={() => {
                  const t = worldTargets.find((w) => w.kind === 'portal' && w.roomId === prevRoom.id);
                  if (t) triggerOrWalkToTarget(t);
                }}
                className={`group absolute left-3 bottom-12 sm:bottom-13 z-25 flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] shadow-lg backdrop-blur-sm transition-colors ${
                  isNear
                    ? 'border-[#eab867] bg-[#161108]/95 text-[#f7dfad]'
                    : 'border-[#2c3849] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#eab867] hover:text-[#f7dfad]'
                }`}
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0 text-[#eab867] transition-transform group-hover:-translate-x-0.5" />
                {isNear && (
                  <span className="border border-[#eab867]/80 bg-[#eab867]/20 px-1 text-[9px] font-bold text-[#f7dfad]">
                    E
                  </span>
                )}
                <span className="max-w-[110px] truncate sm:max-w-none">{prevRoom.name}</span>
                {meta.remainingClues > 0 ? (
                  <span className="text-[9px] text-[#eab867]">
                    · {meta.remainingClues} {meta.remainingClues === 1 ? 'clue' : 'clues'}
                  </span>
                ) : meta.totalClues > 0 ? (
                  <span className="text-[9px] text-[#77c294]" title="All clues inspected">
                    · ✓
                  </span>
                ) : null}
                {meta.hasPendingContact && (
                  <span className="text-[9px] text-[#70d6d1]" title={`${speakerName} waiting in this room`}>
                    · Talk
                  </span>
                )}
              </button>
            );
          })()}

          {nextRoom && (() => {
            const meta = getRoomPortalMeta(nextRoom.id);
            const isNear = nearestTarget?.kind === 'portal' && nearestTarget.roomId === nextRoom.id;
            return (
              <button
                type="button"
                data-stage-ui="true"
                onClick={() => {
                  const t = worldTargets.find((w) => w.kind === 'portal' && w.roomId === nextRoom.id);
                  if (t) triggerOrWalkToTarget(t);
                }}
                className={`group absolute right-3 bottom-12 sm:bottom-13 z-25 flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] shadow-lg backdrop-blur-sm transition-colors ${
                  isNear
                    ? 'border-[#eab867] bg-[#161108]/95 text-[#f7dfad]'
                    : 'border-[#2c3849] bg-[#080c12]/88 text-[#cbd5e1] hover:border-[#eab867] hover:text-[#f7dfad]'
                }`}
              >
                {meta.hasPendingContact && (
                  <span className="text-[9px] text-[#70d6d1]" title={`${speakerName} waiting in this room`}>
                    Talk ·
                  </span>
                )}
                {meta.remainingClues > 0 ? (
                  <span className="text-[9px] text-[#eab867]">
                    {meta.remainingClues} {meta.remainingClues === 1 ? 'clue' : 'clues'} ·
                  </span>
                ) : meta.totalClues > 0 ? (
                  <span className="text-[9px] text-[#77c294]" title="All clues inspected">
                    ✓ ·
                  </span>
                ) : null}
                <span className="max-w-[110px] truncate sm:max-w-none">{nextRoom.name}</span>
                {isNear && (
                  <span className="border border-[#eab867]/80 bg-[#eab867]/20 px-1 text-[9px] font-bold text-[#f7dfad]">
                    E
                  </span>
                )}
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#eab867] transition-transform group-hover:translate-x-0.5" />
              </button>
            );
          })()}
        </>
      )}

      {/* SUBTLE WALK CONTROLS HINT (BOTTOM-LEFT WHEN NO RIBBON IS OPEN) */}
      {overlay === 'none' && !activeDiscovery && !activePropNote && (
        <div
          data-stage-ui="true"
          className="pointer-events-none absolute bottom-3 left-3 z-25 flex flex-wrap items-center gap-2"
        >
          <div className="pointer-events-auto flex items-center gap-2 border border-[#1f2937]/90 bg-[#070a0f]/85 px-3 py-1.5 font-mono text-[10px] text-[#9fb0c2] backdrop-blur-xs">
            <span className="hidden sm:inline">Move: A/D or Click · Shift: Brisk</span>
            <span className="sm:hidden">Tap to walk · Double-tap brisk</span>
            <span aria-hidden="true">·</span>
            <span>E: Interact</span>
            <span aria-hidden="true">·</span>
            <span>F: Lamp</span>
          </div>

          {/* Mobile Touch Step Controls */}
          <div className="pointer-events-auto flex items-center gap-1 sm:hidden">
            <button
              type="button"
              aria-label="Walk left"
              onPointerDown={() => {
                keysHeldRef.current.left = true;
              }}
              onPointerUp={() => {
                keysHeldRef.current.left = false;
              }}
              onPointerLeave={() => {
                keysHeldRef.current.left = false;
              }}
              className="border border-[#2c3849] bg-[#0a0f16]/90 px-3 py-1.5 font-mono text-xs text-[#e6eaef]"
            >
              ◀
            </button>
            <button
              type="button"
              aria-label="Walk right"
              onPointerDown={() => {
                keysHeldRef.current.right = true;
              }}
              onPointerUp={() => {
                keysHeldRef.current.right = false;
              }}
              onPointerLeave={() => {
                keysHeldRef.current.right = false;
              }}
              className="border border-[#2c3849] bg-[#0a0f16]/90 px-3 py-1.5 font-mono text-xs text-[#e6eaef]"
            >
              ▶
            </button>
          </div>
        </div>
      )}

      {/* MILESTONE TEMPORAL DREAM TRIGGER */}
      {milestoneSequence &&
        onOpenDreamSequence &&
        !activeAnomaly &&
        !activeEcho &&
        !activeDiscovery &&
        !activePropNote &&
        overlay === 'none' && (
          <button
            type="button"
            data-stage-ui="true"
            onClick={() => onOpenDreamSequence(milestoneSequence)}
            className="absolute right-3 bottom-3 z-25 inline-flex items-center gap-1.5 border border-[#eab867]/60 bg-[#0b0f16]/90 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-[#f3dfb7] shadow-lg backdrop-blur-sm hover:bg-[#eab867]/20"
          >
            <Sparkles className="h-3 w-3 text-[#eab867]" />
            <span>TEMPORAL DREAM READY</span>
          </button>
        )}

      {/* LOCATION INTRO SLATE */}
      <LocationIntroSlate
        year={envProfile.era}
        locationLabel={episode.locationLabel}
        roomName={episode.rooms.length > 1 ? currentRoom?.name : undefined}
        atmosphereSubtitle={envProfile.atmosphereSubtitle}
        continuityNote={envProfile.continuityNote}
        visible={showLocationSlate && overlay === 'none' && !activeDiscovery && !activePropNote}
      />

      {/* PSYCHOLOGICAL PERCEPTION OVERLAY */}
      {!activeDiscovery && !activePropNote && overlay === 'none' && (
        <PerceptionOverlay
          settings={settings}
          activeAnomaly={activeAnomaly}
          activeEcho={activeEcho}
          activeSilenceCaption={activeSilenceCaption}
          memoryShift={memoryShift}
          previewOnly={previewEventMode}
          suspendThreeD={modalBlocked}
          actionsTaken={psychActionsTaken}
          onAction={(anom, act) => {
            if (act === 'ask_char') setOverlay('dialogue');
            onAnomalyAction(anom, act);
          }}
          onDismissAnomaly={onDismissAnomaly}
          onDismissEcho={onDismissEcho}
          onDismissMemoryShift={() => onDismissMemoryShift?.()}
        />
      )}

      {/* FLOATING AMBIENT PROP NOTE */}
      {activePropNote && !activeDiscovery && overlay === 'none' && (
        <div
          data-stage-ui="true"
          role="region"
          aria-label={activePropNote.prop.title}
          className="absolute right-3 bottom-3 left-3 z-30 max-w-lg border border-[#3a4f52] bg-[#070c11]/95 px-4 py-3 shadow-2xl backdrop-blur-sm sm:left-4 sm:right-auto"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <span className="font-mono text-[10px] tracking-[0.18em] text-[#70c7c4]">
                {activePropNote.prop.category} · OBJECT
              </span>
              <strong className="block text-sm font-semibold text-[#f1f5f9]">
                {activePropNote.prop.title}
              </strong>
            </div>
            <button
              type="button"
              aria-label="Close object note"
              onClick={onClosePropNote}
              className="p-0.5 text-[#939fae] hover:text-[#f1f5f9]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#cbd5e1]">
            {activePropNote.toggledOn || !activePropNote.prop.alternateNote
              ? activePropNote.prop.note
              : activePropNote.prop.alternateNote}
          </p>
        </div>
      )}

      {/* FLOATING HOTSPOT DISCOVERY RIBBON */}
      {activeDiscovery && overlay === 'none' && (
        <div
          data-stage-ui="true"
          className="absolute inset-x-3 bottom-3 z-35 mx-auto max-w-2xl space-y-2 sm:inset-x-6"
        >
          {renderDiscoveryCard()}
          {renderFieldToolReactions()}
        </div>
      )}

      {/* FLOATING BOTTOM CINEMA DIALOGUE RIBBON (VIEWPORT-SAFE SO 2D CHARACTERS STAY VISIBLE ABOVE) */}
      {overlay === 'dialogue' && hasDialogue && (
        <div
          data-stage-ui="true"
          className="absolute inset-x-2 bottom-2 z-40 mx-auto max-h-[40dvh] max-w-4xl overflow-y-auto cockpit-scroll border border-[#2c3849] bg-[#080c13]/94 p-3 shadow-[0_-12px_40px_rgba(0,0,0,0.88)] backdrop-blur-md sm:inset-x-4 sm:bottom-3 sm:max-h-[42dvh] sm:p-4"
        >
          <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#1b2431] pb-2">
            <div className="flex items-center gap-2.5">
              {speakerId && <CharacterPortrait personId={speakerId} size="sm" year={episode.year} />}
              <div>
                <span className="block font-mono text-[10px] tracking-widest text-[#d99b43]">
                  {dialogueContext ?? 'IN-WORLD CONVERSATION'}
                </span>
                <div className="flex flex-wrap items-baseline gap-2">
                  <strong className="text-sm text-[#f0f4f8]">{speakerName}</strong>
                  {speakerRole && (
                    <span className="hidden font-mono text-[10px] text-[#8fa0b3] sm:inline">
                      · {speakerRole}
                    </span>
                  )}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOverlay('none')}
              className="inline-flex items-center gap-1 border border-[#2c3849] bg-[#101620] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#eab867]"
            >
              <X className="h-3.5 w-3.5" />
              Back to Room
            </button>
          </div>
          {renderDialogueContent()}
        </div>
      )}

      {/* CENTERED OVERLAY: PUZZLE WORKBENCH / DECISION / EPISODE BRIEF */}
      {(overlay === 'puzzle' || overlay === 'decide' || overlay === 'brief') && (
        <div
          data-stage-ui="true"
          className="absolute inset-0 z-45 flex items-center justify-center bg-[#04060a]/78 p-2.5 backdrop-blur-sm sm:p-6"
        >
          <div className="relative flex max-h-full w-full max-w-3xl flex-col overflow-hidden border border-[#2c3849] bg-[#0a0f17] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[#1d2634] bg-[#070b11] px-4 py-2.5">
              <div className="flex items-center gap-2 font-mono text-[11px] tracking-wider text-[#eab867]">
                {overlay === 'puzzle' ? (
                  <>
                    <Puzzle className="h-3.5 w-3.5 text-[#5ba4a4]" />
                    <span>WORKBENCH · {episode.puzzle.title}</span>
                  </>
                ) : overlay === 'decide' ? (
                  <>
                    <Volume2 className="h-3.5 w-3.5 text-[#eab867]" />
                    <span>DECISION · {episode.code}</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="h-3.5 w-3.5 text-[#eab867]" />
                    <span>SCENE BRIEF · {episode.title}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-2">
                {overlay === 'puzzle' && !decisionReady && (
                  <span className="hidden font-mono text-[10px] text-[#788696] sm:inline">
                    <Lock className="mr-1 inline h-3 w-3" />
                    {inspected.length}/{episode.minInspectToDecide} clues logged
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setOverlay('none')}
                  className="inline-flex items-center gap-1 border border-[#2c3849] bg-[#101620] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#eab867]"
                >
                  <X className="h-3.5 w-3.5" />
                  Return to Scene
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto cockpit-scroll p-4 sm:p-6">
              {overlay === 'puzzle' && renderPuzzleContent()}
              {overlay === 'decide' && (pendingOutcome && chosenChoice ? renderOutcomeCard() : renderDecisionContent())}
              {overlay === 'brief' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#1b2432] pb-2 font-mono text-[10px] text-[#8fa0b3]">
                    <span>
                      {episode.locationLabel.toUpperCase()} · {episode.timeLabel}
                    </span>
                    <span>{episode.frequencyCode}</span>
                  </div>
                  {renderNarrativeBlocks()}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
