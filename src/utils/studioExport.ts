import type * as THREE from 'three';
import {
  resolveStudioExportFormat,
  type ShowcaseTemplateSpec,
  type StudioBrandingOptions,
  type StudioExportFormatId,
} from '../logic/mediaStudioEngine';
import {
  SHARE_COLOR_GRADES,
  validatePngBytes,
  type ShareColorGradeId,
} from '../logic/shareStudioEngine';

export interface StudioExportedAsset {
  blob: Blob;
  previewUrl: string;
  filename: string;
  width: number;
  height: number;
  byteLength: number;
  validatedPng: boolean;
  hasAlpha: boolean;
}

async function ensureFontsReady(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((res) => window.setTimeout(res, 900)),
      ]);
    } catch {
      // Fallback system fonts are already valid
    }
  }
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const sw0 = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const sh0 = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (sw0 <= 0 || sh0 <= 0) return;

  const sr = sw0 / sh0;
  const dr = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = sw0;
  let sh = sh0;
  if (sr > dr) {
    sw = sh0 * dr;
    sx = (sw0 - sw) * 0.5;
  } else {
    sh = sw0 / dr;
    sy = (sh0 - sh) * 0.5;
  }
  ctx.drawImage(source, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawImageContain(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement | HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const sw0 = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const sh0 = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  if (sw0 <= 0 || sh0 <= 0) return;

  const scale = Math.min(dw / sw0, dh / sh0);
  const rw = sw0 * scale;
  const rh = sh0 * scale;
  ctx.drawImage(source, 0, 0, sw0, sh0, dx + (dw - rw) * 0.5, dy + (dh - rh) * 0.5, rw, rh);
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  const consumed = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const rest = words.slice(consumed).join(' ');
  if (rest) {
    let trimmed = rest;
    while (ctx.measureText(trimmed).width > maxWidth && trimmed.length > 4) {
      trimmed = `${trimmed.slice(0, -2)}…`;
    }
    lines.push(trimmed);
  }
  return lines.slice(0, maxLines);
}

function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  accent: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = accent;
  ctx.lineWidth = Math.max(1.5, size * 0.08);
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.44, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#6bc4be';
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(size * 0.5, size * 0.5, size * 0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Temporarily resizes a Three.js WebGLRenderer to capture a genuine high-resolution
 * frame (opaque or alpha-transparent), immediately restores live viewport size & pixel ratio,
 * and returns a detached 2D snapshot canvas ready for PNG encoding or branding composition.
 * Ensures zero persistent GPU overhead during normal gameplay.
 */
export function captureThreeSnapshotCanvas(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  targetWidth: number,
  targetHeight: number,
  options: {
    transparent?: boolean;
    exposure?: number;
    beforeRender?: () => void;
    afterRender?: () => void;
  } = {}
): HTMLCanvasElement {
  const gl = renderer.getContext();
  const maxDim = Math.max(
    512,
    Math.min(
      4096,
      Number(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE) || 4096),
      Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 4096)
    )
  );
  const scaleDown = Math.min(1, maxDim / Math.max(targetWidth, targetHeight));
  const rw = Math.max(1, Math.round(targetWidth * scaleDown));
  const rh = Math.max(1, Math.round(targetHeight * scaleDown));

  const prevWidth = renderer.domElement.width;
  const prevHeight = renderer.domElement.height;
  const prevPixelRatio = renderer.getPixelRatio();
  const prevAspect = camera.aspect;
  const prevBackground = scene.background;
  const prevFog = scene.fog;
  const prevClearAlpha = renderer.getClearAlpha();
  const prevExposure = renderer.toneMappingExposure;

  const snap = document.createElement('canvas');
  snap.width = targetWidth;
  snap.height = targetHeight;
  const sctx = snap.getContext('2d');

  try {
    options.beforeRender?.();
    if (options.exposure !== undefined) {
      renderer.toneMappingExposure = options.exposure;
    }
    if (options.transparent) {
      scene.background = null;
      scene.fog = null;
      renderer.setClearColor(0x000000, 0);
    }

    renderer.setPixelRatio(1);
    renderer.setSize(rw, rh, false);
    camera.aspect = rw / rh;
    camera.updateProjectionMatrix();
    renderer.clear(true, true, true);
    renderer.render(scene, camera);

    if (sctx) {
      sctx.clearRect(0, 0, targetWidth, targetHeight);
      sctx.drawImage(renderer.domElement, 0, 0, rw, rh, 0, 0, targetWidth, targetHeight);
    }
  } finally {
    scene.background = prevBackground;
    scene.fog = prevFog;
    renderer.setClearAlpha(prevClearAlpha);
    renderer.toneMappingExposure = prevExposure;
    renderer.setPixelRatio(prevPixelRatio);
    renderer.setSize(
      Math.max(1, Math.round(prevWidth / Math.max(0.5, prevPixelRatio))),
      Math.max(1, Math.round(prevHeight / Math.max(0.5, prevPixelRatio))),
      false
    );
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
    options.afterRender?.();
    renderer.render(scene, camera);
  }

  return snap;
}

