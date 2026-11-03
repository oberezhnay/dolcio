import { getTableColumns } from 'drizzle-orm';
import type { AnySQLiteTable } from 'drizzle-orm/sqlite-core';

import { db } from '@/db/client';
import * as schema from '@/db/schema';
import { BACKUP_TABLES, buildBackup, type BackupFile, type BackupTable } from '@/domain/backup';

import journal from '../../drizzle/meta/_journal.json';

const TABLES: Record<BackupTable, AnySQLiteTable> = {
  settings: schema.settings,
  ingredients: schema.ingredients,
  recipes: schema.recipes,
  recipe_lines: schema.recipeLines,
  assortment_items: schema.assortmentItems,
  decor_items: schema.decorItems,
  packaging_items: schema.packagingItems,
  overhead_months: schema.overheadMonths,
  overhead_lines: schema.overheadLines,
  orders: schema.orders,
  order_lines: schema.orderLines,
  order_line_ingredients: schema.orderLineIngredients,
  order_decor: schema.orderDecor,
  order_packaging: schema.orderPackaging,
};

/** SQLite allows a limited number of bound values per statement; stay well under it. */
const MAX_BOUND_VALUES = 900;

/** How many migrations this build ships: a backup records it to tell newer files from older. */
export function backupSchemaVersion(): number {
  return journal.entries.length;
}

/** Dates become ISO text so the file is plain JSON. */
function toJson(row: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => [key, value instanceof Date ? value.toISOString() : value]),
  );
}

/** Keeps the columns this version knows, and turns date columns back into Dates. */
function fromJson(table: AnySQLiteTable, row: Record<string, unknown>): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(getTableColumns(table))) {
    if (!(key in row)) continue; // a column added after the backup: its default applies
    const value = row[key];
    values[key] = column.dataType === 'date' && typeof value === 'string' ? new Date(value) : value;
  }
  return values;
}

export async function createBackup(now = new Date()): Promise<BackupFile> {
  const tables = {} as Record<BackupTable, Record<string, unknown>[]>;
  for (const name of BACKUP_TABLES) {
    const rows: Record<string, unknown>[] = await db.select().from(TABLES[name]);
    tables[name] = rows.map(toJson);
  }
  return buildBackup(tables, backupSchemaVersion(), now);
}

/**
 * Replaces all data with the file's. It is one transaction: if any row breaks a database
 * rule (a missing parent, a failed check), everything is rolled back and the current data
 * stays as it was.
 */
export async function restoreBackup(backup: BackupFile): Promise<void> {
  // Drizzle's SQLite transactions are synchronous: use .run() inside.
  db.transaction((tx) => {
    for (const name of [...BACKUP_TABLES].reverse()) {
      tx.delete(TABLES[name]).run();
    }
    for (const name of BACKUP_TABLES) {
      const table = TABLES[name];
      const rows = backup.tables[name].map((row) => fromJson(table, row));
      const chunk = Math.max(1, Math.floor(MAX_BOUND_VALUES / Object.keys(getTableColumns(table)).length));
      for (let start = 0; start < rows.length; start += chunk) {
        tx.insert(table)
          .values(rows.slice(start, start + chunk))
          .run();
      }
    }
  });
}
