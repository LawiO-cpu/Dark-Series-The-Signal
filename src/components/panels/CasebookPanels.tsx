import { useMemo, useState } from 'react';
import { EPISODES } from '../../data/episodes';
import { AnomalyJournalSection } from '../psychological/AnomalyJournalSection';
import type { PsychSequenceDef } from '../../data/psychologicalData';
import type {
  AccessibilitySettings,
  AnomalyInvestigationStatus,
} from '../../types/game';
import {
  ENDINGS,
  EVIDENCE_NODES,
  INVENTORY_ITEMS,
  OPEN_QUESTIONS,
  PEOPLE,
  SEASON_META,
  SIDE_MISSIONS,
  TIMELINE_EVENTS,
  EVIDENCE_LINKS,
} from '../../data/world';
import {
  DIFFICULTY_META,
  PUZZLE_INTERCEPTS,
  WARDEN_PROTOCOL_LOG,
  getPuzzleTier,
} from '../../data/puzzleLore';
import {
  CHARACTER_WEB_EDGES,
  CHARACTER_WEB_POSITIONS,
  ITEM_HOTSPOT_INTERACTIONS,
} from '../../data/benchmarkEnrichments';
import {
  ITEM_INSPECTIONS,
  getUsableDialogueItemIdsForEpisode,
} from '../../data/guidanceSystems';
import {
  INVESTIGATOR_TAG_META,
  INVESTIGATOR_TAG_ORDER,
} from '../../data/immersiveSystems';
import type { GameState, InvestigatorTag, PuzzleDifficulty, YearKey } from '../../types/game';
import { computeRoute, computeSeriesCompletion } from '../../state/gameReducer';
import {
  MASTER_ARCHIVE_CODA,
  computeCompletionMetrics,
  getCycleTierInfo,
  toRomanCycle,
} from '../../data/secondCycleData';
import { CHARACTER_PROFILES, EMOTION_META } from '../../data/characterIntelligence';
import {
  describeRelationship,
  getCharacterState,
  getEncounteredStatements,
} from '../../logic/characterEngine';
import { soundEngine } from '../../audio/soundEngine';
import { CharacterPortrait } from '../visuals/CharacterPortraits';
import { BranchingFlowchart } from '../screens/BranchingFlowchart';
import { EvidenceThreeViewer, type Evidence3DKind } from '../exploration/EvidenceThreeViewer';
import {
  ArrowUpRight,
  Check,
  Lock,
  Radio,
  Key,
  Disc,
  Flashlight,
  FileImage,
  Cpu,
  Sparkles,
  Coins,
  BadgeCheck,
  RotateCcw,
  GitBranch,
  Network,
  MessageSquare,
  Search,
  Tag,
  Terminal,
  Wrench,
} from 'lucide-react';

function ItemGlyph({ iconKey }: { iconKey: string }) {
  const cls = 'h-4 w-4 text-[#d99b43]';
  switch (iconKey) {
    case 'radio': return <Radio className={cls} />;
    case 'lamp': return <Flashlight className={cls} />;
    case 'tape': return <Disc className={cls} />;
    case 'token': return <Coins className={cls} />;
    case 'key': return <Key className={cls} />;
    case 'badge': return <BadgeCheck className={cls} />;
    case 'photo': return <FileImage className={cls} />;
    default: return <Cpu className={cls} />;
  }
}

function resolveInventory3DKind(itemId: string): Evidence3DKind | null {
  switch (itemId) {
    case 'item_flashlight': return 'flashlight';
    case 'item_radio': return 'radio';
    case 'item_tape_a': return 'cassette';
    case 'item_token': return 'token';
    case 'item_shed_key': return 'key';
    case 'item_tunnel_badge': return 'pass';
    case 'item_photo_pair': return 'negatives';
    case 'item_emil_spool': return 'spool';
    default: return null;
  }
}

export type InventoryUseTarget =
  | { kind: 'hotspot'; hotspotId: string; roomId?: string; label: string }
  | { kind: 'dialogue' }
  | { kind: 'story' };

