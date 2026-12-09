import { useId, useMemo, useState } from 'react';
import type { YearKey } from '../../types/game';
import {
  buildLowPolyMesh,
  buildLowPolyPine,
  buildLowPolyRidge,
  mixHex,
} from './lowPolyHelpers';

const ARTWORK = {
  cover: '/src/assets/images/cover_signal_lowpoly_1796638468982.jpg',
  riverRoad: '/src/assets/images/scene_river_road_1796638473851.jpg',
  danielsRoom: '/src/assets/images/scene_daniels_room_1796638475298.jpg',
  forestTower: '/src/assets/images/scene_forest_tower_1796638481147.jpg',
  orbitArcade: '/src/assets/images/scene_orbit_arcade_1796638484470.jpg',
  temporalChamber: '/src/assets/images/scene_temporal_chamber_1796638485969.jpg',
} as const;

interface ScenePhotoConfig {
  src: string;
  alt: string;
  objectPosition: string;
  filter: string;
  zoom: number;
  flipX?: boolean;
  tintOverlay?: string;
  rain?: boolean;
  dust?: boolean;
  reticle?: 'tunnel' | 'origin' | 'null' | 'arcade';
}

const SCENE_ART_MAP: Record<string, ScenePhotoConfig> = {
  river_road: {
    src: ARTWORK.riverRoad,
    alt: 'Low-poly 3D render of rain-slicked River Road at 02:12 AM with sodium streetlamp, abandoned bicycle, and glowing portable radio',
    objectPosition: '50% 56%',
    filter: 'brightness(1.06) contrast(1.05) saturate(1.08)',
    zoom: 1.07,
    rain: true,
  },
  daniels_room: {
    src: ARTWORK.danielsRoom,
    alt: 'Low-poly 3D render of Daniel’s night bedroom study lit by a warm amber desk lamp and teal moonlight over misty pines',
    objectPosition: '52% 52%',
    filter: 'brightness(1.06) contrast(1.04) saturate(1.06)',
    zoom: 1.06,
    dust: true,
  },
  forest_shed: {
    src: ARTWORK.forestTower,
    alt: 'Low-poly 3D render of Blackwood forest shed lit by an amber lantern beside a heavy padlocked iron door and steel radio mast',
    objectPosition: '36% 58%',
    filter: 'brightness(1.03) contrast(1.06) saturate(1.02)',
    zoom: 1.09,
    rain: true,
  },
  mill_1920: {
    src: ARTWORK.forestTower,
    alt: 'Low-poly 3D render of the 1920 timber survey outpost framed by dark conifers in antique copper-tinted mist',
    objectPosition: '30% 60%',
    filter: 'sepia(0.36) hue-rotate(-14deg) brightness(0.98) contrast(1.08) saturate(1.05)',
    zoom: 1.12,
    flipX: true,
    tintOverlay: 'rgba(214, 155, 96, 0.14)',
    rain: true,
  },
  tower_1920: {
    src: ARTWORK.forestTower,
    alt: 'Low-poly 3D render of the 1920 riveted steel survey tower soaring into luminous mountain fog',
    objectPosition: '66% 18%',
    filter: 'sepia(0.28) hue-rotate(-10deg) brightness(1.04) contrast(1.09)',
    zoom: 1.16,
    tintOverlay: 'rgba(232, 172, 78, 0.12)',
    rain: true,
  },
  arcade: {
    src: ARTWORK.orbitArcade,
    alt: 'Low-poly 3D render of the empty Orbit Arcade corridor at night with glowing amber and teal CRT cabinets',
    objectPosition: '50% 54%',
    filter: 'brightness(1.08) contrast(1.05) saturate(1.08)',
    zoom: 1.06,
    dust: true,
    reticle: 'arcade',
  },
  tunnel: {
    src: ARTWORK.temporalChamber,
    alt: 'Low-poly 3D render of Service Tunnel 04 with wet steel rails leading toward a bolted iron bulkhead and warm amber glow',
    objectPosition: '38% 60%',
    filter: 'brightness(0.96) contrast(1.1) saturate(0.92)',
    zoom: 1.09,
    tintOverlay: 'rgba(24, 38, 56, 0.2)',
    reticle: 'tunnel',
  },
  temporal_door: {
    src: ARTWORK.temporalChamber,
    alt: 'Low-poly 3D render of the 1953 02:12 Temporal Door bulkhead surrounded by survey-teal volumetric light shafts',
    objectPosition: '56% 50%',
    filter: 'hue-rotate(12deg) brightness(1.02) contrast(1.08) saturate(1.04)',
    zoom: 1.14,
    tintOverlay: 'rgba(112, 199, 196, 0.14)',
    reticle: 'tunnel',
  },
  null_room: {
    src: ARTWORK.temporalChamber,
    alt: 'Low-poly 3D render of the liminal Null Room between eras with suspended crystalline resonance rings',
    objectPosition: '60% 48%',
    filter: 'hue-rotate(34deg) saturate(0.62) brightness(0.92) contrast(1.14)',
    zoom: 1.18,
    tintOverlay: 'rgba(128, 118, 178, 0.14)',
    reticle: 'null',
  },
  origin_chamber: {
    src: ARTWORK.temporalChamber,
    alt: 'Low-poly 3D render of the Origin Chamber with levitating golden-and-teal crystalline octahedron inside four brass gyroscope rings',
    objectPosition: '52% 48%',
    filter: 'brightness(1.08) contrast(1.08) saturate(1.16)',
    zoom: 1.06,
    dust: true,
    reticle: 'origin',
  },
};

const ENDING_BACKDROP: Record<string, { src: string; filter: string; objectPosition: string }> = {
  end_true_origin: {
    src: ARTWORK.temporalChamber,
    filter: 'brightness(0.92) contrast(1.1) saturate(1.22)',
    objectPosition: '55% 48%',
  },
  end_open_fracture: {
    src: ARTWORK.temporalChamber,
    filter: 'hue-rotate(18deg) brightness(0.78) contrast(1.18) saturate(1.15)',
    objectPosition: '52% 50%',
  },
  end_eternal_866: {
    src: ARTWORK.cover,
    filter: 'sepia(0.28) hue-rotate(-10deg) brightness(0.82) contrast(1.12)',
    objectPosition: '60% 34%',
  },
  end_mercy_crossing: {
    src: ARTWORK.riverRoad,
    filter: 'hue-rotate(-12deg) brightness(0.9) saturate(1.15)',
    objectPosition: '50% 56%',
  },
  end_unwitnessed: {
    src: ARTWORK.danielsRoom,
    filter: 'hue-rotate(36deg) saturate(0.55) brightness(0.66) contrast(1.14)',
    objectPosition: '52% 48%',
  },
  end_quiet_band: {
    src: ARTWORK.forestTower,
    filter: 'saturate(0.58) hue-rotate(14deg) brightness(0.78) contrast(1.06)',
    objectPosition: '52% 40%',
  },
};

const ERA_PALETTES: Record<
  YearKey,
  {
    skyTop: string;
    skyBot: string;
    groundTop: string;
    groundBot: string;
    accent: string;
    accentBright: string;
    secondary: string;
    ridgeLit: string;
    ridgeMid: string;
    ridgeDark: string;
    wireOpacity: number;
  }
> = {
  1920: {
    skyTop: '#16110c',
    skyBot: '#332517',
    groundTop: '#241a11',
    groundBot: '#0f0b08',
    accent: '#ebb463',
    accentBright: '#fde4b2',
    secondary: '#9dc2c2',
    ridgeLit: '#46331f',
    ridgeMid: '#2a1f14',
    ridgeDark: '#140e09',
    wireOpacity: 0.16,
  },
  1953: {
    skyTop: '#0d171c',
    skyBot: '#1d343b',
    groundTop: '#16282e',
    groundBot: '#091114',
    accent: '#7cd1cc',
    accentBright: '#c9f6f2',
    secondary: '#f2c374',
    ridgeLit: '#2b4d55',
    ridgeMid: '#193137',
    ridgeDark: '#0b161a',
    wireOpacity: 0.17,
  },
  1986: {
    skyTop: '#0c121d',
    skyBot: '#1f2b3e',
    groundTop: '#172130',
    groundBot: '#090d14',
    accent: '#f0b354',
    accentBright: '#ffe6b5',
    secondary: '#72cbc7',
    ridgeLit: '#324258',
    ridgeMid: '#1e2838',
    ridgeDark: '#0d131d',
    wireOpacity: 0.16,
  },
  2019: {
    skyTop: '#0d1421',
    skyBot: '#1f2f47',
    groundTop: '#152234',
    groundBot: '#090f18',
    accent: '#91c0ee',
    accentBright: '#d6ebff',
    secondary: '#7cd1cc',
    ridgeLit: '#314968',
    ridgeMid: '#1e2e44',
    ridgeDark: '#0c1420',
    wireOpacity: 0.17,
  },
};

