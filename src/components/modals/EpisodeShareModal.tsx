import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  Share2,
  Shield,
  ShieldOff,
  X,
} from 'lucide-react';
import type { ArcadeGameId, EpisodeDef, GameState, RouteId } from '../../types/game';
import { EPISODES } from '../../data/episodes';
import { ACHIEVEMENTS, ENDINGS, EVIDENCE_NODES } from '../../data/world';
import {
  buildApprovedShareUrl,
  getUnlockedArcadeEntries,
  listShareTemplates,
  SHARE_COLOR_GRADES,
  SHARE_FORMATS,
  type ShareCardAspect,
  type ShareCardSubjectOptions,
  type ShareCardTemplateId,
  type ShareColorGradeId,
  type ShareFormatId,
} from '../../logic/shareStudioEngine';
import {
  canNativeShareFiles,
  copyCardImageToClipboard,
  downloadCardPng,
  renderShareStudioCard,
  shareCardToApps,
  type RenderedShareCard,
} from '../../utils/episodeShareCard';
import CinematicReplayModal from './CinematicReplayModal';
import { soundEngine } from '../../audio/soundEngine';

export interface EpisodeShareModalProps {
  episode: EpisodeDef;
  playerName: string;
  route: RouteId;
  casePct: number;
  achievementsUnlocked: number;
  totalAchievements: number;
  cycleCount: number;
  currentRoomName?: string;
  /** Full canonical GameState enables all 10 templates & isolated Replay Gallery */
  gameState?: GameState;
  /** Optional Photo Mode capture data URL & metadata */
  initialTemplate?: ShareCardTemplateId;
  initialTab?: 'studio' | 'replay';
  capturedPhoto?: {
    dataUrl: string;
    label?: string;
    roomName?: string;
    colorGrade?: ShareColorGradeId;
  } | null;
  onClose: () => void;
  onRecordShare?: (meta: { aspect: ShareCardAspect; method: string; spoilerShield: boolean }) => void;
}

