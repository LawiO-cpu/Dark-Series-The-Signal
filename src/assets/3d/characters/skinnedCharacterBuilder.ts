import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type { CharacterPhysiqueClass, ResolvedCharacterArtSpec } from './characterArtBible';
import type { CharacterPbrMaterials } from '../materials/characterMaterials3D';
import type { CharacterRig3D } from './characterRig';
import { buildTailoredCoatSkirtGeometry } from './flagshipCharacterMaster';

/**
 * Canonical 17-bone anatomical skeleton used by flagship continuous-mesh characters
 * (Investigator & Inspector H. Voss) for real GPU Linear Blend Skinning (LBS).
 *
 * Joint coordinates match `characterRig.ts` EXACTLY so collision dimensions,
 * foot-plant grounding (sole at y = 0.00m), and hand-socketed equipment props
 * align 1:1 with zero drift or sliding.
 */
export type SkinnedBoneName =
  | 'pelvis'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'left_shoulder'
  | 'left_elbow'
  | 'left_wrist'
  | 'right_shoulder'
  | 'right_elbow'
  | 'right_wrist'
  | 'left_hip'
  | 'left_knee'
  | 'left_ankle'
  | 'right_hip'
  | 'right_knee'
  | 'right_ankle';

export interface SkinnedCharacterHandle {
  rootGroup: THREE.Group;
  skeleton: THREE.Skeleton;
  bones: Record<SkinnedBoneName, THREE.Bone>;
  skinnedMeshes: THREE.SkinnedMesh[];
  vertexCount: number;
  triangleCount: number;
  /** v1.54.0 / Renaissance 2.0 / Project HUMAN anatomical tier. */
  anatomyProfile: 'human_v4' | 'renaissance_v3' | 'sculptural_v2' | 'baseline_skinned';
  syncFromRigTransforms: (rig: CharacterRig3D) => void;
  geometriesToDispose: THREE.BufferGeometry[];
  materialsToDispose: THREE.Material[];
  dispose: () => void;
}

interface LoftRingSpec {
  /** Y center relative to mesh bind space (character root space, y=0 at ground). */
  y: number;
  cx?: number;
  cz?: number;
  rx: number;
  rz: number;
  /** Optional angular shape modifier returning radial multiplier for angle theta (0..2pi, 0=+Z). */
  shape?: (theta: number) => number;
  /** Optional vertical fold/crease modifier returning extra Z offset. */
  zOffset?: (theta: number) => number;
  /** Up to 4 bone weight pairs [boneIndex, weight]; auto-normalized to sum === 1.0. */
  weights: Array<[number, number]>;
}

const BONE_ORDER: SkinnedBoneName[] = [
  'pelvis',
  'spine',
  'chest',
  'neck',
  'head',
  'left_shoulder',
  'left_elbow',
  'left_wrist',
  'right_shoulder',
  'right_elbow',
  'right_wrist',
  'left_hip',
  'left_knee',
  'left_ankle',
  'right_hip',
  'right_knee',
  'right_ankle',
];

const BONE_INDEX: Record<SkinnedBoneName, number> = Object.fromEntries(
  BONE_ORDER.map((name, idx) => [name, idx])
) as Record<SkinnedBoneName, number>;

export const SKINNED_BONE_INDEX: Readonly<Record<SkinnedBoneName, number>> = BONE_INDEX;

function normalizeWeights(pairs: Array<[number, number]>): {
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
  for (let i = 0; i < sorted.length; i += 1) {
    sum += sorted[i][1];
  }
  const inv = sum > 1e-6 ? 1 / sum : 1;
  weights[0] = 0;
  for (let i = 0; i < sorted.length; i += 1) {
    indices[i] = sorted[i][0];
    weights[i] = sorted[i][1] * inv;
  }
  return { indices, weights };
}

/**
 * Generates a smooth, watertight, continuous multi-ring BufferGeometry with proper
 * UV parameterization and normalized 4-bone GPU Linear Blend Skinning attributes.
 */
