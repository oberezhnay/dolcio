import { ingredientsCost, orderDirectCost, pricePerUnit } from '../cost';
import type { IngredientPrice } from '../types';

const prices = new Map<string, IngredientPrice>([
  ['butter', { packageSize: 200, packagePrice: 1299 }], // 12.99 RON per 200 g
  ['flour', { packageSize: 1000, packagePrice: 450 }],
  ['eggs', { packageSize: 10, packagePrice: 1500 }],
]);

describe('pricePerUnit', () => {
  test('derives an unrounded price per base unit from the package', () => {
    expect(pricePerUnit({ packageSize: 200, packagePrice: 1299 })).toBeCloseTo(6.495);
  });

  test('throws for a package without size', () => {
    expect(() => pricePerUnit({ packageSize: 0, packagePrice: 100 })).toThrow(/package size/);
  });
});

describe('ingredientsCost', () => {
  test('sums quantity × price per unit without rounding', () => {
    const qty = new Map([['butter', 250], ['eggs', 3]]);

    // 250 × 6.495 + 3 × 150 = 1623.75 + 450
    expect(ingredientsCost(qty, prices)).toBeCloseTo(2073.75);
  });

  test('is 0 for an empty list', () => {
    expect(ingredientsCost(new Map(), prices)).toBe(0);
  });

  test('throws for an ingredient without a price', () => {
    expect(() => ingredientsCost(new Map([['vanilla', 1]]), prices)).toThrow(/vanilla/);
  });
});

describe('orderDirectCost', () => {
  test('adds ingredients of all lines, decor and packaging, rounded once', () => {
    const result = orderDirectCost({
      lines: [new Map([['butter', 250]]), new Map([['flour', 333]])],
      prices,
      decor: [
        { unitCost: 500, qty: 2 },
        { unitCost: 1200, qty: 1 },
      ],
      packagingCost: 800,
    });

    // 1623.75 + 149.85 + 1000 + 1200 + 800 = 4773.6
    expect(result).toBe(4774);
  });

  test('includes box lines', () => {
    const result = orderDirectCost({
      lines: [new Map([['butter', 250]]), new Map([['flour', 333]])],
      prices,
      decor: [
        { unitCost: 500, qty: 2 },
        { unitCost: 1200, qty: 1 },
      ],
      packagingCost: 500,
      boxes: [{ unitCost: 1200, qty: 2 }],
    });

    // 1623.75 + 149.85 + 1000 + 1200 + 500 + 2400 = 6873.6
    expect(result).toBe(6874);
  });

  test('boxes may be omitted', () => {
    const result = orderDirectCost({
      lines: [new Map([['butter', 250]]), new Map([['flour', 333]])],
      prices,
      decor: [
        { unitCost: 500, qty: 2 },
        { unitCost: 1200, qty: 1 },
      ],
      packagingCost: 800,
    });

    expect(result).toBe(4774);
  });

  test('rounds only the total, not each line', () => {
    // each line 0.45 → would be 0 + 0 if rounded per line; total 0.9 → 1
    const result = orderDirectCost({
      lines: [new Map([['flour', 1]]), new Map([['flour', 1]])],
      prices,
      decor: [],
      packagingCost: 0,
    });

    expect(result).toBe(1);
  });
});
