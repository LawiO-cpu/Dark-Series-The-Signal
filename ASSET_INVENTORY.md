# ASSET INVENTORY (`ASSET_INVENTORY.md`)

**Project:** DARK SERIES: SIGNAL 1986  
**Inventory Scope:** Procedural 3D geometries/materials, painterly backdrops, static `.jpg` artwork, 2D vector/SVG generators, Web Audio synthesizers, PWA assets, and reference archives.

---

## 1. Procedural 3D Asset Modules (`src/assets/3d/` — 2,621 lines, ~89 KB)

| Module | Lines | Provided Assets & Capabilities | Current Runtime Consumers |
| :--- | ---: | :--- | :--- |
| `materials/noirMaterials.ts` | 481 | Procedural Canvas PBR textures (`asphalt`, `gravel`, `bark`, `fabric`, `paper`) + `MeshStandardMaterial` palette + `.dispose()` library. | `RiverRoad3DViewport`, `EvidenceThreeViewer` |
| `environments/riverRoadScene3D.ts` | 791 | `bend` & `treeline` terrain heightmaps (`groundHeightAt`), `worldPctTo3D` / `threeDToWorldPct` projection, wet asphalt crown, utility poles, overhead wires, guardrail posts, concrete culvert, chalk strip. | `RiverRoad3DViewport` (`s1e1` only) |
| `characters/characterRig.ts` | 453 | Articulated faceted humanoid low-poly rigs (`investigator`, `voss`, generic archetype) with head/torso/pelvis/arm/forearm/thigh/shin hierarchy + coats/hats/lantern props. | `RiverRoad3DViewport` (`s1e1` only) |
| `animations/locomotionBlender.ts` | 269 | Continuous bone interpolation for `idle`, `walk`, `brisk`, `crouch`, `pickup`, `radio`, `flashlight` + Voss emotes (`watch_check`, `tense`, `guarded`, `shaken`). | `RiverRoad3DViewport` (`s1e1` only) |
| `equipment/investigationEquipment3D.ts` | 479 | Procedural 3D close-up props: `PocketRadio3D` (interactive frequency needle & dial), `DanielBicycle3D` (frame, wheels, glowing dynamo lamp), `ArcadeTokenAndFlyer3D`, `ChalkGuardrailStub3D`. | `RiverRoad3DViewport`, `EvidenceThreeViewer`, `PocketRadioDrawer`, `HotspotInspectionCloseUp` |
| `vegetation/facetedForest.ts` | 148 | Multi-tier faceted low-poly pines, underbrush ferns, rocks, and wind sway vertex offsets. | `riverRoadScene3D.ts` |

**Packaging Defect:** `vite.config.ts` (`copy-unbundled-src-assets`) currently copies `src/assets/3d/**/*.ts` raw into `dist/src/assets/3d/`.

---

## 2. Atmosphere & Shader/Canvas Pipelines (`src/assets/atmosphere/` + `visuals/`)

| Asset / System | Lines | Capabilities | Consumers |
| :--- | ---: | :--- | :--- |
| `src/assets/atmosphere/painterlyBackdrops.ts` | 302 | Canvas-painted 3D sky dome, distant/mid mountain ridges, mist cards, contact shadow blobs + 5 era palettes (`1920`, `1953`, `1986`, `2019`, `2052`). | `riverRoadScene3D.ts` |
| `src/components/visuals/SceneAtmosphere.tsx` | ~520 | 2D HTML5 Canvas particle renderer (rain droplets, dust motes, sparks, ash, CRT vignette, lightning flashes). | `ExplorationStage`, `StoryPanel` |
| `src/components/visuals/AnomalyThreeStage.tsx` | ~400 | Standalone Three.js WebGL shader/particle anomaly visualization (creates its own `WebGLRenderer`). | `LandingAndMeta`, `PerceptionOverlay`, `TemporalDreamOverlay` |
| `src/components/visuals/ThreeSignalGlobe.tsx` | ~220 | Standalone Three.js WebGL 3D world telemetry globe (`topojson-client` + `world-atlas`, own `WebGLRenderer`). | `GlobalRelayMapModal` |

---

## 3. Static Raster Artwork (`src/assets/images/` — 12 files, 1,011 KB)

All 12 `.jpg` assets are verified present on disk and actively referenced by `CharacterPortraits.tsx`, `SceneArt.tsx`, `episodeShareCard.ts`, `psychologicalData.ts`, `signalOsData.ts`, and `ArcadeScreen.tsx`:

