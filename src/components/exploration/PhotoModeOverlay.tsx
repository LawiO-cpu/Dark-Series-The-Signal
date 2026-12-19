import { Camera, Eye, EyeOff, Grid, RotateCcw, X } from 'lucide-react';
import {
  SHARE_COLOR_GRADES,
  type PhotoCropId,
  type ShareColorGradeId,
} from '../../logic/shareStudioEngine';
import type { PhotoModeCameraConfig } from './Temporal3DViewport';
import { soundEngine } from '../../audio/soundEngine';

export interface PhotoModeState extends PhotoModeCameraConfig {
  showGrid: boolean;
  hideHud: boolean;
  showBranding: boolean;
  showLabels: boolean;
  crop: PhotoCropId;
  colorGrade: ShareColorGradeId;
}

export const DEFAULT_PHOTO_MODE_STATE: PhotoModeState = {
  active: true,
  panX: 0,
  panY: 0,
  zoom: 1,
  exposure: 1.08,
  showGrid: true,
  hideHud: false,
  showBranding: true,
  showLabels: true,
  crop: 'full',
  colorGrade: 'noir_original',
};

const CROP_OPTIONS: { id: PhotoCropId; label: string; ratio: number | null }[] = [
  { id: 'full', label: 'Full', ratio: null },
  { id: '2.39:1', label: '2.39:1', ratio: 2.39 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '1:1', label: '1:1', ratio: 1 },
];

export function getPhotoCropRatio(crop: PhotoCropId): number | null {
  return CROP_OPTIONS.find((c) => c.id === crop)?.ratio ?? null;
}

interface PhotoModeOverlayProps {
  episodeCode: string;
  episodeTitle: string;
  locationLabel: string;
  roomName: string;
  year: number;
  photoState: PhotoModeState;
  onChange: (next: PhotoModeState) => void;
  onCaptureToStudio: () => void;
  onClose: () => void;
}

