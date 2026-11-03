import { z } from 'zod';

import type { Language } from '@/i18n/language';
import { formatMoneyInput, parseDecimal, parseMoney } from '@/i18n/number-input';
import type { PackagingInput, PackagingItem } from '@/services/packaging-service';

/** The form works with strings as typed. */
export interface PackagingFormValues {
  name: string;
  /** per piece, money */
  unitCost: string;
  /** whole pieces; '' = not tracked */
  stock: string;
}

// Messages are i18n keys, translated where they are shown.
export const packagingFormSchema = z.object({
  name: z.string().trim().min(1, 'packaging.errors.name'),
  unitCost: z.string().refine((text) => {
    const value = parseMoney(text);
    return value !== null && value >= 0;
  }, 'packaging.errors.cost'),
  stock: z.string().refine((text) => {
    if (text.trim() === '') return true;
    const value = parseDecimal(text);
    return value !== null && value >= 0 && Number.isInteger(value);
  }, 'packaging.errors.stock'),
});

/** Validated form values → service input. `stockQty` is always sent: null clears the stock. */
export function toPackagingInput(values: PackagingFormValues): PackagingInput {
  return {
    name: values.name.trim(),
    unitCost: parseMoney(values.unitCost) ?? 0,
    stockQty: values.stock.trim() === '' ? null : (parseDecimal(values.stock) ?? 0),
  };
}

export function toPackagingFormValues(
  item: PackagingItem | undefined,
  language: Language,
): PackagingFormValues {
  if (!item) return { name: '', unitCost: '', stock: '' };
  return {
    name: item.name,
    unitCost: formatMoneyInput(item.unitCost, language),
    stock: item.stockQty === null ? '' : String(item.stockQty),
  };
}
