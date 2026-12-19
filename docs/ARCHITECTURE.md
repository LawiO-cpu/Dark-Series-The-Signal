# DARK SERIES: SIGNAL 1986 — Architecture & Technical Debt Register

> Updated for **v1.46.1 — Operation Stability**.

## 1. Core Architectural Separation

Authoritative game progression stays decoupled from transient rendering and animation loops:

| Layer | Responsibility | Key Modules |
| --- | --- | --- |
| **Authoritative State** | Episodes, decisions, inventory, clues, endings, settings, checkpoints | `src/state/gameReducer.ts`, `src/types/game.ts` |
| **Persistence & Recovery** | Local storage keys, quota guards, IndexedDB recovery vault, cloud sync | `src/state/gameReducer.ts`, `src/state/cloudSave.ts`, `src/state/durableStorage.ts` |
| **Domain Data (Pure Node-Safe)** | Canonical 15 episodes, world lore, brand/press manifest, replays | `src/data/*.ts` (no browser `.jpg` imports) |
| **Pure Engines** | Character intelligence, atmosphere pacing, atlas projection, share studio | `src/logic/*.ts` |
| **Transient 3D / Canvas Rendering** | Three.js scenes, rigs, particles, Photo Mode targets, Arcade loops | `src/components/exploration/Temporal3DViewport.tsx`, `src/assets/3d/**`, `src/components/arcade/SignalRunTeaserModal.tsx` |
| **Shared WebGL Lifecycle** | Software-GPU detection, context-loss handlers, deduplicated disposal | `src/utils/webglLifecycle.ts` |
| **Browser-Only Export Renderers** | ES-imported artwork rasterization, PNG signature verification | `src/utils/episodeShareCard.ts`, `src/utils/brandExport.ts` |
| **Resilience & Boundaries** | Root app error boundary + isolated viewport/modal fallback boundary | `src/components/pwa/ErrorBoundary.tsx` |

## 2. WebGL & Rendering Lifecycle Rules

All five `THREE.WebGLRenderer` components reuse `src/utils/webglLifecycle.ts`:

- `Temporal3DViewport.tsx` — primary low-poly 3D episode exploration viewport (`forwardRef` capture).
- `EvidenceThreeViewer.tsx` — interactive 3D evidence turntable (now releases ephemeral probe WebGL context).
- `BlackwoodAtlas3DViewport.tsx` — 3D spatial Blackwood Atlas diorama.
- `AnomalyThreeStage.tsx` — hero/dream WebGL anomaly field.
- `ThreeSignalGlobe.tsx` — telemetry relay globe (added `webglcontextlost`/`webglcontextrestored` + `IntersectionObserver` pause in v1.46.1).

Rules enforced:
1. Always call `isSoftwareWebGL()` / `isSoftwareWebGLContext(gl)` from `src/utils/webglLifecycle.ts`.
2. Attach `webglcontextlost` / `webglcontextrestored` via `attachWebGLContextHandlers`.
3. Pause `requestAnimationFrame` loops when `document.hidden` or offscreen (`IntersectionObserver`).
4. Dispose geometries, materials, textures, PMREM environments, render targets, and renderers on unmount.

## 3. CSS Layering Scale (`src/index.css`)

Semantic custom properties defined in `:root`:

- `--z-scene-overlay: 5`
- `--z-atmosphere: 39`
- `--z-grain: 40`
- `--z-toast-low: 55`
- `--z-toast: 60`
- `--z-modal: 70`
- `--z-transition: 75`
- `--z-signalos: 80`
- `--z-media-studio: 88`
- `--z-debug: 92`
- `--z-skip-link: 100`

Duplicate `@media (prefers-reduced-motion: reduce)` blocks were merged into a single rule in v1.46.1.

## 4. Technical Debt Register (Remaining Risks & Next Batches)

| Priority | Area | Current Size / Finding | Recommended Incremental Action |
| --- | --- | --- | --- |
| High | `src/components/arcade/arcadeEngines.ts` | ~5,992 lines | Split into per-cabinet modules (`maze.ts`, `runner.ts`, `breakout.ts`, etc.) with a shared thin registry. |
| High | `src/components/screens/StoryPanel.tsx` | ~5,103 lines | Extract dialogue view, hotspot cards, and cinematic overlay bindings into sibling modules under `src/components/story/`. |
| High | `src/App.tsx` | ~4,982 lines | Move global keyboard bindings (`useAppHotkeys`) and modal orchestration (`useModalState`) into focused hooks to curb root re-renders. |
| Medium | `src/components/puzzles/PuzzleWorkbench.tsx` | ~4,557 lines | Extract individual puzzle widgets by `PuzzleType` using lazy or dictionary dispatch. |
| Medium | `src/components/exploration/ExplorationStage.tsx` | ~2,790 lines | Separate pointer/keyboard movement hook from HUD presentation chrome. |
| Low | Arbitrary `z-[N]` Tailwind classes | Scattered across overlays/SignalOS | Migrate remaining `z-[61]`–`z-[95]` utilities incrementally onto the new `--z-*` tokens. |
| Low | Browser-side GPU smoke tests | Verified structurally via `tsc`, Vite build & Node suites | Add Playwright WebGL context-loss & PNG export smoke tests when a GPU/headless runner is available. |
