import type { IngredientPrice, Recipe } from '@/domain/types';
import type { DecorItem } from '@/services/decor-service';

import {
  decorFormSchema,
  estimateDecor,
  toDecorFormValues,
  toDecorInput,
  type DecorFormValues,
} from '../form-values';

const homemade: DecorFormValues = {
  name: 'Безе',
  kind: 'recipe',
  recipeId: 'meringue',
  recipeQty: '1',
  manualCost: '',
};
const bought: DecorFormValues = {
  name: 'Топер',
  kind: 'manual',
  recipeId: '',
  recipeQty: '',
  manualCost: '25',
};

function errors(values: DecorFormValues) {
  const result = decorFormSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('decorFormSchema', () => {
  test('accepts valid homemade and bought decor', () => {
    expect(errors(homemade)).toEqual([]);
    expect(errors(bought)).toEqual([]);
  });

  test('homemade decor needs a recipe and an amount', () => {
    expect(errors({ ...homemade, recipeId: '', recipeQty: '0' })).toEqual([
      'decor.errors.recipe',
      'decor.errors.recipeQty',
    ]);
  });

  test('bought decor needs a cost of 0 or more', () => {
    expect(errors({ ...bought, manualCost: '' })).toEqual(['decor.errors.manualCost']);
  });

  test('ignores the fields of the other kind', () => {
    expect(errors({ ...bought, recipeQty: 'abc' })).toEqual([]);
  });

  test('requires a name', () => {
    expect(errors({ ...bought, name: ' ' })).toEqual(['decor.errors.name']);
  });
});

describe('toDecorInput', () => {
  test('homemade', () => {
    expect(toDecorInput({ ...homemade, recipeQty: '0,5' })).toEqual({
      name: 'Безе',
      kind: 'recipe',
      recipeId: 'meringue',
      recipeQty: 0.5,
    });
  });

  test('bought, in minor units', () => {
    expect(toDecorInput(bought)).toEqual({ name: 'Топер', kind: 'manual', manualCost: 2500 });
  });
});

describe('toDecorFormValues', () => {
  test('shows a saved bought item', () => {
    const row: DecorItem = {
      id: 'd',
      name: 'Топер',
      kind: 'manual',
      recipeId: null,
      recipeQty: null,
      manualCost: 2500,
      createdAt: new Date(),
      archivedAt: null,
    };

    expect(toDecorFormValues(row, 'uk')).toEqual({ ...bought, manualCost: '25,00' });
  });

  test('starts new decor as homemade and empty', () => {
    expect(toDecorFormValues(undefined, 'uk')).toEqual({
      name: '',
      kind: 'recipe',
      recipeId: '',
      recipeQty: '',
      manualCost: '',
    });
  });
});

describe('estimateDecor', () => {
  const prices = new Map<string, IngredientPrice>([['sugar', { packageSize: 1000, packagePrice: 800 }]]);
  const graph = new Map<string, Recipe>([
    ['meringue', { id: 'meringue', yieldQty: 20, lines: [{ kind: 'ingredient', ingredientId: 'sugar', qty: 500 }] }],
  ]);

  test('cost of one homemade piece', () => {
    // 500 g × 0.8 = 400 for 20 pcs
    expect(estimateDecor(homemade, graph, prices)).toBeCloseTo(20);
  });

  test('cost of one bought piece', () => {
    expect(estimateDecor(bought, graph, prices)).toBe(2500);
  });

  test('null while incomplete', () => {
    expect(estimateDecor({ ...homemade, recipeQty: '' }, graph, prices)).toBeNull();
  });
});
