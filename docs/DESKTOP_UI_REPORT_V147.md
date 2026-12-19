# Desktop Cinematic & Interface Refinement — v1.47.3 / v1.47.4 Engineering Report

**Date:** 2026-12-18  
**Release:** `v1.47.4` (`APP_VERSION` synced with `package.json`)  
**Scope:** Widescreen/fullscreen desktop shell, minimal scalable HUD, rebindable controls, unified Gamepad API integration, consolidated design tokens, and cross-system interface audit.

---

## 1. Summary of Changes

### v1.47.3 — Desktop Cinematic Edition
- **Desktop Viewport Shell Profiles (`src/logic/desktopInput.ts`):** Pure helpers sizing HUD bounds, recommended HUD scale, and side-panel widths across `1366×768` laptops, `1920×1080` FHD, `2560×1440` QHD, `3840×2160` 4K, and `3440×1440` ultrawide displays without stretched scenes.
- **Browser Fullscreen & Safe Exit (`ExplorationStage.tsx` + `ExplorationHUD.tsx`):** Added Fullscreen toggle (`Maximize2`/`Minimize2`) synced via `fullscreenchange`, safely resetting UI state when exiting via `Esc` or browser chrome.
- **Minimal HUD, HUD Scale & Immersive Mode (`ExplorationHUD.tsx`, `index.css`):** Added clickable Pause control, `data-hud-chrome="true"` scaling via `--hud-scale` (`85%`–`125%`), and `immersiveHud` mode gently dimming idle bars while restoring full opacity on hover or keyboard focus.
- **Rebindable Keyboard Controls (`desktopInput.ts`, `Overlays.tsx`, `ExplorationStage.tsx`):** Added live key-capture rebinding for movement (`moveUp`, `moveDown`, `moveLeft`, `moveRight`), `interact`, `flashlight`, and `radio` with Arrow/Space safety fallbacks and `Reset Defaults`. Editable targets (`input`, `textarea`, `select`, `contentEditable`) and modal overlays remain safely shielded.
- **Single Unified Gamepad Hook (`src/hooks/useGamepad.ts`):** Extended the existing hook (no duplicate created) with `select`, `triggerLeft`, `triggerRight`, custom `buttonMap` support, `onDisconnect` callback, and a `connectedRef`-guarded RAF loop. Wired into:
  - `ExplorationStage.tsx` (left-stick movement, right-stick flashlight/look aiming, interact, lamp, radio, pulse, SLR shutter, journal, pause, disconnect toast).
  - `ArcadeScreen.tsx` (left-stick navigation, confirm action, pause/resume, back across Orbit Arcade cabinets).
  - `SignalRunTeaserModal.tsx` (existing teaser integration preserved).
  - `Overlays.tsx` (live controller status, Dead Zone & Sensitivity sliders).

### v1.47.4 — Interface Refinement
- **Shared Design Tokens (`src/index.css`):** Consolidated `--hud-scale`, `--space-panel-*`, `--btn-h-*`, `--panel-max-desktop`/`--panel-max-wide`, and `--motion-*` easing variables alongside existing `--reading-scale` and `--z-*` layering tokens.
- **Typography & High-Visibility Floor:** Lifted sub-11px gameplay labels (`9px`/`10px` → `0.72rem`) when `highVisibility` is active; preserved narrative reading scales (`compact`–`xlarge`) and Atkinson Hyperlegible dyslexia mode.
- **Audited Core Surfaces:**
  - **Overlays:** `useFocusTrap` restores previous focus on close and guards `Tab`/`Escape` stacking.
  - **SignalOS (`SignalOsDesktop.tsx`):** Desktop floating/resizable windows retained; mobile (`isCompact`) uses full-screen maximized app workspace without requiring drag/resize gestures.
  - **Caseboard (`CasebookPanels.tsx`):** Retains interactive web plus structured list-based `cards` alternative.
  - **Puzzle Workbench (`PuzzleWorkbench.tsx`):** Retains responsive `aspect-[16/8.6]` diagram sizing with `pointercancel`/`blur` safety and all original difficulty/validation logic.
  - **Orbit Arcade (`ArcadeScreen.tsx`):** Connected to unified gamepad hook alongside keyboard & touch support across all cabinets.

---

## 2. Desktop Shell Profile Matrix (Verified via Unit Tests)

| Display | Profile ID | Max HUD Width | Recommended Scale | Side Panel Width |
| --- | --- | --- | --- | --- |
| `1366×768` | `laptop_compact` | `1320px` | `0.94×` | `340px` |
| `1920×1080` | `desktop_fhd` | `1840px` | `1.00×` | `380px` |
| `2560×1440` | `desktop_qhd` | `2120px` | `1.05×` | `420px` |
| `3840×2160` | `desktop_4k` | `2680px` | `1.15×` | `460px` |
| `3440×1440` | `desktop_ultrawide` | `2240px` | `1.00×` | `420px` |

---

## 3. Honest Verification Limits

- **Executed in this container:** `tsc --noEmit` (`npm run lint`), `vite build`, and `npm test` (51 Node-level integrity & logic suites including Suite 51 for `v1.47.3` & `v1.47.4`).
- **Not tested in this headless Linux environment:** Live multi-monitor / 4K / ultrawide GPU screenshots, physical Xbox/PlayStation/Switch Pro controller plug/unplug hardware testing, browser fullscreen behavior across Safari/Firefox/Chrome on real OS windows, and mobile visual screenshot captures. Perform a brief hands-on desktop + controller + phone pass before shipping publicly.
- **Ongoing Refactor Backlog:** Oversized legacy files (`StoryPanel.tsx`, `ExplorationStage.tsx`, `CasebookPanels.tsx`, `ArcadeScreen.tsx`, `SignalOsDesktop.tsx`) remain tracked in `docs/ARCHITECTURE.md`.
