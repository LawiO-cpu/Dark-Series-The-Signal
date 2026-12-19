import type {
  ArcadeGameId,
  EpisodeDef,
  FieldPhotoEntry,
  GameState,
  RouteId,
  YearKey,
} from '../types/game';
import { EPISODES } from '../data/episodes';
import { ACHIEVEMENTS, ENDINGS, EVIDENCE_NODES, SEASON_META } from '../data/world';
import { getCycleTierInfo } from '../data/secondCycleData';
import { computeCaseResolution, computeRoute } from '../state/gameReducer';

export type ShareCardTemplateId =
  | 'episode'
  | 'season'
  | 'profile'
  | 'ending'
  | 'achievement'
  | 'second_cycle'
  | 'arcade'
  | 'evidence'
  | 'photo_mode'
  | 'dossier';

export type ShareFormatId =
  | 'square_1080'
  | 'portrait_1080x1350'
  | 'story_1080x1920'
  | 'landscape_1200x675'
  | 'og_1200x630'
  | 'wallpaper_1920x1080'
  | 'wallpaper_3840x2160';

/** Backwards-compatible alias for legacy callers */
export type ShareCardAspect = '16:9' | '1:1' | '9:16' | ShareFormatId;

export type ShareColorGradeId =
  | 'noir_original'
  | 'sodium_amber'
  | 'cyan_fracture'
  | 'archival_sepia'
  | 'monochrome_silver'
  | 'forest_emerald';

export type PhotoCropId = 'full' | '2.39:1' | '16:9' | '4:5' | '1:1';

export interface ShareFormatSpec {
  id: ShareFormatId;
  label: string;
  shortLabel: string;
  width: number;
  height: number;
  ratioLabel: string;
  archetype: 'square' | 'portrait' | 'story' | 'landscape' | 'og' | 'wallpaper';
  usageHint: string;
  isHighRes?: boolean;
  safePad: number;
}

export const SHARE_FORMATS: ShareFormatSpec[] = [
  {
    id: 'square_1080',
    label: '1080 × 1080 Square',
    shortLabel: '1:1 Square',
    width: 1080,
    height: 1080,
    ratioLabel: '1:1',
    archetype: 'square',
    usageHint: 'Instagram · Threads · Bluesky',
    safePad: 54,
  },
  {
    id: 'portrait_1080x1350',
    label: '1080 × 1350 Portrait',
    shortLabel: '4:5 Portrait',
    width: 1080,
    height: 1350,
    ratioLabel: '4:5',
    archetype: 'portrait',
    usageHint: 'Instagram Feed · Poster',
    safePad: 58,
  },
  {
    id: 'story_1080x1920',
    label: '1080 × 1920 Story',
    shortLabel: '9:16 Story',
    width: 1080,
    height: 1920,
    ratioLabel: '9:16',
    archetype: 'story',
    usageHint: 'Stories · Reels · Mobile',
    safePad: 68,
  },
  {
    id: 'landscape_1200x675',
    label: '1200 × 675 Landscape',
    shortLabel: '16:9 Card',
    width: 1200,
    height: 675,
    ratioLabel: '16:9',
    archetype: 'landscape',
    usageHint: 'X · Discord · Reddit',
    safePad: 44,
  },
  {
    id: 'og_1200x630',
    label: '1200 × 630 Open Graph',
    shortLabel: 'OG Link',
    width: 1200,
    height: 630,
    ratioLabel: '1.91:1',
    archetype: 'og',
    usageHint: 'Social link preview card',
    safePad: 42,
  },
  {
    id: 'wallpaper_1920x1080',
    label: '1920 × 1080 Wallpaper',
    shortLabel: '1080p HD',
    width: 1920,
    height: 1080,
    ratioLabel: '16:9',
    archetype: 'wallpaper',
    usageHint: 'Desktop wallpaper (Full HD)',
    safePad: 76,
  },
  {
    id: 'wallpaper_3840x2160',
    label: '3840 × 2160 Wallpaper',
    shortLabel: '4K UHD',
    width: 3840,
    height: 2160,
    ratioLabel: '16:9',
    archetype: 'wallpaper',
    usageHint: 'High-resolution print / 4K',
    isHighRes: true,
    safePad: 152,
  },
];

export function resolveShareFormatSpec(aspect: ShareCardAspect): ShareFormatSpec {
  const direct = SHARE_FORMATS.find((f) => f.id === aspect);
  if (direct) return direct;
  if (aspect === '1:1') return SHARE_FORMATS[0];
  if (aspect === '9:16') return SHARE_FORMATS[2];
  return SHARE_FORMATS[3];
}

export interface ShareColorGradeSpec {
  id: ShareColorGradeId;
  label: string;
  cssFilter: string;
  tintRgba?: string;
}

