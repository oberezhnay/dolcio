import { allocateProportional, monthOverheadShares, orderWeight } from '../overhead';
import type { OverheadOrder } from '../types';

function sum(values: number[]) {
  return values.reduce((a, b) => a + b, 0);
}

describe('allocateProportional', () => {
  test('splits exactly when shares are whole', () => {
    expect(allocateProportional(1000, [1, 1, 2])).toEqual([250, 250, 500]);
  });

  test('gives leftover units to the largest remainders so the sum matches', () => {
    // exact shares 333.33…, 333.33…, 333.33… → one unit left over
    const result = allocateProportional(1000, [1, 1, 1]);

    expect(sum(result)).toBe(1000);
    expect(result).toEqual([334, 333, 333]);
  });

  test('prefers the larger fractional part, not the larger order', () => {
    // exact shares 7.4 and 2.6 → the leftover unit goes to 2.6
    expect(allocateProportional(10, [74, 26])).toEqual([7, 3]);
  });

  test('breaks remainder ties by order position', () => {
    // exact shares 3.5 and 1.5
    expect(allocateProportional(5, [7, 3])).toEqual([4, 1]);
  });

  test('always sums to the total for awkward weights', () => {
    const weights = [1234, 777, 3, 50001, 0.5];
    expect(sum(allocateProportional(99_999, weights))).toBe(99_999);
  });

  test('returns zeros when all weights are 0', () => {
    expect(allocateProportional(1000, [0, 0])).toEqual([0, 0]);
  });

  test('returns an empty list for no orders', () => {
    expect(allocateProportional(1000, [])).toEqual([]);
  });

  test('throws for a negative weight', () => {
    expect(() => allocateProportional(100, [1, -1])).toThrow(/negative/);
  });

  test('throws for a fractional total', () => {
    expect(() => allocateProportional(100.5, [1])).toThrow(/whole/);
  });
});

describe('orderWeight', () => {
  test('adds weight lines and pieces × weight per piece', () => {
    const weight = orderWeight([
      { kind: 'weight', grams: 2500 },
      { kind: 'pieces', count: 12, unitWeight: 80 },
    ]);

    expect(weight).toBe(3460);
  });
});

describe('monthOverheadShares', () => {
  const orders: OverheadOrder[] = [
    { id: 'a', status: 'done', weight: 3000, price: 60000, directCost: 20000 },
    { id: 'b', status: 'confirmed', weight: 1000, price: 40000, directCost: 10000 },
    { id: 'c', status: 'cancelled', weight: 5000, price: 90000, directCost: 30000 },
  ];

  test('by_weight splits by order weight and skips cancelled orders', () => {
    const shares = monthOverheadShares({ distribution: 'by_weight', totalAmount: 10000 }, orders);

    expect(shares).toEqual(new Map([['a', 7500], ['b', 2500], ['c', 0]]));
  });

  test('by_price splits by order price', () => {
    const shares = monthOverheadShares({ distribution: 'by_price', totalAmount: 10000 }, orders);

    expect(shares).toEqual(new Map([['a', 6000], ['b', 4000], ['c', 0]]));
  });

  test('percent takes a rounded percentage of direct cost', () => {
    const shares = monthOverheadShares({ distribution: 'percent', percent: 12.5 }, [
      { id: 'a', status: 'done', weight: 0, price: 0, directCost: 1001 },
    ]);

    // 1001 × 0.125 = 125.125
    expect(shares.get('a')).toBe(125);
  });

  test('fixed_per_order gives the same amount to every active order', () => {
    const shares = monthOverheadShares({ distribution: 'fixed_per_order', fixedAmount: 1500 }, orders);

    expect(shares).toEqual(new Map([['a', 1500], ['b', 1500], ['c', 0]]));
  });

  test('a month with only cancelled orders has no shares', () => {
    const shares = monthOverheadShares({ distribution: 'by_weight', totalAmount: 10000 }, [orders[2]]);

    expect(shares).toEqual(new Map([['c', 0]]));
  });
});
