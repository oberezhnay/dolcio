import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { Button, Card, EmptyState, ListItem, Screen, SegmentedControl } from '@/components/ui';
import { costPerSaleUnit } from '@/domain/assortment';
import { useNameSorter, useRecipeData } from '@/features/recipes/use-recipe-data';
import { useFormat } from '@/i18n/use-format';
import { assortmentItemsQuery, type AssortmentItem } from '@/services/assortment-service';

export default function AssortmentTab() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const format = useFormat();
  const sortByName = useNameSorter();
  const data = useRecipeData();
  const [archived, setArchived] = useState(false);
  const { data: rows, updatedAt } = useLiveQuery(assortmentItemsQuery({ archived }), [archived]);
  const items = useMemo(() => sortByName(rows), [rows, sortByName]);
  const hasRecipes = data.recipes.some((r) => !r.archivedAt);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Button
          label={`+ ${t('common.add')}`}
          variant="text"
          onPress={() => router.push('/assortment/new')}
        />
      ),
    });
  }, [navigation, t]);

  const subtitle = (item: AssortmentItem) => {
    const recipe = data.recipesById.get(item.recipeId);
    let cost = '—';
    try {
      if (recipe) cost = format.money(costPerSaleUnit(item, recipe, data.graph, data.prices));
    } catch {
      // ingredient without a price, or a recipe that no longer fits the sale unit
    }
    return item.saleUnit === 'kg'
      ? t('assortment.listByKg', { cost })
      : t('assortment.listByPiece', { cost });
  };

  const loaded = data.loaded && updatedAt !== undefined;

  return (
    <Screen>
      <SegmentedControl
        options={[
          { value: 'active', label: t('assortment.active') },
          { value: 'archived', label: t('assortment.archived') },
        ]}
        value={archived ? 'archived' : 'active'}
        onChange={(value) => setArchived(value === 'archived')}
      />

      {!loaded ? null : items.length > 0 ? (
        <Card flush style={styles.list}>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <ListItem
                title={item.name}
                subtitle={subtitle(item)}
                value={format.money(item.defaultPrice)}
                onPress={() => router.push({ pathname: '/assortment/[id]', params: { id: item.id } })}
                last={index === items.length - 1}
              />
            )}
          />
        </Card>
      ) : archived ? (
        <EmptyState title={t('assortment.emptyArchived')} />
      ) : hasRecipes ? (
        <EmptyState
          title={t('assortment.empty')}
          actionLabel={t('common.add')}
          onAction={() => router.push('/assortment/new')}
        />
      ) : (
        <EmptyState
          title={t('assortment.noRecipes')}
          actionLabel={t('common.add')}
          onAction={() => router.push('/recipes/new')}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    flexShrink: 1,
  },
});
