import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Play, Radio, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';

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
  speed: number;
  spawnInterval: number;
  accent: string;
  secondary: string;
}

const ROUNDS: RoundSpec[] = [
  {
    round: 1,
    timeLabel: '23:41',
    location: 'River Road',
    durationSec: 10,
    speed: 310,
    spawnInterval: 0.92,
    accent: '#e8aa4f',
    secondary: '#6bc4be',
  },
  {
    round: 2,
    timeLabel: '00:54',
    location: 'Substation Hum',
    durationSec: 11,
    speed: 390,
    spawnInterval: 0.72,
    accent: '#6bc4be',
    secondary: '#e8aa4f',
  },
  {
    round: 3,
    timeLabel: '02:12',
    location: 'Dead Band · 86.6 FM',
    durationSec: 12,
    speed: 470,
    spawnInterval: 0.56,
    accent: '#f7cf80',
    secondary: '#6bc4be',
  },
];

interface Entity {
  x: number;
  lane: 0 | 1 | 2;
  kind: 'pulse' | 'static';
  radius: number;
  hit: boolean;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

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
  const [hudSignals, setHudSignals] = useState(0);
  const [hudIntegrity, setHudIntegrity] = useState(3);
  const [hudTimeLeft, setHudTimeLeft] = useState(ROUNDS[0].durationSec);
  const [roundFlash, setRoundFlash] = useState<string | null>(null);

  // Ephemeral simulation state kept out of React renders for smooth 60fps
  const simRef = useRef({
    lane: 1 as 0 | 1 | 2,
    playerYRatio: 0.5,
    roundIdx: 0,
    roundElapsed: 0,
    spawnTimer: 0.35,
    score: 0,
    signals: 0,
    integrity: 3,
    entities: [] as Entity[],
    particles: [] as Particle[],
    scrollX: 0,
    shake: 0,
    lastHudSec: 10,
    playing: false,
  });

