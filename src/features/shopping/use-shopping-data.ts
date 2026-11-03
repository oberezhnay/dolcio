import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { db } from '@/db/client';
import {
  decorItems,
  orderDecor,
  orderLineIngredients,
  orderLines,
  orderPackaging,
  orders,
  packagingItems,
} from '@/db/schema';
import type { DecorSpec } from '@/domain/decor';
import type { ShoppingOrder } from '@/domain/shopping';
import type { Id } from '@/domain/types';
import { useRecipeData, type RecipeData } from '@/features/recipes/use-recipe-data';
import { toDecorSpec } from '@/services/decor-service';
import type { PackagingItem } from '@/services/packaging-service';

import { buildShoppingOrders } from './build-orders';

export interface ShoppingData {
  /** false until every live query has delivered its first result */
  loaded: boolean;
  orders: ShoppingOrder[];
  decorSpecs: Map<Id, DecorSpec>;
  recipeData: RecipeData;
  /** every packaging item, archived too (saved orders may use them) */
  packaging: PackagingItem[];
  packagingById: Map<Id, PackagingItem>;
}

/** Everything the shopping list needs, kept live. */
export function useShoppingData(): ShoppingData {
  const recipeData = useRecipeData();
  const orderRows = useLiveQuery(db.select().from(orders));
  const lineRows = useLiveQuery(db.select().from(orderLines));
  const copyRows = useLiveQuery(db.select().from(orderLineIngredients));
  const decorRows = useLiveQuery(db.select().from(orderDecor));
  const packagingRows = useLiveQuery(db.select().from(orderPackaging));
  const decorItemRows = useLiveQuery(db.select().from(decorItems));
  const packagingItemRows = useLiveQuery(db.select().from(packagingItems));

  return useMemo(
    () => ({
      loaded:
        recipeData.loaded &&
        Boolean(
          orderRows.updatedAt &&
            lineRows.updatedAt &&
            copyRows.updatedAt &&
            decorRows.updatedAt &&
            packagingRows.updatedAt &&
            decorItemRows.updatedAt &&
            packagingItemRows.updatedAt,
        ),
      orders: buildShoppingOrders({
        orders: orderRows.data,
        lines: lineRows.data,
        lineIngredients: copyRows.data,
        decor: decorRows.data,
        packaging: packagingRows.data,
      }),
      decorSpecs: new Map(decorItemRows.data.map((row) => [row.id, toDecorSpec(row)])),
      recipeData,
      packaging: packagingItemRows.data,
      packagingById: new Map(packagingItemRows.data.map((item) => [item.id, item])),
    }),
    [
      recipeData,
      orderRows,
      lineRows,
      copyRows,
      decorRows,
      packagingRows,
      decorItemRows,
      packagingItemRows,
    ],
  );
}
