import * as THREE from 'three';
import type { YearKey } from '../../../types/game';
import { createSeededRng } from '../../atmosphere/painterlyBackdrops';

export interface NoirMaterialOptions {
  /** Enables expensive extra-pass glass transmission (Cinematic GPU only). */
  allowTransmission?: boolean;
  /** Optional environment intensity multiplier from graphics preset. */
  envIntensityScale?: number;
}

export interface NoirMaterialLibrary {
  wetAsphalt: THREE.MeshPhysicalMaterial;
  weatheredConcrete: THREE.MeshStandardMaterial;
  rustedMetal: THREE.MeshStandardMaterial;
  paintedSteelDark: THREE.MeshStandardMaterial;
  paintedSteelCruiser: THREE.MeshPhysicalMaterial;
  paintedSteelBike: THREE.MeshPhysicalMaterial;
  oldTimber: THREE.MeshStandardMaterial;
  warmTimber: THREE.MeshStandardMaterial;
  brick: THREE.MeshStandardMaterial;
  paper: THREE.MeshStandardMaterial;
  ceramicTile: THREE.MeshStandardMaterial;
  pineBark: THREE.MeshStandardMaterial;
  pineFoliageDark: THREE.MeshStandardMaterial;
  pineFoliageMid: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  mud: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  fabricCoat: THREE.MeshPhysicalMaterial;
  fabricScarf: THREE.MeshPhysicalMaterial;
  leather: THREE.MeshStandardMaterial;
  analogueElectronics: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  copperWire: THREE.MeshStandardMaterial;
  puddleWater: THREE.MeshPhysicalMaterial;
  skinNoir: THREE.MeshStandardMaterial;
  sodiumBulb: THREE.MeshBasicMaterial;
  headlightGlow: THREE.MeshBasicMaterial;
  radioCyanGlow: THREE.MeshBasicMaterial;
  crtGlow: THREE.MeshBasicMaterial;
  anomalyShard: THREE.MeshStandardMaterial;
  temporalCorruption: THREE.MeshStandardMaterial;
  eraAccent: THREE.MeshStandardMaterial;
  /** Subtle UV scroll on shared puddle ripple normal map (zero texture reallocation). */
  updateWaterRipples?: (timeSec: number, windScale?: number) => void;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function toTex(
  canvas: HTMLCanvasElement,
  {
    srgb = true,
    repeatX = 1,
    repeatY = 1,
    anisotropy = 4,
  }: { srgb?: boolean; repeatX?: number; repeatY?: number; anisotropy?: number } = {}
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.anisotropy = Math.max(1, Math.min(8, anisotropy));
  t.needsUpdate = true;
  return t;
}

/**
 * Converts a grayscale height canvas into a true tangent-space normal map (Sobel 3x3)
 * stored in linear color space for crisp directional PBR lighting across all props & surfaces.
 */
function heightCanvasToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.1): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const [outCanvas, outCtx] = makeCanvas(w, h);
  const dst = outCtx.createImageData(w, h);

  const sample = (x: number, y: number) => {
    const cx = (x + w) % w;
    const cy = (y + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst.data[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst.data[idx + 3] = 255;
    }
  }
  outCtx.putImageData(dst, 0, 0);
  return outCanvas;
}

interface GeneratedMapSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

interface CachedCanvasSet {
  col: HTMLCanvasElement;
  rgh: HTMLCanvasElement;
  nrm: HTMLCanvasElement;
}

// Module-scope CPU texture caches: skips repeated 256x256 procedural drawing & 3x3 Sobel normal synthesis on room switches.
// Each WebGL context still wraps these source canvases in fresh disposable THREE.CanvasTexture instances.
const _cachedCanvasSets = new Map<string, CachedCanvasSet>();
const _cachedSingleCanvases = new Map<string, HTMLCanvasElement>();

function wrapCachedSet(
  set: CachedCanvasSet,
  repeatX: number,
  repeatY: number,
  anisotropy: number
): GeneratedMapSet {
  return {
    map: toTex(set.col, { srgb: true, repeatX, repeatY, anisotropy }),
    roughnessMap: toTex(set.rgh, { srgb: false, repeatX, repeatY, anisotropy }),
    normalMap: toTex(set.nrm, { srgb: false, repeatX, repeatY, anisotropy }),
  };
}

