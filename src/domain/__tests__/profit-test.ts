import { balanceDue, orderTotals } from '../profit';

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
