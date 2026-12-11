import { useEffect, useRef, useState } from 'react';
import type { ArcadeGameId } from '../../types/game';
import { soundEngine } from '../../audio/soundEngine';

export type CabinetMedalTier = 'BRONZE' | 'SILVER' | 'GOLD';

interface CabinetTheme {
  accentHex: string;
  trimClass: string;
  marqueeBg: string;
  marqueeBorder: string;
  marqueeTitle: string;
  marqueeGlowHover: string;
  stickColor: string;
  btnAColor: string;
  btnBColor: string;
  floorGlow: string;
  tagline: string;
}

const CABINET_THEMES: Record<ArcadeGameId, CabinetTheme> = {
  maze: {
    accentHex: '#eab867',
    trimClass: 'border-[#c48d39]/75',
    marqueeBg: 'bg-gradient-to-b from-[#33220a] via-[#1c1306] to-[#110c04]',
    marqueeBorder: 'border-[#eab867]/85',
    marqueeTitle: 'text-[#fce3b2]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_22px_rgba(234,184,103,0.45)]',
    stickColor: 'bg-[#eab867]',
    btnAColor: 'bg-[#d99b43]',
    btnBColor: 'bg-[#5ba4a4]',
    floorGlow: 'from-[#eab867]/28 via-[#eab867]/8 to-transparent',
    tagline: '7-STAGE SONAR LABYRINTH',
  },
  runner: {
    accentHex: '#e6a84c',
    trimClass: 'border-[#a9782f]/70',
    marqueeBg: 'bg-gradient-to-b from-[#2f1f09] via-[#191106] to-[#0e0a04]',
    marqueeBorder: 'border-[#d99b43]/80',
    marqueeTitle: 'text-[#f8deb0]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_18px_rgba(217,155,67,0.42)]',
    stickColor: 'bg-[#d99b43]',
    btnAColor: 'bg-[#f4cf8b]',
    btnBColor: 'bg-[#c75a4a]',
    floorGlow: 'from-[#d99b43]/24 via-[#d99b43]/6 to-transparent',
    tagline: 'RIVER ROAD SPRINT',
  },
  breakout: {
    accentHex: '#70c7c4',
    trimClass: 'border-[#458a8a]/70',
    marqueeBg: 'bg-gradient-to-b from-[#0b272c] via-[#07181c] to-[#040d10]',
    marqueeBorder: 'border-[#5ba4a4]/80',
    marqueeTitle: 'text-[#b7f2eb]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_18px_rgba(91,164,164,0.42)]',
    stickColor: 'bg-[#5ba4a4]',
    btnAColor: 'bg-[#9ee0d8]',
    btnBColor: 'bg-[#d99b43]',
    floorGlow: 'from-[#5ba4a4]/24 via-[#5ba4a4]/6 to-transparent',
    tagline: '4-ERA STRATA BREAKER',
  },
  pong: {
    accentHex: '#9ee0d8',
    trimClass: 'border-[#72b5c4]/75',
    marqueeBg: 'bg-gradient-to-b from-[#112433] via-[#0c1622] to-[#1a1308]',
    marqueeBorder: 'border-[#9ee0d8]/85',
    marqueeTitle: 'text-[#eefaff]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_20px_rgba(158,224,216,0.48)]',
    stickColor: 'bg-[#9ee0d8]',
    btnAColor: 'bg-[#f4cf8b]',
    btnBColor: 'bg-[#70c7c4]',
    floorGlow: 'from-[#9ee0d8]/26 via-[#f4cf8b]/8 to-transparent',
    tagline: 'HIGH-VOLTAGE DUEL',
  },
  snake: {
    accentHex: '#6bc497',
    trimClass: 'border-[#468c69]/70',
    marqueeBg: 'bg-gradient-to-b from-[#0c291b] via-[#071810] to-[#040d09]',
    marqueeBorder: 'border-[#6bc497]/80',
    marqueeTitle: 'text-[#c3f5db]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_18px_rgba(107,196,151,0.4)]',
    stickColor: 'bg-[#6bc497]',
    btnAColor: 'bg-[#6bc497]',
    btnBColor: 'bg-[#eab867]',
    floorGlow: 'from-[#6bc497]/22 via-[#6bc497]/6 to-transparent',
    tagline: '33-YEAR LOOP TRAIL',
  },
  fisher: {
    accentHex: '#7eb2d4',
    trimClass: 'border-[#4a7491]/70',
    marqueeBg: 'bg-gradient-to-b from-[#0f2233] via-[#081420] to-[#040a11]',
    marqueeBorder: 'border-[#7eb2d4]/80',
    marqueeTitle: 'text-[#cbe6f8]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_18px_rgba(126,178,212,0.38)]',
    stickColor: 'bg-[#7eb2d4]',
    btnAColor: 'bg-[#9ee0d8]',
    btnBColor: 'bg-[#7eb2d4]',
    floorGlow: 'from-[#7eb2d4]/20 via-[#7eb2d4]/5 to-transparent',
    tagline: 'DEAD-BAND DRIFT',
  },
  defender: {
    accentHex: '#df7867',
    trimClass: 'border-[#9c493c]/75',
    marqueeBg: 'bg-gradient-to-b from-[#331310] via-[#1c0a08] to-[#0f0504]',
    marqueeBorder: 'border-[#c75a4a]/85',
    marqueeTitle: 'text-[#ffd0c7]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_18px_rgba(199,90,74,0.45)]',
    stickColor: 'bg-[#c75a4a]',
    btnAColor: 'bg-[#e87966]',
    btnBColor: 'bg-[#f4cf8b]',
    floorGlow: 'from-[#c75a4a]/24 via-[#c75a4a]/6 to-transparent',
    tagline: 'ASCII CARRIER DEFENSE',
  },
  nullascii: {
    accentHex: '#d5a468',
    trimClass: 'border-[#8a6842]/75',
    marqueeBg: 'bg-gradient-to-b from-[#261a10] via-[#150f09] to-[#0b0805]',
    marqueeBorder: 'border-[#d5a468]/80',
    marqueeTitle: 'text-[#f7e1c2]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_18px_rgba(213,164,104,0.4)]',
    stickColor: 'bg-[#e6eaef]',
    btnAColor: 'bg-[#d99b43]',
    btnBColor: 'bg-[#5ba4a4]',
    floorGlow: 'from-[#d5a468]/20 via-[#d5a468]/6 to-transparent',
    tagline: '4-QUADRANT ECHO TEST',
  },
  drive: {
    accentHex: '#9ee0d8',
    trimClass: 'border-[#5ba4a4]/85',
    marqueeBg: 'bg-gradient-to-b from-[#0a232b] via-[#131820] to-[#261706]',
    marqueeBorder: 'border-[#eab867]/90',
    marqueeTitle: 'text-[#fce7be]',
    marqueeGlowHover: 'group-hover:shadow-[0_0_24px_rgba(158,224,216,0.5)]',
    stickColor: 'bg-[#f4cf8b]',
    btnAColor: 'bg-[#70c7c4]',
    btnBColor: 'bg-[#e87966]',
    floorGlow: 'from-[#70c7c4]/30 via-[#eab867]/12 to-transparent',
    tagline: 'RIVER ROAD · 02:09 AM',
  },
};

const MEDAL_BADGE: Record<CabinetMedalTier, string> = {
  GOLD: 'border-[#f4cf8b] bg-[#2c1f08] text-[#fce7bc]',
  SILVER: 'border-[#b7c6d6] bg-[#16202c] text-[#eaf1f8]',
  BRONZE: 'border-[#c9844f] bg-[#24150b] text-[#f0bb91]',
};

