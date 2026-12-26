import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type {
  CharacterFacialBuild,
  CharacterHairStyleId,
  ResolvedCharacterArtSpec,
} from './characterArtBible';
import type { CharacterPbrMaterials } from '../materials/characterMaterials3D';
import { CHARACTER_MORPH_TARGET_NAMES } from './stylizedCharacterGeometry';

/**
 * Project HUMAN — Handcrafted Sculptural Noir (v4 Prototype Core)
 *
 * Character-independent, artist-directed procedural facial surface, fitted almond
 * eye & eyelid rig, UV-aligned painterly CanvasTexture suite, curved anatomical
 * brows, and layered sculptural ribbon hair architecture.
 *
 * Coordinate system matches `characterRig.ts` headGroup space:
 *   - Head pivot (neck-head junction) at y = 0.00
 *   - Skull center approximately y = 0.142
 *   - Face looks forward along +Z
 *   - Right side of character is -X (viewer's left in front view), left is +X
 */

function smooth01(e0: number, e1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

function gauss(x: number, cx: number, rx: number): number {
  const d = (x - cx) / rx;
  return Math.exp(-d * d);
}

function gauss2(x: number, y: number, cx: number, cy: number, rx: number, ry: number): number {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return Math.exp(-(dx * dx + dy * dy));
}

function gauss3(
  x: number,
  y: number,
  z: number,
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number
): number {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  const dz = (z - cz) / rz;
  return Math.exp(-(dx * dx + dy * dy + dz * dz));
}

function hash2(x: number, y: number): number {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise2D(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy);
}

function fbm2D(x: number, y: number): number {
  return (
    valueNoise2D(x, y) * 0.55 +
    valueNoise2D(x * 2.13 + 17.3, y * 2.07 + 9.1) * 0.3 +
    valueNoise2D(x * 4.31 + 3.7, y * 4.19 + 29.4) * 0.15
  );
}

export interface HandcraftedFaceLandmarks {
  headCenterY: number;
  headHeight: number;
  halfWidth: number;
  depthFront: number;
  depthBack: number;
  browY: number;
  eyeX: number;
  eyeY: number;
  eyeZ: number;
  socketDepth: number;
  noseRootY: number;
  noseTipY: number;
  noseBaseY: number;
  noseTipZ: number;
  noseHalfWidth: number;
  cheekY: number;
  cheekX: number;
  philtrumY: number;
  mouthY: number;
  mouthZ: number;
  mouthHalfWidth: number;
  chinY: number;
  chinZ: number;
  jawAngleY: number;
  jawHalfWidth: number;
  earX: number;
  earY: number;
  templeY: number;
  hairlineY: number;
  craniumTopY: number;
  neckBaseY: number;
  neckRadiusX: number;
  neckRadiusZ: number;
}

/**
 * Single authoritative anatomical landmark solver derived from any character's
 * parametric `CharacterFacialBuild`. Used simultaneously by the head surface,
 * eye/eyelid rig, lip tint, brows, ears, hair, eyewear, and painterly UV textures.
 */
export function computeHandcraftedHeadLandmarks(f: CharacterFacialBuild): HandcraftedFaceLandmarks {
  const faceW = f.faceWidth ?? 1.0;
  const jawW = f.jawWidth ?? 1.0;
  const jawH = f.jawHeight ?? 1.0;
  const cranW = f.craniumWidth ?? 1.0;
  const cranH = f.craniumHeight ?? 1.0;
  const noseLen = f.noseLength ?? 1.0;
  const noseW = f.noseWidth ?? 1.0;
  const noseProj = f.noseProjection ?? 1.0;
  const eyeSp = f.eyeSpacing ?? 1.0;
  const eyeDepth = f.eyeDepth ?? 1.0;
  const foreH = f.foreheadHeight ?? 1.0;
  const neckW = f.neckWidth ?? 1.0;

  // Slightly refined, mature sculpted proportions (narrower, taller, more angular than toy sphere)
  const halfWidth = 0.0815 * faceW * (0.94 + 0.06 * cranW);
  const headCenterY = 0.145;
  const craniumTopY = headCenterY + 0.118 * cranH * (0.96 + 0.04 * foreH);
  const chinY = 0.036 - (jawH - 1) * 0.011;
  const eyeY = 0.148;
  const eyeX = 0.0315 * eyeSp * (0.96 + 0.04 * faceW);
  const socketDepth = 0.0115 + (eyeDepth - 1) * 0.004;
  const browY = eyeY + 0.021;
  const noseRootY = eyeY + 0.005;
  const noseTipY = eyeY - 0.029 * noseLen;
  const noseBaseY = noseTipY - 0.008;
  const noseTipZ = 0.1235 + (noseProj - 1) * 0.009;
  const noseHalfWidth = 0.0145 * noseW * (f.nostrilFlare ?? 1.0);
  const mouthY = noseBaseY - 0.0215;
  const mouthHalfWidth = 0.0245 * (f.mouthWidth ?? 1.0);
  const chinZ = 0.097 + ((f.chinProjection ?? 1.0) - 1) * 0.009;
  const jawHalfWidth = halfWidth * (0.81 + (jawW - 1) * 0.18);
  const jawAngleY = mouthY - 0.004;

  // Approximate eyeball seat inside orbital socket so cornea rests cleanly beneath eyelids
  const eyeZ = 0.0875 - clamp((eyeDepth - 1) * 0.005, -0.003, 0.005);

  return {
    headCenterY,
    headHeight: craniumTopY - chinY,
    halfWidth,
    depthFront: 0.1055,
    depthBack: 0.107,
    browY,
    eyeX,
    eyeY,
    eyeZ,
    socketDepth,
    noseRootY,
    noseTipY,
    noseBaseY,
    noseTipZ,
    noseHalfWidth,
    cheekY: eyeY - 0.022,
    cheekX: halfWidth * 0.62,
    philtrumY: (noseBaseY + mouthY) * 0.5,
    mouthY,
    mouthZ: 0.1035,
    mouthHalfWidth,
    chinY,
    chinZ,
    jawAngleY,
    jawHalfWidth,
    earX: halfWidth * 1.04,
    earY: 0.132 + (f.earHeight ?? 0) * 0.011,
    templeY: browY + 0.016,
    hairlineY: eyeY + (f.hairlineHeight ?? 0.056) * foreH,
    craniumTopY,
    neckBaseY: 0.008,
    neckRadiusX: 0.0475 * neckW,
    neckRadiusZ: 0.051 * neckW,
  };
}

/**
 * Evaluates a single explicit anatomical vertex on the handcrafted head surface.
 *
 * Parameterization:
 *   - `theta`: angle around +Y in [-PI, PI], where `theta = 0` is straight forward (+Z),
 *     `theta = +PI/2` is character's left (+X), `theta = -PI/2` is character's right (-X),
 *     `theta = ±PI` is rear center (-Z).
 *   - `v`: normalized meridian from `0` (neck base inside collar) to `1` (crown apex).
 *
 * Front-facing UV mapping aligns directly to `(u = (theta + PI) / (2 * PI), v)`.
 */
export function sampleHandcraftedHeadVertex(
  theta: number,
  v: number,
  f: CharacterFacialBuild,
  out: THREE.Vector3,
  lm?: HandcraftedFaceLandmarks
): THREE.Vector3 {
  const L = lm ?? computeHandcraftedHeadLandmarks(f);
  const sinT = Math.sin(theta);
  const cosT = Math.cos(theta);
  const absT = Math.abs(theta);
  const frontMask = smooth01(-0.18, 0.92, cosT);
  const sideMask = Math.pow(Math.abs(sinT), 1.45);
  const backMask = smooth01(-0.08, 0.95, -cosT);
  const asym = (f.asymmetry ?? 0.35) * 0.0014;
  const cheekProm = f.cheekboneProminence ?? 1.08;
  const cheekFull = f.cheekFullness ?? 0.9;
  const jawAngle = f.jawAngle ?? 0.25;
  const templeW = f.templeWidth ?? 0.96;
  const ageDepth = f.ageWrinkleDepth ?? 0.35;
  const lipFull = f.lipFullness ?? 0.92;
  const bridgeCurve = f.noseBridgeCurve ?? 0.08;

  // Height mapping with concentrated front-face vertical density (more rings across eyes/nose/mouth)
  // v in [0..0.12]: neck column -> submental underside
  // v in [0.12..0.24]: chin & jawline underside
  // v in [0.24..0.78]: primary sculpted face (chin -> mouth -> nose -> eyes -> brow -> forehead)
  // v in [0.78..1.00]: parietal dome -> crown apex
  let y: number;
  if (v < 0.14) {
    y = lerp(L.neckBaseY, L.chinY - 0.006, v / 0.14);
  } else if (v < 0.78) {
    const tFace = (v - 0.14) / 0.64;
    y = lerp(L.chinY - 0.006, L.hairlineY + 0.012, tFace);
  } else {
    const tTop = (v - 0.78) / 0.22;
    const ease = Math.sin(tTop * Math.PI * 0.5);
    y = lerp(L.hairlineY + 0.012, L.craniumTopY, ease);
  }

  // Cranial oval width & depth envelope
  const neckBlend = smooth01(0.06, 0.19, v);
  const topCap = v > 0.78 ? Math.max(0, Math.cos(((v - 0.78) / 0.22) * Math.PI * 0.5)) : 1;
  // Slightly wider at parietal boss (above ears), tapered through jaw toward chin
  const yNorm = clamp((y - L.chinY) / (L.craniumTopY - L.chinY), 0, 1);

  // Horizontal width profile: crisp angular jaw -> zygomatic cheekbone -> subtly recessed temple -> full cranium
  let rx = L.halfWidth;
  if (y < L.chinY) {
    rx = L.neckRadiusX;
  } else if (y < L.jawAngleY) {
    const tj = smooth01(L.chinY, L.jawAngleY, y);
    const chinHW = 0.025 * (f.chinWidth ?? 0.94);
    rx = lerp(chinHW, L.jawHalfWidth * (0.94 + jawAngle * 0.06), Math.pow(tj, 0.62));
  } else if (y < L.cheekY) {
    const tc = smooth01(L.jawAngleY, L.cheekY, y);
    rx = lerp(L.jawHalfWidth, L.halfWidth * (0.985 + (cheekProm - 1) * 0.14), tc);
  } else if (y < L.templeY + 0.022) {
    const tt = smooth01(L.cheekY, L.templeY + 0.022, y);
    const templePinch = Math.sin(tt * Math.PI) * (0.048 + (1 - templeW) * 0.04);
    rx = L.halfWidth * (1.0 - templePinch);
  } else {
    rx = L.halfWidth * (1.0 + Math.sin(clamp((yNorm - 0.58) / 0.35, 0, 1) * Math.PI) * 0.04);
  }

  // Blend cleanly from slender neck cylinder into skull width across submental region
  rx = lerp(L.neckRadiusX, rx, smooth01(0.06, 0.24, v));
  if (v > 0.78) {
    rx *= Math.pow(topCap, 0.92);
  }

  // Front/back depth envelope
  let rzFront = L.depthFront;
  let rzBack = L.depthBack;
  if (y < L.chinY) {
    rzFront = L.neckRadiusZ * 0.96;
    rzBack = L.neckRadiusZ * 1.08;
  } else {
    // Submental under-jaw cleanly pulled forward into chin
    const subMental = smooth01(L.neckBaseY + 0.015, L.chinY + 0.012, y);
    rzFront = lerp(L.neckRadiusZ * 0.95, L.chinZ, subMental);
    // Slight occipital fullness at back of skull above nape
    const occipital = gauss(y, L.eyeY + 0.012, 0.062);
    rzBack = lerp(L.neckRadiusZ * 1.06, L.depthBack * (0.95 + occipital * 0.1), smooth01(0.08, 0.34, v));
    // Forehead gently slopes back above brow ridge
    const foreSlope = smooth01(L.browY + 0.008, L.craniumTopY - 0.02, y);
    rzFront -= foreSlope * 0.011;
    // Slight inward taper between nose base and mouth plane
    rzFront -= gauss(y, L.mouthY + 0.006, 0.018) * 0.0025;
  }
  if (v > 0.78) {
    rzFront *= Math.pow(topCap, 0.95);
    rzBack *= Math.pow(topCap, 0.95);
  }

  // Base ellipsoidal coordinates with slightly squared facial anterior planes (anti-balloon!)
  const squareFront = frontMask * (1 - smooth01(L.browY + 0.02, L.craniumTopY, y));
  const xPlane = sinT * rx * (1 + squareFront * Math.abs(sinT) * 0.045);
  let z =
    cosT >= 0
      ? cosT * rzFront
      : cosT * rzBack;
  let x = xPlane;

  // Angular jawline & gonion corner sculpting (clear human silhouette from 3/4 and profile)
  const jawHeightBand = gauss(y, L.jawAngleY + 0.004, 0.024) * smooth01(0.05, 0.25, y - L.neckBaseY);
  const gonionMask = jawHeightBand * gauss(absT, 1.02, 0.34);
  x += Math.sign(sinT || 1) * gonionMask * (0.0062 + jawAngle * 0.0055);
  z -= gonionMask * 0.0045;

  // Crisp chin pad & subtle chin cleft / mentolabial sulcus
  const chinPad = gauss2(theta, y, 0, L.chinY + 0.009, 0.26, 0.014) * frontMask;
  z += chinPad * 0.0075 * (f.chinProjection ?? 1.0);
  // Under-chin clean horizontal plane pulling back sharply to throat
  const throatTuck =
    gauss(y, L.chinY - 0.011, 0.016) *
    smooth01(0.1, 0.95, cosT) *
    (1 - smooth01(0.0, 0.14, y - L.chinY + 0.012));
  z -= throatTuck * 0.0135;
  // Soft sternocleidomastoid hint on neck sides
  const neckZone = (1 - neckBlend) * smooth01(0.01, 0.07, v);
  z -= neckZone * backMask * 0.003;
  x += Math.sign(sinT || 1) * neckZone * gauss(absT, 0.65, 0.28) * 0.0022;

  // Zygomatic cheekbones (distinct planar catch for side/key lighting)
  const cheekZoneL = gauss2(theta, y, 0.56, L.cheekY + 0.002, 0.26, 0.017) * frontMask;
  const cheekZoneR = gauss2(theta, y, -0.56, L.cheekY + 0.002, 0.26, 0.017) * frontMask;
  const cheekStrength = 0.0072 * cheekProm;
  z += (cheekZoneL + cheekZoneR) * cheekStrength;
  x += (cheekZoneL - cheekZoneR) * cheekStrength * 0.62;

  // Hollow sub-cheek buccal plane (lean mature noir character, never puffy doll cheeks!)
  const hollowScale = clamp(1.18 - cheekFull * 0.55, 0.35, 0.95);
  const buccalL = gauss2(theta, y, 0.68, L.mouthY + 0.007, 0.24, 0.022) * frontMask;
  const buccalR = gauss2(theta, y, -0.68, L.mouthY + 0.007, 0.24, 0.022) * frontMask;
  x -= (buccalL - buccalR) * 0.0046 * hollowScale;
  z -= (buccalL + buccalR) * 0.0038 * hollowScale;

  // Subtle temple planar flattening (prevents spherical balloon head)
  const templeFlat = gauss(y, L.templeY, 0.024) * gauss(absT, 0.88, 0.3) * sideMask;
  x -= Math.sign(sinT || 1) * templeFlat * (0.0048 + (1 - templeW) * 0.004);

  // Brow ridge / supraorbital bossing + glabella plane
  const browArch =
    gauss(y, L.browY + 0.001, 0.0105) *
    gauss(absT, 0.34, 0.26) *
    frontMask;
  const glabella = gauss2(theta, y, 0, L.browY - 0.003, 0.14, 0.01) * frontMask;
  z += browArch * 0.0078 + glabella * 0.0036;

  // Deep concave orbital eye sockets (seats eyeball naturally behind brow & cheekbone)
  const sockXTheta = Math.asin(clamp(L.eyeX / (L.halfWidth * 0.98), 0.15, 0.55));
  const sockL = gauss2(theta, y, sockXTheta, L.eyeY, 0.22, 0.0155) * frontMask;
  const sockR = gauss2(theta, y, -sockXTheta, L.eyeY, 0.22, 0.0155) * frontMask;
  z -= (sockL + sockR) * L.socketDepth;

  // Slight nasal-orbital medial recess right along inner corner (teardrop plane)
  const innerL = gauss2(theta, y, sockXTheta * 0.56, L.eyeY - 0.001, 0.095, 0.011) * frontMask;
  const innerR = gauss2(theta, y, -sockXTheta * 0.56, L.eyeY - 0.001, 0.095, 0.011) * frontMask;
  z -= (innerL + innerR) * 0.0048;

  // Subtle malar lower-lid shelf (under-eye plane catching soft rim light)
  const malarL = gauss2(theta, y, sockXTheta, L.eyeY - 0.016, 0.18, 0.0065) * frontMask;
  const malarR = gauss2(theta, y, -sockXTheta, L.eyeY - 0.016, 0.18, 0.0065) * frontMask;
  z += (malarL + malarR) * 0.0024;

  // INTEGRATED NOSE: nasal root -> bridge/dorsum -> defined tip -> alar wings -> recessed nostrils -> columella
  const nLenT = clamp((L.noseRootY - y) / Math.max(0.015, L.noseRootY - L.noseTipY), 0, 1.35);
  const noseVert = smooth01(L.noseRootY + 0.009, L.noseRootY - 0.003, y) * smooth01(L.noseBaseY - 0.008, L.noseBaseY + 0.005, y);
  // Subtle dorsal profile curve (negative upturned, positive aquiline bump mid-bridge)
  const dorsalBump = bridgeCurve * Math.sin(clamp(nLenT, 0, 1) * Math.PI) * 0.0042;
  const ridgeWidthTheta = lerp(0.088, 0.118, clamp(nLenT, 0, 1)) * (0.86 + (f.noseWidth ?? 1) * 0.14);
  const dorsumProfile = Math.exp(-Math.pow(theta / ridgeWidthTheta, 2));
  const noseProjAmt = (L.noseTipZ - L.depthFront) + 0.0085;
  const bridgeRamp = lerp(0.28, 1.0, Math.pow(clamp(nLenT, 0, 1), 0.78));
  z += noseVert * dorsumProfile * (noseProjAmt * bridgeRamp + dorsalBump);

  // Nasal tip bulb (compact, sculpted, slight downward adult taper)
  const tipMask = gauss2(theta, y, 0, L.noseTipY, 0.105 * (f.noseWidth ?? 1), 0.0095) * frontMask;
  z += tipMask * 0.0072 * (f.noseProjection ?? 1.0);

  // Side walls / nasal flanks pinching smoothly back into cheeks (prevents wide blob nose)
  const flankL = gauss2(theta, y, 0.165 * (f.noseWidth ?? 1), (L.noseRootY + L.noseTipY) * 0.5, 0.085, 0.018) * frontMask;
  const flankR = gauss2(theta, y, -0.165 * (f.noseWidth ?? 1), (L.noseRootY + L.noseTipY) * 0.5, 0.085, 0.018) * frontMask;
  z -= (flankL + flankR) * 0.0038;

  // Alar wings (distinct flared nostril rims)
  const alarX = 0.125 * (f.nostrilFlare ?? 1) * (f.noseWidth ?? 1);
  const alarL = gauss2(theta, y, alarX, L.noseBaseY + 0.0045, 0.068, 0.007) * frontMask;
  const alarR = gauss2(theta, y, -alarX, L.noseBaseY + 0.0045, 0.068, 0.007) * frontMask;
  z += (alarL + alarR) * 0.0062;
  x += (alarL - alarR) * 0.0032;

  // Recessed nostril cavities on underside/anterior base
  const nostL = gauss2(theta, y, alarX * 0.62, L.noseBaseY - 0.001, 0.038, 0.0042) * frontMask;
  const nostR = gauss2(theta, y, -alarX * 0.62, L.noseBaseY - 0.001, 0.038, 0.0042) * frontMask;
  z -= (nostL + nostR) * 0.0044;

  // Subtle nasolabial fold crease (mature human character structure, subtle not harsh)
  const nlfLine = (absT - (0.175 + clamp((L.noseBaseY - y) * 3.8, 0, 0.22)));
  const nlfBand = smooth01(L.noseBaseY + 0.008, L.noseBaseY - 0.002, y) * smooth01(L.mouthY - 0.012, L.mouthY + 0.004, y);
  const nlf = Math.exp(-Math.pow(nlfLine / 0.048, 2)) * nlfBand * frontMask;
  z -= nlf * (0.0014 + ageDepth * 0.0024);

  // Subtle philtrum groove below columella leading into Cupid's bow
  const phil = gauss2(theta, y, 0, L.philtrumY, 0.048, 0.0085) * frontMask;
  z -= phil * 0.0022;

  // INTEGRATED NEUTRAL COMPOSED LIPS (ZERO default smile! Gentle Cupid's bow & flat calm corners)
  const mSpanTheta = Math.asin(clamp(L.mouthHalfWidth / (L.depthFront * 0.96), 0.14, 0.38));
  const mHoriz = smooth01(mSpanTheta * 1.15, mSpanTheta * 0.18, absT) * frontMask;
  // Subtle Cupid's bow dip at center of upper lip
  const cupidsBow = -gauss(theta, 0, 0.038) * 0.0014 + gauss(absT, 0.055, 0.035) * 0.001;
  // Restrained neutral resting expression (slight calm flat plane, tiny natural corner tuck)
  const restCornerCurve = (f.expressionTendency?.mouthRestCurve ?? -0.05) * 0.0018 * Math.pow(absT / mSpanTheta, 2);
  const mouthLineY = L.mouthY + restCornerCurve * clamp(1 - (absT / mSpanTheta - 1) * 2, 0, 1);

  const upperLip = gauss(y, mouthLineY + 0.0042 + cupidsBow, 0.0048) * mHoriz;
  const lowerLip = gauss(y, mouthLineY - 0.0046, 0.0054) * mHoriz * smooth01(mSpanTheta * 1.05, mSpanTheta * 0.08, absT);
  const lipPart = gauss(y, mouthLineY, 0.0019) * smooth01(mSpanTheta * 1.02, mSpanTheta * 0.08, absT) * frontMask;

  z += upperLip * (0.0048 * lipFull);
  z += lowerLip * (0.0056 * lipFull);
  z -= lipPart * 0.0034; // genuine recessed horizontal oral parting

  // Oral commissure (subtle natural tuck at mouth corners)
  const commL = gauss2(theta, y, mSpanTheta * 0.96, mouthLineY, 0.042, 0.0048) * frontMask;
  const commR = gauss2(theta, y, -mSpanTheta * 0.96, mouthLineY, 0.042, 0.0048) * frontMask;
  z -= (commL + commR) * 0.0024;

  // Mentolabial sulcus (clear hollow dip separating lower lip from chin pad)
  const mento = gauss2(theta, y, 0, L.mouthY - 0.0135, 0.21, 0.0062) * frontMask;
  z -= mento * 0.0042;

  // Subtle organic human asymmetry (breaks CGI mirror perfection)
  x += asym * (frontMask * (0.45 * gauss(y, L.cheekY, 0.04) - 0.3 * gauss(y, L.jawAngleY, 0.03)));
  const browAsymY = asym * 0.45 * Math.sign(sinT || 0);
  y += browAsymY * gauss(y, L.browY, 0.016) * frontMask;
  z += asym * 0.28 * Math.sign(sinT || 0) * cheekZoneL;

  // Ensure poles remain cleanly centered with zero normal degeneracy
  if (v >= 0.9999) {
    x = 0;
    z = 0;
    y = L.craniumTopY;
  }

  return out.set(x, y, z);
}

/**
 * Generates the reusable, character-independent handcrafted head `BufferGeometry`
 * with consistent outward CCW winding, front-biased UV coordinates, vertex normals,
 * and all 10 canonical GPU morph targets in exact `CHARACTER_MORPH_TARGET_NAMES` order.
 */
export function createHandcraftedHeadGeometry(
  f: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const L = computeHandcraftedHeadLandmarks(f);
  const segsU = quality === 'performance' ? 28 : quality === 'cinematic' ? 56 : 44;
  const segsV = quality === 'performance' ? 22 : quality === 'cinematic' ? 42 : 34;

  const vertsPerRow = segsU + 1;
  const numVerts = (segsV + 1) * vertsPerRow;
  const positions = new Float32Array(numVerts * 3);
  const uvs = new Float32Array(numVerts * 2);
  const tmp = new THREE.Vector3();

  // Slightly concentrate longitudinal density across the front face (-1.25..+1.25 rad)
  const thetaAt = (iu: number): number => {
    const s = iu / segsU; // 0..1 -> -PI..+PI, center 0.5 -> theta 0 (+Z)
    const centered = (s - 0.5) * 2; // -1..1
    const sign = centered < 0 ? -1 : 1;
    // Mild non-linear warp concentrating ~62% of columns across front face hemisphere
    const warped = sign * Math.pow(Math.abs(centered), 1.32);
    return warped * Math.PI;
  };

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV;
    for (let iu = 0; iu <= segsU; iu++) {
      // Exact seam wrap so iu=segsU shares identical position with iu=0
      const theta = iu === segsU ? Math.PI : iu === 0 ? -Math.PI : thetaAt(iu);
      sampleHandcraftedHeadVertex(theta, v, f, tmp, L);
      const idx = iv * vertsPerRow + iu;
      positions[idx * 3] = tmp.x;
      positions[idx * 3 + 1] = tmp.y;
      positions[idx * 3 + 2] = tmp.z;

      // Exact matching UV coordinates consumed by `createPainterlyFaceTextures`
      uvs[idx * 2] = (theta + Math.PI) / (Math.PI * 2);
      uvs[idx * 2 + 1] = v;
    }
  }

  // Build outward-facing CCW triangles:
  // As theta increases from 0 (+Z) to +PI/2 (+X), tangent is +X (right when viewed from back, left from front).
  // As v increases, tangent is +Y (up).
  // Cross(+X, +Y) = +Z (OUTWARD on front face!). So triangle order is (a, b, c), (b, d, c).
  const indices: number[] = [];
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * vertsPerRow + iu;
      const b = a + 1;
      const c = (iv + 1) * vertsPerRow + iu;
      const d = c + 1;
      if (iv < segsV - 1) {
        indices.push(a, b, c);
        indices.push(b, d, c);
      } else {
        // Crown cap row: single triangle per quad to prevent zero-area pole triangle
        indices.push(a, b, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  // Enforce mathematically consistent outward winding check (radial dot product > 0)
  const nArr = geo.attributes.normal.array as Float32Array;
  let outwardDotSum = 0;
  for (let i = 0; i < numVerts; i++) {
    const px = positions[i * 3];
    const py = positions[i * 3 + 1] - L.headCenterY;
    const pz = positions[i * 3 + 2];
    outwardDotSum += px * nArr[i * 3] + py * nArr[i * 3 + 1] + pz * nArr[i * 3 + 2];
  }
  if (outwardDotSum < 0) {
    for (let i = 0; i < indices.length; i += 3) {
      const t = indices[i + 1];
      indices[i + 1] = indices[i + 2];
      indices[i + 2] = t;
    }
    geo.setIndex(indices);
    geo.computeVertexNormals();
  }

  // Smooth the UV seam normal split between iu=0 and iu=segsU along the rear center line (-Z)
  const normals = geo.attributes.normal.array as Float32Array;
  for (let iv = 0; iv <= segsV; iv++) {
    const i0 = (iv * vertsPerRow) * 3;
    const i1 = (iv * vertsPerRow + segsU) * 3;
    const nx = normals[i0] + normals[i1];
    const ny = normals[i0 + 1] + normals[i1 + 1];
    const nz = normals[i0 + 2] + normals[i1 + 2];
    const len = Math.hypot(nx, ny, nz) || 1;
    normals[i0] = normals[i1] = nx / len;
    normals[i0 + 1] = normals[i1 + 1] = ny / len;
    normals[i0 + 2] = normals[i1 + 2] = nz / len;
  }

  // Author all 10 canonical GPU morph targets in exact `CHARACTER_MORPH_TARGET_NAMES` order
  if (quality !== 'performance') {
    const morphAttrs: THREE.BufferAttribute[] = [];
    for (const name of CHARACTER_MORPH_TARGET_NAMES) {
      const arr = new Float32Array(positions.length);
      arr.set(positions);

      for (let i = 0; i < numVerts; i++) {
        const px = positions[i * 3];
        const py = positions[i * 3 + 1];
        const pz = positions[i * 3 + 2];
        const front = smooth01(0.015, 0.085, pz);
        if (front <= 0.001) continue;

        let dx = 0;
        let dy = 0;
        let dz = 0;
        const absX = Math.abs(px);
        const sgnX = px >= 0 ? 1 : -1;

        if (name === 'brow_raise') {
          const w = gauss3(absX, py, pz, L.eyeX * 0.9, L.browY + 0.002, 0.095, 0.026, 0.018, 0.036);
          dy += w * 0.0062 * front;
        } else if (name === 'brow_furrow') {
          const wInner = gauss3(absX, py, pz, 0.015, L.browY - 0.001, 0.098, 0.022, 0.016, 0.032);
          dy -= wInner * 0.0052 * front;
          dx -= sgnX * wInner * 0.0032 * front;
          dz += wInner * 0.0022 * front;
        } else if (name === 'cheek_squint') {
          const wCheek = gauss3(absX, py, pz, L.eyeX * 1.18, L.eyeY - 0.016, 0.094, 0.026, 0.016, 0.034);
          dy += wCheek * 0.0044 * front;
          dz += wCheek * 0.0022 * front;
        } else if (name === 'jaw_open') {
          const jawMask = smooth01(L.mouthY + 0.004, L.chinY - 0.004, py) * smooth01(0.02, 0.095, pz);
          const lowerLip = gauss3(absX, py, pz, 0, L.mouthY - 0.005, L.mouthZ, 0.03, 0.011, 0.024);
          dy -= jawMask * 0.0135 + lowerLip * 0.004;
          dz -= jawMask * 0.0045;
        } else if (name === 'mouth_frown') {
          const corner = gauss3(absX, py, pz, L.mouthHalfWidth * 0.95, L.mouthY, L.mouthZ, 0.018, 0.014, 0.025);
          dy -= corner * 0.0058 * front;
          dz -= corner * 0.0018 * front;
        } else if (name === 'mouth_smile') {
          const corner = gauss3(absX, py, pz, L.mouthHalfWidth * 0.95, L.mouthY, L.mouthZ, 0.019, 0.015, 0.026);
          dy += corner * 0.0055 * front;
          dx += sgnX * corner * 0.0032 * front;
          const cheekLift = gauss3(absX, py, pz, L.eyeX * 1.25, L.cheekY - 0.005, 0.092, 0.024, 0.018, 0.03);
          dy += cheekLift * 0.0028 * front;
        } else if (name === 'brow_concern') {
          const inner = gauss3(absX, py, pz, 0.014, L.browY + 0.002, 0.098, 0.017, 0.015, 0.03);
          const outer = gauss3(absX, py, pz, L.eyeX * 1.35, L.browY, 0.088, 0.016, 0.014, 0.026);
          dy += inner * 0.0052 * front - outer * 0.0018 * front;
        } else if (name === 'lid_close') {
          const upperOrb = gauss3(absX, py, pz, L.eyeX, L.eyeY + 0.008, L.eyeZ + 0.008, 0.019, 0.01, 0.024);
          dy -= upperOrb * 0.0032 * front;
        } else if (name === 'nose_sneer') {
          const wing = gauss3(absX, py, pz, 0.018, L.noseBaseY + 0.007, L.mouthZ + 0.008, 0.014, 0.013, 0.022);
          dy += wing * 0.0046 * front;
          dx += sgnX * wing * 0.0014 * front;
        } else if (name === 'lip_press') {
          const lips = gauss3(absX, py, pz, 0, L.mouthY, L.mouthZ, 0.03, 0.011, 0.024);
          const signY = py >= L.mouthY ? -1 : 1;
          dy += signY * lips * 0.0024 * front;
          dz -= lips * 0.0028 * front;
        }

        arr[i * 3] = px + dx;
        arr[i * 3 + 1] = py + dy;
        arr[i * 3 + 2] = pz + dz;
      }

      const attr = new THREE.BufferAttribute(arr, 3);
      attr.name = name;
      morphAttrs.push(attr);
    }
    geo.morphAttributes.position = morphAttrs;
  }

  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Integrated lip tint patch sampled directly from the exact head surface so
 * lips sit flush as part of the facial sculpt with zero floating tube seam.
 */
export function createHandcraftedLipPatchGeometry(
  f: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const L = computeHandcraftedHeadLandmarks(f);
  const segsU = quality === 'performance' ? 14 : 24;
  const segsV = quality === 'performance' ? 8 : 12;
  const mSpanTheta = Math.asin(clamp(L.mouthHalfWidth / (L.depthFront * 0.96), 0.14, 0.38)) * 0.98;
  const restCurve = (f.expressionTendency?.mouthRestCurve ?? -0.05) * 0.0018;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tmp = new THREE.Vector3();

  // Map v offset from mouth parting center to local mesh coords centered at (0, L.mouthY, L.mouthZ)
  for (let iv = 0; iv <= segsV; iv++) {
    const tv = iv / segsV; // 0 = bottom of lower lip, 1 = top of upper lip
    const vn = tv * 2 - 1; // -1..1
    for (let iu = 0; iu <= segsU; iu++) {
      const tu = iu / segsU;
      const un = tu * 2 - 1; // -1..1
      const theta = un * mSpanTheta;
      const edgeTaper = Math.sqrt(Math.max(0.06, 1 - un * un));
      const cupids = vn > 0 ? -gauss(theta, 0, 0.036) * 0.0012 + gauss(Math.abs(theta), 0.052, 0.032) * 0.0009 : 0;
      const targetY =
        L.mouthY +
        restCurve * un * un +
        vn * (vn > 0 ? 0.0068 : 0.0074) * (f.lipFullness ?? 0.92) * edgeTaper +
        cupids * vn;

      // Invert vertical mapping v for `sampleHandcraftedHeadVertex` inside face band [0.14..0.78]
      const vFace = 0.14 + 0.64 * ((targetY - (L.chinY - 0.006)) / (L.hairlineY + 0.012 - (L.chinY - 0.006)));
      sampleHandcraftedHeadVertex(theta, clamp(vFace, 0.14, 0.78), f, tmp, L);
      // Whisper offset strictly outward along face normal direction so zero Z-fighting
      const nLen = Math.hypot(tmp.x, tmp.z) || 1;
      const lipOffset = 0.00055 * (1 - Math.abs(un) * 0.45);
      positions.push(
        tmp.x + (tmp.x / nLen) * lipOffset,
        tmp.y - L.mouthY,
        tmp.z + (tmp.z / nLen) * lipOffset - L.mouthZ
      );
      uvs.push(tu, tv);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Recessed horizontal oral parting crease seated directly on the sculpted lip midline.
 */
export function createHandcraftedOralCreaseGeometry(
  f: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const L = computeHandcraftedHeadLandmarks(f);
  const segs = quality === 'performance' ? 12 : 20;
  const mSpanTheta = Math.asin(clamp(L.mouthHalfWidth / (L.depthFront * 0.96), 0.14, 0.38)) * 0.92;
  const restCurve = (f.expressionTendency?.mouthRestCurve ?? -0.05) * 0.0018;
  const pts: THREE.Vector3[] = [];
  const tmp = new THREE.Vector3();

  for (let i = 0; i <= segs; i++) {
    const un = (i / segs) * 2 - 1;
    const theta = un * mSpanTheta;
    const targetY = L.mouthY + restCurve * un * un;
    const vFace = 0.14 + 0.64 * ((targetY - (L.chinY - 0.006)) / (L.hairlineY + 0.012 - (L.chinY - 0.006)));
    sampleHandcraftedHeadVertex(theta, clamp(vFace, 0.14, 0.78), f, tmp, L);
    pts.push(new THREE.Vector3(tmp.x, tmp.y - L.mouthY, tmp.z - L.mouthZ + 0.00085));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, segs, 0.00085, 6, false);
}

/**
 * Tapered curved anatomical eyebrow hugging the supraorbital ridge directly
 * (replaces flat block bars).
 */
export function createHandcraftedEyebrowGeometry(
  thickness: number,
  quality: GraphicsPreset,
  side: 'left' | 'right',
  arch = 0.12
): THREE.BufferGeometry {
  const dir = side === 'left' ? 1 : -1;
  const segsU = quality === 'performance' ? 10 : 16;
  const segsV = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iu = 0; iu <= segsU; iu++) {
    const t = iu / segsU; // 0 = inner glabella, 1 = outer temple tail
    const localX = dir * lerp(-0.0155, 0.0175, t);
    // Natural mature eyebrow curve: fuller head -> gentle arch peak at 66% -> tapered tail
    const curveY = Math.sin(t * Math.PI) * (0.0022 + arch * 0.0045) + (t > 0.68 ? -(t - 0.68) * 0.0052 : 0);
    const curveZ = -Math.pow(Math.max(0, t - 0.12), 1.6) * 0.0125;
    const halfH = thickness * 0.0034 * lerp(1.18, 0.34, Math.pow(t, 1.35)) * (t < 0.08 ? 0.65 + (t / 0.08) * 0.35 : 1);
    const depth = 0.0018 * lerp(1.0, 0.4, t);

    for (let iv = 0; iv <= segsV; iv++) {
      const vt = iv / segsV;
      const a = vt * Math.PI; // semi-oval convex ridge wrapping forward (+Z)
      const py = curveY + Math.cos(a) * halfH;
      const pz = curveZ + Math.sin(a) * depth;
      positions.push(localX, py, pz);
      uvs.push(t, vt);
    }
  }

  const stride = segsV + 1;
  for (let iu = 0; iu < segsU; iu++) {
    for (let iv = 0; iv < segsV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (dir > 0) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Handcrafted outer ear with helix rim, antihelix fold, and recessed concha.
 */
export function createHandcraftedEarGeometry(quality: GraphicsPreset, scale = 1): THREE.BufferGeometry {
  const segsU = quality === 'performance' ? 10 : 18;
  const segsV = quality === 'performance' ? 8 : 14;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV; // 0 = lobe bottom, 1 = helix top
    const height = lerp(-0.021, 0.025, v) * scale;
    const widthProfile = Math.sin(Math.pow(v, 0.72) * Math.PI) * (0.72 + v * 0.42);
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU; // 0 = inner attachment, 1 = outer rim wrapping slightly back
      const angle = u * Math.PI;
      const rimFold = smooth01(0.55, 0.92, u) * 0.0042 * scale;
      const conchaHollow = gauss2(u, v, 0.45, 0.46, 0.24, 0.22) * 0.0052 * scale;
      const x = (Math.sin(angle * 0.85) * 0.0115 * widthProfile - conchaHollow * 0.75 + rimFold * 0.35) * scale;
      const z = (lerp(0.008, -0.014, u) * widthProfile + rimFold * 0.55) * scale;
      positions.push(x, height, z);
      uvs.push(u, v);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates an almond-shaped curved eyelid shell hugging an eyeball sphere so the
 * eye opening reads as mature human almond geometry instead of a cartoon circle cap.
 */
function createAlmondEyelidGeometry(
  eyeballRadius: number,
  isUpper: boolean,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const segsU = quality === 'performance' ? 12 : 20;
  const segsV = quality === 'performance' ? 5 : 8;
  const R = eyeballRadius * 1.13;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let iv = 0; iv <= segsV; iv++) {
    const v = iv / segsV; // 0 = lid margin edge, 1 = orbital brow/cheek root
    for (let iu = 0; iu <= segsU; iu++) {
      const u = iu / segsU; // 0 = inner canthus, 1 = outer canthus
      const un = u * 2 - 1; // -1..1
      // Almond azimuth wrap across front of eyeball
      const az = un * 0.88;
      // Almond curve: slightly pinched inner & outer corners, fuller arch peaking slightly outer-center
      const arch = Math.pow(Math.max(0, 1 - un * un), 0.72);
      const outerTilt = un * (isUpper ? 0.08 : 0.05); // subtle mature lateral upsweep
      const edgeElev = isUpper
        ? lerp(0.08, 0.34, arch) + outerTilt
        : lerp(-0.08, -0.27, arch) + outerTilt * 0.6;
      const rootElev = isUpper ? 1.12 : -0.96;
      const elev = lerp(edgeElev, rootElev, v);

      const cosE = Math.cos(elev);
      // Slight thicker rounded lid margin right at v=0
      const marginThick = (1 - smooth01(0, 0.25, v)) * eyeballRadius * 0.095;
      const rLocal = R + marginThick;
      const px = Math.sin(az) * cosE * rLocal * 1.12;
      const py = Math.sin(elev) * rLocal * 0.94;
      const pz = Math.cos(az) * cosE * rLocal * 0.88;

      positions.push(px, py, pz);
      uvs.push(u, v);
    }
  }

  const stride = segsU + 1;
  for (let iv = 0; iv < segsV; iv++) {
    for (let iu = 0; iu < segsU; iu++) {
      const a = iv * stride + iu;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      if (isUpper) {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Generates a delicate tapered upper lash-line curve hugging the almond upper lid margin.
 */
function createAlmondLashlineGeometry(eyeballRadius: number, side: 'left' | 'right'): THREE.BufferGeometry {
  const R = eyeballRadius * 1.18;
  const pts: THREE.Vector3[] = [];
  const dir = side === 'left' ? 1 : -1;
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    const un = u * 2 - 1;
    const az = un * 0.86;
    const arch = Math.pow(Math.max(0, 1 - un * un), 0.72);
    const elev = lerp(0.08, 0.34, arch) + un * dir * 0.08;
    const cosE = Math.cos(elev);
    pts.push(
      new THREE.Vector3(
        Math.sin(az) * cosE * R * 1.12,
        Math.sin(elev) * R * 0.94,
        Math.cos(az) * cosE * R * 0.88 + 0.0005
      )
    );
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 12, 0.00095, 5, false);
}

/**
 * Painterly iris/pupil CanvasTexture with radial fiber detail, dark limbal ring,
 * and subtle top-lid ambient shadow. Node-safe (returns null outside browser).
 */
const irisTexCache = new Map<number, THREE.CanvasTexture>();
function getPainterlyIrisTexture(irisHex: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const existing = irisTexCache.get(irisHex);
  if (existing) return existing;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const c = new THREE.Color(irisHex);
  const rBase = Math.round(c.r * 255);
  const gBase = Math.round(c.g * 255);
  const bBase = Math.round(c.b * 255);
  const cx = size * 0.5;
  const cy = size * 0.5;
  const rad = size * 0.49;

  ctx.clearRect(0, 0, size, size);
  const bg = ctx.createRadialGradient(cx, cy, rad * 0.25, cx, cy, rad);
  bg.addColorStop(0.0, `rgb(${Math.min(255, rBase + 38)},${Math.min(255, gBase + 36)},${Math.min(255, bBase + 30)})`);
  bg.addColorStop(0.55, `rgb(${rBase},${gBase},${bBase})`);
  bg.addColorStop(0.84, `rgb(${Math.round(rBase * 0.55)},${Math.round(gBase * 0.55)},${Math.round(bBase * 0.58)})`);
  bg.addColorStop(1.0, 'rgb(14,18,22)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fill();

  // Subtle hand-painted radial iris fibers
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * Math.PI * 2 + (hash2(i, irisHex) - 0.5) * 0.08;
    const len = rad * (0.34 + hash2(irisHex, i) * 0.52);
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(215,222,226,0.12)' : 'rgba(18,22,28,0.18)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * rad * 0.28, cy + Math.sin(a) * rad * 0.28);
    ctx.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    ctx.stroke();
  }

  // Deep natural pupil
  ctx.fillStyle = '#090b0f';
  ctx.beginPath();
  ctx.arc(cx, cy, rad * 0.34, 0, Math.PI * 2);
  ctx.fill();

  // Subtle upper-lid cast shadow softening top of iris
  const lidShade = ctx.createLinearGradient(0, 0, 0, size * 0.58);
  lidShade.addColorStop(0, 'rgba(8,10,14,0.52)');
  lidShade.addColorStop(1, 'rgba(8,10,14,0.0)');
  ctx.fillStyle = lidShade;
  ctx.beginPath();
  ctx.arc(cx, cy, rad, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  irisTexCache.set(irisHex, tex);
  return tex;
}

export interface HandcraftedEyeRigBuild {
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftLowerLid: THREE.Mesh;
  rightLowerLid: THREE.Mesh;
  leftLash: THREE.Mesh;
  rightLash: THREE.Mesh;
}

/**
 * Builds mature almond-shaped eyes with fitted upper/lower eyelids, radial iris fiber
 * textures, restrained corneal catchlight, and integrated lashlines — wired directly
 * into the existing `locomotionBlender` blink/squint/gaze channels.
 */
export function buildHandcraftedAlmondEyes(params: {
  headGroup: THREE.Group;
  spec: ResolvedCharacterArtSpec;
  face: CharacterFacialBuild;
  eyelidMat: THREE.Material;
  lashMat: THREE.Material;
  quality: GraphicsPreset;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
  trackMat: <T extends THREE.Material>(m: T) => T;
}): HandcraftedEyeRigBuild {
  const { headGroup, spec, face, eyelidMat, lashMat, quality, trackGeo, trackMat } = params;
  const L = computeHandcraftedHeadLandmarks(face);
  const eyeSize = clamp(face.eyeSize ?? 0.92, 0.78, 1.04);
  const scleraR = 0.0124 * eyeSize;
  const segs = quality === 'performance' ? 12 : quality === 'cinematic' ? 20 : 16;

  const scleraGeo = trackGeo(new THREE.SphereGeometry(scleraR, segs, Math.max(8, Math.round(segs * 0.75))));
  const irisGeo = trackGeo(new THREE.CircleGeometry(scleraR * 0.56, segs));
  const catchlightGeo = trackGeo(new THREE.CircleGeometry(scleraR * 0.11, 8));
  const upperLidGeo = trackGeo(createAlmondEyelidGeometry(scleraR, true, quality));
  const lowerLidGeo = trackGeo(createAlmondEyelidGeometry(scleraR, false, quality));

  const scleraMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.eyeScleraHex).multiplyScalar(0.92),
      roughness: 0.34,
      metalness: 0.0,
    })
  );

  const irisTex = getPainterlyIrisTexture(spec.eyeIrisHex);
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: irisTex ? 0xffffff : spec.eyeIrisHex,
      ...(irisTex ? { map: irisTex } : {}),
      roughness: 0.18,
      metalness: 0.0,
    })
  );

  const catchMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xeef3f8,
      transparent: true,
      opacity: 0.72,
    })
  );

  const lidShape = typeof face.eyeLidShape === 'number' ? face.eyeLidShape : -0.06;
  const upperRestScaleY = clamp(0.88 - lidShape * 0.25, 0.72, 1.06);

  const buildSide = (side: 'left' | 'right') => {
    const s = side === 'left' ? 1 : -1;
    const xPos = s * L.eyeX;

    const eyePivot = new THREE.Group();
    eyePivot.name = `${side}_eye`;
    eyePivot.position.set(xPos, L.eyeY, L.eyeZ);
    headGroup.add(eyePivot);

    const sclera = new THREE.Mesh(scleraGeo, scleraMat);
    sclera.scale.set(1.06, 0.86, 0.84);
    eyePivot.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, scleraR * 0.845);
    eyePivot.add(iris);

    // Subtle crisp corneal catchlight (restrained, never anime sparkle)
    const catchlight = new THREE.Mesh(catchlightGeo, catchMat);
    catchlight.position.set(scleraR * 0.18, scleraR * 0.19, scleraR * 0.88);
    eyePivot.add(catchlight);

    // Fitted almond upper eyelid wrapping cleanly over the eyeball
    const eyelid = new THREE.Mesh(upperLidGeo, eyelidMat);
    eyelid.name = `${side}_eyelid`;
    eyelid.position.set(xPos, L.eyeY + 0.0022, L.eyeZ);
    eyelid.scale.set(1.0, upperRestScaleY, 1.0);
    eyelid.rotation.y = s * -0.14;
    eyelid.userData.almondLid = {
      isUpper: true,
      baseY: L.eyeY + 0.0022,
      baseScaleY: upperRestScaleY,
    };
    headGroup.add(eyelid);

    // Fitted almond lower eyelid
    const lowerLid = new THREE.Mesh(lowerLidGeo, eyelidMat);
    lowerLid.name = `${side}_lower_lid`;
    lowerLid.position.set(xPos, L.eyeY - 0.0014, L.eyeZ);
    lowerLid.scale.set(1.0, 0.94, 1.0);
    lowerLid.rotation.y = s * -0.14;
    lowerLid.userData.almondLid = {
      isUpper: false,
      baseY: L.eyeY - 0.0014,
      baseScaleY: 0.94,
    };
    headGroup.add(lowerLid);

    // Tapered upper lashline curving along the almond lid margin
    const lash = new THREE.Mesh(trackGeo(createAlmondLashlineGeometry(scleraR, side)), lashMat);
    lash.name = `${side}_lashline`;
    lash.position.set(xPos, L.eyeY + 0.0022, L.eyeZ);
    lash.rotation.y = s * -0.14;
    headGroup.add(lash);

    return { eyePivot, eyelid, lowerLid, lash };
  };

  const left = buildSide('left');
  const right = buildSide('right');
  return {
    leftEyePivot: left.eyePivot,
    rightEyePivot: right.eyePivot,
    leftEyelid: left.eyelid,
    rightEyelid: right.eyelid,
    leftLowerLid: left.lowerLid,
    rightLowerLid: right.lowerLid,
    leftLash: left.lash,
    rightLash: right.lash,
  };
}

