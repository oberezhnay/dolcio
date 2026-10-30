import {
  costPerSaleUnit,
  IncompatibleUnitsError,
  isCompatible,
  recipeTargetQty,
  type SaleSpec,
} from '../assortment';
import type { IngredientPrice, Recipe } from '../types';

const byKg: SaleSpec = { saleUnit: 'kg', unitWeight: null };
const byPiece = (unitWeight: number): SaleSpec => ({ saleUnit: 'pcs', unitWeight });

describe('isCompatible', () => {
  test('selling by kg needs a recipe that yields grams', () => {
    expect(isCompatible('kg', 'g')).toBe(true);
    expect(isCompatible('kg', 'pcs')).toBe(false);
  });

  test('selling by pieces works with either recipe', () => {
    expect(isCompatible('pcs', 'g')).toBe(true);
    expect(isCompatible('pcs', 'pcs')).toBe(true);
  });
});

describe('recipeTargetQty', () => {
  test('kilograms of a gram recipe', () => {
    expect(recipeTargetQty(byKg, 'g', 2.5)).toBe(2500);
  });

  test('pieces of a gram recipe use the weight of one piece', () => {
    // 24 cake pops of 30 g
    expect(recipeTargetQty(byPiece(30), 'g', 24)).toBe(720);
  });

  test('pieces of a piece recipe are taken as they are', () => {
    expect(recipeTargetQty(byPiece(80), 'pcs', 24)).toBe(24);
  });

  test('kilograms of a piece recipe cannot be converted', () => {
    expect(() => recipeTargetQty(byKg, 'pcs', 1)).toThrow(IncompatibleUnitsError);
  });

  test('pieces without a piece weight cannot be converted to grams', () => {
    expect(() => recipeTargetQty({ saleUnit: 'pcs', unitWeight: null }, 'g', 1)).toThrow(
      IncompatibleUnitsError,
    );
  });
});

describe('costPerSaleUnit', () => {
  const prices = new Map<string, IngredientPrice>([['flour', { packageSize: 1000, packagePrice: 500 }]]);
  const graph = new Map<string, Recipe>([
    // 1000 g of flour → 500 minor units for 1000 g
    ['honey', { id: 'honey', yieldQty: 1000, lines: [{ kind: 'ingredient', ingredientId: 'flour', qty: 1000 }] }],
    // 12 cupcakes from 600 g of flour → 300 minor units for 12 pcs
    ['cupcakes', { id: 'cupcakes', yieldQty: 12, lines: [{ kind: 'ingredient', ingredientId: 'flour', qty: 600 }] }],
  ]);

  test('per kilogram', () => {
    expect(costPerSaleUnit(byKg, { id: 'honey', yieldUnit: 'g' }, graph, prices)).toBeCloseTo(500);
  });

  test('per piece of a gram recipe', () => {
    expect(costPerSaleUnit(byPiece(30), { id: 'honey', yieldUnit: 'g' }, graph, prices)).toBeCloseTo(15);
  });

  test('per piece of a piece recipe', () => {
    expect(costPerSaleUnit(byPiece(80), { id: 'cupcakes', yieldUnit: 'pcs' }, graph, prices)).toBeCloseTo(25);
  });
});
