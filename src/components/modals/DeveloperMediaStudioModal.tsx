import React, { useEffect, useState } from 'react';
import {
  Box,
  Check,
  Copy,
  Download,
  FileJson,
  FileText,
  Image as ImageIcon,
  Layers,
  Lock,
  Megaphone,
  Palette,
  Sparkles,
  Unlock,
  Upload,
  User,
  X,
} from 'lucide-react';
import type { EpisodeDef, GameState } from '../../types/game';
import {
  PromotionalStudioPanels,
  type PromotionalTabId,
} from '../studio/PromotionalStudioPanels';
import { CharacterImportLab } from '../studio/CharacterImportLab';
import {
  ASSET_MANIFEST,
  BRAND_ICONOGRAPHY,
  BRAND_LOGOS,
  BRAND_PALETTE,
  BRAND_TYPOGRAPHY,
  CAMPAIGN_CONCEPTS,
  EPISODE_COVERS,
  OFFICIAL_KEY_ART,
  PRESS_KIT,
  SEASON_POSTERS,
  SOCIAL_CREATIVE_TEMPLATES,
  type SocialTemplateCategory,
} from '../../data/brandKitData';
import { SHARE_FORMATS, type ShareFormatId } from '../../logic/shareStudioEngine';
import {
  BRAND_ART_URLS,
  downloadAssetManifestJson,
  downloadPressKitMarkdown,
  exportSvgPathToTransparentPng,
  renderBrandPromoCreative,
  renderEpisodeCover,
  renderSeasonPoster,
  renderSocialTemplate,
} from '../../utils/brandExport';
import { downloadCardPng, type RenderedShareCard } from '../../utils/episodeShareCard';

type StudioTab =
  | PromotionalTabId
  | 'import_lab'
  | 'brand'
  | 'covers'
  | 'social'
  | 'campaigns'
  | 'press';

interface DeveloperMediaStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameState?: GameState | null;
  currentEpisode?: EpisodeDef | null;
  currentRoomId?: string;
  isDevCreator?: boolean;
  onOpenPhotoMode?: () => void;
}

const KEY_ART_MAP: Record<string, string> = {
  landscape: BRAND_ART_URLS.key_landscape,
  portrait: BRAND_ART_URLS.key_portrait,
  square: BRAND_ART_URLS.key_square,
  temporal_coil: BRAND_ART_URLS.key_coil,
};

