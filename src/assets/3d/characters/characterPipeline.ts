import type { GraphicsPreset, YearKey } from '../../../types/game';
import {
  CHARACTER_GLTF_APPROVAL_REGISTRY,
  CHARACTER_GLTF_ASSET_MAP,
  CHARACTER_GLTF_VARIANT_MAP,
  isCharacterApprovalReady,
} from '../animations/gltfClipAdapter';
import { CHARACTER_MORPH_TARGET_NAMES } from './stylizedCharacterGeometry';
import type { CharacterArchetypeId } from './characterRig';
import { CHARACTER_ART_BIBLE } from './characterArtBible';

/**
 * Authoritative Hybrid Character Pipeline Registry — v1.55.0 Sculpted Asset Pipeline.
 *
 * Strategy:
 *   - Primary production target: externally authored sculpted GLB/glTF character assets
 *     (Blender / ZBrush / Maya), verified through the 10-point validator & 5-gate approval flow.
 *   - Reliable fallback architecture: articulated procedural 17-bone GPU `SkinnedMesh` rigs
 *     with 5-digit hands, 10 canonical morph targets, and shared procedural PBR materials.
 *
 * Gameplay (`Temporal3DViewport`), `CharacterStudioViewport`, and `EnvironmentStudioViewport`
 * all consume `createUnifiedCharacterAsset()` + `tryUpgradeCharacterAssetWithGltf()`.
 */
export const SCULPTURAL_PIPELINE_VERSION = '1.55.0-sculpted-pipeline';

export type CharacterRenderBackend = 'procedural_skinned' | 'optional_gltf';

export interface CharacterQualityBudget {
  quality: GraphicsPreset;
  /** Target ceiling for GPU triangle count on a single active hero rig. */
  targetMaxTriangles: number;
  /** Target ceiling for mesh draw calls after Phase 2 trim batching. */
  postBatchTargetMaxMeshes: number;
  /** Whether procedural PBR normal/roughness/sheen maps are bound. */
  usesPbrMaps: boolean;
  /** Whether the 5 GPU facial morph targets are authored onto the head mesh. */
  usesFacialMorphs: boolean;
  /** Radial loft segments for torso/limbs/head. */
  radialSegments: { torso: number; limb: number; headWidth: number; headHeight: number };
}

export const CHARACTER_QUALITY_BUDGETS: Record<GraphicsPreset, CharacterQualityBudget> = {
  performance: {
    quality: 'performance',
    targetMaxTriangles: 10500,
    postBatchTargetMaxMeshes: 28,
    usesPbrMaps: false,
    usesFacialMorphs: false,
    radialSegments: { torso: 14, limb: 12, headWidth: 16, headHeight: 13 },
  },
  balanced: {
    quality: 'balanced',
    targetMaxTriangles: 16000,
    postBatchTargetMaxMeshes: 34,
    usesPbrMaps: true,
    usesFacialMorphs: true,
    radialSegments: { torso: 22, limb: 16, headWidth: 24, headHeight: 20 },
  },
  cinematic: {
    quality: 'cinematic',
    targetMaxTriangles: 22000,
    postBatchTargetMaxMeshes: 40,
    usesPbrMaps: true,
    usesFacialMorphs: true,
    radialSegments: { torso: 28, limb: 22, headWidth: 32, headHeight: 26 },
  },
};

export interface CharacterPipelineEntry {
  id: CharacterArchetypeId;
  displayName: string;
  backend: CharacterRenderBackend;
  boneCount: 17;
  skinnedMeshCount: 7;
  morphTargetCount: number;
  articulatedHands: true;
  /** Canonical era appearances defined in `CHARACTER_ART_BIBLE`. */
  eraYears: YearKey[];
  /** Strictly `null` unless a verified hosted GLB/glTF exists in `CHARACTER_GLTF_ASSET_MAP`. */
  optionalGltfUrl: string | null;
  phaseMigrated: 'phase_1_full_cast';
}

const ALL_CANONICAL_IDS: CharacterArchetypeId[] = [
  'investigator',
  'voss',
  'maren',
  'emil',
  'hannah',
  'daniel',
  'lukas',
  'jonas',
  'operator',
];

function resolveEraYears(id: CharacterArchetypeId): YearKey[] {
  const spec = CHARACTER_ART_BIBLE[id];
  const overrideYears = Object.keys(spec.eraOverrides ?? {}).map((k) => Number(k) as YearKey);
  const set = new Set<YearKey>([1986, ...overrideYears]);
  return Array.from(set).sort((a, b) => a - b);
}

