import type { MenuEnvironmentTheme } from '../components/visuals/BlackwoodMenuScene';
import menuHeroS1Desktop from '../assets/images/menu_hero_s1_desktop.webp';
import menuHeroS1Portrait from '../assets/images/menu_hero_s1_portrait.webp';
import menuHeroS2Desktop from '../assets/images/menu_hero_s2_desktop.webp';
import menuHeroS3Desktop from '../assets/images/menu_hero_s3_desktop.webp';
import menuHeroCycle2Desktop from '../assets/images/menu_hero_cycle2_desktop.webp';

/** Normalized percentage rectangle in source-artwork coordinate space (0–100). */
export interface ArtworkRectPct {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ViewportRectPx {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface DiegeticArcadeAnchor {
  /** Whole physical upright cabinet clickable region (0–100 artwork %). */
  hitbox: ArtworkRectPct;
  /** Blank illuminated top marquee bezel inside the artwork. */
  marquee: ArtworkRectPct;
  /** Recessed curved CRT display screen cavity inside the artwork. */
  crt: ArtworkRectPct;
  /** Optional subtle 3D perspective skew matching the cabinet camera angle. */
  marqueeTransform?: string;
  crtTransform?: string;
}

export interface DiegeticRadioAnchor {
  /** Whole physical analog radio console & desk clickable region (0–100 artwork %). */
  hitbox: ArtworkRectPct;
  /** Illuminated horizontal 86.6 FM frequency dial window inside the console faceplate. */
  dial: ArtworkRectPct;
}

export interface MenuCompositionSpec {
  id: MenuEnvironmentTheme;
  /** Human label for the physical outpost location. */
  shelterLabel: string;
  /** Progression unlock metadata (strictly spoiler-safe hints). */
  unlockRequirement: {
    season: number;
    minEpisodeIndex: number;
    minCycle: number;
    hint: string;
  };
  /** Pre-rendered baked-lighting artwork assets (lazy-rendered only when active). */
  artwork: {
    desktop: string;
    portrait: string;
    desktopNatural: { w: number; h: number };
    portraitNatural: { w: number; h: number };
  };
  /** Responsive object-position anchors (always keep the right-hand sheltered outpost visible!). */
  objectPosition: {
    desktop: { x: number; y: number }; // 0..1
    portrait: { x: number; y: number }; // 0..1
    landscapeShort: { x: number; y: number }; // 0..1
  };
  /** Navigation safe zone on the left third (desktop) / upper zone (portrait). */
  navSafeZone: {
    maxWidthPct: number;
    scrimStrength: 'standard' | 'warm-dusk' | 'deep-teal';
  };
  /** Tower beacon spire & environmental focal points. */
  focalPoints: {
    beaconDesktop: { x: number; y: number };
    beaconPortrait: { x: number; y: number };
    characterPct: { x: number; y: number };
  };
  /** Lighting & atmospheric pairing profile for overlay bezel reflections. */
  lightingProfile: {
    cabinetGlowHex: string;
    radioGlowHex: string;
    marqueeBgCss: string;
    crtTintCss: string;
  };
  /** Desktop diegetic physical object coordinates (verified against pixel geometry). */
  desktopAnchors: {
    arcade: DiegeticArcadeAnchor;
    radio: DiegeticRadioAnchor;
    /** CSS object-position / transform-origin targeting the physical radio receiver for compact mobile thumbnails. */
    radioCropOrigin: string;
    /** CSS object-position / transform-origin targeting the sheltered arcade cabinet for compact mobile thumbnails. */
    arcadeCropOrigin: string;
  };
  /** Portrait mobile diegetic shelter coordinates (lower third). */
  portraitAnchors: {
    arcade: DiegeticArcadeAnchor;
    radio: DiegeticRadioAnchor;
  };
  /** Supported viewport compositions. */
  supportedViewports: ReadonlyArray<'desktop' | 'tablet' | 'mobile-landscape' | 'mobile-portrait'>;
  /** Fallback behavior for Performance preset / reducedMotion / no WebGL. */
  performanceFallback: {
    staticArtwork: true;
    disableParallax: true;
    staticCrtPreview: true;
  };
}

/**
 * Single source of truth for DARK SERIES: SIGNAL 1986 diegetic homepage compositions.
 *
 * Every desktop scene follows a unified 3-zone cinematic framing:
 *   - Left third (0–34%): quiet atmospheric negative space for title & navigation
 *   - Centre third (34–64%): Investigator, landmarks, radio tower & wet ground story
 *   - Right third (64–98%): physically sheltered upright arcade cabinet & 86.6 FM radio desk
 *
 * Anchor coordinates were measured directly against the generated 1376×768 desktop and
 * 768×1376 portrait WebP assets and visually verified with overlaid bounding boxes.
 */
export const MENU_COMPOSITION_MANIFEST: Record<MenuEnvironmentTheme, MenuCompositionSpec> = {
  s1: {
    id: 's1',
    shelterLabel: 'River Road Timber Outpost',
    unlockRequirement: {
      season: 1,
      minEpisodeIndex: 0,
      minCycle: 1,
      hint: 'Available from the start',
    },
    artwork: {
      desktop: menuHeroS1Desktop,
      portrait: menuHeroS1Portrait,
      desktopNatural: { w: 1376, h: 768 },
      portraitNatural: { w: 768, h: 1376 },
    },
    objectPosition: {
      desktop: { x: 0.9, y: 0.52 },
      portrait: { x: 0.5, y: 0.45 },
      landscapeShort: { x: 0.92, y: 0.48 },
    },
    navSafeZone: {
      maxWidthPct: 33,
      scrimStrength: 'standard',
    },
    focalPoints: {
      beaconDesktop: { x: 49.7, y: 18.0 },
      beaconPortrait: { x: 81.4, y: 16.0 },
      characterPct: { x: 58.2, y: 66.0 },
    },
    lightingProfile: {
      cabinetGlowHex: '#7ae6db',
      radioGlowHex: '#f2cb7e',
      marqueeBgCss: 'linear-gradient(105deg, #1b222c 0%, #2d261a 46%, #18232d 100%)',
      crtTintCss: 'rgba(112, 199, 196, 0.24)',
    },
    desktopAnchors: {
      arcade: {
        hitbox: { x: 71.4, y: 39.8, w: 12.6, h: 40.2 },
        marquee: { x: 73.8, y: 41.2, w: 6.5, h: 3.5 },
        crt: { x: 75.4, y: 49.0, w: 4.8, h: 6.4 },
        marqueeTransform: 'perspective(360px) rotateY(-6deg)',
        crtTransform: 'perspective(340px) rotateY(-8deg)',
      },
      radio: {
        hitbox: { x: 84.2, y: 52.0, w: 14.0, h: 28.0 },
        dial: { x: 88.4, y: 56.5, w: 3.4, h: 1.4 },
      },
      radioCropOrigin: '90% 58%',
      arcadeCropOrigin: '77% 54%',
    },
    portraitAnchors: {
      arcade: {
        hitbox: { x: 35.8, y: 68.8, w: 22.0, h: 20.5 },
        marquee: { x: 39.2, y: 69.5, w: 12.3, h: 2.4 },
        crt: { x: 42.0, y: 73.5, w: 9.2, h: 4.4 },
      },
      radio: {
        hitbox: { x: 58.2, y: 74.3, w: 24.3, h: 15.0 },
        dial: { x: 65.0, y: 77.6, w: 7.5, h: 1.6 },
      },
    },
    supportedViewports: ['desktop', 'tablet', 'mobile-landscape', 'mobile-portrait'],
    performanceFallback: {
      staticArtwork: true,
      disableParallax: true,
      staticCrtPreview: true,
    },
  },
  s2: {
    id: 's2',
    shelterLabel: 'Substation Monitoring Bay',
    unlockRequirement: {
      season: 2,
      minEpisodeIndex: 5,
      minCycle: 1,
      hint: 'Progress further to unlock',
    },
    artwork: {
      desktop: menuHeroS2Desktop,
      portrait: menuHeroS1Portrait,
      desktopNatural: { w: 1376, h: 768 },
      portraitNatural: { w: 768, h: 1376 },
    },
    objectPosition: {
      desktop: { x: 0.9, y: 0.52 },
      portrait: { x: 0.5, y: 0.45 },
      landscapeShort: { x: 0.92, y: 0.48 },
    },
    navSafeZone: {
      maxWidthPct: 33,
      scrimStrength: 'warm-dusk',
    },
    focalPoints: {
      beaconDesktop: { x: 42.8, y: 9.0 },
      beaconPortrait: { x: 81.4, y: 16.0 },
      characterPct: { x: 47.0, y: 66.0 },
    },
    lightingProfile: {
      cabinetGlowHex: '#7ae6db',
      radioGlowHex: '#f2b563',
      marqueeBgCss: 'linear-gradient(105deg, #24211c 0%, #3a2b17 48%, #1c2228 100%)',
      crtTintCss: 'rgba(92, 225, 212, 0.25)',
    },
    desktopAnchors: {
      arcade: {
        hitbox: { x: 70.4, y: 41.8, w: 11.8, h: 39.5 },
        marquee: { x: 72.6, y: 43.4, w: 5.8, h: 3.4 },
        crt: { x: 74.6, y: 50.8, w: 4.5, h: 6.9 },
        marqueeTransform: 'perspective(360px) rotateY(-6deg)',
        crtTransform: 'perspective(340px) rotateY(-9deg)',
      },
      radio: {
        hitbox: { x: 82.4, y: 56.0, w: 14.4, h: 25.3 },
        dial: { x: 86.2, y: 59.0, w: 3.4, h: 1.5 },
      },
      radioCropOrigin: '88% 62%',
      arcadeCropOrigin: '76% 56%',
    },
    portraitAnchors: {
      arcade: {
        hitbox: { x: 35.8, y: 68.8, w: 22.0, h: 20.5 },
        marquee: { x: 39.2, y: 69.5, w: 12.3, h: 2.4 },
        crt: { x: 42.0, y: 73.5, w: 9.2, h: 4.4 },
      },
      radio: {
        hitbox: { x: 58.2, y: 74.3, w: 24.3, h: 15.0 },
        dial: { x: 65.0, y: 77.6, w: 7.5, h: 1.6 },
      },
    },
    supportedViewports: ['desktop', 'tablet', 'mobile-landscape', 'mobile-portrait'],
    performanceFallback: {
      staticArtwork: true,
      disableParallax: true,
      staticCrtPreview: true,
    },
  },
  s3: {
    id: 's3',
    shelterLabel: 'Origin Observation Shelter',
    unlockRequirement: {
      season: 3,
      minEpisodeIndex: 10,
      minCycle: 1,
      hint: 'Progress further to unlock',
    },
    artwork: {
      desktop: menuHeroS3Desktop,
      portrait: menuHeroS1Portrait,
      desktopNatural: { w: 1376, h: 768 },
      portraitNatural: { w: 768, h: 1376 },
    },
    objectPosition: {
      desktop: { x: 0.9, y: 0.5 },
      portrait: { x: 0.5, y: 0.45 },
      landscapeShort: { x: 0.92, y: 0.48 },
    },
    navSafeZone: {
      maxWidthPct: 33,
      scrimStrength: 'deep-teal',
    },
    focalPoints: {
      beaconDesktop: { x: 50.1, y: 30.2 },
      beaconPortrait: { x: 81.4, y: 16.0 },
      characterPct: { x: 42.5, y: 65.0 },
    },
    lightingProfile: {
      cabinetGlowHex: '#7ae6db',
      radioGlowHex: '#f7cf80',
      marqueeBgCss: 'linear-gradient(105deg, #0d222c 0%, #1d3940 50%, #2a2417 100%)',
      crtTintCss: 'rgba(122, 230, 219, 0.22)',
    },
    desktopAnchors: {
      arcade: {
        hitbox: { x: 71.6, y: 39.0, w: 12.4, h: 39.5 },
        marquee: { x: 75.7, y: 40.4, w: 6.5, h: 3.7 },
        crt: { x: 75.7, y: 47.9, w: 5.3, h: 8.1 },
        marqueeTransform: 'perspective(360px) rotateY(-5deg)',
        crtTransform: 'perspective(340px) rotateY(-8deg)',
      },
      radio: {
        hitbox: { x: 84.2, y: 52.0, w: 14.0, h: 26.5 },
        dial: { x: 87.4, y: 55.2, w: 5.2, h: 1.7 },
      },
      radioCropOrigin: '90% 56%',
      arcadeCropOrigin: '78% 54%',
    },
    portraitAnchors: {
      arcade: {
        hitbox: { x: 35.8, y: 68.8, w: 22.0, h: 20.5 },
        marquee: { x: 39.2, y: 69.5, w: 12.3, h: 2.4 },
        crt: { x: 42.0, y: 73.5, w: 9.2, h: 4.4 },
      },
      radio: {
        hitbox: { x: 58.2, y: 74.3, w: 24.3, h: 15.0 },
        dial: { x: 65.0, y: 77.6, w: 7.5, h: 1.6 },
      },
    },
    supportedViewports: ['desktop', 'tablet', 'mobile-landscape', 'mobile-portrait'],
    performanceFallback: {
      staticArtwork: true,
      disableParallax: true,
      staticCrtPreview: true,
    },
  },
  cycle2: {
    id: 'cycle2',
    shelterLabel: 'Alternate Band Outpost',
    unlockRequirement: {
      season: 1,
      minEpisodeIndex: 0,
      minCycle: 2,
      hint: 'Complete an ending to unlock',
    },
    artwork: {
      desktop: menuHeroCycle2Desktop,
      portrait: menuHeroS1Portrait,
      desktopNatural: { w: 1376, h: 768 },
      portraitNatural: { w: 768, h: 1376 },
    },
    objectPosition: {
      desktop: { x: 0.9, y: 0.52 },
      portrait: { x: 0.5, y: 0.45 },
      landscapeShort: { x: 0.92, y: 0.48 },
    },
    navSafeZone: {
      maxWidthPct: 33,
      scrimStrength: 'warm-dusk',
    },
    focalPoints: {
      beaconDesktop: { x: 49.9, y: 25.4 },
      beaconPortrait: { x: 81.4, y: 16.0 },
      characterPct: { x: 58.0, y: 66.0 },
    },
    lightingProfile: {
      cabinetGlowHex: '#f7cf80',
      radioGlowHex: '#7ae6db',
      marqueeBgCss: 'linear-gradient(105deg, #271e12 0%, #3d2c14 52%, #182329 100%)',
      crtTintCss: 'rgba(247, 207, 128, 0.22)',
    },
    desktopAnchors: {
      arcade: {
        hitbox: { x: 71.2, y: 41.4, w: 12.6, h: 41.0 },
        marquee: { x: 73.8, y: 42.9, w: 6.4, h: 3.4 },
        crt: { x: 75.0, y: 51.6, w: 4.7, h: 6.5 },
        marqueeTransform: 'perspective(360px) rotateY(-6deg)',
        crtTransform: 'perspective(340px) rotateY(-8deg)',
      },
      radio: {
        hitbox: { x: 84.0, y: 53.0, w: 14.2, h: 29.4 },
        dial: { x: 88.9, y: 57.6, w: 3.9, h: 1.5 },
      },
      radioCropOrigin: '91% 60%',
      arcadeCropOrigin: '77% 57%',
    },
    portraitAnchors: {
      arcade: {
        hitbox: { x: 35.8, y: 68.8, w: 22.0, h: 20.5 },
        marquee: { x: 39.2, y: 69.5, w: 12.3, h: 2.4 },
        crt: { x: 42.0, y: 73.5, w: 9.2, h: 4.4 },
      },
      radio: {
        hitbox: { x: 58.2, y: 74.3, w: 24.3, h: 15.0 },
        dial: { x: 65.0, y: 77.6, w: 7.5, h: 1.6 },
      },
    },
    supportedViewports: ['desktop', 'tablet', 'mobile-landscape', 'mobile-portrait'],
    performanceFallback: {
      staticArtwork: true,
      disableParallax: true,
      staticCrtPreview: true,
    },
  },
};

/**
 * Exact `object-fit: cover` coordinate projector.
 * Maps a percentage rectangle from source artwork space straight to CSS pixels inside
 * the rendered viewport container so diegetic CRT screens, marquees, radio dials, and
 * clickable hitboxes stay locked to the physical 3D props across EVERY screen size.
 */
export function mapArtworkRectToViewport(
  rect: ArtworkRectPct,
  containerW: number,
  containerH: number,
  naturalW: number,
  naturalH: number,
  objectPosX: number,
  objectPosY: number
): ViewportRectPx {
  const safeCW = Math.max(1, containerW);
  const safeCH = Math.max(1, containerH);
  const scale = Math.max(safeCW / naturalW, safeCH / naturalH);
  const drawnW = naturalW * scale;
  const drawnH = naturalH * scale;
  const offsetX = (safeCW - drawnW) * objectPosX;
  const offsetY = (safeCH - drawnH) * objectPosY;
  return {
    left: offsetX + (rect.x / 100) * drawnW,
    top: offsetY + (rect.y / 100) * drawnH,
    width: (rect.w / 100) * drawnW,
    height: (rect.h / 100) * drawnH,
  };
}