function buildSkinnedLoftGeometry(
  rings: LoftRingSpec[],
  radialSegments: number,
  options: { capBottom?: boolean; capTop?: boolean; vScale?: number } = {}
): THREE.BufferGeometry {
  const segs = Math.max(8, radialSegments);
  const stride = segs + 1; // duplicate seam column for seamless UV wrap
  const positions: number[] = [];
  const uvs: number[] = [];
  const skinIndices: number[] = [];
  const skinWeights: number[] = [];
  const indices: number[] = [];

  const yMin = rings[0].y;
  const yMax = rings[rings.length - 1].y;
  const ySpan = Math.max(1e-4, Math.abs(yMax - yMin));
  const vScale = options.vScale ?? 1.0;

  for (let r = 0; r < rings.length; r += 1) {
    const ring = rings[r];
    const cx = ring.cx ?? 0;
    const cz = ring.cz ?? 0;
    const v = ((ring.y - yMin) / ySpan) * vScale;
    const nw = normalizeWeights(ring.weights);

    for (let s = 0; s <= segs; s += 1) {
      const u = s / segs;
      // theta = 0 along +Z (character front), sweeps CCW around +Y
      const theta = u * Math.PI * 2;
      const mult = ring.shape ? ring.shape(theta) : 1.0;
      const extraZ = ring.zOffset ? ring.zOffset(theta) : 0.0;
      const x = cx + Math.sin(theta) * ring.rx * mult;
      const z = cz + Math.cos(theta) * ring.rz * mult + extraZ;

      positions.push(x, ring.y, z);
      uvs.push(u, v);
      skinIndices.push(...nw.indices);
      skinWeights.push(...nw.weights);
    }
  }

  for (let r = 0; r < rings.length - 1; r += 1) {
    const rowA = r * stride;
    const rowB = (r + 1) * stride;
    for (let s = 0; s < segs; s += 1) {
      const a = rowA + s;
      const b = rowA + s + 1;
      const c = rowB + s;
      const d = rowB + s + 1;
      // Outward winding for ascending Y rings
      const ascending = rings[r + 1].y >= rings[r].y;
      if (ascending) {
        indices.push(a, b, d);
        indices.push(a, d, c);
      } else {
        indices.push(a, d, b);
        indices.push(a, c, d);
      }
    }
  }

  // Optional watertight end caps (center vertex inherits adjacent ring weights)
  if (options.capBottom) {
    const first = rings[0];
    const nw = normalizeWeights(first.weights);
    const centerIdx = positions.length / 3;
    positions.push(first.cx ?? 0, first.y, first.cz ?? 0);
    uvs.push(0.5, 0);
    skinIndices.push(...nw.indices);
    skinWeights.push(...nw.weights);
    for (let s = 0; s < segs; s += 1) {
      indices.push(centerIdx, s + 1, s);
    }
  }

  if (options.capTop) {
    const last = rings[rings.length - 1];
    const rowStart = (rings.length - 1) * stride;
    const nw = normalizeWeights(last.weights);
    const centerIdx = positions.length / 3;
    positions.push(last.cx ?? 0, last.y, last.cz ?? 0);
    uvs.push(0.5, vScale);
    skinIndices.push(...nw.indices);
    skinWeights.push(...nw.weights);
    for (let s = 0; s < segs; s += 1) {
      indices.push(centerIdx, rowStart + s, rowStart + s + 1);
    }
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
 * Shared canonical shoulder X offset (before shoulderWidthScale) so the skinned
 * arm sleeves and `characterRig.ts` cuff/watch/hand/prop hierarchy align 1:1 with zero gap.
 */
export const FLAGSHIP_SHOULDER_BASE_X = 0.195;

export interface ArticulatedHandRig {
  group: THREE.Group;
  side: 'left' | 'right';
  fingers: Array<{
    basePivot: THREE.Group;
    midPivot: THREE.Group;
    openCurl: number;
    gripCurl: number;
  }>;
  thumbPivot: THREE.Group;
  openThumbRot: [number, number, number];
  gripThumbRot: [number, number, number];
}

/**
 * Builds an articulated 5-digit stylized realistic hand (contoured metacarpal palm arch,
 * 4 individually sculpted tapered curled fingers, and opposed sculpted thumb).
 * Returns pivot handles so `locomotionBlender` closes the fingers & thumb around held objects.
 */
export function buildArticulatedHandGroup(
  side: 'left' | 'right',
  skinMat: THREE.Material,
  quality: GraphicsPreset,
  castShadow: boolean,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T,
  handScale = 1.0
): ArticulatedHandRig {
  const handGroup = new THREE.Group();
  handGroup.name = `${side}_articulated_hand`;
  handGroup.scale.setScalar(handScale);
  const sign = side === 'left' ? 1 : -1; // thumb points inward toward torso (+X on left hand)
  const seg = quality === 'performance' ? 6 : quality === 'cinematic' ? 10 : 8;

  // Sculpted metacarpal palm arch (wider across knuckles, tapered cleanly at wrist, soft bevel contour)
  const palmGeo = trackGeo(new THREE.BoxGeometry(0.055, 0.058, 0.027, 4, 4, 2));
  const pPos = palmGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pPos.count; i += 1) {
    let x = pPos.getX(i);
    const y = pPos.getY(i);
    let z = pPos.getZ(i);
    const wristT = THREE.MathUtils.clamp((y + 0.029) / 0.058, 0, 1); // 0=knuckles, 1=wrist
    x *= 1.03 - wristT * 0.28;
    const edge = Math.abs(x) / 0.0285;
    // Soften box edges into organic oval palmar/dorsal contour
    z *= 0.82 + Math.sqrt(Math.max(0.05, 1 - edge * edge * 0.86)) * 0.3;
    // Subtle palmar hollowing on +Z grip side
    if (z > 0 && wristT < 0.72) {
      z -= (1 - edge * 0.65) * 0.0042;
    }
    // Subtle thenar muscle mound on thumb side (+sign * x)
    if (z > 0 && x * sign > 0.006 && wristT > 0.35 && wristT < 0.88) {
      z += 0.0032 * Math.sin(((wristT - 0.35) / 0.53) * Math.PI);
    }
    pPos.setXYZ(i, x, y, z);
  }
  palmGeo.computeVertexNormals();
  const palm = new THREE.Mesh(palmGeo, skinMat);
  palm.position.set(0, -0.026, 0.003);
  palm.castShadow = castShadow;
  handGroup.add(palm);

  // Subtle rounded knuckle ridge
  const knuckleGeo = trackGeo(new THREE.CapsuleGeometry(0.0082, 0.036, 4, seg));
  knuckleGeo.rotateZ(Math.PI / 2);
  const knuckles = new THREE.Mesh(knuckleGeo, skinMat);
  knuckles.position.set(0, -0.052, 0.005);
  handGroup.add(knuckles);

  // 4 individually sculpted, tapered fingers (index, middle, ring, pinky)
  // Negative X rotation curls forward (+Z palmar direction) around held handles/barrels!
  const fingerSpecs: Array<{
    name: string;
    x: number;
    proxLen: number;
    distLen: number;
    r: number;
    openCurl: number;
    gripCurl: number;
  }> = [
    { name: 'index', x: sign * 0.021, proxLen: 0.029, distLen: 0.022, r: 0.0072, openCurl: -0.22, gripCurl: -1.16 },
    { name: 'middle', x: sign * 0.007, proxLen: 0.032, distLen: 0.024, r: 0.0075, openCurl: -0.26, gripCurl: -1.24 },
    { name: 'ring', x: -sign * 0.007, proxLen: 0.029, distLen: 0.022, r: 0.0071, openCurl: -0.32, gripCurl: -1.28 },
    { name: 'pinky', x: -sign * 0.0205, proxLen: 0.023, distLen: 0.018, r: 0.0061, openCurl: -0.38, gripCurl: -1.34 },
  ];

  const fingers: ArticulatedHandRig['fingers'] = [];
  for (const fs of fingerSpecs) {
    const base = new THREE.Group();
    base.name = `${side}_finger_${fs.name}`;
    base.position.set(fs.x, -0.053, 0.006);
    base.rotation.x = fs.openCurl;
    handGroup.add(base);

    const proxGeo = trackGeo(new THREE.CylinderGeometry(fs.r * 0.92, fs.r, fs.proxLen, seg));
    const prox = new THREE.Mesh(proxGeo, skinMat);
    prox.position.y = -fs.proxLen * 0.5;
    prox.castShadow = castShadow;
    base.add(prox);

    const midPivot = new THREE.Group();
    midPivot.position.y = -fs.proxLen;
    midPivot.rotation.x = fs.openCurl * 0.72;
    base.add(midPivot);

    const distGeo = trackGeo(new THREE.CapsuleGeometry(fs.r * 0.78, fs.distLen * 0.65, 3, seg));
    const dist = new THREE.Mesh(distGeo, skinMat);
    dist.position.y = -fs.distLen * 0.45;
    midPivot.add(dist);

    fingers.push({
      basePivot: base,
      midPivot,
      openCurl: fs.openCurl,
      gripCurl: fs.gripCurl,
    });
  }

  // Opposed articulated thumb (thenar pad + 2 tapered phalanges)
  const openThumbRot: [number, number, number] = [-0.28, sign * 0.36, sign * -0.44];
  const gripThumbRot: [number, number, number] = [-0.88, sign * 0.85, sign * 0.34];
  const thumbPivot = new THREE.Group();
  thumbPivot.name = `${side}_thumb_pivot`;
  thumbPivot.position.set(sign * 0.025, -0.024, 0.013);
  thumbPivot.rotation.set(...openThumbRot);
  handGroup.add(thumbPivot);

  const thumbBase = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.0096, 0.019, 4, seg)),
    skinMat
  );
  thumbBase.position.y = -0.011;
  thumbBase.castShadow = castShadow;
  thumbPivot.add(thumbBase);

  const thumbTip = new THREE.Mesh(
    trackGeo(new THREE.CapsuleGeometry(0.0076, 0.014, 4, seg)),
    skinMat
  );
  thumbTip.position.set(0, -0.029, 0.007);
  thumbTip.rotation.x = -0.42;
  thumbPivot.add(thumbTip);

  return {
    group: handGroup,
    side,
    fingers,
    thumbPivot,
    openThumbRot,
    gripThumbRot,
  };
}