/**
 * Authoritative registry for all 9 canonical characters in DARK SERIES: SIGNAL 1986.
 * Contains zero nonexistent URLs or placeholder models.
 */
export const CHARACTER_ASSET_REGISTRY: Record<CharacterArchetypeId, CharacterPipelineEntry> =
  Object.fromEntries(
    ALL_CANONICAL_IDS.map((id) => {
      const gltfUrl = CHARACTER_GLTF_ASSET_MAP[id] ?? null;
      const entry: CharacterPipelineEntry = {
        id,
        displayName: CHARACTER_ART_BIBLE[id].displayName,
        backend: gltfUrl ? 'optional_gltf' : 'procedural_skinned',
        boneCount: 17,
        skinnedMeshCount: 7,
        morphTargetCount: CHARACTER_MORPH_TARGET_NAMES.length,
        articulatedHands: true,
        eraYears: resolveEraYears(id),
        optionalGltfUrl: gltfUrl,
        phaseMigrated: 'phase_1_full_cast',
      };
      return [id, entry];
    })
  ) as Record<CharacterArchetypeId, CharacterPipelineEntry>;

export interface SculpturalTechEvaluation {
  id: 'webgl2' | 'glb_gltf' | 'meshopt' | 'ktx2' | 'rapier' | 'webgpu_tsl';
  label: string;
  designatedPhase: string;
  status: 'active_production' | 'adapter_ready_no_assets' | 'deferred_evaluation';
  rationale: string;
}

/**
 * Explicit phased evaluation ledger so optional dependencies are never added prematurely
 * or misrepresented as active before their designated engineering phase.
 */
export const SCULPTURAL_TECH_EVALUATION: readonly SculpturalTechEvaluation[] = [
  {
    id: 'webgl2',
    label: 'Three.js r187 WebGLRenderer',
    designatedPhase: 'Phase 1 (Current)',
    status: 'active_production',
    rationale:
      'Reliable cross-platform baseline across desktop, mobile Safari/Chrome, and software WebGL fallback.',
  },
  {
    id: 'glb_gltf',
    label: 'Optional GLB/glTF Character Adapter',
    designatedPhase: 'Phase 1 / Phase 4',
    status: 'adapter_ready_no_assets',
    rationale:
      'CHARACTER_GLTF_ASSET_MAP intentionally stays empty (zero 404s) until genuine authored GLB assets exist.',
  },
  {
    id: 'meshopt',
    label: 'Meshopt Geometry Compression',
    designatedPhase: 'Phase 4 (Asset Delivery)',
    status: 'deferred_evaluation',
    rationale:
      'Procedural characters incur zero network download today; evaluate only when authored GLB payloads exceed ~250 KB.',
  },
  {
    id: 'ktx2',
    label: 'KTX2 / Basis Universal Textures',
    designatedPhase: 'Phase 4 (Asset Delivery)',
    status: 'deferred_evaluation',
    rationale:
      'Canvas PBR textures are generated once per session (~256px). Evaluate only when external 1K/2K baked atlases ship.',
  },
  {
    id: 'rapier',
    label: 'Rapier WASM Physics',
    designatedPhase: 'Phase 3 (Secondary Motion)',
    status: 'deferred_evaluation',
    rationale:
      'Lightweight deterministic damped springs drive scarf/coat/hair sway without WASM bundle bloat; evaluate only if ragdoll or rigid-body props are required.',
  },
  {
    id: 'webgpu_tsl',
    label: 'WebGPU Renderer & TSL Node Materials',
    designatedPhase: 'Phase 6 (Next-Gen Backend)',
    status: 'deferred_evaluation',
    rationale:
      'Retain WebGL2 as the reliable production path until WebGPU Safari/Android coverage and TSL parity pass regression gates.',
  },
] as const;

export function getCharacterPipelineSummary() {
  const entries = Object.values(CHARACTER_ASSET_REGISTRY);
  const approvedIds = Object.values(CHARACTER_GLTF_APPROVAL_REGISTRY).filter((rec) =>
    isCharacterApprovalReady(rec)
  );
  return {
    version: SCULPTURAL_PIPELINE_VERSION,
    totalCast: entries.length,
    skinnedCast: entries.filter((e) => e.backend === 'procedural_skinned' || e.optionalGltfUrl !== null).length,
    externalGltfAssets: entries.filter((e) => e.optionalGltfUrl !== null).length,
    registeredVariants: CHARACTER_GLTF_VARIANT_MAP.length,
    approvedGltfAssets: approvedIds.length,
    morphTargetsPerHead: CHARACTER_MORPH_TARGET_NAMES.length,
    canonicalBones: 17,
    renderer: 'webgl2' as const,
  };
}
