import type { GameState, YearKey } from '../types/game';
import { EPISODES } from './episodes';
import type { MenuEnvironmentTheme, MenuThemePreference } from '../components/visuals/BlackwoodMenuScene';

export type MenuWeatherKind = 'mist' | 'rain' | 'clear-chill' | 'amber-haze';
export type MenuTowerActivity = 'dormant' | 'pulsing' | 'active' | 'harmonic';

export interface MenuBackdropOption {
  id: MenuThemePreference;
  label: string;
  subtitle: string;
  unlocked: boolean;
  unlockHint?: string;
}

export interface MenuRadioTransmission {
  id: string;
  freqMhz: number;
  station: string;
  text: string;
}

export interface MenuProgressionProfile {
  /** Safe effective theme resolved strictly from verified progress + player preference. */
  activeTheme: MenuEnvironmentTheme;
  /** Themes verified unlocked in the player's save (never reveals spoilers). */
  unlockedThemes: MenuEnvironmentTheme[];
  /** Environmental weather variation layered lightly onto the hybrid scene. */
  weather: MenuWeatherKind;
  /** Subtle beacon & signal ring cadence derived from verified milestones. */
  towerActivity: MenuTowerActivity;
  /** Verified timeline eras already encountered by the player. */
  discoveredEras: YearKey[];
  /** Total verified completed episodes. */
  completedCount: number;
  /** Verified ending count (safe integer). */
  endingsCount: number;
  /** Verified cycle number (>= 1). */
  cycleNumber: number;
  /** Short spoiler-safe atmospheric cue shown beneath the location title. */
  atmosphereCue: string;
  /** Spoiler-safe selectable backdrop options for the Display popover. */
  backdropOptions: MenuBackdropOption[];
  /** Spoiler-safe radio transmissions unlocked strictly by verified progression. */
  unlockedTransmissions: MenuRadioTransmission[];
  /** Whether a subtle save fallback was applied due to missing/corrupted fields. */
  usedSafeDefault: boolean;
}

const VALID_YEARS = new Set<YearKey>([1920, 1953, 1986, 2019]);

/**
 * Pure, spoiler-safe homepage progression evaluator.
 * - Uses only verified fields from `GameState` (handles missing/corrupted saves gracefully).
 * - Never reveals undiscovered characters, locations, puzzle answers, or future narrative beats.
 */
