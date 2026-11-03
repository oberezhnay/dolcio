import { addDays, weekDays } from './calendar';
import type { DecorSpec } from './decor';
import { expandRecipe } from './scaling';
import type { Id, OrderStatus, Recipe } from './types';
import { roundQty } from './units';

/** Whole days, both ends inclusive; the time part of the dates is ignored. */
export interface Period {
  from: Date;
  to: Date;
}

export function thisWeek(now: Date): Period {
  const days = weekDays(now);
  return { from: days[0], to: days[6] };
}

export function nextWeek(now: Date): Period {
  return thisWeek(addDays(now, 7));
}

function dayStart(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function isValidPeriod(period: Period): boolean {
  return dayStart(period.from) <= dayStart(period.to);
}

export function inPeriod(dueAt: Date, period: Period): boolean {
  const time = dueAt.getTime();
  return time >= dayStart(period.from) && time < addDays(period.to, 1).getTime();
}

export const COUNTED_STATUSES: readonly OrderStatus[] = ['pending', 'confirmed', 'in_progress'];

export interface ShoppingOrder {
  status: OrderStatus;
  dueAt: Date;
  /** Ingredients of each order line copy, base units. */
  lines: readonly ReadonlyMap<Id, number>[];
  decor: readonly { decorId: Id | null; qty: number }[];
  packaging: readonly { packagingId: Id; qty: number }[];
}

export interface ShoppingTotals {
  orderCount: number;
  ingredients: Map<Id, number>;
  packaging: Map<Id, number>;
}

function add(map: Map<Id, number>, id: Id, qty: number): void {
  map.set(id, (map.get(id) ?? 0) + qty);
}

/** What the counted orders of the period need: ingredients (lines and recipe decor) and packaging. */
export function shoppingTotals(
  orders: readonly ShoppingOrder[],
  period: Period,
  decorSpecs: ReadonlyMap<Id, DecorSpec>,
  graph: ReadonlyMap<Id, Recipe>,
): ShoppingTotals {
  const ingredients = new Map<Id, number>();
  const packaging = new Map<Id, number>();
  let orderCount = 0;

  for (const order of orders) {
    if (!COUNTED_STATUSES.includes(order.status) || !inPeriod(order.dueAt, period)) continue;
    orderCount++;

    for (const line of order.lines) {
      for (const [id, qty] of line) add(ingredients, id, qty);
    }
    for (const item of order.decor) {
      const spec = item.decorId === null ? undefined : decorSpecs.get(item.decorId);
      if (spec?.kind !== 'recipe') continue;
      try {
        const expanded = expandRecipe(spec.recipeId, spec.recipeQty * item.qty, graph);
        for (const [id, qty] of expanded) add(ingredients, id, qty);
      } catch (error) {
        // a broken recipe (missing, cyclic, no yield) skips this decor item only
        console.warn(`Shopping: skipped decor ${item.decorId}`, error);
      }
    }
    for (const item of order.packaging) add(packaging, item.packagingId, item.qty);
  }

  for (const map of [ingredients, packaging]) {
    for (const [id, qty] of map) {
      const rounded = roundQty(qty);
      if (rounded === 0 && map === ingredients) map.delete(id);
      else map.set(id, rounded);
    }
  }
  return { orderCount, ingredients, packaging };
}

export interface NeedRow {
  id: Id;
  need: number;
  /** null = not tracked; 0 is a tracked, empty stock. */
  stock: number | null;
  toBuy: number | null;
  enough: boolean;
}

export function needRow(id: Id, need: number, stock: number | null): NeedRow {
  if (stock === null) return { id, need, stock, toBuy: null, enough: false };
  const toBuy = roundQty(Math.max(0, need - stock));
  return { id, need, stock, toBuy, enough: toBuy === 0 };
}
