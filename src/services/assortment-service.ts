import { asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { assortmentItems, recipes } from '@/db/schema';
import { IncompatibleUnitsError, isCompatible } from '@/domain/assortment';
import { newId } from '@/lib/id';

export type AssortmentItem = typeof assortmentItems.$inferSelect;

export const assortmentItemInputSchema = z
  .object({
    name: z.string().trim().min(1),
    recipeId: z.string().min(1),
    saleUnit: z.enum(['kg', 'pcs']),
    /** grams per piece */
    unitWeight: z.number().positive().nullable(),
    /** minor units per kg or per piece */
    defaultPrice: z.number().int().nonnegative(),
  })
  .refine((item) => item.saleUnit !== 'pcs' || item.unitWeight !== null, {
    message: 'A piece weight is required when selling by pieces',
  })
  // the piece weight means nothing for an item sold by kg
  .transform((item) => (item.saleUnit === 'kg' ? { ...item, unitWeight: null } : item));

export type AssortmentItemInput = z.input<typeof assortmentItemInputSchema>;

/** Validates the input and checks that the recipe exists and fits the sale unit. */
async function validate(input: AssortmentItemInput) {
  const values = assortmentItemInputSchema.parse(input);
  const [recipe] = await db
    .select({ yieldUnit: recipes.yieldUnit })
    .from(recipes)
    .where(eq(recipes.id, values.recipeId));
  if (!recipe) {
    throw new Error(`Unknown recipe: ${values.recipeId}`);
  }
  if (!isCompatible(values.saleUnit, recipe.yieldUnit)) {
    throw new IncompatibleUnitsError('A recipe made in pieces cannot be sold by kg');
  }
  return values;
}

export async function createAssortmentItem(input: AssortmentItemInput, now = new Date()): Promise<string> {
  const values = await validate(input);
  const id = newId();
  await db.insert(assortmentItems).values({ id, ...values, createdAt: now });
  return id;
}

export async function updateAssortmentItem(id: string, input: AssortmentItemInput): Promise<void> {
  const values = await validate(input);
  const [current] = await assortmentItemByIdQuery(id);
  if (!current) {
    throw new Error(`Unknown assortment item: ${id}`);
  }
  await db.update(assortmentItems).set(values).where(eq(assortmentItems.id, id));
}

/** Live query for one item (edit screen). */
export function assortmentItemByIdQuery(id: string) {
  return db.select().from(assortmentItems).where(eq(assortmentItems.id, id));
}

/** Live query for the list screen. Sort for display with a locale collator. */
export function assortmentItemsQuery({ archived }: { archived: boolean }) {
  return db
    .select()
    .from(assortmentItems)
    .where(archived ? isNotNull(assortmentItems.archivedAt) : isNull(assortmentItems.archivedAt))
    .orderBy(asc(assortmentItems.name));
}

export async function getAssortmentItem(id: string): Promise<AssortmentItem | undefined> {
  const [row] = await assortmentItemByIdQuery(id);
  return row;
}

export async function listAssortmentItems(options: { archived: boolean }): Promise<AssortmentItem[]> {
  return assortmentItemsQuery(options);
}

export async function archiveAssortmentItem(id: string, now = new Date()): Promise<void> {
  await db.update(assortmentItems).set({ archivedAt: now }).where(eq(assortmentItems.id, id));
}

export async function restoreAssortmentItem(id: string): Promise<void> {
  await db.update(assortmentItems).set({ archivedAt: null }).where(eq(assortmentItems.id, id));
}
