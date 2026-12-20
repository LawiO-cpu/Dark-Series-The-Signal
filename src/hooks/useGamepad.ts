import { useEffect, useRef, useState } from 'react';

export type InputMode = 'keyboard' | 'gamepad' | 'touch';

export type GamepadAction =
  | 'confirm'
  | 'back'
  | 'radio'
  | 'flashlight'
  | 'pause'
  | 'select'
  | 'prevTab'
  | 'nextTab'
  | 'triggerLeft'
  | 'triggerRight'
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
  buttonMap?: Partial<Record<number, GamepadAction>>;
  onAction?: (action: GamepadAction) => void;
  onDisconnect?: () => void;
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
export const DEFAULT_GAMEPAD_BUTTON_MAP: Record<number, GamepadAction> = {
  0: 'confirm',      // A / Cross
  1: 'back',         // B / Circle
  2: 'radio',        // X / Square
  3: 'flashlight',   // Y / Triangle
  4: 'prevTab',      // LB / L1
  5: 'nextTab',      // RB / R1
  6: 'triggerLeft',  // LT / L2
  7: 'triggerRight', // RT / R2
  8: 'select',       // View / Share / Minus
  9: 'pause',        // Start / Options / Plus
  12: 'up',          // D-pad Up
  13: 'down',        // D-pad Down
  14: 'left',        // D-pad Left
  15: 'right',       // D-pad Right
};

/**
 * Single unified browser Gamepad API hook shared across exploration, overlays,
 * Orbit Arcade, Photo Mode, and the Signal Run teaser. Supports deadzone/sensitivity,
 * button remapping, disconnect callbacks, and automatic input-mode switching.
 */
export function useGamepad(options: UseGamepadOptions = {}) {
  const {
    enabled = true,
    deadZone = 0.18,
    sensitivity = 1,
    buttonMap,
    onAction,
    onDisconnect,
  } = options;

  const [connected, setConnected] = useState(false);
  const [controllerName, setControllerName] = useState<string | null>(null);
  const [inputMode, setInputMode] = useState<InputMode>('keyboard');
  const inputModeRef = useRef<InputMode>('keyboard');
  const setInputModeIfChanged = (next: InputMode) => {
    if (inputModeRef.current !== next) {
      inputModeRef.current = next;
      setInputMode(next);
    }
  };
  const axesRef = useRef<GamepadAxesSample>({ x: 0, y: 0, rx: 0, ry: 0, magnitude: 0 });
  const connectedRef = useRef(false);
  const onActionRef = useRef(onAction);
  onActionRef.current = onAction;
  const onDisconnectRef = useRef(onDisconnect);
  onDisconnectRef.current = onDisconnect;
  const buttonMapRef = useRef<Record<number, GamepadAction>>(DEFAULT_GAMEPAD_BUTTON_MAP);
  buttonMapRef.current = buttonMap
    ? ({ ...DEFAULT_GAMEPAD_BUTTON_MAP, ...buttonMap } as Record<number, GamepadAction>)
    : DEFAULT_GAMEPAD_BUTTON_MAP;

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKey = () => setInputModeIfChanged('keyboard');
    const onTouch = () => setInputModeIfChanged('touch');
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
      connectedRef.current = true;
      setConnected(true);
      setControllerName(e.gamepad.id || 'Standard Controller');
      setInputModeIfChanged('gamepad');
    };
    const onDisconnected = () => {
      const pads = navigator.getGamepads().filter((p): p is Gamepad => Boolean(p && p.connected));
      if (pads.length === 0) {
        connectedRef.current = false;
        axesRef.current = { x: 0, y: 0, rx: 0, ry: 0, magnitude: 0 };
        setConnected(false);
        setControllerName(null);
        setInputModeIfChanged('keyboard');
        onDisconnectRef.current?.();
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
        if (connectedRef.current) {
          connectedRef.current = false;
          setConnected(false);
          setControllerName(null);
          setInputModeIfChanged('keyboard');
          onDisconnectRef.current?.();
        }
        axesRef.current = { x: 0, y: 0, rx: 0, ry: 0, magnitude: 0 };
        prevButtons.clear();
        prevStickDir = null;
        return;
      }

      if (!connectedRef.current) {
        connectedRef.current = true;
        setConnected(true);
        setControllerName(pad.id || 'Standard Controller');
      }

      const left = applyGamepadDeadZone(pad.axes[0] ?? 0, pad.axes[1] ?? 0, deadZone, sensitivity);
      const right = applyGamepadDeadZone(pad.axes[2] ?? 0, pad.axes[3] ?? 0, deadZone, sensitivity);
      axesRef.current = { x: left.x, y: left.y, rx: right.x, ry: right.y, magnitude: left.magnitude };

      if (left.magnitude > 0.3 || right.magnitude > 0.3) {
        setInputModeIfChanged('gamepad');
      }

      const activeMap = buttonMapRef.current;
      pad.buttons.forEach((btn, idx) => {
        const action = activeMap[idx];
        if (!action) return;
        const pressed = Boolean(btn?.pressed || (typeof btn?.value === 'number' && btn.value > 0.55));
        if (pressed && !prevButtons.has(idx)) {
          prevButtons.add(idx);
          setInputModeIfChanged('gamepad');
          onActionRef.current?.(action);
        } else if (!pressed && prevButtons.has(idx)) {
          prevButtons.delete(idx);
        }
      });

      // Edge-triggered cardinal stick direction for menus/dialogues/lanes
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
  }, [enabled, deadZone, sensitivity]);

  return { connected, controllerName, inputMode, axesRef };
}
