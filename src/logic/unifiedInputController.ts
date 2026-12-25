import type { CharacterInputState } from '../types/exploration';

export type UnifiedInputSource = 'none' | 'keyboard' | 'touch' | 'gamepad' | 'waypoint';

export interface AnalogVector {
  x: number;
  y: number;
  magnitude: number;
}

export interface UnifiedDirectionState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
}

export interface UnifiedInputSnapshot {
  keyboard: UnifiedDirectionState & { brisk: boolean };
  touchDigital: UnifiedDirectionState & { brisk: boolean };
  touchAnalog: AnalogVector;
  gamepad: AnalogVector & { brisk: boolean };
  waypoints: { x: number; depth: number }[];
  autoWalkBrisk: boolean;
  pendingTargetId: string | null;
}

export interface ResolvedMovementFrame {
  input: CharacterInputState;
  hasManualInput: boolean;
  cancelledWaypoints: boolean;
  source: UnifiedInputSource;
}

/**
 * Pure helper: applies radial dead zone and clamps output magnitude cleanly to [0..1]
 * while preserving exact direction angle.
 */
export function applyAnalogDeadZone(
  rawX: number,
  rawY: number,
  deadZone = 0.18,
  sensitivity = 1
): AnalogVector {
  const dz = Math.max(0.04, Math.min(0.45, deadZone));
  const sens = Math.max(0.5, Math.min(2.0, sensitivity));
  const mag = Math.hypot(rawX, rawY);
  if (!Number.isFinite(mag) || mag <= dz) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  const scaled = Math.min(1, ((mag - dz) / (1 - dz)) * sens);
  return {
    x: (rawX / mag) * scaled,
    y: (rawY / mag) * scaled,
    magnitude: scaled,
  };
}

/**
 * Pure helper: normalizes any 2D vector so diagonal input never exceeds unit speed.
 */
export function normalizeMoveVector(rawX: number, rawY: number): AnalogVector {
  const mag = Math.hypot(rawX, rawY);
  if (!Number.isFinite(mag) || mag < 0.001) {
    return { x: 0, y: 0, magnitude: 0 };
  }
  if (mag > 1) {
    return { x: rawX / mag, y: rawY / mag, magnitude: 1 };
  }
  return { x: rawX, y: rawY, magnitude: mag };
}

/**
 * Capability-based touch detection supporting portrait phones, landscape phones,
 * tablets, and touchscreen laptops rather than relying on CSS viewport width alone.
 */
export function detectTouchCapability(): {
  hasTouch: boolean;
  isCoarsePointer: boolean;
  anyCoarsePointer: boolean;
  maxTouchPoints: number;
} {
  if (typeof window === 'undefined') {
    return {
      hasTouch: false,
      isCoarsePointer: false,
      anyCoarsePointer: false,
      maxTouchPoints: 0,
    };
  }
  const isCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const anyCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(any-pointer: coarse)').matches;
  const maxTouchPoints =
    typeof navigator !== 'undefined' ? Math.max(0, navigator.maxTouchPoints ?? 0) : 0;
  const hasTouchEvent = 'ontouchstart' in window;
  const hasTouch = isCoarsePointer || anyCoarsePointer || maxTouchPoints > 0 || hasTouchEvent;
  return { hasTouch, isCoarsePointer, anyCoarsePointer, maxTouchPoints };
}

/**
 * Single authoritative input controller shared across keyboard, mouse click-to-walk,
 * touch analog/D-pad, and gamepad. Guarantees:
 * - Zero stuck movement on blur, visibilitychange, orientationchange, room transition, or modal open.
 * - Immediate cancellation of click-to-walk and autoWalkBrisk upon any manual input.
 * - Automatic clearing of autoWalkBrisk upon waypoint arrival, abort, or cancellation.
 * - Normalized diagonal movement and configurable radial dead zone.
 */
export class UnifiedInputController {
  private state: UnifiedInputSnapshot;
  private deadZone: number;
  private briskThreshold: number;

