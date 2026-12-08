import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ARCHIVE_CATEGORIES_LIST,
  SignalOsStatusTag,
} from './signalOsUiHelpers';
import {
  CLASSIFIED_ARCHIVE_RECORDS,
  CLEARANCE_META,
  SIGNAL_OS_FILES,
  VFS_DIRECTORIES,
  type ArchiveCategory,
  type SignalOsMessageDef,
  type SignalOsMessageReply,
  type SignalOsThemeMeta,
  type VfsDirectory,
  type VirtualFileDef,
} from '../../data/signalOsData';
import { EVIDENCE_NODES, PEOPLE } from '../../data/world';
import {
  computeClearanceLevel,
  getAvailableMessages,
  getVisibleFiles,
  hasClearance,
} from '../../logic/signalOsEngine';
import { getTerminalAutocomplete } from '../../logic/terminalCommands';
import { soundEngine } from '../../audio/soundEngine';
import type {
  AccessibilitySettings,
  EpisodeDef,
  GameState,
  SignalOsAppId,
  SignalOsState,
} from '../../types/game';
import {
  Archive,
  Bookmark,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Flag,
  Folder,
  FolderOpen,
  Inbox,
  Lock,
  Mail,
  Paperclip,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Send,
  Terminal as TerminalIcon,
  Trash2,
} from 'lucide-react';

export interface SignalOsAppContext {
  state: GameState;
  os: SignalOsState;
  episode: EpisodeDef;
  theme: SignalOsThemeMeta;
  globalSettings: AccessibilitySettings;
  focusedFileId: string | null;
  onClearFocusedFile: () => void;
  onOpenApp: (id: SignalOsAppId, opts?: { fileId?: string }) => void;
  onUpdateOs: (updater: (prev: SignalOsState) => SignalOsState) => void;
  onRunTerminalCommand: (raw: string) => void;
  onDiscoverEvidence: (evidenceId: string, sourceLabel: string) => void;
  onPinEvidence: (evidenceId: string) => void;
  onLogDiscovery: (title: string, text: string, category?: string) => void;
  onUnlockTimeline: (timelineId: string) => void;
  onReplyMessage: (msg: SignalOsMessageDef, reply: SignalOsMessageReply) => void;
  onAuthCode: (rawCode: string) => { ok: boolean; message: string };
  onUpdateHypothesis: (personId: string, text: string) => void;
  onOpenCaseFile: () => void;
  onOpenArcade: () => void;
  onReplayBoot: () => void;
  playUiClick: () => void;
}