/**
 * Composites a captured 3D WebGL snapshot canvas into a verified PNG export with
 * optional branding, template styling, color grade, and alpha preservation.
 */
export async function composePromotionalPng(params: {
  sourceCanvas: HTMLCanvasElement;
  formatId: StudioExportFormatId;
  colorGrade: ShareColorGradeId;
  transparent?: boolean;
  template?: ShowcaseTemplateSpec;
  branding: StudioBrandingOptions;
  filenameSlug: string;
}): Promise<StudioExportedAsset> {
  await ensureFontsReady();
  const fmt = resolveStudioExportFormat(params.formatId);
  const preserveAlpha = Boolean(params.transparent && fmt.supportsAlpha);

  const canvas = document.createElement('canvas');
  canvas.width = fmt.width;
  canvas.height = fmt.height;
  const ctx = canvas.getContext('2d', { alpha: preserveAlpha });
  if (!ctx) throw new Error('2D export canvas unavailable.');

  const w = fmt.width;
  const h = fmt.height;
  const pad = fmt.safePad;
  const scale = Math.min(w, h) / 1080;

  if (preserveAlpha) {
    ctx.clearRect(0, 0, w, h);
    drawImageContain(ctx, params.sourceCanvas, 0, 0, w, h);
  } else {
    ctx.fillStyle = '#05080d';
    ctx.fillRect(0, 0, w, h);
    const grade = SHARE_COLOR_GRADES.find((g) => g.id === params.colorGrade);
    ctx.save();
    if (grade?.cssFilter) ctx.filter = grade.cssFilter;
    drawImageCover(ctx, params.sourceCanvas, 0, 0, w, h);
    ctx.restore();
    if (grade?.tintRgba) {
      ctx.fillStyle = grade.tintRgba;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Optional branding / editorial showcase framing (omitted cleanly when cleanExport or alpha)
  if (!params.branding.cleanExport && !preserveAlpha) {
    const accent = params.template?.accentHex ?? '#e8aa4f';
    const secondary = params.template?.secondaryHex ?? '#6bc4be';

    const topScrim = ctx.createLinearGradient(0, 0, 0, h * 0.22);
    topScrim.addColorStop(0, 'rgba(5, 8, 13, 0.72)');
    topScrim.addColorStop(1, 'rgba(5, 8, 13, 0)');
    ctx.fillStyle = topScrim;
    ctx.fillRect(0, 0, w, h * 0.22);

    const botScrim = ctx.createLinearGradient(0, h * 0.56, 0, h);
    botScrim.addColorStop(0, 'rgba(5, 8, 13, 0)');
    botScrim.addColorStop(0.55, 'rgba(5, 8, 13, 0.72)');
    botScrim.addColorStop(1, 'rgba(5, 8, 13, 0.94)');
    ctx.fillStyle = botScrim;
    ctx.fillRect(0, h * 0.56, w, h * 0.44);

    // Subtle hairline editorial border
    ctx.strokeStyle = 'rgba(232, 170, 79, 0.24)';
    ctx.lineWidth = Math.max(1.2, 1.5 * scale);
    ctx.strokeRect(pad * 0.65, pad * 0.65, w - pad * 1.3, h - pad * 1.3);

    // Top-left logo + eyebrow
    let topTextX = pad;
    if (params.branding.showLogo) {
      const markSize = Math.round(34 * scale);
      drawBrandMark(ctx, pad, pad - Math.round(4 * scale), markSize, accent);
      topTextX = pad + markSize + Math.round(14 * scale);
    }

    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.font = `600 ${Math.round(17 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillStyle = secondary;
    ctx.fillText(
      (params.template?.eyebrow ?? 'DARK SERIES · SIGNAL 1986').toUpperCase(),
      topTextX,
      pad
    );

    if (params.branding.episodeBadge.trim()) {
      ctx.textAlign = 'right';
      ctx.fillStyle = accent;
      ctx.fillText(params.branding.episodeBadge.toUpperCase(), w - pad, pad);
    }

    if (params.branding.showProvenanceTag && params.template?.provenanceLabel) {
      ctx.textAlign = 'right';
      ctx.font = `500 ${Math.round(13 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
      ctx.fillStyle = 'rgba(203, 213, 225, 0.78)';
      ctx.fillText(
        params.template.provenanceLabel.toUpperCase(),
        w - pad,
        pad + Math.round(28 * scale)
      );
    }

    // Bottom typography block
    const footerY = h - pad;
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.16)';
    ctx.lineWidth = Math.max(1, scale);
    ctx.beginPath();
    ctx.moveTo(pad, footerY - 34 * scale);
    ctx.lineTo(w - pad, footerY - 34 * scale);
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `500 ${Math.round(15 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.fillText(
      (params.branding.creatorCredit || 'DARK SERIES · SIGNAL 1986').toUpperCase(),
      pad,
      footerY - 6 * scale
    );
    ctx.textAlign = 'right';
    ctx.fillStyle = accent;
    ctx.fillText('86.6 FM', w - pad, footerY - 6 * scale);

    const maxW = w - pad * 2;
    let cursorY = footerY - 58 * scale;

    if (params.branding.subline.trim()) {
      ctx.textAlign = 'left';
      ctx.font = `400 ${Math.round(25 * scale)}px "DM Sans", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
      const lines = wrapLines(ctx, params.branding.subline.trim(), maxW, 2);
      const lh = Math.round(34 * scale);
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        ctx.fillText(lines[i], pad, cursorY);
        cursorY -= lh;
      }
    }

    if (params.branding.headline.trim()) {
      const size = Math.round((w > h ? 72 : 80) * scale);
      ctx.textAlign = 'left';
      ctx.font = `600 ${size}px "Cormorant Garamond", Georgia, serif`;
      ctx.fillStyle = '#f8fafc';
      const lines = wrapLines(ctx, params.branding.headline.trim(), maxW, 2);
      const lh = Math.round(size * 1.03);
      cursorY -= Math.round(14 * scale);
      for (let i = lines.length - 1; i >= 0; i -= 1) {
        ctx.fillText(lines[i], pad, cursorY);
        cursorY -= lh;
      }
    }
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode PNG export.'));
    }, 'image/png');
  });

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const check = validatePngBytes(bytes);
  const cleanSlug =
    params.filenameSlug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') ||
    'studio-capture';
  const suffix = preserveAlpha ? '-alpha' : params.branding.cleanExport ? '-clean' : '';
  const filename = `signal-1986-${cleanSlug}-${w}x${h}${suffix}.png`;

  return {
    blob,
    previewUrl: URL.createObjectURL(blob),
    filename,
    width: w,
    height: h,
    byteLength: blob.size,
    validatedPng: check.valid,
    hasAlpha: preserveAlpha,
  };
}

