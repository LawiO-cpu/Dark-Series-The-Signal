# TECHNICAL DEBT & ARCHITECTURE ASSESSMENT (`TECHNICAL_DEBT.md`)

**Project:** DARK SERIES: SIGNAL 1986  
**Assessment Scope:** Full-stack Vite + React 19 + TypeScript + Three.js + Express + Firebase codebase (`~110,746` total lines).

---

## 1. Critical Oversized Monoliths

Fifteen source files exceed 1,700 lines, concentrating UI, business logic, procedural SVG art, and state transitions inside single components that inflate bundle chunks and resist isolated testing:

| File | Line Count | Architectural Concern |
| :--- | ---: | :--- |
| `src/components/arcade/arcadeEngines.ts` | 5,992 | 9 separate HTML5 Canvas game loops + input/physics/rendering inside a single file. |
| `src/components/screens/StoryPanel.tsx` | 5,027 | Coordinates cockpit/feed/cinematic modes, dialogue, decisions, narrative logs, anomalies, and outcomes; compiles to **`475.31 kB`**. |
| `src/App.tsx` | 4,787 | Holds root game state, 40+ handlers, persistence orchestration, keyboard shortcuts, telemetry dispatch, and screen routing. |
| `src/components/puzzles/PuzzleWorkbench.tsx` | 4,557 | All 15 episode puzzle interfaces + SVGs in one file (`161.40 kB` chunk). |
| `src/data/signalOsData.ts` | 2,637 | Static desktop apps, VFS, messages, surveillance feeds, audio/photo forensic configs. |
| `src/data/episodes.ts` | 2,505 | Monolithic campaign script across all 15 episodes (`95.55 kB` chunk). |
| `src/components/panels/CasebookPanels.tsx` | 2,248 | 9 distinct drawer/tab panels bundled together (`148.14 kB` chunk). |
| `src/components/arcade/ArcadeScreen.tsx` | 2,137 | Arcade cabinet shell, HUD, secrets modal hooks, audio routing. |
| `src/components/exploration/ExplorationStage.tsx` | 2,047 | Orchestrates RAF kinematics loop, Three.js vs 2D SVG worlds, HUD, dialogue bubbles, prompts, overlays, and keyboard/pointer listeners. |
| `src/data/psychologicalData.ts` | 2,039 | Anomalies, echoes, dream sequences, motifs, unreliable logs. |
| `src/components/overlays/Overlays.tsx` | 2,002 | Settings, pause menu, rescue assist, return recap modals in one chunk (`101.11 kB`). |
| `src/components/modals/OwnerTelemetryModal.tsx` | 2,000 | Owner analytics UI mixed with live fetch/aggregation rendering (`114.95 kB`). |
| `src/components/signalos/SignalOsDesktop.tsx` | 1,933 | Multi-window retro OS desktop shell (`215.38 kB`). |
| `src/audio/soundEngine.ts` | 1,894 | Procedural Web Audio synthesis for ambient beds, radio static, footsteps, arcade SFX, and UI tones. |
| `src/components/visuals/SceneArt.tsx` | 1,703 | Legacy low-poly SVG/JPG illustrations used by `StoryPanel` (cockpit/feed) and `LandingAndMeta`. |

---

## 2. Rendering Inconsistencies & Duplicate Systems

The codebase currently operates **four separate visual scene pipelines** rather than one unified rendering architecture:

1. **Hybrid Three.js 3D Stage (`s1e1` only):**  
   `RiverRoad3DViewport.tsx` (545 lines) + `src/assets/3d/*` + `painterlyBackdrops.ts` renders `s1e1` (`bend`, `treeline`) in WebGL with articulated 3D rigs, terrain heightmaps, volumetric cones, and projected DOM anchors.
2. **Bespoke 2D SVG `s1e1` Fallback:**  
   `RiverRoadWorld.tsx` (608 lines) is a full duplicate SVG version of `bend` and `treeline` used when WebGL fails or drops context.
