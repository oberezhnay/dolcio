/** Record ids are strings (UUIDs), so they stay unique after a future sync. */
export type Id = string;

export type RecipeLine =
  | { kind: 'ingredient'; ingredientId: Id; qty: number }
  /** qty = how much of the sub-recipe's yield is used (e.g. 400 g of cream) */
  | { kind: 'recipe'; recipeId: Id; qty: number };

export interface Recipe {
  id: Id;
  /** Weight (g) or portions the recipe yields, in the same unit the order uses. */
  yieldQty: number;
  lines: RecipeLine[];
}

/** Ingredient price as on a receipt: `packagePrice` (minor units) for `packageSize` base units. */
export interface IngredientPrice {
  packageSize: number;
  packagePrice: number;
}

export interface DecorUse {
  /** Cost of one piece, minor units (from the decor recipe or entered by hand). */
  unitCost: number;
  qty: number;
}

export type OrderStatus = 'pending' | 'confirmed' | 'in_progress' | 'done' | 'cancelled';

export type OverheadConfig =
  | { distribution: 'by_weight' | 'by_price'; totalAmount: number }
  /** percent of direct cost, e.g. 12.5 */
  | { distribution: 'percent'; percent: number }
  | { distribution: 'fixed_per_order'; fixedAmount: number };

/** How an order line is measured: by weight, or by pieces with a known weight per piece. */
export type LineMeasure =
  | { kind: 'weight'; grams: number }
  | { kind: 'pieces'; count: number; unitWeight: number };

export interface OverheadOrder {
  id: Id;
  status: OrderStatus;
  /** total order weight in grams, see orderWeight() */
  weight: number;
  price: number;
  directCost: number;
}
