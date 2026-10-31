import { useLiveQuery } from 'drizzle-orm/expo-sqlite';
import { router, useNavigation } from 'expo-router';
import { useLayoutEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, IconButton, Screen } from '@/components/ui';
import { addDays, addMonthsClamped, dayKey } from '@/domain/calendar';
import { monthStart, monthKey } from '@/domain/month';
import { CalendarView, type CalendarMode, type OrderItemSummary } from '@/features/calendar/calendar-view';
import { useFormat } from '@/i18n/use-format';
import { allOrderLinesQuery, ordersQuery } from '@/services/order-service';

function today(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** Home: the order calendar (design 3.3). */
export default function CalendarTab() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const format = useFormat();
  const [selected, setSelected] = useState(today);
  const [mode, setMode] = useState<CalendarMode>('month');
  const { data: orders } = useLiveQuery(ordersQuery());
  const { data: lines } = useLiveQuery(allOrderLinesQuery());

  const itemsByOrder = useMemo(() => {
    const map = new Map<string, OrderItemSummary[]>();
    for (const line of lines) {
      map.set(line.orderId, [
        ...(map.get(line.orderId) ?? []),
        { name: line.name, amount: line.amount, saleUnit: line.saleUnit },
      ]);
    }
    return map;
  }, [lines]);

  // ‹ › move by a month or a week, and the chosen day with them
  const shift = (direction: number) =>
    setSelected((day) => (mode === 'month' ? addMonthsClamped(day, direction) : addDays(day, 7 * direction)));
  const isToday = dayKey(selected) === dayKey(today());
  const title = format.month(monthStart(monthKey(selected)));

  useLayoutEffect(() => {
    navigation.setOptions({
      // headerTitle, not title: the tab bar takes its label from title
      headerTitle: title,
      headerRight: () => (
        <View style={styles.headerActions}>
          {!isToday && <Button label={t('calendar.today')} variant="text" onPress={() => setSelected(today())} />}
          <IconButton
            icon="‹"
            label={mode === 'month' ? t('common.prevMonth') : t('calendar.prevWeek')}
            onPress={() => shift(-1)}
            color="text"
          />
          <IconButton
            icon="›"
            label={mode === 'month' ? t('common.nextMonth') : t('calendar.nextWeek')}
            onPress={() => shift(1)}
            color="text"
          />
        </View>
      ),
    });
  });

  return (
    <Screen scroll>
      <CalendarView
        orders={orders}
        itemsByOrder={itemsByOrder}
        selected={selected}
        mode={mode}
        onSelect={setSelected}
        onModeChange={setMode}
        onOpenOrder={(id) => router.push({ pathname: '/orders/[id]', params: { id } })}
        onNewOrder={(day) => router.push({ pathname: '/orders/new', params: { date: dayKey(day) } })}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});