export default function EpisodeShareModal({
  episode,
  playerName,
  route,
  casePct,
  achievementsUnlocked,
  totalAchievements,
  cycleCount,
  currentRoomName,
  gameState,
  initialTemplate,
  initialTab = 'studio',
  capturedPhoto,
  onClose,
  onRecordShare,
}: EpisodeShareModalProps) {
  const effectiveState: GameState = useMemo(() => {
    if (gameState) return gameState;
    return {
      playerName,
      started: true,
      currentEpisodeIndex: episode.index,
      highestEpisodeIndex: episode.index,
      completedEpisodes: [],
      stats: { trust: 50, fear: 20, evidence: casePct, paradox: 10 },
      routeScores: { OBSERVER: 0, TRUTHSEEKER: 0, PROTECTOR: 0, PARADOXIST: 0, ARCHITECT: 0 },
      inspectedHotspots: {},
      currentRoomByEpisode: {},
      dialogueDone: {},
      dialogueIndexByEpisode: {},
      dialogueTranscripts: {},
      puzzleState: {},
      episodeDecisions: {},
      pendingOutcomeEpisodeId: null,
      discoveredEvidence: [],
      pinnedEvidence: [],
      discoveredLinks: [],
      confirmedTheories: [],
      inventory: [],
      unlockedTimeline: [],
      unlockedLocations: [],
      unlockedPeople: [],
      relations: {},
      discoveries: [],
      consequences: [],
      playedCassettes: [],
      completedMissions: [],
      missionStepIndex: {},
      arcadeUnlocked: false,
      terminalUnlocked: false,
      onboardingStep: 4,
      onboardingDismissed: true,
      unlockedSystems: [],
      unlockedAchievements: Array.from({ length: achievementsUnlocked }, (_, i) =>
        ACHIEVEMENTS[i]?.id ?? `ach_${i}`
      ),
      unlockedEndings: [],
      lastEndingId: null,
      terminalHistory: [],
      lastSavedAt: null,
      playerNotes: '',
      itemInteractionsFound: [],
      unlockedArcadeSecrets: [],
      visitedChoiceIds: [],
      tunedFrequencies: [],
      reversedTapes: [],
      activeFalseTrailId: null,
      revisedFalseTrails: [],
      resolvedConfrontations: [],
      claimedCausalEchoes: [],
      paradoxWhispersUsed: [],
      scannedMapAnomalies: [],
      inspectedItems: [],
      personTags: {},
      evidenceTags: {},
      deredactedDocs: [],
      cycleCount,
      checkpoints: {},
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
        lastGame: null,
        gamesPlayed: 0,
        badges: [],
        mazeMaxStage: 0,
        cabinet09Unlocked: false,
        cabinet09Symbols: [],
        cabinet09FlickerCaptured: false,
      },
    } as unknown as GameState;
  }, [gameState, playerName, episode.index, casePct, achievementsUnlocked, cycleCount]);

  const templates = useMemo(
    () => listShareTemplates(effectiveState, Boolean(capturedPhoto?.dataUrl)),
    [effectiveState, capturedPhoto?.dataUrl]
  );

  const [tab, setTab] = useState<'studio' | 'replay'>(initialTab);
  const [template, setTemplate] = useState<ShareCardTemplateId>(
    initialTemplate && templates.find((t) => t.id === initialTemplate)?.available
      ? initialTemplate
      : capturedPhoto?.dataUrl
      ? 'photo_mode'
      : 'episode'
  );
  const [formatId, setFormatId] = useState<ShareFormatId>('landscape_1200x675');
  const [colorGrade, setColorGrade] = useState<ShareColorGradeId>(
    capturedPhoto?.colorGrade ?? 'noir_original'
  );
  // Strict spoiler-free defaults; player must opt in to spoilers or personal stats
  const [includeSpoilers, setIncludeSpoilers] = useState(false);
  const [includeStats, setIncludeStats] = useState(false);
  const [includeBranding, setIncludeBranding] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [fieldNote, setFieldNote] = useState('');

  // Optional subject selectors
  const [subjectEpisodeId, setSubjectEpisodeId] = useState(episode.id);
  const [subjectSeason, setSubjectSeason] = useState<1 | 2 | 3>(episode.season);
  const [subjectEndingId, setSubjectEndingId] = useState<string>(
    effectiveState.unlockedEndings[0] ?? ''
  );
  const [subjectAchievementId, setSubjectAchievementId] = useState<string>(
    effectiveState.unlockedAchievements[0] ?? ''
  );
  const [subjectEvidenceId, setSubjectEvidenceId] = useState<string>(
    effectiveState.discoveredEvidence[effectiveState.discoveredEvidence.length - 1] ?? ''
  );
  const [subjectArcadeId, setSubjectArcadeId] = useState<ArcadeGameId>(
    getUnlockedArcadeEntries(effectiveState)[0]?.id ?? 'runner'
  );
  const [subjectPhotoId, setSubjectPhotoId] = useState<string>(
    effectiveState.signalOs?.fieldPhotos?.[0]?.id ?? ''
  );

  const [card, setCard] = useState<RenderedShareCard | null>(null);
  const [rendering, setRendering] = useState(true);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [copiedImg, setCopiedImg] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const prevUrlRef = useRef<string | null>(null);

  const reachedEpisodes = useMemo(
    () => EPISODES.filter((e) => e.index <= effectiveState.highestEpisodeIndex),
    [effectiveState.highestEpisodeIndex]
  );
  const completedSeasons = useMemo(
    () =>
      ([1, 2, 3] as const).filter((s) =>
        EPISODES.filter((e) => e.season === s).every((e) =>
          effectiveState.completedEpisodes.includes(e.id)
        )
      ),
    [effectiveState.completedEpisodes]
  );
  const unlockedEndings = useMemo(
    () => ENDINGS.filter((e) => effectiveState.unlockedEndings.includes(e.id)),
    [effectiveState.unlockedEndings]
  );
  const unlockedAchievements = useMemo(
    () => ACHIEVEMENTS.filter((a) => effectiveState.unlockedAchievements.includes(a.id)),
    [effectiveState.unlockedAchievements]
  );
  const discoveredEvidence = useMemo(
    () => EVIDENCE_NODES.filter((e) => effectiveState.discoveredEvidence.includes(e.id)),
    [effectiveState.discoveredEvidence]
  );
  const arcadeEntries = useMemo(
    () => getUnlockedArcadeEntries(effectiveState),
    [effectiveState]
  );
  const fieldPhotos = useMemo(
    () => effectiveState.signalOs?.fieldPhotos ?? [],
    [effectiveState.signalOs?.fieldPhotos]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const subject: ShareCardSubjectOptions = useMemo(
    () => ({
      episodeId: subjectEpisodeId,
      season: subjectSeason,
      endingId: subjectEndingId || undefined,
      achievementId: subjectAchievementId || undefined,
      evidenceId: subjectEvidenceId || undefined,
      arcadeGameId: subjectArcadeId,
      fieldPhotoId: subjectPhotoId || undefined,
      capturedDataUrl: capturedPhoto?.dataUrl ?? null,
      capturedLabel: capturedPhoto?.label,
      capturedRoomName: capturedPhoto?.roomName,
    }),
    [
      subjectEpisodeId,
      subjectSeason,
      subjectEndingId,
      subjectAchievementId,
      subjectEvidenceId,
      subjectArcadeId,
      subjectPhotoId,
      capturedPhoto,
    ]
  );

  useEffect(() => {
    if (tab !== 'studio') return;
    let active = true;
    setRendering(true);
    setRenderError(null);

    const timer = window.setTimeout(async () => {
      try {
        const rendered = await renderShareStudioCard({
          template,
          format: formatId,
          state: effectiveState,
          episode,
          currentRoomName,
          includeSpoilers,
          includeStats,
          includeBranding,
          showLabels,
          colorGrade,
          fieldNote,
          subject,
        });
        if (!active) {
          URL.revokeObjectURL(rendered.previewUrl);
          return;
        }
        if (prevUrlRef.current) URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = rendered.previewUrl;
        setCard(rendered);
      } catch (err) {
        if (active) {
          setRenderError(
            err instanceof Error ? err.message : 'Unable to generate PNG snapshot.'
          );
        }
      } finally {
        if (active) setRendering(false);
      }
    }, 100);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    tab,
    template,
    formatId,
    effectiveState,
    episode,
    currentRoomName,
    includeSpoilers,
    includeStats,
    includeBranding,
    showLabels,
    colorGrade,
    fieldNote,
    subject,
  ]);

  useEffect(() => {
    return () => {
      if (prevUrlRef.current) {
        URL.revokeObjectURL(prevUrlRef.current);
        prevUrlRef.current = null;
      }
    };
  }, []);

  const approvedShareUrl = useMemo(() => buildApprovedShareUrl(episode.id), [episode.id]);
  const nativeFileShareSupported = useMemo(
    () => (card ? canNativeShareFiles(card.file) : canNativeShareFiles()),
    [card]
  );

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback((cur) => (cur === msg ? null : cur)), 3400);
  };

  const handleDownload = () => {
    if (!card) return;
    soundEngine.playClick();
    const res = downloadCardPng(card);
    if (res.ok) {
      showToast(`Saved ${card.filename} (${Math.round(card.byteLength / 1024)} KB)`);
      onRecordShare?.({
        aspect: formatId,
        method: 'download_png',
        spoilerShield: !includeSpoilers,
      });
    } else {
      showToast(res.reason || 'Download blocked on this browser.');
    }
  };

  const handleNativeShare = async () => {
    if (!card) return;
    soundEngine.playClick();
    try {
      const outcome = await shareCardToApps(
        card,
        card.caption,
        `SIGNAL 1986 · ${episode.code}`,
        approvedShareUrl
      );
      if (outcome === 'unsupported') {
        handleDownload();
      } else {
        showToast(
          outcome === 'shared'
            ? 'Card shared via system share sheet.'
            : 'Caption shared — save PNG to attach the image.'
        );
        onRecordShare?.({
          aspect: formatId,
          method: 'native_share',
          spoilerShield: !includeSpoilers,
        });
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      showToast('Share sheet canceled or blocked. Try Download PNG.');
    }
  };

  const handleCopyImage = async () => {
    if (!card) return;
    soundEngine.playClick();
    const ok = await copyCardImageToClipboard(card.blob);
    if (ok) {
      setCopiedImg(true);
      showToast('PNG image copied to clipboard.');
      onRecordShare?.({
        aspect: formatId,
        method: 'copy_image',
        spoilerShield: !includeSpoilers,
      });
      window.setTimeout(() => setCopiedImg(false), 2200);
    } else {
      showToast('Image clipboard unsupported — use Download PNG.');
    }
  };

  const handleCopyCaption = async () => {
    if (!card) return;
    soundEngine.playClick();
    try {
      await navigator.clipboard.writeText(card.caption);
      setCopiedCaption(true);
      showToast('Caption copied to clipboard.');
      window.setTimeout(() => setCopiedCaption(false), 2200);
    } catch {
      showToast('Clipboard permission blocked.');
    }
  };

  const activeFormatSpec = SHARE_FORMATS.find((f) => f.id === formatId) ?? SHARE_FORMATS[3];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060a]/88 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-studio-title"
    >
      <div className="flex max-h-[95dvh] w-full max-w-6xl flex-col overflow-hidden border border-[#2a384b] bg-[#090e15] shadow-2xl">
        {/* Header */}
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#1c2633] bg-[#0c121b] px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="font-mono text-[10px] text-[#e8aa4f]">
              Director&apos;s Lens · {episode.code} · {episode.year}
            </p>
            <h2
              id="share-studio-title"
              className="truncate font-display text-xl font-semibold text-[#f1f5f9] sm:text-2xl"
            >
              {tab === 'studio' ? 'Share Studio' : 'Cinematic Replay Gallery'}
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex border border-[#243244] bg-[#070b11] p-0.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setTab('studio');
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap px-3 font-mono text-[11px] transition-colors ${
                  tab === 'studio'
                    ? 'bg-[#e8aa4f] font-semibold text-[#07090d]'
                    : 'text-[#9fb0c2] hover:text-[#f8fafc]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5" />
                Share Studio
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setTab('replay');
                }}
                className={`inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap px-3 font-mono text-[11px] transition-colors ${
                  tab === 'replay'
                    ? 'bg-[#e8aa4f] font-semibold text-[#07090d]'
                    : 'text-[#9fb0c2] hover:text-[#f8fafc]'
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                Replays
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Share Studio"
              className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center border border-[#243040] bg-[#101722] text-[#9fb0c2] hover:border-[#e8aa4f] hover:text-[#f8fafc]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {tab === 'replay' ? (
          <CinematicReplayModal state={effectiveState} onClose={onClose} embedded />
        ) : (
          <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 sm:p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.85fr)]">
            {/* Left: Preview Stage & Actions */}
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-[#8ea0b5]">
                <span className="tabular-nums">
                  {activeFormatSpec.width} × {activeFormatSpec.height} px · {activeFormatSpec.ratioLabel}
                </span>
                <span className="text-[#6bc4be]">
                  {includeSpoilers ? 'Spoilers shown' : 'Spoiler-free'} ·{' '}
                  {includeStats ? 'Stats shown' : 'Clean matte'}
                </span>
              </div>

              <div className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden border border-[#1d2734] bg-[#05080d] p-3 sm:min-h-[380px]">
                {rendering && !card ? (
                  <p className="font-mono text-xs text-[#8ea0b5]">Rendering card preview…</p>
                ) : renderError ? (
                  <p className="max-w-md text-center font-mono text-xs text-[#e07b6b]">
                    {renderError}
                  </p>
                ) : card ? (
                  <img
                    src={card.previewUrl}
                    alt={`Share card preview: ${card.filename}`}
                    className={`max-h-[58dvh] w-auto max-w-full object-contain shadow-xl transition-opacity ${
                      rendering ? 'opacity-65' : 'opacity-100'
                    }`}
                  />
                ) : null}
              </div>

              {card && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#8ea0b5]">
                  <span className="font-mono tabular-nums">
                    {Math.round(card.byteLength / 1024)} KB PNG ·{' '}
                    {card.validatedPng ? 'Header verified' : 'Check dimensions'}
                    {card.usedFallbackArtwork ? ' · Procedural art' : ''}
                  </span>
                  {approvedShareUrl ? (
                    <span className="font-mono text-[#6bc4be]">Public URL attached</span>
                  ) : (
                    <span className="font-mono">No public URL configured</span>
                  )}
                </div>
              )}

              {feedback && (
                <div
                  role="status"
                  className="border border-[#2e5a4d] bg-[#0b1815] px-3 py-2 font-mono text-xs text-[#9dd4c2]"
                >
                  {feedback}
                </div>
              )}

              {/* Primary Export Row */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={handleDownload}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 bg-[#e8aa4f] px-4 font-mono text-xs font-semibold text-[#07090d] transition-colors hover:bg-[#f2be70] disabled:opacity-45"
                >
                  <Download className="h-4 w-4" />
                  Download PNG
                </button>
                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={handleCopyImage}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#2d3d52] bg-[#0e1520] px-4 font-mono text-xs text-[#f1f5f9] hover:border-[#6bc4be] disabled:opacity-45"
                >
                  {copiedImg ? (
                    <Check className="h-4 w-4 text-[#77c294]" />
                  ) : (
                    <Copy className="h-4 w-4 text-[#6bc4be]" />
                  )}
                  {copiedImg ? 'Copied PNG' : 'Copy Image'}
                </button>
                <button
                  type="button"
                  disabled={!card || rendering}
                  onClick={nativeFileShareSupported ? handleNativeShare : handleCopyCaption}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-[#2d3d52] bg-[#0e1520] px-4 font-mono text-xs text-[#f1f5f9] hover:border-[#e8aa4f] disabled:opacity-45"
                >
                  {nativeFileShareSupported ? (
                    <>
                      <Share2 className="h-4 w-4 text-[#e8aa4f]" />
                      Share…
                    </>
                  ) : copiedCaption ? (
                    <>
                      <Check className="h-4 w-4 text-[#77c294]" />
                      Copied Text
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#e8aa4f]" />
                      Copy Caption
                    </>
                  )}
                </button>
              </div>
              {nativeFileShareSupported && (
                <button
                  type="button"
                  disabled={!card}
                  onClick={handleCopyCaption}
                  className="self-start font-mono text-[11px] text-[#6bc4be] hover:text-[#9de0dc]"
                >
                  {copiedCaption ? 'Caption copied to clipboard' : 'Copy share caption separately'}
                </button>
              )}
            </div>

            {/* Right: Composition Controls */}
            <div className="flex flex-col gap-4 border-t border-[#1c2633] pt-4 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
              {/* 1. Template Grid (10 templates) */}
              <div>
                <h3 className="font-mono text-[11px] text-[#9fb0c2]">Card Template</h3>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {templates.map((t) => {
                    const active = template === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!t.available}
                        title={t.lockedReason || t.shortDesc}
                        onClick={() => {
                          soundEngine.playClick();
                          setTemplate(t.id);
                        }}
                        className={`flex min-h-[42px] flex-col items-start justify-center border px-2.5 py-1.5 text-left transition-colors disabled:opacity-38 ${
                          active
                            ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                            : 'border-[#202d3d] bg-[#0c121b] text-[#b4c3d3] hover:border-[#3c4e64]'
                        }`}
                      >
                        <span className="truncate font-mono text-[11px] font-medium max-w-full">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Conditional Subject Picker */}
              {template === 'episode' && reachedEpisodes.length > 1 && (
                <div>
                  <label htmlFor="studio-ep" className="block font-mono text-[11px] text-[#9fb0c2]">
                    Episode
                  </label>
                  <select
                    id="studio-ep"
                    value={subjectEpisodeId}
                    onChange={(e) => setSubjectEpisodeId(e.target.value)}
                    className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-2.5 text-xs text-[#f1f5f9] focus:border-[#e8aa4f] focus:outline-none"
                  >
                    {reachedEpisodes.map((ep) => (
                      <option key={ep.id} value={ep.id}>
                        {ep.code} ({ep.year}) — {ep.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {template === 'season' && completedSeasons.length > 0 && (
                <div>
                  <label htmlFor="studio-season" className="block font-mono text-[11px] text-[#9fb0c2]">
                    Completed Season
                  </label>
                  <select
                    id="studio-season"
                    value={subjectSeason}
                    onChange={(e) => setSubjectSeason(Number(e.target.value) as 1 | 2 | 3)}
                    className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-2.5 text-xs text-[#f1f5f9]"
                  >
                    {completedSeasons.map((s) => (
                      <option key={s} value={s}>
                        Season 0{s}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {template === 'ending' && unlockedEndings.length > 0 && (
                <div>
                  <label htmlFor="studio-end" className="block font-mono text-[11px] text-[#9fb0c2]">
                    Unlocked Ending
                  </label>
                  <select
                    id="studio-end"
                    value={subjectEndingId}
                    onChange={(e) => setSubjectEndingId(e.target.value)}
                    className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-2.5 text-xs text-[#f1f5f9]"
                  >
                    {unlockedEndings.map((end) => (
                      <option key={end.id} value={end.id}>
                        {end.code} — {includeSpoilers ? end.title : 'Sealed Ending'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {template === 'achievement' && unlockedAchievements.length > 0 && (
                <div>
                  <label htmlFor="studio-ach" className="block font-mono text-[11px] text-[#9fb0c2]">
                    Unlocked Achievement
                  </label>
                  <select
                    id="studio-ach"
                    value={subjectAchievementId}
                    onChange={(e) => setSubjectAchievementId(e.target.value)}
                    className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-2.5 text-xs text-[#f1f5f9]"
                  >
                    {unlockedAchievements.map((ach) => (
                      <option key={ach.id} value={ach.id}>
                        {ach.secret && !includeSpoilers ? 'Hidden Badge' : ach.title} ({ach.tier})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {template === 'evidence' && discoveredEvidence.length > 0 && (
                <div>
                  <label htmlFor="studio-ev" className="block font-mono text-[11px] text-[#9fb0c2]">
                    Discovered Evidence
                  </label>
                  <select
                    id="studio-ev"
                    value={subjectEvidenceId}
                    onChange={(e) => setSubjectEvidenceId(e.target.value)}
                    className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-2.5 text-xs text-[#f1f5f9]"
                  >
                    {discoveredEvidence.map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {includeSpoilers ? ev.title : `Evidence (${ev.year})`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {template === 'arcade' && arcadeEntries.length > 0 && (
                <div>
                  <label htmlFor="studio-arc" className="block font-mono text-[11px] text-[#9fb0c2]">
                    Cabinet Record
                  </label>
                  <select
                    id="studio-arc"
                    value={subjectArcadeId}
                    onChange={(e) => setSubjectArcadeId(e.target.value as ArcadeGameId)}
                    className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-2.5 text-xs text-[#f1f5f9]"
                  >
                    {arcadeEntries.map((ar) => (
                      <option key={ar.id} value={ar.id}>
                        {ar.label} — {ar.score.toLocaleString()} pts
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {template === 'photo_mode' && !capturedPhoto?.dataUrl && fieldPhotos.length > 0 && (
                <div>
                  <label htmlFor="studio-ph" className="block font-mono text-[11px] text-[#9fb0c2]">
                    Field Contact Sheet Photo
                  </label>
                  <select
                    id="studio-ph"
                    value={subjectPhotoId}
                    onChange={(e) => setSubjectPhotoId(e.target.value)}
                    className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-2.5 text-xs text-[#f1f5f9]"
                  >
                    {fieldPhotos.map((ph) => (
                      <option key={ph.id} value={ph.id}>
                        {ph.episodeCode} · {ph.subjectTitle}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 2. All 7 Purpose-Built Formats */}
              <div>
                <h3 className="font-mono text-[11px] text-[#9fb0c2]">Export Format</h3>
                <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                  {SHARE_FORMATS.map((fmt) => {
                    const active = formatId === fmt.id;
                    return (
                      <button
                        key={fmt.id}
                        type="button"
                        onClick={() => {
                          soundEngine.playClick();
                          setFormatId(fmt.id);
                        }}
                        className={`flex min-h-[42px] flex-col items-start justify-center border px-2.5 py-1 text-left transition-colors ${
                          active
                            ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                            : 'border-[#202d3d] bg-[#0c121b] text-[#9fb0c2] hover:border-[#3c4e64]'
                        }`}
                      >
                        <span className="font-mono text-[11px] font-medium">{fmt.shortLabel}</span>
                        <span className="font-mono text-[10px] tabular-nums text-[#728499]">
                          {fmt.width}×{fmt.height}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 3. Colour Grading */}
              <div>
                <h3 className="font-mono text-[11px] text-[#9fb0c2]">Color Grading</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SHARE_COLOR_GRADES.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        soundEngine.playClick();
                        setColorGrade(g.id);
                      }}
                      className={`min-h-[34px] whitespace-nowrap border px-2.5 font-mono text-[10px] transition-colors ${
                        colorGrade === g.id
                          ? 'border-[#6bc4be] bg-[#0d1f21] text-[#d6f5f2]'
                          : 'border-[#202d3d] bg-[#0c121b] text-[#9fb0c2] hover:border-[#3c4e64]'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 4. Privacy & Overlay Toggles */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  aria-pressed={includeSpoilers}
                  onClick={() => {
                    soundEngine.playClick();
                    setIncludeSpoilers((v) => !v);
                  }}
                  className={`flex min-h-[42px] w-full items-center justify-between gap-2 border px-3 py-2 text-left text-xs ${
                    includeSpoilers
                      ? 'border-[#6b4f26] bg-[#17120a] text-[#f0be70]'
                      : 'border-[#2b5250] bg-[#0a1819] text-[#a7dcd8]'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {includeSpoilers ? (
                      <ShieldOff className="h-4 w-4 shrink-0" />
                    ) : (
                      <Shield className="h-4 w-4 shrink-0" />
                    )}
                    {includeSpoilers ? 'Spoilers included' : 'Spoiler-free (default)'}
                  </span>
                  <span className="font-mono text-[10px]">
                    {includeSpoilers ? 'ON' : 'OFF'}
                  </span>
                </button>

                <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    aria-pressed={includeStats}
                    onClick={() => {
                      soundEngine.playClick();
                      setIncludeStats((v) => !v);
                    }}
                    className={`min-h-[38px] border px-2 ${
                      includeStats
                        ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                        : 'border-[#202d3d] bg-[#0c121b] text-[#9fb0c2]'
                    }`}
                  >
                    Stats: {includeStats ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={showLabels}
                    onClick={() => {
                      soundEngine.playClick();
                      setShowLabels((v) => !v);
                    }}
                    className={`min-h-[38px] border px-2 ${
                      showLabels
                        ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                        : 'border-[#202d3d] bg-[#0c121b] text-[#9fb0c2]'
                    }`}
                  >
                    Labels: {showLabels ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={includeBranding}
                    onClick={() => {
                      soundEngine.playClick();
                      setIncludeBranding((v) => !v);
                    }}
                    className={`min-h-[38px] border px-2 ${
                      includeBranding
                        ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                        : 'border-[#202d3d] bg-[#0c121b] text-[#9fb0c2]'
                    }`}
                  >
                    Brand: {includeBranding ? 'On' : 'Off'}
                  </button>
                </div>
              </div>

              {/* 5. Optional Field Note */}
              <div>
                <div className="flex items-center justify-between font-mono text-[10px] text-[#9fb0c2]">
                  <label htmlFor="share-note-input">Caption note (optional)</label>
                  <span className="tabular-nums text-[#6d7e92]">{fieldNote.length}/80</span>
                </div>
                <input
                  id="share-note-input"
                  type="text"
                  maxLength={80}
                  value={fieldNote}
                  onChange={(e) => setFieldNote(e.target.value)}
                  placeholder="Write a personal note for the card…"
                  className="mt-1 min-h-[42px] w-full border border-[#243244] bg-[#070b11] px-3 text-xs text-[#f1f5f9] placeholder:text-[#5b6c80] focus:border-[#e8aa4f] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
