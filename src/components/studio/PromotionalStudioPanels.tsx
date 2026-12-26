import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  Film,
  Grid2x2,
  Lock,
  Maximize2,
  Pause,
  Play,
  RotateCcw,
  Square,
  Upload,
  Video,
} from 'lucide-react';
import type { CharacterArchetypeId } from '../../assets/3d/characters/characterRig';
import type { CharacterExpressionId } from '../../assets/3d/animations/facialExpressions';
import type { EpisodeDef, GameState, YearKey } from '../../types/game';
import { SHARE_COLOR_GRADES, type ShareColorGradeId } from '../../logic/shareStudioEngine';
import {
  CHARACTER_CAMERA_PRESETS,
  CHARACTER_EQUIPMENT_OPTIONS,
  CHARACTER_EXPRESSION_OPTIONS,
  CHARACTER_POSE_PRESETS,
  DEFAULT_STUDIO_BRANDING,
  DEFAULT_STUDIO_RENDER_SETTINGS,
  detectVideoCaptureSupport,
  ENVIRONMENT_CAMERA_PRESETS,
  ENVIRONMENT_FLYTHROUGH_PATHS,
  getAvailableStudioCharacters,
  getAvailableStudioEnvironments,
  getDefaultStudioPresentation,
  resolveStudioExportFormat,
  SHOWCASE_TEMPLATES,
  STUDIO_EXPORT_FORMATS,
  STUDIO_LIGHTING_PRESETS,
  type CharacterCameraPresetId,
  type CharacterEquipmentOptionId,
  type CharacterPresentationMode,
  type CharacterStudioPoseId,
  type EnvironmentCameraPresetId,
  type EnvironmentFlythroughId,
  type ShowcaseTemplateId,
  type StudioBackgroundMode,
  type StudioBrandingOptions,
  type StudioExportFormatId,
  type StudioLightingPresetId,
  type StudioRenderSettings,
} from '../../logic/mediaStudioEngine';
import {
  composeBeforeAfterPng,
  composePromotionalPng,
  composeTurnaroundSheetPng,
  startCanvasVideoRecording,
  triggerAssetDownload,
  type ActiveVideoRecording,
  type StudioExportedAsset,
} from '../../utils/studioExport';
import {
  CharacterStudioViewport,
  type CharacterInspectionLabState,
  type CharacterStudioViewportHandle,
} from './CharacterStudioViewport';
import type {
  InspectionMaterialFilter,
  InspectionShadingMode,
} from '../../assets/3d/characters/flagshipCharacterMaster';
import {
  EnvironmentStudioViewport,
  type EnvironmentStudioViewportHandle,
} from './EnvironmentStudioViewport';

export type PromotionalTabId = 'character' | 'environment' | 'showcase';

interface PromotionalStudioPanelsProps {
  activeTab: PromotionalTabId;
  gameState?: GameState | null;
  currentEpisode?: EpisodeDef | null;
  currentRoomId?: string;
  creatorUnlockAll: boolean;
  onStatus: (msg: string | null) => void;
  onOpenPhotoMode?: () => void;
}

const controlBtn = (active: boolean) =>
  `whitespace-nowrap shrink-0 border px-2.5 py-1.5 font-mono text-[10px] tracking-[0.12em] uppercase transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 ${
    active
      ? 'border-amber-400 bg-amber-500/20 text-amber-200'
      : 'border-white/12 bg-[#0d1522] text-slate-300 hover:border-white/30 hover:text-white'
  }`;

const sectionTitle =
  'mb-2 font-mono text-[10px] tracking-[0.2em] text-teal-300/90 uppercase border-b border-white/10 pb-1';

const InspectorSection: React.FC<{
  title: string;
  defaultOpen?: boolean;
  meta?: string;
  children: React.ReactNode;
}> = ({ title, defaultOpen = false, meta, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="border-b border-white/10 last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 py-2.5 text-left font-mono text-[10px] tracking-[0.18em] text-teal-300/95 uppercase transition hover:text-amber-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
      >
        <span className="flex items-center gap-1.5 whitespace-nowrap">
          {open ? (
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 shrink-0 text-slate-500" />
          )}
          {title}
        </span>
        {meta && (
          <span className="truncate font-mono text-[9px] tracking-normal text-slate-400 normal-case">
            {meta}
          </span>
        )}
      </button>
      {open && <div className="space-y-2.5 pb-3.5 pt-0.5">{children}</div>}
    </section>
  );
};

