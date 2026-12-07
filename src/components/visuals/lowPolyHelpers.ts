/**
 * Deterministic low-poly 3D triangulated mesh & Lambert-style facet shading helpers
 * for stylized SVG illustrations across Signal 1986.
 */

export interface PolyTri {
  points: string;
  fill: string;
  opacity?: number;
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function mixHex(a: string, b: string, t: number): string {
  const k = Math.max(0, Math.min(1, t));
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const r = Math.round(ar + (br - ar) * k);
  const g = Math.round(ag + (bg - ag) * k);
  const bl = Math.round(ab + (bb - ab) * k);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1)}`;
}

/**
 * Generates a jittered triangulated backdrop/surface mesh lit by a radial key light
 * and vertical gradient so flat dark rects gain genuine 3D low-poly depth.
 */
export function buildLowPolyMesh(opts: {
  x?: number;
  y?: number;
  width: number;
  height: number;
  cols: number;
  rows: number;
  jitter?: number;
  seed: number;
  topColor: string;
  bottomColor: string;
  lightColor: string;
  lightX: number; // 0..1 normalized
  lightY: number; // 0..1 normalized
  lightStrength?: number;
  contrast?: number;
}): PolyTri[] {
  const {
    x = 0,
    y = 0,
    width,
    height,
    cols,
    rows,
    jitter = 0.36,
    seed,
    topColor,
    bottomColor,
    lightColor,
    lightX,
    lightY,
    lightStrength = 0.36,
    contrast = 0.14,
  } = opts;

  const cw = width / cols;
  const ch = height / rows;

  // Vertex grid (with elevation z for fake 3D surface normal shading)
  const pts: { px: number; py: number; z: number }[][] = [];
  for (let r = 0; r <= rows; r++) {
    const row: { px: number; py: number; z: number }[] = [];
    for (let c = 0; c <= cols; c++) {
      const edgeX = c === 0 || c === cols;
      const edgeY = r === 0 || r === rows;
      const jx = edgeX ? 0 : (hash2d(c, r, seed + 1) - 0.5) * cw * jitter * 2;
      const jy = edgeY ? 0 : (hash2d(c, r, seed + 2) - 0.5) * ch * jitter * 2;
      const z = (hash2d(c, r, seed + 3) - 0.5) * 28;
      row.push({
        px: +(x + c * cw + jx).toFixed(1),
        py: +(y + r * ch + jy).toFixed(1),
        z,
      });
    }
    pts.push(row);
  }

  const lx = x + width * lightX;
  const ly = y + height * lightY;
  const maxDist = Math.hypot(width, height) * 0.62;

  const shadeTri = (
    p1: { px: number; py: number; z: number },
    p2: { px: number; py: number; z: number },
    p3: { px: number; py: number; z: number },
    flipBias: number
  ): PolyTri => {
    const cx = (p1.px + p2.px + p3.px) / 3;
    const cy = (p1.py + p2.py + p3.py) / 3;
    const ny = Math.max(0, Math.min(1, (cy - y) / Math.max(1, height)));

    // 3D cross-product face normal
    const ux = p2.px - p1.px;
    const uy = p2.py - p1.py;
    const uz = p2.z - p1.z;
    const vx = p3.px - p1.px;
    const vy = p3.py - p1.py;
    const vz = p3.z - p1.z;
    let nx = uy * vz - uz * vy;
    let nyn = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    if (nz < 0) {
      nx = -nx;
      nyn = -nyn;
      nz = -nz;
    }
    const nLen = Math.hypot(nx, nyn, nz) || 1;
    nx /= nLen;
    nyn /= nLen;
    nz /= nLen;

    // Direction toward elevated key light
    const dx = lx - cx;
    const dy = ly - cy;
    const dz = 160;
    const dLen = Math.hypot(dx, dy, dz) || 1;
    const ndl = Math.max(0, (nx * dx + nyn * dy + nz * dz) / dLen);

    const radial = Math.max(0, 1 - Math.hypot(cx - lx, cy - ly) / maxDist);
    const facetJitter = (ndl - 0.55) * contrast * 2 + flipBias;

    let col = mixHex(topColor, bottomColor, ny);
    const glowAmt = Math.max(0, Math.min(0.85, radial * radial * lightStrength + facetJitter * 0.45));
    col = mixHex(col, lightColor, glowAmt);
    if (facetJitter < 0) {
      col = mixHex(col, '#05070b', Math.min(0.45, Math.abs(facetJitter) * 1.15));
    }

    return {
      points: `${p1.px},${p1.py} ${p2.px},${p2.py} ${p3.px},${p3.py}`,
      fill: col,
    };
  };

  const tris: PolyTri[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = pts[r][c];
      const b = pts[r][c + 1];
      const d = pts[r + 1][c];
      const e = pts[r + 1][c + 1];
      const diag = (r + c + seed) % 2 === 0;
      if (diag) {
        tris.push(shadeTri(a, b, e, 0.025));
        tris.push(shadeTri(a, e, d, -0.025));
      } else {
        tris.push(shadeTri(a, b, d, 0.025));
        tris.push(shadeTri(b, e, d, -0.025));
      }
    }
  }
  return tris;
}

/**
 * Generates left-lit / right-shaded low-poly mountain ridge facets.
 */
export function buildLowPolyRidge(opts: {
  peaks: [number, number][];
  baseY: number;
  litColor: string;
  midColor: string;
  shadowColor: string;
  rimColor?: string;
}): { tris: PolyTri[]; rimPath: string } {
  const { peaks, baseY, litColor, midColor, shadowColor } = opts;
  const tris: PolyTri[] = [];
  for (let i = 0; i < peaks.length - 1; i++) {
    const [x1, y1] = peaks[i];
    const [x2, y2] = peaks[i + 1];
    const mx = +((x1 + x2) * 0.5).toFixed(1);
    const my = +((y1 + y2) * 0.5 + (baseY - Math.min(y1, y2)) * 0.34).toFixed(1);
    const rising = y2 < y1;
    // Upper left facet
    tris.push({
      points: `${x1},${y1} ${x2},${y2} ${mx},${my}`,
      fill: rising ? litColor : shadowColor,
    });
    // Lower left base triangle
    tris.push({
      points: `${x1},${y1} ${mx},${my} ${x1},${baseY}`,
      fill: rising ? midColor : mixHex(shadowColor, '#05070b', 0.25),
    });
    // Lower center base triangle
    tris.push({
      points: `${x1},${baseY} ${mx},${my} ${x2},${baseY}`,
      fill: mixHex(midColor, shadowColor, 0.55),
    });
    // Lower right base triangle
    tris.push({
      points: `${x2},${y2} ${x2},${baseY} ${mx},${my}`,
      fill: rising ? shadowColor : midColor,
    });
  }
  const rimPath = peaks.map(([px, py], i) => `${i === 0 ? 'M' : 'L'}${px} ${py}`).join(' ');
  return { tris, rimPath };
}

/**
 * Generates a stylized 3-tier 3D faceted pine tree (lit side facing lightSide).
 */
export function buildLowPolyPine(opts: {
  cx: number;
  topY: number;
  baseY: number;
  halfWidth: number;
  litSide: 'left' | 'right';
  litColor: string;
  shadowColor: string;
  rimColor: string;
}): PolyTri[] {
  const { cx, topY, baseY, halfWidth, litSide, litColor, shadowColor, rimColor } = opts;
  const h = baseY - topY;
  const tiers = [
    { t0: 0, t1: 0.44, w: halfWidth * 0.58 },
    { t0: 0.28, t1: 0.74, w: halfWidth * 0.82 },
    { t0: 0.56, t1: 1.0, w: halfWidth },
  ];
  const tris: PolyTri[] = [];
  const leftFill = litSide === 'left' ? litColor : shadowColor;
  const rightFill = litSide === 'right' ? litColor : shadowColor;
  const leftHighlight = litSide === 'left' ? mixHex(litColor, rimColor, 0.45) : mixHex(shadowColor, '#04060a', 0.3);
  const rightHighlight = litSide === 'right' ? mixHex(litColor, rimColor, 0.45) : mixHex(shadowColor, '#04060a', 0.3);

  tiers.forEach((tier, idx) => {
    const ty = +(topY + h * tier.t0).toFixed(1);
    const by = +(topY + h * tier.t1).toFixed(1);
    const midY = +(by - (by - ty) * 0.14).toFixed(1);
    const spineShift = litSide === 'left' ? -tier.w * 0.12 : tier.w * 0.12;
    const sx = +(cx + spineShift).toFixed(1);
    const lx = +(cx - tier.w).toFixed(1);
    const rx = +(cx + tier.w).toFixed(1);
    const shadeK = idx * 0.16;

    tris.push({
      points: `${cx},${ty} ${lx},${by} ${sx},${midY}`,
      fill: mixHex(leftFill, '#05070b', shadeK),
    });
    tris.push({
      points: `${cx},${ty} ${sx},${midY} ${rx},${by}`,
      fill: mixHex(rightFill, '#05070b', shadeK),
    });
    // Crisp specular edge sliver on lit flank
    if (litSide === 'left') {
      tris.push({
        points: `${cx},${ty} ${lx},${by} ${+(lx + tier.w * 0.26).toFixed(1)},${+(by - 3).toFixed(1)}`,
        fill: leftHighlight,
        opacity: 0.72,
      });
    } else {
      tris.push({
        points: `${cx},${ty} ${rx},${by} ${+(rx - tier.w * 0.26).toFixed(1)},${+(by - 3).toFixed(1)}`,
        fill: rightHighlight,
        opacity: 0.72,
      });
    }
  });

  return tris;
}
