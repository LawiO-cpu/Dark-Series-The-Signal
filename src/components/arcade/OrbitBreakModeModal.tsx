import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  FastForward,
  Gamepad2,
  Play,
  Radio,
  RotateCcw,
  Share2,
  Shuffle,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ARCADE_CABINET_META } from '../../data/world';
import type { ArcadeGameId } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';
import { trackArcadeEvent } from '../../telemetry/telemetryClient';
import { useGamepad } from '../../hooks/useGamepad';
import {
  createArcadeEngine,
  type ArcadeEngineInstance,
  type ArcadeInputState,
} from './arcadeEngines';
import {
  buildArcadeShareUrl,
  loadArcadeInitials,
  sanitizeArcadeInitials,
  saveArcadeInitials,
  shareOrDownloadScoreCard,
  submitArcadeLeaderboardScore,
} from './arcadeSocial';
import { ArcadeSocialShareBar } from './ArcadeSocialShareBar';
import { useLanguage } from '../../i18n/LanguageContext';

interface OrbitBreakModeModalProps {
  isOpen: boolean;
  audioEnabled: boolean;
  reducedMotion: boolean;
  hasSave?: boolean;
  initialTrioId?: string | null;
  initialGames?: ArcadeGameId[] | null;
  onClose: () => void;
  onEnterMainGame: () => void;
  onOpenFullArcade?: () => void;
}

type Phase = 'intro' | 'playing' | 'intermission' | 'transmission';

interface TrioSpec {
  id: string;
  label: string;
  games: [ArcadeGameId, ArcadeGameId, ArcadeGameId];
}

const BREAK_TRIOS: TrioSpec[] = [
  {
    id: 'action',
    label: 'Action Classics',
    games: ['breakout', 'pong', 'defender'],
  },
  {
    id: 'signals',
    label: 'Night Signals',
    games: ['snake', 'fisher', 'nullascii'],
  },
  {
    id: 'deep',
    label: 'Deep Blackwood',
    games: ['maze', 'snake', 'drive'],
  },
];

const CAB_NUMS: Record<ArcadeGameId, string> = {
  maze: '00',
  runner: '01',
  breakout: '02',
  pong: '03',
  snake: '04',
  fisher: '05',
  defender: '07',
  nullascii: '08',
  drive: '09',
};

const INTERMISSION_SEC = 3.2;
const REDIRECT_COUNTDOWN_SEC = 3.5;
const W = 960;
const H = 540;

/** Target hi-score per cabinet that unlocks the direct Signal 1986 redirect. */
const CABINET_TARGET_HISCORES: Record<ArcadeGameId, number> = {
  maze: 350,
  runner: 280,
  breakout: 260,
  pong: 220,
  snake: 220,
  fisher: 250,
  defender: 300,
  nullascii: 200,
  drive: 250,
};

const DRAG_CABINETS = new Set<ArcadeGameId>(['breakout', 'pong', 'defender', 'fisher', 'drive']);
const SWIPE_CABINETS = new Set<ArcadeGameId>(['maze', 'snake']);

interface RoundResult {
  gameId: ArcadeGameId;
  score: number;
  endedBy: 'hiscore' | 'gameover' | 'skip';
}

