import { useEffect, useMemo, useState } from 'react';

export type AsciiMagicPreset =
  | 'temporal_dream'
  | 'origin_octahedron'
  | 'carrier_wave'
  | 'clock_0212'
  | 'forest_static';

export interface AsciiMagicStageProps {
  preset: AsciiMagicPreset;
  variant?: 'panel' | 'backdrop' | 'hud';
  accentHex?: string;
  secondaryHex?: string;
  label?: string;
  sublabel?: string;
  clockValue?: string;
  cols?: number;
  rows?: number;
  fps?: number;
  intensity01?: number;
  reducedMotion?: boolean;
  className?: string;
}

const RAMP = ' .:-=+*#%@';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function hash2d(x: number, y: number, tick: number): number {
  const n = Math.sin(x * 12.9898 + y * 78.233 + tick * 0.37) * 43758.5453;
  return n - Math.floor(n);
}

// 3x5 crisp ASCII pixel glyphs for big digital readout ('0'-'9', ':', ' ', '-', 'F', 'M')
const BIG_DIGITS: Record<string, string[]> = {
  '0': ['███', '█ █', '█ █', '█ █', '███'],
  '1': [' ██', '  █', '  █', '  █', '███'],
  '2': ['███', '  █', '███', '█  ', '███'],
  '3': ['███', '  █', '███', '  █', '███'],
  '4': ['█ █', '█ █', '███', '  █', '  █'],
  '5': ['███', '█  ', '███', '  █', '███'],
  '6': ['███', '█  ', '███', '█ █', '███'],
  '7': ['███', '  █', '  █', ' █ ', ' █ '],
  '8': ['███', '█ █', '███', '█ █', '███'],
  '9': ['███', '█ █', '███', '  █', '███'],
  ':': ['   ', ' ◈ ', '   ', ' ◈ ', '   '],
  '.': ['   ', '   ', '   ', '   ', ' ◈ '],
  ' ': ['   ', '   ', '   ', '   ', '   '],
  '-': ['   ', '   ', '███', '   ', '   '],
};

function makeBuffer(cols: number, rows: number, fill = ' '): string[][] {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => fill));
}

function plot(
  buf: string[][],
  x: number,
  y: number,
  ch: string,
  onlyIfEmpty = false
) {
  const ix = Math.round(x);
  const iy = Math.round(y);
  if (iy < 0 || iy >= buf.length) return;
  if (ix < 0 || ix >= buf[0].length) return;
  if (onlyIfEmpty && buf[iy][ix] !== ' ') return;
  buf[iy][ix] = ch;
}

function drawLine(
  buf: string[][],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  ch: string
) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 1.4));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    plot(buf, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, ch);
  }
}

function renderTemporalDream(
  cols: number,
  rows: number,
  phase: number,
  intensity: number
): string {
  const buf = makeBuffer(cols, rows);
  const cx = (cols - 1) * 0.5;
  const cy = (rows - 1) * 0.52;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = (c - cx) * 0.52;
      const dy = r - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const ringWave = Math.sin(dist * 1.05 - phase * 1.9);
      const portalMask = Math.exp(-Math.abs(dist - 4.8) * 0.42);
      const rain = ((c * 3 + r - Math.floor(phase * 4.5)) % 11 === 0) && hash2d(c, r, 1) > 0.62;

      // Central threshold silhouette (doorway / figure)
      const inDoor = Math.abs(c - cx) <= 2.3 && r >= Math.floor(rows * 0.28) && r <= Math.floor(rows * 0.86);
      const onDoorFrame =
        inDoor &&
        (Math.abs(Math.abs(c - cx) - 2.2) < 0.7 || r === Math.floor(rows * 0.28));

      if (onDoorFrame) {
        buf[r][c] = Math.sin(phase * 2.4 + r * 0.4) > 0.2 ? '▓' : '│';
      } else if (inDoor) {
        const innerShimmer = hash2d(c, r, Math.floor(phase * 2));
        buf[r][c] = innerShimmer > 0.84 ? '◈' : innerShimmer > 0.5 ? '░' : ' ';
      } else {
        const v = clamp01((ringWave * 0.5 + 0.5) * portalMask * (0.65 + intensity * 0.35));
        if (v > 0.44) {
          const ri = Math.min(RAMP.length - 1, Math.floor(v * (RAMP.length - 1)));
          buf[r][c] = RAMP[ri];
        } else if (rain) {
          buf[r][c] = '|';
        } else if (hash2d(c, r, Math.floor(phase)) > 0.965) {
          buf[r][c] = '·';
        }
      }
    }
  }

  // Subtle floating frequency & hour whisper markers
  const stamp = phase % 6 < 3 ? '02:12' : '86.6';
  const sy = Math.max(1, rows - 2);
  const sx = Math.max(2, Math.floor(cols * 0.12));
  for (let i = 0; i < stamp.length; i++) {
    plot(buf, sx + i, sy, stamp[i]);
  }
  return buf.map((row) => row.join('')).join('\n');
}

