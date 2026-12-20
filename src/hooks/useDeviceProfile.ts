import { useEffect, useState } from 'react';
import {
  resolveViewportCameraProfile,
  type CameraProfileId,
} from '../logic/cameraDirectorProfiles';
import { detectTouchCapability } from '../logic/unifiedInputController';

export interface DeviceProfile {
  width: number;
  height: number;
  aspect: number;
  isPortrait: boolean;
  isShortLandscape: boolean;
  isCoarsePointer: boolean;
  hasTouch: boolean;
  /** True whenever touch controls should be shown based on real touch capability (incl. landscape phones & touchscreen laptops). */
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
  const touchCap = detectTouchCapability();
  const isCoarsePointer = touchCap.isCoarsePointer || touchCap.anyCoarsePointer;
  const hasTouch = touchCap.hasTouch;
  // Driven strictly by touch capability (covers phones, tablets, and touchscreen laptops in any orientation)
  const showTouchControls = hasTouch || isShortLandscape;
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
      rafId = requestAnimationFrame(() => {
        const next = readDeviceProfile();
        setProfile((prev) =>
          prev.width === next.width &&
          prev.height === next.height &&
          prev.isPortrait === next.isPortrait &&
          prev.isShortLandscape === next.isShortLandscape &&
          prev.isCoarsePointer === next.isCoarsePointer &&
          prev.hasTouch === next.hasTouch &&
          prev.showTouchControls === next.showTouchControls &&
          prev.isCompactLayout === next.isCompactLayout &&
          prev.cameraProfile === next.cameraProfile
            ? prev
            : next
        );
      });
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
