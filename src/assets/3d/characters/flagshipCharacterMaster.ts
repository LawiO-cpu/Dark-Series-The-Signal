import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import type { CharacterPbrMaterials } from '../materials/characterMaterials3D';
import type { CharacterGarmentPatternId, ResolvedCharacterArtSpec } from './characterArtBible';
import type { CharacterRig3D } from './characterRig';
import { createBeveledBoxGeometry } from '../geometry/chamferedGeometry';
import type { CharacterStudioPoseId } from '../../../logic/mediaStudioEngine';

export type InspectionShadingMode =
  | 'pbr'
  | 'albedo'
  | 'wireframe'
  | 'silhouette'
  | 'skin_weights'
  | 'roughness';

export type InspectionMaterialFilter = 'all' | 'skin' | 'cloth' | 'leather' | 'metal';

export const INSPECTION_STRESS_SEQUENCE: CharacterStudioPoseId[] = [
  'idle',
  'walk',
  'crouch',
  'flashlight_aim',
  'radio_listen',
  'camera_frame',
  'notebook_read',
  'evidence_hold',
  'operate_tool',
  'investigate',
];

/**
 * Deterministic helper normalizing weights to sum === 1.0 across up to 4 bones.
 */
function normalizeBoneWeights(pairs: Array<[number, number]>): {
  indices: [number, number, number, number];
  weights: [number, number, number, number];
} {
  const sorted = [...pairs]
    .filter(([, w]) => w > 1e-5)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);
  const indices: [number, number, number, number] = [0, 0, 0, 0];
  const weights: [number, number, number, number] = [1, 0, 0, 0];
  if (sorted.length === 0) return { indices, weights };
  let sum = 0;
  for (let i = 0; i < sorted.length; i += 1) sum += sorted[i][1];
  const inv = sum > 1e-6 ? 1 / sum : 1;
  weights[0] = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    indices[i] = sorted[i][0];
    weights[i] = sorted[i][1] * inv;
  }
  return { indices, weights };
}

/**
 * Tailored Straight-Draping Trench Coat Skirt (replaces conical bell flare on flagship
 * `investigator` and `voss` rigs).
 *
 * Features:
 * - Slimmer realistic hem flare (~18–22% instead of ~56% bell cone)
 * - Overlapping double-breasted front placket ridge (+Z)
 * - Sculpted rear center kick-vent indentation (-Z)
 * - Vertical heavy-wool drape pleats biased to sides/rear
 * - Weighted leg-follow skinning so coats move cleanly during walk/crouch/turn
 */
export function buildTailoredCoatSkirtGeometry(params: {
  waistScale: number;
  chestScale: number;
  hipScale: number;
  radialSegments: number;
  isShort: boolean;
  bonePelvis: number;
  boneSpine: number;
  boneLeftHip: number;
  boneRightHip: number;
  isVoss?: boolean;
  garmentPattern?: CharacterGarmentPatternId;
}): THREE.BufferGeometry {
  const {
    waistScale,
    chestScale,
    hipScale,
    radialSegments,
    isShort,
    bonePelvis,
    boneSpine,
    boneLeftHip,
    boneRightHip,
    isVoss,
    garmentPattern,
  } = params;

  const pat = garmentPattern ?? (isShort ? 'bomber_jacket' : 'trench_double_breasted');
  const isBomber = pat === 'bomber_jacket';
  const isParka = pat === 'parka';
  const isOvercoat = pat === 'wool_overcoat';
  const isSpectral = pat === 'spectral_coat';
  const isUtility = pat === 'utility_jacket';
  const isApron = pat === 'artisan_apron_waistcoat';

  const segs = Math.max(12, radialSegments);
  const stride = segs + 1;
  const topY = 0.825;
  const botY = isBomber
    ? 0.675
    : isShort
    ? 0.645
    : isSpectral
    ? 0.405
    : isOvercoat
    ? 0.435
    : isParka
    ? 0.56
    : isApron
    ? 0.595
    : isUtility
    ? 0.585
    : 0.455;
  const steps = isShort || isBomber ? 5 : isParka || isApron || isUtility ? 7 : 9;

  // Distinct silhouette curve per garment pattern
  const waistRx = 0.156 * waistScale * chestScale;
  const waistRz = 0.114;
  const hipRx = Math.max(waistRx * (isOvercoat ? 1.12 : 1.07), 0.168 * hipScale * chestScale);
  const hipRz = isParka ? 0.134 : 0.125;
  const hemRx = isBomber
    ? 0.154 * waistScale * chestScale // ribbed bomber cinches inward at hem
    : isParka
    ? 0.204 * chestScale // boxy insulated parka
    : isOvercoat
    ? 0.208 * chestScale // tailored A-line wool overcoat
    : isSpectral
    ? 0.214 * chestScale // dramatic elongated phase coat
    : isApron || isUtility
    ? 0.184 * chestScale
    : isShort
    ? 0.176 * chestScale
    : (isVoss ? 0.194 : 0.186) * chestScale;
  const hemRz = isBomber
    ? 0.118
    : isParka
    ? 0.152
    : isOvercoat
    ? 0.148
    : isSpectral
    ? 0.15
    : isShort
    ? 0.132
    : isVoss
    ? 0.139
    : 0.134;

  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r <= steps; r += 1) {
    const t = r / steps; // 0 = waist cinch, 1 = lower hem
    const y = THREE.MathUtils.lerp(topY, botY, t);

    // Garment-specific radial profile
    let rxBase: number;
    let rzBase: number;
    if (isBomber) {
      // Subtle puffed blouson torso above cinched ribbed waistband
      const puff = Math.sin(t * Math.PI) * 0.018;
      rxBase = THREE.MathUtils.lerp(waistRx + 0.014, hemRx, Math.pow(t, 1.25)) + puff;
      rzBase = THREE.MathUtils.lerp(waistRz + 0.012, hemRz, Math.pow(t, 1.25)) + puff * 0.85;
    } else if (isParka) {
      // Boxier insulated drop with mild drawstring taper right at hem
      const cinch = t > 0.85 ? (t - 0.85) * 0.045 : 0;
      rxBase = THREE.MathUtils.lerp(waistRx + 0.008, hemRx, Math.pow(t, 0.72)) - cinch;
      rzBase = THREE.MathUtils.lerp(waistRz + 0.008, hemRz, Math.pow(t, 0.72)) - cinch * 0.7;
    } else {
      const hipCurve = Math.sin(Math.min(1, t / 0.55) * Math.PI * 0.5);
      const dropCurve = Math.max(0, (t - 0.32) / 0.68);
      const flarePow = isOvercoat ? 0.96 : isSpectral ? 0.9 : 1.15;
      rxBase = THREE.MathUtils.lerp(waistRx, hipRx, hipCurve) + (hemRx - hipRx) * Math.pow(dropCurve, flarePow);
      rzBase = THREE.MathUtils.lerp(waistRz, hipRz, hipCurve) + (hemRz - hipRz) * Math.pow(dropCurve, flarePow);
    }

    const legFollow = isBomber ? Math.pow(t, 1.5) * 0.14 : Math.pow(t, 1.35) * (isSpectral ? 0.32 : 0.28);
    const rw =
      t < 0.2
        ? normalizeBoneWeights([
            [bonePelvis, 0.78],
            [boneSpine, 0.22],
          ])
        : normalizeBoneWeights([
            [bonePelvis, 1 - legFollow * 2],
            [boneLeftHip, legFollow],
            [boneRightHip, legFollow],
          ]);

    for (let s = 0; s <= segs; s += 1) {
      const u = s / segs;
      const theta = u * Math.PI * 2; // 0 = +Z front
      const sinT = Math.sin(theta);
      const cosT = Math.cos(theta);

      // Front placket overlap ridge (+Z)
      const frontMask = Math.exp(-Math.pow(sinT / 0.22, 2)) * Math.max(0, cosT);
      const placketStep =
        isParka || pat === 'trench_double_breasted' || pat === 'police_uniform' || isOvercoat
          ? frontMask * (sinT > 0 ? 0.0055 : 0.0015) * (0.5 + t * 0.5)
          : 0;

      // Rear center kick-vent indentation on long coats
      const hasVent = !isBomber && !isParka && !isApron;
      const rearCenter = Math.exp(-Math.pow(sinT / 0.14, 2)) * Math.max(0, -cosT);
      const ventDepth = hasVent && t > 0.25 ? rearCenter * 0.011 * ((t - 0.25) / 0.75) : 0;

      // Subtle vertical heavy-wool pleats focused at sides & back
      const pleatAmp = isSpectral ? 0.01 : isOvercoat ? 0.0085 : isParka ? 0.0035 : isBomber ? 0.002 : 0.0065;
      const backSideMask = THREE.MathUtils.clamp(1 - Math.max(0, cosT) * 0.88, 0.12, 1);
      const woolPleat =
        (Math.sin(theta * 6 + 0.35) * pleatAmp + Math.cos(theta * 10 - 0.6) * (pleatAmp * 0.42)) *
        backSideMask *
        t *
        t;

      const tailorSquaring = 1 + Math.cos(theta * 4) * (isParka ? -0.014 : -0.022) * t;

      const rx = (rxBase + woolPleat) * tailorSquaring;
      const rz = (rzBase + woolPleat * 0.85) * tailorSquaring;

      const x = sinT * rx;
      const z = cosT * rz + placketStep + ventDepth * (cosT < 0 ? 1 : 0);

      positions.push(x, y, z);
      uvs.push(u, 1 - t);
      skinIndices.push(...rw.indices);
      skinWeights.push(...rw.weights);
    }
  }

  for (let r = 0; r < steps; r += 1) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < segs; s += 1) {
      const a = rowA + s;
      const b = rowA + s + 1;
      const c = rowB + s;
      const d = rowB + s + 1;
      // Descending Y rings -> flip triangle winding so normals face outward cleanly
      indices.push(a, d, b);
      indices.push(a, c, d);
    }
  }

  // Soft turned-under hem thickness band so skirt never looks paper-thin from low angles
  const hemStart = steps * stride;
  const innerStart = positions.length / 3;
  const thickness = 0.011;
  for (let s = 0; s <= segs; s += 1) {
    const idx3 = (hemStart + s) * 3;
    const px = positions[idx3];
    const py = positions[idx3 + 1];
    const pz = positions[idx3 + 2];
    const rLen = Math.hypot(px, pz) || 1e-6;
    positions.push(px - (px / rLen) * thickness, py + 0.016, pz - (pz / rLen) * thickness);
    uvs.push(s / segs, 0);
    const wi = (hemStart + s) * 4;
    skinIndices.push(
      skinIndices[wi],
      skinIndices[wi + 1],
      skinIndices[wi + 2],
      skinIndices[wi + 3]
    );
    skinWeights.push(
      skinWeights[wi],
      skinWeights[wi + 1],
      skinWeights[wi + 2],
      skinWeights[wi + 3]
    );
  }
  for (let s = 0; s < segs; s += 1) {
    const a = hemStart + s;
    const b = hemStart + s + 1;
    const c = innerStart + s;
    const d = innerStart + s + 1;
    indices.push(a, d, b);
    indices.push(a, c, d);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndices, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeights, 4));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Helper: curves a planar geometry gently around the cylindrical chest torso surface
 * so lapels, plackets, pockets, straps, and badges hug the tailored wool coat flush!
 */
