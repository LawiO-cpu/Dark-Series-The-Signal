import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type { GraphicsPreset, YearKey } from '../../types/game';
import type { RealtimeMenuThemeSpec } from './BlackwoodRealtime3D';
import keyArtLandscape from '../../assets/images/key_art_landscape_1797657941973.jpg';
import keyArtPortrait from '../../assets/images/key_art_portrait_1797657943182.jpg';
import menuHeroS1Desktop from '../../assets/images/menu_hero_s1_desktop.webp';
import menuHeroS1Portrait from '../../assets/images/menu_hero_s1_portrait.webp';
import menuHeroS2Desktop from '../../assets/images/menu_hero_s2_desktop.webp';
import menuHeroS3Desktop from '../../assets/images/menu_hero_s3_desktop.webp';
import menuHeroCycle2Desktop from '../../assets/images/menu_hero_cycle2_desktop.webp';
import { DiegeticOutpostBezelOverlay } from '../menu/DiegeticOutpostLayer';
import { MENU_COMPOSITION_MANIFEST } from '../../data/menuCompositionManifest';

// Lazy-loaded ONLY when player selects Cinematic real-time 3D mode (saves ~684 KB vendor-three parse on default Balanced/Performance!)
const BlackwoodRealtime3D = lazy(() =>
  import('./BlackwoodRealtime3D').then((m) => ({ default: m.BlackwoodRealtime3D }))
);

export type MenuEnvironmentTheme = 's1' | 's2' | 's3' | 'cycle2';
export type MenuThemePreference = 'auto' | 'classic' | 'original' | 's2' | 's3' | 'cycle2';

export interface MenuThemeSpec extends RealtimeMenuThemeSpec {
  label: string;
  era: YearKey;
  desktopArt: string;
  portraitArt: string;
  objectPositionDesktop: string;
  objectPositionPortrait: string;
  /** Exact beacon spire position (%) so subtle pulsing glow lands precisely on the tower light. */
  beaconDesktop: { x: number; y: number };
  beaconPortrait: { x: number; y: number };
  fogTintCss: string;
  beaconGlowCss: string;
  ringColorCss: string;
  /** Applies a soft extra left-edge fade when needed to guarantee zero transition seams. */
  seamlessLeftFeather: boolean;
}

/** Pure progress-to-theme resolver (spoiler-safe dynamic main menu environment). */
export function resolveMenuEnvironmentTheme(
  highestEpisodeIndex: number,
  cycleCount = 1,
  preference: MenuThemePreference = 'auto'
): MenuEnvironmentTheme {
  if (preference === 'classic' || preference === 'original') return 's1';
  if (preference === 'cycle2' && cycleCount >= 2) return 'cycle2';
  if (preference === 's3' && highestEpisodeIndex >= 10) return 's3';
  if (preference === 's2' && highestEpisodeIndex >= 5) return 's2';
  if (cycleCount >= 2) return 'cycle2';
  if (highestEpisodeIndex >= 10) return 's3';
  if (highestEpisodeIndex >= 5) return 's2';
  return 's1';
}

