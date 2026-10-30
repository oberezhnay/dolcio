import { toBaseQuantity, toDisplayQuantity } from '../units';

describe('toBaseQuantity', () => {
  test('converts kilograms and litres to grams and millilitres', () => {
    expect(toBaseQuantity(1.5, 'kg')).toEqual({ unit: 'g', qty: 1500 });
    expect(toBaseQuantity(0.5, 'l')).toEqual({ unit: 'ml', qty: 500 });
  });

  test('keeps base units as they are', () => {
    expect(toBaseQuantity(200, 'g')).toEqual({ unit: 'g', qty: 200 });
    expect(toBaseQuantity(10, 'pcs')).toEqual({ unit: 'pcs', qty: 10 });
  });

  test('is not fooled by float error', () => {
    // 1.1 * 1000 === 1100.0000000000002
    expect(toBaseQuantity(1.1, 'kg').qty).toBe(1100);
  });
});

describe('toDisplayQuantity', () => {
  test('shows 1000 g and more in kilograms', () => {
    expect(toDisplayQuantity('g', 1000)).toEqual({ amount: 1, packUnit: 'kg' });
    expect(toDisplayQuantity('g', 1500)).toEqual({ amount: 1.5, packUnit: 'kg' });
    expect(toDisplayQuantity('ml', 2000)).toEqual({ amount: 2, packUnit: 'l' });
  });

  test('keeps smaller amounts in grams and millilitres', () => {
    expect(toDisplayQuantity('g', 750)).toEqual({ amount: 750, packUnit: 'g' });
    expect(toDisplayQuantity('ml', 330)).toEqual({ amount: 330, packUnit: 'ml' });
  });

  test('never converts pieces', () => {
    expect(toDisplayQuantity('pcs', 30)).toEqual({ amount: 30, packUnit: 'pcs' });
  });
});
