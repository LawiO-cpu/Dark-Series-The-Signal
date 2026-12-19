import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../../firebase';
import type { ArcadeGameId } from '../../types/game';
import { TRANSLATIONS, type SupportedLocale } from '../../i18n/translations';

export type ArcadeLeaderboardGameId = ArcadeGameId | 'teaser';

export interface ArcadeLeaderboardEntry {
  id: string;
  gameId: ArcadeLeaderboardGameId;
  initials: string;
  score: number;
  createdAtMs: number;
}

const INITIALS_KEY = 's86_arcade_initials_v1';
const COLLECTION = 'arcade_scores';
const VALID_GAME_IDS: ReadonlySet<string> = new Set([
  'maze',
  'runner',
  'breakout',
  'pong',
  'snake',
  'fisher',
  'defender',
  'nullascii',
  'drive',
  'teaser',
]);

export function sanitizeArcadeInitials(raw: string): string {
  const cleaned = raw
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 3);
  return cleaned;
}

export function loadArcadeInitials(fallbackName?: string): string {
  try {
    const saved = window.localStorage.getItem(INITIALS_KEY);
    const clean = sanitizeArcadeInitials(saved ?? '');
    if (clean.length === 3) return clean;
  } catch {
    // ignore storage restrictions
  }
  const fromName = sanitizeArcadeInitials(fallbackName ?? '');
  if (fromName.length > 0) return fromName.padEnd(3, 'X');
  return 'OBS';
}

export function saveArcadeInitials(raw: string): string {
  const clean = sanitizeArcadeInitials(raw).padEnd(3, 'A');
  try {
    window.localStorage.setItem(INITIALS_KEY, clean);
  } catch {
    // ignore storage restrictions
  }
  return clean;
}

function makeEntryId(gameId: ArcadeLeaderboardGameId): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 14)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `${gameId}_${rand}`.slice(0, 48);
}

export async function fetchArcadeLeaderboard(
  gameId: ArcadeLeaderboardGameId,
  maxRows = 10
): Promise<{ ok: true; entries: ArcadeLeaderboardEntry[] } | { ok: false; error: string }> {
  if (!VALID_GAME_IDS.has(gameId)) {
    return { ok: false, error: 'Unsupported cabinet ID.' };
  }
  try {
    // Query by gameId + limit(50) only so no composite index is required; sort top scores client-side.
    const q = query(collection(db, COLLECTION), where('gameId', '==', gameId), limit(50));
    const snap = await getDocs(q);
    const rows: ArcadeLeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const score = typeof data.score === 'number' && Number.isFinite(data.score) ? Math.floor(data.score) : 0;
      const initials = sanitizeArcadeInitials(String(data.initials ?? ''));
      if (initials.length !== 3 || score < 0) return;
      const ts = data.createdAt as { toMillis?: () => number } | undefined;
      rows.push({
        id: docSnap.id,
        gameId,
        initials,
        score,
        createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : 0,
      });
    });
    rows.sort((a, b) => b.score - a.score || b.createdAtMs - a.createdAtMs);
    return { ok: true, entries: rows.slice(0, maxRows) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Leaderboard unreachable';
    return { ok: false, error: msg };
  }
}

export async function submitArcadeLeaderboardScore(params: {
  gameId: ArcadeLeaderboardGameId;
  initials: string;
  score: number;
}): Promise<{ ok: true; entryId: string } | { ok: false; error: string }> {
  const { gameId } = params;
  const initials = sanitizeArcadeInitials(params.initials).padEnd(3, 'A');
  const score = Math.max(0, Math.min(999999, Math.floor(Number(params.score) || 0)));

  if (!VALID_GAME_IDS.has(gameId)) {
    return { ok: false, error: 'Unsupported cabinet ID.' };
  }
  if (score <= 0) {
    return { ok: false, error: 'Score must be greater than zero.' };
  }

  try {
    const entryId = makeEntryId(gameId);
    await setDoc(doc(db, COLLECTION, entryId), {
      gameId,
      initials,
      score,
      createdAt: serverTimestamp(),
    });
    return { ok: true, entryId };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Could not post score';
    return { ok: false, error: msg };
  }
}

export interface ScoreCardOptions {
  gameTitle: string;
  cabinetCode: string;
  initials: string;
  score: number;
  bestScore?: number;
  medal?: string | null;
  rank?: string;
  extraStat?: string;
  rivalLabel?: string;
  locale?: SupportedLocale;
}

