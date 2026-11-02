import { roundMinor } from './money';
import type { DecorUse, Id, IngredientPrice } from './types';

/** Price of one base unit (g, ml, pcs) in minor units, unrounded. */
export function pricePerUnit(price: IngredientPrice): number {
  if (!(price.packageSize > 0)) {
    throw new Error('Ingredient package size must be positive');
  }
  return price.packagePrice / price.packageSize;
}

/** Σ qty × price per unit, unrounded. */
export function ingredientsCost(
  quantities: ReadonlyMap<Id, number>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): number {
  let total = 0;
  for (const [ingredientId, qty] of quantities) {
    const price = prices.get(ingredientId);
    if (!price) {
      throw new Error(`No price for ingredient: ${ingredientId}`);
    }
    total += qty * pricePerUnit(price);
  }
  return total;
}

export interface DirectCostInput {
  /** One map per order line: ingredient id → quantity (the order's editable copy). */
  lines: readonly ReadonlyMap<Id, number>[];
  prices: ReadonlyMap<Id, IngredientPrice>;
  decor: readonly DecorUse[];
  packagingCost: number;
  /** Box lines: unitCost × qty each. Optional so existing callers keep working. */
  boxes?: readonly DecorUse[];
}

/** Ingredients + decor + boxes + packaging, rounded once to minor units (PLAN.md §6). */
export function orderDirectCost(input: DirectCostInput): number {
  let total = input.packagingCost;
  for (const line of input.lines) {
    total += ingredientsCost(line, input.prices);
  }
  for (const item of input.decor) {
    total += item.unitCost * item.qty;
  }
  for (const box of input.boxes ?? []) {
    total += box.unitCost * box.qty;
  }
  return roundMinor(total);
}
