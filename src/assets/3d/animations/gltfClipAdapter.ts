import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { GraphicsPreset, YearKey } from '../../../types/game';
import type { NoirMaterialLibrary } from '../materials/noirMaterials';
import type { CharacterProportionProfile } from '../characters/characterArtBible';
import { CHARACTER_MORPH_TARGET_NAMES } from '../characters/stylizedCharacterGeometry';
import {
  buildCharacterRig3D,
  type CharacterArchetypeId,
  type CharacterRig3D,
} from '../characters/characterRig';
import {
  CHARACTER_GLTF_APPROVAL_REGISTRY,
  CHARACTER_GLTF_PROVENANCE_REGISTRY,
  CHARACTER_GLTF_VALIDATION_BUDGETS,
  inspectGltfSceneInventory,
  isCharacterApprovalReady,
  rollbackCharacterApproval,
  validateGltfCharacterAsset,
  type AnimationClipInventoryEntry,
  type CharacterApprovalStatus,
  type CharacterAssetApprovalRecord,
  type CharacterAssetProvenance,
  type CharacterAssetValidationReport,
  type CharacterGltfVariantSpec,
  type GltfSceneInventory,
  type MaterialInventoryEntry,
  type SkeletonHierarchyNode,
  type TextureInventoryEntry,
  type ValidationCheckStatus,
} from '../characters/characterAssetValidator';
import type { LocomotionStateId } from './locomotionBlender';

export {
  CHARACTER_GLTF_APPROVAL_REGISTRY,
  CHARACTER_GLTF_PROVENANCE_REGISTRY,
  CHARACTER_GLTF_VALIDATION_BUDGETS,
  inspectGltfSceneInventory,
  isCharacterApprovalReady,
  rollbackCharacterApproval,
  validateGltfCharacterAsset,
  type AnimationClipInventoryEntry,
  type CharacterApprovalStatus,
  type CharacterAssetApprovalRecord,
  type CharacterAssetProvenance,
  type CharacterAssetValidationReport,
  type CharacterGltfVariantSpec,
  type GltfSceneInventory,
  type MaterialInventoryEntry,
  type SkeletonHierarchyNode,
  type TextureInventoryEntry,
  type ValidationCheckStatus,
};

/**
 * Optional glTF Skeletal Animation Adapter (v1.55.0 — Sculpted Asset Pipeline).
 *
 * The articulated procedural `CharacterRig3D` pipeline is the reliable fallback
 * architecture. `CHARACTER_GLTF_ASSET_MAP`, `CHARACTER_GLTF_VARIANT_MAP`,
 * `CHARACTER_GLTF_PROVENANCE_REGISTRY`, and `CHARACTER_GLTF_APPROVAL_REGISTRY` stay
 * strictly EMPTY until real sculpted `.glb/.gltf` character assets are authored,
 * inspected in the developer Character Import Lab, and signed off across all 5 gates.
 */
export const CHARACTER_GLTF_ASSET_MAP: Partial<Record<CharacterArchetypeId, string>> = {};

/**
 * Structured variant registry for timeline era, quality tier, and approved wardrobe GLB overrides.
 * Intentionally EMPTY until real sculpted character variants are authored & approved.
 */
export const CHARACTER_GLTF_VARIANT_MAP: CharacterGltfVariantSpec[] = [];

export interface ResolvedGltfAssetCandidate {
  assetId: string;
  archetype: CharacterArchetypeId;
  assetUrl: string;
  provenance: CharacterAssetProvenance | null;
  approval: CharacterAssetApprovalRecord | null;
  specificityScore: number;
  variantSpec: CharacterGltfVariantSpec | null;
}

/**
 * Deterministic resolver selecting the highest-specificity GLB asset for a character,
 * era year, quality tier, and optional wardrobe variant.
 *
 * Enforces the 5-gate approval workflow by default: an asset passing file validation
 * will NOT activate in gameplay or Media Studio unless `approval.status === 'approved'`
 * and every sign-off gate is true.
 */
