import type { Hotspot } from '../types/game';
import type { AmbientPropDef } from '../data/environmentConfig';
import type {
  ExplorationSceneDef,
  SceneExitDef,
  SurfaceMaterial,
} from '../types/exploration';

export interface DepthMetrics {
  screenYPct: number;
  scale: number;
  zIndex: number;
}

export type ExplorationTarget =
  | {
      kind: 'hotspot';
      id: string;
      x: number;
      depth: number;
      screenY: number;
      label: string;
      done: boolean;
      needsLamp: boolean;
      hs: Hotspot;
    }
  | {
      kind: 'prop';
      id: string;
      x: number;
      depth: number;
      screenY: number;
      label: string;
      prop: AmbientPropDef;
    }
  | {
      kind: 'npc';
      id: string;
      x: number;
      depth: number;
      screenY: number;
      label: string;
    }
  | {
      kind: 'puzzle';
      id: string;
      x: number;
      depth: number;
      screenY: number;
      label: string;
    }
  | {
      kind: 'exit';
      id: string;
      x: number;
      depth: number;
      screenY: number;
      label: string;
      exit: SceneExitDef;
    };

export function clampToWalkableCorridors(
  scene: ExplorationSceneDef,
  rawX: number,
  rawDepth: number,
  prevX?: number,
  prevDepth?: number
): { x: number; depth: number; surface: SurfaceMaterial } {
  const corridors = scene.corridors;
  if (corridors.length === 0) {
    return {
      x: Math.max(4, Math.min(96, rawX)),
      depth: Math.max(0, Math.min(1, rawDepth)),
      surface: 'earth',
    };
  }

  // Pick nearest corridor if multiple bands exist
  let best = corridors[0];
  let bestDist = Infinity;
  for (const c of corridors) {
    const cx = Math.max(c.minX, Math.min(c.maxX, rawX));
    const cd = Math.max(c.minDepth, Math.min(c.maxDepth, rawDepth));
    const d = Math.hypot(cx - rawX, (cd - rawDepth) * 40);
    if (d < bestDist) {
      bestDist = d;
      best = c;
    }
  }

  let x = Math.max(best.minX, Math.min(best.maxX, rawX));
  let depth = Math.max(best.minDepth, Math.min(best.maxDepth, rawDepth));

  // Push outside any rectangular collision obstacles cleanly
  for (const obs of scene.obstacles) {
    if (x > obs.minX && x < obs.maxX && depth > obs.minDepth && depth < obs.maxDepth) {
      if (prevX !== undefined && (prevX <= obs.minX || prevX >= obs.maxX)) {
        x = prevX <= obs.minX ? obs.minX : obs.maxX;
      } else if (prevDepth !== undefined && (prevDepth <= obs.minDepth || prevDepth >= obs.maxDepth)) {
        depth = prevDepth <= obs.minDepth ? obs.minDepth : obs.maxDepth;
      } else {
        const dLeft = Math.abs(x - obs.minX);
        const dRight = Math.abs(obs.maxX - x);
        const dBack = Math.abs(depth - obs.minDepth) * 25;
        const dFront = Math.abs(obs.maxDepth - depth) * 25;
        const m = Math.min(dLeft, dRight, dBack, dFront);
        if (m === dLeft) x = obs.minX;
        else if (m === dRight) x = obs.maxX;
        else if (m === dBack) depth = obs.minDepth;
        else depth = obs.maxDepth;
      }
    }
  }

  return { x, depth, surface: best.surface };
}

export function computeDepthMetrics(scene: ExplorationSceneDef, depth: number): DepthMetrics {
  const d = Math.max(0, Math.min(1, depth));
  const screenYPct = scene.groundHorizonPct + d * scene.depthSpanPct;
  const scale = scene.minScale + d * (scene.maxScale - scene.minScale);
  const zIndex = 16 + Math.round(d * 10);
  return { screenYPct, scale, zIndex };
}

export function screenYToDepth(scene: ExplorationSceneDef, viewYPct: number): number {
  const span = Math.max(1, scene.depthSpanPct);
  const raw = (viewYPct - scene.groundHorizonPct) / span;
  return Math.max(0.08, Math.min(0.95, raw));
}

/**
 * Exact Liang–Barsky / slab segment-vs-AABB intersection test in normalized
 * corridor coordinates so diagonal paths only detour when they genuinely
 * intersect an obstacle (with optional player-radius margin).
 */
export function segmentIntersectsObstacle(
  ax: number,
  ad: number,
  bx: number,
  bd: number,
  obs: { minX: number; maxX: number; minDepth: number; maxDepth: number },
  marginX = 0.6,
  marginDepth = 0.025
): boolean {
  const minX = obs.minX - marginX;
  const maxX = obs.maxX + marginX;
  const minD = obs.minDepth - marginDepth;
  const maxD = obs.maxDepth + marginDepth;

  const dx = bx - ax;
  const dd = bd - ad;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ax < minX || ax > maxX) return false;
  } else {
    const inv = 1 / dx;
    let t1 = (minX - ax) * inv;
    let t2 = (maxX - ax) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dd) < 1e-6) {
    if (ad < minD || ad > maxD) return false;
  } else {
    const inv = 1 / dd;
    let t1 = (minD - ad) * inv;
    let t2 = (maxD - ad) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= tMin;
}

