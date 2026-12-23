import { forwardRef, useEffect, useRef, useState } from 'react';
import { ArrowRight, Globe2 } from 'lucide-react';
import crtPreviewRunner from '../../assets/images/crt_preview_runner.webp';
import crtPreviewBreakout from '../../assets/images/crt_preview_breakout.webp';
import orbitArcadeLobby from '../../assets/images/orbit_arcade_lobby.webp';
import type { GraphicsPreset } from '../../types/game';
import type { MenuEnvironmentTheme } from '../visuals/BlackwoodMenuScene';
import { ARCADE_CABINET_META } from '../../data/world';
import {
  MENU_COMPOSITION_MANIFEST,
  mapArtworkRectToViewport,
  type ViewportRectPx,
} from '../../data/menuCompositionManifest';

const ATTRACT_FRAMES = [
  { id: 'runner', title: ARCADE_CABINET_META.runner.title, image: crtPreviewRunner },
  { id: 'breakout', title: ARCADE_CABINET_META.breakout.title, image: crtPreviewBreakout },
  { id: 'hall', title: 'ORBIT ARCADE', image: orbitArcadeLobby },
] as const;

function useContainerSize(ref: React.RefObject<HTMLElement | null>) {
  const [size, setSize] = useState<{ w: number; h: number }>(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1440,
    h: typeof window !== 'undefined' ? window.innerHeight : 810,
  }));

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setSize({ w: rect.width, h: rect.height });
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);

  return size;
}

export interface DiegeticBezelOverlayProps {
  containerRef: React.RefObject<HTMLElement | null>;
  theme: MenuEnvironmentTheme;
  isPortrait: boolean;
  isShortLandscape: boolean;
  graphicsPreset: GraphicsPreset;
  reducedMotion: boolean;
  flashSensitivity: boolean;
  frequencyMhz?: number;
  signalLocked?: boolean;
  /** Real relay/tuner signal bar count (0–5, never fabricated). */
  signalBars?: number;
  /** Honest short connection label shown under the dial on desktop focus when large enough. */
  relayOffline?: boolean;
  arcadeFocused?: boolean;
  networkFocused?: boolean;
  paused?: boolean;
}

function toStyle(r: ViewportRectPx): React.CSSProperties {
  return {
    left: `${r.left.toFixed(1)}px`,
    top: `${r.top.toFixed(1)}px`,
    width: `${Math.max(4, r.width).toFixed(1)}px`,
    height: `${Math.max(4, r.height).toFixed(1)}px`,
  };
}

/**
 * Pixel-locked diegetic screen & dial overlays mounted INSIDE the parallax artwork frame.
 * Zero extra WebGL context, zero continuous heavy animations, pauses automatically on hidden tab.
 */