export function resolveApprovedGltfAsset(
  archetype: CharacterArchetypeId,
  options: {
    year?: YearKey;
    tier?: GraphicsPreset;
    wardrobeVariant?: string;
    assetMap?: Partial<Record<CharacterArchetypeId, string>>;
    variantMap?: readonly CharacterGltfVariantSpec[];
    provenanceRegistry?: Partial<Record<string, CharacterAssetProvenance>>;
    approvalRegistry?: Partial<Record<string, CharacterAssetApprovalRecord>>;
    requireApproval?: boolean;
  } = {}
): ResolvedGltfAssetCandidate | null {
  const variants = options.variantMap ?? CHARACTER_GLTF_VARIANT_MAP;
  const flatMap = options.assetMap ?? CHARACTER_GLTF_ASSET_MAP;
  const provReg = options.provenanceRegistry ?? CHARACTER_GLTF_PROVENANCE_REGISTRY;
  const apprReg = options.approvalRegistry ?? CHARACTER_GLTF_APPROVAL_REGISTRY;
  const requireApproval = options.requireApproval ?? true;

  const candidates: ResolvedGltfAssetCandidate[] = [];

  for (const v of variants) {
    if (v.archetype !== archetype || !v.assetUrl) continue;
    // Reject mismatched scope restrictions strictly
    if (v.year !== undefined && options.year !== undefined && v.year !== options.year) continue;
    if (v.year !== undefined && options.year === undefined) continue;
    if (v.tier !== undefined && options.tier !== undefined && v.tier !== options.tier) continue;
    if (v.tier !== undefined && options.tier === undefined) continue;
    if (
      v.wardrobeVariant !== undefined &&
      v.wardrobeVariant !== options.wardrobeVariant
    ) {
      continue;
    }

    let score = 1;
    if (v.year !== undefined) score += 4;
    if (v.wardrobeVariant !== undefined) score += 8;
    if (v.tier !== undefined) score += 2;

    const approval = apprReg[v.id] ?? null;
    if (requireApproval && !isCharacterApprovalReady(approval)) continue;

    const provenance =
      (v.provenanceKey ? provReg[v.provenanceKey] : undefined) ??
      provReg[v.id] ??
      provReg[archetype] ??
      null;

    candidates.push({
      assetId: v.id,
      archetype,
      assetUrl: v.assetUrl,
      provenance,
      approval,
      specificityScore: score,
      variantSpec: v,
    });
  }

  // Backward-compatible flat base asset lookup
  const baseUrl = flatMap[archetype];
  if (baseUrl) {
    const approval = apprReg[archetype] ?? null;
    if (!requireApproval || isCharacterApprovalReady(approval)) {
      candidates.push({
        assetId: archetype,
        archetype,
        assetUrl: baseUrl,
        provenance: provReg[archetype] ?? null,
        approval,
        specificityScore: 0,
        variantSpec: null,
      });
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.specificityScore - a.specificityScore);
  return candidates[0];
}

const CLIP_SYNONYMS: Record<LocomotionStateId, string[]> = {
  idle: ['idle', 'stand', 'breathing'],
  anticipate: ['anticipate', 'start', 'walk_start', 'walk'],
  walk: ['walk', 'locomotion_walk', 'move'],
  brisk: ['brisk', 'run', 'jog', 'fast_walk'],
  turn: ['turn', 'pivot', 'idle'],
  stop: ['stop', 'walk_stop', 'settle', 'idle'],
  crouch: ['crouch', 'kneel', 'inspect_low'],
  pickup: ['pickup', 'pick_up', 'grab', 'reach'],
  inspect: ['inspect', 'examine', 'investigate'],
  operate: ['operate', 'interact', 'use', 'machinery', 'console'],
  radio: ['radio', 'listen', 'tune'],
  camera: ['camera', 'photo', 'aim'],
  notebook: ['notebook', 'write', 'journal'],
  present_evidence: ['present_evidence', 'present', 'evidence', 'show'],
  reflective_pause: ['reflective_pause', 'think', 'pause', 'idle'],
  converse: ['converse', 'talk', 'speak', 'dialogue'],
};

/**
 * Pure deterministic matcher resolving the best glTF `AnimationClip` name for a
 * given `LocomotionStateId` (case-insensitive substring match with fallback to `idle`).
 */
export function matchClipToLocomotionState(
  availableClipNames: string[],
  stateId: LocomotionStateId
): string | null {
  if (availableClipNames.length === 0) return null;
  const normalized = availableClipNames.map((name) => ({
    raw: name,
    lower: name.toLowerCase().trim(),
  }));
  const candidates = CLIP_SYNONYMS[stateId] ?? [];
  for (const key of candidates) {
    const exact = normalized.find((c) => c.lower === key);
    if (exact) return exact.raw;
    const partial = normalized.find((c) => c.lower.includes(key));
    if (partial) return partial.raw;
  }
  const idleFallback = normalized.find((c) => c.lower.includes('idle'));
  return idleFallback?.raw ?? availableClipNames[0];
}

export interface GltfCharacterInstance {
  scene: THREE.Group;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
  clipNames: string[];
  activeClip: string | null;
  validationReport: CharacterAssetValidationReport;
  sockets: {
    rightHand: THREE.Object3D | null;
    leftHand: THREE.Object3D | null;
    head: THREE.Object3D | null;
  };
  update: (stateId: LocomotionStateId, dt: number, speedScale?: number) => void;
  dispose: () => void;
}

/**
 * Attempts to load an optional registered & approved glTF skeletal rig for an archetype.
 * Returns `null` immediately when no approved asset matches (zero network 404s)
 * or gracefully falls back to `null` if loading or production validation fails.
 */
export async function loadOptionalGltfCharacter(
  archetype: CharacterArchetypeId,
  options: {
    year?: YearKey;
    wardrobeVariant?: string;
    assetMap?: Partial<Record<CharacterArchetypeId, string>>;
    variantMap?: readonly CharacterGltfVariantSpec[];
    provenanceRegistry?: Partial<Record<string, CharacterAssetProvenance>>;
    approvalRegistry?: Partial<Record<string, CharacterAssetApprovalRecord>>;
    castShadow?: boolean;
    tier?: GraphicsPreset;
    provenance?: CharacterAssetProvenance | null;
    requireValidationPass?: boolean;
    requireApproval?: boolean;
  } = {}
): Promise<GltfCharacterInstance | null> {
  const resolved = resolveApprovedGltfAsset(archetype, {
    year: options.year,
    tier: options.tier,
    wardrobeVariant: options.wardrobeVariant,
    assetMap: options.assetMap,
    variantMap: options.variantMap,
    provenanceRegistry: options.provenanceRegistry,
    approvalRegistry: options.approvalRegistry,
    requireApproval: options.requireApproval ?? true,
  });
  if (!resolved) return null;

  const loader = new GLTFLoader();
  try {
    const gltf = await loader.loadAsync(resolved.assetUrl);
    const root = gltf.scene;
    const validationReport = validateGltfCharacterAsset({
      archetype,
      scene: root,
      animations: gltf.animations ?? [],
      tier: options.tier ?? 'balanced',
      provenance: options.provenance === undefined ? resolved.provenance : options.provenance,
    });
    if (options.requireValidationPass !== false && !validationReport.approvedForProduction) {
      disposeObjectTreeResources(root);
      return null;
    }

    root.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = options.castShadow ?? true;
        mesh.receiveShadow = true;
      }
    });

    const mixer = new THREE.AnimationMixer(root);
    const actions = new Map<string, THREE.AnimationAction>();
    const clipNames: string[] = [];
    for (const clip of gltf.animations ?? []) {
      clipNames.push(clip.name);
      const action = mixer.clipAction(clip);
      action.enabled = true;
      action.setEffectiveWeight(0);
      action.play();
      actions.set(clip.name, action);
    }

    const findBone = (patterns: string[]): THREE.Object3D | null => {
      let hit: THREE.Object3D | null = null;
      root.traverse((obj) => {
        if (hit) return;
        const lower = obj.name.toLowerCase();
        if (patterns.some((p) => lower.includes(p))) {
          hit = obj;
        }
      });
      return hit;
    };

    const sockets = {
      rightHand: findBone(['righthand', 'hand_r', 'hand.r', 'right_hand_socket']),
      leftHand: findBone(['lefthand', 'hand_l', 'hand.l', 'left_hand_socket']),
      head: findBone(['head']),
    };

    let activeClip: string | null = matchClipToLocomotionState(clipNames, 'idle');
    if (activeClip) {
      actions.get(activeClip)?.setEffectiveWeight(1);
    }

    const update = (stateId: LocomotionStateId, dt: number, speedScale = 1) => {
      const safeDt = Math.min(0.05, Math.max(0.001, dt));
      const targetClip = matchClipToLocomotionState(clipNames, stateId);
      if (targetClip && targetClip !== activeClip) {
        const prevAct = activeClip ? actions.get(activeClip) : null;
        const nextAct = actions.get(targetClip);
        if (nextAct) {
          nextAct.reset().setEffectiveTimeScale(speedScale).fadeIn(0.16).play();
          if (prevAct) prevAct.fadeOut(0.16);
          activeClip = targetClip;
        }
      } else if (activeClip) {
        const cur = actions.get(activeClip);
        if (cur) cur.setEffectiveTimeScale(speedScale);
      }
      mixer.update(safeDt);
    };

    const dispose = () => {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      root.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry?.dispose();
          if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
          else mesh.material?.dispose();
        }
      });
    };

    return {
      scene: root,
      mixer,
      actions,
      clipNames,
      get activeClip() {
        return activeClip;
      },
      validationReport,
      sockets,
      update,
      dispose,
    };
  } catch {
    return null;
  }
}

