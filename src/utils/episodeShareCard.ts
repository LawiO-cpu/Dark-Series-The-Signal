import coverImgUrl from '../assets/images/cover_signal_lowpoly_1796638468982.jpg';
import riverRoadImgUrl from '../assets/images/scene_river_road_1796638473851.jpg';
import danielsRoomImgUrl from '../assets/images/scene_daniels_room_1796638475298.jpg';
import forestTowerImgUrl from '../assets/images/scene_forest_tower_1796638481147.jpg';
import orbitArcadeImgUrl from '../assets/images/scene_orbit_arcade_1796638484470.jpg';
import temporalChamberImgUrl from '../assets/images/scene_temporal_chamber_1796638485969.jpg';

import type { EpisodeDef, RouteId, YearKey } from '../types/game';
import {
  buildApprovedShareUrl,
  buildExportFilename,
  buildShareCardViewModel,
  resolveShareFormatSpec,
  SEASON_VISUAL_IDENTITY,
  SHARE_COLOR_GRADES,
  validatePngBytes,
  type ShareCardAspect,
  type ShareCardRenderOptions,
  type ShareCardViewModel,
  type ShareColorGradeId,
  type ShareFormatSpec,
} from '../logic/shareStudioEngine';

export type { ShareCardAspect };

export interface EpisodeShareCardOptions {
  episode: EpisodeDef;
  playerName: string;
  route: RouteId;
  casePct: number;
  achievementsUnlocked: number;
  totalAchievements: number;
  cycleCount: number;
  aspect: ShareCardAspect;
  spoilerShield: boolean;
  fieldNote: string;
  currentRoomName?: string;
}

export interface RenderedShareCard {
  blob: Blob;
  file: File;
  previewUrl: string;
  width: number;
  height: number;
  filename: string;
  byteLength: number;
  formatId: ShareFormatSpec['id'];
  validatedPng: boolean;
  usedFallbackArtwork: boolean;
  caption: string;
}

interface ArtPreset {
  src: string;
  posX: number;
  posY: number;
  filter: string;
  tint?: string;
}

/**
 * All artwork is statically ES-imported so Vite bundles/hashes assets cleanly
 * on the same origin (eliminates production 404s, blank exports, and CORS taint).
 */
const ARTWORK = {
  cover: coverImgUrl,
  riverRoad: riverRoadImgUrl,
  danielsRoom: danielsRoomImgUrl,
  forestTower: forestTowerImgUrl,
  orbitArcade: orbitArcadeImgUrl,
  temporalChamber: temporalChamberImgUrl,
} as const;

const ART_PRESETS: Record<string, ArtPreset> = {
  river_road: { src: ARTWORK.riverRoad, posX: 0.5, posY: 0.52, filter: 'contrast(1.06) saturate(1.04)' },
  daniels_room: { src: ARTWORK.danielsRoom, posX: 0.52, posY: 0.5, filter: 'contrast(1.05) saturate(1.04)' },
  forest_shed: { src: ARTWORK.forestTower, posX: 0.38, posY: 0.55, filter: 'contrast(1.08) saturate(0.98)' },
  substation: {
    src: ARTWORK.forestTower,
    posX: 0.62,
    posY: 0.42,
    filter: 'hue-rotate(14deg) brightness(0.95) contrast(1.1) saturate(0.9)',
    tint: 'rgba(84, 178, 176, 0.16)',
  },
  mill_1920: {
    src: ARTWORK.forestTower,
    posX: 0.34,
    posY: 0.58,
    filter: 'sepia(0.38) hue-rotate(-12deg) brightness(0.96) contrast(1.08)',
    tint: 'rgba(214, 155, 96, 0.15)',
  },
  tower_1920: {
    src: ARTWORK.forestTower,
    posX: 0.64,
    posY: 0.24,
    filter: 'sepia(0.28) hue-rotate(-8deg) brightness(1.0) contrast(1.1)',
    tint: 'rgba(232, 172, 78, 0.14)',
  },
  arcade: { src: ARTWORK.orbitArcade, posX: 0.5, posY: 0.52, filter: 'contrast(1.08) saturate(1.12)' },
  keller_study: {
    src: ARTWORK.danielsRoom,
    posX: 0.48,
    posY: 0.5,
    filter: 'hue-rotate(14deg) brightness(0.92) contrast(1.12) saturate(0.86)',
    tint: 'rgba(130, 174, 232, 0.14)',
  },
  tunnel: {
    src: ARTWORK.temporalChamber,
    posX: 0.4,
    posY: 0.56,
    filter: 'brightness(0.94) contrast(1.12) saturate(0.92)',
    tint: 'rgba(20, 38, 48, 0.22)',
  },
  temporal_door: {
    src: ARTWORK.temporalChamber,
    posX: 0.55,
    posY: 0.48,
    filter: 'hue-rotate(10deg) contrast(1.1) saturate(1.04)',
    tint: 'rgba(90, 186, 180, 0.16)',
  },
  archive: {
    src: ARTWORK.cover,
    posX: 0.54,
    posY: 0.44,
    filter: 'sepia(0.18) brightness(0.92) contrast(1.1)',
    tint: 'rgba(217, 155, 67, 0.12)',
  },
  null_room: {
    src: ARTWORK.temporalChamber,
    posX: 0.58,
    posY: 0.48,
    filter: 'hue-rotate(30deg) saturate(0.66) brightness(0.9) contrast(1.14)',
    tint: 'rgba(110, 120, 170, 0.15)',
  },
  vault_1953: {
    src: ARTWORK.temporalChamber,
    posX: 0.48,
    posY: 0.5,
    filter: 'hue-rotate(8deg) brightness(0.95) contrast(1.1)',
    tint: 'rgba(96, 182, 178, 0.18)',
  },
  bunker_2019: {
    src: ARTWORK.temporalChamber,
    posX: 0.52,
    posY: 0.48,
    filter: 'hue-rotate(18deg) brightness(0.94) contrast(1.12) saturate(0.92)',
    tint: 'rgba(130, 178, 232, 0.15)',
  },
  origin_chamber: {
    src: ARTWORK.temporalChamber,
    posX: 0.52,
    posY: 0.48,
    filter: 'brightness(1.04) contrast(1.08) saturate(1.12)',
  },
};

