import * as THREE from 'three';
import type { GraphicsPreset } from '../../../types/game';
import type { CharacterArtSpec } from './characterArtBible';
import type { CharacterPbrMaterials } from '../materials/characterMaterials3D';
import type { CharacterRig3D } from './characterRig';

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
 * Builds an articulated 5-digit stylized realistic hand (contoured metacarpal palm arch,
 * 4 individually sculpted tapered curled fingers, and opposed sculpted thumb).
 * Replaces the single squashed-sphere mitten on flagship characters.
 */
export function buildArticulatedHandGroup(
  side: 'left' | 'right',
  skinMat: THREE.Material,
  quality: GraphicsPreset,
  castShadow: boolean,
  trackGeo: <T extends THREE.BufferGeometry>(g: T) => T
): THREE.Group {
  const handGroup = new THREE.Group();
  handGroup.name = `${side}_articulated_hand`;
  const sign = side === 'left' ? 1 : -1; // thumb points inward toward torso (+X on left hand)
  const seg = quality === 'performance' ? 6 : quality === 'cinematic' ? 10 : 8;

  // Sculpted metacarpal palm arch (wider across knuckles, tapered cleanly at wrist)
  const palmGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.058, 0.028, 3, 3, 2));
  const pPos = palmGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pPos.count; i += 1) {
    let x = pPos.getX(i);
    const y = pPos.getY(i);
    let z = pPos.getZ(i);
    const wristT = THREE.MathUtils.clamp((y + 0.029) / 0.058, 0, 1); // 0=knuckles, 1=wrist
    x *= 1.04 - wristT * 0.24;
    // Slight palmar hollowing on +Z grip side, convex knuckle arch on back
    const edge = Math.abs(x) / 0.029;
    z *= 0.85 + (1 - edge * edge) * 0.28;
    if (z > 0 && wristT < 0.7) {
      z -= (1 - edge * 0.6) * 0.004;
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

  // 4 individually sculpted, slightly curled, tapered fingers (index, middle, ring, pinky)
  const fingerSpecs: Array<{ name: string; x: number; proxLen: number; distLen: number; r: number; curl: number }> = [
    { name: 'index', x: sign * 0.021, proxLen: 0.028, distLen: 0.021, r: 0.0072, curl: 0.34 },
    { name: 'middle', x: sign * 0.007, proxLen: 0.031, distLen: 0.023, r: 0.0075, curl: 0.38 },
    { name: 'ring', x: -sign * 0.007, proxLen: 0.028, distLen: 0.021, r: 0.0071, curl: 0.44 },
    { name: 'pinky', x: -sign * 0.0205, proxLen: 0.022, distLen: 0.017, r: 0.0061, curl: 0.5 },
  ];

  for (const fs of fingerSpecs) {
    const base = new THREE.Group();
    base.name = `${side}_finger_${fs.name}`;
    base.position.set(fs.x, -0.053, 0.006);
    base.rotation.x = fs.curl;
    handGroup.add(base);

    const proxGeo = trackGeo(new THREE.CylinderGeometry(fs.r * 0.92, fs.r, fs.proxLen, seg));
    const prox = new THREE.Mesh(proxGeo, skinMat);
    prox.position.y = -fs.proxLen * 0.5;
    prox.castShadow = castShadow;
    base.add(prox);

    const midPivot = new THREE.Group();
    midPivot.position.y = -fs.proxLen;
    midPivot.rotation.x = fs.curl * 0.72;
    base.add(midPivot);

    const distGeo = trackGeo(new THREE.CapsuleGeometry(fs.r * 0.78, fs.distLen * 0.65, 3, seg));
    const dist = new THREE.Mesh(distGeo, skinMat);
    dist.position.y = -fs.distLen * 0.45;
    midPivot.add(dist);
  }

  // Opposed articulated thumb (thenar pad + 2 tapered phalanges)
  const thumbPivot = new THREE.Group();
  thumbPivot.name = `${side}_thumb_pivot`;
  thumbPivot.position.set(sign * 0.026, -0.024, 0.013);
  thumbPivot.rotation.set(0.36, sign * -0.45, sign * -0.52);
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
  thumbTip.position.set(0, -0.029, 0.005);
  thumbTip.rotation.x = 0.34;
  thumbPivot.add(thumbTip);

  return handGroup;
}

/**
 * Builds the continuous-mesh 17-bone GPU `SkinnedMesh` character body for flagship
 * benchmarks (`investigator` & `voss`), replacing disconnected rigid torso/limb spheres
 * and cylindrical hinge gaps with smooth Linear Blend Skinning vertex deformation.
 */
export function buildFlagshipSkinnedBody(
  spec: CharacterArtSpec,
  charMats: CharacterPbrMaterials,
  quality: GraphicsPreset,
  castShadow: boolean
): SkinnedCharacterHandle {
  const radSegs = quality === 'performance' ? 14 : quality === 'cinematic' ? 28 : 22;
  const limbSegs = quality === 'performance' ? 12 : quality === 'cinematic' ? 22 : 16;

  const hipScale = spec.hipWidthScale;
  const waistScale = spec.waistTaperScale;
  const chestScale = spec.chestWidthScale;
  const shoulderScale = spec.shoulderWidthScale;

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

  const shX = 0.195 * shoulderScale;
  const leftShoulder = makeBone('left_shoulder', -shX, 0.2, 0, chest); // world y = 1.17
  const leftElbow = makeBone('left_elbow', 0, -0.23, 0, leftShoulder); // world y = 0.94
  makeBone('left_wrist', 0, -0.205, 0, leftElbow); // world y = 0.735

  const rightShoulder = makeBone('right_shoulder', shX, 0.2, 0, chest);
  const rightElbow = makeBone('right_elbow', 0, -0.23, 0, rightShoulder);
  makeBone('right_wrist', 0, -0.205, 0, rightElbow);

  const hipX = 0.088 * hipScale;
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

  // 2. CONTINUOUS TORSO + SHOULDERS + TRAPEZIUS YOKE (seamless waist-to-collar garment)
  const torsoGeo = buildSkinnedLoftGeometry(
    [
      {
        y: 0.72,
        rx: 0.148 * hipScale * chestScale,
        rz: 0.112,
        weights: [[b.pelvis, 0.85], [b.spine, 0.15]],
      },
      {
        y: 0.78,
        rx: 0.151 * waistScale * chestScale,
        rz: 0.112,
        weights: [[b.pelvis, 0.45], [b.spine, 0.55]],
      },
      {
        y: 0.85,
        rx: 0.155 * waistScale * chestScale,
        rz: 0.116,
        shape: (t) => 1 + Math.cos(t * 2) * 0.025, // slight tailored front/back flatness
        weights: [[b.pelvis, 0.12], [b.spine, 0.78], [b.chest, 0.1]],
      },
      {
        y: 0.94,
        rx: 0.168 * Math.max(waistScale, shoulderScale * 0.92) * chestScale,
        rz: 0.124,
        shape: (t) => 1 + Math.max(0, Math.cos(t)) * 0.045, // subtle chest ribcage expansion
        weights: [[b.spine, 0.42], [b.chest, 0.58]],
      },
      {
        y: 1.03,
        rx: 0.184 * shoulderScale * chestScale,
        rz: 0.129,
        shape: (t) => 1 + Math.max(0, Math.cos(t)) * 0.06 - Math.max(0, -Math.cos(t)) * 0.015,
        weights: [[b.spine, 0.15], [b.chest, 0.85]],
      },
      {
        y: 1.12,
        rx: 0.198 * shoulderScale * chestScale,
        rz: 0.122,
        shape: (t) => 1 + Math.pow(Math.abs(Math.sin(t)), 1.6) * 0.065, // broad deltoid/clavicle slope
        weights: [[b.chest, 0.92], [b.neck, 0.08]],
      },
      {
        y: 1.175,
        rx: 0.174 * shoulderScale * chestScale,
        rz: 0.106,
        weights: [[b.chest, 0.75], [b.neck, 0.25]],
      },
      {
        y: 1.215,
        rx: 0.118 * shoulderScale,
        rz: 0.086,
        weights: [[b.chest, 0.42], [b.neck, 0.58]],
      },
      {
        y: 1.242,
        rx: 0.084,
        rz: 0.072,
        weights: [[b.chest, 0.18], [b.neck, 0.82]],
      },
    ],
    radSegs,
    { capBottom: true, capTop: true, vScale: 1.4 }
  );
  makeSkinned('skinned_torso_shoulders', torsoGeo, charMats.coatMat);

  // 3. CONTINUOUS SKIN NECK (smoothly anchored inside coat collar to skull base)
  const neckGeo = buildSkinnedLoftGeometry(
    [
      { y: 1.185, rx: 0.068, rz: 0.068, weights: [[b.chest, 0.45], [b.neck, 0.55]] },
      { y: 1.23, rx: 0.056, rz: 0.058, weights: [[b.neck, 0.82], [b.head, 0.18]] },
      { y: 1.275, rx: 0.049, rz: 0.052, weights: [[b.neck, 0.45], [b.head, 0.55]] },
      { y: 1.325, rx: 0.046, rz: 0.048, weights: [[b.neck, 0.15], [b.head, 0.85]] },
    ],
    radSegs,
    { capTop: true, vScale: 0.8 }
  );
  makeSkinned('skinned_neck', neckGeo, charMats.skinShadowMat);

  // 4. CONTINUOUS TAILORED COAT SKIRT (weighted to pelvis + gentle leg follow so legs avoid harsh clipping)
  const isShort = spec.shortJacket;
  const skirtTopY = 0.82;
  const skirtBotY = isShort ? 0.655 : 0.47;
  const skirtRings: LoftRingSpec[] = [];
  const skirtSteps = isShort ? 4 : 7;
  for (let i = 0; i <= skirtSteps; i += 1) {
    const t = i / skirtSteps; // 0 = waist, 1 = hem
    const y = THREE.MathUtils.lerp(skirtTopY, skirtBotY, t);
    const rx = THREE.MathUtils.lerp(0.156 * waistScale * chestScale, (isShort ? 0.19 : 0.242) * chestScale, Math.pow(t, 0.86));
    const rz = THREE.MathUtils.lerp(0.118, isShort ? 0.14 : 0.184, Math.pow(t, 0.88));
    // Smooth organic heavy-wool drape ripples growing toward lower hem
    const legFollow = Math.pow(t, 1.3) * 0.28;
    skirtRings.push({
      y,
      rx,
      rz,
      shape: (th) => {
        const fold =
          (Math.sin(th * 5 + 0.45) * 0.036 + Math.cos(th * 9 - 0.7) * 0.016) * t * t;
        return 1 + fold;
      },
      weights:
        t < 0.25
          ? [[b.pelvis, 0.82], [b.spine, 0.18]]
          : [[b.pelvis, 1 - legFollow * 2], [b.left_hip, legFollow], [b.right_hip, legFollow]],
    });
  }
  const skirtGeo = buildSkinnedLoftGeometry(skirtRings, radSegs, { vScale: 1.0 });
  makeSkinned('skinned_coat_skirt', skirtGeo, charMats.coatMat);

  // 5. CONTINUOUS LEFT & RIGHT ARMS (deltoid -> biceps -> anatomical elbow bend -> forearm -> cuff)
  const buildArm = (side: 'left' | 'right') => {
    const isLeft = side === 'left';
    const xBase = isLeft ? -shX : shX;
    const sign = isLeft ? -1 : 1;
    const bSh = isLeft ? b.left_shoulder : b.right_shoulder;
    const bEl = isLeft ? b.left_elbow : b.right_elbow;
    const bWr = isLeft ? b.left_wrist : b.right_wrist;

    const armGeo = buildSkinnedLoftGeometry(
      [
        // Wrist cuff end (world y = 0.735)
        { y: 0.735, cx: xBase, rx: 0.039, rz: 0.041, weights: [[bEl, 0.3], [bWr, 0.7]] },
        { y: 0.768, cx: xBase, rx: 0.037, rz: 0.039, weights: [[bEl, 0.65], [bWr, 0.35]] },
        { y: 0.825, cx: xBase, rx: 0.042, rz: 0.044, weights: [[bEl, 0.94], [bWr, 0.06]] },
        // Fullness of brachioradialis forearm muscle
        { y: 0.885, cx: xBase, rx: 0.046, rz: 0.049, weights: [[bEl, 0.9], [bSh, 0.1]] },
        // Continuous smooth elbow joint blend zone (ZERO ball seam!)
        { y: 0.922, cx: xBase, rx: 0.044, rz: 0.047, weights: [[bEl, 0.68], [bSh, 0.32]] },
        {
          y: 0.942,
          cx: xBase,
          rx: 0.043,
          rz: 0.048,
          zOffset: (th) => -Math.max(0, -Math.cos(th)) * 0.005, // subtle olecranon elbow tip
          weights: [[bEl, 0.45], [bSh, 0.55]],
        },
        { y: 0.968, cx: xBase, rx: 0.045, rz: 0.049, weights: [[bEl, 0.2], [bSh, 0.8]] },
        // Biceps / triceps contour
        { y: 1.035, cx: xBase, rx: 0.051, rz: 0.054, weights: [[bSh, 0.94], [b.chest, 0.06]] },
        // Rounded deltoid cap tucked cleanly inside coat shoulder yoke!
        {
          y: 1.115,
          cx: xBase - sign * 0.008,
          rx: 0.056,
          rz: 0.058,
          weights: [[bSh, 0.72], [b.chest, 0.28]],
        },
        {
          y: 1.168,
          cx: xBase - sign * 0.022,
          rx: 0.052,
          rz: 0.054,
          weights: [[bSh, 0.35], [b.chest, 0.65]],
        },
        {
          y: 1.198,
          cx: xBase - sign * 0.036,
          rx: 0.036,
          rz: 0.04,
          weights: [[bSh, 0.12], [b.chest, 0.88]],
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
        // Lower hem cuff overlapping boot collar smoothly (world y = 0.05)
        { y: 0.05, cx: xBase, rx: 0.049, rz: 0.052, weights: [[bKn, 0.28], [bAnk, 0.72]] },
        { y: 0.085, cx: xBase, rx: 0.046, rz: 0.049, weights: [[bKn, 0.65], [bAnk, 0.35]] },
        { y: 0.145, cx: xBase, rx: 0.047, rz: 0.052, weights: [[bKn, 0.94], [bAnk, 0.06]] },
        // Gastrocnemius calf muscle contour toward rear (-Z)
        {
          y: 0.245,
          cx: xBase,
          rx: 0.054,
          rz: 0.06,
          zOffset: (th) => -Math.max(0, -Math.cos(th)) * 0.008,
          weights: [[bKn, 0.96], [bHip, 0.04]],
        },
        // Smooth anatomical knee bend blend zone (ZERO sphere seam!)
        { y: 0.325, cx: xBase, rx: 0.05, rz: 0.054, weights: [[bKn, 0.72], [bHip, 0.28]] },
        {
          y: 0.36,
          cx: xBase,
          rx: 0.049,
          rz: 0.054,
          zOffset: (th) => Math.max(0, Math.cos(th)) * 0.006, // subtle patella ridge
          weights: [[bKn, 0.48], [bHip, 0.52]],
        },
        { y: 0.398, cx: xBase, rx: 0.052, rz: 0.056, weights: [[bKn, 0.2], [bHip, 0.8]] },
        // Quadriceps & hamstring thigh volume
        { y: 0.515, cx: xBase, rx: 0.065, rz: 0.071, weights: [[bHip, 0.96], [b.pelvis, 0.04]] },
        { y: 0.635, cx: xBase, rx: 0.074, rz: 0.079, weights: [[bHip, 0.78], [b.pelvis, 0.22]] },
        // Seamless hip seat tucked smoothly inside pelvis trouser block
        { y: 0.725, cx: xBase * 0.92, rx: 0.072, rz: 0.078, weights: [[bHip, 0.38], [b.pelvis, 0.62]] },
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

  // Zero-allocation per-frame transform synchronization from `locomotionBlender`
  const syncFromRigTransforms = (rig: CharacterRig3D) => {
    bones.pelvis.position.set(rig.pelvis.position.x, rig.pelvis.position.y, rig.pelvis.position.z);
    bones.pelvis.rotation.set(rig.pelvis.rotation.x, rig.pelvis.rotation.y, rig.pelvis.rotation.z);

    // Distribute torso bend naturally across spine (38%) and chest (62%) for organic posture
    bones.spine.rotation.set(
      rig.torso.rotation.x * 0.38,
      rig.torso.rotation.y * 0.35,
      rig.torso.rotation.z * 0.4
    );
    bones.chest.rotation.set(
      rig.torso.rotation.x * 0.62,
      rig.torso.rotation.y * 0.65,
      rig.torso.rotation.z * 0.6
    );

    // Split neck inertia softly (35% neck, 65% skull)
    bones.neck.rotation.set(rig.headGroup.rotation.x * 0.35, rig.headGroup.rotation.y * 0.38, 0);
    bones.head.rotation.set(rig.headGroup.rotation.x * 0.65, rig.headGroup.rotation.y * 0.62, 0);

    // Shoulders, elbows & subtle natural wrist alignment
    bones.left_shoulder.rotation.copy(rig.leftShoulder.rotation);
    bones.left_elbow.rotation.copy(rig.leftElbow.rotation);
    bones.left_wrist.rotation.x = THREE.MathUtils.clamp(-rig.leftElbow.rotation.x * 0.14, -0.25, 0.25);

    bones.right_shoulder.rotation.copy(rig.rightShoulder.rotation);
    bones.right_elbow.rotation.copy(rig.rightElbow.rotation);
    bones.right_wrist.rotation.x = THREE.MathUtils.clamp(-rig.rightElbow.rotation.x * 0.14, -0.25, 0.25);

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
