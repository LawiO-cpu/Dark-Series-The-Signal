import type { AchievementDef } from '../../types/game';
import { ACHIEVEMENT_TIER_META } from '../../data/achievements';
import { AchievementBadge } from '../visuals/AchievementBadge';
import { ArrowUpRight, Sparkles, X } from 'lucide-react';

export function AchievementUnlockToast({
  badge,
  queueRemaining,
  onInspectHall,
  onDismiss,
  onPauseChange,
}: {
  badge: AchievementDef;
  queueRemaining: number;
  onInspectHall: () => void;
  onDismiss: () => void;
  onPauseChange?: (paused: boolean) => void;
}) {
  const meta = ACHIEVEMENT_TIER_META[badge.tier];

  return (
    <aside
      role="status"
      aria-live="polite"
      className={`pointer-events-none fixed inset-x-3 top-[calc(env(safe-area-inset-top,0px)+3.85rem)] z-[64] border bg-[#0b1017]/97 p-3 shadow-2xl transition-all sm:inset-x-auto sm:top-16 sm:right-4 sm:w-[376px] sm:p-4 ${meta.borderClass}`}
      style={{
        boxShadow: `0 18px 42px rgba(0, 0, 0, 0.72), 0 0 24px ${meta.glowRgba}`,
      }}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, transparent, ${meta.bright}, transparent)`,
        }}
      />

      <div className="flex items-start gap-3">
        <AchievementBadge
          emblem={badge.emblem}
          tier={badge.tier}
          unlocked
          secret={badge.secret}
          size="md"
        />

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] sm:tracking-[0.16em]">
            <span className="inline-flex items-center gap-1 truncate" style={{ color: meta.bright }}>
              <Sparkles className="h-3 w-3 shrink-0" />
              BADGE UNLOCKED · {meta.label}
            </span>
            <button
              type="button"
              onClick={onDismiss}
              onMouseEnter={() => onPauseChange?.(true)}
              onMouseLeave={() => onPauseChange?.(false)}
              onFocus={() => onPauseChange?.(true)}
              onBlur={() => onPauseChange?.(false)}
              aria-label="Dismiss badge notification"
              className="pointer-events-auto -mt-2 -mr-2 inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center text-[#8c9bae] touch-manipulation hover:text-[#f0f4f8] sm:-mt-1 sm:-mr-1 sm:min-h-[30px] sm:min-w-[30px]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-baseline justify-between gap-2">
            <strong className="truncate text-sm font-semibold text-[#f8fafc]">{badge.title}</strong>
            <span
              className="shrink-0 font-mono text-[11px] font-medium tabular-nums"
              style={{ color: meta.accent }}
            >
              +{badge.points} PTS
            </span>
          </div>

          <p className="line-clamp-2 text-xs leading-snug text-[#cbd5e1] sm:line-clamp-none">
            {badge.description}
          </p>

          <div className="flex items-center justify-between gap-2 pt-0.5 font-mono text-[10px]">
            <span className="text-[#7c8a9b] tabular-nums">
              {badge.code}
              {queueRemaining > 0 ? ` · +${queueRemaining} queued` : ''}
            </span>
            <button
              type="button"
              onClick={onInspectHall}
              onMouseEnter={() => onPauseChange?.(true)}
              onMouseLeave={() => onPauseChange?.(false)}
              onFocus={() => onPauseChange?.(true)}
              onBlur={() => onPauseChange?.(false)}
              className="pointer-events-auto -mr-2 inline-flex min-h-[38px] items-center gap-1 px-2 whitespace-nowrap text-[#f7cf80] touch-manipulation hover:underline sm:mr-0 sm:min-h-[28px] sm:px-0"
            >
              View Hall
              <ArrowUpRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
