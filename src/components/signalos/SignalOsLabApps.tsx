import { useEffect, useMemo, useRef, useState } from 'react';
import type { SignalOsAppContext } from './SignalOsCoreApps';
import { SignalOsStatusTag } from './signalOsUiHelpers';
import {
  PHOTO_LAB_CASES,
  RECOVERY_CASES,
  SCANNER_FREQUENCIES,
  type AudioBand,
  type AudioChannel,
} from '../../data/signalOsData';
import type { FieldPhotoEntry } from '../../types/game';
import { EVIDENCE_NODES } from '../../data/world';
import {
  checkAudioTrackSolution,
  getUnlockedAudioTracks,
} from '../../logic/signalOsEngine';
import { soundEngine } from '../../audio/soundEngine';
import { PhotoLabViewport } from './PhotoLabViewport';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Camera,
  Check,
  Columns2,
  Eye,
  HelpCircle,
  Image,
  Layers,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

/* ========================= 5. AUDIO FORENSICS LAB ========================= */
export function AudioForensicsApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, theme } = ctx;
  const tracks = useMemo(() => getUnlockedAudioTracks(state), [state]);
  const [selectedId, setSelectedId] = useState(tracks[0]?.id ?? 'aud_river_866');
  const [compareId, setCompareId] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [cursorSec, setCursorSec] = useState(0);
  const [speed, setSpeed] = useState<0.5 | 1 | 1.5>(1);
  const [reversed, setReversed] = useState(false);
  const [band, setBand] = useState<AudioBand>('all');
  const [channel, setChannel] = useState<AudioChannel>('stereo');
  const [noiseReduction, setNoiseReduction] = useState(15);
  const [showHint, setShowHint] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const track = tracks.find((t) => t.id === selectedId) ?? tracks[0];
  const compareTrack = compareId ? tracks.find((t) => t.id === compareId) ?? null : null;
  const alreadySolved = os.audioAnalyzedIds.includes(track.id);
  const isMatchedNow = checkAudioTrackSolution(track, {
    reversed,
    band,
    channel,
    noiseReduction,
    speed,
  });

  // Reset controls when changing recording
  useEffect(() => {
    setPlaying(false);
    setCursorSec(0);
    setSpeed(1);
    setReversed(false);
    setBand('all');
    setChannel('stereo');
    setNoiseReduction(15);
    setShowHint(false);
  }, [track.id]);

  // Playback timer with subtle synthesized analog audio cue
  useEffect(() => {
    if (!playing) return;
    const stepMs = 140;
    const id = window.setInterval(() => {
      setCursorSec((prev) => {
        const delta = (stepMs / 1000) * speed * (reversed ? -1 : 1);
        let next = prev + delta;
        if (next >= track.durationSec) next = 0;
        if (next < 0) next = track.durationSec;
        return next;
      });
      if (os.settings.systemSounds && Math.random() < 0.35) {
        const freqMult =
          band === 'low' ? 0.55 : band === 'carrier' ? 2.4 : band === 'voice' ? 1.25 : 1;
        const hz = track.baseHz * freqMult * (reversed ? 0.88 : 1) * (speed === 0.5 ? 0.72 : speed);
        soundEngine.playTone(hz, 0.08, band === 'carrier' ? 'sine' : 'triangle', 'signal', 0.032);
      }
    }, stepMs);
    return () => window.clearInterval(id);
  }, [playing, speed, reversed, band, track.durationSec, track.baseHz, os.settings.systemSounds]);

  // Draw deterministic Canvas waveform
  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const c = cvs.getContext('2d');
    if (!c) return;
    const w = cvs.width;
    const h = cvs.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#06080b';
    c.fillRect(0, 0, w, h);

    // Subtle horizontal grid
    c.strokeStyle = 'rgba(255,255,255,0.06)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, h / 2);
    c.lineTo(w, h / 2);
    c.stroke();

    const bars = 96;
    const barW = w / bars;
    const noiseAmp = Math.max(0.05, (100 - noiseReduction) / 140);
    for (let i = 0; i < bars; i++) {
      const idx = reversed ? bars - 1 - i : i;
      const tNorm = idx / bars;
      const sec = tNorm * track.durationSec;
      const baseWave = Math.abs(Math.sin(idx * 0.43 + track.seed) * Math.cos(idx * 0.17));
      const nearAnomaly = track.markers.some((m) => m.anomaly && Math.abs(m.time - sec) < 2.2);
      const anomalyBoost = nearAnomaly ? (isMatchedNow ? 0.92 : 0.45) : 0.18;
      const chFactor = channel === 'left' && i % 3 === 0 ? 0.65 : channel === 'right' && nearAnomaly ? 1.1 : 0.9;
      const amp = Math.min(0.95, (baseWave * noiseAmp + anomalyBoost) * chFactor);
      const bh = Math.max(4, amp * (h - 14));
      c.fillStyle = nearAnomaly && (isMatchedNow || alreadySolved) ? '#6ecbc7' : theme.accentHex;
      c.globalAlpha = nearAnomaly ? 0.95 : 0.55;
      c.fillRect(i * barW + 1, (h - bh) / 2, Math.max(1.5, barW - 2), bh);
    }
    c.globalAlpha = 1;

    // Optional comparison overlay wave
    if (compareTrack) {
      c.strokeStyle = '#e38d66';
      c.lineWidth = 1.4;
      c.beginPath();
      for (let i = 0; i < bars; i++) {
        const y = h / 2 + Math.sin(i * 0.52 + compareTrack.seed) * (h * 0.24);
        if (i === 0) c.moveTo(i * barW, y);
        else c.lineTo(i * barW, y);
      }
      c.stroke();
    }

    // Playhead
    const px = (cursorSec / track.durationSec) * w;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(px, 0);
    c.lineTo(px, h);
    c.stroke();
  }, [track, compareTrack, cursorSec, reversed, band, channel, noiseReduction, isMatchedNow, alreadySolved, theme.accentHex]);

  const logDiscovery = () => {
    soundEngine.playDiscovery('Audio forensics anomaly isolated');
    ctx.onUpdateOs((p) => ({
      ...p,
      audioAnalyzedIds: p.audioAnalyzedIds.includes(track.id)
        ? p.audioAnalyzedIds
        : [...p.audioAnalyzedIds, track.id],
    }));
    ctx.onLogDiscovery(`Audio Lab: ${track.code}`, track.hiddenDiscovery, 'AUDIO');
    if (track.linkedEvidenceId) {
      ctx.onDiscoverEvidence(track.linkedEvidenceId, `Audio Lab (${track.code})`);
    }
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[215px_1fr]">
      <aside
        className="max-h-40 overflow-y-auto border-b p-2 space-y-1.5 md:max-h-none md:border-r md:border-b-0 cockpit-scroll"
        style={{ borderColor: theme.borderHex }}
      >
        <p className="px-1 font-mono text-[10px]" style={{ color: theme.textMuted }}>
          RECORDINGS ({tracks.length})
        </p>
        {tracks.map((t) => {
          const solved = os.audioAnalyzedIds.includes(t.id);
          const sel = t.id === track.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                ctx.playUiClick();
                setSelectedId(t.id);
              }}
              className="w-full border p-2 text-left transition-colors"
              style={{
                borderColor: sel ? theme.accentHex : theme.borderHex,
                backgroundColor: sel ? theme.accentSoft : 'rgba(0,0,0,0.2)',
              }}
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span style={{ color: theme.accentHex }}>{t.code} · {t.year}</span>
                {solved && <Check className="h-3 w-3 text-[#8ad9a7]" />}
              </div>
              <span className="mt-0.5 block text-xs leading-tight" style={{ color: theme.textPrimary }}>
                {t.title}
              </span>
            </button>
          );
        })}
      </aside>

      <div className="min-h-0 overflow-y-auto p-3.5 space-y-3 cockpit-scroll">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>
              {track.code} · {track.year} · {track.durationSec}s
            </span>
            <h3 className="text-sm font-semibold" style={{ color: theme.textPrimary }}>{track.title}</h3>
            <p className="text-xs" style={{ color: theme.textMuted }}>{track.summary}</p>
          </div>
          {alreadySolved ? (
            <SignalOsStatusTag label="ANOMALY ISOLATED" tone="ok" />
          ) : isMatchedNow ? (
            <SignalOsStatusTag label="LOCK READY" tone="teal" />
          ) : (
            <SignalOsStatusTag label="UNANALYZED" tone="warn" />
          )}
        </div>

        {/* Waveform canvas + scrub */}
        <div className="space-y-1.5 border p-2.5 bg-black/40" style={{ borderColor: theme.borderHex }}>
          <canvas
            ref={canvasRef}
            width={560}
            height={104}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              setCursorSec(ratio * track.durationSec);
            }}
            className="h-24 w-full cursor-pointer border"
            style={{ borderColor: theme.borderHex }}
            aria-label="Audio waveform visualizer"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <div className="flex flex-wrap gap-1.5">
              {track.markers.map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => setCursorSec(m.time)}
                  className="border px-1.5 py-0.5"
                  style={{
                    borderColor: m.anomaly ? theme.secondaryHex : theme.borderHex,
                    color: m.anomaly ? theme.secondaryHex : theme.textMuted,
                  }}
                >
                  00:{String(m.time).padStart(2, '0')} · {m.label}
                </button>
              ))}
            </div>
            <span className="tabular-nums" style={{ color: theme.textPrimary }}>
              00:{String(Math.floor(cursorSec)).padStart(2, '0')} / 00:{String(track.durationSec).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* DSP Controls */}
        <div className="grid gap-2 border p-2.5 sm:grid-cols-2 lg:grid-cols-4 font-mono text-[10px]" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
          <div className="space-y-1">
            <span style={{ color: theme.textMuted }}>TRANSPORT</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="inline-flex flex-1 items-center justify-center gap-1 border px-2 py-1"
                style={{ borderColor: theme.accentHex, backgroundColor: playing ? theme.accentSoft : 'transparent', color: theme.accentHex }}
              >
                {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                {playing ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                aria-pressed={reversed}
                onClick={() => {
                  ctx.playUiClick();
                  setReversed((r) => !r);
                }}
                className="border px-2 py-1"
                style={{
                  borderColor: reversed ? theme.secondaryHex : theme.borderHex,
                  color: reversed ? theme.secondaryHex : theme.textMuted,
                }}
              >
                REV
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <span style={{ color: theme.textMuted }}>SPEED</span>
            <div className="flex gap-1">
              {([0.5, 1, 1.5] as const).map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeed(sp)}
                  className="flex-1 border py-1"
                  style={{
                    borderColor: speed === sp ? theme.accentHex : theme.borderHex,
                    color: speed === sp ? theme.accentHex : theme.textMuted,
                  }}
                >
                  {sp}×
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <span style={{ color: theme.textMuted }}>FREQ BAND</span>
            <select
              value={band}
              onChange={(e) => setBand(e.target.value as AudioBand)}
              className="w-full border bg-black/50 px-1.5 py-1 text-[10px]"
              style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
            >
              <option value="all">ALL BANDS</option>
              <option value="low">LOW (40–250 Hz)</option>
              <option value="voice">VOICE (300–3kHz)</option>
              <option value="carrier">CARRIER (86.6 MHz)</option>
            </select>
          </div>

          <div className="space-y-1">
            <span style={{ color: theme.textMuted }}>CHANNEL</span>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value as AudioChannel)}
              className="w-full border bg-black/50 px-1.5 py-1 text-[10px]"
              style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
            >
              <option value="stereo">STEREO (L+R)</option>
              <option value="left">LEFT ONLY</option>
              <option value="right">RIGHT ONLY</option>
            </select>
          </div>

          <div className="sm:col-span-2 space-y-1">
            <div className="flex justify-between">
              <span style={{ color: theme.textMuted }}>NOISE REDUCTION</span>
              <span className="tabular-nums" style={{ color: theme.accentHex }}>{noiseReduction}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={noiseReduction}
              onChange={(e) => setNoiseReduction(Number(e.target.value))}
              aria-label="Noise reduction amount"
              className="w-full accent-[#eab867]"
            />
          </div>

          <div className="sm:col-span-2 space-y-1">
            <span style={{ color: theme.textMuted }}>COMPARE AGAINST</span>
            <select
              value={compareId ?? ''}
              onChange={(e) => setCompareId(e.target.value || null)}
              className="w-full border bg-black/50 px-1.5 py-1 text-[10px]"
              style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
            >
              <option value="">None (single track)</option>
              {tracks.filter((t) => t.id !== track.id).map((t) => (
                <option key={t.id} value={t.id}>{t.code} — {t.title}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Discovery verification (audio-free equivalent included!) */}
        {(isMatchedNow || alreadySolved) ? (
          <div className="border border-[#5aa878]/70 bg-[#0b1f14] p-3 space-y-2 text-xs">
            <strong className="flex items-center gap-1.5 font-mono text-[11px] text-[#9be0b5]">
              <Sparkles className="h-3.5 w-3.5" />
              HIDDEN SIGNAL ISOLATED
            </strong>
            <p className="text-[#e6f5ec]">{track.hiddenDiscovery}</p>
            {!alreadySolved && (
              <button
                type="button"
                onClick={logDiscovery}
                className="border border-[#5aa878] bg-[#163a26] px-3 py-1.5 font-mono text-[10px] font-semibold text-[#d3f7e2]"
              >
                Log Finding to Journal &amp; Evidence Registry
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border px-3 py-2 text-[11px]" style={{ borderColor: theme.borderHex }}>
            <span style={{ color: theme.textMuted }}>
              {showHint ? `HINT: ${track.solutionHint}` : track.accessibleClue}
            </span>
            <div className="flex gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1 border px-2 py-1 font-mono text-[10px]"
                style={{ borderColor: theme.borderHex, color: theme.accentHex }}
              >
                <HelpCircle className="h-3 w-3" />
                {showHint ? 'Visual Clue' : 'Hint'}
              </button>
              <button
                type="button"
                onClick={() => {
                  // Accessible one-click filter alignment for hearing-impaired players
                  setReversed(Boolean(track.solution.reverse));
                  if (track.solution.band) setBand(track.solution.band);
                  if (track.solution.channel) setChannel(track.solution.channel);
                  if (track.solution.minNoiseReduction) setNoiseReduction(track.solution.minNoiseReduction + 10);
                  if (track.solution.speedMax) setSpeed(track.solution.speedMax as 0.5 | 1 | 1.5);
                }}
                className="border px-2 py-1 font-mono text-[10px]"
                style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
              >
                Auto-Align (Accessible)
              </button>
            </div>
          </div>
        )}

        {/* Full Transcript (Normal + Reversed) */}
        <div className="border p-3 space-y-1.5 bg-black/25 text-xs" style={{ borderColor: theme.borderHex }}>
          <p className="font-mono text-[10px]" style={{ color: theme.accentHex }}>
            {reversed ? 'REVERSED PHASE TRANSCRIPT' : 'LIVE TRANSCRIPT'}
          </p>
          {reversed ? (
            <p className="font-mono text-[11px] leading-relaxed" style={{ color: theme.secondaryHex }}>
              {track.reversedTranscript}
            </p>
          ) : (
            <ul className="space-y-1 font-mono text-[11px]">
              {track.normalTranscript.map((line) => (
                <li
                  key={line.time}
                  style={{
                    color: Math.abs(cursorSec - line.time) < 4.5 ? theme.accentHex : theme.textPrimary,
                  }}
                >
                  {line.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

/* ========================= 6. PHOTO FORENSICS LAB ========================= */
function FieldPhotoLightTable({
  photo,
  zoom,
  brightness,
  contrast,
  invertNegative,
  uvSpectrum,
  showGuides,
  accentHex,
  secondaryHex,
  borderHex,
}: {
  photo: FieldPhotoEntry;
  zoom: number;
  brightness: number;
  contrast: number;
  invertNegative: boolean;
  uvSpectrum: boolean;
  showGuides: boolean;
  accentHex: string;
  secondaryHex: string;
  borderHex: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const ctx = cvs.getContext('2d');
    if (!ctx) return;

    const w = cvs.width;
    const h = cvs.height;
    ctx.clearRect(0, 0, w, h);

    // 35mm darkroom contact plate base
    ctx.fillStyle = photo.kind === 'temporal_anomaly' ? '#081319' : '#090c11';
    ctx.fillRect(0, 0, w, h);

    // Horizon & perspective wireframe motif deterministic from photo target/location
    let seed = 17;
    const seedSrc = `${photo.locationId}_${photo.targetId ?? photo.id}`;
    for (let i = 0; i < seedSrc.length; i++) {
      seed = (seed * 31 + seedSrc.charCodeAt(i)) % 997;
    }

    const horizonY = h * 0.56;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, photo.year === 1953 ? '#1c1812' : photo.year === 2019 ? '#0b181b' : '#0a121b');
    grad.addColorStop(0.58, '#131d29');
    grad.addColorStop(1, '#05070b');
    ctx.fillStyle = grad;
    ctx.fillRect(14, 14, w - 28, h - 28);

    // Silhouette pines & low-poly architectural ridgeline
    ctx.fillStyle = '#070b10';
    ctx.beginPath();
    ctx.moveTo(14, horizonY);
    for (let x = 14; x <= w - 14; x += 24) {
      const peak = ((x * 13 + seed) % 34) + (photo.kind === 'temporal_anomaly' ? 14 : 6);
      ctx.lineTo(x, horizonY - peak);
    }
    ctx.lineTo(w - 14, horizonY + 12);
    ctx.lineTo(w - 14, h - 14);
    ctx.lineTo(14, h - 14);
    ctx.closePath();
    ctx.fill();

    // Exposure focal marker / anomaly ring
    const fx = w * (0.35 + ((seed % 32) / 100));
    const fy = h * 0.52;
    if (photo.kind === 'temporal_anomaly') {
      const rg = ctx.createRadialGradient(fx, fy, 4, fx, fy, 74);
      rg.addColorStop(0, uvSpectrum ? 'rgba(134, 240, 210, 0.78)' : 'rgba(112, 214, 209, 0.58)');
      rg.addColorStop(0.5, 'rgba(234, 184, 103, 0.22)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(fx - 76, fy - 76, 152, 152);

      ctx.strokeStyle = uvSpectrum ? '#9cf5df' : secondaryHex;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 24);
      ctx.lineTo(fx + 22, fy + 16);
      ctx.lineTo(fx - 22, fy + 16);
      ctx.closePath();
      ctx.stroke();
    } else if (photo.kind === 'evidence') {
      ctx.strokeStyle = accentHex;
      ctx.lineWidth = 1.8;
      ctx.strokeRect(fx - 26, fy - 18, 52, 36);
      ctx.beginPath();
      ctx.arc(fx, fy, 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 35mm film sprocket strip along top & bottom edges
    ctx.fillStyle = '#040609';
    ctx.fillRect(0, 0, w, 14);
    ctx.fillRect(0, h - 14, w, 14);
    ctx.fillStyle = '#1b2430';
    for (let sx = 12; sx < w - 12; sx += 26) {
      ctx.fillRect(sx, 3, 12, 8);
      ctx.fillRect(sx, h - 11, 12, 8);
    }

    // Exposure burn-in stamps
    ctx.font = '600 10px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(234, 184, 103, 0.85)';
    ctx.fillText(`BLACKWOOD 35MM // ${photo.episodeCode} // ${photo.year}`, 20, h - 22);
    ctx.fillStyle = 'rgba(130, 214, 210, 0.82)';
    ctx.fillText(photo.timestampLabel, w - 150, h - 22);
  }, [photo, uvSpectrum, accentHex, secondaryHex]);

  const uvFilter = uvSpectrum ? 'hue-rotate(170deg) saturate(1.6) contrast(1.22)' : '';
  const invertFilter = invertNegative ? 'invert(1) hue-rotate(180deg)' : '';
  const imgFilter = `brightness(${brightness}%) contrast(${contrast}%) ${uvFilter} ${invertFilter}`.trim();

  return (
    <div
      className="relative h-64 overflow-hidden border bg-black select-none"
      style={{ borderColor: borderHex }}
    >
      <div
        className="h-full w-full transition-transform duration-150"
        style={{ transform: `scale(${zoom})`, filter: imgFilter }}
      >
        <canvas
          ref={canvasRef}
          width={640}
          height={320}
          className="h-full w-full object-cover"
          aria-label={photo.subjectTitle}
        />
      </div>

      {showGuides && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(112,199,196,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(112,199,196,0.08) 1px, transparent 1px)',
            backgroundSize: '40px 40px',
          }}
        />
      )}

      <span
        className="absolute top-5 left-2 bg-black/85 px-1.5 py-0.5 font-mono text-[10px]"
        style={{ color: photo.kind === 'temporal_anomaly' ? secondaryHex : accentHex }}
      >
        {photo.kind === 'temporal_anomaly'
          ? 'ANOMALY EXPOSURE'
          : photo.kind === 'evidence'
          ? 'EVIDENCE EXPOSURE'
          : 'FIELD SNAPSHOT'}
      </span>
      {photo.compareYear && (
        <span className="absolute top-5 right-2 bg-black/85 px-1.5 py-0.5 font-mono text-[10px] text-[#cbb6ff]">
          ECHO LENS {photo.compareYear}
        </span>
      )}
    </div>
  );
}

function findMatchingArchiveCaseId(locationId: string): string | null {
  if (locationId === 'river_road') return 'ph_river_road';
  if (locationId === 'orbit_arcade') return 'ph_arcade_floor';
  if (locationId === 'tunnel_04' || locationId === 'power_station') return 'ph_tower';
  if (locationId === 'municipal_archive' || locationId === 'keller_house') return 'ph_maren_portrait';
  return null;
}

export function PhotoForensicsApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { os, theme } = ctx;
  const fieldPhotos = os.fieldPhotos ?? [];
  const [labSource, setLabSource] = useState<'archive' | 'contact_sheet'>(() =>
    fieldPhotos.length > 0 ? 'contact_sheet' : 'archive'
  );
  const [selectedFieldPhotoId, setSelectedFieldPhotoId] = useState<string | null>(
    fieldPhotos[0]?.id ?? null
  );
  const [caseId, setCaseId] = useState(PHOTO_LAB_CASES[0].id);
  const [mode, setMode] = useState<'side' | 'overlay' | 'wipe'>('wipe');
  const [opacity, setOpacity] = useState(55);
  const [wipePct, setWipePct] = useState(50);
  const [zoom, setZoom] = useState(1);
  const [brightness, setBrightness] = useState(105);
  const [contrast, setContrast] = useState(110);
  const [invertNegative, setInvertNegative] = useState(false);
  const [uvSpectrum, setUvSpectrum] = useState(false);
  const [showGuides, setShowGuides] = useState(true);
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);

  const selectedFieldPhoto =
    fieldPhotos.find((p) => p.id === selectedFieldPhotoId) ?? fieldPhotos[0] ?? null;

  const pCase = PHOTO_LAB_CASES.find((c) => c.id === caseId) ?? PHOTO_LAB_CASES[0];
  const activeMarker =
    pCase.markers.find((m) => m.id === activeMarkerId) ?? pCase.markers[0];

  const markFound = (markerId: string) => {
    const m = pCase.markers.find((x) => x.id === markerId);
    if (!m) return;
    setActiveMarkerId(markerId);
    if (!os.photoMarkersFound.includes(markerId)) {
      soundEngine.playDiscovery(`Photo anomaly flagged: ${m.label}`);
      ctx.onUpdateOs((p) => ({
        ...p,
        photoMarkersFound: [...p.photoMarkersFound, markerId],
      }));
      ctx.onLogDiscovery(`Photo Lab (${pCase.code}): ${m.label}`, m.detail, 'PHOTO');
      if (m.linkedEvidenceId) {
        ctx.onDiscoverEvidence(m.linkedEvidenceId, `Photo Lab ${pCase.code}`);
      }
    } else {
      ctx.playUiClick();
    }
  };

  const updateFieldPhotoAnnotation = (photoId: string, note: string) => {
    const clipped = note.slice(0, 240);
    ctx.onUpdateOs((p) => ({
      ...p,
      fieldPhotos: (p.fieldPhotos ?? []).map((ph) =>
        ph.id === photoId ? { ...ph, annotation: clipped } : ph
      ),
      photoAnnotations: { ...p.photoAnnotations, [photoId]: clipped },
    }));
  };

  const linkedEvNode =
    selectedFieldPhoto?.linkedEvidenceId
      ? EVIDENCE_NODES.find((e) => e.id === selectedFieldPhoto.linkedEvidenceId) ?? null
      : null;
  const matchedArchiveId = selectedFieldPhoto
    ? findMatchingArchiveCaseId(selectedFieldPhoto.locationId)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Top Source Switcher + Case / Comparison Controls */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2 font-mono text-[10px]"
        style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}
      >
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            onClick={() => {
              ctx.playUiClick();
              setLabSource('contact_sheet');
              setZoom(1);
            }}
            className="inline-flex items-center gap-1 border px-2 py-1"
            style={{
              borderColor: labSource === 'contact_sheet' ? theme.secondaryHex : theme.borderHex,
              backgroundColor: labSource === 'contact_sheet' ? 'rgba(91,164,164,0.16)' : 'transparent',
              color: labSource === 'contact_sheet' ? theme.secondaryHex : theme.textMuted,
            }}
          >
            <Camera className="h-3 w-3" />
            Field Contact Sheet ({fieldPhotos.length})
          </button>
          <button
            type="button"
            onClick={() => {
              ctx.playUiClick();
              setLabSource('archive');
              setZoom(1);
            }}
            className="inline-flex items-center gap-1 border px-2 py-1"
            style={{
              borderColor: labSource === 'archive' ? theme.accentHex : theme.borderHex,
              backgroundColor: labSource === 'archive' ? theme.accentSoft : 'transparent',
              color: labSource === 'archive' ? theme.accentHex : theme.textMuted,
            }}
          >
            <Image className="h-3 w-3" />
            Archive Comparison Plates ({PHOTO_LAB_CASES.length})
          </button>
        </div>

        {labSource === 'archive' && (
          <div className="flex flex-wrap gap-1">
            {[
              { id: 'side' as const, label: 'Side-by-Side', icon: Columns2 },
              { id: 'overlay' as const, label: 'Overlay', icon: Layers },
              { id: 'wipe' as const, label: 'Split Wipe', icon: Eye },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setMode(id);
                }}
                className="inline-flex items-center gap-1 border px-2 py-1"
                style={{
                  borderColor: mode === id ? theme.secondaryHex : theme.borderHex,
                  backgroundColor: mode === id ? 'rgba(91,164,164,0.12)' : 'transparent',
                  color: mode === id ? theme.secondaryHex : theme.textMuted,
                }}
              >
                <Icon className="h-3 w-3" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {labSource === 'archive' && (
        <div
          className="flex flex-wrap gap-1 border-b px-3 py-1.5 font-mono text-[10px]"
          style={{ borderColor: theme.borderHex, backgroundColor: 'rgba(0,0,0,0.22)' }}
        >
          {PHOTO_LAB_CASES.map((c) => {
            const count = c.markers.filter((m) => os.photoMarkersFound.includes(m.id)).length;
            const sel = c.id === pCase.id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  ctx.playUiClick();
                  setCaseId(c.id);
                  setActiveMarkerId(null);
                  setZoom(1);
                }}
                className="border px-2 py-1"
                style={{
                  borderColor: sel ? theme.accentHex : theme.borderHex,
                  backgroundColor: sel ? theme.accentSoft : 'transparent',
                  color: sel ? theme.accentHex : theme.textMuted,
                }}
              >
                {c.code} ({c.yearA}/{c.yearB}) · {count}/{c.markers.length}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1fr_250px]">
        {/* Stage */}
        <div className="min-h-0 overflow-y-auto p-3 space-y-2.5 cockpit-scroll">
          {labSource === 'archive' ? (
            <PhotoLabViewport
              pCase={pCase}
              mode={mode}
              opacity={opacity}
              wipePct={wipePct}
              zoom={zoom}
              brightness={brightness}
              contrast={contrast}
              invertNegative={invertNegative}
              uvSpectrum={uvSpectrum}
              showGuides={showGuides}
              markersFound={os.photoMarkersFound}
              accentHex={theme.accentHex}
              secondaryHex={theme.secondaryHex}
              borderHex={theme.borderHex}
              onMarkFound={markFound}
              onWipeChange={setWipePct}
            />
          ) : selectedFieldPhoto ? (
            <FieldPhotoLightTable
              photo={selectedFieldPhoto}
              zoom={zoom}
              brightness={brightness}
              contrast={contrast}
              invertNegative={invertNegative}
              uvSpectrum={uvSpectrum}
              showGuides={showGuides}
              accentHex={theme.accentHex}
              secondaryHex={theme.secondaryHex}
              borderHex={theme.borderHex}
            />
          ) : (
            <div
              className="flex h-64 flex-col items-center justify-center gap-2 border bg-black/50 p-6 text-center"
              style={{ borderColor: theme.borderHex }}
            >
              <Camera className="h-7 w-7 opacity-60" style={{ color: theme.accentHex }} />
              <p className="font-mono text-xs" style={{ color: theme.textPrimary }}>
                NO FIELD EXPOSURES CAPTURED YET
              </p>
              <p className="max-w-md text-xs" style={{ color: theme.textMuted }}>
                Equip the 1986 SLR Field Camera [P] during exploration to expose designated evidence frames, temporal anomalies, or routine field snapshots.
              </p>
            </div>
          )}

          {/* Optical adjustment sliders & forensic filters (shared across Archive Plates & Field Contact Sheet) */}
          <div className="grid grid-cols-2 gap-2 border p-2.5 sm:grid-cols-4 font-mono text-[10px]" style={{ borderColor: theme.borderHex, backgroundColor: theme.bgPanel }}>
            {labSource === 'archive' && mode === 'overlay' && (
              <label className="space-y-1">
                <span style={{ color: theme.textMuted }}>OPACITY {opacity}%</span>
                <input type="range" min={0} max={100} value={opacity} onChange={(e) => setOpacity(Number(e.target.value))} className="w-full accent-[#6ecbc7]" />
              </label>
            )}
            {labSource === 'archive' && mode === 'wipe' && (
              <label className="space-y-1">
                <span style={{ color: theme.textMuted }}>SPLIT {wipePct}%</span>
                <input type="range" min={0} max={100} value={wipePct} onChange={(e) => setWipePct(Number(e.target.value))} className="w-full accent-[#eab867]" />
              </label>
            )}
            {(labSource === 'contact_sheet' || mode === 'side') && (
              <div className="flex flex-col justify-between">
                <span style={{ color: theme.textMuted }}>VIEW MODE</span>
                <span style={{ color: theme.secondaryHex }}>
                  {labSource === 'contact_sheet' ? '35MM LIGHT TABLE' : 'DUAL ARCHIVE PLATE'}
                </span>
              </div>
            )}
            <label className="space-y-1">
              <span style={{ color: theme.textMuted }}>BRIGHT {brightness}%</span>
              <input type="range" min={50} max={160} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-[#eab867]" />
            </label>
            <label className="space-y-1">
              <span style={{ color: theme.textMuted }}>CONTRAST {contrast}%</span>
              <input type="range" min={60} max={180} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-[#eab867]" />
            </label>
            <div className="flex flex-wrap items-end gap-1 col-span-2 sm:col-span-1">
              <button type="button" onClick={() => setZoom((z) => Math.max(1, +(z - 0.4).toFixed(1)))} className="border p-1" style={{ borderColor: theme.borderHex }} aria-label="Zoom out"><ZoomOut className="h-3.5 w-3.5" /></button>
              <button type="button" onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.4).toFixed(1)))} className="border p-1" style={{ borderColor: theme.borderHex }} aria-label="Zoom in"><ZoomIn className="h-3.5 w-3.5" /></button>
              <button
                type="button"
                aria-pressed={invertNegative}
                onClick={() => {
                  ctx.playUiClick();
                  setInvertNegative((v) => !v);
                }}
                className="border px-1.5 py-1"
                style={{
                  borderColor: invertNegative ? theme.accentHex : theme.borderHex,
                  color: invertNegative ? theme.accentHex : theme.textMuted,
                }}
                title="Invert darkroom negative"
              >
                Neg
              </button>
              <button
                type="button"
                aria-pressed={uvSpectrum}
                onClick={() => {
                  ctx.playUiClick();
                  setUvSpectrum((v) => !v);
                }}
                className="border px-1.5 py-1"
                style={{
                  borderColor: uvSpectrum ? '#5be0a8' : theme.borderHex,
                  color: uvSpectrum ? '#7be3b5' : theme.textMuted,
                }}
                title="UV spectral ink & stress reveal"
              >
                UV
              </button>
              <button
                type="button"
                aria-pressed={showGuides}
                onClick={() => {
                  ctx.playUiClick();
                  setShowGuides((g) => !g);
                }}
                className="border px-1.5 py-1"
                style={{
                  borderColor: showGuides ? theme.secondaryHex : theme.borderHex,
                  color: showGuides ? theme.secondaryHex : theme.textMuted,
                }}
              >
                Grid
              </button>
            </div>
          </div>

          {labSource === 'archive' ? (
            <div className="border border-[#d98a54]/55 bg-[#20140c]/60 px-3 py-2 font-mono text-[10px] text-[#f5ceb4]">
              TIMESTAMP CHECK: {pCase.timestampConflict}
            </div>
          ) : (
            fieldPhotos.length > 0 && (
              <div className="space-y-1.5">
                <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>
                  CAPTURED 35MM FRAMES ({fieldPhotos.length})
                </span>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {fieldPhotos.map((ph) => {
                    const active = selectedFieldPhoto?.id === ph.id;
                    return (
                      <button
                        key={ph.id}
                        type="button"
                        onClick={() => {
                          ctx.playUiClick();
                          setSelectedFieldPhotoId(ph.id);
                          setZoom(1);
                        }}
                        className="border p-2 text-left transition-colors"
                        style={{
                          borderColor: active ? theme.accentHex : theme.borderHex,
                          backgroundColor: active ? theme.accentSoft : 'rgba(0,0,0,0.28)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
                          <span style={{ color: ph.kind === 'temporal_anomaly' ? theme.secondaryHex : ph.isCanonicalTarget ? theme.accentHex : theme.textMuted }}>
                            {ph.episodeCode} · {ph.kind === 'temporal_anomaly' ? 'ANOMALY' : ph.isCanonicalTarget ? 'EVIDENCE' : 'SNAPSHOT'}
                          </span>
                          <span style={{ color: theme.textMuted }}>{ph.year}</span>
                        </div>
                        <strong className="mt-0.5 block truncate text-xs" style={{ color: theme.textPrimary }}>
                          {ph.subjectTitle}
                        </strong>
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>

        {/* Right metadata & markers */}
        <aside className="overflow-y-auto border-t p-3 space-y-3 lg:border-t-0 lg:border-l cockpit-scroll" style={{ borderColor: theme.borderHex }}>
          {labSource === 'archive' ? (
            <>
              <div className="space-y-1.5">
                <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>AUTHORED ANOMALY MARKERS</span>
                {pCase.markers.map((m) => {
                  const found = os.photoMarkersFound.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => markFound(m.id)}
                      className="w-full border p-2 text-left text-xs"
                      style={{
                        borderColor: activeMarker?.id === m.id ? theme.accentHex : theme.borderHex,
                        backgroundColor: found ? 'rgba(90,168,120,0.1)' : 'rgba(0,0,0,0.2)',
                      }}
                    >
                      <div className="flex justify-between font-mono text-[10px]">
                        <span style={{ color: found ? '#9be0b5' : theme.accentHex }}>{m.anomalyType}</span>
                        <span>{found ? '✓ LOGGED' : 'INSPECT'}</span>
                      </div>
                      <strong className="block mt-0.5">{m.label}</strong>
                      {found && <p className="mt-1 text-[11px] leading-snug" style={{ color: theme.textMuted }}>{m.detail}</p>}
                    </button>
                  );
                })}
              </div>

              <div className="space-y-1.5 border-t pt-2.5 font-mono text-[10px]" style={{ borderColor: theme.borderHex, color: theme.textMuted }}>
                <span className="block" style={{ color: theme.secondaryHex }}>SIMULATED METADATA</span>
                <p><strong style={{ color: theme.textPrimary }}>{pCase.yearA}:</strong> {pCase.metaA.camera} · {pCase.metaA.timestamp} ({pCase.metaA.source})</p>
                <p><strong style={{ color: theme.textPrimary }}>{pCase.yearB}:</strong> {pCase.metaB.camera} · {pCase.metaB.timestamp} ({pCase.metaB.source})</p>
              </div>

              <div className="space-y-1 border-t pt-2.5" style={{ borderColor: theme.borderHex }}>
                <label htmlFor={`pan_${pCase.id}`} className="block font-mono text-[10px]" style={{ color: theme.textMuted }}>
                  YOUR PHOTO ANNOTATION
                </label>
                <textarea
                  id={`pan_${pCase.id}`}
                  rows={2}
                  maxLength={300}
                  value={os.photoAnnotations[pCase.id] ?? ''}
                  onChange={(e) =>
                    ctx.onUpdateOs((p) => ({
                      ...p,
                      photoAnnotations: { ...p.photoAnnotations, [pCase.id]: e.target.value },
                    }))
                  }
                  placeholder="Note visual discrepancy…"
                  className="w-full border bg-black/40 p-2 text-xs"
                  style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                />
              </div>
            </>
          ) : selectedFieldPhoto ? (
            <>
              <div className="space-y-1.5">
                <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>
                  SLR EXPOSURE DOSSIER
                </span>
                <strong className="block text-sm" style={{ color: theme.textPrimary }}>
                  {selectedFieldPhoto.subjectTitle}
                </strong>
                <p className="text-xs leading-relaxed" style={{ color: theme.textMuted }}>
                  {selectedFieldPhoto.caption}
                </p>
              </div>

              <div className="space-y-1 border-t pt-2.5 font-mono text-[10px]" style={{ borderColor: theme.borderHex, color: theme.textMuted }}>
                <p><strong style={{ color: theme.textPrimary }}>LOCATION:</strong> {selectedFieldPhoto.locationLabel}</p>
                <p><strong style={{ color: theme.textPrimary }}>LOGGED:</strong> {selectedFieldPhoto.timestampLabel}</p>
                <p>
                  <strong style={{ color: theme.textPrimary }}>CLASSIFICATION:</strong>{' '}
                  {selectedFieldPhoto.isCanonicalTarget
                    ? selectedFieldPhoto.kind === 'temporal_anomaly'
                      ? 'Designated Temporal Anomaly'
                      : 'Designated Case Evidence'
                    : 'Ordinary Field Snapshot (Non-Evidence)'}
                </p>
                {linkedEvNode && (
                  <p style={{ color: '#9be0b5' }}>
                    ✓ LINKED EVIDENCE: {linkedEvNode.title}
                  </p>
                )}
              </div>

              {matchedArchiveId && (
                <button
                  type="button"
                  onClick={() => {
                    ctx.playUiClick();
                    setCaseId(matchedArchiveId);
                    setLabSource('archive');
                  }}
                  className="w-full border px-2.5 py-1.5 font-mono text-[10px]"
                  style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
                >
                  Open Matching Archive Plate →
                </button>
              )}

              <div className="space-y-1 border-t pt-2.5" style={{ borderColor: theme.borderHex }}>
                <label htmlFor={`fph_note_${selectedFieldPhoto.id}`} className="block font-mono text-[10px]" style={{ color: theme.textMuted }}>
                  FORENSIC ANNOTATION
                </label>
                <textarea
                  id={`fph_note_${selectedFieldPhoto.id}`}
                  rows={3}
                  maxLength={240}
                  value={selectedFieldPhoto.annotation || os.photoAnnotations[selectedFieldPhoto.id] || ''}
                  onChange={(e) => updateFieldPhotoAnnotation(selectedFieldPhoto.id, e.target.value)}
                  placeholder="Record darkroom observations, measurements, or contradiction notes…"
                  className="w-full border bg-black/40 p-2 text-xs"
                  style={{ borderColor: theme.borderHex, color: theme.textPrimary }}
                />
              </div>
            </>
          ) : (
            <p className="font-mono text-[10px]" style={{ color: theme.textMuted }}>
              Capture exposures with [P] in any Blackwood scene to populate this Contact Sheet.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

/* ========================= 7. TEMPORAL SIGNAL SCANNER ========================= */
export function SignalScannerApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { state, os, episode, theme } = ctx;
  const epMax = Math.max(state.currentEpisodeIndex, state.highestEpisodeIndex);
  const available = useMemo(
    () => SCANNER_FREQUENCIES.filter((f) => f.minEpisodeIndex === undefined || epMax >= f.minEpisodeIndex),
    [epMax]
  );
  const [freq, setFreq] = useState(86.6);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const locked = available.find((s) => Math.abs(s.freq - freq) < 0.08) ?? null;
  const nearestDist = Math.min(...available.map((s) => Math.abs(s.freq - freq)));
  const signalStrength = locked ? 96 : Math.max(8, Math.round(90 - nearestDist * 110));
  const isBookmarked = os.scannerBookmarks.some((b) => Math.abs(b - freq) < 0.05);

  useEffect(() => {
    const cvs = canvasRef.current;
    if (!cvs) return;
    const c = cvs.getContext('2d');
    if (!c) return;
    const w = cvs.width;
    const h = cvs.height;
    c.fillStyle = '#05080b';
    c.fillRect(0, 0, w, h);

    // Draw peaks for known frequencies
    const bins = 70;
    const bw = w / bins;
    for (let i = 0; i < bins; i++) {
      const fAtBin = 85.0 + (i / (bins - 1)) * 7.0;
      let peak = 0.08 + Math.abs(Math.sin(i * 1.9 + freq * 4)) * 0.12;
      available.forEach((s) => {
        const d = Math.abs(s.freq - fAtBin);
        if (d < 0.25) peak = Math.max(peak, 0.88 - d * 2.6);
      });
      const bh = peak * (h - 14);
      const isPrimary = Math.abs(fAtBin - 86.6) < 0.14;
      c.fillStyle = isPrimary ? theme.accentHex : theme.secondaryHex;
      c.globalAlpha = peak > 0.4 ? 0.9 : 0.35;
      c.fillRect(i * bw + 1, h - bh, Math.max(2, bw - 2), bh);
    }
    c.globalAlpha = 1;

    // Tuner needle
    const nx = ((freq - 85.0) / 7.0) * w;
    c.strokeStyle = '#ffffff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(nx, 0);
    c.lineTo(nx, h);
    c.stroke();
  }, [freq, available, theme.accentHex, theme.secondaryHex]);

  const tuneTo = (val: number) => {
    const clamped = Math.max(85.0, Math.min(92.0, Math.round(val * 10) / 10));
    setFreq(clamped);
    if (os.settings.systemSounds) {
      const hit = available.find((s) => Math.abs(s.freq - clamped) < 0.08);
      if (hit) soundEngine.playTone(clamped * 9, 0.14, 'sine', 'signal', 0.06);
      else soundEngine.playStaticBurst(0.05);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-3.5 space-y-3 cockpit-scroll">
      <div className="flex flex-wrap items-center justify-between gap-2 border p-3 bg-black/35" style={{ borderColor: theme.borderHex }}>
        <div>
          <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>ACTIVE TUNER · {episode.year} ({episode.locationLabel})</span>
          <div className="flex items-baseline gap-2">
            <strong className="font-mono text-3xl tabular-nums" style={{ color: locked ? theme.accentHex : theme.textPrimary }}>
              {freq.toFixed(1)}
            </strong>
            <span className="font-mono text-xs" style={{ color: theme.textMuted }}>FM MHz</span>
          </div>
        </div>
        <div className="text-right font-mono text-[10px]">
          <span className="block" style={{ color: theme.textMuted }}>SIGNAL STRENGTH</span>
          <strong className="text-sm tabular-nums" style={{ color: locked ? '#9be0b5' : theme.accentHex }}>
            {signalStrength}% {locked ? '· LOCKED' : '· STATIC'}
          </strong>
          <div className="mt-1 h-1.5 w-32 bg-white/10">
            <div className="h-full transition-all" style={{ width: `${signalStrength}%`, backgroundColor: locked ? '#8ad9a7' : theme.accentHex }} />
          </div>
        </div>
      </div>

      <canvas ref={canvasRef} width={560} height={96} className="h-24 w-full border" style={{ borderColor: theme.borderHex }} aria-label="Radio frequency spectrum analyzer" />

      <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
        <button type="button" onClick={() => tuneTo(freq - 0.1)} className="border px-2.5 py-1.5" style={{ borderColor: theme.borderHex }}>-0.1</button>
        <input
          type="range"
          min={85.0}
          max={92.0}
          step={0.1}
          value={freq}
          onChange={(e) => tuneTo(Number(e.target.value))}
          aria-label="Tune frequency"
          className="min-w-[140px] flex-1 accent-[#eab867]"
        />
        <button type="button" onClick={() => tuneTo(freq + 0.1)} className="border px-2.5 py-1.5" style={{ borderColor: theme.borderHex }}>+0.1</button>
        <button
          type="button"
          onClick={() => {
            ctx.playUiClick();
            ctx.onUpdateOs((p) => ({
              ...p,
              scannerBookmarks: isBookmarked
                ? p.scannerBookmarks.filter((b) => Math.abs(b - freq) >= 0.05)
                : [...p.scannerBookmarks, freq].sort((a, b) => a - b),
            }));
          }}
          className="inline-flex items-center gap-1 border px-2.5 py-1.5"
          style={{ borderColor: isBookmarked ? theme.accentHex : theme.borderHex, color: isBookmarked ? theme.accentHex : theme.textMuted }}
        >
          <Bookmark className="h-3 w-3" />
          {isBookmarked ? 'Bookmarked' : 'Bookmark'}
        </button>
      </div>

      {/* Live demodulated readout */}
      <div className="border p-3 space-y-2" style={{ borderColor: locked ? theme.accentHex : theme.borderHex, backgroundColor: theme.bgPanel }}>
        {locked ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <strong className="flex items-center gap-1.5 font-mono text-xs" style={{ color: theme.accentHex }}>
                <Radio className="h-3.5 w-3.5" />
                {locked.label}
              </strong>
              <SignalOsStatusTag label={locked.classification} tone={locked.freq === 86.6 ? 'warn' : 'teal'} />
            </div>
            <p className="text-xs italic leading-relaxed" style={{ color: theme.textPrimary }}>
              {locked.byEra[episode.year] ?? locked.defaultTransmission}
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playDiscovery(`Recorded ${locked.freq.toFixed(1)} FM`);
                  const tag = `${locked.freq.toFixed(1)} FM (${episode.year}) — ${locked.label}`;
                  ctx.onUpdateOs((p) => ({
                    ...p,
                    recordedSignals: p.recordedSignals.includes(tag) ? p.recordedSignals : [tag, ...p.recordedSignals].slice(0, 14),
                  }));
                  ctx.onLogDiscovery(`Signal ${locked.freq.toFixed(1)} FM`, locked.byEra[episode.year] ?? locked.defaultTransmission, 'SIGNAL');
                  if (locked.linkedEvidenceId) ctx.onDiscoverEvidence(locked.linkedEvidenceId, `Scanner ${locked.freq.toFixed(1)} FM`);
                }}
                className="border px-2.5 py-1 font-mono text-[10px]"
                style={{ borderColor: theme.accentHex, backgroundColor: theme.accentSoft, color: theme.accentHex }}
              >
                Record to Transmission Log
              </button>
              {locked.terminalKey && (
                <button
                  type="button"
                  onClick={() => {
                    ctx.onRunTerminalCommand(locked.terminalKey!);
                    ctx.onOpenApp('terminal');
                  }}
                  className="border px-2.5 py-1 font-mono text-[10px]"
                  style={{ borderColor: theme.secondaryHex, color: theme.secondaryHex }}
                >
                  Run "{locked.terminalKey}" in Terminal →
                </button>
              )}
            </div>
          </>
        ) : (
          <p className="font-mono text-xs" style={{ color: theme.textMuted }}>
            [WHITE NOISE · INTERFERENCE] Sweep toward a bright peak or pick an accessible preset below.
          </p>
        )}
      </div>

      {/* Accessible direct-lock presets */}
      <div className="space-y-1.5">
        <span className="font-mono text-[10px]" style={{ color: theme.textMuted }}>
          ACCESSIBLE FREQUENCY PRESETS (ONE-CLICK LOCK)
        </span>
        <div className="flex flex-wrap gap-1.5">
          {available.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => tuneTo(s.freq)}
              className="border px-2 py-1 font-mono text-[10px]"
              style={{
                borderColor: Math.abs(freq - s.freq) < 0.08 ? theme.accentHex : theme.borderHex,
                backgroundColor: s.freq === 86.6 ? theme.accentSoft : 'transparent',
                color: Math.abs(freq - s.freq) < 0.08 ? theme.accentHex : theme.textPrimary,
              }}
            >
              {s.freq.toFixed(1)} FM · {s.classification}
            </button>
          ))}
        </div>
      </div>

      {os.recordedSignals.length > 0 && (
        <div className="border-t pt-2.5 space-y-1 font-mono text-[10px]" style={{ borderColor: theme.borderHex }}>
          <span style={{ color: theme.secondaryHex }}>RECORDED TRANSMISSION HISTORY ({os.recordedSignals.length})</span>
          {os.recordedSignals.map((r) => (
            <p key={r} style={{ color: theme.textMuted }}>· {r}</p>
          ))}
        </div>
      )}
    </div>
  );
}

/* ========================= 8. CORRUPTED FILE RECOVERY ========================= */
export function FileRecoveryApp({ ctx }: { ctx: SignalOsAppContext }) {
  const { os, theme } = ctx;
  const [selectedId, setSelectedId] = useState(RECOVERY_CASES[0].id);
  const [hintTier, setHintTier] = useState(0);
  const [feedback, setFeedback] = useState<string | null>(null);

  const rCase = RECOVERY_CASES.find((c) => c.id === selectedId) ?? RECOVERY_CASES[0];
  const solved = os.recoveredFileIds.includes(rCase.id);

  // Mode states
  const [order, setOrder] = useState<string[]>(() =>
    RECOVERY_CASES[0].fragments?.map((f) => f.id) ?? []
  );
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [tsAnswers, setTsAnswers] = useState<Record<string, string>>({});
  const [tiles, setTiles] = useState<number[]>([2, 0, 1, 5, 3, 4]);
  const [pickedTile, setPickedTile] = useState<number | null>(null);
  const [showTileNums, setShowTileNums] = useState(true);

  useEffect(() => {
    setHintTier(0);
    setFeedback(null);
    setPickedTile(null);
    if (rCase.fragments) setOrder(rCase.fragments.map((f) => f.id));
    if (rCase.filterItems) setCheckedIds([]);
    if (rCase.timestampRows) setTsAnswers({});
    if (rCase.tileStartOrder) setTiles([...rCase.tileStartOrder]);
  }, [rCase.id]);

  const completeRecovery = () => {
    soundEngine.playPuzzleSolved(`Recovered ${rCase.outputFilename}`);
    ctx.onUpdateOs((p) => ({
      ...p,
      recoveredFileIds: p.recoveredFileIds.includes(rCase.id)
        ? p.recoveredFileIds
        : [...p.recoveredFileIds, rCase.id],
    }));
    ctx.onLogDiscovery(`Recovered: ${rCase.outputFilename}`, rCase.rewardSummary, 'RECOVERY');
    if (rCase.linkedEvidenceId) {
      ctx.onDiscoverEvidence(rCase.linkedEvidenceId, `File Recovery (${rCase.sector})`);
    }
    setFeedback(`✓ SUCCESS — ${rCase.rewardSummary}`);
  };

  const verifyCurrent = () => {
    if (rCase.mode === 'reorder' && rCase.correctOrder) {
      if (order.every((id, i) => id === rCase.correctOrder![i])) completeRecovery();
      else {
        soundEngine.playError();
        setFeedback('Sequence checksum mismatch — inspect timestamps on each torn line.');
      }
    } else if (rCase.mode === 'filter' && rCase.filterItems) {
      const expected = rCase.filterItems.filter((x) => x.valid).map((x) => x.id).sort();
      const got = [...checkedIds].sort();
      if (expected.length === got.length && expected.every((v, i) => v === got[i])) completeRecovery();
      else {
        soundEngine.playError();
        setFeedback('Selection includes a parity decoy or misses an authentic paragraph.');
      }
    } else if (rCase.mode === 'timestamps' && rCase.timestampRows) {
      if (rCase.timestampRows.every((row) => tsAnswers[row.id] === row.correct)) completeRecovery();
      else {
        soundEngine.playError();
        setFeedback('One or more 33-year seam dates are misaligned.');
      }
    } else if (rCase.mode === 'tiles') {
      if (tiles.every((v, i) => v === i)) completeRecovery();
      else {
        soundEngine.playError();
        setFeedback('Plate tiles are still out of sequence (should align 1 → 6).');
      }
    }
  };

  return (
    <div className="grid h-full min-h-0 grid-cols-1 md:grid-cols-[215px_1fr]">
      <aside className="max-h-40 overflow-y-auto border-b p-2 space-y-1.5 md:max-h-none md:border-r md:border-b-0 cockpit-scroll" style={{ borderColor: theme.borderHex }}>
        <p className="px-1 font-mono text-[10px]" style={{ color: theme.textMuted }}>
          SECTORS ({os.recoveredFileIds.length}/{RECOVERY_CASES.length} RESTORED)
        </p>
        {RECOVERY_CASES.map((rc) => {
          const done = os.recoveredFileIds.includes(rc.id);
          const sel = rc.id === rCase.id;
          return (
            <button
              key={rc.id}
              type="button"
              onClick={() => {
                ctx.playUiClick();
                setSelectedId(rc.id);
              }}
              className="w-full border p-2 text-left"
              style={{
                borderColor: sel ? theme.accentHex : theme.borderHex,
                backgroundColor: sel ? theme.accentSoft : 'rgba(0,0,0,0.2)',
              }}
            >
              <div className="flex justify-between font-mono text-[10px]">
                <span style={{ color: theme.accentHex }}>{rc.sector}</span>
                {done ? <Check className="h-3 w-3 text-[#8ad9a7]" /> : <span style={{ color: theme.textMuted }}>{rc.mode.toUpperCase()}</span>}
              </div>
              <strong className="mt-0.5 block text-xs leading-tight" style={{ color: theme.textPrimary }}>{rc.title}</strong>
            </button>
          );
        })}
      </aside>

      <div className="min-h-0 overflow-y-auto p-4 space-y-3 cockpit-scroll">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="font-mono text-[10px]" style={{ color: theme.accentHex }}>
              {rCase.sector} · TARGET: /RECOVERED/{rCase.outputFilename}
            </span>
            <h3 className="text-sm font-semibold" style={{ color: theme.textPrimary }}>{rCase.title}</h3>
            <p className="text-xs" style={{ color: theme.textMuted }}>{rCase.description}</p>
          </div>
          <SignalOsStatusTag label={solved ? 'RESTORED' : 'CORRUPTED'} tone={solved ? 'ok' : 'danger'} />
        </div>

        {solved ? (
          <div className="space-y-3 border border-[#5aa878]/65 bg-[#0c2015] p-4 text-xs">
            <p className="text-[#b8f0cd]">✓ {rCase.rewardSummary}</p>
            <button
              type="button"
              onClick={() => ctx.onOpenApp('files')}
              className="border border-[#5aa878] px-3 py-1.5 font-mono text-[10px] text-[#d6f9e4]"
            >
              Open /SIGNAL_OS/RECOVERED in File Explorer →
            </button>
          </div>
        ) : (
          <>
            {rCase.mode === 'reorder' && rCase.fragments && (
              <div className="space-y-2">
                {order.map((fid, idx) => {
                  const frag = rCase.fragments!.find((x) => x.id === fid)!;
                  return (
                    <div key={fid} className="flex items-center gap-2 border bg-black/35 p-2.5 text-xs" style={{ borderColor: theme.borderHex }}>
                      <span className="font-mono text-[10px] opacity-60">0{idx + 1}</span>
                      <span className="flex-1 font-mono text-[11px]" style={{ color: theme.textPrimary }}>{frag.text}</span>
                      <div className="flex gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => {
                            const next = [...order];
                            [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                            setOrder(next);
                          }}
                          className="border p-1 disabled:opacity-30"
                          style={{ borderColor: theme.borderHex }}
                          aria-label="Move line up"
                        >
                          <ArrowUp className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === order.length - 1}
                          onClick={() => {
                            const next = [...order];
                            [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                            setOrder(next);
                          }}
                          className="border p-1 disabled:opacity-30"
                          style={{ borderColor: theme.borderHex }}
                          aria-label="Move line down"
                        >
                          <ArrowDown className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {rCase.mode === 'filter' && rCase.filterItems && (
              <div className="space-y-2">
                {rCase.filterItems.map((it) => {
                  const on = checkedIds.includes(it.id);
                  return (
                    <button
                      key={it.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() =>
                        setCheckedIds((p) => (on ? p.filter((x) => x !== it.id) : [...p, it.id]))
                      }
                      className="flex w-full items-start gap-2.5 border p-2.5 text-left font-mono text-[11px]"
                      style={{
                        borderColor: on ? theme.accentHex : theme.borderHex,
                        backgroundColor: on ? theme.accentSoft : 'rgba(0,0,0,0.3)',
                        color: theme.textPrimary,
                      }}
                    >
                      <span className="mt-0.5 inline-block h-3.5 w-3.5 shrink-0 border text-center leading-3 text-[10px]" style={{ borderColor: theme.accentHex }}>
                        {on ? '✓' : ''}
                      </span>
                      <span>{it.text}</span>
                    </button>
                  );
                })}
              </div>
            )}

            {rCase.mode === 'timestamps' && rCase.timestampRows && (
              <div className="space-y-2">
                {rCase.timestampRows.map((row) => (
                  <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border bg-black/35 p-2.5 text-xs" style={{ borderColor: theme.borderHex }}>
                    <span className="flex-1" style={{ color: theme.textPrimary }}>{row.text}</span>
                    <select
                      value={tsAnswers[row.id] ?? ''}
                      onChange={(e) => setTsAnswers((p) => ({ ...p, [row.id]: e.target.value }))}
                      className="border bg-black/60 px-2.5 py-1 font-mono text-xs"
                      style={{ borderColor: theme.borderHex, color: theme.accentHex }}
                    >
                      <option value="">Select Year…</option>
                      {row.options.map((opt) => (
                        <option key={opt} value={opt}>{opt}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}

            {rCase.mode === 'tiles' && rCase.tileImage && (
              <div className="space-y-2">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span style={{ color: theme.textMuted }}>
                    {pickedTile !== null ? `Selected slot ${pickedTile + 1} — click another slot to swap` : 'Click any two tiles to swap positions'}
                  </span>
                  <button type="button" onClick={() => setShowTileNums((v) => !v)} className="border px-2 py-0.5" style={{ borderColor: theme.borderHex }}>
                    {showTileNums ? 'Hide Index' : 'Show Index'}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1 border bg-black p-1" style={{ borderColor: theme.borderHex }}>
                  {tiles.map((tileIdx, slotIdx) => {
                    const col = tileIdx % 3;
                    const row = Math.floor(tileIdx / 3);
                    const picked = pickedTile === slotIdx;
                    const aligned = tileIdx === slotIdx;
                    return (
                      <button
                        key={slotIdx}
                        type="button"
                        onClick={() => {
                          ctx.playUiClick();
                          if (pickedTile === null) {
                            setPickedTile(slotIdx);
                          } else if (pickedTile === slotIdx) {
                            setPickedTile(null);
                          } else {
                            const next = [...tiles];
                            [next[pickedTile], next[slotIdx]] = [next[slotIdx], next[pickedTile]];
                            setTiles(next);
                            setPickedTile(null);
                          }
                        }}
                        className="relative h-24 w-full overflow-hidden border-2 transition-opacity"
                        style={{
                          borderColor: picked ? '#ffffff' : aligned ? '#5aa878' : theme.borderHex,
                          backgroundImage: `url(${rCase.tileImage})`,
                          backgroundSize: '300% 200%',
                          backgroundPosition: `${col * 50}% ${row * 100}%`,
                        }}
                        aria-label={`Tile ${tileIdx + 1} in slot ${slotIdx + 1}`}
                      >
                        {showTileNums && (
                          <span className="absolute top-1 left-1 bg-black/80 px-1.5 py-0.5 font-mono text-[10px]" style={{ color: aligned ? '#9be0b5' : theme.accentHex }}>
                            #{tileIdx + 1}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {feedback && (
              <p className="font-mono text-[11px] text-[#f29688]">{feedback}</p>
            )}

            {hintTier > 0 && (
              <div className="border p-2.5 font-mono text-[11px] space-y-1" style={{ borderColor: theme.secondaryHex, backgroundColor: 'rgba(107,194,190,0.08)', color: theme.secondaryHex }}>
                <p>HINT 1: {rCase.hints[0]}</p>
                {hintTier >= 2 && <p>HINT 2: {rCase.hints[1]}</p>}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={verifyCurrent}
                className="border px-4 py-1.5 font-mono text-xs font-semibold"
                style={{ borderColor: theme.accentHex, backgroundColor: theme.accentSoft, color: theme.accentHex }}
              >
                Reconstruct Sector
              </button>
              <button
                type="button"
                onClick={() => setHintTier((t) => Math.min(2, t + 1))}
                className="inline-flex items-center gap-1 border px-3 py-1.5 font-mono text-[10px]"
                style={{ borderColor: theme.borderHex, color: theme.textMuted }}
              >
                <HelpCircle className="h-3 w-3" />
                Hint ({hintTier}/2)
              </button>
              <button
                type="button"
                onClick={() => {
                  if (rCase.fragments) setOrder(rCase.fragments.map((f) => f.id));
                  if (rCase.filterItems) setCheckedIds([]);
                  if (rCase.timestampRows) setTsAnswers({});
                  if (rCase.tileStartOrder) setTiles([...rCase.tileStartOrder]);
                  setFeedback(null);
                }}
                className="inline-flex items-center gap-1 border px-3 py-1.5 font-mono text-[10px]"
                style={{ borderColor: theme.borderHex, color: theme.textMuted }}
              >
                <RotateCcw className="h-3 w-3" />
                Reset
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
