/**
 * Pure, shared arcade telemetry schema, parser, aggregator, and label helpers.
 * Safe to import from both the Express server (Node) and browser client/UI.
 * All emitted events fit strictly inside the existing `arcade_played` event type
 * in firestore.rules (episodeId <= 32 chars, detail <= 120 chars, surface in ['landing', 'game']).
 */

export type ArcadeTelemetryMode = 'sample_runner' | 'break_mode' | 'orbit_arcade';

export type ArcadeEventAction =
  | 'floor_visit'
  | 'open'
  | 'start'
  | 'round'
  | 'trio_complete';

export interface ParsedArcadeTelemetry {
  mode: ArcadeTelemetryMode;
  action: ArcadeEventAction;
  gameId?: string;
  trioId?: string;
  reason?: string;
  score?: number;
  stage?: number;
}

export interface ArcadeTelemetryBreakdown {
  floorVisits: number;
  sampleCabinetOpens: number;
  sampleCabinetRounds: number;
  sampleCabinetBestScore: number;
  sampleCabinetTotalScore: number;
  breakModeOpens: number;
  breakModeRounds: number;
  breakModeTrioCompletes: number;
  breakModeBestTrioScore: number;
  fullArcadeCabinetOpens: number;
  fullArcadeRounds: number;
  cabinetOpens: Record<string, number>;
  cabinetRounds: Record<string, number>;
  cabinetBestScores: Record<string, number>;
  breakModeTrios: Record<string, number>;
  byMode: {
    sample_runner: number;
    break_mode: number;
    orbit_arcade: number;
  };
}

export const ARCADE_CABINET_LABELS: Record<string, string> = {
  runner: 'Signal Runner',
  maze: 'Blackwood Maze',
  breakout: 'Signal Breaker',
  pong: 'Twin Frequency',
  snake: 'Cable Snake',
  fisher: 'Static Fisher',
  defender: 'Tower Defense',
  nullascii: 'Null ASCII',
  drive: 'Night Drive',
  arcade_floor: 'Orbit Arcade Floor',
  sample_runner: 'Signal Run (Sample Cabinet)',
  break_mode: 'Orbit Break Mode',
};

export function resolveArcadeLabel(rawKey: string): string {
  const key = (rawKey || '').trim().toLowerCase();
  if (!key) return 'Unknown Cabinet';
  if (ARCADE_CABINET_LABELS[key]) return ARCADE_CABINET_LABELS[key];
  if (key.startsWith('cab_')) {
    const id = key.slice(4);
    return ARCADE_CABINET_LABELS[id] ?? id.replace(/[_-]+/g, ' ');
  }
  if (key.startsWith('break_')) {
    const id = key.slice(6);
    return `${ARCADE_CABINET_LABELS[id] ?? id.replace(/[_-]+/g, ' ')} (Break)`;
  }
  return key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export function createEmptyArcadeBreakdown(): ArcadeTelemetryBreakdown {
  return {
    floorVisits: 0,
    sampleCabinetOpens: 0,
    sampleCabinetRounds: 0,
    sampleCabinetBestScore: 0,
    sampleCabinetTotalScore: 0,
    breakModeOpens: 0,
    breakModeRounds: 0,
    breakModeTrioCompletes: 0,
    breakModeBestTrioScore: 0,
    fullArcadeCabinetOpens: 0,
    fullArcadeRounds: 0,
    cabinetOpens: {},
    cabinetRounds: {},
    cabinetBestScores: {},
    breakModeTrios: {},
    byMode: {
      sample_runner: 0,
      break_mode: 0,
      orbit_arcade: 0,
    },
  };
}

export function resetArcadeBreakdown(target: ArcadeTelemetryBreakdown): void {
  const empty = createEmptyArcadeBreakdown();
  target.floorVisits = empty.floorVisits;
  target.sampleCabinetOpens = empty.sampleCabinetOpens;
  target.sampleCabinetRounds = empty.sampleCabinetRounds;
  target.sampleCabinetBestScore = empty.sampleCabinetBestScore;
  target.sampleCabinetTotalScore = empty.sampleCabinetTotalScore;
  target.breakModeOpens = empty.breakModeOpens;
  target.breakModeRounds = empty.breakModeRounds;
  target.breakModeTrioCompletes = empty.breakModeTrioCompletes;
  target.breakModeBestTrioScore = empty.breakModeBestTrioScore;
  target.fullArcadeCabinetOpens = empty.fullArcadeCabinetOpens;
  target.fullArcadeRounds = empty.fullArcadeRounds;
  for (const k of Object.keys(target.cabinetOpens)) delete target.cabinetOpens[k];
  for (const k of Object.keys(target.cabinetRounds)) delete target.cabinetRounds[k];
  for (const k of Object.keys(target.cabinetBestScores)) delete target.cabinetBestScores[k];
  for (const k of Object.keys(target.breakModeTrios)) delete target.breakModeTrios[k];
  target.byMode.sample_runner = 0;
  target.byMode.break_mode = 0;
  target.byMode.orbit_arcade = 0;
}

function parseNonNegInt(raw: string | undefined): number | undefined {
  if (!raw || !/^\d+$/.test(raw)) return undefined;
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n) || n < 0) return undefined;
  return Math.min(9_999_999, n);
}