// ============================================================================
// Handcrafted Painterly Facial CanvasTexture Suite (UV-matched to head surface)
// ============================================================================

export interface PainterlyFaceTextureSet {
  albedo: THREE.CanvasTexture | null;
  roughness: THREE.CanvasTexture | null;
  normal: THREE.CanvasTexture | null;
  dispose: () => void;
}

const painterlyFaceCache = new Map<string, PainterlyFaceTextureSet>();

/**
 * Generates UV-aligned painterly facial albedo, roughness & whisper-soft normal maps
 * mapped 1:1 to `createHandcraftedHeadGeometry` UV space (`u = (theta + PI) / 2PI`, `v = 0..1`).
 *
 * Designed specifically for Sculptural Noir matte skin:
 *  - Cool slate/olive shadow in orbital eye sockets, temples, and under-jaw
 *  - Soft warm terracotta/rose flush across mid-cheeks, nose tip/dorsum, and ears
 *  - Subtle brow-ridge & cheekbone highlight planes
 *  - Cool subtle mandible stubble tone when `facialHair === 'stubble' | 'weathered_stubble'`
 *  - Delicate painterly brushwork variation (zero plastic gloss, zero noisy speckle)
 */
export function createPainterlyFaceTextures(
  spec: ResolvedCharacterArtSpec,
  quality: GraphicsPreset
): PainterlyFaceTextureSet {
  if (typeof document === 'undefined') {
    return { albedo: null, roughness: null, normal: null, dispose: () => {} };
  }

  const size = quality === 'performance' ? 256 : 512;
  const f = spec.face;
  const key = `${spec.id}_${spec.skinHex}_${spec.skinUndertoneHex}_${spec.lipHex}_${f.facialHair}_${size}`;
  const cached = painterlyFaceCache.get(key);
  if (cached) return cached;

  const baseColor = new THREE.Color(spec.skinHex);
  const underColor = new THREE.Color(spec.skinUndertoneHex);
  const lipColor = new THREE.Color(spec.lipHex);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const normCanvas = document.createElement('canvas');
  normCanvas.width = size;
  normCanvas.height = size;
  const nCtx = normCanvas.getContext('2d');

  if (!aCtx || !rCtx || !nCtx) {
    return { albedo: null, roughness: null, normal: null, dispose: () => {} };
  }

  const aImg = aCtx.createImageData(size, size);
  const rImg = rCtx.createImageData(size, size);
  const nImg = nCtx.createImageData(size, size);
  const L = computeHandcraftedHeadLandmarks(f);
  const hasStubble = f.facialHair === 'stubble' || f.facialHair === 'weathered_stubble';
  const isWeatheredStubble = f.facialHair === 'weathered_stubble';
  const hasMustacheBase = f.facialHair === 'trimmed_mustache';
  const hasFullBeardBase = f.facialHair === 'full_beard';
  const ageTone = f.skinAgeTone ?? 0.32;

  // Map landmark Y into normalized UV v space (mirroring `sampleHandcraftedHeadVertex`)
  const yToV = (y: number): number =>
    clamp(0.14 + 0.64 * ((y - (L.chinY - 0.006)) / (L.hairlineY + 0.012 - (L.chinY - 0.006))), 0.14, 0.78);

  const vEye = yToV(L.eyeY);
  const vBrow = yToV(L.browY);
  const vNoseTip = yToV(L.noseTipY);
  const vNoseBase = yToV(L.noseBaseY);
  const vCheek = yToV(L.cheekY);
  const vMouth = yToV(L.mouthY);
  const vChin = yToV(L.chinY);
  const vHairline = yToV(L.hairlineY);
  const uEyeDelta = Math.asin(clamp(L.eyeX / (L.halfWidth * 0.98), 0.15, 0.55)) / (Math.PI * 2);

  const br = baseColor.r;
  const bg = baseColor.g;
  const bb = baseColor.b;
  const ur = underColor.r;
  const ug = underColor.g;
  const ub = underColor.b;
  const lr = lipColor.r;
  const lg = lipColor.g;
  const lb = lipColor.b;

  const heightBuf = new Float32Array(size * size);

  for (let py = 0; py < size; py++) {
    const v = 1 - py / (size - 1); // Canvas Y=0 is top (v=1)
    for (let px = 0; px < size; px++) {
      const u = px / (size - 1); // u=0.5 is straight forward (+Z)
      const du = u - 0.5;
      const absDu = Math.abs(du);
      const front = smooth01(0.32, 0.02, absDu);

      // Soft painterly brushstroke mottling (low-frequency sculptural richness, zero harsh noise)
      const brush = fbm2D(u * 14.0, v * 10.5) * 0.65 + fbm2D(u * 30.0 + 4.1, v * 22.0 + 7.2) * 0.35;
      const brushShift = (brush - 0.5) * 0.055;

      // Start from muted base flesh tone
      let r = br + brushShift * 0.85;
      let g = bg + brushShift * 0.72;
      let b = bb + brushShift * 0.62;

      // Subtle cool olive-amber forehead band
      const forehead = gauss(v, vBrow + 0.095, 0.075) * front;
      r = lerp(r, r * 1.045 + 0.012, forehead * 0.55);
      g = lerp(g, g * 1.02 + 0.008, forehead * 0.5);
      b = lerp(b, b * 0.96, forehead * 0.5);

      // Soft warm terracotta-rose mid-face zones (cheeks, nose bridge/tip, chin apex)
      const cheekL = gauss2(du, v, uEyeDelta * 1.32, vCheek, 0.045, 0.068);
      const cheekR = gauss2(du, v, -uEyeDelta * 1.32, vCheek, 0.045, 0.068);
      const noseWarm = gauss2(du, v, 0, vNoseTip + 0.015, 0.024, 0.048);
      const warmMix = clamp((cheekL + cheekR) * 0.52 + noseWarm * 0.48, 0, 0.75);
      r = lerp(r, ur * 1.12 + 0.04, warmMix * 0.46);
      g = lerp(g, ug * 0.94, warmMix * 0.32);
      b = lerp(b, ub * 0.9, warmMix * 0.3);

      // Subtle orbital socket & under-eye cool slate-umber modeling
      const orbL = gauss2(du, v, uEyeDelta, vEye - 0.006, 0.036, 0.038);
      const orbR = gauss2(du, v, -uEyeDelta, vEye - 0.006, 0.036, 0.038);
      const orbShadow = clamp((orbL + orbR) * (0.48 + ageTone * 0.25), 0, 0.72);
      r = lerp(r, r * 0.62 + 0.035, orbShadow);
      g = lerp(g, g * 0.58 + 0.04, orbShadow);
      b = lerp(b, b * 0.64 + 0.055, orbShadow);

      // Temple & side-jaw cool sculptural darkening
      const temple = gauss2(absDu, v, 0.145, vBrow + 0.03, 0.052, 0.085);
      r = lerp(r, r * 0.78 + 0.02, temple * 0.45);
      g = lerp(g, g * 0.78 + 0.028, temple * 0.45);
      b = lerp(b, b * 0.84 + 0.042, temple * 0.42);

      // Subtle brow ridge & nose bridge painterly highlight planes (gentle, never specular)
      const bridgeHi = gauss2(du, v, 0, (vBrow + vNoseTip) * 0.5, 0.0095, 0.068);
      const browHi = gauss2(absDu, v, uEyeDelta * 1.02, vBrow + 0.012, 0.032, 0.018);
      const hiMix = clamp(bridgeHi * 0.28 + browHi * 0.22, 0, 0.42);
      r = lerp(r, Math.min(1, r + 0.085), hiMix);
      g = lerp(g, Math.min(1, g + 0.072), hiMix);
      b = lerp(b, Math.min(1, b + 0.052), hiMix);

      // Under-nose shadow & nostrils darkening
      const underNose = gauss2(du, v, 0, vNoseBase - 0.006, 0.022, 0.016);
      r *= 1 - underNose * 0.34;
      g *= 1 - underNose * 0.36;
      b *= 1 - underNose * 0.32;

      // Subtle nasolabial & glabella lines
      const nlfBand = smooth01(vNoseBase + 0.015, vNoseBase - 0.005, v) * smooth01(vMouth - 0.035, vMouth + 0.02, v);
      const nlf = Math.exp(-Math.pow((absDu - (0.028 + Math.max(0, vNoseBase - v) * 0.22)) / 0.009, 2)) * nlfBand;
      const glabella = gauss2(du, v, 0, vBrow - 0.008, 0.008, 0.018);
      const lineShade = clamp(nlf * (0.16 + ageTone * 0.16) + glabella * 0.12, 0, 0.35);
      r *= 1 - lineShade;
      g *= 1 - lineShade * 1.06;
      b *= 1 - lineShade * 0.94;

      // Cool slate beard/stubble shadow across lower jaw, upper lip & chin
      if (hasStubble || hasMustacheBase || hasFullBeardBase) {
        const jawMask =
          smooth01(vNoseBase - 0.008, vMouth - 0.015, v) *
          smooth01(vChin - 0.065, vChin + 0.012, v) *
          smooth01(0.145, 0.055, absDu);
        const mustacheMask = gauss2(du, v, 0, (vNoseBase + vMouth) * 0.5, 0.038, 0.016);
        const stubbleGrain = 0.72 + fbm2D(u * 130.0, v * 130.0) * 0.56;
        let stbMix = 0;
        if (hasFullBeardBase) {
          stbMix = clamp((jawMask * 0.62 + mustacheMask * 0.44) * stubbleGrain, 0, 0.72);
        } else if (hasMustacheBase) {
          stbMix = clamp((mustacheMask * 0.42 + jawMask * 0.08) * stubbleGrain, 0, 0.5);
        } else {
          const density = isWeatheredStubble ? 1.28 : 1.0;
          stbMix = clamp((jawMask * 0.36 + mustacheMask * 0.26) * stubbleGrain * density, 0, isWeatheredStubble ? 0.6 : 0.48);
        }
        r = lerp(r, isWeatheredStubble ? 0.2 : 0.16, stbMix);
        g = lerp(g, isWeatheredStubble ? 0.21 : 0.175, stbMix);
        b = lerp(b, isWeatheredStubble ? 0.225 : 0.195, stbMix);
      }

      // Soft blended lip tint & mentolabial hollow
      const lipMask = gauss2(du, v, 0, vMouth, 0.034, 0.0155) * smooth01(0.044, 0.014, absDu);
      r = lerp(r, lr, lipMask * 0.56);
      g = lerp(g, lg, lipMask * 0.52);
      b = lerp(b, lb, lipMask * 0.48);
      const mentoShade = gauss2(du, v, 0, vMouth - 0.028, 0.028, 0.012);
      r *= 1 - mentoShade * 0.22;
      g *= 1 - mentoShade * 0.22;
      b *= 1 - mentoShade * 0.2;

      // Submental & lower neck occlusion shadow (anchors head softly into collar)
      const neckAO = smooth01(vChin + 0.02, 0.02, v) * (0.42 + front * 0.18);
      r *= 1 - neckAO * 0.42;
      g *= 1 - neckAO * 0.4;
      b *= 1 - neckAO * 0.34;

      // Soft hairline & crown darkening so hair edges transition seamlessly
      const scalpDark = smooth01(vHairline - 0.018, vHairline + 0.065, v);
      const rearHair = smooth01(0.24, 0.36, absDu) * smooth01(0.18, 0.42, v);
      const hairTintMix = clamp(Math.max(scalpDark * 0.52, rearHair * 0.44), 0, 0.55);
      r = lerp(r, r * 0.46, hairTintMix);
      g = lerp(g, g * 0.46, hairTintMix);
      b = lerp(b, b * 0.48, hairTintMix);

      const idx = py * size + px;
      const p4 = idx * 4;
      aImg.data[p4] = Math.round(clamp(r, 0, 1) * 255);
      aImg.data[p4 + 1] = Math.round(clamp(g, 0, 1) * 255);
      aImg.data[p4 + 2] = Math.round(clamp(b, 0, 1) * 255);
      aImg.data[p4 + 3] = 255;

      // MATTE painterly roughness map (NO plastic gloss! 0.78-0.90 skin, 0.62 lips, 0.72 bridge plane)
      let rough = 0.84 + (brush - 0.5) * 0.07;
      rough = lerp(rough, 0.62, lipMask * 0.75);
      rough = lerp(rough, 0.73, bridgeHi * 0.6);
      rough = lerp(rough, 0.9, hasStubble ? clamp(orbShadow + 0.3, 0, 1) * 0.35 : 0);
      const rv = Math.round(clamp(rough, 0.54, 0.95) * 255);
      rImg.data[p4] = rv;
      rImg.data[p4 + 1] = rv;
      rImg.data[p4 + 2] = rv;
      rImg.data[p4 + 3] = 255;

      // Whisper-soft painterly brushstroke height field for subtle surface tooth
      heightBuf[idx] = brush * 0.5 + (hasStubble ? fbm2D(u * 140, v * 140) * 0.22 : 0);
    }
  }

  // Convert height field into very gentle linear tangent-space normal map
  for (let py = 0; py < size; py++) {
    const pyU = Math.max(0, py - 1);
    const pyD = Math.min(size - 1, py + 1);
    for (let px = 0; px < size; px++) {
      const pxL = (px - 1 + size) % size;
      const pxR = (px + 1) % size;
      const dx = (heightBuf[py * size + pxL] - heightBuf[py * size + pxR]) * 1.15;
      const dy = (heightBuf[pyU * size + px] - heightBuf[pyD * size + px]) * 1.15;
      const dz = 1.0;
      const len = Math.hypot(dx, dy, dz) || 1;
      const p4 = (py * size + px) * 4;
      nImg.data[p4] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      nImg.data[p4 + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      nImg.data[p4 + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      nImg.data[p4 + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  nCtx.putImageData(nImg, 0, 0);

  const albedo = new THREE.CanvasTexture(albedoCanvas);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = 4;
  albedo.needsUpdate = true;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.colorSpace = THREE.NoColorSpace;
  roughness.anisotropy = 4;
  roughness.needsUpdate = true;

  const normal = new THREE.CanvasTexture(normCanvas);
  normal.colorSpace = THREE.NoColorSpace;
  normal.anisotropy = 4;
  normal.needsUpdate = true;

  const set: PainterlyFaceTextureSet = {
    albedo,
    roughness,
    normal,
    dispose: () => {
      albedo.dispose();
      roughness.dispose();
      normal.dispose();
      painterlyFaceCache.delete(key);
    },
  };
  painterlyFaceCache.set(key, set);
  return set;
}

// ============================================================================
// Handcrafted Sculptural Layered Hair Locks (Replaces helmet dome cap)
// ============================================================================

/**
 * Generates a single tapered, gently curved sculptural hair ribbon lock along a
 * 3D `CatmullRomCurve3` with a soft diamond-oval cross-section so lighting rakes
 * organically across directional strands instead of a plastic sphere dome.
 */
function createHairLockRibbonGeometry(
  points: THREE.Vector3[],
  widthRoot: number,
  widthTip: number,
  thickness: number,
  segsU: number
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const segsV = 4;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const tangent = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const radial = new THREE.Vector3();
  const side = new THREE.Vector3();
  const p = new THREE.Vector3();

  for (let iu = 0; iu <= segsU; iu++) {
    const t = iu / segsU;
    curve.getPoint(t, p);
    curve.getTangent(t, tangent).normalize();
    // Outward normal from skull center (0, 0, -0.005)
    radial.set(p.x, p.y - 0.004, p.z + 0.006).normalize();
    side.crossVectors(tangent, radial);
    if (side.lengthSq() < 1e-4) {
      side.crossVectors(tangent, upRef);
    }
    side.normalize();
    radial.crossVectors(side, tangent).normalize();

    const w = lerp(widthRoot, widthTip, Math.pow(t, 0.85)) * (t < 0.08 ? 0.72 + (t / 0.08) * 0.28 : 1);
    const th = thickness * lerp(1.0, 0.25, t);

    for (let iv = 0; iv <= segsV; iv++) {
      const vt = iv / segsV; // 0..1 across lock width
      const vn = vt * 2 - 1; // -1..1
      const ridge = Math.pow(Math.max(0, 1 - vn * vn), 0.7);
      const vx = p.x + side.x * vn * w + radial.x * ridge * th;
      const vy = p.y + side.y * vn * w + radial.y * ridge * th;
      const vz = p.z + side.z * vn * w + radial.z * ridge * th;
      positions.push(vx, vy, vz);
      uvs.push(vt, t);
    }
  }

  const stride = segsV + 1;
  for (let iu = 0; iu < segsU; iu++) {
    for (let iv = 0; iv < segsV; iv++) {
      const a = iu * stride + iv;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Replaces the `SphereGeometry` helmet cap & blob spheres on Investigator 1986
 * with a tight recessed matte scalp base + overlapping asymmetric tapered locks
 * (side-parted swept noir hair, subtle temporal hairline recession, crisp sideburns,
 * directional nape taper). Centered inside `hairSwayGroup` at `(0, 0.148, 0.004)`.
 */
export function buildInvestigatorSculpturalHairGroup(params: {
  hairSwayGroup: THREE.Group;
  face: CharacterFacialBuild;
  hairMat: THREE.Material;
  hairDarkMat: THREE.Material;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const { hairSwayGroup, face, hairMat, hairDarkMat, quality, castShadow, trackGeo } = params;
  const segsU = quality === 'performance' ? 7 : quality === 'cinematic' ? 12 : 9;

  // 1. Tight recessed matte scalp base covering ONLY rear/upper cranium behind hairline
  const baseGeo = trackGeo(new THREE.SphereGeometry(0.083, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62));
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    // Keep scalp base tucked strictly behind the sculpted forehead plane and above brow line
    const frontCut = smooth01(0.005, 0.055, z);
    const yScale = 1.24 - frontCut * 0.1;
    const ny = Math.max(y * yScale + frontCut * 0.048, frontCut * 0.036);
    bPos.setXYZ(i, x * 0.96, ny, z * 1.18 - 0.012);
  }
  baseGeo.computeVertexNormals();
  const baseScalp = new THREE.Mesh(baseGeo, hairDarkMat);
  baseScalp.name = 'human_v4_hair_scalp';
  baseScalp.position.set(0, 0.008, -0.004);
  baseScalp.castShadow = castShadow;
  hairSwayGroup.add(baseScalp);

  const addLock = (
    name: string,
    pts: Array<[number, number, number]>,
    wRoot: number,
    wTip: number,
    thick: number,
    useDark = false
  ) => {
    const geo = trackGeo(
      createHairLockRibbonGeometry(
        pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
        wRoot,
        wTip,
        thick,
        segsU
      )
    );
    const m = new THREE.Mesh(geo, useDark ? hairDarkMat : hairMat);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = true;
    hairSwayGroup.add(m);
  };

  // Part line runs subtly left-of-center (-X viewer right / +X character left = ~ -0.036)
  // 2. Crown swept locks flowing smoothly across the head from part to opposite temple
  const crownSweepConfigs: Array<{ zStart: number; yOff: number; w: number; lift: number; dark?: boolean }> = [
    { zStart: 0.044, yOff: 0.088, w: 0.022, lift: 0.024 },
    { zStart: 0.024, yOff: 0.098, w: 0.024, lift: 0.028 },
    { zStart: 0.002, yOff: 0.104, w: 0.024, lift: 0.028, dark: true },
    { zStart: -0.024, yOff: 0.104, w: 0.024, lift: 0.024 },
    { zStart: -0.048, yOff: 0.098, w: 0.023, lift: 0.02, dark: true },
    { zStart: -0.068, yOff: 0.088, w: 0.021, lift: 0.015 },
  ];
  crownSweepConfigs.forEach((c, idx) => {
    addLock(
      `human_v4_hair_crown_${idx}`,
      [
        [-0.038, c.yOff - 0.004, c.zStart],
        [-0.004, c.yOff + c.lift * 0.85, c.zStart + 0.008],
        [0.036, c.yOff + c.lift * 0.52, c.zStart + 0.002],
        [0.072, c.yOff - 0.012, c.zStart - 0.024],
        [0.083, c.yOff - 0.048, c.zStart - 0.056],
      ],
      c.w,
      c.w * 0.42,
      0.0105,
      c.dark
    );
  });

  // 3. Asymmetric subtle forelock wisps grazing above right forehead without covering brow/eye
  addLock(
    'human_v4_hair_forelock_main',
    [
      [-0.028, 0.092, 0.056],
      [0.008, 0.098, 0.074],
      [0.044, 0.088, 0.078],
      [0.066, 0.068, 0.062],
    ],
    0.018,
    0.005,
    0.009,
    false
  );
  addLock(
    'human_v4_hair_forelock_sub',
    [
      [-0.014, 0.086, 0.062],
      [0.02, 0.089, 0.081],
      [0.048, 0.078, 0.076],
    ],
    0.013,
    0.0038,
    0.0068,
    true
  );

  // 4. Opposite-side combed locks (character's right / -X side of part line)
  const rightSideLocks: Array<[number, number, number]> = [
    [0.05, 0.034, 0.021],
    [0.024, 0.016, 0.022],
    [-0.006, -0.008, 0.022],
    [-0.036, -0.038, 0.021],
  ];
  rightSideLocks.forEach(([z0, zEnd, w], idx) => {
    addLock(
      `human_v4_hair_part_side_${idx}`,
      [
        [-0.04, 0.088 - idx * 0.003, z0],
        [-0.068, 0.074 - idx * 0.003, z0 - 0.01],
        [-0.085, 0.042, (z0 + zEnd) * 0.5 - 0.014],
        [-0.082, 0.006, zEnd - 0.018],
      ],
      w,
      w * 0.44,
      0.0095,
      idx % 2 === 1
    );
  });

  // 5. Crisp tapered sideburns framing temples & tragus (subtle mature hairline recession)
  const recess = (face.hairlineRecession ?? 0.22) * 0.012;
  [-1, 1].forEach((s) => {
    addLock(
      `human_v4_hair_sideburn_${s < 0 ? 'r' : 'l'}`,
      [
        [s * 0.078, 0.056, 0.038 - recess],
        [s * 0.084, 0.03, 0.032 - recess * 0.6],
        [s * 0.086, 0.004, 0.024],
        [s * 0.083, -0.022, 0.016],
      ],
      0.014,
      0.0045,
      0.0068,
      true
    );
  });

  // 6. Layered rear crown & tapered nape locks (clean silhouette from rear & side profiles)
  const rearCount = quality === 'performance' ? 5 : 8;
  for (let i = 0; i < rearCount; i++) {
    const u = (i / (rearCount - 1)) * 2 - 1; // -1..1 across back
    const xBase = u * 0.072;
    const zCurve = -Math.sqrt(Math.max(0.01, 1 - u * u * 0.72)) * 0.104;
    addLock(
      `human_v4_hair_rear_${i}`,
      [
        [xBase * 0.78, 0.086 - Math.abs(u) * 0.012, zCurve * 0.86],
        [xBase * 0.98, 0.044, zCurve * 1.02],
        [xBase * 0.94, -0.002, zCurve * 0.98],
        [xBase * 0.74, -0.054 - (1 - Math.abs(u)) * 0.012, zCurve * 0.74],
      ],
      0.022,
      0.0095,
      0.0095,
      i % 2 === 0
    );
  }
}

/**
 * Character-independent Project HUMAN (v4) sculptural ribbon hair builder covering
 * all 10 canonical `CharacterHairStyleId` silhouettes without sphere helmet caps.
 * Reuses `buildInvestigatorSculpturalHairGroup` unchanged for `slicked_part`.
 */
export function buildHumanV4HairGroup(params: {
  hairStyle: CharacterHairStyleId;
  hairSwayGroup: THREE.Group;
  face: CharacterFacialBuild;
  hairMat: THREE.Material;
  hairDarkMat: THREE.Material;
  brassMat?: THREE.Material;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const {
    hairStyle,
    hairSwayGroup,
    face,
    hairMat,
    hairDarkMat,
    brassMat,
    quality,
    castShadow,
    trackGeo,
  } = params;

  if (hairStyle === 'slicked_part') {
    buildInvestigatorSculpturalHairGroup({
      hairSwayGroup,
      face,
      hairMat,
      hairDarkMat,
      quality,
      castShadow,
      trackGeo,
    });
    return;
  }

  const segsU = quality === 'performance' ? 7 : quality === 'cinematic' ? 12 : 9;
  const recess = (face.hairlineRecession ?? 0.16) * 0.014;
  const crownLift = ((face.craniumHeight ?? 1) - 1) * 0.012;

  // Tight recessed matte scalp base tucked strictly behind forehead plane
  const isReceding = hairStyle === 'receding_beard';
  const baseGeo = trackGeo(
    new THREE.SphereGeometry(0.083, 18, 14, 0, Math.PI * 2, 0, Math.PI * (isReceding ? 0.56 : 0.62))
  );
  const bPos = baseGeo.attributes.position;
  for (let i = 0; i < bPos.count; i++) {
    const x = bPos.getX(i);
    const y = bPos.getY(i);
    const z = bPos.getZ(i);
    const frontCut = smooth01(isReceding ? -0.01 : 0.005, isReceding ? 0.045 : 0.055, z);
    const yScale = (isReceding ? 1.18 : 1.24) - frontCut * 0.1;
    const ny = Math.max(y * yScale + frontCut * 0.048, frontCut * 0.036);
    bPos.setXYZ(i, x * 0.96, ny, z * 1.16 - 0.014);
  }
  baseGeo.computeVertexNormals();
  const baseScalp = new THREE.Mesh(baseGeo, hairDarkMat);
  baseScalp.name = `human_v4_hair_scalp_${hairStyle}`;
  baseScalp.position.set(0, 0.008 + crownLift, isReceding ? -0.014 : -0.004);
  baseScalp.castShadow = castShadow;
  hairSwayGroup.add(baseScalp);

  const addLock = (
    name: string,
    pts: Array<[number, number, number]>,
    wRoot: number,
    wTip: number,
    thick: number,
    useDark = false
  ) => {
    const geo = trackGeo(
      createHairLockRibbonGeometry(
        pts.map(([x, y, z]) => new THREE.Vector3(x, y + crownLift, z)),
        wRoot,
        wTip,
        thick,
        segsU
      )
    );
    const m = new THREE.Mesh(geo, useDark ? hairDarkMat : hairMat);
    m.name = name;
    m.castShadow = castShadow;
    m.receiveShadow = true;
    hairSwayGroup.add(m);
  };

  const addRearFan = (count: number, bottomY: number, flareZ: number, wRoot = 0.022, thick = 0.009) => {
    for (let i = 0; i < count; i++) {
      const u = (i / Math.max(1, count - 1)) * 2 - 1;
      const xBase = u * 0.074;
      const zCurve = -Math.sqrt(Math.max(0.01, 1 - u * u * 0.7)) * 0.104;
      addLock(
        `human_v4_hair_rear_${i}`,
        [
          [xBase * 0.78, 0.088 - Math.abs(u) * 0.012, zCurve * 0.86],
          [xBase * 0.99, 0.04, zCurve * 1.01],
          [xBase * 0.96, (0.04 + bottomY) * 0.5, zCurve * (0.98 + flareZ * 0.45)],
          [xBase * 0.78, bottomY - (1 - Math.abs(u)) * 0.01, zCurve * (0.76 + flareZ)],
        ],
        wRoot,
        wRoot * 0.44,
        thick,
        i % 2 === 0
      );
    }
  };

  const addSideburns = (endY: number, w = 0.014, dark = true) => {
    [-1, 1].forEach((s) => {
      addLock(
        `human_v4_hair_sideburn_${s < 0 ? 'r' : 'l'}`,
        [
          [s * 0.078, 0.056, 0.036 - recess],
          [s * 0.085, 0.028, 0.03 - recess * 0.6],
          [s * 0.087, (0.028 + endY) * 0.5, 0.022],
          [s * 0.083, endY, 0.014],
        ],
        w,
        w * 0.34,
        0.0068,
        dark
      );
    });
  };

  const rearStd = quality === 'performance' ? 5 : 8;

  if (hairStyle === 'police_crop' || hairStyle === 'surveyor_crop' || hairStyle === 'storm_crop') {
    const isStorm = hairStyle === 'storm_crop';
    const isSurveyor = hairStyle === 'surveyor_crop';
    const lift = isStorm ? 0.018 : isSurveyor ? 0.014 : 0.01;
    const sweptCount = 5;
    for (let i = 0; i < sweptCount; i++) {
      const u = (i / (sweptCount - 1)) * 2 - 1;
      const z0 = isSurveyor ? 0.086 : 0.084;
      const sweepX = isSurveyor ? 0.024 : isStorm ? -0.018 : 0.01;
      addLock(
        `human_v4_hair_crop_${i}`,
        [
          [u * 0.062, 0.09 - Math.abs(u) * 0.014, z0 - recess * 0.15],
          [u * 0.066 + sweepX * 0.5, 0.106 + lift - Math.abs(u) * 0.012, 0.026],
          [u * 0.06 + sweepX, 0.092 - Math.abs(u) * 0.015, -0.04],
          [u * 0.052, 0.054, -0.088],
        ],
        0.023,
        0.012,
        isStorm ? 0.0105 : 0.0095,
        i % 2 === 1
      );
    }
    if (isStorm) {
      // Rugged wind-swept front brow tuft
      addLock(
        'human_v4_hair_storm_tuft',
        [
          [0.022, 0.094, 0.068],
          [-0.012, 0.098, 0.086],
          [-0.044, 0.084, 0.078],
        ],
        0.016,
        0.0055,
        0.0088,
        false
      );
    }
    addSideburns(isStorm ? -0.028 : -0.016, 0.0145, true);
    addRearFan(rearStd, -0.046, 0.02, 0.021, 0.008);
    return;
  }

  if (hairStyle === 'swept_temples') {
    for (let i = 0; i < 6; i++) {
      const u = (i / 5) * 2 - 1;
      const side = u < 0 ? -1 : 1;
      addLock(
        `human_v4_hair_temple_sweep_${i}`,
        [
          [u * 0.056, 0.09 - Math.abs(u) * 0.012, 0.046 - recess],
          [u * 0.068 + side * 0.008, 0.104 - Math.abs(u) * 0.012, 0.008],
          [u * 0.072, 0.084 - Math.abs(u) * 0.014, -0.048],
          [u * 0.062, 0.036, -0.092],
        ],
        0.022,
        0.009,
        0.0095,
        i % 2 === 1
      );
    }
    [-1, 1].forEach((s) => {
      addLock(
        `human_v4_hair_wing_${s < 0 ? 'r' : 'l'}`,
        [
          [s * 0.066, 0.076, 0.036 - recess],
          [s * 0.086, 0.056, 0.004],
          [s * 0.089, 0.022, -0.038],
          [s * 0.078, -0.018, -0.068],
        ],
        0.018,
        0.007,
        0.0085,
        false
      );
    });
    addSideburns(-0.024, 0.013, true);
    addRearFan(rearStd, -0.052, 0.04, 0.022, 0.009);
    return;
  }

  if (hairStyle === 'receding_beard') {
    // Mature scholar hairline: sleek swept side-crests & tidy rear nape, open forehead
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 3; i++) {
        addLock(
          `human_v4_hair_scholar_${s < 0 ? 'r' : 'l'}_${i}`,
          [
            [s * (0.048 + i * 0.014), 0.076 - i * 0.018, 0.018 - i * 0.018],
            [s * (0.074 + i * 0.008), 0.058 - i * 0.014, -0.012 - i * 0.014],
            [s * (0.084 + i * 0.002), 0.024 - i * 0.012, -0.048 - i * 0.01],
            [s * (0.074 - i * 0.006), -0.026 - i * 0.006, -0.082],
          ],
          0.021,
          0.008,
          0.009,
          i === 1
        );
      }
    });
    addSideburns(-0.036, 0.014, false);
    addRearFan(rearStd, -0.056, 0.03, 0.022, 0.009);
    return;
  }

  if (hairStyle === 'bob_chignon') {
    // Sleek center-parted locks sweeping gracefully into a sculpted low rear chignon bun
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 5; i++) {
        const t = i / 4;
        addLock(
          `human_v4_hair_bob_chignon_${s < 0 ? 'r' : 'l'}_${i}`,
          [
            [s * 0.006, 0.098 - t * 0.008, 0.076 - t * 0.088],
            [s * (0.052 + t * 0.012), 0.086 - t * 0.01, 0.052 - t * 0.08],
            [s * (0.088 - t * 0.016), 0.028 - t * 0.018, -0.004 - t * 0.068],
            [s * (0.032 - t * 0.014), -0.018, -0.104],
          ],
          0.024,
          0.01,
          0.0108,
          i % 2 === 1
        );
      }
      // Delicate temple framing wisp
      addLock(
        `human_v4_hair_chignon_wisp_${s < 0 ? 'r' : 'l'}`,
        [
          [s * 0.024, 0.09, 0.074],
          [s * 0.068, 0.056, 0.064],
          [s * 0.088, 0.004, 0.024],
          [s * 0.084, -0.044, -0.012],
        ],
        0.015,
        0.0048,
        0.0072,
        false
      );
    });
    // Coiled ribbon chignon knot at nape
    const chignonPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2.6;
      const r = 0.028 * (1 - i / 28);
      chignonPts.push(new THREE.Vector3(Math.cos(a) * r, -0.014 + Math.sin(a) * r * 0.9, -0.118 - Math.sin(i * 0.25) * 0.014));
    }
    const knotGeo = trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(chignonPts), 22, 0.016, 7, false));
    const knotMesh = new THREE.Mesh(knotGeo, hairMat);
    knotMesh.name = 'human_v4_hair_chignon_knot';
    knotMesh.castShadow = castShadow;
    hairSwayGroup.add(knotMesh);

    if (brassMat) {
      const pin = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.0032, 0.0022, 0.125, 8)), brassMat);
      pin.name = 'human_v4_hair_chignon_pin';
      pin.position.set(0.006, -0.01, -0.126);
      pin.rotation.z = 0.68;
      hairSwayGroup.add(pin);
    }
    addRearFan(Math.max(5, rearStd - 1), -0.046, 0.08, 0.021, 0.0088);
    return;
  }

  if (hairStyle === 'layered_bob') {
    // Jaw-length layered asymmetric bob curving softly toward chin
    [-1, 1].forEach((s) => {
      for (let i = 0; i < 4; i++) {
        const zOff = 0.036 - i * 0.028;
        addLock(
          `human_v4_hair_layered_bob_${s < 0 ? 'r' : 'l'}_${i}`,
          [
            [s * 0.016, 0.098 - i * 0.004, zOff],
            [s * (0.068 - i * 0.004), 0.082 - i * 0.006, zOff - 0.008],
            [s * (0.098 - i * 0.008), 0.012, zOff - 0.02],
            [s * (0.086 - i * 0.01), -0.072 - (i === 0 ? 0.012 : 0), zOff - 0.012],
          ],
          0.025,
          0.011,
          0.011,
          i % 2 === 1
        );
      }
    });
    // Swept side-bangs grazing upper brow line
    addLock(
      'human_v4_hair_bob_fringe_0',
      [
        [-0.03, 0.094, 0.056],
        [0.014, 0.092, 0.082],
        [0.052, 0.072, 0.076],
        [0.074, 0.038, 0.054],
      ],
      0.022,
      0.006,
      0.0095,
      false
    );
    addLock(
      'human_v4_hair_bob_fringe_1',
      [
        [-0.036, 0.09, 0.052],
        [-0.004, 0.084, 0.084],
        [0.032, 0.066, 0.082],
      ],
      0.016,
      0.0045,
      0.008,
      true
    );
    addRearFan(rearStd, -0.082, 0.14, 0.024, 0.0105);
    return;
  }

  if (hairStyle === 'tousled_youth') {
    // Expressive textured youthful crown locks with casual parted fringe
    const tufts: Array<{ pts: Array<[number, number, number]>; w: number; t: number; dark?: boolean }> = [
      { pts: [[-0.022, 0.09, 0.03], [0.008, 0.124, 0.048], [0.042, 0.104, 0.066], [0.06, 0.066, 0.064]], w: 0.023, t: 0.012 },
      { pts: [[0.01, 0.094, 0.024], [-0.018, 0.126, 0.042], [-0.054, 0.096, 0.058], [-0.07, 0.056, 0.05]], w: 0.022, t: 0.0115, dark: true },
      { pts: [[-0.044, 0.088, 0.004], [-0.012, 0.128, -0.004], [0.036, 0.114, -0.022], [0.072, 0.068, -0.052]], w: 0.025, t: 0.012 },
      { pts: [[0.038, 0.092, -0.012], [0.002, 0.122, -0.026], [-0.048, 0.1, -0.042], [-0.076, 0.052, -0.064]], w: 0.024, t: 0.011, dark: true },
      { pts: [[-0.014, 0.096, -0.038], [0.008, 0.114, -0.064], [0.028, 0.066, -0.096], [0.022, 0.008, -0.106]], w: 0.024, t: 0.011 },
      { pts: [[-0.028, 0.088, 0.052], [0.002, 0.092, 0.084], [0.034, 0.068, 0.082]], w: 0.018, t: 0.009, dark: true },
      { pts: [[0.016, 0.088, 0.056], [-0.022, 0.082, 0.082], [-0.048, 0.062, 0.074]], w: 0.015, t: 0.008 },
    ];
    tufts.forEach((tf, idx) => addLock(`human_v4_hair_tousled_${idx}`, tf.pts, tf.w, tf.w * 0.34, tf.t, tf.dark));
    addSideburns(-0.024, 0.015, false);
    addRearFan(rearStd, -0.058, 0.08, 0.023, 0.01);
    return;
  }

  // Fallback & `spectral_swept`: sleek dramatic backward-swept echo locks
  for (let i = 0; i < 7; i++) {
    const u = (i / 6) * 2 - 1;
    addLock(
      `human_v4_hair_spectral_${i}`,
      [
        [u * 0.058, 0.092 - Math.abs(u) * 0.014, 0.088],
        [u * 0.066, 0.112 - Math.abs(u) * 0.014, 0.02],
        [u * 0.068, 0.09 - Math.abs(u) * 0.018, -0.06],
        [u * 0.058, 0.036, -0.118 - (1 - Math.abs(u)) * 0.018],
      ],
      0.022,
      0.007,
      0.0105,
      i % 2 === 1
    );
  }
  addSideburns(-0.028, 0.013, true);
  addRearFan(rearStd, -0.068, 0.18, 0.022, 0.0095);
}