export const PromotionalStudioPanels: React.FC<PromotionalStudioPanelsProps> = ({
  activeTab,
  gameState,
  currentEpisode,
  currentRoomId,
  creatorUnlockAll,
  onStatus,
  onOpenPhotoMode,
}) => {
  const characters = useMemo(
    () => getAvailableStudioCharacters(gameState, creatorUnlockAll),
    [gameState, creatorUnlockAll]
  );
  const environments = useMemo(
    () => getAvailableStudioEnvironments(gameState, creatorUnlockAll),
    [gameState, creatorUnlockAll]
  );
  const videoCaps = useMemo(() => detectVideoCaptureSupport(), []);

  // Shared independent render settings (never alters gameplay graphics settings)
  const [renderSettings, setRenderSettings] = useState<StudioRenderSettings>(
    DEFAULT_STUDIO_RENDER_SETTINGS
  );

  // Character Studio state
  const [characterId, setCharacterId] = useState<CharacterArchetypeId>('investigator');
  const [charYear, setCharYear] = useState<YearKey>(1986);
  const [charPose, setCharPose] = useState<CharacterStudioPoseId>(
    () => getDefaultStudioPresentation('investigator').pose
  );
  const [charEquipment, setCharEquipment] = useState<CharacterEquipmentOptionId>(
    () => getDefaultStudioPresentation('investigator').equipment
  );
  const [charExpression, setCharExpression] = useState<CharacterExpressionId>('neutral');
  const [charLighting, setCharLighting] = useState<StudioLightingPresetId>('hero_lighting');
  const [charCamera, setCharCamera] = useState<CharacterCameraPresetId>('three_quarter');
  const [turntablePlaying, setTurntablePlaying] = useState(false);
  const [turntableSpeed, setTurntableSpeed] = useState(0.9);
  const [animationPlaying, setAnimationPlaying] = useState(true);
  const [hideControls, setHideControls] = useState(false);
  const [rigStats, setRigStats] = useState<{
    rigMode: string;
    bones: number;
    vertices: number;
    triangles: number;
    meshes?: number;
    skinnedMeshes?: number;
    uniqueMaterials?: number;
    buildTimeMs?: number;
  } | null>(null);
  const [inspectionLab, setInspectionLab] = useState<CharacterInspectionLabState>({
    neutralAnatomy: false,
    shadingMode: 'pbr',
    materialFilter: 'all',
    showSkeleton: false,
    showLandmarks: false,
    showSockets: false,
    stressTest: false,
    hideHeadwear: false,
    hideEquipment: false,
    hideOuterCoat: false,
    hideScarf: false,
  });

  // Environment Studio state
  const initialEnv = useMemo(
    () =>
      environments.find((e) => e.episodeId === currentEpisode?.id && e.unlocked) ??
      environments.find((e) => e.unlocked) ??
      environments[0],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );
  const [envEpisodeId, setEnvEpisodeId] = useState(initialEnv?.episodeId ?? 's1e1');
  const [envRoomId, setEnvRoomId] = useState(currentRoomId || initialEnv?.roomId || 's1e1_river_road');
  const [envYear, setEnvYear] = useState<YearKey>(initialEnv?.year ?? 1986);
  const [envLighting, setEnvLighting] = useState<'scene_default' | StudioLightingPresetId>(
    'scene_default'
  );
  const [envCamera, setEnvCamera] = useState<EnvironmentCameraPresetId>('establishing');
  const [focalLengthMm, setFocalLengthMm] = useState(28);
  const [flythroughId, setFlythroughId] = useState<EnvironmentFlythroughId>('slow_dolly_in');
  const [flythroughPlaying, setFlythroughPlaying] = useState(false);
  const [includeCharacter, setIncludeCharacter] = useState(true);
  const [envCharacterId, setEnvCharacterId] = useState<CharacterArchetypeId>('investigator');

  // Showcase & Compare state
  const [templateId, setTemplateId] = useState<ShowcaseTemplateId>('character_reveal');
  const [branding, setBranding] = useState<StudioBrandingOptions>(DEFAULT_STUDIO_BRANDING);
  const [showcaseSource, setShowcaseSource] = useState<'character' | 'environment'>('character');
  const [splitMode, setSplitMode] = useState<'side_by_side' | 'vertical_split'>('side_by_side');
  const [beforeImageEl, setBeforeImageEl] = useState<HTMLImageElement | null>(null);
  const [beforeImageName, setBeforeImageName] = useState<string | null>(null);

  // Captured frames & exported assets (held transiently in memory — never saved to localStorage)
  const [capturedCharacter, setCapturedCharacter] = useState<HTMLCanvasElement | null>(null);
  const [capturedEnvironment, setCapturedEnvironment] = useState<HTMLCanvasElement | null>(null);
  const [lastExport, setLastExport] = useState<StudioExportedAsset | null>(null);
  const [lastVideo, setLastVideo] = useState<{ url: string; filename: string; bytes: number } | null>(
    null
  );
  const [isRecording, setIsRecording] = useState(false);
  const [busy, setBusy] = useState(false);

  const charViewportRef = useRef<CharacterStudioViewportHandle | null>(null);
  const envViewportRef = useRef<EnvironmentStudioViewportHandle | null>(null);
  const recordingRef = useRef<ActiveVideoRecording | null>(null);

  const selectedTemplate =
    SHOWCASE_TEMPLATES.find((t) => t.id === templateId) ?? SHOWCASE_TEMPLATES[0];
  const selectedCharEntry =
    characters.find((c) => c.id === characterId) ?? characters[0];
  const selectedEnvEntry =
    environments.find((e) => e.episodeId === envEpisodeId) ?? environments[0];

  // Keep year valid when switching character
  useEffect(() => {
    if (selectedCharEntry && !selectedCharEntry.availableYears.includes(charYear)) {
      setCharYear(selectedCharEntry.availableYears[0] ?? 1986);
    }
  }, [selectedCharEntry, charYear]);

  // Enforce spoiler lock if creator override is turned off
  useEffect(() => {
    if (selectedCharEntry && !selectedCharEntry.unlocked) {
      const safe = characters.find((c) => c.unlocked);
      if (safe) setCharacterId(safe.id);
    }
  }, [characters, selectedCharEntry]);

  const [investigatorSoloProto, setInvestigatorSoloProto] = useState<'v2' | 'human_v4'>('human_v4');

  // Refresh live rig stats whenever character, prototype, or presentation mode changes
  useEffect(() => {
    if (activeTab !== 'character') return;
    const t = window.setTimeout(() => {
      const stats = charViewportRef.current?.getRigStats() ?? null;
      if (stats) setRigStats(stats);
    }, 120);
    return () => window.clearTimeout(t);
  }, [activeTab, characterId, charYear, renderSettings.presentationMode, investigatorSoloProto]);

  useEffect(() => {
    if (selectedEnvEntry && !selectedEnvEntry.unlocked) {
      const safe = environments.find((e) => e.unlocked);
      if (safe) {
        setEnvEpisodeId(safe.episodeId);
        setEnvRoomId(safe.roomId);
        setEnvYear(safe.year);
      }
    }
  }, [environments, selectedEnvEntry]);

  // Keyboard shortcut: H toggles clean interface preview
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setHideControls((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Revoke object URLs and cancel recording on unmount
  useEffect(() => {
    return () => {
      recordingRef.current?.cancel();
      if (lastExport?.previewUrl) URL.revokeObjectURL(lastExport.previewUrl);
      if (lastVideo?.url) URL.revokeObjectURL(lastVideo.url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const replaceExport = (next: StudioExportedAsset) => {
    setLastExport((prev) => {
      if (prev?.previewUrl) URL.revokeObjectURL(prev.previewUrl);
      return next;
    });
  };

  const replaceVideo = (next: { url: string; filename: string; bytes: number }) => {
    setLastVideo((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return next;
    });
  };

  const patchRender = <K extends keyof StudioRenderSettings>(
    key: K,
    val: StudioRenderSettings[K]
  ) => setRenderSettings((prev) => ({ ...prev, [key]: val }));

  const handleCaptureCharacter = async (downloadNow: boolean, overrideTransparent?: boolean) => {
    const vp = charViewportRef.current;
    if (!vp) return;
    const fmt = resolveStudioExportFormat(renderSettings.outputFormatId);
    const useAlpha =
      overrideTransparent !== undefined
        ? overrideTransparent
        : renderSettings.backgroundMode === 'transparent' && fmt.supportsAlpha;

    setBusy(true);
    onStatus(null);
    try {
      const snap = vp.captureFrame(fmt.width, fmt.height, useAlpha);
      if (!snap) throw new Error('Character Studio viewport is not ready.');
      setCapturedCharacter(snap);
      setShowcaseSource('character');
      const asset = await composePromotionalPng({
        sourceCanvas: snap,
        formatId: fmt.id,
        colorGrade: renderSettings.colorGrade,
        transparent: useAlpha,
        branding: {
          ...branding,
          cleanExport: useAlpha ? true : branding.cleanExport,
          headline: branding.headline || `${selectedCharEntry.displayName} (${charYear})`,
        },
        filenameSlug: `character-${characterId}-${charYear}`,
      });
      replaceExport(asset);
      if (downloadNow) triggerAssetDownload(asset);
      onStatus(
        `${downloadNow ? 'Exported' : 'Captured'} ${asset.width}×${asset.height} PNG${
          asset.hasAlpha ? ' (transparent alpha)' : ''
        } · ${Math.round(asset.byteLength / 1024)} KB${asset.validatedPng ? ' · PNG verified' : ''}`
      );
    } catch (err) {
      onStatus(err instanceof Error ? err.message : 'Character capture failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleExportTurnaroundSheet = async () => {
    const vp = charViewportRef.current;
    if (!vp) return;
    const fmt = resolveStudioExportFormat(
      renderSettings.outputFormatId === 'transparent_character_1600' ||
        renderSettings.outputFormatId === 'transparent_character_square'
        ? renderSettings.outputFormatId
        : 'landscape_16x9'
    );
    const useAlpha = renderSettings.backgroundMode === 'transparent' && fmt.supportsAlpha;

    setBusy(true);
    onStatus('Rendering 4-angle turnaround sheet (Front · 3/4 Hero · Side · Rear)…');
    try {
      const views = vp.captureTurnaroundViews(760, 1020, useAlpha);
      if (views.length === 0) throw new Error('Character Studio viewport is not ready.');
      const stats = vp.getRigStats();
      const rigBadge =
        stats?.rigMode === 'skinned_skeleton'
          ? `${stats.bones}-Bone Skinned Mesh`
          : 'Procedural Fallback';
      const asset = await composeTurnaroundSheetPng({
        views,
        characterName: selectedCharEntry.displayName,
        eraYear: charYear,
        rigBadge,
        formatId: fmt.id,
        branding,
        transparent: useAlpha,
      });
      replaceExport(asset);
      triggerAssetDownload(asset);
      onStatus(
        `Exported turnaround sheet ${asset.width}×${asset.height} PNG · ${Math.round(
          asset.byteLength / 1024
        )} KB${asset.validatedPng ? ' · PNG verified' : ''}`
      );
    } catch (err) {
      onStatus(err instanceof Error ? err.message : 'Turnaround sheet export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleCaptureEnvironment = async (downloadNow: boolean) => {
    const vp = envViewportRef.current;
    if (!vp) return;
    const fmt = resolveStudioExportFormat(
      resolveStudioExportFormat(renderSettings.outputFormatId).supportsAlpha
        ? 'landscape_16x9'
        : renderSettings.outputFormatId
    );
    setBusy(true);
    onStatus(null);
    try {
      const snap = vp.captureFrame(fmt.width, fmt.height);
      if (!snap) throw new Error('Environment Studio viewport is not ready.');
      setCapturedEnvironment(snap);
      setShowcaseSource('environment');
      const asset = await composePromotionalPng({
        sourceCanvas: snap,
        formatId: fmt.id,
        colorGrade: renderSettings.colorGrade,
        branding: {
          ...branding,
          headline: branding.headline || `${selectedEnvEntry.roomName} (${envYear})`,
          episodeBadge: `${selectedEnvEntry.code} · ${envYear}`,
        },
        filenameSlug: `env-${envEpisodeId}-${envYear}`,
      });
      replaceExport(asset);
      if (downloadNow) triggerAssetDownload(asset);
      onStatus(
        `${downloadNow ? 'Exported' : 'Captured'} ${asset.width}×${asset.height} PNG · ${Math.round(
          asset.byteLength / 1024
        )} KB${asset.validatedPng ? ' · PNG verified' : ''}`
      );
    } catch (err) {
      onStatus(err instanceof Error ? err.message : 'Environment capture failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleCharacterTurntableRecord = async () => {
    if (isRecording) {
      setIsRecording(false);
      charViewportRef.current?.setTurntableCycle(false);
      try {
        const out = await recordingRef.current?.stop();
        recordingRef.current = null;
        if (out) {
          replaceVideo({ url: out.previewUrl, filename: out.filename, bytes: out.byteLength });
          onStatus(
            `Recorded turntable video (${Math.round(out.byteLength / 1024)} KB ${out.filename}).`
          );
        }
      } catch (err) {
        onStatus(err instanceof Error ? err.message : 'Recording stopped.');
      }
      return;
    }

    if (!videoCaps.supported) {
      onStatus(videoCaps.limitationNote);
      return;
    }
    const canvas = charViewportRef.current?.getCanvas();
    if (!canvas) {
      onStatus('Viewport canvas unavailable for recording.');
      return;
    }
    try {
      const rec = startCanvasVideoRecording({
        canvas,
        mimeType: videoCaps.preferredMimeType,
        extension: videoCaps.extension,
        filenameSlug: `turntable-${characterId}-${charYear}`,
        fps: 30,
      });
      recordingRef.current = rec;
      setIsRecording(true);
      onStatus('Recording 360° character turntable (audio muted). Click Stop anytime.');
      charViewportRef.current?.setTurntableCycle(true, async () => {
        if (recordingRef.current !== rec) return;
        setIsRecording(false);
        try {
          const out = await rec.stop();
          recordingRef.current = null;
          replaceVideo({ url: out.previewUrl, filename: out.filename, bytes: out.byteLength });
          onStatus(
            `360° turntable complete · ${Math.round(out.byteLength / 1024)} KB (${out.filename}).`
          );
        } catch (err) {
          onStatus(err instanceof Error ? err.message : 'Turntable finalize failed.');
        }
      });
    } catch (err) {
      onStatus(err instanceof Error ? err.message : 'Unable to start recording.');
    }
  };

  const handleToggleFlythroughRecord = async () => {
    if (isRecording) {
      setIsRecording(false);
      setFlythroughPlaying(false);
      envViewportRef.current?.stopFlythrough();
      try {
        const out = await recordingRef.current?.stop();
        recordingRef.current = null;
        if (out) {
          replaceVideo({ url: out.previewUrl, filename: out.filename, bytes: out.byteLength });
          onStatus(
            `Recorded flythrough video (${Math.round(out.byteLength / 1024)} KB ${out.filename}).`
          );
        }
      } catch (err) {
        onStatus(err instanceof Error ? err.message : 'Recording stopped.');
      }
      return;
    }

    if (!videoCaps.supported) {
      onStatus(videoCaps.limitationNote);
      return;
    }
    if (flythroughId === 'none') {
      onStatus('Select a camera flythrough path first (e.g. Slow Dolly In or Crane Reveal).');
      return;
    }
    const canvas = envViewportRef.current?.getCanvas();
    if (!canvas) {
      onStatus('Environment canvas unavailable for recording.');
      return;
    }
    try {
      const rec = startCanvasVideoRecording({
        canvas,
        mimeType: videoCaps.preferredMimeType,
        extension: videoCaps.extension,
        filenameSlug: `flythrough-${envEpisodeId}-${flythroughId}`,
        fps: 30,
      });
      recordingRef.current = rec;
      setIsRecording(true);
      onStatus(`Recording ${flythroughId.replace(/_/g, ' ')} flythrough (audio muted).`);
      envViewportRef.current?.startFlythrough(async () => {
        if (recordingRef.current !== rec) return;
        setIsRecording(false);
        setFlythroughPlaying(false);
        try {
          const out = await rec.stop();
          recordingRef.current = null;
          replaceVideo({ url: out.previewUrl, filename: out.filename, bytes: out.byteLength });
          onStatus(
            `Flythrough capture complete · ${Math.round(out.byteLength / 1024)} KB (${out.filename}).`
          );
        } catch (err) {
          onStatus(err instanceof Error ? err.message : 'Flythrough finalize failed.');
        }
      });
    } catch (err) {
      onStatus(err instanceof Error ? err.message : 'Unable to start flythrough recording.');
    }
  };

  const handleBeforeImageUpload = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        setBeforeImageEl(img);
        setBeforeImageName(file.name);
        onStatus(`Loaded authorized reference image: ${file.name}`);
      };
      img.onerror = () => onStatus('Could not decode selected image file.');
      if (typeof reader.result === 'string') img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  const handleRenderShowcase = async (downloadNow: boolean) => {
    const activeCanvas =
      showcaseSource === 'character' ? capturedCharacter : capturedEnvironment;
    if (!activeCanvas) {
      onStatus(
        `Capture a real frame from ${
          showcaseSource === 'character' ? 'Character Studio' : 'Environment Studio'
        } first.`
      );
      return;
    }

    setBusy(true);
    onStatus(null);
    try {
      let asset: StudioExportedAsset;
      if (selectedTemplate.id === 'before_after') {
        if (!beforeImageEl) {
          throw new Error(
            'Upload an authorized earlier-build screenshot to generate a Before & After comparison.'
          );
        }
        asset = await composeBeforeAfterPng({
          beforeImage: beforeImageEl,
          afterCanvas: activeCanvas,
          formatId: renderSettings.outputFormatId,
          splitMode,
          branding,
          template: selectedTemplate,
        });
      } else {
        asset = await composePromotionalPng({
          sourceCanvas: activeCanvas,
          formatId: renderSettings.outputFormatId,
          colorGrade: renderSettings.colorGrade,
          transparent:
            showcaseSource === 'character' &&
            renderSettings.backgroundMode === 'transparent' &&
            resolveStudioExportFormat(renderSettings.outputFormatId).supportsAlpha,
          template: selectedTemplate,
          branding,
          filenameSlug: `showcase-${selectedTemplate.id}`,
        });
      }
      replaceExport(asset);
      if (downloadNow) triggerAssetDownload(asset);
      onStatus(
        `${downloadNow ? 'Exported' : 'Rendered'} ${selectedTemplate.label} · ${asset.width}×${
          asset.height
        } PNG (${Math.round(asset.byteLength / 1024)} KB).`
      );
    } catch (err) {
      onStatus(err instanceof Error ? err.message : 'Showcase composition failed.');
    } finally {
      setBusy(false);
    }
  };

  // Shared compact render controls block
  const renderControlsBlock = (allowTransparent: boolean) => (
    <div className="space-y-2.5">
      <p className={sectionTitle}>Render &amp; Export Settings</p>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10px] font-mono text-slate-400">
          Exposure ({renderSettings.exposure.toFixed(2)})
          <input
            type="range"
            min={0.6}
            max={1.8}
            step={0.05}
            value={renderSettings.exposure}
            onChange={(e) => patchRender('exposure', Number(e.target.value))}
            className="mt-1 w-full accent-amber-400"
          />
        </label>
        <label className="text-[10px] font-mono text-slate-400">
          Atmosphere ({Math.round(renderSettings.atmosphereIntensity * 100)}%)
          <input
            type="range"
            min={0}
            max={1.5}
            step={0.05}
            value={renderSettings.atmosphereIntensity}
            onChange={(e) => patchRender('atmosphereIntensity', Number(e.target.value))}
            className="mt-1 w-full accent-teal-400"
          />
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[10px] font-mono text-slate-400">
          Color Grade
          <select
            value={renderSettings.colorGrade}
            onChange={(e) => patchRender('colorGrade', e.target.value as ShareColorGradeId)}
            className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
          >
            {SHARE_COLOR_GRADES.map((g) => (
              <option key={g.id} value={g.id}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-[10px] font-mono text-slate-400">
          Shadows
          <select
            value={renderSettings.shadowQuality}
            onChange={(e) =>
              patchRender('shadowQuality', e.target.value as StudioRenderSettings['shadowQuality'])
            }
            className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
          >
            <option value="off">Off</option>
            <option value="standard">Standard (1K)</option>
            <option value="high">High (2K)</option>
            <option value="ultra">Ultra (4K cap)</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={() => patchRender('depthOfField', !renderSettings.depthOfField)}
          className={controlBtn(renderSettings.depthOfField)}
        >
          DOF {renderSettings.depthOfField ? 'On' : 'Off'}
        </button>
        <button
          type="button"
          onClick={() => patchRender('showCharacter', !renderSettings.showCharacter)}
          className={controlBtn(renderSettings.showCharacter)}
        >
          Character
        </button>
        <button
          type="button"
          onClick={() => patchRender('showBackground', !renderSettings.showBackground)}
          className={controlBtn(renderSettings.showBackground)}
        >
          Backdrop
        </button>
      </div>
      {renderSettings.depthOfField && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[10px] font-mono text-slate-400">
            Focus ({renderSettings.dofFocus.toFixed(1)}m)
            <input
              type="range"
              min={0.8}
              max={10}
              step={0.1}
              value={renderSettings.dofFocus}
              onChange={(e) => patchRender('dofFocus', Number(e.target.value))}
              className="mt-1 w-full accent-teal-400"
            />
          </label>
          <label className="text-[10px] font-mono text-slate-400">
            Aperture ({Math.round(renderSettings.dofAperture * 100)}%)
            <input
              type="range"
              min={0.05}
              max={1}
              step={0.05}
              value={renderSettings.dofAperture}
              onChange={(e) => patchRender('dofAperture', Number(e.target.value))}
              className="mt-1 w-full accent-teal-400"
            />
          </label>
        </div>
      )}
      <label className="block text-[10px] font-mono text-slate-400">
        Output Resolution
        <select
          value={renderSettings.outputFormatId}
          onChange={(e) => patchRender('outputFormatId', e.target.value as StudioExportFormatId)}
          className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
        >
          {STUDIO_EXPORT_FORMATS.filter((f) => allowTransparent || !f.supportsAlpha).map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );

  // ============================================================================
  // TAB 1: CHARACTER STUDIO
  // ============================================================================
  if (activeTab === 'character') {
    const coreLightingIds: StudioLightingPresetId[] = [
      'sculpting_inspection',
      'handcrafted_noir',
      'neutral_studio',
      'cinematic_noir',
      'hero_lighting',
      'in_world',
    ];
    const coreLightingPresets = STUDIO_LIGHTING_PRESETS.filter((l) =>
      coreLightingIds.includes(l.id)
    );
    const extraLightingPresets = STUDIO_LIGHTING_PRESETS.filter(
      (l) => !coreLightingIds.includes(l.id)
    );
    const rigLabel =
      rigStats?.rigMode === 'skinned_skeleton'
        ? `Skinned ${rigStats.bones}-Bone`
        : rigStats?.rigMode === 'segmented_procedural'
        ? 'Procedural Fallback'
        : 'Skinned 17-Bone';

    return (
      <div className="flex flex-col gap-4 lg:flex-row lg:h-[70vh] min-h-[540px]">
        {/* Dominant 3D Viewport */}
        <div className="relative flex-1 min-h-[380px] border border-white/15 bg-[#070c14] overflow-hidden">
          <CharacterStudioViewport
            ref={charViewportRef}
            characterId={characterId}
            year={charYear}
            pose={charPose}
            equipment={charEquipment}
            expression={charExpression}
            lightingPresetId={charLighting}
            cameraPresetId={charCamera}
            turntablePlaying={turntablePlaying}
            turntableSpeed={turntableSpeed}
            animationPlaying={animationPlaying}
            renderSettings={renderSettings}
            inspectionLab={inspectionLab}
            characterPrototype={
              renderSettings.presentationMode === 'solo'
                ? investigatorSoloProto
                : undefined
            }
          />
          {!hideControls && (
            <div className="pointer-events-none absolute left-3 top-3 flex max-w-[78%] flex-wrap items-center gap-x-2 gap-y-0.5 bg-[#070c14]/90 px-2.5 py-1 border border-white/12 font-mono text-[10px] text-slate-200">
              <span className="text-amber-300">{selectedCharEntry.displayName}</span>
              <span className="text-slate-500">·</span>
              <span>{charYear}</span>
              <span className="text-slate-500">·</span>
              <span
                className={
                  rigLabel.startsWith('Skinned') ? 'text-teal-300' : 'text-slate-400'
                }
              >
                {rigLabel}
              </span>
              {rigStats && (
                <>
                  <span className="hidden sm:inline text-slate-500">·</span>
                  <span className="hidden sm:inline text-slate-400">
                    {rigStats.triangles.toLocaleString()} tris
                    {rigStats.meshes ? ` · ${rigStats.meshes} meshes` : ''}
                  </span>
                </>
              )}
            </div>
          )}
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => charViewportRef.current?.autoFrameNow(charCamera)}
              className="border border-white/20 bg-[#070c14]/90 p-1.5 text-slate-200 hover:border-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
              title="Auto-Frame Visible Character Bounds"
              aria-label="Auto-Frame Visible Character Bounds"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setHideControls((v) => !v)}
              className="border border-white/20 bg-[#070c14]/90 p-1.5 text-slate-200 hover:border-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
              title="Toggle Studio UI (H)"
              aria-label="Toggle Studio UI"
            >
              {hideControls ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => charViewportRef.current?.resetCamera()}
              className="border border-white/20 bg-[#070c14]/90 p-1.5 text-slate-200 hover:border-amber-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400"
              title="Reset Orbit Camera"
              aria-label="Reset Orbit Camera"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          {!hideControls && (
            <div className="pointer-events-none absolute bottom-3 left-3 bg-[#070c14]/88 px-2.5 py-1 border border-white/10 font-mono text-[10px] text-slate-300">
              Drag orbit 360° · Right-drag pan · Scroll zoom · H hide UI
            </div>
          )}
        </div>

        {/* Collapsible Inspector Dock */}
        {!hideControls && (
          <aside className="w-full lg:w-[344px] shrink-0 overflow-y-auto border border-white/10 bg-[#0a111c] px-3.5 py-1.5">
            {/* 1. Character & Era */}
            <InspectorSection title="Character & Era" meta={selectedCharEntry.displayName} defaultOpen>
              <div className="grid grid-cols-2 gap-1.5">
                {characters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!c.unlocked}
                    onClick={() => {
                      const def = getDefaultStudioPresentation(c.id);
                      setCharacterId(c.id);
                      setCharPose(def.pose);
                      setCharEquipment(def.equipment);
                    }}
                    title={c.lockReason || c.role}
                    className={`flex items-center justify-between gap-1 border px-2 py-1.5 text-left font-mono text-[10px] transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-400 ${
                      !c.unlocked
                        ? 'cursor-not-allowed border-white/5 bg-[#080d14] text-slate-500'
                        : characterId === c.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/12 bg-[#0d1522] text-slate-300 hover:border-white/30'
                    }`}
                  >
                    <span className="truncate">{c.displayName}</span>
                    {!c.unlocked && <Lock className="h-3 w-3 shrink-0" />}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedCharEntry.availableYears.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setCharYear(yr)}
                    className={controlBtn(charYear === yr)}
                  >
                    {yr}
                  </button>
                ))}
                {renderSettings.presentationMode === 'solo' && (
                  <>
                    <span className="mx-1 text-slate-600">|</span>
                    <button
                      type="button"
                      onClick={() => setInvestigatorSoloProto('v2')}
                      className={controlBtn(investigatorSoloProto === 'v2')}
                    >
                      Ver. A (v2)
                    </button>
                    <button
                      type="button"
                      onClick={() => setInvestigatorSoloProto('human_v4')}
                      className={controlBtn(investigatorSoloProto === 'human_v4')}
                    >
                      Ver. B (human_v4)
                    </button>
                  </>
                )}
              </div>
              {rigStats && (
                <p className="font-mono text-[9px] text-slate-400">
                  {rigLabel}
                  {rigStats.meshes ? ` · ${rigStats.meshes} meshes` : ''}
                  {rigStats.skinnedMeshes ? ` (${rigStats.skinnedMeshes} skinned)` : ''}
                  {rigStats.uniqueMaterials ? ` · ${rigStats.uniqueMaterials} mats` : ''} ·{' '}
                  {rigStats.vertices.toLocaleString()} verts ·{' '}
                  {rigStats.triangles.toLocaleString()} tris
                </p>
              )}
            </InspectorSection>

            {/* 2. Presentation Mode */}
            <InspectorSection
              title="Presentation Mode"
              meta={renderSettings.presentationMode.replace('_', ' ')}
              defaultOpen
            >
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {(
                  [
                    ['solo', 'Solo'],
                    ['investigator_compare', 'Cast A vs B'],
                    ['lineup', 'Lineup'],
                    ['cast_lineup', 'Cast 4'],
                    ['maren_compare', 'Maren v2/v3'],
                    ['quality_compare', 'Quality'],
                  ] as Array<[CharacterPresentationMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      patchRender('presentationMode', mode);
                      if (mode === 'investigator_compare') {
                        setCharLighting('sculpting_inspection');
                        setCharExpression('neutral');
                      } else if (mode === 'maren_compare') {
                        const def = getDefaultStudioPresentation('maren');
                        setCharacterId('maren');
                        setCharPose(def.pose);
                        setCharEquipment(def.equipment);
                        setCharExpression('neutral');
                      }
                    }}
                    className={controlBtn(renderSettings.presentationMode === mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {renderSettings.presentationMode === 'investigator_compare' && (
                <p className="text-[10px] text-slate-400">
                  Left: {selectedCharEntry.displayName} ({charYear}) Version A (v2 fallback) · Right: Version B (human_v4 handcrafted face, almond eyes, painterly skin, paneled coat &amp; ribbon hair).
                </p>
              )}
              {renderSettings.presentationMode === 'lineup' && (
                <p className="text-[10px] text-slate-400">
                  Side-by-side scale check: Investigator &amp; Inspector H. Voss.
                </p>
              )}
              {renderSettings.presentationMode === 'cast_lineup' && (
                <p className="text-[10px] text-slate-400">
                  4-character spoiler-safe lineup with character-specific poses &amp; props.
                </p>
              )}
              {renderSettings.presentationMode === 'maren_compare' && (
                <p className="text-[10px] text-slate-400">
                  Left: Maren v2 (sphere head) · Right: Maren v3 (indexed topology, ribbon hair, separate coat &amp; scarf).
                </p>
              )}
              {renderSettings.presentationMode === 'quality_compare' && (
                <p className="text-[10px] text-slate-400">
                  Left: Cinematic tier · Right: Performance tier mesh density.
                </p>
              )}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => patchRender('wireframeOverlay', !renderSettings.wireframeOverlay)}
                  className={controlBtn(renderSettings.wireframeOverlay)}
                >
                  Wireframe
                </button>
                <button
                  type="button"
                  onClick={() => patchRender('showPedestal', !renderSettings.showPedestal)}
                  className={controlBtn(renderSettings.showPedestal)}
                >
                  Pedestal
                </button>
                <button
                  type="button"
                  onClick={() => patchRender('seamlessStudioBg', !renderSettings.seamlessStudioBg)}
                  className={controlBtn(renderSettings.seamlessStudioBg)}
                >
                  Cyclorama
                </button>
              </div>
            </InspectorSection>

            {/* 3. Camera & Auto-Framing */}
            <InspectorSection title="Camera & Framing" meta={charCamera.replace('_', ' ')} defaultOpen>
              <div className="grid grid-cols-3 gap-1.5">
                {CHARACTER_CAMERA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setCharCamera(p.id);
                      window.requestAnimationFrame(() =>
                        charViewportRef.current?.autoFrameNow(p.id)
                      );
                    }}
                    className={`${controlBtn(charCamera === p.id)} px-1.5 text-[9.5px]`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => charViewportRef.current?.autoFrameNow(charCamera)}
                  className="flex flex-1 items-center justify-center gap-1.5 border border-teal-400/40 bg-teal-500/12 px-2 py-1.5 font-mono text-[10px] uppercase tracking-wider text-teal-200 hover:bg-teal-500/22"
                >
                  <Maximize2 className="h-3 w-3" />
                  Auto-Frame
                </button>
                <button
                  type="button"
                  onClick={() => charViewportRef.current?.resetCamera()}
                  className="flex items-center justify-center gap-1 border border-white/15 bg-[#0d1522] px-2.5 py-1.5 font-mono text-[10px] uppercase text-slate-300 hover:border-amber-400"
                >
                  <RotateCcw className="h-3 w-3" />
                  Reset
                </button>
              </div>
            </InspectorSection>

            {/* 4. Pose & Animation */}
            <InspectorSection
              title="Pose & Animation"
              meta={animationPlaying ? 'Playing' : 'Paused'}
              defaultOpen
            >
              <label className="block text-[10px] font-mono text-slate-400">
                Pose / Cycle
                <select
                  value={charPose}
                  onChange={(e) => setCharPose(e.target.value as CharacterStudioPoseId)}
                  className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1.5 text-[11px] text-slate-100"
                >
                  {CHARACTER_POSE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setAnimationPlaying((v) => !v)}
                  className={`flex items-center justify-center gap-1.5 ${controlBtn(animationPlaying)}`}
                >
                  {animationPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {animationPlaying ? 'Pause Pose' : 'Play Pose'}
                </button>
                <button
                  type="button"
                  onClick={() => setTurntablePlaying((v) => !v)}
                  className={`flex items-center justify-center gap-1.5 ${controlBtn(turntablePlaying)}`}
                >
                  {turntablePlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {turntablePlaying ? 'Stop Spin' : '360° Spin'}
                </button>
              </div>
              <label className="block text-[10px] font-mono text-slate-400">
                Turntable Speed ({turntableSpeed.toFixed(1)}×)
                <input
                  type="range"
                  min={0.3}
                  max={2.2}
                  step={0.1}
                  value={turntableSpeed}
                  onChange={(e) => setTurntableSpeed(Number(e.target.value))}
                  className="mt-1 w-full accent-teal-400"
                  aria-label="Turntable rotation speed"
                />
              </label>
            </InspectorSection>

            {/* 5. Expression */}
            <InspectorSection title="Expression" meta={charExpression}>
              <div className="grid grid-cols-3 gap-1.5">
                {CHARACTER_EXPRESSION_OPTIONS.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setCharExpression(ex.id)}
                    className={`${controlBtn(charExpression === ex.id)} px-1.5 text-[9.5px]`}
                  >
                    {ex.label}
                  </button>
                ))}
              </div>
            </InspectorSection>

            {/* 6. Equipment */}
            <InspectorSection title="Equipment" meta={charEquipment}>
              <div className="grid grid-cols-3 gap-1.5">
                {CHARACTER_EQUIPMENT_OPTIONS.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setCharEquipment(o.id)}
                    className={`${controlBtn(charEquipment === o.id)} px-1.5 text-[9.5px]`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </InspectorSection>

            {/* 7. Materials & Lighting */}
            <InspectorSection title="Materials & Lighting" meta={charLighting.replace('_', ' ')}>
              <div className="grid grid-cols-2 gap-1.5">
                {coreLightingPresets.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setCharLighting(l.id)}
                    className={controlBtn(charLighting === l.id)}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <label className="block text-[10px] font-mono text-slate-400">
                Additional Studio Presets
                <select
                  value={charLighting}
                  onChange={(e) => setCharLighting(e.target.value as StudioLightingPresetId)}
                  className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
                >
                  {coreLightingPresets.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                  {extraLightingPresets.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-3 gap-2">
                <label className="text-[9.5px] font-mono text-slate-400">
                  Key {Math.round(renderSettings.keyLightScale * 100)}%
                  <input
                    type="range"
                    min={0.2}
                    max={2.0}
                    step={0.05}
                    value={renderSettings.keyLightScale}
                    onChange={(e) => patchRender('keyLightScale', Number(e.target.value))}
                    className="mt-1 w-full accent-amber-400"
                  />
                </label>
                <label className="text-[9.5px] font-mono text-slate-400">
                  Fill {Math.round(renderSettings.fillLightScale * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={2.0}
                    step={0.05}
                    value={renderSettings.fillLightScale}
                    onChange={(e) => patchRender('fillLightScale', Number(e.target.value))}
                    className="mt-1 w-full accent-teal-400"
                  />
                </label>
                <label className="text-[9.5px] font-mono text-slate-400">
                  Rim {Math.round(renderSettings.rimLightScale * 100)}%
                  <input
                    type="range"
                    min={0}
                    max={2.2}
                    step={0.05}
                    value={renderSettings.rimLightScale}
                    onChange={(e) => patchRender('rimLightScale', Number(e.target.value))}
                    className="mt-1 w-full accent-teal-400"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[9.5px] font-mono text-slate-400">
                  Roughness ({renderSettings.roughnessScale.toFixed(2)}×)
                  <input
                    type="range"
                    min={0.6}
                    max={1.4}
                    step={0.05}
                    value={renderSettings.roughnessScale}
                    onChange={(e) => patchRender('roughnessScale', Number(e.target.value))}
                    className="mt-1 w-full accent-amber-400"
                  />
                </label>
                <label className="text-[9.5px] font-mono text-slate-400">
                  Contact ({Math.round(renderSettings.contactShadowStrength * 100)}%)
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={renderSettings.contactShadowStrength}
                    onChange={(e) => patchRender('contactShadowStrength', Number(e.target.value))}
                    className="mt-1 w-full accent-teal-400"
                  />
                </label>
              </div>
              {renderControlsBlock(true)}
            </InspectorSection>

            {/* 8. Background */}
            <InspectorSection title="Background" meta={renderSettings.backgroundMode.replace('_', ' ')}>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    ['studio_dark', 'Dark Studio'],
                    ['studio_neutral', 'Neutral Grey'],
                    ['transparent', 'Transparent PNG'],
                    ['environment', 'In-Game Forest'],
                  ] as Array<[StudioBackgroundMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      patchRender('backgroundMode', mode);
                      if (
                        mode === 'transparent' &&
                        !resolveStudioExportFormat(renderSettings.outputFormatId).supportsAlpha
                      ) {
                        patchRender('outputFormatId', 'transparent_character_1600');
                      }
                    }}
                    className={controlBtn(renderSettings.backgroundMode === mode)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </InspectorSection>

            {/* 8b. Inspection Lab (Dev) */}
            <InspectorSection
              title="Inspection Lab (Dev)"
              meta={inspectionLab.neutralAnatomy ? 'Neutral' : inspectionLab.shadingMode}
            >
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, neutralAnatomy: !s.neutralAnatomy }))
                  }
                  className={controlBtn(inspectionLab.neutralAnatomy)}
                >
                  Neutral Anatomy
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, showSkeleton: !s.showSkeleton }))
                  }
                  className={controlBtn(inspectionLab.showSkeleton)}
                >
                  Skeleton
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, showLandmarks: !s.showLandmarks }))
                  }
                  className={controlBtn(inspectionLab.showLandmarks)}
                >
                  Landmarks
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, showSockets: !s.showSockets }))
                  }
                  className={controlBtn(inspectionLab.showSockets)}
                >
                  Sockets
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, stressTest: !s.stressTest }))
                  }
                  className={controlBtn(inspectionLab.stressTest)}
                >
                  Stress Test
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, hideHeadwear: !s.hideHeadwear }))
                  }
                  className={controlBtn(Boolean(inspectionLab.hideHeadwear))}
                >
                  Hide Hat
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, hideEquipment: !s.hideEquipment }))
                  }
                  className={controlBtn(Boolean(inspectionLab.hideEquipment))}
                >
                  Hide Gear
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, hideOuterCoat: !s.hideOuterCoat }))
                  }
                  className={controlBtn(Boolean(inspectionLab.hideOuterCoat))}
                >
                  Hide Coat
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setInspectionLab((s) => ({ ...s, hideScarf: !s.hideScarf }))
                  }
                  className={controlBtn(Boolean(inspectionLab.hideScarf))}
                >
                  Hide Scarf
                </button>
                <button
                  type="button"
                  onClick={() => setCharExpression('neutral')}
                  className={controlBtn(charExpression === 'neutral')}
                >
                  Neutral Expr
                </button>
                <button
                  type="button"
                  onClick={() => setCharCamera('turnaround_front')}
                  className={controlBtn(charCamera === 'turnaround_front')}
                >
                  Front
                </button>
                <button
                  type="button"
                  onClick={() => setCharCamera('turnaround_side')}
                  className={controlBtn(charCamera === 'turnaround_side')}
                >
                  Side Profile
                </button>
                <button
                  type="button"
                  onClick={() => setCharCamera('three_quarter')}
                  className={controlBtn(charCamera === 'three_quarter')}
                >
                  3/4 View
                </button>
                <button
                  type="button"
                  onClick={() => setCharCamera('close_up')}
                  className={controlBtn(charCamera === 'close_up')}
                >
                  Close-Up
                </button>
              </div>
              <label className="block text-[10px] font-mono text-slate-400">
                Shading View
                <select
                  value={inspectionLab.shadingMode}
                  onChange={(e) =>
                    setInspectionLab((s) => ({
                      ...s,
                      shadingMode: e.target.value as InspectionShadingMode,
                    }))
                  }
                  className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
                >
                  <option value="pbr">Final PBR</option>
                  <option value="albedo">Albedo Only</option>
                  <option value="wireframe">Wireframe</option>
                  <option value="silhouette">Silhouette</option>
                  <option value="skin_weights">Skin Weights Heatmap</option>
                  <option value="roughness">Roughness Map</option>
                </select>
              </label>
              <div className="grid grid-cols-5 gap-1">
                {(
                  [
                    ['all', 'All'],
                    ['skin', 'Skin'],
                    ['cloth', 'Cloth'],
                    ['leather', 'Lthr'],
                    ['metal', 'Mtl'],
                  ] as Array<[InspectionMaterialFilter, string]>
                ).map(([filterId, label]) => (
                  <button
                    key={filterId}
                    type="button"
                    onClick={() =>
                      setInspectionLab((s) => ({ ...s, materialFilter: filterId }))
                    }
                    className={`${controlBtn(inspectionLab.materialFilter === filterId)} px-1 text-[9px]`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </InspectorSection>

            {/* 9. Export & Turnaround */}
            <InspectorSection title="Export & Video" defaultOpen>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setBranding((b) => ({ ...b, cleanExport: false }))}
                  className={controlBtn(!branding.cleanExport)}
                >
                  Branded
                </button>
                <button
                  type="button"
                  onClick={() => setBranding((b) => ({ ...b, cleanExport: true }))}
                  className={controlBtn(branding.cleanExport)}
                >
                  Clean Unbranded
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCaptureCharacter(false)}
                  className="flex items-center justify-center gap-1.5 border border-teal-400/50 bg-teal-500/15 px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  To Showcase
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCaptureCharacter(true)}
                  className="flex items-center justify-center gap-1.5 border border-amber-400 bg-amber-500/20 px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider text-amber-100 hover:bg-amber-500/30 disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export PNG
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCaptureCharacter(true, true)}
                className="w-full border border-white/15 bg-[#101a28] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-200 hover:border-teal-300 disabled:opacity-50"
              >
                Transparent Cutout PNG
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportTurnaroundSheet()}
                className="flex w-full items-center justify-center gap-1.5 border border-amber-400/45 bg-amber-950/35 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-amber-200 hover:bg-amber-900/40 disabled:opacity-50"
              >
                <Grid2x2 className="h-3.5 w-3.5" />
                4-Panel Turnaround Sheet
              </button>
              <button
                type="button"
                disabled={!videoCaps.supported && !isRecording}
                onClick={() => void handleToggleCharacterTurntableRecord()}
                className={`flex w-full items-center justify-center gap-1.5 border px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider ${
                  isRecording
                    ? 'border-red-400 bg-red-600/25 text-red-100'
                    : 'border-white/20 bg-[#101a28] text-slate-200 hover:border-amber-400 disabled:opacity-45'
                }`}
              >
                {isRecording ? <Square className="h-3.5 w-3.5" /> : <Video className="h-3.5 w-3.5" />}
                {isRecording ? 'Stop Recording' : `Record 360° (${videoCaps.extension.toUpperCase()})`}
              </button>
              <p className="text-[10px] leading-relaxed text-slate-400">{videoCaps.limitationNote}</p>
              {lastVideo && (
                <a
                  href={lastVideo.url}
                  download={lastVideo.filename}
                  className="block border border-teal-400/40 bg-teal-950/40 px-2.5 py-1.5 text-center font-mono text-[10px] text-teal-200 hover:bg-teal-900/50"
                >
                  Download Video · {lastVideo.filename}
                </a>
              )}
            </InspectorSection>
          </aside>
        )}
      </div>
    );
  }

  // ============================================================================
  // TAB 2: ENVIRONMENT STUDIO
  // ============================================================================
  if (activeTab === 'environment') {
    return (
      <div className="flex flex-col gap-4 lg:flex-row lg:h-[68vh] min-h-[520px]">
        <div className="relative flex-1 min-h-[360px] border border-white/15 bg-[#070d16] overflow-hidden">
          <EnvironmentStudioViewport
            ref={envViewportRef}
            episodeId={envEpisodeId}
            roomId={envRoomId}
            year={envYear}
            lightingOverrideId={envLighting}
            cameraPresetId={envCamera}
            focalLengthMm={focalLengthMm}
            flythroughPathId={flythroughId}
            flythroughPlaying={flythroughPlaying}
            includeCharacter={includeCharacter}
            characterId={envCharacterId}
            renderSettings={renderSettings}
          />
          {!hideControls && (
            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 bg-[#070c14]/90 px-2.5 py-1 border border-white/12 font-mono text-[10px] text-slate-200">
              <span className="text-amber-300">{selectedEnvEntry.code}</span>
              <span className="text-slate-500">·</span>
              <span>{selectedEnvEntry.roomName}</span>
              <span className="text-slate-500">·</span>
              <span className="text-teal-300">{focalLengthMm}mm</span>
            </div>
          )}
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            {onOpenPhotoMode && (
              <button
                type="button"
                onClick={onOpenPhotoMode}
                className="border border-white/20 bg-[#070c14]/90 px-2 py-1.5 font-mono text-[10px] uppercase text-slate-200 hover:border-amber-400"
              >
                Live Photo Mode
              </button>
            )}
            <button
              type="button"
              onClick={() => setHideControls((v) => !v)}
              className="border border-white/20 bg-[#070c14]/90 p-1.5 text-slate-200 hover:border-amber-400"
              aria-label="Toggle Studio UI"
            >
              {hideControls ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => envViewportRef.current?.resetCamera()}
              className="border border-white/20 bg-[#070c14]/90 p-1.5 text-slate-200 hover:border-amber-400"
              aria-label="Reset Environment Camera"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {!hideControls && (
          <aside className="w-full lg:w-[320px] shrink-0 overflow-y-auto border border-white/10 bg-[#0a111c] p-3.5 space-y-4">
            <div>
              <p className={sectionTitle}>Unlocked Location &amp; Era</p>
              <label className="block text-[10px] font-mono text-slate-400">
                Episode Scene
                <select
                  value={envEpisodeId}
                  onChange={(e) => {
                    const next = environments.find((x) => x.episodeId === e.target.value);
                    if (!next || !next.unlocked) return;
                    setEnvEpisodeId(next.episodeId);
                    setEnvRoomId(next.roomId);
                    setEnvYear(next.year);
                  }}
                  className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1.5 text-[11px] text-slate-100"
                >
                  {environments.map((env) => (
                    <option key={env.episodeId} value={env.episodeId} disabled={!env.unlocked}>
                      {env.unlocked ? '' : '[Locked] '}
                      {env.code} · {env.roomName} ({env.year})
                    </option>
                  ))}
                </select>
              </label>
              <div className="mt-2 flex gap-1.5">
                {([1920, 1953, 1986, 2019] as YearKey[]).map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setEnvYear(yr)}
                    className={controlBtn(envYear === yr)}
                  >
                    {yr}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className={sectionTitle}>Cinematography &amp; Lens</p>
              <div className="flex flex-wrap gap-1.5">
                {ENVIRONMENT_CAMERA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setEnvCamera(p.id);
                      setFocalLengthMm(p.focalLengthMm);
                    }}
                    className={controlBtn(envCamera === p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <label className="mt-2 block text-[10px] font-mono text-slate-400">
                Focal Length ({focalLengthMm}mm)
                <input
                  type="range"
                  min={18}
                  max={100}
                  step={1}
                  value={focalLengthMm}
                  onChange={(e) => setFocalLengthMm(Number(e.target.value))}
                  className="mt-1 w-full accent-amber-400"
                />
              </label>
            </div>

            <div>
              <p className={sectionTitle}>Lighting &amp; Subject</p>
              <select
                value={envLighting}
                onChange={(e) =>
                  setEnvLighting(e.target.value as 'scene_default' | StudioLightingPresetId)
                }
                className="w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
              >
                <option value="scene_default">Canonical Scene Lighting</option>
                {STUDIO_LIGHTING_PRESETS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label}
                  </option>
                ))}
              </select>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIncludeCharacter((v) => !v)}
                  className={controlBtn(includeCharacter)}
                >
                  {includeCharacter ? 'Character In Scene' : 'Environment Only'}
                </button>
                {includeCharacter && (
                  <select
                    value={envCharacterId}
                    onChange={(e) => setEnvCharacterId(e.target.value as CharacterArchetypeId)}
                    className="flex-1 border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
                  >
                    {characters
                      .filter((c) => c.unlocked)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.displayName}
                        </option>
                      ))}
                  </select>
                )}
              </div>
            </div>

            <div>
              <p className={sectionTitle}>Camera Flythrough Path</p>
              <div className="flex flex-wrap gap-1.5">
                {ENVIRONMENT_FLYTHROUGH_PATHS.map((fp) => (
                  <button
                    key={fp.id}
                    type="button"
                    onClick={() => setFlythroughId(fp.id)}
                    className={controlBtn(flythroughId === fp.id)}
                  >
                    {fp.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  disabled={flythroughId === 'none'}
                  onClick={() => setFlythroughPlaying((v) => !v)}
                  className={`flex flex-1 items-center justify-center gap-1.5 ${controlBtn(
                    flythroughPlaying
                  )} disabled:opacity-45`}
                >
                  <Film className="h-3.5 w-3.5" />
                  {flythroughPlaying ? 'Stop Preview' : 'Preview Path'}
                </button>
                <button
                  type="button"
                  disabled={(!videoCaps.supported || flythroughId === 'none') && !isRecording}
                  onClick={() => void handleToggleFlythroughRecord()}
                  className={`flex flex-1 items-center justify-center gap-1.5 border px-2 py-1.5 font-mono text-[10px] uppercase ${
                    isRecording
                      ? 'border-red-400 bg-red-600/25 text-red-100'
                      : 'border-white/20 bg-[#101a28] text-slate-200 hover:border-amber-400 disabled:opacity-45'
                  }`}
                >
                  {isRecording ? <Square className="h-3 w-3" /> : <Video className="h-3 w-3" />}
                  {isRecording ? 'Stop' : 'Record'}
                </button>
              </div>
              {lastVideo && (
                <a
                  href={lastVideo.url}
                  download={lastVideo.filename}
                  className="mt-2 block border border-teal-400/40 bg-teal-950/40 px-2.5 py-1.5 text-center font-mono text-[10px] text-teal-200 hover:bg-teal-900/50"
                >
                  Download Video · {lastVideo.filename}
                </a>
              )}
            </div>

            {renderControlsBlock(false)}

            <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCaptureEnvironment(false)}
                className="flex items-center justify-center gap-1.5 border border-teal-400/50 bg-teal-500/15 px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
              >
                <Camera className="h-3.5 w-3.5" />
                Send to Showcase
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCaptureEnvironment(true)}
                className="flex items-center justify-center gap-1.5 border border-amber-400 bg-amber-500/20 px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider text-amber-100 hover:bg-amber-500/30 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                Export PNG
              </button>
            </div>
          </aside>
        )}
      </div>
    );
  }

  // ============================================================================
  // TAB 3: SHOWCASE TEMPLATES & BEFORE/AFTER COMPARISON
  // ============================================================================
  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <div className="space-y-4 border border-white/10 bg-[#0a111c] p-4">
        <div>
          <p className={sectionTitle}>Promotional Template</p>
          <div className="grid grid-cols-2 gap-1.5">
            {SHOWCASE_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => {
                  setTemplateId(tpl.id);
                  setBranding((b) => ({
                    ...b,
                    headline: tpl.defaultHeadline,
                    subline: tpl.defaultSubline,
                  }));
                  patchRender('outputFormatId', tpl.defaultFormatId);
                  if (tpl.suggestedSource === 'character') setShowcaseSource('character');
                  if (tpl.suggestedSource === 'environment') setShowcaseSource('environment');
                }}
                className={controlBtn(templateId === tpl.id)}
              >
                {tpl.label}
              </button>
            ))}
          </div>
          <p className="mt-2 font-mono text-[10px] text-teal-300/90">
            Provenance: {selectedTemplate.provenanceLabel}
          </p>
        </div>

        <div>
          <p className={sectionTitle}>Live Engine Source Frame</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShowcaseSource('character')}
              className={controlBtn(showcaseSource === 'character')}
            >
              Character {capturedCharacter ? '✓' : '(Capture)'}
            </button>
            <button
              type="button"
              onClick={() => setShowcaseSource('environment')}
              className={controlBtn(showcaseSource === 'environment')}
            >
              Environment {capturedEnvironment ? '✓' : '(Capture)'}
            </button>
          </div>
        </div>

        {selectedTemplate.id === 'before_after' && (
          <div>
            <p className={sectionTitle}>Authorized Earlier Capture</p>
            <label className="flex cursor-pointer items-center justify-center gap-2 border border-dashed border-white/25 bg-[#0d1522] px-3 py-2.5 font-mono text-[10px] text-slate-200 hover:border-amber-400">
              <Upload className="h-3.5 w-3.5 text-amber-300" />
              <span>{beforeImageName || 'Upload Before Screenshot'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleBeforeImageUpload}
                className="hidden"
              />
            </label>
            <div className="mt-2 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setSplitMode('side_by_side')}
                className={controlBtn(splitMode === 'side_by_side')}
              >
                Side by Side
              </button>
              <button
                type="button"
                onClick={() => setSplitMode('vertical_split')}
                className={controlBtn(splitMode === 'vertical_split')}
              >
                Vertical Split
              </button>
            </div>
          </div>
        )}

        <div className="space-y-2">
          <p className={sectionTitle}>Typography &amp; Branding</p>
          <input
            type="text"
            value={branding.headline}
            onChange={(e) => setBranding((b) => ({ ...b, headline: e.target.value }))}
            placeholder="Headline"
            className="w-full border border-white/15 bg-[#0d1522] px-2.5 py-1.5 text-xs text-slate-100"
          />
          <textarea
            rows={2}
            value={branding.subline}
            onChange={(e) => setBranding((b) => ({ ...b, subline: e.target.value }))}
            placeholder="Subtitle / copy"
            className="w-full border border-white/15 bg-[#0d1522] px-2.5 py-1.5 text-xs text-slate-100"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={branding.episodeBadge}
              onChange={(e) => setBranding((b) => ({ ...b, episodeBadge: e.target.value }))}
              placeholder="Episode Badge"
              className="border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
            />
            <input
              type="text"
              value={branding.creatorCredit}
              onChange={(e) => setBranding((b) => ({ ...b, creatorCredit: e.target.value }))}
              placeholder="Creator Credit"
              className="border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setBranding((b) => ({ ...b, showLogo: !b.showLogo }))}
              className={controlBtn(branding.showLogo)}
            >
              Logo
            </button>
            <button
              type="button"
              onClick={() => setBranding((b) => ({ ...b, showProvenanceTag: !b.showProvenanceTag }))}
              className={controlBtn(branding.showProvenanceTag)}
            >
              Provenance Tag
            </button>
            <button
              type="button"
              onClick={() => setBranding((b) => ({ ...b, cleanExport: !b.cleanExport }))}
              className={controlBtn(branding.cleanExport)}
            >
              Clean Unbranded
            </button>
          </div>
        </div>

        <label className="block text-[10px] font-mono text-slate-400">
          Export Aspect &amp; Resolution
          <select
            value={renderSettings.outputFormatId}
            onChange={(e) => patchRender('outputFormatId', e.target.value as StudioExportFormatId)}
            className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1.5 text-[11px] text-slate-100"
          >
            {STUDIO_EXPORT_FORMATS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRenderShowcase(false)}
            className="border border-teal-400/50 bg-teal-500/15 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
          >
            Preview PNG
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRenderShowcase(true)}
            className="flex items-center justify-center gap-1.5 border border-amber-400 bg-amber-500/20 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-amber-100 hover:bg-amber-500/30 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export PNG
          </button>
        </div>
      </div>

      {/* Live Preview Canvas */}
      <div className="flex flex-col items-center justify-center border border-white/10 bg-[#05080d] p-5 min-h-[400px]">
        {lastExport ? (
          <div className="w-full space-y-3 text-center">
            <div className="inline-block max-h-[56vh] overflow-hidden border border-white/15 bg-[#0b1018]">
              <img
                src={lastExport.previewUrl}
                alt={lastExport.filename}
                className="max-h-[56vh] w-auto object-contain"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-[10px] text-slate-300">
              <span>{lastExport.filename}</span>
              <span className="text-slate-500">·</span>
              <span>
                {lastExport.width}×{lastExport.height}
              </span>
              <span className="text-slate-500">·</span>
              <span>{Math.round(lastExport.byteLength / 1024)} KB</span>
              <span className="text-slate-500">·</span>
              <span className={lastExport.validatedPng ? 'text-teal-300' : 'text-amber-300'}>
                {lastExport.validatedPng ? 'PNG Verified' : 'Unverified'}
              </span>
            </div>
            <button
              type="button"
              onClick={() => triggerAssetDownload(lastExport)}
              className="inline-flex items-center gap-2 border border-amber-400 bg-amber-500/20 px-4 py-2 font-mono text-[11px] uppercase tracking-wider text-amber-100 hover:bg-amber-500/30"
            >
              <Download className="h-3.5 w-3.5" />
              Download Export
            </button>
          </div>
        ) : (
          <div className="max-w-md text-center space-y-2">
            <p className="font-serif text-lg text-slate-200">
              No Export Rendered Yet
            </p>
            <p className="text-xs leading-relaxed text-slate-400">
              Frame a real 3D character or location in the Character Studio or Environment Studio
              tab and click <span className="text-teal-300">Send to Showcase</span>, then compose
              your branded or unbranded PNG here.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