export function PhotoModeOverlay({
  episodeCode,
  episodeTitle,
  locationLabel,
  roomName,
  year,
  photoState,
  onChange,
  onCaptureToStudio,
  onClose,
}: PhotoModeOverlayProps) {
  const grade =
    SHARE_COLOR_GRADES.find((g) => g.id === photoState.colorGrade) ?? SHARE_COLOR_GRADES[0];

  const letterboxTopPct =
    photoState.crop === '2.39:1'
      ? 14
      : photoState.crop === '16:9'
      ? 4
      : 0;
  const pillarboxSidePct =
    photoState.crop === '1:1'
      ? 18
      : photoState.crop === '4:5'
      ? 24
      : 0;

  return (
    <div
      data-stage-ui="true"
      className="pointer-events-none absolute inset-0 z-40 flex flex-col justify-between"
    >
      {/* Real-time visual colour grading & exposure hint (non-blocking tint) */}
      {grade.tintRgba && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{ backgroundColor: grade.tintRgba }}
          aria-hidden="true"
        />
      )}

      {/* Cinematic Crop Bars */}
      {letterboxTopPct > 0 && (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 bg-black/95"
            style={{ height: `${letterboxTopPct}%` }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/95"
            style={{ height: `${letterboxTopPct}%` }}
          />
        </>
      )}
      {pillarboxSidePct > 0 && (
        <>
          <div
            className="pointer-events-none absolute inset-y-0 left-0 bg-black/95"
            style={{ width: `${pillarboxSidePct}%` }}
          />
          <div
            className="pointer-events-none absolute inset-y-0 right-0 bg-black/95"
            style={{ width: `${pillarboxSidePct}%` }}
          />
        </>
      )}

      {/* Rule-of-Thirds Grid */}
      {photoState.showGrid && !photoState.hideHud && (
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
        </div>
      )}

      {/* Optional Frame Labels & Branding Preview */}
      {photoState.showBranding && (
        <div className="pointer-events-none absolute left-5 top-4 font-mono text-[11px] tracking-[0.18em] text-[#f1f5f9]/85 drop-shadow">
          DARK SERIES · SIGNAL 1986
        </div>
      )}
      {photoState.showLabels && (
        <div className="pointer-events-none absolute right-5 top-4 text-right font-mono text-[11px] text-[#e8aa4f] drop-shadow">
          <div>
            {episodeCode} · {year}
          </div>
          <div className="text-[#cbd5e1]/85">
            {episodeTitle} — {locationLabel} / {roomName}
          </div>
        </div>
      )}

      {/* Top HUD Bar when not hidden */}
      <div className="pointer-events-auto relative z-10 flex items-center justify-end gap-1.5 p-2.5 pt-11 sm:p-3.5 sm:pt-12">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onChange({ ...photoState, hideHud: !photoState.hideHud });
          }}
          title="Toggle HUD visibility (H)"
          className="inline-flex min-h-[36px] items-center gap-1.5 border border-[#2c3a4c] bg-[#080d14]/92 px-3 font-mono text-[11px] text-[#e2e8f0] hover:border-[#e8aa4f]"
        >
          {photoState.hideHud ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {photoState.hideHud ? 'Show Controls' : 'Hide HUD'}
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onClose();
          }}
          aria-label="Exit Photo Mode"
          className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center border border-[#2c3a4c] bg-[#080d14]/92 text-[#cbd5e1] hover:border-[#e8aa4f] hover:text-[#f8fafc]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Collapsible Unified Bottom Control Dock */}
      {!photoState.hideHud && (
        <div className="pointer-events-auto relative z-10 mx-auto mb-3 w-[min(940px,95vw)] border border-[#2b394c] bg-[#080c13]/95 p-3 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#1c2633] pb-2">
            <div className="flex items-center gap-2 font-mono text-[11px] text-[#e8aa4f]">
              <Camera className="h-3.5 w-3.5" />
              <span>Director&apos;s Lens · World Paused (Safe Bounds)</span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onChange(DEFAULT_PHOTO_MODE_STATE);
                }}
                className="inline-flex min-h-[32px] items-center gap-1 border border-[#253244] bg-[#0d131d] px-2.5 font-mono text-[10px] text-[#cbd5e1] hover:border-[#e8aa4f]"
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onCaptureToStudio();
                }}
                className="inline-flex min-h-[32px] items-center gap-1.5 bg-[#e8aa4f] px-3.5 font-mono text-[11px] font-semibold text-[#07090d] hover:bg-[#f2be70]"
              >
                <Camera className="h-3.5 w-3.5" />
                Capture to Share Studio
              </button>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="flex flex-col gap-1 font-mono text-[10px] text-[#9fb0c2]">
              <span className="flex justify-between">
                <span>Pan X</span>
                <span className="tabular-nums text-[#f1f5f9]">{photoState.panX.toFixed(1)}</span>
              </span>
              <input
                type="range"
                min={-2.2}
                max={2.2}
                step={0.1}
                value={photoState.panX}
                onChange={(e) => onChange({ ...photoState, panX: Number(e.target.value) })}
                className="accent-[#e8aa4f]"
              />
            </label>

            <label className="flex flex-col gap-1 font-mono text-[10px] text-[#9fb0c2]">
              <span className="flex justify-between">
                <span>Tilt / Y</span>
                <span className="tabular-nums text-[#f1f5f9]">{photoState.panY.toFixed(2)}</span>
              </span>
              <input
                type="range"
                min={-0.5}
                max={0.9}
                step={0.05}
                value={photoState.panY}
                onChange={(e) => onChange({ ...photoState, panY: Number(e.target.value) })}
                className="accent-[#e8aa4f]"
              />
            </label>

            <label className="flex flex-col gap-1 font-mono text-[10px] text-[#9fb0c2]">
              <span className="flex justify-between">
                <span>Zoom</span>
                <span className="tabular-nums text-[#f1f5f9]">{photoState.zoom.toFixed(2)}×</span>
              </span>
              <input
                type="range"
                min={0.85}
                max={1.85}
                step={0.05}
                value={photoState.zoom}
                onChange={(e) => onChange({ ...photoState, zoom: Number(e.target.value) })}
                className="accent-[#e8aa4f]"
              />
            </label>

            <label className="flex flex-col gap-1 font-mono text-[10px] text-[#9fb0c2]">
              <span className="flex justify-between">
                <span>Exposure</span>
                <span className="tabular-nums text-[#f1f5f9]">{photoState.exposure.toFixed(2)}</span>
              </span>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.02}
                value={photoState.exposure}
                onChange={(e) => onChange({ ...photoState, exposure: Number(e.target.value) })}
                className="accent-[#6bc4be]"
              />
            </label>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
            {/* Colour Grades */}
            <div className="flex flex-wrap gap-1">
              {SHARE_COLOR_GRADES.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChange({ ...photoState, colorGrade: g.id });
                  }}
                  className={`min-h-[30px] border px-2 font-mono text-[10px] ${
                    photoState.colorGrade === g.id
                      ? 'border-[#6bc4be] bg-[#0e2224] text-[#d6f5f2]'
                      : 'border-[#202d3d] bg-[#0d131d] text-[#9fb0c2] hover:border-[#3c4e64]'
                  }`}
                >
                  {g.label}
                </button>
              ))}
            </div>

            {/* Crop + Toggles */}
            <div className="flex flex-wrap items-center gap-1">
              {CROP_OPTIONS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onChange({ ...photoState, crop: c.id });
                  }}
                  className={`min-h-[30px] border px-2 font-mono text-[10px] ${
                    photoState.crop === c.id
                      ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                      : 'border-[#202d3d] bg-[#0d131d] text-[#9fb0c2]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
              <button
                type="button"
                aria-pressed={photoState.showGrid}
                onClick={() => onChange({ ...photoState, showGrid: !photoState.showGrid })}
                className={`inline-flex min-h-[30px] items-center gap-1 border px-2 font-mono text-[10px] ${
                  photoState.showGrid
                    ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                    : 'border-[#202d3d] bg-[#0d131d] text-[#9fb0c2]'
                }`}
              >
                <Grid className="h-3 w-3" />
                Grid
              </button>
              <button
                type="button"
                aria-pressed={photoState.showBranding}
                onClick={() => onChange({ ...photoState, showBranding: !photoState.showBranding })}
                className={`min-h-[30px] border px-2 font-mono text-[10px] ${
                  photoState.showBranding
                    ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                    : 'border-[#202d3d] bg-[#0d131d] text-[#9fb0c2]'
                }`}
              >
                Brand
              </button>
              <button
                type="button"
                aria-pressed={photoState.showLabels}
                onClick={() => onChange({ ...photoState, showLabels: !photoState.showLabels })}
                className={`min-h-[30px] border px-2 font-mono text-[10px] ${
                  photoState.showLabels
                    ? 'border-[#e8aa4f] bg-[#1a140b] text-[#f8fafc]'
                    : 'border-[#202d3d] bg-[#0d131d] text-[#9fb0c2]'
                }`}
              >
                Labels
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
