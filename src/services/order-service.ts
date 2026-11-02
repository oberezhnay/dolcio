import { asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import {
  assortmentItems,
  ingredients,
  orderDecor,
  orderLineIngredients,
  orderLines,
  orderPackaging,
  orders,
  packagingItems,
} from '@/db/schema';
import { orderDirectCost } from '@/domain/cost';
import { monthKey } from '@/domain/month';
import { canTransition, isEditable } from '@/domain/order-status';
import type { IngredientPrice, OrderStatus } from '@/domain/types';
import { newId } from '@/lib/id';

import { recomputeMonthOverhead } from './overhead-service';

const money = z.number().int().nonnegative();

export const orderInputSchema = z.object({
  clientName: z.string().trim().min(1),
  clientContact: z.string().trim(),
  dueAt: z.date(),
  price: money,
  prepayment: money,
  paid: z.boolean(),
  packagingCost: money,
  notes: z.string().trim(),
  lines: z
    .array(
      z.object({
        assortmentItemId: z.string().min(1),
        /** kg or pieces */
        amount: z.number().positive(),
        price: money,
        /** the order line's own recipe copy, base units */
        ingredients: z.array(z.object({ ingredientId: z.string().min(1), qty: z.number().nonnegative() })),
      }),
    )
    .min(1),
  decor: z.array(
    z.object({
      decorId: z.string().nullable(),
      name: z.string().trim().min(1),
      qty: z.number().positive(),
      unitCost: money,
    }),
  ),
  /** boxes and other packaging, priced per piece */
  packaging: z
    .array(
      z.object({
        packagingId: z.string().min(1),
        qty: z.number().int().positive(),
        unitCost: money,
      }),
    )
    .default([]),
});

type ParsedOrderInput = z.infer<typeof orderInputSchema>;
export type OrderInput = z.input<typeof orderInputSchema>;
export type OrderLineInput = ParsedOrderInput['lines'][number];
export type OrderDecorInput = ParsedOrderInput['decor'][number];
export type OrderPackagingInput = ParsedOrderInput['packaging'][number];
export interface OrderPackagingDetails extends OrderPackagingInput {
  name: string;
}

export type OrderRow = typeof orders.$inferSelect;
export interface OrderLineDetails extends OrderLineInput {
  name: string;
  saleUnit: 'kg' | 'pcs';
  unitWeight: number | null;
}
export interface OrderDetails extends OrderRow {
  lines: OrderLineDetails[];
  decor: OrderDecorInput[];
  packaging: OrderPackagingDetails[];
}

/** Done and cancelled orders are read-only (PLAN.md §2, Cost snapshot). */
export class OrderLockedError extends Error {}

async function prices(): Promise<Map<string, IngredientPrice>> {
  const rows = await db.select().from(ingredients);
  return new Map(rows.map((row) => [row.id, row]));
}

/** Direct cost with current prices: the order's recipe copies + decor + packaging. */
async function directCost(
  input: Pick<ParsedOrderInput, 'lines' | 'decor' | 'packagingCost'> & { packaging: readonly OrderPackagingInput[] },
): Promise<number> {
  return orderDirectCost({
    lines: input.lines.map((line) => new Map(line.ingredients.map((i) => [i.ingredientId, i.qty]))),
    prices: await prices(),
    decor: input.decor,
    packagingCost: input.packagingCost,
    boxes: input.packaging,
  });
}

/** Names and sale units are copied from the assortment, so the order keeps them as sold. */
async function lineSnapshots(lines: OrderLineInput[]) {
  const ids = [...new Set(lines.map((line) => line.assortmentItemId))];
  const items = await db.select().from(assortmentItems).where(inArray(assortmentItems.id, ids));
  const byId = new Map(items.map((item) => [item.id, item]));
  return lines.map((line) => {
    const item = byId.get(line.assortmentItemId);
    if (!item) {
      throw new Error(`Unknown assortment item: ${line.assortmentItemId}`);
    }
    return { ...line, name: item.name, saleUnit: item.saleUnit, unitWeight: item.unitWeight };
  });
}

/** Box names are copied from the packaging item, so the order keeps them as sold. */
async function packagingSnapshots(boxes: OrderPackagingInput[]): Promise<OrderPackagingDetails[]> {
  if (boxes.length === 0) return [];
  const ids = [...new Set(boxes.map((box) => box.packagingId))];
  const items = await db.select().from(packagingItems).where(inArray(packagingItems.id, ids));
  const byId = new Map(items.map((item) => [item.id, item]));
  return boxes.map((box) => {
    const item = byId.get(box.packagingId);
    if (!item) {
      throw new Error(`Unknown packaging item: ${box.packagingId}`);
    }
    return { ...box, name: item.name };
  });
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function insertContents(
  tx: Tx,
  orderId: string,
  lines: OrderLineDetails[],
  decor: OrderDecorInput[],
  boxes: OrderPackagingDetails[],
) {
  lines.forEach(({ ingredients: copy, ...line }, position) => {
    const lineId = newId();
    tx.insert(orderLines).values({ id: lineId, orderId, position, ...line }).run();
    copy.forEach((ingredient, index) => {
      tx.insert(orderLineIngredients)
        .values({ id: newId(), orderLineId: lineId, position: index, ...ingredient })
        .run();
    });
  });
  decor.forEach((item, position) => {
    tx.insert(orderDecor).values({ id: newId(), orderId, position, ...item }).run();
  });
  boxes.forEach((box, position) => {
    tx.insert(orderPackaging).values({ id: newId(), orderId, position, ...box }).run();
  });
}

/** A new manual order starts confirmed (unconfirmed `pending` is for Telegram requests). */
export async function createOrder(input: OrderInput, now = new Date()): Promise<string> {
  const { lines, decor, packaging, ...values } = orderInputSchema.parse(input);
  const snapshots = await lineSnapshots(lines);
  const boxes = await packagingSnapshots(packaging);
  const cost = await directCost({ lines, decor, packaging, packagingCost: values.packagingCost });
  const id = newId();

  // Drizzle's SQLite transactions are synchronous: use .run() inside.
  db.transaction((tx) => {
    tx.insert(orders)
      .values({
        id,
        ...values,
        status: 'confirmed',
        source: 'manual',
        directCost: cost,
        costCalculatedAt: now,
        createdAt: now,
        updatedAt: now,
      })
      .run();
    insertContents(tx, id, snapshots, decor, boxes);
  });
  await recomputeMonthOverhead(monthKey(values.dueAt));
  return id;
}

export async function updateOrder(id: string, input: OrderInput, now = new Date()): Promise<void> {
  const { lines, decor, packaging, ...values } = orderInputSchema.parse(input);
  const [current] = await db.select().from(orders).where(eq(orders.id, id));
  if (!current) {
    throw new Error(`Unknown order: ${id}`);
  }
  if (!isEditable(current.status)) {
    throw new OrderLockedError(`Order ${id} is ${current.status}`);
  }
  const snapshots = await lineSnapshots(lines);
  const boxes = await packagingSnapshots(packaging);
  const cost = await directCost({ lines, decor, packaging, packagingCost: values.packagingCost });

  db.transaction((tx) => {
    tx.update(orders)
      .set({ ...values, directCost: cost, costCalculatedAt: now, updatedAt: now })
      .where(eq(orders.id, id))
      .run();
    tx.delete(orderLines).where(eq(orderLines.orderId, id)).run();
    tx.delete(orderDecor).where(eq(orderDecor.orderId, id)).run();
    tx.delete(orderPackaging).where(eq(orderPackaging.orderId, id)).run();
    insertContents(tx, id, snapshots, decor, boxes);
  });

  const before = monthKey(current.dueAt);
  const after = monthKey(values.dueAt);
  await recomputeMonthOverhead(after);
  if (before !== after) {
    await recomputeMonthOverhead(before);
  }
}

/** Live query for one order row (card and edit screens). */
export function orderByIdQuery(id: string) {
  return db.select().from(orders).where(eq(orders.id, id));
}

/** Live query for all orders by due date (list and calendar). */
export function ordersQuery() {
  return db.select().from(orders).orderBy(asc(orders.dueAt));
}

/** Live query for the lines of all orders, with names (list summaries). */
export function allOrderLinesQuery() {
  return db.select().from(orderLines).orderBy(asc(orderLines.orderId), asc(orderLines.position));
}

export async function getOrder(id: string): Promise<OrderDetails | undefined> {
  const [order] = await orderByIdQuery(id);
  if (!order) return undefined;

  const lineRows = await db
    .select()
    .from(orderLines)
    .where(eq(orderLines.orderId, id))
    .orderBy(asc(orderLines.position));
  const ingredientRows = lineRows.length
    ? await db
        .select()
        .from(orderLineIngredients)
        .where(inArray(orderLineIngredients.orderLineId, lineRows.map((l) => l.id)))
        .orderBy(asc(orderLineIngredients.position))
    : [];
  const decorRows = await db
    .select()
    .from(orderDecor)
    .where(eq(orderDecor.orderId, id))
    .orderBy(asc(orderDecor.position));
  const boxRows = await db
    .select()
    .from(orderPackaging)
    .where(eq(orderPackaging.orderId, id))
    .orderBy(asc(orderPackaging.position));

  return {
    ...order,
    lines: lineRows.map((line) => ({
      assortmentItemId: line.assortmentItemId,
      name: line.name,
      saleUnit: line.saleUnit,
      unitWeight: line.unitWeight,
      amount: line.amount,
      price: line.price,
      ingredients: ingredientRows
        .filter((row) => row.orderLineId === line.id)
        .map((row) => ({ ingredientId: row.ingredientId, qty: row.qty })),
    })),
    decor: decorRows.map(({ decorId, name, qty, unitCost }) => ({ decorId, name, qty, unitCost })),
    packaging: boxRows.map(({ packagingId, name, qty, unitCost }) => ({ packagingId, name, qty, unitCost })),
  };
}

/**
 * Moves an order to another status. Done freezes the direct cost (recalculated one
 * last time); leaving done unfreezes and recalculates it.
 */
export async function setOrderStatus(id: string, status: OrderStatus, now = new Date()): Promise<void> {
  const order = await getOrder(id);
  if (!order) {
    throw new Error(`Unknown order: ${id}`);
  }
  if (!canTransition(order.status, status)) {
    throw new Error(`Cannot move order ${id} from ${order.status} to ${status}`);
  }

  const recalculate = status === 'done' || order.status === 'done';
  const cost = recalculate ? await directCost(order) : order.directCost;
  await db
    .update(orders)
    .set({
      status,
      directCost: cost,
      directFrozen: status === 'done',
      ...(recalculate && { costCalculatedAt: now }),
      updatedAt: now,
    })
    .where(eq(orders.id, id));
  await recomputeMonthOverhead(monthKey(order.dueAt));
}

export async function setOrderPaid(id: string, paid: boolean, now = new Date()): Promise<void> {
  await db.update(orders).set({ paid, updatedAt: now }).where(eq(orders.id, id));
}
