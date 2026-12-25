import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUp,
  Camera,
  Eye,
  Flashlight,
  Grid,
  Hand,
  Radio,
  SlidersHorizontal,
  Smartphone,
  Target,
  Zap,
} from 'lucide-react';
import { applyAnalogDeadZone } from '../../logic/unifiedInputController';

export type TouchPadMode = 'stick' | 'dpad';

export interface TouchControlsProps {
  canInteract: boolean;
  interactLabel?: string;
  /** Clears active movement immediately when modals, puzzles, photo mode, or tab switches occur. */
  disabled?: boolean;
  /** Tool active states for clear visual feedback on mobile buttons. */
  flashlightOn?: boolean;
  radioOpen?: boolean;
  cameraActive?: boolean;
  /** Configurable radial deadzone (0.04..0.45). Default: 0.18 */
  deadZone?: number;
  /** Configurable sensitivity multiplier (0.6..1.6). Default: 1.0 */
  sensitivity?: number;
  /** Optional analog thumbstick vector callback (normalized after dead zone). */
  onAnalogMove?: (x: number, y: number, magnitude: number) => void;
  /** Discrete cardinal callback (used by D-pad and backwards-compatible consumers). */
  onDirectionChange: (dir: 'left' | 'right' | 'up' | 'down', active: boolean) => void;
  onBriskChange?: (active: boolean) => void;
  onInteract: () => void;
  onToggleFlashlight?: () => void;
  onToggleRadio?: () => void;
  onToggleCamera?: () => void;
  /** Callback when any abort/release event fires so parent controller clears pending state too. */
  onResetInputs?: () => void;
  /** Optional compact layout hint for short landscape phones. */
  compactLandscape?: boolean;
}

export const TOUCH_PAD_RADIUS = 40; // Ergonomic travel radius tuned for 6"–6.8" mobile displays
export const TOUCH_AUTO_BRISK_THRESHOLD = 0.86; // Outer ring auto-engages brisk walk for one-thumb play
const PREFS_KEY = 's86_touch_prefs_v1';
const OPACITY_STEPS = [0.6, 0.8, 1.0] as const;

export interface StickComputation {
  x: number;
  y: number;
  magnitude: number;
  offsetX: number;
  offsetY: number;
  angleDeg: number;
  autoBrisk: boolean;
}

/** Pure thumbstick math helper shared by runtime UI and verification suites. */
export function computeStickVector(
  dxPx: number,
  dyPx: number,
  radius = TOUCH_PAD_RADIUS,
  deadZone = 0.18,
  sensitivity = 1.0,
  autoBriskThreshold = TOUCH_AUTO_BRISK_THRESHOLD
): StickComputation {
  const safeRadius = Math.max(12, radius);
  const rawDx = dxPx / safeRadius;
  const rawDy = dyPx / safeRadius;
  const rawMag = Math.hypot(rawDx, rawDy);
  const clampedVisualMag = Math.min(1, rawMag);
  const vx = rawMag > 0 ? (rawDx / rawMag) * clampedVisualMag : 0;
  const vy = rawMag > 0 ? (rawDy / rawMag) * clampedVisualMag : 0;

  const filtered = applyAnalogDeadZone(rawDx, rawDy, deadZone, sensitivity);
  const angleDeg =
    filtered.magnitude > 0.001
      ? Math.round((Math.atan2(filtered.y, filtered.x) * 180) / Math.PI)
      : 0;

  return {
    x: filtered.x,
    y: filtered.y,
    magnitude: filtered.magnitude,
    offsetX: Math.round(vx * safeRadius),
    offsetY: Math.round(vy * safeRadius),
    angleDeg,
    autoBrisk: rawMag >= autoBriskThreshold && filtered.magnitude > 0.65,
  };
}

/** Pure 8-way slide-across D-pad resolver so one thumb glides across cardinals & diagonals. */
export function resolveDpadSlideDirs(
  dxNorm: number,
  dyNorm: number,
  centerDeadZone = 0.22
): { left: boolean; right: boolean; up: boolean; down: boolean } {
  const mag = Math.hypot(dxNorm, dyNorm);
  if (mag < centerDeadZone) {
    return { left: false, right: false, up: false, down: false };
  }
  return {
    left: dxNorm < -0.28,
    right: dxNorm > 0.28,
    up: dyNorm < -0.28,
    down: dyNorm > 0.28,
  };
}

