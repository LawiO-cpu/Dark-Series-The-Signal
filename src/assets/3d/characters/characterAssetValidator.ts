import * as THREE from 'three';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import type { CharacterArchetypeId } from './characterRig';
import { CHARACTER_MORPH_TARGET_NAMES } from './stylizedCharacterGeometry';
import type { SkinnedBoneName } from './skinnedCharacterBuilder';

/**
 * Character GLB/glTF Provenance & Licensing Manifest Record.
 * Every production sculpted character registered for runtime loading MUST supply
 * verifiable origin, author, license, and SHA-256 checksum metadata.
 */
export interface CharacterAssetProvenance {
  archetype: CharacterArchetypeId;
  /** Optional era variant scope (e.g., 1920, 1953, 1986, 2019). Omit for all-era base model. */
  year?: YearKey;
  /** Optional quality tier scope. Omit to serve across tiers that pass budget validation. */
  tier?: GraphicsPreset;
  /** Optional approved wardrobe variant identifier (e.g., 'storm_shell', 'archivist_coat'). */
  wardrobeVariant?: string;
  assetUrl: string;
  version: string;
  author: string;
  license: 'original_studio' | 'cc_by_4' | 'cc0' | 'commercial_licensed';
  originTool: 'blender' | 'zbrush' | 'maya' | 'other';
  sha256: string;
  createdAtIso: string;
  notes?: string;
}

/**
 * Structured variant descriptor supporting per-character, timeline era,
 * quality tier, and approved wardrobe variant GLB overrides.
 */
export interface CharacterGltfVariantSpec {
  id: string;
  archetype: CharacterArchetypeId;
  assetUrl: string;
  /** Optional era restriction; omit for universal era fallback. */
  year?: YearKey;
  /** Optional graphics tier target; omit for any tier passing budget checks. */
  tier?: GraphicsPreset;
  /** Optional approved wardrobe variant slug. */
  wardrobeVariant?: string;
  /** Human-readable label shown inside Character Import Lab & registry diagnostics. */
  label: string;
  provenanceKey?: string;
}

/**
 * Multi-gate production approval state.
 * A GLB asset passing file validation MUST NOT automatically replace a live gameplay
 * character until visual, animation, equipment, and gameplay compatibility checks
 * are explicitly signed off.
 */
export type CharacterApprovalStatus =
  | 'draft'
  | 'in_review'
  | 'approved'
  | 'rolled_back'
  | 'rejected';

export interface CharacterAssetApprovalRecord {
  /** Matches `CharacterGltfVariantSpec.id` or base `CharacterArchetypeId`. */
  assetId: string;
  archetype: CharacterArchetypeId;
  version: string;
  status: CharacterApprovalStatus;
  gates: {
    fileValidationPassed: boolean;
    visualApproved: boolean;
    animationTested: boolean;
    equipmentTested: boolean;
    gameplayCompatTested: boolean;
  };
  reviewer?: string;
  approvedAtIso?: string;
  rollbackReason?: string;
  notes?: string;
}

/**
 * Authoritative registry of verified external GLB provenance records.
 * Intentionally EMPTY until real sculpted character assets exist on disk —
 * zero placeholder URLs or fabricated asset entries.
 */
export const CHARACTER_GLTF_PROVENANCE_REGISTRY: Partial<
  Record<string, CharacterAssetProvenance>
> = {};

/**
 * Authoritative approval ledger gating runtime activation of sculpted GLB assets.
 * Intentionally EMPTY until real sculpted assets pass all 5 sign-off gates.
 */
export const CHARACTER_GLTF_APPROVAL_REGISTRY: Partial<
  Record<string, CharacterAssetApprovalRecord>
> = {};

/**
 * Returns true strictly when an asset record is manually marked `'approved'` AND all
 * 5 sign-off gates (validation, visual, animation, equipment, gameplay) are true.
 */
export function isCharacterApprovalReady(
  record: CharacterAssetApprovalRecord | null | undefined
): boolean {
  if (!record || record.status !== 'approved') return false;
  const g = record.gates;
  return Boolean(
    g.fileValidationPassed &&
      g.visualApproved &&
      g.animationTested &&
      g.equipmentTested &&
      g.gameplayCompatTested
  );
}

