# Changelog — DARK SERIES: SIGNAL 1986

All version numbers track `src/config/appRelease.ts`. Save schema versions are tracked separately (`SAVE_SCHEMA_VERSION = 2`).

## v1.54.0 — Sculptural Foundation (2026-12-24)
- **Adjustable anatomical proportions (`src/assets/3d/characters/characterArtBible.ts`):** Added `CharacterProportionProfile` (`age`, `physique`, `limbLength`, `postureForwardLean`, `shoulderSlope`, `pelvisTilt`) with clamped non-mutating `resolveCharacterProportions()` and era aging overrides (e.g., Voss `1953` vs `1986`, Maren `1953`/`1986`/`2019`).
- **Flagship `sculptural_v2` anatomical lofts (`src/assets/3d/characters/skinnedCharacterBuilder.ts`):** Upgraded the 17-bone lofted cross-sections for **Investigator** and **Inspector H. Voss** (`anatomyProfile: 'sculptural_v2'`) with gluteal/abdomen pelvis shaping, pectoral/lat/ribcage/scapula contours, trapezius `shoulderSlope`, flat-oval human wrists, biceps/olecranon elbow taper, and quad/hamstring/patella/calf/Achilles lower-limb profiles; remaining 7 cast stay stable on `baseline_skinned` pending flagship sign-off.
- **Unified procedural + GLB hybrid asset provider (`src/assets/3d/animations/gltfClipAdapter.ts`):** Expanded the existing GLTF adapter (no duplicate loader) with `createUnifiedCharacterAsset()` and `tryUpgradeCharacterAssetWithGltf()`, exposing shared skeleton, morph target, material profile, and equipment socket contracts while keeping `CHARACTER_GLTF_ASSET_MAP` empty with reliable procedural fallback.
- **Gameplay & Media Studio parity (`Temporal3DViewport.tsx`, `CharacterStudioViewport.tsx`):** Both viewports now consume the exact same `createUnifiedCharacterAsset()` factory; fixed missing `skinnedHandle` disposal on NPC hot-swap and unmount in `Temporal3DViewport.tsx`.
- **Version sync & verification:** Bumped `APP_VERSION` / `package.json` to `1.54.0` and added **Suite 79** verifying proportions, `sculptural_v2` oval wrists, empty-registry fallback, and shared provider wiring.

## Sculptural Character Noir — Phase 1: Full-Cast 17-Bone SkinnedMesh & Hybrid Registry (2026-12-24)
- Created authoritative hybrid character pipeline registry (`src/assets/3d/characters/characterPipeline.ts`) defining `CHARACTER_QUALITY_BUDGETS`, `CHARACTER_ASSET_REGISTRY` (zero placeholder GLB URLs), and `SCULPTURAL_TECH_EVALUATION` (honestly deferring Meshopt, KTX2, Rapier, and WebGPU/TSL to designated phases).
- Promoted **all 9 canonical characters** (`investigator`, `voss`, `maren`, `emil`, `hannah`, `daniel`, `lukas`, `jonas`, `operator`) onto the unified **17-bone GPU `SkinnedMesh` continuous body + 5-digit articulated hand** pipeline in `characterRig.ts` (previously 2 of 9), retaining `forceProcedural: true` strictly for before/after QA comparisons.
- Fixed 7 screenshot-verified flagship character defects: shoulder/cuff/watch bone alignment (`FLAGSHIP_SHOULDER_BASE_X = 0.195`), forward palmar finger curl grip & damping, NPC prop-aim arm pose, headphone band axis, forehead hair clearance (`+2.8–4.0 cm` above brows across all 9 cast), facial Z surface clearance, and tucked collar/lapels/epaulettes.
- Updated `CharacterStudioViewport.tsx` & `PromotionalStudioPanels.tsx` to report honest full-rig mesh/triangle counts and `Skinned 17-Bone` status across all 9 characters.
- Added `docs/SCULPTURAL_CHARACTER_MIGRATION.md` with measured before/after Node benchmark tables and expanded `scripts/verify-game.ts` (Suite 75 updated for all 9 cast, Suite 77 & Suite 78 added).

## v1.47.4 — Interface Refinement (2026-12-18)
- Consolidated shared UI design tokens in `src/index.css`: `--hud-scale`, `--space-panel-*`, `--btn-h-*` (`sm`, `md`, `touch`), `--panel-max-desktop`/`--panel-max-wide`, and `--motion-*` easing curves.
- Added high-visibility micro-text readability floor lifting sub-11px gameplay labels (`9px`/`10px` → `0.72rem`) when High Visibility is enabled, while preserving existing reading-scale tiers and dyslexia-friendly font mode.
- Verified responsive overlay patterns, focus traps (`useFocusTrap`), Escape handling, SignalOS mobile full-screen app workspace (no dragging required on phones), Caseboard list-based `cards` alternative alongside the visual web, and aspect-locked responsive Puzzle Workbench & Orbit Arcade canvases.

