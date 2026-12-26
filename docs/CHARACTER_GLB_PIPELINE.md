# DARK SERIES — SIGNAL 1986
## External Sculpted Character GLB/glTF Integration Specification (v1.55.0)

This specification defines the production contract for **externally authored sculpted GLB/glTF character models** (Blender, ZBrush, Maya, or compatible DCC pipelines) integrated into **DARK SERIES: SIGNAL 1986**.

The articulated procedural `CharacterRig3D` pipeline (`src/assets/3d/characters/characterRig.ts`) is the **reliable fallback architecture**. Real sculpted `.glb` models are the primary target for commercial character production.

> **Current Registry Status:** `CHARACTER_GLTF_ASSET_MAP`, `CHARACTER_GLTF_VARIANT_MAP`, `CHARACTER_GLTF_PROVENANCE_REGISTRY`, and `CHARACTER_GLTF_APPROVAL_REGISTRY` are **intentionally empty** until real artist-authored `.glb` files are imported, verified in the developer **Character Import Lab**, and approved through all 5 gates.

---

## 1. File Naming & Variant Organization

Place approved binary `.glb` files under `public/models/characters/`:

```text
public/models/characters/
  <archetype>.glb                                # Base fallback for archetype
  <archetype>/<year>.glb                         # Timeline variant (1920 / 1953 / 1986 / 2019)
  <archetype>/<year>_<tier>.glb                  # Era + graphics tier (performance / balanced / cinematic)
  <archetype>/<year>_<wardrobe>_<tier>.glb       # Approved wardrobe variant + era + tier
```

Valid `<archetype>` IDs:
`investigator`, `voss`, `maren`, `emil`, `hannah`, `daniel`, `lukas`, `jonas`, `operator`.

### Resolution Priority (`resolveApprovedGltfAsset`)
1. `archetype + year + wardrobeVariant + tier`
2. `archetype + year + wardrobeVariant`
3. `archetype + year + tier`
4. `archetype + year`
5. `archetype + tier`
6. Base `archetype` (flat `CHARACTER_GLTF_ASSET_MAP`)

If no candidate is **approved across all 5 gates** (or if it is marked `rolled_back`), runtime cleanly falls back to the procedural `CharacterRig3D`.

---

## 2. Scale, Orientation & Grounding

| Property | Requirement |
| --- | --- |
| Units | `1.0 unit = 1.0 meter` (apply all DCC scale transforms before export) |
| Up Axis | `+Y` up (glTF 2.0 standard) |
| Forward Axis | `+Z` forward (character faces `+Z` toward camera) |
| Grounding | Boot soles flush at **`y = 0.00m`** (`±0.05m` tolerance) |
| Height Range | **`1.45m – 2.08m`** (canonical adult proportions per Art Bible) |
| Origin Pivot | World `(0, 0, 0)` centered horizontally between feet |

---

## 3. Canonical 17-Bone Skeleton Hierarchy & Mapping

Use these exact names (or a recognized alias from `BONE_MATCH_ALIASES` in `characterAssetValidator.ts`):

```text
pelvis                      (aliases: hips, hip_root, root_hips)
├── spine                   (aliases: spine_01, spine1)
│   └── chest               (aliases: spine_02, spine2, upper_chest)
│       ├── neck            (aliases: neck_01)
│       │   └── head        (aliases: skull)
│       ├── left_shoulder   (aliases: leftarm, upperarm_l, upper_arm.l, arm_l)
│       │   └── left_elbow  (aliases: leftforearm, lowerarm_l, forearm.l, forearm_l)
│       │       └── left_wrist (aliases: lefthand, hand_l, hand.l)
│       └── right_shoulder  (aliases: rightarm, upperarm_r, upper_arm.r, arm_r)
│           └── right_elbow (aliases: rightforearm, lowerarm_r, forearm.r, forearm_r)
│               └── right_wrist (aliases: righthand, hand_r, hand.r)
├── left_hip                (aliases: leftupleg, thigh_l, thigh.l)
│   └── left_knee           (aliases: leftleg, calf_l, shin.l, shin_l)
│       └── left_ankle      (aliases: leftfoot, foot_l, foot.l)
└── right_hip               (aliases: rightupleg, thigh_r, thigh.r)
    └── right_knee          (aliases: rightleg, calf_r, shin.r, shin_r)
        └── right_ankle     (aliases: rightfoot, foot_r, foot.r)
```

