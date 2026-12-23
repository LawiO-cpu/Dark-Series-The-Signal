import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { Hotspot, YearKey } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';
import { Disc, Radio, Sparkles, X } from 'lucide-react';
import { EvidenceThreeViewer, type Evidence3DKind } from './EvidenceThreeViewer';

interface OpeningCinematicCurtainProps {
  visible: boolean;
  audioEnabled: boolean;
  audioCaptions: boolean;
  reducedMotion: boolean;
  onSkipOrComplete: () => void;
}

export function OpeningCinematicCurtain({
  visible,
  audioEnabled,
  audioCaptions,
  reducedMotion,
  onSkipOrComplete,
}: OpeningCinematicCurtainProps) {
  const [phase, setPhase] = useState<'dark' | 'reveal' | 'fading'>('dark');
  const onSkipOrCompleteRef = useRef(onSkipOrComplete);
  onSkipOrCompleteRef.current = onSkipOrComplete;

  useEffect(() => {
    if (!visible) return;
    setPhase('dark');

    if (audioEnabled) {
      soundEngine.playOpeningAmbienceBed();
    }

    const clickTimer = window.setTimeout(() => {
      if (audioEnabled) {
        soundEngine.playBicycleDynamoClicks(3, 'Three quiet metallic clicks from the roadside dynamo');
      }
    }, reducedMotion ? 160 : 320);

    const revealTimer = window.setTimeout(() => {
      setPhase('reveal');
    }, reducedMotion ? 180 : 520);

    const fadeTimer = window.setTimeout(() => {
      setPhase('fading');
    }, reducedMotion ? 950 : 2150);

    const doneTimer = window.setTimeout(() => {
      onSkipOrCompleteRef.current();
    }, reducedMotion ? 1350 : 2750);

    return () => {
      window.clearTimeout(clickTimer);
      window.clearTimeout(revealTimer);
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [visible, audioEnabled, reducedMotion]);

  useEffect(() => {
    if (!visible) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        soundEngine.playClick();
        onSkipOrCompleteRef.current();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible]);

  if (!visible) return null;

  return (
    <div
      data-stage-ui="true"
      role="dialog"
      aria-label="Season 1 Episode 1 Opening"
      onClick={() => {
        soundEngine.playClick();
        onSkipOrComplete();
      }}
      className={`absolute inset-0 z-50 flex flex-col justify-between transition-opacity duration-500 ${
        phase === 'dark'
          ? 'bg-[#040910]/74 opacity-100'
          : phase === 'reveal'
          ? 'bg-[#040910]/40 opacity-100'
          : 'bg-[#040910]/0 opacity-0 pointer-events-none'
      }`}
    >
      {/* Subtle atmospheric framing wash so the live River Road scene breathes from frame 1 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% 54%, transparent 18%, rgba(3, 6, 11, 0.72) 100%)',
        }}
      />

      {/* Top Skip bar */}
      <div className="relative z-10 flex items-center justify-between p-4">
        <span className="font-mono text-[10px] tracking-[0.2em] text-[#9fb2c2]/80">
          BLACKWOOD · 1986
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            soundEngine.playClick();
            onSkipOrComplete();
          }}
          className="inline-flex min-h-[34px] items-center gap-1.5 whitespace-nowrap border border-[#3a4a5e]/85 bg-[#070d15]/82 px-3 py-1 font-mono text-[10px] tracking-[0.16em] text-[#dce6f0] transition-colors hover:border-[#f2cb7e] hover:text-[#fff0cf] focus-visible:outline-2 focus-visible:outline-[#f2cb7e]"
        >
          SKIP [ESC]
        </button>
      </div>

      {/* Subtle Analog Temporal Noir Title Card */}
      <div className="relative z-10 mx-auto max-w-xl px-6 text-center">
        <p
          className={`font-mono text-[11px] tracking-[0.28em] text-[#f2cb7e] transition-all duration-500 ${
            phase === 'dark' ? 'opacity-75 translate-y-1' : 'opacity-100 translate-y-0'
          }`}
        >
          SEASON ONE · EPISODE ONE
        </p>
        <h2
          className={`mt-2 font-display text-3xl font-semibold tracking-wide text-[#f6f9fc] drop-shadow-[0_4px_24px_rgba(0,0,0,0.9)] sm:text-5xl transition-all duration-500 ${
            phase === 'dark' ? 'opacity-15 translate-y-2' : 'opacity-100 translate-y-0'
          }`}
        >
          THE DEAD FREQUENCY
        </h2>
        <div
          aria-hidden="true"
          className={`mx-auto mt-3 h-px w-24 bg-gradient-to-r from-transparent via-[#f2cb7e]/75 to-transparent transition-opacity duration-500 ${
            phase === 'reveal' ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <p
          className={`mt-2.5 font-mono text-[11px] tracking-[0.16em] text-[#b4c6d6] transition-opacity duration-500 ${
            phase === 'reveal' ? 'opacity-100' : 'opacity-45'
          }`}
        >
          River Road, Blackwood · November 6, 1986 · 23:41
        </p>
      </div>

      {/* Bottom Diegetic Audio Cue Captions */}
      <div className="relative z-10 pb-6 text-center">
        {audioCaptions ? (
          <p className="mx-auto inline-block bg-[#05090f]/78 px-3.5 py-1.5 font-mono text-[10px] tracking-wider text-[#9db4bc]">
            {phase === 'dark'
              ? '[Cold November drizzle · 60 Hz hum · three metallic clicks]'
              : '[Wind through wet pines · press any key or click to begin]'}
          </p>
        ) : (
          <p className="mx-auto inline-block bg-[#05090f]/68 px-3 py-1 font-mono text-[10px] tracking-[0.14em] text-[#9fb2c2]">
            Press any movement key or click to begin
          </p>
        )}
      </div>
    </div>
  );
}

interface HotspotInspectionCloseUpProps {
  hotspot: Hotspot | null;
  year?: YearKey;
  onClose: () => void;
  onOpenRadio?: () => void;
  onOpenCassette?: () => void;
  extraFooter?: ReactNode;
}

function getMacroPalette(year: YearKey = 1986) {
  if (year === 1920) {
    return {
      bg: '#0e0a06',
      panel: '#1a130b',
      border: '#5e4327',
      accent: '#d69b60',
      glow: '#f2c185',
      secondary: '#9c7852',
    };
  }
  if (year === 1953) {
    return {
      bg: '#060c0d',
      panel: '#0e1a1c',
      border: '#355457',
      accent: '#70c7c4',
      glow: '#aef0ec',
      secondary: '#56787a',
    };
  }
  if (year === 2019) {
    return {
      bg: '#06090f',
      panel: '#101824',
      border: '#364a66',
      accent: '#8ab4f8',
      glow: '#c2d9ff',
      secondary: '#627894',
    };
  }
  return {
    bg: '#070b11',
    panel: '#131b24',
    border: '#3e4d5e',
    accent: '#eab867',
    glow: '#ffe4a3',
    secondary: '#70c7c4',
  };
}

function HotspotMacroArtwork({ hotspot, year = 1986 }: { hotspot: Hotspot; year?: YearKey }) {
  const id = hotspot.id;
  const pal = getMacroPalette(year);

  if (id === 'hs_s1e1_bike') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id="bikeLampGlow" cx="76%" cy="38%" r="48%">
            <stop offset="0%" stopColor="#ffe4a3" stopOpacity="0.48" />
            <stop offset="55%" stopColor="#eab867" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#060a0f" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="dynamoWarmth" cx="25%" cy="70%" r="34%">
            <stop offset="0%" stopColor="#e88a4e" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#060a0f" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="560" height="220" fill="#070c12" />
        <rect width="560" height="220" fill="url(#bikeLampGlow)" />
        <rect width="560" height="220" fill="url(#dynamoWarmth)" />
        <path d="M110 180 L235 66 L360 64" fill="none" stroke="#8597aa" strokeWidth="9" strokeLinecap="round" />
        <path d="M220 82 Q295 148 415 112" fill="none" stroke="#2f3b47" strokeWidth="4" />
        <path d="M352 46 L402 42 L412 84 L352 80 Z" fill="#2b3642" stroke="#5c6e80" strokeWidth="2" />
        <ellipse cx="412" cy="63" rx="8" ry="18" fill="#ffe6a6" />
        <circle cx="412" cy="63" r="4" fill="#fff7dd" />
        <circle cx="140" cy="154" r="24" fill="#1e2731" stroke="#eab867" strokeWidth="2" />
        <circle cx="140" cy="154" r="10" fill="#e88a4e" opacity="0.68" />
        <g transform="translate(242, 102) rotate(-14)">
          <rect x="0" y="0" width="96" height="36" rx="2" fill="#e5d7b8" stroke="#968562" strokeWidth="1.5" />
          <text x="48" y="23" textAnchor="middle" fill="#1a1712" fontSize="15" fontFamily="monospace" fontWeight="700">
            8 · 6 · 6
          </text>
        </g>
        <text x="20" y="202" fill="#9fb0c2" fontSize="10" fontFamily="monospace">
          DYNAMO THERMAL TRACE: WARM · NO SKID MARKS
        </text>
      </svg>
    );
  }

  if (id === 'hs_s1e1_radio') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#070c11" />
        <ellipse cx="280" cy="112" rx="210" ry="88" fill="#70c7c4" opacity="0.08" />
        <rect x="92" y="34" width="376" height="154" rx="4" fill="#1b242d" stroke="#475869" strokeWidth="2" />
        <rect x="114" y="54" width="136" height="112" fill="#0f151c" stroke="#2c3947" strokeWidth="1.5" />
        {[68, 82, 96, 110, 124, 138, 152].map((gy) => (
          <line key={gy} x1="126" y1={gy} x2="238" y2={gy} stroke="#283542" strokeWidth="3" />
        ))}
        <rect x="272" y="54" width="174" height="58" fill="#081619" stroke="#5ba4a4" strokeWidth="1.5" />
        <line x1="292" y1="88" x2="426" y2="88" stroke="#47666b" strokeWidth="1.5" />
        <text x="302" y="76" fill="#7c969b" fontSize="10" fontFamily="monospace">84</text>
        <text x="348" y="76" fill="#eab867" fontSize="11" fontFamily="monospace" fontWeight="700">86.6</text>
        <text x="398" y="76" fill="#7c969b" fontSize="10" fontFamily="monospace">88</text>
        <line x1="358" y1="82" x2="358" y2="104" stroke="#f7dfad" strokeWidth="2.4" />
        <polygon points="354,104 362,104 358,97" fill="#eab867" />
        <circle cx="359" cy="144" r="22" fill="#25313d" stroke="#64788c" strokeWidth="2" />
        <line x1="359" y1="144" x2="345" y2="132" stroke="#eab867" strokeWidth="2.5" strokeLinecap="round" />
        <text x="114" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
          COMPASS SCRATCH LOCKED BELOW 87.0 · CARRIER STEADY
        </text>
      </svg>
    );
  }

  if (id === 'hs_s1e1_token') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#09100e" />
        <g transform="translate(88, 34) rotate(-4)">
          <rect x="0" y="0" width="235" height="148" fill="#cfc1a1" stroke="#7d7055" strokeWidth="1.5" />
          <text x="18" y="34" fill="#1e1b16" fontSize="15" fontFamily="monospace" fontWeight="700">
            ORBIT ARCADE
          </text>
          <text x="18" y="56" fill="#4f4636" fontSize="10" fontFamily="monospace">
            LATE PASS · BLACKWOOD 1986
          </text>
          <line x1="18" y1="68" x2="210" y2="68" stroke="#96886d" strokeWidth="1" />
          <text x="18" y="92" fill="#3a3326" fontSize="10" fontFamily="monospace">
            ADMIT ONE · CABINETS 01–09
          </text>
          <text x="18" y="112" fill="#6b3e2e" fontSize="9.5" fontFamily="monospace">
            DO NOT STAY AFTER 02:12
          </text>
        </g>
        <circle cx="386" cy="108" r="52" fill="#c9953b" stroke="#f7dfad" strokeWidth="2.5" />
        <circle cx="386" cy="108" r="40" fill="none" stroke="#785418" strokeWidth="1.8" />
        <text x="386" y="120" textAnchor="middle" fill="#2c1d07" fontSize="34" fontFamily="serif" fontWeight="700">
          ∞
        </text>
        <text x="20" y="204" fill="#eab867" fontSize="10" fontFamily="monospace">
          RIM NOTCH MATCHED · ORBIT ARCADE FREE-PLAY ACTIVE
        </text>
      </svg>
    );
  }

  if (id === 'hs_s1e1_chalk' || id === 'hs_s2e5_chalk') {
    const lineText = id === 'hs_s1e1_chalk' ? '02:12 — DON’T TELL VOSS.' : '33 · SEAM INTERVALS · 33';
    const subCaption =
      id === 'hs_s1e1_chalk'
        ? 'PHOSPHORUS CHALK TRACE · VISIBLE ONLY UNDER DIRECT BEAM'
        : 'NULL CHAMBER FLOOR · THIRTY-THREE INTERVAL PAIRS';
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <defs>
          <radialGradient id="torchPool" cx="50%" cy="48%" r="48%">
            <stop offset="0%" stopColor="#9ff3ea" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#5ba4a4" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#05080c" stopOpacity="0.96" />
          </radialGradient>
        </defs>
        <rect width="560" height="220" fill="#06090d" />
        <rect x="60" y="64" width="440" height="84" fill="#242c35" stroke="#3c4754" strokeWidth="2" />
        <rect x="248" y="34" width="64" height="170" fill="#1c222a" stroke="#343f4b" strokeWidth="2" />
        <rect width="560" height="220" fill="url(#torchPool)" />
        <text
          x="280"
          y="112"
          textAnchor="middle"
          fill="#aef7ef"
          fontSize="20"
          fontFamily="monospace"
          fontWeight="700"
          letterSpacing="2"
        >
          {lineText}
        </text>
        <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
          {subCaption}
        </text>
      </svg>
    );
  }

  // S1 E2: Maren Keller's Apartment
  if (id === 'hs_s1e2_math') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#090d12" />
        <rect x="96" y="22" width="368" height="162" fill="#dfd2b4" stroke="#7c6e51" strokeWidth="1.5" />
        {[48, 72, 96, 120, 144].map((ly) => (
          <line key={ly} x1="112" y1={ly} x2="448" y2={ly} stroke="#c2b494" strokeWidth="1" />
        ))}
        <text x="128" y="66" fill="#261f16" fontSize="15" fontFamily="monospace" fontWeight="700">
          2019 − 33 = 1986
        </text>
        <text x="128" y="92" fill="#261f16" fontSize="15" fontFamily="monospace" fontWeight="700">
          1986 − 33 = 1953  ◀
        </text>
        <text x="128" y="118" fill="#4f4331" fontSize="14" fontFamily="monospace">
          1953 − 33 = 1920
        </text>
        <ellipse cx="222" cy="87" rx="92" ry="18" fill="none" stroke="#a63c2c" strokeWidth="2" />
        <rect x="364" y="112" width="84" height="58" fill="#e8cf7a" stroke="#b09446" strokeWidth="1" />
        <text x="372" y="136" fill="#2d2312" fontSize="10" fontFamily="monospace" fontWeight="700">
          LOCK KEY:
        </text>
        <text x="372" y="154" fill="#7d2518" fontSize="13" fontFamily="monospace" fontWeight="700">
          1 · 9 · 5 · 3
        </text>
        <text x="20" y="204" fill="#eab867" fontSize="10" fontFamily="monospace">
          MAREN KELLER’S FOUNTAIN-INK MARGINALIA · 33-YEAR STANDING PERIOD
        </text>
      </svg>
    );
  }

  if (id === 'hs_s1e2_cassette') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#070a0f" />
        <ellipse cx="280" cy="110" rx="190" ry="75" fill="#eab867" opacity="0.1" />
        <rect x="116" y="34" width="328" height="148" rx="6" fill="#181f27" stroke="#536273" strokeWidth="2" />
        <rect x="136" y="50" width="288" height="44" fill="#dfd1b2" stroke="#857758" strokeWidth="1" />
        <text x="280" y="76" textAnchor="middle" fill="#1e1a13" fontSize="14" fontFamily="monospace" fontWeight="700">
          FOR AFTER 02:12 — DANIEL
        </text>
        <rect x="164" y="106" width="232" height="46" rx="4" fill="#0b1016" stroke="#364454" strokeWidth="1.5" />
        <circle cx="212" cy="129" r="14" fill="#232c37" stroke="#eab867" strokeWidth="1.5" />
        <circle cx="348" cy="129" r="14" fill="#232c37" stroke="#eab867" strokeWidth="1.5" />
        <rect x="242" y="118" width="76" height="22" fill="#070b10" stroke="#2c3846" strokeWidth="1" />
        <rect x="246" y="122" width="44" height="14" fill="#4f3723" />
        <polygon points="154,182 406,182 390,164 170,164" fill="#11161d" stroke="#3c4958" strokeWidth="1.5" />
        <text x="20" y="204" fill="#eab867" fontSize="10" fontFamily="monospace">
          FERRIC C-60 MICRO-LOOP · READY FOR CASSETTE FORENSICS DECK
        </text>
      </svg>
    );
  }

  if (id === 'hs_s1e2_map') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#080c12" />
        <rect x="74" y="22" width="412" height="162" fill="#1c272c" stroke="#455b61" strokeWidth="1.5" />
        <path d="M98 150 Q190 92 276 112 T458 58" fill="none" stroke="#3d595f" strokeWidth="2.5" strokeDasharray="6 4" />
        <path d="M126 52 Q216 74 282 112 T414 156" fill="none" stroke="#b95843" strokeWidth="2" />
        <circle cx="164" cy="128" r="6" fill="#eab867" />
        <circle cx="282" cy="112" r="8" fill="#e0674c" stroke="#fde8b2" strokeWidth="1.5" />
        <circle cx="406" cy="72" r="6" fill="#70c7c4" />
        <text x="296" y="106" fill="#f7dfad" fontSize="10" fontFamily="monospace" fontWeight="700">1953 FAULT NODE</text>
        <text x="116" y="148" fill="#9fb0c2" fontSize="9.5" fontFamily="monospace">RIVER RD</text>
        <text x="364" y="92" fill="#70c7c4" fontSize="9.5" fontFamily="monospace">RIDGE TOWER</text>
        <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
          BLACKWOOD GEOLOGICAL CONTOUR MAP · STRING INTERSECTION AT MILL LOCK
        </text>
      </svg>
    );
  }

  if (id === 'hs_s1e2_glass') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#060a0f" />
        <rect x="110" y="18" width="340" height="168" fill="#0a161d" stroke="#3c5461" strokeWidth="2.5" />
        <line x1="280" y1="18" x2="280" y2="186" stroke="#2d3e49" strokeWidth="3" />
        <ellipse cx="212" cy="96" rx="46" ry="52" fill="#70c7c4" opacity="0.16" />
        {/* Warm handprint silhouette on condensation */}
        <g fill="#aee6df" opacity="0.62">
          <ellipse cx="212" cy="112" rx="16" ry="20" />
          <rect x="192" y="74" width="5" height="26" rx="2.5" />
          <rect x="202" y="66" width="5" height="30" rx="2.5" />
          <rect x="212" y="64" width="5" height="32" rx="2.5" />
          <rect x="222" y="70" width="5" height="28" rx="2.5" />
          <rect x="232" y="94" width="14" height="5" rx="2.5" transform="rotate(-24 232 94)" />
        </g>
        <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
          WARM INTERIOR CONDENSATION PRINT · NO FOOTSTEPS IN HALLWAY
        </text>
      </svg>
    );
  }

  // S1 E3: Pine Ridge Radio Tower
  if (id === 'hs_s1e3_carving' || id === 'hs_s1e3_spool' || id === 'hs_s1e3_scratch') {
    const isCarving = id === 'hs_s1e3_carving';
    const isSpool = id === 'hs_s1e3_spool';
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#070a0d" />
        <rect x="86" y="28" width="388" height="156" fill={isCarving ? '#181411' : '#11181d'} stroke="#4a4035" strokeWidth="2" />
        {isCarving && (
          <>
            <polygon points="196,64 156,144 236,144" fill="none" stroke="#eab867" strokeWidth="3.5" />
            <text x="348" y="132" textAnchor="middle" fill="#eab867" fontSize="72" fontFamily="serif">∞</text>
            <text x="20" y="204" fill="#eab867" fontSize="10" fontFamily="monospace">
              STEEL DOORWAY ENGRAVING · SYMBOLS 01 & 02: △ · ∞
            </text>
          </>
        )}
        {isSpool && (
          <>
            <circle cx="195" cy="106" r="46" fill="#231912" stroke="#c88a4a" strokeWidth="3" />
            <circle cx="195" cy="106" r="18" fill="#0c0f14" stroke="#eab867" strokeWidth="1.5" />
            <polygon points="355,64 398,106 355,148 312,106" fill="none" stroke="#70c7c4" strokeWidth="3" />
            <polygon points="355,86 376,106 355,126 334,106" fill="#70c7c4" opacity="0.4" />
            <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
              1953 SILK-INSULATED COIL SPOOL · SYMBOL 03: ◈
            </text>
          </>
        )}
        {!isCarving && !isSpool && (
          <>
            <text x="280" y="116" textAnchor="middle" fill="#aef7ef" fontSize="44" fontFamily="serif" letterSpacing="12">
              △ · ∞ · ◈
            </text>
            <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
              RAFTER ORDER CHECK · LOCK COMBINATION CONFIRMED
            </text>
          </>
        )}
      </svg>
    );
  }

  // S1 E4: Blackwood Power Substation
  if (id === 'hs_s1e4_chart' || id === 'hs_s1e4_plate' || id === 'hs_s1e4_pass') {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#070a0f" />
        <rect x="86" y="26" width="388" height="156" fill={id === 'hs_s1e4_plate' ? '#251e12' : '#101820'} stroke="#5c5138" strokeWidth="2" />
        {id === 'hs_s1e4_chart' && (
          <>
            <polyline points="116,136 184,132 232,126 266,46 314,152 382,138 442,134" fill="none" stroke="#eab867" strokeWidth="2.5" />
            <text x="274" y="64" fill="#f7dfad" fontSize="11" fontFamily="monospace" fontWeight="700">02:12 · 33 UNITS</text>
            <text x="120" y="168" fill="#8fa0b3" fontSize="10" fontFamily="monospace">BANK A: 11 | BANK B: 11 | BANK C: 11</text>
          </>
        )}
        {id === 'hs_s1e4_plate' && (
          <>
            <text x="280" y="88" textAnchor="middle" fill="#f5d287" fontSize="20" fontFamily="monospace" fontWeight="700">
              BLACKWOOD SUBSTATION NO. 04
            </text>
            <text x="280" y="128" textAnchor="middle" fill="#d99b43" fontSize="17" fontFamily="monospace">
              TARGET BALANCE: 11 / 11 / 11
            </text>
          </>
        )}
        {id === 'hs_s1e4_pass' && (
          <>
            <rect x="150" y="54" width="260" height="104" rx="4" fill="#d9cdb0" stroke="#786b4f" strokeWidth="2" />
            <text x="280" y="92" textAnchor="middle" fill="#1f1b13" fontSize="15" fontFamily="monospace" fontWeight="700">
              SUBSTATION PASS #33
            </text>
            <text x="280" y="122" textAnchor="middle" fill="#4f4331" fontSize="11" fontFamily="monospace">
              CLEARANCE: SECTOR 4 BULKHEAD · L. VANCE
            </text>
          </>
        )}
        <text x="20" y="204" fill="#eab867" fontSize="10" fontFamily="monospace">
          BLACKWOOD SUBSTATION LOAD ARCHIVE · 02:12 SURGE DIAGNOSTIC
        </text>
      </svg>
    );
  }

  // S1 E5: Old Quarry Underground
  if (id.startsWith('hs_s1e5_')) {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#06080c" />
        <rect x="92" y="24" width="376" height="158" fill="#121820" stroke="#3c4b5c" strokeWidth="2" />
        {id === 'hs_s1e5_watch' && (
          <>
            <circle cx="280" cy="103" r="56" fill="#0a0e14" stroke="#d99b43" strokeWidth="3" />
            <text x="280" y="110" textAnchor="middle" fill="#f7dfad" fontSize="22" fontFamily="monospace" fontWeight="700">
              02:12 → 212
            </text>
          </>
        )}
        {id === 'hs_s1e5_door' && (
          <>
            <rect x="170" y="42" width="220" height="122" fill="#1d2630" stroke="#5ba4a4" strokeWidth="2" />
            <circle cx="280" cy="103" r="34" fill="none" stroke="#eab867" strokeWidth="3" />
            <line x1="280" y1="69" x2="280" y2="137" stroke="#eab867" strokeWidth="2.5" />
            <line x1="246" y1="103" x2="314" y2="103" stroke="#eab867" strokeWidth="2.5" />
          </>
        )}
        {id === 'hs_s1e5_stub' && (
          <>
            <rect x="136" y="64" width="288" height="78" fill="#d9cbb0" stroke="#75684e" strokeWidth="2" />
            <text x="280" y="98" textAnchor="middle" fill="#1c1812" fontSize="14" fontFamily="monospace" fontWeight="700">
              BLACKWOOD EXPRESS · 1953
            </text>
            <text x="280" y="120" textAnchor="middle" fill="#70281c" fontSize="12" fontFamily="monospace">
              STUB NO. 0033 · SEAM ARCH ACCESS
            </text>
          </>
        )}
        <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
          QUARRY SEAM ACCESS · 1953 / 1986 BOUNDARY HARDWARE
        </text>
      </svg>
    );
  }

  // S2 E1: Orbit Arcade
  if (id.startsWith('hs_s2e1_')) {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill="#060a10" />
        <rect x="86" y="24" width="388" height="160" fill="#0b151a" stroke="#3b636b" strokeWidth="2" />
        {id === 'hs_s2e1_pcb' && (
          <>
            <line x1="120" y1="104" x2="440" y2="104" stroke="#70c7c4" strokeWidth="4" />
            <circle cx="120" cy="104" r="8" fill="#eab867" />
            <circle cx="280" cy="104" r="8" fill="#70c7c4" />
            <circle cx="440" cy="104" r="8" fill="#eab867" />
            <text x="112" y="84" fill="#f7dfad" fontSize="11" fontFamily="monospace">IN</text>
            <text x="424" y="84" fill="#f7dfad" fontSize="11" fontFamily="monospace">OUT</text>
            <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
              CABINET 06 CONDUIT PCB · KEEP MIDDLE BRIDGE STRAIGHT ACROSS
            </text>
          </>
        )}
        {id === 'hs_s2e1_scores' && (
          <>
            <text x="280" y="76" textAnchor="middle" fill="#eab867" fontSize="15" fontFamily="monospace" fontWeight="700">
              1986 — DAN — 008660
            </text>
            <text x="280" y="106" textAnchor="middle" fill="#70c7c4" fontSize="15" fontFamily="monospace" fontWeight="700">
              2019 — MAR — 021200
            </text>
            <text x="280" y="136" textAnchor="middle" fill="#9fb0c2" fontSize="13" fontFamily="monospace">
              1953 — E.B — 000033
            </text>
            <text x="20" y="204" fill="#eab867" fontSize="10" fontFamily="monospace">
              IMPOSSIBLE TIMESTAMP LEADERBOARD · CABINET EEPROM
            </text>
          </>
        )}
        {id === 'hs_s2e1_grate' && (
          <>
            {[150, 202, 254, 306, 358, 410].map((gx) => (
              <line key={gx} x1={gx} y1="42" x2={gx} y2="164" stroke="#475966" strokeWidth="7" />
            ))}
            <line x1="120" y1="104" x2="440" y2="104" stroke="#d99b43" strokeWidth="3" />
            <text x="20" y="204" fill="#70c7c4" fontSize="10" fontFamily="monospace">
              1953 SWITCHBOARD TRUNK ROUTED BENEATH ARCADE FLOOR
            </text>
          </>
        )}
      </svg>
    );
  }

  // S2 E2 (2019 Historical Society) & S2 E3 (1953 Substation) & S2 E4 (1953 Archive) & S2 E5 (Null Room)
  if (id.startsWith('hs_s2e')) {
    return (
      <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
        <rect width="560" height="220" fill={pal.bg} />
        <rect x="78" y="24" width="404" height="160" fill={pal.panel} stroke={pal.border} strokeWidth="2" />
        {(id === 'hs_s2e2_cards' || id === 'hs_s2e3_plaques') && (
          <>
            {[1920, 1953, 1986, 2019].map((yr, idx) => (
              <g key={yr} transform={`translate(${104 + idx * 92}, 68)`}>
                <rect x="0" y="0" width="76" height="68" fill="#0d141b" stroke={pal.accent} strokeWidth="1.5" />
                <text x="38" y="40" textAnchor="middle" fill={pal.glow} fontSize="15" fontFamily="monospace" fontWeight="700">
                  {yr}
                </text>
              </g>
            ))}
            <text x="20" y="204" fill={pal.accent} fontSize="10" fontFamily="monospace">
              CHRONOLOGICAL RECURRENCE LOCK · 33-YEAR STEP SEQUENCE
            </text>
          </>
        )}
        {(id === 'hs_s2e2_diary' || id === 'hs_s2e3_lantern' || id === 'hs_s2e4_drawer') && (
          <>
            <rect x="128" y="46" width="304" height="114" fill="#d9cbb0" stroke="#75684e" strokeWidth="1.5" />
            <line x1="150" y1="80" x2="404" y2="80" stroke="#a69779" strokeWidth="1" />
            <line x1="150" y1="106" x2="386" y2="106" stroke="#a69779" strokeWidth="1" />
            <text x="150" y="72" fill="#231c13" fontSize="12" fontFamily="monospace" fontWeight="700">
              {hotspot.title.toUpperCase()}
            </text>
            <text x="150" y="132" fill="#6b2b20" fontSize="11" fontFamily="monospace">
              {hotspot.puzzleClue ?? 'VERIFIED ARCHIVE DOCUMENT · MAREN KELLER'}
            </text>
            <text x="20" y="204" fill={pal.accent} fontSize="10" fontFamily="monospace">
              ARCHIVAL DOCUMENT RECORD · BLACKWOOD FIELD EVIDENCE
            </text>
          </>
        )}
        {id === 'hs_s2e4_frame_a' && (
          <>
            <rect x="128" y="38" width="136" height="132" fill="#171f24" stroke={pal.accent} strokeWidth="2" />
            <rect x="296" y="38" width="136" height="132" fill="#171f24" stroke={pal.accent} strokeWidth="2" />
            <circle cx="196" cy="96" r="24" fill="none" stroke={pal.glow} strokeWidth="2" />
            <circle cx="364" cy="96" r="24" fill="none" stroke={pal.glow} strokeWidth="2" />
            <text x="196" y="148" textAnchor="middle" fill={pal.glow} fontSize="10" fontFamily="monospace">FRAME A · 1953</text>
            <text x="364" y="148" textAnchor="middle" fill={pal.glow} fontSize="10" fontFamily="monospace">FRAME B · 1986</text>
            <text x="20" y="204" fill={pal.accent} fontSize="10" fontFamily="monospace">
              CRESCENT LOCKET MATCH ACROSS THIRTY-THREE YEARS
            </text>
          </>
        )}
        {id === 'hs_s2e5_reel' && (
          <>
            <circle cx="192" cy="104" r="44" fill="#111a1e" stroke={pal.accent} strokeWidth="2.5" />
            <circle cx="368" cy="104" r="44" fill="#111a1e" stroke={pal.accent} strokeWidth="2.5" />
            <line x1="192" y1="60" x2="368" y2="60" stroke={pal.glow} strokeWidth="2" />
            <text x="280" y="110" textAnchor="middle" fill={pal.glow} fontSize="12" fontFamily="monospace">
              ARCADE → ROAD → 1953 → TAPE
            </text>
            <text x="20" y="204" fill={pal.accent} fontSize="10" fontFamily="monospace">
              DANIEL’S SUBJECTIVE THREAD · REEL-TO-REEL PLAYBACK
            </text>
          </>
        )}
        {id === 'hs_s2e5_bell' && (
          <>
            <circle cx="280" cy="104" r="46" fill="none" stroke={pal.glow} strokeWidth="2" opacity="0.4" />
            <circle cx="280" cy="104" r="28" fill="#1b262a" stroke={pal.accent} strokeWidth="2.5" />
            <text x="280" y="109" textAnchor="middle" fill={pal.glow} fontSize="13" fontFamily="monospace">
              02:12 · RING
            </text>
            <text x="20" y="204" fill={pal.accent} fontSize="10" fontFamily="monospace">
              ECHO WITHOUT FRICTION · STANDING RESONANCE CHAMBER
            </text>
          </>
        )}
      </svg>
    );
  }

  // Season 3: 1920, 1953 Clinical Vault, 2019 Relay Bunker, 1920 Origin Chamber
  return (
    <svg viewBox="0 0 560 220" className="h-full w-full" aria-hidden="true">
      <rect width="560" height="220" fill={pal.bg} />
      <ellipse cx="280" cy="110" rx="200" ry="78" fill={pal.accent} opacity="0.09" />
      <rect x="74" y="24" width="412" height="160" fill={pal.panel} stroke={pal.border} strokeWidth="2" />
      {(id === 'hs_s3e1_ledger' || id === 'hs_s3e5_coil') && (
        <>
          <circle cx="176" cy="104" r="34" fill="#0d0905" stroke={pal.accent} strokeWidth="2.5" />
          <circle cx="280" cy="104" r="34" fill="#0d0905" stroke={pal.accent} strokeWidth="2.5" />
          <circle cx="384" cy="104" r="34" fill="#0d0905" stroke={pal.accent} strokeWidth="2.5" />
          <text x="176" y="110" textAnchor="middle" fill={pal.glow} fontSize="16" fontFamily="monospace" fontWeight="700">
            {id === 'hs_s3e1_ledger' ? '3' : '1920'}
          </text>
          <text x="280" y="110" textAnchor="middle" fill={pal.glow} fontSize="16" fontFamily="monospace" fontWeight="700">
            {id === 'hs_s3e1_ledger' ? '6' : '1953'}
          </text>
          <text x="384" y="110" textAnchor="middle" fill={pal.glow} fontSize="16" fontFamily="monospace" fontWeight="700">
            {id === 'hs_s3e1_ledger' ? '9' : '2019'}
          </text>
        </>
      )}
      {id !== 'hs_s3e1_ledger' && id !== 'hs_s3e5_coil' && (
        <>
          <rect x="116" y="48" width="328" height="110" fill="#090e13" stroke={pal.accent} strokeWidth="1.5" />
          <text x="280" y="92" textAnchor="middle" fill={pal.glow} fontSize="15" fontFamily="monospace" fontWeight="700">
            {hotspot.title.toUpperCase()}
          </text>
          <text x="280" y="122" textAnchor="middle" fill={pal.accent} fontSize="11" fontFamily="monospace">
            {hotspot.puzzleClue ? hotspot.puzzleClue.slice(0, 52) : `${year} FIELD ARTIFACT · BLACKWOOD CASE`}
          </text>
        </>
      )}
      <text x="20" y="204" fill={pal.accent} fontSize="10" fontFamily="monospace">
        {year} FORENSIC MACRO SCAN · {hotspot.category} RECORD
      </text>
    </svg>
  );
}

export function HotspotInspectionCloseUp({
  hotspot,
  year = 1986,
  onClose,
  onOpenRadio,
  onOpenCassette,
  extraFooter,
}: HotspotInspectionCloseUpProps) {
  useEffect(() => {
    if (!hotspot) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        soundEngine.playClick();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [hotspot, onClose]);

  if (!hotspot) return null;

  const isRadio = hotspot.id === 'hs_s1e1_radio';
  const isCassette = hotspot.id === 'hs_s1e2_cassette';
  const threeKind: Evidence3DKind | null =
    hotspot.id === 'hs_s1e1_bike'
      ? 'bike'
      : hotspot.id === 'hs_s1e1_radio'
      ? 'radio'
      : hotspot.id === 'hs_s1e1_token'
      ? 'token'
      : hotspot.id === 'hs_s1e1_chalk' ||
        hotspot.id === 'hs_s2e5_chalk' ||
        hotspot.id === 'hs_s1e3_scratch'
      ? 'chalk'
      : hotspot.id === 'hs_s1e2_cassette' ||
        hotspot.id === 'hs_s2e5_reel' ||
        hotspot.id === 'hs_s3e4_voice'
      ? 'cassette'
      : hotspot.id === 'hs_s1e2_map' ||
        hotspot.id === 'hs_s1e5_stub' ||
        hotspot.id === 'hs_s2e2_diary' ||
        hotspot.id === 'hs_s3e1_ledger'
      ? 'notebook'
      : hotspot.id === 'hs_s1e3_carving'
      ? 'key'
      : hotspot.id === 'hs_s1e3_spool' || hotspot.id === 'hs_s3e5_coil'
      ? 'spool'
      : hotspot.id === 'hs_s1e4_pass' || hotspot.id === 'hs_s3e2_tag'
      ? 'pass'
      : hotspot.id === 'hs_s2e3_lantern'
      ? 'flashlight'
      : hotspot.id === 'hs_s2e4_frame_a' ||
        hotspot.id === 'hs_s1e4_plate' ||
        hotspot.id === 'hs_s3e3_xray'
      ? 'negatives'
      : hotspot.id === 'hs_s1e5_watch'
      ? 'compass'
      : null;

  const isCyanCategory = hotspot.category === 'SIGNAL' || isRadio;
  const accentText = isCyanCategory ? 'text-[#7ae6db]' : 'text-[#f2cb7e]';
  const frameAccent = isCyanCategory ? 'border-[#3a6b6e]/80' : 'border-[#4a3e29]/85';

  return (
    <div
      data-stage-ui="true"
      role="dialog"
      aria-label={`Inspecting ${hotspot.title}`}
      className="absolute inset-0 z-45 flex items-center justify-center bg-[#04080e]/78 p-3 backdrop-blur-[2px] sm:p-6"
    >
      <div className="max-h-full w-full max-w-xl overflow-y-auto cockpit-scroll border border-[#324354]/95 bg-[#080d14]/96 shadow-[0_28px_80px_rgba(0,0,0,0.88)]">
        {/* Close-up Macro Artwork or Interactive 3D Object Frame */}
        <div className={`relative h-56 w-full overflow-hidden border-b ${frameAccent} bg-[#05090e] sm:h-64`}>
          {threeKind ? (
            <EvidenceThreeViewer
              kind={threeKind}
              year={year}
              clueCallout={hotspot.puzzleClue}
              fallback={<HotspotMacroArtwork hotspot={hotspot} year={year} />}
            />
          ) : (
            <HotspotMacroArtwork hotspot={hotspot} year={year} />
          )}
        </div>

        {/* Description & Actions */}
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className={`font-mono text-[10px] tracking-[0.2em] ${accentText}`}>
                {hotspot.category} · CLOSE-UP EXAMINATION
              </p>
              <h3 className="mt-0.5 font-display text-2xl font-semibold tracking-tight text-[#f5f8fc]">
                {hotspot.title}
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close inspection"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center border border-[#2c3a4a] bg-[#0c121b] text-[#a5b5c6] transition-colors hover:border-[#f2cb7e] hover:text-[#f5f8fc] focus-visible:outline-2 focus-visible:outline-[#f2cb7e]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="reading-copy-sm leading-relaxed text-[#d7e1ec]">{hotspot.description}</p>

          {hotspot.puzzleClue && (
            <div className="border-l-2 border-[#7ae6db] bg-[#081519]/90 px-3 py-2 font-mono text-[11px] leading-snug text-[#a9f0e8]">
              <span className="text-[#7ae6db]">CLUE LOGGED:</span> {hotspot.puzzleClue}
            </div>
          )}

          {extraFooter}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {isRadio && onOpenRadio && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                  onOpenRadio();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap border border-[#7ae6db]/85 bg-[#0a2126] px-3.5 py-2 font-mono text-[11px] font-semibold text-[#c6faf3] transition-colors hover:bg-[#12343b] focus-visible:outline-2 focus-visible:outline-[#7ae6db]"
              >
                <Radio className="h-3.5 w-3.5" />
                Tune Pocket Radio [R]
              </button>
            )}
            {isCassette && onOpenCassette && (
              <button
                type="button"
                onClick={() => {
                  soundEngine.playClick();
                  onClose();
                  onOpenCassette();
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap border border-[#f2cb7e] bg-[#1e170b] px-3.5 py-2 font-mono text-[11px] font-semibold text-[#fff0cf] transition-colors hover:bg-[#2b200e] focus-visible:outline-2 focus-visible:outline-[#f2cb7e]"
              >
                <Disc className="h-3.5 w-3.5" />
                Open Cassette Deck
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                soundEngine.playClick();
                onClose();
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap bg-[#d99b43] px-4 py-2 font-mono text-[11px] font-semibold tracking-wide text-[#070a0f] transition-colors hover:bg-[#f2cb7e] focus-visible:outline-2 focus-visible:outline-[#f2cb7e]"
            >
              Return to Scene [E]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface EvidenceToastProps {
  toast: { category: string; title: string } | null;
  onDismiss: () => void;
}

export function EvidenceToast({ toast, onDismiss }: EvidenceToastProps) {
  if (!toast) return null;
  return (
    <div
      data-stage-ui="true"
      role="status"
      aria-live="polite"
      className="pointer-events-none flex items-center justify-between gap-3 border-l-2 border-[#f2cb7e] bg-[#080d14]/94 px-3.5 py-2 shadow-2xl"
    >
      <div className="flex items-center gap-2 min-w-0">
        <Sparkles className="h-3.5 w-3.5 shrink-0 text-[#f2cb7e]" />
        <div className="min-w-0">
          <span className="block font-mono text-[9px] tracking-[0.18em] text-[#f2cb7e]">
            {toast.category} LOGGED
          </span>
          <strong className="block truncate text-xs text-[#f2f6fa]">{toast.title}</strong>
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="pointer-events-auto shrink-0 p-1 text-[#8fa0b3] hover:text-[#f5f8fc]"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

interface CarrierSolvedPromptProps {
  visible: boolean;
  onPlayTape: () => void;
  onOpenDecision: () => void;
  onDismiss: () => void;
}

export function CarrierSolvedPrompt({
  visible,
  onPlayTape,
  onOpenDecision,
  onDismiss,
}: CarrierSolvedPromptProps) {
  if (!visible) return null;
  return (
    <div
      data-stage-ui="true"
      role="region"
      aria-label="86.6 FM carrier locked"
      className="pointer-events-auto border border-[#7ae6db]/60 border-l-2 border-l-[#7ae6db] bg-[#071117]/95 px-4 py-3 shadow-[0_20px_50px_rgba(0,0,0,0.8)] space-y-2.5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="block font-mono text-[10px] tracking-[0.2em] text-[#7ae6db]">
            86.6 FM LOCKED · SIGNAL STEADY
          </span>
          <strong className="mt-0.5 block font-display text-lg font-medium leading-snug text-[#f5f8fc]">
            The streetlight dims as Daniel’s micro-loop rises through the static.
          </strong>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss carrier prompt"
          className="p-1 text-[#9fb2c2] hover:text-[#f5f8fc]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onPlayTape();
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap border border-[#f2cb7e]/80 bg-[#1a140a] px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#fff0cf] transition-colors hover:bg-[#281f0e] focus-visible:outline-2 focus-visible:outline-[#f2cb7e]"
        >
          <Disc className="h-3.5 w-3.5 text-[#f2cb7e]" />
          Play Recovered Loop (Tape A)
        </button>
        <button
          type="button"
          onClick={() => {
            soundEngine.playClick();
            onOpenDecision();
          }}
          className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap bg-[#d99b43] px-3.5 py-1.5 font-mono text-[11px] font-semibold text-[#070a0f] transition-colors hover:bg-[#f2cb7e] focus-visible:outline-2 focus-visible:outline-[#f2cb7e]"
        >
          Decide Next Move →
        </button>
      </div>
    </div>
  );
}