export const SHARE_COLOR_GRADES: ShareColorGradeSpec[] = [
  {
    id: 'noir_original',
    label: 'Noir Original',
    cssFilter: 'contrast(1.06) saturate(1.02)',
  },
  {
    id: 'sodium_amber',
    label: 'Sodium Amber',
    cssFilter: 'sepia(0.24) contrast(1.1) saturate(1.14) brightness(1.02)',
    tintRgba: 'rgba(217, 155, 67, 0.14)',
  },
  {
    id: 'cyan_fracture',
    label: 'Cyan Fracture',
    cssFilter: 'hue-rotate(14deg) contrast(1.12) saturate(0.94) brightness(0.96)',
    tintRgba: 'rgba(72, 168, 170, 0.16)',
  },
  {
    id: 'forest_emerald',
    label: 'Blackwood Pine',
    cssFilter: 'hue-rotate(-8deg) contrast(1.08) saturate(0.88) brightness(0.94)',
    tintRgba: 'rgba(34, 78, 62, 0.22)',
  },
  {
    id: 'archival_sepia',
    label: 'Archival Sepia',
    cssFilter: 'sepia(0.58) contrast(1.12) brightness(0.94)',
    tintRgba: 'rgba(138, 102, 54, 0.14)',
  },
  {
    id: 'monochrome_silver',
    label: 'Silver Gelatin',
    cssFilter: 'grayscale(1) contrast(1.22) brightness(0.98)',
  },
];

export const SEASON_VISUAL_IDENTITY: Record<
  1 | 2 | 3,
  {
    name: string;
    subtitle: string;
    accent: string;
    secondary: string;
    forest: string;
    bgTop: string;
    bgBottom: string;
    motif: 'rings' | 'triangles' | 'coil';
    artTheme: string;
  }
> = {
  1: {
    name: 'THE SIGNAL',
    subtitle: 'Season 01 · 1986',
    accent: '#e8aa4f',
    secondary: '#6bc4be',
    forest: '#1b3530',
    bgTop: '#0d1522',
    bgBottom: '#05080d',
    motif: 'rings',
    artTheme: 'river_road',
  },
  2: {
    name: 'THE LOOP',
    subtitle: 'Season 02 · 1953 / 1986 / 2019',
    accent: '#6bc4be',
    secondary: '#e8aa4f',
    forest: '#142c2f',
    bgTop: '#09161e',
    bgBottom: '#04090e',
    motif: 'triangles',
    artTheme: 'tunnel',
  },
  3: {
    name: 'THE ORIGIN',
    subtitle: 'Season 03 · 1920 — 2019',
    accent: '#d9985a',
    secondary: '#8db9e6',
    forest: '#1a2621',
    bgTop: '#14120e',
    bgBottom: '#070709',
    motif: 'coil',
    artTheme: 'origin_chamber',
  },
};

export interface ShareTemplateMeta {
  id: ShareCardTemplateId;
  label: string;
  shortDesc: string;
  available: boolean;
  lockedReason?: string;
}

export interface ShareCardSubjectOptions {
  episodeId?: string;
  season?: 1 | 2 | 3;
  endingId?: string;
  achievementId?: string;
  arcadeGameId?: ArcadeGameId;
  evidenceId?: string;
  fieldPhotoId?: string;
  capturedDataUrl?: string | null;
  capturedLabel?: string;
  capturedRoomName?: string;
}

export interface ShareCardRenderOptions {
  template: ShareCardTemplateId;
  format: ShareFormatId;
  state: GameState;
  episode: EpisodeDef;
  currentRoomName?: string;
  includeSpoilers: boolean;
  includeStats: boolean;
  includeBranding: boolean;
  showLabels: boolean;
  colorGrade: ShareColorGradeId;
  fieldNote: string;
  subject?: ShareCardSubjectOptions;
  /** Optional approved public base URL override (never falls back to localhost/private dev origins). */
  publicGameUrl?: string;
}

export interface ShareCardStatCell {
  label: string;
  value: string;
}

export interface ShareCardViewModel {
  template: ShareCardTemplateId;
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string;
  stamp: string;
  season: 1 | 2 | 3;
  year: YearKey;
  artTheme: string;
  locationLabel: string;
  spoilerShielded: boolean;
  stats: ShareCardStatCell[];
  footerLeft: string;
  footerRight: string;
  motif: 'rings' | 'triangles' | 'coil';
  filenameSlug: string;
  customImageSrc?: string | null;
  shareableCaption: string;
  isAvailable: boolean;
  unavailableReason?: string;
}

const ARCADE_LABELS: Record<ArcadeGameId, string> = {
  maze: 'Time Maze',
  runner: 'Signal Run',
  breakout: 'Echo Breaker',
  pong: 'Carrier Pong',
  snake: 'Coil Viper',
  fisher: 'River Line',
  defender: 'Grid Defender',
  nullascii: 'Null ASCII',
  drive: 'River Road Drive',
};

const ALL_ARCADE_IDS: ArcadeGameId[] = [
  'maze',
  'runner',
  'breakout',
  'pong',
  'snake',
  'fisher',
  'defender',
  'nullascii',
  'drive',
];

