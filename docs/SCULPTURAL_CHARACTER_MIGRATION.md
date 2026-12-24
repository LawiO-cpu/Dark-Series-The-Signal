# Sculptural Character Noir — Migration & Phase Ledger

**Pipeline Version:** `v1.54.0` (`Sculptural Foundation`)  
**Artistic Direction:** **Sculptural Character Noir** (characters) paired with **Low-Poly Temporal Noir** (environments).  
**Production Renderer:** Three.js r187 `WebGLRenderer` (zero Blender dependency, zero placeholder GLB URLs).

---

## v1.54.0 — Sculptural Foundation (Completed 2026-12-24)
- **Adjustable anatomical proportions** (`characterArtBible.ts`): `CharacterProportionProfile` (`age`, `physique`, `limbLength`, `postureForwardLean`, `shoulderSlope`, `pelvisTilt`) with clamped non-mutating `resolveCharacterProportions()` and era aging overrides (Voss `1953` vs `1986`, Maren `1953`/`1986`/`2019`).
- **Flagship `sculptural_v2` anatomical lofts** (`skinnedCharacterBuilder.ts`): Enhanced 17-bone cross-sections on **Investigator** and **Inspector H. Voss** (`anatomyProfile: 'sculptural_v2'`) — gluteal/abdomen pelvis shaping, pectoral/lat/ribcage/scapula contours, trapezius `shoulderSlope`, flat-oval wrists (`rx < rz`), biceps/olecranon elbow taper, and quad/hamstring/patella/calf/Achilles lower limbs. Remaining 7 cast stay stable on `baseline_skinned` pending flagship sign-off.
- **Unified procedural + GLB hybrid asset provider** (`gltfClipAdapter.ts`): Expanded existing GLTF loader into `createUnifiedCharacterAsset()` and `tryUpgradeCharacterAssetWithGltf()` (no duplicate loader, `CHARACTER_GLTF_ASSET_MAP` strictly empty, guaranteed procedural fallback on missing/failed assets).
- **Gameplay & Media Studio parity**: Both `Temporal3DViewport.tsx` and `CharacterStudioViewport.tsx` consume `createUnifiedCharacterAsset()`; fixed missing `skinnedHandle` disposal on NPC hot-swap and unmount in `Temporal3DViewport.tsx`.
- **Verification**: Bumped `APP_VERSION` / `package.json` to `1.54.0`; added **Suite 79** (`79/79` automated suites). Live WebGL visual screenshots & physical mobile GPU profiling remain `NOT RUN` (no headless Chromium/devices in container).

---

## Phase 1 (Completed) — Full-Cast 17-Bone SkinnedMesh & Hybrid Registry

### What Changed
- Created `src/assets/3d/characters/characterPipeline.ts` as the single authoritative hybrid character registry (`CHARACTER_ASSET_REGISTRY`, `CHARACTER_QUALITY_BUDGETS`, `SCULPTURAL_TECH_EVALUATION`).
- Migrated **all 9 canonical characters** (`investigator`, `voss`, `maren`, `emil`, `hannah`, `daniel`, `lukas`, `jonas`, `operator`) onto the unified **17-bone GPU `SkinnedMesh` continuous body + 5-digit articulated hand** pipeline (`buildCharacterRig3D()`).
- Preserved an explicit `forceProcedural: true` opt-out strictly for before/after QA comparisons against the earlier `segmented_procedural` rigs.
- Updated `PromotionalStudioPanels.tsx` so Character Studio reports `Skinned 17-Bone` and full-rig mesh/triangle counts accurately for the entire cast.
- Fixed 7 screenshot-verified defects on flagship rigs (shoulder/bone alignment via `FLAGSHIP_SHOULDER_BASE_X = 0.195`, palmar finger grip curl sign & damping, NPC prop-aim arm pose, headphone band axis, forehead hair clearance, facial Z clearance, tucked collar/lapels/epaulettes).

### Before vs After (Measured Node Benchmark — `balanced` Tier)

