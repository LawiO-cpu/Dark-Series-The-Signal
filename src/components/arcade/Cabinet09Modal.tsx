import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  KeyRound,
  Lock,
  Radio,
  Sparkles,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  CABINET_09_SYMBOLS,
  CABINET_09_SYMBOL_THRESHOLD,
} from '../../data/world';
import type { ArcadeGameId, ArcadeStats } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';

interface Cabinet09ModalProps {
  arcade: ArcadeStats;
  totalScore: number;
  onClose: () => void;
  onCaptureFlicker: () => void;
  onUnlock: () => void;
  onJumpToCabinet: (id: ArcadeGameId) => void;
}

const TARGET_FREQ = 86.6;
const TARGET_PHASE = 33;
const TARGET_SEQUENCE = ['△', '∞', '◈'] as const;
const GLYPH_POOL = ['△', '∞', '◈', '⚡', '⟲', '≈', '⌖', '◫'] as const;

export function Cabinet09Modal({
  arcade,
  totalScore,
  onClose,
  onCaptureFlicker,
  onUnlock,
  onJumpToCabinet,
}: Cabinet09ModalProps) {
  const [freqTenths, setFreqTenths] = useState(852); // 84.0 .. 90.0 -> 840..900
  const [phase, setPhase] = useState(18); // 0 .. 99
  const [sequence, setSequence] = useState<string[]>([]);
  const [bypassPrereqs, setBypassPrereqs] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [liveFlicker, setLiveFlicker] = useState(true);
  const [poweringUp, setPoweringUp] = useState(false);

  const freq = freqTenths / 10;

  // Periodic CRT ghost bleed inside the modal so player can capture TX-01 reliably
  useEffect(() => {
    if (arcade.cabinet09FlickerCaptured) return;
    const reduced =
      typeof document !== 'undefined' &&
      document.documentElement.dataset.reducedMotion === 'true';
    if (reduced) {
      setLiveFlicker(true);
      return;
    }
    let offTimer: number | null = null;
    const pulse = () => {
      setLiveFlicker(true);
      offTimer = window.setTimeout(() => setLiveFlicker(false), 1800);
    };
    pulse();
    const id = window.setInterval(pulse, 3600);
    return () => {
      window.clearInterval(id);
      if (offTimer !== null) window.clearTimeout(offTimer);
    };
  }, [arcade.cabinet09FlickerCaptured]);

  // Escape key closes modal cleanly
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  // Derived discovered symbols: includes saved cabinet09Symbols OR any score >= 80
  const foundSymbols = useMemo(() => {
    const set = new Set<string>(arcade.cabinet09Symbols ?? []);
    for (const sym of CABINET_09_SYMBOLS) {
      if ((arcade.scores[sym.gameId] ?? 0) >= CABINET_09_SYMBOL_THRESHOLD) {
        set.add(sym.gameId);
      }
    }
    return set;
  }, [arcade.cabinet09Symbols, arcade.scores]);

  const symbolCount = foundSymbols.size;
  const symbolsReady = symbolCount >= 3;

  const transmissions = useMemo(
    () => [
      {
        id: 'tx1',
        code: 'TX-01 · FLICKER BLEED',
        done: Boolean(arcade.cabinet09FlickerCaptured),
        requirement: 'Catch Cabinet 09 flickering on without power.',
        snippet: '"...dead-band carrier locked at 86.6 FM — cord pulled in 1986, tube stays warm..."',
        clue: 'CARRIER: 86.6 FM',
      },
      {
        id: 'tx2',
        code: 'TX-02 · WARM TOKEN',
        done: arcade.gamesPlayed >= 1,
        requirement: 'Complete at least 1 run on any Orbit Arcade cabinet.',
        snippet: '"...phase notch shifted exactly 33° — matching the 1953 / 1986 / 2019 coil..."',
        clue: 'PHASE: 33°',
      },
      {
        id: 'tx3',
        code: 'TX-03 · 02:12 THRESHOLD',
        done: totalScore >= 212,
        requirement: `Reach 212+ total Orbit Arcade score (${totalScore}/212).`,
        snippet: '"...three iron seams open the relay: Past △ · Present ∞ · Future ◈..."',
        clue: 'TRI-MARK: △ · ∞ · ◈',
      },
    ],
    [arcade.cabinet09FlickerCaptured, arcade.gamesPlayed, totalScore]
  );

  const txCount = transmissions.filter((t) => t.done).length;
  const txReady = txCount >= 2;

  const freqLocked = Math.abs(freq - TARGET_FREQ) < 0.05;
  const phaseLocked = Math.abs(phase - TARGET_PHASE) === 0;
  const seqLocked =
    sequence.length === 3 &&
    sequence[0] === TARGET_SEQUENCE[0] &&
    sequence[1] === TARGET_SEQUENCE[1] &&
    sequence[2] === TARGET_SEQUENCE[2];

  const freqProximity = Math.max(0, 1 - Math.abs(freq - TARGET_FREQ) / 2.2);
  const phaseProximity = Math.max(0, 1 - Math.abs(phase - TARGET_PHASE) / 36);
  const totalLockPct = Math.round(
    (freqProximity * 40 + phaseProximity * 30 + (seqLocked ? 30 : (sequence.filter((g, i) => g === TARGET_SEQUENCE[i]).length / 3) * 24))
  );

  const puzzleSolved = freqLocked && phaseLocked && seqLocked;
  const canPowerCabinet = (symbolsReady && txReady) || bypassPrereqs;

  // Build crisp SVG oscilloscope paths reflecting alignment proximity
  const { targetWavePath, liveWavePath } = useMemo(() => {
    const ptsTarget: string[] = [];
    const ptsLive: string[] = [];
    const w = 320;
    const h = 58;
    const mid = h / 2;
    const freqErr = (freq - TARGET_FREQ) * 1.4;
    const phaseErr = ((phase - TARGET_PHASE) / 18) * Math.PI * 0.5;
    for (let x = 0; x <= w; x += 4) {
      const t = (x / w) * Math.PI * 6;
      const ty = mid + Math.sin(t) * 18;
      const ly =
        mid +
        Math.sin(t * (1 + freqErr * 0.14) + phaseErr) * (12 + freqProximity * 6) +
        (1 - phaseProximity) * Math.sin(t * 3.7) * 5;
      ptsTarget.push(`${x === 0 ? 'M' : 'L'}${x},${ty.toFixed(1)}`);
      ptsLive.push(`${x === 0 ? 'M' : 'L'}${x},${ly.toFixed(1)}`);
    }
    return { targetWavePath: ptsTarget.join(' '), liveWavePath: ptsLive.join(' ') };
  }, [freq, phase, freqProximity, phaseProximity]);

  const handleTapGlyph = (g: string) => {
    setStatusError(null);
    soundEngine.playClick();
    setSequence((prev) => {
      if (prev.length >= 3) return [g];
      const next = [...prev, g];
      if (next.length === 3) {
        const match =
          next[0] === TARGET_SEQUENCE[0] &&
          next[1] === TARGET_SEQUENCE[1] &&
          next[2] === TARGET_SEQUENCE[2];
        if (match) {
          soundEngine.playArcadeChord([440, 554.37, 659.25]);
        } else {
          soundEngine.playArcadeBlip(190, 0.08);
        }
      }
      return next;
    });
  };

  const handleEngage = () => {
    if (!canPowerCabinet) {
      soundEngine.playArcadeBlip(180, 0.1);
      setStatusError(
        `Requires at least 3/8 symbols and 2/3 transmissions (or enable Brass Token Jump-Start below).`
      );
      return;
    }
    if (!puzzleSolved) {
      soundEngine.playArcadeBlip(210, 0.1);
      setStatusError(
        !freqLocked
          ? 'Carrier not locked — tune FM dial to 86.6 MHz.'
          : !phaseLocked
          ? 'Coil phase drifted — align notch to 33°.'
          : 'Tri-mark sequence mismatch — enter Past △ · Present ∞ · Future ◈.'
      );
      return;
    }
    setStatusError(null);
    setPoweringUp(true);
    soundEngine.playPuzzleSolved();
    soundEngine.playArcadeFlicker(true);
    window.setTimeout(() => {
      onUnlock();
    }, 520);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04060a]/88 backdrop-blur-xs modal-safe-pad"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cab09-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="arcade-cabinet-shell relative flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-[10px]">
        {/* Top hazard/signal stripe */}
        <div
          className="h-[3px] w-full bg-gradient-to-r from-[#c75a4a] via-[#d99b43] to-[#70c7c4]"
          aria-hidden="true"
        />

        {/* Backlit Marquee Header */}
        <header className="arcade-marquee-lightbox flex shrink-0 items-start justify-between gap-3 px-4 py-3 sm:px-5">
          <div className="relative z-10 min-w-0">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] tracking-[0.18em]">
              <span className="border border-[#c75a4a]/70 bg-[#26110e] px-1.5 py-0.5 font-bold text-[#ffaba0]">
                CABINET 09 · UNPLUGGED
              </span>
              <span className="text-[#9ee0d8]">RESIDUAL CARRIER DETECTED</span>
            </div>
            <h2
              id="cab09-modal-title"
              className="arcade-marquee-title mt-1 font-display text-2xl font-semibold text-[#f4f7fb]"
            >
              Unsealed Relay Dossier
            </h2>
            <p className="text-xs text-[#b4c2d1]">
              Its power cord hangs coiled on the linoleum, yet the phosphor flickers every few seconds.
              Gather symbols, capture transmissions, and align the carrier lock to wake it.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Cabinet 09 dossier"
            className="shrink-0 border border-[#2a3647] bg-[#101722] p-1.5 text-[#b4c2d1] hover:border-[#eab867] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-5 cockpit-scroll">
          {/* 1. HIDDEN SYMBOLS ACROSS THE 8 CABINETS */}
          <section className="space-y-2 border border-[#1f2937] bg-[#0b1018] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#f4cf8b]">
                <Sparkles className="h-3.5 w-3.5" />
                <span>STEP 1 · HIDDEN CABINET SYMBOLS</span>
              </div>
              <span
                className={`border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  symbolsReady
                    ? 'border-[#6bc497]/70 bg-[#0d2219] text-[#8ad9a7]'
                    : 'border-[#3a485d] bg-[#121923] text-[#cbd5e1]'
                }`}
              >
                {symbolCount}/3 REQUIRED · {symbolCount}/8 FOUND
              </span>
            </div>
            <p className="text-[11px] text-[#9fb0c2]">
              Score <strong className="text-[#f4cf8b]">{CABINET_09_SYMBOL_THRESHOLD}+</strong> points on any existing cabinet to uncover its etched phosphor glyph. Click a locked slot to launch that cabinet.
            </p>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CABINET_09_SYMBOLS.map((s) => {
                const found = foundSymbols.has(s.gameId);
                const best = arcade.scores[s.gameId] ?? 0;
                return (
                  <button
                    key={s.gameId}
                    type="button"
                    onClick={() => {
                      if (!found) {
                        onClose();
                        onJumpToCabinet(s.gameId);
                      }
                    }}
                    className={`flex flex-col justify-between border p-2 text-left transition-colors ${
                      found
                        ? 'border-[#d99b43]/70 bg-[#1a140a]'
                        : 'border-[#1f2937] bg-[#080c12] hover:border-[#4b5d76]'
                    }`}
                    title={found ? `${s.glyphName} discovered` : `Jump to ${s.title} (${s.hint})`}
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-[#8fa0b5]">CAB {s.cabNum}</span>
                      {found ? (
                        <span className="text-[#6bc497]">✓ LOGGED</span>
                      ) : (
                        <span className="text-[#7c8a9b]">{best}/{CABINET_09_SYMBOL_THRESHOLD}</span>
                      )}
                    </div>
                    <div className="my-1.5 flex items-center gap-2">
                      <span
                        className={`inline-flex h-8 w-8 shrink-0 items-center justify-center border font-mono text-lg font-bold ${
                          found
                            ? 'border-[#eab867] bg-[#2a1d09] text-[#fce3b2] shadow-[0_0_10px_rgba(234,184,103,0.3)]'
                            : 'border-[#253040] bg-[#0d131c] text-[#465466]'
                        }`}
                      >
                        {found ? s.glyph : '?'}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate text-[11px] text-[#e6eaef]">
                          {s.title}
                        </strong>
                        <span className="block truncate font-mono text-[10px] text-[#9fb0c2]">
                          {found ? s.glyphName : 'PLAY TO FIND →'}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. FRAGMENTED TRANSMISSIONS */}
          <section className="space-y-2 border border-[#1f2937] bg-[#0b1018] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#9ee0d8]">
                <Radio className="h-3.5 w-3.5" />
                <span>STEP 2 · FRAGMENTED TRANSMISSIONS</span>
              </div>
              <span
                className={`border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  txReady
                    ? 'border-[#6bc497]/70 bg-[#0d2219] text-[#8ad9a7]'
                    : 'border-[#3a485d] bg-[#121923] text-[#cbd5e1]'
                }`}
              >
                {txCount}/2 REQUIRED · {txCount}/3 UNSEALED
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-3">
              {transmissions.map((tx) => (
                <div
                  key={tx.id}
                  className={`flex flex-col justify-between gap-2 border p-2.5 ${
                    tx.done
                      ? 'border-[#5ba4a4]/65 bg-[#0a181c]'
                      : 'border-[#1f2937] bg-[#080c12]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 font-mono text-[10px]">
                      <span className={tx.done ? 'text-[#9ee0d8]' : 'text-[#8fa0b5]'}>
                        {tx.code}
                      </span>
                      {tx.done ? (
                        <Check className="h-3.5 w-3.5 text-[#6bc497]" />
                      ) : (
                        <Lock className="h-3 w-3 text-[#667282]" />
                      )}
                    </div>
                    {tx.done ? (
                      <p className="mt-1.5 text-[11px] italic leading-snug text-[#dbe5f0]">
                        {tx.snippet}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-[11px] leading-snug text-[#9fb0c2]">
                        {tx.requirement}
                      </p>
                    )}
                  </div>
                  {tx.done ? (
                    <span className="inline-block border border-[#5ba4a4]/50 bg-[#081316] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#f4cf8b]">
                      {tx.clue}
                    </span>
                  ) : tx.id === 'tx1' ? (
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.playArcadeFlicker(true);
                        onCaptureFlicker();
                      }}
                      className={`w-full border px-2 py-1 font-mono text-[10px] font-semibold transition-colors ${
                        liveFlicker
                          ? 'border-[#9ee0d8] bg-[#123338] text-[#e8fffc] shadow-[0_0_12px_rgba(158,224,216,0.35)]'
                          : 'border-[#2c394b] bg-[#101722] text-[#9fb0c2] hover:border-[#70c7c4]'
                      }`}
                    >
                      {liveFlicker ? '⚡ CAPTURE LIVE FLICKER' : 'SAMPLE RESIDUAL STATIC'}
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          </section>

          {/* 3. INTERACTIVE FREQUENCY LOCK PUZZLE */}
          <section className="space-y-3 border border-[#324459] bg-gradient-to-b from-[#0b131e] to-[#070b11] p-3.5 sm:p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[11px] font-semibold tracking-wider text-[#f7dfad]">
                <Zap className="h-3.5 w-3.5 text-[#eab867]" />
                <span>STEP 3 · FREQUENCY LOCK & TRI-MARK RELAY</span>
              </div>
              <span
                className={`border px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                  puzzleSolved
                    ? 'border-[#6bc497] bg-[#0e261b] text-[#9ef0c1]'
                    : 'border-[#d99b43]/50 bg-[#1a1308] text-[#f4cf8b]'
                }`}
              >
                HARMONIC LOCK {puzzleSolved ? '100% · READY' : `${totalLockPct}%`}
              </span>
            </div>

            {/* Live Oscilloscope Alignment Display inside Recessed CRT Optics */}
            <div className="arcade-crt-well !rounded-[12px] !p-1.5">
              <div className="arcade-crt-screen relative !rounded-[8px] border border-[#243447] bg-[#04070c] p-2.5">
                <div aria-hidden="true" className="arcade-crt-glass pointer-events-none absolute inset-0" />
                <svg
                  viewBox="0 0 320 58"
                  className="relative z-10 h-14 w-full"
                  aria-label="Live carrier frequency oscilloscope waveform"
                >
                  <line x1="0" y1="29" x2="320" y2="29" stroke="#1b2634" strokeWidth="1" />
                  <line x1="80" y1="0" x2="80" y2="58" stroke="#131c27" strokeWidth="1" />
                  <line x1="160" y1="0" x2="160" y2="58" stroke="#1b2634" strokeWidth="1" />
                  <line x1="240" y1="0" x2="240" y2="58" stroke="#131c27" strokeWidth="1" />
                  <path
                    d={targetWavePath}
                    fill="none"
                    stroke="#5ba4a4"
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                    opacity="0.55"
                  />
                  <path
                    d={liveWavePath}
                    fill="none"
                    stroke={freqLocked && phaseLocked ? '#8ad9a7' : '#eab867'}
                    strokeWidth="2.1"
                  />
                </svg>
                <div className="relative z-10 mt-1 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                  <span className={freqLocked ? 'text-[#8ad9a7]' : 'text-[#9fb0c2]'}>
                    FM {freq.toFixed(1)} MHz {freqLocked ? '✓ LOCKED' : '(align dashed wave)'}
                  </span>
                  <span className={phaseLocked ? 'text-[#8ad9a7]' : 'text-[#9fb0c2]'}>
                    PHASE {String(phase).padStart(2, '0')}° {phaseLocked ? '✓ LOCKED' : ''}
                  </span>
                  <span className={seqLocked ? 'text-[#8ad9a7]' : 'text-[#9fb0c2]'}>
                    MARK: {sequence.length > 0 ? sequence.join(' · ') : '— · — · —'} {seqLocked ? '✓' : ''}
                  </span>
                </div>
              </div>
            </div>

            {/* Sliders for FM Frequency & Coil Phase */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="border border-[#1f2a38] bg-[#080d14] p-2.5">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10px]">
                  <label htmlFor="cab09-freq-slider" className="text-[#cbd5e1]">
                    DEAD-BAND CARRIER (FM)
                  </label>
                  <strong className={freqLocked ? 'text-[#8ad9a7]' : 'text-[#f4cf8b]'}>
                    {freq.toFixed(1)} FM
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusError(null);
                      setFreqTenths((v) => Math.max(840, v - 1));
                      soundEngine.playClick();
                    }}
                    className="border border-[#2b384a] bg-[#111824] px-2 py-0.5 font-mono text-xs text-[#e6eaef] hover:border-[#eab867]"
                    aria-label="Decrease frequency by 0.1"
                  >
                    −
                  </button>
                  <input
                    id="cab09-freq-slider"
                    type="range"
                    min={840}
                    max={900}
                    step={1}
                    value={freqTenths}
                    onChange={(e) => {
                      setStatusError(null);
                      const next = Number(e.target.value);
                      setFreqTenths(next);
                      if (next === 866) soundEngine.playArcadeBlip(866, 0.09);
                    }}
                    className="signal-slider w-full"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setStatusError(null);
                      setFreqTenths((v) => Math.min(900, v + 1));
                      soundEngine.playClick();
                    }}
                    className="border border-[#2b384a] bg-[#111824] px-2 py-0.5 font-mono text-xs text-[#e6eaef] hover:border-[#eab867]"
                    aria-label="Increase frequency by 0.1"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="border border-[#1f2a38] bg-[#080d14] p-2.5">
                <div className="mb-1.5 flex items-center justify-between font-mono text-[10px]">
                  <label htmlFor="cab09-phase-slider" className="text-[#cbd5e1]">
                    COIL PHASE NOTCH (DEG)
                  </label>
                  <strong className={phaseLocked ? 'text-[#8ad9a7]' : 'text-[#9ee0d8]'}>
                    {String(phase).padStart(2, '0')}°
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setStatusError(null);
                      setPhase((v) => Math.max(0, v - 1));
                      soundEngine.playClick();
                    }}
                    className="border border-[#2b384a] bg-[#111824] px-2 py-0.5 font-mono text-xs text-[#e6eaef] hover:border-[#9ee0d8]"
                    aria-label="Decrease phase by 1 degree"
                  >
                    −
                  </button>
                  <input
                    id="cab09-phase-slider"
                    type="range"
                    min={0}
                    max={99}
                    step={1}
                    value={phase}
                    onChange={(e) => {
                      setStatusError(null);
                      const next = Number(e.target.value);
                      setPhase(next);
                      if (next === TARGET_PHASE) soundEngine.playArcadeBlip(660, 0.09);
                    }}
                    className="signal-slider w-full"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setStatusError(null);
                      setPhase((v) => Math.min(99, v + 1));
                      soundEngine.playClick();
                    }}
                    className="border border-[#2b384a] bg-[#111824] px-2 py-0.5 font-mono text-xs text-[#e6eaef] hover:border-[#9ee0d8]"
                    aria-label="Increase phase by 1 degree"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* 3-Glyph Sequence Keypad */}
            <div className="border border-[#1f2a38] bg-[#080d14] p-2.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                <span className="text-[#cbd5e1]">
                  KEY 3-SYMBOL SEAM SEQUENCE (PAST · PRESENT · FUTURE)
                </span>
                <div className="flex items-center gap-1.5">
                  {[0, 1, 2].map((slot) => (
                    <span
                      key={slot}
                      className={`inline-flex h-6 w-7 items-center justify-center border font-mono text-sm font-bold ${
                        seqLocked
                          ? 'border-[#6bc497] bg-[#0d261b] text-[#9ef0c1]'
                          : sequence[slot]
                          ? 'border-[#eab867] bg-[#1d1509] text-[#fce3b2]'
                          : 'border-[#273446] bg-[#0b1017] text-[#556272]'
                      }`}
                    >
                      {sequence[slot] ?? '·'}
                    </span>
                  ))}
                  {sequence.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSequence([])}
                      className="border border-[#2a3647] px-1.5 py-0.5 text-[10px] text-[#9fb0c2] hover:text-white"
                    >
                      CLR
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                {GLYPH_POOL.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => handleTapGlyph(g)}
                    className="flex h-9 items-center justify-center border border-[#2a3749] bg-[#101824] font-mono text-base font-bold text-[#e6eaef] transition-colors hover:border-[#eab867] hover:bg-[#1f170b] hover:text-[#fce3b2]"
                    aria-label={`Select symbol ${g}`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {statusError && (
              <p
                role="alert"
                className="border border-[#c75a4a]/65 bg-[#24110e] px-3 py-2 font-mono text-[11px] text-[#ffb2a6]"
              >
                {statusError}
              </p>
            )}
          </section>
        </div>

        {/* Footer Actions */}
        <footer className="arcade-control-deck flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
          {!(symbolsReady && txReady) ? (
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                setBypassPrereqs((v) => !v);
                setStatusError(null);
              }}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] transition-colors ${
                bypassPrereqs
                  ? 'border-[#eab867] bg-[#211809] text-[#f7dfad]'
                  : 'border-[#273446] bg-[#0d141e] text-[#9fb0c2] hover:border-[#4b5d76] hover:text-[#e6eaef]'
              }`}
            >
              <KeyRound className="h-3 w-3" />
              <span>
                {bypassPrereqs
                  ? 'Story Assist: Brass Token Active ✓'
                  : 'Story Assist: Brass Token Jump-Start'}
              </span>
            </button>
          ) : (
            <span className="font-mono text-[10px] text-[#8ad9a7]">
              ✓ Prerequisites met — align relay to wake Cabinet 09
            </span>
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="border border-[#2b3748] bg-[#121923] px-3 py-2 font-mono text-[11px] text-[#cbd5e1] hover:text-white"
            >
              Close
            </button>
            <button
              type="button"
              disabled={poweringUp}
              onClick={handleEngage}
              className={`inline-flex items-center gap-1.5 px-4 py-2 font-mono text-[11px] font-bold tracking-wider transition-colors ${
                canPowerCabinet && puzzleSolved
                  ? 'arcade-dome-btn-amber rounded-[6px]'
                  : 'border border-[#3a495e] bg-[#141d29] text-[#cbd5e1] hover:border-[#eab867]'
              }`}
            >
              {poweringUp ? (
                <span>POWERING CRT...</span>
              ) : (
                <>
                  <Unlock className="h-3.5 w-3.5" />
                  <span>ENGAGE CARRIER · POWER CAB 09</span>
                </>
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
