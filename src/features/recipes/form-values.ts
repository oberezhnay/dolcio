import { z } from 'zod';

import { recipeCost } from '@/domain/recipe-graph';
import type { Id, IngredientPrice, Recipe, RecipeLine } from '@/domain/types';
import { toBaseQuantity, toDisplayQuantity } from '@/domain/units';
import type { Language } from '@/i18n/language';
import { formatDecimalInput, parseDecimal } from '@/i18n/number-input';
import type { RecipeInput, RecipeWithLines } from '@/services/recipe-service';

export type YieldUnit = 'g' | 'kg' | 'pcs';
export const YIELD_UNITS: readonly YieldUnit[] = ['g', 'kg', 'pcs'];

export interface RecipeLineFormValue {
  kind: 'ingredient' | 'recipe';
  /** ingredient id or sub-recipe id */
  refId: string;
  qty: string;
}

/** The form works with strings as typed; see toRecipeInput for the conversion. */
export interface RecipeFormValues {
  name: string;
  yieldAmount: string;
  yieldUnit: YieldUnit;
  lines: RecipeLineFormValue[];
}

function positive(text: string): boolean {
  const value = parseDecimal(text);
  return value !== null && value > 0;
}

// Messages are i18n keys, translated where they are shown.
export const recipeFormSchema = z.object({
  name: z.string().trim().min(1, 'recipes.errors.name'),
  yieldAmount: z.string().refine(positive, 'recipes.errors.yield'),
  yieldUnit: z.enum(['g', 'kg', 'pcs']),
  lines: z
    .array(
      z.object({
        kind: z.enum(['ingredient', 'recipe']),
        refId: z.string().min(1),
        qty: z.string().refine(positive, 'recipes.errors.qty'),
      }),
    )
    .min(1, 'recipes.errors.lines'),
});

function toLine(line: RecipeLineFormValue, qty: number): RecipeLine {
  return line.kind === 'ingredient'
    ? { kind: 'ingredient', ingredientId: line.refId, qty }
    : { kind: 'recipe', recipeId: line.refId, qty };
}

function toYield(values: RecipeFormValues): { yieldQty: number; yieldUnit: 'g' | 'pcs' } | null {
  const amount = parseDecimal(values.yieldAmount);
  if (amount === null || amount <= 0) return null;
  const { unit, qty } = toBaseQuantity(amount, values.yieldUnit);
  return { yieldQty: qty, yieldUnit: unit === 'pcs' ? 'pcs' : 'g' };
}

/** Validated form values → service input (base units). */
export function toRecipeInput(values: RecipeFormValues): RecipeInput {
  return {
    name: values.name.trim(),
    ...(toYield(values) ?? { yieldQty: 0, yieldUnit: 'g' }),
    lines: values.lines.map((line) => toLine(line, parseDecimal(line.qty) ?? 0)),
  };
}

export function toRecipeFormValues(
  recipe: RecipeWithLines | undefined,
  language: Language,
): RecipeFormValues {
  if (!recipe) {
    return { name: '', yieldAmount: '', yieldUnit: 'g', lines: [] };
  }
  const { amount, packUnit } = toDisplayQuantity(recipe.yieldUnit, recipe.yieldQty);
  return {
    name: recipe.name,
    yieldAmount: formatDecimalInput(amount, language),
    yieldUnit: packUnit === 'kg' ? 'kg' : packUnit === 'pcs' ? 'pcs' : 'g',
    lines: recipe.lines.map((line) => ({
      kind: line.kind,
      refId: line.kind === 'ingredient' ? line.ingredientId : line.recipeId,
      qty: formatDecimalInput(line.qty, language),
    })),
  };
}

const DRAFT_ID = '__draft__';

export interface CostEstimate {
  /** cost of the whole yield, minor units, unrounded */
  total: number;
  /** per 100 g, or per piece */
  per: number;
  per100g: boolean;
}

/**
 * Live cost of the recipe as currently typed in the form. Lines without a valid
 * quantity yet are skipped. Returns null when the yield is missing or the cost
 * cannot be computed (e.g. an ingredient without a price).
 */
export function estimateCost(
  values: RecipeFormValues,
  editedId: Id | null,
  graph: ReadonlyMap<Id, Recipe>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): CostEstimate | null {
  const yieldValue = toYield(values);
  if (!yieldValue) return null;

  const id = editedId ?? DRAFT_ID;
  const lines = values.lines.flatMap((line) => {
    const qty = parseDecimal(line.qty);
    return qty !== null && qty > 0 ? [toLine(line, qty)] : [];
  });
  const draft = new Map(graph);
  draft.set(id, { id, yieldQty: yieldValue.yieldQty, lines });

  try {
    const total = recipeCost(id, draft, prices);
    const per100g = yieldValue.yieldUnit === 'g';
    return { total, per: (total / yieldValue.yieldQty) * (per100g ? 100 : 1), per100g };
  } catch {
    return null;
  }
}