| Character | BEFORE (`segmented_procedural`) | AFTER (`skinned_skeleton`, 17-bone) | Skinned Body Tris | Shoulder Err | Invalid Weights | Brow Clearance | Build Time | Anim CPU / Frame |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `investigator` | 139m / 13,484t | 141m / 13,506t | 2,202t | `0.0000` | `0` | `+0.040 m` | 37.3 ms | 28.1 µs |
| `voss` | 137m / 12,906t | 139m / 12,928t | 2,202t | `0.0000` | `0` | `+0.040 m` | 38.5 ms | 25.4 µs |
| `maren` | 132m / 13,244t | 134m / 13,266t | 2,202t | `0.0000` | `0` | `+0.040 m` | 29.0 ms | 31.8 µs |
| `emil` | 126m / 12,756t | 128m / 12,778t | 2,202t | `0.0000` | `0` | `+0.040 m` | 21.8 ms | 21.6 µs |
| `hannah` | 121m / 12,452t | 123m / 12,342t | 2,070t | `0.0000` | `0` | `+0.028 m` | 24.4 ms | 16.5 µs |
| `daniel` | 126m / 13,200t | 128m / 13,090t | 2,070t | `0.0000` | `0` | `+0.040 m` | 19.0 ms | 27.0 µs |
| `lukas` | 123m / 12,192t | 125m / 12,214t | 2,202t | `0.0000` | `0` | `+0.040 m` | 18.5 ms | 16.7 µs |
| `jonas` | 123m / 12,064t | 125m / 12,086t | 2,202t | `0.0000` | `0` | `+0.040 m` | 20.0 ms | 20.9 µs |
| `operator` | 124m / 12,984t | 126m / 13,006t | 2,202t | `0.0000` | `0` | `+0.040 m` | 15.4 ms | 14.9 µs |

### Full 9-Cast Totals by Quality Tier (Phase 1 Skinned)

| Tier | Total Meshes | Total Triangles | Total Materials | Total Build Time | Avg CPU Anim / Frame |
| --- | --- | --- | --- | --- | --- |
| `performance` | 1,042 | 72,408 | 153 | 151.4 ms | 13.9 µs |
| `balanced` | 1,169 | 115,216 | 153 | 142.9 ms | 12.1 µs |
| `cinematic` | 1,169 | 155,376 | 153 | 148.8 ms | 9.6 µs |

### Verification Status & Honest Limitations
- **Automated Node checks / TS / Build:** Verified (`npm test` 78 suites, `tsc --noEmit`, `vite build`).
- **Live post-fix WebGL visual comparison & physical mobile GPU FPS:** `NOT RUN` (no headless Chromium/Playwright or physical mobile devices in sandbox).
- **Primary Phase 1 technical debt:** Each character submits **123–141 meshes** (153 materials across 9 cast). Phase 2 targets reducing static trim/button/finger draw calls below `<= 40` meshes/character on `cinematic` and `<= 28` on `performance`.

---

## Designated Future Phases (Not Yet Executed)

| Phase | Focus | Deferred Tech Evaluated |
| --- | --- | --- |
| **Phase 2** | Draw-Call Batching & Material Atlas Consolidation (`123–141` → `<= 28–40` meshes/char) | Geometry merging (`BufferGeometryUtils`), shared trim atlas |
| **Phase 3** | Secondary Motion, Cloth Drape & Dialogue Performance Polish | Evaluate **Rapier WASM** vs deterministic damped springs |
| **Phase 4** | Optional Authored GLB/glTF Delivery & Compression | Evaluate **Meshopt** & **KTX2 / Basis** only when external GLBs exist |
| **Phase 5** | Mobile Media Studio Access, Photo Mode Share Sheet & Browser E2E QA | Playwright WebGL visual regression + physical mobile testing |
| **Phase 6** | Next-Gen Renderer Evaluation | Evaluate **WebGPU + TSL** while retaining WebGL2 fallback |
