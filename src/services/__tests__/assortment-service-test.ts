/**
 * @jest-environment node
 */
import { IncompatibleUnitsError } from '@/domain/assortment';
import { installTestDb } from '@/test/test-db';

import {
  archiveAssortmentItem,
  createAssortmentItem,
  getAssortmentItem,
  listAssortmentItems,
  restoreAssortmentItem,
  updateAssortmentItem,
  type AssortmentItemInput,
} from '../assortment-service';
import { createIngredient } from '../ingredient-service';
import { createRecipe, RecipeYieldUnitInUseError, updateRecipe } from '../recipe-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

let honeyCake: string; // yields grams
let cupcakes: string; // yields pieces

beforeEach(async () => {
  await installTestDb();
  const flour = await createIngredient({ name: 'Борошно', unit: 'g', packageSize: 1000, packagePrice: 450 });
  honeyCake = await createRecipe({
    name: 'Медовик',
    yieldQty: 1000,
    yieldUnit: 'g',
    lines: [{ kind: 'ingredient', ingredientId: flour, qty: 400 }],
  });
  cupcakes = await createRecipe({
    name: 'Капкейки',
    yieldQty: 12,
    yieldUnit: 'pcs',
    lines: [{ kind: 'ingredient', ingredientId: flour, qty: 300 }],
  });
});

function cake(): AssortmentItemInput {
  return { name: 'Торт «Медовик»', recipeId: honeyCake, saleUnit: 'kg', unitWeight: null, defaultPrice: 18000 };
}

describe('createAssortmentItem', () => {
  test('stores an item sold by kg', async () => {
    const id = await createAssortmentItem(cake());

    expect(await getAssortmentItem(id)).toMatchObject({ id, ...cake(), archivedAt: null });
  });

  test('stores an item sold by pieces with the piece weight', async () => {
    const id = await createAssortmentItem({
      name: 'Капкейки ванільні',
      recipeId: cupcakes,
      saleUnit: 'pcs',
      unitWeight: 80,
      defaultPrice: 1200,
    });

    expect(await getAssortmentItem(id)).toMatchObject({ saleUnit: 'pcs', unitWeight: 80 });
  });

  test('drops the piece weight of an item sold by kg', async () => {
    const id = await createAssortmentItem({ ...cake(), unitWeight: 50 });

    expect((await getAssortmentItem(id))?.unitWeight).toBeNull();
  });

  test('refuses selling by kg a recipe made in pieces', async () => {
    await expect(createAssortmentItem({ ...cake(), recipeId: cupcakes })).rejects.toBeInstanceOf(
      IncompatibleUnitsError,
    );
  });

  test.each<[string, Partial<AssortmentItemInput>]>([
    ['an empty name', { name: ' ' }],
    ['pieces without a piece weight', { saleUnit: 'pcs', unitWeight: null }],
    ['a negative price', { defaultPrice: -1 }],
    ['an unknown recipe', { recipeId: 'missing' }],
  ])('rejects %s', async (_case, patch) => {
    await expect(createAssortmentItem({ ...cake(), ...patch })).rejects.toThrow();
  });
});

describe('updateAssortmentItem', () => {
  test('saves the changes', async () => {
    const id = await createAssortmentItem(cake());

    await updateAssortmentItem(id, { ...cake(), defaultPrice: 19500 });

    expect((await getAssortmentItem(id))?.defaultPrice).toBe(19500);
  });

  test('checks compatibility on update too', async () => {
    const id = await createAssortmentItem(cake());

    await expect(updateAssortmentItem(id, { ...cake(), recipeId: cupcakes })).rejects.toBeInstanceOf(
      IncompatibleUnitsError,
    );
  });
});

describe('archive and restore', () => {
  test('moves an item between the active and archived lists', async () => {
    const id = await createAssortmentItem(cake());

    await archiveAssortmentItem(id);
    expect((await listAssortmentItems({ archived: true })).map((i) => i.id)).toEqual([id]);

    await restoreAssortmentItem(id);
    expect((await listAssortmentItems({ archived: false })).map((i) => i.id)).toEqual([id]);
  });
});

describe('recipe yield unit', () => {
  const asPieces = { name: 'Медовик', yieldQty: 10, yieldUnit: 'pcs' as const };

  async function honeyLines() {
    const flour = await createIngredient({ name: 'Мед', unit: 'g', packageSize: 1000, packagePrice: 3000 });
    return [{ kind: 'ingredient' as const, ingredientId: flour, qty: 100 }];
  }

  test('is locked once an assortment item uses the recipe', async () => {
    await createAssortmentItem(cake());

    await expect(
      updateRecipe(honeyCake, { ...asPieces, lines: await honeyLines() }),
    ).rejects.toBeInstanceOf(RecipeYieldUnitInUseError);
  });

  test('is locked once another recipe uses it as a semi-finished component', async () => {
    await createRecipe({
      name: 'Торт',
      yieldQty: 1500,
      yieldUnit: 'g',
      lines: [{ kind: 'recipe', recipeId: honeyCake, qty: 1000 }],
    });

    await expect(
      updateRecipe(honeyCake, { ...asPieces, lines: await honeyLines() }),
    ).rejects.toBeInstanceOf(RecipeYieldUnitInUseError);
  });

  test('can change while the recipe is not used', async () => {
    await updateRecipe(honeyCake, { ...asPieces, lines: await honeyLines() });
  });
});