function curveToChestSurface(
  geo: THREE.BufferGeometry,
  rx: number,
  rz: number,
  offsetOut = 0.003
): THREE.BufferGeometry {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const nx = THREE.MathUtils.clamp(x / rx, -0.95, 0.95);
    const curveZ = Math.sqrt(Math.max(0.08, 1 - nx * nx)) * rz - rz;
    pos.setXYZ(i, x, y, z + curveZ + offsetOut);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an anatomical tailored elliptic belt ring matching exact waist cross-section.
 */
function createFittedWaistBeltGeometry(
  rx: number,
  rz: number,
  height: number,
  thickness: number,
  segments = 24
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.sin(a) * (rx + thickness);
    const y = Math.cos(a) * (rz + thickness);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const x = Math.sin(a) * rx;
    const y = Math.cos(a) * rz;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 1,
    curveSegments: segments,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -height * 0.5, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a tailored notched trench-coat lapel (`ExtrudeGeometry` with soft bevel)
 * hugging the curved chest slope instead of floating rectangular slabs.
 */
function createNotchedLapelGeometry(side: 'left' | 'right'): THREE.BufferGeometry {
  const s = side === 'left' ? -1 : 1;
  const shape = new THREE.Shape();
  // Origin at bottom inner corner near button closure
  shape.moveTo(0, -0.095);
  shape.lineTo(s * 0.068, 0.015); // outer swept edge
  shape.lineTo(s * 0.056, 0.042); // peak notch corner
  shape.lineTo(s * 0.032, 0.032); // notch recess
  shape.lineTo(s * 0.048, 0.068); // upper collar leaf join
  shape.lineTo(s * 0.006, 0.072); // inner neck roll line
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.009,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.0025,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -0.0045);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Consolidates tailored upper-garment construction exclusively for flagship
 * `investigator` and `voss` characters (curved collar leaf, notched lapels,
 * overlapping placket, fitted elliptical belt, angled pockets, rear storm yoke,
 * curved satchel strap / Voss officer hardware).
 */
export function buildTailoredFlagshipUpperGarment(params: {
  spec: ResolvedCharacterArtSpec;
  year: YearKey;
  torso: THREE.Group;
  coatHem: THREE.Group;
  charMats: CharacterPbrMaterials;
  mats: NoirMaterialLibrary;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const { spec, year, torso, coatHem, charMats, mats, quality, castShadow, trackGeo } = params;
  const { coatMat, coatAccentMat, scarfMat, leatherMat } = charMats;
  const isVoss = spec.id === 'voss';
  const chestW = spec.chestWidthScale;
  const shoulderW = spec.shoulderWidthScale;
  const waistW = spec.waistTaperScale;
  const segs = quality === 'performance' ? 14 : quality === 'cinematic' ? 24 : 20;

  const garmentGroup = new THREE.Group();
  garmentGroup.name = 'flagship_tailored_garment';
  torso.add(garmentGroup);

  // 1. Thick curved collar stand & turned-down rear collar leaf hugging the neck
  const collarStandGeo = trackGeo(
    new THREE.CylinderGeometry(0.089, 0.108, 0.044, segs, 1, false, Math.PI * 0.24, Math.PI * 1.52)
  );
  const collarStand = new THREE.Mesh(collarStandGeo, coatAccentMat);
  collarStand.position.set(0, 0.436, -0.009);
  collarStand.rotation.y = Math.PI;
  garmentGroup.add(collarStand);

  const collarRollGeo = trackGeo(
    new THREE.TorusGeometry(0.098, 0.0155, 6, segs, Math.PI * 1.18)
  );
  const collarRoll = new THREE.Mesh(collarRollGeo, coatMat);
  collarRoll.rotation.set(Math.PI * 0.56, 0, Math.PI * 0.91);
  collarRoll.position.set(0, 0.422, -0.01);
  collarRoll.scale.set(1.06, 0.92, 0.8);
  garmentGroup.add(collarRoll);

  // 2. Curved overlapping front double-breasted coat placket panel
  const placketGeo = trackGeo(
    curveToChestSurface(createBeveledBoxGeometry(0.118 * chestW, 0.295, 0.012, 0.004, 1), 0.18 * chestW, 0.125, 0.002)
  );
  const placket = new THREE.Mesh(placketGeo, coatMat);
  placket.position.set(0.006, 0.19, 0.124);
  garmentGroup.add(placket);

  // 3. Sculpted beveled notched lapels hugging the upper chest curve
  const lapelX = isVoss ? 0.022 : 0.018;
  const leftLapelGeo = trackGeo(curveToChestSurface(createNotchedLapelGeometry('left'), 0.175 * chestW, 0.12, 0.001));
  const leftLapel = new THREE.Mesh(leftLapelGeo, coatAccentMat);
  leftLapel.position.set(-lapelX, 0.342, 0.122);
  leftLapel.rotation.set(-0.22, -0.08, 0.04);
  leftLapel.castShadow = castShadow;
  garmentGroup.add(leftLapel);

  const rightLapelGeo = trackGeo(curveToChestSurface(createNotchedLapelGeometry('right'), 0.175 * chestW, 0.12, 0.001));
  const rightLapel = new THREE.Mesh(rightLapelGeo, coatAccentMat);
  rightLapel.position.set(lapelX, 0.342, 0.122);
  rightLapel.rotation.set(-0.22, 0.08, -0.04);
  rightLapel.castShadow = castShadow;
  garmentGroup.add(rightLapel);

  // 4. Tailored inner shirt V-panel & crisp narrow necktie tucked cleanly inside lapels
  const shirtGeo = trackGeo(createBeveledBoxGeometry(0.056, 0.135, 0.012, 0.003, 1));
  const shirt = new THREE.Mesh(shirtGeo, mats.paper);
  shirt.position.set(0, 0.365, 0.106);
  garmentGroup.add(shirt);

  const tieMat = isVoss ? coatAccentMat : scarfMat;
  const tieGeo = trackGeo(createBeveledBoxGeometry(0.02, 0.132, 0.016, 0.003, 1));
  const tie = new THREE.Mesh(tieGeo, tieMat);
  tie.position.set(0, 0.354, 0.114);
  garmentGroup.add(tie);

  // 5. Rear storm yoke cape curving over upper back shoulders
  const yokeShape = new THREE.Shape();
  const yw = 0.155 * shoulderW;
  yokeShape.moveTo(-yw, 0.065);
  yokeShape.lineTo(yw, 0.065);
  yokeShape.lineTo(yw * 0.88, -0.055);
  yokeShape.quadraticCurveTo(0, -0.085, -yw * 0.88, -0.055);
  yokeShape.closePath();
  const yokeGeo = trackGeo(
    new THREE.ExtrudeGeometry(yokeShape, {
      depth: 0.012,
      bevelEnabled: true,
      bevelThickness: 0.0035,
      bevelSize: 0.003,
      bevelSegments: 1,
    })
  );
  const yPos = yokeGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < yPos.count; i += 1) {
    const px = yPos.getX(i);
    const py = yPos.getY(i);
    const pz = yPos.getZ(i);
    const nx = THREE.MathUtils.clamp(px / (0.19 * shoulderW), -0.95, 0.95);
    const curve = -Math.sqrt(Math.max(0.1, 1 - nx * nx)) * 0.12 + 0.12;
    yPos.setXYZ(i, px, py, pz + curve - (0.065 - py) * 0.08);
  }
  yokeGeo.computeVertexNormals();
  const stormYoke = new THREE.Mesh(yokeGeo, coatAccentMat);
  stormYoke.position.set(0, 0.34, -0.118);
  garmentGroup.add(stormYoke);

  // 6. Low-profile flush double-breasted coat buttons
  const btnGeo = trackGeo(new THREE.CylinderGeometry(0.0105, 0.0105, 0.006, 8));
  btnGeo.rotateX(Math.PI / 2);
  const btnMat = isVoss ? mats.brass : coatAccentMat;
  for (let i = 0; i < 3; i += 1) {
    const by = 0.245 - i * 0.068;
    const zSurf = 0.127 - i * 0.0025;
    [-0.036, 0.036].forEach((bx) => {
      const btn = new THREE.Mesh(btnGeo, btnMat);
      btn.position.set(bx, by, zSurf);
      garmentGroup.add(btn);
    });
  }

  // 7. Fitted elliptical leather waist belt with slim frame buckle & keeper loops
  const beltRx = 0.153 * waistW * chestW;
  const beltRz = 0.113;
  const beltH = isVoss ? 0.042 : 0.038;
  const beltGeo = trackGeo(createFittedWaistBeltGeometry(beltRx, beltRz, beltH, 0.012, segs));
  const belt = new THREE.Mesh(beltGeo, leatherMat);
  belt.position.y = 0.044;
  garmentGroup.add(belt);

  const buckleFrame = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.046, beltH + 0.006, 0.014, 0.003, 1)),
    mats.brass
  );
  buckleFrame.position.set(0, 0.044, beltRz + 0.012);
  garmentGroup.add(buckleFrame);

  const buckleInner = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.026, beltH - 0.012, 0.017, 0.002, 1)),
    leatherMat
  );
  buckleInner.position.set(0, 0.044, beltRz + 0.012);
  garmentGroup.add(buckleInner);

  const loopGeo = trackGeo(createBeveledBoxGeometry(0.012, beltH + 0.016, 0.016, 0.0025, 1));
  [-0.092, 0.092].forEach((lx) => {
    const loop = new THREE.Mesh(loopGeo, coatAccentMat);
    loop.position.set(lx * chestW, 0.044, beltRz + 0.004);
    garmentGroup.add(loop);
  });

  // 8. Tailored angled welt pockets & rounded flaps attached to `coatHem` (secondary motion!)
  const pocketGeo = trackGeo(
    curveToChestSurface(createBeveledBoxGeometry(0.084, 0.022, 0.014, 0.004, 1), 0.19 * chestW, 0.125, 0.001)
  );
  [-1, 1].forEach((s) => {
    const p = new THREE.Mesh(pocketGeo, coatAccentMat);
    p.position.set(s * 0.105 * chestW, -0.058, 0.118);
    p.rotation.set(0.05, s * 0.28, s * -0.1);
    coatHem.add(p);
  });

  // Rear vent trim panel nestled flush in the tailored coat kick-vent groove
  const ventTrim = new THREE.Mesh(
    trackGeo(createBeveledBoxGeometry(0.036, 0.24, 0.012, 0.003, 1)),
    coatAccentMat
  );
  ventTrim.position.set(0, -0.19, -0.126);
  coatHem.add(ventTrim);

  // 9. Character-specific signature tailored accessories
  if (!isVoss) {
    // Investigator: curved cross-body leather satchel strap hugging front & back torso
    const strapCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.118 * shoulderW, 0.395, 0.042),
      new THREE.Vector3(0.068, 0.31, 0.132),
      new THREE.Vector3(-0.045, 0.18, 0.133),
      new THREE.Vector3(-0.145, 0.075, 0.062),
      new THREE.Vector3(-0.182, 0.025, -0.018),
      new THREE.Vector3(-0.135, 0.16, -0.125),
      new THREE.Vector3(0.015, 0.33, -0.129),
      new THREE.Vector3(0.112 * shoulderW, 0.398, -0.045),
    ]);
    const strapGeo = trackGeo(new THREE.TubeGeometry(strapCurve, 28, 0.014, 6, false));
    strapGeo.scale(1.0, 1.0, 0.92);
    const strap = new THREE.Mesh(strapGeo, leatherMat);
    strap.castShadow = castShadow;
    garmentGroup.add(strap);

    const strapBuckle = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.036, 0.018, 0.012, 0.0025, 1)),
      mats.brass
    );
    strapBuckle.position.set(0.068, 0.31, 0.14);
    strapBuckle.rotation.z = 0.62;
    garmentGroup.add(strapBuckle);

    // Sculpted stitched field satchel hugging hip cleanly
    const satchel = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.126, 0.156, 0.068, 0.013, 1)),
      leatherMat
    );
    satchel.position.set(-0.194, 0.012, -0.02);
    satchel.castShadow = castShadow;
    garmentGroup.add(satchel);

    const satchelFlap = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.13, 0.068, 0.074, 0.009, 1)),
      leatherMat
    );
    satchelFlap.position.set(-0.194, 0.056, -0.018);
    garmentGroup.add(satchelFlap);

    const clasp = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.022, 0.02, 0.012, 0.0025, 1)),
      mats.brass
    );
    clasp.position.set(-0.194, 0.026, 0.02);
    garmentGroup.add(clasp);

    const packLed = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.016, 0.016, 0.01, 0.003, 1)),
      mats.radioCyanGlow
    );
    packLed.position.set(-0.164, 0.052, 0.022);
    garmentGroup.add(packLed);
  } else {
    // Inspector H. Voss: structured shoulder epaulettes, shield badge, holster & shoulder mic
    const epGeo = trackGeo(createBeveledBoxGeometry(0.082, 0.014, 0.042, 0.004, 1));
    const epBtnGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.008, 6));
    [-1, 1].forEach((s) => {
      const ep = new THREE.Mesh(epGeo, coatAccentMat);
      ep.position.set(s * 0.146 * shoulderW, 0.408, 0);
      ep.rotation.z = s * -0.22;
      garmentGroup.add(ep);

      const eBtn = new THREE.Mesh(epBtnGeo, mats.brass);
      eBtn.position.set(s * (0.146 * shoulderW - 0.026), 0.417, 0);
      garmentGroup.add(eBtn);
    });

    const badge = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.026, 0.02, 0.012, 7)),
      mats.brass
    );
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.082, 0.312, 0.128);
    garmentGroup.add(badge);

    const badgeStar = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.0095, 0)), mats.brass);
    badgeStar.position.set(0.082, 0.312, 0.136);
    garmentGroup.add(badgeStar);

    if (year !== 1953) {
      const holster = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.062, 0.112, 0.056, 0.009, 1)),
        leatherMat
      );
      holster.position.set(0.184, -0.008, 0.014);
      garmentGroup.add(holster);

      const shoulderMic = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.032, 0.05, 0.022, 0.005, 1)),
        mats.analogueElectronics
      );
      shoulderMic.position.set(-0.106, 0.362, 0.126);
      shoulderMic.rotation.z = 0.16;
      garmentGroup.add(shoulderMic);

      const micLed = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.008, 0.008, 0.005)),
        mats.radioCyanGlow
      );
      micLed.position.set(-0.098, 0.377, 0.138);
      garmentGroup.add(micLed);
    }
  }
}

