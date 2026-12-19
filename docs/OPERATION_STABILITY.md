# Operation Stability Report (`v1.46.3` / `v1.46.4` / `v1.46.5`)

> **Honest reporting note:** Measurements below reflect actual files in this repository and the real Vite production build inside this Linux container (no GPU browser profiler or physical mobile device was connected during this pass). Do not treat these as universal device guarantees.

## 1. Measured Bundle Breakdown (`dist/assets`)

Measured directly from the Vite production build (`npm run build`):

| Asset / Chunk | Size on Disk | Notes |
| --- | ---: | --- |
| `feature-visuals-*.js` | 1.7 MB | Largest JS chunk — candidate for splitting Three.js scenes by episode/season |
| `vendor-firebase-*.js` | 1.4 MB | Firebase Auth + Firestore SDK (lazy-split cleanly) |
| `StoryPanel-*.js` | 811 KB | Oversized narrative container (tracked in `docs/ARCHITECTURE.md`) |
| `vendor-react-*.js` | 534 KB | React 19 + React DOM |
| `feature-arcade-*.js` | 446 KB | Orbit Arcade engines |
| `data-world-*.js` | 429 KB | Lore, links, achievements, world graph |
| `index-*.js` | 392 KB | App shell & reducer |
| `index-*.css` | 320 KB | Tailwind CSS + design tokens |
| `SignalOsDesktop-*.js` | 304 KB | Lazy-loaded SignalOS desktop |
| `key_art_*.jpg` (4 files) | ~2.8 MB | **Excluded from Workbox offline precache in v1.46.4** |

### Performance Targets (Reference Goals — Not Universal Guarantees)
- **Desktop Reference:** 60 FPS steady in `Balanced` / `Cinematic` presets (1440p or 1080p, dedicated/modern integrated GPU).
- **Lower-Performance Mobile Reference:** Stable 30 FPS in `Performance` preset (`antialias: false`, shadows disabled, DPR capped to `1.0`).
- **Graphics Preset Guarantees:** `Performance`, `Balanced`, and `Cinematic` alter rendering fidelity only (never clues, hotspot coordinates, or puzzle solutions).

## 2. Save Recovery, Cloud Sync & Offline Audit (`v1.46.3`)

### Verified Safeguards
- **Separate schema versioning:** `SAVE_SCHEMA_VERSION = 2` (in `src/config/appRelease.ts`) decoupled from `APP_VERSION = '1.46.5'`.
- **Corruption & future-schema guard:** `src/logic/saveIntegrity.ts` adds FNV-1a checksums (`computeSaveChecksum`), non-destructive inspection (`validateAndInspectSave`), and storage error classification (`classifyStorageError`). Incompatible future saves are flagged — never silently deleted.
- **Conflict resolution bug fixed:** `src/state/cloudSave.ts` previously defaulted missing server timestamps to `Date.now()`. Fixed to `0`, and paired with `resolveSaveConflict(local, cloud)` so stale/undated cloud saves cannot overwrite newer local progress.
- **Compact cloud payload disclosure:** Local episode `checkpoints` stay local-only (`checkpointsLocalOnly: true`) to respect the Firestore `300 KB` security rule ceiling and write cost.
- **PWA / Service Worker:** `vite.config.ts` now enforces `NetworkOnly` on Firebase Auth / Firestore endpoints and excludes dev-only `key_art_*` and `DeveloperMediaStudioModal` from offline precache.

## 3. Defensive Security Assessment (`v1.46.5`)

### Reviewed `firestore.rules`
- **Global default deny:** `match /{document=**} { allow read, write: if false; }` — strong baseline.
- **`user_saves/{userId}`:** Requires verified email (`email_verified == true`), strict path-to-UID match (`userId == request.auth.uid`), `hasOnly(...)` field allowlist, `300 KB` ceiling, `updatedAt == request.time`, and `allow list: if false`.
- **Admin access (`owner_settings`, `telemetry_events`, `admins`):** Gated by `isAdmin()` / `isOwnerEmail()`.
- **Known risk / blocker:** `telemetry_events` and `world_signals` allow unauthenticated `create` (schema-validated and server-timestamped). Before high-traffic public launch, enable **Firebase App Check** or a rate-limited server proxy to mitigate telemetry spam / Firestore write-cost abuse.
- **Dev-only studio isolation:** `DeveloperMediaStudioModal` is strictly gated behind `import.meta.env.DEV`.
- **No fabricated compliance claim:** Complete penetration testing, legal privacy review (GDPR/CCPA), and production CSP header enforcement on the hosting CDN remain pre-launch tasks.

## 4. Accessibility Verification Summary

- **Keyboard-only play:** Full shortcuts (`?`, `C`/`J`, `M`, `R`, `N`, `Escape`, Arrow/WASD movement, `Space` in Signal Run teaser).
- **Controller support:** `src/hooks/useGamepad.ts` supports standard Xbox/PlayStation/Switch Gamepad API mapping with radial deadzone, sensitivity, disconnect handling, and automatic input-mode prompts.
- **Visual & reading:** `Atkinson Hyperlegible` font toggle, 4 text-size tiers, high-visibility contrast theme, puzzle contrast mode, and single consolidated `prefers-reduced-motion: reduce` rule.
- **Audio & timing:** Cassette and transmission text transcripts; untimed core dialogue choices; Signal Run teaser includes mute toggle and instant skip-to-S1E1 button.

## 5. Remaining Release Blockers (Before Public Launch)

1. Fill in `[DEVELOPER: ...]` Press Kit placeholders (`src/data/brandKitData.ts`) with real studio name, release window, pricing, and press email.
2. Enable **Firebase App Check** / rate limiting for public write-only collections (`telemetry_events`, `world_signals`).
3. Run live Playwright/browser WebGL smoke tests on actual desktop, iOS Safari, and Android Chrome devices (plus real physical controller verification).
4. Split `feature-visuals` (1.7 MB), `arcadeEngines.ts`, `StoryPanel.tsx`, and `App.tsx` incrementally to shrink initial JS download.
5. Configure strict HTTP CSP headers on the production host.
