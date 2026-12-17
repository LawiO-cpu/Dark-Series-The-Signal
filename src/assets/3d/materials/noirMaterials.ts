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
  fabricCoat: THREE.MeshStandardMaterial;
  fabricScarf: THREE.MeshStandardMaterial;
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

function generateBrickMaps(
  seed: number,
  era: YearKey,
  anisotropy: number
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const rand = createSeededRng(seed);
  const [cCol, ctxCol] = makeCanvas(256, 256);
  const [cRgh, ctxRgh] = makeCanvas(256, 256);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);

  // Mortar base
  const mortarCol = era === 1920 ? '#2b221a' : era === 2019 ? '#222831' : '#2a2a2d';
  ctxCol.fillStyle = mortarCol;
  ctxCol.fillRect(0, 0, 256, 256);
  ctxRgh.fillStyle = 'rgb(230,230,230)';
  ctxRgh.fillRect(0, 0, 256, 256);
  ctxBmp.fillStyle = 'rgb(75,75,75)';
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

      ctxBmp.fillStyle = `rgb(${165 + Math.round(rand() * 40)},${165 + Math.round(rand() * 40)},${165 + Math.round(rand() * 40)})`;
      ctxBmp.fillRect(x, y, w, h);
    }
  }

  return {
    map: toTex(cCol, { srgb: true, repeatX: 3, repeatY: 2, anisotropy }),
    roughnessMap: toTex(cRgh, { srgb: false, repeatX: 3, repeatY: 2, anisotropy }),
    bumpMap: toTex(cBmp, { srgb: false, repeatX: 3, repeatY: 2, anisotropy }),
  };
}

function generateTileMaps(
  seed: number,
  era: YearKey,
  anisotropy: number
): { map: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const rand = createSeededRng(seed);
  const [cCol, ctxCol] = makeCanvas(256, 256);
  const [cRgh, ctxRgh] = makeCanvas(256, 256);
  const [cBmp, ctxBmp] = makeCanvas(256, 256);

  ctxCol.fillStyle = '#0e131a';
  ctxCol.fillRect(0, 0, 256, 256);
  ctxRgh.fillStyle = 'rgb(190,190,190)';
  ctxRgh.fillRect(0, 0, 256, 256);
  ctxBmp.fillStyle = 'rgb(88,88,88)';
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

      const rg = dark ? 72 : 108;
      ctxRgh.fillStyle = `rgb(${rg},${rg},${rg})`;
      ctxRgh.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);

      ctxBmp.fillStyle = 'rgb(168,168,168)';
      ctxBmp.fillRect(c * size + 2, r * size + 2, size - 4, size - 4);
    }
  }

  return {
    map: toTex(cCol, { srgb: true, repeatX: 5, repeatY: 2, anisotropy }),
    roughnessMap: toTex(cRgh, { srgb: false, repeatX: 5, repeatY: 2, anisotropy }),
    bumpMap: toTex(cBmp, { srgb: false, repeatX: 5, repeatY: 2, anisotropy }),
  };
}

