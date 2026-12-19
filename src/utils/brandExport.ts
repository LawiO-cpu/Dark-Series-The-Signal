import keyLandscapeUrl from '../assets/images/key_art_landscape_1797657941973.jpg';
import keyPortraitUrl from '../assets/images/key_art_portrait_1797657943182.jpg';
import keySquareUrl from '../assets/images/key_art_square_1797657943329.jpg';
import keyCoilUrl from '../assets/images/key_art_temporal_coil_1797657943396.jpg';
import coverSignalUrl from '../assets/images/cover_signal_lowpoly_1796638468982.jpg';
import riverRoadUrl from '../assets/images/scene_river_road_1796638473851.jpg';
import danielsRoomUrl from '../assets/images/scene_daniels_room_1796638475298.jpg';
import forestTowerUrl from '../assets/images/scene_forest_tower_1796638481147.jpg';
import orbitArcadeUrl from '../assets/images/scene_orbit_arcade_1796638484470.jpg';
import temporalChamberUrl from '../assets/images/scene_temporal_chamber_1796638485969.jpg';

import {
  resolveShareFormatSpec,
  validatePngBytes,
  type ShareFormatId,
} from '../logic/shareStudioEngine';
import {
  buildAssetManifestJson,
  buildPressKitMarkdown,
  type EpisodeCoverSpec,
  type SeasonPosterSpec,
  type SocialTemplateSpec,
} from '../data/brandKitData';
import { downloadCardPng, type RenderedShareCard } from './episodeShareCard';

