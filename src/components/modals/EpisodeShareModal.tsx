import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Share2,
  Shield,
  ShieldOff,
  X,
} from 'lucide-react';
import type { EpisodeDef, RouteId } from '../../types/game';
import {
  buildEpisodeShareText,
  buildEpisodeShareUrl,
  canNativeShareFiles,
  copyCardImageToClipboard,
  downloadCardPng,
  renderEpisodeShareCard,
  shareCardToApps,
  type RenderedShareCard,
  type ShareCardAspect,
} from '../../utils/episodeShareCard';
import { soundEngine } from '../../audio/soundEngine';

interface EpisodeShareModalProps {
  episode: EpisodeDef;
  playerName: string;
  route: RouteId;
  casePct: number;
  achievementsUnlocked: number;
  totalAchievements: number;
  cycleCount: number;
  currentRoomName?: string;
  onClose: () => void;
  onRecordShare?: (meta: { aspect: ShareCardAspect; method: string; spoilerShield: boolean }) => void;
}

const ASPECT_OPTIONS: { id: ShareCardAspect; label: string; hint: string }[] = [
  { id: '16:9', label: '16:9 Wide', hint: 'X · Discord · Reddit' },
  { id: '1:1', label: '1:1 Square', hint: 'Instagram · Threads' },
  { id: '9:16', label: '9:16 Story', hint: 'Stories · TikTok · WhatsApp' },
];