function generateSpeckledMaps(
  seed: number,
  baseRgb: [number, number, number],
  darkRgb: [number, number, number],
  lightRgb: [number, number, number],
  speckCount: number,
  roughBase: number,
  roughDelta: number,
  streaky = false,
  anisotropy = 4,
  repeat: [number, number] = [2, 2],
  normalStrength = 1.9
): GeneratedMapSet {
  const cacheKey = `sp:${seed}:${baseRgb.join(',')}:${darkRgb.join(',')}:${lightRgb.join(',')}:${speckCount}:${roughBase}:${roughDelta}:${streaky ? 1 : 0}:${normalStrength}`;
  const hit = _cachedCanvasSets.get(cacheKey);
  if (hit) {
    return wrapCachedSet(hit, repeat[0], repeat[1], anisotropy);
  }
  const rand = createSeededRng(seed);
  const [cCol, ctxCol] = makeCanvas(256, 256);
  const [cRgh, ctxRgh] = makeCanvas(256, 256);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);

  ctxCol.fillStyle = `rgb(${baseRgb[0]}, ${baseRgb[1]}, ${baseRgb[2]})`;
  ctxCol.fillRect(0, 0, 256, 256);

  const rByte = Math.round(roughBase * 255);
  ctxRgh.fillStyle = `rgb(${rByte}, ${rByte}, ${rByte})`;
  ctxRgh.fillRect(0, 0, 256, 256);

  ctxBmp.fillStyle = 'rgb(128,128,128)';
  ctxBmp.fillRect(0, 0, 256, 256);

  if (streaky) {
    for (let i = 0; i < 68; i++) {
      const x = rand() * 256;
      const w = 1 + rand() * 3.8;
      const isDark = rand() > 0.44;
      ctxCol.fillStyle = isDark
        ? `rgba(${darkRgb[0]},${darkRgb[1]},${darkRgb[2]},0.38)`
        : `rgba(${lightRgb[0]},${lightRgb[1]},${lightRgb[2]},0.24)`;
      ctxCol.fillRect(x, 0, w, 256);

      const gR = Math.max(
        20,
        Math.min(245, Math.round((roughBase + (isDark ? roughDelta : -roughDelta * 0.6)) * 255))
      );
      ctxRgh.fillStyle = `rgba(${gR},${gR},${gR},0.42)`;
      ctxRgh.fillRect(x, 0, w, 256);

      const gB = isDark ? 88 : 168;
      ctxBmp.fillStyle = `rgba(${gB},${gB},${gB},0.44)`;
      ctxBmp.fillRect(x, 0, w, 256);
    }
  }

  for (let i = 0; i < speckCount; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.8 + rand() * (streaky ? 2.4 : 4.2);
    const pick = rand();
    const rgb = pick > 0.58 ? lightRgb : darkRgb;
    ctxCol.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${(0.18 + rand() * 0.35).toFixed(2)})`;
    ctxCol.beginPath();
    ctxCol.arc(x, y, r, 0, Math.PI * 2);
    ctxCol.fill();

    const rVal = Math.max(
      18,
      Math.min(250, Math.round((roughBase + (pick > 0.5 ? -roughDelta : roughDelta)) * 255))
    );
    ctxRgh.fillStyle = `rgba(${rVal},${rVal},${rVal},0.48)`;
    ctxRgh.beginPath();
    ctxRgh.arc(x, y, r * 1.4, 0, Math.PI * 2);
    ctxRgh.fill();

    const bVal = pick > 0.58 ? 178 : 82;
    ctxBmp.fillStyle = `rgba(${bVal},${bVal},${bVal},0.36)`;
    ctxBmp.beginPath();
    ctxBmp.arc(x, y, r, 0, Math.PI * 2);
    ctxBmp.fill();
  }

  const cNrm = heightCanvasToNormalCanvas(cBmp, normalStrength);
  const created: CachedCanvasSet = { col: cCol, rgh: cRgh, nrm: cNrm };
  _cachedCanvasSets.set(cacheKey, created);

  return wrapCachedSet(created, repeat[0], repeat[1], anisotropy);
}

/**
 * Generates wet asphalt clearcoat roughness patches so sodium lamps smear
 * naturally across damp wheel tracks while coarse aggregate stays matte.
 */
function generateWetFilmMap(seed: number, anisotropy: number, repeat: [number, number]): THREE.CanvasTexture {
  const cacheKey = `wet:${seed}`;
  const hit = _cachedSingleCanvases.get(cacheKey);
  if (hit) return toTex(hit, { srgb: false, repeatX: repeat[0], repeatY: repeat[1], anisotropy });
  const rand = createSeededRng(seed);
  const [c, ctx] = makeCanvas(256, 256);
  // Base medium damp roughness
  ctx.fillStyle = 'rgb(142,142,142)';
  ctx.fillRect(0, 0, 256, 256);

  // Darker smooth rain-film streaks & pools (low clearcoat roughness)
  for (let i = 0; i < 36; i++) {
    const px = rand() * 256;
    const py = rand() * 256;
    const rx = 18 + rand() * 44;
    const ry = 8 + rand() * 22;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, rx);
    const glossy = rand() > 0.35;
    const v = glossy ? 24 : 210;
    grad.addColorStop(0, `rgba(${v},${v},${v},0.85)`);
    grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _cachedSingleCanvases.set(cacheKey, c);
  return toTex(c, { srgb: false, repeatX: repeat[0], repeatY: repeat[1], anisotropy });
}

/**
 * Generates distinct metalness separation for weathered/rusted iron:
 * oxide pockets stay matte dielectric (low metalness), exposed steel glints bright.
 */
function generateRustMetalnessMap(seed: number, anisotropy: number, repeat: [number, number]): THREE.CanvasTexture {
  const cacheKey = `rust:${seed}`;
  const hit = _cachedSingleCanvases.get(cacheKey);
  if (hit) return toTex(hit, { srgb: false, repeatX: repeat[0], repeatY: repeat[1], anisotropy });
  const rand = createSeededRng(seed);
  const [c, ctx] = makeCanvas(256, 256);
  // Base exposed steel metalness
  ctx.fillStyle = 'rgb(208,208,208)';
  ctx.fillRect(0, 0, 256, 256);

  // Matte oxidized rust blotches (low metalness)
  for (let i = 0; i < 72; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 6 + rand() * 26;
    const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
    grad.addColorStop(0, 'rgba(34,34,34,0.92)');
    grad.addColorStop(1, 'rgba(34,34,34,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  _cachedSingleCanvases.set(cacheKey, c);
  return toTex(c, { srgb: false, repeatX: repeat[0], repeatY: repeat[1], anisotropy });
}

/**
 * Generates concrete expansion joints + subtle vertical moisture darkening at bases.
 */
function generateConcreteJointMaps(
  seed: number,
  baseRgb: [number, number, number],
  darkRgb: [number, number, number],
  lightRgb: [number, number, number],
  anisotropy: number
): GeneratedMapSet {
  const cacheKey = `conc:${seed}:${baseRgb.join(',')}:${darkRgb.join(',')}:${lightRgb.join(',')}`;
  const hit = _cachedCanvasSets.get(cacheKey);
  if (hit) return wrapCachedSet(hit, 2, 2, anisotropy);
  const rand = createSeededRng(seed);
  const [cCol, ctxCol] = makeCanvas(256, 256);
  const [cRgh, ctxRgh] = makeCanvas(256, 256);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);

  ctxCol.fillStyle = `rgb(${baseRgb[0]},${baseRgb[1]},${baseRgb[2]})`;
  ctxCol.fillRect(0, 0, 256, 256);
  ctxRgh.fillStyle = 'rgb(218,218,218)';
  ctxRgh.fillRect(0, 0, 256, 256);
  ctxBmp.fillStyle = 'rgb(138,138,138)';
  ctxBmp.fillRect(0, 0, 256, 256);

  // Aggregate speckles
  for (let i = 0; i < 600; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const r = 0.7 + rand() * 3.2;
    const rgb = rand() > 0.55 ? lightRgb : darkRgb;
    ctxCol.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.28)`;
    ctxCol.fillRect(x, y, r, r);
    const rv = 185 + Math.round((rand() - 0.5) * 48);
    ctxRgh.fillStyle = `rgba(${rv},${rv},${rv},0.45)`;
    ctxRgh.fillRect(x, y, r * 1.4, r * 1.4);
    const bv = rand() > 0.5 ? 168 : 96;
    ctxBmp.fillStyle = `rgba(${bv},${bv},${bv},0.35)`;
    ctxBmp.fillRect(x, y, r, r);
  }

  // Subtle baked AO expansion joint seams
  ctxCol.fillStyle = 'rgba(12,15,20,0.42)';
  ctxBmp.fillStyle = 'rgb(64,64,64)';
  for (const pos of [0, 128]) {
    ctxCol.fillRect(pos, 0, 3, 256);
    ctxCol.fillRect(0, pos, 256, 3);
    ctxBmp.fillRect(pos, 0, 3, 256);
    ctxBmp.fillRect(0, pos, 256, 3);
  }

  const created: CachedCanvasSet = { col: cCol, rgh: cRgh, nrm: heightCanvasToNormalCanvas(cBmp, 2.2) };
  _cachedCanvasSets.set(cacheKey, created);
  return wrapCachedSet(created, 2, 2, anisotropy);
}