/**
 * Shared recursive GPU resource disposer for imported GLB scenes and local preview rigs.
 */
export function disposeObjectTreeResources(root: THREE.Object3D): void {
  const disposedGeos = new Set<THREE.BufferGeometry>();
  const disposedMats = new Set<THREE.Material>();
  const disposedTex = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
      disposedGeos.add(mesh.geometry);
      try {
        mesh.geometry.dispose();
      } catch {
        // ignore double dispose
      }
    }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const mat of mats) {
      if (!mat || disposedMats.has(mat)) continue;
      disposedMats.add(mat);
      if (mat instanceof THREE.MeshStandardMaterial || mat instanceof THREE.MeshPhysicalMaterial) {
        for (const tex of [
          mat.map,
          mat.normalMap,
          mat.roughnessMap,
          mat.metalnessMap,
          mat.emissiveMap,
          mat.aoMap,
        ]) {
          if (tex && !disposedTex.has(tex)) {
            disposedTex.add(tex);
            try {
              tex.dispose();
            } catch {
              // ignore double dispose
            }
          }
        }
      }
      try {
        mat.dispose();
      } catch {
        // ignore double dispose
      }
    }
  });
}

export interface LocalGltfInspectionSession {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  inventory: GltfSceneInventory;
  dispose: () => void;
}

