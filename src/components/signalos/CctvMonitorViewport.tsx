import { useEffect, useRef } from 'react';
import { Camera } from 'lucide-react';
import type { SurveillanceFeedDef } from '../../data/signalOsData';

export interface CctvMonitorViewportProps {
  feed: SurveillanceFeedDef;
  sec: number;
  subFrame: number; // 0..2 sub-frame ticker for realistic :FF readout
  playing: boolean;
  nearAnomaly: boolean;
  clockLabel: string;
  irBoost: boolean;
  zoomed: boolean;
  crtIntensity: number; // 0..100
  scanlinesEnabled: boolean;
  reducedMotion: boolean;
  highVisibility: boolean;
  glitchEffects: boolean;
  accentHex: string;
  isReferenceBaseline?: boolean;
  compareDeltaPct?: number;
}

/**
 * Animated 1986 analog CCTV tape viewport with Canvas 2D magnetic noise,
 * rolling V-hold tracking bar, thermal IR contours, camera pan, and
 * continuous per-feed temporal anomaly animations.
 */
export function CctvMonitorViewport({
  feed,
  sec,
  subFrame,
  playing,
  nearAnomaly,
  clockLabel,
  irBoost,
  zoomed,
  crtIntensity,
  scanlinesEnabled,
  reducedMotion,
  highVisibility,
  glitchEffects,
  accentHex,
  isReferenceBaseline = false,
  compareDeltaPct = 0,
}: CctvMonitorViewportProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    feedId: feed.id,
    sec,
    playing,
    nearAnomaly,
    irBoost,
    crtIntensity,
    scanlinesEnabled,
    reducedMotion,
    highVisibility,
    glitchEffects,
    isReferenceBaseline,
    compareDeltaPct,
  });

  useEffect(() => {
    propsRef.current = {
      feedId: feed.id,
      sec,
      playing,
      nearAnomaly,
      irBoost,
      crtIntensity,
      scanlinesEnabled,
      reducedMotion,
      highVisibility,
      glitchEffects,
      isReferenceBaseline,
      compareDeltaPct,
    };
  }, [
    feed.id,
    sec,
    playing,
    nearAnomaly,
    irBoost,
    crtIntensity,
    scanlinesEnabled,
    reducedMotion,
    highVisibility,
    glitchEffects,
    isReferenceBaseline,
    compareDeltaPct,
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastDraw = 0;
    let tapePhase = 0;
    let seed = 1986;

    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };

    const drawFrame = (now: number) => {
      const p = propsRef.current;
      const dt = lastDraw > 0 ? Math.min(0.1, (now - lastDraw) / 1000) : 0.033;
      const frameInterval = p.reducedMotion ? 220 : p.playing ? 42 : 75;

      if (now - lastDraw >= frameInterval) {
        lastDraw = now;
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(240, Math.round(rect.width || 480));
        const h = Math.max(140, Math.round(rect.height || 240));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }

        if (!p.reducedMotion) {
          tapePhase += dt * (p.playing ? (p.nearAnomaly ? 1.8 : 1.0) : 0.35);
        }

        ctx.clearRect(0, 0, w, h);

        const intensityScale = p.highVisibility
          ? 0.25
          : Math.max(0.2, Math.min(1, p.crtIntensity / 100));

        // 1. Subtle Phosphor Vignette + Night IR tint
        const vig = ctx.createRadialGradient(
          w * 0.5,
          h * 0.5,
          Math.min(w, h) * 0.25,
          w * 0.5,
          h * 0.5,
          Math.max(w, h) * 0.72
        );
        vig.addColorStop(0, p.irBoost ? 'rgba(42, 168, 128, 0.08)' : 'rgba(0,0,0,0)');
        vig.addColorStop(1, 'rgba(2, 4, 8, 0.62)');
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, w, h);

        // 2. Signature Per-Camera Live Footage Event Layer (renders continuously & on pause scrub)
        const s = p.isReferenceBaseline ? 2 : p.sec;
        const pulse = 0.5 + 0.5 * Math.sin(tapePhase * 3.8);

        // Thermal IR heatmap zones when IR Phosphor enabled
        if (p.irBoost) {
          const hotX = p.feedId === 'cam_river' ? 0.58 : p.feedId === 'cam_arcade' ? 0.68 : 0.5;
          const hotY = p.feedId === 'cam_river' ? 0.68 : p.feedId === 'cam_arcade' ? 0.54 : 0.52;
          const ir = ctx.createRadialGradient(w * hotX, h * hotY, 4, w * hotX, h * hotY, w * 0.24);
          ir.addColorStop(0, p.nearAnomaly && !p.isReferenceBaseline ? 'rgba(255, 195, 92, 0.34)' : 'rgba(91, 224, 168, 0.22)');
          ir.addColorStop(0.55, 'rgba(64, 196, 152, 0.12)');
          ir.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = ir;
          ctx.fillRect(0, 0, w, h);

          // Concentric thermal contour lines
          ctx.save();
          ctx.strokeStyle = 'rgba(123, 227, 181, 0.32)';
          ctx.lineWidth = 1;
          [16, 28, 42].forEach((r) => {
            ctx.beginPath();
            ctx.ellipse(w * hotX, h * hotY, r * 1.35, r * 0.85, 0, 0, Math.PI * 2);
            ctx.stroke();
          });
          ctx.restore();
        }

        // Camera rain / ambient airborne particles for outdoor feeds
        if ((p.feedId === 'cam_river' || p.feedId === 'cam_tower') && !p.reducedMotion) {
          ctx.strokeStyle = p.irBoost ? 'rgba(123, 227, 181, 0.18)' : 'rgba(175, 205, 220, 0.16)';
          ctx.lineWidth = 1;
          for (let r = 0; r < 14; r++) {
            const rx = ((r * 73 + tapePhase * 90) % w);
            const ry = ((r * 47 + tapePhase * 180) % h);
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(rx - 3, ry + 11);
            ctx.stroke();
          }
        }

        if (p.feedId === 'cam_river') {
          // Moving headlamp beam approach across road bend 0..11s
          if (s <= 11) {
            const carProg = Math.max(0, Math.min(1, s / 11));
            const hx = w * (0.08 + carProg * 0.22);
            const g = ctx.createRadialGradient(hx, h * 0.62, 4, hx, h * 0.62, w * 0.26);
            g.addColorStop(0, `rgba(234, 184, 103, ${(0.18 + carProg * 0.16).toFixed(2)})`);
            g.addColorStop(1, 'rgba(234, 184, 103, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
          }
          // 10..14s missing time jump: splice bar + 1953 wooden crossing barrier ghost silhouette
          if (s >= 10 && s <= 14) {
            ctx.save();
            ctx.strokeStyle = `rgba(247, 207, 128, ${(0.38 + 0.24 * pulse).toFixed(2)})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([12, 8]);
            ctx.beginPath();
            ctx.moveTo(w * 0.14, h * 0.56);
            ctx.lineTo(w * 0.84, h * 0.44);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.strokeRect(w * 0.22, h * 0.43, w * 0.52, h * 0.18);
            const barY = h * (0.28 + ((tapePhase * 0.4) % 0.45));
            ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
            ctx.fillRect(0, barY, w, 3);
            ctx.fillStyle = 'rgba(234, 184, 103, 0.1)';
            ctx.fillRect(0, barY + 4, w, 9);
            ctx.restore();
          }
          // Resting bicycle halo after jump
          if (s >= 15) {
            ctx.save();
            ctx.strokeStyle = 'rgba(112, 199, 196, 0.58)';
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.arc(w * 0.58, h * 0.72, 11, 0, Math.PI * 2);
            ctx.arc(w * 0.65, h * 0.72, 11, 0, Math.PI * 2);
            ctx.moveTo(w * 0.58, h * 0.72);
            ctx.lineTo(w * 0.615, h * 0.63);
            ctx.lineTo(w * 0.65, h * 0.72);
            ctx.stroke();
            ctx.restore();
          }
        } else if (p.feedId === 'cam_tower') {
          // Pre-entry elongated shadow sweeps gate BEFORE hooded figure walks in
          if (s >= 6 && s <= 13) {
            const prog = Math.max(0, Math.min(1, (s - 6) / 6.5));
            const sx = w * (0.16 + prog * 0.54);
            ctx.save();
            const shadowGrad = ctx.createLinearGradient(sx - 18, h * 0.86, sx + 48, h * 0.58);
            shadowGrad.addColorStop(0, 'rgba(3, 5, 9, 0.86)');
            shadowGrad.addColorStop(1, 'rgba(3, 5, 9, 0)');
            ctx.fillStyle = shadowGrad;
            ctx.beginPath();
            ctx.ellipse(sx, h * 0.77, 14, 42, 0.55, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(227, 141, 102, 0.55)';
            ctx.lineWidth = 1;
            ctx.strokeRect(sx - 24, h * 0.56, 48, 56);
            ctx.restore();
          }
          if (s >= 14 && s <= 18) {
            const fx = w * (0.72 - ((s - 14) / 4) * 0.14);
            ctx.save();
            ctx.fillStyle = 'rgba(8, 12, 16, 0.88)';
            ctx.beginPath();
            ctx.ellipse(fx, h * 0.68, 12, 30, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
          if (s >= 19) {
            const flare = ctx.createRadialGradient(w * 0.78, h * 0.22, 4, w * 0.78, h * 0.22, w * 0.42);
            flare.addColorStop(0, `rgba(220, 245, 238, ${(0.34 + 0.12 * pulse).toFixed(2)})`);
            flare.addColorStop(1, 'rgba(180, 230, 210, 0)');
            ctx.fillStyle = flare;
            ctx.fillRect(0, 0, w, h);
          }
        } else if (p.feedId === 'cam_arcade') {
          // Cabinet 09 unplugged CRT emits phosphor glow triangle
          const glowStrength = s >= 12 && s <= 18 ? 0.42 : 0.12;
          const cx = w * 0.68;
          const cy = h * 0.54;
          const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, w * 0.22);
          glow.addColorStop(0, `rgba(234, 184, 103, ${(glowStrength + 0.16 * pulse).toFixed(2)})`);
          glow.addColorStop(0.55, 'rgba(91, 164, 164, 0.14)');
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, w, h);

          if (s >= 12 && s <= 18) {
            ctx.save();
            ctx.strokeStyle = `rgba(247, 207, 128, ${(0.6 + 0.3 * pulse).toFixed(2)})`;
            ctx.lineWidth = 1.6;
            const triR = 14 + pulse * 4;
            ctx.beginPath();
            ctx.moveTo(cx, cy - triR);
            ctx.lineTo(cx + triR * 0.88, cy + triR * 0.65);
            ctx.lineTo(cx - triR * 0.88, cy + triR * 0.65);
            ctx.closePath();
            ctx.stroke();
            ctx.restore();
          }
        } else if (p.feedId === 'cam_room') {
          if (s >= 10 && s <= 17) {
            const bleed = ctx.createRadialGradient(w * 0.34, h * 0.45, 8, w * 0.34, h * 0.45, w * 0.48);
            bleed.addColorStop(0, `rgba(217, 132, 67, ${(0.28 + 0.12 * pulse).toFixed(2)})`);
            bleed.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = bleed;
            ctx.fillRect(0, 0, w, h);
            ctx.save();
            ctx.font = '600 11px ui-monospace, monospace';
            ctx.fillStyle = `rgba(255, 224, 166, ${(0.38 + 0.22 * pulse).toFixed(2)})`;
            ctx.fillText('FRAME BLEED // 1953-11-07', 12, h - 22);
            ctx.restore();
          }
        } else if (p.feedId === 'cam_chamber') {
          const cx = w * 0.5;
          const cy = h * 0.52;
          if (s >= 11 && s <= 20) {
            ctx.save();
            ctx.strokeStyle = `rgba(234, 184, 103, ${(0.52 + 0.25 * pulse).toFixed(2)})`;
            ctx.lineWidth = 1.5;
            ctx.setLineDash([8, 6]);
            ctx.beginPath();
            ctx.arc(cx - 12 + pulse * 12, cy, 34, tapePhase, tapePhase + Math.PI * 1.65);
            ctx.stroke();

            ctx.strokeStyle = `rgba(112, 199, 196, ${(0.52 + 0.25 * pulse).toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(cx + 12 - pulse * 12, cy, 34, -tapePhase, -tapePhase + Math.PI * 1.65);
            ctx.stroke();
            ctx.restore();
          }
        }

        // Reference comparison ROI delta reticle
        if (!p.isReferenceBaseline && p.compareDeltaPct > 12) {
          ctx.save();
          ctx.strokeStyle = 'rgba(247, 207, 128, 0.72)';
          ctx.lineWidth = 1;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(w * 0.16, h * 0.24, w * 0.68, h * 0.54);
          ctx.restore();
        }

        // 3. Magnetic Snow & Static Specks (subtle CRT texture)
        if (!p.highVisibility) {
          const speckCount = Math.round(
            (p.nearAnomaly ? 110 : 48) * intensityScale * (p.reducedMotion ? 0.35 : 1)
          );
          for (let i = 0; i < speckCount; i++) {
            const sx = rand() * w;
            const sy = rand() * h;
            const sw = rand() > 0.88 ? 4 + rand() * 14 : 1.5;
            const bright = rand() > 0.35;
            ctx.fillStyle = bright
              ? `rgba(220, 240, 238, ${(0.05 + rand() * 0.11) * intensityScale})`
              : `rgba(5, 8, 12, ${0.18 * intensityScale})`;
            ctx.fillRect(sx, sy, sw, 1);
          }
        }

        // 4. Rolling V-Hold Synchronization Bar & Tracking Glitch Slices
        if (!p.reducedMotion && !p.highVisibility) {
          const rollY = ((tapePhase * 0.24) % 1.25 - 0.12) * h;
          const barGrad = ctx.createLinearGradient(0, rollY - 14, 0, rollY + 14);
          barGrad.addColorStop(0, 'rgba(255,255,255,0)');
          barGrad.addColorStop(0.5, `rgba(210, 245, 240, ${(p.nearAnomaly ? 0.14 : 0.065) * intensityScale})`);
          barGrad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = barGrad;
          ctx.fillRect(0, rollY - 14, w, 28);

          // Horizontal VHS tracking tear ribbons during anomaly window
          if (p.nearAnomaly && p.glitchEffects) {
            const slices = 3;
            for (let k = 0; k < slices; k++) {
              const sy = rand() * h;
              const sh = 1.5 + rand() * 3.5;
              const alpha = (0.14 + rand() * 0.16) * intensityScale;
              ctx.fillStyle = k % 2 === 0 ? `rgba(234, 184, 103, ${alpha})` : `rgba(112, 199, 196, ${alpha})`;
              ctx.fillRect(0, sy, w, sh);
            }
          }

          // VHS bottom head-switching noise ribbon
          const headH = 5;
          for (let x = 0; x < w; x += 6) {
            const jitter = (rand() - 0.5) * 4;
            ctx.fillStyle = `rgba(200, 220, 224, ${(0.06 + rand() * 0.08) * intensityScale})`;
            ctx.fillRect(x + jitter, h - headH + rand() * 3, 4, 1.5);
          }
        }

        // 5. Fine Phosphor Scanline Overlay on Canvas if enabled
        if (p.scanlinesEnabled && !p.highVisibility) {
          ctx.fillStyle = `rgba(0, 0, 0, ${(0.22 * intensityScale).toFixed(2)})`;
          for (let y = 0; y < h; y += 3) {
            ctx.fillRect(0, y, w, 1);
          }
        }
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    rafId = window.requestAnimationFrame(drawFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  // Gentle security-camera mount sway while playing (compositor transform only)
  const panOffset =
    playing && !reducedMotion
      ? Math.sin(sec * 0.42) * 1.4
      : 0;
  const imgScale = (zoomed ? 1.24 : 1.03) + (nearAnomaly ? 0.03 : 0);
  const trackingShiftX =
    nearAnomaly && glitchEffects && !reducedMotion && subFrame === 1 ? 2 : 0;

  const baseFilter = irBoost
    ? 'grayscale(1) contrast(1.55) brightness(1.12) sepia(0.28) hue-rotate(85deg)'
    : nearAnomaly
    ? 'grayscale(0.32) contrast(1.42) sepia(0.38) brightness(1.06)'
    : feed.altFilter;

  const snrDb = nearAnomaly ? (31 + (subFrame % 3) * 2) : (46 - (subFrame % 2));

  return (
    <div
      className="relative h-56 overflow-hidden border bg-black sm:h-64"
      style={{ borderColor: nearAnomaly ? '#e38d66' : '#243242' }}
    >
      {/* Underlying Camera Photograph with smooth security sweep & zoom */}
      <img
        src={feed.src}
        alt={`${feed.camCode} ${feed.location}`}
        className="h-full w-full object-cover transition-[transform,filter] duration-300 ease-out"
        style={{
          filter: baseFilter,
          transform: `scale(${imgScale}) translate3d(${panOffset + trackingShiftX}px, 0px, 0)`,
        }}
      />

      {/* Live Canvas 2D CCTV Tape / Tracking / Per-Camera Anomaly Effects */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Subtle Chromatic Phosphor Rim on Anomaly */}
      {nearAnomaly && !highVisibility && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow:
              'inset 2px 0 14px rgba(112, 199, 196, 0.25), inset -2px 0 14px rgba(227, 141, 102, 0.28)',
          }}
        />
      )}

      {/* Corner Security Viewfinder Reticle Brackets */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-2">
        <span className="absolute top-0 left-0 h-3 w-3 border-t border-l border-[#e2e8f0]/45" />
        <span className="absolute top-0 right-0 h-3 w-3 border-t border-r border-[#e2e8f0]/45" />
        <span className="absolute bottom-0 left-0 h-3 w-3 border-b border-l border-[#e2e8f0]/45" />
        <span className="absolute bottom-0 right-0 h-3 w-3 border-b border-r border-[#e2e8f0]/45" />
      </div>

      {/* Top HUD Overlay: Camera ID + Playback Status + Live Timecode */}
      <div className="pointer-events-none absolute inset-x-3 top-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
        <div
          className="inline-flex items-center gap-1.5 bg-black/82 px-2 py-0.5"
          style={{ color: nearAnomaly ? '#f29688' : '#e4f2f4' }}
        >
          <Camera className="h-3 w-3 shrink-0" />
          <span>{feed.camCode} · {feed.location.toUpperCase()}</span>
          <span className="ml-1 border-l border-white/20 pl-1.5" style={{ color: playing ? '#7be3b5' : '#eab867' }}>
            {playing ? 'PLAY ▶' : 'HOLD ❚❚'}
          </span>
        </div>

        <div className="inline-flex items-center gap-2 bg-black/82 px-2 py-0.5 tabular-nums">
          <span className="hidden text-[#7cc2be] sm:inline">SNR {snrDb}dB</span>
          <span style={{ color: nearAnomaly ? '#eab867' : '#e2e8f0' }}>
            {clockLabel}:{String(subFrame * 10).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* Bottom Overlay: Anomaly Tag + View Optics Flags */}
      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex items-center justify-between gap-2 font-mono text-[10px]">
        <div>
          {isReferenceBaseline ? (
            <span className="border border-[#5ba4a4]/60 bg-black/82 px-2 py-0.5 text-[#7cc2be]">
              BASELINE REF · 00:02 · Δ {compareDeltaPct}%
            </span>
          ) : nearAnomaly ? (
            <span className="inline-block border border-[#e38d66] bg-[#240e0b]/92 px-2 py-0.5 text-[#f7cf80]">
              SIGNAL ANOMALY · {feed.anomalyType}
            </span>
          ) : (
            <span className="bg-black/75 px-2 py-0.5 text-[#93a4b8]">
              CH-{feed.camCode.replace('CAM-', '')} · TAPE {feed.dateLabel}
            </span>
          )}
        </div>
        {(irBoost || zoomed) && (
          <span className="bg-black/80 px-2 py-0.5" style={{ color: accentHex }}>
            {[irBoost ? 'IR-AMP' : '', zoomed ? '1.25× ZOOM' : ''].filter(Boolean).join(' · ')}
          </span>
        )}
      </div>
    </div>
  );
}
