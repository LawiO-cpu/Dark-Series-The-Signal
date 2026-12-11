import type { EpisodeDef, RouteId, YearKey } from '../types/game';

export type ShareCardAspect = '16:9' | '1:1' | '9:16';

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
}

interface ArtPreset {
  src: string;
  posX: number; // 0..1
  posY: number; // 0..1
  filter: string;
  tint?: string;
}

const ARTWORK = {
  cover: '/src/assets/images/cover_signal_lowpoly_1796638468982.jpg',
  riverRoad: '/src/assets/images/scene_river_road_1796638473851.jpg',
  danielsRoom: '/src/assets/images/scene_daniels_room_1796638475298.jpg',
  forestTower: '/src/assets/images/scene_forest_tower_1796638481147.jpg',
  orbitArcade: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
  temporalChamber: '/src/assets/images/scene_temporal_chamber_1796638485969.jpg',
} as const;

const ART_PRESETS: Record<string, ArtPreset> = {
  river_road: {
    src: ARTWORK.riverRoad,
    posX: 0.5,
    posY: 0.54,
    filter: 'brightness(1.04) contrast(1.06) saturate(1.08)',
  },
  daniels_room: {
    src: ARTWORK.danielsRoom,
    posX: 0.52,
    posY: 0.5,
    filter: 'brightness(1.04) contrast(1.05) saturate(1.06)',
  },
  forest_shed: {
    src: ARTWORK.forestTower,
    posX: 0.38,
    posY: 0.56,
    filter: 'brightness(1.02) contrast(1.07) saturate(1.02)',
  },
  substation: {
    src: ARTWORK.forestTower,
    posX: 0.62,
    posY: 0.42,
    filter: 'hue-rotate(14deg) brightness(0.96) contrast(1.1) saturate(0.92)',
    tint: 'rgba(112, 199, 196, 0.16)',
  },
  mill_1920: {
    src: ARTWORK.forestTower,
    posX: 0.34,
    posY: 0.58,
    filter: 'sepia(0.36) hue-rotate(-14deg) brightness(0.96) contrast(1.08)',
    tint: 'rgba(214, 155, 96, 0.16)',
  },
  tower_1920: {
    src: ARTWORK.forestTower,
    posX: 0.65,
    posY: 0.22,
    filter: 'sepia(0.28) hue-rotate(-10deg) brightness(1.02) contrast(1.1)',
    tint: 'rgba(232, 172, 78, 0.15)',
  },
  arcade: {
    src: ARTWORK.orbitArcade,
    posX: 0.5,
    posY: 0.52,
    filter: 'brightness(1.06) contrast(1.06) saturate(1.1)',
  },
  keller_study: {
    src: ARTWORK.danielsRoom,
    posX: 0.48,
    posY: 0.5,
    filter: 'hue-rotate(16deg) brightness(0.94) contrast(1.12) saturate(0.88)',
    tint: 'rgba(138, 180, 248, 0.14)',
  },
  tunnel: {
    src: ARTWORK.temporalChamber,
    posX: 0.4,
    posY: 0.58,
    filter: 'brightness(0.94) contrast(1.1) saturate(0.92)',
    tint: 'rgba(24, 38, 56, 0.22)',
  },
  temporal_door: {
    src: ARTWORK.temporalChamber,
    posX: 0.55,
    posY: 0.48,
    filter: 'hue-rotate(12deg) brightness(1.0) contrast(1.1) saturate(1.04)',
    tint: 'rgba(112, 199, 196, 0.16)',
  },
  archive: {
    src: ARTWORK.cover,
    posX: 0.56,
    posY: 0.42,
    filter: 'sepia(0.22) brightness(0.94) contrast(1.1)',
    tint: 'rgba(217, 155, 67, 0.14)',
  },
  null_room: {
    src: ARTWORK.temporalChamber,
    posX: 0.58,
    posY: 0.48,
    filter: 'hue-rotate(34deg) saturate(0.66) brightness(0.9) contrast(1.14)',
    tint: 'rgba(128, 118, 178, 0.16)',
  },
  vault_1953: {
    src: ARTWORK.temporalChamber,
    posX: 0.48,
    posY: 0.5,
    filter: 'hue-rotate(8deg) brightness(0.96) contrast(1.1)',
    tint: 'rgba(112, 199, 196, 0.18)',
  },
  bunker_2019: {
    src: ARTWORK.temporalChamber,
    posX: 0.52,
    posY: 0.48,
    filter: 'hue-rotate(20deg) brightness(0.95) contrast(1.12) saturate(0.95)',
    tint: 'rgba(138, 180, 248, 0.16)',
  },
  origin_chamber: {
    src: ARTWORK.temporalChamber,
    posX: 0.52,
    posY: 0.48,
    filter: 'brightness(1.06) contrast(1.08) saturate(1.16)',
  },
};