export function evaluateMenuProgression(
  state: Partial<GameState> | null | undefined,
  hasSave: boolean,
  preference: MenuThemePreference = 'auto'
): MenuProgressionProfile {
  if (!state || typeof state !== 'object') {
    return buildSafeDefaultProfile();
  }

  const highestRaw = typeof state.highestEpisodeIndex === 'number' && Number.isFinite(state.highestEpisodeIndex)
    ? Math.max(0, Math.min(EPISODES.length - 1, Math.floor(state.highestEpisodeIndex)))
    : 0;
  const completedList = Array.isArray(state.completedEpisodes)
    ? state.completedEpisodes.filter((id): id is string => typeof id === 'string')
    : [];
  const endingsCount = Array.isArray(state.unlockedEndings) ? state.unlockedEndings.length : 0;
  const cycleRaw = typeof state.cycleCount === 'number' && Number.isFinite(state.cycleCount)
    ? Math.max(1, Math.floor(state.cycleCount))
    : 1;
  const arcadeSecrets = Array.isArray(state.unlockedArcadeSecrets) ? state.unlockedArcadeSecrets.length : 0;
  const evidenceCount = Array.isArray(state.discoveredEvidence) ? state.discoveredEvidence.length : 0;

  const s1Cleared = completedList.includes('s1e5') || highestRaw >= 5;
  const s2Cleared = completedList.includes('s2e5') || highestRaw >= 10;
  const cycle2Unlocked = cycleRaw >= 2 || endingsCount > 0;

  const unlockedThemes: MenuEnvironmentTheme[] = ['s1'];
  if (hasSave && s1Cleared) unlockedThemes.push('s2');
  if (hasSave && s2Cleared) unlockedThemes.push('s3');
  if (hasSave && cycle2Unlocked) unlockedThemes.push('cycle2');

  // Determine effective active theme safely (ignore locked preferences)
  let activeTheme: MenuEnvironmentTheme = 's1';
  if (preference === 'classic' || preference === 'original') {
    activeTheme = 's1';
  } else if (preference === 's2' && unlockedThemes.includes('s2')) {
    activeTheme = 's2';
  } else if (preference === 's3' && unlockedThemes.includes('s3')) {
    activeTheme = 's3';
  } else if (preference === 'cycle2' && unlockedThemes.includes('cycle2')) {
    activeTheme = 'cycle2';
  } else {
    // Auto progression-aware selection
    if (cycle2Unlocked && hasSave) activeTheme = 'cycle2';
    else if (s2Cleared && hasSave) activeTheme = 's3';
    else if (s1Cleared && hasSave) activeTheme = 's2';
    else activeTheme = 's1';
  }

  // Discovered timeline eras (strictly from reached episodes)
  const eraSet = new Set<YearKey>();
  if (hasSave) {
    for (let i = 0; i <= highestRaw; i++) {
      const ep = EPISODES[i];
      if (ep && VALID_YEARS.has(ep.year)) eraSet.add(ep.year);
    }
  } else {
    eraSet.add(1986);
  }
  const discoveredEras = Array.from(eraSet).sort((a, b) => a - b);

  // Subtle weather variation by active theme & progress
  const weather: MenuWeatherKind =
    activeTheme === 'cycle2'
      ? 'amber-haze'
      : activeTheme === 's3'
      ? 'clear-chill'
      : activeTheme === 's2'
      ? 'rain'
      : completedList.length >= 2 || evidenceCount >= 3
      ? 'rain'
      : 'mist';

  // Subtle tower activity cadence derived from verified milestones
  const towerActivity: MenuTowerActivity =
    cycle2Unlocked || endingsCount > 0
      ? 'harmonic'
      : s2Cleared || arcadeSecrets >= 2
      ? 'active'
      : s1Cleared || completedList.length >= 1
      ? 'pulsing'
      : 'dormant';

  // Restrained, spoiler-free atmospheric cue
  const atmosphereCue =
    activeTheme === 'cycle2'
      ? `Cycle ${cycleRaw} · Alternate twilight`
      : activeTheme === 's3'
      ? 'Clear horizon · High carrier drift'
      : activeTheme === 's2'
      ? 'Steady rain · Substation hum'
      : weather === 'rain'
      ? 'Light rain · River Road mist'
      : 'Low mist · Quiet forest';

  // Selectable backdrop options (strictly spoiler-safe labels for locked slots)
  const backdropOptions: MenuBackdropOption[] = [
    {
      id: 'auto',
      label: 'Auto Scene',
      subtitle: 'Follows your investigation',
      unlocked: true,
    },
    {
      id: 'classic',
      label: 'Classic',
      subtitle: 'River Road, Nov 1986',
      unlocked: true,
    },
    {
      id: 'original',
      label: 'Original Art',
      subtitle: 'Original promotional key art',
      unlocked: true,
    },
    {
      id: 's2',
      label: 'Substation',
      subtitle: 'Season 2 atmosphere',
      unlocked: unlockedThemes.includes('s2'),
      unlockHint: 'Progress further to unlock',
    },
    {
      id: 's3',
      label: 'Origin Ridge',
      subtitle: 'Season 3 atmosphere',
      unlocked: unlockedThemes.includes('s3'),
      unlockHint: 'Progress further to unlock',
    },
    {
      id: 'cycle2',
      label: 'Cycle II',
      subtitle: 'Alternate band twilight',
      unlocked: unlockedThemes.includes('cycle2'),
      unlockHint: 'Complete an ending to unlock',
    },
  ];

  // Spoiler-safe ambient transmissions unlocked alongside verified progress
  const unlockedTransmissions: MenuRadioTransmission[] = [
    {
      id: 'tx_s1_base',
      freqMhz: 86.6,
      station: '86.6 FM · BLACKWOOD CARRIER',
      text: '“…if you hear this tone on River Road, keep the dial steady…”',
    },
    {
      id: 'tx_weather',
      freqMhz: 88.2,
      station: '88.2 FM · WEATHER BEACON',
      text: '“…heavy mist along the pines. Visibility under twenty yards…”',
    },
    {
      id: 'tx_time',
      freqMhz: 85.1,
      station: '85.1 FM · TIME TONE',
      text: '“…02:12:00… tone holds steady… 02:12:00…”',
    },
  ];
  if (hasSave && s1Cleared) {
    unlockedTransmissions.push({
      id: 'tx_s2_hum',
      freqMhz: 86.6,
      station: '86.6 FM · RELAY DRIFT',
      text: '“…breaker hum cycles every thirty-three minutes. Check the logs…”',
    });
  }
  if (hasSave && s2Cleared) {
    unlockedTransmissions.push({
      id: 'tx_s3_horizon',
      freqMhz: 86.6,
      station: '86.6 FM · ORIGIN BAND',
      text: '“…before the tower stood, the valley already carried this signal…”',
    });
  }
  if (hasSave && cycle2Unlocked) {
    unlockedTransmissions.push({
      id: 'tx_cycle2_echo',
      freqMhz: 86.6,
      station: '86.6 FM · SECOND CYCLE',
      text: '“…same frequency. Different voice. You remember this curve…”',
    });
  }

  return {
    activeTheme,
    unlockedThemes,
    weather,
    towerActivity,
    discoveredEras,
    completedCount: completedList.length,
    endingsCount,
    cycleNumber: cycleRaw,
    atmosphereCue,
    backdropOptions,
    unlockedTransmissions,
    usedSafeDefault: false,
  };
}

