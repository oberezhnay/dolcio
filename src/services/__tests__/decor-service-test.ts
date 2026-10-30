/**
 * @jest-environment node
 */
import { installTestDb } from '@/test/test-db';

import {
  archiveDecorItem,
  createDecorItem,
  getDecorItem,
  listDecorItems,
  restoreDecorItem,
  toDecorSpec,
  updateDecorItem,
  type DecorInput,
} from '../decor-service';
import { createIngredient } from '../ingredient-service';
import { createRecipe, RecipeYieldUnitInUseError, updateRecipe } from '../recipe-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

let sugar: string;
let meringue: string; // 20 pcs

beforeEach(async () => {
  await installTestDb();
  sugar = await createIngredient({ name: 'Цукор', unit: 'g', packageSize: 1000, packagePrice: 800 });
  meringue = await createRecipe({
    name: 'Безе',
    yieldQty: 20,
    yieldUnit: 'pcs',
    lines: [{ kind: 'ingredient', ingredientId: sugar, qty: 400 }],
  });
});

const topper: DecorInput = { name: 'Топер «З днем народження»', kind: 'manual', manualCost: 2500 };
const meringues = (): DecorInput => ({ name: 'Безе', kind: 'recipe', recipeId: meringue, recipeQty: 1 });

describe('createDecorItem', () => {
  test('stores a bought item', async () => {
    const id = await createDecorItem(topper);

    const row = await getDecorItem(id);
    expect(row).toMatchObject({ name: topper.name, kind: 'manual', manualCost: 2500, recipeId: null });
    expect(toDecorSpec(row!)).toEqual({ kind: 'manual', manualCost: 2500 });
  });

  test('stores an item made from a recipe', async () => {
    const id = await createDecorItem(meringues());

    const row = await getDecorItem(id);
    expect(toDecorSpec(row!)).toEqual({ kind: 'recipe', recipeId: meringue, recipeQty: 1 });
    expect(row?.manualCost).toBeNull();
  });

  test.each<[string, DecorInput]>([
    ['an empty name', { ...topper, name: ' ' }],
    ['a negative cost', { ...topper, manualCost: -1 }],
    ['a recipe quantity of 0', { name: 'Безе', kind: 'recipe', recipeId: 'x', recipeQty: 0 }],
    ['an unknown recipe', { name: 'Безе', kind: 'recipe', recipeId: 'missing', recipeQty: 1 }],
  ])('rejects %s', async (_case, input) => {
    await expect(createDecorItem(input)).rejects.toThrow();
  });
});

describe('updateDecorItem', () => {
  test('can switch from a recipe to a bought item', async () => {
    const id = await createDecorItem(meringues());

    await updateDecorItem(id, { name: 'Безе куплене', kind: 'manual', manualCost: 300 });

    expect(await getDecorItem(id)).toMatchObject({
      kind: 'manual',
      manualCost: 300,
      recipeId: null,
      recipeQty: null,
    });
  });

  test('throws for an unknown id', async () => {
    await expect(updateDecorItem('missing', topper)).rejects.toThrow(/missing/);
  });
});

describe('archive and restore', () => {
  test('moves an item between the active and archived lists', async () => {
    const id = await createDecorItem(topper);

    await archiveDecorItem(id);
    expect((await listDecorItems({ archived: true })).map((d) => d.id)).toEqual([id]);

    await restoreDecorItem(id);
    expect((await listDecorItems({ archived: false })).map((d) => d.id)).toEqual([id]);
  });
});

describe('recipe used by decor', () => {
  test('keeps its yield unit', async () => {
    await createDecorItem(meringues());

    await expect(
      updateRecipe(meringue, {
        name: 'Безе',
        yieldQty: 500,
        yieldUnit: 'g',
        lines: [{ kind: 'ingredient', ingredientId: sugar, qty: 400 }],
      }),
    ).rejects.toBeInstanceOf(RecipeYieldUnitInUseError);
  });
});