const ERA_ACCENT: Record<
  YearKey,
  { accent: string; secondary: string; bgTop: string; bgBot: string; label: string }
> = {
  1920: {
    accent: '#e2a85f',
    secondary: '#9dc2c2',
    bgTop: '#16110c',
    bgBot: '#090705',
    label: 'ORIGINS ARCHIVE',
  },
  1953: {
    accent: '#7cd1cc',
    secondary: '#f2c374',
    bgTop: '#0b161b',
    bgBot: '#050a0d',
    label: 'RESONANCE SURVEY',
  },
  1986: {
    accent: '#f0b354',
    secondary: '#72cbc7',
    bgTop: '#0c121d',
    bgBot: '#06080c',
    label: 'CARRIER 86.6 FM',
  },
  2019: {
    accent: '#91c0ee',
    secondary: '#7cd1cc',
    bgTop: '#0d1421',
    bgBot: '#060910',
    label: '33-YEAR CONVERGENCE',
  },
};

const DIMENSIONS: Record<ShareCardAspect, { width: number; height: number }> = {
  '16:9': { width: 1280, height: 720 },
  '1:1': { width: 1080, height: 1080 },
  '9:16': { width: 1080, height: 1920 },
};

function loadSceneImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => resolve(null), 4000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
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
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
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

function drawReticleCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  dx: 1 | -1,
  dy: 1 | -1,
  color: string
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x + dx * len, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + dy * len);
  ctx.stroke();
  ctx.restore();
}

function drawOscilloscopeTrace(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  seed: number
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.88;
  ctx.beginPath();
  const mid = y + h / 2;
  const steps = 84;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x + t * w;
    const env = Math.sin(t * Math.PI);
    const wave =
      Math.sin(t * 28 + seed * 1.1) * 0.55 +
      Math.sin(t * 59 + seed * 2.3) * 0.3 +
      Math.cos(t * 13 + seed) * 0.15;
    const py = mid + wave * (h * 0.44) * env;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();

  // Baseline hairline
  ctx.globalAlpha = 0.25;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, mid);
  ctx.lineTo(x + w, mid);
  ctx.stroke();
  ctx.restore();
}

export function buildEpisodeShareUrl(episodeId: string): string {
  if (typeof window === 'undefined') return '';
  const safeEp = encodeURIComponent(episodeId || 's1e1');
  return `${window.location.origin}${window.location.pathname}?ep=${safeEp}&ref=share`;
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
    ? `Tuned to ${episode.frequencyCode} at ${episode.locationLabel}. ${casePct}% case synchronization (${route} route).`
    : `Investigating ${episode.locationLabel} (${episode.timeLabel}) on ${episode.frequencyCode} — ${casePct}% case progress.`;
  const note = fieldNote?.trim() ? `\n"${fieldNote.trim()}"` : '';
  return `${header}\n${sub}${note}\n#Signal1986 #MysteryGame`;
}

