import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type { CharacterFacialBuild, CharacterHairStyleId } from './characterArtBible';

/**
 * Canonical facial blend-shape names authored directly onto mid-poly character head meshes.
 * Driven smoothly in hardware by `locomotionBlender.applyMotionTargetsToRig`.
 * First 5 names remain frozen in order for v1.49.x compatibility; 5 added for v1.54.1 Faces of Blackwood.
 */
export const CHARACTER_MORPH_TARGET_NAMES = [
  'brow_raise',
  'brow_furrow',
  'cheek_squint',
  'jaw_open',
  'mouth_frown',
  'mouth_smile',
  'brow_concern',
  'lid_close',
  'nose_sneer',
  'lip_press',
] as const;

export type CharacterMorphTargetName = (typeof CHARACTER_MORPH_TARGET_NAMES)[number];

/** Smoothstep helper clamped to 0..1 */
function smooth01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0 || 1e-6)));
  return t * t * (3 - 2 * t);
}

/** Symmetric Gaussian falloff around (cx, cy, cz) with radii (rx, ry, rz). */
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

function headQualitySegments(quality: GraphicsPreset): { w: number; h: number } {
  if (quality === 'performance') return { w: 18, h: 14 };
  if (quality === 'cinematic') return { w: 38, h: 30 };
  return { w: 28, h: 22 };
}

/**
 * Shared exact sculpted head surface point in `headGroup` local meters given a unit sphere direction.
 * Used identically by the head mesh, hair cap clearance enforcement, facial hair fitting, and QA checks
 * so scalp shells, brows, eyes, and lips never clip or Z-fight against the skin.
 */
