import { expandRecipe } from '../scaling';
import type { Recipe } from '../types';

function byId(...recipes: Recipe[]) {
  return new Map(recipes.map((r) => [r.id, r]));
}

const sponge: Recipe = {
  id: 'sponge',
  yieldQty: 1000,
  lines: [
    { kind: 'ingredient', ingredientId: 'flour', qty: 300 },
    { kind: 'ingredient', ingredientId: 'eggs', qty: 6 },
  ],
};

const cream: Recipe = {
  id: 'cream',
  yieldQty: 500,
  lines: [
    { kind: 'ingredient', ingredientId: 'butter', qty: 250 },
    { kind: 'ingredient', ingredientId: 'sugar', qty: 250 },
  ],
};

describe('expandRecipe', () => {
  test('returns base quantities when target equals yield', () => {
    const result = expandRecipe('sponge', 1000, byId(sponge));

    expect(result).toEqual(new Map([['flour', 300], ['eggs', 6]]));
  });

  test('scales linearly to the target', () => {
    const result = expandRecipe('sponge', 2500, byId(sponge));

    expect(result).toEqual(new Map([['flour', 750], ['eggs', 15]]));
  });

  test('expands sub-recipes into ingredients', () => {
    const cake: Recipe = {
      id: 'cake',
      yieldQty: 1500,
      lines: [
        { kind: 'recipe', recipeId: 'sponge', qty: 1000 },
        { kind: 'recipe', recipeId: 'cream', qty: 500 },
      ],
    };

    const result = expandRecipe('cake', 3000, byId(cake, sponge, cream));

    expect(result).toEqual(
      new Map([['flour', 600], ['eggs', 12], ['butter', 500], ['sugar', 500]]),
    );
  });

  test('sums the same ingredient coming from several places', () => {
    const cake: Recipe = {
      id: 'cake',
      yieldQty: 1000,
      lines: [
        { kind: 'recipe', recipeId: 'cream', qty: 500 },
        { kind: 'ingredient', ingredientId: 'sugar', qty: 50 },
      ],
    };

    const result = expandRecipe('cake', 1000, byId(cake, cream));

    expect(result.get('sugar')).toBe(300);
  });

  test('does not round fractional quantities', () => {
    const result = expandRecipe('sponge', 450, byId(sponge));

    expect(result.get('eggs')).toBeCloseTo(2.7);
  });

  test('throws for an unknown recipe', () => {
    expect(() => expandRecipe('missing', 1000, byId(sponge))).toThrow(/missing/);
  });

  test('throws when the yield is not positive', () => {
    const broken: Recipe = { ...sponge, yieldQty: 0 };

    expect(() => expandRecipe('sponge', 1000, byId(broken))).toThrow(/yield/);
  });

  test('throws on a recipe cycle instead of recursing forever', () => {
    const a: Recipe = { id: 'a', yieldQty: 100, lines: [{ kind: 'recipe', recipeId: 'b', qty: 100 }] };
    const b: Recipe = { id: 'b', yieldQty: 100, lines: [{ kind: 'recipe', recipeId: 'a', qty: 100 }] };

    expect(() => expandRecipe('a', 100, byId(a, b))).toThrow(/cycle/);
  });

  test('allows the same sub-recipe used twice (not a cycle)', () => {
    const cake: Recipe = {
      id: 'cake',
      yieldQty: 1000,
      lines: [
        { kind: 'recipe', recipeId: 'cream', qty: 500 },
        { kind: 'recipe', recipeId: 'cream', qty: 500 },
      ],
    };

    expect(expandRecipe('cake', 1000, byId(cake, cream)).get('butter')).toBe(500);
  });
});
