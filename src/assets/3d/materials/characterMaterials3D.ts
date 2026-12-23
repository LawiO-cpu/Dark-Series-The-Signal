import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type { ResolvedCharacterArtSpec } from '../characters/characterArtBible';

export interface CharacterPbrMaterials {
  coatMat: THREE.MeshPhysicalMaterial;
  coatAccentMat: THREE.MeshPhysicalMaterial;
  trousersMat: THREE.MeshStandardMaterial;
  sleeveMat: THREE.MeshPhysicalMaterial;
  scarfMat: THREE.MeshPhysicalMaterial;
  hairMat: THREE.MeshStandardMaterial;
  skinMat: THREE.MeshStandardMaterial;
  skinShadowMat: THREE.MeshStandardMaterial;
  lipMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
  soleMat: THREE.MeshStandardMaterial;
  scleraMat: THREE.MeshStandardMaterial;
  irisMat: THREE.MeshStandardMaterial;
  catchlightMat: THREE.MeshBasicMaterial;
  eyelidMat: THREE.MeshStandardMaterial;
  materialsToDispose: THREE.Material[];
}

interface SharedCharacterTextureSet {
  woolAlbedo: THREE.CanvasTexture | null;
  woolRoughness: THREE.CanvasTexture | null;
  woolNormal: THREE.CanvasTexture | null;
  knitAlbedo: THREE.CanvasTexture | null;
  knitNormal: THREE.CanvasTexture | null;
  leatherAlbedo: THREE.CanvasTexture | null;
  leatherRoughness: THREE.CanvasTexture | null;
  hairRoughness: THREE.CanvasTexture | null;
  skinRoughness: THREE.CanvasTexture | null;
}

let cachedTextures: SharedCharacterTextureSet | null = null;

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates shared lightweight procedural CanvasTextures once per browser session.
 * Fully Node-safe (returns null texture slots when `document` is unavailable during automated tests).
 */
