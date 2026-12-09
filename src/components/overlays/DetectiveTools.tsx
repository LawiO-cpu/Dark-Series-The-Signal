import { useEffect, useMemo, useRef, useState } from 'react';
import { EPISODES } from '../../data/episodes';
import {
  EVIDENCE_LINKS,
  EVIDENCE_NODES,
  INVENTORY_ITEMS,
  PEOPLE,
  THEORIES,
  TIMELINE_EVENTS,
} from '../../data/world';
import { PUZZLE_INTERCEPTS, WARDEN_PROTOCOL_LOG } from '../../data/puzzleLore';
import { SECRET_ARCADE_CASSETTE } from '../../data/benchmarkEnrichments';
import type { EpisodeDef, GameState, PanelId } from '../../types/game';
import {
  Copy,
  FileText,
  Keyboard,
  NotebookPen,
  Search,
  Trash2,
  X,
  ArrowUpRight,
} from 'lucide-react';

/* ===================== GLOBAL ARCHIVE SEARCH (Ctrl+K) ===================== */
type SearchCategory = 'all' | 'evidence' | 'intercepts' | 'tapes' | 'people' | 'timeline' | 'notes';

interface SearchResult {
  id: string;
  category: Exclude<SearchCategory, 'all'>;
  badge: string;
  title: string;
  snippet: string;
  meta: string;
  targetPanel?: PanelId;
  targetEpisodeIndex?: number;
  openCassette?: boolean;
}