/* Crisp vector mini CRT attract-screen artwork tailored to each game */
function MiniCrtArtwork({ gameId }: { gameId: ArcadeGameId }) {
  switch (gameId) {
    case 'runner':
      return (
        <svg viewBox="0 0 220 118" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="runSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#04070e" />
              <stop offset="100%" stopColor="#14202e" />
            </linearGradient>
            <radialGradient id="runCone" cx="50%" cy="20%" r="80%">
              <stop offset="0%" stopColor="#f4cf8b" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#d99b43" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="220" height="88" fill="url(#runSky)" />
          <rect x="0" y="88" width="220" height="30" fill="#06090f" />
          {/* Moon & radio tower + broadcast arcs */}
          <circle cx="34" cy="24" r="10" fill="#9ee0d8" opacity="0.14" />
          <circle cx="34" cy="24" r="4" fill="#e6f2fa" opacity="0.72" />
          <path d="M168 88 L174 26 L180 88" stroke="#475569" strokeWidth="1.4" fill="none" />
          <circle cx="174" cy="24" r="3" fill="#c75a4a" />
          <path d="M166 19 A10 10 0 0 1 182 19" fill="none" stroke="#9ee0d8" strokeWidth="0.9" opacity="0.4" />
          {/* Dual-tier Blackwood pine ridges */}
          <path d="M0 88 L14 66 L28 88 L42 58 L58 88 L76 68 L92 88 L118 62 L134 88 L156 70 L172 88 L194 60 L212 88 Z" fill="#09111b" />
          <path d="M8 88 L22 54 L36 88 L64 60 L82 88 L128 56 L146 88 L184 54 L204 88 Z" fill="#0d1724" opacity="0.85" />
          {/* Sodium highway lamp + volumetric pool + wet reflection */}
          <path d="M196 88 V44 H204" stroke="#475569" strokeWidth="1.4" fill="none" />
          <polygon points="200,45 178,88 218,88" fill="url(#runCone)" />
          <ellipse cx="198" cy="96" rx="18" ry="4" fill="#d99b43" opacity="0.15" />
          {/* Live 86.6 oscilloscope ground rail */}
          <path d="M0 88 Q18 85 36 88 T72 88 T108 88 T144 88 T180 88 T220 88" fill="none" stroke="#f4cf8b" strokeWidth="1.8" />
          <line x1="12" y1="98" x2="48" y2="98" stroke="#475569" strokeWidth="1.5" />
          <line x1="86" y1="98" x2="128" y2="98" stroke="#475569" strokeWidth="1.5" />
          <line x1="164" y1="98" x2="198" y2="98" stroke="#475569" strokeWidth="1.5" />
          {/* Articulated leaping courier + flowing scarf & wet reflection */}
          <ellipse cx="64" cy="94" rx="8" ry="2.2" fill="#5ba4a4" opacity="0.25" />
          <path d="M36 56 Q46 52 57 52" stroke="#f4cf8b" strokeWidth="2.4" strokeLinecap="round" fill="none" />
          <line x1="60" y1="62" x2="54" y2="71" stroke="#6f8299" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="64" y1="62" x2="70" y2="70" stroke="#e6eaef" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="58,62 60,48 68,48 69,60" fill="#141e2b" stroke="#e6eaef" strokeWidth="1" />
          <circle cx="64" cy="43" r="4.2" fill="#101822" stroke="#e6eaef" strokeWidth="1" />
          <rect x="65" y="41.5" width="4" height="1.8" fill="#f4cf8b" />
          {/* Road flare cone */}
          <polygon points="104,88 112,62 120,88" fill="#c75a4a" />
          <rect x="108.5" y="72" width="7" height="3" fill="#f4cf8b" />
          <circle cx="112" cy="61" r="2.2" fill="#fff0cc" />
          {/* Floating 86.6 crystal prism */}
          <circle cx="152" cy="44" r="9" fill="none" stroke="#9ee0d8" strokeWidth="0.9" opacity="0.55" />
          <polygon points="146,44 152,36 158,44 152,52" fill="#f4cf8b" stroke="#ffffff" strokeWidth="0.9" />
          <rect x="150" y="42" width="4" height="4" fill="#9ee0d8" />
          <text x="12" y="16" fill="#f4cf8b" fontSize="8" fontFamily="monospace" opacity="0.9">86.6 FM · ×3</text>
        </svg>
      );

    case 'breakout':
      return (
        <svg viewBox="0 0 220 118" className="h-full w-full" aria-hidden="true">
          <rect width="220" height="118" fill="#060a10" />
          {/* 4 Era brick strata */}
          {[
            { y: 18, c: '#d99b43', skip: 2 },
            { y: 29, c: '#5ba4a4', skip: 4 },
            { y: 40, c: '#6bc497', skip: 1 },
            { y: 51, c: '#7eb2d4', skip: 3 },
          ].map((row, ri) =>
            Array.from({ length: 6 }, (_, ci) =>
              ci === row.skip && ri > 1 ? null : (
                <rect
                  key={`${ri}-${ci}`}
                  x={18 + ci * 31}
                  y={row.y}
                  width="27"
                  height="8"
                  fill={row.c}
                  opacity={ci === row.skip ? 0.25 : 0.9}
                />
              )
            )
          )}
          {/* Ricochet trail & pulse */}
          <polyline points="118,98 148,68 114,56" fill="none" stroke="#9ee0d8" strokeWidth="1.5" strokeDasharray="3 3" opacity="0.7" />
          <circle cx="114" cy="56" r="5" fill="#9ee0d8" opacity="0.35" />
          <circle cx="114" cy="56" r="2.8" fill="#ffffff" />
          {/* Spark burst */}
          <line x1="114" y1="50" x2="110" y2="44" stroke="#f4cf8b" strokeWidth="1.2" />
          <line x1="119" y1="52" x2="125" y2="47" stroke="#f4cf8b" strokeWidth="1.2" />
          {/* Paddle */}
          <rect x="86" y="100" width="54" height="6" rx="1" fill="#e6eaef" />
          <rect x="90" y="100" width="46" height="2" fill="#9ee0d8" />
          <text x="18" y="12" fill="#9ee0d8" fontSize="7" fontFamily="monospace" opacity="0.8">1920 · 1953 · 1986 · 2019</text>
        </svg>
      );

    case 'pong':
      return (
        <svg viewBox="0 0 220 118" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="pongBg" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#09131d" />
              <stop offset="50%" stopColor="#06090f" />
              <stop offset="100%" stopColor="#140f08" />
            </linearGradient>
          </defs>
          <rect width="220" height="118" fill="url(#pongBg)" />
          {/* Vertical court rails */}
          <line x1="38" y1="8" x2="38" y2="110" stroke="#364a63" strokeWidth="2.5" />
          <line x1="182" y1="8" x2="182" y2="110" stroke="#364a63" strokeWidth="2.5" />
          {/* Center horizontal 02:12 seam */}
          <line x1="38" y1="59" x2="182" y2="59" stroke="#5ba4a4" strokeWidth="1" strokeDasharray="4 4" opacity="0.5" />
          <circle cx="110" cy="59" r="16" fill="none" stroke="#243244" strokeWidth="1.2" />
          {/* Top AI Paddle (2019) */}
          <rect x="78" y="15" width="48" height="6" fill="#5ba4a4" />
          <rect x="80" y="19" width="44" height="2" fill="#9ee0d8" />
          {/* Bottom Player Paddle (1986) + crackle arcs */}
          <rect x="98" y="97" width="52" height="6" fill="#e6eaef" />
          <rect x="100" y="97" width="48" height="2" fill="#f4cf8b" />
          <polyline points="118,97 109,90 114,85" fill="none" stroke="#f4cf8b" strokeWidth="1.4" opacity="0.85" />
          <polyline points="124,97 134,89 129,84" fill="none" stroke="#ffffff" strokeWidth="1.1" opacity="0.9" />
          {/* Right wall zig-zag impact flash */}
          <circle cx="182" cy="44" r="14" fill="#9ee0d8" opacity="0.22" />
          <polyline points="182,28 178,36 184,44 179,52 182,60" fill="none" stroke="#9ee0d8" strokeWidth="2" />
          <polyline points="182,44 168,39 172,46 160,49" fill="none" stroke="#ffffff" strokeWidth="1.2" />
          {/* Lightning bolt ball angled vertically */}
          <circle cx="118" cy="57" r="18" fill="#f4cf8b" opacity="0.18" />
          <polyline
            points="132,37 119,49 126,54 111,66 118,71 105,82"
            fill="none"
            stroke="#f4cf8b"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.5"
          />
          <polyline
            points="132,37 119,49 126,54 111,66 118,71 105,82"
            fill="none"
            stroke="#ffffff"
            strokeWidth="2.1"
            strokeLinecap="round"
          />
          {/* Mini side score glyphs */}
          <text x="19" y="34" textAnchor="middle" fill="#9ee0d8" fontSize="13" fontFamily="monospace" fontWeight="bold" opacity="0.8">2</text>
          <text x="19" y="95" textAnchor="middle" fill="#f4cf8b" fontSize="13" fontFamily="monospace" fontWeight="bold">4</text>
          <text x="201" y="62" textAnchor="middle" fill="#f4cf8b" fontSize="7" fontFamily="monospace" opacity="0.8">kV</text>
        </svg>
      );

    case 'snake':
      return (
        <svg viewBox="0 0 220 118" className="h-full w-full" aria-hidden="true">
          <rect width="220" height="118" fill="#050b08" />
          {/* Subtle era watermark & grid */}
          <text x="110" y="68" textAnchor="middle" fill="#6bc497" fontSize="34" fontFamily="monospace" fontWeight="bold" opacity="0.08">1986</text>
          {Array.from({ length: 11 }, (_, i) => (
            <line key={`v${i}`} x1={i * 22} y1="0" x2={i * 22} y2="118" stroke="#102419" strokeWidth="1" />
          ))}
          {Array.from({ length: 6 }, (_, i) => (
            <line key={`h${i}`} x1="0" y1={i * 22} x2="220" y2={i * 22} stroke="#102419" strokeWidth="1" />
          ))}
          {/* Connected glowing cyber-serpent spine */}
          <polyline
            points="53,75 75,75 75,53 119,53 119,75 141,75"
            fill="none"
            stroke="#5ba4a4"
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
            opacity="0.55"
          />
          {[
            [44, 66, 0.42],
            [66, 66, 0.55],
            [66, 44, 0.65],
            [88, 44, 0.76],
            [110, 44, 0.86],
            [110, 66, 0.92],
            [132, 66, 1],
          ].map(([x, y, op], i) => (
            <rect
              key={i}
              x={x + 2}
              y={y + 2}
              width="18"
              height="18"
              rx={i === 6 ? '5' : '3'}
              fill={i === 6 ? '#f4cf8b' : '#9ee0d8'}
              opacity={op}
            />
          ))}
          {/* Target year node + reticle arc */}
          <circle cx="187" cy="77" r="12" fill="none" stroke="#f4cf8b" strokeWidth="1" opacity="0.55" />
          <rect x="178" y="68" width="18" height="18" rx="4" fill="#d99b43" opacity="0.25" />
          <circle cx="187" cy="77" r="5" fill="#f4cf8b" />
          <text x="187" y="58" textAnchor="middle" fill="#f4cf8b" fontSize="8" fontFamily="monospace">1986</text>
          <text x="12" y="16" fill="#6bc497" fontSize="8" fontFamily="monospace" opacity="0.85">LOOP LEN: 07</text>
        </svg>
      );

    case 'fisher':
      return (
        <svg viewBox="0 0 220 118" className="h-full w-full" aria-hidden="true">
          <rect width="220" height="118" fill="#050b12" />
          {/* Ambient drifting FM wave */}
          <path d="M0 58 Q28 34 55 58 T110 58 T165 58 T220 58" fill="none" stroke="#2f5670" strokeWidth="1.5" />
          <path d="M0 64 Q28 46 55 64 T110 64 T165 64 T220 64" fill="none" stroke="#7eb2d4" strokeWidth="1.2" opacity="0.6" />
          {/* Quiet broadcast band */}
          <rect x="84" y="20" width="52" height="78" fill="#5ba4a4" opacity="0.16" />
          <line x1="84" y1="20" x2="84" y2="98" stroke="#9ee0d8" strokeWidth="1.5" />
          <line x1="136" y1="20" x2="136" y2="98" stroke="#9ee0d8" strokeWidth="1.5" />
          {/* Floating warm carrier echo */}
          <circle cx="110" cy="56" r="14" fill="#f4cf8b" opacity="0.22" />
          <circle cx="110" cy="56" r="5" fill="#f4cf8b" />
          {/* Bracket lock */}
          <rect x="92" y="90" width="36" height="5" fill="#9ee0d8" />
          <text x="110" y="14" textAnchor="middle" fill="#9ee0d8" fontSize="7.5" fontFamily="monospace">QUIET BAND · 86.6</text>
        </svg>
      );

    case 'defender':
      return (
        <svg viewBox="0 0 220 118" className="h-full w-full" aria-hidden="true">
          <rect width="220" height="118" fill="#090506" />
          {/* Framed holographic ASCII invaders */}
          {[32, 72, 112, 152, 188].map((x, i) => (
            <g key={`r1-${i}`}>
              <rect x={x - 14} y="18" width="28" height="14" fill="#c75a4a" opacity="0.12" stroke="#df7867" strokeWidth="0.6" />
              <text x={x} y="29" textAnchor="middle" fill="#df7867" fontSize="10" fontFamily="monospace" fontWeight="bold">
                [X]
              </text>
            </g>
          ))}
          {[52, 92, 132, 172].map((x, i) => (
            <g key={`r2-${i}`}>
              <rect x={x - 13} y="38" width="26" height="13" fill="#f4cf8b" opacity="0.1" stroke="#f4cf8b" strokeWidth="0.5" />
              <text x={x} y="48" textAnchor="middle" fill="#f4cf8b" fontSize="9.5" fontFamily="monospace">
                &lt;*&gt;
              </text>
            </g>
          ))}
          {/* Explosion spark & aim trace */}
          <line x1="132" y1="53" x2="132" y2="86" stroke="#9ee0d8" strokeWidth="0.8" strokeDasharray="3 3" opacity="0.4" />
          <circle cx="132" cy="45" r="10" fill="#e87966" opacity="0.3" />
          {/* Twin-rail laser beam */}
          <line x1="132" y1="53" x2="132" y2="92" stroke="#9ee0d8" strokeWidth="3.2" opacity="0.5" />
          <line x1="132" y1="53" x2="132" y2="92" stroke="#ffffff" strokeWidth="1.2" />
          {/* Relay dish turret */}
          <path d="M118 96 A16 16 0 0 1 146 96" fill="none" stroke="#f4cf8b" strokeWidth="1.2" opacity="0.65" />
          <polygon points="120,104 132,90 144,104" fill="#e6eaef" />
          <rect x="130" y="88" width="4" height="5" fill="#f4cf8b" />
          <line x1="0" y1="106" x2="220" y2="106" stroke="#5ba4a4" strokeWidth="1.6" opacity="0.7" />
          <text x="12" y="14" fill="#ffd0c7" fontSize="7.5" fontFamily="monospace" opacity="0.85">WAVE 02 · SHIELD OK</text>
        </svg>
      );

    case 'nullascii':
      return (
        <svg viewBox="0 0 220 118" className="h-full w-full" aria-hidden="true">
          <rect width="220" height="118" fill="#080706" />
          {/* Conduit lines to central node */}
          <line x1="69" y1="36" x2="110" y2="59" stroke="#f4cf8b" strokeWidth="1.5" opacity="0.75" />
          <line x1="151" y1="36" x2="110" y2="59" stroke="#2f3f52" strokeWidth="1" />
          <line x1="69" y1="82" x2="110" y2="59" stroke="#2f3f52" strokeWidth="1" />
          <line x1="151" y1="82" x2="110" y2="59" stroke="#5ba4a4" strokeWidth="1.3" opacity="0.7" />
          {/* 4 Chamber quadrants */}
          <rect x="34" y="16" width="70" height="39" rx="3" fill="#2a1f0f" stroke="#f4cf8b" strokeWidth="2" />
          <rect x="116" y="16" width="70" height="39" rx="3" fill="#0e1419" stroke="#2f3f52" strokeWidth="1.2" />
          <rect x="34" y="63" width="70" height="39" rx="3" fill="#0e1419" stroke="#2f3f52" strokeWidth="1.2" />
          <rect x="116" y="63" width="70" height="39" rx="3" fill="#0c2123" stroke="#5ba4a4" strokeWidth="1.6" />
          <text x="69" y="39" textAnchor="middle" fill="#fce3b2" fontSize="11" fontFamily="monospace" fontWeight="bold">1920</text>
          <text x="151" y="39" textAnchor="middle" fill="#64748b" fontSize="11" fontFamily="monospace">1953</text>
          <text x="69" y="86" textAnchor="middle" fill="#64748b" fontSize="11" fontFamily="monospace">1986</text>
          <text x="151" y="86" textAnchor="middle" fill="#9ee0d8" fontSize="11" fontFamily="monospace">2019</text>
          {/* Center 86.6 node */}
          <circle cx="110" cy="59" r="9" fill="#090e16" stroke="#f4cf8b" strokeWidth="1.2" />
          <polygon points="110,54 115,59 110,64 105,59" fill="#f4cf8b" />
        </svg>
      );

    case 'maze':
    default:
      return (
        <svg viewBox="0 0 280 154" className="h-full w-full" aria-hidden="true">
          <rect width="280" height="154" fill="#05080c" />
          {/* Maze walls */}
          <g stroke="#2a3a4d" strokeWidth="4" strokeLinecap="square" fill="none">
            <rect x="16" y="14" width="248" height="126" stroke="#3c4f66" />
            <path d="M52 14 V62 H92" />
            <path d="M52 94 V140" />
            <path d="M122 14 V44 H172 V84" />
            <path d="M92 94 H146 V140" />
            <path d="M172 110 H232 V52 H208" />
            <path d="M210 14 V34" />
          </g>
          {/* Sonar pulse rings around player */}
          <circle cx="82" cy="74" r="24" fill="#d99b43" opacity="0.12" />
          <circle cx="82" cy="74" r="42" fill="none" stroke="#eab867" strokeWidth="1.2" opacity="0.45" strokeDasharray="4 3" />
          <circle cx="82" cy="74" r="64" fill="none" stroke="#5ba4a4" strokeWidth="1" opacity="0.28" />
          {/* Breadcrumb path */}
          <circle cx="34" cy="34" r="2.2" fill="#d99b43" opacity="0.45" />
          <circle cx="34" cy="54" r="2.2" fill="#d99b43" opacity="0.6" />
          <circle cx="54" cy="74" r="2.2" fill="#d99b43" opacity="0.75" />
          {/* Player */}
          <circle cx="82" cy="74" r="5" fill="#f4cf8b" />
          <circle cx="82" cy="74" r="2.2" fill="#ffffff" />
          {/* Chaser echo */}
          <circle cx="192" cy="38" r="7" fill="#c75a4a" opacity="0.28" />
          <text x="192" y="41" textAnchor="middle" fill="#e87966" fontSize="9" fontFamily="monospace" fontWeight="bold">?</text>
          {/* Glowing 86.6 Exit */}
          <rect x="234" y="114" width="22" height="18" fill="#5ba4a4" opacity="0.25" stroke="#9ee0d8" strokeWidth="1.4" />
          <text x="245" y="126" textAnchor="middle" fill="#9ee0d8" fontSize="7.5" fontFamily="monospace" fontWeight="bold">86.6</text>
          {/* Overlay HUD */}
          <text x="24" y="131" fill="#eab867" fontSize="8" fontFamily="monospace">SONAR: READY</text>
        </svg>
      );

    case 'drive':
      return (
        <svg viewBox="0 0 280 158" className="h-full w-full" aria-hidden="true">
          <defs>
            <linearGradient id="drvSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#040810" />
              <stop offset="100%" stopColor="#10202b" />
            </linearGradient>
            <linearGradient id="drvBeam" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#ffe194" stopOpacity="0.48" />
              <stop offset="100%" stopColor="#eab867" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect width="280" height="68" fill="url(#drvSky)" />
          <rect y="68" width="280" height="90" fill="#060c13" />
          {/* Moon & radio tower */}
          <circle cx="58" cy="26" r="14" fill="#9cc4d8" opacity="0.14" />
          <circle cx="58" cy="26" r="5" fill="#e6f2fa" opacity="0.7" />
          <path d="M204 68 L210 26 L216 68" fill="none" stroke="#243547" strokeWidth="1.2" />
          <circle cx="210" cy="25" r="2.2" fill="#ff6a56" />
          {/* Winding wet road */}
          <polygon points="128,68 152,68 242,158 38,158" fill="#141b25" />
          <line x1="130" y1="68" x2="46" y2="158" stroke="#9fb8cd" strokeWidth="1.2" opacity="0.55" />
          <line x1="150" y1="68" x2="234" y2="158" stroke="#9fb8cd" strokeWidth="1.2" opacity="0.55" />
          <line x1="140" y1="74" x2="140" y2="158" stroke="#e8ac4e" strokeWidth="1.8" strokeDasharray="8 7" opacity="0.8" />
          {/* Pine silhouettes */}
          <polygon points="34,116 48,66 62,116" fill="#08121a" />
          <polygon points="68,94 78,56 88,94" fill="#0a1620" />
          <polygon points="218,118 234,64 250,118" fill="#08121a" />
          <polygon points="190,94 200,56 210,94" fill="#0a1620" />
          {/* Headlight cones */}
          <polygon points="124,126 76,68 142,68 134,126" fill="url(#drvBeam)" />
          <polygon points="146,126 138,68 204,68 156,126" fill="url(#drvBeam)" />
          {/* Floating 86.6 FM radio fragment */}
          <polygon points="154,84 162,92 154,100 146,92" fill="#0c1c24" stroke="#9ee0d8" strokeWidth="1.5" />
          <circle cx="154" cy="92" r="11" fill="none" stroke="#9ee0d8" strokeWidth="0.8" opacity="0.55" />
          {/* 1986 Coupe rear */}
          <rect x="114" y="126" width="52" height="16" rx="2" fill="#1c2635" stroke="#5c718c" strokeWidth="1" />
          <polygon points="121,126 126,115 154,115 159,126" fill="#121a25" stroke="#4a5d75" strokeWidth="1" />
          <rect x="117" y="130" width="12" height="4.5" fill="#e84938" />
          <rect x="151" y="130" width="12" height="4.5" fill="#e84938" />
          <rect x="134" y="131" width="12" height="4" fill="#231f14" stroke="#d99b43" strokeWidth="0.7" />
          <text x="14" y="150" fill="#9ee0d8" fontSize="7.5" fontFamily="monospace">02:09 AM · 86.6 FM</text>
        </svg>
      );
  }
}

