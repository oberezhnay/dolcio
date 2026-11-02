import { asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { packagingItems } from '@/db/schema';
import { newId } from '@/lib/id';

export type PackagingItem = typeof packagingItems.$inferSelect;

export const packagingInputSchema = z.object({
  name: z.string().trim().min(1),
  /** minor units per piece */
  unitCost: z.number().int().nonnegative(),
  /** pieces in stock; null = not tracked; omitted on update = unchanged */
  stockQty: z.number().int().nonnegative().nullable().optional(),
});

export type PackagingInput = z.input<typeof packagingInputSchema>;

export async function createPackagingItem(input: PackagingInput, now = new Date()): Promise<string> {
  const values = packagingInputSchema.parse(input);
  const id = newId();
  await db.insert(packagingItems).values({
    id,
    name: values.name,
    unitCost: values.unitCost,
    stockQty: values.stockQty ?? null,
    createdAt: now,
  });
  return id;
}

export async function updatePackagingItem(id: string, input: PackagingInput): Promise<void> {
  const values = packagingInputSchema.parse(input);
  const [current] = await packagingItemByIdQuery(id);
  if (!current) {
    throw new Error(`Unknown packaging item: ${id}`);
  }
  await db
    .update(packagingItems)
    .set({
      name: values.name,
      unitCost: values.unitCost,
      ...(values.stockQty !== undefined && { stockQty: values.stockQty }),
    })
    .where(eq(packagingItems.id, id));
}

/** Live query for one item (edit screen). */
export function packagingItemByIdQuery(id: string) {
  return db.select().from(packagingItems).where(eq(packagingItems.id, id));
}

/** Live query for the list screen. Sort for display with a locale collator. */
export function packagingItemsQuery({ archived }: { archived: boolean }) {
  return db
    .select()
    .from(packagingItems)
    .where(archived ? isNotNull(packagingItems.archivedAt) : isNull(packagingItems.archivedAt))
    .orderBy(asc(packagingItems.name));
}

export async function getPackagingItem(id: string): Promise<PackagingItem | undefined> {
  const [row] = await packagingItemByIdQuery(id);
  return row;
}

export async function listPackagingItems(options: { archived: boolean }): Promise<PackagingItem[]> {
  return packagingItemsQuery(options);
}

export async function archivePackagingItem(id: string, now = new Date()): Promise<void> {
  await db.update(packagingItems).set({ archivedAt: now }).where(eq(packagingItems.id, id));
}

export async function restorePackagingItem(id: string): Promise<void> {
  await db.update(packagingItems).set({ archivedAt: null }).where(eq(packagingItems.id, id));
}