function buildSafeDefaultProfile(): MenuProgressionProfile {
  return {
    activeTheme: 's1',
    unlockedThemes: ['s1'],
    weather: 'mist',
    towerActivity: 'dormant',
    discoveredEras: [1986],
    completedCount: 0,
    endingsCount: 0,
    cycleNumber: 1,
    atmosphereCue: 'Low mist · Quiet forest',
    backdropOptions: [
      { id: 'auto', label: 'Auto Scene', subtitle: 'Follows your investigation', unlocked: true },
      { id: 'classic', label: 'Classic', subtitle: 'River Road, Nov 1986', unlocked: true },
      { id: 'original', label: 'Original Art', subtitle: 'Original promotional key art', unlocked: true },
      { id: 's2', label: 'Substation', subtitle: 'Season 2 atmosphere', unlocked: false, unlockHint: 'Progress further to unlock' },
      { id: 's3', label: 'Origin Ridge', subtitle: 'Season 3 atmosphere', unlocked: false, unlockHint: 'Progress further to unlock' },
      { id: 'cycle2', label: 'Cycle II', subtitle: 'Alternate band twilight', unlocked: false, unlockHint: 'Complete an ending to unlock' },
    ],
    unlockedTransmissions: [
      {
        id: 'tx_s1_base',
        freqMhz: 86.6,
        station: '86.6 FM · BLACKWOOD CARRIER',
        text: '“…if you hear this tone on River Road, keep the dial steady…”',
      },
      {
        id: 'tx_weather',
        freqMhz: 88.2,
        station: '88.2 FM · WEATHER BEACON',
        text: '“…heavy mist along the pines. Visibility under twenty yards…”',
      },
      {
        id: 'tx_time',
        freqMhz: 85.1,
        station: '85.1 FM · TIME TONE',
        text: '“…02:12:00… tone holds steady… 02:12:00…”',
      },
    ],
    usedSafeDefault: true,
  };
}
