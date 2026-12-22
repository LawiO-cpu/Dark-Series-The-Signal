import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Play,
  Radio,
  RotateCcw,
  Share2,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGamepad } from '../../hooks/useGamepad';
import { soundEngine } from '../../audio/soundEngine';
import { trackArcadeEvent } from '../../telemetry/telemetryClient';
import {
  buildArcadeShareUrl,
  fetchArcadeLeaderboard,
  loadArcadeInitials,
  sanitizeArcadeInitials,
  saveArcadeInitials,
  shareOrDownloadScoreCard,
  submitArcadeLeaderboardScore,
  type ArcadeLeaderboardEntry,
} from './arcadeSocial';
import { ArcadeSocialShareBar } from './ArcadeSocialShareBar';
import { useLanguage } from '../../i18n/LanguageContext';

interface SignalRunTeaserModalProps {
  isOpen: boolean;
  audioEnabled: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onStartEpisodeOne: () => void;
}

type Phase = 'intro' | 'playing' | 'transmission';

interface RoundSpec {
  round: 1 | 2 | 3;
  timeLabel: string;
  location: string;
  durationSec: number;
  baseSpeed: number;
  spawnIntervalMin: number;
  spawnIntervalMax: number;
  accent: string;
  secondary: string;
}

const ROUNDS: RoundSpec[] = [
  {
    round: 1,
    timeLabel: '23:41',
    location: 'River Road',
    durationSec: 11,
    baseSpeed: 335,
    spawnIntervalMin: 1.05,
    spawnIntervalMax: 1.48,
    accent: '#f4cf8b',
    secondary: '#9ee0d8',
  },
  {
    round: 2,
    timeLabel: '00:54',
    location: 'Substation Hum',
    durationSec: 12,
    baseSpeed: 405,
    spawnIntervalMin: 0.86,
    spawnIntervalMax: 1.24,
    accent: '#9ee0d8',
    secondary: '#f4cf8b',
  },
  {
    round: 3,
    timeLabel: '02:12',
    location: 'Dead Band · 86.6 FM',
    durationSec: 12,
    baseSpeed: 468,
    spawnIntervalMin: 0.72,
    spawnIntervalMax: 1.06,
    accent: '#f7cf80',
    secondary: '#9ee0d8',
  },
];

type HazardKind = 'fracture' | 'arc' | 'barrier';

interface Hazard {
  x: number;
  w: number;
  h: number;
  kind: HazardKind;
  cleared: boolean;
}

interface Fragment {
  x: number;
  yOffset: number; // height above groundY
  taken: boolean;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  color: string;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  spd: number;
}

interface ScorePopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  max: number;
}

const AMBER = '#d99b43';
const AMBER_HI = '#f4cf8b';
const TEAL_HI = '#9ee0d8';
const RUST = '#d86655';
const MUTED = '#939fae';
const INK = '#e8eef5';

// Fixed logical canvas coordinates matching in-game SIGNAL RUNNER feel
const LOGICAL_W = 860;
const LOGICAL_H = 380;
const GROUND_Y = 306;
const RUNNER_X = 148;
const GRAVITY = 1780;
const JUMP_VY = -660;
const COYOTE_WINDOW = 0.1;
const JUMP_BUFFER_WINDOW = 0.12;

const BEST_SCORE_KEY = 's86_signal_run_teaser_best_v1';
const RIVAL_NAME = 'DANIEL.L';
const RIVAL_SCORE = 620;

function readBestScore(): number {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_KEY);
    const n = raw ? Number(raw) : 0;
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

function writeBestScore(score: number): void {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.max(0, Math.floor(score))));
  } catch {
    // ignore storage quota errors
  }
}

function getArcadeGrade(score: number, fragments: number): { grade: 'S' | 'A' | 'B' | 'C'; color: string } {
  if (score >= 4200 || fragments >= 10) return { grade: 'S', color: '#f7cf80' };
  if (score >= 2400 || fragments >= 6) return { grade: 'A', color: '#5ce1d4' };
  if (score >= 1000 || fragments >= 3) return { grade: 'B', color: '#e2e8f0' };
  return { grade: 'C', color: '#94a3b8' };
}

