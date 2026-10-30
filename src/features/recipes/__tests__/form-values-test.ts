import type { IngredientPrice, Recipe } from '@/domain/types';
import type { RecipeWithLines } from '@/services/recipe-service';

import {
  estimateCost,
  recipeFormSchema,
  toRecipeFormValues,
  toRecipeInput,
  type RecipeFormValues,
} from '../form-values';

const valid: RecipeFormValues = {
  name: 'Крем-чіз',
  yieldAmount: '500',
  yieldUnit: 'g',
  lines: [
    { kind: 'ingredient', refId: 'cheese', qty: '300' },
    { kind: 'recipe', refId: 'sponge', qty: '1000' },
  ],
};

function errors(values: Partial<RecipeFormValues>) {
  const result = recipeFormSchema.safeParse({ ...valid, ...values });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('recipeFormSchema', () => {
  test('accepts valid values', () => {
    expect(errors({})).toEqual([]);
  });

  test('requires a name and a positive yield', () => {
    expect(errors({ name: ' ', yieldAmount: '0' })).toEqual([
      'recipes.errors.name',
      'recipes.errors.yield',
    ]);
  });

  test('requires at least one line', () => {
    expect(errors({ lines: [] })).toEqual(['recipes.errors.lines']);
  });

  test('requires a positive quantity on every line', () => {
    expect(errors({ lines: [{ kind: 'ingredient', refId: 'cheese', qty: '' }] })).toEqual([
      'recipes.errors.qty',
    ]);
  });
});

describe('toRecipeInput', () => {
  test('converts yield to base units and lines to service lines', () => {
    expect(toRecipeInput({ ...valid, yieldAmount: '1,5', yieldUnit: 'kg' })).toEqual({
      name: 'Крем-чіз',
      yieldQty: 1500,
      yieldUnit: 'g',
      lines: [
        { kind: 'ingredient', ingredientId: 'cheese', qty: 300 },
        { kind: 'recipe', recipeId: 'sponge', qty: 1000 },
      ],
    });
  });

  test('keeps pieces', () => {
    expect(toRecipeInput({ ...valid, yieldAmount: '12', yieldUnit: 'pcs' })).toMatchObject({
      yieldQty: 12,
      yieldUnit: 'pcs',
    });
  });
});

describe('toRecipeFormValues', () => {
  const saved: RecipeWithLines = {
    id: 'cake',
    name: 'Торт',
    yieldQty: 1500,
    yieldUnit: 'g',
    createdAt: new Date(),
    archivedAt: null,
    lines: [{ kind: 'ingredient', ingredientId: 'butter', qty: 12.5 }],
  };

  test('shows a saved recipe for editing', () => {
    expect(toRecipeFormValues(saved, 'uk')).toEqual({
      name: 'Торт',
      yieldAmount: '1,5',
      yieldUnit: 'kg',
      lines: [{ kind: 'ingredient', refId: 'butter', qty: '12,5' }],
    });
  });

  test('starts a new recipe empty, in grams', () => {
    expect(toRecipeFormValues(undefined, 'uk')).toEqual({
      name: '',
      yieldAmount: '',
      yieldUnit: 'g',
      lines: [],
    });
  });
});

describe('estimateCost', () => {
  const prices = new Map<string, IngredientPrice>([
    ['cheese', { packageSize: 1000, packagePrice: 5000 }], // 5 / g
    ['flour', { packageSize: 1000, packagePrice: 450 }], // 0.45 / g
  ]);
  const sponge: Recipe = {
    id: 'sponge',
    yieldQty: 1000,
    lines: [{ kind: 'ingredient', ingredientId: 'flour', qty: 1000 }],
  };
  const graph = new Map([[sponge.id, sponge]]);

  test('costs the unsaved form, including sub-recipes', () => {
    // cheese 300 × 5 = 1500; sponge 1000 g = 450
    expect(estimateCost(valid, null, graph, prices)).toEqual({ total: 1950, per: 390, per100g: true });
  });

  test('gives the cost per piece for a recipe made in pieces', () => {
    const cupcakes = { ...valid, yieldAmount: '10', yieldUnit: 'pcs' as const };

    expect(estimateCost(cupcakes, null, graph, prices)).toMatchObject({ per: 195, per100g: false });
  });

  test('skips lines whose quantity is not typed yet', () => {
    const partial = { ...valid, lines: [{ kind: 'ingredient' as const, refId: 'cheese', qty: '' }] };

    expect(estimateCost(partial, null, graph, prices)?.total).toBe(0);
  });

  test('uses the form, not the saved version, of the recipe being edited', () => {
    const saved: Recipe = { id: 'cream', yieldQty: 500, lines: [] };

    expect(estimateCost(valid, 'cream', new Map([...graph, ['cream', saved]]), prices)?.total).toBe(1950);
  });

  test('is null without a valid yield', () => {
    expect(estimateCost({ ...valid, yieldAmount: '' }, null, graph, prices)).toBeNull();
  });
});