export async function renderArcadeScoreCardBlob(opts: ScoreCardOptions): Promise<Blob> {
  const tr = TRANSLATIONS[opts.locale ?? 'en'].share;
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Deep obsidian cabinet background + dual phosphor pools
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#05080f');
  bg.addColorStop(0.5, '#09111c');
  bg.addColorStop(1, '#05070c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glowA = ctx.createRadialGradient(260, 120, 10, 260, 120, 420);
  glowA.addColorStop(0, 'rgba(217, 155, 67, 0.22)');
  glowA.addColorStop(1, 'rgba(217, 155, 67, 0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, W, H);

  const glowB = ctx.createRadialGradient(960, 500, 10, 960, 500, 460);
  glowB.addColorStop(0, 'rgba(92, 225, 212, 0.16)');
  glowB.addColorStop(1, 'rgba(92, 225, 212, 0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, W, H);

  // Outer cabinet bezel frame
  ctx.strokeStyle = '#33465c';
  ctx.lineWidth = 4;
  ctx.strokeRect(28, 28, W - 56, H - 56);
  ctx.strokeStyle = 'rgba(244, 207, 139, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // Top backlit marquee band
  const mGrad = ctx.createLinearGradient(44, 44, W - 44, 150);
  mGrad.addColorStop(0, '#1e1509');
  mGrad.addColorStop(0.5, '#0c1b24');
  mGrad.addColorStop(1, '#1a1207');
  ctx.fillStyle = mGrad;
  ctx.fillRect(44, 44, W - 88, 104);
  ctx.fillStyle = '#e8ac4e';
  ctx.fillRect(44, 148, W - 88, 3);

  ctx.textBaseline = 'middle';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#7ae6db';
  ctx.textAlign = 'left';
  ctx.fillText(`ORBIT ARCADE · ${opts.cabinetCode.toUpperCase()}`, 78, 82);

  ctx.font = '700 38px "Cormorant Garamond", Georgia, serif';
  ctx.fillStyle = '#fff3d6';
  ctx.fillText(opts.gameTitle.toUpperCase(), 78, 118);

  ctx.textAlign = 'right';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#f4cf8b';
  ctx.fillText('86.6 FM · SIGNAL 1986', W - 78, 98);

  // Central CRT Score Well
  ctx.fillStyle = '#04070c';
  ctx.fillRect(78, 190, W - 156, 290);
  ctx.strokeStyle = '#26384c';
  ctx.lineWidth = 2;
  ctx.strokeRect(78, 190, W - 156, 290);

  // Subtle geometric temporal diamond motif behind score
  ctx.save();
  ctx.translate(W - 220, 336);
  ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(92, 225, 212, 0.16)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-72, -72, 144, 144);
  ctx.strokeStyle = 'rgba(244, 207, 139, 0.2)';
  ctx.lineWidth = 2;
  ctx.strokeRect(-42, -42, 84, 84);
  ctx.restore();

  // Player Initials Plate
  const cleanInitials = sanitizeArcadeInitials(opts.initials).padEnd(3, 'A');
  ctx.textAlign = 'left';
  ctx.font = '600 16px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#8fa3b8';
  ctx.fillText(tr.cardInitials, 124, 238);

  for (let i = 0; i < 3; i++) {
    const bx = 124 + i * 62;
    ctx.fillStyle = '#121b26';
    ctx.fillRect(bx, 258, 52, 66);
    ctx.strokeStyle = '#f4cf8b';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, 258, 52, 66);
    ctx.font = '700 38px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#fff3d6';
    ctx.textAlign = 'center';
    ctx.fillText(cleanInitials[i], bx + 26, 293);
  }

  // Giant Score Readout
  ctx.textAlign = 'left';
  ctx.font = '600 16px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#7ae6db';
  ctx.fillText(opts.medal ? `${tr.cardFinalScore} · ${opts.medal}` : tr.cardFinalScore, 124, 366);

  ctx.save();
  ctx.shadowColor = 'rgba(244, 207, 139, 0.5)';
  ctx.shadowBlur = 18;
  ctx.font = '700 88px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#f7dfad';
  ctx.fillText(Math.max(0, Math.floor(opts.score)).toLocaleString(), 124, 424);
  ctx.restore();

  // Rank / Extra stats on right side of CRT
  if (opts.rank) {
    ctx.textAlign = 'center';
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#93a6bb';
    ctx.fillText(tr.cardGrade, W - 220, 260);
    ctx.font = '700 96px "Cormorant Garamond", Georgia, serif';
    ctx.fillStyle = '#f7cf80';
    ctx.fillText(opts.rank, W - 220, 344);
  }

  if (opts.extraStat) {
    ctx.textAlign = 'center';
    ctx.font = '600 17px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#9ee0d8';
    ctx.fillText(opts.extraStat, W - 220, 424);
  }

  // Footer Challenge Strip
  ctx.textAlign = 'left';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#cbd5e1';
  const footerLeft = opts.rivalLabel
    ? opts.rivalLabel
    : opts.bestScore && opts.bestScore > opts.score
    ? `${tr.cardPersonalBest}: ${opts.bestScore.toLocaleString()}`
    : tr.cardChallenge;
  ctx.fillText(footerLeft, 78, 536);

  ctx.textAlign = 'right';
  ctx.font = '600 18px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#f4cf8b';
  ctx.fillText('DARK SERIES: SIGNAL 1986', W - 78, 536);

  // Subtle CRT scanlines over entire card
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 1);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to encode score card PNG'));
      },
      'image/png',
      0.95
    );
  });
}

