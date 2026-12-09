import { useId, useState } from 'react';
import type { CharacterEmotionalState, YearKey } from '../../types/game';
import { EMOTION_META } from '../../data/characterIntelligence';

const PORTRAIT_ASSETS: Record<string, { src: string; alt: string }> = {
  daniel: {
    src: '/src/assets/images/portrait_daniel_lind_1796639688434.jpg',
    alt: 'Low-poly 3D portrait of Daniel Lind',
  },
  maren: {
    src: '/src/assets/images/portrait_maren_keller_1796639691590.jpg',
    alt: 'Low-poly 3D portrait of Maren Keller',
  },
  voss: {
    src: '/src/assets/images/portrait_inspector_voss_1796639695584.jpg',
    alt: 'Low-poly 3D portrait of Inspector H. Voss',
  },
  hannah: {
    src: '/src/assets/images/portrait_hannah_mercer_1796639696663.jpg',
    alt: 'Low-poly 3D portrait of Hannah Mercer',
  },
  emil: {
    src: '/src/assets/images/portrait_emil_vance_1796639700023.jpg',
    alt: 'Low-poly 3D portrait of Emil Vance',
  },
  operator: {
    src: '/src/assets/images/portrait_the_operator_1796639700615.jpg',
    alt: 'Low-poly 3D portrait of The Operator',
  },
};

interface PortraitProps {
  personId: string;
  size?: 'sm' | 'md' | 'lg';
  affinity?: number;
  emotion?: CharacterEmotionalState;
  year?: YearKey;
  className?: string;
}

const SIZE_CLS = {
  sm: 'h-11 w-11',
  md: 'h-14 w-14',
  lg: 'h-20 w-20',
};

/**
 * Low-poly 3D faceted noir portraits for all 6 cast members with rendered
 * Blender-style flat-shaded artwork, affinity rim lighting, and SVG fallback.
 */
