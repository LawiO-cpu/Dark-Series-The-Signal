import { useEffect, useRef, useState } from 'react';

export type InputMode = 'keyboard' | 'gamepad' | 'touch';

export type GamepadAction =
  | 'confirm'
  | 'back'
  | 'radio'
  | 'flashlight'
  | 'pause'
  | 'prevTab'
  | 'nextTab'
  | 'up'
  | 'down'
  | 'left'
  | 'right';

export interface GamepadAxesSample {
  x: number;
  y: number;
  rx: number;
  ry: number;
  magnitude: number;
}

export interface UseGamepadOptions {
  enabled?: boolean;
  deadZone?: number;
  sensitivity?: number;
  onAction?: (action: GamepadAction) => void;
}

/** Pure helper: apply radial deadzone & sensitivity clamping to raw analog stick values. */
export function applyGamepadDeadZone(
  rawX: number,
  rawY: number,
  deadZone = 0.18,
  sensitivity = 1
): { x: number; y: number; magnitude: number } {
  const dz = Math.max(0.02, Math.min(0.45, deadZone));
  const sens = Math.max(0.5, Math.min(2.0, sensitivity));
  const mag = Math.hypot(rawX, rawY);
  if (!Number.isFinite(mag) || mag <= dz) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const scaled = Math.min(1, ((mag - dz) / (1 - dz)) * sens);
  const nx = (rawX / mag) * scaled;
  const ny = (rawY / mag) * scaled;
  return { x: nx, y: ny, magnitude: scaled };
}

/** Standard Mapping button indices (Xbox / PlayStation / Switch Pro compatible). */
const BUTTON_MAP: Record<number, GamepadAction> = {
  0: 'confirm',    // A / Cross
  1: 'back',       // B / Circle
  2: 'radio',      // X / Square
  3: 'flashlight', // Y / Triangle
  4: 'prevTab',    // LB / L1
  5: 'nextTab',    // RB / R1
  9: 'pause',      // Start / Options
  12: 'up',        // D-pad Up
  13: 'down',      // D-pad Down
  14: 'left',      // D-pad Left
  15: 'right',     // D-pad Right
};

/**
 * Lightweight browser Gamepad API hook with edge-triggered action dispatch,
 * deadzone scaling, disconnect handling, and automatic input-mode detection.
 */
export function useGamepad(options: UseGamepadOptions = {}) {
  const {
    enabled = true,
    deadZone = 0.18,
    sensitivity = 1,
    onAction,
  } = options;

  const [connected, setConnected] = useState(false);
  const [controllerName, setControllerName] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>('keyboard');
  const axesRef = useRef<GamepadAxesSample>({ x: 0, y: 0, rx: 0, ry: 0, magnitude: 0 });
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKey = () => setInputMode('keyboard');
    const onTouch = () => setInputMode('touch');
    window.addEventListener('keydown', onKey, { passive: true });
    window.addEventListener('touchstart', onTouch, { passive: true });
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('touchstart', onTouch);
    };
  }, []);

  useEffect(() => {
    if (!enabled || typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return;
    }

    const onConnected = (e: GamepadEvent) => {
      setConnected(true);
      setControllerName(e.gamepad.id || 'Standard Controller');
      setInputMode('gamepad');
    };
    const onDisconnected = () => {
      const pads = navigator.getGamepads().filter(Boolean);
      if (pads.length === 0) {
        setConnected(false);
        setControllerName(null);
      }
    };

    window.addEventListener('gamepadconnected', onConnected);
    window.addEventListener('gamepaddisconnected', onDisconnected);

    const prevButtons = new Set<number>();
    let prevStickDir: GamepadAction | null = null;
    let rafId = 0;

    const poll = () => {
      rafId = requestAnimationFrame(poll);
      const pads = navigator.getGamepads();
      const pad = pads.find((p): p is Gamepad => Boolean(p && p.connected));
      if (!pad) {
        axesRef.current = { x: 0, y: 0, rx: 0, ry: 0, magnitude: 0 };
        prevButtons.clear();
        prevStickDir = null;
        return;
      }

      if (!connected) {
        setConnected(true);
        setControllerName(pad.id || 'Standard Controller');
      }

      const left = applyGamepadDeadZone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, deadZone, sensitivity);
      const right = applyGamepadDeadZone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, deadZone, sensitivity);
      axesRef.current = { x: left.x, y: left.y, rx: right.x, ry: right.y, magnitude: left.magnitude };

      if (left.magnitude > 0.3 || right.magnitude > 0.3) {
        setInputMode('gamepad');
      }

      // Edge-triggered button actions
      pad.buttons.forEach((btn, idx) => {
        const action = BUTTON_MAP[idx];
        if (!action) return;
        const pressed = Boolean(btn?.pressed);
        if (pressed && !prevButtons.has(idx)) {
          prevButtons.add(idx);
          setInputMode('gamepad');
          onActionRef.current?.(action);
        } else if (!pressed && prevButtons.has(idx)) {
          prevButtons.delete(idx);
        }
      });

      // Edge-triggered cardinal stick direction for menus/lanes
      let stickDir: GamepadAction | null = null;
      if (Math.abs(left.y) > 0.65 && Math.abs(left.y) >= Math.abs(left.x)) {
        stickDir = left.y < 0 ? 'up' : 'down';
      } else if (Math.abs(left.x) > 0.65) {
        stickDir = left.x < 0 ? 'left' : 'right';
      }
      if (stickDir && stickDir !== prevStickDir) {
        onActionRef.current?.(stickDir);
      }
      prevStickDir = stickDir;
    };

    rafId = requestAnimationFrame(poll);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('gamepadconnected', onConnected);
      window.removeEventListener('gamepaddisconnected', onDisconnected);
    };
  }, [enabled, deadZone, sensitivity, connected]);

  return { connected, controllerName, inputMode, axesRef };
}
