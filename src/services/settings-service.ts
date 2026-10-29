import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { settings } from '@/db/schema';

export type Settings = typeof settings.$inferSelect;
export type SettingsPatch = Partial<Omit<Settings, 'id'>>;

/** Settings is a single row with this id. */
const SETTINGS_ID = 1;

export const DEFAULT_SETTINGS: Settings = {
  id: SETTINGS_ID,
  language: null,
  currency: 'RON',
  theme: 'system',
  defaultDistribution: 'by_weight',
};

/** Creates the settings row with defaults on first launch. */
export async function ensureSettings(): Promise<void> {
  await db.insert(settings).values({ id: SETTINGS_ID }).onConflictDoNothing();
}

/** Live query for the settings row; use through SettingsProvider. */
export function settingsQuery() {
  return db.select().from(settings).where(eq(settings.id, SETTINGS_ID));
}

export async function updateSettings(patch: SettingsPatch): Promise<void> {
  await db.update(settings).set(patch).where(eq(settings.id, SETTINGS_ID));
}
