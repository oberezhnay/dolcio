import { asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { ingredients, orderLineIngredients, recipeLines } from '@/db/schema';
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
  /** base units on hand; null or absent means not tracked, 0 is a tracked empty stock */
  stockQty: z.number().nonnegative().nullable().optional(),
});

export type IngredientInput = z.input<typeof ingredientInputSchema>;

export async function createIngredient(input: IngredientInput, now = new Date()): Promise<string> {
  const values = ingredientInputSchema.parse(input);
  const id = newId();
  await db.insert(ingredients).values({
    id,
    ...values,
    stockQty: values.stockQty ?? null,
    priceUpdatedAt: now,
    createdAt: now,
  });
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

/** Live query for every ingredient, archived too (names and prices in recipes). */
export function allIngredientsQuery() {
  return db.select().from(ingredients);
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

/** Recipe quantities are stored in the ingredient's unit, so it cannot change once used. */
export class IngredientUnitInUseError extends Error {}

/** True when a recipe line or an order's recipe copy uses the ingredient. */
export async function isIngredientUsed(id: string): Promise<boolean> {
  const inRecipes = await db
    .select({ id: recipeLines.id })
    .from(recipeLines)
    .where(eq(recipeLines.ingredientId, id))
    .limit(1);
  if (inRecipes.length > 0) return true;
  const inOrders = await db
    .select({ id: orderLineIngredients.id })
    .from(orderLineIngredients)
    .where(eq(orderLineIngredients.ingredientId, id))
    .limit(1);
  return inOrders.length > 0;
}

/**
 * Saves edits. The price date moves only when the price or package size changes.
 * The unit cannot change while recipes use the ingredient.
 */
export async function updateIngredient(
  id: string,
  input: IngredientInput,
  now = new Date(),
): Promise<void> {
  const { stockQty, ...values } = ingredientInputSchema.parse(input);
  const current = await getIngredient(id);
  if (!current) {
    throw new Error(`Unknown ingredient: ${id}`);
  }
  if (values.unit !== current.unit && (await isIngredientUsed(id))) {
    throw new IngredientUnitInUseError(`Ingredient ${id} is used in recipes`);
  }
  const priceChanged =
    values.packagePrice !== current.packagePrice || values.packageSize !== current.packageSize;

  await db
    .update(ingredients)
    .set({
      ...values,
      ...(stockQty !== undefined && { stockQty }),
      ...(priceChanged && { priceUpdatedAt: now }),
    })
    .where(eq(ingredients.id, id));
}

export async function archiveIngredient(id: string, now = new Date()): Promise<void> {
  await db.update(ingredients).set({ archivedAt: now }).where(eq(ingredients.id, id));
}

export async function restoreIngredient(id: string): Promise<void> {
  await db.update(ingredients).set({ archivedAt: null }).where(eq(ingredients.id, id));
}
