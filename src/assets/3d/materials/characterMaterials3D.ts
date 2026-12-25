import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type { ResolvedCharacterArtSpec } from '../characters/characterArtBible';

export interface CharacterPbrMaterials {
  coatMat: THREE.MeshPhysicalMaterial;
  coatAccentMat: THREE.MeshPhysicalMaterial;
  trousersMat: THREE.MeshStandardMaterial;
  sleeveMat: THREE.MeshPhysicalMaterial;
  scarfMat: THREE.MeshPhysicalMaterial;
  hairMat: THREE.MeshPhysicalMaterial;
  skinMat: THREE.MeshPhysicalMaterial;
  skinShadowMat: THREE.MeshStandardMaterial;
  lipMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
  soleMat: THREE.MeshStandardMaterial;
  scleraMat: THREE.MeshPhysicalMaterial;
  irisMat: THREE.MeshPhysicalMaterial;
  catchlightMat: THREE.MeshBasicMaterial;
  eyelidMat: THREE.MeshStandardMaterial;
  mouthCreaseMat: THREE.MeshStandardMaterial;
  facialHairMat: THREE.MeshStandardMaterial;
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
  leatherNormal: THREE.CanvasTexture | null;
  hairRoughness: THREE.CanvasTexture | null;
  hairNormal: THREE.CanvasTexture | null;
  skinAlbedo: THREE.CanvasTexture | null;
  skinRoughness: THREE.CanvasTexture | null;
  skinNormal: THREE.CanvasTexture | null;
  irisTexture: THREE.CanvasTexture | null;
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
 * Upgraded to 256px micro-detail for wool twill, pebbled leather, hair strands, skin pores,
 * and radial human iris fibers. Fully Node-safe (returns null texture slots during tests).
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
    leatherNormal: null,
    hairRoughness: null,
    hairNormal: null,
    skinAlbedo: null,
    skinRoughness: null,
    skinNormal: null,
    irisTexture: null,
  };

  if (typeof document === 'undefined') {
    cachedTextures = empty;
    return empty;
  }

  const size = 256;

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
      const hemWear = 0.86 + 0.14 * (1 - Math.pow(y / size, 2.1));
      for (let x = 0; x < size; x++) {
        const twill = ((x + y) % 6) < 3 ? 1.0 : -1.0;
        const warp = Math.sin(x * 0.85) * 0.35 + Math.cos(y * 1.05) * 0.25;
        const grain = (hash2d(x, y, 11) - 0.5) * 0.55;
        const lum = Math.min(255, Math.max(150, Math.round((226 + twill * 9 + warp * 8 + grain * 14) * hemWear)));
        const idx = (y * size + x) * 4;
        imgA.data[idx] = lum;
        imgA.data[idx + 1] = lum;
        imgA.data[idx + 2] = Math.min(255, Math.round(lum * 1.02));
        imgA.data[idx + 3] = 255;

        const roughBase = 216 - Math.pow(y / size, 2.1) * 34;
        const rVal = Math.min(252, Math.max(138, Math.round(roughBase - twill * 8 + grain * 16)));
        imgR.data[idx] = rVal;
        imgR.data[idx + 1] = rVal;
        imgR.data[idx + 2] = rVal;
        imgR.data[idx + 3] = 255;

        const nx = 128 + Math.round(twill * 15 + Math.cos(x * 0.85) * 10);
        const ny = 128 + Math.round(-twill * 13 + Math.sin(y * 1.05) * 10);
        imgN.data[idx] = Math.min(255, Math.max(0, nx));
        imgN.data[idx + 1] = Math.min(255, Math.max(0, ny));
        imgN.data[idx + 2] = 240;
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
  const kA = makeCanvas(128);
  const kN = makeCanvas(128);
  if (kA && kN) {
    const [, ctxA] = kA;
    const [, ctxN] = kN;
    const imgA = ctxA.createImageData(128, 128);
    const imgN = ctxN.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const rib = Math.sin(x * 0.58);
        const stitch = Math.sin(y * 0.72 + rib * 0.9);
        const lum = Math.min(255, Math.max(150, Math.round(220 + rib * 20 + stitch * 12)));
        const idx = (y * 128 + x) * 4;
        imgA.data[idx] = lum;
        imgA.data[idx + 1] = lum;
        imgA.data[idx + 2] = lum;
        imgA.data[idx + 3] = 255;

        imgN.data[idx] = Math.min(255, Math.max(0, 128 + Math.round(Math.cos(x * 0.58) * 42)));
        imgN.data[idx + 1] = Math.min(255, Math.max(0, 128 + Math.round(Math.cos(y * 0.72) * 26)));
        imgN.data[idx + 2] = 228;
        imgN.data[idx + 3] = 255;
      }
    }
    ctxA.putImageData(imgA, 0, 0);
    ctxN.putImageData(imgN, 0, 0);
    empty.knitAlbedo = finalizeTexture(kA[0], 2, 2, true);
    empty.knitNormal = finalizeTexture(kN[0], 2, 2, false);
  }

  // 3. Pebbled worn leather (albedo, roughness, normal)
  const lA = makeCanvas(128);
  const lR = makeCanvas(128);
  const lN = makeCanvas(128);
  if (lA && lR && lN) {
    const [, ctxA] = lA;
    const [, ctxR] = lR;
    const [, ctxN] = lN;
    const imgA = ctxA.createImageData(128, 128);
    const imgR = ctxR.createImageData(128, 128);
    const imgN = ctxN.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const phase = hash2d(Math.floor(x / 6), Math.floor(y / 6), 3) * 4.0;
        const pebble = Math.sin(x * 0.72 + phase) * Math.cos(y * 0.68);
        const scuff = hash2d(x, y, 29) > 0.96 ? 18 : 0;
        const lum = Math.min(255, Math.max(145, Math.round(214 + pebble * 18 + scuff)));
        const idx = (y * 128 + x) * 4;
        imgA.data[idx] = lum;
        imgA.data[idx + 1] = Math.round(lum * 0.96);
        imgA.data[idx + 2] = Math.round(lum * 0.92);
        imgA.data[idx + 3] = 255;

        const rVal = Math.min(232, Math.max(88, Math.round(142 - pebble * 28 - scuff * 1.4)));
        imgR.data[idx] = rVal;
        imgR.data[idx + 1] = rVal;
        imgR.data[idx + 2] = rVal;
        imgR.data[idx + 3] = 255;

        imgN.data[idx] = Math.min(255, Math.max(0, 128 + Math.round(Math.cos(x * 0.72 + phase) * 28)));
        imgN.data[idx + 1] = Math.min(255, Math.max(0, 128 + Math.round(-Math.sin(y * 0.68) * 24)));
        imgN.data[idx + 2] = 236;
        imgN.data[idx + 3] = 255;
      }
    }
    ctxA.putImageData(imgA, 0, 0);
    ctxR.putImageData(imgR, 0, 0);
    ctxN.putImageData(imgN, 0, 0);
    empty.leatherAlbedo = finalizeTexture(lA[0], 1, 1, true);
    empty.leatherRoughness = finalizeTexture(lR[0], 1, 1, false);
    empty.leatherNormal = finalizeTexture(lN[0], 1, 1, false);
  }

  // 4. Directional hair strand roughness + normal map (soft organic highlight flow)
  const hR = makeCanvas(128);
  const hN = makeCanvas(128);
  if (hR && hN) {
    const [, ctxR] = hR;
    const [, ctxN] = hN;
    const imgR = ctxR.createImageData(128, 128);
    const imgN = ctxN.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const strandPhase = x * 1.45 + hash2d(Math.floor(x / 3), 0, 7) * 5.0;
        const strand = Math.sin(strandPhase);
        const v = Math.min(244, Math.max(126, Math.round(184 + strand * 32)));
        const idx = (y * 128 + x) * 4;
        imgR.data[idx] = v;
        imgR.data[idx + 1] = v;
        imgR.data[idx + 2] = v;
        imgR.data[idx + 3] = 255;

        imgN.data[idx] = Math.min(255, Math.max(0, 128 + Math.round(Math.cos(strandPhase) * 40)));
        imgN.data[idx + 1] = 128;
        imgN.data[idx + 2] = 232;
        imgN.data[idx + 3] = 255;
      }
    }
    ctxR.putImageData(imgR, 0, 0);
    ctxN.putImageData(imgN, 0, 0);
    empty.hairRoughness = finalizeTexture(hR[0], 3, 1, false);
    empty.hairNormal = finalizeTexture(hN[0], 3, 1, false);
  }

  // 5. Fine skin pore roughness + whisper-subtle normal map (zero plastic hotspots)
  const sR = makeCanvas(128);
  const sN = makeCanvas(128);
  if (sR && sN) {
    const [, ctxR] = sR;
    const [, ctxN] = sN;
    const imgR = ctxR.createImageData(128, 128);
    const imgN = ctxN.createImageData(128, 128);
    for (let y = 0; y < 128; y++) {
      for (let x = 0; x < 128; x++) {
        const pore = (hash2d(x, y, 51) - 0.5) * 14;
        const macro = Math.sin(x * 0.25) * Math.cos(y * 0.22) * 8;
        const v = Math.min(212, Math.max(146, Math.round(176 + pore + macro)));
        const idx = (y * 128 + x) * 4;
        imgR.data[idx] = v;
        imgR.data[idx + 1] = v;
        imgR.data[idx + 2] = v;
        imgR.data[idx + 3] = 255;

        imgN.data[idx] = Math.min(255, Math.max(0, 128 + Math.round((hash2d(x, y, 71) - 0.5) * 10)));
        imgN.data[idx + 1] = Math.min(255, Math.max(0, 128 + Math.round((hash2d(x, y, 83) - 0.5) * 10)));
        imgN.data[idx + 2] = 250;
        imgN.data[idx + 3] = 255;
      }
    }
    ctxR.putImageData(imgR, 0, 0);
    ctxN.putImageData(imgN, 0, 0);
    empty.skinRoughness = finalizeTexture(sR[0], 2, 2, false);
    empty.skinNormal = finalizeTexture(sN[0], 2, 2, false);
  }

  // 5b. Subtle facial tonal albedo map (warm blush zones, cool undereye/temple shading)
  const sA = makeCanvas(128);
  if (sA) {
    const [canvas, ctx] = sA;
    ctx.fillStyle = '#f2ece8';
    ctx.fillRect(0, 0, 128, 128);
    // Warm subtle blush across mid-face cheeks & nose band
    const cheekL = ctx.createRadialGradient(44, 68, 2, 44, 68, 22);
    cheekL.addColorStop(0, 'rgba(220, 165, 148, 0.36)');
    cheekL.addColorStop(1, 'rgba(242, 236, 232, 0)');
    ctx.fillStyle = cheekL;
    ctx.fillRect(0, 0, 128, 128);
    const cheekR = ctx.createRadialGradient(84, 68, 2, 84, 68, 22);
    cheekR.addColorStop(0, 'rgba(220, 165, 148, 0.36)');
    cheekR.addColorStop(1, 'rgba(242, 236, 232, 0)');
    ctx.fillStyle = cheekR;
    ctx.fillRect(0, 0, 128, 128);
    // Cooler muted tone along temples & lower orbital shadows
    const eyeBand = ctx.createLinearGradient(0, 42, 0, 62);
    eyeBand.addColorStop(0, 'rgba(182, 176, 186, 0.0)');
    eyeBand.addColorStop(0.5, 'rgba(168, 160, 170, 0.22)');
    eyeBand.addColorStop(1, 'rgba(182, 176, 186, 0.0)');
    ctx.fillStyle = eyeBand;
    ctx.fillRect(0, 38, 128, 28);
    // Subtle chin/jaw shading floor
    const jawShade = ctx.createLinearGradient(0, 88, 0, 128);
    jawShade.addColorStop(0, 'rgba(195, 182, 176, 0.0)');
    jawShade.addColorStop(1, 'rgba(176, 162, 156, 0.28)');
    ctx.fillStyle = jawShade;
    ctx.fillRect(0, 88, 128, 40);
    empty.skinAlbedo = finalizeTexture(canvas, 1, 1, true);
  }

  // 6. Stylized human radial iris texture (limbal ring, radial fibers, centered pupil)
  const iris = makeCanvas(64);
  if (iris) {
    const [canvas, ctx] = iris;
    const cx = 32;
    const cy = 32;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 31);
    grad.addColorStop(0.0, '#07090b');
    grad.addColorStop(0.32, '#0a0d11');
    grad.addColorStop(0.36, '#b8b8b8');
    grad.addColorStop(0.72, '#efefef');
    grad.addColorStop(0.88, '#555555');
    grad.addColorStop(1.0, '#222222');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);

    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 11, cy + Math.sin(a) * 11);
      ctx.lineTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26);
      ctx.stroke();
    }
    empty.irisTexture = finalizeTexture(canvas, 1, 1, true);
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
 * Builds Cinematic Stylized Realism PBR materials for mid-poly characters
 * standing inside Low-Poly Temporal Noir environments:
 * - `flatShading: false` across skin, hair, eyes, clothing, and leather so sculpted curves read smoothly
 *   contrasted against the faceted low-poly world!
 * - Subtle sheen & subsurface-inspired warm undertone floor lift on skin (zero plastic gloss, zero muddy shadows)
 * - Radial fiber iris texture & wet corneal clearcoat on eyes
 * - Quality tiers (`performance` / `balanced` / `cinematic`) scaling maps, normal strength & physical sheen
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
  const isCinematic = quality === 'cinematic';

  const tex = useMaps ? getSharedCharacterTextures() : null;
  const materialsToDispose: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };

  const coatColor = new THREE.Color(spec.coatHex);
  const accentColor = new THREE.Color(spec.coatHex).multiplyScalar(0.74);
  const sheenColor = new THREE.Color(spec.coatSheenHex);

  const fabric = spec.fabricType ?? 'wool';
  const fabricCfg = (() => {
    switch (fabric) {
      case 'cotton':
        return { rough: 0.93, sheen: 0.24, sheenRough: 0.88, normalScale: 0.16, clearcoat: 0 };
      case 'waxed_cotton':
        return { rough: 0.78, sheen: 0.22, sheenRough: 0.68, normalScale: 0.22, clearcoat: 0.05 };
      case 'nylon_parka':
        return { rough: 0.72, sheen: 0.28, sheenRough: 0.62, normalScale: 0.18, clearcoat: 0.06 };
      case 'leather_apron':
        return { rough: 0.76, sheen: 0.18, sheenRough: 0.72, normalScale: 0.3, clearcoat: 0.02 };
      case 'spectral':
        return { rough: 0.62, sheen: 0.0, sheenRough: 0.7, normalScale: 0.14, clearcoat: 0 };
      case 'wool':
      default:
        return {
          rough: Math.max(0.86, 0.94 - spec.garmentWear * 0.14),
          sheen: 0.42,
          sheenRough: 0.78,
          normalScale: isCinematic ? 0.32 : 0.26,
          clearcoat: spec.garmentWear >= 0.42 ? 0.04 : 0,
        };
    }
  })();
  const wetRough = fabricCfg.rough;

  const coatMat = track(
    new THREE.MeshPhysicalMaterial({
      name: fabric === 'wool' ? 'coat_wool' : `coat_${fabric}`,
      color: coatColor,
      map: tex?.woolAlbedo ?? null,
      roughnessMap: tex?.woolRoughness ?? null,
      normalMap: useNormals ? (tex?.woolNormal ?? null) : null,
      normalScale: new THREE.Vector2(fabricCfg.normalScale, fabricCfg.normalScale),
      roughness: wetRough,
      metalness: fabric === 'nylon_parka' ? 0.04 : 0.0,
      sheen: useSheen ? fabricCfg.sheen : 0,
      sheenRoughness: fabricCfg.sheenRough,
      sheenColor,
      // Eliminate plastic vinyl clearcoat on wool coats; whisper damp tint only on heavy wet wear / waxed cotton / parka
      clearcoat: useSheen ? fabricCfg.clearcoat : 0,
      clearcoatRoughness: fabric === 'waxed_cotton' || fabric === 'nylon_parka' ? 0.64 : 0.76,
      envMapIntensity: isEcho ? 1.2 : fabric === 'nylon_parka' ? 0.78 : 0.65,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.74 : 1,
      emissive: isEcho ? 0x266c73 : 0x000000,
      emissiveIntensity: isEcho ? 0.36 : 0,
    })
  );

  const coatAccentMat = track(
    new THREE.MeshPhysicalMaterial({
      name: 'coat_accent',
      color: accentColor,
      map: tex?.woolAlbedo ?? null,
      roughnessMap: tex?.woolRoughness ?? null,
      normalMap: useNormals ? (tex?.woolNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: Math.max(0.86, wetRough),
      metalness: 0.0,
      sheen: useSheen ? 0.28 : 0,
      sheenRoughness: 0.84,
      sheenColor,
      envMapIntensity: isEcho ? 1.15 : 0.6,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.7 : 1,
      emissive: isEcho ? 0x1a4f54 : 0x000000,
      emissiveIntensity: isEcho ? 0.25 : 0,
    })
  );

  const trousersMat = track(
    new THREE.MeshStandardMaterial({
      name: 'trousers_wool',
      color: spec.trousersHex,
      map: tex?.woolAlbedo ?? null,
      roughnessMap: tex?.woolRoughness ?? null,
      roughness: 0.92,
      metalness: 0.0,
      envMapIntensity: 0.58,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.72 : 1,
    })
  );

  const isShirtSleeve = spec.id === 'emil';
  const sleeveMat = track(
    new THREE.MeshPhysicalMaterial({
      name: 'sleeve_wool',
      color: spec.sleeveHex,
      map: tex?.woolAlbedo ?? null,
      roughnessMap: tex?.woolRoughness ?? null,
      normalMap: useNormals ? (tex?.woolNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughness: isShirtSleeve ? 0.9 : wetRough,
      metalness: 0.0,
      sheen: useSheen ? (isShirtSleeve ? 0.22 : 0.34) : 0,
      sheenRoughness: 0.82,
      sheenColor: isShirtSleeve ? new THREE.Color(0xcabfa8) : sheenColor,
      envMapIntensity: isEcho ? 1.15 : 0.65,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.74 : 1,
      emissive: isEcho ? 0x266c73 : 0x000000,
      emissiveIntensity: isEcho ? 0.32 : 0,
    })
  );

  const scarfBase = new THREE.Color(spec.scarfHex);
  const scarfMat = track(
    new THREE.MeshPhysicalMaterial({
      name: 'scarf_knit',
      color: scarfBase,
      map: tex?.knitAlbedo ?? null,
      normalMap: useNormals ? (tex?.knitNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughness: 0.94,
      metalness: 0.0,
      sheen: useSheen ? 0.48 : 0,
      sheenRoughness: 0.78,
      sheenColor: scarfBase.clone().lerp(new THREE.Color(0xffffff), 0.28),
      envMapIntensity: 0.56,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.76 : 1,
    })
  );

  const hairTex = spec.face.hairTexture ?? 'straight';
  const hairBase = new THREE.Color(spec.hairHex);
  if (hairTex === 'graying') {
    hairBase.lerp(new THREE.Color(0x8e959e), 0.24);
  }
  const hairMat = track(
    new THREE.MeshPhysicalMaterial({
      name: 'hair',
      color: hairBase,
      roughnessMap: tex?.hairRoughness ?? null,
      normalMap: useNormals ? (tex?.hairNormal ?? null) : null,
      normalScale: new THREE.Vector2(hairTex === 'coarse' || hairTex === 'curly' ? 0.42 : 0.3, 0.08),
      roughness: hairTex === 'coarse' ? 0.84 : hairTex === 'graying' ? 0.68 : 0.72,
      metalness: 0.02,
      sheen: useSheen ? (hairTex === 'graying' ? 0.44 : 0.32) : 0,
      sheenRoughness: hairTex === 'graying' ? 0.48 : 0.56,
      sheenColor: hairBase.clone().lerp(new THREE.Color(hairTex === 'graying' ? 0xdbe2ea : 0xe6dec8), 0.36),
      envMapIntensity: 0.62,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.84 : 1,
    })
  );

  // Calibrated matte stylized skin: natural tonal variation + restrained age tone & subsurface warmth (zero plastic gloss)
  const ageTone = spec.face.skinAgeTone ?? 0.25;
  const skinColor = new THREE.Color(spec.skinHex);
  const skinShadowColor = new THREE.Color(spec.skinHex).lerp(
    new THREE.Color(spec.skinUndertoneHex),
    0.4 + ageTone * 0.14
  );

  const skinMat = track(
    new THREE.MeshPhysicalMaterial({
      name: 'skin',
      color: skinColor,
      map: tex?.skinAlbedo ?? null,
      roughnessMap: tex?.skinRoughness ?? null,
      normalMap: isCinematic ? (tex?.skinNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.08 + ageTone * 0.06, 0.08 + ageTone * 0.06),
      roughness: Math.min(0.84, 0.75 + ageTone * 0.05),
      metalness: 0.0,
      sheen: useSheen && isCinematic ? 0.14 : 0,
      sheenRoughness: 0.76,
      sheenColor: new THREE.Color(spec.skinUndertoneHex).lerp(new THREE.Color(0xffdfd2), 0.3),
      envMapIntensity: isEcho ? 1.1 : 0.62,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.88 : 1,
      emissive: isEcho ? 0x2f6c74 : new THREE.Color(spec.skinUndertoneHex).multiplyScalar(0.12),
      emissiveIntensity: isEcho ? 0.24 : 0.04,
    })
  );

  const skinShadowMat = track(
    new THREE.MeshStandardMaterial({
      name: 'skin_shadow',
      color: skinShadowColor,
      roughness: 0.8,
      metalness: 0.0,
      envMapIntensity: 0.56,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.86 : 1,
      emissive: isEcho ? 0x1e4e54 : new THREE.Color(spec.skinUndertoneHex).multiplyScalar(0.08),
      emissiveIntensity: isEcho ? 0.18 : 0.04,
    })
  );

  const eyelidMat = track(
    new THREE.MeshStandardMaterial({
      name: 'eyelid',
      color: skinShadowColor.clone().lerp(skinColor, 0.3),
      roughness: 0.76,
      metalness: 0.0,
      envMapIntensity: 0.58,
      flatShading: false,
    })
  );

  const lipMat = track(
    new THREE.MeshStandardMaterial({
      name: 'lip',
      color: new THREE.Color(spec.lipHex).multiplyScalar(0.84),
      roughness: 0.64,
      metalness: 0.0,
      envMapIntensity: 0.6,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.82 : 1,
    })
  );

  const mouthCreaseMat = track(
    new THREE.MeshStandardMaterial({
      name: 'mouth_crease',
      color: new THREE.Color(spec.lipHex).multiplyScalar(0.28),
      roughness: 0.9,
      metalness: 0.0,
      flatShading: false,
      transparent: isEcho,
      opacity: isEcho ? 0.72 : 0.95,
    })
  );

  const facialHairMat = track(
    new THREE.MeshStandardMaterial({
      name: 'facial_hair',
      color:
        spec.face.facialHair === 'stubble' || spec.face.facialHair === 'weathered_stubble'
          ? skinShadowColor.clone().lerp(hairBase, spec.face.facialHair === 'weathered_stubble' ? 0.48 : 0.34)
          : hairBase.clone(),
      roughness: 0.9,
      metalness: 0.0,
      flatShading: false,
      transparent: spec.face.facialHair === 'stubble' || spec.face.facialHair === 'weathered_stubble',
      opacity:
        spec.face.facialHair === 'stubble'
          ? 0.48
          : spec.face.facialHair === 'weathered_stubble'
          ? 0.62
          : 1,
    })
  );

  const leatherMat = track(
    new THREE.MeshStandardMaterial({
      name: 'leather',
      color: spec.leatherHex,
      map: tex?.leatherAlbedo ?? null,
      roughnessMap: tex?.leatherRoughness ?? null,
      normalMap: useNormals ? (tex?.leatherNormal ?? null) : null,
      normalScale: new THREE.Vector2(0.26, 0.26),
      roughness: 0.6,
      metalness: 0.04,
      envMapIntensity: 0.82,
      flatShading: false,
    })
  );

  const soleMat = track(
    new THREE.MeshStandardMaterial({
      name: 'sole',
      color: spec.bootSoleHex,
      roughness: 0.88,
      metalness: 0.04,
      envMapIntensity: 0.55,
      flatShading: false,
    })
  );

  const scleraMat = track(
    new THREE.MeshPhysicalMaterial({
      name: 'sclera',
      color: spec.eyeScleraHex,
      roughness: 0.12,
      metalness: 0.0,
      clearcoat: isEcho ? 0.6 : 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.45,
      emissive: isEcho ? 0x55d5de : 0x2a2620,
      emissiveIntensity: isEcho ? 0.52 : 0.24,
      flatShading: false,
    })
  );

  const irisMat = track(
    new THREE.MeshPhysicalMaterial({
      name: 'iris',
      color: spec.eyeIrisHex,
      map: tex?.irisTexture ?? null,
      roughness: 0.1,
      metalness: 0.08,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.7,
      flatShading: false,
    })
  );

  const catchlightMat = track(
    new THREE.MeshBasicMaterial({
      name: 'catchlight',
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
    mouthCreaseMat,
    facialHairMat,
    materialsToDispose,
  };
}
