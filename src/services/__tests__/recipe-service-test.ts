/**
 * @jest-environment node
 */
import { installTestDb } from '@/test/test-db';

import { createIngredient } from '../ingredient-service';
import {
  archiveRecipe,
  createRecipe,
  getRecipe,
  listRecipes,
  loadRecipeGraph,
  RecipeCycleError,
  restoreRecipe,
  updateRecipe,
  type RecipeInput,
} from '../recipe-service';

jest.mock('@/db/client', () => ({ __esModule: true, db: undefined }));

let flour: string;
let butter: string;

beforeEach(async () => {
  await installTestDb();
  flour = await createIngredient({ name: 'Борошно', unit: 'g', packageSize: 1000, packagePrice: 450 });
  butter = await createIngredient({ name: 'Масло', unit: 'g', packageSize: 200, packagePrice: 1300 });
});

function sponge(): RecipeInput {
  return {
    name: 'Бісквіт',
    yieldQty: 1000,
    yieldUnit: 'g',
    lines: [
      { kind: 'ingredient', ingredientId: flour, qty: 300 },
      { kind: 'ingredient', ingredientId: butter, qty: 100 },
    ],
  };
}

describe('createRecipe', () => {
  test('stores the recipe with its lines in order', async () => {
    const id = await createRecipe(sponge());

    expect(await getRecipe(id)).toMatchObject({
      id,
      name: 'Бісквіт',
      yieldQty: 1000,
      yieldUnit: 'g',
      archivedAt: null,
      lines: sponge().lines,
    });
  });

  test('stores sub-recipe lines', async () => {
    const spongeId = await createRecipe(sponge());
    const cakeId = await createRecipe({
      name: 'Торт',
      yieldQty: 1200,
      yieldUnit: 'g',
      lines: [
        { kind: 'recipe', recipeId: spongeId, qty: 1000 },
        { kind: 'ingredient', ingredientId: butter, qty: 200 },
      ],
    });

    expect((await getRecipe(cakeId))?.lines[0]).toEqual({
      kind: 'recipe',
      recipeId: spongeId,
      qty: 1000,
    });
  });

  test.each<[string, Partial<RecipeInput>]>([
    ['an empty name', { name: ' ' }],
    ['a yield of 0', { yieldQty: 0 }],
    ['no lines', { lines: [] }],
    ['a line with quantity 0', { lines: [{ kind: 'ingredient', ingredientId: 'x', qty: 0 }] }],
  ])('rejects %s', async (_case, patch) => {
    await expect(createRecipe({ ...sponge(), ...patch })).rejects.toThrow();
  });

  test('rejects a line pointing to an unknown ingredient and saves nothing', async () => {
    await expect(
      createRecipe({ ...sponge(), lines: [{ kind: 'ingredient', ingredientId: 'missing', qty: 1 }] }),
    ).rejects.toThrow();
    expect(await listRecipes({ archived: false })).toEqual([]);
  });
});

describe('updateRecipe', () => {
  test('replaces the lines', async () => {
    const id = await createRecipe(sponge());

    await updateRecipe(id, {
      ...sponge(),
      name: 'Бісквіт шоколадний',
      lines: [{ kind: 'ingredient', ingredientId: butter, qty: 50 }],
    });

    expect(await getRecipe(id)).toMatchObject({
      name: 'Бісквіт шоколадний',
      lines: [{ kind: 'ingredient', ingredientId: butter, qty: 50 }],
    });
  });

  test('refuses a recipe that contains itself', async () => {
    const id = await createRecipe(sponge());

    await expect(
      updateRecipe(id, { ...sponge(), lines: [{ kind: 'recipe', recipeId: id, qty: 100 }] }),
    ).rejects.toBeInstanceOf(RecipeCycleError);
  });

  test('refuses a cycle through another recipe and leaves the data unchanged', async () => {
    const spongeId = await createRecipe(sponge());
    const cakeId = await createRecipe({
      name: 'Торт',
      yieldQty: 1000,
      yieldUnit: 'g',
      lines: [{ kind: 'recipe', recipeId: spongeId, qty: 1000 }],
    });

    await expect(
      updateRecipe(spongeId, { ...sponge(), lines: [{ kind: 'recipe', recipeId: cakeId, qty: 100 }] }),
    ).rejects.toBeInstanceOf(RecipeCycleError);
    expect((await getRecipe(spongeId))?.lines).toEqual(sponge().lines);
  });

  test('rolls back when a new line is invalid', async () => {
    const id = await createRecipe(sponge());

    await expect(
      updateRecipe(id, { ...sponge(), lines: [{ kind: 'ingredient', ingredientId: 'missing', qty: 1 }] }),
    ).rejects.toThrow();
    expect((await getRecipe(id))?.lines).toEqual(sponge().lines);
  });

  test('throws for an unknown id', async () => {
    await expect(updateRecipe('missing', sponge())).rejects.toThrow(/missing/);
  });
});

describe('loadRecipeGraph', () => {
  test('returns every recipe in domain form', async () => {
    const id = await createRecipe(sponge());

    expect((await loadRecipeGraph()).get(id)).toEqual({ id, yieldQty: 1000, lines: sponge().lines });
  });
});

describe('archive and restore', () => {
  test('moves a recipe between the active and archived lists', async () => {
    const id = await createRecipe(sponge());

    await archiveRecipe(id);
    expect((await listRecipes({ archived: false })).map((r) => r.id)).toEqual([]);
    expect((await listRecipes({ archived: true })).map((r) => r.id)).toEqual([id]);

    await restoreRecipe(id);
    expect((await listRecipes({ archived: false })).map((r) => r.id)).toEqual([id]);
  });
});
