import * as THREE from 'three';
import type { YearKey } from '../../../types/game';
import { createSeededRng } from '../../atmosphere/painterlyBackdrops';

export interface NoirMaterialLibrary {
  wetAsphalt: THREE.MeshStandardMaterial;
  weatheredConcrete: THREE.MeshStandardMaterial;
  rustedMetal: THREE.MeshStandardMaterial;
  paintedSteelDark: THREE.MeshStandardMaterial;
  paintedSteelCruiser: THREE.MeshStandardMaterial;
  paintedSteelBike: THREE.MeshStandardMaterial;
  oldTimber: THREE.MeshStandardMaterial;
  pineBark: THREE.MeshStandardMaterial;
  pineFoliageDark: THREE.MeshStandardMaterial;
  pineFoliageMid: THREE.MeshStandardMaterial;
  gravel: THREE.MeshStandardMaterial;
  mud: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  fabricCoat: THREE.MeshStandardMaterial;
  fabricScarf: THREE.MeshStandardMaterial;
  leather: THREE.MeshStandardMaterial;
  analogueElectronics: THREE.MeshStandardMaterial;
  brass: THREE.MeshStandardMaterial;
  puddleWater: THREE.MeshPhysicalMaterial;
  skinNoir: THREE.MeshStandardMaterial;
  sodiumBulb: THREE.MeshBasicMaterial;
  headlightGlow: THREE.MeshBasicMaterial;
  radioCyanGlow: THREE.MeshBasicMaterial;
  anomalyShard: THREE.MeshStandardMaterial;
  eraAccent: THREE.MeshStandardMaterial;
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
  repeat: [number, number] = [2, 2]
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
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
    for (let i = 0; i < 64; i++) {
      const x = rand() * 256;
      const w = 1 + rand() * 3.5;
      const isDark = rand() > 0.45;
      ctxCol.fillStyle = isDark
        ? `rgba(${darkRgb[0]},${darkRgb[1]},${darkRgb[2]},0.36)`
        : `rgba(${lightRgb[0]},${lightRgb[1]},${lightRgb[2]},0.22)`;
      ctxCol.fillRect(x, 0, w, 256);

      const gR = Math.max(20, Math.min(245, Math.round((roughBase + (isDark ? roughDelta : -roughDelta * 0.6)) * 255)));
      ctxRgh.fillStyle = `rgba(${gR},${gR},${gR},0.4)`;
      ctxRgh.fillRect(x, 0, w, 256);

      const gB = isDark ? 92 : 164;
      ctxBmp.fillStyle = `rgba(${gB},${gB},${gB},0.42)`;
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

    const bVal = pick > 0.58 ? 175 : 85;
    ctxBmp.fillStyle = `rgba(${bVal},${bVal},${bVal},0.35)`;
    ctxBmp.beginPath();
    ctxBmp.arc(x, y, r, 0, Math.PI * 2);
    ctxBmp.fill();
  }

  return {
    map: toTex(cCol, { srgb: true, repeatX: repeat[0], repeatY: repeat[1], anisotropy }),
    roughnessMap: toTex(cRgh, { srgb: false, repeatX: repeat[0], repeatY: repeat[1], anisotropy }),
    bumpMap: toTex(cBmp, { srgb: false, repeatX: repeat[0], repeatY: repeat[1], anisotropy }),
  };
}

/**
 * Generates shared procedural PBR materials for Low-Poly Temporal Noir with
 * controlled specular/roughness variation and clean resource disposal.
 */