/**
 * Generates wooden plank grain & recessed seams with natural roughness contrast.
 */
function generateTimberPlankMaps(
  seed: number,
  baseRgb: [number, number, number],
  darkRgb: [number, number, number],
  lightRgb: [number, number, number],
  roughBase: number,
  anisotropy: number,
  repeat: [number, number]
): GeneratedMapSet {
  const cacheKey = `timb:${seed}:${baseRgb.join(',')}:${darkRgb.join(',')}:${lightRgb.join(',')}:${roughBase}`;
  const hit = _cachedCanvasSets.get(cacheKey);
  if (hit) return wrapCachedSet(hit, repeat[0], repeat[1], anisotropy);
  const rand = createSeededRng(seed);
  const [cCol, ctxCol] = makeCanvas(256, 256);
  const [cRgh, ctxRgh] = makeCanvas(256, 256);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);

  const planks = 6;
  const pw = 256 / planks;

  for (let p = 0; p < planks; p++) {
    const px = p * pw;
    const toneShift = (rand() - 0.5) * 18;
    ctxCol.fillStyle = `rgb(${Math.max(10, Math.round(baseRgb[0] + toneShift))},${Math.max(
      10,
      Math.round(baseRgb[1] + toneShift * 0.75)
    )},${Math.max(8, Math.round(baseRgb[2] + toneShift * 0.55))})`;
    ctxCol.fillRect(px, 0, pw, 256);

    const rb = Math.round(Math.max(0.38, Math.min(0.95, roughBase + (rand() - 0.5) * 0.14)) * 255);
    ctxRgh.fillStyle = `rgb(${rb},${rb},${rb})`;
    ctxRgh.fillRect(px, 0, pw, 256);

    ctxBmp.fillStyle = 'rgb(144,144,144)';
    ctxBmp.fillRect(px, 0, pw, 256);

    // Grain fibers
    for (let i = 0; i < 24; i++) {
      const gx = px + 2 + rand() * (pw - 4);
      const isDark = rand() > 0.45;
      const rgb = isDark ? darkRgb : lightRgb;
      ctxCol.fillStyle = `rgba(${rgb[0]},${rgb[1]},${rgb[2]},0.32)`;
      ctxCol.fillRect(gx, 0, 1 + rand() * 1.8, 256);
      ctxBmp.fillStyle = isDark ? 'rgba(98,98,98,0.4)' : 'rgba(176,176,176,0.3)';
      ctxBmp.fillRect(gx, 0, 1.2, 256);
    }

    // Recessed plank seam (baked crevice AO)
    ctxCol.fillStyle = 'rgba(8,6,4,0.68)';
    ctxCol.fillRect(px, 0, 2, 256);
    ctxBmp.fillStyle = 'rgb(52,52,52)';
    ctxBmp.fillRect(px, 0, 2, 256);
  }

  const created: CachedCanvasSet = { col: cCol, rgh: cRgh, nrm: heightCanvasToNormalCanvas(cBmp, 2.5) };
  _cachedCanvasSets.set(cacheKey, created);
  return wrapCachedSet(created, repeat[0], repeat[1], anisotropy);
}