export default function EpisodeShareModal({
  episode,
  playerName,
  route,
  casePct,
  achievementsUnlocked,
  totalAchievements,
  cycleCount,
  currentRoomName,
  onClose,
  onRecordShare,
}: EpisodeShareModalProps) {
  const [aspect, setAspect] = useState<ShareCardAspect>('16:9');
  const [spoilerShield, setSpoilerShield] = useState<boolean>(true);
  const [fieldNote, setFieldNote] = useState<string>('');
  const [card, setCard] = useState<RenderedShareCard | null>(null);
  const [rendering, setRendering] = useState<boolean>(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState<boolean>(false);
  const [copiedCaption, setCopiedCaption] = useState<boolean>(false);
  const prevUrlRef = useRef<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let active = true;
    setRendering(true);
    setRenderError(null);

    const timer = window.setTimeout(async () => {
      try {
        const rendered = await renderEpisodeShareCard({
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
        });
        if (!active) {
          URL.revokeObjectURL(rendered.previewUrl);
          return;
        }
        if (prevUrlRef.current) {
          URL.revokeObjectURL(prevUrlRef.current);
        }
        prevUrlRef.current = rendered.previewUrl;
        setCard(rendered);
      } catch (err) {
        if (active) {
          setRenderError(err instanceof Error ? err.message : 'Unable to generate PNG snapshot.');
        }
      } finally {
        if (active) setRendering(false);
      }
    }, 120);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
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
  ]);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) {
        URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = null;
      }
    };
  }, []);

  const shareText = useMemo(
    () =>
      buildEpisodeShareText({
        episode,
        route,
        casePct,
        spoilerShield,
        fieldNote,
      }),
    [episode, route, casePct, spoilerShield, fieldNote]
  );

  const shareUrl = useMemo(() => buildEpisodeShareUrl(episode.id), [episode.id]);
  const nativeFileShareSupported = useMemo(
    () => (card ? canNativeShareFiles(card.file) : canNativeShareFiles()),
    [card]
  );

  const triggerFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((cur) => (cur === msg ? null : cur));
    }, 3200);
  };

  const handleNativeShare = async () => {
    if (!card) return;
    soundEngine.playClick();
    try {
      const outcome = await shareCardToApps(
        card,
        shareText,
        `SIGNAL 1986 · ${episode.code}: ${episode.title}`,
        shareUrl
      );
      if (outcome === 'unsupported') {
        downloadCardPng(card);
        triggerFeedback('System share unavailable here — saved PNG instead.');
        onRecordShare?.({ aspect, method: 'download_fallback', spoilerShield });
      } else {
        triggerFeedback(
          outcome === 'shared'
            ? 'Transmission card sent to share sheet.'
            : 'Shared text & link — download PNG to attach image.'
        );
        onRecordShare?.({ aspect, method: 'native_share', spoilerShield });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      triggerFeedback('Share sheet blocked or canceled. Try Save PNG or Copy Image.');
    }
  };

  const handleDownload = () => {
    if (!card) return;
    soundEngine.playClick();
    downloadCardPng(card);
    triggerFeedback(`Saved ${card.filename}`);
    onRecordShare?.({ aspect, method: 'download_png', spoilerShield });
  };

  const handleCopyImage = async () => {
    if (!card) return;
    soundEngine.playClick();
    const ok = await copyCardImageToClipboard(card.blob);
    if (ok) {
      setCopiedImg(true);
      triggerFeedback('Snapshot PNG copied to clipboard — paste into any app.');
      onRecordShare?.({ aspect, method: 'copy_image', spoilerShield });
      window.setTimeout(() => setCopiedImg(false), 2200);
    } else {
      triggerFeedback('Image clipboard unsupported on this browser — use Save PNG.');
    }
  };

  const handleCopyCaption = async () => {
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(`${shareText}${shareUrl ? `\n${shareUrl}` : ''}`);
      setCopiedCaption(true);
      triggerFeedback(`Post caption & ${episode.code} invite link copied.`);
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      triggerFeedback('Clipboard permission blocked.');
    }
  };

  const encodedText = encodeURIComponent(shareText);
  const encodedUrl = encodeURIComponent(shareUrl || '');
  const encodedWa = encodeURIComponent(`${shareText}${shareUrl ? `\n${shareUrl}` : ''}`);
  const encodedTitle = encodeURIComponent(
    `SIGNAL 1986 — ${episode.code} (${episode.year}): ${episode.title}`
  );

  return (
    <div
      className="modal-safe-pad fixed inset-0 z-50 flex items-center justify-center bg-[#04060a]/85 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="episode-share-title"
    >
      <div className="flex max-h-[94dvh] w-full max-w-4xl flex-col overflow-hidden border border-[#2c3849] bg-[#0a0f17] shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[#1f2937] bg-[#0c121b] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="font-mono text-[10px] tracking-[0.2em] text-[#d99b43]">
              FIELD TRANSMISSION CARD · {episode.code} · {episode.year}
            </p>
            <h2
              id="episode-share-title"
              className="truncate font-display text-xl font-semibold text-[#f1f5f9] sm:text-2xl"
            >
              Share Episode Snapshot
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share Snapshot modal"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center border border-[#243040] bg-[#101722] text-[#9fb0c2] hover:border-[#d99b43] hover:text-[#f8fafc]"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Scrollable Content */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto cockpit-scroll p-4 sm:p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.9fr)]">
          {/* Preview Stage */}
          <div className="flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#8ea0b5]">
              <span>
                LIVE PNG RENDER · {card ? `${card.width}×${card.height}px` : aspect}
              </span>
              <span className="tabular-nums text-[#70c7c4]">
                {spoilerShield ? 'SPOILER SHIELD: ON' : 'FULL BRIEFING'}
              </span>
            </div>

            <div className="relative flex min-h-[240px] max-h-[54dvh] items-center justify-center overflow-hidden border border-[#1f2937] bg-[#06090e] p-2 sm:min-h-[300px]">
              {rendering && !card ? (
                <div className="flex flex-col items-center gap-2 py-12 font-mono text-xs text-[#7e8e9f]">
                  <ImageIcon className="h-6 w-6 animate-pulse text-[#d99b43]" />
                  <span>Rendering transmission card…</span>
                </div>
              ) : renderError ? (
                <p className="p-4 text-center font-mono text-xs text-[#e07b6b]">{renderError}</p>
              ) : card ? (
                <img
                  src={card.previewUrl}
                  alt={`Share card preview for ${episode.code}: ${episode.title}`}
                  className={`max-h-[50dvh] w-auto max-w-full object-contain shadow-lg transition-opacity ${
                    rendering ? 'opacity-65' : 'opacity-100'
                  }`}
                />
              ) : null}
            </div>

            {feedback && (
              <div
                role="status"
                className="border border-[#365645] bg-[#0e1a14] px-3 py-2 font-mono text-[11px] text-[#9ecbb0]"
              >
                {feedback}
              </div>
            )}
          </div>

          {/* Controls & Share Destinations */}
          <div className="flex flex-col gap-4">
            {/* Format Picker */}
            <div>
              <span className="block font-mono text-[10px] tracking-[0.16em] text-[#9fb0c2]">
                FORMAT PRESET
              </span>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                {ASPECT_OPTIONS.map((opt) => {
                  const active = aspect === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setAspect(opt.id);
                      }}
                      className={`flex min-h-[44px] flex-col items-start justify-center border px-2.5 py-1.5 text-left transition-colors ${
                        active
                          ? 'border-[#d99b43] bg-[#1a140b] text-[#f8fafc]'
                          : 'border-[#243040] bg-[#0d131d] text-[#9fb0c2] hover:border-[#3b4c63]'
                      }`}
                    >
                      <span className="font-mono text-[11px] font-semibold">{opt.label}</span>
                      <span className="truncate font-mono text-[9px] text-[#788696] max-w-full">
                        {opt.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Spoiler Shield Toggle */}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setSpoilerShield((s) => !s);
              }}
              aria-pressed={spoilerShield}
              className={`flex min-h-[44px] items-center justify-between gap-3 border px-3 py-2 text-left transition-colors ${
                spoilerShield
                  ? 'border-[#336463] bg-[#0c1b1d] text-[#c7ece8]'
                  : 'border-[#4a3a22] bg-[#17120a] text-[#eab867]'
              }`}
            >
              <div className="flex min-w-0 items-center gap-2.5">
                {spoilerShield ? (
                  <Shield className="h-4 w-4 shrink-0 text-[#70c7c4]" />
                ) : (
                  <ShieldOff className="h-4 w-4 shrink-0 text-[#eab867]" />
                )}
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold">
                    {spoilerShield ? 'Spoiler Shield Active' : 'Spoiler Shield Off'}
                  </div>
                  <div className="text-[11px] opacity-80">
                    {spoilerShield
                      ? 'Hides scene briefing & sub-room clues from followers.'
                      : 'Includes episode scene description on card.'}
                  </div>
                </div>
              </div>
              <span className="shrink-0 font-mono text-[10px] uppercase tracking-wider">
                {spoilerShield ? 'ON' : 'OFF'}
              </span>
            </button>

            {/* Optional Investigator Note */}
            <div>
              <div className="flex items-center justify-between font-mono text-[10px] text-[#9fb0c2]">
                <label htmlFor="share-field-note" className="tracking-[0.16em]">
                  FIELD NOTE (OPTIONAL)
                </label>
                <span className="tabular-nums text-[#6d7c8e]">{fieldNote.length}/80</span>
              </div>
              <input
                id="share-field-note"
                type="text"
                maxLength={80}
                value={fieldNote}
                onChange={(e) => setFieldNote(e.target.value)}
                placeholder="e.g. Just heard the tape at 02:12 AM…"
                className="mt-1.5 min-h-[44px] w-full border border-[#243040] bg-[#070b11] px-3 py-2 text-xs text-[#f1f5f9] placeholder:text-[#556374] focus:border-[#d99b43] focus:outline-none"
              />
            </div>

            {/* Primary Share Actions */}
            <div className="space-y-2 pt-1">
              {nativeFileShareSupported && (
                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={handleNativeShare}
                  className="flex min-h-[46px] w-full items-center justify-center gap-2 bg-[#d99b43] px-4 py-2.5 font-mono text-xs font-semibold tracking-[0.14em] text-[#07090d] transition-colors hover:bg-[#eab867] disabled:opacity-50"
                >
                  <Share2 className="h-4 w-4" />
                  SHARE TO APPS / SOCIAL MEDIA
                </button>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={handleDownload}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 border border-[#2f3d50] bg-[#101722] px-3 py-2 font-mono text-[11px] font-medium text-[#f1f5f9] hover:border-[#d99b43] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5 text-[#d99b43]" />
                  Save PNG
                </button>
                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={handleCopyImage}
                  className="flex min-h-[44px] items-center justify-center gap-1.5 border border-[#2f3d50] bg-[#101722] px-3 py-2 font-mono text-[11px] font-medium text-[#f1f5f9] hover:border-[#70c7c4] disabled:opacity-50"
                >
                  {copiedImg ? (
                    <Check className="h-3.5 w-3.5 text-[#77c294]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#70c7c4]" />
                  )}
                  {copiedImg ? 'Copied PNG' : 'Copy Image'}
                </button>
              </div>
            </div>

            {/* Quick Social Links & Caption Copy */}
            <div className="border-t border-[#1c2430] pt-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] tracking-[0.16em] text-[#8ea0b5]">
                  SOCIAL POST SHORTCUTS
                </span>
                <button
                  type="button"
                  onClick={handleCopyCaption}
                  className="inline-flex min-h-[36px] items-center gap-1 font-mono text-[10px] text-[#70c7c4] hover:text-[#a6ece8]"
                >
                  {copiedCaption ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copiedCaption ? 'Copied text' : 'Copy caption'}
                </button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-1.5">
                <a
                  href={`https://twitter.com/intent/tweet?text=${encodedText}${encodedUrl ? `&url=${encodedUrl}` : ''}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onRecordShare?.({ aspect, method: 'social_x', spoilerShield })}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 border border-[#243040] bg-[#0d131d] px-2 font-mono text-[11px] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f8fafc]"
                >
                  X / Post <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
                <a
                  href={`https://wa.me/?text=${encodedWa}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    onRecordShare?.({ aspect, method: 'social_whatsapp', spoilerShield })
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 border border-[#243040] bg-[#0d131d] px-2 font-mono text-[11px] text-[#cbd5e1] hover:border-[#70c7c4] hover:text-[#f8fafc]"
                >
                  WhatsApp <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
                <a
                  href={`https://www.reddit.com/submit?title=${encodedTitle}${encodedUrl ? `&url=${encodedUrl}` : ''}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    onRecordShare?.({ aspect, method: 'social_reddit', spoilerShield })
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 border border-[#243040] bg-[#0d131d] px-2 font-mono text-[11px] text-[#cbd5e1] hover:border-[#d99b43] hover:text-[#f8fafc]"
                >
                  Reddit <ExternalLink className="h-3 w-3 opacity-60" />
                </a>
              </div>
              <p className="mt-2 text-[11px] text-[#6d7c8e]">
                Shared links include a direct <span className="font-mono text-[#9fb0c2]">{episode.code}</span> arrival tag so friends see which episode relayed the signal.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