export const DeveloperMediaStudioModal: React.FC<DeveloperMediaStudioModalProps> = ({
  isOpen,
  onClose,
  gameState,
  currentEpisode,
  currentRoomId,
  isDevCreator = false,
  onOpenPhotoMode,
}) => {
  const [tab, setTab] = useState<StudioTab>('character');
  const [creatorUnlockAll, setCreatorUnlockAll] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<ShareFormatId>('landscape_1200x675');
  const [selectedTemplateId, setSelectedTemplateId] = useState<SocialTemplateCategory>('game_intro');
  const [customSubline, setCustomSubline] = useState('');
  const [previewCard, setPreviewCard] = useState<RenderedShareCard | null>(null);
  const [rendering, setRendering] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectedTemplate =
    SOCIAL_CREATIVE_TEMPLATES.find((t) => t.id === selectedTemplateId) ??
    SOCIAL_CREATIVE_TEMPLATES[0];

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    return () => {
      if (previewCard?.previewUrl) URL.revokeObjectURL(previewCard.previewUrl);
    };
  }, [previewCard]);

  useEffect(() => {
    if (!isDevCreator && tab === 'import_lab') {
      setTab('character');
    }
  }, [isDevCreator, tab]);

  if (!isOpen) return null;

  const updatePreview = (next: RenderedShareCard) => {
    setPreviewCard((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return next;
    });
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      setStatusMsg('Clipboard unavailable in this browser context.');
    }
  };

  const handleExportLogoPng = async (svgPath: string, width: number, height: number, id: string) => {
    setRendering(true);
    setStatusMsg(null);
    const out = await exportSvgPathToTransparentPng(
      svgPath,
      width,
      height,
      `signal-1986-logo-${id}-${width}x${height}-transparent.png`
    );
    setRendering(false);
    setStatusMsg(
      out.ok
        ? `Exported transparent PNG (${width}×${height}).`
        : out.reason ?? 'Transparent PNG export failed.'
    );
  };

  const handleRenderSocial = async () => {
    setRendering(true);
    setStatusMsg(null);
    try {
      const card = await renderSocialTemplate(selectedTemplate, selectedFormat, customSubline);
      updatePreview(card);
      setStatusMsg(`Rendered ${card.width}×${card.height} PNG (${Math.round(card.byteLength / 1024)} KB).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Render failed.');
    } finally {
      setRendering(false);
    }
  };

  const handleDownloadEpisodeCover = async (episodeId: string) => {
    const cover = EPISODE_COVERS.find((c) => c.episodeId === episodeId);
    if (!cover) return;
    setRendering(true);
    setStatusMsg(null);
    try {
      const card = await renderEpisodeCover(cover, 'portrait_1080x1350');
      updatePreview(card);
      downloadCardPng(card);
      setStatusMsg(`Downloaded ${cover.code} cover (${card.width}×${card.height}).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Cover export failed.');
    } finally {
      setRendering(false);
    }
  };

  const handleDownloadSeasonPoster = async (season: 1 | 2 | 3) => {
    const poster = SEASON_POSTERS.find((p) => p.season === season);
    if (!poster) return;
    setRendering(true);
    setStatusMsg(null);
    try {
      const card = await renderSeasonPoster(poster, 'portrait_1080x1350');
      updatePreview(card);
      downloadCardPng(card);
      setStatusMsg(`Downloaded ${poster.code} poster (${card.width}×${card.height}).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Poster export failed.');
    } finally {
      setRendering(false);
    }
  };

  const handleDownloadTextFreeKeyArt = async (
    id: 'landscape' | 'portrait' | 'square' | 'temporal_coil'
  ) => {
    const artKeyMap = {
      landscape: 'key_landscape',
      portrait: 'key_portrait',
      square: 'key_square',
      temporal_coil: 'key_coil',
    } as const;
    const fmtMap: Record<typeof id, ShareFormatId> = {
      landscape: 'wallpaper_1920x1080',
      portrait: 'portrait_1080x1350',
      square: 'square_1080',
      temporal_coil: 'wallpaper_1920x1080',
    };
    setRendering(true);
    setStatusMsg(null);
    try {
      const card = await renderBrandPromoCreative({
        eyebrow: '',
        title: '',
        subtitle: '',
        stamp: '',
        footerLeft: '',
        footerRight: '',
        artKey: artKeyMap[id],
        accent: '#e8aa4f',
        secondary: '#6bc4be',
        motif: 'rings',
        formatId: fmtMap[id],
        filename: `signal-1986-keyart-${id}-textfree.png`,
        caption: '',
        textFree: true,
      });
      downloadCardPng(card);
      window.setTimeout(() => URL.revokeObjectURL(card.previewUrl), 4000);
      setStatusMsg(`Exported text-free key art (${card.width}×${card.height}).`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Key art export failed.');
    } finally {
      setRendering(false);
    }
  };

  const tabs: { id: StudioTab; label: string; icon: React.ReactNode }[] = [
    { id: 'character', label: 'Character Studio', icon: <User className="h-3.5 w-3.5" /> },
    { id: 'environment', label: 'Environment Studio', icon: <Box className="h-3.5 w-3.5" /> },
    { id: 'showcase', label: 'Showcase & Compare', icon: <Sparkles className="h-3.5 w-3.5" /> },
    ...(isDevCreator
      ? [{ id: 'import_lab' as const, label: 'Import Lab (Dev)', icon: <Upload className="h-3.5 w-3.5" /> }]
      : []),
    { id: 'brand', label: 'Brand Kit', icon: <Palette className="h-3.5 w-3.5" /> },
    { id: 'covers', label: 'Key Art & Covers', icon: <ImageIcon className="h-3.5 w-3.5" /> },
    { id: 'social', label: 'Social Library', icon: <Layers className="h-3.5 w-3.5" /> },
    { id: 'campaigns', label: 'Campaigns', icon: <Megaphone className="h-3.5 w-3.5" /> },
    { id: 'press', label: 'Press Kit & Manifest', icon: <FileText className="h-3.5 w-3.5" /> },
  ];

  const isPromoTab = tab === 'character' || tab === 'environment' || tab === 'showcase';

  return (
    <div
      className="fixed inset-0 z-[var(--z-media-studio)] flex items-center justify-center bg-black/92 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Promotional Asset & Media Studio"
    >
      <div className="flex max-h-[95vh] w-full max-w-[1440px] flex-col overflow-hidden border border-amber-500/25 bg-[#070c14] text-slate-100 shadow-2xl">
        {/* Header */}
        <header className="flex items-center justify-between gap-3 border-b border-white/10 bg-[#0b1320] px-4 py-3 sm:px-5">
          <div className="flex items-center gap-3 min-w-0">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
            <div className="min-w-0">
              <p className="truncate font-mono text-[10px] tracking-[0.22em] text-teal-300/90 uppercase">
                Promotional Asset Suite · Hybrid 3D Pipeline
              </p>
              <h2 className="truncate font-serif text-lg sm:text-xl font-semibold tracking-wide text-slate-50">
                Media Studio
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {isDevCreator && (
              <button
                type="button"
                onClick={() => setCreatorUnlockAll((v) => !v)}
                className={`flex items-center gap-1.5 whitespace-nowrap border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.14em] uppercase transition ${
                  creatorUnlockAll
                    ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                    : 'border-white/15 bg-[#0d1522] text-slate-300 hover:border-amber-400/50'
                }`}
                title="Creator Override: reveal spoiler-locked characters and environments"
              >
                {creatorUnlockAll ? <Unlock className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                <span className="hidden sm:inline">
                  {creatorUnlockAll ? 'Spoilers Unlocked' : 'Spoiler Safe'}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="border border-white/15 p-2 text-slate-300 transition hover:border-amber-400/50 hover:text-white"
              aria-label="Close Media Studio"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Tab Bar */}
        <nav
          className="flex flex-nowrap overflow-x-auto whitespace-nowrap border-b border-white/10 bg-[#09101b] px-3 sm:px-4"
          aria-label="Media Studio sections"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`flex shrink-0 whitespace-nowrap items-center gap-2 border-b-2 px-3.5 py-2.5 font-mono text-[11px] tracking-[0.14em] uppercase transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 ${
                tab === t.id
                  ? 'border-amber-400 text-amber-300'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </nav>

        {/* Status Bar */}
        {statusMsg && (
          <div className="border-b border-teal-400/20 bg-teal-950/30 px-5 py-2 font-mono text-[11px] text-teal-200">
            {statusMsg}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
          {isPromoTab && (
            <PromotionalStudioPanels
              activeTab={tab}
              gameState={gameState}
              currentEpisode={currentEpisode}
              currentRoomId={currentRoomId}
              creatorUnlockAll={isDevCreator && creatorUnlockAll}
              onStatus={setStatusMsg}
              onOpenPhotoMode={onOpenPhotoMode}
            />
          )}
          {isDevCreator && tab === 'import_lab' && (
            <CharacterImportLab onStatus={setStatusMsg} />
          )}
          {tab === 'brand' && (
            <div className="space-y-8">
              {/* Logos */}
              <section>
                <div className="mb-3 flex items-baseline justify-between border-b border-white/10 pb-2">
                  <h3 className="font-serif text-lg text-slate-50">Brand Logos & Marks</h3>
                  <span className="font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                    Original SVG · Transparent PNG Export
                  </span>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {BRAND_LOGOS.map((logo) => (
                    <div
                      key={logo.id}
                      className="flex flex-col justify-between border border-white/10 bg-[#0b1320] p-4"
                    >
                      <div className="mb-3 flex h-28 items-center justify-center border border-white/5 bg-[#05080d] p-4">
                        <img
                          src={logo.svgPath}
                          alt={logo.label}
                          className="max-h-full max-w-full object-contain"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-slate-100">{logo.label}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {logo.width}×{logo.height}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400">{logo.usage}</p>
                        <p className="text-[11px] text-slate-500">{logo.notes}</p>
                        <div className="flex flex-wrap gap-2 pt-2">
                          <a
                            href={logo.svgPath}
                            download={`signal-1986-${logo.id}.svg`}
                            className="inline-flex items-center gap-1.5 border border-white/15 px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-slate-200 uppercase hover:border-teal-400/50"
                          >
                            <Download className="h-3 w-3" /> SVG
                          </a>
                          <button
                            type="button"
                            disabled={rendering}
                            onClick={() =>
                              handleExportLogoPng(logo.svgPath, logo.width, logo.height, logo.id)
                            }
                            className="inline-flex items-center gap-1.5 border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[10px] tracking-wider text-amber-200 uppercase hover:bg-amber-500/20 disabled:opacity-50"
                          >
                            <Download className="h-3 w-3" /> Transparent PNG
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Palette */}
              <section>
                <h3 className="mb-3 border-b border-white/10 pb-2 font-serif text-lg text-slate-50">
                  Color Palette
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {BRAND_PALETTE.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => handleCopy(c.hex, c.id)}
                      className="flex flex-col border border-white/10 bg-[#0b1320] text-left transition hover:border-amber-400/40"
                    >
                      <div className="h-14 w-full" style={{ backgroundColor: c.hex }} />
                      <div className="space-y-0.5 p-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-slate-100">{c.name}</span>
                          <span className="font-mono text-[10px] text-amber-300">
                            {copiedKey === c.id ? 'COPIED' : c.hex.toUpperCase()}
                          </span>
                        </div>
                        <p className="font-mono text-[10px] text-slate-400">{c.eraNote}</p>
                        <p className="text-[11px] text-slate-500">{c.role}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              {/* Typography & Iconography */}
              <div className="grid gap-6 lg:grid-cols-2">
                <section>
                  <h3 className="mb-3 border-b border-white/10 pb-2 font-serif text-lg text-slate-50">
                    Typography Guidelines
                  </h3>
                  <div className="space-y-2.5">
                    {BRAND_TYPOGRAPHY.map((t) => (
                      <div key={t.role} className="border border-white/10 bg-[#0b1320] p-3">
                        <div className="flex items-baseline justify-between">
                          <span className="font-mono text-[10px] tracking-[0.16em] text-teal-300 uppercase">
                            {t.role}
                          </span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {t.family} · {t.weights}
                          </span>
                        </div>
                        <p
                          className="mt-1.5 text-base text-slate-100"
                          style={{
                            fontFamily:
                              t.role === 'Display Serif'
                                ? '"Cormorant Garamond", Georgia, serif'
                                : t.role === 'Technical Mono'
                                ? '"IBM Plex Mono", monospace'
                                : '"DM Sans", sans-serif',
                          }}
                        >
                          {t.sample}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">{t.usage}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className="mb-3 border-b border-white/10 pb-2 font-serif text-lg text-slate-50">
                    Iconography Index
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {BRAND_ICONOGRAPHY.map((ic) => (
                      <div
                        key={ic.id}
                        className="flex items-start gap-3 border border-white/10 bg-[#0b1320] p-3"
                      >
                        <svg
                          viewBox="0 0 34 32"
                          className="mt-0.5 h-8 w-8 shrink-0 text-amber-400"
                          dangerouslySetInnerHTML={{ __html: ic.svgPaths }}
                        />
                        <div>
                          <p className="text-xs font-medium text-slate-100">{ic.name}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400">{ic.meaning}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {tab === 'covers' && (
            <div className="space-y-8">
              {/* Official Key Art */}
              <section>
                <div className="mb-3 flex items-baseline justify-between border-b border-white/10 pb-2">
                  <h3 className="font-serif text-lg text-slate-50">
                    Official Key Art (Text-Free Masters)
                  </h3>
                  <span className="font-mono text-[10px] tracking-[0.16em] text-amber-300/90 uppercase">
                    Concept / Promotional Art — Not Gameplay
                  </span>
                </div>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                  {OFFICIAL_KEY_ART.map((art) => (
                    <div
                      key={art.id}
                      className="flex flex-col border border-white/10 bg-[#0b1320]"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden bg-black">
                        <img
                          src={KEY_ART_MAP[art.id]}
                          alt={art.altText}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-3">
                        <div>
                          <p className="font-mono text-[10px] text-teal-300 uppercase">
                            {art.aspectLabel} · Text-Free
                          </p>
                          <p className="mt-0.5 text-xs font-medium text-slate-100">{art.label}</p>
                          <p className="mt-1 text-[11px] text-slate-400">{art.caption}</p>
                        </div>
                        <button
                          type="button"
                          disabled={rendering}
                          onClick={() => handleDownloadTextFreeKeyArt(art.id)}
                          className="mt-3 inline-flex w-full items-center justify-center gap-1.5 border border-amber-400/40 bg-amber-500/10 py-1.5 font-mono text-[10px] tracking-wider text-amber-200 uppercase hover:bg-amber-500/20 disabled:opacity-50"
                        >
                          <Download className="h-3 w-3" /> Export PNG
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 3 Season Posters */}
              <section>
                <h3 className="mb-3 border-b border-white/10 pb-2 font-serif text-lg text-slate-50">
                  Season Posters (S1 – S3)
                </h3>
                <div className="grid gap-4 md:grid-cols-3">
                  {SEASON_POSTERS.map((poster) => (
                    <div
                      key={poster.season}
                      className="flex flex-col justify-between border border-white/10 bg-[#0b1320] p-4"
                    >
                      <div>
                        <p
                          className="font-mono text-[10px] tracking-[0.2em] uppercase"
                          style={{ color: poster.accent }}
                        >
                          {poster.code} · {poster.yearsLabel}
                        </p>
                        <h4 className="mt-1 font-serif text-2xl text-slate-50">{poster.title}</h4>
                        <p className="mt-1 text-xs text-slate-400">{poster.tagline}</p>
                        <p className="mt-2 font-mono text-[10px] text-slate-500">
                          {poster.episodeRange}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={rendering}
                        onClick={() => handleDownloadSeasonPoster(poster.season)}
                        className="mt-4 inline-flex items-center justify-center gap-1.5 border border-white/15 py-2 font-mono text-[10px] tracking-wider text-slate-200 uppercase hover:border-amber-400/50 disabled:opacity-50"
                      >
                        <Download className="h-3 w-3" /> Render 4:5 Poster PNG
                      </button>
                    </div>
                  ))}
                </div>
              </section>

              {/* 15 Canonical Episode Covers */}
              <section>
                <h3 className="mb-3 border-b border-white/10 pb-2 font-serif text-lg text-slate-50">
                  Episode Cover Collection (All 15 Canonical Episodes · Spoiler-Safe)
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {EPISODE_COVERS.map((cov) => (
                    <div
                      key={cov.episodeId}
                      className="flex items-start justify-between gap-3 border border-white/10 bg-[#0b1320] p-3"
                    >
                      <div className="min-w-0">
                        <p
                          className="font-mono text-[10px] tracking-[0.16em] uppercase"
                          style={{ color: cov.accent }}
                        >
                          {cov.code} · {cov.year} · {cov.frequencyCode}
                        </p>
                        <p className="truncate font-serif text-base text-slate-100">{cov.title}</p>
                        <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
                          {cov.spoilerSafeTagline}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={rendering}
                        onClick={() => handleDownloadEpisodeCover(cov.episodeId)}
                        className="shrink-0 border border-white/15 p-2 text-slate-300 hover:border-amber-400/50 hover:text-amber-200 disabled:opacity-50"
                        title={`Export ${cov.code} cover PNG`}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {tab === 'social' && (
            <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                  <h3 className="font-serif text-lg text-slate-50">
                    15 Reusable Social Creative Templates
                  </h3>
                  <select
                    value={selectedFormat}
                    onChange={(e) => setSelectedFormat(e.target.value as ShareFormatId)}
                    className="border border-white/15 bg-[#0b1320] px-2.5 py-1.5 font-mono text-[11px] text-slate-200"
                    aria-label="Output platform dimensions"
                  >
                    {SHARE_FORMATS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label} ({f.usageHint})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid gap-2 sm:grid-cols-2">
                  {SOCIAL_CREATIVE_TEMPLATES.map((tpl) => {
                    const active = tpl.id === selectedTemplateId;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setSelectedTemplateId(tpl.id);
                          setSelectedFormat(tpl.defaultFormatId);
                          setCustomSubline('');
                        }}
                        className={`border p-2.5 text-left transition ${
                          active
                            ? 'border-amber-400/70 bg-amber-500/10'
                            : 'border-white/10 bg-[#0b1320] hover:border-white/25'
                        }`}
                      >
                        <p className="font-mono text-[10px] tracking-[0.14em] text-teal-300 uppercase">
                          {tpl.label}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-slate-100">{tpl.headline}</p>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-2 border border-white/10 bg-[#0b1320] p-3.5">
                  <label className="block font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                    Optional Subline Override
                  </label>
                  <input
                    type="text"
                    value={customSubline}
                    onChange={(e) => setCustomSubline(e.target.value)}
                    placeholder={selectedTemplate.subline}
                    className="w-full border border-white/15 bg-[#05080d] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(selectedTemplate.caption, selectedTemplate.id)}
                      className="inline-flex items-center gap-1.5 border border-white/15 px-3 py-2 font-mono text-[10px] tracking-wider text-slate-200 uppercase hover:border-teal-400/50"
                    >
                      {copiedKey === selectedTemplate.id ? (
                        <Check className="h-3.5 w-3.5 text-teal-300" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      {copiedKey === selectedTemplate.id ? 'Caption Copied' : 'Copy Caption'}
                    </button>
                    <button
                      type="button"
                      disabled={rendering}
                      onClick={handleRenderSocial}
                      className="inline-flex items-center gap-1.5 border border-amber-400/50 bg-amber-500/15 px-4 py-2 font-mono text-[10px] tracking-wider text-amber-200 uppercase hover:bg-amber-500/25 disabled:opacity-50"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      {rendering ? 'Rendering…' : 'Render Preview'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Preview Column */}
              <div className="flex flex-col border border-white/10 bg-[#0b1320] p-4">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-slate-400 uppercase">
                    Live Export Preview
                  </span>
                  <span className="font-mono text-[10px] text-amber-300 uppercase">
                    {selectedTemplate.classification.replace(/_/g, ' ')}
                  </span>
                </div>
                <div className="flex min-h-[260px] flex-1 items-center justify-center border border-white/5 bg-[#05080d] p-2">
                  {previewCard ? (
                    <img
                      src={previewCard.previewUrl}
                      alt="Rendered social creative preview"
                      className="max-h-[380px] max-w-full object-contain"
                    />
                  ) : (
                    <div className="max-w-xs text-center text-xs text-slate-500">
                      Choose a template and click <span className="text-slate-300">Render Preview</span>{' '}
                      to generate a verified PNG export through the shared Share Studio pipeline.
                    </div>
                  )}
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-400">
                  {selectedTemplate.caption}
                </p>
                {previewCard && (
                  <button
                    type="button"
                    onClick={() => downloadCardPng(previewCard)}
                    className="mt-3 inline-flex items-center justify-center gap-2 border border-amber-400/50 bg-amber-500/15 py-2 font-mono text-[11px] tracking-wider text-amber-200 uppercase hover:bg-amber-500/25"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download {previewCard.width}×{previewCard.height} PNG
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === 'campaigns' && (
            <div className="grid gap-4 md:grid-cols-2">
              {CAMPAIGN_CONCEPTS.map((camp) => (
                <article
                  key={camp.id}
                  className="flex flex-col justify-between border border-white/10 bg-[#0b1320] p-4"
                >
                  <div>
                    <h3 className="font-serif text-xl text-slate-50">{camp.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{camp.hook}</p>
                    <p className="mt-2 font-mono text-[10px] text-teal-300 uppercase">
                      Audience: {camp.audience}
                    </p>
                    <ol className="mt-3 space-y-1.5 text-xs text-slate-400">
                      {camp.phases.map((ph, idx) => (
                        <li key={idx} className="flex gap-2">
                          <span className="font-mono text-amber-400">0{idx + 1}.</span>
                          <span>{ph}</span>
                        </li>
                      ))}
                    </ol>
                    <p className="mt-3 border-t border-white/10 pt-2.5 text-[11px] text-slate-400">
                      <span className="font-mono text-[10px] text-slate-500 uppercase">
                        Key Visual:{' '}
                      </span>
                      {camp.keyVisual}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                    <p className="truncate text-[11px] italic text-slate-300">“{camp.samplePost}”</p>
                    <button
                      type="button"
                      onClick={() => handleCopy(camp.samplePost, camp.id)}
                      className="shrink-0 border border-white/15 px-2.5 py-1 font-mono text-[10px] text-slate-200 uppercase hover:border-amber-400/50"
                    >
                      {copiedKey === camp.id ? 'Copied' : 'Copy Post'}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {tab === 'press' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border border-amber-400/25 bg-amber-950/20 p-4">
                <div>
                  <p className="font-mono text-[10px] tracking-[0.18em] text-amber-300 uppercase">
                    Press Kit Integrity Check
                  </p>
                  <p className="mt-1 text-xs text-slate-300">{PRESS_KIT.mediaNote}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={downloadPressKitMarkdown}
                    className="inline-flex items-center gap-1.5 border border-amber-400/50 bg-amber-500/15 px-3 py-2 font-mono text-[10px] tracking-wider text-amber-200 uppercase hover:bg-amber-500/25"
                  >
                    <FileText className="h-3.5 w-3.5" /> Press Kit (.md)
                  </button>
                  <button
                    type="button"
                    onClick={downloadAssetManifestJson}
                    className="inline-flex items-center gap-1.5 border border-teal-400/40 bg-teal-500/10 px-3 py-2 font-mono text-[10px] tracking-wider text-teal-200 uppercase hover:bg-teal-500/20"
                  >
                    <FileJson className="h-3.5 w-3.5" /> Manifest (.json)
                  </button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <section className="space-y-2 border border-white/10 bg-[#0b1320] p-4">
                  <h3 className="font-serif text-lg text-slate-50">Fact Sheet</h3>
                  <dl className="space-y-1.5 text-xs">
                    {[
                      ['Title', PRESS_KIT.title],
                      ['Tagline', PRESS_KIT.tagline],
                      ['Genre', PRESS_KIT.genre],
                      ['Art Style', PRESS_KIT.artStyle],
                      ['Episodes', PRESS_KIT.episodes],
                      ['Endings', PRESS_KIT.endings],
                      ['Developer', PRESS_KIT.developerPlaceholder],
                      ['Release Date', PRESS_KIT.releaseDateStatus],
                      ['Pricing', PRESS_KIT.priceStatus],
                      ['Contact', PRESS_KIT.contactEmailPlaceholder],
                    ].map(([k, v]) => (
                      <div key={k} className="grid grid-cols-[110px_1fr] gap-2 border-b border-white/5 pb-1">
                        <dt className="font-mono text-[10px] text-slate-500 uppercase">{k}</dt>
                        <dd className="text-slate-200">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </section>

                <section className="space-y-3 border border-white/10 bg-[#0b1320] p-4">
                  <div>
                    <h3 className="font-serif text-lg text-slate-50">Short Description</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {PRESS_KIT.shortDescription}
                    </p>
                  </div>
                  <div>
                    <h4 className="font-mono text-[10px] tracking-[0.16em] text-teal-300 uppercase">
                      Confirmed Technical Specifications
                    </h4>
                    <ul className="mt-1.5 space-y-1 text-xs text-slate-400">
                      {PRESS_KIT.technicalSpecs.map((s) => (
                        <li key={s}>· {s}</li>
                      ))}
                    </ul>
                  </div>
                </section>
              </div>

              {/* Asset Manifest Table */}
              <section className="border border-white/10 bg-[#0b1320] p-4">
                <h3 className="mb-3 font-serif text-lg text-slate-50">
                  Asset Manifest & Licensing Record ({ASSET_MANIFEST.length} files)
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 font-mono text-[10px] text-slate-400 uppercase">
                        <th className="py-2 pr-3">Filename</th>
                        <th className="py-2 pr-3">Class</th>
                        <th className="py-2 pr-3">Size</th>
                        <th className="py-2 pr-3">Intended Use</th>
                        <th className="py-2">Licensing / Label Note</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-slate-300">
                      {ASSET_MANIFEST.map((a) => (
                        <tr key={a.path}>
                          <td className="py-2 pr-3 font-mono text-[11px] text-amber-200">
                            {a.filename}
                          </td>
                          <td className="py-2 pr-3 font-mono text-[10px] text-teal-300 uppercase">
                            {a.classification.replace(/_/g, ' ')}
                          </td>
                          <td className="py-2 pr-3 text-slate-400">{a.dimensions}</td>
                          <td className="py-2 pr-3 text-slate-300">{a.intendedUse}</td>
                          <td className="py-2 text-[11px] text-slate-400">{a.licensingStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