/**
 * Generates subtle concentric raindrop ripples in a seamless tileable normal map
 * for puddles and damp reflective planes.
 */
function generateWaterRippleNormalMap(seed: number, anisotropy: number): THREE.CanvasTexture {
  const cacheKey = `rip:${seed}`;
  const hit = _cachedSingleCanvases.get(cacheKey);
  if (hit) return toTex(hit, { srgb: false, repeatX: 2, repeatY: 2, anisotropy });
  const rand = createSeededRng(seed);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);
  ctxBmp.fillStyle = 'rgb(128,128,128)';
  ctxBmp.fillRect(0, 0, 256, 256);

  // Overlapping soft rain rings
  for (let i = 0; i < 14; i++) {
    const cx = rand() * 256;
    const cy = rand() * 256;
    const maxR = 14 + rand() * 26;
    ctxBmp.strokeStyle = 'rgba(182,182,182,0.45)';
    ctxBmp.lineWidth = 2.2;
    ctxBmp.beginPath();
    ctxBmp.arc(cx, cy, maxR, 0, Math.PI * 2);
    ctxBmp.stroke();

    ctxBmp.strokeStyle = 'rgba(86,86,86,0.38)';
    ctxBmp.lineWidth = 1.6;
    ctxBmp.beginPath();
    ctxBmp.arc(cx, cy, maxR * 0.72, 0, Math.PI * 2);
    ctxBmp.stroke();
  }

  const cNrm = heightCanvasToNormalCanvas(cBmp, 1.3);
  _cachedSingleCanvases.set(cacheKey, cNrm);
  return toTex(cNrm, { srgb: false, repeatX: 2, repeatY: 2, anisotropy });
}

function generateBrickMaps(seed: number, era: YearKey, anisotropy: number): GeneratedMapSet {
  const cacheKey = `brk:${seed}:${era}`;
  const hit = _cachedCanvasSets.get(cacheKey);
  if (hit) return wrapCachedSet(hit, 3, 2, anisotropy);
  const rand = createSeededRng(seed);
  const [cCol, ctxCol] = makeCanvas(256, 256);
  const [cRgh, ctxRgh] = makeCanvas(256, 256);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);

  const mortarCol = era === 1920 ? '#2b221a' : era === 2019 ? '#222831' : '#2a2a2d';
  ctxCol.fillStyle = mortarCol;
  ctxCol.fillRect(0, 0, 256, 256);
  ctxRgh.fillStyle = 'rgb(232,232,232)';
  ctxRgh.fillRect(0, 0, 256, 256);
  ctxBmp.fillStyle = 'rgb(64,64,64)';
  ctxBmp.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = r % 2 === 1 ? bw * 0.5 : 0;
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset + 3;
      const y = r * bh + 3;
      const w = bw - 6;
      const h = bh - 6;
      const shade = rand();
      let rgb: [number, number, number];
      if (era === 1920) {
        rgb = shade > 0.6 ? [98, 56, 40] : shade > 0.25 ? [82, 46, 33] : [64, 36, 26];
      } else if (era === 1953) {
        rgb = shade > 0.6 ? [74, 72, 68] : shade > 0.25 ? [60, 62, 60] : [48, 50, 50];
      } else if (era === 2019) {
        rgb = shade > 0.6 ? [68, 76, 88] : shade > 0.25 ? [52, 60, 72] : [40, 48, 58];
      } else {
        rgb = shade > 0.6 ? [88, 50, 42] : shade > 0.25 ? [70, 40, 36] : [54, 33, 31];
      }
      ctxCol.fillStyle = `rgb(${rgb[0]},${rgb[1]},${rgb[2]})`;
      ctxCol.fillRect(x, y, w, h);

      const rg = Math.round((0.72 + rand() * 0.2) * 255);
      ctxRgh.fillStyle = `rgb(${rg},${rg},${rg})`;
      ctxRgh.fillRect(x, y, w, h);

      const bv = 165 + Math.round(rand() * 44);
      ctxBmp.fillStyle = `rgb(${bv},${bv},${bv})`;
      ctxBmp.fillRect(x, y, w, h);
    }
  }

  const created: CachedCanvasSet = { col: cCol, rgh: cRgh, nrm: heightCanvasToNormalCanvas(cBmp, 2.8) };
  _cachedCanvasSets.set(cacheKey, created);
  return wrapCachedSet(created, 3, 2, anisotropy);
}

