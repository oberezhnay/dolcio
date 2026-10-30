import { drizzle } from 'drizzle-orm/sql-js';
import { migrate } from 'drizzle-orm/sql-js/migrator';
import initSqlJs from 'sql.js';

import * as schema from '@/db/schema';

/**
 * In-memory SQLite (sql.js) with the app's real migrations. Services use the
 * same Drizzle query builder, so they run unchanged against it.
 *
 * Usage in a test file:
 *   jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));
 *   beforeEach(installTestDb);
 */
export async function createTestDb() {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  sqlite.run('PRAGMA foreign_keys = ON;'); // as in src/db/client.ts
  const db = drizzle(sqlite, { schema });
  migrate(db, { migrationsFolder: 'drizzle' });
  return db;
}

export async function installTestDb() {
  const db = await createTestDb();
  (jest.requireMock('@/db/client') as { db: unknown }).db = db;
  return db;
}
