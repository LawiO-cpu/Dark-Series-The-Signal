import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Play,
  Radio,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useGamepad } from '../../hooks/useGamepad';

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

export const SignalRunTeaserModal: React.FC<SignalRunTeaserModalProps> = ({
  isOpen,
  audioEnabled,
  reducedMotion,
  onClose,
  onStartEpisodeOne,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const [phase, setPhase] = useState<Phase>('intro');
  const [muted, setMuted] = useState(!audioEnabled);
  const [hudRound, setHudRound] = useState<1 | 2 | 3>(1);
  const [hudScore, setHudScore] = useState(0);
  const [hudCombo, setHudCombo] = useState(1);
  const [hudFragments, setHudFragments] = useState(0);
  const [hudIntegrity, setHudIntegrity] = useState(3);
  const [hudTimeLeft, setHudTimeLeft] = useState(ROUNDS[0].durationSec);
  const [roundFlash, setRoundFlash] = useState<string | null>(null);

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

  const playTransmissionChord = useCallback(() => {
    playTone(220, 0.85, 'sine', 0.065);
    window.setTimeout(() => playTone(329.63, 0.85, 'triangle', 0.055), 140);
    window.setTimeout(() => playTone(440, 1.1, 'sine', 0.055), 310);
  }, [playTone]);

  const queueJump = useCallback(() => {
    const s = simRef.current;
    if (!s.playing) return;
    s.jumpBuffer = JUMP_BUFFER_WINDOW;
  }, []);

  const setDuckState = useCallback((down: boolean) => {
    const s = simRef.current;
    s.ducking = down;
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
    s.trail = [];
    s.lastHudSec = ROUNDS[0].durationSec;
    s.playing = true;

    setHudRound(1);
    setHudScore(0);
    setHudCombo(1);
    setHudFragments(0);
    setHudIntegrity(3);
    setHudTimeLeft(ROUNDS[0].durationSec);
    setRoundFlash(`ROUND 1 · ${ROUNDS[0].timeLabel} · ${ROUNDS[0].location}`);
    setPhase('playing');
    playTone(330, 0.14, 'triangle', 0.07);
    window.setTimeout(() => setRoundFlash(null), 1600);
  }, [playTone]);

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
          playTone(440 + s.roundIdx * 95, 0.22, 'triangle', 0.08);
          window.setTimeout(() => setRoundFlash(null), 1600);
        } else {
          s.playing = false;
          setPhase('transmission');
          playTransmissionChord();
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
          playTone(520, 0.07, 'triangle', 0.06);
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
          if (s.vy > 680) playTone(160, 0.05, 'triangle', 0.055);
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
          s.score += 25 * s.combo;
          setHudScore(s.score);
        }

        const hit = pRight > hx1 + 4 && pLeft < hx2 - 4 && pBot > hy1 + 3 && pTop < hy2 - 3;
        if (hit && s.invulnTimer <= 0) {
          s.integrity = Math.max(0, s.integrity - 1);
          s.combo = 1;
          s.invulnTimer = 1.05;
          s.shake = reducedMotion ? 0 : 8;
          setHudIntegrity(s.integrity);
          setHudCombo(1);
          playTone(115, 0.22, 'sawtooth', 0.065);
          spawnDust(RUNNER_X, s.py - ph * 0.5, 10, RUST, -60);
          if (s.integrity <= 0) {
            s.playing = false;
            setPhase('transmission');
            playTransmissionChord();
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
          s.score += 100 * s.combo;
          setHudFragments(s.fragments);
          setHudCombo(s.combo);
          setHudScore(s.score);
          playTone(540 + s.combo * 55, 0.11, 'triangle', 0.07);
          spawnDust(pk.x, pyShard, 8, AMBER_HI, -40);
        }
      }
      s.pickups = s.pickups.filter((pk) => !pk.taken && pk.x > -40);

      // Update dust particles
      for (let i = s.dust.length - 1; i >= 0; i--) {
        const dp = s.dust[i];
        dp.x += dp.vx * dt;
        dp.y += dp.vy * dt;
        dp.life -= dt;
        if (dp.life <= 0) s.dust.splice(i, 1);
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

      // Live oscilloscope horizon rail grows with combo
      const waveAmp = reducedMotion ? 1.4 : 1.4 + Math.min(5.5, (s.combo - 1) * 0.72);
      ctx.strokeStyle = s.combo >= 4 ? 'rgba(158, 224, 216, 0.8)' : 'rgba(217, 155, 67, 0.72)';
      ctx.lineWidth = 2;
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

      // 6. Collectible Amber 86.6 Fragments
      for (const pk of s.pickups) {
        if (pk.taken) continue;
        const bob = reducedMotion ? 0 : Math.sin(t * 7 + pk.x * 0.04) * 3.5;
        const pyShard = GROUND_Y - pk.yOffset + bob;

        // Wet reflection
        ctx.fillStyle = 'rgba(244, 207, 139, 0.12)';
        ctx.beginPath();
        ctx.ellipse(pk.x, GROUND_Y + 12, 10, 2.8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Resonance ring
        const rp = (t * 1.8 + pk.x * 0.01) % 1;
        ctx.strokeStyle = `rgba(158, 224, 216, ${((1 - rp) * 0.48).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(pk.x, pyShard, 9 + rp * 13, 0, Math.PI * 2);
        ctx.stroke();

        // Glow + diamond prism
        ctx.save();
        ctx.translate(pk.x, pyShard);
        ctx.rotate(Math.PI / 4 + (reducedMotion ? 0 : Math.sin(t * 3 + pk.x * 0.02) * 0.12));
        ctx.fillStyle = AMBER_HI;
        ctx.fillRect(-7, -7, 14, 14);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-7, -7, 14, 14);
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

      // Diegetic top strip inside canvas
      ctx.font = '10px monospace';
      ctx.fillStyle = 'rgba(147, 159, 174, 0.85)';
      ctx.textAlign = 'left';
      ctx.fillText(`BLACKWOOD HIGHWAY · ${spec.timeLabel} · ${spec.location.toUpperCase()}`, 18, 22);
      ctx.textAlign = 'right';
      ctx.fillText('UP / SPACE: JUMP · DOWN: DUCK / SLAM', LOGICAL_W - 18, 22);

      ctx.restore();
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isOpen, phase, reducedMotion, playTone, playTransmissionChord]);

  if (!isOpen) return null;

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const yPct = (e.clientY - rect.top) / Math.max(1, rect.height);
    if (yPct > 0.62) {
      setDuckState(true);
    } else {
      queueJump();
    }
  };

  const handleCanvasPointerUp = () => {
    setDuckState(false);
  };

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-black/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Signal Runner — 3-Round Preview"
    >
      <div className="flex w-full max-w-3xl flex-col overflow-hidden border border-amber-500/40 bg-[#070c14] text-slate-100 shadow-2xl">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-white/10 bg-[#0b1320] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 text-amber-400" />
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] text-teal-300 uppercase">
                Orbit Arcade · Cabinet 01 Preview
              </p>
              <h2 className="font-serif text-lg font-semibold text-slate-50">
                Signal Runner — 3 Rounds
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute teaser audio' : 'Mute teaser audio'}
              className="border border-white/15 p-2 text-slate-300 hover:border-amber-400/50 hover:text-white"
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Signal Runner preview"
              className="border border-white/15 p-2 text-slate-300 hover:border-amber-400/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {phase === 'intro' && (
          <div className="space-y-5 p-6 text-center sm:p-8">
            <div className="mx-auto max-w-lg space-y-2.5">
              <p className="font-mono text-[11px] tracking-[0.18em] text-amber-300 uppercase">
                Instant Play · ~35 seconds · 86.6 FM
              </p>
              <h3 className="font-serif text-3xl text-slate-50">
                Jump the fractures. Duck the static.
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                Jump over <strong className="text-teal-200">temporal fractures</strong> and duck
                beneath <strong className="text-rose-300">overhead static arcs</strong>. Grab{' '}
                <strong className="text-amber-300">amber 86.6 fragments</strong> to grow your combo
                across three waves on River Road.
              </p>
              <p className="font-mono text-[11px] text-slate-400">
                Up / W / Space: Jump · Down / S: Duck &amp; Fast-Drop Slam
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startRun}
                className="inline-flex min-h-[44px] items-center gap-2 bg-[#d99b43] px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#07090d] uppercase transition hover:bg-[#eab867]"
              >
                <Play className="h-4 w-4 fill-current" />
                Start Signal Runner
              </button>
              <button
                type="button"
                onClick={onStartEpisodeOne}
                className="inline-flex min-h-[44px] items-center gap-2 border border-white/20 px-4 py-2.5 font-mono text-xs text-slate-200 hover:border-teal-300/60"
              >
                Skip to Episode 1
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {phase === 'playing' && (
          <div className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#09101b] px-4 py-2 font-mono text-[11px] tabular-nums">
              <span className="text-amber-300">
                R{hudRound}/3 · {ROUNDS[hudRound - 1].location}
              </span>
              <span className="text-slate-100">Score {hudScore}</span>
              <span className={hudCombo >= 4 ? 'font-bold text-teal-300' : 'text-amber-200'}>
                Combo x{hudCombo}
              </span>
              <span className="text-amber-300">86.6: {hudFragments}</span>
              <span className="text-slate-400">
                {'●'.repeat(hudIntegrity)}
                {'○'.repeat(Math.max(0, 3 - hudIntegrity))} · {hudTimeLeft}s
              </span>
            </div>
            <div
              ref={wrapRef}
              className="relative aspect-[860/380] w-full select-none bg-[#05080d]"
            >
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                onPointerLeave={handleCanvasPointerUp}
                className="block h-full w-full touch-none cursor-pointer"
              />
              {roundFlash && (
                <div className="pointer-events-none absolute inset-x-0 top-10 flex justify-center">
                  <span className="border border-amber-400/45 bg-[#05080d]/92 px-3.5 py-1 font-mono text-[10px] tracking-[0.18em] text-amber-200 uppercase">
                    {roundFlash}
                  </span>
                </div>
              )}
            </div>
            {/* Responsive touch / click controls */}
            <div className="flex items-center justify-between gap-2 border-t border-white/10 bg-[#09101b] px-3 py-2 sm:px-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onPointerDown={() => queueJump()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 border border-teal-400/40 bg-teal-950/40 px-3 py-1.5 font-mono text-[10px] text-teal-200 active:bg-teal-400 active:text-[#05080d]"
                >
                  <ArrowUp className="h-3.5 w-3.5" />
                  Jump
                </button>
                <button
                  type="button"
                  onPointerDown={() => setDuckState(true)}
                  onPointerUp={() => setDuckState(false)}
                  onPointerCancel={() => setDuckState(false)}
                  onPointerLeave={() => setDuckState(false)}
                  className="inline-flex min-h-[38px] items-center gap-1.5 border border-amber-400/40 bg-amber-950/30 px-3 py-1.5 font-mono text-[10px] text-amber-200 active:bg-amber-400 active:text-[#05080d]"
                >
                  <ArrowDown className="h-3.5 w-3.5" />
                  Duck / Slide
                </button>
              </div>
              <span className="hidden font-mono text-[10px] text-slate-400 md:inline">
                {inputMode === 'gamepad'
                  ? 'Controller: A Jump · Down Duck · B Close'
                  : 'W / Up / Space: Jump · S / Down: Duck'}
              </span>
              <button
                type="button"
                onClick={() => {
                  simRef.current.playing = false;
                  setPhase('transmission');
                  playTransmissionChord();
                }}
                className="font-mono text-[10px] text-teal-300 hover:underline"
              >
                Skip to 86.6 FM →
              </button>
            </div>
          </div>
        )}

        {phase === 'transmission' && (
          <div className="space-y-5 bg-[#060a10] p-6 text-center sm:p-8">
            <div className="mx-auto max-w-md space-y-2.5">
              <p className="font-mono text-[11px] tracking-[0.22em] text-teal-300 uppercase">
                86.6 FM · Incoming Transmission · 02:12
              </p>
              <h3 className="font-serif text-3xl text-slate-50">
                “Daniel? Don’t touch the commercial band.”
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                “You recovered {hudFragments} amber 86.6 fragment{hudFragments === 1 ? '' : 's'} (
                {hudScore} pts · max combo x{simRef.current.maxCombo}). Follow the bicycle lights
                past River Road before dawn.”
              </p>
              <p className="font-mono text-[10px] tracking-[0.14em] text-slate-500 uppercase">
                Recording ends · Signal source: Blackwood County, Nov 06, 1986
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onStartEpisodeOne}
                className="inline-flex min-h-[44px] items-center gap-2 bg-[#d99b43] px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#07090d] uppercase transition hover:bg-[#eab867]"
              >
                Enter S1 E1: The Dead Frequency
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={startRun}
                className="inline-flex min-h-[44px] items-center gap-2 border border-white/20 px-4 py-2.5 font-mono text-xs text-slate-200 hover:border-amber-400/50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Run Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
