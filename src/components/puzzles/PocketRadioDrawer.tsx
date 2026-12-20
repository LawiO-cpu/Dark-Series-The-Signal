import { useEffect, useMemo, useRef, useState } from 'react';
import { Radio, Terminal, Volume2, VolumeX, Waves, X, ScanSearch, Check } from 'lucide-react';
import {
  LATE_NIGHT_TRANSMISSION,
  POCKET_RADIO_STATIONS,
  isLateNightSignalWindow,
  type RadioStationDef,
} from '../../data/immersiveSystems';
import type { YearKey } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';
import { OscilloscopeCanvas } from '../visuals/SignalVisualizers';
import { EvidenceThreeViewer } from '../exploration/EvidenceThreeViewer';

export interface PocketRadioDrawerProps {
  year: YearKey;
  paradox: number;
  tunedIds: string[];
  onLogStation: (station: RadioStationDef) => void;
  onFrequencyProbe?: (mhz: number) => void;
  onOpenTerminal?: () => void;
  onClose: () => void;
}

const MIN_FREQ = 86.0;
const MAX_FREQ = 90.0;
const LOCK_WINDOW = 0.06;

function roundFreq(v: number): number {
  return Math.round(Math.max(MIN_FREQ, Math.min(MAX_FREQ, v)) * 10) / 10;
}