export function getSharedCharacterTextures(): SharedCharacterTextureSet {
  if (cachedTextures) return cachedTextures;

  const empty: SharedCharacterTextureSet = {
    woolAlbedo: null,
    woolRoughness: null,
    woolNormal: null,
    knitAlbedo: null,
    knitNormal: null,
    leatherAlbedo: null,
    leatherRoughness: null,
    hairRoughness: null,
    skinRoughness: null,
  };

  if (typeof document === 'undefined') {
    cachedTextures = empty;
    return empty;
  }

  const size = 128;

  // 1. Wool / Trench twill weave (albedo micro-variation + roughness + tangent normal)
  const wA = makeCanvas(size);
  const wR = makeCanvas(size);
  const wN = makeCanvas(size);
  if (wA && wR && wN) {
    const [, ctxA] = wA;
    const [, ctxR] = wR;
    const [, ctxN] = wN;
    const imgA = ctxA.createImageData(size, size);
    const imgR = ctxR.createImageData(size, size);
    const imgN = ctxN.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      // Subtle vertical weathering darkening toward lower UV hem
      const hemWear = 0.88 + 0.12 * (1 - Math.pow(y / size, 2.2));
      for (let x = 0; x < size; x++) {
        const twill = ((x + y) % 6) < 3 ? 1.0 : -1.0;
        const warp = Math.sin(x * 0.95) * 0.35 + Math.cos(y * 1.1) * 0.25;
        const grain = (hash2d(x, y, 11) - 0.5) * 0.55;
        const lum = Math.min(255, Math.max(150, Math.round((224 + twill * 10 + warp * 8 + grain * 14) * hemWear)));
        const idx = (y * size + x) * 4;
        imgA.data[idx] = lum;
        imgA.data[idx + 1] = lum;
        imgA.data[idx + 2] = Math.min(255, Math.round(lum * 1.02));
        imgA.data[idx + 3] = 255;

        // Slightly damper (lower roughness) along lower hem
        const roughBase = 218 - Math.pow(y / size, 2.2) * 34;
        const rVal = Math.min(252, Math.max(140, Math.round(roughBase - twill * 8 + grain * 18)));
        imgR.data[idx] = rVal;
        imgR.data[idx + 1] = rVal;
        imgR.data[idx + 2] = rVal;
        imgR.data[idx + 3] = 255;

        const nx = 128 + Math.round(twill * 14 + Math.cos(x * 0.95) * 10);
        const ny = 128 + Math.round(-twill * 12 + Math.sin(y * 1.1) * 10);
        imgN.data[idx] = Math.min(255, Math.max(0, nx));
        imgN.data[idx + 1] = Math.min(255, Math.max(0, ny));
        imgN.data[idx + 2] = 242;
        imgN.data[idx + 3] = 255;
      }
    }
    ctxA.putImageData(imgA, 0, 0);
    ctxR.putImageData(imgR, 0, 0);
    ctxN.putImageData(imgN, 0, 0);
    empty.woolAlbedo = finalizeTexture(wA[0], 2, 2, true);
    empty.woolRoughness = finalizeTexture(wR[0], 2, 2, false);
    empty.woolNormal = finalizeTexture(wN[0], 2, 2, false);
  }

  // 2. Ribbed knit scarf texture
  const kA = makeCanvas(size);
  const kN = makeCanvas(size);
  if (kA && kN) {
    const [, ctxA] = kA;
    const [, ctxN] = kN;
    const imgA = ctxA.createImageData(size, size);
    const imgN = ctxN.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const rib = Math.sin(x * 0.55);
        const stitch = Math.sin(y * 0.7 + rib * 0.9);
        const lum = Math.min(255, Math.max(150, Math.round(220 + rib * 20 + stitch * 12)));
        const idx = (y * size + x) * 4;
        imgA.data[idx] = lum;
        imgA.data[idx + 1] = lum;
        imgA.data[idx + 2] = lum;
        imgA.data[idx + 3] = 255;

        imgN.data[idx] = Math.min(255, Math.max(0, 128 + Math.round(Math.cos(x * 0.55) * 38)));
        imgN.data[idx + 1] = Math.min(255, Math.max(0, 128 + Math.round(Math.cos(y * 0.7) * 24)));
        imgN.data[idx + 2] = 230;
        imgN.data[idx + 3] = 255;
      }
    }
    ctxA.putImageData(imgA, 0, 0);
    ctxN.putImageData(imgN, 0, 0);
    empty.knitAlbedo = finalizeTexture(kA[0], 2, 2, true);
    empty.knitNormal = finalizeTexture(kN[0], 2, 2, false);
  }

  // 3. Pebbled worn leather (boots, belts, satchels, camera body)
  const lA = makeCanvas(size);
  const lR = makeCanvas(size);
  if (lA && lR) {
    const [, ctxA] = lA;
    const [, ctxR] = lR;
    const imgA = ctxA.createImageData(size, size);
    const imgR = ctxR.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const pebble = Math.sin(x * 0.68 + hash2d(Math.floor(x / 6), Math.floor(y / 6), 3) * 4.0) *
          Math.cos(y * 0.64);
        const scuff = hash2d(x, y, 29) > 0.96 ? 18 : 0;
        const lum = Math.min(255, Math.max(150, Math.round(212 + pebble * 18 + scuff)));
        const idx = (y * size + x) * 4;
        imgA.data[idx] = lum;
        imgA.data[idx + 1] = Math.round(lum * 0.96);
        imgA.data[idx + 2] = Math.round(lum * 0.92);
        imgA.data[idx + 3] = 255;

        const rVal = Math.min(235, Math.max(96, Math.round(145 - pebble * 26 - scuff * 1.4)));
        imgR.data[idx] = rVal;
        imgR.data[idx + 1] = rVal;
        imgR.data[idx + 2] = rVal;
        imgR.data[idx + 3] = 255;
      }
    }
    ctxA.putImageData(imgA, 0, 0);
    ctxR.putImageData(imgR, 0, 0);
    empty.leatherAlbedo = finalizeTexture(lA[0], 1, 1, true);
    empty.leatherRoughness = finalizeTexture(lR[0], 1, 1, false);
  }

  // 4. Hair strand roughness map (gentle anisotropic sheen look without glossy plastic)
  const hR = makeCanvas(size);
  if (hR) {
    const [, ctx] = hR;
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const strand = Math.sin(x * 1.35 + hash2d(Math.floor(x / 3), 0, 7) * 5.0);
        const v = Math.min(248, Math.max(142, Math.round(196 + strand * 28)));
        const idx = (y * size + x) * 4;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = v;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    empty.hairRoughness = finalizeTexture(hR[0], 2, 1, false);
  }

  // 5. Calibrated matte-warm skin roughness map (prevents plastic specular hotspots)
  const sR = makeCanvas(64);
  if (sR) {
    const [, ctx] = sR;
    const img = ctx.createImageData(64, 64);
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const pore = (hash2d(x, y, 51) - 0.5) * 14;
        const v = Math.min(220, Math.max(158, Math.round(182 + pore)));
        const idx = (y * 64 + x) * 4;
        img.data[idx] = v;
        img.data[idx + 1] = v;
        img.data[idx + 2] = v;
        img.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    empty.skinRoughness = finalizeTexture(sR[0], 2, 2, false);
  }

  cachedTextures = empty;
  return empty;
}

