/**
 * @jest-environment node
 */
import { installTestDb } from '@/test/test-db';

import {
  archiveIngredient,
  createIngredient,
  getIngredient,
  IngredientUnitInUseError,
  listIngredients,
  restoreIngredient,
  updateIngredient,
  type IngredientInput,
} from '../ingredient-service';
import { createRecipe } from '../recipe-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

const butter: IngredientInput = { name: 'Масло 82%', unit: 'g', packageSize: 200, packagePrice: 1299 };
const day1 = new Date('2026-11-01T10:00:00Z');
const day2 = new Date('2026-11-02T10:00:00Z');

beforeEach(installTestDb);

describe('createIngredient', () => {
  test('stores the ingredient with a new id and timestamps', async () => {
    const id = await createIngredient(butter, day1);

    expect(await getIngredient(id)).toEqual({
      id,
      ...butter,
      priceUpdatedAt: day1,
      stockQty: null,
      createdAt: day1,
      archivedAt: null,
    });
  });

  test('gives every ingredient its own id', async () => {
    const a = await createIngredient(butter);
    const b = await createIngredient(butter);

    expect(a).not.toBe(b);
  });

  test('trims the name', async () => {
    const id = await createIngredient({ ...butter, name: '  Борошно  ' });

    expect((await getIngredient(id))?.name).toBe('Борошно');
  });

  test.each([
    ['an empty name', { name: '   ' }],
    ['a package of size 0', { packageSize: 0 }],
    ['a negative price', { packagePrice: -1 }],
    ['a fractional price', { packagePrice: 12.5 }],
  ])('rejects %s', async (_case, patch) => {
    await expect(createIngredient({ ...butter, ...patch })).rejects.toThrow();
  });
});

describe('getIngredient', () => {
  test('returns undefined for an unknown id', async () => {
    expect(await getIngredient('missing')).toBeUndefined();
  });
});

describe('listIngredients', () => {
  test('separates active and archived ingredients', async () => {
    const active = await createIngredient(butter);
    const archived = await createIngredient({ ...butter, name: 'Старе' });
    await archiveIngredient(archived);

    expect((await listIngredients({ archived: false })).map((i) => i.id)).toEqual([active]);
    expect((await listIngredients({ archived: true })).map((i) => i.id)).toEqual([archived]);
  });
});

describe('updateIngredient', () => {
  test('moves the price date when the price changes', async () => {
    const id = await createIngredient(butter, day1);

    await updateIngredient(id, { ...butter, packagePrice: 1399 }, day2);

    expect(await getIngredient(id)).toMatchObject({ packagePrice: 1399, priceUpdatedAt: day2 });
  });

  test('moves the price date when the package size changes', async () => {
    const id = await createIngredient(butter, day1);

    await updateIngredient(id, { ...butter, packageSize: 180 }, day2);

    expect((await getIngredient(id))?.priceUpdatedAt).toEqual(day2);
  });

  test('keeps the price date when only the name changes', async () => {
    const id = await createIngredient(butter, day1);

    await updateIngredient(id, { ...butter, name: 'Масло вершкове' }, day2);

    expect(await getIngredient(id)).toMatchObject({ name: 'Масло вершкове', priceUpdatedAt: day1 });
  });

  test('throws for an unknown id', async () => {
    await expect(updateIngredient('missing', butter)).rejects.toThrow(/missing/);
  });
});

describe('ingredient stock', () => {
  test('stores stock in base units', async () => {
    const id = await createIngredient({ ...butter, stockQty: 350 });

    expect((await getIngredient(id))?.stockQty).toBe(350);
  });

  test('stock 0 is stored as 0, not null', async () => {
    const id = await createIngredient({ ...butter, stockQty: 0 });

    expect((await getIngredient(id))?.stockQty).toBe(0);
  });

  test('a new ingredient without stock has null', async () => {
    const id = await createIngredient(butter);

    expect((await getIngredient(id))?.stockQty).toBeNull();
  });

  test('editing only the stock does not move the price date', async () => {
    const id = await createIngredient(butter, day1);

    await updateIngredient(id, { ...butter, stockQty: 120 }, day2);

    expect(await getIngredient(id)).toMatchObject({ stockQty: 120, priceUpdatedAt: day1 });
  });

  test('update without the stockQty key keeps the stock', async () => {
    const id = await createIngredient({ ...butter, stockQty: 200 }, day1);

    await updateIngredient(id, { ...butter, name: 'Масло вершкове' }, day2);

    expect((await getIngredient(id))?.stockQty).toBe(200);
  });

  test('null clears it', async () => {
    const id = await createIngredient({ ...butter, stockQty: 200 }, day1);

    await updateIngredient(id, { ...butter, stockQty: null }, day2);

    expect((await getIngredient(id))?.stockQty).toBeNull();
  });

  test('rejects negative stock', async () => {
    await expect(createIngredient({ ...butter, stockQty: -1 })).rejects.toThrow();
  });
});

describe('archive and restore', () => {
  test('archiving keeps the record and sets the date; restoring clears it', async () => {
    const id = await createIngredient(butter, day1);

    await archiveIngredient(id, day2);
    expect((await getIngredient(id))?.archivedAt).toEqual(day2);

    await restoreIngredient(id);
    expect((await getIngredient(id))?.archivedAt).toBeNull();
  });
});

describe('unit change of an ingredient used in a recipe', () => {
  async function useInRecipe(ingredientId: string) {
    await createRecipe({
      name: 'Крем',
      yieldQty: 500,
      yieldUnit: 'g',
      lines: [{ kind: 'ingredient', ingredientId, qty: 250 }],
    });
  }

  test('is refused, because recipe quantities are in that unit', async () => {
    const id = await createIngredient(butter);
    await useInRecipe(id);

    await expect(updateIngredient(id, { ...butter, unit: 'pcs' })).rejects.toBeInstanceOf(
      IngredientUnitInUseError,
    );
  });

  test('is allowed while the ingredient is not used', async () => {
    const id = await createIngredient(butter);

    await updateIngredient(id, { ...butter, unit: 'ml' });

    expect((await getIngredient(id))?.unit).toBe('ml');
  });

  test('other edits of a used ingredient are allowed', async () => {
    const id = await createIngredient(butter);
    await useInRecipe(id);

    await updateIngredient(id, { ...butter, packagePrice: 1500 });

    expect((await getIngredient(id))?.packagePrice).toBe(1500);
  });
});