/**
 * Modular wardrobe garment builder used across ALL 9 canonical characters (`sculptural_v2`).
 * Wraps removable outer garment layers inside `wardrobe_outer_coat` on `torso` (and welt pockets
 * on `coatHem`) so Inspection Lab `hideOuterCoat` isolates underlying body form cleanly.
 */
export function buildModularWardrobeGarment(params: {
  spec: ResolvedCharacterArtSpec;
  year: YearKey;
  torso: THREE.Group;
  coatHem: THREE.Group;
  charMats: CharacterPbrMaterials;
  mats: NoirMaterialLibrary;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): THREE.Group {
  const { spec, year, torso, coatHem, charMats, mats, quality, castShadow, trackGeo } = params;
  const pat = spec.garmentPattern;

  if (
    (spec.id === 'investigator' || spec.id === 'voss') &&
    (pat === 'trench_double_breasted' || pat === 'police_uniform')
  ) {
    buildTailoredFlagshipUpperGarment(params);
    const existing = torso.getObjectByName('flagship_tailored_garment');
    if (existing instanceof THREE.Group) {
      existing.name = 'wardrobe_outer_coat';
      return existing;
    }
  }

  const { coatMat, coatAccentMat, scarfMat, leatherMat } = charMats;
  const chestW = spec.chestWidthScale;
  const shoulderW = spec.shoulderWidthScale;
  const waistW = spec.waistTaperScale;
  const segs = quality === 'performance' ? 14 : quality === 'cinematic' ? 24 : 20;

  const garmentGroup = new THREE.Group();
  garmentGroup.name = 'wardrobe_outer_coat';
  torso.add(garmentGroup);

  const addFittedBelt = (h = 0.036, thick = 0.011, mat: THREE.Material = leatherMat) => {
    const beltRx = 0.153 * waistW * chestW;
    const beltRz = 0.114;
    const beltGeo = trackGeo(createFittedWaistBeltGeometry(beltRx, beltRz, h, thick, segs));
    const belt = new THREE.Mesh(beltGeo, mat);
    belt.position.y = 0.044;
    garmentGroup.add(belt);
    const buckle = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.042, h + 0.005, 0.013, 0.0025, 1)),
      mats.brass
    );
    buckle.position.set(0, 0.044, beltRz + thick);
    garmentGroup.add(buckle);
  };

  const addCollarStand = (topR = 0.089, botR = 0.108, h = 0.044, mat: THREE.Material = coatAccentMat) => {
    const stand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(topR, botR, h, segs, 1, false, Math.PI * 0.24, Math.PI * 1.52)),
      mat
    );
    stand.position.set(0, 0.436, -0.009);
    stand.rotation.y = Math.PI;
    garmentGroup.add(stand);

    const roll = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(botR - 0.01, 0.0145, 6, segs, Math.PI * 1.18)),
      coatMat
    );
    roll.rotation.set(Math.PI * 0.56, 0, Math.PI * 0.91);
    roll.position.set(0, 0.422, -0.01);
    roll.scale.set(1.06, 0.92, 0.8);
    garmentGroup.add(roll);
  };

  if (pat === 'wool_overcoat') {
    // Maren & Investigator 1920: tailored double-breasted wool overcoat with soft hourglass lapels
    addCollarStand(0.088, 0.108, 0.048);
    const placketGeo = trackGeo(
      curveToChestSurface(createBeveledBoxGeometry(0.116 * chestW, 0.305, 0.012, 0.004, 1), 0.18 * chestW, 0.125, 0.002)
    );
    const placket = new THREE.Mesh(placketGeo, coatMat);
    placket.position.set(0.005, 0.19, 0.124);
    garmentGroup.add(placket);

    ['left', 'right'].forEach((side) => {
      const s = side === 'left' ? -1 : 1;
      const lGeo = trackGeo(curveToChestSurface(createNotchedLapelGeometry(side as 'left' | 'right'), 0.174 * chestW, 0.12, 0.001));
      const lapel = new THREE.Mesh(lGeo, coatAccentMat);
      lapel.position.set(s * 0.02, 0.34, 0.122);
      lapel.rotation.set(-0.22, s * 0.08, s * -0.04);
      lapel.castShadow = castShadow;
      garmentGroup.add(lapel);
    });

    const shirt = new THREE.Mesh(trackGeo(createBeveledBoxGeometry(0.056, 0.135, 0.012, 0.003, 1)), mats.paper);
    shirt.position.set(0, 0.365, 0.106);
    garmentGroup.add(shirt);

    const btnGeo = trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.006, 8));
    btnGeo.rotateX(Math.PI / 2);
    for (let i = 0; i < 3; i += 1) {
      [-0.036, 0.036].forEach((bx) => {
        const b = new THREE.Mesh(btnGeo, coatAccentMat);
        b.position.set(bx, 0.24 - i * 0.068, 0.127 - i * 0.0025);
        garmentGroup.add(b);
      });
    }

    const pocketGeo = trackGeo(
      curveToChestSurface(createBeveledBoxGeometry(0.086, 0.022, 0.014, 0.004, 1), 0.19 * chestW, 0.125, 0.001)
    );
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(pocketGeo, coatAccentMat);
      p.position.set(s * 0.104 * chestW, -0.058, 0.12);
      p.rotation.set(0.05, s * 0.26, s * -0.09);
      coatHem.add(p);
    });

    if (spec.id === 'maren') {
      const locket = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.022, 0)), mats.brass);
      locket.position.set(0, 0.33, 0.134);
      garmentGroup.add(locket);

      const satchel = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.12, 0.148, 0.06, 0.012, 1)),
        leatherMat
      );
      satchel.position.set(0.184, 0.018, -0.018);
      satchel.castShadow = castShadow;
      garmentGroup.add(satchel);
      const clasp = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.024, 0.018, 0.012, 0.003, 1)),
        mats.brass
      );
      clasp.position.set(0.184, 0.045, 0.016);
      garmentGroup.add(clasp);
    }
  } else if (pat === 'bomber_jacket') {
    // Hannah: cropped ribbed-collar & ribbed-hem bomber with center zip placket & diagonal pockets
    const ribCollar = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.092, 0.018, 8, segs)),
      coatAccentMat
    );
    ribCollar.rotation.x = Math.PI / 2;
    ribCollar.scale.set(1.06, 0.94, 0.95);
    ribCollar.position.set(0, 0.434, -0.004);
    garmentGroup.add(ribCollar);

    const zip = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.016, 0.34, 0.012, 0.003, 1)),
      mats.brass
    );
    zip.position.set(0, 0.22, 0.125);
    garmentGroup.add(zip);

    const ribHem = new THREE.Mesh(
      trackGeo(createFittedWaistBeltGeometry(0.15 * waistW * chestW, 0.112, 0.042, 0.01, segs)),
      coatAccentMat
    );
    ribHem.position.y = 0.006;
    garmentGroup.add(ribHem);

    const pocketGeo = trackGeo(createBeveledBoxGeometry(0.068, 0.018, 0.014, 0.004, 1));
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(pocketGeo, coatAccentMat);
      p.position.set(s * 0.098 * chestW, 0.092, 0.118);
      p.rotation.set(0, s * 0.28, s * 0.52);
      garmentGroup.add(p);
    });

    const badge = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.042, 0.028, 0.012, 0.003, 1)),
      mats.eraAccent
    );
    badge.position.set(-0.078, 0.312, 0.126);
    garmentGroup.add(badge);

    const pouch = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.092, 0.112, 0.052, 0.01, 1)),
      leatherMat
    );
    pouch.position.set(-0.168, 0.042, 0.014);
    pouch.castShadow = castShadow;
    garmentGroup.add(pouch);
  } else if (pat === 'parka') {
    // Daniel, Jonas, Investigator 2019: insulated weather parka with storm placket, cowl hood collar & toggles
    const cowl = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.128, 0.162, 0.092, segs, 1, true)),
      coatAccentMat
    );
    cowl.position.set(0, 0.432, -0.012);
    garmentGroup.add(cowl);

    const placket = new THREE.Mesh(
      trackGeo(curveToChestSurface(createBeveledBoxGeometry(0.064, 0.36, 0.016, 0.005, 1), 0.18 * chestW, 0.128, 0.004)),
      coatAccentMat
    );
    placket.position.set(0, 0.195, 0.128);
    garmentGroup.add(placket);

    // Parka storm buttons / toggles
    const toggleGeo = trackGeo(new THREE.CylinderGeometry(0.007, 0.007, 0.026, 6));
    toggleGeo.rotateZ(Math.PI / 2);
    [0.31, 0.23, 0.15, 0.07].forEach((ty) => {
      const t = new THREE.Mesh(toggleGeo, mats.brass);
      t.position.set(0, ty, 0.138);
      garmentGroup.add(t);
    });

    // Drawstring hem ring
    addFittedBelt(0.022, 0.007, coatAccentMat);

    // Large cargo flap pockets
    const cargoGeo = trackGeo(createBeveledBoxGeometry(0.088, 0.092, 0.022, 0.005, 1));
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(cargoGeo, coatAccentMat);
      p.position.set(s * 0.104 * chestW, -0.04, 0.126);
      p.rotation.y = s * 0.24;
      coatHem.add(p);
    });

    if (spec.id === 'daniel') {
      const pack = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.21, 0.29, 0.12, 0.018, 1)),
        mats.paintedSteelDark
      );
      pack.position.set(0, 0.215, -0.146);
      pack.castShadow = castShadow;
      garmentGroup.add(pack);
      const packPocket = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.15, 0.108, 0.042, 0.01, 1)),
        mats.eraAccent
      );
      packPocket.position.set(0, 0.145, -0.206);
      garmentGroup.add(packPocket);
    } else if (spec.id === 'jonas') {
      const pocketLamp = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.076, 0.11, 0.062, 0.01, 1)),
        mats.rustedMetal
      );
      pocketLamp.position.set(0.18, 0.036, 0.038);
      pocketLamp.castShadow = castShadow;
      garmentGroup.add(pocketLamp);
    } else if (spec.id === 'investigator' && year === 2019) {
      const satchel = new THREE.Mesh(
        trackGeo(createBeveledBoxGeometry(0.124, 0.15, 0.064, 0.012, 1)),
        leatherMat
      );
      satchel.position.set(-0.194, 0.012, -0.02);
      garmentGroup.add(satchel);
    }
  } else if (pat === 'artisan_apron_waistcoat') {
    // Emil: fitted waistcoat collar + curved heavy stitched leather watchmaker apron + pocket watch chain
    addCollarStand(0.088, 0.106, 0.036, coatMat);
    const apronGeo = trackGeo(
      curveToChestSurface(createBeveledBoxGeometry(0.242 * chestW, 0.52, 0.022, 0.006, 1), 0.182 * chestW, 0.128, 0.006)
    );
    const apron = new THREE.Mesh(apronGeo, leatherMat);
    apron.position.set(0, 0.088, 0.128);
    apron.castShadow = castShadow;
    garmentGroup.add(apron);

    const apronPocket = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.142, 0.086, 0.02, 0.005, 1)),
      leatherMat
    );
    apronPocket.position.set(0, 0.145, 0.146);
    garmentGroup.add(apronPocket);

    const chain = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.068, 0.0065, 5, 12, Math.PI)),
      mats.brass
    );
    chain.rotation.z = Math.PI;
    chain.position.set(0.015, 0.174, 0.15);
    garmentGroup.add(chain);

    const pencil = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 6)), mats.brass);
    pencil.position.set(-0.044, 0.192, 0.15);
    pencil.rotation.z = 0.14;
    garmentGroup.add(pencil);
    addFittedBelt(0.028, 0.009, leatherMat);
  } else if (pat === 'utility_jacket') {
    // Lukas: belted field surveyor utility jacket with chest pocket flaps, diagonal harness & blueprint tube
    addCollarStand(0.09, 0.11, 0.044);
    const pocketGeo = trackGeo(createBeveledBoxGeometry(0.064, 0.068, 0.016, 0.004, 1));
    [-1, 1].forEach((s) => {
      const p = new THREE.Mesh(pocketGeo, coatAccentMat);
      p.position.set(s * 0.082 * chestW, 0.258, 0.124);
      p.rotation.y = s * 0.2;
      garmentGroup.add(p);
    });
    addFittedBelt(0.038, 0.011, leatherMat);

    const harnessCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.112 * shoulderW, 0.398, 0.04),
      new THREE.Vector3(-0.02, 0.25, 0.134),
      new THREE.Vector3(0.118, 0.085, 0.085),
      new THREE.Vector3(0.128, 0.22, -0.128),
      new THREE.Vector3(-0.105 * shoulderW, 0.398, -0.045),
    ]);
    const harness = new THREE.Mesh(trackGeo(new THREE.TubeGeometry(harnessCurve, 22, 0.013, 6, false)), leatherMat);
    garmentGroup.add(harness);

    const tube = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.55, 10)), mats.paper);
    tube.position.set(-0.04, 0.22, -0.156);
    tube.rotation.z = -0.58;
    tube.castShadow = castShadow;
    garmentGroup.add(tube);

    const capTop = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.046, 0.046, 0.03, 10)), mats.brass);
    capTop.position.set(0.108, 0.452, -0.156);
    capTop.rotation.z = -0.58;
    garmentGroup.add(capTop);
  } else {
    // Operator: sleek spectral high-collar coat with luminous telemetry core & subtle rim ring
    const stand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.094, 0.112, 0.068, segs, 1, false, Math.PI * 0.22, Math.PI * 1.56)),
      coatAccentMat
    );
    stand.position.set(0, 0.448, -0.008);
    stand.rotation.y = Math.PI;
    garmentGroup.add(stand);

    const collarGlow = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.098, 0.0045, 6, segs, Math.PI * 1.35)),
      mats.radioCyanGlow
    );
    collarGlow.rotation.set(Math.PI * 0.5, 0, Math.PI * 0.82);
    collarGlow.position.set(0, 0.478, -0.008);
    garmentGroup.add(collarGlow);

    const chestNode = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.032, 0)),
      mats.temporalCorruption
    );
    chestNode.position.set(0, 0.28, 0.132);
    garmentGroup.add(chestNode);

    const haloRing = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.056, 0.006, 6, 16)),
      mats.radioCyanGlow
    );
    haloRing.position.set(0, 0.28, 0.13);
    garmentGroup.add(haloRing);
    void scarfMat;
  }

  return garmentGroup;
}

