import { MIN_SUPPORTED_SAVE_SCHEMA, SAVE_SCHEMA_VERSION } from '../config/appRelease';

export type SaveConflictResolution = 'keep_local' | 'use_cloud' | 'prompt_user';

export interface SaveProgressFingerprint {
  cycle: number;
  casePct: number;
  completedEpisodes: number;
  updatedAtMs: number;
  source: 'local' | 'cloud';
}

export interface SaveInspectionResult {
  valid: boolean;
  recoverable: boolean;
  incompatibleFutureSchema: boolean;
  schemaVersion: number;
  checksumValid: boolean | null;
  exportedAt: string | null;
  reason: string | null;
}

export type StorageErrorKind = 'quota_exceeded' | 'permission_denied' | 'unavailable' | 'unknown';

/** Fast deterministic FNV-1a 32-bit hex checksum for save corruption detection. */
export function computeSaveChecksum(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Inspect serialized save JSON without mutating or deleting incompatible records.
 * Distinguishes malformed JSON, unsupported future schema versions, and checksum drift.
 */
export function validateAndInspectSave(rawJson: string): SaveInspectionResult {
  if (typeof rawJson !== 'string' || rawJson.trim().length < 2) {
    return {
      valid: false,
      recoverable: false,
      incompatibleFutureSchema: false,
      schemaVersion: 0,
      checksumValid: null,
      exportedAt: null,
      reason: 'Save data is empty or truncated.',
    };
  }

  let parsed: Record<string, unknown>;
  try {
    const val = JSON.parse(rawJson);
    if (!val || typeof val !== 'object' || Array.isArray(val)) {
      return {
        valid: false,
        recoverable: false,
        incompatibleFutureSchema: false,
        schemaVersion: 0,
        checksumValid: null,
        exportedAt: null,
        reason: 'Save file does not contain a valid JSON object.',
      };
    }
    parsed = val as Record<string, unknown>;
  } catch {
    return {
      valid: false,
      recoverable: false,
      incompatibleFutureSchema: false,
      schemaVersion: 0,
      checksumValid: null,
      exportedAt: null,
      reason: 'Save file appears corrupted or cut off mid-write.',
    };
  }

  const schemaVersion = typeof parsed.version === 'number' && Number.isFinite(parsed.version)
    ? Math.floor(parsed.version)
    : 1;
  const exportedAt = typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null;

  if (schemaVersion > SAVE_SCHEMA_VERSION) {
    return {
      valid: false,
      recoverable: false,
      incompatibleFutureSchema: true,
      schemaVersion,
      checksumValid: null,
      exportedAt,
      reason: `This save uses newer schema v${schemaVersion} (supported up to v${SAVE_SCHEMA_VERSION}). Update the app rather than deleting it.`,
    };
  }

  if (schemaVersion < MIN_SUPPORTED_SAVE_SCHEMA) {
    return {
      valid: false,
      recoverable: false,
      incompatibleFutureSchema: false,
      schemaVersion,
      checksumValid: null,
      exportedAt,
      reason: `Unsupported legacy save schema v${schemaVersion}.`,
    };
  }

  const stateCandidate =
    parsed.state && typeof parsed.state === 'object' && !Array.isArray(parsed.state)
      ? parsed.state
      : parsed;

  if (!stateCandidate || typeof stateCandidate !== 'object') {
    return {
      valid: false,
      recoverable: false,
      incompatibleFutureSchema: false,
      schemaVersion,
      checksumValid: null,
      exportedAt,
      reason: 'Save payload is missing its game state.',
    };
  }

  let checksumValid: boolean | null = null;
  if (typeof parsed.checksum === 'string' && parsed.state && typeof parsed.state === 'object') {
    try {
      const actual = computeSaveChecksum(JSON.stringify(parsed.state));
      checksumValid = actual === parsed.checksum;
    } catch {
      checksumValid = false;
    }
  }

  if (checksumValid === false) {
    return {
      valid: false,
      recoverable: true,
      incompatibleFutureSchema: false,
      schemaVersion,
      checksumValid: false,
      exportedAt,
      reason: 'Integrity checksum mismatch detected. Backup or review before overwriting local progress.',
    };
  }

  return {
    valid: true,
    recoverable: true,
    incompatibleFutureSchema: false,
    schemaVersion,
    checksumValid,
    exportedAt,
    reason: null,
  };
}

/**
 * Non-destructive conflict resolution between local and cloud saves.
 * Never silently overwrites a newer or further-along local save with an older/undated cloud save.
 */
export function resolveSaveConflict(
  local: SaveProgressFingerprint,
  cloud: SaveProgressFingerprint
): SaveConflictResolution {
  // Undated or zero-timestamp cloud records must never silently overwrite local data
  if (cloud.updatedAtMs <= 0 && local.updatedAtMs > 0) {
    return 'keep_local';
  }
  if (local.updatedAtMs <= 0 && cloud.updatedAtMs > 0) {
    return 'use_cloud';
  }

  // Strongly prefer higher Second Cycle runs when timestamps are close or ambiguous
  if (local.cycle > cloud.cycle && local.updatedAtMs >= cloud.updatedAtMs - 60_000) {
    return 'keep_local';
  }
  if (cloud.cycle > local.cycle && cloud.updatedAtMs >= local.updatedAtMs - 60_000) {
    return 'use_cloud';
  }

  const timeDiffMs = local.updatedAtMs - cloud.updatedAtMs;
  // Clear winner (> 2 minutes newer) AND not regressing on completion progress
  if (timeDiffMs > 120_000 && local.casePct >= cloud.casePct && local.completedEpisodes >= cloud.completedEpisodes) {
    return 'keep_local';
  }
  if (timeDiffMs < -120_000 && cloud.casePct >= local.casePct && cloud.completedEpisodes >= local.completedEpisodes) {
    return 'use_cloud';
  }

  // Divergent progress (e.g. one device is newer while the other is further ahead) -> ask player
  return 'prompt_user';
}

export function classifyStorageError(err: unknown): {
  kind: StorageErrorKind;
  userMessage: string;
} {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const name = err instanceof Error ? err.name : '';
  if (/QuotaExceededError|quota/i.test(name) || /quota/i.test(msg)) {
    return {
      kind: 'quota_exceeded',
      userMessage: 'Browser storage is full. Export a JSON backup save or clear unused site data.',
    };
  }
  if (/SecurityError|Access denied|permission/i.test(name) || /security|permission/i.test(msg)) {
    return {
      kind: 'permission_denied',
      userMessage: 'Browser privacy settings blocked local saves. Export a JSON backup before closing.',
    };
  }
  if (typeof window === 'undefined' || !('localStorage' in window)) {
    return {
      kind: 'unavailable',
      userMessage: 'Local storage is unavailable in this session.',
    };
  }
  return {
    kind: 'unknown',
    userMessage: 'Unable to update local save. Your previous backup snapshot remains intact.',
  };
}
