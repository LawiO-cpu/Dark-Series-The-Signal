# DEVELOPMENT ROADMAP (`DEVELOPMENT_ROADMAP.md`)

**Project:** DARK SERIES: SIGNAL 1986  
**Objective:** Transform a feature-complete interactive narrative engine into a cohesive, commercially shippable Low-Poly Temporal Noir adventure game across all 15 episodes.

---

## Phase 0 — Audit & Technical Baseline *(Current Phase)*
- **Status:** Complete upon sign-off of Phase 0 deliverables.
- **Outcomes:** Full feature audit (`PROJECT_AUDIT.md`), debt catalog (`TECHNICAL_DEBT.md`), 23-room migration matrix (`EPISODE_MIGRATION_MATRIX.md`), asset census (`ASSET_INVENTORY.md`), launch blockers (`COMMERCIAL_READINESS.md`), and expanded verification checks in `scripts/verify-game.ts`.

---

## Phase A+ — Build, Bundle & Runtime Hygiene *(Low-Risk Pre-Requisite)*
**Goal:** Eliminate build leaks, oversized static payloads, boot-time noise, and chunk warnings without changing gameplay.
1. **Fix `vite.config.ts` Asset Copy:** Restrict `copy-unbundled-src-assets` exclusively to `src/assets/images/` so `.ts` modules under `src/assets/3d/` and `src/assets/atmosphere/` are never copied into `dist/`.
2. **Optimize Static Assets & Fonts:** Compress `public/favicon.ico` (`909 KB` → `<= 24 KB`), remove duplicate root `/favicon.ico`, relocate or prune `public/assets/aistudio/` outside `public/`, and self-host `.woff2` subsets for all 4 font families (`Cormorant Garamond`, `DM Sans`, `IBM Plex Mono`, `Atkinson Hyperlegible`).
3. **Chunk Splitting & Three.js Isolation:** Extract `three` into an explicit `vendor-three` manual chunk and lazy-load 3D components (`RiverRoad3DViewport`, `EvidenceThreeViewer`) cleanly so `feature-visuals` drops well below the `650 kB` threshold.
4. **Firebase Boot Hygiene & ESLint Expansion:** Remove eager `testConnection()` server read on import in `src/firebase.ts`; extend `eslint.config.mjs` with `typescript-eslint` + `eslint-plugin-react-hooks` and wire ESLint into `npm run lint`.

---

## Phase B — Unified 3D Stage & WebGL Context Governance
**Goal:** Generalize the `s1e1` Hybrid 3D architecture into a reusable, leak-free stage engine capable of running any episode/room without exhausting browser WebGL contexts.
1. **WebGL Context Budget Manager:** Ensure active `WebGLRenderer` instances stay `<= 2` simultaneously (pause/detach background 3D stage or share/throttle modal preview viewers like `EvidenceThreeViewer` / `AnomalyThreeStage`).
2. **Shared Generic `Temporal3DViewport`:** Parameterize `RiverRoad3DViewport.tsx` into data-driven `SceneKit3D` builders driven by `ExplorationSceneDef` (`environmentKind`, `era`, `corridors`, `lightingZones`, `props`), retaining `Episode25DWorlds` as a seamless WebGL fallback.
3. **Smart HUD Anchor & Collision Clamp:** Add viewport-safe clamping & spacing for world-projected badges (`HotspotMarker`, `NPCCharacter` label, `PuzzleDeviceNode`) so right-edge hotspots/puzzle triggers never clip or overlap on `1280×720` or `16:9` frames.
4. **Reduce `backdrop-blur` Over WebGL:** Replace expensive live `backdrop-blur` panels inside the 3D stage HUD with crisp dark translucent Noir fills (`bg-[#070b11]/92`), keeping GPU frame time consistent on integrated graphics and mobile Safari.

---

## Phase C — Modular Kit Production & Episode Migration (`s1e2`–`s3e5`)
**Goal:** Bring all remaining **14 episodes (21 rooms)** up to **Tier A Low-Poly Temporal Noir** quality via 6 reusable 3D environment kits rather than 23 one-off scenes.
1. **Residential & Study Kit (`s1e2`, `s2e2`):** Daniel's 1986 bedroom (`desk`, `window` with rain-glass shader) & 2019 Keller study (`wall`, `hearth`).
2. **Forest Shed & 1920 Mill/Tower Kit (`s1e3`, `s3e1`, `s3e2`):** Shared timber joinery, 1920 copper coil workbench, and riveted steel antenna mast overlooking the valley.
3. **Substation & Concrete Tunnel / Vault Kit (`s1e4`, `s1e5`, `s2e3`, `s2e5`):** Substation breaker room, wet rail tunnel arches, 1953 Circular Vault (`02:12` door), and Null Chamber.
4. **Orbit Arcade & Municipal Archive / Bunker Kit (`s2e1`, `s2e4`, `s3e3`, `s3e4`):** Glowing CRT cabinet rows (`01–09`), 1953 backlit archive/exam rooms, and 2019 Relay Bunker broadcast desk.
5. **Character Rig Variants (`characterRig.ts`):** Add head/coat/accessory variants for **Maren (1953/1986/2019)**, **Daniel**, **Hannah**, **Emil Vance**, and **The Operator** (projection/silhouette variant).
6. **S3 E5 Climax Flagship (`s3e5:axis`):** Custom **Origin Chamber** 3D centerpiece with animated brass gyroscope rings, crystalline octahedron core, and dual Emil + Operator choreography.
7. **3D Macro Close-Up Expansion:** Expand `investigationEquipment3D.ts` beyond the 4 `s1e1` props to cover hero evidence artifacts per episode (cassette tape, brass padlock, pocket watch, X-ray film, wax cylinder, Origin switch).

