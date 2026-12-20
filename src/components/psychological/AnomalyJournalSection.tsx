import { useMemo, useState } from 'react';
import {
  ANOMALY_CLASSIFICATION_LABELS,
  ANOMALY_REGISTRY,
  ANOMALY_STATUS_LABELS,
  MOTIF_REGISTRY,
  OBSERVER_EFFECT_STEPS,
  PSYCH_SEQUENCES,
  SEASON_ESCALATION_META,
  TENSION_LEVEL_META,
  TIMELINE_PSYCH_IDENTITY,
  UNRELIABLE_RECORDS,
  type PsychSequenceDef,
} from '../../data/psychologicalData';
import { EPISODES } from '../../data/episodes';
import { EVIDENCE_NODES, PEOPLE } from '../../data/world';
import {
  canUnlockObserverSynthesis,
  computePsychologicalTension,
  getCharacterReactionToAnomaly,
  getMotifProgressionStage,
  getPsychologicalState,
} from '../../logic/atmosphereDirector';
import type {
  AccessibilitySettings,
  AnomalyClassification,
  AnomalyInvestigationStatus,
  GameState,
} from '../../types/game';
import {
  AlertTriangle,
  Check,
  Eye,
  Lock,
  MessageSquare,
  Pin,
  Play,
  Sparkles,
  Terminal,
} from 'lucide-react';

type SubTab = 'log' | 'observer' | 'motifs' | 'conflicts' | 'dreams';

interface AnomalyJournalSectionProps {
  state: GameState;
  settings?: Partial<AccessibilitySettings>;
  onUpdateStatus?: (anomalyId: string, status: AnomalyInvestigationStatus) => void;
  onUpdateNote?: (anomalyId: string, note: string) => void;
  onPinEvidence?: (evidenceId: string) => void;
  onUnlockObserverSynthesis?: () => void;
  onReplaySequence?: (seq: PsychSequenceDef) => void;
  onOpenSignalOs?: () => void;
}

const STATUS_ORDER: AnomalyInvestigationStatus[] = [
  'observed',
  'unverified',
  'investigating',
  'connected',
  'explained',
];

