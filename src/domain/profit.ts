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
