import { useEffect, useRef, useState } from 'react';
import type { PhotoCaseDef } from '../../data/signalOsData';

export interface PhotoLabViewportProps {
  pCase: PhotoCaseDef;
  mode: 'side' | 'overlay' | 'wipe';
  opacity: number; // 0..100
  wipePct: number; // 0..100
  zoom: number; // 1..2.6
  brightness: number; // 50..160
  contrast: number; // 60..180
  invertNegative: boolean;
  uvSpectrum: boolean;
  showGuides: boolean;
  markersFound: string[];
  accentHex: string;
  secondaryHex: string;
  borderHex: string;
  onMarkFound: (markerId: string) => void;
  onWipeChange?: (pct: number) => void;
}

function drawEraPlateOverlay(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  caseId: string,
  era: 'A' | 'B',
  uvSpectrum: boolean,
  contrast: number
): void {
  const uvAlphaBoost = uvSpectrum ? 0.35 : 0;
  const contrastGain = Math.max(0.7, Math.min(1.6, contrast / 100));

  ctx.save();
  // Subtle archival film rebate / optical registration corners
  ctx.strokeStyle = era === 'A' ? 'rgba(234, 184, 103, 0.28)' : 'rgba(112, 199, 196, 0.3)';
  ctx.lineWidth = 1;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Subtle horizontal film grain streaks
  ctx.fillStyle = era === 'A' ? 'rgba(240, 210, 155, 0.035)' : 'rgba(155, 220, 235, 0.04)';
  for (let y = 18; y < h - 18; y += 22) {
    ctx.fillRect(10, y, w - 20, 1);
  }

  if (caseId === 'ph_tower') {
    if (era === 'A') {
      // 1953 Straight guy-wire + survey crossbar label
      ctx.strokeStyle = `rgba(234, 184, 103, ${(0.55 + uvAlphaBoost).toFixed(2)})`;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.44);
      ctx.lineTo(w * 0.72, h * 0.18);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(234, 184, 103, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(w * 0.2, h * 0.28, 34, 16);
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(247, 223, 173, 0.72)';
      ctx.fillText('1953 STRAIGHT SPAN', w * 0.18, h * 0.25);
    } else {
      // 1986 Kinked guy-wire fracture loop at (48, 30) + scratched "33" stencil at (76, 62)
      ctx.strokeStyle = `rgba(242, 138, 102, ${(0.7 + uvAlphaBoost).toFixed(2)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(w * 0.22, h * 0.44);
      ctx.lineTo(w * 0.46, h * 0.31);
      ctx.lineTo(w * 0.49, h * 0.27);
      ctx.lineTo(w * 0.52, h * 0.33);
      ctx.lineTo(w * 0.72, h * 0.18);
      ctx.stroke();

      // Fracture caliper circle
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = 'rgba(247, 207, 128, 0.65)';
      ctx.beginPath();
      ctx.arc(w * 0.48, h * 0.3, 18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Etched "33" stencil
      ctx.font = '700 16px ui-monospace, monospace';
      ctx.fillStyle = `rgba(112, 214, 209, ${(Math.min(0.95, 0.42 * contrastGain + uvAlphaBoost)).toFixed(2)})`;
      ctx.fillText('33', w * 0.73, h * 0.64);
      ctx.strokeStyle = 'rgba(112, 214, 209, 0.5)';
      ctx.strokeRect(w * 0.7, h * 0.55, 36, 22);
    }
  } else if (caseId === 'ph_river_road') {
    if (era === 'A') {
      // 1953 Wooden County Crossing Gate
      ctx.strokeStyle = 'rgba(234, 184, 103, 0.68)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(w * 0.18, h * 0.58);
      ctx.lineTo(w * 0.56, h * 0.52);
      ctx.stroke();
      ctx.lineWidth = 2;
      for (let x = 0.24; x <= 0.5; x += 0.13) {
        ctx.beginPath();
        ctx.moveTo(w * x, h * 0.54);
        ctx.lineTo(w * x, h * 0.66);
        ctx.stroke();
      }
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(247, 223, 173, 0.78)';
      ctx.fillText('53 // WOOD GATE', w * 0.26, h * 0.48);
    } else {
      // 1986 Aluminum culvert + double-exposed "53/86" ghost + ditch radio silhouette at (72, 72)
      ctx.strokeStyle = `rgba(112, 199, 196, ${(0.55 + uvAlphaBoost).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.setLineDash([7, 4]);
      ctx.beginPath();
      ctx.moveTo(w * 0.2, h * 0.57);
      ctx.lineTo(w * 0.54, h * 0.53);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 13px ui-monospace, monospace';
      ctx.fillStyle = `rgba(234, 184, 103, ${(0.55 + uvAlphaBoost * 0.8).toFixed(2)})`;
      ctx.fillText('53 / 86', w * 0.31, h * 0.51);

      // Ditch receiver antenna glint at (72, 72)
      const rx = w * 0.72;
      const ry = h * 0.72;
      const g = ctx.createRadialGradient(rx, ry, 2, rx, ry, 28);
      g.addColorStop(0, `rgba(112, 214, 209, ${(0.55 + uvAlphaBoost).toFixed(2)})`);
      g.addColorStop(1, 'rgba(112, 214, 209, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(rx - 30, ry - 30, 60, 60);
      ctx.strokeStyle = 'rgba(247, 223, 173, 0.78)';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(rx - 10, ry - 7, 20, 14);
      ctx.beginPath();
      ctx.moveTo(rx + 6, ry - 7);
      ctx.lineTo(rx + 12, ry - 22);
      ctx.stroke();
    }
  } else if (caseId === 'ph_maren_portrait') {
    if (era === 'A') {
      // 1953 Darkroom Vignette + Subject Baseline Crosshair
      ctx.strokeStyle = 'rgba(234, 184, 103, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.48, w * 0.24, h * 0.38, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(240, 214, 168, 0.65)';
      ctx.fillText('1953 MILL PLATE · ZERO INK', w * 0.14, h * 0.2);
    } else {
      // 1986 Reverse ink transfer "02:12 · NOV 07" + anatomical caliper grid
      ctx.strokeStyle = `rgba(112, 214, 209, ${(0.52 + uvAlphaBoost).toFixed(2)})`;
      ctx.lineWidth = 1.1;
      // Anatomical axis lines locking onto collarbone scar at (54, 66)
      ctx.beginPath();
      ctx.moveTo(w * 0.54, h * 0.18);
      ctx.lineTo(w * 0.54, h * 0.84);
      ctx.moveTo(w * 0.36, h * 0.66);
      ctx.lineTo(w * 0.72, h * 0.66);
      ctx.stroke();
      ctx.strokeRect(w * 0.48, h * 0.61, w * 0.12, h * 0.1);

      // Reverse ink transfer reveals strongly under high contrast or UV spectrum
      const stampAlpha = Math.min(0.95, 0.24 * contrastGain + (uvSpectrum ? 0.55 : 0));
      ctx.save();
      ctx.translate(w * 0.23, h * 0.23);
      ctx.rotate(-0.08);
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillStyle = `rgba(155, 224, 232, ${stampAlpha.toFixed(2)})`;
      ctx.fillText('02:12 · NOV 07 [MIRROR]', -48, 0);
      ctx.restore();
    }
  } else if (caseId === 'ph_arcade_floor') {
    if (era === 'A') {
      // 1986 Warm Neon Grid + Cabinet 09 Unpowered
      ctx.strokeStyle = 'rgba(234, 184, 103, 0.48)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(w * 0.69, h * 0.36, w * 0.18, h * 0.34);
      ctx.font = '600 9px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(247, 223, 173, 0.78)';
      ctx.fillText('CAB 09 · DARK (1986)', w * 0.65, h * 0.33);
    } else {
      // 2019 Condemned tape + 520nm glowing resonance triangle on unplugged Cabinet 09 at (78, 54) + B4 hatch at (26, 80)
      const cx = w * 0.78;
      const cy = h * 0.54;
      const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 38);
      glow.addColorStop(0, `rgba(112, 224, 182, ${(0.58 + uvAlphaBoost).toFixed(2)})`);
      glow.addColorStop(0.6, 'rgba(234, 184, 103, 0.22)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(cx - 40, cy - 40, 80, 80);

      ctx.strokeStyle = 'rgba(247, 223, 173, 0.88)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 13);
      ctx.lineTo(cx + 12, cy + 9);
      ctx.lineTo(cx - 12, cy + 9);
      ctx.closePath();
      ctx.stroke();

      // Floor conduit hatch "B4"
      ctx.strokeStyle = `rgba(112, 214, 209, ${(0.62 + uvAlphaBoost).toFixed(2)})`;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(w * 0.2, h * 0.73, 38, 22);
      ctx.setLineDash([]);
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.fillStyle = 'rgba(137, 219, 216, 0.88)';
      ctx.fillText('CONDUIT B4', w * 0.18, h * 0.7);
    }
  }

  ctx.restore();
}

function ForensicPlateCanvas({
  caseId,
  era,
  uvSpectrum,
  contrast,
}: {
  caseId: string;
  era: 'A' | 'B';
  uvSpectrum: boolean;
  contrast: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const render = () => {
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(240, Math.round(rect.width || 420));
      const h = Math.max(150, Math.round(rect.height || 240));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      ctx.clearRect(0, 0, w, h);
      drawEraPlateOverlay(ctx, w, h, caseId, era, uvSpectrum, contrast);
    };

    render();
    const obs = new ResizeObserver(render);
    obs.observe(canvas);
    return () => obs.disconnect();
  }, [caseId, era, uvSpectrum, contrast]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full"
    />
  );
}

export function PhotoLabViewport({
  pCase,
  mode,
  opacity,
  wipePct,
  zoom,
  brightness,
  contrast,
  invertNegative,
  uvSpectrum,
  showGuides,
  markersFound,
  accentHex,
  secondaryHex,
  borderHex,
  onMarkFound,
  onWipeChange,
}: PhotoLabViewportProps) {
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggingType, setDraggingType] = useState<'none' | 'pan' | 'wipe'>('none');
  const dragStartRef = useRef<{ clientX: number; clientY: number; panX: number; panY: number }>({
    clientX: 0,
    clientY: 0,
    panX: 0,
    panY: 0,
  });
  const stageRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (zoom <= 1.01) setPan({ x: 0, y: 0 });
  }, [zoom]);

  useEffect(() => {
    setPan({ x: 0, y: 0 });
  }, [pCase.id, mode]);

  const uvFilter = uvSpectrum
    ? 'hue-rotate(175deg) saturate(1.65) contrast(1.22)'
    : '';
  const invertFilter = invertNegative ? 'invert(1) hue-rotate(180deg)' : '';
  const imgAdjust = `brightness(${brightness}%) contrast(${contrast}%) ${uvFilter} ${invertFilter}`.trim();
  const transformStyle = `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    if (mode === 'wipe' && onWipeChange && zoom <= 1.05) {
      setDraggingType('wipe');
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
        onWipeChange(pct);
      }
      return;
    }
    if (zoom > 1.05) {
      setDraggingType('pan');
      dragStartRef.current = {
        clientX: e.clientX,
        clientY: e.clientY,
        panX: pan.x,
        panY: pan.y,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (draggingType === 'none') return;
    if (draggingType === 'wipe' && onWipeChange) {
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0) {
        const pct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 100)));
        onWipeChange(pct);
      }
      return;
    }
    if (draggingType === 'pan') {
      const maxPan = (zoom - 1) * 130;
      const nx = Math.max(-maxPan, Math.min(maxPan, dragStartRef.current.panX + (e.clientX - dragStartRef.current.clientX)));
      const ny = Math.max(-maxPan * 0.65, Math.min(maxPan * 0.65, dragStartRef.current.panY + (e.clientY - dragStartRef.current.clientY)));
      setPan({ x: nx, y: ny });
    }
  };

  const handlePointerUp = () => setDraggingType('none');

  const renderMarkers = () =>
    pCase.markers.map((m) => {
      const found = markersFound.includes(m.id);
      if (!showGuides && !found) return null;
      return (
        <button
          key={m.id}
          type="button"
          onClick={() => onMarkFound(m.id)}
          style={{ left: `${m.x}%`, top: `${m.y}%` }}
          className={`absolute -translate-x-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border font-mono text-[11px] transition-transform hover:scale-110 ${
            found
              ? 'border-[#8ad9a7] bg-[#0c2015]/88 text-[#8ad9a7]'
              : 'border-[#eab867] bg-[#080d14]/82 text-[#f7cf80] shadow-[0_0_10px_rgba(234,184,103,0.28)]'
          }`}
          title={`Inspect anomaly: ${m.label}`}
        >
          {found ? '✓' : '◎'}
        </button>
      );
    });

  if (mode === 'side') {
    return (
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {[
          { era: 'A' as const, src: pCase.srcA, filter: `${pCase.filterA} ${imgAdjust}`, label: pCase.labelA, tagHex: accentHex },
          { era: 'B' as const, src: pCase.srcB, filter: `${pCase.filterB} ${imgAdjust}`, label: pCase.labelB, tagHex: secondaryHex },
        ].map((pane) => (
          <div
            key={pane.era}
            className="relative h-56 overflow-hidden border bg-black"
            style={{ borderColor: borderHex }}
          >
            <div
              className="relative h-full w-full transition-transform duration-150"
              style={{ transform: transformStyle }}
            >
              <img
                src={pane.src}
                alt={pane.label}
                className="h-full w-full object-cover"
                style={{ filter: pane.filter }}
              />
              <ForensicPlateCanvas
                caseId={pCase.id}
                era={pane.era}
                uvSpectrum={uvSpectrum}
                contrast={contrast}
              />
            </div>
            <span
              className="absolute top-1.5 left-1.5 bg-black/82 px-1.5 py-0.5 font-mono text-[10px]"
              style={{ color: pane.tagHex }}
            >
              {pane.label}
            </span>
            {renderMarkers()}
          </div>
        ))}
      </div>
    );
  }

  return (
    <div
      ref={stageRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className={`relative h-64 overflow-hidden border bg-black select-none ${
        zoom > 1.05 ? 'cursor-grab active:cursor-grabbing' : mode === 'wipe' ? 'cursor-ew-resize' : ''
      }`}
      style={{ borderColor: borderHex }}
    >
      {/* Era A Layer */}
      <div
        className="absolute inset-0 transition-transform duration-150"
        style={{ transform: transformStyle }}
      >
        <img
          src={pCase.srcA}
          alt={pCase.labelA}
          className="h-full w-full object-cover"
          style={{ filter: `${pCase.filterA} ${imgAdjust}` }}
        />
        <ForensicPlateCanvas
          caseId={pCase.id}
          era="A"
          uvSpectrum={uvSpectrum}
          contrast={contrast}
        />
      </div>

      {/* Era B Layer (Opacity blend OR Split Wipe clipped) */}
      <div
        className="absolute inset-0 transition-transform duration-150"
        style={{
          transform: transformStyle,
          opacity: mode === 'overlay' ? opacity / 100 : 1,
          clipPath: mode === 'wipe' ? `inset(0 0 0 ${wipePct}%)` : undefined,
        }}
      >
        <img
          src={pCase.srcB}
          alt={pCase.labelB}
          className="h-full w-full object-cover"
          style={{ filter: `${pCase.filterB} ${imgAdjust}` }}
        />
        <ForensicPlateCanvas
          caseId={pCase.id}
          era="B"
          uvSpectrum={uvSpectrum}
          contrast={contrast}
        />
      </div>

      {/* Forensic Alignment Caliper Grid when Guides ON */}
      {showGuides && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(112,199,196,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(112,199,196,0.08) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      )}

      {/* Draggable Split Wipe Handle */}
      {mode === 'wipe' && (
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#eab867] shadow-[0_0_8px_rgba(234,184,103,0.65)]"
          style={{ left: `${wipePct}%` }}
        >
          <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 border border-[#eab867] bg-black/90 px-1 py-0.5 font-mono text-[9px] text-[#eab867]">
            ◀▶
          </span>
        </div>
      )}

      <span
        className="absolute top-1.5 left-1.5 bg-black/82 px-1.5 py-0.5 font-mono text-[10px]"
        style={{ color: accentHex }}
      >
        {pCase.yearA} · {pCase.labelA}
      </span>
      <span
        className="absolute top-1.5 right-1.5 bg-black/82 px-1.5 py-0.5 font-mono text-[10px]"
        style={{ color: secondaryHex }}
      >
        {pCase.yearB} · {pCase.labelB}
      </span>

      {(invertNegative || uvSpectrum || zoom > 1.05) && (
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 bg-black/82 px-1.5 py-0.5 font-mono text-[9px] text-[#9be0b5]">
          {[
            invertNegative ? 'NEG-INV' : '',
            uvSpectrum ? 'UV-SPEC' : '',
            zoom > 1.05 ? `${zoom.toFixed(1)}× PAN` : '',
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      )}

      {renderMarkers()}
    </div>
  );
}
