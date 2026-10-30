import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import type { Id, IngredientPrice, Recipe } from '@/domain/types';
import { useSettings } from '@/providers/settings-context';
import { allIngredientsQuery, type Ingredient } from '@/services/ingredient-service';
import {
  allRecipeLinesQuery,
  allRecipesQuery,
  toRecipeGraph,
  type RecipeRow,
  type RecipeWithLines,
} from '@/services/recipe-service';

export interface RecipeData {
  /** false until every live query has delivered its first result */
  loaded: boolean;
  recipes: RecipeRow[];
  recipesById: Map<Id, RecipeRow>;
  graph: Map<Id, Recipe>;
  ingredientsById: Map<Id, Ingredient>;
  prices: Map<Id, IngredientPrice>;
}

/** Everything recipe screens need, kept live: rows, the recipe graph and prices. */
export function useRecipeData(): RecipeData {
  const recipeRows = useLiveQuery(allRecipesQuery());
  const lineRows = useLiveQuery(allRecipeLinesQuery());
  const ingredientRows = useLiveQuery(allIngredientsQuery());

  return useMemo(
    () => ({
      loaded: Boolean(recipeRows.updatedAt && lineRows.updatedAt && ingredientRows.updatedAt),
      recipes: recipeRows.data,
      recipesById: new Map(recipeRows.data.map((row) => [row.id, row])),
      graph: toRecipeGraph(recipeRows.data, lineRows.data),
      ingredientsById: new Map(ingredientRows.data.map((row) => [row.id, row])),
      prices: new Map(ingredientRows.data.map((row) => [row.id, row])),
    }),
    [recipeRows, lineRows, ingredientRows],
  );
}

/** Sorts by name for the current language (SQLite sorts by code points). */
export function useNameSorter() {
  const { language } = useSettings();
  return useMemo(() => {
    const collator = new Intl.Collator(language, { sensitivity: 'base' });
    return <T extends { name: string }>(items: T[]) =>
      [...items].sort((a, b) => collator.compare(a.name, b.name));
  }, [language]);
}

/** One recipe with its lines, from the live data. */
export function recipeWithLines(data: RecipeData, id: Id): RecipeWithLines | undefined {
  const row = data.recipesById.get(id);
  return row && { ...row, lines: data.graph.get(id)?.lines ?? [] };
}