/**
 * Only return an explicitly approved public URL (VITE_PUBLIC_GAME_URL or passed override).
 * Never leak private dev/preview origins or user email/account metadata into share payloads.
 */
export function getApprovedPublicGameUrl(explicit?: string): string {
  if (typeof explicit === 'string' && /^https?:\/\//i.test(explicit.trim())) {
    return explicit.trim().replace(/\/+$/, '');
  }
  const envUrl =
    typeof import.meta !== 'undefined' &&
    (import.meta as unknown as { env?: Record<string, string | undefined> }).env
      ?.VITE_PUBLIC_GAME_URL;
  if (typeof envUrl === 'string' && /^https?:\/\//i.test(envUrl.trim())) {
    return envUrl.trim().replace(/\/+$/, '');
  }
  return '';
}

export function buildApprovedShareUrl(
  episodeId: string,
  explicitBaseUrl?: string
): string {
  const base = getApprovedPublicGameUrl(explicitBaseUrl);
  if (!base) return '';
  const safeEp = encodeURIComponent(episodeId || 's1e1');
  return `${base}/?ep=${safeEp}&ref=share`;
}

export function listShareTemplates(
  state: GameState,
  hasLivePhotoCapture: boolean
): ShareTemplateMeta[] {
  const completedSeason = [1, 2, 3].some((s) => {
    const eps = EPISODES.filter((e) => e.season === s);
    return eps.every((e) => state.completedEpisodes.includes(e.id));
  });
  const hasAnyArcadeScore = Object.values(state.arcade?.scores ?? {}).some((v) => v > 0);
  const hasFieldPhotos = (state.signalOs?.fieldPhotos?.length ?? 0) > 0;
  const hasSecondCycle = (state.cycleCount ?? 1) >= 2 || (state.cycleHistory?.length ?? 0) > 0;

  return [
    {
      id: 'episode',
      label: 'Episode Card',
      shortDesc: 'Current or completed chapter frame.',
      available: true,
    },
    {
      id: 'season',
      label: 'Season Completion',
      shortDesc: completedSeason ? 'Completed season tribute.' : 'Complete a full 5-episode season.',
      available: completedSeason,
      lockedReason: completedSeason ? undefined : 'Finish all 5 episodes in any season to unlock.',
    },
    {
      id: 'profile',
      label: 'Investigator Profile',
      shortDesc: 'Callsign, route & cycle overview.',
      available: true,
    },
    {
      id: 'ending',
      label: 'Ending Card',
      shortDesc:
        state.unlockedEndings.length > 0
          ? `${state.unlockedEndings.length}/${ENDINGS.length} unlocked transmissions.`
          : 'Reach an ending in S3 E5.',
      available: state.unlockedEndings.length > 0,
      lockedReason:
        state.unlockedEndings.length > 0 ? undefined : 'Unlock at least one canonical ending.',
    },
    {
      id: 'achievement',
      label: 'Achievement',
      shortDesc:
        state.unlockedAchievements.length > 0
          ? `${state.unlockedAchievements.length}/${ACHIEVEMENTS.length} unlocked badges.`
          : 'Unlock an achievement badge.',
      available: state.unlockedAchievements.length > 0,
      lockedReason:
        state.unlockedAchievements.length > 0 ? undefined : 'Earn an achievement badge first.',
    },
    {
      id: 'second_cycle',
      label: 'Second Cycle',
      shortDesc: hasSecondCycle ? `Cycle ${state.cycleCount ?? 2} dossier card.` : 'Begin a Second Cycle.',
      available: hasSecondCycle,
      lockedReason: hasSecondCycle ? undefined : 'Start a Second Cycle after an ending.',
    },
    {
      id: 'arcade',
      label: 'Arcade High Score',
      shortDesc: hasAnyArcadeScore ? 'Real Orbit Arcade cabinet best.' : 'Log an Orbit Arcade score.',
      available: hasAnyArcadeScore,
      lockedReason: hasAnyArcadeScore ? undefined : 'Record a score in Orbit Arcade first.',
    },
    {
      id: 'evidence',
      label: 'Evidence Discovery',
      shortDesc:
        state.discoveredEvidence.length > 0
          ? `${state.discoveredEvidence.length} cataloged clues.`
          : 'Discover your first clue.',
      available: state.discoveredEvidence.length > 0,
      lockedReason:
        state.discoveredEvidence.length > 0 ? undefined : 'Collect at least one evidence item.',
    },
    {
      id: 'photo_mode',
      label: 'Photo Mode Shot',
      shortDesc:
        hasLivePhotoCapture || hasFieldPhotos
          ? 'Frame a 3D or SLR capture.'
          : 'Capture a Photo Mode or SLR shot.',
      available: hasLivePhotoCapture || hasFieldPhotos,
      lockedReason:
        hasLivePhotoCapture || hasFieldPhotos
          ? undefined
          : 'Take a shot in Photo Mode or with the SLR camera.',
    },
    {
      id: 'dossier',
      label: 'Case Dossier',
      shortDesc: 'Full case ledger & evidence count.',
      available: true,
    },
  ];
}

