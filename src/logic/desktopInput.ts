/**
 * Pure Node-safe Desktop Cinematic Input & Viewport Shell helpers (v1.47.3 & v1.47.4).
 * Provides rebindable keyboard controls, editable-target guards, multi-device
 * prompt glyph resolution, and desktop/ultrawide shell layout profiles.
 */

export type InputDeviceMode = 'keyboard' | 'gamepad' | 'touch';

export type BindableActionId =
  | 'moveUp'
  | 'moveDown'
  | 'moveLeft'
  | 'moveRight'
  | 'interact'
  | 'flashlight'
  | 'radio'
  | 'pulse'
  | 'camera'
  | 'pause';

export type KeyBindingsMap = Record<BindableActionId, string>;

export const DEFAULT_KEY_BINDINGS: KeyBindingsMap = {
  moveUp: 'w',
  moveDown: 's',
  moveLeft: 'a',
  moveRight: 'd',
  interact: 'e',
  flashlight: 'f',
  radio: 'r',
  pulse: 'v',
  camera: 'p',
  pause: 'Escape',
};

export const BINDABLE_ACTION_LABELS: Record<BindableActionId, string> = {
  moveUp: 'Move Up / Away',
  moveDown: 'Move Down / Closer',
  moveLeft: 'Move Left',
  moveRight: 'Move Right',
  interact: 'Interact / Confirm',
  flashlight: 'Toggle Flashlight',
  radio: 'Pocket Radio',
  pulse: 'Clue Pulse',
  camera: 'SLR Field Camera',
  pause: 'Pause / Back',
};

export function resolveKeyBindings(partial?: Partial<KeyBindingsMap> | null): KeyBindingsMap {
  if (!partial || typeof partial !== 'object') return { ...DEFAULT_KEY_BINDINGS };
  const merged: KeyBindingsMap = { ...DEFAULT_KEY_BINDINGS };
  (Object.keys(DEFAULT_KEY_BINDINGS) as BindableActionId[]).forEach((key) => {
    const val = partial[key];
    if (typeof val === 'string' && val.trim().length > 0 && val.trim().length <= 16) {
      merged[key] = val.trim();
    }
  });
  return merged;
}

export function formatKeyLabel(key: string): string {
  if (key === ' ') return 'Space';
  if (key === 'Escape') return 'Esc';
  if (key === 'ArrowUp') return '↑';
  if (key === 'ArrowDown') return '↓';
  if (key === 'ArrowLeft') return '←';
  if (key === 'ArrowRight') return '→';
  if (key.startsWith('Arrow')) return key.slice(5);
  if (key.length === 1) return key.toUpperCase();
  return key;
}

export function matchesKeyBinding(eventKey: string, action: BindableActionId, bindings: KeyBindingsMap): boolean {
  const norm = eventKey.length === 1 ? eventKey.toLowerCase() : eventKey;
  const bound = bindings[action];
  const boundNorm = bound.length === 1 ? bound.toLowerCase() : bound;
  if (norm === boundNorm) return true;

  // Arrow keys & Space remain reliable secondary bindings so players are never soft-locked
  switch (action) {
    case 'moveUp':
      return norm === 'ArrowUp';
    case 'moveDown':
      return norm === 'ArrowDown';
    case 'moveLeft':
      return norm === 'ArrowLeft';
    case 'moveRight':
      return norm === 'ArrowRight';
    case 'interact':
      return norm === ' ';
    default:
      return false;
  }
}

export interface InputPromptSpec {
  interact: string;
  flashlight: string;
  radio: string;
  pulse: string;
  camera: string;
  pause: string;
  back: string;
  prevTab: string;
  nextTab: string;
}

export function getInputPromptSpec(mode: InputDeviceMode, bindings?: Partial<KeyBindingsMap> | null): InputPromptSpec {
  const b = resolveKeyBindings(bindings);
  if (mode === 'gamepad') {
    return {
      interact: 'A',
      flashlight: 'Y',
      radio: 'X',
      pulse: 'RB',
      camera: 'LB',
      pause: 'Start',
      back: 'B',
      prevTab: 'LB',
      nextTab: 'RB',
    };
  }
  if (mode === 'touch') {
    return {
      interact: 'Tap',
      flashlight: 'Lamp',
      radio: 'Radio',
      pulse: 'Pulse',
      camera: 'SLR',
      pause: 'Menu',
      back: 'Close',
      prevTab: 'Prev',
      nextTab: 'Next',
    };
  }
  return {
    interact: formatKeyLabel(b.interact),
    flashlight: formatKeyLabel(b.flashlight),
    radio: formatKeyLabel(b.radio),
    pulse: formatKeyLabel(b.pulse),
    camera: formatKeyLabel(b.camera),
    pause: formatKeyLabel(b.pause),
    back: 'Esc',
    prevTab: '[',
    nextTab: ']',
  };
}

export type DesktopShellId =
  | 'laptop_compact'    // e.g. 1366 x 768
  | 'desktop_fhd'       // e.g. 1920 x 1080
  | 'desktop_qhd'       // e.g. 2560 x 1440
  | 'desktop_4k'        // e.g. 3840 x 2160
  | 'desktop_ultrawide'; // e.g. 3440 x 1440

export interface DesktopShellProfile {
  id: DesktopShellId;
  maxHudWidthPx: number;
  recommendedHudScale: number;
  letterboxBars: boolean;
  sidePanelWidthPx: number;
  baseFontLiftPx: number;
}

export function resolveDesktopShellProfile(width: number, height: number): DesktopShellProfile {
  const safeW = Math.max(320, width || 1440);
  const safeH = Math.max(240, height || 900);
  const aspect = safeW / safeH;

  if (aspect >= 2.1) {
    return {
      id: 'desktop_ultrawide',
      maxHudWidthPx: 2240,
      recommendedHudScale: 1.0,
      letterboxBars: false,
      sidePanelWidthPx: 420,
      baseFontLiftPx: 0,
    };
  }
  if (safeW >= 3200 || safeH >= 1800) {
    return {
      id: 'desktop_4k',
      maxHudWidthPx: 2680,
      recommendedHudScale: 1.15,
      letterboxBars: false,
      sidePanelWidthPx: 460,
      baseFontLiftPx: 2,
    };
  }
  if (safeW >= 2300 || safeH >= 1300) {
    return {
      id: 'desktop_qhd',
      maxHudWidthPx: 2120,
      recommendedHudScale: 1.05,
      letterboxBars: false,
      sidePanelWidthPx: 420,
      baseFontLiftPx: 1,
    };
  }
  if (safeW >= 1680) {
    return {
      id: 'desktop_fhd',
      maxHudWidthPx: 1840,
      recommendedHudScale: 1.0,
      letterboxBars: false,
      sidePanelWidthPx: 380,
      baseFontLiftPx: 0,
    };
  }
  return {
    id: 'laptop_compact',
    maxHudWidthPx: 1320,
    recommendedHudScale: 0.94,
    letterboxBars: false,
    sidePanelWidthPx: 340,
    baseFontLiftPx: 0,
  };
}