/**
 * Builds refined flagship period headwear & optical hardware:
 * - Investigator: padded leather-band field headphones with slim brushed yokes & oval acoustic cups
 * - Voss (1986): tailored peaked officer's cap with sloped crown, curved patent peak, braided cord & badge
 * - Voss (1953): classic pinched-crown noir fedora with gently curved snap-brim
 */
export function buildFlagshipHeadwear(params: {
  headwear: ResolvedCharacterArtSpec['headwear'];
  headGroup: THREE.Group;
  charMats: CharacterPbrMaterials;
  mats: NoirMaterialLibrary;
  quality: GraphicsPreset;
  castShadow: boolean;
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
}): void {
  const { headwear, headGroup, charMats, mats, quality, castShadow, trackGeo } = params;
  const { leatherMat, coatMat } = charMats;
  const segs = quality === 'performance' ? 14 : quality === 'cinematic' ? 28 : 22;
  const hwGroup = new THREE.Group();
  hwGroup.name = `flagship_headwear_${headwear}`;
  headGroup.add(hwGroup);

  if (headwear === 'headphones') {
    // Sleek padded dark leather headband arching cleanly over skull crown behind hair wave
    const band = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.123, 0.0075, 8, segs, Math.PI)),
      leatherMat
    );
    band.position.set(0, 0.168, -0.008);
    hwGroup.add(band);

    const sliderGeo = trackGeo(new THREE.CylinderGeometry(0.0045, 0.0045, 0.048, 8));
    const cupGeo = trackGeo(new THREE.CylinderGeometry(0.026, 0.028, 0.016, 16));
    const cushionGeo = trackGeo(new THREE.TorusGeometry(0.024, 0.007, 8, 16));

    [-1, 1].forEach((s) => {
      const yoke = new THREE.Mesh(sliderGeo, mats.brass);
      yoke.position.set(s * 0.118, 0.166, -0.006);
      yoke.rotation.z = s * 0.1;
      hwGroup.add(yoke);

      const cup = new THREE.Mesh(cupGeo, mats.paintedSteelDark);
      cup.rotation.z = Math.PI / 2;
      cup.scale.set(1.18, 1, 0.92);
      cup.position.set(s * 0.112, 0.138, -0.002);
      hwGroup.add(cup);

      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.022, 0.0025, 6, 16)),
        mats.brass
      );
      ring.rotation.y = Math.PI / 2;
      ring.scale.set(0.92, 1.18, 1);
      ring.position.set(s * 0.121, 0.138, -0.002);
      hwGroup.add(ring);

      const cushion = new THREE.Mesh(cushionGeo, leatherMat);
      cushion.rotation.y = Math.PI / 2;
      cushion.scale.set(0.92, 1.18, 1);
      cushion.position.set(s * 0.102, 0.138, -0.002);
      hwGroup.add(cushion);
    });
  } else if (headwear === 'police_cap') {
    // Sloped tailored peaked officer's cap crown (taller at front +Z, gently tapered at back)
    const crownGeo = trackGeo(new THREE.CylinderGeometry(0.132, 0.108, 0.072, segs, 3));
    const cp = crownGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i += 1) {
      const x = cp.getX(i);
      let y = cp.getY(i);
      const z = cp.getZ(i);
      if (y > 0) {
        y += THREE.MathUtils.clamp(z / 0.132, -1, 1) * 0.018;
      }
      cp.setXYZ(i, x * 0.96, y, z * 1.05);
    }
    crownGeo.computeVertexNormals();
    const crown = new THREE.Mesh(crownGeo, mats.paintedSteelCruiser);
    crown.position.set(0, 0.246, 0.004);
    crown.castShadow = castShadow;
    hwGroup.add(crown);

    const band = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.112, 0.112, 0.018, segs)),
      leatherMat
    );
    band.scale.set(0.96, 1, 1.04);
    band.position.set(0, 0.214, 0.002);
    hwGroup.add(band);

    const chinCord = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(0.112, 0.0036, 6, segs, Math.PI)),
      mats.brass
    );
    chinCord.scale.set(0.96, 1, 1.04);
    chinCord.rotation.set(0.32, 0, 0);
    chinCord.position.set(0, 0.218, 0.014);
    hwGroup.add(chinCord);

    // Curved officer peak visor angled smoothly over brow ridge
    const visorGeo = trackGeo(new THREE.CylinderGeometry(0.132, 0.132, 0.01, segs, 1, false, -0.82, 1.64));
    const visor = new THREE.Mesh(visorGeo, leatherMat);
    visor.position.set(0, 0.207, 0.044);
    visor.rotation.x = 0.2;
    hwGroup.add(visor);

    const badge = new THREE.Mesh(
      trackGeo(createBeveledBoxGeometry(0.025, 0.032, 0.01, 0.004, 1)),
      mats.brass
    );
    badge.position.set(0, 0.252, 0.131);
    hwGroup.add(badge);
  } else if (headwear === 'fedora') {
    // Classic 1953 pinched-crown noir fedora with curved snap-brim
    const brimGeo = trackGeo(new THREE.CylinderGeometry(0.184, 0.184, 0.01, segs, 2));
    const bp = brimGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < bp.count; i += 1) {
      const x = bp.getX(i);
      const y = bp.getY(i);
      const z = bp.getZ(i);
      const edgeR = Math.hypot(x, z) / 0.184;
      const snap = z > 0 ? -edgeR * edgeR * 0.016 : edgeR * edgeR * 0.01;
      bp.setXYZ(i, x * 0.96, y + snap, z * 1.05);
    }
    brimGeo.computeVertexNormals();
    const brim = new THREE.Mesh(brimGeo, coatMat);
    brim.position.set(0, 0.224, 0.006);
    brim.castShadow = castShadow;
    hwGroup.add(brim);

    const crownGeo = trackGeo(new THREE.CylinderGeometry(0.098, 0.114, 0.088, segs, 3));
    const cp = crownGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < cp.count; i += 1) {
      let x = cp.getX(i);
      let y = cp.getY(i);
      const z = cp.getZ(i);
      if (y > 0.01) {
        // Center crease dip & front pinch
        const crease = Math.exp(-Math.pow(x / 0.032, 2)) * 0.014;
        y -= crease;
        if (z > 0.03) x *= 0.86;
      }
      cp.setXYZ(i, x * 0.96, y, z * 1.05);
    }
    crownGeo.computeVertexNormals();
    const crown = new THREE.Mesh(crownGeo, coatMat);
    crown.position.set(0, 0.264, 0.002);
    crown.castShadow = castShadow;
    hwGroup.add(crown);

    const hatBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.116, 0.116, 0.016, segs)),
      leatherMat
    );
    hatBand.scale.set(0.96, 1, 1.05);
    hatBand.position.set(0, 0.232, 0.002);
    hwGroup.add(hatBand);
  }
}