export function getUnlockedArcadeEntries(state: GameState): { id: ArcadeGameId; label: string; score: number }[] {
  const scores = state.arcade?.scores ?? ({} as Record<ArcadeGameId, number>);
  return ALL_ARCADE_IDS
    .filter((id) => (scores[id] ?? 0) > 0)
    .map((id) => ({ id, label: ARCADE_LABELS[id], score: scores[id] ?? 0 }))
    .sort((a, b) => b.score - a.score);
}

export function buildShareCardViewModel(opts: ShareCardRenderOptions): ShareCardViewModel {
  const {
    template,
    state,
    episode,
    currentRoomName,
    includeSpoilers,
    includeStats,
    fieldNote,
    subject,
  } = opts;

  const routeInfo = computeRoute(state);
  const casePct = computeCaseResolution(state);
  const cycleCount = Math.max(1, state.cycleCount ?? 1);
  const tier = getCycleTierInfo(state);
  const safeName = (state.playerName || 'Investigator').trim().slice(0, 20);
  const cleanNote = fieldNote.trim().slice(0, 96);
  const spoilerShielded = !includeSpoilers;

  const defaultStats: ShareCardStatCell[] = includeStats
    ? [
        { label: 'Investigator', value: safeName },
        { label: 'Alignment', value: routeInfo.id },
        { label: 'Case Sync', value: `${casePct}%` },
        { label: 'Badges', value: `${state.unlockedAchievements.length}/${ACHIEVEMENTS.length}` },
      ]
    : [];

  const footerLeft = opts.includeBranding ? 'DARK Series · Signal 1986' : '';
  const footerRight = opts.includeBranding ? '86.6 FM Archive' : '';

  const buildCaption = (headline: string, detail: string) => {
    const parts = [headline, detail];
    if (cleanNote) parts.push(`"${cleanNote}"`);
    parts.push('#Signal1986 #IndieMystery');
    const url = buildApprovedShareUrl(episode.id, opts.publicGameUrl);
    if (url) parts.push(url);
    return parts.join('\n');
  };

  if (template === 'season') {
    const completedSeasons = ([1, 2, 3] as const).filter((s) =>
      EPISODES.filter((e) => e.season === s).every((e) => state.completedEpisodes.includes(e.id))
    );
    const chosenSeason =
      subject?.season && completedSeasons.includes(subject.season)
        ? subject.season
        : completedSeasons[completedSeasons.length - 1] ?? episode.season;
    const isCompleted = completedSeasons.includes(chosenSeason);
    const seasonMeta = SEASON_META[chosenSeason];
    const idn = SEASON_VISUAL_IDENTITY[chosenSeason];
    const epCount = EPISODES.filter((e) => e.season === chosenSeason).length;
    const doneCount = EPISODES.filter(
      (e) => e.season === chosenSeason && state.completedEpisodes.includes(e.id)
    ).length;

    return {
      template,
      eyebrow: `Season 0${chosenSeason} · ${seasonMeta.years}`,
      title: `Season 0${chosenSeason}: ${seasonMeta.title}`,
      subtitle: isCompleted ? 'All five episodes completed' : `${doneCount} of ${epCount} episodes completed`,
      body: cleanNote
        ? `"${cleanNote}"`
        : spoilerShielded
        ? 'Five chapters logged beneath Blackwood. No spoilers disclosed.'
        : seasonMeta.summary,
      stamp: `${doneCount}/${epCount} EPS`,
      season: chosenSeason,
      year: chosenSeason === 3 ? 1920 : chosenSeason === 2 ? 2019 : 1986,
      artTheme: idn.artTheme,
      locationLabel: 'Blackwood County',
      spoilerShielded,
      stats: includeStats
        ? [
            { label: 'Investigator', value: safeName },
            { label: 'Season', value: `${doneCount}/${epCount}` },
            { label: 'Case Sync', value: `${casePct}%` },
            { label: 'Cycle', value: `${cycleCount}` },
          ]
        : [],
      footerLeft,
      footerRight,
      motif: idn.motif,
      filenameSlug: `season-${chosenSeason}`,
      shareableCaption: buildCaption(
        `SIGNAL 1986 · Season 0${chosenSeason}: ${seasonMeta.title}`,
        isCompleted ? 'Completed all five episodes in Blackwood.' : `${doneCount}/${epCount} episodes completed.`
      ),
      isAvailable: isCompleted,
      unavailableReason: isCompleted ? undefined : 'Finish all 5 episodes in this season to unlock.',
    };
  }

  if (template === 'profile') {
    const visitedRoomsCount = Object.values(state.inspectedHotspots ?? {}).reduce(
      (sum, arr) => sum + (arr.length > 0 ? 1 : 0),
      0
    );
    return {
      template,
      eyebrow: `Field Dossier · Cycle ${tier.roman}`,
      title: safeName,
      subtitle: includeStats
        ? `${routeInfo.id} alignment · ${tier.designation}`
        : 'Blackwood Field Investigator',
      body: cleanNote
        ? `"${cleanNote}"`
        : spoilerShielded
        ? 'Active signal investigator stationed along the 86.6 FM corridor.'
        : `${state.completedEpisodes.length} of ${EPISODES.length} episodes closed · ${state.discoveredEvidence.length} clues cataloged.`,
      stamp: includeStats ? `${casePct}% SYNC` : `CYC ${tier.roman}`,
      season: episode.season,
      year: episode.year,
      artTheme: 'archive',
      locationLabel: 'Blackwood Archive',
      spoilerShielded,
      stats: includeStats
        ? [
            { label: 'Episodes', value: `${state.completedEpisodes.length}/${EPISODES.length}` },
            { label: 'Evidence', value: `${state.discoveredEvidence.length}` },
            { label: 'Endings', value: `${state.unlockedEndings.length}/${ENDINGS.length}` },
            { label: 'Visited', value: `${visitedRoomsCount} eps` },
          ]
        : [],
      footerLeft,
      footerRight,
      motif: 'rings',
      filenameSlug: 'profile',
      shareableCaption: buildCaption(
        `SIGNAL 1986 · Investigator ${safeName}`,
        includeStats
          ? `Cycle ${tier.roman} · ${casePct}% case sync · ${state.completedEpisodes.length}/${EPISODES.length} episodes.`
          : `Investigating the 86.6 FM corridor in Blackwood.`
      ),
      isAvailable: true,
    };
  }

  if (template === 'ending') {
    const unlocked = ENDINGS.filter((e) => state.unlockedEndings.includes(e.id));
    const end =
      (subject?.endingId ? unlocked.find((e) => e.id === subject.endingId) : undefined) ??
      unlocked[unlocked.length - 1] ??
      ENDINGS[0];
    const isUnlocked = unlocked.some((e) => e.id === end.id);

    return {
      template,
      eyebrow: `${end.code} · Final Transmission`,
      title: spoilerShielded ? 'Final Transmission Logged' : end.title,
      subtitle: spoilerShielded
        ? `${state.unlockedEndings.length} of ${ENDINGS.length} canonical endings reached`
        : `${end.tag} · ${end.signalState}`,
      body: cleanNote
        ? `"${cleanNote}"`
        : spoilerShielded
        ? 'An ending on the 86.6 FM dial has been sealed. Enable spoilers to show its title and summary.'
        : end.summary,
      stamp: `${state.unlockedEndings.length}/${ENDINGS.length}`,
      season: 3,
      year: 2019,
      artTheme: 'origin_chamber',
      locationLabel: 'Origin Chamber',
      spoilerShielded,
      stats: includeStats
        ? [
            { label: 'Endings', value: `${state.unlockedEndings.length}/${ENDINGS.length}` },
            { label: 'Alignment', value: routeInfo.id },
            { label: 'Cycle', value: `${cycleCount}` },
            { label: 'Case Sync', value: `${casePct}%` },
          ]
        : [],
      footerLeft,
      footerRight,
      motif: 'coil',
      filenameSlug: spoilerShielded ? 'ending-sealed' : `ending-${end.id}`,
      shareableCaption: buildCaption(
        spoilerShielded
          ? 'SIGNAL 1986 · Reached a Final Transmission'
          : `SIGNAL 1986 · Ending: ${end.title}`,
        spoilerShielded
          ? `Sealed ${state.unlockedEndings.length}/${ENDINGS.length} canonical endings.`
          : `${end.code} (${end.tag}) · ${end.signalState}`
      ),
      isAvailable: isUnlocked,
      unavailableReason: isUnlocked ? undefined : 'Reach an ending in S3 E5 to unlock.',
    };
  }

  if (template === 'achievement') {
    const unlockedAchs = ACHIEVEMENTS.filter((a) => state.unlockedAchievements.includes(a.id));
    const ach =
      (subject?.achievementId ? unlockedAchs.find((a) => a.id === subject.achievementId) : undefined) ??
      unlockedAchs[unlockedAchs.length - 1] ??
      ACHIEVEMENTS[0];
    const isUnlocked = unlockedAchs.some((a) => a.id === ach.id);

    return {
      template,
      eyebrow: `Field Commendation · ${ach.category}`,
      title: spoilerShielded && ach.secret ? 'Hidden Commendation Unlocked' : ach.title,
      subtitle: `${ach.tier} · ${ach.points} pts`,
      body: cleanNote
        ? `"${cleanNote}"`
        : spoilerShielded && ach.secret
        ? 'A sealed achievement in the Blackwood archive has been recorded.'
        : ach.description,
      stamp: `${state.unlockedAchievements.length}/${ACHIEVEMENTS.length}`,
      season: episode.season,
      year: episode.year,
      artTheme: 'archive',
      locationLabel: 'Archive Ledger',
      spoilerShielded,
      stats: includeStats
        ? [
            { label: 'Badges', value: `${state.unlockedAchievements.length}/${ACHIEVEMENTS.length}` },
            { label: 'Tier', value: ach.tier },
            { label: 'Points', value: `${ach.points}` },
            { label: 'Cycle', value: `${cycleCount}` },
          ]
        : [],
      footerLeft,
      footerRight,
      motif: 'triangles',
      filenameSlug: `achievement-${ach.id}`,
      shareableCaption: buildCaption(
        spoilerShielded && ach.secret
          ? 'SIGNAL 1986 · Hidden Commendation Unlocked'
          : `SIGNAL 1986 · Unlocked "${ach.title}"`,
        `${ach.tier} badge · ${state.unlockedAchievements.length}/${ACHIEVEMENTS.length} unlocked.`
      ),
      isAvailable: isUnlocked,
      unavailableReason: isUnlocked ? undefined : 'Unlock an achievement badge first.',
    };
  }

  if (template === 'second_cycle') {
    const isAvailable = cycleCount >= 2 || (state.cycleHistory?.length ?? 0) > 0;
    const prevRuns = state.cycleHistory?.length ?? 0;
    return {
      template,
      eyebrow: `Temporal Loop · Cycle ${tier.roman}`,
      title: `Second Cycle: ${tier.designation}`,
      subtitle: `${prevRuns} archived cycle${prevRuns === 1 ? '' : 's'} · ${state.unlockedEndings.length}/${ENDINGS.length} endings`,
      body: cleanNote
        ? `"${cleanNote}"`
        : 'Returning to River Road with the memory of earlier transmissions still humming beneath 86.6 FM.',
      stamp: `CYCLE ${tier.roman}`,
      season: 2,
      year: 1986,
      artTheme: 'temporal_door',
      locationLabel: 'Blackwood Seam',
      spoilerShielded,
      stats: includeStats
        ? [
            { label: 'Cycle', value: `${cycleCount}` },
            { label: 'Runs', value: `${prevRuns}` },
            { label: 'Endings', value: `${state.unlockedEndings.length}/${ENDINGS.length}` },
            { label: 'Case Sync', value: `${casePct}%` },
          ]
        : [],
      footerLeft,
      footerRight,
      motif: 'coil',
      filenameSlug: `cycle-${cycleCount}`,
      shareableCaption: buildCaption(
        `SIGNAL 1986 · Second Cycle (${tier.designation})`,
        `Cycle ${tier.roman} underway · ${state.unlockedEndings.length}/${ENDINGS.length} endings archived.`
      ),
      isAvailable,
      unavailableReason: isAvailable ? undefined : 'Complete an ending and begin a Second Cycle.',
    };
  }

  if (template === 'arcade') {
    const entries = getUnlockedArcadeEntries(state);
    const pick =
      (subject?.arcadeGameId ? entries.find((e) => e.id === subject.arcadeGameId) : undefined) ??
      entries[0];
    const isAvailable = Boolean(pick);
    const bestScore = pick?.score ?? 0;
    const label = pick?.label ?? 'Orbit Arcade';
    return {
      template,
      eyebrow: 'Orbit Arcade · 1986 Cabinet Record',
      title: isAvailable ? `${label}: ${bestScore.toLocaleString()} pts` : 'No Score Logged',
      subtitle: isAvailable
        ? `Personal best · ${state.arcade.gamesPlayed} session${state.arcade.gamesPlayed === 1 ? '' : 's'} played`
        : 'Play Orbit Arcade to record a real high score',
      body: cleanNote
        ? `"${cleanNote}"`
        : 'Phosphor glow on the corner cabinet beside River Road. Actual score from your local arcade record.',
      stamp: isAvailable ? `${bestScore.toLocaleString()}` : '0 PTS',
      season: 1,
      year: 1986,
      artTheme: 'arcade',
      locationLabel: 'Orbit Arcade',
      spoilerShielded,
      stats:
        includeStats && isAvailable
          ? [
              { label: 'Cabinet', value: label },
              { label: 'Best', value: bestScore.toLocaleString() },
              { label: 'Sessions', value: `${state.arcade.gamesPlayed}` },
              { label: 'Secrets', value: `${state.unlockedArcadeSecrets.length}` },
            ]
          : [],
      footerLeft,
      footerRight,
      motif: 'rings',
      filenameSlug: `arcade-${pick?.id ?? 'record'}`,
      shareableCaption: buildCaption(
        `SIGNAL 1986 · Orbit Arcade — ${label}`,
        `New personal best: ${bestScore.toLocaleString()} pts (${state.arcade.gamesPlayed} sessions played).`
      ),
      isAvailable,
      unavailableReason: isAvailable ? undefined : 'Record a real score in Orbit Arcade first.',
    };
  }

  if (template === 'evidence') {
    const discovered = EVIDENCE_NODES.filter((ev) => state.discoveredEvidence.includes(ev.id));
    const ev =
      (subject?.evidenceId ? discovered.find((n) => n.id === subject.evidenceId) : undefined) ??
      discovered[discovered.length - 1] ??
      EVIDENCE_NODES[0];
    const isAvailable = discovered.some((n) => n.id === ev.id);

    const evYear: YearKey = ev.year === 'ALL' ? episode.year : ev.year;
    return {
      template,
      eyebrow: `Evidence Item · ${ev.year === 'ALL' ? 'Cross-Era' : ev.year} Archive`,
      title: spoilerShielded ? 'Cataloged Evidence Item' : ev.title,
      subtitle: spoilerShielded
        ? `${discovered.length} of ${EVIDENCE_NODES.length} clues discovered`
        : `${ev.category} · ${ev.episodeCode}`,
      body: cleanNote
        ? `"${cleanNote}"`
        : spoilerShielded
        ? 'Physical clue documented inside the Blackwood casebook. Turn on spoilers to print its description.'
        : ev.summary,
      stamp: `${discovered.length}/${EVIDENCE_NODES.length}`,
      season: episode.season,
      year: evYear,
      artTheme: episode.artTheme,
      locationLabel: spoilerShielded ? 'Blackwood Archive' : ev.episodeCode,
      spoilerShielded,
      stats: includeStats
        ? [
            { label: 'Evidence', value: `${discovered.length}/${EVIDENCE_NODES.length}` },
            { label: 'Year', value: `${ev.year}` },
            { label: 'Case Sync', value: `${casePct}%` },
            { label: 'Links', value: `${state.discoveredLinks.length}` },
          ]
        : [],
      footerLeft,
      footerRight,
      motif: 'triangles',
      filenameSlug: spoilerShielded ? 'evidence-sealed' : `evidence-${ev.id}`,
      shareableCaption: buildCaption(
        spoilerShielded
          ? 'SIGNAL 1986 · Evidence Logged in Blackwood'
          : `SIGNAL 1986 · Evidence: ${ev.title}`,
        `${discovered.length}/${EVIDENCE_NODES.length} casebook items discovered.`
      ),
      isAvailable,
      unavailableReason: isAvailable ? undefined : 'Discover at least one evidence item first.',
    };
  }

  if (template === 'photo_mode') {
    const photos: FieldPhotoEntry[] = state.signalOs?.fieldPhotos ?? [];
    const selectedPhoto =
      (subject?.fieldPhotoId ? photos.find((p) => p.id === subject.fieldPhotoId) : undefined) ??
      photos[0];
    const hasCapture = Boolean(subject?.capturedDataUrl);
    const isAvailable = hasCapture || Boolean(selectedPhoto);

    const title = hasCapture
      ? subject?.capturedLabel || `${episode.code} Field Frame`
      : selectedPhoto
      ? spoilerShielded && selectedPhoto.isCanonicalTarget
        ? 'Field Survey Frame'
        : selectedPhoto.subjectTitle
      : 'Photo Mode Capture';

    const roomPart =
      hasCapture && subject?.capturedRoomName
        ? subject.capturedRoomName
        : selectedPhoto?.locationLabel || episode.locationLabel;

    return {
      template,
      eyebrow: `${episode.code} · ${selectedPhoto?.year ?? episode.year} · Photo Mode`,
      title,
      subtitle: spoilerShielded ? episode.locationLabel : roomPart,
      body: cleanNote
        ? `"${cleanNote}"`
        : selectedPhoto && !spoilerShielded
        ? selectedPhoto.annotation || selectedPhoto.caption
        : 'Captured through the Director’s Lens in Blackwood.',
      stamp: episode.frequencyCode,
      season: episode.season,
      year: selectedPhoto?.year ?? episode.year,
      artTheme: episode.artTheme,
      locationLabel: spoilerShielded ? episode.locationLabel : roomPart,
      spoilerShielded,
      stats: includeStats
        ? [
            { label: 'Investigator', value: safeName },
            { label: 'Episode', value: episode.code },
            { label: 'Year', value: `${selectedPhoto?.year ?? episode.year}` },
            { label: 'Photos', value: `${photos.length + (hasCapture ? 1 : 0)}` },
          ]
        : [],
      footerLeft,
      footerRight,
      motif: 'rings',
      filenameSlug: `photo-${episode.id}`,
      customImageSrc: hasCapture ? subject?.capturedDataUrl : null,
      shareableCaption: buildCaption(
        `SIGNAL 1986 · ${episode.code} Field Photography`,
        spoilerShielded ? `${episode.locationLabel} (${episode.year})` : `${title} — ${roomPart}`
      ),
      isAvailable,
      unavailableReason: isAvailable
        ? undefined
        : 'Capture a frame in Photo Mode or with the SLR Field Camera first.',
    };
  }

  if (template === 'dossier') {
    const solvedPuzzles = Object.values(state.puzzleState ?? {}).filter((p) => p.solved).length;
    return {
      template,
      eyebrow: `Official Case Ledger · Cycle ${tier.roman}`,
      title: `Blackwood Dossier: ${safeName}`,
      subtitle: `${state.completedEpisodes.length}/${EPISODES.length} episodes · ${state.discoveredEvidence.length} clues · ${solvedPuzzles} puzzles solved`,
      body: cleanNote
        ? `"${cleanNote}"`
        : spoilerShielded
        ? 'Summary of field progress across Blackwood County. Canonical plot reveals are withheld.'
        : `Leading alignment: ${routeInfo.id}. Theories confirmed: ${state.confirmedTheories.length}. Endings reached: ${state.unlockedEndings.length}/${ENDINGS.length}.`,
      stamp: `${casePct}% SYNC`,
      season: episode.season,
      year: episode.year,
      artTheme: 'archive',
      locationLabel: 'Blackwood County',
      spoilerShielded,
      stats: [
        { label: 'Episodes', value: `${state.completedEpisodes.length}/${EPISODES.length}` },
        { label: 'Evidence', value: `${state.discoveredEvidence.length}/${EVIDENCE_NODES.length}` },
        { label: 'Puzzles', value: `${solvedPuzzles}` },
        { label: 'Badges', value: `${state.unlockedAchievements.length}/${ACHIEVEMENTS.length}` },
      ],
      footerLeft,
      footerRight,
      motif: 'coil',
      filenameSlug: 'case-dossier',
      shareableCaption: buildCaption(
        `SIGNAL 1986 · Investigation Dossier`,
        `${state.completedEpisodes.length}/${EPISODES.length} episodes · ${state.discoveredEvidence.length} evidence · ${casePct}% case sync.`
      ),
      isAvailable: true,
    };
  }

  // Default: Episode Card
  const ep =
    (subject?.episodeId ? EPISODES.find((e) => e.id === subject.episodeId) : undefined) ??
    episode;
  const seasonId = SEASON_VISUAL_IDENTITY[ep.season];
  const epCompleted = state.completedEpisodes.includes(ep.id);

  return {
    template: 'episode',
    eyebrow: `${ep.code} · ${ep.year} · Season 0${ep.season}`,
    title: ep.title,
    subtitle: spoilerShielded
      ? `${ep.locationLabel} · ${ep.frequencyCode}`
      : `${ep.locationLabel}${currentRoomName ? ` / ${currentRoomName}` : ''} · ${ep.timeLabel}`,
    body: cleanNote
      ? `"${cleanNote}"`
      : spoilerShielded
      ? epCompleted
        ? 'Chapter completed along the 86.6 FM frequency. Spoiler-free edition.'
        : 'Signal logged along the 86.6 FM frequency. Spoiler-free edition.'
      : ep.sceneText,
    stamp: epCompleted ? 'COMPLETED' : ep.frequencyCode,
    season: ep.season,
    year: ep.year,
    artTheme: ep.artTheme,
    locationLabel: ep.locationLabel,
    spoilerShielded,
    stats: defaultStats,
    footerLeft,
    footerRight,
    motif: seasonId.motif,
    filenameSlug: ep.id,
    shareableCaption: buildCaption(
      `SIGNAL 1986 · ${ep.code}: ${ep.title} (${ep.year})`,
      spoilerShielded
        ? `${ep.locationLabel} · ${ep.frequencyCode}${includeStats ? ` · ${casePct}% sync (${routeInfo.id})` : ''}`
        : `Investigating ${ep.locationLabel} (${ep.timeLabel}) on ${ep.frequencyCode}.`
    ),
    isAvailable: true,
  };
}

/** Validate raw PNG header bytes (signature + IHDR dimensions) and minimum payload size. */
export function validatePngBytes(bytes: Uint8Array): {
  valid: boolean;
  width: number;
  height: number;
  byteLength: number;
  reason?: string;
} {
  if (bytes.length < 32) {
    return { valid: false, width: 0, height: 0, byteLength: bytes.length, reason: 'Buffer too short' };
  }
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  for (let i = 0; i < sig.length; i++) {
    if (bytes[i] !== sig[i]) {
      return { valid: false, width: 0, height: 0, byteLength: bytes.length, reason: 'Invalid PNG signature' };
    }
  }
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = dv.getUint32(16, false);
  const height = dv.getUint32(20, false);
  if (width <= 0 || height <= 0) {
    return { valid: false, width, height, byteLength: bytes.length, reason: 'Zero image dimension' };
  }
  return { valid: true, width, height, byteLength: bytes.length };
}

export function buildExportFilename(
  template: ShareCardTemplateId,
  slug: string,
  format: ShareFormatSpec
): string {
  const cleanSlug = slug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'card';
  return `signal-1986-${template}-${cleanSlug}-${format.width}x${format.height}.png`;
}

export type { RouteId };
