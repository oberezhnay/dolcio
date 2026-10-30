import { ingredientsCost } from './cost';
import { expandRecipe } from './scaling';
import type { Id, IngredientPrice, Recipe } from './types';

/** True when `recipeId` contains `targetId` as a sub-recipe, at any depth. */
export function usesRecipe(recipeId: Id, targetId: Id, recipes: ReadonlyMap<Id, Recipe>): boolean {
  const visited = new Set<Id>();
  const stack = [recipeId];
  while (stack.length > 0) {
    const current = recipes.get(stack.pop()!);
    if (!current || visited.has(current.id)) continue;
    visited.add(current.id);
    for (const line of current.lines) {
      if (line.kind !== 'recipe') continue;
      if (line.recipeId === targetId) return true;
      stack.push(line.recipeId);
    }
  }
  return false;
}

/**
 * Whether the recipe being edited may use `candidateId` as a sub-recipe without
 * creating a cycle. `editedId` is null for a recipe that is not saved yet.
 */
export function canUseAsSubRecipe(
  editedId: Id | null,
  candidateId: Id,
  recipes: ReadonlyMap<Id, Recipe>,
): boolean {
  if (editedId === null) return true;
  return candidateId !== editedId && !usesRecipe(candidateId, editedId, recipes);
}

/** Cost of one full yield of the recipe in minor units, unrounded. */
export function recipeCost(
  recipeId: Id,
  recipes: ReadonlyMap<Id, Recipe>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): number {
  const recipe = recipes.get(recipeId);
  if (!recipe) {
    throw new Error(`Unknown recipe: ${recipeId}`);
  }
  return ingredientsCost(expandRecipe(recipeId, recipe.yieldQty, recipes), prices);
}
