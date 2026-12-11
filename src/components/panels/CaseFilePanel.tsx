import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CONTRADICTIONS,
  EVIDENCE_LINKS,
  EVIDENCE_NODES,
  INVENTORY_ITEMS,
  OPEN_QUESTIONS,
  THEORIES,
} from '../../data/world';
import {
  CONTRADICTION_CONFRONTATIONS,
  FALSE_TRAIL_HYPOTHESES,
  INVESTIGATOR_TAG_META,
  INVESTIGATOR_TAG_ORDER,
  TOWN_RECORD_CLIPPINGS,
} from '../../data/immersiveSystems';
import type { GameState, InvestigatorTag, YearKey } from '../../types/game';
import { computeCaseResolution } from '../../state/gameReducer';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import {
  Check,
  Link2,
  Pin,
  AlertTriangle,
  Sparkles,
  RotateCcw,
  Eye,
  Newspaper,
  Scale,
  MessageSquareWarning,
  Tag,
  LayoutGrid,
  GitBranch,
  Clock,
} from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';

function RedactionStrip({
  label,
  text,
  stamp,
  revealed,
  onReveal,
}: {
  label: string;
  text: string;
  stamp: string;
  revealed: boolean;
  onReveal: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const [holding, setHolding] = useState(false);
  const lastXRef = useRef<number | null>(null);
  const doneRef = useRef(revealed);

  useEffect(() => {
    doneRef.current = revealed;
    if (revealed) setProgress(100);
  }, [revealed]);

  useEffect(() => {
    if (progress >= 100 && !revealed && !doneRef.current) {
      doneRef.current = true;
      setHolding(false);
      onReveal();
    }
  }, [progress, revealed, onReveal]);

  // Smooth press-and-hold phosphor ink peel
  useEffect(() => {
    if (!holding || revealed) return;
    let rafId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setProgress((prev) => Math.min(100, prev + dt * 135));
      if (!doneRef.current) rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [holding, revealed]);

  const handleScrub = (clientX: number) => {
    if (doneRef.current || revealed) return;
    if (lastXRef.current !== null) {
      const delta = Math.abs(clientX - lastXRef.current);
      if (delta > 1) {
        setProgress((prev) => Math.min(100, prev + delta * 0.65));
      }
    }
    lastXRef.current = clientX;
  };

  if (revealed) {
    return (
      <div className="border border-[#5ba4a4]/60 bg-[#071518] px-3 py-2.5 space-y-1">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
          <span className="text-[#9ee0d8]">✓ DE-REDACTED · {label}</span>
          <span className="text-[#77c294]">{stamp}</span>
        </div>
        <p className="font-mono text-xs leading-relaxed text-[#e6f3f1]">{text}</p>
      </div>
    );
  }

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Reveal suppressed line: ${label}. Press and hold, scrub across, or press Enter.`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          if (!doneRef.current) {
            doneRef.current = true;
            setProgress(100);
            onReveal();
          }
        }
      }}
      onPointerDown={(e) => {
        if (doneRef.current) return;
        const reduced = document.documentElement.dataset.reducedMotion === 'true';
        if (reduced) {
          doneRef.current = true;
          setProgress(100);
          onReveal();
          return;
        }
        e.currentTarget.setPointerCapture(e.pointerId);
        lastXRef.current = e.clientX;
        setHolding(true);
        soundEngine.playStaticBurst(0.08);
      }}
      onPointerMove={(e) => {
        if (!holding || doneRef.current) return;
        handleScrub(e.clientX);
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
        lastXRef.current = null;
        setHolding(false);
      }}
      onPointerCancel={() => {
        lastXRef.current = null;
        setHolding(false);
      }}
      className="group relative touch-none select-none overflow-hidden border border-dashed border-[#c75a4a]/60 bg-[#050608] px-3 py-2.5 cursor-pointer transition-colors hover:border-[#eab867]"
      style={{
        backgroundImage:
          'repeating-linear-gradient(-45deg, rgba(199,90,74,0.08) 0px, rgba(199,90,74,0.08) 4px, rgba(5,6,8,0.96) 4px, rgba(5,6,8,0.96) 10px)',
      }}
    >
      {/* Revealed ink-peel progress layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 bg-[#5ba4a4]/22 transition-[width] duration-75"
        style={{ width: `${Math.round(progress)}%` }}
      />
      <div className="relative flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
        <span className="text-[#e07b6b]">{label}</span>
        <span className="tabular-nums text-[#eab867]">
          {progress > 0 ? `LIFTING INK ${Math.round(progress)}%` : 'HOLD OR SCRUB (+2 EV)'}
        </span>
      </div>
      <div className="relative mt-1.5 flex items-center gap-1.5">
        <span className="block h-3.5 flex-1 bg-[#020305] border border-[#1b222c]" aria-hidden="true" />
        <span className="block h-3.5 w-16 bg-[#020305] border border-[#1b222c]" aria-hidden="true" />
      </div>
    </div>
  );
}

export type CaseFileTab = 'board' | 'theories' | 'contradictions' | 'archive';

interface CaseFilePanelProps {
  state: GameState;
  initialTab?: CaseFileTab;
  onConnect: (linkId: string) => void;
  onPinToggle: (evidenceId: string) => void;
  onConfirmTheory: (theoryId: string) => void;
  onMoveBoardNode: (nodeId: string, x: number, y: number) => void;
  onApplyBoardLayout?: (layout: Record<string, { x: number; y: number }>) => void;
  onResetBoardLayout: () => void;
  onSelectFalseTrail?: (trailId: string | null) => void;
  onReviseFalseTrail?: (trailId: string) => void;
  onConfrontationResult?: (contradictionId: string, correct: boolean) => void;
  onSetEvidenceTag?: (evidenceId: string, tag: InvestigatorTag | null) => void;
  onDeredactDoc?: (docId: string) => void;
}

type EraFilter = 'ALL' | YearKey;
type BoardArrangeMode = 'era' | 'threads' | 'grid';

function distributeAxis(index: number, count: number, min: number, max: number): number {
  if (count <= 1) return Math.round((min + max) / 2);
  return Math.round((min + (index / (count - 1)) * (max - min)) * 10) / 10;
}

function buildOrganizedBoardLayout(
  mode: BoardArrangeMode,
  nodes: typeof EVIDENCE_NODES,
  discoveredLinks: string[]
): Record<string, { x: number; y: number }> {
  const layout: Record<string, { x: number; y: number }> = {};
  if (nodes.length === 0) return layout;

  if (mode === 'grid') {
    const cols = nodes.length <= 2 ? nodes.length : nodes.length <= 6 ? 3 : 4;
    const rows = Math.ceil(nodes.length / cols);
    nodes.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const rowCount = r === rows - 1 ? nodes.length - r * cols : cols;
      const c = idx % cols;
      layout[n.id] = {
        x: distributeAxis(c, rowCount, cols <= 2 ? 30 : 14, cols <= 2 ? 70 : 86),
        y: distributeAxis(r, rows, rows === 1 ? 48 : 17, rows === 1 ? 48 : 83),
      };
    });
    return layout;
  }

  if (mode === 'era') {
    const eras: YearKey[] = [1920, 1953, 1986, 2019];
    const subColumns: { year: YearKey; items: typeof EVIDENCE_NODES }[] = [];
    eras.forEach((yr) => {
      const bucket = nodes.filter((n) => n.year === yr);
      if (bucket.length === 0) return;
      if (bucket.length <= 4) {
        subColumns.push({ year: yr, items: bucket });
      } else {
        const splitAt = Math.ceil(bucket.length / 2);
        subColumns.push({ year: yr, items: bucket.slice(0, splitAt) });
        subColumns.push({ year: yr, items: bucket.slice(splitAt) });
      }
    });

    const totalCols = subColumns.length;
    subColumns.forEach((col, colIdx) => {
      const x = distributeAxis(colIdx, totalCols, totalCols <= 2 ? 32 : 12, totalCols <= 2 ? 68 : 88);
      const count = col.items.length;
      col.items.forEach((n, rowIdx) => {
        layout[n.id] = {
          x,
          y: distributeAxis(rowIdx, count, count === 1 ? 48 : 16, count === 1 ? 48 : 84),
        };
      });
    });
    return layout;
  }

  // mode === 'threads': place confirmed connected chains side-by-side, then unlinked records neatly below
  const knownSet = new Set(nodes.map((n) => n.id));
  const adj = new Map<string, string[]>();
  nodes.forEach((n) => adj.set(n.id, []));

  discoveredLinks.forEach((lid) => {
    const link = EVIDENCE_LINKS.find((l) => l.id === lid);
    if (!link || !knownSet.has(link.from) || !knownSet.has(link.to)) return;
    adj.get(link.from)?.push(link.to);
    adj.get(link.to)?.push(link.from);
  });

  const visited = new Set<string>();
  const connectedOrdered: typeof EVIDENCE_NODES = [];
  const isolated: typeof EVIDENCE_NODES = [];

  nodes.forEach((start) => {
    if (visited.has(start.id)) return;
    const neighbors = adj.get(start.id) ?? [];
    if (neighbors.length === 0) {
      visited.add(start.id);
      isolated.push(start);
      return;
    }
    const queue = [start.id];
    visited.add(start.id);
    while (queue.length > 0) {
      const curId = queue.shift()!;
      const node = nodes.find((n) => n.id === curId);
      if (node) connectedOrdered.push(node);
      for (const nxt of adj.get(curId) ?? []) {
        if (!visited.has(nxt)) {
          visited.add(nxt);
          queue.push(nxt);
        }
      }
    }
  });

  const ordered = [...connectedOrdered, ...isolated];
  const cols = ordered.length <= 2 ? ordered.length : ordered.length <= 6 ? 3 : 4;
  const rows = Math.ceil(ordered.length / cols);
  ordered.forEach((n, idx) => {
    const r = Math.floor(idx / cols);
    const rowCount = r === rows - 1 ? ordered.length - r * cols : cols;
    const c = idx % cols;
    layout[n.id] = {
      x: distributeAxis(c, rowCount, cols <= 2 ? 30 : 14, cols <= 2 ? 70 : 86),
      y: distributeAxis(r, rows, rows === 1 ? 48 : 17, rows === 1 ? 48 : 83),
    };
  });
  return layout;
}

export function CaseFilePanel({
  state,
  initialTab = 'board',
  onConnect,
  onPinToggle,
  onConfirmTheory,
  onMoveBoardNode,
  onApplyBoardLayout,
  onResetBoardLayout,
  onSelectFalseTrail,
  onReviseFalseTrail,
  onConfrontationResult,
  onSetEvidenceTag,
  onDeredactDoc,
}: CaseFilePanelProps) {
  const [tab, setTab] = useState<CaseFileTab>(initialTab);
  const [openConfrontationId, setOpenConfrontationId] = useState<string | null>(null);
  const [wrongReplyByContra, setWrongReplyByContra] = useState<Record<string, string>>({});
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [firstId, setFirstId] = useState<string | null>(null);
  const [secondId, setSecondId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [activeArrange, setActiveArrange] = useState<BoardArrangeMode | null>(null);
  const [eraFilter, setEraFilter] = useState<EraFilter>('ALL');
  const [showLinkHints, setShowLinkHints] = useState(false);
  const [boardCoachDismissed, setBoardCoachDismissed] = useState(false);
  const [cursorPct, setCursorPct] = useState<{ x: number; y: number } | null>(null);
  const [dragState, setDragState] = useState<{
    id: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const [feedback, setFeedback] = useState<string>('Choose two evidence nodes on the board to test a link, or drag cards to arrange them.');

  const resolution = useMemo(() => computeCaseResolution(state), [state]);
  const knownNodes = useMemo(
    () => EVIDENCE_NODES.filter((n) => state.discoveredEvidence.includes(n.id)),
    [state.discoveredEvidence]
  );

  const visibleContradictions = useMemo(
    () => CONTRADICTIONS.filter((c) => state.discoveredEvidence.includes(c.triggerEvidenceId)),
    [state.discoveredEvidence]
  );

  const openContradictions = useMemo(
    () => visibleContradictions.filter((c) => !state.confirmedTheories.includes(c.resolvedByTheoryId)),
    [visibleContradictions, state.confirmedTheories]
  );

  const solvedQuestions = useMemo(() => {
    const s = new Set<string>();
    state.discoveredLinks.forEach((lid) => {
      const link = EVIDENCE_LINKS.find((l) => l.id === lid);
      if (link?.questionSolved) s.add(link.questionSolved);
    });
    return s;
  }, [state.discoveredLinks]);

  const selectNode = (id: string) => {
    soundEngine.playClick();
    if (firstId === id) {
      setFirstId(secondId);
      setSecondId(null);
      return;
    }
    if (secondId === id) {
      setSecondId(null);
      return;
    }
    if (!firstId) setFirstId(id);
    else if (!secondId) setSecondId(id);
    else {
      setFirstId(secondId);
      setSecondId(id);
    }
  };

  const handleConnect = () => {
    if (!firstId || !secondId) return;
    const match = EVIDENCE_LINKS.find(
      (l) =>
        (l.from === firstId && l.to === secondId) ||
        (l.from === secondId && l.to === firstId)
    );
    if (!match) {
      soundEngine.playError();
      setFeedback('No direct causal link supported between those two records yet.');
      return;
    }
    if (state.discoveredLinks.includes(match.id)) {
      setFeedback('That connection is already pinned to your board.');
      return;
    }
    soundEngine.playDiscovery('Red thread drawn — deduction confirmed');
    onConnect(match.id);
    setFeedback(`Link confirmed: ${match.conclusion}`);
    setFirstId(null);
    setSecondId(null);
  };

  const getPos = (nodeId: string) => {
    const custom = state.boardLayout?.[nodeId];
    if (custom) return custom;
    const def = EVIDENCE_NODES.find((n) => n.id === nodeId);
    return { x: def?.x ?? 50, y: def?.y ?? 50 };
  };

  // Nodes that participate in at least one valid, undiscovered link between already-discovered cards
  const linkableNodeIds = useMemo(() => {
    const set = new Set<string>();
    EVIDENCE_LINKS.forEach((l) => {
      if (state.discoveredLinks.includes(l.id)) return;
      if (state.discoveredEvidence.includes(l.from) && state.discoveredEvidence.includes(l.to)) {
        set.add(l.from);
        set.add(l.to);
      }
    });
    return set;
  }, [state.discoveredEvidence, state.discoveredLinks]);

  const hasCustomLayout = Object.keys(state.boardLayout ?? {}).length > 0;

  const firstNode = EVIDENCE_NODES.find((n) => n.id === firstId);
  const secondNode = EVIDENCE_NODES.find((n) => n.id === secondId);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1f2733] pb-3">
        <div>
          <p className="font-mono text-[11px] tracking-[0.18em] text-[#d99b43]">CASE FILE</p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
            Build the truth from what you actually found.
          </h2>
        </div>
        <div className="text-right">
          <span className="block font-mono text-[10px] tracking-widest text-[#939fae]">CASE RESOLUTION</span>
          <strong className="font-mono text-xl font-semibold tabular-nums text-[#eab867]">{resolution}%</strong>
        </div>
      </header>

      <div className="h-1.5 w-full bg-[#141a24]">
        <div className="h-full bg-[#d99b43] transition-all duration-300" style={{ width: `${resolution}%` }} />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-[#1f2733] pb-2" role="tablist" aria-label="Case File sections">
        {(
          [
            { id: 'board', label: 'Known' },
            { id: 'theories', label: `Theories · ${state.confirmedTheories.length}/${THEORIES.length}` },
            { id: 'contradictions', label: `Contradictions · ${openContradictions.length}` },
            {
              id: 'archive',
              label: (() => {
                const pending = TOWN_RECORD_CLIPPINGS.filter(
                  (cl) =>
                    state.highestEpisodeIndex >= cl.unlockEpisodeIndex &&
                    !(state.deredactedDocs ?? []).includes(cl.id)
                ).length;
                return pending > 0 ? `Archive · ${pending} sealed` : 'Archive';
              })(),
            },
          ] as { id: CaseFileTab; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              soundEngine.playClick();
              setTab(t.id);
            }}
            className={`px-4 py-2 text-xs font-medium tracking-wider whitespace-nowrap transition-colors ${
              tab === t.id
                ? 'bg-[#1a222f] text-[#eab867] border border-[#323e50]'
                : 'text-[#939fae] border border-transparent hover:text-[#e6eaef]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* KNOWN / VISUAL EVIDENCE BOARD */}
      {tab === 'board' && (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4 border border-[#1f2733] bg-[#0c1118] px-5 py-3.5 text-center sm:text-left">
            <div>
              <span className="block text-xs text-[#939fae]">Known evidence</span>
              <strong className="font-mono text-xl tabular-nums text-[#f0f4f8]">
                {knownNodes.length} <span className="text-xs text-[#667282]">/ {EVIDENCE_NODES.length}</span>
              </strong>
            </div>
            <div>
              <span className="block text-xs text-[#939fae]">Supported links</span>
              <strong className="font-mono text-xl tabular-nums text-[#eab867]">
                {state.discoveredLinks.length} <span className="text-xs text-[#667282]">/ {EVIDENCE_LINKS.length}</span>
              </strong>
            </div>
            <div>
              <span className="block text-xs text-[#939fae]">Open contradictions</span>
              <strong className="font-mono text-xl tabular-nums text-[#c75a4a]">
                {openContradictions.length}
              </strong>
            </div>
          </div>

          {knownNodes.length >= 2 && state.discoveredLinks.length === 0 && !boardCoachDismissed && (
            <aside
              aria-label="How to connect evidence"
              className="border border-[#2b3c44] bg-[#0a1318] px-4 py-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                <span className="tracking-[0.16em] text-[#5ba4a4] tabular-nums">
                  HOW TO DRAW RED THREAD · {firstId ? (secondId ? '2/2 SELECTED' : '1/2 SELECTED') : 'STEP 1 OF 2'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setBoardCoachDismissed(true);
                  }}
                  className="text-[#7fa2ad] hover:text-[#f0f4f8] whitespace-nowrap"
                >
                  Hide tip
                </button>
              </div>
              <p className="text-xs leading-relaxed text-[#cbd5e1]">
                Tap any <strong className="text-[#f0f4f8]">two evidence cards</strong> on the board, then press <strong className="text-[#eab867]">Connect</strong> in the tray to verify a deduction and unlock Theories.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {linkableNodeIds.size > 0 && !showLinkHints && (
                  <button
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setShowLinkHints(true);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#5ba4a4] bg-[#0e2226] px-3 py-1 font-mono text-[11px] text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Highlight Linkable Cards ({linkableNodeIds.size})
                  </button>
                )}
                {showLinkHints && linkableNodeIds.size > 0 && (
                  <span className="font-mono text-[11px] text-[#9ee0d8]">
                    Teal-outlined cards can connect right now — tap two, then press Connect.
                  </span>
                )}
                {linkableNodeIds.size === 0 && (
                  <span className="font-mono text-[11px] text-[#939fae]">
                    Inspect more scene clues to gather a matching pair for your board.
                  </span>
                )}
              </div>
            </aside>
          )}

          {/* Board toolbar: era filter, smart board organization, linkable hint pulse, reset layout */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1 border border-[#1f2733] bg-[#0c1118] p-1" role="group" aria-label="Filter evidence by year">
              {(['ALL', 1920, 1953, 1986, 2019] as EraFilter[]).map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setEraFilter(yr);
                  }}
                  className={`px-2.5 py-1 font-mono text-[11px] tabular-nums whitespace-nowrap transition-colors ${
                    eraFilter === yr
                      ? 'border border-[#3a485d] bg-[#1a222f] text-[#eab867]'
                      : 'border border-transparent text-[#939fae] hover:text-[#e6eaef]'
                  }`}
                >
                  {yr === 'ALL' ? 'All Years' : yr}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {knownNodes.length > 1 && (
                <div
                  className="flex items-center gap-0.5 border border-[#232d3b] bg-[#0c1118] p-1"
                  role="group"
                  aria-label="Organize evidence board layout"
                >
                  <span className="hidden px-2 font-mono text-[10px] tracking-wider text-[#7c8a9b] sm:inline">
                    Organize
                  </span>
                  {(
                    [
                      { id: 'era', label: 'By Era', icon: Clock },
                      { id: 'threads', label: 'By Threads', icon: GitBranch },
                      { id: 'grid', label: 'Tidy Grid', icon: LayoutGrid },
                    ] as const
                  ).map((opt) => {
                    const Icon = opt.icon;
                    const active = activeArrange === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          soundEngine.playClick();
                          const nextLayout = buildOrganizedBoardLayout(
                            opt.id,
                            knownNodes,
                            state.discoveredLinks
                          );
                          if (onApplyBoardLayout) {
                            onApplyBoardLayout(nextLayout);
                          } else {
                            Object.entries(nextLayout).forEach(([nid, pt]) =>
                              onMoveBoardNode(nid, pt.x, pt.y)
                            );
                          }
                          setActiveArrange(opt.id);
                          setFeedback(
                            opt.id === 'era'
                              ? `Organized ${knownNodes.length} cards chronologically (1920 → 2019).`
                              : opt.id === 'threads'
                              ? 'Grouped connected causal threads side-by-side.'
                              : `Aligned ${knownNodes.length} cards into an even grid.`
                          );
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 font-mono text-[11px] whitespace-nowrap transition-colors ${
                          active
                            ? 'border border-[#d99b43]/70 bg-[#1c160d] text-[#f7dfad]'
                            : 'border border-transparent text-[#cbd5e1] hover:bg-[#141c27] hover:text-[#f0f4f8]'
                        }`}
                      >
                        <Icon className="h-3 w-3 text-[#d99b43]" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              <button
                type="button"
                aria-pressed={showLinkHints}
                onClick={() => {
                  soundEngine.playClick();
                  setShowLinkHints((v) => !v);
                }}
                className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] whitespace-nowrap transition-colors ${
                  showLinkHints
                    ? 'border-[#5ba4a4] bg-[#5ba4a4]/15 text-[#9ee0d8]'
                    : 'border-[#253040] bg-[#0c1118] text-[#939fae] hover:text-[#e6eaef]'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                {showLinkHints ? `Linkable (${linkableNodeIds.size})` : 'Highlight Linkable'}
              </button>
              {hasCustomLayout && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveArrange(null);
                    onResetBoardLayout();
                    setFeedback('Restored default board positions.');
                  }}
                  className="inline-flex items-center gap-1 border border-[#253040] bg-[#0c1118] px-2.5 py-1.5 font-mono text-[11px] whitespace-nowrap text-[#939fae] hover:border-[#d99b43] hover:text-[#e6eaef]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_310px]">
            {/* Visual cork/noir board */}
            <div className="flex min-w-0 flex-col border border-[#232d3b] bg-[#080b10]">
              <div className="relative min-h-[380px] overflow-x-auto sm:min-h-[430px]">
                {knownNodes.length === 0 ? (
                  <div className="flex h-[380px] flex-col items-center justify-center p-8 text-center sm:h-[430px]">
                    <p className="font-display text-2xl text-[#cbd5e1]">The board is clear.</p>
                    <p className="mt-2 max-w-sm text-sm text-[#9fb0c2]">
                      Inspect hotspots inside Story scenes to pin recovered evidence cards here and connect them with red thread.
                    </p>
                  </div>
                ) : (
                  <div
                    ref={boardRef}
                    className="relative h-[clamp(360px,56dvh,560px)] min-w-[560px] w-full select-none md:min-w-0"
                    onPointerMove={(e) => {
                      if (!firstNode || secondNode || dragState?.moved) return;
                      const rect = boardRef.current?.getBoundingClientRect();
                      if (!rect) return;
                      const pctX = Math.max(8, Math.min(92, ((e.clientX - rect.left) / rect.width) * 100));
                      const pctY = Math.max(10, Math.min(90, ((e.clientY - rect.top) / rect.height) * 100));
                      setCursorPct({ x: pctX, y: pctY });
                    }}
                    onPointerLeave={() => {
                      if (cursorPct !== null) setCursorPct(null);
                    }}
                  >
                    {/* Subtle archival pinboard grid + ambient corner vignette */}
                    <div
                      className="pointer-events-none absolute inset-0 opacity-20"
                      style={{
                        backgroundImage:
                          'radial-gradient(circle, #38495e 1px, transparent 1px)',
                        backgroundSize: '28px 28px',
                      }}
                    />
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background:
                          'radial-gradient(ellipse at 50% 45%, rgba(217,155,67,0.04) 0%, rgba(5,7,11,0.45) 100%)',
                      }}
                    />
                    {activeArrange === 'era' && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-6 top-2.5 flex justify-between border-b border-[#1c2635]/70 pb-1 font-mono text-[10px] tracking-[0.2em] text-[#8ea0b5]"
                      >
                        <span>1920</span>
                        <span>1953</span>
                        <span>1986</span>
                        <span>2019</span>
                      </div>
                  )}

                  {/* SVG curved archival thread layer */}
                  <svg
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    className="pointer-events-none absolute inset-0 h-full w-full"
                    aria-hidden="true"
                  >
                    {state.discoveredLinks.map((lid, idx) => {
                      const link = EVIDENCE_LINKS.find((l) => l.id === lid);
                      if (!link) return null;
                      const pa = getPos(link.from);
                      const pb = getPos(link.to);
                      const x1 = pa.x * 10;
                      const y1 = Math.max(20, pa.y * 10 - 34);
                      const x2 = pb.x * 10;
                      const y2 = Math.max(20, pb.y * 10 - 34);
                      const midX = (x1 + x2) / 2;
                      const span = Math.hypot(x2 - x1, y2 - y1);
                      const sag = Math.min(82, 22 + span * 0.09) * (idx % 2 === 0 ? 1 : 0.72);
                      const midY = Math.min(970, (y1 + y2) / 2 + sag);
                      const focusNodeId = hoveredId ?? firstId ?? secondId;
                      const isFocused =
                        !focusNodeId || link.from === focusNodeId || link.to === focusNodeId;
                      const strokeColor = link.isContradiction ? '#dc6b59' : '#e8ac4e';

                      return (
                        <g key={lid} opacity={isFocused ? 0.94 : 0.28}>
                          {/* Subtle shadow cord beneath thread */}
                          <path
                            d={`M ${x1} ${y1 + 6} Q ${midX} ${midY + 8} ${x2} ${y2 + 6}`}
                            fill="none"
                            stroke="#020306"
                            strokeWidth="3.2"
                            vectorEffect="non-scaling-stroke"
                            opacity="0.55"
                          />
                          <path
                            d={`M ${x1} ${y1} Q ${midX} ${midY} ${x2} ${y2}`}
                            fill="none"
                            stroke={strokeColor}
                            strokeWidth={focusNodeId && isFocused ? '2.4' : '1.85'}
                            strokeDasharray={link.isContradiction ? '7 5' : undefined}
                            vectorEffect="non-scaling-stroke"
                          />
                        </g>
                      );
                    })}
                    {/* Live rubber-band thread to cursor while picking second node */}
                    {firstNode && !secondNode && cursorPct && !dragState?.moved && (() => {
                      const p1 = getPos(firstNode.id);
                      const x1 = p1.x * 10;
                      const y1 = Math.max(20, p1.y * 10 - 34);
                      const x2 = cursorPct.x * 10;
                      const y2 = cursorPct.y * 10;
                      return (
                        <path
                          d={`M ${x1} ${y1} Q ${(x1 + x2) / 2} ${Math.min(970, (y1 + y2) / 2 + 28)} ${x2} ${y2}`}
                          fill="none"
                          stroke="#e06f5d"
                          strokeWidth="1.7"
                          strokeDasharray="5 5"
                          vectorEffect="non-scaling-stroke"
                          opacity="0.82"
                        />
                      );
                    })()}
                    {firstNode && secondNode && (() => {
                      const p1 = getPos(firstNode.id);
                      const p2 = getPos(secondNode.id);
                      const x1 = p1.x * 10;
                      const y1 = Math.max(20, p1.y * 10 - 34);
                      const x2 = p2.x * 10;
                      const y2 = Math.max(20, p2.y * 10 - 34);
                      return (
                        <path
                          d={`M ${x1} ${y1} Q ${(x1 + x2) / 2} ${Math.min(970, (y1 + y2) / 2 + 32)} ${x2} ${y2}`}
                          fill="none"
                          stroke="#f5ce7a"
                          strokeWidth="2.1"
                          strokeDasharray="4 4"
                          vectorEffect="non-scaling-stroke"
                          opacity="0.92"
                        />
                      );
                    })()}
                  </svg>

                  {/* Draggable Evidence cards */}
                  {knownNodes.map((node) => {
                    const pos = getPos(node.id);
                    const selected = node.id === firstId || node.id === secondId;
                    const pinned = state.pinnedEvidence.includes(node.id);
                    const matchesEra = eraFilter === 'ALL' || node.year === 'ALL' || node.year === eraFilter;
                    const isHinted = showLinkHints && linkableNodeIds.has(node.id);
                    const isDragging = dragState?.id === node.id && dragState.moved;
                    return (
                      <div
                        key={node.id}
                        role="button"
                        tabIndex={0}
                        onMouseEnter={() => setHoveredId(node.id)}
                        onMouseLeave={() => setHoveredId((cur) => (cur === node.id ? null : cur))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            selectNode(node.id);
                          }
                        }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          e.currentTarget.setPointerCapture(e.pointerId);
                          setDragState({
                            id: node.id,
                            startClientX: e.clientX,
                            startClientY: e.clientY,
                            origX: pos.x,
                            origY: pos.y,
                            moved: false,
                          });
                        }}
                        onPointerMove={(e) => {
                          if (!dragState || dragState.id !== node.id) return;
                          e.stopPropagation();
                          const rect = boardRef.current?.getBoundingClientRect();
                          if (!rect) return;
                          const dist = Math.hypot(e.clientX - dragState.startClientX, e.clientY - dragState.startClientY);
                          if (dist > 5 || dragState.moved) {
                            if (!dragState.moved) {
                              setActiveArrange(null);
                              setDragState((prev) => (prev ? { ...prev, moved: true } : null));
                            }
                            const pctX = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
                            const pctY = Math.max(13, Math.min(87, ((e.clientY - rect.top) / rect.height) * 100));
                            onMoveBoardNode(node.id, pctX, pctY);
                          }
                        }}
                        onPointerUp={(e) => {
                          if (!dragState || dragState.id !== node.id) return;
                          e.stopPropagation();
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          }
                          if (!dragState.moved) {
                            selectNode(node.id);
                          }
                          setDragState(null);
                        }}
                        onPointerCancel={(e) => {
                          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                            e.currentTarget.releasePointerCapture(e.pointerId);
                          }
                          setDragState(null);
                        }}
                        style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                        className={`group absolute w-32 sm:w-36 -translate-x-1/2 -translate-y-1/2 touch-none border px-2 sm:px-2.5 pt-3 pb-2 text-left shadow-md ${
                          isDragging
                            ? 'z-30 cursor-grabbing shadow-2xl scale-[1.06]'
                            : 'cursor-grab transition-[left,top,opacity,border-color] duration-300 ease-out'
                        } ${
                          selected
                            ? 'z-20 border-[#eab867] bg-[#1b1710] scale-[1.04]'
                            : isHinted
                            ? 'z-10 border-[#5ba4a4] bg-[#0c1a1d] ring-1 ring-[#5ba4a4]/45'
                            : 'z-10 border-[#2b3647] bg-[#0e131b]/95 hover:border-[#788ca8]'
                        } ${matchesEra ? 'opacity-100' : 'opacity-25'}`}
                      >
                        {/* Tactile brass/crimson pushpin at top anchor */}
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute -top-1.5 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full border shadow-xs ${
                            selected
                              ? 'border-[#fff2cc] bg-[#eab867]'
                              : pinned
                              ? 'border-[#ffd98a] bg-[#d99b43]'
                              : 'border-[#f4a89a]/80 bg-[#c75a4a]'
                          }`}
                        />
                        <div className="flex items-center justify-between gap-1 font-mono text-[10px] text-[#939fae]">
                          <span>{node.year} · {node.episodeCode}</span>
                          <span className="flex items-center gap-1">
                            {isHinted && <span className="h-1.5 w-1.5 rounded-full bg-[#5ba4a4]" aria-hidden="true" />}
                            {pinned && <Pin className="h-3 w-3 text-[#d99b43]" />}
                          </span>
                        </div>
                        <strong className="mt-1 block text-xs font-semibold leading-snug text-[#f0f4f8]">
                          {node.title}
                        </strong>
                        {(state.evidenceTags ?? {})[node.id] && (
                          <span
                            className={`mt-1.5 inline-block border px-1 py-0.5 font-mono text-[10px] leading-none ${
                              INVESTIGATOR_TAG_META[(state.evidenceTags ?? {})[node.id]].badgeCls
                            }`}
                          >
                            {INVESTIGATOR_TAG_META[(state.evidenceTags ?? {})[node.id]].label}
                          </span>
                        )}
                      </div>
                    );
                  })}
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#18202c] bg-[#06090e] px-3 py-1.5 font-mono text-[11px] text-[#9fb0c2]">
                <span>Click two cards to draw thread · Drag cards or use Organize to arrange</span>
                <span className="text-[#8ea0b5] md:hidden">Scroll horizontally if cramped</span>
              </div>
            </div>

            {/* Connection tray & open questions */}
            <aside className="space-y-5">
              <section className="border border-[#232d3b] bg-[#0c1118] p-4 space-y-3">
                <p className="font-mono text-[11px] tracking-[0.16em] text-[#d99b43]">CONNECT EVIDENCE</p>
                <div className="space-y-2">
                  <div className="border border-[#1f2733] bg-[#070a0f] px-3 py-2">
                    <span className="block font-mono text-[10px] text-[#667282]">FIRST</span>
                    <strong className="text-sm text-[#e6eaef]">{firstNode ? firstNode.title : 'Select evidence'}</strong>
                  </div>
                  <div className="text-center font-mono text-xs text-[#667282]">↕</div>
                  <div className="border border-[#1f2733] bg-[#070a0f] px-3 py-2">
                    <span className="block font-mono text-[10px] text-[#667282]">SECOND</span>
                    <strong className="text-sm text-[#e6eaef]">{secondNode ? secondNode.title : 'Select evidence'}</strong>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!firstId || !secondId}
                  onClick={handleConnect}
                  className="flex w-full items-center justify-center gap-2 border border-[#d99b43] bg-[#d99b43] py-2 text-xs font-semibold tracking-wider text-[#07090d] transition-opacity disabled:cursor-not-allowed disabled:opacity-35"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Connect
                </button>
                <button
                  type="button"
                  disabled={!firstId}
                  onClick={() => firstId && onPinToggle(firstId)}
                  className="flex w-full items-center justify-center gap-2 border border-[#2c3849] bg-[#131922] py-2 text-xs font-medium text-[#cbd5e1] hover:border-[#d99b43] disabled:opacity-35"
                >
                  <Pin className="h-3.5 w-3.5" />
                  {firstId && state.pinnedEvidence.includes(firstId) ? 'Unpin from HUD' : 'Pin selected to HUD'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFirstId(null);
                    setSecondId(null);
                    setFeedback('Selection cleared.');
                  }}
                  className="w-full border border-[#1f2733] py-1.5 text-xs text-[#939fae] hover:text-[#e6eaef]"
                >
                  Clear
                </button>
                <p className="text-xs leading-relaxed text-[#939fae]">{feedback}</p>
                {firstNode && (
                  <div className="space-y-2.5 border-t border-[#1f2733] pt-3 text-xs text-[#a9b4c2]">
                    <p>
                      <strong className="text-[#e6eaef]">{firstNode.title}:</strong> {firstNode.detail}
                    </p>
                    {onSetEvidenceTag && (
                      <div className="space-y-1.5 pt-0.5">
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#939fae]">
                          <span className="inline-flex items-center gap-1">
                            <Tag className="h-3 w-3 text-[#d99b43]" />
                            CLUE TAG
                          </span>
                          {(state.evidenceTags ?? {})[firstNode.id] && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onSetEvidenceTag(firstNode.id, null);
                              }}
                              className="text-[#7c8a9b] hover:text-[#e6eaef]"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1">
                          {INVESTIGATOR_TAG_ORDER.map((tagKey) => {
                            const cur = (state.evidenceTags ?? {})[firstNode.id] === tagKey;
                            const tm = INVESTIGATOR_TAG_META[tagKey];
                            return (
                              <button
                                key={tagKey}
                                type="button"
                                aria-pressed={cur}
                                onClick={() => {
                                  soundEngine.playClick();
                                  onSetEvidenceTag(firstNode.id, cur ? null : tagKey);
                                }}
                                className={`flex items-center justify-center gap-1 border px-2 py-1 font-mono text-[10px] transition-colors ${
                                  cur
                                    ? tm.activeCls
                                    : 'border-[#232d3b] bg-[#080c12] text-[#939fae] hover:border-[#3a485d] hover:text-[#e6eaef]'
                                }`}
                              >
                                <span className={`h-1.5 w-1.5 rounded-full ${tm.dotCls}`} />
                                {tm.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>

              <section className="border border-[#1f2733] bg-[#0c1118] p-4 space-y-2.5">
                <p className="font-mono text-[11px] tracking-[0.16em] text-[#939fae]">OPEN QUESTIONS</p>
                <ul className="space-y-1.5 text-xs">
                  {OPEN_QUESTIONS.map((q) => {
                    const done = solvedQuestions.has(q);
                    return (
                      <li key={q} className={`flex items-start gap-2 ${done ? 'text-[#77c294] line-through opacity-75' : 'text-[#cbd5e1]'}`}>
                        <span className="mt-0.5 font-mono text-[10px]">{done ? '✓' : '·'}</span>
                        <span>{q}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </aside>
          </div>

          {/* Confirmed link conclusions */}
          {state.discoveredLinks.length > 0 && (
            <div className="space-y-2">
              <p className="font-mono text-xs tracking-widest text-[#939fae]">CONFIRMED CONCLUSIONS</p>
              <div className="grid gap-3 md:grid-cols-2">
                {state.discoveredLinks.map((lid) => {
                  const link = EVIDENCE_LINKS.find((l) => l.id === lid);
                  if (!link) return null;
                  const a = EVIDENCE_NODES.find((n) => n.id === link.from);
                  const b = EVIDENCE_NODES.find((n) => n.id === link.to);
                  return (
                    <article key={lid} className="border border-[#232d3b] bg-[#0c1118] p-4">
                      <p className="font-mono text-[11px] text-[#d99b43]">
                        {a?.title} ↔ {b?.title}
                      </p>
                      <p className="mt-1.5 text-sm text-[#e6eaef]">{link.conclusion}</p>
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* THEORIES */}
      {tab === 'theories' && (
        <div className="space-y-8">
          {state.confirmedTheories.length === 0 &&
            THEORIES.some(
              (th) =>
                th.requiredEvidence.every((id) => state.discoveredEvidence.includes(id)) &&
                th.requiredLinks.every((id) => state.discoveredLinks.includes(id))
            ) && (
              <div className="border border-[#d99b43]/60 bg-[#15120b] px-4 py-3 text-xs text-[#f7dfad]">
                <strong className="font-mono text-[10px] tracking-[0.14em] text-[#d99b43]">
                  THEORY READY
                </strong>
                <p className="mt-1 text-[#cbd5e1]">
                  Your red-thread deduction unlocks a case theory below. Select{' '}
                  <strong className="text-[#f0f4f8]">Confirm Theory</strong> to record it in your investigation timeline.
                </p>
              </div>
            )}
          <div className="grid gap-4 md:grid-cols-2">
            {THEORIES.map((th) => {
              const confirmed = state.confirmedTheories.includes(th.id);
              const hasEvidence = th.requiredEvidence.every((id) => state.discoveredEvidence.includes(id));
              const hasLinks = th.requiredLinks.every((id) => state.discoveredLinks.includes(id));
              const ready = hasEvidence && hasLinks;
              return (
                <article
                  key={th.id}
                  className={`border p-5 space-y-3 ${
                    confirmed
                      ? 'border-[#2f4a3a] bg-[#0d1712]'
                      : ready
                      ? 'border-[#d99b43]/60 bg-[#13110d]'
                      : 'border-[#1f2733] bg-[#0c1118]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#939fae]">
                      {confirmed ? 'CONFIRMED THEORY' : ready ? 'READY TO CONFIRM' : 'INSUFFICIENT PROOF'}
                    </span>
                    {confirmed && <Check className="h-4 w-4 text-[#77c294]" />}
                  </div>
                  <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">{th.title}</h3>
                  <p className="reading-copy-sm text-[#cbd5e1]">{th.statement}</p>
                  <div className="border-t border-[#1f2733] pt-2.5 text-xs text-[#939fae] space-y-1">
                    <div>
                      Evidence:{' '}
                      {th.requiredEvidence
                        .map((id) => {
                          const n = EVIDENCE_NODES.find((e) => e.id === id);
                          const ok = state.discoveredEvidence.includes(id);
                          return `${ok ? '✓' : '○'} ${n?.title ?? id}`;
                        })
                        .join(' · ')}
                    </div>
                    <div>
                      Required link: {hasLinks ? '✓ Connected on board' : '○ Connect the two cards above'}
                    </div>
                  </div>
                  {confirmed ? (
                    <p className="text-xs italic text-[#9ecbb0]">{th.implication}</p>
                  ) : (
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => {
                        soundEngine.playPuzzleSolved('Theory confirmed in Case File');
                        onConfirmTheory(th.id);
                      }}
                      className="inline-flex items-center gap-1.5 border border-[#d99b43] bg-[#d99b43]/15 px-4 py-2 text-xs font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d] disabled:cursor-not-allowed disabled:opacity-35"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Confirm Theory
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Playable Working Hypotheses / False Trails */}
          <section className="space-y-3 border-t border-[#1f2733] pt-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <p className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.16em] text-[#5ba4a4]">
                  <Scale className="h-3.5 w-3.5" />
                  WORKING HYPOTHESES · TESTABLE FALSE TRAILS
                </p>
                <p className="mt-1 max-w-2xl text-xs text-[#939fae]">
                  Good detectives test ordinary explanations first. Commit a working hypothesis, then overturn it when hard proof contradicts it for bonus insight.
                </p>
              </div>
              <span className="font-mono text-[10px] text-[#7c8a9b] tabular-nums">
                {(state.revisedFalseTrails ?? []).length} / {FALSE_TRAIL_HYPOTHESES.length} REVISED
              </span>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
              {FALSE_TRAIL_HYPOTHESES.map((ft) => {
                const revised = (state.revisedFalseTrails ?? []).includes(ft.id);
                const pinned = state.activeFalseTrailId === ft.id && !revised;
                const canDebunk = state.discoveredEvidence.includes(ft.debunkedByEvidenceId);
                const debunkNode = EVIDENCE_NODES.find((e) => e.id === ft.debunkedByEvidenceId);
                return (
                  <article
                    key={ft.id}
                    className={`flex flex-col justify-between gap-3 border p-4 ${
                      revised
                        ? 'border-[#2f4a3a] bg-[#0b1510]'
                        : pinned
                        ? 'border-[#5ba4a4] bg-[#0a181c]'
                        : 'border-[#1f2733] bg-[#0b0f16]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                        <span
                          className={
                            revised
                              ? 'text-[#77c294]'
                              : pinned
                              ? 'text-[#9ee0d8]'
                              : canDebunk
                              ? 'text-[#eab867]'
                              : 'text-[#7c8a9b]'
                          }
                        >
                          {revised
                            ? 'THEORY REVISED ✓'
                            : pinned
                            ? 'ACTIVE HYPOTHESIS'
                            : canDebunk
                            ? 'DISPROVABLE NOW'
                            : 'OPEN TRAIL'}
                        </span>
                      </div>
                      <h4 className={`text-sm font-semibold text-[#f0f4f8] ${revised ? 'line-through decoration-[#5a7c66] opacity-80' : ''}`}>
                        {ft.title.replace(/^Working Hypothesis:\s*/i, '')}
                      </h4>
                      <p className="text-xs leading-relaxed text-[#cbd5e1]">{ft.statement}</p>
                      <p className="text-[11px] text-[#7c8a9b]">
                        Why it tempts: {ft.seductiveReason}
                      </p>
                    </div>

                    {revised ? (
                      <p className="border-t border-[#22392c] pt-2.5 text-xs leading-relaxed text-[#9ecbb0]">
                        {ft.debunkedText}
                      </p>
                    ) : (
                      <div className="space-y-2 border-t border-[#1b2430] pt-2.5">
                        <p className="font-mono text-[10px] text-[#939fae]">
                          Test against: {canDebunk ? '✓' : '○'} {debunkNode?.title ?? ft.debunkedByEvidenceId}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              onSelectFalseTrail?.(pinned ? null : ft.id);
                            }}
                            className={`border px-2.5 py-1.5 font-mono text-[10px] transition-colors ${
                              pinned
                                ? 'border-[#5ba4a4] bg-[#5ba4a4]/20 text-[#c7ece8]'
                                : 'border-[#2a3647] bg-[#111722] text-[#cbd5e1] hover:border-[#5ba4a4]'
                            }`}
                          >
                            {pinned ? 'Unpin Stance' : 'Commit Hypothesis'}
                          </button>
                          {canDebunk && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playDiscovery('Hypothesis revised with physical proof');
                                onReviseFalseTrail?.(ft.id);
                              }}
                              className="inline-flex items-center gap-1 border border-[#d99b43] bg-[#d99b43]/20 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                            >
                              <Sparkles className="h-3 w-3" />
                              Revise Theory
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {/* CONTRADICTIONS */}
      {tab === 'contradictions' && (
        <div className="space-y-4">
          <p className="max-w-2xl text-sm text-[#939fae]">
            Contradictions are not failed deductions. They are pressure points in the timeline where two verified facts cannot coexist — confront witnesses with the right physical detail to force an admission.
          </p>
          {visibleContradictions.length === 0 ? (
            <div className="border border-[#1f2733] bg-[#0c1118] p-8 text-center text-sm text-[#667282]">
              No temporal contradictions recorded yet. Keep inspecting scenes in Episodes 2 through 14.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {visibleContradictions.map((c) => {
                const resolved = state.confirmedTheories.includes(c.resolvedByTheoryId);
                const conf = CONTRADICTION_CONFRONTATIONS[c.id];
                const admissionLogged = (state.resolvedConfrontations ?? []).includes(c.id);
                const isOpen = openConfrontationId === c.id;
                const wrongReply = wrongReplyByContra[c.id];
                const winningOpt = conf?.options.find((o) => o.correct);

                return (
                  <article
                    key={c.id}
                    className={`border p-5 space-y-3 ${
                      resolved ? 'border-[#2f4a3a] bg-[#0d1712]' : 'border-[#4f2c27] bg-[#160d0c]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`font-mono text-[11px] ${resolved ? 'text-[#77c294]' : 'text-[#e07b6b]'}`}>
                        {resolved ? 'EXPLAINED' : 'OPEN CONTRADICTION'}
                        {admissionLogged && (
                          <span className="ml-2 text-[#eab867]">· ADMISSION LOGGED</span>
                        )}
                      </span>
                      {!resolved && <AlertTriangle className="h-4 w-4 text-[#c75a4a]" />}
                    </div>
                    <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">{c.title}</h3>
                    <div className="space-y-1.5 text-xs text-[#cbd5e1]">
                      <p><span className="font-mono text-[#939fae]">FACT A ·</span> {c.factA}</p>
                      <p><span className="font-mono text-[#939fae]">FACT B ·</span> {c.factB}</p>
                    </div>
                    <p className="border-t border-[#2a2f3a] pt-2.5 text-xs text-[#939fae]">
                      {resolved ? c.resolutionText : c.pressureNote}
                    </p>

                    {/* Live Confrontation Beat */}
                    {conf && (
                      <div className="border-t border-[#2a2f3a] pt-3 space-y-3">
                        {admissionLogged ? (
                          <div className="border border-[#2f4a3a] bg-[#09130e] p-3 space-y-2">
                            <div className="flex items-center gap-2.5">
                              <CharacterPortrait
                                personId={conf.personId}
                                size="sm"
                                affinity={state.relations[conf.personId]}
                              />
                              <div>
                                <span className="block font-mono text-[10px] text-[#77c294]">
                                  ✓ ADMISSION LOGGED · {conf.speaker.toUpperCase()}
                                </span>
                                <p className="text-xs italic text-[#d5e8dc]">{winningOpt?.reply}</p>
                              </div>
                            </div>
                            <p className="text-[11px] text-[#9ecbb0]">{conf.admissionNote}</p>
                          </div>
                        ) : !isOpen ? (
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.playClick();
                              setOpenConfrontationId(c.id);
                            }}
                            className="inline-flex items-center gap-2 border border-[#d99b43] bg-[#d99b43]/15 px-3.5 py-2 font-mono text-[11px] font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                          >
                            <MessageSquareWarning className="h-3.5 w-3.5" />
                            Confront {conf.speaker}
                          </button>
                        ) : (
                          <div className="border border-[#3b3022] bg-[#0b0e14] p-3.5 space-y-3">
                            <div className="flex items-start gap-3">
                              <CharacterPortrait
                                personId={conf.personId}
                                size="sm"
                                affinity={state.relations[conf.personId]}
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                                  <span className="text-[#eab867]">LIVE CONFRONTATION · {conf.speaker.toUpperCase()}</span>
                                  <button
                                    type="button"
                                    onClick={() => setOpenConfrontationId(null)}
                                    className="text-[#939fae] hover:text-[#f0f4f8]"
                                  >
                                    Hide
                                  </button>
                                </div>
                                <p className="text-xs italic leading-relaxed text-[#e6eaef]">
                                  {conf.openingLine}
                                </p>
                              </div>
                            </div>
                            <p className="font-mono text-[10px] tracking-wider text-[#5ba4a4]">
                              {conf.prompt}
                            </p>
                            <div className="space-y-2">
                              {conf.options.map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    if (opt.correct) {
                                      soundEngine.playDiscovery(`${conf.speaker} broke cover`);
                                      setWrongReplyByContra((prev) => {
                                        const next = { ...prev };
                                        delete next[c.id];
                                        return next;
                                      });
                                      onConfrontationResult?.(c.id, true);
                                    } else {
                                      soundEngine.playError('Pushback — weak angle (-2 Trust)');
                                      setWrongReplyByContra((prev) => ({ ...prev, [c.id]: opt.reply }));
                                      onConfrontationResult?.(c.id, false);
                                    }
                                  }}
                                  className="block w-full border border-[#2c3849] bg-[#111722] px-3 py-2 text-left text-xs text-[#e6eaef] transition-colors hover:border-[#d99b43] hover:bg-[#1a160f]"
                                >
                                  ◇ {opt.label}
                                </button>
                              ))}
                            </div>
                            {wrongReply && (
                              <div className="border-l-2 border-[#c75a4a] bg-[#1a0d0c] px-3 py-2 text-xs text-[#f0b4aa]">
                                <span className="block font-mono text-[10px] text-[#e07b6b]">
                                  DEFLECTION (−2 TRUST) · TRY THE STRONGER PROOF
                                </span>
                                <p className="mt-0.5 italic">{wrongReply}</p>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ARCHIVE */}
      {tab === 'archive' && (
        <div className="space-y-8">
          {/* Unreliable Town Record: Official Press vs. Handwritten Margin Notes */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1f2733] pb-2">
              <p className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.16em] text-[#d99b43]">
                <Newspaper className="h-3.5 w-3.5" />
                UNRELIABLE TOWN RECORD · OFFICIAL CLIPPINGS VS. MARGIN NOTES
              </p>
              <span className="font-mono text-[10px] text-[#7c8a9b] tabular-nums">
                {TOWN_RECORD_CLIPPINGS.filter((cl) => state.highestEpisodeIndex >= cl.unlockEpisodeIndex).length} / {TOWN_RECORD_CLIPPINGS.length} RECOVERED ·{' '}
                <strong className="text-[#9ee0d8]">
                  {(state.deredactedDocs ?? []).length} DE-REDACTED
                </strong>
              </span>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {TOWN_RECORD_CLIPPINGS.filter(
                (cl) => state.highestEpisodeIndex >= cl.unlockEpisodeIndex
              ).map((cl) => {
                const isRevealed = (state.deredactedDocs ?? []).includes(cl.id);
                return (
                  <article
                    key={cl.id}
                    className="border border-[#2b3441] bg-[#0b1017] p-4 space-y-3"
                  >
                    <div>
                      <p className="font-mono text-[10px] tracking-widest text-[#939fae]">
                        {cl.source}
                      </p>
                      <h4 className="mt-1 font-display text-xl font-semibold text-[#f0f4f8]">
                        {cl.headline}
                      </h4>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#b2becb]">
                        {cl.officialCopy}
                      </p>
                    </div>

                    <RedactionStrip
                      label={cl.redactedLabel}
                      text={cl.redactedText}
                      stamp={cl.redactedStamp}
                      revealed={isRevealed}
                      onReveal={() => onDeredactDoc?.(cl.id)}
                    />

                    <div className="border-l-2 border-[#d99b43] bg-[#16120b] px-3 py-2.5 text-xs">
                      <span className="block font-mono text-[10px] tracking-wider text-[#eab867]">
                        MARGIN NOTE · {cl.marginAuthor}
                      </span>
                      <p className="mt-1 italic leading-relaxed text-[#f2dfbc]">
                        “{cl.marginNote}”
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>

          {/* Recovered Evidence & Items */}
          <section className="space-y-3">
            <p className="font-mono text-[11px] tracking-[0.16em] text-[#939fae]">
              RECOVERED EVIDENCE &amp; PHYSICAL EXHIBITS
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {knownNodes.map((n) => {
                const evTag = (state.evidenceTags ?? {})[n.id];
                return (
                  <article key={n.id} className="border border-[#1f2733] bg-[#0c1118] p-4 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] text-[#939fae]">{n.category} · {n.year} · {n.episodeCode}</p>
                      {evTag && (
                        <span className={`border px-1.5 py-0.5 font-mono text-[10px] leading-none ${INVESTIGATOR_TAG_META[evTag].badgeCls}`}>
                          {INVESTIGATOR_TAG_META[evTag].label}
                        </span>
                      )}
                    </div>
                    <h4 className="text-base font-semibold text-[#f0f4f8]">{n.title}</h4>
                    <p className="text-xs leading-relaxed text-[#a9b4c2]">{n.detail}</p>
                  </article>
                );
              })}
              {INVENTORY_ITEMS.filter((i) => state.inventory.includes(i.id)).map((item) => (
                <article key={item.id} className="border border-[#28313f] bg-[#0e131b] p-4 space-y-1.5">
                  <p className="font-mono text-[11px] text-[#d99b43]">ITEM · {item.yearOrigin}</p>
                  <h4 className="text-base font-semibold text-[#f0f4f8]">{item.name}</h4>
                  <p className="text-xs leading-relaxed text-[#a9b4c2]">{item.detail}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
