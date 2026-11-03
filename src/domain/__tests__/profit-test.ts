import { balanceDue, marginPercent, orderTotals, profitReport, type ProfitOrder } from '../profit';
import type { OrderStatus } from '../types';

describe('orderTotals', () => {
  test('cost is direct + overhead, profit is price − cost', () => {
    expect(orderTotals({ price: 60000, directCost: 20000, overheadShare: 7500 })).toEqual({
      cost: 27500,
      profit: 32500,
    });
  });

  test('profit is negative for a loss-making order', () => {
    expect(orderTotals({ price: 10000, directCost: 9000, overheadShare: 2000 }).profit).toBe(-1000);
  });
});

describe('balanceDue', () => {
  test('is price minus prepayment while not paid', () => {
    expect(balanceDue({ price: 60000, prepayment: 20000, paid: false })).toBe(40000);
  });

  test('is 0 once the order is marked paid', () => {
    expect(balanceDue({ price: 60000, prepayment: 20000, paid: true })).toBe(0);
  });

  test('is negative when the prepayment exceeds the price (overpaid)', () => {
    expect(balanceDue({ price: 50000, prepayment: 60000, paid: false })).toBe(-10000);
  });
});

describe('marginPercent', () => {
  test('rounds to a whole percent', () => {
    expect(marginPercent(384, 1000)).toBe(38);
  });

  test('rounds half up, not down', () => {
    expect(marginPercent(386, 1000)).toBe(39);
  });

  test('is null when price is 0', () => {
    expect(marginPercent(0, 0)).toBeNull();
  });

  test('keeps the sign for a loss', () => {
    expect(marginPercent(-80, 900)).toBe(-9);
  });
});

function po(
  id: string,
  dueAt: Date,
  price: number,
  directCost: number,
  overheadShare: number,
  status: OrderStatus = 'done',
): ProfitOrder {
  return { id, clientName: `c${id}`, status, dueAt, price, directCost, overheadShare };
}

describe('profitReport', () => {
  const nov = '2026-11';

  test('sums done orders in the month', () => {
    const r = profitReport(nov, [
      po('1', new Date(2026, 10, 5), 10000, 3000, 1000),
      po('2', new Date(2026, 10, 9), 20000, 5000, 2000),
    ]);
    expect(r.count).toBe(2);
    expect(r.revenue).toBe(30000);
    expect(r.cost).toBe(11000);
    expect(r.overhead).toBe(3000);
    expect(r.profit).toBe(19000);
    expect(r.profit).toBe(r.revenue - r.cost);
    expect(r.margin).toBe(63);
  });

  test('leaves out orders that are not done', () => {
    const d = new Date(2026, 10, 5);
    const r = profitReport(nov, [
      po('1', d, 100, 10, 0, 'cancelled'),
      po('2', d, 100, 10, 0, 'pending'),
      po('3', d, 100, 10, 0, 'confirmed'),
      po('4', d, 100, 10, 0, 'in_progress'),
    ]);
    expect(r.count).toBe(0);
    expect(r.rows).toEqual([]);
  });

  test('respects local month boundaries', () => {
    const r = profitReport(nov, [
      po('a', new Date(2026, 10, 1, 0, 0), 100, 0, 0),
      po('b', new Date(2026, 10, 30, 23, 59), 100, 0, 0),
      po('c', new Date(2026, 9, 31, 23, 59), 100, 0, 0),
      po('d', new Date(2026, 11, 1, 0, 0), 100, 0, 0),
    ]);
    expect(r.rows.map((x) => x.id)).toEqual(['a', 'b']);
  });

  test('a loss row has negative profit and margin', () => {
    const r = profitReport(nov, [po('1', new Date(2026, 10, 5), 900, 900, 80)]);
    expect(r.rows[0].profit).toBe(-80);
    expect(r.rows[0].margin).toBe(-9);
  });

  test('only free orders give a null margin', () => {
    const r = profitReport(nov, [po('1', new Date(2026, 10, 5), 0, 100, 0)]);
    expect(r.margin).toBeNull();
    expect(r.rows[0].margin).toBeNull();
  });

  test('empty input gives zeros', () => {
    expect(profitReport(nov, [])).toEqual({
      count: 0,
      revenue: 0,
      cost: 0,
      overhead: 0,
      profit: 0,
      margin: null,
      rows: [],
    });
  });

  test('rows are sorted by dueAt ascending', () => {
    const r = profitReport(nov, [
      po('late', new Date(2026, 10, 20), 100, 0, 0),
      po('early', new Date(2026, 10, 2), 100, 0, 0),
      po('mid', new Date(2026, 10, 10), 100, 0, 0),
    ]);
    expect(r.rows.map((x) => x.id)).toEqual(['early', 'mid', 'late']);
  });
});