export function GlobalSearchModal({
  state,
  onClose,
  onNavigate,
}: {
  state: GameState;
  onClose: () => void;
  onNavigate: (opts: { panel?: PanelId; episodeIndex?: number; openCassette?: boolean }) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const corpus = useMemo<SearchResult[]>(() => {
    const items: SearchResult[] = [];

    // Discovered Evidence
    EVIDENCE_NODES.filter((n) => state.discoveredEvidence.includes(n.id)).forEach((n) => {
      items.push({
        id: `ev_${n.id}`,
        category: 'evidence',
        badge: 'EVIDENCE',
        title: n.title,
        snippet: `${n.summary} ${n.detail}`,
        meta: `${n.episodeCode} · ${n.year}`,
        targetPanel: 'caseFilePanel',
      });
    });

    // Confirmed Links
    EVIDENCE_LINKS.filter((l) => state.discoveredLinks.includes(l.id)).forEach((l) => {
      items.push({
        id: `lk_${l.id}`,
        category: 'evidence',
        badge: 'LINK',
        title: l.conclusion,
        snippet: l.questionSolved ?? 'Confirmed red-thread deduction',
        meta: 'Case File Board',
        targetPanel: 'caseFilePanel',
      });
    });

    // Confirmed Theories
    THEORIES.filter((t) => state.confirmedTheories.includes(t.id)).forEach((t) => {
      items.push({
        id: `th_${t.id}`,
        category: 'evidence',
        badge: 'THEORY',
        title: t.title,
        snippet: `${t.statement} — ${t.implication}`,
        meta: 'Confirmed Theory',
        targetPanel: 'caseFilePanel',
      });
    });

    // Inventory items
    INVENTORY_ITEMS.filter((it) => state.inventory.includes(it.id)).forEach((it) => {
      items.push({
        id: `inv_${it.id}`,
        category: 'evidence',
        badge: 'ITEM',
        title: it.name,
        snippet: `${it.shortDesc} ${it.detail} ${it.temporalNote}`,
        meta: `Origin ${it.yearOrigin}`,
        targetPanel: 'inventoryPanel',
      });
    });

    // Warden Protocol Master Log + Unsealed Seam Intercepts
    items.push({
      id: 'warden_master',
      category: 'intercepts',
      badge: 'PROTOCOL',
      title: WARDEN_PROTOCOL_LOG.title,
      snippet: WARDEN_PROTOCOL_LOG.body,
      meta: WARDEN_PROTOCOL_LOG.code,
      targetPanel: 'puzzleNotebookPanel',
    });

    EPISODES.forEach((ep) => {
      const prog = state.puzzleState[ep.puzzle.id];
      if (!prog?.solved || prog.skipped) return;
      const ic = PUZZLE_INTERCEPTS[ep.puzzle.type];
      const hasArch = (prog.bestSolvedDifficulty ?? prog.solvedDifficulty) === 'archivist';
      items.push({
        id: `ic_${ep.id}`,
        category: 'intercepts',
        badge: hasArch ? 'ARCHIVIST' : 'INTERCEPT',
        title: ic.title,
        snippet: hasArch ? `${ic.note} [CLEARANCE] ${ic.archivistNote}` : ic.note,
        meta: `${ep.code} · ${ic.code} · ${ic.era}`,
        targetPanel: 'puzzleNotebookPanel',
      });
    });

    // Cassettes & transcripts
    EPISODES.filter((ep) => ep.cassette && ep.index <= state.highestEpisodeIndex).forEach((ep) => {
      const c = ep.cassette!;
      items.push({
        id: `tape_${c.id}`,
        category: 'tapes',
        badge: 'CASSETTE',
        title: `${c.label} — ${c.title}`,
        snippet: c.transcript.join(' '),
        meta: `${ep.code} · ${ep.year}`,
        targetPanel: 'storyPanel',
        targetEpisodeIndex: ep.index,
        openCassette: true,
      });
    });

    if (state.unlockedArcadeSecrets.includes('sec_arcade_any')) {
      items.push({
        id: `tape_${SECRET_ARCADE_CASSETTE.id}`,
        category: 'tapes',
        badge: 'SECRET TAPE',
        title: `${SECRET_ARCADE_CASSETTE.label} — ${SECRET_ARCADE_CASSETTE.title}`,
        snippet: SECRET_ARCADE_CASSETTE.transcript.join(' '),
        meta: 'Orbit Arcade Secret',
        targetPanel: 'storyPanel',
        openCassette: true,
      });
    }

    // People
    PEOPLE.filter((p) => state.unlockedPeople.includes(p.id)).forEach((p) => {
      const secretOpen = p.secretTheoryId && state.confirmedTheories.includes(p.secretTheoryId);
      items.push({
        id: `ppl_${p.id}`,
        category: 'people',
        badge: 'PERSON',
        title: p.name,
        snippet: `${p.role}. ${p.summary}${secretOpen ? ` ${p.secretNote}` : ''}`,
        meta: `Eras: ${p.yearsKnown.join(', ')}`,
        targetPanel: 'relationsPanel',
      });
    });

    // Timeline
    TIMELINE_EVENTS.filter((t) => state.unlockedTimeline.includes(t.id)).forEach((t) => {
      items.push({
        id: `tl_${t.id}`,
        category: 'timeline',
        badge: String(t.year),
        title: t.title,
        snippet: `${t.summary}${t.conflictNote ? ` Conflict: ${t.conflictNote}` : ''}`,
        meta: t.dateLabel,
        targetPanel: 'timelinePanel',
      });
    });

    // Field Discoveries
    state.discoveries.forEach((d) => {
      items.push({
        id: `disc_${d.id}`,
        category: 'notes',
        badge: d.category,
        title: d.title,
        snippet: d.text,
        meta: `${d.episodeCode} · ${d.timestamp}`,
        targetPanel: 'journalPanel',
      });
    });

    // Player scratchpad notes
    if (state.playerNotes.trim()) {
      items.push({
        id: 'player_scratchpad',
        category: 'notes',
        badge: 'SCRATCHPAD',
        title: 'Personal Investigator Notes',
        snippet: state.playerNotes,
        meta: 'Your Scratchpad',
      });
    }

    return items;
  }, [state]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return corpus
      .filter((item) => {
        if (category !== 'all' && item.category !== category) return false;
        if (!q) return true;
        return (
          item.title.toLowerCase().includes(q) ||
          item.snippet.toLowerCase().includes(q) ||
          item.meta.toLowerCase().includes(q) ||
          item.badge.toLowerCase().includes(q)
        );
      })
      .slice(0, 32);
  }, [corpus, category, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, category]);

  const handleSelect = (res: SearchResult) => {
    onClose();
    if (res.targetPanel || res.targetEpisodeIndex !== undefined || res.openCassette) {
      onNavigate({
        panel: res.targetPanel,
        episodeIndex: res.targetEpisodeIndex,
        openCassette: res.openCassette,
      });
    }
  };

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-[#04060a]/85 backdrop-blur-xs sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="Search investigation archive"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[calc(100dvh-1.25rem)] w-full max-w-2xl flex-col overflow-hidden border border-[#2c3849] bg-[#0b1017] shadow-2xl sm:max-h-[80dvh]">
        <div className="flex shrink-0 items-center gap-2.5 border-b border-[#1f2733] px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <Search className="h-4 w-4 shrink-0 text-[#d99b43]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[selectedIdx]) {
                e.preventDefault();
                handleSelect(filtered[selectedIdx]);
              } else if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              }
            }}
            placeholder='Search clues, tapes, "02:12", "1953"...'
            className="min-w-0 flex-1 bg-transparent text-base text-[#f0f4f8] outline-none placeholder:text-[#556272] sm:text-sm"
          />
          <span className="hidden font-mono text-[10px] text-[#667282] sm:inline">ESC</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close search"
            className="shrink-0 p-1 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[#19212c] bg-[#080c12] px-2.5 py-2 sm:px-3">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'evidence', label: 'Evidence' },
              { id: 'intercepts', label: 'Intercepts' },
              { id: 'tapes', label: 'Tapes' },
              { id: 'people', label: 'People' },
              { id: 'timeline', label: 'Timeline' },
              { id: 'notes', label: 'Field Log' },
            ] as const
          ).map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`px-2 py-1 font-mono text-[10px] transition-colors sm:px-2.5 ${
                category === c.id
                  ? 'border border-[#d99b43]/70 bg-[#1a140a] text-[#eab867]'
                  : 'border border-transparent text-[#8592a3] hover:text-[#f0f4f8]'
              }`}
            >
              {c.label}
            </button>
          ))}
          <span className="ml-auto font-mono text-[10px] tabular-nums text-[#556272]">
            {filtered.length} MATCH{filtered.length === 1 ? '' : 'ES'}
          </span>
        </div>

        <div className="min-h-0 flex-1 divide-y divide-[#161e29] overflow-y-auto cockpit-scroll">
          {filtered.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#667282] sm:p-8">
              No matching records discovered yet for “{query}”. Keep inspecting hotspots and unsealing locks.
            </div>
          ) : (
            filtered.map((res, idx) => (
              <button
                key={res.id}
                type="button"
                onClick={() => handleSelect(res)}
                onMouseEnter={() => setSelectedIdx(idx)}
                className={`flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left transition-colors sm:px-4 sm:py-3 ${
                  idx === selectedIdx ? 'bg-[#151a23]' : 'bg-transparent hover:bg-[#101620]'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-[10px]">
                    <span className="text-[#d99b43]">{res.badge}</span>
                    <span className="truncate text-[#5e6b7c]">· {res.meta}</span>
                  </div>
                  <strong className="block truncate text-sm text-[#f0f4f8]">{res.title}</strong>
                  <p className="line-clamp-2 text-xs text-[#9aa6b5]">{res.snippet}</p>
                </div>
                <ArrowUpRight className="mt-1 h-4 w-4 shrink-0 text-[#556272]" />
              </button>
            ))
          )}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#19212c] bg-[#080c12] px-3 py-2 font-mono text-[10px] text-[#5e6b7c] sm:px-4">
          <span>Spoiler-safe: searches only clues &amp; records you have uncovered.</span>
          <span className="hidden shrink-0 sm:inline">↑↓ Navigate · Enter Open</span>
        </div>
      </div>
    </div>
  );
}

/* ===================== INVESTIGATOR SCRATCHPAD DRAWER (N) ===================== */
export function ScratchpadDrawer({
  episode,
  notes,
  onChange,
  onClose,
}: {
  episode: EpisodeDef;
  notes: string;
  onChange: (next: string) => void;
  onClose: () => void;
}) {
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'fallback'>('idle');
  const [confirmClear, setConfirmClear] = useState(false);
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    areaRef.current?.focus();
    return () => {
      if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
    };
  }, []);

  const insertStamp = (text: string) => {
    const prefix = notes && !notes.endsWith('\n') && !notes.endsWith(' ') ? '\n' : '';
    onChange(`${notes}${prefix}${text}`);
    areaRef.current?.focus();
  };

  const wordCount = notes.trim() ? notes.trim().split(/\s+/).length : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#04060a]/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Investigator scratchpad"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-dvh w-full max-w-md flex-col border-l border-[#2c3849] bg-[#0a0f16] pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)] shadow-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#1f2733] px-4 py-3 sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <NotebookPen className="h-4 w-4 shrink-0 text-[#d99b43]" />
            <div className="min-w-0">
              <span className="block font-mono text-[10px] tracking-[0.18em] text-[#d99b43]">
                FIELD SCRATCHPAD
              </span>
              <h2 className="font-display text-2xl font-semibold leading-tight text-[#f0f4f8]">
                Investigator Notes
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scratchpad"
            className="shrink-0 p-1 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap gap-1.5 border-b border-[#1a222d] bg-[#070b10] px-3.5 py-2 sm:px-4 sm:py-2.5">
          {[
            { label: `+ ${episode.code}`, val: `[${episode.code} · ${episode.year}] ` },
            { label: '86.6 FM', val: '86.6 FM ' },
            { label: '02:12', val: '02:12 ' },
            { label: '+33 YRS', val: '1920 ↔ 1953 ↔ 1986 ↔ 2019 ' },
            { label: '[CODE]', val: '[CODE] ' },
            { label: '[THEORY]', val: '[THEORY] ' },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => insertStamp(chip.val)}
              className="border border-[#253040] bg-[#0d131c] px-2 py-0.5 font-mono text-[10px] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#eab867]"
            >
              {chip.label}
            </button>
          ))}
        </div>

        <textarea
          ref={areaRef}
          value={notes}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Jot down frequencies, lock codes, ratios, or suspect connections...\n\nExample:\n[${episode.code}] 1986 - 33 = 1953\nCheck Maren's left brow scar in 1953 plate.`}
          className="min-h-0 flex-1 resize-none bg-[#070a0f] p-3.5 font-mono text-base leading-relaxed text-[#e6eaef] outline-none placeholder:text-[#445163] sm:p-5 sm:text-xs"
        />

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-[#1f2733] bg-[#0a0f16] px-3.5 py-2.5 font-mono text-[10px] text-[#7c8a9b] sm:px-4 sm:py-3">
          <span>{wordCount} words · Autosaved locally</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (!notes.trim()) return;
                const markStatus = (next: 'copied' | 'fallback') => {
                  setCopyStatus(next);
                  if (copyTimerRef.current !== null) window.clearTimeout(copyTimerRef.current);
                  copyTimerRef.current = window.setTimeout(() => setCopyStatus('idle'), 2000);
                };
                const selectFallback = () => {
                  areaRef.current?.focus();
                  areaRef.current?.select();
                  markStatus('fallback');
                };
                if (!navigator.clipboard?.writeText) {
                  selectFallback();
                  return;
                }
                void navigator.clipboard
                  .writeText(notes)
                  .then(() => markStatus('copied'))
                  .catch(() => selectFallback());
              }}
              className="inline-flex items-center gap-1 border border-[#253040] px-2.5 py-1 text-[#cbd5e1] hover:border-[#d99b43]"
            >
              <Copy className="h-3 w-3" />
              {copyStatus === 'copied'
                ? 'Copied'
                : copyStatus === 'fallback'
                ? 'Selected (Ctrl/Cmd+C)'
                : 'Copy'}
            </button>
            {!confirmClear ? (
              <button
                type="button"
                onClick={() => notes.trim() && setConfirmClear(true)}
                className="inline-flex items-center gap-1 border border-[#253040] px-2.5 py-1 text-[#939fae] hover:border-[#c75a4a] hover:text-[#e07b6b]"
              >
                <Trash2 className="h-3 w-3" />
                Clear
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onChange('');
                  setConfirmClear(false);
                }}
                className="bg-[#c75a4a] px-2.5 py-1 font-semibold text-[#07090d]"
              >
                Confirm Clear
              </button>
            )}
          </div>
        </div>
      </aside>
    </div>
  );
}

