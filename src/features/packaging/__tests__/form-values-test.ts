import type { PackagingItem } from '@/services/packaging-service';

import {
  packagingFormSchema,
  toPackagingFormValues,
  toPackagingInput,
  type PackagingFormValues,
} from '../form-values';

const valid: PackagingFormValues = { name: 'Коробка 20x20', unitCost: '12,50', stock: '5' };

function errors(values: PackagingFormValues) {
  const result = packagingFormSchema.safeParse(values);
  return result.success ? [] : result.error.issues.map((issue) => issue.message);
}

describe('packagingFormSchema', () => {
  test('accepts valid values', () => {
    expect(errors(valid)).toEqual([]);
  });

  test('requires a name', () => {
    expect(errors({ ...valid, name: ' ' })).toEqual(['packaging.errors.name']);
  });

  test('price is required', () => {
    expect(errors({ ...valid, unitCost: '' })).toEqual(['packaging.errors.cost']);
  });

  test('a fractional stock is invalid', () => {
    expect(errors({ ...valid, stock: '2,5' })).toEqual(['packaging.errors.stock']);
    expect(errors({ ...valid, stock: '-1' })).toEqual(['packaging.errors.stock']);
  });

  test('an empty stock and 0 are valid', () => {
    expect(errors({ ...valid, stock: '' })).toEqual([]);
    expect(errors({ ...valid, stock: '0' })).toEqual([]);
  });
});

describe('toPackagingInput', () => {
  test('trims the name and converts the price to minor units', () => {
    expect(toPackagingInput({ ...valid, name: '  Коробка  ' })).toEqual({
      name: 'Коробка',
      unitCost: 1250,
      stockQty: 5,
    });
  });

  test('an empty stock becomes null', () => {
    expect(toPackagingInput({ ...valid, stock: '' }).stockQty).toBeNull();
  });

  test('0 stays 0', () => {
    expect(toPackagingInput({ ...valid, stock: '0' }).stockQty).toBe(0);
  });
});

describe('toPackagingFormValues', () => {
  const row: PackagingItem = {
    id: 'p',
    name: 'Коробка',
    unitCost: 1250,
    stockQty: 5,
    createdAt: new Date(),
    archivedAt: null,
  };

  test('shows a saved item', () => {
    expect(toPackagingFormValues(row, 'uk')).toEqual({ name: 'Коробка', unitCost: '12,50', stock: '5' });
  });

  test('an untracked stock is empty', () => {
    expect(toPackagingFormValues({ ...row, stockQty: null }, 'uk').stock).toBe('');
  });

  test('a new item is empty', () => {
    expect(toPackagingFormValues(undefined, 'uk')).toEqual({ name: '', unitCost: '', stock: '' });
  });
});
