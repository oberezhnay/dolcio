import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, StyleSheet } from 'react-native';

import { Button, Card, EmptyState, Screen, SegmentedControl } from '@/components/ui';
import type { OrderStatus } from '@/domain/types';
import { OrderRow } from '@/features/orders/order-row';
import { useOrderData } from '@/features/orders/use-order-data';
import { allOrderLinesQuery, ordersQuery } from '@/services/order-service';

type Filter = 'active' | 'done' | 'cancelled';

const STATUSES: Record<Filter, OrderStatus[]> = {
  active: ['pending', 'confirmed', 'in_progress'],
  done: ['done'],
  cancelled: ['cancelled'],
};

export default function OrdersTab() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const data = useOrderData();
  const [filter, setFilter] = useState<Filter>('active');
  const { data: orders, updatedAt } = useLiveQuery(ordersQuery());
  const { data: lines } = useLiveQuery(allOrderLinesQuery());

  const add = () => router.push('/orders/new');

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => <Button label={`+ ${t('common.add')}`} variant="text" onPress={add} />,
    });
  }, [navigation, t]);

  const itemsByOrder = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const line of lines) map.set(line.orderId, [...(map.get(line.orderId) ?? []), line.name]);
    return map;
  }, [lines]);

  // upcoming work first; finished orders newest first
  const shown = useMemo(() => {
    const matching = orders.filter((order) => STATUSES[filter].includes(order.status));
    return filter === 'active' ? matching : [...matching].reverse();
  }, [orders, filter]);

  const hasAssortment = data.assortment.some((item) => !item.archivedAt);
  const loaded = updatedAt !== undefined && data.loaded;

  return (
    <Screen>
      <SegmentedControl
        options={[
          { value: 'active', label: t('orders.filterActive') },
          { value: 'done', label: t('orders.filterDone') },
          { value: 'cancelled', label: t('orders.filterCancelled') },
        ]}
        value={filter}
        onChange={setFilter}
      />
      {!loaded ? null : shown.length > 0 ? (
        <Card flush style={styles.list}>
          <FlatList
            data={shown}
            keyExtractor={(order) => order.id}
            renderItem={({ item, index }) => (
              <OrderRow
                order={item}
                items={itemsByOrder.get(item.id) ?? []}
                onPress={() => router.push({ pathname: '/orders/[id]', params: { id: item.id } })}
                last={index === shown.length - 1}
              />
            )}
          />
        </Card>
      ) : filter !== 'active' || orders.length > 0 ? (
        <EmptyState title={t('orders.emptyFiltered')} />
      ) : hasAssortment ? (
        <EmptyState title={t('orders.empty')} actionLabel={t('common.add')} onAction={add} />
      ) : (
        <EmptyState
          title={t('orders.noAssortment')}
          actionLabel={t('common.add')}
          onAction={() => router.push('/assortment/new')}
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
