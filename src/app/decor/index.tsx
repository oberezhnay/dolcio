import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { Button, Card, EmptyState, ListItem, Screen, SegmentedControl } from '@/components/ui';
import { decorUnitCost } from '@/domain/decor';
import { useNameSorter, useRecipeData } from '@/features/recipes/use-recipe-data';
import { useFormat } from '@/i18n/use-format';
import { decorItemsQuery, toDecorSpec, type DecorItem } from '@/services/decor-service';

export default function DecorScreen() {
  const { t } = useTranslation();
  const format = useFormat();
  const sortByName = useNameSorter();
  const data = useRecipeData();
  const [archived, setArchived] = useState(false);
  const { data: rows, updatedAt } = useLiveQuery(decorItemsQuery({ archived }), [archived]);
  const items = useMemo(() => sortByName(rows), [rows, sortByName]);

  const add = () => router.push('/decor/new');
  const costOf = (item: DecorItem) => {
    try {
      return format.money(decorUnitCost(toDecorSpec(item), data.graph, data.prices));
    } catch {
      return undefined;
    }
  };
  const subtitle = (item: DecorItem) =>
    item.kind === 'recipe'
      ? t('decor.listHomemade', { recipe: data.recipesById.get(item.recipeId!)?.name ?? '?' })
      : t('decor.listBought');

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: t('decor.title'),
          headerRight: () => <Button label={`+ ${t('common.add')}`} variant="text" onPress={add} />,
        }}
      />

      <SegmentedControl
        options={[
          { value: 'active', label: t('decor.active') },
          { value: 'archived', label: t('decor.archived') },
        ]}
        value={archived ? 'archived' : 'active'}
        onChange={(value) => setArchived(value === 'archived')}
      />

      {!data.loaded || updatedAt === undefined ? null : items.length === 0 ? (
        archived ? (
          <EmptyState title={t('decor.emptyArchived')} />
        ) : (
          <EmptyState title={t('decor.empty')} actionLabel={t('common.add')} onAction={add} />
        )
      ) : (
        <Card flush style={styles.list}>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <ListItem
                title={item.name}
                subtitle={subtitle(item)}
                value={costOf(item)}
                onPress={() => router.push({ pathname: '/decor/[id]', params: { id: item.id } })}
                last={index === items.length - 1}
              />
            )}
          />
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    flexShrink: 1,
  },
});