export function CoverArt() {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);

  const mesh = useMemo(() => {
    const sky = buildLowPolyMesh({
      width: 800,
      height: 540,
      cols: 12,
      rows: 8,
      jitter: 0.36,
      seed: 1986,
      topColor: '#0c1320',
      bottomColor: '#253247',
      lightColor: '#f5be62',
      lightX: 0.5,
      lightY: 0.88,
      lightStrength: 0.48,
      contrast: 0.16,
    });
    const backRidge = buildLowPolyRidge({
      peaks: [
        [0, 520],
        [115, 428],
        [235, 462],
        [330, 396],
        [400, 372],
        [485, 412],
        [595, 446],
        [700, 398],
        [800, 472],
      ],
      baseY: 685,
      litColor: '#3a4a60',
      midColor: '#222d3f',
      shadowColor: '#111824',
    });
    const ground = buildLowPolyMesh({
      x: 0,
      y: 668,
      width: 800,
      height: 292,
      cols: 12,
      rows: 5,
      jitter: 0.28,
      seed: 866,
      topColor: '#222c3c',
      bottomColor: '#090d14',
      lightColor: '#f5be62',
      lightX: 0.5,
      lightY: 0.05,
      lightStrength: 0.42,
      contrast: 0.15,
    });
    const pines = [
      { cx: 42, topY: 410, hw: 58, side: 'right' as const },
      { cx: 108, topY: 365, hw: 62, side: 'right' as const },
      { cx: 172, topY: 425, hw: 54, side: 'right' as const },
      { cx: 232, topY: 455, hw: 46, side: 'right' as const },
      { cx: 568, topY: 452, hw: 46, side: 'left' as const },
      { cx: 628, topY: 420, hw: 54, side: 'left' as const },
      { cx: 692, topY: 362, hw: 64, side: 'left' as const },
      { cx: 758, topY: 408, hw: 58, side: 'left' as const },
    ].flatMap((p) =>
      buildLowPolyPine({
        cx: p.cx,
        topY: p.topY,
        baseY: 678,
        halfWidth: p.hw,
        litSide: p.side,
        litColor: '#2b394d',
        shadowColor: '#0c121b',
        rimColor: '#f5be62',
      })
    );
    return { sky, backRidge, ground, pines };
  }, []);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a0f17] select-none">
      {!imgFailed ? (
        <>
          <img
            src={ARTWORK.cover}
            alt="Low-poly 3D key art for DARK Series — Signal 1986 showing misty Blackwood pine valley, glowing amber radio broadcast tower, floating crystalline octahedron, abandoned bicycle, and glowing analog field radio"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover object-[54%_46%] transition-transform duration-700 ease-out hover:scale-[1.025]"
          />
          {/* Subtle animated live signal halo aligned with tower summit & atmospheric rain sheen */}
          <svg
            viewBox="0 0 1200 896"
            preserveAspectRatio="xMidYMid slice"
            className="pointer-events-none absolute inset-0 h-full w-full"
            aria-hidden="true"
          >
            <g className="scene-beacon" fill="none">
              <ellipse cx="778" cy="112" rx="166" ry="44" stroke="#ffe5ad" strokeOpacity="0.42" strokeWidth="1.4" />
              <ellipse cx="778" cy="112" rx="224" ry="60" stroke="#70c7c4" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="8 10" />
            </g>
            <g className="scene-rain" stroke="#dce8f5" strokeOpacity="0.16" strokeWidth="1">
              {Array.from({ length: 18 }).map((_, i) => {
                const x = ((i * 97 + 41) % 1160) + 20;
                const y = ((i * 131 + 29) % 760) + 20;
                return <line key={i} x1={x} y1={y} x2={x - 10} y2={y + 36} />;
              })}
            </g>
            {/* Subtle top-left corner survey frame ticks */}
            <g stroke="#e8ac4e" strokeOpacity="0.45" strokeWidth="1.5" fill="none">
              <path d="M24 52 L24 24 L52 24" />
              <path d="M1148 24 L1176 24 L1176 52" />
            </g>
            <text x="42" y="50" fill="#f7dfad" fillOpacity="0.72" fontSize="14" letterSpacing="4" className="font-mono">
              1920 · 1953 · 1986 · 2019
            </text>
          </svg>
        </>
      ) : (
      <svg
        viewBox="0 0 800 960"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        aria-label="Low-poly 3D key art for Signal 1986 showing faceted Blackwood pines, glowing Tunnel 04 archway, cast silhouettes, bicycle, and analog 86.6 FM frequency"
      >
        <defs>
          <radialGradient id={`covGlow_${uid}`} cx="50%" cy="54%" r="46%">
            <stop offset="0%" stopColor="#ffd788" stopOpacity="0.56" />
            <stop offset="40%" stopColor="#f0b354" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0a0f17" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`covTeal_${uid}`} cx="22%" cy="24%" r="48%">
            <stop offset="0%" stopColor="#72cbc7" stopOpacity="0.24" />
            <stop offset="100%" stopColor="#0a0f17" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`covTunnelLight_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffe8b8" stopOpacity="0.82" />
            <stop offset="55%" stopColor="#f0b354" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#d99b43" stopOpacity="0.14" />
          </linearGradient>
        </defs>

        {/* Low-poly 3D faceted twilight sky */}
        <g stroke="#ffe6b5" strokeOpacity="0.06" strokeWidth="0.6">
          {mesh.sky.map((t, i) => (
            <polygon key={`s_${i}`} points={t.points} fill={t.fill} />
          ))}
        </g>

        <rect width="800" height="960" fill={`url(#covTeal_${uid})`} />
        <rect width="800" height="960" fill={`url(#covGlow_${uid})`} />

        {/* Faceted 33-year polygonal temporal halos */}
        <g fill="none" stroke="#f7cc7d" strokeOpacity="0.26">
          <polygon points="400,336 533,413 533,567 400,644 267,567 267,413" strokeWidth="1.2" />
          <circle cx="400" cy="490" r="218" strokeWidth="0.9" strokeDasharray="5 8" />
          <polygon points="400,175 673,332 673,648 400,805 127,648 127,332" strokeWidth="0.7" strokeOpacity="0.18" />
          <circle cx="400" cy="490" r="385" strokeWidth="0.6" strokeDasharray="2 12" strokeOpacity="0.18" />
        </g>

        {/* Crisp four-year markers on the ring */}
        <g className="font-mono" fill="#eef4fa" fillOpacity="0.72" fontSize="13" letterSpacing="3">
          <text x="400" y="164" textAnchor="middle">1920</text>
          <text x="702" y="494" textAnchor="end">1953</text>
          <text x="400" y="822" textAnchor="middle">2019</text>
          <text x="98" y="494" textAnchor="start">1986</text>
        </g>

        {/* Low-poly 3D mountain ridge + moonlit crest rim */}
        <g stroke="#9dc2e6" strokeOpacity="0.09" strokeWidth="0.7">
          {mesh.backRidge.tris.map((t, i) => (
            <polygon key={`r_${i}`} points={t.points} fill={t.fill} />
          ))}
        </g>
        <path d={mesh.backRidge.rimPath} fill="none" stroke="#c9def2" strokeOpacity="0.34" strokeWidth="1.5" />

        {/* Radio mast with bright amber beacon */}
        <g stroke="#c4d3e3" strokeOpacity="0.52" strokeWidth="1.4">
          <polygon points="400,118 366,385 400,372" fill="#2c3a4f" fillOpacity="0.35" stroke="none" />
          <polygon points="400,118 434,385 400,372" fill="#141c28" fillOpacity="0.45" stroke="none" />
          <line x1="400" y1="118" x2="365" y2="415" />
          <line x1="400" y1="118" x2="435" y2="415" />
          <line x1="382" y1="265" x2="418" y2="265" />
          <line x1="373" y1="340" x2="427" y2="340" />
          <line x1="400" y1="118" x2="210" y2="455" strokeOpacity="0.22" />
          <line x1="400" y1="118" x2="590" y2="455" strokeOpacity="0.22" />
        </g>
        <circle cx="400" cy="116" r="5" fill="#fff0cc" />
        <circle cx="400" cy="116" r="16" fill="#f7cc7d" fillOpacity="0.35" />
        <circle cx="400" cy="116" r="34" fill="#f0b354" fillOpacity="0.14" />

        {/* Low-poly 3D faceted pine forest */}
        <g stroke="#080c12" strokeOpacity="0.4" strokeWidth="0.6">
          {mesh.pines.map((t, i) => (
            <polygon key={`p_${i}`} points={t.points} fill={t.fill} fillOpacity={t.opacity ?? 1} />
          ))}
        </g>

        {/* Low-poly faceted ground plane */}
        <g stroke="#ffe6b5" strokeOpacity="0.06" strokeWidth="0.6">
          {mesh.ground.map((t, i) => (
            <polygon key={`g_${i}`} points={t.points} fill={t.fill} />
          ))}
        </g>

        {/* Wet low-poly River Road reflecting amber tunnel light */}
        <polygon points="295,675 400,675 400,960 66,960" fill="#202a38" />
        <polygon points="400,675 505,675 734,960 400,960" fill="#171f2c" />
        <polygon points="342,675 458,675 510,960 290,960" fill="#f0b354" fillOpacity="0.18" />
        <polygon points="370,675 430,675 452,855 348,855" fill="#ffe6b5" fillOpacity="0.16" />
        <line x1="400" y1="680" x2="400" y2="950" stroke="#f7cc7d" strokeOpacity="0.48" strokeWidth="2.4" strokeDasharray="16 22" />

        {/* Faceted 3D Tunnel 04 stone archway */}
        <polygon points="262,675 262,485 316,410 400,378 400,418 332,442 296,502 296,675" fill="#323f52" stroke="#5c6f89" strokeWidth="1" />
        <polygon points="538,675 538,485 484,410 400,378 400,418 468,442 504,502 504,675" fill="#1c2533" stroke="#475870" strokeWidth="1" />
        {/* Inner beveled ring */}
        <polygon points="296,675 296,502 332,442 400,418 468,442 504,502 504,675" fill="#0d121a" />
        {/* Stepping inner 3D tunnel depth ribs */}
        <polygon points="318,675 318,514 348,464 400,444 452,464 482,514 482,675" fill="#1a1714" stroke="#f0b354" strokeOpacity="0.28" strokeWidth="1" />
        <polygon points="340,675 344,524 366,486 400,472 434,486 456,524 460,675" fill={`url(#covTunnelLight_${uid})`} />
        <polygon points="366,675 372,538 400,506 428,538 434,675" fill="#fff2d2" fillOpacity="0.42" />
        <text x="400" y="406" textAnchor="middle" fill="#ffe4ad" fontSize="14" letterSpacing="5" className="font-mono">
          △ · ∞ · ◈
        </text>

        {/* Faceted low-poly lone investigator silhouette with glowing brass lamp */}
        <g transform="translate(400, 622)">
          <polygon points="-38,70 0,62 38,70 0,79" fill="#05070b" fillOpacity="0.72" />
          {/* Lit left coat facet & shaded right facet */}
          <polygon points="-16,68 -10,14 -18,-18 -6,-34 0,-34 0,68" fill="#222d3e" />
          <polygon points="0,-34 6,-34 18,-18 12,14 16,68 0,68" fill="#111722" />
          {/* Rim highlight from tunnel & lamp */}
          <polyline points="-16,68 -10,14 -18,-18 -6,-34 6,-34 18,-18" fill="none" stroke="#f7cc7d" strokeOpacity="0.65" strokeWidth="1.2" />
          {/* Faceted head */}
          <polygon points="0,-58 -10,-48 -7,-35 0,-34" fill="#2c3a4f" />
          <polygon points="0,-58 10,-48 7,-35 0,-34" fill="#131a26" />
          {/* Volumetric low-poly warm lamp cone */}
          <polygon points="17,-5 112,-36 112,50" fill="#ffe2a6" fillOpacity="0.22" />
          <polygon points="17,-5 74,-20 74,26" fill="#fff3d6" fillOpacity="0.2" />
          <circle cx="17" cy="-5" r="4.5" fill="#fff7e2" />
        </g>

        {/* Secondary faceted cast silhouettes */}
        <g>
          <polygon points="242,735 248,655 258,655 258,735" fill="#243144" />
          <polygon points="258,655 268,655 276,735 258,735" fill="#101722" />
          <polygon points="258,632 248,642 258,653 268,642" fill="#29384d" />

          <polygon points="524,720 529,662 538,662 538,720" fill="#111824" />
          <polygon points="538,662 546,662 552,720 538,720" fill="#263447" />
          <polygon points="538,642 529,651 538,660 547,651" fill="#263447" />
        </g>

        {/* Abandoned bicycle on left foreground with bright dynamo headlamp */}
        <g transform="translate(155, 760) scale(0.95)" fill="none" stroke="#c5d3e2" strokeOpacity="0.85" strokeWidth="2.6">
          <polygon points="0,12 20,20 28,40 20,60 0,68 -20,60 -28,40 -20,20" />
          <polygon points="96,12 116,20 124,40 116,60 96,68 76,60 68,40 76,20" />
          <path d="M0 40 L38 40 L68 6 L22 6 Z M38 40 L22 -6 M10 -6 L32 -6 M68 6 L96 40 M68 6 L72 -12 L88 -12" />
          <circle cx="78" cy="-4" r="5.5" fill="#fff0c8" stroke="none" />
          <polygon points="82,-4 205,-34 205,42" fill="#ffe09e" fillOpacity="0.18" stroke="none" />
        </g>

        {/* Crisp luminous rain streaks */}
        <g stroke="#dce8f5" strokeOpacity="0.18" strokeWidth="1">
          {Array.from({ length: 26 }).map((_, i) => {
            const x = ((i * 67 + 23) % 780) + 10;
            const y = ((i * 113 + 41) % 860) + 20;
            return <line key={i} x1={x} y1={y} x2={x - 10} y2={y + 38} />;
          })}
        </g>

        {/* Analog radio dial overlay strip at bottom */}
        <g transform="translate(68, 868)">
          <line x1="0" y1="22" x2="664" y2="22" stroke="#c2d0df" strokeOpacity="0.48" strokeWidth="1.2" />
          {Array.from({ length: 33 }).map((_, i) => (
            <line
              key={i}
              x1={i * 20.75}
              y1={i % 4 === 0 ? 11 : 16}
              x2={i * 20.75}
              y2={29}
              stroke="#c2d0df"
              strokeOpacity={i % 4 === 0 ? 0.78 : 0.36}
              strokeWidth="1.1"
            />
          ))}
          <line x1="304" y1="1" x2="304" y2="39" stroke="#ffcf77" strokeWidth="2.6" />
          <text x="304" y="-6" textAnchor="middle" fill="#ffe4ad" fontSize="13.5" letterSpacing="3" className="font-mono">
            86.6 FM · 02:12
          </text>
        </g>
      </svg>
      )}

      {/* Bottom edge scrim & animated carrier bars */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070a10]/90 via-transparent to-[#070a10]/30" />
      <div className="pointer-events-none absolute right-5 bottom-5 flex h-7 items-end gap-1" aria-hidden="true">
        {[0.1, 0.45, 0.25, 0.7, 0.35, 0.55].map((delay, i) => (
          <span
            key={i}
            className="freq-bar w-[2px] bg-[#f7cc7d]/90"
            style={{ height: `${12 + (i % 3) * 8}px`, animationDelay: `${delay}s` }}
          />
        ))}
      </div>
    </div>
  );
}