---

## Phase D — Monolith Decomposition & CSS Tokenization
**Goal:** Make the codebase clean, modular, and maintainable before commercial QA lock.
1. **Split `arcadeEngines.ts` (5,992 lines)** into per-cabinet modules (`src/components/arcade/games/*.ts`) lazy-loaded on demand.
2. **Split `App.tsx` (4,787 lines)** using dedicated state selectors/hooks (`useSavePersistence`, `useTelemetryBridge`, `useEpisodeProgression`, `useKeyboardShortcuts`).
3. **Split `StoryPanel.tsx` (5,027 lines)** & **`PuzzleWorkbench.tsx` (4,557 lines)** into per-mode/per-puzzle subcomponents.
4. **Normalize `src/index.css`:** Replace ~95 escaped hex-override selectors with semantic `@theme` variables across components, reducing CSS payload and eliminating brittle specificity rules.

---

## Phase E — Headless E2E Testing, Performance Profiling & Accessibility Audit
**Goal:** Verify real browser behavior across desktop & mobile viewports automatically.
1. **Playwright E2E Suite:** Test title boot, opening cinematic skip/replay, S1 E1 walk/flashlight/inspect/Voss dialogue/`puz_radio` solve/decision → S1 E2 transition, checkpoint restore, and Orbit Arcade launch.
2. **WebGL Context Loss & Fallback Test:** Programmatically trigger `WEBGL_lose_context` and assert clean seamless fallback to `RiverRoadWorld` / `Episode25DWorlds` with zero uncaught errors.
3. **Performance & Accessibility Gate:** Target steady `60 FPS` on `balanced` preset (`1920×1080` desktop) and `>= 30 FPS` on `performance` preset (mobile viewport), keyboard-only full playthrough (`Tab`/`Enter`/`Esc`/arrows), and WCAG AA contrast checks.

---

## Phase F — Commercial Release Packaging
- Desktop wrapper evaluation (**Tauri** / **Electron** offline-first build with self-hosted fonts & zero external network dependencies).
- Final `vite build` verification (`<= 500 kB` per JS chunk, clean `dist/` free of `.ts` artifacts, compressed `< 32 KB` icons).
- Release candidate full-playthrough QA across all 6 endings and Second Cycle carryover.

---

## Sculptural Character Noir — Master Character Roadmap (Active)
**Objective:** Establish **Sculptural Character Noir** (hybrid procedural `BufferGeometry`, 17-bone GPU `SkinnedMesh`, 5 facial morph targets, PBR materials, optional GLB/glTF) while preserving **Low-Poly Temporal Noir** environments. Detailed measurements: `docs/SCULPTURAL_CHARACTER_MIGRATION.md`.

- **v1.54.0 — Sculptural Foundation *(Completed 2026-12-24)*:** Unified procedural + GLB hybrid asset provider (`gltfClipAdapter.ts`), shared Gameplay & Media Studio consumption, adjustable `age`/`physique`/`limbLength`/`posture`/`shoulderSlope` proportions, flagship `sculptural_v2` anatomical lofts on Investigator & Voss (`baseline_skinned` on remaining 7 cast), zero fake GLB URLs, **Suites 75/77/78/79** green.
- **Phase 2 — Draw-Call Batching, Material Atlas & Remaining Cast `sculptural_v2` *(Next)*:** Merge static coat trim, buttons, buckles, and finger sub-parts per material (`123–141` → `<= 28–40` meshes/char) and promote remaining 7 cast to `sculptural_v2` after flagship visual sign-off.
- **Phase 3 — Secondary Motion & Acting Polish:** Refine cloth/scarf/hair springs, dialogue micro-expressions, and foot-plant IK; evaluate **Rapier WASM** only if rigid-body/ragdoll interaction is needed.
- **Phase 4 — Optional GLB/glTF Asset Delivery:** Evaluate **Meshopt** & **KTX2 / Basis Universal** compression only when external authored GLB files exist.
- **Phase 5 — Mobile Media Studio Access & Visual E2E QA:** Add Pause/Settings Dev entry + player Photo Mode share bottom sheet (`navigator.share`); execute Playwright WebGL visual regression and physical mobile device profiling.
- **Phase 6 — Next-Gen Backend Evaluation:** Evaluate **WebGPU + TSL Node Materials** while keeping WebGL2 as the reliable production renderer until Safari/Android parity is validated.