/**
 * Generates shared procedural PBR materials for Low-Poly Temporal Noir with
 * era-calibrated colors, specular/roughness variation, and clean resource disposal.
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

  // Era-calibrated concrete base
  const concBase: [number, number, number] =
    era === 1920 ? [62, 54, 46] : era === 1953 ? [52, 66, 68] : era === 2019 ? [54, 62, 74] : [58, 66, 74];
  const concDark: [number, number, number] =
    era === 1920 ? [34, 28, 22] : era === 1953 ? [28, 38, 40] : [32, 37, 44];
  const concLight: [number, number, number] =
    era === 1920 ? [92, 82, 68] : era === 1953 ? [84, 102, 102] : [92, 102, 112];

  const concreteMaps = trackMaps(
    generateSpeckledMaps(202 + era, concBase, concDark, concLight, 540, 0.84, 0.14, false, maxAnisotropy, [2, 2])
  );
  const weatheredConcrete = trackMat(
    new THREE.MeshStandardMaterial({
      map: concreteMaps.map,
      roughnessMap: concreteMaps.roughnessMap,
      bumpMap: concreteMaps.bumpMap,
      bumpScale: 0.032,
      roughness: era === 2019 ? 0.78 : 0.86,
      metalness: era === 2019 ? 0.08 : 0.05,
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

  const steelTint: [number, number, number] =
    era === 1920 ? [46, 44, 42] : era === 1953 ? [44, 58, 62] : era === 2019 ? [54, 66, 82] : [48, 58, 70];
  const darkSteelMaps = trackMaps(
    generateSpeckledMaps(404 + era, steelTint, [24, 30, 38], [86, 98, 112], 320, 0.42, 0.18, true, maxAnisotropy, [2, 1])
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

  const warmTimberMaps = trackMaps(
    generateSpeckledMaps(555 + era, [82, 56, 38], [46, 30, 18], [118, 82, 54], 320, 0.68, 0.14, true, maxAnisotropy, [2, 2])
  );
  const warmTimber = trackMat(
    new THREE.MeshStandardMaterial({
      map: warmTimberMaps.map,
      roughnessMap: warmTimberMaps.roughnessMap,
      bumpMap: warmTimberMaps.bumpMap,
      bumpScale: 0.025,
      roughness: era === 2019 ? 0.62 : 0.72,
      metalness: 0.06,
      flatShading: true,
    })
  );

  const brickMaps = trackMaps(generateBrickMaps(615 + era, era, maxAnisotropy));
  const brick = trackMat(
    new THREE.MeshStandardMaterial({
      map: brickMaps.map,
      roughnessMap: brickMaps.roughnessMap,
      bumpMap: brickMaps.bumpMap,
      bumpScale: 0.042,
      roughness: 0.86,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const paperMaps = trackMaps(
    generateSpeckledMaps(675 + era, [216, 202, 174], [182, 166, 138], [238, 228, 205], 240, 0.92, 0.06, false, maxAnisotropy, [1, 1])
  );
  const paper = trackMat(
    new THREE.MeshStandardMaterial({
      map: paperMaps.map,
      roughnessMap: paperMaps.roughnessMap,
      roughness: 0.92,
      metalness: 0.01,
      flatShading: true,
    })
  );

  const tileMaps = trackMaps(generateTileMaps(735 + era, era, maxAnisotropy));
  const ceramicTile = trackMat(
    new THREE.MeshStandardMaterial({
      map: tileMaps.map,
      roughnessMap: tileMaps.roughnessMap,
      bumpMap: tileMaps.bumpMap,
      bumpScale: 0.016,
      roughness: 0.36,
      metalness: 0.14,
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
      color: era === 1920 ? 0x1a261e : 0x122624,
      roughness: 0.82,
      metalness: 0.04,
      flatShading: true,
    })
  );

  const pineFoliageMid = trackMat(
    new THREE.MeshStandardMaterial({
      color: era === 1920 ? 0x243326 : 0x19332e,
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
      color: era === 1920 ? 0xa4b8b0 : era === 2019 ? 0x9ac4e2 : 0x7cb0c4,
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
      color: era === 1920 ? 0x261f18 : era === 1953 ? 0x1a282c : era === 2019 ? 0x1b2432 : 0x1b2938,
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
      color: era === 1920 ? 0x2a1c14 : 0x1f1916,
      roughness: 0.52,
      metalness: 0.12,
      flatShading: true,
    })
  );

  const analogueElectronics = trackMat(
    new THREE.MeshStandardMaterial({
      color: era === 1953 ? 0x222d2e : era === 2019 ? 0x1b222c : 0x1c242e,
      roughness: 0.44,
      metalness: 0.54,
      flatShading: true,
    })
  );

  const brass = trackMat(
    new THREE.MeshStandardMaterial({
      color: era === 1920 ? 0xe0a44a : 0xd99b43,
      roughness: 0.3,
      metalness: 0.88,
      flatShading: true,
    })
  );

  const copperWire = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb86b3a,
      roughness: 0.28,
      metalness: 0.86,
      flatShading: true,
    })
  );

  const puddleWater = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: era === 1920 ? 0x1a1612 : 0x142633,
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
      color: era === 2019 ? 0xcce4ff : 0xffe4a3,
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
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0.7,
      flatShading: true,
      transparent: true,
      opacity: 0.86,
    })
  );

  // Restrained violet temporal interference material for Null Room / Fractures / Bulkhead seams
  const temporalCorruption = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7f66b8,
      emissive: 0x9b7ee0,
      emissiveIntensity: 0.72,
      roughness: 0.18,
      metalness: 0.78,
      flatShading: true,
      transparent: true,
      opacity: 0.84,
    })
  );

  const eraAccent = trackMat(
    new THREE.MeshStandardMaterial({
      color: era === 1953 ? 0x70c7c4 : era === 2019 ? 0x7cb5d9 : 0xeab867,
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
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
