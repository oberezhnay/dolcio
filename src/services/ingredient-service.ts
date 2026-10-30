import { asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { ingredients } from '@/db/schema';
import { newId } from '@/lib/id';

export type Ingredient = typeof ingredients.$inferSelect;

/** What the user edits; validated here as well as in the form. */
export const ingredientInputSchema = z.object({
  name: z.string().trim().min(1),
  unit: z.enum(['g', 'ml', 'pcs']),
  /** base units */
  packageSize: z.number().positive(),
  /** minor units */
  packagePrice: z.number().int().nonnegative(),
});

export type IngredientInput = z.infer<typeof ingredientInputSchema>;

export async function createIngredient(input: IngredientInput, now = new Date()): Promise<string> {
  const values = ingredientInputSchema.parse(input);
  const id = newId();
  await db.insert(ingredients).values({ id, ...values, priceUpdatedAt: now, createdAt: now });
  return id;
}

/** Live query for one ingredient (edit screen). */
export function ingredientByIdQuery(id: string) {
  return db.select().from(ingredients).where(eq(ingredients.id, id));
}

export async function getIngredient(id: string): Promise<Ingredient | undefined> {
  const [row] = await ingredientByIdQuery(id);
  return row;
}

/** Live query for the list screen. Sort for display with a locale collator. */
export function ingredientsQuery({ archived }: { archived: boolean }) {
  return db
    .select()
    .from(ingredients)
    .where(archived ? isNotNull(ingredients.archivedAt) : isNull(ingredients.archivedAt))
    .orderBy(asc(ingredients.name));
}

export async function listIngredients(options: { archived: boolean }): Promise<Ingredient[]> {
  return ingredientsQuery(options);
}

/**
 * Saves edits. The price date moves only when the price or package size changes.
 * TODO(step 5): once recipes reference ingredients, block changing the unit
 * of an ingredient that is in use.
 */
export async function updateIngredient(
  id: string,
  input: IngredientInput,
  now = new Date(),
): Promise<void> {
  const values = ingredientInputSchema.parse(input);
  const current = await getIngredient(id);
  if (!current) {
    throw new Error(`Unknown ingredient: ${id}`);
  }
  const priceChanged =
    values.packagePrice !== current.packagePrice || values.packageSize !== current.packageSize;

  await db
    .update(ingredients)
    .set({ ...values, ...(priceChanged && { priceUpdatedAt: now }) })
    .where(eq(ingredients.id, id));
}

export async function archiveIngredient(id: string, now = new Date()): Promise<void> {
  await db.update(ingredients).set({ archivedAt: now }).where(eq(ingredients.id, id));
}

export async function restoreIngredient(id: string): Promise<void> {
  await db.update(ingredients).set({ archivedAt: null }).where(eq(ingredients.id, id));
}