/**
 * Consolidates compatible static direct/descendant meshes inside `container` grouped by material
 * using `mergeGeometries`, slashing draw calls & mesh counts while preserving exact world transforms,
 * normals, UVs, and leaving SkinnedMeshes, morph targets, and excluded animated groups untouched.
 */
export function mergeStaticMeshesByMaterial(
  container: THREE.Object3D,
  options: {
    skipObjects?: Set<THREE.Object3D>;
    trackGeo: <T extends THREE.BufferGeometry>(g: T) => T;
    castShadow?: boolean;
    receiveShadow?: boolean;
  }
): number {
  const skip = options.skipObjects ?? new Set<THREE.Object3D>();
  container.updateMatrixWorld(true);
  const invRoot = new THREE.Matrix4().copy(container.matrixWorld).invert();

  const buckets = new Map<THREE.Material, THREE.Mesh[]>();

  const collect = (obj: THREE.Object3D) => {
    if (skip.has(obj)) return;
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) return;
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (
        !m.geometry.morphAttributes?.position &&
        !Array.isArray(m.material) &&
        m.material &&
        m.visible &&
        m.geometry.attributes.position
      ) {
        const list = buckets.get(m.material) ?? [];
        list.push(m);
        buckets.set(m.material, list);
        return;
      }
    }
    for (const c of obj.children) collect(c);
  };
  for (const child of container.children) collect(child);

  let mergedRemoved = 0;
  const relMat = new THREE.Matrix4();

  for (const [mat, meshes] of buckets.entries()) {
    if (meshes.length < 2) continue;

    const geoms: THREE.BufferGeometry[] = [];
    for (const m of meshes) {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      relMat.multiplyMatrices(invRoot, m.matrixWorld);
      g.applyMatrix4(relMat);
      if (!g.attributes.normal) g.computeVertexNormals();
      // Ensure uniform attribute set (`position`, `normal`, `uv`) for mergeGeometries
      if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
      }
      for (const attrName of Object.keys(g.attributes)) {
        if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
          g.deleteAttribute(attrName);
        }
      }
      geoms.push(g);
    }

    const merged = mergeGeometries(geoms, false);
    for (const g of geoms) g.dispose();
    if (!merged) continue;

    options.trackGeo(merged);
    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const mergedMesh = new THREE.Mesh(merged, mat);
    mergedMesh.name = `merged_static_${mat.name || 'part'}`;
    mergedMesh.castShadow = options.castShadow ?? meshes.some((x) => x.castShadow);
    mergedMesh.receiveShadow = options.receiveShadow ?? meshes.some((x) => x.receiveShadow);
    container.add(mergedMesh);

    for (const m of meshes) {
      m.parent?.remove(m);
      mergedRemoved += 1;
    }
  }

  return mergedRemoved;
}

