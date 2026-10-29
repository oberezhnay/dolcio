import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import type { OrderStatus } from '@/domain';
import { badgeBackground, fonts, useTheme } from '@/theme';

import { AppText } from './app-text';

const DOT = 8;

/** Status pill: colored dot + label. Pending has a hollow dot, cancelled is struck through. */
export function StatusBadge({ status }: { status: OrderStatus }) {
  const { t } = useTranslation();
  const { scheme, colors, radius, spacing } = useTheme();
  const color = colors.status[status];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: colors[badgeBackground[scheme]],
          borderColor: color,
          borderRadius: radius.sm,
          paddingHorizontal: spacing.sm,
          gap: 6,
        },
      ]}>
      <View
        style={[
          styles.dot,
          status === 'pending' ? { borderColor: color, borderWidth: 2 } : { backgroundColor: color },
        ]}
      />
      <AppText
        variant="caption"
        numberOfLines={1}
        style={[styles.label, { color }, status === 'cancelled' && styles.struck]}>
        {t(`orders.status.${status}`)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingVertical: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
  },
  label: {
    fontFamily: fonts.semiBold,
  },
  struck: {
    textDecorationLine: 'line-through',
  },
});