/**
 * Pure helper producing a rolled-back copy of an approval record so runtime resolution
 * immediately reverts to the reliable procedural fallback rig.
 */
export function rollbackCharacterApproval(
  record: CharacterAssetApprovalRecord,
  reason: string,
  timestampIso = new Date().toISOString()
): CharacterAssetApprovalRecord {
  return {
    ...record,
    status: 'rolled_back',
    rollbackReason: reason.trim() || 'Manual rollback to procedural fallback',
    notes: `${record.notes ? `${record.notes} | ` : ''}Rolled back at ${timestampIso}`,
  };
}

/** Canonical 17-bone hierarchy expected on imported sculpted GLB rigs. */
export const REQUIRED_CANONICAL_BONES: readonly SkinnedBoneName[] = [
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
] as const;

export const BONE_MATCH_ALIASES: Record<SkinnedBoneName, string[]> = {
  pelvis: ['pelvis', 'hips', 'hip_root', 'root_hips'],
  spine: ['spine', 'spine_01', 'spine1'],
  chest: ['chest', 'spine_02', 'spine2', 'upper_chest'],
  neck: ['neck', 'neck_01'],
  head: ['head', 'skull'],
  left_shoulder: ['left_shoulder', 'leftarm', 'upperarm_l', 'upper_arm.l', 'arm_l'],
  left_elbow: ['left_elbow', 'leftforearm', 'lowerarm_l', 'forearm.l', 'forearm_l'],
  left_wrist: ['left_wrist', 'lefthand', 'hand_l', 'hand.l'],
  right_shoulder: ['right_shoulder', 'rightarm', 'upperarm_r', 'upper_arm.r', 'arm_r'],
  right_elbow: ['right_elbow', 'rightforearm', 'lowerarm_r', 'forearm.r', 'forearm_r'],
  right_wrist: ['right_wrist', 'righthand', 'hand_r', 'hand.r'],
  left_hip: ['left_hip', 'leftupleg', 'thigh_l', 'thigh.l'],
  left_knee: ['left_knee', 'leftleg', 'calf_l', 'shin.l', 'shin_l'],
  left_ankle: ['left_ankle', 'leftfoot', 'foot_l', 'foot.l'],
  right_hip: ['right_hip', 'rightupleg', 'thigh_r', 'thigh.r'],
  right_knee: ['right_knee', 'rightleg', 'calf_r', 'shin.r', 'shin_r'],
  right_ankle: ['right_ankle', 'rightfoot', 'foot_r', 'foot.r'],
};

export interface CharacterGltfBudget {
  maxTriangles: number;
  maxDrawCalls: number;
  maxTextureDim: number;
  maxTextureMemoryMb: number;
  minHeightM: number;
  maxHeightM: number;
}

export const CHARACTER_GLTF_VALIDATION_BUDGETS: Record<GraphicsPreset, CharacterGltfBudget> = {
  performance: {
    maxTriangles: 8500,
    maxDrawCalls: 24,
    maxTextureDim: 1024,
    maxTextureMemoryMb: 12,
    minHeightM: 1.45,
    maxHeightM: 2.08,
  },
  balanced: {
    maxTriangles: 22000,
    maxDrawCalls: 42,
    maxTextureDim: 2048,
    maxTextureMemoryMb: 32,
    minHeightM: 1.45,
    maxHeightM: 2.08,
  },
  cinematic: {
    maxTriangles: 48000,
    maxDrawCalls: 64,
    maxTextureDim: 2048,
    maxTextureMemoryMb: 64,
    minHeightM: 1.45,
    maxHeightM: 2.08,
  },
};

export type ValidationCheckStatus = 'pass' | 'warn' | 'fail';

export type ValidationCheckId =
  | 'skeleton_compatibility'
  | 'bind_pose'
  | 'orientation_and_scale'
  | 'animation_compatibility'
  | 'facial_morph_targets'
  | 'material_compatibility'
  | 'equipment_sockets'
  | 'geometry_complexity'
  | 'texture_dimensions'
  | 'licensing_and_provenance';