// ============================================================================
// Development-Only Character Inspection Laboratory Helpers
// ============================================================================

export function buildInspectionSocketGizmos(rig: CharacterRig3D): THREE.Object3D[] {
  const created: THREE.Object3D[] = [];
  const targets = [rig.leftHandSocket, rig.rightHandSocket, rig.flashlightBeamOrigin];
  for (const t of targets) {
    if (!t) continue;
    const ax = new THREE.AxesHelper(0.11);
    ax.name = 'inspection_socket_gizmo';
    t.add(ax);
    created.push(ax);
  }
  return created;
}

export function buildFacialLandmarkMarkers(rig: CharacterRig3D): THREE.Group {
  const group = new THREE.Group();
  group.name = 'inspection_facial_landmarks';
  const landmarks: Array<{ pos: [number, number, number]; color: number }> = [
    { pos: [0, 0.174, 0.12], color: 0xf4a261 }, // glabella / brow center
    { pos: [-0.032, 0.174, 0.118], color: 0xe9c46a }, // L brow
    { pos: [0.032, 0.174, 0.118], color: 0xe9c46a }, // R brow
    { pos: [0, 0.132, 0.132], color: 0x2a9d8f }, // nose tip
    { pos: [-0.052, 0.132, 0.088], color: 0x4cc9f0 }, // L zygomatic cheekbone
    { pos: [0.052, 0.132, 0.088], color: 0x4cc9f0 }, // R zygomatic cheekbone
    { pos: [0, 0.088, 0.122], color: 0xe76f51 }, // oral center
    { pos: [0, 0.052, 0.105], color: 0xff5d8f }, // chin tip
    { pos: [-0.068, 0.09, 0.025], color: 0x9b5de5 }, // L gonion jaw
    { pos: [0.068, 0.09, 0.025], color: 0x9b5de5 }, // R gonion jaw
  ];
  const geo = new THREE.SphereGeometry(0.0042, 8, 6);
  for (const lm of landmarks) {
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ color: lm.color, depthTest: false, transparent: true, opacity: 0.92 })
    );
    m.position.set(...lm.pos);
    m.renderOrder = 10;
    group.add(m);
  }
  rig.headGroup.add(group);
  return group;
}

