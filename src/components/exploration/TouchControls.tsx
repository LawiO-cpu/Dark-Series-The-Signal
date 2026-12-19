import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeftRight, Hand } from 'lucide-react';

export interface TouchControlsProps {
  canInteract: boolean;
  interactLabel?: string;
  /** Clears active movement immediately when modals, puzzles, or tab switches occur. */
  disabled?: boolean;
  /** Configurable radial deadzone (0.08..0.45). Default: 0.18 */
  deadZone?: number;
  /** Configurable sensitivity multiplier (0.6..1.6). Default: 1.0 */
  sensitivity?: number;
  onDirectionChange: (dir: 'left' | 'right' | 'up' | 'down', active: boolean) => void;
  onInteract: () => void;
}

const PAD_RADIUS = 32; // px travel radius inside 96x96 thumb zone

/**
 * Touch Controls 2.0 — Pocket Blackwood (v1.47.2)
 * Thumb-friendly virtual joystick with pointer capture, multi-touch isolation,
 * deadzone/sensitivity tuning, optional left/right-handed flip, and guaranteed
 * release on pointercancel, blur, orientation change, or modal interruption.
 */
export function TouchControls({
  canInteract,
  interactLabel,
  disabled = false,
  deadZone = 0.18,
  sensitivity = 1.0,
  onDirectionChange,
  onInteract,
}: TouchControlsProps) {
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const activeDirsRef = useRef({ left: false, right: false, up: false, down: false });

  const [thumbOffset, setThumbOffset] = useState({ x: 0, y: 0 });
  const [engaged, setEngaged] = useState(false);
  const [leftHanded, setLeftHanded] = useState(false);

  const emitDirs = useCallback(
    (next: { left: boolean; right: boolean; up: boolean; down: boolean }) => {
      (['left', 'right', 'up', 'down'] as const).forEach((d) => {
        if (activeDirsRef.current[d] !== next[d]) {
          activeDirsRef.current[d] = next[d];
          onDirectionChange(d, next[d]);
        }
      });
    },
    [onDirectionChange]
  );

  const releaseStick = useCallback(() => {
    activePointerIdRef.current = null;
    setEngaged(false);
    setThumbOffset({ x: 0, y: 0 });
    emitDirs({ left: false, right: false, up: false, down: false });
  }, [emitDirs]);

  // Guaranteed release when modal opens, app loses focus, or orientation changes
  useEffect(() => {
    if (disabled) releaseStick();
  }, [disabled, releaseStick]);

  useEffect(() => {
    const onAbort = () => releaseStick();
    window.addEventListener('blur', onAbort);
    window.addEventListener('orientationchange', onAbort);
    window.addEventListener('resize', onAbort);
    document.addEventListener('visibilitychange', onAbort);
    return () => {
      window.removeEventListener('blur', onAbort);
      window.removeEventListener('orientationchange', onAbort);
      window.removeEventListener('resize', onAbort);
      document.removeEventListener('visibilitychange', onAbort);
      releaseStick();
    };
  }, [releaseStick]);

  const updateFromClientPos = useCallback(
    (clientX: number, clientY: number) => {
      const pad = padRef.current;
      if (!pad) return;
      const rect = pad.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const rawDx = ((clientX - cx) / PAD_RADIUS) * sensitivity;
      const rawDy = ((clientY - cy) / PAD_RADIUS) * sensitivity;
      const mag = Math.hypot(rawDx, rawDy);
      const clampedMag = Math.min(1, mag);
      const nx = mag > 0 ? rawDx / mag : 0;
      const ny = mag > 0 ? rawDy / mag : 0;

      setThumbOffset({
        x: Math.round(nx * clampedMag * PAD_RADIUS),
        y: Math.round(ny * clampedMag * PAD_RADIUS),
      });

      const dz = Math.max(0.08, Math.min(0.45, deadZone));
      if (clampedMag < dz) {
        emitDirs({ left: false, right: false, up: false, down: false });
        return;
      }

      emitDirs({
        left: nx < -0.35,
        right: nx > 0.35,
        up: ny < -0.45,
        down: ny > 0.45,
      });
    },
    [deadZone, sensitivity, emitDirs]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || activePointerIdRef.current !== null) return;
    e.stopPropagation();
    activePointerIdRef.current = e.pointerId;
    setEngaged(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Fallback if capture unavailable
    }
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    updateFromClientPos(e.clientX, e.clientY);
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    releaseStick();
  };

  return (
    <div
      data-stage-ui="true"
      className={`pointer-events-none flex items-end gap-3 pb-[env(safe-area-inset-bottom)] ${
        leftHanded ? 'flex-row-reverse' : 'flex-row'
      }`}
    >
      {/* Large Thumb-Friendly Virtual Joystick (96x96px outer pad, 44x44px puck) */}
      <div className="pointer-events-auto relative flex flex-col items-center gap-1">
        <div
          ref={padRef}
          role="application"
          aria-label="Movement joystick — drag to walk"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onLostPointerCapture={handlePointerUpOrCancel}
          className={`relative flex h-24 w-24 touch-none select-none items-center justify-center rounded-full border transition-colors ${
            engaged
              ? 'border-[#eab867]/85 bg-[#09121b]/88 shadow-[0_0_18px_rgba(234,184,103,0.22)]'
              : 'border-[#334155]/85 bg-[#06090e]/76'
          } ${disabled ? 'opacity-40' : ''}`}
        >
          {/* Subtle cardinal ticks */}
          <span className="pointer-events-none absolute top-1.5 text-[8px] font-mono text-[#64748b]">▲</span>
          <span className="pointer-events-none absolute bottom-1.5 text-[8px] font-mono text-[#64748b]">▼</span>
          <span className="pointer-events-none absolute left-1.5 text-[8px] font-mono text-[#64748b]">◀</span>
          <span className="pointer-events-none absolute right-1.5 text-[8px] font-mono text-[#64748b]">▶</span>

          {/* Tactile thumb puck */}
          <div
            style={{ transform: `translate3d(${thumbOffset.x}px, ${thumbOffset.y}px, 0)` }}
            className={`pointer-events-none h-11 w-11 rounded-full border transition-shadow ${
              engaged
                ? 'border-[#f7cf80] bg-[#d99b43]/35 shadow-[0_0_12px_rgba(247,207,128,0.45)]'
                : 'border-[#70c7c4]/65 bg-[#0d1924]/92'
            }`}
          />
        </div>
        <button
          type="button"
          onClick={() => setLeftHanded((h) => !h)}
          aria-label="Swap joystick and interact button handedness"
          className="inline-flex min-h-[24px] items-center gap-1 bg-[#06090e]/80 px-2 py-0.5 font-mono text-[9px] tracking-wider text-[#94a3b8] hover:text-[#f7cf80]"
        >
          <ArrowLeftRight className="h-2.5 w-2.5" />
          {leftHanded ? 'Right' : 'Left'}
        </button>
      </div>

      {/* Primary Contextual Interact Target (>= 48px touch target) */}
      {canInteract && !disabled && (
        <button
          type="button"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            onInteract();
          }}
          className="pointer-events-auto inline-flex min-h-[48px] min-w-[48px] max-w-[190px] items-center gap-2 border border-[#eab867] bg-[#1a1308]/95 px-3.5 py-2.5 font-mono text-[11px] font-semibold text-[#f7dfad] shadow-xl active:bg-[#eab867] active:text-[#07090d]"
        >
          <Hand className="h-4 w-4 shrink-0" />
          <span className="truncate">{interactLabel ?? 'Inspect'}</span>
        </button>
      )}
    </div>
  );
}
