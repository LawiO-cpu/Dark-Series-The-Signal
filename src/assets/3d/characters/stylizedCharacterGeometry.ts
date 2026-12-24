import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type { CharacterFacialBuild, CharacterHairStyleId } from './characterArtBible';

/**
 * Canonical facial blend-shape names authored directly onto mid-poly character head meshes.
 * Driven smoothly in hardware by `locomotionBlender.applyMotionTargetsToRig`.
 */
export const CHARACTER_MORPH_TARGET_NAMES = [
  'brow_raise',
  'brow_furrow',
  'cheek_squint',
  'jaw_open',
  'mouth_frown',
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
  if (quality === 'performance') return { w: 16, h: 13 };
  if (quality === 'cinematic') return { w: 32, h: 26 };
  return { w: 24, h: 20 };
}

/**
 * Builds a sculpted mid-poly human head centered at local origin matching the rig's
 * canonical head frame (`y` ≈ 0.05..0.27, front facing `+Z`).
 * Includes smooth anatomical cranium, temples, brow bossing, orbital cavities,
 * cheekbones, tapered jawline, defined chin, subtle philtrum/mouth contour, and
 * 5 GPU-driven facial morph targets on Balanced & Cinematic quality tiers.
 */
export function createSculptedHeadGeometry(
  face: CharacterFacialBuild,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const { w, h } = headQualitySegments(quality);
  const geo = new THREE.SphereGeometry(0.116, w, h);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  const baseCoords = new Float32Array(pos.count * 3);
  const morphTargets: Record<CharacterMorphTargetName, Float32Array> | null =
    quality === 'performance'
      ? null
      : {
          brow_raise: new Float32Array(pos.count * 3),
          brow_furrow: new Float32Array(pos.count * 3),
          cheek_squint: new Float32Array(pos.count * 3),
          jaw_open: new Float32Array(pos.count * 3),
          mouth_frown: new Float32Array(pos.count * 3),
        };

  const jawW = face.jawWidth;
  const jawH = face.jawHeight;
  const cheek = face.cheekboneProminence;
  const noseL = face.noseLength;
  const noseW = face.noseWidth;

  for (let i = 0; i < pos.count; i += 1) {
    // Unit sphere direction coordinates
    const ux = pos.getX(i) / 0.116;
    const uy = pos.getY(i) / 0.116;
    const uz = pos.getZ(i) / 0.116;
    const ax = Math.abs(ux);

    // Base anatomical ovoid proportions (human cranium ~1:1.26:1.06)
    let x = ux * 0.095 * (0.94 + 0.06 * jawW);
    let y = uy * 0.123;
    let z = uz * 0.109;

    // Slightly fuller back of cranium (occiput)
    if (uz < 0) {
      const occiput = smooth01(-0.1, -0.85, uz) * smooth01(-0.3, 0.55, uy);
      z -= occiput * 0.014;
      x *= 1 + occiput * 0.04;
    }

    // Subtle temple narrowing above cheekbones
    const templeMask = smooth01(0.15, 0.5, uy) * smooth01(0.9, 0.55, uy) * smooth01(0.3, 0.8, ax) * smooth01(0.0, 0.6, uz);
    x -= Math.sign(ux) * templeMask * 0.0065;

    // Sculpted lower face taper: jaw angle & rounded chin wedge
    if (uy < 0.05) {
      const lowerT = smooth01(0.05, -0.95, uy);
      // Narrow horizontally from jaw angle toward chin
      const jawTaper = 1 - lowerT * (0.34 - (jawW - 1) * 0.18);
      x *= jawTaper;
      // Gently lengthen chin downward for tall/angular characters
      y -= lowerT * (0.014 + (jawH - 1) * 0.016);
      // Bring front chin forward, tuck submental neck area back
      const frontChin = gauss3(ax, uy, uz, 0, -0.78, 0.62, 0.36, 0.28, 0.42);
      z += frontChin * 0.019;
      if (uz < 0.2 && uy < -0.5) {
        z += smooth01(-0.5, -0.95, uy) * smooth01(0.2, -0.5, uz) * 0.028;
      }
      // Distinct gonion / jaw corner subtle flare
      const jawCorner = gauss3(ax, uy, uz, 0.72, -0.45, 0.16, 0.24, 0.22, 0.32);
      x += Math.sign(ux) * jawCorner * 0.011 * jawW;
    }

    // Front facial plane refinement
    if (uz > 0.15) {
      // Forehead gentle convexity
      const forehead = gauss3(ax, uy, uz, 0, 0.48, 0.82, 0.58, 0.3, 0.4);
      z += forehead * 0.007;

      // Supraorbital brow ridge
      const brow = gauss3(ax, uy, uz, 0.34, 0.24, 0.88, 0.34, 0.1, 0.26);
      z += brow * (0.0085 + (face.browThickness - 1) * 0.004);

      // Gentle recessed eye sockets (orbital hollows — never collapsed)
      const socket = gauss3(ax, uy, uz, 0.32, 0.09, 0.92, 0.19, 0.13, 0.24);
      z -= socket * 0.0165;

      // Sculpted zygomatic cheekbones catching side rim light
      const cheekBone = gauss3(ax, uy, uz, 0.56, -0.1, 0.76, 0.28, 0.18, 0.3);
      z += cheekBone * 0.0115 * cheek;
      x += Math.sign(ux) * cheekBone * 0.0085 * cheek;

      // Hollow buccal cheek subtly beneath cheekbone for mature noir sculpting
      const hollow = gauss3(ax, uy, uz, 0.54, -0.36, 0.68, 0.22, 0.18, 0.28);
      x -= Math.sign(ux) * hollow * 0.0055;
      z -= hollow * 0.004;

      // Subtle integrated nose bridge root for seamless nose attachment
      const bridgeRoot = gauss3(ax, uy, uz, 0, 0.12, 0.96, 0.12, 0.18, 0.2);
      z += bridgeRoot * 0.013 * noseL;

      // Soft muzzle / orbicularis oris mound supporting the sculpted lips
      const muzzle = gauss3(ax, uy, uz, 0, -0.44, 0.88, 0.3, 0.18, 0.26);
      z += muzzle * 0.009;
      // Subtle nasal-labial fold hint
      const nasolabial = gauss3(ax, uy, uz, 0.26, -0.34, 0.86, 0.09, 0.18, 0.22);
      z -= nasolabial * 0.003;
      // Subtle chin cleft/mentolabial indentation above chin tip
      const chinDip = gauss3(ax, uy, uz, 0, -0.62, 0.82, 0.22, 0.075, 0.22);
      z -= chinDip * 0.0045;
      // Slight width influence on lower face nasal wings
      if (noseW > 1) {
        const ala = gauss3(ax, uy, uz, 0.16, -0.18, 0.95, 0.1, 0.08, 0.16);
        x += Math.sign(ux) * ala * (noseW - 1) * 0.008;
      }
    }

    // Offset to match rig headGroup frame (cranium center y = 0.148)
    const fy = y + 0.148;
    const fz = z + 0.004;

    pos.setXYZ(i, x, fy, fz);
    baseCoords[i * 3] = x;
    baseCoords[i * 3 + 1] = fy;
    baseCoords[i * 3 + 2] = fz;

    if (morphTargets) {
      const idx = i * 3;
      // 0: brow_raise
      const wBrow = gauss3(ax, uy, uz, 0.34, 0.24, 0.88, 0.36, 0.14, 0.3);
      morphTargets.brow_raise[idx] = x;
      morphTargets.brow_raise[idx + 1] = fy + wBrow * 0.0085;
      morphTargets.brow_raise[idx + 2] = fz + wBrow * 0.002;

      // 1: brow_furrow
      const wInnerBrow = gauss3(ax, uy, uz, 0.18, 0.23, 0.92, 0.22, 0.13, 0.26);
      morphTargets.brow_furrow[idx] = x - Math.sign(ux) * wInnerBrow * 0.0038;
      morphTargets.brow_furrow[idx + 1] = fy - wInnerBrow * 0.0072;
      morphTargets.brow_furrow[idx + 2] = fz + wInnerBrow * 0.003;

      // 2: cheek_squint
      const wCheek = gauss3(ax, uy, uz, 0.44, -0.06, 0.82, 0.26, 0.16, 0.28);
      morphTargets.cheek_squint[idx] = x;
      morphTargets.cheek_squint[idx + 1] = fy + wCheek * 0.006;
      morphTargets.cheek_squint[idx + 2] = fz + wCheek * 0.0035;

      // 3: jaw_open
      const wJaw =
        smooth01(-0.34, -0.82, uy) *
        smooth01(-0.1, 0.55, uz) *
        (1 - smooth01(0.65, 1.0, ax) * 0.35);
      morphTargets.jaw_open[idx] = x;
      morphTargets.jaw_open[idx + 1] = fy - wJaw * 0.0145;
      morphTargets.jaw_open[idx + 2] = fz - wJaw * 0.0045;

      // 4: mouth_frown
      const wCorner = gauss3(ax, uy, uz, 0.24, -0.44, 0.88, 0.14, 0.12, 0.2);
      morphTargets.mouth_frown[idx] = x;
      morphTargets.mouth_frown[idx + 1] = fy - wCorner * 0.0055;
      morphTargets.mouth_frown[idx + 2] = fz - wCorner * 0.001;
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
 * Builds a smooth sculpted nose (bridge + rounded tip + subtle nostril wings)
 * integrated cleanly onto the sculpted mid-poly face.
 */
export function createSculptedNoseGeometry(
  noseWidth: number,
  noseLength: number,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 8 : quality === 'cinematic' ? 14 : 11;
  const geo = new THREE.SphereGeometry(0.022, seg, seg);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.022;
    const uy = pos.getY(i) / 0.022;
    const uz = pos.getZ(i) / 0.022;
    const ax = Math.abs(ux);

    // Elongate vertically into nose bridge & taper top softly into brow root
    const topT = smooth01(-0.2, 1.0, uy);
    const botT = smooth01(0.1, -0.9, uy);
    const widthProfile = (0.58 + botT * 0.62 - topT * 0.28) * noseWidth;
    let x = ux * 0.017 * widthProfile;
    let y = uy * 0.029 * noseLength;
    let z = uz * 0.019;

    // Forward nasal tip slope
    if (uz > 0) {
      const tipSlope = smooth01(0.95, -0.5, uy);
      z += tipSlope * 0.015 * noseLength;
      // Soft rounded tip underside
      if (uy < -0.55) {
        z *= 0.86;
      }
    }
    // Slight nostril wing flare at lower sides
    const wing = gauss3(ax, uy, uz, 0.78, -0.58, 0.15, 0.35, 0.28, 0.45);
    x += Math.sign(ux) * wing * 0.0055 * noseWidth;

    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a rounded Cupid's-bow stylized lip cluster matching the sculpted muzzle contour.
 */
export function createSculptedLipsGeometry(quality: GraphicsPreset): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 8 : 14;
  const geo = new THREE.SphereGeometry(0.024, seg, Math.max(6, Math.round(seg * 0.65)));
  const pos = geo.attributes.position as THREE.BufferAttribute;

  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.024;
    const uy = pos.getY(i) / 0.024;
    const uz = pos.getZ(i) / 0.024;
    const ax = Math.abs(ux);

    // Wide horizontal bow wrapping around face curvature
    const x = ux * 0.028;
    // Slight Cupid's-bow dip in center upper lip & gentle corner taper
    const bowDip = uy > 0 ? Math.exp(-Math.pow(ax / 0.22, 2)) * 0.0014 : 0;
    const cornerTaper = 1 - smooth01(0.5, 1.0, ax) * 0.45;
    const y = uy * 0.0092 * cornerTaper - bowDip;
    const z = uz * 0.0095 - ax * ax * 0.0065;
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a smooth sculpted outer ear silhouette with soft helix rim.
 */
export function createSculptedEarGeometry(quality: GraphicsPreset): THREE.BufferGeometry {
  const seg = quality === 'performance' ? 7 : 11;
  const geo = new THREE.SphereGeometry(0.02, seg, seg);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.02;
    const uy = pos.getY(i) / 0.02;
    const uz = pos.getZ(i) / 0.02;
    const lobeTaper = uy < 0 ? 0.8 + (1 + uy) * 0.2 : 1.0;
    pos.setXYZ(i, ux * 0.009, uy * 0.026, uz * 0.016 * lobeTaper);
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
 * Builds a fitted, contoured scalp hair shell hugging the sculpted mid-poly cranium
 * with smooth forehead framing and subtle nape volume.
 */
export function createSculptedHairCapGeometry(
  style: CharacterHairStyleId,
  quality: GraphicsPreset
): THREE.BufferGeometry {
  const wSeg = quality === 'performance' ? 14 : quality === 'cinematic' ? 28 : 22;
  const hSeg = quality === 'performance' ? 10 : 16;
  const geo = new THREE.SphereGeometry(0.119, wSeg, hSeg, 0, Math.PI * 2, 0, Math.PI * 0.66);
  const pos = geo.attributes.position as THREE.BufferAttribute;

  const isBob = style === 'bob_chignon' || style === 'layered_bob';
  for (let i = 0; i < pos.count; i += 1) {
    const ux = pos.getX(i) / 0.119;
    const uy = pos.getY(i) / 0.119;
    const uz = pos.getZ(i) / 0.119;
    const ang = Math.atan2(ux, uz);

    // Subtle directional strand crown volume ridges
    const strand = Math.sin(ang * 14) * 0.0028 * (1 - uy * 0.45);
    const crownLift = smooth01(0.25, 0.9, uy) * (style === 'slicked_part' ? 0.012 : 0.007);
    const sideWidth = isBob ? 1.07 : 0.99;

    // Pull hairline higher over center forehead so brows & eyes are unobstructed
    let y = uy * 0.128 + crownLift;
    if (uz > 0.35 && uy < 0.35) {
      y += smooth01(0.35, 0.85, uz) * 0.018;
    }
    // Lower rear nape contour
    if (uz < -0.25) {
      y -= smooth01(-0.25, -0.85, uz) * (isBob ? 0.036 : 0.018);
    }

    const rScale = 1 + strand / 0.119;
    pos.setXYZ(i, ux * 0.105 * sideWidth * rScale, y, uz * 0.118 * rScale);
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
