import { monthStart, shiftMonth, type MonthKey } from './month';
import type { OrderStatus } from './types';

/** All amounts are whole minor units (PLAN.md §6). */

export interface OrderTotals {
  cost: number;
  profit: number;
}

/** Cost = direct + overhead share; profit = price − cost. */
export function orderTotals(input: {
  price: number;
  directCost: number;
  overheadShare: number;
}): OrderTotals {
  const cost = input.directCost + input.overheadShare;
  return { cost, profit: input.price - cost };
}

/** What the client still owes. Negative means the prepayment exceeds the price. */
export function balanceDue(input: { price: number; prepayment: number; paid: boolean }): number {
  return input.paid ? 0 : input.price - input.prepayment;
}

/** Profit as a whole percent of price; null when there is no price to compare to. */
export function marginPercent(profit: number, price: number): number | null {
  return price > 0 ? Math.round((profit / price) * 100) : null;
}

export interface ProfitOrder {
  id: string;
  clientName: string;
  status: OrderStatus;
  dueAt: Date;
  price: number;
  directCost: number;
  overheadShare: number;
}

export interface ProfitRow {
  id: string;
  clientName: string;
  dueAt: Date;
  price: number;
  profit: number;
  margin: number | null;
}

export interface ProfitReport {
  count: number;
  revenue: number;
  cost: number;
  overhead: number;
  profit: number;
  margin: number | null;
  rows: ProfitRow[];
}

/** Profit of the done orders due in the local calendar month, from stored figures only. */
export function profitReport(month: MonthKey, orders: readonly ProfitOrder[]): ProfitReport {
  const from = monthStart(month).getTime();
  const to = monthStart(shiftMonth(month, 1)).getTime();
  const inMonth = orders
    .filter((o) => o.status === 'done' && o.dueAt.getTime() >= from && o.dueAt.getTime() < to)
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());

  let revenue = 0;
  let cost = 0;
  let overhead = 0;
  const rows: ProfitRow[] = inMonth.map((o) => {
    const totals = orderTotals(o);
    revenue += o.price;
    cost += totals.cost;
    overhead += o.overheadShare;
    return {
      id: o.id,
      clientName: o.clientName,
      dueAt: o.dueAt,
      price: o.price,
      profit: totals.profit,
      margin: marginPercent(totals.profit, o.price),
    };
  });
  const profit = revenue - cost;
  return {
    count: rows.length,
    revenue,
    cost,
    overhead,
    profit,
    margin: marginPercent(profit, revenue),
    rows,
  };
}