const PHYSIQUE_VOLUME: Record<CharacterPhysiqueClass, { torso: number; limb: number; waist: number }> = {
  slender: { torso: 0.94, limb: 0.92, waist: 0.92 },
  average: { torso: 1.0, limb: 1.0, waist: 1.0 },
  broad: { torso: 1.05, limb: 1.06, waist: 1.02 },
  heavy: { torso: 1.1, limb: 1.12, waist: 1.08 },
};

/**
 * Builds the continuous-mesh 17-bone GPU `SkinnedMesh` character body with
 * controlled anatomical cross-sections and smooth Linear Blend Skinning.
 *
 * v1.54.0 Flagship prototype (`investigator` & `voss`) uses `'sculptural_v2'`:
 * pectoral/clavicle/scapula/lat contours, sloped trapezius driven by `shoulderSlope`,
 * flat-oval human wrists, biceps/olecranon elbow taper, and quad/patella/calf/Achilles
 * lower-limb profiles driven by adjustable `proportions`.
 */
export function buildFlagshipSkinnedBody(
  spec: ResolvedCharacterArtSpec,
  charMats: CharacterPbrMaterials,
  quality: GraphicsPreset,
  castShadow: boolean,
  anatomyOverride?: 'human_v4'
): SkinnedCharacterHandle {
  // v1.56.0 Faces, Forms & Fabrics: ALL 9 canonical characters use `sculptural_v2`
  // Project HUMAN v4: Investigator 1986 Version B opt-in lean angular silhouette + genuine coat panels
  const isFlagshipV2 = true;
  const isHumanV4 = anatomyOverride === 'human_v4';
  const anatomyProfile: SkinnedCharacterHandle['anatomyProfile'] = isHumanV4
    ? 'human_v4'
    : 'sculptural_v2';

  const radSegs = quality === 'performance' ? 14 : quality === 'cinematic' ? 28 : 22;
  const limbSegs = quality === 'performance' ? 12 : quality === 'cinematic' ? 22 : 16;

  const props = spec.proportions;
  const phys = PHYSIQUE_VOLUME[props.physique] ?? PHYSIQUE_VOLUME.average;
  const ageLimbTaper = props.age === 'youth' ? 0.94 : props.age === 'elder' ? 0.96 : 1.0;
  // Leaner, less puffy forearms/biceps/calves on Version B
  const limbVol = phys.limb * ageLimbTaper * (props.limbThickness ?? 1.0) * (isHumanV4 ? 0.88 : 1.0);
  const shoulderSlope = isHumanV4 ? Math.max(1.12, props.shoulderSlope) : props.shoulderSlope;
  const postureLean = props.postureForwardLean;
  const pelvisTilt = props.pelvisTilt;
  const ribCage = props.ribCageShape ?? 1.0;
  const pelvicW = props.pelvicWidth ?? 1.0;
  const wristOvalX = isHumanV4 ? 0.82 : 0.86; // authentic flat-oval human wrist (narrower X than Z)
  const wristOvalZ = isHumanV4 ? 1.04 : 1.06;

  const hipScale = spec.hipWidthScale * pelvicW * (isHumanV4 ? 0.92 : 1.0);
  const waistScale = spec.waistTaperScale * phys.waist * (isHumanV4 ? 0.89 : 0.98);
  const chestScale =
    spec.chestWidthScale *
    Math.min(1.08, phys.torso) *
    (0.94 + ribCage * 0.06) *
    (isHumanV4 ? 0.91 : 1.0);
  const shoulderScale = spec.shoulderWidthScale * (isHumanV4 ? 0.93 : 1.0);

  // 1. Construct real 17-bone anatomical skeleton matching `characterRig.ts` exact metrics
  const bones = {} as Record<SkinnedBoneName, THREE.Bone>;
  const makeBone = (name: SkinnedBoneName, x: number, y: number, z: number, parent?: THREE.Bone) => {
    const b = new THREE.Bone();
    b.name = name;
    b.position.set(x, y, z);
    if (parent) parent.add(b);
    bones[name] = b;
    return b;
  };

  // Root-space coordinates (matches rig: pelvis y=0.72, torso +0.06=0.78, head +0.46=1.24, soles at y=0.00)
  const pelvis = makeBone('pelvis', 0, 0.72, 0);
  const spine = makeBone('spine', 0, 0.06, 0, pelvis); // world y = 0.78
  const chest = makeBone('chest', 0, 0.19, 0, spine); // world y = 0.97
  const neck = makeBone('neck', 0, 0.27, 0, chest); // world y = 1.24
  makeBone('head', 0, 0.06, 0, neck); // world y = 1.30

  const shX = FLAGSHIP_SHOULDER_BASE_X * shoulderScale;
  const leftShoulder = makeBone('left_shoulder', -shX, 0.2, 0, chest); // world y = 1.17
  const leftElbow = makeBone('left_elbow', 0, -0.23, 0, leftShoulder); // world y = 0.94
  makeBone('left_wrist', 0, -0.205, 0, leftElbow); // world y = 0.735

  const rightShoulder = makeBone('right_shoulder', shX, 0.2, 0, chest);
  const rightElbow = makeBone('right_elbow', 0, -0.23, 0, rightShoulder);
  makeBone('right_wrist', 0, -0.205, 0, rightElbow);

  const hipX = 0.088 * spec.hipWidthScale;
  const leftHip = makeBone('left_hip', -hipX, -0.02, 0, pelvis); // world y = 0.70
  const leftKnee = makeBone('left_knee', 0, -0.34, 0, leftHip); // world y = 0.36
  makeBone('left_ankle', 0, -0.31, 0, leftKnee); // world y = 0.05

  const rightHip = makeBone('right_hip', hipX, -0.02, 0, pelvis);
  const rightKnee = makeBone('right_knee', 0, -0.34, 0, rightHip);
  makeBone('right_ankle', 0, -0.31, 0, rightKnee);

  const orderedBones = BONE_ORDER.map((n) => bones[n]);
  const skeleton = new THREE.Skeleton(orderedBones);

  const rootGroup = new THREE.Group();
  rootGroup.name = `skinned_body_${spec.id}`;
  rootGroup.add(pelvis);

  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  let vertexCount = 0;
  let triangleCount = 0;

  const makeSkinned = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material) => {
    geometriesToDispose.push(geo);
    const mesh = new THREE.SkinnedMesh(geo, mat);
    mesh.name = name;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false; // dynamic bone deformation bounds
    mesh.bind(skeleton);
    rootGroup.add(mesh);
    skinnedMeshes.push(mesh);
    vertexCount += geo.attributes.position.count;
    triangleCount += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
    return mesh;
  };

  const b = BONE_INDEX;

  // 2. CONTINUOUS TORSO + SHOULDERS + TRAPEZIUS YOKE (seamless waist-to-collar anatomical loft)
  const torsoGeo = buildSkinnedLoftGeometry(
    [
      {
        y: 0.72,
        rx: 0.148 * hipScale * chestScale,
        rz: 0.112,
        // Subtle gluteal fullness at back (-Z), flatter lower abdomen front (+Z)
        zOffset: isFlagshipV2 ? (t) => -Math.max(0, -Math.cos(t)) * 0.01 : undefined,
        weights: [[b.pelvis, 0.84], [b.spine, 0.16]],
      },
      {
        y: 0.78,
        rx: 0.15 * waistScale * chestScale,
        rz: 0.111,
        weights: [[b.pelvis, 0.42], [b.spine, 0.52], [b.chest, 0.06]],
      },
      {
        y: 0.85,
        rx: 0.154 * waistScale * chestScale,
        rz: 0.114,
        shape: (t) =>
          1 + Math.cos(t * 2) * (isFlagshipV2 ? 0.032 : 0.025), // natural anatomical oval waist
        weights: [[b.pelvis, 0.14], [b.spine, 0.7], [b.chest, 0.16]],
      },
      {
        y: 0.94,
        cx: isFlagshipV2 ? (spec.id === 'voss' ? 0.002 : -0.0015) : 0,
        rx: 0.166 * Math.max(waistScale, shoulderScale * 0.91) * chestScale,
        rz: 0.122,
        shape: (t) =>
          1 +
          Math.max(0, Math.cos(t)) * (isFlagshipV2 ? 0.054 : 0.045) +
          (isFlagshipV2 ? Math.pow(Math.abs(Math.sin(t)), 2.2) * 0.032 : 0), // latissimus & ribcage flare
        weights: [[b.spine, 0.36], [b.chest, 0.64]],
      },
      {
        y: 1.03,
        cx: isFlagshipV2 ? (spec.id === 'voss' ? 0.0028 : -0.0022) : 0,
        rx: 0.181 * shoulderScale * chestScale,
        rz: 0.127,
        shape: (t) =>
          1 +
          Math.max(0, Math.cos(t)) * (isFlagshipV2 ? 0.068 : 0.06) -
          Math.max(0, -Math.cos(t)) * (isFlagshipV2 ? 0.022 : 0.015), // pectoral plane + subtle upper-back contour
        zOffset: isFlagshipV2
          ? (t) => Math.max(0, Math.cos(t)) * 0.008 - Math.exp(-Math.pow(Math.sin(t) * 3.2, 2)) * Math.max(0, -Math.cos(t)) * 0.006
          : undefined,
        weights: [[b.spine, 0.16], [b.chest, 0.84]],
      },
      {
        y: 1.12,
        cx: isFlagshipV2 ? (spec.id === 'voss' ? 0.0025 : -0.002) : 0,
        rx: (isFlagshipV2 ? 0.191 : 0.198) * shoulderScale * chestScale,
        rz: 0.118,
        shape: (t) =>
          1 + Math.pow(Math.abs(Math.sin(t)), 1.5) * (isFlagshipV2 ? 0.066 : 0.065), // natural clavicle & deltoid curve
        weights: [[b.chest, 0.88], [b.neck, 0.12]],
      },
      {
        // Trapezius slope height adapts subtly with `proportions.shoulderSlope`
        y: 1.175 + (1 - shoulderSlope) * 0.018,
        rx: (isFlagshipV2 ? 0.166 : 0.172) * shoulderScale * chestScale,
        rz: 0.102,
        weights: [[b.chest, 0.68], [b.neck, 0.28], [b.head, 0.04]],
      },
      {
        y: 1.215 + (1 - shoulderSlope) * 0.01,
        rx: 0.114 * shoulderScale,
        rz: 0.084,
        weights: [[b.chest, 0.34], [b.neck, 0.56], [b.head, 0.1]],
      },
      {
        y: 1.242,
        rx: 0.082,
        rz: 0.071,
        weights: [[b.chest, 0.14], [b.neck, 0.72], [b.head, 0.14]],
      },
    ],
    radSegs,
    { capBottom: true, capTop: true, vScale: 1.4 }
  );
  makeSkinned('skinned_torso_shoulders', torsoGeo, charMats.coatMat);

  // 3. CONTINUOUS SKIN NECK (smoothly anchored inside coat collar to skull base)
  const neckGeo = buildSkinnedLoftGeometry(
    [
      { y: 1.185, rx: 0.068, rz: 0.068, weights: [[b.chest, 0.42], [b.neck, 0.54], [b.head, 0.04]] },
      { y: 1.23, rx: 0.056, rz: 0.058, weights: [[b.chest, 0.12], [b.neck, 0.7], [b.head, 0.18]] },
      { y: 1.275, rx: 0.049, rz: 0.052, weights: [[b.neck, 0.46], [b.head, 0.54]] },
      { y: 1.325, rx: 0.046, rz: 0.048, weights: [[b.neck, 0.18], [b.head, 0.82]] },
    ],
    radSegs,
    { capTop: true, vScale: 0.8 }
  );
  makeSkinned('skinned_neck', neckGeo, charMats.skinShadowMat);

  // 4. CONTINUOUS TAILORED COAT SKIRT (skipped on `human_v4` where genuine separate garment panels attach)
  const isShort = spec.shortJacket;
  if (!isHumanV4) {
    const skirtGeo = buildTailoredCoatSkirtGeometry({
      waistScale,
      chestScale,
      hipScale,
      radialSegments: radSegs,
      isShort,
      bonePelvis: b.pelvis,
      boneSpine: b.spine,
      boneLeftHip: b.left_hip,
      boneRightHip: b.right_hip,
      isVoss: spec.id === 'voss',
      garmentPattern: spec.garmentPattern,
    });
    makeSkinned('skinned_coat_skirt', skirtGeo, charMats.coatMat);
  }

  // 5. CONTINUOUS LEFT & RIGHT ARMS (deltoid -> biceps -> smooth cubital/elbow -> forearm -> wrist cuff)
  const buildArm = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const xBase = isLeft ? -shX : shX;
    const sign = isLeft ? -1 : 1;
    const bSh = isLeft ? b.left_shoulder : b.right_shoulder;
    const bEl = isLeft ? b.left_elbow : b.right_elbow;
    const bWr = isLeft ? b.left_wrist : b.right_wrist;

    const armGeo = buildSkinnedLoftGeometry(
      [
        // Flat-oval human wrist cuff end (world y = 0.735)
        {
          y: 0.735,
          cx: xBase,
          rx: 0.036 * wristOvalX * limbVol,
          rz: 0.04 * wristOvalZ * limbVol,
          weights: [[bEl, 0.24], [bWr, 0.76]],
        },
        {
          y: 0.758,
          cx: xBase,
          rx: 0.0355 * wristOvalX * limbVol,
          rz: 0.0395 * wristOvalZ * limbVol,
          weights: [[bEl, 0.52], [bWr, 0.48]],
        },
        {
          y: 0.785,
          cx: xBase,
          rx: 0.037 * wristOvalX * limbVol,
          rz: 0.041 * wristOvalZ * limbVol,
          weights: [[bEl, 0.78], [bWr, 0.22]],
        },
        { y: 0.832, cx: xBase, rx: 0.041 * limbVol, rz: 0.044 * limbVol, weights: [[bEl, 0.92], [bWr, 0.08]] },
        // Fullness of brachioradialis forearm muscle
        { y: 0.885, cx: xBase, rx: 0.046 * limbVol, rz: 0.05 * limbVol, weights: [[bEl, 0.82], [bSh, 0.16], [bWr, 0.02]] },
        // Continuous 3-bone smooth elbow blend zone (prevents pinching/collapse up to 110 deg bend)
        { y: 0.918, cx: xBase, rx: 0.044 * limbVol, rz: 0.048 * limbVol, weights: [[bEl, 0.66], [bSh, 0.34]] },
        {
          y: 0.942,
          cx: xBase,
          rx: 0.043 * limbVol,
          rz: 0.049 * limbVol,
          zOffset: (th) => -Math.max(0, -Math.cos(th)) * (isFlagshipV2 ? 0.007 : 0.005), // olecranon elbow tip
          weights: [[bEl, 0.48], [bSh, 0.52]],
        },
        { y: 0.968, cx: xBase, rx: 0.045 * limbVol, rz: 0.049 * limbVol, weights: [[bEl, 0.28], [bSh, 0.72]] },
        { y: 0.998, cx: xBase, rx: 0.048 * limbVol, rz: 0.052 * limbVol, weights: [[bEl, 0.1], [bSh, 0.86], [b.chest, 0.04]] },
        // Biceps / triceps contour (slightly taller along Z than X)
        {
          y: 1.042,
          cx: xBase,
          rx: 0.05 * limbVol,
          rz: 0.055 * limbVol,
          zOffset: isFlagshipV2 ? (th) => Math.cos(th) * 0.004 : undefined,
          weights: [[bSh, 0.88], [b.chest, 0.12]],
        },
        // Rounded deltoid cap tucked cleanly inside coat shoulder yoke!
        {
          y: 1.115,
          cx: xBase - sign * 0.008,
          rx: 0.056 * limbVol,
          rz: 0.059 * limbVol,
          weights: [[bSh, 0.66], [b.chest, 0.34]],
        },
        {
          y: 1.162,
          cx: xBase - sign * 0.02,
          rx: 0.053,
          rz: 0.055,
          weights: [[bSh, 0.38], [b.chest, 0.62]],
        },
        {
          y: 1.198,
          cx: xBase - sign * 0.036,
          rx: 0.036,
          rz: 0.04,
          weights: [[bSh, 0.14], [b.chest, 0.86]],
        },
      ],
      limbSegs,
      { capBottom: true, capTop: true, vScale: 1.2 }
    );
    makeSkinned(`skinned_${side}_arm`, armGeo, charMats.sleeveMat);
  };
  buildArm('left');
  buildArm('right');

  // 6. CONTINUOUS LEFT & RIGHT LEGS (pelvis socket -> thigh -> smooth knee bend -> calf -> boot hem)
  const buildLeg = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const xBase = isLeft ? -hipX : hipX;
    const bHip = isLeft ? b.left_hip : b.right_hip;
    const bKn = isLeft ? b.left_knee : b.right_knee;
    const bAnk = isLeft ? b.left_ankle : b.right_ankle;

    const legGeo = buildSkinnedLoftGeometry(
      [
        // Lower hem cuff overlapping boot collar smoothly (world y = 0.05) with tapered Achilles ankle
        { y: 0.05, cx: xBase, rx: 0.047 * limbVol, rz: 0.051 * limbVol, weights: [[bKn, 0.24], [bAnk, 0.76]] },
        {
          y: 0.088,
          cx: xBase,
          rx: 0.044 * limbVol,
          rz: 0.048 * limbVol,
          zOffset: isFlagshipV2 ? (th) => -Math.max(0, -Math.cos(th)) * 0.004 : undefined, // Achilles ridge
          weights: [[bKn, 0.58], [bAnk, 0.42]],
        },
        { y: 0.135, cx: xBase, rx: 0.046 * limbVol, rz: 0.052 * limbVol, weights: [[bKn, 0.84], [bAnk, 0.16]] },
        // Gastrocnemius calf muscle contour toward rear (-Z)
        {
          y: 0.245,
          cx: xBase,
          rx: 0.054 * limbVol,
          rz: 0.061 * limbVol,
          zOffset: (th) => -Math.max(0, -Math.cos(th)) * (isFlagshipV2 ? 0.011 : 0.008),
          weights: [[bKn, 0.9], [bHip, 0.08], [bAnk, 0.02]],
        },
        // Smooth anatomical knee bend blend zone (supports deep crouch & kneeling without collapse)
        { y: 0.312, cx: xBase, rx: 0.051 * limbVol, rz: 0.055 * limbVol, weights: [[bKn, 0.76], [bHip, 0.24]] },
        { y: 0.338, cx: xBase, rx: 0.049 * limbVol, rz: 0.054 * limbVol, weights: [[bKn, 0.6], [bHip, 0.4]] },
        {
          y: 0.36,
          cx: xBase,
          rx: 0.049 * limbVol,
          rz: 0.055 * limbVol,
          zOffset: (th) => Math.max(0, Math.cos(th)) * (isFlagshipV2 ? 0.008 : 0.006), // patella ridge
          weights: [[bKn, 0.46], [bHip, 0.54]],
        },
        { y: 0.388, cx: xBase, rx: 0.051 * limbVol, rz: 0.056 * limbVol, weights: [[bKn, 0.28], [bHip, 0.72]] },
        { y: 0.422, cx: xBase, rx: 0.055 * limbVol, rz: 0.06 * limbVol, weights: [[bKn, 0.12], [bHip, 0.86], [b.pelvis, 0.02]] },
        // Quadriceps anterior fullness & hamstring rear sweep
        {
          y: 0.515,
          cx: xBase,
          rx: 0.065 * limbVol,
          rz: 0.072 * limbVol,
          zOffset: isFlagshipV2 ? (th) => Math.max(0, Math.cos(th)) * 0.006 - Math.max(0, -Math.cos(th)) * 0.005 : undefined,
          weights: [[bHip, 0.9], [b.pelvis, 0.08], [bKn, 0.02]],
        },
        { y: 0.635, cx: xBase, rx: 0.074 * limbVol, rz: 0.08 * limbVol, weights: [[bHip, 0.7], [b.pelvis, 0.3]] },
        // Seamless hip seat tucked smoothly inside pelvis trouser block
        { y: 0.725, cx: xBase * 0.92, rx: 0.072, rz: 0.078, weights: [[bHip, 0.36], [b.pelvis, 0.64]] },
      ],
      limbSegs,
      { capBottom: true, capTop: true, vScale: 1.5 }
    );
    makeSkinned(`skinned_${side}_leg`, legGeo, charMats.trousersMat);
  };
  buildLeg('left');
  buildLeg('right');

  // Force initial inverse bind matrices cleanly in rest pose
  pelvis.updateMatrixWorld(true);
  skeleton.calculateInverses();

  // Single authoritative per-frame transform synchronization from `locomotionBlender`
  // Propagates pelvis, split spine/chest, split neck/head, shoulders, elbows, WRISTS, hips, knees & ankles
  const syncFromRigTransforms = (rig: CharacterRig3D) => {
    bones.pelvis.position.set(rig.pelvis.position.x, rig.pelvis.position.y, rig.pelvis.position.z);
    bones.pelvis.rotation.set(
      rig.pelvis.rotation.x + pelvisTilt,
      rig.pelvis.rotation.y,
      rig.pelvis.rotation.z
    );

    // Distribute torso bend naturally across spine (38%) and chest (62%) plus canonical posture bias
    bones.spine.rotation.set(
      (rig.torso.rotation.x + postureLean) * 0.38,
      rig.torso.rotation.y * 0.35,
      rig.torso.rotation.z * 0.4
    );
    bones.chest.rotation.set(
      (rig.torso.rotation.x + postureLean) * 0.62,
      rig.torso.rotation.y * 0.65,
      rig.torso.rotation.z * 0.6
    );

    // Split neck inertia softly (35% neck, 65% skull)
    bones.neck.rotation.set(rig.headGroup.rotation.x * 0.35, rig.headGroup.rotation.y * 0.38, 0);
    bones.head.rotation.set(rig.headGroup.rotation.x * 0.65, rig.headGroup.rotation.y * 0.62, 0);

    // Shoulders, elbows & authoritative wrist alignment matching `rig.leftWrist` / `rig.rightWrist` 1:1
    bones.left_shoulder.rotation.copy(rig.leftShoulder.rotation);
    bones.left_elbow.rotation.copy(rig.leftElbow.rotation);
    if (rig.leftWrist) {
      bones.left_wrist.rotation.copy(rig.leftWrist.rotation);
    } else {
      bones.left_wrist.rotation.set(THREE.MathUtils.clamp(-rig.leftElbow.rotation.x * 0.14, -0.28, 0.28), 0, 0);
    }

    bones.right_shoulder.rotation.copy(rig.rightShoulder.rotation);
    bones.right_elbow.rotation.copy(rig.rightElbow.rotation);
    if (rig.rightWrist) {
      bones.right_wrist.rotation.copy(rig.rightWrist.rotation);
    } else {
      bones.right_wrist.rotation.set(THREE.MathUtils.clamp(-rig.rightElbow.rotation.x * 0.14, -0.28, 0.28), 0, 0);
    }

    // Legs & ankles (exact foot-plant alignment)
    bones.left_hip.rotation.copy(rig.leftHip.rotation);
    bones.left_knee.rotation.copy(rig.leftKnee.rotation);
    bones.left_ankle.rotation.copy(rig.leftAnkle.rotation);

    bones.right_hip.rotation.copy(rig.rightHip.rotation);
    bones.right_knee.rotation.copy(rig.rightKnee.rotation);
    bones.right_ankle.rotation.copy(rig.rightAnkle.rotation);
  };

  return {
    rootGroup,
    skeleton,
    bones,
    skinnedMeshes,
    vertexCount,
    triangleCount,
    anatomyProfile,
    syncFromRigTransforms,
    geometriesToDispose,
    materialsToDispose,
    dispose: () => {
      for (const g of geometriesToDispose) {
        try {
          g.dispose();
        } catch {
          // ignore double dispose
        }
      }
      for (const m of materialsToDispose) {
        try {
          m.dispose();
        } catch {
          // ignore double dispose
        }
      }
      skeleton.dispose();
    },
  };
}
