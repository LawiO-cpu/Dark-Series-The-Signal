import type { GameState, YearKey } from '../types/game';
import { EPISODES } from '../data/episodes';
import { ENDINGS } from '../data/world';

export type CinematicReplayCategory =
  | 'introduction'
  | 'encounter'
  | 'radio_resonance'
  | 'temporal_event'
  | 'conclusion'
  | 'ending';

export interface CinematicReplayEntry {
  id: string;
  category: CinematicReplayCategory;
  episodeId: string;
  episodeCode: string;
  year: YearKey;
  title: string;
  subtitle: string;
  locationLabel: string;
  artTheme: string;
  frequencyCode: string;
  /** Isolated playback beats — strictly read-only copy of canonical moments */
  beats: { speaker: string; text: string; caption?: string }[];
  endingId?: string;
}

export interface IsolatedReplaySession {
  entryId: string;
  category: CinematicReplayCategory;
  beatIndex: number;
  isolated: true;
  /** Guard ensuring replay sessions never mutate active save state */
  readOnlySnapshotHash: string;
}

export const REPLAY_CATEGORY_META: Record<
  CinematicReplayCategory,
  { label: string; shortLabel: string }
> = {
  introduction: { label: 'Introductions', shortLabel: 'Intros' },
  encounter: { label: 'Character Encounters', shortLabel: 'Encounters' },
  radio_resonance: { label: 'Radio Resonance', shortLabel: 'Radio' },
  temporal_event: { label: 'Temporal Events', shortLabel: 'Temporal' },
  conclusion: { label: 'Episode Conclusions', shortLabel: 'Conclusions' },
  ending: { label: 'Endings', shortLabel: 'Endings' },
};

function computeReadOnlyHash(state: GameState): string {
  return [
    state.currentEpisodeIndex,
    state.completedEpisodes.length,
    state.discoveredEvidence.length,
    state.unlockedAchievements.length,
    state.unlockedEndings.length,
    state.stats.trust,
    state.stats.fear,
    state.stats.evidence,
    state.stats.paradox,
  ].join(':');
}

/**
 * Collect strictly unlocked cinematic moments from the player's actual save state.
 * Never exposes locked episodes, future twists, or unearned endings.
 */