export const SignalRunTeaserModal: React.FC<SignalRunTeaserModalProps> = ({
  isOpen,
  audioEnabled,
  reducedMotion,
  onClose,
  onStartEpisodeOne,
}) => {
  const { locale, t } = useLanguage();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<Phase>('intro');
  const [muted, setMuted] = useState(!audioEnabled);
  const [shareOpen, setShareOpen] = useState(false);
  const [hudRound, setHudRound] = useState<1 | 2 | 3>(1);
  const [hudScore, setHudScore] = useState(0);
  const [hudCombo, setHudCombo] = useState(1);
  const [hudFragments, setHudFragments] = useState(0);
  const [hudIntegrity, setHudIntegrity] = useState(3);
  const [hudTimeLeft, setHudTimeLeft] = useState(ROUNDS[0].durationSec);
  const [bestScore, setBestScore] = useState(0);
  const [isNewBest, setIsNewBest] = useState(false);
  const [roundFlash, setRoundFlash] = useState<string | null>(null);
  const [stickPose, setStickPose] = useState<'neutral' | 'up' | 'down'>('neutral');
  const [initials, setInitials] = useState(() => (typeof window !== 'undefined' ? loadArcadeInitials() : 'OBS'));
  const [shareMsg, setShareMsg] = useState<string | null>(null);
  const [postState, setPostState] = useState<'idle' | 'posting' | 'posted' | 'error'>('idle');
  const [postMsg, setPostMsg] = useState<string | null>(null);
  const [showGlobal, setShowGlobal] = useState(false);
  const [globalRows, setGlobalRows] = useState<ArcadeLeaderboardEntry[]>([]);
  const [globalError, setGlobalError] = useState<string | null>(null);
  const [globalLoading, setGlobalLoading] = useState(false);

  const openTrackedRef = useRef(false);
  const roundReportedRef = useRef(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && isOpen) {
      setBestScore(readBestScore());
      setInitials(loadArcadeInitials());
      setMuted(!audioEnabled && !soundEngine.isEnabled());
      if (!openTrackedRef.current) {
        openTrackedRef.current = true;
        trackArcadeEvent({ kind: 'sample_open' });
      }
    } else if (!isOpen) {
      openTrackedRef.current = false;
      roundReportedRef.current = false;
    }
  }, [isOpen, audioEnabled]);

  // Ref-driven simulation keeps 60fps completely free of per-frame React renders
  const simRef = useRef({
    py: GROUND_Y,
    vy: 0,
    ducking: false,
    jumpHeld: false,
    coyoteTimer: 0,
    jumpBuffer: 0,
    landSquash: 0,
    invulnTimer: 0,
    hitstopTimer: 0,
    rivalPassed: false,
    shake: 0,
    speed: ROUNDS[0].baseSpeed,
    roundIdx: 0,
    roundElapsed: 0,
    totalElapsed: 0,
    spawnTimer: 0.9,
    shardTimer: 0.55,
    dustTimer: 0,
    score: 0,
    combo: 1,
    maxCombo: 1,
    fragments: 0,
    integrity: 3,
    hazards: [] as Hazard[],
    pickups: [] as Fragment[],
    dust: [] as DustPuff[],
    popups: [] as ScorePopup[],
    trail: [] as { y: number; h: number }[],
    lastHudSec: ROUNDS[0].durationSec,
    playing: false,
  });

  const rainDropsRef = useRef<RainDrop[]>(
    Array.from({ length: 42 }, (_, i) => ({
      x: (i * 89) % LOGICAL_W,
      y: (i * 53) % GROUND_Y,
      len: 10 + (i % 4) * 5,
      spd: 420 + (i % 5) * 65,
    }))
  );

  const farPinesRef = useRef(
    Array.from({ length: 24 }, (_, i) => ({
      x: i * 54,
      h: 48 + ((i * 37) % 54),
      w: 26 + ((i * 19) % 18),
    }))
  );

  const midPinesRef = useRef(
    Array.from({ length: 18 }, (_, i) => ({
      x: i * 76 + 14,
      h: 72 + ((i * 43) % 64),
      w: 36 + ((i * 23) % 20),
    }))
  );

  const playTone = useCallback(
    (freq: number, dur: number, type: OscillatorType = 'triangle', gainPeak = 0.075) => {
      if (muted || typeof window === 'undefined') return;
      if (soundEngine.isEnabled()) {
        soundEngine.playTone(freq, dur, type, 'sfx', gainPeak * 1.1);
        return;
      }
      // Graceful fallback if visitor unmutes inside the landing teaser before enabling main-app audio
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtor();
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') void ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur + 0.02);
      } catch {
        // Safe fallback under browser autoplay restrictions
      }
    },
    [muted]
  );

  const playSfx = useCallback(
    (
      kind: 'click' | 'coin' | 'jump' | 'slam' | 'hit' | 'round' | 'newBest' | 'pickup',
      arg = 1
    ) => {
      if (muted) return;
      if (soundEngine.isEnabled()) {
        if (kind === 'click') soundEngine.playArcadeClick();
        else if (kind === 'coin') soundEngine.playArcadeCoin();
        else if (kind === 'jump') soundEngine.playArcadeJump();
        else if (kind === 'slam') soundEngine.playArcadeSlam();
        else if (kind === 'hit') soundEngine.playArcadeHit();
        else if (kind === 'round') soundEngine.playArcadeRoundClear(arg);
        else if (kind === 'newBest') soundEngine.playArcadeNewBest();
        else if (kind === 'pickup') soundEngine.playArcadePickup(arg);
        return;
      }
      if (kind === 'click') playTone(920, 0.022, 'square', 0.045);
      else if (kind === 'coin') {
        playTone(987.77, 0.075, 'square', 0.055);
        window.setTimeout(() => playTone(1318.51, 0.16, 'triangle', 0.07), 65);
      } else if (kind === 'jump') playTone(520, 0.07, 'triangle', 0.06);
      else if (kind === 'slam') playTone(160, 0.055, 'triangle', 0.06);
      else if (kind === 'hit') playTone(115, 0.22, 'sawtooth', 0.065);
      else if (kind === 'round') playTone(440 + arg * 95, 0.2, 'triangle', 0.075);
      else if (kind === 'newBest') {
        [523.25, 659.25, 783.99, 1046.5].forEach((hz, i) => {
          window.setTimeout(() => playTone(hz, i === 3 ? 0.3 : 0.1, 'triangle', 0.075), i * 70);
        });
      } else if (kind === 'pickup') playTone(540 + arg * 55, 0.11, 'triangle', 0.07);
    },
    [muted, playTone]
  );

  const playTransmissionChord = useCallback(() => {
    if (muted) return;
    if (soundEngine.isEnabled()) {
      soundEngine.playArcadeChord([220, 329.63, 440]);
      return;
    }
    playTone(220, 0.85, 'sine', 0.065);
    window.setTimeout(() => playTone(329.63, 0.85, 'triangle', 0.055), 140);
    window.setTimeout(() => playTone(440, 1.1, 'sine', 0.055), 310);
  }, [muted, playTone]);

  const loadTeaserLeaderboard = useCallback(async () => {
    setGlobalLoading(true);
    setGlobalError(null);
    const res = await fetchArcadeLeaderboard('teaser', 10);
    setGlobalLoading(false);
    if (res.ok) setGlobalRows(res.entries);
    else setGlobalError('Global board unavailable right now — local best saved.');
  }, []);

  const stickTimerRef = useRef<number | null>(null);

  const queueJump = useCallback(() => {
    const s = simRef.current;
    if (!s.playing) return;
    s.jumpBuffer = JUMP_BUFFER_WINDOW;
    setStickPose('up');
    if (stickTimerRef.current !== null) window.clearTimeout(stickTimerRef.current);
    stickTimerRef.current = window.setTimeout(() => setStickPose('neutral'), 220);
  }, []);

  const setDuckState = useCallback((down: boolean) => {
    const s = simRef.current;
    s.ducking = down;
    setStickPose(down ? 'down' : 'neutral');
  }, []);

  const startRun = useCallback(() => {
    const s = simRef.current;
    s.py = GROUND_Y;
    s.vy = 0;
    s.ducking = false;
    s.coyoteTimer = 0;
    s.jumpBuffer = 0;
    s.landSquash = 0;
    s.invulnTimer = 0;
    s.hitstopTimer = 0;
    s.rivalPassed = false;
    s.shake = 0;
    s.speed = ROUNDS[0].baseSpeed;
    s.roundIdx = 0;
    s.roundElapsed = 0;
    s.totalElapsed = 0;
    s.spawnTimer = 0.85;
    s.shardTimer = 0.45;
    s.dustTimer = 0;
    s.score = 0;
    s.combo = 1;
    s.maxCombo = 1;
    s.fragments = 0;
    s.integrity = 3;
    s.hazards = [];
    s.pickups = [];
    s.dust = [];
    s.popups = [];
    s.trail = [];
    s.lastHudSec = ROUNDS[0].durationSec;
    s.playing = true;
    setStickPose('neutral');
    setShareMsg(null);
    setPostState('idle');
    setPostMsg(null);
    setShowGlobal(false);

    setHudRound(1);
    setHudScore(0);
    setHudCombo(1);
    setHudFragments(0);
    setHudIntegrity(3);
    setHudTimeLeft(ROUNDS[0].durationSec);
    setIsNewBest(false);
    setRoundFlash(`ROUND 1 · ${ROUNDS[0].timeLabel} · ${ROUNDS[0].location}`);
    roundReportedRef.current = false;
    setPhase('playing');
    playSfx('coin');
    window.setTimeout(() => setRoundFlash(null), 1600);
  }, [playSfx]);

  const { inputMode } = useGamepad({
    enabled: isOpen,
    onAction: (action) => {
      if (action === 'back') {
        onClose();
        return;
      }
      if (phase === 'intro' && action === 'confirm') {
        startRun();
        return;
      }
      if (phase === 'transmission' && action === 'confirm') {
        onStartEpisodeOne();
        return;
      }
      if (phase === 'playing') {
        if (action === 'up' || action === 'confirm') {
          queueJump();
        } else if (action === 'down') {
          setDuckState(true);
          window.setTimeout(() => setDuckState(false), 380);
        }
      }
    },
  });

  // Keyboard controls matching in-game SIGNAL RUNNER
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (phase !== 'playing') return;
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w' || k === ' ') {
        e.preventDefault();
        if (!e.repeat) queueJump();
      } else if (k === 'arrowdown' || k === 's') {
        e.preventDefault();
        setDuckState(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'arrowdown' || k === 's') {
        setDuckState(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [isOpen, phase, onClose, queueJump, setDuckState]);

  useEffect(() => {
    if (!isOpen) {
      simRef.current.playing = false;
      setPhase('intro');
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current) {
        void audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, []);

  // Dedicated 60fps canvas loop matching in-game SIGNAL RUNNER visual & physics grammar
  useEffect(() => {
    if (!isOpen || phase !== 'playing') return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(LOGICAL_W * dpr);
      canvas.height = Math.round(LOGICAL_H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const spawnDust = (x: number, y: number, count: number, color: string, vxBias = -120) => {
      if (reducedMotion) return;
      const s = simRef.current;
      for (let i = 0; i < count; i++) {
        if (s.dust.length >= 44) s.dust.shift();
        const max = 0.22 + Math.random() * 0.2;
        s.dust.push({
          x,
          y,
          vx: vxBias + (Math.random() - 0.5) * 90,
          vy: -20 - Math.random() * 72,
          r: 2 + Math.random() * 2.5,
          life: max,
          max,
          color,
        });
      }
    };

    const drawPine = (px: number, baseY: number, w: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(px, baseY);
      ctx.lineTo(px + w * 0.24, baseY - h * 0.44);
      ctx.lineTo(px + w * 0.14, baseY - h * 0.44);
      ctx.lineTo(px + w * 0.36, baseY - h * 0.76);
      ctx.lineTo(px + w * 0.26, baseY - h * 0.76);
      ctx.lineTo(px + w * 0.5, baseY - h);
      ctx.lineTo(px + w * 0.74, baseY - h * 0.76);
      ctx.lineTo(px + w * 0.64, baseY - h * 0.76);
      ctx.lineTo(px + w * 0.86, baseY - h * 0.44);
      ctx.lineTo(px + w * 0.76, baseY - h * 0.44);
      ctx.lineTo(px + w, baseY);
      ctx.closePath();
      ctx.fill();
    };

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      rafId = requestAnimationFrame(step);
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const s = simRef.current;
      if (!s.playing) return;
      const spec = ROUNDS[s.roundIdx];

      // Brief arcade hitstop freeze frames for crisp impact weight
      if (s.hitstopTimer > 0 && !reducedMotion) {
        s.hitstopTimer = Math.max(0, s.hitstopTimer - dt);
        return;
      }

      s.roundElapsed += dt;
      s.totalElapsed += dt;
      s.speed = spec.baseSpeed + Math.min(48, s.roundElapsed * 3.8);
      s.shake = Math.max(0, s.shake - dt * 18);
      s.invulnTimer = Math.max(0, s.invulnTimer - dt);
      if (s.landSquash !== 0) {
        s.landSquash *= Math.exp(-dt * 12);
        if (Math.abs(s.landSquash) < 0.01) s.landSquash = 0;
      }

      // Countdown HUD updates only when whole second ticks
      const rem = Math.max(0, Math.ceil(spec.durationSec - s.roundElapsed));
      if (rem !== s.lastHudSec) {
        s.lastHudSec = rem;
        setHudTimeLeft(rem);
      }

      // Round progression
      if (s.roundElapsed >= spec.durationSec) {
        if (s.roundIdx < ROUNDS.length - 1) {
          s.roundIdx += 1;
          s.roundElapsed = 0;
          s.hazards = [];
          s.pickups = [];
          const next = ROUNDS[s.roundIdx];
          s.lastHudSec = next.durationSec;
          setHudRound(next.round);
          setHudTimeLeft(next.durationSec);
          setRoundFlash(`ROUND ${next.round} · ${next.timeLabel} · ${next.location}`);
          playSfx('round', s.roundIdx);
          window.setTimeout(() => setRoundFlash(null), 1600);
        } else {
          s.playing = false;
          let beatBest = false;
          setBestScore((prev) => {
            if (s.score > prev) {
              beatBest = true;
              writeBestScore(s.score);
              setIsNewBest(true);
              return s.score;
            }
            return prev;
          });
          if (!roundReportedRef.current) {
            roundReportedRef.current = true;
            trackArcadeEvent({ kind: 'sample_round', reason: 'cleared', score: s.score });
          }
          setPhase('transmission');
          if (beatBest) playSfx('newBest');
          else playTransmissionChord();
          return;
        }
      }

      // Coyote time + Jump buffer + Fast-fall slam (matching in-game SIGNAL RUNNER)
      const grounded = s.py >= GROUND_Y - 0.5;
      if (grounded) s.coyoteTimer = COYOTE_WINDOW;
      else s.coyoteTimer = Math.max(0, s.coyoteTimer - dt);

      if (s.jumpBuffer > 0) {
        s.jumpBuffer = Math.max(0, s.jumpBuffer - dt);
        if (s.coyoteTimer > 0) {
          s.vy = JUMP_VY;
          s.coyoteTimer = 0;
          s.jumpBuffer = 0;
          s.ducking = false;
          s.landSquash = -0.32;
          playSfx('jump');
          spawnDust(RUNNER_X, GROUND_Y - 2, 7, TEAL_HI, -145);
        }
      }

      // Fast-fall slam when pressing Down mid-air
      if (s.ducking && !grounded && s.vy < 760) {
        s.vy = 840;
      }

      const wasAirborne = s.py < GROUND_Y - 6;
      s.vy += GRAVITY * dt;
      s.py += s.vy * dt;
      if (s.py >= GROUND_Y) {
        if (wasAirborne) {
          s.landSquash = Math.min(0.95, Math.max(0.32, s.vy / 850));
          spawnDust(RUNNER_X, GROUND_Y - 2, s.vy > 680 ? 9 : 5, s.vy > 680 ? AMBER_HI : MUTED, -110);
          if (s.vy > 680) playSfx('slam');
        }
        s.py = GROUND_Y;
        s.vy = 0;
      }

      // Slide asphalt sparks / run dust
      if (s.py >= GROUND_Y - 1) {
        s.dustTimer -= dt;
        if (s.dustTimer <= 0) {
          if (s.ducking) {
            spawnDust(RUNNER_X - 10, GROUND_Y - 2, 2, AMBER_HI, -190);
            s.dustTimer = 0.045;
          } else {
            spawnDust(RUNNER_X - 8, GROUND_Y - 1, 1, MUTED, -135);
            s.dustTimer = 0.14;
          }
        }
      }

      const isSliding = s.ducking && s.py >= GROUND_Y - 2;
      const ph = isSliding ? 26 : 54;
      s.trail.push({ y: s.py, h: ph });
      if (s.trail.length > 6) s.trail.shift();

      // Spawn hazards: temporal fractures (jump), road barriers (jump), overhead static arcs (duck)
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        const roll = Math.random();
        const kind: HazardKind =
          roll > 0.62 ? 'arc' : roll > 0.3 ? 'fracture' : 'barrier';
        s.hazards.push({
          x: LOGICAL_W + 44,
          w: kind === 'arc' ? 84 : kind === 'fracture' ? 52 : 38,
          h: kind === 'arc' ? 28 : kind === 'fracture' ? 32 : 44,
          kind,
          cleared: false,
        });
        s.spawnTimer =
          spec.spawnIntervalMin +
          Math.random() * (spec.spawnIntervalMax - spec.spawnIntervalMin);
      }

      // Spawn amber 86.6 fragments (high jump arcs or low slide lines)
      s.shardTimer -= dt;
      if (s.shardTimer <= 0) {
        const high = Math.random() > 0.42;
        s.pickups.push({
          x: LOGICAL_W + 30,
          yOffset: high ? 96 : 30,
          taken: false,
        });
        s.shardTimer = 0.85 + Math.random() * 0.65;
      }

      // Player hitbox
      const pLeft = RUNNER_X - 11;
      const pRight = RUNNER_X + 11;
      const pTop = s.py - ph + 4;
      const pBot = s.py - 2;

      // Update hazards & check collisions
      for (const hz of s.hazards) {
        hz.x -= s.speed * dt;
        const hx1 = hz.x;
        const hx2 = hz.x + hz.w;
        const hy1 = hz.kind === 'arc' ? GROUND_Y - 76 : GROUND_Y - hz.h;
        const hy2 = hz.kind === 'arc' ? GROUND_Y - 46 : GROUND_Y;

        if (!hz.cleared && hx2 < RUNNER_X - 14) {
          hz.cleared = true;
          const bonus = 25 * s.combo;
          s.score += bonus;
          setHudScore(s.score);
          s.popups.push({
            x: RUNNER_X + 18,
            y: GROUND_Y - 68,
            text: `+${bonus}`,
            color: TEAL_HI,
            life: 0.65,
            max: 0.65,
          });
        }

        const hit = pRight > hx1 + 4 && pLeft < hx2 - 4 && pBot > hy1 + 3 && pTop < hy2 - 3;
        if (hit && s.invulnTimer <= 0) {
          s.integrity = Math.max(0, s.integrity - 1);
          s.combo = 1;
          s.invulnTimer = 1.05;
          s.hitstopTimer = reducedMotion ? 0 : 0.055;
          s.shake = reducedMotion ? 0 : 8;
          setHudIntegrity(s.integrity);
          setHudCombo(1);
          playSfx('hit');
          spawnDust(RUNNER_X, s.py - ph * 0.5, 10, RUST, -60);
          s.popups.push({
            x: RUNNER_X,
            y: s.py - ph - 10,
            text: 'STATIC HIT',
            color: '#ff9685',
            life: 0.72,
            max: 0.72,
          });
          if (s.integrity <= 0) {
            s.playing = false;
            let beatBest = false;
            setBestScore((prev) => {
              if (s.score > prev) {
                beatBest = true;
                writeBestScore(s.score);
                setIsNewBest(true);
                return s.score;
              }
              return prev;
            });
            if (!roundReportedRef.current) {
              roundReportedRef.current = true;
              trackArcadeEvent({ kind: 'sample_round', reason: 'static_hit', score: s.score });
            }
            setPhase('transmission');
            if (beatBest) playSfx('newBest');
            else playTransmissionChord();
            return;
          }
        }
      }
      s.hazards = s.hazards.filter((hz) => hz.x + hz.w > -60);

      // Update amber 86.6 fragments & combo
      for (const pk of s.pickups) {
        pk.x -= s.speed * dt;
        if (pk.taken) continue;
        const pyShard = GROUND_Y - pk.yOffset;
        if (
          Math.abs(pk.x - RUNNER_X) < 26 &&
          pyShard > pTop - 16 &&
          pyShard < pBot + 16
        ) {
          pk.taken = true;
          s.fragments += 1;
          s.combo = Math.min(8, s.combo + 1);
          if (s.combo > s.maxCombo) s.maxCombo = s.combo;
          if (s.fragments % 3 === 0 && !reducedMotion) s.hitstopTimer = 0.03;
          const gain = 100 * s.combo;
          s.score += gain;
          setHudFragments(s.fragments);
          setHudCombo(s.combo);
          setHudScore(s.score);
          playSfx('pickup', s.combo);
          spawnDust(pk.x, pyShard, 8, AMBER_HI, -40);
          s.popups.push({
            x: pk.x,
            y: pyShard - 10,
            text: s.combo >= 3 ? `+${gain} x${s.combo}!` : `+${gain}`,
            color: s.combo >= 4 ? TEAL_HI : AMBER_HI,
            life: 0.78,
            max: 0.78,
          });
        }
      }
      s.pickups = s.pickups.filter((pk) => !pk.taken && pk.x > -40);

      // Check in-lane rival milestone
      if (!s.rivalPassed && s.score >= RIVAL_SCORE) {
        s.rivalPassed = true;
        playSfx('round', 2);
        s.popups.push({
          x: RUNNER_X + 60,
          y: GROUND_Y - 110,
          text: `★ PASSED ${RIVAL_NAME}!`,
          color: '#7ae6db',
          life: 1.25,
          max: 1.25,
        });
      }

      // Update dust particles & floating score popups
      for (let i = s.dust.length - 1; i >= 0; i--) {
        const dp = s.dust[i];
        dp.x += dp.vx * dt;
        dp.y += dp.vy * dt;
        dp.life -= dt;
        if (dp.life <= 0) s.dust.splice(i, 1);
      }
      for (let i = s.popups.length - 1; i >= 0; i--) {
        const pop = s.popups[i];
        pop.y -= 42 * dt;
        pop.life -= dt;
        if (pop.life <= 0) s.popups.splice(i, 1);
      }

      // --- Render SIGNAL RUNNER Noir Scene ---
      const t = s.totalElapsed;
      const distOffset = t * s.speed;
      const speedRatio = Math.max(0, Math.min(1, (s.speed - 320) / 220));

      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      // 1. Stormy Blackwood sky + pale mist-ringed moon
      const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
      sky.addColorStop(0, '#04070e');
      sky.addColorStop(0.58, '#0a121f');
      sky.addColorStop(1, '#14202e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

      const moonX = 165 - ((distOffset * 0.012) % 50);
      const moonY = 72;
      const moonHalo = ctx.createRadialGradient(moonX, moonY, 5, moonX, moonY, 70);
      moonHalo.addColorStop(0, 'rgba(232, 242, 250, 0.28)');
      moonHalo.addColorStop(0.45, 'rgba(91, 164, 164, 0.08)');
      moonHalo.addColorStop(1, 'rgba(91, 164, 164, 0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(moonX, moonY, 70, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(236, 244, 252, 0.8)';
      ctx.beginPath();
      ctx.arc(moonX, moonY, 10, 0, Math.PI * 2);
      ctx.fill();

      // 2. Distant Blackwood mountain ridge & 86.6 FM radio tower
      ctx.fillStyle = '#070d16';
      ctx.beginPath();
      ctx.moveTo(0, GROUND_Y);
      for (let rx = 0; rx <= LOGICAL_W + 24; rx += 24) {
        const wx = rx + distOffset * 0.08;
        const rh = 62 + Math.sin(wx * 0.008) * 28 + Math.cos(wx * 0.022) * 14;
        ctx.lineTo(rx, GROUND_Y - rh);
      }
      ctx.lineTo(LOGICAL_W, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      const towerX = 680 - ((distOffset * 0.06) % 980);
      const tx = towerX < -80 ? towerX + 980 : towerX;
      ctx.strokeStyle = 'rgba(102, 114, 130, 0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(tx - 16, GROUND_Y - 18);
      ctx.lineTo(tx, 96);
      ctx.lineTo(tx + 16, GROUND_Y - 18);
      ctx.moveTo(tx - 10, 200);
      ctx.lineTo(tx + 10, 200);
      ctx.moveTo(tx - 6, 150);
      ctx.lineTo(tx + 6, 150);
      ctx.stroke();

      const blink = Math.sin(t * 4) > 0.1;
      ctx.fillStyle = blink ? RUST : 'rgba(216, 102, 85, 0.35)';
      ctx.beginPath();
      ctx.arc(tx, 94, blink ? 3.2 : 2.2, 0, Math.PI * 2);
      ctx.fill();

      if (!reducedMotion) {
        for (let i = 0; i < 2; i++) {
          const wp = (t * 0.65 + i * 0.5) % 1;
          ctx.strokeStyle = `rgba(158, 224, 216, ${(1 - wp) * 0.22})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(tx, 94, 8 + wp * 38, -Math.PI * 0.78, -Math.PI * 0.22);
          ctx.stroke();
        }
      }

      // 3. Dual pine silhouettes parallax
      const farSpan = farPinesRef.current.length * 54;
      for (const p of farPinesRef.current) {
        const px = (((p.x - distOffset * 0.18) % farSpan) + farSpan) % farSpan - 60;
        drawPine(px, GROUND_Y, p.w, p.h, '#09111b');
      }
      const midSpan = midPinesRef.current.length * 76;
      for (const p of midPinesRef.current) {
        const px = (((p.x - distOffset * 0.36) % midSpan) + midSpan) % midSpan - 80;
        drawPine(px, GROUND_Y, p.w, p.h, '#0d1724');
      }

      // 4. Sodium highway lamps & volumetric cones
      const lampSpacing = 270;
      const lampShift = (distOffset * 0.55) % lampSpacing;
      const lampXs: number[] = [];
      for (let lx = -lampShift + 70; lx < LOGICAL_W + 100; lx += lampSpacing) {
        lampXs.push(lx);
        ctx.strokeStyle = 'rgba(64, 80, 100, 0.72)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(lx, GROUND_Y);
        ctx.lineTo(lx, 174);
        ctx.quadraticCurveTo(lx, 166, lx + 14, 166);
        ctx.lineTo(lx + 22, 166);
        ctx.stroke();

        const flick = reducedMotion ? 0.92 : 0.86 + 0.14 * Math.sin(t * 17 + lx);
        const cone = ctx.createRadialGradient(lx + 18, 174, 3, lx + 18, 250, 125);
        cone.addColorStop(0, `rgba(244, 207, 139, ${0.22 * flick})`);
        cone.addColorStop(0.55, `rgba(217, 155, 67, ${0.08 * flick})`);
        cone.addColorStop(1, 'rgba(217, 155, 67, 0)');
        ctx.fillStyle = cone;
        ctx.beginPath();
        ctx.moveTo(lx + 10, 168);
        ctx.lineTo(lx - 66, GROUND_Y);
        ctx.lineTo(lx + 102, GROUND_Y);
        ctx.lineTo(lx + 24, 168);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = AMBER_HI;
        ctx.fillRect(lx + 13, 165, 10, 3.5);
      }

      // 5. Wet asphalt road deck + sodium pools + live 86.6 FM oscilloscope rail
      const roadGrad = ctx.createLinearGradient(0, GROUND_Y, 0, LOGICAL_H);
      roadGrad.addColorStop(0, '#090e16');
      roadGrad.addColorStop(0.45, '#06090f');
      roadGrad.addColorStop(1, '#04060a');
      ctx.fillStyle = roadGrad;
      ctx.fillRect(0, GROUND_Y, LOGICAL_W, LOGICAL_H - GROUND_Y);

      for (const lx of lampXs) {
        const sheen = ctx.createRadialGradient(lx + 18, GROUND_Y + 28, 3, lx + 18, GROUND_Y + 28, 80);
        sheen.addColorStop(0, 'rgba(217, 155, 67, 0.14)');
        sheen.addColorStop(1, 'rgba(217, 155, 67, 0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(lx - 62, GROUND_Y, 160, 72);
      }

      ctx.fillStyle = 'rgba(130, 148, 170, 0.34)';
      const dashShift = distOffset % 72;
      for (let dx = -dashShift; dx < LOGICAL_W + 72; dx += 72) {
        ctx.fillRect(dx, GROUND_Y + 28, 34, 3);
      }

      // Live oscilloscope horizon rail grows & blooms with combo
      const waveAmp = reducedMotion ? 1.4 : 1.4 + Math.min(5.5, (s.combo - 1) * 0.72);
      ctx.save();
      ctx.shadowColor = s.combo >= 4 ? TEAL_HI : AMBER_HI;
      ctx.shadowBlur = s.combo >= 4 ? 12 : 6;
      ctx.strokeStyle = s.combo >= 4 ? 'rgba(158, 224, 216, 0.92)' : 'rgba(244, 207, 139, 0.8)';
      ctx.lineWidth = s.combo >= 4 ? 2.4 : 2;
      ctx.beginPath();
      for (let wx = 0; wx <= LOGICAL_W; wx += 12) {
        const wy =
          GROUND_Y +
          Math.sin(wx * 0.04 + t * (4 + s.combo * 0.75)) *
            waveAmp *
            (0.45 + 0.55 * Math.sin(wx * 0.013 - t * 2));
        if (wx === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.restore();

      // 6. Collectible Amber 86.6 Fragments with phosphor bloom
      for (const pk of s.pickups) {
        if (pk.taken) continue;
        const bob = reducedMotion ? 0 : Math.sin(t * 7 + pk.x * 0.04) * 3.5;
        const pyShard = GROUND_Y - pk.yOffset + bob;

        // Wet reflection
        ctx.fillStyle = 'rgba(244, 207, 139, 0.14)';
        ctx.beginPath();
        ctx.ellipse(pk.x, GROUND_Y + 12, 11, 3, 0, 0, Math.PI * 2);
        ctx.fill();

        // Resonance ring
        const rp = (t * 1.8 + pk.x * 0.01) % 1;
        ctx.strokeStyle = `rgba(158, 224, 216, ${((1 - rp) * 0.55).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pk.x, pyShard, 9 + rp * 14, 0, Math.PI * 2);
        ctx.stroke();

        // Glow + diamond prism
        ctx.save();
        ctx.translate(pk.x, pyShard);
        ctx.rotate(Math.PI / 4 + (reducedMotion ? 0 : Math.sin(t * 3 + pk.x * 0.02) * 0.12));
        ctx.shadowColor = AMBER_HI;
        ctx.shadowBlur = 14;
        ctx.fillStyle = AMBER_HI;
        ctx.fillRect(-7.5, -7.5, 15, 15);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-7.5, -7.5, 15, 15);
        ctx.shadowBlur = 0;
        ctx.fillStyle = TEAL_HI;
        ctx.fillRect(-3, -3, 6, 6);
        ctx.restore();
      }

      // 7. Hazards: overhead static arcs (duck), temporal fractures (jump), road barriers (jump)
      for (const hz of s.hazards) {
        if (hz.kind === 'arc') {
          const wy = GROUND_Y - 76;
          // Roadside poles
          ctx.fillStyle = '#18212c';
          ctx.fillRect(hz.x - 4, 0, 6, GROUND_Y);
          ctx.fillRect(hz.x + hz.w - 2, 0, 6, GROUND_Y);
          ctx.fillStyle = '#2d3b4d';
          ctx.fillRect(hz.x - 7, wy - 5, hz.w + 14, 4);

          // Live crackling arc zone
          ctx.fillStyle = 'rgba(216, 102, 85, 0.16)';
          ctx.fillRect(hz.x, wy, hz.w, 30);
          ctx.strokeStyle = RUST;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(hz.x, wy, hz.w, 30);

          for (let line = 0; line < 2; line++) {
            const ly = wy + (line === 0 ? 9 : 21);
            ctx.strokeStyle = line === 0 ? 'rgba(244, 207, 139, 0.9)' : 'rgba(255, 136, 118, 0.92)';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.moveTo(hz.x + 2, ly);
            for (let sx = hz.x + 12; sx < hz.x + hz.w - 4; sx += 11) {
              const jit = reducedMotion ? 0 : Math.sin(t * 48 + sx * 0.9 + line * 4) * 4.5;
              ctx.lineTo(sx, ly + jit);
            }
            ctx.lineTo(hz.x + hz.w - 2, ly);
            ctx.stroke();
          }

          ctx.font = 'bold 9px monospace';
          ctx.fillStyle = 'rgba(255, 210, 180, 0.78)';
          ctx.textAlign = 'center';
          ctx.fillText('DUCK', hz.x + hz.w / 2, wy - 10);
        } else if (hz.kind === 'fracture') {
          // Glowing geometric temporal fracture rift rising from asphalt
          const cx = hz.x + hz.w / 2;
          const grad = ctx.createLinearGradient(cx, GROUND_Y - hz.h, cx, GROUND_Y + 8);
          grad.addColorStop(0, '#9ee0d8');
          grad.addColorStop(0.55, '#d86655');
          grad.addColorStop(1, '#120b14');
          ctx.fillStyle = 'rgba(158, 224, 216, 0.16)';
          ctx.beginPath();
          ctx.ellipse(cx, GROUND_Y + 4, hz.w * 0.62, 9, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(hz.x, GROUND_Y);
          ctx.lineTo(hz.x + hz.w * 0.28, GROUND_Y - hz.h * 0.85);
          ctx.lineTo(cx, GROUND_Y - hz.h - (reducedMotion ? 0 : Math.sin(t * 14 + hz.x) * 3));
          ctx.lineTo(hz.x + hz.w * 0.76, GROUND_Y - hz.h * 0.68);
          ctx.lineTo(hz.x + hz.w, GROUND_Y);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = TEAL_HI;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else {
          // Striped road barrier
          const by = GROUND_Y - hz.h;
          ctx.fillStyle = '#121820';
          ctx.fillRect(hz.x + 3, by + 10, 5, hz.h - 10);
          ctx.fillRect(hz.x + hz.w - 8, by + 10, 5, hz.h - 10);
          ctx.fillStyle = '#24181a';
          ctx.fillRect(hz.x, by, hz.w, 13);
          ctx.fillRect(hz.x + 2, by + 18, hz.w - 4, 9);
          ctx.fillStyle = RUST;
          for (let sx = hz.x + 2; sx < hz.x + hz.w - 4; sx += 12) {
            ctx.fillRect(sx, by + 2, 6, 9);
          }
          ctx.fillStyle = AMBER;
          ctx.fillRect(hz.x + 4, by + 20, hz.w - 8, 4);
        }
      }

      // Dust & spark puffs
      for (const dp of s.dust) {
        const a = Math.max(0, dp.life / dp.max);
        ctx.fillStyle = dp.color;
        ctx.globalAlpha = a * 0.75;
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, dp.r * (0.5 + a * 0.5), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 8. Articulated Runner Silhouette + Scarf Ribbon + Afterimage
      const airFactor = Math.max(0.2, 1 - (GROUND_Y - s.py) / 140);
      ctx.fillStyle = `rgba(91, 164, 164, ${(0.14 * airFactor).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(RUNNER_X, GROUND_Y + 12, isSliding ? 22 : 14 * airFactor, 4, 0, 0, Math.PI * 2);
      ctx.fill();

      // Afterimage ribbon
      for (let i = 0; i < s.trail.length; i++) {
        const tr = s.trail[i];
        const frac = (i + 1) / (s.trail.length + 1);
        const txPos = RUNNER_X - (s.trail.length - i) * 9.5;
        ctx.fillStyle = `rgba(158, 224, 216, ${(frac * 0.18).toFixed(3)})`;
        ctx.fillRect(txPos - 8, tr.y - tr.h * 0.85, 16, tr.h * 0.78);
      }

      // Contact shadow
      ctx.fillStyle = `rgba(0, 0, 0, ${(0.62 * airFactor).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(RUNNER_X, GROUND_Y + 1, (isSliding ? 22 : 15) * airFactor, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();

      const blinkHide = s.invulnTimer > 0 && Math.floor(s.invulnTimer * 18) % 2 === 0;
      if (!blinkHide) {
        // Flowing scarf
        const neckY = s.py - (isSliding ? 18 : ph - 14);
        const neckX = RUNNER_X - (isSliding ? 4 : 6);
        ctx.save();
        ctx.lineCap = 'round';
        ctx.strokeStyle = s.combo >= 4 ? TEAL_HI : AMBER_HI;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(neckX, neckY);
        for (let seg = 1; seg <= 4; seg++) {
          const wave = reducedMotion
            ? seg * 1.3
            : Math.sin(t * (12 + speedRatio * 8) - seg * 1.1) * (2.5 + seg * 1.05);
          ctx.lineTo(neckX - seg * 8, neckY + wave + seg * 1.2);
        }
        ctx.stroke();
        ctx.restore();

        const sq = reducedMotion ? 0 : s.landSquash;
        const airborne = s.py < GROUND_Y - 4;
        const runPhase = t * (14 + speedRatio * 9);

        ctx.save();
        ctx.translate(RUNNER_X, s.py);
        ctx.scale(1 + sq * 0.2, 1 - sq * 0.24);
        if (isSliding) {
          ctx.fillStyle = '#0e151f';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-14, -6);
          ctx.lineTo(19, -5);
          ctx.lineTo(22, -1);
          ctx.lineTo(-10, -1);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-16, -8);
          ctx.lineTo(-4, -22);
          ctx.lineTo(14, -14);
          ctx.lineTo(4, -5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(8, -22, 6.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = AMBER_HI;
          ctx.fillRect(8, -24, 6, 3);
        } else {
          ctx.rotate(airborne ? (s.vy < 0 ? -0.1 : 0.14) : 0.14 + speedRatio * 0.08);
          const legA = airborne ? 0.55 : Math.sin(runPhase) * 0.65;
          const legB = airborne ? -0.45 : -Math.sin(runPhase) * 0.65;
          ctx.lineCap = 'round';
          ctx.lineWidth = 4.5;
          ctx.strokeStyle = '#6f8299';
          ctx.beginPath();
          ctx.moveTo(-2, -20);
          ctx.lineTo(-2 + Math.sin(legB) * 14, -4);
          ctx.stroke();
          ctx.strokeStyle = INK;
          ctx.beginPath();
          ctx.moveTo(2, -20);
          ctx.lineTo(2 + Math.sin(legA) * 14, -3);
          ctx.stroke();

          ctx.fillStyle = '#111924';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(-11, -15);
          ctx.lineTo(-8, -42);
          ctx.lineTo(8, -42);
          ctx.lineTo(10, -21);
          ctx.lineTo(-2, -14);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Transceiver whip antenna
          ctx.fillStyle = '#202c3c';
          ctx.fillRect(-13, -39, 5, 13);
          ctx.strokeStyle = TEAL_HI;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(-11, -39);
          ctx.lineTo(-14, -52);
          ctx.stroke();

          ctx.strokeStyle = INK;
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.moveTo(2, -37);
          ctx.lineTo(4 + Math.cos(runPhase) * 10, -24);
          ctx.stroke();

          ctx.fillStyle = '#101822';
          ctx.strokeStyle = INK;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(1, -47, 7, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = AMBER_HI;
          ctx.fillRect(2, -49, 7, 3);
        }
        ctx.restore();
      }

      // 9. Atmospheric rain + foreground guardrail posts
      ctx.strokeStyle = `rgba(176, 208, 228, ${(0.12 + speedRatio * 0.14).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const rt = reducedMotion ? 0 : t;
      const limit = reducedMotion ? 16 : rainDropsRef.current.length;
      for (let i = 0; i < limit; i++) {
        const r = rainDropsRef.current[i];
        const ry = (r.y + rt * r.spd) % GROUND_Y;
        const rx = (((r.x - rt * (150 + s.speed * 0.45)) % LOGICAL_W) + LOGICAL_W) % LOGICAL_W;
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + r.len);
      }
      ctx.stroke();

      const fgSpacing = 300;
      const fgShift = (distOffset * 1.38) % fgSpacing;
      ctx.fillStyle = 'rgba(10, 15, 22, 0.78)';
      for (let fx = -fgShift; fx < LOGICAL_W + 40; fx += fgSpacing) {
        ctx.fillRect(fx, LOGICAL_H - 42, 7, 42);
        ctx.fillStyle = 'rgba(217, 155, 67, 0.35)';
        ctx.fillRect(fx + 1, LOGICAL_H - 34, 5, 5);
        ctx.fillStyle = 'rgba(10, 15, 22, 0.78)';
      }

      // High-combo / Round 3 overdrive speed streaks
      if (!reducedMotion && (s.combo >= 4 || s.roundIdx === 2)) {
        const streakColor = s.combo >= 4 ? 'rgba(92, 225, 212, 0.22)' : 'rgba(244, 207, 139, 0.16)';
        ctx.strokeStyle = streakColor;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        for (let si = 0; si < 7; si++) {
          const sy = 44 + ((si * 43 + s.roundIdx * 17) % (GROUND_Y - 70));
          const sx = LOGICAL_W - (((t * 920 + si * 183) % (LOGICAL_W + 140)) - 70);
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx + 48 + (si % 3) * 18, sy);
        }
        ctx.stroke();
      }

      // Floating arcade score popups (+100, +400 x4!, STATIC HIT)
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px monospace';
      for (const pop of s.popups) {
        const alpha = Math.max(0, Math.min(1, pop.life / pop.max));
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.shadowColor = pop.color;
        ctx.shadowBlur = 8;
        ctx.fillStyle = pop.color;
        ctx.fillText(pop.text, pop.x, pop.y);
        ctx.restore();
      }

      // In-lane Rival Marker Beacon approaching on the highway before player passes DANIEL.L · 620
      if (!s.rivalPassed && s.score < RIVAL_SCORE) {
        const delta = RIVAL_SCORE - s.score;
        if (delta <= 420) {
          const rx = RUNNER_X + 60 + delta * 1.45;
          if (rx > RUNNER_X + 18 && rx < LOGICAL_W - 24) {
            ctx.save();
            ctx.setLineDash([5, 5]);
            ctx.strokeStyle = 'rgba(122, 230, 219, 0.7)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(rx, 46);
            ctx.lineTo(rx, GROUND_Y + 4);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(5, 16, 22, 0.88)';
            ctx.fillRect(rx - 52, 42, 104, 18);
            ctx.strokeStyle = '#7ae6db';
            ctx.lineWidth = 1;
            ctx.strokeRect(rx - 52, 42, 104, 18);
            ctx.font = 'bold 9px monospace';
            ctx.fillStyle = '#9ee0d8';
            ctx.textAlign = 'center';
            ctx.fillText(`${RIVAL_NAME} · ${RIVAL_SCORE}`, rx, 54);
            ctx.restore();
          }
        }
      }

      // Diegetic top strip inside canvas
      ctx.font = '10px monospace';
      ctx.fillStyle = 'rgba(190, 206, 222, 0.85)';
      ctx.textAlign = 'left';
      ctx.fillText(`BLACKWOOD HIGHWAY · ${spec.timeLabel} · ${spec.location.toUpperCase()}`, 18, 22);
      ctx.textAlign = 'right';
      ctx.fillText('UP / SPACE: JUMP · DOWN: DUCK / SLAM', LOGICAL_W - 18, 22);

      // Phosphor round progress bar along bottom edge of glass
      const rProg = Math.max(0, Math.min(1, s.roundElapsed / Math.max(0.1, spec.durationSec)));
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(0, LOGICAL_H - 4, LOGICAL_W, 4);
      ctx.fillStyle = s.combo >= 4 ? TEAL_HI : AMBER_HI;
      ctx.fillRect(0, LOGICAL_H - 4, LOGICAL_W * rProg, 4);

      ctx.restore();
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, phase, reducedMotion, playSfx, playTransmissionChord]);

  if (!isOpen) return null;

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const yPct = (e.clientY - rect.top) / Math.max(1, rect.height);
    e.currentTarget.dataset.swipeY = String(e.clientY);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (yPct > 0.64) {
      setDuckState(true);
    } else {
      queueJump();
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing' || !e.buttons) return;
    const startRaw = e.currentTarget.dataset.swipeY;
    if (!startRaw) return;
    const dy = e.clientY - Number(startRaw);
    if (dy > 26) {
      setDuckState(true);
      e.currentTarget.dataset.swipeY = String(e.clientY);
    } else if (dy < -26) {
      setDuckState(false);
      queueJump();
      e.currentTarget.dataset.swipeY = String(e.clientY);
    }
  };

  const handleCanvasPointerUp = (e?: React.PointerEvent<HTMLCanvasElement>) => {
    if (e) {
      delete e.currentTarget.dataset.swipeY;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }
    setDuckState(false);
  };

  const gradeInfo = getArcadeGrade(hudScore, hudFragments);
  const comboPct = Math.round((Math.max(1, Math.min(8, hudCombo)) / 8) * 100);

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-[var(--z-modal)] flex items-center justify-center overflow-y-auto bg-[#020408]/95"
      role="dialog"
      aria-modal="true"
      aria-label="Signal Runner — 3-Round Preview"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="arcade-cabinet-shell relative my-auto flex max-h-[calc(100dvh-0.75rem)] w-full max-w-[820px] flex-col overflow-y-auto rounded-[10px] text-slate-100">
        {/* Backlit Frosted Acrylic Marquee Lightbox */}
        <header className="arcade-marquee-lightbox relative shrink-0 px-3 py-2 sm:px-4 sm:py-2.5">
          <div className="relative z-10 flex items-center justify-between gap-2.5">
            {/* Left Stereo Speaker Grille (desktop) */}
            <div className="hidden h-9 w-12 shrink-0 flex-col justify-center rounded-[2px] border border-[#243244] arcade-speaker-grille md:flex" aria-hidden="true" />

            <div className="flex min-w-0 flex-1 items-center gap-2.5 md:justify-center md:text-center">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#f4cf8b]/60 bg-[#171107] shadow-[0_0_16px_rgba(217,155,67,0.3)] md:hidden">
                <Radio className="h-4 w-4 text-[#f4cf8b]" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-mono text-[10px] tracking-[0.22em] text-[#7ae6db] uppercase">
                  Orbit Arcade · Cabinet 01 · 86.6 FM
                </p>
                <h2 className="arcade-marquee-title truncate font-display text-xl font-bold tracking-[0.08em] text-[#fff2d4] sm:text-2xl">
                  SIGNAL RUNNER
                </h2>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              {/* Right Stereo Speaker Grille (desktop) */}
              <div className="hidden h-9 w-12 shrink-0 flex-col justify-center rounded-[2px] border border-[#243244] arcade-speaker-grille md:flex" aria-hidden="true" />
              <button
                type="button"
                onClick={() => {
                  playSfx('click');
                  setShareOpen((o) => !o);
                }}
                aria-label="Share Signal Runner click-to-play link"
                aria-expanded={shareOpen}
                className={`inline-flex min-h-[44px] items-center justify-center gap-1 rounded-[4px] border px-2 font-mono text-[9px] font-bold tracking-[0.08em] uppercase transition-colors touch-manipulation sm:min-h-[38px] ${
                  shareOpen
                    ? 'border-[#f4cf8b] bg-[#211708] text-[#fce3ad]'
                    : 'border-white/20 bg-[#070c14]/85 text-[#9ee0d8] hover:border-[#7ae6db]'
                }`}
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t.arcade.shareBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute teaser audio' : 'Mute teaser audio'}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-white/20 bg-[#070c14]/85 text-slate-200 transition-colors touch-manipulation hover:border-[#f4cf8b] hover:text-white sm:min-h-[38px] sm:min-w-[38px]"
              >
                {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Signal Runner preview"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[4px] border border-white/20 bg-[#070c14]/85 text-slate-200 transition-colors touch-manipulation hover:border-[#d99b43] hover:text-white sm:min-h-[38px] sm:min-w-[38px]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {shareOpen && (
          <div className="border-b border-[#223244] bg-[#050911] px-3 py-2 sm:px-5">
            <ArcadeSocialShareBar
              compact
              url={buildArcadeShareUrl({ kind: 'runner' })}
              title="Signal Runner — DARK Series: Signal 1986"
              text={t.arcade.runnerShareText}
            />
          </div>
        )}

        {/* Cabinet Interior Body */}
        {phase === 'intro' && (
          <div className="flex flex-col">
            <div className="space-y-3.5 bg-[#080d14] p-3 sm:space-y-4 sm:p-5">
              {/* Recessed Molded CRT Bezel & Glass Well */}
              <div className="arcade-crt-well">
                <div className="arcade-crt-screen relative aspect-[16/8.2] min-h-[172px] w-full bg-[#04070d] sm:aspect-[16/7.3]">
                  <svg
                    viewBox="0 0 640 280"
                    className="h-full w-full"
                    aria-hidden="true"
                    preserveAspectRatio="xMidYMid slice"
                  >
                    <defs>
                      <linearGradient id="cabSky" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#040812" />
                        <stop offset="56%" stopColor="#0c1b2d" />
                        <stop offset="100%" stopColor="#1b2634" />
                      </linearGradient>
                      <radialGradient id="cabHorizonGlow" cx="62%" cy="74%" r="50%">
                        <stop offset="0%" stopColor="#d99b43" stopOpacity="0.38" />
                        <stop offset="52%" stopColor="#5ce1d4" stopOpacity="0.14" />
                        <stop offset="100%" stopColor="#050914" stopOpacity="0" />
                      </radialGradient>
                      <radialGradient id="cabMoonGlow" cx="50%" cy="50%" r="50%">
                        <stop offset="0%" stopColor="#f4cf8b" stopOpacity="0.45" />
                        <stop offset="55%" stopColor="#5ce1d4" stopOpacity="0.12" />
                        <stop offset="100%" stopColor="#040812" stopOpacity="0" />
                      </radialGradient>
                    </defs>

                    <rect width="640" height="280" fill="url(#cabSky)" />
                    <rect width="640" height="280" fill="url(#cabHorizonGlow)" />

                    {/* Horizon Grid Perspective Floor Accent */}
                    <circle cx="512" cy="74" r="46" fill="url(#cabMoonGlow)" />
                    <circle cx="512" cy="74" r="13" fill="#fff0cc" fillOpacity="0.72" />
                    <path d="M562 214 L570 90 L578 214" fill="none" stroke="#1e2f44" strokeWidth="3" />
                    <line x1="564" y1="150" x2="576" y2="150" stroke="#1e2f44" strokeWidth="2" />
                    <line x1="566" y1="122" x2="574" y2="122" stroke="#1e2f44" strokeWidth="2" />
                    <circle cx="570" cy="86" r="4" fill="#d86655" className="arcade-arc-flicker" />
                    <circle cx="570" cy="86" r="12" fill="#d86655" fillOpacity="0.28" className="arcade-arc-flicker" />

                    {/* Pine silhouettes */}
                    <path
                      d="M0 218 L24 166 L44 218 L66 154 L90 218 L118 176 L142 218 L170 158 L196 218 L232 174 L264 218 L302 162 L334 218 L368 176 L396 218 L434 152 L462 218 L496 172 L528 218 L556 164 L592 218 L640 168 L640 226 L0 226 Z"
                      fill="#0a1420"
                    />

                    {/* Highway Asphalt + Phosphor Edge Rail + Animated Centerline */}
                    <rect x="0" y="218" width="640" height="62" fill="#080f18" />
                    <line x1="0" y1="218" x2="640" y2="218" stroke="#5ce1d4" strokeOpacity="0.72" strokeWidth="2.2" />
                    <g className="arcade-road-scroll">
                      <line x1="-24" y1="246" x2="10" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="40" y1="246" x2="74" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="104" y1="246" x2="138" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="168" y1="246" x2="202" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="232" y1="246" x2="266" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="296" y1="246" x2="330" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="360" y1="246" x2="394" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="424" y1="246" x2="458" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="488" y1="246" x2="522" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="552" y1="246" x2="586" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="616" y1="246" x2="650" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                      <line x1="680" y1="246" x2="714" y2="246" stroke="#d99b43" strokeOpacity="0.65" strokeWidth="3" />
                    </g>

                    {/* Temporal Fracture hazard */}
                    <g transform="translate(216, 184)">
                      <ellipse cx="27" cy="34" rx="34" ry="6" fill="#5ce1d4" fillOpacity="0.24" />
                      <polygon points="0,34 10,6 22,18 32,0 44,14 54,34" fill="#5ce1d4" fillOpacity="0.28" stroke="#9ee0d8" strokeWidth="2.2" />
                      <text x="27" y="-8" textAnchor="middle" fill="#9ee0d8" fontSize="9.5" fontFamily="monospace" fontWeight="700" letterSpacing="1.5">JUMP</text>
                    </g>

                    {/* Overhead Static Arc hazard */}
                    <g transform="translate(425, 132)" className="arcade-arc-flicker">
                      <rect x="0" y="0" width="96" height="32" fill="#d86655" fillOpacity="0.2" stroke="#d86655" strokeWidth="1.6" strokeDasharray="4 3" />
                      <path d="M6 16 L20 6 L34 24 L48 8 L62 24 L76 10 L90 18" fill="none" stroke="#ffaea0" strokeWidth="2.6" strokeLinejoin="round" />
                      <text x="48" y="-8" textAnchor="middle" fill="#ffaea0" fontSize="9.5" fontFamily="monospace" fontWeight="700" letterSpacing="1.5">DUCK</text>
                    </g>

                    {/* Amber 86.6 Fragment pickup */}
                    <g transform="translate(338, 126)" className="arcade-shard-bob">
                      <circle cx="0" cy="0" r="22" fill="#d99b43" fillOpacity="0.16" />
                      <polygon points="0,-16 14,0 0,16 -14,0" fill="#d99b43" fillOpacity="0.34" stroke="#fff0cc" strokeWidth="2" />
                      <polygon points="0,-8 7,0 0,8 -7,0" fill="#f7cf80" />
                      <text x="0" y="-24" textAnchor="middle" fill="#fce3ad" fontSize="10.5" fontFamily="monospace" fontWeight="700">86.6</text>
                    </g>

                    {/* Animated Runner silhouette */}
                    <g transform="translate(132, 206)" className="arcade-runner-hop">
                      <path d="M-8 -40 C-22 -42, -32 -32, -48 -34" fill="none" stroke="#5ce1d4" strokeWidth="3.4" strokeLinecap="round" />
                      <line x1="-2" y1="-16" x2="-13" y2="2" stroke="#e8eef5" strokeWidth="4" strokeLinecap="round" />
                      <line x1="2" y1="-16" x2="14" y2="0" stroke="#e8eef5" strokeWidth="4" strokeLinecap="round" />
                      <polygon points="-10,-15 -7,-41 7,-41 10,-20" fill="#132132" stroke="#e8eef5" strokeWidth="1.8" />
                      <circle cx="1" cy="-49" r="7.5" fill="#0d1724" stroke="#e8eef5" strokeWidth="1.8" />
                      <rect x="2" y="-51" width="7" height="3" fill="#f4cf8b" />
                    </g>
                  </svg>

                  {/* Non-warping CRT Glass Optics (scanlines + aperture mask + specular glare + vignette) */}
                  <div aria-hidden="true" className="arcade-crt-glass pointer-events-none absolute inset-0" />

                  {/* Attract-Mode Status Overlay */}
                  <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-[#04070d]/92 to-transparent px-4 py-2.5 font-mono text-[10px] tracking-[0.14em]">
                    <span className="text-[#f4cf8b]">
                      1P {bestScore > 0 ? `· HI ${bestScore}` : '· 86.6 FM'}
                    </span>
                    <span className="arcade-blink-prompt text-[#7ae6db]">FREE PLAY · 35S</span>
                  </div>

                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#04070d]/95 via-[#04070d]/72 to-transparent px-4 pt-6 pb-3">
                    <p className="font-mono text-[10px] tracking-[0.16em] text-[#7ae6db]">
                      BLACKWOOD HIGHWAY · 23:41 → 02:12
                    </p>
                    <p className="font-display text-lg font-bold leading-tight text-[#fff8eb] sm:text-2xl">
                      Jump the fractures. Duck the static.
                    </p>
                  </div>
                </div>
              </div>

              {/* Clean Unboxed Rules Copy + Subtle Hairline Dividers */}
              <div className="space-y-2 text-center">
                <p className="mx-auto max-w-xl text-xs leading-relaxed text-slate-300 sm:text-sm">
                  Jump over <strong className="text-teal-200">temporal fractures</strong> and duck
                  beneath <strong className="text-rose-300">overhead static arcs</strong>. Grab{' '}
                  <strong className="text-amber-300">amber 86.6 fragments</strong> to grow your combo
                  across three waves on River Road.
                </p>
                <p className="font-mono text-[10px] tracking-[0.1em] text-slate-400">
                  ↑ / W / Space: Jump <span className="mx-1.5 text-slate-600">·</span> ↓ / S: Duck &amp; Slam{' '}
                  <span className="mx-1.5 text-slate-600">·</span> Combo up to x8
                </p>
              </div>
            </div>

            {/* Angled Control Deck Footer */}
            <div className="arcade-control-deck flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <div className="hidden items-center gap-3 sm:flex">
                <div className="arcade-coin-slot flex h-8 items-center justify-center rounded-[2px] px-2.5 font-mono text-[9px] font-bold tracking-[0.14em] text-[#ff9f91]">
                  FREE PLAY
                </div>
                <span className="font-mono text-[10px] tracking-[0.1em] text-slate-400">
                  3 ROUNDS
                </span>
              </div>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  onClick={onStartEpisodeOne}
                  className="order-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[4px] border border-white/20 bg-[#0c1420] px-4 py-2 font-mono text-xs text-slate-200 transition-colors touch-manipulation hover:border-teal-300/60 hover:text-white sm:order-1 sm:w-auto"
                >
                  Skip to Episode 1
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={startRun}
                  className="arcade-dome-btn-amber order-1 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[8px] px-6 py-2.5 font-mono text-xs font-bold tracking-[0.14em] uppercase touch-manipulation sm:order-2 sm:w-auto sm:min-w-[230px]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start Signal Runner
                </button>
              </div>
            </div>
          </div>
        )}

        {phase === 'playing' && (
          <div className="flex flex-col">
            <div className="space-y-2 bg-[#080d14] px-3 pt-2.5 pb-3 sm:px-5 sm:pt-3 sm:pb-4">
              {/* Unboxed Arcade Scoreboard Strip (zero pill soup) */}
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b border-white/10 pb-2 font-mono text-[11px] tabular-nums">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-[#f4cf8b]">
                    R{hudRound}/3
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="max-w-[130px] truncate text-slate-200 sm:max-w-none">
                    {ROUNDS[hudRound - 1].location}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">·</span>
                  <span className="text-[#f4cf8b]">{hudTimeLeft}s</span>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-semibold text-white">{hudScore} PTS</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={hudCombo >= 4 ? 'font-bold text-[#7ae6db]' : 'text-[#f4cf8b]'}>
                      x{hudCombo}
                    </span>
                    <span className="inline-block h-1.5 w-10 overflow-hidden bg-white/12">
                      <span
                        className={`block h-full transition-all duration-150 ${
                          hudCombo >= 4 ? 'bg-[#5ce1d4]' : 'bg-[#d99b43]'
                        }`}
                        style={{ width: `${comboPct}%` }}
                      />
                    </span>
                  </span>
                  <span className="text-[#f4cf8b]">◆ {hudFragments}</span>
                  <span className="inline-flex items-center gap-1" aria-label={`Integrity ${hudIntegrity} of 3`}>
                    {[0, 1, 2].map((idx) => (
                      <span
                        key={idx}
                        className={`inline-block h-2.5 w-2.5 rounded-full transition-colors ${
                          idx < hudIntegrity
                            ? 'bg-[#5ce1d4] shadow-[0_0_8px_rgba(92,225,212,0.75)]'
                            : 'bg-white/15'
                        }`}
                      />
                    ))}
                  </span>
                </div>
              </div>

              {/* Recessed Molded CRT Monitor Well with Power-On Beam */}
              <div className="arcade-crt-well">
                <div
                  ref={wrapRef}
                  className="arcade-crt-screen arcade-crt-poweron relative aspect-[860/380] max-h-[52dvh] w-full select-none bg-[#05080d]"
                >
                  <canvas
                    ref={canvasRef}
                    onPointerDown={handleCanvasPointerDown}
                    onPointerMove={handleCanvasPointerMove}
                    onPointerUp={handleCanvasPointerUp}
                    onPointerCancel={handleCanvasPointerUp}
                    onPointerLeave={handleCanvasPointerUp}
                    className="block h-full w-full touch-none cursor-pointer"
                  />
                  <div aria-hidden="true" className="arcade-crt-glass pointer-events-none absolute inset-0" />
                  {roundFlash && (
                    <div className="pointer-events-none absolute inset-x-0 top-8 flex justify-center px-3">
                      <span className="bg-[#05080d]/92 px-3.5 py-1 font-mono text-[10px] font-semibold tracking-[0.2em] text-[#fce3ad] uppercase shadow-[0_0_18px_rgba(217,155,67,0.35)]">
                        {roundFlash}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Angled Brushed-Metal Control Deck with Reactive Ball-Top Joystick & Domed Pushbuttons */}
            <div className="arcade-control-deck px-3 py-3 sm:px-5 sm:py-3.5">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3">
                  {/* Live reactive joystick indicator (desktop / tablet) */}
                  <div
                    className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-full border border-[#324359] bg-[#060a11] shadow-[inset_0_3px_8px_rgba(0,0,0,0.9)] sm:flex"
                    aria-hidden="true"
                  >
                    <div
                      className="transition-transform duration-100"
                      style={{
                        transform:
                          stickPose === 'up'
                            ? 'translateY(-7px)'
                            : stickPose === 'down'
                            ? 'translateY(7px)'
                            : 'translateY(0px)',
                      }}
                    >
                      <div className="h-5 w-5 rounded-full bg-gradient-to-br from-[#ffaea0] via-[#d86655] to-[#7d2e24] shadow-[0_2px_6px_rgba(0,0,0,0.85)]" />
                    </div>
                  </div>

                  {/* Wide Tactile Domed Arcade Buttons */}
                  <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
                    <button
                      type="button"
                      onPointerDown={() => queueJump()}
                      className="arcade-dome-btn-teal inline-flex min-h-[54px] items-center justify-center gap-2 rounded-[10px] px-5 py-2 font-mono text-xs font-bold tracking-[0.14em] uppercase touch-none select-none sm:min-h-[46px] sm:min-w-[132px]"
                    >
                      <ArrowUp className="h-4 w-4 shrink-0" />
                      Jump
                    </button>
                    <button
                      type="button"
                      onPointerDown={() => setDuckState(true)}
                      onPointerUp={() => setDuckState(false)}
                      onPointerCancel={() => setDuckState(false)}
                      onPointerLeave={() => setDuckState(false)}
                      className="arcade-dome-btn-amber inline-flex min-h-[54px] items-center justify-center gap-2 rounded-[10px] px-4 py-2 font-mono text-xs font-bold tracking-[0.08em] uppercase touch-none select-none sm:min-h-[46px] sm:min-w-[152px]"
                    >
                      <ArrowDown className="h-4 w-4 shrink-0" />
                      Duck / Slide
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-1">
                  <span className="font-mono text-[10px] text-slate-400">
                    {inputMode === 'gamepad'
                      ? 'Gamepad: A Jump · Down Duck'
                      : 'Space/↑ Jump · S/↓ Duck'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      simRef.current.playing = false;
                      setBestScore((prev) => {
                        if (simRef.current.score > prev) {
                          writeBestScore(simRef.current.score);
                          setIsNewBest(true);
                          return simRef.current.score;
                        }
                        return prev;
                      });
                      if (!roundReportedRef.current) {
                        roundReportedRef.current = true;
                        trackArcadeEvent({
                          kind: 'sample_round',
                          reason: 'skipped',
                          score: simRef.current.score,
                        });
                      }
                      setPhase('transmission');
                      playTransmissionChord();
                    }}
                    className="inline-flex min-h-[32px] items-center font-mono text-[11px] text-[#7ae6db] underline-offset-4 hover:underline"
                  >
                    Skip to 86.6 FM →
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {phase === 'transmission' && (
          <div className="flex flex-col">
            <div className="space-y-4 bg-[#080d14] p-4 text-center sm:space-y-5 sm:p-6">
              {/* Clean Arcade Results Scoreboard inside recessed CRT well */}
              <div className="arcade-crt-well mx-auto max-w-lg">
                <div className="arcade-crt-screen relative bg-[#050911] p-4 sm:p-5">
                  <div aria-hidden="true" className="arcade-crt-glass pointer-events-none absolute inset-0" />
                  <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 font-mono text-[10px] tracking-[0.18em]">
                      <span className="text-[#7ae6db]">RUN COMPLETE · 86.6 FM</span>
                      {isNewBest ? (
                        <span className="arcade-blink-prompt text-[#fce3ad]">★ NEW HI-SCORE</span>
                      ) : (
                        <span className="text-slate-400">BEST {bestScore}</span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-3 font-mono tabular-nums">
                      <div>
                        <span className="block text-[9px] text-slate-400">RANK</span>
                        <strong className="mt-0.5 block font-display text-3xl leading-none" style={{ color: gradeInfo.color }}>
                          {gradeInfo.grade}
                        </strong>
                      </div>
                      <div>
                        <span className="block text-[9px] text-slate-400">SCORE</span>
                        <strong className="mt-1.5 block text-base text-white sm:text-lg">{hudScore}</strong>
                      </div>
                      <div>
                        <span className="block text-[9px] text-slate-400">86.6</span>
                        <strong className="mt-1.5 block text-base text-[#f4cf8b] sm:text-lg">{hudFragments}</strong>
                      </div>
                      <div>
                        <span className="block text-[9px] text-slate-400">COMBO</span>
                        <strong className="mt-1.5 block text-base text-[#7ae6db] sm:text-lg">x{simRef.current.maxCombo}</strong>
                      </div>
                    </div>

                    {/* Classic 3-Letter Arcade Initials + Share Card + Global Top 10 */}
                    <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 pt-3">
                      <label className="flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                        <span>INITIALS</span>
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
                          className="min-h-[38px] w-16 rounded-[3px] border border-[#f4cf8b]/60 bg-[#0b1320] text-center font-mono text-base font-bold tracking-[0.2em] text-[#fff3d6] uppercase focus:border-[#7ae6db] focus:outline-none sm:min-h-[34px] sm:text-xs"
                        />
                      </label>
                      {hudScore > 0 && (
                        <button
                          type="button"
                          disabled={postState === 'posting' || postState === 'posted'}
                          onClick={async () => {
                            playSfx('click');
                            const clean = saveArcadeInitials(initials || 'OBS');
                            setInitials(clean);
                            setPostState('posting');
                            setPostMsg(null);
                            const res = await submitArcadeLeaderboardScore({
                              gameId: 'teaser',
                              initials: clean,
                              score: hudScore,
                            });
                            if (res.ok) {
                              setPostState('posted');
                              setPostMsg(`Logged ${clean} · ${hudScore} to Top 10`);
                              setShowGlobal(true);
                              void loadTeaserLeaderboard();
                            } else {
                              setPostState('error');
                              setPostMsg('Global board unavailable — local best saved.');
                            }
                          }}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[3px] border border-[#7ae6db]/60 bg-[#0c2329] px-3 font-mono text-[10px] font-semibold text-[#b8faf3] hover:bg-[#13353e] disabled:opacity-55 sm:min-h-[34px]"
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
                          playSfx('click');
                          const clean = saveArcadeInitials(initials || 'OBS');
                          setInitials(clean);
                          try {
                            const res = await shareOrDownloadScoreCard({
                              gameTitle: 'Signal Runner',
                              cabinetCode: 'CAB 01 · TEASER',
                              initials: clean,
                              score: hudScore,
                              bestScore,
                              rank: gradeInfo.grade,
                              extraStat: `${hudFragments} SHARDS · x${simRef.current.maxCombo}`,
                              rivalLabel:
                                hudScore >= RIVAL_SCORE
                                  ? `★ PASSED ${RIVAL_NAME} (${RIVAL_SCORE})`
                                  : `RIVAL: ${RIVAL_NAME} · ${RIVAL_SCORE}`,
                              locale,
                            });
                            setShareMsg(
                              res.method === 'shared'
                                ? 'Score card shared!'
                                : 'PNG score card downloaded.'
                            );
                          } catch {
                            setShareMsg('Could not export score card.');
                          }
                        }}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-[3px] border border-[#f4cf8b]/60 bg-[#1f1608] px-3 font-mono text-[10px] font-semibold text-[#fce3ad] hover:bg-[#2d200b] sm:min-h-[34px]"
                      >
                        <Share2 className="h-3 w-3" />
                        Share Card
                      </button>
                    </div>
                    {(shareMsg || postMsg) && (
                      <p className="font-mono text-[10px] text-[#9ee0d8]" role="status">
                        {postMsg ?? shareMsg}
                      </p>
                    )}
                    <ArcadeSocialShareBar
                      compact
                      url={buildArcadeShareUrl({ kind: 'runner' })}
                      title={`Signal Runner — ${hudScore.toLocaleString()} PTS`}
                      text={`${sanitizeArcadeInitials(initials || 'OBS')} scored ${hudScore.toLocaleString()} on Signal Runner (86.6 FM). Click to play & beat it!`}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        playSfx('click');
                        const next = !showGlobal;
                        setShowGlobal(next);
                        if (next && globalRows.length === 0) void loadTeaserLeaderboard();
                      }}
                      className="font-mono text-[10px] text-slate-400 underline-offset-4 hover:text-[#f4cf8b] hover:underline"
                    >
                      {showGlobal ? 'Hide Global Top 10 ▴' : 'View Global Top 10 ▾'}
                    </button>
                    {showGlobal && (
                      <div className="space-y-1 border-t border-white/10 pt-2 text-left font-mono text-[10px] tabular-nums">
                        {globalLoading && (
                          <p className="text-center text-slate-400">Loading 86.6 FM leaderboard...</p>
                        )}
                        {globalError && (
                          <p className="text-center text-rose-300">{globalError}</p>
                        )}
                        {!globalLoading && !globalError && globalRows.length === 0 && (
                          <p className="text-center text-slate-400">No entries yet — set the first mark!</p>
                        )}
                        {!globalLoading &&
                          globalRows.map((row, idx) => (
                            <div
                              key={row.id}
                              className="flex items-center justify-between border-b border-white/5 py-1 last:border-0"
                            >
                              <span>
                                <span className="text-slate-500">{String(idx + 1).padStart(2, '0')}</span>{' '}
                                <strong className="text-[#fff3d6]">{row.initials}</strong>
                              </span>
                              <span className="text-[#f4cf8b]">{row.score.toLocaleString()}</span>
                            </div>
                          ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="mx-auto max-w-md space-y-2">
                <p className="font-mono text-[10px] tracking-[0.2em] text-[#7ae6db] uppercase">
                  86.6 FM · Incoming Transmission · 02:12
                </p>
                <h3 className="font-serif text-2xl text-slate-50 sm:text-3xl">
                  “Daniel? Don’t touch the commercial band.”
                </h3>
                <p className="text-xs leading-relaxed text-slate-300 sm:text-sm">
                  “You recovered {hudFragments} amber 86.6 fragment{hudFragments === 1 ? '' : 's'} (
                  {hudScore} pts · max combo x{simRef.current.maxCombo}). Follow the bicycle lights
                  past River Road before dawn.”
                </p>
                <p className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
                  Recording ends · Blackwood County, Nov 06, 1986
                </p>
              </div>
            </div>

            <div className="arcade-control-deck flex flex-col items-stretch justify-center gap-2.5 px-4 py-4 sm:flex-row sm:items-center sm:px-6">
              <button
                type="button"
                onClick={startRun}
                className="order-2 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[4px] border border-white/20 bg-[#0c1420] px-5 py-2.5 font-mono text-xs text-slate-200 transition-colors touch-manipulation hover:border-[#f4cf8b] hover:text-white sm:order-1"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Run Again
              </button>
              <button
                type="button"
                onClick={onStartEpisodeOne}
                className="arcade-dome-btn-amber order-1 inline-flex min-h-[50px] items-center justify-center gap-2 rounded-[8px] px-6 py-2.5 font-mono text-xs font-bold tracking-[0.14em] uppercase touch-manipulation sm:order-2"
              >
                Enter S1 E1: The Dead Frequency
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