interface SceneArtProps {
  theme: string;
  year: YearKey;
  roomId?: string;
}

function themeSeed(theme: string, year: number): number {
  let s = year;
  for (let i = 0; i < theme.length; i++) s += theme.charCodeAt(i) * (i + 7);
  return s;
}

export function SceneArt({ theme, year, roomId }: SceneArtProps) {
  const uid = useId().replace(/:/g, '');
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const pal = ERA_PALETTES[year];
  const shiftX = roomId ? (roomId.charCodeAt(0) % 5) * 14 - 28 : 0;
  const photoCfg = SCENE_ART_MAP[theme];
  const usePhoto = Boolean(photoCfg && failedKey !== `${theme}_${year}`);

  const { skyTris, groundTris, riverRidge, riverPines } = useMemo(() => {
    const seed = themeSeed(theme, year);
    const lightX =
      theme === 'river_road'
        ? 0.35
        : theme === 'daniels_room'
        ? 0.72
        : theme === 'arcade'
        ? 0.5
        : 0.5;
    const lightY =
      theme === 'tower_1920'
        ? 0.16
        : theme === 'tunnel' || theme === 'temporal_door'
        ? 0.52
        : 0.46;

    const sky = buildLowPolyMesh({
      x: 0,
      y: 0,
      width: 960,
      height: 315,
      cols: 14,
      rows: 6,
      jitter: 0.38,
      seed,
      topColor: pal.skyTop,
      bottomColor: pal.skyBot,
      lightColor: pal.accent,
      lightX,
      lightY,
      lightStrength: 0.38,
      contrast: 0.16,
    });

    const ground = buildLowPolyMesh({
      x: 0,
      y: 295,
      width: 960,
      height: 145,
      cols: 14,
      rows: 3,
      jitter: 0.28,
      seed: seed + 19,
      topColor: pal.groundTop,
      bottomColor: pal.groundBot,
      lightColor: pal.accentBright,
      lightX,
      lightY: 0.08,
      lightStrength: 0.28,
      contrast: 0.14,
    });

    const ridge = buildLowPolyRidge({
      peaks: [
        [0, 272],
        [135, 198],
        [270, 232],
        [415, 206],
        [555, 240],
        [685, 178],
        [835, 218],
        [960, 242],
      ],
      baseY: 315,
      litColor: pal.ridgeLit,
      midColor: pal.ridgeMid,
      shadowColor: pal.ridgeDark,
    });

    const pines = [58, 128, 196, 725, 798, 868, 926].flatMap((x, i) =>
      buildLowPolyPine({
        cx: x,
        topY: 82 + (i % 3) * 26,
        baseY: 306,
        halfWidth: 46 + (i % 2) * 8,
        litSide: x < 480 ? 'right' : 'left',
        litColor: mixHex(pal.ridgeLit, pal.accent, 0.16),
        shadowColor: pal.ridgeDark,
        rimColor: pal.accentBright,
      })
    );

    return { skyTris: sky, groundTris: ground, riverRidge: ridge, riverPines: pines };
  }, [theme, year, pal]);

  if (usePhoto && photoCfg) {
    const scaleTransform = `translateX(${shiftX * 0.45}px) scale(${photoCfg.zoom})${
      photoCfg.flipX ? ' scaleX(-1)' : ''
    }`;
    return (
      <div className="relative h-full w-full overflow-hidden bg-[#080c12] select-none" aria-hidden="true">
        <img
          src={photoCfg.src}
          alt={photoCfg.alt}
          referrerPolicy="no-referrer"
          onError={() => setFailedKey(`${theme}_${year}`)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out will-change-transform"
          style={{
            objectPosition: photoCfg.objectPosition,
            filter: photoCfg.filter,
            transform: scaleTransform,
          }}
        />
        {photoCfg.tintOverlay && (
          <div
            className="pointer-events-none absolute inset-0 mix-blend-color"
            style={{ backgroundColor: photoCfg.tintOverlay }}
          />
        )}
        {/* Subtle depth vignette so clickable hotspots & badges read crisply across every era */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(7,10,16,0) 42%, rgba(7,10,16,0.52) 100%)',
          }}
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#06090e]/85 via-[#06090e]/30 to-transparent" />
        {/* Live transparent SVG atmosphere & diegetic reticle layer */}
        <svg
          viewBox="0 0 960 440"
          preserveAspectRatio="xMidYMid slice"
          className="pointer-events-none absolute inset-0 h-full w-full"
        >
          {photoCfg.rain && (
            <g className="scene-rain" stroke="#dce8f5" strokeOpacity="0.2" strokeWidth="0.9">
              {Array.from({ length: 24 }).map((_, i) => {
                const x = ((i * 83 + 17) % 940) + 10;
                const y = ((i * 71 + 19) % 390) + 10;
                return <line key={i} x1={x} y1={y} x2={x - 9} y2={y + 30} />;
              })}
            </g>
          )}
          {photoCfg.dust && (
            <g className="scene-beacon" fill={pal.accentBright} fillOpacity="0.45">
              {[
                [180, 120, 1.5],
                [295, 190, 1.2],
                [420, 96, 1.8],
                [555, 152, 1.3],
                [668, 128, 1.6],
                [774, 212, 1.2],
                [495, 255, 1.5],
                [355, 290, 1.1],
              ].map(([cx, cy, r], idx) => (
                <circle key={idx} cx={cx} cy={cy} r={r} />
              ))}
            </g>
          )}
          {photoCfg.reticle === 'arcade' && (
            <g className="scene-beacon" fill="none">
              <rect x="444" y="176" width="72" height="106" stroke="#7ee8e2" strokeOpacity="0.28" strokeWidth="1" strokeDasharray="4 5" />
            </g>
          )}
          {photoCfg.reticle === 'tunnel' && (
            <g className="scene-beacon" fill="none">
              <circle cx="595" cy="214" r="92" stroke={pal.accentBright} strokeOpacity="0.32" strokeWidth="1.1" strokeDasharray="6 8" />
              <text x="595" y="106" textAnchor="middle" fill={pal.accentBright} fillOpacity="0.72" fontSize="11" letterSpacing="4" className="font-mono">
                02:12 · LOCK
              </text>
            </g>
          )}
          {photoCfg.reticle === 'null' && (
            <g className="scene-beacon" fill="none">
              <polygon points="602,92 710,154 710,278 602,340 494,278 494,154" stroke="#c5a4f0" strokeOpacity="0.42" strokeWidth="1.2" strokeDasharray="5 7" />
              <line x1="120" y1="216" x2="840" y2="216" stroke="#c5a4f0" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="2 8" />
            </g>
          )}
          {photoCfg.reticle === 'origin' && (
            <g className="font-mono" fill="#fff4d8" fillOpacity="0.86" fontSize="11.5" letterSpacing="3">
              <polygon
                className="scene-beacon"
                points="604,76 726,146 726,286 604,356 482,286 482,146"
                fill="none"
                stroke="#ffe6b5"
                strokeOpacity="0.38"
                strokeWidth="1.2"
                strokeDasharray="6 8"
              />
              <text x="604" y="64" textAnchor="middle">1920</text>
              <text x="742" y="220" textAnchor="start">1953</text>
              <text x="604" y="374" textAnchor="middle">2019</text>
              <text x="466" y="220" textAnchor="end">1986</text>
            </g>
          )}
          {/* Delicate carrier trace along bottom edge */}
          <polyline
            points="0,398 110,398 145,390 175,404 205,386 235,402 265,398 440,398 470,388 498,406 526,384 554,402 582,398 960,398"
            fill="none"
            stroke={pal.accentBright}
            strokeOpacity="0.28"
            strokeWidth="1.2"
          />
          <text x="24" y="422" fill="#edf3fa" fillOpacity="0.82" fontSize="11" letterSpacing="3" className="font-mono">
            {year} · BLACKWOOD
          </text>
        </svg>
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 960 440"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full transition-transform duration-500 ease-out"
      style={{ transform: `translateX(${shiftX * 0.25}px) scale(1.03)` }}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`glow_${uid}`} cx="50%" cy="46%" r="54%">
          <stop offset="0%" stopColor={pal.accentBright} stopOpacity="0.34" />
          <stop offset="48%" stopColor={pal.accent} stopOpacity="0.12" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`rim_${uid}`} cx="18%" cy="18%" r="44%">
          <stop offset="0%" stopColor={pal.secondary} stopOpacity="0.18" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`beam_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.accentBright} stopOpacity="0.46" />
          <stop offset="100%" stopColor={pal.accent} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Low-poly faceted 3D sky & floor backdrop */}
      <g stroke={pal.accentBright} strokeOpacity={pal.wireOpacity * 0.45} strokeWidth="0.6">
        {skyTris.map((t, i) => (
          <polygon key={`sk_${i}`} points={t.points} fill={t.fill} />
        ))}
        {groundTris.map((t, i) => (
          <polygon key={`gr_${i}`} points={t.points} fill={t.fill} />
        ))}
      </g>

      <rect width="960" height="440" fill={`url(#rim_${uid})`} />
      <rect width="960" height="440" fill={`url(#glow_${uid})`} />

      {/* Crisp low-poly 3D horizon crease */}
      <line x1="0" y1="298" x2="960" y2="298" stroke={pal.accentBright} strokeOpacity="0.22" strokeWidth="1" />

      {/* 1. RIVER ROAD (1986) */}
      {theme === 'river_road' && (
        <>
          <g stroke={pal.accentBright} strokeOpacity="0.08" strokeWidth="0.6">
            {riverRidge.tris.map((t, i) => (
              <polygon key={`rr_${i}`} points={t.points} fill={t.fill} />
            ))}
          </g>
          <path d={riverRidge.rimPath} fill="none" stroke={pal.accentBright} strokeOpacity="0.32" strokeWidth="1.2" />

          {/* Faceted Pines */}
          <g stroke="#080c12" strokeOpacity="0.35" strokeWidth="0.6">
            {riverPines.map((t, i) => (
              <polygon key={`rp_${i}`} points={t.points} fill={t.fill} fillOpacity={t.opacity ?? 1} />
            ))}
          </g>

          {/* Sodium streetlamp + bright volumetric low-poly cone */}
          <polygon points="330,94 185,358 330,368" fill={`url(#beam_${uid})`} fillOpacity="0.7" />
          <polygon points="330,94 330,368 475,358" fill={`url(#beam_${uid})`} fillOpacity="0.45" />
          <polygon points="256,298 261,84 266,88 263,298" fill="#5e6f86" />
          <polygon points="259,84 334,84 330,92 263,90" fill="#7c8fa8" />
          <polygon points="321,90 339,90 335,98 325,98" fill="#fff2cf" />
          <circle cx="330" cy="94" r="18" fill="#ffe2a6" fillOpacity="0.32" />

          {/* Guardrail & wet faceted asphalt */}
          <polygon points="0,312 480,286 960,322 960,440 0,440" fill="#141c28" fillOpacity="0.72" />
          <polygon points="180,352 465,352 540,440 120,440" fill="#f0b354" fillOpacity="0.16" />
          <polygon points="0,283 960,293 960,298 0,289" fill="#8ca0b8" />
          <polygon points="0,289 960,298 960,302 0,293" fill="#46566c" />
          {[120, 280, 440, 600, 760, 900].map((px) => (
            <rect key={px} x={px} y={291} width={6} height={24} fill="#364457" />
          ))}

          {/* Upright faceted bicycle */}
          <g transform="translate(290, 232) scale(0.78)" fill="none" stroke="#dce6f2" strokeWidth="3.2">
            <polygon points="0,20 20,28 28,48 20,68 0,76 -20,68 -28,48 -20,28" />
            <polygon points="96,20 116,28 124,48 116,68 96,76 76,68 68,48 76,28" />
            <path d="M0 48 L38 48 L66 12 L22 12 Z M66 12 L96 48 M22 12 L18 -4 M66 12 L72 -8 L88 -8" />
            <circle cx="80" cy="2" r="6" fill="#fff2cf" stroke="none" />
            <polygon points="84,2 154,-18 154,26" fill="#ffe4ad" fillOpacity="0.22" stroke="none" />
          </g>

          {/* Isometric 3D Field Radio Box */}
          <g transform="translate(592, 234)">
            <polygon points="0,8 14,0 72,0 58,8" fill="#475870" />
            <polygon points="58,8 72,0 72,34 58,42" fill="#1a2433" />
            <rect x="0" y="8" width="58" height="34" fill="#273446" stroke="#f7cc7d" strokeWidth="1.6" />
            <line x1="56" y1="3" x2="78" y2="-56" stroke="#d5e2f0" strokeWidth="1.8" />
            <circle cx="78" cy="-56" r="3" fill="#ffe4ad" />
            <polygon points="18,16 26,20 26,30 18,34 10,30 10,20" fill="#0f1722" stroke="#7c91ab" />
            <rect x="33" y="16" width="18" height="9" fill="#ffd98a" />
          </g>
        </>
      )}

      {/* 2. DANIEL'S ROOM (1986) */}
      {theme === 'daniels_room' && (
        <>
          {/* 3D corner room walls */}
          <polygon points="0,0 540,0 540,286 0,310" fill="#182231" fillOpacity="0.6" />
          <polygon points="540,0 960,0 960,310 540,286" fill="#212e42" fillOpacity="0.5" />
          <line x1="540" y1="0" x2="540" y2="286" stroke="#859bb5" strokeOpacity="0.28" strokeWidth="1.2" />

          {/* Moonlit window casting bright low-poly light beams */}
          <polygon points="615,245 835,245 770,440 430,440" fill="#8cc4e8" fillOpacity="0.14" />
          <polygon points="615,55 835,55 835,245 615,245" fill="#1b3148" stroke="#647994" strokeWidth="5" />
          <polygon points="615,55 725,55 675,150 615,150" fill="#2d4c6b" fillOpacity="0.65" />
          <polygon points="725,55 835,55 835,150 755,150" fill="#243f5c" fillOpacity="0.6" />
          <circle cx="782" cy="96" r="16" fill="#e6f2ff" fillOpacity="0.72" />
          <line x1="725" y1="55" x2="725" y2="245" stroke="#647994" strokeWidth="3.5" />
          <line x1="615" y1="150" x2="835" y2="150" stroke="#647994" strokeWidth="3.5" />

          {/* Faceted 3D corkboard with red thread */}
          <polygon points="145,75 465,75 473,83 473,233 153,233 145,225" fill="#11151d" />
          <polygon points="145,75 465,75 305,152 145,225" fill="#3b3026" />
          <polygon points="465,75 465,225 145,225 305,152" fill="#2c241d" />
          <rect x="145" y="75" width="320" height="150" fill="none" stroke="#8c745c" strokeWidth="4" />
          {[
            [176, 102],
            [280, 148],
            [388, 96],
            [344, 178],
          ].map(([cx, cy], idx) => (
            <rect key={idx} x={cx} y={cy} width="32" height="24" fill="#e6dcc8" fillOpacity="0.88" stroke="#2c241d" />
          ))}
          <g stroke="#f0725f" strokeWidth="2">
            <line x1="192" y1="114" x2="296" y2="160" />
            <line x1="296" y1="160" x2="404" y2="108" />
            <line x1="296" y1="160" x2="360" y2="190" />
          </g>

          {/* Beveled 3D oak desk */}
          <polygon points="68,292 108,268 852,268 892,292" fill="#414e62" />
          <rect x="68" y="292" width="824" height="18" fill="#232c3a" />
          <polygon points="112,310 144,310 144,440 112,440" fill="#18202c" />
          <polygon points="816,310 848,310 848,440 816,440" fill="#121822" />

          {/* 3D glowing oscilloscope */}
          <polygon points="210,198 228,184 352,184 334,198" fill="#4f6078" />
          <polygon points="334,198 352,184 352,261 334,275" fill="#1f2937" />
          <rect x="210" y="198" width="124" height="77" fill="#2d3a4c" stroke="#7c92ad" strokeWidth="1.8" />
          <rect x="224" y="210" width="72" height="48" fill="#0d352a" stroke="#6ff2c8" strokeWidth="1.5" />
          <path d="M226 234 Q242 204 259 234 T294 234" fill="none" stroke="#8fffe0" strokeWidth="2.4" />
          <circle cx="315" cy="222" r="5" fill="#f7cc7d" />
          <circle cx="315" cy="242" r="5" fill="#72cbc7" />

          {/* 3D brass-rimmed steel cassette box */}
          <polygon points="528,232 544,220 664,220 648,232" fill="#4f5f76" />
          <polygon points="648,232 664,220 664,263 648,275" fill="#1d2634" />
          <rect x="528" y="232" width="120" height="43" fill="#2e3b4e" stroke="#f7cc7d" strokeWidth="1.8" />
          <rect x="568" y="246" width="40" height="10" fill="#ffe4ad" fillOpacity="0.82" />
        </>
      )}

      {/* 3. FOREST SHED / 1920 OLD MILL / 1920 BROADCAST TOWER */}
      {(theme === 'forest_shed' || theme === 'mill_1920' || theme === 'tower_1920') && (
        <>
          {/* Faceted 3D timber chamber framing */}
          <polygon points="168,62 792,62 752,96 208,96" fill={mixHex(pal.ridgeLit, pal.accent, 0.14)} />
          <polygon points="168,62 208,96 208,354 168,378" fill={pal.ridgeMid} />
          <polygon points="792,62 752,96 752,354 792,378" fill={pal.ridgeDark} />
          <rect x="208" y="96" width="544" height="258" fill={mixHex(pal.skyBot, '#090b0f', 0.42)} stroke={pal.accent} strokeOpacity="0.32" strokeWidth="1.5" />
          {Array.from({ length: 12 }).map((_, i) => (
            <polygon
              key={i}
              points={`${226 + i * 44},96 ${248 + i * 44},96 ${248 + i * 44},354 ${226 + i * 44},354`}
              fill={i % 2 === 0 ? pal.ridgeMid : pal.ridgeDark}
              fillOpacity="0.32"
            />
          ))}

          {theme === 'forest_shed' && (
            <g transform="translate(412, 162)">
              {/* Beveled 3D iron symbol latch */}
              <polygon points="0,12 18,0 134,0 116,12" fill="#52647c" />
              <polygon points="116,12 134,0 134,126 116,138" fill="#192230" />
              <rect x="0" y="12" width="116" height="126" fill="#253142" stroke="#f7cc7d" strokeWidth="2.4" />
              <polygon points="14,32 102,32 102,118 14,118" fill="#131a24" stroke="#72cbc7" strokeOpacity="0.45" />
              <text x="58" y="84" textAnchor="middle" fill="#ffe6b5" fontSize="24" letterSpacing="6">
                △∞◈
              </text>
            </g>
          )}

          {theme === 'mill_1920' && (
            <g transform="translate(480, 224)">
              {/* Luminous 3D faceted copper induction coil */}
              <polygon points="0,-118 96,-48 96,48 0,118 -96,48 -96,-48" fill={pal.accent} fillOpacity="0.1" stroke="#fde4b2" strokeOpacity="0.55" strokeWidth="1.8" />
              <polygon points="-56,-76 0,-96 56,-76 0,-56" fill="#f7cc7d" fillOpacity="0.4" />
              {Array.from({ length: 10 }).map((_, i) => {
                const cy = -64 + i * 14;
                return (
                  <g key={i}>
                    <polygon points={`-52,${cy} 0,${cy - 9} 52,${cy} 0,${cy + 9}`} fill="none" stroke={i % 2 === 0 ? '#fde4b2' : '#e6a852'} strokeWidth="2.6" />
                  </g>
                );
              })}
              <polygon points="0,-24 20,0 0,24 -20,0" fill="#fff4d6" fillOpacity="0.92" />
              <circle cx="0" cy="0" r="42" fill="#ffe09e" fillOpacity="0.25" />
            </g>
          )}

          {theme === 'tower_1920' && (
            <g>
              <polygon points="480,38 386,356 480,322" fill="#61492c" fillOpacity="0.42" />
              <polygon points="480,38 574,356 480,322" fill="#2c2114" fillOpacity="0.55" />
              <g stroke="#fde4b2" fill="none">
                <path d="M480 38 L386 356 M480 38 L574 356 M416 250 L544 250 M440 168 L520 168 M480 38 L480 356" strokeWidth="2.4" />
                <polygon points="480,8 510,38 480,68 450,38" strokeOpacity="0.65" strokeWidth="1.4" />
                <circle cx="480" cy="38" r="14" fill="#fff5d8" />
                <circle cx="480" cy="38" r="54" strokeOpacity="0.48" strokeDasharray="6 6" />
                <circle cx="480" cy="38" r="102" strokeOpacity="0.28" />
              </g>
            </g>
          )}
        </>
      )}

      {/* 4A. SUB-STATION BASEMENT (S1 E4 · 1986) — Distinct 3D Low-Poly Perspective Power Vault */}
      {theme === 'substation' && (
        <>
          {/* 1-point perspective concrete ceiling & side wall facets */}
          <polygon points="0,0 130,68 830,68 960,0" fill="#0c121b" />
          <polygon points="0,0 130,68 130,316 0,440" fill="#131c29" />
          <polygon points="960,0 830,68 830,316 960,440" fill="#0d141e" />
          <rect x="130" y="68" width="700" height="248" fill="#101824" stroke="#2d3c50" strokeWidth="1.2" />
          {/* Overhead steel ceiling ribs */}
          {[22, 48].map((y, i) => (
            <polygon
              key={y}
              points={`${i * 42},${y} ${960 - i * 42},${y} ${960 - i * 42 - 14},${y + 10} ${i * 42 + 14},${y + 10}`}
              fill="#1c2738"
              stroke="#465872"
              strokeOpacity="0.45"
            />
          ))}
          {/* Hanging sodium industrial fixtures & volumetric diagonal light cones */}
          {[250, 480, 710].map((cx, i) => (
            <g key={`lamp_${cx}`}>
              <polygon
                points={`${cx - 18},68 ${cx + 18},68 ${cx + 118},366 ${cx - 118},366`}
                fill={`url(#beam_${uid})`}
                fillOpacity={i === 1 ? 0.5 : 0.34}
              />
              <polygon points={`${cx - 24},62 ${cx + 24},62 ${cx + 18},72 ${cx - 18},72`} fill="#3b495e" />
              <rect x={cx - 12} y="70" width="24" height="4" fill="#ffe6b0" />
            </g>
          ))}
          {/* Specular wet concrete floor & hazard stripe */}
          <polygon points="130,316 830,316 960,440 0,440" fill="#0b111a" />
          <polygon points="150,322 810,322 895,412 65,412" fill="#162232" fillOpacity="0.72" />
          <polygon points="210,328 750,328 765,334 195,334" fill="#e8ac4e" fillOpacity="0.35" />
          {/* Braided overhead copper busbars & catenary power cables */}
          <path d="M130 98 Q305 130 480 96 T830 98" fill="none" stroke="#c98531" strokeWidth="3.2" strokeOpacity="0.78" />
          <path d="M130 112 Q305 144 480 110 T830 112" fill="none" stroke="#70c7c4" strokeWidth="2" strokeOpacity="0.62" />
          {/* Three sculpted 3D low-poly transformer bays */}
          {[246, 480, 714].map((cx, idx) => {
            const hero = idx === 1;
            const x = cx - 72;
            return (
              <g key={cx} transform={`translate(${x}, 116)`}>
                {/* Floor reflection silhouette */}
                <polygon points="4,200 138,200 154,282 -12,282" fill={hero ? '#e8ac4e' : '#70c7c4'} fillOpacity="0.11" />
                {/* 3D roof & side extrusion */}
                <polygon points="0,18 22,0 156,0 134,18" fill={hero ? '#4b3b24' : '#2f4056'} />
                <polygon points="134,18 156,0 156,184 134,202" fill="#0a1018" />
                {/* Front low-poly diagonal shading split */}
                <polygon points="0,18 134,18 0,202" fill={hero ? '#2a241b' : '#1f2c3e'} />
                <polygon points="134,18 134,202 0,202" fill={hero ? '#1c1812' : '#16202e'} />
                <rect x="0" y="18" width="134" height="184" fill="none" stroke={hero ? '#ffe09e' : '#7cc2be'} strokeOpacity="0.62" strokeWidth="1.6" />
                {/* Ceramic insulator bushings on top */}
                {[34, 67, 100].map((bx) => (
                  <g key={bx}>
                    <polygon points={`${bx - 6},8 ${bx + 6},8 ${bx + 4},-12 ${bx - 4},-12`} fill="#c99557" />
                    <line x1={bx} y1="-12" x2={bx} y2="-22" stroke="#ffe4ad" strokeWidth="1.6" />
                  </g>
                ))}
                {/* Illuminated oscilloscope / gauge bezel */}
                <ellipse cx="67" cy="62" rx="46" ry="22" fill={hero ? '#ffe5ad' : '#8ef0eb'} fillOpacity="0.1" />
                <polygon points="16,38 118,38 118,86 16,86" fill="#060c13" stroke={hero ? '#f2c26f' : '#70c7c4'} strokeWidth="1.4" />
                <path
                  d={`M24 62 Q44 ${44 + idx * 8} 66 60 T110 ${54 - idx * 4}`}
                  fill="none"
                  stroke={hero ? '#ffe5ad' : '#8ef0eb'}
                  strokeWidth="2.4"
                />
                {/* Glass screen specular reflection slash */}
                <polygon points="20,40 44,40 28,84 18,84" fill="#ffffff" fillOpacity="0.07" />
                {/* Analog twin dials */}
                <circle cx="44" cy="118" r="14" fill="#0c1520" stroke="#9fb0c2" strokeWidth="1.2" />
                <line x1="44" y1="118" x2={44 + (idx - 1) * 7} y2="108" stroke="#f2c26f" strokeWidth="1.8" />
                <circle cx="90" cy="118" r="14" fill="#0c1520" stroke="#9fb0c2" strokeWidth="1.2" />
                <line x1="90" y1="118" x2={96 - idx * 5} y2="109" stroke="#70c7c4" strokeWidth="1.8" />
                {/* Cooling louver fins & corner brass rivets */}
                {[150, 162, 174, 186].map((ly) => (
                  <rect key={ly} x="20" y={ly} width="94" height="5" fill={hero ? '#e8ac4e' : '#70c7c4'} fillOpacity="0.28" />
                ))}
                <circle cx="8" cy="26" r="2" fill="#d99b43" fillOpacity="0.65" />
                <circle cx="126" cy="26" r="2" fill="#d99b43" fillOpacity="0.65" />
                <text x="67" y="144" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" letterSpacing="2" className="font-mono">
                  UNIT 0{idx + 1}
                </text>
              </g>
            );
          })}
          {/* Side wall junction conduit & warning beacon halo */}
          <polygon points="32,140 88,162 88,282 32,312" fill="#1a2433" stroke="#e8ac4e" strokeOpacity="0.45" />
          <circle cx="60" cy="186" r="20" fill="#f0725f" fillOpacity="0.16" />
          <circle cx="60" cy="186" r="5" fill="#f0725f" className="scene-beacon" />
        </>
      )}

      {/* 4B. 2019 RELAY BUNKER (S3 E4 · 2019) — Cold Phosphor-Blue Acoustic Monitoring Vault */}
      {theme === 'bunker_2019' && (
        <>
          {/* Angled brutalist blast chamber walls */}
          <polygon points="0,0 160,54 800,54 960,0" fill="#09101c" />
          <polygon points="0,0 160,54 160,318 0,440" fill="#111d30" />
          <polygon points="960,0 800,54 800,318 960,440" fill="#0c1524" />
          <rect x="160" y="54" width="640" height="264" fill="#0d1726" stroke="#4f75a8" strokeOpacity="0.5" strokeWidth="1.4" />
          {/* Acoustic low-poly baffles on ceiling */}
          {[220, 340, 460, 580, 700].map((bx) => (
            <polygon key={bx} points={`${bx - 42},54 ${bx + 42},54 ${bx},72`} fill="#192b44" stroke="#8ab4f8" strokeOpacity="0.25" />
          ))}
          {/* Glossy dark raised server floor */}
          <polygon points="160,318 800,318 960,440 0,440" fill="#070d16" />
          {[280, 400, 520, 640, 760].map((fx) => (
            <line key={fx} x1={fx} y1="318" x2={480 + (fx - 480) * 1.65} y2="440" stroke="#8ab4f8" strokeOpacity="0.14" strokeWidth="1" />
          ))}
          <polygon points="310,318 650,318 760,440 200,440" fill="#8ab4f8" fillOpacity="0.1" />
          {/* Panoramic central spectral wall screen (4-era harmonic lock) */}
          <ellipse cx="480" cy="165" rx="220" ry="96" fill="#8ab4f8" fillOpacity="0.1" />
          <polygon points="292,94 668,94 668,236 292,236" fill="#060e1a" stroke="#8ab4f8" strokeWidth="2" />
          <polygon points="292,94 668,94 480,165" fill="#8ab4f8" fillOpacity="0.06" />
          <polygon points="304,96 368,96 322,234 294,234" fill="#ffffff" fillOpacity="0.045" />
          {/* Gridlines & 4-era convergence waveform */}
          {[130, 165, 200].map((gy) => (
            <line key={gy} x1="306" y1={gy} x2="654" y2={gy} stroke="#8ab4f8" strokeOpacity="0.18" strokeDasharray="3 5" />
          ))}
          <polyline
            points="306,174 348,174 374,142 398,198 424,126 452,208 480,114 508,210 534,132 560,196 588,150 612,174 654,174"
            fill="none"
            stroke="#9ed0ff"
            strokeWidth="2.6"
          />
          <polyline
            points="306,174 388,174 426,148 480,126 534,154 574,174 654,174"
            fill="none"
            stroke="#f2c26f"
            strokeOpacity="0.82"
            strokeWidth="1.6"
          />
          <text x="480" y="116" textAnchor="middle" fill="#a6c7fb" fontSize="10" letterSpacing="3.5" className="font-mono">
            RELAY 2019 · 86.6 ↔ 119.6 SYNC
          </text>
          {/* Side telemetry server racks + floor reflection strips */}
          {[184, 692].map((rx, idx) => (
            <g key={rx} transform={`translate(${rx}, 88)`}>
              <polygon points="4,230 80,230 96,296 -12,296" fill="#70c7c4" fillOpacity="0.07" />
              <polygon points="0,0 84,0 84,228 0,228" fill="#122034" stroke="#5c84b8" strokeOpacity="0.55" strokeWidth="1.3" />
              <polygon points="0,0 84,0 0,228" fill="#192b45" fillOpacity="0.55" />
              {[20, 52, 84, 116, 148, 180].map((sy, j) => (
                <g key={sy}>
                  <rect x="10" y={sy} width="64" height="20" fill="#08101c" stroke="#31496b" />
                  <circle cx="20" cy={sy + 10} r="2.6" fill={j === 2 && idx === 0 ? '#f2c26f' : '#70c7c4'} />
                  <circle cx="30" cy={sy + 10} r="2.6" fill={j % 2 === 0 ? '#8ab4f8' : '#2a3d58'} />
                  <rect x="42" y={sy + 7} width="24" height="6" fill="#8ab4f8" fillOpacity="0.28" />
                </g>
              ))}
            </g>
          ))}
          {/* Foreground bevelled operator console desk with dual CRT glows */}
          <polygon points="274,264 686,264 728,318 232,318" fill="#1b2c44" stroke="#8ab4f8" strokeOpacity="0.55" strokeWidth="1.4" />
          <line x1="274" y1="264" x2="686" y2="264" stroke="#c3dcff" strokeOpacity="0.35" strokeWidth="1.2" />
          <polygon points="232,318 728,318 712,354 248,354" fill="#0f1a2b" />
          <ellipse cx="382" cy="290" rx="68" ry="18" fill="#70c7c4" fillOpacity="0.14" />
          <polygon points="320,276 446,276 456,304 308,304" fill="#07111e" stroke="#70c7c4" strokeOpacity="0.72" />
          <polyline points="326,292 346,292 358,283 374,297 390,285 406,292 438,292" fill="none" stroke="#8ef0eb" strokeWidth="1.5" />
          <ellipse cx="578" cy="290" rx="68" ry="18" fill="#f2c26f" fillOpacity="0.14" />
          <polygon points="514,276 640,276 652,304 504,304" fill="#07111e" stroke="#f2c26f" strokeOpacity="0.72" />
          <polyline points="522,292 544,292 558,282 574,298 592,286 608,292 634,292" fill="none" stroke="#ffe4ad" strokeWidth="1.5" />
        </>
      )}

      {/* 5. TUNNEL 04 / 02:12 TEMPORAL DOOR */}
      {(theme === 'tunnel' || theme === 'temporal_door') && (
        <>
          {/* Nested octagonal low-poly 3D tunnel ribs */}
          {[260, 206, 156, 110, 68].map((r, i) => {
            const topY = 232 - r * 0.78;
            const shY = 232 - r * 0.32;
            const col = i === 4 ? pal.accentBright : mixHex(pal.ridgeDark, pal.ridgeLit, i * 0.22);
            return (
              <g key={r}>
                <polygon
                  points={`${480 - r},398 ${480 - r},${shY} ${480 - r * 0.56},${topY} ${480 + r * 0.56},${topY} ${480 + r},${shY} ${480 + r},398`}
                  fill={i === 4 ? pal.accent : col}
                  fillOpacity={i === 4 ? 0.36 : 0.45}
                  stroke={i === 4 ? pal.accentBright : mixHex('#5d728d', pal.accentBright, i * 0.2)}
                  strokeWidth={i === 4 ? 3 : 1.8}
                />
              </g>
            );
          })}
          {/* Radiant 3D floor reflection */}
          <polygon points="220,398 412,286 548,286 740,398" fill={pal.ridgeDark} />
          <polygon points="348,398 430,286 530,286 612,398" fill={pal.accentBright} fillOpacity="0.28" />
          <polygon points="480,178 532,208 532,258 480,288 428,258 428,208" fill={pal.accentBright} fillOpacity="0.32" stroke={pal.accentBright} strokeWidth="2" />
          <text x="480" y="238" textAnchor="middle" fill="#ffffff" fontSize="20" letterSpacing="5" className="font-mono">
            02:12
          </text>
        </>
      )}

      {/* 6. ORBIT ARCADE (1986) */}
      {theme === 'arcade' && (
        <>
          {/* Retro low-poly floor sheen */}
          <polygon points="80,352 880,352 960,440 0,440" fill="#172434" />
          <polygon points="380,352 580,352 640,440 320,440" fill="#ffd98a" fillOpacity="0.22" />
          {[160, 310, 460, 610, 760].map((x, idx) => {
            const hero = idx === 2;
            const screenFill = hero ? '#4a3110' : '#103442';
            const glow = hero ? '#ffe2a6' : '#7ee8e2';
            return (
              <g key={x} transform={`translate(${x - 54}, 88)`}>
                {/* 3D extruded cabinet side */}
                <polygon points="98,0 116,12 118,262 98,274" fill="#0d141f" />
                <polygon points="10,0 98,0 116,12 28,12" fill={hero ? '#594225' : '#2f4157'} />
                {/* Front angled bezel */}
                <polygon points="10,0 98,0 106,96 98,274 6,274 0,96" fill={hero ? '#292218' : '#1d2838'} stroke={glow} strokeWidth={hero ? 2.4 : 1.5} />
                {/* Lit marquee */}
                <rect x="16" y="10" width="76" height="18" fill={glow} fillOpacity={hero ? 0.9 : 0.45} />
                {/* Glowing CRT */}
                <polygon points="16,44 92,44 96,102 12,102" fill={screenFill} stroke={glow} strokeWidth="1.8" />
                <text x="54" y="79" textAnchor="middle" fill={glow} fontSize="13" className="font-mono">
                  {hero ? '06 · 86.6' : `0${idx + 1}`}
                </text>
                {/* Control deck bevel */}
                <polygon points="6,112 102,112 108,134 0,134" fill={hero ? '#4d3a20' : '#2c3d52'} />
              </g>
            );
          })}
        </>
      )}

      {/* 7A. KELLER STUDY (S2 E2 · 2019) — Red-Thread Detective Wall & Banker Lamp */}
      {theme === 'keller_study' && (
        <>
          {/* Perspective study walls & Venetian-blind window moonlight */}
          <polygon points="0,0 140,42 140,322 0,440" fill="#121d2d" />
          <polygon points="960,0 842,42 842,322 960,440" fill="#0b121e" />
          <rect x="140" y="42" width="702" height="280" fill="#101824" />
          {/* Moonlit window on left wall casting angled bars */}
          <polygon points="24,62 112,86 112,262 24,296" fill="#23415f" stroke="#8ab4f8" strokeOpacity="0.45" strokeWidth="1.2" />
          {[104, 134, 164, 194, 224].map((wy) => (
            <line key={wy} x1="24" y1={wy} x2="112" y2={wy + 12} stroke="#0c1522" strokeWidth="3.5" />
          ))}
          <polygon points="112,86 310,142 310,318 112,262" fill="#8ab4f8" fillOpacity="0.08" />
          {/* Recessed bevelled wooden frame evidence corkboard */}
          <polygon points="168,54 812,54 794,72 186,72" fill="#3a2d21" />
          <polygon points="168,54 186,72 186,282 168,300" fill="#2b2118" />
          <polygon points="812,54 794,72 794,282 812,300" fill="#1b140e" />
          <rect x="186" y="72" width="608" height="210" fill="#181c24" stroke="#d99b43" strokeOpacity="0.38" strokeWidth="1.4" />
          {/* Subtle cork triangulation */}
          <polygon points="186,72 490,72 340,282 186,282" fill="#202531" fillOpacity="0.6" />
          <polygon points="490,72 794,72 794,282 620,175" fill="#141820" fillOpacity="0.65" />
          {/* Four tilted faceted polaroids pinned across the 33-year loop */}
          {[
            { x: 266, y: 112, rot: -4, yr: '1920', tag: 'TOWER' },
            { x: 410, y: 158, rot: 3, yr: '1953', tag: 'SITE A' },
            { x: 554, y: 108, rot: -2, yr: '1986', tag: 'SIGNAL' },
            { x: 698, y: 154, rot: 4, yr: '2019', tag: 'RETURN' },
          ].map((c) => (
            <g key={c.yr} transform={`translate(${c.x}, ${c.y}) rotate(${c.rot})`}>
              <rect x="-50" y="5" width="108" height="84" fill="#04070b" fillOpacity="0.6" />
              <polygon points="-54,0 54,0 -54,82" fill="#e2e8f0" fillOpacity="0.92" />
              <polygon points="54,0 54,82 -54,82" fill="#cbd5e1" fillOpacity="0.88" />
              <rect x="-46" y="8" width="92" height="50" fill="#142131" />
              <polygon points="-46,58 -14,28 14,48 46,22 46,58" fill="#29405b" />
              <circle cx="0" cy="-2" r="4.5" fill="#f06754" stroke="#fff" strokeWidth="0.8" />
              <text x="0" y="40" textAnchor="middle" fill="#ffe6b5" fontSize="14" fontWeight="700" className="font-mono">
                {c.yr}
              </text>
              <text x="0" y="73" textAnchor="middle" fill="#1e293b" fontSize="8.5" letterSpacing="2" className="font-mono">
                {c.tag}
              </text>
            </g>
          ))}
          {/* Taut glowing red evidence thread network */}
          <path d="M266 110 L410 156 L554 106 L698 152" fill="none" stroke="#ff6c57" strokeWidth="2.5" />
          <path d="M266 110 L554 106 M410 156 L698 152" fill="none" stroke="#f2c26f" strokeOpacity="0.58" strokeWidth="1.3" strokeDasharray="5 5" />
          {/* Foreground desk with warm brass lamp light cone & halo */}
          <polygon points="88,322 872,322 960,440 0,440" fill="#1b1612" stroke="#4d3d2b" strokeWidth="1.4" />
          <line x1="88" y1="322" x2="872" y2="322" stroke="#8a7254" strokeOpacity="0.38" strokeWidth="1.2" />
          <polygon points="734,264 786,264 892,430 520,430" fill="#ffd98a" fillOpacity="0.22" />
          <ellipse cx="760" cy="268" rx="74" ry="38" fill="#ffd98a" fillOpacity="0.16" />
          {/* Faceted articulated desk lamp */}
          <g transform="translate(742, 232)">
            <polygon points="36,96 76,96 68,86 44,86" fill="#a87630" />
            <polyline points="56,88 70,42 22,22" fill="none" stroke="#d9a14a" strokeWidth="4" />
            <polygon points="2,28 34,8 42,30 -4,40" fill="#c98f3a" stroke="#ffe4ad" strokeWidth="1" />
            <ellipse cx="18" cy="35" rx="18" ry="4" fill="#fff0c4" />
          </g>
          {/* Open archival dossier & cassette stack on desk */}
          <polygon points="274,344 434,344 452,392 252,392" fill="#d8cbb4" />
          <polygon points="354,344 434,344 452,392 354,392" fill="#bfb198" />
          <line x1="286" y1="358" x2="342" y2="358" stroke="#5c4c38" strokeWidth="1.4" />
          <line x1="282" y1="368" x2="344" y2="368" stroke="#5c4c38" strokeWidth="1.1" />
          <line x1="368" y1="358" x2="424" y2="358" stroke="#7d2e28" strokeWidth="1.4" />
          <polygon points="512,350 584,350 594,376 504,376" fill="#232f40" stroke="#70c7c4" strokeWidth="1.2" />
          <circle cx="534" cy="363" r="4" fill="#0d131c" stroke="#f2c26f" strokeWidth="1" />
          <circle cx="566" cy="363" r="4" fill="#0d131c" stroke="#f2c26f" strokeWidth="1" />
        </>
      )}

      {/* 7B. 1953 MUNICIPAL ARCHIVE (S2 E4 · 1953) — Dual Backlit Light-Tables & Microfiche Stacks */}
      {theme === 'archive' && (
        <>
          <polygon points="0,0 180,58 780,58 960,0" fill="#0a161a" />
          <polygon points="0,0 180,58 180,312 0,440" fill="#102228" />
          <polygon points="960,0 780,58 780,312 960,440" fill="#0c1b20" />
          <rect x="180" y="58" width="600" height="254" fill="#0d1e24" />
          {/* Receding rows of tall steel filing cabinets left & right */}
          {[
            { x: 26, y: 66, w: 120, h: 280 },
            { x: 814, y: 66, w: 120, h: 280 },
          ].map((cab, ci) => (
            <g key={ci}>
              <rect x={cab.x} y={cab.y} width={cab.w} height={cab.h} fill="#162d35" stroke="#5ba4a4" strokeOpacity="0.45" strokeWidth="1.4" />
              {[0, 1, 2, 3, 4].map((row) => (
                <g key={row}>
                  <rect x={cab.x + 10} y={cab.y + 14 + row * 52} width={cab.w - 20} height="42" fill="#0e1f26" stroke="#3b6870" />
                  <rect x={cab.x + cab.w / 2 - 14} y={cab.y + 26 + row * 52} width="28" height="10" fill="#e8ac4e" fillOpacity="0.65" />
                </g>
              ))}
            </g>
          ))}
          {/* Back archive shelves with survey boxes */}
          {[112, 168, 224].map((sy) => (
            <g key={sy}>
              <line x1="204" y1={sy} x2="756" y2={sy} stroke="#497d82" strokeWidth="2.5" />
              {[224, 296, 368, 534, 606, 678].map((bx) => (
                <rect key={bx} x={bx} y={sy - 32} width="54" height="30" fill="#1a343d" stroke="#7cd1cc" strokeOpacity="0.35" />
              ))}
            </g>
          ))}
          {/* Suspended enamel pendant lamp casting teal-gold volumetric cone */}
          <line x1="480" y1="0" x2="480" y2="94" stroke="#7cd1cc" strokeWidth="2" />
          <ellipse cx="480" cy="116" rx="68" ry="26" fill="#fff3d1" fillOpacity="0.14" />
          <polygon points="444,108 516,108 748,376 212,376" fill={`url(#beam_${uid})`} fillOpacity="0.48" />
          <polygon points="434,110 462,92 498,92 526,110" fill="#2d6366" stroke="#c9f6f2" strokeWidth="1.2" />
          <ellipse cx="480" cy="110" rx="34" ry="5" fill="#fff3d1" />
          {/* Tilted dual backlit photo-comparison light-table in foreground */}
          <polygon points="180,312 780,312 960,440 0,440" fill="#071115" />
          <polygon points="210,280 750,280 806,396 154,396" fill="#1f353d" stroke="#7cd1cc" strokeWidth="1.6" />
          <line x1="210" y1="280" x2="750" y2="280" stroke="#b9f2ee" strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Left glowing glass plate (1953) */}
          <polygon points="244,296 462,296 456,374 208,374" fill="#b9f2ee" fillOpacity="0.88" />
          <polygon points="262,362 324,316 392,350 442,324 440,362" fill="#18363c" fillOpacity="0.8" />
          <polygon points="254,298 292,298 242,372 214,372" fill="#ffffff" fillOpacity="0.22" />
          <text x="344" y="346" textAnchor="middle" fill="#081c20" fontSize="14" fontWeight="700" className="font-mono">
            PLATE 1953
          </text>
          {/* Right glowing glass plate (1986) */}
          <polygon points="498,296 716,296 752,374 504,374" fill="#ffe6b5" fillOpacity="0.9" />
          <polygon points="518,362 580,316 648,350 704,324 720,362" fill="#2e2314" fillOpacity="0.82" />
          <polygon points="508,298 546,298 534,372 508,372" fill="#ffffff" fillOpacity="0.22" />
          <text x="616" y="346" textAnchor="middle" fill="#211508" fontSize="14" fontWeight="700" className="font-mono">
            PLATE 1986
          </text>
          {/* Magnifying loupe resting over the seam with brass rim highlight & lens sheen */}
          <ellipse cx="480" cy="336" rx="34" ry="26" fill="#ffe6b5" fillOpacity="0.16" />
          <circle cx="480" cy="336" r="24" fill="#0d2226" fillOpacity="0.4" stroke="#f2c26f" strokeWidth="3.2" />
          <path d="M466,326 Q480,316 494,326" fill="none" stroke="#ffffff" strokeOpacity="0.55" strokeWidth="1.4" strokeLinecap="round" />
        </>
      )}

      {/* 7C. 1953 CLINICAL VAULT (S3 E3 · 1953) — Infirmary Basement, Radiograph Lightbox & Acoustic Cylinder */}
      {theme === 'vault_1953' && (
        <>
          {/* Tiled concrete infirmary basement walls & recessed slab ceiling */}
          <polygon points="0,0 165,46 795,46 960,0" fill="#091418" />
          <polygon points="0,0 165,46 165,322 0,440" fill="#102329" />
          <polygon points="960,0 795,46 795,322 960,440" fill="#0c1a1f" />
          <rect x="165" y="46" width="630" height="276" fill="#0d1e23" stroke="#5ba4a4" strokeOpacity="0.4" />
          {/* Ceramic infirmary wall tile grid */}
          {[102, 158, 214, 270].map((ty) => (
            <line key={ty} x1="165" y1={ty} x2="795" y2={ty} stroke="#7cd1cc" strokeOpacity="0.12" />
          ))}
          {[255, 345, 435, 525, 615, 705].map((tx) => (
            <line key={tx} x1={tx} y1="46" x2={tx} y2="322" stroke="#7cd1cc" strokeOpacity="0.12" />
          ))}
          {/* Overhead exposed steam conduit & valve wheel */}
          <line x1="165" y1="62" x2="795" y2="62" stroke="#3c676e" strokeWidth="4" />
          <circle cx="230" cy="62" r="9" fill="none" stroke="#c98531" strokeWidth="2.2" />
          {/* Specular damp stone floor */}
          <polygon points="165,322 795,322 960,440 0,440" fill="#071115" />
          <polygon points="270,322 690,322 790,440 170,440" fill="#7cd1cc" fillOpacity="0.1" />

          {/* LEFT WALL: Olive-green steel clinic filing cabinets (Drawer C · #33 ajar) */}
          <g transform="translate(182, 118)">
            <polygon points="0,8 18,0 124,0 106,8" fill="#2d4c45" />
            <polygon points="106,8 124,0 124,196 106,204" fill="#132622" />
            <rect x="0" y="8" width="106" height="196" fill="#1d3832" stroke="#5f9c8f" strokeOpacity="0.55" strokeWidth="1.4" />
            {[0, 1, 2].map((row) => {
              const dy = 20 + row * 58;
              const isAjar = row === 1;
              return (
                <g key={row} transform={isAjar ? 'translate(8, 2)' : undefined}>
                  <rect
                    x="10"
                    y={dy}
                    width="86"
                    height="46"
                    fill={isAjar ? '#274941' : '#162c27'}
                    stroke={isAjar ? '#f2c374' : '#4a7f74'}
                    strokeWidth={isAjar ? 1.5 : 1}
                  />
                  {isAjar && (
                    <>
                      <polygon points="14,2 78,2 82,12 18,12" transform={`translate(0, ${dy - 8})`} fill="#dfd1b2" />
                      <rect x="26" y={dy - 9} width="22" height="5" fill="#d97b54" />
                    </>
                  )}
                  <rect x="38" y={dy + 12} width="30" height="10" fill="#e8ac4e" fillOpacity={isAjar ? 0.85 : 0.45} />
                  <rect x="44" y={dy + 28} width="18" height="4" fill="#cbd5e1" fillOpacity="0.65" />
                </g>
              );
            })}
            <text x="53" y="96" textAnchor="middle" fill="#101a18" fontSize="7.5" fontWeight="700" className="font-mono">
              #33
            </text>
          </g>

          {/* CENTER-LEFT WALL: Illuminated 1953 Dental X-Ray Radiograph Lightbox */}
          <g transform="translate(322, 82)">
            <rect x="0" y="0" width="214" height="132" fill="#172d34" stroke="#7cd1cc" strokeWidth="2" />
            <rect x="10" y="10" width="194" height="112" fill="#9de8eb" fillOpacity="0.88" />
            {/* Dark radiographic film mounted under brass clips */}
            <rect x="22" y="18" width="170" height="96" fill="#0d2229" fillOpacity="0.92" stroke="#478791" />
            <rect x="52" y="12" width="14" height="9" fill="#c98531" />
            <rect x="148" y="12" width="14" height="9" fill="#c98531" />
            {/* Glowing mandible bone arc & lower molar roots */}
            <path
              d="M38 56 Q107 40 176 56 Q168 92 107 96 Q46 92 38 56 Z"
              fill="#4fa8b2"
              fillOpacity="0.22"
              stroke="#8ce5ea"
              strokeOpacity="0.48"
              strokeWidth="1.2"
            />
            {[56, 76, 98, 120, 142, 160].map((tx, idx) => {
              const anomalous = idx === 2;
              return (
                <g key={tx}>
                  <path
                    d={`M${tx - 6},58 L${tx + 6},58 L${tx + 5},76 L${tx + 2},92 L${tx},80 L${tx - 2},92 L${tx - 5},76 Z`}
                    fill={anomalous ? '#b5f3f7' : '#79cdd4'}
                    fillOpacity={anomalous ? 0.85 : 0.55}
                  />
                  {anomalous && (
                    <>
                      <polygon points={`${tx - 4},61 ${tx + 4},61 ${tx + 3},68 ${tx - 3},68`} fill="#ffffff" />
                      <circle cx={tx} cy="65" r="11" fill="none" stroke="#f7cf80" strokeDasharray="2 2" strokeWidth="1.3" />
                    </>
                  )}
                </g>
              );
            })}
            <text x="107" y="108" textAnchor="middle" fill="#a7f3f7" fontSize="8" letterSpacing="2" className="font-mono">
              SUBJ 33 · MOLAR #19 RESIN
            </text>
          </g>

          {/* FOREGROUND EXAM BENCH: Gooseneck Lamp, Enamel Surgical Tray & Folder #33 */}
          <polygon points="154,322 572,322 618,408 118,408" fill="#18222a" stroke="#4f7079" strokeWidth="1.4" />
          <polygon points="118,408 618,408 612,424 124,424" fill="#0d1419" />
          {/* Warm amber desk-lamp light cone */}
          <polygon points="484,228 524,228 594,394 268,394" fill="#ffd98a" fillOpacity="0.2" />
          {/* Gooseneck desk lamp */}
          <g transform="translate(476, 204)">
            <ellipse cx="36" cy="120" rx="20" ry="5" fill="#2d4c45" stroke="#85b5a9" strokeWidth="1" />
            <path d="M36 118 Q54 64 26 24" fill="none" stroke="#c99546" strokeWidth="4" />
            <polygon points="2,30 34,12 42,30 -2,40" fill="#2d635d" stroke="#ffe4ad" strokeWidth="1.2" />
            <ellipse cx="18" cy="35" rx="16" ry="4" fill="#fff2c8" />
          </g>
          {/* Open Manila Folder #33 & Enamel Surgical Tray */}
          <polygon points="310,336 436,336 450,384 294,384" fill="#dcd0b6" stroke="#b39c73" />
          <polygon points="373,336 436,336 450,384 373,384" fill="#c7b798" />
          <line x1="382" y1="350" x2="430" y2="350" stroke="#7d2c22" strokeWidth="2.2" />
          <line x1="382" y1="360" x2="424" y2="360" stroke="#324152" strokeWidth="1.4" />
          {/* Enamel kidney tray with C-60 tape shell + Orbit token */}
          <ellipse cx="242" cy="360" rx="54" ry="18" fill="#d9e7eb" stroke="#7cd1cc" strokeWidth="1.5" />
          <ellipse cx="242" cy="360" rx="44" ry="12" fill="#9fb9c2" />
          <rect x="220" y="354" width="26" height="12" rx="2" fill="#27323f" stroke="#e8ac4e" strokeWidth="1" />
          <circle cx="262" cy="360" r="6" fill="#e8ac4e" stroke="#fff3d1" strokeWidth="1" />

          {/* RIGHT BAY: Glass Acoustic Damper Cylinder & Copper Coil + Flanking Pendulums */}
          <polygon points="576,48 728,48 764,344 544,344" fill={`url(#beam_${uid})`} fillOpacity="0.32" />
          <polygon points="602,94 714,94 714,296 602,296" fill="#7cd1cc" fillOpacity="0.14" stroke="#c9f6f2" strokeWidth="1.7" />
          <polygon points="592,82 724,82 714,94 602,94" fill="#2b525a" stroke="#f2c374" />
          <polygon points="588,296 728,296 742,320 574,320" fill="#1c3940" stroke="#7cd1cc" strokeWidth="1.4" />
          {[126, 152, 178, 204, 230, 256, 280].map((ry) => (
            <ellipse key={ry} cx="658" cy={ry} rx="34" ry="7" fill="none" stroke="#f2c374" strokeWidth="2.8" strokeOpacity="0.88" />
          ))}
          <polygon points="658,120 678,194 658,268 638,194" fill="#ffe6b5" fillOpacity="0.42" stroke="#ffffff" strokeWidth="1.1" className="scene-beacon" />
          {[562, 756].map((px, i) => (
            <g key={px}>
              <line x1={px} y1="48" x2={px + (i === 0 ? 10 : -10)} y2="232" stroke="#f2c374" strokeWidth="1.8" />
              <polygon
                points={`${px + (i === 0 ? 10 : -10)},218 ${px + (i === 0 ? 22 : 2)},238 ${px + (i === 0 ? 10 : -10)},258 ${px + (i === 0 ? -2 : -22)},238`}
                fill="#d49a45"
                stroke="#ffe9be"
                strokeWidth="1.1"
              />
            </g>
          ))}
        </>
      )}

      {/* 8. NULL ROOM / ORIGIN CHAMBER */}
      {(theme === 'null_room' || theme === 'origin_chamber') && (
        <>
          {/* Sculpted 3D low-poly icosahedral resonance core */}
          <g fill="none" stroke={pal.accentBright}>
            <polygon points="480,44 628,130 628,300 480,386 332,300 332,130" strokeOpacity="0.34" strokeWidth="1.4" strokeDasharray="7 8" />
            <polygon points="480,96 582,155 582,275 480,334 378,275 378,155" strokeOpacity="0.6" strokeWidth="1.6" />
          </g>
          {/* Floating 3D crystal octahedron at center */}
          <g transform="translate(480, 215)">
            <polygon points="0,-68 -52,0 0,14" fill={pal.accentBright} fillOpacity="0.72" />
            <polygon points="0,-68 52,0 0,14" fill={pal.accent} fillOpacity="0.6" />
            <polygon points="0,68 -52,0 0,14" fill={pal.secondary} fillOpacity="0.48" />
            <polygon points="0,68 52,0 0,14" fill={pal.ridgeLit} fillOpacity="0.82" />
            <polygon points="0,-68 52,0 0,68 -52,0" fill="none" stroke="#ffffff" strokeOpacity="0.78" strokeWidth="1.4" />
            <circle cx="0" cy="-6" r="14" fill="#ffffff" fillOpacity="0.85" />
          </g>
          {theme === 'origin_chamber' && (
            <g className="font-mono" fill="#f8fbff" fontSize="14" letterSpacing="3.5">
              <text x="480" y="34" textAnchor="middle">1920</text>
              <text x="654" y="220" textAnchor="start">1953</text>
              <text x="480" y="410" textAnchor="middle">2019</text>
              <text x="306" y="220" textAnchor="end">1986</text>
            </g>
          )}
        </>
      )}

      {/* Luminous faceted carrier wave along lower horizon */}
      <polyline
        points="0,376 80,364 160,376 240,388 320,376 400,360 480,376 560,392 640,376 720,364 800,376 880,386 960,376"
        fill="none"
        stroke={pal.accentBright}
        strokeOpacity="0.34"
        strokeWidth="1.6"
      />

      {/* Year & era corner label */}
      <text x="28" y="412" fill="#e6eef8" fillOpacity="0.68" fontSize="11.5" letterSpacing="3" className="font-mono">
        {year} · BLACKWOOD
      </text>
    </svg>
  );
}