function renderOriginOctahedron(
  cols: number,
  rows: number,
  phase: number,
  intensity: number
): string {
  const buf = makeBuffer(cols, rows);
  const cx = (cols - 1) * 0.5;
  const cy = (rows - 1) * 0.5;

  // Star/void background dust + subtle horizon seam
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === Math.round(cy) && (c + Math.floor(phase * 3)) % 4 === 0) {
        buf[r][c] = '·';
      } else if (hash2d(c, r, Math.floor(phase * 0.5)) > 0.972) {
        buf[r][c] = ':';
      }
    }
  }

  // 3D Octahedron vertices + nested dual ring
  const ay = phase * 0.85;
  const ax = Math.sin(phase * 0.55) * 0.55 + 0.35;
  const scaleX = Math.min(cols * 0.34, rows * 1.35);
  const scaleY = Math.min(rows * 0.42, 7.2);

  const verts: [number, number, number][] = [
    [0, -1.15, 0],
    [1, 0, 0],
    [0, 0, 1],
    [-1, 0, 0],
    [0, 0, -1],
    [0, 1.15, 0],
  ];

  const projected = verts.map(([x, y, z]) => {
    const x1 = x * Math.cos(ay) - z * Math.sin(ay);
    const z1 = x * Math.sin(ay) + z * Math.cos(ay);
    const y2 = y * Math.cos(ax) - z1 * Math.sin(ax);
    const z2 = y * Math.sin(ax) + z1 * Math.cos(ax);
    const persp = 3.2 / (3.2 - z2);
    return {
      px: cx + x1 * scaleX * persp,
      py: cy + y2 * scaleY * persp,
      z: z2,
    };
  });

  const edges: [number, number][] = [
    [0, 1],
    [0, 2],
    [0, 3],
    [0, 4],
    [5, 1],
    [5, 2],
    [5, 3],
    [5, 4],
    [1, 2],
    [2, 3],
    [3, 4],
    [4, 1],
  ];

  // Draw outer orbital ellipsis ring
  for (let a = 0; a < 28; a++) {
    const ang = (a / 28) * Math.PI * 2 + phase * 0.4;
    const rx = cx + Math.cos(ang) * scaleX * 1.18;
    const ry = cy + Math.sin(ang) * scaleY * 0.42;
    plot(buf, rx, ry, a % 4 === 0 ? '∘' : '·', true);
  }

  for (const [ia, ib] of edges) {
    const a = projected[ia];
    const b = projected[ib];
    const depth = (a.z + b.z) * 0.5;
    const ch = depth > 0.25 ? '█' : depth > -0.15 ? '▓' : intensity > 0.5 ? '+' : ':';
    drawLine(buf, a.px, a.py, b.px, b.py, ch);
  }

  // Highlight vertices with diamond anchors
  for (const p of projected) {
    plot(buf, p.px, p.py, '◈');
  }
  plot(buf, cx, cy, '∞');

  return buf.map((row) => row.join('')).join('\n');
}

