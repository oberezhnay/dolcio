import { decorUnitCost } from '../decor';
import type { IngredientPrice, Recipe } from '../types';

const prices = new Map<string, IngredientPrice>([
  ['sugar', { packageSize: 1000, packagePrice: 800 }], // 0.8 / g
  ['whites', { packageSize: 10, packagePrice: 1000 }], // 100 / pc
]);
const graph = new Map<string, Recipe>([
  // 20 meringues: 400 g sugar (320) + 6 whites (600) = 920
  [
    'meringue',
    {
      id: 'meringue',
      yieldQty: 20,
      lines: [
        { kind: 'ingredient', ingredientId: 'sugar', qty: 400 },
        { kind: 'ingredient', ingredientId: 'whites', qty: 6 },
      ],
    },
  ],
  // 500 g glaze from 500 g sugar = 400
  ['glaze', { id: 'glaze', yieldQty: 500, lines: [{ kind: 'ingredient', ingredientId: 'sugar', qty: 500 }] }],
]);

describe('decorUnitCost', () => {
  test('a bought item costs what was entered', () => {
    expect(decorUnitCost({ kind: 'manual', manualCost: 2500 }, graph, prices)).toBe(2500);
  });

  test('one piece of a recipe made in pieces', () => {
    expect(decorUnitCost({ kind: 'recipe', recipeId: 'meringue', recipeQty: 1 }, graph, prices)).toBeCloseTo(46);
  });

  test('a portion of a recipe made in grams', () => {
    // 50 g of 500 g glaze
    expect(decorUnitCost({ kind: 'recipe', recipeId: 'glaze', recipeQty: 50 }, graph, prices)).toBeCloseTo(40);
  });

  test('throws for an unknown recipe', () => {
    expect(() => decorUnitCost({ kind: 'recipe', recipeId: 'missing', recipeQty: 1 }, graph, prices)).toThrow();
  });
});