const ERA_THEME: Record<YearKey, { accent: string; secondary: string; bgTop: string; bgBot: string }> = {
  1920: { accent: '#e2a85f', secondary: '#9ec5be', bgTop: '#16110b', bgBot: '#090705' },
  1953: { accent: '#71cbc5', secondary: '#f0be70', bgTop: '#0b171b', bgBot: '#050a0d' },
  1986: { accent: '#e8aa4f', secondary: '#6bc4be', bgTop: '#0c1421', bgBot: '#05080d' },
  2019: { accent: '#8db9e6', secondary: '#71cbc5', bgTop: '#0b1422', bgBot: '#05080f' },
};

function loadImageSafe(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    if (/^https?:\/\//i.test(src) && typeof window !== 'undefined' && !src.startsWith(window.location.origin)) {
      img.crossOrigin = 'anonymous';
    }
    const timer = window.setTimeout(() => resolve(null), 5000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img.naturalWidth > 0 ? img : null);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const words = clean.split(' ');
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines) {
    let last = lines[maxLines - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 4) {
      last = last.slice(0, -1).trimEnd();
    }
    if (words.join(' ') !== lines.join(' ')) {
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  posX: number,
  posY: number
) {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  const dr = dw / Math.max(1, dh);
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  let sx = 0;
  let sy = 0;
  if (ir > dr) {
    sw = img.naturalHeight * dr;
    sx = Math.max(0, (img.naturalWidth - sw) * posX);
  } else {
    sh = img.naturalWidth / dr;
    sy = Math.max(0, (img.naturalHeight - sh) * posY);
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawLowPolyFallbackArt(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  accent: string,
  forest: string,
  secondary: string
) {
  // Painterly faceted mountain silhouettes (Midnight blue + Forest green + Amber rim)
  ctx.save();
  const drawRidge = (pts: [number, number][], fill: string) => {
    ctx.beginPath();
    ctx.moveTo(0, h);
    pts.forEach(([px, py]) => ctx.lineTo(px * w, py * h));
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  };
  drawRidge(
    [[0, 0.62], [0.16, 0.44], [0.34, 0.56], [0.54, 0.36], [0.74, 0.51], [0.9, 0.39], [1, 0.56]],
    '#101d2b'
  );
  drawRidge(
    [[0, 0.72], [0.12, 0.58], [0.28, 0.67], [0.46, 0.52], [0.68, 0.65], [0.84, 0.54], [1, 0.68]],
    forest
  );
  // Subtle geometric glow orb
  const orb = ctx.createRadialGradient(w * 0.72, h * 0.3, w * 0.01, w * 0.72, h * 0.3, w * 0.34);
  orb.addColorStop(0, `${accent}36`);
  orb.addColorStop(0.6, `${secondary}10`);
  orb.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawTemporalMotif(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  motif: 'rings' | 'triangles' | 'coil',
  accent: string,
  secondary: string
) {
  ctx.save();
  ctx.translate(cx, cy);
  if (motif === 'rings') {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = Math.max(1.2, radius * 0.012);
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, radius * (0.4 + i * 0.22), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 0.45;
    ctx.strokeStyle = secondary;
    ctx.beginPath();
    ctx.moveTo(-radius * 1.15, 0);
    ctx.lineTo(radius * 1.15, 0);
    ctx.stroke();
  } else if (motif === 'triangles') {
    const drawTri = (r: number, rot: number, color: string, alpha: number) => {
      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.4, radius * 0.014);
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3 - Math.PI / 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    };
    drawTri(radius * 0.96, 0, accent, 0.34);
    drawTri(radius * 0.96, Math.PI, secondary, 0.28);
    drawTri(radius * 0.62, 0, '#f5d79b', 0.22);
  } else {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.34;
    ctx.lineWidth = Math.max(1.3, radius * 0.012);
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const t = i / 160;
      const ang = t * Math.PI * 7;
      const r = t * radius * 0.98;
      const px = Math.cos(ang) * r;
      const py = Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawReticleCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  dx: 1 | -1,
  dy: 1 | -1,
  color: string,
  lineW: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.beginPath();
  ctx.moveTo(x + dx * len, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + dy * len);
  ctx.stroke();
  ctx.restore();
}

function drawOscilloscope(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  seed: number,
  lineW = 2
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  const mid = y + h / 2;
  const steps = 90;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const env = Math.sin(t * Math.PI);
    const wave =
      Math.sin(t * 28 + seed * 1.1) * 0.54 +
      Math.sin(t * 59 + seed * 2.3) * 0.3 +
      Math.cos(t * 13 + seed) * 0.16;
    const px = x + t * w;
    const py = mid + wave * h * 0.42 * env;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.globalAlpha = 0.22;
  ctx.lineWidth = Math.max(1, lineW * 0.5);
  ctx.beginPath();
  ctx.moveTo(x, mid);
  ctx.lineTo(x + w, mid);
  ctx.stroke();
  ctx.restore();
}

function drawFineFrame(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  pad: number,
  accent: string,
  s: number
) {
  const m = pad - Math.round(12 * s);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, Math.round(1.2 * s));
  ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  ctx.restore();
  const len = Math.round(28 * s);
  const lw = Math.max(1.5, 2.2 * s);
  drawReticleCorner(ctx, m, m, len, 1, 1, accent, lw);
  drawReticleCorner(ctx, w - m, m, len, -1, 1, accent, lw);
  drawReticleCorner(ctx, m, h - m, len, 1, -1, accent, lw);
  drawReticleCorner(ctx, w - m, h - m, len, -1, -1, accent, lw);
}

function drawStatsRow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  stats: ShareCardViewModel['stats'],
  accent: string,
  s: number
) {
  if (stats.length === 0) return;
  ctx.save();
  ctx.fillStyle = 'rgba(7, 11, 17, 0.88)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = Math.max(1, s);
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  const cellW = w / stats.length;
  stats.forEach((cell, i) => {
    const cx = x + i * cellW + Math.round(16 * s);
    if (i > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(x + i * cellW, y + Math.round(12 * s), Math.max(1, s), h - Math.round(24 * s));
    }
    ctx.font = `500 ${Math.round(12 * s)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillStyle = '#8b9cad';
    ctx.textBaseline = 'top';
    ctx.fillText(cell.label.toUpperCase(), cx, y + Math.round(13 * s));

    ctx.font = `600 ${Math.round(19 * s)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillStyle = i === 1 ? accent : '#f2f6fa';
    const val = cell.value.length > 16 ? `${cell.value.slice(0, 15)}…` : cell.value;
    ctx.fillText(val, cx, y + Math.round(33 * s));
  });
  ctx.restore();
}

function combineFilter(base: string, gradeCss: string): string {
  return [base, gradeCss].filter(Boolean).join(' ').trim();
}

export async function waitForStudioFonts(): Promise<void> {
  try {
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((res) => window.setTimeout(res, 700)),
      ]);
    }
  } catch {
    // Graceful fallback if fonts API blocked
  }
}

