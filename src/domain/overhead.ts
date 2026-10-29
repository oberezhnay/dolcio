import { roundMinor } from './money';
import type { Id, LineMeasure, OverheadConfig, OverheadOrder } from './types';

/**
 * Splits a whole `total` in proportion to `weights` so that the parts are
 * whole numbers and add up exactly to `total` (largest remainder method).
 * Remainder ties go to the earlier position.
 */
export function allocateProportional(total: number, weights: readonly number[]): number[] {
  if (!Number.isInteger(total)) {
    throw new Error('Total to allocate must be a whole number of minor units');
  }
  if (weights.some((w) => w < 0)) {
    throw new Error('Allocation weights must not be negative');
  }
  const weightSum = weights.reduce((a, b) => a + b, 0);
  if (weightSum === 0) {
    return weights.map(() => 0);
  }

  const exact = weights.map((w) => (total * w) / weightSum);
  const parts = exact.map(Math.floor);
  let leftover = total - parts.reduce((a, b) => a + b, 0);

  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - parts[index] }))
    .sort((x, y) => y.remainder - x.remainder || x.index - y.index);
  for (const { index } of byRemainder) {
    if (leftover <= 0) break;
    parts[index] += 1;
    leftover -= 1;
  }
  return parts;
}

/** Order weight in grams for `by_weight` overhead: pieces count as count × unitWeight. */
export function orderWeight(lines: readonly LineMeasure[]): number {
  return lines.reduce(
    (total, line) => total + (line.kind === 'weight' ? line.grams : line.count * line.unitWeight),
    0,
  );
}

/**
 * Overhead share for every order of a month (PLAN.md §6).
 * Cancelled orders get 0 and do not take part in the split.
 */
export function monthOverheadShares(
  config: OverheadConfig,
  orders: readonly OverheadOrder[],
): Map<Id, number> {
  const shares = new Map<Id, number>(orders.map((o) => [o.id, 0]));
  const active = orders.filter((o) => o.status !== 'cancelled');

  switch (config.distribution) {
    case 'by_weight':
    case 'by_price': {
      const weights = active.map((o) => (config.distribution === 'by_weight' ? o.weight : o.price));
      const parts = allocateProportional(config.totalAmount, weights);
      active.forEach((o, i) => shares.set(o.id, parts[i]));
      break;
    }
    case 'percent':
      for (const o of active) shares.set(o.id, roundMinor((o.directCost * config.percent) / 100));
      break;
    case 'fixed_per_order':
      for (const o of active) shares.set(o.id, config.fixedAmount);
      break;
  }
  return shares;
}