const BONE_PALETTE = [
  0x4e79a7, 0xf28e2b, 0xe15759, 0x76b7b2, 0x59a14f, 0xedc948,
  0xb07aa1, 0xff9da7, 0x9c755f, 0xbab0ac, 0x2a9d8f, 0xe9c46a,
  0xf4a261, 0xe76f51, 0x4cc9f0, 0x9b5de5, 0x00bbf9,
];

function classifyMaterialBucket(mat: THREE.Material): InspectionMaterialFilter {
  const name = (mat.name || '').toLowerCase();
  if (name.includes('skin') || name.includes('lip') || name.includes('eyelid')) return 'skin';
  if (name.includes('leather') || name.includes('sole')) return 'leather';
  if (
    name.includes('brass') ||
    name.includes('metal') ||
    name.includes('steel') ||
    name.includes('electronic')
  ) {
    return 'metal';
  }
  return 'cloth';
}

export function applyInspectionShadingMode(
  rig: CharacterRig3D | null,
  shadingMode: InspectionShadingMode,
  materialFilter: InspectionMaterialFilter,
  roughnessScale: number,
  wireframeToggle: boolean
): void {
  if (!rig) return;
  const col = new THREE.Color();

  rig.root.traverse((obj) => {
    if (obj === rig.contactShadow) return;
    if (!(obj instanceof THREE.Mesh)) return;

    // Cache original material & visibility once on userData
    if (!obj.userData.__origMat) obj.userData.__origMat = obj.material;
    if (obj.userData.__origCastShadow === undefined) obj.userData.__origCastShadow = obj.castShadow;

    const origMat = obj.userData.__origMat as THREE.Material;
    const bucket = classifyMaterialBucket(origMat);
    const filteredOut = materialFilter !== 'all' && bucket !== materialFilter;

    if (shadingMode === 'silhouette') {
      if (!obj.userData.__silMat) {
        obj.userData.__silMat = new THREE.MeshBasicMaterial({ color: 0x05070b });
      }
      obj.material = obj.userData.__silMat;
      return;
    }

    if (shadingMode === 'skin_weights' && (obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      if (!sm.geometry.attributes.color) {
        const si = sm.geometry.attributes.skinIndex as THREE.BufferAttribute;
        const sw = sm.geometry.attributes.skinWeight as THREE.BufferAttribute;
        if (si && sw) {
          const colors = new Float32Array(si.count * 3);
          for (let i = 0; i < si.count; i += 1) {
            const w0 = sw.getX(i);
            const i0 = si.getX(i) % BONE_PALETTE.length;
            const w1 = sw.getY(i);
            const i1 = si.getY(i) % BONE_PALETTE.length;
            col.setHex(BONE_PALETTE[i0]).multiplyScalar(w0);
            const c2 = new THREE.Color(BONE_PALETTE[i1]).multiplyScalar(w1);
            col.add(c2);
            colors[i * 3] = Math.min(1, col.r);
            colors[i * 3 + 1] = Math.min(1, col.g);
            colors[i * 3 + 2] = Math.min(1, col.b);
          }
          sm.geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        }
      }
      if (!obj.userData.__weightMat) {
        obj.userData.__weightMat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          wireframe: wireframeToggle,
        });
      }
      obj.userData.__weightMat.wireframe = wireframeToggle;
      obj.material = obj.userData.__weightMat;
      return;
    }

    if (shadingMode === 'albedo') {
      if (!obj.userData.__albedoMat) {
        const baseColor =
          (origMat as THREE.MeshStandardMaterial).color?.clone() ?? new THREE.Color(0x888888);
        obj.userData.__albedoMat = new THREE.MeshBasicMaterial({
          color: baseColor,
          map: (origMat as THREE.MeshStandardMaterial).map ?? null,
        });
      }
      obj.material = obj.userData.__albedoMat;
      return;
    }

    if (shadingMode === 'roughness') {
      const rVal =
        origMat instanceof THREE.MeshStandardMaterial || origMat instanceof THREE.MeshPhysicalMaterial
          ? THREE.MathUtils.clamp((origMat.userData.__baseRoughness ?? origMat.roughness) * roughnessScale, 0, 1)
          : 0.7;
      if (!obj.userData.__roughMat) {
        obj.userData.__roughMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(rVal, rVal, rVal) });
      } else {
        (obj.userData.__roughMat as THREE.MeshBasicMaterial).color.setRGB(rVal, rVal, rVal);
      }
      obj.material = obj.userData.__roughMat;
      return;
    }

    // Final PBR or Wireframe overlay
    obj.material = origMat;
    if (origMat instanceof THREE.MeshStandardMaterial || origMat instanceof THREE.MeshPhysicalMaterial) {
      if (origMat.userData.__baseRoughness === undefined) {
        origMat.userData.__baseRoughness = origMat.roughness;
      }
      origMat.wireframe = wireframeToggle || shadingMode === 'wireframe';
      origMat.roughness = THREE.MathUtils.clamp(origMat.userData.__baseRoughness * roughnessScale, 0.08, 1);
      if (filteredOut) {
        origMat.transparent = true;
        origMat.opacity = 0.14;
      } else if (origMat.userData.__baseOpacity !== undefined) {
        origMat.opacity = origMat.userData.__baseOpacity;
        origMat.transparent = Boolean(origMat.userData.__baseTransparent);
      }
    }
  });
}

export function disposeInspectionDebugMaterials(rig: CharacterRig3D | null): void {
  if (!rig) return;
  rig.root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    for (const key of ['__silMat', '__weightMat', '__albedoMat', '__roughMat']) {
      const m = obj.userData[key] as THREE.Material | undefined;
      if (m) {
        m.dispose();
        delete obj.userData[key];
      }
    }
  });
}