function renderCarrierWave(
  cols: number,
  rows: number,
  phase: number,
  intensity: number
): string {
  const buf = makeBuffer(cols, rows);
  const cy = (rows - 1) * 0.5;
  const scanCol = Math.floor(((phase * 7) % cols + cols) % cols);

  for (let c = 0; c < cols; c++) {
    const nx = (c / cols) * Math.PI * 3.4;
    const env = 0.55 + 0.45 * Math.sin(c * 0.18 - phase * 0.9);
    const yPrimary = cy + Math.sin(nx - phase * 2.2) * (rows * 0.32) * env * (0.7 + intensity * 0.3);
    const yEcho = cy + Math.sin(nx * 1.65 + phase * 1.55) * (rows * 0.24);

    // Subtle baseline & sweep cursor
    plot(buf, c, cy, c % 2 === 0 ? '·' : ' ', true);
    if (c === scanCol) {
      for (let r = 0; r < rows; r++) {
        if (r % 2 === 0) plot(buf, c, r, '│', true);
      }
    }

    // Harmonic column fill near zero crossing
    const minY = Math.round(Math.min(yPrimary, cy));
    const maxY = Math.round(Math.max(yPrimary, cy));
    for (let r = minY; r <= maxY; r++) {
      plot(buf, c, r, r === Math.round(yPrimary) ? '█' : '│');
    }
    plot(buf, c, yEcho, Math.abs(yEcho - yPrimary) < 0.85 ? '◈' : '~');
  }

  return buf.map((row) => row.join('')).join('\n');
}

function renderClock0212(
  cols: number,
  rows: number,
  phase: number,
  clockValue: string,
  intensity: number
): string {
  const buf = makeBuffer(cols, rows);

  // Subtle horizontal CRT scanlines & frame border
  const scanRow = Math.floor(phase * 3.2) % rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (r === 0 || r === rows - 1) {
        buf[r][c] = c === 0 || c === cols - 1 ? '+' : '─';
      } else if (c === 0 || c === cols - 1) {
        buf[r][c] = '│';
      } else if (r === scanRow && c % 2 === 0) {
        buf[r][c] = '░';
      } else if (hash2d(c, r, Math.floor(phase * 3)) > 0.975 - intensity * 0.02) {
        buf[r][c] = '·';
      }
    }
  }

  const glyphs = clockValue.slice(0, 6).split('');
  const glyphW = 3;
  const gap = 1;
  const totalW = glyphs.length * glyphW + Math.max(0, glyphs.length - 1) * gap;
  const startX = Math.max(2, Math.floor((cols - totalW) * 0.5));
  const startY = Math.max(1, Math.floor((rows - 5) * 0.5));

  glyphs.forEach((ch, gi) => {
    const map = BIG_DIGITS[ch] ?? BIG_DIGITS[' '];
    // Horizontal tear offset on glitch ticks
    const tear = Math.sin(phase * 5.2 + gi) > 0.91 ? (gi % 2 === 0 ? 1 : -1) : 0;
    for (let gr = 0; gr < map.length; gr++) {
      for (let gc = 0; gc < map[gr].length; gc++) {
        const px = startX + gi * (glyphW + gap) + gc + (gr === 2 ? tear : 0);
        const py = startY + gr;
        const symbol = map[gr][gc];
        if (symbol !== ' ') {
          plot(buf, px, py, symbol);
        }
      }
    }
  });

  return buf.map((row) => row.join('')).join('\n');
}

function renderForestStatic(
  cols: number,
  rows: number,
  phase: number,
  intensity: number
): string {
  const buf = makeBuffer(cols, rows);
  const treePeaks = [0.11, 0.24, 0.38, 0.53, 0.69, 0.84, 0.94];

  // Layered fog + falling drizzle + swaying pine crowns
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const sway = Math.sin(phase * 1.1 + c * 0.14) * 0.45;
      let isPine = false;
      for (let t = 0; t < treePeaks.length; t++) {
        const tx = treePeaks[t] * cols + (r < rows - 2 ? sway * 0.35 : 0);
        const crownHeight = rows * (0.48 + (t % 3) * 0.14);
        const topRow = rows - 1 - crownHeight;
        if (r >= topRow) {
          const halfWidth = ((r - topRow) / crownHeight) * (2.6 + (t % 2) * 1.1);
          if (Math.abs(c - tx) <= halfWidth) {
            isPine = true;
            break;
          }
        }
      }

      if (isPine) {
        buf[r][c] = r > rows - 3 ? '▓' : hash2d(c, r, 2) > 0.55 ? '▲' : '▒';
      } else {
        const mistBand = Math.abs(r - rows * 0.72) < 1.3 && Math.sin(c * 0.28 + phase * 1.3) > 0.1;
        const drizzle = ((c * 5 + r - Math.floor(phase * 5)) % 17 === 0) && hash2d(c, r, 4) > (0.55 - intensity * 0.25);
        if (mistBand) buf[r][c] = '░';
        else if (drizzle) buf[r][c] = '/';
        else if (hash2d(c, r, Math.floor(phase * 1.5)) > 0.975) buf[r][c] = '·';
      }
    }
  }

  return buf.map((row) => row.join('')).join('\n');
}

