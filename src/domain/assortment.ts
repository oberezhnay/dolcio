import { recipeCost } from './recipe-graph';
import type { Id, IngredientPrice, Recipe } from './types';

export type SaleUnit = 'kg' | 'pcs';
export type YieldUnit = 'g' | 'pcs';

/** How an assortment item is sold (PLAN.md §5, AssortmentItem). */
export interface SaleSpec {
  saleUnit: SaleUnit;
  /** grams per piece; required when sold by pieces */
  unitWeight: number | null;
}

/** The sale unit cannot be expressed in the recipe's yield unit. */
export class IncompatibleUnitsError extends Error {}

/** Selling by kg needs a recipe that yields grams; pieces work with either. */
export function isCompatible(saleUnit: SaleUnit, yieldUnit: YieldUnit): boolean {
  return saleUnit === 'pcs' || yieldUnit === 'g';
}

/**
 * How much of the recipe (in its yield unit) makes `amount` of the item:
 * 2,5 kg → 2500 g; 24 pcs × 30 g → 720 g; 24 pcs of a 12-pcs recipe → 24.
 */
export function recipeTargetQty(spec: SaleSpec, yieldUnit: YieldUnit, amount: number): number {
  if (spec.saleUnit === 'kg') {
    if (yieldUnit !== 'g') {
      throw new IncompatibleUnitsError('A recipe made in pieces cannot be sold by kg');
    }
    return amount * 1000;
  }
  if (yieldUnit === 'pcs') {
    return amount;
  }
  if (!spec.unitWeight) {
    throw new IncompatibleUnitsError('Selling pieces of a gram recipe needs the piece weight');
  }
  return amount * spec.unitWeight;
}

/** Direct cost of 1 kg or 1 piece, minor units, unrounded. */
export function costPerSaleUnit(
  spec: SaleSpec,
  recipe: { id: Id; yieldUnit: YieldUnit },
  graph: ReadonlyMap<Id, Recipe>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): number {
  const node = graph.get(recipe.id);
  if (!node) {
    throw new Error(`Unknown recipe: ${recipe.id}`);
  }
  const perYieldUnit = recipeCost(recipe.id, graph, prices) / node.yieldQty;
  return perYieldUnit * recipeTargetQty(spec, recipe.yieldUnit, 1);
}