export function PocketRadioDrawer({
  year,
  paradox,
  tunedIds,
  onLogStation,
  onFrequencyProbe,
  onOpenTerminal,
  onClose,
}: PocketRadioDrawerProps) {
  const [freq, setFreq] = useState<number>(86.6);
  const [monitorOn, setMonitorOn] = useState<boolean>(true);
  const [isMidnightSeam, setIsMidnightSeam] = useState<boolean>(() => isLateNightSignalWindow());
  const lastAutoLoggedRef = useRef<string | null>(null);
  const lastMorsePlayedRef = useRef<string | null>(null);
  const onFrequencyProbeRef = useRef(onFrequencyProbe);
  onFrequencyProbeRef.current = onFrequencyProbe;
  const onLogStationRef = useRef(onLogStation);
  onLogStationRef.current = onLogStation;

  useEffect(() => {
    onFrequencyProbeRef.current?.(freq);
  }, [freq]);

  useEffect(() => {
    const id = window.setInterval(() => setIsMidnightSeam(isLateNightSignalWindow()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const audibleStations = useMemo(
    () => POCKET_RADIO_STATIONS.filter((s) => !s.minParadox || paradox >= s.minParadox),
    [paradox]
  );

  const bleedStations = useMemo(
    () => POCKET_RADIO_STATIONS.filter((s) => !!s.minParadox),
    []
  );

  const bleedUnlocked = paradox >= 28;

  const { nearest, proximity, lockedStation } = useMemo(() => {
    let best: RadioStationDef | null = null;
    let minDist = Infinity;
    for (const st of audibleStations) {
      const d = Math.abs(freq - st.freq);
      if (d < minDist) {
        minDist = d;
        best = st;
      }
    }
    const prox = Math.max(0, Math.min(1, 1 - minDist / 0.45));
    const locked = best && minDist <= LOCK_WINDOW ? best : null;
    return { nearest: best, proximity: prox, lockedStation: locked };
  }, [freq, audibleStations]);

  // Keep continuous Web Audio static <-> carrier monitor synced while drawer is open
  useEffect(() => {
    if (!monitorOn) {
      soundEngine.setRadioMonitor(false);
      return;
    }
    soundEngine.setRadioMonitor(true, proximity, nearest?.carrierHz ?? 866);
  }, [monitorOn, proximity, nearest?.carrierHz]);

  // Guarantee radio monitor turns off cleanly on unmount
  useEffect(() => {
    return () => {
      soundEngine.setRadioMonitor(false);
    };
  }, []);

  // Auto-log station once when locked, and play a crisp Morse keying cue if present
  useEffect(() => {
    if (!lockedStation) {
      lastAutoLoggedRef.current = null;
      lastMorsePlayedRef.current = null;
      return;
    }
    if (
      !tunedIds.includes(lockedStation.id) &&
      lastAutoLoggedRef.current !== lockedStation.id
    ) {
      lastAutoLoggedRef.current = lockedStation.id;
      onLogStationRef.current(lockedStation);
    }
    if (lockedStation.morsePattern && lastMorsePlayedRef.current !== lockedStation.id) {
      lastMorsePlayedRef.current = lockedStation.id;
      soundEngine.playMorseBurst(lockedStation.morsePattern);
    }
  }, [lockedStation, tunedIds]);

  const handleClose = () => {
    soundEngine.setRadioMonitor(false);
    soundEngine.playClick();
    onClose();
  };

  const stepFreq = (delta: number) => {
    setFreq((prev) => roundFreq(prev + delta));
  };

  const handleScan = () => {
    const unlogged = audibleStations.filter((s) => !tunedIds.includes(s.id));
    const pool = unlogged.length > 0 ? unlogged : audibleStations;
    if (pool.length === 0) return;
    // Pick next station above current frequency, wrapping around
    const sorted = [...pool].sort((a, b) => a.freq - b.freq);
    const next = sorted.find((s) => s.freq > freq + 0.05) ?? sorted[0];
    soundEngine.playStaticBurst(0.11, `Scanning dead band → ${next.freq.toFixed(1)} FM`);
    setFreq(next.freq);
  };

  const loggedCount = tunedIds.filter((id) =>
    POCKET_RADIO_STATIONS.some((s) => s.id === id)
  ).length;
  const pct = ((freq - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * 100;
  const isBleedLocked = !!lockedStation?.minParadox;

  return (
    <section
      aria-label="Pocket FM Dead-Band Radio Tuner"
      className="border border-[#2e3a4b] bg-[#0a0f16] p-4 rounded-sm space-y-3.5 shadow-lg"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.18em] text-[#5ba4a4]">
            <Radio className="h-3.5 w-3.5 text-[#eab867]" />
            <span>POCKET DEAD-BAND RECEIVER · {year} ERA</span>
            <span className="text-[#667282]">·</span>
            <span className="text-[#cbd5e1] tabular-nums">
              {loggedCount} / {POCKET_RADIO_STATIONS.length} CHANNELS LOGGED
            </span>
          </p>
          <p className="mt-0.5 text-xs text-[#939fae]">
            Sweep 86.0–90.0 FM below the commercial band to intercept stray Blackwood broadcasts &amp; SignalOS keys.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={monitorOn}
            onClick={() => {
              soundEngine.playClick();
              setMonitorOn((v) => !v);
            }}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] transition-colors ${
              monitorOn
                ? 'border-[#5ba4a4] bg-[#0d1f23] text-[#9ee0d8]'
                : 'border-[#253040] bg-[#070a0f] text-[#939fae] hover:text-[#e6eaef]'
            }`}
          >
            {monitorOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            {monitorOn ? 'Audio: ON' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close Pocket Radio"
            className="inline-flex items-center gap-1 border border-[#253040] px-2.5 py-1 text-xs text-[#939fae] hover:border-[#d99b43] hover:text-[#e6eaef]"
          >
            <X className="h-3.5 w-3.5" />
            Close
          </button>
        </div>
      </div>

      {/* Rare zero-UI real-clock 02:12 AM local time bleed */}
      {isMidnightSeam && (
        <div className="border border-[#c75a4a]/65 bg-[#190a09] px-3 py-2 font-mono text-[11px] space-y-0.5">
          <span className="block text-[10px] tracking-widest text-[#f09d90]">
            ◈ {LATE_NIGHT_TRANSMISSION.code} · {LATE_NIGHT_TRANSMISSION.title.toUpperCase()}
          </span>
          <p className="font-sans text-xs italic text-[#f5ddd9]">{LATE_NIGHT_TRANSMISSION.body}</p>
        </div>
      )}

      {/* Live interactive 3D receiver chassis + frequency readout + oscilloscope */}
      <div className="grid gap-3 border border-[#1f2937] bg-[#06090e] p-3 sm:grid-cols-[164px_1fr] sm:items-center">
        <div className="space-y-2">
          <div className="h-28 w-full overflow-hidden border border-[#1b2430] bg-[#05080d]">
            <EvidenceThreeViewer
              kind="radio"
              year={year}
              freq={freq}
              proximity={proximity}
              locked={Boolean(lockedStation)}
              bleed={isBleedLocked}
              onFreqDragDelta={(d) => stepFreq(d)}
            />
          </div>
          <div className="font-mono tabular-nums">
            <span className="block text-[10px] tracking-widest text-[#667282]">
              {lockedStation
                ? isBleedLocked
                  ? 'PARADOX BLEED LOCK'
                  : 'CARRIER LOCKED'
                : proximity > 0.55
                ? 'WEAK CARRIER...'
                : 'STATIC FLOOR'}
            </span>
            <strong
              className={`text-2xl font-semibold tracking-tight ${
                lockedStation
                  ? isBleedLocked
                    ? 'text-[#e07b6b]'
                    : 'text-[#eab867]'
                  : proximity > 0.55
                  ? 'text-[#9ee0d8]'
                  : 'text-[#cbd5e1]'
              }`}
            >
              {freq.toFixed(1)}
              <span className="ml-1 text-xs font-normal text-[#7c8a9b]">FM</span>
            </strong>
            <div className="mt-1 h-1 w-full bg-[#151c26]">
              <div
                className={`h-full transition-all duration-150 ${
                  isBleedLocked ? 'bg-[#c75a4a]' : lockedStation ? 'bg-[#77c294]' : 'bg-[#d99b43]'
                }`}
                style={{ width: `${Math.round(proximity * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="min-w-0 space-y-2">
          <OscilloscopeCanvas
            heightClass="h-11"
            grid={false}
            color={isBleedLocked ? '#e07b6b' : lockedStation ? '#77c294' : '#d99b43'}
            secondaryColor={lockedStation ? '#eab867' : '#5ba4a4'}
            frequency={lockedStation ? 2.8 : 1.4 + proximity * 2.2}
            amplitude={lockedStation ? 0.62 : 0.22 + proximity * 0.35}
            noise={lockedStation ? 0.05 : Math.max(0.12, 0.72 - proximity * 0.58)}
            speed={lockedStation ? 1.8 : 2.6}
          />

          {/* Analog dial tick ruler */}
          <div className="relative h-6 border-y border-[#1b2430] bg-[#080c12]">
            {/* Major frequency labels */}
            {[86, 87, 88, 89, 90].map((mark) => {
              const mp = ((mark - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * 100;
              return (
                <div
                  key={mark}
                  className="pointer-events-none absolute top-0 bottom-0 flex flex-col justify-between"
                  style={{ left: `${mp}%` }}
                >
                  <span className="h-1.5 w-px bg-[#475569]" />
                  <span className="-translate-x-1/2 font-mono text-[10px] leading-none text-[#64748b] tabular-nums">
                    {mark}
                  </span>
                </div>
              );
            })}

            {/* Station notches */}
            {POCKET_RADIO_STATIONS.map((st) => {
              const sp = ((st.freq - MIN_FREQ) / (MAX_FREQ - MIN_FREQ)) * 100;
              const logged = tunedIds.includes(st.id);
              const isBleed = !!st.minParadox;
              const lockedOut = isBleed && !bleedUnlocked;
              return (
                <span
                  key={st.id}
                  title={
                    lockedOut
                      ? 'Bleed-through locked (Paradox ≥ 28)'
                      : logged
                      ? `${st.freq.toFixed(1)} FM · ${st.title}`
                      : 'Uncharted carrier ripple'
                  }
                  style={{ left: `${sp}%` }}
                  className={`pointer-events-none absolute top-0.5 -translate-x-1/2 rounded-full ${
                    lockedOut
                      ? 'h-1.5 w-1.5 border border-[#c75a4a]/45 opacity-45'
                      : isBleed
                      ? 'h-2 w-2 bg-[#e07b6b] animate-pulse'
                      : logged
                      ? 'h-2 w-2 bg-[#77c294]'
                      : st.era === year
                      ? 'h-1.5 w-1.5 bg-[#eab867]/60'
                      : 'h-1 w-1 bg-[#5ba4a4]/35'
                  }`}
                />
              );
            })}

            {/* Active amber tuning needle */}
            <span
              aria-hidden="true"
              style={{ left: `${pct}%` }}
              className="pointer-events-none absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-[#eab867] shadow-[0_0_8px_rgba(234,184,103,0.9)] transition-all duration-75"
            />
          </div>
        </div>
      </div>

      {/* Tuning slider & tactile controls */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => stepFreq(-0.1)}
          aria-label="Tune down 0.1 MHz"
          className="border border-[#253040] bg-[#111722] px-2.5 py-1.5 font-mono text-xs text-[#e6eaef] hover:border-[#d99b43]"
        >
          −0.1
        </button>
        <input
          type="range"
          min={MIN_FREQ}
          max={MAX_FREQ}
          step={0.1}
          value={freq}
          aria-label="FM frequency tuner (86.0 to 90.0 MHz)"
          onChange={(e) => setFreq(roundFreq(Number(e.target.value)))}
          className="min-w-[110px] flex-1 cursor-pointer accent-[#d99b43] sm:min-w-[160px]"
        />
        <button
          type="button"
          onClick={() => stepFreq(0.1)}
          aria-label="Tune up 0.1 MHz"
          className="border border-[#253040] bg-[#111722] px-2.5 py-1.5 font-mono text-xs text-[#e6eaef] hover:border-[#d99b43]"
        >
          +0.1
        </button>
        <button
          type="button"
          onClick={handleScan}
          className="inline-flex items-center gap-1.5 border border-[#d99b43]/80 bg-[#d99b43]/15 px-3 py-1.5 font-mono text-[11px] font-semibold text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
        >
          <ScanSearch className="h-3.5 w-3.5" />
          Scan
        </button>
      </div>

      {/* Locked Station Transcript Card OR Static State */}
      {lockedStation ? (
        <article
          className={`border p-3.5 space-y-2 ${
            isBleedLocked
              ? 'border-[#7c352c] bg-[#160b0a]'
              : 'border-[#3a4d42] bg-[#0b1511]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`border px-1.5 py-0.5 font-semibold tracking-wider ${
                  isBleedLocked
                    ? 'border-[#c75a4a]/60 bg-[#2a1210] text-[#f0a297]'
                    : 'border-[#5ba4a4]/60 bg-[#0d1f22] text-[#9ee0d8]'
                }`}
              >
                {lockedStation.freq.toFixed(1)} FM · {lockedStation.tag}
              </span>
              <span className="text-[#939fae]">
                ERA: {lockedStation.era === 'ALL' ? 'CROSS-ERA' : lockedStation.era}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[#77c294]">
              <Check className="h-3 w-3" /> LOGGED
            </span>
          </div>
          <strong className="block text-sm text-[#f0f4f8]">{lockedStation.title}</strong>
          <p className="font-mono text-xs leading-relaxed text-[#e6eaef]">
            {lockedStation.transcript}
          </p>
          <p className="text-xs text-[#9fb0c2]">{lockedStation.subNote}</p>
          {(lockedStation.morsePattern || lockedStation.terminalCmd) && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {lockedStation.morsePattern && (
                <button
                  type="button"
                  onClick={() => soundEngine.playMorseBurst(lockedStation.morsePattern)}
                  className="inline-flex items-center gap-1.5 border border-[#5ba4a4]/70 bg-[#0c1c20] px-2.5 py-1 font-mono text-[10px] text-[#9ee0d8] hover:bg-[#5ba4a4] hover:text-[#07090d]"
                >
                  <Waves className="h-3 w-3" />
                  Replay Morse ({lockedStation.morsePattern})
                </button>
              )}
              {lockedStation.terminalCmd && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playClick();
                    onOpenTerminal?.();
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#d99b43]/70 bg-[#1a140b] px-2.5 py-1 font-mono text-[10px] text-[#f7dfad] hover:bg-[#d99b43] hover:text-[#07090d]"
                >
                  <Terminal className="h-3 w-3" />
                  SignalOS key: {lockedStation.terminalCmd}
                </button>
              )}
            </div>
          )}
        </article>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border border-dashed border-[#222c3a] bg-[#070a0f] px-3.5 py-2.5 font-mono text-[11px] text-[#7c8a9b]">
          <span>
            {proximity > 0.65
              ? 'Carrier hum thickening — nudge the dial by 0.1 MHz to isolate the voice.'
              : 'Open static. Sweep the dial or press Scan to search for stray transmissions.'}
          </span>
          {!bleedUnlocked && bleedStations.length > 0 && (
            <span className="text-[10px] text-[#c7867c]">
              {bleedStations.length} bleed-through channel(s) require Paradox ≥ 28
            </span>
          )}
        </div>
      )}

      {/* Logged quick-preset strip */}
      {tunedIds.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#1b222c] pt-2.5">
          <span className="mr-1 font-mono text-[10px] text-[#667282]">PRESETS:</span>
          {POCKET_RADIO_STATIONS.filter((s) => tunedIds.includes(s.id)).map((st) => {
            const active = Math.abs(freq - st.freq) <= LOCK_WINDOW;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  setFreq(st.freq);
                }}
                className={`border px-2 py-0.5 font-mono text-[10px] tabular-nums transition-colors ${
                  active
                    ? 'border-[#eab867] bg-[#eab867]/20 text-[#f7dfad]'
                    : st.minParadox
                    ? 'border-[#5a2b25] bg-[#140b0a] text-[#e07b6b] hover:border-[#c75a4a]'
                    : 'border-[#243040] bg-[#080c12] text-[#9fb0c2] hover:border-[#5ba4a4] hover:text-[#e6eaef]'
                }`}
              >
                {st.freq.toFixed(1)}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
