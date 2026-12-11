import { useEffect, useRef } from 'react';
import { soundEngine } from '../../audio/soundEngine';

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return false;
  if (document.documentElement.dataset.reducedMotion === 'true') return true;
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

const lifecycleListeners = new Set<() => void>();
let lifecycleWired = false;

function subscribeLifecycle(fn: () => void): () => void {
  if (typeof document !== 'undefined' && !lifecycleWired) {
    lifecycleWired = true;
    const notify = () => lifecycleListeners.forEach((cb) => cb());
    document.addEventListener('visibilitychange', notify);
    const mo = new MutationObserver(notify);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduced-motion'] });
    window.matchMedia?.('(prefers-reduced-motion: reduce)').addEventListener?.('change', notify);
  }
  lifecycleListeners.add(fn);
  return () => {
    lifecycleListeners.delete(fn);
  };
}

const canvasSizeCache = new WeakMap<HTMLCanvasElement, { w: number; h: number }>();
const canvasResizeObserved = new WeakSet<HTMLCanvasElement>();
let sharedCanvasRO: ResizeObserver | null = null;

function ensureSizeObserver(canvas: HTMLCanvasElement): void {
  if (typeof ResizeObserver === 'undefined' || canvasResizeObserved.has(canvas)) return;
  const host = canvas.parentElement ?? canvas;
  if (!sharedCanvasRO) {
    sharedCanvasRO = new ResizeObserver((entries) => {
      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const target = entry.target as HTMLElement;
        const cr = entry.contentRect;
        if (cr.width > 0 && cr.height > 0) {
          const w = Math.min(2048, Math.floor(cr.width));
          const h = Math.min(1024, Math.floor(cr.height));
          if (target instanceof HTMLCanvasElement) {
            canvasSizeCache.set(target, { w, h });
          } else {
            const childCanvas = target.querySelector('canvas');
            if (childCanvas) {
              canvasSizeCache.set(childCanvas, { w, h });
            }
          }
        }
      }
    });
  }
  canvasResizeObserved.add(canvas);
  sharedCanvasRO.observe(host);
}

function startVisualizerLoop(
  canvas: HTMLCanvasElement,
  draw: (now: number, reduced: boolean) => void,
  shouldAnimate = true
): () => void {
  let raf = 0;
  let disposed = false;
  let inView = true;

  const tick = (now: number) => {
    raf = 0;
    if (disposed || document.hidden || !inView) return;
    const reduced = prefersReducedMotion();
    draw(now, reduced);
    if (shouldAnimate && !reduced && !document.hidden && inView) {
      raf = requestAnimationFrame(tick);
    }
  };

  const sync = () => {
    if (disposed) return;
    if (document.hidden || !inView) {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
      return;
    }
    if (!raf) {
      raf = requestAnimationFrame(tick);
    }
  };

  let io: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== 'undefined') {
    io = new IntersectionObserver(
      (entries) => {
        const next = entries[0]?.isIntersecting ?? true;
        if (next !== inView) {
          inView = next;
          sync();
        }
      },
      { rootMargin: '80px' }
    );
    io.observe(canvas);
  }

  const unsub = subscribeLifecycle(sync);
  sync();

  return () => {
    disposed = true;
    io?.disconnect();
    unsub();
    if (raf) cancelAnimationFrame(raf);
  };
}

function setupCanvas(canvas: HTMLCanvasElement): { ctx: CanvasRenderingContext2D; w: number; h: number } | null {
  ensureSizeObserver(canvas);
  let cached = canvasSizeCache.get(canvas);
  if (!cached || cached.w <= 0 || cached.h <= 0) {
    const host = canvas.parentElement ?? canvas;
    const rect = host.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) {
      return null;
    }
    cached = {
      w: Math.max(1, Math.min(2048, Math.floor(rect.width))),
      h: Math.max(1, Math.min(1024, Math.floor(rect.height))),
    };
    canvasSizeCache.set(canvas, cached);
  }
  const { w, h } = cached;
  if (w < 2 || h < 2) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetW = Math.min(2560, Math.max(1, Math.floor(w * dpr)));
  const targetH = Math.min(1280, Math.max(1, Math.floor(h * dpr)));
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx || canvas.width <= 0 || canvas.height <= 0) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