function generateTileMaps(seed: number, era: YearKey, anisotropy: number): GeneratedMapSet {
  const cacheKey = `tile:${seed}:${era}`;
  const hit = _cachedCanvasSets.get(cacheKey);
  if (hit) return wrapCachedSet(hit, 5, 2, anisotropy);
  const rand = createSeededRng(seed);
  const [cCol, ctxCol] = makeCanvas(256, 256);
  const [cRgh, ctxRgh] = makeCanvas(256, 256);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);

  ctxCol.fillStyle = '#0e131a';
  ctxCol.fillRect(0, 0, 256, 256);
  ctxRgh.fillStyle = 'rgb(200,200,200)';
  ctxRgh.fillRect(0, 0, 256, 256);
  ctxBmp.fillStyle = 'rgb(76,76,76)';
  ctxBmp.fillRect(0, 0, 256, 256);

  const cells = 4;
  const size = 256 / cells;
  for (let r = 0; r < cells; r++) {
    for (let c = 0; c < cells; c++) {
      const dark = (r + c) % 2 === 0;
      const tone =
        era === 1986
          ? dark
            ? [18, 25, 34]
            : [34, 46, 56]
          : era === 1953
          ? dark
            ? [22, 34, 36]
            : [42, 58, 59]
          : dark
          ? [22, 27, 36]
          : [44, 52, 66];
      const jitter = Math.round((rand() - 0.5) * 8);
      ctxCol.fillStyle = `rgb(${tone[0] + jitter},${tone[1] + jitter},${tone[2] + jitter})`;
      ctxCol.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);

      const rg = dark ? 64 : 102;
      ctxRgh.fillStyle = `rgb(${rg},${rg},${rg})`;
      ctxRgh.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);

      ctxBmp.fillStyle = 'rgb(172,172,172)';
      ctxBmp.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);
    }
  }

  const created: CachedCanvasSet = { col: cCol, rgh: cRgh, nrm: heightCanvasToNormalCanvas(cBmp, 2.0) };
  _cachedCanvasSets.set(cacheKey, created);
  return wrapCachedSet(created, 5, 2, anisotropy);
}

/**
 * Generates shared procedural PBR materials for Low-Poly Temporal Noir (v1.48.2):
 * - Tangent-space normal maps (linear NoColorSpace) paired with sRGB albedo maps.
 * - Distinct reflectance across wet asphalt (clearcoat rain film), oxidized rust
 *   (metalness separation), cloth coats (sheen), timber planks, concrete seams,
 *   automotive paint, and animated raindrop puddle normals.
 * - Preserves intentional faceted low-poly geometry (`flatShading: true`).
 */
