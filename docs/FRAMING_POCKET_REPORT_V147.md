# Framing & Pocket Blackwood — v1.47.1 / v1.47.2 Engineering Report

**Date:** 2026-12-18  
**Release:** `v1.47.2` (`APP_VERSION` synced with `package.json`)  
**Scope:** Cinematic framing, pointer/projection bug fixes, character silhouette refinement, device-aware layout detection, and Touch Controls 2.0.

---

## 1. Key Fixes & Refinements

### v1.47.1 — Framing Blackwood
- **Unified Adaptive Camera Profiles (`src/logic/cameraDirectorProfiles.ts`):** Pure Node-safe module adjusting FOV, camera distance, elevation, look-at offset, horizontal pan scale, and fog scale across viewport geometries and gameplay modes (`dialogue`, `evidence_inspection`, `photo_mode`).
- **Off-Screen Projection Fix (`Temporal3DViewport.tsx` + `classifyProjectedNdc`):** Previously, `projectToViewportPct` clamped off-screen markers to screen edges (`[4..96]` / `[8..92]`). Projected anchors now return `{ xPct, yPct, visible, offscreenEdge }`, allowing `ExplorationStage.tsx` to hide off-screen or behind-camera puzzle, prop, and hotspot overlays instead of pinning them inaccurately to viewport borders.
- **Competing 2D/3D Pointer Fix Across All 15 Episodes (`ExplorationStage.tsx`):** Previously, background clicks only skipped the 2D handler for `isS1E1 && webGlActive`, leaving S1 E2–S3 E5 with competing 2D navigation alongside WebGL raycasting. Both `handleStagePointerMove` and `handleStageBackgroundClick` now bail immediately on `if (webGlActive) return;`.
- **Character Silhouette Craft (`characterRig.ts`):** Widened grounded `contactShadow` (`1.04 × 0.52`), added `bootCuff` + tapered `boot` + `toeCap`, and added wrist `cuff` with shaped `hand` and angled `thumb`.
- **Lighting & Atmospheric Readability (`Temporal3DViewport.tsx`):** Tuned `toneMappingExposure = 1.14`, `ambientLight = 0.42`, `hemiLight = 0.72` (forest-green ground bounce `0x1b2b28`), `moonDirLight = 1.48`, `environmentIntensity = 0.72`, and calibrated fog density (`0.032 / 0.041` scaled per profile).

### v1.47.2 — Pocket Blackwood
- **Device Profile Detection (`src/hooks/useDeviceProfile.ts`):** Evaluates `window.visualViewport`, `innerWidth`/`innerHeight`, orientation, `matchMedia('(pointer: coarse)')`, `navigator.maxTouchPoints`, and short-height detection (`height <= 500`). Keeps `showTouchControls` enabled on phone landscape rather than hiding touch controls above narrow width thresholds.
- **Touch Controls 2.0 (`src/components/exploration/TouchControls.tsx`):** Rebuilt with a 96×96 virtual joystick and 44×44 thumb puck, `setPointerCapture`, multi-touch pointer isolation (`activePointerIdRef`), `0.18` radial deadzone & sensitivity scaling, optional left/right-handed flip toggle, safe-area inset contextual Interact button (`>= 48px`), and guaranteed release on `pointerup`, `pointercancel`, `lostpointercapture`, `blur`, `visibilitychange`, `orientationchange`, `resize`, and `disabled` state.
- **Expandable Objective Readout (`ExplorationHUD.tsx`):** Converted the `OBJECTIVE:` line into an accessible toggle button (`aria-expanded`) so longer investigation hints can be read in full on narrow screens.

---

## 2. Adaptive Viewport Matrix (Verified via Pure Logic Unit Checks)

| Viewport | Device Class | Expected Camera Profile | FOV Adj | Z-Dist Mult | Fog Scale | Touch Controls |
| --- | --- | --- | --- | --- | --- | --- |
| `320×568` | Small Phone Portrait | `mobile_portrait` | `+16` (cap `56`) | `1.38×` | `0.82×` | Enabled |
| `360×640` | Phone Portrait | `mobile_portrait` | `+16` (cap `56`) | `1.38×` | `0.82×` | Enabled |
| `390×844` | Phone Portrait | `mobile_portrait` | `+16` (cap `56`) | `1.38×` | `0.82×` | Enabled |
| `430×932` | Large Phone Portrait | `mobile_portrait` | `+16` (cap `56`) | `1.38×` | `0.82×` | Enabled |
| `844×390` | Phone Landscape | `mobile_landscape` | `+5` | `1.04×` | `0.88×` | Enabled |
| `932×430` | Large Phone Landscape | `mobile_landscape` | `+5` | `1.04×` | `0.88×` | Enabled |
| `768×1024` | Tablet Portrait | `tablet_portrait` | `+10` | `1.24×` | `0.86×` | Enabled |
| `1024×768` | Tablet Landscape (Touch) | `tablet_landscape` | `+2.5` | `1.06×` | `0.92×` | Enabled |
| `1440×900` | Desktop Widescreen | `desktop_widescreen` | `0` | `1.00×` | `1.00×` | Hidden |
| `2560×1080` | Desktop Ultrawide | `desktop_ultrawide` | `-2.5` (min `28`) | `0.96×` | `0.96×` | Hidden |

Layered gameplay overrides:
- `dialogue`: tightens framing smoothly while retaining both speakers in portrait viewports.
- `evidence_inspection`: pulls in (`0.78×`, min `6.2`) and clears fog (`0.86×`).
- `photo_mode`: clears fog slightly (`0.92×`) without distorting user composition.

---

## 3. Honest Verification Scope & Remaining Items

- **Automated Verification Executed:** `tsc --noEmit` (`npm run lint`), `vite build`, and `npm test` (50 Node-level integrity and pure-logic suites including Suite 50 for `v1.47.1` & `v1.47.2`).
- **Environment Limitation (Not Tested Here):** This headless Linux build container cannot capture live GPU WebGL gameplay screenshots across physical phones/tablets (`320×568`–`1024×768`), measure real-world device FPS/thermal throttling, or test physical multi-touch/gamepad hardware. Perform hands-on device checks before public release.
- **Deferred Architecture Items:** Tracked in `docs/ARCHITECTURE.md` and `docs/OPERATION_STABILITY.md` (legacy oversized components queued for incremental splitting).