/**
 * Parses an authorized local `.glb`/`.gltf` ArrayBuffer entirely inside the browser
 * for the developer-only Character Import Lab — zero network uploads or auto-registration.
 */
export async function parseLocalGltfCharacterBuffer(
  buffer: ArrayBuffer,
  options: {
    archetype: CharacterArchetypeId;
    tier?: GraphicsPreset;
    provenance?: CharacterAssetProvenance | null;
    resourcePath?: string;
  }
): Promise<LocalGltfInspectionSession> {
  const loader = new GLTFLoader();
  const gltf = await loader.parseAsync(buffer, options.resourcePath ?? '');
  const scene = gltf.scene;
  const animations = gltf.animations ?? [];
  const inventory = inspectGltfSceneInventory({
    archetype: options.archetype,
    scene,
    animations,
    tier: options.tier ?? 'balanced',
    provenance: options.provenance ?? null,
  });
  return {
    scene,
    animations,
    inventory,
    dispose: () => disposeObjectTreeResources(scene),
  };
}

// ============================================================================
// v1.54.0 — Unified Procedural & GLB Hybrid Character Asset Provider
// Single shared contract consumed by BOTH gameplay (`Temporal3DViewport`) and
// Media Studio (`CharacterStudioViewport`) with guaranteed procedural fallback.
// ============================================================================