/* ========================= 1. FILE EXPLORER ========================= */
export function FileExplorerApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, theme, focusedFileId, onClearFocusedFile } = ctx;
  const clearance = computeClearanceLevel(state);
  const [selectedDir, setSelectedDir] = useState<VfsDirectory | 'ALL' | 'BOOKMARKS' | 'RECENT' | 'TRASH'>(
    '/SIGNAL_OS/SYSTEM'
  );
  const [showHidden, setShowHidden] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  const [sortBy, setSortBy] = useState<'name' | 'date' | 'size' | 'year'>('name');
  const [selectedFileId, setSelectedFileId] = useState<string>('vf_readme_shift');
  const [showMeta, setShowMeta] = useState(true);

  useEffect(() => {
    if (!focusedFileId) return;
    const hit = SIGNAL_OS_FILES.find((f) => f.id === focusedFileId);
    if (hit) {
      if (hit.hidden) setShowHidden(true);
      setSelectedDir(hit.dir);
      setSelectedFileId(hit.id);
    }
    onClearFocusedFile();
  }, [focusedFileId, onClearFocusedFile]);

  const rows = useMemo(
    () =>
      getVisibleFiles(state, {
        dir: query.trim() ? 'ALL' : selectedDir,
        showHidden,
        query,
        category,
        sortBy,
      }),
    [state, selectedDir, showHidden, query, category, sortBy]
  );

  const activeEntry =
    rows.find((r) => r.file.id === selectedFileId) ??
    rows[0] ??
    null;

  const openFile = (f: VirtualFileDef) => {
    ctx.playUiClick();
    setSelectedFileId(f.id);
    ctx.onUpdateOs((prev) => ({
      ...prev,
      recentFiles: [f.id, ...prev.recentFiles.filter((x) => x !== f.id)].slice(0, 12),
    }));
  };

  const toggleBookmark = (id: string) => {
    ctx.playUiClick();
    ctx.onUpdateOs((prev) => ({
      ...prev,
      bookmarkedFiles: prev.bookmarkedFiles.includes(id)
        ? prev.bookmarkedFiles.filter((x) => x !== id)
        : [...prev.bookmarkedFiles, id],
    }));
  };

  const toggleDelete = (id: string) => {
    ctx.playUiClick();
    ctx.onUpdateOs((prev) => ({
      ...prev,
      deletedFiles: prev.deletedFiles.includes(id)
        ? prev.deletedFiles.filter((x) => x !== id)
        : [...prev.deletedFiles, id],
    }));
  };

  const toggleFlag = (id: string) => {
    ctx.playUiClick();
    ctx.onUpdateOs((prev) => ({
      ...prev,
      flaggedDocs: prev.flaggedDocs.includes(id)
        ? prev.flaggedDocs.filter((x) => x !== id)
        : [...prev.flaggedDocs, id],
    }));
  };

  const canUnredact = (f: VirtualFileDef) => {
    if (!f.unredactedSnippet) return false;
    if (hasClearance(clearance, 'classified')) return true;
    if (f.linkedEvidenceId && state.discoveredEvidence.includes(f.linkedEvidenceId)) return true;
    return false;
  };

  const visibleDirs = VFS_DIRECTORIES.filter(
    (d) => d !== '/SIGNAL_OS' && (showHidden || !d.includes('/.'))
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Toolbar */}
      <div
        className="flex flex-wrap items-center gap-2 border-b px-3 py-2"
        style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
      >
        <div className="relative min-w-[160px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-60" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search filename or document content…"
            aria-label="Search virtual files"
            className="w-full border bg-black/40 py-1 pr-2.5 pl-8 font-mono text-xs focus:outline-none"
            style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          aria-label="Filter category"
          className="border bg-black/40 px-2 py-1 font-mono text-[11px]"
          style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
        >
          <option value="ALL">All Types</option>
          <option value="SYSTEM">System</option>
          <option value="REPORT">Report</option>
          <option value="CORRESPONDENCE">Correspondence</option>
          <option value="RESEARCH">Research</option>
          <option value="AUDIO">Audio</option>
          <option value="PHOTO">Photo</option>
          <option value="CLASSIFIED">Classified</option>
          <option value="ANOMALY">Anomaly</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'name' | 'date' | 'size' | 'year')}
          aria-label="Sort files"
          className="border bg-black/40 px-2 py-1 font-mono text-[11px]"
          style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
        >
          <option value="name">Sort: Name</option>
          <option value="date">Sort: Modified</option>
          <option value="year">Sort: Year</option>
          <option value="size">Sort: Size</option>
        </select>
        <button
          type="button"
          onClick={() => {
            ctx.playUiClick();
            setShowHidden((v) => !v);
          }}
          aria-pressed={showHidden}
          className="inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px] transition-colors"
          style={{
            borderColor: showHidden ? theme.accentHex : theme.borderHex,
            backgroundColor: showHidden ? theme.accentSoft : 'transparent',
            color: showHidden ? theme.accentHex : theme.textMuted,
          }}
        >
          {showHidden ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          Hidden
        </button>
      </div>

      {/* Main 3-pane explorer */}
      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[175px_215px_1fr]">
        {/* Directory sidebar */}
        <aside
          className="flex gap-1 overflow-x-auto border-b p-2 md:flex-col md:overflow-y-auto md:border-r md:border-b-0 cockpit-scroll"
          style={{ borderColor: theme.borderHex, backgroundColor: 'rgba(0,0,0,0.22)' }}
        >
          {[
            { key: 'ALL' as const, label: 'All Files', icon: FolderOpen },
            { key: 'BOOKMARKS' as const, label: `Bookmarks (${os.bookmarkedFiles.length})`, icon: Bookmark },
            { key: 'RECENT' as const, label: 'Recent', icon: Clock },
            { key: 'TRASH' as const, label: `Deleted (${os.deletedFiles.length})`, icon: Trash2 },
          ].map(({ key, label, icon: Icon }) => {
            const active = selectedDir === key && !query.trim();
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setQuery('');
                  setSelectedDir(key);
                }}
                className="flex shrink-0 items-center gap-1.5 border px-2 py-1 text-left font-mono text-[10px] transition-colors"
                style={{
                  borderColor: active ? theme.accentHex : 'transparent',
                  backgroundColor: active ? theme.accentSoft : 'transparent',
                  color: active ? theme.accentHex : theme.textMuted,
                }}
              >
                <Icon className="h-3 w-3 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            );
          })}
          <div className="my-1 hidden border-t md:block" style={{ borderColor: theme.borderHex }} />
          {visibleDirs.map((dir) => {
            const active = selectedDir === dir && !query.trim();
            const short = dir.replace('/SIGNAL_OS/', '');
            return (
              <button
                key={dir}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setQuery('');
                  setSelectedDir(dir);
                }}
                className="flex shrink-0 items-center gap-1.5 border px-2 py-1 text-left font-mono text-[10px] transition-colors"
                style={{
                  borderColor: active ? theme.accentHex : 'transparent',
                  backgroundColor: active ? theme.accentSoft : 'transparent',
                  color: active
                    ? theme.accentHex
                    : short.startsWith('.')
                    ? theme.secondaryHex
                    : theme.textPrimary,
                }}
              >
                {active ? <FolderOpen className="h-3 w-3 shrink-0" /> : <Folder className="h-3 w-3 shrink-0 opacity-70" />}
                <span className="truncate">{short}</span>
              </button>
            );
          })}
        </aside>

        {/* File list */}
        <div
          className="max-h-44 overflow-y-auto border-b p-1.5 md:max-h-none md:border-r md:border-b-0 cockpit-scroll"
          style={{ borderColor: theme.borderHex }}
        >
          {rows.length === 0 ? (
            <p className="p-3 font-mono text-[11px]" style={{ color: theme.textMuted }}>
              No files match this view. Try another directory, enable Hidden, or restore sectors in File Recovery.
            </p>
          ) : (
            <div className="space-y-1">
              {rows.map(({ file, locked, bookmarked }) => {
                const isSel = activeEntry?.file.id === file.id;
                const flagged = os.flaggedDocs.includes(file.id);
                return (
                  <button
                    key={file.id}
                    type="button"
                    onClick={() => openFile(file)}
                    className="flex w-full items-start justify-between gap-1.5 border px-2 py-1.5 text-left transition-colors"
                    style={{
                      borderColor: isSel ? theme.accentHex : 'transparent',
                      backgroundColor: isSel ? theme.accentSoft : 'rgba(255,255,255,0.015)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1">
                        {locked ? (
                          <Lock className="h-3 w-3 shrink-0 text-[#e08b65]" />
                        ) : (
                          <FileText className="h-3 w-3 shrink-0 opacity-75" style={{ color: theme.accentHex }} />
                        )}
                        <span className="truncate font-mono text-[11px]" style={{ color: theme.textPrimary }}>
                          {file.name}
                        </span>
                      </div>
                      <span className="block font-mono text-[10px]" style={{ color: theme.textMuted }}>
                        {file.year} · {file.sizeKb}K · {CLEARANCE_META[file.clearance].code}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1 pt-0.5">
                      {flagged && <Flag className="h-2.5 w-2.5 text-[#e38d66]" />}
                      {bookmarked && <Bookmark className="h-2.5 w-2.5" style={{ color: theme.accentHex }} />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* File preview */}
        <div className="min-h-0 overflow-y-auto p-3.5 cockpit-scroll">
          {!activeEntry ? (
            <p className="font-mono text-xs" style={{ color: theme.textMuted }}>
              Select a document to preview its contents and metadata.
            </p>
          ) : activeEntry.locked ? (
            <div className="space-y-3 border p-4" style={{ borderColor: '#8f4438', backgroundColor: 'rgba(143,68,56,0.12)' }}>
              <div className="flex items-center gap-2 font-mono text-xs text-[#f29688]">
                <Lock className="h-4 w-4" />
                <span>ACCESS RESTRICTED · {CLEARANCE_META[activeEntry.file.clearance].label.toUpperCase()} ({CLEARANCE_META[activeEntry.file.clearance].code})</span>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: theme.textPrimary }}>
                {activeEntry.file.name} cannot be decrypted at your current clearance level ({CLEARANCE_META[clearance].code}).
              </p>
              <p className="font-mono text-[11px]" style={{ color: theme.textMuted }}>
                How to unlock: {CLEARANCE_META[activeEntry.file.clearance].unlockHint}
              </p>
              <button
                type="button"
                onClick={() => ctx.onOpenApp('settings')}
                className="border px-3 py-1.5 font-mono text-[11px]"
                style={{ borderColor: theme.accentHex, color: theme.accentHex }}
              >
                Enter Station Token in Settings
              </button>
            </div>
          ) : (
            (() => {
              const f = activeEntry.file;
              const evCollected = Boolean(f.linkedEvidenceId && state.discoveredEvidence.includes(f.linkedEvidenceId));
              const evPinned = Boolean(f.linkedEvidenceId && state.pinnedEvidence.includes(f.linkedEvidenceId));
              const evDef = f.linkedEvidenceId
                ? EVIDENCE_NODES.find((e) => e.id === f.linkedEvidenceId)
                : null;
              const flagged = os.flaggedDocs.includes(f.id);
              return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b pb-2.5" style={{ borderColor: theme.borderHex }}>
                    <div className="min-w-0">
                      <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>
                        {f.dir}/
                      </span>
                      <h3 className="font-mono text-sm font-semibold break-all" style={{ color: theme.accentHex }}>
                        {f.name}
                      </h3>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleBookmark(f.id)}
                        className="inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px]"
                        style={{
                          borderColor: activeEntry.bookmarked ? theme.accentHex : theme.borderHex,
                          color: activeEntry.bookmarked ? theme.accentHex : theme.textMuted,
                        }}
                      >
                        <Bookmark className="h-3 w-3" />
                        {activeEntry.bookmarked ? 'Saved' : 'Bookmark'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleFlag(f.id)}
                        className="inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px]"
                        style={{
                          borderColor: flagged ? '#e38d66' : theme.borderHex,
                          color: flagged ? '#e38d66' : theme.textMuted,
                        }}
                      >
                        <Flag className="h-3 w-3" />
                        {flagged ? 'Flagged' : 'Flag'}
                      </button>
                      <button
                        type="button"
                        onClick={() => toggleDelete(f.id)}
                        className="inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px]"
                        style={{ borderColor: theme.borderHex, color: theme.textMuted }}
                      >
                        {activeEntry.deleted ? <RotateCcw className="h-3 w-3" /> : <Trash2 className="h-3 w-3" />}
                        {activeEntry.deleted ? 'Restore' : 'Delete'}
                      </button>
                    </div>
                  </div>

                  {f.conflictingTimestamp && (
                    <div className="border border-[#d98a54]/60 bg-[#26160c]/60 px-2.5 py-1.5 font-mono text-[10px] text-[#f5ceb4]">
                      !! TIMESTAMP CONFLICT: {f.conflictingTimestamp}
                    </div>
                  )}

                  {f.previewImage && (
                    <div className="overflow-hidden border" style={{ borderColor: theme.borderHex }}>
                      <img
                        src={f.previewImage}
                        alt={f.name}
                        className="h-36 w-full object-cover object-center"
                        style={{ filter: 'contrast(1.08) saturate(0.85)' }}
                      />
                    </div>
                  )}

                  <pre
                    className="whitespace-pre-wrap border bg-black/35 p-3 font-mono text-xs leading-relaxed"
                    style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                  >
                    {f.content}
                  </pre>

                  {f.redacted && (
                    <div className="border px-3 py-2 text-xs" style={{ borderColor: theme.secondaryHex, backgroundColor: 'rgba(107,194,190,0.08)' }}>
                      {canUnredact(f) ? (
                        <p className="font-mono text-[11px]" style={{ color: theme.secondaryHex }}>
                          ✓ {f.unredactedSnippet}
                        </p>
                      ) : (
                        <p className="font-mono text-[10px]" style={{ color: theme.textMuted }}>
                          [REDACTED SECTION] {f.redactedHint}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Investigation integration actions */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {evDef && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            ctx.playUiClick();
                            ctx.onDiscoverEvidence(evDef.id, `SignalOS: ${f.name}`);
                          }}
                          disabled={evCollected}
                          className="inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[10px] disabled:opacity-60"
                          style={{
                            borderColor: theme.accentHex,
                            backgroundColor: evCollected ? 'transparent' : theme.accentSoft,
                            color: theme.accentHex,
                          }}
                        >
                          {evCollected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                          {evCollected ? `In Evidence Registry (${evDef.title})` : `Add Evidence: ${evDef.title}`}
                        </button>
                        {evCollected && (
                          <button
                            type="button"
                            onClick={() => {
                              ctx.playUiClick();
                              ctx.onPinEvidence(evDef.id);
                            }}
                            className="inline-flex items-center gap-1 border px-2.5 py-1.5 font-mono text-[10px]"
                            style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
                          >
                            <Pin className="h-3 w-3" />
                            {evPinned ? 'Pinned on Caseboard' : 'Pin to Caseboard'}
                          </button>
                        )}
                      </>
                    )}
                    {f.linkedTimelineId && !state.unlockedTimeline.includes(f.linkedTimelineId) && (
                      <button
                        type="button"
                        onClick={() => {
                          ctx.playUiClick();
                          ctx.onUnlockTimeline(f.linkedTimelineId!);
                        }}
                        className="border px-2.5 py-1.5 font-mono text-[10px]"
                        style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
                      >
                        + Add to Timeline
                      </button>
                    )}
                    {f.ext === 'AUD' && (
                      <button
                        type="button"
                        onClick={() => ctx.onOpenApp('audio')}
                        className="border px-2.5 py-1.5 font-mono text-[10px]"
                        style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                      >
                        Inspect in Audio Lab →
                      </button>
                    )}
                    {f.ext === 'IMG' && (
                      <button
                        type="button"
                        onClick={() => ctx.onOpenApp('photo')}
                        className="border px-2.5 py-1.5 font-mono text-[10px]"
                        style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                      >
                        Inspect in Photo Lab →
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        ctx.playUiClick();
                        ctx.onLogDiscovery(
                          `File Note: ${f.name}`,
                          f.metadataNote,
                          'SIGNAL_OS'
                        );
                      }}
                      className="border px-2.5 py-1.5 font-mono text-[10px]"
                      style={{ borderColor: theme.borderHex, color: theme.textMuted }}
                    >
                      Copy Note to Journal
                    </button>
                  </div>

                  {/* Metadata block */}
                  <div className="border-t pt-2" style={{ borderColor: theme.borderHex }}>
                    <button
                      type="button"
                      onClick={() => setShowMeta((v) => !v)}
                      className="font-mono text-[10px] tracking-wider opacity-80 hover:opacity-100"
                      style={{ color: theme.textMuted }}
                    >
                      {showMeta ? '▾ FILE METADATA & HIDDEN HEADER' : '▸ FILE METADATA & HIDDEN HEADER'}
                    </button>
                    {showMeta && (
                      <dl className="mt-1.5 grid grid-cols-2 gap-x-3 gap-y-1 font-mono text-[10px]" style={{ color: theme.textMuted }}>
                        <div>CREATED: <span style={{ color: theme.textPrimary }}>{f.created}</span></div>
                        <div>MODIFIED: <span style={{ color: theme.textPrimary }}>{f.modified}</span></div>
                        <div>AUTHOR: <span style={{ color: theme.textPrimary }}>{f.author}</span></div>
                        <div>CLEARANCE: <span style={{ color: theme.textPrimary }}>{CLEARANCE_META[f.clearance].label}</span></div>
                        <div className="col-span-2 pt-1 italic" style={{ color: theme.secondaryHex }}>
                          HEADER NOTE: {f.metadataNote}
                        </div>
                      </dl>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}

/* ========================= 2. CLASSIFIED ARCHIVES ========================= */
export function ClassifiedArchivesApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, theme } = ctx;
  const clearance = computeClearanceLevel(state);
  const epMax = Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex);
  const [cat, setCat] = useState<ArchiveCategory | 'ALL'>('ALL');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(CLASSIFIED_ARCHIVE_RECORDS[0].id);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CLASSIFIED_ARCHIVE_RECORDS.filter(
      (r) => r.minEpisodeIndex === undefined || epMax >= r.minEpisodeIndex
    ).filter((r) => {
      if (cat !== 'ALL' && r.category !== cat) return false;
      if (!q) return true;
      return `${r.code} ${r.title} ${r.summary} ${r.year} ${r.category}`.toLowerCase().includes(q);
    });
  }, [cat, search, epMax]);

  const active = visible.find((r) => r.id === selectedId) ?? visible[0] ?? null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className="flex flex-wrap items-center gap-2 border-b px-3 py-2"
        style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
      >
        <div className="relative min-w-[160px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-60" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search archive code, title, year…"
            aria-label="Search classified archives"
            className="w-full border bg-black/40 py-1 pr-2.5 pl-8 font-mono text-xs focus:outline-none"
            style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
          />
        </div>
        <select
          value={cat}
          onChange={(e) => setCat(e.target.value as ArchiveCategory | 'ALL')}
          aria-label="Filter archive category"
          className="border bg-black/40 px-2 py-1 font-mono text-[11px]"
          style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
        >
          <option value="ALL">All Categories ({CLASSIFIED_ARCHIVE_RECORDS.length})</option>
          {ARCHIVE_CATEGORIES_LIST.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[270px_1fr]">
        <div
          className="max-h-48 overflow-y-auto border-b p-2 space-y-1.5 md:max-h-none md:border-r md:border-b-0 cockpit-scroll"
          style={{ borderColor: theme.borderHex }}
        >
          {visible.map((rec) => {
            const locked = !hasClearance(clearance, rec.clearance);
            const sel = active?.id === rec.id;
            return (
              <button
                key={rec.id}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setSelectedId(rec.id);
                }}
                className="w-full border p-2.5 text-left transition-colors"
                style={{
                  borderColor: sel ? theme.accentHex : theme.borderHex,
                  backgroundColor: sel ? theme.accentSoft : 'rgba(0,0,0,0.25)',
                }}
              >
                <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                  <span style={{ color: theme.accentHex }}>{rec.code} · {rec.year}</span>
                  {locked ? (
                    <Lock className="h-3 w-3 text-[#e08b65]" />
                  ) : (
                    <span style={{ color: theme.textMuted }}>{rec.category}</span>
                  )}
                </div>
                <strong className="mt-0.5 block text-xs leading-snug" style={{ color: theme.textPrimary }}>
                  {rec.title}
                </strong>
                <div className="mt-1 flex flex-wrap gap-1">
                  {rec.redacted && <SignalOsStatusTag label="REDACTED" tone="warn" />}
                  {rec.damaged && <SignalOsStatusTag label="DAMAGED" tone="danger" />}
                  {rec.conflictingDate && <SignalOsStatusTag label="DATE CONFLICT" tone="teal" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="min-h-0 overflow-y-auto p-4 cockpit-scroll">
          {!active ? (
            <p className="font-mono text-xs" style={{ color: theme.textMuted }}>
              No records match your search filter.
            </p>
          ) : !hasClearance(clearance, active.clearance) ? (
            <div className="space-y-2 border border-[#8f4438] bg-[#22100d]/60 p-4">
              <strong className="flex items-center gap-2 font-mono text-xs text-[#f29688]">
                <Lock className="h-4 w-4" />
                SEALED RECORD · REQUIRES {CLEARANCE_META[active.clearance].label.toUpperCase()}
              </strong>
              <p className="text-xs" style={{ color: theme.textMuted }}>
                {CLEARANCE_META[active.clearance].unlockHint}
              </p>
            </div>
          ) : (
            (() => {
              const evDef = active.linkedEvidenceId
                ? EVIDENCE_NODES.find((e) => e.id === active.linkedEvidenceId)
                : null;
              const collected = Boolean(evDef && state.discoveredEvidence.includes(evDef.id));
              const pinned = Boolean(evDef && state.pinnedEvidence.includes(evDef.id));
              const flagged = os.flaggedDocs.includes(active.id);
              const showUnredacted =
                active.unredactedNote &&
                (hasClearance(clearance, 'admin') || collected);
              return (
                <article className="space-y-3.5">
                  <header className="border-b pb-3" style={{ borderColor: theme.borderHex }}>
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]" style={{ color: theme.accentHex }}>
                      <span>{active.code}</span>
                      <span>·</span>
                      <span>{active.category.toUpperCase()}</span>
                      <span>·</span>
                      <span>{active.dateLabel}</span>
                    </div>
                    <h3 className="mt-1 font-display text-xl font-semibold" style={{ color: theme.textPrimary }}>
                      {active.title}
                    </h3>
                    <p className="mt-1 text-xs" style={{ color: theme.textMuted }}>{active.summary}</p>
                  </header>

                  {active.conflictingDate && (
                    <div className="border border-[#5ba4a4]/60 bg-[#091c1e]/70 px-3 py-2 font-mono text-[10px] text-[#9ee0d8]">
                      TEMPORAL DISCREPANCY: {active.conflictingDate}
                    </div>
                  )}

                  <p className="border bg-black/30 p-3.5 text-xs leading-relaxed" style={{ borderColor: theme.borderHex, color: theme.textPrimary }}>
                    {active.body}
                  </p>

                  {active.redacted && (
                    <div className="border p-3 font-mono text-[11px]" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
                      {showUnredacted ? (
                        <span style={{ color: theme.secondaryHex }}>✓ UNREDACTED ADDENDUM: {active.unredactedNote}</span>
                      ) : (
                        <span style={{ color: theme.textMuted }}>
                          [██████████ REDACTED ██████████] Reach LVL-4 Admin clearance or collect linked evidence to unseal.
                        </span>
                      )}
                    </div>
                  )}

                  <div className="border-l-2 pl-3 text-xs" style={{ borderColor: theme.accentHex, color: theme.textPrimary }}>
                    <span className="block font-mono text-[10px]" style={{ color: theme.accentHex }}>
                      WHY THIS RECORD MATTERS
                    </span>
                    {active.whyItMatters}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {evDef && (
                      <button
                        type="button"
                        disabled={collected}
                        onClick={() => {
                          ctx.playUiClick();
                          ctx.onDiscoverEvidence(evDef.id, `Archive ${active.code}`);
                        }}
                        className="inline-flex items-center gap-1 border px-3 py-1.5 font-mono text-[10px] disabled:opacity-65"
                        style={{
                          borderColor: theme.accentHex,
                          backgroundColor: collected ? 'transparent' : theme.accentSoft,
                          color: theme.accentHex,
                        }}
                      >
                        {collected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                        {collected ? 'Evidence Registered' : `Log Evidence: ${evDef.title}`}
                      </button>
                    )}
                    {evDef && collected && (
                      <button
                        type="button"
                        onClick={() => {
                          ctx.playUiClick();
                          ctx.onPinEvidence(evDef.id);
                        }}
                        className="inline-flex items-center gap-1 border px-3 py-1.5 font-mono text-[10px]"
                        style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
                      >
                        <Pin className="h-3 w-3" />
                        {pinned ? 'Pinned on Caseboard' : 'Pin to Caseboard'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        ctx.playUiClick();
                        ctx.onLogDiscovery(`${active.code}: ${active.title}`, active.summary, 'ARCHIVE');
                      }}
                      className="border px-3 py-1.5 font-mono text-[10px]"
                      style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                    >
                      Add to Journal
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        ctx.playUiClick();
                        ctx.onUpdateOs((p) => ({
                          ...p,
                          flaggedDocs: p.flaggedDocs.includes(active.id)
                            ? p.flaggedDocs.filter((x) => x !== active.id)
                            : [...p.flaggedDocs, active.id],
                        }));
                      }}
                      className="border px-3 py-1.5 font-mono text-[10px]"
                      style={{
                        borderColor: flagged ? '#e38d66' : theme.borderHex,
                        color: flagged ? '#e38d66' : theme.textMuted,
                      }}
                    >
                      {flagged ? 'Flagged for Review' : 'Flag for Investigation'}
                    </button>
                  </div>
                </article>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}

/* ========================= 3. GHOSTMAIL MESSAGING ========================= */
type MailFolder = 'inbox' | 'sent' | 'drafts' | 'archived' | 'deleted' | 'compose';

export function MessagesApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, episode, theme } = ctx;
  const [folder, setFolder] = useState<MailFolder>('inbox');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftTo, setDraftTo] = useState('Maren Keller <mkeller@archive.blackwood.local>');
  const [draftSubject, setDraftSubject] = useState('');
  const [draftBody, setDraftBody] = useState('');
  const [composeNotice, setComposeNotice] = useState<string | null>(null);

  const allIncoming = useMemo(() => getAvailableMessages(state), [state]);

  const inboxList = allIncoming.filter(
    (m) => !os.archivedMessageIds.includes(m.id) && !os.deletedMessageIds.includes(m.id)
  );
  const archivedList = allIncoming.filter(
    (m) => os.archivedMessageIds.includes(m.id) && !os.deletedMessageIds.includes(m.id)
  );
  const deletedList = allIncoming.filter((m) => os.deletedMessageIds.includes(m.id));
  const unreadCount = inboxList.filter((m) => !os.readMessageIds.includes(m.id)).length;

  const activeIncomingList =
    folder === 'inbox' ? inboxList : folder === 'archived' ? archivedList : folder === 'deleted' ? deletedList : [];
  const activeMsg = activeIncomingList.find((m) => m.id === selectedId) ?? activeIncomingList[0] ?? null;

  useEffect(() => {
    if (!activeMsg) return;
    if (!os.readMessageIds.includes(activeMsg.id)) {
      ctx.onUpdateOs((p) =>
        p.readMessageIds.includes(activeMsg.id)
          ? p
          : { ...p, readMessageIds: [...p.readMessageIds, activeMsg.id] }
      );
    }
  }, [activeMsg?.id]);

  const saveDraft = () => {
    if (!draftSubject.trim() && !draftBody.trim()) return;
    ctx.playUiClick();
    const id = `dr_${Date.now()}`;
    ctx.onUpdateOs((p) => ({
      ...p,
      drafts: [
        {
          id,
          to: draftTo,
          subject: draftSubject.trim() || '(No subject)',
          body: draftBody.trim(),
          updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
        ...p.drafts,
      ].slice(0, 12),
    }));
    setComposeNotice('Saved to Drafts.');
  };

  const sendMessage = () => {
    if (!draftBody.trim()) return;
    ctx.playUiClick();
    ctx.onUpdateOs((p) => ({
      ...p,
      sentMessages: [
        {
          id: `sm_${Date.now()}`,
          to: draftTo,
          subject: draftSubject.trim() || 'Field inquiry',
          body: draftBody.trim(),
          timestamp: `${episode.year}-11-07 ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
          year: episode.year,
        },
        ...p.sentMessages,
      ].slice(0, 20),
    }));
    setDraftSubject('');
    setDraftBody('');
    setComposeNotice('Queued on local offline relay (copied to Sent).');
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[155px_225px_1fr]">
      {/* Folder sidebar */}
      <aside
        className="flex gap-1 overflow-x-auto border-b p-2 md:flex-col md:border-r md:border-b-0"
        style={{ borderColor: theme.borderHex, backgroundColor: 'rgba(0,0,0,0.25)' }}
      >
        <button
          type="button"
          onClick={() => {
            ctx.playUiClick();
            setFolder('compose');
            setComposeNotice(null);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] font-semibold"
          style={{
            borderColor: theme.accentHex,
            backgroundColor: theme.accentSoft,
            color: theme.accentHex,
          }}
        >
          <Plus className="h-3 w-3" />
          Compose
        </button>
        {[
          { id: 'inbox' as const, label: `Inbox${unreadCount > 0 ? ` (${unreadCount})` : ''}`, icon: Inbox },
          { id: 'sent' as const, label: `Sent (${os.sentMessages.length})`, icon: Send },
          { id: 'drafts' as const, label: `Drafts (${os.drafts.length})`, icon: Mail },
          { id: 'archived' as const, label: `Archived (${archivedList.length})`, icon: Archive },
          { id: 'deleted' as const, label: `Deleted (${deletedList.length})`, icon: Trash2 },
        ].map(({ id, label, icon: Icon }) => {
          const active = folder === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                ctx.playUiClick();
                setFolder(id);
                setSelectedId(null);
              }}
              className="flex shrink-0 items-center gap-1.5 border px-2 py-1.5 text-left font-mono text-[10px]"
              style={{
                borderColor: active ? theme.accentHex : 'transparent',
                backgroundColor: active ? theme.accentSoft : 'transparent',
                color: active ? theme.accentHex : theme.textMuted,
              }}
            >
              <Icon className="h-3 w-3 shrink-0" />
              <span>{label}</span>
            </button>
          );
        })}
      </aside>

      {/* Middle list */}
      <div
        className="max-h-44 overflow-y-auto border-b p-1.5 space-y-1 md:max-h-none md:border-r md:border-b-0 cockpit-scroll"
        style={{ borderColor: theme.borderHex }}
      >
        {folder === 'compose' ? (
          <p className="p-2.5 font-mono text-[10px]" style={{ color: theme.textMuted }}>
            Draft a note or memo to a local Blackwood address. Messages remain 100% offline inside your save.
          </p>
        ) : folder === 'sent' ? (
          os.sentMessages.length === 0 ? (
            <p className="p-3 font-mono text-[11px]" style={{ color: theme.textMuted }}>No sent messages yet.</p>
          ) : (
            os.sentMessages.map((sm) => (
              <div key={sm.id} className="border p-2 text-xs" style={{ borderColor: theme.borderHex }}>
                <span className="block font-mono text-[10px]" style={{ color: theme.accentHex }}>{sm.timestamp}</span>
                <strong className="block truncate">{sm.subject}</strong>
                <span className="block truncate text-[10px]" style={{ color: theme.textMuted }}>To: {sm.to}</span>
              </div>
            ))
          )
        ) : folder === 'drafts' ? (
          os.drafts.length === 0 ? (
            <p className="p-3 font-mono text-[11px]" style={{ color: theme.textMuted }}>No saved drafts.</p>
          ) : (
            os.drafts.map((dr) => (
              <button
                key={dr.id}
                type="button"
                onClick={() => {
                  setDraftTo(dr.to);
                  setDraftSubject(dr.subject);
                  setDraftBody(dr.body);
                  setFolder('compose');
                }}
                className="w-full border p-2 text-left text-xs"
                style={{ borderColor: theme.borderHex }}
              >
                <strong className="block truncate">{dr.subject}</strong>
                <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>{dr.updatedAt}</span>
              </button>
            ))
          )
        ) : activeIncomingList.length === 0 ? (
          <p className="p-3 font-mono text-[11px]" style={{ color: theme.textMuted }}>Folder is empty.</p>
        ) : (
          activeIncomingList.map((m) => {
            const unread = !os.readMessageIds.includes(m.id);
            const sel = activeMsg?.id === m.id;
            const replied = Boolean(os.repliedMessages[m.id]);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setSelectedId(m.id);
                }}
                className="w-full border p-2 text-left transition-colors"
                style={{
                  borderColor: sel ? theme.accentHex : theme.borderHex,
                  backgroundColor: sel ? theme.accentSoft : unread ? 'rgba(255,255,255,0.035)' : 'transparent',
                }}
              >
                <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                  <span className="truncate font-semibold" style={{ color: unread ? theme.accentHex : theme.textPrimary }}>
                    {unread ? '● ' : ''}{m.fromLabel}
                  </span>
                  <span style={{ color: theme.textMuted }}>{m.year}</span>
                </div>
                <span className="mt-0.5 block truncate text-[11px]" style={{ color: theme.textPrimary }}>
                  {m.subject}
                </span>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-[10px]" style={{ color: theme.textMuted }}>
                  <span>{m.tag}</span>
                  {m.attachmentFileId && <Paperclip className="h-2.5 w-2.5" />}
                  {replied && <span className="text-[#8ad9a7]">✓ REPLIED</span>}
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Reader / Compose */}
      <div className="min-h-0 overflow-y-auto p-4 cockpit-scroll">
        {folder === 'compose' ? (
          <div className="space-y-3">
            <h3 className="font-mono text-xs tracking-widest" style={{ color: theme.accentHex }}>
              NEW LOCAL RELAY MESSAGE
            </h3>
            <label className="block space-y-1 font-mono text-[10px]">
              <span style={{ color: theme.textMuted }}>RECIPIENT</span>
              <select
                value={draftTo}
                onChange={(e) => setDraftTo(e.target.value)}
                className="w-full border bg-black/40 px-2.5 py-1.5 text-xs"
                style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
              >
                <option>Maren Keller &lt;mkeller@archive.blackwood.local&gt;</option>
                <option>Inspector H. Voss &lt;hvoss@bpd.blackwood.local&gt;</option>
                <option>Hannah Mercer &lt;hmercer@orbit.blackwood.local&gt;</option>
                <option>Daniel Lind &lt;dlind@blackwood.local&gt;</option>
                <option>Unlisted Relay &lt;null@node033.ghost&gt;</option>
              </select>
            </label>
            <label className="block space-y-1 font-mono text-[10px]">
              <span style={{ color: theme.textMuted }}>SUBJECT</span>
              <input
                type="text"
                value={draftSubject}
                onChange={(e) => setDraftSubject(e.target.value)}
                placeholder="Subject line…"
                className="w-full border bg-black/40 px-2.5 py-1.5 text-xs"
                style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
              />
            </label>
            <label className="block space-y-1 font-mono text-[10px]">
              <span style={{ color: theme.textMuted }}>MESSAGE BODY</span>
              <textarea
                rows={6}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                placeholder="Write notes, questions, or timestamp comparisons…"
                className="w-full border bg-black/40 p-2.5 text-xs"
                style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
              />
            </label>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={sendMessage}
                className="inline-flex items-center gap-1.5 border px-3.5 py-1.5 font-mono text-[11px] font-semibold"
                style={{ borderColor: theme.accentHex, backgroundColor: theme.accentSoft, color: theme.accentHex }}
              >
                <Send className="h-3.5 w-3.5" />
                Transmit
              </button>
              <button
                type="button"
                onClick={saveDraft}
                className="border px-3 py-1.5 font-mono text-[11px]"
                style={{ borderColor: theme.borderHex, color: theme.textMuted }}
              >
                Save Draft
              </button>
              {composeNotice && (
                <span className="font-mono text-[10px]" style={{ color: theme.secondaryHex }}>
                  {composeNotice}
                </span>
              )}
            </div>
          </div>
        ) : folder === 'sent' ? (
          <div className="space-y-3">
            {os.sentMessages.length === 0 ? (
              <p className="text-xs" style={{ color: theme.textMuted }}>Sent relays and replies appear here.</p>
            ) : (
              os.sentMessages.map((sm) => (
                <article key={sm.id} className="border p-3 space-y-1 text-xs" style={{ borderColor: theme.borderHex }}>
                  <div className="flex justify-between font-mono text-[10px]" style={{ color: theme.textMuted }}>
                    <span>TO: {sm.to}</span>
                    <span>{sm.timestamp}</span>
                  </div>
                  <strong style={{ color: theme.accentHex }}>{sm.subject}</strong>
                  <p className="whitespace-pre-wrap pt-1" style={{ color: theme.textPrimary }}>{sm.body}</p>
                </article>
              ))
            )}
          </div>
        ) : !activeMsg ? (
          <p className="font-mono text-xs" style={{ color: theme.textMuted }}>Select a message to read.</p>
        ) : (
          (() => {
            const chosenReplyId = os.repliedMessages[activeMsg.id];
            const chosenReply = activeMsg.replies?.find((r) => r.id === chosenReplyId);
            const attFile = activeMsg.attachmentFileId
              ? SIGNAL_OS_FILES.find((f) => f.id === activeMsg.attachmentFileId)
              : null;
            const isArchived = os.archivedMessageIds.includes(activeMsg.id);
            const isDeleted = os.deletedMessageIds.includes(activeMsg.id);
            const person = PEOPLE.find((p) => p.id === activeMsg.fromId);
            return (
              <div className="space-y-3.5">
                <header className="flex flex-wrap items-start justify-between gap-2 border-b pb-3" style={{ borderColor: theme.borderHex }}>
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <SignalOsStatusTag label={activeMsg.tag} tone={activeMsg.tag === 'ANOMALY' ? 'warn' : 'teal'} />
                      <span style={{ color: theme.textMuted }}>{activeMsg.timestamp}</span>
                    </div>
                    <h3 className="mt-1 text-base font-semibold" style={{ color: theme.textPrimary }}>
                      {activeMsg.subject}
                    </h3>
                    <p className="font-mono text-[10px]" style={{ color: theme.textMuted }}>
                      FROM: {activeMsg.fromLabel} &lt;{activeMsg.fromAddress}&gt;
                      {person ? ' · Linked to Character Dossier' : ''}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        ctx.playUiClick();
                        ctx.onUpdateOs((p) => ({
                          ...p,
                          archivedMessageIds: isArchived
                            ? p.archivedMessageIds.filter((x) => x !== activeMsg.id)
                            : [...p.archivedMessageIds, activeMsg.id],
                        }));
                      }}
                      className="border px-2 py-1 font-mono text-[10px]"
                      style={{ borderColor: theme.borderHex, color: theme.textMuted }}
                    >
                      {isArchived ? 'Unarchive' : 'Archive'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        ctx.playUiClick();
                        ctx.onUpdateOs((p) => ({
                          ...p,
                          deletedMessageIds: isDeleted
                            ? p.deletedMessageIds.filter((x) => x !== activeMsg.id)
                            : [...p.deletedMessageIds, activeMsg.id],
                        }));
                      }}
                      className="border px-2 py-1 font-mono text-[10px]"
                      style={{ borderColor: theme.borderHex, color: theme.textMuted }}
                    >
                      {isDeleted ? 'Restore' : 'Delete'}
                    </button>
                  </div>
                </header>

                <pre
                  className="whitespace-pre-wrap border bg-black/30 p-3.5 font-sans text-xs leading-relaxed"
                  style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                >
                  {activeMsg.body}
                </pre>

                {attFile && (
                  <button
                    type="button"
                    onClick={() => ctx.onOpenApp('files', { fileId: attFile.id })}
                    className="inline-flex items-center gap-2 border px-3 py-1.5 font-mono text-[11px]"
                    style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
                  >
                    <Paperclip className="h-3.5 w-3.5" />
                    Attachment: {attFile.name} ({attFile.sizeKb}K) → Open in Files
                  </button>
                )}

                {activeMsg.attachmentEvidenceId && (
                  <button
                    type="button"
                    onClick={() =>
                      ctx.onDiscoverEvidence(
                        activeMsg.attachmentEvidenceId!,
                        `GhostMail: ${activeMsg.subject}`
                      )
                    }
                    className="ml-2 inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[10px]"
                    style={{ borderColor: theme.accentHex, color: theme.accentHex }}
                  >
                    <Plus className="h-3 w-3" />
                    {state.discoveredEvidence.includes(activeMsg.attachmentEvidenceId)
                      ? 'Signal Logged in Case File'
                      : 'Add Signal to Case File'}
                  </button>
                )}

                {activeMsg.replies && activeMsg.replies.length > 0 && (
                  <div className="space-y-2 border-t pt-3" style={{ borderColor: theme.borderHex }}>
                    <span className="block font-mono text-[10px] tracking-wider" style={{ color: theme.accentHex }}>
                      {chosenReply ? 'RECORDED REPLY & RESPONSE' : 'CHOOSE REPLY (SHAPES CHARACTER MEMORY)'}
                    </span>
                    {chosenReply ? (
                      <div className="space-y-2 text-xs">
                        <div className="border bg-black/35 p-2.5" style={{ borderColor: theme.borderHex }}>
                          <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>YOU SENT:</span>
                          <p className="mt-0.5" style={{ color: theme.textPrimary }}>{chosenReply.replyBody}</p>
                        </div>
                        <div className="border p-2.5" style={{ borderColor: theme.secondaryHex, backgroundColor: 'rgba(107,194,190,0.08)' }}>
                          <span className="font-mono text-[10px]" style={{ color: theme.secondaryHex }}>
                            {activeMsg.fromLabel.toUpperCase()} REPLIED:
                          </span>
                          <p className="mt-0.5 italic" style={{ color: theme.textPrimary }}>
                            “{chosenReply.charResponse}”
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {activeMsg.replies.map((rep) => (
                          <button
                            key={rep.id}
                            type="button"
                            onClick={() => {
                              ctx.playUiClick();
                              ctx.onReplyMessage(activeMsg, rep);
                            }}
                            className="flex w-full items-center justify-between gap-2 border px-3 py-2 text-left text-xs transition-colors hover:bg-white/5"
                            style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                          >
                            <span>{rep.label}</span>
                            <span className="shrink-0 font-mono text-[10px] uppercase" style={{ color: theme.accentHex }}>
                              {rep.tone}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })()
        )}
      </div>
    </div>
  );
}

/* ========================= 4. TERMINAL 2.0 ========================= */
const QUICK_COMMANDS = [
  'help',
  'ls',
  'ls -a',
  'whoami',
  'status',
  'trace',
  'connect',
  'signal 86.6',
  'timeline',
  'verify',
  'archive',
  'recover',
  'clear',
];

export function Terminal2App({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, theme } = ctx;
  const [input, setInput] = useState('');
  const [histCursor, setHistCursor] = useState<number>(-1);
  const [filterText, setFilterText] = useState('');
  const [showFilter, setShowFilter] = useState(false);
  const outputRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const suggestions = useMemo(
    () => (os.settings.terminalAssist ? getTerminalAutocomplete(input, state, os.cwd) : []),
    [input, state, os.cwd, os.settings.terminalAssist]
  );

  const filteredLines = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return state.terminalHistory;
    return state.terminalHistory.filter((line) => line.toLowerCase().includes(q));
  }, [state.terminalHistory, filterText]);

  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [state.terminalHistory.length]);

  const submit = (cmdRaw?: string) => {
    const val = (cmdRaw ?? input).trim();
    if (!val) return;
    if (os.settings.systemSounds) soundEngine.playTone(680, 0.025, 'square', 'sfx', 0.035);
    ctx.onRunTerminalCommand(val);
    setInput('');
    setHistCursor(-1);
    inputRef.current?.focus();
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-black/55 font-mono">
      {/* Header strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 text-[10px]"
        style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
      >
        <div className="flex items-center gap-2" style={{ color: theme.accentHex }}>
          <TerminalIcon className="h-3.5 w-3.5" />
          <span>LOCAL SHELL · CWD: {os.cwd}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowFilter((v) => !v)}
            className="border px-2 py-0.5 text-[10px]"
            style={{ borderColor: theme.borderHex, color: theme.textMuted }}
          >
            {showFilter ? 'Hide Search' : 'Search Log'}
          </button>
          <span style={{ color: theme.textMuted }}>Tab: complete · ↑↓: history</span>
        </div>
      </div>

      {showFilter && (
        <div className="border-b px-3 py-1.5" style={{ borderColor: theme.borderHex }}>
          <input
            type="text"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter previous output lines…"
            className="w-full border bg-black/50 px-2 py-1 text-[11px]"
            style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
          />
        </div>
      )}

      {/* Accessible quick command bar */}
      {os.settings.terminalAssist && (
        <div
          className="flex flex-wrap gap-1 border-b px-3 py-1.5"
          style={{ borderColor: theme.borderHex }}
        >
          {QUICK_COMMANDS.map((cmd) => (
            <button
              key={cmd}
              type="button"
              onClick={() => submit(cmd)}
              className="border px-1.5 py-0.5 text-[10px] transition-colors hover:bg-white/10"
              style={{ borderColor: theme.borderHex, color: theme.secondaryHex }}
            >
              {cmd}
            </button>
          ))}
        </div>
      )}

      {/* Scrollable output */}
      <div
        ref={outputRef}
        onClick={() => inputRef.current?.focus()}
        className="min-h-0 flex-1 overflow-y-auto p-3 space-y-2 text-xs cockpit-scroll"
      >
        {filteredLines.map((entry, idx) => (
          <pre
            key={idx}
            className="whitespace-pre-wrap break-words leading-relaxed"
            style={{ color: entry.startsWith('>') ? theme.accentHex : theme.textPrimary }}
          >
            {entry}
          </pre>
        ))}
      </div>

      {/* Live Tab autocomplete bar */}
      {input.trim() && suggestions.length > 0 && (
        <div
          className="flex flex-wrap items-center gap-1.5 border-t px-3 py-1 text-[10px]"
          style={{ borderColor: theme.borderHex, backgroundColor: 'rgba(0,0,0,0.4)' }}
        >
          <span style={{ color: theme.textMuted }}>SUGGEST:</span>
          {suggestions.slice(0, 5).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setInput(s);
                inputRef.current?.focus();
              }}
              className="border px-1.5 py-0.5 hover:bg-white/10"
              style={{ borderColor: theme.borderHex, color: theme.accentHex }}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Prompt */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className="flex items-center gap-2 border-t px-3 py-2"
        style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
      >
        <span className="shrink-0 text-xs" style={{ color: theme.accentHex }}>
          {os.cwd.replace('/SIGNAL_OS', '~')}$
        </span>
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              if (suggestions[0]) setInput(suggestions[0]);
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              const hist = os.commandHistory;
              if (hist.length === 0) return;
              const nextIdx = histCursor < 0 ? hist.length - 1 : Math.max(0, histCursor - 1);
              setHistCursor(nextIdx);
              setInput(hist[nextIdx]);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              const hist = os.commandHistory;
              if (histCursor < 0) return;
              if (histCursor >= hist.length - 1) {
                setHistCursor(-1);
                setInput('');
              } else {
                const nextIdx = histCursor + 1;
                setHistCursor(nextIdx);
                setInput(hist[nextIdx]);
              }
            }
          }}
          placeholder='Type a command (e.g. "help", "ls", "connect", "auth 0212-IRON")…'
          aria-label="SignalOS Terminal command input"
          className="min-w-0 flex-1 bg-transparent text-xs focus:outline-none"
          style={{ color: theme.textPrimary }}
          autoComplete="off"
          spellCheck={false}
        />
        <button
          type="submit"
          className="border px-3 py-1 text-[10px] font-semibold"
          style={{ borderColor: theme.accentHex, backgroundColor: theme.accentSoft, color: theme.accentHex }}
        >
          RUN
        </button>
      </form>
    </div>
  );
}