export function computeHeadSurfacePoint(
  ux: number,
  uy: number,
  uz: number,
  face: CharacterFacialBuild
): [number, number, number] {
  const ax = Math.abs(ux);
  const jawW = face.jawWidth;
  const jawH = face.jawHeight;
  const cheek = face.cheekboneProminence;
  const noseL = face.noseLength;
  const noseW = face.noseWidth;
  const fWidth = face.faceWidth ?? 1.0;
  const chinW = face.chinWidth ?? 1.0;
  const chinProj = face.chinProjection ?? 1.0;
  const fhHeight = face.foreheadHeight ?? 1.0;
  const eyeSp = face.eyeSpacing ?? 1.0;
  const eyeDepth = face.eyeDepth ?? 1.0;
  const asym = face.asymmetry ?? 0.0;
  const wrinkle = face.ageWrinkleDepth ?? 0.3;
  const craniumH = face.craniumHeight ?? 1.0;
  const craniumW = face.craniumWidth ?? 1.0;
  const templeW = face.templeWidth ?? 1.0;
  const cheekH = face.cheekboneHeight ?? 0.0;
  const cheekFull = face.cheekFullness ?? 1.0;
  const jawAngleBias = face.jawAngle ?? 0.0;

  // Base anatomical ovoid proportions (individually shaped cranium, never a uniformly scaled sphere)
  let x = ux * 0.092 * fWidth * craniumW * (0.94 + 0.06 * jawW);
  let y = uy * 0.125 * (uy > 0 ? (0.96 + fhHeight * 0.04) * craniumH : 1.0);
  let z = uz * 0.107;

  // Fuller occipital back of skull for believable profile silhouette
  if (uz < 0) {
    const occiput = smooth01(-0.08, -0.82, uz) * smooth01(-0.32, 0.52, uy);
    z -= occiput * 0.017;
    x *= 1 + occiput * 0.035;
  }

  // Natural slight narrowing/widening at temples above zygomatic arch
  const templeMask =
    smooth01(0.14, 0.48, uy) *
    smooth01(0.92, 0.56, uy) *
    smooth01(0.28, 0.78, ax) *
    smooth01(-0.05, 0.55, uz);
  x -= Math.sign(ux) * templeMask * (0.0075 - (templeW - 1) * 0.045);

  // Subtle cranium parietal fullness behind temples
  const parietal = gauss3(ax, uy, uz, 0.68, 0.46, -0.25, 0.36, 0.34, 0.42);
  x += Math.sign(ux) * parietal * 0.0055 * craniumW;

  // Sculpted lower face: mandibular taper, gonion jaw angle & chin projection
  if (uy < 0.08) {
    const lowerT = smooth01(0.08, -0.94, uy);
    const chinBias = smooth01(-0.45, -0.96, uy) * (1 - chinW) * 0.16;
    const jawTaper = Math.max(0.42, 1 - lowerT * (0.37 - (jawW - 1) * 0.22 - jawAngleBias * 0.08 + chinBias));
    x *= jawTaper;

    // Defined chin length
    y -= lowerT * (0.016 + (jawH - 1) * 0.017);

    // Forward mental protuberance (chin tip)
    const frontChin = gauss3(ax, uy, uz, 0, -0.78, 0.62, 0.3 + (chinW - 1) * 0.09, 0.25, 0.42);
    z += frontChin * 0.02 * chinProj;

    // Tuck submental neck floor cleanly under mandible
    if (uz < 0.28 && uy < -0.45) {
      z += smooth01(-0.45, -0.96, uy) * smooth01(0.28, -0.48, uz) * 0.032;
    }

    // Distinct gonion jaw corner driven by jawWidth + jawAngle
    const jawCorner = gauss3(ax, uy, uz, 0.72, -0.44, 0.14, 0.24, 0.21, 0.3);
    x += Math.sign(ux) * jawCorner * (0.0135 * jawW + jawAngleBias * 0.008);
  }

  // Front facial planes & orbital architecture
  if (uz > 0.12) {
    // Broad sculpted frontal bone (slightly flatter/stronger than toy sphere)
    const forehead = gauss3(ax, uy, uz, 0, 0.48, 0.82, 0.56, 0.3, 0.4);
    z += forehead * 0.0085 * fhHeight;

    // Subtle horizontal forehead creases for mature/elder identities
    if (wrinkle > 0.42 && uy > 0.34 && uy < 0.62 && ax < 0.5) {
      const fMask = (1 - smooth01(0.28, 0.5, ax)) * Math.sin(((uy - 0.34) / 0.28) * Math.PI);
      z -= Math.cos((uy - 0.36) * 58) * 0.00095 * (wrinkle - 0.35) * fMask;
    }

    // Subtle frontal bossing above temples
    const boss = gauss3(ax, uy, uz, 0.34, 0.5, 0.78, 0.26, 0.18, 0.3);
    z += boss * 0.0035;

    // Supraorbital brow ridge framing eye sockets
    const browX = 0.33 * eyeSp;
    const brow = gauss3(ax, uy, uz, browX, 0.25, 0.88, 0.32, 0.095, 0.25);
    z += brow * (0.0105 + (face.browThickness - 1) * 0.0045);

    // Subtle glabella vertical tension plane between brows
    const glabella = gauss3(ax, uy, uz, 0, 0.23, 0.96, 0.09, 0.09, 0.18);
    z -= glabella * (0.002 + wrinkle * 0.0024);

    // Recessed anatomical eye sockets (orbital hollows — crisp noir shadow shelf under brow)
    const socket = gauss3(ax, uy, uz, 0.33 * eyeSp, 0.09, 0.92, 0.18, 0.125, 0.23);
    z -= socket * 0.0195 * eyeDepth;

    // Subtle infraorbital rim + age tear-trough hollow beneath socket
    const lowerRim = gauss3(ax, uy, uz, 0.33 * eyeSp, -0.055, 0.9, 0.17, 0.055, 0.22);
    z += lowerRim * 0.0038;
    if (wrinkle > 0.35) {
      const trough = gauss3(ax, uy, uz, 0.28 * eyeSp, -0.085, 0.91, 0.13, 0.048, 0.18);
      z -= trough * (wrinkle - 0.3) * 0.0036;
    }

    // Pronounced zygomatic cheekbones shifted vertically by `cheekboneHeight`
    const cheekY = -0.09 + cheekH * 0.12;
    const cheekBone = gauss3(ax, uy, uz, 0.56, cheekY, 0.74, 0.27, 0.16, 0.28);
    z += cheekBone * 0.013 * cheek;
    x += Math.sign(ux) * cheekBone * 0.0105 * cheek;

    // Buccal fullness/hollow beneath cheekbone (youthful fullness vs mature gauntness)
    const hollow = gauss3(ax, uy, uz, 0.54, -0.37, 0.66, 0.23, 0.18, 0.26);
    const fullnessDelta = (cheekFull - 1.0) * 0.011;
    x -= Math.sign(ux) * hollow * (0.0068 + wrinkle * 0.0022 - fullnessDelta);
    z -= hollow * (0.005 + wrinkle * 0.002 - fullnessDelta * 0.75);

    // Integrated nose bridge root leading seamlessly into nose mesh
    const bridgeRoot = gauss3(ax, uy, uz, 0, 0.11, 0.96, 0.115, 0.19, 0.2);
    z += bridgeRoot * 0.014 * noseL;

    // Orbicularis oris muzzle mound + delicate philtrum dimple
    const muzzle = gauss3(ax, uy, uz, 0, -0.45, 0.88, 0.29, 0.17, 0.25);
    z += muzzle * 0.0102;
    const philtrum = gauss3(ax, uy, uz, 0, -0.32, 0.93, 0.048, 0.072, 0.16);
    z -= philtrum * 0.0028;

    // Age-driven nasolabial fold crease flanking mouth mound
    const nasolabial = gauss3(ax, uy, uz, 0.26, -0.35, 0.85, 0.075, 0.19, 0.2);
    z -= nasolabial * (0.0026 + wrinkle * 0.0046);

    // Mentolabial chin sulcus dividing lower lip from chin tip
    const chinDip = gauss3(ax, uy, uz, 0, -0.62, 0.82, 0.21, 0.072, 0.22);
    z -= chinDip * 0.006;

    // Nasal alar width flare
    if (noseW > 0.96) {
      const ala = gauss3(ax, uy, uz, 0.16, -0.18, 0.95, 0.1, 0.08, 0.16);
      x += Math.sign(ux) * ala * (noseW - 0.96) * 0.009;
    }
  }

  // Subtle organic human asymmetry so no face reads as a sterile mirror
  if (asym !== 0 && uz > -0.2) {
    const cheekAsym = gauss3(ux, uy, uz, 0.45, -0.08, 0.72, 0.4, 0.28, 0.4);
    const browAsym = gauss3(ux, uy, uz, -0.32, 0.24, 0.86, 0.3, 0.14, 0.3);
    y += browAsym * asym * 0.0018;
    x += cheekAsym * asym * 0.0016;
    z += gauss3(ux, uy, uz, -0.5, -0.45, 0.4, 0.3, 0.25, 0.35) * asym * 0.0012;
  }

  return [x, y + 0.148, z + 0.004];
}