export type CharacterAssetSource = 'procedural_skinned' | 'procedural_legacy' | 'gltf';

export interface CharacterEquipmentSockets {
  rightHand: THREE.Object3D;
  leftHand: THREE.Object3D;
  head: THREE.Object3D;
  pelvis: THREE.Object3D;
  back: THREE.Object3D;
}

export interface CharacterAssetRequest {
  archetype: CharacterArchetypeId;
  year: YearKey;
  mats: NoirMaterialLibrary;
  contactShadowTex: THREE.Texture;
  quality?: GraphicsPreset;
  isEcho?: boolean;
  castShadow?: boolean;
  /** Strictly for before/after QA comparison against legacy segmented rigs. */
  forceProcedural?: boolean;
  /** Renaissance 2.0 / Project HUMAN prototype override (`v2` | `v3_maren_prototype` | `human_v4`). */
  characterPrototype?: 'v2' | 'v3_maren_prototype' | 'human_v4';
  /** Optional approved wardrobe variant identifier for GLB variant lookup. */
  wardrobeVariant?: string;
  /** Optional runtime overrides for age, physique, limbLength, posture & shoulder slope. */
  proportionOverrides?: Partial<CharacterProportionProfile>;
}

export interface UnifiedCharacterAssetHandle {
  archetype: CharacterArchetypeId;
  eraYear: YearKey;
  quality: GraphicsPreset;
  /** Instant live procedural rig (always available even while optional GLB loads or if it fails). */
  rig: CharacterRig3D;
  /** Active asset backend currently driving rendered geometry. */
  source: CharacterAssetSource;
  /** Optional loaded GLB/glTF runtime override when verified external asset is registered. */
  gltfInstance: GltfCharacterInstance | null;
  /** Active canonical skeleton (17 bones on procedural skinned rigs). */
  skeleton: THREE.Skeleton | null;
  /** Active facial morph target names (empty on `performance` tier). */
  morphTargetNames: readonly string[];
  /** Unified equipment attachment sockets preserved across procedural and GLB backends. */
  sockets: CharacterEquipmentSockets;
  /** Material profile metadata for studio & gameplay parity. */
  materialProfile: {
    tier: GraphicsPreset;
    isEcho: boolean;
    usesPbrMaps: boolean;
    anatomyProfile: 'human_v4' | 'renaissance_v3' | 'sculptural_v2' | 'baseline_skinned' | 'legacy_procedural';
  };
  /** Updates optional glTF mixer when active (procedural motion remains driven by locomotionBlender). */
  updateGltf: (stateId: LocomotionStateId, dt: number, speedScale?: number) => void;
  /** Safely disposes both procedural rig GPU resources, skeleton, and any attached glTF instance. */
  dispose: () => void;
}

const gltfAttachHooks = new WeakMap<
  UnifiedCharacterAssetHandle,
  (inst: GltfCharacterInstance) => boolean
>();

/**
 * Synchronously instantiates the authoritative unified character asset using the
 * procedural 17-bone SkinnedMesh pipeline as an instant, zero-404 baseline/fallback.
 */
