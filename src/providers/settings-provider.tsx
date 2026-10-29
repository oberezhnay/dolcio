import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useLocales } from 'expo-localization';
import { useEffect, type ReactNode } from 'react';

import i18n from '@/i18n';
import { resolveLanguage } from '@/i18n/language';
import { settingsQuery } from '@/services/settings-service';

import { DEFAULT_SETTINGS, SettingsContext } from './settings-context';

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