/**
 * Releases cached shared character CanvasTextures (safe for dev resets).
 */
export function disposeSharedCharacterTextures(): void {
  if (!cachedTextures) return;
  Object.values(cachedTextures).forEach((t) => {
    if (t) t.dispose();
  });
  cachedTextures = null;
}

/**
 * Builds calibrated per-character PBR material set respecting:
 * - graphicsPreset ('performance' omits extra normal/sheen passes for smooth mobile FPS)
 * - canonical skin undertone & age calibration (never uniform, never plastic, never pitch black)
 * - garment weathering & damp lower-hem reflectance
 * - translucent temporal Echo styling for The Operator
 */
export function createCharacterPbrMaterials(
  spec: ResolvedCharacterArtSpec,
  options: { isEcho?: boolean; quality?: GraphicsPreset } = {}
): CharacterPbrMaterials {
  const isEcho = options.isEcho ?? spec.id === 'operator';
  const quality: GraphicsPreset = options.quality ?? 'balanced';
  const useMaps = quality !== 'performance';
  const useNormals = quality === 'cinematic' || quality === 'balanced';
  const useSheen = quality !== 'performance' && !isEcho;

  const tex = useMaps ? getSharedCharacterTextures() : null;
  const materialsToDispose: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  const coatColor = new THREE.Color(spec.coatHex);
  const accentColor = new THREE.Color(spec.coatHex).multiplyScalar(0.74);
  const sheenColor = new THREE.Color(spec.coatSheenHex);

  // Subtle garment weathering softens saturation & slightly tightens wet roughness
  const wetRough = Math.max(0.66, 0.86 - spec.garmentWear * 0.14);

  const coatMat = track(
    new THREE.MeshPhysicalMaterial({
      color: coatColor,
      map: tex?.woolAlbedo ?? null,
      roughnessMap: tex?.woolRoughness ?? null,
      normalMap: useNormals ? (tex?.woolNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.18, 0.18),
      roughness: wetRough,
      metalness: 0.04,
      sheen: useSheen ? 0.6 : 0,
      sheenRoughness: 0.68,
      sheenColor,
      clearcoat: useSheen && spec.garmentWear >= 0.34 ? 0.22 : 0,
      clearcoatRoughness: 0.42,
      envMapIntensity: isEcho ? 1.25 : 0.98,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.74 : 1,
      emissive: isEcho ? 0x266c73 : 0x000000,
      emissiveIntensity: isEcho ? 0.36 : 0,
    })
  );

  const coatAccentMat = track(
    new THREE.MeshPhysicalMaterial({
      color: accentColor,
      map: tex?.woolAlbedo ?? null,
      roughnessMap: tex?.woolRoughness ?? null,
      roughness: Math.max(0.64, wetRough - 0.05),
      metalness: 0.07,
      sheen: useSheen ? 0.34 : 0,
      sheenRoughness: 0.82,
      sheenColor,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.7 : 1,
      emissive: isEcho ? 0x1a4f54 : 0x000000,
      emissiveIntensity: isEcho ? 0.25 : 0,
    })
  );

  const trousersMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.trousersHex,
      map: tex?.woolAlbedo ?? null,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.72 : 1,
    })
  );

  const isShirtSleeve = spec.id === 'emil';
  const sleeveMat = track(
    new THREE.MeshPhysicalMaterial({
      color: spec.sleeveHex,
      map: tex?.woolAlbedo ?? null,
      roughnessMap: tex?.woolRoughness ?? null,
      normalMap: useNormals ? (tex?.woolNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.14, 0.14),
      roughness: isShirtSleeve ? 0.89 : wetRough,
      metalness: 0.04,
      sheen: useSheen ? (isShirtSleeve ? 0.24 : 0.42) : 0,
      sheenRoughness: 0.82,
      sheenColor: isShirtSleeve ? new THREE.Color(0xcabfa8) : sheenColor,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.74 : 1,
      emissive: isEcho ? 0x266c73 : 0x000000,
      emissiveIntensity: isEcho ? 0.32 : 0,
    })
  );

  const scarfBase = new THREE.Color(spec.scarfHex);
  const scarfMat = track(
    new THREE.MeshPhysicalMaterial({
      color: scarfBase,
      map: tex?.knitAlbedo ?? null,
      normalMap: useNormals ? (tex?.knitNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.93,
      metalness: 0.0,
      sheen: useSheen ? 0.58 : 0,
      sheenRoughness: 0.76,
      sheenColor: scarfBase.clone().lerp(new THREE.Color(0xffffff), 0.32),
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.76 : 1,
    })
  );

  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.hairHex,
      roughnessMap: tex?.hairRoughness ?? null,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.84 : 1,
    })
  );

  // Calibrated skin shading: soft warm undertone, subtle matte roughness, gentle ambient floor lift so faces never go black
  const skinColor = new THREE.Color(spec.skinHex);
  const skinShadowColor = new THREE.Color(spec.skinHex).lerp(
    new THREE.Color(spec.skinUndertoneHex),
    0.46
  );

  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: skinColor,
      roughnessMap: tex?.skinRoughness ?? null,
      roughness: 0.72,
      metalness: 0.0,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.88 : 1,
      emissive: isEcho ? 0x2f6c74 : new THREE.Color(spec.skinUndertoneHex).multiplyScalar(0.16),
      emissiveIntensity: isEcho ? 0.28 : 0.45,
    })
  );

  const skinShadowMat = track(
    new THREE.MeshStandardMaterial({
      color: skinShadowColor,
      roughness: 0.78,
      metalness: 0.0,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.86 : 1,
      emissive: isEcho ? 0x1e4e54 : new THREE.Color(spec.skinUndertoneHex).multiplyScalar(0.1),
      emissiveIntensity: isEcho ? 0.22 : 0.35,
    })
  );

  const eyelidMat = track(
    new THREE.MeshStandardMaterial({
      color: skinShadowColor.clone().lerp(skinColor, 0.45),
      roughness: 0.76,
      metalness: 0.0,
      flatShading: true,
    })
  );

  const lipMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.lipHex,
      roughness: 0.62,
      metalness: 0.0,
      flatShading: true,
      transparent: isEcho,
      opacity: isEcho ? 0.82 : 1,
    })
  );

  const leatherMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.leatherHex,
      map: tex?.leatherAlbedo ?? null,
      roughnessMap: tex?.leatherRoughness ?? null,
      roughness: 0.5,
      metalness: 0.12,
      envMapIntensity: 1.15,
      flatShading: true,
    })
  );

  const soleMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.bootSoleHex,
      roughness: 0.88,
      metalness: 0.06,
      envMapIntensity: 0.65,
      flatShading: true,
    })
  );

  const scleraMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.eyeScleraHex,
      roughness: 0.2,
      metalness: 0.04,
      envMapIntensity: 1.38,
      emissive: isEcho ? 0x55d5de : 0x2a2620,
      emissiveIntensity: isEcho ? 0.52 : 0.26,
    })
  );

  const irisMat = track(
    new THREE.MeshStandardMaterial({
      color: spec.eyeIrisHex,
      roughness: 0.14,
      metalness: 0.16,
      envMapIntensity: 1.62,
    })
  );

  const catchlightMat = track(
    new THREE.MeshBasicMaterial({
      color: isEcho ? 0xe6ffff : 0xfff5e4,
    })
  );

  return {
    coatMat,
    coatAccentMat,
    trousersMat,
    sleeveMat,
    scarfMat,
    hairMat,
    skinMat,
    skinShadowMat,
    lipMat,
    leatherMat,
    soleMat,
    scleraMat,
    irisMat,
    catchlightMat,
    eyelidMat,
    materialsToDispose,
  };
}
