import type { GameState, SaveSlot } from '../types/game';

const DB_NAME = 'signal1986_vault_v1';
const DB_VERSION = 1;
const STORE_NAME = 'kv';

const KEY_ACTIVE_STATE = 'activeState';
const KEY_SLOTS = 'slots';
const KEY_SNAPSHOTS = 'recoverySnapshots';
const MAX_RECOVERY_SNAPSHOTS = 5;
const DEDUPE_WINDOW_MS = 20_000;

export interface RecoverySnapshot {
  id: string;
  createdAtMs: number;
  createdAtLabel: string;
  reason: 'EPISODE_ENTER' | 'PUZZLE_SOLVED' | 'DECISION_MADE' | 'QUICK_SAVE' | 'PRE_RESTORE';
  reasonLabel: string;
  episodeCode: string;
  episodeTitle: string;
  casePct: number;
  state: GameState;
}

const REASON_LABELS: Record<RecoverySnapshot['reason'], string> = {
  EPISODE_ENTER: 'Entered episode',
  PUZZLE_SOLVED: 'Lock cleared',
  DECISION_MADE: 'Decision recorded',
  QUICK_SAVE: 'Quick save',
  PRE_RESTORE: 'Before restore',
};

let dbPromise: Promise<IDBDatabase | null> | null = null;

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

function openVaultDb(): Promise<IDBDatabase | null> {
  if (!hasIndexedDb()) return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase | null>((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        dbPromise = null;
        resolve(null);
      };
      req.onblocked = () => resolve(null);
    } catch {
      dbPromise = null;
      resolve(null);
    }
  });

  return dbPromise;
}

async function idbGet<T>(key: string): Promise<T | null> {
  const db = await openVaultDb();
  if (!db) return null;
  return new Promise<T | null>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet<T>(key: string, value: T): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(value, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

function cloneSafe<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export async function mirrorStateToVault(state: GameState): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    await idbSet(KEY_ACTIVE_STATE, cloneSafe(state));
  } catch {
    // ignore storage restrictions (e.g. private browsing quota)
  }
}

export async function mirrorSlotsToVault(slots: (SaveSlot | null)[]): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    await idbSet(KEY_SLOTS, cloneSafe(slots));
  } catch {
    // ignore storage restrictions
  }
}

export async function listRecoverySnapshots(): Promise<RecoverySnapshot[]> {
  const list = await idbGet<RecoverySnapshot[]>(KEY_SNAPSHOTS);
  if (!Array.isArray(list)) return [];
  return list
    .filter((item): item is RecoverySnapshot => Boolean(item && item.id && item.state))
    .sort((a, b) => b.createdAtMs - a.createdAtMs)
    .slice(0, MAX_RECOVERY_SNAPSHOTS);
}

export async function recordRecoverySnapshot(
  state: GameState,
  reason: RecoverySnapshot['reason'],
  episodeCode: string,
  episodeTitle: string,
  casePct: number
): Promise<RecoverySnapshot[]> {
  if (!hasIndexedDb()) return [];
  try {
    const existing = await listRecoverySnapshots();
    const now = Date.now();
    const newest = existing[0];
    if (
      newest &&
      newest.episodeCode === episodeCode &&
      newest.reason === reason &&
      now - newest.createdAtMs < DEDUPE_WINDOW_MS
    ) {
      const updated: RecoverySnapshot = {
        ...newest,
        createdAtMs: now,
        createdAtLabel: new Date(now).toLocaleString([], {
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        casePct,
        state: cloneSafe(state),
      };
      const next = [updated, ...existing.slice(1)].slice(0, MAX_RECOVERY_SNAPSHOTS);
      await idbSet(KEY_SNAPSHOTS, next);
      return next;
    }

    const entry: RecoverySnapshot = {
      id: `snap_${now}_${Math.random().toString(36).slice(2, 6)}`,
      createdAtMs: now,
      createdAtLabel: new Date(now).toLocaleString([], {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      reason,
      reasonLabel: REASON_LABELS[reason],
      episodeCode,
      episodeTitle,
      casePct,
      state: cloneSafe(state),
    };
    const next = [entry, ...existing].slice(0, MAX_RECOVERY_SNAPSHOTS);
    await idbSet(KEY_SNAPSHOTS, next);
    return next;
  } catch {
    return [];
  }
}

export async function loadVaultBackup(): Promise<{
  state: GameState | null;
  slots: (SaveSlot | null)[] | null;
}> {
  if (!hasIndexedDb()) return { state: null, slots: null };
  try {
    const [state, slots] = await Promise.all([
      idbGet<GameState>(KEY_ACTIVE_STATE),
      idbGet<(SaveSlot | null)[]>(KEY_SLOTS),
    ]);
    return {
      state: state && typeof state === 'object' ? state : null,
      slots: Array.isArray(slots) ? slots : null,
    };
  } catch {
    return { state: null, slots: null };
  }
}

export async function clearVaultStorage(): Promise<void> {
  const db = await openVaultDb();
  if (!db) return;
  return new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function requestPersistentStorage(): Promise<boolean | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage) return null;
    if (typeof navigator.storage.persisted === 'function') {
      const already = await navigator.storage.persisted();
      if (already) return true;
    }
    if (typeof navigator.storage.persist === 'function') {
      return await navigator.storage.persist();
    }
    return null;
  } catch {
    return null;
  }
}
