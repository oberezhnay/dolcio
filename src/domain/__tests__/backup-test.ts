import {
  BACKUP_TABLES,
  BackupError,
  backupFileName,
  buildBackup,
  parseBackup,
  type BackupFile,
} from '../backup';

const emptyTables = () =>
  Object.fromEntries(BACKUP_TABLES.map((name) => [name, []])) as unknown as BackupFile['tables'];

function file(patch: Record<string, unknown> = {}) {
  return JSON.stringify({
    app: 'dolcio',
    format: 1,
    schemaVersion: 7,
    exportedAt: '2026-10-31T12:00:00.000Z',
    tables: emptyTables(),
    ...patch,
  });
}

function failure(text: string, current = 7): BackupError {
  try {
    parseBackup(text, current);
  } catch (error) {
    return error as BackupError;
  }
  throw new Error('expected parseBackup to throw');
}

describe('buildBackup', () => {
  test('wraps the tables with the app, format, schema version and time', () => {
    const tables = emptyTables();
    const backup = buildBackup(tables, 7, new Date('2026-10-31T12:00:00.000Z'));

    expect(backup).toEqual({
      app: 'dolcio',
      format: 1,
      schemaVersion: 7,
      exportedAt: '2026-10-31T12:00:00.000Z',
      tables,
    });
  });
});

describe('parseBackup', () => {
  test('reads a file it wrote itself', () => {
    const tables = { ...emptyTables(), ingredients: [{ id: 'a', name: 'Борошно' }] };
    const text = JSON.stringify(buildBackup(tables, 7, new Date()));

    expect(parseBackup(text, 7).tables.ingredients).toEqual([{ id: 'a', name: 'Борошно' }]);
  });

  test('accepts a file from an older schema: new columns fall back to their defaults', () => {
    expect(parseBackup(file({ schemaVersion: 5 }), 7).schemaVersion).toBe(5);
  });

  test('accepts a file without the tables added later', () => {
    const { packaging_items: _items, order_packaging: _lines, ...older } = emptyTables();

    const parsed = parseBackup(file({ schemaVersion: 7, tables: older }), 8);

    expect(parsed.tables.packaging_items).toEqual([]);
    expect(parsed.tables.order_packaging).toEqual([]);
  });

  test('a file from schema 8 or newer must hold the later tables', () => {
    const { packaging_items: _items, order_packaging: _lines, ...older } = emptyTables();

    expect(failure(file({ schemaVersion: 8, tables: older }), 8).code).toBe('invalid');
  });

  test.each([
    ['not JSON', 'not json at all'],
    ['a JSON array', '[]'],
    ['another app', file({ app: 'other' })],
    ['an unknown format', file({ format: 2 })],
    ['a missing schema version', file({ schemaVersion: undefined })],
    ['a fractional schema version', file({ schemaVersion: 1.5 })],
    ['no tables', file({ tables: undefined })],
    ['a table that is not a list', file({ tables: { ...emptyTables(), orders: {} } })],
    ['a row that is not an object', file({ tables: { ...emptyTables(), orders: [1] } })],
    ['a missing table', file({ tables: { ...emptyTables(), orders: undefined } })],
  ])('rejects %s as invalid', (_name, text) => {
    const error = failure(text);

    expect(error).toBeInstanceOf(BackupError);
    expect(error.code).toBe('invalid');
  });

  test('rejects a file from a newer version of the app', () => {
    const error = failure(file({ schemaVersion: 8 }));

    expect(error.code).toBe('newer');
  });

  test('ignores tables it does not know', () => {
    const text = file({ tables: { ...emptyTables(), shopping_list: [{ id: 'x' }] } });

    expect(Object.keys(parseBackup(text, 7).tables)).toEqual([...BACKUP_TABLES]);
  });
});

describe('BACKUP_TABLES', () => {
  test('lists parents before the tables that reference them', () => {
    const at = (name: string) => BACKUP_TABLES.indexOf(name as (typeof BACKUP_TABLES)[number]);

    expect(at('ingredients')).toBeLessThan(at('recipe_lines'));
    expect(at('recipes')).toBeLessThan(at('recipe_lines'));
    expect(at('recipes')).toBeLessThan(at('assortment_items'));
    expect(at('recipes')).toBeLessThan(at('decor_items'));
    expect(at('overhead_months')).toBeLessThan(at('overhead_lines'));
    expect(at('orders')).toBeLessThan(at('order_lines'));
    expect(at('assortment_items')).toBeLessThan(at('order_lines'));
    expect(at('order_lines')).toBeLessThan(at('order_line_ingredients'));
    expect(at('decor_items')).toBeLessThan(at('order_decor'));
  });
});

describe('backupFileName', () => {
  test('carries the local date', () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe('dolcio-backup-2026-01-05.json');
  });
});
