import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { useMemo } from 'react';

import { useSettings } from '@/providers/settings-context';
import {
  ingredientByIdQuery,
  ingredientsQuery,
  type Ingredient,
} from '@/services/ingredient-service';

/** Active or archived ingredients, sorted by name for the current language. */
export function useIngredients(archived: boolean): Ingredient[] {
  const { data } = useLiveQuery(ingredientsQuery({ archived }), [archived]);
  const { language } = useSettings();

  return useMemo(() => {
    // SQLite sorts by code points; the collator puts і, ї, є, ґ, ș, ț in place.
    const collator = new Intl.Collator(language, { sensitivity: 'base' });
    return [...data].sort((a, b) => collator.compare(a.name, b.name));
  }, [data, language]);
}

export function useIngredient(id: string): Ingredient | undefined {
  const { data } = useLiveQuery(ingredientByIdQuery(id), [id]);
  return data[0];
}
