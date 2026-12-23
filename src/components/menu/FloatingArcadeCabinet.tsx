import { forwardRef, useEffect, useMemo, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import orbitArcadeCabinet from '../../assets/images/orbit_arcade_cabinet.webp';
import orbitArcadeLobby from '../../assets/images/orbit_arcade_lobby.webp';
import crtPreviewRunner from '../../assets/images/crt_preview_runner.webp';
import crtPreviewBreakout from '../../assets/images/crt_preview_breakout.webp';
import type { GraphicsPreset } from '../../types/game';
import type { MenuEnvironmentTheme } from '../visuals/BlackwoodMenuScene';

export interface CabinetPlacementZone {
  /** Human description of why this zone is safe against the active backdrop. */
  zone: 'upper-right' | 'lower-right-edge' | 'lower-right';
  className: string;
}

/**
 * Environment-specific safe placement zones verified directly against each menu background
 * so the miniature cabinet never obscures the Investigator, radio tower, bicycle, substation
 * lantern, or temporal monoliths.
 */
export const CABINET_PLACEMENT_BY_THEME: Record<MenuEnvironmentTheme, CabinetPlacementZone> = {
  // s1: Bicycle sits lower-right (x 79–94%, y 58–86%) & tower sits x 72–79%. Upper-right pines are clear.
  s1: {
    zone: 'upper-right',
    className: 'top-2 right-2 md:top-1 md:right-3 lg:top-0 lg:right-4',
  },
  // s2: Substation shed & lantern sit x 64–90%, y 38–84%. Upper-right corner above roofline is clear.
  s2: {
    zone: 'upper-right',
    className: 'top-2 right-2 md:top-0 md:right-3 lg:-top-1 lg:right-3',
  },
  // s3: Tower & triangle sit x 70–95%, y 6–76%. Dark rocky foreground edge bottom-right is clear.
  s3: {
    zone: 'lower-right-edge',
    className: 'bottom-1 right-1 md:bottom-0 md:right-2 lg:-bottom-1 lg:right-2',
  },
  // cycle2: Bicycle moved to the left; lower-right wet road & pines are wide open.
  cycle2: {
    zone: 'lower-right',
    className: 'bottom-1 right-2 md:bottom-0 md:right-4 lg:bottom-0 lg:right-6',
  },
};

export interface CabinetAttractSlide {
  id: 'runner' | 'breakout' | 'hall';
  title: string;
  subtitle: string;
  image: string;
  accentHex: string;
}

const ATTRACT_SLIDES: CabinetAttractSlide[] = [
  {
    id: 'runner',
    title: 'SIGNAL RUN',
    subtitle: '86.6 FM · NIGHT DRIVE',
    image: crtPreviewRunner,
    accentHex: '#f2cb7e',
  },
  {
    id: 'breakout',
    title: 'PRISM BREAKER',
    subtitle: 'RETRO CLASSIC',
    image: crtPreviewBreakout,
    accentHex: '#7ae6db',
  },
  {
    id: 'hall',
    title: 'ORBIT HALL',
    subtitle: '3-GAME SHUFFLE',
    image: orbitArcadeLobby,
    accentHex: '#f2cb7e',
  },
];

export interface FloatingArcadeCabinetProps {
  theme: MenuEnvironmentTheme;
  graphicsPreset: GraphicsPreset;
  availableCabinetsCount: number;
  totalScore: number;
  bestScore: number;
  lastGameTitle?: string | null;
  isFocused?: boolean;
  hiddenByTuner?: boolean;
  /** When true, omits its own absolute positioning wrapper so it stacks neatly with sibling right-hand tiles. */
  embedded?: boolean;
  reducedMotion?: boolean;
  flashSensitivity?: boolean;
  onFocus?: () => void;
  onMouseEnter?: () => void;
  onClick: () => void;
}

/**
 * Floating authentic mid-1980s upright arcade cabinet prop for the right-hand safe zone
 * of the DARK SERIES: SIGNAL 1986 homepage.
 *
 * - Zero extra WebGL renderer: combines a pre-rendered 3/4 transparent WebP prop sprite (33 KB)
 *   with perspective-matched illuminated marquee, curved CRT screen attract-mode previews,
 *   static phosphor scanlines, and subtle hover/focus button & coin-door lighting response.
 * - Strictly honors reducedMotion, flashSensitivity, and Performance graphics preset (static preview).
 * - Pauses slide rotation whenever the document tab is hidden.
 */
export const FloatingArcadeCabinet = forwardRef<HTMLButtonElement, FloatingArcadeCabinetProps>(
  function FloatingArcadeCabinet(
    {
      theme,
      graphicsPreset,
      availableCabinetsCount,
      totalScore,
      bestScore,
      lastGameTitle,
      isFocused = false,
      hiddenByTuner = false,
      embedded = false,
      reducedMotion = false,
      flashSensitivity = false,
      onFocus,
      onMouseEnter,
      onClick,
    },
    ref
  ) {
    const allowAttractRotation =
      !reducedMotion && !flashSensitivity && graphicsPreset !== 'performance';

    const [slideIdx, setSlideIdx] = useState(0);
    const [tabHidden, setTabHidden] = useState(false);

    useEffect(() => {
      const onVis = () => setTabHidden(document.visibilityState === 'hidden');
      onVis();
      document.addEventListener('visibilitychange', onVis);
      return () => document.removeEventListener('visibilitychange', onVis);
    }, []);

    useEffect(() => {
      if (!allowAttractRotation || tabHidden || hiddenByTuner) return;
      const timer = window.setInterval(() => {
        setSlideIdx((prev) => (prev + 1) % ATTRACT_SLIDES.length);
      }, 5200);
      return () => window.clearInterval(timer);
    }, [allowAttractRotation, tabHidden, hiddenByTuner]);

    const activeSlide = allowAttractRotation ? ATTRACT_SLIDES[slideIdx] : ATTRACT_SLIDES[0];
    const placement = CABINET_PLACEMENT_BY_THEME[theme] ?? CABINET_PLACEMENT_BY_THEME.s1;

    const scoreSummary = useMemo(() => {
      if (bestScore > 0) return `BEST ${bestScore.toLocaleString()}`;
      if (totalScore > 0) return `SCORE ${totalScore.toLocaleString()}`;
      return lastGameTitle ? `QUICK: ${lastGameTitle.toUpperCase()}` : 'QUICK PLAY READY';
    }, [bestScore, totalScore, lastGameTitle]);

    const wrapperClass = embedded
      ? `pointer-events-none flex flex-col items-center`
      : `pointer-events-none hidden md:flex flex-col items-center md:absolute z-10 ${placement.className} ${
          hiddenByTuner ? 'opacity-0 scale-95' : 'opacity-100 scale-100'
        } ${reducedMotion ? '' : 'transition-[opacity,transform] duration-200'}`;

    return (
      <div className={wrapperClass} aria-hidden={embedded ? undefined : hiddenByTuner}>
        <button
          ref={ref}
          type="button"
          data-menu-item="arcade"
          data-arcade-cabinet="true"
          data-cabinet-zone={placement.zone}
          tabIndex={hiddenByTuner ? -1 : 0}
          onFocus={onFocus}
          onMouseEnter={onMouseEnter}
          onClick={onClick}
          aria-label={`Enter Orbit Arcade — ${availableCabinetsCount} cabinets available${
            bestScore > 0 ? `, best score ${bestScore.toLocaleString()}` : ''
          }. Opens the 3-game shuffle challenge and full arcade floor.`}
          className={`group pointer-events-auto relative flex flex-col items-center border-0 bg-transparent p-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7ae6db] focus-visible:ring-offset-2 focus-visible:ring-offset-[#050911] touch-manipulation cursor-pointer ${
            reducedMotion ? '' : 'transition-transform duration-200 ease-out hover:-translate-y-0.5 focus-visible:-translate-y-0.5'
          }`}
        >
          {/* Ambient soft ground contact shadow directly beneath the cabinet base */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[12%] bottom-[38px] left-[8%] h-4 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.78)_0%,rgba(0,0,0,0)_74%)]"
          />

          {/* Cabinet 3D Prop Container (aspect ratio matches 520x973 sprite) */}
          <div
            className={`relative aspect-[520/973] select-none ${
              embedded
                ? 'w-[126px] md:w-[130px] lg:w-[clamp(146px,11.2vw,182px)]'
                : 'w-[132px] md:w-[138px] lg:w-[clamp(162px,12.8vw,196px)]'
            }`}
          >
            {/* Soft backlit halo behind top marquee on hover/focus (zero pulsing strobe) */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-[2%] left-[12%] h-[15%] w-[64%] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(242,203,126,0.34)_0%,rgba(112,199,196,0.16)_52%,transparent_76%)] ${
                isFocused ? 'opacity-95' : 'opacity-40 group-hover:opacity-95 group-focus-visible:opacity-95'
              } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
            />

            {/* Pre-rendered 3/4 view low-poly Blender-style upright arcade cabinet */}
            <img
              src={orbitArcadeCabinet}
              alt=""
              draggable={false}
              decoding="async"
              referrerPolicy="no-referrer"
              className="pointer-events-none h-full w-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.68)]"
            />

            {/* Illuminated ORBIT ARCADE marquee precisely mapped to the top housing bezel */}
            <div
              aria-hidden="true"
              className={`cabinet-marquee-panel pointer-events-none absolute overflow-hidden border border-[#f2cb7e]/45 bg-[#09121e] ${
                isFocused
                  ? 'brightness-125'
                  : 'brightness-95 group-hover:brightness-125 group-focus-visible:brightness-125'
              } ${reducedMotion ? '' : 'transition-[filter,opacity] duration-200'}`}
              style={{
                left: '14.9%',
                top: '5.5%',
                width: '54.9%',
                height: '8.3%',
                transform: 'perspective(380px) rotateY(-12deg) skewY(-2.4deg)',
                transformOrigin: 'left center',
                boxShadow:
                  'inset 0 0 10px rgba(242, 203, 126, 0.48), 0 0 10px rgba(242, 203, 126, 0.28)',
              }}
            >
              <div className="cabinet-marquee-idle relative flex h-full w-full flex-col items-center justify-center bg-[linear-gradient(110deg,#121c2c_0%,#1b2d3c_38%,#2b2216_68%,#0f1a28_100%)] px-1 text-center">
                <span className="font-display text-[8px] md:text-[8.5px] lg:text-[10.5px] font-bold leading-none tracking-[0.11em] text-[#fff1cf] drop-shadow-[0_0_6px_rgba(242,203,126,0.75)]">
                  ORBIT ARCADE
                </span>
                <span className="mt-[1px] font-mono text-[5.5px] lg:text-[6.5px] leading-none tracking-[0.18em] text-[#7ae6db] uppercase">
                  Blackwood · 1986
                </span>
              </div>
              {/* Subtle top specular glass reflection strip */}
              <span className="pointer-events-none absolute inset-x-0 top-0 h-[34%] bg-gradient-to-b from-white/18 to-transparent" />
            </div>

            {/* Curved Recessed CRT Display Layer mapped inside the bezel cavity */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute overflow-hidden bg-[#03070e] ${
                isFocused
                  ? 'brightness-115'
                  : 'brightness-95 group-hover:brightness-115 group-focus-visible:brightness-115'
              } ${reducedMotion ? '' : 'transition-[filter] duration-200'}`}
              style={{
                left: '27.5%',
                top: '22.8%',
                width: '41.6%',
                height: '20.6%',
                borderRadius: '14% / 12%',
                transform: 'perspective(360px) rotateY(-12deg) skewY(-0.8deg)',
                boxShadow:
                  'inset 0 0 12px rgba(0, 0, 0, 0.9), inset 0 0 6px rgba(112, 199, 196, 0.35)',
              }}
            >
              {/* Static / rotating pre-rendered game preview image */}
              <img
                key={activeSlide.id}
                src={activeSlide.image}
                alt=""
                draggable={false}
                decoding="async"
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover object-center opacity-90 ${
                  reducedMotion ? '' : 'cabinet-crt-fade'
                }`}
              />

              {/* Subtle contrast scrim for crisp micro-readout legibility */}
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(4,9,17,0.72)_0%,rgba(4,9,17,0.16)_42%,rgba(4,9,17,0.88)_100%)]" />

              {/* CRT live info readout */}
              <div className="absolute inset-0 flex flex-col justify-between p-[6%]">
                <div className="flex items-center justify-between gap-0.5 font-mono text-[5.2px] lg:text-[6.2px] leading-none tracking-[0.08em] text-[#dff3f7]">
                  <span className="truncate font-bold text-[#fff2d4]">{activeSlide.title}</span>
                  <span className="shrink-0 tabular-nums text-[#7ae6db]">
                    {availableCabinetsCount} CAB
                  </span>
                </div>
                <div className="text-center">
                  <div className="font-mono text-[5px] lg:text-[5.8px] leading-tight tracking-[0.08em] text-[#cbe4ee] tabular-nums">
                    {scoreSummary}
                  </div>
                  <div
                    className={`mt-[1px] font-mono text-[5.6px] lg:text-[6.8px] font-bold leading-none tracking-[0.12em] uppercase ${
                      isFocused
                        ? 'text-[#fff2d4]'
                        : 'text-[#7ae6db] group-hover:text-[#fff2d4] group-focus-visible:text-[#fff2d4]'
                    }`}
                  >
                    ENTER ARCADE
                  </div>
                </div>
              </div>

              {/* Subtle static CRT phosphor scanlines */}
              <div className="cabinet-crt-scanlines pointer-events-none absolute inset-0" />

              {/* Faint curved CRT glass sheen */}
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_28%_22%,rgba(220,248,255,0.22)_0%,transparent_48%)]" />
            </div>

            {/* Subtle physical arcade button illumination dots on hover/focus */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-[47.1%] left-[37.4%] h-[2.4%] w-[4.2%] rounded-full bg-[#f2cb7e] blur-[1.5px] ${
                isFocused ? 'opacity-65' : 'opacity-0 group-hover:opacity-65 group-focus-visible:opacity-65'
              } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-[47.2%] left-[44.4%] h-[2.4%] w-[4.2%] rounded-full bg-[#7ae6db] blur-[1.5px] ${
                isFocused ? 'opacity-65' : 'opacity-0 group-hover:opacity-65 group-focus-visible:opacity-65'
              } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-[47.9%] left-[53.2%] h-[2.4%] w-[4.2%] rounded-full bg-[#f2cb7e] blur-[1.5px] ${
                isFocused ? 'opacity-65' : 'opacity-0 group-hover:opacity-65 group-focus-visible:opacity-65'
              } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
            />
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-[48.1%] left-[58.2%] h-[2.4%] w-[4.2%] rounded-full bg-[#7ae6db] blur-[1.5px] ${
                isFocused ? 'opacity-65' : 'opacity-0 group-hover:opacity-65 group-focus-visible:opacity-65'
              } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
            />

            {/* Twin coin-reject amber glow lift on hover/focus */}
            <span
              aria-hidden="true"
              className={`pointer-events-none absolute top-[63.5%] left-[35.0%] h-[4.0%] w-[10.8%] rounded-[2px] bg-[radial-gradient(ellipse_at_center,rgba(248,186,92,0.55)_0%,transparent_72%)] ${
                isFocused ? 'opacity-90' : 'opacity-25 group-hover:opacity-90 group-focus-visible:opacity-90'
              } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
            />
          </div>

          {/* Grounded minimal caption & Enter Arcade affordance beneath the cabinet (zero pill boxes!) */}
          <div className="mt-1 flex flex-col items-center gap-0.5 text-center">
            <span className="font-mono text-[9.5px] tracking-[0.14em] text-[#dce8f5] uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
              Orbit Arcade
              <span className="mx-1.5 text-white/35">·</span>
              <span className="tabular-nums text-[#7ae6db]">{availableCabinetsCount}</span>
            </span>
            <span
              className={`inline-flex items-center gap-1 font-mono text-[9px] font-semibold tracking-[0.12em] uppercase drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)] ${
                isFocused
                  ? 'text-[#f2cb7e]'
                  : 'text-[#89d6d0] group-hover:text-[#f2cb7e] group-focus-visible:text-[#f2cb7e]'
              } ${reducedMotion ? '' : 'transition-colors duration-150'}`}
            >
              <span>Enter Arcade</span>
              <ArrowRight
                className={`h-3 w-3 ${
                  reducedMotion ? '' : 'transition-transform duration-150 group-hover:translate-x-0.5'
                }`}
              />
            </span>
          </div>
        </button>
      </div>
    );
  }
);
