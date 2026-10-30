import type { OverheadMonthData } from '@/services/overhead-service';

import {
  formTotal,
  overheadFormSchema,
  toOverheadFormValues,
  toOverheadInput,
  type OverheadFormValues,
} from '../form-values';

const values: OverheadFormValues = {
  distribution: 'by_weight',
  percent: '',
  fixedAmount: '',
  lines: [
    { name: 'Електрика', amount: '180' },
    { name: 'Газ', amount: '90,50' },
  ],
};

function errors(patch: Partial<OverheadFormValues>) {
  const result = overheadFormSchema.safeParse({ ...values, ...patch });
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('overheadFormSchema', () => {
  test('accepts valid values; percent and fixed amount are ignored for a weight split', () => {
    expect(errors({ percent: 'abc' })).toEqual([]);
  });

  test('every line needs a name and an amount of 0 or more', () => {
    expect(errors({ lines: [{ name: '', amount: '-1' }] })).toEqual([
      'overhead.errors.name',
      'overhead.errors.amount',
    ]);
  });

  test('a percent split needs a percent', () => {
    expect(errors({ distribution: 'percent', percent: '' })).toEqual(['overhead.errors.percent']);
  });

  test('a fixed split needs an amount', () => {
    expect(errors({ distribution: 'fixed_per_order', fixedAmount: '' })).toEqual(['overhead.errors.fixed']);
  });

  test('a month may have no lines', () => {
    expect(errors({ lines: [] })).toEqual([]);
  });
});

describe('toOverheadInput', () => {
  test('converts amounts to minor units and the percent to basis points', () => {
    expect(
      toOverheadInput({ ...values, distribution: 'percent', percent: '12,5', fixedAmount: '15' }),
    ).toEqual({
      distribution: 'percent',
      percentBp: 1250,
      fixedAmount: 1500,
      lines: [
        { name: 'Електрика', amount: 18000 },
        { name: 'Газ', amount: 9050 },
      ],
    });
  });

  test('empty percent and fixed amount are stored as missing', () => {
    expect(toOverheadInput(values)).toMatchObject({ percentBp: null, fixedAmount: null });
  });
});

describe('toOverheadFormValues', () => {
  test('shows saved data for editing', () => {
    const data: OverheadMonthData = {
      month: '2026-10',
      distribution: 'percent',
      percentBp: 1250,
      fixedAmount: null,
      lines: [{ name: 'Газ', amount: 9050 }],
      closedAt: null,
      saved: true,
      copiedFrom: null,
    };

    expect(toOverheadFormValues(data, 'uk')).toEqual({
      distribution: 'percent',
      percent: '12,5',
      fixedAmount: '',
      lines: [{ name: 'Газ', amount: '90,50' }],
    });
  });
});

describe('formTotal', () => {
  test('sums the amounts typed so far, skipping invalid ones', () => {
    expect(formTotal({ ...values, lines: [...values.lines, { name: 'Інтернет', amount: 'abc' }] })).toBe(27050);
  });
});