export function AnomalyJournalSection({
  state,
  settings,
  onUpdateStatus,
  onUpdateNote,
  onPinEvidence,
  onUnlockObserverSynthesis,
  onReplaySequence,
  onOpenSignalOs,
}: AnomalyJournalSectionProps) {
  const [subTab, setSubTab] = useState<SubTab>('log');
  const [classFilter, setClassFilter] = useState<AnomalyClassification | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<AnomalyInvestigationStatus | 'all'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const psych = useMemo(() => getPsychologicalState(state), [state]);
  const episode = EPISODES[state.currentEpisodeIndex] ?? EPISODES[0];
  const tension = useMemo(
    () => computePsychologicalTension(state, episode, 0, settings),
    [episode, settings, state]
  );
  const tensionMeta = TENSION_LEVEL_META[tension.level];
  const seasonMeta =
    SEASON_ESCALATION_META[
      (episode.season === 1 || episode.season === 2 || episode.season === 3
        ? episode.season
        : 1) as 1 | 2 | 3
    ];
  const eraIdentity = TIMELINE_PSYCH_IDENTITY[episode.year];

  const journalEntries = useMemo(() => {
    return Object.values(psych.anomalyJournal)
      .filter((r) => (classFilter === 'all' ? true : r.classification === classFilter))
      .filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))
      .sort((a, b) => b.occurrences - a.occurrences || a.title.localeCompare(b.title));
  }, [classFilter, psych.anomalyJournal, statusFilter]);

  const totalLogged = Object.keys(psych.anomalyJournal).length;
  const observerCount = psych.observerCluesFound.length;
  const synthesisReady = canUnlockObserverSynthesis(psych);

  const visibleConflicts = useMemo(
    () =>
      UNRELIABLE_RECORDS.filter(
        (u) =>
          state.currentEpisodeIndex >= u.minEpisodeIndex ||
          (u.requiredEvidenceId && state.discoveredEvidence.includes(u.requiredEvidenceId))
      ),
    [state.currentEpisodeIndex, state.discoveredEvidence]
  );

  const totalVisits = Object.values(psych.locationMemory).reduce((a, b) => a + b.visits, 0);

  return (
    <div className="space-y-5">
      {/* Compact Atmosphere & Pacing Strip */}
      <div className="grid gap-3 border border-[#1f2733] bg-[#0b1017] p-4 sm:grid-cols-3">
        <div>
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#8d9cb0]">
            CURRENT TENSION
          </p>
          <p
            className="mt-0.5 font-mono text-sm font-bold tracking-wider"
            style={{ color: tensionMeta.accentHex }}
          >
            {tensionMeta.shortLabel}
          </p>
          <p className="mt-0.5 text-[11px] text-[#9fb0c2]">{tensionMeta.summary}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#8d9cb0]">
            SEASON ESCALATION
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#f0f4f8]">{seasonMeta.title}</p>
          <p className="mt-0.5 text-[11px] text-[#9fb0c2]">{seasonMeta.subtitle}</p>
        </div>
        <div>
          <p className="font-mono text-[10px] tracking-[0.18em] text-[#8d9cb0]">
            TIMELINE SIGNATURE
          </p>
          <p className="mt-0.5 text-xs font-semibold text-[#eab867]">{eraIdentity.eraTitle}</p>
          <p className="mt-0.5 text-[11px] text-[#9fb0c2]">
            {totalVisits} logged visits · {psych.seenEchoIds.length} temporal echoes seen
          </p>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#1f2733] pb-3">
        {(
          [
            ['log', `Anomaly Log (${totalLogged})`],
            ['observer', `The Observer Effect (${observerCount}/${OBSERVER_EFFECT_STEPS.length})`],
            ['motifs', `Recurring Motifs (${MOTIF_REGISTRY.length})`],
            ['conflicts', `Conflicting Records (${visibleConflicts.length})`],
            ['dreams', `Temporal Dreams (${psych.seenSequenceIds.length}/${PSYCH_SEQUENCES.length})`],
          ] as [SubTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`border px-3 py-1.5 font-mono text-[11px] tracking-wider transition ${
              subTab === id
                ? 'border-[#eab867] bg-[#eab867]/15 text-[#f4e4c1]'
                : 'border-[#1f2733] bg-[#0c1118] text-[#9aa8b8] hover:border-[#364457] hover:text-[#e2e8f0]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ========================= 1. ANOMALY LOG ========================= */}
      {subTab === 'log' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value as AnomalyClassification | 'all')}
                aria-label="Filter anomalies by classification"
                className="border border-[#243040] bg-[#0c1118] px-2.5 py-1.5 font-mono text-[11px] text-[#dbe5f0]"
              >
                <option value="all">All Classifications</option>
                {(Object.keys(ANOMALY_CLASSIFICATION_LABELS) as AnomalyClassification[]).map((k) => (
                  <option key={k} value={k}>
                    {ANOMALY_CLASSIFICATION_LABELS[k]}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as AnomalyInvestigationStatus | 'all')}
                aria-label="Filter anomalies by investigation status"
                className="border border-[#243040] bg-[#0c1118] px-2.5 py-1.5 font-mono text-[11px] text-[#dbe5f0]"
              >
                <option value="all">All Statuses</option>
                {STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {ANOMALY_STATUS_LABELS[st].label}
                  </option>
                ))}
              </select>
            </div>

            {onOpenSignalOs && (
              <button
                type="button"
                onClick={onOpenSignalOs}
                className="inline-flex items-center gap-1.5 border border-[#2a3848] bg-[#0c121a] px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-[#6bc2be] transition hover:border-[#6bc2be]"
              >
                <Terminal className="h-3 w-3" />
                CROSS-CHECK IN SIGNAL_OS
              </button>
            )}
          </div>

          {journalEntries.length === 0 ? (
            <div className="border border-[#1f2733] bg-[#0c1118] p-6 text-center">
              <Eye className="mx-auto h-6 w-6 text-[#607082]" />
              <p className="mt-2 text-sm font-medium text-[#d2dce6]">
                No anomalies recorded for this filter yet.
              </p>
              <p className="mt-1 text-xs text-[#7f90a3]">
                Meaningful environmental disturbances encountered during exploration—or logged inside SignalOS 2.0—appear here once observed, photographed, or recorded. Decorative ambience never clutters this log.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {journalEntries.map((rec) => {
                const def = ANOMALY_REGISTRY.find((a) => a.id === rec.anomalyId);
                const stMeta = ANOMALY_STATUS_LABELS[rec.status];
                const isExpanded = expandedId === rec.anomalyId;
                const evNode = rec.linkedEvidenceId
                  ? EVIDENCE_NODES.find((e) => e.id === rec.linkedEvidenceId)
                  : null;
                const evDiscovered = Boolean(
                  evNode && state.discoveredEvidence.includes(evNode.id)
                );
                const evPinned = Boolean(evNode && state.pinnedEvidence.includes(evNode.id));
                const canShowExplanation =
                  Boolean(def?.explanationHint) &&
                  (!def?.unexplainedInitially ||
                    episode.season >= 3 ||
                    rec.status === 'connected' ||
                    rec.status === 'explained' ||
                    rec.actionsTaken.length >= 2);

                return (
                  <article
                    key={rec.anomalyId}
                    className="border border-[#1f2936] bg-[#0b1017] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-wider">
                          <span className="text-[#eab867]">
                            {rec.episodeCode} · {rec.year}
                          </span>
                          <span className="text-[#6bc2be]">
                            {ANOMALY_CLASSIFICATION_LABELS[rec.classification].toUpperCase()}
                          </span>
                          {rec.isObserverEffect && (
                            <span className="border border-[#e38d66]/60 bg-[#24130d] px-1.5 py-0.5 text-[#e38d66]">
                              OBSERVER EFFECT
                            </span>
                          )}
                          <span className="text-[#7c8da0]">×{rec.occurrences}</span>
                        </div>
                        <h4 className="mt-1 text-sm font-semibold text-[#f1f5f9]">
                          {rec.title}
                        </h4>
                        <p className="text-[11px] text-[#8d9cb0]">{rec.locationLabel}</p>
                      </div>

                      <div className="flex items-center gap-2">
                        {onUpdateStatus ? (
                          <select
                            value={rec.status}
                            onChange={(e) =>
                              onUpdateStatus(
                                rec.anomalyId,
                                e.target.value as AnomalyInvestigationStatus
                              )
                            }
                            aria-label={`Status for ${rec.title}`}
                            className="border border-[#263344] bg-[#080c12] px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider"
                            style={{ color: stMeta.colorHex }}
                          >
                            {STATUS_ORDER.map((s) => (
                              <option key={s} value={s}>
                                {ANOMALY_STATUS_LABELS[s].label}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span
                            className="border border-[#263344] px-2 py-0.5 font-mono text-[10px] uppercase"
                            style={{ color: stMeta.colorHex }}
                          >
                            {stMeta.label}
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : rec.anomalyId)}
                          className="border border-[#243040] px-2 py-1 font-mono text-[10px] text-[#b4c2d1] hover:border-[#eab867] hover:text-[#eab867]"
                        >
                          {isExpanded ? 'HIDE' : 'DETAILS'}
                        </button>
                      </div>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-[#cbd5e1]">
                      {rec.observation}
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      {rec.actionsTaken.map((act) => (
                        <span
                          key={act}
                          className="inline-flex items-center gap-1 border border-[#233244] bg-[#080c12] px-2 py-0.5 text-[#8ad9a7]"
                        >
                          <Check className="h-2.5 w-2.5" />
                          {act.replace('_', ' ').toUpperCase()}
                        </span>
                      ))}
                      {evNode && evDiscovered && onPinEvidence && (
                        <button
                          type="button"
                          onClick={() => onPinEvidence(evNode.id)}
                          className={`inline-flex items-center gap-1 border px-2 py-0.5 transition ${
                            evPinned
                              ? 'border-[#eab867] bg-[#eab867]/15 text-[#eab867]'
                              : 'border-[#2a3848] text-[#cbd5e1] hover:border-[#eab867]'
                          }`}
                        >
                          <Pin className="h-2.5 w-2.5" />
                          {evPinned ? `PINNED: ${evNode.title}` : `PIN: ${evNode.title}`}
                        </button>
                      )}
                    </div>

                    {isExpanded && (
                      <div className="mt-3 space-y-3 border-t border-[#1c2532] pt-3">
                        {/* Possible Explanation (spoiler-conscious!) */}
                        <div className="bg-[#080c12] p-3">
                          <p className="font-mono text-[10px] tracking-[0.16em] text-[#8d9cb0]">
                            POSSIBLE EXPLANATION
                          </p>
                          {canShowExplanation && def ? (
                            <p className="mt-1 text-xs leading-relaxed text-[#b9c7d6]">
                              {def.explanationHint}
                            </p>
                          ) : (
                            <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-[#738396]">
                              <Lock className="h-3 w-3" />
                              Unexplained for now. Perform another observation action (photograph, record, ask a character) or advance to Season 3 to synthesize.
                            </p>
                          )}
                        </div>

                        {/* Character Reactions */}
                        {rec.relatedPeople.length > 0 && def && (
                          <div className="space-y-1.5">
                            <p className="font-mono text-[10px] tracking-[0.16em] text-[#6bc2be]">
                              RELATED WITNESS PERSPECTIVES
                            </p>
                            {rec.relatedPeople.map((pid) => {
                              const pName = PEOPLE.find((p) => p.id === pid)?.name ?? pid;
                              const rx = getCharacterReactionToAnomaly(pid, rec.anomalyId, rec.year);
                              if (!rx) return null;
                              const asked = (psych.askedCharactersAbout[rec.anomalyId] ?? []).includes(pid);
                              return (
                                <div
                                  key={pid}
                                  className="border-l-2 border-[#2a3c4d] bg-[#080c12] px-3 py-2 text-xs"
                                >
                                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold text-[#eab867]">
                                    <MessageSquare className="h-3 w-3" />
                                    {pName.toUpperCase()}
                                    {rx.skeptical && ' · SKEPTICAL'}
                                    {asked && ' · QUESTIONED'}
                                  </span>
                                  <p className="mt-0.5 text-[#c7d3df]">{rx.quote}</p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Editable Player Hypothesis Note */}
                        {onUpdateNote && (
                          <div>
                            <label
                              htmlFor={`note-${rec.anomalyId}`}
                              className="block font-mono text-[10px] tracking-[0.16em] text-[#8d9cb0]"
                            >
                              INVESTIGATOR NOTE (HYPOTHESIS)
                            </label>
                            <textarea
                              id={`note-${rec.anomalyId}`}
                              rows={2}
                              value={rec.playerNote}
                              onChange={(e) => onUpdateNote(rec.anomalyId, e.target.value)}
                              placeholder="Write your own hypothesis—kept separate from confirmed evidence..."
                              className="mt-1 w-full border border-[#243040] bg-[#070b10] p-2 text-xs text-[#e2e8f0] outline-none focus:border-[#eab867]"
                            />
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

      {/* ========================= 2. THE OBSERVER EFFECT ========================= */}
      {subTab === 'observer' && (
        <div className="space-y-4">
          <div className="border border-[#e38d66]/45 bg-[#130d0b] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#e38d66]">
                  OPTIONAL RECURRING MYSTERY
                </p>
                <h3 className="mt-0.5 font-display text-xl font-semibold text-[#f5ebe6]">
                  The Observer Effect
                </h3>
                <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[#cbb9b2]">
                  Disjointed clues suggest someone has been quietly tracking your investigation across multiple timelines—never striking, only logging timing changes. Completely optional and spoiler-conscious.
                </p>
              </div>
              <div className="text-right">
                <strong className="font-mono text-2xl tabular-nums text-[#e38d66]">
                  {observerCount} / {OBSERVER_EFFECT_STEPS.length}
                </strong>
                <span className="block font-mono text-[10px] text-[#a89288]">THREADS FOUND</span>
              </div>
            </div>

            {synthesisReady && onUnlockObserverSynthesis && (
              <button
                type="button"
                onClick={onUnlockObserverSynthesis}
                className="mt-3 inline-flex items-center gap-2 border border-[#e38d66] bg-[#e38d66]/20 px-4 py-2 font-mono text-xs font-semibold tracking-[0.14em] text-[#f7dfd4] transition hover:bg-[#e38d66]/30"
              >
                <Sparkles className="h-3.5 w-3.5" />
                SYNTHESIZE FINAL OBSERVER REVELATION
              </button>
            )}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {OBSERVER_EFFECT_STEPS.map((step) => {
              const found = psych.observerCluesFound.includes(step.id);
              return (
                <div
                  key={step.id}
                  className={`border p-3.5 ${
                    found
                      ? 'border-[#e38d66]/55 bg-[#110c0a]'
                      : 'border-[#1d2531] bg-[#0a0f15]'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className={found ? 'text-[#e38d66]' : 'text-[#6c7c8e]'}>
                      STEP 0{step.stepNumber} · {step.sourceLabel.toUpperCase()}
                    </span>
                    <span className={found ? 'text-[#8ad9a7]' : 'text-[#6c7c8e]'}>
                      {found ? 'DOCUMENTED' : 'UNDISCOVERED'}
                    </span>
                  </div>
                  <h4 className="mt-1 text-sm font-semibold text-[#f1f5f9]">
                    {found ? step.title : `Thread 0${step.stepNumber} — Unconfirmed`}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#b2c0ce]">
                    {found ? step.summary : step.hint}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ========================= 3. RECURRING MOTIFS ========================= */}
      {subTab === 'motifs' && (
        <div className="grid gap-3 md:grid-cols-2">
          {MOTIF_REGISTRY.map((motif) => {
            const stage = getMotifProgressionStage(motif, state);
            return (
              <div
                key={motif.id}
                className="border border-[#1f2936] bg-[#0b1017] p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-9 min-w-[36px] items-center justify-center border border-[#2d3b4d] bg-[#080c12] px-1.5 font-mono text-xs font-bold text-[#eab867]">
                      {motif.glyph}
                    </span>
                    <div>
                      <h4 className="text-sm font-semibold text-[#f0f4f8]">{motif.name}</h4>
                      <p className="font-mono text-[10px] tracking-wider text-[#6bc2be]">
                        {stage === 0
                          ? 'NOT YET ENCOUNTERED'
                          : stage === 1
                            ? 'STAGE 1 · COINCIDENCE'
                            : stage === 2
                              ? 'STAGE 2 · RECURRING PATTERN'
                              : 'STAGE 3 · CONNECTED MEANING'}
                      </p>
                    </div>
                  </div>
                </div>
                <div className="mt-3 space-y-1.5 text-xs leading-relaxed">
                  {stage === 0 ? (
                    <p className="text-[#69798b]">
                      Continue investigating scenes, documents, and anomalies to register this motif.
                    </p>
                  ) : (
                    <>
                      <p className="text-[#aebccf]">
                        <strong className="font-mono text-[10px] text-[#8d9cb0]">EARLY: </strong>
                        {motif.stage1Coincidence}
                      </p>
                      {stage >= 2 && (
                        <p className="text-[#c9d6e3]">
                          <strong className="font-mono text-[10px] text-[#6bc2be]">PATTERN: </strong>
                          {motif.stage2Pattern}
                        </p>
                      )}
                      {stage >= 3 && (
                        <p className="border-l-2 border-[#eab867]/60 pl-2 text-[#f0e3c7]">
                          <strong className="font-mono text-[10px] text-[#eab867]">SYNTHESIS: </strong>
                          {motif.stage3Revelation}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ========================= 4. CONFLICTING RECORDS ========================= */}
      {subTab === 'conflicts' && (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 border border-[#243242] bg-[#0a1017] p-3 text-xs text-[#a9b8c8]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#eab867]" />
            <span>
              Confirmed evidence is <strong className="text-[#f1f5f9]">never silently altered</strong>. Discrepancies below track genuine conflicts between unverified observations, witness accounts, and physical records.
            </span>
          </div>
          {visibleConflicts.map((rec) => {
            const catLabel =
              rec.category === 'established_contradiction'
                ? 'ESTABLISHED CONTRADICTION'
                : rec.category === 'witness_disagreement'
                  ? 'WITNESS DISAGREEMENT'
                  : rec.category === 'suspected_anomaly'
                    ? 'SUSPECTED TEMPORAL ANOMALY'
                    : 'UNVERIFIED OBSERVATION';
            return (
              <article
                key={rec.id}
                className="border border-[#1f2936] bg-[#0b1017] p-4"
              >
                <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#e38d66]">
                  {catLabel}
                </p>
                <h4 className="mt-0.5 text-sm font-semibold text-[#f1f5f9]">{rec.title}</h4>
                <div className="mt-2.5 grid gap-2.5 sm:grid-cols-2">
                  <div className="border border-[#1f2c3a] bg-[#080c12] p-2.5">
                    <p className="font-mono text-[10px] text-[#eab867]">{rec.sourceA}</p>
                    <p className="mt-1 text-xs text-[#cbd5e1]">{rec.claimA}</p>
                  </div>
                  <div className="border border-[#1f2c3a] bg-[#080c12] p-2.5">
                    <p className="font-mono text-[10px] text-[#6bc2be]">{rec.sourceB}</p>
                    <p className="mt-1 text-xs text-[#cbd5e1]">{rec.claimB}</p>
                  </div>
                </div>
                <p className="mt-2.5 border-l-2 border-[#8ad9a7]/60 pl-2.5 text-[11px] text-[#b4dfC5]">
                  {rec.confirmedAnchor}
                </p>
                <p className="mt-1 text-[11px] text-[#8d9cb0]">{rec.statusNote}</p>
              </article>
            );
          })}
        </div>
      )}

      {/* ========================= 5. TEMPORAL DREAMS ========================= */}
      {subTab === 'dreams' && (
        <div className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            {PSYCH_SEQUENCES.map((seq) => {
              const seen = psych.seenSequenceIds.includes(seq.id);
              const completed = Boolean(psych.dreamCompletedIds?.includes(seq.id));
              const restored = Boolean(psych.dreamRestoredIds?.includes(seq.id));
              const fragCount = psych.dreamFragments?.[seq.id]?.length ?? 0;
              const unlocked = state.currentEpisodeIndex >= seq.unlockEpisodeIndex || seen;
              const ep = EPISODES[seq.unlockEpisodeIndex];
              return (
                <div
                  key={seq.id}
                  className="flex flex-col justify-between border border-[#1f2936] bg-[#0b1017] p-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.16em]">
                      <span className="text-[#6bc2be]">
                        SEASON {seq.season} · {ep?.code ?? `EP ${seq.unlockEpisodeIndex + 1}`} ·{' '}
                        {completed ? 'COMPLETED' : seen ? 'EXPERIENCED' : unlocked ? 'AVAILABLE' : 'LOCKED'}
                      </span>
                      <span className="border border-[#2b3949] px-1.5 py-0.5 text-[9px] text-[#9fb0c2]">
                        SYMBOLIC
                      </span>
                    </div>
                    <h4 className="mt-1 text-sm font-semibold text-[#f1f5f9]">{seq.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-[#a9b8c8]">
                      {unlocked
                        ? seq.subtitle
                        : `Unlocks upon reaching ${ep?.code ?? 'a later episode'}.`}
                    </p>
                    {unlocked && (fragCount > 0 || restored) && (
                      <p className="mt-2 font-mono text-[10px] text-[#eab867]">
                        {fragCount}/3 fragments gathered{restored ? ' · Room aligned' : ''}
                      </p>
                    )}
                  </div>
                  {unlocked && onReplaySequence && (
                    <button
                      type="button"
                      onClick={() => onReplaySequence(seq)}
                      className="mt-3 inline-flex w-fit items-center gap-1.5 border border-[#eab867]/65 bg-[#eab867]/12 px-3 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-[#f3e1bc] transition hover:bg-[#eab867]/22"
                    >
                      <Play className="h-3 w-3" />
                      {seen ? 'RE-ENTER 3D DREAM' : 'ENTER 3D DREAM'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Dream Journal (strictly separates symbolic dream impressions from canonical facts) */}
          <div className="border border-[#1f2936] bg-[#0a0f16] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c2633] pb-2.5">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#eab867]">
                  DREAM JOURNAL · NON-CANONICAL IMPRESSIONS
                </p>
                <p className="mt-0.5 text-[11px] text-[#8d9cb0]">
                  Tracks fragments, echoes, symbols, and waking choices separately from verified Case File evidence.
                </p>
              </div>
              <span className="font-mono text-[10px] text-[#6bc2be]">
                {psych.dreamJournal?.length ?? 0} ENTRIES
              </span>
            </div>

            {!psych.dreamJournal || psych.dreamJournal.length === 0 ? (
              <p className="mt-3 text-xs text-[#7c8da0]">
                Enter an unlocked Temporal Dream to explore fractured spaces, collect memories, and record symbolic impressions.
              </p>
            ) : (
              <div className="mt-3 grid gap-2.5 md:grid-cols-2">
                {psych.dreamJournal.map((rec) => (
                  <article
                    key={rec.id}
                    className="border border-[#1f2c3a] bg-[#070b11] p-3"
                  >
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px] tracking-wider">
                      <span className="border border-[#334155] px-1.5 py-0.5 text-[#9fb0c2]">
                        SYMBOLIC
                      </span>
                      <span className="text-[#eab867]">
                        {rec.episodeCode} · {rec.yearTag}
                      </span>
                      <span className="text-[#6bc2be]">
                        {rec.kind.replace('_', ' ').toUpperCase()}
                      </span>
                    </div>
                    <h5 className="mt-1 text-xs font-semibold text-[#eef3f8]">{rec.title}</h5>
                    <p className="mt-1 text-[11px] leading-relaxed text-[#b2c1d0]">{rec.summary}</p>
                    {rec.canonicalLinkLabel && (
                      <p className="mt-1.5 inline-flex items-center gap-1 border border-[#6bc2be]/40 bg-[#091c1f] px-1.5 py-0.5 font-mono text-[9px] text-[#82ded7]">
                        CANONICAL LINK: {rec.canonicalLinkLabel}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
