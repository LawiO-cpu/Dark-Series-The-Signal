import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ARCADE_BADGES,
  ARCADE_CABINET_META,
  CABINET_09_SYMBOLS,
  CABINET_09_SYMBOL_THRESHOLD,
} from '../../data/world';
import { ARCADE_MYSTERY_SECRETS } from '../../data/benchmarkEnrichments';
import orbitArcadeLobby from '../../assets/images/orbit_arcade_lobby.webp';
import type { ArcadeGameId, ArcadeStats } from '../../types/game';
import { formatScore } from '../../state/gameReducer';
import {
  createArcadeEngine,
  type ArcadeAnomalyEvent,
  type ArcadeEngineInstance,
  type ArcadeHudSnapshot,
  type ArcadeInputState,
} from './arcadeEngines';
import { soundEngine } from '../../audio/soundEngine';
import { trackArcadeEvent } from '../../telemetry/telemetryClient';
import { useGamepad } from '../../hooks/useGamepad';
import {
  ArcadeCabinetCard,
  FlagshipMazeCabinet,
  UnpluggedCabinet09Card,
} from './ArcadeCabinetCard';
import { Cabinet09Modal } from './Cabinet09Modal';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Copy,
  Gamepad2,
  Lock,
  Music,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Share2,
  Trophy,
  Tv,
} from 'lucide-react';
import {
  buildArcadeShareUrl,
  copyArcadeChallengeLink,
  fetchArcadeLeaderboard,
  loadArcadeInitials,
  sanitizeArcadeInitials,
  saveArcadeInitials,
  shareOrDownloadScoreCard,
  submitArcadeLeaderboardScore,
  type ArcadeLeaderboardEntry,
  type ArcadeLeaderboardGameId,
} from './arcadeSocial';
import { ArcadeSocialShareBar } from './ArcadeSocialShareBar';
import { useLanguage } from '../../i18n/LanguageContext';

interface ArcadeScreenProps {
  arcade: ArcadeStats;
  unlockedSecrets?: string[];
  hasCab09Evidence?: boolean;
  playerName: string;
  returnLabel: string;
  initialGame?: ArcadeGameId | null;
  onRecordScore: (gameId: ArcadeGameId, score: number, mazeStage?: number) => void;
  onCaptureCab09Flicker?: () => void;
  onUnlockCabinet09?: () => void;
  onUnlockCab09Evidence?: () => void;
  onObserveArcadeAnomaly?: (anomalyId: 'an_arcade_cab06_hum' | 'an_arcade_cab09_glow' | 'an_arcade_score_2052') => void;
  onOpenShuffleChallenge?: () => void;
  onReturnToStory: () => void;
}

type LobbyTab = 'cabinets' | 'scores' | 'transmissions';
type MedalTier = 'BRONZE' | 'SILVER' | 'GOLD';

interface CabinetRivalConfig {
  bronze: number;
  silver: number;
  gold: number;
  rivalName: string;
  rivalScore: number;
  touchTip: string;
}

const CABINET_RIVALS: Record<ArcadeGameId, CabinetRivalConfig> = {
  maze: {
    bronze: 250,
    silver: 680,
    gold: 1350,
    rivalName: 'P2 · 2019',
    rivalScore: 980,
    touchTip: 'Swipe canvas to move · Tap for Sonar Pulse',
  },
  runner: {
    bronze: 180,
    silver: 460,
    gold: 866,
    rivalName: 'DANIEL.L',
    rivalScore: 620,
    touchTip: 'Tap / swipe up to jump · Swipe down to duck or slam',
  },
  breakout: {
    bronze: 200,
    silver: 480,
    gold: 900,
    rivalName: 'HANNAH.M',
    rivalScore: 410,
    touchTip: 'Drag anywhere on screen to slide · Tap to launch ball',
  },
  pong: {
    bronze: 160,
    silver: 420,
    gold: 780,
    rivalName: 'EMIL.V',
    rivalScore: 360,
    touchTip: 'Drag left or right anywhere on screen to slide paddle',
  },
  snake: {
    bronze: 175,
    silver: 420,
    gold: 800,
    rivalName: 'INSP. VOSS',
    rivalScore: 350,
    touchTip: 'Swipe in any direction to steer (rapid turns queued)',
  },
  fisher: {
    bronze: 195,
    silver: 450,
    gold: 866,
    rivalName: 'MAREN.K',
    rivalScore: 530,
    touchTip: 'Drag left/right gently to hold the warm carrier core',
  },
  defender: {
    bronze: 220,
    silver: 560,
    gold: 1100,
    rivalName: 'A. HALVORSEN',
    rivalScore: 480,
    touchTip: 'Drag anywhere to aim & auto-fire laser turret',
  },
  nullascii: {
    bronze: 160,
    silver: 390,
    gold: 760,
    rivalName: 'OPERATOR',
    rivalScore: 330,
    touchTip: 'Tap the 4 era panels directly to echo the pattern',
  },
  drive: {
    bronze: 180,
    silver: 440,
    gold: 866,
    rivalName: 'DANIEL.L',
    rivalScore: 520,
    touchTip: 'Drag left/right to steer · Tap screen for High-Beam Boost',
  },
};

const MEDAL_STYLE: Record<MedalTier, string> = {
  GOLD: 'border-[#f4cf8b]/70 bg-[#251b09] text-[#f7dfad]',
  SILVER: 'border-[#9fb0c2]/60 bg-[#121a24] text-[#dbe5f0]',
  BRONZE: 'border-[#b97745]/60 bg-[#1d120b] text-[#e0a679]',
};

function getCabinetMedal(id: ArcadeGameId, score: number): MedalTier | null {
  const cfg = CABINET_RIVALS[id];
  if (score >= cfg.gold) return 'GOLD';
  if (score >= cfg.silver) return 'SILVER';
  if (score >= cfg.bronze) return 'BRONZE';
  return null;
}

function getNextTarget(
  id: ArcadeGameId,
  score: number
): { label: string; target: number; isRival: boolean; clearedAll: boolean } {
  const cfg = CABINET_RIVALS[id];
  const steps = [
    { label: 'BRONZE', target: cfg.bronze, isRival: false },
    { label: cfg.rivalName, target: cfg.rivalScore, isRival: true },
    { label: 'SILVER', target: cfg.silver, isRival: false },
    { label: 'GOLD', target: cfg.gold, isRival: false },
  ].sort((a, b) => a.target - b.target);

  for (const st of steps) {
    if (score < st.target) {
      return { ...st, clearedAll: false };
    }
  }
  return { label: 'GOLD MASTERED', target: cfg.gold, isRival: false, clearedAll: true };
}

const CABINET_LIST: { id: ArcadeGameId; num: string }[] = [
  { id: 'runner', num: '01' },
  { id: 'breakout', num: '02' },
  { id: 'pong', num: '03' },
  { id: 'snake', num: '04' },
  { id: 'fisher', num: '05' },
  { id: 'defender', num: '07' },
  { id: 'nullascii', num: '08' },
];

const ALL_SWITCHABLE_CABINETS: { id: ArcadeGameId; num: string }[] = [
  { id: 'maze', num: '00' },
  ...CABINET_LIST,
];

const DRAG_CABINETS = new Set<ArcadeGameId>(['breakout', 'pong', 'defender', 'fisher', 'drive']);
const SWIPE_CABINETS = new Set<ArcadeGameId>(['maze', 'snake', 'runner']);

const ARCADE_LORE_LOGS: {
  id: string;
  code: string;
  title: string;
  requirement: string;
  check: (a: ArcadeStats, total: number) => boolean;
  body: string;
}[] = [
  {
    id: 'lore_coin',
    code: 'ORB-01 · NOV 06, 1986 · 23:18',
    title: 'Hannah’s Coin Counter Receipt',
    requirement: 'Play any Orbit Arcade cabinet once',
    check: (a) => a.gamesPlayed >= 1,
    body: 'Daniel swapped a folded dollar bill for three brass tokens, then left the third sitting on the Blackwood cabinet bezel. He told Hannah: "If I don’t come back for it, leave it warm."',
  },
  {
    id: 'lore_p2',
    code: 'ORB-02 · CARRIER BLEED 86.6 FM',
    title: 'The High Score That Predated Delivery',
    requirement: 'Score 300+ on any single cabinet',
    check: (a) => Object.values(a.scores).some((s) => s >= 300),
    body: 'Technician notes taped inside the service hatch confirm the EPROM already held a top entry labeled "P2 · 2019" the morning the cabinet was uncrated in September 1985.',
  },
  {
    id: 'lore_maze',
    code: 'ORB-03 · IRON VEIN ECHO',
    title: 'Blackwood Maze Map Overlay',
    requirement: 'Reach Stage 2 in Blackwood Maze',
    check: (a) => a.mazeMaxStage >= 2,
    body: 'Laid over the 1953 county excavation survey, the branching corridors inside the Blackwood cabinet match the sealed concrete spur beneath Substation Vault B.',
  },
  {
    id: 'lore_relay',
    code: 'ORB-04 · 02:12 · UNSEALED',
    title: 'Hidden Attract-Mode Broadcast',
    requirement: 'Reach 1,000+ total Arcade score',
    check: (_a, total) => total >= 1000,
    body: 'Between 02:11 and 02:13 every November 7, all eight monitors sync to a single amber line reading: "GRIEF IS A STANDING WAVE. DO NOT CLOSE THE SWITCH."',
  },
];

interface RunBanner {
  id: number;
  tone: 'amber' | 'teal';
  label: string;
  detail?: string;
}