/**
 * Builds a sculpted mid-poly human head centered at local origin matching the rig's
 * canonical head frame (`y` ≈ 0.02..0.28, front facing `+Z`) with 10 GPU facial morph targets.
 */
export function createSculptedHeadGeometry(
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const { w, h } = headQualitySegments(quality);
  const geo = new THREE.SphereGeometry(0.116, w, h);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  const morphTargets: Record<CharacterMorphTargetName, Float32Array> | null =
    quality === 'performance'
      ? null
      : {
          brow_raise: new Float32Array(pos.count * 3),
          brow_furrow: new Float32Array(pos.count * 3),
          cheek_squint: new Float32Array(pos.count * 3),
          jaw_open: new Float32Array(pos.count * 3),
          mouth_frown: new Float32Array(pos.count * 3),
          mouth_smile: new Float32Array(pos.count * 3),
          brow_concern: new Float32Array(pos.count * 3),
          lid_close: new Float32Array(pos.count * 3),
          nose_sneer: new Float32Array(pos.count * 3),
          lip_press: new Float32Array(pos.count * 3),
        };

  const eyeSp = face.eyeSpacing ?? 1.0;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.116;
    const uy = pos.getY(i) / 0.116;
    const uz = pos.getZ(i) / 0.116;
    const ax = Math.abs(ux);

    const [x, fy, fz] = computeHeadSurfacePoint(ux, uy, uz, face);
    pos.setXYZ(i, x, fy, fz);

    if (morphTargets) {
      const idx = i * 3;
      const bX = 0.33 * eyeSp;

      // 0: brow_raise
      const wBrow = gauss3(ax, uy, uz, bX, 0.25, 0.88, 0.34, 0.14, 0.28);
      morphTargets.brow_raise[idx] = x;
      morphTargets.brow_raise[idx + 1] = fy + wBrow * 0.0085;
      morphTargets.brow_raise[idx + 2] = fz + wBrow * 0.0022;

      // 1: brow_furrow (corrugator pull down + inward)
      const wInnerBrow = gauss3(ax, uy, uz, 0.19 * eyeSp, 0.24, 0.92, 0.21, 0.125, 0.26);
      morphTargets.brow_furrow[idx] = x - Math.sign(ux) * wInnerBrow * 0.0042;
      morphTargets.brow_furrow[idx + 1] = fy - wInnerBrow * 0.0074;
      morphTargets.brow_furrow[idx + 2] = fz + wInnerBrow * 0.003;

      // 2: cheek_squint
      const wCheek = gauss3(ax, uy, uz, 0.44, -0.05, 0.82, 0.25, 0.15, 0.28);
      morphTargets.cheek_squint[idx] = x;
      morphTargets.cheek_squint[idx + 1] = fy + wCheek * 0.0064;
      morphTargets.cheek_squint[idx + 2] = fz + wCheek * 0.0038;

      // 3: jaw_open
      const wJaw =
        smooth01(-0.36, -0.84, uy) *
        smooth01(-0.08, 0.56, uz) *
        (1 - smooth01(0.64, 1.0, ax) * 0.36);
      morphTargets.jaw_open[idx] = x;
      morphTargets.jaw_open[idx + 1] = fy - wJaw * 0.0145;
      morphTargets.jaw_open[idx + 2] = fz - wJaw * 0.0042;

      // 4: mouth_frown
      const wCorner = gauss3(ax, uy, uz, 0.25, -0.45, 0.88, 0.14, 0.115, 0.2);
      morphTargets.mouth_frown[idx] = x;
      morphTargets.mouth_frown[idx + 1] = fy - wCorner * 0.006;
      morphTargets.mouth_frown[idx + 2] = fz - wCorner * 0.0012;

      // 5: mouth_smile (restrained zygomaticus corner lift)
      morphTargets.mouth_smile[idx] = x + Math.sign(ux) * wCorner * 0.0032;
      morphTargets.mouth_smile[idx + 1] = fy + wCorner * 0.0056;
      morphTargets.mouth_smile[idx + 2] = fz + wCorner * 0.0022;

      // 6: brow_concern (medial inner brow lift for concern/grief/fear)
      const wMedial = gauss3(ax, uy, uz, 0.15 * eyeSp, 0.25, 0.94, 0.16, 0.11, 0.24);
      morphTargets.brow_concern[idx] = x - Math.sign(ux) * wMedial * 0.0018;
      morphTargets.brow_concern[idx + 1] = fy + wMedial * 0.0072;
      morphTargets.brow_concern[idx + 2] = fz + wMedial * 0.0018;

      // 7: lid_close (upper orbital rim softness during blink & fatigue droop)
      const wLid = gauss3(ax, uy, uz, bX, 0.14, 0.92, 0.18, 0.09, 0.22);
      morphTargets.lid_close[idx] = x;
      morphTargets.lid_close[idx + 1] = fy - wLid * 0.0046;
      morphTargets.lid_close[idx + 2] = fz + wLid * 0.0016;

      // 8: nose_sneer (subtle upper lip / alar lift for suspicion/determination)
      const wSneer = gauss3(ax, uy, uz, 0.17, -0.22, 0.94, 0.11, 0.1, 0.18);
      morphTargets.nose_sneer[idx] = x + Math.sign(ux) * wSneer * 0.0014;
      morphTargets.nose_sneer[idx + 1] = fy + wSneer * 0.0044;
      morphTargets.nose_sneer[idx + 2] = fz + wSneer * 0.0016;

      // 9: lip_press (subtle inward compression for tense/determined restraint)
      const wPress = gauss3(ax, uy, uz, 0, -0.45, 0.92, 0.28, 0.09, 0.2);
      morphTargets.lip_press[idx] = x;
      morphTargets.lip_press[idx + 1] = fy + (uy < -0.45 ? 0.0022 : -0.0022) * wPress;
      morphTargets.lip_press[idx + 2] = fz - wPress * 0.0036;
    }
  }

  geo.computeVertexNormals();

  if (morphTargets) {
    geo.morphAttributes.position = CHARACTER_MORPH_TARGET_NAMES.map((name) => {
      const attr = new THREE.BufferAttribute(morphTargets[name], 3);
      attr.name = name;
      return attr;
    });
    geo.morphTargetsRelative = false;
    geo.userData.morphTargetNames = [...CHARACTER_MORPH_TARGET_NAMES];
  }

  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds a smooth sculpted nose (bridge curve, dorsum, rounded tip cartilage, subtle alar wings)
 * integrated cleanly onto the sculpted mid-poly face. Backward-compatible with legacy numeric args.
 */