export const MENU_THEME_SPECS: Record<MenuEnvironmentTheme, MenuThemeSpec> = {
  s1: {
    id: 's1',
    label: 'River Road · November 1986',
    era: 1986,
    desktopArt: menuHeroS1Desktop,
    portraitArt: menuHeroS1Portrait,
    objectPositionDesktop: '90% 52%',
    objectPositionPortrait: '50% 45%',
    beaconDesktop: { x: 49.7, y: 18.0 },
    beaconPortrait: { x: 81.4, y: 16.0 },
    fogTintCss: 'rgba(130, 186, 208, 0.16)',
    beaconGlowCss: 'rgba(248, 168, 96, 0.85)',
    ringColorCss: 'rgba(118, 214, 210, 0.5)',
    seamlessLeftFeather: false,
    skyZenith: 0x071324,
    skyMid: 0x162b42,
    skyHorizon: 0x2f5169,
    moonScatterHex: 0x9fc9df,
    fogHex: 0x1d3448,
    fogDensity: 0.025,
    groundHex: 0x0d1a21,
    keyHex: 0xb7d6ed,
    hemiSkyHex: 0x5c85a6,
    hemiGroundHex: 0x1a262c,
    secondaryHex: 0x70c7c4,
    accentHex: 0xf2c273,
    beaconHex: 0xef6c5b,
    anomalyHex: 0x76d6d2,
    exposure: 1.24,
    showIndustrial: false,
    showMonoliths: false,
    showTriangleMotif: false,
    showValleyRings: true,
  },
  s2: {
    id: 's2',
    label: 'Substation Corridor · Loop Drift',
    era: 1986,
    desktopArt: menuHeroS2Desktop,
    portraitArt: menuHeroS1Portrait,
    objectPositionDesktop: '90% 52%',
    objectPositionPortrait: '50% 45%',
    beaconDesktop: { x: 42.8, y: 9.0 },
    beaconPortrait: { x: 81.4, y: 16.0 },
    fogTintCss: 'rgba(182, 166, 132, 0.14)',
    beaconGlowCss: 'rgba(244, 174, 84, 0.82)',
    ringColorCss: 'rgba(242, 181, 99, 0.45)',
    seamlessLeftFeather: false,
    skyZenith: 0x0c1320,
    skyMid: 0x1f2836,
    skyHorizon: 0x423a32,
    moonScatterHex: 0xd9be98,
    fogHex: 0x262932,
    fogDensity: 0.027,
    groundHex: 0x13171d,
    keyHex: 0xe3ca9f,
    hemiSkyHex: 0x7e7970,
    hemiGroundHex: 0x1f1e1b,
    secondaryHex: 0x5ce1d4,
    accentHex: 0xf2b563,
    beaconHex: 0xf2934b,
    anomalyHex: 0xf2b563,
    exposure: 1.2,
    showIndustrial: true,
    showMonoliths: false,
    showTriangleMotif: false,
    showValleyRings: true,
  },
  s3: {
    id: 's3',
    label: 'Origin Horizon · Temporal Fault',
    era: 2019,
    desktopArt: menuHeroS3Desktop,
    portraitArt: menuHeroS1Portrait,
    objectPositionDesktop: '90% 50%',
    objectPositionPortrait: '50% 45%',
    beaconDesktop: { x: 50.1, y: 30.2 },
    beaconPortrait: { x: 81.4, y: 16.0 },
    fogTintCss: 'rgba(122, 224, 214, 0.16)',
    beaconGlowCss: 'rgba(247, 207, 128, 0.88)',
    ringColorCss: 'rgba(122, 230, 219, 0.5)',
    seamlessLeftFeather: false,
    skyZenith: 0x050e1a,
    skyMid: 0x112b3a,
    skyHorizon: 0x255661,
    moonScatterHex: 0x8adbd8,
    fogHex: 0x17343e,
    fogDensity: 0.023,
    groundHex: 0x0b171d,
    keyHex: 0xa6e5df,
    hemiSkyHex: 0x4d8f96,
    hemiGroundHex: 0x111f24,
    secondaryHex: 0x7ae6db,
    accentHex: 0xf7cf80,
    beaconHex: 0x7ae6db,
    anomalyHex: 0xf2c574,
    exposure: 1.26,
    showIndustrial: false,
    showMonoliths: true,
    showTriangleMotif: true,
    showValleyRings: false,
  },
  cycle2: {
    id: 'cycle2',
    label: 'Alternate Band · Second Cycle',
    era: 1986,
    desktopArt: menuHeroCycle2Desktop,
    portraitArt: menuHeroS1Portrait,
    objectPositionDesktop: '90% 52%',
    objectPositionPortrait: '50% 45%',
    beaconDesktop: { x: 49.9, y: 25.4 },
    beaconPortrait: { x: 81.4, y: 16.0 },
    fogTintCss: 'rgba(232, 188, 120, 0.15)',
    beaconGlowCss: 'rgba(247, 207, 128, 0.88)',
    ringColorCss: 'rgba(247, 207, 128, 0.52)',
    seamlessLeftFeather: false,
    skyZenith: 0x0a1322,
    skyMid: 0x212c3c,
    skyHorizon: 0x493b2e,
    moonScatterHex: 0xe6c78c,
    fogHex: 0x232d39,
    fogDensity: 0.024,
    groundHex: 0x10181f,
    keyHex: 0xedd29e,
    hemiSkyHex: 0x6e8599,
    hemiGroundHex: 0x211e18,
    secondaryHex: 0x7ae6db,
    accentHex: 0xf7cf80,
    beaconHex: 0xf7cf80,
    anomalyHex: 0xf7cf80,
    exposure: 1.24,
    showIndustrial: true,
    showMonoliths: true,
    showTriangleMotif: true,
    showValleyRings: true,
  },
};

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
  } catch {
    return false;
  }
}