interface ArcadeCabinetCardProps {
  id: ArcadeGameId;
  num: string;
  title: string;
  difficulty: 'NORMAL' | 'HARD' | 'RELAX' | 'FLAGSHIP';
  duration: string;
  blurb: string;
  controlHint?: string;
  bestScore: number;
  medal: CabinetMedalTier | null;
  rivalName: string;
  rivalScore: number;
  formatScore: (n: number) => string;
  symbolGlyph?: string;
  symbolFound?: boolean;
  onPlay: () => void;
}

export function ArcadeCabinetCard({
  id,
  num,
  title,
  difficulty,
  duration,
  blurb,
  controlHint,
  bestScore,
  medal,
  rivalName,
  rivalScore,
  formatScore,
  symbolGlyph,
  symbolFound,
  onPlay,
}: ArcadeCabinetCardProps) {
  const theme = CABINET_THEMES[id];
  const beatRival = bestScore >= rivalScore;
  const [expanded, setExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const blurbRef = useRef<HTMLParagraphElement | null>(null);

  useEffect(() => {
    if (expanded) return;
    const el = blurbRef.current;
    if (!el) return;
    const measure = () => {
      setIsOverflowing(el.scrollHeight > el.clientHeight + 1.5);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [blurb, expanded]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onPlay}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onPlay();
        }
      }}
      aria-label={`Play Cabinet ${num}: ${title}`}
      className="group relative flex cursor-pointer flex-col items-stretch text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#eab867]"
    >
      {/* 1. CABINET CROWN & BACKLIT MARQUEE LIGHTBOX */}
      <div className="relative mx-1 rounded-t-md border-x-2 border-t-2 border-[#394557] bg-[#131922] px-1.5 pt-1.5 pb-1 shadow-[inset_0_2px_0_rgba(255,255,255,0.08)]">
        {/* Colored T-molding top accent stripe */}
        <div
          className={`absolute inset-x-0 top-0 h-[3px] rounded-t-sm opacity-85 transition-opacity group-hover:opacity-100 ${theme.stickColor}`}
          aria-hidden="true"
        />
        {/* Glowing acrylic marquee */}
        <div
          className={`relative overflow-hidden border px-2 py-2 text-center transition-shadow duration-200 ${theme.marqueeBg} ${theme.marqueeBorder} ${theme.marqueeGlowHover}`}
        >
          {/* Subtle glass diagonal sheen */}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-white/10 via-transparent to-black/35"
            aria-hidden="true"
          />
          <div className="relative flex items-center justify-between gap-1 font-mono text-[10px] leading-none">
            <span className="flex items-center gap-1 text-[#c8d4e3]">
              <span>CAB {num}</span>
              {symbolFound && symbolGlyph && (
                <span
                  className="border border-[#eab867]/75 bg-[#2a1d08] px-1 text-[10px] font-bold text-[#fce3b2]"
                  title={`Cabinet 09 hidden symbol logged: ${symbolGlyph}`}
                >
                  {symbolGlyph}
                </span>
              )}
            </span>
            <span className="flex items-center gap-1">
              {medal && (
                <span className={`border px-1 py-0 text-[10px] font-bold leading-tight ${MEDAL_BADGE[medal]}`}>
                  {medal[0]}
                </span>
              )}
              <span
                className={
                  difficulty === 'HARD'
                    ? 'font-semibold text-[#ff9f8f]'
                    : difficulty === 'RELAX'
                    ? 'font-semibold text-[#8fe2dc]'
                    : 'font-semibold text-[#f8d796]'
                }
              >
                {difficulty}
              </span>
            </span>
          </div>
          <strong
            className={`relative mt-1 block truncate font-display text-base font-bold tracking-wide drop-shadow-[0_1px_8px_rgba(0,0,0,0.9)] ${theme.marqueeTitle}`}
          >
            {title}
          </strong>
          <span className="relative block truncate font-mono text-[10px] tracking-[0.14em] text-[#b4c2d1]/85">
            {theme.tagline}
          </span>
        </div>

        {/* Speaker grille louver bar */}
        <div
          className="mt-1 flex items-center justify-between gap-2 px-2 py-0.5"
          aria-hidden="true"
        >
          <div className="flex flex-1 gap-[3px]">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className="h-1 flex-1 bg-[#06090d] shadow-[0_1px_0_rgba(255,255,255,0.05)]" />
            ))}
          </div>
          <span className="h-1.5 w-1.5 rounded-full bg-[#6bc497] shadow-[0_0_6px_#6bc497]" />
          <div className="flex flex-1 gap-[3px]">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className="h-1 flex-1 bg-[#06090d] shadow-[0_1px_0_rgba(255,255,255,0.05)]" />
            ))}
          </div>
        </div>
      </div>

      {/* 2. UPPER CHASSIS + RECESSED CURVED CRT MONITOR */}
      <div className={`relative mx-2 border-x-2 bg-[#10151e] px-2.5 pt-2 pb-2.5 shadow-[inset_0_10px_18px_rgba(0,0,0,0.65)] ${theme.trimClass}`}>
        {/* Outer molded dark bezel */}
        <div className="rounded-sm border border-[#2a3545] bg-[#06080c] p-1.5 shadow-[inset_0_0_14px_rgba(0,0,0,0.95)]">
          {/* Curved CRT tube screen */}
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[6px] border border-[#273647] bg-[#05070b] shadow-[inset_0_0_18px_rgba(0,0,0,0.85)]">
            <MiniCrtArtwork gameId={id} />
            {/* CRT scanlines */}
            <div
              className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.28)_0px,rgba(0,0,0,0.28)_1px,transparent_1px,transparent_3px)]"
              aria-hidden="true"
            />
            {/* Glass tube reflection highlight */}
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.11]"
              aria-hidden="true"
            />
            {/* Duration corner chip */}
            <span className="pointer-events-none absolute right-1.5 bottom-1 bg-[#05070b]/85 px-1 font-mono text-[10px] text-[#b4c2d1]">
              {duration}
            </span>
          </div>
        </div>

        {/* Instruction card strip under glass (outer wrapper keeps uniform height so line-clamp never slices line 3) */}
        <div className="mt-2 flex min-h-[4.2rem] flex-col justify-between gap-1 rounded-[2px] border border-[#1d2735]/80 bg-[#080c12]/80 px-2 py-1.5">
          <p
            ref={blurbRef}
            className={`text-[11px] leading-[1.42] text-[#b8c5d4] ${expanded ? '' : 'line-clamp-2'}`}
          >
            {blurb}
          </p>
          {expanded && controlHint && (
            <p className="border-t border-[#1c2633] pt-1 font-mono text-[10px] leading-snug text-[#9ee0d8]">
              {controlHint}
            </p>
          )}
          {(isOverflowing || expanded) && (
            <div className="flex justify-end">
              <button
                type="button"
                aria-expanded={expanded}
                onClick={(e) => {
                  e.stopPropagation();
                  soundEngine.playClick();
                  setExpanded((v) => !v);
                }}
                onKeyDown={(e) => e.stopPropagation()}
                className="font-mono text-[10px] font-semibold tracking-wider text-[#f4cf8b] underline decoration-[#d99b43]/50 underline-offset-2 hover:text-white hover:decoration-[#f4cf8b]"
              >
                {expanded ? 'See less ▴' : 'See more ▾'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3. PROJECTING ANGLED CONTROL DECK (JOYSTICK + TACTILE BUTTONS) */}
      <div className="relative z-10 border-2 border-[#3b4759] bg-gradient-to-b from-[#1e2633] via-[#151c27] to-[#0d121a] px-3 py-2 shadow-[0_6px_12px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.14)]">
        <div className="flex items-center justify-between gap-2">
          {/* Left: Bat/Ball-top Joystick */}
          <div className="relative flex items-center gap-1.5" aria-hidden="true">
            <div className="relative flex h-6 w-6 items-center justify-center rounded-full border border-[#3c4a5e] bg-[#090d13] shadow-[inset_0_2px_4px_rgba(0,0,0,0.9)]">
              <span className="h-2.5 w-1 -translate-y-1 bg-[#9fb0c2] transition-transform duration-150 group-hover:rotate-12" />
              <span
                className={`absolute -top-1 h-3 w-3 rounded-full shadow-[0_2px_4px_rgba(0,0,0,0.8),inset_-1px_-1px_2px_rgba(0,0,0,0.45)] transition-transform duration-150 group-hover:translate-x-0.5 ${theme.stickColor}`}
              />
            </div>
            <span className="h-1.5 w-1.5 rounded-full bg-[#e6eaef]/80 shadow-[0_1px_0_#000]" title="1P Start" />
          </div>

          {/* Center: Score / Rival Plate */}
          <div className="min-w-0 flex-1 border border-[#2a3545] bg-[#070a0f] px-2 py-0.5 text-center font-mono tabular-nums">
            <div className="truncate text-[10px] font-semibold text-[#f4cf8b]">
              HI {formatScore(bestScore)}
            </div>
            <div className="truncate text-[10px] text-[#8ea0b5]">
              {beatRival ? (
                <span className="text-[#6bc497]">✓ {rivalName}</span>
              ) : (
                <span>
                  {rivalName} {formatScore(rivalScore)}
                </span>
              )}
            </div>
          </div>

          {/* Right: Concave Arcade Pushbuttons */}
          <div className="flex items-center gap-1" aria-hidden="true">
            <span
              className={`h-3.5 w-3.5 rounded-full border border-black/60 shadow-[0_2px_0_#05070b,inset_0_1px_2px_rgba(255,255,255,0.45)] transition-transform group-hover:translate-y-[1px] ${theme.btnAColor}`}
            />
            <span
              className={`h-3.5 w-3.5 -translate-y-0.5 rounded-full border border-black/60 shadow-[0_2px_0_#05070b,inset_0_1px_2px_rgba(255,255,255,0.4)] ${theme.btnBColor}`}
            />
          </div>
        </div>
        {/* Front T-molding lip */}
        <div
          className="mt-1.5 h-[2px] w-full bg-gradient-to-r from-[#2c3849] via-[#5c6d82] to-[#2c3849] opacity-70"
          aria-hidden="true"
        />
      </div>

      {/* 4. LOWER STEEL BASE & ILLUMINATED COIN DOOR */}
      <div className="relative mx-2 rounded-b-sm border-x-2 border-b-4 border-[#273140] border-b-[#07090d] bg-gradient-to-b from-[#0b0f16] to-[#07090e] px-2.5 py-2 shadow-[inset_0_8px_12px_rgba(0,0,0,0.75)]">
        <div className="flex items-center justify-between gap-2 border border-[#1f2937] bg-[#080c12] px-2 py-1.5">
          {/* Twin glowing 25¢ coin-reject lamps */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <span className="inline-flex h-4 w-5 items-center justify-center border border-[#d99b43]/75 bg-[#36160b] font-mono text-[10px] font-bold leading-none text-[#f8c47a] shadow-[0_0_8px_rgba(217,115,67,0.45)]">
              25
            </span>
            <span className="inline-flex h-4 w-5 items-center justify-center border border-[#c75a4a]/65 bg-[#2a110a] font-mono text-[10px] font-bold leading-none text-[#f59d8d] shadow-[0_0_6px_rgba(199,90,74,0.35)]">
              25
            </span>
            <span className="ml-0.5 h-2.5 w-2.5 rounded-full border border-[#3a4658] bg-[#161e29]" />
          </div>

          <span className="font-mono text-[10px] font-semibold tracking-wider text-[#f4cf8b] transition-colors group-hover:text-white">
            PLAY →
          </span>
        </div>
      </div>

      {/* Subtle ambient phosphor pool on the arcade floor */}
      <div
        className={`pointer-events-none mx-4 h-2 bg-gradient-to-b opacity-55 transition-opacity group-hover:opacity-100 ${theme.floorGlow}`}
        aria-hidden="true"
      />
    </div>
  );
}

interface FlagshipMazeCabinetProps {
  bestScore: number;
  mazeMaxStage: number;
  medal: CabinetMedalTier | null;
  rivalName: string;
  rivalScore: number;
  formatScore: (n: number) => string;
  symbolFound?: boolean;
  onPlay: () => void;
}

export function FlagshipMazeCabinet({
  bestScore,
  mazeMaxStage,
  medal,
  rivalName,
  rivalScore,
  formatScore,
  symbolFound,
  onPlay,
}: FlagshipMazeCabinetProps) {
  const beatRival = bestScore >= rivalScore;

  return (
    <section className="group relative shrink-0">
      {/* Wide-Body Deluxe Cabinet Crown & Backlit Marquee */}
      <div className="relative mx-1 rounded-t-md border-x-2 border-t-2 border-[#6e5225] bg-[#16120b] px-2 pt-1.5 pb-1 shadow-[inset_0_2px_0_rgba(244,207,139,0.2)]">
        <div
          className="absolute inset-x-0 top-0 h-[3px] rounded-t-sm bg-gradient-to-r from-[#d99b43] via-[#f7dfad] to-[#5ba4a4]"
          aria-hidden="true"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-2 overflow-hidden border border-[#eab867]/85 bg-gradient-to-r from-[#2c1d07] via-[#1c1306] to-[#0c1d21] px-3 py-1.5 shadow-[0_0_18px_rgba(217,155,67,0.22)]">
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/10 to-black/30"
            aria-hidden="true"
          />
          <div className="relative flex flex-wrap items-center gap-2 font-mono text-[10px] font-semibold tracking-[0.16em]">
            <span className="border border-[#eab867]/80 bg-[#2d1e07] px-1.5 py-0.5 text-[#fce3b2]">
              CABINET 06 · FLAGSHIP
            </span>
            <span className="text-[#f4cf8b]">BLACKWOOD PROTOCOL · 7 STAGES</span>
            {medal && (
              <span className={`border px-1.5 py-0.5 leading-none ${MEDAL_BADGE[medal]}`}>
                {medal}
              </span>
            )}
            {symbolFound && (
              <span
                className="border border-[#eab867]/80 bg-[#2a1d08] px-1.5 py-0.5 leading-none text-[#fce3b2]"
                title="Cabinet 09 hidden symbol logged: △"
              >
                △ LOGGED
              </span>
            )}
          </div>
          <span className="relative font-mono text-[10px] tracking-widest text-[#9ee0d8]">
            UNPLUGGED · WARM TO TOUCH
          </span>
        </div>
      </div>

      {/* Main Recessed Deluxe Cabinet Body */}
      <div className="relative mx-2 grid min-w-0 gap-4 border-x-2 border-[#5c4520] bg-gradient-to-b from-[#111319] to-[#0a0d13] p-3.5 shadow-[inset_0_10px_22px_rgba(0,0,0,0.7)] sm:p-4 lg:grid-cols-[minmax(0,1fr)_296px] lg:items-center">
        <div className="min-w-0 space-y-2.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f8f5ef] sm:text-3xl">
              BLACKWOOD MAZE
            </h2>
            <span className="font-mono text-[11px] tabular-nums text-[#b4c2d1]">
              BEST <strong className="text-[#f4cf8b]">{formatScore(bestScore)}</strong> · STAGE{' '}
              <strong className="text-[#e6eaef]">{mazeMaxStage}/7</strong> ·{' '}
              {beatRival ? (
                <span className="text-[#6bc497]">✓ {rivalName}</span>
              ) : (
                <span>
                  RIVAL {rivalName} {formatScore(rivalScore)}
                </span>
              )}
            </span>
          </div>
          <p className="max-w-2xl text-xs leading-relaxed text-[#cbd5e1]">
            A seven-stage procedural forest run built around lantern fog, breadcrumb trails, false
            compass echoes, sonar pulse waves, shifting walls, and a heartbeat final pursuit.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-0.5">
            <button
              type="button"
              onClick={onPlay}
              className="border border-[#f7dfad] bg-[#d99b43] px-5 py-2 font-mono text-xs font-bold tracking-widest text-[#07090d] shadow-[0_0_14px_rgba(217,155,67,0.3)] transition-colors hover:bg-[#f0c06c]"
            >
              INSERT TOKEN · ENTER BLACKWOOD
            </button>
            {/* Mini glowing 25¢ deluxe slot */}
            <div className="hidden items-center gap-1.5 border border-[#2c3645] bg-[#070a0f] px-2 py-1 sm:inline-flex" aria-hidden="true">
              <span className="inline-flex h-4 w-5 items-center justify-center border border-[#d99b43]/80 bg-[#36160b] font-mono text-[10px] font-bold leading-none text-[#f8c47a] shadow-[0_0_8px_rgba(217,115,67,0.45)]">
                25
              </span>
              <span className="font-mono text-[10px] text-[#9ee0d8]">FREE PLAY · 0212 CR</span>
            </div>
          </div>
        </div>

        {/* Recessed Curved Flagship CRT Monitor */}
        <button
          type="button"
          onClick={onPlay}
          aria-label="Launch Blackwood Maze cabinet"
          className="hidden rounded-sm border border-[#3a3326] bg-[#05070a] p-1.5 text-left shadow-[inset_0_0_16px_rgba(0,0,0,0.95)] transition-colors hover:border-[#eab867] lg:block"
        >
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[7px] border border-[#2c3a4b] bg-[#04060a]">
            <MiniCrtArtwork gameId="maze" />
            <div
              className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.26)_0px,rgba(0,0,0,0.26)_1px,transparent_1px,transparent_3px)]"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.03] to-white/[0.12]"
              aria-hidden="true"
            />
          </div>
        </button>
      </div>

      {/* Deluxe Control Shelf Trim */}
      <div
        className="flex items-center justify-between border-2 border-[#463a26] bg-gradient-to-b from-[#1f1c16] to-[#101218] px-4 py-1.5 shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
        aria-hidden="true"
      >
        <div className="flex items-center gap-3">
          <div className="relative flex h-5 w-5 items-center justify-center rounded-full border border-[#4c402c] bg-[#080b10]">
            <span className="h-2.5 w-2.5 rounded-full bg-[#eab867] shadow-[0_0_6px_rgba(234,184,103,0.6)]" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-[#d99b43] shadow-[0_1px_0_#000]" />
            <span className="h-3 w-3 rounded-full bg-[#5ba4a4] shadow-[0_1px_0_#000]" />
            <span className="h-3 w-3 rounded-full bg-[#e6eaef] shadow-[0_1px_0_#000]" />
          </div>
        </div>
        <span className="font-mono text-[10px] tracking-[0.2em] text-[#9fb0c2]">
          ARROWS / WASD · SPACE = SONAR PULSE
        </span>
        <div className="hidden items-center gap-1.5 sm:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-[#6bc497] shadow-[0_0_6px_#6bc497]" />
          <span className="font-mono text-[10px] text-[#6bc497]">CARRIER LOCK</span>
        </div>
      </div>
    </section>
  );
}

/* ========================= UNPLUGGED MYSTERIOUS CABINET 09 ========================= */
interface UnpluggedCabinet09CardProps {
  symbolsFound: number;
  txFound: number;
  flickerCaptured: boolean;
  onInspect: (caughtLiveFlicker: boolean) => void;
}

export function UnpluggedCabinet09Card({
  symbolsFound,
  txFound,
  flickerCaptured,
  onInspect,
}: UnpluggedCabinet09CardProps) {
  const [flickering, setFlickering] = useState(false);

  // Autonomous periodic CRT flicker despite being unplugged (respects reduced motion)
  useEffect(() => {
    const reduced =
      typeof document !== 'undefined' &&
      (document.documentElement.dataset.reducedMotion === 'true' ||
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    if (reduced) return;

    const timers: number[] = [];
    const triggerBurst = () => {
      setFlickering(true);
      timers.push(window.setTimeout(() => setFlickering(false), 180));
      timers.push(window.setTimeout(() => setFlickering(true), 300));
      timers.push(window.setTimeout(() => setFlickering(false), 1450));
    };

    // Initial eerie flicker after a short moment on the floor, then every ~6.4s
    timers.push(window.setTimeout(triggerBurst, 2100));
    const interval = window.setInterval(triggerBurst, 6400);

    return () => {
      window.clearInterval(interval);
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const readyToTune = symbolsFound >= 3 && txFound >= 2;

  return (
    <button
      type="button"
      onClick={() => {
        if (flickering && !flickerCaptured) {
          soundEngine.playArcadeFlicker(true);
        } else {
          soundEngine.playArcadeFlicker(false);
        }
        onInspect(flickering);
      }}
      className="group relative flex flex-col items-stretch text-left transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#70c7c4]"
      aria-label="Inspect unplugged Cabinet 09"
    >
      {/* 1. DARK UNPOWERED CABINET CROWN & MARQUEE */}
      <div className="relative mx-1 rounded-t-md border-x-2 border-t-2 border-[#2a3340] bg-[#0c1016] px-1.5 pt-1.5 pb-1">
        <div
          className={`absolute inset-x-0 top-0 h-[3px] rounded-t-sm transition-colors duration-150 ${
            flickering
              ? 'bg-[#9ee0d8] shadow-[0_0_12px_#9ee0d8]'
              : 'bg-[#2a3442]'
          }`}
          aria-hidden="true"
        />
        <div
          className={`relative overflow-hidden border px-2 py-2 text-center transition-all duration-150 ${
            flickering
              ? 'border-[#70c7c4]/90 bg-gradient-to-b from-[#0b232a] via-[#09151c] to-[#1a1308] shadow-[0_0_20px_rgba(112,199,196,0.42)]'
              : 'border-[#252f3d] bg-gradient-to-b from-[#11151c] via-[#0a0d12] to-[#07090d]'
          }`}
        >
          <div className="relative flex items-center justify-between gap-1 font-mono text-[10px] leading-none">
            <span className={flickering ? 'text-[#9ee0d8]' : 'text-[#8c9bae]'}>CAB 09</span>
            <span
              className={`border px-1 py-0 text-[10px] font-bold leading-tight ${
                flickering
                  ? 'border-[#9ee0d8]/80 bg-[#0d2c31] text-[#d8fff9]'
                  : readyToTune
                  ? 'border-[#eab867]/80 bg-[#251a08] text-[#fce3b2]'
                  : 'border-[#c75a4a]/60 bg-[#24100d] text-[#f59f92]'
              }`}
            >
              {flickering ? '86.6 FM' : readyToTune ? 'TUNE' : 'OFFLINE'}
            </span>
          </div>
          <h3
            className={`relative mt-1 truncate font-display text-base font-bold tracking-wide transition-colors duration-150 ${
              flickering ? 'text-[#e8fffb]' : 'text-[#8f9cae] group-hover:text-[#cbd5e1]'
            }`}
          >
            {flickering ? 'MIDNIGHT DRIVE' : '??? · UNPLUGGED'}
          </h3>
          <p
            className={`relative truncate font-mono text-[10px] tracking-[0.14em] ${
              flickering ? 'text-[#f4cf8b]' : 'text-[#667282]'
            }`}
          >
            {flickering ? '02:12 · NO AC POWER' : 'OUT OF ORDER · 1986'}
          </p>
        </div>
        {/* Speaker grille louver bar */}
        <div
          className="mt-1 flex items-center justify-between gap-2 px-2 py-0.5"
          aria-hidden="true"
        >
          <div className="flex flex-1 gap-[3px]">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className="h-1 flex-1 bg-[#06090d]" />
            ))}
          </div>
          <span
            className={`h-1.5 w-1.5 rounded-full transition-colors ${
              flickering ? 'bg-[#9ee0d8] shadow-[0_0_6px_#9ee0d8]' : 'bg-[#2a3442]'
            }`}
          />
          <div className="flex flex-1 gap-[3px]">
            {Array.from({ length: 10 }, (_, i) => (
              <span key={i} className="h-1 flex-1 bg-[#06090d]" />
            ))}
          </div>
        </div>
      </div>

      {/* 2. RECESSED DEAD CRT WITH AUTONOMOUS GHOST FLICKER */}
      <div className="relative mx-2 border-x-2 border-[#232c38] bg-[#090c12] px-2.5 pt-2 pb-2.5 shadow-[inset_0_8px_16px_rgba(0,0,0,0.85)]">
        {/* Molded black CRT bezel */}
        <div className="relative rounded-sm border border-[#1d2531] bg-[#040609] p-1.5 shadow-[inset_0_0_14px_rgba(0,0,0,0.95)]">
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-[6px] border border-[#1f2937] bg-[#030508]">
            {flickering ? (
              <>
                <MiniCrtArtwork gameId="drive" />
                <div
                  className="cab09-scan-roll pointer-events-none absolute inset-x-0 h-7 bg-gradient-to-b from-transparent via-[#9ee0d8]/28 to-transparent"
                  aria-hidden="true"
                />
                <div className="pointer-events-none absolute inset-x-1.5 top-1.5 flex items-center justify-between font-mono text-[10px]">
                  <span className="bg-[#051014]/85 px-1 font-bold text-[#9ee0d8]">
                    02:12 BLEED
                  </span>
                  {!flickerCaptured && (
                    <span className="border border-[#9ee0d8] bg-[#0b2a30]/90 px-1 font-bold text-white">
                      ⚡ TAP
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_50%_42%,#101822_0%,#05070b_70%)] px-2 text-center">
                {/* Faint static reflection */}
                <span className="font-mono text-[10px] tracking-[0.2em] text-[#5c6d82]">
                  △ · ∞ · ◈
                </span>
                <span className="mt-1 font-mono text-[10px] text-[#7c8a9b]">
                  TUBE WARM · NO POWER
                </span>
                {/* Masking-tape "UNPLUGGED" strip tilted slightly across dead glass */}
                <div
                  className="pointer-events-none mt-2 -rotate-2 border border-[#b59c6b]/50 bg-[#2a2418]/90 px-2.5 py-0.5 font-mono text-[10px] font-bold tracking-[0.18em] text-[#e3cfa2] shadow-xs"
                  aria-hidden="true"
                >
                  DO NOT PLUG IN
                </div>
              </div>
            )}

            {/* Scanlines & curved glass sheen */}
            <div
              className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(0,0,0,0.34)_0px,rgba(0,0,0,0.34)_1px,transparent_1px,transparent_3px)]"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.02] to-white/[0.09]"
              aria-hidden="true"
            />
          </div>
        </div>
        {/* Matching instruction card strip under dead CRT glass */}
        <div className="mt-2 flex min-h-[4.2rem] flex-col justify-between gap-1 rounded-[2px] border border-[#1c2430] bg-[#06090e]/90 px-2 py-1.5">
          <p className="line-clamp-2 text-[11px] leading-[1.42] text-[#9fb0c2]">
            {flickering
              ? 'Residual 86.6 FM bleed detected—headlights flicker across the dark glass!'
              : 'Cord hangs loose behind the base, yet the tube flickers on its own.'}
          </p>
        </div>
      </div>

      {/* 3. DUSTY CONTROL DECK & UNLOCK PROGRESS STRIP */}
      <div className="relative z-10 border-2 border-[#2a3442] bg-gradient-to-b from-[#141922] to-[#0b0e14] px-3 py-2 shadow-[0_6px_12px_rgba(0,0,0,0.65)]">
        <div className="flex items-center justify-between gap-2">
          {/* Unlit joystick */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <div className="relative flex h-6 w-6 items-center justify-center rounded-full border border-[#2d3747] bg-[#07090e]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#4c5a6d]" />
            </div>
            <span className="h-1.5 w-1.5 rounded-full bg-[#364152]" />
          </div>

          {/* Center unlock status plate */}
          <div className="min-w-0 flex-1 border border-[#222c3a] bg-[#06090e] px-2 py-0.5 text-center font-mono tabular-nums">
            <div className="truncate text-[10px] font-semibold">
              <span className={symbolsFound >= 3 ? 'text-[#8ad9a7]' : 'text-[#cbd5e1]'}>
                SYM {symbolsFound}/3
              </span>
              <span className="mx-1 text-[#4a596c]">·</span>
              <span className={txFound >= 2 ? 'text-[#8ad9a7]' : 'text-[#9ee0d8]'}>
                TX {txFound}/2
              </span>
            </div>
            <div className="truncate text-[10px] text-[#7c8a9b]">
              {readyToTune ? 'READY TO TUNE' : 'LOCKED RELAY'}
            </div>
          </div>

          {/* Muted arcade pushbuttons */}
          <div className="flex items-center gap-1" aria-hidden="true">
            <span className="h-3.5 w-3.5 rounded-full border border-black/60 bg-[#364152]" />
            <span className="h-3.5 w-3.5 -translate-y-0.5 rounded-full border border-black/60 bg-[#2a3340]" />
          </div>
        </div>
        <div
          className="mt-1.5 h-[2px] w-full bg-gradient-to-r from-[#1f2733] via-[#3d4c60] to-[#1f2733] opacity-70"
          aria-hidden="true"
        />
      </div>

      {/* 4. LOWER STEEL BASE, DARK COIN DOOR & DANGLING UNPLUGGED CORD */}
      <div className="relative mx-2 rounded-b-sm border-x-2 border-b-4 border-[#1f2733] border-b-[#05070a] bg-gradient-to-b from-[#090c12] to-[#05070b] px-2.5 py-2 shadow-[inset_0_8px_12px_rgba(0,0,0,0.85)]">
        <div className="flex items-center justify-between gap-2 border border-[#1a222e] bg-[#06090e] px-2 py-1.5">
          {/* Dangling unplugged power cord & two-prong brass plug SVG */}
          <div className="flex items-center gap-1.5" aria-hidden="true">
            <svg viewBox="0 0 46 18" className="h-4 w-11 overflow-visible">
              <path
                d="M1 3 C10 3, 8 14, 18 14 C26 14, 24 6, 33 8"
                fill="none"
                stroke="#495668"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              {/* Molded rubber plug head */}
              <rect x="32" y="4.5" width="7" height="7" rx="1" fill="#252e3a" stroke="#68788e" strokeWidth="0.8" />
              {/* Twin brass prongs */}
              <line x1="39" y1="6.3" x2="44.5" y2="6.3" stroke="#d99b43" strokeWidth="1.4" />
              <line x1="39" y1="9.7" x2="44.5" y2="9.7" stroke="#d99b43" strokeWidth="1.4" />
            </svg>
            <span className="font-mono text-[10px] text-[#7c8a9b]">UNPLUGGED</span>
          </div>

          <span
            className={`font-mono text-[10px] font-semibold tracking-wider transition-colors ${
              flickering
                ? 'text-[#9ee0d8]'
                : readyToTune
                ? 'text-[#f4cf8b]'
                : 'text-[#cbd5e1] group-hover:text-[#9ee0d8]'
            }`}
          >
            {flickering ? 'CAPTURE →' : 'INSPECT →'}
          </span>
        </div>
      </div>

      {/* Floor glow (only flares during autonomous flicker!) */}
      <div
        className={`pointer-events-none mx-4 h-2 bg-gradient-to-b transition-opacity duration-150 ${
          flickering
            ? 'from-[#70c7c4]/40 via-[#eab867]/15 to-transparent opacity-100'
            : 'from-[#334155]/20 to-transparent opacity-30 group-hover:opacity-65'
        }`}
        aria-hidden="true"
      />
    </button>
  );
}
