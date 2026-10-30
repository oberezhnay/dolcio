import type { IngredientPrice, Recipe } from '@/domain/types';
import type { AssortmentItem } from '@/services/assortment-service';

import {
  assortmentFormSchema,
  estimateItem,
  scalingPreview,
  toAssortmentFormValues,
  toAssortmentInput,
  type AssortmentFormValues,
} from '../form-values';

const yieldUnits: Record<string, 'g' | 'pcs'> = { honey: 'g', cupcakes: 'pcs' };
const schema = assortmentFormSchema((id) => yieldUnits[id]);

const cake: AssortmentFormValues = {
  name: 'Торт «Медовик»',
  recipeId: 'honey',
  saleUnit: 'kg',
  unitWeight: '',
  price: '180',
};

function errors(values: Partial<AssortmentFormValues>) {
  const result = schema.safeParse({ ...cake, ...values });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('assortmentFormSchema', () => {
  test('accepts an item sold by kg without a piece weight', () => {
    expect(errors({})).toEqual([]);
  });

  test('requires a name and a recipe', () => {
    expect(errors({ name: '', recipeId: '' })).toEqual([
      'assortment.errors.name',
      'assortment.errors.recipe',
    ]);
  });

  test('requires a piece weight when selling by pieces', () => {
    expect(errors({ saleUnit: 'pcs', unitWeight: '' })).toEqual(['assortment.errors.unitWeight']);
  });

  test('refuses selling by kg a recipe made in pieces', () => {
    expect(errors({ recipeId: 'cupcakes' })).toEqual(['assortment.errors.incompatible']);
  });

  test('requires a price of 0 or more', () => {
    expect(errors({ price: '-5' })).toEqual(['assortment.errors.price']);
  });
});

describe('toAssortmentInput', () => {
  test('converts the price to minor units and drops the weight when sold by kg', () => {
    expect(toAssortmentInput({ ...cake, unitWeight: '50' })).toEqual({
      name: 'Торт «Медовик»',
      recipeId: 'honey',
      saleUnit: 'kg',
      unitWeight: null,
      defaultPrice: 18000,
    });
  });

  test('keeps the piece weight when sold by pieces', () => {
    expect(
      toAssortmentInput({ ...cake, saleUnit: 'pcs', unitWeight: '80', price: '12,50' }),
    ).toMatchObject({ saleUnit: 'pcs', unitWeight: 80, defaultPrice: 1250 });
  });
});

describe('toAssortmentFormValues', () => {
  const item: AssortmentItem = {
    id: 'a',
    name: 'Капкейки',
    recipeId: 'cupcakes',
    saleUnit: 'pcs',
    unitWeight: 82.5,
    defaultPrice: 1250,
    createdAt: new Date(),
    archivedAt: null,
  };

  test('shows a saved item for editing', () => {
    expect(toAssortmentFormValues(item, 'uk')).toEqual({
      name: 'Капкейки',
      recipeId: 'cupcakes',
      saleUnit: 'pcs',
      unitWeight: '82,5',
      price: '12,50',
    });
  });

  test('starts a new item empty, sold by kg', () => {
    expect(toAssortmentFormValues(undefined, 'uk')).toEqual({
      name: '',
      recipeId: '',
      saleUnit: 'kg',
      unitWeight: '',
      price: '',
    });
  });
});

const prices = new Map<string, IngredientPrice>([
  ['flour', { packageSize: 1000, packagePrice: 500 }], // 0.5 / g
  ['honey-i', { packageSize: 1000, packagePrice: 3000 }], // 3 / g
]);
const graph = new Map<string, Recipe>([
  [
    'honey',
    {
      id: 'honey',
      yieldQty: 1000,
      lines: [
        { kind: 'ingredient', ingredientId: 'flour', qty: 400 },
        { kind: 'ingredient', ingredientId: 'honey-i', qty: 100 },
      ],
    },
  ],
]);

describe('estimateItem', () => {
  test('cost, profit and margin per kg', () => {
    // cost per kg: 400 × 0.5 + 100 × 3 = 500; price 18000
    expect(estimateItem(cake, 'g', graph, prices)).toEqual({
      cost: 500,
      profit: 17500,
      marginPercent: 97,
    });
  });

  test('has no profit without a valid price', () => {
    expect(estimateItem({ ...cake, price: '' }, 'g', graph, prices)).toEqual({
      cost: 500,
      profit: null,
      marginPercent: null,
    });
  });

  test('is null while the piece weight is missing', () => {
    expect(estimateItem({ ...cake, saleUnit: 'pcs', unitWeight: '' }, 'g', graph, prices)).toBeNull();
  });
});

describe('scalingPreview', () => {
  test('scales the recipe to 2,5 kg and costs each ingredient', () => {
    expect(scalingPreview(cake, 'g', '2,5', graph, prices)).toEqual({
      lines: [
        { ingredientId: 'flour', qty: 1000, cost: 500 },
        { ingredientId: 'honey-i', qty: 250, cost: 750 },
      ],
      total: 1250,
    });
  });

  test('scales pieces through the piece weight', () => {
    const pops = { ...cake, saleUnit: 'pcs' as const, unitWeight: '50' };

    // 10 × 50 g = 500 g → half the recipe
    expect(scalingPreview(pops, 'g', '10', graph, prices)?.total).toBe(250);
  });

  test('is null for an amount that is not a positive number', () => {
    expect(scalingPreview(cake, 'g', '', graph, prices)).toBeNull();
  });
});
