import { useEffect, useRef } from 'react';
import type { YearKey } from '../../types/game';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

export function SceneAtmosphere({
  year,
  flashlightOn,
  beam,
}: {
  year: YearKey;
  flashlightOn: boolean;
  beam: { x: number; y: number };
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const beamRef = useRef(beam);
  const flashRef = useRef(flashlightOn);

  useEffect(() => {
    beamRef.current = beam;
  }, [beam]);

  useEffect(() => {
    flashRef.current = flashlightOn;
  }, [flashlightOn]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const isReduced = () =>
      document.documentElement.dataset.reducedMotion === 'true' || Boolean(mq?.matches);

    let raf = 0;
    const count = year === 1986 ? 64 : year === 1953 ? 46 : 38;
    const particles: Particle[] = Array.from({ length: count }, (_, i) => ({
      x: ((i * 97) % 1000) / 1000,
      y: ((i * 53) % 1000) / 1000,
      vx: year === 1986 ? -0.09 : year === 1953 ? -0.015 + (i % 5) * 0.006 : (i % 7 - 3) * 0.004,
      vy: year === 1986 ? 0.58 + (i % 4) * 0.14 : year === 1953 ? 0.055 + (i % 3) * 0.025 : year === 1920 ? -0.022 - (i % 3) * 0.01 : 0.015 + (i % 3) * 0.008,
      size: year === 1986 ? 1 + (i % 2) * 0.4 : 1.1 + (i % 4) * 0.65,
      alpha: 0.14 + (i % 5) * 0.07,
      phase: i * 0.9,
    }));

    // Floating dust motes revealed inside the brass flashlight cone
    const motes: Particle[] = Array.from({ length: 42 }, (_, i) => ({
      x: ((i * 131 + 17) % 1000) / 1000,
      y: ((i * 71 + 43) % 1000) / 1000,
      vx: ((i % 5) - 2) * 0.005,
      vy: ((i % 3) - 1) * 0.004,
      size: 0.9 + (i % 3) * 0.7,
      alpha: 0.35 + (i % 4) * 0.15,
      phase: i * 1.4,
    }));

    let last = performance.now();

    const clear = () => {
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    };

    const stop = () => {
      if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const frame = (now: number) => {
      raf = 0;
      if (document.hidden || isReduced()) {
        if (isReduced()) clear();
        return;
      }

      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const rect = canvas.getBoundingClientRect();
      const w = Math.max(1, Math.floor(rect.width));
      const h = Math.max(1, Math.floor(rect.height));
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const t = now * 0.001;

      // Subtle era atmospheric flicker (very gentle, never strobing)
      const flicker =
        year === 1986
          ? Math.max(0, Math.sin(t * 1.7) * Math.sin(t * 7.3) - 0.85) * 0.25
          : year === 1920
          ? (0.5 + 0.5 * Math.sin(t * 2.4)) * 0.035
          : 0;
      if (flicker > 0.004) {
        ctx.fillStyle = year === 1920 ? `rgba(217, 155, 67, ${flicker})` : `rgba(234, 184, 103, ${flicker})`;
        ctx.fillRect(0, 0, w, h);
      }

      // Faint drifting mist band near bottom horizon
      const mistX = ((t * 12) % (w * 1.5)) - w * 0.25;
      const mist = ctx.createRadialGradient(mistX, h * 0.82, 10, mistX, h * 0.82, w * 0.45);
      const mistCol =
        year === 1953
          ? 'rgba(130, 182, 188, 0.07)'
          : year === 1920
          ? 'rgba(210, 161, 95, 0.06)'
          : year === 2019
          ? 'rgba(126, 162, 201, 0.06)'
          : 'rgba(148, 163, 184, 0.06)';
      mist.addColorStop(0, mistCol);
      mist.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, h * 0.45, w, h * 0.55);

      // Era weather particles
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.x += p.vx * dt + (year === 1953 ? Math.sin(t * 1.1 + p.phase) * 0.008 * dt : 0);
        p.y += p.vy * dt;
        if (p.y > 1.05) {
          p.y = -0.05;
          p.x = (p.x + 0.37) % 1;
        }
        if (p.y < -0.05) {
          p.y = 1.05;
          p.x = (p.x + 0.29) % 1;
        }
        if (p.x < -0.05) p.x = 1.05;
        if (p.x > 1.05) p.x = -0.05;

        const px = p.x * w;
        const py = p.y * h;

        if (year === 1986) {
          ctx.strokeStyle = `rgba(186, 206, 224, ${p.alpha * 0.7})`;
          ctx.lineWidth = p.size * 0.8;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(px - 3.5, py + 15);
          ctx.stroke();
        } else if (year === 1953) {
          ctx.fillStyle = `rgba(210, 232, 235, ${p.alpha * 0.85})`;
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else if (year === 1920) {
          const glow = 0.55 + 0.45 * Math.sin(t * 2.6 + p.phase);
          ctx.fillStyle = `rgba(234, 184, 103, ${p.alpha * glow * 0.95})`;
          ctx.beginPath();
          ctx.arc(px, py, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(155, 190, 224, ${p.alpha * 0.6})`;
          ctx.fillRect(px, py, p.size, p.size);
        }
      }

      // Golden dust motes illuminated inside the brass flashlight spotlight
      if (flashRef.current) {
        const bx = (beamRef.current.x / 100) * w;
        const by = (beamRef.current.y / 100) * h;
        const radius = 165;
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          m.x = (m.x + m.vx * dt + 1) % 1;
          m.y = (m.y + m.vy * dt + 1) % 1;
          const mx = m.x * w;
          const my = m.y * h;
          const dist = Math.hypot(mx - bx, my - by);
          if (dist < radius) {
            const falloff = 1 - dist / radius;
            const twinkle = 0.5 + 0.5 * Math.sin(t * 3.1 + m.phase);
            ctx.fillStyle = `rgba(247, 223, 173, ${falloff * m.alpha * twinkle * 0.85})`;
            ctx.beginPath();
            ctx.arc(mx, my, m.size * (0.7 + falloff * 0.5), 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      if (isReduced()) {
        stop();
        clear();
      } else if (document.hidden) {
        stop();
      } else if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-reduced-motion'] });
    document.addEventListener('visibilitychange', sync);
    mq?.addEventListener?.('change', sync);
    sync();

    return () => {
      stop();
      mo.disconnect();
      document.removeEventListener('visibilitychange', sync);
      mq?.removeEventListener?.('change', sync);
    };
  }, [year]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}
