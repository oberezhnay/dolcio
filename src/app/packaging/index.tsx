import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { Button, Card, EmptyState, ListItem, Screen, SegmentedControl } from '@/components/ui';
import { useNameSorter } from '@/features/recipes/use-recipe-data';
import { useFormat } from '@/i18n/use-format';
import { packagingItemsQuery } from '@/services/packaging-service';

export default function PackagingScreen() {
  const { t } = useTranslation();
  const format = useFormat();
  const sortByName = useNameSorter();
  const [archived, setArchived] = useState(false);
  const { data: rows, updatedAt } = useLiveQuery(packagingItemsQuery({ archived }), [archived]);
  const items = useMemo(() => sortByName(rows), [rows, sortByName]);

  const add = () => router.push('/packaging/new');

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: t('packaging.title'),
          headerRight: () => <Button label={`+ ${t('common.add')}`} variant="text" onPress={add} />,
        }}
      />

      <SegmentedControl
        options={[
          { value: 'active', label: t('packaging.active') },
          { value: 'archived', label: t('packaging.archived') },
        ]}
        value={archived ? 'archived' : 'active'}
        onChange={(value) => setArchived(value === 'archived')}
      />

      {updatedAt === undefined ? null : items.length === 0 ? (
        archived ? (
          <EmptyState title={t('packaging.emptyArchived')} />
        ) : (
          <EmptyState title={t('packaging.empty')} actionLabel={t('common.add')} onAction={add} />
        )
      ) : (
        <Card flush style={styles.list}>
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <ListItem
                title={item.name}
                subtitle={
                  item.stockQty === null ? undefined : t('packaging.inStock', { n: item.stockQty })
                }
                value={format.money(item.unitCost)}
                onPress={() => router.push({ pathname: '/packaging/[id]', params: { id: item.id } })}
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