  constructor(options?: { deadZone?: number; briskThreshold?: number }) {
    this.deadZone = options?.deadZone ?? 0.18;
    this.briskThreshold = options?.briskThreshold ?? 0.88;
    this.state = this.createEmptyState();
  }

  private createEmptyState(): UnifiedInputSnapshot {
    return {
      keyboard: { left: false, right: false, up: false, down: false, brisk: false },
      touchDigital: { left: false, right: false, up: false, down: false, brisk: false },
      touchAnalog: { x: 0, y: 0, magnitude: 0 },
      gamepad: { x: 0, y: 0, magnitude: 0, brisk: false },
      waypoints: [],
      autoWalkBrisk: false,
      pendingTargetId: null,
    };
  }

  setDeadZone(deadZone: number): void {
    this.deadZone = Math.max(0.04, Math.min(0.45, deadZone));
  }

  setKeyboardDir(dir: 'left' | 'right' | 'up' | 'down', active: boolean): void {
    this.state.keyboard[dir] = active;
    if (active) this.cancelWaypoints();
  }

  setKeyboardBrisk(active: boolean): void {
    this.state.keyboard.brisk = active;
  }

  clearKeyboard(): void {
    this.state.keyboard = { left: false, right: false, up: false, down: false, brisk: false };
  }

  setTouchDigitalDir(dir: 'left' | 'right' | 'up' | 'down', active: boolean): void {
    this.state.touchDigital[dir] = active;
    if (active) this.cancelWaypoints();
  }

  setTouchBrisk(active: boolean): void {
    this.state.touchDigital.brisk = active;
  }

  setTouchAnalog(x: number, y: number, magnitude?: number): void {
    const safeX = Number.isFinite(x) ? x : 0;
    const safeY = Number.isFinite(y) ? y : 0;
    const clamped = normalizeMoveVector(safeX, safeY);
    const resolvedMag =
      magnitude !== undefined
        ? Number.isFinite(magnitude)
          ? Math.max(0, Math.min(1, magnitude))
          : 0
        : clamped.magnitude;
    if (!Number.isFinite(resolvedMag) || resolvedMag <= 0.001) {
      this.state.touchAnalog = { x: 0, y: 0, magnitude: 0 };
      return;
    }
    this.state.touchAnalog = { x: clamped.x, y: clamped.y, magnitude: resolvedMag };
    this.cancelWaypoints();
  }

  clearTouch(): void {
    this.state.touchDigital = { left: false, right: false, up: false, down: false, brisk: false };
    this.state.touchAnalog = { x: 0, y: 0, magnitude: 0 };
  }

  setGamepadSample(rawX: number, rawY: number, deadZone = this.deadZone, sensitivity = 1): void {
    const filtered = applyAnalogDeadZone(rawX, rawY, deadZone, sensitivity);
    this.state.gamepad = {
      ...filtered,
      brisk: filtered.magnitude >= this.briskThreshold,
    };
    if (filtered.magnitude > 0) {
      this.cancelWaypoints();
    }
  }

  setWaypoints(
    chain: { x: number; depth: number }[],
    options?: { brisk?: boolean; pendingTargetId?: string | null }
  ): void {
    this.state.waypoints = chain.map((pt) => ({ x: pt.x, depth: pt.depth }));
    this.state.autoWalkBrisk = chain.length > 0 && Boolean(options?.brisk);
    this.state.pendingTargetId = options?.pendingTargetId ?? null;
  }

  getWaypoints(): { x: number; depth: number }[] {
    return this.state.waypoints;
  }

  getPendingTargetId(): string | null {
    return this.state.pendingTargetId;
  }

  advanceWaypoint(): { remaining: { x: number; depth: number }[]; finishedTargetId: string | null } {
    if (this.state.waypoints.length === 0) {
      this.state.autoWalkBrisk = false;
      const doneId = this.state.pendingTargetId;
      this.state.pendingTargetId = null;
      return { remaining: [], finishedTargetId: doneId };
    }
    const rest = this.state.waypoints.slice(1);
    this.state.waypoints = rest;
    if (rest.length === 0) {
      // Never leave brisk active once a path completes
      this.state.autoWalkBrisk = false;
      const doneId = this.state.pendingTargetId;
      this.state.pendingTargetId = null;
      return { remaining: rest, finishedTargetId: doneId };
    }
    return { remaining: rest, finishedTargetId: null };
  }

