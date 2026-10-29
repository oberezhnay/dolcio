import { createContext, useContext } from 'react';

import type { settings } from '@/db/schema';
import type { Language } from '@/i18n/language';

// Kept free of database imports so UI code (theme, components) can read
// settings without opening SQLite.

export type Settings = typeof settings.$inferSelect;
export type SettingsPatch = Partial<Omit<Settings, 'id'>>;

/** Settings is a single row with this id. */
export const SETTINGS_ID = 1;

export const DEFAULT_SETTINGS: Settings = {
  id: SETTINGS_ID,
  language: null,
  currency: 'RON',
  theme: 'system',
  defaultDistribution: 'by_weight',
};

export interface SettingsContextValue {
  settings: Settings;
  /** Language actually in use: the saved one or the device language. */
  language: Language;
}

export const SettingsContext = createContext<SettingsContextValue>({
  settings: DEFAULT_SETTINGS,
  language: 'en',
});

export function useSettings(): SettingsContextValue {
  return useContext(SettingsContext);
}
