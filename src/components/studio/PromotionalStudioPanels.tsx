import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Download,
  Eye,
  EyeOff,
  Film,
  Lock,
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
  resolveStudioExportFormat,
  SHOWCASE_TEMPLATES,
  STUDIO_EXPORT_FORMATS,
  STUDIO_LIGHTING_PRESETS,
  type CharacterCameraPresetId,
  type CharacterEquipmentOptionId,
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
  startCanvasVideoRecording,
  triggerAssetDownload,
  type ActiveVideoRecording,
  type StudioExportedAsset,
} from '../../utils/studioExport';
import {
  CharacterStudioViewport,
  type CharacterStudioViewportHandle,
} from './CharacterStudioViewport';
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
  const [charPose, setCharPose] = useState<CharacterStudioPoseId>('idle');
  const [charEquipment, setCharEquipment] = useState<CharacterEquipmentOptionId>('flashlight');
  const [charExpression, setCharExpression] = useState<CharacterExpressionId>('neutral');
  const [charLighting, setCharLighting] = useState<StudioLightingPresetId>('noir_rim');
  const [charCamera, setCharCamera] = useState<CharacterCameraPresetId>('three_quarter');
  const [turntablePlaying, setTurntablePlaying] = useState(false);
  const [turntableSpeed, setTurntableSpeed] = useState(0.9);
  const [hideControls, setHideControls] = useState(false);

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
    return (
      <div className="flex flex-col gap-4 lg:flex-row lg:h-[68vh] min-h-[520px]">
        {/* Dominant 3D Viewport */}
        <div className="relative flex-1 min-h-[360px] border border-white/15 bg-[#070c14] overflow-hidden">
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
            renderSettings={renderSettings}
          />
          {!hideControls && (
            <div className="pointer-events-none absolute left-3 top-3 flex items-center gap-2 bg-[#070c14]/90 px-2.5 py-1 border border-white/12 font-mono text-[10px] text-slate-200">
              <span className="text-amber-300">{selectedCharEntry.displayName}</span>
              <span className="text-slate-500">·</span>
              <span>{charYear}</span>
              <span className="text-slate-500">·</span>
              <span
                className={
                  characterId === 'investigator' || characterId === 'voss'
                    ? 'text-teal-300'
                    : 'text-slate-400'
                }
              >
                {characterId === 'investigator' || characterId === 'voss'
                  ? 'Skinned 17-Bone Mesh'
                  : 'Procedural Fallback'}
              </span>
            </div>
          )}
          <div className="absolute right-3 top-3 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setHideControls((v) => !v)}
              className="border border-white/20 bg-[#070c14]/90 p-1.5 text-slate-200 hover:border-amber-400"
              title="Toggle Studio UI (H)"
              aria-label="Toggle Studio UI"
            >
              {hideControls ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => charViewportRef.current?.resetCamera()}
              className="border border-white/20 bg-[#070c14]/90 p-1.5 text-slate-200 hover:border-amber-400"
              title="Reset Orbit Camera"
              aria-label="Reset Orbit Camera"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
          {!hideControls && (
            <div className="pointer-events-none absolute bottom-3 left-3 bg-[#070c14]/88 px-2.5 py-1 border border-white/10 font-mono text-[10px] text-slate-300">
              Drag to orbit 360° · Right-drag to pan · Scroll to zoom · H hide UI
            </div>
          )}
        </div>

        {/* Side Controls Dock */}
        {!hideControls && (
          <aside className="w-full lg:w-[320px] shrink-0 overflow-y-auto border border-white/10 bg-[#0a111c] p-3.5 space-y-4">
            {/* Character Selection */}
            <div>
              <p className={sectionTitle}>Canonical Character</p>
              <div className="grid grid-cols-2 gap-1.5">
                {characters.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    disabled={!c.unlocked}
                    onClick={() => setCharacterId(c.id)}
                    title={c.lockReason || c.role}
                    className={`flex items-center justify-between gap-1 border px-2 py-1.5 text-left font-mono text-[10px] transition ${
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
              <div className="mt-2 flex items-center gap-1.5">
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
              </div>
            </div>

            {/* Camera & Turntable */}
            <div>
              <p className={sectionTitle}>Camera &amp; 360° Turntable</p>
              <div className="flex flex-wrap gap-1.5">
                {CHARACTER_CAMERA_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setCharCamera(p.id)}
                    className={controlBtn(charCamera === p.id)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setTurntablePlaying((v) => !v)}
                  className={`flex items-center gap-1.5 ${controlBtn(turntablePlaying)}`}
                >
                  {turntablePlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                  {turntablePlaying ? 'Pause Spin' : '360° Spin'}
                </button>
                <input
                  type="range"
                  min={0.3}
                  max={2.2}
                  step={0.1}
                  value={turntableSpeed}
                  onChange={(e) => setTurntableSpeed(Number(e.target.value))}
                  className="flex-1 accent-teal-400"
                  aria-label="Turntable rotation speed"
                />
              </div>
            </div>

            {/* Pose, Equipment, Expression */}
            <div className="grid grid-cols-1 gap-2">
              <p className={sectionTitle}>Pose, Gear &amp; Expression</p>
              <label className="text-[10px] font-mono text-slate-400">
                Pose / Animation
                <select
                  value={charPose}
                  onChange={(e) => setCharPose(e.target.value as CharacterStudioPoseId)}
                  className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
                >
                  {CHARACTER_POSE_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="text-[10px] font-mono text-slate-400">
                  Equipment
                  <select
                    value={charEquipment}
                    onChange={(e) => setCharEquipment(e.target.value as CharacterEquipmentOptionId)}
                    className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
                  >
                    {CHARACTER_EQUIPMENT_OPTIONS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-[10px] font-mono text-slate-400">
                  Expression
                  <select
                    value={charExpression}
                    onChange={(e) => setCharExpression(e.target.value as CharacterExpressionId)}
                    className="mt-1 w-full border border-white/15 bg-[#0d1522] px-2 py-1 text-[11px] text-slate-100"
                  >
                    {CHARACTER_EXPRESSION_OPTIONS.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Studio Lighting & Backdrop */}
            <div>
              <p className={sectionTitle}>Lighting &amp; Background</p>
              <div className="flex flex-wrap gap-1.5">
                {STUDIO_LIGHTING_PRESETS.map((l) => (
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
              <div className="mt-2 grid grid-cols-2 gap-1.5">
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
            </div>

            {renderControlsBlock(true)}

            {/* Actions */}
            <div className="space-y-2 border-t border-white/10 pt-3">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleCaptureCharacter(false)}
                  className="flex items-center justify-center gap-1.5 border border-teal-400/50 bg-teal-500/15 px-2.5 py-2 font-mono text-[10px] uppercase tracking-wider text-teal-200 hover:bg-teal-500/25 disabled:opacity-50"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Send to Showcase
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
                className="w-full border border-white/15 bg-[#101a28] px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-wider text-slate-200 hover:border-teal-300"
              >
                Quick Transparent Cutout PNG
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
            </div>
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
