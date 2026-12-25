# DARK SERIES — SIGNAL 1986: Sculpted GLB/glTF Character Pipeline Spec

This repository supports **two authoritative character paths** through a single hybrid contract (`src/assets/3d/animations/gltfClipAdapter.ts`):

1. **Sculpted GLB/glTF Production Assets** (preferred for final commercial visual fidelity when authored in Blender/ZBrush/Maya).
2. **Procedural Character Fallback** (`src/assets/3d/characters/characterRig.ts`, including the `renaissance_v3` Dr. Maren Halvorsen prototype).

`CHARACTER_GLTF_ASSET_MAP` and `CHARACTER_GLTF_PROVENANCE_REGISTRY` remain **intentionally empty** until real sculpted `.glb` files are authored, validated, and placed under `public/models/characters/`.

## 10-Point Automated Validation Contract

Every imported model is checked by `validateGltfCharacterAsset()` (`src/assets/3d/characters/characterAssetValidator.ts`):

| Check | Requirement |
| --- | --- |
| Skeleton Compatibility | All 17 canonical bones (`pelvis`, `spine`, `chest`, `neck`, `head`, `left/right_shoulder`, `elbow`, `wrist`, `hip`, `knee`, `ankle`). |
| Bind Pose Integrity | Finite transforms, unit scale (`±15%`), neutral A-pose facing `+Z`. |
| Orientation & Scale | Height `1.45–2.08m`, soles grounded flush at `y = 0.00m (±0.05m)`. |
| Animation Clips | At least an `idle` clip with finite duration `> 0`; missing clips fall back to procedural locomotion. |
| Facial Morph Targets | Canonical names: `brow_raise`, `brow_furrow`, `cheek_squint`, `jaw_open`, `mouth_frown`, `mouth_smile`, `brow_concern`, `lid_close`, `nose_sneer`, `lip_press`. |
| PBR Materials | `MeshStandardMaterial` / `MeshPhysicalMaterial`, calibrated matte roughness on skin/wool, finite parameters. |
| Equipment Sockets | `right_hand_socket`, `left_hand_socket`, `head` (matched via canonical name or alias). |
| Geometry Budget | Performance `≤ 8.5k tris / 24 meshes`; Balanced `≤ 22k tris / 42 meshes`; Cinematic `≤ 48k tris / 64 meshes`. |
| Texture Dimensions | Power-of-two maps; max `1024px` (Performance) or `2048px` (Balanced/Cinematic); VRAM estimate `≤ 12/32/64 MB`. |
| Licensing & Provenance | Author, license (`original_studio`, `cc_by_4`, `cc0`, `commercial_licensed`), tool origin, URL, and SHA-256 checksum. |

## Registering a Verified Model

1. Place the exported `.glb` under `public/models/characters/<archetype>.glb`.
2. Add its provenance entry to `CHARACTER_GLTF_PROVENANCE_REGISTRY`.
3. Register its URL in `CHARACTER_GLTF_ASSET_MAP`.
4. Confirm `validateGltfCharacterAsset()` returns `approvedForProduction: true` across all target quality tiers.