3. **2.5D Layered SVG Exploration Worlds (`s1e2`–`s3e5`):**  
   `Episode25DWorlds.tsx` (878 lines) + `PlayerCharacter.tsx` + `NPCCharacter.tsx` + `EnvironmentLayers.tsx` renders 22 rooms in CSS-panned inline SVG parallax rather than 3D geometry. `HotspotMacroArtwork` (`S1E1CinematicOverlays.tsx` lines 331–959) uses static SVG cards for `s1e2`–`s3e5`, whereas `s1e1` uses interactive 3D `EvidenceThreeViewer`.
4. **Cockpit / Feed Static Art Pipeline:**  
   `SceneArt.tsx` (1,703 lines) renders 2D JPG/SVG composite panels for `cockpit` and `feed` layouts (`StoryPanel.tsx`) and shares image sources with `episodeShareCard.ts` (719 lines).

**Consequence:** Visual updates, lighting changes, or character cosmetics must be implemented multiple times across Three.js materials, SVG sprites, and static scene art.

---

## 3. WebGL Context Proliferation & Bundle Bloat

- **4 Independent `THREE.WebGLRenderer` Contexts:**
  - `src/components/exploration/RiverRoad3DViewport.tsx:134`
  - `src/components/exploration/EvidenceThreeViewer.tsx:83`
  - `src/components/visuals/AnomalyThreeStage.tsx:128`
  - `src/components/visuals/ThreeSignalGlobe.tsx:64`
- **Risk:** Browsers cap active WebGL contexts (commonly 8–16; even fewer on iOS Safari / embedded WebViews). Opening `EvidenceThreeViewer` inside `HotspotInspectionCloseUp` AND `PocketRadioDrawer`, or opening `AnomalyThreeStage` (`PerceptionOverlay` / `TemporalDreamOverlay`) + `ThreeSignalGlobe` (`GlobalRelayMapModal`) while `RiverRoad3DViewport` remains mounted creates 2–4 concurrent contexts, risking silent context loss on mobile/low-VRAM GPUs.
- **Chunk Warning (`809.28 kB`):** `vite.config.ts` bundles all of `src/components/visuals/` into `feature-visuals` (`809.28 kB`, exceeding the `650 kB` limit) and does not split `three` into its own `vendor-three` chunk.
- **GPU Compositing Hazard:** `backdrop-blur` is used across **19 component files** (`ExplorationHUD`, `ExplorationStage`, `InteractionPrompt`, `PerceptionOverlay`, `StoryPanel`, etc.). Compositing CSS `backdrop-filter: blur()` over a live WebGL `<canvas>` triggers expensive frame buffer readbacks on Safari and mid-tier Android GPUs.

---

## 4. Build Pipeline & Asset Packaging Defects

1. **Raw `.ts` Source Files Leaked into `dist/`:**  
   `vite.config.ts` (`copy-unbundled-src-assets` plugin, lines 92–109) runs `fs.cpSync('src/assets', 'dist/src/assets', { recursive: true })`. Because Phase A placed TypeScript modules inside `src/assets/3d/` and `src/assets/atmosphere/`, **`vite build` now copies raw uncompiled `.ts` source files into `dist/src/assets/3d/` and `dist/src/assets/atmosphere/`**! Only `src/assets/images/` needs static runtime copying.
2. **Oversized `favicon.ico` (`909 KB`):**  
   Both `/favicon.ico` and `/public/favicon.ico` are **909 KB**, bloating `dist/favicon.ico` and the Workbox PWA precache (`7,057.45 KiB` total). A multi-resolution `.ico` should be `<= 32 KB`.
3. **Reference Archive Inside `public/assets/aistudio/` (`1.6 MB`):**  
   Contains 8 development reference files (`WhatsApp_Image_*.jpeg`, screenshots, `index_38b0e6dd.html`). While `closeBundle` strips `dist/assets/aistudio/` from `dist/`, they add bloat to repo clones and dev server (`public/`).