export function collectUnlockedCinematicReplays(
  state: GameState
): CinematicReplayEntry[] {
  const entries: CinematicReplayEntry[] = [];
  const reachedIds = new Set(
    EPISODES.filter((ep) => ep.index <= state.highestEpisodeIndex).map((ep) => ep.id)
  );

  for (const ep of EPISODES) {
    if (!reachedIds.has(ep.id)) continue;
    const isCompleted = state.completedEpisodes.includes(ep.id);
    const introSeen =
      ep.index < state.highestEpisodeIndex ||
      isCompleted ||
      Boolean(state.exploration?.openingSeenByEpisode?.[ep.id]) ||
      (state.inspectedHotspots?.[ep.id]?.length ?? 0) > 0;

    if (introSeen) {
      entries.push({
        id: `intro_${ep.id}`,
        category: 'introduction',
        episodeId: ep.id,
        episodeCode: ep.code,
        year: ep.year,
        title: ep.title,
        subtitle: `${ep.timeLabel} · ${ep.locationLabel}`,
        locationLabel: ep.locationLabel,
        artTheme: ep.artTheme,
        frequencyCode: ep.frequencyCode,
        beats: [
          {
            speaker: ep.locationLabel,
            text: ep.sceneText,
            caption: `${ep.code} · ${ep.environmentTitle}`,
          },
          {
            speaker: 'Signal Echo',
            text: ep.echoText,
            caption: ep.echoTitle,
          },
        ],
      });
    }

    // Character Encounters: only if player finished dialogue or recorded a transcript
    const transcript = state.dialogueTranscripts?.[ep.id] ?? [];
    if (state.dialogueDone?.[ep.id] || transcript.length > 0) {
      const node = ep.dialogue?.[0];
      const beats =
        transcript.length > 0
          ? transcript.slice(0, 6).map((item) => ({
              speaker: item.speaker,
              text: item.reply || item.text,
              caption: item.choiceLabel ? `Investigator asked: "${item.choiceLabel}"` : undefined,
            }))
          : node
          ? [{ speaker: node.speaker, text: node.text, caption: node.context }]
          : [];

      if (beats.length > 0) {
        entries.push({
          id: `enc_${ep.id}`,
          category: 'encounter',
          episodeId: ep.id,
          episodeCode: ep.code,
          year: ep.year,
          title: node ? `${node.speaker} — ${ep.code}` : `${ep.code} Encounter`,
          subtitle: node ? node.role : ep.locationLabel,
          locationLabel: ep.locationLabel,
          artTheme: ep.artTheme,
          frequencyCode: ep.frequencyCode,
          beats,
        });
      }
    }

    // Radio Resonance Sequences: unlocked if player tuned/solved radio or logged cassette
    const hasTuned =
      (state.tunedFrequencies ?? []).some((f) => f.includes('86.6') || f.includes(ep.id)) ||
      (ep.puzzle?.id ? Boolean(state.puzzleState?.[ep.puzzle.id]?.solved) : false);
    if (hasTuned && (ep.puzzle?.type === 'radio' || ep.index === 0 || ep.echoText)) {
      entries.push({
        id: `radio_${ep.id}`,
        category: 'radio_resonance',
        episodeId: ep.id,
        episodeCode: ep.code,
        year: ep.year,
        title: `${ep.frequencyCode} Carrier — ${ep.title}`,
        subtitle: ep.echoTitle,
        locationLabel: ep.locationLabel,
        artTheme: ep.artTheme,
        frequencyCode: ep.frequencyCode,
        beats: [
          {
            speaker: `Carrier ${ep.frequencyCode}`,
            text: ep.echoText,
            caption: `Logged resonance at ${ep.locationLabel} (${ep.year})`,
          },
          ...(ep.cassette?.transcript?.length
            ? ep.cassette.transcript.slice(0, 3).map((line, i) => ({
                speaker: ep.cassette?.title || 'Field Tape',
                text: line,
                caption: `Tape excerpt ${i + 1}`,
              }))
            : []),
        ],
      });
    }

    // Temporal Events: unlocked via psychological anomaly journal or episode completion in seam chapters
    const epAnomalies = Object.values(state.psychological?.anomalyJournal ?? {}).filter(
      (a) => a.episodeCode === ep.code
    );
    if (epAnomalies.length > 0 || (isCompleted && ep.season >= 2)) {
      const firstAnom = epAnomalies[0];
      entries.push({
        id: `temp_${ep.id}`,
        category: 'temporal_event',
        episodeId: ep.id,
        episodeCode: ep.code,
        year: ep.year,
        title: firstAnom ? firstAnom.title : `Seam Shift — ${ep.title}`,
        subtitle: `${ep.year} · ${ep.locationLabel}`,
        locationLabel: ep.locationLabel,
        artTheme: ep.artTheme,
        frequencyCode: ep.frequencyCode,
        beats: firstAnom
          ? [
              {
                speaker: firstAnom.title,
                text: firstAnom.observation,
                caption: `${firstAnom.classification} · ${firstAnom.year}`,
              },
            ]
          : [
              {
                speaker: ep.environmentTitle,
                text: ep.environmentText,
                caption: `${ep.code} temporal condition`,
              },
              {
                speaker: ep.echoTitle,
                text: ep.echoText,
              },
            ],
      });
    }

    // Episode Conclusions: only if decision recorded and episode completed
    const chosenId = state.episodeDecisions?.[ep.id];
    const choice = ep.choices.find((c) => c.id === chosenId);
    if (isCompleted && choice) {
      entries.push({
        id: `conc_${ep.id}`,
        category: 'conclusion',
        episodeId: ep.id,
        episodeCode: ep.code,
        year: ep.year,
        title: choice.outcomeTitle,
        subtitle: `${ep.code} · Decision outcome`,
        locationLabel: ep.locationLabel,
        artTheme: ep.artTheme,
        frequencyCode: ep.frequencyCode,
        beats: [
          {
            speaker: `Decision: ${choice.title}`,
            text: choice.outcomeText,
            caption: `${choice.routeLean} alignment · ${ep.code}`,
          },
        ],
      });
    }
  }

  // Canonical Endings: strictly unlocked ones only
  for (const endId of state.unlockedEndings ?? []) {
    const end = ENDINGS.find((e) => e.id === endId);
    if (!end) continue;
    entries.push({
      id: `end_${end.id}`,
      category: 'ending',
      episodeId: 's3e5',
      episodeCode: 'S3 E5',
      year: 2019,
      title: end.title,
      subtitle: `${end.code} · ${end.tag}`,
      locationLabel: 'Origin Chamber',
      artTheme: 'origin_chamber',
      frequencyCode: '86.6 FM',
      endingId: end.id,
      beats: [
        {
          speaker: end.signalState,
          text: end.summary,
          caption: `${end.code} · ${end.routeLabel}`,
        },
        {
          speaker: 'Epilogue',
          text: end.epilogue,
        },
      ],
    });
  }

  return entries;
}

export function createIsolatedReplaySession(
  entry: CinematicReplayEntry,
  state: GameState
): IsolatedReplaySession {
  return {
    entryId: entry.id,
    category: entry.category,
    beatIndex: 0,
    isolated: true,
    readOnlySnapshotHash: computeReadOnlyHash(state),
  };
}

export function verifyReplayIsolationUnchanged(
  session: IsolatedReplaySession,
  state: GameState
): boolean {
  return session.isolated === true && session.readOnlySnapshotHash === computeReadOnlyHash(state);
}
