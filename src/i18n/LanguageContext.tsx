import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  LOCALE_OPTIONS,
  TRANSLATIONS,
  resolveInitialLocale,
  type LocaleOption,
  type SupportedLocale,
  type TranslationDict,
} from './translations';

interface LanguageContextValue {
  locale: SupportedLocale;
  meta: LocaleOption;
  t: TranslationDict;
  setLocale: (next: SupportedLocale) => void;
}

const STORAGE_KEY = 's86_locale_v1';

const LanguageContext = createContext<LanguageContextValue>({
  locale: 'en',
  meta: LOCALE_OPTIONS[0],
  t: TRANSLATIONS.en,
  setLocale: () => {},
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [locale, setLocaleState] = useState<SupportedLocale>(() => resolveInitialLocale());

  const setLocale = useCallback((next: SupportedLocale) => {
    setLocaleState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage restrictions
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const value = useMemo<LanguageContextValue>(() => {
    const meta = LOCALE_OPTIONS.find((item) => item.code === locale) ?? LOCALE_OPTIONS[0];
    return { locale, meta, t: TRANSLATIONS[locale], setLocale };
  }, [locale, setLocale]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export function useLanguage() {
  return useContext(LanguageContext);
}