export async function renderShareStudioCard(
  options: ShareCardRenderOptions
): Promise<RenderedShareCard> {
  await waitForStudioFonts();
  const format = resolveShareFormatSpec(options.format);
  const vm = buildShareCardViewModel(options);
  if (!vm.isAvailable) {
    throw new Error(vm.unavailableReason || 'This card template is not unlocked yet.');
  }

  const seasonId = SEASON_VISUAL_IDENTITY[vm.season];
  const eraTheme = ERA_THEME[vm.year] ?? ERA_THEME[1986];
  const accent = seasonId.accent;
  const secondary = seasonId.secondary;
  const grade =
    SHARE_COLOR_GRADES.find((g) => g.id === options.colorGrade) ?? SHARE_COLOR_GRADES[0];

  const { width, height, safePad, archetype } = format;
  const s = archetype === 'wallpaper' ? width / 1920 : 1;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  if (canvas.width !== width || canvas.height !== height) {
    throw new Error(
      `Browser could not allocate a ${width}×${height} canvas. Try 1920×1080 wallpaper on mobile.`
    );
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas rendering is unavailable on this browser.');
  }

  // 1. Base gradient backdrop (midnight blue + forest undertone)
  const bg = ctx.createLinearGradient(0, 0, width * 0.4, height);
  bg.addColorStop(0, seasonId.bgTop);
  bg.addColorStop(0.55, eraTheme.bgTop);
  bg.addColorStop(1, seasonId.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // 2. Load artwork (custom Photo Mode capture OR Vite-bundled local asset)
  const preset = ART_PRESETS[vm.artTheme] ?? {
    src: ARTWORK.cover,
    posX: 0.5,
    posY: 0.46,
    filter: 'contrast(1.06)',
  };
  const customSrc = vm.customImageSrc ?? null;
  const img = await loadImageSafe(customSrc || preset.src);
  const usedFallbackArtwork = !img;

  const drawArtworkRegion = (dx: number, dy: number, dw: number, dh: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.rect(dx, dy, dw, dh);
    ctx.clip();
    if (img) {
      try {
        ctx.filter = customSrc ? grade.cssFilter : combineFilter(preset.filter, grade.cssFilter);
      } catch {
        // Legacy browsers without ctx.filter
      }
      drawCoverImage(ctx, img, dx, dy, dw, dh, preset.posX, preset.posY);
      ctx.filter = 'none';
      if (!customSrc && preset.tint) {
        ctx.fillStyle = preset.tint;
        ctx.fillRect(dx, dy, dw, dh);
      }
      if (grade.tintRgba) {
        ctx.fillStyle = grade.tintRgba;
        ctx.fillRect(dx, dy, dw, dh);
      }
    } else {
      drawLowPolyFallbackArt(ctx, width, height, accent, seasonId.forest, secondary);
    }
    ctx.restore();
  };

  // Subtle horizontal scanlines helper (kept delicate so art stays razor crisp)
  const drawSubtleGrain = () => {
    if (archetype === 'wallpaper' && format.isHighRes) return;
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
    for (let y = 0; y < height; y += 5) {
      ctx.fillRect(0, y, width, 1);
    }
    ctx.restore();
  };

  const innerX = safePad + Math.round(18 * s);
  const innerRight = width - safePad - Math.round(18 * s);
  const innerW = innerRight - innerX;
  const seed = vm.season * 3 + vm.year % 7;

  // =========================================================================
  // PURPOSE-BUILT COMPOSITIONS FOR EACH FORMAT ARCHETYPE
  // =========================================================================

  if (archetype === 'portrait') {
    // 1080 × 1350 — Museum Monograph Split (top 58% clean art, bottom 42% editorial matte)
    const artH = Math.round(height * 0.58);
    drawArtworkRegion(0, 0, width, artH);
    const fade = ctx.createLinearGradient(0, artH - 180, 0, artH);
    fade.addColorStop(0, 'rgba(6, 10, 16, 0)');
    fade.addColorStop(1, '#070b12');
    ctx.fillStyle = fade;
    ctx.fillRect(0, artH - 180, width, 180);

    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, artH, width, height - artH);

    drawTemporalMotif(ctx, width - 190, artH + 220, 175, vm.motif, accent, secondary);
    drawSubtleGrain();
    drawFineFrame(ctx, width, height, safePad, accent, 1);

    if (options.showLabels) {
      ctx.save();
      ctx.font = '600 17px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = accent;
      ctx.textBaseline = 'top';
      ctx.fillText(vm.eyebrow, innerX, safePad + 16);
      drawStampBox(ctx, innerRight, safePad + 10, vm.stamp, accent, 1);
      ctx.restore();
    }

    let y = artH + 34;
    ctx.fillStyle = accent;
    ctx.fillRect(innerX, y, 88, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(innerX + 88, y + 1, innerW - 88, 1);
    y += 26;

    if (options.showLabels) {
      ctx.font = '500 16px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = secondary;
      ctx.textBaseline = 'top';
      ctx.fillText(vm.subtitle, innerX, y);
      y += 34;
    }

    ctx.font = '700 66px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = '#f8fafc';
    const titleLines = wrapLines(ctx, vm.title, innerW - 24, 2);
    for (const line of titleLines) {
      ctx.fillText(line, innerX, y);
      y += 70;
    }
    y += 14;

    ctx.font = '400 23px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const bodyLines = wrapLines(ctx, vm.body, innerW - 40, 3);
    for (const line of bodyLines) {
      ctx.fillText(line, innerX, y);
      y += 33;
    }

    const footY = height - safePad - 28;
    if (vm.stats.length > 0) {
      drawStatsRow(ctx, innerX, footY - 96, innerW, 68, vm.stats, accent, 1);
    } else {
      drawOscilloscope(ctx, innerX, footY - 82, innerW, 44, accent, seed, 2);
    }
    drawFooterBrand(ctx, innerX, innerRight, footY, vm.footerLeft, vm.footerRight, '#8c9fb3', 1);
  } else if (archetype === 'story') {
    // 1080 × 1920 — Vertical Mobile Story (safe zones top 160px / bottom 140px clear of OS UI)
    drawArtworkRegion(0, 0, width, height);
    const topScrim = ctx.createLinearGradient(0, 0, 0, 480);
    topScrim.addColorStop(0, 'rgba(5, 8, 13, 0.88)');
    topScrim.addColorStop(1, 'rgba(5, 8, 13, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, width, 480);

    const botScrim = ctx.createLinearGradient(0, 760, 0, height);
    botScrim.addColorStop(0, 'rgba(5, 8, 13, 0)');
    botScrim.addColorStop(0.45, 'rgba(5, 8, 13, 0.86)');
    botScrim.addColorStop(1, 'rgba(5, 8, 13, 0.98)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, 760, width, height - 760);

    drawTemporalMotif(ctx, width * 0.5, 560, 260, vm.motif, accent, secondary);
    drawSubtleGrain();
    drawFineFrame(ctx, width, height, safePad, accent, 1);

    const topY = 172;
    if (options.includeBranding) {
      ctx.font = '600 18px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = accent;
      ctx.textBaseline = 'top';
      ctx.fillText('DARK SERIES · SIGNAL 1986', innerX, topY);
    }
    if (options.showLabels) {
      ctx.font = '500 17px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = '#c0cfdf';
      ctx.textBaseline = 'top';
      ctx.fillText(vm.eyebrow, innerX, topY + 34);
      drawStampBox(ctx, innerRight, topY + 4, vm.stamp, accent, 1);
    }

    const botSafe = height - 160;
    let y = vm.stats.length > 0 ? botSafe - 470 : botSafe - 390;
    ctx.fillStyle = accent;
    ctx.fillRect(innerX, y, 108, 4);
    y += 28;

    if (options.showLabels) {
      ctx.font = '500 20px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = secondary;
      ctx.textBaseline = 'top';
      ctx.fillText(vm.subtitle, innerX, y);
      y += 40;
    }

    ctx.font = '700 80px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = '#f8fafc';
    const titleLines = wrapLines(ctx, vm.title, innerW, 2);
    for (const line of titleLines) {
      ctx.fillText(line, innerX, y);
      y += 84;
    }
    y += 18;

    ctx.font = '400 26px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#d4dde8';
    const bodyLines = wrapLines(ctx, vm.body, innerW, 4);
    for (const line of bodyLines) {
      ctx.fillText(line, innerX, y);
      y += 38;
    }

    drawOscilloscope(ctx, innerX, botSafe - 165, innerW, 48, accent, seed, 2.2);
    if (vm.stats.length > 0) {
      drawStatsRow(ctx, innerX, botSafe - 102, innerW, 72, vm.stats, accent, 1);
    }
    drawFooterBrand(ctx, innerX, innerRight, botSafe - 6, vm.footerLeft, vm.footerRight, '#8b9cad', 1);
  } else if (archetype === 'og') {
    // 1200 × 630 — High-Impact Open Graph Social Preview Card (split editorial, ultra-legible at small sizes)
    const artW = Math.round(width * 0.56);
    drawArtworkRegion(width - artW, 0, artW, height);

    const sideFade = ctx.createLinearGradient(width - artW - 20, 0, width - artW + 240, 0);
    sideFade.addColorStop(0, '#070b12');
    sideFade.addColorStop(0.5, 'rgba(7, 11, 18, 0.78)');
    sideFade.addColorStop(1, 'rgba(7, 11, 18, 0)');
    ctx.fillStyle = sideFade;
    ctx.fillRect(width - artW - 20, 0, 260, height);

    ctx.fillStyle = '#070b12';
    ctx.fillRect(0, 0, width - artW, height);

    drawTemporalMotif(ctx, width - artW * 0.45, height * 0.5, 220, vm.motif, accent, secondary);
    drawSubtleGrain();
    drawFineFrame(ctx, width, height, safePad, accent, 1);

    const textW = Math.round(width * 0.5);
    let y = safePad + 28;
    if (options.includeBranding) {
      ctx.font = '600 16px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = accent;
      ctx.textBaseline = 'top';
      ctx.fillText('DARK SERIES · SIGNAL 1986', innerX, y);
      y += 40;
    }

    ctx.fillStyle = accent;
    ctx.fillRect(innerX, y, 72, 3);
    y += 28;

    if (options.showLabels) {
      ctx.font = '500 16px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = secondary;
      ctx.fillText(vm.eyebrow, innerX, y);
      y += 38;
    }

    ctx.font = '700 62px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = '#f8fafc';
    const titleLines = wrapLines(ctx, vm.title, textW, 2);
    for (const line of titleLines) {
      ctx.fillText(line, innerX, y);
      y += 66;
    }
    y += 14;

    ctx.font = '400 21px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const bodyLines = wrapLines(ctx, vm.body, textW, 3);
    for (const line of bodyLines) {
      ctx.fillText(line, innerX, y);
      y += 30;
    }

    const footY = height - safePad - 26;
    drawOscilloscope(ctx, innerX, footY - 58, textW * 0.85, 36, accent, seed, 2);
    if (options.showLabels) {
      drawStampBox(ctx, innerRight, safePad + 20, vm.stamp, accent, 0.95);
    }
    drawFooterBrand(ctx, innerX, innerRight, footY, vm.footerLeft, vm.footerRight, '#8c9fb3', 1);
  } else if (archetype === 'wallpaper') {
    // 1920 × 1080 Full HD & 3840 × 2160 4K UHD Wallpaper — Clean full-bleed art, subtle title plate
    drawArtworkRegion(0, 0, width, height);
    const botLeftVignette = ctx.createRadialGradient(
      width * 0.16,
      height * 0.88,
      width * 0.04,
      width * 0.25,
      height * 0.82,
      width * 0.62
    );
    botLeftVignette.addColorStop(0, 'rgba(5, 8, 13, 0.82)');
    botLeftVignette.addColorStop(1, 'rgba(5, 8, 13, 0)');
    ctx.fillStyle = botLeftVignette;
    ctx.fillRect(0, 0, width, height);

    drawTemporalMotif(ctx, width * 0.78, height * 0.42, 260 * s, vm.motif, accent, secondary);
    drawFineFrame(ctx, width, height, safePad, accent, s);

    if (options.showLabels || options.includeBranding) {
      const botY = height - safePad - Math.round(28 * s);
      let cursorY = botY - Math.round(vm.stats.length > 0 ? 290 * s : 210 * s);
      if (options.includeBranding) {
        ctx.font = `600 ${Math.round(20 * s)}px "IBM Plex Mono", ui-monospace, monospace`;
        ctx.fillStyle = accent;
        ctx.textBaseline = 'top';
        ctx.fillText('DARK SERIES · SIGNAL 1986', innerX, cursorY);
        cursorY += Math.round(36 * s);
      }
      if (options.showLabels) {
        ctx.font = `700 ${Math.round(84 * s)}px "Cormorant Garamond", Georgia, serif`;
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(wrapLines(ctx, vm.title, width * 0.62, 1)[0] || vm.title, innerX, cursorY);
        cursorY += Math.round(92 * s);

        ctx.font = `500 ${Math.round(20 * s)}px "IBM Plex Mono", ui-monospace, monospace`;
        ctx.fillStyle = secondary;
        ctx.fillText(`${vm.eyebrow}  ·  ${vm.locationLabel}`, innerX, cursorY);
      }
      if (vm.stats.length > 0) {
        drawStatsRow(
          ctx,
          innerX,
          botY - Math.round(78 * s),
          Math.min(innerW, Math.round(920 * s)),
          Math.round(68 * s),
          vm.stats,
          accent,
          s
        );
      }
      drawOscilloscope(
        ctx,
        innerRight - Math.round(360 * s),
        botY - Math.round(52 * s),
        Math.round(360 * s),
        Math.round(48 * s),
        accent,
        seed,
        2.5 * s
      );
    }
  } else if (archetype === 'square') {
    // 1080 × 1080 — Collectible Gallery Square Print
    drawArtworkRegion(0, 0, width, height);
    const topScrim = ctx.createLinearGradient(0, 0, 0, 260);
    topScrim.addColorStop(0, 'rgba(5, 8, 13, 0.88)');
    topScrim.addColorStop(1, 'rgba(5, 8, 13, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, width, 260);

    const botScrim = ctx.createLinearGradient(0, 380, 0, height);
    botScrim.addColorStop(0, 'rgba(5, 8, 13, 0)');
    botScrim.addColorStop(0.5, 'rgba(5, 8, 13, 0.88)');
    botScrim.addColorStop(1, 'rgba(5, 8, 13, 0.98)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, 380, width, height - 380);

    drawTemporalMotif(ctx, width * 0.78, height * 0.34, 155, vm.motif, accent, secondary);
    drawSubtleGrain();
    drawFineFrame(ctx, width, height, safePad, accent, 1);

    if (options.showLabels) {
      ctx.font = '600 17px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = accent;
      ctx.textBaseline = 'top';
      ctx.fillText(vm.eyebrow, innerX, safePad + 18);
      drawStampBox(ctx, innerRight, safePad + 12, vm.stamp, accent, 1);
    }

    const botY = height - safePad - 22;
    let y = vm.stats.length > 0 ? botY - 385 : botY - 305;
    ctx.fillStyle = accent;
    ctx.fillRect(innerX, y, 88, 3);
    y += 22;

    if (options.showLabels) {
      ctx.font = '500 17px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = secondary;
      ctx.textBaseline = 'top';
      ctx.fillText(vm.subtitle, innerX, y);
      y += 32;
    }

    ctx.font = '700 62px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = '#f8fafc';
    const titleLines = wrapLines(ctx, vm.title, innerW, 2);
    for (const line of titleLines) {
      ctx.fillText(line, innerX, y);
      y += 66;
    }
    y += 12;

    ctx.font = '400 22px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const bodyLines = wrapLines(ctx, vm.body, innerW - 30, 3);
    for (const line of bodyLines) {
      ctx.fillText(line, innerX, y);
      y += 31;
    }

    if (vm.stats.length > 0) {
      drawStatsRow(ctx, innerX, botY - 94, innerW, 68, vm.stats, accent, 1);
    } else {
      drawOscilloscope(ctx, innerX, botY - 76, innerW, 40, accent, seed, 2);
    }
    drawFooterBrand(ctx, innerX, innerRight, botY, vm.footerLeft, vm.footerRight, '#8c9fb3', 1);
  } else {
    // 1200 × 675 — Cinematic Landscape Card
    drawArtworkRegion(0, 0, width, height);
    const topScrim = ctx.createLinearGradient(0, 0, 0, 210);
    topScrim.addColorStop(0, 'rgba(5, 8, 13, 0.86)');
    topScrim.addColorStop(1, 'rgba(5, 8, 13, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, width, 210);

    const botScrim = ctx.createLinearGradient(0, 190, 0, height);
    botScrim.addColorStop(0, 'rgba(5, 8, 13, 0)');
    botScrim.addColorStop(0.55, 'rgba(5, 8, 13, 0.86)');
    botScrim.addColorStop(1, 'rgba(5, 8, 13, 0.98)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, 190, width, height - 190);

    drawTemporalMotif(ctx, width - 220, height * 0.42, 165, vm.motif, accent, secondary);
    drawSubtleGrain();
    drawFineFrame(ctx, width, height, safePad, accent, 1);

    if (options.showLabels) {
      ctx.font = '600 16px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = accent;
      ctx.textBaseline = 'top';
      ctx.fillText(vm.eyebrow, innerX, safePad + 16);
      drawStampBox(ctx, innerRight, safePad + 10, vm.stamp, accent, 1);
    }

    const botY = height - safePad - 20;
    let y = vm.stats.length > 0 ? botY - 295 : botY - 225;
    ctx.fillStyle = accent;
    ctx.fillRect(innerX, y, 86, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(innerX + 86, y + 1, innerW - 86, 1);
    y += 18;

    if (options.showLabels) {
      ctx.font = '500 16px "IBM Plex Mono", ui-monospace, monospace';
      ctx.fillStyle = secondary;
      ctx.textBaseline = 'top';
      ctx.fillText(vm.subtitle, innerX, y);
      y += 28;
    }

    ctx.font = '700 58px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = '#f8fafc';
    const titleLines = wrapLines(ctx, vm.title, innerW * 0.78, 2);
    for (const line of titleLines) {
      ctx.fillText(line, innerX, y);
      y += 61;
    }
    y += 8;

    ctx.font = '400 20px "DM Sans", system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    const bodyLines = wrapLines(ctx, vm.body, innerW * 0.7, 2);
    for (const line of bodyLines) {
      ctx.fillText(line, innerX, y);
      y += 28;
    }

    drawOscilloscope(ctx, innerRight - 270, botY - (vm.stats.length > 0 ? 158 : 96), 270, 52, accent, seed, 2);

    if (vm.stats.length > 0) {
      drawStatsRow(ctx, innerX, botY - 92, innerW, 66, vm.stats, accent, 1);
    }
    drawFooterBrand(ctx, innerX, innerRight, botY, vm.footerLeft, vm.footerRight, '#8c9fb3', 1);
  }

  // Encode PNG with graceful mobile memory guard
  let blob: Blob;
  try {
    blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) =>
          b && b.size > 0
            ? resolve(b)
            : reject(
                new Error(
                  `Unable to encode ${width}×${height} PNG on this device. Try a smaller format.`
                )
              ),
        'image/png',
        0.96
      );
    });
  } finally {
    // Release backing store immediately to prevent mobile memory pressure
    canvas.width = 0;
    canvas.height = 0;
  }

  const headBytes = new Uint8Array(await blob.slice(0, 64).arrayBuffer());
  const validation = validatePngBytes(headBytes);
  const filename = buildExportFilename(vm.template, vm.filenameSlug, format);
  const file = new File([blob], filename, { type: 'image/png' });
  const previewUrl = URL.createObjectURL(blob);

  return {
    blob,
    file,
    previewUrl,
    width,
    height,
    filename,
    byteLength: blob.size,
    formatId: format.id,
    validatedPng: validation.valid && validation.width === width && validation.height === height,
    usedFallbackArtwork,
    caption: vm.shareableCaption,
  };
}

function drawStampBox(
  ctx: CanvasRenderingContext2D,
  rightX: number,
  topY: number,
  label: string,
  accent: string,
  s: number
) {
  ctx.save();
  ctx.font = `600 ${Math.round(16 * s)}px "IBM Plex Mono", ui-monospace, monospace`;
  const padX = Math.round(14 * s);
  const boxH = Math.round(36 * s);
  const w = ctx.measureText(label).width + padX * 2;
  ctx.fillStyle = 'rgba(7, 11, 17, 0.88)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1, 1.4 * s);
  ctx.fillRect(rightX - w, topY, w, boxH);
  ctx.strokeRect(rightX - w, topY, w, boxH);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rightX - padX, topY + boxH / 2 + 1);
  ctx.restore();
}

function drawFooterBrand(
  ctx: CanvasRenderingContext2D,
  leftX: number,
  rightX: number,
  y: number,
  leftText: string,
  rightText: string,
  color: string,
  s: number
) {
  if (!leftText && !rightText) return;
  ctx.save();
  ctx.font = `500 ${Math.round(14 * s)}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.fillStyle = color;
  ctx.textBaseline = 'bottom';
  if (leftText) {
    ctx.textAlign = 'left';
    ctx.fillText(leftText, leftX, y);
  }
  if (rightText) {
    ctx.textAlign = 'right';
    ctx.fillText(rightText, rightX, y);
  }
  ctx.restore();
}

/** Legacy compatibility wrapper so any existing episode-only callers stay operational. */
export async function renderEpisodeShareCard(
  options: EpisodeShareCardOptions
): Promise<RenderedShareCard> {
  const format = resolveShareFormatSpec(options.aspect);
  const dummyState = {
    playerName: options.playerName,
    completedEpisodes: [],
    unlockedAchievements: Array.from({ length: options.achievementsUnlocked }, (_, i) => `ach_${i}`),
    unlockedEndings: [],
    discoveredEvidence: [],
    discoveredLinks: [],
    confirmedTheories: [],
    cycleCount: options.cycleCount,
    arcade: {
      scores: {
        maze: 0,
        runner: 0,
        breakout: 0,
        pong: 0,
        snake: 0,
        fisher: 0,
        defender: 0,
        nullascii: 0,
        drive: 0,
      },
      gamesPlayed: 0,
    },
    unlockedArcadeSecrets: [],
    stats: { trust: 50, fear: 20, evidence: options.casePct, paradox: 10 },
  } as unknown as ShareCardRenderOptions['state'];

  return renderShareStudioCard({
    template: 'episode',
    format: format.id,
    state: dummyState,
    episode: options.episode,
    currentRoomName: options.currentRoomName,
    includeSpoilers: !options.spoilerShield,
    includeStats: true,
    includeBranding: true,
    showLabels: true,
    colorGrade: 'noir_original' as ShareColorGradeId,
    fieldNote: options.fieldNote,
  });
}

export function buildEpisodeShareUrl(episodeId: string): string {
  return buildApprovedShareUrl(episodeId);
}

export function buildEpisodeShareText(opts: {
  episode: EpisodeDef;
  route: RouteId;
  casePct: number;
  spoilerShield: boolean;
  fieldNote?: string;
}): string {
  const { episode, route, casePct, spoilerShield, fieldNote } = opts;
  const header = `SIGNAL 1986 · ${episode.code} (${episode.year}) — ${episode.title}`;
  const sub = spoilerShield
    ? `${episode.locationLabel} · ${episode.frequencyCode}`
    : `Investigating ${episode.locationLabel} (${episode.timeLabel}) on ${episode.frequencyCode} · ${casePct}% sync (${route}).`;
  const note = fieldNote?.trim() ? `\n"${fieldNote.trim()}"` : '';
  return `${header}\n${sub}${note}\n#Signal1986 #IndieMystery`;
}

export function canNativeShareFiles(file?: File): boolean {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  if (!file || typeof navigator.canShare !== 'function') {
    return true;
  }
  try {
    return navigator.canShare({ files: [file] });
  } catch {
    return true;
  }
}

export async function shareCardToApps(
  card: RenderedShareCard,
  shareText: string,
  title: string,
  customShareUrl?: string
): Promise<'shared' | 'text_only_shared' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  const approvedUrl =
    customShareUrl !== undefined ? customShareUrl : buildApprovedShareUrl('s1e1');
  const shareUrl = approvedUrl || undefined;

  if (typeof navigator.canShare === 'function') {
    try {
      if (navigator.canShare({ files: [card.file] })) {
        await navigator.share({
          files: [card.file],
          title,
          text: shareUrl ? `${shareText}\n${shareUrl}` : shareText,
        });
        return 'shared';
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') throw err;
    }
  }

  await navigator.share({
    title,
    text: shareText,
    ...(shareUrl ? { url: shareUrl } : {}),
  });
  return 'text_only_shared';
}

export async function copyCardImageToClipboard(blob: Blob): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.clipboard ||
    typeof navigator.clipboard.write !== 'function' ||
    typeof ClipboardItem === 'undefined'
  ) {
    return false;
  }
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Reliable cross-platform & mobile PNG download:
 * Creates a fresh object URL, clicks anchor, delays revoke for iOS Safari / Android Chrome.
 */
export function downloadCardPng(card: RenderedShareCard): { ok: boolean; reason?: string } {
  try {
    if (!card.blob || card.blob.size === 0) {
      return { ok: false, reason: 'Rendered PNG buffer is empty.' };
    }
    const url = URL.createObjectURL(card.blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = card.filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => {
      try {
        URL.revokeObjectURL(url);
      } catch {
        // Ignore cleanup failure
      }
    }, 3000);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Download failed on this browser.',
    };
  }
}