export function findNavigationPath(
  scene: ExplorationSceneDef,
  start: { x: number; depth: number },
  goal: { x: number; depth: number }
): { x: number; depth: number }[] {
  const clampedGoal = clampToWalkableCorridors(scene, goal.x, goal.depth);
  // If direct line of sight does not genuinely intersect any obstacle, walk directly
  const crossesObstacle = scene.obstacles.some((obs) =>
    segmentIntersectsObstacle(start.x, start.depth, clampedGoal.x, clampedGoal.depth, obs)
  );

  if (!crossesObstacle || scene.navNodes.length === 0) {
    return [{ x: clampedGoal.x, depth: clampedGoal.depth }];
  }

  // Shortest path over navNodes via Dijkstra
  const nodes = scene.navNodes;
  const findClosest = (pt: { x: number; depth: number }) => {
    let bestId = nodes[0].id;
    let bestD = Infinity;
    for (const n of nodes) {
      const d = Math.hypot(n.x - pt.x, (n.depth - pt.depth) * 28);
      if (d < bestD) {
        bestD = d;
        bestId = n.id;
      }
    }
    return bestId;
  };

  const startId = findClosest(start);
  const goalId = findClosest(clampedGoal);
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const dist = new Map<string, number>();
  const prev = new Map<string, string>();
  const unvisited = new Set(nodes.map((n) => n.id));

  nodes.forEach((n) => dist.set(n.id, Infinity));
  dist.set(startId, 0);

  while (unvisited.size > 0) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of unvisited) {
      const d = dist.get(id) ?? Infinity;
      if (d < best) {
        best = d;
        u = id;
      }
    }
    if (!u || best === Infinity || u === goalId) break;
    unvisited.delete(u);

    const nodeU = nodeById.get(u);
    if (!nodeU) continue;
    for (const v of nodeU.neighbors) {
      if (!unvisited.has(v)) continue;
      const nodeV = nodeById.get(v);
      if (!nodeV) continue;
      const edgeCost = Math.hypot(nodeV.x - nodeU.x, (nodeV.depth - nodeU.depth) * 28);
      const alt = best + edgeCost;
      if (alt < (dist.get(v) ?? Infinity)) {
        dist.set(v, alt);
        prev.set(v, u);
      }
    }
  }

  if (goalId !== startId && !prev.has(goalId)) {
    return [{ x: start.x, depth: start.depth }];
  }

  const chain: { x: number; depth: number }[] = [];
  let cur: string | undefined = goalId;
  while (cur) {
    const n = nodeById.get(cur);
    if (n) chain.unshift({ x: n.x, depth: n.depth });
    if (cur === startId) break;
    cur = prev.get(cur);
  }
  chain.push({ x: clampedGoal.x, depth: clampedGoal.depth });
  return chain;
}

export function findActiveExit(
  scene: ExplorationSceneDef,
  x: number,
  depth: number
): SceneExitDef | null {
  for (const ex of scene.exits) {
    const dMin = ex.triggerDepthMin ?? 0;
    const dMax = ex.triggerDepthMax ?? 1;
    if (x >= ex.triggerXMin && x <= ex.triggerXMax && depth >= dMin && depth <= dMax) {
      return ex;
    }
  }
  return null;
}

export function resolveExitSpawn(
  targetScene: ExplorationSceneDef,
  fromRoomId: string
): { x: number; depth: number; facing: 'left' | 'right' } {
  const matchingExit = targetScene.exits.find((ex) => ex.targetRoomId === fromRoomId);
  if (matchingExit) {
    return matchingExit.spawnOnReturn;
  }
  return targetScene.defaultSpawn;
}

export function findNearestInteractable(
  targets: ExplorationTarget[],
  playerX: number,
  playerDepth: number,
  aimWorld?: { x: number; y: number },
  flashlightOn?: boolean
): ExplorationTarget | null {
  let best: { target: ExplorationTarget; score: number } | null = null;

  for (const t of targets) {
    const dx = Math.abs(t.x - playerX);
    const dd = Math.abs(t.depth - playerDepth) * 10;
    const dist = Math.hypot(dx, dd);

    const maxRange =
      t.kind === 'exit'
        ? 8.5
        : t.kind === 'npc'
        ? 14
        : 12;

    const beamDist =
      aimWorld ? Math.hypot(t.x - aimWorld.x, t.screenY - aimWorld.y) : Infinity;

    const beamInspect =
      t.kind === 'hotspot' &&
      Boolean(flashlightOn) &&
      t.screenY <= 56 &&
      beamDist <= 14 &&
      dx <= 28;

    if (dist <= maxRange || beamInspect) {
      const score = beamInspect && dist > maxRange ? beamDist * 0.9 : dist;
      if (!best || score < best.score) {
        best = { target: t, score };
      }
    }
  }

  return best?.target ?? null;
}