export function createNoirMaterialLibrary(
  era: YearKey = 1986,
  maxAnisotropy = 4,
  options: NoirMaterialOptions = {}
): NoirMaterialLibrary {
  const allowTransmission = Boolean(options.allowTransmission);
  const envScale = options.envIntensityScale ?? 1.0;

  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackMaps = (maps: GeneratedMapSet) => {
    textures.push(maps.map, maps.roughnessMap, maps.normalMap);
    return maps;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Wet Asphalt: rain-slick clearcoat patches + matte coarse stone aggregate
  const asphaltMaps = trackMaps(
    generateSpeckledMaps(101, [20, 27, 36], [8, 11, 16], [46, 58, 72], 960, 0.48, 0.3, false, maxAnisotropy, [6, 2], 1.8)
  );
  const asphaltWetFilm = trackTex(generateWetFilmMap(111, maxAnisotropy, [5, 2]));
  const wetAsphalt = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: asphaltMaps.map,
      roughnessMap: asphaltMaps.roughnessMap,
      normalMap: asphaltMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.56,
      metalness: 0.14,
      clearcoat: 0.74,
      clearcoatRoughness: 0.18,
      clearcoatRoughnessMap: asphaltWetFilm,
      envMapIntensity: 1.35 * envScale,
      flatShading: true,
    })
  );

  // 2. Era-calibrated Concrete with expansion joint AO seams
  const concBase: [number, number, number] =
    era === 1920 ? [62, 54, 46] : era === 1953 ? [52, 66, 68] : era === 2019 ? [54, 62, 74] : [58, 66, 74];
  const concDark: [number, number, number] =
    era === 1920 ? [34, 28, 22] : era === 1953 ? [28, 38, 40] : [32, 37, 44];
  const concLight: [number, number, number] =
    era === 1920 ? [92, 82, 68] : era === 1953 ? [84, 102, 102] : [92, 102, 112];

  const concreteMaps = trackMaps(
    generateConcreteJointMaps(202 + era, concBase, concDark, concLight, maxAnisotropy)
  );
  const weatheredConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteMaps.map,
      roughnessMap: concreteMaps.roughnessMap,
      normalMap: concreteMaps.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: era === 2019 ? 0.8 : 0.88,
      metalness: era === 2019 ? 0.06 : 0.04,
      envMapIntensity: 0.72 * envScale,
      flatShading: true,
    })
  );

  // 3. Rusted Metal: matte oxide pockets vs gleaming exposed gunmetal steel via metalnessMap
  const rustMaps = trackMaps(
    generateSpeckledMaps(303, [82, 52, 40], [38, 24, 18], [126, 76, 44], 660, 0.76, 0.24, true, maxAnisotropy, [2, 1], 2.2)
  );
  const rustMetalness = trackTex(generateRustMetalnessMap(313, maxAnisotropy, [2, 1]));
  const rustedMetal = trackMat(
    new THREE.MeshStandardMaterial({
      map: rustMaps.map,
      roughnessMap: rustMaps.roughnessMap,
      metalnessMap: rustMetalness,
      normalMap: rustMaps.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.72,
      metalness: 0.82,
      envMapIntensity: 1.05 * envScale,
      flatShading: true,
    })
  );

  const steelTint: [number, number, number] =
    era === 1920 ? [46, 44, 42] : era === 1953 ? [44, 58, 62] : era === 2019 ? [54, 66, 82] : [48, 58, 70];
  const darkSteelMaps = trackMaps(
    generateSpeckledMaps(404 + era, steelTint, [24, 30, 38], [86, 98, 112], 320, 0.4, 0.18, true, maxAnisotropy, [2, 1], 1.2)
  );
  const paintedSteelDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkSteelMaps.map,
      roughnessMap: darkSteelMaps.roughnessMap,
      normalMap: darkSteelMaps.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughness: 0.42,
      metalness: 0.7,
      envMapIntensity: 1.15 * envScale,
      flatShading: true,
    })
  );

  // Automotive rain-slick paint finishes with micro orange-peel normal & damp clearcoat roughness
  const carPaintMaps = trackMaps(
    generateSpeckledMaps(444 + era, [26, 39, 56], [16, 24, 36], [42, 62, 86], 280, 0.34, 0.14, false, maxAnisotropy, [2, 2], 0.55)
  );
  const paintedSteelCruiser = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: carPaintMaps.map,
      roughnessMap: carPaintMaps.roughnessMap,
      normalMap: carPaintMaps.normalMap,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: 0.34,
      metalness: 0.6,
      clearcoat: 0.94,
      clearcoatRoughness: 0.12,
      envMapIntensity: 1.55 * envScale,
      flatShading: true,
    })
  );

  const bikePaintMaps = trackMaps(
    generateSpeckledMaps(464 + era, [59, 82, 104], [38, 54, 70], [92, 122, 146], 220, 0.32, 0.14, true, maxAnisotropy, [2, 1], 0.55)
  );
  const paintedSteelBike = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: bikePaintMaps.map,
      roughnessMap: bikePaintMaps.roughnessMap,
      normalMap: bikePaintMaps.normalMap,
      normalScale: new THREE.Vector2(0.22, 0.22),
      roughness: 0.32,
      metalness: 0.78,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.5 * envScale,
      flatShading: true,
    })
  );

  // 4. Timber Planks: weathered exterior vs warm interior varnished wood
  const timberMaps = trackMaps(
    generateTimberPlankMaps(505, [56, 39, 28], [26, 18, 12], [86, 60, 42], 0.86, maxAnisotropy, [1, 3])
  );
  const oldTimber = trackMat(
    new THREE.MeshStandardMaterial({
      map: timberMaps.map,
      roughnessMap: timberMaps.roughnessMap,
      normalMap: timberMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.88,
      metalness: 0.03,
      envMapIntensity: 0.65 * envScale,
      flatShading: true,
    })
  );

  const warmTimberMaps = trackMaps(
    generateTimberPlankMaps(555 + era, [86, 58, 38], [46, 30, 18], [122, 84, 54], 0.6, maxAnisotropy, [2, 2])
  );
  const warmTimber = trackMat(
    new THREE.MeshStandardMaterial({
      map: warmTimberMaps.map,
      roughnessMap: warmTimberMaps.roughnessMap,
      normalMap: warmTimberMaps.normalMap,
      normalScale: new THREE.Vector2(0.7, 0.7),
      roughness: era === 2019 ? 0.56 : 0.64,
      metalness: 0.05,
      envMapIntensity: 0.85 * envScale,
      flatShading: true,
    })
  );

  const brickMaps = trackMaps(generateBrickMaps(615 + era, era, maxAnisotropy));
  const brick = trackMat(
    new THREE.MeshStandardMaterial({
      map: brickMaps.map,
      roughnessMap: brickMaps.roughnessMap,
      normalMap: brickMaps.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.86,
      metalness: 0.03,
      envMapIntensity: 0.6 * envScale,
      flatShading: true,
    })
  );

  const paperMaps = trackMaps(
    generateSpeckledMaps(675 + era, [216, 202, 174], [182, 166, 138], [238, 228, 205], 240, 0.92, 0.06, false, maxAnisotropy, [1, 1], 0.8)
  );
  const paper = trackMat(
    new THREE.MeshStandardMaterial({
      map: paperMaps.map,
      roughnessMap: paperMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.01,
      envMapIntensity: 0.5 * envScale,
      flatShading: true,
    })
  );

  const tileMaps = trackMaps(generateTileMaps(735 + era, era, maxAnisotropy));
  const ceramicTile = trackMat(
    new THREE.MeshStandardMaterial({
      map: tileMaps.map,
      roughnessMap: tileMaps.roughnessMap,
      normalMap: tileMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.34,
      metalness: 0.14,
      envMapIntensity: 1.2 * envScale,
      flatShading: true,
    })
  );

  const barkMaps = trackMaps(
    generateSpeckledMaps(606, [34, 27, 23], [14, 10, 8], [58, 46, 38], 520, 0.92, 0.08, true, maxAnisotropy, [1, 3], 2.4)
  );
  const pineBark = trackMat(
    new THREE.MeshStandardMaterial({
      map: barkMaps.map,
      normalMap: barkMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughness: 0.94,
      metalness: 0.02,
      envMapIntensity: 0.5 * envScale,
      flatShading: true,
    })
  );

  const pineNeedleMapsDark = trackMaps(
    generateSpeckledMaps(
      626 + era,
      era === 1920 ? [24, 37, 28] : [15, 36, 34],
      [8, 20, 18],
      [34, 58, 52],
      720,
      0.84,
      0.16,
      true,
      maxAnisotropy,
      [2, 2],
      1.35
    )
  );
  const pineFoliageDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: pineNeedleMapsDark.map,
      roughnessMap: pineNeedleMapsDark.roughnessMap,
      normalMap: pineNeedleMapsDark.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.84,
      metalness: 0.03,
      envMapIntensity: 0.65 * envScale,
      flatShading: true,
    })
  );

  const pineNeedleMapsMid = trackMaps(
    generateSpeckledMaps(
      636 + era,
      era === 1920 ? [34, 52, 38] : [22, 49, 45],
      [12, 28, 26],
      [48, 78, 70],
      720,
      0.8,
      0.16,
      true,
      maxAnisotropy,
      [2, 2],
      1.25
    )
  );
  const pineFoliageMid = trackMat(
    new THREE.MeshStandardMaterial({
      map: pineNeedleMapsMid.map,
      roughnessMap: pineNeedleMapsMid.roughnessMap,
      normalMap: pineNeedleMapsMid.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.8,
      metalness: 0.03,
      envMapIntensity: 0.72 * envScale,
      flatShading: true,
    })
  );

  const gravelMaps = trackMaps(
    generateSpeckledMaps(707, [48, 52, 56], [24, 27, 30], [78, 84, 88], 1100, 0.88, 0.12, false, maxAnisotropy, [5, 2], 2.4)
  );
  const gravel = trackMat(
    new THREE.MeshStandardMaterial({
      map: gravelMaps.map,
      roughnessMap: gravelMaps.roughnessMap,
      normalMap: gravelMaps.normalMap,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.88,
      metalness: 0.05,
      envMapIntensity: 0.68 * envScale,
      flatShading: true,
    })
  );

  const mudMaps = trackMaps(
    generateSpeckledMaps(808, [30, 24, 19], [14, 11, 9], [54, 43, 33], 620, 0.52, 0.28, false, maxAnisotropy, [4, 2], 2.0)
  );
  const mud = trackMat(
    new THREE.MeshStandardMaterial({
      map: mudMaps.map,
      roughnessMap: mudMaps.roughnessMap,
      normalMap: mudMaps.normalMap,
      normalScale: new THREE.Vector2(0.75, 0.75),
      roughness: 0.56,
      metalness: 0.1,
      envMapIntensity: 0.9 * envScale,
      flatShading: true,
    })
  );

  const grassMaps = trackMaps(
    generateSpeckledMaps(909, [20, 38, 32], [10, 19, 16], [40, 64, 52], 820, 0.84, 0.14, true, maxAnisotropy, [4, 3], 1.4)
  );
  const grass = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassMaps.map,
      roughnessMap: grassMaps.roughnessMap,
      normalMap: grassMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.84,
      metalness: 0.02,
      envMapIntensity: 0.55 * envScale,
      flatShading: true,
    })
  );

  // 5. Optical Glass: gates transmission off in Performance/Balanced/software WebGL
  const glass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: era === 1920 ? 0xa4b8b0 : era === 2019 ? 0x9ac4e2 : 0x7db2c6,
      roughness: 0.09,
      metalness: 0.08,
      ior: 1.52,
      thickness: allowTransmission ? 0.45 : 0,
      transmission: allowTransmission ? 0.55 : 0,
      transparent: true,
      opacity: allowTransmission ? 0.92 : 0.46,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.5 * envScale,
      depthWrite: false,
      flatShading: true,
    })
  );

  // 6. Tactile Cloth (Investigator Coat & Scarf) with cool rim sheen
  const fabricCoat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: era === 1920 ? 0x261f18 : era === 1953 ? 0x1a282c : era === 2019 ? 0x1b2432 : 0x1a2736,
      roughness: 0.9,
      metalness: 0.02,
      sheen: 0.48,
      sheenRoughness: 0.74,
      sheenColor: new THREE.Color(era === 1920 ? 0xa89278 : 0x709fb4),
      envMapIntensity: 0.65 * envScale,
      flatShading: true,
    })
  );

  const fabricScarf = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x8f3430,
      roughness: 0.92,
      metalness: 0.01,
      sheen: 0.52,
      sheenRoughness: 0.72,
      sheenColor: new THREE.Color(0xc8746c),
      envMapIntensity: 0.6 * envScale,
      flatShading: true,
    })
  );

  const leatherMaps = trackMaps(
    generateSpeckledMaps(920 + era, era === 1920 ? [42, 28, 20] : [31, 25, 22], [18, 13, 10], [66, 48, 38], 520, 0.5, 0.22, false, maxAnisotropy, [2, 2], 1.15)
  );
  const leather = trackMat(
    new THREE.MeshStandardMaterial({
      map: leatherMaps.map,
      roughnessMap: leatherMaps.roughnessMap,
      normalMap: leatherMaps.normalMap,
      normalScale: new THREE.Vector2(0.5, 0.5),
      roughness: 0.5,
      metalness: 0.1,
      envMapIntensity: 1.05 * envScale,
      flatShading: true,
    })
  );

  const elecMaps = trackMaps(
    generateSpeckledMaps(940 + era, era === 1953 ? [34, 45, 46] : era === 2019 ? [27, 34, 44] : [28, 37, 48], [16, 20, 26], [62, 74, 88], 260, 0.42, 0.18, true, maxAnisotropy, [2, 1], 0.85)
  );
  const analogueElectronics = trackMat(
    new THREE.MeshStandardMaterial({
      map: elecMaps.map,
      roughnessMap: elecMaps.roughnessMap,
      normalMap: elecMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.42,
      metalness: 0.62,
      envMapIntensity: 1.3 * envScale,
      flatShading: true,
    })
  );

  const brassMaps = trackMaps(
    generateSpeckledMaps(960 + era, era === 1920 ? [224, 164, 74] : [217, 155, 67], [150, 98, 36], [248, 206, 128], 240, 0.26, 0.16, true, maxAnisotropy, [2, 1], 0.75)
  );
  const brass = trackMat(
    new THREE.MeshStandardMaterial({
      map: brassMaps.map,
      roughnessMap: brassMaps.roughnessMap,
      normalMap: brassMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.24,
      metalness: 0.94,
      envMapIntensity: 1.65 * envScale,
      flatShading: true,
    })
  );

  const copperMaps = trackMaps(
    generateSpeckledMaps(980 + era, [184, 107, 58], [116, 60, 32], [232, 154, 96], 240, 0.24, 0.14, true, maxAnisotropy, [2, 2], 0.8)
  );
  const copperWire = trackMat(
    new THREE.MeshStandardMaterial({
      map: copperMaps.map,
      roughnessMap: copperMaps.roughnessMap,
      normalMap: copperMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.22,
      metalness: 0.92,
      envMapIntensity: 1.6 * envScale,
      flatShading: true,
    })
  );

  // 7. Puddle Water with animated subtle raindrop normal map & crisp sky/lamp reflections
  const puddleRippleNormal = trackTex(generateWaterRippleNormalMap(888 + era, maxAnisotropy));
  const puddleWater = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: era === 1920 ? 0x1a1510 : 0x0e202c,
      roughness: 0.04,
      metalness: 0.18,
      ior: 1.333,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      normalMap: puddleRippleNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      envMapIntensity: 1.8 * envScale,
      transparent: true,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const skinNoir = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc29e86,
      roughness: 0.72,
      metalness: 0.02,
      envMapIntensity: 0.6 * envScale,
      flatShading: true,
    })
  );

  const sodiumBulb = trackMat(
    new THREE.MeshBasicMaterial({
      color: era === 2019 ? 0xd2e8ff : 0xffdf9a,
    })
  );

  const headlightGlow = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xfff5db,
    })
  );

  const radioCyanGlow = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x70d6d1,
    })
  );

  const crtGlow = trackMat(
    new THREE.MeshBasicMaterial({
      color: era === 2019 ? 0x8ab4f8 : 0x70d6d1,
    })
  );

  const anomalyHex = era === 1920 ? 0xeab867 : era === 2019 ? 0x8ab4f8 : 0x70d6d1;
  const anomalyShard = trackMat(
    new THREE.MeshStandardMaterial({
      color: anomalyHex,
      emissive: anomalyHex,
      emissiveIntensity: 0.92,
      roughness: 0.2,
      metalness: 0.72,
      envMapIntensity: 1.35 * envScale,
      flatShading: true,
      transparent: true,
      opacity: 0.88,
    })
  );

  const temporalCorruption = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7f66b8,
      emissive: 0x9b7ee0,
      emissiveIntensity: 0.78,
      roughness: 0.16,
      metalness: 0.8,
      envMapIntensity: 1.3 * envScale,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    })
  );

  const eraAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: era === 1953 ? 0x70c7c4 : era === 2019 ? 0x7cb5d9 : 0xeab867,
      roughness: 0.4,
      metalness: 0.5,
      envMapIntensity: 1.1 * envScale,
      flatShading: true,
    })
  );

  const updateWaterRipples = (timeSec: number, windScale = 1.0) => {
    puddleRippleNormal.offset.x = (timeSec * 0.018 * windScale) % 1;
    puddleRippleNormal.offset.y = (timeSec * 0.013 * windScale) % 1;
    puddleWater.normalScale.set(
      0.16 + Math.sin(timeSec * 2.1) * 0.03 * Math.min(1.5, windScale),
      0.16 + Math.cos(timeSec * 1.7) * 0.03 * Math.min(1.5, windScale)
    );
  };

  return {
    wetAsphalt,
    weatheredConcrete,
    rustedMetal,
    paintedSteelDark,
    paintedSteelCruiser,
    paintedSteelBike,
    oldTimber,
    warmTimber,
    brick,
    paper,
    ceramicTile,
    pineBark,
    pineFoliageDark,
    pineFoliageMid,
    gravel,
    mud,
    grass,
    glass,
    fabricCoat,
    fabricScarf,
    leather,
    analogueElectronics,
    brass,
    copperWire,
    puddleWater,
    skinNoir,
    sodiumBulb,
    headlightGlow,
    radioCyanGlow,
    crtGlow,
    anomalyShard,
    temporalCorruption,
    eraAccent,
    updateWaterRipples,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