Additional helper bones (fingers, jaw, eyes, coat skirts, hair chains, scarf bones) are permitted and preserved.

---

## 4. Rest Pose

- **Neutral A-pose** (arms relaxed `~30°–40°` away from torso, palms facing inward toward thighs, knees straight without locking, feet flat parallel facing `+Z`).
- All bone scales **uniform `(1, 1, 1)`** (`±15%` max drift).
- Zero negative scales, sheared matrices, or unapplied object transforms.
- Max **4 bone influences per vertex**, normalized so weights sum to `1.0`.

---

## 5. Animation Naming & Retargeting

`gltfClipAdapter.ts` binds a `THREE.AnimationMixer` and crossfades clips using case-insensitive substring matching (`CLIP_SYNONYMS`). Include at least `idle` (`duration > 0`, finite tracks); missing clips gracefully fall back to `locomotionBlender`.

| Locomotion State | Recommended Clip Name | Accepted Synonyms |
| --- | --- | --- |
| Idle | `idle` | `stand`, `breathing` |
| Walk Start | `anticipate` | `start`, `walk_start` |
| Walk | `walk` | `locomotion_walk`, `move` |
| Brisk Walk / Jog | `brisk` | `run`, `jog`, `fast_walk` |
| Turn | `turn` | `pivot` |
| Stop | `stop` | `walk_stop`, `settle` |
| Crouch | `crouch` | `kneel`, `inspect_low` |
| Pick Up | `pickup` | `pick_up`, `grab`, `reach` |
| Inspect | `inspect` | `examine`, `investigate` |
| Operate Tool / Console | `operate` | `interact`, `use`, `machinery` |
| Radio | `radio` | `listen`, `tune` |
| Camera | `camera` | `photo`, `aim` |
| Notebook | `notebook` | `write`, `journal` |
| Evidence | `present_evidence` | `present`, `evidence`, `show` |
| Pause | `reflective_pause` | `think`, `pause` |
| Dialogue | `converse` | `talk`, `speak`, `dialogue` |

---

## 6. Facial Morph Targets (Shape Keys)

Author these **10 canonical blend shapes** on the primary head mesh (`performance` tier omits morphs cleanly):

1. `brow_raise`
2. `brow_furrow`
3. `cheek_squint`
4. `jaw_open`
5. `mouth_frown`
6. `mouth_smile`
7. `brow_concern`
8. `lid_close`
9. `nose_sneer`
10. `lip_press`

Keep neutral base expression calm and composed (no baked smile).

---

## 7. Equipment Attachment Sockets

Provide empty transform nodes parented to the appropriate bone:

| Socket Name | Parent Bone | Purpose |
| --- | --- | --- |
| `right_hand_socket` | `right_wrist` | Flashlight, radio, evidence folio, camera, cassette, compass, tool |
| `left_hand_socket` | `left_wrist` | Field notebook, two-handed gear support |
| `head_group` (or `head`) | `head` | Hats, spectacles, headphones, dialogue look target |
| `pelvis` | `pelvis` | Holsters, belt pouches, satchel anchors |
| `back_socket` (optional) | `chest` | Packs, blueprint tubes |

---

## 8. Material Conventions

