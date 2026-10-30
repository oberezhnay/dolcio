import { z } from 'zod';

import type { Language } from '@/i18n/language';
import {
  formatDecimalInput,
  formatMoneyInput,
  parseDecimal,
  parseMoney,
} from '@/i18n/number-input';
import type {
  Distribution,
  OverheadMonthData,
  OverheadMonthInput,
} from '@/services/overhead-service';

/** The form works with strings as typed; see toOverheadInput for the conversion. */
export interface OverheadFormValues {
  distribution: Distribution;
  /** "12,5" */
  percent: string;
  /** per order */
  fixedAmount: string;
  lines: { name: string; amount: string }[];
}

function nonNegativeMoney(text: string): boolean {
  const value = parseMoney(text);
  return value !== null && value >= 0;
}

// Messages are i18n keys, translated where they are shown.
export const overheadFormSchema = z
  .object({
    distribution: z.enum(['by_weight', 'by_price', 'percent', 'fixed_per_order']),
    percent: z.string(),
    fixedAmount: z.string(),
    lines: z.array(
      z.object({
        name: z.string().trim().min(1, 'overhead.errors.name'),
        amount: z.string().refine(nonNegativeMoney, 'overhead.errors.amount'),
      }),
    ),
  })
  .superRefine((values, ctx) => {
    if (values.distribution === 'percent') {
      const percent = parseDecimal(values.percent);
      if (percent === null || percent < 0) {
        ctx.addIssue({ code: 'custom', path: ['percent'], message: 'overhead.errors.percent' });
      }
    }
    if (values.distribution === 'fixed_per_order' && !nonNegativeMoney(values.fixedAmount)) {
      ctx.addIssue({ code: 'custom', path: ['fixedAmount'], message: 'overhead.errors.fixed' });
    }
  });

/** Validated form values → service input (minor units, basis points). */
export function toOverheadInput(values: OverheadFormValues): OverheadMonthInput {
  const percent = parseDecimal(values.percent);
  return {
    distribution: values.distribution,
    percentBp: percent === null ? null : Math.round(percent * 100),
    fixedAmount: parseMoney(values.fixedAmount),
    lines: values.lines.map((line) => ({ name: line.name.trim(), amount: parseMoney(line.amount) ?? 0 })),
  };
}

export function toOverheadFormValues(data: OverheadMonthData, language: Language): OverheadFormValues {
  return {
    distribution: data.distribution,
    percent: data.percentBp === null ? '' : formatDecimalInput(data.percentBp / 100, language),
    fixedAmount: data.fixedAmount === null ? '' : formatMoneyInput(data.fixedAmount, language),
    lines: data.lines.map((line) => ({ name: line.name, amount: formatMoneyInput(line.amount, language) })),
  };
}

/** Sum of the amounts typed so far, in minor units; invalid ones are skipped. */
export function formTotal(values: OverheadFormValues): number {
  return values.lines.reduce((sum, line) => {
    const amount = parseMoney(line.amount);
    return amount !== null && amount >= 0 ? sum + amount : sum;
  }, 0);
}
