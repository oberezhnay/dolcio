import { recipeCost } from './recipe-graph';
import type { Id, IngredientPrice, Recipe } from './types';

/**
 * PLAN.md §2, Decor. Made in-house: `recipeQty` of the recipe (in its yield unit)
 * makes one decor unit. Bought: the cost of one unit, entered by hand.
 */
export type DecorSpec =
  | { kind: 'recipe'; recipeId: Id; recipeQty: number }
  | { kind: 'manual'; manualCost: number };

/** Cost of one decor unit, minor units, unrounded. */
export function decorUnitCost(
  decor: DecorSpec,
  graph: ReadonlyMap<Id, Recipe>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): number {
  if (decor.kind === 'manual') {
    return decor.manualCost;
  }
  const recipe = graph.get(decor.recipeId);
  if (!recipe) {
    throw new Error(`Unknown recipe: ${decor.recipeId}`);
  }
  return (recipeCost(decor.recipeId, graph, prices) / recipe.yieldQty) * decor.recipeQty;
}
