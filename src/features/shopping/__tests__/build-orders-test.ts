import { buildShoppingOrders, type ShoppingRows } from '../build-orders';

const dueAt = new Date(2026, 10, 4);

describe('buildShoppingOrders', () => {
  it('groups lines, copies, decor and boxes per order', () => {
    const rows: ShoppingRows = {
      orders: [
        { id: 'o1', status: 'pending', dueAt },
        { id: 'o2', status: 'done', dueAt },
      ],
      lines: [
        { id: 'l1', orderId: 'o1' },
        { id: 'l2', orderId: 'o1' },
      ],
      lineIngredients: [
        { orderLineId: 'l1', ingredientId: 'flour', qty: 100 },
        { orderLineId: 'l2', ingredientId: 'sugar', qty: 50 },
      ],
      decor: [{ orderId: 'o1', decorId: 'd1', qty: 2 }],
      packaging: [{ orderId: 'o1', packagingId: 'box', qty: 1 }],
    };

    const [first, second] = buildShoppingOrders(rows);

    expect(first.lines).toEqual([new Map([['flour', 100]]), new Map([['sugar', 50]])]);
    expect(first.decor).toEqual([{ decorId: 'd1', qty: 2 }]);
    expect(first.packaging).toEqual([{ packagingId: 'box', qty: 1 }]);
    expect(first.status).toBe('pending');
    expect(second.lines).toEqual([]);
    expect(second.decor).toEqual([]);
    expect(second.packaging).toEqual([]);
  });

  it('an order with a line that has no copy rows gets an empty map for that line', () => {
    const [order] = buildShoppingOrders({
      orders: [{ id: 'o1', status: 'confirmed', dueAt }],
      lines: [{ id: 'l1', orderId: 'o1' }],
      lineIngredients: [],
      decor: [],
      packaging: [],
    });
    expect(order.lines).toEqual([new Map()]);
  });
});