export function EndingArt({ endingId }: { endingId: string }) {
  const uid = useId().replace(/:/g, '');
  const palette =
    endingId === 'end_true_origin'
      ? { accent: '#ffd784', secondary: '#9ee8e4', top: '#131b2b', bottom: '#2b2419', label: '02:12 · ZERO BEAT' }
      : endingId === 'end_open_fracture'
      ? { accent: '#7cd9d4', secondary: '#e88b7a', top: '#0c1c24', bottom: '#231723', label: '86.6 ↔ 89.9 FM' }
      : endingId === 'end_eternal_866'
      ? { accent: '#f2b85c', secondary: '#d97b43', top: '#18120c', bottom: '#2d2012', label: '86.6 FM · LOOP' }
      : endingId === 'end_mercy_crossing'
      ? { accent: '#8ee0ad', secondary: '#f7cf80', top: '#0d1c19', bottom: '#1d2d25', label: '02:13 · CLEAR' }
      : endingId === 'end_unwitnessed'
      ? { accent: '#c5a4f0', secondary: '#9eb4cc', top: '#121320', bottom: '#212436', label: 'LOCKER 14 · SEALED' }
      : { accent: '#a8c4e4', secondary: '#7fa0c4', top: '#0e1522', bottom: '#1f2c40', label: '00.0 FM · QUIET' };

  const bgTris = useMemo(
    () =>
      buildLowPolyMesh({
        width: 960,
        height: 400,
        cols: 14,
        rows: 6,
        jitter: 0.36,
        seed: endingId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0) * 17, 33),
        topColor: palette.top,
        bottomColor: palette.bottom,
        lightColor: palette.accent,
        lightX: endingId === 'end_unwitnessed' ? 0.5 : endingId === 'end_open_fracture' ? 0.42 : 0.5,
        lightY: endingId === 'end_true_origin' ? 0.42 : 0.5,
        lightStrength: endingId === 'end_unwitnessed' ? 0.42 : 0.54,
        contrast: 0.19,
      }),
    [endingId, palette.top, palette.bottom, palette.accent]
  );

  const backdrop = ENDING_BACKDROP[endingId] ?? ENDING_BACKDROP.end_quiet_band;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#080c12]" aria-hidden="true">
      <img
        src={backdrop.src}
        alt=""
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-52"
        style={{ filter: backdrop.filter, objectPosition: backdrop.objectPosition }}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 50%, rgba(8,12,18,0.18) 0%, rgba(8,12,18,0.78) 100%)',
        }}
      />
      <svg viewBox="0 0 960 400" preserveAspectRatio="xMidYMid slice" className="relative h-full w-full">
        <defs>
          <radialGradient id={`endGlow_${uid}`} cx="50%" cy="50%" r="56%">
            <stop offset="0%" stopColor={palette.accent} stopOpacity="0.42" />
            <stop offset="56%" stopColor={palette.secondary} stopOpacity="0.14" />
            <stop offset="100%" stopColor="#080c12" stopOpacity="0" />
          </radialGradient>
        </defs>
        <g stroke={palette.accent} strokeOpacity="0.18" strokeWidth="0.6" opacity="0.28">
          {bgTris.map((t, i) => (
            <polygon key={i} points={t.points} fill={t.fill} />
          ))}
        </g>
        <rect width="960" height="400" fill={`url(#endGlow_${uid})`} />

      {endingId === 'end_unwitnessed' && (
        <g>
          {/* Low-poly sealed evidence locker vault door & wax-stamped dossier */}
          <polygon points="340,52 620,52 650,84 650,348 310,348 310,84" fill="#171a29" stroke={palette.accent} strokeOpacity="0.55" strokeWidth="1.5" />
          <polygon points="340,52 480,52 480,200 310,160 310,84" fill="#23283d" opacity="0.85" />
          <polygon points="480,52 620,52 650,84 650,160 480,200" fill="#1b1f32" opacity="0.85" />
          <polygon points="372,96 588,96 588,304 372,304" fill="#0f121d" stroke={palette.secondary} strokeOpacity="0.45" strokeWidth="1.2" />
          {/* Heavy diagonal vault locking bars */}
          <polygon points="372,118 588,268 588,282 372,132" fill={palette.secondary} fillOpacity="0.22" />
          <polygon points="588,118 372,268 372,282 588,132" fill={palette.secondary} fillOpacity="0.22" />
          {/* Faceted wax seal diamond at center */}
          <polygon points="480,126 554,200 480,274 406,200" fill="#2b213d" stroke={palette.accent} strokeWidth="2" />
          <polygon points="480,126 554,200 480,200" fill={palette.accent} fillOpacity="0.22" />
          <polygon points="480,126 406,200 480,200" fill={palette.accent} fillOpacity="0.34" />
          <line x1="80" y1="200" x2="310" y2="200" stroke={palette.accent} strokeOpacity="0.3" strokeDasharray="4 6" />
          <line x1="650" y1="200" x2="880" y2="200" stroke={palette.accent} strokeOpacity="0.3" strokeDasharray="4 6" />
        </g>
      )}

      {endingId === 'end_open_fracture' && (
        <g>
          {/* Twin sheared horizon prism seam */}
          <polygon points="472,0 492,0 462,400 438,400" fill={palette.accent} fillOpacity="0.35" />
          <polygon points="492,0 508,0 478,400 462,400" fill={palette.secondary} fillOpacity="0.32" />
          <polygon points="210,120 465,190 250,270" fill={palette.accent} fillOpacity="0.12" stroke={palette.accent} strokeOpacity="0.55" />
          <polygon points="750,130 495,210 710,285" fill={palette.secondary} fillOpacity="0.12" stroke={palette.secondary} strokeOpacity="0.55" />
          <line x1="80" y1="184" x2="460" y2="184" stroke={palette.accent} strokeOpacity="0.55" strokeWidth="1.5" />
          <line x1="500" y1="216" x2="880" y2="216" stroke={palette.secondary} strokeOpacity="0.55" strokeWidth="1.5" />
        </g>
      )}

      {endingId === 'end_true_origin' && (
        <g>
          {/* Four harmonized era rings + radiant floating octahedron */}
          {[78, 126, 178, 232].map((r, i) => (
            <polygon
              key={r}
              points={`${480},${200 - r} ${480 + r * 0.87},${200 - r * 0.5} ${480 + r * 0.87},${200 + r * 0.5} ${480},${200 + r} ${480 - r * 0.87},${200 + r * 0.5} ${480 - r * 0.87},${200 - r * 0.5}`}
              fill="none"
              stroke={i % 2 === 0 ? palette.accent : palette.secondary}
              strokeOpacity={0.82 - i * 0.14}
              strokeWidth={i === 0 ? 2.2 : 1.3}
            />
          ))}
          <polygon points="480,104 542,200 480,296 418,200" fill={palette.accent} fillOpacity="0.2" stroke="#ffffff" strokeOpacity="0.65" strokeWidth="1.5" />
          <polygon points="480,104 418,200 480,200" fill="#ffeec2" fillOpacity="0.32" />
          <line x1="60" y1="200" x2="900" y2="200" stroke={palette.accent} strokeOpacity="0.5" strokeWidth="1.4" />
        </g>
      )}

      {endingId === 'end_mercy_crossing' && (
        <g>
          {/* Dawn lantern portal & receding low-poly River Road */}
          <polygon points="420,200 540,200 760,400 200,400" fill="#10211c" stroke={palette.accent} strokeOpacity="0.4" />
          <polygon points="472,200 488,200 510,400 450,400" fill={palette.secondary} fillOpacity="0.22" />
          {[68, 118, 172].map((r, i) => (
            <polygon
              key={r}
              points={`${480},${200 - r} ${480 + r * 0.9},${200} ${480},${200 + r} ${480 - r * 0.9},${200}`}
              fill="none"
              stroke={i === 0 ? palette.secondary : palette.accent}
              strokeOpacity={0.78 - i * 0.18}
              strokeWidth={i === 0 ? 2 : 1.2}
            />
          ))}
          <line x1="80" y1="200" x2="880" y2="200" stroke={palette.accent} strokeOpacity="0.45" strokeWidth="1.2" />
        </g>
      )}

      {endingId === 'end_eternal_866' && (
        <g>
          {/* Infinite twin-loop carrier lattice */}
          {[72, 126, 184, 246].map((r, i) => (
            <polygon
              key={r}
              points={`${480},${200 - r} ${480 + r * 0.87},${200 - r * 0.5} ${480 + r * 0.87},${200 + r * 0.5} ${480},${200 + r} ${480 - r * 0.87},${200 + r * 0.5} ${480 - r * 0.87},${200 - r * 0.5}`}
              fill="none"
              stroke={palette.accent}
              strokeOpacity={0.78 - i * 0.14}
              strokeWidth={i === 0 ? 2 : 1.2}
              strokeDasharray={i % 2 === 1 ? '6 10' : undefined}
            />
          ))}
          <polygon points="290,200 385,130 480,200 385,270" fill="none" stroke={palette.secondary} strokeOpacity="0.65" strokeWidth="1.6" />
          <polygon points="480,200 575,130 670,200 575,270" fill="none" stroke={palette.secondary} strokeOpacity="0.65" strokeWidth="1.6" />
          <line x1="80" y1="200" x2="880" y2="200" stroke={palette.accent} strokeOpacity="0.42" strokeWidth="1.2" />
        </g>
      )}

      {endingId !== 'end_unwitnessed' &&
        endingId !== 'end_open_fracture' &&
        endingId !== 'end_true_origin' &&
        endingId !== 'end_mercy_crossing' &&
        endingId !== 'end_eternal_866' && (
          <g>
            {/* Quiet Band: calm still mountain horizon & unwound flatline */}
            <polygon points="0,280 180,210 340,260 480,192 640,254 810,206 960,270 960,400 0,400" fill="#101826" stroke={palette.accent} strokeOpacity="0.3" />
            <polygon points="180,210 340,260 220,340" fill="#172336" />
            <polygon points="480,192 640,254 510,330" fill="#1b2940" />
            <circle cx="480" cy="200" r="88" fill="none" stroke={palette.accent} strokeOpacity="0.45" strokeDasharray="3 9" />
            <line x1="60" y1="200" x2="900" y2="200" stroke={palette.accent} strokeOpacity="0.6" strokeWidth="1.4" />
          </g>
        )}

      <rect x="342" y="181" width="276" height="38" fill="#070a10" fillOpacity="0.82" stroke={palette.accent} strokeOpacity="0.68" strokeWidth="1.2" />
      <text x="480" y="205" textAnchor="middle" fill="#ffffff" fontSize="15" fontWeight="600" letterSpacing="4" className="font-mono">
        {palette.label}
      </text>
    </svg>
    </div>
  );
}
