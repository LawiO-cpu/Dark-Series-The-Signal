import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Languages } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { LOCALE_OPTIONS } from '../../i18n/translations';
import { soundEngine } from '../../audio/soundEngine';

interface LanguageSwitcherProps {
  variant?: 'compact' | 'grid';
}

export const LanguageSwitcher: React.FC<LanguageSwitcherProps> = ({ variant = 'compact' }) => {
  const { locale, meta, t, setLocale } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || variant !== 'compact') return;
    const onOutside = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('mousedown', onOutside);
    window.addEventListener('keydown', onEsc);
    return () => {
      window.removeEventListener('mousedown', onOutside);
      window.removeEventListener('keydown', onEsc);
    };
  }, [open, variant]);

  if (variant === 'grid') {
    return (
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-[#eab867] uppercase">
          <Languages className="h-3.5 w-3.5" />
          <span>{t.lang.menuTitle}</span>
        </div>
        <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {LOCALE_OPTIONS.map((opt) => {
            const active = opt.code === locale;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => {
                  if (soundEngine.isEnabled()) soundEngine.playArcadeClick();
                  setLocale(opt.code);
                }}
                aria-pressed={active}
                className={`flex items-center justify-between gap-1.5 border px-2.5 py-2 text-left font-mono text-[10px] transition ${
                  active
                    ? 'border-[#eab867] bg-[#1e1508] text-[#fff2d4]'
                    : 'border-[#253040] bg-[#0b1119] text-[#b8c6d6] hover:border-[#5ba4a4]'
                }`}
              >
                <span className="truncate font-semibold">{opt.nativeLabel}</span>
                <span className="shrink-0 text-[9px] text-[#7ae6db]">{opt.shortCode}</span>
              </button>
            );
          })}
        </div>
        <p className="font-mono text-[10px] leading-relaxed text-[#7c8fa3]">
          {t.lang.cipherNote}
        </p>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => {
          if (soundEngine.isEnabled()) soundEngine.playArcadeClick();
          setOpen((v) => !v);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`${t.lang.buttonLabel}: ${meta.nativeLabel}`}
        className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1 whitespace-nowrap border border-[#253040] bg-[#0c1118] px-2.5 py-1 font-mono text-[10px] text-[#cbd5e1] transition-colors touch-manipulation hover:border-[#70c7c4] hover:text-[#f0f4f8] sm:min-h-[34px] sm:px-2.5 sm:py-1.5 sm:text-[11px]"
      >
        <Languages className="h-3.5 w-3.5 shrink-0 text-[#70c7c4]" />
        <span className="font-semibold tracking-[0.06em]">{meta.shortCode}</span>
        <ChevronDown className={`h-3 w-3 opacity-70 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.lang.menuTitle}
          className="absolute right-0 top-[calc(100%+6px)] z-50 w-[238px] border border-[#2a3b4f] bg-[#080d14]/98 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.88)] backdrop-blur-md"
        >
          <p className="border-b border-[#1b2736] px-2 py-1 font-mono text-[9px] font-semibold tracking-[0.16em] text-[#eab867] uppercase">
            {t.lang.menuTitle}
          </p>
          <div className="mt-1 space-y-0.5">
            {LOCALE_OPTIONS.map((opt) => {
              const active = opt.code === locale;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    if (soundEngine.isEnabled()) soundEngine.playArcadeClick();
                    setLocale(opt.code);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center justify-between gap-2 px-2 py-1.5 text-left text-[11px] transition ${
                    active
                      ? 'bg-[#1e1508] text-[#fff2d4]'
                      : 'text-[#cbd5e1] hover:bg-[#101a26] hover:text-[#f8fafc]'
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-6 shrink-0 font-mono text-[9px] font-bold text-[#7ae6db]">
                      {opt.shortCode}
                    </span>
                    <span className="truncate font-medium">{opt.nativeLabel}</span>
                    {opt.isCanonical && (
                      <span className="shrink-0 font-mono text-[8px] uppercase text-[#d99b43]">
                        {t.lang.canonicalBadge}
                      </span>
                    )}
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#eab867]" />}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 border-t border-[#1b2736] px-2 pt-1.5 font-mono text-[9px] leading-snug text-[#7c8fa3]">
            {t.lang.cipherNote}
          </p>
        </div>
      )}
    </div>
  );
};