export interface ValidationCheckResult {
  id: ValidationCheckId;
  label: string;
  status: ValidationCheckStatus;
  summary: string;
  details?: string[];
}

export interface CharacterAssetValidationReport {
  archetype: CharacterArchetypeId;
  tier: GraphicsPreset;
  overallStatus: ValidationCheckStatus;
  approvedForProduction: boolean;
  metrics: {
    boneCount: number;
    matchedBones: number;
    triangles: number;
    vertices: number;
    meshCount: number;
    skinnedMeshCount: number;
    materialCount: number;
    textureCount: number;
    estimatedTextureMemoryMb: number;
    heightM: number;
    minYM: number;
    clipCount: number;
    morphTargetCount: number;
  };
  checks: ValidationCheckResult[];
}

function findMatchingObject(root: THREE.Object3D, patterns: string[]): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  root.traverse((obj) => {
    if (found) return;
    const lower = obj.name.toLowerCase();
    if (patterns.some((p) => lower === p || lower.includes(p))) {
      found = obj;
    }
  });
  return found;
}

function estimateTextureBytes(tex: THREE.Texture | null | undefined): {
  bytes: number;
  maxDim: number;
  isPowerOfTwo: boolean;
} {
  if (!tex || !tex.image) return { bytes: 0, maxDim: 0, isPowerOfTwo: true };
  const img = tex.image as { width?: number; height?: number };
  const w = Math.max(0, Number(img.width) || 0);
  const h = Math.max(0, Number(img.height) || 0);
  if (w === 0 || h === 0) return { bytes: 0, maxDim: 0, isPowerOfTwo: true };
  const pow2 = (n: number) => (n & (n - 1)) === 0;
  // RGBA8 base * 1.333 mipmap overhead
  const bytes = w * h * 4 * 1.3333;
  return {
    bytes,
    maxDim: Math.max(w, h),
    isPowerOfTwo: pow2(w) && pow2(h),
  };
}

/**
 * Validates any loaded Three.js GLB/glTF scene (or procedural rig root during QA)
 * against the DARK SERIES 10-point character production standard.
 */