function sanitizeToken(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const cleaned = raw.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
  return cleaned || undefined;
}

export function parseArcadeEventDetail(
  episodeId: string,
  detail: string,
): ParsedArcadeTelemetry | null {
  const ep = (episodeId || '').trim().toLowerCase();
  const det = (detail || '').trim().toLowerCase();
  const parts = det ? det.split(':') : [];

  // 1. Sample Cabinet (SignalRunTeaserModal)
  if (parts[0] === 'sample_cabinet' || ep === 'sample_runner') {
    const action = parts[1];
    if (action === 'open') {
      return { mode: 'sample_runner', action: 'open', gameId: 'runner' };
    }
    if (action === 'round') {
      return {
        mode: 'sample_runner',
        action: 'round',
        gameId: 'runner',
        reason: sanitizeToken(parts[2]),
        score: parseNonNegInt(parts[3]) ?? parseNonNegInt(parts[2]),
      };
    }
    return { mode: 'sample_runner', action: 'open', gameId: 'runner' };
  }

  // 2. Orbit Arcade Break Mode (OrbitBreakModeModal)
  if (parts[0] === 'break_mode' || ep === 'break_mode' || ep.startsWith('break_')) {
    const action = parts[1];
    if (action === 'open') {
      return {
        mode: 'break_mode',
        action: 'open',
        trioId: sanitizeToken(parts[2]),
      };
    }
    if (action === 'start') {
      return {
        mode: 'break_mode',
        action: 'start',
        trioId: sanitizeToken(parts[2]),
        gameId: sanitizeToken(parts[3]) ?? (ep.startsWith('break_') ? ep.slice(6) : undefined),
      };
    }
    if (action === 'round') {
      return {
        mode: 'break_mode',
        action: 'round',
        trioId: sanitizeToken(parts[2]),
        gameId: sanitizeToken(parts[3]) ?? (ep.startsWith('break_') ? ep.slice(6) : undefined),
        reason: sanitizeToken(parts[4]),
        score: parseNonNegInt(parts[5]),
      };
    }
    if (action === 'trio_complete') {
      return {
        mode: 'break_mode',
        action: 'trio_complete',
        trioId: sanitizeToken(parts[2]),
        score: parseNonNegInt(parts[3]),
      };
    }
    return { mode: 'break_mode', action: 'open' };
  }

  // 3. Full Orbit Arcade floor & individual cabinets
  if (parts[0] === 'orbit_arcade' || ep === 'arcade_floor' || ep.startsWith('cab_')) {
    const action = parts[1];
    if (action === 'open') {
      return {
        mode: 'orbit_arcade',
        action: 'open',
        gameId: sanitizeToken(parts[2]) ?? (ep.startsWith('cab_') ? ep.slice(4) : undefined),
      };
    }
    if (action === 'round') {
      return {
        mode: 'orbit_arcade',
        action: 'round',
        gameId: sanitizeToken(parts[2]) ?? (ep.startsWith('cab_') ? ep.slice(4) : undefined),
        score: parseNonNegInt(parts[3]),
        stage: parseNonNegInt(parts[4]),
      };
    }
    return { mode: 'orbit_arcade', action: 'floor_visit' };
  }

  // Legacy/unknown arcade_played episodeId fallback
  if (ep) {
    return {
      mode: 'orbit_arcade',
      action: 'floor_visit',
    };
  }
  return null;
}

function bumpMap(map: Record<string, number>, key: string | undefined): void {
  if (!key) return;
  map[key] = (map[key] || 0) + 1;
}

function updateMax(map: Record<string, number>, key: string | undefined, value: number | undefined): void {
  if (!key || value === undefined) return;
  if (value > (map[key] || 0)) map[key] = value;
}