  /** Cancels automatic click-to-walk immediately and clears brisk flag. */
  cancelWaypoints(): boolean {
    const hadAny =
      this.state.waypoints.length > 0 ||
      this.state.autoWalkBrisk ||
      this.state.pendingTargetId !== null;
    this.state.waypoints = [];
    this.state.autoWalkBrisk = false;
    this.state.pendingTargetId = null;
    return hadAny;
  }

  /** Full hard reset for focus loss, backgrounding, rotation, modal open, or room switch. */
  resetAll(): void {
    this.state = this.createEmptyState();
  }

  /** Snapshot-safe read for HUD or telemetry assertions. */
  getSnapshot(): UnifiedInputSnapshot {
    return {
      keyboard: { ...this.state.keyboard },
      touchDigital: { ...this.state.touchDigital },
      touchAnalog: { ...this.state.touchAnalog },
      gamepad: { ...this.state.gamepad },
      waypoints: this.state.waypoints.map((p) => ({ ...p })),
      autoWalkBrisk: this.state.autoWalkBrisk,
      pendingTargetId: this.state.pendingTargetId,
    };
  }

  /**
   * Resolves all input sources into a single normalized movement frame
   * consumed by `stepCharacterKinematics`.
   */
  resolveFrame(): ResolvedMovementFrame {
    const kb = this.state.keyboard;
    const td = this.state.touchDigital;
    const ta = this.state.touchAnalog;
    const gp = this.state.gamepad;

    const kbX = (kb.right ? 1 : 0) - (kb.left ? 1 : 0);
    const kbY = (kb.down ? 1 : 0) - (kb.up ? 1 : 0);
    const tdX = (td.right ? 1 : 0) - (td.left ? 1 : 0);
    const tdY = (td.down ? 1 : 0) - (td.up ? 1 : 0);

    const hasKb = kbX !== 0 || kbY !== 0;
    const hasTd = tdX !== 0 || tdY !== 0;
    const hasTa = ta.magnitude > 0.001;
    const hasGp = gp.magnitude > 0.001;

    let moveX = 0;
    let moveY = 0;
    let source: UnifiedInputSource = 'none';
    let brisk = false;

    if (hasKb) {
      const n = normalizeMoveVector(kbX, kbY);
      moveX = n.x;
      moveY = n.y;
      brisk = kb.brisk;
      source = 'keyboard';
    } else if (hasTa) {
      moveX = ta.x;
      moveY = ta.y;
      brisk = td.brisk || ta.magnitude >= this.briskThreshold;
      source = 'touch';
    } else if (hasTd) {
      const n = normalizeMoveVector(tdX, tdY);
      moveX = n.x;
      moveY = n.y;
      brisk = td.brisk;
      source = 'touch';
    } else if (hasGp) {
      moveX = gp.x;
      moveY = gp.y;
      brisk = gp.brisk;
      source = 'gamepad';
    }

    const hasManualInput = source !== 'none';
    const cancelledWaypoints = hasManualInput ? this.cancelWaypoints() : false;

    const activeWp = !hasManualInput ? this.state.waypoints[0] ?? null : null;
    if (!hasManualInput && activeWp) {
      source = 'waypoint';
      brisk = this.state.autoWalkBrisk;
    }

    const moveMagnitude = Math.min(1, Math.hypot(moveX, moveY));

    return {
      hasManualInput,
      cancelledWaypoints,
      source,
      input: {
        left: moveX < -0.15,
        right: moveX > 0.15,
        up: moveY < -0.15,
        down: moveY > 0.15,
        brisk,
        moveX,
        moveY,
        moveMagnitude,
        deadZone: this.deadZone,
        targetX: activeWp ? activeWp.x : null,
        targetDepth: activeWp ? activeWp.depth : null,
        waypoints: this.state.waypoints,
      },
    };
  }
}
