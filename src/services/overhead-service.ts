import { and, asc, desc, eq, gte, inArray, isNotNull, lt } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { orderLines, orders, overheadLines, overheadMonths, settings } from '@/db/schema';
import { isMonthKey, monthStart, shiftMonth, type MonthKey } from '@/domain/month';
import { monthOverheadShares, orderWeight } from '@/domain/overhead';
import type { LineMeasure, OverheadConfig } from '@/domain/types';
import { newId } from '@/lib/id';
import { SETTINGS_ID } from '@/providers/settings-context';

export type Distribution = 'by_weight' | 'by_price' | 'percent' | 'fixed_per_order';

export const overheadMonthInputSchema = z
  .object({
    distribution: z.enum(['by_weight', 'by_price', 'percent', 'fixed_per_order']),
    /** basis points: 12.5 % = 1250 */
    percentBp: z.number().int().nonnegative().nullable(),
    /** minor units per order */
    fixedAmount: z.number().int().nonnegative().nullable(),
    lines: z.array(
      z.object({
        name: z.string().trim().min(1),
        /** minor units */
        amount: z.number().int().nonnegative(),
      }),
    ),
  })
  .refine((m) => m.distribution !== 'percent' || m.percentBp !== null, {
    message: 'A percent is required for the percent split',
  })
  .refine((m) => m.distribution !== 'fixed_per_order' || m.fixedAmount !== null, {
    message: 'An amount is required for a fixed amount per order',
  });

export type OverheadMonthInput = z.infer<typeof overheadMonthInputSchema>;

export interface OverheadMonthData extends OverheadMonthInput {
  month: MonthKey;
  closedAt: Date | null;
  /** false for a draft that has not been saved yet */
  saved: boolean;
  /** the earlier month a draft was filled in from */
  copiedFrom: MonthKey | null;
}

/** A closed month is read-only: its orders' overhead shares are frozen. */
export class MonthClosedError extends Error {}

function assertMonthKey(month: MonthKey) {
  if (!isMonthKey(month)) {
    throw new Error(`Not a month key: ${month}`);
  }
}

async function readMonth(month: MonthKey) {
  const [row] = await db.select().from(overheadMonths).where(eq(overheadMonths.month, month));
  if (!row) return undefined;
  const lines = await db
    .select({ name: overheadLines.name, amount: overheadLines.amount })
    .from(overheadLines)
    .where(eq(overheadLines.month, month))
    .orderBy(asc(overheadLines.position));
  return { ...row, lines };
}

async function defaultDistribution(): Promise<Distribution> {
  const [row] = await db
    .select({ distribution: settings.defaultDistribution })
    .from(settings)
    .where(eq(settings.id, SETTINGS_ID));
  return row?.distribution ?? 'by_weight';
}

/**
 * The month as saved, or a draft: filled in from the latest earlier saved month,
 * or empty with the default split from settings.
 */
export async function getOverheadMonth(month: MonthKey): Promise<OverheadMonthData> {
  assertMonthKey(month);
  const saved = await readMonth(month);
  if (saved) {
    const { month: key, distribution, percentBp, fixedAmount, closedAt, lines } = saved;
    return { month: key, distribution, percentBp, fixedAmount, lines, closedAt, saved: true, copiedFrom: null };
  }

  const [previous] = await db
    .select({ month: overheadMonths.month })
    .from(overheadMonths)
    .where(lt(overheadMonths.month, month))
    .orderBy(desc(overheadMonths.month))
    .limit(1);
  const source = previous && (await readMonth(previous.month));
  if (source) {
    const { distribution, percentBp, fixedAmount, lines } = source;
    return { month, distribution, percentBp, fixedAmount, lines, closedAt: null, saved: false, copiedFrom: source.month };
  }

  return {
    month,
    distribution: await defaultDistribution(),
    percentBp: null,
    fixedAmount: null,
    lines: [],
    closedAt: null,
    saved: false,
    copiedFrom: null,
  };
}

