import type { User } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  type Timestamp,
} from 'firebase/firestore';
import { db } from '../firebase';
import { OperationType, handleFirestoreError } from '../firestoreErrors';
import { CLOUD_PAYLOAD_MAX_BYTES, SAVE_SCHEMA_VERSION } from '../config/appRelease';
import { computeSaveChecksum } from '../logic/saveIntegrity';
import type { GameState } from '../types/game';
import { parseImportedSave } from './gameReducer';

export interface CloudSaveRecord {
  uid: string;
  playerName: string;
  episodeCode: string;
  episodeTitle: string;
  casePct: number;
  cycle: number;
  payloadJson: string;
  updatedAtMs: number;
}

export function buildCompactCloudPayloadJson(state: GameState): string {
  // Checkpoints stay local-only to respect Firestore 300 KB doc ceiling & write cost.
  const compactState: GameState = {
    ...state,
    checkpoints: {},
    terminalHistory: (state.terminalHistory ?? []).slice(-60),
    discoveries: (state.discoveries ?? []).slice(0, 80),
  };
  const stateJson = JSON.stringify(compactState);
  const payload = {
    app: 'signal1986',
    version: SAVE_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    localUpdatedAtMs: Date.now(),
    checksum: computeSaveChecksum(stateJson),
    checkpointsLocalOnly: true,
    state: compactState,
  };
  let json = JSON.stringify(payload);
  if (json.length > CLOUD_PAYLOAD_MAX_BYTES) {
    // Secondary trim if player wrote very long dialogue transcripts
    const minimalState: GameState = {
      ...compactState,
      dialogueTranscripts: {},
      cycleHistory: (compactState.cycleHistory ?? []).slice(-4),
    };
    json = JSON.stringify({
      ...payload,
      checksum: computeSaveChecksum(JSON.stringify(minimalState)),
      state: minimalState,
    });
  }
  if (json.length < 10 || json.length > CLOUD_PAYLOAD_MAX_BYTES) {
    throw new Error('Save snapshot exceeds the 290 KB cloud storage safety cap.');
  }
  return json;
}

export async function fetchCloudSave(user: User): Promise<CloudSaveRecord | null> {
  if (!user.uid || !user.emailVerified) return null;
  const path = `user_saves/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'user_saves', user.uid));
    if (!snap.exists()) return null;
    const raw = snap.data() as Record<string, unknown>;
    const ts = raw.updatedAt as Timestamp | undefined;
    return {
      uid: String(raw.uid || user.uid),
      playerName: String(raw.playerName || 'Investigator'),
      episodeCode: String(raw.episodeCode || 'S1 · E1'),
      episodeTitle: String(raw.episodeTitle || 'Untitled'),
      casePct: typeof raw.casePct === 'number' ? raw.casePct : 0,
      cycle: typeof raw.cycle === 'number' ? raw.cycle : 1,
      payloadJson: String(raw.payloadJson || ''),
      // Never synthesize Date.now() for missing server timestamps (prevents stale cloud overwriting newer local saves)
      updatedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }
}

export async function saveProgressToCloud(
  user: User,
  state: GameState,
  episodeCode: string,
  episodeTitle: string,
  casePct: number,
): Promise<CloudSaveRecord> {
  if (!user.uid || !user.emailVerified) {
    throw new Error('A verified Google account is required for cloud sync.');
  }
  const safeUid = user.uid.replace(/[^a-zA-Z0-9_-]/g, '');
  if (safeUid !== user.uid || safeUid.length < 6 || safeUid.length > 128) {
    throw new Error('Invalid account identifier for cloud save path.');
  }

  const safePlayerName = (state.playerName || 'Investigator').trim().slice(0, 64) || 'Investigator';
  const safeEpCode =
    (episodeCode || 'S1E1').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 32) || 'S1E1';
  const safeEpTitle = (episodeTitle || 'Untitled').trim().slice(0, 120) || 'Untitled';
  const safeCasePct = Math.max(0, Math.min(100, Math.round(casePct || 0)));
  const safeCycle = Math.max(1, Math.min(99, Math.floor(state.cycleCount || 1)));
  const payloadJson = buildCompactCloudPayloadJson(state);

  const path = `user_saves/${user.uid}`;
  try {
    await setDoc(doc(db, 'user_saves', user.uid), {
      uid: user.uid,
      playerName: safePlayerName,
      episodeCode: safeEpCode,
      episodeTitle: safeEpTitle,
      casePct: safeCasePct,
      cycle: safeCycle,
      payloadJson,
      updatedAt: serverTimestamp(),
    });
    return {
      uid: user.uid,
      playerName: safePlayerName,
      episodeCode: safeEpCode,
      episodeTitle: safeEpTitle,
      casePct: safeCasePct,
      cycle: safeCycle,
      payloadJson,
      updatedAtMs: Date.now(),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function parseCloudSaveRecord(record: CloudSaveRecord) {
  return parseImportedSave(record.payloadJson);
}

export async function deleteCloudSave(user: User): Promise<void> {
  if (!user.uid || !user.emailVerified) return;
  const path = `user_saves/${user.uid}`;
  try {
    await deleteDoc(doc(db, 'user_saves', user.uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
