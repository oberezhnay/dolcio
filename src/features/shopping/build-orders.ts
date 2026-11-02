import type { ShoppingOrder } from '@/domain/shopping';
import type { Id, OrderStatus } from '@/domain/types';

export interface ShoppingRows {
  orders: { id: string; status: OrderStatus; dueAt: Date }[];
  lines: { id: string; orderId: string }[];
  lineIngredients: { orderLineId: string; ingredientId: string; qty: number }[];
  decor: { orderId: string; decorId: string | null; qty: number }[];
  packaging: { orderId: string; packagingId: string; qty: number }[];
}

function groupBy<T>(items: readonly T[], key: (item: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = groups.get(key(item));
    if (group) group.push(item);
    else groups.set(key(item), [item]);
  }
  return groups;
}

/** Joins the flat order tables into the per-order shape the shopping totals read. */
export function buildShoppingOrders(rows: ShoppingRows): ShoppingOrder[] {
  const linesByOrder = groupBy(rows.lines, (line) => line.orderId);
  const copiesByLine = groupBy(rows.lineIngredients, (row) => row.orderLineId);
  const decorByOrder = groupBy(rows.decor, (row) => row.orderId);
  const packagingByOrder = groupBy(rows.packaging, (row) => row.orderId);

  return rows.orders.map((order) => ({
    status: order.status,
    dueAt: order.dueAt,
    lines: (linesByOrder.get(order.id) ?? []).map((line) => {
      const copy = new Map<Id, number>();
      for (const row of copiesByLine.get(line.id) ?? []) {
        copy.set(row.ingredientId, (copy.get(row.ingredientId) ?? 0) + row.qty);
      }
      return copy;
    }),
    decor: (decorByOrder.get(order.id) ?? []).map((row) => ({
      decorId: row.decorId,
      qty: row.qty,
    })),
    packaging: (packagingByOrder.get(order.id) ?? []).map((row) => ({
      packagingId: row.packagingId,
      qty: row.qty,
    })),
  }));
}