export async function saveOverheadMonth(
  month: MonthKey,
  input: OverheadMonthInput,
  now = new Date(),
): Promise<void> {
  assertMonthKey(month);
  const { lines, ...values } = overheadMonthInputSchema.parse(input);
  const [current] = await db.select().from(overheadMonths).where(eq(overheadMonths.month, month));
  if (current?.closedAt) {
    throw new MonthClosedError(`Overhead month ${month} is closed`);
  }

  // Drizzle's SQLite transactions are synchronous: use .run() inside.
  db.transaction((tx) => {
    tx.insert(overheadMonths)
      .values({ month, ...values, updatedAt: now })
      .onConflictDoUpdate({ target: overheadMonths.month, set: { ...values, updatedAt: now } })
      .run();
    tx.delete(overheadLines).where(eq(overheadLines.month, month)).run();
    lines.forEach((line, position) => {
      tx.insert(overheadLines).values({ id: newId(), month, position, ...line }).run();
    });
  });
  await recomputeMonthOverhead(month);
}

export async function closeOverheadMonth(month: MonthKey, now = new Date()): Promise<void> {
  // shares are frozen as they are now
  await recomputeMonthOverhead(month);
  const result = await db
    .update(overheadMonths)
    .set({ closedAt: now })
    .where(eq(overheadMonths.month, month))
    .returning({ month: overheadMonths.month });
  if (result.length === 0) {
    throw new Error(`Overhead month ${month} is not saved`);
  }
}

export async function reopenOverheadMonth(month: MonthKey): Promise<void> {
  await db
    .update(overheadMonths)
    .set({ closedAt: null })
    .where(and(eq(overheadMonths.month, month), isNotNull(overheadMonths.closedAt)));
  await recomputeMonthOverhead(month);
}

/**
 * Recalculates the overhead share of every order due in the month (PLAN.md §2,
 * Cost snapshot). A closed month keeps its shares; a month without saved overhead
 * gives every order 0.
 */
export async function recomputeMonthOverhead(month: MonthKey): Promise<void> {
  const saved = await readMonth(month);
  if (saved?.closedAt) return;

  const monthOrders = await db
    .select({ id: orders.id, status: orders.status, price: orders.price, directCost: orders.directCost })
    .from(orders)
    .where(and(gte(orders.dueAt, monthStart(month)), lt(orders.dueAt, monthStart(shiftMonth(month, 1)))));
  if (monthOrders.length === 0) return;

  let shares: Map<string, number>;
  if (!saved) {
    shares = new Map(monthOrders.map((o) => [o.id, 0]));
  } else {
    const lines = await db
      .select()
      .from(orderLines)
      .where(inArray(orderLines.orderId, monthOrders.map((o) => o.id)));
    const measures = new Map<string, LineMeasure[]>();
    for (const line of lines) {
      const measure: LineMeasure =
        line.saleUnit === 'kg'
          ? { kind: 'weight', grams: line.amount * 1000 }
          : { kind: 'pieces', count: line.amount, unitWeight: line.unitWeight ?? 0 };
      measures.set(line.orderId, [...(measures.get(line.orderId) ?? []), measure]);
    }
    shares = monthOverheadShares(
      overheadConfig(saved),
      monthOrders.map((o) => ({ ...o, weight: orderWeight(measures.get(o.id) ?? []) })),
    );
  }

  db.transaction((tx) => {
    for (const [id, share] of shares) {
      tx.update(orders).set({ overheadShare: share }).where(eq(orders.id, id)).run();
    }
  });
}

/** The month's settings in the form the overhead calculation takes. */
export function overheadConfig(input: OverheadMonthInput): OverheadConfig {
  switch (input.distribution) {
    case 'by_weight':
    case 'by_price':
      return {
        distribution: input.distribution,
        totalAmount: input.lines.reduce((sum, line) => sum + line.amount, 0),
      };
    case 'percent':
      return { distribution: 'percent', percent: (input.percentBp ?? 0) / 100 };
    case 'fixed_per_order':
      return { distribution: 'fixed_per_order', fixedAmount: input.fixedAmount ?? 0 };
  }
}
