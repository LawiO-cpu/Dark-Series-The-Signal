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

const PAD_RADIUS = 32; // px travel radius inside thumb pad
const PREFS_KEY = 's86_touch_prefs_v1';
const OPACITY_STEPS = [0.6, 0.8, 1.0] as const;

interface StoredTouchPrefs {
  leftHanded: boolean;
  mode: TouchPadMode;
  opacityIdx: number;
}

function loadTouchPrefs(): StoredTouchPrefs {
  if (typeof window === 'undefined') {
    return { leftHanded: false, mode: 'stick', opacityIdx: 1 };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_KEY);
    if (!raw) return { leftHanded: false, mode: 'stick', opacityIdx: 1 };
    const parsed = JSON.parse(raw) as Partial<StoredTouchPrefs>;
    return {
      leftHanded: Boolean(parsed.leftHanded),
      mode: parsed.mode === 'dpad' ? 'dpad' : 'stick',
      opacityIdx:
        typeof parsed.opacityIdx === 'number' && parsed.opacityIdx >= 0 && parsed.opacityIdx < OPACITY_STEPS.length
          ? Math.floor(parsed.opacityIdx)
          : 1,
    };
  } catch {
    return { leftHanded: false, mode: 'stick', opacityIdx: 1 };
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

/**
 * Unified Touch Controls — v1.48.1
 * Responsive analog thumbstick + optional accessible D-pad, dedicated >=48px
 * contextual Interact, Flashlight, Radio, Camera & Brisk controls, multi-touch
 * pointer-ID isolation, left-handed flip, adjustable opacity, safe-area insets,
 * and guaranteed release on pointercancel, lostpointercapture, blur, pagehide,
 * visibilitychange, orientationchange, resize, or modal interruption.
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
  const padRef = useRef<HTMLDivElement | null>(null);
  const stickPointerIdRef = useRef<number | null>(null);
  const dpadPointersRef = useRef<Map<number, 'left' | 'right' | 'up' | 'down'>>(new Map());
  const briskPointerIdRef = useRef<number | null>(null);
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
  const [thumbOffset, setThumbOffset] = useState({ x: 0, y: 0 });
  const [engaged, setEngaged] = useState(false);
  const [briskHeld, setBriskHeld] = useState(false);
  const [dpadVisual, setDpadVisual] = useState({ left: false, right: false, up: false, down: false });

  const leftHanded = prefs.leftHanded;
  const controlMode = prefs.mode;
  const opacityValue = OPACITY_STEPS[prefs.opacityIdx] ?? 0.8;

  const updatePrefs = useCallback((patch: Partial<StoredTouchPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      saveTouchPrefs(next);
      return next;
    });
  }, []);

  const resetVisuals = useCallback(() => {
    setEngaged((prev) => (prev ? false : prev));
    setBriskHeld((prev) => (prev ? false : prev));
    setThumbOffset((prev) => (prev.x === 0 && prev.y === 0 ? prev : { x: 0, y: 0 }));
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
      briskPointerIdRef.current = null;
      resetVisuals();
      onAnalogMoveRef.current?.(0, 0, 0);
      onBriskChangeRef.current?.(false);
      emitDirs({ left: false, right: false, up: false, down: false });
      if (notifyReset) onResetInputsRef.current?.();
    },
    [emitDirs, resetVisuals]
  );

  // Guaranteed release when modal opens or puzzle starts
  useEffect(() => {
    if (disabled) releaseAllControls(true);
  }, [disabled, releaseAllControls]);

  // Switching between stick & D-pad must never carry stale pressed directions
  const prevControlModeRef = useRef<TouchPadMode>(controlMode);
  useEffect(() => {
    if (prevControlModeRef.current === controlMode) return;
    prevControlModeRef.current = controlMode;
    stickPointerIdRef.current = null;
    dpadPointersRef.current.clear();
    resetVisuals();
    onAnalogMoveRef.current?.(0, 0, 0);
    emitDirs({ left: false, right: false, up: false, down: false });
  }, [controlMode, emitDirs, resetVisuals]);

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
      // Clear refs & notify parent without firing React state setters during unmount
      stickPointerIdRef.current = null;
      dpadPointersRef.current.clear();
      briskPointerIdRef.current = null;
      onAnalogMoveRef.current?.(0, 0, 0);
      onBriskChangeRef.current?.(false);
      emitDirs({ left: false, right: false, up: false, down: false });
      onResetInputsRef.current?.();
    };
  }, [emitDirs, releaseAllControls]);

  const updateStickFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rawDx = (clientX - cx) / PAD_RADIUS;
      const rawDy = (clientY - cy) / PAD_RADIUS;
      const rawMag = Math.hypot(rawDx, rawDy);
      const clampedVisualMag = Math.min(1, rawMag);
      const vx = rawMag > 0 ? (rawDx / rawMag) * clampedVisualMag : 0;
      const vy = rawMag > 0 ? (rawDy / rawMag) * clampedVisualMag : 0;

      setThumbOffset({
        x: Math.round(vx * PAD_RADIUS),
        y: Math.round(vy * PAD_RADIUS),
      });

      const filtered = applyAnalogDeadZone(rawDx, rawDy, deadZone, sensitivity);
      onAnalogMove?.(filtered.x, filtered.y, filtered.magnitude);

      if (filtered.magnitude <= 0.001) {
        emitDirs({ left: false, right: false, up: false, down: false });
        return;
      }

      emitDirs({
        left: filtered.x < -0.28,
        right: filtered.x > 0.28,
        up: filtered.y < -0.34,
        down: filtered.y > 0.34,
      });
    },
    [deadZone, sensitivity, emitDirs, onAnalogMove]
  );

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || stickPointerIdRef.current !== null) return;
    e.stopPropagation();
    stickPointerIdRef.current = e.pointerId;
    setEngaged(true);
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
    setEngaged(false);
    setThumbOffset({ x: 0, y: 0 });
    onAnalogMove?.(0, 0, 0);
    emitDirs({ left: false, right: false, up: false, down: false });
  };

  const syncDpadDirs = useCallback(() => {
    const next = { left: false, right: false, up: false, down: false };
    dpadPointersRef.current.forEach((dir) => {
      next[dir] = true;
    });
    setDpadVisual(next);
    emitDirs(next);
  }, [emitDirs]);

  const handleDpadDown =
    (dir: 'left' | 'right' | 'up' | 'down') => (e: React.PointerEvent<HTMLButtonElement>) => {
      if (disabled) return;
      e.stopPropagation();
      dpadPointersRef.current.set(e.pointerId, dir);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if unavailable
      }
      syncDpadDirs();
    };

  const handleDpadUpOrCancel = (e: React.PointerEvent<HTMLButtonElement>) => {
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
    setBriskHeld(true);
    onBriskChange?.(true);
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
    setBriskHeld(false);
    onBriskChange?.(false);
  };

  const handleToolClick = (fn?: () => void) => (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (!disabled) fn?.();
  };

  const padBoxClass = compactLandscape ? 'h-24 w-24' : 'h-26 w-26';

  return (
    <div
      data-stage-ui="true"
      style={{ opacity: disabled ? 0.35 : opacityValue }}
      className={`pointer-events-none flex w-full items-end justify-between gap-2 pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] transition-opacity ${
        leftHanded ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* Left Cluster: Analog Thumbstick or Accessible D-Pad + quick layout controls */}
      <div className="pointer-events-auto flex flex-col items-center gap-1.5">
        {controlMode === 'stick' ? (
          <div
            ref={padRef}
            role="application"
            aria-label="Analog movement thumbstick — drag to walk, push far to move briskly"
            onPointerDown={handleStickDown}
            onPointerMove={handleStickMove}
            onPointerUp={handleStickUpOrCancel}
            onPointerCancel={handleStickUpOrCancel}
            onLostPointerCapture={handleStickUpOrCancel}
            className={`relative flex ${padBoxClass} touch-none select-none items-center justify-center rounded-full border transition-colors ${
              engaged
                ? 'border-[#eab867]/90 bg-[#09121b]/88 shadow-[0_0_18px_rgba(234,184,103,0.22)]'
                : 'border-[#334155]/85 bg-[#06090e]/78'
            }`}
          >
            {/* Cardinal ticks */}
            <span className="pointer-events-none absolute top-1.5 font-mono text-[8px] text-[#64748b]">▲</span>
            <span className="pointer-events-none absolute bottom-1.5 font-mono text-[8px] text-[#64748b]">▼</span>
            <span className="pointer-events-none absolute left-1.5 font-mono text-[8px] text-[#64748b]">◀</span>
            <span className="pointer-events-none absolute right-1.5 font-mono text-[8px] text-[#64748b]">▶</span>

            {/* Tactile thumb puck (48x48px) */}
            <div
              style={{ transform: `translate3d(${thumbOffset.x}px, ${thumbOffset.y}px, 0)` }}
              className={`pointer-events-none h-12 w-12 rounded-full border transition-shadow ${
                engaged
                  ? 'border-[#f7cf80] bg-[#d99b43]/35 shadow-[0_0_12px_rgba(247,207,128,0.45)]'
                  : 'border-[#70c7c4]/65 bg-[#0d1924]/92'
              }`}
            />
          </div>
        ) : (
          <div
            role="group"
            aria-label="Accessible directional pad"
            className="grid grid-cols-3 grid-rows-3 gap-1"
          >
            <span />
            <button
              type="button"
              aria-label="Move up"
              onPointerDown={handleDpadDown('up')}
              onPointerUp={handleDpadUpOrCancel}
              onPointerCancel={handleDpadUpOrCancel}
              onLostPointerCapture={handleDpadUpOrCancel}
              className={`flex h-12 w-12 touch-none select-none items-center justify-center rounded-[6px] border ${
                dpadVisual.up
                  ? 'border-[#f7cf80] bg-[#d99b43]/35 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <span />

            <button
              type="button"
              aria-label="Move left"
              onPointerDown={handleDpadDown('left')}
              onPointerUp={handleDpadUpOrCancel}
              onPointerCancel={handleDpadUpOrCancel}
              onLostPointerCapture={handleDpadUpOrCancel}
              className={`flex h-12 w-12 touch-none select-none items-center justify-center rounded-[6px] border ${
                dpadVisual.left
                  ? 'border-[#f7cf80] bg-[#d99b43]/35 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <span className="flex h-12 w-12 items-center justify-center rounded-[6px] border border-[#1e293b] bg-[#04070b]/60 font-mono text-[8px] text-[#475569]">
              PAD
            </span>
            <button
              type="button"
              aria-label="Move right"
              onPointerDown={handleDpadDown('right')}
              onPointerUp={handleDpadUpOrCancel}
              onPointerCancel={handleDpadUpOrCancel}
              onLostPointerCapture={handleDpadUpOrCancel}
              className={`flex h-12 w-12 touch-none select-none items-center justify-center rounded-[6px] border ${
                dpadVisual.right
                  ? 'border-[#f7cf80] bg-[#d99b43]/35 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowRight className="h-5 w-5" />
            </button>

            <span />
            <button
              type="button"
              aria-label="Move down"
              onPointerDown={handleDpadDown('down')}
              onPointerUp={handleDpadUpOrCancel}
              onPointerCancel={handleDpadUpOrCancel}
              onLostPointerCapture={handleDpadUpOrCancel}
              className={`flex h-12 w-12 touch-none select-none items-center justify-center rounded-[6px] border ${
                dpadVisual.down
                  ? 'border-[#f7cf80] bg-[#d99b43]/35 text-[#fff0d0]'
                  : 'border-[#334155] bg-[#06090e]/85 text-[#cbd5e1]'
              }`}
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <span />
          </div>
        )}

        {/* Compact touch preference bar: Handedness, Stick/D-Pad, Opacity */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              updatePrefs({ leftHanded: !leftHanded });
            }}
            aria-label="Swap left-handed and right-handed control layout"
            className="inline-flex min-h-[28px] items-center gap-1 rounded-[4px] border border-[#243244] bg-[#06090e]/84 px-2 py-0.5 font-mono text-[9px] tracking-wider text-[#94a3b8] hover:text-[#f7cf80]"
          >
            <ArrowLeftRight className="h-2.5 w-2.5" />
            {leftHanded ? 'Right' : 'Left'}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              updatePrefs({ mode: controlMode === 'stick' ? 'dpad' : 'stick' });
            }}
            aria-label="Toggle between analog thumbstick and D-pad"
            className="inline-flex min-h-[28px] items-center gap-1 rounded-[4px] border border-[#243244] bg-[#06090e]/84 px-2 py-0.5 font-mono text-[9px] tracking-wider text-[#94a3b8] hover:text-[#70c7c4]"
          >
            <Grid className="h-2.5 w-2.5" />
            {controlMode === 'stick' ? 'D-Pad' : 'Stick'}
          </button>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              updatePrefs({ opacityIdx: (prefs.opacityIdx + 1) % OPACITY_STEPS.length });
            }}
            aria-label={`Control opacity ${Math.round(opacityValue * 100)} percent`}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-[4px] border border-[#243244] bg-[#06090e]/84 px-1.5 py-0.5 font-mono text-[9px] text-[#94a3b8] hover:text-[#f7cf80]"
          >
            <Eye className="h-2.5 w-2.5" />
            {Math.round(opacityValue * 100)}%
          </button>
        </div>
      </div>

      {/* Right Cluster: Contextual Interact + Flashlight, Radio, Camera, Brisk (>=48x48px targets) */}
      <div className="pointer-events-auto flex flex-col items-end gap-1.5">
        {canInteract && !disabled && (
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            aria-label={interactLabel ?? 'Inspect'}
            className="inline-flex min-h-[48px] min-w-[48px] max-w-[200px] items-center justify-center gap-2 rounded-[8px] border border-[#eab867] bg-[#1a1308]/95 px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#f7dfad] shadow-xl active:bg-[#eab867] active:text-[#07090d]"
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
              aria-pressed={briskHeld}
              onPointerDown={handleBriskDown}
              onPointerUp={handleBriskUpOrCancel}
              onPointerCancel={handleBriskUpOrCancel}
              onLostPointerCapture={handleBriskUpOrCancel}
              className={`flex h-12 w-12 touch-none select-none items-center justify-center rounded-full border transition-colors ${
                briskHeld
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
