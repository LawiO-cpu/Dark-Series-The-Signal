import { forwardRef } from 'react';
import { ArrowRight, Globe2 } from 'lucide-react';
import type { MenuEnvironmentTheme } from '../visuals/BlackwoodMenuScene';

export interface FloatingSignalNetworkTileProps {
  theme: MenuEnvironmentTheme;
  /** Compact live relay count string (e.g. "24 relays" or undefined while loading). */
  metaLabel?: string;
  /** Latest active relay city & country code when available. */
  latestNodeLabel?: string | null;
  /** True when the live relay fetch failed (displays honest offline fallback). */
  relayFailed?: boolean;
  isFocused?: boolean;
  hiddenByTuner?: boolean;
  reducedMotion?: boolean;
  onFocus?: () => void;
  onMouseEnter?: () => void;
  onClick: () => void;
}

/**
 * Compact, retro-noir floating Global Signal Network tile placed on the right-hand flank
 * beneath the Orbit Arcade upright cabinet (desktop & tablet only).
 *
 * Uses a clean procedural vector globe arc with zero external assets, zero pulsing dots,
 * zero heavy blur filters, and full keyboard/gamepad accessibility.
 */
export const FloatingSignalNetworkTile = forwardRef<
  HTMLButtonElement,
  FloatingSignalNetworkTileProps
>(function FloatingSignalNetworkTile(
  {
    theme,
    metaLabel,
    latestNodeLabel,
    relayFailed = false,
    isFocused = false,
    hiddenByTuner = false,
    reducedMotion = false,
    onFocus,
    onMouseEnter,
    onClick,
  },
  ref
) {
  const accentStroke = theme === 's2' || theme === 'cycle2' ? '#f2cb7e' : '#70c7c4';
  const statusText = latestNodeLabel
    ? latestNodeLabel
    : relayFailed
    ? 'Offline relay archive'
    : 'Live worldwide signals';

  return (
    <button
      ref={ref}
      type="button"
      data-menu-item="network"
      data-floating-network="true"
      tabIndex={hiddenByTuner ? -1 : 0}
      onFocus={onFocus}
      onMouseEnter={onMouseEnter}
      onClick={onClick}
      aria-label={`Open Global Signal Network${metaLabel ? ` — ${metaLabel}` : ''}. ${statusText}. Shortcut G.`}
      className={`group pointer-events-auto relative flex w-[186px] items-center justify-between gap-2.5 overflow-hidden border bg-[#06101a]/88 px-2.5 py-2 text-left touch-manipulation focus:outline-none focus-visible:ring-2 focus-visible:ring-[#f2cb7e] lg:w-[208px] ${
        isFocused
          ? 'border-[#f2cb7e]/85 bg-[#0c1a2a]/94'
          : 'border-white/16 hover:border-[#f2cb7e]/70 hover:bg-[#0b1826]/94'
      } ${reducedMotion ? '' : 'transition-colors duration-200'}`}
    >
      {/* Compact schematic signal globe SVG */}
      <span
        aria-hidden="true"
        className="relative flex h-9 w-9 shrink-0 items-center justify-center border border-white/12 bg-[#040911]"
      >
        <svg viewBox="0 0 36 36" className="h-8 w-8">
          <circle cx="18" cy="18" r="12" fill="none" stroke="rgba(165,196,220,0.28)" strokeWidth="1" />
          <ellipse cx="18" cy="18" rx="6" ry="12" fill="none" stroke="rgba(165,196,220,0.24)" strokeWidth="0.9" />
          <line x1="6" y1="18" x2="30" y2="18" stroke="rgba(165,196,220,0.2)" strokeWidth="0.8" />
          <path
            d="M 8 20 Q 18 8 28 16"
            fill="none"
            stroke={accentStroke}
            strokeWidth="1.2"
            strokeLinecap="round"
            opacity="0.9"
          />
          <circle cx="10.5" cy="18.2" r="1.6" fill="#f2cb7e" />
          <circle cx="25.8" cy="15.2" r="1.6" fill="#7ae6db" />
        </svg>
      </span>

      <span className="min-w-0 flex-1">
        <span className="flex items-center justify-between gap-1 font-mono text-[8px] tracking-[0.12em] text-[#8db2c9] uppercase">
          <span className="inline-flex items-center gap-1 truncate">
            <Globe2 className="h-2.5 w-2.5 shrink-0 text-[#70c7c4]" />
            <span className="truncate">86.6 FM Network</span>
          </span>
          <kbd
            aria-hidden="true"
            className="hidden border border-white/15 bg-black/40 px-1 py-0.5 font-mono text-[7.5px] leading-none text-[#9eb2c7] lg:inline-block"
          >
            G
          </kbd>
        </span>
        <span className="mt-0.5 block truncate font-display text-[12px] font-semibold leading-tight text-[#edf4fb] group-hover:text-[#f7dfad]">
          Global Signal Network
        </span>
        <span className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[8px] tracking-[0.06em] text-[#a7bbd0]">
          <span className="truncate">{statusText}</span>
          {metaLabel && (
            <span className="shrink-0 tabular-nums text-[#7ae6db]">{metaLabel}</span>
          )}
        </span>
      </span>

      <ArrowRight
        className={`h-3.5 w-3.5 shrink-0 ${
          isFocused
            ? 'text-[#f2cb7e]'
            : 'text-[#7b8fa6] group-hover:text-[#f2cb7e]'
        } ${reducedMotion ? '' : 'transition-transform duration-150 group-hover:translate-x-0.5'}`}
      />
    </button>
  );
});
