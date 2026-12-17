import * as THREE from 'three';
import type { YearKey } from '../../types/game';

/**
 * Deterministic PRNG so painted skies, cloud wisps, mountain ridges, and textures
 * stay visually coherent across renders without runtime flicker.
 */
export function createSeededRng(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface EraAtmospherePalette {
  skyTop: string;
  skyMid: string;
  skyHorizon: string;
  moonTint: string;
  farRidge: string;
  midRidge: string;
  hazeColor: string;
  fogHex: number;
  sodiumHex: number;
  moonHex: number;
  anomalyHex: number;
}

export function getEraAtmospherePalette(era: YearKey | 2052 = 1986): EraAtmospherePalette {
  switch (era) {
    case 1920:
      return {
        skyTop: '#080604',
        skyMid: '#18120c',
        skyHorizon: '#2a2016',
        moonTint: '#f0cfa0',
        farRidge: '#1c1610',
        midRidge: '#120e0a',
        hazeColor: '#3a2c1e',
        fogHex: 0x16110c,
        sodiumHex: 0xe2a856,
        moonHex: 0xbba488,
        anomalyHex: 0xeab867,
      };
    case 1953:
      return {
        skyTop: '#040a0b',
        skyMid: '#0d1b1d',
        skyHorizon: '#1a3235',
        moonTint: '#cdebe8',
        farRidge: '#142729',
        midRidge: '#0d1a1c',
        hazeColor: '#26464a',
        fogHex: 0x0b1618,
        sodiumHex: 0xe6b462,
        moonHex: 0x9bd2cf,
        anomalyHex: 0x70d6d1,
      };
    case 2019:
      return {
        skyTop: '#04060c',
        skyMid: '#0d1424',
        skyHorizon: '#1a273c',
        moonTint: '#c8daf5',
        farRidge: '#131d2d',
        midRidge: '#0b121d',
        hazeColor: '#253954',
        fogHex: 0x09101a,
        sodiumHex: 0xebb969,
        moonHex: 0x95b6e2,
        anomalyHex: 0x8ab4f8,
      };
    case 2052:
      return {
        skyTop: '#090708',
        skyMid: '#1c1613',
        skyHorizon: '#35271d',
        moonTint: '#f4c79a',
        farRidge: '#221a15',
        midRidge: '#140f0c',
        hazeColor: '#483426',
        fogHex: 0x16100d,
        sodiumHex: 0xf0aa52,
        moonHex: 0xd0b090,
        anomalyHex: 0xff8a65,
      };
    case 1986:
    default:
      return {
        skyTop: '#04070c',
        skyMid: '#0c1824',
        skyHorizon: '#19303a',
        moonTint: '#d8ebf2',
        farRidge: '#11222a',
        midRidge: '#0b161d',
        hazeColor: '#244149',
        fogHex: 0x0a141c,
        sodiumHex: 0xeab867,
        moonHex: 0x9bc4d8,
        anomalyHex: 0x70d6d1,
      };
  }
}

export interface PainterlyBackdropSet {
  skyTexture: THREE.CanvasTexture;
  farRidgeTexture: THREE.CanvasTexture;
  midRidgeTexture: THREE.CanvasTexture;
  mistTexture: THREE.CanvasTexture;
  contactShadowTexture: THREE.CanvasTexture;
  dispose: () => void;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  srgb: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates soft hand-painted night skies, layered distant ridges with atmospheric
 * perspective, mist sheets, and soft contact shadow maps to pair with sharp
 * faceted 3D geometry (Low-Poly Temporal Noir).
 */
export function createPainterlyBackdrops(
  era: YearKey,
  maxAnisotropy = 4
): PainterlyBackdropSet {
  const pal = getEraAtmospherePalette(era);
  const rand = createSeededRng(198601 + era);

  // 1. Soft Painted Wet Night Sky with diffused moonlight & storm cloud strata
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 1024;
  skyCanvas.height = 512;
  const sCtx = skyCanvas.getContext('2d')!;
  const skyGrad = sCtx.createLinearGradient(0, 0, 0, 512);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.55, pal.skyMid);
  skyGrad.addColorStop(0.86, pal.skyHorizon);
  skyGrad.addColorStop(1, pal.midRidge);
  sCtx.fillStyle = skyGrad;
  sCtx.fillRect(0, 0, 1024, 512);

  // Diffused moon halo behind high stratus
  const moonGrad = sCtx.createRadialGradient(740, 130, 8, 740, 130, 230);
  moonGrad.addColorStop(0, 'rgba(220, 238, 245, 0.24)');
  moonGrad.addColorStop(0.35, 'rgba(130, 178, 194, 0.10)');
  moonGrad.addColorStop(1, 'rgba(12, 24, 36, 0)');
  sCtx.fillStyle = moonGrad;
  sCtx.fillRect(460, 0, 564, 380);

  // Soft painterly brushstroke clouds
  for (let i = 0; i < 48; i++) {
    const cx = rand() * 1024;
    const cy = 40 + rand() * 270;
    const rx = 90 + rand() * 220;
    const ry = 18 + rand() * 44;
    const alpha = 0.025 + rand() * 0.055;
    sCtx.save();
    sCtx.translate(cx, cy);
    sCtx.scale(1, ry / rx);
    const cg = sCtx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
    cg.addColorStop(0, i % 3 === 0 ? `rgba(28, 49, 61, ${alpha})` : `rgba(8, 13, 21, ${alpha * 1.4})`);
    cg.addColorStop(1, 'rgba(8, 13, 21, 0)');
    sCtx.fillStyle = cg;
    sCtx.beginPath();
    sCtx.arc(0, 0, rx, 0, Math.PI * 2);
    sCtx.fill();
    sCtx.restore();
  }

  // Faint wet-night stars only in upper third
  for (let i = 0; i < 55; i++) {
    const sx = rand() * 1024;
    const sy = 10 + rand() * 155;
    const r = 0.6 + rand() * 1.1;
    sCtx.fillStyle = `rgba(218, 232, 244, ${(0.08 + rand() * 0.22).toFixed(2)})`;
    sCtx.beginPath();
    sCtx.arc(sx, sy, r, 0, Math.PI * 2);
    sCtx.fill();
  }

  // 2. Far painterly mountain & ridge backdrop with atmospheric haze loss
  const farCanvas = document.createElement('canvas');
  farCanvas.width = 1024;
  farCanvas.height = 384;
  const fCtx = farCanvas.getContext('2d')!;
  fCtx.clearRect(0, 0, 1024, 384);

  const farGrad = fCtx.createLinearGradient(0, 70, 0, 384);
  farGrad.addColorStop(0, pal.farRidge);
  farGrad.addColorStop(0.65, pal.hazeColor);
  farGrad.addColorStop(1, pal.skyHorizon);
  fCtx.fillStyle = farGrad;
  fCtx.beginPath();
  fCtx.moveTo(0, 384);
  for (let x = 0; x <= 1024; x += 24) {
    const ridgeY =
      152 -
      Math.sin(x * 0.0085 + 0.4) * 48 -
      Math.cos(x * 0.021) * 20 -
      Math.sin(x * 0.055) * 7;
    fCtx.lineTo(x, ridgeY);
  }
  fCtx.lineTo(1024, 384);
  fCtx.closePath();
  fCtx.fill();

  // Subtle valley mist wash over base of distant mountain ridge
  const fMist = fCtx.createLinearGradient(0, 210, 0, 384);
  fMist.addColorStop(0, 'rgba(36, 65, 73, 0)');
  fMist.addColorStop(1, 'rgba(36, 65, 73, 0.58)');
  fCtx.fillStyle = fMist;
  fCtx.fillRect(0, 210, 1024, 174);

  // 3. Mid-distant conifer hillside silhouette (painted soft conifer tips fading into haze)
  const midCanvas = document.createElement('canvas');
  midCanvas.width = 1024;
  midCanvas.height = 384;
  const mCtx = midCanvas.getContext('2d')!;
  mCtx.clearRect(0, 0, 1024, 384);

  const midGrad = mCtx.createLinearGradient(0, 90, 0, 384);
  midGrad.addColorStop(0, pal.midRidge);
  midGrad.addColorStop(0.75, '#0b181f');
  midGrad.addColorStop(1, '#10242c');
  mCtx.fillStyle = midGrad;
  mCtx.beginPath();
  mCtx.moveTo(0, 384);
  for (let x = 0; x <= 1024; x += 12) {
    const baseSlope = 195 - Math.sin(x * 0.007 + 1.5) * 32;
    const pineNotch = ((x / 12) % 2 === 0 ? -18 : -4) - rand() * 20;
    mCtx.lineTo(x, baseSlope + pineNotch);
  }
  mCtx.lineTo(1024, 384);
  mCtx.closePath();
  mCtx.fill();

  // 4. Mist wisp alpha texture for soft drifting valley fog ribbons
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 512;
  mistCanvas.height = 128;
  const gCtx = mistCanvas.getContext('2d')!;
  for (let i = 0; i < 16; i++) {
    const mx = 40 + rand() * 432;
    const my = 48 + rand() * 44;
    const r = 70 + rand() * 90;
    gCtx.save();
    gCtx.translate(mx, my);
    gCtx.scale(1.6, 0.45);
    const mg = gCtx.createRadialGradient(0, 0, 4, 0, 0, r);
    mg.addColorStop(0, 'rgba(176, 212, 222, 0.22)');
    mg.addColorStop(0.55, 'rgba(128, 174, 186, 0.09)');
    mg.addColorStop(1, 'rgba(128, 174, 186, 0)');
    gCtx.fillStyle = mg;
    gCtx.beginPath();
    gCtx.arc(0, 0, r, 0, Math.PI * 2);
    gCtx.fill();
    gCtx.restore();
  }

  // 5. Soft contact shadow gradient for feet / cruiser / bike grounding
  const shadowCanvas = document.createElement('canvas');
  shadowCanvas.width = 128;
  shadowCanvas.height = 128;
  const shCtx = shadowCanvas.getContext('2d')!;
  const shGrad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  shGrad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  shGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  shGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  shCtx.fillStyle = shGrad;
  shCtx.fillRect(0, 0, 128, 128);

  const skyTexture = finalizeTexture(skyCanvas, true, maxAnisotropy);
  const farRidgeTexture = finalizeTexture(farCanvas, true, maxAnisotropy);
  const midRidgeTexture = finalizeTexture(midCanvas, true, maxAnisotropy);
  const mistTexture = finalizeTexture(mistCanvas, true, maxAnisotropy);
  const contactShadowTexture = finalizeTexture(shadowCanvas, true, maxAnisotropy);

  return {
    skyTexture,
    farRidgeTexture,
    midRidgeTexture,
    mistTexture,
    contactShadowTexture,
    dispose: () => {
      skyTexture.dispose();
      farRidgeTexture.dispose();
      midRidgeTexture.dispose();
      mistTexture.dispose();
      contactShadowTexture.dispose();
    },
  };
}