export function DiegeticOutpostBezelOverlay({
  containerRef,
  theme,
  isPortrait,
  isShortLandscape,
  graphicsPreset,
  reducedMotion,
  flashSensitivity,
  frequencyMhz = 86.6,
  signalLocked = false,
  signalBars = 0,
  relayOffline = false,
  arcadeFocused = false,
  networkFocused = false,
  paused = false,
}: DiegeticBezelOverlayProps) {
  const { w, h } = useContainerSize(containerRef);
  const spec = MENU_COMPOSITION_MANIFEST[theme] ?? MENU_COMPOSITION_MANIFEST.s1;
  const allowRotation =
    !reducedMotion && !flashSensitivity && !paused && graphicsPreset !== 'performance';

  const [slideIdx, setSlideIdx] = useState(0);
  useEffect(() => {
    if (!allowRotation) return;
    const t = window.setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % ATTRACT_FRAMES.length);
    }, 5200);
    return () => window.clearInterval(t);
  }, [allowRotation]);

  const activeSlide = allowRotation ? ATTRACT_FRAMES[slideIdx] : ATTRACT_FRAMES[0];
  const nat = isPortrait ? spec.artwork.portraitNatural : spec.artwork.desktopNatural;
  const objPos = isPortrait
    ? spec.objectPosition.portrait
    : isShortLandscape
    ? spec.objectPosition.landscapeShort
    : spec.objectPosition.desktop;
  const anchors = isPortrait ? spec.portraitAnchors : spec.desktopAnchors;

  const marqueeRect = mapArtworkRectToViewport(anchors.arcade.marquee, w, h, nat.w, nat.h, objPos.x, objPos.y);
  const crtRect = mapArtworkRectToViewport(anchors.arcade.crt, w, h, nat.w, nat.h, objPos.x, objPos.y);
  const dialRect = mapArtworkRectToViewport(anchors.radio.dial, w, h, nat.w, nat.h, objPos.x, objPos.y);

  // Analog needle position (84.0–90.0 MHz maps smoothly across the amber dial window)
  const dialPct = Math.max(8, Math.min(92, ((frequencyMhz - 84.0) / 6.0) * 100));
  const activeBars = Math.max(0, Math.min(5, Math.round(signalBars)));

  // Clamp marquee font size by BOTH width and height so "ORBIT ARCADE" never clips or overflows
  const marqueeTitlePx = Math.max(
    4.5,
    Math.min(10.5, marqueeRect.height * 0.37, marqueeRect.width * 0.098)
  );
  const marqueeSubPx = Math.max(
    3.5,
    Math.min(6.4, marqueeRect.height * 0.22, marqueeRect.width * 0.068)
  );

  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* 1. Illuminated ORBIT ARCADE Marquee locked onto the shelter cabinet bezel */}
      <div
        className={`absolute overflow-hidden border ${
          arcadeFocused
            ? 'border-[#ffe3a3]/80 brightness-125'
            : 'border-[#f2cb7e]/45 brightness-100'
        } ${reducedMotion ? '' : 'transition-[filter,box-shadow,border-color] duration-200'}`}
        style={{
          ...toStyle(marqueeRect),
          background: spec.lightingProfile.marqueeBgCss,
          transform: isPortrait ? undefined : anchors.arcade.marqueeTransform,
          transformOrigin: 'left center',
          boxShadow: arcadeFocused
            ? 'inset 0 0 12px rgba(242, 203, 126, 0.78), 0 0 20px rgba(242, 203, 126, 0.42)'
            : 'inset 0 0 8px rgba(242, 203, 126, 0.42), 0 0 10px rgba(242, 203, 126, 0.16)',
        }}
      >
        <div className="cabinet-marquee-idle flex h-full w-full flex-col items-center justify-center px-0.5 text-center leading-none">
          <span
            className="font-sans font-bold tracking-[0.04em] text-[#fff4d8] uppercase whitespace-nowrap drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]"
            style={{ fontSize: `${marqueeTitlePx.toFixed(1)}px` }}
          >
            ORBIT ARCADE
          </span>
          <span
            className="font-mono tracking-[0.14em] text-[#7ae6db] uppercase whitespace-nowrap"
            style={{ fontSize: `${marqueeSubPx.toFixed(1)}px` }}
          >
            1986
          </span>
        </div>
        <span className="pointer-events-none absolute inset-x-0 top-0 h-[36%] bg-gradient-to-b from-white/18 to-transparent" />
      </div>

      {/* 2. Curved CRT Display Preview locked inside the physical arcade bezel cavity */}
      <div
        className={`absolute overflow-hidden bg-[#040911] ${
          arcadeFocused ? 'brightness-[1.22]' : 'brightness-100'
        } ${reducedMotion ? '' : 'transition-[filter,box-shadow] duration-200'}`}
        style={{
          ...toStyle(crtRect),
          borderRadius: '14% / 12%',
          transform: isPortrait ? undefined : anchors.arcade.crtTransform,
          boxShadow: arcadeFocused
            ? `inset 0 0 9px rgba(0,0,0,0.78), 0 0 18px ${spec.lightingProfile.cabinetGlowHex}70`
            : `inset 0 0 10px rgba(0,0,0,0.9), inset 0 0 8px ${spec.lightingProfile.crtTintCss}`,
        }}
      >
        <img
          key={activeSlide.id}
          src={activeSlide.image}
          alt=""
          draggable={false}
          decoding="async"
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover object-center ${
            arcadeFocused ? 'opacity-95' : 'opacity-86'
          } ${reducedMotion ? '' : 'cabinet-crt-fade'}`}
        />
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(4,9,17,0.4) 0%, rgba(4,9,17,0.08) 46%, rgba(4,9,17,0.76) 100%)',
          }}
        />
        {arcadeFocused && crtRect.height >= 36 && (
          <span
            className="pointer-events-none absolute inset-x-0 bottom-[6%] truncate px-0.5 text-center font-mono font-semibold uppercase tracking-[0.04em] text-[#e6fffb] drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            style={{ fontSize: `${Math.max(4, Math.min(6.4, crtRect.width * 0.082)).toFixed(1)}px` }}
          >
            {activeSlide.title}
          </span>
        )}
        <div className="cabinet-crt-scanlines pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_28%_22%,rgba(220,248,255,0.22)_0%,transparent_52%)]" />
      </div>

      {/* 3. Illuminated 86.6 FM Analog Radio Dial locked inside the receiver faceplate */}
      <div
        className={`absolute flex items-center overflow-hidden border bg-[#1b1409]/85 ${
          networkFocused || signalLocked
            ? 'border-[#ffe4a6]/85 brightness-125'
            : 'border-[#f2cb7e]/45 brightness-100'
        } ${reducedMotion ? '' : 'transition-[filter,box-shadow,border-color] duration-200'}`}
        style={{
          ...toStyle(dialRect),
          boxShadow:
            networkFocused || signalLocked
              ? '0 0 16px rgba(242, 203, 126, 0.56), inset 0 0 7px rgba(242, 203, 126, 0.68)'
              : '0 0 6px rgba(242, 203, 126, 0.24), inset 0 0 5px rgba(242, 203, 126, 0.4)',
        }}
      >
        {/* Subtle analog tuning hash ticks */}
        <span
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] opacity-48"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, rgba(255,232,175,0.8) 0px, rgba(255,232,175,0.8) 1px, transparent 1px, transparent 5px)',
          }}
        />
        {/* Live tuning needle */}
        <span
          className="pointer-events-none absolute top-0 bottom-0 w-[1.5px] bg-[#ff734a] shadow-[0_0_4px_rgba(255,115,74,0.9)]"
          style={{ left: `${dialPct.toFixed(1)}%` }}
        />
        <span
          className="relative z-10 w-full text-center font-mono font-bold leading-none tracking-[0.06em] text-[#fff4d4] tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
          style={{ fontSize: `${Math.max(4.5, Math.min(7.5, dialRect.height * 0.64)).toFixed(1)}px` }}
        >
          {frequencyMhz.toFixed(1)}
        </span>
      </div>

      {/* 3b. Period-appropriate 5-segment analog signal-strength LED strip (honest relay/tuner telemetry only) */}
      {!isPortrait && dialRect.width >= 32 && (
        <div
          className={`absolute flex items-end justify-center gap-[2px] ${
            networkFocused ? 'opacity-100' : 'opacity-78'
          } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
          style={{
            left: `${dialRect.left.toFixed(1)}px`,
            top: `${(dialRect.top + dialRect.height + 3).toFixed(1)}px`,
            width: `${dialRect.width.toFixed(1)}px`,
            height: '5px',
          }}
        >
          {[1, 2, 3, 4, 5].map((seg) => {
            const lit = !relayOffline && seg <= activeBars;
            return (
              <span
                key={seg}
                className="block flex-1 border border-black/50"
                style={{
                  height: `${2 + seg * 0.6}px`,
                  backgroundColor: lit
                    ? seg >= 4
                      ? '#7ae6db'
                      : '#f2cb7e'
                    : 'rgba(28, 34, 42, 0.72)',
                  boxShadow: lit ? '0 0 4px rgba(242, 203, 126, 0.55)' : 'none',
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface DiegeticOutpostHotspotsProps {
  theme: MenuEnvironmentTheme;
  isShortLandscape: boolean;
  availableCabinetsCount: number;
  totalCabinetsCount: number;
  arcadeBestScore: number;
  networkMetaLabel?: string;
  latestNodeLabel?: string | null;
  relayFailed?: boolean;
  arcadeFocused: boolean;
  networkFocused: boolean;
  hiddenByTuner: boolean;
  reducedMotion: boolean;
  arcadeRef?: (el: HTMLButtonElement | null) => void;
  networkRef?: (el: HTMLButtonElement | null) => void;
  onArcadeFocus: () => void;
  onNetworkFocus: () => void;
  onArcadeClick: () => void;
  onNetworkClick: () => void;
}

/**
 * Accessible interactive regions locked directly over the physical sheltered arcade cabinet
 * and 86.6 FM analog radio desk in the homepage artwork (desktop & tablet).
 *
 * - Full keyboard/touch/gamepad focus rings & clear always-visible caption affordances
 * - Zero hidden pixel-perfect clicking: entire cabinet and console desk are generous buttons
 * - Zero pulsing dots or pill badges
 */
export const DiegeticOutpostHotspots = forwardRef<HTMLDivElement, DiegeticOutpostHotspotsProps>(
  function DiegeticOutpostHotspots(
    {
      theme,
      isShortLandscape,
      availableCabinetsCount,
      totalCabinetsCount,
      arcadeBestScore,
      networkMetaLabel,
      latestNodeLabel,
      relayFailed = false,
      arcadeFocused,
      networkFocused,
      hiddenByTuner,
      reducedMotion,
      arcadeRef,
      networkRef,
      onArcadeFocus,
      onNetworkFocus,
      onArcadeClick,
      onNetworkClick,
    },
    ref
  ) {
    const localRef = (el: HTMLDivElement | null) => {
      wrapperRef.current = el;
      if (typeof ref === 'function') ref(el);
      else if (ref) ref.current = el;
    };
    const wrapperRef = useRef<HTMLDivElement | null>(null);
    const box = useContainerSize(wrapperRef);

    const spec = MENU_COMPOSITION_MANIFEST[theme] ?? MENU_COMPOSITION_MANIFEST.s1;
    const objPos = isShortLandscape ? spec.objectPosition.landscapeShort : spec.objectPosition.desktop;
    const nat = spec.artwork.desktopNatural;
    const arcadeHit = mapArtworkRectToViewport(
      spec.desktopAnchors.arcade.hitbox,
      box.w,
      box.h,
      nat.w,
      nat.h,
      objPos.x,
      objPos.y
    );
    const radioHit = mapArtworkRectToViewport(
      spec.desktopAnchors.radio.hitbox,
      box.w,
      box.h,
      nat.w,
      nat.h,
      objPos.x,
      objPos.y
    );

    const arcadeCountBadge =
      availableCabinetsCount === totalCabinetsCount
        ? `${totalCabinetsCount}`
        : `${availableCabinetsCount}/${totalCabinetsCount}`;

    const networkReadout = relayFailed
      ? 'Offline'
      : networkMetaLabel || (latestNodeLabel ? latestNodeLabel : '86.6 FM');

    const arcadeWidth = Math.max(124, arcadeHit.width);
    const radioWidth = Math.max(138, radioHit.width);
    const radioLeft = Math.min(box.w - radioWidth - 8, Math.max(arcadeHit.left + arcadeWidth + 4, radioHit.left));

    return (
      <div
        ref={localRef}
        aria-hidden={hiddenByTuner}
        className={`pointer-events-none absolute inset-0 z-10 hidden md:block ${
          hiddenByTuner ? 'opacity-0' : 'opacity-100'
        } ${reducedMotion ? '' : 'transition-opacity duration-200'}`}
      >
        {/* Physical Arcade Cabinet Interactive Target */}
        <button
          ref={arcadeRef}
          type="button"
          data-menu-item="arcade"
          data-diegetic-arcade="true"
          tabIndex={hiddenByTuner ? -1 : 0}
          onFocus={onArcadeFocus}
          onMouseEnter={onArcadeFocus}
          onClick={onArcadeClick}
          aria-label={`Enter Orbit Arcade — ${availableCabinetsCount} of ${totalCabinetsCount} cabinets available${
            arcadeBestScore > 0 ? `, best score ${arcadeBestScore.toLocaleString()}` : ''
          }. Starts the 3-game shuffle challenge and full arcade floor.`}
          style={{
            left: `${Math.min(radioLeft - arcadeWidth - 4, arcadeHit.left).toFixed(1)}px`,
            top: `${arcadeHit.top.toFixed(1)}px`,
            width: `${arcadeWidth.toFixed(1)}px`,
            height: `${Math.max(146, arcadeHit.height).toFixed(1)}px`,
          }}
          className={`group pointer-events-auto absolute flex flex-col justify-end border bg-transparent p-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#7ae6db] focus-visible:ring-offset-1 focus-visible:ring-offset-[#050911] touch-manipulation cursor-pointer ${
            arcadeFocused
              ? 'border-[#7ae6db]/65 shadow-[0_0_24px_rgba(122,230,219,0.24)]'
              : 'border-white/10 hover:border-[#7ae6db]/50'
          } ${reducedMotion ? '' : 'transition-[border-color,box-shadow] duration-200'}`}
        >
          {/* Grounded unified caption strip at the cabinet base (matches Signal Network height & typography) */}
          <span
            className={`pointer-events-none flex min-h-[42px] w-full flex-col justify-center gap-0.5 border-t bg-[#040a14]/90 px-2.5 py-1.5 text-left backdrop-blur-[2px] ${
              arcadeFocused ? 'border-[#7ae6db]' : 'border-[#7ae6db]/45 group-hover:border-[#7ae6db]/85'
            } ${reducedMotion ? '' : 'transition-colors duration-200'}`}
          >
            <span className="flex items-center justify-between gap-1.5 font-mono text-[9.5px] leading-none tracking-[0.11em] text-[#7ae6db] uppercase">
              <span className="truncate font-semibold">Orbit Arcade</span>
              <span className="shrink-0 tabular-nums text-[#e6eff7]">{arcadeCountBadge}</span>
            </span>
            <span className="inline-flex items-center justify-between gap-1.5 font-mono text-[9px] leading-tight tracking-[0.06em] text-[#d5e4f2]">
              <span className={`truncate ${arcadeFocused ? 'text-[#eafffc]' : 'group-hover:text-[#eafffc]'}`}>
                Enter Arcade
              </span>
              <ArrowRight
                className={`h-3 w-3 shrink-0 text-[#7ae6db] ${
                  reducedMotion
                    ? ''
                    : arcadeFocused
                    ? 'translate-x-0.5 transition-transform duration-150'
                    : 'transition-transform duration-150 group-hover:translate-x-0.5'
                }`}
              />
            </span>
          </span>
        </button>

        {/* Physical Analog Radio Monitoring Console Interactive Target */}
        <button
          ref={networkRef}
          type="button"
          data-menu-item="network"
          data-diegetic-network="true"
          tabIndex={hiddenByTuner ? -1 : 0}
          onFocus={onNetworkFocus}
          onMouseEnter={onNetworkFocus}
          onClick={onNetworkClick}
          aria-label={`Open Global Signal Network${
            networkMetaLabel ? ` — ${networkMetaLabel}` : ''
          }${latestNodeLabel ? `, latest relay ${latestNodeLabel}` : ''}. ${
            relayFailed ? 'Offline relay archive.' : '86.6 FM receiver.'
          } Shortcut G.`}
          style={{
            left: `${radioLeft.toFixed(1)}px`,
            top: `${radioHit.top.toFixed(1)}px`,
            width: `${radioWidth.toFixed(1)}px`,
            height: `${Math.max(108, radioHit.height).toFixed(1)}px`,
          }}
          className={`group pointer-events-auto absolute flex flex-col justify-end border bg-transparent p-0 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f2cb7e] focus-visible:ring-offset-1 focus-visible:ring-offset-[#050911] touch-manipulation cursor-pointer ${
            networkFocused
              ? 'border-[#f2cb7e]/65 shadow-[0_0_24px_rgba(242,203,126,0.24)]'
              : 'border-white/10 hover:border-[#f2cb7e]/50'
          } ${reducedMotion ? '' : 'transition-[border-color,box-shadow] duration-200'}`}
        >
          {/* Grounded unified caption strip at the radio desk base (matches Orbit Arcade height & typography) */}
          <span
            className={`pointer-events-none flex min-h-[42px] w-full flex-col justify-center gap-0.5 border-t bg-[#040a14]/90 px-2.5 py-1.5 text-left backdrop-blur-[2px] ${
              networkFocused ? 'border-[#f2cb7e]' : 'border-[#f2cb7e]/45 group-hover:border-[#f2cb7e]/85'
            } ${reducedMotion ? '' : 'transition-colors duration-200'}`}
          >
            <span className="flex items-center justify-between gap-1.5 font-mono text-[9.5px] leading-none tracking-[0.1em] text-[#f2cb7e] uppercase">
              <span className="inline-flex min-w-0 items-center gap-1 truncate font-semibold">
                <Globe2 className="h-2.5 w-2.5 shrink-0 text-[#f2cb7e]" />
                <span className="truncate">Signal Network</span>
              </span>
              <span className="shrink-0 tabular-nums text-[#e6eff7]">{networkReadout}</span>
            </span>
            <span className="inline-flex items-center justify-between gap-1.5 font-mono text-[9px] leading-tight tracking-[0.06em] text-[#d5e4f2]">
              <span className={`truncate ${networkFocused ? 'text-[#fff4d8]' : 'group-hover:text-[#fff4d8]'}`}>
                Open Network
              </span>
              <span className="inline-flex shrink-0 items-center gap-1">
                <kbd
                  aria-hidden="true"
                  className="hidden border border-white/15 bg-black/45 px-1 py-px font-mono text-[7.5px] leading-none text-[#cbd8e6] lg:inline-block"
                >
                  G
                </kbd>
                <ArrowRight
                  className={`h-3 w-3 shrink-0 text-[#f2cb7e] ${
                    reducedMotion
                      ? ''
                      : networkFocused
                      ? 'translate-x-0.5 transition-transform duration-150'
                      : 'transition-transform duration-150 group-hover:translate-x-0.5'
                  }`}
                />
              </span>
            </span>
          </span>
        </button>
      </div>
    );
  }
);