export function AsciiMagicStage({
  preset,
  variant = 'panel',
  accentHex = '#eab867',
  secondaryHex = '#70c7c4',
  label,
  sublabel,
  clockValue = '02:12',
  cols,
  rows,
  fps = 11,
  intensity01 = 0.7,
  reducedMotion = false,
  className = '',
}: AsciiMagicStageProps) {
  const defaultCols = variant === 'backdrop' ? 54 : 44;
  const defaultRows = variant === 'backdrop' ? 16 : 12;
  const targetCols = Math.max(24, Math.min(72, cols ?? defaultCols));
  const targetRows = Math.max(8, Math.min(24, rows ?? defaultRows));

  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reducedMotion) return;
    const intervalMs = Math.max(70, Math.round(1000 / Math.max(4, Math.min(18, fps))));
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setTick((t) => (t + 1) % 10000);
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [fps, reducedMotion]);

  const frameText = useMemo(() => {
    const phase = reducedMotion ? 1.4 : tick * 0.22;
    switch (preset) {
      case 'origin_octahedron':
        return renderOriginOctahedron(targetCols, targetRows, phase, intensity01);
      case 'carrier_wave':
        return renderCarrierWave(targetCols, targetRows, phase, intensity01);
      case 'clock_0212':
        return renderClock0212(targetCols, targetRows, phase, clockValue, intensity01);
      case 'forest_static':
        return renderForestStatic(targetCols, targetRows, phase, intensity01);
      case 'temporal_dream':
      default:
        return renderTemporalDream(targetCols, targetRows, phase, intensity01);
    }
  }, [clockValue, intensity01, preset, reducedMotion, targetCols, targetRows, tick]);

  if (variant === 'backdrop' || variant === 'hud') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none flex min-w-0 max-w-full items-center justify-center overflow-hidden select-none ${className}`}
      >
        <pre
          className="m-0 overflow-hidden whitespace-pre text-center font-mono text-[9px] leading-[1.12] sm:text-[12px] sm:leading-[1.15] md:text-[14px]"
          style={{
            color: accentHex,
            textShadow: `0 0 14px ${accentHex}44, 1px 0 0 ${secondaryHex}38`,
          }}
        >
          {frameText}
        </pre>
      </div>
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`min-w-0 max-w-full overflow-hidden border border-[#243242] bg-[#06090e]/90 shadow-[inset_0_0_24px_rgba(0,0,0,0.65)] ${className}`}
    >
      {(label || sublabel) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#192330] bg-[#080d14] px-3 py-1.5 font-mono text-[9.5px] tracking-[0.16em]">
          <span className="truncate" style={{ color: accentHex }}>
            {label ?? 'ASCII PHASE PLATE'}
          </span>
          {sublabel && (
            <span className="shrink-0" style={{ color: secondaryHex }}>
              {sublabel}
            </span>
          )}
        </div>
      )}
      <div className="flex min-w-0 max-w-full items-center justify-center overflow-hidden px-2 py-2 sm:px-3 sm:py-2.5">
        <pre
          className="m-0 overflow-hidden whitespace-pre text-center font-mono text-[7.5px] leading-[1.14] select-none min-[380px]:text-[8.5px] sm:text-[10.5px] sm:leading-[1.18]"
          style={{
            color: accentHex,
            textShadow: `0 0 10px ${accentHex}36, 1px 0 0 ${secondaryHex}30`,
          }}
        >
          {frameText}
        </pre>
      </div>
    </div>
  );
}