export function validateGltfCharacterAsset(input: {
  archetype: CharacterArchetypeId;
  scene: THREE.Object3D;
  animations?: THREE.AnimationClip[];
  tier?: GraphicsPreset;
  provenance?: CharacterAssetProvenance | null;
}): CharacterAssetValidationReport {
  const tier: GraphicsPreset = input.tier ?? 'balanced';
  const budget = CHARACTER_GLTF_VALIDATION_BUDGETS[tier];
  const root = input.scene;
  const animations = input.animations ?? [];
  const provenance =
    input.provenance === undefined
      ? CHARACTER_GLTF_PROVENANCE_REGISTRY[input.archetype] ?? null
      : input.provenance;

  root.updateMatrixWorld(true);

  const checks: ValidationCheckResult[] = [];
  const boneSet = new Set<THREE.Bone>();
  const meshList: THREE.Mesh[] = [];
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  const materialSet = new Set<THREE.Material>();
  const textureSet = new Set<THREE.Texture>();
  const morphNames = new Set<string>();

  let triangles = 0;
  let vertices = 0;
  let nonOrthogonalBones = 0;
  let invalidMaterialParams = 0;

  const box = new THREE.Box3();
  const tmpScale = new THREE.Vector3();

  root.traverse((obj) => {
    if ((obj as THREE.Bone).isBone) {
      boneSet.add(obj as THREE.Bone);
    }
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) {
      const sm = obj as THREE.SkinnedMesh;
      skinnedMeshes.push(sm);
      if (sm.skeleton) {
        sm.skeleton.bones.forEach((b) => boneSet.add(b));
      }
    }
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      meshList.push(m);
      const geo = m.geometry;
      if (geo?.attributes?.position) {
        vertices += geo.attributes.position.count;
        triangles += geo.index ? geo.index.count / 3 : geo.attributes.position.count / 3;
      }
      if (m.morphTargetDictionary) {
        for (const k of Object.keys(m.morphTargetDictionary)) {
          morphNames.add(k);
        }
      }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat) continue;
        materialSet.add(mat);
        if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
          if (!Number.isFinite(mat.roughness) || !Number.isFinite(mat.metalness)) {
            invalidMaterialParams += 1;
          }
          const texSlots = [
            mat.map,
            mat.normalMap,
            mat.roughnessMap,
            mat.metalnessMap,
            mat.emissiveMap,
            mat.aoMap,
          ];
          for (const t of texSlots) {
            if (t) textureSet.add(t);
          }
        }
      }
      if (m.visible && m.geometry?.attributes?.position) {
        box.expandByObject(m);
      }
    }
  });

  // 1. Skeleton compatibility
  const matchedBones: SkinnedBoneName[] = [];
  const missingBones: SkinnedBoneName[] = [];
  for (const canonical of REQUIRED_CANONICAL_BONES) {
    const aliases = BONE_MATCH_ALIASES[canonical];
    const hit = findMatchingObject(root, aliases);
    if (hit) matchedBones.push(canonical);
    else missingBones.push(canonical);
  }
  const skelStatus: ValidationCheckStatus =
    missingBones.length === 0
      ? 'pass'
      : missingBones.length <= 3 && skinnedMeshes.length > 0
      ? 'warn'
      : 'fail';
  checks.push({
    id: 'skeleton_compatibility',
    label: 'Skeleton Compatibility',
    status: skelStatus,
    summary: `${matchedBones.length}/${REQUIRED_CANONICAL_BONES.length} canonical bones matched (${boneSet.size} total bones, ${skinnedMeshes.length} SkinnedMeshes).`,
    details: missingBones.length ? [`Missing: ${missingBones.join(', ')}`] : undefined,
  });

  // 2. Bind pose health
  let badScaleBones = 0;
  for (const bone of boneSet) {
    bone.getWorldScale(tmpScale);
    if (
      Math.abs(tmpScale.x - 1) > 0.15 ||
      Math.abs(tmpScale.y - 1) > 0.15 ||
      Math.abs(tmpScale.z - 1) > 0.15
    ) {
      badScaleBones += 1;
    }
    const e = bone.matrixWorld.elements;
    if (!e.every((v) => Number.isFinite(v))) nonOrthogonalBones += 1;
  }
  checks.push({
    id: 'bind_pose',
    label: 'Bind Pose Integrity',
    status: nonOrthogonalBones > 0 ? 'fail' : badScaleBones > 0 ? 'warn' : 'pass',
    summary:
      nonOrthogonalBones > 0
        ? `${nonOrthogonalBones} bone(s) contain non-finite matrix values.`
        : badScaleBones > 0
        ? `${badScaleBones} bone(s) have non-uniform/non-unit scale (>15% drift).`
        : 'All bone transforms finite with clean unit scale.',
  });

  // 3. Orientation & scale
  const heightM = box.isEmpty() ? 0 : box.max.y - box.min.y;
  const minYM = box.isEmpty() ? 0 : box.min.y;
  const groundedOk = Math.abs(minYM) <= 0.05;
  const heightOk = heightM >= budget.minHeightM && heightM <= budget.maxHeightM;
  checks.push({
    id: 'orientation_and_scale',
    label: 'Orientation & Scale',
    status: !heightOk ? 'fail' : !groundedOk ? 'warn' : 'pass',
    summary: `Height ${heightM.toFixed(2)}m (budget ${budget.minHeightM}–${budget.maxHeightM}m), sole minY=${minYM.toFixed(4)}m.`,
    details: !groundedOk ? ['Feet soles should sit flush near y = 0.00m.'] : undefined,
  });

  // 4. Animation compatibility
  let badClips = 0;
  let hasIdle = false;
  for (const clip of animations) {
    if (clip.name.toLowerCase().includes('idle')) hasIdle = true;
    if (!Number.isFinite(clip.duration) || clip.duration <= 0 || clip.tracks.length === 0) {
      badClips += 1;
    }
  }
  checks.push({
    id: 'animation_compatibility',
    label: 'Animation Clips',
    status:
      badClips > 0
        ? 'fail'
        : animations.length === 0 || !hasIdle
        ? 'warn'
        : 'pass',
    summary:
      animations.length === 0
        ? 'No embedded clips (will fall back to procedural locomotionBlender).'
        : `${animations.length} clip(s), idle=${hasIdle ? 'yes' : 'no'}, invalid=${badClips}.`,
  });

  // 5. Facial morph targets
  const matchedMorphs = CHARACTER_MORPH_TARGET_NAMES.filter((n) => morphNames.has(n));
  const missingMorphs = CHARACTER_MORPH_TARGET_NAMES.filter((n) => !morphNames.has(n));
  const morphStatus: ValidationCheckStatus =
    tier === 'performance'
      ? 'pass'
      : matchedMorphs.length >= 8
      ? 'pass'
      : matchedMorphs.length >= 4
      ? 'warn'
      : 'fail';
  checks.push({
    id: 'facial_morph_targets',
    label: 'Facial Morph Targets',
    status: morphStatus,
    summary: `${matchedMorphs.length}/${CHARACTER_MORPH_TARGET_NAMES.length} canonical morph targets found.`,
    details: missingMorphs.length && tier !== 'performance' ? [`Missing: ${missingMorphs.join(', ')}`] : undefined,
  });

  // 6. Material compatibility
  let pbrCount = 0;
  for (const mat of materialSet) {
    if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
      pbrCount += 1;
    }
  }
  checks.push({
    id: 'material_compatibility',
    label: 'PBR Materials',
    status: invalidMaterialParams > 0 ? 'fail' : pbrCount === 0 ? 'warn' : 'pass',
    summary: `${pbrCount}/${materialSet.size} PBR materials (MeshStandard/MeshPhysical), invalidParams=${invalidMaterialParams}.`,
  });

  // 7. Equipment sockets
  const rightSocket = findMatchingObject(root, ['right_hand_socket', 'righthand', 'hand_r', 'hand.r']);
  const leftSocket = findMatchingObject(root, ['left_hand_socket', 'lefthand', 'hand_l', 'hand.l']);
  const headSocket = findMatchingObject(root, ['head_group', 'head']);
  const socketHits = [rightSocket, leftSocket, headSocket].filter(Boolean).length;
  checks.push({
    id: 'equipment_sockets',
    label: 'Equipment Sockets',
    status: socketHits === 3 ? 'pass' : socketHits >= 2 ? 'warn' : 'fail',
    summary: `${socketHits}/3 core sockets found (rightHand=${Boolean(rightSocket)}, leftHand=${Boolean(leftSocket)}, head=${Boolean(headSocket)}).`,
  });

  // 8. Geometry complexity
  const roundedTris = Math.round(triangles);
  const geoStatus: ValidationCheckStatus =
    roundedTris > budget.maxTriangles * 1.35 || meshList.length > budget.maxDrawCalls * 1.8
      ? 'fail'
      : roundedTris > budget.maxTriangles || meshList.length > budget.maxDrawCalls
      ? 'warn'
      : 'pass';
  checks.push({
    id: 'geometry_complexity',
    label: 'Geometry Budget',
    status: geoStatus,
    summary: `${roundedTris.toLocaleString()} tris (budget ≤ ${budget.maxTriangles.toLocaleString()}), ${meshList.length} meshes (target ≤ ${budget.maxDrawCalls}).`,
  });

  // 9. Texture dimensions & GPU memory estimate
  let totalTexBytes = 0;
  let maxTexDim = 0;
  let nonPow2 = 0;
  for (const tex of textureSet) {
    const info = estimateTextureBytes(tex);
    totalTexBytes += info.bytes;
    if (info.maxDim > maxTexDim) maxTexDim = info.maxDim;
    if (!info.isPowerOfTwo) nonPow2 += 1;
  }
  const estMb = totalTexBytes / (1024 * 1024);
  const texStatus: ValidationCheckStatus =
    maxTexDim > budget.maxTextureDim * 2 || estMb > budget.maxTextureMemoryMb
      ? 'fail'
      : maxTexDim > budget.maxTextureDim || nonPow2 > 0
      ? 'warn'
      : 'pass';
  checks.push({
    id: 'texture_dimensions',
    label: 'Texture Dimensions & VRAM',
    status: texStatus,
    summary: `${textureSet.size} texture(s), max=${maxTexDim}px (budget ≤ ${budget.maxTextureDim}px), est. ${estMb.toFixed(2)} MB VRAM.`,
    details: nonPow2 > 0 ? [`${nonPow2} non-power-of-two texture(s).`] : undefined,
  });

  // 10. Licensing & asset provenance
  const provValid = Boolean(
    provenance &&
      provenance.author.trim() &&
      provenance.sha256.trim().length >= 8 &&
      provenance.assetUrl.trim() &&
      provenance.license
  );
  checks.push({
    id: 'licensing_and_provenance',
    label: 'Licensing & Provenance',
    status: provValid ? 'pass' : 'fail',
    summary: provValid
      ? `Verified: ${provenance!.originTool} · ${provenance!.license} · ${provenance!.author}`
      : 'Missing verified provenance record (author, license, originTool, assetUrl, sha256).',
  });

  const hasFail = checks.some((c) => c.status === 'fail');
  const hasWarn = checks.some((c) => c.status === 'warn');
  const overallStatus: ValidationCheckStatus = hasFail ? 'fail' : hasWarn ? 'warn' : 'pass';

  return {
    archetype: input.archetype,
    tier,
    overallStatus,
    approvedForProduction: overallStatus !== 'fail',
    metrics: {
      boneCount: boneSet.size,
      matchedBones: matchedBones.length,
      triangles: roundedTris,
      vertices,
      meshCount: meshList.length,
      skinnedMeshCount: skinnedMeshes.length,
      materialCount: materialSet.size,
      textureCount: textureSet.size,
      estimatedTextureMemoryMb: Number(estMb.toFixed(2)),
      heightM: Number(heightM.toFixed(3)),
      minYM: Number(minYM.toFixed(4)),
      clipCount: animations.length,
      morphTargetCount: morphNames.size,
    },
    checks,
  };
}