export interface BlackwoodMenuSceneProps {
  theme: MenuEnvironmentTheme;
  /** 'auto' follows player progress, 'classic' pins River Road, 'original' shows original key art, or an unlocked theme id. */
  themePreference?: MenuThemePreference;
  /** Subtle progression-derived weather sheen ('mist' | 'rain' | 'clear-chill' | 'amber-haze'). */
  weather?: 'mist' | 'rain' | 'clear-chill' | 'amber-haze';
  /** Subtle progression-derived beacon activity ('dormant' | 'pulsing' | 'active' | 'harmonic'). */
  towerActivity?: 'dormant' | 'pulsing' | 'active' | 'harmonic';
  graphicsPreset?: GraphicsPreset;
  reducedMotion?: boolean;
  flashSensitivity?: boolean;
  /** External boost when the interactive 86.6 FM tuner is locked onto a signal. */
  signalLocked?: boolean;
  /** Live radio frequency shown inside the physical shelter receiver dial. */
  frequencyMhz?: number;
  /** Honest signal strength bar count (0–5) from live relay telemetry or active tuner. */
  signalBars?: number;
  /** True when the relay network fetch failed (keeps LEDs unlit rather than fabricating activity). */
  relayOffline?: boolean;
  /** Highlights the physical shelter arcade cabinet marquee & CRT on keyboard/pointer focus. */
  arcadeFocused?: boolean;
  /** Highlights the physical shelter analog radio receiver on keyboard/pointer focus. */
  networkFocused?: boolean;
  /** Optional opt-in for the lazy real-time 3D scene (disabled by default on diegetic shelter homepage for zero WebGL overhead). */
  enableRealtime3D?: boolean;
  className?: string;
}

/**
 * Diegetic Hybrid Title-Screen Renderer (v1.54.0 — Physical Outpost Edition)
 * - Performance: crisp static WebP key artwork (~41–59 KB), zero WebGL, static CRT preview
 * - Balanced / Cinematic: baked-lighting diegetic shelter artwork + pixel-locked marquee,
 *   rotating CRT attract previews, live 86.6 FM radio dial needle, slow valley mist, rain sheen,
 *   and gentle compositor-only pointer parallax (0 extra WebGL contexts!)
 * - Automatically pauses all animations when tab is hidden or user is idle
 */
