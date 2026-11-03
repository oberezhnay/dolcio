import type { Ingredient } from '@/services/ingredient-service';

import {
  ingredientFormSchema,
  toFormValues,
  toIngredientInput,
  type IngredientFormValues,
} from '../form-values';

const valid: IngredientFormValues = {
  name: 'Борошно',
  packUnit: 'kg',
  packageAmount: '1',
  price: '4,50',
  stock: '',
};

function errorFor(values: Partial<IngredientFormValues>) {
  const result = ingredientFormSchema.safeParse({ ...valid, ...values });
  return result.success ? undefined : result.error.issues[0]?.message;
}

describe('ingredientFormSchema', () => {
  test('accepts valid values', () => {
    expect(errorFor({})).toBeUndefined();
  });

  test('requires a name', () => {
    expect(errorFor({ name: '  ' })).toBe('ingredients.errors.name');
  });

  test.each(['', '0', 'abc', '-1'])('rejects package amount %p', (packageAmount) => {
    expect(errorFor({ packageAmount })).toBe('ingredients.errors.amount');
  });

  test.each(['', 'abc', '-1'])('rejects price %p', (price) => {
    expect(errorFor({ price })).toBe('ingredients.errors.price');
  });

  test('allows a price of 0', () => {
    expect(errorFor({ price: '0' })).toBeUndefined();
  });

  test('a negative stock is invalid', () => {
    expect(errorFor({ stock: '-1' })).toBe('ingredients.errors.stock');
    expect(errorFor({ stock: 'abc' })).toBe('ingredients.errors.stock');
  });

  test.each(['', '0', '0,4'])('accepts stock %p', (stock) => {
    expect(errorFor({ stock })).toBeUndefined();
  });
});

describe('toIngredientInput', () => {
  test('converts to base units and minor units', () => {
    expect(toIngredientInput(valid)).toEqual({
      name: 'Борошно',
      unit: 'g',
      packageSize: 1000,
      packagePrice: 450,
      stockQty: null,
    });
  });

  test('an empty stock becomes null', () => {
    expect(toIngredientInput({ ...valid, stock: '' }).stockQty).toBeNull();
  });

  test('stock is converted with the chosen unit', () => {
    expect(toIngredientInput({ ...valid, packUnit: 'kg', stock: '0,4' }).stockQty).toBe(400);
  });

  test('stock 0 is kept as 0', () => {
    expect(toIngredientInput({ ...valid, stock: '0' }).stockQty).toBe(0);
  });

  test('keeps pieces as pieces', () => {
    expect(toIngredientInput({ ...valid, packUnit: 'pcs', packageAmount: '10', price: '15' })).toEqual(
      expect.objectContaining({ unit: 'pcs', packageSize: 10, packagePrice: 1500 }),
    );
  });
});

describe('toFormValues', () => {
  const flour: Ingredient = {
    id: 'flour',
    name: 'Борошно',
    unit: 'g',
    packageSize: 1500,
    packagePrice: 675,
    priceUpdatedAt: new Date(),
    stockQty: null,
    createdAt: new Date(),
    archivedAt: null,
  };

  test('shows an existing ingredient in the largest sensible unit', () => {
    expect(toFormValues(flour, 'uk')).toEqual({
      name: 'Борошно',
      packUnit: 'kg',
      packageAmount: '1,5',
      price: '6,75',
      stock: '',
    });
  });

  test('toFormValues shows 400 g of a kg package as 0,4', () => {
    expect(toFormValues({ ...flour, stockQty: 400 }, 'uk').stock).toBe('0,4');
  });

  test('shows a stock of 0 as 0', () => {
    expect(toFormValues({ ...flour, stockQty: 0 }, 'uk').stock).toBe('0');
  });

  test('uses the decimal separator of the language', () => {
    expect(toFormValues(flour, 'en')).toMatchObject({ packageAmount: '1.5', price: '6.75' });
  });

  test('starts a new ingredient empty, in grams', () => {
    expect(toFormValues(undefined, 'uk')).toEqual({
      name: '',
      packUnit: 'g',
      packageAmount: '',
      price: '',
      stock: '',
    });
  });
});