export async function renderEpisodeShareCard(
  options: EpisodeShareCardOptions
): Promise<RenderedShareCard> {
  const {
    episode,
    playerName,
    route,
    casePct,
    achievementsUnlocked,
    totalAchievements,
    cycleCount,
    aspect,
    spoilerShield,
    fieldNote,
    currentRoomName,
  } = options;

  try {
    if (document.fonts?.ready) {
      await Promise.race([
        document.fonts.ready,
        new Promise((res) => window.setTimeout(res, 600)),
      ]);
    }
  } catch {
    // Non-fatal font fallback
  }

  const { width, height } = DIMENSIONS[aspect];
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D canvas rendering unavailable on this device.');
  }

  const era = ERA_ACCENT[episode.year] ?? ERA_ACCENT[1986];
  const preset = ART_PRESETS[episode.artTheme] ?? {
    src: ARTWORK.cover,
    posX: 0.5,
    posY: 0.45,
    filter: 'brightness(1.02) contrast(1.06)',
  };

  // 1. Base Backdrop
  const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
  baseGrad.addColorStop(0, era.bgTop);
  baseGrad.addColorStop(1, era.bgBot);
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Scene Art Backdrop (fallback gracefully if blocked/missing)
  const img = await loadSceneImage(preset.src);
  if (img) {
    ctx.save();
    try {
      ctx.filter = preset.filter;
    } catch {
      // Safari / legacy canvas without ctx.filter
    }
    drawCoverImage(ctx, img, 0, 0, width, height, preset.posX, preset.posY);
    ctx.restore();

    if (preset.tint) {
      ctx.fillStyle = preset.tint;
      ctx.fillRect(0, 0, width, height);
    }
  } else {
    // Procedural fallback atmospheric rings & mountain horizon
    ctx.save();
    ctx.strokeStyle = era.accent;
    ctx.globalAlpha = 0.2;
    for (let r = 120; r <= 440; r += 80) {
      ctx.beginPath();
      ctx.arc(width * 0.65, height * 0.38, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Editorial Vignette & Scrims (guarantees crisp legible type)
  const topScrim = ctx.createLinearGradient(0, 0, 0, height * 0.35);
  topScrim.addColorStop(0, 'rgba(6, 9, 14, 0.88)');
  topScrim.addColorStop(1, 'rgba(6, 9, 14, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, width, height * 0.35);

  const botScrimStart = aspect === '9:16' ? height * 0.36 : height * 0.28;
  const botScrim = ctx.createLinearGradient(0, botScrimStart, 0, height);
  botScrim.addColorStop(0, 'rgba(6, 9, 14, 0)');
  botScrim.addColorStop(0.45, 'rgba(6, 9, 14, 0.84)');
  botScrim.addColorStop(1, 'rgba(6, 9, 14, 0.97)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, botScrimStart, width, height - botScrimStart);

  // Subtle CRT horizontal scanlines
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
  for (let sy = 0; sy < height; sy += 4) {
    ctx.fillRect(0, sy, width, 1);
  }
  ctx.restore();

  // 4. Outer Survey Frame & Reticles
  const pad = aspect === '16:9' ? 44 : 48;
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.strokeRect(pad - 10, pad - 10, width - (pad - 10) * 2, height - (pad - 10) * 2);
  ctx.restore();

  drawReticleCorner(ctx, pad - 10, pad - 10, 26, 1, 1, era.accent);
  drawReticleCorner(ctx, width - (pad - 10), pad - 10, 26, -1, 1, era.accent);
  drawReticleCorner(ctx, pad - 10, height - (pad - 10), 26, 1, -1, era.accent);
  drawReticleCorner(ctx, width - (pad - 10), height - (pad - 10), 26, -1, -1, era.accent);

  const innerX = pad + 18;
  const innerRight = width - (pad + 18);
  const innerW = innerRight - innerX;

  // 5. Top Header Strip
  const topY = pad + 24;
  ctx.save();
  ctx.font = '600 18px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = era.accent;
  ctx.textBaseline = 'top';
  ctx.fillText(`DARK SERIES · SIGNAL 1986`, innerX, topY);

  ctx.font = '500 15px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#9fb0c2';
  ctx.fillText(
    `${episode.code} · ${episode.year} · ${era.label}`,
    innerX,
    topY + 28
  );

  // Right-side live carrier frequency badge (editorial boxed stamp, zero pill radii)
  const freqLabel = `${episode.frequencyCode}`;
  ctx.font = '700 20px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  const freqW = ctx.measureText(freqLabel).width + 32;
  ctx.fillStyle = 'rgba(8, 12, 18, 0.85)';
  ctx.strokeStyle = era.accent;
  ctx.lineWidth = 1.5;
  ctx.fillRect(innerRight - freqW, topY - 4, freqW, 42);
  ctx.strokeRect(innerRight - freqW, topY - 4, freqW, 42);
  ctx.fillStyle = '#f8fafc';
  ctx.textAlign = 'right';
  ctx.fillText(freqLabel, innerRight - 16, topY + 6);
  ctx.textAlign = 'left';

  if (spoilerShield) {
    const shieldText = 'SPOILER SHIELD ACTIVE';
    ctx.font = '600 13px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
    const sw = ctx.measureText(shieldText).width + 20;
    ctx.fillStyle = 'rgba(14, 29, 32, 0.88)';
    ctx.strokeStyle = era.secondary;
    ctx.lineWidth = 1;
    ctx.fillRect(innerRight - sw, topY + 48, sw, 26);
    ctx.strokeRect(innerRight - sw, topY + 48, sw, 26);
    ctx.fillStyle = era.secondary;
    ctx.textAlign = 'right';
    ctx.fillText(shieldText, innerRight - 10, topY + 54);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // 6. Bottom Editorial Dossier Footer
  const footerHeight = aspect === '9:16' ? 560 : aspect === '1:1' ? 420 : 292;
  const contentBottom = height - (pad + 18);
  const blockTop = contentBottom - footerHeight;

  // Hairline era divider
  ctx.save();
  ctx.fillStyle = era.accent;
  ctx.fillRect(innerX, blockTop, 96, 3);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(innerX + 96, blockTop + 1, innerW - 96, 1);

  // Location & Time sub-eyebrow
  const locText = spoilerShield
    ? `${episode.locationLabel.toUpperCase()} · ${episode.timeLabel}`
    : `${episode.locationLabel.toUpperCase()}${currentRoomName ? ` / ${currentRoomName.toUpperCase()}` : ''} · ${episode.timeLabel}`;
  ctx.font = '600 16px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = era.secondary;
  ctx.textBaseline = 'top';
  ctx.fillText(locText, innerX, blockTop + 18);

  // Episode Title
  const titleSize = aspect === '16:9' ? 56 : aspect === '1:1' ? 58 : 66;
  ctx.font = `700 ${titleSize}px "Cormorant Garamond", Georgia, "Times New Roman", serif`;
  ctx.fillStyle = '#f8fafc';
  const titleLines = wrapLines(ctx, episode.title, innerW, 2);
  let cursorY = blockTop + 46;
  for (const line of titleLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += titleSize * 1.06;
  }

  // Body Narrative / Spoiler Shield Prompt / Field Note
  cursorY += 10;
  const cleanNote = fieldNote.trim().slice(0, 96);
  const bodyCopy = cleanNote
    ? `“${cleanNote}”`
    : spoilerShield
    ? 'Signal transmission logged. Every echo in Blackwood repeats until someone listens.'
    : episode.sceneText;

  const bodySize = aspect === '9:16' ? 25 : 21;
  ctx.font = cleanNote
    ? `italic 500 ${bodySize}px "Cormorant Garamond", Georgia, serif`
    : `400 ${bodySize}px "Inter", system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = cleanNote ? '#f5d79b' : '#cbd5e1';
  const maxBodyLines = aspect === '9:16' ? 4 : aspect === '1:1' ? 3 : 2;
  const bodyLines = wrapLines(ctx, bodyCopy, innerW * (aspect === '16:9' ? 0.72 : 0.94), maxBodyLines);
  for (const line of bodyLines) {
    ctx.fillText(line, innerX, cursorY);
    cursorY += bodySize * 1.38;
  }

  // Oscilloscope trace on right side in 16:9 or centered band in vertical layouts
  if (aspect === '16:9') {
    drawOscilloscopeTrace(
      ctx,
      innerRight - 270,
      blockTop + 128,
      270,
      58,
      era.accent,
      episode.index + 1
    );
  } else {
    drawOscilloscopeTrace(
      ctx,
      innerX,
      contentBottom - 134,
      innerW,
      44,
      era.accent,
      episode.index + 1
    );
  }

  // Bottom Investigator Stats Strip
  const metaY = contentBottom - 62;
  ctx.fillStyle = 'rgba(10, 15, 23, 0.9)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.fillRect(innerX, metaY, innerW, 62);
  ctx.strokeRect(innerX, metaY, innerW, 62);

  const cells = [
    { label: 'INVESTIGATOR', value: (playerName || 'AGENT').toUpperCase().slice(0, 18) },
    { label: 'ALIGNMENT', value: route },
    { label: 'CASE SYNC', value: `${casePct}% · CYC ${Math.max(1, cycleCount)}` },
    { label: 'BADGES', value: `${achievementsUnlocked}/${totalAchievements}` },
  ];

  const cellW = innerW / cells.length;
  cells.forEach((cell, idx) => {
    const cx = innerX + idx * cellW + 16;
    if (idx > 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
      ctx.fillRect(innerX + idx * cellW, metaY + 12, 1, 38);
    }
    ctx.font = '600 11px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#7e8e9f';
    ctx.fillText(cell.label, cx, metaY + 12);

    ctx.font = '700 16px "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = idx === 1 ? era.accent : '#f1f5f9';
    ctx.fillText(cell.value, cx, metaY + 32);
  });

  ctx.restore();

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to encode PNG snapshot.'))),
      'image/png',
      0.95
    );
  });

  const filename = `signal-1986-${episode.id}-${aspect.replace(':', 'x')}.png`;
  const file = new File([blob], filename, { type: 'image/png' });
  const previewUrl = URL.createObjectURL(blob);

  return { blob, file, previewUrl, width, height, filename };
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
  const shareUrl =
    customShareUrl ?? (typeof window !== 'undefined' ? window.location.origin : undefined);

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
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw err;
      }
      // Fall through to text + url share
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

export function downloadCardPng(card: RenderedShareCard): void {
  const link = document.createElement('a');
  link.href = card.previewUrl;
  link.download = card.filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}
