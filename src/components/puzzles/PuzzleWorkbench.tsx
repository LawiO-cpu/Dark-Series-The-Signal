import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { soundEngine } from '../../audio/soundEngine';
import type { PuzzleDef, PuzzleDifficulty, PuzzleProgress } from '../../types/game';
import {
  DIFFICULTY_META,
  PUZZLE_INTERCEPTS,
  getPuzzleStageCount,
  getPuzzleTier,
} from '../../data/puzzleLore';
import {
  Check,
  ChevronDown,
  Lightbulb,
  Lock,
  RotateCcw,
  Radio,
  Sparkles,
  Unlock,
  Search,
  Volume2,
  FileText,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  CoilHarmonicVisualizer,
  FusePhaseVisualizer,
  OscilloscopeCanvas,
  RadioSpectrumCanvas,
  TemporalPhaseVisualizer,
  VoiceprintVisualizer,
} from '../visuals/SignalVisualizers';

export interface PuzzleAssistRequest {
  puzzleId: string;
  kind: 'reveal' | 'solve';
  seq: number;
}

interface PuzzleWorkbenchProps {
  puzzle: PuzzleDef;
  episodeIndex?: number;
  progress: PuzzleProgress;
  difficulty?: PuzzleDifficulty;
  hintDetail?: 'standard' | 'guided';
  assistRequest?: PuzzleAssistRequest | null;
  onConsumeAssist?: () => void;
  onAttempt: (summary: string, isCorrect?: boolean) => void;
  onSolve: () => void;
  onReplay?: (targetDifficulty?: PuzzleDifficulty) => void;
  onCancelReplay?: () => void;
  onMessage: (type: 'UPDATE' | 'ERROR' | 'SOLVED', title: string, body: string) => void;
}

const SYMBOLS_BASE = ['△', '∞', '◈', '○', '□'];
const SYMBOLS_ARCHIVIST = ['△', '∞', '◈', '○', '□', '◇'];

const FAMILY_CARDS_BASE = [
  { id: '1986', label: '1986 · River Road Vanishing', sub: 'Daniel leaves bicycle at 02:12' },
  { id: '1920', label: '1920 · Emil’s Prototype Coil', sub: 'First standing wave beneath mill' },
  { id: '2019', label: '2019 · Relay Bunker Carrier', sub: '86.6 FM broadcast backward' },
  { id: '1953', label: '1953 · Substation Excavation', sub: 'Tunnel 04 hatch uncovered' },
];
const FAMILY_DECOY_STANDARD = {
  id: '1974',
  label: '1974 · Payphone Removal',
  sub: 'Municipal utility order · Paper Shield file',
};
const FAMILY_DECOY_ARCHIVIST = {
  id: '1969',
  label: '1969 · County Flood Survey',
  sub: 'Culvert masonry ledger · routine repair',
};

const FAMILY_ANCHORS = [
  { id: 'emil', name: 'Emil Vance', role: 'Wound the first copper coil', target: '1920' },
  { id: 'maren', name: 'Maren Keller', role: 'Excavation archive & Paper Shield', target: '1953' },
  { id: 'daniel', name: 'Daniel Lind', role: 'Vanished along River Road at 02:12', target: '1986' },
  { id: 'operator', name: 'The Operator', role: 'Transmitted 86.6 FM from bunker chair', target: '2019' },
];

const NULL_MEMORIES_ALL = [
  { id: 'tape', label: 'Recorded Cassette A warning for you', era: 'In 1953–79, aged older', minDiff: 'story' },
  { id: 'arcade', label: 'Bought three tokens at Orbit Arcade', era: 'Nov 06 · 23:18', minDiff: 'story' },
  { id: 'clinic', label: 'Admitted to Blackwood Clinic as Subject 33', era: 'Nov 08 · 1953 ledger', minDiff: 'archivist' },
  { id: '1953', label: 'Stepped through brick arch into 1953 snow', era: 'After crossing 02:12', minDiff: 'story' },
  { id: 'hatch', label: 'Followed bicycle bell into Tunnel 04 hatch', era: 'Nov 07 · 02:12', minDiff: 'standard' },
  { id: 'bike', label: 'Left bicycle upright along River Road', era: 'Nov 07 · 02:11', minDiff: 'story' },
] as const;

const VOICE_FRAGMENTS_STORY = [
  { id: 'v3', text: 'it folds down the iron vein', decoy: false },
  { id: 'v1', text: 'Do not close the switch', decoy: false },
  { id: 'v4', text: 'and every year repeats.', decoy: false },
  { id: 'v2', text: 'because grief does not stay in 1920,', decoy: false },
];
const VOICE_FRAGMENTS_STANDARD = [
  { id: 'v3', text: 'it folds down the iron vein', decoy: false },
  { id: 'd1', text: 'seal the circuit before noon,', decoy: true },
  { id: 'v1', text: 'Do not close the switch', decoy: false },
  { id: 'v4', text: 'and every year repeats.', decoy: false },
  { id: 'v2', text: 'because grief does not stay in 1920,', decoy: false },
];
const VOICE_FRAGMENTS_ARCHIVIST = [
  { id: 'v3', text: 'it folds down the iron vein', decoy: false },
  { id: 'd1', text: 'seal the circuit before noon,', decoy: true },
  { id: 'v1', text: 'Do not close the switch', decoy: false },
  { id: 'd2', text: 'leave the watch at county hall', decoy: true },
  { id: 'v4', text: 'and every year repeats.', decoy: false },
  { id: 'v2', text: 'because grief does not stay in 1920,', decoy: false },
];

const SUBJECT_FACTS_STORY = [
  { id: 'f_resin', label: 'Composite dental resin patented in 1979', anachronistic: true },
  { id: 'f_coat', label: 'Wool jacket soaked from ordinary rain', anachronistic: false },
  { id: 'f_tape', label: 'Carried a 1985 West German C-60 shell', anachronistic: true },
  { id: 'f_freq', label: 'Repeated 86.6 FM before commercial bands', anachronistic: true },
  { id: 'f_boots', label: 'Mud stains matching local pine clay', anachronistic: false },
  { id: 'f_stamp', label: 'Intake ledger stamped Nov 8, 1953', anachronistic: true },
];
const SUBJECT_FACTS_STANDARD = [
  ...SUBJECT_FACTS_STORY,
  { id: 'f_therm', label: 'Mercury glass thermometer reading 35.8 °C', anachronistic: false },
  { id: 'f_socks', label: 'Unbleached cotton socks worn through heel', anachronistic: false },
];
const SUBJECT_FACTS_ARCHIVIST = [
  ...SUBJECT_FACTS_STORY,
  { id: 'f_swab', label: 'Alcohol head-cleaner packet in 1984 foil', anachronistic: true },
  { id: 'f_therm', label: 'Mercury glass thermometer reading 35.8 °C', anachronistic: false },
];

const PHOTO_CANDIDATES = [
  {
    id: 'hannah',
    name: 'Hannah Mercer',
    storyNote: 'Orbit Arcade attendant · no scar noted',
    neutralNote: 'Orbit Arcade attendant · Town file #81-09',
  },
  {
    id: 'maren',
    name: 'Maren Keller',
    storyNote: 'Crescent collarbone scar · brass locket in both plates',
    neutralNote: 'Municipal archivist · Utility payroll #53-14',
  },
  {
    id: 'voss',
    name: 'Inspector H. Voss',
    storyNote: 'County patrolman · not positioned by tripod',
    neutralNote: 'County investigator · Precinct roster #53-02',
  },
  {
    id: 'emil',
    name: 'Emil Vance',
    storyNote: 'Disappeared from county rolls after 1920',
    neutralNote: 'Clockmaker & theorist · Mill ledger #20-01',
  },
];

const PHOTO_MARKERS = [
  { id: 'scar', label: 'Crescent collarbone scar (right side)', real: true },
  { id: 'cuff', label: 'Monogrammed brass cufflinks', real: false },
  { id: 'locket', label: 'Diamond-inlaid brass locket on chain', real: true },
  { id: 'stipple', label: 'Darkroom retouching brush stipple', real: false },
  { id: 'ring', label: 'Silver signet ring on collar pin', real: false },
];

const OPERATOR_CANDIDATES = [
  {
    id: 'emil_1920',
    title: 'Emil Vance · 1920 Old Mill',
    storyDetail: 'Prototype receiver only — no FM transmitter',
    neutralDetail: 'Acoustic archive · Wax cylinder trace #20-A',
  },
  {
    id: 'voss_1986',
    title: 'Inspector Voss · 1986 Precinct',
    storyDetail: 'Sealed Drawer 1953-B, never entered Relay Bunker',
    neutralDetail: 'Dispatch tape · County VHF log #86-11',
  },
  {
    id: 'self_2019',
    title: 'Your Older Self · 2019 Relay Bunker',
    storyDetail: '99.8% voiceprint match on 86.6 FM spectrogram',
    neutralDetail: 'Relay booth mic · Unindexed bunker reel #19-0',
  },
  {
    id: 'maren_1953',
    title: 'Maren Keller · 1953 Archive',
    storyDetail: 'Preserved paper files, did not operate bunker mic',
    neutralDetail: 'Municipal dictation · Utility shelf #53-B',
  },
];

/* ----------------- Directional PCB Trace Helpers (S2 E1 Arcade) ----------------- */
type PcbShape = 'S' | 'L' | 'X';
// Directions: 0=N, 1=E, 2=S, 3=W
function getTilePorts(shape: PcbShape, rot: number): number[] {
  const r = ((rot % 4) + 4) % 4;
  if (shape === 'X') return [];
  if (shape === 'S') return r % 2 === 0 ? [1, 3] : [0, 2];
  // 'L' base: [N(0), E(1)]
  return [(0 + r) % 4, (1 + r) % 4];
}

function evaluatePcbGrid(
  shapes: PcbShape[],
  rots: number[],
  inIdx: number,
  inDir: number,
  outIdx: number,
  outDir: number,
  requiredIdx?: number
): { powered: Set<number>; reachedOut: boolean; hitRequired: boolean; solved: boolean } {
  const powered = new Set<number>();
  const inPorts = getTilePorts(shapes[inIdx], rots[inIdx]);
  if (!inPorts.includes(inDir)) {
    return { powered, reachedOut: false, hitRequired: false, solved: false };
  }
  const queue: number[] = [inIdx];
  powered.add(inIdx);
  const dRow = [-1, 0, 1, 0];
  const dCol = [0, 1, 0, -1];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    const r = Math.floor(cur / 3);
    const c = cur % 3;
    const ports = getTilePorts(shapes[cur], rots[cur]);
    for (const dir of ports) {
      const nr = r + dRow[dir];
      const nc = c + dCol[dir];
      if (nr < 0 || nr > 2 || nc < 0 || nc > 2) continue;
      const nIdx = nr * 3 + nc;
      if (powered.has(nIdx)) continue;
      const opp = (dir + 2) % 4;
      if (getTilePorts(shapes[nIdx], rots[nIdx]).includes(opp)) {
        powered.add(nIdx);
        queue.push(nIdx);
      }
    }
  }
  const reachedOut = powered.has(outIdx) && getTilePorts(shapes[outIdx], rots[outIdx]).includes(outDir);
  const hitRequired = requiredIdx === undefined ? true : powered.has(requiredIdx);
  return { powered, reachedOut, hitRequired, solved: reachedOut && hitRequired };
}