export function createSculptedNoseGeometry(
  faceOrWidth: CharacterFacialBuild | number,
  noseLengthOrQuality?: number | GraphicsPreset,
  maybeQuality?: GraphicsPreset
): THREE.BufferGeometry {
  const isFaceObj = typeof faceOrWidth === 'object';
  const noseWidth = isFaceObj ? faceOrWidth.noseWidth : faceOrWidth;
  const noseLength = isFaceObj ? faceOrWidth.noseLength : (typeof noseLengthOrQuality === 'number' ? noseLengthOrQuality : 1);
  const bridgeCurve = isFaceObj ? (faceOrWidth.noseBridgeCurve ?? 0) : 0;
  const nostrilFlare = isFaceObj ? (faceOrWidth.nostrilFlare ?? 1) : 1;
  const noseProj = isFaceObj ? (faceOrWidth.noseProjection ?? 1) : 1;
  const quality: GraphicsPreset = isFaceObj
    ? (typeof noseLengthOrQuality === 'string' ? noseLengthOrQuality : 'balanced')
    : (maybeQuality ?? 'balanced');

  const seg = quality === 'performance' ? 9 : quality === 'cinematic' ? 16 : 12;
  const geo = new THREE.SphereGeometry(0.022, seg, seg);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.022;
    const uy = pos.getY(i) / 0.022;
    const uz = pos.getZ(i) / 0.022;
    const ax = Math.abs(ux);

    const topT = smooth01(-0.1, 1.0, uy);
    const botT = smooth01(0.05, -0.88, uy);
    const widthProfile = (0.52 + botT * 0.58 - topT * 0.28) * noseWidth;
    let x = ux * 0.0155 * widthProfile;
    let y = uy * 0.03 * noseLength;
    let z = uz * 0.0185 * (0.85 + noseProj * 0.15);

    if (uz > 0) {
      // Natural slope down nasal dorsum + sculpted Roman/straight/upturned bridge curvature
      const tipSlope = smooth01(0.95, -0.45, uy);
      const bridgeBump = Math.exp(-Math.pow((uy - 0.18) / 0.36, 2)) * bridgeCurve * 0.0068;
      z += tipSlope * 0.0165 * noseLength * noseProj + bridgeBump;
      // Defined nasal tip & gentle columella undercut
      if (uy < -0.5) {
        const under = smooth01(-0.5, -0.95, uy);
        z *= 1 - under * 0.26;
      }
    }
    // Defined alar nostril wings at lower outer edges
    const wing = gauss3(ax, uy, uz, 0.78, -0.54, 0.08, 0.34, 0.28, 0.42);
    x += Math.sign(ux) * wing * 0.0062 * noseWidth * nostrilFlare;
    // Slight crease groove above nostril wing
    const alarCrease = gauss3(ax, uy, uz, 0.65, -0.3, 0.15, 0.22, 0.16, 0.3);
    x -= Math.sign(ux) * alarCrease * 0.0018;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted upper + lower lips with natural Cupid's bow, philtrum peak, and fuller lower lip.
 */
export function createSculptedLipsGeometry(
  quality: GraphicsPreset,
  face?: CharacterFacialBuild
): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 10 : quality === 'cinematic' ? 18 : 14;
  const full = face?.lipFullness ?? 0.95;
  const mw = face?.mouthWidth ?? 1.0;
  const geo = new THREE.SphereGeometry(0.024, seg, Math.max(8, Math.round(seg * 0.7)));
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.024;
    const uy = pos.getY(i) / 0.024;
    const uz = pos.getZ(i) / 0.024;
    const ax = Math.abs(ux);

    const x = ux * 0.03 * mw;
    const bowDip = uy > 0 ? Math.exp(-Math.pow(ax / 0.22, 2)) * 0.002 * full : 0;
    const lowerFull = uy < 0 ? 1.18 : 0.92;
    const cornerTaper = 1 - smooth01(0.45, 1.0, ax) * 0.52;
    const y = uy * 0.0102 * full * lowerFull * cornerTaper - bowDip;
    // Slight inward wrap along muzzle curvature + crisp center vermilion ridge
    const vermilion = uz > 0 ? Math.exp(-Math.pow(ayCenter(uy) / 0.35, 2)) * 0.0022 : 0;
    const z = uz * 0.01 - ax * ax * 0.0085 + vermilion;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function ayCenter(uy: number): number {
  return Math.abs(uy);
}

/**
 * Builds a thin recessed dark mouth parting line sitting cleanly across the center of the lips
 * so character mouths remain legible under bright studio lighting & gameplay distances.
 */
export function createSculptedMouthCreaseGeometry(
  quality: GraphicsPreset,
  face?: CharacterFacialBuild
): THREE.BufferGeometry {
  const mw = face?.mouthWidth ?? 1.0;
  const seg = quality === 'performance' ? 8 : 14;
  const geo = new THREE.CapsuleGeometry(0.0017, 0.044 * mw, 3, seg);
  geo.rotateZ(Math.PI / 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const nx = x / (0.024 * mw);
    // Curve gently back to hug muzzle arc and subtly bow corners slightly downward
    pos.setY(i, pos.getY(i) - nx * nx * 0.0015);
    pos.setZ(i, pos.getZ(i) - nx * nx * 0.0068);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an arched, tapered anatomical eyebrow ribbon hugging the curved supraorbital ridge
 * (replaces blocky horizontal rectangles from earlier character versions).
 */
export function createSculptedEyebrowGeometry(
  thickness: number,
  quality: GraphicsPreset,
  side: 'left' | 'right',
  browArch = 0
): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 6 : 12;
  const geo = new THREE.BoxGeometry(0.036, 0.0072 * thickness, 0.0095, seg, 2, 2);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const dir = side === 'left' ? -1 : 1; // -1 = outer lateral temple for left brow
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    // t = 0 medial inner head, t = 1 lateral tail
    const t = Math.max(0, Math.min(1, ((x * dir) / 0.018 + 1) * 0.5));
    const archAmp = 0.0048 + browArch * 0.0055;
    const archY = Math.sin(t * Math.PI * 0.92) * archAmp - t * 0.0018;
    const taper = 1.0 - smooth01(0.45, 1.0, t) * 0.58;
    const curveZ = -t * t * 0.0095;
    pos.setXYZ(i, x, pos.getY(i) * taper + archY, pos.getZ(i) * (0.75 + 0.25 * taper) + curveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth sculpted outer ear silhouette with soft helix rim & tapered earlobe.
 */
export function createSculptedEarGeometry(quality: GraphicsPreset, earScale = 1): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 8 : 12;
  const geo = new THREE.SphereGeometry(0.02, seg, seg);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.02;
    const uy = pos.getY(i) / 0.02;
    const uz = pos.getZ(i) / 0.02;
    const lobeTaper = uy < 0 ? 0.72 + (1 + uy) * 0.28 : 1.04;
    const helix = smooth01(0.25, 0.95, Math.hypot(uy * 0.9, uz)) * (uz < 0 ? 0.0022 : 0.0008);
    pos.setXYZ(
      i,
      (ux * 0.0085 + Math.sign(ux) * helix) * earScale,
      uy * 0.027 * earScale,
      uz * 0.016 * lobeTaper * earScale
    );
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds sculpted jaw-hugging facial hair (`stubble`, `weathered_stubble`, `trimmed_mustache`, `full_beard`)
 * sampled directly against `computeHeadSurfacePoint` so beards never float or clip the chin.
 */
export function createSculptedFacialHairGeometry(
  kind: CharacterFacialBuild['facialHair'],
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry | null {
  if (kind === 'none') return null;
  const seg = quality === 'performance' ? 12 : quality === 'cinematic' ? 24 : 18;

  if (kind === 'trimmed_mustache') {
    const geo = new THREE.CapsuleGeometry(0.0065, 0.036 * (face.mouthWidth ?? 1), 3, seg);
    geo.rotateZ(Math.PI / 2);
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const nx = x / 0.026;
      pos.setY(i, pos.getY(i) * 0.72 - nx * nx * 0.005);
      pos.setZ(i, pos.getZ(i) * 0.65 - nx * nx * 0.0095);
    }
    geo.computeVertexNormals();
    return geo;
  }

  // Shell conforming tightly to lower mandible / chin / jaw sides
  const geo = new THREE.SphereGeometry(0.116, seg, Math.max(8, Math.round(seg * 0.7)), -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.56, Math.PI * 0.42);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  const isFull = kind === 'full_beard';
  const offsetOut = isFull ? 0.0085 : 0.0022;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.116;
    const uy = pos.getY(i) / 0.116;
    const uz = pos.getZ(i) / 0.116;
    // Rotate sphere patch forward so +Z faces chin front
    const rx = Math.sin(Math.atan2(ux, uz) + Math.PI * 0.5) * Math.hypot(ux, uz);
    const rz = Math.cos(Math.atan2(ux, uz) + Math.PI * 0.5) * Math.hypot(ux, uz);
    const [sx, sy, sz] = computeHeadSurfacePoint(rx, uy, Math.abs(rz) < 0.05 ? 0.05 : Math.abs(rz), face);
    const beardDrop = isFull ? smooth01(-0.55, -0.95, uy) * 0.014 : 0;
    const norm = Math.hypot(sx, sz - 0.004) || 1e-6;
    const ox = (sx / norm) * offsetOut;
    const oz = ((sz - 0.004) / norm) * offsetOut;
    pos.setXYZ(i, sx + ox, sy - beardDrop, sz + oz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomical tapered neck bridging the skull base smoothly down into the coat collar,
 * with subtle sternocleidomastoid ridges & suprasternal notch.
 */
export function createSculptedNeckTransitionGeometry(
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 10 : quality === 'cinematic' ? 20 : 16;
  const hSeg = quality === 'performance' ? 4 : 8;
  const jawW = face.jawWidth ?? 1.0;
  const neckW = face.neckWidth ?? 1.0;
  const rTop = 0.044 * (0.94 + jawW * 0.08) * neckW;
  const rBot = 0.064 * (0.94 + jawW * 0.08) * neckW;
  const geo = new THREE.CylinderGeometry(rTop, rBot, 0.125, seg, hSeg, false);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    let x = pos.getX(i);
    const y = pos.getY(i);
    let z = pos.getZ(i);
    const t = (y + 0.0625) / 0.125; // 0 = collarbone base, 1 = skull base
    const ang = Math.atan2(x, z);
    // Subtle V-shaped sternocleidomastoid tendon definition along front/sides
    const scm = Math.exp(-Math.pow((Math.abs(ang) - (0.55 + t * 0.35)) / 0.32, 2)) * (1 - t * 0.35);
    const throatNotch = t < 0.35 ? Math.exp(-Math.pow(ang / 0.45, 2)) * (1 - t / 0.35) : 0;
    const adams = jawW >= 0.96 ? gauss3(ang, t, 0, 0, 0.56, 0, 0.25, 0.16, 1) * 0.0045 : 0;
    x *= 0.95 + (1 - t) * 0.08;
    z = z * 1.03 + scm * 0.0028 - throatNotch * 0.004 + adams;
    // Gently shift upper neck slightly forward matching human cervical lordosis
    z += t * 0.008;
    pos.setXYZ(i, x, y + 0.025, z - 0.008);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Smooth anatomical lathe limb / torso / neck / sleeve builder with optional elliptical cross-section.
 */
export function createAnatomicalLatheGeometry(
  profile: Array<[radius: number, y: number]>,
  radialSegments: number,
  scaleX = 1,
  scaleZ = 1
): THREE.LatheGeometry {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(0.001, r), y));
  const geo = new THREE.LatheGeometry(pts, radialSegments);
  if (scaleX !== 1 || scaleZ !== 1) {
    geo.scale(scaleX, 1, scaleZ);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth tailored coat skirt with gentle natural vertical fabric drape folds
 * so coats hang like heavy wet wool rather than rigid geometry cones.
 */
export function createDrapedCoatSkirtGeometry(
  topRadius: number,
  bottomRadius: number,
  height: number,
  chestWidthScale: number,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const radSeg = quality === 'performance' ? 14 : quality === 'cinematic' ? 28 : 22;
  const hSeg = quality === 'performance' ? 4 : 8;
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, radSeg, hSeg, true);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    // Normalized height 0 at waist -> 1 at lower hem
    const hemT = smooth01(height * 0.45, -height * 0.5, y);
    // Subtle organic heavy-wool drape ripples
    const fold =
      (Math.sin(ang * 5 + 0.4) * 0.0075 + Math.cos(ang * 9 - 0.8) * 0.0035) *
      hemT *
      hemT;
    const rad = Math.hypot(x, z) || 1e-6;
    const nx = ((x / rad) * (rad + fold)) * chestWidthScale;
    const nz = ((z / rad) * (rad + fold)) * 0.77;
    pos.setXYZ(i, nx, y, nz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a fitted, contoured scalp hair shell mathematically guaranteed to clear the
 * sculpted cranium (`computeHeadSurfacePoint`) by >= +0.006m across the forehead, temples,
 * crown, and occiput so skin never pokes through or Z-fights the hairline.
 * Preserves the legacy `Math.max(y, 0.042` brow floor lift.
 */
export function createSculptedHairCapGeometry(
  style: CharacterHairStyleId,
  quality: GraphicsPreset,
  face?: CharacterFacialBuild
): THREE.BufferGeometry {
  const wSeg = quality === 'performance' ? 16 : quality === 'cinematic' ? 32 : 24;
  const hSeg = quality === 'performance' ? 12 : 18;
  const geo = new THREE.SphereGeometry(0.119, wSeg, hSeg, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  const isBob = style === 'bob_chignon' || style === 'layered_bob';
  const hairlineH = face?.hairlineHeight ?? 0.055;
  const recession = face?.hairlineRecession ?? 0.2;
  const fWidth = face?.faceWidth ?? 1.0;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.119;
    const uy = pos.getY(i) / 0.119;
    const uz = pos.getZ(i) / 0.119;
    const ax = Math.abs(ux);
    const ang = Math.atan2(ux, uz);

    // Directional strand crown volume ridges driven by hairTexture
    const texKind = face?.hairTexture ?? 'straight';
    const ridgeFreq = texKind === 'curly' ? 22 : texKind === 'wavy' ? 16 : texKind === 'coarse' ? 18 : 14;
    const ridgeAmp = texKind === 'curly' ? 0.0046 : texKind === 'wavy' ? 0.0034 : texKind === 'coarse' ? 0.0032 : texKind === 'fine' ? 0.0016 : 0.0022;
    const waveMod = texKind === 'curly' ? Math.cos(uy * 18 + ang * 3) * 0.0016 : texKind === 'wavy' ? Math.sin(uy * 10 + ang * 2) * 0.001 : 0;
    const strand = (Math.sin(ang * ridgeFreq) * ridgeAmp + waveMod) * (1 - uy * 0.42);
    const crownLift = smooth01(0.25, 0.9, uy) * (style === 'slicked_part' ? 0.011 : texKind === 'curly' ? 0.013 : 0.008);
    const sidePad = isBob ? 0.012 : texKind === 'curly' ? 0.01 : 0.0065;

    // Sample exact underlying head skin surface in headGroup frame, centered at (0, 0.148, 0.004)
    let sx = ux * 0.095 * fWidth;
    let sy = uy * 0.125;
    let sz = uz * 0.107;
    if (face) {
      const [hx, hy, hz] = computeHeadSurfacePoint(ux, uy, uz, face);
      sx = hx;
      sy = hy - 0.148;
      sz = hz - 0.004;
    }

    // M-shaped temple recession mask (stronger on Voss/Emil/Jonas; soft on Daniel/Hannah/Maren)
    const templeRecess =
      uz > 0.08
        ? smooth01(0.18, 0.62, ax) * smooth01(0.88, 0.56, ax) * smooth01(0.08, 0.52, uz) * recession * 0.022
        : 0;

    // Lift front hairline cleanly above brows (headGroup y >= 0.195..0.225) and smoothly blend temples above ears
    let y = sy + crownLift;
    let frontLifted = false;
    const isShortHair = !isBob;
    if (uz > -0.18) {
      const frontMask = smooth01(-0.18, 0.56, uz);
      const lowMask = smooth01(0.55, -0.35, uy);
      const sideMinY = isShortHair ? 0.012 : -0.03;
      const targetFloor = THREE.MathUtils.lerp(sideMinY, hairlineH + 0.012, frontMask);
      const floorLift = Math.max(y, targetFloor);
      const nextY = floorLift + Math.max(0, uz) * lowMask * 0.016 + templeRecess;
      if (Math.abs(nextY - y) > 1e-4) frontLifted = true;
      y = nextY;
    }
    // Lower rear nape contour sweeps smoothly behind ears
    if (uz < -0.2) {
      y -= smooth01(-0.2, -0.85, uz) * (isBob ? 0.036 : 0.018);
    }

    // Re-project lifted hairline vertices back onto the sloping forehead cranium so the hair hugs the skull
    if (face && frontLifted) {
      const rLen = Math.hypot(sx, y, sz) || 1e-6;
      const [hx2, hy2, hz2] = computeHeadSurfacePoint(sx / rLen, y / rLen, sz / rLen, face);
      sx = hx2;
      const minProj = uz > 0.04 ? 0.042 : isShortHair ? 0.01 : -0.03;
      y = Math.max(hy2 - 0.148 + crownLift * 0.5, minProj);
      sz = hz2 - 0.004;
    }

    // Enforce outward radial clearance strictly beyond cranium + strand thickness
    const radialClearance = 0.0072 + Math.max(0, strand);
    const len = Math.hypot(sx, y, sz) || 1e-6;
    let ox = sx + (sx / len) * (radialClearance + (Math.abs(ux) > 0.45 ? sidePad * 0.45 : 0));
    let oy = y + Math.max(0, uy) * (radialClearance + 0.002);
    let oz = sz + (sz / len) * (radialClearance + (uz > 0.04 ? 0.0025 : 0.001));

    // Final invariant: guarantee every hair cap vertex sits outside the actual cranium surface along its final ray
    if (face) {
      const fLen = Math.hypot(ox, oy, oz) || 1e-6;
      const [fx, fy, fz] = computeHeadSurfacePoint(ox / fLen, oy / fLen, oz / fLen, face);
      const surfR = Math.hypot(fx, fy - 0.148, fz - 0.004);
      const minR = surfR + 0.0068;
      if (fLen < minR) {
        const s = minR / fLen;
        ox *= s;
        oy *= s;
        oz *= s;
      }
    }

    pos.setXYZ(i, ox, oy, oz);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a contoured rounded leather boot upper (heel counter, instep arch, rounded toe box).
 */
export function createSculptedBootUpperGeometry(quality: GraphicsPreset): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 10 : 16;
  const geo = new THREE.SphereGeometry(0.056, seg, Math.max(8, Math.round(seg * 0.75)));
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.056;
    const uy = pos.getY(i) / 0.056;
    const uz = pos.getZ(i) / 0.056;

    // Elongate heel-to-toe along +Z
    const x = ux * 0.05 * (uz > 0.3 ? 0.94 - smooth01(0.3, 1.0, uz) * 0.16 : 0.95);
    // Flatten bottom sole plane flush at y = -0.034 while keeping arched leather vamp
    let y = uy * 0.044;
    if (uy < 0) y = Math.max(-0.034, y * 0.78);
    if (uz > 0.15 && uy > 0) y *= 0.88 - smooth01(0.15, 0.95, uz) * 0.28;
    const z = uz * 0.122 + 0.054;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smoothly rounded stylized palm with natural wrist-to-knuckle taper.
 */
export function createSculptedPalmGeometry(quality: GraphicsPreset): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 8 : 12;
  const geo = new THREE.SphereGeometry(0.034, seg, seg);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.034;
    const uy = pos.getY(i) / 0.034;
    const uz = pos.getZ(i) / 0.034;
    const wristTaper = uy > 0 ? 1 - uy * 0.22 : 1.0;
    pos.setXYZ(i, ux * 0.029 * wristTaper, uy * 0.036, uz * 0.021);
  }
  geo.computeVertexNormals();
  return geo;
}
