import { useEffect, useState } from 'react';
import {
  resolveViewportCameraProfile,
  type CameraProfileId,
} from '../logic/cameraDirectorProfiles';

export interface DeviceProfile {
  width: number;
  height: number;
  aspect: number;
  isPortrait: boolean;
  isShortLandscape: boolean;
  isCoarsePointer: boolean;
  hasTouch: boolean;
  /** True whenever handheld touch controls should remain available (including phone landscape!). */
  showTouchControls: boolean;
  /** True for compact phone/tablet layouts using bottom-sheet/collapsible HUD ergonomics. */
  isCompactLayout: boolean;
  cameraProfile: CameraProfileId;
}

function readDeviceProfile(): DeviceProfile {
  if (typeof window === 'undefined') {
    return {
      width: 1280,
      height: 720,
      aspect: 16 / 9,
      isPortrait: false,
      isShortLandscape: false,
      isCoarsePointer: false,
      hasTouch: false,
      showTouchControls: false,
      isCompactLayout: false,
      cameraProfile: 'desktop_widescreen',
    };
  }
  const width = Math.max(200, Math.round(window.visualViewport?.width ?? window.innerWidth));
  const height = Math.max(200, Math.round(window.visualViewport?.height ?? window.innerHeight));
  const aspect = width / height;
  const isPortrait = aspect < 0.92;
  const isShortLandscape = !isPortrait && height <= 500;
  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const hasTouch =
    isCoarsePointer ||
    (typeof navigator !== 'undefined' && (navigator.maxTouchPoints ?? 0) > 0);
  const showTouchControls = hasTouch || isShortLandscape || width < 768;
  const isCompactLayout = isPortrait || isShortLandscape || width < 900;
  const cameraProfile = resolveViewportCameraProfile(width, height, hasTouch);

  return {
    width,
    height,
    aspect,
    isPortrait,
    isShortLandscape,
    isCoarsePointer,
    hasTouch,
    showTouchControls,
    isCompactLayout,
    cameraProfile,
  };
}

/**
 * Device-aware layout hook using real viewport dimensions, visualViewport,
 * orientation, and pointer/touch capabilities rather than CSS width alone.
 */
export function useDeviceProfile(): DeviceProfile {
  const [profile, setProfile] = useState<DeviceProfile>(() => readDeviceProfile());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId = 0;
    const update = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setProfile(readDeviceProfile()));
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    window.visualViewport?.addEventListener('resize', update);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      window.visualViewport?.removeEventListener('resize', update);
    };
  }, []);

  return profile;
}
