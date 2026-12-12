import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Cloud, CloudUpload, Download, LogOut, Trash2 } from 'lucide-react';
import { auth, googleProvider } from '../../firebase';
import type { GameState } from '../../types/game';
import {
  deleteCloudSave,
  fetchCloudSave,
  parseCloudSaveRecord,
  saveProgressToCloud,
  type CloudSaveRecord,
} from '../../state/cloudSave';

export function CloudSaveCard({
  state,
  episodeCode,
  episodeTitle,
  casePct,
  onRestoreCloudState,
}: {
  state: GameState;
  episodeCode: string;
  episodeTitle: string;
  casePct: number;
  onRestoreCloudState: (restored: GameState) => void;
}) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudRecord, setCloudRecord] = useState<CloudSaveRecord | null>(null);
  const [loadingRemote, setLoadingRemote] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) {
      setCloudRecord(null);
      return;
    }
    let cancelled = false;
    setLoadingRemote(true);
    fetchCloudSave(user)
      .then((rec) => {
        if (!cancelled) setCloudRecord(rec);
      })
      .catch((err) => {
        if (!cancelled) {
          setFeedback({
            ok: false,
            text: err instanceof Error ? err.message : 'Unable to check cloud backup.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRemote(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  const handleSignIn = async () => {
    setAuthBusy(true);
    setFeedback(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Google Sign-In cancelled or blocked.',
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSyncToCloud = async () => {
    if (!user || syncing) return;
    setSyncing(true);
    setFeedback(null);
    setConfirmDelete(false);
    try {
      const saved = await saveProgressToCloud(user, state, episodeCode, episodeTitle, casePct);
      setCloudRecord(saved);
      setFeedback({
        ok: true,
        text: `Synced ${saved.episodeCode} (${saved.casePct}% case) to your private cloud slot.`,
      });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Cloud sync failed.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleRestoreFromCloud = () => {
    if (!cloudRecord) return;
    const parsed = parseCloudSaveRecord(cloudRecord);
    if (!parsed.ok) {
      setFeedback({ ok: false, text: parsed.error });
      return;
    }
    onRestoreCloudState(parsed.state);
  };

  const handleDeleteCloud = async () => {
    if (!user) return;
    setSyncing(true);
    setFeedback(null);
    try {
      await deleteCloudSave(user);
      setCloudRecord(null);
      setConfirmDelete(false);
      setFeedback({ ok: true, text: 'Cloud backup deleted. Local saves remain intact.' });
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'Could not delete cloud backup.',
      });
    } finally {
      setSyncing(false);
    }
  };

  const handleSignOut = async () => {
    setFeedback(null);
    setConfirmDelete(false);
    await signOut(auth);
  };

  return (
    <div className="border border-[#263447] bg-[#070b12] p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] text-[#eab867]">
          <Cloud className="h-3.5 w-3.5" />
          OPTIONAL CLOUD SAVE SYNC
        </span>
        {user && (
          <div className="flex items-center gap-2 font-mono text-[10px] text-[#9fb0c2]">
            <span className="max-w-[180px] truncate">{user.email}</span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex min-h-[28px] items-center gap-1 border border-[#3a2525] bg-[#160d0d] px-2 py-0.5 text-[#fca5a5] hover:border-[#ef4444]"
            >
              <LogOut className="h-3 w-3" />
              Sign Out
            </button>
          </div>
        )}
      </div>

      {!authReady ? (
        <p className="mt-2 font-mono text-xs text-[#939fae]">Checking sign-in state...</p>
      ) : !user ? (
        <div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-[#a9b4c2]">
            Playing anonymously on this device works offline automatically. Sign in with Google to back up and restore your save across devices.
          </p>
          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleSignIn()}
            className="min-h-[40px] shrink-0 border border-[#d99b43]/70 bg-[#141008] px-3.5 py-1.5 font-mono text-xs text-[#f7dfad] transition-colors touch-manipulation hover:bg-[#d99b43] hover:text-[#07090d] disabled:opacity-50 sm:min-h-[34px]"
          >
            {authBusy ? 'Signing In...' : 'Sign In with Google'}
          </button>
        </div>
      ) : !user.emailVerified ? (
        <p className="mt-2 font-mono text-xs text-[#e07b6b]">
          A verified email address is required to store private cloud saves.
        </p>
      ) : (
        <div className="mt-2.5 space-y-2.5">
          {loadingRemote ? (
            <p className="font-mono text-xs text-[#939fae]">Checking remote cloud slot...</p>
          ) : cloudRecord ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[#1d2836] bg-[#0b1018] px-3 py-2.5">
              <div className="min-w-0">
                <span className="font-mono text-[10px] text-[#70c7c4]">
                  CLOUD BACKUP · {new Date(cloudRecord.updatedAtMs).toLocaleString()}
                </span>
                <strong className="block truncate text-xs text-[#f0f4f8]">
                  {cloudRecord.playerName} · {cloudRecord.episodeCode} · {cloudRecord.episodeTitle}
                </strong>
                <small className="font-mono text-[10px] text-[#939fae]">
                  Cycle {cloudRecord.cycle} · Case {cloudRecord.casePct}%
                </small>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleRestoreFromCloud}
                  className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#5ba4a4]/70 bg-[#0d1d20] px-3 py-1 font-mono text-[11px] text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Load Cloud Save
                </button>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    aria-label="Delete cloud save"
                    className="inline-flex min-h-[36px] items-center gap-1 border border-[#3d2522] px-2.5 py-1 font-mono text-[11px] text-[#e07b6b] hover:border-[#ef4444]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={syncing}
                    onClick={() => void handleDeleteCloud()}
                    className="inline-flex min-h-[36px] items-center gap-1 border border-[#ef4444] bg-[#2a1114] px-2.5 py-1 font-mono text-[11px] text-[#fca5a5]"
                  >
                    Confirm Delete
                  </button>
                )}
              </div>
            </div>
          ) : (
            <p className="font-mono text-[11px] text-[#939fae]">
              No cloud save stored for this Google account yet.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={() => void handleSyncToCloud()}
              className="inline-flex min-h-[40px] items-center gap-1.5 border border-[#d99b43]/70 bg-[#141008] px-3.5 py-1.5 font-mono text-xs text-[#f7dfad] transition-colors touch-manipulation hover:bg-[#d99b43] hover:text-[#07090d] disabled:opacity-50 sm:min-h-[34px]"
            >
              <CloudUpload className="h-3.5 w-3.5" />
              {syncing ? 'Syncing...' : 'Sync Current Progress to Cloud'}
            </button>
            <span className="font-mono text-[10px] text-[#8c9bae]">
              Manual sync preserves local device progress
            </span>
          </div>
        </div>
      )}

      {feedback && (
        <p className={`mt-2 font-mono text-[11px] ${feedback.ok ? 'text-[#77c294]' : 'text-[#e07b6b]'}`}>
          {feedback.text}
        </p>
      )}
    </div>
  );
}
