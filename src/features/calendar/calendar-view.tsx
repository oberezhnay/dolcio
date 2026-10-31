import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  CalendarMonth,
  SegmentedControl,
  StatusBadge,
} from '@/components/ui';
import { dayKey, shortName, weekDays } from '@/domain/calendar';
import { monthKey } from '@/domain/month';
import { formatDecimalInput } from '@/i18n/number-input';
import { useFormat } from '@/i18n/use-format';
import { useSettings } from '@/providers/settings-context';
import type { OrderRow } from '@/services/order-service';
import { useTheme } from '@/theme';

export type CalendarMode = 'month' | 'week';

export interface OrderItemSummary {
  name: string;
  amount: number;
  saleUnit: 'kg' | 'pcs';
}

export interface CalendarViewProps {
  orders: readonly OrderRow[];
  itemsByOrder: ReadonlyMap<string, OrderItemSummary[]>;
  selected: Date;
  mode: CalendarMode;
  onSelect: (day: Date) => void;
  onModeChange: (mode: CalendarMode) => void;
  onOpenOrder: (id: string) => void;
  onNewOrder: (day: Date) => void;
}

/** Home screen body (design 3.3): month or week, then what to prepare on the chosen day. */
export function CalendarView({
  orders,
  itemsByOrder,
  selected,
  mode,
  onSelect,
  onModeChange,
  onOpenOrder,
  onNewOrder,
}: CalendarViewProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const format = useFormat();

  // a dot per order, in the order's status color
  const marks = useMemo(() => {
    const byDay: Record<string, string[]> = {};
    for (const order of orders) {
      const key = dayKey(order.dueAt);
      (byDay[key] ??= []).push(colors.status[order.status]);
    }
    return byDay;
  }, [orders, colors]);

  const dayOrders = useMemo(() => {
    const key = dayKey(selected);
    return orders
      .filter((order) => order.status !== 'cancelled' && dayKey(order.dueAt) === key)
      .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  }, [orders, selected]);

  return (
    <View style={[styles.root, { gap: spacing.lg }]}>
      <SegmentedControl
        options={[
          { value: 'month', label: t('calendar.month') },
          { value: 'week', label: t('calendar.week') },
        ]}
        value={mode}
        onChange={onModeChange}
      />

      {mode === 'month' ? (
        <Card style={{ padding: spacing.sm }}>
          <CalendarMonth
            month={monthKey(selected)}
            selected={selected}
            onSelect={onSelect}
            onMonthChange={() => {}}
            marks={marks}
            hideHeader
          />
        </Card>
      ) : (
        <WeekStrip selected={selected} marks={marks} onSelect={onSelect} />
      )}

      <AppText variant="bodyStrong" color="textMuted" style={styles.section}>
        {t('calendar.toPrepare', { date: format.dayMonth(selected) })}
      </AppText>
      {dayOrders.length === 0 ? (
        <AppText color="textMuted">{t('calendar.nothing')}</AppText>
      ) : (
        <Card flush>
          {dayOrders.map((order, index) => (
            <DayOrder
              key={order.id}
              order={order}
              items={itemsByOrder.get(order.id) ?? []}
              last={index === dayOrders.length - 1}
              onPress={() => onOpenOrder(order.id)}
            />
          ))}
        </Card>
      )}

      <View style={styles.newOrder}>
        <Button label={t('calendar.newOrder')} onPress={() => onNewOrder(selected)} />
      </View>
      {/* keeps the last row clear of the bottom of the screen */}
      <View style={{ height: spacing.sm, backgroundColor: colors.background }} />
    </View>
  );
}

function WeekStrip({
  selected,
  marks,
  onSelect,
}: {
  selected: Date;
  marks: Record<string, string[]>;
  onSelect: (day: Date) => void;
}) {
  const { colors, radius, spacing } = useTheme();
  const format = useFormat();
  const selectedKey = dayKey(selected);

  return (
    <View style={[styles.week, { gap: spacing.xs }]}>
      {weekDays(selected).map((day) => {
        const key = dayKey(day);
        const isSelected = key === selectedKey;
        return (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={format.date(day)}
            aria-selected={isSelected}
            onPress={() => onSelect(day)}
            style={[
              styles.weekDay,
              {
                borderRadius: radius.md,
                borderColor: isSelected ? colors.primary : colors.border,
                borderWidth: isSelected ? 2 : StyleSheet.hairlineWidth,
                backgroundColor: isSelected ? colors.surfaceMuted : colors.surface,
              },
            ]}>
            <AppText variant="caption" color="textMuted">
              {format.weekdayShort(day)}
            </AppText>
            <AppText variant="bodyStrong" style={styles.tabular}>
              {day.getDate()}
            </AppText>
            <View style={styles.dots}>
              {(marks[key] ?? []).slice(0, 3).map((color, i) => (
                <View key={i} style={[styles.dot, { backgroundColor: color }]} />
              ))}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

function DayOrder({
  order,
  items,
  last,
  onPress,
}: {
  order: OrderRow;
  items: OrderItemSummary[];
  last: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { language } = useSettings();
  const pad = (n: number) => String(n).padStart(2, '0');
  const time = `${pad(order.dueAt.getHours())}:${pad(order.dueAt.getMinutes())}`;
  const summary = items
    .map(
      (item) =>
        `${item.name} ${formatDecimalInput(item.amount, language)} ${t(item.saleUnit === 'kg' ? 'units.kg' : 'units.pcs')}`,
    )
    .join(' · ');

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.order,
        {
          gap: spacing.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderBottomColor: colors.border,
          borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        },
        pressed && { backgroundColor: colors.surfaceMuted },
      ]}>
      <AppText variant="bodyStrong" style={styles.tabular}>
        {time}
      </AppText>
      <View style={styles.grow}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {shortName(order.clientName)}
        </AppText>
        {summary !== '' && (
          <AppText variant="caption" color="textMuted" numberOfLines={2}>
            {summary}
          </AppText>
        )}
      </View>
      <StatusBadge status={order.status} />
    </Pressable>
  );
}

const DOT = 7;

const styles = StyleSheet.create({
  root: {
    flexGrow: 1,
  },
  section: {
    fontSize: 14,
    lineHeight: 20,
    marginHorizontal: 4,
    marginBottom: -8,
  },
  week: {
    flexDirection: 'row',
  },
  weekDay: {
    flex: 1,
    minHeight: 64,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  dots: {
    flexDirection: 'row',
    gap: 3,
    height: DOT,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  order: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  newOrder: {
    alignItems: 'flex-end',
  },
});
