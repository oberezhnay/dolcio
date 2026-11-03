import {
  inPeriod,
  isValidPeriod,
  needRow,
  nextWeek,
  shoppingTotals,
  thisWeek,
  type ShoppingOrder,
} from '../shopping';
import type { DecorSpec } from '../decor';
import type { Recipe } from '../types';

const wed = new Date(2026, 10, 4, 15, 0);
const day = (d: number, h = 0, m = 0) => new Date(2026, 10, d, h, m);

describe('thisWeek / nextWeek', () => {
  test('Monday to Sunday of the current and the next week', () => {
    expect(thisWeek(wed)).toEqual({ from: day(2), to: day(8) });
    expect(nextWeek(wed)).toEqual({ from: day(9), to: day(15) });
  });

  test('a Sunday still belongs to the week that ends on it', () => {
    expect(thisWeek(day(8, 10))).toEqual({ from: day(2), to: day(8) });
  });
});

describe('inPeriod', () => {
  test('both ends are inclusive by whole days', () => {
    const week = thisWeek(wed);
    expect(inPeriod(day(2, 0, 0), week)).toBe(true);
    expect(inPeriod(day(8, 23, 59), week)).toBe(true);
    expect(inPeriod(day(1, 23, 59), week)).toBe(false);
    expect(inPeriod(day(9, 0, 0), week)).toBe(false);
  });
});

describe('isValidPeriod', () => {
  test('from may not be after to', () => {
    expect(isValidPeriod({ from: day(9), to: day(8) })).toBe(false);
    expect(isValidPeriod({ from: day(8, 18), to: day(8, 6) })).toBe(true);
  });
});

function order(patch: Partial<ShoppingOrder> = {}): ShoppingOrder {
  return {
    status: 'confirmed',
    dueAt: day(4, 12),
    lines: [],
    decor: [],
    packaging: [],
    ...patch,
  };
}

const meringue: Recipe = {
  id: 'meringue',
  yieldQty: 20,
  lines: [{ kind: 'ingredient', ingredientId: 'sugar', qty: 400 }],
};
const graph = new Map([['meringue', meringue]]);
const specs = new Map<string, DecorSpec>([
  ['mer', { kind: 'recipe', recipeId: 'meringue', recipeQty: 3 }],
  ['bow', { kind: 'manual', manualCost: 500 }],
]);
const week = thisWeek(wed);

describe('shoppingTotals', () => {
  test('sums the line copies of counted orders', () => {
    const totals = shoppingTotals(
      [
        order({ lines: [new Map([['flour', 1200]])] }),
        order({ status: 'pending', lines: [new Map([['flour', 400]])] }),
        order({ status: 'in_progress' }),
      ],
      week,
      specs,
      graph,
    );
    expect(totals.ingredients.get('flour')).toBe(1600);
    expect(totals.orderCount).toBe(3);
  });

  test('leaves out done, cancelled and out-of-period orders', () => {
    const lines = [new Map([['flour', 100]])];
    const totals = shoppingTotals(
      [
        order({ status: 'done', lines }),
        order({ status: 'cancelled', lines }),
        order({ dueAt: day(9), lines }),
      ],
      week,
      specs,
      graph,
    );
    expect(totals.ingredients.size).toBe(0);
    expect(totals.orderCount).toBe(0);
  });

  test('adds the ingredients of recipe decor only', () => {
    const totals = shoppingTotals(
      [
        order({
          decor: [
            { decorId: 'mer', qty: 2 },
            { decorId: 'bow', qty: 5 },
            { decorId: 'ghost', qty: 1 },
            { decorId: null, qty: 4 },
          ],
        }),
      ],
      week,
      specs,
      graph,
    );
    expect(totals.ingredients).toEqual(new Map([['sugar', 120]]));
  });

  test('skips a broken recipe decor item, keeps the rest, and warns', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const specsWithBroken = new Map<string, DecorSpec>([
      ...specs,
      ['broken', { kind: 'recipe', recipeId: 'missing', recipeQty: 1 }],
    ]);
    const totals = shoppingTotals(
      [
        order({
          lines: [new Map([['flour', 100]])],
          decor: [
            { decorId: 'broken', qty: 1 },
            { decorId: 'mer', qty: 2 },
          ],
        }),
      ],
      week,
      specsWithBroken,
      graph,
    );
    expect(totals.ingredients).toEqual(new Map([['flour', 100], ['sugar', 120]]));
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  test('drops an ingredient whose total is zero (an emptied copy)', () => {
    const totals = shoppingTotals(
      [order({ lines: [new Map([['flour', 0], ['sugar', 50]])] })],
      week,
      specs,
      graph,
    );
    expect(totals.ingredients).toEqual(new Map([['sugar', 50]]));
  });

  test('sums boxes per packaging item', () => {
    const totals = shoppingTotals(
      [
        order({ packaging: [{ packagingId: 'box', qty: 1 }] }),
        order({ packaging: [{ packagingId: 'box', qty: 2 }] }),
      ],
      week,
      specs,
      graph,
    );
    expect(totals.packaging.get('box')).toBe(3);
  });

  test('does not leave float dust', () => {
    const totals = shoppingTotals(
      [
        order({
          lines: [
            new Map([['x', 0.1]]),
            new Map([['x', 0.2]]),
            new Map([['x', 0.3]]),
          ],
        }),
      ],
      week,
      specs,
      graph,
    );
    expect(totals.ingredients.get('x')).toBe(0.6);
  });
});

describe('needRow', () => {
  test('stock null means not tracked', () => {
    expect(needRow('a', 5, null)).toEqual({ id: 'a', need: 5, stock: null, toBuy: null, enough: false });
  });

  test('buy the shortfall, or nothing when stock covers it', () => {
    expect(needRow('a', 2400, 1000)).toMatchObject({ toBuy: 1400, enough: false });
    expect(needRow('a', 2400, 3000)).toMatchObject({ toBuy: 0, enough: true });
  });

  test('stock 0 is tracked', () => {
    expect(needRow('a', 5, 0)).toMatchObject({ toBuy: 5, enough: false });
  });

  test('equal quantities are enough', () => {
    expect(needRow('a', 0.6, 0.6)).toMatchObject({ toBuy: 0, enough: true });
  });
});