4. **Google Fonts CDN Dependency (`index.html:55`):**  
   `Atkinson Hyperlegible`, `Cormorant Garamond`, `DM Sans`, and `IBM Plex Mono` are fetched from `fonts.googleapis.com`. First-time offline users or packaged desktop builds without network access lose custom display and dyslexia-friendly typography until cached.

---

## 5. CSS & Styling Debt

- **`src/index.css` (980 lines / 26.8 KB -> `245.28 kB` compiled CSS):**  
  Lines 48–146 and 246+ contain ~95 hardcoded escaped arbitrary hex selectors (`html:not([data-high-visibility="true"]) .text-\[\#455365\]:not(:hover)`) acting as a runtime color-lift patch over legacy Tailwind hex utilities across JSX files.
- **Debt Impact:** Every new component using raw `#455365`–`#9aa6b4` hex values depends implicitly on CSS specificity overrides rather than semantic Tailwind `@theme` tokens (`--color-ink`, `--color-ink-muted`, `--color-ink-dim`, `--color-signal`, `--color-anomaly`).

---

## 6. State Management, React Re-renders & Resource Lifecycle

- **Heavy `ExplorationStage` Loop & Prop Churn:**  
  `ExplorationStage.tsx` updates React state (`kinematics`, `camera`, `aimWorld`) from its `requestAnimationFrame` loop. Even with delta thresholds, dragging/walking triggers full tree reconciliation across `ExplorationHUD`, `InteractionPrompt`, `Episode25DWorlds`, and `RiverRoad3DViewport`.
- **Dense Event/Timer Surface:**  
  `96` occurrences of `setInterval`, `requestAnimationFrame`, and `addEventListener` live across `src/components/` and `src/App.tsx`. Automated leak/unmount verification does not exist.
- **World Anchor Crowd / Right-Edge Clipping (`ExplorationStage.tsx`):**  
  When NPCs (`scene.npcAnchor`), hotspots (`hs.x >= 78`), and puzzle nodes (`scene.puzzleAnchor.x >= 78`) cluster on the right edge of `s1e1:bend`, floating tooltips/badges (`[E] Solve · Analog Signal Receiver` and `PATROL CRUISER HEADLIGHTS`) can overlap near viewport borders unless collision-avoided or clamped inside stage bounds.
- **Single-Room Bottleneck (`s2e3`, `s2e5`, `s3e1`–`s3e5`):**  
  7 of the 15 episodes have only 1 room with 0 exits, compressing 2–3 hotspots + NPC + puzzle node into a single `126%–144%` horizontal corridor.

---

## 7. Backend, Firebase & Dependency Hygiene

1. **Unrequested Firestore Boot Read (`src/firebase.ts:15–29`):**  
   `testConnection()` fires immediately on module load (`getDocFromServer(doc(db, 'test', 'connection'))`). Because `firestore.rules` has a global `allow read, write: if false` catch-all and no `/test/{doc}` rule, every client boot generates a guaranteed denied Firestore network call.
2. **Dependency Placement in `package.json`:**  
   `eslint` (`^10.16.0`), `@firebase/eslint-plugin-security-rules`, `@types/d3-geo`, `@types/express`, `@types/geoip-lite`, `@types/three`, `@types/topojson-client`, `@vitejs/plugin-react`, and `vite` are listed under `"dependencies"` instead of `"devDependencies"`.
3. **Lint Script Blind Spot:**  
   `package.json` maps `"lint": "tsc --noEmit"`. ESLint (`eslint.config.mjs`) only checks `firestore.rules`; **TypeScript/React ESLint rules (`react-hooks/exhaustive-deps`, unused variables, WebGL hook rules) are neither configured nor run in CI**.
4. **In-Memory Express State (`server.ts`):**  
   Telemetry counters, active sessions, and hourly/daily metrics live purely in Node memory (`Map`/`Set`), meaning server restarts reset `/api/owner/stats` (though client Firestore telemetry persists separate events).
5. **Untracked Root Artifacts:**  
   Both `/favicon.ico` and `/public/favicon.ico` exist, and `/dev-dist` is generated locally during PWA dev runs.
