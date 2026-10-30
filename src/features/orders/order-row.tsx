import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, StatusBadge } from '@/components/ui';
import { useFormat } from '@/i18n/use-format';
import type { OrderRow as Order } from '@/services/order-service';
import { useTheme } from '@/theme';

export interface OrderRowProps {
  order: Order;
  /** names of the order's items, in order */
  items: string[];
  onPress: () => void;
  last?: boolean;
}

/** One order in a list: client, pickup, items; price, status and payment on the right. */
export function OrderRow({ order, items, onPress, last = false }: OrderRowProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const format = useFormat();
  const unpaid = !order.paid && order.status !== 'cancelled';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          gap: spacing.md,
          paddingHorizontal: spacing.lg,
          paddingVertical: spacing.md,
          borderBottomColor: colors.border,
          borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth,
        },
        pressed && { backgroundColor: colors.surfaceMuted },
      ]}>
      <View style={styles.grow}>
        <AppText variant="bodyStrong" numberOfLines={1}>
          {order.clientName}
        </AppText>
        <AppText variant="caption" color="textMuted">
          {format.dayTime(order.dueAt)}
        </AppText>
        <AppText variant="caption" color="textMuted" numberOfLines={1}>
          {items.join(', ')}
        </AppText>
      </View>
      <View style={[styles.right, { gap: spacing.xs }]}>
        <AppText variant="bodyStrong" style={styles.tabular}>
          {format.money(order.price)}
        </AppText>
        <StatusBadge status={order.status} />
        {unpaid && (
          <AppText variant="caption" color="warning">
            {t('orders.unpaid')}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  grow: {
    flex: 1,
    minWidth: 0,
  },
  right: {
    alignItems: 'flex-end',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