## v1.47.3 — Desktop Cinematic Edition (2026-12-18)
- Created pure Node-safe desktop input & viewport module `src/logic/desktopInput.ts` with rebindable keybindings (`DEFAULT_KEY_BINDINGS`, `resolveKeyBindings`, `matchesKeyBinding`), multi-device prompt labels (`getInputPromptSpec`), and desktop shell profiles covering `1366×768`, `1920×1080`, `2560×1440`, `3840×2160`, and `3440×1440` ultrawide.
- Extended the single unified `src/hooks/useGamepad.ts` hook (no duplicate controller hook) with `select`, `triggerLeft`, `triggerRight`, custom `buttonMap` remapping, `onDisconnect` callback, and a `connectedRef`-guarded RAF loop preventing teardown churn on plug/unplug.
- Wired `useGamepad` into `ExplorationStage.tsx` (left-stick movement, right-stick flashlight/look aiming, interact, lamp, radio, pulse, camera shutter, journal, pause, and disconnect notice) and `ArcadeScreen.tsx` (stick movement, confirm/action, pause, back across Orbit Arcade cabinets).
- Upgraded `ExplorationHUD.tsx` with browser Fullscreen toggle (`fullscreenchange`-synced safe exit), clickable Pause button, dynamic input-device prompt labels (keyboard/gamepad/touch), `hudScale` scaling, and `immersiveHud` idle dimming.
- Added backward-compatible `hudScale`, `immersiveHud`, `gamepadDeadZone`, `gamepadSensitivity`, and `keyBindings` fields to `AccessibilitySettings` (`src/types/game.ts`, `src/state/gameReducer.ts`) plus a **Desktop HUD & Controller** settings panel inside `Overlays.tsx`.
- Added `docs/DESKTOP_UI_REPORT_V147.md` and Suite 51 regression checks.

## v1.47.2 — Pocket Blackwood (2026-12-18)
- Added viewport & input-capability hook `src/hooks/useDeviceProfile.ts` reading `visualViewport`, orientation, `pointer: coarse`, `navigator.maxTouchPoints`, and short-height detection (`height <= 500`) so mobile landscape retains touch controls.
- Rebuilt `src/components/exploration/TouchControls.tsx` into **Touch Controls 2.0**: 96×96 virtual joystick with 44×44 thumb puck, pointer capture & multi-touch isolation, deadzone (`0.18`) & sensitivity scaling, left/right-handed flip toggle, safe-area inset primary contextual Interact button (`>= 48px`), and guaranteed input release on `pointerup`/`pointercancel`/`lostpointercapture`/`blur`/`visibilitychange`/`orientationchange`/`resize`/modal block.
- Made the `OBJECTIVE:` readout line in `src/components/exploration/ExplorationHUD.tsx` an expandable toggle button (`aria-expanded`) instead of permanently truncating longer hints on small screens.
- Hid the desktop keyboard hint strip in `ExplorationStage.tsx` whenever touch controls are active and ensured touch controls stay visible in phone landscape.

## v1.47.1 — Framing Blackwood (2026-12-18)
- Added pure Node-safe Adaptive Camera Director module `src/logic/cameraDirectorProfiles.ts` with framing profiles for `desktop_widescreen`, `desktop_ultrawide`, `tablet_landscape`, `tablet_portrait`, `mobile_landscape`, `mobile_portrait`, plus layered `dialogue`, `evidence_inspection`, and `photo_mode` overrides.
- Fixed world-space anchor projection (`projectToViewportPct` via `classifyProjectedNdc`) so behind-camera and off-screen hotspot/puzzle/prop markers explicitly report `visible: false` and `offscreenEdge` instead of clamping silently onto screen edges.
- Fixed competing 2D/3D pointer handlers in `src/components/exploration/ExplorationStage.tsx` across all 15 episodes (`if (webGlActive) return;` for both pointer move and background click, replacing the old `isS1E1 && webGlActive` guard).
- Refined shared character rig craft in `src/assets/3d/characters/characterRig.ts`: widened grounded `contactShadow`, added `bootCuff`/`toeCap` boot silhouettes, and added wrist `cuff` with shaped `hand` + angled `thumb`.
- Tuned lighting/colour grading and atmospheric readability in `Temporal3DViewport.tsx` (`toneMappingExposure = 1.14`, `ambientLight = 0.42`, `hemiLight = 0.72` forest-green bounce, `moonDirLight = 1.48`, calibrated fog density & damped adaptive FOV/distance/height).
- Added verification report `docs/FRAMING_POCKET_REPORT_V147.md` and Suite 50 regression tests.