export const OrbitBreakModeModal: React.FC<OrbitBreakModeModalProps> = ({
  isOpen,
  audioEnabled,
  reducedMotion,
  hasSave = false,
  initialTrioId = null,
  initialGames = null,
  onClose,
  onEnterMainGame,
  onOpenFullArcade,
}) => {
  const { locale, t } = useLanguage();
  const customTrio = useMemo<TrioSpec | null>(() => {
    if (!initialGames || initialGames.length !== 3) return null;
    return {
      id: 'shared',
      label: 'Shared Trio',
      games: [initialGames[0], initialGames[1], initialGames[2]],
    };
  }, [initialGames]);

  const trioPool = useMemo(
    () => (customTrio ? [customTrio, ...BREAK_TRIOS] : BREAK_TRIOS),
    [customTrio]
  );

  const [phase, setPhase] = useState<Phase>('intro');
  const [trioIdx, setTrioIdx] = useState(() => {
    if (customTrio) return 0;
    if (!initialTrioId) return 0;
    const found = BREAK_TRIOS.findIndex((t) => t.id === initialTrioId);
    return found >= 0 ? found : 0;
  });
  const [shareOpen, setShareOpen] = useState(false);
  const [roundIdx, setRoundIdx] = useState(0);
  const [roundScore, setRoundScore] = useState(0);
  const [intermissionLeft, setIntermissionLeft] = useState(INTERMISSION_SEC);
  const [results, setResults] = useState<RoundResult[]>([]);
  const [hiScoreUnlocked, setHiScoreUnlocked] = useState(false);
  const [hiScoreGameId, setHiScoreGameId] = useState<ArcadeGameId | null>(null);
  const [redirectLeft, setRedirectLeft] = useState<number | null>(null);
  const [muted, setMuted] = useState(!audioEnabled);
  const [coinSeq, setCoinSeq] = useState(0);
  const [stickPose, setStickPose] = useState<'center' | 'left' | 'right' | 'up' | 'down'>('center');

  // Share / leaderboard state on finale
  const [initials, setInitials] = useState(() => loadArcadeInitials());
  const [posting, setPosting] = useState(false);
  const [postMsg, setPostMsg] = useState<string | null>(null);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ArcadeEngineInstance | null>(null);
  const rafRef = useRef<number>(0);
  const lastTsRef = useRef<number>(0);
  const intermissionRef = useRef<number>(INTERMISSION_SEC);
  const redirectLeftRef = useRef<number | null>(null);
  const redirectFiredRef = useRef(false);
  const roundFinalizedRef = useRef(false);
  const phaseRef = useRef<Phase>('intro');
  const roundIdxRef = useRef(0);
  const resultsRef = useRef<RoundResult[]>([]);
  const mutedRef = useRef(!audioEnabled);
  const reducedMotionRef = useRef(reducedMotion);
  const inputRef = useRef<ArcadeInputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    action: false,
    mouseX: null,
    mouseY: null,
  });
  const swipeStartRef = useRef<{ x: number; y: number; time: number } | null>(null);
  const hudSyncTsRef = useRef(0);

  const activeTrio = trioPool[trioIdx % trioPool.length];
  const breakShareUrl = useMemo(
    () =>
      buildArcadeShareUrl(
        activeTrio.id === 'shared'
          ? { kind: 'break', games: [...activeTrio.games] }
          : { kind: 'break', trioId: activeTrio.id }
      ),
    [activeTrio]
  );
  const currentGameId = activeTrio.games[roundIdx] ?? activeTrio.games[0];
  const currentMeta = ARCADE_CABINET_META[currentGameId];
  const currentTarget = CABINET_TARGET_HISCORES[currentGameId];
  const nextGameId = activeTrio.games[roundIdx + 1] ?? null;
  const nextMeta = nextGameId ? ARCADE_CABINET_META[nextGameId] : null;

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    roundIdxRef.current = roundIdx;
  }, [roundIdx]);
  useEffect(() => {
    resultsRef.current = results;
  }, [results]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    reducedMotionRef.current = reducedMotion;
  }, [reducedMotion]);

  const breakOpenTrackedRef = useRef(false);
  useEffect(() => {
    if (isOpen && !breakOpenTrackedRef.current) {
      breakOpenTrackedRef.current = true;
      trackArcadeEvent({ kind: 'break_open', trioId: activeTrio.id });
    } else if (!isOpen) {
      breakOpenTrackedRef.current = false;
    }
  }, [isOpen, activeTrio.id]);

  const playSfx = useCallback((fn: () => void) => {
    if (mutedRef.current) return;
    if (soundEngine.isEnabled()) fn();
  }, []);

  const totalScore = useMemo(
    () => results.reduce((sum, r) => sum + r.score, 0),
    [results]
  );

  const topRound = useMemo(() => {
    if (results.length === 0) return null;
    return results.reduce((best, r) => (r.score > best.score ? r : best), results[0]);
  }, [results]);

  const cancelRedirect = useCallback(() => {
    redirectLeftRef.current = null;
    redirectFiredRef.current = false;
    setRedirectLeft(null);
  }, []);

  const finalizeRound = useCallback(
    (endedBy: 'hiscore' | 'gameover' | 'skip', explicitScore?: number) => {
      if (roundFinalizedRef.current) return;
      roundFinalizedRef.current = true;
      const gId = activeTrio.games[roundIdxRef.current] ?? activeTrio.games[0];
      const finalScore = Math.max(
        0,
        Math.floor(explicitScore ?? engineRef.current?.getHud().score ?? 0)
      );
      const nextResults = [
        ...resultsRef.current.slice(0, roundIdxRef.current),
        { gameId: gId, score: finalScore, endedBy },
      ];
      resultsRef.current = nextResults;
      setResults(nextResults);
      setRoundScore(finalScore);

      trackArcadeEvent({
        kind: 'break_round',
        trioId: activeTrio.id,
        gameId: gId,
        endedBy,
        score: finalScore,
      });

      if (endedBy === 'hiscore') {
        const sumScore = nextResults.reduce((acc, r) => acc + r.score, 0);
        trackArcadeEvent({
          kind: 'break_trio_complete',
          trioId: activeTrio.id,
          totalScore: sumScore,
        });
        setHiScoreUnlocked(true);
        setHiScoreGameId(gId);
        redirectLeftRef.current = REDIRECT_COUNTDOWN_SEC;
        redirectFiredRef.current = false;
        setRedirectLeft(REDIRECT_COUNTDOWN_SEC);
        playSfx(() => soundEngine.playArcadeNewBest());
        setPostMsg(null);
        setShareMsg(null);
        setPhase('transmission');
      } else if (roundIdxRef.current >= 2) {
        const sumScore = nextResults.reduce((acc, r) => acc + r.score, 0);
        trackArcadeEvent({
          kind: 'break_trio_complete',
          trioId: activeTrio.id,
          totalScore: sumScore,
        });
        cancelRedirect();
        playSfx(() => soundEngine.playArcadeRoundClear(roundIdxRef.current));
        setPostMsg(null);
        setShareMsg(null);
        setPhase('transmission');
      } else {
        playSfx(() => soundEngine.playArcadeRoundClear(roundIdxRef.current));
        intermissionRef.current = INTERMISSION_SEC;
        setIntermissionLeft(INTERMISSION_SEC);
        setPhase('intermission');
      }
    },
    [activeTrio.games, activeTrio.id, cancelRedirect, playSfx]
  );

  const mountRound = useCallback(
    (idx: number, gameId: ArcadeGameId) => {
      const eng = createArcadeEngine(gameId);
      engineRef.current = eng;
      roundFinalizedRef.current = false;
      cancelRedirect();
      inputRef.current = {
        left: false,
        right: false,
        up: false,
        down: false,
        action: false,
        mouseX: null,
        mouseY: null,
      };
      setStickPose('center');
      setRoundIdx(idx);
      roundIdxRef.current = idx;
      setRoundScore(0);
      setCoinSeq((n) => n + 1);
      setPhase('playing');
      trackArcadeEvent({
        kind: 'break_start',
        trioId: activeTrio.id,
        gameId,
      });
      // Give Breakout an immediate clean launch pulse so full cabinets start snappy
      if (gameId === 'breakout') {
        eng.onKeyPress('action');
      }
    },
    [activeTrio.id, cancelRedirect]
  );

  const startBreakRun = useCallback(
    (overrideTrioIdx?: number, startRoundIdx = 0) => {
      const chosenIdx = overrideTrioIdx ?? trioIdx;
      const trio = trioPool[chosenIdx % trioPool.length];
      resultsRef.current = [];
      setResults([]);
      setHiScoreUnlocked(false);
      setHiScoreGameId(null);
      cancelRedirect();
      setPostMsg(null);
      setShareMsg(null);
      setShareOpen(false);
      playSfx(() => soundEngine.playArcadeCoin());
      const safeIdx = Math.max(0, Math.min(2, startRoundIdx));
      mountRound(safeIdx, trio.games[safeIdx]);
    },
    [cancelRedirect, mountRound, playSfx, trioIdx, trioPool]
  );

  const retryCurrentRound = useCallback(() => {
    const idx = roundIdxRef.current;
    const gId = activeTrio.games[idx] ?? activeTrio.games[0];
    playSfx(() => soundEngine.playArcadeCoin());
    mountRound(idx, gId);
  }, [activeTrio.games, mountRound, playSfx]);

  const advanceToNextRound = useCallback(() => {
    const nextIdx = roundIdxRef.current + 1;
    if (nextIdx >= 3) {
      setPhase('transmission');
      return;
    }
    const nextId = activeTrio.games[nextIdx];
    playSfx(() => soundEngine.playArcadeClick());
    mountRound(nextIdx, nextId);
  }, [activeTrio.games, mountRound, playSfx]);

  const shuffleLineup = useCallback(() => {
    playSfx(() => soundEngine.playArcadeClick());
    setTrioIdx((prev) => (prev + 1) % trioPool.length);
  }, [playSfx, trioPool.length]);

  // Keep intro attract canvas alive with Round 1's actual engine attract screen
  useEffect(() => {
    if (!isOpen || phase !== 'intro') return;
    engineRef.current = createArcadeEngine(activeTrio.games[0]);
    lastTsRef.current = performance.now();
  }, [isOpen, phase, activeTrio.games]);

  // Main animation loop for intro attract, live play, and intermission countdown
  useEffect(() => {
    if (!isOpen) return;
    let alive = true;

    const tick = (ts: number) => {
      if (!alive) return;
      const rawDt = (ts - (lastTsRef.current || ts)) / 1000;
      lastTsRef.current = ts;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');

      if (phaseRef.current === 'intro' && ctx && engineRef.current) {
        if (engineRef.current.drawAttract) {
          engineRef.current.drawAttract(ctx, reducedMotionRef.current ? 1.2 : ts / 1000);
        } else {
          engineRef.current.draw(ctx);
        }
      } else if (phaseRef.current === 'playing' && ctx && engineRef.current) {
        engineRef.current.update(dt, inputRef.current);
        engineRef.current.draw(ctx);

        const hud = engineRef.current.getHud();
        const activeId = activeTrio.games[roundIdxRef.current] ?? activeTrio.games[0];
        const targetScore = CABINET_TARGET_HISCORES[activeId];

        if (ts - hudSyncTsRef.current > 80) {
          hudSyncTsRef.current = ts;
          setRoundScore(Math.max(0, Math.floor(hud.score)));
        }

        if (hud.score >= targetScore) {
          finalizeRound('hiscore', hud.score);
        } else if (hud.gameOver) {
          finalizeRound('gameover', hud.score);
        }
      } else if (phaseRef.current === 'intermission') {
        intermissionRef.current = Math.max(0, intermissionRef.current - dt);
        if (ts - hudSyncTsRef.current > 80) {
          hudSyncTsRef.current = ts;
          setIntermissionLeft(intermissionRef.current);
        }
        if (intermissionRef.current <= 0) {
          const nextIdx = roundIdxRef.current + 1;
          if (nextIdx < 3) {
            mountRound(nextIdx, activeTrio.games[nextIdx]);
          } else {
            setPhase('transmission');
          }
        }
      } else if (phaseRef.current === 'transmission' && redirectLeftRef.current !== null) {
        redirectLeftRef.current = Math.max(0, redirectLeftRef.current - dt);
        if (ts - hudSyncTsRef.current > 80) {
          hudSyncTsRef.current = ts;
          setRedirectLeft(redirectLeftRef.current);
        }
        if (redirectLeftRef.current <= 0 && !redirectFiredRef.current) {
          redirectFiredRef.current = true;
          redirectLeftRef.current = null;
          setRedirectLeft(null);
          onEnterMainGame();
          return;
        }
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    lastTsRef.current = performance.now();
    rafRef.current = window.requestAnimationFrame(tick);
    return () => {
      alive = false;
      window.cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, activeTrio.games, finalizeRound, mountRound, onEnterMainGame]);

  // Keyboard bindings scoped cleanly to modal when open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (phaseRef.current === 'intro' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        startBreakRun();
        return;
      }

      if (phaseRef.current === 'intermission' && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        advanceToNextRound();
        return;
      }

      if (phaseRef.current !== 'playing') return;

      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'arrowleft' || k === 'a') {
        inputRef.current.left = true;
        setStickPose('left');
        if (!e.repeat) engineRef.current?.onKeyPress('left');
      } else if (k === 'arrowright' || k === 'd') {
        inputRef.current.right = true;
        setStickPose('right');
        if (!e.repeat) engineRef.current?.onKeyPress('right');
      } else if (k === 'arrowup' || k === 'w') {
        inputRef.current.up = true;
        setStickPose('up');
        if (!e.repeat) engineRef.current?.onKeyPress('up');
      } else if (k === 'arrowdown' || k === 's') {
        inputRef.current.down = true;
        setStickPose('down');
        if (!e.repeat) engineRef.current?.onKeyPress('down');
      } else if (k === ' ' || k === 'enter') {
        inputRef.current.action = true;
        if (!e.repeat) engineRef.current?.onKeyPress('action');
      } else if (k === '1' || k === '2' || k === '3' || k === '4') {
        const keyMap: Record<string, 'up' | 'right' | 'down' | 'left'> = {
          '1': 'up',
          '2': 'right',
          '3': 'down',
          '4': 'left',
        };
        engineRef.current?.onKeyPress(keyMap[k]);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') {
        inputRef.current.left = false;
        if (!inputRef.current.right) setStickPose('center');
      } else if (k === 'arrowright' || k === 'd') {
        inputRef.current.right = false;
        if (!inputRef.current.left) setStickPose('center');
      } else if (k === 'arrowup' || k === 'w') {
        inputRef.current.up = false;
        if (!inputRef.current.down) setStickPose('center');
      } else if (k === 'arrowdown' || k === 's') {
        inputRef.current.down = false;
        if (!inputRef.current.up) setStickPose('center');
      } else if (k === ' ' || k === 'enter') {
        inputRef.current.action = false;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isOpen, onClose, startBreakRun, advanceToNextRound]);

  // Gamepad parity for Break Mode
  useGamepad({
    enabled: isOpen && phase === 'playing',
    onAction: (action) => {
      if (phaseRef.current !== 'playing') return;
      if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
        engineRef.current?.onKeyPress(action);
        setStickPose(action);
      } else if (action === 'confirm' || action === 'triggerRight') {
        engineRef.current?.onKeyPress('action');
      } else if (action === 'back') {
        onClose();
      }
    },
  });

  // Pointer helpers mapped to 960x540 internal canvas coords
  const mapPointer = useCallback((clientX: number, clientY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0 || rect.height <= 0) return null;
    return {
      x: Math.max(0, Math.min(W, ((clientX - rect.left) / rect.width) * W)),
      y: Math.max(0, Math.min(H, ((clientY - rect.top) / rect.height) * H)),
    };
  }, []);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const pt = mapPointer(e.clientX, e.clientY);
    if (!pt) return;
    inputRef.current.mouseX = pt.x;
    inputRef.current.mouseY = pt.y;
    swipeStartRef.current = { x: pt.x, y: pt.y, time: performance.now() };
    engineRef.current?.onCanvasClick(pt.x, pt.y);
    if (currentGameId === 'breakout' || currentGameId === 'defender' || currentGameId === 'drive') {
      inputRef.current.action = true;
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const pt = mapPointer(e.clientX, e.clientY);
    if (!pt) return;
    if (DRAG_CABINETS.has(currentGameId)) {
      inputRef.current.mouseX = pt.x;
      inputRef.current.mouseY = pt.y;
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    inputRef.current.action = false;
    if (phase !== 'playing' || !SWIPE_CABINETS.has(currentGameId)) return;
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!start) return;
    const pt = mapPointer(e.clientX, e.clientY);
    if (!pt) return;
    const dx = pt.x - start.x;
    const dy = pt.y - start.y;
    if (Math.hypot(dx, dy) < 28) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    engineRef.current?.onKeyPress(dir);
    setStickPose(dir);
    window.setTimeout(() => setStickPose('center'), 160);
  };

  const setPadHold = (dir: 'left' | 'right' | 'up' | 'down' | 'action', pressed: boolean) => {
    if (dir === 'action') {
      inputRef.current.action = pressed;
      if (pressed) {
        playSfx(() => soundEngine.playArcadeClick());
        engineRef.current?.onKeyPress('action');
      }
      return;
    }
    inputRef.current[dir] = pressed;
    if (pressed) {
      setStickPose(dir);
      playSfx(() => soundEngine.playArcadeClick());
      engineRef.current?.onKeyPress(dir);
    } else {
      setStickPose('center');
    }
  };

  const handlePostBestScore = async () => {
    if (!topRound || topRound.score <= 0 || posting) return;
    const clean = saveArcadeInitials(initials);
    setInitials(clean);
    setPosting(true);
    setPostMsg(null);
    const res = await submitArcadeLeaderboardScore({
      gameId: topRound.gameId,
      initials: clean,
      score: topRound.score,
    });
    setPosting(false);
    if (res.ok) {
      setPostMsg(`Logged ${clean} · ${topRound.score} on ${ARCADE_CABINET_META[topRound.gameId].title}`);
      playSfx(() => soundEngine.playArcadeRoundClear(2));
    } else {
      setPostMsg(`Could not post: ${res.error}`);
    }
  };

  const handleShareCard = async () => {
    const clean = saveArcadeInitials(initials);
    setInitials(clean);
    setShareMsg(null);
    try {
      const res = await shareOrDownloadScoreCard({
        gameTitle: 'Break Mode · 3 Cabinets',
        cabinetCode: 'ORBIT ARCADE · 1986',
        initials: clean,
        score: totalScore,
        extraStat: activeTrio.games.map((g) => `CAB ${CAB_NUMS[g]}`).join(' · '),
        rivalLabel: t.share.cardChallenge,
        locale,
      });
      setShareMsg(res.method === 'shared' ? 'Score card shared.' : 'Score card PNG downloaded.');
    } catch {
      setShareMsg('Could not export score card.');
    }
  };

  if (!isOpen) return null;

  const progressPct = Math.max(0, Math.min(100, (roundScore / Math.max(1, currentTarget)) * 100));

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center overflow-hidden bg-[#030508]/94 p-1.5 sm:p-2.5"
      role="dialog"
      aria-modal="true"
      aria-label="Orbit Arcade 1986 Full Cabinets"
    >
      <div className="arcade-cabinet-shell relative flex max-h-[calc(100dvh-12px)] w-full max-w-[900px] flex-col overflow-hidden rounded-[12px] shadow-[0_32px_90px_rgba(0,0,0,0.92)] sm:max-h-[calc(100dvh-20px)]">
        {/* Backlit Marquee Header with Symmetric Speaker Grilles */}
        <header className="arcade-marquee-lightbox relative flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 sm:px-4 sm:py-2">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <div aria-hidden="true" className="arcade-speaker-grille hidden h-6 w-9 shrink-0 rounded-[4px] sm:block" />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 font-mono text-[9px] font-semibold tracking-[0.16em] text-[#7ae6db] uppercase">
                <Radio className="h-3 w-3 shrink-0 text-[#f4cf8b]" />
                <span className="truncate">ORBIT ARCADE · 1986 · FULL CABINETS</span>
              </div>
              <h2 className="arcade-marquee-title truncate font-display text-base font-bold leading-tight tracking-[0.06em] text-[#fff2d4] sm:text-xl">
                {phase === 'intro'
                  ? `${t.arcade.breakTitle} · ${activeTrio.label.toUpperCase()}`
                  : phase === 'transmission'
                  ? hiScoreUnlocked
                    ? 'HI-SCORE BROKEN · SIGNAL LOCKED'
                    : t.arcade.breakCompleteHeader
                  : `CAB ${CAB_NUMS[currentGameId]} · ${currentMeta.title}`}
              </h2>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* 3-Round Progress Pips */}
            <div className="hidden items-center gap-1 rounded-[6px] border border-[#243244] bg-[#060a11] px-2 py-1 font-mono text-[9px] tracking-[0.1em] sm:flex">
              {activeTrio.games.map((gid, i) => {
                const done = i < results.length;
                const active = phase === 'playing' && i === roundIdx;
                return (
                  <span
                    key={`${gid}-${i}`}
                    className={`rounded-[3px] px-1.5 py-0.5 font-bold transition-colors ${
                      done
                        ? 'bg-[#5ba4a4]/25 text-[#9ee0d8]'
                        : active
                        ? 'bg-[#e8ac4e] text-[#0b0d12]'
                        : 'text-[#6c7c90]'
                    }`}
                  >
                    R{i + 1}
                  </span>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                playSfx(() => soundEngine.playArcadeClick());
                setShareOpen((o) => !o);
              }}
              aria-label="Share Break Mode click-to-play link"
              aria-expanded={shareOpen}
              className={`inline-flex h-9 items-center gap-1 rounded-[7px] border px-2 font-mono text-[9px] font-bold tracking-[0.1em] uppercase transition ${
                shareOpen
                  ? 'border-[#f4cf8b] bg-[#211708] text-[#fce3ad]'
                  : 'border-[#2a394c] bg-[#0b111a] text-[#9ee0d8] hover:border-[#7ae6db]/70'
              }`}
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t.arcade.shareBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute Break Mode audio' : 'Mute Break Mode audio'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] border border-[#2a394c] bg-[#0b111a] text-[#cbd5e1] transition hover:border-[#f4cf8b]/60 hover:text-[#f4cf8b]"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Break Mode"
              className="inline-flex h-9 w-9 items-center justify-center rounded-[7px] border border-[#2a394c] bg-[#0b111a] text-[#cbd5e1] transition hover:border-[#e87966]/70 hover:text-[#ffaea0]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Header Social Click-to-Play Drawer */}
        {shareOpen && (
          <div className="border-b border-[#223244] bg-[#050911] px-3 py-2 sm:px-5">
            <ArcadeSocialShareBar
              compact
              url={breakShareUrl}
              title={`Orbit Arcade 1986 — ${t.arcade.breakTitle} (${activeTrio.label})`}
              text={t.arcade.breakShareText}
              onExportPng={handleShareCard}
            />
          </div>
        )}

        {/* Viewport-Fitted Non-Scrolling Cabinet Body */}
        <div className="flex min-h-0 flex-1 flex-col justify-between gap-1.5 overflow-hidden px-2 py-1.5 sm:gap-2 sm:px-3.5 sm:py-2">
          {/* HUD Strip during active full-cabinet play (tracks target hi-score -> Signal 1986) */}
          {phase === 'playing' && (
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[7px] border border-[#223042] bg-[#060a12] px-2.5 py-1 font-mono text-[10px]">
              <div className="flex items-center gap-3">
                <span className="font-bold tracking-[0.14em] text-[#f4cf8b]">
                  CAB {roundIdx + 1}/3
                </span>
                <span className="text-[#9ee0d8] tabular-nums">
                  {t.arcade.scoreLabel} {roundScore.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="text-[#f4cf8b] tabular-nums">
                  HI-SCORE TARGET {currentTarget.toLocaleString()}
                </span>
                <button
                  type="button"
                  onClick={() => finalizeRound('skip')}
                  className="inline-flex items-center gap-1 rounded-[4px] border border-[#2c3c50] bg-[#0d1521] px-2 py-0.5 text-[9px] tracking-[0.1em] text-[#9fb2c7] uppercase transition hover:border-[#7ae6db]/60 hover:text-[#9ee0d8]"
                >
                  {roundIdx >= 2 ? 'Summary' : t.arcade.skipBtn}
                  <FastForward className="h-3 w-3" />
                </button>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-[#111926]">
                <div
                  className="h-full transition-[width] duration-100"
                  style={{
                    width: `${progressPct}%`,
                    background:
                      progressPct >= 75
                        ? 'linear-gradient(90deg,#f4cf8b,#ffe49e)'
                        : 'linear-gradient(90deg,#5ce1d4,#f4cf8b)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Recessed Curved CRT Screen Well — dynamically sized to fit viewport height with zero scrolling */}
          <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden">
            <div
              className={`arcade-crt-well relative mx-auto w-full rounded-[12px] p-1 sm:p-1.5 ${
                shareOpen
                  ? 'max-w-[min(820px,calc((100dvh_-_295px)_*_16_/_9))]'
                  : phase === 'playing'
                  ? 'max-w-[min(820px,calc((100dvh_-_215px)_*_16_/_9))]'
                  : 'max-w-[min(820px,calc((100dvh_-_175px)_*_16_/_9))]'
              }`}
            >
              <div
                key={`${currentGameId}-${coinSeq}-${phase === 'playing' ? 'p' : 'i'}`}
                className={`arcade-crt-screen relative aspect-[16/9] w-full overflow-hidden rounded-[9px] bg-[#04070d] ${
                  phase === 'playing' && !reducedMotion ? 'arcade-crt-poweron' : ''
                }`}
              >
              <canvas
                ref={canvasRef}
                width={W}
                height={H}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={() => {
                  inputRef.current.action = false;
                  swipeStartRef.current = null;
                }}
                className="h-full w-full touch-none select-none object-contain"
              />
              <div aria-hidden="true" className="arcade-crt-glass pointer-events-none absolute inset-0" />

              {/* INTRO OVERLAY */}
              {phase === 'intro' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#04070e]/88 px-4 py-3 text-center">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.22em] text-[#7ae6db] uppercase">
                    {t.arcade.breakEyebrow}
                  </p>
                  <h3 className="arcade-marquee-title mt-1 font-display text-2xl font-bold tracking-[0.06em] text-[#fff2d4] sm:text-4xl">
                    {t.arcade.breakTitle}
                  </h3>
                  <p className="mt-1 max-w-md text-xs leading-relaxed text-[#b8c6d6] sm:text-sm">
                    {t.arcade.breakSub}
                  </p>

                  {/* Queued 3-Cabinet Full Lineup (tap any card to launch directly) */}
                  <div className="mt-3 grid w-full max-w-[600px] grid-cols-3 gap-1.5 sm:gap-2.5">
                    {activeTrio.games.map((gid, i) => {
                      const meta = ARCADE_CABINET_META[gid];
                      const target = CABINET_TARGET_HISCORES[gid];
                      return (
                        <button
                          key={`${gid}-${i}`}
                          type="button"
                          onClick={() => startBreakRun(trioIdx, i)}
                          className="rounded-[7px] border border-[#2a3b4f] bg-[#09111c]/95 px-2 py-2 text-left transition hover:border-[#f4cf8b]/75 hover:bg-[#101a28] sm:px-3"
                        >
                          <span className="block font-mono text-[8px] font-bold tracking-[0.14em] text-[#7ae6db] sm:text-[9px]">
                            R{i + 1} · CAB {CAB_NUMS[gid]}
                          </span>
                          <span className="mt-0.5 block truncate font-display text-xs font-bold text-[#fff2d4] sm:text-sm">
                            {meta.title}
                          </span>
                          <span className="mt-0.5 hidden truncate font-mono text-[8px] text-[#f4cf8b] sm:block">
                            FULL · HI-SCORE {target}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => startBreakRun()}
                      className="arcade-dome-btn-amber inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[8px] px-5 py-2.5 font-mono text-[11px] font-bold tracking-[0.16em] uppercase"
                    >
                      <Play className="h-3.5 w-3.5 fill-current" />
                      {t.arcade.startBreakBtn}
                    </button>
                    <button
                      type="button"
                      onClick={shuffleLineup}
                      className="arcade-dome-btn-teal inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[8px] px-3.5 py-2 font-mono text-[10px] font-bold tracking-[0.12em] uppercase"
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      {t.arcade.shuffleBtn} ({activeTrio.label})
                    </button>
                  </div>
                </div>
              )}

              {/* INTERMISSION OVERLAY */}
              {phase === 'intermission' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#04070e]/92 px-4 py-4 text-center">
                  <p className="font-mono text-[10px] font-semibold tracking-[0.2em] text-[#7ae6db] uppercase">
                    CAB {CAB_NUMS[currentGameId]} · TARGET {currentTarget.toLocaleString()} PTS
                  </p>
                  <p className="mt-1 font-display text-3xl font-bold text-[#f4cf8b] tabular-nums sm:text-4xl">
                    {roundScore.toLocaleString()} PTS
                  </p>
                  {nextMeta && nextGameId && (
                    <div className="mt-3 w-full max-w-[420px] rounded-[8px] border border-[#2a3b4f] bg-[#08101b] p-3">
                      <span className="font-mono text-[9px] font-bold tracking-[0.16em] text-[#f4cf8b] uppercase">
                        {t.arcade.nextUp} · CAB {CAB_NUMS[nextGameId]} · HI-SCORE {CABINET_TARGET_HISCORES[nextGameId]}
                      </span>
                      <p className="mt-0.5 font-display text-xl font-bold text-[#fff2d4]">
                        {nextMeta.title}
                      </p>
                      <p className="mt-1 font-mono text-[9px] tracking-[0.08em] text-[#9ee0d8]">
                        {nextMeta.controlHint}
                      </p>
                    </div>
                  )}
                  <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={retryCurrentRound}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-[8px] border border-[#32465d] bg-[#0c1420] px-4 py-2 font-mono text-[10px] font-bold tracking-[0.12em] text-[#cbd5e1] uppercase transition hover:border-[#7ae6db] hover:text-[#9ee0d8]"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      Retry
                    </button>
                    <button
                      type="button"
                      onClick={advanceToNextRound}
                      className="arcade-dome-btn-amber inline-flex min-h-[42px] items-center gap-2 rounded-[8px] px-5 py-2 font-mono text-[10px] font-bold tracking-[0.16em] uppercase"
                    >
                      {t.arcade.nextCabinetBtn} ({intermissionLeft.toFixed(1)}s)
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {/* FINALE TRANSMISSION OVERLAY (AUTO-REDIRECTS ON HI-SCORE INTO DARK SERIES GAME) */}
              {phase === 'transmission' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center overflow-hidden bg-[#04070e]/95 px-3 py-2 text-center sm:px-5">
                  <p className="font-mono text-[9px] font-semibold tracking-[0.2em] text-[#7ae6db] uppercase">
                    {hiScoreUnlocked && hiScoreGameId
                      ? `HI-SCORE PASSED ON ${ARCADE_CABINET_META[hiScoreGameId].title.toUpperCase()} · SIGNAL 1986 UNLOCKED`
                      : t.arcade.carrierLocked}
                  </p>
                  <h3 className="arcade-marquee-title mt-0.5 font-display text-xl font-bold text-[#fff2d4] sm:text-3xl">
                    {hiScoreUnlocked
                      ? `${roundScore.toLocaleString()} PTS · NEW HI-SCORE`
                      : `${t.arcade.totalLabel}: ${totalScore.toLocaleString()} PTS`}
                  </h3>

                  <div className="mt-2 grid w-full max-w-[520px] grid-cols-3 gap-1.5 sm:gap-2">
                    {activeTrio.games.map((gid, i) => {
                      const row = results[i];
                      const hit = row?.endedBy === 'hiscore';
                      return (
                        <div
                          key={`${gid}-res-${i}`}
                          className={`rounded-[6px] border px-2 py-1 text-center sm:py-1.5 ${
                            hit
                              ? 'border-[#f4cf8b]/80 bg-[#1a1306]'
                              : 'border-[#26364a] bg-[#08101a]'
                          }`}
                        >
                          <span className="block font-mono text-[8px] tracking-[0.12em] text-[#7ae6db]">
                            R{i + 1} · CAB {CAB_NUMS[gid]}
                          </span>
                          <span className="block truncate text-[10px] font-semibold text-[#e6eaef]">
                            {ARCADE_CABINET_META[gid].title}
                          </span>
                          <span className="block font-mono text-xs font-bold text-[#f4cf8b] tabular-nums">
                            {(row?.score ?? 0).toLocaleString()}
                            {hit ? ' ★' : ` / ${CABINET_TARGET_HISCORES[gid]}`}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* Primary Forward CTA into overall DARK Series game */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        cancelRedirect();
                        playSfx(() => soundEngine.playArcadeCoin());
                        onEnterMainGame();
                      }}
                      className="arcade-dome-btn-amber inline-flex min-h-[40px] items-center justify-center gap-2 rounded-[8px] px-5 py-2 font-mono text-[10px] font-bold tracking-[0.15em] uppercase sm:min-h-[44px] sm:px-6 sm:text-[11px]"
                    >
                      <Radio className="h-3.5 w-3.5" />
                      {redirectLeft !== null
                        ? `Entering Signal 1986 (${Math.ceil(redirectLeft)}s)…`
                        : hasSave
                        ? t.arcade.continueMainBtn
                        : t.arcade.enterMainBtn}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    {redirectLeft !== null && (
                      <button
                        type="button"
                        onClick={cancelRedirect}
                        className="inline-flex min-h-[40px] items-center justify-center rounded-[8px] border border-[#3a4f66] bg-[#0e1826] px-3.5 py-2 font-mono text-[10px] font-bold tracking-[0.12em] text-[#cbd5e1] uppercase transition hover:border-[#7ae6db] hover:text-[#9ee0d8] sm:min-h-[44px]"
                      >
                        Stay &amp; Shuffle
                      </button>
                    )}
                  </div>

                  {/* Social initials + Share + Post Top 10 */}
                  <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                    <label className="inline-flex items-center gap-1.5 rounded-[6px] border border-[#2a394c] bg-[#0a121d] px-2 py-1 font-mono text-[9px] text-[#9fb2c7]">
                      <span>ID</span>
                      <input
                        type="text"
                        maxLength={3}
                        value={initials}
                        onChange={(e) => setInitials(sanitizeArcadeInitials(e.target.value))}
                        onBlur={() => setInitials(saveArcadeInitials(initials))}
                        aria-label="3-letter arcade initials"
                        className="w-10 bg-transparent text-center font-mono text-[11px] font-bold tracking-[0.18em] text-[#fff2d4] uppercase outline-none"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={handlePostBestScore}
                      disabled={posting || !topRound || topRound.score <= 0}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-[6px] border border-[#3a4f66] bg-[#0e1826] px-2.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#9ee0d8] uppercase transition hover:border-[#7ae6db] disabled:opacity-40"
                    >
                      <Trophy className="h-3 w-3" />
                      {posting ? t.arcade.postingBtn : t.arcade.postBestBtn}
                    </button>
                    <button
                      type="button"
                      onClick={handleShareCard}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-[6px] border border-[#3a4f66] bg-[#0e1826] px-2.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#f4cf8b] uppercase transition hover:border-[#f4cf8b]"
                    >
                      <Share2 className="h-3 w-3" />
                      {t.arcade.sharePngBtn}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        playSfx(() => soundEngine.playArcadeClick());
                        setShareOpen((o) => !o);
                      }}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-[6px] border border-[#5ba4a4]/65 bg-[#091f22] px-2.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#9ee0d8] uppercase transition hover:border-[#9ee0d8]"
                    >
                      {shareOpen ? t.arcade.hideLinksBtn : t.arcade.shareLinkBtn}
                    </button>
                  </div>

                  {(postMsg || shareMsg) && (
                    <p className="mt-1 font-mono text-[9px] text-[#9ee0d8]">
                      {postMsg || shareMsg}
                    </p>
                  )}

                  <div className="mt-2 flex flex-wrap items-center justify-center gap-3 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        const next = (trioIdx + 1) % trioPool.length;
                        setTrioIdx(next);
                        startBreakRun(next);
                      }}
                      className="inline-flex items-center gap-1 text-[#cbd5e1] underline-offset-4 hover:text-[#f4cf8b] hover:underline"
                    >
                      <RotateCcw className="h-3 w-3" />
                      {t.arcade.sampleMoreBtn}
                    </button>
                    {onOpenFullArcade && (
                      <>
                        <span className="text-[#3f4f63]">·</span>
                        <button
                          type="button"
                          onClick={onOpenFullArcade}
                          className="inline-flex items-center gap-1 text-[#9ee0d8] underline-offset-4 hover:text-[#fff2d4] hover:underline"
                        >
                          <Gamepad2 className="h-3 w-3" />
                          {t.arcade.fullArcadeBtn}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
              </div>
            </div>
          </div>

          {/* Authentic Arcade Control Deck */}
          <div className="arcade-control-deck flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-[10px] px-3 py-1.5 sm:px-4">
            {/* Compact D-Pad + Joystick visual */}
            <div className="flex items-center gap-2">
              <div className="relative hidden h-9 w-9 items-center justify-center rounded-full border border-[#2a384b] bg-[#060910] sm:flex">
                <span
                  aria-hidden="true"
                  className={`h-4 w-4 rounded-full bg-gradient-to-br from-[#f8deb0] via-[#d99b43] to-[#754d17] shadow-[0_2px_6px_rgba(0,0,0,0.85)] transition-transform duration-100 ${
                    stickPose === 'left'
                      ? '-translate-x-1.5'
                      : stickPose === 'right'
                      ? 'translate-x-1.5'
                      : stickPose === 'up'
                      ? '-translate-y-1.5'
                      : stickPose === 'down'
                      ? 'translate-y-1.5'
                      : ''
                  }`}
                />
              </div>

              <div className="flex items-center gap-1">
                {(
                  [
                    { dir: 'left', Icon: ArrowLeft, label: 'Left' },
                    { dir: 'up', Icon: ArrowUp, label: 'Up' },
                    { dir: 'down', Icon: ArrowDown, label: 'Down' },
                    { dir: 'right', Icon: ArrowRight, label: 'Right' },
                  ] as const
                ).map(({ dir, Icon, label }) => (
                  <button
                    key={dir}
                    type="button"
                    aria-label={label}
                    disabled={phase !== 'playing'}
                    onPointerDown={() => setPadHold(dir, true)}
                    onPointerUp={() => setPadHold(dir, false)}
                    onPointerLeave={() => setPadHold(dir, false)}
                    onPointerCancel={() => setPadHold(dir, false)}
                    className="inline-flex h-10 w-10 touch-none items-center justify-center rounded-[7px] border border-[#304258] bg-[#0d1623] text-[#dbe5f0] transition active:translate-y-[1px] active:border-[#7ae6db] active:text-[#9ee0d8] disabled:opacity-40"
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
            </div>

            {/* Center hint + coin slot */}
            <div className="hidden min-w-0 flex-1 items-center justify-center gap-2.5 px-2 text-center md:flex">
              <div aria-hidden="true" className="arcade-coin-slot h-6 w-4 shrink-0 rounded-[3px]" />
              <p className="truncate font-mono text-[9px] tracking-[0.12em] text-[#a6b6c8] uppercase">
                {phase === 'playing'
                  ? currentMeta.controlHint
                  : t.arcade.freePlayHint}
              </p>
            </div>

            {/* Action dome button & jump-to-story link */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={phase !== 'playing'}
                onPointerDown={() => setPadHold('action', true)}
                onPointerUp={() => setPadHold('action', false)}
                onPointerLeave={() => setPadHold('action', false)}
                onPointerCancel={() => setPadHold('action', false)}
                className="arcade-dome-btn-teal inline-flex h-10 min-w-[78px] touch-none items-center justify-center rounded-full px-4 font-mono text-[10px] font-bold tracking-[0.14em] uppercase disabled:opacity-40"
              >
                {t.arcade.actionBtn}
              </button>

              {phase !== 'transmission' && (
                <button
                  type="button"
                  onClick={() => {
                    playSfx(() => soundEngine.playArcadeClick());
                    onEnterMainGame();
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-[7px] border border-[#f4cf8b]/40 bg-[#1c150a] px-2.5 font-mono text-[9px] font-bold tracking-[0.1em] text-[#f4cf8b] uppercase transition hover:border-[#f4cf8b]"
                >
                  {t.arcade.skipToGameBtn}
                  <ArrowRight className="h-3 w-3" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
