/**
 * @jest-environment node
 */
import { sql } from 'drizzle-orm';

import * as schema from '@/db/schema';
import { BACKUP_TABLES, parseBackup } from '@/domain/backup';
import { createTestDb, installTestDb } from '@/test/test-db';

import { createAssortmentItem } from '../assortment-service';
import { backupSchemaVersion, createBackup, restoreBackup } from '../backup-service';
import { createDecorItem } from '../decor-service';
import { createIngredient, listIngredients } from '../ingredient-service';
import { createOrder, getOrder, setOrderStatus } from '../order-service';
import { saveOverheadMonth } from '../overhead-service';
import { createRecipe } from '../recipe-service';
import { ensureSettings, updateSettings } from '../settings-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

const NOV_10 = new Date(2026, 10, 10, 14, 0);

/** A little of everything: every table gets at least one row. */
async function seed() {
  await ensureSettings();
  await updateSettings({ currency: 'UAH', theme: 'dark', language: 'ro' });
  const flour = await createIngredient({ name: 'Борошно', unit: 'g', packageSize: 1000, packagePrice: 1000 });
  const sponge = await createRecipe({
    name: 'Медовик',
    yieldQty: 1000,
    yieldUnit: 'g',
    lines: [{ kind: 'ingredient', ingredientId: flour, qty: 500 }],
  });
  const cake = await createAssortmentItem({
    name: 'Торт «Медовик»',
    recipeId: sponge,
    saleUnit: 'kg',
    unitWeight: null,
    defaultPrice: 18000,
  });
  const topper = await createDecorItem({ name: 'Топер', kind: 'manual', manualCost: 2500 });
  await saveOverheadMonth('2026-11', {
    distribution: 'by_weight',
    percentBp: null,
    fixedAmount: null,
    lines: [{ name: 'Електрика', amount: 10000 }],
  });
  const orderId = await createOrder({
    clientName: 'Олександра Коваленко',
    clientContact: '+380671234567',
    dueAt: NOV_10,
    price: 40000,
    prepayment: 10000,
    paid: true,
    packagingCost: 1800,
    notes: 'Без горіхів',
    lines: [{ assortmentItemId: cake, amount: 2, price: 36000, ingredients: [{ ingredientId: flour, qty: 1000 }] }],
    decor: [{ decorId: topper, name: 'Топер', qty: 1, unitCost: 2500 }],
  });
    const db = (jest.requireMock('@/db/client') as { db: any }).db;
    await db.insert(schema.packagingItems).values({
      id: 'box-1',
      name: 'Коробка',
      unitCost: 1200,
      stockQty: 5,
      createdAt: NOV_10,
      archivedAt: null,
    });
    await db.insert(schema.orderPackaging).values({
      id: 'op-1',
      orderId,
      position: 0,
      packagingId: 'box-1',
      name: 'Коробка',
      qty: 2,
      unitCost: 1200,
    });
  await setOrderStatus(orderId, 'in_progress');
  await setOrderStatus(orderId, 'done');
  return { orderId };
}

function useDb(db: unknown) {
  (jest.requireMock('@/db/client') as { db: unknown }).db = db;
}

describe('createBackup', () => {
  beforeEach(installTestDb);

  test('holds every row of every table, tagged with the schema version', async () => {
    await seed();

    const backup = await createBackup(new Date('2026-10-31T12:00:00.000Z'));

    expect(backup).toMatchObject({
      app: 'dolcio',
      format: 1,
      schemaVersion: backupSchemaVersion(),
      exportedAt: '2026-10-31T12:00:00.000Z',
    });
    for (const name of BACKUP_TABLES) {
      expect(backup.tables[name].length).toBeGreaterThan(0);
    }
    expect(backup.tables.settings[0]).toMatchObject({ currency: 'UAH', theme: 'dark', language: 'ro' });
  });

  test('survives being written as text and read back', async () => {
    await seed();
    const backup = await createBackup();

    const read = parseBackup(JSON.stringify(backup), backupSchemaVersion());

    expect(read).toEqual(backup);
  });

  test('covers every table in the database', async () => {
    const db = (jest.requireMock('@/db/client') as { db: { all: (query: unknown) => Promise<{ name: string }[]> } }).db;

    const tables = await db.all(sql`SELECT name FROM sqlite_master WHERE type = 'table'`);

    const data = tables.map((table) => table.name).filter((name) => !name.startsWith('__drizzle') && !name.startsWith('sqlite_'));
    expect([...data].sort()).toEqual([...BACKUP_TABLES].sort());
  });
});

describe('restoreBackup', () => {
  test('rebuilds the data on an empty database exactly as it was', async () => {
    await installTestDb();
    const { orderId } = await seed();
    const original = await createBackup();
    const originalOrder = await getOrder(orderId);

    useDb(await createTestDb());
    await restoreBackup(parseBackup(JSON.stringify(original), backupSchemaVersion()));

    expect((await createBackup()).tables).toEqual(original.tables);
    // dates come back as dates, not text
    expect(await getOrder(orderId)).toEqual(originalOrder);
  });

  test('replaces what is there, settings included', async () => {
    await installTestDb();
    await seed();
    const original = await createBackup();

    useDb(await createTestDb());
    await ensureSettings();
    await createIngredient({ name: 'Зайве', unit: 'g', packageSize: 100, packagePrice: 100 });
    await restoreBackup(original);

    const names = (await listIngredients({ archived: false })).map((ingredient) => ingredient.name);
    expect(names).toEqual(['Борошно']);
    expect((await createBackup()).tables.settings).toEqual(original.tables.settings);
  });

  test('brings back packaging items and order box lines', async () => {
    await installTestDb();
    await seed();
    const original = await createBackup();

    useDb(await createTestDb());
    await restoreBackup(parseBackup(JSON.stringify(original), backupSchemaVersion()));

    const restored = await createBackup();
    expect(restored.tables.packaging_items).toHaveLength(1);
    expect(restored.tables.order_packaging).toHaveLength(1);
    expect(restored.tables).toEqual(original.tables);
  });

  test('a file that breaks the database rules changes nothing', async () => {
    await installTestDb();
    await seed();
    const broken = await createBackup();
    // an order line of a product that is not in the file
    broken.tables.order_lines[0] = { ...broken.tables.order_lines[0], assortmentItemId: 'ghost' };

    const target = await createTestDb();
    useDb(target);
    await ensureSettings();
    await createIngredient({ name: 'Моє', unit: 'g', packageSize: 100, packagePrice: 100 });
    const before = (await createBackup()).tables;

    await expect(restoreBackup(broken)).rejects.toThrow();

    expect((await createBackup()).tables).toEqual(before);
  });
});