export function BlackwoodMenuScene({
  theme,
  themePreference = 'auto',
  weather = 'mist',
  towerActivity = 'pulsing',
  graphicsPreset = 'balanced',
  reducedMotion = false,
  flashSensitivity = false,
  signalLocked = false,
  frequencyMhz = 86.6,
  signalBars = 0,
  relayOffline = false,
  arcadeFocused = false,
  networkFocused = false,
  enableRealtime3D = false,
  className = '',
}: BlackwoodMenuSceneProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);
  const [realtimeReady, setRealtimeReady] = useState(false);
  const [realtimeFailed, setRealtimeFailed] = useState(false);
  const [paused, setPaused] = useState(
    () => typeof document !== 'undefined' && document.hidden
  );
  const [viewportMode, setViewportMode] = useState<'portrait' | 'landscape-short' | 'desktop'>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerHeight > window.innerWidth * 1.05) return 'portrait';
    if (window.innerHeight < 460) return 'landscape-short';
    return 'desktop';
  });

  const spec = useMemo(() => MENU_THEME_SPECS[theme] ?? MENU_THEME_SPECS.s1, [theme]);
  const compSpec = useMemo(
    () => MENU_COMPOSITION_MANIFEST[theme] ?? MENU_COMPOSITION_MANIFEST.s1,
    [theme]
  );
  const isOriginalArt = themePreference === 'original';
  const isPortrait = viewportMode === 'portrait';
  const allowRealtime3D =
    enableRealtime3D &&
    graphicsPreset === 'cinematic' &&
    !isOriginalArt &&
    !realtimeFailed &&
    typeof window !== 'undefined' &&
    detectWebGLSupport();

  useEffect(() => {
    const checkViewport = () => {
      if (window.innerHeight > window.innerWidth * 1.05) setViewportMode('portrait');
      else if (window.innerHeight < 460) setViewportMode('landscape-short');
      else setViewportMode('desktop');
    };
    window.addEventListener('resize', checkViewport);
    return () => window.removeEventListener('resize', checkViewport);
  }, []);

  // Reset fallback if switching graphics preset or theme
  useEffect(() => {
    setRealtimeFailed(false);
    setRealtimeReady(false);
  }, [graphicsPreset, theme, themePreference]);

  // Pause CSS animations & parallax when tab is hidden or user is idle
  useEffect(() => {
    let idleTimer: number | null = null;
    const resetIdle = () => {
      if (!document.hidden) setPaused(false);
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(() => {
        setPaused(true);
      }, 45_000);
    };
    const onVis = () => {
      if (document.hidden) {
        setPaused(true);
      } else {
        resetIdle();
      }
    };
    resetIdle();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pointermove', resetIdle, { passive: true });
    window.addEventListener('keydown', resetIdle, { passive: true });
    return () => {
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('pointermove', resetIdle);
      window.removeEventListener('keydown', resetIdle);
    };
  }, []);

  // Subtle GPU-composited pointer parallax (transform only — zero React re-renders!)
  // Kept ultra-restrained on diegetic shelter scenes so clickable cabinet/radio hitboxes stay aligned.
  useEffect(() => {
    if (graphicsPreset === 'performance' || reducedMotion || allowRealtime3D || paused) {
      if (layerRef.current) layerRef.current.style.transform = 'translate3d(0,0,0) scale(1)';
      return;
    }
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const ampX = isOriginalArt ? -10 : -4.5;
    const ampY = isOriginalArt ? -6 : -3;
    const restScale = isOriginalArt ? 1.045 : 1.012;

    const tick = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      if (layerRef.current) {
        layerRef.current.style.transform = `translate3d(${(cx * ampX).toFixed(2)}px, ${(cy * ampY).toFixed(2)}px, 0) scale(${restScale})`;
      }
      if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) {
        raf = window.requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      ty = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      if (!raf) raf = window.requestAnimationFrame(tick);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
    };
  }, [graphicsPreset, reducedMotion, allowRealtime3D, paused, isOriginalArt]);

  const artSrc = isOriginalArt
    ? isPortrait
      ? keyArtPortrait
      : keyArtLandscape
    : isPortrait
    ? spec.portraitArt
    : spec.desktopArt;

  const objPos = isOriginalArt
    ? isPortrait
      ? '50% 42%'
      : '62% 50%'
    : isPortrait
    ? `${compSpec.objectPosition.portrait.x * 100}% ${compSpec.objectPosition.portrait.y * 100}%`
    : viewportMode === 'landscape-short'
    ? `${compSpec.objectPosition.landscapeShort.x * 100}% ${compSpec.objectPosition.landscapeShort.y * 100}%`
    : `${compSpec.objectPosition.desktop.x * 100}% ${compSpec.objectPosition.desktop.y * 100}%`;

  const beaconPos = isPortrait ? compSpec.focalPoints.beaconPortrait : compSpec.focalPoints.beaconDesktop;
  const showHybridFX = graphicsPreset !== 'performance' && !reducedMotion && !(allowRealtime3D && realtimeReady);

  return (
    <div
      className={`pointer-events-none absolute inset-0 overflow-hidden bg-[#07101c] ${className}`}
      data-paused={paused ? 'true' : 'false'}
      data-menu-scene={theme}
      data-outpost-shelter={compSpec.shelterLabel}
      aria-hidden="true"
    >
      {/* Layer 1: Pre-rendered baked-lighting diegetic shelter artwork + pixel-locked bezel overlays */}
      <div
        ref={layerRef}
        className="absolute inset-0 transition-opacity duration-700"
        style={{
          transform: 'translate3d(0,0,0) scale(1)',
          willChange: graphicsPreset === 'performance' ? 'auto' : 'transform',
          opacity: allowRealtime3D && realtimeReady ? 0 : 1,
        }}
      >
        <img
          src={artSrc}
          alt=""
          decoding="async"
          fetchPriority="high"
          className={`h-full w-full object-cover ${
            isOriginalArt && !reducedMotion && graphicsPreset !== 'performance'
              ? 'title-living-drift'
              : ''
          }`}
          style={{ objectPosition: objPos }}
        />

        {/* Layer 1b: Pixel-locked marquee, CRT attract previews, 86.6 FM dial & honest VU signal meter */}
        {!isOriginalArt && (
          <DiegeticOutpostBezelOverlay
            containerRef={layerRef}
            theme={theme}
            isPortrait={isPortrait}
            isShortLandscape={viewportMode === 'landscape-short'}
            graphicsPreset={graphicsPreset}
            reducedMotion={reducedMotion}
            flashSensitivity={flashSensitivity}
            frequencyMhz={frequencyMhz}
            signalLocked={signalLocked}
            signalBars={signalBars}
            relayOffline={relayOffline}
            arcadeFocused={arcadeFocused}
            networkFocused={networkFocused}
            paused={paused}
          />
        )}

        {/* Layer 1c: Restrained static warm shelter glow vs cool exterior (zero extra WebGL/particles) */}
        {!isOriginalArt && !isPortrait && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse 28% 42% at 84% 58%, rgba(242, 194, 115, 0.08) 0%, rgba(242, 194, 115, 0) 72%)',
            }}
          />
        )}

        {/* Layer 2: Optional seamless left atmospheric feather (when requested) */}
        {spec.seamlessLeftFeather && !isPortrait && !isOriginalArt && (
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(90deg, rgba(7,14,24,0.96) 0%, rgba(7,14,24,0.92) 22%, rgba(9,19,30,0.82) 32%, rgba(10,22,34,0.34) 44%, rgba(10,22,34,0) 56%)',
            }}
          />
        )}

        {/* Layer 3: Subtle compositor-only tower beacon glow & reactive 86.6 FM carrier rings */}
        {showHybridFX && !isOriginalArt && (
          <div
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${beaconPos.x}%`,
              top: `${beaconPos.y}%`,
            }}
          >
            <div
              className={`h-16 w-16 rounded-full sm:h-20 sm:w-20 ${
                flashSensitivity || towerActivity === 'dormant' ? 'opacity-60' : 'menu-beacon-pulse'
              }`}
              style={{
                background: `radial-gradient(circle, ${spec.beaconGlowCss} 0%, rgba(248,168,96,0.28) 28%, rgba(248,168,96,0) 70%)`,
                animationDuration:
                  towerActivity === 'harmonic'
                    ? '2.4s'
                    : towerActivity === 'active'
                    ? '3.0s'
                    : '4.2s',
              }}
            />
            {(signalLocked || towerActivity === 'harmonic') && (
              <>
                <span
                  className="menu-signal-ring absolute inset-0 -m-6 rounded-full border"
                  style={{ borderColor: spec.ringColorCss, opacity: signalLocked ? 1 : 0.55 }}
                />
                <span
                  className="menu-signal-ring absolute inset-0 -m-6 rounded-full border"
                  style={{
                    borderColor: spec.ringColorCss,
                    animationDelay: '1.3s',
                    opacity: signalLocked ? 1 : 0.45,
                  }}
                />
              </>
            )}
          </div>
        )}
      </div>

      {/* Layer 4: Slow compositor-only atmospheric valley mist ribbons & light rain sheen */}
      {showHybridFX && (
        <div className="absolute inset-0 overflow-hidden">
          {weather === 'rain' && (
            <div className="menu-rain-sheen absolute -inset-12 opacity-65" />
          )}
          <div
            className="menu-fog-drift-a absolute -bottom-10 -left-[15%] h-[58%] w-[130%]"
            style={{
              background: `radial-gradient(ellipse 65% 55% at 62% 52%, ${spec.fogTintCss} 0%, rgba(18,38,54,0.06) 52%, transparent 78%)`,
            }}
          />
          <div
            className="menu-fog-drift-b absolute top-[18%] -right-[18%] h-[46%] w-[110%]"
            style={{
              background: `radial-gradient(ellipse 58% 46% at 68% 48%, ${spec.fogTintCss} 0%, rgba(16,34,48,0) 72%)`,
            }}
          />
        </div>
      )}

      {/* Layer 5: Optional lazy-loaded optimized real-time 3D scene (Cinematic profile only) */}
      {allowRealtime3D && (
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            realtimeReady ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Suspense fallback={null}>
            <BlackwoodRealtime3D
              spec={spec}
              graphicsPreset={graphicsPreset}
              reducedMotion={reducedMotion}
              flashSensitivity={flashSensitivity}
              signalLocked={signalLocked}
              onReady={() => setRealtimeReady(true)}
              onFallback={() => setRealtimeFailed(true)}
            />
          </Suspense>
        </div>
      )}

      {/* Layer 6: Measured directional scrim ensuring WCAG AA/AAA text legibility while leaving focal art bright */}
      {isPortrait ? (
        <>
          <div className="absolute inset-0 bg-gradient-to-b from-[#050c16]/82 via-[#050c16]/12 to-[#050a12]/88" />
        </>
      ) : (
        <>
          <div className="absolute inset-0 bg-gradient-to-r from-[#050b14]/84 via-[#06101c]/34 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050a12]/74 via-transparent to-[#050a12]/36" />
        </>
      )}
    </div>
  );
}