/* ========================= 1. VERSATILE CRT OSCILLOSCOPE ========================= */
export function OscilloscopeCanvas({
  color = '#d99b43',
  secondaryColor = '#5ba4a4',
  frequency = 2.4,
  amplitude = 0.55,
  noise = 0.14,
  speed = 1.6,
  grid = true,
  reactive = true,
  spikeSignal = 0,
  heightClass = 'h-16',
  className = '',
  label,
}: {
  color?: string;
  secondaryColor?: string;
  frequency?: number;
  amplitude?: number;
  noise?: number;
  speed?: number;
  grid?: boolean;
  reactive?: boolean;
  spikeSignal?: number;
  heightClass?: string;
  className?: string;
  label?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const spikeRef = useRef(0);

  useEffect(() => {
    if (spikeSignal > 0) spikeRef.current = 1;
  }, [spikeSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const waveBuf = new Uint8Array(new ArrayBuffer(256));
    const xs = new Float32Array(221);
    const ys = new Float32Array(221);
    let lastDraw = 0;

    const draw = (now: number, reduced: boolean) => {
      spikeRef.current *= 0.92;
      const audioEnergy = reactive ? soundEngine.getEnergy() : 0;
      const hasLiveWave = reactive && soundEngine.getWaveformData(waveBuf);
      const isIdle = !hasLiveWave && audioEnergy < 0.02 && spikeRef.current < 0.04;
      if (!reduced && isIdle && lastDraw > 0 && now - lastDraw < 31) {
        return;
      }
      lastDraw = now;

      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? 1.2 : now * 0.001 * speed;
      const boost = 1 + audioEnergy * 0.55 + spikeRef.current * 0.7;

      ctx.clearRect(0, 0, w, h);

      if (grid) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
        ctx.lineWidth = 1;
        const cols = 8;
        const rows = 4;
        ctx.beginPath();
        for (let i = 1; i < cols; i++) {
          const x = Math.round((w / cols) * i) + 0.5;
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let j = 1; j < rows; j++) {
          const y = Math.round((h / rows) * j) + 0.5;
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
      }

      // Center zero line
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      const samples = Math.max(64, Math.min(220, Math.floor(w / 2.5)));
      const mid = h / 2;
      const maxAmp = h * 0.42 * amplitude;

      // Secondary 33-year echo trace
      ctx.save();
      ctx.strokeStyle = secondaryColor;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const env = Math.sin(u * Math.PI);
        const y =
          mid +
          Math.sin(u * Math.PI * 2 * (frequency * 1.5) - t * 0.72 + 1.1) * maxAmp * 0.55 * (0.4 + env * 0.6) +
          Math.cos(u * Math.PI * 2 * (frequency * 0.5) + t * 0.4) * maxAmp * 0.25;
        if (i === 0) ctx.moveTo(u * w, y);
        else ctx.lineTo(u * w, y);
      }
      ctx.stroke();
      ctx.restore();

      // Primary carrier phosphor trace (fast dual-pass glow without shadowBlur)
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const env = 0.32 + 0.68 * Math.pow(Math.sin(u * Math.PI), 0.7);
        const carrier =
          Math.sin(u * Math.PI * 2 * frequency + t) * 0.68 +
          Math.sin(u * Math.PI * 2 * (frequency * 2.04) - t * 1.35) * 0.22 +
          Math.sin(u * Math.PI * 2 * 0.65 + t * 0.55) * 0.14;
        const jitter =
          noise > 0
            ? (Math.sin(i * 19.7 + t * 23.1) * Math.cos(i * 7.3 - t * 17.9)) * noise * (1 + spikeRef.current * 1.4)
            : 0;
        let liveOffset = 0;
        if (hasLiveWave) {
          const idx = Math.floor(u * (waveBuf.length - 1));
          liveOffset = ((waveBuf[idx] - 128) / 128) * h * 0.7;
        }
        xs[i] = u * w;
        ys[i] = mid + (carrier * maxAmp * boost * env) + jitter * h * 0.26 + liveOffset * 0.45;
      }

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(xs[0], ys[0]);
      for (let i = 1; i <= samples; i++) {
        ctx.lineTo(xs[i], ys[i]);
      }
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = 4.2;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.65;
      ctx.stroke();
      ctx.restore();
    };

    return startVisualizerLoop(canvas, draw, true);
  }, [color, secondaryColor, frequency, amplitude, noise, speed, grid, reactive]);

  return (
    <div className={`relative w-full min-w-0 overflow-hidden ${heightClass} ${className}`}>
      <canvas
        ref={canvasRef}
        aria-label={label}
        aria-hidden={!label}
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 2. RADIO TUNER SPECTRUM + OSCILLOSCOPE ========================= */
export function RadioSpectrumCanvas({
  freqInt,
  targetInt = 866,
  proximity,
  hideNotchHint = false,
}: {
  freqInt: number;
  targetInt?: number;
  proximity: number;
  hideNotchHint?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const freqBuf = new Uint8Array(new ArrayBuffer(128));
    const isLocked = freqInt === targetInt;

    const draw = (now: number, reduced: boolean) => {
      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? 0.8 : now * 0.001;
      const hasFreq = soundEngine.getFrequencyData(freqBuf);

      ctx.clearRect(0, 0, w, h);

      // CRT background gradient
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, '#05070b');
      bg.addColorStop(1, '#080c12');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const splitY = Math.floor(h * 0.56);

      // Grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) {
        const x = Math.round((w / 10) * i) + 0.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(0, splitY + 0.5);
      ctx.lineTo(w, splitY + 0.5);
      ctx.stroke();

      // Top section: Dual-trace RF carrier waveform (fast dual-pass phosphor glow)
      const midTop = splitY * 0.5;
      const staticLvl = Math.max(0.02, 1 - proximity);
      ctx.save();
      ctx.strokeStyle = isLocked ? '#eab867' : proximity > 0.78 ? '#5ba4a4' : '#7b8a9b';
      ctx.beginPath();
      const samples = 160;
      for (let i = 0; i <= samples; i++) {
        const u = i / samples;
        const env = Math.sin(u * Math.PI);
        const detune = (freqInt - targetInt) * 0.14;
        const pure =
          Math.sin(u * Math.PI * 2 * (4.2 + detune * 0.2) + t * 5.2) * (0.3 + proximity * 0.7) +
          Math.sin(u * Math.PI * 2 * 8.4 - t * 3.1) * (isLocked ? 0.14 : 0.05);
        const hash = Math.sin(i * 43.17 + t * 58.3) * Math.cos(i * 17.9 - t * 31.7);
        const noise = hash * staticLvl * 0.95;
        const y = midTop + (pure * env * (splitY * 0.34)) + noise * (splitY * 0.36);
        if (i === 0) ctx.moveTo(u * w, y);
        else ctx.lineTo(u * w, y);
      }
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = isLocked ? 5 : 3.5;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = isLocked ? 2 : 1.4;
      ctx.stroke();
      ctx.restore();

      // Bottom section: FM Band Spectrum Analyzer (82.0 – 92.0 MHz)
      const bars = 48;
      const barW = w / bars;
      const targetNorm = (targetInt - 820) / 100;
      const curNorm = (freqInt - 820) / 100;
      const specBottom = h - 4;
      const specMaxH = h - splitY - 12;

      // Subtle target notch marker (hidden on Archivist until close/locked)
      const targetX = targetNorm * w;
      if (!hideNotchHint || isLocked || proximity > 0.9) {
        ctx.fillStyle = isLocked ? 'rgba(234, 184, 103, 0.16)' : 'rgba(217, 155, 67, 0.07)';
        ctx.fillRect(targetX - 10, splitY + 1, 20, h - splitY);
      }

      for (let b = 0; b < bars; b++) {
        const u = (b + 0.5) / bars;
        const dTarget = Math.abs(u - targetNorm);
        const mainPeak = Math.exp(-(dTarget * dTarget) / 0.0018);
        // Secondary faint ghost harmonics at 33-step offsets
        const side1 = Math.exp(-Math.pow(u - (targetNorm - 0.19), 2) / 0.0025) * 0.28;
        const side2 = Math.exp(-Math.pow(u - (targetNorm + 0.24), 2) / 0.0028) * 0.22;
        const jitter = (0.5 + 0.5 * Math.sin(b * 13.4 + t * 9.5)) * (0.28 - proximity * 0.14);
        const liveBin = hasFreq ? (freqBuf[(b * 2) % freqBuf.length] / 255) * 0.25 : 0;
        const level = Math.min(1, mainPeak * (0.45 + proximity * 0.58) + side1 + side2 + jitter + liveBin);
        const bh = Math.max(2, level * specMaxH);
        const nearCursor = Math.abs(u - curNorm) < 0.032;

        ctx.fillStyle =
          isLocked && dTarget < 0.04
            ? '#eab867'
            : nearCursor
            ? '#7cc2be'
            : dTarget < 0.055
            ? 'rgba(217, 155, 67, 0.72)'
            : 'rgba(116, 136, 156, 0.34)';
        ctx.fillRect(b * barW + 1, specBottom - bh, Math.max(1.5, barW - 2), bh);
      }

      // Live vertical tuning needle
      const curX = Math.round(curNorm * w) + 0.5;
      ctx.strokeStyle = isLocked ? '#f7dfad' : '#d99b43';
      ctx.lineWidth = isLocked ? 2 : 1.25;
      ctx.beginPath();
      ctx.moveTo(curX, splitY + 1);
      ctx.lineTo(curX, h);
      ctx.stroke();

      // Tiny needle triangle cap
      ctx.fillStyle = isLocked ? '#f7dfad' : '#d99b43';
      ctx.beginPath();
      ctx.moveTo(curX, splitY + 7);
      ctx.lineTo(curX - 4, splitY + 1);
      ctx.lineTo(curX + 4, splitY + 1);
      ctx.closePath();
      ctx.fill();

      // HUD labels drawn crisply inside canvas corners
      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = 'rgba(147, 159, 174, 0.65)';
      ctx.fillText('CH-A · RF WAVEFORM', 8, 13);
      ctx.fillText('BAND SPECTRUM · 82–92 MHz', 8, splitY + 13);
      ctx.textAlign = 'right';
      ctx.fillStyle = isLocked ? '#eab867' : 'rgba(147, 159, 174, 0.75)';
      ctx.fillText(`SNR ${Math.round(proximity * 42 - 8)} dB`, w - 8, 13);
      ctx.textAlign = 'left';

    };

    return startVisualizerLoop(canvas, draw, true);
  }, [freqInt, targetInt, proximity, hideNotchHint]);

  return (
    <div className="relative h-36 w-full min-w-0 overflow-hidden border border-[#1f2733] bg-[#05070b]">
      <canvas
        ref={canvasRef}
        aria-label={`Radio oscilloscope and spectrum tuned to ${(freqInt / 10).toFixed(1)} FM`}
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 3. CASSETTE TAPE WAVEFORM & DUAL VU METER ========================= */
export function CassetteTapeVisualizer({
  playing,
  progress01,
}: {
  playing: boolean;
  progress01: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = (now: number, reduced: boolean) => {
      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? progress01 * 10 : now * 0.001;
      const audioBoost = playing ? soundEngine.getEnergy() * 0.35 : 0;

      ctx.clearRect(0, 0, w, h);

      // Subtle center line
      const mid = h * 0.5;
      ctx.strokeStyle = 'rgba(217, 155, 67, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, mid);
      ctx.lineTo(w, mid);
      ctx.stroke();

      // Dual-channel symmetric magnetic tape spectrum
      const bars = Math.max(24, Math.min(54, Math.floor(w / 6)));
      const step = w / bars;
      for (let i = 0; i < bars; i++) {
        const u = i / bars;
        const speechMod =
          0.5 +
          0.5 * Math.sin(i * 0.55 + t * (playing ? 6.2 : 0)) *
            Math.cos(i * 0.22 - t * (playing ? 3.4 : 0));
        const tapeHiss = playing ? 0.14 + 0.18 * Math.abs(Math.sin(i * 19.1 + t * 14.3)) : 0.08;
        const pastHead = u <= progress01;
        const amp = playing
          ? Math.min(0.95, speechMod * 0.72 + tapeHiss + audioBoost)
          : 0.1 + (Math.sin(i * 1.9 + 0.5) * 0.5 + 0.5) * 0.18;
        const barH = Math.max(2, amp * (h * 0.82));

        ctx.fillStyle = playing
          ? amp > 0.78
            ? '#f7dfad'
            : '#d99b43'
          : pastHead
          ? 'rgba(217, 155, 67, 0.45)'
          : 'rgba(62, 76, 94, 0.65)';
        ctx.fillRect(i * step + 1, mid - barH / 2, Math.max(2, step - 2.2), barH);
      }

      // Playhead vertical hairline
      const headX = Math.max(1, Math.min(w - 1, progress01 * w));
      ctx.strokeStyle = playing ? '#f7dfad' : 'rgba(234, 184, 103, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(headX, 0);
      ctx.lineTo(headX, h);
      ctx.stroke();

    };

    return startVisualizerLoop(canvas, draw, playing);
  }, [playing, progress01]);

  return (
    <div className="relative h-11 min-w-0 flex-1 overflow-hidden border border-[#1a222d] bg-[#05070a]">
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 4. 3-PHASE POWER BUS VISUALIZER (FUSE PUZZLE) ========================= */
export function FusePhaseVisualizer({
  buses,
  targets = [11, 11, 11],
}: {
  buses: [number, number, number];
  targets?: [number, number, number];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const balanced = buses[0] === targets[0] && buses[1] === targets[1] && buses[2] === targets[2];
  const uniformTarget = targets[0] === targets[1] && targets[1] === targets[2];
  const targetSum = targets[0] + targets[1] + targets[2];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const colors = ['#d99b43', '#5ba4a4', '#94b0cf'];

    const draw = (now: number, reduced: boolean) => {
      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? 0.5 : now * 0.0026;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#05080c';
      ctx.fillRect(0, 0, w, h);

      // Reference envelope lines for primary target envelope
      const uniqueTargets = Array.from(new Set(targets));
      ctx.setLineDash([4, 5]);
      uniqueTargets.forEach((tg) => {
        const targetAmp = (tg / 20) * (h * 0.4);
        ctx.strokeStyle = balanced ? 'rgba(119, 194, 148, 0.45)' : 'rgba(147, 159, 174, 0.16)';
        ctx.beginPath();
        ctx.moveTo(0, h / 2 - targetAmp);
        ctx.lineTo(w, h / 2 - targetAmp);
        ctx.moveTo(0, h / 2 + targetAmp);
        ctx.lineTo(w, h / 2 + targetAmp);
        ctx.stroke();
      });
      ctx.setLineDash([]);

      buses.forEach((val, idx) => {
        const matched = val === targets[idx];
        const amp = (val / 20) * (h * 0.4);
        const phaseOffset = (idx * Math.PI * 2) / 3;
        const col = balanced || matched ? '#77c294' : colors[idx];
        ctx.save();
        ctx.strokeStyle = col;
        ctx.lineWidth = matched ? 1.8 : 1.25;
        ctx.globalAlpha = balanced ? 0.9 : 0.78;
        ctx.beginPath();
        for (let i = 0; i <= 100; i++) {
          const u = i / 100;
          const jitter = val > 15 ? Math.sin(i * 19 + t * 22) * (val - 14) * 0.4 : 0;
          const y = h / 2 + Math.sin(u * Math.PI * 4 + t + phaseOffset) * amp + jitter;
          if (i === 0) ctx.moveTo(u * w, y);
          else ctx.lineTo(u * w, y);
        }
        ctx.stroke();
        ctx.restore();
      });

      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = balanced ? '#77c294' : '#7b8a9b';
      ctx.fillText(
        balanced
          ? `3-PHASE HARMONIC LOCK · ${targetSum} MWs`
          : uniformTarget
          ? `3-PHASE BUS MONITOR · TARGET DASH = ${targets[0]}`
          : `3-PHASE BLEED MONITOR · ${buses.join('/')} MWs`,
        8,
        13
      );
    };

    return startVisualizerLoop(canvas, draw, true);
  }, [buses, targets, balanced, uniformTarget, targetSum]);

  return (
    <div className="relative h-24 w-full min-w-0 overflow-hidden border border-[#1f2733] bg-[#05080c]">
      <canvas
        ref={canvasRef}
        aria-label={`Three-phase bus monitor: ${buses.join(', ')} megawatt-seconds`}
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 5. LISSAJOUS COIL HARMONIC SCOPE (COIL PUZZLE) ========================= */
export function CoilHarmonicVisualizer({
  coils,
  targets = [3, 6, 9],
}: {
  coils: [number, number, number];
  targets?: [number, number, number];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const locked = coils[0] === targets[0] && coils[1] === targets[1] && coils[2] === targets[2];

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = (now: number, reduced: boolean) => {
      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? 0.4 : now * 0.0014;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#05070b';
      ctx.fillRect(0, 0, w, h);

      // Left: Lissajous knot; Right: Combined standing wave
      const cx = Math.min(h * 0.72, w * 0.24);
      const cy = h * 0.5;
      const r = Math.min(cx - 12, h * 0.39);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      const [a, b, c] = coils;
      ctx.save();
      ctx.strokeStyle = locked ? '#eab867' : '#5ba4a4';
      ctx.beginPath();
      const pts = 220;
      for (let i = 0; i <= pts; i++) {
        const theta = (i / pts) * Math.PI * 2;
        const x = cx + Math.sin(theta * (a * 0.5) + t) * r * 0.85;
        const y = cy + Math.sin(theta * (b * 0.5) + Math.cos(theta * (c * 0.25)) * 0.35 + t * 0.7) * r * 0.85;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.globalAlpha = 0.22;
      ctx.lineWidth = locked ? 4.8 : 3.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.lineWidth = locked ? 1.8 : 1.3;
      ctx.stroke();
      ctx.restore();

      // Right standing wave panel
      const waveLeft = cx + r + 18;
      const waveW = Math.max(40, w - waveLeft - 12);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
      ctx.beginPath();
      ctx.moveTo(waveLeft, cy);
      ctx.lineTo(waveLeft + waveW, cy);
      ctx.stroke();

      ctx.save();
      ctx.strokeStyle = locked ? '#eab867' : '#d99b43';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i <= 110; i++) {
        const u = i / 110;
        const sum =
          Math.sin(u * Math.PI * a + t * 2) * 0.45 +
          Math.sin(u * Math.PI * b - t * 2.6) * 0.32 +
          Math.sin(u * Math.PI * c + t * 3.2) * 0.23;
        const y = cy + sum * (h * 0.34) * Math.sin(u * Math.PI);
        if (i === 0) ctx.moveTo(waveLeft + u * waveW, y);
        else ctx.lineTo(waveLeft + u * waveW, y);
      }
      ctx.stroke();
      ctx.restore();

      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = locked ? '#eab867' : '#9fb0c2';
      ctx.fillText(locked ? 'HARMONIC RATIO 1:2:3 LOCKED' : `RATIO ${a}:${b}:${c}`, waveLeft, 14);

    };

    return startVisualizerLoop(canvas, draw, true);
  }, [coils, locked]);

  return (
    <div className="relative h-28 w-full min-w-0 overflow-hidden border border-[#1f2733] bg-[#05070b]">
      <canvas
        ref={canvasRef}
        aria-label={`Copper coil harmonic scope ${coils.join(':')}`}
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 6. VOICEPRINT / SPECTROGRAM MATCHER ========================= */
export function VoiceprintVisualizer({
  mode,
  sequence = [],
  candidateId = '',
}: {
  mode: 'assemble' | 'compare';
  sequence?: string[];
  candidateId?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = (now: number, reduced: boolean) => {
      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? 0.5 : now * 0.002;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#05070b';
      ctx.fillRect(0, 0, w, h);

      if (mode === 'assemble') {
        const segW = w / 4;
        const seeds: Record<string, number> = { v1: 1.4, v2: 2.3, v3: 3.1, v4: 4.0 };
        for (let s = 0; s < 4; s++) {
          const id = sequence[s];
          const x0 = s * segW;
          const correctSpot = id === `v${s + 1}`;
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
          ctx.strokeRect(x0 + 0.5, 0.5, segW - 1, h - 1);

          const bars = 14;
          const bw = (segW - 12) / bars;
          for (let b = 0; b < bars; b++) {
            const u = b / bars;
            const env = Math.sin(u * Math.PI);
            const val = id
              ? (0.28 + 0.72 * Math.abs(Math.sin(b * seeds[id] + t * 2.2))) * env
              : 0.06 + 0.06 * Math.abs(Math.sin(b * 9 + t * 4 + s));
            const bh = Math.max(2, val * (h - 20));
            ctx.fillStyle = !id
              ? 'rgba(102, 114, 130, 0.3)'
              : correctSpot && sequence.length === 4
              ? '#77c294'
              : '#d99b43';
            ctx.fillRect(x0 + 6 + b * bw, h / 2 - bh / 2, Math.max(1.5, bw - 1.5), bh);
          }

          ctx.font = '9px "IBM Plex Mono", monospace';
          ctx.fillStyle = id ? '#eab867' : '#586575';
          ctx.fillText(id ? `SEG ${s + 1} · ${id.toUpperCase()}` : `SLOT 0${s + 1}`, x0 + 6, 12);
        }
      } else {
        // Side-by-side overlay: Master 86.6 FM voiceprint vs selected candidate
        const matchPct =
          candidateId === 'self_2019'
            ? 99.8
            : candidateId === 'maren_1953'
            ? 41.2
            : candidateId === 'emil_1920'
            ? 34.6
            : candidateId === 'voss_1986'
            ? 27.9
            : 0;
        const phaseDrift =
          candidateId === 'self_2019'
            ? 0.02
            : candidateId === 'maren_1953'
            ? 1.5
            : candidateId === 'emil_1920'
            ? 2.2
            : 2.9;

        const mid = h * 0.54;
        // Master trace (amber)
        ctx.save();
        ctx.strokeStyle = '#d99b43';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 140; i++) {
          const u = i / 140;
          const env = Math.sin(u * Math.PI);
          const y =
            mid +
            (Math.sin(u * 26 + t) * 0.55 + Math.cos(u * 41 - t * 0.8) * 0.3 + Math.sin(u * 13) * 0.25) *
              (h * 0.34) *
              env;
          if (i === 0) ctx.moveTo(u * w, y);
          else ctx.lineTo(u * w, y);
        }
        ctx.stroke();
        ctx.restore();

        // Candidate trace (teal/green)
        if (candidateId) {
          ctx.save();
          ctx.strokeStyle = candidateId === 'self_2019' ? '#77c294' : '#5ba4a4';
          ctx.lineWidth = candidateId === 'self_2019' ? 1.8 : 1.25;
          ctx.globalAlpha = candidateId === 'self_2019' ? 0.92 : 0.65;
          ctx.beginPath();
          for (let i = 0; i <= 140; i++) {
            const u = i / 140;
            const env = Math.sin(u * Math.PI);
            const scale = candidateId === 'self_2019' ? 1 : 0.72;
            const y =
              mid +
              (Math.sin(u * (26 + phaseDrift * 3) + t + phaseDrift) * 0.55 +
                Math.cos(u * (41 - phaseDrift * 4) - t * 0.8) * 0.3 +
                Math.sin(u * 13 + phaseDrift) * 0.25) *
                (h * 0.34 * scale) *
                env;
            if (i === 0) ctx.moveTo(u * w, y);
            else ctx.lineTo(u * w, y);
          }
          ctx.stroke();
          ctx.restore();
        }

        ctx.font = '10px "IBM Plex Mono", monospace';
        ctx.fillStyle = '#d99b43';
        ctx.fillText('86.6 FM MASTER', 8, 13);
        ctx.textAlign = 'right';
        ctx.fillStyle = candidateId === 'self_2019' ? '#77c294' : '#7cc2be';
        ctx.fillText(candidateId ? `CORRELATION: ${matchPct.toFixed(1)}%` : 'SELECT CANDIDATE TO OVERLAY', w - 8, 13);
        ctx.textAlign = 'left';
      }

    };

    return startVisualizerLoop(canvas, draw, true);
  }, [mode, sequence, candidateId]);

  return (
    <div className="relative h-24 w-full min-w-0 overflow-hidden border border-[#1f2733] bg-[#05070b]">
      <canvas
        ref={canvasRef}
        aria-label={mode === 'assemble' ? 'Voice transmission segments visualizer' : 'Voiceprint correlation spectrogram'}
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 7. TEMPORAL PHASE RING (DOOR / ORIGIN PUZZLES) ========================= */
export function TemporalPhaseVisualizer({
  selectedYears,
  expected,
}: {
  selectedYears: string[];
  expected: string[];
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const allMatch =
    selectedYears.length === expected.length &&
    selectedYears.every((yr, i) => yr === expected[i]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const draw = (now: number, reduced: boolean) => {
      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? 0 : now * 0.0009;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#05070b';
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2;
      const maxR = Math.min(w, h) * 0.42;

      const eras = ['1920', '1953', '1986', '2019'];
      eras.forEach((yr, idx) => {
        const active = selectedYears.includes(yr);
        const r = maxR * (0.4 + idx * 0.2);
        ctx.beginPath();
        ctx.strokeStyle = allMatch
          ? 'rgba(234, 184, 103, 0.78)'
          : active
          ? 'rgba(91, 164, 164, 0.72)'
          : 'rgba(102, 114, 130, 0.2)';
        ctx.lineWidth = active ? 1.8 : 1;
        ctx.arc(cx, cy, r, t * (idx % 2 === 0 ? 1 : -1), t * (idx % 2 === 0 ? 1 : -1) + Math.PI * (active ? 1.75 : 1.1));
        ctx.stroke();

        // Orbiting year node
        const ang = -Math.PI / 2 + (idx / 4) * Math.PI * 2 + (active ? t * 0.6 : 0);
        const nx = cx + Math.cos(ang) * r;
        const ny = cy + Math.sin(ang) * r;
        ctx.fillStyle = active ? (allMatch ? '#eab867' : '#7cc2be') : '#445264';
        ctx.beginPath();
        ctx.arc(nx, ny, active ? 3.5 : 2.2, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.font = '10px "IBM Plex Mono", monospace';
      ctx.fillStyle = allMatch ? '#eab867' : '#7b8a9b';
      ctx.fillText(allMatch ? 'PHASE LOCKED · +33 YR AXIS' : `SYNC ${selectedYears.length}/${expected.length}`, 8, 14);
      ctx.textAlign = 'right';
      ctx.fillText(selectedYears.length > 0 ? selectedYears.join(' → ') : 'AWAITING SEQUENCE', w - 8, 14);
      ctx.textAlign = 'left';

    };

    return startVisualizerLoop(canvas, draw, true);
  }, [selectedYears, expected, allMatch]);

  return (
    <div className="relative h-28 w-full min-w-0 overflow-hidden border border-[#1f2733] bg-[#05070b]">
      <canvas
        ref={canvasRef}
        aria-label="Temporal phase synchronization ring"
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 8. LIVE AUDIO LEVEL METER (MIXER / HUD) ========================= */
export function AudioLevelMeter({
  enabled,
  masterVolume,
}: {
  enabled: boolean;
  masterVolume: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const freqBuf = new Uint8Array(new ArrayBuffer(128));

    const draw = (now: number, reduced: boolean) => {
      const setup = setupCanvas(canvas);
      if (!setup) return;
      const { ctx, w, h } = setup;
      const t = reduced ? 0.5 : now * 0.004;

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#05080c';
      ctx.fillRect(0, 0, w, h);

      const segs = 32;
      const segW = (w - 8) / segs;
      const scale = enabled ? masterVolume / 100 : 0;
      const hasFreq = enabled && soundEngine.getFrequencyData(freqBuf);

      for (let i = 0; i < segs; i++) {
        let lvl = 0;
        if (enabled) {
          const live = hasFreq ? freqBuf[i % freqBuf.length] / 255 : 0;
          const idle = (0.14 + 0.16 * Math.abs(Math.sin(i * 0.45 + t))) * scale;
          lvl = Math.max(live * 1.15, idle);
        }
        const bh = Math.max(2, Math.min(1, lvl) * (h - 6));
        ctx.fillStyle = !enabled
          ? 'rgba(68, 82, 100, 0.35)'
          : lvl > 0.78
          ? '#c75a4a'
          : lvl > 0.48
          ? '#eab867'
          : '#5ba4a4';
        ctx.fillRect(4 + i * segW, h - 3 - bh, Math.max(2, segW - 2), bh);
      }

    };

    return startVisualizerLoop(canvas, draw, enabled);
  }, [enabled, masterVolume]);

  return (
    <div className="relative h-9 w-full min-w-0 overflow-hidden border border-[#1f2733] bg-[#05080c]">
      <canvas
        ref={canvasRef}
        aria-label={enabled ? 'Live audio output spectrum' : 'Audio muted'}
        className="absolute inset-0 block h-full w-full"
      />
    </div>
  );
}

/* ========================= 9. COMPACT SOUND-BAR MICRO INDICATOR ========================= */
export function MiniSignalBars({ active, color = '#eab867' }: { active: boolean; color?: string }) {
  return (
    <span className="inline-flex h-3 items-end gap-[2px]" aria-hidden="true">
      {[0.4, 0.9, 0.6, 0.85].map((h, i) => (
        <span
          key={i}
          className={active ? 'freq-bar w-[2px]' : 'w-[2px] opacity-35'}
          style={{
            height: active ? `${Math.round(h * 12)}px` : '3px',
            backgroundColor: color,
            animationDelay: `${i * 0.14}s`,
          }}
        />
      ))}
    </span>
  );
}