export interface SkeletonHierarchyNode {
  name: string;
  depth: number;
  matchedCanonical: SkinnedBoneName | null;
  childCount: number;
}

export interface MaterialInventoryEntry {
  name: string;
  type: string;
  roughness: number | null;
  metalness: number | null;
  textureSlots: string[];
  transparent: boolean;
}

export interface TextureInventoryEntry {
  name: string;
  width: number;
  height: number;
  isPowerOfTwo: boolean;
  estimatedMb: number;
}

export interface AnimationClipInventoryEntry {
  name: string;
  durationSec: number;
  trackCount: number;
}

export interface GltfSceneInventory {
  validation: CharacterAssetValidationReport;
  bounds: {
    widthM: number;
    heightM: number;
    depthM: number;
    minYM: number;
    maxYM: number;
  };
  skeletonHierarchy: SkeletonHierarchyNode[];
  materials: MaterialInventoryEntry[];
  textures: TextureInventoryEntry[];
  clips: AnimationClipInventoryEntry[];
  morphTargets: string[];
  sockets: {
    rightHand: string | null;
    leftHand: string | null;
    head: string | null;
    pelvis: string | null;
    back: string | null;
  };
}

function matchCanonicalBoneName(nodeName: string): SkinnedBoneName | null {
  const lower = nodeName.toLowerCase();
  for (const canonical of REQUIRED_CANONICAL_BONES) {
    if (BONE_MATCH_ALIASES[canonical].some((alias) => lower === alias || lower.includes(alias))) {
      return canonical;
    }
  }
  return null;
}