export function createUnifiedCharacterAsset(
  req: CharacterAssetRequest
): UnifiedCharacterAssetHandle {
  const quality: GraphicsPreset = req.quality ?? 'balanced';
  const isEcho = req.isEcho ?? req.archetype === 'operator';
  const rig = buildCharacterRig3D(req.archetype, req.year, req.mats, req.contactShadowTex, {
    isEcho,
    castShadow: req.castShadow ?? true,
    quality,
    forceProcedural: req.forceProcedural,
    characterPrototype: req.characterPrototype,
    proportionOverrides: req.proportionOverrides,
  });

  const baseSource: CharacterAssetSource =
    rig.rigMode === 'skinned_skeleton' ? 'procedural_skinned' : 'procedural_legacy';

  const anatomyProfile: UnifiedCharacterAssetHandle['materialProfile']['anatomyProfile'] =
    rig.skinnedHandle?.anatomyProfile ?? 'legacy_procedural';

  const sockets: CharacterEquipmentSockets = {
    rightHand: rig.rightHandSocket,
    leftHand: rig.leftHandSocket,
    head: rig.headGroup,
    pelvis: rig.pelvis,
    back: rig.torso,
  };

  let gltfInstance: GltfCharacterInstance | null = null;
  let source: CharacterAssetSource = baseSource;
  let disposed = false;

  const handle: UnifiedCharacterAssetHandle = {
    archetype: req.archetype,
    eraYear: req.year,
    quality,
    rig,
    get source() {
      return source;
    },
    get gltfInstance() {
      return gltfInstance;
    },
    skeleton: rig.skinnedHandle?.skeleton ?? null,
    morphTargetNames: quality === 'performance' ? [] : [...CHARACTER_MORPH_TARGET_NAMES],
    sockets,
    materialProfile: {
      tier: quality,
      isEcho,
      usesPbrMaps: quality !== 'performance',
      anatomyProfile,
    },
    updateGltf: (stateId, dt, speedScale = 1) => {
      if (disposed || !gltfInstance) return;
      gltfInstance.update(stateId, dt, speedScale);
    },
    dispose: () => {
      if (disposed) return;
      disposed = true;
      if (gltfInstance) {
        gltfInstance.dispose();
        gltfInstance = null;
      }
      rig.skinnedHandle?.dispose();
      rig.geometriesToDispose.forEach((g) => {
        try {
          g.dispose();
        } catch {
          // ignore double dispose
        }
      });
      rig.materialsToDispose.forEach((m) => {
        try {
          m.dispose();
        } catch {
          // ignore double dispose
        }
      });
    },
  };

  gltfAttachHooks.set(handle, (inst: GltfCharacterInstance) => {
    if (disposed) {
      inst.dispose();
      return false;
    }
    if (gltfInstance) gltfInstance.dispose();
    gltfInstance = inst;
    source = 'gltf';
    rig.root.visible = false;
    return true;
  });

  return handle;
}

/**
 * Attempts to upgrade an existing unified procedural character asset to a verified
 * hosted GLB/glTF model via the single `loadOptionalGltfCharacter` loader.
 *
 * Guarantees reliable procedural fallback: returns `false` (leaving the procedural rig
 * live and untouched) when the asset registry is empty, the URL fails, or the handle
 * was disposed before loading completed.
 */
export async function tryUpgradeCharacterAssetWithGltf(
  handle: UnifiedCharacterAssetHandle,
  options: {
    wardrobeVariant?: string;
    assetMap?: Partial<Record<CharacterArchetypeId, string>>;
    variantMap?: readonly CharacterGltfVariantSpec[];
    provenanceRegistry?: Partial<Record<string, CharacterAssetProvenance>>;
    approvalRegistry?: Partial<Record<string, CharacterAssetApprovalRecord>>;
    requireApproval?: boolean;
    castShadow?: boolean;
    onAttached?: (inst: GltfCharacterInstance) => void;
    isCancelled?: () => boolean;
  } = {}
): Promise<boolean> {
  if (options.isCancelled?.()) return false;
  const inst = await loadOptionalGltfCharacter(handle.archetype, {
    year: handle.eraYear,
    wardrobeVariant: options.wardrobeVariant,
    assetMap: options.assetMap,
    variantMap: options.variantMap,
    provenanceRegistry: options.provenanceRegistry,
    approvalRegistry: options.approvalRegistry,
    requireApproval: options.requireApproval ?? true,
    castShadow: options.castShadow,
    tier: handle.quality,
  });
  if (!inst) return false;
  if (options.isCancelled?.()) {
    inst.dispose();
    return false;
  }
  const attach = gltfAttachHooks.get(handle);
  if (attach && !attach(inst)) return false;
  options.onAttached?.(inst);
  return true;
}

