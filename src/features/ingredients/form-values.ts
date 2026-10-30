import { z } from 'zod';

import { toBaseQuantity, toDisplayQuantity, type PackUnit } from '@/domain/units';
import type { Language } from '@/i18n/language';
import { formatDecimalInput, formatMoneyInput, parseDecimal, parseMoney } from '@/i18n/number-input';
import type { Ingredient, IngredientInput } from '@/services/ingredient-service';

/** The form works with strings as typed; see toIngredientInput for the conversion. */
export interface IngredientFormValues {
  name: string;
  packUnit: PackUnit;
  packageAmount: string;
  price: string;
}

export const PACK_UNITS: readonly PackUnit[] = ['g', 'kg', 'ml', 'l', 'pcs'];

// Messages are i18n keys, translated where they are shown.
export const ingredientFormSchema = z.object({
  name: z.string().trim().min(1, 'ingredients.errors.name'),
  packUnit: z.enum(['g', 'kg', 'ml', 'l', 'pcs']),
  packageAmount: z.string().refine((text) => {
    const value = parseDecimal(text);
    return value !== null && value > 0;
  }, 'ingredients.errors.amount'),
  price: z.string().refine((text) => {
    const value = parseMoney(text);
    return value !== null && value >= 0;
  }, 'ingredients.errors.price'),
});

/** Validated form values → service input (base units, minor units). */
export function toIngredientInput(values: IngredientFormValues): IngredientInput {
  const { unit, qty } = toBaseQuantity(parseDecimal(values.packageAmount) ?? 0, values.packUnit);
  return {
    name: values.name.trim(),
    unit,
    packageSize: qty,
    packagePrice: parseMoney(values.price) ?? 0,
  };
}

export function toFormValues(
  ingredient: Ingredient | undefined,
  language: Language,
): IngredientFormValues {
  if (!ingredient) {
    return { name: '', packUnit: 'g', packageAmount: '', price: '' };
  }
  const { amount, packUnit } = toDisplayQuantity(ingredient.unit, ingredient.packageSize);
  return {
    name: ingredient.name,
    packUnit,
    packageAmount: formatDecimalInput(amount, language),
    price: formatMoneyInput(ingredient.packagePrice, language),
  };
}