## v1.47.0 — The Invisible Details (2026-12-18)
- Rebuilt the homepage 3-round **Signal Runner** teaser (`src/components/arcade/SignalRunTeaserModal.tsx`) to authentically match the in-game Orbit Arcade cabinet: jump over **temporal fractures** & road barriers (coyote time, jump buffer, fast-fall slam), duck/slide beneath **overhead static arcs**, and grab **amber 86.6 fragments** to grow your combo (`x1`–`x8`), with combo-reactive oscilloscope rail & scarf color, parallax noir pines/radio tower/lamps, gamepad support, and responsive touch controls.
- Added reusable **environmental micro-interaction** helpers in `src/assets/3d/environments/livingWorld3D.ts`: `buildPuddleRipple3D` (concentric rain ripples), `buildAmbientDustDrift3D` (drifting interior dust motes), and `buildAnimatedMachineryDial3D` (oscillating analog relay needle), all `reducedMotion`-guarded.
- Refined **character grounding & motion** in `src/assets/3d/animations/locomotionBlender.ts` and `Temporal3DViewport.tsx`: softer head/neck look-at damping (`lambdaHead = 8.5`), scarf lag inertia, `computeContactShadowScale`, and damped `computeStopSettleOffset` pitch/pelvis dip when halting from a walk.
- Fixed notification overlap in `src/App.tsx` by suppressing transient `toast` display while an `AchievementUnlockToast` banner is active, plus added type-coded left accent stripes and a subtle `toast-settle-in` transition.
- Added subtle Ken Burns living drift (`title-living-drift`) on the main menu Blackwood cover art (`prefers-reduced-motion`-safe), aligned the homepage teaser card copy, and created an honest **Credits & Licensing** modal (`src/components/modals/CreditsModal.tsx`) wired from both the Title Screen and Ending Screen.
- Added distinctive cinematography palettes, color grades, mottos, and geometric SVG temporal emblems for all **6 canonical endings** in `LandingAndMeta.tsx` while preserving existing conclusions and the Second Cycle (NG+) transition.
- Added before-and-after polish report `docs/POLISH_REPORT_V147.md` and `v1.47.0` regression test suite.

## v1.46.5 — Operation Stability (2026-12-18)
- Added authoritative version source `src/config/appRelease.ts` (`APP_VERSION = '1.46.5'`, `SAVE_SCHEMA_VERSION = 2`), synced with `package.json` and Asset Manifest exports.
- Added GitHub Actions CI pipeline (`.github/workflows/ci.yml`) covering install, `tsc --noEmit`, `npm test`, `npm run build`, and dependency security check.
- Added `docs/OPERATION_STABILITY.md` with measured bundle breakdown, security audit findings, accessibility report, and release blockers.
- Elevated the homepage **3-Round Signal Run** teaser card with a diegetic 86.6 FM standing-wave SVG preview and high-visibility Play CTA.

## v1.46.4 — Performance & Multi-Device Support
- Implemented browser **Gamepad API** hook (`src/hooks/useGamepad.ts`) with radial deadzone, sensitivity scaling, standard Xbox/PS/Switch button mapping, disconnect handling, and automatic input-mode prompts (wired into `SignalRunTeaserModal`).
- Excluded dev-only `key_art_*.jpg` promo masters (~2.8 MB) and `DeveloperMediaStudioModal` from Workbox offline precache in `vite.config.ts`.

## v1.46.3 — Save Recovery, Cloud Sync & Offline Reliability
- Added pure Node-safe save integrity engine (`src/logic/saveIntegrity.ts`) with FNV-1a checksums, non-destructive future-schema detection, conflict resolution (`resolveSaveConflict`), and friendly storage error classification.
- Fixed undated cloud-save timestamp fallback in `src/state/cloudSave.ts` (`0` instead of `Date.now()`) so stale/undated cloud records never overwrite newer local saves.
- Configured Workbox `NetworkOnly` runtime caching rule for Firebase Auth & Firestore API domains.

## v1.46.1 — Architecture & Technical Debt
- Created shared `src/utils/webglLifecycle.ts` deduplicating software-WebGL detection, probe-context cleanup, context-loss handlers, and deduplicated GPU disposal across all 5 Three.js viewports (fixing leaked probe context in `EvidenceThreeViewer` and adding context-loss + offscreen pause in `ThreeSignalGlobe`).
- Added reusable `SectionErrorBoundary` in `src/components/pwa/ErrorBoundary.tsx`.
- Replaced hardcoded storage key strings in `src/App.tsx` with `STORAGE_KEY_STATE` and `STORAGE_KEY_SLOTS`.
- Consolidated all 3 `@media (prefers-reduced-motion: reduce)` blocks in `src/index.css` into one and added semantic `--z-*` layering tokens.
- Added 3-round **Signal Run** preview modal (`src/components/arcade/SignalRunTeaserModal.tsx`) ending in an 86.6 FM transmission leading straight into S1 E1.
- Created `docs/ARCHITECTURE.md` with technical debt register.

## v1.45.0 — Beyond the Signal
- Original SVG brand identity suite (`/public/brand/`), 4 official text-free low-poly key art masters, 15 canonical episode covers, 3 season posters, 15 social creative templates, 6 campaign concepts, honest Press Kit, Asset Manifest, and `import.meta.env.DEV`-gated Developer Media Studio.

## v1.44.0 — Director's Lens
- Photo Mode with paused simulation, `WebGLRenderTarget` capture, isolated Cinematic Replay Gallery, and Share Studio 2.0 (10 templates, 7 formats up to 4K UHD, PNG byte validation).