- Export glTF 2.0 **Metallic-Roughness PBR** materials (`MeshStandardMaterial` / `MeshPhysicalMaterial`).
- Avoid `MeshBasicMaterial` except emissive indicator pips.
- **Color Spaces:** Base Color / Emissive in **sRGB**; Normal, Roughness, Metalness, AO in **Linear / Non-Color**.
- **Calibrated Noir Roughness:**
  - Skin: `0.48 – 0.65` (low specular, optional subtle sheen)
  - Wool / tweed / knit coats & scarves: `0.85 – 0.96`, `metalness: 0.0` (avoid plastic glare!)
  - Hair: `0.62 – 0.78`, `metalness: 0.0`
  - Worn leather: `0.50 – 0.72`, `metalness: 0.0`
  - Brass / steel hardware: `0.24 – 0.42`, `metalness: 0.78 – 0.92`
  - Clear lens glass: `roughness: 0.06 – 0.12`, `transparent: true`

---

## 9. Texture Budgets & Compression Roadmap

- Use **power-of-two** dimensions (`512`, `1024`, `2048`).
- Pack ORM maps (`R = AO`, `G = Roughness`, `B = Metalness`) where possible to minimize texture binds.
- **Current Delivery:** Embedded PNG/JPEG or WebP inside `.glb`.
- **Planned Compression:** Evaluate **KTX2 / Basis Universal** and **Meshopt** when real production `.glb` payloads exceed ~250 KB.

---

## 10. Geometry & Draw-Call Budgets

| Tier | Max Triangles | Target Meshes (Draw Calls) | Max Texture Dim | Max Texture VRAM |
| --- | ---: | ---: | ---: | ---: |
| `performance` | `≤ 8,500` | `≤ 24` | `1024 px` | `≤ 12 MB` |
| `balanced` | `≤ 22,000` | `≤ 42` | `2048 px` | `≤ 32 MB` |
| `cinematic` | `≤ 48,000` | `≤ 64` | `2048 px` | `≤ 64 MB` |

---

## 11. Asset Ownership, Provenance & Licensing

Every registered `.glb` MUST include a `CharacterAssetProvenance` record:
- `archetype`, optional `year` / `tier` / `wardrobeVariant`
- `assetUrl`
- `version` (semver)
- `author` (artist / studio name)
- `license`: `'original_studio' | 'cc_by_4' | 'cc0' | 'commercial_licensed'`
- `originTool`: `'blender' | 'zbrush' | 'maya' | 'other'`
- `sha256` checksum of the exact `.glb` binary
- `createdAtIso`

Never commit third-party models without verified commercial rights.

---

## 12. 5-Gate Approval & Rollback Workflow

Passing automated validation **does NOT automatically replace a gameplay character**. Every model must pass all 5 gates in `CHARACTER_GLTF_APPROVAL_REGISTRY`:

1. **`fileValidationPassed`** — All 10 automated checks in `validateGltfCharacterAsset()` pass (zero `fail`).
2. **`visualApproved`** — Art direction sign-off inside **Character Import Lab** (side-by-side vs procedural fallback under neutral & cinematic lighting).
3. **`animationTested`** — Idle, walk, crouch, turn, and dialogue clips verified with zero joint collapse or foot sliding.
4. **`equipmentTested`** — Hand sockets, flashlight, notebook, radio, camera, and tool attachments verified without clipping.
5. **`gameplayCompatTested`** — Verified in live gameplay (`Temporal3DViewport`), collision radius, touch controls, Character Studio, Environment Studio, and PNG exports.

### Activation & Rollback
- **Activate:** Set `status: 'approved'` with all 5 gates `true`, add provenance to `CHARACTER_GLTF_PROVENANCE_REGISTRY`, and register in `CHARACTER_GLTF_VARIANT_MAP` (or `CHARACTER_GLTF_ASSET_MAP`).
- **Rollback:** Set `status: 'rolled_back'` (or call `rollbackCharacterApproval(record, reason)`) — runtime immediately reverts to the procedural `CharacterRig3D` fallback with zero data loss or broken saves.
