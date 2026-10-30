import { canUseAsSubRecipe, recipeCost, usesRecipe } from '../recipe-graph';
import type { IngredientPrice, Recipe } from '../types';

function byId(...recipes: Recipe[]) {
  return new Map(recipes.map((r) => [r.id, r]));
}

// cake → cream → (nothing); cake → sponge; roll → sponge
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
  lines: [{ kind: 'ingredient', ingredientId: 'butter', qty: 250 }],
};
const cake: Recipe = {
  id: 'cake',
  yieldQty: 1500,
  lines: [
    { kind: 'recipe', recipeId: 'sponge', qty: 1000 },
    { kind: 'recipe', recipeId: 'cream', qty: 500 },
  ],
};
const roll: Recipe = {
  id: 'roll',
  yieldQty: 800,
  lines: [{ kind: 'recipe', recipeId: 'sponge', qty: 800 }],
};
const all = byId(sponge, cream, cake, roll);

describe('usesRecipe', () => {
  test('is true for a direct sub-recipe', () => {
    expect(usesRecipe('cake', 'cream', all)).toBe(true);
  });

  test('is true for a sub-recipe of a sub-recipe', () => {
    const party: Recipe = { id: 'party', yieldQty: 1, lines: [{ kind: 'recipe', recipeId: 'cake', qty: 1500 }] };

    expect(usesRecipe('party', 'sponge', byId(sponge, cream, cake, party))).toBe(true);
  });

  test('is false for unrelated recipes', () => {
    expect(usesRecipe('roll', 'cream', all)).toBe(false);
    expect(usesRecipe('sponge', 'cake', all)).toBe(false);
  });

  test('stops on an existing cycle instead of recursing forever', () => {
    const a: Recipe = { id: 'a', yieldQty: 1, lines: [{ kind: 'recipe', recipeId: 'b', qty: 1 }] };
    const b: Recipe = { id: 'b', yieldQty: 1, lines: [{ kind: 'recipe', recipeId: 'a', qty: 1 }] };

    expect(usesRecipe('a', 'zzz', byId(a, b))).toBe(false);
  });
});

describe('canUseAsSubRecipe', () => {
  test('a recipe cannot contain itself', () => {
    expect(canUseAsSubRecipe('cream', 'cream', all)).toBe(false);
  });

  test('a recipe cannot contain a recipe that already contains it', () => {
    // cake uses cream, so cream may not use cake
    expect(canUseAsSubRecipe('cream', 'cake', all)).toBe(false);
  });

  test('unrelated recipes are allowed', () => {
    expect(canUseAsSubRecipe('roll', 'cream', all)).toBe(true);
  });

  test('a new recipe (no id yet) can use any recipe', () => {
    expect(canUseAsSubRecipe(null, 'cake', all)).toBe(true);
  });
});

describe('recipeCost', () => {
  const prices = new Map<string, IngredientPrice>([
    ['flour', { packageSize: 1000, packagePrice: 450 }], // 0.45 / g
    ['eggs', { packageSize: 10, packagePrice: 1500 }], // 150 / pc
    ['butter', { packageSize: 200, packagePrice: 1300 }], // 6.5 / g
  ]);

  test('is the cost of one full yield, unrounded', () => {
    // 300 × 0.45 + 6 × 150
    expect(recipeCost('sponge', all, prices)).toBeCloseTo(1035);
  });

  test('includes sub-recipes scaled to the quantity used', () => {
    // sponge 1000 g → 1035; cream 500 g → 250 × 6.5 = 1625
    expect(recipeCost('cake', all, prices)).toBeCloseTo(2660);
  });
});
