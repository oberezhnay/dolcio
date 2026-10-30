import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { Button, Card, EmptyState, ListItem, Screen, SegmentedControl } from '@/components/ui';
import { recipeCost } from '@/domain/recipe-graph';
import { useNameSorter, useRecipeData } from '@/features/recipes/use-recipe-data';
import { useFormat } from '@/i18n/use-format';

export default function RecipesScreen() {
  const { t } = useTranslation();
  const format = useFormat();
  const data = useRecipeData();
  const sortByName = useNameSorter();
  const [archived, setArchived] = useState(false);

  const items = useMemo(
    () => sortByName(data.recipes.filter((r) => Boolean(r.archivedAt) === archived)),
    [data.recipes, archived, sortByName],
  );

  const add = () => router.push('/recipes/new');
  const costOf = (id: string) => {
    try {
      return format.money(recipeCost(id, data.graph, data.prices));
    } catch {
      return undefined;
    }
  };

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: t('recipes.title'),
          headerRight: () => <Button label={`+ ${t('common.add')}`} variant="text" onPress={add} />,
        }}
      />

      <SegmentedControl
        options={[
          { value: 'active', label: t('recipes.active') },
          { value: 'archived', label: t('recipes.archived') },
        ]}
        value={archived ? 'archived' : 'active'}
        onChange={(value) => setArchived(value === 'archived')}
      />

      {!data.loaded ? null : items.length === 0 ? (
        archived ? (
          <EmptyState title={t('recipes.emptyArchived')} />
        ) : (
          <EmptyState title={t('recipes.empty')} actionLabel={t('common.add')} onAction={add} />
        )
      ) : (
        <Card flush style={styles.list}>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <ListItem
                title={item.name}
                subtitle={t('recipes.listInfo', {
                  yield: format.quantity(item.yieldUnit, item.yieldQty),
                  count: data.graph.get(item.id)?.lines.length ?? 0,
                })}
                value={costOf(item.id)}
                onPress={() => router.push({ pathname: '/recipes/[id]', params: { id: item.id } })}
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