// ============================================================================
// Handcrafted Painterly Material Set (Zero Plastic Gloss!)
// ============================================================================

export interface HumanV4Materials {
  skinMat: THREE.MeshStandardMaterial;
  skinShadowMat: THREE.MeshStandardMaterial;
  lipMat: THREE.MeshStandardMaterial;
  mouthCreaseMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
  hairDarkMat: THREE.MeshStandardMaterial;
  woolCoatMat: THREE.MeshStandardMaterial;
  woolInnerMat: THREE.MeshStandardMaterial;
  woolLapelMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  tieMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
  buttonMat: THREE.MeshStandardMaterial;
  faceTextures: PainterlyFaceTextureSet;
  materialsToDispose: THREE.Material[];
  dispose: () => void;
}

/**
 * Creates calibrated matte painterly materials for the Investigator 1986 Version B
 * handcrafted prototype. Explicitly avoids clearcoat/plastic gloss on skin & wool.
 */
export function createHumanV4Materials(
  spec: ResolvedCharacterArtSpec,
  baseMats: CharacterPbrMaterials,
  quality: GraphicsPreset,
  isEcho: boolean
): HumanV4Materials {
  const toDispose: THREE.Material[] = [];
  const track = <T extends THREE.Material>(m: T): T => {
    toDispose.push(m);
    return m;
  };

  const faceTextures = createPainterlyFaceTextures(spec, quality);

  // Matte painterly skin — zero clearcoat, zero emissive glow, UV-mapped shading zones
  const skinMat = track(
    new THREE.MeshStandardMaterial({
      color: faceTextures.albedo ? 0xffffff : spec.skinHex,
      ...(faceTextures.albedo ? { map: faceTextures.albedo } : {}),
      ...(faceTextures.roughness ? { roughnessMap: faceTextures.roughness } : {}),
      ...(faceTextures.normal ? { normalMap: faceTextures.normal, normalScale: new THREE.Vector2(0.18, 0.18) } : {}),
      roughness: 0.92,
      metalness: 0.0,
      transparent: isEcho,
      opacity: isEcho ? 0.8 : 1.0,
    })
  );

  const skinShadowMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.skinHex).lerp(new THREE.Color(spec.skinUndertoneHex), 0.36).multiplyScalar(0.84),
      roughness: 0.88,
      metalness: 0.0,
      transparent: isEcho,
      opacity: isEcho ? 0.8 : 1.0,
    })
  );

  const lipMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.lipHex).multiplyScalar(0.9),
      roughness: 0.64,
      metalness: 0.0,
    })
  );

  const mouthCreaseMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x261816,
      roughness: 0.95,
      metalness: 0.0,
    })
  );

  const hairBaseCol = new THREE.Color(spec.hairHex);
  const echoTint = new THREE.Color('#64d2ff');
  const hairMat = track(
    new THREE.MeshStandardMaterial({
      color: isEcho
        ? hairBaseCol.clone().lerp(echoTint, 0.28)
        : hairBaseCol.clone().multiplyScalar(1.12),
      roughness: 0.72,
      metalness: 0.06,
      side: THREE.DoubleSide,
      transparent: isEcho,
      opacity: isEcho ? 0.82 : 1.0,
    })
  );
  const hairDarkMat = track(
    new THREE.MeshStandardMaterial({
      color: isEcho
        ? hairBaseCol.clone().lerp(echoTint, 0.22).multiplyScalar(0.75)
        : hairBaseCol.clone().multiplyScalar(0.68),
      roughness: 0.84,
      metalness: 0.02,
      side: THREE.DoubleSide,
      transparent: isEcho,
      opacity: isEcho ? 0.82 : 1.0,
    })
  );

  // Heavy brushed wool / tailored coat (matte with subtle fabric weave reuse from baseMats)
  const coatCol = new THREE.Color(spec.coatHex);
  const woolCoatMat = track(
    new THREE.MeshStandardMaterial({
      color: isEcho ? coatCol.clone().lerp(echoTint, 0.26) : coatCol,
      ...(baseMats.coatMat.map ? { map: baseMats.coatMat.map } : {}),
      ...(baseMats.coatMat.bumpMap ? { bumpMap: baseMats.coatMat.bumpMap, bumpScale: 0.0032 } : {}),
      roughness: 0.9,
      metalness: 0.02,
      side: THREE.FrontSide,
      transparent: isEcho,
      opacity: isEcho ? 0.78 : 1.0,
    })
  );
  const woolInnerMat = track(
    new THREE.MeshStandardMaterial({
      color: isEcho
        ? coatCol.clone().multiplyScalar(0.58).lerp(echoTint, 0.2)
        : coatCol.clone().multiplyScalar(0.52),
      roughness: 0.94,
      metalness: 0.0,
      side: THREE.FrontSide,
      transparent: isEcho,
      opacity: isEcho ? 0.76 : 1.0,
    })
  );
  const woolLapelMat = track(
    new THREE.MeshStandardMaterial({
      color: isEcho
        ? coatCol.clone().lerp(echoTint, 0.34)
        : coatCol.clone().lerp(new THREE.Color(spec.coatSheenHex), 0.24),
      ...(baseMats.coatMat.bumpMap ? { bumpMap: baseMats.coatMat.bumpMap, bumpScale: 0.0024 } : {}),
      roughness: 0.86,
      metalness: 0.03,
      transparent: isEcho,
      opacity: isEcho ? 0.8 : 1.0,
    })
  );

  const shirtMat = track(
    new THREE.MeshStandardMaterial({
      color: isEcho ? 0x9cbec8 : 0xc2c8cc,
      roughness: 0.88,
      metalness: 0.0,
      transparent: isEcho,
      opacity: isEcho ? 0.78 : 1.0,
    })
  );
  const tieMat = track(
    new THREE.MeshStandardMaterial({
      color: isEcho ? 0x1e4d5e : 0x1e2b36,
      roughness: 0.78,
      metalness: 0.04,
      transparent: isEcho,
      opacity: isEcho ? 0.8 : 1.0,
    })
  );
  const leatherMat = track(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(spec.leatherHex).multiplyScalar(0.95),
      roughness: 0.62,
      metalness: 0.08,
      transparent: isEcho,
      opacity: isEcho ? 0.82 : 1.0,
    })
  );
  const buttonMat = track(
    new THREE.MeshStandardMaterial({
      color: 0x18171a,
      roughness: 0.45,
      metalness: 0.14,
    })
  );

  return {
    skinMat,
    skinShadowMat,
    lipMat,
    mouthCreaseMat,
    hairMat,
    hairDarkMat,
    woolCoatMat,
    woolInnerMat,
    woolLapelMat,
    shirtMat,
    tieMat,
    leatherMat,
    buttonMat,
    faceTextures,
    materialsToDispose: toDispose,
    dispose: () => {
      for (const m of toDispose) {
        try {
          m.dispose();
        } catch {
          // ignore
        }
      }
      // Face textures are cached globally by spec hash; caller does not force-dispose shared cache
    },
  };
}