/* ========================= INVENTORY PANEL ========================= */
export function InventoryPanel({
  state,
  onOpenCassette,
  onOpenArcade,
  onOpenRadio,
  onOpenTerminal,
  onInspectItem,
  onUseItemInScene,
}: {
  state: GameState;
  onOpenCassette: () => void;
  onOpenArcade: () => void;
  onOpenRadio?: () => void;
  onOpenTerminal?: () => void;
  onInspectItem?: (itemId: string) => void;
  onUseItemInScene?: (itemId: string, target: InventoryUseTarget) => void;
}) {
  const ep = EPISODES[state.currentEpisodeIndex];
  const [filter, setFilter] = useState<'all' | 'relevant' | 'tools' | 'evidence' | 'access'>('all');
  const [selectedId, setSelectedId] = useState<string>(state.inventory[0] ?? 'item_flashlight');
  const [showReverse, setShowReverse] = useState(false);
  const [kitTipDismissed, setKitTipDismissed] = useState(false);

  const inspectedSet = useMemo(() => new Set(state.inspectedItems ?? []), [state.inspectedItems]);
  const usedIxSet = useMemo(
    () => new Set(state.itemInteractionsFound),
    [state.itemInteractionsFound]
  );
  const dialogueItemSet = useMemo(
    () => new Set(getUsableDialogueItemIdsForEpisode(state, ep)),
    [state, ep]
  );

  const owned = INVENTORY_ITEMS.filter((i) => state.inventory.includes(i.id));

  const getActiveReaction = (itemId: string) =>
    ITEM_HOTSPOT_INTERACTIONS.find(
      (ix) => ix.episodeId === ep.id && ix.itemId === itemId && !usedIxSet.has(ix.id)
    );

  const filtered = owned.filter((i) => {
    if (filter === 'all') return true;
    if (filter === 'relevant') {
      return (
        i.relevantEpisodes.includes(ep.id) ||
        Boolean(getActiveReaction(i.id)) ||
        dialogueItemSet.has(i.id)
      );
    }
    return i.category === filter;
  });

  const selected = owned.find((i) => i.id === selectedId) ?? filtered[0] ?? owned[0];
  const selectedInspection = selected ? ITEM_INSPECTIONS[selected.id] : undefined;
  const isSelectedExamined = selected ? inspectedSet.has(selected.id) : false;
  const selectedReaction = selected ? getActiveReaction(selected.id) : undefined;
  const selectedDialogueReady = selected ? dialogueItemSet.has(selected.id) : false;
  const examinedCount = owned.filter((i) => inspectedSet.has(i.id)).length;

  const findHotspotRoomId = (hotspotId: string) => {
    const hs = ep.hotspots.find((h) => h.id === hotspotId);
    return hs?.roomId ?? ep.rooms[0]?.id;
  };

  const handleFlipToggle = () => {
    if (!selected || !selectedInspection) return;
    if (!showReverse && !isSelectedExamined) {
      onInspectItem?.(selected.id);
    } else {
      soundEngine.playClick();
    }
    setShowReverse((prev) => !prev);
  };

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-[#1f2733] pb-3.5">
        <div className="min-w-0">
          <p className="font-mono text-[11px] tracking-[0.18em] text-[#d99b43]">FIELD KIT &amp; INVENTORY</p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
            Carry only what can change the investigation.
          </h2>
        </div>
        <div className="flex items-end gap-5 text-right">
          <div>
            <span className="block font-mono text-[10px] text-[#939fae]">EXAMINED</span>
            <strong className="font-mono text-lg tabular-nums text-[#7cc2be]">
              {examinedCount} / {owned.length}
            </strong>
          </div>
          <div>
            <span className="block font-mono text-[10px] text-[#939fae]">RECOVERED</span>
            <strong className="font-mono text-xl tabular-nums text-[#eab867]">
              {owned.length} / {INVENTORY_ITEMS.length}
            </strong>
          </div>
        </div>
      </header>

      <div className="flex flex-wrap gap-1 border-b border-[#1f2733] pb-2">
        {(['all', 'relevant', 'tools', 'evidence', 'access'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => {
              soundEngine.playClick();
              setFilter(f);
            }}
            className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
              filter === f
                ? 'bg-[#1a222f] text-[#eab867] border border-[#323e50]'
                : 'text-[#939fae] border border-transparent hover:text-[#e6eaef]'
            }`}
          >
            {f === 'relevant' ? 'Usable now' : f}
          </button>
        ))}
      </div>

      {owned.length > 0 && examinedCount === 0 && !kitTipDismissed && (
        <aside
          aria-label="Field kit inspection tip"
          className="flex flex-wrap items-center justify-between gap-3 border border-[#2b3c44] bg-[#0a1318] px-4 py-2.5 text-xs"
        >
          <p className="text-[#cbd5e1]">
            <strong className="font-mono text-[10px] tracking-[0.14em] text-[#5ba4a4]">
              FIELD KIT TIP ·
            </strong>{' '}
            Every recovered item hides extra markings or serial notes. Inspect its reverse/close-up for{' '}
            <strong className="text-[#eab867]">+2 Evidence</strong> and tool hints.
          </p>
          <div className="flex items-center gap-2 shrink-0">
            {selected && selectedInspection && (
              <button
                type="button"
                onClick={() => {
                  if (!isSelectedExamined) {
                    onInspectItem?.(selected.id);
                  } else {
                    soundEngine.playClick();
                  }
                  setShowReverse(true);
                }}
                className="border border-[#d99b43] bg-[#d99b43]/15 px-3 py-1 font-mono text-[10px] font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d] whitespace-nowrap"
              >
                {selectedInspection.actionLabel}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setKitTipDismissed(true);
              }}
              className="font-mono text-[10px] text-[#7fa2ad] hover:text-[#f0f4f8] whitespace-nowrap"
            >
              Hide tip
            </button>
          </div>
        </aside>
      )}

      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_350px] lg:items-start">
        <div className="grid min-w-0 gap-3 sm:grid-cols-2">
          {filtered.length === 0 ? (
            <div className="col-span-full border border-[#1f2733] bg-[#0c1118] p-8 text-center text-sm text-[#667282]">
              No recovered items match this filter yet.
            </div>
          ) : (
            filtered.map((item) => {
              const active = selected?.id === item.id;
              const rx = getActiveReaction(item.id);
              const dlgReady = dialogueItemSet.has(item.id);
              const usableRightNow = Boolean(rx) || dlgReady;
              const rel = item.relevantEpisodes.includes(ep.id);
              const examined = inspectedSet.has(item.id);
              const hasSecret = Boolean(ITEM_INSPECTIONS[item.id]);

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    setSelectedId(item.id);
                    setShowReverse(false);
                  }}
                  className={`border p-3.5 text-left transition-colors ${
                    active
                      ? 'border-[#d99b43] bg-[#15120d]'
                      : usableRightNow
                      ? 'border-[#336064] bg-[#0a1417] hover:border-[#5ba4a4]'
                      : 'border-[#1f2733] bg-[#0c1118] hover:border-[#323e50]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <ItemGlyph iconKey={item.iconKey} />
                    <span className="font-mono text-[10px] text-[#939fae]">
                      {item.yearOrigin} · {item.category.toUpperCase()}
                    </span>
                  </div>
                  <strong className="mt-2 block text-sm font-semibold text-[#f0f4f8]">
                    {item.name}
                  </strong>
                  <p className="mt-1 text-xs text-[#939fae]">{item.shortDesc}</p>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-[10px]">
                    {usableRightNow ? (
                      <span className="inline-flex items-center gap-1.5 border border-[#5ba4a4]/60 bg-[#0b1f22] px-1.5 py-0.5 text-[#8ce0d9]">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#70d6d1] animate-pulse" />
                        {rx ? 'USABLE IN SCENE' : 'PRESENT IN TALK'}
                      </span>
                    ) : rel ? (
                      <span className="text-[#eab867]">Useful in {ep.code}</span>
                    ) : null}

                    {hasSecret && (
                      <span
                        className={
                          examined
                            ? 'text-[#77c294]'
                            : 'text-[#d99b43]'
                        }
                      >
                        {examined ? '✓ Examined' : '◇ Inspect back'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        <aside className="border border-[#232d3b] bg-[#0c1118] p-4 space-y-3.5 lg:max-h-[calc(100dvh-215px)] lg:overflow-y-auto cockpit-scroll">
          {selected ? (
            <>
              <div className="flex items-center justify-between gap-2 border-b border-[#1f2733] pb-2.5">
                <div className="flex items-center gap-2 font-mono text-[11px] text-[#d99b43]">
                  <ItemGlyph iconKey={selected.iconKey} />
                  <span>ORIGIN · {selected.yearOrigin}</span>
                </div>
                {selectedInspection && (
                  <span className="font-mono text-[10px] text-[#939fae]">
                    {showReverse ? 'CLOSE-UP' : 'FRONT'}
                  </span>
                )}
              </div>

              <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">{selected.name}</h3>

              {(() => {
                const threeKind = resolveInventory3DKind(selected.id);
                if (!threeKind) return null;
                return (
                  <div className="h-44 w-full overflow-hidden border border-[#1f2937] bg-[#060a0f]">
                    <EvidenceThreeViewer
                      kind={threeKind}
                      year={selected.yearOrigin}
                      clueCallout={showReverse && selectedInspection ? selectedInspection.clueStamp : undefined}
                      fallback={
                        <div className="flex h-full items-center justify-center p-4 font-mono text-[11px] text-[#7c8c9e]">
                          {selected.shortDesc}
                        </div>
                      }
                    />
                  </div>
                );
              })()}

              {showReverse && selectedInspection ? (
                <div className="border border-[#5ba4a4]/55 bg-[#071316] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#7cc2be]">
                    <span>CLOSE-UP EXAMINATION</span>
                    <span className="inline-flex items-center gap-1 text-[#77c294]">
                      <Check className="h-3 w-3" /> LOGGED
                    </span>
                  </div>
                  <strong className="block text-sm font-semibold text-[#f0f4f8]">
                    {selectedInspection.reverseTitle}
                  </strong>
                  <p className="text-xs leading-relaxed text-[#cfe0dd]">
                    {selectedInspection.reverseText}
                  </p>
                  <p className="border-t border-[#1c3236] pt-2 font-mono text-[10px] tracking-wide text-[#eab867]">
                    {selectedInspection.clueStamp}
                  </p>
                </div>
              ) : (
                <>
                  <p className="reading-copy-sm text-[#cbd5e1]">{selected.detail}</p>
                  <div className="border-t border-[#1f2733] pt-3">
                    <span className="block font-mono text-[10px] text-[#5ba4a4]">TEMPORAL NOTE</span>
                    <p className="mt-1 text-xs italic text-[#9eb2b5]">{selected.temporalNote}</p>
                  </div>
                </>
              )}

              {/* Tactile second-look toggle */}
              {selectedInspection && (
                <button
                  type="button"
                  onClick={handleFlipToggle}
                  className={`inline-flex w-full items-center justify-center gap-2 border px-3 py-2 font-mono text-[11px] font-semibold tracking-wide transition-colors ${
                    !isSelectedExamined
                      ? 'border-[#d99b43] bg-[#d99b43]/14 text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]'
                      : 'border-[#2c3849] bg-[#101620] text-[#cbd5e1] hover:border-[#5ba4a4] hover:text-[#f0f4f8]'
                  }`}
                >
                  <Search className="h-3.5 w-3.5" />
                  {showReverse
                    ? 'Turn Back to Front'
                    : isSelectedExamined
                    ? `View Close-Up · ${selectedInspection.actionLabel}`
                    : `${selectedInspection.actionLabel} (+2 EV)`}
                </button>
              )}

              {/* Contextual Active Scene Use */}
              {selectedReaction && onUseItemInScene && (
                <button
                  type="button"
                  onClick={() =>
                    onUseItemInScene(selected.id, {
                      kind: 'hotspot',
                      hotspotId: selectedReaction.hotspotId,
                      roomId: findHotspotRoomId(selectedReaction.hotspotId),
                      label: selectedReaction.actionLabel,
                    })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#5ba4a4] bg-[#5ba4a4]/18 px-3 py-2 text-xs font-semibold text-[#c5f5ef] transition-colors hover:bg-[#5ba4a4] hover:text-[#07090d]"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  Use in Scene · {ep.code}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}

              {!selectedReaction && selectedDialogueReady && onUseItemInScene && (
                <button
                  type="button"
                  onClick={() => onUseItemInScene(selected.id, { kind: 'dialogue' })}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#5ba4a4] bg-[#5ba4a4]/18 px-3 py-2 text-xs font-semibold text-[#c5f5ef] transition-colors hover:bg-[#5ba4a4] hover:text-[#07090d]"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Present in Talk · {ep.code}
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}

              {/* Tool-specific direct launchers */}
              {selected.id === 'item_radio' && onOpenRadio && (
                <button
                  type="button"
                  onClick={onOpenRadio}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#324354] bg-[#101822] py-2 text-xs font-medium text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f7dfad]"
                >
                  <Radio className="h-3.5 w-3.5" />
                  Open Pocket Dead-Band Radio
                </button>
              )}
              {selected.id === 'item_tape_a' && (
                <button
                  type="button"
                  onClick={onOpenCassette}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#324354] bg-[#101822] py-2 text-xs font-medium text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f7dfad]"
                >
                  <Disc className="h-3.5 w-3.5" />
                  Open Portable Cassette Deck
                </button>
              )}
              {selected.id === 'item_token' && (
                <button
                  type="button"
                  onClick={onOpenArcade}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#324354] bg-[#101822] py-2 text-xs font-medium text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f7dfad]"
                >
                  <Coins className="h-3.5 w-3.5" />
                  Insert Token · Enter Orbit Arcade
                </button>
              )}
              {selected.id === 'item_tunnel_badge' && state.terminalUnlocked && onOpenTerminal && (
                <button
                  type="button"
                  onClick={onOpenTerminal}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#324354] bg-[#101822] py-2 text-xs font-medium text-[#cbd5e1] hover:border-[#5ba4a4] hover:text-[#b7f0ea]"
                >
                  <Terminal className="h-3.5 w-3.5" />
                  Open SignalOS Terminal
                </button>
              )}
              {selected.id === 'item_flashlight' && onUseItemInScene && (
                <button
                  type="button"
                  onClick={() => onUseItemInScene(selected.id, { kind: 'story' })}
                  className="inline-flex w-full items-center justify-center gap-2 border border-[#324354] bg-[#101822] py-2 text-xs font-medium text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f7dfad]"
                >
                  <Flashlight className="h-3.5 w-3.5" />
                  Return to Scene (Press F for Lamp)
                </button>
              )}
            </>
          ) : (
            <p className="text-sm text-[#667282]">Select an item to inspect its temporal record.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ========================= TIMELINE PANEL ========================= */
export function TimelinePanel({ state }: { state: GameState }) {
  const ep = EPISODES[state.currentEpisodeIndex];
  const [statusFilter, setStatusFilter] = useState<'all' | 'confirmed' | 'unresolved'>('all');
  const [yearFilter, setYearFilter] = useState<'all' | YearKey>('all');
  const [personFilter, setPersonFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string>('tl_1986_signal');

  const events = TIMELINE_EVENTS.filter((ev) => state.unlockedTimeline.includes(ev.id)).filter((ev) => {
    if (statusFilter !== 'all' && ev.status !== statusFilter) return false;
    if (yearFilter !== 'all' && ev.year !== yearFilter) return false;
    if (personFilter !== 'all' && !ev.peopleIds.includes(personFilter)) return false;
    return true;
  });

  const selected = TIMELINE_EVENTS.find((e) => e.id === selectedId) ?? events[0];
  const conflicts = TIMELINE_EVENTS.filter((e) => state.unlockedTimeline.includes(e.id) && e.conflictNote);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2733] pb-5">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">TIMELINE</p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#f0f4f8] sm:text-4xl">
            What happened, when — and what still does not fit.
          </h2>
        </div>
        <div className="text-right">
          <span className="block font-mono text-[11px] text-[#939fae]">CURRENT YEAR</span>
          <strong className="font-mono text-2xl tabular-nums text-[#eab867]">{ep.year}</strong>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1f2733] pb-3">
        <div className="flex flex-wrap gap-1">
          {(['all', 'confirmed', 'unresolved'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setStatusFilter(f)}
              className={`px-3 py-1.5 text-xs capitalize ${
                statusFilter === f ? 'bg-[#1a222f] text-[#eab867] border border-[#323e50]' : 'text-[#939fae] border border-transparent'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 1920, 1953, 1986, 2019] as const).map((y) => (
            <button
              key={String(y)}
              type="button"
              onClick={() => setYearFilter(y)}
              className={`px-2.5 py-1 font-mono text-xs tabular-nums ${
                yearFilter === y ? 'bg-[#1a222f] text-[#f0f4f8] border border-[#3a485d]' : 'text-[#667282] hover:text-[#cbd5e1]'
              }`}
            >
              {y === 'all' ? 'All years' : y}
            </button>
          ))}
          <select
            value={personFilter}
            onChange={(e) => setPersonFilter(e.target.value)}
            aria-label="Filter timeline by person"
            className="border border-[#253040] bg-[#0c1118] px-2.5 py-1 text-xs text-[#e6eaef]"
          >
            <option value="all">Everyone</option>
            {PEOPLE.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="min-w-0 space-y-3">
          {events.length === 0 ? (
            <div className="border border-[#1f2733] bg-[#0c1118] p-8 text-center text-sm text-[#667282]">
              No unlocked events match these filters yet.
            </div>
          ) : (
            events.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() => setSelectedId(ev.id)}
                className={`block w-full border p-4 text-left transition-colors ${
                  selected?.id === ev.id ? 'border-[#d99b43] bg-[#14110d]' : 'border-[#1f2733] bg-[#0c1118] hover:border-[#323e50]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-xs">
                  <span className="text-[#d99b43] tabular-nums">{ev.dateLabel}</span>
                  <span className={ev.status === 'confirmed' ? 'text-[#77c294]' : 'text-[#c75a4a]'}>
                    {ev.status === 'confirmed' ? 'Confirmed' : 'Unresolved'}
                  </span>
                </div>
                <strong className="mt-1 block text-base text-[#f0f4f8]">{ev.title}</strong>
                <p className="mt-1 text-xs text-[#939fae]">{ev.summary}</p>
              </button>
            ))
          )}
        </div>

        <aside className="space-y-4">
          <div className="border border-[#1f2733] bg-[#0c1118] p-4 space-y-1.5">
            <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">TEMPORAL PATTERN</span>
            <strong className="block text-sm text-[#f0f4f8]">33-year recurrence</strong>
            <p className="text-xs text-[#939fae]">
              1920 + 33 = 1953 · + 33 = 1986 · + 33 = 2019. Every major grid surge repeats at 02:12 AM in early November.
            </p>
          </div>
          {selected && (
            <div className="border border-[#232d3b] bg-[#0c1118] p-4 space-y-2">
              <span className="font-mono text-[10px] tracking-widest text-[#939fae]">EVENT DETAIL</span>
              <strong className="block text-base text-[#f0f4f8]">{selected.title}</strong>
              <p className="text-xs text-[#cbd5e1]">{selected.summary}</p>
              {selected.conflictNote && (
                <p className="border-t border-[#1f2733] pt-2 text-xs text-[#e07b6b]">Conflict: {selected.conflictNote}</p>
              )}
            </div>
          )}
          <div className="border border-[#1f2733] bg-[#0c1118] p-4 space-y-2">
            <span className="font-mono text-[10px] tracking-widest text-[#c75a4a]">KNOWN CONFLICTS ({conflicts.length})</span>
            {conflicts.length === 0 ? (
              <p className="text-xs text-[#667282]">None logged yet.</p>
            ) : (
              conflicts.map((c) => (
                <p key={c.id} className="text-xs text-[#cbd5e1]">
                  <span className="font-mono text-[#939fae]">{c.year}:</span> {c.conflictNote}
                </p>
              ))
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

/* ========================= PEOPLE PANEL ========================= */
export function PeoplePanel({
  state,
  showDetailedStats = false,
  onSetPersonTag,
  onUpdateHypothesis,
}: {
  state: GameState;
  showDetailedStats?: boolean;
  onSetPersonTag?: (personId: string, tag: InvestigatorTag | null) => void;
  onUpdateHypothesis?: (personId: string, text: string) => void;
}) {
  const known = PEOPLE.filter((p) => state.unlockedPeople.includes(p.id));
  const [viewMode, setViewMode] = useState<'cards' | 'web'>('web');
  const [selectedId, setSelectedId] = useState<string>(known[0]?.id ?? 'daniel');
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const selected = known.find((p) => p.id === selectedId) ?? known[0];
  const selectedEdge = CHARACTER_WEB_EDGES.find((e) => e.id === selectedEdgeId);
  const personTags = state.personTags ?? {};

  const unsealedEdgeCount = useMemo(
    () =>
      CHARACTER_WEB_EDGES.filter(
        (e) =>
          state.unlockedPeople.includes(e.from) &&
          state.unlockedPeople.includes(e.to) &&
          (!e.secretTheoryId || state.confirmedTheories.includes(e.secretTheoryId))
      ).length,
    [state.unlockedPeople, state.confirmedTheories]
  );

  const closest = useMemo(() => {
    return [...known].sort((a, b) => (state.relations[b.id] ?? 50) - (state.relations[a.id] ?? 50))[0];
  }, [known, state.relations]);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2733] pb-4">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">PEOPLE &amp; 33-YEAR WEB</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-[#f0f4f8] sm:text-3xl">
            Who matters to the loop — and what they know.
          </h2>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex border border-[#253040] bg-[#080c12]">
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setViewMode('web');
              }}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 font-mono text-[11px] ${
                viewMode === 'web' ? 'bg-[#1a140c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              <Network className="h-3.5 w-3.5" />
              33-Yr Web ({unsealedEdgeCount}/{CHARACTER_WEB_EDGES.length})
            </button>
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setViewMode('cards');
              }}
              className={`border-l border-[#253040] px-3 py-1.5 font-mono text-[11px] ${
                viewMode === 'cards' ? 'bg-[#1a140c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              Cards
            </button>
          </div>
          <div className="text-right">
            <span className="block font-mono text-[10px] text-[#939fae]">CLOSEST LINK</span>
            <strong className="text-base text-[#eab867]">{closest ? closest.name : '—'}</strong>
          </div>
        </div>
      </header>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {viewMode === 'cards' ? (
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {PEOPLE.map((p) => {
              const unlocked = state.unlockedPeople.includes(p.id);
              const score = state.relations[p.id] ?? p.baseAffinity;
              const cs = getCharacterState(state, p.id);
              const rel = describeRelationship(cs);
              const em = EMOTION_META[cs.emotion];
              const active = selected?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => {
                    setSelectedId(p.id);
                    setSelectedEdgeId(null);
                  }}
                  className={`border p-4 text-left transition-colors ${
                    !unlocked
                      ? 'border-[#161c26] bg-[#090c11] opacity-50 cursor-not-allowed'
                      : active
                      ? 'border-[#d99b43] bg-[#14110d]'
                      : 'border-[#1f2733] bg-[#0c1118] hover:border-[#323e50]'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {unlocked ? (
                      <CharacterPortrait personId={p.id} size="sm" affinity={score} emotion={cs.emotion} />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#2c3849] bg-[#070a0f] font-mono text-xs font-semibold text-[#556272]">
                        ?
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="block truncate text-sm text-[#f0f4f8]">
                          {unlocked ? p.name : 'Unmet Contact'}
                        </strong>
                        {unlocked && personTags[p.id] && (
                          <span
                            className={`shrink-0 border px-1.5 py-0.5 font-mono text-[10px] leading-none ${
                              INVESTIGATOR_TAG_META[personTags[p.id]].badgeCls
                            }`}
                          >
                            {INVESTIGATOR_TAG_META[personTags[p.id]].label}
                          </span>
                        )}
                      </div>
                      <small className="block truncate text-xs text-[#939fae]">
                        {unlocked ? p.role : 'Locked'}
                      </small>
                    </div>
                  </div>
                  {unlocked && (
                    <div className="mt-3 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px]">
                        <span className={`border px-1.5 py-0.5 leading-none ${rel.toneCls}`}>
                          {rel.label}
                        </span>
                        <span className={em.color}>{em.label}</span>
                      </div>
                      <div className="flex justify-between font-mono text-[10px] text-[#7c8a9b] tabular-nums">
                        <span>{p.yearsKnown.join(' · ')}</span>
                        {showDetailedStats && <span className="text-[#eab867]">Trust {score}%</span>}
                      </div>
                      {showDetailedStats && (
                        <div className="h-1 w-full bg-[#151c26]">
                          <div
                            className="h-full bg-[#d99b43]"
                            style={{ width: `${Math.min(100, Math.max(0, score))}%` }}
                          />
                        </div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="relative h-[410px] overflow-hidden border border-[#232d3b] bg-[#06090e]">
              {/* Era vertical guides */}
              <div className="pointer-events-none absolute inset-0 grid grid-cols-4 font-mono text-[10px] text-[#455365]">
                {[1920, 1953, 1986, 2019].map((yr) => (
                  <div key={yr} className="border-r border-[#121923] px-2.5 py-2 last:border-r-0">
                    {yr}
                  </div>
                ))}
              </div>

              {/* Relationship & secret identity SVG edges */}
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                {CHARACTER_WEB_EDGES.map((edge) => {
                  const a = CHARACTER_WEB_POSITIONS[edge.from];
                  const b = CHARACTER_WEB_POSITIONS[edge.to];
                  if (!a || !b) return null;
                  const bothKnown =
                    state.unlockedPeople.includes(edge.from) && state.unlockedPeople.includes(edge.to);
                  const secretOpen =
                    !edge.secretTheoryId || state.confirmedTheories.includes(edge.secretTheoryId);
                  const isSel = selectedEdgeId === edge.id;
                  const stroke =
                    !bothKnown
                      ? '#1f2835'
                      : edge.kind === 'identity' && secretOpen
                      ? '#e07b6b'
                      : edge.kind === 'paradox' && secretOpen
                      ? '#eab867'
                      : edge.kind === 'signal'
                      ? '#5ba4a4'
                      : '#6c7c92';
                  return (
                    <g key={edge.id}>
                      <line
                        x1={a.x}
                        y1={a.y}
                        x2={b.x}
                        y2={b.y}
                        stroke={stroke}
                        strokeWidth={isSel ? 1.15 : secretOpen && bothKnown ? 0.55 : 0.35}
                        strokeDasharray={edge.secretTheoryId && !secretOpen ? '1.6 1.6' : undefined}
                        strokeOpacity={bothKnown ? (isSel ? 1 : 0.78) : 0.3}
                      />
                      {bothKnown && (
                        <line
                          x1={a.x}
                          y1={a.y}
                          x2={b.x}
                          y2={b.y}
                          stroke="transparent"
                          strokeWidth={4}
                          className="cursor-pointer"
                          onClick={() => setSelectedEdgeId(edge.id)}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Interactive midpoint thread labels (unsealed ties vs [ ??? ] masks) */}
              {CHARACTER_WEB_EDGES.map((edge, idx) => {
                const a = CHARACTER_WEB_POSITIONS[edge.from];
                const b = CHARACTER_WEB_POSITIONS[edge.to];
                if (!a || !b) return null;
                const bothKnown =
                  state.unlockedPeople.includes(edge.from) &&
                  state.unlockedPeople.includes(edge.to);
                if (!bothKnown) return null;
                const secretOpen =
                  !edge.secretTheoryId || state.confirmedTheories.includes(edge.secretTheoryId);
                const isSel = selectedEdgeId === edge.id;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2 + (idx % 2 === 0 ? -3.2 : 3.2);
                const shortLabel = secretOpen
                  ? edge.kind === 'identity'
                    ? 'IDENTITY'
                    : edge.kind === 'paradox'
                    ? 'LOOP'
                    : edge.kind === 'signal'
                    ? '86.6 FM'
                    : edge.label.split(' ')[0].toUpperCase().slice(0, 10)
                  : '[ ??? ]';
                return (
                  <button
                    key={`lbl_${edge.id}`}
                    type="button"
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedEdgeId(edge.id);
                    }}
                    style={{ left: `${mx}%`, top: `${my}%` }}
                    className={`absolute z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap border px-1.5 py-0.5 font-mono text-[10px] leading-none transition-colors ${
                      isSel
                        ? 'border-[#eab867] bg-[#211809] text-[#f7dfad]'
                        : !secretOpen
                        ? 'border-dashed border-[#344256] bg-[#06090e]/92 text-[#7c8a9b] hover:border-[#d99b43] hover:text-[#eab867]'
                        : edge.kind === 'identity'
                        ? 'border-[#c75a4a]/70 bg-[#1c0c0a]/95 text-[#f09d90]'
                        : edge.kind === 'paradox'
                        ? 'border-[#d99b43]/70 bg-[#1a1409]/95 text-[#f4cf8b]'
                        : 'border-[#5ba4a4]/65 bg-[#08171a]/95 text-[#9ee0d8]'
                    }`}
                    title={secretOpen ? edge.label : 'Sealed cross-era link — click to inspect'}
                  >
                    {shortLabel}
                  </button>
                );
              })}

              {/* Character portrait nodes */}
              {PEOPLE.map((p) => {
                const pos = CHARACTER_WEB_POSITIONS[p.id];
                if (!pos) return null;
                const unlocked = state.unlockedPeople.includes(p.id);
                const score = state.relations[p.id] ?? p.baseAffinity;
                const isSel = selected?.id === p.id && !selectedEdgeId;
                const tag = personTags[p.id];
                return (
                  <button
                    key={p.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => {
                      soundEngine.playClick();
                      setSelectedId(p.id);
                      setSelectedEdgeId(null);
                    }}
                    style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
                    className={`absolute z-20 -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 transition-transform ${
                      unlocked ? 'hover:scale-105 cursor-pointer' : 'opacity-40 cursor-not-allowed'
                    }`}
                  >
                    <div
                      className={`p-0.5 ${
                        isSel
                          ? 'border-2 border-[#eab867] bg-[#1a140a] shadow-[0_0_16px_rgba(234,184,103,0.4)]'
                          : 'border border-[#2c3849] bg-[#070a0f]'
                      }`}
                    >
                      {unlocked ? (
                        <CharacterPortrait
                          personId={p.id}
                          size="sm"
                          affinity={score}
                          emotion={getCharacterState(state, p.id).emotion}
                        />
                      ) : (
                        <div className="flex h-11 w-11 items-center justify-center font-mono text-xs text-[#556272]">?</div>
                      )}
                    </div>
                    <span className="whitespace-nowrap border border-[#1f2733] bg-[#070a0f]/95 px-1.5 py-0.5 font-mono text-[10px] text-[#e6eaef]">
                      {unlocked ? p.name.split(' ')[0] : '???'} · {pos.anchorYear}
                    </span>
                    {unlocked && tag && (
                      <span
                        className={`whitespace-nowrap border px-1.5 py-0.5 font-mono text-[10px] leading-none ${INVESTIGATOR_TAG_META[tag].badgeCls}`}
                      >
                        {INVESTIGATOR_TAG_META[tag].label}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#7c8a9b]">
              <span>Click any portrait or connecting thread to inspect cross-era links.</span>
              <span className="flex flex-wrap gap-3">
                <span className="text-[#5ba4a4]">— Signal</span>
                <span className="text-[#eab867]">— Paradox</span>
                <span className="text-[#e07b6b]">— Identity</span>
                <span>┄ Sealed Theory</span>
              </span>
            </div>
          </div>
        )}

        <aside className="border border-[#232d3b] bg-[#0c1118] p-5 space-y-4">
          {selectedEdge ? (
            (() => {
              const fromP = PEOPLE.find((x) => x.id === selectedEdge.from);
              const toP = PEOPLE.find((x) => x.id === selectedEdge.to);
              const secretOpen =
                !selectedEdge.secretTheoryId ||
                state.confirmedTheories.includes(selectedEdge.secretTheoryId);
              return (
                <div className="space-y-3">
                  <span className="font-mono text-[10px] tracking-widest text-[#5ba4a4]">
                    CROSS-ERA THREAD · {selectedEdge.kind.toUpperCase()}
                  </span>
                  <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">
                    {fromP?.name} ↔ {toP?.name}
                  </h3>
                  <p className="text-sm text-[#e6eaef]">{selectedEdge.label}</p>
                  {selectedEdge.secretLabel && (
                    <div className="border-t border-[#1f2733] pt-3">
                      <span className="block font-mono text-[10px] text-[#939fae]">HIDDEN LINK</span>
                      {secretOpen ? (
                        <p className="mt-1 text-xs leading-relaxed text-[#eab867]">
                          {selectedEdge.secretLabel}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs italic text-[#667282]">
                          Confirm the matching theory inside Case File to unseal this cross-era identity link.
                        </p>
                      )}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedEdgeId(null)}
                    className="border border-[#253040] px-3 py-1 font-mono text-[10px] text-[#cbd5e1] hover:border-[#d99b43]"
                  >
                    Back to Character Dossier
                  </button>
                </div>
              );
            })()
          ) : (
            selected &&
            (() => {
              const cs = getCharacterState(state, selected.id);
              const prof = CHARACTER_PROFILES[selected.id];
              const rel = describeRelationship(cs);
              const em = EMOTION_META[cs.emotion];
              const stmts = getEncounteredStatements(selected.id, state, state.currentEpisodeIndex);
              const promises = (state.promises ?? []).filter((p) => p.personId === selected.id);
              const firstName = selected.name.split(' ')[0].toLowerCase();
              const relatedEvidence = EVIDENCE_NODES.filter(
                (e) =>
                  state.discoveredEvidence.includes(e.id) &&
                  (cs.presentedEvidenceIds.includes(e.id) ||
                    e.title.toLowerCase().includes(firstName) ||
                    e.summary.toLowerCase().includes(firstName))
              ).slice(0, 5);
              const visibleTies = (prof?.confirmedFamilyTies ?? []).filter(
                (t) => !t.secretTheoryId || state.confirmedTheories.includes(t.secretTheoryId)
              );
              const hiddenObjOpen =
                prof?.hiddenObjective &&
                (!prof.hiddenObjectiveTheoryId ||
                  state.confirmedTheories.includes(prof.hiddenObjectiveTheoryId));
              const metricRows = [
                { label: 'Trust', val: cs.trust, bar: 'bg-[#5aa878]' },
                { label: 'Cooperation', val: cs.cooperation, bar: 'bg-[#5ba4a4]' },
                { label: 'Attachment', val: cs.attachment, bar: 'bg-[#7cb5d9]' },
                { label: 'Loyalty', val: cs.loyalty, bar: 'bg-[#eab867]' },
                { label: 'Suspicion', val: cs.suspicion, bar: 'bg-[#d98a54]' },
                { label: 'Hostility', val: cs.hostility, bar: 'bg-[#c75a4a]' },
              ];
              return (
                <div className="max-h-[72vh] space-y-4 overflow-y-auto pr-1 cockpit-scroll">
                  <div className="flex items-center gap-3.5">
                    <CharacterPortrait
                      personId={selected.id}
                      size="md"
                      affinity={state.relations[selected.id] ?? selected.baseAffinity}
                      emotion={cs.emotion}
                    />
                    <div className="min-w-0">
                      <h3 className="font-display text-2xl font-semibold leading-tight text-[#f0f4f8]">
                        {selected.name}
                      </h3>
                      <p className="text-xs text-[#939fae]">{prof?.occupation ?? selected.role}</p>
                      {prof?.archetype && (
                        <p className="mt-0.5 font-mono text-[10px] text-[#7c8a9b]">
                          {prof.archetype}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Narrative stance (default) + optional numeric breakdown */}
                  <div className="space-y-2 border border-[#1f2937] bg-[#080c12] p-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`border px-2 py-0.5 font-mono text-[10px] ${rel.toneCls}`}>
                        {rel.label}
                      </span>
                      <span className={`font-mono text-[10px] ${em.color}`}>
                        Mood: {em.label}
                      </span>
                    </div>
                    <p className="text-[11px] leading-snug text-[#a9b4c2]">{rel.detail}</p>
                    {showDetailedStats && (
                      <div className="space-y-1.5 border-t border-[#1a222d] pt-2">
                        {metricRows.map((m) => (
                          <div key={m.label} className="space-y-0.5">
                            <div className="flex justify-between font-mono text-[10px] tabular-nums text-[#939fae]">
                              <span>{m.label.toUpperCase()}</span>
                              <span>{m.val}%</span>
                            </div>
                            <div className="h-1 w-full bg-[#141c27]">
                              <div className={`h-full ${m.bar}`} style={{ width: `${m.val}%` }} />
                            </div>
                          </div>
                        ))}
                        <p className="pt-0.5 text-[10px] italic text-[#667282]">
                          Concealed personal motives stay hidden until proven through evidence.
                        </p>
                      </div>
                    )}
                  </div>

                  {/* CONFIRMED FACTS */}
                  <div className="space-y-2 border-t border-[#1f2733] pt-3">
                    <span className="block font-mono text-[10px] tracking-widest text-[#5ba4a4]">
                      CONFIRMED FACTS
                    </span>
                    <p className="reading-copy-sm text-[#cbd5e1]">{selected.summary}</p>
                    <div className="space-y-1 text-[11px] text-[#a9b4c2]">
                      <p className="font-mono text-[10px] text-[#d99b43]">
                        KNOWN YEARS: {selected.yearsKnown.join(' · ')}
                      </p>
                      {prof &&
                        Object.entries(prof.locationsByYear).map(([yr, loc]) => (
                          <p key={yr}>
                            <span className="font-mono text-[10px] text-[#7c8a9b]">{yr}: </span>
                            {loc}
                          </p>
                        ))}
                    </div>
                    {visibleTies.length > 0 && (
                      <div className="pt-1">
                        <span className="block font-mono text-[10px] text-[#7c8a9b]">
                          VERIFIED TIES
                        </span>
                        <ul className="mt-0.5 space-y-0.5 text-[11px] text-[#cbd5e1]">
                          {visibleTies.map((t) => (
                            <li key={t.label}>· {t.label}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {cs.disclosedInfo.length > 0 && prof && (
                      <div className="pt-1 space-y-1">
                        <span className="block font-mono text-[10px] text-[#9be0b5]">
                          DISCLOSED TO YOU ({cs.disclosedInfo.length})
                        </span>
                        {cs.disclosedInfo.map((id) => {
                          const info = prof.disclosures[id];
                          if (!info) return null;
                          return (
                            <div
                              key={id}
                              className="border border-[#243d30] bg-[#0a1711] px-2.5 py-1.5 text-[11px]"
                            >
                              <strong className="block text-[#b0e0c1]">{info.label}</strong>
                              <span className="text-[#cbd5e1]">{info.detail}</span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                    {relatedEvidence.length > 0 && (
                      <div className="pt-1">
                        <span className="block font-mono text-[10px] text-[#7c8a9b]">
                          LINKED EVIDENCE ({relatedEvidence.length})
                        </span>
                        <ul className="mt-0.5 space-y-0.5 text-[11px] text-[#cbd5e1]">
                          {relatedEvidence.map((e) => (
                            <li key={e.id}>
                              · {e.title}{' '}
                              <span className="font-mono text-[10px] text-[#7c8a9b]">({e.year})</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* RECORDED STATEMENTS & CONTRADICTIONS */}
                  {stmts.length > 0 && (
                    <div className="space-y-1.5 border-t border-[#1f2733] pt-3">
                      <span className="block font-mono text-[10px] tracking-widest text-[#939fae]">
                        RECORDED STATEMENTS ({stmts.length})
                      </span>
                      {stmts.map((s) => {
                        const found = (state.discoveredContradictions ?? []).includes(s.id);
                        return (
                          <div
                            key={s.id}
                            className={`border px-2.5 py-2 text-[11px] space-y-1 ${
                              found
                                ? 'border-[#5ba4a4]/50 bg-[#081619]'
                                : 'border-[#1d2633] bg-[#080c12]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                              <span className="text-[#d99b43]">
                                {s.episodeCode} · {s.year}
                              </span>
                              {found && <span className="text-[#9ee0d8]">CONTRADICTION</span>}
                            </div>
                            <p className="italic text-[#cbd5e1]">“{s.quote}”</p>
                            {found && <p className="text-[#9ee0d8]">{s.veracityNote}</p>}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* PROMISES & LAST INTERACTION */}
                  {(promises.length > 0 || cs.lastInteraction) && (
                    <div className="space-y-1.5 border-t border-[#1f2733] pt-3">
                      <span className="block font-mono text-[10px] tracking-widest text-[#939fae]">
                        HISTORY &amp; PROMISES
                      </span>
                      {cs.lastInteraction && (
                        <p className="text-[11px] text-[#a9b4c2]">
                          <span className="font-mono text-[10px] text-[#7c8a9b]">
                            LAST ({cs.lastInteraction.episodeCode}):{' '}
                          </span>
                          {cs.lastInteraction.summary}
                        </p>
                      )}
                      {promises.map((pr) => (
                        <div
                          key={pr.id}
                          className="flex items-start justify-between gap-2 border border-[#1f2937] bg-[#080c12] px-2.5 py-1.5 text-[11px]"
                        >
                          <span className="text-[#cbd5e1]">{pr.summary}</span>
                          <span
                            className={`shrink-0 font-mono text-[10px] ${
                              pr.status === 'fulfilled'
                                ? 'text-[#8ad9a7]'
                                : pr.status === 'broken'
                                ? 'text-[#f29688]'
                                : 'text-[#eab867]'
                            }`}
                          >
                            {pr.status.toUpperCase()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* UNRESOLVED QUESTIONS */}
                  {prof && prof.unresolvedQuestions.length > 0 && (
                    <div className="space-y-1 border-t border-[#1f2733] pt-3">
                      <span className="block font-mono text-[10px] tracking-widest text-[#eab867]">
                        UNRESOLVED QUESTIONS
                      </span>
                      <ul className="space-y-1 text-[11px] text-[#cbd5e1]">
                        {prof.unresolvedQuestions.map((q) => (
                          <li key={q}>? {q}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* PLAYER HYPOTHESES & NOTES (explicitly separate from confirmed facts) */}
                  <div className="space-y-2 border-t border-[#1f2733] pt-3">
                    <span className="block font-mono text-[10px] tracking-widest text-[#d99b43]">
                      YOUR HYPOTHESES &amp; NOTES
                    </span>
                    {onSetPersonTag && (
                      <>
                        <div className="flex items-center justify-between font-mono text-[10px] text-[#939fae]">
                          <span className="inline-flex items-center gap-1">
                            <Tag className="h-3 w-3 text-[#d99b43]" />
                            HUNCH TAG
                          </span>
                          {personTags[selected.id] && (
                            <button
                              type="button"
                              onClick={() => {
                                soundEngine.playClick();
                                onSetPersonTag(selected.id, null);
                              }}
                              className="text-[#7c8a9b] hover:text-[#e6eaef]"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {INVESTIGATOR_TAG_ORDER.map((tagKey) => {
                            const isCur = personTags[selected.id] === tagKey;
                            const tm = INVESTIGATOR_TAG_META[tagKey];
                            return (
                              <button
                                key={tagKey}
                                type="button"
                                aria-pressed={isCur}
                                onClick={() => {
                                  soundEngine.playClick();
                                  onSetPersonTag(selected.id, isCur ? null : tagKey);
                                }}
                                className={`flex items-center justify-center gap-1.5 border px-2 py-1.5 font-mono text-[10px] tracking-wider transition-colors ${
                                  isCur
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
                      </>
                    )}
                    {onUpdateHypothesis && (
                      <div className="space-y-1 pt-1">
                        <label
                          htmlFor={`hyp_${selected.id}`}
                          className="block font-mono text-[10px] text-[#7c8a9b]"
                        >
                          PERSONAL THEORY (UNVERIFIED)
                        </label>
                        <textarea
                          id={`hyp_${selected.id}`}
                          rows={2}
                          maxLength={400}
                          value={cs.playerHypothesis}
                          onChange={(e) => onUpdateHypothesis(selected.id, e.target.value)}
                          placeholder={`Jot your own theory about ${selected.name.split(' ')[0]}…`}
                          className="w-full resize-y border border-[#232d3b] bg-[#070a0f] px-2.5 py-1.5 text-xs text-[#e6eaef] placeholder:text-[#556272] focus:border-[#d99b43] focus:outline-none"
                        />
                      </div>
                    )}
                  </div>

                  {/* HIDDEN RECORD (strictly theory-gated) */}
                  <div className="border-t border-[#1f2733] pt-3 space-y-1.5">
                    <span className="block font-mono text-[10px] text-[#939fae]">HIDDEN RECORD</span>
                    {!selected.secretTheoryId || state.confirmedTheories.includes(selected.secretTheoryId) ? (
                      <p className="text-xs text-[#eab867]">{selected.secretNote}</p>
                    ) : (
                      <p className="text-xs italic text-[#667282]">
                        Confirm the related theory inside Case File to unseal this dossier note.
                      </p>
                    )}
                    {hiddenObjOpen && prof && (
                      <p className="border-l-2 border-[#d99b43]/60 pl-2 text-[11px] text-[#f7dfad]">
                        Verified motive: {prof.hiddenObjective}
                      </p>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </aside>
      </div>
    </div>
  );
}

/* ========================= JOURNAL PANEL ========================= */
export function JournalPanel({
  state,
  settings,
  onUpdateAnomalyStatus,
  onUpdateAnomalyNote,
  onPinEvidence,
  onUnlockObserverSynthesis,
  onReplaySequence,
  onOpenSignalOs,
}: {
  state: GameState;
  settings?: Partial<AccessibilitySettings>;
  onUpdateAnomalyStatus?: (anomalyId: string, status: AnomalyInvestigationStatus) => void;
  onUpdateAnomalyNote?: (anomalyId: string, note: string) => void;
  onPinEvidence?: (evidenceId: string) => void;
  onUnlockObserverSynthesis?: () => void;
  onReplaySequence?: (seq: PsychSequenceDef) => void;
  onOpenSignalOs?: () => void;
}) {
  const [journalTab, setJournalTab] = useState<'leads' | 'anomalies'>('leads');
  const solvedQuestions = new Set<string>();
  state.discoveredLinks.forEach((lid) => {
    const l = EVIDENCE_LINKS.find((x) => x.id === lid);
    if (l?.questionSolved) solvedQuestions.add(l.questionSolved);
  });
  const ep = EPISODES[state.currentEpisodeIndex];
  const openQ = OPEN_QUESTIONS.filter((q) => !solvedQuestions.has(q));
  const anomalyCount = Object.keys(state.psychological?.anomalyJournal ?? {}).length;
  const observerCount = (state.psychological?.observerCluesFound ?? []).length;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2733] pb-5">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">INVESTIGATION JOURNAL</p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#f0f4f8] sm:text-4xl">
            {journalTab === 'leads' ? 'What matters right now.' : 'Temporal Anomaly Journal.'}
          </h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setJournalTab('leads')}
              className={`border px-3.5 py-1.5 font-mono text-xs tracking-wider transition ${
                journalTab === 'leads'
                  ? 'border-[#d99b43] bg-[#d99b43]/15 text-[#f5e6c8]'
                  : 'border-[#1f2733] bg-[#0c1118] text-[#939fae] hover:border-[#364457]'
              }`}
            >
              FIELD LEADS ({state.discoveries.length})
            </button>
            <button
              type="button"
              onClick={() => setJournalTab('anomalies')}
              className={`border px-3.5 py-1.5 font-mono text-xs tracking-wider transition ${
                journalTab === 'anomalies'
                  ? 'border-[#6bc2be] bg-[#6bc2be]/15 text-[#e2f6f5]'
                  : 'border-[#1f2733] bg-[#0c1118] text-[#939fae] hover:border-[#364457]'
              }`}
            >
              ANOMALIES &amp; OBSERVER ({anomalyCount}
              {observerCount > 0 ? ` · OBS ${observerCount}` : ''})
            </button>
          </div>
        </div>
        <div className="text-right">
          <strong className="font-mono text-2xl tabular-nums text-[#eab867]">
            {journalTab === 'leads' ? state.discoveries.length : anomalyCount}
          </strong>
          <span className="block font-mono text-[11px] text-[#939fae]">
            {journalTab === 'leads' ? 'RECORDED LEADS' : 'LOGGED ANOMALIES'}
          </span>
        </div>
      </header>

      {journalTab === 'anomalies' ? (
        <AnomalyJournalSection
          state={state}
          settings={settings}
          onUpdateStatus={onUpdateAnomalyStatus}
          onUpdateNote={onUpdateAnomalyNote}
          onPinEvidence={onPinEvidence}
          onUnlockObserverSynthesis={onUnlockObserverSynthesis}
          onReplaySequence={onReplaySequence}
          onOpenSignalOs={onOpenSignalOs}
        />
      ) : (
      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="min-w-0 space-y-3">
          <p className="font-mono text-xs tracking-widest text-[#939fae]">ACTIVE THREAD · {ep.code}</p>
          <div className="border border-[#d99b43]/40 bg-[#13110d] p-4">
            <strong className="text-sm text-[#f0f4f8]">{ep.title} ({ep.locationLabel}, {ep.year})</strong>
            <p className="mt-1 text-xs text-[#cbd5e1]">{ep.puzzle.summary}</p>
          </div>

          <p className="pt-2 font-mono text-xs tracking-widest text-[#939fae]">RECENT DISCOVERIES</p>
          {state.discoveries.length === 0 ? (
            <p className="border border-[#1f2733] bg-[#0c1118] p-5 text-sm text-[#667282]">No field notes recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {state.discoveries.slice(0, 12).map((d) => (
                <article key={d.id} className="border border-[#1f2733] bg-[#0c1118] p-3.5">
                  <div className="flex justify-between font-mono text-[10px] text-[#939fae]">
                    <span className="text-[#d99b43]">{d.episodeCode} · {d.category}</span>
                    <span>{d.timestamp}</span>
                  </div>
                  <strong className="mt-1 block text-sm text-[#f0f4f8]">{d.title}</strong>
                  <p className="mt-0.5 text-xs text-[#a9b4c2]">{d.text}</p>
                </article>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <section className="border border-[#1f2733] bg-[#0c1118] p-4 space-y-2">
            <p className="font-mono text-xs tracking-widest text-[#939fae]">OPEN QUESTIONS ({openQ.length})</p>
            <ul className="space-y-1.5 text-xs text-[#cbd5e1]">
              {openQ.slice(0, 6).map((q) => (
                <li key={q}>· {q}</li>
              ))}
            </ul>
          </section>

          <section className="border border-[#1f2733] bg-[#0c1118] p-4 space-y-2.5">
            <p className="font-mono text-xs tracking-widest text-[#5ba4a4]">
              RELATIONSHIP MILESTONES &amp; PROMISES
            </p>
            {(state.promises ?? []).length > 0 && (
              <div className="space-y-1.5 border-b border-[#1a222d] pb-2.5">
                {(state.promises ?? []).map((pr) => {
                  const pName = PEOPLE.find((p) => p.id === pr.personId)?.name ?? pr.personId;
                  return (
                    <div
                      key={pr.id}
                      className="flex items-start justify-between gap-2 bg-[#080c12] px-2.5 py-1.5 text-xs"
                    >
                      <span className="text-[#cbd5e1]">
                        <strong className="font-mono text-[10px] text-[#eab867]">
                          {pr.madeInEpisode} · {pName.split(' ')[0]}:{' '}
                        </strong>
                        {pr.summary}
                      </span>
                      <span
                        className={`shrink-0 font-mono text-[10px] ${
                          pr.status === 'fulfilled'
                            ? 'text-[#8ad9a7]'
                            : pr.status === 'broken'
                            ? 'text-[#f29688]'
                            : 'text-[#eab867]'
                        }`}
                      >
                        {pr.status === 'fulfilled'
                          ? 'KEPT'
                          : pr.status === 'broken'
                          ? 'BROKEN'
                          : 'OPEN'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            {(state.relationshipLog ?? []).length === 0 ? (
              <p className="text-xs text-[#667282]">
                Meaningful shifts—disclosures, contradictions, alliances, and promises—will log here.
              </p>
            ) : (
              <div className="space-y-2">
                {(state.relationshipLog ?? []).slice(0, 10).map((entry) => (
                  <div key={entry.id} className="border-b border-[#1a222d] pb-1.5 last:border-0 text-xs">
                    <span className="font-mono text-[10px] text-[#5ba4a4]">
                      {entry.episodeCode} · {entry.kind.replace('_', ' ').toUpperCase()} ·{' '}
                    </span>
                    <span className="text-[#cbd5e1]">{entry.text}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {(state.missedOptionalConvos ?? []).length > 0 && (
            <details className="border border-[#1f2733] bg-[#0a0e15] p-4 text-xs">
              <summary className="cursor-pointer font-mono text-[11px] tracking-widest text-[#939fae] hover:text-[#eab867]">
                MISSED OPTIONAL THREADS ({(state.missedOptionalConvos ?? []).length}) · SPOILER-SAFE
              </summary>
              <p className="mt-2 text-[11px] text-[#667282]">
                Optional conversations you passed by—none of these block story completion, and all remain available via chapter replay or a Second Cycle.
              </p>
              <ul className="mt-2 space-y-1.5 text-[#a9b4c2]">
                {(state.missedOptionalConvos ?? []).map((m) => (
                  <li key={m.id} className="border-l border-[#2c3849] pl-2">
                    <span className="font-mono text-[10px] text-[#d99b43]">{m.episodeCode}: </span>
                    {m.hint}
                  </li>
                ))}
              </ul>
            </details>
          )}

          <section className="border border-[#1f2733] bg-[#0c1118] p-4 space-y-2">
            <p className="font-mono text-xs tracking-widest text-[#939fae]">CONSEQUENCES</p>
            {state.consequences.length === 0 ? (
              <p className="text-xs text-[#667282]">Major choices will leave ripples here.</p>
            ) : (
              <div className="space-y-2">
                {state.consequences.map((c, idx) => (
                  <div key={idx} className="border-b border-[#1a222d] pb-2 last:border-0 text-xs">
                    <span className="font-mono text-[#d99b43]">{c.episodeCode} · </span>
                    <span className="text-[#cbd5e1]">{c.text}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
      )}
    </div>
  );
}

/* ========================= PUZZLE NOTEBOOK PANEL ========================= */
export function PuzzleNotebookPanel({
  state,
  onReplayPuzzle,
}: {
  state: GameState;
  onReplayPuzzle?: (episodeIndex: number, targetDifficulty?: PuzzleDifficulty) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'active' | 'solved'>('all');
  const encountered = EPISODES.filter((ep) => state.puzzleState[ep.puzzle.id]?.encountered);
  const solvedCount = encountered.filter((ep) => state.puzzleState[ep.puzzle.id]?.solved).length;
  const archivistCount = encountered.filter((ep) => {
    const p = state.puzzleState[ep.puzzle.id];
    const best = p?.bestSolvedDifficulty ?? p?.solvedDifficulty;
    return p?.solved && !p.skipped && best === 'archivist';
  }).length;
  const totalAttempts = encountered.reduce(
    (sum, ep) => sum + (state.puzzleState[ep.puzzle.id]?.attempts.length ?? 0),
    0
  );

  const visible = encountered.filter((ep) => {
    const p = state.puzzleState[ep.puzzle.id];
    if (filter === 'active') return !p?.solved;
    if (filter === 'solved') return !!p?.solved;
    return true;
  });

  const [selectedEpId, setSelectedEpId] = useState<string>(visible[0]?.id ?? encountered[0]?.id ?? 's1e1');
  const selectedEp = encountered.find((e) => e.id === selectedEpId) ?? visible[0];
  const selectedProg = selectedEp ? state.puzzleState[selectedEp.puzzle.id] : undefined;
  const selectedTier = selectedEp ? getPuzzleTier(selectedEp.index) : undefined;
  const selectedIntercept = selectedEp ? PUZZLE_INTERCEPTS[selectedEp.puzzle.type] : undefined;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2733] pb-5">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">PUZZLE NOTEBOOK</p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#f0f4f8] sm:text-4xl">
            Keep the pattern without keeping the answer.
          </h2>
        </div>
        <div className="flex gap-5 font-mono text-right tabular-nums">
          <div><span className="block text-[10px] text-[#939fae]">ACTIVE</span><strong className="text-xl text-[#eab867]">{encountered.length - solvedCount}</strong></div>
          <div><span className="block text-[10px] text-[#939fae]">SOLVED</span><strong className="text-xl text-[#77c294]">{solvedCount}</strong></div>
          {archivistCount > 0 && (
            <div><span className="block text-[10px] text-[#939fae]">ARCHIVIST</span><strong className="text-xl text-[#e07b6b]">{archivistCount}</strong></div>
          )}
          <div><span className="block text-[10px] text-[#939fae]">ATTEMPTS</span><strong className="text-xl text-[#cbd5e1]">{totalAttempts}</strong></div>
        </div>
      </header>

      <details className="border border-[#263140] bg-[#0a0f16] p-4">
        <summary className="cursor-pointer flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#eab867]">
          <span>{WARDEN_PROTOCOL_LOG.code} · {WARDEN_PROTOCOL_LOG.title.toUpperCase()}</span>
          <span className="text-[10px] text-[#7c8a9b]">SAFEGUARD LORE DOSSIER</span>
        </summary>
        <div className="mt-3 space-y-2 border-t border-[#1b2431] pt-3">
          <p className="font-mono text-[10px] text-[#939fae]">{WARDEN_PROTOCOL_LOG.author}</p>
          <p className="text-xs leading-relaxed text-[#cbd5e1]">{WARDEN_PROTOCOL_LOG.body}</p>
        </div>
      </details>

      <div className="flex gap-1 border-b border-[#1f2733] pb-2">
        {(['all', 'active', 'solved'] as const).map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            className={`px-3.5 py-1.5 text-xs capitalize ${
              filter === f ? 'bg-[#1a222f] text-[#eab867] border border-[#323e50]' : 'text-[#939fae]'
            }`}
          >
            {f === 'all' ? 'Encountered' : f}
          </button>
        ))}
      </div>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-2.5">
          {visible.map((ep) => {
            const prog = state.puzzleState[ep.puzzle.id];
            const tier = getPuzzleTier(ep.index);
            const diffMeta = prog?.solved && !prog.skipped && prog.solvedDifficulty
              ? DIFFICULTY_META[prog.solvedDifficulty]
              : null;
            return (
              <button
                key={ep.id}
                type="button"
                onClick={() => setSelectedEpId(ep.id)}
                className={`flex w-full items-center justify-between gap-3 border p-4 text-left ${
                  selectedEp?.id === ep.id ? 'border-[#d99b43] bg-[#14110d]' : 'border-[#1f2733] bg-[#0c1118]'
                }`}
              >
                <div className="min-w-0">
                  <span className="font-mono text-[10px] text-[#939fae]">
                    {ep.code} · TIER {tier.roman} · {ep.locationLabel}
                  </span>
                  <strong className="block truncate text-sm text-[#f0f4f8]">{ep.puzzle.title}</strong>
                </div>
                <div className="shrink-0 text-right font-mono">
                  <span className={`block text-xs ${prog?.solved ? 'text-[#77c294]' : 'text-[#eab867]'}`}>
                    {prog?.solved ? (prog.skipped ? 'Skipped' : 'Solved') : 'Active'}
                  </span>
                  {diffMeta && (
                    <span className="block text-[10px]" style={{ color: diffMeta.accent }}>
                      {diffMeta.label}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <aside className="border border-[#232d3b] bg-[#0c1118] p-5 space-y-4">
          {selectedEp && selectedProg && selectedTier && selectedIntercept ? (
            <>
              <div>
                <span className="font-mono text-[10px] text-[#d99b43]">
                  {selectedEp.code} · TIER {selectedTier.roman} · {selectedTier.label}
                </span>
                <h3 className="mt-1 font-display text-2xl font-semibold text-[#f0f4f8]">{selectedEp.puzzle.title}</h3>
                <p className="mt-1 text-xs text-[#939fae]">{selectedEp.puzzle.summary}</p>
                <p className="mt-1.5 font-mono text-[10px] text-[#667282]">{selectedTier.protocolName}</p>
              </div>
              <div className="border-t border-[#1f2733] pt-3 space-y-1.5">
                <span className="font-mono text-[10px] text-[#939fae]">DISCOVERED CLUES</span>
                {selectedProg.discoveredClues.length === 0 ? (
                  <p className="text-xs text-[#667282]">Inspect hotspots in the scene to log clues automatically.</p>
                ) : (
                  selectedProg.discoveredClues.map((c, i) => (
                    <p key={i} className="text-xs text-[#eab867]">· {c}</p>
                  ))
                )}
              </div>
              <div className="border-t border-[#1f2733] pt-3 space-y-1.5">
                <span className="font-mono text-[10px] text-[#939fae]">YOUR ATTEMPTS ({selectedProg.attempts.length})</span>
                {selectedProg.attempts.length === 0 ? (
                  <p className="text-xs text-[#667282]">No attempts logged yet.</p>
                ) : (
                  <div className="flex flex-wrap gap-2 font-mono text-xs text-[#cbd5e1]">
                    {selectedProg.attempts.slice(-8).map((a, i) => (
                      <span key={i} className="border border-[#1f2733] bg-[#070a0f] px-2 py-0.5">{a}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="border-t border-[#1f2733] pt-3 space-y-2">
                <span className="font-mono text-[10px] text-[#5ba4a4]">SEAM INTERCEPT NOTE</span>
                {selectedProg.solved && !selectedProg.skipped ? (
                  <div className="space-y-2 border border-[#1f3136] bg-[#070e11] p-3">
                    <div className="font-mono text-[10px] text-[#7fa7ad]">
                      {selectedIntercept.code} · {selectedIntercept.era}
                    </div>
                    <strong className="block text-xs text-[#f0f4f8]">{selectedIntercept.title}</strong>
                    <p className="text-xs leading-relaxed text-[#cbd5e1]">{selectedIntercept.note}</p>
                    <p className="font-mono text-[10px] text-[#667282]">— {selectedIntercept.author}</p>
                    {(selectedProg.bestSolvedDifficulty ?? selectedProg.solvedDifficulty) === 'archivist' ? (
                      <div className="mt-2 border-t border-[#3b2523] pt-2 space-y-1">
                        <span className="font-mono text-[10px] tracking-wider text-[#e07b6b]">
                          [ARCHIVIST CLEARANCE UNSEALED]
                        </span>
                        <p className="text-xs leading-relaxed text-[#f0d4cf]">{selectedIntercept.archivistNote}</p>
                      </div>
                    ) : (
                      <div className="mt-2 border-t border-[#1a262c] pt-2 space-y-2">
                        <p className="font-mono text-[10px] text-[#667282]">
                          <Lock className="mr-1 inline h-3 w-3 align-text-bottom text-[#667282]" />
                          Encrypted addendum sealed. Clear on Archivist protocol to decrypt.
                        </p>
                        {onReplayPuzzle && (
                          <button
                            type="button"
                            onClick={() => onReplayPuzzle(selectedEp.index, 'archivist')}
                            className="inline-flex items-center gap-1.5 border border-[#c75a4a]/70 bg-[#1a0f0d] px-2.5 py-1 font-mono text-[10px] text-[#f0a599] hover:bg-[#c75a4a] hover:text-[#07090d]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Re-run Lock on Archivist
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <p className="text-xs text-[#667282]">
                      <Lock className="mr-1 inline h-3 w-3 align-text-bottom text-[#667282]" />
                      {selectedProg.skipped
                        ? 'Intercept remains sealed on bypassed locks.'
                        : 'Resolve this puzzle unskipped to unseal its Seam Intercept Note.'}
                    </p>
                    {selectedProg.skipped && onReplayPuzzle && (
                      <button
                        type="button"
                        onClick={() => onReplayPuzzle(selectedEp.index)}
                        className="inline-flex items-center gap-1.5 border border-[#d99b43]/70 bg-[#17120a] px-2.5 py-1 font-mono text-[10px] text-[#eab867] hover:bg-[#d99b43] hover:text-[#07090d]"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Re-attempt Bypassed Lock
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <p className="text-sm text-[#667282]">Select an encountered puzzle.</p>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ========================= SIDE MISSIONS PANEL ========================= */
export function SideMissionsPanel({
  state,
  onAdvanceMission,
}: {
  state: GameState;
  onAdvanceMission: (missionId: string, completed: boolean) => void;
}) {
  const [selectedId, setSelectedId] = useState<string>(SIDE_MISSIONS[0].id);
  const [feedback, setFeedback] = useState<string | null>(null);
  const mission = SIDE_MISSIONS.find((m) => m.id === selectedId) ?? SIDE_MISSIONS[0];
  const unlocked = state.highestEpisodeIndex >= mission.unlockEpisodeIndex;
  const completed = state.completedMissions.includes(mission.id);
  const stepIdx = state.missionStepIndex[mission.id] ?? 0;
  const step = mission.steps[stepIdx];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2733] pb-5">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">OPTIONAL INVESTIGATIONS</p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#f0f4f8] sm:text-4xl">
            Threads the main timeline can survive without.
          </h2>
        </div>
        <div className="text-right">
          <strong className="font-mono text-2xl tabular-nums text-[#eab867]">
            {state.completedMissions.length} / {SIDE_MISSIONS.length}
          </strong>
          <span className="block font-mono text-[11px] text-[#939fae]">THREADS RESOLVED</span>
        </div>
      </header>

      <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid min-w-0 gap-3">
          {SIDE_MISSIONS.map((m) => {
            const isOpen = state.highestEpisodeIndex >= m.unlockEpisodeIndex;
            const isDone = state.completedMissions.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectedId(m.id);
                  setFeedback(null);
                }}
                className={`border p-4 text-left transition-colors ${
                  selectedId === m.id ? 'border-[#d99b43] bg-[#14110d]' : 'border-[#1f2733] bg-[#0c1118]'
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] text-[#939fae]">
                  <span>SEASON 0{m.season} · {m.mechanic.toUpperCase()}</span>
                  <span className={isDone ? 'text-[#77c294]' : isOpen ? 'text-[#eab867]' : 'text-[#667282]'}>
                    {isDone ? 'Resolved' : isOpen ? 'Available' : `Unlocks EP ${m.unlockEpisodeIndex + 1}`}
                  </span>
                </div>
                <strong className="mt-1 block text-base text-[#f0f4f8]">{m.title}</strong>
                <p className="mt-1 text-xs text-[#939fae]">{m.teaser}</p>
              </button>
            );
          })}
        </div>

        <aside className="border border-[#232d3b] bg-[#0c1118] p-5 space-y-4">
          <span className="font-mono text-[10px] tracking-widest text-[#d99b43]">OPTIONAL CASE · {mission.mechanic.toUpperCase()}</span>
          <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">{mission.title}</h3>

          {!unlocked ? (
            <p className="text-sm text-[#667282]">
              Reach Episode {mission.unlockEpisodeIndex + 1} to unlock this optional investigation thread.
            </p>
          ) : completed ? (
            <div className="space-y-2 border border-[#2f4a3a] bg-[#0d1712] p-4">
              <p className="font-mono text-xs text-[#77c294]">THREAD RESOLVED</p>
              <p className="text-sm text-[#cbd5e1]">{mission.rewardSummary}</p>
            </div>
          ) : step ? (
            <div className="space-y-3">
              <p className="font-mono text-[10px] text-[#939fae]">
                STEP {stepIdx + 1} OF {mission.steps.length}
              </p>
              <p className="reading-copy-sm text-[#e6eaef]">{step.prompt}</p>
              <div className="space-y-2">
                {step.options.map((opt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      if (opt.correct) {
                        soundEngine.playDiscovery('Lead verified');
                        setFeedback(opt.feedback);
                        const isLast = stepIdx + 1 >= mission.steps.length;
                        onAdvanceMission(mission.id, isLast);
                      } else {
                        soundEngine.playError();
                        setFeedback(opt.feedback);
                      }
                    }}
                    className="block w-full border border-[#253040] bg-[#070a0f] p-3 text-left text-xs text-[#cbd5e1] hover:border-[#d99b43]"
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              {feedback && <p className="border-t border-[#1f2733] pt-2 text-xs text-[#eab867]">{feedback}</p>}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}

/* ========================= SEASONS PANEL ========================= */
export function SeasonsPanel({
  state,
  onSelectEpisode,
  onEnterWithCheckpoint,
}: {
  state: GameState;
  onSelectEpisode: (index: number) => void;
  onEnterWithCheckpoint?: (index: number, useCheckpoint: boolean) => void;
}) {
  const completion = computeSeriesCompletion(state);
  const route = computeRoute(state);
  const currentSeason = EPISODES[state.currentEpisodeIndex].season;
  const [viewSeason, setViewSeason] = useState<1 | 2 | 3>(currentSeason);
  const [mode, setMode] = useState<'grid' | 'flowchart'>('grid');

  const seasonEps = EPISODES.filter((e) => e.season === viewSeason);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2733] pb-5">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">SERIES PROGRESS</p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#f0f4f8] sm:text-4xl">
            Three seasons. One fracture.
          </h2>
        </div>
        <div className="flex items-end gap-4">
          <div className="flex border border-[#253040] bg-[#080c12]">
            <button
              type="button"
              onClick={() => setMode('grid')}
              className={`px-3 py-1.5 font-mono text-[11px] ${
                mode === 'grid' ? 'bg-[#1a140c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              Grid
            </button>
            <button
              type="button"
              onClick={() => setMode('flowchart')}
              className={`inline-flex items-center gap-1.5 border-l border-[#253040] px-3 py-1.5 font-mono text-[11px] ${
                mode === 'flowchart' ? 'bg-[#1a140c] text-[#eab867]' : 'text-[#939fae] hover:text-[#f0f4f8]'
              }`}
            >
              <GitBranch className="h-3.5 w-3.5" />
              Flowchart
            </button>
          </div>
          <div className="text-right">
            <span className="block font-mono text-[11px] text-[#939fae]">COMPLETION</span>
            <strong className="font-mono text-2xl tabular-nums text-[#eab867]">{completion}%</strong>
          </div>
        </div>
      </header>

      <div className="h-1.5 w-full bg-[#141a24]">
        <div className="h-full bg-[#d99b43]" style={{ width: `${completion}%` }} />
      </div>

      {mode === 'flowchart' ? (
        <BranchingFlowchart
          state={state}
          onEnterEpisode={(idx, useCp) => {
            if (onEnterWithCheckpoint) onEnterWithCheckpoint(idx, useCp);
            else onSelectEpisode(idx);
          }}
        />
      ) : (
      <>

      <div className="grid gap-4 md:grid-cols-3">
        {([1, 2, 3] as const).map((s) => {
          const meta = SEASON_META[s];
          const eps = EPISODES.filter((e) => e.season === s);
          const done = eps.filter((e) => state.completedEpisodes.includes(e.id)).length;
          const unlocked = s === 1 || state.highestEpisodeIndex >= (s - 1) * 5;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setViewSeason(s)}
              className={`border p-5 text-left transition-colors ${
                viewSeason === s ? 'border-[#d99b43] bg-[#14110d]' : 'border-[#1f2733] bg-[#0c1118]'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-xs text-[#939fae]">
                <span>SEASON 0{s}</span>
                <span>{done} / 5</span>
              </div>
              <h3 className="mt-1.5 font-display text-2xl font-semibold text-[#f0f4f8]">
                {unlocked || s < 3 ? meta.title : '[REDACTED]'}
              </h3>
              <p className="mt-1 text-xs text-[#939fae]">{unlocked ? meta.summary : 'Complete the prior season to reveal.'}</p>
            </button>
          );
        })}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-2xl text-[#f0f4f8]">
            Season {viewSeason} · {viewSeason === 3 && state.highestEpisodeIndex < 10 ? '[REDACTED]' : SEASON_META[viewSeason].title}
          </h3>
          <span className="font-mono text-xs text-[#d99b43]">{route.id} route</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {seasonEps.map((ep) => {
            const done = state.completedEpisodes.includes(ep.id);
            const reached = ep.index <= state.highestEpisodeIndex;
            const current = ep.index === state.currentEpisodeIndex;
            const redact = viewSeason === 3 && !reached && state.highestEpisodeIndex < 10;
            return (
              <div
                key={ep.id}
                className={`border p-4 flex flex-col justify-between gap-3 ${
                  current
                    ? 'border-[#d99b43] bg-[#17130d]'
                    : done
                    ? 'border-[#2f4538] bg-[#0d1511]'
                    : 'border-[#1f2733] bg-[#0c1118]'
                }`}
              >
                <div>
                  <span className="font-mono text-[10px] text-[#939fae]">
                    {ep.code} · {redact ? '????' : ep.year}
                  </span>
                  <strong className="mt-1 block text-sm text-[#f0f4f8]">
                    {redact ? '[Redacted Transmission]' : ep.title}
                  </strong>
                  <small className="mt-0.5 block text-xs text-[#667282]">
                    {redact ? 'Complete Season 2 to reveal' : ep.puzzle.title}
                  </small>
                </div>
                <button
                  type="button"
                  disabled={!reached}
                  onClick={() => onSelectEpisode(ep.index)}
                  className="w-full border border-[#253040] py-1.5 font-mono text-[10px] text-[#cbd5e1] hover:border-[#d99b43] disabled:opacity-35"
                >
                  {current ? 'Current' : reached ? 'Jump' : 'Locked'}
                </button>
              </div>
            );
          })}
        </div>
      </section>
      </>
      )}
    </div>
  );
}

/* ========================= ACHIEVEMENTS PANEL ========================= */
export { AchievementsPanel } from './AchievementsPanel';

/* ========================= ENDINGS & BRANCHING MAP PANEL ========================= */
export function EndingsPanel({ state }: { state: GameState }) {
  const discoveredCount = state.unlockedEndings.length;
  const currentRoute = computeRoute(state);
  const metrics = computeCompletionMetrics(state);
  const tier = getCycleTierInfo(state);
  const routeKeys = ['OBSERVER', 'TRUTHSEEKER', 'PROTECTOR', 'PARADOXIST', 'ARCHITECT'] as const;
  const maxRouteScore = Math.max(2, ...routeKeys.map((k) => state.routeScores[k] ?? 0));
  const decidedEpisodes = EPISODES.filter((ep) => !!state.episodeDecisions[ep.id]);
  void EVIDENCE_NODES;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-[#1f2733] pb-5">
        <div>
          <p className="font-mono text-xs tracking-[0.18em] text-[#d99b43]">
            ENDING ARCHIVE &amp; BRANCH MAP · CYCLE {tier.roman}
          </p>
          <h2 className="mt-1 font-display text-3xl font-semibold text-[#f0f4f8] sm:text-4xl">
            Every way the signal can end.
          </h2>
          <p className="mt-1 font-mono text-[11px] text-[#939fae]">
            {tier.designation} · {metrics.overallMasteryPct}% archive mastery · {metrics.branchesVisited}/{metrics.totalBranches} timeline forks
          </p>
        </div>
        <strong className="font-mono text-2xl tabular-nums text-[#eab867]">
          {discoveredCount} / {ENDINGS.length}
        </strong>
      </header>

      {/* Completion Mastery Telemetry */}
      <section className="grid grid-cols-2 gap-3 border border-[#1f2733] bg-[#0b1017] p-4 font-mono text-[11px] sm:grid-cols-4">
        <div>
          <span className="block text-[10px] text-[#7c8a9b]">EPISODES</span>
          <strong className="text-sm text-[#f0f4f8]">{metrics.episodesPct}%</strong>
        </div>
        <div>
          <span className="block text-[10px] text-[#7c8a9b]">BRANCHES LIVED</span>
          <strong className="text-sm text-[#eab867]">{metrics.branchesVisited} / {metrics.totalBranches}</strong>
        </div>
        <div>
          <span className="block text-[10px] text-[#7c8a9b]">OBSERVER CLUES</span>
          <strong className="text-sm text-[#70c7c4]">{metrics.observerCluesCount} / {metrics.totalObserverClues}</strong>
        </div>
        <div>
          <span className="block text-[10px] text-[#7c8a9b]">SIDE MISSIONS</span>
          <strong className="text-sm text-[#77c294]">{metrics.missionsCount} / {metrics.totalMissions}</strong>
        </div>
      </section>

      {tier.allEndingsUnlocked && (
        <aside className="border border-[#eab867]/60 bg-[#15110a] p-5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 tracking-[0.18em] text-[#eab867]">
              <Sparkles className="h-3.5 w-3.5" />
              {MASTER_ARCHIVE_CODA.code}
            </span>
            <span className="text-[#70c7c4]">{MASTER_ARCHIVE_CODA.signalState}</span>
          </div>
          <h3 className="font-display text-2xl font-semibold text-[#f8f3e8]">
            {MASTER_ARCHIVE_CODA.title}
          </h3>
          <p className="text-xs leading-relaxed text-[#dfd2b8] sm:text-sm">
            {MASTER_ARCHIVE_CODA.body}
          </p>
        </aside>
      )}

      {/* Route Alignment & Decision Path Map */}
      <section className="grid min-w-0 gap-6 border border-[#232d3b] bg-[#0b1017] p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="min-w-0 space-y-3">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="tracking-widest text-[#d99b43]">ROUTE ALIGNMENT</span>
            <span className="text-[#eab867]">ACTIVE: {currentRoute.id}</span>
          </div>
          <p className="text-xs text-[#939fae]">{currentRoute.hint}</p>
          <div className="space-y-2 pt-1">
            {routeKeys.map((rk) => {
              const score = state.routeScores[rk] ?? 0;
              const isLead = rk === currentRoute.id;
              return (
                <div key={rk} className="space-y-1">
                  <div className="flex justify-between font-mono text-[11px] tabular-nums">
                    <span className={isLead ? 'text-[#eab867] font-semibold' : 'text-[#939fae]'}>{rk}</span>
                    <span className="text-[#cbd5e1]">{score}</span>
                  </div>
                  <div className="h-1.5 w-full bg-[#141c26]">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(score > 0 ? 8 : 0, Math.round((score / maxRouteScore) * 100))}%`,
                        backgroundColor: isLead ? '#eab867' : rk === 'PARADOXIST' ? '#c75a4a' : '#5ba4a4',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          <p className="pt-2 font-mono text-[10px] text-[#667282]">
            THEORIES CONFIRMED: {state.confirmedTheories.length} · Some final transmissions require confirming the origin theory in Case File.
          </p>
        </div>

        <div className="space-y-3 border-t border-[#1f2733] pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="tracking-widest text-[#5ba4a4]">DECISION BRANCH THREAD</span>
            <span className="text-[#939fae] tabular-nums">{decidedEpisodes.length} / {EPISODES.length} LOCKED</span>
          </div>
          {decidedEpisodes.length === 0 ? (
            <p className="py-6 text-xs text-[#667282]">
              No episode decisions locked yet. As you resolve episodes, your branching path across 1920–2019 traces here.
            </p>
          ) : (
            <div className="max-h-56 overflow-y-auto pr-1 space-y-2">
              {decidedEpisodes.map((ep, idx) => {
                const cid = state.episodeDecisions[ep.id];
                const choice = ep.choices.find((c) => c.id === cid);
                if (!choice) return null;
                return (
                  <div key={ep.id} className="flex items-start gap-3 border border-[#1a222d] bg-[#070a0f] px-3 py-2 text-xs">
                    <div className="flex flex-col items-center pt-0.5 font-mono text-[10px] text-[#d99b43] shrink-0">
                      <span>{ep.code}</span>
                      {idx < decidedEpisodes.length - 1 && <span className="text-[#3a485d]">↓</span>}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="truncate text-[#f0f4f8]">{choice.title}</strong>
                        <span className="shrink-0 font-mono text-[10px] text-[#5ba4a4]">{choice.routeLean}</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#939fae]">{choice.consequenceRecord}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {(state.cycleHistory?.length ?? 0) > 0 && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#1f2733] pb-2">
            <h3 className="font-mono text-xs tracking-[0.18em] text-[#eab867]">
              RECORDED TIMELINE CYCLES
            </h3>
            <span className="font-mono text-[10px] text-[#7c8a9b]">
              {state.cycleHistory!.length} ARCHIVED RUN{state.cycleHistory!.length > 1 ? 'S' : ''}
            </span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {state.cycleHistory!.map((entry) => (
              <div
                key={`${entry.cycleNumber}_${entry.endingId}`}
                className="flex items-center justify-between gap-3 border border-[#1a222d] bg-[#0a0e14] px-3.5 py-2.5 font-mono text-[11px]"
              >
                <div className="min-w-0">
                  <strong className="block truncate text-[#f0f4f8]">
                    CYCLE {toRomanCycle(entry.cycleNumber)} · {entry.endingTitle}
                  </strong>
                  <span className="text-[10px] text-[#8ea0b5]">
                    {entry.playerName} · {entry.route} · {entry.casePct}% Case
                  </span>
                </div>
                <span className="shrink-0 text-[10px] text-[#70c7c4]">{entry.completedAt}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {ENDINGS.map((end) => {
          const unlocked = state.unlockedEndings.includes(end.id);
          return (
            <article
              key={end.id}
              className={`border p-5 space-y-2 ${
                unlocked ? 'border-[#d99b43]/55 bg-[#12100c]' : 'border-[#1f2733] bg-[#0b0e14]'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-[#d99b43]">{end.code} · {unlocked ? end.tag : 'LOCKED'}</span>
                <span className="text-[#667282]">{unlocked ? end.routeLabel : '???'}</span>
              </div>
              <h3 className="font-display text-2xl font-semibold text-[#f0f4f8]">
                {unlocked ? end.title : '[Undiscovered Outcome]'}
              </h3>
              <p className="text-xs leading-relaxed text-[#a9b4c2]">
                {unlocked ? end.summary : `Hint: ${end.hint}`}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
