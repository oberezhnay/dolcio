import { z } from 'zod';

/** Bumped only when the file layout below changes, not when the database schema does. */
export const BACKUP_FORMAT = 1;

/** Every data table, parents before the tables that reference them (restore order). */
export const BACKUP_TABLES = [
  'settings',
  'ingredients',
  'recipes',
  'recipe_lines',
  'assortment_items',
  'decor_items',
  'packaging_items',
  'overhead_months',
  'overhead_lines',
  'orders',
  'order_lines',
  'order_line_ingredients',
  'order_decor',
  'order_packaging',
] as const;

export type BackupTable = (typeof BACKUP_TABLES)[number];

type Row = Record<string, unknown>;

/** A whole-database backup: plain JSON, readable and independent of the SQLite file format. */
export interface BackupFile {
  app: 'dolcio';
  format: typeof BACKUP_FORMAT;
  /** number of database migrations applied when it was made */
  schemaVersion: number;
  exportedAt: string;
  tables: Record<BackupTable, Row[]>;
}

/** `invalid`: not a backup of this app; `newer`: made by a newer version of the app. */
export class BackupError extends Error {
  constructor(readonly code: 'invalid' | 'newer') {
    super(`Backup rejected: ${code}`);
    this.name = 'BackupError';
  }
}

const rows = z.array(z.record(z.string(), z.unknown()));

/** Tables added after the first backups: a file without them is still valid (empty). */
const ADDED_LATER: readonly BackupTable[] = ['packaging_items', 'order_packaging'];

/** Database migrations applied when the tables above appeared (0007_packaging_stock). */
const ADDED_LATER_VERSION = 8;

const envelope = z
  .object({
    app: z.literal('dolcio'),
    format: z.literal(BACKUP_FORMAT),
    schemaVersion: z.number().int().nonnegative(),
    exportedAt: z.string(),
    tables: z.object(
      Object.fromEntries(BACKUP_TABLES.map((name) => [name, ADDED_LATER.includes(name) ? rows.optional() : rows])),
    ),
  })
  .transform((file, ctx) => {
    const tables: Record<string, unknown> = { ...file.tables };
    for (const name of ADDED_LATER) {
      if (tables[name] !== undefined) continue;
      if (file.schemaVersion >= ADDED_LATER_VERSION) {
        ctx.addIssue({ code: 'custom', path: ['tables', name], message: 'missing table' });
        return z.NEVER;
      }
      tables[name] = [];
    }
    return { ...file, tables };
  });

export function buildBackup(
  tables: Record<BackupTable, Row[]>,
  schemaVersion: number,
  now: Date,
): BackupFile {
  return { app: 'dolcio', format: BACKUP_FORMAT, schemaVersion, exportedAt: now.toISOString(), tables };
}

/**
 * Reads and checks a backup file. A file from an older schema is accepted: columns added
 * since then are filled from their defaults. A newer one is not: it may hold data this
 * version cannot place.
 */
export function parseBackup(text: string, currentSchemaVersion: number): BackupFile {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError('invalid');
  }
  const parsed = envelope.safeParse(json);
  if (!parsed.success) {
    throw new BackupError('invalid');
  }
  if (parsed.data.schemaVersion > currentSchemaVersion) {
    throw new BackupError('newer');
  }
  return parsed.data as BackupFile;
}

/** dolcio-backup-2026-10-31.json, by the local date. */
export function backupFileName(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `dolcio-backup-${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.json`;
}
