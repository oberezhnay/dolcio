import { z } from 'zod';

import { decorUnitCost } from '@/domain/decor';
import type { Id, IngredientPrice, Recipe } from '@/domain/types';
import type { Language } from '@/i18n/language';
import {
  formatDecimalInput,
  formatMoneyInput,
  parseDecimal,
  parseMoney,
} from '@/i18n/number-input';
import { toDecorSpec, type DecorInput, type DecorItem } from '@/services/decor-service';

/** The form works with strings as typed; only the fields of the chosen kind matter. */
export interface DecorFormValues {
  name: string;
  kind: 'recipe' | 'manual';
  recipeId: string;
  /** recipe yield units per piece */
  recipeQty: string;
  /** per piece */
  manualCost: string;
}

// Messages are i18n keys, translated where they are shown.
export const decorFormSchema = z
  .object({
    name: z.string().trim().min(1, 'decor.errors.name'),
    kind: z.enum(['recipe', 'manual']),
    recipeId: z.string(),
    recipeQty: z.string(),
    manualCost: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.kind === 'recipe') {
      if (!values.recipeId) {
        ctx.addIssue({ code: 'custom', path: ['recipeId'], message: 'decor.errors.recipe' });
      }
      const qty = parseDecimal(values.recipeQty);
      if (qty === null || qty <= 0) {
        ctx.addIssue({ code: 'custom', path: ['recipeQty'], message: 'decor.errors.recipeQty' });
      }
    } else {
      const cost = parseMoney(values.manualCost);
      if (cost === null || cost < 0) {
        ctx.addIssue({ code: 'custom', path: ['manualCost'], message: 'decor.errors.manualCost' });
      }
    }
  });

/** Validated form values → service input. */
export function toDecorInput(values: DecorFormValues): DecorInput {
  const name = values.name.trim();
  return values.kind === 'recipe'
    ? { name, kind: 'recipe', recipeId: values.recipeId, recipeQty: parseDecimal(values.recipeQty) ?? 0 }
    : { name, kind: 'manual', manualCost: parseMoney(values.manualCost) ?? 0 };
}

export function toDecorFormValues(item: DecorItem | undefined, language: Language): DecorFormValues {
  const empty: DecorFormValues = { name: '', kind: 'recipe', recipeId: '', recipeQty: '', manualCost: '' };
  if (!item) return empty;
  const spec = toDecorSpec(item);
  return spec.kind === 'recipe'
    ? {
        ...empty,
        name: item.name,
        recipeId: spec.recipeId,
        recipeQty: formatDecimalInput(spec.recipeQty, language),
      }
    : { ...empty, name: item.name, kind: 'manual', manualCost: formatMoneyInput(spec.manualCost, language) };
}

/** Live cost of one piece for the form as typed; null when not computable yet. */
export function estimateDecor(
  values: DecorFormValues,
  graph: ReadonlyMap<Id, Recipe>,
  prices: ReadonlyMap<Id, IngredientPrice>,
): number | null {
  if (!decorFormSchema.safeParse({ ...values, name: values.name || '-' }).success) {
    return null;
  }
  try {
    const input = toDecorInput(values);
    return decorUnitCost(input, graph, prices);
  } catch {
    return null;
  }
}