export function createNoirMaterialLibrary(
  era: YearKey = 1986,
  maxAnisotropy = 4
): NoirMaterialLibrary {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackMaps = (maps: { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture }) => {
    textures.push(maps.map, maps.roughnessMap, maps.bumpMap);
    return maps;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Wet Asphalt: dappled dark sheen where rain pools meet coarse stone aggregate
  const asphaltMaps = trackMaps(
    generateSpeckledMaps(101, [20, 26, 34], [8, 11, 15], [42, 52, 64], 900, 0.42, 0.28, false, maxAnisotropy, [6, 2])
  );
  const wetAsphalt = trackMat(
    new THREE.MeshStandardMaterial({
      map: asphaltMaps.map,
      roughnessMap: asphaltMaps.roughnessMap,
      bumpMap: asphaltMaps.bumpMap,
      bumpScale: 0.028,
      roughness: 0.48,
      metalness: 0.14,
      flatShading: true,
    })
  );

  const concreteMaps = trackMaps(
    generateSpeckledMaps(202, [58, 66, 74], [32, 37, 42], [92, 102, 110], 540, 0.84, 0.14, false, maxAnisotropy, [2, 2])
  );
  const weatheredConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteMaps.map,
      roughnessMap: concreteMaps.roughnessMap,
      bumpMap: concreteMaps.bumpMap,
      bumpScale: 0.032,
      roughness: 0.86,
      metalness: 0.05,
      flatShading: true,
    })
  );

  const rustMaps = trackMaps(
    generateSpeckledMaps(303, [76, 52, 42], [38, 24, 20], [116, 72, 44], 620, 0.72, 0.22, true, maxAnisotropy, [2, 1])
  );
  const rustedMetal = trackMat(
    new THREE.MeshStandardMaterial({
      map: rustMaps.map,
      roughnessMap: rustMaps.roughnessMap,
      bumpMap: rustMaps.bumpMap,
      bumpScale: 0.024,
      roughness: 0.68,
      metalness: 0.62,
      flatShading: true,
    })
  );

  const darkSteelMaps = trackMaps(
    generateSpeckledMaps(404, [48, 58, 70], [26, 33, 42], [86, 98, 112], 320, 0.42, 0.18, true, maxAnisotropy, [2, 1])
  );
  const paintedSteelDark = trackMat(
    new THREE.MeshStandardMaterial({
      map: darkSteelMaps.map,
      roughnessMap: darkSteelMaps.roughnessMap,
      roughness: 0.42,
      metalness: 0.66,
      flatShading: true,
    })
  );

  const paintedSteelCruiser = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a2636,
      roughness: 0.34,
      metalness: 0.52,
      flatShading: true,
    })
  );

  const paintedSteelBike = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b4d63,
      roughness: 0.36,
      metalness: 0.72,
      flatShading: true,
    })
  );

  const timberMaps = trackMaps(
    generateSpeckledMaps(505, [54, 38, 28], [26, 18, 12], [82, 58, 42], 360, 0.86, 0.12, true, maxAnisotropy, [1, 4])
  );
  const oldTimber = trackMat(
    new THREE.MeshStandardMaterial({
      map: timberMaps.map,
      roughnessMap: timberMaps.roughnessMap,
      bumpMap: timberMaps.bumpMap,
      bumpScale: 0.036,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const barkMaps = trackMaps(
    generateSpeckledMaps(606, [35, 28, 24], [15, 11, 9], [58, 46, 38], 520, 0.92, 0.08, true, maxAnisotropy, [1, 3])
  );
  const pineBark = trackMat(
    new THREE.MeshStandardMaterial({
      map: barkMaps.map,
      bumpMap: barkMaps.bumpMap,
      bumpScale: 0.045,
      roughness: 0.94,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const pineFoliageDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x122624,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const pineFoliageMid = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x19332e,
      roughness: 0.78,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const gravelMaps = trackMaps(
    generateSpeckledMaps(707, [48, 52, 56], [24, 27, 30], [78, 84, 88], 1100, 0.88, 0.12, false, maxAnisotropy, [5, 2])
  );
  const gravel = trackMat(
    new THREE.MeshStandardMaterial({
      map: gravelMaps.map,
      roughnessMap: gravelMaps.roughnessMap,
      bumpMap: gravelMaps.bumpMap,
      bumpScale: 0.038,
      roughness: 0.88,
      metalness: 0.06,
      flatShading: true,
    })
  );

  const mudMaps = trackMaps(
    generateSpeckledMaps(808, [30, 24, 19], [14, 11, 9], [52, 42, 32], 620, 0.56, 0.28, false, maxAnisotropy, [4, 2])
  );
  const mud = trackMat(
    new THREE.MeshStandardMaterial({
      map: mudMaps.map,
      roughnessMap: mudMaps.roughnessMap,
      bumpMap: mudMaps.bumpMap,
      bumpScale: 0.028,
      roughness: 0.58,
      metalness: 0.12,
      flatShading: true,
    })
  );

  const grassMaps = trackMaps(
    generateSpeckledMaps(909, [22, 39, 32], [10, 20, 16], [42, 66, 52], 820, 0.82, 0.14, true, maxAnisotropy, [4, 3])
  );
  const grass = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassMaps.map,
      roughnessMap: grassMaps.roughnessMap,
      roughness: 0.82,
      metalness: 0.03,
      flatShading: true,
    })
  );

  const glass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7cb0c4,
      roughness: 0.12,
      metalness: 0.1,
      transmission: 0.35,
      transparent: true,
      opacity: 0.68,
      clearcoat: 1.0,
      flatShading: true,
    })
  );

  const fabricCoat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1b2938,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const fabricScarf = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8f3430,
      roughness: 0.9,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const leather = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1f1916,
      roughness: 0.52,
      metalness: 0.12,
      flatShading: true,
    })
  );

  const analogueElectronics = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1c242e,
      roughness: 0.44,
      metalness: 0.54,
      flatShading: true,
    })
  );

  const brass = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99b43,
      roughness: 0.32,
      metalness: 0.88,
      flatShading: true,
    })
  );

  const puddleWater = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x142633,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.78,
    })
  );

  const skinNoir = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc29e86,
      roughness: 0.72,
      metalness: 0.02,
      flatShading: true,
    })
  );

  const sodiumBulb = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffe4a3,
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

  const anomalyHex = era === 1920 ? 0xeab867 : era === 2019 ? 0x8ab4f8 : 0x70d6d1;
  const anomalyShard = trackMat(
    new THREE.MeshStandardMaterial({
      color: anomalyHex,
      emissive: anomalyHex,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.7,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    })
  );

  const eraAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: era === 1953 ? 0x70c7c4 : 0xeab867,
      roughness: 0.42,
      metalness: 0.48,
      flatShading: true,
    })
  );

  return {
    wetAsphalt,
    weatheredConcrete,
    rustedMetal,
    paintedSteelDark,
    paintedSteelCruiser,
    paintedSteelBike,
    oldTimber,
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
    puddleWater,
    skinNoir,
    sodiumBulb,
    headlightGlow,
    radioCyanGlow,
    anomalyShard,
    eraAccent,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
