import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLocales } from 'expo-localization';
import { createContext, useContext, useEffect, type ReactNode } from 'react';

import i18n from '@/i18n';
import { resolveLanguage, type Language } from '@/i18n/language';
import { DEFAULT_SETTINGS, settingsQuery, type Settings } from '@/services/settings-service';

interface SettingsContextValue {
  settings: Settings;
  /** Language actually in use: the saved one or the device language. */
  language: Language;
}

const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  language: 'en',
});

/** Reads settings once for the whole app and keeps i18n in sync with them. */
export function SettingsProvider({ children }: { children: ReactNode }) {
  const { data } = useLiveQuery(settingsQuery());
  const settings = data[0] ?? DEFAULT_SETTINGS;
  const locales = useLocales();
  const language = resolveLanguage(
    settings.language,
    locales.map((locale) => locale.languageCode),
  );

  useEffect(() => {
    if (i18n.language !== language) {
      i18n.changeLanguage(language);
    }
  }, [language]);

  return (
    <SettingsContext.Provider value={{ settings, language }}>{children}</SettingsContext.Provider>
  );
}

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
