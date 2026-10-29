import type { Id, Recipe } from './types';

/**
 * Scales a recipe to `targetQty` and flattens sub-recipes into ingredients:
 * `line.qty × (target / recipe.yieldQty)` (PLAN.md §6). Quantities are not rounded.
 *
 * @returns ingredient id → quantity in base units
 */
export function expandRecipe(
  recipeId: Id,
  targetQty: number,
  recipes: ReadonlyMap<Id, Recipe>,
): Map<Id, number> {
  const totals = new Map<Id, number>();
  addScaled(recipeId, targetQty, recipes, totals, []);
  return totals;
}

function addScaled(
  recipeId: Id,
  targetQty: number,
  recipes: ReadonlyMap<Id, Recipe>,
  totals: Map<Id, number>,
  path: Id[],
): void {
  if (path.includes(recipeId)) {
    throw new Error(`Recipe cycle: ${[...path, recipeId].join(' → ')}`);
  }
  const recipe = recipes.get(recipeId);
  if (!recipe) {
    throw new Error(`Unknown recipe: ${recipeId}`);
  }
  if (!(recipe.yieldQty > 0)) {
    throw new Error(`Recipe ${recipeId} has no positive yield`);
  }

  const factor = targetQty / recipe.yieldQty;
  for (const line of recipe.lines) {
    if (line.kind === 'ingredient') {
      totals.set(line.ingredientId, (totals.get(line.ingredientId) ?? 0) + line.qty * factor);
    } else {
      addScaled(line.recipeId, line.qty * factor, recipes, totals, [...path, recipeId]);
    }
  }
}
