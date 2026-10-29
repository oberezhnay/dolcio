import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { FALLBACK_LANGUAGE, resolveLanguage } from './language';
import { en } from './locales/en';
import { ro } from './locales/ro';
import { uk } from './locales/uk';

export function deviceLanguageCodes(): (string | null)[] {
  return getLocales().map((locale) => locale.languageCode);
}

// Starts with the device language; SettingsProvider switches to the saved
// language once settings are loaded.
const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    uk: { translation: uk },
    ro: { translation: ro },
  },
  lng: resolveLanguage(null, deviceLanguageCodes()),
  fallbackLng: FALLBACK_LANGUAGE,
  interpolation: { escapeValue: false }, // React already escapes
});

export default i18n;
