/**
 * @jest-environment node
 */
import { installTestDb } from '@/test/test-db';

import {
  archivePackagingItem,
  createPackagingItem,
  getPackagingItem,
  listPackagingItems,
  restorePackagingItem,
  updatePackagingItem,
  type PackagingInput,
} from '../packaging-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

beforeEach(async () => {
  await installTestDb();
});

const box: PackagingInput = { name: 'Коробка 20 см', unitCost: 3500 };

describe('createPackagingItem', () => {
  test('creates an item with a price and no stock tracking', async () => {
    const id = await createPackagingItem(box);

    expect(await getPackagingItem(id)).toMatchObject({ name: 'Коробка 20 см', unitCost: 3500, stockQty: null });
  });

  test('stores integer stock including 0', async () => {
    const full = await createPackagingItem({ ...box, stockQty: 12 });
    const empty = await createPackagingItem({ ...box, name: 'Стрічка', stockQty: 0 });

    expect((await getPackagingItem(full))?.stockQty).toBe(12);
    expect((await getPackagingItem(empty))?.stockQty).toBe(0);
  });

  test.each<[string, PackagingInput]>([
    ['an empty name', { ...box, name: ' ' }],
    ['a negative cost', { ...box, unitCost: -1 }],
    ['a fractional stock', { ...box, stockQty: 1.5 }],
    ['a negative stock', { ...box, stockQty: -1 }],
  ])('rejects %s', async (_case, input) => {
    await expect(createPackagingItem(input)).rejects.toThrow();
  });
});

describe('updatePackagingItem', () => {
  test('clears stock with null and keeps it when the key is absent', async () => {
    const id = await createPackagingItem({ ...box, stockQty: 5 });

    await updatePackagingItem(id, { name: 'Коробка', unitCost: 4000 });
    expect(await getPackagingItem(id)).toMatchObject({ name: 'Коробка', unitCost: 4000, stockQty: 5 });

    await updatePackagingItem(id, { ...box, stockQty: null });
    expect((await getPackagingItem(id))?.stockQty).toBeNull();
  });

  test('update of an unknown id throws', async () => {
    await expect(updatePackagingItem('missing', box)).rejects.toThrow('Unknown packaging item: missing');
  });
});

describe('archive and restore', () => {
  test('archive moves an item to the archived list and restore brings it back', async () => {
    const id = await createPackagingItem(box);

    await archivePackagingItem(id);
    expect((await listPackagingItems({ archived: true })).map((p) => p.id)).toEqual([id]);
    expect(await listPackagingItems({ archived: false })).toEqual([]);

    await restorePackagingItem(id);
    expect((await listPackagingItems({ archived: false })).map((p) => p.id)).toEqual([id]);
  });
});
