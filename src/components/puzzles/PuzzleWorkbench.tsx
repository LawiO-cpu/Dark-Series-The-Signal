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
      className={`puzzle-workbench-root min-w-0 max-w-full overflow-x-hidden border bg-[#0c1118] p-3 sm:p-5 rounded-sm space-y-4 transition-all duration-300 ${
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
          <span className="min-w-0 flex-1 break-words">
            PROTOCOL REPLAY ACTIVE · Prior clear preserved — finish to record {diffMeta.label} clearance.
          </span>
          {onCancelReplay && (
            <button
              type="button"
              onClick={onCancelReplay}
              className="shrink-0 border border-[#d99b43]/60 px-2.5 py-1 text-[10px] text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
            >
              Exit Replay
            </button>
          )}
        </div>
      )}
      {/* Header + Tier / Difficulty / Stage indicator */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#1f2733] pb-3">
        <div className="min-w-0 flex-1">
          <p className="break-words font-mono text-[11px] tracking-[0.12em] text-[#d99b43] sm:tracking-[0.16em]">
            TIER {tierInfo.roman} · {tierInfo.label} · {puzzle.subtitle}
          </p>
          <h4 className="mt-0.5 break-words text-lg font-semibold text-[#e6eaef]">{puzzle.title}</h4>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 font-mono text-[11px]">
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
                className={`flex min-w-0 flex-1 items-center justify-between gap-1 border px-2 py-1.5 transition-colors sm:px-2.5 ${
                  done
                    ? 'border-[#2f4538] bg-[#0e1913] text-[#77c294]'
                    : active
                    ? 'border-[#d99b43]/70 bg-[#17130c] text-[#f7dfad]'
                    : 'border-[#1b232e] bg-[#070a0f] text-[#5c6878]'
                }`}
              >
                <span className="truncate">STAGE 0{num}</span>
                <span className="shrink-0">{done ? '✓ LOCKED' : active ? 'ACTIVE' : 'SEALED'}</span>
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
          className="min-w-0 border border-[#23323a] bg-[#081014] px-3 py-2 text-xs sm:px-3.5"
        >
          <summary className="flex min-w-0 cursor-pointer items-center justify-between gap-2 font-mono text-[10px] tracking-[0.12em] text-[#7cc2be] sm:tracking-widest">
            <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 truncate">
              <FileText className="h-3 w-3 shrink-0" />
              <span className="truncate">
                FIELD CLUES ATTACHED ({progress.discoveredClues.length})
              </span>
              {hintDetail === 'guided' && <span className="shrink-0 text-[#eab867]">· GUIDED</span>}
            </span>
            <span className="shrink-0 text-[#667282]">Toggle</span>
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

          <div className="border border-[#24313f] bg-gradient-to-b from-[#0b1117] to-[#06090e] px-4 py-3 space-y-3 shadow-inner">
            <div className="flex items-baseline justify-between gap-3">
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

            {/* Etched Analog Scale Plate with Scratched Compass Notch below 87.0 FM */}
            <div className="relative h-7 border border-[#1d2a36] bg-[#061114] px-2">
              <div className="flex h-full items-center justify-between font-mono text-[9px] text-[#5e7884]">
                <span>82</span>
                <span>84</span>
                <span>86</span>
                <span>88</span>
                <span>90</span>
                <span>92</span>
              </div>
              {!isArchivist && stage === 1 && (
                <div
                  title="Compass scratch below 87.0"
                  style={{ left: `${((866 - 820) / 100) * 100}%` }}
                  className="pointer-events-none absolute top-0 bottom-0 -translate-x-1/2 border-l border-dashed border-[#eab867]/65"
                >
                  <span className="absolute -top-0.5 left-1 font-mono text-[8px] text-[#eab867]">
                    *86.6
                  </span>
                </div>
              )}
              <div
                style={{ left: `${((freqInt - 820) / 100) * 100}%` }}
                className="pointer-events-none absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-[#f7dfad] shadow-[0_0_8px_rgba(247,223,173,0.75)] transition-all duration-75"
              />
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
              <pre className="max-w-full overflow-hidden border border-[#1f2733] bg-[#06080c] p-2 sm:p-3 text-center font-mono text-[10px] leading-snug text-[#d99b43]/90 select-none sm:text-xs">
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
          <CassetteStrongboxSvg codeVal={codeVal} stage={stage} />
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
          <div className="flex min-w-0 items-stretch gap-2">
            <input
              type="text"
              inputMode="numeric"
              size={4}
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
              className="w-0 min-w-0 flex-1 border border-[#2c3849] bg-[#070a0f] px-2.5 py-2.5 text-center font-mono text-lg tracking-[0.28em] text-[#f0f4f8] tabular-nums sm:px-4 sm:text-xl sm:tracking-[0.45em]"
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
              className="min-h-[44px] shrink-0 whitespace-nowrap border border-[#d99b43] bg-[#d99b43]/15 px-4 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d] sm:px-6"
            >
              {stage < totalStages ? 'Verify S1' : 'Decode'}
            </button>
          </div>
        </div>
      )}

      {/* 3. MECHANICAL SYMBOL LOCK */}
      {puzzle.type === 'lock' && (
        <div className="space-y-4">
          <MechanicalShackleSvg stage={stage} isArchivist={isArchivist} lockSymbols={lockSymbols} lockIdx={lockIdx} />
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
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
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
                className="group relative flex flex-col items-center justify-center gap-1.5 overflow-hidden border border-[#54442b] bg-gradient-to-b from-[#171c26] via-[#0c1017] to-[#141922] py-4 shadow-inner transition-colors hover:border-[#d99b43]"
              >
                {/* Machined brass wheel knurling edge */}
                <div className="flex w-full justify-between px-3 opacity-55" aria-hidden="true">
                  {Array.from({ length: 7 }).map((_, k) => (
                    <span key={k} className="h-1.5 w-[2px] bg-[#b58a48]" />
                  ))}
                </div>
                <span className="font-mono text-[10px] tracking-wider text-[#8fa0b5]">
                  DRUM 0{drum + 1}
                  {isArchivist && drum === 0 && (
                    <span className="ml-1 text-[#eab867]">→ D3</span>
                  )}
                </span>
                <div className="flex h-12 w-14 items-center justify-center border border-[#3a3022] bg-[#06080c] shadow-inner group-hover:border-[#d99b43]/70">
                  <span className="text-3xl text-[#f0c46c] drop-shadow-[0_0_8px_rgba(234,184,103,0.35)]">
                    {lockSymbols[symIdx % lockSymbols.length]}
                  </span>
                </div>
                <span className="font-mono text-[10px] text-[#8391a3]">TAP TO TURN</span>
                <div className="flex w-full justify-between px-3 opacity-55" aria-hidden="true">
                  {Array.from({ length: 7 }).map((_, k) => (
                    <span key={k} className="h-1.5 w-[2px] bg-[#b58a48]" />
                  ))}
                </div>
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

          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            {fuses.map((val, idx) => {
              const matched = val === fuseTargets[idx];
              return (
                <div key={idx} className="min-w-0 border border-[#253040] bg-[#070a0f] p-2 text-center space-y-2 sm:p-3">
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
          <ServiceLockerPropSvg
            stage={stage}
            code={stage === 1 ? lockerVal : boxVal}
            isArchivist={isArchivist}
          />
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
              <div className="flex min-w-0 items-stretch gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  size={4}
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
                  className="w-0 min-w-0 flex-1 border border-[#2c3849] bg-[#070a0f] px-2.5 py-2.5 text-center font-mono text-lg tracking-[0.28em] text-[#f0f4f8] sm:px-4 sm:tracking-[0.4em]"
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
                  className="min-h-[44px] shrink-0 whitespace-nowrap border border-[#d99b43] bg-[#d99b43]/15 px-4 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d] sm:px-6"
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
              <div className="flex min-w-0 items-stretch gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  size={4}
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
                  className="w-0 min-w-0 flex-1 border border-[#2c3849] bg-[#070a0f] px-2.5 py-2.5 text-center font-mono text-lg tracking-[0.28em] text-[#f0f4f8] sm:px-4 sm:tracking-[0.4em]"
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
                  className="min-h-[44px] shrink-0 whitespace-nowrap border border-[#d99b43] bg-[#d99b43]/15 px-4 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d] sm:px-6"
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

              <div className="flex items-center justify-center gap-1.5 sm:gap-2">
                {/* Left port column */}
                <div className="grid w-8 shrink-0 grid-rows-3 gap-1.5 font-mono text-[9.5px] text-right sm:w-11 sm:gap-2 sm:text-[10px]">
                  <div className="flex h-13 items-center justify-end text-[#eab867] sm:h-16">
                    {stage === 1 ? 'IN →' : ''}
                  </div>
                  <div className="flex h-13 items-center justify-end sm:h-16" />
                  <div className="flex h-13 items-center justify-end text-[#eab867] sm:h-16">
                    {stage === 2 ? 'IN →' : ''}
                  </div>
                </div>

                {/* 3x3 rotatable PCB grid */}
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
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
                        className={`relative h-13 w-13 border p-1 transition-colors sm:h-16 sm:w-16 ${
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
                <div className="grid w-9 shrink-0 grid-rows-3 gap-1.5 font-mono text-[9.5px] text-left sm:w-12 sm:gap-2 sm:text-[10px]">
                  <div className="flex h-13 items-center sm:h-16" />
                  <div className="flex h-13 items-center text-[#5ba4a4] sm:h-16">
                    {stage === 2 ? '→ OUT' : ''}
                  </div>
                  <div className="flex h-13 items-center text-[#5ba4a4] sm:h-16">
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
                    className="pointer-events-none absolute inset-0 rounded-full ring-1 ring-inset ring-[#f7dfad]/35"
                  />
                  {/* Optical forensic loupe reticle & glass reflection sheen */}
                  <svg
                    viewBox="0 0 128 128"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    <circle cx="64" cy="64" r="59" fill="none" stroke="#f7dfad" strokeOpacity="0.22" strokeDasharray="3 4" />
                    <line x1="64" y1="8" x2="64" y2="24" stroke="#eab867" strokeOpacity="0.65" strokeWidth="1" />
                    <line x1="64" y1="104" x2="64" y2="120" stroke="#eab867" strokeOpacity="0.65" strokeWidth="1" />
                    <line x1="8" y1="64" x2="24" y2="64" stroke="#eab867" strokeOpacity="0.65" strokeWidth="1" />
                    <line x1="104" y1="64" x2="120" y2="64" stroke="#eab867" strokeOpacity="0.65" strokeWidth="1" />
                    <path d="M22 44 A48 48 0 0 1 82 20" fill="none" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="4" strokeLinecap="round" />
                  </svg>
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
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {coils.map((v, i) => (
                  <div key={i} className="min-w-0 border border-[#253040] bg-[#070a0f] p-2 text-center space-y-2 sm:p-3">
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
              <div className="flex min-w-0 items-stretch gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  size={4}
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
                  className="w-0 min-w-0 flex-1 border border-[#2c3849] bg-[#070a0f] px-2.5 py-2.5 text-center font-mono text-lg tracking-[0.2em] text-[#f0f4f8] sm:px-4 sm:text-xl sm:tracking-[0.25em]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (coilTap === '66') succeed('66-turn tap');
                    else fail(coilTap || 'empty', 'Two 33-year cycles: 66 turns.', 'Subtract 1920 from 1986.');
                  }}
                  className="min-h-[44px] shrink-0 whitespace-nowrap border border-[#d99b43] bg-[#d99b43]/15 px-4 py-2.5 text-sm font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d] sm:px-6"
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
          <ClinicalVaultBoardSvg
            stage={stage}
            pickedFacts={subjectPicks}
            subIntake={subIntake}
            subOrigin={subOrigin}
            subIdentity={subIdentity}
            isArchivist={isArchivist}
          />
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

/* ========================= CASSETTE STRONGBOX PROP SVG ========================= */
function CassetteStrongboxSvg({ codeVal, stage }: { codeVal: string; stage: number }) {
  const uid = useId().replace(/:/g, '');
  const digits = [0, 1, 2, 3].map((i) => codeVal[i] ?? '·');
  return (
    <div className="w-full max-w-full overflow-hidden border border-[#2c3849] bg-[#06090e]">
      <svg
        viewBox="0 0 640 128"
        preserveAspectRatio="xMidYMid meet"
        className="block h-auto w-full max-w-full"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`${uid}_steel`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1e2938" />
            <stop offset="100%" stopColor="#0c121b" />
          </linearGradient>
        </defs>
        <rect width="640" height="128" fill={`url(#${uid}_steel)`} />
        <rect x="8" y="8" width="624" height="112" fill="none" stroke="#3c4c63" strokeWidth="1.2" />
        {/* Brass corner rivets */}
        {[
          [18, 18],
          [622, 18],
          [18, 110],
          [622, 110],
        ].map(([cx, cy], idx) => (
          <circle key={idx} cx={cx} cy={cy} r="3" fill="#c98d3a" stroke="#f7dfad" strokeWidth="0.6" />
        ))}

        {/* Left: Ferric C-60 Cassette Window */}
        <g transform="translate(32, 22)">
          <rect x="0" y="0" width="236" height="84" rx="3" fill="#10151d" stroke="#5b6f8a" strokeWidth="1.3" />
          <rect x="14" y="10" width="208" height="20" fill={stage === 2 ? '#23190c' : '#1b2b34'} stroke="#d99b43" strokeOpacity="0.65" />
          <text x="118" y="23" textAnchor="middle" fill="#f7dfad" fontSize="8.5" letterSpacing="1.6" fontFamily="IBM Plex Mono, monospace">
            {stage === 2 ? 'TAPE A · REWIND 1920' : 'DANIEL · C-60 CASSETTE'}
          </text>
          {/* Viewing window + twin reels */}
          <rect x="44" y="38" width="148" height="32" rx="2" fill="#070a0f" stroke="#475870" />
          <circle cx="76" cy="54" r="12" fill="#1a222d" stroke="#d99b43" strokeWidth="1.4" />
          <circle cx="76" cy="54" r="4.5" fill="#070a0f" stroke="#f7dfad" strokeWidth="1" />
          <circle cx="160" cy="54" r="12" fill="#1a222d" stroke="#7cc2be" strokeWidth="1.4" />
          <circle cx="160" cy="54" r="4.5" fill="#070a0f" stroke="#c9f6f2" strokeWidth="1" />
          <rect x="96" y="47" width="44" height="14" fill="#111822" stroke="#36465b" />
          <line x1="88" y1="54" x2="148" y2="54" stroke="#9e6d30" strokeWidth="2.5" strokeOpacity="0.7" />
        </g>

        {/* Right: 4-Digit Brass Mechanical Tumbler Drum Bank */}
        <g transform="translate(296, 20)">
          <text x="0" y="11" fill="#8ea1b8" fontSize="8.5" letterSpacing="1.8" fontFamily="IBM Plex Mono, monospace">
            {stage === 2 ? 'STAGE 01 LOCKED: 1953 · ALIGN REWIND YEAR' : 'STEEL LATCH CIPHER · 4-TUMBLER WELL'}
          </text>
          {digits.map((ch, idx) => (
            <g key={idx} transform={`translate(${idx * 74}, 20)`}>
              <rect
                x="0"
                y="0"
                width="62"
                height="68"
                rx="2"
                fill="#070a0f"
                stroke={ch !== '·' ? '#eab867' : '#334257'}
                strokeWidth="1.5"
              />
              {/* Knurling tick edges */}
              {[12, 24, 36, 48].map((kx) => (
                <g key={kx} stroke="#785c34" strokeWidth="1">
                  <line x1={kx} y1="3" x2={kx} y2="8" />
                  <line x1={kx} y1="60" x2={kx} y2="65" />
                </g>
              ))}
              <text
                x="31"
                y="43"
                textAnchor="middle"
                fill={ch !== '·' ? '#f7dfad' : '#4a5a6e'}
                fontSize="26"
                fontWeight="700"
                fontFamily="IBM Plex Mono, monospace"
              >
                {ch}
              </text>
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

/* ========================= MECHANICAL PADLOCK SHACKLE SVG ========================= */
function MechanicalShackleSvg({
  stage,
  isArchivist,
  lockSymbols,
  lockIdx,
}: {
  stage: number;
  isArchivist: boolean;
  lockSymbols: string[];
  lockIdx: [number, number, number];
}) {
  const isStage2 = stage === 2;
  return (
    <div className="w-full max-w-full overflow-hidden border border-[#2c3849] bg-[#06090e]">
      <svg
        viewBox="0 0 640 112"
        preserveAspectRatio="xMidYMid meet"
        className="block h-auto w-full max-w-full"
        aria-hidden="true"
      >
        <rect width="640" height="112" fill="#080d14" />
        {/* Padlock Shackle Left/Center: seated closed in Stage 1, pivoted open in Stage 2 */}
        <g transform="translate(46, 12)">
          <path
            d={
              isStage2
                ? 'M18,54 L18,24 C18,6 66,6 66,24 L66,34'
                : 'M18,54 L18,24 C18,6 66,6 66,24 L66,54'
            }
            fill="none"
            stroke={isStage2 ? '#8ed9b0' : '#9fb0c2'}
            strokeWidth="8"
            strokeLinecap="round"
          />
          <rect x="6" y="48" width="72" height="42" rx="3" fill="#222d3d" stroke="#d99b43" strokeWidth="1.6" />
          <rect x="14" y="56" width="56" height="26" fill="#0c1118" stroke="#5b4930" />
          <text x="42" y="73" textAnchor="middle" fill={isStage2 ? '#8ed9b0' : '#eab867'} fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
            {isStage2 ? 'OPEN' : 'LOCKED'}
          </text>
        </g>

        {/* Center/Right: Live Drum Window & Archivist Coupling Linkage */}
        <g transform="translate(158, 16)">
          <text x="0" y="10" fill="#8ea1b8" fontSize="8.5" letterSpacing="1.6" fontFamily="IBM Plex Mono, monospace">
            {isStage2
              ? 'INNER MORTISE BOLT · REVERSE RECURRENCE (2019 → 1986 → 1953)'
              : 'SHED TIMBER LATCH · ERA CYLINDERS (1953 · 1986 · 2019)'}
          </text>
          {lockIdx.map((sym, idx) => (
            <g key={idx} transform={`translate(${idx * 150}, 20)`}>
              <rect x="0" y="0" width="122" height="48" rx="2" fill="#0d141f" stroke="#4b5e78" strokeWidth="1.2" />
              <text x="12" y="16" fill="#6f8299" fontSize="8" fontFamily="IBM Plex Mono, monospace">
                0{idx + 1}
              </text>
              <text x="61" y="34" textAnchor="middle" fill="#f7dfad" fontSize="22">
                {lockSymbols[sym % lockSymbols.length]}
              </text>
            </g>
          ))}
          {isArchivist && stage === 1 && (
            <g>
              <path
                d="M61,68 L61,78 L361,78 L361,68"
                fill="none"
                stroke="#eab867"
                strokeDasharray="4 3"
                strokeWidth="1.4"
              />
              <rect x="150" y="70" width="122" height="14" fill="#141009" stroke="#eab867" strokeWidth="0.9" />
              <text x="211" y="80" textAnchor="middle" fill="#f7dfad" fontSize="7.5" fontFamily="IBM Plex Mono, monospace">
                COUPLED GEAR: D1 → D3
              </text>
            </g>
          )}
        </g>
      </svg>
    </div>
  );
}

/* ========================= TUNNEL LOCKER & DISPATCH BOX SVG ========================= */
function ServiceLockerPropSvg({
  stage,
  code,
  isArchivist,
}: {
  stage: number;
  code: string;
  isArchivist: boolean;
}) {
  const isBox = stage === 2;
  const slots = isBox ? [0, 1, 2, 3] : [0, 1, 2];
  return (
    <div className="w-full max-w-full overflow-hidden border border-[#2c3849] bg-[#06090e]">
      <svg
        viewBox="0 0 640 124"
        preserveAspectRatio="xMidYMid meet"
        className="block h-auto w-full max-w-full"
        aria-hidden="true"
      >
        <rect width="640" height="124" fill={isBox ? '#110d08' : '#091116'} />
        <rect
          x="10"
          y="10"
          width="620"
          height="104"
          fill={isBox ? '#1a140c' : '#101d24'}
          stroke={isBox ? '#d99b43' : '#4a707d'}
          strokeWidth="1.4"
        />

        {!isBox ? (
          /* Stage 1: Olive-Steel Tunnel Service Locker #04 */
          <g transform="translate(26, 20)">
            <rect x="0" y="0" width="166" height="84" fill="#172830" stroke="#6aa0a8" strokeWidth="1.3" />
            <text x="12" y="18" fill="#a8dadc" fontSize="9" letterSpacing="1.6" fontFamily="IBM Plex Mono, monospace">
              SERVICE LOCKER #04
            </text>
            {[30, 42, 54, 66].map((ly) => (
              <rect key={ly} x="14" y={ly} width="98" height="5" fill="#091318" stroke="#3c626b" strokeWidth="0.7" />
            ))}
            {/* Brass handle latch */}
            <rect x="132" y="28" width="16" height="36" rx="2" fill="#2b3f47" stroke="#eab867" strokeWidth="1.2" />
            <circle cx="140" cy="40" r="3" fill="#eab867" />
          </g>
        ) : (
          /* Stage 2: Voss's Sealed Brass Dispatch Box */
          <g transform="translate(26, 20)">
            <rect x="0" y="0" width="166" height="84" rx="3" fill="#261c10" stroke="#eab867" strokeWidth="1.6" />
            <rect x="12" y="10" width="142" height="22" fill="#140e08" stroke="#c98d3a" />
            <text x="83" y="24" textAnchor="middle" fill="#f7dfad" fontSize="8" letterSpacing="1.2" fontFamily="IBM Plex Mono, monospace">
              {isArchivist ? 'WARDEN CHECKSUM' : 'VOSS · DISPATCH SEAL'}
            </text>
            {/* Brass keyhole escutcheon & corner brackets */}
            <circle cx="83" cy="58" r="14" fill="#120d07" stroke="#eab867" strokeWidth="1.4" />
            <circle cx="83" cy="54" r="3.5" fill="#f7dfad" />
            <polygon points="81,56 85,56 86,65 80,65" fill="#f7dfad" />
          </g>
        )}

        {/* Right: Live Dial Tumbler Plate */}
        <g transform="translate(222, 22)">
          <text x="0" y="11" fill="#8ea1b8" fontSize="8.5" letterSpacing="1.8" fontFamily="IBM Plex Mono, monospace">
            {isBox ? '4-DIGIT DISPATCH SEAL TUMBLERS' : '3-DIGIT COMBINATION ESCUTCHEON'}
          </text>
          <g transform="translate(0, 22)">
            {slots.map((i) => {
              const ch = code[i] ?? '·';
              return (
                <g key={i} transform={`translate(${i * 78}, 0)`}>
                  <rect
                    x="0"
                    y="0"
                    width="64"
                    height="56"
                    fill="#070a0f"
                    stroke={ch !== '·' ? (isBox ? '#eab867' : '#7cc2be') : '#2c3b4c'}
                    strokeWidth="1.5"
                  />
                  <text
                    x="32"
                    y="38"
                    textAnchor="middle"
                    fill={ch !== '·' ? '#f7dfad' : '#4a5a6e'}
                    fontSize="24"
                    fontWeight="700"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {ch}
                  </text>
                </g>
              );
            })}
          </g>
        </g>
      </svg>
    </div>
  );
}

/* ========================= CLINICAL VAULT X-RAY & TRAY SVG ========================= */
function ClinicalVaultBoardSvg({
  stage,
  pickedFacts,
  subIntake,
  subOrigin,
  subIdentity,
  isArchivist,
}: {
  stage: number;
  pickedFacts: string[];
  subIntake: string;
  subOrigin: string;
  subIdentity: string;
  isArchivist: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const hasResin = pickedFacts.includes('f_resin');
  const hasTape = pickedFacts.includes('f_tape');
  const hasFreq = pickedFacts.includes('f_freq');
  const hasStamp = pickedFacts.includes('f_stamp');
  const hasSwab = pickedFacts.includes('f_swab');

  const identityLabel =
    subIdentity === 'daniel'
      ? 'DANIEL LIND'
      : subIdentity === 'emil'
      ? 'EMIL VANCE'
      : subIdentity === 'voss'
      ? 'YOUNG H. VOSS'
      : 'UNASSIGNED';

  return (
    <div className="w-full max-w-full overflow-hidden border border-[#2c444d] bg-[#060d10]">
      <svg
        viewBox="0 0 640 218"
        preserveAspectRatio="xMidYMid meet"
        className="block h-auto w-full max-w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id={`${uid}_xrayGlow`} cx="50%" cy="50%" r="62%">
            <stop offset="0%" stopColor="#9cf2f7" stopOpacity="0.92" />
            <stop offset="65%" stopColor="#357d8a" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#163c45" stopOpacity="0.95" />
          </radialGradient>
          <linearGradient id={`${uid}_traySteel`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#263840" />
            <stop offset="100%" stopColor="#121e24" />
          </linearGradient>
        </defs>

        {/* Backing infirmary bench surface */}
        <rect width="640" height="218" fill="#071014" />
        <line x1="0" y1="26" x2="640" y2="26" stroke="#1b323a" strokeWidth="1" />
        <text x="14" y="17" fill="#7cc2be" fontSize="9.5" letterSpacing="2" fontFamily="IBM Plex Mono, monospace">
          BLACKWOOD INFIRMARY · CLINIC VAULT B · FOLDER #33
        </text>
        <text x="626" y="17" textAnchor="end" fill="#eab867" fontSize="9.5" letterSpacing="1.6" fontFamily="IBM Plex Mono, monospace">
          {stage === 1 ? `${pickedFacts.length} FLAGGED` : 'STAGE 02 · SIGN-OFF'}
        </text>

        {/* LEFT HALF: Backlit Dental X-Ray Radiograph Lightbox */}
        <g transform="translate(14, 34)">
          <rect x="0" y="0" width="294" height="172" rx="3" fill="#15262c" stroke="#4f8991" strokeWidth="1.5" />
          <rect x="10" y="10" width="274" height="152" fill={`url(#${uid}_xrayGlow)`} />
          {/* Mounted dark radiograph film plate */}
          <rect x="20" y="18" width="254" height="136" fill="#091b22" fillOpacity="0.93" stroke="#5bb3bc" strokeOpacity="0.6" />
          {/* Spring brass film clips */}
          <rect x="64" y="11" width="18" height="10" fill="#c98d3a" stroke="#f7dfad" strokeWidth="0.8" />
          <rect x="212" y="11" width="18" height="10" fill="#c98d3a" stroke="#f7dfad" strokeWidth="0.8" />
          {/* Mandible & trabecular jaw silhouette */}
          <path
            d="M36 74 Q147 52 258 74 Q246 130 147 136 Q48 130 36 74 Z"
            fill="#2b6e78"
            fillOpacity="0.24"
            stroke="#82dde3"
            strokeOpacity="0.4"
          />
          <path d="M52 108 Q147 124 242 108" fill="none" stroke="#82dde3" strokeOpacity="0.28" strokeDasharray="3 3" />
          {/* Lower teeth & roots (#17–#22); Molar #19 holds 1979 composite resin */}
          {[62, 92, 124, 158, 192, 224].map((tx, idx) => {
            const isMolar19 = idx === 2;
            const crownW = idx <= 3 ? 12 : 9;
            const lit = isMolar19 && hasResin;
            return (
              <g key={tx}>
                <path
                  d={`M${tx - crownW},70 Q${tx},65 ${tx + crownW},70 L${tx + crownW - 2},92 L${tx + 5},120 L${tx},102 L${tx - 5},120 L${tx - crownW + 2},92 Z`}
                  fill={lit ? '#c2f7fa' : '#73cbd4'}
                  fillOpacity={lit ? 0.9 : 0.52}
                  stroke={lit ? '#ffffff' : '#8ce5ea'}
                  strokeOpacity={lit ? 0.9 : 0.35}
                />
                {isMolar19 && (
                  <>
                    {/* Radiopaque 1979 polymer resin restoration wedge */}
                    <polygon
                      points={`${tx - 6},72 ${tx + 7},72 ${tx + 4},83 ${tx - 5},83`}
                      fill={lit ? '#ffe8a8' : '#e6f9fa'}
                      stroke={lit ? '#d99b43' : '#ffffff'}
                      strokeWidth={lit ? 1.4 : 0.8}
                    />
                    <circle
                      cx={tx}
                      cy="78"
                      r={lit ? 19 : 15}
                      fill="none"
                      stroke={lit ? '#eab867' : '#8ce5ea'}
                      strokeOpacity={lit ? 0.95 : 0.45}
                      strokeDasharray="3 2"
                      strokeWidth={lit ? 1.8 : 1.1}
                    />
                    <line x1={tx + 17} y1="68" x2={tx + 34} y2="52" stroke={lit ? '#eab867' : '#8ce5ea'} strokeOpacity="0.8" />
                    <text
                      x={tx + 37}
                      y="54"
                      fill={lit ? '#ffe29e' : '#9ee0d8'}
                      fontSize="8.5"
                      fontFamily="IBM Plex Mono, monospace"
                    >
                      #19 · 1979 RESIN
                    </text>
                  </>
                )}
              </g>
            );
          })}
          <text x="30" y="34" fill="#9de8eb" fontSize="8" fontFamily="IBM Plex Mono, monospace" opacity="0.8">
            PLATE #33-D · L. MANDIBLE
          </text>
          <text x="264" y="146" textAnchor="end" fill="#9de8eb" fontSize="8" fontFamily="IBM Plex Mono, monospace" opacity="0.8">
            NOV 08 1953
          </text>
        </g>

        {/* RIGHT HALF: Stage 1 Enamel Evidence Tray OR Stage 2 Infirmary Sign-Off Routing Card */}
        {stage === 1 ? (
          <g transform="translate(322, 34)">
            <rect x="0" y="0" width="304" height="172" rx="3" fill={`url(#${uid}_traySteel)`} stroke="#365460" strokeWidth="1.4" />
            <rect x="8" y="8" width="288" height="156" rx="2" fill="#091216" stroke="#243c46" />
            <text x="18" y="24" fill="#89a6b2" fontSize="8.5" letterSpacing="1.6" fontFamily="IBM Plex Mono, monospace">
              CONFISCATED PROPERTY TRAY
            </text>

            {/* Artifact 1: 1985 W. Germany C-60 Cassette Shell */}
            <g transform="translate(18, 34)">
              <rect
                x="0"
                y="0"
                width="126"
                height="52"
                fill={hasTape ? '#1d160b' : '#0f181f'}
                stroke={hasTape ? '#eab867' : '#314454'}
                strokeWidth={hasTape ? 1.6 : 1}
              />
              <rect x="14" y="9" width="98" height="24" rx="2" fill="#25323f" stroke="#536b80" />
              <circle cx="44" cy="21" r="6" fill="#090d12" stroke="#d99b43" strokeWidth="1.2" />
              <circle cx="82" cy="21" r="6" fill="#090d12" stroke="#d99b43" strokeWidth="1.2" />
              <rect x="53" y="17" width="20" height="8" fill="#0c1218" />
              <text x="63" y="45" textAnchor="middle" fill={hasTape ? '#f7dfad' : '#8fa2b2'} fontSize="8" fontFamily="IBM Plex Mono, monospace">
                1985 W.GER C-60
              </text>
            </g>

            {/* Artifact 2: Scribbled 86.6 FM Frequency Slip */}
            <g transform="translate(158, 34)">
              <rect
                x="0"
                y="0"
                width="128"
                height="52"
                fill={hasFreq ? '#102426' : '#0f181f'}
                stroke={hasFreq ? '#7cd1cc' : '#314454'}
                strokeWidth={hasFreq ? 1.6 : 1}
              />
              <polyline
                points="14,22 30,22 38,12 46,29 54,15 62,22 114,22"
                fill="none"
                stroke={hasFreq ? '#9cf2f7' : '#5f8b94'}
                strokeWidth="1.5"
              />
              <text x="64" y="44" textAnchor="middle" fill={hasFreq ? '#c9f6f2' : '#8fa2b2'} fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                RECITED: 86.6 FM
              </text>
            </g>

            {/* Artifact 3: Intake Stamp Card (NOV 8, 1953) */}
            <g transform="translate(18, 98)">
              <rect
                x="0"
                y="0"
                width={isArchivist ? 168 : 268}
                height="54"
                fill={hasStamp ? '#1e160d' : '#10181f'}
                stroke={hasStamp ? '#eab867' : '#314454'}
                strokeWidth={hasStamp ? 1.6 : 1}
              />
              <rect
                x="10"
                y="10"
                width="84"
                height="24"
                fill="none"
                stroke={hasStamp ? '#f29688' : '#7b544c'}
                strokeDasharray="2 1"
                strokeWidth="1.3"
              />
              <text x="52" y="25" textAnchor="middle" fill={hasStamp ? '#f29688' : '#a3756c'} fontSize="8" fontWeight="700" fontFamily="IBM Plex Mono, monospace">
                NOV 8 · 1953
              </text>
              <text
                x={isArchivist ? 104 : 110}
                y="21"
                fill={hasStamp ? '#f7dfad' : '#9fb0c2'}
                fontSize="8.5"
                fontFamily="IBM Plex Mono, monospace"
              >
                INTAKE STAMP
              </text>
              <text
                x={isArchivist ? 104 : 110}
                y="34"
                fill="#7b8a9b"
                fontSize="8"
                fontFamily="IBM Plex Mono, monospace"
              >
                {isArchivist ? 'WARD 04' : 'CO. HOSPITAL · WARD 04'}
              </text>
            </g>

            {/* Artifact 4 (Archivist only): 1984 Alcohol Head-Cleaner Foil Packet */}
            {isArchivist && (
              <g transform="translate(196, 98)">
                <rect
                  x="0"
                  y="0"
                  width="90"
                  height="54"
                  fill={hasSwab ? '#17222b' : '#0f181f'}
                  stroke={hasSwab ? '#7cd1cc' : '#314454'}
                  strokeWidth={hasSwab ? 1.6 : 1}
                />
                <rect x="18" y="8" width="54" height="24" fill="#3a4c5e" stroke="#9fb0c2" strokeWidth="0.9" />
                <text x="45" y="23" textAnchor="middle" fill="#e6eaef" fontSize="7.5" fontFamily="IBM Plex Mono, monospace">
                  FOIL · 84
                </text>
                <text x="45" y="45" textAnchor="middle" fill={hasSwab ? '#9ee0d8' : '#8fa2b2'} fontSize="7.5" fontFamily="IBM Plex Mono, monospace">
                  HEAD SWAB
                </text>
              </g>
            )}
          </g>
        ) : (
          <g transform="translate(322, 34)">
            <rect x="0" y="0" width="304" height="172" rx="3" fill="#181510" stroke="#c98d3a" strokeWidth="1.5" />
            <rect x="10" y="10" width="284" height="152" fill="#0d1117" stroke="#3c3222" />
            <text x="20" y="28" fill="#eab867" fontSize="9" letterSpacing="1.6" fontFamily="IBM Plex Mono, monospace">
              WARD 04 · RELEASE CERTIFICATION
            </text>
            <line x1="20" y1="36" x2="284" y2="36" stroke="#3c3222" />
            {[
              { label: 'ADMITTED', val: subIntake || '----', ok: subIntake === '1953', y: 60 },
              { label: 'ORIGIN YEAR', val: subOrigin || '----', ok: subOrigin === '1986', y: 94 },
              { label: 'IDENTITY', val: identityLabel, ok: subIdentity === 'daniel', y: 128 },
            ].map((row) => (
              <g key={row.label}>
                <text x="22" y={row.y} fill="#8998a8" fontSize="8.5" fontFamily="IBM Plex Mono, monospace">
                  {row.label}
                </text>
                <rect
                  x="110"
                  y={row.y - 14}
                  width="172"
                  height="22"
                  fill="#070a0f"
                  stroke={row.val !== '----' && row.val !== 'UNASSIGNED' ? '#d99b43' : '#263242'}
                />
                <text
                  x="196"
                  y={row.y + 1}
                  textAnchor="middle"
                  fill={row.val !== '----' && row.val !== 'UNASSIGNED' ? '#f7dfad' : '#586778'}
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {row.val}
                </text>
              </g>
            ))}
            <text x="20" y="152" fill="#7c8a9b" fontSize="8" fontFamily="IBM Plex Mono, monospace">
              CO-SIGNED: DR. I. LINDQVIST / M. KELLER
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}

/* ========================= ARCHIVAL PORTRAIT PLATE SVG ========================= */
function ArchivalPlateSvg({
  era,
  showCallouts = true,
}: {
  era: 1953 | 1986;
  showCallouts?: boolean;
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `${uid}_plateBg_${era}`;
  const skinLitId = `${uid}_skinLit_${era}`;
  const skinShadId = `${uid}_skinShad_${era}`;
  const vigId = `${uid}_vig_${era}`;
  const grainId = `${uid}_grain_${era}`;
  const is53 = era === 1953;
  const bgA = is53 ? '#101d22' : '#1d160e';
  const bgB = is53 ? '#060a0d' : '#090705';
  const tone = is53 ? '#72aeb1' : '#d99b43';
  const hi = is53 ? '#c5e6e8' : '#f5dbb0';
  const coatLit = is53 ? '#203640' : '#3a2c1e';
  const coatDark = is53 ? '#111e24' : '#1e160f';
  const hairLit = is53 ? '#283f4a' : '#4a3a29';
  const hairDark = is53 ? '#15232a' : '#261d14';

  return (
    <svg
      viewBox="0 0 640 340"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full block"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="44%" r="62%">
          <stop offset="0%" stopColor={bgA} />
          <stop offset="100%" stopColor={bgB} />
        </radialGradient>
        <linearGradient id={skinLitId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={is53 ? '#71989e' : '#b28e67'} />
          <stop offset="100%" stopColor={is53 ? '#4c6f76' : '#856647'} />
        </linearGradient>
        <linearGradient id={skinShadId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={is53 ? '#46676e' : '#7b5f42'} />
          <stop offset="100%" stopColor={is53 ? '#2a4248' : '#533f2b'} />
        </linearGradient>
        <radialGradient id={vigId} cx="50%" cy="48%" r="58%">
          <stop offset="55%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#020305" stopOpacity="0.62" />
        </radialGradient>
        <pattern id={grainId} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect x="1" y="2" width="1" height="1" fill={hi} fillOpacity="0.45" />
          <rect x="6" y="1" width="1" height="1" fill={tone} fillOpacity="0.35" />
          <rect x="9" y="5" width="1" height="1" fill={hi} fillOpacity="0.3" />
          <rect x="3" y="8" width="1" height="1" fill={tone} fillOpacity="0.4" />
          <rect x="10" y="10" width="1" height="1" fill={hi} fillOpacity="0.35" />
        </pattern>
      </defs>

      <rect width="640" height="340" fill={`url(#${gradId})`} />

      {/* Era-authentic darkroom environment behind Maren */}
      {is53 ? (
        <g>
          {/* Tunnel 04 excavation steel truss & cage work-lamp */}
          <g stroke={tone} strokeOpacity="0.22" strokeWidth="1.4" fill="none">
            <line x1="76" y1="22" x2="146" y2="322" />
            <line x1="168" y1="22" x2="112" y2="322" />
            <line x1="68" y1="92" x2="178" y2="92" />
            <line x1="80" y1="176" x2="168" y2="176" />
            <line x1="88" y1="260" x2="160" y2="260" />
          </g>
          {/* Excavation concrete vault portal & incandescent bulb glow on right */}
          <path d="M454 322 L454 148 Q514 82 574 148 L574 322 Z" fill="#0d1b21" stroke={tone} strokeOpacity="0.28" />
          <circle cx="514" cy="132" r="28" fill="#bce6ea" fillOpacity="0.12" />
          <circle cx="514" cy="132" r="7" fill="#d9f4f7" fillOpacity="0.48" />
        </g>
      ) : (
        <g>
          {/* 1986 Archive steel filing cabinets & Venetian blind light slashes */}
          <g stroke={tone} strokeOpacity="0.2" fill="none">
            <rect x="44" y="54" width="136" height="256" fill="#120e0a" fillOpacity="0.45" />
            {[114, 174, 234].map((ry) => (
              <g key={ry}>
                <line x1="44" y1={ry} x2="180" y2={ry} />
                <rect x="98" y={ry - 34} width="28" height="8" strokeOpacity="0.35" />
              </g>
            ))}
            {/* Venetian blind window beams on right */}
            {[96, 126, 156, 186, 216, 246].map((by) => (
              <polygon
                key={by}
                points={`456,${by} 588,${by - 14} 588,${by} 456,${by + 14}`}
                fill={hi}
                fillOpacity="0.06"
                stroke="none"
              />
            ))}
            <rect x="456" y="72" width="132" height="214" />
          </g>
        </g>
      )}

      {/* Subtle crystalline ambient rim rays */}
      <g opacity="0.22">
        <polygon points="0,18 210,18 135,168 0,132" fill={is53 ? '#162f37' : '#2c2013'} />
        <polygon points="640,18 430,18 505,168 640,132" fill={is53 ? '#0f2229' : '#21170d'} />
      </g>

      {/* SCULPTED PORTRAIT BUST — Identical Facial Bone Structure, Clavicle, Scar & Brass Locket */}
      <g>
        {/* Sculpted Hair Silhouette (subtle era styling shift, exact skull lock) */}
        <path
          d={
            is53
              ? 'M264,132 C264,74 288,58 320,58 C352,58 376,74 376,132 L368,184 L272,184 Z'
              : 'M260,136 C260,72 286,56 320,56 C354,56 380,72 380,136 L372,190 L268,190 Z'
          }
          fill={hairDark}
          stroke={tone}
          strokeOpacity="0.4"
          strokeWidth="1.1"
        />
        <path
          d="M274,104 C282,66 312,60 326,64 C308,74 294,88 282,114 Z"
          fill={hairLit}
        />
        {!is53 && (
          <path d="M276,84 Q292,70 310,67" fill="none" stroke="#d8c3a5" strokeOpacity="0.42" strokeWidth="1.4" />
        )}

        {/* Sculpted Face Contour (identical proportions across both plates) */}
        <path
          d="M283,106 Q320,86 357,106 L354,152 Q346,174 320,185 Q294,174 286,152 Z"
          fill={`url(#${skinShadId})`}
        />
        {/* Lit left face plane & cheekbone highlight */}
        <path
          d="M283,106 Q304,92 320,92 L320,185 Q294,174 286,152 Z"
          fill={`url(#${skinLitId})`}
        />
        <polygon points="289,136 308,139 302,158 288,150" fill={hi} fillOpacity="0.16" />
        <path
          d="M283,106 Q320,86 357,106 L354,152 Q346,174 320,185 Q294,174 286,152 Z"
          fill="none"
          stroke={hi}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />

        {/* Eyes, Brows, Wire-Rimmed Spectacles & Nose Bridge */}
        <path d="M294,121 Q305,116 314,121" stroke={bgB} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        <path d="M326,121 Q335,116 346,121" stroke={bgB} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        {/* Left-brow micro scar */}
        <line x1="335" y1="114" x2="342" y2="120" stroke={hi} strokeOpacity="0.55" strokeWidth="1.2" />
        {/* Octagonal wire-rimmed spectacles */}
        <polygon points="291,125 315,125 316,138 292,138" fill={hi} fillOpacity="0.09" stroke={hi} strokeOpacity="0.72" strokeWidth="1.2" />
        <polygon points="325,125 349,125 348,138 324,138" fill="#06090e" fillOpacity="0.18" stroke={hi} strokeOpacity="0.72" strokeWidth="1.2" />
        <line x1="315" y1="129" x2="325" y2="129" stroke={hi} strokeOpacity="0.75" strokeWidth="1.1" />
        <ellipse cx="304" cy="131" rx="3.2" ry="2.2" fill={bgB} />
        <ellipse cx="336" cy="131" rx="3.2" ry="2.2" fill={bgB} />
        <circle cx="303" cy="130" r="0.9" fill={hi} />
        <circle cx="335" cy="130" r="0.9" fill={hi} />
        {/* Nose ridge & calm lips */}
        <path d="M320,126 L317,147 L322,150" fill="none" stroke={hi} strokeOpacity="0.38" strokeWidth="1.4" />
        <path d="M310,160 Q320,164 330,160" stroke={bgB} strokeOpacity="0.78" strokeWidth="1.8" fill="none" strokeLinecap="round" />

        {/* Anatomically Modeled Neck, Suprasternal Hollow & Right Clavicle */}
        <path
          d="M300,174 L320,185 L340,174 L350,224 L320,248 L290,224 Z"
          fill={`url(#${skinShadId})`}
        />
        <path
          d="M300,174 L320,185 L320,248 L290,224 Z"
          fill={`url(#${skinLitId})`}
        />
        {/* Neck tendon & collarbone anatomical contour lines */}
        <path d="M304,182 Q314,208 318,220" stroke={bgB} strokeOpacity="0.28" strokeWidth="1.4" fill="none" />
        <path d="M294,214 Q310,206 318,215" stroke={hi} strokeOpacity="0.32" strokeWidth="1.5" fill="none" />
        <path d="M322,215 Q334,205 349,212" stroke={hi} strokeOpacity="0.42" strokeWidth="1.8" fill="none" />

        {/* Winter Wool Coat & Open Lapel Framing the Neck/Clavicle */}
        <polygon points="196,324 234,238 292,208 320,276 282,324" fill={coatLit} stroke={tone} strokeOpacity="0.52" />
        <polygon points="444,324 406,238 348,208 320,276 358,324" fill={coatDark} stroke={tone} strokeOpacity="0.46" />
        <polygon points="282,324 320,276 358,324" fill={is53 ? '#0c161b' : '#16110b'} />
        {/* Sharp folded coat lapels (subtle era collar width variation) */}
        <polygon
          points={is53 ? '284,212 300,204 320,276 288,266' : '278,216 298,204 320,276 286,272'}
          fill={is53 ? '#2c4c58' : '#4b3b28'}
          stroke={hi}
          strokeOpacity="0.24"
        />
        <polygon
          points={is53 ? '356,212 340,204 320,276 352,266' : '362,216 342,204 320,276 354,272'}
          fill={is53 ? '#1a2f38' : '#2d2217'}
          stroke={tone}
          strokeOpacity="0.24"
        />

        {/* FORENSIC INVARIANT 1: Right Clavicle Crescent Scar (healed ridge + suture cross-marks) */}
        <path d="M331,204 Q346,213 333,222" stroke={bgB} strokeOpacity="0.45" strokeWidth="4.4" fill="none" strokeLinecap="round" />
        <path d="M331,204 Q346,213 333,222" stroke={hi} strokeWidth="2.4" fill="none" strokeLinecap="round" />
        <line x1="334" y1="207" x2="339" y2="205" stroke={hi} strokeOpacity="0.85" strokeWidth="1.2" />
        <line x1="337" y1="213" x2="343" y2="213" stroke={hi} strokeOpacity="0.85" strokeWidth="1.2" />
        <line x1="334" y1="218" x2="339" y2="220" stroke={hi} strokeOpacity="0.85" strokeWidth="1.2" />
        {showCallouts && (
          <>
            <circle cx="337" cy="213" r="14" fill="none" stroke={hi} strokeOpacity="0.72" strokeDasharray="2 2" />
            <line x1="351" y1="213" x2="368" y2="213" stroke={hi} strokeOpacity="0.72" />
            <text x="372" y="216" fill={hi} fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              SCAR · MATCH
            </text>
          </>
        )}

        {/* FORENSIC INVARIANT 2: Cracked Diamond-Inlaid Brass Locket on Linked Chain */}
        <path
          d="M298,198 Q320,247 342,198"
          stroke="#e8b45a"
          strokeWidth="1.8"
          fill="none"
          opacity="0.95"
        />
        <path
          d="M298,198 Q320,247 342,198"
          stroke="#fff0c4"
          strokeDasharray="2 2"
          strokeWidth="1"
          fill="none"
          opacity="0.7"
        />
        {/* Bail ring & beveled brass octagonal locket */}
        <circle cx="320" cy="233" r="2.6" fill="none" stroke="#fce8b8" strokeWidth="1.2" />
        <polygon points="320,235 331,248 320,261 309,248" fill="#d99b43" stroke="#fce8b8" strokeWidth="1.4" />
        <polygon points="320,237 328,248 320,259 312,248" fill="#ebb760" />
        {/* Inlaid dark diamond lodestone facet */}
        <polygon points="320,242 325,248 320,254 315,248" fill="#090d14" stroke="#fff3d1" strokeWidth="0.7" />
        <polygon points="320,242 325,248 320,248" fill="#4f6d7a" fillOpacity="0.55" />
        {/* Diagonal hairline crack across brass locket face */}
        <polyline points="322,238 325,246 323,253 326,257" fill="none" stroke="#080a0e" strokeWidth="1.2" strokeLinecap="round" />
        {showCallouts && (
          <>
            <line x1="286" y1="248" x2="306" y2="248" stroke="#fce8b8" strokeOpacity="0.75" />
            <text x="192" y="251" fill="#fce8b8" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
              LOCKET · 1953/86
            </text>
          </>
        )}
      </g>

      {/* Subtle archival film scratch & radial vignette */}
      <line x1={is53 ? 248 : 394} y1="18" x2={is53 ? 245 : 397} y2="322" stroke={hi} strokeOpacity="0.08" />
      <rect x="0" y="18" width="640" height="304" fill={`url(#${vigId})`} />
      <rect x="0" y="18" width="640" height="304" fill={`url(#${grainId})`} opacity="0.14" />

      {/* Silver-gelatin film rebate frame with sprocket perforations */}
      <rect x="0" y="0" width="640" height="18" fill="#05070a" />
      <rect x="0" y="322" width="640" height="18" fill="#05070a" />
      {Array.from({ length: 18 }).map((_, i) => {
        const px = 14 + i * 35;
        return (
          <g key={i}>
            <rect x={px} y="4" width="12" height="9" rx="1.5" fill="#161d26" stroke={tone} strokeOpacity="0.25" strokeWidth="0.6" />
            <rect x={px} y="327" width="12" height="9" rx="1.5" fill="#161d26" stroke={tone} strokeOpacity="0.25" strokeWidth="0.6" />
          </g>
        );
      })}

      {/* Center registration ticks */}
      <g stroke={hi} strokeOpacity="0.4" strokeWidth="1">
        <line x1="320" y1="18" x2="320" y2="30" />
        <line x1="320" y1="310" x2="320" y2="322" />
        <line x1="16" y1="170" x2="28" y2="170" />
        <line x1="612" y1="170" x2="624" y2="170" />
      </g>

      <text
        x="22"
        y="314"
        fill={tone}
        fontSize="8.8"
        fontFamily="IBM Plex Mono, monospace"
        opacity="0.82"
      >
        {is53
          ? 'NEG #53-1108 · ILFORD FP3 · TRIPOD B'
          : 'EVID #86-0412 · KODAK TRI-X · FILE 1953-B'}
      </text>
    </svg>
  );
}
