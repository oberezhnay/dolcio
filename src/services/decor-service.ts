import { asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { decorItems } from '@/db/schema';
import type { DecorSpec } from '@/domain/decor';
import { newId } from '@/lib/id';

export type DecorItem = typeof decorItems.$inferSelect;

const name = z.string().trim().min(1);

export const decorInputSchema = z.discriminatedUnion('kind', [
  z.object({
    name,
    kind: z.literal('recipe'),
    recipeId: z.string().min(1),
    /** recipe yield units per decor unit */
    recipeQty: z.number().positive(),
  }),
  z.object({
    name,
    kind: z.literal('manual'),
    /** minor units per decor unit */
    manualCost: z.number().int().nonnegative(),
  }),
]);

export type DecorInput = z.infer<typeof decorInputSchema>;

/** Row columns for an input: the fields of the other kind are cleared. */
function toColumns(input: DecorInput) {
  const values = decorInputSchema.parse(input);
  return values.kind === 'recipe'
    ? { name: values.name, kind: values.kind, recipeId: values.recipeId, recipeQty: values.recipeQty, manualCost: null }
    : { name: values.name, kind: values.kind, recipeId: null, recipeQty: null, manualCost: values.manualCost };
}

export function toDecorSpec(row: DecorItem): DecorSpec {
  return row.kind === 'recipe'
    ? { kind: 'recipe', recipeId: row.recipeId!, recipeQty: row.recipeQty! }
    : { kind: 'manual', manualCost: row.manualCost! };
}

export async function createDecorItem(input: DecorInput, now = new Date()): Promise<string> {
  const id = newId();
  await db.insert(decorItems).values({ id, ...toColumns(input), createdAt: now });
  return id;
}

export async function updateDecorItem(id: string, input: DecorInput): Promise<void> {
  const columns = toColumns(input);
  const [current] = await decorItemByIdQuery(id);
  if (!current) {
    throw new Error(`Unknown decor item: ${id}`);
  }
  await db.update(decorItems).set(columns).where(eq(decorItems.id, id));
}

/** Live query for one item (edit screen). */
export function decorItemByIdQuery(id: string) {
  return db.select().from(decorItems).where(eq(decorItems.id, id));
}

/** Live query for the list screen. Sort for display with a locale collator. */
export function decorItemsQuery({ archived }: { archived: boolean }) {
  return db
    .select()
    .from(decorItems)
    .where(archived ? isNotNull(decorItems.archivedAt) : isNull(decorItems.archivedAt))
    .orderBy(asc(decorItems.name));
}

export async function getDecorItem(id: string): Promise<DecorItem | undefined> {
  const [row] = await decorItemByIdQuery(id);
  return row;
}

export async function listDecorItems(options: { archived: boolean }): Promise<DecorItem[]> {
  return decorItemsQuery(options);
}

export async function archiveDecorItem(id: string, now = new Date()): Promise<void> {
  await db.update(decorItems).set({ archivedAt: now }).where(eq(decorItems.id, id));
}

export async function restoreDecorItem(id: string): Promise<void> {
  await db.update(decorItems).set({ archivedAt: null }).where(eq(decorItems.id, id));
}
