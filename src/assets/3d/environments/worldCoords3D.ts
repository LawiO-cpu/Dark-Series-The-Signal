export const WORLD_X_MIN_PCT = 0;
export const WORLD_X_MAX_PCT = 100;
export const WORLD_X_SCALE = 0.28; // xPct 0..100 -> -14m..+14m (28m span)
export const WORLD_Z_DEPTH = 4.4; // depth 0..1 -> -2.2m..+2.2m (4.4m span)

/** Shared physical locomotion constants (meters & seconds) across 3D and 2.5D. */
export const WALK_SPEED_MPS = 3.4;
export const BRISK_SPEED_MPS = 5.0;
export const ACCEL_MPS2 = 24.0;
export const DECEL_MPS2 = 28.0;
export const REVERSE_ACCEL_MPS2 = 38.0;
export const PLAYER_RADIUS_M = 0.28;

const OUTDOOR_ROOMS = new Set(['bend', 'treeline', 'door', 'rafters', 'mast']);

export function isOutdoorRoom(roomId: string): boolean {
  return OUTDOOR_ROOMS.has(roomId);
}

/** Converts a world-percentage displacement into physical horizontal distance (meters). */
export function worldDisplacementMeters(dxPct: number, dDepth: number): number {
  return Math.hypot(dxPct * WORLD_X_SCALE, dDepth * WORLD_Z_DEPTH);
}

/**
 * Deterministic terrain elevation shared across all 15 episodes & 23 rooms.
 * Preserves River Road (`bend`, `treeline`) contours exactly while keeping
 * interior/underground floors crisp and grounded at y = 0.
 */
export function groundHeightAt(x: number, z: number, roomId: string): number {
  if (roomId === 'bend') {
    if (z < -2.35) {
      const bank = Math.min(2.2, (-2.35 - z) * 0.24);
      return bank + Math.sin(x * 0.28) * 0.08;
    }
    if (z < -0.22) {
      return 0.045 + Math.sin(x * 0.4) * 0.008;
    }
    if (z > 2.35) {
      return -0.22 + Math.cos(x * 0.35) * 0.05;
    }
    return Math.max(0, 0.03 - Math.abs(z - 0.85) * 0.018);
  }

  if (roomId === 'treeline') {
    if (z < -2.1) {
      return Math.min(2.4, (-2.1 - z) * 0.28) + Math.sin(x * 0.33) * 0.09;
    }
    return Math.sin(x * 0.25 + z * 0.5) * 0.025;
  }

  if (roomId === 'door' || roomId === 'rafters') {
    // Forest shed exterior clearing: gentle pine floor rise behind rear bank
    if (z < -2.25) {
      return Math.min(1.8, (-2.25 - z) * 0.24) + Math.sin(x * 0.3) * 0.07;
    }
    return Math.sin(x * 0.22 + z * 0.4) * 0.018;
  }

  if (roomId === 'mast') {
    // 1920 Ridge Broadcast Mast timber deck + rocky dropoff behind
    if (z < -2.2) {
      return -Math.min(1.4, (-2.2 - z) * 0.22);
    }
    return 0.04;
  }

  if (!OUTDOOR_ROOMS.has(roomId)) {
    // Crisp interior / tunnel / bunker floor plane
    return 0;
  }

  return 0;
}

export function worldPctTo3D(
  xPct: number,
  depth: number,
  roomId: string
): { x: number; y: number; z: number } {
  const x = (xPct - 50) * WORLD_X_SCALE;
  const z = (depth - 0.5) * WORLD_Z_DEPTH;
  const y = groundHeightAt(x, z, roomId);
  return { x, y, z };
}

export function threeDToWorldPct(x3d: number, z3d: number): { xPct: number; depth: number } {
  const xPct = Math.max(2, Math.min(98, x3d / WORLD_X_SCALE + 50));
  const depth = Math.max(0.08, Math.min(0.95, z3d / WORLD_Z_DEPTH + 0.5));
  return { xPct, depth };
}
