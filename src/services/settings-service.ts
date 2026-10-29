import { eq } from 'drizzle-orm';

import { db } from '@/db/client';
import { settings } from '@/db/schema';
import { SETTINGS_ID, type SettingsPatch } from '@/providers/settings-context';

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
