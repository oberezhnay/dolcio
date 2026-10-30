import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { openDatabaseAsync, openDatabaseSync } from 'expo-sqlite';
import { Platform } from 'react-native';

import * as schema from './schema';

const DATABASE_NAME = 'dolcio.db';

export type AppDatabase = ExpoSQLiteDatabase<typeof schema>;

/**
 * The app database. Set by openDatabase() at startup, before any screen renders;
 * services read it at call time, so the live binding is always current.
 */
export let db: AppDatabase = undefined as unknown as AppDatabase;

/**
 * Opens the database once. On web, expo-sqlite runs in a worker and a synchronous
 * call only waits a few milliseconds for it; the very first open also loads and
 * compiles the SQLite WASM module, which takes longer and fails with
 * "Sync operation timeout". Opening a throwaway in-memory database asynchronously
 * first warms the worker up, so the synchronous open below is fast.
 */
export async function openDatabase(): Promise<void> {
  if (db) return;
  if (Platform.OS === 'web') {
    const warmUp = await openDatabaseAsync(':memory:');
    await warmUp.closeAsync();
  }
  // enableChangeListener is required for Drizzle's useLiveQuery.
  const sqlite = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });
  // SQLite leaves foreign keys unchecked unless asked, per connection.
  sqlite.execSync('PRAGMA foreign_keys = ON;');
  db = drizzle(sqlite, { schema });
}
