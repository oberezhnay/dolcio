import { z } from 'zod';

import {
  costPerSaleUnit,
  isCompatible,
  recipeTargetQty,
  type SaleSpec,
  type SaleUnit,
  type YieldUnit,
} from '@/domain/assortment';
import { pricePerUnit } from '@/domain/cost';
import { expandRecipe } from '@/domain/scaling';
import type { Id, IngredientPrice, Recipe } from '@/domain/types';
import type { Language } from '@/i18n/language';
import {
  formatDecimalInput,
  formatMoneyInput,
  parseDecimal,
  parseMoney,
} from '@/i18n/number-input';
import type { AssortmentItem, AssortmentItemInput } from '@/services/assortment-service';

/** The form works with strings as typed; see toAssortmentInput for the conversion. */
export interface AssortmentFormValues {
  name: string;
  recipeId: string;
  saleUnit: SaleUnit;
  /** grams per piece, only used when sold by pieces */
  unitWeight: string;
  /** per kg or per piece */
  price: string;
}

function positive(text: string): boolean {
  const value = parseDecimal(text);
  return value !== null && value > 0;
}

/**
 * Messages are i18n keys, translated where they are shown. Compatibility needs the
 * recipe's yield unit, so the schema is built with a lookup.
 */
export function assortmentFormSchema(yieldUnitOf: (recipeId: Id) => YieldUnit | undefined) {
  return z
    .object({
      name: z.string().trim().min(1, 'assortment.errors.name'),
      recipeId: z.string().min(1, 'assortment.errors.recipe'),
      saleUnit: z.enum(['kg', 'pcs']),
      unitWeight: z.string(),
      price: z.string().refine((text) => {
        const value = parseMoney(text);
        return value !== null && value >= 0;
      }, 'assortment.errors.price'),
    })
    .superRefine((values, ctx) => {
      if (values.saleUnit === 'pcs' && !positive(values.unitWeight)) {
        ctx.addIssue({ code: 'custom', path: ['unitWeight'], message: 'assortment.errors.unitWeight' });
      }
      const yieldUnit = yieldUnitOf(values.recipeId);
      if (yieldUnit && !isCompatible(values.saleUnit, yieldUnit)) {
        ctx.addIssue({ code: 'custom', path: ['saleUnit'], message: 'assortment.errors.incompatible' });
      }
    });
}

function toSpec(values: AssortmentFormValues): SaleSpec {
  return {
    saleUnit: values.saleUnit,
    unitWeight: values.saleUnit === 'pcs' ? parseDecimal(values.unitWeight) : null,
  };
}

/** Validated form values → service input (minor units). */
export function toAssortmentInput(values: AssortmentFormValues): AssortmentItemInput {
  return {
    name: values.name.trim(),
    recipeId: values.recipeId,
    ...toSpec(values),
    defaultPrice: parseMoney(values.price) ?? 0,
  };
}

export function toAssortmentFormValues(
  item: AssortmentItem | undefined,
  language: Language,
): AssortmentFormValues {
  if (!item) {
    return { name: '', recipeId: '', saleUnit: 'kg', unitWeight: '', price: '' };
  }
  return {
    name: item.name,
    recipeId: item.recipeId,
    saleUnit: item.saleUnit,
    unitWeight: item.unitWeight === null ? '' : formatDecimalInput(item.unitWeight, language),
    price: formatMoneyInput(item.defaultPrice, language),
  };
}

export interface ItemEstimate {
  /** direct cost of 1 kg or 1 piece, minor units, unrounded */
  cost: number;
  /** price − cost; null without a valid price */
  profit: number | null;
  /** profit as a share of the price, whole percent */
  marginPercent: number | null;
}

/** Live cost and profit per sale unit for the form as typed; null when not computable yet. */
export function estimateItem(
  values: AssortmentFormValues,
  yieldUnit: YieldUnit,
  graph: ReadonlyMap<Id, Recipe>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): ItemEstimate | null {
  let cost: number;
  try {
    cost = costPerSaleUnit(toSpec(values), { id: values.recipeId, yieldUnit }, graph, prices);
  } catch {
    return null;
  }
  const price = parseMoney(values.price);
  if (price === null || price < 0) {
    return { cost, profit: null, marginPercent: null };
  }
  const profit = price - cost;
  return { cost, profit, marginPercent: price > 0 ? Math.round((profit / price) * 100) : null };
}

export interface ScalingPreview {
  lines: { ingredientId: Id; qty: number; cost: number }[];
  /** minor units, unrounded */
  total: number;
}

/** The recipe scaled to `amount` kg or pieces, ingredient by ingredient. */
export function scalingPreview(
  values: AssortmentFormValues,
  yieldUnit: YieldUnit,
  amount: string,
  graph: ReadonlyMap<Id, Recipe>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): ScalingPreview | null {
  const parsed = parseDecimal(amount);
  if (parsed === null || parsed <= 0) return null;
  try {
    const target = recipeTargetQty(toSpec(values), yieldUnit, parsed);
    const lines = [...expandRecipe(values.recipeId, target, graph)].map(([ingredientId, qty]) => {
      const price = prices.get(ingredientId);
      return { ingredientId, qty, cost: price ? qty * pricePerUnit(price) : 0 };
    });
    return { lines, total: lines.reduce((sum, line) => sum + line.cost, 0) };
  } catch {
    return null;
  }
}
