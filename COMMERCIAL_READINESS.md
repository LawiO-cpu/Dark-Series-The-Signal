# COMMERCIAL READINESS REPORT (`COMMERCIAL_READINESS.md`)

**Project:** DARK SERIES: SIGNAL 1986  
**Target Standard:** Commercial Indie Narrative Adventure Release (Web / Desktop Wrapper / Mobile PWA)  
**Current Readiness Verdict:** **NO-GO FOR COMMERCIAL SHIP** *(Strong narrative & gameplay core; requires multi-episode 3D migration, bundle/asset cleanup, WebGL governance, and headless browser E2E verification).*

---

## 1. Readiness Scorecard by Pillar

| Commercial Pillar | Status | Readiness | Key Evidence & Blockers |
| :--- | :--- | :---: | :--- |
| **Narrative, Lore & Progression Integrity** | **Ready** | 95% | 15 episodes, 6 endings, 43 hotspots, Character Intelligence, SignalOS 2.0, Second Cycle, and 9 Arcade cabinets are coherent and verified by 38 automated suites. |
| **Visual Consistency Across Full Campaign** | **Blocker** | 25% | Only **2 of 23 rooms (`s1e1`)** use the Low-Poly 3D Hybrid pipeline (`RiverRoad3DViewport` + `EvidenceThreeViewer`); **21 of 23 rooms (`s1e2`–`s3e5`)** still drop into 2D vector SVG (`Episode25DWorlds`) + static SVG macro cards. A commercial player experiences an abrupt aesthetic cliff at Episode 2. |
| **Automated UI / Browser Verification** | **Blocker** | 15% | `npm test` runs Node logic only (`tsx`). Zero Playwright/Chromium E2E tests exist for WebGL mount, click-to-walk, dialogue bubbles, responsive viewports, mobile touch controls, or Share PNG export. |
| **Bundle Performance & Packaging Hygiene** | **Needs Work** | 50% | `feature-visuals` chunk hits **`809.28 kB`** (`> 650 kB` warning). `vite.config.ts` leaks raw `.ts` modules into `dist/src/assets/3d/`. `favicon.ico` is **909 KB**. Total PWA precache is **7.06 MB**. |
| **WebGL Stability & Mobile Frame Budget** | **Needs Work** | 55% | Four separate `WebGLRenderer` instances (`RiverRoad3DViewport`, `EvidenceThreeViewer`, `AnomalyThreeStage`, `ThreeSignalGlobe`) risk hitting browser WebGL context limits when stacked, and `backdrop-blur` appears in 19 files over active canvases. |
| **Offline & Desktop Portability** | **Partial** | 65% | Workbox Service Worker caches app shells & images well, and audio is 100% procedural; however, **Google Fonts (`index.html:55`)** still depend on external CDN requests on cold boot. |
| **Input, Gamepad & Accessibility Polish** | **Partial** | 70% | Strong accessibility settings (`highVisibility`, `reducedMotion`, `dyslexiaFont`, 4 text sizes, captions, puzzle assist). Missing full gamepad support (`Gamepad API`), focus-trap guarantees across all custom modals, and strict ESLint React hooks enforcement. |
| **Code Maintainability & Team Velocity** | **Needs Work** | 40% | Top 4 files (`arcadeEngines.ts`, `StoryPanel.tsx`, `App.tsx`, `PuzzleWorkbench.tsx`) total **20,362 lines**, slowing refactoring and increasing regression risk. |

---

## 2. Hard Launch Blockers (Must Resolve Before Store/Public Launch)

1. **Aesthetic Cliff Between `s1e1` and `s1e2`–`s3e5`:**  
   Commercial players expect consistent art direction across all 3 seasons. Migrating all 23 rooms onto unified Low-Poly 3D environment kits + shared 3D character rigs is mandatory before marketing screenshots or commercial trailers showcase multi-season gameplay.
2. **Production Build `dist/src/assets/*.ts` Source Leak & `909 KB` Favicon:**  
   `copy-unbundled-src-assets` in `vite.config.ts` currently ships raw TypeScript source files inside `dist/src/assets/` and ships a near-megabyte favicon (`909 KB`).
3. **Zero End-to-End Browser Verification:**  
   Unit tests do not catch WebGL shader compilation errors, DOM pointer blocking (`pointer-events`), right-edge tooltip clipping (`Image` reports from Phase 0 inspection), soft-lock states in `StoryPanel`, or IndexedDB/Service Worker regressions.
4. **Google Fonts External Dependency for Offline / Steam / itch.io Builds:**  
   Self-hosting `.woff2` files for `IBM Plex Mono`, `DM Sans`, `Cormorant Garamond`, and `Atkinson Hyperlegible` is required so offline PWA launches and Electron/Tauri desktop wrappers never lose typography.

---

## 3. Recommended Target Platform Strategy

- **Primary Launch Target:** **PWA + Desktop Web Wrapper (Tauri or Electron)** for itch.io / Steam, using the Express backend solely as an optional telemetry service (never required for single-player offline campaign play).
- **Save & Cloud Posture:** Local-first (`localStorage` + IndexedDB vault + JSON/Base64 file export) works 100% offline. Firebase Auth + Firestore `user_saves` should remain optional cloud sync—and `src/firebase.ts` must remove its unconditional `testConnection()` boot read so offline/unauthenticated players see zero console permission errors.
