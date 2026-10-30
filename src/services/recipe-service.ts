import { asc, eq, isNotNull, isNull } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db/client';
import { assortmentItems, decorItems, recipeLines, recipes } from '@/db/schema';
import { usesRecipe } from '@/domain/recipe-graph';
import type { Id, Recipe as DomainRecipe, RecipeLine } from '@/domain/types';
import { newId } from '@/lib/id';

export type RecipeRow = typeof recipes.$inferSelect;
export type RecipeLineRow = typeof recipeLines.$inferSelect;
export type RecipeWithLines = RecipeRow & { lines: RecipeLine[] };

const lineSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('ingredient'), ingredientId: z.string().min(1), qty: z.number().positive() }),
  z.object({ kind: z.literal('recipe'), recipeId: z.string().min(1), qty: z.number().positive() }),
]);

export const recipeInputSchema = z.object({
  name: z.string().trim().min(1),
  /** grams or pieces */
  yieldQty: z.number().positive(),
  yieldUnit: z.enum(['g', 'pcs']),
  lines: z.array(lineSchema).min(1),
});

export type RecipeInput = z.infer<typeof recipeInputSchema>;

/** The recipe would contain itself, directly or through other recipes. */
export class RecipeCycleError extends Error {}

/** Lines and assortment items rely on the yield unit, so it cannot change once used. */
export class RecipeYieldUnitInUseError extends Error {}

export function toRecipeLine(row: RecipeLineRow): RecipeLine {
  return row.ingredientId !== null
    ? { kind: 'ingredient', ingredientId: row.ingredientId, qty: row.qty }
    : { kind: 'recipe', recipeId: row.subRecipeId!, qty: row.qty };
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

function insertLines(tx: Tx, recipeId: Id, lines: RecipeLine[]) {
  lines.forEach((line, position) => {
    tx.insert(recipeLines)
      .values({
        id: newId(),
        recipeId,
        position,
        ingredientId: line.kind === 'ingredient' ? line.ingredientId : null,
        subRecipeId: line.kind === 'recipe' ? line.recipeId : null,
        qty: line.qty,
      })
      .run();
  });
}

export async function createRecipe(input: RecipeInput, now = new Date()): Promise<Id> {
  const { lines, ...values } = recipeInputSchema.parse(input);
  const id = newId();
  // Drizzle's SQLite transactions are synchronous: use .run() inside.
  db.transaction((tx) => {
    tx.insert(recipes).values({ id, ...values, createdAt: now }).run();
    insertLines(tx, id, lines);
  });
  return id;
}

export async function updateRecipe(id: Id, input: RecipeInput): Promise<void> {
  const { lines, ...values } = recipeInputSchema.parse(input);
  const [current] = await db.select().from(recipes).where(eq(recipes.id, id));
  if (!current) {
    throw new Error(`Unknown recipe: ${id}`);
  }
  if (values.yieldUnit !== current.yieldUnit && (await isRecipeUsed(id))) {
    throw new RecipeYieldUnitInUseError(`Recipe ${id} is used elsewhere`);
  }

  const graph = await loadRecipeGraph();
  graph.set(id, { id, yieldQty: values.yieldQty, lines });
  const cycle = lines.some(
    (line) => line.kind === 'recipe' && (line.recipeId === id || usesRecipe(line.recipeId, id, graph)),
  );
  if (cycle) {
    throw new RecipeCycleError(`Recipe ${id} would contain itself`);
  }

  db.transaction((tx) => {
    tx.update(recipes).set(values).where(eq(recipes.id, id)).run();
    tx.delete(recipeLines).where(eq(recipeLines.recipeId, id)).run();
    insertLines(tx, id, lines);
  });
}

/** True when another recipe uses it as a component, an assortment item sells it, or decor is made from it. */
export async function isRecipeUsed(id: Id): Promise<boolean> {
  const asComponent = await db
    .select({ id: recipeLines.id })
    .from(recipeLines)
    .where(eq(recipeLines.subRecipeId, id))
    .limit(1);
  if (asComponent.length > 0) return true;
  const inAssortment = await db
    .select({ id: assortmentItems.id })
    .from(assortmentItems)
    .where(eq(assortmentItems.recipeId, id))
    .limit(1);
  if (inAssortment.length > 0) return true;
  const inDecor = await db
    .select({ id: decorItems.id })
    .from(decorItems)
    .where(eq(decorItems.recipeId, id))
    .limit(1);
  return inDecor.length > 0;
}

/** Live query for one recipe row (edit screen). */
export function recipeByIdQuery(id: Id) {
  return db.select().from(recipes).where(eq(recipes.id, id));
}

/** Live query for every recipe line, in order (costs, cycle checks, forms). */
export function allRecipeLinesQuery() {
  return db.select().from(recipeLines).orderBy(asc(recipeLines.recipeId), asc(recipeLines.position));
}

/** Live query for all recipes, active and archived (costs and names of sub-recipes). */
export function allRecipesQuery() {
  return db.select().from(recipes);
}

/** Live query for the list screen. Sort for display with a locale collator. */
export function recipesQuery({ archived }: { archived: boolean }) {
  return db
    .select()
    .from(recipes)
    .where(archived ? isNotNull(recipes.archivedAt) : isNull(recipes.archivedAt))
    .orderBy(asc(recipes.name));
}

export async function getRecipe(id: Id): Promise<RecipeWithLines | undefined> {
  const [row] = await recipeByIdQuery(id);
  if (!row) return undefined;
  const lines = await db
    .select()
    .from(recipeLines)
    .where(eq(recipeLines.recipeId, id))
    .orderBy(asc(recipeLines.position));
  return { ...row, lines: lines.map(toRecipeLine) };
}

export async function listRecipes(options: { archived: boolean }): Promise<RecipeRow[]> {
  return recipesQuery(options);
}

/** Builds the domain view of all recipes from rows (also used by live hooks). */
export function toRecipeGraph(rows: RecipeRow[], lines: RecipeLineRow[]): Map<Id, DomainRecipe> {
  const graph = new Map<Id, DomainRecipe>(
    rows.map((row) => [row.id, { id: row.id, yieldQty: row.yieldQty, lines: [] }]),
  );
  for (const line of lines) {
    graph.get(line.recipeId)?.lines.push(toRecipeLine(line));
  }
  return graph;
}

export async function loadRecipeGraph(): Promise<Map<Id, DomainRecipe>> {
  return toRecipeGraph(await allRecipesQuery(), await allRecipeLinesQuery());
}

export async function archiveRecipe(id: Id, now = new Date()): Promise<void> {
  await db.update(recipes).set({ archivedAt: now }).where(eq(recipes.id, id));
}

export async function restoreRecipe(id: Id): Promise<void> {
  await db.update(recipes).set({ archivedAt: null }).where(eq(recipes.id, id));
}
