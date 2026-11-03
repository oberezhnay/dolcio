import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import { assortmentItems, decorItems, packagingItems } from '@/db/schema';
import { useRecipeData, type RecipeData } from '@/features/recipes/use-recipe-data';
import type { AssortmentItem } from '@/services/assortment-service';
import type { DecorItem } from '@/services/decor-service';
import type { PackagingItem } from '@/services/packaging-service';

export interface OrderData extends RecipeData {
  /** every assortment item, archived too (saved orders may use them) */
  assortment: AssortmentItem[];
  assortmentById: Map<string, AssortmentItem>;
  decor: DecorItem[];
  /** every packaging item; the form offers only the active ones */
  packaging: PackagingItem[];
}

/** Everything the order form needs, kept live. */
export function useOrderData(): OrderData {
  const recipeData = useRecipeData();
  const assortment = useLiveQuery(db.select().from(assortmentItems));
  const decor = useLiveQuery(db.select().from(decorItems));
  const packaging = useLiveQuery(db.select().from(packagingItems));

  return useMemo(
    () => ({
      ...recipeData,
      loaded: recipeData.loaded && Boolean(assortment.updatedAt && decor.updatedAt && packaging.updatedAt),
      assortment: assortment.data,
      assortmentById: new Map(assortment.data.map((item) => [item.id, item])),
      decor: decor.data,
      packaging: packaging.data,
    }),
    [recipeData, assortment, decor, packaging],
  );
}