export function ArcadeScreen({
  arcade,
  unlockedSecrets = [],
  hasCab09Evidence = false,
  playerName,
  returnLabel,
  initialGame = null,
  onRecordScore,
  onCaptureCab09Flicker,
  onUnlockCabinet09,
  onUnlockCab09Evidence,
  onObserveArcadeAnomaly,
  onOpenShuffleChallenge,
  onReturnToStory,
}: ArcadeScreenProps) {
  const { locale } = useLanguage();
  const [lobbyTab, setLobbyTab] = useState<LobbyTab>('cabinets');
  const [idleAnomaly, setIdleAnomaly] = useState<{
    id: 'an_arcade_cab06_hum' | 'an_arcade_cab09_glow' | 'an_arcade_score_2052';
    tag: string;
    text: string;
    logged?: boolean;
  } | null>(null);
  const [filter, setFilter] = useState<'all' | 'quick' | 'relax' | 'challenge' | 'ascii'>('all');
  const [activeGame, setActiveGame] = useState<ArcadeGameId | null>(initialGame);
  const initialOpenTrackedRef = useRef(false);
  useEffect(() => {
    if (initialGame && !initialOpenTrackedRef.current) {
      initialOpenTrackedRef.current = true;
      trackArcadeEvent({ kind: 'cabinet_open', gameId: initialGame });
    }
  }, [initialGame]);
  const [running, setRunning] = useState(false);
  const [paused, setPaused] = useState(false);

  const { axesRef: arcadeGamepadAxesRef } = useGamepad({
    enabled: Boolean(activeGame),
    onAction: (action) => {
      if (!activeGame) return;
      if (action === 'confirm' && running && !paused) {
        inputRef.current.action = true;
        window.setTimeout(() => {
          inputRef.current.action = false;
        }, 120);
      } else if (action === 'pause' && running) {
        setPaused((p) => !p);
      } else if (action === 'back') {
        if (running) setPaused((p) => !p);
        else onReturnToStory();
      }
    },
  });
  const [coinInserting, setCoinInserting] = useState(false);
  const [coinSeq, setCoinSeq] = useState(0);
  const [showCab09Modal, setShowCab09Modal] = useState(false);
  const [resumeCountdown, setResumeCountdown] = useState<number | null>(null);
  const [crtOn, setCrtOn] = useState(true);
  const [synthOn, setSynthOn] = useState(true);
  const [showDesktopPad, setShowDesktopPad] = useState(false);
  const [shakePx, setShakePx] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [scoreFlash, setScoreFlash] = useState(false);
  const [runBanner, setRunBanner] = useState<RunBanner | null>(null);
  const [sessionAnomalies, setSessionAnomalies] = useState<ArcadeAnomalyEvent[]>([]);
  const [initials, setInitials] = useState(() => loadArcadeInitials(playerName));
  const [stickPose, setStickPose] = useState<'neutral' | 'left' | 'right' | 'up' | 'down'>('neutral');
  const [shareStatus, setShareStatus] = useState<string | null>(null);
  const [postState, setPostState] = useState<'idle' | 'posting' | 'posted' | 'error'>('idle');
  const [postMsg, setPostMsg] = useState<string | null>(null);
  const [scoreBoardMode, setScoreBoardMode] = useState<'local' | 'global'>('local');
  const [globalGame, setGlobalGame] = useState<ArcadeLeaderboardGameId>('maze');
  const [globalRows, setGlobalRows] = useState<ArcadeLeaderboardEntry[]>([]);
  const [globalLoading, setGlobalLoading] = useState(false);
  const [globalError, setGlobalError] = useState<string | null>(null);

  const loadGlobalBoard = useCallback(async (gId: ArcadeLeaderboardGameId) => {
    setGlobalLoading(true);
    setGlobalError(null);
    const res = await fetchArcadeLeaderboard(gId, 10);
    setGlobalLoading(false);
    if (res.ok) setGlobalRows(res.entries);
    else setGlobalError('Global board unavailable right now — local scores saved.');
  }, []);

  useEffect(() => {
    if (lobbyTab === 'scores' && scoreBoardMode === 'global') {
      void loadGlobalBoard(globalGame);
    }
  }, [lobbyTab, scoreBoardMode, globalGame, loadGlobalBoard]);

  // Subtle idle lobby-only psychological anomaly (strictly suspended during active cabinet gameplay)
  useEffect(() => {
    if (activeGame || running || showCab09Modal || coinInserting) {
      setIdleAnomaly(null);
      return;
    }
    const pool: {
      id: 'an_arcade_cab06_hum' | 'an_arcade_cab09_glow' | 'an_arcade_score_2052';
      tag: string;
      text: string;
      cue: 'arcade_hum' | 'elec_resonance' | 'clock_2333';
    }[] = [
      {
        id: 'an_arcade_cab06_hum',
        tag: 'CABINET 06 · 86.6 Hz HUM',
        text: 'Between attract-mode chimes, Cabinet 06 vibrates with a warm sub-harmonic drone synced to the town carrier.',
        cue: 'arcade_hum',
      },
      {
        id: 'an_arcade_cab09_glow',
        tag: 'UNPLUGGED CABINET 09 · FLICKER',
        text: 'In the far alcove, Cabinet 09’s power lead sits coiled on the floor—yet its CRT briefly paints a single midnight road line.',
        cue: 'elec_resonance',
      },
      {
        id: 'an_arcade_score_2052',
        tag: 'LEADERBOARD · IMPOSSIBLE TIMESTAMP',
        text: 'An idle screen blinks across one refresh frame: “01. OBS — 033033 — 06 NOV 2052 · 23:33”, then restores local initials.',
        cue: 'clock_2333',
      },
    ];
    const t = window.setTimeout(() => {
      if (document.visibilityState === 'hidden') return;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      setIdleAnomaly({ id: pick.id, tag: pick.tag, text: pick.text });
      soundEngine.playPsychologicalLayer(pick.cue, { intensity01: 0.55 });
    }, 32000);
    return () => window.clearTimeout(t);
  }, [activeGame, coinInserting, running, showCab09Modal]);

  const prevScoreRef = useRef(0);
  const lastAnomalySeqRef = useRef(0);
  const passedRivalRef = useRef(false);
  const passedMedalRef = useRef<MedalTier | null>(null);
  const cab09EvidenceSentRef = useRef(hasCab09Evidence);
  const bannerTimerRef = useRef<number | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const coinTimerRef = useRef<number | null>(null);
  const scoreFlashTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);
  const shakeTimer2Ref = useRef<number | null>(null);

  useEffect(() => {
    if (hasCab09Evidence) cab09EvidenceSentRef.current = true;
  }, [hasCab09Evidence]);

  const [hud, setHud] = useState<ArcadeHudSnapshot>({
    score: 0,
    round: 1,
    combo: 1,
    modifier: 'READY',
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArcadeEngineInstance | null>(null);
  const inputRef = useRef<ArcadeInputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    action: false,
    mouseX: null,
    mouseY: null,
  });
  const touchRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    anchorX: number;
    anchorY: number;
    moved: boolean;
    virtualX: number;
    virtualY: number;
    holdingDown: boolean;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    anchorX: 0,
    anchorY: 0,
    moved: false,
    virtualX: 480,
    virtualY: 270,
    holdingDown: false,
  });
  const reportedRef = useRef(false);

  const showBanner = useCallback((tone: 'amber' | 'teal', label: string, detail?: string) => {
    if (bannerTimerRef.current !== null) {
      window.clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = null;
    }
    setRunBanner({ id: Date.now() + Math.random(), tone, label, detail });
    bannerTimerRef.current = window.setTimeout(() => {
      bannerTimerRef.current = null;
      setRunBanner(null);
    }, 2600);
  }, []);

  const clearEffectTimers = useCallback(() => {
    for (const ref of [
      scoreFlashTimerRef,
      shakeTimerRef,
      shakeTimer2Ref,
      bannerTimerRef,
      countdownTimerRef,
      coinTimerRef,
    ]) {
      if (ref.current !== null) {
        window.clearTimeout(ref.current);
        ref.current = null;
      }
    }
    setCoinInserting(false);
  }, []);

  useEffect(() => {
    return () => {
      clearEffectTimers();
      soundEngine.setArcadeSynth(false);
    };
  }, [clearEffectTimers]);

  // Keep analog 1986 arcade synth synced with live cabinet state & combo tempo
  useEffect(() => {
    const playSynth = Boolean(
      activeGame && running && !paused && resumeCountdown === null && synthOn
    );
    soundEngine.setArcadeSynth(playSynth, activeGame ?? undefined, hud.combo);
  }, [activeGame, running, paused, resumeCountdown, synthOn, hud.combo]);

  const resetHeldKeys = useCallback(() => {
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.up = false;
    inputRef.current.down = false;
    inputRef.current.action = false;
  }, []);

  const totalScore = useMemo(
    () => Object.values(arcade.scores).reduce((sum, v) => sum + v, 0),
    [arcade.scores]
  );

  const unlockedLoreCount = useMemo(
    () => ARCADE_LORE_LOGS.filter((l) => l.check(arcade, totalScore)).length,
    [arcade, totalScore]
  );

  const recordMidRunIfNeeded = useCallback(() => {
    if (!activeGame || reportedRef.current) return;
    const mazeStage = activeGame === 'maze' ? Math.max(1, hud.round) : undefined;
    if (hud.score > 0 || (mazeStage !== undefined && mazeStage > 1)) {
      reportedRef.current = true;
      trackArcadeEvent({
        kind: 'cabinet_round',
        gameId: activeGame,
        score: hud.score,
        stage: mazeStage,
      });
      onRecordScore(activeGame, hud.score, mazeStage);
    }
  }, [activeGame, hud.score, hud.round, onRecordScore]);

  const requestResume = useCallback(() => {
    if (!paused) return;
    const reduced = document.documentElement.dataset.reducedMotion === 'true';
    if (reduced) {
      setPaused(false);
      setResumeCountdown(null);
      soundEngine.playArcadeCountdown(true);
      return;
    }
    setPaused(false);
    setResumeCountdown(3);
    soundEngine.playArcadeCountdown(false);
    if (countdownTimerRef.current !== null) window.clearTimeout(countdownTimerRef.current);

    let step = 3;
    const tick = () => {
      step -= 1;
      if (step > 0) {
        setResumeCountdown(step);
        soundEngine.playArcadeCountdown(false);
        countdownTimerRef.current = window.setTimeout(tick, 480);
      } else {
        setResumeCountdown(null);
        soundEngine.playArcadeCountdown(true);
        countdownTimerRef.current = null;
      }
    };
    countdownTimerRef.current = window.setTimeout(tick, 480);
  }, [paused]);

  const togglePause = useCallback(() => {
    if (!running) return;
    if (resumeCountdown !== null) {
      if (countdownTimerRef.current !== null) {
        window.clearTimeout(countdownTimerRef.current);
        countdownTimerRef.current = null;
      }
      setResumeCountdown(null);
      resetHeldKeys();
      setPaused(true);
      return;
    }
    if (paused) {
      requestResume();
    } else {
      resetHeldKeys();
      setPaused(true);
    }
  }, [running, paused, resumeCountdown, requestResume, resetHeldKeys]);

  const openCabinet = useCallback(
    (id: ArcadeGameId) => {
      if (activeGame && activeGame !== id) {
        recordMidRunIfNeeded();
      }
      soundEngine.playClick();
      clearEffectTimers();
      resetHeldKeys();
      prevScoreRef.current = 0;
      lastAnomalySeqRef.current = 0;
      passedRivalRef.current = false;
      passedMedalRef.current = null;
      setRunBanner(null);
      setResumeCountdown(null);
      setScoreFlash(false);
      setShakePx({ x: 0, y: 0 });
      setShareStatus(null);
      setPostState('idle');
      setPostMsg(null);
      setStickPose('neutral');
      setActiveGame(id);
      setRunning(false);
      setPaused(false);
      reportedRef.current = false;
      trackArcadeEvent({ kind: 'cabinet_open', gameId: id });
      const eng = createArcadeEngine(id);
      engineRef.current = eng;
      setHud(eng.getHud());
    },
    [activeGame, recordMidRunIfNeeded, clearEffectTimers, resetHeldKeys]
  );

  const finishCoinAndLaunch = useCallback(
    (gameId: ArcadeGameId) => {
      if (coinTimerRef.current !== null) {
        window.clearTimeout(coinTimerRef.current);
        coinTimerRef.current = null;
      }
      setCoinInserting(false);
      resetHeldKeys();
      inputRef.current.mouseX = null;
      inputRef.current.mouseY = null;
      touchRef.current.virtualX = 480;
      touchRef.current.virtualY = 270;
      prevScoreRef.current = 0;
      lastAnomalySeqRef.current = 0;
      passedRivalRef.current = false;
      passedMedalRef.current = null;
      setRunBanner(null);
      setResumeCountdown(null);
      setScoreFlash(false);
      setShakePx({ x: 0, y: 0 });
      setShareStatus(null);
      setPostState('idle');
      setPostMsg(null);
      setStickPose('neutral');
      const eng = createArcadeEngine(gameId);
      engineRef.current = eng;
      reportedRef.current = false;
      setRunning(true);
      setPaused(false);
      setHud(eng.getHud());
    },
    [resetHeldKeys]
  );

  const startCabinet = useCallback(() => {
    if (!activeGame) return;
    clearEffectTimers();
    soundEngine.playArcadeCoinInsert();
    const reduced =
      document.documentElement.dataset.reducedMotion === 'true' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      finishCoinAndLaunch(activeGame);
      return;
    }
    setRunning(false);
    setPaused(false);
    setCoinSeq((n) => n + 1);
    setCoinInserting(true);
    const targetId = activeGame;
    coinTimerRef.current = window.setTimeout(() => {
      finishCoinAndLaunch(targetId);
    }, 680);
  }, [activeGame, clearEffectTimers, finishCoinAndLaunch]);

  // Sync canvas backing store to devicePixelRatio (capped at 2x)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!activeGame || !canvas || !engineRef.current) return;
    const syncBacking = () => {
      const dpr = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
      const targetW = Math.round(960 * dpr);
      const targetH = Math.round(540 * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (ctx && engineRef.current) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!running && !hud.gameOver && engineRef.current.drawAttract) {
          engineRef.current.drawAttract(ctx, 0.8);
        } else {
          engineRef.current.draw(ctx);
        }
      }
    };
    syncBacking();
    window.addEventListener('resize', syncBacking);
    return () => window.removeEventListener('resize', syncBacking);
  }, [activeGame, running, hud.gameOver]);

  // Live idle attract-mode preview before clicking START (static under reduced motion)
  useEffect(() => {
    if (!activeGame || running || hud.gameOver) return;
    const eng = engineRef.current;
    const canvas = canvasRef.current;
    if (!eng || !canvas) return;
    const reduced = document.documentElement.dataset.reducedMotion === 'true';
    if (reduced || !eng.drawAttract) {
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const dpr = canvas.width / 960;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (eng.drawAttract) eng.drawAttract(ctx, 0.8);
        else eng.draw(ctx);
      }
      return;
    }

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const ctx = canvas.getContext('2d');
      if (ctx && engineRef.current?.drawAttract) {
        const dpr = canvas.width / 960;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        engineRef.current.drawAttract(ctx, (now - start) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [activeGame, running, hud.gameOver]);

  // Main active gameplay requestAnimationFrame loop
  useEffect(() => {
    if (!activeGame || !running || paused || resumeCountdown !== null) return;
    let rafId = 0;
    let last = performance.now();
    let hudTick = 0;

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const eng = engineRef.current;
      const canvas = canvasRef.current;
      if (eng && canvas) {
        const gp = arcadeGamepadAxesRef.current;
        const mergedInput: ArcadeInputState = {
          ...inputRef.current,
          left: inputRef.current.left || gp.x < -0.35,
          right: inputRef.current.right || gp.x > 0.35,
          up: inputRef.current.up || gp.y < -0.35,
          down: inputRef.current.down || gp.y > 0.35,
        };
        eng.update(dt, mergedInput);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const dpr = canvas.width / 960;
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          eng.draw(ctx);
        }
        hudTick += dt;
        const snap = eng.getHud();
        if (hudTick > 0.08 || snap.gameOver) {
          hudTick = 0;
          const reduced = document.documentElement.dataset.reducedMotion === 'true';
          if (snap.score > prevScoreRef.current && prevScoreRef.current >= 0) {
            const delta = snap.score - prevScoreRef.current;
            prevScoreRef.current = snap.score;

            // Check Cabinet rival & medal tier celebrations mid-run
            const cfg = CABINET_RIVALS[activeGame];
            if (!passedRivalRef.current && snap.score >= cfg.rivalScore) {
              passedRivalRef.current = true;
              soundEngine.playArcadeChord([440, 554.37, 659.25, 880]);
              showBanner('amber', `★ PASSED ${cfg.rivalName} (${formatScore(cfg.rivalScore)})`);
            } else {
              const medal = getCabinetMedal(activeGame, snap.score);
              if (medal && medal !== passedMedalRef.current) {
                passedMedalRef.current = medal;
                showBanner('amber', `★ ${medal} MEDAL REACHED`);
              }
            }

            if (!reduced) {
              setScoreFlash(true);
              if (scoreFlashTimerRef.current !== null)
                window.clearTimeout(scoreFlashTimerRef.current);
              scoreFlashTimerRef.current = window.setTimeout(() => {
                scoreFlashTimerRef.current = null;
                setScoreFlash(false);
              }, 140);
              if (delta >= 25) {
                setShakePx({
                  x: (Math.random() - 0.5) * 4,
                  y: (Math.random() - 0.5) * 3,
                });
                if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
                shakeTimerRef.current = window.setTimeout(() => {
                  shakeTimerRef.current = null;
                  setShakePx({ x: 0, y: 0 });
                }, 110);
              }
            }
          } else if (snap.score < prevScoreRef.current) {
            prevScoreRef.current = snap.score;
          }

          // Surface Cabinet 06 86.6 FM anomaly milestones in HUD & session log
          if (snap.anomalyEvent && snap.anomalyEvent.seq > lastAnomalySeqRef.current) {
            lastAnomalySeqRef.current = snap.anomalyEvent.seq;
            const ev = snap.anomalyEvent;
            showBanner('teal', `${ev.code} · +33`, ev.text);
            setSessionAnomalies((prev) =>
              prev.some((a) => a.milestone === ev.milestone) ? prev : [...prev, ev]
            );
          }

          // Surface Cabinet 09 optional hidden narrative evidence once 5 radio fragments or 330+ pts are reached
          if (
            activeGame === 'drive' &&
            !cab09EvidenceSentRef.current &&
            ((snap.driveFragments ?? 0) >= 5 || snap.score >= 330)
          ) {
            cab09EvidenceSentRef.current = true;
            onUnlockCab09Evidence?.();
            showBanner(
              'teal',
              '★ HIDDEN EVIDENCE UNSEALED',
              'River Road Dash-Tape · 02:09 logged to your Case File Evidence Board.'
            );
          }

          setHud(snap);
        }
        if (snap.gameOver && !reportedRef.current) {
          reportedRef.current = true;
          if (document.documentElement.dataset.reducedMotion !== 'true') {
            if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
            if (shakeTimer2Ref.current !== null) window.clearTimeout(shakeTimer2Ref.current);
            setShakePx({ x: 5, y: -4 });
            shakeTimerRef.current = window.setTimeout(() => {
              shakeTimerRef.current = null;
              setShakePx({ x: -3, y: 3 });
            }, 70);
            shakeTimer2Ref.current = window.setTimeout(() => {
              shakeTimer2Ref.current = null;
              setShakePx({ x: 0, y: 0 });
            }, 150);
          }
          setRunning(false);
          if (snap.score > arcade.scores[activeGame]) {
            soundEngine.playArcadeNewBest();
          }
          trackArcadeEvent({
            kind: 'cabinet_round',
            gameId: activeGame,
            score: snap.score,
            stage: snap.gameOver.stageReached,
          });
          onRecordScore(activeGame, snap.score, snap.gameOver.stageReached);
          return;
        }
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [activeGame, running, paused, resumeCountdown, onRecordScore, onUnlockCab09Evidence, showBanner]);

  // Auto-pause active cabinet when browser tab hides or window loses focus
  useEffect(() => {
    if (!activeGame) return;
    const onVisibility = () => {
      if (document.hidden && running && !paused) {
        if (countdownTimerRef.current !== null) {
          window.clearTimeout(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setResumeCountdown(null);
        resetHeldKeys();
        setPaused(true);
      }
    };
    const onBlur = () => {
      resetHeldKeys();
      if (running && !paused) {
        if (countdownTimerRef.current !== null) {
          window.clearTimeout(countdownTimerRef.current);
          countdownTimerRef.current = null;
        }
        setResumeCountdown(null);
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('blur', onBlur);
    };
  }, [activeGame, running, paused, resetHeldKeys]);

  const leaveCabinet = useCallback(() => {
    recordMidRunIfNeeded();
    clearEffectTimers();
    resetHeldKeys();
    soundEngine.setArcadeSynth(false);
    setRunBanner(null);
    setResumeCountdown(null);
    setScoreFlash(false);
    setShakePx({ x: 0, y: 0 });
    setRunning(false);
    setPaused(false);
    setActiveGame(null);
  }, [recordMidRunIfNeeded, clearEffectTimers, resetHeldKeys]);

  // Keyboard bindings while inside a cabinet
  const switchableCabinets = useMemo(
    () =>
      arcade.cabinet09Unlocked
        ? [...ALL_SWITCHABLE_CABINETS, { id: 'drive' as ArcadeGameId, num: '09' }]
        : ALL_SWITCHABLE_CABINETS,
    [arcade.cabinet09Unlocked]
  );

  useEffect(() => {
    if (!activeGame) return;
    const mapKey = (e: KeyboardEvent): 'left' | 'right' | 'up' | 'down' | 'action' | null => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') return 'left';
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') return 'right';
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') return 'up';
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') return 'down';
      if (e.key === ' ' || e.key === 'Enter') return 'action';
      return null;
    };
    const onDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (running) {
          togglePause();
        } else {
          leaveCabinet();
        }
        return;
      }
      if ((e.key === 'p' || e.key === 'P') && running) {
        e.preventDefault();
        togglePause();
        return;
      }
      if (!running || paused) {
        const curIdx = switchableCabinets.findIndex((c) => c.id === activeGame);
        if (curIdx >= 0 && e.key === '[') {
          e.preventDefault();
          const prev = switchableCabinets[(curIdx - 1 + switchableCabinets.length) % switchableCabinets.length];
          openCabinet(prev.id);
          return;
        }
        if (curIdx >= 0 && e.key === ']') {
          e.preventDefault();
          const next = switchableCabinets[(curIdx + 1) % switchableCabinets.length];
          openCabinet(next.id);
          return;
        }
      }
      const mapped = mapKey(e);
      if (!mapped) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (!running && mapped === 'action') {
        startCabinet();
        return;
      }
      inputRef.current[mapped] = true;
      if (running && !paused && resumeCountdown === null) {
        engineRef.current?.onKeyPress(mapped);
      }
    };
    const onUp = (e: KeyboardEvent) => {
      const mapped = mapKey(e);
      if (mapped) inputRef.current[mapped] = false;
    };
    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    return () => {
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
    };
  }, [activeGame, running, paused, resumeCountdown, startCabinet, leaveCabinet, togglePause, switchableCabinets, openCabinet]);

  // Direct canvas touch swipe & relative drag gesture handlers
  const handleCanvasTouchStart = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      if (!activeGame || !running || paused || resumeCountdown !== null) return;
      const t = e.touches[0];
      if (!t) return;
      e.preventDefault();
      const tr = touchRef.current;
      tr.active = true;
      tr.startX = t.clientX;
      tr.startY = t.clientY;
      tr.lastX = t.clientX;
      tr.lastY = t.clientY;
      tr.anchorX = t.clientX;
      tr.anchorY = t.clientY;
      tr.moved = false;
      tr.holdingDown = false;

      if (DRAG_CABINETS.has(activeGame)) {
        if (inputRef.current.mouseX !== null) tr.virtualX = inputRef.current.mouseX;
        if (inputRef.current.mouseY !== null) tr.virtualY = inputRef.current.mouseY;
        if (activeGame === 'defender') {
          inputRef.current.action = true;
        }
      }
    },
    [activeGame, running, paused, resumeCountdown]
  );

  const handleCanvasTouchMove = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      if (!activeGame || !running || paused || resumeCountdown !== null) return;
      const tr = touchRef.current;
      if (!tr.active) return;
      const t = e.touches[0];
      if (!t) return;
      e.preventDefault();

      const rect = e.currentTarget.getBoundingClientRect();
      const scaleX = 960 / Math.max(1, rect.width);
      const scaleY = 540 / Math.max(1, rect.height);

      const totalDist = Math.hypot(t.clientX - tr.startX, t.clientY - tr.startY);
      if (totalDist > 12) tr.moved = true;

      if (DRAG_CABINETS.has(activeGame)) {
        // Relative thumb-drag so player's finger never covers paddle/turret
        const dx = (t.clientX - tr.lastX) * scaleX * 1.25;
        const dy = (t.clientY - tr.lastY) * scaleY * 1.25;
        tr.virtualX = Math.max(0, Math.min(960, tr.virtualX + dx));
        tr.virtualY = Math.max(0, Math.min(540, tr.virtualY + dy));
        inputRef.current.mouseX = tr.virtualX;
        inputRef.current.mouseY = tr.virtualY;
      } else if (SWIPE_CABINETS.has(activeGame)) {
        const sdx = t.clientX - tr.anchorX;
        const sdy = t.clientY - tr.anchorY;
        const threshold = 24;
        if (Math.abs(sdx) >= threshold || Math.abs(sdy) >= threshold) {
          const dir: 'left' | 'right' | 'up' | 'down' =
            Math.abs(sdx) > Math.abs(sdy)
              ? sdx > 0
                ? 'right'
                : 'left'
              : sdy > 0
              ? 'down'
              : 'up';
          engineRef.current?.onKeyPress(dir);
          if (activeGame === 'runner') {
            if (dir === 'down') {
              inputRef.current.down = true;
              tr.holdingDown = true;
            } else if (dir === 'up') {
              inputRef.current.down = false;
              tr.holdingDown = false;
            }
          }
          // Re-anchor for continuous chained swipes without lifting thumb
          tr.anchorX = t.clientX;
          tr.anchorY = t.clientY;
        }
      }

      tr.lastX = t.clientX;
      tr.lastY = t.clientY;
    },
    [activeGame, running, paused, resumeCountdown]
  );

  const handleCanvasTouchEnd = useCallback(
    (e: React.TouchEvent<HTMLCanvasElement>) => {
      const tr = touchRef.current;
      if (!tr.active) return;
      tr.active = false;
      if (tr.holdingDown) {
        inputRef.current.down = false;
        tr.holdingDown = false;
      }
      if (activeGame === 'defender') {
        inputRef.current.action = false;
      }
      if (!activeGame || !running || paused || resumeCountdown !== null) return;

      if (!tr.moved) {
        const rect = e.currentTarget.getBoundingClientRect();
        const cx = ((tr.lastX - rect.left) / Math.max(1, rect.width)) * 960;
        const cy = ((tr.lastY - rect.top) / Math.max(1, rect.height)) * 540;
        if (activeGame === 'runner') {
          engineRef.current?.onKeyPress('up');
        } else if (activeGame === 'maze') {
          engineRef.current?.onKeyPress('action');
        } else {
          engineRef.current?.onCanvasClick(cx, cy);
        }
      }
    },
    [activeGame, running, paused, resumeCountdown]
  );

  const leaderboard = useMemo(() => {
    const label = (playerName || 'YOU').toUpperCase().slice(0, 10);
    return [
      { rank: '01', name: 'P2 · 2019', game: 'BLACKWOOD', score: 2400 },
      { rank: '02', name: 'DANIEL.L', game: 'RUNNER', score: 866 },
      { rank: '03', name: label, game: 'TOTAL', score: totalScore },
      { rank: '04', name: 'MAREN.K', game: 'FISHER', score: 530 },
      { rank: '05', name: 'HANNAH.M', game: 'BREAKOUT', score: 410 },
    ].sort((a, b) => b.score - a.score);
  }, [playerName, totalScore]);

  const foundSymbolSet = useMemo(() => {
    const set = new Set<string>(arcade.cabinet09Symbols ?? []);
    for (const s of CABINET_09_SYMBOLS) {
      if ((arcade.scores[s.gameId] ?? 0) >= CABINET_09_SYMBOL_THRESHOLD) {
        set.add(s.gameId);
      }
    }
    return set;
  }, [arcade.cabinet09Symbols, arcade.scores]);

  const cab09TxCount = useMemo(() => {
    let n = 0;
    if (arcade.cabinet09FlickerCaptured) n += 1;
    if (arcade.gamesPlayed >= 1) n += 1;
    if (totalScore >= 212) n += 1;
    return n;
  }, [arcade.cabinet09FlickerCaptured, arcade.gamesPlayed, totalScore]);

  const earnedMedalsCount = useMemo(
    () => switchableCabinets.filter((c) => Boolean(getCabinetMedal(c.id, arcade.scores[c.id] ?? 0))).length,
    [switchableCabinets, arcade.scores]
  );

  const visibleCabinets = CABINET_LIST.filter((c) => {
    if (filter === 'all') return true;
    return ARCADE_CABINET_META[c.id].tags.includes(filter);
  });

  const showCab09InGrid = filter === 'all' || filter === 'challenge';

  const meta = activeGame ? ARCADE_CABINET_META[activeGame] : null;
  const rivalCfg = activeGame ? CABINET_RIVALS[activeGame] : null;

  const dpadRailStateRef = useRef<{ id: number | null; dir: 'left' | 'right' | 'up' | 'down' | null }>({
    id: null,
    dir: null,
  });

  const bindPad = (k: 'left' | 'right' | 'up' | 'down' | 'action') => ({
    onMouseDown: () => {
      inputRef.current[k] = true;
      if (k !== 'action') setStickPose(k);
      soundEngine.playArcadeClick();
      if (running && !paused && resumeCountdown === null) engineRef.current?.onKeyPress(k);
    },
    onMouseUp: () => {
      inputRef.current[k] = false;
      if (k !== 'action') setStickPose('neutral');
    },
    onMouseLeave: () => {
      inputRef.current[k] = false;
      if (k !== 'action') setStickPose('neutral');
    },
    onTouchStart: (e: React.TouchEvent) => {
      e.preventDefault();
      inputRef.current[k] = true;
      if (k !== 'action') setStickPose(k);
      soundEngine.playArcadeClick();
      if (running && !paused && resumeCountdown === null) engineRef.current?.onKeyPress(k);
    },
    onTouchEnd: () => {
      inputRef.current[k] = false;
      if (k !== 'action') setStickPose('neutral');
    },
    onTouchCancel: () => {
      inputRef.current[k] = false;
      if (k !== 'action') setStickPose('neutral');
    },
  });

  /* ========================= ACTIVE CABINET VIEW (SINGLE-VIEWPORT) ========================= */
  if (activeGame && meta && rivalCfg) {
    const liveBest = Math.max(arcade.scores[activeGame], hud.score);
    const activeMedal = getCabinetMedal(activeGame, liveBest);
    const nextGoal = getNextTarget(activeGame, hud.score);
    const goalPct = nextGoal.clearedAll
      ? 100
      : Math.max(0, Math.min(100, Math.round((hud.score / Math.max(1, nextGoal.target)) * 100)));

    const curSwitchIdx = switchableCabinets.findIndex((c) => c.id === activeGame);
    const prevCab =
      curSwitchIdx >= 0
        ? switchableCabinets[(curSwitchIdx - 1 + switchableCabinets.length) % switchableCabinets.length]
        : null;
    const nextCab =
      curSwitchIdx >= 0
        ? switchableCabinets[(curSwitchIdx + 1) % switchableCabinets.length]
        : null;

    return (
      <div className="mx-auto flex min-h-[calc(100dvh-56px)] max-w-[1440px] flex-col gap-2.5 px-2.5 py-2.5 sm:px-5 sm:py-3 viewport-lock-lg">
        {/* Merged Slim Cabinet Command Bar */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2 border border-[#1f2733] bg-[#0a0f16] px-2.5 py-2 sm:px-4">
          <div className="flex min-w-0 items-center gap-1.5 sm:gap-2.5">
            <button
              type="button"
              onClick={leaveCabinet}
              className="inline-flex shrink-0 items-center gap-1 border border-[#253040] bg-[#0e141d] px-2 py-1 font-mono text-[11px] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f0f4f8] sm:px-2.5"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Cabinets</span>
            </button>
            {prevCab && nextCab && (
              <div className="hidden items-center sm:flex" role="group" aria-label="Switch cabinet">
                <button
                  type="button"
                  onClick={() => openCabinet(prevCab.id)}
                  title={`Previous: ${ARCADE_CABINET_META[prevCab.id].title} ([)`}
                  aria-label={`Previous cabinet: ${ARCADE_CABINET_META[prevCab.id].title}`}
                  className="inline-flex h-7 w-7 items-center justify-center border border-[#253040] bg-[#0b1119] text-[#a9bbd0] hover:border-[#70c7c4] hover:text-[#d6fbf7]"
                >
                  <ArrowLeft className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => openCabinet(nextCab.id)}
                  title={`Next: ${ARCADE_CABINET_META[nextCab.id].title} (])`}
                  aria-label={`Next cabinet: ${ARCADE_CABINET_META[nextCab.id].title}`}
                  className="inline-flex h-7 w-7 items-center justify-center border border-l-0 border-[#253040] bg-[#0b1119] text-[#a9bbd0] hover:border-[#70c7c4] hover:text-[#d6fbf7]"
                >
                  <ArrowRight className="h-3 w-3" />
                </button>
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="hidden shrink-0 font-mono text-[10px] tracking-widest text-[#d99b43] sm:inline">
                  {meta.code}
                </span>
                <strong className="truncate text-sm font-semibold text-[#f0f4f8] sm:text-base">
                  {meta.title}
                </strong>
                {activeMedal && (
                  <span
                    className={`hidden items-center gap-1 border px-1.5 py-0.5 font-mono text-[10px] leading-none sm:inline-flex ${MEDAL_STYLE[activeMedal]}`}
                  >
                    <Award className="h-2.5 w-2.5" />
                    {activeMedal}
                  </span>
                )}
              </div>
              <span className="block truncate font-mono text-[10px] text-[#7c8a9b] sm:hidden">
                {meta.code} · {meta.difficulty}
                {activeMedal ? ` · ${activeMedal}` : ''}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="border border-[#232d3b] bg-[#06090e] px-2 py-0.5 text-right font-mono tabular-nums sm:px-3">
              <span className="block text-[10px] leading-none text-[#7b8a9b]">SCORE</span>
              <strong
                className={`text-sm font-semibold leading-tight transition-colors sm:text-base ${
                  scoreFlash ? 'text-[#f7dfad]' : 'text-[#eab867]'
                }`}
              >
                {formatScore(hud.score)}
              </strong>
            </div>

            <button
              type="button"
              aria-pressed={synthOn}
              onClick={() => setSynthOn((v) => !v)}
              className={`inline-flex h-8 items-center gap-1 border px-2 font-mono text-[10px] transition-colors sm:px-2.5 sm:text-[11px] ${
                synthOn
                  ? 'border-[#d99b43]/60 bg-[#1a140c] text-[#f4cf8b]'
                  : 'border-[#2c3849] bg-[#131922] text-[#939fae]'
              }`}
              title="Toggle 1986 analog arcade synth pulse"
            >
              <Music className="h-3.5 w-3.5" />
              <span className="hidden min-[440px]:inline">Synth</span>
            </button>

            <button
              type="button"
              aria-pressed={crtOn}
              onClick={() => setCrtOn((v) => !v)}
              className={`inline-flex h-8 items-center gap-1 border px-2 font-mono text-[10px] transition-colors sm:px-2.5 sm:text-[11px] ${
                crtOn
                  ? 'border-[#5ba4a4]/60 bg-[#0d1c20] text-[#9ee0d8]'
                  : 'border-[#2c3849] bg-[#131922] text-[#939fae]'
              }`}
              title="Toggle CRT phosphor glow and scanlines"
            >
              <Tv className="h-3.5 w-3.5" />
              <span className="hidden min-[400px]:inline">CRT</span>
            </button>

            <button
              type="button"
              aria-pressed={showDesktopPad}
              onClick={() => setShowDesktopPad((v) => !v)}
              className={`hidden h-8 items-center gap-1 border px-2.5 font-mono text-[11px] transition-colors lg:inline-flex ${
                showDesktopPad
                  ? 'border-[#d99b43]/70 bg-[#1a140c] text-[#f7dfad]'
                  : 'border-[#2c3849] bg-[#131922] text-[#939fae] hover:text-[#e6eaef]'
              }`}
              title="Toggle on-screen touch/mouse buttons"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              Pad
            </button>

            <button
              type="button"
              disabled={!running}
              onClick={togglePause}
              aria-label={paused ? 'Resume cabinet' : 'Pause cabinet'}
              className="inline-flex h-8 items-center gap-1 border border-[#2c3849] bg-[#131922] px-2 font-mono text-[11px] text-[#e6eaef] hover:border-[#d99b43] disabled:opacity-40 sm:px-2.5"
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{paused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                recordMidRunIfNeeded();
                soundEngine.setArcadeSynth(false);
                onReturnToStory();
              }}
              className="hidden h-8 items-center border border-[#2c3849] bg-[#131922] px-3 font-mono text-[11px] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f0f4f8] md:inline-flex"
            >
              Exit to Story
            </button>
          </div>
        </header>

        {/* Split Playfield + Compact Sidebar */}
        <div className="grid min-h-0 flex-1 gap-2.5 lg:grid-cols-[minmax(0,1fr)_272px]">
          <div className="flex min-h-0 flex-col gap-2">
            {/* Molded 1986 Arcade Cabinet Shell + Backlit Marquee + Recessed CRT Optics */}
            <div className="arcade-cabinet-shell relative flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px]">
              {/* Backlit frosted acrylic marquee lightbox & symmetric stereo speaker grilles */}
              <div
                className="arcade-marquee-lightbox flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 font-mono text-[10px]"
                aria-hidden="true"
              >
                <div className="relative z-10 flex items-center gap-2">
                  <div className="arcade-speaker-grille hidden h-4 w-9 rounded-[1px] border border-[#243244] sm:block" />
                  <span className="h-1.5 w-1.5 rounded-full bg-[#6bc497] shadow-[0_0_6px_#6bc497]" />
                  <span className="tracking-[0.18em] text-[#f4cf8b]">{meta.code}</span>
                </div>
                <span className="arcade-marquee-title relative z-10 hidden truncate font-display text-sm font-bold tracking-[0.12em] text-[#fff2d4] md:inline">
                  {meta.title.toUpperCase()}
                </span>
                <div className="relative z-10 flex items-center gap-2">
                  <span className="tracking-widest text-[#9ee0d8]">FREE PLAY · 25¢</span>
                  <div className="arcade-speaker-grille hidden h-4 w-9 rounded-[1px] border border-[#243244] sm:block" />
                </div>
              </div>

              <div
                className={`relative flex min-h-0 flex-1 items-center justify-center bg-[#04060a] p-1.5 sm:p-2.5 lg:[container-type:size] ${
                  !running || paused ? 'overflow-y-auto' : 'overflow-hidden'
                }`}
              >
                <div
                  key={`${activeGame}-${coinSeq}`}
                  className={`arcade-crt-well relative w-full lg:w-[min(100cqw,calc(100cqh*16/9))] ${
                    scoreFlash ? '!border-[#eab867] shadow-[0_0_24px_rgba(234,184,103,0.34)]' : ''
                  }`}
                  style={{
                    transform: `translate3d(${shakePx.x}px, ${shakePx.y}px, 0)`,
                  }}
                >
                  <div
                    className={`arcade-crt-screen relative w-full bg-[#05080d] ${
                      !running || paused
                        ? 'min-h-[300px] sm:aspect-video sm:min-h-0'
                        : 'aspect-video arcade-crt-poweron'
                    }`}
                  >
                <canvas
                  ref={canvasRef}
                  width={960}
                  height={540}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    inputRef.current.mouseX = ((e.clientX - rect.left) / rect.width) * 960;
                    inputRef.current.mouseY = ((e.clientY - rect.top) / rect.height) * 540;
                  }}
                  onMouseLeave={() => {
                    inputRef.current.mouseX = null;
                    inputRef.current.mouseY = null;
                  }}
                  onClick={(e) => {
                    if (!running || paused || resumeCountdown !== null) return;
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = ((e.clientX - rect.left) / rect.width) * 960;
                    const y = ((e.clientY - rect.top) / rect.height) * 540;
                    engineRef.current?.onCanvasClick(x, y);
                  }}
                  onTouchStart={handleCanvasTouchStart}
                  onTouchMove={handleCanvasTouchMove}
                  onTouchEnd={handleCanvasTouchEnd}
                  onTouchCancel={handleCanvasTouchEnd}
                  className={`block cursor-crosshair select-none ${
                    !running || paused
                      ? 'pointer-events-none absolute inset-0 h-full w-full object-cover opacity-55'
                      : 'h-full w-full touch-none'
                  }`}
                  aria-label={`${meta.title} arcade playfield`}
                />
                {crtOn && (
                  <div
                    className="arcade-crt-glass pointer-events-none absolute inset-0"
                    aria-hidden="true"
                  />
                )}

                {/* Non-blocking mid-run Rival / Medal / 86.6 FM Anomaly Toast */}
                {runBanner && running && !paused && resumeCountdown === null && (
                  <div
                    key={runBanner.id}
                    aria-live="polite"
                    className={`pointer-events-none absolute bottom-3 left-1/2 z-10 max-w-[92%] -translate-x-1/2 border px-3 py-1.5 text-center font-mono shadow-lg ${
                      runBanner.tone === 'teal'
                        ? 'border-[#9ee0d8]/80 bg-[#061519]/95 text-[#9ee0d8]'
                        : 'border-[#f4cf8b]/80 bg-[#1a1308]/95 text-[#f7dfad]'
                    }`}
                  >
                    <span className="block text-[10px] font-semibold tracking-wider sm:text-[11px]">
                      {runBanner.label}
                    </span>
                    {runBanner.detail && (
                      <span className="hidden text-[10px] text-[#dbe5f0] sm:block">
                        {runBanner.detail}
                      </span>
                    )}
                  </div>
                )}

                {/* Brief 3 · 2 · 1 Resume Countdown Overlay */}
                {running && !paused && resumeCountdown !== null && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#07090d]/42">
                    <span className="font-mono text-[10px] tracking-[0.24em] text-[#9ee0d8] sm:text-xs">
                      RESUMING CARRIER
                    </span>
                    <strong className="mt-1 font-mono text-6xl font-bold tabular-nums text-[#f7dfad] drop-shadow-[0_0_20px_rgba(244,207,139,0.5)] sm:text-7xl">
                      {resumeCountdown}
                    </strong>
                  </div>
                )}

                {/* Brass Token Coin Insertion Animation Overlay (tap to skip straight into play) */}
                {coinInserting && (
                  <button
                    type="button"
                    key={coinSeq}
                    onClick={() => activeGame && finishCoinAndLaunch(activeGame)}
                    aria-label="Inserting arcade token — click to skip"
                    className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#05080d]/92"
                  >
                    <span className="font-mono text-[10px] tracking-[0.26em] text-[#9ee0d8] sm:text-xs">
                      INSERTING 1986 BRASS TOKEN
                    </span>

                    {/* Spinning coin dropping into illuminated vertical steel 25¢ slot */}
                    <div className="relative flex h-36 w-32 items-center justify-center">
                      {/* Ambient warm spark flash right as coin clears slot */}
                      <div
                        className="arcade-coin-flash pointer-events-none absolute bottom-6 h-16 w-16 rounded-full bg-[radial-gradient(circle,rgba(255,230,166,0.9)_0%,rgba(234,184,103,0.35)_45%,transparent_75%)]"
                        aria-hidden="true"
                      />

                      {/* Stamped Brass Orbit Arcade Token */}
                      <div
                        className="arcade-coin-drop absolute top-6 z-10 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#fff0c4] bg-gradient-to-br from-[#f8d78e] via-[#d99b43] to-[#87591a] shadow-[0_0_20px_rgba(234,184,103,0.65),inset_0_0_8px_rgba(68,40,6,0.65)]"
                        aria-hidden="true"
                      >
                        <div className="flex h-10 w-10 flex-col items-center justify-center rounded-full border border-[#fce3b2]/70 font-mono leading-none text-[#2c1a04]">
                          <span className="text-sm font-black">∞</span>
                          <span className="text-[10px] font-bold tracking-tighter">25¢</span>
                        </div>
                      </div>

                      {/* Illuminated Steel 25¢ Coin Mechanism Faceplate */}
                      <div
                        className="absolute bottom-2 flex h-16 w-24 flex-col items-center justify-center gap-1.5 rounded-sm border-2 border-[#4d5e74] bg-gradient-to-b from-[#1e2633] via-[#121821] to-[#0a0e14] shadow-[inset_0_2px_6px_rgba(255,255,255,0.12),0_8px_20px_rgba(0,0,0,0.8)]"
                        aria-hidden="true"
                      >
                        <div className="flex items-center gap-2">
                          <span className="inline-flex h-5 w-7 items-center justify-center border border-[#f4cf8b] bg-[#3f190b] font-mono text-[10px] font-bold text-[#ffe2a8] shadow-[0_0_12px_rgba(234,160,72,0.7)]">
                            25¢
                          </span>
                          {/* Vertical milled coin entry slot */}
                          <div className="h-9 w-2.5 rounded-[1px] border border-[#6e819a] bg-[#020305] shadow-[inset_0_0_6px_rgba(234,184,103,0.45)]" />
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border border-[#d99b43]/70 bg-[#1a1308]/95 px-3 py-1 font-mono text-[11px] font-bold tracking-[0.22em] text-[#fce3b2]">
                      <span>CREDIT 01</span>
                      <span className="text-[#5ba4a4]">·</span>
                      <span className="text-[#9ee0d8]">READY</span>
                    </div>
                  </button>
                )}

                {/* Start / Pause / Game Over Overlay (natural unclipped flow on narrow mobile, centered in 16:9 on sm+) */}
                {(!running || paused) && !coinInserting && (
                  <div
                    className={`relative z-10 flex min-h-[300px] flex-col items-center justify-center gap-2 p-4 text-center sm:absolute sm:inset-0 sm:min-h-0 sm:gap-3 sm:p-6 ${
                      paused || hud.gameOver ? 'bg-[#07090d]/88' : 'bg-[#07090d]/72'
                    }`}
                  >
                    <p className="font-mono text-[10px] tracking-widest text-[#d99b43] sm:text-xs">
                      {paused
                        ? 'PAUSED'
                        : hud.gameOver
                        ? hud.gameOver.won
                          ? 'VICTORY'
                          : 'SIGNAL LOST'
                        : `${meta.code} · LIVE PREVIEW`}
                    </p>
                    <h3 className="font-display text-2xl font-semibold text-[#f0f4f8] sm:text-4xl">
                      {paused
                        ? 'Signal suspended'
                        : hud.gameOver
                        ? hud.gameOver.title
                        : meta.title}
                    </h3>
                    <p className="max-w-md text-xs text-[#dbe5f0] sm:text-sm">
                      {paused
                        ? 'Resumes with a quick 3-2-1 beat so you never lose your footing.'
                        : hud.gameOver
                        ? hud.gameOver.subtitle
                        : meta.blurb}
                    </p>
                    {!paused && !hud.gameOver && (
                      <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-[10px] text-[#cbd5e1]">
                        <span>
                          RIVAL: <strong className="text-[#f4cf8b]">{rivalCfg.rivalName}</strong>{' '}
                          {formatScore(rivalCfg.rivalScore)}
                        </span>
                        <span className="text-[#4a596c]">·</span>
                        <span>
                          GOLD: <strong className="text-[#f7dfad]">{formatScore(rivalCfg.gold)}</strong>
                        </span>
                      </div>
                    )}
                    {hud.gameOver && (
                      <div className="flex flex-col items-center gap-2">
                        <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px]">
                          <span className="border border-[#2a3545] bg-[#0a0f16]/90 px-2.5 py-1 text-[#f4cf8b]">
                            RUN {formatScore(hud.score)}
                          </span>
                          {getCabinetMedal(activeGame, hud.score) && (
                            <span
                              className={`border px-2.5 py-1 ${
                                MEDAL_STYLE[getCabinetMedal(activeGame, hud.score)!]
                              }`}
                            >
                              {getCabinetMedal(activeGame, hud.score)} MEDAL
                            </span>
                          )}
                        </div>
                        {/* 3-Letter Arcade Initials + Share PNG Card + Global Top 10 Post */}
                        <div className="flex flex-wrap items-center justify-center gap-1.5">
                          <label className="flex items-center gap-1 font-mono text-[10px] text-slate-300">
                            <span>INIT</span>
                            <input
                              type="text"
                              maxLength={3}
                              value={initials}
                              aria-label="Three-letter arcade initials"
                              onChange={(e) => {
                                const next = sanitizeArcadeInitials(e.target.value);
                                setInitials(next);
                                if (next.length === 3) saveArcadeInitials(next);
                              }}
                              onBlur={() => setInitials(saveArcadeInitials(initials || 'OBS'))}
                              className="min-h-[34px] w-14 rounded-[3px] border border-[#f4cf8b]/70 bg-[#0b1320] text-center font-mono text-sm font-bold tracking-[0.18em] text-[#fff3d6] uppercase focus:border-[#7ae6db] focus:outline-none"
                            />
                          </label>
                          {hud.score > 0 && (
                            <button
                              type="button"
                              disabled={postState === 'posting' || postState === 'posted'}
                              onClick={async () => {
                                soundEngine.playArcadeClick();
                                const clean = saveArcadeInitials(initials || 'OBS');
                                setInitials(clean);
                                setPostState('posting');
                                setPostMsg(null);
                                const res = await submitArcadeLeaderboardScore({
                                  gameId: activeGame,
                                  initials: clean,
                                  score: hud.score,
                                });
                                if (res.ok) {
                                  setPostState('posted');
                                  setPostMsg(`Posted ${clean} · ${formatScore(hud.score)}`);
                                  if (scoreBoardMode === 'global' && globalGame === activeGame) {
                                    void loadGlobalBoard(activeGame);
                                  }
                                } else {
                                  setPostState('error');
                                  setPostMsg('Global board unavailable.');
                                }
                              }}
                              className="inline-flex min-h-[34px] items-center gap-1 border border-[#7ae6db]/65 bg-[#0a2126] px-2.5 font-mono text-[10px] font-semibold text-[#b8faf3] hover:bg-[#10333a] disabled:opacity-55"
                            >
                              <Trophy className="h-3 w-3" />
                              {postState === 'posting'
                                ? 'Posting...'
                                : postState === 'posted'
                                ? 'Posted ✓'
                                : 'Post Top 10'}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              soundEngine.playArcadeClick();
                              const clean = saveArcadeInitials(initials || 'OBS');
                              setInitials(clean);
                              try {
                                const res = await shareOrDownloadScoreCard({
                                  gameTitle: meta.title,
                                  cabinetCode: meta.code,
                                  initials: clean,
                                  score: hud.score,
                                  bestScore: liveBest,
                                  medal: getCabinetMedal(activeGame, hud.score),
                                  rivalLabel:
                                    hud.score >= rivalCfg.rivalScore
                                      ? `★ PASSED ${rivalCfg.rivalName} (${formatScore(rivalCfg.rivalScore)})`
                                      : `RIVAL: ${rivalCfg.rivalName} · ${formatScore(rivalCfg.rivalScore)}`,
                                  locale,
                                });
                                setShareStatus(
                                  res.method === 'shared'
                                    ? 'Score card shared!'
                                    : 'Score card PNG downloaded.'
                                );
                              } catch {
                                setShareStatus('Could not generate card.');
                              }
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 border border-[#f4cf8b]/65 bg-[#1e1508] px-2.5 font-mono text-[10px] font-semibold text-[#fce3ad] hover:bg-[#2c1f0c]"
                          >
                            <Share2 className="h-3 w-3" />
                            Share PNG
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              soundEngine.playArcadeClick();
                              const ok = await copyArcadeChallengeLink(
                                meta.title,
                                hud.score,
                                initials || 'OBS',
                                buildArcadeShareUrl({ kind: 'arcade', gameId: activeGame })
                              );
                              setShareStatus(ok ? 'Challenge link copied!' : 'Copy unavailable.');
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 border border-[#3a4a5f] bg-[#111924] px-2 font-mono text-[10px] text-[#cbd5e1] hover:border-[#f4cf8b]"
                            aria-label="Copy challenge link"
                          >
                            <Copy className="h-3 w-3" />
                          </button>
                        </div>
                        {(postMsg || shareStatus) && (
                          <p className="font-mono text-[10px] text-[#9ee0d8]" role="status">
                            {postMsg ?? shareStatus}
                          </p>
                        )}
                        <ArcadeSocialShareBar
                          compact
                          url={buildArcadeShareUrl({ kind: 'arcade', gameId: activeGame })}
                          title={`${meta.title} — ${hud.score.toLocaleString()} PTS`}
                          text={`${sanitizeArcadeInitials(initials || 'OBS')} scored ${hud.score.toLocaleString()} on ${meta.title} in Orbit Arcade (86.6 FM). Click to play & beat it!`}
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap justify-center gap-2.5 pt-1">
                      {paused ? (
                        <button
                          type="button"
                          onClick={requestResume}
                          className="arcade-dome-btn-amber rounded-[6px] px-6 py-2 text-xs font-bold tracking-widest sm:px-7 sm:py-2.5"
                        >
                          RESUME
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={startCabinet}
                          className="arcade-dome-btn-amber rounded-[6px] px-6 py-2 text-xs font-bold tracking-widest sm:px-7 sm:py-2.5"
                        >
                          {hud.gameOver ? 'PLAY AGAIN' : 'START'}
                        </button>
                      )}
                      {hud.gameOver && (
                        <>
                          {nextCab && (
                            <button
                              type="button"
                              onClick={() => openCabinet(nextCab.id)}
                              className="arcade-dome-btn-teal inline-flex items-center gap-1.5 rounded-[6px] px-4 py-2 text-xs font-bold tracking-wider sm:px-5 sm:py-2.5"
                            >
                              <span>Next Cabinet</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={leaveCabinet}
                            className="border border-[#2c3849] bg-[#131922] px-4 py-2 text-xs text-[#e6eaef] hover:border-[#f4cf8b] sm:px-5 sm:py-2.5"
                          >
                            Cabinets
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}
                  </div>
                </div>
              </div>
            </div>

            {/* Compact Live Metrics Strip + Rival Target Progress Hairline with In-Line Rival Tick */}
            <div className="shrink-0 border border-[#1f2733] bg-[#0c1118]">
              <div className="grid grid-cols-5 gap-1 px-2 py-1.5 text-center font-mono text-[11px] tabular-nums sm:gap-2 sm:px-4 sm:py-2 sm:text-xs">
                <div className="min-w-0 truncate">
                  <span className="block text-[10px] text-[#667282]">BEST</span>
                  <strong>{formatScore(liveBest)}</strong>
                </div>
                <div className="min-w-0 truncate">
                  <span className="block text-[10px] text-[#667282]">NEXT</span>
                  <strong className={nextGoal.isRival ? 'text-[#9ee0d8]' : 'text-[#f4cf8b]'}>
                    {nextGoal.clearedAll ? 'GOLD ★' : formatScore(nextGoal.target)}
                  </strong>
                </div>
                <div className="min-w-0 truncate">
                  <span className="block text-[10px] text-[#667282]">ROUND</span>
                  <strong>{String(hud.round).padStart(2, '0')}</strong>
                </div>
                <div className="min-w-0 truncate">
                  <span className="block text-[10px] text-[#667282]">COMBO</span>
                  <strong>×{hud.combo}</strong>
                </div>
                <div className="min-w-0 truncate">
                  <span className="block text-[10px] text-[#667282]">MOD</span>
                  <strong className="text-[#eab867]">{hud.modifier}</strong>
                </div>
              </div>
              <div className="flex items-center gap-2 border-t border-[#161e29] bg-[#080c12] px-2.5 py-1 font-mono text-[10px] sm:px-4">
                <span className="shrink-0 text-[#7c8a9b]">
                  {nextGoal.clearedAll
                    ? 'ALL TIERS CLEARED'
                    : `TARGET · ${nextGoal.label}`}
                </span>
                <div className="relative h-1.5 flex-1 overflow-visible bg-[#16202c]">
                  <div
                    className={`h-full transition-all duration-150 ${
                      nextGoal.isRival ? 'bg-[#5ba4a4]' : 'bg-[#d99b43]'
                    }`}
                    style={{ width: `${goalPct}%` }}
                  />
                  {/* In-lane rival marker tick across the cabinet's GOLD span */}
                  <span
                    className="pointer-events-none absolute -top-0.5 h-2.5 w-[2px] bg-[#7ae6db] shadow-[0_0_6px_#7ae6db]"
                    style={{
                      left: `${Math.max(4, Math.min(96, Math.round((rivalCfg.rivalScore / Math.max(1, rivalCfg.gold)) * 100)))}%`,
                    }}
                    title={`Rival ${rivalCfg.rivalName}: ${formatScore(rivalCfg.rivalScore)}`}
                    aria-hidden="true"
                  />
                </div>
                <span className="shrink-0 tabular-nums text-[#9fb0c2]">{goalPct}%</span>
              </div>
            </div>

            {/* Brushed-Metal Angled Control Deck with Reactive Ball-Top Joystick & Domed Pushbuttons */}
            <div
              className={`shrink-0 ${showDesktopPad ? 'block' : 'lg:hidden'}`}
              aria-label="Touch arcade controls"
            >
              <div className="arcade-control-deck space-y-1.5 rounded-b-[10px] border-x border-b border-[#2b3a4f] p-2.5 sm:p-3">
                <p className="truncate text-center font-mono text-[10px] text-[#9fb0c2]">
                  {rivalCfg.touchTip}
                </p>
                <div className="flex items-center gap-2">
                  {/* Reactive ball-top joystick indicator */}
                  <div
                    className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#324359] bg-[#060a11] shadow-[inset_0_3px_8px_rgba(0,0,0,0.9)] sm:flex"
                    aria-hidden="true"
                  >
                    <div
                      className="transition-transform duration-100"
                      style={{
                        transform:
                          stickPose === 'left'
                            ? 'translateX(-6px)'
                            : stickPose === 'right'
                            ? 'translateX(6px)'
                            : stickPose === 'up'
                            ? 'translateY(-6px)'
                            : stickPose === 'down'
                            ? 'translateY(6px)'
                            : 'translate(0,0)',
                      }}
                    >
                      <div className="h-4 w-4 rounded-full bg-gradient-to-br from-[#ffaea0] via-[#d86655] to-[#7d2e24] shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
                    </div>
                  </div>
                  <div
                    role="group"
                    aria-label="Slide-across directional controls"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      const rect = e.currentTarget.getBoundingClientRect();
                      const dirs = ['left', 'up', 'down', 'right'] as const;
                      const idx = Math.max(
                        0,
                        Math.min(3, Math.floor(((e.clientX - rect.left) / Math.max(1, rect.width)) * 4))
                      );
                      const dir = dirs[idx];
                      try {
                        e.currentTarget.setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore
                      }
                      dpadRailStateRef.current = { id: e.pointerId, dir };
                      inputRef.current[dir] = true;
                      setStickPose(dir);
                      soundEngine.playArcadeClick();
                      if (running && !paused && resumeCountdown === null) engineRef.current?.onKeyPress(dir);
                    }}
                    onPointerMove={(e) => {
                      if (dpadRailStateRef.current.id !== e.pointerId) return;
                      const rect = e.currentTarget.getBoundingClientRect();
                      const dirs = ['left', 'up', 'down', 'right'] as const;
                      const idx = Math.max(
                        0,
                        Math.min(3, Math.floor(((e.clientX - rect.left) / Math.max(1, rect.width)) * 4))
                      );
                      const nextDir = dirs[idx];
                      const prevDir = dpadRailStateRef.current.dir;
                      if (prevDir !== nextDir) {
                        if (prevDir) inputRef.current[prevDir] = false;
                        dpadRailStateRef.current.dir = nextDir;
                        inputRef.current[nextDir] = true;
                        setStickPose(nextDir);
                        if (running && !paused && resumeCountdown === null) {
                          engineRef.current?.onKeyPress(nextDir);
                        }
                      }
                    }}
                    onPointerUp={(e) => {
                      if (dpadRailStateRef.current.id !== e.pointerId) return;
                      try {
                        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                          e.currentTarget.releasePointerCapture(e.pointerId);
                        }
                      } catch {
                        // Ignore
                      }
                      if (dpadRailStateRef.current.dir) {
                        inputRef.current[dpadRailStateRef.current.dir] = false;
                      }
                      dpadRailStateRef.current = { id: null, dir: null };
                      setStickPose('neutral');
                    }}
                    onPointerCancel={() => {
                      if (dpadRailStateRef.current.dir) {
                        inputRef.current[dpadRailStateRef.current.dir] = false;
                      }
                      dpadRailStateRef.current = { id: null, dir: null };
                      setStickPose('neutral');
                    }}
                    className="grid flex-1 touch-none select-none grid-cols-4 gap-1.5"
                  >
                    {(
                      [
                        { k: 'left', label: '←', aria: 'Move left' },
                        { k: 'up', label: '↑', aria: 'Move up' },
                        { k: 'down', label: '↓', aria: 'Move down' },
                        { k: 'right', label: '→', aria: 'Move right' },
                      ] as const
                    ).map((btn) => (
                      <div
                        key={btn.k}
                        role="button"
                        aria-label={btn.aria}
                        className={`arcade-dome-btn-teal flex min-h-[48px] items-center justify-center rounded-[8px] font-mono text-base font-bold transition-transform ${
                          stickPose === btn.k ? 'translate-y-[1px] brightness-125' : ''
                        }`}
                      >
                        {btn.label}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    {...bindPad('action')}
                    className="arcade-dome-btn-amber min-h-[46px] min-w-[88px] touch-manipulation select-none rounded-[8px] px-3.5 font-mono text-xs font-bold tracking-wider sm:min-w-[116px]"
                  >
                    ACTION
                  </button>
                </div>
              </div>
            </div>

            {/* Compact Mobile Info & Restart Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
              <details className="min-w-0 flex-1 border border-[#1f2733] bg-[#0c1118] px-3 py-2 text-xs">
                <summary className="cursor-pointer font-mono text-[10px] tracking-widest text-[#cbd5e1]">
                  HOW TO PLAY &amp; MEDALS
                </summary>
                <div className="mt-2 space-y-1.5 border-t border-[#18202c] pt-2">
                  <p className="text-xs text-[#9fb0c2]">{meta.blurb}</p>
                  <p className="font-mono text-[11px] text-[#eab867]">{meta.controlHint}</p>
                  <p className="font-mono text-[10px] text-[#9ee0d8]">
                    Bronze {rivalCfg.bronze} · {rivalCfg.rivalName} {rivalCfg.rivalScore} · Silver{' '}
                    {rivalCfg.silver} · Gold {rivalCfg.gold}
                  </p>
                </div>
              </details>
              <button
                type="button"
                onClick={startCabinet}
                className="inline-flex items-center gap-1.5 border border-[#2c3849] bg-[#131922] px-3 py-2 font-mono text-[11px] text-[#e6eaef] hover:border-[#d99b43]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Restart
              </button>
              <button
                type="button"
                onClick={() => {
                  recordMidRunIfNeeded();
                  soundEngine.setArcadeSynth(false);
                  onReturnToStory();
                }}
                className="inline-flex items-center border border-[#2c3849] bg-[#131922] px-3 py-2 font-mono text-[11px] text-[#eab867] hover:border-[#d99b43] md:hidden"
              >
                Story
              </button>
            </div>
          </div>

          {/* Desktop Sidebar (fits inside 100dvh with independent scroll) */}
          <aside className="hidden min-h-0 flex-col gap-2.5 overflow-y-auto cockpit-scroll lg:flex">
            <div className="space-y-1.5 border border-[#1f2733] bg-[#0c1118] p-3">
              <p className="font-mono text-[10px] tracking-widest text-[#d99b43]">HOW TO PLAY</p>
              <strong className="block text-sm text-[#f0f4f8]">{meta.title}</strong>
              <p className="text-xs leading-relaxed text-[#9fb0c2]">{meta.blurb}</p>
            </div>

            <div className="space-y-2 border border-[#1f2733] bg-[#0c1118] p-3">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="tracking-widest text-[#9ee0d8]">RIVAL &amp; MEDALS</span>
                <span className="text-[#7c8a9b]">86.6 FM: 212 / 330</span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-center font-mono text-[10px] tabular-nums">
                {(
                  [
                    { tier: 'BRONZE', val: rivalCfg.bronze },
                    { tier: 'SILVER', val: rivalCfg.silver },
                    { tier: 'GOLD', val: rivalCfg.gold },
                  ] as const
                ).map((m) => {
                  const hit = liveBest >= m.val;
                  return (
                    <div
                      key={m.tier}
                      className={`border px-1.5 py-1 ${
                        hit
                          ? MEDAL_STYLE[m.tier]
                          : 'border-[#1d2633] bg-[#080c12] text-[#667282]'
                      }`}
                    >
                      <span className="block text-[10px] leading-tight">{m.tier[0]}</span>
                      <strong>{m.val}</strong>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between border-t border-[#18202c] pt-1.5 font-mono text-[10px]">
                <span className="text-[#9fb0c2]">Rival: {rivalCfg.rivalName}</span>
                <strong
                  className={
                    liveBest >= rivalCfg.rivalScore ? 'text-[#6bc497]' : 'text-[#9ee0d8]'
                  }
                >
                  {liveBest >= rivalCfg.rivalScore
                    ? '✓ BEATEN'
                    : formatScore(rivalCfg.rivalScore)}
                </strong>
              </div>
            </div>

            <div className="space-y-1.5 border border-[#1f2733] bg-[#0c1118] p-3">
              <p className="font-mono text-[10px] tracking-widest text-[#939fae]">CONTROLS</p>
              <p className="font-mono text-[11px] text-[#e6eaef]">{meta.controlHint}</p>
              <p className="text-[11px] text-[#667282]">
                P or Esc pauses (resumes with 3-2-1 beat). Toggle{' '}
                <strong className="text-[#cbd5e1]">Synth</strong> or{' '}
                <strong className="text-[#cbd5e1]">Pad</strong> above.
              </p>
            </div>

            <button
              type="button"
              onClick={startCabinet}
              className="flex w-full shrink-0 items-center justify-center gap-2 border border-[#2c3849] bg-[#131922] py-2 text-xs font-medium text-[#e6eaef] hover:border-[#d99b43]"
            >
              <RotateCcw className="h-3.5 w-3.5" /> Restart Cabinet
            </button>

            {/* Quick Switch Cabinet List with Medal Badges */}
            <div className="flex-1 space-y-1.5 border border-[#1f2733] bg-[#090d14] p-3">
              <span className="block font-mono text-[10px] tracking-widest text-[#7c8a9b]">
                SWITCH CABINET
              </span>
              <div className="space-y-1">
                {switchableCabinets.map((c) => {
                  const cm = ARCADE_CABINET_META[c.id];
                  const isCur = c.id === activeGame;
                  const medal = getCabinetMedal(c.id, arcade.scores[c.id]);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => !isCur && openCabinet(c.id)}
                      className={`flex w-full items-center justify-between gap-2 border px-2 py-1.5 text-left font-mono text-[11px] transition-colors ${
                        isCur
                          ? 'border-[#d99b43] bg-[#19140b] text-[#f7dfad]'
                          : 'border-transparent bg-[#0c1118] text-[#9fb0c2] hover:border-[#2c3849] hover:text-[#f0f4f8]'
                      }`}
                    >
                      <span className="truncate">
                        <span className="mr-1.5 text-[10px] text-[#667282]">{c.num}</span>
                        {cm.title}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-[10px] tabular-nums">
                        {medal && (
                          <span
                            className={`border px-1 leading-tight ${MEDAL_STYLE[medal]}`}
                            title={`${medal} medal`}
                          >
                            {medal[0]}
                          </span>
                        )}
                        <span className="text-[#eab867]">
                          {formatScore(arcade.scores[c.id])}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="shrink-0 border border-[#1f2733] bg-[#0c1118] px-3 py-2.5">
              <p className="font-mono text-[10px] tracking-widest text-[#5ba4a4]">
                STORY PAUSED SAFELY
              </p>
              <strong className="mt-0.5 block truncate text-xs text-[#f0f4f8]">
                {returnLabel}
              </strong>
            </div>
          </aside>
        </div>
      </div>
    );
  }

  /* ========================= LOBBY VIEW (SINGLE-VIEWPORT TABBED FLOOR) ========================= */
  const mazeMedal = getCabinetMedal('maze', arcade.scores.maze);

  return (
    <div className="relative mx-auto flex min-h-[calc(100dvh-56px)] max-w-[1360px] flex-col gap-3 px-3 py-3 sm:px-6 lg:py-3.5 viewport-lock-lg">
      {/* Subtle Orbit Arcade atmospheric phosphor floor glow */}
      <div
        aria-hidden="true"
        className="arcade-neon-breath pointer-events-none fixed inset-x-0 top-14 -z-10 h-[340px] bg-[radial-gradient(ellipse_at_22%_18%,rgba(232,172,78,0.085),transparent_52%),radial-gradient(ellipse_at_78%_14%,rgba(112,199,196,0.075),transparent_50%)]"
      />
      {/* Compact Atmospheric Hero Banner + Return CTA */}
      <header className="relative shrink-0 overflow-hidden border border-[#2a3444] bg-[#0a0f17] px-4 py-3.5 shadow-[0_8px_32px_rgba(0,0,0,0.45)] sm:px-6 sm:py-4">
        <img
          src={orbitArcadeLobby}
          alt="Stylized low-poly 3D interior of Orbit Arcade at night with glowing CRT cabinets"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_55%] opacity-52"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#070a10]/96 via-[#070a10]/76 to-[#070a10]/90"
        />
        <div
          aria-hidden="true"
          className="arcade-neon-breath pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_14%_50%,rgba(232,172,78,0.12),transparent_42%),radial-gradient(circle_at_88%_45%,rgba(112,199,196,0.1),transparent_40%)]"
        />
        <div
          aria-hidden="true"
          className="arcade-neon-breath pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#e8ac4e] via-[#70c7c4] to-[#8ab4f8] shadow-[0_0_14px_rgba(232,172,78,0.55)]"
        />

        <div className="relative flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#e8ac4e]">
              <span className="border border-[#d99b43]/75 bg-[#1a1308]/92 px-1.5 py-0.5 font-semibold shadow-[0_0_12px_rgba(232,172,78,0.28)]">
                ORBIT ARCADE · 1986
              </span>
              <span className="text-[#9fb0c2]">BREAK MODE · STORY STATE SAFE</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-semibold leading-tight text-[#f4f7fb] sm:text-3xl">
              Choose the kind of break you want.
            </h1>
            <p className="hidden text-xs text-[#c2cddb] sm:block">
              Return point: {returnLabel} · Cross scores 212 / 330 / 866 for 86.6 FM carrier bleed bonuses.
            </p>
          </div>

          <div className="flex w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">
            <div className="border border-[#e8ac4e]/35 bg-[#070a10]/92 px-3 py-1.5 text-left sm:text-right">
              <span className="block font-mono text-[10px] leading-none tracking-widest text-[#9fb0c2]">
                ARCADE TOTAL
              </span>
              <strong className="font-mono text-lg font-semibold leading-tight tabular-nums text-[#f2c26f] sm:text-xl">
                {formatScore(totalScore)}
              </strong>
              <span className="block font-mono text-[9px] tabular-nums text-[#70c7c4]">
                {earnedMedalsCount}/{switchableCabinets.length} medals
              </span>
            </div>

            <button
              type="button"
              onClick={() => openCabinet(arcade.lastGame ?? 'runner')}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap border border-[#7ae6db]/80 bg-[#70c7c4] px-3 py-2 font-mono text-[11px] font-bold tracking-wider text-[#041316] uppercase transition-colors hover:bg-[#9eeae3]"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              <span>
                {arcade.lastGame
                  ? `Quick Play · ${ARCADE_CABINET_META[arcade.lastGame].title}`
                  : 'Quick Play'}
              </span>
            </button>

            {onOpenShuffleChallenge && (
              <button
                type="button"
                onClick={onOpenShuffleChallenge}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap border border-[#d99b43]/75 bg-[#19140b]/92 px-3 py-2 font-mono text-[11px] font-semibold tracking-wider text-[#f7dfad] uppercase transition-colors hover:border-[#f2cb7e] hover:bg-[#241b0c]"
              >
                <Radio className="h-3.5 w-3.5 text-[#eab867]" />
                <span>3-Game Challenge</span>
              </button>
            )}

            <button
              type="button"
              onClick={onReturnToStory}
              className="min-h-[40px] whitespace-nowrap border border-[#2c3849] bg-[#131922]/95 px-3.5 py-2 font-mono text-[11px] font-medium tracking-wider text-[#e6eaef] hover:border-[#d99b43]"
            >
              Return to Story
            </button>
          </div>
        </div>
      </header>

      {/* Idle lobby-only atmospheric anomaly notice (never shown during active mini-game) */}
      {idleAnomaly && !activeGame && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-wrap items-center justify-between gap-2 border border-[#6bc2be]/45 bg-[#09121a]/92 px-3.5 py-2 text-xs"
        >
          <div className="min-w-0">
            <span className="font-mono text-[10px] font-semibold tracking-[0.16em] text-[#6bc2be]">
              IDLE FLOOR OBSERVATION · {idleAnomaly.tag}
            </span>
            <p className="text-[11px] text-[#cbd5e1]">{idleAnomaly.text}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10px]">
            {onObserveArcadeAnomaly && !idleAnomaly.logged && (
              <button
                type="button"
                onClick={() => {
                  onObserveArcadeAnomaly(idleAnomaly.id);
                  setIdleAnomaly((prev) => (prev ? { ...prev, logged: true } : null));
                }}
                className="border border-[#eab867]/70 bg-[#eab867]/15 px-2.5 py-1 text-[#f3e0b8] hover:bg-[#eab867]/25"
              >
                LOG TO JOURNAL
              </button>
            )}
            {idleAnomaly.logged && (
              <span className="px-2 py-1 text-[#8ad9a7]">LOGGED</span>
            )}
            <button
              type="button"
              onClick={() => setIdleAnomaly(null)}
              className="border border-[#2b3847] px-2 py-1 text-[#93a4b8] hover:text-white"
            >
              DISMISS
            </button>
          </div>
        </div>
      )}

      {/* Primary Arcade Floor Tabs + Inline Filter */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border border-[#1f2733] bg-[#0a0e15] px-2 py-1.5 sm:px-3">
        <nav className="flex flex-wrap items-center gap-1" aria-label="Orbit Arcade sections">
          {(
            [
              {
                id: 'cabinets',
                label: arcade.cabinet09Unlocked ? 'Cabinets (9)' : 'Cabinets (8 + ?)',
                icon: Gamepad2,
              },
              { id: 'scores', label: 'Scores & Badges', icon: Trophy },
              {
                id: 'transmissions',
                label: `Logs (${unlockedLoreCount}/${ARCADE_LORE_LOGS.length})`,
                icon: Radio,
              },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = lobbyTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  soundEngine.playClick();
                  setLobbyTab(t.id);
                }}
                className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[11px] transition-colors sm:px-3 ${
                  active
                    ? 'border-[#d99b43] bg-[#19140b] font-semibold text-[#f7dfad]'
                    : 'border-transparent text-[#939fae] hover:border-[#242f3e] hover:text-[#f0f4f8]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </nav>

        {lobbyTab === 'cabinets' && (
          <div
            className="flex w-full flex-nowrap gap-1 overflow-x-auto pb-0.5 sm:w-auto sm:flex-wrap sm:overflow-visible sm:pb-0"
            role="group"
            aria-label="Filter arcade games"
          >
            {(['all', 'quick', 'relax', 'challenge', 'ascii'] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`shrink-0 whitespace-nowrap px-2.5 py-1.5 font-mono text-[10px] uppercase transition-colors sm:py-1 ${
                  filter === f
                    ? 'border border-[#3a485d] bg-[#1a222f] text-[#eab867]'
                    : 'border border-transparent text-[#939fae] hover:text-[#e6eaef]'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Tab Body (fits neatly inside 100dvh on desktop with subtle internal scroll if needed) */}
      <div className="min-h-0 flex-1 lg:overflow-y-auto cockpit-scroll">
        {lobbyTab === 'cabinets' && (
          <div className="flex flex-col gap-4 pb-3">
            {/* Deluxe Wide-Body Flagship Cabinet (Cabinet 06 · Blackwood Maze) */}
            <FlagshipMazeCabinet
              bestScore={arcade.scores.maze}
              mazeMaxStage={arcade.mazeMaxStage}
              medal={mazeMedal}
              rivalName={CABINET_RIVALS.maze.rivalName}
              rivalScore={CABINET_RIVALS.maze.rivalScore}
              formatScore={formatScore}
              symbolFound={foundSymbolSet.has('maze')}
              onPlay={() => openCabinet('maze')}
            />

            {/* Arcade Floor Row: 8 Authentic 1986 Upright CRT Cabinets (4×2 symmetry incl. Cabinet 09) */}
            <div className="grid items-start gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleCabinets.map((c) => {
                const m = ARCADE_CABINET_META[c.id];
                const best = arcade.scores[c.id];
                const medal = getCabinetMedal(c.id, best);
                const rCfg = CABINET_RIVALS[c.id];
                const symMeta = CABINET_09_SYMBOLS.find((s) => s.gameId === c.id);
                return (
                  <ArcadeCabinetCard
                    key={c.id}
                    id={c.id}
                    num={c.num}
                    title={m.title}
                    difficulty={m.difficulty}
                    duration={m.duration}
                    blurb={m.blurb}
                    controlHint={m.controlHint}
                    bestScore={best}
                    medal={medal}
                    rivalName={rCfg.rivalName}
                    rivalScore={rCfg.rivalScore}
                    formatScore={formatScore}
                    symbolGlyph={symMeta?.glyph}
                    symbolFound={foundSymbolSet.has(c.id)}
                    onPlay={() => openCabinet(c.id)}
                  />
                );
              })}

              {showCab09InGrid &&
                (arcade.cabinet09Unlocked ? (
                  <ArcadeCabinetCard
                    key="drive"
                    id="drive"
                    num="09"
                    title={ARCADE_CABINET_META.drive.title}
                    difficulty={ARCADE_CABINET_META.drive.difficulty}
                    duration={ARCADE_CABINET_META.drive.duration}
                    blurb={
                      hasCab09Evidence
                        ? '★ Dash-Tape · 02:09 recovered! Return to River Road to chase a higher signal score.'
                        : ARCADE_CABINET_META.drive.blurb
                    }
                    controlHint={ARCADE_CABINET_META.drive.controlHint}
                    bestScore={arcade.scores.drive ?? 0}
                    medal={getCabinetMedal('drive', arcade.scores.drive ?? 0)}
                    rivalName={CABINET_RIVALS.drive.rivalName}
                    rivalScore={CABINET_RIVALS.drive.rivalScore}
                    formatScore={formatScore}
                    symbolGlyph="★"
                    symbolFound={hasCab09Evidence}
                    onPlay={() => openCabinet('drive')}
                  />
                ) : (
                  <UnpluggedCabinet09Card
                    key="cab09-locked"
                    symbolsFound={foundSymbolSet.size}
                    txFound={cab09TxCount}
                    flickerCaptured={Boolean(arcade.cabinet09FlickerCaptured)}
                    onInspect={(caughtLiveFlicker) => {
                      if (caughtLiveFlicker && !arcade.cabinet09FlickerCaptured) {
                        onCaptureCab09Flicker?.();
                      }
                      setShowCab09Modal(true);
                    }}
                  />
                ))}
            </div>
          </div>
        )}

        {lobbyTab === 'scores' && (
          <div className="grid gap-4 md:grid-cols-2">
            <section className="space-y-3 border border-[#1f2733] bg-[#0c1118] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1a222d] pb-2">
                <div>
                  <p className="font-mono text-[10px] tracking-widest text-[#d99b43]">
                    {scoreBoardMode === 'local' ? 'LOCAL & RIVALS' : 'GLOBAL TOP 10'}
                  </p>
                  <strong className="text-sm text-[#f0f4f8]">
                    {scoreBoardMode === 'local'
                      ? 'Player 2 may already be here'
                      : `${globalGame === 'teaser' ? 'Signal Runner Teaser' : ARCADE_CABINET_META[globalGame].title} · Worldwide`}
                  </strong>
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px]">
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playArcadeClick();
                      setScoreBoardMode('local');
                    }}
                    className={`border px-2 py-1 ${
                      scoreBoardMode === 'local'
                        ? 'border-[#d99b43] bg-[#1e1508] text-[#fce3ad]'
                        : 'border-[#253142] text-[#9fb0c2] hover:text-white'
                    }`}
                  >
                    Local
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playArcadeClick();
                      setScoreBoardMode('global');
                    }}
                    className={`border px-2 py-1 ${
                      scoreBoardMode === 'global'
                        ? 'border-[#7ae6db] bg-[#0c2329] text-[#b8faf3]'
                        : 'border-[#253142] text-[#9fb0c2] hover:text-white'
                    }`}
                  >
                    Global
                  </button>
                </div>
              </div>

              {/* Persistent 3-Letter Arcade Initials Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border border-[#1d2735] bg-[#080d14] px-2.5 py-2 font-mono text-[10px]">
                <label className="flex items-center gap-2 text-[#9fb0c2]">
                  <span>YOUR INITIALS</span>
                  <input
                    type="text"
                    maxLength={3}
                    value={initials}
                    aria-label="Your three-letter arcade initials"
                    onChange={(e) => {
                      const next = sanitizeArcadeInitials(e.target.value);
                      setInitials(next);
                      if (next.length === 3) saveArcadeInitials(next);
                    }}
                    onBlur={() => setInitials(saveArcadeInitials(initials || 'OBS'))}
                    className="min-h-[32px] w-14 rounded-[2px] border border-[#f4cf8b]/60 bg-[#0d1522] text-center font-mono text-xs font-bold tracking-[0.2em] text-[#fff3d6] uppercase focus:border-[#7ae6db] focus:outline-none"
                  />
                </label>
                {scoreBoardMode === 'global' ? (
                  <select
                    aria-label="Select cabinet leaderboard"
                    value={globalGame}
                    onChange={(e) => setGlobalGame(e.target.value as ArcadeLeaderboardGameId)}
                    className="min-h-[32px] rounded-[2px] border border-[#2a384c] bg-[#0d1522] px-2 font-mono text-[10px] text-[#e6eaef]"
                  >
                    {ALL_SWITCHABLE_CABINETS.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.num} · {ARCADE_CABINET_META[c.id].title}
                      </option>
                    ))}
                    <option value="drive">09 · {ARCADE_CABINET_META.drive.title}</option>
                    <option value="teaser">Teaser · Signal Runner</option>
                  </select>
                ) : (
                  <button
                    type="button"
                    onClick={async () => {
                      soundEngine.playArcadeClick();
                      const clean = saveArcadeInitials(initials || 'OBS');
                      setInitials(clean);
                      try {
                        await shareOrDownloadScoreCard({
                          gameTitle: 'Orbit Arcade Total',
                          cabinetCode: 'ALL CABINETS',
                          initials: clean,
                          score: totalScore,
                          extraStat: `${arcade.badges.length}/${ARCADE_BADGES.length} BADGES`,
                          locale,
                        });
                        setShareStatus('Total score card exported.');
                      } catch {
                        setShareStatus('Export unavailable.');
                      }
                    }}
                    className="inline-flex min-h-[32px] items-center gap-1 border border-[#f4cf8b]/60 bg-[#1e1508] px-2.5 text-[#fce3ad] hover:bg-[#2c1f0c]"
                  >
                    <Share2 className="h-3 w-3" />
                    Share Total
                  </button>
                )}
              </div>

              {scoreBoardMode === 'local' ? (
                <div className="space-y-1">
                  {leaderboard.map((row, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 border-b border-[#1a222d] py-2 font-mono text-xs tabular-nums last:border-0"
                    >
                      <span className="truncate">
                        <span className="text-[#667282]">0{idx + 1}</span> ·{' '}
                        <strong className="text-[#f0f4f8]">{row.name}</strong>
                      </span>
                      <span className="text-[#939fae]">{row.game}</span>
                      <span className="text-[#eab867]">{formatScore(row.score)}</span>
                    </div>
                  ))}
                  {shareStatus && (
                    <p className="pt-1 font-mono text-[10px] text-[#9ee0d8]">{shareStatus}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-1 font-mono text-xs tabular-nums">
                  {globalLoading && (
                    <p className="py-4 text-center text-[11px] text-[#9fb0c2]">
                      Scanning 86.6 FM leaderboard...
                    </p>
                  )}
                  {globalError && (
                    <p className="py-4 text-center text-[11px] text-rose-300">{globalError}</p>
                  )}
                  {!globalLoading && !globalError && globalRows.length === 0 && (
                    <p className="py-4 text-center text-[11px] text-[#9fb0c2]">
                      No global entries for this cabinet yet. Play a round and post your initials!
                    </p>
                  )}
                  {!globalLoading &&
                    !globalError &&
                    globalRows.map((row, idx) => (
                      <div
                        key={row.id}
                        className="flex items-center justify-between gap-2 border-b border-[#1a222d] py-2 last:border-0"
                      >
                        <span className="truncate">
                          <span className="text-[#667282]">{String(idx + 1).padStart(2, '0')}</span> ·{' '}
                          <strong className="text-[#f0f4f8]">{row.initials}</strong>
                        </span>
                        <span className="text-[#7ae6db]">{formatScore(row.score)}</span>
                      </div>
                    ))}
                </div>
              )}
            </section>

            <section className="space-y-3 border border-[#1f2733] bg-[#0c1118] p-4 sm:p-5">
              <div className="flex items-center justify-between border-b border-[#1a222d] pb-2">
                <div>
                  <p className="font-mono text-[10px] tracking-widest text-[#5ba4a4]">
                    ARCADE BADGES
                  </p>
                  <strong className="text-sm text-[#f0f4f8]">Cosmetic milestones</strong>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#eab867]">
                  {arcade.badges.length} / {ARCADE_BADGES.length}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {ARCADE_BADGES.map((b) => {
                  const has = arcade.badges.includes(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`border p-3 text-xs ${
                        has
                          ? 'border-[#d99b43]/55 bg-[#15120c]'
                          : 'border-[#1a222d] bg-[#080c12] opacity-60'
                      }`}
                    >
                      <strong className="block text-[#f0f4f8]">{b.title}</strong>
                      <small className="text-[11px] text-[#939fae]">{b.desc}</small>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {lobbyTab === 'transmissions' && (
          <section className="space-y-4 border border-[#1f2d30] bg-[#080e11] p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#162326] pb-2.5">
              <div className="flex items-center gap-2">
                <Radio className="h-4 w-4 text-[#5ba4a4]" />
                <div>
                  <span className="block font-mono text-[10px] tracking-widest text-[#5ba4a4]">
                    INTERCEPTED CABINET TRANSMISSIONS
                  </span>
                  <strong className="text-sm text-[#f0f4f8]">Hidden arcade lore fragments</strong>
                </div>
              </div>
              <span className="font-mono text-xs tabular-nums text-[#7cc2be]">
                {unlockedLoreCount} / {ARCADE_LORE_LOGS.length} unsealed
              </span>
            </div>

            {sessionAnomalies.length > 0 && (
              <div className="space-y-1.5 border border-[#5ba4a4]/45 bg-[#061418] p-3">
                <span className="block font-mono text-[10px] tracking-widest text-[#9ee0d8]">
                  LIVE 86.6 FM BLEEDS INTERCEPTED THIS SESSION
                </span>
                <div className="space-y-1">
                  {sessionAnomalies.map((ev) => (
                    <p key={ev.milestone} className="font-mono text-[11px] text-[#dbe5f0]">
                      <span className="text-[#f4cf8b]">[{ev.milestone}]</span> {ev.text}
                    </p>
                  ))}
                </div>
              </div>
            )}

            <div className="grid gap-2.5 md:grid-cols-2">
              {ARCADE_LORE_LOGS.map((log) => {
                const open = log.check(arcade, totalScore);
                return (
                  <article
                    key={log.id}
                    className={`space-y-1 border p-3.5 ${
                      open
                        ? 'border-[#5ba4a4]/50 bg-[#0b171a]'
                        : 'border-[#162226] bg-[#060a0c] opacity-65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                      <span className={open ? 'text-[#7cc2be]' : 'text-[#586a6e]'}>{log.code}</span>
                      {!open && <Lock className="h-3 w-3 shrink-0 text-[#586a6e]" />}
                    </div>
                    <strong className="block text-sm text-[#f0f4f8]">
                      {open ? log.title : '[Encrypted Cabinet Log]'}
                    </strong>
                    <p className="text-xs leading-relaxed text-[#a9bbc0]">
                      {open ? log.body : `Unlock condition: ${log.requirement}.`}
                    </p>
                  </article>
                );
              })}
            </div>

            <div className="space-y-2.5 border-t border-[#162326] pt-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                <span className="tracking-widest text-[#d99b43]">
                  CABINET ↔ SIGNAL_OS CROSS-LINKS (BONUS SECRETS)
                </span>
                <span className="tabular-nums text-[#eab867]">
                  {unlockedSecrets.length} / {ARCADE_MYSTERY_SECRETS.length} ACTIVE
                </span>
              </div>
              <div className="grid gap-2.5 md:grid-cols-3">
                {ARCADE_MYSTERY_SECRETS.map((sec) => {
                  const open = unlockedSecrets.includes(sec.id);
                  return (
                    <div
                      key={sec.id}
                      className={`space-y-1 border p-3 font-mono text-[11px] ${
                        open
                          ? 'border-[#d99b43]/60 bg-[#15110a]'
                          : 'border-[#1a252a] bg-[#06090c] opacity-65'
                      }`}
                    >
                      <span
                        className={`block text-[10px] ${
                          open ? 'text-[#eab867]' : 'text-[#5b6c73]'
                        }`}
                      >
                        {open ? '✓ UNSEALED' : sec.gameLabel}
                      </span>
                      <strong className="block font-sans text-xs text-[#f0f4f8]">
                        {open ? sec.title : 'Encrypted ROM Trigger'}
                      </strong>
                      <p className="font-sans text-[11px] text-[#9ab0b8]">
                        {open
                          ? sec.loreExcerpt
                          : `Reach score ${sec.threshold}+ to intercept hidden SignalOS command.`}
                      </p>
                      {open && (
                        <code className="mt-1 inline-block border border-[#3a2d1b] bg-[#07090d] px-2 py-0.5 text-[10px] text-[#eab867]">
                          &gt; {sec.terminalCmd}
                        </code>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}
      </div>

      {showCab09Modal && !arcade.cabinet09Unlocked && (
        <Cabinet09Modal
          arcade={arcade}
          totalScore={totalScore}
          onClose={() => setShowCab09Modal(false)}
          onCaptureFlicker={() => onCaptureCab09Flicker?.()}
          onUnlock={() => {
            onUnlockCabinet09?.();
            setShowCab09Modal(false);
            openCabinet('drive');
          }}
          onJumpToCabinet={(id) => openCabinet(id)}
        />
      )}
    </div>
  );
}
