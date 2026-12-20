import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FastForward,
  Gauge,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  Volume2,
} from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import { formatTimeMMSS } from '../../state/gameReducer';
import {
  CASSETTE_REVERSE_SECRETS,
  type CassetteReverseSecret,
  type PersonalTapeItem,
} from '../../data/immersiveSystems';
import type { CassetteTape } from '../../types/game';
import { CassetteTapeVisualizer } from '../visuals/SignalVisualizers';

export interface CassetteArchiveItem {
  episodeCode: string;
  tape: CassetteTape;
}

export interface CassettePlaybackInfo {
  id: string;
  title: string;
  label: string;
  playing: boolean;
  reverse: boolean;
  slow: boolean;
}

export interface CassetteDeckProps {
  tape?: CassetteTape;
  availableTapes?: CassetteArchiveItem[];
  personalTapes?: PersonalTapeItem[];
  playedIds?: string[];
  reversedIds?: string[];
  voiceEnabled?: boolean;
  onToggleVoice?: (enabled: boolean) => void;
  onDiscoverReverseSecret?: (secret: CassetteReverseSecret) => void;
  onPlaybackChange?: (info: CassettePlaybackInfo | null) => void;
  onOpenTerminal?: () => void;
  onClose: () => void;
  onComplete: (tapeId: string) => void;
}