export const BRAND_ART_URLS: Record<EpisodeCoverSpec['artKey'], string> = {
  key_landscape: keyLandscapeUrl,
  key_portrait: keyPortraitUrl,
  key_square: keySquareUrl,
  key_coil: keyCoilUrl,
  cover_signal: coverSignalUrl,
  river_road: riverRoadUrl,
  daniels_room: danielsRoomUrl,
  forest_tower: forestTowerUrl,
  orbit_arcade: orbitArcadeUrl,
  temporal_chamber: temporalChamberUrl,
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load artwork: ${src}`));
    img.src = src;
  });
}

async function ensureFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((res) => window.setTimeout(res, 900)),
      ]);
    } catch {
      // Fall back to loaded system serif/sans/mono
    }
  }
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  cw: number,
  ch: number,
  posX = 0.5,
  posY = 0.5
): void {
  const ir = img.naturalWidth / Math.max(1, img.naturalHeight);
  const cr = cw / Math.max(1, ch);
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (ir > cr) {
    sw = img.naturalHeight * cr;
    sx = (img.naturalWidth - sw) * posX;
  } else {
    sh = img.naturalWidth / cr;
    sy = (img.naturalHeight - sh) * posY;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
}

function drawGeometricMotif(
  ctx: CanvasRenderingContext2D,
  motif: 'rings' | 'triangles' | 'coil',
  x: number,
  y: number,
  size: number,
  accent: string,
  secondary: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.4;
  ctx.lineWidth = Math.max(1.5, size * 0.018);

  if (motif === 'rings') {
    ctx.beginPath();
    ctx.arc(0, 0, size, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = secondary;
    ctx.setLineDash([size * 0.08, size * 0.08]);
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = accent;
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.42, 0, Math.PI * 2);
    ctx.stroke();
  } else if (motif === 'triangles') {
    for (const s of [1, 0.7, 0.4]) {
      ctx.strokeStyle = s === 0.7 ? secondary : accent;
      ctx.beginPath();
      ctx.moveTo(0, -size * s);
      ctx.lineTo(size * 0.88 * s, size * 0.72 * s);
      ctx.lineTo(-size * 0.88 * s, size * 0.72 * s);
      ctx.closePath();
      ctx.stroke();
    }
  } else {
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = i % 2 === 0 ? accent : secondary;
      ctx.beginPath();
      ctx.ellipse(0, i * size * 0.24, size * 0.85, size * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const remaining = words.slice(consumed).join(' ');
  if (remaining) {
    let last = remaining;
    while (ctx.measureText(last).width > maxWidth && last.length > 4) {
      last = `${last.slice(0, -2)}…`;
    }
    lines.push(last);
  }
  return lines.slice(0, maxLines);
}

async function canvasToVerifiedCard(
  canvas: HTMLCanvasElement,
  filename: string,
  formatId: ShareFormatId,
  caption: string,
  usedFallbackArtwork: boolean
): Promise<RenderedShareCard> {
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Canvas failed to encode PNG blob.'));
    }, 'image/png');
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const check = validatePngBytes(bytes);
  const file = new File([blob], filename, { type: 'image/png' });
  const previewUrl = URL.createObjectURL(blob);
  return {
    blob,
    file,
    previewUrl,
    width: canvas.width,
    height: canvas.height,
    filename,
    byteLength: blob.size,
    formatId,
    validatedPng: check.valid,
    usedFallbackArtwork,
    caption,
  };
}

export interface PromoCreativeInput {
  eyebrow: string;
  title: string;
  subtitle: string;
  stamp: string;
  footerLeft: string;
  footerRight: string;
  artKey: EpisodeCoverSpec['artKey'];
  accent: string;
  secondary: string;
  motif: 'rings' | 'triangles' | 'coil';
  formatId: ShareFormatId;
  filename: string;
  caption: string;
  textFree?: boolean;
  classificationLabel?: string;
  showClassificationBadge?: boolean;
}

export async function renderBrandPromoCreative(
  input: PromoCreativeInput
): Promise<RenderedShareCard> {
  await ensureFontsReady();
  const fmt = resolveShareFormatSpec(input.formatId);
  const canvas = document.createElement('canvas');
  canvas.width = fmt.width;
  canvas.height = fmt.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas unavailable.');

  const w = fmt.width;
  const h = fmt.height;
  const pad = fmt.safePad;
  const scale = Math.min(w, h) / 1080;

  // Base noir fill
  ctx.fillStyle = '#05080d';
  ctx.fillRect(0, 0, w, h);

  let usedFallback = false;
  try {
    const img = await loadImage(BRAND_ART_URLS[input.artKey]);
    ctx.save();
    ctx.filter = 'contrast(1.06) saturate(1.04)';
    drawCoverImage(ctx, img, w, h, 0.5, 0.48);
    ctx.restore();
  } catch {
    usedFallback = true;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0d1826');
    grad.addColorStop(1, '#05080d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  if (input.textFree) {
    return canvasToVerifiedCard(canvas, input.filename, input.formatId, input.caption, usedFallback);
  }

  // Editorial vignette & lower gradient for readable typography
  const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.28);
  topScrim.addColorStop(0, 'rgba(5, 8, 13, 0.72)');
  topScrim.addColorStop(1, 'rgba(5, 8, 13, 0)');
  ctx.fillStyle = topScrim;
  ctx.fillRect(0, 0, w, h * 0.28);

  const botScrim = ctx.createLinearGradient(0, h * 0.36, 0, h);
  botScrim.addColorStop(0, 'rgba(5, 8, 13, 0)');
  botScrim.addColorStop(0.55, 'rgba(5, 8, 13, 0.72)');
  botScrim.addColorStop(1, 'rgba(5, 8, 13, 0.94)');
  ctx.fillStyle = botScrim;
  ctx.fillRect(0, h * 0.36, w, h * 0.64);

  // Subtle geometric motif anchored upper right
  drawGeometricMotif(ctx, input.motif, w - pad - 110 * scale, pad + 120 * scale, 96 * scale, input.accent, input.secondary);

  // Fine hairline border frame
  ctx.strokeStyle = 'rgba(232, 170, 79, 0.26)';
  ctx.lineWidth = Math.max(1.2, 1.5 * scale);
  ctx.strokeRect(pad * 0.65, pad * 0.65, w - pad * 1.3, h - pad * 1.3);

  // Top eyebrow + stamp
  ctx.textBaseline = 'top';
  ctx.font = `600 ${Math.round(18 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.fillStyle = input.secondary;
  ctx.fillText(input.eyebrow.toUpperCase(), pad, pad);

  ctx.textAlign = 'right';
  ctx.fillStyle = input.accent;
  ctx.fillText(input.stamp.toUpperCase(), w - pad, pad);

  if (input.showClassificationBadge && input.classificationLabel) {
    ctx.font = `500 ${Math.round(13 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(203, 213, 225, 0.76)';
    ctx.fillText(input.classificationLabel.toUpperCase(), w - pad, pad + Math.round(28 * scale));
  }

  // Bottom typography block
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  const maxTextW = w - pad * 2 - (w > h ? 120 * scale : 0);

  const footerY = h - pad;
  ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
  ctx.lineWidth = Math.max(1, scale);
  ctx.beginPath();
  ctx.moveTo(pad, footerY - 34 * scale);
  ctx.lineTo(w - pad, footerY - 34 * scale);
  ctx.stroke();

  ctx.font = `500 ${Math.round(15 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.8)';
  ctx.fillText(input.footerLeft.toUpperCase(), pad, footerY - 4 * scale);
  ctx.textAlign = 'right';
  ctx.fillStyle = input.accent;
  ctx.fillText(input.footerRight.toUpperCase(), w - pad, footerY - 4 * scale);

  ctx.textAlign = 'left';
  ctx.font = `400 ${Math.round(26 * scale)}px "DM Sans", system-ui, sans-serif`;
  const subLines = wrapLines(ctx, input.subtitle, maxTextW, 2);
  const subLineH = Math.round(35 * scale);
  let cursorY = footerY - 58 * scale;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
  for (let i = subLines.length - 1; i >= 0; i--) {
    ctx.fillText(subLines[i], pad, cursorY);
    cursorY -= subLineH;
  }

  const titleFontSize = Math.round((w > h ? 76 : 82) * scale);
  ctx.font = `600 ${titleFontSize}px "Cormorant Garamond", Georgia, serif`;
  const titleLines = wrapLines(ctx, input.title, maxTextW, 2);
  const titleLineH = Math.round(titleFontSize * 1.02);
  cursorY -= Math.round(18 * scale);
  ctx.fillStyle = '#f8fafc';
  for (let i = titleLines.length - 1; i >= 0; i--) {
    ctx.fillText(titleLines[i], pad, cursorY);
    cursorY -= titleLineH;
  }

  return canvasToVerifiedCard(canvas, input.filename, input.formatId, input.caption, usedFallback);
}

export function renderEpisodeCover(
  cover: EpisodeCoverSpec,
  formatId: ShareFormatId = 'portrait_1080x1350'
): Promise<RenderedShareCard> {
  const fmt = resolveShareFormatSpec(formatId);
  return renderBrandPromoCreative({
    eyebrow: `${cover.code} · ${cover.year} · ${cover.locationLabel}`,
    title: cover.title,
    subtitle: cover.spoilerSafeTagline,
    stamp: cover.frequencyCode,
    footerLeft: 'DARK SERIES · SIGNAL 1986',
    footerRight: `SEASON 0${cover.season}`,
    artKey: cover.artKey,
    accent: cover.accent,
    secondary: cover.secondary,
    motif: cover.motif,
    formatId,
    filename: `signal-1986-cover-${cover.episodeId}-${fmt.width}x${fmt.height}.png`,
    caption: `SIGNAL 1986 · ${cover.code}: ${cover.title} (${cover.year}) — ${cover.spoilerSafeTagline} #Signal1986`,
    classificationLabel: 'Promotional Episode Cover',
    showClassificationBadge: true,
  });
}

export function renderSeasonPoster(
  poster: SeasonPosterSpec,
  formatId: ShareFormatId = 'portrait_1080x1350'
): Promise<RenderedShareCard> {
  const fmt = resolveShareFormatSpec(formatId);
  return renderBrandPromoCreative({
    eyebrow: `${poster.code} · ${poster.yearsLabel}`,
    title: poster.title,
    subtitle: poster.tagline,
    stamp: poster.episodeRange,
    footerLeft: 'DARK SERIES · SIGNAL 1986',
    footerRight: '86.6 FM',
    artKey: poster.artKey,
    accent: poster.accent,
    secondary: poster.secondary,
    motif: poster.motif,
    formatId,
    filename: `signal-1986-season-0${poster.season}-${fmt.width}x${fmt.height}.png`,
    caption: `SIGNAL 1986 · ${poster.code}: ${poster.title} (${poster.yearsLabel}). ${poster.tagline} #Signal1986`,
    classificationLabel: 'Concept Poster Art',
    showClassificationBadge: true,
  });
}

export function renderSocialTemplate(
  tpl: SocialTemplateSpec,
  formatId: ShareFormatId,
  customSubline?: string
): Promise<RenderedShareCard> {
  const fmt = resolveShareFormatSpec(formatId);
  const classText =
    tpl.classification === 'concept_key_art'
      ? 'Concept / Key Art'
      : tpl.classification === 'gameplay_screenshot_capture'
      ? 'Gameplay Frame Template'
      : 'In-Game Asset Backdrop';
  return renderBrandPromoCreative({
    eyebrow: tpl.eyebrow,
    title: tpl.headline,
    subtitle: customSubline?.trim() || tpl.subline,
    stamp: tpl.stamp,
    footerLeft: 'DARK SERIES · SIGNAL 1986',
    footerRight: '86.6 FM',
    artKey: tpl.artKey,
    accent: tpl.accent,
    secondary: tpl.secondary,
    motif: 'rings',
    formatId,
    filename: `signal-1986-social-${tpl.id}-${fmt.width}x${fmt.height}.png`,
    caption: tpl.caption,
    classificationLabel: classText,
    showClassificationBadge: true,
  });
}

export async function exportSvgPathToTransparentPng(
  svgPath: string,
  width: number,
  height: number,
  filename: string
): Promise<{ ok: boolean; reason?: string; byteLength?: number }> {
  try {
    await ensureFontsReady();
    const res = await fetch(svgPath);
    if (!res.ok) return { ok: false, reason: `Could not load SVG (${res.status}).` };
    const svgText = await res.text();
    const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
    const svgUrl = URL.createObjectURL(svgBlob);

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to rasterize SVG markup.'));
      el.src = svgUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      URL.revokeObjectURL(svgUrl);
      return { ok: false, reason: 'Canvas context unavailable.' };
    }
    // Keep strictly transparent background for transparent PNG logo export
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    URL.revokeObjectURL(svgUrl);

    const card = await canvasToVerifiedCard(canvas, filename, 'landscape_1200x675', '', false);
    const dl = downloadCardPng(card);
    window.setTimeout(() => URL.revokeObjectURL(card.previewUrl), 4000);
    return { ok: dl.ok && card.validatedPng, reason: dl.reason, byteLength: card.byteLength };
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error ? err.message : 'Transparent PNG export failed.',
    };
  }
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 3000);
}

export function downloadPressKitMarkdown(): void {
  downloadTextFile(buildPressKitMarkdown(), 'signal-1986-press-kit.md', 'text/markdown;charset=utf-8');
}

export function downloadAssetManifestJson(): void {
  downloadTextFile(buildAssetManifestJson(), 'signal-1986-asset-manifest.json', 'application/json;charset=utf-8');
}
