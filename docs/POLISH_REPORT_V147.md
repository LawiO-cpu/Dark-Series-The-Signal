# Before-and-After Polish Report — v1.47.0 *The Invisible Details*

This report records the concrete visual, mechanical, animation, and UX polish changes applied across **DARK SERIES: SIGNAL 1986** without altering canonical chronology, puzzle rules, or save structure.

## 1. Homepage 3-Round Teaser — Aligned to In-Game *SIGNAL RUNNER*
- **Before:** The homepage preview (`SignalRunTeaserModal.tsx`) used a 3-lane vertical dodge mini-game that did not reflect the actual in-game `SIGNAL RUNNER` cabinet mechanics.
- **After:** Rebuilt to match **Cabinet 01 (`SIGNAL RUNNER`)** directly:
  - **Jump over temporal fractures & road barriers** with `0.10s` coyote time, `0.12s` jump buffering, squash-and-stretch landing, and mid-air **fast-fall slam** (`Down / S`).
  - **Duck / slide beneath overhead static arcs** framed by roadside utility poles with crackling dual filaments and clear `DUCK` readability markers.
  - **Grab amber 86.6 fragments** (floating crystalline diamonds with wet-asphalt reflections) to grow your **combo (`x1` → `x8`)**, scaling the live oscilloscope horizon rail and switching scarf color from amber to cyan at `x4+`.
  - Full Low-Poly Temporal Noir parallax atmosphere (stormy sky, mist-ringed moon, 86.6 FM radio tower beacon & broadcast waves, dual pine silhouettes, sodium lamps with wet reflections, rainfall, foreground guardrail posts).
  - Supports Keyboard (`W / Up / Space`, `S / Down`), **Gamepad API** (`A` jump, `Down` duck, `B` close), and responsive touch buttons.
  - Homepage teaser card copy updated to match the exact mechanics.

## 2. Environmental Micro-Interactions (`livingWorld3D.ts`)
- **Before:** `livingWorld3D.ts` covered swaying wires, distant highway vehicles, curtains, and static storytelling props, but lacked reusable rain-ripple, interior dust drift, and analog machinery dial primitives.
- **After:** Added three `reducedMotion`-safe, disposable-tracked builders:
  - `buildPuddleRipple3D` (plus pure `computePuddleRippleState`) — concentric wet-asphalt rain ripples.
  - `buildAmbientDustDrift3D` — restrained drifting interior dust motes for lamp cones.
  - `buildAnimatedMachineryDial3D` — subtle oscillating analog relay needle for substation/archive hardware.

## 3. Character Polish & Grounding (`locomotionBlender.ts`, `Temporal3DViewport.tsx`)
- **Before:** Uniform `lambda = 12` damping across root, torso, limbs, and head caused turns and stops to feel slightly mechanical.
- **After:**
  - Tuned independent damping rates (`lambdaBody = 12`, `lambdaHead = 8.5` for natural neck inertia, `lambdaLimbs = 13`, and softer scarf lag at `8.2 / 6.8`).
  - Added pure `computeContactShadowScale(pose)` and `computeStopSettleOffset(prevSpeed, currentSpeed, reducedMotion)`.
  - Wired `computeStopSettleOffset` into `Temporal3DViewport.tsx` so halting from a walk or brisk pace produces a subtle weighted pitch and pelvis settle dip.

## 4. Gameplay Feedback & Anti-Overlap Polish (`src/App.tsx`, `src/index.css`)
- **Before:** A transient feedback `toast` and an `AchievementUnlockToast` banner could render simultaneously in the same bottom area and overlap visually.
- **After:**
  - Suppressed `toast` rendering while `activeAchievementDef` is active so notifications never collide.
  - Added semantic left-border accent coding (Amber = Clues/Evidence, Teal = Signal/Field Tools, Green = Solved/Confirmed, Rust = Anomaly/Paradox) and a restrained `toast-settle-in` entrance curve covered by the consolidated `@media (prefers-reduced-motion: reduce)` rule.

## 5. Main Menu & Credits (`LandingAndMeta.tsx`, `CreditsModal.tsx`)
- **Before:** Static cover artwork frame on the title screen and no dedicated Credits modal accessible from the menu or ending screen.
- **After:**
  - Added subtle `28s` Ken Burns atmospheric drift (`title-living-drift`) on the hero cover art (automatically disabled when `prefers-reduced-motion` is enabled).
  - Created an honest **`CreditsModal`** documenting the real creator (`Lawi Osino Odera`), `© 2026` copyright, and actual open-source technology & licensing stack (Three.js, Web Audio procedural synthesis, React, TypeScript, Vite, Tailwind CSS, Lucide Icons, Firebase). No fabricated studio staff or third-party affiliations.
  - Wired Credits access directly from both the Title Screen and Ending Screen.

## 6. Ending Presentation — All 6 Canonical Endings
- **Before:** All six endings shared the same generic vignette gradient and lacked distinct geometric temporal emblems.
- **After:** Added `ENDING_CINEMATOGRAPHY` with unique color grading, vignette gradient, accent hue, motto, and original SVG geometric emblem for each canonical ending (`end_quiet_band`, `end_eternal_866`, `end_mercy_crossing`, `end_open_fracture`, `end_unwitnessed`, `end_true_origin`). Preserved all canonical conclusions, reactive epilogues, decision audit, and Second Cycle (NG+) transition.

## 7. Episode & UI Review Notes (Honest Remaining Items)
- All 15 episodes (S1 E1–S3 E5) and 23 rooms passed structural, anchor, portal, hotspot, and coordinate integrity checks in `scripts/verify-game.ts`.
- Oversized legacy UI modules (`StoryPanel.tsx`, `PuzzleWorkbench.tsx`, `App.tsx`, `arcadeEngines.ts`) remain queued for gradual decomposition per `docs/ARCHITECTURE.md`.
- Physical device verification (mobile GPU frame times, live Web Audio balance on phone speakers, and hardware gamepad latency) cannot be executed inside the headless Linux build environment and remains recommended before commercial launch.
- Existing `docs/OPERATION_STABILITY.md` pre-launch checklist items (Firebase App Check for write-only telemetry/beacon rules, Press Kit developer placeholders, production CSP headers) remain open.