export function CassettePlayerDeck({
  tape,
  availableTapes = [],
  personalTapes = [],
  playedIds = [],
  reversedIds = [],
  voiceEnabled = false,
  onToggleVoice,
  onDiscoverReverseSecret,
  onPlaybackChange,
  onOpenTerminal,
  onClose,
  onComplete,
}: CassetteDeckProps) {
  const [selectedTapeId, setSelectedTapeId] = useState<string>(
    tape?.id ??
      availableTapes[availableTapes.length - 1]?.tape.id ??
      personalTapes[0]?.tape.id ??
      ''
  );
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [reverseMode, setReverseMode] = useState(false);
  const [slowMode, setSlowMode] = useState(false);
  const [localVoice, setLocalVoice] = useState(voiceEnabled);

  const completedRef = useRef<string | null>(null);
  const lastSpokenIdxRef = useRef<number>(-1);
  const secretTriggeredRef = useRef<Set<string>>(new Set());
  const playingRef = useRef(false);
  const explicitStopOnUnmountRef = useRef(false);
  const onPlaybackChangeRef = useRef(onPlaybackChange);
  onPlaybackChangeRef.current = onPlaybackChange;
  const onDiscoverReverseSecretRef = useRef(onDiscoverReverseSecret);
  onDiscoverReverseSecretRef.current = onDiscoverReverseSecret;
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const voiceActive = onToggleVoice ? voiceEnabled : localVoice;

  const stopSpeech = () => {
    if (canSpeak) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore browser restrictions
      }
    }
    lastSpokenIdxRef.current = -1;
  };

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    setPlaying(false);
    setElapsed(0);
    setReverseMode(false);
    setSlowMode(false);
    completedRef.current = null;
    soundEngine.setCassetteMode(false, false);
    soundEngine.setCassetteHiss(false);
    stopSpeech();
    if (tape?.id) {
      setSelectedTapeId(tape.id);
    } else if (
      availableTapes.length > 0 &&
      !availableTapes.some((a) => a.tape.id === selectedTapeId) &&
      !personalTapes.some((p) => p.tape.id === selectedTapeId)
    ) {
      setSelectedTapeId(availableTapes[availableTapes.length - 1].tape.id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tape?.id]);

  const activeTape = useMemo(() => {
    if (tape && tape.id === selectedTapeId) return tape;
    const fromArchive = availableTapes.find((a) => a.tape.id === selectedTapeId)?.tape;
    if (fromArchive) return fromArchive;
    const fromPersonal = personalTapes.find((p) => p.tape.id === selectedTapeId)?.tape;
    if (fromPersonal) return fromPersonal;
    return tape ?? availableTapes[availableTapes.length - 1]?.tape ?? personalTapes[0]?.tape;
  }, [tape, availableTapes, personalTapes, selectedTapeId]);

  // Sync audio playback mode (REV / 0.5x)
  useEffect(() => {
    soundEngine.setCassetteMode(reverseMode, slowMode);
  }, [reverseMode, slowMode]);

  // Keep parent background mini-player synchronized
  useEffect(() => {
    if (!onPlaybackChangeRef.current || !activeTape) return;
    if (playing) {
      onPlaybackChangeRef.current({
        id: activeTape.id,
        title: activeTape.title,
        label: activeTape.label,
        playing: true,
        reverse: reverseMode,
        slow: slowMode,
      });
    }
  }, [playing, activeTape, reverseMode, slowMode]);

  // On unmount: if user navigated away while playing, hand off soft tape hiss to App mini-bar;
  // if user explicitly clicked Close or paused, stop hiss cleanly.
  useEffect(() => {
    return () => {
      stopSpeech();
      if (explicitStopOnUnmountRef.current || !playingRef.current || !onPlaybackChange) {
        soundEngine.setCassetteMode(false, false);
        soundEngine.setCassetteHiss(false);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!playing || !activeTape) return;
    const stepMs = slowMode ? 1200 : voiceActive ? 1150 : 650;
    const id = window.setInterval(() => {
      setElapsed((prev) => Math.min(activeTape.durationSec, prev + 1));
    }, stepMs);
    return () => window.clearInterval(id);
  }, [playing, activeTape, voiceActive, slowMode]);

  // Hidden back-masked / half-speed sub-track detection
  const tapeSecret = activeTape ? CASSETTE_REVERSE_SECRETS[activeTape.id] : undefined;
  const secretModeMatches = useMemo(() => {
    if (!tapeSecret) return false;
    if (tapeSecret.requiresMode === 'reverse') return reverseMode;
    if (tapeSecret.requiresMode === 'slow') return slowMode;
    return reverseMode || slowMode;
  }, [tapeSecret, reverseMode, slowMode]);

  const secretAlreadyLogged = !!(activeTape && reversedIds.includes(activeTape.id));
  const showSecretCard = !!(
    tapeSecret &&
    (secretAlreadyLogged || (secretModeMatches && (playing || elapsed > 0)))
  );

  useEffect(() => {
    if (!tapeSecret || !secretModeMatches || (!playing && elapsed === 0)) return;
    const alreadySeen =
      reversedIds.includes(tapeSecret.tapeId) ||
      secretTriggeredRef.current.has(tapeSecret.tapeId);
    if (!alreadySeen) {
      secretTriggeredRef.current.add(tapeSecret.tapeId);
      soundEngine.playReverseSwell();
      onDiscoverReverseSecretRef.current?.(tapeSecret);
    }
  }, [tapeSecret, secretModeMatches, playing, elapsed, reversedIds]);

  // Synchronized optional radio-style TTS readout per transcript line
  const activeLineIdx = activeTape
    ? Math.min(
        activeTape.transcript.length - 1,
        Math.max(
          0,
          Math.floor(
            (elapsed / Math.max(1, activeTape.durationSec)) * activeTape.transcript.length
          )
        )
      )
    : 0;

  useEffect(() => {
    if (!playing || !voiceActive || !canSpeak || !activeTape || reverseMode) {
      if (!playing || !voiceActive || reverseMode) stopSpeech();
      return;
    }
    if (lastSpokenIdxRef.current === activeLineIdx) return;
    lastSpokenIdxRef.current = activeLineIdx;
    const rawLine = activeTape.transcript[activeLineIdx] ?? '';
    const cleanText = rawLine
      .replace(/^\[\d{2}:\d{2}\]\s*/, '')
      .replace(/^\[(.*?)\]$/, '$1')
      .trim();
    if (!cleanText) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(cleanText);
      utter.rate = slowMode ? 0.66 : 0.94;
      utter.pitch = slowMode ? 0.72 : 0.84;
      utter.volume = 0.78;
      soundEngine.playStaticBurst(0.035);
      window.speechSynthesis.speak(utter);
    } catch {
      // ignore speech synthesis restrictions
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, voiceActive, activeLineIdx, activeTape?.id, reverseMode, slowMode]);

  useEffect(() => {
    if (!activeTape || !playing) return;
    if (elapsed >= activeTape.durationSec) {
      setPlaying(false);
      soundEngine.playCassetteClick(false);
      onPlaybackChangeRef.current?.(null);
      if (completedRef.current !== activeTape.id) {
        completedRef.current = activeTape.id;
        onCompleteRef.current(activeTape.id);
      }
    }
  }, [elapsed, playing, activeTape]);

  const switchTape = (nextId: string) => {
    if (nextId === activeTape?.id) return;
    setPlaying(false);
    setElapsed(0);
    completedRef.current = null;
    soundEngine.setCassetteHiss(false);
    onPlaybackChange?.(null);
    stopSpeech();
    soundEngine.playClick();
    setSelectedTapeId(nextId);
  };

  const handleExplicitClose = () => {
    explicitStopOnUnmountRef.current = true;
    setPlaying(false);
    soundEngine.setCassetteMode(false, false);
    soundEngine.setCassetteHiss(false);
    onPlaybackChange?.(null);
    stopSpeech();
    onClose();
  };

  const handleMinimizeToBar = () => {
    if (!activeTape) return;
    explicitStopOnUnmountRef.current = false;
    onPlaybackChange?.({
      id: activeTape.id,
      title: activeTape.title,
      label: activeTape.label,
      playing: true,
      reverse: reverseMode,
      slow: slowMode,
    });
    soundEngine.playClick();
    onClose();
  };

  if (!activeTape) {
    return (
      <div className="border border-[#253040] bg-[#0c1118] p-4 rounded-sm">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-mono text-[11px] tracking-widest text-[#939fae]">
              PORTABLE CASSETTE PLAYER
            </p>
            <strong className="text-sm text-[#e6eaef]">No cassette collected yet</strong>
          </div>
          <button
            type="button"
            onClick={handleExplicitClose}
            className="border border-[#253040] px-3 py-1 text-xs text-[#939fae] hover:text-[#e6eaef]"
          >
            Close
          </button>
        </div>
        <p className="mt-2 text-xs text-[#667282]">
          Magnetic recordings discovered across episodes will archive here for replay anytime.
        </p>
      </div>
    );
  }

  const pct = Math.min(100, Math.round((elapsed / activeTape.durationSec) * 100));
  const revealedLines = Math.max(
    1,
    Math.ceil(((elapsed + 0.5) / activeTape.durationSec) * activeTape.transcript.length)
  );
  const reelStyle = playing
    ? {
        animationDirection: reverseMode ? ('reverse' as const) : ('normal' as const),
        animationDuration: slowMode ? '4.8s' : undefined,
      }
    : undefined;

  return (
    <div className="min-w-0 max-w-full overflow-hidden border border-[#3a3022] bg-[#0e1116] p-3.5 rounded-sm space-y-3 sm:p-4">
      <div className="flex items-start justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-mono text-[10px] tracking-widest text-[#d99b43] sm:text-[11px]">
            PORTABLE CASSETTE PLAYER · {activeTape.label}
            {playedIds.includes(activeTape.id) && (
              <span className="ml-2 text-[#77c294]">✓ LOGGED</span>
            )}
            {secretAlreadyLogged && (
              <span className="ml-2 text-[#9ee0d8]">◇ B-SIDE DECODED</span>
            )}
          </p>
          <strong className="mt-0.5 block break-words text-base text-[#f0f4f8]">{activeTape.title}</strong>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {playing && onPlaybackChange && (
            <button
              type="button"
              onClick={handleMinimizeToBar}
              title="Keep playing in mini-player bar"
              className="inline-flex min-h-[38px] items-center gap-1 border border-[#3a3022] bg-[#16120b] px-2.5 py-1 font-mono text-[10px] text-[#eab867] hover:border-[#eab867] sm:min-h-0"
            >
              <Minimize2 className="h-3 w-3" />
              Mini
            </button>
          )}
          <button
            type="button"
            onClick={handleExplicitClose}
            className="min-h-[38px] border border-[#253040] px-3 py-1 text-xs text-[#939fae] hover:text-[#e6eaef] sm:min-h-0"
          >
            Close
          </button>
        </div>
      </div>

      {/* Episode Tape Archive */}
      {(availableTapes.length > 1 || (availableTapes.length > 0 && personalTapes.length > 0)) && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#1b222c] pt-2">
          <span className="mr-1 font-mono text-[10px] text-[#667282]">TAPE ARCHIVE:</span>
          {availableTapes.map((item) => {
            const isSel = item.tape.id === activeTape.id;
            const isHeard = playedIds.includes(item.tape.id);
            const hasSub = !!CASSETTE_REVERSE_SECRETS[item.tape.id];
            const subDone = reversedIds.includes(item.tape.id);
            return (
              <button
                key={item.tape.id}
                type="button"
                onClick={() => switchTape(item.tape.id)}
                className={`border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                  isSel
                    ? 'border-[#d99b43] bg-[#d99b43]/20 text-[#f7dfad]'
                    : 'border-[#222b38] bg-[#070a0f] text-[#939fae] hover:border-[#4b5c73] hover:text-[#e6eaef]'
                }`}
              >
                {item.episodeCode} · {item.tape.label}
                {isHeard ? ' ✓' : ''}
                {hasSub && subDone ? ' ◇' : ''}
              </button>
            );
          })}
        </div>
      )}

      {/* Personal "Missing 02:12" Memory Tapes */}
      {personalTapes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-y border-[#1b222c] py-2">
          <span className="mr-1 font-mono text-[10px] text-[#5ba4a4]">
            PERSONAL · MISSING 02:12:
          </span>
          {personalTapes.map((pt) => {
            const isSel = pt.tape.id === activeTape.id;
            const isHeard = playedIds.includes(pt.tape.id);
            return (
              <button
                key={pt.tape.id}
                type="button"
                onClick={() => switchTape(pt.tape.id)}
                className={`border px-2 py-0.5 font-mono text-[10px] transition-colors ${
                  isSel
                    ? 'border-[#5ba4a4] bg-[#5ba4a4]/20 text-[#c7ece8]'
                    : 'border-[#203036] bg-[#070d10] text-[#94b8bc] hover:border-[#5ba4a4] hover:text-[#e6eaef]'
                }`}
              >
                {pt.personName.split(' ')[0]}
                {isHeard ? ' ✓' : ''}
              </button>
            );
          })}
        </div>
      )}

      <div className="min-w-0 border border-[#1f2733] bg-[#07090d] p-2.5 space-y-3 sm:p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs text-[#939fae] tabular-nums">
          <span
            className={
              playing
                ? reverseMode
                  ? 'text-[#9ee0d8]'
                  : 'text-[#eab867]'
                : ''
            }
          >
            {playing
              ? `PLAYING${reverseMode ? ' · REV BACK-MASK' : ''}${slowMode ? ' · 0.5× HALF-SPEED' : ' · TAPE HISS'}`
              : elapsed >= activeTape.durationSec
              ? 'END OF SIDE'
              : reverseMode || slowMode
              ? `READY · ${reverseMode ? 'REV' : ''}${reverseMode && slowMode ? ' + ' : ''}${slowMode ? '0.5×' : ''}`
              : 'STOPPED'}
          </span>
          <span>
            {formatTimeMMSS(elapsed)} / {formatTimeMMSS(activeTape.durationSec)}
          </span>
        </div>

        <div className="flex min-w-0 items-center justify-between gap-2.5 sm:gap-3 sm:px-1">
          <div
            style={reelStyle}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
              reverseMode ? 'border-[#5ba4a4]' : 'border-[#3a4658]'
            } ${playing ? 'reel-spin' : ''}`}
          >
            <span
              className={`h-2.5 w-2.5 border ${
                reverseMode ? 'border-[#5ba4a4]' : 'border-[#d99b43]'
              }`}
            />
          </div>
          <CassetteTapeVisualizer
            playing={playing}
            progress01={
              activeTape.durationSec > 0
                ? Math.min(1, elapsed / activeTape.durationSec)
                : 0
            }
          />
          <div
            style={reelStyle}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${
              reverseMode ? 'border-[#5ba4a4]' : 'border-[#3a4658]'
            } ${playing ? 'reel-spin' : ''}`}
          >
            <span
              className={`h-2.5 w-2.5 border ${
                reverseMode ? 'border-[#5ba4a4]' : 'border-[#d99b43]'
              }`}
            />
          </div>
        </div>

        <div className="h-1.5 w-full bg-[#151c26]">
          <div
            className={`h-full transition-all duration-300 ${
              reverseMode ? 'bg-[#5ba4a4]' : 'bg-[#d99b43]'
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Tactile Transport Row: Play, Rewind, REV, 0.5x, Radio Voice */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            if (elapsed >= activeTape.durationSec) {
              setElapsed(0);
              completedRef.current = null;
            }
            const next = !playing;
            setPlaying(next);
            if (!next) {
              stopSpeech();
              onPlaybackChange?.(null);
            }
            soundEngine.setCassetteMode(reverseMode, slowMode);
            soundEngine.playCassetteClick(next);
          }}
          className="inline-flex items-center gap-1.5 border border-[#d99b43] bg-[#d99b43]/15 px-4 py-1.5 text-xs font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
        >
          {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          onClick={() => {
            setPlaying(false);
            setElapsed(0);
            completedRef.current = null;
            soundEngine.setCassetteHiss(false);
            onPlaybackChange?.(null);
            stopSpeech();
            soundEngine.playStaticBurst(0.08, 'Cassette tape rewinds to start');
          }}
          className="inline-flex items-center gap-1.5 border border-[#253040] bg-[#131922] px-3.5 py-1.5 text-xs text-[#cbd5e1] hover:border-[#4b5c73]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Rewind
        </button>
        <button
          type="button"
          aria-pressed={reverseMode}
          onClick={() => {
            soundEngine.playClick();
            setReverseMode((v) => !v);
          }}
          title="Flip magnetic head to check for back-masked reverse audio"
          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
            reverseMode
              ? 'border-[#5ba4a4] bg-[#0e2428] text-[#9ee0d8]'
              : 'border-[#253040] bg-[#0a0f16] text-[#cbd5e1] hover:border-[#5ba4a4]'
          }`}
        >
          <FastForward className="h-3.5 w-3.5 rotate-180" />
          REV
        </button>
        <button
          type="button"
          aria-pressed={slowMode}
          onClick={() => {
            soundEngine.playClick();
            setSlowMode((v) => !v);
          }}
          title="Drop capstan motor to half-speed (0.5×) to isolate buried carriers"
          className={`inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[11px] font-semibold transition-colors ${
            slowMode
              ? 'border-[#eab867] bg-[#1e170b] text-[#f7dfad]'
              : 'border-[#253040] bg-[#0a0f16] text-[#cbd5e1] hover:border-[#eab867]'
          }`}
        >
          <Gauge className="h-3.5 w-3.5" />
          0.5×
        </button>
        {canSpeak && (
          <button
            type="button"
            onClick={() => {
              const next = !voiceActive;
              if (onToggleVoice) onToggleVoice(next);
              else setLocalVoice(next);
              if (!next) stopSpeech();
            }}
            aria-pressed={voiceActive}
            className={`ml-auto inline-flex items-center gap-1.5 border px-3 py-1.5 font-mono text-[10px] transition-colors ${
              voiceActive
                ? 'border-[#5ba4a4] bg-[#0d1f23] text-[#9ee0d8]'
                : 'border-[#253040] bg-[#0a0f16] text-[#939fae] hover:border-[#5ba4a4]'
            }`}
            title="Toggle optional synthesized radio voice readout for cassette transcript"
          >
            <Volume2 className="h-3.5 w-3.5" />
            Radio Voice: {voiceActive ? 'ON' : 'OFF'}
          </button>
        )}
      </div>

      {/* Interactive discovery cue for tapes with hidden REV / 0.5x sub-tracks */}
      {tapeSecret && !showSecretCard && (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#2b4d52] bg-[#081216] px-3 py-2 text-[11px]">
          <p className="font-mono text-[10px] leading-snug text-[#9bc8cc]">
            Sub-track bleed detected — play this tape with{' '}
            <strong className="text-[#e6f4f3]">
              {tapeSecret.requiresMode === 'reverse'
                ? 'REV'
                : tapeSecret.requiresMode === 'slow'
                ? '0.5×'
                : 'REV or 0.5×'}
            </strong>{' '}
            to isolate hidden audio.
          </p>
          <button
            type="button"
            onClick={() => {
              const useRev =
                tapeSecret.requiresMode === 'reverse' || tapeSecret.requiresMode === 'either'
                  ? true
                  : reverseMode;
              const useSlow =
                tapeSecret.requiresMode === 'slow' ? true : slowMode;
              setReverseMode(useRev);
              setSlowMode(useSlow);
              if (elapsed >= activeTape.durationSec) {
                setElapsed(0);
                completedRef.current = null;
              }
              setPlaying(true);
              soundEngine.setCassetteMode(useRev, useSlow);
              soundEngine.playCassetteClick(true);
            }}
            className="shrink-0 border border-[#5ba4a4] bg-[#0e2428] px-2.5 py-1 font-mono text-[10px] font-semibold text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d] whitespace-nowrap"
          >
            {tapeSecret.requiresMode === 'slow' ? 'Engage 0.5× & Play' : 'Engage REV & Play'}
          </button>
        </div>
      )}

      {/* Revealed Back-Masked / Half-Speed Sub-Track Card */}
      {showSecretCard && tapeSecret && (
        <div className="border border-[#5ba4a4]/70 bg-[#09191d] p-3.5 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <span className="inline-flex items-center gap-1.5 font-semibold tracking-wider text-[#9ee0d8]">
              <Sparkles className="h-3.5 w-3.5 text-[#eab867]" />
              {tapeSecret.label}
            </span>
            <span className="text-[#77c294]">SUB-TRACK LOGGED</span>
          </div>
          <div className="space-y-1 font-mono text-xs text-[#e6f4f3]">
            {tapeSecret.revealedLines.map((rl, idx) => (
              <p key={idx} className="border-l border-[#5ba4a4]/50 pl-2.5 leading-relaxed">
                {rl}
              </p>
            ))}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1c353a] pt-2">
            <p className="text-xs italic text-[#b2d8d5]">{tapeSecret.insightNote}</p>
            {tapeSecret.terminalCmd && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onOpenTerminal?.();
                }}
                className="inline-flex items-center gap-1.5 border border-[#d99b43]/70 bg-[#1a140b] px-2.5 py-1 font-mono text-[10px] text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
              >
                <Terminal className="h-3 w-3" />
                SignalOS: {tapeSecret.terminalCmd}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="space-y-1 border-t border-[#1f2733] pt-3 font-mono text-xs">
        <div className="mb-1.5 flex items-center justify-between text-[10px] text-[#667282]">
          <span>SYNCHRONIZED TRANSCRIPT · CLICK ANY LINE TO SCRUB</span>
          <span>
            LINE {activeLineIdx + 1}/{activeTape.transcript.length}
          </span>
        </div>
        {activeTape.transcript.map((line, i) => {
          const isCurrent = i === activeLineIdx && (playing || elapsed > 0);
          const isRevealed = i < revealedLines || playedIds.includes(activeTape.id);
          const targetSec = Math.floor(
            (i / Math.max(1, activeTape.transcript.length)) * activeTape.durationSec
          );
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                setElapsed(targetSec);
                lastSpokenIdxRef.current = -1;
                soundEngine.playClick();
              }}
              className={`block w-full border-l-2 px-2.5 py-1 text-left transition-colors ${
                isCurrent
                  ? 'border-[#eab867] bg-[#19140c] text-[#f8e7c2]'
                  : isRevealed
                  ? 'border-[#253040] text-[#9aa6b4] hover:border-[#5ba4a4] hover:text-[#e6eaef]'
                  : 'border-[#161c26] text-[#465263] hover:border-[#2c3849] hover:text-[#7c8a9b]'
              }`}
            >
              {isRevealed ? line : '· · · [magnetic cue pending — play or click to scrub] · · ·'}
            </button>
          );
        })}
      </div>
    </div>
  );
}