/**
 * Composites an authorized "Before" build image alongside the live "After" 3D render
 * for honest side-by-side or split promotional comparisons.
 */
export async function composeBeforeAfterPng(params: {
  beforeImage: HTMLImageElement;
  afterCanvas: HTMLCanvasElement;
  formatId: StudioExportFormatId;
  splitMode: 'side_by_side' | 'vertical_split';
  beforeLabel?: string;
  afterLabel?: string;
  branding: StudioBrandingOptions;
  template?: ShowcaseTemplateSpec;
}): Promise<StudioExportedAsset> {
  await ensureFontsReady();
  const fmt = resolveStudioExportFormat(params.formatId);
  const canvas = document.createElement('canvas');
  canvas.width = fmt.width;
  canvas.height = fmt.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D comparison canvas unavailable.');

  const w = fmt.width;
  const h = fmt.height;
  const scale = Math.min(w, h) / 1080;
  ctx.fillStyle = '#05080d';
  ctx.fillRect(0, 0, w, h);

  const halfW = Math.floor(w * 0.5);
  if (params.splitMode === 'side_by_side') {
    drawImageCover(ctx, params.beforeImage, 0, 0, halfW, h);
    drawImageCover(ctx, params.afterCanvas, halfW, 0, w - halfW, h);
  } else {
    drawImageCover(ctx, params.beforeImage, 0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(halfW, 0, w - halfW, h);
    ctx.clip();
    drawImageCover(ctx, params.afterCanvas, 0, 0, w, h);
    ctx.restore();
  }

  // Crisp center divider line
  ctx.fillStyle = '#e8aa4f';
  ctx.fillRect(halfW - Math.max(1, Math.round(scale)), 0, Math.max(2, Math.round(2 * scale)), h);

  // Clear honest labels on both sides
  const pad = Math.round(28 * scale);
  ctx.font = `600 ${Math.round(18 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textBaseline = 'top';

  const drawLabel = (text: string, x: number, align: CanvasTextAlign, bg: string, fg: string) => {
    const metrics = ctx.measureText(text);
    const bw = metrics.width + Math.round(22 * scale);
    const bh = Math.round(32 * scale);
    const bx = align === 'left' ? x : x - bw;
    ctx.fillStyle = bg;
    ctx.fillRect(bx, pad, bw, bh);
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.fillText(text, bx + Math.round(11 * scale), pad + Math.round(7 * scale));
  };

  drawLabel(
    (params.beforeLabel || 'BEFORE (EARLIER BUILD)').toUpperCase(),
    pad,
    'left',
    'rgba(5, 8, 13, 0.86)',
    '#cbd5e1'
  );
  drawLabel(
    (params.afterLabel || 'AFTER (CURRENT BUILD)').toUpperCase(),
    w - pad,
    'right',
    'rgba(5, 8, 13, 0.86)',
    '#e8aa4f'
  );

  return composePromotionalPng({
    sourceCanvas: canvas,
    formatId: params.formatId,
    colorGrade: 'noir_original',
    template: params.template,
    branding: {
      ...params.branding,
      // Avoid double scrim obscuring split divider labels
      showProvenanceTag: true,
    },
    filenameSlug: 'before-after-comparison',
  });
}

/**
 * Composites a professional 4-panel Character Turnaround Presentation Sheet
 * (Front · 3/4 Hero · Side · Rear) captured straight from the live 3D Character Studio.
 */
export async function composeTurnaroundSheetPng(params: {
  views: Array<{ label: string; canvas: HTMLCanvasElement }>;
  characterName: string;
  eraYear: number;
  rigBadge: string;
  formatId: StudioExportFormatId;
  branding: StudioBrandingOptions;
  transparent?: boolean;
}): Promise<StudioExportedAsset> {
  await ensureFontsReady();
  const fmt = resolveStudioExportFormat(params.formatId);
  const preserveAlpha = Boolean(params.transparent && fmt.supportsAlpha);
  const w = Math.max(1280, fmt.width);
  const h = Math.max(720, fmt.height);
  const scale = Math.min(w, h) / 1080;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { alpha: preserveAlpha });
  if (!ctx) throw new Error('2D turnaround sheet canvas unavailable.');

  if (preserveAlpha) {
    ctx.clearRect(0, 0, w, h);
  } else {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0a121d');
    bg.addColorStop(0.55, '#111926');
    bg.addColorStop(1, '#070b12');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
  }

  const headerH = params.branding.cleanExport ? Math.round(28 * scale) : Math.round(122 * scale);
  const footerH = params.branding.cleanExport ? Math.round(28 * scale) : Math.round(64 * scale);
  const padX = Math.round(42 * scale);
  const gap = Math.round(16 * scale);
  const count = Math.max(1, params.views.length);
  const slotW = (w - padX * 2 - gap * (count - 1)) / count;
  const slotH = h - headerH - footerH;

  if (!params.branding.cleanExport && !preserveAlpha) {
    if (params.branding.showLogo) {
      drawBrandMark(ctx, padX, Math.round(30 * scale), Math.round(52 * scale), '#e8aa4f');
    }
    const textX = params.branding.showLogo ? padX + Math.round(68 * scale) : padX;
    ctx.fillStyle = '#6bc4be';
    ctx.font = `600 ${Math.round(16 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    ctx.fillText(
      `CHARACTER TURNAROUND SHEET · ${params.eraYear} · ${params.rigBadge.toUpperCase()}`,
      textX,
      Math.round(34 * scale)
    );
    ctx.fillStyle = '#f8fafc';
    ctx.font = `600 ${Math.round(40 * scale)}px Georgia, serif`;
    ctx.fillText(params.characterName, textX, Math.round(58 * scale));

    ctx.strokeStyle = 'rgba(232, 170, 79, 0.35)';
    ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
    ctx.beginPath();
    ctx.moveTo(padX, headerH - Math.round(12 * scale));
    ctx.lineTo(w - padX, headerH - Math.round(12 * scale));
    ctx.stroke();
  }

  // Draw each orthographic/angled panel cleanly with zero cropping
  params.views.forEach((v, i) => {
    const x = padX + i * (slotW + gap);
    const y = headerH;
    if (!preserveAlpha) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.fillRect(x, y, slotW, slotH);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = Math.max(1, Math.round(scale));
      ctx.strokeRect(x, y, slotW, slotH);
    }
    drawImageContain(ctx, v.canvas, x + 8, y + 8, slotW - 16, slotH - Math.round(42 * scale));

    if (!params.branding.cleanExport) {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = `600 ${Math.round(15 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillText(v.label.toUpperCase(), x + slotW * 0.5, y + slotH - Math.round(12 * scale));
    }
  });

  if (!params.branding.cleanExport && !preserveAlpha) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 ${Math.round(14 * scale)}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'bottom';
    ctx.fillText(
      params.branding.creatorCredit || 'DARK SERIES: SIGNAL 1986',
      padX,
      h - Math.round(20 * scale)
    );
    ctx.textAlign = 'right';
    ctx.fillText('IN-ENGINE 3D MODEL CAPTURE', w - padX, h - Math.round(20 * scale));
  }

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => {
      if (b) resolve(b);
      else reject(new Error('Failed to encode turnaround sheet PNG.'));
    }, 'image/png');
  });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const check = validatePngBytes(bytes);
  const slug = params.characterName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    blob,
    previewUrl: URL.createObjectURL(blob),
    filename: `signal-1986-turnaround-${slug}-${params.eraYear}-${w}x${h}${
      params.branding.cleanExport ? '-clean' : ''
    }.png`,
    width: w,
    height: h,
    byteLength: blob.size,
    validatedPng: check.valid,
    hasAlpha: preserveAlpha,
  };
}

export function triggerAssetDownload(asset: StudioExportedAsset): void {
  const a = document.createElement('a');
  a.href = asset.previewUrl;
  a.download = asset.filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

// ============================================================================
// Video Capture Controller (MediaRecorder — audio muted by default)
// ============================================================================

export interface ActiveVideoRecording {
  stop: () => Promise<{ blob: Blob; previewUrl: string; filename: string; byteLength: number }>;
  cancel: () => void;
}

export function startCanvasVideoRecording(params: {
  canvas: HTMLCanvasElement;
  mimeType: string;
  extension: 'webm' | 'mp4';
  filenameSlug: string;
  fps?: number;
  audioStream?: MediaStream | null;
}): ActiveVideoRecording {
  const fps = params.fps ?? 30;
  const videoStream = params.canvas.captureStream(fps);
  const combined = new MediaStream();
  videoStream.getVideoTracks().forEach((t) => combined.addTrack(t));
  if (params.audioStream) {
    params.audioStream.getAudioTracks().forEach((t) => combined.addTrack(t));
  }

  const recorder = new MediaRecorder(
    combined,
    params.mimeType ? { mimeType: params.mimeType, videoBitsPerSecond: 6_000_000 } : undefined
  );
  const chunks: BlobPart[] = [];
  let cancelled = false;

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.start(100);

  return {
    stop: () =>
      new Promise((resolve, reject) => {
        recorder.onstop = () => {
          combined.getTracks().forEach((t) => t.stop());
          if (cancelled) {
            reject(new Error('Recording cancelled.'));
            return;
          }
          const blob = new Blob(chunks, { type: params.mimeType || 'video/webm' });
          const clean =
            params.filenameSlug.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') ||
            'capture';
          resolve({
            blob,
            previewUrl: URL.createObjectURL(blob),
            filename: `signal-1986-${clean}.${params.extension}`,
            byteLength: blob.size,
          });
        };
        recorder.onerror = () => {
          combined.getTracks().forEach((t) => t.stop());
          reject(new Error('Video recording failed.'));
        };
        if (recorder.state !== 'inactive') recorder.stop();
      }),
    cancel: () => {
      cancelled = true;
      if (recorder.state !== 'inactive') recorder.stop();
      combined.getTracks().forEach((t) => t.stop());
    },
  };
}