  const playTone = useCallback(
    (freq: number, dur: number, type: OscillatorType = 'triangle', gainPeak = 0.08) => {
      if (muted || typeof window === 'undefined') return;
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtor) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtor();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          void ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(gainPeak, ctx.currentTime + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + dur + 0.02);
      } catch {
        // Ignore audio restrictions safely
      }
    },
    [muted]
  );

  const playTransmissionChord = useCallback(() => {
    playTone(220, 0.9, 'sine', 0.07);
    window.setTimeout(() => playTone(329.63, 0.85, 'triangle', 0.06), 140);
    window.setTimeout(() => playTone(440, 1.15, 'sine', 0.06), 310);
  }, [playTone]);

  const startRun = useCallback(() => {
    const s = simRef.current;
    s.lane = 1;
    s.playerYRatio = 0.5;
    s.roundIdx = 0;
    s.roundElapsed = 0;
    s.spawnTimer = 0.3;
    s.score = 0;
    s.signals = 0;
    s.integrity = 3;
    s.entities = [];
    s.particles = [];
    s.scrollX = 0;
    s.shake = 0;
    s.lastHudSec = ROUNDS[0].durationSec;
    s.playing = true;

    setHudRound(1);
    setHudScore(0);
    setHudSignals(0);
    setHudIntegrity(3);
    setHudTimeLeft(ROUNDS[0].durationSec);
    setRoundFlash(`ROUND 1 · ${ROUNDS[0].timeLabel} · ${ROUNDS[0].location}`);
    setPhase('playing');
    playTone(330, 0.14, 'triangle', 0.07);
    window.setTimeout(() => setRoundFlash(null), 1600);
  }, [playTone]);

  const moveLane = useCallback(
    (delta: -1 | 1) => {
      const s = simRef.current;
      if (!s.playing) return;
      const next = Math.max(0, Math.min(2, s.lane + delta)) as 0 | 1 | 2;
      if (next !== s.lane) {
        s.lane = next;
        playTone(delta < 0 ? 420 : 310, 0.06, 'sine', 0.035);
      }
    },
    [playTone]
  );

  // Close on Escape + keyboard steering
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (phase === 'playing') {
        if (e.key === 'ArrowUp' || e.key.toLowerCase() === 'w') {
          e.preventDefault();
          moveLane(-1);
        } else if (e.key === 'ArrowDown' || e.key.toLowerCase() === 's') {
          e.preventDefault();
          moveLane(1);
        } else if (e.key === ' ') {
          e.preventDefault();
          // Quick cycle lane for effortless single-button play
          const s = simRef.current;
          const next = ((s.lane + 1) % 3) as 0 | 1 | 2;
          s.lane = next;
          playTone(360, 0.06, 'sine', 0.035);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, phase, moveLane, onClose, playTone]);

  // Reset on close + clean up AudioContext on unmount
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

  // Dedicated 60fps canvas loop (zero React re-renders per frame)
  useEffect(() => {
    if (!isOpen || phase !== 'playing') return;
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const w = Math.max(280, wrap.clientWidth);
      const h = Math.max(220, wrap.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(wrap);

    const laneCenterY = (lane: 0 | 1 | 2, h: number) => {
      const top = h * 0.34;
      const bot = h * 0.84;
      return top + (lane / 2) * (bot - top);
    };

    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      rafId = requestAnimationFrame(step);
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const s = simRef.current;
      if (!s.playing) return;
      const w = wrap.clientWidth || 640;
      const h = wrap.clientHeight || 340;
      const spec = ROUNDS[s.roundIdx];

      s.roundElapsed += dt;
      s.scrollX += spec.speed * dt;
      s.shake = Math.max(0, s.shake - dt * 16);

      // Update countdown label only when whole second changes
      const rem = Math.max(0, Math.ceil(spec.durationSec - s.roundElapsed));
      if (rem !== s.lastHudSec) {
        s.lastHudSec = rem;
        setHudTimeLeft(rem);
      }

      // Advance round or conclude with 86.6 FM transmission
      if (s.roundElapsed >= spec.durationSec) {
        if (s.roundIdx < ROUNDS.length - 1) {
          s.roundIdx += 1;
          s.roundElapsed = 0;
          s.entities = [];
          const next = ROUNDS[s.roundIdx];
          s.lastHudSec = next.durationSec;
          setHudRound(next.round);
          setHudTimeLeft(next.durationSec);
          setRoundFlash(`ROUND ${next.round} · ${next.timeLabel} · ${next.location}`);
          playTone(440 + s.roundIdx * 90, 0.24, 'triangle', 0.08);
          window.setTimeout(() => setRoundFlash(null), 1600);
        } else {
          s.playing = false;
          setPhase('transmission');
          playTransmissionChord();
          return;
        }
      }

      // Spawn pulses & static barriers
      s.spawnTimer -= dt;
      if (s.spawnTimer <= 0) {
        s.spawnTimer = spec.spawnInterval * (0.86 + Math.random() * 0.28);
        const lane = Math.floor(Math.random() * 3) as 0 | 1 | 2;
        const isPulse = Math.random() < (s.roundIdx === 2 ? 0.52 : 0.6);
        s.entities.push({
          x: w + 36,
          lane,
          kind: isPulse ? 'pulse' : 'static',
          radius: isPulse ? 14 : 18,
          hit: false,
        });
        // Add an occasional secondary hazard in rounds 2 & 3 leaving at least 1 open lane
        if (s.roundIdx >= 1 && !isPulse && Math.random() < 0.45) {
          const altLane = ((lane + 1 + Math.floor(Math.random() * 2)) % 3) as 0 | 1 | 2;
          s.entities.push({
            x: w + 36,
            lane: altLane,
            kind: 'pulse',
            radius: 13,
            hit: false,
          });
        }
      }

      // Smooth player lane glide
      const targetYRatio = laneCenterY(s.lane, h) / h;
      s.playerYRatio += (targetYRatio - s.playerYRatio) * Math.min(1, dt * (reducedMotion ? 30 : 14));
      const playerX = w * 0.19;
      const playerY = s.playerYRatio * h;

      // Update entities & check collisions
      for (const e of s.entities) {
        e.x -= spec.speed * dt;
        if (e.hit) continue;
        const ey = laneCenterY(e.lane, h);
        const dx = Math.abs(e.x - playerX);
        const dy = Math.abs(ey - playerY);
        if (dx < e.radius + 16 && dy < e.radius + 14) {
          e.hit = true;
          if (e.kind === 'pulse') {
            s.score += 100 * (s.roundIdx + 1);
            s.signals += 1;
            setHudScore(s.score);
            setHudSignals(s.signals);
            playTone(520 + s.roundIdx * 75, 0.12, 'triangle', 0.07);
            for (let i = 0; i < 8; i++) {
              const a = (Math.PI * 2 * i) / 8;
              s.particles.push({
                x: e.x,
                y: ey,
                vx: Math.cos(a) * (90 + Math.random() * 80),
                vy: Math.sin(a) * (90 + Math.random() * 80),
                life: 0.45,
                color: spec.accent,
              });
            }
          } else {
            s.integrity = Math.max(0, s.integrity - 1);
            s.shake = reducedMotion ? 0 : 7;
            setHudIntegrity(s.integrity);
            playTone(115, 0.22, 'sawtooth', 0.06);
            if (s.integrity <= 0) {
              // Trigger intercepted transmission even on early burnout so visitors always feel invited in
              s.playing = false;
              setPhase('transmission');
              playTransmissionChord();
              return;
            }
          }
        }
      }
      s.entities = s.entities.filter((e) => !e.hit && e.x > -60);

      for (const p of s.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
      }
      s.particles = s.particles.filter((p) => p.life > 0);

      // --- Render Low-Poly Temporal Noir Scene ---
      ctx.save();
      if (s.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * s.shake, (Math.random() - 0.5) * s.shake);
      }

      const sky = ctx.createLinearGradient(0, 0, 0, h);
      sky.addColorStop(0, '#05080f');
      sky.addColorStop(0.28, '#0c1926');
      sky.addColorStop(1, '#070b12');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, w, h);

      // Distant low-poly pine ridge silhouettes (parallax)
      ctx.fillStyle = '#0d2024';
      const ridgeStep = 58;
      const offset = (s.scrollX * 0.22) % ridgeStep;
      ctx.beginPath();
      ctx.moveTo(-ridgeStep, h * 0.28);
      for (let x = -ridgeStep; x < w + ridgeStep * 2; x += ridgeStep) {
        const peakH = 26 + Math.abs(Math.sin((x + s.scrollX * 0.22) * 0.015)) * 28;
        ctx.lineTo(x - offset + ridgeStep * 0.5, h * 0.28 - peakH);
        ctx.lineTo(x - offset + ridgeStep, h * 0.28);
      }
      ctx.lineTo(w + ridgeStep, h * 0.3);
      ctx.lineTo(-ridgeStep, h * 0.3);
      ctx.closePath();
      ctx.fill();

      // Road lane deck
      ctx.fillStyle = '#0b111b';
      ctx.fillRect(0, h * 0.28, w, h * 0.66);

      // Sodium streetlights horizon dashes
      for (let i = 0; i < 3; i++) {
        const ly = laneCenterY(i as 0 | 1 | 2, h);
        ctx.strokeStyle = i === s.lane ? spec.accent : 'rgba(148, 163, 184, 0.2)';
        ctx.globalAlpha = i === s.lane ? 0.55 : 0.4;
        ctx.setLineDash([18, 22]);
        ctx.lineDashOffset = s.scrollX * 0.9;
        ctx.lineWidth = i === s.lane ? 1.8 : 1;
        ctx.beginPath();
        ctx.moveTo(0, ly);
        ctx.lineTo(w, ly);
        ctx.stroke();
      }
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      // Subtle horizon frequency wave
      ctx.strokeStyle = spec.secondary;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 12) {
        const wy = h * 0.22 + Math.sin(x * 0.03 + s.scrollX * 0.025) * 9;
        if (x === 0) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Draw entities
      for (const e of s.entities) {
        const ey = laneCenterY(e.lane, h);
        if (e.kind === 'pulse') {
          ctx.save();
          ctx.translate(e.x, ey);
          ctx.strokeStyle = spec.accent;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, e.radius + 5, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = spec.accent;
          ctx.beginPath();
          ctx.moveTo(0, -e.radius);
          ctx.lineTo(e.radius, 0);
          ctx.lineTo(0, e.radius);
          ctx.lineTo(-e.radius, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        } else {
          ctx.save();
          ctx.translate(e.x, ey);
          ctx.fillStyle = '#1b1116';
          ctx.strokeStyle = '#e27463';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(-e.radius, e.radius * 0.78);
          ctx.lineTo(0, -e.radius);
          ctx.lineTo(e.radius, e.radius * 0.78);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draw investigator carrier bike / beacon silhouette
      ctx.save();
      ctx.translate(playerX, playerY);
      // Soft headlamp cone
      const beam = ctx.createLinearGradient(12, 0, 145, 0);
      beam.addColorStop(0, 'rgba(232, 170, 79, 0.34)');
      beam.addColorStop(1, 'rgba(232, 170, 79, 0)');
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(12, -5);
      ctx.lineTo(145, -36);
      ctx.lineTo(145, 36);
      ctx.lineTo(12, 5);
      ctx.closePath();
      ctx.fill();

      // Low-poly craft body
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-18, -10);
      ctx.lineTo(20, 0);
      ctx.lineTo(-18, 10);
      ctx.lineTo(-10, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = spec.accent;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      // Draw burst particles
      for (const p of s.particles) {
        ctx.globalAlpha = Math.max(0, p.life * 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
    };
  }, [isOpen, phase, reducedMotion, playTone, playTransmissionChord]);

  if (!isOpen) return null;

  const handleCanvasPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (phase !== 'playing') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const yPct = (e.clientY - rect.top) / Math.max(1, rect.height);
    const nextLane: 0 | 1 | 2 = yPct < 0.45 ? 0 : yPct < 0.72 ? 1 : 2;
    if (nextLane !== simRef.current.lane) {
      simRef.current.lane = nextLane;
      playTone(340 + (2 - nextLane) * 55, 0.06, 'sine', 0.035);
    }
  };

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-[var(--z-modal)] flex items-center justify-center bg-black/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Signal Run — 3-Round Preview"
    >
      <div className="flex w-full max-w-2xl flex-col overflow-hidden border border-amber-500/35 bg-[#070c14] text-slate-100 shadow-2xl">
        {/* Top bar */}
        <header className="flex items-center justify-between border-b border-white/10 bg-[#0b1320] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Radio className="h-4 w-4 text-amber-400" />
            <div>
              <p className="font-mono text-[10px] tracking-[0.2em] text-teal-300 uppercase">
                Orbit Arcade Preview · 86.6 FM
              </p>
              <h2 className="font-serif text-lg font-semibold text-slate-50">
                Signal Run — 3 Rounds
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
              aria-label="Close Signal Run preview"
              className="border border-white/15 p-2 text-slate-300 hover:border-amber-400/50 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {phase === 'intro' && (
          <div className="space-y-5 p-6 text-center sm:p-8">
            <div className="mx-auto max-w-md space-y-2">
              <p className="font-mono text-[11px] tracking-[0.18em] text-amber-300 uppercase">
                No reading required · ~30 seconds
              </p>
              <h3 className="font-serif text-3xl text-slate-50">
                Catch the broadcast before it fades.
              </h3>
              <p className="text-sm leading-relaxed text-slate-400">
                Pilot through three short waves on River Road — collect glowing amber 86.6 FM
                pulses and dodge red static spikes. Use <strong className="text-slate-200">Up / Down</strong>,{' '}
                <strong className="text-slate-200">W / S</strong>, <strong className="text-slate-200">Space</strong>, or tap any lane.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={startRun}
                className="inline-flex min-h-[44px] items-center gap-2 bg-[#d99b43] px-6 py-2.5 text-xs font-semibold tracking-[0.16em] text-[#07090d] uppercase transition hover:bg-[#eab867]"
              >
                <Play className="h-4 w-4 fill-current" />
                Play 3 Rounds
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
              <span className="text-slate-200">Score {hudScore}</span>
              <span className="text-teal-300">Pulses {hudSignals}</span>
              <span className="text-slate-400">
                Signal {'●'.repeat(hudIntegrity)}
                {'○'.repeat(Math.max(0, 3 - hudIntegrity))} · {hudTimeLeft}s
              </span>
            </div>
            <div ref={wrapRef} className="relative h-[300px] w-full select-none bg-[#05080d] sm:h-[340px]">
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointer}
                className="block h-full w-full touch-none cursor-pointer"
              />
              {roundFlash && (
                <div className="pointer-events-none absolute inset-x-0 top-4 flex justify-center">
                  <span className="border border-amber-400/40 bg-[#05080d]/90 px-3 py-1 font-mono text-[10px] tracking-[0.18em] text-amber-200 uppercase">
                    {roundFlash}
                  </span>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between border-t border-white/10 bg-[#09101b] px-4 py-2 font-mono text-[10px] text-slate-400">
              <span>Tap/click any lane or press W/S · Arrow keys · Space</span>
              <button
                type="button"
                onClick={() => {
                  simRef.current.playing = false;
                  setPhase('transmission');
                  playTransmissionChord();
                }}
                className="text-teal-300 hover:underline"
              >
                Tune straight to 86.6 FM →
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
                “You caught {hudSignals} carrier pulse{hudSignals === 1 ? '' : 's'} ({hudScore} pts).
                Follow the bicycle lights past River Road — tune 86.6 FM before dawn.”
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
                Play Again
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