| Filename | Size | Usage |
| :--- | ---: | :--- |
| `cover_signal_lowpoly_1796638468982.jpg` | 134 KB | Landing hero cover art, Archive `s2e4` share card & `SceneArt` |
| `scene_river_road_1796638473851.jpg` | 134 KB | S1 E1 cockpit art, share card, psychological echoes, SignalOS feeds |
| `scene_daniels_room_1796638475298.jpg` | 124 KB | S1 E2 & S2 E2 (`keller_study`) cockpit art, share card, SignalOS |
| `scene_forest_tower_1796638481147.jpg` | 163 KB | S1 E3, S1 E4 (`substation`), S3 E1 (`mill_1920`), S3 E2 (`tower_1920`) |
| `scene_orbit_arcade_1796638484470.jpg` | 119 KB | S2 E1 Orbit Arcade banner, share card, SignalOS surveillance tiles |
| `scene_temporal_chamber_1796638485969.jpg` | 155 KB | Shared across `tunnel`, `temporal_door`, `null_room`, `vault_1953`, `bunker_2019`, `origin_chamber` |
| `portrait_daniel_lind_1796639688434.jpg` | 34 KB | Daniel Lind portrait |
| `portrait_maren_keller_1796639691590.jpg` | 29 KB | Maren Keller portrait |
| `portrait_inspector_voss_1796639695584.jpg` | 30 KB | Inspector Voss portrait |
| `portrait_hannah_mercer_1796639696663.jpg` | 32 KB | Hannah Mercer portrait |
| `portrait_emil_vance_1796639700023.jpg` | 31 KB | Emil Vance portrait |
| `portrait_the_operator_1796639700615.jpg` | 31 KB | The Operator portrait |

**Coverage Note:** Only 5 unique environment scene `.jpg` renders serve all 15 episode themes (via CSS filters/crop shifts in `SceneArt.tsx` and `episodeShareCard.ts`).

---

## 4. 2D Vector / Inline SVG Systems

| Module | Lines | Scope | Status |
| :--- | ---: | :--- | :--- |
| `src/components/exploration/Episode25DWorlds.tsx` | 878 | Bespoke multi-layer SVG environments for 14 episodes (`s1e2`–`s3e5`, 21 rooms). | Active for all non-S1E1 exploration rooms. |
| `src/components/exploration/RiverRoadWorld.tsx` | 608 | Bespoke 2.5D SVG version of `s1e1` (`bend`, `treeline`). | Active only as WebGL fallback for `s1e1`. |
| `src/components/exploration/S1E1CinematicOverlays.tsx` | 959 | `HotspotMacroArtwork` inline SVG close-up cards (43 hotspots; `s1e1` upgrades to 3D `EvidenceThreeViewer`). | Active across all 43 hotspots. |
| `src/components/exploration/PlayerCharacter.tsx` | 228 | 2D animated vector Investigator sprite (`walk`, `crouch`, `pickup`, `radio`, `flashlight`). | Active in 2D SVG mode (`s1e2`–`s3e5` & WebGL fallback). |
| `src/components/exploration/NPCCharacter.tsx` | 328 | 2D animated vector NPC sprites (`voss`, `maren`, `daniel`, `hannah`, `emil`, `operator`) + speech bubbles. | Active in 2D SVG mode (only speech bubbles/hints render in Hybrid 3D). |
| `src/components/visuals/SceneArt.tsx` | 1,703 | Combined `.jpg` + procedural low-poly SVG overlays (`CoverArt`, `EndingArt`, `SceneArt`). | Active in `cockpit`, `feed`, and Landing/Ending screens. |

---

## 5. PWA, SEO & Public Static Files (`public/` — ~3.0 MB total)

| Path | Size | Role | Audit Finding |
| :--- | ---: | :--- | :--- |
| `public/favicon.ico` *(also `/favicon.ico`)* | **909 KB** | Browser tab icon | **Severely oversized** (should be `<= 32 KB` or replaced cleanly alongside `/icon.svg`). Duplicate file at repo root `/favicon.ico`. |
| `public/og-card.png` | 340 KB | OpenGraph & Twitter `summary_large_image` card | Referenced in `index.html` & Workbox `includeAssets`. |
| `public/pwa-512x512.png` | 102 KB | PWA install icon (`512x512`, `any`) | Verified present. |
| `public/pwa-maskable-512x512.png` | 79 KB | PWA maskable icon (`512x512`, `maskable`) | Verified present. |
| `public/pwa-192x192.png` | 21 KB | PWA launcher icon (`192x192`, `any`) | Verified present. |
| `public/apple-touch-icon.png` | 19 KB | iOS Safari home screen icon | Verified present. |
| `public/icon.svg` | 1.8 KB | Vector favicon & SVG badge | Verified present. |
| `public/assets/aistudio/` *(8 files)* | **1.6 MB** | Reference screenshots (`WhatsApp_Image_*.jpeg`, `.png`, `index_38b0e6dd.html`). | Excluded from `dist/` via `vite.config.ts` `closeBundle`, but increases repository/dev size unnecessarily. |

---

## 6. Audio Assets (`src/audio/soundEngine.ts` — 1,894 lines)

- **100% Procedural Web Audio API Synthesis:** Zero external `.mp3`/`.ogg`/`.wav` audio files are stored or fetched.
- **Capabilities:** Era-tuned ambient beds (cold rain drizzle, wind through pines, 60 Hz hum, underground resonance), bicycle dynamo metallic clicks, proximity spatial audio (`spatialAudioEngine.ts`), FM static/carrier sweep, cassette tape deck transport & reverse audio, UI cues, thunder strikes, and Web Speech API optional dialogue voice broadcasts (`voiceBroadcasts`).
- **Benefit:** Zero audio download latency and full offline reliability.  
- **Commercial Limitation:** Synthesized voices/FOLEY lack bespoke recorded stems or acoustic IR convolution reverb presets unless layered in later phases.