export async function shareOrDownloadScoreCard(
  opts: ScoreCardOptions
): Promise<{ method: 'shared' | 'downloaded'; filename: string }> {
  const blob = await renderArcadeScoreCardBlob(opts);
  const slug = opts.gameTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const filename = `signal1986-${slug}-${sanitizeArcadeInitials(opts.initials).toLowerCase()}-${opts.score}.png`;
  const file = typeof File !== 'undefined' ? new File([blob], filename, { type: 'image/png' }) : null;

  if (
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    typeof navigator.share === 'function' &&
    navigator.canShare({ files: [file] })
  ) {
    try {
      await navigator.share({
        title: `Signal 1986 — ${opts.gameTitle}`,
        text: `${sanitizeArcadeInitials(opts.initials)} scored ${opts.score.toLocaleString()} on ${opts.gameTitle} in Orbit Arcade (86.6 FM).`,
        files: [file],
      });
      return { method: 'shared', filename };
    } catch {
      // User dismissed or share declined; fall through to download
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return { method: 'downloaded', filename };
}

export type ArcadeShareTarget =
  | { kind: 'runner' }
  | { kind: 'break'; trioId?: string; games?: ArcadeGameId[] }
  | { kind: 'arcade'; gameId?: ArcadeGameId };

export function buildArcadeShareUrl(target: ArcadeShareTarget): string {
  const baseUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://signal1986.app/';
  const params = new URLSearchParams();
  if (target.kind === 'runner') {
    params.set('launch', 'runner');
  } else if (target.kind === 'break') {
    params.set('launch', 'break');
    if (target.games && target.games.length === 3) {
      params.set('games', target.games.join(','));
    } else if (target.trioId) {
      params.set('trio', target.trioId);
    }
  } else {
    params.set('launch', 'arcade');
    if (target.gameId) params.set('game', target.gameId);
  }
  return `${baseUrl}?${params.toString()}`;
}

export interface SocialShareLink {
  id: 'x' | 'whatsapp' | 'telegram' | 'reddit' | 'facebook' | 'linkedin';
  label: string;
  href: string;
}

export function buildSocialShareTargets(params: {
  url: string;
  title: string;
  text: string;
}): SocialShareLink[] {
  const u = encodeURIComponent(params.url);
  const t = encodeURIComponent(params.text);
  const title = encodeURIComponent(params.title);
  const combined = encodeURIComponent(`${params.text} ${params.url}`);
  return [
    {
      id: 'x',
      label: 'X',
      href: `https://twitter.com/intent/tweet?text=${t}&url=${u}`,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${combined}`,
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${u}&text=${t}`,
    },
    {
      id: 'reddit',
      label: 'Reddit',
      href: `https://www.reddit.com/submit?url=${u}&title=${title}`,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${u}`,
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${u}`,
    },
  ];
}

export async function shareArcadeLinkNative(params: {
  title: string;
  text: string;
  url: string;
}): Promise<boolean> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return false;
  }
  try {
    await navigator.share({
      title: params.title,
      text: params.text,
      url: params.url,
    });
    return true;
  } catch {
    return false;
  }
}

export async function copyArcadeChallengeLink(
  gameTitle: string,
  score: number,
  initials: string,
  launchUrl?: string
): Promise<boolean> {
  const url = launchUrl ?? buildArcadeShareUrl({ kind: 'arcade' });
  const text = `${sanitizeArcadeInitials(initials)} scored ${score.toLocaleString()} on ${gameTitle} — click to play in DARK Series: Signal 1986: ${url}`;
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // ignore clipboard restrictions
  }
  return false;
}