function PcbTileSvg({ shape, rot, energized }: { shape: PcbShape; rot: number; energized: boolean }) {
  if (shape === 'X') {
    return (
      <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden="true">
        <rect x="14" y="14" width="32" height="32" fill="#1b1211" stroke="#6e3a32" strokeWidth="2" />
        <line x1="18" y1="18" x2="42" y2="42" stroke="#c75a4a" strokeWidth="2" />
        <line x1="42" y1="18" x2="18" y2="42" stroke="#c75a4a" strokeWidth="2" />
      </svg>
    );
  }
  const ports = getTilePorts(shape, rot);
  const stroke = energized ? '#eab867' : '#56677a';
  const coords: Record<number, [number, number]> = {
    0: [30, 0],
    1: [60, 30],
    2: [30, 60],
    3: [0, 30],
  };
  const [a, b] = ports;
  const [ax, ay] = coords[a];
  const [bx, by] = coords[b];
  return (
    <svg viewBox="0 0 60 60" className="h-full w-full" aria-hidden="true">
      <path
        d={`M ${ax} ${ay} L 30 30 L ${bx} ${by}`}
        fill="none"
        stroke={stroke}
        strokeWidth={energized ? 7 : 5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="30" cy="30" r={energized ? 5 : 3.5} fill={energized ? '#f7dfad' : '#354354'} />
    </svg>
  );
}

export function PuzzleWorkbench({
  puzzle,
  episodeIndex = 0,
  progress,
  difficulty = 'standard',
  hintDetail = 'standard',
  assistRequest = null,
  onConsumeAssist,
  onAttempt,
  onSolve,
  onReplay,
  onCancelReplay,
  onMessage,
}: PuzzleWorkbenchProps) {
  const totalStages = getPuzzleStageCount(puzzle.type, difficulty);
  const tierInfo = getPuzzleTier(episodeIndex);
  const diffMeta = DIFFICULTY_META[difficulty];
  const intercept = PUZZLE_INTERCEPTS[puzzle.type];
  const isStory = difficulty === 'story';
  const isArchivist = difficulty === 'archivist';

  const [stage, setStage] = useState(1);
  const [assistBanner, setAssistBanner] = useState<{
    kind: 'reveal' | 'solve';
    title: string;
    detail: string;
    hint?: string;
  } | null>(null);
  const [assistFlash, setAssistFlash] = useState<'reveal' | 'solve' | null>(null);
  const [savedHintsOpen, setSavedHintsOpen] = useState(false);
  const lastAssistSeqRef = useRef<number>(0);
  const assistFlashTimerRef = useRef<number | null>(null);

  // 1. Radio
  const [freqInt, setFreqInt] = useState(870);
  const [radioView, setRadioView] = useState<'crt' | 'ascii'>('crt');
  const [radioMonitorOn, setRadioMonitorOn] = useState(false);
  const [sliderHolding, setSliderHolding] = useState(false);

  // 2. Code
  const [codeVal, setCodeVal] = useState('');

  // 3. Symbol Lock
  const [lockIdx, setLockIdx] = useState<[number, number, number]>([3, 4, 0]);

  // 4. Fuse
  const [fuses, setFuses] = useState<[number, number, number]>([7, 15, 11]);

  // 5. Locker
  const [lockerVal, setLockerVal] = useState('');
  const [boxVal, setBoxVal] = useState('');

  // 6. Arcade circuit routing
  const [circuitSimple, setCircuitSimple] = useState<number[]>([1, 0, 1, 1, 1, 0, 0, 1, 0]);
  const [pcbRots, setPcbRots] = useState<number[]>([1, 1, 0, 0, 0, 0, 1, 1, 2]);

  // 7. Family Wall
  const [familySeq, setFamilySeq] = useState<string[]>([]);
  const [anchorPairs, setAnchorPairs] = useState<Record<string, string>>({});

  // 8. Door Time
  const [doorSeq, setDoorSeq] = useState<string[]>([]);

  // 9. Photo Compare
  const [photoPick, setPhotoPick] = useState<string>('');
  const [photoMarkers, setPhotoMarkers] = useState<string[]>([]);
  const [photoSpan, setPhotoSpan] = useState<string>('');
  const [photoSplit, setPhotoSplit] = useState<number>(50);
  const [draggingSplit, setDraggingSplit] = useState<boolean>(false);
  const [loupeOn, setLoupeOn] = useState<boolean>(false);
  const [loupePos, setLoupePos] = useState<{ x: number; y: number }>({ x: 52, y: 66 });
  const photoStageRef = useRef<HTMLDivElement | null>(null);
  const [photoStageSize, setPhotoStageSize] = useState<{ w: number; h: number }>({ w: 640, h: 340 });

  // 10. Null Room
  const [nullSeq, setNullSeq] = useState<string[]>([]);
  const [nullAnswer, setNullAnswer] = useState<string>('');

  // 11. Coil
  const [coils, setCoils] = useState<[number, number, number]>([5, 4, 7]);
  const [coilTap, setCoilTap] = useState<string>('');

  // 12. Voice
  const [voiceSeq, setVoiceSeq] = useState<string[]>([]);
  const [voiceOrigin, setVoiceOrigin] = useState<string>('');
  const [voiceTime, setVoiceTime] = useState<string>('');

  // 13. Subject 33
  const [subjectPicks, setSubjectPicks] = useState<string[]>([]);
  const [subIntake, setSubIntake] = useState<string>('');
  const [subOrigin, setSubOrigin] = useState<string>('');
  const [subIdentity, setSubIdentity] = useState<string>('');

  // 14. Operator
  const [operatorPick, setOperatorPick] = useState<string>('');
  const [opFreq, setOpFreq] = useState<string>('');
  const [opHour, setOpHour] = useState<string>('');
  const [opCycle, setOpCycle] = useState<string>('');
  const [opPhrase, setOpPhrase] = useState<string>('');

  // 15. Origin
  const [originYears, setOriginYears] = useState<string[]>([]);
  const [originTheory, setOriginTheory] = useState<string>('');
  const [originSum, setOriginSum] = useState<string>('');
  const [originLoad, setOriginLoad] = useState<string>('');
  const [originBand, setOriginBand] = useState<string>('');
  const [originReverse, setOriginReverse] = useState<string[]>([]);

  // Reset puzzle inputs cleanly whenever episode puzzle or difficulty changes
  useEffect(() => {
    setStage(1);
    setFreqInt(isArchivist ? 838 : 870);
    setCodeVal('');
    setLockIdx(isArchivist ? [4, 3, 5] : [3, 4, 0]);
    setFuses(isStory ? [7, 15, 11] : [6, 17, 10]);
    setLockerVal('');
    setBoxVal('');
    setCircuitSimple([1, 0, 1, 1, 1, 0, 0, 1, 0]);
    setPcbRots([1, 1, 0, 0, 0, 0, 1, 1, 2]);
    setFamilySeq([]);
    setAnchorPairs({});
    setDoorSeq([]);
    setPhotoPick('');
    setPhotoMarkers([]);
    setPhotoSpan('');
    setNullSeq([]);
    setNullAnswer('');
    setCoils([5, 4, 7]);
    setCoilTap('');
    setVoiceSeq([]);
    setVoiceOrigin('');
    setVoiceTime('');
    setSubjectPicks([]);
    setSubIntake('');
    setSubOrigin('');
    setSubIdentity('');
    setOperatorPick('');
    setOpFreq('');
    setOpHour('');
    setOpCycle('');
    setOpPhrase('');
    setOriginYears([]);
    setOriginTheory('');
    setOriginSum('');
    setOriginLoad('');
    setOriginBand('');
    setOriginReverse([]);
    setAssistBanner(null);
    setAssistFlash(null);
    setSavedHintsOpen(false);
  }, [puzzle.id, difficulty, isStory, isArchivist]);

  useEffect(() => {
    return () => {
      if (assistFlashTimerRef.current !== null) {
        window.clearTimeout(assistFlashTimerRef.current);
      }
    };
  }, []);

  const radioTargetInt = puzzle.type === 'radio' && stage === 2 ? 899 : 866;
  const fuseTargets: [number, number, number] =
    stage === 2 ? (isArchivist ? [6, 12, 15] : [9, 12, 12]) : [11, 11, 11];
  const coilTargets: [number, number, number] = stage === 2 ? [4, 8, 12] : [3, 6, 9];
  const lockSymbols = isArchivist ? SYMBOLS_ARCHIVIST : SYMBOLS_BASE;

  const pcbShapes: PcbShape[] = useMemo(() => {
    if (stage === 1) {
      return ['S', 'S', 'L', 'S', 'X', 'S', 'L', 'S', 'L'];
    }
    return ['L', 'S', 'L', 'S', 'X', 'L', 'L', isArchivist ? 'X' : 'S', 'L'];
  }, [stage, isArchivist]);

  const pcbEval = useMemo(() => {
    if (stage === 1) {
      return evaluatePcbGrid(pcbShapes, pcbRots, 0, 3, 8, 1);
    }
    return evaluatePcbGrid(pcbShapes, pcbRots, 6, 3, 5, 1, 1);
  }, [pcbShapes, pcbRots, stage]);

  const advanceStage = (stageLabel: string, nextNotice: string, setupNext?: () => void) => {
    soundEngine.playDiscovery(`Stage ${stage} of ${totalStages} locked`);
    onAttempt(`S${stage}: ${stageLabel} ✓`, true);
    setupNext?.();
    setAssistBanner(null);
    setStage((s) => s + 1);
    onMessage('UPDATE', `Stage ${stage}/${totalStages} cleared`, nextNotice);
  };

  // Handle puzzle-scoped Assist requests (reliable even across Cockpit tab mount switches)
  useEffect(() => {
    if (!assistRequest) return;
    if (assistRequest.puzzleId !== puzzle.id) return;
    if (assistRequest.seq === lastAssistSeqRef.current) return;
    if (progress.solved && !progress.replayActive) {
      onConsumeAssist?.();
      return;
    }

    lastAssistSeqRef.current = assistRequest.seq;

    const triggerFlash = (kind: 'reveal' | 'solve') => {
      setAssistFlash(kind);
      if (assistFlashTimerRef.current !== null) {
        window.clearTimeout(assistFlashTimerRef.current);
      }
      assistFlashTimerRef.current = window.setTimeout(() => {
        setAssistFlash(null);
        assistFlashTimerRef.current = null;
      }, 2200);
    };

    if (assistRequest.kind === 'solve') {
      switch (puzzle.type) {
        case 'radio':
          setFreqInt(stage === 2 ? 899 : 866);
          break;
        case 'code':
          setCodeVal(stage === 2 ? '1920' : '1953');
          break;
        case 'lock':
          setLockIdx(stage === 2 ? [2, 1, 0] : [0, 1, 2]);
          break;
        case 'fuse':
          setFuses(stage === 2 ? (isArchivist ? [6, 12, 15] : [9, 12, 12]) : [11, 11, 11]);
          break;
        case 'locker':
          if (stage === 2) setBoxVal(isArchivist ? '3314' : '1107');
          else setLockerVal('212');
          break;
        case 'arcade':
          if (isStory) setCircuitSimple([0, 1, 0, 0, 0, 0, 1, 0, 1]);
          else if (stage === 1) setPcbRots([0, 0, 2, 0, 0, 1, 1, 0, 0]);
          else setPcbRots([1, 0, 2, 1, 0, 0, 3, 0, 0]);
          break;
        case 'familyWall':
          if (stage === 2) {
            setAnchorPairs({ emil: '1920', maren: '1953', daniel: '1986', operator: '2019' });
          } else {
            setFamilySeq(['1920', '1953', '1986', '2019']);
          }
          break;
        case 'doorTime':
          if (stage === 2) {
            setDoorSeq(isArchivist ? ['2019', '1986', '1953', '1920'] : ['2019', '1986', '1953']);
          } else {
            setDoorSeq(['1953', '1986', '2019']);
          }
          break;
        case 'photoCompare':
          if (stage === 2) {
            setPhotoMarkers(['scar', 'locket']);
            setPhotoSpan('33');
          } else {
            setPhotoPick('maren');
          }
          break;
        case 'nullRoom':
          if (stage === 2) setNullAnswer('aged_back');
          else if (isStory) setNullSeq(['arcade', 'bike', '1953', 'tape']);
          else if (isArchivist) setNullSeq(['arcade', 'bike', 'hatch', '1953', 'clinic', 'tape']);
          else setNullSeq(['arcade', 'bike', 'hatch', '1953', 'tape']);
          break;
        case 'coil':
          if (stage === 3) setCoilTap('66');
          else if (stage === 2) setCoils([4, 8, 12]);
          else setCoils([3, 6, 9]);
          break;
        case 'voice':
          if (stage === 2) {
            setVoiceOrigin('2019');
            setVoiceTime('02:12');
          } else {
            setVoiceSeq(['v1', 'v2', 'v3', 'v4']);
          }
          break;
        case 'subject':
          if (stage === 2) {
            setSubIntake('1953');
            setSubOrigin('1986');
            setSubIdentity('daniel');
          } else {
            setSubjectPicks(
              isArchivist
                ? ['f_resin', 'f_tape', 'f_freq', 'f_stamp', 'f_swab']
                : ['f_resin', 'f_tape', 'f_freq', 'f_stamp']
            );
          }
          break;
        case 'operator':
          if (stage === 3) setOpPhrase('hold_line');
          else if (stage === 2) {
            setOpFreq('86.6');
            setOpHour('02:12');
            setOpCycle('33');
          } else {
            setOperatorPick('self_2019');
          }
          break;
        case 'origin':
          if (stage === 3) {
            setOriginReverse(['2019_mic', '1986_bell', '1953_vault', '1920_coil']);
          } else if (stage === 2) {
            setOriginSum('18');
            setOriginLoad('33');
            setOriginBand('86.6');
          } else {
            setOriginYears(['1920', '1953', '1986', '2019']);
            setOriginTheory('bootstrap');
          }
          break;
      }

      const stageTag = totalStages > 1 ? `Stage ${stage} of ${totalStages}` : 'Solution';
      soundEngine.playDiscovery(`Assist filled ${stageTag}`);
      setAssistBanner({
        kind: 'solve',
        title: `ASSISTED SOLVE · ${stageTag.toUpperCase()} FILLED`,
        detail: `${puzzle.assistedLabel} complete. Press the confirm button below to lock it in${
          stage < totalStages ? ' and advance to the next stage.' : '.'
        }`,
      });
      triggerFlash('solve');
      onMessage(
        'UPDATE',
        `${stageTag} filled by Assist`,
        'Press the confirm button below to lock it in.'
      );
      onConsumeAssist?.();
      return;
    }

    // kind === 'reveal' (Step 3: pre-fill part of the current stage + clear description)
    let revealDetail = 'Starting values pre-filled below — complete the remaining steps to lock it.';
    switch (puzzle.type) {
      case 'radio': {
        const nextFreq = stage === 2 ? 897 : 868;
        setFreqInt(nextFreq);
        revealDetail = `Tuner nudged to ${(nextFreq / 10).toFixed(1)} FM — sweep ±0.2 FM until the carrier peaks.`;
        break;
      }
      case 'code':
        setCodeVal('19');
        revealDetail = 'First two digits entered: "19__". Complete the 4-digit year by subtracting 33.';
        break;
      case 'lock':
        setLockIdx((prev) => [stage === 2 ? 2 : 0, prev[1], prev[2]]);
        revealDetail = `First wheel set to ${lockSymbols[stage === 2 ? 2 : 0]}. Align the remaining two wheels.`;
        break;
      case 'fuse':
        setFuses((prev) => [fuseTargets[0], prev[1], 33 - fuseTargets[0] - prev[1]]);
        revealDetail = `Breaker A balanced to ${fuseTargets[0]} MW. Split the remaining load across B and C.`;
        break;
      case 'locker':
        if (stage === 2) {
          const prefix = isArchivist ? '33' : '11';
          setBoxVal(prefix);
          revealDetail = `First two vault digits entered: "${prefix}__".`;
        } else {
          setLockerVal('21');
          revealDetail = 'First two locker digits entered: "21_". Match the 02:12 timestamp.';
        }
        break;
      case 'arcade':
        if (isStory) {
          setCircuitSimple((prev) => {
            const n = [...prev];
            n[3] = 0;
            n[4] = 0;
            return n;
          });
          revealDetail = 'Middle-row traces aligned — connect the final junction to power Cabinet 06.';
        } else if (stage === 1) {
          setPcbRots((prev) => {
            const n = [...prev];
            n[0] = 0;
            n[1] = 0;
            n[2] = 2;
            return n;
          });
          revealDetail = 'Top PCB row rotated into place. Route the signal down to the output pad.';
        } else {
          setPcbRots((prev) => {
            const n = [...prev];
            n[6] = 3;
            n[3] = 1;
            n[0] = 1;
            return n;
          });
          revealDetail = 'Left-column PCB trace aligned. Rotate the center and right tiles to close the loop.';
        }
        break;
      case 'familyWall':
        if (stage === 2) {
          setAnchorPairs((p) => ({ ...p, emil: '1920', maren: '1953' }));
          revealDetail = 'Anchored Emil (1920) and Maren (1953). Pair Daniel and the Operator to finish.';
        } else {
          setFamilySeq(['1920', '1953']);
          revealDetail = 'Placed 1920 and 1953 in order. Continue forward by 33-year steps.';
        }
        break;
      case 'doorTime':
        setDoorSeq(stage === 2 ? ['2019', '1986'] : ['1953']);
        revealDetail =
          stage === 2
            ? 'Started reverse sequence with 2019 → 1986. Step backward by 33 years.'
            : 'Placed 1953 first. Step forward across the passage eras.';
        break;
      case 'photoCompare':
        if (stage === 2) {
          setPhotoMarkers(['scar']);
          revealDetail = 'Flagged first matching marker (scar). Check the second feature and year span (33).';
        } else {
          setLoupeOn(true);
          revealDetail = 'Inspection loupe activated — compare the unaged woman standing beneath both arches.';
        }
        break;
      case 'nullRoom':
        if (stage === 1) {
          setNullSeq(['arcade', 'bike']);
          revealDetail = 'Started causal chain: Arcade → Bicycle. Trace where Daniel crossed next.';
        } else {
          revealDetail = 'Deduction clue: A 1985 plastic shell carried backward into 1953 ages 33 years naturally before 1986.';
        }
        break;
      case 'coil':
        if (stage === 3) {
          setCoilTap('6');
          revealDetail = 'First digit of harmonic tap entered: "6_". Double the 33-year cycle.';
        } else {
          setCoils((prev) => [coilTargets[0], prev[1], prev[2]]);
          revealDetail = `Coil 1 tuned to ${coilTargets[0]}. Step Coils 2 and 3 up evenly.`;
        }
        break;
      case 'voice':
        if (stage === 2) {
          setVoiceOrigin('2019');
          revealDetail = 'Transmission origin set to 2019. Pair it with the exact anomaly minute (02:12).';
        } else {
          setVoiceSeq(['v1', 'v2']);
          revealDetail = 'First two tape splices ordered. Arrange the final two clips to complete the sentence.';
        }
        break;
      case 'subject':
        if (stage === 2) {
          setSubIntake('1953');
          revealDetail = 'Clinic intake year set to 1953. Match the patient’s true origin year and identity.';
        } else {
          setSubjectPicks(['f_resin', 'f_tape']);
          revealDetail = 'Flagged first two impossible clues (composite resin & aged tape). Select the rest.';
        }
        break;
      case 'operator':
        if (stage === 2) {
          setOpFreq('86.6');
          revealDetail = 'Carrier frequency set to 86.6 FM. Enter the seam hour (02:12) and cycle length (33).';
        } else if (stage === 1) {
          revealDetail = 'Deduction clue: Voiceprint matches your own cadence speaking back from the 2019 bunker.';
        } else {
          revealDetail = 'Deduction clue: Choose the directive that keeps the relay bridge open across both ends.';
        }
        break;
      case 'origin':
        if (stage === 3) {
          setOriginReverse(['2019_mic', '1986_bell']);
          revealDetail = 'Started reverse unwind: 2019 Mic → 1986 Bell. Walk back to 1953 and 1920.';
        } else if (stage === 2) {
          setOriginSum('18');
          revealDetail = 'Harmonic sum entered (18). Fill the substation load (33) and dead-band frequency (86.6).';
        } else {
          setOriginYears(['1920', '1953']);
          revealDetail = 'Anchored 1920 → 1953. Add the next two eras and pick the closed-loop theory.';
        }
        break;
    }

    soundEngine.playDiscovery('Step revealed on puzzle workbench');
    setAssistBanner({
      kind: 'reveal',
      title: `STEP REVEALED · ${totalStages > 1 ? `STAGE ${stage}/${totalStages}` : 'PARTIAL FILL'}`,
      detail: revealDetail,
      hint: puzzle.hints[2],
    });
    triggerFlash('reveal');
    onMessage('UPDATE', 'One step revealed', revealDetail);
    onConsumeAssist?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assistRequest, puzzle.id]);

  const radioProximity = useMemo(() => {
    const dist = Math.abs(freqInt - radioTargetInt);
    return Math.max(0.06, 1 - dist / 45);
  }, [freqInt, radioTargetInt]);

  // Live continuous radio static <-> carrier crossfade when enabled or holding slider
  useEffect(() => {
    if (puzzle.type !== 'radio' || progress.solved) {
      soundEngine.setRadioMonitor(false);
      return;
    }
    const active = radioMonitorOn || sliderHolding;
    soundEngine.setRadioMonitor(active, Math.max(0, 1 - Math.abs(freqInt - radioTargetInt) / 35));
  }, [puzzle.type, progress.solved, radioMonitorOn, sliderHolding, freqInt, radioTargetInt]);

  // Ensure slider drag release anywhere on screen silences transient radio static
  useEffect(() => {
    if (!sliderHolding) return;
    const stopHold = () => setSliderHolding(false);
    window.addEventListener('pointerup', stopHold);
    window.addEventListener('pointercancel', stopHold);
    window.addEventListener('blur', stopHold);
    return () => {
      window.removeEventListener('pointerup', stopHold);
      window.removeEventListener('pointercancel', stopHold);
      window.removeEventListener('blur', stopHold);
    };
  }, [sliderHolding]);

  // Measure archival photo plate stage so 2.1x loupe renders true pixel-accurate zoom
  useEffect(() => {
    if (puzzle.type !== 'photoCompare' || progress.solved) return;
    const el = photoStageRef.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setPhotoStageSize({ w: r.width, h: r.height });
      }
    };
    update();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(update);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [puzzle.type, progress.solved, loupeOn, stage]);

  useEffect(() => {
    return () => {
      soundEngine.setRadioMonitor(false);
    };
  }, []);

  const asciiSpectrum = useMemo(() => {
    const cols = 30;
    const rows = 5;
    const peakCol = Math.round(((radioTargetInt - 820) / 100) * (cols - 1));
    const curCol = Math.round(((freqInt - 820) / 100) * (cols - 1));
    const lines: string[] = [];
    for (let r = rows; r >= 1; r--) {
      let line = '';
      for (let c = 0; c < cols; c++) {
        const dPeak = Math.abs(c - peakCol);
        const wave = Math.max(0, 5 - dPeak * 1.15);
        const jitter = ((c * 13 + freqInt * 7) % 3) * (1 - radioProximity) * 0.9;
        const h = wave * (0.45 + radioProximity * 0.65) + jitter;
        if (c === curCol && r === rows) line += '▼';
        else if (h >= r) line += c === curCol && radioProximity > 0.96 ? '█' : '▓';
        else if (h >= r - 0.45) line += '░';
        else line += '·';
      }
      lines.push(line);
    }
    return lines.join('\n');
  }, [freqInt, radioProximity, radioTargetInt]);

  const fail = (attemptLabel: string, storyHint: string, sharpHint?: string) => {
    soundEngine.playError();
    onAttempt(totalStages > 1 ? `S${stage}: ${attemptLabel}` : attemptLabel, false);
    const body = isStory
      ? storyHint
      : isArchivist
      ? `${sharpHint ?? storyHint} (+2 Paradox static feedback)`
      : sharpHint ?? storyHint;
    onMessage('ERROR', isArchivist ? 'Safeguard rejected' : 'Not quite right', body);
  };

  const succeed = (attemptLabel: string) => {
    soundEngine.playPuzzleSolved();
    onAttempt(`${totalStages > 1 ? `S${stage}: ` : ''}${attemptLabel} ✓`, true);
    onSolve();
  };

  const toggleSeq = (arr: string[], setArr: (v: string[]) => void, id: string) => {
    soundEngine.playClick();
    if (arr.includes(id)) {
      setArr(arr.filter((x) => x !== id));
    } else {
      setArr([...arr, id]);
    }
  };

  const transferFuse = (from: 0 | 1 | 2, to: 0 | 1 | 2, amount: number) => {
    soundEngine.playClick();
    setFuses((prev) => {
      if (prev[from] < amount || prev[to] + amount > 20) return prev;
      const next = [...prev] as [number, number, number];
      next[from] -= amount;
      next[to] += amount;
      return next;
    });
  };

  const familyCards = useMemo(() => {
    if (isStory) return FAMILY_CARDS_BASE;
    if (isArchivist) {
      return [
        FAMILY_CARDS_BASE[0],
        FAMILY_DECOY_STANDARD,
        FAMILY_CARDS_BASE[1],
        FAMILY_DECOY_ARCHIVIST,
        FAMILY_CARDS_BASE[2],
        FAMILY_CARDS_BASE[3],
      ];
    }
    return [
      FAMILY_CARDS_BASE[0],
      FAMILY_DECOY_STANDARD,
      FAMILY_CARDS_BASE[1],
      FAMILY_CARDS_BASE[2],
      FAMILY_CARDS_BASE[3],
    ];
  }, [isStory, isArchivist]);

  const nullMemories = useMemo(() => {
    return NULL_MEMORIES_ALL.filter((m) => {
      if (m.minDiff === 'story') return true;
      if (m.minDiff === 'standard') return !isStory;
      return isArchivist;
    });
  }, [isStory, isArchivist]);

  const voiceFragments = isStory
    ? VOICE_FRAGMENTS_STORY
    : isArchivist
    ? VOICE_FRAGMENTS_ARCHIVIST
    : VOICE_FRAGMENTS_STANDARD;

  const subjectFacts = isStory
    ? SUBJECT_FACTS_STORY
    : isArchivist
    ? SUBJECT_FACTS_ARCHIVIST
    : SUBJECT_FACTS_STANDARD;

  if (progress.solved && !progress.replayActive) {
    const solvedDiff = progress.bestSolvedDifficulty ?? progress.solvedDifficulty;
    const showArchivistAddendum = solvedDiff === 'archivist' && !progress.skipped;
    return (
      <div className="border border-[#2f4538] bg-[#0e1913] p-5 rounded-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Unlock className="h-4 w-4 text-[#77c294]" />
            <div>
              <p className="font-mono text-xs tracking-widest text-[#77c294]">
                {progress.skipped ? 'BYPASSED VIA ASSIST' : 'OBSTACLE RESOLVED'}
                {solvedDiff && !progress.skipped && (
                  <span className="ml-2 text-[#9ecbb0]">
                    · {DIFFICULTY_META[solvedDiff].label.toUpperCase()}
                  </span>
                )}
              </p>
              <strong className="text-base font-semibold text-[#e6eaef]">{puzzle.title}</strong>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-[#939fae] tabular-nums">
              {progress.attempts.length} {progress.attempts.length === 1 ? 'log' : 'logs'}
            </span>
            {onReplay && !showArchivistAddendum && (
              <button
                type="button"
                onClick={() => onReplay('archivist')}
                className="inline-flex items-center gap-1.5 border border-[#c75a4a]/70 bg-[#1a0f0d] px-2.5 py-1 font-mono text-[10px] text-[#f0a599] transition-colors hover:bg-[#c75a4a] hover:text-[#07090d]"
              >
                <RotateCcw className="h-3 w-3" />
                Upgrade on Archivist
              </button>
            )}
            {onReplay && (
              <button
                type="button"
                onClick={() => onReplay()}
                className="inline-flex items-center gap-1 border border-[#2f4538] bg-[#09120d] px-2.5 py-1 font-mono text-[10px] text-[#9ecbb0] transition-colors hover:border-[#77c294] hover:text-[#e6eaef]"
              >
                <RotateCcw className="h-3 w-3" />
                Replay Lock
              </button>
            )}
          </div>
        </div>
        <p className="text-sm text-[#a6b5ab]">{puzzle.summary}</p>

        {/* Unsealed Seam Intercept Note */}
        {!progress.skipped && intercept && (
          <details open className="border border-[#263a2e] bg-[#09120d] p-3.5 text-xs space-y-1.5">
            <summary className="cursor-pointer font-mono text-[10px] tracking-widest text-[#77c294]">
              UNSEALED SEAM INTERCEPT · {intercept.code} — {intercept.title.toUpperCase()}
            </summary>
            <p className="pt-1.5 font-mono text-[10px] text-[#7fa78e]">
              {intercept.author} ({intercept.era})
            </p>
            <p className="leading-relaxed text-[#cbd8cf]">“{intercept.note}”</p>
            {showArchivistAddendum ? (
              <p className="border-t border-[#22352a] pt-2 leading-relaxed text-[#f2d39c]">
                {intercept.archivistNote}
              </p>
            ) : (
              <p className="pt-1 font-mono text-[10px] text-[#5e7868]">
                Encrypted addendum archived — click “Upgrade on Archivist” above to decrypt full clearance line without losing story progress.
              </p>
            )}
          </details>
        )}
      </div>
    );
  }

  const radioLocked = isStory
    ? Math.abs(freqInt - radioTargetInt) <= 2
    : freqInt === radioTargetInt;

  const unlockedHintCount = Math.min(3, Math.max(0, progress.assistTierUsed));
  const unlockedHints = puzzle.hints.slice(0, unlockedHintCount);

  return (
    <div
      className={`puzzle-workbench-root border bg-[#0c1118] p-4 sm:p-5 rounded-sm space-y-4 transition-all duration-300 ${
        assistFlash === 'solve'
          ? 'border-[#eab867] ring-2 ring-[#eab867]/45 shadow-[0_0_28px_rgba(234,184,103,0.18)]'
          : assistFlash === 'reveal'
          ? 'border-[#5ba4a4] ring-2 ring-[#5ba4a4]/45 shadow-[0_0_28px_rgba(91,164,164,0.2)]'
          : 'border-[#253040]'
      }`}
    >
      {assistBanner && (
        <div
          role="status"
          aria-live="polite"
          className={`flex items-start justify-between gap-3 border px-3.5 py-2.5 text-xs ${
            assistBanner.kind === 'solve'
              ? 'border-[#d99b43]/75 bg-[#1b1409] text-[#f7dfad]'
              : 'border-[#5ba4a4]/75 bg-[#081a1e] text-[#c7f2ed]'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <p className="flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-widest">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>{assistBanner.title}</span>
            </p>
            <p className="leading-relaxed text-[#f0f4f8]">{assistBanner.detail}</p>
            {assistBanner.hint && (
              <p className="text-[11px] leading-relaxed text-[#a9c7c4]">
                Note: {assistBanner.hint}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setAssistBanner(null)}
            aria-label="Dismiss assist banner"
            className="shrink-0 p-0.5 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {unlockedHints.length > 0 && !assistBanner && (
        <div className="border border-[#2b261c] bg-[#12100b]">
          <button
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setSavedHintsOpen((o) => !o);
            }}
            aria-expanded={savedHintsOpen}
            className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left font-mono text-[10px] text-[#eab867] hover:bg-[#19150d]"
          >
            <span className="inline-flex items-center gap-1.5 tracking-widest">
              <Lightbulb className="h-3.5 w-3.5" />
              UNLOCKED ASSIST HINTS ({unlockedHints.length})
            </span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform ${savedHintsOpen ? 'rotate-180' : ''}`}
            />
          </button>
          {savedHintsOpen && (
            <div className="space-y-1.5 border-t border-[#262116] px-3 py-2.5 text-xs text-[#dfd7c5]">
              {unlockedHints.map((h, i) => (
                <p key={i} className="leading-relaxed">
                  <span className="mr-1.5 font-mono text-[10px] text-[#d99b43]">#{i + 1}</span>
                  {h}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      {progress.replayActive && (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#d99b43]/50 bg-[#17120a] px-3 py-2 font-mono text-[10px] text-[#eab867]">
          <span>
            PROTOCOL REPLAY ACTIVE · Prior clear preserved — finish to record {diffMeta.label} clearance.
          </span>
          {onCancelReplay && (
            <button
              type="button"
              onClick={onCancelReplay}
              className="border border-[#d99b43]/60 px-2 py-0.5 text-[10px] text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
            >
              Exit Replay
            </button>
          )}
        </div>
      )}
      {/* Header + Tier / Difficulty / Stage indicator */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1f2733] pb-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.16em] text-[#d99b43]">
            TIER {tierInfo.roman} · {tierInfo.label} · {puzzle.subtitle}
          </p>
          <h4 className="mt-0.5 text-lg font-semibold text-[#e6eaef]">{puzzle.title}</h4>
        </div>
        <div className="flex flex-col items-end gap-1 font-mono text-[11px]">
          <span className="inline-flex items-center gap-1.5" style={{ color: diffMeta.accent }}>
            <Lock className="h-3.5 w-3.5" />
            {diffMeta.label.toUpperCase()}
            {totalStages > 1 && ` · STAGE ${stage}/${totalStages}`}
          </span>
          {isArchivist && (
            <span className="inline-flex items-center gap-1 text-[10px] text-[#e07b6b]">
              <ShieldAlert className="h-3 w-3" />
              +2 PARADOX ON ERROR
            </span>
          )}
        </div>
      </div>

      {/* Multi-stage progress bar */}
      {totalStages > 1 && (
        <div className="flex items-center gap-2 font-mono text-[10px]" aria-label={`Puzzle stage ${stage} of ${totalStages}`}>
          {Array.from({ length: totalStages }, (_, idx) => {
            const num = idx + 1;
            const done = num < stage;
            const active = num === stage;
            return (
              <div
                key={num}
                className={`flex flex-1 items-center justify-between border px-2.5 py-1.5 transition-colors ${
                  done
                    ? 'border-[#2f4538] bg-[#0e1913] text-[#77c294]'
                    : active
                    ? 'border-[#d99b43]/70 bg-[#17130c] text-[#f7dfad]'
                    : 'border-[#1b232e] bg-[#070a0f] text-[#5c6878]'
                }`}
              >
                <span>STAGE 0{num}</span>
                <span>{done ? '✓ LOCKED' : active ? 'ACTIVE' : 'SEALED'}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Subtle Warden Protocol lore tag on Tier II/III */}
      {!isStory && tierInfo.tier >= 2 && (
        <p className="border-l-2 border-[#3a4f52] pl-3 text-[11px] leading-relaxed text-[#8fa5ad]">
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#5ba4a4]">
            {tierInfo.protocolName}:
          </span>{' '}
          {tierInfo.loreNote}
        </p>
      )}

      {/* Inline Field Clues & Guided Hint Strip */}
      {(progress.discoveredClues.length > 0 || hintDetail === 'guided') && (
        <details
          open={hintDetail === 'guided'}
          className="border border-[#23323a] bg-[#081014] px-3.5 py-2 text-xs"
        >
          <summary className="flex cursor-pointer items-center justify-between gap-2 font-mono text-[10px] tracking-widest text-[#7cc2be]">
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3 w-3" />
              FIELD CLUES ATTACHED ({progress.discoveredClues.length})
              {hintDetail === 'guided' && <span className="text-[#eab867]">· GUIDED</span>}
            </span>
            <span className="text-[#667282]">Toggle</span>
          </summary>
          <div className="mt-2 space-y-1 border-t border-[#18262d] pt-2 text-xs text-[#cbd5e1]">
            {progress.discoveredClues.length > 0 ? (
              progress.discoveredClues.map((clue, i) => (
                <p key={i} className="leading-relaxed">
                  <span className="mr-1.5 font-mono text-[10px] text-[#5ba4a4]">0{i + 1}.</span>
                  {clue}
                </p>
              ))
            ) : (
              <p className="text-[#939fae]">
                No hotspot clues found for this obstacle yet — inspect scene hotspots above.
              </p>
            )}
            {hintDetail === 'guided' && (
              <p className="pt-1 font-mono text-[11px] text-[#eab867]">GUIDE: {puzzle.hints[0]}</p>
            )}
          </div>
        </details>
      )}

      {/* 1. RADIO TUNER */}
      {puzzle.type === 'radio' && (
        <div className="space-y-4">
          {stage === 2 && (
            <div className="border border-[#3a2f20] bg-[#141009] px-3.5 py-2.5 text-xs text-[#e8d5b3]">
              <span className="block font-mono text-[10px] text-[#eab867]">
                STAGE 02 · HALVORSEN UPPER SIDEBAND
              </span>
              86.6 FM locked. Now lock the iron vein’s upper echo harmonic:{' '}
              <span className="font-mono text-[#f7dfad]">BASE + (CYCLE / 10) MHz</span> (cycle = 33 yrs).
            </div>
          )}

          <div className="flex items-baseline justify-between border border-[#1f2733] bg-[#070a0f] px-4 py-3">
            <div className="flex items-center gap-3">
              <Radio className={`h-5 w-5 ${radioLocked ? 'text-[#eab867]' : 'text-[#667282]'}`} />
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#f0f4f8]">
                {(freqInt / 10).toFixed(1)} <small className="text-sm text-[#939fae]">FM</small>
              </span>
            </div>
            <span
              className={`font-mono text-xs tracking-wider ${
                radioLocked ? 'text-[#eab867]' : radioProximity > 0.8 ? 'text-[#5ba4a4]' : 'text-[#667282]'
              }`}
            >
              {radioLocked ? 'CARRIER LOCK READY' : radioProximity > 0.82 ? 'WEAK VOICE' : 'STATIC'}
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden bg-[#151c26]">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.round(radioProximity * 100)}%`,
                backgroundColor: radioLocked ? '#eab867' : '#5ba4a4',
              }}
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#7b8a9b]">
              <button
                type="button"
                aria-pressed={radioMonitorOn}
                onClick={() => setRadioMonitorOn((v) => !v)}
                className={`inline-flex items-center gap-1 border px-2 py-0.5 transition-colors ${
                  radioMonitorOn
                    ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f7dfad]'
                    : 'border-[#1f2733] bg-[#06080c] text-[#7b8a9b] hover:text-[#cbd5e1]'
                }`}
              >
                <Volume2 className="h-3 w-3" />
                {radioMonitorOn ? 'Live Carrier ON' : 'Monitor Static'}
              </button>
              <div className="flex border border-[#1f2733] bg-[#06080c]">
                <button
                  type="button"
                  onClick={() => setRadioView('crt')}
                  className={`px-2 py-0.5 ${radioView === 'crt' ? 'bg-[#1a2330] text-[#eab867]' : 'text-[#667282] hover:text-[#cbd5e1]'}`}
                >
                  CRT
                </button>
                <button
                  type="button"
                  onClick={() => setRadioView('ascii')}
                  className={`px-2 py-0.5 ${radioView === 'ascii' ? 'bg-[#1a2330] text-[#eab867]' : 'text-[#667282] hover:text-[#cbd5e1]'}`}
                >
                  ASCII
                </button>
              </div>
            </div>
            {radioView === 'crt' ? (
              <RadioSpectrumCanvas
                freqInt={freqInt}
                targetInt={radioTargetInt}
                proximity={radioProximity}
                hideNotchHint={isArchivist}
              />
            ) : (
              <pre className="overflow-x-auto border border-[#1f2733] bg-[#06080c] p-3 text-center font-mono text-xs leading-snug text-[#d99b43]/90 select-none">
                {asciiSpectrum}
              </pre>
            )}
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[11px] text-[#667282] tabular-nums">
              <span>82.0</span>
              <span className="text-[#d99b43]/80">
                {isStory ? '86.6' : isArchivist ? 'DEAD BAND · UNMARKED' : '· · ·'}
              </span>
              <span>92.0</span>
            </div>
            <input
              type="range"
              min={820}
              max={920}
              step={1}
              value={freqInt}
              onPointerDown={() => setSliderHolding(true)}
              onPointerUp={() => setSliderHolding(false)}
              onPointerCancel={() => setSliderHolding(false)}
              onChange={(e) => {
                const v = Number(e.target.value);
                setFreqInt(v);
                soundEngine.playRadioTune(Math.max(0, 1 - Math.abs(v - radioTargetInt) / 35));
              }}
              aria-label="Radio frequency slider"
              className="signal-slider w-full"
            />
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => {
                  const next = Math.max(820, freqInt - 1);
                  setFreqInt(next);
                  soundEngine.playRadioTune(Math.max(0, 1 - Math.abs(next - radioTargetInt) / 30));
                }}
                className="border border-[#253040] bg-[#131922] px-3 py-1.5 font-mono text-xs text-[#cbd5e1] hover:border-[#d99b43]"
              >
                −0.1
              </button>
              <span className="text-xs text-[#939fae]">
                {stage === 2
                  ? 'Add +3.3 MHz above primary carrier'
                  : isStory
                  ? 'The transmission repeats 8 · 6 · 6 (±0.2 FM)'
                  : isArchivist
                  ? 'Track the RF spectrum peak & SNR readout'
                  : 'Sweep the dial toward the strongest carrier peak'}
              </span>
              <button
                type="button"
                onClick={() => {
                  const next = Math.min(920, freqInt + 1);
                  setFreqInt(next);
                  soundEngine.playRadioTune(Math.max(0, 1 - Math.abs(next - radioTargetInt) / 30));
                }}
                className="border border-[#253040] bg-[#131922] px-3 py-1.5 font-mono text-xs text-[#cbd5e1] hover:border-[#d99b43]"
              >
                +0.1
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              if (radioLocked) {
                if (stage < totalStages) {
                  advanceStage(
                    `${(freqInt / 10).toFixed(1)} FM`,
                    'Primary carrier locked. Now trace the upper sideband harmonic (+3.3 MHz).',
                    () => setFreqInt(844)
                  );
                } else {
                  succeed(`${(freqInt / 10).toFixed(1)} FM`);
                }
              } else {
                fail(
                  `${(freqInt / 10).toFixed(1)} FM`,
                  'Static still drowns the voice. Look for the notch at 86.6 FM.',
                  stage === 2
                    ? 'Add one tenth of the 33-year cycle (+3.3 MHz) to 86.6 FM.'
                    : 'Watch the spectrum peak and SNR dB reading — tune to the exact center spike.'
                );
              }
            }}
            className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold tracking-wider text-[#f7dfad] transition-colors hover:bg-[#d99b43] hover:text-[#07090d]"
          >
            {stage < totalStages ? 'Lock Primary Carrier (Stage 1/2)' : 'Lock Signal'}
          </button>
        </div>
      )}

      {/* 2. CASSETTE CODE */}
      {puzzle.type === 'code' && (
        <div className="space-y-3">
          {stage === 1 ? (
            <p className="text-sm text-[#939fae]">{puzzle.summary}</p>
          ) : (
            <div className="border border-[#3a2f20] bg-[#141009] px-3.5 py-2.5 text-xs text-[#e8d5b3]">
              <span className="block font-mono text-[10px] text-[#eab867]">
                STAGE 02 · SECOND REWIND HEAD ALIGNMENT
              </span>
              1953 verified. Tape-sleeve stamp reads:{' '}
              <span className="font-mono text-[#f7dfad]">
                “IF 1986 → 1953, STEP BACK ONE MORE FULL CYCLE.”
              </span>
            </div>
          )}
          <div className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={codeVal}
              onChange={(e) => setCodeVal(e.target.value.replace(/\D/g, '').slice(0, 4))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  const target = stage === 2 ? '1920' : '1953';
                  if (codeVal === target) {
                    if (stage < totalStages) {
                      advanceStage(target, 'First seam verified. Step back one more 33-year cycle.', () =>
                        setCodeVal('')
                      );
                    } else {
                      succeed(target);
                    }
                  } else {
                    fail(
                      codeVal || 'empty',
                      'Subtract 33 from 1986 — inspect the notebook margin.',
                      stage === 2
                        ? 'Rewind another 33 years earlier from 1953.'
                        : 'Count backward from Daniel’s disappearance year by the loop period.'
                    );
                  }
                }
              }}
              placeholder="____"
              aria-label="Four digit cassette code"
              className="flex-1 border border-[#2c3849] bg-[#070a0f] px-4 py-2.5 text-center font-mono text-xl tracking-[0.45em] text-[#f0f4f8] tabular-nums"
            />
            <button
              type="button"
              onClick={() => {
                const target = stage === 2 ? '1920' : '1953';
                if (codeVal === target) {
                  if (stage < totalStages) {
                    advanceStage(target, 'First seam verified. Step back one more 33-year cycle.', () =>
                      setCodeVal('')
                    );
                  } else {
                    succeed(target);
                  }
                } else {
                  fail(
                    codeVal || 'empty',
                    'Subtract 33 from 1986 — inspect the notebook margin.',
                    stage === 2
                      ? 'Rewind another 33 years earlier from 1953.'
                      : 'Count backward from Daniel’s disappearance year by the loop period.'
                  );
                }
              }}
              className="border border-[#d99b43] bg-[#d99b43]/15 px-6 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
            >
              {stage < totalStages ? 'Verify S1' : 'Decode'}
            </button>
          </div>
        </div>
      )}

      {/* 3. MECHANICAL SYMBOL LOCK */}
      {puzzle.type === 'lock' && (
        <div className="space-y-4">
          {isArchivist && (
            <div className="border border-[#3a2f20] bg-[#141009] px-3.5 py-2 text-xs text-[#e8d5b3]">
              <span className="font-mono text-[10px] text-[#eab867]">
                {stage === 1 ? 'COUPLED CYLINDER · 6 GLYPHS' : 'STAGE 02 · INNER MORTISE BOLT'}
              </span>
              <p className="mt-0.5 text-[#cbd5e1]">
                {stage === 1
                  ? 'Halvorsen’s brass tooth links Drum 01 → Drum 03. Turning Drum 01 also advances Drum 03 by one notch.'
                  : 'Outer shackle open. Retract the inner bolt in reverse recurrence: Future → Present → Past (2019 → 1986 → 1953).'}
              </p>
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            {lockIdx.map((symIdx, drum) => (
              <button
                key={drum}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setLockIdx((prev) => {
                    const next = [...prev] as [number, number, number];
                    const mod = lockSymbols.length;
                    next[drum] = (next[drum] + 1) % mod;
                    if (isArchivist && drum === 0) {
                      next[2] = (next[2] + 1) % mod;
                    }
                    return next;
                  });
                }}
                className="flex flex-col items-center justify-center gap-1 border border-[#2c3849] bg-[#070a0f] py-5 hover:border-[#d99b43] transition-colors"
              >
                <span className="font-mono text-[10px] text-[#667282]">
                  DRUM 0{drum + 1}
                  {isArchivist && drum === 0 && ' → D3'}
                </span>
                <span className="text-3xl text-[#eab867]">{lockSymbols[symIdx % lockSymbols.length]}</span>
                <span className="text-[11px] text-[#939fae]">Tap to rotate</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => {
              const combo = lockIdx.map((i) => lockSymbols[i % lockSymbols.length]).join(' ');
              const expected: [number, number, number] = stage === 2 ? [2, 1, 0] : [0, 1, 2];
              if (
                lockIdx[0] === expected[0] &&
                lockIdx[1] === expected[1] &&
                lockIdx[2] === expected[2]
              ) {
                if (stage < totalStages) {
                  advanceStage(
                    combo,
                    'Outer latch freed. Align the inner mortise bolt in reverse era order.',
                    () => setLockIdx([0, 4, 3])
                  );
                } else {
                  succeed(combo);
                }
              } else {
                fail(
                  combo,
                  'Order the three eras left to right: △ (1953), ∞ (1986), ◈ (2019).',
                  stage === 2
                    ? 'Reverse the three iron marks: 2019 first, 1953 last.'
                    : 'Align Drum 01 first, then inspect the shed rafters for the three chalked era symbols.'
                );
              }
            }}
            className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
          >
            {stage < totalStages ? 'Release Outer Shackle (Stage 1/2)' : 'Try Combination'}
          </button>
        </div>
      )}

      {/* 4. BASEMENT POWER FUSE BALANCE */}
      {puzzle.type === 'fuse' && (
        <div className="space-y-4">
          <FusePhaseVisualizer buses={fuses} targets={fuseTargets} />
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#939fae] tabular-nums">
            <span>
              {stage === 1
                ? 'STAGE 01 · EQUALIZE ALL 3 RAILS'
                : isArchivist
                ? 'STAGE 02 · BLEED: B = 2×A · C = A + 9'
                : 'STAGE 02 · BLEED: B = A + 3 · C = B'}
            </span>
            <span>TOTAL: {fuses[0] + fuses[1] + fuses[2]} / 33 MWs</span>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {fuses.map((val, idx) => {
              const matched = val === fuseTargets[idx];
              return (
                <div key={idx} className="border border-[#253040] bg-[#070a0f] p-3 text-center space-y-2">
                  <span className="font-mono text-xs text-[#939fae]">BUS {['A', 'B', 'C'][idx]}</span>
                  <div
                    className={`font-mono text-2xl font-semibold tabular-nums ${
                      matched ? 'text-[#77c294]' : 'text-[#eab867]'
                    }`}
                  >
                    {val}
                  </div>
                  <div className="relative h-1.5 w-full bg-[#151c26]">
                    <div
                      className="h-full transition-all duration-150"
                      style={{
                        width: `${Math.round((val / 20) * 100)}%`,
                        backgroundColor: matched ? '#77c294' : val > 15 ? '#c75a4a' : '#d99b43',
                      }}
                    />
                    {isStory && (
                      <span
                        className="pointer-events-none absolute top-[-2px] bottom-[-2px] w-[1.5px] bg-[#f0f4f8]/70"
                        style={{ left: `${Math.round((11 / 20) * 100)}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  {isStory && (
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFuses((p) => {
                            const n = [...p] as [number, number, number];
                            n[idx] = Math.max(0, n[idx] - 1);
                            return n;
                          });
                        }}
                        className="h-8 w-8 border border-[#2c3849] bg-[#131922] font-mono text-sm hover:border-[#d99b43]"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFuses((p) => {
                            const n = [...p] as [number, number, number];
                            n[idx] = Math.min(20, n[idx] + 1);
                            return n;
                          });
                        }}
                        className="h-8 w-8 border border-[#2c3849] bg-[#131922] font-mono text-sm hover:border-[#d99b43]"
                      >
                        +
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Coupled conservation shunts on Investigator & Archivist */}
          {!isStory && (
            <div className="space-y-2 border border-[#1f2733] bg-[#080c12] p-3">
              <div className="flex items-center justify-between font-mono text-[10px] text-[#7b8a9b]">
                <span>COUPLED SHUNT LEVERS (CONSERVES 33 MWs)</span>
                <button
                  type="button"
                  onClick={() =>
                    setFuses(
                      stage === 1
                        ? [6, 17, 10]
                        : isArchivist
                        ? [11, 8, 14]
                        : [14, 8, 11]
                    )
                  }
                  className="text-[#eab867] hover:underline"
                >
                  Reset
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 font-mono text-xs">
                <button
                  type="button"
                  onClick={() => transferFuse(0, 1, 2)}
                  className="border border-[#2c3849] bg-[#111722] py-2 text-[#cbd5e1] hover:border-[#d99b43]"
                >
                  A → B (2 MW)
                </button>
                <button
                  type="button"
                  onClick={() => transferFuse(1, 0, 2)}
                  className="border border-[#2c3849] bg-[#111722] py-2 text-[#cbd5e1] hover:border-[#d99b43]"
                >
                  B → A (2 MW)
                </button>
                <button
                  type="button"
                  onClick={() => transferFuse(1, 2, 2)}
                  className="border border-[#2c3849] bg-[#111722] py-2 text-[#cbd5e1] hover:border-[#d99b43]"
                >
                  B → C (2 MW)
                </button>
                <button
                  type="button"
                  onClick={() => transferFuse(2, 1, 2)}
                  className="border border-[#2c3849] bg-[#111722] py-2 text-[#cbd5e1] hover:border-[#d99b43]"
                >
                  C → B (2 MW)
                </button>
                <button
                  type="button"
                  onClick={() => transferFuse(2, 0, 1)}
                  className="border border-[#2c3849] bg-[#111722] py-2 text-[#7cc2be] hover:border-[#5ba4a4]"
                >
                  C → A (1 MW)
                </button>
                <button
                  type="button"
                  onClick={() => transferFuse(0, 2, 1)}
                  className="border border-[#2c3849] bg-[#111722] py-2 text-[#7cc2be] hover:border-[#5ba4a4]"
                >
                  A → C (1 MW)
                </button>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              const label = fuses.join('/');
              if (
                fuses[0] === fuseTargets[0] &&
                fuses[1] === fuseTargets[1] &&
                fuses[2] === fuseTargets[2]
              ) {
                if (stage < totalStages) {
                  advanceStage(
                    label,
                    'Primary rail stable. Now route Halvorsen’s 1953 bleed profile across the three transformers.',
                    () => setFuses(isArchivist ? [11, 8, 14] : [14, 8, 11])
                  );
                } else {
                  succeed(label);
                }
              } else {
                fail(
                  label,
                  'All three rails must match evenly at 11 to sum to 33.',
                  stage === 1
                    ? 'Bring Bus B to the midpoint using ±2 shunts, then balance A and C with the ±1 shunt.'
                    : isArchivist
                    ? 'Solve A + 2A + (A + 9) = 33 for Bus A, then set B and C.'
                    : 'Solve A + (A + 3) + (A + 3) = 33 for Bus A, then trim B and C.'
                );
              }
            }}
            className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
          >
            {stage < totalStages ? 'Engage Primary Bus (Stage 1/2)' : 'Restore Power'}
          </button>
        </div>
      )}

      {/* 5. TUNNEL LOCKER */}
      {puzzle.type === 'locker' && (
        <div className="space-y-4">
          {stage === 1 ? (
            <>
              <div className="flex justify-center gap-3">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    className="flex h-14 w-12 items-center justify-center border border-[#2c3849] bg-[#070a0f] font-mono text-2xl font-semibold text-[#eab867] tabular-nums"
                  >
                    {lockerVal[i] ?? '_'}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  value={lockerVal}
                  onChange={(e) => setLockerVal(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (lockerVal === '212') {
                        if (stage < totalStages) {
                          advanceStage(
                            '212',
                            'Outer locker open. Inside sits Voss’s sealed brass dispatch box (4-digit lock).',
                            () => setBoxVal('')
                          );
                        } else {
                          succeed('212');
                        }
                      } else {
                        fail(
                          lockerVal || 'empty',
                          'Use the disappearance time 02:12 without its leading zero.',
                          'Check Daniel’s stopped wristwatch hour and minute without a leading zero.'
                        );
                      }
                    }
                  }}
                  placeholder="___"
                  aria-label="Three digit locker code"
                  className="flex-1 border border-[#2c3849] bg-[#070a0f] px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-[#f0f4f8]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (lockerVal === '212') {
                      if (stage < totalStages) {
                        advanceStage(
                          '212',
                          'Outer locker open. Inside sits Voss’s sealed brass dispatch box (4-digit lock).',
                          () => setBoxVal('')
                        );
                      } else {
                        succeed('212');
                      }
                    } else {
                      fail(
                        lockerVal || 'empty',
                        'Use the disappearance time 02:12 without its leading zero.',
                        'Check Daniel’s stopped wristwatch hour and minute without a leading zero.'
                      );
                    }
                  }}
                  className="border border-[#d99b43] bg-[#d99b43]/15 px-6 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  {stage < totalStages ? 'Open Door' : 'Unlock'}
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="border border-[#3a2f20] bg-[#141009] px-3.5 py-2.5 text-xs text-[#e8d5b3] space-y-1">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 02 · INNER BRASS DISPATCH BOX
                </span>
                {isArchivist ? (
                  <p>
                    Engraved Warden checksum plate:{' '}
                    <span className="font-mono text-[#f7dfad]">
                      [1986 − 1953] followed by [HOUR 02 + MIN 12]
                    </span>
                    .
                  </p>
                ) : (
                  <p>
                    Voss’s stamped seal note:{' '}
                    <span className="font-mono text-[#f7dfad]">
                      MM·DD OF THE NIGHT THE WATCH STOPPED (NOVEMBER 07)
                    </span>
                    .
                  </p>
                )}
              </div>
              <div className="flex justify-center gap-2.5">
                {[0, 1, 2, 3].map((i) => (
                  <span
                    key={i}
                    className="flex h-14 w-11 items-center justify-center border border-[#d99b43]/50 bg-[#070a0f] font-mono text-2xl font-semibold text-[#eab867] tabular-nums"
                  >
                    {boxVal[i] ?? '_'}
                  </span>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={boxVal}
                  onChange={(e) => setBoxVal(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      const expected = isArchivist ? '3314' : '1107';
                      if (boxVal === expected) succeed(expected);
                      else
                        fail(
                          boxVal || 'empty',
                          'Enter 1107 for November 07.',
                          isArchivist
                            ? 'Concatenate the two-digit cycle gap (1986 − 1953) and the sum (02 + 12).'
                            : 'Use four digits: month (11) then day (07).'
                        );
                    }
                  }}
                  placeholder="____"
                  aria-label="Four digit inner dispatch box code"
                  className="flex-1 border border-[#2c3849] bg-[#070a0f] px-4 py-2.5 text-center font-mono text-lg tracking-[0.4em] text-[#f0f4f8]"
                />
                <button
                  type="button"
                  onClick={() => {
                    const expected = isArchivist ? '3314' : '1107';
                    if (boxVal === expected) succeed(expected);
                    else
                      fail(
                        boxVal || 'empty',
                        'Enter 1107 for November 07.',
                        isArchivist
                          ? 'Concatenate the two-digit cycle gap (1986 − 1953) and the sum (02 + 12).'
                          : 'Use four digits: month (11) then day (07).'
                      );
                  }}
                  className="border border-[#d99b43] bg-[#d99b43]/15 px-6 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  Unseal Box
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {/* 6. ARCADE CIRCUIT ROUTING */}
      {puzzle.type === 'arcade' && (
        <div className="space-y-4">
          {isStory ? (
            <>
              <div className="border border-[#1f2733] bg-[#05080b] px-3 py-2 space-y-1">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-[#7b8a9b]">CABINET SIGNAL OUTPUT</span>
                  <span
                    className={
                      circuitSimple[3] === 0 && circuitSimple[4] === 0 && circuitSimple[5] === 0
                        ? 'text-[#77c294]'
                        : 'text-[#d99b43]'
                    }
                  >
                    {circuitSimple[3] === 0 && circuitSimple[4] === 0 && circuitSimple[5] === 0
                      ? 'BRIDGE COMPLETE · CONTINUITY OK'
                      : 'OPEN CIRCUIT'}
                  </span>
                </div>
                <OscilloscopeCanvas
                  heightClass="h-10"
                  grid={false}
                  color={
                    circuitSimple[3] === 0 && circuitSimple[4] === 0 && circuitSimple[5] === 0
                      ? '#77c294'
                      : '#d99b43'
                  }
                  amplitude={
                    circuitSimple[3] === 0 && circuitSimple[4] === 0 && circuitSimple[5] === 0
                      ? 0.72
                      : 0.14
                  }
                  noise={
                    circuitSimple[3] === 0 && circuitSimple[4] === 0 && circuitSimple[5] === 0
                      ? 0.03
                      : 0.45
                  }
                  frequency={
                    circuitSimple[3] === 0 && circuitSimple[4] === 0 && circuitSimple[5] === 0
                      ? 3.5
                      : 1.1
                  }
                />
              </div>
              <div className="flex items-center justify-center gap-3">
                <span className="font-mono text-xs text-[#eab867]">IN →</span>
                <div className="grid grid-cols-3 gap-2">
                  {circuitSimple.map((rot, idx) => {
                    const isMid = idx >= 3 && idx <= 5;
                    const aligned = isMid && rot === 0;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setCircuitSimple((p) => {
                            const n = [...p];
                            n[idx] = (n[idx] + 1) % 2;
                            return n;
                          });
                        }}
                        className={`flex h-14 w-16 items-center justify-center border font-mono text-2xl transition-colors ${
                          aligned
                            ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#eab867]'
                            : 'border-[#253040] bg-[#070a0f] text-[#667282] hover:border-[#4b5c73]'
                        }`}
                        aria-label={`Circuit tile ${idx + 1}`}
                      >
                        {rot === 0 ? '━━' : '┃'}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono text-xs text-[#5ba4a4]">→ OUT</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (circuitSimple[3] === 0 && circuitSimple[4] === 0 && circuitSimple[5] === 0)
                    succeed('Mid-row bridge');
                  else
                    fail(
                      'Open trace',
                      'Rotate all three tiles in the middle row so they form a continuous horizontal line.'
                    );
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Route Signal
              </button>
            </>
          ) : (
            <>
              <div className="border border-[#1f2733] bg-[#05080b] px-3 py-2 space-y-1">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <span className="text-[#7b8a9b]">
                    {stage === 1
                      ? 'LAYER A · ROUTE TOP-LEFT → BOTTOM-RIGHT AROUND BURNED CAPACITOR'
                      : 'LAYER B · ROUTE BOTTOM-LEFT THROUGH 86.6 PIN → MID-RIGHT'}
                  </span>
                  <span className={pcbEval.solved ? 'text-[#77c294]' : 'text-[#d99b43]'}>
                    {pcbEval.solved
                      ? 'CONTINUITY LOCKED'
                      : `${pcbEval.powered.size} ENERGIZED`}
                  </span>
                </div>
                <OscilloscopeCanvas
                  heightClass="h-10"
                  grid={false}
                  color={pcbEval.solved ? '#77c294' : '#d99b43'}
                  amplitude={pcbEval.solved ? 0.76 : 0.14 + pcbEval.powered.size * 0.08}
                  noise={pcbEval.solved ? 0.03 : Math.max(0.08, 0.45 - pcbEval.powered.size * 0.06)}
                  frequency={pcbEval.solved ? 3.5 : 1.2 + pcbEval.powered.size * 0.3}
                />
              </div>

              <div className="flex items-center justify-center gap-2">
                {/* Left port column */}
                <div className="grid grid-rows-3 gap-2 font-mono text-[10px] w-11 text-right">
                  <div className="flex h-16 items-center justify-end text-[#eab867]">
                    {stage === 1 ? 'IN →' : ''}
                  </div>
                  <div className="flex h-16 items-center justify-end" />
                  <div className="flex h-16 items-center justify-end text-[#eab867]">
                    {stage === 2 ? 'IN →' : ''}
                  </div>
                </div>

                {/* 3x3 rotatable PCB grid */}
                <div className="grid grid-cols-3 gap-2">
                  {pcbShapes.map((shape, idx) => {
                    const energized = pcbEval.powered.has(idx);
                    const isPin = stage === 2 && idx === 1;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={shape === 'X'}
                        onClick={() => {
                          soundEngine.playClick();
                          setPcbRots((prev) => {
                            const next = [...prev];
                            next[idx] = (next[idx] + 1) % (shape === 'S' ? 2 : 4);
                            return next;
                          });
                        }}
                        className={`relative h-16 w-16 border p-1 transition-colors ${
                          shape === 'X'
                            ? 'border-[#4a2621] bg-[#140a09] cursor-not-allowed'
                            : energized
                            ? 'border-[#d99b43] bg-[#17120a]'
                            : isPin
                            ? 'border-[#5ba4a4]/60 bg-[#081316] hover:border-[#eab867]'
                            : 'border-[#253040] bg-[#070a0f] hover:border-[#4b5c73]'
                        }`}
                        aria-label={
                          shape === 'X'
                            ? `Burned capacitor tile ${idx + 1}`
                            : `Rotate circuit tile ${idx + 1}`
                        }
                      >
                        <PcbTileSvg shape={shape} rot={pcbRots[idx]} energized={energized} />
                        {isPin && (
                          <span className="pointer-events-none absolute top-0.5 inset-x-0 text-center font-mono text-[10px] leading-none font-semibold text-[#7cc2be]">
                            86.6
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Right port column */}
                <div className="grid grid-rows-3 gap-2 font-mono text-[10px] w-12 text-left">
                  <div className="flex h-16 items-center" />
                  <div className="flex h-16 items-center text-[#5ba4a4]">
                    {stage === 2 ? '→ OUT' : ''}
                  </div>
                  <div className="flex h-16 items-center text-[#5ba4a4]">
                    {stage === 1 ? '→ OUT' : ''}
                  </div>
                </div>
              </div>

              <p className="text-center font-mono text-[10px] text-[#667282]">
                Tap any intact copper tile to rotate 90°. Powered traces glow amber from IN.
              </p>

              <button
                type="button"
                onClick={() => {
                  if (pcbEval.solved) {
                    if (stage < totalStages) {
                      advanceStage(
                        'Layer A bridged',
                        'Upper board live. Now route the sub-conduit layer through the 86.6 MHz test pin.',
                        () => setPcbRots([3, 1, 0, 0, 0, 2, 1, 0, 1])
                      );
                    } else {
                      succeed('Dual-layer PCB locked');
                    }
                  } else {
                    fail(
                      'Open trace',
                      'Rotate tiles so amber current flows from IN to OUT.',
                      stage === 2 && pcbEval.reachedOut && !pcbEval.hitRequired
                        ? 'Current reached OUT but missed the 86.6 MHz pin at top-center.'
                        : 'Follow the amber glow from IN and turn the next disconnected copper elbow.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                {stage < totalStages ? 'Test Layer A (Stage 1/2)' : 'Route Signal'}
              </button>
            </>
          )}
        </div>
      )}

      {/* 7. FAMILY WALL RECONSTRUCTION */}
      {puzzle.type === 'familyWall' && (
        <div className="space-y-3">
          {stage === 1 ? (
            <>
              {!isStory && (
                <p className="text-xs text-[#9aa6b4]">
                  Paper Shield warning: ignore forged municipal decoy cards. Select{' '}
                  <strong className="text-[#f0f4f8]">only the 4 true +33-year seam dates</strong>{' '}
                  from earliest to latest.
                </p>
              )}
              <div className="grid gap-2 sm:grid-cols-2">
                {familyCards.map((card) => {
                  const order = familySeq.indexOf(card.id);
                  return (
                    <button
                      key={card.id}
                      type="button"
                      data-selected={order >= 0}
                      onClick={() => toggleSeq(familySeq, setFamilySeq, card.id)}
                      className={`flex items-start justify-between gap-2 border p-3 text-left transition-colors ${
                        order >= 0
                          ? 'border-[#d99b43] bg-[#d99b43]/12'
                          : 'border-[#253040] bg-[#070a0f] hover:border-[#3c4c63]'
                      }`}
                    >
                      <div>
                        <strong className="block text-sm text-[#e6eaef]">{card.label}</strong>
                        <small className="text-xs text-[#939fae]">{card.sub}</small>
                      </div>
                      <span className="font-mono text-sm font-semibold text-[#eab867]">
                        {order >= 0 ? `#${order + 1}` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setFamilySeq([])}
                  className="border border-[#253040] px-4 py-2 text-xs text-[#939fae] hover:text-[#e6eaef]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (familySeq.join(',') === '1920,1953,1986,2019') {
                      if (stage < totalStages) {
                        advanceStage(
                          '4 seams ordered',
                          'Chronology verified. Now pin each recurring anchor to their primary seam year.'
                        );
                      } else {
                        succeed(familySeq.join('→'));
                      }
                    } else {
                      fail(
                        familySeq.join('→') || 'none',
                        'Select the four cards strictly from earliest year to latest.',
                        'Only pick the four years spaced strictly by +33 years — skip forged Paper Shield memos.'
                      );
                    }
                  }}
                  className="flex-1 border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  {stage < totalStages ? 'Verify Seam Order (Stage 1/2)' : 'Verify Links'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="font-mono text-[10px] text-[#eab867] block">
                  STAGE 02 · ANCHOR ASSIGNMENT
                </span>
                Bind each key figure on the red-thread wall to their defining seam year.
              </p>
              <div className="space-y-2">
                {FAMILY_ANCHORS.map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 border border-[#253040] bg-[#070a0f] px-3.5 py-2.5"
                  >
                    <div>
                      <strong className="block text-sm text-[#f0f4f8]">{a.name}</strong>
                      <small className="text-xs text-[#939fae]">{a.role}</small>
                    </div>
                    <div className="flex gap-1.5 font-mono text-xs">
                      {['1920', '1953', '1986', '2019'].map((yr) => (
                        <button
                          key={yr}
                          type="button"
                          onClick={() => {
                            soundEngine.playClick();
                            setAnchorPairs((p) => ({ ...p, [a.id]: yr }));
                          }}
                          className={`border px-2.5 py-1 transition-colors ${
                            anchorPairs[a.id] === yr
                              ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                              : 'border-[#222b38] bg-[#0d121a] text-[#939fae] hover:text-[#e6eaef]'
                          }`}
                        >
                          {yr}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const ok = FAMILY_ANCHORS.every((a) => anchorPairs[a.id] === a.target);
                  if (ok) succeed('4 anchors bound');
                  else
                    fail(
                      'Anchor mismatch',
                      'Match Emil→1920, Maren→1953, Daniel→1986, Operator→2019.',
                      'Check each person’s defining event against the four +33-year seams.'
                    );
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Seal Red-Thread Wall
              </button>
            </div>
          )}
        </div>
      )}

      {/* 8. 02:12 TEMPORAL DOOR */}
      {puzzle.type === 'doorTime' && (
        <div className="space-y-3">
          {(() => {
            const expected =
              stage === 1
                ? ['1953', '1986', '2019']
                : isArchivist
                ? ['2019', '1986', '1953', '1920']
                : ['2019', '1986', '1953'];
            const dialYears = isArchivist
              ? ['1920', '1936', '1953', '1986', '2002', '2019']
              : ['1920', '1953', '1986', '2019'];
            return (
              <>
                <TemporalPhaseVisualizer selectedYears={doorSeq} expected={expected} />
                <p className="text-xs text-[#9aa6b4]">
                  {stage === 1
                    ? isArchivist
                      ? 'Engage the 3 active tunnel seam years forward. Avoid half-cycle ghost harmonics (1936, 2002) and sealed 1920.'
                      : 'Stabilize the 3 active tunnel years ascending (leave sealed 1920 unselected).'
                    : isArchivist
                    ? 'STAGE 02 · Reverse carrier sweep: descend through ALL 4 true seams from broadcast origin back to Emil’s coil.'
                    : 'STAGE 02 · Reverse echo lock: select the 3 active tunnel years in carrier transmission order (newest → oldest).'}
                </p>
                <div className={`grid gap-2 ${isArchivist ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                  {dialYears.map((yr) => {
                    const idx = doorSeq.indexOf(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        data-selected={idx >= 0}
                        onClick={() => {
                          if (idx >= 0) setDoorSeq(doorSeq.filter((x) => x !== yr));
                          else if (doorSeq.length < expected.length) setDoorSeq([...doorSeq, yr]);
                          soundEngine.playClick();
                        }}
                        className={`border py-3.5 text-center font-mono transition-colors ${
                          idx >= 0
                            ? 'border-[#5ba4a4] bg-[#5ba4a4]/15 text-[#e6eaef]'
                            : 'border-[#253040] bg-[#070a0f] text-[#939fae] hover:border-[#5ba4a4]'
                        }`}
                      >
                        <div className="text-lg font-semibold tabular-nums">{yr}</div>
                        <div className="text-[11px] text-[#5ba4a4]">
                          {idx >= 0 ? `STEP ${idx + 1}` : 'SELECT'}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDoorSeq([])}
                    className="border border-[#253040] px-4 py-2 text-xs text-[#939fae]"
                  >
                    Clear
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (doorSeq.join(',') === expected.join(',')) {
                        if (stage < totalStages) {
                          advanceStage(
                            doorSeq.join('→'),
                            'Forward phase locked. Now invert the carrier sweep from future back to past.',
                            () => setDoorSeq([])
                          );
                        } else {
                          succeed(doorSeq.join('→'));
                        }
                      } else {
                        fail(
                          doorSeq.join('→') || 'none',
                          'Stabilize the three active tunnel years: 1953 → 1986 → 2019.',
                          stage === 1
                            ? 'Tunnel 04 links three active 33-year seams starting in 1953. Ignore half-cycle traps.'
                            : 'Trace the 86.6 FM radio signal backward from 2019 in exact −33-year steps.'
                        );
                      }
                    }}
                    className="flex-1 border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                  >
                    {stage < totalStages ? 'Lock Forward Phase (Stage 1/2)' : 'Stabilize Door'}
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      )}

      {/* 9. PHOTOGRAPH COMPARISON (Interactive Split-Slider & 2.1x Magnifying Loupe) */}
      {puzzle.type === 'photoCompare' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#939fae]">
            <span>
              SPLIT OVERLAY · 1953 PLATE A ⇄ 1986 PLATE B
              {!isStory && <span className="ml-1.5 text-[#eab867]">· LABELS STRIPPED</span>}
            </span>
            <button
              type="button"
              aria-pressed={loupeOn}
              onClick={() => {
                soundEngine.playClick();
                setLoupeOn((v) => !v);
              }}
              className={`inline-flex items-center gap-1 border px-2.5 py-1 transition-colors ${
                loupeOn
                  ? 'border-[#eab867] bg-[#eab867]/15 text-[#f7dfad]'
                  : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1] hover:border-[#d99b43]'
              }`}
            >
              <Search className="h-3 w-3" />
              {loupeOn ? '2.1× Loupe ON' : 'Enable 2.1× Loupe'}
            </button>
          </div>

          <div
            ref={photoStageRef}
            className="relative aspect-[16/8.6] w-full overflow-hidden border border-[#2c3849] bg-[#06090e] select-none touch-none cursor-crosshair"
            onPointerDown={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const nx = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
              const ny = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
              setLoupePos({ x: nx, y: ny });
              if (!loupeOn || Math.abs(nx - photoSplit) < 6) {
                e.currentTarget.setPointerCapture(e.pointerId);
                setDraggingSplit(true);
                setPhotoSplit(Math.max(5, Math.min(95, Math.round(nx))));
              }
            }}
            onPointerMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              const nx = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
              const ny = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
              setLoupePos({ x: nx, y: ny });
              if (draggingSplit) {
                setPhotoSplit(Math.max(5, Math.min(95, Math.round(nx))));
              }
            }}
            onPointerUp={(e) => {
              if (draggingSplit) {
                if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                  e.currentTarget.releasePointerCapture(e.pointerId);
                }
                setDraggingSplit(false);
              }
            }}
            onPointerCancel={() => setDraggingSplit(false)}
          >
            <ArchivalPlateSvg era={1986} showCallouts={isStory} />
            <div
              className="pointer-events-none absolute inset-0"
              style={{ clipPath: `inset(0 ${100 - photoSplit}% 0 0)` }}
            >
              <ArchivalPlateSvg era={1953} showCallouts={isStory} />
            </div>

            <div
              className="pointer-events-none absolute inset-y-0 w-[2px] bg-[#eab867] shadow-[0_0_8px_rgba(234,184,103,0.75)]"
              style={{ left: `${photoSplit}%` }}
            >
              <span
                className={`absolute top-1/2 -left-3.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center border border-[#eab867] bg-[#07090d] font-mono text-[10px] text-[#eab867] transition-transform ${
                  draggingSplit ? 'scale-110 bg-[#1c160b]' : ''
                }`}
              >
                ⇄
              </span>
            </div>

            {loupeOn && (() => {
              const lens = 128;
              const zoom = 2.1;
              const cx = (loupePos.x / 100) * photoStageSize.w;
              const cy = (loupePos.y / 100) * photoStageSize.h;
              const tx = lens / 2 - cx * zoom;
              const ty = lens / 2 - cy * zoom;
              return (
                <div
                  className="pointer-events-none absolute h-32 w-32 -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-2 border-[#eab867] bg-[#05070b] shadow-2xl"
                  style={{ left: `${loupePos.x}%`, top: `${loupePos.y}%` }}
                >
                  <div
                    className="absolute top-0 left-0"
                    style={{
                      width: `${photoStageSize.w}px`,
                      height: `${photoStageSize.h}px`,
                      transformOrigin: '0 0',
                      transform: `translate(${tx}px, ${ty}px) scale(${zoom})`,
                    }}
                  >
                    <ArchivalPlateSvg era={1986} showCallouts={isStory} />
                    <div
                      className="absolute inset-0"
                      style={{ clipPath: `inset(0 ${100 - photoSplit}% 0 0)` }}
                    >
                      <ArchivalPlateSvg era={1953} showCallouts={isStory} />
                    </div>
                    <div
                      className="absolute inset-y-0 w-[1px] bg-[#eab867]/85"
                      style={{ left: `${photoSplit}%` }}
                    />
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-[#f7dfad]/25"
                  />
                  <span className="absolute bottom-1.5 inset-x-0 text-center font-mono text-[10px] leading-tight text-[#f7dfad] bg-[#05070b]/85 py-0.5">
                    {Math.abs(loupePos.x - photoSplit) < 6
                      ? 'SEAM · 2.1×'
                      : loupePos.x < photoSplit
                      ? '1953 · 2.1×'
                      : '1986 · 2.1×'}
                  </span>
                </div>
              );
            })()}

            <span className="pointer-events-none absolute top-2 left-2 bg-[#06090e]/85 px-2 py-0.5 font-mono text-[10px] text-[#7cc2be]">
              PLATE A · POWER SITE 1953
            </span>
            <span className="pointer-events-none absolute top-2 right-2 bg-[#06090e]/85 px-2 py-0.5 font-mono text-[10px] text-[#eab867]">
              PLATE B · BLACKWOOD FILE 1986
            </span>
            <span className="pointer-events-none absolute bottom-2 right-2 bg-[#06090e]/85 px-2 py-0.5 font-mono text-[10px] text-[#9fb0c2]">
              {loupeOn ? 'Move to magnify · Drag ⇄ bar' : 'Drag anywhere on plate to compare'}
            </span>
          </div>

          <input
            type="range"
            min={5}
            max={95}
            value={photoSplit}
            onChange={(e) => setPhotoSplit(Number(e.target.value))}
            aria-label="Comparison split slider between 1953 and 1986 plates"
            className="signal-slider w-full"
          />

          {stage === 1 ? (
            <>
              <div className="grid gap-2 sm:grid-cols-2">
                {PHOTO_CANDIDATES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-selected={photoPick === c.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setPhotoPick(c.id);
                    }}
                    className={`border p-3 text-left transition-colors ${
                      photoPick === c.id
                        ? 'border-[#d99b43] bg-[#d99b43]/12'
                        : 'border-[#253040] bg-[#070a0f] hover:border-[#425268]'
                    }`}
                  >
                    <strong className="block text-sm text-[#e6eaef]">{c.name}</strong>
                    <small className="text-xs text-[#939fae]">
                      {isStory ? c.storyNote : c.neutralNote}
                    </small>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (photoPick === 'maren') {
                    if (stage < totalStages) {
                      advanceStage(
                        'Maren Keller',
                        'Subject logged. Now use the 2.1× loupe to certify the two matching physical invariants.'
                      );
                    } else {
                      succeed('Maren Keller');
                    }
                  } else {
                    fail(
                      photoPick || 'none',
                      'Match collarbone scar and brass locket across both plates.',
                      'Inspect the neck and collar across Plate A (1953) and Plate B (1986) using the loupe.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                {stage < totalStages ? 'Identify Subject (Stage 1/2)' : 'Confirm Match'}
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 02 · FORENSIC INVARIANT CERTIFICATION
                </span>
                Select the <strong className="text-[#f0f4f8]">2 matching physical details</strong>{' '}
                visible on the portrait across both 1953 and 1986 plates (use the 2.1× loupe above).
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {PHOTO_MARKERS.map((m) => {
                  const on = photoMarkers.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => toggleSeq(photoMarkers, setPhotoMarkers, m.id)}
                      className={`flex items-center justify-between gap-2 border p-2.5 text-left text-xs ${
                        on
                          ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f0f4f8]'
                          : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1]'
                      }`}
                    >
                      <span>{m.label}</span>
                      {on && <Check className="h-3.5 w-3.5 shrink-0 text-[#eab867]" />}
                    </button>
                  );
                })}
              </div>
              {isArchivist && (
                <div className="flex flex-wrap items-center justify-between gap-2 border border-[#1f2733] bg-[#070a0f] px-3 py-2 text-xs">
                  <span className="font-mono text-[10px] text-[#939fae]">PLATE AGE OFFSET:</span>
                  <div className="flex gap-1.5 font-mono">
                    {['19', '33', '66'].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setPhotoSpan(yr)}
                        className={`border px-2.5 py-1 text-[11px] ${
                          photoSpan === yr
                            ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                            : 'border-[#253040] text-[#939fae]'
                        }`}
                      >
                        {yr} yrs
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  const sorted = [...photoMarkers].sort().join(',');
                  const spanOk = !isArchivist || photoSpan === '33';
                  if (sorted === 'locket,scar' && spanOk) {
                    succeed('Invariants certified');
                  } else {
                    fail(
                      'Forensic mismatch',
                      'Select the collarbone scar and brass locket.',
                      'Magnify the collar area at 2.1× — flag only the two traits physically drawn on the plate.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Certify Forensic Match
              </button>
            </div>
          )}
        </div>
      )}

      {/* 10. NULL ROOM SEQUENCE */}
      {puzzle.type === 'nullRoom' && (
        <div className="space-y-3">
          {stage === 1 ? (
            <>
              <p className="text-xs text-[#9aa6b4]">
                Order every card by <strong className="text-[#f0f4f8]">Daniel’s subjective lived memory</strong>{' '}
                (which bends against calendar dates).
                {isArchivist && ' Timestamps stripped by Null Chamber static.'}
              </p>
              <div className="space-y-2">
                {nullMemories.map((m) => {
                  const idx = nullSeq.indexOf(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      data-selected={idx >= 0}
                      onClick={() => toggleSeq(nullSeq, setNullSeq, m.id)}
                      className={`flex w-full items-center justify-between gap-3 border p-3 text-left ${
                        idx >= 0
                          ? 'border-[#d99b43] bg-[#d99b43]/12'
                          : 'border-[#253040] bg-[#070a0f] hover:border-[#425268]'
                      }`}
                    >
                      <div>
                        <strong className="block text-sm text-[#e6eaef]">{m.label}</strong>
                        {!isArchivist && <small className="text-xs text-[#939fae]">{m.era}</small>}
                      </div>
                      <span className="font-mono text-sm text-[#eab867]">
                        {idx >= 0 ? `#${idx + 1}` : '—'}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setNullSeq([])}
                  className="border border-[#253040] px-4 py-2 text-xs text-[#939fae]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const expected = isStory
                      ? 'arcade,bike,1953,tape'
                      : isArchivist
                      ? 'arcade,bike,hatch,1953,clinic,tape'
                      : 'arcade,bike,hatch,1953,tape';
                    if (nullSeq.join(',') === expected) {
                      if (stage < totalStages) {
                        advanceStage(
                          'Memory aligned',
                          'Lived sequence locked. Resolve the bootstrap paradox check protecting 1920.'
                        );
                      } else {
                        succeed(nullSeq.join('→'));
                      }
                    } else {
                      fail(
                        nullSeq.join('→') || 'none',
                        'Order by Daniel’s lived memory: Arcade → River Road → 1953 → Warning tape.',
                        'Follow Daniel’s footsteps from buying tokens on Nov 6 through the hatch into 1953 snow, then aging older.'
                      );
                    }
                  }}
                  className="flex-1 border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  {stage < totalStages ? 'Lock Memory Chain (Stage 1/2)' : 'Lock Sequence'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 02 · BOOTSTRAP PARADOX CHECK
                </span>
                Why does Cassette A show <strong>33 years of magnetic oxidation</strong> inside a{' '}
                <strong>1985 plastic shell</strong>?
              </p>
              <div className="space-y-2">
                {[
                  {
                    id: 'factory',
                    label: 'Defective West German ferric batch corroded inside the Lind cellar.',
                  },
                  {
                    id: 'aged_back',
                    label:
                      'The 1985 shell crossed backward into 1953 and aged thirty-three ordinary years waiting to be found.',
                  },
                  {
                    id: 'voss_heat',
                    label: 'Inspector Voss baked the cassette beside a substation transformer to fake its age.',
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setNullAnswer(opt.id)}
                    className={`block w-full border p-3 text-left text-xs leading-relaxed ${
                      nullAnswer === opt.id
                        ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f0f4f8]'
                        : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (nullAnswer === 'aged_back') succeed('Bootstrap verified');
                  else
                    fail(
                      nullAnswer || 'none',
                      'The tape shell crossed backward from 1986 to 1953 and aged forward.',
                      'Consider how a 1985 object can physically age three decades before November 1986.'
                    );
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Open Descent to 1920
              </button>
            </div>
          )}
        </div>
      )}

      {/* 11. FIRST COIL CALIBRATION */}
      {puzzle.type === 'coil' && (
        <div className="space-y-4">
          {stage <= 2 ? (
            <>
              <CoilHarmonicVisualizer coils={coils} targets={coilTargets} />
              <div className="flex flex-wrap justify-between gap-2 font-mono text-xs text-[#939fae] tabular-nums">
                <span>
                  {isStory
                    ? 'RISING BY THREES (3 · 6 · 9)'
                    : stage === 1
                    ? 'RATIO I : 2I : 3I · FUNDAMENTAL'
                    : 'STAGE 02 · SECOND HARMONIC · RATIO 1:2:3'}
                </span>
                <span>
                  SUM: {coils[0] + coils[1] + coils[2]} / {stage === 2 ? 24 : 18}
                </span>
              </div>
              {isArchivist && (
                <p className="font-mono text-[10px] text-[#eab867]">
                  INDUCTIVE COUPLING ACTIVE: Stepping PRIMARY ±1 also nudges SECONDARY ±1.
                </p>
              )}
              <div className="grid grid-cols-3 gap-3">
                {coils.map((v, i) => (
                  <div key={i} className="border border-[#253040] bg-[#070a0f] p-3 text-center space-y-2">
                    <span className="font-mono text-[11px] text-[#939fae]">
                      {['PRIMARY', 'SECOND', 'TERTIARY'][i]}
                      {isArchivist && i === 0 && ' → II'}
                    </span>
                    <div
                      className={`font-mono text-2xl tabular-nums ${
                        v === coilTargets[i] ? 'text-[#77c294]' : 'text-[#eab867]'
                      }`}
                    >
                      {v}
                    </div>
                    <div className="flex justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setCoils((p) => {
                            const n = [...p] as [number, number, number];
                            n[i] = Math.max(1, n[i] - 1);
                            if (isArchivist && i === 0) n[1] = Math.max(1, n[1] - 1);
                            return n;
                          });
                        }}
                        className="h-8 w-8 border border-[#2c3849] bg-[#131922] font-mono hover:border-[#d99b43]"
                      >
                        −
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setCoils((p) => {
                            const n = [...p] as [number, number, number];
                            n[i] = Math.min(12, n[i] + 1);
                            if (isArchivist && i === 0) n[1] = Math.min(12, n[1] + 1);
                            return n;
                          });
                        }}
                        className="h-8 w-8 border border-[#2c3849] bg-[#131922] font-mono hover:border-[#d99b43]"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (
                    coils[0] === coilTargets[0] &&
                    coils[1] === coilTargets[1] &&
                    coils[2] === coilTargets[2]
                  ) {
                    if (stage < totalStages) {
                      advanceStage(
                        coils.join('·'),
                        stage === 1
                          ? 'Fundamental locked. Step the coil to the second harmonic summing to 24 (ratio 1:2:3).'
                          : 'Second octave locked. Set the 1920 silk grounding tap to bridge two full cycles.',
                        () => {
                          if (stage === 1) setCoils([6, 5, 10]);
                        }
                      );
                    } else {
                      succeed(coils.join('·'));
                    }
                  } else {
                    fail(
                      coils.join('·'),
                      'Check Emil’s ledger: Primary 3, Secondary 6, Tertiary 9.',
                      stage === 2
                        ? 'Find the triple in ratio 1 : 2 : 3 whose sum equals 24.'
                        : 'Set Primary first (with ratio 1 : 2 : 3 summing to 18), then Secondary and Tertiary.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                {stage < totalStages
                  ? `Lock Harmonic (Stage ${stage}/${totalStages})`
                  : 'Calibrate Coil'}
              </button>
            </>
          ) : (
            <div className="space-y-3">
              <div className="border border-[#3a2f20] bg-[#141009] p-3.5 text-xs text-[#e8d5b3] space-y-1">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 03 · SILK GROUNDING TAP
                </span>
                <p>
                  Enter the exact turn count bridging Emil’s 1920 mill directly to Daniel’s 1986
                  radio (<span className="font-mono text-[#f7dfad]">1986 − 1920</span>).
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={3}
                  value={coilTap}
                  onChange={(e) => setCoilTap(e.target.value.replace(/\D/g, '').slice(0, 3))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      if (coilTap === '66') succeed('66-turn tap');
                      else fail(coilTap || 'empty', 'Two 33-year cycles: 66 turns.', 'Subtract 1920 from 1986.');
                    }
                  }}
                  placeholder="__ turns"
                  aria-label="Silk grounding tap turn count"
                  className="flex-1 border border-[#2c3849] bg-[#070a0f] px-4 py-2.5 text-center font-mono text-xl tracking-[0.25em] text-[#f0f4f8]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (coilTap === '66') succeed('66-turn tap');
                    else fail(coilTap || 'empty', 'Two 33-year cycles: 66 turns.', 'Subtract 1920 from 1986.');
                  }}
                  className="border border-[#d99b43] bg-[#d99b43]/15 px-6 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  Ground Coil
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 12. FIRST VOICE DECODER */}
      {puzzle.type === 'voice' && (
        <div className="space-y-3">
          <VoiceprintVisualizer mode="assemble" sequence={voiceSeq} />
          {stage === 1 ? (
            <>
              {!isStory && (
                <p className="text-xs text-[#9aa6b4]">
                  Discard {isArchivist ? '2 ghost-echo bleed' : '1 static bleed'} fragment
                  {isArchivist ? 's' : ''} and assemble only the 4 genuine clauses of Emil’s 1920
                  warning.
                </p>
              )}
              <div className="border border-[#1f2733] bg-[#070a0f] p-3 font-mono text-xs text-[#eab867] min-h-[48px]">
                {voiceSeq.length === 0
                  ? 'Select fragments below to assemble transmission...'
                  : voiceSeq.map((id) => voiceFragments.find((f) => f.id === id)?.text).join(' ')}
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {voiceFragments.map((f) => {
                  const idx = voiceSeq.indexOf(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      data-selected={idx >= 0}
                      onClick={() => toggleSeq(voiceSeq, setVoiceSeq, f.id)}
                      className={`flex items-center justify-between border p-3 text-left text-sm ${
                        idx >= 0
                          ? 'border-[#d99b43] bg-[#d99b43]/12 text-[#f0f4f8]'
                          : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1]'
                      }`}
                    >
                      <span>“{f.text}”</span>
                      <span className="font-mono text-xs text-[#eab867]">
                        {idx >= 0 ? `#${idx + 1}` : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setVoiceSeq([])}
                  className="border border-[#253040] px-4 py-2 text-xs text-[#939fae]"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (voiceSeq.join(',') === 'v1,v2,v3,v4') {
                      if (stage < totalStages) {
                        advanceStage(
                          'Transcript cleaned',
                          'Warning reconstructed. Now stamp the carrier’s broadcast origin & seam hour.'
                        );
                      } else {
                        succeed('Message assembled');
                      }
                    } else {
                      fail(
                        voiceSeq.join('→') || 'none',
                        'Begin with "Do not close the switch" and end with "and every year repeats."',
                        'Form one unbroken four-clause plea warning Emil about grief and 1920 — omit command bleed.'
                      );
                    }
                  }}
                  className="flex-1 border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  {stage < totalStages ? 'Verify Transcript (Stage 1/2)' : 'Assemble Message'}
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 02 · CARRIER ORIGIN LOG
                </span>
                Verify when and where the 1920 warning transmission actually originated.
              </p>
              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div className="border border-[#1f2733] bg-[#070a0f] p-3 space-y-2">
                  <span className="font-mono text-[10px] text-[#939fae]">BROADCAST ERA</span>
                  <div className="grid grid-cols-2 gap-1.5 font-mono">
                    {['1920', '1953', '1986', '2019'].map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setVoiceOrigin(yr)}
                        className={`border py-1.5 ${
                          voiceOrigin === yr
                            ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                            : 'border-[#253040] text-[#939fae]'
                        }`}
                      >
                        {yr}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="border border-[#1f2733] bg-[#070a0f] p-3 space-y-2">
                  <span className="font-mono text-[10px] text-[#939fae]">SEAM TIMESTAMP</span>
                  <div className="grid grid-cols-2 gap-1.5 font-mono">
                    {['00:33', '02:12', '19:53', '23:41'].map((tm) => (
                      <button
                        key={tm}
                        type="button"
                        onClick={() => setVoiceTime(tm)}
                        className={`border py-1.5 ${
                          voiceTime === tm
                            ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                            : 'border-[#253040] text-[#939fae]'
                        }`}
                      >
                        {tm}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (voiceOrigin === '2019' && voiceTime === '02:12') {
                    succeed('Origin 2019 · 02:12');
                  } else {
                    fail(
                      `${voiceOrigin || '?'}/${voiceTime || '?'}`,
                      'Select 2019 Relay Bunker and 02:12.',
                      'Which era houses the Relay Bunker transmitting 86.6 FM backward, and at what exact minute?'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Stamp Acoustic Plate
              </button>
            </div>
          )}
        </div>
      )}

      {/* 13. SUBJECT 33 RECORD MATCH */}
      {puzzle.type === 'subject' && (
        <div className="space-y-3">
          {stage === 1 ? (
            <>
              <p className="text-xs text-[#9aa6b4]">
                Flag <strong className="text-[#f0f4f8]">only</strong> the clinical notes that prove
                Subject 33 arrived from outside ordinary 1953 history.
                {isArchivist && ' Exact anomaly count concealed under Archivist audit.'}
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {subjectFacts.map((f) => {
                  const on = subjectPicks.includes(f.id);
                  return (
                    <button
                      key={f.id}
                      type="button"
                      data-selected={on}
                      onClick={() => toggleSeq(subjectPicks, setSubjectPicks, f.id)}
                      className={`flex items-center justify-between gap-2 border p-3 text-left text-sm ${
                        on
                          ? 'border-[#d99b43] bg-[#d99b43]/12 text-[#f0f4f8]'
                          : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1]'
                      }`}
                    >
                      <span>{f.label}</span>
                      {on && <Check className="h-4 w-4 shrink-0 text-[#eab867]" />}
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                onClick={() => {
                  const expected = subjectFacts
                    .filter((f) => f.anachronistic)
                    .map((f) => f.id)
                    .sort();
                  const sorted = [...subjectPicks].sort();
                  if (sorted.join(',') === expected.join(',')) {
                    if (stage < totalStages) {
                      advanceStage(
                        `${expected.length} anomalies flagged`,
                        'Clinical anomalies logged. Complete Dr. Lindqvist’s identification sign-off.'
                      );
                    } else {
                      succeed(`${expected.length}/${expected.length} proof facts`);
                    }
                  } else {
                    fail(
                      `${subjectPicks.length} selected`,
                      'Select ONLY the 4 facts that contradict ordinary 1953 history.',
                      'Check manufacturing dates, band allocations, and the intake ledger stamp — leave ordinary rain/cloth/mercury controls unchecked.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                {isArchivist
                  ? `Verify Audit (${subjectPicks.length} flagged)`
                  : `Verify Subject (${subjectPicks.length} / 4 selected)`}
              </button>
            </>
          ) : (
            <div className="space-y-3 text-xs">
              <p className="text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 02 · INFIRMARY FILE SIGN-OFF
                </span>
                Certify Subject 33’s intake year, true year of origin, and identity.
              </p>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="border border-[#1f2733] bg-[#070a0f] p-3 space-y-1.5">
                  <span className="font-mono text-[10px] text-[#939fae]">INTAKE YEAR</span>
                  {['1920', '1953', '1986'].map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setSubIntake(y)}
                      className={`block w-full border py-1.5 font-mono ${
                        subIntake === y
                          ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                          : 'border-[#253040] text-[#939fae]'
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
                <div className="border border-[#1f2733] bg-[#070a0f] p-3 space-y-1.5">
                  <span className="font-mono text-[10px] text-[#939fae]">ORIGIN YEAR</span>
                  {['1953', '1986', '2019'].map((y) => (
                    <button
                      key={y}
                      type="button"
                      onClick={() => setSubOrigin(y)}
                      className={`block w-full border py-1.5 font-mono ${
                        subOrigin === y
                          ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                          : 'border-[#253040] text-[#939fae]'
                      }`}
                    >
                      {y}
                    </button>
                  ))}
                </div>
                <div className="border border-[#1f2733] bg-[#070a0f] p-3 space-y-1.5">
                  <span className="font-mono text-[10px] text-[#939fae]">PATIENT IDENTITY</span>
                  {[
                    { id: 'daniel', label: 'Daniel Lind' },
                    { id: 'emil', label: 'Emil Vance' },
                    { id: 'voss', label: 'Young H. Voss' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSubIdentity(p.id)}
                      className={`block w-full border py-1.5 ${
                        subIdentity === p.id
                          ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                          : 'border-[#253040] text-[#939fae]'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (subIntake === '1953' && subOrigin === '1986' && subIdentity === 'daniel') {
                    succeed('Daniel Lind · 1986→1953');
                  } else {
                    fail(
                      'Sign-off mismatch',
                      'Daniel Lind crossed from 1986 and was admitted in 1953.',
                      'Match the county intake stamp, the era of the Walkman shell, and the missing brother.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Seal Subject 33 File
              </button>
            </div>
          )}
        </div>
      )}

      {/* 14. OPERATOR HANDSHAKE */}
      {puzzle.type === 'operator' && (
        <div className="space-y-3">
          <VoiceprintVisualizer mode="compare" candidateId={operatorPick} />
          {stage === 1 && (
            <>
              {!isStory && (
                <p className="text-xs text-[#9aa6b4]">
                  Select each candidate reel and compare their live harmonic overlap against the
                  86.6 FM reference trace above.
                </p>
              )}
              <div className="space-y-2">
                {OPERATOR_CANDIDATES.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    data-selected={operatorPick === c.id}
                    onClick={() => {
                      soundEngine.playClick();
                      setOperatorPick(c.id);
                    }}
                    className={`block w-full border p-3 text-left ${
                      operatorPick === c.id
                        ? 'border-[#d99b43] bg-[#d99b43]/12'
                        : 'border-[#253040] bg-[#070a0f] hover:border-[#425268]'
                    }`}
                  >
                    <strong className="block text-sm text-[#e6eaef]">{c.title}</strong>
                    <small className="text-xs text-[#939fae]">
                      {isStory ? c.storyDetail : c.neutralDetail}
                    </small>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (operatorPick === 'self_2019') {
                    if (stage < totalStages) {
                      advanceStage(
                        'Voiceprint matched',
                        'Voiceprint verified. Complete the 3-parameter Relay Bunker handshake.'
                      );
                    } else {
                      succeed('Older Self · 2019');
                    }
                  } else {
                    fail(
                      operatorPick || 'none',
                      'Match the spectrogram printout inside the 2019 Relay Bunker.',
                      'Watch the dual waveform visualizer — only one reel snaps into harmonic phase lock.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                {stage < totalStages ? `Confirm Voiceprint (Stage 1/${totalStages})` : 'Confirm Operator'}
              </button>
            </>
          )}

          {stage === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 02 · CONSOLE CHALLENGE-RESPONSE
                </span>
                Enter the three relay constants from your investigation to authenticate at the mic.
              </p>
              <div className="grid gap-3 sm:grid-cols-3 font-mono text-xs">
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#939fae]">CARRIER (FM)</span>
                  <input
                    type="text"
                    value={opFreq}
                    onChange={(e) => setOpFreq(e.target.value.slice(0, 5))}
                    placeholder="00.0"
                    className="w-full border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-center text-sm text-[#f0f4f8]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#939fae]">SEAM HOUR</span>
                  <input
                    type="text"
                    value={opHour}
                    onChange={(e) => setOpHour(e.target.value.slice(0, 5))}
                    placeholder="00:00"
                    className="w-full border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-center text-sm text-[#f0f4f8]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#939fae]">CYCLE (YRS)</span>
                  <input
                    type="text"
                    value={opCycle}
                    onChange={(e) => setOpCycle(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    placeholder="00"
                    className="w-full border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-center text-sm text-[#f0f4f8]"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  const freqOk = opFreq.trim() === '86.6' || opFreq.trim() === '86.60';
                  const hourOk = opHour.trim() === '02:12' || opHour.trim() === '2:12';
                  const cycleOk = opCycle.trim() === '33';
                  if (freqOk && hourOk && cycleOk) {
                    if (stage < totalStages) {
                      advanceStage(
                        '86.6/02:12/33',
                        'Console live. Speak the exact opening phrase transmitted on November 6, 1986.'
                      );
                    } else {
                      succeed('Relay Handshake OK');
                    }
                  } else {
                    fail(
                      `${opFreq}/${opHour}/${opCycle}`,
                      'Enter 86.6, 02:12, and 33.',
                      'Verify carrier frequency (XX.X), stopped watch time (HH:MM), and recurrence gap.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                {stage < totalStages ? 'Authenticate Console (Stage 2/3)' : 'Confirm Handshake'}
              </button>
            </div>
          )}

          {stage === 3 && (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 03 · ACOUSTIC PHASE KEY
                </span>
                Select the exact carrier phrase recorded on the 86.60 MHz echo line.
              </p>
              <div className="space-y-2">
                {[
                  { id: 'close_gate', label: '“Close the iron gate before dawn.”' },
                  { id: 'hold_line', label: '“Hold the line, Daniel.”' },
                  { id: 'burn_tape', label: '“Burn Drawer 1953-B before Voss arrives.”' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setOpPhrase(opt.id)}
                    className={`block w-full border p-3 text-left text-sm ${
                      opPhrase === opt.id
                        ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f0f4f8]'
                        : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (opPhrase === 'hold_line') succeed('Acoustic Key OK');
                  else
                    fail(
                      opPhrase || 'none',
                      'Select "Hold the line, Daniel."',
                      'Recall the 86.6 MHz carrier message (also accessible via "freq 86.6" in SignalOS).'
                    );
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                Complete Operator Handshake
              </button>
            </div>
          )}
        </div>
      )}

      {/* 15. ORIGIN SYNCHRONISATION */}
      {puzzle.type === 'origin' && (
        <div className="space-y-4">
          <TemporalPhaseVisualizer
            selectedYears={stage === 1 ? originYears : ['1920', '1953', '1986', '2019']}
            expected={['1920', '1953', '1986', '2019']}
          />

          {stage === 1 && (
            <>
              <div>
                <p className="mb-2 font-mono text-xs text-[#939fae]">
                  1. SELECT THE 4 ACTIVE SEAM YEARS IN ORDER
                  {isArchivist && ' (EXCLUDE UNBORN CYCLES 1887 & 2052)'}
                </p>
                <div className={`grid gap-2 ${isArchivist ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
                  {(isArchivist
                    ? ['1986', '1887', '1920', '2052', '2019', '1953']
                    : ['1986', '1920', '2019', '1953']
                  ).map((yr) => {
                    const idx = originYears.indexOf(yr);
                    return (
                      <button
                        key={yr}
                        type="button"
                        data-selected={idx >= 0}
                        onClick={() => toggleSeq(originYears, setOriginYears, yr)}
                        className={`border py-3.5 text-center font-mono ${
                          idx >= 0
                            ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f0f4f8]'
                            : 'border-[#253040] bg-[#070a0f] text-[#939fae]'
                        }`}
                      >
                        <div className="text-lg font-semibold tabular-nums">{yr}</div>
                        <div className="text-[10px] text-[#eab867]">
                          {idx >= 0 ? `#${idx + 1}` : '—'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="mb-2 font-mono text-xs text-[#939fae]">
                  2. CONFIRM THE UNIFYING THEORY
                </p>
                <div className="space-y-2">
                  {[
                    { id: 'solar', label: 'Natural geomagnetic storm repeating every 33 years.' },
                    {
                      id: 'bootstrap',
                      label:
                        'Closed bootstrap standing wave linking Emil’s 1920 coil and the 2019 relay.',
                    },
                    ...(isArchivist
                      ? [
                          {
                            id: 'military',
                            label:
                              'Cold War number-station test launched from Substation Vault B in 1953.',
                          },
                        ]
                      : []),
                    { id: 'hoax', label: 'County cover-up fabricated by Inspector Voss in 1986.' },
                  ].map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      data-selected={originTheory === t.id}
                      onClick={() => setOriginTheory(t.id)}
                      className={`block w-full border p-3 text-left text-sm ${
                        originTheory === t.id
                          ? 'border-[#d99b43] bg-[#d99b43]/12 text-[#f0f4f8]'
                          : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1]'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOriginYears([])}
                  className="border border-[#253040] px-4 py-2 text-xs text-[#939fae]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (
                      originYears.join(',') === '1920,1953,1986,2019' &&
                      originTheory === 'bootstrap'
                    ) {
                      if (stage < totalStages) {
                        advanceStage(
                          'Axis verified',
                          'Recurrence axis aligned. Now lock the three physical constants of the Blackwood Knot.'
                        );
                      } else {
                        succeed('Origin Sync Locked');
                      }
                    } else {
                      fail(
                        'Sync mismatch',
                        'Order 1920 → 1953 → 1986 → 2019 and confirm the closed bootstrap standing wave.',
                        'Include only the four living seams from Emil’s coil to the Relay Bunker, plus the bootstrap theory.'
                      );
                    }
                  }}
                  className="flex-1 border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  {stage < totalStages
                    ? `Lock Axis (Stage 1/${totalStages})`
                    : 'Synchronize Years'}
                </button>
              </div>
            </>
          )}

          {stage === 2 && (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 02 · CONSTANTS OF THE BLACKWOOD KNOT
                </span>
                Enter the three invariant measurements collected across Seasons 1–3.
              </p>
              <div className="grid gap-3 sm:grid-cols-3 font-mono text-xs">
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#939fae]">1920 COIL SUM (3+6+9)</span>
                  <input
                    type="text"
                    value={originSum}
                    onChange={(e) => setOriginSum(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    placeholder="__"
                    className="w-full border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-center text-sm text-[#f0f4f8]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#939fae]">GRID DROP (MWs)</span>
                  <input
                    type="text"
                    value={originLoad}
                    onChange={(e) => setOriginLoad(e.target.value.replace(/\D/g, '').slice(0, 2))}
                    placeholder="__"
                    className="w-full border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-center text-sm text-[#f0f4f8]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[10px] text-[#939fae]">DEAD BAND (FM)</span>
                  <input
                    type="text"
                    value={originBand}
                    onChange={(e) => setOriginBand(e.target.value.slice(0, 5))}
                    placeholder="__._"
                    className="w-full border border-[#2c3849] bg-[#070a0f] px-3 py-2 text-center text-sm text-[#f0f4f8]"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (
                    originSum.trim() === '18' &&
                    originLoad.trim() === '33' &&
                    (originBand.trim() === '86.6' || originBand.trim() === '86.60')
                  ) {
                    if (stage < totalStages) {
                      advanceStage(
                        '18/33/86.6',
                        'Constants locked. Complete the final reverse-causal Warden Override seal.'
                      );
                    } else {
                      succeed('Origin Sync Locked');
                    }
                  } else {
                    fail(
                      `${originSum}/${originLoad}/${originBand}`,
                      'Enter 18, 33, and 86.6.',
                      'Verify the 1920 primary coil sum, substation megawatt-second drop, and carrier band.'
                    );
                  }
                }}
                className="w-full border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                {stage < totalStages ? 'Confirm Constants (Stage 2/3)' : 'Synchronize Years'}
              </button>
            </div>
          )}

          {stage === 3 && (
            <div className="space-y-3">
              <p className="text-xs text-[#cbd5e1]">
                <span className="block font-mono text-[10px] text-[#eab867]">
                  STAGE 03 · REVERSE-CAUSAL WARDEN OVERRIDE
                </span>
                Trace the standing wave <strong className="text-[#f0f4f8]">backward from transmitter to first spark</strong>{' '}
                (2019 → 1986 → 1953 → 1920).
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {[
                  { id: '1953_vault', label: 'Substation Vault B · Excavation Hatch' },
                  { id: '2019_mic', label: 'Relay Bunker · Operator Microphone' },
                  { id: '1920_coil', label: 'Old Mill Cellar · Emil’s Copper Coil' },
                  { id: '1986_bell', label: 'River Road · Walkman & Bicycle Bell' },
                ].map((item) => {
                  const idx = originReverse.indexOf(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => toggleSeq(originReverse, setOriginReverse, item.id)}
                      className={`flex items-center justify-between gap-2 border p-3 text-left text-xs ${
                        idx >= 0
                          ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f0f4f8]'
                          : 'border-[#253040] bg-[#070a0f] text-[#cbd5e1]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span className="font-mono text-[#eab867]">{idx >= 0 ? `#${idx + 1}` : '—'}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setOriginReverse([])}
                  className="border border-[#253040] px-4 py-2 text-xs text-[#939fae]"
                >
                  Reset
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (originReverse.join(',') === '2019_mic,1986_bell,1953_vault,1920_coil') {
                      succeed('Archivist Origin Sync');
                    } else {
                      fail(
                        'Override mismatch',
                        'Order: Relay Mic → Walkman → Vault B → Emil’s Coil.',
                        'Step backward in time: 2019 first, down to Emil’s 1920 mill cellar last.'
                      );
                    }
                  }}
                  className="flex-1 border border-[#d99b43] bg-[#d99b43]/15 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  Unseal Origin Chamber
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export { CassettePlayerDeck } from './CassettePlayerDeck';
export type { CassetteArchiveItem, CassetteDeckProps } from './CassettePlayerDeck';

/* ========================= ARCHIVAL PORTRAIT PLATE SVG ========================= */
function ArchivalPlateSvg({
  era,
  showCallouts = true,
}: {
  era: 1953 | 1986;
  showCallouts?: boolean;
}) {
  const uid = useId();
  const gradId = `${uid}_plateBg_${era}`;
  const is53 = era === 1953;
  const bgA = is53 ? '#0c1519' : '#17120c';
  const bgB = is53 ? '#070b0e' : '#0b0806';
  const tone = is53 ? '#6ca3a6' : '#d99b43';
  const hi = is53 ? '#b5d6d8' : '#f2d39c';
  const coat = is53 ? '#15242b' : '#261e15';
  const skin = is53 ? '#3b565c' : '#6b533b';
  return (
    <svg
      viewBox="0 0 640 340"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full block"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="42%" r="60%">
          <stop offset="0%" stopColor={bgA} />
          <stop offset="100%" stopColor={bgB} />
        </radialGradient>
      </defs>
      <rect width="640" height="340" fill={`url(#${gradId})`} />
      {is53 ? (
        <g stroke={tone} strokeOpacity="0.18" fill="none">
          <line x1="90" y1="30" x2="140" y2="330" />
          <line x1="170" y1="30" x2="120" y2="330" />
          <line x1="80" y1="110" x2="180" y2="110" />
          <line x1="88" y1="190" x2="172" y2="190" />
          <rect x="460" y="90" width="120" height="210" strokeDasharray="4 6" />
          <circle cx="520" cy="140" r="24" />
        </g>
      ) : (
        <g stroke={tone} strokeOpacity="0.18" fill="none">
          <rect x="46" y="60" width="140" height="240" />
          <line x1="46" y1="120" x2="186" y2="120" />
          <line x1="46" y1="180" x2="186" y2="180" />
          <line x1="46" y1="240" x2="186" y2="240" />
          <rect x="470" y="80" width="115" height="190" />
          <line x1="470" y1="145" x2="585" y2="145" />
        </g>
      )}
      <g stroke={hi} strokeOpacity="0.28" strokeWidth="1">
        <line x1="320" y1="12" x2="320" y2="28" />
        <line x1="320" y1="312" x2="320" y2="328" />
        <line x1="20" y1="170" x2="36" y2="170" />
        <line x1="604" y1="170" x2="620" y2="170" />
      </g>
      {/* Low-poly crystalline darkroom backdrop facets */}
      <g opacity="0.28">
        <polygon points="0,0 205,0 130,155 0,120" fill={is53 ? '#152930' : '#2a2015'} />
        <polygon points="640,0 440,0 515,155 640,125" fill={is53 ? '#0e1d23' : '#1f160d'} />
        <polygon points="205,0 320,90 440,0" fill={is53 ? '#1c3740' : '#352718'} />
        <polygon points="0,340 165,220 225,340" fill={is53 ? '#0a151a' : '#140f09'} />
        <polygon points="640,340 475,220 415,340" fill={is53 ? '#0d1b21' : '#18110a'} />
      </g>
      {/* Low-poly 3D sculpted portrait bust (1953 / 1986 match) */}
      <g>
        {/* Hair & hood faceted crown */}
        <polygon points="266,118 282,70 320,60 358,70 374,118 364,178 276,178" fill={coat} stroke={tone} strokeOpacity="0.45" />
        <polygon points="282,70 320,60 320,92 280,104" fill={is53 ? '#253f49' : '#3c2e1f'} />
        <polygon points="320,60 358,70 360,104 320,92" fill={is53 ? '#1b2f38' : '#2f2317'} />
        {/* Face sunlit left vs shadowed right facets */}
        <polygon points="282,110 320,90 320,148 286,154" fill={is53 ? '#587d85' : '#967452'} />
        <polygon points="320,90 358,110 354,154 320,148" fill={skin} />
        <polygon points="286,154 320,148 320,184 298,174" fill={is53 ? '#4c6d75' : '#826345'} />
        <polygon points="320,148 354,154 342,174 320,184" fill={is53 ? '#314950' : '#5c4631'} />
        <polygon points="282,110 320,90 358,110 354,154 342,174 320,184 298,174 286,154" fill="none" stroke={hi} strokeOpacity="0.42" strokeWidth="1.2" />
        {/* Brow, spectacles rim hint, eyes & nose ridge */}
        <polyline points="296,125 306,121 315,126" stroke={bgB} strokeWidth="2.4" fill="none" />
        <polyline points="325,126 334,121 344,125" stroke={bgB} strokeWidth="2.4" fill="none" />
        <polygon points="304,131 306,128 309,131 306,133" fill={bgB} />
        <polygon points="331,131 334,128 336,131 334,133" fill={bgB} />
        <polygon points="320,126 315,148 320,151" fill={hi} opacity="0.32" />
        <polyline points="311,160 320,164 329,160" stroke={bgB} strokeOpacity="0.72" strokeWidth="1.6" fill="none" />
        {/* Faceted neck */}
        <polygon points="302,174 320,184 320,226 300,214" fill={is53 ? '#4d6f76' : '#856647'} />
        <polygon points="320,184 338,174 340,214 320,226" fill={skin} />
        {/* Faceted wool winter coat */}
        <polygon points="204,340 238,242 300,212 320,268 286,340" fill={is53 ? '#1e343d' : '#35291c'} stroke={tone} strokeOpacity="0.5" />
        <polygon points="436,340 402,242 340,212 320,268 354,340" fill={coat} stroke={tone} strokeOpacity="0.45" />
        <polygon points="286,340 320,268 354,340" fill={is53 ? '#122026' : '#1e1710'} />
        <polygon points="292,216 304,212 320,268 296,262" fill={is53 ? '#2c4a56' : '#4a3a28'} />
        <polygon points="348,216 336,212 320,268 344,262" fill={is53 ? '#1a2f38' : '#2d2217'} />
        {/* Identifying feature 1: Crescent collarbone scar */}
        <path d="M332 204 Q344 212 333 220" stroke={hi} strokeWidth="2.6" fill="none" />
        {showCallouts && (
          <>
            <circle
              cx="336"
              cy="212"
              r="14"
              fill="none"
              stroke={hi}
              strokeOpacity="0.65"
              strokeDasharray="2 2"
            />
            <text
              x="355"
              y="215"
              fill={hi}
              fontSize="10"
              fontFamily="IBM Plex Mono, monospace"
              opacity="0.95"
            >
              SCAR · MATCH
            </text>
          </>
        )}
        {/* Identifying feature 2: Diamond-inlaid brass locket */}
        <path
          d="M304 206 Q320 250 336 206"
          stroke="#f7cf80"
          strokeWidth="1.4"
          fill="none"
          opacity="0.9"
        />
        <polygon points="320,237 329,248 320,259 311,248" fill="#e8ac4e" stroke="#fce8b8" strokeWidth="1.4" />
        <polygon points="320,243 324,248 320,253 316,248" fill="#07090d" />
        {showCallouts && (
          <text
            x="212"
            y="252"
            fill="#fce8b8"
            fontSize="10"
            fontFamily="IBM Plex Mono, monospace"
            opacity="0.95"
          >
            LOCKET · 1953/86
          </text>
        )}
      </g>
      <line
        x1={is53 ? 255 : 388}
        y1="0"
        x2={is53 ? 252 : 391}
        y2="340"
        stroke={hi}
        strokeOpacity="0.09"
      />
      <text
        x="24"
        y="324"
        fill={tone}
        fontSize="9"
        fontFamily="IBM Plex Mono, monospace"
        opacity="0.65"
      >
        {is53
          ? 'NEG #53-1108 · ILFORD FP3 · TRIPOD B'
          : 'EVID #86-0412 · KODAK TRI-X · FILE 1953-B'}
      </text>
    </svg>
  );
}
