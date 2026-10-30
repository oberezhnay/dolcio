import { render } from '@testing-library/react-native';
import type { ReactElement } from 'react';

import i18n from '@/i18n';
import type { Language } from '@/i18n/language';
import { DEFAULT_SETTINGS, SettingsContext, type Settings } from '@/providers/settings-context';

/**
 * Renders with settings (language, currency) as the app would, without a database.
 * Also switches i18n to the language.
 */
export async function renderWithSettings(
  ui: ReactElement,
  { language = 'uk', settings = {} }: { language?: Language; settings?: Partial<Settings> } = {},
) {
  await i18n.changeLanguage(language);
  return render(
    <SettingsContext.Provider value={{ settings: { ...DEFAULT_SETTINGS, ...settings }, language }}>
      {ui}
    </SettingsContext.Provider>,
  );
}