interface StoredTouchPrefs {
  leftHanded: boolean;
  mode: TouchPadMode;
  opacityIdx: number;
  floatMode: boolean;
  haptics: boolean;
}

const DEFAULT_PREFS: StoredTouchPrefs = {
  leftHanded: false,
  mode: 'stick',
  opacityIdx: 1,
  floatMode: true,
  haptics: true,
};

function loadTouchPrefs(): StoredTouchPrefs {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<StoredTouchPrefs>;
    return {
      leftHanded: Boolean(parsed.leftHanded),
      mode: parsed.mode === 'dpad' ? 'dpad' : 'stick',
      opacityIdx:
        typeof parsed.opacityIdx === 'number' &&
        parsed.opacityIdx >= 0 &&
        parsed.opacityIdx < OPACITY_STEPS.length
          ? Math.floor(parsed.opacityIdx)
          : 1,
      floatMode: typeof parsed.floatMode === 'boolean' ? parsed.floatMode : true,
      haptics: typeof parsed.haptics === 'boolean' ? parsed.haptics : true,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function saveTouchPrefs(prefs: StoredTouchPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

function triggerHaptic(enabled: boolean, ms = 8): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Silently ignore unsupported or blocked vibration API
  }
}

/**
 * Unified Touch Controls — v1.53.0
 * Benchmarked mobile ergonomics:
 * - Dynamic/Floating thumbstick (teleports anchor to thumb-down inside left zone)
 *   with toggleable Fixed anchor mode
 * - Larger 40px travel radius & outer amber Auto-Brisk rim (>=0.86) for one-thumb play
 * - Live heading arc & crisp haptic micro-ticks (toggleable)
 * - Continuous 8-way slide-across D-pad (glide between directions without lifting)
 * - Anti-accidental Tune drawer replacing cramped buttons beneath the thumbstick
 * - Full multi-touch pointer-ID isolation, safe-area insets & guaranteed abort release
 */
export function TouchControls({
  canInteract,
  interactLabel,
  disabled = false,
  flashlightOn = false,
  radioOpen = false,
  cameraActive = false,
  deadZone = 0.18,
  sensitivity = 1.0,
  onAnalogMove,
  onDirectionChange,
  onBriskChange,
  onInteract,
  onToggleFlashlight,
  onToggleRadio,
  onToggleCamera,
  onResetInputs,
  compactLandscape = false,
}: TouchControlsProps) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const padRef = useRef<HTMLDivElement | null>(null);
  const dpadGridRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const stickOriginRef = useRef<{ cx: number; cy: number }>({ cx: 0, cy: 0 });
  const dpadPointersRef = useRef<
    Map<number, { left: boolean; right: boolean; up: boolean; down: boolean }>
  >(new Map());
  const lastDpadKeyRef = useRef('');
  const briskPointerIdRef = useRef<number | null>(null);
  const briskHeldRef = useRef(false);
  const autoBriskRef = useRef(false);
  const emittedBriskRef = useRef(false);
  const activeDirsRef = useRef({ left: false, right: false, up: false, down: false });

  // Store parent callbacks in refs so inline lambdas never re-trigger release/reset effects
  const onAnalogMoveRef = useRef(onAnalogMove);
  onAnalogMoveRef.current = onAnalogMove;
  const onDirectionChangeRef = useRef(onDirectionChange);
  onDirectionChangeRef.current = onDirectionChange;
  const onBriskChangeRef = useRef(onBriskChange);
  onBriskChangeRef.current = onBriskChange;
  const onResetInputsRef = useRef(onResetInputs);
  onResetInputsRef.current = onResetInputs;

  const [prefs, setPrefs] = useState<StoredTouchPrefs>(() => loadTouchPrefs());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [thumbOffset, setThumbOffset] = useState({ x: 0, y: 0 });
  const [stickAnchorShift, setStickAnchorShift] = useState({ x: 0, y: 0 });
  const [headingDeg, setHeadingDeg] = useState(0);
  const [engaged, setEngaged] = useState(false);
  const [autoBriskActive, setAutoBriskActive] = useState(false);
  const [briskHeld, setBriskHeld] = useState(false);
  const [dpadVisual, setDpadVisual] = useState({ left: false, right: false, up: false, down: false });

  const leftHanded = prefs.leftHanded;
  const controlMode = prefs.mode;
  const floatMode = prefs.floatMode;
  const hapticsOn = prefs.haptics;
  const opacityValue = OPACITY_STEPS[prefs.opacityIdx] ?? 0.8;

  const updatePrefs = useCallback((patch: Partial<StoredTouchPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveTouchPrefs(next);
      return next;
    });
  }, []);

  const syncBriskOutput = useCallback(() => {
    const next = briskHeldRef.current || autoBriskRef.current;
    if (emittedBriskRef.current !== next) {
      emittedBriskRef.current = next;
      onBriskChangeRef.current?.(next);
    }
  }, []);

  const resetVisuals = useCallback(() => {
    setEngaged((prev) => (prev ? false : prev));
    setAutoBriskActive((prev) => (prev ? false : prev));
    setBriskHeld((prev) => (prev ? false : prev));
    setThumbOffset((prev) => (prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }));
    setStickAnchorShift((prev) => (prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }));
    setDpadVisual((prev) =>
      !prev.left && !prev.right && !prev.up && !prev.down
        ? prev
        : { left: false, right: false, up: false, down: false }
    );
  }, []);

  const emitDirs = useCallback(
    (next: { left: boolean; right: boolean; up: boolean; down: boolean }) => {
      (['left', 'right', 'up', 'down'] as const).forEach((d) => {
        if (activeDirsRef.current[d] !== next[d]) {
          activeDirsRef.current[d] = next[d];
          onDirectionChangeRef.current(d, next[d]);
        }
      });
    },
    []
  );

  const releaseAllControls = useCallback(
    (notifyReset = true) => {
      stickPointerIdRef.current = null;
      dpadPointersRef.current.clear();
      lastDpadKeyRef.current = '';
      briskPointerIdRef.current = null;
      briskHeldRef.current = false;
      autoBriskRef.current = false;
      resetVisuals();
      onAnalogMoveRef.current?.(0, 0, 0);
      if (emittedBriskRef.current) {
        emittedBriskRef.current = false;
        onBriskChangeRef.current?.(false);
      }
      emitDirs({ left: false, right: false, up: false, down: false });
      if (notifyReset) onResetInputsRef.current?.();
    },
    [emitDirs, resetVisuals]
  );

  // Guaranteed release when modal opens or puzzle starts
  useEffect(() => {
    if (disabled) {
      setSettingsOpen(false);
      releaseAllControls(true);
    }
  }, [disabled, releaseAllControls]);

  // Switching between stick & D-pad must never carry stale pressed directions
  const prevControlModeRef = useRef<TouchPadMode>(controlMode);
  useEffect(() => {
    if (prevControlModeRef.current === controlMode) return;
    prevControlModeRef.current = controlMode;
    stickPointerIdRef.current = null;
    dpadPointersRef.current.clear();
    lastDpadKeyRef.current = '';
    autoBriskRef.current = false;
    syncBriskOutput();
    resetVisuals();
    onAnalogMoveRef.current?.(0, 0, 0);
    emitDirs({ left: false, right: false, up: false, down: false });
  }, [controlMode, emitDirs, resetVisuals, syncBriskOutput]);

  useEffect(() => {
    const onAbort = () => releaseAllControls(true);
    window.addEventListener('blur', onAbort);
    window.addEventListener('pagehide', onAbort);
    window.addEventListener('orientationchange', onAbort);
    window.addEventListener('resize', onAbort);
    document.addEventListener('visibilitychange', onAbort);
    return () => {
      window.removeEventListener('blur', onAbort);
      window.removeEventListener('pagehide', onAbort);
      window.removeEventListener('orientationchange', onAbort);
      window.removeEventListener('resize', onAbort);
      document.removeEventListener('visibilitychange', onAbort);
      stickPointerIdRef.current = null;
      dpadPointersRef.current.clear();
      briskPointerIdRef.current = null;
      briskHeldRef.current = false;
      autoBriskRef.current = false;
      onAnalogMoveRef.current?.(0, 0, 0);
      if (emittedBriskRef.current) {
        emittedBriskRef.current = false;
        onBriskChangeRef.current?.(false);
      }
      emitDirs({ left: false, right: false, up: false, down: false });
      onResetInputsRef.current?.();
    };
  }, [emitDirs, releaseAllControls]);

  const updateStickFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const origin = stickOriginRef.current;
      const result = computeStickVector(
        clientX - origin.cx,
        clientY - origin.cy,
        TOUCH_PAD_RADIUS,
        deadZone,
        sensitivity,
        TOUCH_AUTO_BRISK_THRESHOLD
      );

      setThumbOffset({ x: result.offsetX, y: result.offsetY });
      if (result.magnitude > 0.05) setHeadingDeg(result.angleDeg);

      if (result.autoBrisk !== autoBriskRef.current) {
        autoBriskRef.current = result.autoBrisk;
        setAutoBriskActive(result.autoBrisk);
        if (result.autoBrisk) triggerHaptic(hapticsOn, 10);
        syncBriskOutput();
      }

      onAnalogMove?.(result.x, result.y, result.magnitude);

      if (result.magnitude <= 0.001) {
        emitDirs({ left: false, right: false, up: false, down: false });
        return;
      }

      emitDirs({
        left: result.x < -0.28,
        right: result.x > 0.28,
        up: result.y < -0.34,
        down: result.y > 0.34,
      });
    },
    [deadZone, sensitivity, emitDirs, onAnalogMove, hapticsOn, syncBriskOutput]
  );

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || stickPointerIdRef.current !== null) return;
    e.stopPropagation();
    setSettingsOpen(false);
    stickPointerIdRef.current = e.pointerId;
    setEngaged(true);
    triggerHaptic(hapticsOn, 6);

    const padEl = padRef.current;
    if (padEl) {
      const rect = padEl.getBoundingClientRect();
      const baseCx = rect.left + rect.width / 2;
      const baseCy = rect.top + rect.height / 2;
      if (floatMode) {
        // Clamp teleported anchor cleanly inside the comfortable movement zone
        const maxShiftX = compactLandscape ? 38 : 46;
        const maxShiftY = compactLandscape ? 26 : 36;
        const shiftX = Math.max(-maxShiftX, Math.min(maxShiftX, e.clientX - baseCx));
        const shiftY = Math.max(-maxShiftY, Math.min(maxShiftY, e.clientY - baseCy));
        setStickAnchorShift({ x: Math.round(shiftX), y: Math.round(shiftY) });
        stickOriginRef.current = { cx: baseCx + shiftX, cy: baseCy + shiftY };
      } else {
        setStickAnchorShift({ x: 0, y: 0 });
        stickOriginRef.current = { cx: baseCx, cy: baseCy };
      }
    }

    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback if capture unavailable
    }
    updateStickFromClientPos(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateStickFromClientPos(e.clientX, e.clientY);
  };

  const handleStickUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (stickPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    stickPointerIdRef.current = null;
    autoBriskRef.current = false;
    setAutoBriskActive(false);
    syncBriskOutput();
    setEngaged(false);
    setThumbOffset({ x: 0, y: 0 });
    setStickAnchorShift({ x: 0, y: 0 });
    onAnalogMove?.(0, 0, 0);
    emitDirs({ left: false, right: false, up: false, down: false });
  };

  const syncDpadDirs = useCallback(() => {
    const next = { left: false, right: false, up: false, down: false };
    dpadPointersRef.current.forEach((d) => {
      if (d.left) next.left = true;
      if (d.right) next.right = true;
      if (d.up) next.up = true;
      if (d.down) next.down = true;
    });
    const key = `${next.left ? 1 : 0}${next.right ? 1 : 0}${next.up ? 1 : 0}${next.down ? 1 : 0}`;
    if (key !== lastDpadKeyRef.current) {
      if (key !== '0000') triggerHaptic(hapticsOn, 6);
      lastDpadKeyRef.current = key;
    }
    setDpadVisual(next);
    emitDirs(next);
  }, [emitDirs, hapticsOn]);

  const updateDpadPointer = useCallback(
    (pointerId: number, clientX: number, clientY: number) => {
      const grid = dpadGridRef.current;
      if (!grid) return;
      const rect = grid.getBoundingClientRect();
      const halfW = Math.max(1, rect.width / 2);
      const halfH = Math.max(1, rect.height / 2);
      const dxNorm = (clientX - (rect.left + halfW)) / halfW;
      const dyNorm = (clientY - (rect.top + halfH)) / halfH;
      const resolved = resolveDpadSlideDirs(dxNorm, dyNorm);
      dpadPointersRef.current.set(pointerId, resolved);
      syncDpadDirs();
    },
    [syncDpadDirs]
  );

  const handleDpadSurfaceDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled) return;
    e.stopPropagation();
    setSettingsOpen(false);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if unavailable
    }
    updateDpadPointer(e.pointerId, e.clientX, e.clientY);
  };

  const handleDpadSurfaceMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dpadPointersRef.current.has(e.pointerId)) return;
    e.stopPropagation();
    updateDpadPointer(e.pointerId, e.clientX, e.clientY);
  };

  const handleDpadSurfaceUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dpadPointersRef.current.has(e.pointerId)) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    dpadPointersRef.current.delete(e.pointerId);
    syncDpadDirs();
  };

  const handleBriskDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (disabled || briskPointerIdRef.current !== null) return;
    e.stopPropagation();
    briskPointerIdRef.current = e.pointerId;
    briskHeldRef.current = true;
    setBriskHeld(true);
    triggerHaptic(hapticsOn, 9);
    syncBriskOutput();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  const handleBriskUpOrCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (briskPointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    briskPointerIdRef.current = null;
    briskHeldRef.current = false;
    setBriskHeld(false);
    syncBriskOutput();
  };

  const handleToolClick = (fn?: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!disabled) {
      triggerHaptic(hapticsOn, 7);
      fn?.();
    }
  };

  const padBoxClass = compactLandscape ? 'h-[108px] w-[108px]' : 'h-[118px] w-[118px]';
  const zoneSizeClass = compactLandscape ? 'h-[126px] w-[144px]' : 'h-[144px] w-[164px]';

  return (
    <div
      data-stage-ui="true"
      style={{ opacity: disabled ? 0.35 : opacityValue }}
      className={`pointer-events-none flex w-full items-end justify-between gap-2 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] transition-opacity ${
        leftHanded ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* Movement Cluster: Floating/Fixed Analog Thumbstick or 8-Way Slide D-Pad */}
      <div className="pointer-events-auto relative flex flex-col items-start gap-1.5">
        {settingsOpen && !disabled && (
          <div
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute bottom-full mb-2 z-20 flex min-w-[208px] flex-col gap-1.5 rounded-[8px] border border-[#2d3d52] bg-[#070c14]/96 p-2 shadow-2xl ${
              leftHanded ? 'right-0' : 'left-0'
            }`}
          >
            <button
              type="button"
              onClick={() => updatePrefs({ floatMode: !floatMode })}
              className="flex min-h-[38px] items-center justify-between gap-2 rounded-[5px] border border-[#223042] bg-[#0c1420] px-2.5 font-mono text-[10px] tracking-wider text-[#dce5ef] hover:border-[#d99b43]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-[#70c7c4]" />
                Stick Anchor
              </span>
              <span className="text-[#eab867]">{floatMode ? 'FLOAT' : 'FIXED'}</span>
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ mode: controlMode === 'stick' ? 'dpad' : 'stick' })}
              className="flex min-h-[38px] items-center justify-between gap-2 rounded-[5px] border border-[#223042] bg-[#0c1420] px-2.5 font-mono text-[10px] tracking-wider text-[#dce5ef] hover:border-[#d99b43]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Grid className="h-3.5 w-3.5 text-[#70c7c4]" />
                Input Pad
              </span>
              <span className="text-[#eab867]">{controlMode === 'stick' ? 'STICK' : 'D-PAD'}</span>
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ leftHanded: !leftHanded })}
              className="flex min-h-[38px] items-center justify-between gap-2 rounded-[5px] border border-[#223042] bg-[#0c1420] px-2.5 font-mono text-[10px] tracking-wider text-[#dce5ef] hover:border-[#d99b43]"
            >
              <span className="inline-flex items-center gap-1.5">
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#70c7c4]" />
                Handedness
              </span>
              <span className="text-[#eab867]">{leftHanded ? 'LEFT' : 'RIGHT'}</span>
            </button>
            <button
              type="button"
              onClick={() => updatePrefs({ opacityIdx: (prefs.opacityIdx + 1) % OPACITY_STEPS.length })}
              className="flex min-h-[38px] items-center justify-between gap-2 rounded-[5px] border border-[#223042] bg-[#0c1420] px-2.5 font-mono text-[10px] tracking-wider text-[#dce5ef] hover:border-[#d99b43]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-[#70c7c4]" />
                Opacity
              </span>
              <span className="text-[#eab867]">{Math.round(opacityValue * 100)}%</span>
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !hapticsOn;
                updatePrefs({ haptics: next });
                if (next) triggerHaptic(true, 10);
              }}
              className="flex min-h-[38px] items-center justify-between gap-2 rounded-[5px] border border-[#223042] bg-[#0c1420] px-2.5 font-mono text-[10px] tracking-wider text-[#dce5ef] hover:border-[#d99b43]"
            >
              <span className="inline-flex items-center gap-1.5">
                <Smartphone className="h-3.5 w-3.5 text-[#70c7c4]" />
                Haptics
              </span>
              <span className="text-[#eab867]">{hapticsOn ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        )}

        {controlMode === 'stick' ? (
          <div
            ref={zoneRef}
            role="application"
            aria-label="Analog movement thumbstick — drag to walk, push to outer amber ring to move briskly"
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUpOrCancel}
            onPointerCancel={handleStickUpOrCancel}
            onLostPointerCapture={handleStickUpOrCancel}
            onContextMenu={(e) => e.preventDefault()}
            className={`relative flex ${zoneSizeClass} touch-none select-none items-center justify-center`}
          >
            <div
              ref={padRef}
              style={{
                transform: floatMode
                  ? `translate3d(${stickAnchorShift.x}px, ${stickAnchorShift.y}px, 0)`
                  : undefined,
              }}
              className={`pointer-events-none relative flex ${padBoxClass} items-center justify-center rounded-full border transition-colors ${
                autoBriskActive
                  ? 'border-[#f7cf80] bg-[#161209]/88 shadow-[0_0_22px_rgba(247,207,128,0.32)]'
                  : engaged
                  ? 'border-[#70c7c4]/90 bg-[#09121b]/88 shadow-[0_0_18px_rgba(112,199,196,0.22)]'
                  : 'border-[#334155]/85 bg-[#06090e]/74'
              }`}
            >
              {/* Outer Auto-Brisk guide ring */}
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-[6px] rounded-full border border-dashed transition-opacity ${
                  autoBriskActive
                    ? 'border-[#f7cf80]/85 opacity-100'
                    : engaged
                    ? 'border-[#eab867]/40 opacity-85'
                    : 'border-[#475569]/35 opacity-55'
                }`}
              />

              {/* Live directional heading tick */}
              {engaged && (thumbOffset.x !== 0 || thumbOffset.y !== 0) && (
                <div
                  aria-hidden="true"
                  style={{ transform: `rotate(${headingDeg}deg)` }}
                  className="pointer-events-none absolute inset-0"
                >
                  <span
                    className={`absolute top-1/2 right-[2px] h-2.5 w-2.5 -translate-y-1/2 rotate-45 border-t-2 border-r-2 ${
                      autoBriskActive ? 'border-[#f7cf80]' : 'border-[#70c7c4]'
                    }`}
                  />
                </div>
              )}

              {/* Subtle cardinal markers */}
              <span className="pointer-events-none absolute top-1.5 font-mono text-[8px] text-[#64748b]">▲</span>
              <span className="pointer-events-none absolute bottom-1.5 font-mono text-[8px] text-[#64748b]">▼</span>
              <span className="pointer-events-none absolute left-1.5 font-mono text-[8px] text-[#64748b]">◀</span>
              <span className="pointer-events-none absolute right-1.5 font-mono text-[8px] text-[#64748b]">▶</span>

              {/* Tactile thumb puck (50x50px) */}
              <div
                style={{ transform: `translate3d(${thumbOffset.x}px, ${thumbOffset.y}px, 0)` }}
                className={`pointer-events-none flex h-[50px] w-[50px] items-center justify-center rounded-full border transition-shadow ${
                  autoBriskActive
                    ? 'border-[#fff0c2] bg-[#d99b43]/45 shadow-[0_0_16px_rgba(247,207,128,0.58)]'
                    : engaged
                    ? 'border-[#f7cf80] bg-[#d99b43]/32 shadow-[0_0_12px_rgba(247,207,128,0.4)]'
                    : 'border-[#70c7c4]/65 bg-[#0d1924]/92'
                }`}
              >
                {autoBriskActive && <Zap className="h-3.5 w-3.5 text-[#fff3d6]" />}
              </div>
            </div>
          </div>
        ) : (
          <div
            ref={dpadGridRef}
            role="group"
            aria-label="Continuous 8-way directional pad — tap or slide thumb across directions"
            onPointerDown={handleDpadSurfaceDown}
            onPointerMove={handleDpadSurfaceMove}
            onPointerUp={handleDpadSurfaceUpOrCancel}
            onPointerCancel={handleDpadSurfaceUpOrCancel}
            onLostPointerCapture={handleDpadSurfaceUpOrCancel}
            onContextMenu={(e) => e.preventDefault()}
            className="grid touch-none select-none grid-cols-3 grid-rows-3 gap-1"
          >
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border font-mono text-[9px] transition-colors ${
                dpadVisual.up && dpadVisual.left
                  ? 'border-[#f7cf80]/80 bg-[#d99b43]/22 text-[#f7dfad]'
                  : 'border-transparent text-transparent'
              }`}
            >
              ↖
            </span>
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border transition-colors ${
                dpadVisual.up
                  ? 'border-[#f7cf80] bg-[#d99b43]/38 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowUp className="h-5 w-5" />
            </div>
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border font-mono text-[9px] transition-colors ${
                dpadVisual.up && dpadVisual.right
                  ? 'border-[#f7cf80]/80 bg-[#d99b43]/22 text-[#f7dfad]'
                  : 'border-transparent text-transparent'
              }`}
            >
              ↗
            </span>

            <div
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border transition-colors ${
                dpadVisual.left
                  ? 'border-[#f7cf80] bg-[#d99b43]/38 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowLeft className="h-5 w-5" />
            </div>
            <span className="flex h-12 w-12 items-center justify-center rounded-[6px] border border-[#1e293b] bg-[#04070b]/60 font-mono text-[8px] text-[#64748b]">
              8-WAY
            </span>
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border transition-colors ${
                dpadVisual.right
                  ? 'border-[#f7cf80] bg-[#d99b43]/38 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowRight className="h-5 w-5" />
            </div>

            <span
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border font-mono text-[9px] transition-colors ${
                dpadVisual.down && dpadVisual.left
                  ? 'border-[#f7cf80]/80 bg-[#d99b43]/22 text-[#f7dfad]'
                  : 'border-transparent text-transparent'
              }`}
            >
              ↙
            </span>
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border transition-colors ${
                dpadVisual.down
                  ? 'border-[#f7cf80] bg-[#d99b43]/38 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowDown className="h-5 w-5" />
            </div>
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-[6px] border font-mono text-[9px] transition-colors ${
                dpadVisual.down && dpadVisual.right
                  ? 'border-[#f7cf80]/80 bg-[#d99b43]/22 text-[#f7dfad]'
                  : 'border-transparent text-transparent'
              }`}
            >
              ↘
            </span>
          </div>
        )}

        {/* Single compact anti-accidental controls tuner chip */}
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            setSettingsOpen((o) => !o);
          }}
          aria-expanded={settingsOpen}
          aria-label="Open touch control layout options"
          className={`inline-flex min-h-[30px] items-center gap-1.5 rounded-[5px] border px-2.5 py-0.5 font-mono text-[9px] tracking-[0.12em] uppercase transition-colors ${
            settingsOpen
              ? 'border-[#eab867] bg-[#1a1308]/95 text-[#f7dfad]'
              : 'border-[#243244] bg-[#06090e]/84 text-[#94a3b8] hover:text-[#f7cf80]'
          } ${leftHanded ? 'self-end' : 'self-start'}`}
        >
          <SlidersHorizontal className="h-2.5 w-2.5" />
          <span>{controlMode === 'stick' ? (floatMode ? 'Float' : 'Fixed') : 'D-Pad'}</span>
        </button>
      </div>

      {/* Right Cluster: Contextual Interact + Flashlight, Radio, Camera, Brisk (>=48x48px targets) */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        {canInteract && !disabled && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              triggerHaptic(hapticsOn, 12);
              onInteract();
            }}
            aria-label={interactLabel ?? 'Inspect'}
            className="inline-flex min-h-[48px] min-w-[48px] max-w-[210px] items-center justify-center gap-2 rounded-[8px] border border-[#eab867] bg-[#1a1308]/95 px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#f7dfad] shadow-xl active:bg-[#eab867] active:text-[#07090d]"
          >
            <Hand className="h-4 w-4 shrink-0" />
            <span className="truncate">{interactLabel ?? 'Inspect'}</span>
          </button>
        )}

        <div className="flex items-center gap-1.5">
          {onBriskChange && (
            <button
              type="button"
              aria-label="Hold to walk briskly"
              aria-pressed={briskHeld || autoBriskActive}
              onPointerDown={handleBriskDown}
              onPointerUp={handleBriskUpOrCancel}
              onPointerCancel={handleBriskUpOrCancel}
              onLostPointerCapture={handleBriskUpOrCancel}
              onContextMenu={(e) => e.preventDefault()}
              className={`flex h-12 w-12 touch-none select-none items-center justify-center rounded-full border transition-colors ${
                briskHeld || autoBriskActive
                  ? 'border-[#f7cf80] bg-[#d99b43]/40 text-[#fff3d6]'
                  : 'border-[#334155]/90 bg-[#06090e]/84 text-[#cbd5e1]'
              }`}
            >
              <Zap className="h-4 w-4" />
            </button>
          )}
          {onToggleFlashlight && (
            <button
              type="button"
              aria-label={flashlightOn ? 'Turn off flashlight' : 'Turn on flashlight'}
              aria-pressed={flashlightOn}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleToolClick(onToggleFlashlight)}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                flashlightOn
                  ? 'border-[#f7cf80] bg-[#2a1f0a]/95 text-[#f7dfad]'
                  : 'border-[#334155]/90 bg-[#06090e]/84 text-[#cbd5e1]'
              }`}
            >
              <Flashlight className="h-4 w-4" />
            </button>
          )}
          {onToggleRadio && (
            <button
              type="button"
              aria-label={radioOpen ? 'Close pocket radio' : 'Open pocket radio'}
              aria-pressed={radioOpen}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleToolClick(onToggleRadio)}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                radioOpen
                  ? 'border-[#70c7c4] bg-[#0a2326]/95 text-[#9ee0d8]'
                  : 'border-[#334155]/90 bg-[#06090e]/84 text-[#cbd5e1]'
              }`}
            >
              <Radio className="h-4 w-4" />
            </button>
          )}
          {onToggleCamera && (
            <button
              type="button"
              aria-label={cameraActive ? 'Close field camera' : 'Open field camera'}
              aria-pressed={cameraActive}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleToolClick(onToggleCamera)}
              className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                cameraActive
                  ? 'border-[#70c7c4] bg-[#0a2326]/95 text-[#9ee0d8]'
                  : 'border-[#334155]/90 bg-[#06090e]/84 text-[#cbd5e1]'
              }`}
            >
              <Camera className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