export function CharacterPortrait({
  personId,
  size = 'md',
  affinity,
  emotion,
  year,
  className = '',
}: PortraitProps) {
  const uid = useId().replace(/:/g, '');
  const [imgFailed, setImgFailed] = useState(false);
  const emotionMeta = emotion ? EMOTION_META[emotion] : undefined;
  const rim = emotionMeta
    ? emotionMeta.rimHex
    : affinity === undefined
    ? '#f2be63'
    : affinity >= 65
    ? '#8be0a9'
    : affinity < 40
    ? '#ee7d6d'
    : '#f7cc7d';

  const photo = PORTRAIT_ASSETS[personId];

  const bgId = `bg_${uid}`;
  const glowId = `gl_${uid}`;

  const topTint =
    personId === 'hannah'
      ? '#1d444d'
      : personId === 'emil'
      ? '#443018'
      : personId === 'operator'
      ? '#381e20'
      : personId === 'voss'
      ? '#213147'
      : '#2c251c';

  const midTint =
    personId === 'hannah'
      ? '#112930'
      : personId === 'emil'
      ? '#291d10'
      : personId === 'operator'
      ? '#1d1216'
      : personId === 'voss'
      ? '#141e2e'
      : '#1b1d26';

  if (photo && !imgFailed) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden bg-[#090d14] ${SIZE_CLS[size]} ${className}`}
        style={{
          boxShadow: `inset 0 0 0 1.5px ${rim}b8, 0 2px 10px rgba(0,0,0,0.45)`,
        }}
        aria-hidden="true"
      >
        <img
          src={photo.src}
          alt={photo.alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover object-top"
        />
        <span
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(155deg, rgba(255,244,218,0.12) 0%, rgba(0,0,0,0) 42%, rgba(6,9,14,0.34) 100%)',
          }}
        />
        <span
          className="pointer-events-none absolute inset-x-0 top-0 h-[1.5px]"
          style={{ backgroundColor: rim, opacity: 0.85 }}
        />
        {emotionMeta && (
          <span
            title={`Mood: ${emotionMeta.label}`}
            className="pointer-events-none absolute bottom-1 left-1 h-2 w-2 rounded-full border border-[#070a10]"
            style={{ backgroundColor: emotionMeta.rimHex, boxShadow: `0 0 6px ${emotionMeta.rimHex}` }}
          />
        )}
        {year && size === 'lg' && (
          <span className="absolute right-1 bottom-0.5 border border-[#e8ac4e]/40 bg-[#090d14]/92 px-1 font-mono text-[10px] text-[#ffe2a6]">
            {year}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-[#3e4e64] bg-[#0b1018] ${SIZE_CLS[size]} ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 96 96" className="h-full w-full" fill="none">
        <defs>
          <radialGradient id={bgId} cx="30%" cy="22%" r="78%">
            <stop offset="0%" stopColor={topTint} />
            <stop offset="55%" stopColor={midTint} />
            <stop offset="100%" stopColor="#070a10" />
          </radialGradient>
          <radialGradient id={`key_${uid}`} cx="18%" cy="14%" r="58%">
            <stop offset="0%" stopColor={rim} stopOpacity="0.28" />
            <stop offset="55%" stopColor={rim} stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`rimTeal_${uid}`} cx="88%" cy="76%" r="52%">
            <stop offset="0%" stopColor="#72cbc7" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={glowId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor={rim} stopOpacity="0.98" />
            <stop offset="55%" stopColor="#ffffff" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#72cbc7" stopOpacity="0.58" />
          </linearGradient>
        </defs>

        {/* Low-poly 3D faceted crystalline backdrop with dual studio rim lights */}
        <rect width="96" height="96" fill={`url(#${bgId})`} />
        <polygon points="0,0 48,0 26,38 0,28" fill={topTint} fillOpacity="0.9" />
        <polygon points="48,0 96,0 96,34 68,42" fill={midTint} fillOpacity="0.78" />
        <polygon points="0,28 26,38 18,74 0,96" fill={midTint} fillOpacity="0.88" />
        <polygon points="96,34 68,42 78,76 96,96" fill="#070b12" fillOpacity="0.86" />
        <polygon points="26,38 48,0 68,42" fill={rim} fillOpacity="0.2" />
        <polygon points="26,38 68,42 48,66" fill="#ffffff" fillOpacity="0.05" />
        <polygon points="0,0 26,38 0,60" fill={rim} fillOpacity="0.08" />
        <polygon points="96,0 68,42 96,68" fill="#72cbc7" fillOpacity="0.08" />
        <rect width="96" height="96" fill={`url(#key_${uid})`} />
        <rect width="96" height="96" fill={`url(#rimTeal_${uid})`} />
        <g stroke={rim} strokeOpacity="0.22" strokeWidth="0.6">
          <line x1="48" y1="0" x2="26" y2="38" />
          <line x1="48" y1="0" x2="68" y2="42" />
          <line x1="0" y1="28" x2="26" y2="38" />
          <line x1="96" y1="34" x2="68" y2="42" />
          <line x1="26" y1="38" x2="68" y2="42" strokeOpacity="0.14" />
        </g>

        {/* DANIEL LIND — Parka hood, swept hair, carrier aura */}
        {personId === 'daniel' && (
          <g>
            {/* Parka shoulders (lit left / shadowed right) */}
            <polygon points="10,96 22,68 48,62 48,96" fill="#2b3d54" />
            <polygon points="48,62 74,68 86,96 48,96" fill="#162130" />
            <polygon points="22,68 32,76 48,74 48,62" fill="#415875" />
            <polygon points="74,68 64,76 48,74 48,62" fill="#213044" />
            <polyline points="26,67 36,75 48,74 60,75 70,67" stroke="#f7cc7d" strokeWidth="1.5" />
            <line x1="48" y1="74" x2="48" y2="96" stroke="#7c93b0" strokeWidth="1.2" />
            {/* Neck */}
            <polygon points="41,54 48,56 48,67 41,65" fill="#46576c" />
            <polygon points="48,56 55,54 55,65 48,67" fill="#293545" />
            {/* Low-poly sculpted head planes */}
            <polygon points="48,22 34,32 36,48 48,57" fill="#51657e" />
            <polygon points="48,22 62,32 60,48 48,57" fill="#2d3b4e" />
            <polygon points="34,32 48,36 48,47 36,48" fill="#637996" />
            <polygon points="62,32 48,36 48,47 60,48" fill="#37475d" />
            {/* Wind-swept faceted hair */}
            <polygon points="31,38 34,22 48,16 45,29" fill="#232d3b" />
            <polygon points="48,16 61,21 65,37 45,29" fill="#131922" />
            <polyline points="31,38 34,22 48,16 61,21" stroke="#ffe4ad" strokeOpacity="0.6" strokeWidth="1" />
            {/* Eyes & mouth */}
            <line x1="39.5" y1="40.5" x2="44.5" y2="40.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
            <line x1="51.5" y1="40.5" x2="56.5" y2="40.5" stroke="#d5e2f0" strokeWidth="1.5" strokeLinecap="round" />
            <polyline points="43.5,49 48,50.5 52.5,49" stroke="#d2deec" strokeWidth="1.1" />
            {/* Signal wave flickers */}
            <polyline points="8,24 19,18 29,24" stroke="#7ce0dc" strokeOpacity="0.72" strokeWidth="1.2" />
            <polyline points="67,24 77,30 88,24" stroke="#ffe09e" strokeOpacity="0.72" strokeWidth="1.2" />
          </g>
        )}

        {/* MAREN KELLER — Winter wool coat, spectacles, left-brow scar & cracked brass locket */}
        {personId === 'maren' && (
          <g>
            {/* Overcoat facets */}
            <polygon points="12,96 22,68 48,62 48,96" fill="#2f3b4d" />
            <polygon points="48,62 74,68 84,96 48,96" fill="#1a222e" />
            <polygon points="32,62 48,84 48,62" fill="#111822" />
            <polygon points="64,62 48,84 48,62" fill="#0d131c" />
            <polyline points="32,62 48,84 64,62" stroke="#c7d5e6" strokeOpacity="0.65" strokeWidth="1.3" />
            {/* Cracked diamond-inlaid brass locket */}
            <line x1="40" y1="62" x2="48" y2="75" stroke="#f4d08c" strokeWidth="0.9" />
            <line x1="56" y1="62" x2="48" y2="75" stroke="#f4d08c" strokeWidth="0.9" />
            <polygon points="48,72.5 52,77 48,81.5 44,77" fill="#d99b43" stroke="#fce8b8" strokeWidth="1" />
            <line x1="46.6" y1="74.4" x2="49.4" y2="79.6" stroke="#0c1118" strokeWidth="0.9" />
            {/* Pinned faceted hair bob */}
            <polygon points="29,46 31,22 48,14 48,56 35,56" fill="#202836" />
            <polygon points="67,46 65,22 48,14 48,56 61,56" fill="#111722" />
            {/* Low-poly sculpted face */}
            <polygon points="48,22 35,32 37,48 48,56" fill="#5b6d85" />
            <polygon points="48,22 61,32 59,48 48,56" fill="#374559" />
            <polygon points="35,32 48,36 48,47 37,48" fill="#6d819c" />
            {/* Canonical left-brow scar */}
            <line x1="52" y1="32" x2="56" y2="35" stroke="#ff8f7d" strokeWidth="1.4" strokeLinecap="round" />
            {/* Wire-rimmed spectacles with faint specular highlight */}
            <polygon points="42.5,36 46.8,38.2 46.8,42.8 42.5,45 38.2,42.8 38.2,38.2" stroke="#ffe09e" strokeWidth="1.2" fill="#7ce0dc" fillOpacity="0.16" />
            <polygon points="53.5,36 57.8,38.2 57.8,42.8 53.5,45 49.2,42.8 49.2,38.2" stroke="#ffe09e" strokeWidth="1.2" fill="#0d131c" fillOpacity="0.35" />
            <line x1="46.8" y1="40.5" x2="49.2" y2="40.5" stroke="#ffe09e" strokeWidth="1.1" />
            <line x1="43.5" y1="49.5" x2="52.5" y2="49.5" stroke="#d5e2f0" strokeWidth="1.1" />
          </g>
        )}

        {/* INSPECTOR H. VOSS — Wide trench lapels, brass badge, stern brow */}
        {personId === 'voss' && (
          <g>
            <line x1="16" y1="8" x2="10" y2="32" stroke="#8ad8d6" strokeOpacity="0.36" strokeWidth="1" />
            <line x1="80" y1="12" x2="73" y2="38" stroke="#8ad8d6" strokeOpacity="0.36" strokeWidth="1" />
            {/* Trench coat facets */}
            <polygon points="6,96 18,66 48,60 48,96" fill="#2c3a4f" />
            <polygon points="48,60 78,66 90,96 48,96" fill="#17202e" />
            <polygon points="28,61 42,80 48,67" fill="#465872" />
            <polygon points="68,61 54,80 48,67" fill="#212d3f" />
            {/* Gleaming brass detective badge */}
            <polygon points="31,75 36.5,78 35,85 27,85 25.5,78" fill="#ffd479" stroke="#fff2cf" strokeWidth="0.7" />
            {/* Neck & squared jaw head */}
            <polygon points="40,54 48,56 48,66 40,64" fill="#445469" />
            <polygon points="48,56 56,54 56,64 48,66" fill="#273242" />
            <polygon points="48,22 34,30 35,48 42,57 48,57" fill="#556880" />
            <polygon points="48,22 62,30 61,48 54,57 48,57" fill="#313f52" />
            <polygon points="34,30 48,35 48,47 35,48" fill="#687c96" />
            {/* Short parted hair */}
            <polygon points="32,33 34,20 48,16 50,27" fill="#1e2736" />
            <polygon points="48,16 61,20 64,33 50,27" fill="#111722" />
            {/* Stern brow & luminous eyes */}
            <line x1="38.5" y1="37.5" x2="46" y2="39" stroke="#eef4fa" strokeWidth="1.6" />
            <line x1="57.5" y1="37.5" x2="50" y2="39" stroke="#c5d4e6" strokeWidth="1.6" />
            <line x1="40.5" y1="41.5" x2="44.5" y2="41.5" stroke="#ffe09e" strokeWidth="1.5" />
            <line x1="51.5" y1="41.5" x2="55.5" y2="41.5" stroke="#f0b354" strokeWidth="1.4" />
            <line x1="42.5" y1="49.5" x2="53.5" y2="49.5" stroke="#d5e2f0" strokeWidth="1.3" />
          </g>
        )}

        {/* HANNAH MERCER — Denim jacket, amber headphones, CRT teal glow */}
        {personId === 'hannah' && (
          <g>
            <polygon points="48,10 74,26 74,52 48,68 22,52 22,26" stroke="#7ee6e0" strokeOpacity="0.34" strokeWidth="1.2" strokeDasharray="4 4" />
            {/* Denim jacket */}
            <polygon points="10,96 22,68 48,62 48,96" fill="#234957" />
            <polygon points="48,62 74,68 86,96 48,96" fill="#142d37" />
            {/* Amber headphones around neck */}
            <polyline points="32,63 39,73 48,75 57,73 64,63" stroke="#f7cc7d" strokeWidth="2.4" />
            <polygon points="29,60 35,60 36,70 29,70" fill="#ffe6b5" />
            <polygon points="61,60 67,60 67,70 60,70" fill="#f0b354" />
            {/* Layered 80s faceted hair */}
            <polygon points="26,50 30,22 48,14 48,54 34,57" fill="#1c303a" />
            <polygon points="70,50 66,22 48,14 48,54 62,57" fill="#0f1d25" />
            <polyline points="26,50 30,22 48,14 66,22" stroke="#8ff2ec" strokeOpacity="0.55" strokeWidth="1.1" />
            {/* Face facets */}
            <polygon points="48,23 35,32 37,48 48,56" fill="#547785" />
            <polygon points="48,23 61,32 59,48 48,56" fill="#324c58" />
            <polygon points="35,32 48,36 48,47 37,48" fill="#6b93a3" />
            <polygon points="41.5,39.5 44.5,39.5 43,41.8" fill="#ffffff" />
            <polygon points="51.5,39.5 54.5,39.5 53,41.8" fill="#e2f6f5" />
            <polyline points="43.5,48 48,51 52.5,48" stroke="#ffe09e" strokeWidth="1.3" />
          </g>
        )}

        {/* EMIL VANCE — 1920 copper coil halo, tweed waistcoat, round spectacles & mustache */}
        {personId === 'emil' && (
          <g>
            <polygon points="48,10 80,28 80,62 48,80 16,62 16,28" stroke="#f5be62" strokeOpacity="0.42" strokeWidth="1.1" />
            <circle cx="48" cy="44" r="29" stroke="#ffe2a6" strokeOpacity="0.42" strokeWidth="0.9" strokeDasharray="5 3" />
            {/* 1920 waistcoat */}
            <polygon points="10,96 22,68 48,62 48,96" fill="#463420" />
            <polygon points="48,62 74,68 86,96 48,96" fill="#271c11" />
            <polygon points="38,62 48,82 58,62" fill="#e8dcc4" fillOpacity="0.28" stroke="#f7cc7d" strokeWidth="1" />
            <polygon points="46.8,63 49.2,63 50.2,86 48,90 45.8,86" fill="#f7cc7d" />
            {/* Face facets */}
            <polygon points="48,22 34,32 36,48 48,57" fill="#6e563c" />
            <polygon points="48,22 62,32 60,48 48,57" fill="#443422" />
            <polygon points="34,32 48,36 48,47 36,48" fill="#85694b" />
            {/* Swept 1920 hair */}
            <polygon points="33,33 35,19 48,15 48,27" fill="#2c2115" />
            <polygon points="48,15 61,19 63,33 48,27" fill="#18120b" />
            {/* Brass round spectacles */}
            <circle cx="42.5" cy="39.5" r="4.2" stroke="#ffe09e" strokeWidth="1.2" fill="#ffe6b5" fillOpacity="0.14" />
            <circle cx="53.5" cy="39.5" r="4.2" stroke="#f0b354" strokeWidth="1.2" fill="none" />
            <line x1="46.7" y1="39.5" x2="49.3" y2="39.5" stroke="#ffe09e" strokeWidth="1" />
            {/* Faceted mustache */}
            <polygon points="39,48.5 44,45.2 48,47 52,45.2 57,48.5 48,49.4" fill="#ece2d0" />
          </g>
        )}

        {/* THE OPERATOR — Faceted cowl, bright oscilloscope wave visor & broadcast mic */}
        {personId === 'operator' && (
          <g>
            <polygon points="48,10 78,27 78,61 48,78 18,61 18,27" stroke="#f07c6b" strokeOpacity="0.48" strokeWidth="1.3" />
            <circle cx="48" cy="44" r="24" stroke="#ffe09e" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="4 4" />
            {/* Hooded shoulders */}
            <polygon points="8,96 20,65 48,58 48,96" fill="#262e3d" />
            <polygon points="48,58 76,65 88,96 48,96" fill="#131822" />
            {/* Faceted hood */}
            <polygon points="48,14 29,34 31,56 48,58" fill="#2c3547" stroke="#ffe09e" strokeOpacity="0.65" strokeWidth="1" />
            <polygon points="48,14 67,34 65,56 48,58" fill="#161c27" stroke="#f0b354" strokeOpacity="0.5" strokeWidth="1" />
            <polygon points="48,24 36,36 39,51 48,54 57,51 60,36" fill="#070a0f" />
            {/* Luminous oscilloscope wave visor */}
            <polyline points="34,39 39,39 42,32 46,46 50,30 54,45 57,39 62,39" stroke="#fff0c4" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            {/* Broadcast mic */}
            <polygon points="44,64 52,64 53,77 43,77" fill="#3a4c62" stroke="#7ce0dc" strokeWidth="1.2" />
            <line x1="48" y1="77" x2="48" y2="95" stroke="#7ce0dc" strokeWidth="1.8" />
            <circle cx="76" cy="18" r="3.4" fill="#ff7d6b" />
          </g>
        )}

        {/* Crisp faceted rim frame */}
        <rect x="0.75" y="0.75" width="94.5" height="94.5" stroke={`url(#${glowId})`} strokeWidth="1.6" />
      </svg>

      {year && size === 'lg' && (
        <span className="absolute right-1 bottom-0.5 bg-[#090d14]/90 px-1 font-mono text-[10px] text-[#ffe2a6]">
          {year}
        </span>
      )}
    </div>
  );
}