export function applyArcadeTelemetryEvent(
  target: ArcadeTelemetryBreakdown,
  episodeId: string,
  detail: string,
): void {
  const parsed = parseArcadeEventDetail(episodeId, detail);
  if (!parsed) return;

  if (parsed.mode === 'sample_runner') {
    if (parsed.action === 'open') {
      target.sampleCabinetOpens += 1;
      bumpMap(target.cabinetOpens, 'runner');
    } else if (parsed.action === 'round') {
      target.sampleCabinetRounds += 1;
      target.byMode.sample_runner += 1;
      bumpMap(target.cabinetRounds, 'runner');
      if (parsed.score !== undefined) {
        target.sampleCabinetTotalScore += parsed.score;
        if (parsed.score > target.sampleCabinetBestScore) {
          target.sampleCabinetBestScore = parsed.score;
        }
        updateMax(target.cabinetBestScores, 'runner', parsed.score);
      }
    }
    return;
  }

  if (parsed.mode === 'break_mode') {
    if (parsed.action === 'open') {
      target.breakModeOpens += 1;
      bumpMap(target.breakModeTrios, parsed.trioId ?? 'default');
    } else if (parsed.action === 'start') {
      bumpMap(target.cabinetOpens, parsed.gameId);
    } else if (parsed.action === 'round') {
      target.breakModeRounds += 1;
      target.byMode.break_mode += 1;
      bumpMap(target.cabinetRounds, parsed.gameId);
      updateMax(target.cabinetBestScores, parsed.gameId, parsed.score);
    } else if (parsed.action === 'trio_complete') {
      target.breakModeTrioCompletes += 1;
      if (parsed.score !== undefined && parsed.score > target.breakModeBestTrioScore) {
        target.breakModeBestTrioScore = parsed.score;
      }
    }
    return;
  }

  // orbit_arcade
  if (parsed.action === 'floor_visit') {
    target.floorVisits += 1;
  } else if (parsed.action === 'open') {
    target.fullArcadeCabinetOpens += 1;
    bumpMap(target.cabinetOpens, parsed.gameId);
  } else if (parsed.action === 'round') {
    target.fullArcadeRounds += 1;
    target.byMode.orbit_arcade += 1;
    bumpMap(target.cabinetRounds, parsed.gameId);
    updateMax(target.cabinetBestScores, parsed.gameId, parsed.score);
  }
}

function mergeMaxRecord(
  a: Record<string, number> | undefined,
  b: Record<string, number> | undefined,
): Record<string, number> {
  const out: Record<string, number> = { ...(a ?? {}) };
  for (const [k, v] of Object.entries(b ?? {})) {
    out[k] = Math.max(out[k] || 0, v || 0);
  }
  return out;
}

export function mergeArcadeBreakdowns(
  cloud: ArcadeTelemetryBreakdown,
  express?: Partial<ArcadeTelemetryBreakdown> | null,
): ArcadeTelemetryBreakdown {
  if (!express) return cloud;
  return {
    floorVisits: Math.max(cloud.floorVisits, express.floorVisits ?? 0),
    sampleCabinetOpens: Math.max(cloud.sampleCabinetOpens, express.sampleCabinetOpens ?? 0),
    sampleCabinetRounds: Math.max(cloud.sampleCabinetRounds, express.sampleCabinetRounds ?? 0),
    sampleCabinetBestScore: Math.max(cloud.sampleCabinetBestScore, express.sampleCabinetBestScore ?? 0),
    sampleCabinetTotalScore: Math.max(cloud.sampleCabinetTotalScore, express.sampleCabinetTotalScore ?? 0),
    breakModeOpens: Math.max(cloud.breakModeOpens, express.breakModeOpens ?? 0),
    breakModeRounds: Math.max(cloud.breakModeRounds, express.breakModeRounds ?? 0),
    breakModeTrioCompletes: Math.max(cloud.breakModeTrioCompletes, express.breakModeTrioCompletes ?? 0),
    breakModeBestTrioScore: Math.max(cloud.breakModeBestTrioScore, express.breakModeBestTrioScore ?? 0),
    fullArcadeCabinetOpens: Math.max(cloud.fullArcadeCabinetOpens, express.fullArcadeCabinetOpens ?? 0),
    fullArcadeRounds: Math.max(cloud.fullArcadeRounds, express.fullArcadeRounds ?? 0),
    cabinetOpens: mergeMaxRecord(cloud.cabinetOpens, express.cabinetOpens),
    cabinetRounds: mergeMaxRecord(cloud.cabinetRounds, express.cabinetRounds),
    cabinetBestScores: mergeMaxRecord(cloud.cabinetBestScores, express.cabinetBestScores),
    breakModeTrios: mergeMaxRecord(cloud.breakModeTrios, express.breakModeTrios),
    byMode: {
      sample_runner: Math.max(cloud.byMode.sample_runner, express.byMode?.sample_runner ?? 0),
      break_mode: Math.max(cloud.byMode.break_mode, express.byMode?.break_mode ?? 0),
      orbit_arcade: Math.max(cloud.byMode.orbit_arcade, express.byMode?.orbit_arcade ?? 0),
    },
  };
}