/**
 * Produces a complete structured inspection report for the developer-only
 * Character Import Lab (geometry, bounds, skeleton tree, materials, textures,
 * animation clips, morph targets, sockets, and 10-point validation).
 */
export function inspectGltfSceneInventory(input: {
  archetype: CharacterArchetypeId;
  scene: THREE.Object3D;
  animations?: THREE.AnimationClip[];
  tier?: GraphicsPreset;
  provenance?: CharacterAssetProvenance | null;
}): GltfSceneInventory {
  const animations = input.animations ?? [];
  const validation = validateGltfCharacterAsset({
    archetype: input.archetype,
    scene: input.scene,
    animations,
    tier: input.tier,
    provenance: input.provenance,
  });

  input.scene.updateMatrixWorld(true);
  const box = new THREE.Box3();
  const skeletonHierarchy: SkeletonHierarchyNode[] = [];
  const materialMap = new Map<THREE.Material, MaterialInventoryEntry>();
  const textureSet = new Set<THREE.Texture>();
  const morphSet = new Set<string>();

  const walkBones = (obj: THREE.Object3D, depth: number) => {
    const isBone = Boolean((obj as THREE.Bone).isBone);
    if (isBone) {
      skeletonHierarchy.push({
        name: obj.name || '(unnamed_bone)',
        depth,
        matchedCanonical: matchCanonicalBoneName(obj.name),
        childCount: obj.children.filter((c) => Boolean((c as THREE.Bone).isBone)).length,
      });
    }
    for (const child of obj.children) {
      walkBones(child, isBone ? depth + 1 : depth);
    }
  };
  walkBones(input.scene, 0);

  input.scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.visible && m.geometry?.attributes?.position) {
        box.expandByObject(m);
      }
      if (m.morphTargetDictionary) {
        Object.keys(m.morphTargetDictionary).forEach((k) => morphSet.add(k));
      }
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      for (const mat of mats) {
        if (!mat || materialMap.has(mat)) continue;
        const slots: string[] = [];
        let roughness: number | null = null;
        let metalness: number | null = null;
        if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
          roughness = Number(mat.roughness.toFixed(2));
          metalness = Number(mat.metalness.toFixed(2));
          const entries: Array<[string, THREE.Texture | null]> = [
            ['map', mat.map],
            ['normal', mat.normalMap],
            ['roughness', mat.roughnessMap],
            ['metalness', mat.metalnessMap],
            ['emissive', mat.emissiveMap],
            ['ao', mat.aoMap],
          ];
          for (const [label, tex] of entries) {
            if (tex) {
              slots.push(label);
              textureSet.add(tex);
            }
          }
        }
        materialMap.set(mat, {
          name: mat.name || '(unnamed_material)',
          type: mat.type,
          roughness,
          metalness,
          textureSlots: slots,
          transparent: Boolean(mat.transparent),
        });
      }
    }
  });

  const textures: TextureInventoryEntry[] = [];
  for (const tex of textureSet) {
    const img = tex.image as { width?: number; height?: number } | undefined;
    const width = Math.max(0, Number(img?.width) || 0);
    const height = Math.max(0, Number(img?.height) || 0);
    const info = estimateTextureBytes(tex);
    textures.push({
      name: tex.name || '(embedded_texture)',
      width,
      height,
      isPowerOfTwo: info.isPowerOfTwo,
      estimatedMb: Number((info.bytes / (1024 * 1024)).toFixed(3)),
    });
  }

  const size = new THREE.Vector3();
  if (!box.isEmpty()) box.getSize(size);

  const rightHit = findMatchingObject(input.scene, ['right_hand_socket', 'righthand', 'hand_r', 'hand.r']);
  const leftHit = findMatchingObject(input.scene, ['left_hand_socket', 'lefthand', 'hand_l', 'hand.l']);
  const headHit = findMatchingObject(input.scene, ['head_group', 'head']);
  const pelvisHit = findMatchingObject(input.scene, ['pelvis', 'hips', 'hip_root']);
  const backHit = findMatchingObject(input.scene, ['back_socket', 'spine_02', 'chest', 'torso']);

  return {
    validation,
    bounds: {
      widthM: Number(size.x.toFixed(3)),
      heightM: Number(size.y.toFixed(3)),
      depthM: Number(size.z.toFixed(3)),
      minYM: Number((box.isEmpty() ? 0 : box.min.y).toFixed(4)),
      maxYM: Number((box.isEmpty() ? 0 : box.max.y).toFixed(4)),
    },
    skeletonHierarchy,
    materials: Array.from(materialMap.values()),
    textures,
    clips: animations.map((c) => ({
      name: c.name || '(unnamed_clip)',
      durationSec: Number(c.duration.toFixed(3)),
      trackCount: c.tracks.length,
    })),
    morphTargets: Array.from(morphSet).sort(),
    sockets: {
      rightHand: rightHit?.name || null,
      leftHand: leftHit?.name || null,
      head: headHit?.name || null,
      pelvis: pelvisHit?.name || null,
      back: backHit?.name || null,
    },
  };
}