/* ===================== KEYBOARD SHORTCUT CHEAT-SHEET (?) ===================== */
export function ShortcutHelpModal({ onClose }: { onClose: () => void }) {
  const groups = [
    {
      title: 'INVESTIGATION',
      items: [
        { key: 'F', desc: 'Toggle brass Flashlight & reveal hidden-ink marks' },
        { key: 'R', desc: 'Toggle Pocket Dead-Band Radio tuner (86.0–90.0 FM)' },
        { key: 'V', desc: 'Trigger 86.6 FM Signal Pulse inside scene' },
        { key: '`', desc: 'Toggle SignalOS local terminal' },
        { key: 'N', desc: 'Open / close Investigator Scratchpad' },
        { key: 'Ctrl / ⌘ + K', desc: 'Search discovered archive & transcripts' },
      ],
    },
    {
      title: 'NAVIGATION',
      items: [
        { key: 'C', desc: 'Toggle Case File & Evidence Board' },
        { key: 'M', desc: 'Toggle 4-Era Blackwood Map' },
        { key: '?', desc: 'Open this keyboard shortcut guide' },
        { key: 'Esc', desc: 'Close active overlay, or open Pause Menu' },
      ],
    },
    {
      title: 'TERMINAL & SEARCH',
      items: [
        { key: 'Tab', desc: 'Autocomplete SignalOS command' },
        { key: '↑ / ↓', desc: 'Recall command history / move selection' },
        { key: 'Enter', desc: 'Execute command or jump to search match' },
      ],
    },
  ];

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    closeBtnRef.current?.focus();
  }, []);

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#04060a]/85 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcutGuideTitle"
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onClose();
        }
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="my-auto flex max-h-[calc(100dvh-1.25rem)] w-full max-w-lg flex-col overflow-hidden border border-[#2c3849] bg-[#0c1118] shadow-2xl sm:max-h-[90dvh]">
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#1f2733] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <Keyboard className="h-4 w-4 shrink-0 text-[#d99b43]" />
            <div className="min-w-0">
              <span className="font-mono text-[10px] tracking-[0.18em] text-[#d99b43]">
                CONTROLS REFERENCE
              </span>
              <h2 id="shortcutGuideTitle" className="font-display text-2xl font-semibold leading-tight text-[#f0f4f8]">
                Keyboard Shortcuts
              </h2>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts"
            className="shrink-0 p-1 text-[#939fae] hover:text-[#f0f4f8]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto cockpit-scroll px-4 py-3 sm:space-y-4 sm:px-6 sm:py-4">
          {groups.map((g) => (
            <div key={g.title} className="space-y-1.5 sm:space-y-2">
              <p className="font-mono text-[10px] tracking-[0.18em] text-[#5ba4a4]">{g.title}</p>
              <div className="divide-y divide-[#18202c] border border-[#1f2733] bg-[#080c12]">
                {g.items.map((it) => (
                  <div key={it.key} className="flex items-center justify-between gap-3 px-3 py-2 text-xs sm:gap-4 sm:px-3.5">
                    <span className="min-w-0 text-[#cbd5e1]">{it.desc}</span>
                    <kbd className="shrink-0 border border-[#323e50] bg-[#131922] px-2 py-0.5 font-mono text-[10px] text-[#eab867]">
                      {it.key}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <p className="flex shrink-0 items-center gap-1.5 border-t border-[#1f2733] bg-[#090d14] px-4 py-2.5 text-[11px] text-[#667282] sm:px-6 sm:py-3">
          <FileText className="h-3.5 w-3.5 shrink-0 text-[#5ba4a4]" />
          <span>Your scratchpad notes are also included when exporting your Final Case Dossier.</span>
        </p>
      </div>
    </div>
  );
}
